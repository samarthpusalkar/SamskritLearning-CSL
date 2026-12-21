#!/usr/bin/env python3
"""
Hardened, fast, read-only local-network server for the Sanskrit Swara Portal.
Serves ONLY allowlisted static files (root index.html, local .otf fonts,
optional audio, chart .png/.pdf, and the standalone pratyahar & transliterate modules).
"""

import argparse
import hashlib
import json
import socket
import sys
from http import HTTPStatus
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from urllib.parse import quote, unquote, urlsplit

ROOT_DIR = Path(__file__).resolve().parent.parent
PORTAL_DIR = (ROOT_DIR / "portal").resolve()
FONTS_DIR = (PORTAL_DIR / "fonts").resolve()
AUDIO_DIR = (PORTAL_DIR / "audio").resolve()
IMAGES_DIR = (ROOT_DIR / "images").resolve()
PDF_DIR = (ROOT_DIR / "pdf").resolve()
PRATYAHAR_DIR = (ROOT_DIR / "pratyahar").resolve()
TRANSLITERATE_DIR = (ROOT_DIR / "transliterate").resolve()
INDEX_FILE = (ROOT_DIR / "index.html").resolve()

AUDIO_EXTS = {
    ".mp3": "audio/mpeg",
    ".wav": "audio/wav",
    ".ogg": "audio/ogg",
    ".m4a": "audio/mp4",
}

ROUTE_PREFIXES = {
    ("portal", "fonts"): (FONTS_DIR, {".otf": "font/otf"}, "public, max-age=604800, immutable"),
    ("fonts",): (FONTS_DIR, {".otf": "font/otf"}, "public, max-age=604800, immutable"),
    ("portal", "audio"): (AUDIO_DIR, AUDIO_EXTS, "public, max-age=86400"),
    ("audio",): (AUDIO_DIR, AUDIO_EXTS, "public, max-age=86400"),
    ("images",): (IMAGES_DIR, {".png": "image/png"}, "public, max-age=86400"),
    ("pdf",): (PDF_DIR, {".pdf": "application/pdf"}, "public, max-age=86400"),
}

PRATYAHAR_STATIC = {
    "maheshwara_sutra.png": ("image/png", "public, max-age=86400"),
    "maheshwara_sutra.pdf": ("application/pdf", "public, max-age=86400"),
}

CSP_HTML = (
    "default-src 'none'; "
    "style-src 'unsafe-inline'; "
    "script-src 'unsafe-inline'; "
    "font-src 'self'; "
    "img-src 'self'; "
    "media-src 'self'; "
    "connect-src 'self'; "
    "frame-ancestors 'none'; "
    "base-uri 'none'"
)


def get_lan_ip() -> str:
    try:
        with socket.socket(socket.AF_INET, socket.SOCK_DGRAM) as s:
            s.connect(("192.0.2.1", 80))
            return s.getsockname()[0]
    except OSError:
        return "127.0.0.1"


def _resolve_under(base_dir: Path, filename: str):
    """Safely resolve a single non-symlink file directly under base_dir."""
    if not filename or filename in (".", "..") or "/" in filename or "\\" in filename:
        return None
    candidate = base_dir / filename
    if candidate.is_symlink():
        return None
    try:
        resolved = candidate.resolve(strict=True)
    except OSError:
        return None
    if not resolved.is_relative_to(base_dir) or not resolved.is_file():
        return None
    return resolved


def resolve_safe_asset(raw_path: str):
    """Return (Path, content_type, cache_control, is_html) or None if not allowed."""
    clean = unquote(urlsplit(raw_path).path)
    if "\x00" in clean or "\\" in clean:
        return None

    if clean in ("/", "/index.html"):
        resolved = _resolve_under(ROOT_DIR, "index.html")
        if resolved is not None and resolved == INDEX_FILE:
            return (resolved, "text/html; charset=utf-8", "no-cache", True)
        return None

    if clean in ("/pratyahar/", "/pratyahar/index.html"):
        resolved = _resolve_under(PRATYAHAR_DIR, "index.html")
        if resolved is not None:
            return (resolved, "text/html; charset=utf-8", "no-cache", True)
        return None

    if clean in ("/transliterate/", "/transliterate/index.html"):
        resolved = _resolve_under(TRANSLITERATE_DIR, "index.html")
        if resolved is not None:
            return (resolved, "text/html; charset=utf-8", "no-cache", True)
        return None

    parts = [p for p in clean.split("/") if p]
    if not parts or any(p in (".", "..") for p in parts):
        return None

    if len(parts) == 2 and parts[0] == "pratyahar":
        filename = parts[1]
        if filename not in PRATYAHAR_STATIC:
            return None
        resolved = _resolve_under(PRATYAHAR_DIR, filename)
        if resolved is None:
            return None
        content_type, cache_ctrl = PRATYAHAR_STATIC[filename]
        return (resolved, content_type, cache_ctrl, False)

    prefix = tuple(parts[:-1])
    filename = parts[-1]
    route = ROUTE_PREFIXES.get(prefix)
    if route is None:
        return None

    base_dir, ext_map, cache_ctrl = route
    ext = Path(filename).suffix.lower()
    if ext not in ext_map:
        return None

    resolved = _resolve_under(base_dir, filename)
    if resolved is None:
        return None

    return (resolved, ext_map[ext], cache_ctrl, False)


class ReadOnlyPortalHandler(BaseHTTPRequestHandler):
    server_version = "SamskritPortal/1.0"
    sys_version = ""
    protocol_version = "HTTP/1.1"

    def setup(self):
        super().setup()
        self.connection.settimeout(10)

    def _send_security_headers(self, is_html: bool) -> None:
        self.send_header("X-Content-Type-Options", "nosniff")
        self.send_header("X-Frame-Options", "DENY")
        self.send_header("Referrer-Policy", "no-referrer")
        self.send_header("Permissions-Policy", "camera=(), microphone=(), geolocation=()")
        if is_html:
            self.send_header("Content-Security-Policy", CSP_HTML)

    def _serve(self, send_body: bool) -> None:
        clean_path = unquote(urlsplit(self.path).path)
        if "\x00" not in clean_path and "\\" not in clean_path:
            if clean_path in ("/pratyahar", "/transliterate"):
                self.send_response(HTTPStatus.MOVED_PERMANENTLY)
                self._send_security_headers(False)
                self.send_header("Location", clean_path + "/")
                self.send_header("Content-Length", "0")
                self.end_headers()
                return

            if clean_path in ("/portal/audio/manifest.json", "/audio/manifest.json"):
                manifest = {}
                if AUDIO_DIR.is_dir():
                    for entry in sorted(AUDIO_DIR.iterdir()):
                        if (
                            entry.is_file()
                            and not entry.is_symlink()
                            and entry.suffix.lower() in AUDIO_EXTS
                        ):
                            manifest[entry.stem] = f"./portal/audio/{quote(entry.name)}"
                body = json.dumps(manifest, ensure_ascii=False).encode("utf-8")
                self.send_response(HTTPStatus.OK)
                self._send_security_headers(False)
                self.send_header("Content-Type", "application/json; charset=utf-8")
                self.send_header("Cache-Control", "no-cache")
                self.send_header("Content-Length", str(len(body)))
                self.end_headers()
                if send_body:
                    self.wfile.write(body)
                return

        asset = resolve_safe_asset(self.path)
        if asset is None:
            body = b"404 Not Found"
            self.send_response(HTTPStatus.NOT_FOUND)
            self._send_security_headers(False)
            self.send_header("Content-Type", "text/plain; charset=utf-8")
            self.send_header("Content-Length", str(len(body)))
            self.end_headers()
            if send_body:
                self.wfile.write(body)
            return

        file_path, content_type, cache_ctrl, is_html = asset
        stat = file_path.stat()
        etag = f'"{hashlib.md5(f"{stat.st_mtime_ns}:{stat.st_size}".encode()).hexdigest()}"'

        if self.headers.get("If-None-Match") == etag:
            self.send_response(HTTPStatus.NOT_MODIFIED)
            self._send_security_headers(is_html)
            self.send_header("ETag", etag)
            self.send_header("Cache-Control", cache_ctrl)
            self.send_header("Content-Length", "0")
            self.end_headers()
            return

        data = file_path.read_bytes()
        self.send_response(HTTPStatus.OK)
        self._send_security_headers(is_html)
        self.send_header("Content-Type", content_type)
        self.send_header("Content-Length", str(len(data)))
        self.send_header("ETag", etag)
        self.send_header("Cache-Control", cache_ctrl)
        self.end_headers()
        if send_body:
            self.wfile.write(data)

    def do_GET(self) -> None:
        self._serve(send_body=True)

    def do_HEAD(self) -> None:
        self._serve(send_body=False)

    def _reject_method(self) -> None:
        body = b"405 Method Not Allowed"
        self.send_response(HTTPStatus.METHOD_NOT_ALLOWED)
        self._send_security_headers(False)
        self.send_header("Allow", "GET, HEAD")
        self.send_header("Content-Type", "text/plain; charset=utf-8")
        self.send_header("Content-Length", str(len(body)))
        self.end_headers()
        self.wfile.write(body)

    do_POST = _reject_method
    do_PUT = _reject_method
    do_DELETE = _reject_method
    do_PATCH = _reject_method
    do_OPTIONS = _reject_method

    def log_message(self, fmt: str, *args) -> None:
        sys.stdout.write(f"[{self.client_address[0]}] {fmt % args}\n")
        sys.stdout.flush()


class SafeThreadingHTTPServer(ThreadingHTTPServer):
    allow_reuse_address = True
    daemon_threads = True


def main() -> None:
    parser = argparse.ArgumentParser(description="Safe read-only Sanskrit Swara LAN portal")
    parser.add_argument("--host", default="0.0.0.0", help="Bind address (default: 0.0.0.0 for LAN)")
    parser.add_argument("--port", type=int, default=8080, help="Port (default: 8080)")
    args = parser.parse_args()

    lan_ip = get_lan_ip()
    server = SafeThreadingHTTPServer((args.host, args.port), ReadOnlyPortalHandler)
    print("Sanskrit Swara Portal (read-only) running:", flush=True)
    print(f"  Local:   http://localhost:{args.port}/", flush=True)
    if args.host == "0.0.0.0":
        print(f"  Network: http://{lan_ip}:{args.port}/", flush=True)
    try:
        server.serve_forever()
    except KeyboardInterrupt:
        print("\nStopped.", flush=True)
    finally:
        server.server_close()


if __name__ == "__main__":
    main()

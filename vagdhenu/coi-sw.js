/**
 * Scoped Cross-Origin Isolation Service Worker for /vagdhenu/
 * Enables SharedArrayBuffer for multi-threaded ONNX Runtime WebAssembly SIMD on GitHub Pages.
 * Only modifies same-origin document/worker responses inside /vagdhenu/ so cross-origin
 * model downloads (Hugging Face, jsDelivr) bypass the SW cleanly (Safari-safe).
 */

self.addEventListener("install", () => {
  self.skipWaiting();
});

self.addEventListener("activate", (event) => {
  event.waitUntil(self.clients.claim());
});

self.addEventListener("fetch", (event) => {
  const req = event.request;
  if (req.cache === "only-if-cached" && req.mode !== "same-origin") {
    return;
  }
  const url = new URL(req.url);
  // Only add COOP/COEP headers to same-origin requests under /vagdhenu/
  if (url.origin !== self.location.origin) {
    return;
  }
  if (req.mode !== "navigate" && req.destination !== "document" && req.destination !== "worker") {
    return;
  }

  event.respondWith(
    fetch(req)
      .then((response) => {
        if (!response || response.status === 0 || response.type === "opaque") {
          return response;
        }
        const headers = new Headers(response.headers);
        headers.set("Cross-Origin-Opener-Policy", "same-origin");
        headers.set("Cross-Origin-Embedder-Policy", "credentialless");
        return new Response(response.body, {
          status: response.status,
          statusText: response.statusText,
          headers,
        });
      })
      .catch(() => fetch(req))
  );
});

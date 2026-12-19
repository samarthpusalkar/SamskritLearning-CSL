# SamskritLearning — संस्कृतवर्णमाला तथा अभ्यासपटलम्

Minimal, pure-Devanagari Sanskrit 1st-class study charts, printable PDFs, standalone Pratyāhāra builder, and a fast read-only local-network web portal.

## Structure
- `images/` — 19 high-DPI pure-Devanagari PNG charts (`01_वर्णः.png` … `19_वर्णमाला_स्थानमानचित्रम्.png`)
- `pdf/` — Individual printable PDFs + `00_सम्पूर्ण_संस्कृत_वर्णमाला.pdf` (combined 19-page PDF)
- `pratyahar/` — Standalone Pratyāhāra module (`index.html`, `maheshwara_sutra.png`, `maheshwara_sutra.pdf`)
- `portal/` — Read-only LAN web portal (`index.html`, `server.py`, bundled `fonts/Shobhika-*.otf`, optional human `audio/` drop-in)
- `generate_charts.py` — Reproducible generator for all 19 PDFs & PNGs (uses `weasyprint` + `pdftoppm`)

## Run the Local-Network Portal
```bash
python3 portal/server.py --host 0.0.0.0 --port 8080
```
- Local: `http://localhost:8080/`
- LAN: printed automatically on startup (read-only `GET`/`HEAD` only, offline bundled fonts).

## Regenerate Charts
```bash
python3 generate_charts.py
```

# SamskritLearning — संस्कृतवर्णमाला तथा अभ्यासपटलम्

Minimal, pure-Devanagari Sanskrit 1st-class study charts, printable PDFs, standalone Pratyāhāra builder, and a static / local-network interactive web portal.

## Structure
- `index.html` — Single-source-of-truth interactive Sanskrit Swara & Varnamala web portal (GitHub Pages & local LAN ready, relative URLs)
- `.nojekyll` — Disables Jekyll processing on GitHub Pages so Devanagari filenames and static assets serve verbatim
- `images/` — 19 high-DPI pure-Devanagari PNG charts (`01_वर्णः.png` … `19_वर्णमाला_स्थानमानचित्रम्.png`)
- `pdf/` — Individual printable PDFs + `00_सम्पूर्ण_संस्कृत_वर्णमाला.pdf` (combined 19-page PDF)
- `pratyahar/` — Standalone Pratyāhāra module (`index.html`, `maheshwara_sutra.png`, `maheshwara_sutra.pdf`)
- `portal/` — Local LAN server & static portal assets (`server.py`, redirect stub `index.html`, bundled `fonts/Shobhika-*.otf`, optional human `audio/` drop-in + `audio/manifest.json`)
- `research_paper_relation/` — Independent mathematical & computer-science study on the graph-theoretic optimality of Pāṇini's Māheśvara Sūtras (`README.md`, `verify_optimality.py`, `panini_graph_optimality.png`, `panini_graph_optimality.pdf`); kept strictly separate from the website and not served by `portal/server.py`
- `generate_charts.py` — Reproducible generator for all 19 PDFs & PNGs (uses `weasyprint` + `pdftoppm`)

## Deploy on GitHub Pages
1. Configure your GitHub remote (skip `remote add` if `origin` is already set) and push `main`:
   ```bash
   git remote add origin https://github.com/<username>/<repo>.git
   git push -u origin main
   ```
2. In your GitHub repository, open **Settings → Pages**.
3. Under **Build and deployment**, set:
   - **Source**: `Deploy from a branch`
   - **Branch**: `main` and folder `/ (root)`
4. Click **Save**. After deployment completes:
   - Main portal: `https://<username>.github.io/<repo>/`
   - Standalone Pratyāhāra builder: `https://<username>.github.io/<repo>/pratyahar/`

## Run the Local-Network Portal
```bash
python3 portal/server.py --host 0.0.0.0 --port 8080
```
- Local: `http://localhost:8080/` (Pratyāhāra module at `http://localhost:8080/pratyahar/`)
- LAN: printed automatically on startup.
- Security: read-only (`GET`/`HEAD` only), strict asset allowlist, no directory listings, no path traversal, and `research_paper_relation/` & `.py` scripts are never exposed.

## Regenerate Charts
```bash
python3 generate_charts.py
```

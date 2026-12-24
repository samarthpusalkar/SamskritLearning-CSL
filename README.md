# SamskritLearning — संस्कृतवर्णमाला तथा अभ्यासपटलम्

Minimal, pure-Devanagari Sanskrit 1st-class study charts, printable PDFs, standalone Pratyāhāra builder, and a static / local-network interactive web portal.

## Structure
- `index.html` — Single-source-of-truth interactive Sanskrit Swara & Varnamala web portal (GitHub Pages & local LAN ready, relative URLs)
- `.nojekyll` — Disables Jekyll processing on GitHub Pages so Devanagari filenames and static assets serve verbatim
- `images/` — 19 high-DPI pure-Devanagari PNG charts (`01_वर्णः.png` … `19_वर्णमाला_स्थानमानचित्रम्.png`)
- `pdf/` — Individual printable PDFs + `00_सम्पूर्ण_संस्कृत_वर्णमाला.pdf` (combined 19-page PDF)
- `pratyahar/` — Standalone Pratyāhāra module (`index.html`, `maheshwara_sutra.png`, `maheshwara_sutra.pdf`)
- `panini/` — Reusable static-site Pāṇinian reference engine & canonical Upadeśa database (`wasm/vidyut_prakriya_bg.wasm`, `engine.js`, `README.md`, and `data/` containing all 2,229 Pāṇinian Dhātus, Aṣṭādhyāyī Sūtrapāṭha, Gaṇapāṭha, Uṇādipāṭha, Liṅgānuśāsanam, Phiṭ-sūtras, Vārttikas, Śabdapāṭha, Śivasūtras, and a 40,913-form Reverse Kṛdanta lookup index)
- `vakya/` — Graph-first Multi-Kriyā & Kṛdanta Vākya-Decomposer & Pāṇinian Compiler (`index.html`, `compiler.js`, `parser.js`): full-width interactive SVG semantic graph with Primary & Sub-Kriyā nodes, Multiple Abhihita (`★`), live Vidyut WASM recompilation across Tiṅanta & Kṛdanta realizations (`कर्तरि`, `कर्मणि`, `क्त`, `क्तवतुँ`, `शतृँ`, `तव्यत्`, `ल्युट्`, `क्त्वा`, `ल्यप्`, `तुमुँन्`), primary-kriyā flipping, graph editing, and full Aṣṭādhyāyī Vibhakti rule traceability (`2.3.2–71`)
- `ashtadhyayi/` — Beginner-friendly Aṣṭādhyāyī Explorer & Vidyut Workbench (`index.html`) with unified cross-data search & highlighted entity links across Kośa (4,004 words + Amarakosha synonyms), Dhātupāṭha (2,229 roots), Sūtrapāṭha (3,983 sūtras with English & Padaccheda), Gaṇapāṭha (262 groups), Śivasūtras, and Reverse Kṛdanta — plus live Vidyut WASM experiments (10 Lakāras, Abhihita voice, Sanādi, Upasarga, Kṛdanta, 8×3 Subanta, and clickable Aṣṭādhyāyī Prakriyā steps)
- `kridanta/` — Interactive course-aligned Kṛdanta learning studio (`index.html`) featuring the 30 taught Kṛt pratyayas, 3-level filter hierarchy, strict 1-hot Abhihita Kāraka rows, color-coded `इत्`/`अनुनासिक` highlights, inline 2,229-Dhātu Vidyut-Prakriya WASM & 7×3 Subanta explorer, step-by-step Aṣṭādhyāyī sūtra derivations, and a 40,913-form Reverse Kṛdanta Tracer
- `transliterate/` — Standalone English-to-Devanagari transliteration studio (`index.html`) supporting Easy Phonetic, ITRANS, Harvard-Kyoto, and IAST, Split Paragraph & Direct Inline IME modes, smart word suggestions, paragraph-by-paragraph copy, clickable Devanagari pad, and IAST preview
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
   - Vākya-Decomposer & Kāraka Graph: `https://<username>.github.io/<repo>/vakya/`
   - Beginner's Aṣṭādhyāyī & Vidyut Lab: `https://<username>.github.io/<repo>/ashtadhyayi/`
   - Kṛdanta learning studio: `https://<username>.github.io/<repo>/kridanta/`
   - English → Devanagari transliteration studio: `https://<username>.github.io/<repo>/transliterate/`

## Run the Local-Network Portal
```bash
python3 portal/server.py --host 0.0.0.0 --port 8080
```
- Local: `http://localhost:8080/` (Pratyāhāra module at `http://localhost:8080/pratyahar/`, Transliteration studio at `http://localhost:8080/transliterate/`)
- LAN: printed automatically on startup.
- Security: read-only (`GET`/`HEAD` only), strict asset allowlist, no directory listings, no path traversal, and `research_paper_relation/` & `.py` scripts are never exposed.

## Regenerate Charts
```bash
python3 generate_charts.py
```

# `/panini/` — Reusable Pāṇinian Upadeśa Database & Vidyut-Prakriya WASM Engine

A self-contained, static-site-ready (GitHub Pages compatible) Pāṇinian Sanskrit grammar engine and canonical Upadeśa reference database shared across all modules in `SamskritLearning` and available for future projects.

## Directory Layout

- `wasm/vidyut_prakriya_bg.wasm` + `wasm/vidyut_prakriya.js` — Release WebAssembly build of [Ambuda's `vidyut-prakriya`](https://github.com/ambuda-org/vidyut) (MIT license) implementing Pāṇini's *Aṣṭādhyāyī* for Kṛdantas, Subantas, Tiṅantas, Taddhitāntas, Strī-pratyayas, and Sanādi dhātus.
- `vidyut-prakriya.js` — Official ergonomic JS wrapper over the WASM bindings.
- `engine.js` — High-level ES module (`PaniniEngine`) with SLP1 ⇄ Devanagari ⇄ Roman transliteration, full 2,259-root Dhātupāṭha search, live Kṛdanta + Prakriyā + 7×3 Subanta derivation, Sūtrapāṭha lookup, and Reverse Kṛdanta Analyzer.
- `data/` — Canonical Pāṇinian Upadeśa datasets & pre-computed indices:
  - `dhatupatha.tsv` — All **2,259 Pāṇinian Dhātus** (SLP1 aupadeśika + svara + anubandhas + artha).
  - `dhatu_kosh.json` — Enriched 2,259-root JSON combining `dhatupatha.tsv` with Devanagari roots, English meanings, `पदी`, `सेट्/अनिट्/वेट्`, and `सकर्मक/अकर्मक` metadata from `ashtadhyayi-com/data`.
  - `krdanta_reverse.json` — Pre-computed reverse lookup index (**40,906 unique Kṛdanta forms**, **57,530 `(dhātu, pratyaya)` pairs**, **1,674 `ल्यप्` stems**) generated across all 2,259 roots via Vidyut.
  - `sutrapatha.tsv` & `sutras_kosh.json` — Complete *Aṣṭādhyāyī* (**3,983 sūtras**, 3,981 with beginner English meanings, Padaccheda, Sūtra type, and Anuvṛtti).
  - `shabdapatha.tsv` & `shabda_kosh.json` — Complete *Śabdapāṭha* + **3,500 Amarakosha headwords** (**4,004 total entries** with Sanskrit/English meanings, genders, and synonym lists).
  - `ganapatha.json` — Complete *Gaṇapāṭha*.
  - `unadipatha.tsv` — Complete *Uṇādipāṭha*.
  - `linganushasanam.tsv` — Complete *Liṅgānuśāsanam*.
  - `phit-sutras.tsv` — *Phiṭ-sūtras*.
  - `varttikas.tsv` — *Vārttikas*.
  - `shabdapatha.tsv` — *Śabdapāṭha* (Prātipadikas).
  - `shivasutra.json` & `pratyahara.json` — *Śivasūtras* and *Pratyāhāras*.
  - `krut_pratyay.json` & `krut_groups.json` — Kṛt pratyaya reference metadata.
  - `dhatupatha-ganasutras.tsv`, `extra-dhatus.tsv`, `namadhatu.tsv`, `kashika.tsv`, `kaumudi.tsv`.

## Quick Usage in Future Pages

```html
<script type="module">
  import { PaniniEngine, slp1ToDeva, devaToSlp1 } from '../panini/engine.js';

  await Promise.all([
    PaniniEngine.loadDhatuKosh(),
    PaniniEngine.loadReverseIndex(),
    PaniniEngine.loadSutrapatha(),
    PaniniEngine.loadWasm(),
  ]);

  // 1. Search any of the 2,259 Paninian dhatus
  const [nam] = PaniniEngine.searchDhatus('nam'); // 01.1136 णमँ (नम्)

  // 2. Derive Krdanta + Ashtadhyayi sutra-by-sutra Prakriya
  const res = PaniniEngine.deriveKrdanta(nam, 'kta'); // नत + steps

  // 3. Derive full 7x3 Subanta declension table (m / f / n)
  const table = PaniniEngine.deriveSubantaTable(res.krdantaArgs, 'm');

  // 4. Reverse-trace any Krdanta, Subanta, Upasarga form, or Compound
  const traces = PaniniEngine.reverseTraceKrdanta('नमस्कार');
  // -> नमस् (णमँ + असुन् उणादि) + कार (डुकृञ् + घञ्)
</script>
```

/**
 * Reusable Pāṇinian Reference Engine & Upadeśa Database Client
 * ============================================================
 * Built on Ambuda's Vidyut-Prakriya (WASM) + canonical Pāṇinian Upadeśa datasets
 * (Dhātupāṭha, Sūtrapāṭha, Gaṇapāṭha, Uṇādipāṭha, Liṅgānuśāsanam, Phiṭ-sūtras,
 * Vārttikas, Śabdapāṭha, Śivasūtras) + 40,906-form Reverse Kṛdanta Index.
 *
 * Usage in any page in SamskritLearning:
 *   import { PaniniEngine, slp1ToDeva, devaToSlp1 } from '../panini/engine.js';
 *   await PaniniEngine.loadDhatuKosh();
 *   await PaniniEngine.loadWasm();
 *   const dhatus = PaniniEngine.searchDhatus('nam');
 *   const res = PaniniEngine.deriveKrdanta(dhatus[0], 'kta');
 */

import {
  initWasm,
  Vidyut,
  Gana,
  Antargana,
  Krt,
  Sanadi,
  Linga,
  Vibhakti,
  Vacana,
  Lakara,
  Prayoga,
  Purusha,
  DhatuPada,
  Unadi,
} from './vidyut-prakriya.js';

// Resolve relative to this module so it works from /kridanta/, /transliterate/, or root /
const BASE_URL = new URL('./', import.meta.url);
const DATA_URL = new URL('./data/', BASE_URL);
const WASM_URL = new URL('./wasm/vidyut_prakriya_bg.wasm', BASE_URL);

// ============================================================================
// 0. PERSISTENT BROWSER CACHE STORAGE (WASM + KOŚA — 0 RE-FETCH ACROSS RELOADS!)
// ============================================================================
const CACHE_PREFIX = 'panini-kosh-';
const CACHE_NAME = 'panini-kosh-v5';
let _cacheOpenPromise = null;
let _cacheCleaned = false;
export const CACHE_STATS = { hits: 0, misses: 0, persistent: false };

async function getPersistentCache() {
  if (typeof caches === 'undefined') return null;
  if (!_cacheOpenPromise) {
    _cacheOpenPromise = caches.open(CACHE_NAME).then(cache => {
      CACHE_STATS.persistent = true;
      if (!_cacheCleaned) {
        _cacheCleaned = true;
        caches.keys().then(keys => {
          for (const k of keys) {
            if (k.startsWith(CACHE_PREFIX) && k !== CACHE_NAME) caches.delete(k).catch(() => {});
          }
        }).catch(() => {});
      }
      return cache;
    }).catch(() => null);
  }
  return _cacheOpenPromise;
}

/**
 * Safari/WebKit-safe persistent Cache Storage fetch:
 * - Never calls resp.clone() (avoids WebKit stream-teeing crashes on large payloads during hard reload)
 * - Reads ArrayBuffer once and stores a clean cloned Response into Cache Storage asynchronously
 * - Serves subsequent reloads & cross-page navigations straight from local disk cache (0 network wait!)
 */
async function cachedFetch(urlObj) {
  const urlStr = urlObj instanceof URL ? urlObj.href : String(urlObj);
  const cache = await getPersistentCache();
  if (cache) {
    try {
      const hit = await cache.match(urlStr);
      if (hit && hit.ok) {
        CACHE_STATS.hits++;
        return hit;
      }
    } catch (_) {}
  }
  CACHE_STATS.misses++;
  const resp = await fetch(urlObj);
  if (!resp || !resp.ok) return resp;
  const ct = resp.headers?.get('content-type') || (urlStr.endsWith('.wasm') ? 'application/wasm' : (urlStr.endsWith('.json') ? 'application/json' : 'text/plain'));
  const buf = await resp.arrayBuffer();
  if (cache) {
    // Store asynchronously using an independent ArrayBuffer copy so Safari never tees a live Response stream
    Promise.resolve().then(() =>
      cache.put(urlStr, new Response(buf.slice(0), { status: 200, headers: { 'Content-Type': ct } }))
    ).catch(() => {});
  }
  return new Response(buf, { status: 200, headers: { 'Content-Type': ct } });
}

// ============================================================================
// 1. SLP1 <-> DEVANAGARI <-> LOOSE ROMAN TRANSLITERATION
// ============================================================================
const SLP_VOWELS = {
  a: ['अ', ''], A: ['आ', 'ा'], i: ['इ', 'ि'], I: ['ई', 'ी'],
  u: ['उ', 'ु'], U: ['ऊ', 'ू'], f: ['ऋ', 'ृ'], F: ['ॠ', 'ॄ'],
  x: ['ऌ', 'ॢ'], X: ['ॡ', 'ॣ'], e: ['ए', 'े'], E: ['ऐ', 'ै'],
  o: ['ओ', 'ो'], O: ['औ', 'ौ'],
};

const SLP_CONS = {
  k: 'क', K: 'ख', g: 'ग', G: 'घ', N: 'ङ',
  c: 'च', C: 'छ', j: 'ज', J: 'झ', Y: 'ञ',
  w: 'ट', W: 'ठ', q: 'ड', Q: 'ढ', R: 'ण',
  t: 'त', T: 'थ', d: 'द', D: 'ध', n: 'न',
  p: 'प', P: 'फ', b: 'ब', B: 'भ', m: 'म',
  y: 'य', r: 'र', l: 'ल', v: 'व',
  S: 'श', z: 'ष', s: 'स', h: 'ह', L: 'ळ',
};

const DEVA_VOWELS = {
  'अ': 'a', 'आ': 'A', 'इ': 'i', 'ई': 'I', 'उ': 'u', 'ऊ': 'U',
  'ऋ': 'f', 'ॠ': 'F', 'ऌ': 'x', 'ॡ': 'X', 'ए': 'e', 'ऐ': 'E', 'ओ': 'o', 'औ': 'O',
};

const DEVA_MATRAS = {
  'ा': 'A', 'ि': 'i', 'ी': 'I', 'ु': 'u', 'ू': 'U', 'ृ': 'f', 'ॄ': 'F',
  'ॢ': 'x', 'ॣ': 'X', 'े': 'e', 'ै': 'E', 'ो': 'o', 'ौ': 'O',
};

const DEVA_CONS = {};
for (const [k, v] of Object.entries(SLP_CONS)) DEVA_CONS[v] = k;

export function slp1ToDeva(str) {
  if (!str) return '';
  let out = '';
  for (let i = 0; i < str.length; i++) {
    const ch = str[i];
    if (ch === '\\' || ch === '^' || ch === "'") continue; // strip Vedic svara marks for clean display
    if (SLP_CONS[ch]) {
      const nxt = str[i + 1];
      if (nxt && SLP_VOWELS[nxt]) {
        out += SLP_CONS[ch] + SLP_VOWELS[nxt][1];
        i++;
      } else {
        out += SLP_CONS[ch] + '्';
      }
    } else if (SLP_VOWELS[ch]) {
      out += SLP_VOWELS[ch][0];
    } else if (ch === 'M') {
      out += 'ं';
    } else if (ch === 'H') {
      out += 'ः';
    } else if (ch === '~') {
      out += 'ँ';
    } else if (ch === "'") {
      out += 'ऽ';
    } else {
      out += ch;
    }
  }
  return out;
}

export function devaToSlp1(str) {
  if (!str) return '';
  let out = '';
  for (let i = 0; i < str.length; i++) {
    const ch = str[i];
    if (DEVA_CONS[ch]) {
      out += DEVA_CONS[ch];
      const nxt = str[i + 1];
      if (nxt === '्') {
        i++;
      } else if (nxt && DEVA_MATRAS[nxt]) {
        out += DEVA_MATRAS[nxt];
        i++;
      } else {
        out += 'a';
      }
    } else if (DEVA_VOWELS[ch]) {
      out += DEVA_VOWELS[ch];
    } else if (ch === 'ं') {
      out += 'M';
    } else if (ch === 'ः') {
      out += 'H';
    } else if (ch === 'ँ') {
      out += '~';
    } else if (ch === 'ऽ') {
      out += "'";
    } else if (ch !== '\u200C' && ch !== '\u200D') {
      out += ch;
    }
  }
  return out;
}

export function isDevanagari(str) {
  return /[\u0900-\u097F]/.test(str || '');
}

/**
 * Fold SLP1 to a loose case/length/retroflex-insensitive lookup key so beginners typing
 * plain ASCII (e.g. "dataram", "kartaram", "pachakam", "pathitavan") find exact Paninian stems.
 */
export function foldSlp1(slp) {
  return (slp || '')
    .replace(/[~\\^']/g, '')
    .replace(/A/g, 'a').replace(/I/g, 'i').replace(/U/g, 'u')
    .replace(/F/g, 'f').replace(/X/g, 'x')
    .replace(/w/g, 't').replace(/W/g, 'T')
    .replace(/q/g, 'd').replace(/Q/g, 'D')
    .replace(/[RNY]/g, 'n')
    .replace(/[Sz]/g, 's')
    .replace(/M/g, 'm').replace(/H/g, 'h');
}

/**
 * Convert loose ASCII / IAST / HK / ITRANS Roman input into candidate SLP1 strings.
 * Prioritizes HK/IAST/ITRANS digraph conversion (bh->B, th->T, dh->D, sh->S, ksh->kz, etc.)
 * so mixed Roman like "lokAbhirAmaM" or "dAsharathaH" NEVER decodes as bogus "b+h" / "s+h"!
 */
export function romanToSlp1Candidates(raw) {
  const s = (raw || '').trim();
  if (!s) return [];
  const out = new Set();

  const hasDigraphs = /(ksh|chh|kh|gh|ch|jh|th|dh|ph|bh|sh|aa|ii|uu|jn)/i.test(s);
  const hasIastDiacritics = /[āīūṛṝḷṅñṭḍṇśṣṃḥ]/i.test(s);
  const hasCaseDistinction = s !== s.toLowerCase();

  // 1. Case-preserving IAST / Harvard-Kyoto / ITRANS -> SLP1 (handles lokAbhirAmaM -> lokABirAmaM, dAsharathaH -> dASaraTaH!)
  const hkIast = s
    .replace(/ā/g, 'A').replace(/ī/g, 'I').replace(/ū/g, 'U')
    .replace(/ṛ/g, 'f').replace(/ṝ/g, 'F').replace(/ḷ/g, 'x')
    .replace(/ṅ/g, 'N').replace(/ñ/g, 'Y').replace(/ṭ/g, 'w').replace(/ḍ/g, 'q').replace(/ṇ/g, 'R')
    .replace(/ś/g, 'S').replace(/ṣ/g, 'z').replace(/ṃ/g, 'M').replace(/ḥ/g, 'H')
    .replace(/aa/g, 'A').replace(/ii/g, 'I').replace(/uu/g, 'U')
    .replace(/ksh/g, 'kz').replace(/sh/g, 'S')
    .replace(/chh/g, 'C').replace(/ch/g, 'c')
    .replace(/kh/g, 'K').replace(/gh/g, 'G').replace(/jh/g, 'J')
    .replace(/th/g, 'T').replace(/dh/g, 'D').replace(/ph/g, 'P').replace(/bh/g, 'B')
    .replace(/jn/g, 'jY')
    .replace(/ai/g, 'E').replace(/au/g, 'O');

  if (hasDigraphs || hasIastDiacritics) {
    out.add(hkIast);
  } else if (/^[a-zA-Z~\\^']+$/.test(s)) {
    // Pure SLP1 (no Roman digraphs like bh/sh/th)
    out.add(s);
    if (hkIast !== s) out.add(hkIast);
  } else {
    out.add(hkIast);
  }

  // 2. Loose all-lowercase Roman -> SLP1 ONLY when user did not type explicit uppercase HK/SLP1 vowels/consonants
  if (!hasCaseDistinction) {
    const lo = s.toLowerCase()
      .replace(/aa/g, 'A').replace(/ii/g, 'I').replace(/ee/g, 'I').replace(/uu/g, 'U').replace(/oo/g, 'U')
      .replace(/ri(?=[bcdfghjklmnpqrstvwxyz]|$)/g, 'f')
      .replace(/ai/g, 'E').replace(/au/g, 'O')
      .replace(/ksh/g, 'kz').replace(/sh/g, 'S').replace(/chh/g, 'C').replace(/ch/g, 'c')
      .replace(/kh/g, 'K').replace(/gh/g, 'G').replace(/jh/g, 'J')
      .replace(/th/g, 'T').replace(/dh/g, 'D').replace(/ph/g, 'P').replace(/bh/g, 'B')
      .replace(/jn/g, 'jY').replace(/gy/g, 'jY');
    out.add(lo);
  }

  const variants = new Set();
  out.forEach(v => variants.add(v));
  for (const cand of [...out]) {
    if (!hasCaseDistinction && cand.includes('kara')) variants.add(cand.replace(/kara/g, 'kAra'));
    if (cand.includes('pra') && cand.includes('nam')) {
      variants.add(cand.replace(/pranam/g, 'praRam'));
      variants.add(cand.replace(/pranama/g, 'praRAma'));
    }
  }
  return [...variants].filter(Boolean);
}

// ============================================================================
// 2. VIDYUT MAPPINGS (Gana, Krt, Linga, Vibhakti, Vacana)
// ============================================================================
const GANA_ENUM = {
  1: Gana.Bhvadi,
  2: Gana.Adadi,
  3: Gana.Juhotyadi,
  4: Gana.Divadi,
  5: Gana.Svadi,
  6: Gana.Tudadi,
  7: Gana.Rudhadi,
  8: Gana.Tanadi,
  9: Gana.Kryadi,
  10: Gana.Curadi,
};

// Maps course + extra pratyaya IDs to Vidyut Krt / Sanadi / Prefix specs
export const PRATYAYA_VIDYUT_MAP = {
  trch:    { krt: 'tfc',     deva: 'तृच्',     course: true },
  ach:     { krt: 'ac',      deva: 'अच्',      course: true },
  nini:    { krt: 'Rini',    deva: 'णिनिँ',    course: true },
  lyu:     { krt: 'lyu',     deva: 'ल्यु',     course: true },
  nvul:    { krt: 'Rvul',    deva: 'ण्वुल्',    course: true },
  ktavatu: { krt: 'ktavatu', deva: 'क्तवतुँ',  course: true },
  shatr:   { krt: 'Satf',    deva: 'शतृँ',     course: true, sat: true },
  shanach: { krt: 'SAnac',   deva: 'शानच्',    course: true, sat: true },
  an:      { krt: 'aR',      deva: 'अण्',      course: true },
  ka:      { krt: 'ka',      deva: 'क',        course: true },
  kvip:    { krt: 'kvip',    deva: 'क्विप्',    course: true },
  ta_krt:  { krt: 'wa',      deva: 'ट',        course: true },
  da_krt:  { krt: 'qa',      deva: 'ड',        course: true },
  khach:   { krt: 'Kac',     deva: 'खच्',      course: true },
  tavyat:  { krt: 'tavyat',  deva: 'तव्यत्',    course: true },
  aniyar:  { krt: 'anIyar',  deva: 'अनीयर्',   course: true },
  yat:     { krt: 'yat',     deva: 'यत्',      course: true },
  nyat:    { krt: 'Ryat',    deva: 'ण्यत्',     course: true },
  kyap:    { krt: 'kyap',    deva: 'क्यप्',     course: true },
  ghan:    { krt: 'GaY',     deva: 'घञ्',      course: true },
  ktin:    { krt: 'ktin',    deva: 'क्तिन्',    course: true },
  ap:      { krt: 'ap',      deva: 'अप्',      course: true },
  ang:     { krt: 'aN',      deva: 'अङ्',      course: true },
  yuch:    { krt: 'yuc',     deva: 'युच् (णिच्)', course: true, sanadi: ['Ric'] },
  a_san:   { krt: 'a',       deva: 'अ (सन्)',   course: true, sanadi: ['san'] },
  ktva:    { krt: 'ktvA',    deva: 'क्त्वा',    course: true, avyaya: true },
  lyap:    { krt: 'ktvA',    deva: 'ल्यप्',     course: true, avyaya: true, defaultPrefix: 'pra' },
  tumun:   { krt: 'tumun',   deva: 'तुमुँन्',  course: true, avyaya: true },
  kta:     { krt: 'kta',     deva: 'क्त',      course: true },
  lyut:    { krt: 'lyuw',    deva: 'ल्युट्',    course: true },
  // Extra Paninian Krt pratyayas (for reverse tracing)
  kvasu:   { krt: 'kvasu',   deva: 'क्वसुँ',   course: false },
  kanach:  { krt: 'kAnac',   deva: 'कानच्',    course: false },
  namul:   { krt: 'Ramul',   deva: 'णमुल्',    course: false, avyaya: true },
  nvi:     { krt: 'Rvi',     deva: 'ण्वि',     course: false },
  ktic:    { krt: 'ktic',    deva: 'क्तिच्',    course: false },
  uka:     { krt: 'Uka',     deva: 'ऊक',       course: false },
  varac:   { krt: 'varac',   deva: 'वरच्',     course: false },
  na_krt:  { krt: 'Ra',      deva: 'ण',        course: false },
  sha_krt: { krt: 'Sa',      deva: 'श',        course: false },
  athuc:   { krt: 'aTuc',    deva: 'अथुच्',    course: false },
  nan:     { krt: 'naN',     deva: 'नङ्',      course: false },
  manin:   { krt: 'manin',   deva: 'मनिन्',    course: false },
  vanip:   { krt: 'vanip',   deva: 'वनिप्',    course: false },
  kvanip:  { krt: 'kvanip',  deva: 'क्वनिप्',   course: false },
  ghinun:  { krt: 'GinuR',   deva: 'घिनुण्',    course: false },
  unadi_asun: { unadi: 'asun', deva: 'असुन् (उणादि)', course: false },
};

const VIBHAKTIS = [
  Vibhakti.Prathama,
  Vibhakti.Dvitiya,
  Vibhakti.Trtiya,
  Vibhakti.Caturthi,
  Vibhakti.Panchami,
  Vibhakti.Sasthi,
  Vibhakti.Saptami,
];

const VIBHAKTIS_ALL = [
  Vibhakti.Prathama,
  Vibhakti.Dvitiya,
  Vibhakti.Trtiya,
  Vibhakti.Caturthi,
  Vibhakti.Panchami,
  Vibhakti.Sasthi,
  Vibhakti.Saptami,
  Vibhakti.Sambodhana,
];

const PURUSHAS = [Purusha.Prathama, Purusha.Madhyama, Purusha.Uttama];

export const LAKARA_LIST = [
  { key: 'Lat',      sa: 'लट्',       en: 'Present',          val: Lakara.Lat },
  { key: 'Lit',      sa: 'लिट्',      en: 'Remote Past',      val: Lakara.Lit },
  { key: 'Lut',      sa: 'लुट्',      en: 'Periphrastic Fut', val: Lakara.Lut },
  { key: 'Lrt',      sa: 'लृट्',      en: 'Simple Future',    val: Lakara.Lrt },
  { key: 'Lot',      sa: 'लोट्',      en: 'Imperative',       val: Lakara.Lot },
  { key: 'Lan',      sa: 'लङ्',       en: 'Imperfect Past',   val: Lakara.Lan },
  { key: 'VidhiLin', sa: 'विधिलिङ्',  en: 'Optative / Should',val: Lakara.VidhiLin },
  { key: 'AshirLin', sa: 'आशीर्लिङ्', en: 'Benedictive',      val: Lakara.AshirLin },
  { key: 'Lun',      sa: 'लुङ्',      en: 'Aorist Past',      val: Lakara.Lun },
  { key: 'Lrn',      sa: 'लृङ्',      en: 'Conditional',      val: Lakara.Lrn },
];

const VACANAS = [Vacana.Eka, Vacana.Dvi, Vacana.Bahu];

const LINGA_MAP = {
  m: Linga.Pum,
  f: Linga.Stri,
  n: Linga.Napumsaka,
};

// 22 Paninian Upasargas (SLP1 -> Devanagari) + common sandhi prefixes
const UPASARGAS = [
  ['prati', 'प्रति'], ['pari', 'परि'], ['parA', 'परा'], ['aBi', 'अभि'],
  ['aDi', 'अधि'], ['anu', 'अनु'], ['ava', 'अव'], ['apa', 'अप'],
  ['api', 'अपि'], ['ati', 'अति'], ['upa', 'उप'], ['pra', 'प्र'],
  ['sam', 'सम्'], ['saM', 'सम्'], ['saN', 'सम्'], ['nis', 'निस्'],
  ['nir', 'निर्'], ['niH', 'निः'], ['dus', 'दुस्'], ['dur', 'दुर्'],
  ['ud', 'उद्'], ['ut', 'उत्'], ['un', 'उद्'], ['ul', 'उद्'],
  ['vi', 'वि'], ['ni', 'नि'], ['su', 'सु'], ['A', 'आङ्'],
];

// Reverse Ac-Sandhi Upasarga splitter (SLP1): handles direct prefixes PLUS Savarṇa-Dīrgha (प्रा→प्र+अ/आ),
// Guṇa (प्रे→प्र+इ/ई, प्रो→प्र+उ/ऊ, अवे→अव+इ/ई), Vṛddhi (प्रै→प्र+ए/ऐ, उपै→उप+ए/ऐ), Yaṇ (व्य→वि+, प्रत्य→प्रति+, अन्व→अनु+, अध्य→अधि+, अभ्य→अभि+, पर्य→परि+, अत्य→अति+),
// and i/u Dīrgha (वी→वि+इ/ई, अधी→अधि+इ/ई, अनू→अनु+उ/ऊ)!
function splitUpasargaWithSandhi(slpWord, allowDouble = true, looseRoman = false) {
  const out = [];
  const seen = new Set();
  const canonPfx = (u) => (u === 'saM' || u === 'saN' || u === 'san') ? 'sam'
    : (u === 'ut' || u === 'un' || u === 'ul') ? 'ud'
    : (u === 'nir' || u === 'niH') ? 'nis'
    : (u === 'dur') ? 'dus'
    : (u === 'A') ? 'AN'
    : u;
  const push = (rest, upSlp, upDeva, prePfx = '', preDeva = '') => {
    if (!rest || rest.length < 2) return;
    const pfx = prePfx ? `${prePfx},${canonPfx(upSlp)}` : canonPfx(upSlp);
    const fullDeva = preDeva ? `${preDeva}+${upDeva}` : upDeva;
    const k = `${pfx}|${rest}`;
    if (seen.has(k)) return;
    seen.add(k);
    out.push({ rest, pfx, upDeva: fullDeva });
    if (rest.startsWith('R')) {
      const nRest = 'n' + rest.slice(1);
      const nk = `${pfx}|${nRest}`;
      if (!seen.has(nk)) { seen.add(nk); out.push({ rest: nRest, pfx, upDeva: fullDeva }); }
    }
    if (rest.startsWith('z')) {
      const sRest = 's' + rest.slice(1);
      const sk = `${pfx}|${sRest}`;
      if (!seen.has(sk)) { seen.add(sk); out.push({ rest: sRest, pfx, upDeva: fullDeva }); }
    }
  };

  // Include assimilated 'san' (सन्निहित → सम्+नि+हित) alongside standard UPASARGAS
  const EXTRA_UPAS = [...UPASARGAS, ['san', 'सम्']];
  const singleHits = [];

  for (const [upSlp, upDeva] of EXTRA_UPAS) {
    const startLen = out.length;
    // 1. Direct literal prefix
    if (slpWord.length > upSlp.length + 2 && slpWord.startsWith(upSlp)) {
      const after = slpWord.slice(upSlp.length);
      push(after, upSlp, upDeva);
      // Loose lowercase Roman (e.g. "samprapte", "praptavan", "upagata" where user wrote short 'a' instead of 'A'/'aa')!
      if (looseRoman && upSlp.endsWith('a')) {
        push('A' + after, upSlp, upDeva);
        push('a' + after, upSlp, upDeva);
      }
      if (looseRoman && upSlp.endsWith('i')) {
        push('i' + after, upSlp, upDeva);
        push('I' + after, upSlp, upDeva);
      }
      if (looseRoman && upSlp.endsWith('u')) {
        push('u' + after, upSlp, upDeva);
        push('U' + after, upSlp, upDeva);
      }
    }
    // 2. a/A-ending upasargas (प्र, उप, अप, अव, परा): Dīrgha (A), Guṇa (e/o), Vṛddhi (E/O), Pararūpa (e/o)
    if (upSlp.endsWith('a') && slpWord.length > upSlp.length + 2) {
      const stem = upSlp.slice(0, -1);
      const after = slpWord.slice(upSlp.length);
      if (slpWord.startsWith(stem + 'A')) {
        push('A' + after, upSlp, upDeva); // प्राप्तवान् → प्र + आप्तवान्, उपागतः → उप + आगतः
        push('a' + after, upSlp, upDeva); // प्रारब्ध → प्र + आरब्ध, प्रास्त → प्र + अस्त
      } else if (slpWord.startsWith(stem + 'e')) {
        push('i' + after, upSlp, upDeva); // उपेतः → उप + इतः, प्रेत्य → प्र + इत्य
        push('I' + after, upSlp, upDeva); // प्रेरितः → प्र + ईरितः, अवेक्ष्य → अव + ईक्ष्य
        push('e' + after, upSlp, upDeva); // प्रेजते → प्र + एजते (6.1.94 पररूप)
      } else if (slpWord.startsWith(stem + 'o')) {
        push('u' + after, upSlp, upDeva); // प्रोक्तम् → प्र + उक्तम्, प्रोत्थित → प्र + उत्थित
        push('U' + after, upSlp, upDeva); // प्रोढ → प्र + ऊढ
        push('o' + after, upSlp, upDeva); // उपोषति → उप + ओषति (6.1.94 पररूप)
      } else if (slpWord.startsWith(stem + 'E')) {
        push('e' + after, upSlp, upDeva); // उपैति → उप + एति (6.1.89)
        push('E' + after, upSlp, upDeva);
      } else if (slpWord.startsWith(stem + 'O')) {
        push('o' + after, upSlp, upDeva);
        push('O' + after, upSlp, upDeva);
        push('U' + after, upSlp, upDeva); // प्रौढः → प्र + ऊढः
      }
    }
    // 3. i-ending upasargas (प्रति, परि, अभि, अधि, अपि, अति, वि, नि): Yaṇ (y) + Savarṇa Dīrgha (I)
    if (upSlp.endsWith('i') && slpWord.length > upSlp.length + 2) {
      const stem = upSlp.slice(0, -1);
      if (slpWord.startsWith(stem + 'y')) {
        push(slpWord.slice(upSlp.length), upSlp, upDeva); // व्याख्यातः → वि + आख्यातः, प्रत्युक्तम् → प्रति + उक्तम्
      } else if (slpWord.startsWith(stem + 'I')) {
        const after = slpWord.slice(upSlp.length);
        push('i' + after, upSlp, upDeva); // अधीतम् → अधि + इतम्, अतीतः → अति + इतः
        push('I' + after, upSlp, upDeva); // वीक्ष्य → वि + ईक्ष्य, परीक्ष्य → परि + ईक्ष्य
      }
    }
    // 4. u-ending upasargas (अनु, सु): Yaṇ (v) + Savarṇa Dīrgha (U)
    if (upSlp.endsWith('u') && slpWord.length > upSlp.length + 2) {
      const stem = upSlp.slice(0, -1);
      if (slpWord.startsWith(stem + 'v')) {
        push(slpWord.slice(upSlp.length), upSlp, upDeva); // अन्विष्टः → अनु + इष्टः, स्वागतम् → सु + आगतम्
      } else if (slpWord.startsWith(stem + 'U')) {
        const after = slpWord.slice(upSlp.length);
        push('u' + after, upSlp, upDeva); // सूक्तम् → सु + उक्तम्, अनूदितम् → अनु + उदितम्
        push('U' + after, upSlp, upDeva);
      }
    }
    // 5. आङ् (A) + Guṇa (e/o)
    if (upSlp === 'A' && slpWord.length > 3) {
      if (slpWord.startsWith('e')) { push('i' + slpWord.slice(1), upSlp, upDeva); push('I' + slpWord.slice(1), upSlp, upDeva); }
      if (slpWord.startsWith('o')) { push('u' + slpWord.slice(1), upSlp, upDeva); push('U' + slpWord.slice(1), upSlp, upDeva); }
    }
    for (let k = startLen; k < out.length; k++) singleHits.push(out[k]);
  }

  // 2-Upasarga chain pass (e.g. सम्प्राप्ते → सम्+प्र+आप्त, सन्निहिते → सम्+नि+हित, उपागतः → उप+आङ्+गत, व्यवस्थितः → वि+अव+स्थित!)
  if (allowDouble && slpWord.length >= 6) {
    const CHAIN_FIRST = new Set(['sam', 'upa', 'vi', 'pra', 'abhi', 'aBi', 'prati', 'anu', 'su', 'ati', 'pari', 'nis', 'ud']);
    for (const s1 of singleHits) {
      if (!CHAIN_FIRST.has(s1.pfx) || s1.rest.length < 4) continue;
      for (const s2 of splitUpasargaWithSandhi(s1.rest, false, looseRoman)) {
        const pfx = `${s1.pfx},${s2.pfx}`;
        const k = `${pfx}|${s2.rest}`;
        if (seen.has(k)) continue;
        seen.add(k);
        out.push({ rest: s2.rest, pfx, upDeva: `${s1.upDeva}+${s2.upDeva}` });
      }
    }
  }
  return out;
}

// Common Subanta endings (SLP1) -> possible stem endings to test during reverse lookup
const SUBANTA_STRIPS = [
  ['AnAm', ['a', 'A']], ['ARAm', ['a', 'A']], ['InAm', ['I', 'i', 'in']], ['IRAm', ['I', 'i', 'in']],
  ['ena', ['a']], ['eRa', ['a']], ['Aya', ['a']], ['At', ['a']], ['sya', ['a']],
  ['ezu', ['a']], ['Asu', ['A']], ['izu', ['i']], ['Izu', ['I']], ['eByaH', ['a']], ['AByAm', ['a', 'A']],
  ['Ani', ['a']], ['ARi', ['a']], ['AH', ['a', 'A']], ['An', ['a']], ['O', ['a']],
  ['AyE', ['A']], ['AyAH', ['A']], ['AyAm', ['A']], ['ayA', ['A']], ['Am', ['A']],
  ['vAn', ['vat']], ['vantO', ['vat']], ['vantaH', ['vat']], ['vantam', ['vat']], ['vatI', ['vat']], ['vatIm', ['vat']],
  ['vati', ['vat']], ['vatA', ['vat']], ['vate', ['vat']], ['vataH', ['vat']], ['vatsu', ['vat']],
  ['ntO', ['t']], ['ntaH', ['t']], ['ntam', ['t']], ['ntI', ['t']], ['nti', ['t']], ['n', ['t']],
  ['tsu', ['t']], ['tyAm', ['t']], ['tIm', ['t']], ['ti', ['t']], ['taH', ['t']], ['te', ['t']],
  ['tA', ['tf', 't']], ['tArO', ['tf']], ['tAraH', ['tf']], ['tAram', ['tf']], ['trI', ['tf']], ['trA', ['tf']], ['tre', ['tf']],
  ['inAm', ['in']], ['iRAm', ['in']], ['inam', ['in']], ['iRam', ['in']], ['inA', ['in']], ['iRA', ['in']],
  ['inaH', ['in']], ['iRaH', ['in']], ['inI', ['in']], ['iRI', ['in']], ['I', ['in', 'a', 'f']],
  ['am', ['a', '']], ['im', ['i']], ['Im', ['I']], ['iH', ['i']], ['aH', ['a', 'as', '']],
  ['H', ['']], ['m', ['']], ['M', ['']], ['e', ['a', 'A']], ['A', ['a']], ['a', ['']],
];

// 22 Canonical Paninian Upasargas with semantic English glosses
export const UPASARGA_LIST = [
  { slp1: '',      deva: '--',   en: '' },
  { slp1: 'pra',   deva: 'प्र',   en: 'forth, forward, intensely' },
  { slp1: 'parA',  deva: 'परा',  en: 'away, back, opposite' },
  { slp1: 'apa',   deva: 'अप',   en: 'away, off, removing' },
  { slp1: 'sam',   deva: 'सम्',  en: 'together, completely' },
  { slp1: 'anu',   deva: 'अनु',  en: 'after, along, following' },
  { slp1: 'ava',   deva: 'अव',   en: 'down, off, away' },
  { slp1: 'nis',   deva: 'निस्', en: 'out of, completely, without' },
  { slp1: 'nir',   deva: 'निर्', en: 'out, free from, away' },
  { slp1: 'dus',   deva: 'दुस्', en: 'badly, with difficulty' },
  { slp1: 'dur',   deva: 'दुर्', en: 'badly, hard to' },
  { slp1: 'vi',    deva: 'वि',   en: 'apart, distinctly, specially' },
  { slp1: 'AN',    deva: 'आङ्',  en: 'towards, back, fully' },
  { slp1: 'ni',    deva: 'नि',   en: 'down, into, within' },
  { slp1: 'aDi',   deva: 'अधि',  en: 'over, upon, above' },
  { slp1: 'api',   deva: 'अपि',  en: 'near, onto, also' },
  { slp1: 'ati',   deva: 'अति',  en: 'beyond, excessively' },
  { slp1: 'su',    deva: 'सु',   en: 'well, easily, auspiciously' },
  { slp1: 'ud',    deva: 'उद्',  en: 'up, upwards, out' },
  { slp1: 'aBi',   deva: 'अभि',  en: 'towards, facing, fully' },
  { slp1: 'prati', deva: 'प्रति', en: 'back, towards, against' },
  { slp1: 'pari',  deva: 'परि',  en: 'around, completely' },
  { slp1: 'upa',   deva: 'उप',   en: 'near, towards, sub-' },
];

export const SANADI_GLOSS = [
  { key: '',       sa: '--',     en: 'Simple root (कर्तरि / direct action)', prayoga: 'Kartari', sanadi: [] },
  { key: 'yak',    sa: 'यक्',    en: 'Passive / Impersonal (कर्मणि / भावे — "is being ...ed")', prayoga: 'Karmani', sanadi: [] },
  { key: 'nic',    sa: 'णिच्',   en: 'Causative (प्रेरणार्थे — "causes to ...")', prayoga: 'Kartari', sanadi: ['Ric'] },
  { key: 'nic_yak',sa: 'णिच्+यक्', en: 'Passive Causative ("is caused to ...")', prayoga: 'Karmani', sanadi: ['Ric'] },
  { key: 'san',    sa: 'सन्',    en: 'Desiderative (इच्छार्थे — "desires to ...")', prayoga: 'Kartari', sanadi: ['san'] },
  { key: 'yaN',    sa: 'यङ्',    en: 'Intensive / Frequentative (पौनःपुन्ये — "repeatedly ...")', prayoga: 'Kartari', sanadi: ['yaN'] },
  { key: 'yaNluk', sa: 'यङ्लुक्', en: 'Intensive without य ("intensely ...")', prayoga: 'Kartari', sanadi: ['yaNluk'] },
];

// Atomic Sanādi pratyayas for multi-level recursive Dhātu chaining (३.१.३२ सनाद्यन्ता धातवः)
export const SANADI_ATOMS = [
  { id: 'Ric',    sa: 'णिच्',    sutra: '३.१.२६', en: 'Causative ("causes to ...")',          wrap: a => `cause to ${a}` },
  { id: 'san',    sa: 'सन्',     sutra: '३.१.७',  en: 'Desiderative ("desires to ...")',      wrap: a => `desire to ${a}` },
  { id: 'yaN',    sa: 'यङ्',     sutra: '३.१.२२', en: 'Intensive ("repeatedly/intensely ...")', wrap: a => `repeatedly ${a}` },
  { id: 'yaNluk', sa: 'यङ्लुक्',  sutra: '२.४.७४', en: 'Intensive without य ("intensely ...")', wrap: a => `intensely ${a}` },
];

// Denominative (नामधातु) Sanādi pratyayas turning any Prātipadika into a new Dhātu (३.१.८+)
export const NAMA_SANADI_ATOMS = [
  { id: 'kyac',   sa: 'क्यच्',   sutra: '३.१.८',  en: 'desire X for oneself / treat as X', wrap: s => `desire ${s} for oneself` },
  { id: 'kAmyac', sa: 'काम्यच्', sutra: '३.१.९',  en: 'wish for X for oneself',            wrap: s => `wish for ${s}` },
  { id: 'kyaN',   sa: 'क्यङ्',   sutra: '३.१.११', en: 'behave/act like X',                 wrap: s => `behave like ${s}` },
  { id: 'Ric',    sa: 'णिच्',    sutra: '३.१.२१', en: 'make into / act as X',              wrap: s => `make into ${s}` },
];

// Vidyut-verified Taddhita pratyayas for multi-level recursive Prātipadika chaining (१.२.४६ + ४.१.७६+)
export const TADDHITA_CHAIN_ATOMS = [
  { id: 'tva',   sa: 'त्व (भावः)',         sutra: '५.१.११९', linga: 'n', en: 'abstract state ("-ness / state of being ...")', wrap: s => `state of being ${s}` },
  { id: 'tal',   sa: 'तल् (-ता भावः)',     sutra: '५.१.११९', linga: 'f', en: 'abstract state fem. ("-ness / quality of ...")', wrap: s => `quality of ${s}` },
  { id: 'tarap', sa: 'तरप् (-तर)',        sutra: '५.३.५७',  linga: null, en: 'comparative ("more ...")',                      wrap: s => `more ${s}` },
  { id: 'tamap', sa: 'तमप् (-तम)',        sutra: '५.३.५५',  linga: null, en: 'superlative ("most ...")',                      wrap: s => `most ${s}` },
  { id: 'Wak',   sa: 'ठक् (-इक)',         sutra: '४.२.६०',  linga: null, en: 'pertaining to / adept in ("-ic / related to ...")', wrap: s => `related to ${s}` },
  { id: 'aR',    sa: 'अण् (आदिवृद्धि)',    sutra: '४.१.८३',  linga: null, en: 'descendant / belonging to ("of / from ...")',    wrap: s => `belonging to ${s}` },
  { id: 'iY',    sa: 'इञ् (अपत्यम्)',     sutra: '४.१.९५',  linga: 'm',  en: 'patronymic ("son/descendant of ...")',           wrap: s => `descendant of ${s}` },
  { id: 'matup', sa: 'मतुँप् (-मत्/-वत्)', sutra: '५.२.९४',  linga: null, en: 'possessing ("endowed with ...")',                wrap: s => `possessing ${s}` },
  { id: 'ini~',  sa: 'इनिँ (-इन्)',       sutra: '५.२.११५', linga: null, en: 'possessing ("having ...")',                      wrap: s => `having ${s}` },
  { id: 'mayaw', sa: 'मयट् (-मय)',        sutra: '४.३.१४३', linga: null, en: 'made of / full of ("consisting of ...")',        wrap: s => `full of ${s}` },
  { id: 'ka',    sa: 'क (स्वार्थे/अल्पे)', sutra: '५.३.७०',  linga: null, en: 'diminutive / affectionate ("little / dear ...")', wrap: s => `little ${s}` },
];

export const SAMASA_CHAIN_TYPES = [
  { id: 'tatpuruza',   sa: 'तत्पुरुषः',  en: 'Determinative (X of/in/by Y)' },
  { id: 'karmaDAraya', sa: 'कर्मधारयः', en: 'Appositional / Descriptive (adj + noun)' },
  { id: 'dvandva',     sa: 'द्वन्द्वः',   en: 'Copulative (X and Y)' },
  { id: 'bahuvrIhi',   sa: 'बहुव्रीहिः', en: 'Possessive exocentric (one whose ...)' },
];

export const KRT_SEMANTIC_GLOSS = {
  trch:    { sa: 'तृच्',     abhi: 'कर्ता',      en: 'agent / habitual doer ("one who ...")',          tpl: v => `one who ${v}` },
  nvul:    { sa: 'ण्वुल्',    abhi: 'कर्ता',      en: 'agent / doer ("one who ...")',                   tpl: v => `one who ${v}` },
  shatr:   { sa: 'शतृँ',     abhi: 'कर्ता',      en: 'present active participle ("...-ing")',          tpl: v => `while doing (${v})` },
  shanach: { sa: 'शानच्',    abhi: 'कर्ता/कर्म', en: 'present middle/passive participle ("...-ing / being ...ed")', tpl: v => `${v} (ongoing / passive)` },
  kta:     { sa: 'क्त',      abhi: 'कर्म/भाव',   en: 'past passive participle ("...ed / completed")',   tpl: v => `${v} (completed / passive)` },
  ktavatu: { sa: 'क्तवतुँ',   abhi: 'कर्ता',      en: 'past active participle ("one who has ...ed")',   tpl: v => `has done (${v})` },
  tavyat:  { sa: 'तव्यत्',   abhi: 'कर्म/भाव',   en: 'gerundive / obligation ("should / ought to be ...")', tpl: v => `should be (${v})` },
  aniyar:  { sa: 'अनीयर्',   abhi: 'कर्म/भाव',   en: 'gerundive / worthiness ("worthy of being ...")', tpl: v => `worthy to be (${v})` },
  yat:     { sa: 'यत्',      abhi: 'कर्म/भाव',   en: 'gerundive / fitness ("fit to be ...")',          tpl: v => `fit to be (${v})` },
  kyap:    { sa: 'क्यप्',    abhi: 'कर्म/भाव',   en: 'gerundive / obligation ("to be ...")',           tpl: v => `to be (${v})` },
  nyat:    { sa: 'ण्यत्',    abhi: 'कर्म/भाव',   en: 'gerundive / capability ("able/ought to be ...")', tpl: v => `ought to be (${v})` },
  lyut:    { sa: 'ल्युट्',   abhi: 'भाव/करण',    en: 'action noun / instrument ("the act/means of ...")', tpl: v => `act of (${v})` },
  ghany:   { sa: 'घञ्',      abhi: 'भाव/कारक',   en: 'verbal action / result noun ("act/state of ...")', tpl: v => `act / state of (${v})` },
  ktin:    { sa: 'क्तिन्',   abhi: 'भाव',        en: 'feminine abstract action noun ("the act of ...")', tpl: v => `act of (${v})` },
  ktva:    { sa: 'क्त्वा',   abhi: 'भाव (अव्यय)', en: 'prior action converb ("having ...ed")',         tpl: v => `after / having (${v})` },
  lyap:    { sa: 'ल्यप्',    abhi: 'भाव (अव्यय)', en: 'prefixed prior action converb ("having ...ed")', tpl: v => `after / having (${v})` },
  tumun:   { sa: 'तुमुँन्',  abhi: 'भाव (अव्यय)', en: 'infinitive of purpose ("in order to ...")',     tpl: v => `in order to ${v}` },
  ach:     { sa: 'अच्',      abhi: 'कर्ता',      en: 'agent noun ("one who ...")',                    tpl: v => `doer of ${v}` },
  nini:    { sa: 'णिनिँ',    abhi: 'कर्ता',      en: 'habitual agent ("accustomed to ...")',           tpl: v => `one accustomed to ${v}` },
  lyu:     { sa: 'ल्यु',     abhi: 'कर्ता',      en: 'agent adjective ("one who ...")',               tpl: v => `one who ${v}` },
  an:      { sa: 'अण्',      abhi: 'कर्ता',      en: 'upapada agent ("maker/doer of ...")',            tpl: v => `maker / doer of ${v}` },
  ka:      { sa: 'क',        abhi: 'कर्ता',      en: 'upapada agent ("who ...")',                      tpl: v => `one who ${v}` },
  kvip:    { sa: 'क्विप्',   abhi: 'कर्ता',      en: 'root-noun agent ("one who ...")',                tpl: v => `one who ${v}` },
  ta_krt:  { sa: 'ट',        abhi: 'कर्ता',      en: 'agent noun ("one who ...")',                    tpl: v => `one who ${v}` },
  da_krt:  { sa: 'ड',        abhi: 'कर्ता',      en: 'agent noun ("one who ...")',                    tpl: v => `one who ${v}` },
  khach:   { sa: 'खच्',      abhi: 'कर्ता',      en: 'agent with object ("one who ...")',              tpl: v => `one who ${v}` },
  kvasu:   { sa: 'क्वसुँ',   abhi: 'कर्ता',      en: 'perfect active participle ("who has ...ed")',    tpl: v => `one who had ${v}` },
  kanach:  { sa: 'कानच्',    abhi: 'कर्ता/कर्म', en: 'perfect middle participle ("who has ...ed")',    tpl: v => `one who had ${v}` },
  yuch:    { sa: 'युच्',     abhi: 'कर्ता',      en: 'habitual agent ("inclined to ...")',             tpl: v => `one inclined to ${v}` },
  a_san:   { sa: 'अ (सन्)',  abhi: 'कर्ता',      en: 'desiderative agent ("wishing to ...")',          tpl: v => `one wishing to ${v}` },
};

export const VIBHAKTI_CONTEXT_GLOSS = [
  { sa: 'प्रथमा',     short: 'प्रथमा',   en: 'subject / predicate (abhihita)', prep: '' },
  { sa: 'द्वितीया',   short: 'द्वितीया', en: 'direct object / goal',           prep: '[object]' },
  { sa: 'तृतीया',    short: 'तृतीया',  en: 'by / with (agent or means)',     prep: 'by / with' },
  { sa: 'चतुर्थी',   short: 'चतुर्थी', en: 'to / for (recipient)',           prep: 'to / for' },
  { sa: 'पञ्चमी',    short: 'पञ्चमी',  en: 'from / out of (source)',         prep: 'from' },
  { sa: 'षष्ठी',     short: 'षष्ठी',   en: 'of / belonging to (relation)',   prep: 'of' },
  { sa: 'सप्तमी',    short: 'सप्तमी',  en: 'in / on / at (locus)',           prep: 'in / on' },
  { sa: 'सम्बोधनम्', short: 'सम्बो.',  en: 'direct address ("O ...!")',      prep: 'O' },
];

export const LAKARA_ENGLISH = {
  Lat:      { sa: 'लट्',        en: 'present tense',          cue: '' },
  Lot:      { sa: 'लोट्',       en: 'imperative (command / prayer)', cue: 'imperative:' },
  Lan:      { sa: 'लङ्',        en: 'imperfect past',         cue: 'did' },
  Vidhilin: { sa: 'विधिलिङ्',   en: 'optative (should / may)', cue: 'should / may' },
  Lrt:      { sa: 'लृट्',       en: 'simple future',          cue: 'will' },
  Lit:      { sa: 'लिट्',       en: 'remote perfect past',    cue: 'had' },
  Lun:      { sa: 'लुङ्',       en: 'aorist past',            cue: 'did' },
  Lut:      { sa: 'लुट्',       en: 'periphrastic future',    cue: 'shall' },
  Ashirlin: { sa: 'आशीर्लिङ्',  en: 'benedictive (blessing)', cue: 'may' },
  Lrn:      { sa: 'लृङ्',       en: 'conditional (would have)', cue: 'would' },
};

// ============================================================================
// 3. SINGLETON ENGINE
// ============================================================================
class PaniniEngineImpl {
  constructor() {
    this.dhatus = null;
    this.dhatuByCode = new Map();
    this.reverse = null;
    this.reverseFolded = null;
    this.sutras = null;
    this.sutrasKosh = null;
    this.sutraByCode = new Map();
    this.shabdas = null;
    this.enGloss = null;
    this.koshaFull = null;
    this.koshaFullCount = 0;
    this._koshaFolded = null;
    this.ganas = null;
    this.wordToGanas = new Map();
    this.shivasutras = null;
    this.pratyaharas = null;
    this.tinantaIndex = null;
    this.subantaReverse = null;
    this.vidyut = null;
    this._wasmPromise = null;
    this._koshPromise = null;
    this._revPromise = null;
    this._sutraPromise = null;
    this._sutraKoshPromise = null;
    this._shabdaPromise = null;
    this._enGlossPromise = null;
    this._koshaFullPromise = null;
    this._ganaPromise = null;
    this._shivaPromise = null;
    this._tinPromise = null;
    this._subRevPromise = null;
  }

  get cacheStats() {
    return CACHE_STATS;
  }

  async clearLocalCache() {
    if (typeof caches === 'undefined') return false;
    try {
      const keys = await caches.keys();
      await Promise.all(keys.filter(k => k.startsWith(CACHE_PREFIX)).map(k => caches.delete(k)));
      _cacheOpenPromise = null;
      return true;
    } catch (_) {
      return false;
    }
  }

  async loadEnglishGloss() {
    if (this.enGloss) return this.enGloss;
    if (!this._enGlossPromise) {
      this._enGlossPromise = cachedFetch(new URL('en_gloss.json', DATA_URL))
        .then(r => (r.ok ? r.json() : {}))
        .then(data => {
          this.enGloss = data || {};
          return this.enGloss;
        })
        .catch(() => {
          this.enGloss = {};
          return this.enGloss;
        });
    }
    return this._enGlossPromise;
  }

  /**
   * Load full 54,600+ headword Śabdakośa (Apte + Macdonell + Curated, with gender & Pāṇinian vyutpatti).
   * Cached permanently in local Cache Storage so subsequent reloads take <150ms.
   */
  async loadFullKosha() {
    if (this.koshaFull) return this.koshaFull;
    if (!this._koshaFullPromise) {
      this._koshaFullPromise = cachedFetch(new URL('kosha_full.json', DATA_URL))
        .then(r => (r.ok ? r.json() : {}))
        .then(data => {
          this.koshaFull = data || {};
          this.koshaFullCount = Object.keys(this.koshaFull).length;
          return this.koshaFull;
        })
        .catch(() => {
          this.koshaFull = {};
          this.koshaFullCount = 0;
          return this.koshaFull;
        });
    }
    return this._koshaFullPromise;
  }

  _ensureKoshaFolded() {
    if (this._koshaFolded || !this.koshaFull) return this._koshaFolded;
    const map = new Map();
    for (const w of Object.keys(this.koshaFull)) {
      const fk = foldSlp1(devaToSlp1(w));
      let arr = map.get(fk);
      if (!arr) { arr = []; map.set(fk, arr); }
      if (arr.length < 6) arr.push(w);
    }
    this._koshaFolded = map;
    return map;
  }

  /**
   * Parse a packed kosha_full entry "lg|vyut|en" into a uniform Kośa object.
   */
  getKoshaEntry(wordDeva) {
    if (!wordDeva) return null;
    const w = wordDeva.trim();
    if (this.shabdas) {
      const sh = this.shabdas.find(x => x.w === w);
      if (sh) {
        if (this.koshaFull && this.koshaFull[w]) {
          const [, vyut, en] = this.koshaFull[w].split('|', 3);
          return { ...sh, vyut: sh.vyut || vyut || '', en: sh.en || en || '' };
        }
        return sh;
      }
    }
    if (this.koshaFull && this.koshaFull[w]) {
      const [l, vyut, en] = this.koshaFull[w].split('|', 3);
      return { w, l: l || 'm', vyut: vyut || '', en: en || '', ar: '', syn: '', src: 'ap', _idx: 90000 };
    }
    if (this.enGloss && this.enGloss[w]) {
      return { w, l: '', vyut: '', en: this.enGloss[w], ar: '', syn: '', src: 'ap', _idx: 95000 };
    }
    return null;
  }

  /**
   * Look up clean English meaning for a Devanagari pratipadika / word stem.
   */
  getWordEnglish(wordDeva) {
    if (!wordDeva) return '';
    const w = wordDeva.trim().replace(/[।॥]+/g, '');
    if (!w) return '';
    const tryLookup = (k) => {
      if (!k) return '';
      if (this.enGloss && this.enGloss[k]) return this.enGloss[k];
      if (this.koshaFull && this.koshaFull[k]) {
        const parts = this.koshaFull[k].split('|', 3);
        if (parts[2]) return parts[2];
      }
      if (this.shabdas) {
        const hit = this.shabdas.find(s => s.w === k && s.en);
        if (hit) return hit.en;
      }
      return '';
    };
    const direct = tryLookup(w);
    if (direct) return direct;
    // Try stripping final visarga / anusvara / म्
    const norm = w.endsWith('ं') ? w.slice(0, -1) + 'म्' : w;
    for (const cand of [norm, w.replace(/ः$/, ''), w.replace(/म्$/, ''), w.replace(/ं$/, '')]) {
      const hit = tryLookup(cand);
      if (hit) return hit;
    }
    // Check known honorific / prefix split (e.g. श्रीराम -> auspicious + Rāma)
    if (w.startsWith('श्री') && w.length > 4) {
      const tail = tryLookup(w.slice(4));
      if (tail) return `auspicious / Lord ${tail}`;
    }
    if (w.startsWith('महा') && w.length > 4) {
      const tail = tryLookup(w.slice(4));
      if (tail) return `great ${tail}`;
    }
    return '';
  }

  /**
   * Build a step-by-step compositional English meaning (base + upasarga + sanadi/krt pratyaya + vibhakti/lakara -> finalEn).
   */
  composeEnglishMeaning(spec = {}) {
    const chain = [];
    const VAC_EN = ['', ' (dual: 2)', ' (plural)'];
    const VAC_SA = ['एक.', 'द्वि.', 'बहु.'];
    const PUR_EN = ['he/she/it', 'you', 'I'];
    const PUR_PL_EN = ['they', 'you all', 'we'];
    const PUR_DU_EN = ['they two', 'you two', 'we two'];

    const cleanVerbPhrase = (raw) => {
      let s = (raw || '').split(/[,;]/)[0].trim();
      s = s.replace(/^to\s+/i, '').replace(/\btake way\b/i, 'take away').trim();
      return s || 'act';
    };

    const joinVerbUp = (v, dir) => {
      if (!dir) return v;
      if (v.toLowerCase().includes(dir.toLowerCase())) return v;
      return `${v} ${dir}`;
    };

    const upList = String(spec.prefix || '')
      .split(',')
      .map(s => s.trim())
      .filter(Boolean)
      .map(p => UPASARGA_LIST.find(u => u.slp1 === p || u.deva === p) || { slp1: p, deva: slp1ToDeva(p), en: '' });
    const upDirAll = upList.map(u => (u.en || '').split(',')[0].trim()).filter(Boolean).join(' + ');

    if (spec.kind === 'tinanta') {
      const d = spec.dhatu || null;
      const baseEn = (spec.customEn || '').trim() || (d && d.en) || (d && d.ar) || '';
      const verbShort = cleanVerbPhrase(baseEn);

      upList.forEach((u, ui) => {
        chain.push({ tag: upList.length > 1 ? `उपसर्ग #${ui + 1}` : 'उपसर्ग', sa: u.deva, en: u.en || 'verbal prefix' });
      });
      const isNama = !!spec.namaStem;
      let action = '';
      if (isNama) {
        const nsMeta = NAMA_SANADI_ATOMS.find(x => x.id === spec.namaSanadi) || NAMA_SANADI_ATOMS[0];
        const stemEnClean = (spec.customEn || '').trim() || this.getWordEnglish(spec.namaStem) || spec.namaStem;
        chain.push({ tag: 'नामधातु', sa: `${spec.namaStem} + ${nsMeta.sa}`, en: nsMeta.wrap(stemEnClean.split(',')[0].trim()) });
        action = joinVerbUp(nsMeta.wrap(stemEnClean.split(',')[0].trim()), upDirAll);
      } else {
        if (d) {
          chain.push({ tag: 'धातु', sa: d.r + ' (' + (d.ar || '') + ')', en: baseEn || 'verbal root' });
        }
        action = joinVerbUp(verbShort, upDirAll);
      }

      const sanChainArr = Array.isArray(spec.sanadiChain) && spec.sanadiChain.length
        ? spec.sanadiChain
        : ((SANADI_GLOSS.find(s => s.key === (spec.sanadiKey || '')) || {}).sanadi || []);

      if (sanChainArr.length) {
        for (const sid of sanChainArr) {
          const atom = SANADI_ATOMS.find(a => a.id === sid);
          if (atom) {
            chain.push({ tag: 'सनादि', sa: atom.sa + ' (' + atom.sutra + ')', en: atom.en });
            action = atom.wrap(action);
          }
        }
      }
      if (spec.sanadiKey === 'yak' || spec.sanadiKey === 'nic_yak' || spec.prayoga === 'Karmani') {
        chain.push({ tag: 'प्रयोग', sa: 'कर्मणि (यक्)', en: 'passive voice ("be ...ed")' });
        action = `be ${action} (passive)`;
      } else if (spec.prayoga === 'Bhave') {
        chain.push({ tag: 'प्रयोग', sa: 'भावे (यक्)', en: 'impersonal voice' });
        action = `it is ${action} (impersonal)`;
      }

      const lakInfo = LAKARA_ENGLISH[spec.lakara || 'Lat'] || LAKARA_ENGLISH.Lat;
      const pur = spec.purusha ?? 0;
      const vac = spec.vacana ?? 0;
      const subj = vac === 2 ? PUR_PL_EN[pur] : (vac === 1 ? PUR_DU_EN[pur] : PUR_EN[pur]);
      const purSa = ['प्रथम', 'मध्यम', 'उत्तम'][pur] + ' ' + VAC_SA[vac];
      chain.push({ tag: 'लकार/तिङ्', sa: lakInfo.sa + ' • ' + purSa, en: `${lakInfo.en} (${subj})` });

      let finalEn = '';
      if (spec.lakara === 'Lot') finalEn = `${pur === 1 ? '' : subj + ' — '}${action}! (${lakInfo.en})`;
      else if (lakInfo.cue) finalEn = `${subj} ${lakInfo.cue} ${action}`;
      else finalEn = `${subj} ${action}`;

      return {
        baseEn,
        prefixEn: upDirAll,
        pratyayaEn: sanChainArr.length ? sanChainArr.map(s => SANADI_ATOMS.find(a => a.id === s)?.sa || s).join(' + ') : `${lakInfo.sa}: ${lakInfo.en}`,
        contextEn: `${lakInfo.sa} • ${purSa}`,
        finalEn,
        chain,
      };
    }

    // SUBANTA (plain / avyaya / krdanta / taddhita / samasa)
    const stem = spec.stem || '';
    const isKrd = !!spec.isKrdanta && !!spec.dhatu;
    const d = spec.dhatu || null;
    const rawWordEn = (spec.customEn || '').trim() || this.getWordEnglish(stem);
    const baseEn = isKrd ? ((d?.en || d?.ar || '') || rawWordEn) : (rawWordEn || '');
    const krtMeta = isKrd && spec.krtId ? KRT_SEMANTIC_GLOSS[spec.krtId] : null;

    let stemCoreEn = rawWordEn;
    if (isKrd) {
      upList.forEach((u, ui) => {
        chain.push({ tag: upList.length > 1 ? `उपसर्ग #${ui + 1}` : 'उपसर्ग', sa: u.deva, en: u.en || 'verbal prefix' });
      });
      if (d) {
        chain.push({ tag: 'धातु', sa: d.r + (d.ar ? ' (' + d.ar + ')' : ''), en: d.en || d.ar || '' });
      }
      let verbWithUp = joinVerbUp(cleanVerbPhrase(d?.en || d?.ar || ''), upDirAll);
      if (Array.isArray(spec.sanadiChain) && spec.sanadiChain.length) {
        for (const sid of spec.sanadiChain) {
          const atom = SANADI_ATOMS.find(a => a.id === sid);
          if (atom) {
            chain.push({ tag: 'सनादि', sa: atom.sa, en: atom.en });
            verbWithUp = atom.wrap(verbWithUp);
          }
        }
      }
      if (krtMeta) {
        chain.push({ tag: 'कृत्-प्रत्यय', sa: krtMeta.sa + ' [' + krtMeta.abhi + ']', en: krtMeta.en });
        stemCoreEn = rawWordEn || krtMeta.tpl(verbWithUp);
      } else {
        stemCoreEn = rawWordEn || verbWithUp;
      }
    } else if (stem) {
      chain.push({ tag: spec.isAvyaya ? 'अव्यय' : 'प्रातिपदिक', sa: stem, en: baseEn || '(enter custom English gloss)' });
      stemCoreEn = baseEn || stem;
    }

    // Compose recursive Prātipadika chain stages (तद्धित / स्त्री-प्रत्यय / समास)
    if (Array.isArray(spec.pratChain) && spec.pratChain.length) {
      for (const st of spec.pratChain) {
        if (st.type === 'taddhita') {
          const ta = TADDHITA_CHAIN_ATOMS.find(x => x.id === st.pratyaya);
          if (ta) {
            chain.push({ tag: 'तद्धित', sa: ta.sa, en: ta.en });
            stemCoreEn = ta.wrap((stemCoreEn || stem || 'base').split(';')[0].trim());
          }
        } else if (st.type === 'stri') {
          chain.push({ tag: 'स्त्री-प्रत्यय', sa: 'टाप् / ङीप् (४.१.३)', en: 'feminine stem' });
          stemCoreEn = `female ${((stemCoreEn || stem || '').split(';')[0].trim())}`;
        } else if (st.type === 'samasa_pre' || st.type === 'samasa_post') {
          const otherClean = (st.otherStem || '').trim();
          const otherEn = this.getWordEnglish(otherClean) || otherClean;
          const sMeta = SAMASA_CHAIN_TYPES.find(x => x.id === st.samasaType) || SAMASA_CHAIN_TYPES[0];
          chain.push({ tag: 'समास', sa: `${sMeta.sa} (${otherClean})`, en: sMeta.en });
          const curShort = (stemCoreEn || stem || '').split(';')[0].trim();
          const othShort = (otherEn || '').split(',')[0].trim();
          stemCoreEn = st.type === 'samasa_pre' ? `${othShort}-${curShort}` : `${curShort}-${othShort}`;
        }
      }
    }

    if (spec.isAvyaya || (krtMeta && krtMeta.abhi.includes('अव्यय'))) {
      return {
        baseEn: baseEn || stemCoreEn,
        prefixEn: upDirAll,
        pratyayaEn: krtMeta ? `${krtMeta.sa}: ${krtMeta.en}` : 'अव्यय (indeclinable)',
        contextEn: 'अव्ययम् (no vibhakti)',
        finalEn: stemCoreEn || 'indeclinable',
        chain,
      };
    }

    const vib = spec.vibhakti ?? 0;
    const vac = spec.vacana ?? 0;
    const vInfo = VIBHAKTI_CONTEXT_GLOSS[vib] || VIBHAKTI_CONTEXT_GLOSS[0];
    const shortNoun = (stemCoreEn || stem || 'word').split(';')[0].trim();
    const numNote = VAC_EN[vac];

    chain.push({ tag: 'सुप्-विभक्ति', sa: vInfo.sa + ' ' + VAC_SA[vac], en: vInfo.en + numNote });

    let finalEn = '';
    if (vib === 0) finalEn = `${shortNoun}${numNote}`;
    else if (vib === 1) finalEn = `${shortNoun}${numNote} [object]`;
    else if (vib === 7) finalEn = `O ${shortNoun}${numNote}!`;
    else finalEn = `${vInfo.prep} ${shortNoun}${numNote}`;

    return {
      baseEn: baseEn || rawWordEn,
      prefixEn: upDirAll,
      pratyayaEn: krtMeta ? `${krtMeta.sa}: ${krtMeta.en}` : '',
      contextEn: `${vInfo.sa} ${VAC_SA[vac]} — ${vInfo.en}`,
      finalEn,
      chain,
    };
  }

  async loadDhatuKosh() {
    if (this.dhatus) return this.dhatus;
    if (!this._koshPromise) {
      this._koshPromise = cachedFetch(new URL('dhatu_kosh.json', DATA_URL))
        .then(r => {
          if (!r.ok) throw new Error(`Failed to load dhatu_kosh.json (${r.status})`);
          return r.json();
        })
        .then(data => {
          this.dhatus = data.dhatus;
          this.dhatuByCode.clear();
          this.dhatus.forEach((d, idx) => {
            d._idx = idx;
            d._arLow = (d.ar || '').toLowerCase();
            d._enLow = (d.en || '').toLowerCase();
            d._aClean = (d.a || '').replace(/[~\\^]/g, '').toLowerCase();
            this.dhatuByCode.set(d.c, d);
          });
          return this.dhatus;
        });
    }
    return this._koshPromise;
  }

  async loadReverseIndex() {
    if (this.reverse) return this.reverse;
    if (!this._revPromise) {
      this._revPromise = cachedFetch(new URL('krdanta_reverse.json', DATA_URL))
        .then(r => {
          if (!r.ok) throw new Error(`Failed to load krdanta_reverse.json (${r.status})`);
          return r.json();
        })
        .then(data => {
          this.reverse = data;
          // Build reverseFolded lazily on first folded lookup to avoid a 40k-entry memory spike on boot!
          this.reverseFolded = null;
          return data;
        });
    }
    return this._revPromise;
  }

  _ensureReverseFolded() {
    if (this.reverseFolded || !this.reverse) return this.reverseFolded;
    const folded = new Map();
    for (const [formSlp, arr] of Object.entries(this.reverse.forms || {})) {
      const fk = foldSlp1(formSlp);
      let list = folded.get(fk);
      if (!list) { list = []; folded.set(fk, list); }
      if (list.length < 10) list.push([formSlp, arr]);
    }
    this.reverseFolded = folded;
    return folded;
  }

  async loadSutrapatha() {
    if (this.sutras) return this.sutras;
    if (!this._sutraPromise) {
      this._sutraPromise = Promise.all([
        cachedFetch(new URL('sutrapatha.tsv', DATA_URL)).then(r => r.ok ? r.text() : ''),
        cachedFetch(new URL('varttikas.tsv', DATA_URL)).then(r => r.ok ? r.text() : ''),
        cachedFetch(new URL('unadipatha.tsv', DATA_URL)).then(r => r.ok ? r.text() : ''),
      ]).then(([sutraTsv, vartTsv, unadiTsv]) => {
        const map = new Map();
        const parseTsv = (txt, prefix = '') => {
          const lines = txt.split(/\r?\n/);
          for (let i = 1; i < lines.length; i++) {
            const cols = lines[i].split('\t');
            if (cols.length >= 2 && cols[0]) {
              map.set(prefix + cols[0].trim(), slp1ToDeva(cols[1].trim()));
            }
          }
        };
        parseTsv(sutraTsv, '');
        parseTsv(vartTsv, 'v:');
        parseTsv(unadiTsv, 'u:');
        this.sutras = map;
        return map;
      });
    }
    return this._sutraPromise;
  }

  async loadWasm() {
    if (this.vidyut) return this.vidyut;
    if (!this._wasmPromise) {
      this._wasmPromise = (async () => {
        // Always instantiate from ArrayBuffer (avoids WebKit/Safari WebAssembly.instantiateStreaming crashes on CacheStorage Responses!)
        const wasmResp = await cachedFetch(WASM_URL);
        const buf = await wasmResp.arrayBuffer();
        await initWasm({ module_or_path: buf });
        const v = new Vidyut();
        try {
          const tsv = await cachedFetch(new URL('dhatupatha.tsv', DATA_URL)).then(r => r.text());
          v.loadDhatupatha(tsv);
        } catch (_) {
          // Non-fatal; direct derive* APIs still work
        }
        this.vidyut = v;
        return v;
      })();
    }
    return this._wasmPromise;
  }

  /** Fetch any canonical Upadesha file in /panini/data/ for future projects. */
  async loadUpadesha(filename) {
    const res = await cachedFetch(new URL(filename, DATA_URL));
    if (!res.ok) throw new Error(`Upadesha file not found: ${filename}`);
    return filename.endsWith('.json') ? res.json() : res.text();
  }

  async loadSutrasKosh() {
    if (this.sutrasKosh) return this.sutrasKosh;
    if (!this._sutraKoshPromise) {
      this._sutraKoshPromise = cachedFetch(new URL('sutras_kosh.json', DATA_URL))
        .then(r => {
          if (!r.ok) throw new Error(`Failed to load sutras_kosh.json (${r.status})`);
          return r.json();
        })
        .then(data => {
          this.sutrasKosh = data.sutras || [];
          this.sutraByCode.clear();
          this.sutrasKosh.forEach((s, idx) => {
            s._idx = idx;
            const [a, p] = s.c.split('.').map(Number);
            s._a = a; s._p = p;
            s._eLow = (s.e || '').toLowerCase();
            s._enLow = (s.en || '').toLowerCase();
            this.sutraByCode.set(s.c, s);
          });
          return this.sutrasKosh;
        });
    }
    return this._sutraKoshPromise;
  }

  async loadShabdaKosh() {
    if (this.shabdas) return this.shabdas;
    if (!this._shabdaPromise) {
      this._shabdaPromise = cachedFetch(new URL('shabda_kosh.json', DATA_URL))
        .then(r => {
          if (!r.ok) throw new Error(`Failed to load shabda_kosh.json (${r.status})`);
          return r.json();
        })
        .then(data => {
          this.shabdas = data.words || [];
          this.shabdas.forEach((w, idx) => {
            w._idx = idx;
            w._enLow = (w.en || '').toLowerCase();
          });
          return this.shabdas;
        });
    }
    return this._shabdaPromise;
  }

  async loadGanapatha() {
    if (this.ganas) return this.ganas;
    if (!this._ganaPromise) {
      this._ganaPromise = cachedFetch(new URL('ganapatha.json', DATA_URL))
        .then(r => {
          if (!r.ok) throw new Error(`Failed to load ganapatha.json (${r.status})`);
          return r.json();
        })
        .then(data => {
          const raw = data.data || [];
          this.wordToGanas.clear();
          this.ganas = raw.map((g, idx) => {
            const members = (g.words || '')
              .replace(/<<[^>]*>>/g, '')
              .replace(/\[\[[^\]]*\]\]/g, '')
              .split(/[।|,\n]+/)
              .map(x => x.trim())
              .filter(x => x && x.length <= 24 && !x.includes('गणसूत्र'));
            const item = {
              idx,
              ind: g.ind,
              name: (g.name || '').trim(),
              sutra: (g.sutra || '').trim(),
              vartika: (g.vartika || '').trim(),
              wordsRaw: g.words || '',
              members,
            };
            for (const m of members) {
              const arr = this.wordToGanas.get(m);
              if (arr) { if (arr.length < 12) arr.push(item); }
              else this.wordToGanas.set(m, [item]);
            }
            return item;
          });
          return this.ganas;
        });
    }
    return this._ganaPromise;
  }

  async loadShivasutras() {
    if (this.shivasutras && this.pratyaharas) return { shivasutras: this.shivasutras, pratyaharas: this.pratyaharas };
    if (!this._shivaPromise) {
      this._shivaPromise = Promise.all([
        cachedFetch(new URL('shivasutra.json', DATA_URL)).then(r => r.json()),
        cachedFetch(new URL('pratyahara.json', DATA_URL)).then(r => r.json()),
      ]).then(([ss, pr]) => {
        this.shivasutras = ss.data || [];
        this.pratyaharas = pr.data || [];
        return { shivasutras: this.shivasutras, pratyaharas: this.pratyaharas };
      });
    }
    return this._shivaPromise;
  }

  async loadSubantaReverse() {
    if (this.subantaReverse) return this.subantaReverse;
    if (!this._subRevPromise) {
      this._subRevPromise = cachedFetch(new URL('subanta_reverse.json', DATA_URL))
        .then(r => (r.ok ? r.json() : null))
        .then(data => {
          this.subantaReverse = data;
          return data;
        })
        .catch(() => null);
    }
    return this._subRevPromise;
  }

  /**
   * O(1) lookup in the 9,200+ precomputed Vidyut Subanta reverse index (irregulars like गो->गाम्, राजन्->राज्ञा, अप्->अपाम्, pronouns, Śabdapāṭha).
   */
  lookupSubantaReverse(wordDeva) {
    if (!this.subantaReverse || !wordDeva) return [];
    const norm = wordDeva.trim().endsWith('ं') ? wordDeva.trim().slice(0, -1) + 'म्' : wordDeva.trim();
    const slp = isDevanagari(norm) ? devaToSlp1(norm) : norm;
    const raw = this.subantaReverse.forms[slp] || this.subantaReverse.forms[slp.replace(/M$/, 'm')] || [];
    const { stems, lingas } = this.subantaReverse;
    return raw.map(([si, li, vib, vac]) => {
      const stem = stems[si];
      const linga = lingas[li] || 'm';
      const meta = this.getKoshaEntry(stem);
      return {
        stem,
        linga,
        vibhakti: vib,
        vacana: vac,
        en: meta?.en || this.getWordEnglish(stem) || '',
        vyut: meta?.vyut || '',
        verified: true,
        source: 'subanta-index',
      };
    });
  }

  /**
   * Live Vidyut Reverse Subanta analyzer across all 54,643 Kośa stems (for any inflected noun not in subanta_reverse.json, e.g. अध्यापकेन, विद्यालयेषु).
   */
  analyzeSubantaFull(word) {
    if (!word) return [];
    const rawW = word.trim().replace(/[।॥,;.!?]+/g, '');
    if (!rawW) return [];
    let norm = rawW;
    if (!isDevanagari(norm)) {
      const cands = romanToSlp1Candidates(norm);
      norm = slp1ToDeva(cands[0] || norm);
    }
    if (norm.endsWith('ं')) norm = norm.slice(0, -1) + 'म्';

    const results = [];
    const seen = new Set();
    const push = (item) => {
      const k = `${item.stem}|${item.linga}|${item.vibhakti}|${item.vacana}`;
      if (seen.has(k)) return;
      seen.add(k);
      results.push(item);
    };

    // 1. Precomputed Vidyut reverse index (instant O(1), covers all irregulars like गो->गाम्, राजन्->राज्ञा, pronouns!)
    for (const h of this.lookupSubantaReverse(norm)) push(h);

    // 2. Live Vidyut stem-strip & verify against full 54k Kośa for any regular/derived stem
    if (this.vidyut) {
      const slp = devaToSlp1(norm);
      const STRIPS = [
        ['AByAm', [['a','m'],['a','n'],['A','f']]],
        ['AnAm',  [['a','m'],['a','n'],['A','f']]], ['ARAm', [['a','m'],['a','n'],['A','f']]],
        ['eByaH', [['a','m'],['a','n']]], ['AByaH', [['A','f']]],
        ['AyAm',  [['A','f']]], ['AyAH', [['A','f']]], ['AyE', [['A','f']]], ['ayA', [['A','f']]],
        ['Asu',   [['A','f']]], ['ABiH', [['A','f']]],
        ['ena',   [['a','m'],['a','n']]], ['eRa', [['a','m'],['a','n']]],
        ['Aya',   [['a','m'],['a','n']]], ['At',  [['a','m'],['a','n']]],
        ['asya',  [['a','m'],['a','n']]], ['ezu', [['a','m'],['a','n']]],
        ['Ani',   [['a','n']]], ['ARi', [['a','n']]],
        ['AH',    [['a','m'],['A','f']]], ['An', [['a','m']]], ['EH', [['a','m'],['a','n']]],
        ['ayoH',  [['a','m'],['a','n'],['A','f']]],
        ['am',    [['a','m'],['a','n'],['','m'],['','f'],['','n']]], ['Am', [['A','f'],['','f'],['','m'],['','n']]], ['aH', [['a','m'],['','m'],['','f']]],
        ['O',     [['a','m']]], ['e', [['a','m'],['a','n'],['A','f']]], ['A', [['A','f'],['an','m']]],
        ['iByAm', [['i','m'],['i','f']]], ['uByAm', [['u','m'],['u','f']]],
        ['InAm',  [['i','m'],['i','f'],['I','f']]], ['UnAm', [['u','m'],['u','f']]],
        ['inA',   [['i','m'],['in','m']]], ['iRA', [['i','m'],['in','m']]],
        ['unA',   [['u','m']]], ['uRA', [['u','m']]],
        ['aye',   [['i','m'],['i','f']]], ['ave', [['u','m'],['u','f']]],
        ['eH',    [['i','m'],['i','f']]], ['oH', [['u','m'],['u','f']]],
        ['im',    [['i','m'],['i','f']]], ['um', [['u','m'],['u','f']]],
        ['iH',    [['i','m'],['i','f']]], ['uH', [['u','m'],['u','f'],['f','m'],['f','f']]],
        ['Im',    [['I','f']]], ['IH', [['I','f']]],
        ['yAH',   [['I','f'],['i','f']]], ['yAm', [['I','f'],['i','f']]], ['yE', [['I','f'],['i','f']]], ['yA', [['I','f'],['i','f']]],
        ['tAram', [['tf','m']]], ['tArO', [['tf','m']]], ['tAraH', [['tf','m']]], ['tA', [['tf','m']]],
        ['Aram', [['f','m'],['f','f']]], ['ArO', [['f','m'],['f','f']]], ['AraH', [['f','m'],['f','f']]],
        ['aram', [['f','m'],['f','f']]], ['arO', [['f','m'],['f','f']]], ['araH', [['f','m'],['f','f']]],
        ['wA', [['wf','m']]], ['DA', [['Df','m']]], ['QA', [['Qf','m']]], ['WA', [['Wf','m']]],
        ['trI', [['tf','f']]], ['trIm', [['tf','f']]], ['tryO', [['tf','f']]], ['tryAH', [['tf','f']]], ['tryA', [['tf','f']]],
        ['vantam', [['vat','m']]], ['vantO', [['vat','m']]], ['vantaH', [['vat','m']]], ['vAn', [['vat','m']]], ['vatI', [['vat','f']]], ['vatIm', [['vat','f']]],
        ['mantam', [['mat','m']]], ['mantO', [['mat','m']]], ['mantaH', [['mat','m']]], ['mAn', [['mat','m']]], ['matI', [['mat','f']]], ['matIm', [['mat','f']]],
        ['Antam', [['at','m']]], ['AntO', [['at','m']]], ['AntaH', [['at','m']]], ['An', [['at','m']]],
        ['yAMsam', [['yas','m']]], ['yAMsO', [['yas','m']]], ['yAMsaH', [['yas','m']]], ['yAn', [['yas','m']]], ['yasI', [['yas','f']]],
        ['vAMsam', [['vas','m']]], ['vAMsO', [['vas','m']]], ['vAMsaH', [['vas','m']]], ['uzA', [['vas','m']]], ['uzI', [['vas','f']]],
        ['ntam',  [['t','m']]], ['ntO', [['t','m']]], ['ntaH', [['t','m']]], ['ntI', [['t','f']]], ['ntIm', [['t','f']]],
      ];

      const hyps = [];
      const hSeen = new Set();
      const addH = (stemDeva, lg) => {
        if (!stemDeva || stemDeva.length < 2) return;
        const k = stemDeva + '|' + lg;
        if (hSeen.has(k)) return;
        hSeen.add(k);
        const meta = this.getKoshaEntry(stemDeva);
        if (meta) {
          const lgMatch = (meta.l === lg || meta.l === 't' || !meta.l) ? 100 : 10;
          hyps.push({ stem: stemDeva, linga: lg, meta, score: lgMatch + (meta.src === 'sp' ? 50 : 0) });
          return;
        }
        // Compound Samāsa fallback (e.g. लोकाभिराम → लोक + अभिराम, सर्वसम्पद् → सर्व + सम्पद्, पुत्रलाभ → पुत्र + लाभ)
        if (stemDeva.length >= 5) {
          const sam = this.splitSamasaCompound(stemDeva);
          if (sam) {
            const tLg = sam.tailMeta?.l || 't';
            const lgMatch = (tLg === lg || tLg === 't' || !tLg) ? 85 : 25;
            const enParts = [sam.headMeta?.en, sam.tailMeta?.en].filter(Boolean).map(e => e.split(/[;,]/)[0].trim());
            hyps.push({
              stem: stemDeva,
              linga: lg,
              meta: {
                w: stemDeva,
                l: tLg,
                en: enParts.length ? `${enParts.join(' + ')} (समासः: ${sam.headDeva} + ${sam.tailDeva})` : `समासः: ${sam.headDeva} + ${sam.tailDeva}`,
                vyut: `${sam.headDeva} + ${sam.tailDeva}${sam.sandhiSutra ? ` (${sam.sandhiSutra})` : ''}`,
              },
              samasa: sam,
              score: lgMatch,
            });
          }
        }
      };

      for (const [suf, targets] of STRIPS) {
        if (slp.length > suf.length + 1 && slp.endsWith(suf)) {
          const base = slp.slice(0, -suf.length);
          for (const [rep, lg] of targets) addH(slp1ToDeva(base + rep), lg);
        }
      }
      // Also test bare stem itself (e.g. माला, नदी, मधु, वारि, आपद्, सर्वसम्पद्)
      if (this.getKoshaEntry(norm)) {
        const m = this.getKoshaEntry(norm);
        const lgs = m.l === 't' ? ['m', 'f', 'n'] : [m.l || 'm'];
        for (const lg of lgs) addH(norm, lg);
      } else if (norm.length >= 5) {
        const bareSam = this.splitSamasaCompound(norm);
        if (bareSam) {
          const tl = bareSam.tailMeta?.l || 'm';
          const lgs = tl === 't' ? ['m', 'f', 'n'] : [tl];
          for (const lg of lgs) addH(norm, lg);
        }
      }

      hyps.sort((a, b) => b.score - a.score);
      let checked = 0;
      for (const h of hyps) {
        if (checked >= 8) break;
        if (results.some(r => r.stem === h.stem && r.linga === h.linga)) continue;
        checked++;
        try {
          const tbl = this.deriveSubantaTableWithSteps({ basic: h.stem }, h.linga, { includeSambodhana: true });
          if (!tbl) continue;
          for (let vi = 0; vi < tbl.length; vi++) {
            for (let ci = 0; ci < 3; ci++) {
              if ((tbl[vi][ci] || []).some(c => c.deva === norm || c.deva === rawW)) {
                push({
                  stem: h.stem,
                  linga: h.linga,
                  vibhakti: vi,
                  vacana: ci,
                  en: h.meta?.en || '',
                  vyut: h.meta?.vyut || '',
                  samasa: h.samasa || null,
                  verified: true,
                  source: h.samasa ? 'vidyut-samasa' : 'vidyut-live',
                });
              }
            }
          }
        } catch (_) {}
      }
    }

    // Put non-sambodhana readings before sambodhana
    results.sort((a, b) => (a.vibhakti === 7 ? 1 : 0) - (b.vibhakti === 7 ? 1 : 0));
    return results;
  }

  /**
   * Unified Pada Analyzer ("What is this word?") — cleanly separates ALL verified grammatical readings:
   *   1. subantas  (Declined Nouns / Pronouns / Irregulars like गो -> गाम्, अध्यापकेन -> अध्यापक)
   *   2. tinantas  (Conjugated Verbs — index + live 2,229-root Vidyut fallback!)
   *   3. krdantas  (STRICT verified Kṛdanta derivations ONLY — NO noisy prefix padding!)
   *   4. avyayas   (Indeclinables)
   */
  analyzePada(query) {
    const qRaw = (query || '').trim();
    if (!qRaw || /\s/.test(qRaw)) {
      return { word: qRaw, subantas: [], tinantas: [], krdantas: [], avyayas: [], prefixKrdantas: [] };
    }
    const wordDeva = isDevanagari(qRaw) ? qRaw : slp1ToDeva(romanToSlp1Candidates(qRaw)[0] || qRaw);
    const normDeva = wordDeva.endsWith('ं') ? wordDeva.slice(0, -1) + 'म्' : wordDeva;

    // 1. Subantas (ALL verified inflected noun/pronoun parses!)
    const subantas = this.analyzeSubantaFull(normDeva);

    // 2. Tiṅantas (precomputed index + live Vidyut fallback across all 2,229 roots!)
    let tinantas = this.lookupTinanta(normDeva);
    const FINITE_HINT = /(ति|तः|न्ति|सि|थः|थ|मि|वः|मः|ते|न्ते|तु|ताम्|न्तु)$/;
    if (!tinantas.length && FINITE_HINT.test(normDeva)) {
      tinantas = this.reverseTraceTinantaLive(normDeva);
    }

    // 3. Kṛdantas (fetch up to 60 so ALL matching dhātus are returned; separate strict vs prefix!)
    const allKrd = (this.reverse && this.dhatus)
      ? this.reverseTraceKrdanta(qRaw, { limit: 60 })
      : [];
    const krdantas = allKrd.filter(h => h.matchType !== 'prefix');
    const prefixKrdantas = allKrd.filter(h => h.matchType === 'prefix');

    // 4. Avyayas (dictionary indeclinables or avyaya kṛdantas like क्त्वा/ल्यप्/तुमुँन्)
    const avyayas = [];
    const kEntry = this.getKoshaEntry(normDeva);
    if (kEntry && kEntry.l === 'a') {
      avyayas.push({ word: normDeva, en: kEntry.en || 'Indeclinable (अव्ययम्)' });
    }

    return {
      word: normDeva,
      subantas,
      tinantas,
      krdantas,
      avyayas,
      prefixKrdantas,
    };
  }

  async loadTinantaIndex() {
    if (this.tinantaIndex) return this.tinantaIndex;
    if (!this._tinPromise) {
      this._tinPromise = cachedFetch(new URL('tinanta_common.json', DATA_URL))
        .then(r => {
          if (!r.ok) throw new Error(`Failed to load tinanta_common.json (${r.status})`);
          return r.json();
        })
        .then(data => {
          this.tinantaIndex = data;
          return data;
        });
    }
    return this._tinPromise;
  }

  lookupTinanta(word) {
    if (!this.tinantaIndex || !this.dhatus || !word) return [];
    const slp = isDevanagari(word) ? devaToSlp1(word) : word;
    const norm = slp.replace(/M$/, 'm');

    const mapHits = (rawHits, extra = {}) => (rawHits || []).map(([di, li, pri, pui, vi]) => ({
      dhatu: this.dhatus[di],
      lakara: this.tinantaIndex.lakaras[li],
      prayoga: this.tinantaIndex.prayogas[pri],
      purusha: pui,
      vacana: vi,
      prefix: extra.prefix || '',
      prefixDeva: extra.prefixDeva || '',
    })).filter(h => h.dhatu);

    // 1. Direct unprefixed lookup
    const direct = this.tinantaIndex.forms[norm] || this.tinantaIndex.forms[slp];
    if (direct && direct.length) return mapHits(direct);

    // 2. Prefixed (Upasarga + Tiṅanta) lookup with Pāṇinian sandhi / णत्व / षत्व / लङ्-अट् handling!
    const canonPrefix = (u) => {
      if (u === 'saM' || u === 'saN') return 'sam';
      if (u === 'A') return 'AN';
      if (u === 'ut' || u === 'un' || u === 'ul') return 'ud';
      if (u === 'nir' || u === 'niH') return 'nis';
      if (u === 'dur') return 'dus';
      return u;
    };

    const results = [];
    const seen = new Set();
    const pushAll = (arr) => {
      for (const h of arr) {
        const key = `${h.dhatu.c}|${h.lakara}|${h.prayoga}|${h.purusha}|${h.vacana}|${h.prefix}`;
        if (!seen.has(key)) { seen.add(key); results.push(h); }
      }
    };

    const tryRest = (rest, prefix, prefixDeva) => {
      if (!rest || rest.length < 2) return;
      const cands = new Set([rest]);
      // Reverse णत्व (8.4.14: प्रणमति -> नमति, परिणयति -> नयति, आणीयते -> नीयते)
      if (rest.startsWith('R')) cands.add('n' + rest.slice(1));
      if (rest.includes('R')) cands.add(rest.replace(/R/g, 'n'));
      // Reverse षत्व (8.3.65: अभिषिञ्चति -> सिञ्चति, अनुतिष्ठति -> तिष्ठति / स्था)
      if (rest.startsWith('z')) cands.add('s' + rest.slice(1));
      if (rest.startsWith('zW')) cands.add('sT' + rest.slice(2));
      // Savarṇa-dīrgha / लङ् augment after vowel-ending upasarga (e.g. प्रागच्छत् -> अगच्छत्, आगच्छत् -> अगच्छत्)
      if (prefix === 'AN' && !rest.startsWith('a')) cands.add('a' + rest);
      if (rest.startsWith('A')) cands.add('a' + rest.slice(1));
      const foldRn = (s) => (s || '').replace(/R/g, 'n');
      for (const rv of cands) {
        const h = this.tinantaIndex.forms[rv];
        if (!h || !h.length) continue;
        const mapped = mapHits(h, { prefix, prefixDeva });
        // For short prefixed stems (e.g. उदिते -> उद् + इते), verify with Vidyut WASM that prefix + root actually derives this surface!
        if (this.vidyut && rest.length <= 4) {
          const verified = mapped.filter(m => {
            try {
              const tbl = this.deriveTinantaTable(m.dhatu, {
                lakara: m.lakara,
                prayoga: m.prayoga,
                prefixes: [m.prefix],
                pada: m.prayoga !== 'Kartari' ? 'Atmanepada' : null,
              });
              const cell = tbl?.[m.purusha]?.[m.vacana] || [];
              return cell.some(c => c.slp1 === norm || foldRn(c.slp1) === foldRn(norm));
            } catch (_) { return false; }
          });
          if (verified.length) pushAll(verified);
        } else {
          pushAll(mapped);
        }
      }
    };

    for (const { rest, pfx, upDeva } of splitUpasargaWithSandhi(norm)) {
      tryRest(rest, pfx, upDeva);
    }

    return results;
  }

  /**
   * Live Vidyut fallback for finite verbs outside tinanta_common.json (e.g. विकसन्ति, भ्रमन्ति, खेलति)
   * across all 2,229 Pāṇinian Dhātus + 22 Upasargas!
   */
  reverseTraceTinantaLive(word) {
    if (!this.vidyut || !this.dhatus || !word) return [];
    const slp = isDevanagari(word) ? devaToSlp1(word) : word;
    const norm = slp.replace(/M$/, 'm');

    const ENDINGS = [
      // Passive / Impersonal (यक् — कर्मणि / भावे) across लट्, लोट्, विधिलिङ्
      ['yate', 'Lat', 'Karmani', 0, 0], ['yete', 'Lat', 'Karmani', 0, 1], ['yante', 'Lat', 'Karmani', 0, 2],
      ['yase', 'Lat', 'Karmani', 1, 0], ['yeTe', 'Lat', 'Karmani', 1, 1], ['yaDve', 'Lat', 'Karmani', 1, 2],
      ['ye', 'Lat', 'Karmani', 2, 0], ['yAvahe', 'Lat', 'Karmani', 2, 1], ['yAmahe', 'Lat', 'Karmani', 2, 2],
      ['yatAm', 'Lot', 'Karmani', 0, 0], ['yetAm', 'Lot', 'Karmani', 0, 1], ['yantAm', 'Lot', 'Karmani', 0, 2],
      ['yasva', 'Lot', 'Karmani', 1, 0], ['yaDvam', 'Lot', 'Karmani', 1, 2],
      ['yE', 'Lot', 'Karmani', 2, 0], ['yAvahE', 'Lot', 'Karmani', 2, 1], ['yAmahE', 'Lot', 'Karmani', 2, 2],
      ['yeta', 'Vidhilin', 'Karmani', 0, 0], ['yeyAtAm', 'Vidhilin', 'Karmani', 0, 1], ['yeran', 'Vidhilin', 'Karmani', 0, 2],
      ['yeTAH', 'Vidhilin', 'Karmani', 1, 0],
      // Active (कर्तरि) — लट्, लोट्, लृट्, विधिलिङ् (परस्मैपद + आत्मनेपद, including 4th-gana दिवादि श्यन् -यति/-यन्ति!)
      ['yanti', 'Lat', 'Kartari', 0, 2], ['yati', 'Lat', 'Kartari', 0, 0], ['yataH', 'Lat', 'Kartari', 0, 1],
      ['yasi', 'Lat', 'Kartari', 1, 0], ['yAmi', 'Lat', 'Kartari', 2, 0],
      ['yatu', 'Lot', 'Kartari', 0, 0], ['yantu', 'Lot', 'Kartari', 0, 2], ['yet', 'Vidhilin', 'Kartari', 0, 0],
      ['anti', 'Lat', 'Kartari', 0, 2], ['ati', 'Lat', 'Kartari', 0, 0], ['ataH', 'Lat', 'Kartari', 0, 1],
      ['asi', 'Lat', 'Kartari', 1, 0], ['aTaH', 'Lat', 'Kartari', 1, 1], ['aTa', 'Lat', 'Kartari', 1, 2],
      ['Ami', 'Lat', 'Kartari', 2, 0], ['AvaH', 'Lat', 'Kartari', 2, 1], ['AmaH', 'Lat', 'Kartari', 2, 2],
      ['ante', 'Lat', 'Kartari', 0, 2], ['ate', 'Lat', 'Kartari', 0, 0],
      ['atu', 'Lot', 'Kartari', 0, 0], ['antu', 'Lot', 'Kartari', 0, 2],
      ['atAm', 'Lot', 'Kartari', 0, 0], ['antAm', 'Lot', 'Kartari', 0, 2], ['asva', 'Lot', 'Kartari', 1, 0], ['aDvam', 'Lot', 'Kartari', 1, 2],
      ['et', 'Vidhilin', 'Kartari', 0, 0], ['eyuH', 'Vidhilin', 'Kartari', 0, 2], ['eta', 'Vidhilin', 'Kartari', 0, 0], ['eran', 'Vidhilin', 'Kartari', 0, 2],
      ['syati', 'Lrt', 'Kartari', 0, 0], ['zyati', 'Lrt', 'Kartari', 0, 0], ['isyati', 'Lrt', 'Kartari', 0, 0], ['izyati', 'Lrt', 'Kartari', 0, 0],
      // Causative (णिच् ३.१.२६ — गमयति, पाचयति, कारयति, पाठयति, दर्शयति, बोधयति, श्रावयति, गमय)
      ['ayati', 'Lat', 'Kartari', 0, 0, true], ['ayanti', 'Lat', 'Kartari', 0, 2, true], ['ayataH', 'Lat', 'Kartari', 0, 1, true],
      ['ayasi', 'Lat', 'Kartari', 1, 0, true], ['ayAmi', 'Lat', 'Kartari', 2, 0, true],
      ['ayate', 'Lat', 'Kartari', 0, 0, true], ['ayante', 'Lat', 'Kartari', 0, 2, true],
      ['ayatu', 'Lot', 'Kartari', 0, 0, true], ['ayantu', 'Lot', 'Kartari', 0, 2, true], ['aya', 'Lot', 'Kartari', 1, 0, true],
      ['ayet', 'Vidhilin', 'Kartari', 0, 0, true], ['ayeyuH', 'Vidhilin', 'Kartari', 0, 2, true],
      ['ayizyati', 'Lrt', 'Kartari', 0, 0, true],
      // 5th/8th/9th-gana vikaranas (श्नु/उ/श्ना — अश्नुते, शृणोति, आप्नोति, शक्नोति, जानाति, गृह्णाति)
      ['nute', 'Lat', 'Kartari', 0, 0], ['nvate', 'Lat', 'Kartari', 0, 2],
      ['noti', 'Lat', 'Kartari', 0, 0], ['Roti', 'Lat', 'Kartari', 0, 0], ['nvanti', 'Lat', 'Kartari', 0, 2],
      ['nAti', 'Lat', 'Kartari', 0, 0], ['RAti', 'Lat', 'Kartari', 0, 0], ['nIte', 'Lat', 'Kartari', 0, 0],
      // 2nd-person singular Lot active (व्रज, पठ, वद, चर, गच्छ, स्मर, त्यज)
      ['a', 'Lot', 'Kartari', 1, 0],
      ['ti', 'Lat', 'Kartari', 0, 0], ['nti', 'Lat', 'Kartari', 0, 2], ['te', 'Lat', 'Kartari', 0, 0], ['nte', 'Lat', 'Kartari', 0, 2],
      ['tAm', 'Lot', 'Kartari', 0, 0], ['ntAm', 'Lot', 'Kartari', 0, 2],
    ];

    // Passive यक् stem transformations (७.४.२८ रिङ् शयग्लिङ्क्षु, ६.४.६६ घुमास्थागापाजहातिसां हलि, ६.४.२, णिच्+यक्)
    const YAK_STEM_ALIASES = {
      'kri': ['kf'], 'sTI': ['sTA'], 'dI': ['dA'], 'DI': ['DA'], 'pI': ['pA'], 'gI': ['gE'],
      'hU': ['hu', 'hve'], 'SrU': ['Sru'], 'nI': ['nI'], 'jI': ['ji'], 'mI': ['mA'], 'hI': ['hA'],
      'uc': ['vac'], 'ij': ['yaj'], 'up': ['vap'], 'su': ['svap'], 'gf': ['grah'], 'pf': ['pracC'],
      'jYAp': ['jYA'], 'sTAp': ['sTA'], 'dAp': ['dA'],
    };

    const canonPrefix = (u) => {
      if (u === 'saM' || u === 'saN') return 'sam';
      if (u === 'A') return 'AN';
      if (u === 'ut' || u === 'un' || u === 'ul') return 'ud';
      if (u === 'nir' || u === 'niH') return 'nis';
      if (u === 'dur') return 'dus';
      return u;
    };

    const splits = [{ prefix: '', prefixDeva: '', rest: norm }];
    for (const [upSlp, upDeva] of UPASARGAS) {
      if (norm.length > upSlp.length + 2 && norm.startsWith(upSlp)) {
        splits.push({ prefix: canonPrefix(upSlp), prefixDeva: upDeva, rest: norm.slice(upSlp.length) });
      }
      // Savarna-Dirgha upasarga + vowel-initial root (e.g. aDi + Ite -> aDIte, prati + Ikzate -> pratIkzate, upa + Eti -> upEti)
      if (upSlp.endsWith('i') && norm.length >= upSlp.length + 2 && norm.startsWith(upSlp.slice(0, -1) + 'I')) {
        splits.push({ prefix: canonPrefix(upSlp), prefixDeva: upDeva, rest: 'I' + norm.slice(upSlp.length) });
        splits.push({ prefix: canonPrefix(upSlp), prefixDeva: upDeva, rest: 'i' + norm.slice(upSlp.length) });
      } else if (upSlp.endsWith('a') && norm.length > upSlp.length + 2 && norm.startsWith(upSlp.slice(0, -1) + 'A')) {
        splits.push({ prefix: canonPrefix(upSlp), prefixDeva: upDeva, rest: 'a' + norm.slice(upSlp.length) });
        splits.push({ prefix: canonPrefix(upSlp), prefixDeva: upDeva, rest: 'A' + norm.slice(upSlp.length) });
      }
    }

    const out = [];
    const seen = new Set();
    for (const sp of splits) {
      for (const [end, lakara, prayoga, purusha, vacana, isNic] of ENDINGS) {
        if (sp.rest.length < end.length + 1 || !sp.rest.endsWith(end)) continue;
        if (end.length === 1 && sp.rest.length < 3) continue;
        const rawStem = sp.rest.slice(0, -end.length).replace(/R/g, 'n');
        const stemSlps = [rawStem];
        if (rawStem === 'I') stemSlps.push('i', 'iN', 'iR');
        if (prayoga === 'Karmani' && YAK_STEM_ALIASES[rawStem]) {
          for (const al of YAK_STEM_ALIASES[rawStem]) stemSlps.push(al);
        }
        const addS = (s) => { if (s && !stemSlps.includes(s)) stemSlps.push(s); };
        // Reverse guṇa / vṛddhi / अय् / आय् / अव् / अर् stems for both Kartari (trAy→trE, jay→ji, Bav→BU, varz→vfz, roc→ruc) & Nic!
        if (rawStem.endsWith('ay')) { addS(rawStem.slice(0, -2) + 'i'); addS(rawStem.slice(0, -2) + 'I'); }
        if (rawStem.endsWith('Ay')) { addS(rawStem.slice(0, -2) + 'E'); addS(rawStem.slice(0, -2) + 'A'); addS(rawStem.slice(0, -2) + 'i'); }
        if (rawStem.endsWith('av')) { addS(rawStem.slice(0, -2) + 'u'); addS(rawStem.slice(0, -2) + 'U'); }
        if (rawStem.includes('ar')) { addS(rawStem.replace('ar', 'f')); addS(rawStem.replace('ar', 'F')); }
        if (rawStem.includes('o')) addS(rawStem.replace('o', 'u'));
        if (rawStem.includes('e')) addS(rawStem.replace('e', 'i'));
        if (isNic) {
          // Reverse णिच् vṛddhi / guṇa / पुक् / युक् (७.२.११५–११६, ७.३.३६–३७): pAc→pac, kAr→kf, pAy→pA, BAv→BU, SrAv→Sru, boD→buD, darS→dfS, sTAp→sTA
          if (rawStem.includes('A')) addS(rawStem.replace('A', 'a'));
          if (rawStem.endsWith('Ar')) { addS(rawStem.slice(0, -2) + 'f'); addS(rawStem.slice(0, -2) + 'F'); }
          if (rawStem.endsWith('ar')) addS(rawStem.slice(0, -2) + 'f');
          if (rawStem.endsWith('Av')) { addS(rawStem.slice(0, -2) + 'u'); addS(rawStem.slice(0, -2) + 'U'); }
          if (rawStem.endsWith('Ay')) { addS(rawStem.slice(0, -2) + 'A'); addS(rawStem.slice(0, -2) + 'i'); addS(rawStem.slice(0, -2) + 'I'); }
          if (rawStem.endsWith('Ap')) addS(rawStem.slice(0, -2) + 'A');
          if (rawStem.includes('o')) addS(rawStem.replace('o', 'u'));
          if (rawStem.includes('e')) addS(rawStem.replace('e', 'i'));
          if (rawStem.includes('ar')) addS(rawStem.replace('ar', 'f'));
          if (rawStem.includes('Ar')) addS(rawStem.replace('Ar', 'f'));
        }
        const candMap = new Map();
        for (const stSlp of stemSlps) {
          const stemDeva = slp1ToDeva(stSlp);
          const sClean = stemDeva.replace(/्$/, '');
          const stLow = stSlp.toLowerCase();
          for (const d of this.dhatus) {
            const rClean = d.r.replace(/्$/, '');
            let pri = 0;
            if (d.r === stemDeva || d.a === stSlp) pri = 3;
            else if (rClean === sClean) pri = 2;
            else if (stLow.length >= 2 && d._aClean.startsWith(stLow)) pri = 1;
            if (pri > 0) {
              const prev = candMap.get(d.c);
              if (!prev || pri > prev.pri) candMap.set(d.c, { d, pri: pri + (d.cm ? 0.5 : 0) });
            }
          }
        }
        const candDhatus = [...candMap.values()]
          .sort((a, b) => b.pri - a.pri)
          .slice(0, 14)
          .map(x => x.d);

        for (const d of candDhatus) {
          // Under 3.4.69, Akarmaka roots with यक् take भावे प्रयोग (3sg); Sakarmaka take कर्मणि!
          const prayogasToTry = prayoga === 'Karmani'
            ? (d.k === 'A' ? ['Bhave', 'Karmani'] : ['Karmani', 'Bhave'])
            : [prayoga];
          const sanadisToTry = isNic
            ? [['Ric']]
            : ((prayoga === 'Karmani' && rawStem.endsWith('p') && YAK_STEM_ALIASES[rawStem]) ? [['Ric'], []] : [[]]);
          for (const prTry of prayogasToTry) {
            for (const sanTry of sanadisToTry) {
              const key = `${d.c}|${lakara}|${prTry}|${purusha}|${vacana}|${sp.prefix}|${sanTry.join(',')}`;
              if (seen.has(key)) continue;
              try {
                const wantsAtmane = prTry !== 'Kartari' || end.endsWith('te') || end.endsWith('nte') || end.endsWith('se') || end.endsWith('Dve');
                const tbl = this.deriveTinantaTable(d, {
                  lakara,
                  prayoga: prTry,
                  sanadi: sanTry,
                  prefixes: sp.prefix ? [sp.prefix] : [],
                  pada: wantsAtmane ? 'Atmanepada' : null,
                });
                const cell = tbl?.[purusha]?.[vacana] || [];
                if (cell.some(c => c.slp1 === norm || c.deva === word)) {
                  seen.add(key);
                  out.push({ dhatu: d, lakara, prayoga: prTry, sanadi: sanTry, purusha, vacana, prefix: sp.prefix, prefixDeva: sp.prefixDeva });
                }
              } catch (_) {}
            }
          }
        }
        if (out.length) return out;
      }
    }
    return out;
  }

  getSutraByCode(code) {
    return this.sutraByCode.get(code) || null;
  }

  findGanasForWord(word) {
    if (!this.wordToGanas || !word) return [];
    return this.wordToGanas.get(word.trim()) || [];
  }

  searchSutras(query, { adhyaya = 0, pada = 0, type = '', limit = 60 } = {}) {
    if (!this.sutrasKosh) return [];
    const qRaw = (query || '').trim();
    const qLow = qRaw.toLowerCase();
    const out = [];
    for (const s of this.sutrasKosh) {
      if (adhyaya && s._a !== adhyaya) continue;
      if (pada && s._p !== pada) continue;
      if (type && !(s.t || '').startsWith(type)) continue;
      if (!qRaw) {
        out.push([10, s]);
        if (out.length >= limit) break;
        continue;
      }
      let score = 0;
      if (s.c === qRaw) score = 1000;
      else if (s.c.startsWith(qRaw)) score = 850;
      else if (s.s === qRaw) score = 950;
      else if (s.s.includes(qRaw)) score = 700;
      else if (s._eLow.includes(qLow)) score = 600;
      else if (s.pc && s.pc.includes(qRaw)) score = 520;
      else if (s._enLow.includes(qLow)) score = 400;
      else if (s.t && s.t.includes(qRaw)) score = 350;
      if (score > 0) out.push([score, s]);
    }
    if (qRaw) out.sort((a, b) => b[0] - a[0] || a[1]._idx - b[1]._idx);
    return out.slice(0, limit).map(x => x[1]);
  }

  searchShabdas(query, { linga = '', source = '', limit = 80 } = {}) {
    if (!this.shabdas && !this.koshaFull && !this.enGloss) return [];
    const qRaw = (query || '').trim();
    const qLow = qRaw.toLowerCase();
    const isDevaQ = isDevanagari(qRaw);
    const devaCands = (!isDevaQ && qRaw)
      ? [...new Set(romanToSlp1Candidates(qRaw).map(slp1ToDeva).filter(Boolean))]
      : (qRaw ? [qRaw] : []);

    const out = [];
    const seenW = new Set();

    // 1. Search curated Śabdapāṭha + Amarakosha (4,004 rich entries with synonyms)
    if (this.shabdas && source !== 'ap') {
      for (const w of this.shabdas) {
        if (linga && w.l !== linga) continue;
        if (source && w.src !== source) continue;
        if (!qRaw) {
          out.push([w.src === 'sp' ? 120 : 20, w]);
          seenW.add(w.w);
          continue;
        }
        let score = 0;
        if (w.w === qRaw || w.rm === qLow || devaCands.includes(w.w)) score = 1000;
        else if (w.w.startsWith(qRaw) || w.rm.startsWith(qLow) || devaCands.some(dc => w.w.startsWith(dc))) score = 760;
        else if (w.w.includes(qRaw) || w.rm.includes(qLow) || devaCands.some(dc => w.w.includes(dc))) score = 510;
        else if (w.syn && w.syn.includes(qRaw)) score = 430;
        else if (w.ar && w.ar.includes(qRaw)) score = 370;
        else if (w._enLow.includes(qLow)) score = 350;
        if (score > 0) {
          if (w.src === 'sp') score += 60;
          const packed = this.koshaFull && this.koshaFull[w.w];
          const item = packed ? { ...w, vyut: w.vyut || packed.split('|', 3)[1] || '' } : w;
          out.push([score, item]);
          seenW.add(w.w);
        }
      }
    }

    // 2. Search full 54,600+ Apte + Macdonell Śabdakośa (fallback to 17k enGloss if koshaFull still loading)
    if (source === '' || source === 'ap') {
      const dict = this.koshaFull || this.enGloss;
      const isPacked = !!this.koshaFull;
      if (dict) {
        const makeItem = (w, rawVal, idx = 50000) => {
          if (isPacked) {
            const [l, vyut, en] = rawVal.split('|', 3);
            return { w, l: l || 'm', vyut: vyut || '', en: en || '', ar: '', syn: '', src: 'ap', _idx: idx };
          }
          return { w, l: 'm', vyut: '', en: rawVal, ar: '', syn: '', src: 'ap', _idx: idx };
        };

        if (!qRaw && source === 'ap') {
          let i = 0;
          for (const [w, val] of Object.entries(dict)) {
            if (seenW.has(w)) continue;
            const item = makeItem(w, val, 10000 + i);
            if (linga && item.l !== linga) continue;
            out.push([50, item]);
            seenW.add(w);
            if (++i >= limit) break;
          }
        } else if (qRaw) {
          // O(1) exact Devanagari / Roman-transliterated hits first (e.g. अध्यापक / adhyapaka!)
          for (const dc of devaCands) {
            if (!seenW.has(dc) && dict[dc]) {
              const item = makeItem(dc, dict[dc], 10000);
              if (!linga || item.l === linga) {
                out.push([990, item]);
                seenW.add(dc);
              }
            }
          }
          // O(1) loose Roman folded lookup (e.g. "adhyapaka" -> अध्यापक, "acharya" -> आचार्य, "panini" -> पाणिनि!)
          if (!isDevaQ && isPacked) {
            const kfMap = this._ensureKoshaFolded();
            if (kfMap) {
              for (const rc of romanToSlp1Candidates(qRaw)) {
                const hits = kfMap.get(foldSlp1(rc));
                if (hits) {
                  for (const hw of hits) {
                    if (seenW.has(hw)) continue;
                    const item = makeItem(hw, dict[hw], 10500);
                    if (!linga || item.l === linga) {
                      out.push([975, item]);
                      seenW.add(hw);
                    }
                  }
                }
              }
            }
          }
          // Scan for prefix / substring / English meaning matches
          const wantEn = !isDevaQ && qLow.length >= 3;
          const enWordRe = wantEn ? new RegExp(`\\b${qLow.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}`, 'i') : null;
          let scannedHits = 0;
          let idx = 20000;
          for (const [w, val] of Object.entries(dict)) {
            if (seenW.has(w)) continue;
            let score = 0;
            if (isDevaQ) {
              if (w.startsWith(qRaw)) score = 740 - Math.min(80, (w.length - qRaw.length) * 8);
              else if (w.includes(qRaw)) score = 480;
            } else {
              if (devaCands.some(dc => dc.length >= 2 && w.startsWith(dc))) {
                score = 730 - Math.min(80, w.length * 4);
              } else if (wantEn && val.toLowerCase().includes(qLow)) {
                score = enWordRe.test(val) ? 360 : 240;
              }
            }
            if (score > 0) {
              const item = makeItem(w, val, idx++);
              if (linga && item.l !== linga) continue;
              out.push([score, item]);
              seenW.add(w);
              if (++scannedHits >= limit * 3) break;
            }
          }
        }
      }
    }

    out.sort((a, b) => b[0] - a[0] || (a[1]._idx || 0) - (b[1]._idx || 0));
    return out.slice(0, limit).map(x => x[1]);
  }

  searchGanas(query, { limit = 60 } = {}) {
    if (!this.ganas) return [];
    const qRaw = (query || '').trim();
    if (!qRaw) return this.ganas.slice(0, limit);
    const out = [];
    for (const g of this.ganas) {
      let score = 0;
      if (g.name === qRaw || g.sutra === qRaw) score = 1000;
      else if (g.name.includes(qRaw)) score = 800;
      else if (g.members.includes(qRaw)) score = 750;
      else if (g.wordsRaw.includes(qRaw)) score = 450;
      if (score > 0) out.push([score, g]);
    }
    out.sort((a, b) => b[0] - a[0] || a[1].idx - b[1].idx);
    return out.slice(0, limit).map(x => x[1]);
  }

  /**
   * Unified Cross-Data Search across Kośa, Dhātupāṭha, Sūtrapāṭha, Gaṇapāṭha, & Reverse Kṛdanta.
   */
  crossSearch(query, { limitPerPillar = 8 } = {}) {
    const q = (query || '').trim();
    let tinantas = (this.tinantaIndex && this.dhatus && q)
      ? this.lookupTinanta(q)
      : [];
    if (!tinantas.length && q && !/\s/.test(q) && this.vidyut) {
      const qDeva = isDevanagari(q) ? q : slp1ToDeva(romanToSlp1Candidates(q)[0] || q);
      if (/(ति|तः|न्ति|सि|थः|थ|मि|वः|मः|ते|न्ते|तु|ताम्|न्तु)$/.test(qDeva)) {
        tinantas = this.reverseTraceTinantaLive(qDeva);
      }
    }
    const allKrd = (this.reverse && this.dhatus && q) ? this.reverseTraceKrdanta(q, { limit: 60 }) : [];
    const strictKrd = allKrd.filter(h => h.matchType !== 'prefix');
    const pada = q && !/\s/.test(q) ? this.analyzePada(q) : null;
    return {
      pada,
      shabdas: (this.shabdas || this.koshaFull) ? this.searchShabdas(q, { limit: Math.max(limitPerPillar, 40) }) : [],
      dhatus: this.dhatus ? this.searchDhatus(q, { limit: Math.max(limitPerPillar, 40) }) : [],
      tinantas,
      sutras: this.sutrasKosh ? this.searchSutras(q, { limit: Math.max(limitPerPillar, 40) }) : [],
      ganas: this.ganas ? this.searchGanas(q, { limit: Math.max(limitPerPillar, 40) }) : [],
      krdantas: strictKrd,
      prefixKrdantas: allKrd.filter(h => h.matchType === 'prefix'),
    };
  }

  _formatSteps(history) {
    return (history || []).map(st => {
      const code = st.rule?.code || '';
      const source = st.rule?.source || 'ashtadhyayi';
      const sk = this.sutraByCode.get(code);
      return {
        code,
        source,
        sutraDeva: (sk ? sk.s : '') || this.getSutraText(code, source),
        sutraEn: sk ? (sk.en || '') : '',
        resultDeva: (st.result || []).map(t => slp1ToDeva(t.text)).filter(Boolean).join(' + '),
      };
    });
  }

  /**
   * Resolve canonical Paninian Antargana from Dhātupāṭha code (dhatupatha.tsv):
   *  - Ghatadi  (01.0867–01.0932): घटादयो मितः (6.4.92 → घटयति, व्यथयति, not घाटयति)
   *  - Kutadi   (06.0093–06.0137): गाङ्कुटादिभ्योऽञ्णिन्ङित् (1.2.1 → कुटितृ, not कोटितृ)
   *  - Akusmiya (10.0192–10.0236): आ कुस्मादात्मनेपदिनः (strictly Ātmanepada)
   *  - Asvadiya (10.0302–10.0337): आ स्वदः सकर्मकात् (optional णिच्)
   *  - Adhrshiya(10.0338–10.0388): आ धृषाद्वा (optional णिच् → धर्षति/धर्षयति)
   */
  _getDhatuAntargana(dhatuObj) {
    if (!dhatuObj) return undefined;
    if (dhatuObj.antargana !== undefined) return dhatuObj.antargana;
    const code = dhatuObj.c || '';
    const m = /^(\d{2})\.(\d{4})$/.exec(code);
    if (!m) return undefined;
    const g = Number(m[1]);
    const n = Number(m[2]);
    if (g === 1 && n >= 867 && n <= 932) return Antargana.Ghatadi;
    if (g === 6 && n >= 93 && n <= 137) return Antargana.Kutadi;
    if (g === 10 && n >= 192 && n <= 236) return Antargana.Akusmiya;
    if (g === 10 && n >= 302 && n <= 337) return Antargana.Asvadiya;
    if (g === 10 && n >= 338 && n <= 388) return Antargana.Adhrshiya;
    return undefined;
  }

  /**
   * Build a Vidyut WASM dhatu spec from either an Aupadeśika Dhātu object OR a Nāma-Dhātu spec
   * ({ isNamaDhatu: true, namaStem: 'पुत्र', namaSanadi: 'kyac' }).
   */
  _buildVidyutDhatu(dhatuOrNama, { sanadi = [], prefixes = [] } = {}) {
    const cleanSan = (sanadi || []).map(s => (typeof s === 'string' ? Sanadi[s] : s)).filter(x => x !== undefined);
    const cleanPfx = (prefixes || []).flatMap(p => String(p).split(',').map(x => x.trim()).filter(Boolean));
    if (dhatuOrNama && dhatuOrNama.isNamaDhatu) {
      const rawStem = (dhatuOrNama.namaStem || '').trim();
      if (!rawStem) return null;
      const slp = isDevanagari(rawStem) ? devaToSlp1(rawStem) : rawStem;
      const ns = dhatuOrNama.namaSanadi ? Sanadi[dhatuOrNama.namaSanadi] : undefined;
      return {
        pratipadika: { basic: slp },
        namaSanadi: ns !== undefined ? ns : Sanadi.kyac,
        sanadi: cleanSan,
        prefixes: cleanPfx,
      };
    }
    if (!dhatuOrNama) return null;
    const gana = GANA_ENUM[dhatuOrNama.g];
    if (gana === undefined) return null;
    const antargana = this._getDhatuAntargana(dhatuOrNama);
    const spec = {
      aupadeshika: dhatuOrNama.a,
      gana,
      sanadi: cleanSan,
      prefixes: cleanPfx,
    };
    if (antargana !== undefined) spec.antargana = antargana;
    return spec;
  }

  /**
   * Derive every intermediate Atideśika Dhātu stem along a recursive Sanādi chain (३.१.३२ सनाद्यन्ता धातवः):
   *   Level 0: Base root (e.g. पठ्) or Nāma-Dhātu (पुत्र + क्यच् -> पुत्रीय)
   *   Level 1: + णिच् -> पाठि
   *   Level 2: + सन्  -> पिपाठयिष
   *   Level 3: + णिच् -> पिपाठयिषयि ...
   */
  deriveDhatuChainStages(dhatuOrNama, sanadiChain = [], prefixes = []) {
    if (!this.vidyut || !dhatuOrNama) return [];
    const stages = [];
    const chain = (sanadiChain || []).filter(Boolean);
    for (let i = 0; i <= chain.length; i++) {
      const subChain = chain.slice(0, i);
      const dSpec = this._buildVidyutDhatu(dhatuOrNama, { sanadi: subChain, prefixes });
      if (!dSpec) continue;
      let forms = [];
      try {
        const raw = this.vidyut.deriveDhatus(dSpec) || [];
        const seen = new Set();
        for (const p of raw) {
          const deva = slp1ToDeva(p.text);
          if (!deva || seen.has(deva)) continue;
          seen.add(deva);
          forms.push({ slp1: p.text, deva, steps: this._formatSteps(p.history) });
        }
      } catch (_) {
        forms = [];
      }
      const addedId = i > 0 ? chain[i - 1] : null;
      const atom = addedId ? SANADI_ATOMS.find(a => a.id === addedId) : null;
      const baseLabel = dhatuOrNama.isNamaDhatu
        ? `${dhatuOrNama.namaStem} + ${(NAMA_SANADI_ATOMS.find(x => x.id === dhatuOrNama.namaSanadi) || NAMA_SANADI_ATOMS[0]).sa}`
        : `${dhatuOrNama.r} (${dhatuOrNama.ad})`;
      stages.push({
        level: i,
        tag: i === 0 ? (dhatuOrNama.isNamaDhatu ? 'नामधातु (३.१.८)' : 'औपदेशिक धातु') : `आतिदेशिक धातु #${i} (+ ${atom ? atom.sa : addedId})`,
        pratyayaId: addedId,
        pratyayaSa: atom ? atom.sa : (dhatuOrNama.isNamaDhatu ? (NAMA_SANADI_ATOMS.find(x => x.id === dhatuOrNama.namaSanadi)?.sa || 'क्यच्') : ''),
        sutra: atom ? atom.sutra : (dhatuOrNama.isNamaDhatu ? '३.१.८ + ३.१.३२' : '१.३.१'),
        label: i === 0 ? baseLabel : `+ ${atom ? atom.sa : addedId}`,
        stemDeva: forms[0]?.deva || (i === 0 ? (dhatuOrNama.r || dhatuOrNama.namaStem || '') : '—'),
        stemSlp1: forms[0]?.slp1 || '',
        forms,
      });
    }
    return stages;
  }

  /**
   * Recursive Prātipadika-to-Subanta Chain Compiler (१.२.४६ कृत्तद्धितसमासाश्च) via Vidyut Lisp AST:
   * Supports arbitrary nesting of:
   *   Base (Plain Prātipadika OR Multi-Sanādi Kṛdanta)
   *     -> Taddhita (त्व, तल्, तरप्, तमप्, ठक्, अण्, इञ्, मतुँप्, इनिँ, मयट्, क)
   *     -> Strī-Pratyaya (टाप्/ङीप्/ङीष् via Vidyut strI)
   *     -> Samāsa (prepend Pūrvapada or append Uttarapada)
   *   -> Final 8x3 Subanta declension table WITH full Aṣṭādhyāyī Prakriyā steps!
   */
  derivePratipadikaChain(baseSpec, stages = [], { linga = 'm', includeSambodhana = true } = {}) {
    if (!this.vidyut || !baseSpec) return { stageResults: [], finalStemDeva: '', finalStemSlp1: '', finalLinga: linga, grid: null, lispExpr: '' };

    const GANA_LISP = {
      1: 'BvAdi', 2: 'adAdi', 3: 'juhotyAdi', 4: 'divAdi', 5: 'svAdi',
      6: 'tudAdi', 7: 'ruDAdi', 8: 'tanAdi', 9: 'kryAdi', 10: 'curAdi',
    };
    const LINGA_LISP = { m: 'puM', f: 'strI', n: 'napuMsaka' };

    const toSlpClean = (s) => {
      const t = (s || '').trim();
      return isDevanagari(t) ? devaToSlp1(t) : t;
    };

    // 1. Build Stage 0 Lisp expression
    let expr = '';
    let baseStemDeva = '';
    let baseStemSlp1 = '';
    let curLinga = linga || 'm';
    const stageResults = [];

    if (baseSpec.kind === 'krdanta' && baseSpec.dhatu) {
      const d = baseSpec.dhatu;
      const gName = GANA_LISP[d.g] || 'BvAdi';
      const pfxArr = (baseSpec.prefixes || []).flatMap(p => String(p).split(',').map(x => x.trim()).filter(Boolean));
      const sanArr = (baseSpec.sanadiChain || []).filter(Boolean);
      const kSpec = PRATYAYA_VIDYUT_MAP[baseSpec.krtId];
      const krtLisp = kSpec?.krt || 'kta';
      let dExpr = `(:DAtu (${d.a} ${gName})`;
      if (pfxArr.length) dExpr += ` (upasarga ${pfxArr.join(' ')})`;
      if (sanArr.length) dExpr += ` (sanAdi ${sanArr.join(' ')})`;
      dExpr += ')';
      expr = `(:kft ${dExpr} ${krtLisp})`;
      // Evaluate base krdanta stem
      const kEval = this.deriveKrdanta(d, baseSpec.krtId, { prefixes: pfxArr, sanadi: sanArr });
      baseStemDeva = kEval.forms?.[0]?.deva || d.r;
      baseStemSlp1 = kEval.forms?.[0]?.slp1 || toSlpClean(baseStemDeva);
      stageResults.push({
        level: 0,
        tag: 'कृदन्त-प्रातिपदिक (१.२.४६)',
        pratyayaSa: (KRT_SEMANTIC_GLOSS[baseSpec.krtId]?.sa || baseSpec.krtId),
        stemDeva: baseStemDeva,
        stemSlp1: baseStemSlp1,
        lispExpr: expr,
        steps: kEval.forms?.[0]?.steps || [],
        ok: !!kEval.forms?.length,
      });
    } else {
      const raw = (baseSpec.stem || '').trim();
      baseStemSlp1 = toSlpClean(raw);
      baseStemDeva = isDevanagari(raw) ? raw : slp1ToDeva(baseStemSlp1);
      if (curLinga === 'f' && (baseStemSlp1.endsWith('A') || baseStemSlp1.endsWith('I')) && baseStemSlp1.length >= 2) {
        expr = `(:nyAp ${baseStemSlp1})`;
      } else {
        expr = `(:prAtipadika ${baseStemSlp1})`;
      }
      stageResults.push({
        level: 0,
        tag: 'मूल-प्रातिपदिक (१.२.४५)',
        pratyayaSa: '',
        stemDeva: baseStemDeva,
        stemSlp1: baseStemSlp1,
        lispExpr: expr,
        steps: [],
        ok: !!baseStemSlp1,
      });
    }

    // 2. Apply each recursive stage borrowing the exact Lisp AST of the previous stage!
    let curStemSlp1 = baseStemSlp1;
    let curStemDeva = baseStemDeva;
    let lispHealthy = !!curStemSlp1;

    for (let i = 0; i < (stages || []).length; i++) {
      const st = stages[i];
      let nextExpr = '';
      let evalCmd = '';
      let tag = '';
      let pSa = '';

      if (st.type === 'taddhita') {
        const ta = TADDHITA_CHAIN_ATOMS.find(x => x.id === st.pratyaya) || TADDHITA_CHAIN_ATOMS[0];
        nextExpr = `(:tadDita ${expr} ${ta.id})`;
        evalCmd = `(tadDita ${expr} ${ta.id})`;
        tag = `तद्धितान्त #${i + 1} (${ta.sutra})`;
        pSa = ta.sa;
        if (ta.linga) curLinga = ta.linga;
      } else if (st.type === 'stri') {
        nextExpr = `(:strI ${expr})`;
        evalCmd = `(strI ${expr})`;
        tag = `स्त्री-प्रत्यय #${i + 1} (४.१.३)`;
        pSa = 'टाप्/ङीप्';
        curLinga = 'f';
      } else if (st.type === 'samasa_pre' || st.type === 'samasa_post') {
        const otherSlp = toSlpClean(st.otherStem || '');
        if (!otherSlp) continue;
        const sType = st.samasaType || 'tatpuruza';
        const sMeta = SAMASA_CHAIN_TYPES.find(x => x.id === sType) || SAMASA_CHAIN_TYPES[0];
        const vibNum = Math.min(7, Math.max(1, Number(st.vibhakti || (sType === 'tatpuruza' ? 6 : 1))));
        const otherSup = `(:sup (:prAtipadika ${otherSlp}) puM ${st.type === 'samasa_pre' ? vibNum : 1} 1)`;
        const selfSup = `(:sup ${expr} ${LINGA_LISP[curLinga] || 'puM'} ${st.type === 'samasa_post' ? vibNum : 1} 1)`;
        const argsStr = st.type === 'samasa_pre' ? `${otherSup} ${selfSup}` : `${selfSup} ${otherSup}`;
        nextExpr = `(:samAsa ${sType} ${argsStr})`;
        evalCmd = `(samAsa ${sType} ${argsStr})`;
        tag = `समास #${i + 1} (${sMeta.sa})`;
        pSa = (st.type === 'samasa_pre' ? `${slp1ToDeva(otherSlp)} + ` : `+ ${slp1ToDeva(otherSlp)}`);
      } else {
        continue;
      }

      let derivedSlp = '';
      let derivedSteps = [];
      let ok = false;
      if (lispHealthy && evalCmd) {
        try {
          const res = this.vidyut.evaluateLisp(evalCmd);
          const derivs = res?.blocks?.[0]?.sections?.[0]?.derivations || [];
          if (!res?.error && derivs.length) {
            derivedSlp = derivs[0].text;
            derivedSteps = this._formatSteps(derivs[0].history);
            ok = true;
          }
        } catch (_) {}
      }

      if (ok && derivedSlp) {
        expr = nextExpr;
        curStemSlp1 = derivedSlp;
        curStemDeva = slp1ToDeva(derivedSlp);
      } else {
        // Graceful fallback if a rare nested combo isn't covered by Vidyut's Lisp rules: keep stem chain moving!
        lispHealthy = false;
        if (st.type === 'samasa_pre') curStemSlp1 = toSlpClean(st.otherStem || '') + curStemSlp1;
        else if (st.type === 'samasa_post') curStemSlp1 = curStemSlp1 + toSlpClean(st.otherStem || '');
        else if (st.type === 'taddhita') {
          const sufMap = { tva: 'tva', tal: 'tA', tarap: 'tara', tamap: 'tama', mayaw: 'maya', ka: 'ka', matup: 'mat', 'ini~': 'in' };
          curStemSlp1 = curStemSlp1 + (sufMap[st.pratyaya] || '');
        } else if (st.type === 'stri') {
          curStemSlp1 = curStemSlp1.endsWith('a') ? curStemSlp1.slice(0, -1) + 'A' : (curStemSlp1 + 'I');
        }
        curStemDeva = slp1ToDeva(curStemSlp1);
        expr = (curLinga === 'f' && (curStemSlp1.endsWith('A') || curStemSlp1.endsWith('I'))) ? `(:nyAp ${curStemSlp1})` : `(:prAtipadika ${curStemSlp1})`;
      }

      stageResults.push({
        level: i + 1,
        tag,
        pratyayaSa: pSa,
        stemDeva: curStemDeva,
        stemSlp1: curStemSlp1,
        lispExpr: expr,
        steps: derivedSteps,
        ok,
      });
    }

    // 3. Derive final 8x3 Subanta declension grid with full Prakriyā steps!
    let grid = null;
    const finalLinga = curLinga || linga || 'm';
    if (lispHealthy && (stages || []).length > 0) {
      try {
        const supRes = this.vidyut.evaluateLisp(`(sup ${expr} ${LINGA_LISP[finalLinga] || 'puM'})`);
        const tbl = supRes?.blocks?.[0]?.sections?.[0]?.table;
        if (!supRes?.error && tbl && Array.isArray(tbl.derivations) && tbl.derivations.length) {
          const maxRows = includeSambodhana ? Math.min(8, tbl.derivations.length) : Math.min(7, tbl.derivations.length);
          const rows = [];
          let any = false;
          for (let ri = 0; ri < maxRows; ri++) {
            const row = [];
            for (let ci = 0; ci < 3; ci++) {
              const rawCell = tbl.derivations[ri]?.[ci] || [];
              const seen = new Set();
              const cells = [];
              for (const p of rawCell) {
                const deva = slp1ToDeva(p.text);
                if (!deva || seen.has(deva)) continue;
                seen.add(deva);
                cells.push({ slp1: p.text, deva, steps: this._formatSteps(p.history) });
              }
              if (cells.length) any = true;
              row.push(cells);
            }
            rows.push(row);
          }
          if (any) grid = this._repairStriNadiShashthiBahu(rows, finalLinga);
        }
      } catch (_) {}
    }

    if (!grid && curStemDeva) {
      grid = this.deriveSubantaTableWithSteps({ basic: curStemDeva }, finalLinga, { includeSambodhana });
    }

    return {
      stageResults,
      finalStemDeva: curStemDeva,
      finalStemSlp1: curStemSlp1,
      finalLinga,
      grid,
      lispExpr: expr,
    };
  }

  /**
   * Derive a full 3x3 Tinanta (Purusha x Vacana) conjugation table with step-by-step Prakriya.
   * Supports both Aupadeśika Dhātu objects AND Nāma-Dhātu specs ({ isNamaDhatu: true, namaStem, namaSanadi })!
   */
  deriveTinantaTable(dhatuObj, {
    lakara = Lakara.Lat,
    prayoga = Prayoga.Kartari,
    sanadi = [],
    prefixes = [],
    pada = null,
  } = {}) {
    if (!this.vidyut || !dhatuObj) return null;
    const dhatu = this._buildVidyutDhatu(dhatuObj, { sanadi, prefixes });
    if (!dhatu) return null;

    const lakaraVal = typeof lakara === 'string' ? Lakara[lakara] : lakara;
    const prayogaVal = typeof prayoga === 'string' ? Prayoga[prayoga] : prayoga;
    const padaVal = typeof pada === 'string' ? DhatuPada[pada] : pada;

    const rows = [];
    let anyFound = false;
    for (const purusha of PURUSHAS) {
      const row = [];
      for (const vacana of VACANAS) {
        let cells = [];
        try {
          const res = this.vidyut.deriveTinantas({
            dhatu,
            lakara: lakaraVal,
            prayoga: prayogaVal,
            purusha,
            vacana,
            pada: padaVal,
          });
          const seen = new Set();
          for (const p of res) {
            const deva = slp1ToDeva(p.text);
            if (!deva || seen.has(deva)) continue;
            seen.add(deva);
            cells.push({ slp1: p.text, deva, steps: this._formatSteps(p.history) });
          }
        } catch (_) {
          cells = [];
        }
        if (cells.length) anyFound = true;
        row.push(cells);
      }
      rows.push(row);
    }
    return anyFound ? rows : null;
  }

  /**
   * Closed Paninian set of ऋ-ending stems that keep short 'अ' (अर्) in sarvanāmasthāna
   * (NOT lengthened to आर् by 6.4.11 अप्तृन्तृच्स्वसृनप्तृनेष्टृत्वष्टृक्षत्तृहोतृपोतृप्रशास्तॄणाम्).
   * Note: मातृ (mother) & यातृ (husband's brother's wife) are short in स्त्रीलिङ्गम्,
   * whereas masculine मातृ (मा + तृच् "measurer") & यातृ (या + तृच् "goer") take 6.4.11!
   */
  _isShortRKinshipStem(slp, genderKey = 'm') {
    if (!slp || !slp.endsWith('f')) return false;
    if (slp === 'f' || slp === 'nf') return true;
    const ALWAYS_SHORT = ['pitf', 'BrAtf', 'duhitf', 'jAmAtf', 'devf', 'nanAndf', 'nanandf', 'nanaMdf', 'tisf', 'catasf'];
    for (const suf of ALWAYS_SHORT) {
      if (slp === suf || slp.endsWith(suf)) return true;
    }
    if (genderKey === 'f') {
      if (slp === 'mAtf' || slp.endsWith('mAtf') || slp === 'yAtf' || slp.endsWith('yAtf')) return true;
    }
    return false;
  }

  /**
   * Upgrade a `{ basic: stem }` prātipadika to its true Vidyut `{ krdanta }` spec whenever
   * the stem is a तृच् / शतृ / क्तवतु kṛdanta whose Paninian इत्-markers (6.4.11, 7.1.70,
   * 6.4.14, 4.1.6) are invisible to Vidyut's `{ basic }` path (e.g. अपहर्तृ → अपहर्तारम्,
   * दातृ → दातारम्, गच्छत् → गच्छन्तम्, गतवत् → गतवान् / गतवन्तम्).
   */
  _resolveKrdantaForBasicStem(slp, genderKey = 'm') {
    if (!slp || !this.reverse || !this.dhatus || !this.vidyut) return null;
    const isR = slp.endsWith('f') && slp.length >= 3;
    const isAt = slp.endsWith('at') && slp.length >= 4;
    if (!isR && !isAt) return null;
    if (isR && this._isShortRKinshipStem(slp, genderKey)) return null;
    // महत् uses 6.4.10 (महान् / महान्तम्), NOT मह् + शतृ (महन् / महन्तम्)
    if (slp === 'mahat' || slp.endsWith('mahat')) return null;

    if (!this._basicToKrdantaCache) this._basicToKrdantaCache = new Map();
    const cacheKey = `${slp}|${genderKey}`;
    if (this._basicToKrdantaCache.has(cacheKey)) return this._basicToKrdantaCache.get(cacheKey);

    let resolved = null;
    try {
      const hits = this.reverseTraceKrdanta(slp1ToDeva(slp), { limit: 8 });
      for (const h of hits) {
        if (h.matchType !== 'exact' && h.matchType !== 'upasarga') continue;
        if (isR && h.pratyayaId !== 'trch') continue;
        if (isAt && h.pratyayaId !== 'shatr' && h.pratyayaId !== 'ktavatu') continue;
        const prefixes = h.prefix ? h.prefix.split(',').map(x => x.trim()).filter(Boolean) : [];
        const kRes = this.deriveKrdanta(h.dhatu, h.pratyayaId, { prefixes });
        if (kRes && kRes.krdantaArgs && (kRes.forms || []).some(f => f.slp1 === slp)) {
          resolved = kRes.krdantaArgs;
          break;
        }
      }
    } catch (_) {
      resolved = null;
    }
    this._basicToKrdantaCache.set(cacheKey, resolved);
    return resolved;
  }

  /**
   * Non-ङ्याप् feminine ई-stems that keep visarga (ः) in 1/1 (6.1.68 हल्ङ्याब्भ्यो दीर्घात्
   * सुतिस्यपृक्तं हल् does NOT delete सु for non-ङ्याप् stems like लक्ष्मीः, तन्त्रीः, तरीः, अवीः).
   */
  _isNonNyapFeminineI(slp) {
    if (!slp || !slp.endsWith('I')) return false;
    const EXACT = new Set(['lakzmI', 'tantrI', 'tarI', 'avI', 'SrI', 'DI', 'suDI', 'hrI', 'BI', 'pramI']);
    if (EXACT.has(slp)) return true;
    return slp.endsWith('lakzmI') || slp.endsWith('tantrI');
  }

  /**
   * Resolve canonical Paninian Kṛdanta / Uṇādi / Taddhita specs for `{ basic }` stems whose
   * Paninian इत्-markers or धातु-conditioned rules (6.4.10, 6.4.11, 6.4.14, 6.4.77, 6.4.131,
   * 6.4.138, 7.1.36, 7.1.70, 8.2.36, 8.2.62, 4.1.6) are lost if passed as opaque `{ basic }`.
   * Returns either:
   *   - `{ pratipadika: { krdanta: ... }, filterFn?: fn }`
   *   - `{ lispExpr: "(sup ...)", filterFn?: fn }`
   *   - `null` (use standard `{ basic }` / `{ nyap }`)
   */
  _resolvePaninianSubantaSpec(slp, genderKey = 'm') {
    if (!slp || !this.vidyut) return null;
    if (!this._basicSubantaSpecCache) this._basicSubantaSpecCache = new Map();
    const cacheKey = `${slp}|${genderKey}`;
    if (this._basicSubantaSpecCache.has(cacheKey)) return this._basicSubantaSpecCache.get(cacheKey);

    const remember = (val) => {
      this._basicSubantaSpecCache.set(cacheKey, val);
      return val;
    };

    const lingaLisp = genderKey === 'f' ? 'strI' : (genderKey === 'n' ? 'napuMsaka' : 'puM');

    // 1. Canonical Uṇādi / Kṛdanta stems requiring धातु-conditioned Tripādī / इत् rules
    if (slp === 'mahat') {
      return remember({
        pratipadika: { krdanta: { dhatu: { aupadeshika: 'maha~', gana: Gana.Bhvadi, sanadi: [], prefixes: [] }, unadi: Unadi.ati } },
      });
    }
    if (slp === 'Bavat') {
      // Honorific pronoun भवत् (भा + डवतुँ → भवान्, भवन्तौ, भवन्तः, भवन्तम्, भवती)
      return remember({ lispExpr: `(sup (:kft (:DAtu (BA adAdi)) qavatu~) ${lingaLisp})` });
    }
    if (slp === 'vidvas') {
      // 7.1.36 विदेः शतुर्वसुः (विद्वान्, विद्वांसौ, विद्वांसम्, विदुषा, विदुषी)
      return remember({
        pratipadika: { krdanta: { dhatu: { aupadeshika: 'vida~', gana: Gana.Adadi, sanadi: [], prefixes: [] }, krt: Krt.Satf, lakara: Lakara.Lat, prayoga: Prayoga.Kartari } },
        filterFn: (txt) => txt.startsWith('vidv') || txt.startsWith('viduz') || txt.startsWith('vidva'),
      });
    }

    // 1b. Canonical क्वसुँ participles (6.4.131 वसोः सम्प्रसारणम् + 7.1.70 + 6.4.10)
    const KVASU_MAP = {
      jagmivas: { dhatu: '(gamx~ BvAdi)', pre: 'jagm' },
      jaganvas: { dhatu: '(gamx~ BvAdi)', pre: 'jagan' },
      sedivas:  { dhatu: '(za\\dx~ BvAdi)', pre: 'sed' },
      tasTivas: { dhatu: '(zWA BvAdi)', pre: 'tasT' },
      cakrivas: { dhatu: '(qukf\\Y tanAdi)', pre: 'cakr' },
      pecivas:  { dhatu: '(qupa\\ca~^z BvAdi)', pre: 'pec' },
      SuSruvas: { dhatu: '(Sru\\ BvAdi)', pre: 'SuSr' },
      tenivas:  { dhatu: '(tanu~^ tanAdi)', pre: 'ten' },
      Ucivas:   { dhatu: '(va\\ca~ adAdi)', pre: 'Uc' },
    };
    if (KVASU_MAP[slp]) {
      const km = KVASU_MAP[slp];
      return remember({
        lispExpr: `(sup (:kft (:DAtu ${km.dhatu}) kvasu~) ${lingaLisp})`,
        filterFn: (txt) => txt.startsWith(km.pre),
      });
    }

    // 1c. Canonical क्विप् / क्विन् root-nouns (8.2.36, 8.2.62, 6.4.77, 6.4.138)
    if (slp === 'diS') {
      return remember({ lispExpr: `(sup (:kft (:DAtu (diSa~ tudAdi)) kvi~n) ${lingaLisp})` });
    }
    const RAJ_PREFIX = { rAj: '', samrAj: ' (upasarga sam)', saMrAj: ' (upasarga sam)', virAj: ' (upasarga vi)' };
    if (RAJ_PREFIX[slp] !== undefined) {
      return remember({ lispExpr: `(sup (:kft (:DAtu (rAjf~ BvAdi)${RAJ_PREFIX[slp]}) kvip) ${lingaLisp})` });
    }
    const ANC_PREFIX = { prAc: 'pra', pratyac: 'prati', udac: 'ud', avAc: 'ava', anvac: 'anu', nyac: 'ni', samyac: 'sam' };
    if (ANC_PREFIX[slp] !== undefined) {
      return remember({ lispExpr: `(sup (:kft (:DAtu (ancu~ BvAdi) (upasarga ${ANC_PREFIX[slp]})) kvi~n) ${lingaLisp})` });
    }
    if (genderKey === 'f') {
      const FEM_KVIP = {
        SrI:  { aup: 'SriY', gana: Gana.Bhvadi, pfx: [] },
        DI:   { aup: 'DI\\N', gana: Gana.Divadi, pfx: [] },
        suDI: { aup: 'DI\\N', gana: Gana.Divadi, pfx: ['su'] },
        hrI:  { aup: 'hrI', gana: Gana.Juhotyadi, pfx: [] },
        BI:   { aup: 'YiBI', gana: Gana.Juhotyadi, pfx: [] },
        BU:   { aup: 'BU', gana: Gana.Bhvadi, pfx: [] },
      };
      if (FEM_KVIP[slp]) {
        const fk = FEM_KVIP[slp];
        return remember({
          pratipadika: { krdanta: { dhatu: { aupadeshika: fk.aup, gana: fk.gana, sanadi: [], prefixes: fk.pfx }, krt: Krt.kvip } },
        });
      }
    }

    // 2. Kṛdanta stems from reverse index (तृच् 6.4.11, शतृ 7.1.70, क्तवतु 6.4.14 + 7.1.70)
    const krdArgs = this._resolveKrdantaForBasicStem(slp, genderKey);
    if (krdArgs) {
      return remember({ pratipadika: { krdanta: krdArgs } });
    }

    // 3. Taddhita वतुप् pronouns (5.2.39) & मतुप् stems (5.2.94 + 8.2.9 + 6.4.14 + 7.1.70 + 4.1.6)
    const VATUP_MAP = { yAvat: 'yad', tAvat: 'tad', etAvat: 'etad' };
    if (VATUP_MAP[slp]) {
      return remember({ lispExpr: `(sup (:tadDita (:prAtipadika ${VATUP_MAP[slp]}) vatup) ${lingaLisp})` });
    }
    if ((slp.endsWith('mat') || slp.endsWith('vat')) && slp.length >= 5) {
      const rawBase = slp.slice(0, -3);
      const baseCands = [rawBase];
      if (rawBase.endsWith('z')) baseCands.push(rawBase.slice(0, -1) + 's');
      if (rawBase.endsWith('o')) baseCands.push(rawBase.slice(0, -1) + 'as');
      const foldS = (x) => x.replace(/z/g, 's');
      for (const base of baseCands) {
        if (!/^[a-zA-Z]+$/.test(base) || base.length < 2) continue;
        const expr = `(sup (:tadDita (:prAtipadika ${base}) matup) ${lingaLisp})`;
        try {
          const r = this.vidyut.evaluateLisp(expr);
          const tbl = r?.blocks?.[0]?.sections?.find(s => s.kind === 'table')?.table;
          if (!tbl?.cells) continue;
          const ok = genderKey === 'f'
            ? (tbl.cells[0]?.[0] || []).some(c => foldS(c) === foldS(slp + 'I'))
            : (tbl.cells[2]?.[0] || []).some(c => foldS(c) === foldS(slp + 'A'));
          if (ok) return remember({ lispExpr: expr });
        } catch (_) {}
      }
    }

    // 4. Taddhita ईयसुँन् comparatives (5.3.57–65 + 7.1.70 + 6.4.10 + 4.1.6)
    if (slp.endsWith('yas') && slp.length >= 5) {
      const IYASUN_BASE = {
        Sreyas: 'praSasya', jyAyas: 'praSasya', garIyas: 'guru', varIyas: 'uru',
        varzIyas: 'vfdDa', kanIyas: 'yuvan', yavIyas: 'yuvan', BUyas: 'bahu',
        preyas: 'priya', sTAvIyas: 'sTUla', nedIyas: 'antika', davIyas: 'dUra',
        drAGIyas: 'dIrGa', laGIyas: 'laGu', aRIyas: 'aRu', alpIyas: 'alpa',
        mahIyas: 'mahat', sADIyas: 'sADu', paWIyas: 'pawu', mradIyas: 'mfdu',
        kzodIyas: 'kzudra', kzepIyas: 'kzipra', sPeyas: 'sPira', balIyas: 'balavat',
        banDIyas: 'bahula', tejIyas: 'tigma', javIyas: 'javas',
      };
      const base = IYASUN_BASE[slp];
      if (base) {
        const stemPrefix = slp.slice(0, -2); // e.g. 'Srey', 'garIy', 'jyAy'
        const expr = `(sup (:tadDita (:prAtipadika ${base}) Iyasu~n) ${lingaLisp})`;
        return remember({
          lispExpr: expr,
          filterFn: (txt) => txt.startsWith(stemPrefix),
        });
      }
    }

    return remember(null);
  }

  /**
   * Repair upstream Vidyut WASM bug where dynamically-suffixed feminine ङीप् (4.1.5/4.1.6)
   * stems (गच्छन्ती, गतवती, महती, भगवती, श्रीमती, श्रेयसी, विदुषी, गुणिनी, यशस्विनी) emit
   * '...याम्' instead of '...ईनाम्/ईणाम्' (7.1.54 ह्रस्वनद्यापो नुट् + 8.4.2) in 6/3 षष्ठी बहुवचनम्.
   */
  _repairStriNadiShashthiBahu(rows, genderKey) {
    if (genderKey !== 'f' || !rows || rows.length < 6 || !this.vidyut) return rows;
    const cell11 = rows[0]?.[0] || [];
    const cell63 = rows[5]?.[2] || [];
    if (!cell11.length || !cell63.length) return rows;
    const femI = cell11.find(c => c.slp1 && c.slp1.endsWith('I') && c.slp1.length >= 3);
    if (!femI) return rows;
    // Detect the exact bug: 6/3 ends in 'yAm' (identical to 7/1 Saptami Eka) instead of 'InAm'/'IRAm'
    const allBadYAm = cell63.every(c => c.slp1 && c.slp1.endsWith('yAm'));
    if (!allBadYAm) return rows;
    try {
      const fixed = [];
      const seen = new Set();
      for (const f11 of cell11) {
        if (!f11.slp1 || !f11.slp1.endsWith('I')) continue;
        const res = this.vidyut.deriveSubantas({
          pratipadika: { nyap: f11.slp1 },
          linga: Linga.Stri,
          vibhakti: Vibhakti.Sasthi,
          vacana: Vacana.Bahu,
        });
        for (const p of res) {
          const deva = slp1ToDeva(p.text);
          if (!deva || seen.has(deva)) continue;
          seen.add(deva);
          fixed.push({ slp1: p.text, deva, steps: this._formatSteps(p.history) });
        }
      }
      if (fixed.length) rows[5][2] = fixed;
    } catch (_) {}
    return rows;
  }

  /**
   * Derive a full 7x3 or 8x3 Subanta table WITH step-by-step Prakriya for every cell!
   * pratipadikaSpec: either { basic: "राम" } or { krdanta: krdantaArgs }
   */
  deriveSubantaTableWithSteps(pratipadikaSpec, genderKey = 'm', { includeSambodhana = true } = {}) {
    if (!this.vidyut || !pratipadikaSpec) return null;
    const linga = LINGA_MAP[genderKey];
    if (linga === undefined) return null;

    let pratipadika = pratipadikaSpec;
    let basicSlp = '';
    let needs6411Fallback = false;
    let filterFn = null;

    if (pratipadikaSpec.basic) {
      const slp = isDevanagari(pratipadikaSpec.basic) ? devaToSlp1(pratipadikaSpec.basic) : pratipadikaSpec.basic;
      basicSlp = slp;

      // 1. Check canonical Paninian Kṛdanta / Uṇādi / Taddhita resolution FIRST so no इत्-markers are lost
      const resolved = this._resolvePaninianSubantaSpec(slp, genderKey);
      if (resolved && resolved.lispExpr) {
        try {
          const r = this.vidyut.evaluateLisp(resolved.lispExpr);
          const tbl = r?.blocks?.[0]?.sections?.find(s => s.kind === 'table')?.table;
          if (tbl && tbl.derivations && tbl.derivations.length) {
            const maxRows = includeSambodhana ? Math.min(8, tbl.derivations.length) : Math.min(7, tbl.derivations.length);
            const rows = [];
            let any = false;
            for (let ri = 0; ri < maxRows; ri++) {
              const row = [];
              for (let ci = 0; ci < 3; ci++) {
                const rawCell = tbl.derivations[ri]?.[ci] || [];
                const seen = new Set();
                const cells = [];
                for (const p of rawCell) {
                  if (resolved.filterFn && !resolved.filterFn(p.text)) continue;
                  const deva = slp1ToDeva(p.text);
                  if (!deva || seen.has(deva)) continue;
                  seen.add(deva);
                  cells.push({ slp1: p.text, deva, steps: this._formatSteps(p.history) });
                }
                if (cells.length) any = true;
                row.push(cells);
              }
              rows.push(row);
            }
            if (any) return this._repairStriNadiShashthiBahu(rows, genderKey);
          }
        } catch (_) {}
      }

      if (resolved && resolved.pratipadika) {
        pratipadika = resolved.pratipadika;
        filterFn = resolved.filterFn || null;
      } else if (genderKey === 'f' && slp.length >= 2 && (slp.endsWith('A') || (slp.endsWith('I') && !this._isNonNyapFeminineI(slp)))) {
        // Paninian nyap (टाप्/ङीप्) feminine stems ending in आ/ई (e.g. रमा, बालिका, नदी)
        // excluding non-ङ्याप् ई-stems like लक्ष्मीः, तन्त्रीः, तरीः, अवीः (6.1.68)
        pratipadika = { nyap: slp };
      } else {
        pratipadika = { basic: slp };
        // Fallback for 6.4.11 stems not in single/double-upasarga reverse index:
        // compounds (विश्वकर्तृ, अकर्तृ), causatives (भावयितृ), and explicit 6.4.11 stems (नेष्टृ, त्वष्टृ, क्षत्तृ)
        if (genderKey === 'm' && slp.length >= 3 && /(tf|wf|Df|Qf|Wf)$/.test(slp) && !this._isShortRKinshipStem(slp, genderKey)) {
          needs6411Fallback = true;
        }
      }
    }

    const vibs = includeSambodhana ? VIBHAKTIS_ALL : VIBHAKTIS;
    const rows = [];
    let anyFound = false;
    for (const vibhakti of vibs) {
      const row = [];
      for (const vacana of VACANAS) {
        let cells = [];
        try {
          const res = this.vidyut.deriveSubantas({ pratipadika, linga, vibhakti, vacana });
          const is6411Cell = needs6411Fallback && (
            (vibhakti === Vibhakti.Prathama && vacana !== Vacana.Eka) ||
            (vibhakti === Vibhakti.Dvitiya && vacana !== Vacana.Bahu) ||
            (vibhakti === Vibhakti.Sambodhana && vacana !== Vacana.Eka)
          );
          const stemBase = basicSlp ? basicSlp.slice(0, -1) : '';
          const seen = new Set();
          for (const p of res) {
            if (filterFn && !filterFn(p.text)) continue;
            let slpText = p.text;
            let steps = this._formatSteps(p.history);
            if (is6411Cell && stemBase && !steps.some(st => st.code === '6.4.11')) {
              for (const suf of ['O', 'aH', 'am']) {
                if (slpText === `${stemBase}ar${suf}`) {
                  slpText = `${stemBase}Ar${suf}`;
                  const sk6411 = this.sutraByCode.get('6.4.11');
                  const step6411 = {
                    code: '6.4.11',
                    source: 'ashtadhyayi',
                    sutraDeva: (sk6411 ? sk6411.s : '') || this.getSutraText('6.4.11') || 'अप्तृन्तृच्स्वसृनप्तृनेष्टृत्वष्टृक्षत्तृहोतृपोतृप्रशास्तॄणाम्',
                    sutraEn: (sk6411 && sk6411.en) || 'Lengthens the penultimate vowel (अ → आ) before non-sambuddhi sarvanāmasthāna suffixes for तृच्/तृन् stems and listed nouns.',
                    resultDeva: `${slp1ToDeva(stemBase + 'Ar')} + ${slp1ToDeva(suf === 'aH' ? 'as' : suf)}`,
                  };
                  const idx73110 = steps.findIndex(st => st.code === '7.3.110');
                  if (idx73110 >= 0) steps.splice(idx73110 + 1, 0, step6411);
                  else steps.push(step6411);
                  break;
                }
              }
            }
            const deva = slp1ToDeva(slpText);
            if (!deva || seen.has(deva)) continue;
            seen.add(deva);
            cells.push({ slp1: slpText, deva, steps });
          }
        } catch (_) {
          cells = [];
        }
        if (cells.length) anyFound = true;
        row.push(cells);
      }
      rows.push(row);
    }
    return anyFound ? this._repairStriNadiShashthiBahu(rows, genderKey) : null;
  }

  getSutraText(code, source = 'ashtadhyayi') {
    if (!this.sutras || !code) return '';
    if (source === 'varttika') return this.sutras.get('v:' + code) || this.sutras.get(code) || '';
    if (source === 'unadi') return this.sutras.get('u:' + code) || '';
    return this.sutras.get(code) || '';
  }

  getDhatuByCode(code) {
    return this.dhatuByCode.get(code) || null;
  }

  /**
   * Search across all 2,259 Pāṇinian Dhātus by Devanagari root/aupadeśika, Roman/SLP1,
   * English meaning, Sanskrit artha, or Dhātupāṭha code (e.g. "01.1136").
   */
  searchDhatus(query, { gana = 0, onlyCommon = false, limit = 80 } = {}) {
    if (!this.dhatus) return [];
    const qRaw = (query || '').trim();
    const qLow = qRaw.toLowerCase();
    const qDeva = isDevanagari(qRaw) ? qRaw : '';
    const qSlp = qDeva ? devaToSlp1(qDeva).toLowerCase() : qLow;

    const scored = [];
    for (const d of this.dhatus) {
      if (gana && d.g !== gana) continue;
      if (onlyCommon && !d.cm) continue;

      if (!qRaw) {
        scored.push([d.cm ? 100 : 10, d]);
        continue;
      }

      let score = 0;
      const rNoHal = d.r.replace(/्$/, '');
      if (d.c === qRaw) score = 1000;
      else if (d.r === qRaw || rNoHal === qRaw || d.rm === qLow || d.ad === qRaw) score = 900;
      else if (d.rm.startsWith(qLow) || d.r.startsWith(qRaw) || d.ad.startsWith(qRaw)) score = 700;
      else if (qSlp && d._aClean.startsWith(qSlp)) score = 600;
      else if (d.c.includes(qRaw) || d.rm.includes(qLow) || d.r.includes(qRaw) || d.ad.includes(qRaw)) score = 450;
      else if (d._arLow.includes(qLow)) score = 300;
      else if (d._enLow.includes(qLow)) {
        // Word boundary boost in English meaning (e.g. "bow", "salute", "go")
        const re = new RegExp(`\\b${qLow.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}`, 'i');
        score = re.test(d.en) ? 350 : 200;
      }

      if (score > 0) {
        if (d.cm) score += 80;
        scored.push([score, d]);
      }
    }

    scored.sort((a, b) => b[0] - a[0] || a[1]._idx - b[1]._idx);
    return scored.slice(0, limit).map(x => x[1]);
  }

  /**
   * Build Vidyut KrdantaArgs for a dhatu object + pratyaya ID.
   */
  buildKrdantaArgs(dhatuObj, pratyayaId, opts = {}) {
    const spec = PRATYAYA_VIDYUT_MAP[pratyayaId];
    if (!spec || !dhatuObj) return null;
    const rawPrefixes = opts.prefixes !== undefined
      ? opts.prefixes
      : (spec.defaultPrefix ? [spec.defaultPrefix] : []);
    const dhatu = this._buildVidyutDhatu(dhatuObj, {
      sanadi: opts.sanadi || spec.sanadi || [],
      prefixes: rawPrefixes,
    });
    if (!dhatu) return null;

    const args = { dhatu };
    if (spec.unadi && Unadi[spec.unadi] !== undefined) {
      args.unadi = Unadi[spec.unadi];
    } else if (spec.krt && Krt[spec.krt] !== undefined) {
      args.krt = Krt[spec.krt];
    } else {
      return null;
    }

    if (opts.lakara !== undefined) args.lakara = opts.lakara;
    if (opts.prayoga !== undefined) args.prayoga = opts.prayoga;
    if (opts.upapada) args.upapada = opts.upapada;
    return args;
  }

  /**
   * Derive Krdantas + full Paninian Prakriya steps using Vidyut WASM.
   */
  deriveKrdanta(dhatuObj, pratyayaId, opts = {}) {
    if (!this.vidyut) throw new Error('Call PaniniEngine.loadWasm() first');
    const spec = PRATYAYA_VIDYUT_MAP[pratyayaId];
    if (!spec) return { forms: [], lingas: [], krdantaArgs: null, note: '' };

    let args = this.buildKrdantaArgs(dhatuObj, pratyayaId, opts);
    if (!args) return { forms: [], lingas: [], krdantaArgs: null, note: '' };

    let note = '';
    let raw = [];

    if (pratyayaId === 'shanach' && !opts.prayoga) {
      // Try Kartari Lat first; if Parasmaipadi gives empty, try Karmani Lat (यक् + शानच्!)
      const kartariArgs = { ...args, lakara: Lakara.Lat, prayoga: Prayoga.Kartari };
      raw = this.vidyut.deriveKrdantas(kartariArgs);
      if (raw.length > 0) {
        args = kartariArgs;
      } else {
        const karmaniArgs = { ...args, lakara: Lakara.Lat, prayoga: Prayoga.Karmani };
        raw = this.vidyut.deriveKrdantas(karmaniArgs);
        if (raw.length > 0) {
          args = karmaniArgs;
          note = 'कर्मणि/भावे (यक् + शानच्)';
        }
      }
    } else if (pratyayaId === 'shatr' && !opts.prayoga) {
      const kartariArgs = { ...args, lakara: Lakara.Lat, prayoga: Prayoga.Kartari };
      raw = this.vidyut.deriveKrdantas(kartariArgs);
      args = kartariArgs;
    } else {
      raw = this.vidyut.deriveKrdantas(args);
    }

    // Also try without prefix or note if lyap used default pra-
    if (pratyayaId === 'lyap' && raw.length > 0) {
      const pfx = (args.dhatu.prefixes || [])[0] || 'pra';
      const pfxDeva = UPASARGAS.find(u => u[0] === pfx)?.[1] || slp1ToDeva(pfx);
      note = `उपसर्गः ${pfxDeva} + ${dhatuObj.r} + ल्यप्`;
    } else if (pratyayaId === 'yuch' && raw.length > 0) {
      note = 'आतिदेशिक णिच् + युच्';
    } else if (pratyayaId === 'a_san' && raw.length > 0) {
      note = 'आतिदेशिक सन् + अ';
    }

    const forms = raw.map(p => ({
      slp1: p.text,
      deva: slp1ToDeva(p.text),
      steps: (p.history || []).map(st => ({
        code: st.rule?.code || '',
        source: st.rule?.source || 'ashtadhyayi',
        sutraDeva: this.getSutraText(st.rule?.code || '', st.rule?.source || 'ashtadhyayi'),
        resultDeva: (st.result || []).map(t => slp1ToDeva(t.text)).filter(Boolean).join(' + '),
      })),
    }));

    let lingas = [];
    if (forms.length > 0 && !spec.avyaya && !spec.unadi) {
      try {
        const rawLingas = this.vidyut.krdantaLingas(args) || [];
        lingas = rawLingas.map(l => (l === 'puM' ? 'm' : l === 'strI' ? 'f' : 'n'));
        // Note: Course teaches lyut in karana/adhikarana as visesyanighna (m/f/n) too,
        // and Vidyut krdantaLingas returns ['napuMsaka'] for lyut (3.3.115).
      } catch (_) {
        lingas = ['m', 'f', 'n'];
      }
    }

    return { forms, lingas, krdantaArgs: args, note, isAvyaya: !!spec.avyaya };
  }

  /**
   * Derive a full 7x3 Subanta declension table via Vidyut WASM.
   * Delegates to deriveSubantaTableWithSteps so all Paninian repairs (e.g. 7.1.54 feminine 6/3) apply uniformly.
   */
  deriveSubantaTable(krdantaArgs, genderKey = 'm') {
    const grid = this.deriveSubantaTableWithSteps({ krdanta: krdantaArgs }, genderKey, { includeSambodhana: false });
    if (!grid) return null;
    return grid.map(row => row.map(cells => cells.slice(0, 2).map(c => c.deva).join(' / ') || '—'));
  }

  /**
   * Derive Subanta table for any basic pratipadika string (Devanagari or SLP1).
   * Delegates to deriveSubantaTableWithSteps so Kṛdanta/Taddhita/Uṇādi/6.4.11/ङ्याप् resolution applies uniformly.
   */
  deriveBasicSubantaTable(stem, genderKey = 'm') {
    const grid = this.deriveSubantaTableWithSteps({ basic: stem }, genderKey, { includeSambodhana: false });
    if (!grid) return null;
    return grid.map(row => row.map(cells => cells.slice(0, 2).map(c => c.deva).join(' / ') || '—'));
  }

  /**
   * REVERSE KRDANTA TRACER
   * Given any Devanagari or Roman Sanskrit word (prātipadika, inflected subanta,
   * prefixed form like प्रणम्य/प्रणाम/आगम्य, or upapada compound like नमस्कार/कुम्भकार),
   * traces all matching (prefix/upapada + dhatu + krt-pratyaya -> form) combinations
   * across the entire 2,259-root Paninian Dhatupatha!
   */
  reverseTraceKrdanta(rawQuery, { limit = 30 } = {}) {
    if (!this.reverse || !this.dhatus) return [];
    const q = (rawQuery || '').trim();
    if (!q) return [];

    const { forms, lyapStems, pratyayas } = this.reverse;
    const normQ = q.endsWith('ं') ? (q.slice(0, -1) + 'म्') : q;
    const candidates = isDevanagari(normQ) ? [devaToSlp1(normQ)] : romanToSlp1Candidates(normQ);

    const results = [];
    const seen = new Set();

    const CANONICAL_DHATU_BOOST = new Set(['04.0089', '02.0060', '09.0043', '08.0010', '01.1137', '04.0001']);
    const pushHit = (dIdx, pId, formSlp, matchType, score, extra = {}) => {
      const d = this.dhatus[dIdx];
      if (!d) return;
      const key = `${dIdx}|${pId}|${extra.prefix || ''}|${extra.upapada || ''}`;
      if (seen.has(key)) return;
      seen.add(key);
      const spec = PRATYAYA_VIDYUT_MAP[pId] || { deva: pId, course: false };
      results.push({
        dhatu: d,
        pratyayaId: pId,
        pratyayaDeva: spec.deva,
        isCourse: !!spec.course,
        formSlp,
        formDeva: slp1ToDeva(formSlp),
        stemDeva: extra.stemDeva || (extra.prefixDeva && !extra.upapadaDeva ? slp1ToDeva(extra.prefix.split(',').join('') + formSlp) : slp1ToDeva(formSlp)),
        matchedFormDeva: extra.matchedFormDeva || '',
        sandhiNote: extra.sandhiNote || '',
        matchType,
        prefix: extra.prefix || '',
        prefixDeva: extra.prefixDeva || '',
        upapada: extra.upapada || '',
        upapadaDeva: extra.upapadaDeva || '',
        upapadaNote: extra.upapadaNote || '',
        score: score + (d.cm ? 40 : 0) + (CANONICAL_DHATU_BOOST.has(d.c) ? 20 : 0) + (spec.course ? 25 : 0),
      });
    };

    const lookupExact = (slp, matchType, baseScore, extra = {}) => {
      const arr = forms[slp];
      if (!arr) return 0;
      let count = 0;
      for (const [dIdx, pIdx] of arr) {
        pushHit(dIdx, pratyayas[pIdx], slp, matchType, baseScore, extra);
        count++;
        if (count >= 12) break;
      }
      return count;
    };

    const lookupFolded = (slp, matchType, baseScore, extra = {}) => {
      const rf = this._ensureReverseFolded();
      if (!rf) return 0;
      const entries = rf.get(foldSlp1(slp));
      if (!entries) return 0;
      let count = 0;
      for (const [origSlp, arr] of entries) {
        for (const [dIdx, pIdx] of arr.slice(0, 4)) {
          pushHit(dIdx, pratyayas[pIdx], origSlp, matchType, baseScore, extra);
          count++;
          if (count >= 10) return count;
        }
      }
      return count;
    };

    const VALID_COMPOUND_HEAD_END = /[aAiIuUfFeEoOsr]$/;
    const STARTS_CONSONANT = /^[kKgGNcCjJYwWqQRtTdDnpPbBmyrlvSzshL]/;
    let directHits = 0;

    // Normalize final anusvara M -> m on every candidate (e.g. दातारं -> दातारम्)
    const normCandidates = [...new Set(candidates.flatMap(c => c.endsWith('M') ? [c, c.slice(0, -1) + 'm'] : [c]))];
    const queryIsDeva = isDevanagari(q);

    for (const cand of normCandidates) {
      // 1. Exact pratipadika hit
      directHits += lookupExact(cand, 'exact', 1080);

      // 2. Subanta de-inflection (exact SLP1 first, then folded for loose Roman like dataram/kartaram/pachakam)
      for (const [suf, replacements] of SUBANTA_STRIPS) {
        if (cand.length > suf.length + 1 && cand.endsWith(suf)) {
          const base = cand.slice(0, -suf.length);
          for (const rep of replacements) {
            directHits += lookupExact(base + rep, 'subanta', 990);
          }
        }
      }

      // 2b. Loose-Roman folded exact & subanta lookup (handles dataram -> dAtf, kartaram -> kartf, pachakam -> pAcaka, pathitavan -> paWitavat!)
      if (!queryIsDeva && (directHits === 0 || q === q.toLowerCase())) {
        directHits += lookupFolded(cand, 'exact', 1020);
        const fCand = foldSlp1(cand);
        const FOLDED_STRIPS = [
          ['taram', ['tf']], ['tarah', ['tf']], ['tarau', ['tf']], ['ta', ['tf']], ['tri', ['tf']], ['tra', ['tf']], ['tre', ['tf']],
          ['van', ['vat']], ['vantam', ['vat']], ['vantah', ['vat']], ['vati', ['vat']],
          ['ntam', ['t']], ['ntah', ['t']], ['nti', ['t']],
          ['anam', ['a']], ['ena', ['a']], ['aya', ['a']], ['at', ['a']], ['sya', ['a']], ['esu', ['a']], ['ani', ['a']],
          ['am', ['a', '']], ['ah', ['a', 'as', '']], ['im', ['i']], ['ih', ['i']], ['e', ['a']],
        ];
        for (const [suf, reps] of FOLDED_STRIPS) {
          if (fCand.length > suf.length + 1 && fCand.endsWith(suf)) {
            const base = fCand.slice(0, -suf.length);
            for (const rep of reps) {
              directHits += lookupFolded(base + rep, 'subanta', 970);
            }
          }
        }
      }

      // 3. Upasarga + Krdanta / Lyap decomposition WITH full Ac-Sandhi reversal & 2-Upasarga chains
      //    (e.g., प्राप्तवान् / praptavan, सम्प्राप्ते / samprapte, सन्निहिते / sannihite, प्राप्य, प्रोक्तम्, व्याख्यातः, अधीतम्!)
      const looseRomanMode = !queryIsDeva && q === q.toLowerCase();
      for (const { rest: rv, pfx, upDeva } of splitUpasargaWithSandhi(cand, true, looseRomanMode)) {
        if (lyapStems && lyapStems[rv]) {
          for (const dIdx of lyapStems[rv].slice(0, 6)) {
            pushHit(dIdx, 'lyap', cand, 'upasarga-lyap', 950, {
              prefix: pfx,
              prefixDeva: upDeva,
            });
            directHits++;
          }
        }
        directHits += lookupExact(rv, 'upasarga', 890, {
          prefix: pfx,
          prefixDeva: upDeva,
        });
        for (const [suf, reps] of SUBANTA_STRIPS) {
          if (rv.length > suf.length + 1 && rv.endsWith(suf)) {
            const b = rv.slice(0, -suf.length);
            for (const rep of reps) {
              directHits += lookupExact(b + rep, 'upasarga-subanta', 840, {
                prefix: pfx,
                prefixDeva: upDeva,
              });
            }
          }
        }
        if (looseRomanMode) {
          directHits += lookupFolded(rv, 'upasarga', 860, { prefix: pfx, prefixDeva: upDeva });
          const fRv = foldSlp1(rv);
          const LOOSE_UP_STRIPS = [
            ['van', ['vat']], ['vantam', ['vat']], ['vantah', ['vat']], ['vati', ['vat']],
            ['taram', ['tf']], ['tarah', ['tf']], ['ta', ['tf']],
            ['am', ['a', '']], ['ah', ['a', '']], ['e', ['a', 'A']], ['ena', ['a']], ['aya', ['a']], ['at', ['a']], ['sya', ['a']], ['a', ['a']],
          ];
          for (const [suf, reps] of LOOSE_UP_STRIPS) {
            if (fRv.length > suf.length + 1 && fRv.endsWith(suf)) {
              const b = fRv.slice(0, -suf.length);
              for (const rep of reps) {
                directHits += lookupFolded(b + rep, 'upasarga-subanta', 820, { prefix: pfx, prefixDeva: upDeva });
              }
            }
          }
        }
      }

      // 4. Upapada / Compound decomposition WITH Ac-Sandhi + Upasarga splitting!
      //    e.g. lokABirAmam -> head: loka (लोक) + upasarga: aBi (अभि) [6.1.101] + ram + GaY => lokABirAma (matched: lokABirAmam)!
      const compoundForms = [];
      const addCF = (stemSlp, inflectedSlp) => {
        if (stemSlp.length >= 5 && !compoundForms.some(x => x.stem === stemSlp)) {
          compoundForms.push({ stem: stemSlp, inflected: inflectedSlp });
        }
      };
      // Prefer de-inflected nominal stems first so "lokABirAmam" resolves as stem "lokABirAma" + 2/1, not avyaya णमुल् "rAmam"!
      for (const [suf, reps] of SUBANTA_STRIPS) {
        if (cand.length > suf.length + 3 && cand.endsWith(suf)) {
          const base = cand.slice(0, -suf.length);
          for (const rep of reps) addCF(base + rep, cand);
        }
      }
      addCF(cand, cand);

      // Helper: check if a compound head like "lokABi" = Kosha head ("loka") + Upasarga ("aBi") via direct or 6.1.101/6.1.87 sandhi
      const splitHeadIntoCompoundPlusUpasarga = (headSlp) => {
        if (!headSlp || headSlp.length < 4) return null;
        for (const [upSlp, upDeva] of UPASARGAS) {
          if (upSlp.length < 2) continue;
          // Direct suffix match (e.g. sarvasam -> sarva + sam)
          if (headSlp.endsWith(upSlp) && headSlp.length >= upSlp.length + 2) {
            const pHead = headSlp.slice(0, -upSlp.length);
            const pHeadDeva = slp1ToDeva(pHead);
            if (this.getKoshaEntry(pHeadDeva)) {
              return { pHead, pHeadDeva, upSlp, upDeva, sandhiNote: '' };
            }
          }
          // Savarṇa-Dīrgha (6.1.101) / Guṇa (6.1.87) reversal when upasarga starts with a vowel (aBi, aDi, anu, apa, ava, ati, ut, upa, A)
          const u0 = upSlp[0];
          const uRest = upSlp.slice(1);
          if (!uRest || !headSlp.endsWith(uRest) || headSlp.length < uRest.length + 3) continue;
          const beforeRest = headSlp.slice(0, -uRest.length);
          const joinChar = beforeRest[beforeRest.length - 1];
          const stemLead = beforeRest.slice(0, -1);
          const sandhiSplits = [];
          if ((u0 === 'a' || u0 === 'A') && joinChar === 'A') {
            sandhiSplits.push([stemLead + 'a', '६.१.१०१ सवर्णदीर्घः']);
            sandhiSplits.push([stemLead + 'A', '६.१.१०१ सवर्णदीर्घः']);
          } else if (u0 === 'u' && joinChar === 'o') {
            sandhiSplits.push([stemLead + 'a', '६.१.८७ आद्गुणः']);
            sandhiSplits.push([stemLead + 'A', '६.१.८७ आद्गुणः']);
          } else if (u0 === 'i' && joinChar === 'e') {
            sandhiSplits.push([stemLead + 'a', '६.१.८७ आद्गुणः']);
            sandhiSplits.push([stemLead + 'A', '६.१.८७ आद्गुणः']);
          }
          for (const [pHead, sRule] of sandhiSplits) {
            if (pHead.length < 2) continue;
            const pHeadDeva = slp1ToDeva(pHead);
            if (this.getKoshaEntry(pHeadDeva)) {
              return {
                pHead,
                pHeadDeva,
                upSlp,
                upDeva,
                sandhiNote: `${pHeadDeva} + ${upDeva} → ${slp1ToDeva(headSlp)} (${sRule})`,
              };
            }
          }
        }
        return null;
      };

      for (const { stem: cf, inflected } of compoundForms) {
        if (cf.length < 5) continue;
        const cfDeva = slp1ToDeva(cf);
        const matchedDeva = slp1ToDeva(inflected.endsWith('M') ? (inflected.slice(0, -1) + 'm') : inflected);
        for (let split = 2; split <= cf.length - 2; split++) {
          const head = cf.slice(0, split);
          const tail = cf.slice(split);
          if (tail.length < 2) continue;
          if (!STARTS_CONSONANT.test(tail)) continue; // prevent spurious vowel-initial splits (दात्+आर)
          if (!VALID_COMPOUND_HEAD_END.test(head)) continue;
          const tailHits = forms[tail];
          if (!tailHits) continue;
          const headHits = forms[head];
          const headUp = splitHeadIntoCompoundPlusUpasarga(head);
          const headKosha = this.getKoshaEntry(slp1ToDeva(head));
          if (directHits > 0 && !headHits && !headUp && !headKosha) continue;
          if (headUp || headKosha || headHits || (head.length >= 3 && tail.length >= 3)) {
            let headNote = '';
            if (headHits && headHits.length > 0 && !headUp) {
              const [hdIdx, hpIdx] = headHits[0];
              const hd = this.dhatus[hdIdx];
              const hp = PRATYAYA_VIDYUT_MAP[pratyayas[hpIdx]]?.deva || pratyayas[hpIdx];
              headNote = `${slp1ToDeva(head)} = ${hd.r} (${hd.ad}) + ${hp}`;
              pushHit(hdIdx, pratyayas[hpIdx], head, 'compound-head', 820, {
                upapada: tail,
                upapadaDeva: `${slp1ToDeva(head)} (+ ${slp1ToDeva(tail)})`,
                upapadaNote: `पूर्वपदम् in ${cfDeva}`,
                stemDeva: cfDeva,
                matchedFormDeva: matchedDeva,
              });
            }
            const baseScore = headUp ? 910 : (headKosha ? 870 : (headHits ? 860 : 680));
            for (const [dIdx, pIdx] of tailHits.slice(0, 4)) {
              const pId = pratyayas[pIdx];
              // Penalize avyaya णमुल् (-अम्) when the inflected word is a nominal compound stem + 2/1
              const scoreAdj = (pId === 'namul' && cf === inflected) ? -140 : 0;
              pushHit(dIdx, pId, tail, headUp ? 'compound-upasarga' : 'compound-tail', baseScore + scoreAdj, {
                prefix: headUp ? headUp.upSlp : '',
                prefixDeva: headUp ? headUp.upDeva : '',
                upapada: headUp ? headUp.pHead : head,
                upapadaDeva: headUp ? headUp.pHeadDeva : slp1ToDeva(head),
                upapadaNote: headUp ? headUp.sandhiNote : (headNote || `पूर्वपदम् ${slp1ToDeva(head)} + ${slp1ToDeva(tail)}`),
                sandhiNote: headUp ? headUp.sandhiNote : '',
                stemDeva: cfDeva,
                matchedFormDeva: matchedDeva,
              });
            }
          }
        }
      }
    }

    // 5. Prefix / partial match fallback when user types a short root or partial word (e.g. "nam" / "नम्")
    if (results.length < 10) {
      const prefixCand = candidates[0] || '';
      if (prefixCand.length >= 2) {
        let added = 0;
        for (const [formSlp, arr] of Object.entries(forms)) {
          if (formSlp.startsWith(prefixCand)) {
            for (const [dIdx, pIdx] of arr.slice(0, 2)) {
              pushHit(dIdx, pratyayas[pIdx], formSlp, 'prefix', 400 - Math.min(80, formSlp.length * 4));
              added++;
            }
            if (added >= 24) break;
          }
        }
      }
    }

    results.sort((a, b) => b.score - a.score);
    return results.slice(0, limit);
  }

  /**
   * General Sandhi-aware 2-part Kośa Samāsa splitter.
   * Reverses Direct join, Savarṇa-Dīrgha (6.1.101), Guṇa (6.1.87), and Vṛddhi (6.1.88)
   * across all 54k Kośa stems (e.g. लोकाभिराम → लोक + अभिराम, सूर्योदय → सूर्य + उदय, सर्वसम्पद् → सर्व + सम्पद्).
   */
  splitSamasaCompound(stemDeva) {
    if (!stemDeva || stemDeva.length < 4 || (!this.koshaFull && !this.shabdas)) return null;
    if (!this._samasaSplitCache) this._samasaSplitCache = new Map();
    if (this._samasaSplitCache.has(stemDeva)) return this._samasaSplitCache.get(stemDeva);

    const slp = devaToSlp1(stemDeva);
    if (slp.length < 5) { this._samasaSplitCache.set(stemDeva, null); return null; }

    // Exclude bare upasargas from acting as Samāsa Pūrvapada (e.g. अप + हर्तृ is उपसर्ग + कृदन्त, NOT a Samāsa!)
    const UPASARGA_SET = new Set(UPASARGAS.map(u => u[0]));

    let best = null;
    const consider = (headSlp, tailSlp, sandhiSutra, sandhiLabel) => {
      if (headSlp.length < 2 || tailSlp.length < 2) return;
      if (UPASARGA_SET.has(headSlp)) return;
      const headDeva = slp1ToDeva(headSlp);
      const tailDeva = slp1ToDeva(tailSlp);
      const headMeta = this.getKoshaEntry(headDeva);
      const tailMeta = this.getKoshaEntry(tailDeva);
      if (!headMeta || !tailMeta) return;
      if (headMeta.l === 'a' && headSlp.length <= 3) return; // avoid short indeclinables/particles as bogus compound heads
      // Avoid bogus 1-syllable head/tail splits when better multi-syllable splits exist
      const score =
        (headMeta.en ? 15 : 0) + (tailMeta.en ? 15 : 0) +
        (headMeta.src === 'sp' || headMeta.src === 'am' ? 12 : 0) +
        (tailMeta.src === 'sp' || tailMeta.src === 'am' ? 12 : 0) +
        Math.min(headSlp.length, tailSlp.length) * 5 +
        (tailSlp.length >= 4 ? 10 : 0) +
        (sandhiSutra ? 4 : 0);
      if (!best || score > best.score) {
        best = { headSlp, headDeva, headMeta, tailSlp, tailDeva, tailMeta, sandhiSutra, sandhiLabel, score };
      }
    };

    for (let i = 2; i <= slp.length - 2; i++) {
      const L = slp.slice(0, i);
      const R = slp.slice(i);
      // 1. Direct join (e.g. sarva + sampad, putra + lABa, rAtri + Bojana)
      consider(L, R, '', '');

      // 2. Ac-Sandhi junction at slp[i-1] (the vowel joining L[:-1] and R)
      const j = slp[i - 1];
      const L0 = slp.slice(0, i - 1);
      if (L0.length >= 2 && R.length >= 2) {
        if (j === 'A') {
          consider(L0 + 'a', 'a' + R, '६.१.१०१', 'सवर्णदीर्घः (अ + अ → आ)');
          consider(L0 + 'a', 'A' + R, '६.१.१०१', 'सवर्णदीर्घः (अ + आ → आ)');
          consider(L0 + 'A', 'a' + R, '६.१.१०१', 'सवर्णदीर्घः (आ + अ → आ)');
          consider(L0 + 'A', 'A' + R, '६.१.१०१', 'सवर्णदीर्घः (आ + आ → आ)');
        } else if (j === 'I') {
          consider(L0 + 'i', 'i' + R, '६.१.१०१', 'सवर्णदीर्घः (इ + इ → ई)');
          consider(L0 + 'i', 'I' + R, '६.१.१०१', 'सवर्णदीर्घः (इ + ई → ई)');
          consider(L0 + 'I', 'i' + R, '६.१.१०१', 'सवर्णदीर्घः (ई + इ → ई)');
          consider(L0 + 'I', 'I' + R, '६.१.१०१', 'सवर्णदीर्घः (ई + ई → ई)');
        } else if (j === 'U') {
          consider(L0 + 'u', 'u' + R, '६.१.१०१', 'सवर्णदीर्घः (उ + उ → ऊ)');
          consider(L0 + 'u', 'U' + R, '६.१.१०१', 'सवर्णदीर्घः (उ + ऊ → ऊ)');
        } else if (j === 'o') {
          consider(L0 + 'a', 'u' + R, '६.१.८७', 'आद्गुणः (अ + उ → ओ)');
          consider(L0 + 'a', 'U' + R, '६.१.८७', 'आद्गुणः (अ + ऊ → ओ)');
          consider(L0 + 'A', 'u' + R, '६.१.८७', 'आद्गुणः (आ + उ → ओ)');
        } else if (j === 'e') {
          consider(L0 + 'a', 'i' + R, '६.१.८७', 'आद्गुणः (अ + इ → ए)');
          consider(L0 + 'a', 'I' + R, '६.१.८७', 'आद्गुणः (अ + ई → ए)');
          consider(L0 + 'A', 'i' + R, '६.१.८७', 'आद्गुणः (आ + इ → ए)');
          consider(L0 + 'A', 'I' + R, '६.१.८७', 'आद्गुणः (आ + ई → ए)');
        } else if (j === 'E') {
          consider(L0 + 'a', 'e' + R, '६.१.८८', 'वृद्धिरेचि (अ + ए → ऐ)');
          consider(L0 + 'A', 'e' + R, '६.१.८८', 'वृद्धिरेचि (आ + ए → ऐ)');
        } else if (j === 'O') {
          consider(L0 + 'a', 'o' + R, '६.१.८८', 'वृद्धिरेचि (अ + ओ → औ)');
          consider(L0 + 'A', 'o' + R, '६.१.८८', 'वृद्धिरेचि (आ + ओ → औ)');
        }
      }
    }

    this._samasaSplitCache.set(stemDeva, best);
    return best;
  }

  /**
   * Parse full Aupadeśika Dhātu metadata + every इत्-marker (१.३.२–१.३.५, ६.१.६४–६५, १.३.१२, १.३.७२, ७.२.१०)
   * Shared across /vakya/ and /ashtadhyayi/ so users get consistent, high-confidence root verification.
   */
  parseDhatuUpadesha(d) {
    if (!d) return null;
    const GANA_NAMES = ['', 'भ्वादि', 'अदादि', 'जुहोत्यादि', 'दिवादि', 'स्वादि', 'तुदादि', 'रुधादि', 'तनादि', 'क्र्यादि', 'चुरादि'];
    const raw = String(d.a || '');
    const markers = [];
    let body = raw;

    if (body.startsWith('Yi')) {
      markers.push({ sa: 'ञि', sutra: '१.३.५', desc: 'आदि-इत् (क्त in present ३.२.१८७)' });
      body = body.slice(2);
    } else if (body.startsWith('wu')) {
      markers.push({ sa: 'टु', sutra: '१.३.५', desc: 'आदि-इत् (अथुच् ३.३.८९)' });
      body = body.slice(2);
    } else if (body.startsWith('qu')) {
      markers.push({ sa: 'डु', sutra: '१.३.५', desc: 'आदि-इत् (क्त्रि ३.३.८८)' });
      body = body.slice(2);
    }

    if (body.startsWith('R') && d.r && d.r.startsWith('न')) {
      markers.push({ sa: 'ण → न', sutra: '६.१.६५', desc: 'णो नः (initial ण becomes न)' });
    } else if (body.startsWith('z') && d.r && d.r.startsWith('स')) {
      markers.push({ sa: 'ष → स', sutra: '६.१.६४', desc: 'धात्वादेः षः सः (initial ष becomes स)' });
    }

    if (body.includes('\\')) {
      markers.push({ sa: 'अनुदात्त (\\)', sutra: '७.२.१० / १.३.१२', desc: 'एकाच् अनिट् / अनुदात्तेत्' });
    }
    if (body.includes('^')) {
      markers.push({ sa: 'स्वरित (^)', sutra: '१.३.७२', desc: 'स्वरितेत् → उभयपदी' });
    }

    const clean = body.replace(/[\\^]/g, '');
    const nasalM = clean.match(/([aAiIuUfFxXeEoO])~$/);
    if (nasalM) {
      const nv = nasalM[1];
      const nvDeva = slp1ToDeva(nv) + 'ँ';
      const nvNote = nv === 'i' ? 'नुम्-आगम (७.१.५८)'
        : nv === 'I' ? 'निष्ठा-अनिट् (७.२.१४)'
        : nv === 'u' ? 'क्त्वा-वेट् (७.२.५६)'
        : nv === 'U' ? 'वेट् (७.२.४४)'
        : nv === 'o' ? 'क्त त→न (८.२.४५)'
        : nv === 'a' ? (d.p === 'A' ? 'अनुदात्तेत् → आत्मनेपदी' : 'उपदेशेऽजनुनासिक इत्')
        : 'अजनुनासिक इत्';
      markers.push({ sa: nvDeva, sutra: '१.३.२', desc: nvNote });
    } else {
      const rootSlp = devaToSlp1(d.r || '');
      const lastCh = clean.slice(-1);
      if (lastCh && /[kKgGNcCjJYwWqQRtTdDnpPbBmyrlvSzsh]/.test(lastCh) && clean.length > rootSlp.length) {
        const halDeva = slp1ToDeva(lastCh) + '्';
        const halNote = lastCh === 'Y' ? 'ञित् → उभयपदी (१.३.७२)'
          : lastCh === 'N' ? 'ङित् → आत्मनेपदी (१.३.१२)'
          : lastCh === 'p' ? 'पित् (हलन्त्यम्)'
          : lastCh === 'R' ? 'णित् (हलन्त्यम्)'
          : lastCh === 'k' ? 'कित् (हलन्त्यम्)'
          : lastCh === 'r' ? 'रित् (इरिद् वा लुङि)'
          : 'हलन्त्यम् इत्';
        markers.push({ sa: halDeva, sutra: '१.३.३', desc: halNote });
      }
    }

    const ganaName = GANA_NAMES[d.g] || '';
    const padi = d.p === 'P' ? 'परस्मैपदी' : (d.p === 'A' ? 'आत्मनेपदी' : 'उभयपदी');
    const karmaka = d.k === 'D' ? 'द्विकर्मक' : (d.k === 'A' ? 'अकर्मक' : 'सकर्मक');
    const itStatus = d.it === 'S' ? 'सेट्' : (d.it === 'V' ? 'वेट्' : 'अनिट्');
    return {
      aupadeshika: d.ad || d.r,
      aupSlp1: d.a || '',
      root: d.r,
      code: d.c,
      gana: d.g,
      ganaName,
      ganaLabel: 'गण ' + d.g + (ganaName ? ' (' + ganaName + ')' : ''),
      padi,
      padiCode: d.p || 'P',
      karmaka,
      karmakaCode: d.k || 'S',
      itStatus,
      artha: d.ar || '',
      en: d.en || '',
      markers,
    };
  }

  /**
   * Break complex compound / derived stems (Samāsa & Vyutpatti — e.g. महाराज, देवालय, श्रीराम, सम्पद, आपद्)
   * Combines curated Pāṇinian Samāsānta rules (५.४.९१ टच्, ६.३.४६ आन्महतः, ६.१.१०१ सवर्णदीर्घ) + Kośa vyutpatti + pattern split.
   */
  analyzeSamasaAndVyutpatti(stemDeva) {
    if (!stemDeva) return null;
    const w = stemDeva.trim();
    const CURATED = {
      'महाराज': {
        isSamasa: true, type: 'कर्मधारय-समासः (Karmadhāraya)',
        vigraha: 'महान् च असौ राजा (great + king)',
        parts: [
          { sa: 'महत् → महा', role: 'पूर्वपद (विशेषण)', sutra: '६.३.४६', en: 'great (आन्महतः समानाधिकरणजातीययोः)' },
          { sa: 'राजन् → राज', role: 'उत्तरपद (संज्ञा)', sutra: '५.४.९१ + ६.४.१४४', en: 'king (राजाहःसखिभ्यष्टच् adds -अ, converting n-stem राजन् → a-stem राज!)' },
        ],
        samasantaRule: '५.४.९१ राजाहःसखिभ्यष्टच्: राजन् (n-stem → राज्ञा) becomes a-stem राज (→ महाराजेन) at compound end!',
        baseLinga: 'm', baseLingaNote: 'पुंल्लिङ्ग (inherits उत्तरपद राजन् — २.४.२६)',
      },
      'देवालय': {
        isSamasa: true, type: 'षष्ठी-तत्पुरुष-समासः (Genitive Compound)',
        vigraha: 'देवानाम् आलयः (abode of gods → temple)',
        parts: [
          { sa: 'देव', role: 'पूर्वपद (षष्ठी)', sutra: '३.१.१३४', en: 'god (दिव् + अच्)' },
          { sa: 'आलय', role: 'उत्तरपद (प्रधान)', sutra: '६.१.१०१', en: 'abode (आ + ली + अच्; देव + आलय → सवर्णदीर्घ)' },
        ],
        samasantaRule: '२.४.२६ परवल्लिङ्गं द्वन्द्वतत्पुरुषयोः — compound takes gender of final word आलय (पुं.).',
        baseLinga: 'm', baseLingaNote: 'पुंल्लिङ्ग (from उत्तरपद आलय)',
      },
      'विद्यालय': {
        isSamasa: true, type: 'षष्ठी-तत्पुरुष-समासः (Genitive Compound)',
        vigraha: 'विद्यायाः आलयः (abode of knowledge → school)',
        parts: [
          { sa: 'विद्या', role: 'पूर्वपद (स्त्री.)', sutra: '', en: 'knowledge (विद् + क्यप् + टाप्)' },
          { sa: 'आलय', role: 'उत्तरपद (पुं.)', sutra: '६.१.१०१', en: 'abode (विद्या + आलय → सवर्णदीर्घ)' },
        ],
        samasantaRule: '२.४.२६: Even though विद्या is स्त्री., the compound विद्यालय is पुं. (matches उत्तरपद आलय)!',
        baseLinga: 'm', baseLingaNote: 'पुंल्लिङ्ग (from उत्तरपद आलय, NOT विद्या!)',
      },
      'श्रीराम': {
        isSamasa: true, type: 'कर्मधारय / मध्यमपदलोपी समासः',
        vigraha: 'श्रिया युक्तः रामः (auspicious / glorious Rāma)',
        parts: [
          { sa: 'श्री', role: 'पूर्वपद (स्त्री.)', sutra: '', en: 'auspiciousness, glory, Lakṣmī' },
          { sa: 'राम', role: 'उत्तरपद (पुं.)', sutra: '', en: 'Rāma (रम् + घञ् — one who delights)' },
        ],
        samasantaRule: '२.४.२६: Inherits gender of उत्तरपद राम (पुं.).',
        baseLinga: 'm', baseLingaNote: 'पुंल्लिङ्ग (from उत्तरपद राम)',
      },
      'राजपुत्र': {
        isSamasa: true, type: 'षष्ठी-तत्पुरुष-समासः',
        vigraha: 'राज्ञः पुत्रः (son of the king → prince)',
        parts: [
          { sa: 'राजन् → राज', role: 'पूर्वपद', sutra: '८.२.७', en: 'king (नलोपः प्रातिपदिकान्तस्य drops final न्!)' },
          { sa: 'पुत्र', role: 'उत्तरपद', sutra: '', en: 'son' },
        ],
        samasantaRule: '८.२.७: Final न् of राजन् drops in पूर्वपद → राजपुत्रः.',
        baseLinga: 'm', baseLingaNote: 'पुंल्लिङ्ग (from उत्तरपद पुत्र)',
      },
      'सम्पद्': {
        isSamasa: false, type: 'उपसर्ग + धातु + क्विप् कृदन्त (Root Noun)',
        vigraha: 'सम् + पद् + क्विप् → सम्पद् (prosperity, wealth)',
        parts: [
          { sa: 'सम्', role: 'उपसर्ग', sutra: '१.४.५९', en: 'complete, together' },
          { sa: 'पद् (पदँ 04.0065)', role: 'धातु', sutra: '३.२.१७८', en: 'to attain, go (+ zero suffix क्विप् → feminine root noun)' },
        ],
        samasantaRule: 'क्विप् (३.२.१७८) root-nouns with उपसर्ग (सम्पद्, आपद्, विपद्, परिषद्) are नित्य-स्त्रीलिङ्ग (d-ending)!',
        baseLinga: 'f', baseLingaNote: 'नित्य-स्त्रीलिङ्ग (द्-कारान्त)',
      },
      'आपद्': {
        isSamasa: false, type: 'उपसर्ग + धातु + क्विप् कृदन्त (Root Noun)',
        vigraha: 'आ + पद् + क्विप् → आपद् (calamity, misfortune)',
        parts: [
          { sa: 'आङ् (आ)', role: 'उपसर्ग', sutra: '१.४.५९', en: 'towards, upon' },
          { sa: 'पद् (पदँ 04.0065)', role: 'धातु', sutra: '३.२.१७८', en: 'to fall / befall (+ zero suffix क्विप्)' },
        ],
        samasantaRule: 'क्विप् root-noun: नित्य-स्त्रीलिङ्ग (द्-कारान्त → षष्ठी बहु. आपदाम्).',
        baseLinga: 'f', baseLingaNote: 'नित्य-स्त्रीलिङ्ग (द्-कारान्त)',
      },
      'अध्यापक': {
        isSamasa: false, type: 'उपसर्ग + णिजन्त-धातु + ण्वुल् कृदन्त',
        vigraha: 'अधि + इङ् + णिच् + ण्वुल् → अध्यापक (teacher)',
        parts: [
          { sa: 'अधि', role: 'उपसर्ग', sutra: '', en: 'over, upon (अध्ययन)' },
          { sa: 'इङ् + णिच् (आप्)', role: 'आतिदेशिक धातु', sutra: '६.१.४८', en: 'cause to study → अध्यापि' },
          { sa: 'ण्वुल् (-अक)', role: 'कृत्-प्रत्यय', sutra: '३.१.१३३ + ७.१.१', en: 'agent/doer ("one who causes to study")' },
        ],
        samasantaRule: 'ण्वुल् agent noun (त्रिलिङ्ग: अध्यापकः / अध्यापिका / अध्यापकम्).',
        baseLinga: 't', baseLingaNote: 'त्रिलिङ्ग (पुं. अध्यापकः / स्त्री. अध्यापिका)',
      },
      'पुत्रलाभ': {
        isSamasa: true, type: 'षष्ठी-तत्पुरुष-समासः (Genitive Compound)',
        vigraha: 'पुत्रस्य लाभः (obtaining / attainment of a son)',
        parts: [
          { sa: 'पुत्र', role: 'पूर्वपद (षष्ठी)', sutra: '', en: 'son' },
          { sa: 'लाभ', role: 'उत्तरपद (भाव-कृदन्त)', sutra: '३.३.१८', en: 'attainment (लभ् + घञ् → नित्य-पुंल्लिङ्ग भाव noun)' },
        ],
        samasantaRule: '२.४.२६: Inherits पुंल्लिङ्ग from लाभ (घञ्). Used in चतुर्थी (पुत्रलाभाय) as Purpose-Dative (२.३.१५ तुमर्थाच्च भाववचनात् = पुत्रं लब्धुम्)!',
        baseLinga: 'm', baseLingaNote: 'पुंल्लिङ्ग (from उत्तरपद लाभ)',
      },
      'इष्टि': {
        isSamasa: false, type: 'धातु + क्तिन् भाव-कृदन्त (३.३.९४)',
        vigraha: 'यज् (यजँ 01.1157) + क्तिन् → इष्टि (Vedic sacrifice / offering)',
        parts: [
          { sa: 'यज् → इज्', role: 'धातु (सम्प्रसारण)', sutra: '६.१.१५', en: 'to sacrifice / worship (वचिस्वपियजादीनां किति: य → इ!)' },
          { sa: 'क्तिन् (-ति → टि)', role: 'कृत्-प्रत्यय', sutra: '३.३.९४ + ८.४.४१', en: 'नित्य-स्त्रीलिङ्ग action noun (ज्→ष् + त्→ट् → इष्टि)' },
        ],
        samasantaRule: '३.३.९४ स्त्रियां क्तिन्: ALL क्तिन् nouns (इष्टि, भक्ति, शक्ति, मुक्ति, सृष्टि) are ALWAYS स्त्रीलिङ्ग (Fem.)!',
        baseLinga: 'f', baseLingaNote: 'नित्य-स्त्रीलिङ्ग (क्तिन् — ३.३.९४)',
      },
      'दशरथ': {
        isSamasa: true, type: 'बहुव्रीहि-समासः (Possessive Compound)',
        vigraha: 'दश रथाः यस्य सः (he whose chariot runs in all 10 directions)',
        parts: [
          { sa: 'दशन् → दश', role: 'पूर्वपद (संख्या)', sutra: '८.२.७', en: 'ten (final न् drops)' },
          { sa: 'रथ', role: 'उत्तरपद', sutra: '', en: 'chariot' },
        ],
        samasantaRule: 'बहुव्रीहि takes the gender of the person described (King Daśaratha → पुंल्लिङ्ग).',
        baseLinga: 'm', baseLingaNote: 'पुंल्लिङ्ग (व्यक्तिवाचक संज्ञा)',
      },
    };
    if (CURATED[w]) {
      const meta = this.getKoshaEntry(w);
      return { ...CURATED[w], vyut: meta?.vyut || '', koshaEn: meta?.en || this.getWordEnglish(w) || '' };
    }

    const meta = this.getKoshaEntry(w);
    // Algorithmic Samāsa rules for common productive patterns (महा-*, *-राज, *-आलय, *-पुत्र, *-पति, *-शास्त्र, *-कार, *-गृह)
    const parts = [];
    let type = '';
    let vigraha = '';
    let samasantaRule = '';
    if (w.startsWith('महा') && w.length >= 4) {
      const tail = w.slice(3);
      const isRaja = tail === 'राज';
      type = 'कर्मधारय-समासः (महा-पूर्वपद)';
      vigraha = `महान् / महती + ${isRaja ? 'राजन्' : tail}`;
      parts.push({ sa: 'महत् → महा', role: 'पूर्वपद', sutra: '६.३.४६', en: 'great (आन्महतः)' });
      parts.push({ sa: isRaja ? 'राजन् → राज' : tail, role: 'उत्तरपद', sutra: isRaja ? '५.४.९१' : '२.४.२६', en: this.getWordEnglish(isRaja ? 'राजन्' : tail) || tail });
      samasantaRule = isRaja ? '५.४.९१ टच् turns राजन् → a-stem राज.' : '२.४.२६: Inherits उत्तरपद gender.';
    } else if (w.endsWith('आलय') && w.length >= 5) {
      const head = w.slice(0, -3);
      type = 'षष्ठी-तत्पुरुष-समासः';
      vigraha = `${head} + आलयः (abode of …)`;
      parts.push({ sa: head, role: 'पूर्वपद', sutra: '', en: this.getWordEnglish(head) || head });
      parts.push({ sa: 'आलय', role: 'उत्तरपद (पुं.)', sutra: '६.१.१०१', en: 'abode, house' });
      samasantaRule = '२.४.२६: Compound is पुंल्लिङ्ग (matches आलय).';
    } else if (w.endsWith('राज') && w.length >= 4) {
      const head = w.slice(0, -3);
      type = 'तत्पुरुष-समासः (-राज समासान्त)';
      vigraha = `${head} + राजन्`;
      parts.push({ sa: head, role: 'पूर्वपद', sutra: '', en: this.getWordEnglish(head) || head });
      parts.push({ sa: 'राजन् → राज', role: 'उत्तरपद', sutra: '५.४.९१', en: 'king (टच् suffix → a-stem)' });
      samasantaRule = '५.४.९१ राजाहःसखिभ्यष्टच् converts n-stem राजन् → a-stem राज.';
    } else if (w.endsWith('पुत्र') && w.length >= 5) {
      const head = w.slice(0, -4);
      type = 'षष्ठी-तत्पुरुष-समासः';
      vigraha = `${head} + पुत्रः`;
      parts.push({ sa: head, role: 'पूर्वपद', sutra: '', en: this.getWordEnglish(head) || head });
      parts.push({ sa: 'पुत्र', role: 'उत्तरपद (पुं.)', sutra: '२.४.२६', en: 'son' });
      samasantaRule = '२.४.२६: Inherits पुंल्लिङ्ग from पुत्र.';
    } else if (!meta && w.length >= 5 && (this.koshaFull || this.shabdas)) {
      // General Sandhi-aware 2-part Kośa Samāsa splitter (लोक + अभिराम → लोकाभिराम, सूर्य + उदय → सूर्योदय, रात्रि + भोजन → रात्रिभोजन)
      const bestSplit = this.splitSamasaCompound(w);
      if (bestSplit) {
        const { headDeva: head, tailDeva: tail, headMeta: hEntry, tailMeta: tEntry, sandhiSutra, sandhiLabel } = bestSplit;
        const tLg = (tEntry.l === 't' && (tEntry.vyut || '').includes('ल्युट्')) ? 'n' : (tEntry.l || '');
        const tLgDeva = tLg === 'm' ? 'पुं.' : tLg === 'f' ? 'स्त्री.' : tLg === 'n' ? 'नपुं.' : '';
        type = 'तत्पुरुष / कर्मधारय-समासः (Sandhi + Kośa Split)';
        vigraha = `${head} + ${tail}${sandhiLabel ? ` (${sandhiLabel})` : ''}`;
        parts.push({ sa: head, role: 'पूर्वपद', sutra: '', en: hEntry.en || this.getWordEnglish(head) || head });
        parts.push({ sa: tail, role: `उत्तरपद${tLgDeva ? ' (' + tLgDeva + ')' : ''}`, sutra: sandhiSutra || '२.४.२६', en: tEntry.en || this.getWordEnglish(tail) || tail });
        samasantaRule = (sandhiSutra ? `${sandhiSutra} ${sandhiLabel} • ` : '') + `२.४.२६ परवल्लिङ्गं द्वन्द्वतत्पुरुषयोः: Inherits ${tLgDeva || 'उत्तरपद'} gender from ${tail}.`;
        return {
          isSamasa: true, type, vigraha, parts, samasantaRule,
          baseLinga: tLg,
          baseLingaNote: tLgDeva ? `${tLgDeva} (from उत्तरपद ${tail} — २.४.२६)` : '',
          vyut: '',
          koshaEn: `${(hEntry.en || head).split(/[;,]/)[0].trim()} + ${(tEntry.en || tail).split(/[;,]/)[0].trim()}`,
        };
      }
    }

    if (parts.length || (meta && meta.vyut)) {
      const lgCode = meta?.l || '';
      const lgNote = lgCode === 'm' ? 'पुंल्लिङ्ग (Kośa)' : lgCode === 'f' ? 'स्त्रीलिङ्ग (Kośa)' : lgCode === 'n' ? 'नपुंसकलिङ्ग (Kośa)' : lgCode === 't' ? 'त्रिलिङ्ग / विशेषण (All 3 genders)' : '';
      return {
        isSamasa: parts.length > 0,
        type: type || 'कोश-व्युत्पत्तिः (Lexical Derivation)',
        vigraha,
        parts,
        samasantaRule,
        vyut: meta?.vyut || '',
        koshaEn: meta?.en || this.getWordEnglish(w) || '',
        baseLinga: lgCode,
        baseLingaNote: lgNote,
      };
    }
    return null;
  }

  /**
   * Find ALL competing Dhātu roots in the 2,229-root Dhātupāṭha that genuinely produce the same surface form
   * (either Tiṅanta or Kṛdanta), so users can verify with 100% confidence they aren't viewing a homonym root.
   */
  findCompetingRootsForForm(surfaceDeva, { kind = 'any', pratyayaId = '', prefix = '', selectedCode = '', limit = 8 } = {}) {
    if (!surfaceDeva || !this.dhatus) return [];
    const norm = surfaceDeva.trim().replace(/[।॥,.;!?]+$/g, '').replace(/ं$/, 'म्');
    const seen = new Set();
    const out = [];
    const pushRoot = (d, extra) => {
      if (!d) return;
      const key = `${d.c}|${extra.pratyayaId || extra.lakara || ''}|${extra.prefix || ''}`;
      if (seen.has(key)) return;
      seen.add(key);
      out.push({ dhatu: d, upadesha: this.parseDhatuUpadesha(d), isSelected: d.c === selectedCode, ...extra });
    };

    if (kind === 'tinanta' || kind === 'any') {
      const tinHits = this.lookupTinanta(norm);
      for (const h of tinHits) {
        pushRoot(h.dhatu, { kind: 'tinanta', lakara: h.lakara, prayoga: h.prayoga, purusha: h.purusha, vacana: h.vacana, prefix: h.prefix || '' });
      }
      if (out.length < 3 && typeof this.reverseTraceTinantaLive === 'function') {
        for (const h of this.reverseTraceTinantaLive(norm)) {
          pushRoot(h.dhatu, { kind: 'tinanta', lakara: h.lakara, prayoga: h.prayoga, purusha: h.purusha, vacana: h.vacana, prefix: h.prefix || '' });
        }
      }
    }

    if ((kind === 'krdanta' || kind === 'any') && this.reverse) {
      const kHits = this.reverseTraceKrdanta(norm, { limit: 20 });
      for (const h of kHits) {
        if (h.matchType === 'prefix' || h.matchType === 'compound-tail' || h.matchType === 'compound-head') continue;
        if (pratyayaId && h.pratyayaId !== pratyayaId) continue;
        if (prefix && h.prefix && h.prefix !== prefix) continue;
        pushRoot(h.dhatu, { kind: 'krdanta', pratyayaId: h.pratyayaId, pratyayaDeva: h.pratyayaDeva, prefix: h.prefix || '', formDeva: h.formDeva });
      }
    }

    out.sort((a, b) => (b.isSelected ? 1 : 0) - (a.isSelected ? 1 : 0) || (b.dhatu.cm || 0) - (a.dhatu.cm || 0));
    return out.slice(0, limit);
  }

  /**
   * Forward Paninian Ac-Sandhi & Samāsa junction (6.1.101, 6.1.87, 6.1.88, 6.1.77, 8.2.7)
   * e.g. लोक + अभिराम → लोकाभिराम (6.1.101), सूर्य + उदय → सूर्योदय (6.1.87), राजन् + पुत्र → राजपुत्र (8.2.7)
   */
  joinCompoundWithSandhi(headDeva, tailDeva) {
    const hRaw = (headDeva || '').trim();
    const tRaw = (tailDeva || '').trim();
    if (!hRaw) return { joinedSlp: devaToSlp1(tRaw), joinedDeva: tRaw, sutra: '', ruleLabel: '' };
    if (!tRaw) return { joinedSlp: devaToSlp1(hRaw), joinedDeva: hRaw, sutra: '', ruleLabel: '' };
    let h = isDevanagari(hRaw) ? devaToSlp1(hRaw) : hRaw;
    const t = isDevanagari(tRaw) ? devaToSlp1(tRaw) : tRaw;
    let sutra = '';
    let ruleLabel = '';
    let joinedSlp = '';

    // 8.2.7 नलोपः प्रातिपदिकान्तस्य (राजन् + पुत्र → राजपुत्र, आत्मन् + ज्ञान → आत्मज्ञान)
    if (h.endsWith('an') && h.length >= 4 && !/^[aAiIuUfFxXeEoO]/.test(t)) {
      h = h.slice(0, -1);
      sutra = '८.२.७';
      ruleLabel = 'नलोपः प्रातिपदिकान्तस्य (अन् → अ)';
    }

    const hLast = h[h.length - 1];
    const hPre = h.slice(0, -1);
    const t0 = t[0];
    const tRest = t.slice(1);
    const isVowel = (ch) => /^[aAiIuUfFxXeEoO]$/.test(ch || '');

    if ((hLast === 'a' || hLast === 'A') && (t0 === 'a' || t0 === 'A')) {
      joinedSlp = hPre + 'A' + tRest;
      sutra = '६.१.१०१';
      ruleLabel = `अकः सवर्णे दीर्घः (${slp1ToDeva(hLast)} + ${slp1ToDeva(t0)} → आ)`;
    } else if ((hLast === 'i' || hLast === 'I') && (t0 === 'i' || t0 === 'I')) {
      joinedSlp = hPre + 'I' + tRest;
      sutra = '६.१.१०१';
      ruleLabel = `अकः सवर्णे दीर्घः (${slp1ToDeva(hLast)} + ${slp1ToDeva(t0)} → ई)`;
    } else if ((hLast === 'u' || hLast === 'U') && (t0 === 'u' || t0 === 'U')) {
      joinedSlp = hPre + 'U' + tRest;
      sutra = '६.१.१०१';
      ruleLabel = `अकः सवर्णे दीर्घः (${slp1ToDeva(hLast)} + ${slp1ToDeva(t0)} → ऊ)`;
    } else if ((hLast === 'a' || hLast === 'A') && (t0 === 'i' || t0 === 'I')) {
      joinedSlp = hPre + 'e' + tRest;
      sutra = '६.१.८७';
      ruleLabel = `आद्गुणः (${slp1ToDeva(hLast)} + ${slp1ToDeva(t0)} → ए)`;
    } else if ((hLast === 'a' || hLast === 'A') && (t0 === 'u' || t0 === 'U')) {
      joinedSlp = hPre + 'o' + tRest;
      sutra = '६.१.८७';
      ruleLabel = `आद्गुणः (${slp1ToDeva(hLast)} + ${slp1ToDeva(t0)} → ओ)`;
    } else if ((hLast === 'a' || hLast === 'A') && (t0 === 'f' || t0 === 'F')) {
      joinedSlp = hPre + 'ar' + tRest;
      sutra = '६.१.८७ + १.१.५१';
      ruleLabel = `आद्गुणः + उरण् रपरः (${slp1ToDeva(hLast)} + ऋ → अर्)`;
    } else if ((hLast === 'a' || hLast === 'A') && (t0 === 'e' || t0 === 'E')) {
      joinedSlp = hPre + 'E' + tRest;
      sutra = '६.१.८८';
      ruleLabel = `वृद्धिरेचि (${slp1ToDeva(hLast)} + ${slp1ToDeva(t0)} → ऐ)`;
    } else if ((hLast === 'a' || hLast === 'A') && (t0 === 'o' || t0 === 'O')) {
      joinedSlp = hPre + 'O' + tRest;
      sutra = '६.१.८८';
      ruleLabel = `वृद्धिरेचि (${slp1ToDeva(hLast)} + ${slp1ToDeva(t0)} → औ)`;
    } else if ((hLast === 'i' || hLast === 'I') && isVowel(t0)) {
      joinedSlp = hPre + 'y' + t;
      sutra = '६.१.७७';
      ruleLabel = `इको यणचि (${slp1ToDeva(hLast)} + ${slp1ToDeva(t0)} → य्)`;
    } else if ((hLast === 'u' || hLast === 'U') && isVowel(t0)) {
      joinedSlp = hPre + 'v' + t;
      sutra = '६.१.७७';
      ruleLabel = `इको यणचि (${slp1ToDeva(hLast)} + ${slp1ToDeva(t0)} → व्)`;
    } else if ((hLast === 'f' || hLast === 'F') && isVowel(t0)) {
      joinedSlp = hPre + 'r' + t;
      sutra = '६.१.७७';
      ruleLabel = `इको यणचि (ऋ + ${slp1ToDeva(t0)} → र्)`;
    } else {
      joinedSlp = h + t;
    }

    return { joinedSlp, joinedDeva: slp1ToDeva(joinedSlp), sutra, ruleLabel };
  }

  /**
   * Determine the canonical Paninian Liṅga policy for a derived Kṛdanta or Prātipadika stem:
   *  - Fixed Liṅga (नित्य-पुं./स्त्री./नपुं.) vs Triliṅga (त्रिलिङ्ग / विशेष्यनिघ्न) vs Avyaya
   *  - Fixes known Apte Kośa quirks (e.g. सम्पद्/विपद् are नित्य-स्त्री. by 3.3.94 Vārttika, अभिराम is त्रिलिङ्ग).
   */
  _inferCanonicalLingaPolicy(stemDeva, { krtId = '', isAvyaya = false, vidyutLingas = [] } = {}) {
    const LG_NAME = { m: 'पुंल्लिङ्ग (m.)', f: 'स्त्रीलिङ्ग (f.)', n: 'नपुंसकलिङ्ग (n.)' };
    if (isAvyaya) {
      return { baseType: 'avyaya', canonicalLingas: [], defaultLinga: '', sutra: '१.१.३९–४०', label: 'अव्ययम् (No Liṅga)', note: 'Indeclinable — takes no Liṅga or Vibhakti.' };
    }

    const NITYA_STRI_KVIP = new Set(['सम्पद्', 'संपद्', 'आपद्', 'विपद्', 'संसद्', 'परिषद्', 'उपनिषद्', 'दिश्', 'वाच्', 'भू', 'श्री', 'धी', 'ह्री', 'भी']);
    const TRILINGA_ADJ = new Set(['अभिराम', 'सुन्दर', 'मधुर', 'उदार', 'प्रसन्न', 'विशाल', 'महत्', 'सर्व', 'भगवत्', 'श्रीमत्', 'बुद्धिमत्', 'बलवत्', 'धनवत्']);

    if (NITYA_STRI_KVIP.has(stemDeva)) {
      return {
        baseType: 'fixed', canonicalLingas: ['f'], defaultLinga: 'f',
        sutra: '३.३.९४ वा. सम्पदादिभ्यः क्विप्',
        label: 'नित्य-स्त्रीलिङ्ग (Fixed f.)',
        note: 'Fixed Feminine as noun (सम्पद्/आपद्/विपद्); converts to m./f./n. only as Bahuvrīhi ("one possessing …").',
      };
    }
    if (TRILINGA_ADJ.has(stemDeva)) {
      return {
        baseType: 'trilinga', canonicalLingas: ['m', 'f', 'n'], defaultLinga: 'm',
        sutra: 'विशेष्यनिघ्न (त्रिलिङ्ग)',
        label: 'त्रिलिङ्ग (Adapts to host noun: m/f/n)',
        note: 'Adjective — adapts naturally to पुं./स्त्री./नपुं. of the noun it qualifies.',
      };
    }

    if (krtId === 'ktin') {
      return { baseType: 'fixed', canonicalLingas: ['f'], defaultLinga: 'f', sutra: '३.३.९४ स्त्रियां क्तिन्', label: 'नित्य-स्त्रीलिङ्ग (Fixed f.)', note: 'क्तिन् action nouns are strictly Feminine.' };
    }
    if (krtId === 'lyut') {
      return { baseType: 'fixed', canonicalLingas: ['n'], defaultLinga: 'n', sutra: '३.३.११५ ल्युट् च', label: 'नित्य-नपुंसकलिङ्ग (Fixed n.)', note: 'ल्युट् action nouns (भाव/करण) are canonically Neuter.' };
    }
    if (krtId === 'ghan' || krtId === 'ap' || krtId === 'a_san') {
      const kMeta = this.getKoshaEntry(stemDeva);
      if (kMeta && kMeta.l === 't') {
        return { baseType: 'trilinga', canonicalLingas: ['m', 'f', 'n'], defaultLinga: 'm', sutra: 'विशेष्यनिघ्न (त्रिलिङ्ग)', label: 'त्रिलिङ्ग (Adjective: m/f/n)', note: 'Used adjectivally across all 3 genders.' };
      }
      return { baseType: 'fixed', canonicalLingas: ['m'], defaultLinga: 'm', sutra: '३.३.१८ भावे (घञ्)', label: 'नित्य-पुंल्लिङ्ग (Fixed m.)', note: 'घञ्/अप् Bhāva nouns are canonically Masculine (unless used in Bahuvrīhi).' };
    }
    const TRILINGA_KRTS = new Set(['trch', 'nvul', 'shatr', 'shanach', 'kta', 'ktavatu', 'tavyat', 'aniyar', 'yat', 'nyat', 'kyap', 'nini', 'kvasu']);
    if (TRILINGA_KRTS.has(krtId)) {
      return { baseType: 'trilinga', canonicalLingas: ['m', 'f', 'n'], defaultLinga: 'm', sutra: 'विशेष्यनिघ्न (त्रिलिङ्ग)', label: 'त्रिलिङ्ग (Adapts to host noun: m/f/n)', note: 'Participial / agentive Kṛdanta — takes all 3 genders (with Strī-pratyaya in f.).' };
    }

    const meta = this.getKoshaEntry(stemDeva);
    if (meta && (meta.vyut || '').includes('ल्युट्') && (meta.l === 'n' || meta.l === 't')) {
      return { baseType: 'fixed', canonicalLingas: ['n'], defaultLinga: 'n', sutra: '३.३.११५ ल्युट् च', label: 'नित्य-नपुंसकलिङ्ग (Fixed n.)', note: 'ल्युट् action nouns (भाव/करण) are canonically Neuter.' };
    }
    if (meta && (meta.l === 'm' || meta.l === 'f' || meta.l === 'n')) {
      return {
        baseType: 'fixed', canonicalLingas: [meta.l], defaultLinga: meta.l,
        sutra: 'कोश-नियतलिङ्ग (लिङ्गानुशासनम्)',
        label: `नियत-${LG_NAME[meta.l]} (Fixed ${meta.l}.)`,
        note: `Fixed ${LG_NAME[meta.l]} in Kośa; other genders apply only via Strī-pratyaya or Bahuvrīhi conversion.`,
      };
    }
    if (meta && meta.l === 't') {
      return { baseType: 'trilinga', canonicalLingas: ['m', 'f', 'n'], defaultLinga: 'm', sutra: 'विशेष्यनिघ्न (त्रिलिङ्ग)', label: 'त्रिलिङ्ग (Adjective: m/f/n)', note: 'Adjective — adapts naturally to पुं./स्त्री./नपुं.' };
    }
    if (vidyutLingas && vidyutLingas.length === 1) {
      const lg = vidyutLingas[0];
      return { baseType: 'fixed', canonicalLingas: [lg], defaultLinga: lg, sutra: 'विद्युत् नियतलिङ्ग', label: `नियत-${LG_NAME[lg]} (Fixed ${lg}.)`, note: `Vidyut restricts this stem to ${LG_NAME[lg]}.` };
    }
    return { baseType: 'trilinga', canonicalLingas: ['m', 'f', 'n'], defaultLinga: 'm', sutra: 'त्रिलिङ्ग / सामान्य', label: 'त्रिलिङ्ग (m/f/n)', note: 'Declinable across genders.' };
  }

  /**
   * Analyze whether viewing `preStemDeva` in `targetLinga` involves a Liṅga conversion and/or
   * a Paninian Strī-pratyaya stem form change (4.1.4 टाप्, 4.1.5 ङीप्, 4.1.6 उगितश्च) or Bahuvrīhi shift!
   */
  _analyzeLingaConversion(preStemDeva, basePolicy, targetLinga, targetGrid) {
    const LG_SA = { m: 'पुंल्लिङ्ग (m.)', f: 'स्त्रीलिङ्ग (f.)', n: 'नपुंसकलिङ्ग (n.)' };
    const slp = devaToSlp1(preStemDeva || '');
    const f11Slp = targetGrid?.[0]?.[0]?.[0]?.slp1 || '';
    const f11Deva = targetGrid?.[0]?.[0]?.[0]?.deva || preStemDeva;
    const isNatural = basePolicy.baseType === 'trilinga' || basePolicy.canonicalLingas.includes(targetLinga);

    let striSutra = '';
    let striPratyaya = '';
    let formChanged = false;
    let convertedStemDeva = preStemDeva;

    if (targetLinga === 'f' && f11Slp) {
      if (slp.endsWith('a') && f11Slp === slp.slice(0, -1) + 'A') {
        striSutra = '४.१.४ अजाद्यतष्टाप्';
        striPratyaya = 'टाप् (-अ → -आ)';
        formChanged = true;
        convertedStemDeva = f11Deva;
      } else if (slp.endsWith('f') && f11Slp.endsWith('rI')) {
        striSutra = '४.१.५ ऋन्नेभ्यो ङीप्';
        striPratyaya = 'ङीप् (-ऋ → -री)';
        formChanged = true;
        convertedStemDeva = f11Deva;
      } else if (slp.endsWith('in') && f11Slp.endsWith('inI')) {
        striSutra = '४.१.५ ऋन्नेभ्यो ङीप्';
        striPratyaya = 'ङीप् (-इन् → -इनी)';
        formChanged = true;
        convertedStemDeva = f11Deva;
      } else if ((slp.endsWith('at') || slp.endsWith('vas') || slp.endsWith('yas')) && f11Slp.endsWith('I')) {
        striSutra = '४.१.६ उगितश्च';
        striPratyaya = 'ङीप् (उगित् → -ई)';
        formChanged = true;
        convertedStemDeva = f11Deva;
      }
    }

    const isForcedShift = !isNatural; // e.g. Fixed स्त्री. सम्पद् viewed as पुं./नपुं. (Bahuvrīhi!)
    const showConversionStage = formChanged || isForcedShift;
    return {
      isNatural,
      isForcedShift,
      formChanged,
      showConversionStage,
      striSutra,
      striPratyaya,
      convertedStemDeva,
      fromLingaLabel: basePolicy.label,
      toLingaLabel: LG_SA[targetLinga] || targetLinga,
      summary: formChanged
        ? (isForcedShift
            ? `Forced Liṅga Shift + Form Change: ${basePolicy.label} → ${LG_SA[targetLinga]} via ${striPratyaya} (${striSutra})`
            : `Strī-Pratyaya Form Change: ${preStemDeva} + ${striPratyaya} ⇒ ${convertedStemDeva} (${striSutra})`)
        : (isForcedShift
            ? `Optional Bahuvrīhi / Liṅga Conversion (no stem change): Base is ${basePolicy.label}; viewing in ${LG_SA[targetLinga]} applies only in Bahuvrīhi ("one having …").`
            : (basePolicy.baseType === 'fixed'
                ? `Preserves canonical ${basePolicy.label} (matches base word's fixed gender).`
                : `Natural Triliṅga adaptation to ${LG_SA[targetLinga]} (agrees with host noun).`)),
    };
  }

  /**
   * Live interactive Paninian pipeline evaluator (like Pada Builder, for ANY searched word trace!).
   * Evaluates: Dhātu / Prātipadika → + Upasarga(s) → + Sanādi → + Kṛt / Taddhita → + Samāsa Head (with Sandhi)
   *            → Pre-Sup/Pre-Tiṅ Stem → Full 8x3 Subanta or 3x3 Tiṅanta Table with step-by-step meaning transformations!
   */
  recomputeWordTrace(cfg = {}) {
    const mode = cfg.mode || 'krdanta'; // 'krdanta' | 'tinanta' | 'subanta'
    const searchedDeva = (cfg.searchedDeva || '').trim();
    const searchedNorm = searchedDeva.endsWith('ं') ? (searchedDeva.slice(0, -1) + 'म्') : searchedDeva;
    const headDeva = (cfg.headDeva || '').trim();
    const prefixes = (Array.isArray(cfg.prefixes) ? cfg.prefixes : String(cfg.prefixes || '').split(','))
      .map(s => s.trim()).filter(Boolean);
    const sanadiChain = (Array.isArray(cfg.sanadiChain) ? cfg.sanadiChain : []).filter(Boolean);
    const dhatu = cfg.dhatu || (cfg.dhatuCode ? this.getDhatuByCode(cfg.dhatuCode) : null);
    const krtId = cfg.krtId || 'ghan';
    let linga = cfg.linga || 'm';
    const lakara = cfg.lakara || 'Lat';
    const prayoga = cfg.prayoga || 'Kartari';

    const cleanGloss = (s) => {
      let t = (s || '').replace(/^\{\d+\}\s*/g, '').split(/[;,]/)[0].trim();
      if (/^(see under|see |cf\.|enc\.|an affix)/i.test(t)) return '';
      return t;
    };
    const upObjs = prefixes.map(p => UPASARGA_LIST.find(u => u.slp1 === p || u.deva === p) || { slp1: p, deva: slp1ToDeva(p), en: 'verbal prefix' });
    const stages = [];
    let curMeaning = '';
    let preInflectionStemDeva = '';
    let krdantaForms = [];
    let krdantaSteps = [];
    let isAvyaya = false;
    let allowedLingas = ['m', 'f', 'n'];
    let grid = null;
    let allLingaMatches = [];
    let matchedCells = [];
    let errorMsg = '';

    if ((mode === 'krdanta' || mode === 'tinanta') && dhatu) {
      // Stage 1: Aupadeśika Dhātu (1.3.1)
      const dEn = cleanGloss(dhatu.en) || dhatu.ar || 'verbal action';
      const upaInfo = this.parseDhatuUpadesha(dhatu);
      const itSummary = (upaInfo?.markers || []).map(m => `${m.sa} (${m.sutra})`).join(', ');
      curMeaning = dEn;
      stages.push({
        stageNum: stages.length + 1,
        kind: 'dhatu',
        badge: 'धातुः (Verbal Root)',
        sutra: '१.३.१ भूवादयो धातवः',
        inputDeva: '',
        operatorDeva: `${dhatu.r} (${dhatu.ad})`,
        outputDeva: dhatu.r,
        meta: `${dhatu.c} • ${upaInfo?.ganaName || ''} • ${dhatu.p === 'A' ? 'आत्मनेपदी' : (dhatu.p === 'U' ? 'उभयपदी' : 'परस्मैपदी')}${itSummary ? ' • इत्: ' + itSummary : ''}`,
        lingaTag: 'No Liṅga (Dhātu)',
        lingaTone: 'neutral',
        meaningBefore: '',
        meaningAfter: `"${dEn}"` + (dhatu.ar ? ` (${dhatu.ar})` : ''),
      });

      // Stage 2: Upasarga(s) (1.4.59)
      if (upObjs.length) {
        const upDevaChain = upObjs.map(u => u.deva).join(' + ');
        const upEnChain = upObjs.map(u => cleanGloss(u.en)).filter(Boolean).join(' + ');
        const prevM = curMeaning;
        const verbCore = prevM.replace(/^to\s+/i, '');
        curMeaning = upEnChain ? `to ${verbCore} (${upEnChain})` : prevM;
        stages.push({
          stageNum: stages.length + 1,
          kind: 'upasarga',
          badge: upObjs.length > 1 ? `उपसर्गाः (${upObjs.length} Prefixes)` : 'उपसर्गः (Prefix)',
          sutra: '१.४.५९ उपसर्गाः क्रियायोगे',
          inputDeva: dhatu.r,
          operatorDeva: upDevaChain,
          outputDeva: `${upDevaChain} + ${dhatu.r}`,
          meta: upObjs.map(u => `${u.deva} = ${cleanGloss(u.en)}`).join(' • '),
          lingaTag: 'Unchanged (No Liṅga)',
          lingaTone: 'neutral',
          meaningBefore: `"${prevM}"`,
          meaningAfter: `"${curMeaning}"`,
        });
      }

      // Stage 2b: Sanādi (3.1.32) if present
      if (sanadiChain.length) {
        const dStages = this.deriveDhatuChainStages(dhatu, sanadiChain, prefixes);
        const lastD = dStages[dStages.length - 1];
        const sanNames = sanadiChain.map(sid => SANADI_ATOMS.find(a => a.id === sid)?.sa || sid).join(' + ');
        const prevM = curMeaning;
        let act = prevM.replace(/^to\s+/i, '');
        for (const sid of sanadiChain) {
          const atom = SANADI_ATOMS.find(a => a.id === sid);
          if (atom?.wrap) act = atom.wrap(act);
        }
        curMeaning = `to ${act}`;
        stages.push({
          stageNum: stages.length + 1,
          kind: 'sanadi',
          badge: 'सनादि (Derived Dhātu)',
          sutra: '३.१.३२ सनाद्यन्ता धातवः',
          inputDeva: stages[stages.length - 1].outputDeva,
          operatorDeva: sanNames,
          outputDeva: lastD?.stemDeva || `${dhatu.r} + ${sanNames}`,
          meta: sanadiChain.map(sid => { const a = SANADI_ATOMS.find(x => x.id === sid); return a ? `${a.sa}: ${a.en}` : sid; }).join(' • '),
          meaningBefore: `"${prevM}"`,
          meaningAfter: `"${curMeaning}"`,
        });
      }

      if (mode === 'tinanta') {
        // Stage 3 (Tiṅanta): Lakāra + Prayoga + Tiṅ Table
        const lakInfo = LAKARA_ENGLISH[lakara] || LAKARA_ENGLISH.Lat;
        const prayLabel = prayoga === 'Karmani' ? 'कर्मणि (Passive)' : (prayoga === 'Bhave' ? 'भावे (Impersonal)' : 'कर्तरि (Active)');
        grid = this.deriveTinantaTable(dhatu, { lakara, prayoga, prefixes, sanadi: sanadiChain });
        if (!grid) errorMsg = `Vidyut produced no Tiṅanta forms for ${dhatu.r} in ${lakInfo.sa} (${prayLabel}).`;
        else {
          for (let ri = 0; ri < grid.length; ri++) {
            for (let ci = 0; ci < 3; ci++) {
              const hit = (grid[ri][ci] || []).find(c => c.deva === searchedNorm || c.deva === searchedDeva);
              if (hit) matchedCells.push({ ri, ci, deva: hit.deva, slp1: hit.slp1, steps: hit.steps });
            }
          }
        }
        const tinComp = this.composeEnglishMeaning({
          kind: 'tinanta', dhatu, prefix: prefixes.join(','), sanadiChain, lakara, prayoga,
          purusha: matchedCells[0]?.ri ?? 0, vacana: matchedCells[0]?.ci ?? 0,
        });
        preInflectionStemDeva = (upObjs.length ? upObjs.map(u => u.deva).join('+') + '+' : '') + dhatu.r;
        stages.push({
          stageNum: stages.length + 1,
          kind: 'tin',
          badge: 'लकारः + तिङ् (Conjugation)',
          sutra: '३.४.७८ तिप्तस्झि…',
          inputDeva: stages[stages.length - 1].outputDeva,
          operatorDeva: `${lakInfo.sa} • ${prayLabel}`,
          outputDeva: matchedCells[0]?.deva || grid?.[0]?.[0]?.[0]?.deva || '—',
          meta: `${lakInfo.en} • ${prayLabel}`,
          meaningBefore: `"${curMeaning}"`,
          meaningAfter: tinComp?.finalEn ? `"${tinComp.finalEn}"` : `"${curMeaning}"`,
        });
        return {
          mode, cfg: { ...cfg, prefixes, sanadiChain, lakara, prayoga, dhatuCode: dhatu.c },
          stages, preInflectionStemDeva, krdantaForms, krdantaSteps, isAvyaya: false,
          allowedLingas: [], grid, matchedCells, allLingaMatches: [],
          overallMeaningEn: tinComp?.finalEn || curMeaning, errorMsg,
        };
      }

      // Stage 3 (Kṛdanta): + Kṛt Pratyaya (3.1.91)
      const kOpts = {};
      if (prefixes.length) kOpts.prefixes = prefixes;
      if (sanadiChain.length) kOpts.sanadi = sanadiChain;
      const kRes = this.deriveKrdanta(dhatu, krtId, kOpts);
      const kSpec = PRATYAYA_VIDYUT_MAP[krtId] || { deva: krtId };
      const kGloss = KRT_SEMANTIC_GLOSS[krtId === 'ghan' ? 'ghany' : krtId] || null;

      if (!kRes || !kRes.forms.length) {
        errorMsg = `Vidyut did not derive a Kṛdanta for ${(upObjs.length ? upObjs.map(u => u.deva).join('+') + ' + ' : '')}${dhatu.r} + ${kSpec.deva}. Try another Kṛt pratyaya or upasarga.`;
        return {
          mode, cfg: { ...cfg, prefixes, sanadiChain, krtId, headDeva, linga, dhatuCode: dhatu.c },
          stages, preInflectionStemDeva: '', krdantaForms: [], krdantaSteps: [], isAvyaya: false,
          allowedLingas: ['m', 'f', 'n'], grid: null, matchedCells: [], allLingaMatches: [],
          overallMeaningEn: curMeaning, errorMsg,
        };
      }

      krdantaForms = kRes.forms;
      // Pick the derived form that best aligns with searchedNorm when multiple forms exist (e.g. अभिराम over अभिरम)
      let pickedForm = kRes.forms[0];
      if (searchedNorm && kRes.forms.length > 1) {
        const sSlp = devaToSlp1(searchedNorm);
        const better = kRes.forms.find(f => sSlp.includes(f.slp1.slice(0, Math.max(3, f.slp1.length - 1))));
        if (better) pickedForm = better;
      }
      krdantaSteps = pickedForm.steps || [];
      isAvyaya = !!kRes.isAvyaya;
      allowedLingas = kRes.lingas && kRes.lingas.length ? kRes.lingas : ['m', 'f', 'n'];

      const krtStemDeva = pickedForm.deva;
      const baseLingaPolicy = this._inferCanonicalLingaPolicy(krtStemDeva, { krtId, isAvyaya, vidyutLingas: allowedLingas });
      const koshaTailEn = this.getWordEnglish(krtStemDeva);
      const krtComp = this.composeEnglishMeaning({
        kind: 'subanta', stem: krtStemDeva, isKrdanta: true, isAvyaya: true,
        dhatu, prefix: prefixes.join(','), sanadiChain, krtId: krtId === 'ghan' ? 'ghany' : krtId,
      });
      const prevM3 = curMeaning;
      curMeaning = koshaTailEn ? cleanGloss(koshaTailEn) : (krtComp?.finalEn || `${kGloss?.en || kSpec.deva} of "${prevM3}"`);

      stages.push({
        stageNum: stages.length + 1,
        kind: 'krt',
        badge: `कृत्-प्रत्ययः (${kSpec.deva})`,
        sutra: kGloss?.sutra || '३.१.९१ धातोः',
        inputDeva: stages[stages.length - 1].outputDeva,
        operatorDeva: kSpec.deva,
        outputDeva: krtStemDeva,
        meta: (kGloss ? `${kGloss.en}` : kSpec.deva) + (krdantaSteps.length ? ` • ${krdantaSteps.length} Vidyut sūtra steps` : ''),
        lingaTag: `Assigns: ${baseLingaPolicy.label}`,
        lingaTone: baseLingaPolicy.baseType === 'fixed' ? 'fixed' : (baseLingaPolicy.baseType === 'avyaya' ? 'neutral' : 'trilinga'),
        meaningBefore: `"${prevM3}"`,
        meaningAfter: `"${curMeaning}"` + (koshaTailEn && krtComp?.finalEn && cleanGloss(koshaTailEn).toLowerCase() !== krtComp.finalEn.toLowerCase() ? ` (lit. ${krtComp.finalEn})` : ''),
        steps: krdantaSteps,
      });

      preInflectionStemDeva = krtStemDeva;

      // Stage 4 (Optional Samāsa Pūrvapada + Ac-Sandhi!)
      if (headDeva && !isAvyaya) {
        const joined = this.joinCompoundWithSandhi(headDeva, krtStemDeva);
        const headEn = cleanGloss(this.getWordEnglish(headDeva)) || headDeva;
        const headMeta = this.getKoshaEntry(headDeva);
        const headLgMap = { m: 'पुं.', f: 'स्त्री.', n: 'नपुं.', t: 'त्रि.' };
        const headLgSa = headMeta && headLgMap[headMeta.l] ? headLgMap[headMeta.l] : '';
        const tailFixedLg = baseLingaPolicy.baseType === 'fixed' ? baseLingaPolicy.defaultLinga : '';
        const headDiffersFromTail = !!(headMeta && tailFixedLg && headMeta.l && headMeta.l !== 't' && headMeta.l !== tailFixedLg);
        const prevM4 = curMeaning;
        curMeaning = `${prevM4} [of/to/for ${headEn}]`;
        preInflectionStemDeva = joined.joinedDeva;
        stages.push({
          stageNum: stages.length + 1,
          kind: 'samasa',
          badge: 'समासः (Compound Head + Sandhi)',
          sutra: joined.sutra ? `${joined.sutra} + २.४.२६` : '२.१.३ प्राक्कडारात्समासः',
          inputDeva: krtStemDeva,
          operatorDeva: `${headDeva} +`,
          outputDeva: joined.joinedDeva,
          meta: (joined.ruleLabel ? `Sandhi: ${joined.ruleLabel} • ` : '') + `${headDeva}${headLgSa ? ' (' + headLgSa + ')' : ''} = "${headEn}"`,
          lingaTag: headDiffersFromTail
            ? `⚠ Override: पूर्वपद ${headLgSa} → उत्तरपद ${headLgMap[tailFixedLg]} (२.४.२६)`
            : (baseLingaPolicy.baseType === 'fixed'
                ? `Inherits उत्तरपद: ${baseLingaPolicy.label} (२.४.२६)`
                : `Inherits उत्तरपद: त्रिलिङ्ग (m/f/n)`),
          lingaTone: headDiffersFromTail ? 'shift' : (baseLingaPolicy.baseType === 'fixed' ? 'fixed' : 'trilinga'),
          meaningBefore: `"${prevM4}"`,
          meaningAfter: `"${curMeaning}"`,
        });
      }

      // Stage 5: Pre-Sup Subanta Table (or Avyaya final output) + Liṅga Flow & Conversion Analysis!
      let lingaConversion = null;
      if (isAvyaya) {
        const exactMatch = krdantaForms.some(f => f.deva === searchedNorm || f.deva === searchedDeva);
        if (exactMatch) matchedCells.push({ ri: -1, ci: -1, deva: pickedForm.deva, slp1: pickedForm.slp1, steps: krdantaSteps });
      } else {
        // Scan all 3 lingas so user can always inspect/convert between पुं./स्त्री./नपुं. (including Bahuvrīhi / Strī-pratyaya)
        const scanLingas = ['m', 'f', 'n'];
        const gridByLinga = {};
        for (const lg of scanLingas) {
          const gTbl = headDeva
            ? this.deriveSubantaTableWithSteps({ basic: preInflectionStemDeva }, lg, { includeSambodhana: true })
            : this.deriveSubantaTableWithSteps({ krdanta: kRes.krdantaArgs }, lg, { includeSambodhana: true });
          if (!gTbl) continue;
          gridByLinga[lg] = gTbl;
          if (searchedNorm) {
            for (let ri = 0; ri < gTbl.length; ri++) {
              for (let ci = 0; ci < 3; ci++) {
                const hit = (gTbl[ri][ci] || []).find(c => c.deva === searchedNorm || c.deva === searchedDeva);
                if (hit) allLingaMatches.push({ linga: lg, ri, ci, deva: hit.deva, slp1: hit.slp1, steps: hit.steps });
              }
            }
          }
        }
        // Smart Paninian Default Liṅga (when user hasn't manually clicked a gender):
        // ALWAYS prefer the base stem's canonical fixed/default Liṅga if it matches the searched word!
        if (!cfg.lingaLocked) {
          const prefLg = baseLingaPolicy.defaultLinga || 'm';
          if (allLingaMatches.length) {
            const prefMatch = allLingaMatches.find(m => m.linga === prefLg && m.ri !== 7);
            const nonSamb = allLingaMatches.find(m => m.ri !== 7) || allLingaMatches[0];
            linga = prefMatch ? prefLg : nonSamb.linga;
          } else if (gridByLinga[prefLg]) {
            linga = prefLg;
          }
        }
        if (!gridByLinga[linga] && Object.keys(gridByLinga).length) {
          linga = Object.keys(gridByLinga)[0];
        }
        grid = gridByLinga[linga] || null;
        matchedCells = allLingaMatches.filter(m => m.linga === linga);
        allowedLingas = Object.keys(gridByLinga).length ? Object.keys(gridByLinga) : allowedLingas;

        // Analyze Liṅga conversion & insert explicit Liṅga Conversion / Strī-Pratyaya stage whenever gender shifts or form changes!
        lingaConversion = this._analyzeLingaConversion(preInflectionStemDeva, baseLingaPolicy, linga, grid);
        if (lingaConversion.showConversionStage) {
          stages.push({
            stageNum: stages.length + 1,
            kind: 'linga_shift',
            badge: lingaConversion.formChanged ? 'लिङ्ग-परिवर्तनम् (Strī-Pratyaya Form Change)' : 'लिङ्ग-परिवर्तनम् (Optional Bahuvrīhi / Gender Shift)',
            sutra: lingaConversion.striSutra || '२.२.२४ अनेकमन्यपदार्थे (बहुव्रीहिः)',
            inputDeva: preInflectionStemDeva,
            operatorDeva: lingaConversion.formChanged ? lingaConversion.striPratyaya : `${lingaConversion.toLingaLabel} (no stem change)`,
            outputDeva: lingaConversion.convertedStemDeva,
            meta: lingaConversion.summary,
            lingaTag: lingaConversion.formChanged ? `⚡ Form Changed → ${lingaConversion.toLingaLabel}` : `⚡ Shifted → ${lingaConversion.toLingaLabel}`,
            lingaTone: 'shift',
            meaningBefore: `"${curMeaning}"`,
            meaningAfter: lingaConversion.isForcedShift ? `"one possessing / characterized by ${curMeaning}" (${lingaConversion.toLingaLabel})` : `"${curMeaning}" (${lingaConversion.toLingaLabel})`,
          });
        }

        const bestMatch = matchedCells.find(m => m.ri !== 7) || matchedCells[0] || null;
        const supComp = bestMatch ? this.composeEnglishMeaning({
          kind: 'subanta', stem: preInflectionStemDeva, linga, vibhakti: bestMatch.ri, vacana: bestMatch.ci, customEn: curMeaning,
        }) : null;
        const activeLgSa = linga === 'f' ? 'स्त्री.' : (linga === 'n' ? 'नपुं.' : 'पुं.');
        const matchSummary = allLingaMatches.length
          ? allLingaMatches.filter(m => m.ri !== 7).slice(0, 4).map(m => {
              const lSa = m.linga === 'f' ? 'स्त्री.' : (m.linga === 'n' ? 'नपुं.' : 'पुं.');
              const canonMark = baseLingaPolicy.canonicalLingas.includes(m.linga) ? '✓' : 'ब.व्री.';
              return `${lSa} ${m.ri + 1}/${m.ci + 1} (${canonMark})`;
            }).join(' • ')
          : '';
        stages.push({
          stageNum: stages.length + 1,
          kind: 'sup',
          badge: 'सुप्-विभक्तिः (Nominal Inflection)',
          sutra: '४.१.२ स्वौजसमौट्…',
          inputDeva: lingaConversion.convertedStemDeva || preInflectionStemDeva,
          operatorDeva: bestMatch ? `${activeLgSa} • ${bestMatch.ri + 1}/${bestMatch.ci + 1}` : `${activeLgSa} 8×3 Table`,
          outputDeva: bestMatch ? bestMatch.deva : (lingaConversion.convertedStemDeva || preInflectionStemDeva),
          meta: matchSummary
            ? `Matches "${searchedNorm}": ${matchSummary}`
            : `Pre-Sup stem ready in ${activeLgSa} — click any cell below for Sūtra Prakriyā`,
          lingaTag: lingaConversion.isForcedShift ? `Final: ${activeLgSa} (Converted)` : `Final: ${activeLgSa} (Canonical ✓)`,
          lingaTone: lingaConversion.isForcedShift ? 'shift' : 'fixed',
          meaningBefore: `"${curMeaning}"`,
          meaningAfter: supComp?.finalEn ? `"${supComp.finalEn}"` : `"${curMeaning}"`,
        });
      }

      return {
        mode, cfg: { ...cfg, prefixes, sanadiChain, krtId, headDeva, linga, dhatuCode: dhatu.c },
        stages, preInflectionStemDeva, krdantaForms, krdantaSteps, isAvyaya,
        allowedLingas, grid, matchedCells, allLingaMatches,
        lingaPolicy: baseLingaPolicy,
        lingaConversion,
        overallMeaningEn: stages[stages.length - 1]?.meaningAfter?.replace(/^"|"$/g, '') || curMeaning,
        errorMsg,
      };
    }

    // Mode === 'subanta' (Direct Prātipadika / Taddhita / Samāsa without Kṛt-Dhātu)
    const rawStem = (cfg.stemDeva || searchedNorm || '').trim();
    const rawKosha = this.getKoshaEntry(rawStem);
    const sam = (headDeva || rawKosha)
      ? null
      : this.splitSamasaCompound(rawStem);
    const effHead = headDeva || sam?.headDeva || '';
    const effTail = headDeva ? rawStem : (sam?.tailDeva || rawStem);
    const baseLingaPolicy = this._inferCanonicalLingaPolicy(effTail, {});

    if (effHead && effTail && (headDeva || effTail !== rawStem)) {
      const hEn = cleanGloss(this.getWordEnglish(effHead)) || effHead;
      const tEn = cleanGloss(this.getWordEnglish(effTail)) || effTail;
      const hMeta = this.getKoshaEntry(effHead);
      const lgMap = { m: 'पुं.', f: 'स्त्री.', n: 'नपुं.', t: 'त्रि.' };
      const headLgSa = hMeta && lgMap[hMeta.l] ? lgMap[hMeta.l] : '';
      const tailFixedLg = baseLingaPolicy.baseType === 'fixed' ? baseLingaPolicy.defaultLinga : '';
      const headDiffers = !!(hMeta && tailFixedLg && hMeta.l && hMeta.l !== 't' && hMeta.l !== tailFixedLg);
      const joined = this.joinCompoundWithSandhi(effHead, effTail);
      preInflectionStemDeva = joined.joinedDeva;
      curMeaning = `${tEn} [of/with ${hEn}]`;
      stages.push({
        stageNum: 1, kind: 'pratipadika', badge: 'उत्तरपदम् (Base Stem)', sutra: '१.२.४५ अर्थवदधातुरप्रत्ययः',
        inputDeva: '', operatorDeva: effTail, outputDeva: effTail,
        meta: this.getKoshaEntry(effTail)?.vyut ? `व्युत्पत्तिः: ${this.getKoshaEntry(effTail).vyut}` : 'Kośa Prātipadika',
        lingaTag: `Base: ${baseLingaPolicy.label}`,
        lingaTone: baseLingaPolicy.baseType === 'fixed' ? 'fixed' : 'trilinga',
        meaningBefore: '', meaningAfter: `"${tEn}"`,
      });
      stages.push({
        stageNum: 2, kind: 'samasa', badge: 'समासः (Compound + Sandhi)', sutra: joined.sutra ? `${joined.sutra} + २.४.२६` : '२.१.३ समासः',
        inputDeva: effTail, operatorDeva: `${effHead} +`, outputDeva: joined.joinedDeva,
        meta: (joined.ruleLabel ? `Sandhi: ${joined.ruleLabel} • ` : '') + `${effHead}${headLgSa ? ' (' + headLgSa + ')' : ''} = "${hEn}"`,
        lingaTag: headDiffers
          ? `⚠ Override: पूर्वपद ${headLgSa} → उत्तरपद ${lgMap[tailFixedLg]} (२.४.२६)`
          : `Inherits उत्तरपद: ${baseLingaPolicy.label} (२.४.२६)`,
        lingaTone: headDiffers ? 'shift' : (baseLingaPolicy.baseType === 'fixed' ? 'fixed' : 'trilinga'),
        meaningBefore: `"${tEn}"`, meaningAfter: `"${curMeaning}"`,
      });
    } else {
      preInflectionStemDeva = rawStem;
      const meta = this.getKoshaEntry(rawStem);
      curMeaning = cleanGloss(meta?.en || this.getWordEnglish(rawStem)) || rawStem;
      stages.push({
        stageNum: 1, kind: 'pratipadika', badge: 'प्रातिपदिकम् (Nominal Stem)', sutra: '१.२.४५ / १.२.४६',
        inputDeva: '', operatorDeva: rawStem, outputDeva: rawStem,
        meta: meta?.vyut ? `व्युत्पत्तिः: ${meta.vyut}` : 'Nominal / Taddhita / Pronoun Stem',
        lingaTag: `Base: ${baseLingaPolicy.label}`,
        lingaTone: baseLingaPolicy.baseType === 'fixed' ? 'fixed' : 'trilinga',
        meaningBefore: '', meaningAfter: `"${curMeaning}"`,
      });
    }

    const gridByLinga = {};
    for (const lg of ['m', 'f', 'n']) {
      const gTbl = this.deriveSubantaTableWithSteps({ basic: preInflectionStemDeva }, lg, { includeSambodhana: true });
      if (!gTbl) continue;
      gridByLinga[lg] = gTbl;
      if (searchedNorm) {
        for (let ri = 0; ri < gTbl.length; ri++) {
          for (let ci = 0; ci < 3; ci++) {
            const hit = (gTbl[ri][ci] || []).find(c => c.deva === searchedNorm || c.deva === searchedDeva);
            if (hit) allLingaMatches.push({ linga: lg, ri, ci, deva: hit.deva, slp1: hit.slp1, steps: hit.steps });
          }
        }
      }
    }
    if (!cfg.lingaLocked) {
      const prefLg = baseLingaPolicy.defaultLinga || 'm';
      if (allLingaMatches.length) {
        const prefMatch = allLingaMatches.find(m => m.linga === prefLg && m.ri !== 7);
        const nonSamb = allLingaMatches.find(m => m.ri !== 7) || allLingaMatches[0];
        linga = prefMatch ? prefLg : nonSamb.linga;
      } else if (gridByLinga[prefLg]) {
        linga = prefLg;
      }
    }
    grid = gridByLinga[linga] || gridByLinga.m || gridByLinga.f || gridByLinga.n || null;
    matchedCells = allLingaMatches.filter(m => m.linga === linga);
    allowedLingas = Object.keys(gridByLinga).length ? Object.keys(gridByLinga) : ['m', 'f', 'n'];

    const lingaConversion = this._analyzeLingaConversion(preInflectionStemDeva, baseLingaPolicy, linga, grid);
    if (lingaConversion.showConversionStage) {
      stages.push({
        stageNum: stages.length + 1,
        kind: 'linga_shift',
        badge: lingaConversion.formChanged ? 'लिङ्ग-परिवर्तनम् (Strī-Pratyaya Form Change)' : 'लिङ्ग-परिवर्तनम् (Optional Bahuvrīhi / Gender Shift)',
        sutra: lingaConversion.striSutra || '२.२.२४ अनेकमन्यपदार्थे (बहुव्रीहिः)',
        inputDeva: preInflectionStemDeva,
        operatorDeva: lingaConversion.formChanged ? lingaConversion.striPratyaya : `${lingaConversion.toLingaLabel} (no stem change)`,
        outputDeva: lingaConversion.convertedStemDeva,
        meta: lingaConversion.summary,
        lingaTag: lingaConversion.formChanged ? `⚡ Form Changed → ${lingaConversion.toLingaLabel}` : `⚡ Shifted → ${lingaConversion.toLingaLabel}`,
        lingaTone: 'shift',
        meaningBefore: `"${curMeaning}"`,
        meaningAfter: lingaConversion.isForcedShift ? `"one possessing / characterized by ${curMeaning}" (${lingaConversion.toLingaLabel})` : `"${curMeaning}" (${lingaConversion.toLingaLabel})`,
      });
    }

    const bestMatch = matchedCells.find(m => m.ri !== 7) || matchedCells[0] || null;
    const supComp = bestMatch ? this.composeEnglishMeaning({
      kind: 'subanta', stem: preInflectionStemDeva, linga, vibhakti: bestMatch.ri, vacana: bestMatch.ci, customEn: curMeaning,
    }) : null;
    const activeLgSa = linga === 'f' ? 'स्त्री.' : (linga === 'n' ? 'नपुं.' : 'पुं.');
    stages.push({
      stageNum: stages.length + 1, kind: 'sup', badge: 'सुप्-विभक्तिः (Nominal Inflection)', sutra: '४.१.२ स्वौजसमौट्…',
      inputDeva: lingaConversion.convertedStemDeva || preInflectionStemDeva,
      operatorDeva: bestMatch ? `${activeLgSa} • ${bestMatch.ri + 1}/${bestMatch.ci + 1}` : `${activeLgSa} 8×3 Table`,
      outputDeva: bestMatch ? bestMatch.deva : (lingaConversion.convertedStemDeva || preInflectionStemDeva),
      meta: allLingaMatches.length ? `Verified match for "${searchedNorm}"` : 'Interactive 8×3 Subanta Table',
      lingaTag: lingaConversion.isForcedShift ? `Final: ${activeLgSa} (Converted)` : `Final: ${activeLgSa} (Canonical ✓)`,
      lingaTone: lingaConversion.isForcedShift ? 'shift' : 'fixed',
      meaningBefore: `"${curMeaning}"`,
      meaningAfter: supComp?.finalEn ? `"${supComp.finalEn}"` : `"${curMeaning}"`,
    });

    return {
      mode: 'subanta', cfg: { ...cfg, stemDeva: effTail, headDeva: effHead, linga },
      stages, preInflectionStemDeva, krdantaForms: [], krdantaSteps: [], isAvyaya: false,
      allowedLingas, grid, matchedCells, allLingaMatches,
      lingaPolicy: baseLingaPolicy,
      lingaConversion,
      overallMeaningEn: stages[stages.length - 1]?.meaningAfter?.replace(/^"|"$/g, '') || curMeaning,
      errorMsg,
    };
  }

  /**
   * Build ALL exhaustive, end-to-end verified high-level derivation traces for any searched Sanskrit word.
   * Each trace maps the full path from Dhātu/Prātipadika + Upasargas + Pratyayas + Samāsa Head → Searched Form!
   */
  buildExhaustiveWordTraces(query) {
    const p = this.analyzePada(query);
    if (!p || !p.word) return { pada: p, traces: [] };
    const searchedDeva = p.word;
    const traces = [];
    const seenKeys = new Set();

    const addTrace = (key, title, badge, baseScore, cfg, extra = {}) => {
      if (seenKeys.has(key)) return;
      seenKeys.add(key);
      const evalRes = this.recomputeWordTrace({ ...cfg, searchedDeva });
      if (!evalRes || evalRes.errorMsg) return;
      const allM = evalRes.allLingaMatches && evalRes.allLingaMatches.length ? evalRes.allLingaMatches : (evalRes.matchedCells || []);
      const verifies = allM.length > 0;
      const nonSambVerifies = allM.some(m => m.ri !== 7);
      if (!verifies && !extra.allowStemMatch) return;
      // Suppress Sambodhana-only bogus compound-tail hallucinations (e.g. पुत्रला + भाय 8/1)
      if (extra.isCompoundGuess && verifies && !nonSambVerifies) return;
      // Penalize traces that require a forced fixed-gender Liṅga shift so natural base-Liṅga traces always rank #1!
      const shiftPenalty = evalRes.lingaConversion?.isForcedShift ? -180 : 0;
      const score = baseScore + shiftPenalty + (nonSambVerifies ? 240 : (verifies ? 120 : 0)) + (evalRes.stages.length * 10);
      traces.push({
        id: `tr_${traces.length}`,
        key,
        title,
        badge,
        score,
        verifies,
        altDhatuCodes: extra.altDhatuCodes || [],
        result: evalRes,
      });
    };

    // 1. Kṛdanta traces (deduplicated by root text + pratyaya + prefix + compound head, preferring canonical dhātu)
    const krdGroups = new Map();
    for (const h of (p.krdantas || [])) {
      if (h.matchType === 'compound-head') continue;
      const headD = (h.matchType === 'compound-upasarga' || h.matchType === 'compound-tail') ? (h.upapadaDeva || '') : '';
      const gk = `${headD}|${h.prefix || ''}|${h.dhatu.r}|${h.pratyayaId}`;
      if (!krdGroups.has(gk)) {
        krdGroups.set(gk, { hit: h, headD, altCodes: [] });
      } else {
        const g = krdGroups.get(gk);
        // Prefer canonical 01.0989 over 01.0953 etc., or higher score
        if (h.dhatu.c === '01.0989' || h.dhatu.c === '08.0010' || h.dhatu.c === '01.1046') {
          g.altCodes.push(g.hit.dhatu.c);
          g.hit = h;
        } else if (g.hit.dhatu.c !== h.dhatu.c && g.altCodes.length < 2) {
          g.altCodes.push(h.dhatu.c);
        }
      }
    }

    let kCount = 0;
    for (const { hit: h, headD, altCodes } of krdGroups.values()) {
      if (kCount >= 10) break;
      kCount++;
      const pfxs = h.prefix ? h.prefix.split(',').map(x => x.trim()).filter(Boolean) : [];
      const isComp = !!headD;
      const title = isComp
        ? (pfxs.length ? 'Compound + Upasarga + Kṛdanta + Sup' : 'Compound + Kṛdanta + Sup')
        : (pfxs.length ? 'Upasarga + Kṛdanta + Sup' : (PRATYAYA_VIDYUT_MAP[h.pratyayaId]?.avyaya ? 'Kṛdanta Avyaya' : 'Kṛdanta + Sup'));
      const badge = isComp ? 'समास + कृदन्त' : (pfxs.length ? 'उपसर्ग + कृदन्त' : 'कृदन्त');
      // Penalize rare kvip/namul/ka/da_krt and tiny 2-char stems (e.g. गा beating गो → गाम्); boost true Upasarga+Kṛdanta
      const pratBoost = h.pratyayaId === 'kvip' ? -80
        : (h.pratyayaId === 'namul' ? -120
        : ((h.pratyayaId === 'ka' || h.pratyayaId === 'da_krt' || h.pratyayaId === 'ta_krt') ? -110
        : (h.isCourse ? 60 : 0)));
      const tinyStemPenalty = (!isComp && !pfxs.length && (h.formSlp || '').length <= 2) ? -120 : 0;
      const upBoost = (!isComp && pfxs.length) ? 140 : 0;
      addTrace(
        `krd|${headD}|${pfxs.join(',')}|${h.dhatu.r}|${h.pratyayaId}`,
        title,
        badge,
        (h.score || 700) + pratBoost + tinyStemPenalty + upBoost,
        { mode: 'krdanta', headDeva: headD, prefixes: pfxs, dhatuCode: h.dhatu.c, krtId: h.pratyayaId },
        { altDhatuCodes: altCodes, allowStemMatch: h.matchType === 'exact' || h.matchType === 'upasarga', isCompoundGuess: isComp }
      );
    }

    // 2. Subanta & Compound-Subanta traces (also trace inner Kṛdanta of Samāsa tail if present — e.g. सर्व + सम्पद् → सर्व + सम् + पद् + क्विप्!)
    const seenStems = new Set();
    for (const s of (p.subantas || [])) {
      if (seenStems.has(s.stem)) continue;
      seenStems.add(s.stem);
      const isDirectKosha = !!this.getKoshaEntry(s.stem);
      const sam = isDirectKosha ? null : (s.samasa || this.splitSamasaCompound(s.stem));
      if (sam && this.reverse) {
        // Check if tail itself is a Kṛdanta (e.g. सम्पद् = सम् + पद् + क्विप्, अभिराम = अभि + रम् + घञ्, लाभ = लभ् + घञ्, उदय = उद् + इ + अच्)
        const tailK = this.reverseTraceKrdanta(sam.tailDeva, { limit: 4 })
          .filter(kh => kh.matchType === 'exact' || kh.matchType === 'upasarga');
        for (const kh of tailK.slice(0, 2)) {
          const pfxs = kh.prefix ? kh.prefix.split(',').map(x => x.trim()).filter(Boolean) : [];
          addTrace(
            `krd|${sam.headDeva}|${pfxs.join(',')}|${kh.dhatu.r}|${kh.pratyayaId}`,
            pfxs.length ? 'Compound + Upasarga + Kṛdanta + Sup' : 'Compound + Kṛdanta + Sup',
            'समास + कृदन्त',
            960 + (kh.isCourse ? 50 : 0),
            { mode: 'krdanta', headDeva: sam.headDeva, prefixes: pfxs, dhatuCode: kh.dhatu.c, krtId: kh.pratyayaId }
          );
        }
      }
      // Verified precomputed irregulars (गो→गाम्, राजन्→राज्ञा, नदी→नद्याम्) and exact Kośa headwords (रमा, सीता, नदी, सम्पद्)
      const isPrecompIrreg = s.source === 'subanta-index';
      const isExactHeadword = isDirectKosha && (s.stem === searchedDeva);
      const subBaseScore = (isPrecompIrreg || isExactHeadword) ? 1160 : (isDirectKosha ? 1040 : (sam ? 820 : 880));
      addTrace(
        `sub|${s.stem}`,
        sam ? 'Samāsa Compound + Sup' : 'Prātipadika / Taddhita + Sup',
        sam ? 'समास + सुबन्त' : 'सुबन्त',
        subBaseScore,
        { mode: 'subanta', stemDeva: s.stem }
      );
    }

    // 3. Tiṅanta traces (ALL matching verb roots / lakāras)
    const seenTin = new Set();
    for (const t of (p.tinantas || []).slice(0, 8)) {
      const tk = `tin|${t.prefix || ''}|${t.dhatu.c}|${t.lakara}|${t.prayoga}`;
      if (seenTin.has(tk)) continue;
      seenTin.add(tk);
      const pfxs = t.prefix ? t.prefix.split(',').map(x => x.trim()).filter(Boolean) : [];
      addTrace(
        tk,
        pfxs.length ? 'Upasarga + Dhātu + Tiṅ (Verb)' : 'Dhātu + Tiṅ (Verb)',
        'तिङन्त',
        940 + (t.dhatu.cm ? 30 : 0),
        { mode: 'tinanta', prefixes: pfxs, dhatuCode: t.dhatu.c, lakara: t.lakara, prayoga: t.prayoga }
      );
    }

    traces.sort((a, b) => b.score - a.score);
    traces.forEach((tr, i) => {
      tr.rank = i + 1;
      tr.confidence = i === 0 ? 'primary' : (tr.score >= traces[0].score - 120 ? 'alternate' : 'secondary');
    });

    return { pada: p, traces };
  }
}

export const PaniniEngine = new PaniniEngineImpl();
export { Gana, Krt, Sanadi, Linga, Vibhakti, Vacana, Lakara, Prayoga, Purusha, DhatuPada, Unadi };

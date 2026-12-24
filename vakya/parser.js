/**
 * Vākya-Decomposer Morphological Analyzer & Kāraka Semantic Graph Engine (v1: Single-Kriyā)
 * =========================================================================================
 * Converts a Sanskrit sentence into a word-order-agnostic Kāraka Dependency Graph:
 *   - Root Node: Kriyāpada (Tiṅanta verb with Dhātu, Lakāra, Prayoga/Abhihita, Pada, Puruṣa, Vacana)
 *   - Entity Nodes: Subantas & Avyayas with ALL genuine Pāṇinian morphological ambiguities surfaced
 *   - Labeled Edges: Semantic Kāraka / relation arrows (~inferred from vibhakti + prayoga, user-overridable)
 *
 * Designed cleanly so v2 can extend rootId -> multi-kriyā / kṛdanta subgraphs + abhihita pointers.
 */

import {
  PaniniEngine,
  slp1ToDeva,
  devaToSlp1,
  isDevanagari,
  romanToSlp1Candidates,
} from '../panini/engine.js';

export const VIB_SHORT = ['प्रथमा', 'द्वितीया', 'तृतीया', 'चतुर्थी', 'पञ्चमी', 'षष्ठी', 'सप्तमी', 'सम्बोधनम्'];
export const VAC_SHORT = ['एक.', 'द्वि.', 'बहु.'];
export const PUR_SHORT = ['प्रथमपुरुषः', 'मध्यमपुरुषः', 'उत्तमपुरुषः'];

export const RELATIONS = [
  { key: 'karta',           sa: 'कर्ता',           en: 'Agent (Doer)',           color: '#8C4A22', bg: '#F7ECE3', karaka: true },
  { key: 'karma',           sa: 'कर्म',            en: 'Object (Goal)',          color: '#1D4ED8', bg: '#EFF6FF', karaka: true },
  { key: 'karana',          sa: 'करणम्',           en: 'Instrument (Means)',     color: '#0F766E', bg: '#F0FDFA', karaka: true },
  { key: 'sampradana',      sa: 'सम्प्रदानम्',     en: 'Recipient (Beneficiary)',color: '#6D28D9', bg: '#F5F3FF', karaka: true },
  { key: 'apadana',         sa: 'अपादानम्',        en: 'Source / Separation',    color: '#B91C1C', bg: '#FEF2F2', karaka: true },
  { key: 'adhikarana',      sa: 'अधिकरणम्',        en: 'Locus (Place / Time)',   color: '#166534', bg: '#ECFDF5', karaka: true },
  { key: 'sambandha',       sa: 'सम्बन्धः',        en: 'Possessor / Genitive (Non-Kāraka)', color: '#9A3412', bg: '#FFF7ED', karaka: false },
  { key: 'visheshana',      sa: 'विशेषणम्',        en: 'Adjective / Modifier',   color: '#4338CA', bg: '#EEF2FF', karaka: false },
  { key: 'kriyavisheshana', sa: 'क्रियाविशेषणम्',  en: 'Adverb / Manner',        color: '#B45309', bg: '#FFFBEB', karaka: false },
  { key: 'hetu',            sa: 'हेतुः',           en: 'Cause / Reason',         color: '#7C2D12', bg: '#FEF3C7', karaka: false },
  { key: 'sambodhana',      sa: 'सम्बोधनम्',       en: 'Vocative (Addressee)',   color: '#BE185D', bg: '#FDF2F8', karaka: false },
  { key: 'avyaya',          sa: 'अव्ययम् / निपातः',en: 'Particle / Indeclinable',color: '#4B5563', bg: '#F3F4F6', karaka: false },
];

export function getRelationMeta(key) {
  return RELATIONS.find(r => r.key === key) || RELATIONS[0];
}

// ============================================================================
// 1. CURATED SAMPLE SENTENCES (Single-Kriyā Pedagogical Showcase)
// ============================================================================
export const SAMPLE_VAKYAS = [
  {
    id: 'shatkarka',
    title: 'षट्कारक-वाक्यम् (Full 6-Kāraka Showcase)',
    text: 'राजा ग्रामे हस्तेन कोशात् ब्राह्मणाय धनं ददाति ।',
    gloss: 'The king gives wealth with his hand from the treasury to the brāhmaṇa in the village.',
    tag: 'कर्तरि • 6 Kārakas',
  },
  {
    id: 'kartari_simple',
    title: 'कर्तरि प्रयोगः (Simple Active + Ambiguous फलम्)',
    text: 'रामः हस्तेन फलं खादति ।',
    gloss: 'Rāma eats a fruit with his hand (notice फलम् is 1/1 OR 2/1!).',
    tag: 'कर्तरि • Ambiguity',
  },
  {
    id: 'karmani',
    title: 'कर्मणि प्रयोगः (Passive — कर्म अभिहितम्!)',
    text: 'रामेण ग्रन्थः पठ्यते ।',
    gloss: 'The book is read by Rāma (प्रथमा = कर्म अभिहितम् ★; तृतीया = अनुक्त कर्ता!).',
    tag: 'कर्मणि • Voice Flip',
  },
  {
    id: 'ambig_dual',
    title: 'विभक्ति-सन्देहः (Ambiguous रामाभ्याम् — 3/2, 4/2, 5/2!)',
    text: 'गुरुः रामाभ्यां पुस्तकं ददाति ।',
    gloss: 'Teacher gives a book to the two Rāmas (रामाभ्याम् can be 3/2, 4/2, or 5/2 — override & inspect!).',
    tag: '3-Way Ambiguity',
  },
  {
    id: 'sambandha',
    title: 'षष्ठी-सम्बन्धः (Non-Kāraka Noun-to-Noun Link)',
    text: 'दशरथस्य पुत्रः वने फलानि खादति ।',
    gloss: 'Daśaratha\'s son eats fruits in the forest (दशरथस्य attaches to पुत्रः, not directly to खादति!).',
    tag: 'सम्बन्धः (Non-Kāraka)',
  },
  {
    id: 'pronoun_past',
    title: 'सर्वनाम + लङ् (Pronouns & Past Tense)',
    text: 'अहं विद्यालये गुरुं नमामि ।',
    gloss: 'I bow to the teacher at the school (उत्तमपुरुष एकवचन agreement!).',
    tag: 'उत्तमपुरुषः • नम्',
  },
  {
    id: 'bhave',
    title: 'अपादान + अधिकरण + लृट् (Future Tense)',
    text: 'बालकः वृक्षात् पतति ।',
    gloss: 'The boy falls from the tree (वृक्षात् = अपादानम् 5/1).',
    tag: 'अपादानम् (5/1)',
  },
];

// ============================================================================
// 2. HIGH-FREQUENCY PRONOUNS (सर्वनाम) & AVYAYAS (अव्यय)
// ============================================================================
// Map surface Devanagari (with final म् normalized) -> array of { stem, linga, vib, vac }
const PRONOUN_MAP = {
  // अस्मद्
  'अहम्': [{ stem: 'अस्मद्', linga: 'm', vib: 0, vac: 0 }],
  'आवाम्': [{ stem: 'अस्मद्', linga: 'm', vib: 0, vac: 1 }, { stem: 'अस्मद्', linga: 'm', vib: 1, vac: 1 }],
  'वयम्': [{ stem: 'अस्मद्', linga: 'm', vib: 0, vac: 2 }],
  'माम्': [{ stem: 'अस्मद्', linga: 'm', vib: 1, vac: 0 }],
  'अस्मान्': [{ stem: 'अस्मद्', linga: 'm', vib: 1, vac: 2 }],
  'मया': [{ stem: 'अस्मद्', linga: 'm', vib: 2, vac: 0 }],
  'आवाभ्याम्': [
    { stem: 'अस्मद्', linga: 'm', vib: 2, vac: 1 },
    { stem: 'अस्मद्', linga: 'm', vib: 3, vac: 1 },
    { stem: 'अस्मद्', linga: 'm', vib: 4, vac: 1 },
  ],
  'अस्माभिः': [{ stem: 'अस्मद्', linga: 'm', vib: 2, vac: 2 }],
  'मह्यम्': [{ stem: 'अस्मद्', linga: 'm', vib: 3, vac: 0 }],
  'अस्मभ्यम्': [{ stem: 'अस्मद्', linga: 'm', vib: 3, vac: 2 }],
  'मत्': [{ stem: 'अस्मद्', linga: 'm', vib: 4, vac: 0 }],
  'अस्मत्': [{ stem: 'अस्मद्', linga: 'm', vib: 4, vac: 2 }],
  'मम': [{ stem: 'अस्मद्', linga: 'm', vib: 5, vac: 0 }],
  'अस्माकम्': [{ stem: 'अस्मद्', linga: 'm', vib: 5, vac: 2 }],
  'मयि': [{ stem: 'अस्मद्', linga: 'm', vib: 6, vac: 0 }],
  'अस्मासु': [{ stem: 'अस्मद्', linga: 'm', vib: 6, vac: 2 }],

  // युष्मद्
  'त्वम्': [{ stem: 'युष्मद्', linga: 'm', vib: 0, vac: 0 }],
  'युवाम्': [{ stem: 'युष्मद्', linga: 'm', vib: 0, vac: 1 }, { stem: 'युष्मद्', linga: 'm', vib: 1, vac: 1 }],
  'यूयम्': [{ stem: 'युष्मद्', linga: 'm', vib: 0, vac: 2 }],
  'त्वाम्': [{ stem: 'युष्मद्', linga: 'm', vib: 1, vac: 0 }],
  'युष्मान्': [{ stem: 'युष्मद्', linga: 'm', vib: 1, vac: 2 }],
  'त्वया': [{ stem: 'युष्मद्', linga: 'm', vib: 2, vac: 0 }],
  'युष्माभिः': [{ stem: 'युष्मद्', linga: 'm', vib: 2, vac: 2 }],
  'तुभ्यम्': [{ stem: 'युष्मद्', linga: 'm', vib: 3, vac: 0 }],
  'त्वत्': [{ stem: 'युष्मद्', linga: 'm', vib: 4, vac: 0 }],
  'तव': [{ stem: 'युष्मद्', linga: 'm', vib: 5, vac: 0 }],
  'युष्माकम्': [{ stem: 'युष्मद्', linga: 'm', vib: 5, vac: 2 }],
  'त्वयि': [{ stem: 'युष्मद्', linga: 'm', vib: 6, vac: 0 }],

  // तद् (पुं / स्त्री / नपुं)
  'सः': [{ stem: 'तद्', linga: 'm', vib: 0, vac: 0 }],
  'सा': [{ stem: 'तद्', linga: 'f', vib: 0, vac: 0 }],
  'तत्': [{ stem: 'तद्', linga: 'n', vib: 0, vac: 0 }, { stem: 'तद्', linga: 'n', vib: 1, vac: 0 }],
  'तौ': [{ stem: 'तद्', linga: 'm', vib: 0, vac: 1 }, { stem: 'तद्', linga: 'm', vib: 1, vac: 1 }],
  'ते': [
    { stem: 'तद्', linga: 'm', vib: 0, vac: 2 },
    { stem: 'तद्', linga: 'f', vib: 0, vac: 1 },
    { stem: 'तद्', linga: 'n', vib: 0, vac: 1 },
    { stem: 'युष्मद्', linga: 'm', vib: 3, vac: 0 },
    { stem: 'युष्मद्', linga: 'm', vib: 5, vac: 0 },
  ],
  'ताः': [{ stem: 'तद्', linga: 'f', vib: 0, vac: 2 }, { stem: 'तद्', linga: 'f', vib: 1, vac: 2 }],
  'तानि': [{ stem: 'तद्', linga: 'n', vib: 0, vac: 2 }, { stem: 'तद्', linga: 'n', vib: 1, vac: 2 }],
  'तम्': [{ stem: 'तद्', linga: 'm', vib: 1, vac: 0 }],
  'ताम्': [{ stem: 'तद्', linga: 'f', vib: 1, vac: 0 }],
  'तान्': [{ stem: 'तद्', linga: 'm', vib: 1, vac: 2 }],
  'तेन': [{ stem: 'तद्', linga: 'm', vib: 2, vac: 0 }, { stem: 'तद्', linga: 'n', vib: 2, vac: 0 }],
  'तया': [{ stem: 'तद्', linga: 'f', vib: 2, vac: 0 }],
  'तैः': [{ stem: 'तद्', linga: 'm', vib: 2, vac: 2 }],
  'तस्मै': [{ stem: 'तद्', linga: 'm', vib: 3, vac: 0 }],
  'तस्यै': [{ stem: 'तद्', linga: 'f', vib: 3, vac: 0 }],
  'तस्मात्': [{ stem: 'तद्', linga: 'm', vib: 4, vac: 0 }],
  'तस्य': [{ stem: 'तद्', linga: 'm', vib: 5, vac: 0 }, { stem: 'तद्', linga: 'n', vib: 5, vac: 0 }],
  'तस्याः': [{ stem: 'तद्', linga: 'f', vib: 4, vac: 0 }, { stem: 'तद्', linga: 'f', vib: 5, vac: 0 }],
  'तेषाम्': [{ stem: 'तद्', linga: 'm', vib: 5, vac: 2 }],
  'तस्मिन्': [{ stem: 'तद्', linga: 'm', vib: 6, vac: 0 }],
  'तस्याम्': [{ stem: 'तद्', linga: 'f', vib: 6, vac: 0 }],
};

const AVYAYA_MAP = {
  'न': 'Negation (not)', 'च': 'Conjunction (and)', 'वा': 'Disjunction (or)',
  'एव': 'Emphasis (only/indeed)', 'अपि': 'Also / even', 'अत्र': 'Here (अधिकरण-अव्यय)',
  'तत्र': 'There (अधिकरण-अव्यय)', 'कुत्र': 'Where? (अधिकरण-अव्यय)', 'सर्वत्र': 'Everywhere',
  'अद्य': 'Today (कालाधिकरण)', 'श्वः': 'Tomorrow (कालाधिकरण)', 'ह्यः': 'Yesterday (कालाधिकरण)',
  'प्रातः': 'In the morning', 'सायम्': 'In the evening', 'अधुना': 'Now', 'सदा': 'Always',
  'यदा': 'When', 'तदा': 'Then', 'कदा': 'When?', 'उच्चैः': 'Loudly (क्रियाविशेषण)',
  'शनैः': 'Slowly (क्रियाविशेषण)', 'शीघ्रम्': 'Quickly (क्रियाविशेषण)',
  'सह': 'With (सहयोगे तृतीया)', 'विना': 'Without', 'नमः': 'Salutation (नमः स्वस्ति स्वाहा)',
  'स्वस्ति': 'Well-being', 'प्रति': 'Towards', 'बहिः': 'Outside', 'अन्तः': 'Inside',
  'पुनः': 'Again', 'इव': 'Like / as if', 'इति': 'Quotation / thus', 'हे': 'Vocative particle',
};

// ============================================================================
// 3. SUBANTA REVERSE ANALYZER + VIDYUT WASM VERIFICATION
// ============================================================================
const SUBANTA_CACHE = new Map();

function getCachedSubantaTable(stem, linga) {
  const key = stem + '|' + linga;
  if (SUBANTA_CACHE.has(key)) return SUBANTA_CACHE.get(key);
  if (!PaniniEngine.vidyut) return null;
  const tbl = PaniniEngine.deriveSubantaTableWithSteps({ basic: stem }, linga, { includeSambodhana: true });
  SUBANTA_CACHE.set(key, tbl);
  return tbl;
}

export function normalizeWordDeva(raw) {
  let w = (raw || '').trim().replace(/[।॥,;.!?"'()\[\]]+/g, '');
  if (!w) return '';
  if (!isDevanagari(w)) {
    const cands = romanToSlp1Candidates(w);
    w = slp1ToDeva(cands[0] || w);
  }
  return w;
}

// Convert final anusvara (ं) -> म् for canonical paradigm lookup
function normAnusvara(w) {
  return w.endsWith('ं') ? (w.slice(0, -1) + 'म्') : w;
}

// Candidate (stem, linga) generator from SLP1 inflected form
const STEM_HYPOTHESES = [
  // Regular a-stem m/n & A-stem f
  ['AByAm', [['a','m'],['a','n'],['A','f']]],
  ['AnAm',  [['a','m'],['a','n'],['A','f']]],
  ['ARAm',  [['a','m'],['a','n'],['A','f']]],
  ['eByaH', [['a','m'],['a','n']]],
  ['AByaH', [['A','f']]],
  ['AyAm',  [['A','f']]],
  ['AyAH',  [['A','f']]],
  ['AyE',   [['A','f']]],
  ['ayA',   [['A','f']]],
  ['Asu',   [['A','f']]],
  ['ABiH',  [['A','f']]],
  ['ena',   [['a','m'],['a','n']]],
  ['eRa',   [['a','m'],['a','n']]],
  ['Aya',   [['a','m'],['a','n']]],
  ['At',    [['a','m'],['a','n']]],
  ['asya',  [['a','m'],['a','n']]],
  ['ezu',   [['a','m'],['a','n']]],
  ['Ani',   [['a','n']]],
  ['ARi',   [['a','n']]],
  ['AH',    [['a','m'],['A','f']]],
  ['An',    [['a','m']]],
  ['EH',    [['a','m'],['a','n']]],
  ['ayoH',  [['a','m'],['a','n'],['A','f']]],
  ['am',    [['a','m'],['a','n']]],
  ['Am',    [['A','f']]],
  ['aH',    [['a','m']]],
  ['O',     [['a','m']]],
  ['e',     [['a','m'],['a','n'],['A','f']]],
  ['A',     [['A','f'],['an','m']]],
  // i / I / u / U / f stems
  ['iByAm', [['i','m'],['i','f']]],
  ['uByAm', [['u','m'],['u','f']]],
  ['InAm',  [['i','m'],['i','f'],['I','f']]],
  ['UnAm',  [['u','m'],['u','f']]],
  ['inA',   [['i','m'],['in','m']]],
  ['iRA',   [['i','m'],['in','m']]],
  ['unA',   [['u','m']]],
  ['uRA',   [['u','m']]],
  ['aye',   [['i','m'],['i','f']]],
  ['ave',   [['u','m'],['u','f']]],
  ['eH',    [['i','m'],['i','f']]],
  ['oH',    [['u','m'],['u','f']]],
  ['im',    [['i','m'],['i','f']]],
  ['um',    [['u','m'],['u','f']]],
  ['iH',    [['i','m'],['i','f']]],
  ['uH',    [['u','m'],['u','f'],['f','m'],['f','f']]],
  ['Im',    [['I','f']]],
  ['IH',    [['I','f']]],
  ['yAH',   [['I','f'],['i','f']]],
  ['yAm',   [['I','f'],['i','f']]],
  ['yE',    [['I','f'],['i','f']]],
  ['yA',    [['I','f'],['i','f']]],
  ['I',     [['I','f'],['in','m']]],
  ['trA',   [['tf','m'],['tf','f']]],
  ['tre',   [['tf','m'],['tf','f']]],
  ['tA',    [['tf','m'],['tf','f']]],
  ['tAram', [['tf','m']]],
  ['tAraH', [['tf','m']]],
];

const SPECIAL_STEMS = {
  'राजा': [['राजन्', 'm']],
  'राजानम्': [['राजन्', 'm']],
  'राज्ञा': [['राजन्', 'm']],
  'राज्ञे': [['राजन्', 'm']],
  'राज्ञः': [['राजन्', 'm']],
  'राज्ञि': [['राजन्', 'm']],
  'गुरोः': [['गुरु', 'm']],
  'गुरवे': [['गुरु', 'm']],
  'गुरुणा': [['गुरु', 'm']],
  'गुरुम्': [['गुरु', 'm']],
  'गुरुः': [['गुरु', 'm']],
  'नद्याः': [['नदी', 'f']],
  'नद्याम्': [['नदी', 'f']],
  'नद्यै': [['नदी', 'f']],
  'नद्या': [['नदी', 'f']],
  'नदीम्': [['नदी', 'f']],
  'नदी': [['नदी', 'f']],
  'पिता': [['पितृ', 'm']],
  'पितरम्': [['पितृ', 'm']],
  'पित्रा': [['पितृ', 'm']],
  'पित्रे': [['पितृ', 'm']],
  'पितुः': [['पितृ', 'm']],
  'माता': [['मातृ', 'f']],
  'मातरम्': [['मातृ', 'f']],
  'मात्रा': [['मातृ', 'f']],
  'मातुः': [['मातृ', 'f']],
  'मनसा': [['मनस्', 'n']],
  'मनसि': [['मनस्', 'n']],
  'मनः': [['मनस्', 'n']],
};

export function analyzeSubanta(surfaceDeva) {
  const norm = normAnusvara(surfaceDeva);
  const candidates = [];
  const seen = new Set();

  const pushCand = (stem, linga, vib, vac, verified, source = 'vidyut') => {
    const key = `${stem}|${linga}|${vib}|${vac}`;
    if (seen.has(key)) return;
    seen.add(key);
    candidates.push({
      stem,
      linga,
      vibhakti: vib,
      vacana: vac,
      verified,
      source,
      label: `${stem} (${linga === 'm' ? 'पुं.' : linga === 'f' ? 'स्त्री.' : 'नपुं.'} ${VIB_SHORT[vib]} ${VAC_SHORT[vac]})`,
    });
  };

  // 1. Exact pronoun check
  if (PRONOUN_MAP[norm]) {
    for (const p of PRONOUN_MAP[norm]) {
      pushCand(p.stem, p.linga, p.vib, p.vac, true, 'pronoun');
    }
    return candidates;
  }

  // 2. Build (stem, linga) hypotheses
  const hyps = [];
  const hypSeen = new Set();
  const addHyp = (stemDeva, linga, boost = 0) => {
    if (!stemDeva || stemDeva.length < 1) return;
    const k = stemDeva + '|' + linga;
    if (hypSeen.has(k)) return;
    hypSeen.add(k);
    // Boost if present in Shabdakosha
    let score = boost;
    if (PaniniEngine.shabdas) {
      const sh = PaniniEngine.shabdas.find(x => x.w === stemDeva && (x.l === linga || x.l === 't'));
      if (sh) score += (sh.src === 'sp' ? 120 : 80);
    }
    hyps.push({ stem: stemDeva, linga, score });
  };

  if (SPECIAL_STEMS[norm]) {
    for (const [st, lg] of SPECIAL_STEMS[norm]) addHyp(st, lg, 200);
  }

  const slp = devaToSlp1(norm);
  for (const [suf, targets] of STEM_HYPOTHESES) {
    if (slp.length > suf.length && slp.endsWith(suf)) {
      const base = slp.slice(0, -suf.length);
      for (const [rep, lg] of targets) {
        addHyp(slp1ToDeva(base + rep), lg, 20);
      }
    }
  }
  // Only try bare stem if it is a known Kosh word (e.g. नदी, रमा, माता) or lacks obvious vibhakti suffix
  const hasKoshBare = !!(PaniniEngine.shabdas && PaniniEngine.shabdas.some(x => x.w === norm));
  const looksInflected = /(ः|म्|ेन|ेण|ाय|ात्|स्य|ाभ्याम्|ानाम्|ाणाम्|ेषु|ानि|ाणि|ैः|ान्)$/.test(norm);
  if (hasKoshBare || !looksInflected) {
    addHyp(norm, 'm', hasKoshBare ? 90 : 5);
    addHyp(norm, 'f', hasKoshBare ? 90 : 5);
    addHyp(norm, 'n', hasKoshBare ? 90 : 5);
  }

  hyps.sort((a, b) => b.score - a.score);

  // 3. Verify top hypotheses live via Vidyut WASM and collect ALL matching (vib, vac) cells!
  if (PaniniEngine.vidyut) {
    let checked = 0;
    let bestScore = -1;
    for (const h of hyps) {
      if (checked >= 6) break;
      // If we already found verified matches from a high-confidence Kosh/special stem, skip low-confidence noise
      if (bestScore >= 100 && h.score < bestScore - 30) break;
      const tbl = getCachedSubantaTable(h.stem, h.linga);
      if (!tbl) continue;
      checked++;
      let matchedHere = false;
      for (let vi = 0; vi < tbl.length; vi++) {
        for (let ci = 0; ci < 3; ci++) {
          const forms = tbl[vi][ci] || [];
          if (forms.some(f => f.deva === norm || f.deva === surfaceDeva)) {
            pushCand(h.stem, h.linga, vi, ci, true, 'vidyut');
            matchedHere = true;
          }
        }
      }
      if (matchedHere && h.score > bestScore) bestScore = h.score;
    }
  }

  // Deduplicate identical (stem, vibhakti, vacana) across secondary genders (keep highest-ranked gender first)
  const deduped = [];
  const svvSeen = new Set();
  for (const c of candidates) {
    const k = `${c.stem}|${c.vibhakti}|${c.vacana}`;
    if (svvSeen.has(k)) continue;
    svvSeen.add(k);
    deduped.push(c);
  }
  candidates.length = 0;
  deduped.forEach(c => candidates.push(c));

  // Deprioritize Sambodhana (vib=7) to the end unless it is the only reading
  candidates.sort((a, b) => (a.vibhakti === 7 ? 1 : 0) - (b.vibhakti === 7 ? 1 : 0));

  // 4. Fallback heuristic if WASM didn't match (e.g. rare compound noun)
  if (!candidates.length) {
    if (norm.endsWith('ः')) pushCand(norm.slice(0, -1), 'm', 0, 0, false, 'heuristic');
    else if (norm.endsWith('म्')) {
      pushCand(norm.slice(0, -2), 'n', 1, 0, false, 'heuristic');
      pushCand(norm.slice(0, -2), 'n', 0, 0, false, 'heuristic');
    } else if (norm.endsWith('ेन') || norm.endsWith('ेण')) pushCand(norm.slice(0, -2), 'm', 2, 0, false, 'heuristic');
    else if (norm.endsWith('ाय')) pushCand(norm.slice(0, -2), 'm', 3, 0, false, 'heuristic');
    else if (norm.endsWith('ात्')) pushCand(norm.slice(0, -3), 'm', 4, 0, false, 'heuristic');
    else if (norm.endsWith('स्य')) pushCand(norm.slice(0, -3), 'm', 5, 0, false, 'heuristic');
    else if (norm.endsWith('े')) pushCand(norm.slice(0, -1), 'm', 6, 0, false, 'heuristic');
    else pushCand(norm, 'm', 0, 0, false, 'heuristic');
  }

  return candidates;
}

// ============================================================================
// 4. SEMANTIC KARAKA DEDUCTION & FULL VAKYA -> GRAPH BUILDER
// ============================================================================
export function deduceEdgeForNode(node, kriyaNode, allNodes) {
  if (node.role === 'avyaya') {
    const isPlaceTime = /अधिकरण|कालाधिकरण|Here|There|Where|Today|Tomorrow|Yesterday|Always|Now/.test(node.avyayaGloss || '');
    const isManner = /क्रियाविशेषण|Slowly|Loudly|Quickly/.test(node.avyayaGloss || '');
    return {
      sourceId: kriyaNode ? kriyaNode.id : null,
      relation: isPlaceTime ? 'adhikarana' : (isManner ? 'kriyavisheshana' : 'avyaya'),
      isAbhihita: false,
      reason: `अव्ययम् (${node.avyayaGloss || 'indeclinable'})`,
    };
  }

  const cand = node.candidates[node.selectedCandidateIdx] || node.candidates[0];
  if (!cand) {
    return { sourceId: kriyaNode ? kriyaNode.id : null, relation: 'karma', isAbhihita: false, reason: 'Unresolved entity' };
  }

  const kCand = kriyaNode ? (kriyaNode.kriyaCandidates[kriyaNode.selectedKriyaIdx] || kriyaNode.kriyaCandidates[0]) : null;
  const prayoga = kCand ? kCand.prayoga : 'Kartari';
  const vib = cand.vibhakti;
  const vibStr = `${VIB_SHORT[vib]} (${vib + 1}/${cand.vacana + 1})`;

  if (vib === 0) {
    if (prayoga === 'Karmani') {
      return {
        sourceId: kriyaNode?.id || null,
        relation: 'karma',
        isAbhihita: true,
        reason: `${vibStr} + कर्मणि प्रयोगः → कर्म अभिहितम् ★`,
      };
    }
    return {
      sourceId: kriyaNode?.id || null,
      relation: 'karta',
      isAbhihita: true,
      reason: `${vibStr} + कर्तरि प्रयोगः → कर्ता अभिहितः ★`,
    };
  }
  if (vib === 1) {
    return { sourceId: kriyaNode?.id || null, relation: 'karma', isAbhihita: false, reason: `${vibStr} → कर्म (अनुक्तम्)` };
  }
  if (vib === 2) {
    if (prayoga === 'Karmani' || prayoga === 'Bhave') {
      return {
        sourceId: kriyaNode?.id || null,
        relation: 'karta',
        isAbhihita: false,
        reason: `${vibStr} + ${prayoga === 'Karmani' ? 'कर्मणि' : 'भावे'} → कर्ता (अनुक्तः, २.३.१८)`,
      };
    }
    return { sourceId: kriyaNode?.id || null, relation: 'karana', isAbhihita: false, reason: `${vibStr} → करणम् (साधकतमम् १.४.४२)` };
  }
  if (vib === 3) {
    return { sourceId: kriyaNode?.id || null, relation: 'sampradana', isAbhihita: false, reason: `${vibStr} → सम्प्रदानम् (२.३.१३)` };
  }
  if (vib === 4) {
    return { sourceId: kriyaNode?.id || null, relation: 'apadana', isAbhihita: false, reason: `${vibStr} → अपादानम् (ध्रुवमपाये १.४.२४)` };
  }
  if (vib === 5) {
    // Non-karaka षष्ठी: prefer attaching to the next noun entity in sentence if one exists!
    const myPos = allNodes.findIndex(n => n.id === node.id);
    const nextEnt = allNodes.slice(myPos + 1).find(n => n.role === 'entity');
    const prevEnt = allNodes.slice(0, myPos).reverse().find(n => n.role === 'entity');
    const host = nextEnt || prevEnt || kriyaNode;
    return {
      sourceId: host ? host.id : null,
      relation: 'sambandha',
      isAbhihita: false,
      reason: `${vibStr} → सम्बन्धः (Non-Kāraka, २.३.५० — attached to ${host ? host.surface : 'क्रिया'})`,
    };
  }
  if (vib === 6) {
    return { sourceId: kriyaNode?.id || null, relation: 'adhikarana', isAbhihita: false, reason: `${vibStr} → अधिकरणम् (आधारः १.४.४५)` };
  }
  return { sourceId: kriyaNode?.id || null, relation: 'sambodhana', isAbhihita: false, reason: `${vibStr} → सम्बोधनम्` };
}

/**
 * Parse a single-kriyā Sanskrit sentence into a semantic Kāraka Graph.
 */
export function parseVakyaToGraph(rawText) {
  const tokens = (rawText || '')
    .replace(/[।॥,;.!?"'()\[\]]+/g, ' ')
    .trim()
    .split(/\s+/)
    .map(normalizeWordDeva)
    .filter(Boolean);

  if (!tokens.length) {
    return { rawText, rootId: null, nodes: [], edges: [] };
  }

  // Step 1: Identify Kriyāpada (prefer verb from Tinanta index; usually last matching verb in sentence)
  let kriyaTokenIdx = -1;
  let kriyaMatchesByIdx = new Map();

  tokens.forEach((tok, i) => {
    const norm = normAnusvara(tok);
    if (AVYAYA_MAP[norm] || PRONOUN_MAP[norm]) return;
    const tinHits = PaniniEngine.lookupTinanta(norm);
    if (tinHits.length > 0) {
      kriyaMatchesByIdx.set(i, tinHits);
      kriyaTokenIdx = i; // prefer rightmost verb in single-kriyā vākya
    }
  });

  // Fallback verb heuristic if verb wasn't in the 263-root Tinanta index
  if (kriyaTokenIdx === -1) {
    const VERB_END = /(ति|तः|न्ति|सि|थः|थ|मि|वः|मः|ते|एते|न्ते|तु|ताम्|न्तु|एत्|अत्)$/;
    for (let i = tokens.length - 1; i >= 0; i--) {
      if (VERB_END.test(tokens[i]) && !PRONOUN_MAP[normAnusvara(tokens[i])]) {
        kriyaTokenIdx = i;
        break;
      }
    }
    if (kriyaTokenIdx === -1) kriyaTokenIdx = tokens.length - 1;
  }

  // Step 2: Build Nodes
  const nodes = tokens.map((tok, i) => {
    const norm = normAnusvara(tok);
    const id = 'n' + i;
    if (i === kriyaTokenIdx) {
      let kc = kriyaMatchesByIdx.get(i) || [];
      if (!kc.length && PaniniEngine.dhatus) {
        // Fallback placeholder using closest dhatu
        const d0 = PaniniEngine.getDhatuByCode('01.0001') || PaniniEngine.dhatus[0];
        kc = [{ dhatu: d0, lakara: 'Lat', prayoga: 'Kartari', purusha: 0, vacana: 0, heuristic: true }];
      }
      return {
        id,
        surface: tok,
        norm,
        role: 'kriya',
        kriyaCandidates: kc,
        selectedKriyaIdx: 0,
        padaFilter: '', // '' | 'Parasmaipada' | 'Atmanepada'
        candidates: [],
        selectedCandidateIdx: 0,
        userOverriddenMorph: false,
      };
    }

    if (AVYAYA_MAP[norm]) {
      return {
        id,
        surface: tok,
        norm,
        role: 'avyaya',
        avyayaGloss: AVYAYA_MAP[norm],
        candidates: [],
        selectedCandidateIdx: 0,
        kriyaCandidates: [],
        selectedKriyaIdx: 0,
        userOverriddenMorph: false,
      };
    }

    const cands = analyzeSubanta(tok);
    return {
      id,
      surface: tok,
      norm,
      role: 'entity',
      candidates: cands,
      selectedCandidateIdx: 0,
      kriyaCandidates: [],
      selectedKriyaIdx: 0,
      userOverriddenMorph: false,
    };
  });

  const kriyaNode = nodes[kriyaTokenIdx];
  const kCand = kriyaNode.kriyaCandidates[0];
  const prayoga = kCand ? kCand.prayoga : 'Kartari';

  // Step 3: Smart context disambiguation (verb vacana agreement + Kartari/Karmani + dative verbs)
  // Prefer a clear Prathama entity whose vacana matches the verb's vacana
  const verbVac = kCand ? kCand.vacana : 0;
  const hasClearPrathama = nodes.some(n =>
    n.role === 'entity' &&
    n.candidates.length > 0 &&
    n.candidates.some(c => c.vibhakti === 0 && c.vacana === verbVac) &&
    !n.candidates.some(c => c.vibhakti === 1 || c.vibhakti === 6)
  );
  for (const n of nodes) {
    if (n.role !== 'entity' || n.candidates.length < 2) continue;
    const idxNomAgree = n.candidates.findIndex(c => c.vibhakti === 0 && c.vacana === verbVac);
    const idxAcc = n.candidates.findIndex(c => c.vibhakti === 1);
    const idxDat = n.candidates.findIndex(c => c.vibhakti === 3);
    const idxLoc = n.candidates.findIndex(c => c.vibhakti === 6);

    // If word ends in -े (locative singular vs neuter/fem dual 1/2, 2/2) and verb is not dual, prefer सप्तमी एकवचन (7/1)!
    if (n.norm.endsWith('े') && idxLoc !== -1 && (hasClearPrathama || verbVac !== 1)) {
      n.selectedCandidateIdx = idxLoc;
    } else if (prayoga === 'Kartari' && hasClearPrathama && idxAcc !== -1 && n.candidates.some(c => c.vibhakti === 0)) {
      n.selectedCandidateIdx = idxAcc;
    } else if (prayoga === 'Kartari' && idxNomAgree === -1 && idxAcc !== -1 && n.candidates[0].vibhakti === 0) {
      // e.g. फलानि (1/3 or 2/3) with singular verb खादति -> must be 2/3 (कर्म)!
      n.selectedCandidateIdx = idxAcc;
    } else if (prayoga === 'Karmani' && idxNomAgree !== -1) {
      n.selectedCandidateIdx = idxNomAgree;
    } else if (kCand && kCand.dhatu && kCand.dhatu.r === 'दा' && idxDat !== -1) {
      // With दा (to give), prefer सम्प्रदान (चतुर्थी) for ambiguous रामाभ्याम् (3/2, 4/2, 5/2)!
      n.selectedCandidateIdx = idxDat;
    }
  }

  // Step 4: Build Semantic Edges
  const edges = [];
  for (const n of nodes) {
    if (n.id === kriyaNode.id) continue;
    const d = deduceEdgeForNode(n, kriyaNode, nodes);
    edges.push({
      id: 'e_' + n.id,
      sourceId: d.sourceId || kriyaNode.id,
      targetId: n.id,
      relation: d.relation,
      isAbhihita: d.isAbhihita,
      source: 'inferred', // 'inferred' | 'override'
      reason: d.reason,
    });
  }

  return {
    rawText,
    rootId: kriyaNode.id,
    nodes,
    edges,
  };
}

/**
 * Recompute an entity's deduced edge after the user overrides its morphology or the verb's Prayoga
 * (unless the user explicitly locked/overrode that edge label).
 */
export function refreshInferredEdges(graph) {
  const kriyaNode = graph.nodes.find(n => n.id === graph.rootId);
  for (const edge of graph.edges) {
    if (edge.source === 'override') continue;
    const targetNode = graph.nodes.find(n => n.id === edge.targetId);
    if (!targetNode) continue;
    const d = deduceEdgeForNode(targetNode, kriyaNode, graph.nodes);
    edge.sourceId = d.sourceId || (kriyaNode ? kriyaNode.id : edge.sourceId);
    edge.relation = d.relation;
    edge.isAbhihita = d.isAbhihita;
    edge.reason = d.reason;
  }
}

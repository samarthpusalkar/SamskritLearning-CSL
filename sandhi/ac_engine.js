/**
 * Pāṇinian Ac-Sandhi (अच्-सन्धि / Vowel Sandhi) Engine, Cheatsheet Data & Quiz Generator
 * ======================================================================================
 * Deterministic rule engine implementing Laghusiddhāntakaumudī Ac-Sandhi:
 *   1. Savarṇa-Dīrgha (6.1.101 अकः सवर्णे दीर्घः)
 *   2. Guṇa           (6.1.87 आद्गुणः + 1.1.51 उरण् रपरः)
 *   3. Vṛddhi         (6.1.88 वृद्धिरेचि)
 *   4. Yaṇ            (6.1.77 इको यणचि)
 *   5. Ayādi          (6.1.78 एचोऽयवायावः)
 *   6. Pūrvarūpa      (6.1.109 एङः पदान्तादति)
 *   7. Pararūpa       (6.1.94 एङि पररूपम् + शकन्ध्वादि वार्त्तिक)
 *   8. Prakṛtibhāva   (6.1.125 प्लुतप्रगृह्या अचि नित्यम् + 1.1.11 ईदूदेद्द्विवचनं प्रगृह्यम् + 1.1.12/14)
 *   9. Lopa Śākalya   (8.3.19 लोपः शाकल्यस्य — optional य्/व् drop at padānta)
 *  10. Vṛddhi Apavāda (6.1.89 एत्येधत्यूठ्सु + 6.1.91 उपसर्गादृति धातौ + वार्त्तिकs)
 */

// ---------------------------------------------------------------------------
// 1. DEVANAGARI VOWEL DECOMPOSITION / RECOMPOSITION UTILITIES
// ---------------------------------------------------------------------------
const INDEPENDENT_VOWELS = new Set(['अ','आ','इ','ई','उ','ऊ','ऋ','ॠ','ऌ','ए','ऐ','ओ','औ']);
const MATRA_TO_VOWEL = {
  'ा': 'आ', 'ि': 'इ', 'ी': 'ई', 'ु': 'उ', 'ू': 'ऊ',
  'ृ': 'ऋ', 'ॄ': 'ॠ', 'ॢ': 'ऌ', 'े': 'ए', 'ै': 'ऐ', 'ो': 'ओ', 'ौ': 'औ',
};
const VOWEL_TO_MATRA = {
  'अ': '', 'आ': 'ा', 'इ': 'ि', 'ई': 'ी', 'उ': 'ु', 'ऊ': 'ू',
  'ऋ': 'ृ', 'ॠ': 'ॄ', 'ऌ': 'ॢ', 'ए': 'े', 'ऐ': 'ै', 'ओ': 'ो', 'औ': 'ौ',
};
const CONSONANTS = new Set([
  'क','ख','ग','घ','ङ','च','छ','ज','झ','ञ','ट','ठ','ड','ढ','ण',
  'त','थ','द','ध','न','प','फ','ब','भ','म','य','र','ल','व','श','ष','स','ह',
]);
const HALANT = '्';

export const VOWEL_INFO = {
  'अ': { group: 'a', len: 'short', ak: true, ik: false, ec: false, en: false },
  'आ': { group: 'a', len: 'long',  ak: true, ik: false, ec: false, en: false },
  'इ': { group: 'i', len: 'short', ak: true, ik: true,  ec: false, en: false },
  'ई': { group: 'i', len: 'long',  ak: true, ik: true,  ec: false, en: false },
  'उ': { group: 'u', len: 'short', ak: true, ik: true,  ec: false, en: false },
  'ऊ': { group: 'u', len: 'long',  ak: true, ik: true,  ec: false, en: false },
  'ऋ': { group: 'r', len: 'short', ak: true, ik: true,  ec: false, en: false },
  'ॠ': { group: 'r', len: 'long',  ak: true, ik: true,  ec: false, en: false },
  'ऌ': { group: 'l', len: 'short', ak: true, ik: true,  ec: false, en: false },
  'ए': { group: 'e', len: 'long',  ak: false, ik: false, ec: true, en: true },
  'ओ': { group: 'o', len: 'long',  ak: false, ik: false, ec: true, en: true },
  'ऐ': { group: 'ai', len: 'long', ak: false, ik: false, ec: true, en: false },
  'औ': { group: 'au', len: 'long', ak: false, ik: false, ec: true, en: false },
};

/**
 * Simple Roman/ITRANS/IAST -> Devanagari normalizer for Quiz typing & Sandhi Lab input.
 * Leaves Devanagari input untouched.
 */
export function romanToDevaSimple(raw) {
  if (!raw) return '';
  const s = raw.trim();
  if (/[\u0900-\u097F]/.test(s)) return s;
  const VOWS = [
    ['aa','आ','ा'], ['A','आ','ा'], ['ā','आ','ा'],
    ['ii','ई','ी'], ['I','ई','ी'], ['ī','ई','ी'],
    ['uu','ऊ','ू'], ['U','ऊ','ू'], ['ū','ऊ','ू'],
    ['RR','ॠ','ॄ'], ['ṝ','ॠ','ॄ'], ['R','ऋ','ृ'], ['ṛ','ऋ','ृ'], ['f','ऋ','ृ'],
    ['L','ऌ','ॢ'], ['ḷ','ऌ','ॢ'],
    ['ai','ऐ','ै'], ['au','औ','ौ'],
    ['a','अ',''], ['i','इ','ि'], ['u','उ','ु'], ['e','ए','े'], ['o','ओ','ो'],
  ];
  const CONS = [
    ['kh','ख'], ['gh','घ'], ['ch','छ'], ['jh','झ'], ['Th','ठ'], ['Dh','ढ'],
    ['th','थ'], ['dh','ध'], ['ph','फ'], ['bh','भ'], ['sh','श'], ['Sh','ष'], ['S','ष'],
    ['~n','ञ'], ['~N','ङ'], ['ng','ङ'], ['nj','ञ'], ['ny','ञ'],
    ['k','क'], ['g','ग'], ['c','च'], ['j','ज'], ['T','ट'], ['D','ड'], ['N','ण'],
    ['ṭh','ठ'], ['ḍh','ढ'], ['ṭ','ट'], ['ḍ','ड'], ['ṇ','ण'], ['ś','श'], ['ṣ','ष'], ['ṅ','ङ'], ['ñ','ञ'],
    ['t','त'], ['d','द'], ['n','न'], ['p','प'], ['b','ब'], ['m','म'],
    ['y','य'], ['r','र'], ['l','ल'], ['v','व'], ['w','व'], ['s','स'], ['h','ह'],
  ];
  let out = '';
  let i = 0;
  let afterCons = false;
  while (i < s.length) {
    const ch = s[i];
    if (ch === ' ' || ch === '+' || ch === '-' || ch === '।' || ch === '.') {
      if (afterCons) { out += HALANT; afterCons = false; }
      out += ch === '.' ? '।' : ch;
      i++; continue;
    }
    if (ch === "'" || ch === '’' || ch === 'ऽ') {
      if (afterCons) { out += HALANT; afterCons = false; }
      out += 'ऽ'; i++; continue;
    }
    if (ch === 'M' || ch === 'ṃ') {
      if (afterCons) afterCons = false;
      out += 'ं'; i++; continue;
    }
    if (ch === 'H' || ch === 'ḥ') {
      if (afterCons) afterCons = false;
      out += 'ः'; i++; continue;
    }
    let matched = false;
    for (const [pat, ind, mat] of VOWS) {
      if (s.startsWith(pat, i)) {
        out += afterCons ? mat : ind;
        afterCons = false;
        i += pat.length;
        matched = true;
        break;
      }
    }
    if (matched) continue;
    for (const [pat, dev] of CONS) {
      if (s.startsWith(pat, i)) {
        if (afterCons) out += HALANT;
        out += dev;
        afterCons = true;
        i += pat.length;
        matched = true;
        break;
      }
    }
    if (!matched) {
      if (afterCons) { out += HALANT; afterCons = false; }
      out += ch; i++;
    }
  }
  if (afterCons) out += HALANT;
  return out;
}

/**
 * Extract the trailing vowel of word1 -> { base, vowel, endsWithConsonant }
 * `base` is the word1 prefix ready to attach either a mātrā (if endsWithConsonant) or an independent vowel/consonant.
 */
export function splitFinalVowel(word) {
  const w = word.trim();
  if (!w) return null;
  const last = w[w.length - 1];
  if (last === HALANT || last === 'ः' || last === 'ं') return null; // Not vowel-ending
  if (MATRA_TO_VOWEL[last]) {
    return { base: w.slice(0, -1), vowel: MATRA_TO_VOWEL[last], afterCons: true };
  }
  if (CONSONANTS.has(last)) {
    return { base: w, vowel: 'अ', afterCons: true };
  }
  if (INDEPENDENT_VOWELS.has(last)) {
    return { base: w.slice(0, -1), vowel: last, afterCons: false };
  }
  return null;
}

/**
 * Extract the leading vowel of word2 -> { vowel, rest }
 */
export function splitInitialVowel(word) {
  const w = word.trim();
  if (!w) return null;
  const first = w[0];
  if (INDEPENDENT_VOWELS.has(first)) {
    return { vowel: first, rest: w.slice(1) };
  }
  return null;
}

/**
 * Attach a replacement syllable/vowel cleanly onto `left.base` (handling halant & mātrā properly).
 */
function joinLeftWith(left, replacement, rightRest) {
  // replacement can be:
  //   - a single vowel: 'आ','इ','ई','उ','ऊ','ऋ','ॠ','ए','ऐ','ओ','औ'
  //   - vowel + consonant cluster: 'अर्','आर्','अल्'
  //   - consonant + vowel: e.g. 'य्'+v2, 'व्'+v2, 'र्'+v2, 'ल्'+v2
  //   - ayadi: 'अय्'+v2, 'अव्'+v2, 'आय्'+v2, 'आव्'+v2
  const first = replacement[0];
  if (INDEPENDENT_VOWELS.has(first)) {
    const tail = replacement.slice(1);
    const head = left.afterCons ? (left.base + VOWEL_TO_MATRA[first]) : (left.base + first);
    return attachTail(head, tail, rightRest);
  }
  // Starts with a consonant (e.g. य् + अ -> य, व् + आ -> वा)
  const prefix = left.afterCons ? (left.base + HALANT) : left.base;
  return attachTail(prefix, replacement, rightRest);
}

function attachTail(head, tail, rightRest) {
  if (!tail) return head + rightRest;
  // If tail ends with a consonant + HALANT + vowel, fold properly (we pass folded strings directly)
  return head + tail + rightRest;
}

function combineConsonantAndVowel(cons, vowel) {
  return cons + VOWEL_TO_MATRA[vowel];
}

// ---------------------------------------------------------------------------
// 2. MASTER AC-SANDHI RULES CATALOG — STRICTLY IN AṢṬĀDHYĀYĪ ORDER!
//    (6.1.77 → 6.1.78 → 6.1.87 → 6.1.88 → 6.1.89/91 → 6.1.94 → 6.1.101 → 6.1.109 → 6.1.125 → 8.3.19)
// ---------------------------------------------------------------------------
export const AC_RULES = [
  {
    id: 'yan',
    order: 1,
    section: '6.1a',
    sectionLabel: 'Adhyāya 6 · Pāda 1 (6.1.77–6.1.78 · Glides: Yaṇ & Ayādi)',
    tier: 'core',
    nameSa: 'यण्-सन्धिः',
    nameEn: 'Yan Sandhi (Semivowel Glide)',
    sutra: 'इको यणचि',
    roman: 'iko yaṇ aci',
    code: '6.1.77',
    padaccheda: [
      { sa: 'इकः', caseRole: '6th (Ṣaṣṭhī)', role: 'target', gloss: 'in place of इक् (इ, उ, ऋ, ऌ)' },
      { sa: 'यण्', caseRole: '1st (Prathamā)', role: 'result', gloss: 'becomes यण् (य्, व्, र्, ल्)' },
      { sa: 'अचि', caseRole: '7th (Saptamī)', role: 'right', gloss: 'before any dissimilar vowel (अच्)' },
    ],
    anuvritti: [
      { word: 'संहितायाम्', from: '6.1.72', role: 'scope', meaning: '7th: in close phonetic junction' },
    ],
    eq: {
      kind: 'target_right',
      target: { vib: '6th · TARGET', sa: 'इकः', sub: 'इ/ई, उ/ऊ, ऋ/ॠ, ऌ' },
      result: { vib: '1st · RESULT', sa: 'यण्', sub: 'य्, व्, र्, ल्' },
      right:  { vib: '7th · RIGHT', sa: 'अचि', sub: 'any dissimilar vowel' },
    },
    formula: 'इ/ई → य् • उ/ऊ → व् • ऋ/ॠ → र् • ऌ → ल्  (before any DISSIMILAR vowel)',
    condition: 'इक् (इ, उ, ऋ, ऌ) + any DISSIMILAR vowel (असवर्ण अच्)',
    mnemonic: 'ONLY the 1st vowel turns into a half-semivowel (i→y, u→v, r→r, l→l); 2nd vowel stays intact!',
    trap: '1) If both vowels are SAME family → दीर्घ (6.1.101), NOT यण्. 2) If word1 is a DUAL ending in ई/ऊ → प्रगृह्य (1.1.11) BLOCKS यण्!',
    color: '#15803D',
    bg: '#F0FDF4',
    examples: [
      { w1: 'इति', w2: 'आदि', res: 'इत्यादि', en: 'and so on (etc.)' },
      { w1: 'यदि', w2: 'अपि', res: 'यद्यपि', en: 'even though' },
      { w1: 'प्रति', w2: 'एकम्', res: 'प्रत्येकम्', en: 'each / every one' },
      { w1: 'सु', w2: 'आगतम्', res: 'स्वागतम्', en: 'welcome' },
      { w1: 'मधु', w2: 'अरिः', res: 'मध्वरिः', en: 'foe of Madhu (Vishnu)' },
      { w1: 'पितृ', w2: 'आज्ञा', res: 'पित्राज्ञा', en: 'father\'s command' },
    ],
  },
  {
    id: 'ayadi',
    order: 2,
    section: '6.1a',
    sectionLabel: 'Adhyāya 6 · Pāda 1 (6.1.77–6.1.78 · Glides: Yaṇ & Ayādi)',
    tier: 'core',
    nameSa: 'अयादि-सन्धिः',
    nameEn: 'Ayadi Sandhi',
    sutra: 'एचोऽयवायावः',
    roman: 'eco \'yavāyāvaḥ',
    code: '6.1.78',
    padaccheda: [
      { sa: 'एचः', caseRole: '6th (Ṣaṣṭhī)', role: 'target', gloss: 'in place of एच् (ए, ओ, ऐ, औ)' },
      { sa: 'अयवायावः', caseRole: '1st (Prathamā)', role: 'result', gloss: 'becomes अय्, अव्, आय्, आव् respectively (1.3.10)' },
    ],
    anuvritti: [
      { word: 'अचि', from: '6.1.77', role: 'right', meaning: '7th: before ANY vowel (carried straight from 6.1.77!)' },
      { word: 'संहितायाम्', from: '6.1.72', role: 'scope', meaning: '7th: in close junction' },
    ],
    eq: {
      kind: 'target_right',
      target: { vib: '6th · TARGET', sa: 'एचः', sub: 'ए, ओ, ऐ, औ' },
      result: { vib: '1st · RESULT', sa: 'अयवायावः', sub: 'अय्, अव्, आय्, आव्' },
      right:  { vib: '7th · RIGHT', sa: 'अचि', sub: 'any vowel', from: '6.1.77' },
    },
    formula: 'ए → अय् • ओ → अव् • ऐ → आय् • औ → आव्  (before ANY vowel)',
    condition: 'एच् (ए, ओ, ऐ, औ) followed by ANY vowel (अच्)',
    mnemonic: '1-stroke (ए, ओ) → short अय्, अव्; 2-stroke (ऐ, औ) → long आय्, आव्! 2nd vowel stays intact!',
    trap: 'At word-end (पदान्त), ए/ओ + short अ is overridden by पूर्वरूप (6.1.109: वने + अस्मिन् = वनेऽस्मिन्, NOT वनयस्मिन्)!',
    color: '#7C3AED',
    bg: '#F5F3FF',
    examples: [
      { w1: 'ने', w2: 'अनम्', res: 'नयनम्', en: 'eye (leading)' },
      { w1: 'शे', w2: 'अनम्', res: 'शयनम्', en: 'sleeping / bed' },
      { w1: 'भो', w2: 'अति', res: 'भवति', en: 'becomes / is' },
      { w1: 'पो', w2: 'अनः', res: 'पवनः', en: 'wind (purifier)' },
      { w1: 'नै', w2: 'अकः', res: 'नायकः', en: 'leader / hero' },
      { w1: 'पौ', w2: 'अकः', res: 'पावकः', en: 'fire (purifier)' },
    ],
  },
  {
    id: 'guna',
    order: 3,
    section: '6.1b',
    sectionLabel: 'Adhyāya 6 · Pāda 1 (6.1.84 एकः पूर्वपरयोः · Ekādeśa: Guṇa, Vṛddhi, Pararūpa, Dīrgha, Pūrvarūpa)',
    tier: 'core',
    nameSa: 'गुण-सन्धिः',
    nameEn: 'Guna Sandhi',
    sutra: 'आद्गुणः (+ उरण् रपरः १.१.५१)',
    roman: 'ād guṇaḥ',
    code: '6.1.87',
    padaccheda: [
      { sa: 'आत्', caseRole: '5th (Pañcamī)', role: 'left', gloss: 'after अ / आ (अवर्ण)' },
      { sa: 'गुणः', caseRole: '1st (Prathamā)', role: 'result', gloss: 'single Guṇa substitute (ए / ओ / अर् / अल्)' },
    ],
    anuvritti: [
      { word: 'एकः पूर्वपरयोः', from: '6.1.84', role: 'result', meaning: '1st/6th: ONE single replacement for BOTH vowels!' },
      { word: 'अचि', from: '6.1.77', role: 'right', meaning: '7th: before a following dissimilar vowel' },
    ],
    eq: {
      kind: 'merge',
      left:   { vib: '5th · LEFT', sa: 'आत्', sub: 'अ / आ' },
      right:  { vib: '7th · RIGHT', sa: 'अचि', sub: 'इ/ई, उ/ऊ, ऋ/ॠ, ऌ', from: '6.1.77' },
      result: { vib: '1st · ONE RESULT', sa: 'गुणः', sub: 'ए, ओ, अर्, अल्', from: '6.1.84' },
    },
    formula: 'अ/आ + इ/ई → ए • अ/आ + उ/ऊ → ओ • अ/आ + ऋ/ॠ → अर् • अ/आ + ऌ → अल्',
    condition: 'अ / आ followed by dissimilar इक् (इ/ई, उ/ऊ, ऋ/ॠ, ऌ)',
    mnemonic: 'a/aa + i → e (1 stroke), + u → o (1 stroke), + r → ar, + l → al! Notice 6.1.84 starts SINGLE-replacement (एकादेश) here!',
    trap: 'Overridden by वृद्धि (6.1.91) when an अ-ending उपसर्ग meets an ऋ-initial धातु (प्र + ऋच्छति = प्रार्च्छति, NOT प्रर्च्छति!).',
    color: '#1D4ED8',
    bg: '#EFF6FF',
    examples: [
      { w1: 'उप', w2: 'इन्द्रः', res: 'उपेन्द्रः', en: 'Upendra (Vishnu)' },
      { w1: 'महा', w2: 'ईशः', res: 'महेशः', en: 'great lord (Shiva)' },
      { w1: 'सूर्य', w2: 'उदयः', res: 'सूर्योदयः', en: 'sunrise' },
      { w1: 'गङ्गा', w2: 'उदकम्', res: 'गङ्गोदकम्', en: 'Ganga water' },
      { w1: 'देव', w2: 'ऋषिः', res: 'देवर्षिः', en: 'divine sage' },
      { w1: 'तव', w2: 'ऌकारः', res: 'तवल्कारः', en: 'your letter l' },
    ],
  },
  {
    id: 'vrddhi',
    order: 4,
    section: '6.1b',
    sectionLabel: 'Adhyāya 6 · Pāda 1 (6.1.84 एकः पूर्वपरयोः · Ekādeśa: Guṇa, Vṛddhi, Pararūpa, Dīrgha, Pūrvarūpa)',
    tier: 'core',
    nameSa: 'वृद्धि-सन्धिः',
    nameEn: 'Vriddhi Sandhi',
    sutra: 'वृद्धिरेचि',
    roman: 'vṛddhir eci',
    code: '6.1.88',
    padaccheda: [
      { sa: 'वृद्धिः', caseRole: '1st (Prathamā)', role: 'result', gloss: 'single Vṛddhi substitute (ऐ / औ)' },
      { sa: 'एचि', caseRole: '7th (Saptamī)', role: 'right', gloss: 'when followed by एच् (ए, ऐ, ओ, औ)' },
    ],
    anuvritti: [
      { word: 'आत्', from: '6.1.87', role: 'left', meaning: '5th: after अ / आ (carried straight from 6.1.87!)' },
      { word: 'एकः पूर्वपरयोः', from: '6.1.84', role: 'result', meaning: '1st/6th: single replacement for both vowels' },
    ],
    eq: {
      kind: 'merge',
      left:   { vib: '5th · LEFT', sa: 'आत्', sub: 'अ / आ', from: '6.1.87' },
      right:  { vib: '7th · RIGHT', sa: 'एचि', sub: 'ए, ऐ, ओ, औ' },
      result: { vib: '1st · ONE RESULT', sa: 'वृद्धिः', sub: 'ऐ / औ', from: '6.1.84' },
    },
    formula: 'अ/आ + ए/ऐ → ऐ • अ/आ + ओ/औ → औ',
    condition: 'अ / आ followed by एच् (ए, ऐ, ओ, औ)',
    mnemonic: 'a/aa + any e/ai → ai (2 strokes on top); a/aa + any o/au → au (2 strokes)!',
    trap: 'Watch out for उपसर्ग + verb starting with ए/ओ (प्र + एजते = प्रेजते is पररूप 6.1.94, NOT वृद्धि — EXCEPT उप + एति = उपैति by 6.1.89!).',
    color: '#B45309',
    bg: '#FFFBEB',
    examples: [
      { w1: 'तथा', w2: 'एव', res: 'तथैव', en: 'just so / similarly' },
      { w1: 'एक', w2: 'एकम्', res: 'एकैकम्', en: 'one by one' },
      { w1: 'देव', w2: 'ऐश्वर्यम्', res: 'देवैश्वर्यम्', en: 'divine sovereignty' },
      { w1: 'जल', w2: 'ओघः', res: 'जलौघः', en: 'flood of water' },
      { w1: 'महा', w2: 'औषधम्', res: 'महौषधम्', en: 'great medicine' },
      { w1: 'सदा', w2: 'एव', res: 'सदैव', en: 'always' },
    ],
  },
  {
    id: 'vrddhi_apavada',
    order: 5,
    section: '6.1b',
    sectionLabel: 'Adhyāya 6 · Pāda 1 (6.1.84 एकः पूर्वपरयोः · Ekādeśa: Guṇa, Vṛddhi, Pararūpa, Dīrgha, Pūrvarūpa)',
    tier: 'apavada',
    nameSa: 'वृद्धि-अपवादाः (एत्येधत्यूठ्सु / उपसर्गादृति)',
    nameEn: 'Special Vriddhi Overrides (Apavadas)',
    sutra: 'एत्येधत्यूठ्सु (६.१.८९) • उपसर्गादृति धातौ (६.१.९१)',
    roman: 'ety-edhaty-ūṭhsu / upasargād ṛti dhātau',
    code: '6.1.89',
    padaccheda: [
      { sa: 'एति-एधति-ऊठ्सु', caseRole: '7th (Saptamī)', role: 'right', gloss: '6.1.89: before एति (इण्), एधते (एध्), or ऊठ्' },
      { sa: 'उपसर्गात्', caseRole: '5th (Pañcamī)', role: 'left', gloss: '6.1.91: after an अ-ending Upasarga (प्र, उप...)' },
      { sa: 'ऋति धातौ', caseRole: '7th (Saptamī)', role: 'right', gloss: '6.1.91: before an ऋ-initial Dhātu (ऋच्छति...)' },
    ],
    anuvritti: [
      { word: 'आत्', from: '6.1.87', role: 'left', meaning: '5th: after अ / आ' },
      { word: 'वृद्धिः', from: '6.1.88', role: 'result', meaning: '1st: single Vṛddhi (ऐ / औ / आर् — carried straight from 6.1.88!)' },
      { word: 'एकः पूर्वपरयोः', from: '6.1.84', role: 'result', meaning: '1st/6th: single replacement' },
    ],
    eq: {
      kind: 'merge',
      left:   { vib: '5th · LEFT', sa: 'आत् / उपसर्गात्', sub: 'अ / आ (or प्र, उप...)', from: '6.1.87' },
      right:  { vib: '7th · RIGHT', sa: 'एति / एधते / ऋति', sub: 'एति, एधते, ऊठ्, ऋ-धातु' },
      result: { vib: '1st · ONE RESULT', sa: 'वृद्धिः', sub: 'ऐ, औ, आर्', from: '6.1.88' },
    },
    formula: 'उप+एति → उपैति • उप+एधते → उपैधते • प्र+ऋच्छति → प्रार्च्छति • अक्ष+ऊहिनी → अक्षौहिणी',
    condition: 'Specific high-frequency overrides where Vṛddhi (ऐ/औ/आर्) defeats Guṇa (6.1.87) & Pararūpa (6.1.94)',
    mnemonic: '4 exam favorites: उपैति (eti), उपैधते (edhati), प्रार्च्छति (prefix + r-verb), अक्षौहिणी / प्रौढः / स्वैरम्!',
    trap: 'Notice प्र + ऋच्छति = प्रार्च्छति (LONG आ + र् — Vṛddhi), whereas देव + ऋषिः = देवर्षिः (SHORT अ + र् — Guṇa)!',
    color: '#9333EA',
    bg: '#FAF5FF',
    examples: [
      { w1: 'उप', w2: 'एति', res: 'उपैति', en: 'approaches (6.1.89 overrides Pararūpa!)' },
      { w1: 'उप', w2: 'एधते', res: 'उपैधते', en: 'prospers / grows (6.1.89)' },
      { w1: 'प्र', w2: 'ऋच्छति', res: 'प्रार्च्छति', en: 'goes forth / attains (6.1.91)' },
      { w1: 'अक्ष', w2: 'ऊहिनी', res: 'अक्षौहिणी', en: 'army division (वार्त्तिक 6.1.89)' },
      { w1: 'प्र', w2: 'ऊढः', res: 'प्रौढः', en: 'mature / grown (प्रादूहोढोढ्येषैष्येषु)' },
      { w1: 'स्व', w2: 'ईरः', res: 'स्वैरः', en: 'self-willed / free (स्वादीरेरिणोः)' },
    ],
  },
  {
    id: 'pararupa',
    order: 6,
    section: '6.1b',
    sectionLabel: 'Adhyāya 6 · Pāda 1 (6.1.84 एकः पूर्वपरयोः · Ekādeśa: Guṇa, Vṛddhi, Pararūpa, Dīrgha, Pūrvarūpa)',
    tier: 'boundary',
    nameSa: 'पररूप-सन्धिः',
    nameEn: 'Pararupa (Second-Vowel Absorption)',
    sutra: 'एङि पररूपम् (+ शकन्ध्वादि वार्त्तिक)',
    roman: 'eṅi pararūpam',
    code: '6.1.94',
    padaccheda: [
      { sa: 'एङि', caseRole: '7th (Saptamī)', role: 'right', gloss: 'before ए / ओ (एङ्)' },
      { sa: 'पररूपम्', caseRole: '1st (Prathamā)', role: 'result', gloss: 'single replacement takes the FOLLOWING vowel\'s form!' },
    ],
    anuvritti: [
      { word: 'उपसर्गात्', from: '6.1.91', role: 'left', meaning: '5th: after an अ-ending Upasarga (प्र, उप...)' },
      { word: 'धातौ', from: '6.1.91', role: 'right', meaning: '7th: before an ए/ओ-initial verb (Dhātu)' },
      { word: 'एकः पूर्वपरयोः', from: '6.1.84', role: 'result', meaning: '1st/6th: single replacement' },
    ],
    eq: {
      kind: 'merge',
      left:   { vib: '5th · LEFT', sa: 'उपसर्गात्', sub: 'अ-prefix (प्र, उप...)', from: '6.1.91' },
      right:  { vib: '7th · RIGHT', sa: 'एङि धातौ', sub: 'verb starting ए / ओ' },
      result: { vib: '1st · ONE RESULT', sa: 'पररूपम्', sub: '2nd vowel wins (ए / ओ)' },
    },
    formula: 'अ-उपसर्ग + ए/ओ-धातु → ए / ओ (NOT ऐ/औ!)',
    condition: 'Upasarga ending in अ (प्र, उप, अप…) + verb starting with ए or ओ',
    mnemonic: 'Anuvṛtti magic: `एङि पररूपम्` is only 2 words because `उपसर्गात्` and `धातौ` flow right down from `6.1.91`! Prefix-a + Verb-e/o → 2nd vowel wins (`प्रेजते`, `उपोषति`)!',
    trap: 'Two famous verbs resist Pararupa and take Vṛddhi (6.1.89): इण् (उप + एति = उपैति) and एध् (उप + एधते = उपैधते)!',
    color: '#0F766E',
    bg: '#F0FDFA',
    examples: [
      { w1: 'प्र', w2: 'एजते', res: 'प्रेजते', en: 'trembles / shines forth' },
      { w1: 'उप', w2: 'ओषति', res: 'उपोषति', en: 'burns near / fasts' },
      { w1: 'प्र', w2: 'ओषति', res: 'प्रोषति', en: 'burns thoroughly' },
      { w1: 'शक', w2: 'अन्धुः', res: 'शकन्धुः', en: 'well of the Shakas (शकन्ध्वादि)' },
      { w1: 'मनस्', w2: 'ईषा', res: 'मनीषा', en: 'intellect / wisdom (शकन्ध्वादि)' },
      { w1: 'पतत्', w2: 'अञ्जलिः', res: 'पतञ्जलिः', en: 'Patanjali (शकन्ध्वादि)' },
    ],
  },
  {
    id: 'dirgha',
    order: 7,
    section: '6.1b',
    sectionLabel: 'Adhyāya 6 · Pāda 1 (6.1.84 एकः पूर्वपरयोः · Ekādeśa: Guṇa, Vṛddhi, Pararūpa, Dīrgha, Pūrvarūpa)',
    tier: 'core',
    nameSa: 'सवर्णदीर्घ-सन्धिः',
    nameEn: 'Savarna Dirgha (Homogeneous Lengthening)',
    sutra: 'अकः सवर्णे दीर्घः',
    roman: 'akaḥ savarṇe dīrghaḥ',
    code: '6.1.101',
    padaccheda: [
      { sa: 'अकः', caseRole: '5th (Pañcamī)', role: 'left', gloss: 'after अक् (अ, इ, उ, ऋ, ऌ — short or long)' },
      { sa: 'सवर्णे', caseRole: '7th (Saptamī)', role: 'right', gloss: 'before a homogeneous (same-family) vowel' },
      { sa: 'दीर्घः', caseRole: '1st (Prathamā)', role: 'result', gloss: 'single LONG vowel (आ, ई, ऊ, ॠ)' },
    ],
    anuvritti: [
      { word: 'अचि', from: '6.1.77', role: 'right', meaning: '7th: vowel' },
      { word: 'एकः पूर्वपरयोः', from: '6.1.84', role: 'result', meaning: '1st/6th: single replacement for both vowels' },
    ],
    eq: {
      kind: 'merge',
      left:   { vib: '5th · LEFT', sa: 'अकः', sub: 'अ/आ, इ/ई, उ/ऊ, ऋ/ॠ, ऌ' },
      right:  { vib: '7th · RIGHT', sa: 'सवर्णे', sub: 'same-family vowel' },
      result: { vib: '1st · ONE RESULT', sa: 'दीर्घः', sub: 'आ, ई, ऊ, ॠ', from: '6.1.84' },
    },
    formula: 'अ/आ + अ/आ → आ • इ/ई + इ/ई → ई • उ/ऊ + उ/ऊ → ऊ • ऋ/ॠ + ऋ/ॠ → ॠ',
    condition: 'अक् (अ, इ, उ, ऋ — short or long) + same-family vowel (सवर्ण)',
    mnemonic: 'Same family meets same family → merges into ONE LONG vowel (दीर्घ)! Notice 6.1.101 sits AFTER 6.1.77/87, so it overrides Yaṇ & Guṇa whenever vowels match!',
    trap: 'Only applies to अक् (अ, इ, उ, ऋ). NEVER to ए/ऐ/ओ/औ! (e.g. ए + ए is अयादि, NOT दीर्घ!)',
    color: '#0E7490',
    bg: '#ECFEFF',
    examples: [
      { w1: 'देव', w2: 'आलयः', res: 'देवालयः', en: 'abode of gods (temple)' },
      { w1: 'विद्या', w2: 'अर्थी', res: 'विद्यार्थी', en: 'seeker of knowledge (student)' },
      { w1: 'कवि', w2: 'इन्द्रः', res: 'कवीन्द्रः', en: 'king of poets' },
      { w1: 'नदी', w2: 'ईशः', res: 'नदीशः', en: 'lord of rivers (ocean)' },
      { w1: 'भानु', w2: 'उदयः', res: 'भानूदयः', en: 'sunrise' },
      { w1: 'पितृ', w2: 'ऋणम्', res: 'पितॄणम्', en: 'debt to ancestors' },
    ],
  },
  {
    id: 'purvarupa',
    order: 8,
    section: '6.1b',
    sectionLabel: 'Adhyāya 6 · Pāda 1 (6.1.84 एकः पूर्वपरयोः · Ekādeśa: Guṇa, Vṛddhi, Pararūpa, Dīrgha, Pūrvarūpa)',
    tier: 'boundary',
    nameSa: 'पूर्वरूप-सन्धिः',
    nameEn: 'Purvarupa (Avagraha Elision)',
    sutra: 'एङः पदान्तादति',
    roman: 'eṅaḥ padāntād ati',
    code: '6.1.109',
    padaccheda: [
      { sa: 'एङः पदान्तात्', caseRole: '5th (Pañcamī)', role: 'left', gloss: 'after word-final ए / ओ (पदान्त एङ्)' },
      { sa: 'अति', caseRole: '7th (Saptamī)', role: 'right', gloss: 'before strictly SHORT अ (अत् = तपरकरण 1.1.70!)' },
    ],
    anuvritti: [
      { word: 'पूर्वः', from: '6.1.107', role: 'result', meaning: '1st: single replacement takes the PRECEDING vowel\'s form (ए / ओ)!' },
      { word: 'एकः पूर्वपरयोः', from: '6.1.84', role: 'result', meaning: '1st/6th: single replacement' },
    ],
    eq: {
      kind: 'merge',
      left:   { vib: '5th · LEFT', sa: 'एङः पदान्तात्', sub: 'word-final ए / ओ' },
      right:  { vib: '7th · RIGHT', sa: 'अति', sub: 'strictly short अ' },
      result: { vib: '1st · ONE RESULT', sa: 'पूर्वः', sub: '1st vowel wins (एऽ / ओऽ)', from: '6.1.107' },
    },
    formula: 'पदान्त ए + अ → एऽ • पदान्त ओ + अ → ओऽ',
    condition: 'Word-final (पदान्त) ए or ओ followed strictly by SHORT अ',
    mnemonic: 'Word ends in e/o + next word starts with short "a" → first vowel wins & "a" turns into Avagraha (ऽ)! Notice `अति` has `त्` (तपर) so it ONLY catches SHORT अ!',
    trap: 'ONLY for SHORT अ! If word2 starts with आ/इ/उ (e.g. वने + आगतः), पूर्वरूप does NOT apply → अयादि + लोपः शाकल्यस्य!',
    color: '#9F1239',
    bg: '#FFF1F2',
    examples: [
      { w1: 'हरे', w2: 'अव', res: 'हरेऽव', en: 'O Hari, protect!' },
      { w1: 'विष्णो', w2: 'अव', res: 'विष्णोऽव', en: 'O Vishnu, protect!' },
      { w1: 'वने', w2: 'अस्मिन्', res: 'वनेऽस्मिन्', en: 'in this forest' },
      { w1: 'ते', w2: 'अपि', res: 'तेऽपि', en: 'they also' },
      { w1: 'को', w2: 'अपि', res: 'कोऽपि', en: 'someone / anyone' },
      { w1: 'ग्रामे', w2: 'अत्र', res: 'ग्रामेऽत्र', en: 'here in the village' },
    ],
  },
  {
    id: 'prakritibhava',
    order: 9,
    section: '6.1c',
    sectionLabel: 'Adhyāya 6 · Pāda 1 (6.1.125 · Prakṛtibhāva / Frozen Hiatus)',
    tier: 'boundary',
    nameSa: 'प्रकृतिभावः (प्रगृह्य-सन्धिः)',
    nameEn: 'Prakritibhava (No Sandhi — Frozen Hiatus)',
    sutra: 'प्लुतप्रगृह्या अचि नित्यम् (६.१.१२५) + ईदूदेद्द्विवचनं प्रगृह्यम् (१.१.११)',
    roman: 'pluta-pragṛhyā aci nityam',
    code: '6.1.125',
    padaccheda: [
      { sa: 'प्लुतप्रगृह्याः', caseRole: '1st (Prathamā)', role: 'target', gloss: 'Pluta vowels & Pragṛhya words (1.1.11–14)' },
      { sa: 'अचि', caseRole: '7th (Saptamī)', role: 'right', gloss: 'before ANY vowel' },
      { sa: 'नित्यम्', caseRole: 'Avyaya', role: 'mod', gloss: 'OBLIGATORILY (always frozen!)' },
    ],
    anuvritti: [
      { word: 'प्रकृत्या', from: '6.1.115', role: 'result', meaning: '3rd: remain in their natural unmerged state (NO sandhi!)' },
    ],
    eq: {
      kind: 'target_right',
      blocked: true,
      modLabel: 'नित्यम् · NO SANDHI',
      target: { vib: '1st · TARGET', sa: 'प्लुत-प्रगृह्याः', sub: 'dual ई/ऊ/ए, अमी, 1-vowel' },
      result: { vib: 'प्रकृत्या', sa: 'UNCHANGED', sub: 'stays separate (no merge!)', from: '6.1.115' },
      right:  { vib: '7th · RIGHT', sa: 'अचि', sub: 'any vowel' },
    },
    formula: 'Dual ई/ऊ/ए + अच् → NO CHANGE! • अमी + अच् → NO CHANGE! • 1-vowel निपात (इ/उ/ओ) + अच् → NO CHANGE!',
    condition: 'Pragṛhya word (Dual ending in ई/ऊ/ए, अमी, single-vowel nipāta except आङ्, or Pluta vowel) + any vowel',
    mnemonic: 'DUAL ई-ऊ-ए (हरी, विष्णू, गङ्गे, फले) + vowel = FREEZE! Zero sandhi allowed!',
    trap: 'Beginners accidentally apply यण्/अयादि/पूर्वरूप to duals (writing हर्रेतौ or फलेऽत्र instead of हरी एतौ, फले अत्र)! Always check if word1 is DUAL!',
    color: '#475569',
    bg: '#F1F5F9',
    examples: [
      { w1: 'हरी', w2: 'एतौ', res: 'हरी एतौ', en: 'these two Haris (dual ई — 1.1.11)' },
      { w1: 'विष्णू', w2: 'इमौ', res: 'विष्णू इमौ', en: 'these two Vishnus (dual ऊ — 1.1.11)' },
      { w1: 'गङ्गे', w2: 'अमू', res: 'गङ्गे अमू', en: 'those two Gangas (dual ए — 1.1.11)' },
      { w1: 'फले', w2: 'अत्र', res: 'फले अत्र', en: 'two fruits here (dual ए blocks 6.1.109!)' },
      { w1: 'अमी', w2: 'ईशाः', res: 'अमी ईशाः', en: 'those lords (अदसो मात् — 1.1.12)' },
      { w1: 'इ', w2: 'इन्द्रः', res: 'इ इन्द्रः', en: 'O Indra! (single-vowel nipāta — 1.1.14)' },
    ],
  },
  {
    id: 'shakalya',
    order: 10,
    section: '8.3',
    sectionLabel: 'Adhyāya 8 · Pāda 3 (Tripādī · 8.3.19 Padānta Glide Drop)',
    tier: 'boundary',
    nameSa: 'लोपः शाकल्यस्य (यकार-वकार-लोपः)',
    nameEn: 'Lopa Shakalyasya (Optional y/v Drop)',
    sutra: 'लोपः शाकल्यस्य (+ पूर्वत्रासिद्धम् ८.२.१)',
    roman: 'lopaḥ śākalyasya',
    code: '8.3.19',
    padaccheda: [
      { sa: 'लोपः', caseRole: '1st (Prathamā)', role: 'result', gloss: 'elision / drop (of य् / व्)' },
      { sa: 'शाकल्यस्य', caseRole: '6th (Respect)', role: 'mod', gloss: 'according to Śākalya (makes it OPTIONAL!)' },
    ],
    anuvritti: [
      { word: 'व्योः', from: '8.3.18', role: 'target', meaning: '6th: of word-final व् and य् (from 8.3.18 व्योर्लघुप्रयत्नतरः शाकटायनस्य)' },
      { word: 'भोभगोअघोअपूर्वस्य', from: '8.3.17', role: 'left', meaning: '6th: preceded by अ / आ (or भो/भगो/अघो)' },
      { word: 'अशि', from: '8.3.17', role: 'right', meaning: '7th: before अश् (any vowel or हश्: Cols 3–5 + ह्/य्/व्/र्/ल्)' },
      { word: 'पदस्य', from: '8.1.16', role: 'scope', meaning: '6th: at word-end' },
    ],
    eq: {
      kind: 'left_target_right',
      optional: true,
      modLabel: 'शाकल्यस्य · Optional',
      left:   { vib: '6th · LEFT-CONTEXT', sa: 'अपूर्वस्य', sub: 'preceded by अ / आ', from: '8.3.17' },
      target: { vib: '6th · TARGET', sa: 'व्योः (पदस्य)', sub: 'word-final य् / व्', from: '8.3.18' },
      result: { vib: '1st · RESULT', sa: 'लोपः', sub: 'drops (∅ · no re-sandhi!)' },
      right:  { vib: '7th · RIGHT', sa: 'अशि', sub: 'vowel or Cols 3–5 + ह्/य्/व्/र्/ल्', from: '8.3.17' },
    },
    formula: 'पदान्त अ/आ + य्/व् + अच् → optional drop of य्/व् (NO re-sandhi!)',
    condition: 'After अयादि at word-end (when 2nd vowel is NOT short अ after ए/ओ), final य्/व् optionally drops!',
    mnemonic: 'hare + iha → haray iha → hara iha (y drops & stays separate — NEVER re-merge into hareha because 8.3.19 is inside the Tripādī 8.2.1!)',
    trap: 'Do NOT apply गुण/दीर्घ after dropping य्/व्! Because 8.3.19 is in the Tripādī (8.2–8.4), it is invisible to earlier 6.1 sandhi rules (8.2.1 पूर्वत्रासिद्धम्)!',
    color: '#8C4A22',
    bg: '#F7ECE2',
    examples: [
      { w1: 'हरे', w2: 'इह', res: 'हर इह / हरयिह', en: 'O Hari, here' },
      { w1: 'विष्णो', w2: 'इह', res: 'विष्ण इह / विष्णविह', en: 'O Vishnu, here' },
      { w1: 'तस्मै', w2: 'अददात्', res: 'तस्मा अददात् / तस्मायददात्', en: 'gave to him' },
      { w1: 'तौ', w2: 'अत्र', res: 'ता अत्र / तावत्र', en: 'those two here' },
      { w1: 'श्रियै', w2: 'उद्यतः', res: 'श्रिया उद्यतः / श्रियायुद्यतः', en: 'striving for prosperity' },
    ],
  },
];

export function getRuleById(id) {
  return AC_RULES.find(r => r.id === id) || AC_RULES[0];
}

// ---------------------------------------------------------------------------
// 3. DETERMINISTIC AC-SANDHI SOLVER (FOR LIVE LAB + GENERATOR + VERIFICATION)
// ---------------------------------------------------------------------------
const SPECIAL_PAIRS = {
  'उप|एति': { res: 'उपैति', ruleId: 'vrddhi_apavada', sutra: '६.१.८९ एत्येधत्यूठ्सु', formula: 'अ + ए → ऐ (Vṛddhi)', why: 'Overrules पररूप (6.1.94) specifically for root इण् (एति)!' },
  'प्र|एति': { res: 'प्रैति', ruleId: 'vrddhi_apavada', sutra: '६.१.८९ एत्येधत्यूठ्सु', formula: 'अ + ए → ऐ (Vṛddhi)', why: 'Overrules पररूप (6.1.94) specifically for root इण् (एति)!' },
  'उप|एधते': { res: 'उपैधते', ruleId: 'vrddhi_apavada', sutra: '६.१.८९ एत्येधत्यूठ्सु', formula: 'अ + ए → ऐ (Vṛddhi)', why: 'Overrules पररूप (6.1.94) specifically for root एध्!' },
  'प्र|ऋच्छति': { res: 'प्रार्च्छति', ruleId: 'vrddhi_apavada', sutra: '६.१.९१ उपसर्गादृति धातौ', formula: 'अ + ऋ → आर् (Vṛddhi)', why: 'अ-ending उपसर्ग + ऋ-initial धातु takes Vṛddhi आर् instead of Guṇa अर्!' },
  'उप|ऋच्छति': { res: 'उपार्च्छति', ruleId: 'vrddhi_apavada', sutra: '६.१.९१ उपसर्गादृति धातौ', formula: 'अ + ऋ → आर् (Vṛddhi)', why: 'अ-ending उपसर्ग + ऋ-initial धातु takes Vṛddhi आर् instead of Guṇa अर्!' },
  'अक्ष|ऊहिनी': { res: 'अक्षौहिणी', ruleId: 'vrddhi_apavada', sutra: 'वार्त्तिक (अक्षादूहिन्यामुपसंख्यानम्)', formula: 'अ + ऊ → औ (Vṛddhi)', why: 'Special Vārttika under 6.1.89 overrides Guṇa (अक्षोहिनी is wrong!).' },
  'प्र|ऊढः': { res: 'प्रौढः', ruleId: 'vrddhi_apavada', sutra: 'वार्त्तिक (प्रादूहोढोढ्येषैष्येषु)', formula: 'अ + ऊ → औ (Vṛddhi)', why: 'Vārttika under 6.1.89 forces Vṛddhi after प्र + ऊढ!' },
  'प्र|ऊहः': { res: 'प्रौहः', ruleId: 'vrddhi_apavada', sutra: 'वार्त्तिक (प्रादूहोढोढ्येषैष्येषु)', formula: 'अ + ऊ → औ (Vṛddhi)', why: 'Vārttika under 6.1.89 forces Vṛddhi after प्र + ऊह!' },
  'स्व|ईरः': { res: 'स्वैरः', ruleId: 'vrddhi_apavada', sutra: 'वार्त्तिक (स्वादीरेरिणोः)', formula: 'अ + ई → ऐ (Vṛddhi)', why: 'Special Vārttika overrides Guṇa (स्वेरः is wrong!).' },
  'सुख|ऋतः': { res: 'सुखार्तः', ruleId: 'vrddhi_apavada', sutra: 'वार्त्तिक (ऋते च तृतीयासमासे)', formula: 'अ + ऋ → आर् (Vṛddhi)', why: 'Tṛtīyā-samāsa with ऋत takes Vṛddhi आर्!' },
  'शक|अन्धुः': { res: 'शकन्धुः', ruleId: 'pararupa', sutra: 'वार्त्तिक (शकन्ध्वादिषु पररूपं वाच्यम्)', formula: 'अ + अ → अ (Pararūpa)', why: 'शकन्ध्वादि Gaṇa takes पररूप instead of सवर्णदीर्घ!' },
  'कर्क|अन्धुः': { res: 'कर्कन्धुः', ruleId: 'pararupa', sutra: 'वार्त्तिक (शकन्ध्वादिषु पररूपं वाच्यम्)', formula: 'अ + अ → अ (Pararūpa)', why: 'शकन्ध्वादि Gaṇa takes पररूप instead of सवर्णदीर्घ!' },
  'मनस्|ईषा': { res: 'मनीषा', ruleId: 'pararupa', sutra: 'वार्त्तिक (शकन्ध्वादिषु पररूपं वाच्यम्)', formula: 'अस् + ई → ई (Pararūpa)', why: 'शकन्ध्वादि drops टि (अस्) before ई → मनीषा!' },
  'पतत्|अञ्जलिः': { res: 'पतञ्जलिः', ruleId: 'pararupa', sutra: 'वार्त्तिक (शकन्ध्वादिषु पररूपं वाच्यम्)', formula: 'अत् + अ → अ (Pararūpa)', why: 'शकन्ध्वादि drops टि (अत्) before अ → पतञ्जलिः!' },
};

const UPASARGA_A_SET = new Set(['प्र', 'अप', 'उप', 'अव', 'परा']);
const PRAGRHYA_DUAL_WORDS = new Set(['हरी', 'विष्णू', 'गङ्गे', 'लते', 'फले', 'कवी', 'गुरु', 'गुरू', 'नद्यौ', 'रमे', 'बाले', 'सीते', 'वने', 'पुस्तके', 'अमी']);

/**
 * Compute exact Pāṇinian Ac-Sandhi for `word1 + word2`.
 * Options:
 *   - isPadanta (default true): word-boundary (enables 6.1.109 Pūrvarūpa & 8.3.19 Śākalya)
 *   - isDualPragrhya (default false): force 1.1.11 dual pragṛhya check
 *   - isUpasargaDhatu (default false): force 6.1.94 Pararūpa / 6.1.91 Vṛddhi check
 */
export function applyAcSandhi(rawW1, rawW2, opts = {}) {
  const w1 = romanToDevaSimple(rawW1).trim();
  const w2 = romanToDevaSimple(rawW2).trim();
  const isPadanta = opts.isPadanta !== false;
  const isDualPragrhya = !!opts.isDualPragrhya;
  const isUpasargaDhatu = !!opts.isUpasargaDhatu;

  if (!w1 || !w2) return { ok: false, error: 'Enter both Word 1 and Word 2.' };

  // Check curated exact special Apavādas first
  const spKey = `${w1}|${w2}`;
  if (SPECIAL_PAIRS[spKey]) {
    const sp = SPECIAL_PAIRS[spKey];
    const left = splitFinalVowel(w1);
    const right = splitInitialVowel(w2);
    return {
      ok: true,
      w1, w2,
      v1: left?.vowel || '—',
      v2: right?.vowel || '—',
      result: sp.res,
      alternates: [],
      ruleId: sp.ruleId,
      sutra: sp.sutra,
      formula: sp.formula,
      explanation: sp.why,
      overriddenRule: 'General Guṇa / Pararūpa / Dīrgha overridden by specific Apavāda',
    };
  }

  const left = splitFinalVowel(w1);
  const right = splitInitialVowel(w2);
  if (!left) {
    return { ok: false, error: `"${w1}" does not end in a vowel (अच्). For Ac-Sandhi, Word 1 must end in a vowel (not हलन्त/विसर्ग/अनुस्वार).` };
  }
  if (!right) {
    return { ok: false, error: `"${w2}" does not start with a vowel (अच्). For Ac-Sandhi, Word 2 must start with a vowel.` };
  }

  const v1 = left.vowel;
  const v2 = right.vowel;
  const i1 = VOWEL_INFO[v1];
  const i2 = VOWEL_INFO[v2];

  // Priority 1: Pragṛhya / Prakṛtibhāva (6.1.125 + 1.1.11 / 1.1.12 / 1.1.14)
  const isSingleVowelNipata = (w1.length === 1 && INDEPENDENT_VOWELS.has(w1) && w1 !== 'आ');
  const isAmi = (w1 === 'अमी');
  const isDualAuto = isDualPragrhya && (v1 === 'ई' || v1 === 'ऊ' || v1 === 'ए');
  if (isDualAuto || isAmi || isSingleVowelNipata || (opts.autoDetectDual && PRAGRHYA_DUAL_WORDS.has(w1) && (v1 === 'ई' || v1 === 'ऊ' || v1 === 'ए'))) {
    const subSutra = isAmi ? '१.१.१२ अदसो मात्' : (isSingleVowelNipata ? '१.१.१४ निपात एकाजनाङ्' : '१.१.११ ईदूदेद्द्विवचनं प्रगृह्यम्');
    return {
      ok: true, w1, w2, v1, v2,
      result: `${w1} ${w2}`,
      alternates: [],
      ruleId: 'prakritibhava',
      sutra: `६.१.१२५ प्लुतप्रगृह्या अचि नित्यम् (${subSutra})`,
      formula: `${v1} (प्रगृह्य) + ${v2} → NO SANDHI`,
      explanation: `${w1} is Pragṛhya (${subSutra}), so ६.१.१२५ freezes the vowel boundary — zero sandhi occurs!`,
      overriddenRule: 'Blocks यण् (6.1.77), अयादि (6.1.78), and पूर्वरूप (6.1.109)!',
    };
  }

  // Priority 2: Upasarga (अ) + Dhātu starting with ऋ (6.1.91) or ए/ओ (6.1.94 Pararūpa)
  const isUpasargaA = isUpasargaDhatu || UPASARGA_A_SET.has(w1);
  if (isUpasargaA && v1 === 'अ' && v2 === 'ऋ' && isUpasargaDhatu) {
    const res = joinLeftWith(left, 'आर्' + HALANT, right.rest).replace(/र््/g, 'र्');
    return {
      ok: true, w1, w2, v1, v2,
      result: res,
      alternates: [],
      ruleId: 'vrddhi_apavada',
      sutra: '६.१.९१ उपसर्गादृति धातौ',
      formula: `${v1} (उपसर्ग) + ${v2} (धातु) → आर् (Vṛddhi)`,
      explanation: `An अ-ending Upasarga (${w1}) followed by an ऋ-initial Dhātu (${w2}) takes Vṛddhi आर् instead of Guṇa अर्.`,
      overriddenRule: 'Overrides आद्गुणः (6.1.87)!',
    };
  }
  if (isUpasargaA && v1 === 'अ' && (v2 === 'ए' || v2 === 'ओ') && (isUpasargaDhatu || /^(एज|ओष)/.test(w2))) {
    const res = joinLeftWith(left, v2, right.rest);
    return {
      ok: true, w1, w2, v1, v2,
      result: res,
      alternates: [],
      ruleId: 'pararupa',
      sutra: '६.१.९४ एङि पररूपम्',
      formula: `${v1} (उपसर्ग) + ${v2} (धातु) → ${v2} (Pararūpa)`,
      explanation: `An अ-ending Upasarga (${w1}) followed by a verb starting with ${v2} (${w2}) merges into the second vowel (${v2}) instead of Vṛddhi.`,
      overriddenRule: 'Overrides वृद्धिरेचि (6.1.88)!',
    };
  }

  // Priority 3: Padānta ए/ओ + short अ → Pūrvarūpa (6.1.109)
  if (isPadanta && (v1 === 'ए' || v1 === 'ओ') && v2 === 'अ') {
    const res = `${w1}ऽ${right.rest}`;
    return {
      ok: true, w1, w2, v1, v2,
      result: res,
      alternates: [],
      ruleId: 'purvarupa',
      sutra: '६.१.१०९ एङः पदान्तादति',
      formula: `पदान्त ${v1} + अ → ${v1}ऽ`,
      explanation: `Word-final ${v1} followed by short अ keeps ${v1} (Pūrvarūpa) and marks the elided अ with Avagraha (ऽ).`,
      overriddenRule: 'Overrides अयादि (6.1.78 एचोऽयवायावः)!',
    };
  }

  // Priority 4: Savarṇa Dīrgha (6.1.101 अकः सवर्णे दीर्घः)
  if (i1.ak && i2.ak && i1.group === i2.group && i1.group !== 'l') {
    const longMap = { a: 'आ', i: 'ई', u: 'ऊ', r: 'ॠ' };
    const lv = longMap[i1.group];
    const res = joinLeftWith(left, lv, right.rest);
    return {
      ok: true, w1, w2, v1, v2,
      result: res,
      alternates: [],
      ruleId: 'dirgha',
      sutra: '६.१.१०१ अकः सवर्णे दीर्घः',
      formula: `${v1} + ${v2} → ${lv} (दीर्घ)`,
      explanation: `Both ${v1} and ${v2} belong to the same अक् family (सवर्ण), so they coalesce into the single long vowel ${lv}.`,
      overriddenRule: 'Overrides यण् (6.1.77) and गुण (6.1.87) for homogeneous vowels.',
    };
  }

  // Priority 5: Guṇa (6.1.87 आद्गुणः) — अ/आ + इ/ई/उ/ऊ/ऋ/ॠ/ऌ
  if (i1.group === 'a' && i2.ik) {
    if (i2.group === 'i') {
      const res = joinLeftWith(left, 'ए', right.rest);
      return { ok: true, w1, w2, v1, v2, result: res, alternates: [], ruleId: 'guna', sutra: '६.१.८७ आद्गुणः', formula: `${v1} + ${v2} → ए (गुण)`, explanation: `${v1} + ${v2} coalesce into the single Guṇa vowel ए.` };
    }
    if (i2.group === 'u') {
      const res = joinLeftWith(left, 'ओ', right.rest);
      return { ok: true, w1, w2, v1, v2, result: res, alternates: [], ruleId: 'guna', sutra: '६.१.८७ आद्गुणः', formula: `${v1} + ${v2} → ओ (गुण)`, explanation: `${v1} + ${v2} coalesce into the single Guṇa vowel ओ.` };
    }
    if (i2.group === 'r') {
      const baseA = left.afterCons ? left.base : (left.base + 'अ');
      const res = baseA + 'र्' + right.rest;
      return { ok: true, w1, w2, v1, v2, result: res, alternates: [], ruleId: 'guna', sutra: '६.१.८७ आद्गुणः + १.१.५१ उरण् रपरः', formula: `${v1} + ${v2} → अर् (गुण)`, explanation: `${v1} + ${v2} coalesce into Guṇa अ followed by र् (उरण् रपरः 1.1.51) → अर्.` };
    }
    if (i2.group === 'l') {
      const baseA = left.afterCons ? left.base : (left.base + 'अ');
      const res = baseA + 'ल्' + right.rest;
      return { ok: true, w1, w2, v1, v2, result: res, alternates: [], ruleId: 'guna', sutra: '६.१.८७ आद्गुणः + १.१.५१ उरण् रपरः', formula: `${v1} + ${v2} → अल् (गुण)`, explanation: `${v1} + ${v2} coalesce into Guṇa अ followed by ल् (उरण् रपरः 1.1.51) → अल्.` };
    }
  }

  // Priority 6: Vṛddhi (6.1.88 वृद्धिरेचि) — अ/आ + ए/ऐ/ओ/औ
  if (i1.group === 'a' && i2.ec) {
    const vv = (i2.group === 'e' || i2.group === 'ai') ? 'ऐ' : 'औ';
    const res = joinLeftWith(left, vv, right.rest);
    return {
      ok: true, w1, w2, v1, v2,
      result: res, alternates: [],
      ruleId: 'vrddhi',
      sutra: '६.१.८८ वृद्धिरेचि',
      formula: `${v1} + ${v2} → ${vv} (वृद्धि)`,
      explanation: `${v1} followed by एच् (${v2}) coalesces into the single Vṛddhi vowel ${vv}.`,
    };
  }

  // Priority 7: Yaṇ (6.1.77 इको यणचि) — इ/ई/उ/ऊ/ऋ/ॠ/ऌ + dissimilar vowel
  if (i1.ik) {
    const yanMap = { i: 'य', u: 'व', r: 'र', l: 'ल' };
    const semi = yanMap[i1.group];
    const syll = combineConsonantAndVowel(semi, v2);
    const res = (left.afterCons ? (left.base + HALANT) : left.base) + syll + right.rest;
    return {
      ok: true, w1, w2, v1, v2,
      result: res, alternates: [],
      ruleId: 'yan',
      sutra: '६.१.७७ इको यणचि',
      formula: `${v1} → ${semi}् (+ ${v2} intact)`,
      explanation: `इक् (${v1}) before a dissimilar vowel (${v2}) converts ONLY ${v1} into semivowel ${semi}्; ${v2} attaches cleanly (${syll}).`,
    };
  }

  // Priority 8: Ayādi (6.1.78 एचोऽयवायावः) + optional Lopa Śākalya (8.3.19) at padānta
  if (i1.ec) {
    const ayMap = {
      e:  { pre: 'अ', cons: 'य', disp: 'अय्' },
      o:  { pre: 'अ', cons: 'व', disp: 'अव्' },
      ai: { pre: 'आ', cons: 'य', disp: 'आय्' },
      au: { pre: 'आ', cons: 'व', disp: 'आव्' },
    };
    const m = ayMap[i1.group];
    const head = left.afterCons ? (left.base + VOWEL_TO_MATRA[m.pre]) : (left.base + m.pre);
    const joined = head + combineConsonantAndVowel(m.cons, v2) + right.rest;
    const alts = [];
    let extraNote = '';
    if (isPadanta) {
      const shakalyaForm = `${head} ${w2}`;
      alts.push({ form: shakalyaForm, sutra: '८.३.१९ लोपः शाकल्यस्य', note: 'Optional word-boundary drop of य्/व् (stays unmerged by ८.२.१!)' });
      extraNote = ` At word-end, ८.३.१९ लोपः शाकल्यस्य optionally drops ${m.cons}् → "${shakalyaForm}" (no re-sandhi!).`;
    }
    return {
      ok: true, w1, w2, v1, v2,
      result: joined,
      alternates: alts,
      ruleId: isPadanta && opts.preferShakalya ? 'shakalya' : 'ayadi',
      sutra: isPadanta ? '६.१.७८ एचोऽयवायावः (+ ८.३.१९ लोपः शाकल्यस्य)' : '६.१.७८ एचोऽयवायावः',
      formula: `${v1} → ${m.disp} (+ ${v2} intact)`,
      explanation: `एच् (${v1}) before vowel ${v2} becomes ${m.disp}, joining with ${v2} → ${joined}.${extraNote}`,
    };
  }

  return { ok: false, error: 'No Ac-Sandhi rule applies to this pair.' };
}

// ---------------------------------------------------------------------------
// 4. CURATED SENTENCE-CONTEXT QUESTIONS + PROCEDURAL GENERATOR POOLS
// ---------------------------------------------------------------------------
export const SENTENCE_QUESTIONS = [
  {
    id: 'sq1', ruleId: 'yan',
    sentenceSplit: 'रामः [इति + उक्त्वा] वनं गच्छति ।',
    sentenceJoined: 'रामः [इत्युक्त्वा] वनं गच्छति ।',
    w1: 'इति', w2: 'उक्त्वा', joined: 'इत्युक्त्वा',
    en: 'Having said thus, Rama goes to the forest.',
    note: 'इ + उ (dissimilar) → य् + उ = यु (६.१.७७ इको यणचि).',
    distractorsJoined: ['इतूक्त्वा', 'इतोक्त्वा', 'इतिउक्त्वा'],
    distractorsSplit: ['इत् + युक्त्वा', 'इत्य + उक्त्वा', 'इते + उक्त्वा'],
  },
  {
    id: 'sq2', ruleId: 'dirgha',
    sentenceSplit: 'छात्राः प्रतिदिनं [विद्या + आलयं] गच्छन्ति ।',
    sentenceJoined: 'छात्राः प्रतिदिनं [विद्यालयं] गच्छन्ति ।',
    w1: 'विद्या', w2: 'आलयं', joined: 'विद्यालयं',
    en: 'Students go to school every day.',
    note: 'आ + आ → आ (६.१.१०१ अकः सवर्णे दीर्घः).',
    distractorsJoined: ['विद्येआलयं', 'विद्यायलयं', 'विद्यलयं'],
    distractorsSplit: ['विद्य + लयं', 'विद्या + लयं', 'विदे + आलयं'],
  },
  {
    id: 'sq3', ruleId: 'guna',
    sentenceSplit: 'प्रातःकाले [सूर्य + उदयः] भवति ।',
    sentenceJoined: 'प्रातःकाले [सूर्योदयः] भवति ।',
    w1: 'सूर्य', w2: 'उदयः', joined: 'सूर्योदयः',
    en: 'Sunrise happens in the morning.',
    note: 'अ + उ → ओ (६.१.८७ आद्गुणः).',
    distractorsJoined: ['सूर्यौदयः', 'सूर्यूदयः', 'सूर्य्वदयः'],
    distractorsSplit: ['सूर्यो + दयः', 'सूर्या + उदयः', 'सूर्य + ओदयः'],
  },
  {
    id: 'sq4', ruleId: 'vrddhi',
    sentenceSplit: 'सः [तथा + एव] वदति यथा पश्यति ।',
    sentenceJoined: 'सः [तथैव] वदति यथा पश्यति ।',
    w1: 'तथा', w2: 'एव', joined: 'तथैव',
    en: 'He speaks exactly as he sees.',
    note: 'आ + ए → ऐ (६.१.८८ वृद्धिरेचि).',
    distractorsJoined: ['तथेव', 'तथायव', 'तथव'],
    distractorsSplit: ['तथे + व', 'तथ + ऐव', 'तथा + ऐव'],
  },
  {
    id: 'sq5', ruleId: 'purvarupa',
    sentenceSplit: '[वने + अस्मिन्] बहवः मृगाः वसन्ति ।',
    sentenceJoined: '[वनेऽस्मिन्] बहवः मृगाः वसन्ति ।',
    w1: 'वने', w2: 'अस्मिन्', joined: 'वनेऽस्मिन्',
    en: 'Many deer live in this forest.',
    note: 'Word-final ए + short अ → एऽ (६.१.१०९ एङः पदान्तादति — beats अयादि!).',
    distractorsJoined: ['वनयस्मिन्', 'वनैस्मिन्', 'वनास्मिन्'],
    distractorsSplit: ['वन + अस्मिन्', 'वने + स्मिन', 'वना + अस्मिन्'],
  },
  {
    id: 'sq6', ruleId: 'prakritibhava',
    sentenceSplit: 'वृक्षात् द्वे [फले + अत्र] पततः ।',
    sentenceJoined: 'वृक्षात् द्वे [फले अत्र] पततः ।',
    w1: 'फले', w2: 'अत्र', joined: 'फले अत्र',
    en: 'Two fruits fall here from the tree.',
    note: 'फले is NEUTER DUAL ending in ए → प्रगृह्य (१.१.११), so ६.१.१२५ BLOCKS पूर्वरूप (फलेऽत्र is WRONG here!).',
    distractorsJoined: ['फलेऽत्र', 'फलयत्र', 'फलात्र'],
    distractorsSplit: ['फल + अत्र', 'फलेऽ + त्र', 'फला + अत्र'],
  },
  {
    id: 'sq7', ruleId: 'yan',
    sentenceSplit: 'गुरुः [प्रति + एकं] छात्रं पृच्छति ।',
    sentenceJoined: 'गुरुः [प्रत्येकं] छात्रं पृच्छति ।',
    w1: 'प्रति', w2: 'एकं', joined: 'प्रत्येकं',
    en: 'The teacher asks each student.',
    note: 'इ + ए → य् + ए = ये (६.१.७७ इको यणचि).',
    distractorsJoined: ['प्रतैकं', 'प्रतीकं', 'प्रतेकं'],
    distractorsSplit: ['प्रत्य + एकं', 'प्रत + एकं', 'प्रते + एकं'],
  },
  {
    id: 'sq8', ruleId: 'pararupa',
    sentenceSplit: 'अग्निः काष्ठम् [उप + ओषति] ।',
    sentenceJoined: 'अग्निः काष्ठम् [उपोषति] ।',
    w1: 'उप', w2: 'ओषति', joined: 'उपोषति',
    en: 'Fire burns the wood nearby.',
    note: 'Upasarga अ (उप) + verb starting with ओ (ओषति) → पररूप (६.१.९४), NOT वृद्धि उपौषति!',
    distractorsJoined: ['उपौषति', 'उपवोषति', 'उपोऽषति'],
    distractorsSplit: ['उपो + षति', 'उप + उषति', 'उपा + ओषति'],
  },
  {
    id: 'sq9', ruleId: 'vrddhi_apavada',
    sentenceSplit: 'शिष्यः गुरुम् [उप + एति] ज्ञानार्थम् ।',
    sentenceJoined: 'शिष्यः गुरुम् [उपैति] ज्ञानार्थम् ।',
    w1: 'उप', w2: 'एति', joined: 'उपैति',
    en: 'The student approaches the teacher for knowledge.',
    note: '६.१.८९ एत्येधत्यूठ्सु forces Vṛddhi (उपैति), overriding पररूप (उपेति is WRONG!).',
    distractorsJoined: ['उपेति', 'उपयति', 'उपइति'],
    distractorsSplit: ['उपै + ति', 'उप + इति', 'उपा + इति'],
  },
  {
    id: 'sq10', ruleId: 'guna',
    sentenceSplit: '[देव + ऋषिः] नारदः वीणां वादयति ।',
    sentenceJoined: '[देवर्षिः] नारदः वीणां वादयति ।',
    w1: 'देव', w2: 'ऋषिः', joined: 'देवर्षिः',
    en: 'The divine sage Narada plays the veena.',
    note: 'अ + ऋ → अर् (६.१.८७ आद्गुणः + १.१.५१ उरण् रपरः).',
    distractorsJoined: ['देवार्षिः', 'देवृषिः', 'देवोरिषिः'],
    distractorsSplit: ['देवर् + षिः', 'देवा + ऋषिः', 'देव + अर्षिः'],
  },
  {
    id: 'sq11', ruleId: 'ayadi',
    sentenceSplit: 'सः अरण्ये [नै + अकः] इव रक्षति ।',
    sentenceJoined: 'सः अरण्ये [नायकः] इव रक्षति ।',
    w1: 'नै', w2: 'अकः', joined: 'नायकः',
    en: 'He protects in the forest like a leader.',
    note: 'ऐ + अ → आय् + अ = आय (६.१.७८ एचोऽयवायावः).',
    distractorsJoined: ['नयकः', 'नैकः', 'नैऽकः'],
    distractorsSplit: ['ने + अकः', 'ना + यकः', 'नौ + अकः'],
  },
  {
    id: 'sq12', ruleId: 'shakalya',
    sentenceSplit: '[तौ + अत्र] पुस्तकानि पठतः ।',
    sentenceJoined: '[ता अत्र] पुस्तकानि पठतः ।',
    w1: 'तौ', w2: 'अत्र', joined: 'ता अत्र',
    en: 'Those two read books here.',
    note: 'तौ + अत्र → ताव् + अत्र (६.१.७८) → optional व्-drop by ८.३.१९ लोपः शाकल्यस्य → ता अत्र (NO दीर्घ तात्र because of ८.२.१!).',
    distractorsJoined: ['तात्र', 'तौऽत्र', 'तवत्र'],
    distractorsSplit: ['ता + अत्र', 'त + अत्र', 'तो + अत्र'],
  },
  {
    id: 'sq13', ruleId: 'vrddhi_apavada',
    sentenceSplit: 'कुरुक्षेत्रे एकादश [अक्ष + ऊहिन्यः] आसन् ।',
    sentenceJoined: 'कुरुक्षेत्रे एकादश [अक्षौहिण्यः] आसन् ।',
    w1: 'अक्ष', w2: 'ऊहिन्यः', joined: 'अक्षौहिण्यः',
    en: 'There were eleven akshauhini armies at Kurukshetra.',
    note: 'Special Vārttika (अक्षादूहिन्यामुपसंख्यानम् under 6.1.89) forces Vṛddhi औ instead of Guṇa ओ!',
    distractorsJoined: ['अक्षोहिण्यः', 'अक्षूहिण्यः', 'अक्षाहिण्यः'],
    distractorsSplit: ['अक्ष + ओहिन्यः', 'अक्षौ + हिन्यः', 'अक्षा + उहिन्यः'],
  },
  {
    id: 'sq14', ruleId: 'prakritibhava',
    sentenceSplit: '[हरी + एतौ] आश्रमे तिष्ठतः ।',
    sentenceJoined: '[हरी एतौ] आश्रमे तिष्ठतः ।',
    w1: 'हरी', w2: 'एतौ', joined: 'हरी एतौ',
    en: 'These two Haris stand in the hermitage.',
    note: 'हरी is MASCULINE DUAL ending in ई → प्रगृह्य (१.१.११), so ६.१.१२५ blocks यण् (हर्यैतौ/हर्येतौ is WRONG!).',
    distractorsJoined: ['हर्येतौ', 'हरीतौ', 'हरेतौ'],
    distractorsSplit: ['हरि + एतौ', 'हरे + एतौ', 'हर् + येतौ'],
  },
  {
    id: 'sq15', ruleId: 'purvarupa',
    sentenceSplit: '[ते + अपि] सभागृहे उपविशन्ति ।',
    sentenceJoined: '[तेऽपि] सभागृहे उपविशन्ति ।',
    w1: 'ते', w2: 'अपि', joined: 'तेऽपि',
    en: 'They also sit in the assembly hall.',
    note: 'ते (plural pronoun, NOT dual!) ends in पदान्त ए + short अ → ६.१.१०९ पूर्वरूप (तेऽपि).',
    distractorsJoined: ['तयपि', 'तापि', 'तैपि'],
    distractorsSplit: ['त + अपि', 'ता + अपि', 'ते + पि'],
  },
  {
    id: 'sq16', ruleId: 'dirgha',
    sentenceSplit: 'नगरे सुन्दरः [देव + आलयः] अस्ति ।',
    sentenceJoined: 'नगरे सुन्दरः [देवालयः] अस्ति ।',
    w1: 'देव', w2: 'आलयः', joined: 'देवालयः',
    en: 'There is a beautiful temple in the city.',
    note: 'अ + आ → आ (६.१.१०१ अकः सवर्णे दीर्घः).',
    distractorsJoined: ['देवेलयः', 'देवोलयः', 'देवलयः'],
    distractorsSplit: ['देव + लयः', 'देवा + लयः', 'देवे + आलयः'],
  },
];

// Procedural Generator Pools — guaranteed valid Sanskrit combinations for endless practice!
const GEN_POOLS = {
  dirgha: [
    ['हिम', 'आलयः'], ['राम', 'अयनम्'], ['पुस्तक', 'आलयः'], ['धर्म', 'अर्थः'], ['भोजन', 'आलयः'],
    ['महा', 'आत्मा'], ['दया', 'आनन्दः'], ['विद्या', 'अभ्यासः'], ['सीता', 'आश्रमः'], ['तथा', 'अपि'],
    ['मुनि', 'इन्द्रः'], ['रवि', 'इन्द्रः'], ['गिरि', 'ईशः'], ['मही', 'इन्द्रः'], ['श्री', 'ईशः'], ['लक्ष्मी', 'ईशः'],
    ['गुरु', 'उपदेशः'], ['सु', 'उक्तिः'], ['लघु', 'ऊर्मिः'], ['वधू', 'उत्सवः'], ['साधु', 'उक्तम्'],
    ['मातृ', 'ऋणम्'], ['होतृ', 'ऋकारः'],
  ],
  guna: [
    ['देव', 'इन्द्रः'], ['नर', 'ईशः'], ['गण', 'ईशः'], ['रमा', 'ईशः'], ['लता', 'इव'], ['तथा', 'इति'], ['यथा', 'इष्टम्'],
    ['पर', 'उपकारः'], ['हित', 'उपदेशः'], ['चन्द्र', 'उदयः'], ['महा', 'उत्सवः'], ['नव', 'ऊढा'], ['महा', 'ऊर्मिः'], ['वीर', 'उचितम्'],
    ['सप्त', 'ऋषयः'], ['ब्रह्म', 'ऋषिः'], ['राज', 'ऋषिः'], ['महा', 'ऋषिः'], ['ग्रीष्म', 'ऋतुः'], ['वसन्त', 'ऋतुः'], ['वर्षा', 'ऋतुः'],
    ['मम', 'ऌकारः'],
  ],
  vrddhi: [
    ['मम', 'एव'], ['अद्य', 'एव'], ['अत्र', 'एव'], ['तत्र', 'एव'], ['यत्र', 'एव'], ['न', 'एव'], ['च', 'एव'],
    ['लोक', 'एषणा'], ['मत', 'ऐक्यम्'], ['परम', 'ऐश्वर्यम्'], ['महा', 'ऐरावतः'],
    ['वन', 'ओषधिः'], ['तव', 'औदार्यम्'], ['परम', 'औषधम्'], ['गङ्गा', 'ओघः'], ['बिम्ब', 'ओष्ठः'],
  ],
  yan: [
    ['अति', 'अन्तः'], ['अति', 'आचारः'], ['अभि', 'उदयः'], ['प्रति', 'उपकारः'], ['प्रति', 'उत्तरम्'], ['परि', 'आवरणम्'],
    ['नदी', 'अम्बु'], ['देवि', 'उवाच'], ['सुधी', 'उपास्यः'], ['इति', 'एवम्'], ['अपि', 'अत्र'],
    ['अनु', 'अयः'], ['अनु', 'एषणम्'], ['गुरु', 'आदेशः'], ['मनु', 'अन्तरम्'], ['वधू', 'आगमनम्'], ['साधु', 'इदम्'],
    ['मातृ', 'आज्ञा'], ['मातृ', 'इच्छा'], ['धातृ', 'अंशः'], ['भ्रातृ', 'उपदेशः'],
  ],
  ayadi: [
    ['चे', 'अनम्'], ['जे', 'अः'], ['कवे', 'ए'], ['मुने', 'ए'], ['गुरो', 'ए'], ['भानो', 'ए'],
    ['भो', 'अनम्'], ['श्रो', 'अणम्'], ['गो', 'इशः'], ['विष्णो', 'ए'],
    ['दै', 'अकः'], ['गै', 'अकः'], ['गै', 'इका'], ['श्रै', 'अकः'],
    ['नौ', 'इकः'], ['भौ', 'उकः'], ['दौ', 'अः'], ['रौ', 'अः'],
  ],
  purvarupa: [
    ['रामे', 'अत्र'], ['गृहे', 'अस्मिन्'], ['लोके', 'अस्मिन्'], ['प्रभो', 'अव'], ['गुरो', 'अत्र'],
    ['सो', 'अहम्'], ['को', 'अत्र'], ['के', 'अपि'], ['सर्वे', 'अपि'], ['अन्ते', 'अपि'], ['बाले', 'अत्र'],
  ],
  pararupa: [
    ['प्र', 'एजते'], ['उप', 'ओषति'], ['प्र', 'ओषति'], ['अप', 'एजते'], ['शक', 'अन्धुः'], ['कर्क', 'अन्धुः'], ['मनस्', 'ईषा'], ['पतत्', 'अञ्जलिः'],
  ],
  prakritibhava: [
    ['हरी', 'एतौ'], ['विष्णू', 'इमौ'], ['गङ्गे', 'अमू'], ['लते', 'इमे'], ['फले', 'अत्र'], ['कवी', 'इमौ'], ['गुरू', 'एतौ'], ['अमी', 'ईशाः'], ['इ', 'इन्द्रः'], ['उ', 'उमेशः'],
  ],
  shakalya: [
    ['हरे', 'इह'], ['विष्णो', 'इह'], ['तौ', 'अत्र'], ['तस्मै', 'अददात्'], ['श्रियै', 'उद्यतः'], ['कस्मै', 'अपि'], ['द्वौ', 'एतौ'], ['रामे', 'इति'],
  ],
  vrddhi_apavada: [
    ['उप', 'एति'], ['प्र', 'एति'], ['उप', 'एधते'], ['प्र', 'ऋच्छति'], ['उप', 'ऋच्छति'], ['अक्ष', 'ऊहिनी'], ['प्र', 'ऊढः'], ['प्र', 'ऊहः'], ['स्व', 'ईरः'], ['सुख', 'ऋतः'],
  ],
};

function shuffle(arr) {
  const a = arr.slice();
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

/**
 * Generate plausible misconception distractors for any `w1 + w2` combine question,
 * each tagged with WHY that distractor is wrong (for rich diagnostic feedback!).
 */
function buildSmartDistractors(w1, w2, solved) {
  const wrongMap = new Map();
  const addWrong = (form, reason) => {
    if (!form || form === solved.result || wrongMap.has(form)) return;
    if (solved.alternates?.some(a => a.form === form)) return;
    wrongMap.set(form, reason);
  };

  const left = splitFinalVowel(w1);
  const right = splitInitialVowel(w2);
  if (left && right) {
    const v1 = left.vowel;
    const v2 = right.vowel;
    const i1 = VOWEL_INFO[v1];
    const i2 = VOWEL_INFO[v2];

    // Raw unmerged hiatus (wrong unless prakritibhava/shakalya)
    if (solved.ruleId !== 'prakritibhava' && solved.ruleId !== 'shakalya') {
      addWrong(`${w1} ${w2}`, 'Unmerged hiatus (प्रकृतिभाव) only happens for Pragṛhya duals/nipātas (6.1.125), not here!');
    }
    // Guṇa ↔ Vṛddhi confusion
    if (solved.ruleId === 'guna') {
      if (i2.group === 'i') addWrong(joinLeftWith(left, 'ऐ', right.rest), 'You applied Vṛddhi (ऐ), but अ/आ + इ/ई takes Guṇa (ए — 6.1.87)!');
      if (i2.group === 'u') addWrong(joinLeftWith(left, 'औ', right.rest), 'You applied Vṛddhi (औ), but अ/आ + उ/ऊ takes Guṇa (ओ — 6.1.87)!');
      if (i2.group === 'r') addWrong((left.afterCons ? left.base + 'ा' : left.base + 'आ') + 'र्' + right.rest, 'You applied Vṛddhi (आर्), which only happens for Upasarga + ऋ-verb (6.1.91), not general nouns!');
      addWrong(joinLeftWith(left, v2, right.rest), 'You dropped the first vowel instead of forming Guṇa (6.1.87)!');
    }
    if (solved.ruleId === 'vrddhi' || solved.ruleId === 'vrddhi_apavada') {
      if (i2.group === 'e' || i2.group === 'ai' || i2.group === 'i') addWrong(joinLeftWith(left, 'ए', right.rest), 'You applied Guṇa/Pararūpa (ए), but here Vṛddhi (ऐ — 6.1.88 / 6.1.89) wins!');
      if (i2.group === 'o' || i2.group === 'au' || i2.group === 'u') addWrong(joinLeftWith(left, 'ओ', right.rest), 'You applied Guṇa/Pararūpa (ओ), but here Vṛddhi (औ — 6.1.88 / 6.1.89) wins!');
      if (i2.group === 'r') addWrong((left.afterCons ? left.base : left.base + 'अ') + 'र्' + right.rest, 'You applied Guṇa (अर्), but Upasarga + ऋ-initial verb forces Vṛddhi (आर् — 6.1.91)!');
    }
    if (solved.ruleId === 'dirgha') {
      addWrong(joinLeftWith(left, i1.group === 'a' ? 'अ' : (i1.group === 'i' ? 'इ' : (i1.group === 'u' ? 'उ' : 'ऋ')), right.rest), 'Savarna vowels merge into LONG (दीर्घ — 6.1.101), not short!');
      if (i1.group === 'i') addWrong((left.afterCons ? left.base + HALANT : left.base) + combineConsonantAndVowel('य', v2) + right.rest, 'You applied यण् (6.1.77), which requires DISSIMILAR vowels — same-family vowels take दीर्घ (6.1.101)!');
      if (i1.group === 'u') addWrong((left.afterCons ? left.base + HALANT : left.base) + combineConsonantAndVowel('व', v2) + right.rest, 'You applied यण् (6.1.77), which requires DISSIMILAR vowels — same-family vowels take दीर्घ (6.1.101)!');
      if (i1.group === 'a') addWrong(joinLeftWith(left, 'ए', right.rest), 'अ/आ + अ/आ is same-family (सवर्णदीर्घ → आ), not Guṇa ए!');
    }
    if (solved.ruleId === 'yan') {
      addWrong(joinLeftWith(left, v1 === 'इ' || v1 === 'ई' ? 'ई' : (v1 === 'उ' || v1 === 'ऊ' ? 'ऊ' : 'ॠ'), right.rest), 'You lengthened the 1st vowel (दीर्घ), but the two vowels are DISSIMILAR → apply यण् (6.1.77)!');
      addWrong(joinLeftWith(left, v2, right.rest), 'You dropped the 1st vowel instead of turning it into a semivowel (य्/व्/र्/ल् — 6.1.77)!');
      if (i1.group === 'i' && i2.group === 'a') addWrong(joinLeftWith(left, 'ए', right.rest), 'ए is for अ + इ (Guṇa), NOT इ + अ (Yaṇ → य)!');
    }
    if (solved.ruleId === 'ayadi') {
      const altAy = i1.group === 'ai' ? 'अ' : (i1.group === 'e' ? 'आ' : (i1.group === 'au' ? 'अ' : 'आ'));
      const c = (i1.group === 'e' || i1.group === 'ai') ? 'य' : 'व';
      const head = left.afterCons ? (left.base + VOWEL_TO_MATRA[altAy]) : (left.base + altAy);
      addWrong(head + combineConsonantAndVowel(c, v2) + right.rest, 'Short/long mix-up! Remember: ए/ओ → short अय्/अव्; ऐ/औ → long आय्/आव् (6.1.78)!');
      addWrong(`${w1}ऽ${right.rest}`, 'Pūrvarūpa (ऽ) only works for word-final ए/ओ + short अ (6.1.109), not internal stems or ऐ/औ!');
    }
    if (solved.ruleId === 'purvarupa') {
      const c = v1 === 'ए' ? 'य' : 'व';
      const head = left.afterCons ? left.base : (left.base + 'अ');
      addWrong(head + combineConsonantAndVowel(c, v2) + right.rest, 'You applied general अयादि (6.1.78), but at word-end ए/ओ + short अ is overridden by पूर्वरूप (6.1.109 → ऽ)!');
      addWrong(joinLeftWith(left, v1 === 'ए' ? 'ऐ' : 'औ', right.rest), 'Vṛddhi needs अ/आ FIRST; here ए/ओ is first → पूर्वरूप (6.1.109)!');
    }
    if (solved.ruleId === 'pararupa') {
      addWrong(joinLeftWith(left, v2 === 'ए' ? 'ऐ' : 'औ', right.rest), 'You applied general Vṛddhi (6.1.88), but Upasarga अ + verb ए/ओ takes पररूप (6.1.94)!');
      addWrong(`${w1}ऽ${right.rest}`, 'Avagraha (ऽ) is पूर्वरूप (6.1.109), NOT पररूप (6.1.94)!');
    }
    if (solved.ruleId === 'prakritibhava') {
      if (v1 === 'ए') addWrong(`${w1}ऽ${right.rest}`, 'TRAP! This word is DUAL (प्रगृह्य 1.1.11) — so 6.1.125 BLOCKS पूर्वरूप (ऽ)!');
      if (v1 === 'ई') addWrong((left.afterCons ? left.base + HALANT : left.base) + combineConsonantAndVowel('य', v2) + right.rest, 'TRAP! This word is DUAL ending in ई (प्रगृह्य 1.1.11) — so 6.1.125 BLOCKS यण्!');
      if (v1 === 'ऊ') addWrong((left.afterCons ? left.base + HALANT : left.base) + combineConsonantAndVowel('व', v2) + right.rest, 'TRAP! This word is DUAL ending in ऊ (प्रगृह्य 1.1.11) — so 6.1.125 BLOCKS यण्!');
      addWrong(joinLeftWith(left, 'ई', right.rest), 'Pragṛhya vowels NEVER merge — they stay completely unchanged (6.1.125)!');
    }
    if (solved.ruleId === 'shakalya') {
      const preV = (i1.group === 'ai' || i1.group === 'au') ? 'आ' : 'अ';
      const basePre = left.afterCons ? (left.base + VOWEL_TO_MATRA[preV]) : (left.base + preV);
      const fakeMerge = applyAcSandhi(basePre, w2, { isPadanta: false });
      if (fakeMerge.ok) addWrong(fakeMerge.result, 'TRAP! After 8.3.19 drops य्/व्, you must NEVER re-apply sandhi because of पूर्वत्रासिद्धम् (8.2.1)!');
      addWrong(`${w1}ऽ${right.rest}`, 'Pūrvarūpa (ऽ) only applies when word1 ends in ए/ओ and word2 starts with short अ!');
    }
  }

  // Fill up to 3 distractors if still short
  const fallbacks = [
    [`${w1}${w2}`, 'Raw concatenation without applying vowel sandhi!'],
    [solved.result + 'ः', 'Watch the final visarga/ending carefully.'],
    [w1.slice(0, -1) + w2, 'You deleted the boundary vowel instead of applying the Pāṇinian replacement!'],
  ];
  for (const [f, r] of fallbacks) {
    if (wrongMap.size >= 3) break;
    addWrong(f, r);
  }
  return Array.from(wrongMap.entries()).slice(0, 3).map(([text, whyWrong]) => ({ text, whyWrong }));
}

function buildSplitDistractors(w1, w2, solved) {
  const wrongMap = new Map();
  const addWrong = (pairStr, reason) => {
    const correct = `${w1} + ${w2}`;
    if (pairStr === correct || wrongMap.has(pairStr)) return;
    wrongMap.set(pairStr, reason);
  };
  const left = splitFinalVowel(w1);
  const right = splitInitialVowel(w2);
  if (left && right) {
    const swapLong = { 'अ': 'आ', 'आ': 'अ', 'इ': 'ई', 'ई': 'इ', 'उ': 'ऊ', 'ऊ': 'उ', 'ए': 'ऐ', 'ऐ': 'ए', 'ओ': 'औ', 'औ': 'ओ', 'ऋ': 'अ', 'ॠ': 'ऋ' };
    if (swapLong[left.vowel]) {
      const w1Alt = left.afterCons ? (left.base + VOWEL_TO_MATRA[swapLong[left.vowel]]) : (left.base + swapLong[left.vowel]);
      addWrong(`${w1Alt} + ${w2}`, `Check the exact first-word stem: "${w1}" (not "${w1Alt}") is the genuine Sanskrit word!`);
    }
    if (swapLong[right.vowel]) {
      const w2Alt = swapLong[right.vowel] + right.rest;
      addWrong(`${w1} + ${w2Alt}`, `Check the second-word stem: "${w2}" (not "${w2Alt}") is the real Sanskrit word!`);
    }
    // Wrong vowel boundary shift
    if (solved.ruleId === 'guna') {
      addWrong(`${left.base}े + ${right.rest || 'अ'}`, 'You kept the Guṇa result inside Word 1 instead of splitting it back into अ/आ + इ/उ/ऋ!');
    }
    if (solved.ruleId === 'yan') {
      addWrong(`${left.base}् + ${w2}`, 'You left a halant consonant instead of restoring the original इक् vowel (इ/उ/ऋ)!');
    }
    if (solved.ruleId === 'ayadi') {
      const wrongV = left.vowel === 'ऐ' ? 'ए' : (left.vowel === 'ए' ? 'ऐ' : (left.vowel === 'औ' ? 'ओ' : 'औ'));
      addWrong(`${left.base + VOWEL_TO_MATRA[wrongV]} + ${w2}`, `Check short vs long एच्: अय्/अव् come from ए/ओ, while आय्/आव् come from ऐ/औ (6.1.78)!`);
    }
    if (solved.ruleId === 'purvarupa') {
      addWrong(`${w1} + ${right.rest}`, 'Remember: Avagraha (ऽ) ALWAYS restores a hidden short अ at the start of Word 2!');
    }
  }
  const extra = [
    [`${w1.slice(0, -1)} + ${w2}`, 'Missing the boundary vowel of Word 1!'],
    [`${w1} + अ${w2}`, 'Extra vowel added at the start of Word 2!'],
    [`${w1}ा + ${w2.slice(1)}`, 'Incorrect split point!'],
  ];
  for (const [p, r] of extra) {
    if (wrongMap.size >= 3) break;
    addWrong(p, r);
  }
  return Array.from(wrongMap.entries()).slice(0, 3).map(([text, whyWrong]) => ({ text, whyWrong }));
}

/**
 * Generate a rich Quiz Question for any combination of:
 *   - ruleScope: 'all' | ruleId | array of ruleIds (e.g. weak spots!)
 *   - qMode: 'mixed' | 'combine' | 'split' | 'identify' | 'sentence'
 */
export function generateAcQuizQuestion({ ruleScope = 'all', qMode = 'mixed', recentKeys = [] } = {}) {
  const allowedRules = Array.isArray(ruleScope) && ruleScope.length
    ? ruleScope
    : (ruleScope === 'all' ? AC_RULES.map(r => r.id) : [ruleScope]);

  const modes = qMode === 'mixed' ? ['combine', 'split', 'identify', 'sentence'] : [qMode];
  const pickedMode = modes[Math.floor(Math.random() * modes.length)];

  // 1. Sentence-context mode
  if (pickedMode === 'sentence') {
    const matchingSents = SENTENCE_QUESTIONS.filter(sq => allowedRules.includes(sq.ruleId));
    if (matchingSents.length) {
      const fresh = matchingSents.filter(sq => !recentKeys.includes(sq.id));
      const pool = fresh.length ? fresh : matchingSents;
      const sq = pool[Math.floor(Math.random() * pool.length)];
      const rule = getRuleById(sq.ruleId);
      const isJoinTask = Math.random() < 0.6;
      const correctAns = isJoinTask ? sq.joined : `${sq.w1} + ${sq.w2}`;
      const rawDistractors = isJoinTask ? sq.distractorsJoined : sq.distractorsSplit;
      const options = shuffle([
        { text: correctAns, isCorrect: true, whyWrong: '' },
        ...rawDistractors.map(d => ({ text: d, isCorrect: false, whyWrong: sq.note })),
      ]);
      return {
        key: sq.id,
        mode: 'sentence',
        subTask: isJoinTask ? 'combine' : 'split',
        ruleId: sq.ruleId,
        rule,
        promptTitle: isJoinTask ? '📖 Sentence Sandhi — Join the Highlighted Words' : '📖 Sentence Viccheda — Split the Highlighted Word',
        sentence: isJoinTask ? sq.sentenceSplit : sq.sentenceJoined,
        sentenceEn: sq.en,
        w1: sq.w1,
        w2: sq.w2,
        joined: sq.joined,
        correctAnswer: correctAns,
        acceptedAnswers: [correctAns, isJoinTask ? sq.joined.replace(/\s+/g, ' ') : `${sq.w1}+${sq.w2}`],
        options,
        formula: `${sq.w1} + ${sq.w2} = ${sq.joined}`,
        sutra: `${rule.code} ${rule.sutra}`,
        explanation: sq.note,
      };
    }
  }

  // 2. Pair-based modes (combine / split / identify) — drawn from BOTH curated examples & generator pools!
  const ruleId = allowedRules[Math.floor(Math.random() * allowedRules.length)];
  const rule = getRuleById(ruleId);
  const candidates = [
    ...rule.examples.map(ex => [ex.w1, ex.w2]),
    ...(GEN_POOLS[ruleId] || []),
  ];
  const freshCands = candidates.filter(([a, b]) => !recentKeys.includes(`${ruleId}:${a}+${b}`));
  const pool = freshCands.length ? freshCands : candidates;
  const [w1, w2] = pool[Math.floor(Math.random() * pool.length)];

  const solveOpts = {
    isPadanta: ruleId !== 'ayadi',
    isDualPragrhya: ruleId === 'prakritibhava',
    isUpasargaDhatu: ruleId === 'pararupa' || ruleId === 'vrddhi_apavada',
    preferShakalya: ruleId === 'shakalya',
  };
  const solved = applyAcSandhi(w1, w2, solveOpts);
  let targetResult = solved.ok ? solved.result : `${w1} ${w2}`;
  if (ruleId === 'shakalya' && solved.alternates?.length) {
    targetResult = solved.alternates[0].form; // e.g. हर इह (the distinctive Śākalya form!)
  }
  const effectiveSolved = { ...solved, result: targetResult, ruleId };

  const actualMode = (pickedMode === 'sentence') ? 'combine' : pickedMode;

  if (actualMode === 'combine') {
    const distractors = buildSmartDistractors(w1, w2, effectiveSolved);
    const options = shuffle([
      { text: targetResult, isCorrect: true, whyWrong: '' },
      ...distractors.map(d => ({ text: d.text, isCorrect: false, whyWrong: d.whyWrong })),
    ]);
    const accepted = [targetResult];
    if (ruleId === 'shakalya' && solved.result) accepted.push(solved.result);
    const contextHint = ruleId === 'prakritibhava'
      ? 'Hint: Check if Word 1 is Dual / Pragṛhya (1.1.11 / 1.1.12 / 1.1.14)!'
      : (ruleId === 'pararupa' ? 'Hint: Upasarga + Verb / Śakandhvādi context'
        : (ruleId === 'purvarupa' ? 'Hint: Word boundary (पदान्त)'
          : (ruleId === 'shakalya' ? 'Hint: Give the optional Śākalya य्/व्-dropped form (8.3.19)!' : '')));
    return {
      key: `${ruleId}:${w1}+${w2}`,
      mode: 'combine',
      ruleId,
      rule,
      promptTitle: '⚡ Sandhi-Yojana — Combine These Two Words',
      contextHint,
      w1, w2,
      joined: targetResult,
      correctAnswer: targetResult,
      acceptedAnswers: accepted,
      options,
      formula: solved.formula || `${w1} + ${w2} = ${targetResult}`,
      sutra: solved.sutra || `${rule.code} ${rule.sutra}`,
      explanation: solved.explanation || rule.mnemonic,
    };
  }

  if (actualMode === 'split') {
    const correctPair = `${w1} + ${w2}`;
    const distractors = buildSplitDistractors(w1, w2, effectiveSolved);
    const options = shuffle([
      { text: correctPair, isCorrect: true, whyWrong: '' },
      ...distractors.map(d => ({ text: d.text, isCorrect: false, whyWrong: d.whyWrong })),
    ]);
    return {
      key: `${ruleId}:${w1}+${w2}`,
      mode: 'split',
      ruleId,
      rule,
      promptTitle: '✂️ Sandhi-Viccheda — Split Back Into Original Words',
      w1, w2,
      joined: targetResult,
      correctAnswer: correctPair,
      acceptedAnswers: [correctPair, `${w1}+${w2}`],
      options,
      formula: solved.formula || `${w1} + ${w2} = ${targetResult}`,
      sutra: solved.sutra || `${rule.code} ${rule.sutra}`,
      explanation: solved.explanation || rule.mnemonic,
    };
  }

  // Mode: Identify the winning Sutra!
  const otherRules = shuffle(AC_RULES.filter(r => r.id !== ruleId)).slice(0, 3);
  const options = shuffle([
    { text: `${rule.nameSa} (${rule.code} ${rule.sutra.split('(')[0].trim()})`, isCorrect: true, whyWrong: '' },
    ...otherRules.map(or => ({
      text: `${or.nameSa} (${or.code} ${or.sutra.split('(')[0].trim()})`,
      isCorrect: false,
      whyWrong: `${or.nameSa} requires: ${or.condition}. Here we have ${solved.formula}!`,
    })),
  ]);
  return {
    key: `${ruleId}:${w1}+${w2}`,
    mode: 'identify',
    ruleId,
    rule,
    promptTitle: '📜 Sūtra Identification — Which Rule Produced This Sandhi?',
    w1, w2,
    joined: targetResult,
    correctAnswer: `${rule.nameSa} (${rule.code} ${rule.sutra.split('(')[0].trim()})`,
    acceptedAnswers: [rule.code, rule.id, rule.nameSa, rule.sutra],
    options,
    formula: solved.formula || `${w1} + ${w2} = ${targetResult}`,
    sutra: solved.sutra || `${rule.code} ${rule.sutra}`,
    explanation: solved.explanation || rule.mnemonic,
  };
}

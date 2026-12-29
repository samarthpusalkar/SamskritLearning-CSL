/**
 * Pāṇinian Hal-Sandhi (हल्-सन्धिः / Consonant Sandhi) Engine, Aṣṭādhyāyī-Order Catalog,
 * Anuvṛtti Reading Trainer & Adaptive Quiz Generator.
 * ======================================================================================
 * Organized STRICTLY in Aṣṭādhyāyī numerical order (6.1 → 8.2 → 8.3 → 8.4) so learners
 * master Anuvṛtti inheritance AND Tripādī (8.2.1 पूर्वत्रासिद्धम्) cascade execution!
 */

import { romanToDevaSimple } from './ac_engine.js';

const HALANT = '्';
const INDEPENDENT_VOWELS = new Set(['अ','आ','इ','ई','उ','ऊ','ऋ','ॠ','ऌ','ए','ऐ','ओ','औ']);
const SHORT_VOWELS = new Set(['अ','इ','उ','ऋ','ऌ']);
const MATRA_TO_VOWEL = {
  'ा':'आ','ि':'इ','ी':'ई','ु':'उ','ू':'ऊ','ृ':'ऋ','ॄ':'ॠ','ॢ':'ऌ','े':'ए','ै':'ऐ','ो':'ओ','ौ':'औ',
};
const VOWEL_TO_MATRA = {
  'अ':'','आ':'ा','इ':'ि','ई':'ी','उ':'ु','ऊ':'ू','ऋ':'ृ','ॠ':'ॄ','ऌ':'ॢ','ए':'े','ऐ':'ै','ओ':'ो','औ':'ौ',
};

// 5×5 Sparśa Grid + Semivowels & Sibilants
export const VARGA_TABLE = [
  { id: 'ka', name: 'कवर्ग (Velar)',      c1: 'क', c2: 'ख', c3: 'ग', c4: 'घ', c5: 'ङ' },
  { id: 'ca', name: 'चवर्ग (Palatal)',    c1: 'च', c2: 'छ', c3: 'ज', c4: 'झ', c5: 'ञ' },
  { id: 'ta_r', name: 'टवर्ग (Retroflex)', c1: 'ट', c2: 'ठ', c3: 'ड', c4: 'ढ', c5: 'ण' },
  { id: 'ta', name: 'तवर्ग (Dental)',     c1: 'त', c2: 'थ', c3: 'द', c4: 'ध', c5: 'न' },
  { id: 'pa', name: 'पवर्ग (Labial)',     c1: 'प', c2: 'फ', c3: 'ब', c4: 'भ', c5: 'म' },
];

export const PRATYAHARA_GLOSSARY = [
  { id: 'jhal',  sa: 'झल्',  desc: 'Cols 1–4 of all 5 vargas (क्..भ्) + श्, ष्, स्, ह् (24 consonants — all except Col-5 nasals & य्/र्/ल्/व्)', letters: ['क','ख','ग','घ','च','छ','ज','झ','ट','ठ','ड','ढ','त','थ','द','ध','प','फ','ब','भ','श','ष','स','ह'] },
  { id: 'jash',  sa: 'जश्',  desc: 'Col 3 of all 5 vargas: ग्, ज्, ड्, द्, ब्', letters: ['ग','ज','ड','द','ब'] },
  { id: 'jhash', sa: 'झश्',  desc: 'Cols 3 & 4 of all 5 vargas: ग्/घ्, ज्/झ्, ड्/ढ्, द्/ध्, ब्/भ्', letters: ['ग','घ','ज','झ','ड','ढ','द','ध','ब','भ'] },
  { id: 'jhay',  sa: 'झय्',  desc: 'Cols 1–4 of all 5 vargas (क्..भ् — all 20 varga letters except Col-5 nasals)', letters: ['क','ख','ग','घ','च','छ','ज','झ','ट','ठ','ड','ढ','त','थ','द','ध','प','फ','ब','भ'] },
  { id: 'khar',  sa: 'खर्',  desc: 'Cols 1 & 2 of all 5 vargas (क्/ख्..प्/फ्) + श्, ष्, स् (13 hard/unvoiced letters)', letters: ['क','ख','च','छ','ट','ठ','त','थ','प','फ','श','ष','स'] },
  { id: 'car',   sa: 'चर्',  desc: 'Col 1 of all 5 vargas (क्, च्, ट्, त्, प्) + श्, ष्, स्', letters: ['क','च','ट','त','प','श','ष','स'] },
  { id: 'yar',   sa: 'यर्',  desc: 'ALL consonants EXCEPT ह् (32 consonants)', letters: ['क','ख','ग','घ','ङ','च','छ','ज','झ','ञ','ट','ठ','ड','ढ','ण','त','थ','द','ध','न','प','फ','ब','भ','म','य','र','ल','व','श','ष','स'] },
  { id: 'yay',   sa: 'यय्',  desc: 'All 25 varga letters (Cols 1–5) + य्, व्, र्, ल् (all except श्, ष्, स्, ह्)', letters: ['क','ख','ग','घ','ङ','च','छ','ज','झ','ञ','ट','ठ','ड','ढ','ण','त','थ','द','ध','न','प','फ','ब','भ','म','य','र','ल','व'] },
  { id: 'shar',  sa: 'शर्',  desc: 'The 3 hissing letters (ऊष्मन्): श्, ष्, स्', letters: ['श','ष','स'] },
  { id: 'chav',  sa: 'छव्',  desc: 'Cols 1 & 2 of middle 3 vargas (च-ट-त): च्, छ्, ट्, ठ्, त्, थ्', letters: ['च','छ','ट','ठ','त','थ'] },
  { id: 'ngam',  sa: 'ङम्',  desc: 'The 3 Col-5 nasals that double after a short vowel: ङ्, ण्, न्', letters: ['ङ','ण','न'] },
  { id: 'at',    sa: 'अट्',  desc: 'All vowels + ह्, य्, व्, र् ONLY (Maheśvara Sūtras 1–5 — NO ल्, NO nasals!)', letters: ['अ','आ','इ','ई','उ','ऊ','ऋ','ॠ','ऌ','ए','ऐ','ओ','औ','ह','य','व','र'] },
  { id: 'am',    sa: 'अम्',  desc: 'All vowels + ह्, य्, व्, र्, ल् + all 5 Col-5 nasals (ञ्, म्, ङ्, ण्, न् — Maheśvara Sūtras 1–7)', letters: ['अ','आ','इ','ई','उ','ऊ','ऋ','ॠ','ऌ','ए','ऐ','ओ','औ','ह','य','व','र','ल','ङ','ञ','ण','न','म'] },
];

const JHAL  = new Set(PRATYAHARA_GLOSSARY.find(p => p.id === 'jhal').letters);
const JHASH = new Set(PRATYAHARA_GLOSSARY.find(p => p.id === 'jhash').letters);
const JHAY  = new Set(PRATYAHARA_GLOSSARY.find(p => p.id === 'jhay').letters);
const KHAR  = new Set(PRATYAHARA_GLOSSARY.find(p => p.id === 'khar').letters);
const YAR   = new Set(PRATYAHARA_GLOSSARY.find(p => p.id === 'yar').letters);
const YAY   = new Set(PRATYAHARA_GLOSSARY.find(p => p.id === 'yay').letters);
const SHAR  = new Set(PRATYAHARA_GLOSSARY.find(p => p.id === 'shar').letters);
const CHAV  = new Set(PRATYAHARA_GLOSSARY.find(p => p.id === 'chav').letters);
const NGAM  = new Set(['ङ','ण','न']);
const NASALS = new Set(['ङ','ञ','ण','न','म']);
const AT    = new Set(PRATYAHARA_GLOSSARY.find(p => p.id === 'at').letters);
const AM    = new Set(PRATYAHARA_GLOSSARY.find(p => p.id === 'am').letters);
const ALL_CONS = new Set([
  'क','ख','ग','घ','ङ','च','छ','ज','झ','ञ','ट','ठ','ड','ढ','ण',
  'त','थ','द','ध','न','प','फ','ब','भ','म','य','र','ल','व','श','ष','स','ह',
]);

// Phonetic conversion maps
const TO_JASH = {
  'क':'ग','ख':'ग','ग':'ग','घ':'ग',
  'च':'ज','छ':'ज','ज':'ज','झ':'ज',
  'ट':'ड','ठ':'ड','ड':'ड','ढ':'ड',
  'त':'द','थ':'द','द':'द','ध':'द',
  'प':'ब','फ':'ब','ब':'ब','भ':'ब',
  'श':'ड','ष':'ड','स':'द','ह':'ग',
};
const TO_CAR = {
  'क':'क','ख':'क','ग':'क','घ':'क',
  'च':'च','छ':'च','ज':'च','झ':'च',
  'ट':'ट','ठ':'ट','ड':'ट','ढ':'ट',
  'त':'त','थ':'त','द':'त','ध':'त',
  'प':'प','फ':'प','ब':'प','भ':'प',
};
const TO_NASAL = {
  'क':'ङ','ख':'ङ','ग':'ङ','घ':'ङ','ङ':'ङ',
  'च':'ञ','छ':'ञ','ज':'ञ','झ':'ञ','ञ':'ञ',
  'ट':'ण','ठ':'ण','ड':'ण','ढ':'ण','ण':'ण',
  'त':'न','थ':'न','द':'न','ध':'न','न':'न',
  'प':'म','फ':'म','ब':'म','भ':'म','म':'म',
};
const TO_4TH = {
  'क':'घ','ख':'घ','ग':'घ','घ':'घ',
  'च':'झ','छ':'झ','ज':'झ','झ':'झ',
  'ट':'ढ','ठ':'ढ','ड':'ढ','ढ':'ढ',
  'त':'ध','थ':'ध','द':'ध','ध':'ध',
  'प':'भ','फ':'भ','ब':'भ','भ':'भ',
};
const TAVARGA_SET = new Set(['त','थ','द','ध','न']);
const CAVARGA_SH  = new Set(['श','च','छ','ज','झ','ञ']);
const TAVARGA_R_SH = new Set(['ष','ट','ठ','ड','ढ','ण']);
const TAVARGA_R_ONLY = new Set(['ट','ठ','ड','ढ','ण']);
const TO_SCU = { 'स':'श','त':'च','थ':'छ','द':'ज','ध':'झ','न':'ञ' };
const TO_STU = { 'स':'ष','त':'ट','थ':'ठ','द':'ड','ध':'ढ','न':'ण' };

// ---------------------------------------------------------------------------
// 1. MASTER HAL-SANDHI CATALOG — STRICTLY IN AṢṬĀDHYĀYĪ NUMERICAL ORDER!
// ---------------------------------------------------------------------------
export const HAL_RULES = [
  {
    id: 'tuk_short',
    order: 1,
    section: '6.1',
    sectionLabel: 'Adhyāya 6.1 (Pre-Tripādī · Tuk-Āgama)',
    code: '6.1.73',
    sutra: 'छे च',
    roman: 'che ca',
    nameSa: 'तुगागमः (ह्रस्वात् छे)',
    nameEn: 'Tuk-Augment after Short Vowel before cha',
    padaccheda: [
      { sa: 'छे', caseRole: '7th (Saptamī)', role: 'right', gloss: 'when followed by छ्' },
      { sa: 'च', caseRole: 'Avyaya', role: 'mod', gloss: 'and (pulls down तुक् from 6.1.71)' },
    ],
    anuvritti: [
      { word: 'ह्रस्वस्य', from: '6.1.71', role: 'target', meaning: '6th: to a short vowel' },
      { word: 'तुक्', from: '6.1.71', role: 'result', meaning: '1st: augment त् (kit → attaches at end of short vowel!)' },
      { word: 'संहितायाम्', from: '6.1.72', role: 'scope', meaning: '7th: in close phonetic junction' },
    ],
    eq: {
      kind: 'augment',
      left:   { vib: '6th · HOST', sa: 'ह्रस्वस्य', sub: 'short vowel (अ/इ/उ/ऋ)', from: '6.1.71' },
      insert: { vib: '1st · INSERT (आगम)', sa: 'तुक् (त् → च्)', sub: 'inserts त्, then 8.4.40 → च्', from: '6.1.71' },
      right:  { vib: '7th · RIGHT', sa: 'छे', sub: 'छ्' },
    },
    formula: 'Short Vowel + छ → Short Vowel + त् + छ  (then 8.4.40 त्→च् ⇒ च्छ)',
    condition: 'ANY short vowel (अ, इ, उ, ऋ) immediately followed by छ् (obligatory!)',
    mnemonic: 'Short vowel + छ ALWAYS gets a cushion `च्` (born as `त्` via 6.1.73, then palatalized to `च्` by 8.4.40)! Notice why 6.1.73 sits BEFORE 8.4.40!',
    trap: 'Students think `च्` is inserted directly — in Pāṇini it is `तुक् (त्)` first (`6.1.73`), and ONLY later does `श्चुत्व (8.4.40)` turn `त् → च्`!',
    color: '#0E7490',
    bg: '#ECFEFF',
    examples: [
      { w1: 'शिव', w2: 'छाया', res: 'शिवच्छाया', en: 'shade/grace of Śiva' },
      { w1: 'तरु', w2: 'छाया', res: 'तरुच्छाया', en: 'shade of a tree' },
      { w1: 'परि', w2: 'छेदः', res: 'परिच्छेदः', en: 'chapter / division' },
      { w1: 'अनु', w2: 'छेदः', res: 'अनुच्छेदः', en: 'paragraph / section' },
    ],
  },
  {
    id: 'tuk_long',
    order: 2,
    section: '6.1',
    sectionLabel: 'Adhyāya 6.1 (Pre-Tripādī · Tuk-Āgama)',
    code: '6.1.76',
    sutra: 'पदान्ताद्वा',
    roman: 'padāntād vā',
    nameSa: 'पदान्त-दीर्घात् तुगागमः (वा)',
    nameEn: 'Optional Tuk-Augment after Word-Final Long Vowel before cha',
    padaccheda: [
      { sa: 'पदान्तात्', caseRole: '5th (Pañcamī)', role: 'left', gloss: 'after a word-final (long vowel)' },
      { sa: 'वा', caseRole: 'Avyaya', role: 'mod', gloss: 'OPTIONALLY!' },
    ],
    anuvritti: [
      { word: 'दीर्घात्', from: '6.1.75', role: 'left', meaning: '5th: after a LONG vowel (दीर्घ)' },
      { word: 'छे', from: '6.1.73', role: 'right', meaning: '7th: before छ्' },
      { word: 'तुक्', from: '6.1.71', role: 'result', meaning: '1st: augment त् (→ च् by 8.4.40)' },
    ],
    eq: {
      kind: 'augment',
      optional: true,
      modLabel: 'वा · Optional',
      left:   { vib: '5th · LEFT', sa: 'पदान्तात् दीर्घात्', sub: 'word-final आ/ई/ऊ/ए/ओ', from: '6.1.75' },
      insert: { vib: '1st · INSERT (वा)', sa: 'तुक् (त् → च्)', sub: 'optionally inserts च्', from: '6.1.71' },
      right:  { vib: '7th · RIGHT', sa: 'छे', sub: 'छ्', from: '6.1.73' },
    },
    formula: 'Padānta Long Vowel + छ → च्छ (or unchanged छ)',
    condition: 'Word-final LONG vowel (आ, ई, ऊ, ए, ओ) before छ् — OPTIONAL! (Except आङ् + माङ् in 6.1.74 which are obligatory: आच्छादयति)',
    mnemonic: 'Short vowel + छ = ALWAYS च्छ (6.1.73). Word-end Long vowel + छ = OPTIONAL च्छ/छ (6.1.76)!',
    trap: 'Don\'t forget `आङ्` (`आ + छादयति = आच्छादयति`) and `माङ्` (`मा + छिदत् = माच्छिदत्`) are OBLIGATORY (`6.1.74`)!',
    color: '#0E7490',
    bg: '#ECFEFF',
    examples: [
      { w1: 'लक्ष्मी', w2: 'छाया', res: 'लक्ष्मीच्छाया', alt: 'लक्ष्मीछाया', en: 'shade/grace of Lakṣmī' },
      { w1: 'सा', w2: 'छाया', res: 'साच्छाया', alt: 'साछाया', en: 'that shadow' },
      { w1: 'बदरी', w2: 'छाया', res: 'बदरीच्छाया', alt: 'बदरीछाया', en: 'shade of the jujube tree' },
    ],
  },
  {
    id: 'jashtva_padanta',
    order: 3,
    section: '8.2',
    sectionLabel: 'Adhyāya 8.2 (Tripādī Begins · 8.2.1 पूर्वत्रासिद्धम्)',
    code: '8.2.39',
    sutra: 'झलां जशोऽन्ते',
    roman: 'jhalāṃ jaśo \'nte',
    nameSa: 'पदान्त-जश्त्वम्',
    nameEn: 'Word-Final Col 1–4 → Col 3 (Padānta Jaśtva)',
    padaccheda: [
      { sa: 'झलाम्', caseRole: '6th (Ṣaṣṭhī)', role: 'target', gloss: 'in place of झल् (Cols 1–4 of क..प + श्/ष्/स्/ह्)' },
      { sa: 'जशः', caseRole: '1st (Prathamā)', role: 'result', gloss: 'becomes जश् (Col 3: ग्, ज्, ड्, द्, ब्)' },
      { sa: 'अन्ते', caseRole: '7th (Saptamī)', role: 'scope', gloss: 'at the END of a पद' },
    ],
    anuvritti: [
      { word: 'पदस्य', from: '8.1.16', role: 'scope', meaning: '6th: of a complete inflected word (पद)' },
    ],
    eq: {
      kind: 'target_place',
      target: { vib: '6th · TARGET', sa: 'झलाम्', sub: 'Cols 1–4 (क्..भ्) + श्/ष्/स्/ह्' },
      result: { vib: '1st · RESULT', sa: 'जशः', sub: 'Col 3 (ग्, ज्, ड्, द्, ब्)' },
      place:  { vib: '7th · PLACE', sa: 'अन्ते (पदस्य)', sub: 'at word-end (before anything!)' },
    },
    formula: 'Padānta क्/ख्/ग्/घ् → ग् • च्.. → ज् • ट्.. → ड् • त्.. → द् • प्.. → ब्',
    condition: 'ANY word-final `झल्` (`6th`, Cols 1–4 + श्/ष्/स्/ह्) at word-end (`7th: अन्ते`) fires FIRST in Tripādī and becomes its **Col 3 letter (`ग्, ज्, ड्, द्, ब्`)** — even before a vowel! Later 8.4 rules then reshape that Col-3 letter if needed.',
    mnemonic: 'THE MASTER FOUNDATION OF TRIPĀDĪ! Step 1 at almost every consonant word-end: drop `झल्` to its **Col 3 letter (`ग्, ज्, ड्, द्, ब्`)**!',
    trap: 'Even in `सत् + चित् = सच्चित्`, `8.2.39` fires FIRST (`त् → द्`), then `8.4.40` (`द् → ज्`), then `8.4.55` (`ज् → च्`)! Because `8.2.39` precedes `8.4.55`, Tripādī runs top-to-bottom!',
    color: '#1D4ED8',
    bg: '#EFF6FF',
    examples: [
      { w1: 'वाक्', w2: 'ईशः', res: 'वागीशः', en: 'lord of speech' },
      { w1: 'जगत्', w2: 'ईशः', res: 'जगदीशः', en: 'lord of the universe' },
      { w1: 'सत्', w2: 'आचारः', res: 'सदाचारः', en: 'noble conduct' },
      { w1: 'अच्', w2: 'अन्तः', res: 'अजन्तः', en: 'vowel-ending word' },
      { w1: 'षट्', w2: 'आननः', res: 'षडाननः', en: 'six-faced (Kārtikeya)' },
      { w1: 'सुप्', w2: 'अन्तः', res: 'सुबन्तः', en: 'nominal word (Subanta)' },
    ],
  },
  {
    id: 'nash_chavi',
    order: 4,
    section: '8.3',
    sectionLabel: 'Adhyāya 8.3 (Padānta Nasal, म् & ङम् Chains)',
    code: '8.3.7',
    sutra: 'नश्छव्यप्रशान्',
    roman: 'naś chavy apraśān',
    nameSa: 'नकार-रुत्वम् (छवि)',
    nameEn: 'Padānta n → ṃs/ṃś/ṃṣ before chav + am',
    padaccheda: [
      { sa: 'नः', caseRole: '6th (Ṣaṣṭhī)', role: 'target', gloss: 'in place of padānta न्' },
      { sa: 'छवि', caseRole: '7th (Saptamī)', role: 'right', gloss: 'before छव् (च्, छ्, ट्, ठ्, त्, थ्)' },
      { sa: 'अप्रशान्', caseRole: '1st (Neg.)', role: 'mod', gloss: 'except the word प्रशान्' },
    ],
    anuvritti: [
      { word: 'रुः', from: '8.3.1', role: 'result', meaning: '1st: becomes रुँ (→ ं + विसर्ग → ंस् via 8.3.34!)' },
      { word: 'अम्परे', from: '8.3.6', role: 'right', meaning: '7th: when the छव् letter is followed by अम् (vowels + ह्, य्, व्, र्, ल् + ञ्, म्, ङ्, ण्, न् — from 8.3.6 पुमः खय्यम्परे!)' },
      { word: 'पदस्य', from: '8.1.16', role: 'scope', meaning: '6th: word-final' },
    ],
    eq: {
      kind: 'target_right',
      target: { vib: '6th · TARGET', sa: 'नः (अप्रशान्)', sub: 'word-final न् (not प्रशान्)' },
      result: { vib: '1st · RESULT', sa: 'रुः → ंश् / ंष् / ंस्', sub: 'dot (ं) + श्/ष्/स्', from: '8.3.1' },
      right:  { vib: '7th · RIGHT', sa: 'छवि (+ अम्परे)', sub: 'च्/छ्, ट्/ठ्, त्/थ् (+ अम्: vowel/ह्-य्-व्-र्-ल्/nasal)', from: '8.3.6' },
    },
    formula: 'Padānta न् + च्/छ् → ंश्च्/ंश्छ् • + ट्/ठ् → ंष्ट्/ंष्ठ् • + त्/थ् → ंस्त्/ंस्थ्',
    condition: 'Word-final `न्` (`6th`, except `प्रशान्`) followed by `छव्` (`7th`: `च्/छ्`, `ट्/ठ्`, `त्/थ्`, itself followed by `अम्` = vowel / `ह्-य्-व्-र्-ल्` / Col-5 nasal)!',
    mnemonic: 'Why do you see `तांश्च` (`तान् + च`) or `भवांश्चरति` (`भवान् + चरति`) everywhere? Word-final `न्` splits into **`ं` + `श् / ष् / स्`** via `8.3.7` + `8.3.34` + `8.4.40/41`!',
    trap: 'ONLY triggers before `च्/छ्/ट्/ठ्/त्/थ्` (NEVER before `क्/ख्` or `प्/फ्`!). And `प्रशान्` is explicitly exempted (`प्रशान् तनोति`)!',
    color: '#0F766E',
    bg: '#F0FDFA',
    examples: [
      { w1: 'तान्', w2: 'च', res: 'तांश्च', en: 'and them' },
      { w1: 'भवान्', w2: 'चरति', res: 'भवांश्चरति', en: 'you walk' },
      { w1: 'चक्रिन्', w2: 'त्रायस्व', res: 'चक्रिंस्त्रायस्व', en: 'O discus-bearer, protect!' },
      { w1: 'कस्मिन्', w2: 'चित्', res: 'कस्मिंश्चित्', en: 'in a certain...' },
    ],
  },
  {
    id: 'mo_anusvarah',
    order: 5,
    section: '8.3',
    sectionLabel: 'Adhyāya 8.3 (Padānta Nasal, म् & ङम् Chains)',
    code: '8.3.23',
    sutra: 'मोऽनुस्वारः',
    roman: 'mo \'nusvāraḥ',
    nameSa: 'अनुस्वार-सन्धिः',
    nameEn: 'Word-Final m → Anusvāra before Consonant',
    padaccheda: [
      { sa: 'मः', caseRole: '6th (Ṣaṣṭhī)', role: 'target', gloss: 'in place of padānta म्' },
      { sa: 'अनुस्वारः', caseRole: '1st (Prathamā)', role: 'result', gloss: 'becomes अनुस्वार (ं)' },
    ],
    anuvritti: [
      { word: 'हलि', from: '8.3.22', role: 'right', meaning: '7th: ONLY when followed by a CONSONANT (हल्)!' },
      { word: 'पदस्य', from: '8.1.16', role: 'scope', meaning: '6th: at word-end' },
    ],
    eq: {
      kind: 'target_right',
      target: { vib: '6th · TARGET', sa: 'मः (पदस्य)', sub: 'word-final म्' },
      result: { vib: '1st · RESULT', sa: 'अनुस्वारः', sub: 'becomes ं' },
      right:  { vib: '7th · RIGHT', sa: 'हलि', sub: 'ANY consonant', from: '8.3.22' },
    },
    formula: 'Padānta म् + ANY Consonant (हल्) → ं (then optionally Col-5 nasal via 8.4.59!)',
    condition: 'Word-final `म्` (`6th`) followed by ANY consonant (`7th: हलि`). Later, `8.4.59` optionally turns that `ं` into the Col-5 nasal (`ङ्/ञ्/ण्/न्/म्`) of the following varga letter!',
    mnemonic: '**Consonant ahead → dot on top (`ं`)!** **Vowel or Sentence-end ahead → keep `म्`!** (`हरिं वन्दे` vs `अहमस्मि`!)',
    trap: 'NEVER write `ं` at the end of a sentence (`रामम् ।`) or before a vowel (`अहम् + अस्मि = अहमस्मि`, NOT `अहं अस्मि`)!',
    color: '#0F766E',
    bg: '#F0FDFA',
    examples: [
      { w1: 'हरिम्', w2: 'वन्दे', res: 'हरिं वन्दे', en: 'I bow to Hari' },
      { w1: 'सत्यम्', w2: 'वद', res: 'सत्यं वद', en: 'speak the truth' },
      { w1: 'धर्मम्', w2: 'चर', res: 'धर्मं चर', alt: 'धर्मञ्चर', en: 'practice dharma' },
      { w1: 'रामम्', w2: 'नमामि', res: 'रामं नमामि', alt: 'रामन्नमामि', en: 'I bow to Rāma' },
    ],
  },
  {
    id: 'nashca_apadantasya',
    order: 6,
    section: '8.3',
    sectionLabel: 'Adhyāya 8.3 (Padānta & Internal Nasal, म् & ङम् Chains)',
    code: '8.3.24',
    sutra: 'नश्चापदान्तस्य झलि',
    roman: 'naś cāpadāntasya jhali',
    nameSa: 'अपदान्त न्/म्-अनुस्वारः',
    nameEn: 'Internal n / m → Anusvāra before jhal (Feeds 8.4.58!)',
    padaccheda: [
      { sa: 'नः', caseRole: '6th (Ṣaṣṭhī)', role: 'target', gloss: 'in place of न् (and म् via च from 8.3.23!)' },
      { sa: 'च', caseRole: 'Avyaya', role: 'mod', gloss: 'and (pulls down मः + अनुस्वारः from 8.3.23!)' },
      { sa: 'अपदान्तस्य', caseRole: '6th (Ṣaṣṭhī)', role: 'scope', gloss: 'of a NON-word-final (internal) न् / म्!' },
      { sa: 'झलि', caseRole: '7th (Saptamī)', role: 'right', gloss: 'before झल् (Cols 1–4 of क..प + श्/ष्/स्/ह्)' },
    ],
    anuvritti: [
      { word: 'मः', from: '8.3.23', role: 'target', meaning: '6th: internal म् ALSO becomes anusvāra (via च!)' },
      { word: 'अनुस्वारः', from: '8.3.23', role: 'result', meaning: '1st: becomes anusvāra (ं) — then cascades to 8.4.58 if before यय्!' },
    ],
    eq: {
      kind: 'target_right',
      target: { vib: '6th · TARGET', sa: 'नः / मः (अपदान्त)', sub: 'internal न् or म् (not word-end)' },
      result: { vib: '1st · RESULT', sa: 'अनुस्वारः', sub: 'becomes ं (feeds 8.4.58!)', from: '8.3.23' },
      right:  { vib: '7th · RIGHT', sa: 'झलि', sub: 'Cols 1–4 (क्..भ्) + श्/ष्/स्/ह्' },
    },
    formula: 'Internal न्/म् + झल् → ं (stays ं before श्/ष्/स्/ह्; becomes Col-5 nasal before Cols 1–4 via 8.4.58!)',
    condition: 'INTERNAL (`6th: अपदान्तस्य`) `न्` or `म्` followed by `झल्` (`7th`: Cols 1–4 + `श्/ष्/स्/ह्`). This is the EXACT bridge sūtra that creates internal `ं` before `8.4.58` fires!',
    mnemonic: '**Why does `गम् + तव्यम्` become `गन्तव्यम्` and `यशान् + सि` become `यशांसि`?** Step 1: `8.3.24` turns internal `म्/न् → ं` (`गंतव्यम्`, `यशांसि`). Step 2: Before a varga letter (`यय्`), `8.4.58` turns `ं → Col-5 न्` (`गन्तव्यम्`); before `स्` (NOT in `यय्`), `ं` stays (`यशांसि`)!',
    trap: 'Compare `8.3.23` (**word-final `म्`** before ANY consonant `हल्`) vs `8.3.24` (**internal `न्` OR `म्`** before `झल्` — NEVER before Col-5 nasals or `य्/व्/र्/ल्`, so `मन्यते` keeps `न्`!).',
    color: '#0F766E',
    bg: '#F0FDFA',
    examples: [
      { w1: 'यशान्', w2: 'सि', res: 'यशांसि', en: 'glories (न्→ं before स्; stays ं!)' },
      { w1: 'आक्रम्', w2: 'स्यते', res: 'आक्रंस्यते', en: 'will step upon (म्→ं before स्!)' },
      { w1: 'मन्', w2: 'स्यते', res: 'मंस्यते', en: 'will think (न्→ं before स्!)' },
      { w1: 'गम्', w2: 'तव्यम्', res: 'गन्तव्यम्', en: 'should go (8.3.24 म्→ं → 8.4.58 ं→न्!)' },
      { w1: 'शम्', w2: 'करः', res: 'शङ्करः', en: 'Śaṅkara (8.3.24 म्→ं → 8.4.58 ं→ङ्!)' },
    ],
  },
  {
    id: 'kuktuk',
    order: 7,
    section: '8.3',
    sectionLabel: 'Adhyāya 8.3 (Padānta Nasal, म् & ङम् Chains)',
    code: '8.3.28',
    sutra: 'ङ्णोः कुक्टुक् शरि',
    roman: 'ṅṇoḥ kukṭuk śari',
    nameSa: 'कुक्-टुक् आगमः',
    nameEn: 'Optional k/ṭ Augment after ṅ/ṇ before ś/ṣ/s',
    padaccheda: [
      { sa: 'ङ्णोः', caseRole: '6th (Ṣaṣṭhī)', role: 'target', gloss: 'to padānta ङ् and ण् respectively' },
      { sa: 'कुक्टुक्', caseRole: '1st (Prathamā)', role: 'result', gloss: 'augments क् (after ङ्) and ट् (after ण्)' },
      { sa: 'शरि', caseRole: '7th (Saptamī)', role: 'right', gloss: 'before शर् (श्, ष्, स्)' },
    ],
    anuvritti: [
      { word: 'वा', from: '8.3.26', role: 'mod', meaning: 'optionally!' },
      { word: 'पदस्य', from: '8.1.16', role: 'scope', meaning: '6th: at word-end' },
    ],
    eq: {
      kind: 'augment',
      optional: true,
      modLabel: 'वा · Optional',
      left:   { vib: '6th · HOST', sa: 'ङ्णोः (पदस्य)', sub: 'word-final ङ् or ण्' },
      insert: { vib: '1st · INSERT (वा)', sa: 'कुक् / टुक्', sub: 'क् (after ङ्) / ट् (after ण्)' },
      right:  { vib: '7th · RIGHT', sa: 'शरि', sub: 'श्, ष्, स्' },
    },
    formula: 'Padānta ङ् + श्/ष्/स् → ङ्क् + श्/ष्/स् (opt.) • ण् + श्/ष्/स् → ण्ट् + श्/ष्/स् (opt.)',
    condition: 'Word-final `ङ्` or `ण्` (`6th`) before `शर्` (`7th`: `श्/ष्/स्`) — OPTIONALLY inserts Col-1 `क्` / `ट्` (`1st`)!',
    mnemonic: 'क-varga `ङ्` pops Col-1 `क्` (`प्राङ् + षष्ठः = प्राङ्क्षष्ठः`); ट-varga `ण्` pops Col-1 `ट्` (`सुगण् + षष्ठः = सुगण्ट्षष्ठः`)!',
    trap: 'Applies ONLY to `ङ्` and `ण्` (for `न् + स्`, see `8.3.30 नश्च`, which optionally inserts `धुट्/त्` → `सन् + सः = सन्त्सः`!).',
    color: '#0F766E',
    bg: '#F0FDFA',
    examples: [
      { w1: 'प्राङ्', w2: 'षष्ठः', res: 'प्राङ्क्षष्ठः', alt: 'प्राङ् षष्ठः', en: 'facing east, the sixth' },
      { w1: 'सुगण्', w2: 'षष्ठः', res: 'सुगण्ट्षष्ठः', alt: 'सुगण् षष्ठः', en: 'good counter, the sixth' },
    ],
  },
  {
    id: 'ngamut',
    order: 8,
    section: '8.3',
    sectionLabel: 'Adhyāya 8.3 (Padānta Nasal, म् & ङम् Chains)',
    code: '8.3.32',
    sutra: 'ङमो ह्रस्वादचि ङमुण्नित्यम्',
    roman: 'ṅamo hrasvād aci ṅamuṇ nityam',
    nameSa: 'ङमुडागमः (द्वित्वम्)',
    nameEn: 'Obligatory Doubling of ṅ / ṇ / n after Short Vowel before Vowel',
    padaccheda: [
      { sa: 'ङमः', caseRole: '5th (Pañcamī)', role: 'left', gloss: 'after padānta ङ्, ण्, न्' },
      { sa: 'ह्रस्वात्', caseRole: '5th (Pañcamī)', role: 'left', gloss: 'which follows a SHORT vowel!' },
      { sa: 'अचि', caseRole: '7th (Saptamī)', role: 'right', gloss: 'when followed by ANY vowel (अच्)' },
      { sa: 'ङमुट्', caseRole: '1st (Prathamā)', role: 'result', gloss: 'inserts identical ङ्/ण्/न् (टित् → at start of next vowel!)' },
      { sa: 'नित्यम्', caseRole: 'Avyaya', role: 'mod', gloss: 'OBLIGATORILY!' },
    ],
    anuvritti: [
      { word: 'पदस्य', from: '8.1.16', role: 'scope', meaning: '6th: word-final ङ्/ण्/न्' },
    ],
    eq: {
      kind: 'augment',
      left:   { vib: '5th · LEFT', sa: 'ह्रस्वात् ङमः', sub: 'short vowel + word-final ङ्/ण्/न्' },
      insert: { vib: '1st · INSERT (नित्यम्)', sa: 'ङमुट्', sub: 'doubles: ङ् / ण् / न्' },
      right:  { vib: '7th · RIGHT', sa: 'अचि', sub: 'any vowel (अच्)' },
    },
    formula: 'Short Vowel + (ङ् / ण् / न्) + Vowel → ङ्ङ / ण्ण / न्न + Vowel',
    condition: 'Word-final `ङ्`, `ण्`, or `न्` preceded by a **SHORT** vowel (`अ, इ, उ, ऋ`), followed by ANY vowel!',
    mnemonic: '**Short-N-Vowel = Double-N!** That\'s why `तस्मिन् + इति = तस्मिन्निति`, `सन् + अच्युतः = सन्नच्युतः`, `प्रत्यङ् + आत्मा = प्रत्यङ्ङात्मा`!',
    trap: '1) Check vowel length BEFORE `न्`! `तान् + अपि = तानपि` (NO doubling — `आ` is LONG!). 2) Does NOT double `म्` (`अहम् + अस्मि = अहमस्मि`, because `म्` is NOT in `ङम्`)!',
    color: '#0F766E',
    bg: '#F0FDFA',
    examples: [
      { w1: 'प्रत्यङ्', w2: 'आत्मा', res: 'प्रत्यङ्ङात्मा', en: 'the inner Self' },
      { w1: 'सुगण्', w2: 'ईशः', res: 'सुगण्णीशः', en: 'lord of skilled counters' },
      { w1: 'सन्', w2: 'अच्युतः', res: 'सन्नच्युतः', en: 'being Acyuta' },
      { w1: 'तस्मिन्', w2: 'इति', res: 'तस्मिन्निति', en: 'thus in that' },
    ],
  },
  {
    id: 'natva_core',
    order: 9,
    section: '8.4_natva',
    sectionLabel: 'Adhyāya 8.4 (Natva · 8.4.1–8.4.37 · Internal & Compound न् → ण्)',
    code: '8.4.1',
    sutra: 'रषाभ्यां नो णः समानपदे',
    roman: 'ra-ṣābhyāṃ no ṇaḥ samānapade',
    nameSa: 'णत्व-विधानम् (मूलसूत्रम्)',
    nameEn: 'Natva Core Rule (Internal n → ṇ after r / ṣ / ṛ)',
    padaccheda: [
      { sa: 'रषाभ्याम्', caseRole: '5th (Pañcamī)', role: 'left', gloss: 'after र् or ष् (+ ऋ/ॠ by Vārttika!)' },
      { sa: 'नः', caseRole: '6th (Ṣaṣṭhī)', role: 'target', gloss: 'in place of dental न्' },
      { sa: 'णः', caseRole: '1st (Prathamā)', role: 'result', gloss: 'becomes retroflex ण्!' },
      { sa: 'समानपदे', caseRole: '7th (Saptamī)', role: 'scope', gloss: 'ONLY inside ONE single word (not across separate words!)' },
    ],
    anuvritti: [
      { word: 'संहितायाम्', from: '8.2.108', role: 'scope', meaning: '7th: inside the same pada (also extended to compounds in 8.4.3–13)' },
    ],
    eq: {
      kind: 'left_target',
      left:   { vib: '5th · LEFT', sa: 'रषाभ्याम्', sub: 'र् / ष् (+ ऋ/ॠ)' },
      target: { vib: '6th · TARGET', sa: 'नः (समानपदे)', sub: 'न् inside same word' },
      result: { vib: '1st · RESULT', sa: 'णः', sub: 'becomes ण्' },
    },
    formula: '(र् / ष् / ऋ) + ... + न्  →  ण्  (inside ONE word!)',
    condition: 'Inside a single word (`समानपदे`), dental `न्` following `र्`, `ष्`, or `ऋ/ॠ` (Vārttika `ऋवर्णान्नस्य णत्वं वाच्यम्`) turns into retroflex **`ण्`**!',
    mnemonic: '**Why `रामेण` has `ण्` while `देवेन` has `न्`?** Because `राम` has **`र्`**, triggering `8.4.1`! `देव` has no `र्/ष्/ऋ`, so it stays dental `न्`!',
    trap: 'ONLY inside a single word (`समानपदे`) or listed compounds (`8.4.3–13`) — NEVER across two independent words (`रामः नमति` stays `न्`), and NEVER at word-end (`8.4.37`)!',
    color: '#0E7490',
    bg: '#ECFEFF',
    examples: [
      { w1: 'कर्', w2: 'अनम्', res: 'करणम्', en: 'instrument / doing (र् + अ + न → ण)' },
      { w1: 'नर्', w2: 'एन', res: 'नरेण', en: 'by a man (3rd Sg.)' },
      { w1: 'हर्', w2: 'अनम्', res: 'हरणम्', en: 'taking away' },
      { w1: 'पूर्', w2: 'नः', res: 'पूर्णः', en: 'full / complete' },
    ],
  },
  {
    id: 'natva_vyavaya',
    order: 10,
    section: '8.4_natva',
    sectionLabel: 'Adhyāya 8.4 (Natva · 8.4.1–8.4.37 · Internal & Compound न् → ण्)',
    code: '8.4.2',
    sutra: 'अट्कुप्वाङ्नुम्व्यवायेऽपि',
    roman: 'aṭ-ku-pv-āṅ-num-vyavāye \'pi',
    nameSa: 'णत्वम् (व्यवधानेऽपि)',
    nameEn: 'Natva Even Across Intervening Vowels, Velars & Labials',
    padaccheda: [
      { sa: 'अट्-कु-पु-आङ्-नुम्-व्यवाये', caseRole: '7th (Saptamī)', role: 'mod', gloss: 'even when separated by vowels/ह्/य्/व्/र् (अट्), कवर्ग (कु), पवर्ग (पु), आङ्, or नुम्!' },
      { sa: 'अपि', caseRole: 'Avyaya', role: 'mod', gloss: 'even!' },
    ],
    anuvritti: [
      { word: 'रषाभ्याम्', from: '8.4.1', role: 'left', meaning: '5th: after र् / ष् (+ ऋ)' },
      { word: 'नः', from: '8.4.1', role: 'target', meaning: '6th: dental न्' },
      { word: 'णः', from: '8.4.1', role: 'result', meaning: '1st: becomes retroflex ण्' },
      { word: 'समानपदे', from: '8.4.1', role: 'scope', meaning: '7th: inside the same word' },
    ],
    eq: {
      kind: 'left_target_right',
      left:   { vib: '5th · LEFT', sa: 'रषाभ्याम्', sub: 'र् / ष् / ऋ', from: '8.4.1' },
      target: { vib: '7th · IN-BETWEEN OK', sa: 'अट्-कु-पु-आङ्-नुम्', sub: 'vowels, ह्/य्/व्/र्, क-varga, प-varga, ं', stayOnly: true },
      right:  { vib: '6th · TARGET → 1st', sa: 'नः → णः', sub: 'न् still turns to ण्!', from: '8.4.1', isTransform: true, resultSa: 'णः', resultSub: 'becomes ण्' },
    },
    formula: '(र्/ष्/ऋ) + [ONLY vowels, ह्/य्/व्/र्, कवर्ग, पवर्ग, ं] + न्  →  ण्!',
    condition: 'The `र्/ष्` retroflex wave travels cleanly through throat/lip letters (`अट्`, `कवर्ग`, `पवर्ग`), turning a distant `न्` into `ण्` (`रामेण`, `पुष्पेण`, `नारायणः`, `रामाणाम्`, `ग्रहणम्`)!',
    mnemonic: '**Tongue-Free Tunnel!** Throat (`कवर्ग/ह्`), Lips (`पवर्ग/व्`), & Vowels don\'t move the tongue tip, so `र्/ष्` reaches `न्` (`रामेण`, `पुष्पेण`, `नारायणः`)! ANY tongue-tip letter (`च/ट/त-वर्ग`, `श्/स्/ल्`) breaks the wave (`रथेन`, `अर्चना`, `दर्शनेन`)!',
    trap: 'In `दर्शनेन`, palatal `श्` sits between `र्` and `न्` → breaks the tunnel → stays dental `न्`! In `रामेण`, labial `म्` + vowel `ए` are allowed → becomes `ण्`!',
    color: '#0E7490',
    bg: '#ECFEFF',
    examples: [
      { w1: 'राम्', w2: 'एन', res: 'रामेण', en: 'by Rāma (म् + ए are in पु + अट्!)' },
      { w1: 'पुष्प्', w2: 'एन', res: 'पुष्पेण', en: 'by a flower (प् + ए are in पु + अट्!)' },
      { w1: 'ग्रह्', w2: 'अनम्', res: 'ग्रहणम्', en: 'grasping / eclipse (ह् + अ are in अट्!)' },
      { w1: 'रम्', w2: 'अनम्', res: 'रमणम्', en: 'delighting (म् + अ are in पु + अट्!)' },
    ],
  },
  {
    id: 'natva_oshadhi',
    order: 11,
    section: '8.4_natva',
    sectionLabel: 'Adhyāya 8.4 (Natva · 8.4.1–8.4.37 · Internal & Compound न् → ण्)',
    code: '8.4.6',
    sutra: 'विभाषौषधिवनस्पतिभ्यः',
    roman: 'vibhāṣauṣadhi-vanaspatibhyaḥ',
    nameSa: 'ओषधि-वनस्पति-वन-णत्वम् (वा)',
    nameEn: 'Optional Compound Natva in vana after Herb / Tree Names',
    padaccheda: [
      { sa: 'विभाषा', caseRole: '1st (Optional)', role: 'mod', gloss: 'OPTIONALLY!' },
      { sa: 'ओषधि-वनस्पतिभ्यः', caseRole: '5th (Pañcamī)', role: 'left', gloss: 'after compound 1st-members naming herbs (ओषधि) or trees (वनस्पति) containing र्/ष्!' },
    ],
    anuvritti: [
      { word: 'वनम्', from: '8.4.4', role: 'target', meaning: '6th/1st: specifically for the 2nd member वन (its न् → ण्!)' },
      { word: 'पूर्वपदात्', from: '8.4.3', role: 'left', meaning: '5th: from a compound\'s 1st word (संहिता inside Samāsa)' },
      { word: 'रषाभ्यां नो णः', from: '8.4.1', role: 'result', meaning: 'र्/ष् turns following न् → ण्' },
    ],
    eq: {
      kind: 'left_target',
      optional: true,
      modLabel: 'विभाषा · Optional',
      left:   { vib: '5th · LEFT', sa: 'ओषधि-वनस्पतिभ्यः', sub: 'herb / tree 1st-word with र् / ष्' },
      target: { vib: '6th · TARGET', sa: 'वनम् (नः)', sub: 'न् of compound 2nd-word वनम्', from: '8.4.4' },
      result: { vib: '1st · RESULT', sa: 'वणम् (णः)', sub: 'becomes ण् (or stays न्)', from: '8.4.1' },
    },
    formula: '[Herb / Tree Name with र्/ष्] + वनम्  →  -वणम्  OR  -वनम्  (Optional!)',
    condition: 'A specialized Samāsa Natva rule right inside `8.4.1–13`: after names of herbs (`दूर्वा`, `दर्भ`) or trees (`शिरीष`, `बदरी`) containing `र्/ष्` (without blocking consonants after `र्/ष्`), `वनम्` OPTIONALLY becomes `वणम्`!',
    mnemonic: '**Anuvṛtti Showcase (`8.4.1 → 8.4.3 → 8.4.4 → 8.4.6`):** `8.4.6` only mentions *herbs/trees + optional* because `रषाभ्यां नो णः` flows from `8.4.1`, `पूर्वपदात्` from `8.4.3`, and `वनम्` from `8.4.4`!',
    trap: 'Compare `8.4.5` (obligatory for listed trees like `आम्रवणम्`, `खदिरवणम्`) vs `8.4.6` (OPTIONAL for general herbs/trees like `दूर्वावणम् / दूर्वावनम्`, `शिरीषवणम् / शिरीषवनम्`)!',
    color: '#0E7490',
    bg: '#ECFEFF',
    examples: [
      { w1: 'दूर्वा', w2: 'वनम्', res: 'दूर्वावणम्', alt: 'दूर्वावनम्', en: 'grove of dūrvā grass (herb — optional!)' },
      { w1: 'शिरीष', w2: 'वनम्', res: 'शिरीषवणम्', alt: 'शिरीषवनम्', en: 'forest of śirīṣa trees (tree — optional!)' },
      { w1: 'दर्भ', w2: 'वनम्', res: 'दर्भवणम्', alt: 'दर्भवनम्', en: 'grove of darbha grass (herb — optional!)' },
      { w1: 'बदरी', w2: 'वनम्', res: 'बदरीवणम्', alt: 'बदरीवनम्', en: 'grove of jujube trees (tree — optional!)' },
    ],
  },
  {
    id: 'natva_padanta_block',
    order: 12,
    section: '8.4_natva',
    sectionLabel: 'Adhyāya 8.4 (Natva · 8.4.1–8.4.37 · Internal & Compound न् → ण्)',
    code: '8.4.37',
    sutra: 'पदान्तस्य',
    roman: 'padāntasya',
    nameSa: 'पदान्त-णत्व-निषेधः',
    nameEn: 'Natva Blocker at Word-End (Why रामान् Stays Dental न्!)',
    padaccheda: [
      { sa: 'पदान्तस्य', caseRole: '6th (Ṣaṣṭhī)', role: 'target', gloss: 'for a word-final न् (पदान्त)' },
    ],
    anuvritti: [
      { word: 'न', from: '8.4.34', role: 'mod', meaning: 'DOES NOT apply!' },
      { word: 'रषाभ्यां नो णः', from: '8.4.1', role: 'result', meaning: 'Natva (न् → ण्) is BLOCKED at word-end!' },
    ],
    eq: {
      kind: 'target_place',
      blocked: true,
      modLabel: 'न · BLOCKED (8.4.34)',
      target: { vib: '6th · TARGET', sa: 'पदान्तस्य नः', sub: 'word-final न् (e.g. रामान्)' },
      result: { vib: 'न (8.4.34)', sa: 'STAYS न्', sub: 'NO णत्व (never ण्!)', from: '8.4.34' },
      place:  { vib: '6th · SCOPE', sa: 'पदान्ते', sub: 'at end of a word' },
    },
    formula: '(र्/ष्) + ... + Word-Final न्  →  STAYS न्! (NEVER ण्!)',
    condition: 'One-word sūtra powered by Anuvṛtti (`न` from `8.4.34` + `रषाभ्यां नो णः` from `8.4.1`): blocks `न् → ण्` whenever `न्` stands at the very end of a word (`पदान्त`)!',
    mnemonic: 'Why is 3rd Sg. `रामेण` (internal `न्` → `ण्`), while 2nd Pl. `रामान्` (`न्` at word-end) stays dental **`न्`**? **`पदान्तस्य (8.4.37)` blocks Natva at word-end!**',
    trap: 'Never write `रामाण्` or `पितॄण्`! Final `न्` of Accusative Plural (`रामान्`, `हरीन्`, `पितॄन्`) is protected by `8.4.37`!',
    color: '#9F1239',
    bg: '#FFF1F2',
    examples: [
      { w1: 'रामान्', w2: '।', res: 'रामान् ।', en: 'Rāmas (2nd Pl. — NOT रामाण्!)' },
      { w1: 'हरीन्', w2: '।', res: 'हरीन् ।', en: 'Haris (2nd Pl. — NOT हरीण्!)' },
      { w1: 'पितॄन्', w2: '।', res: 'पितॄन् ।', en: 'fathers (2nd Pl. — NOT पितॄण्!)' },
    ],
  },
  {
    id: 'shcutva',
    order: 13,
    section: '8.4a',
    sectionLabel: 'Adhyāya 8.4 (Part A · Place Assimilation: Ścutva, Ṣṭutva & Nasal)',
    code: '8.4.40',
    sutra: 'स्तोः श्चुना श्चुः',
    roman: 'stoḥ ścunā ścuḥ',
    nameSa: 'श्चुत्व-सन्धिः',
    nameEn: 'Ścutva (Dental → Palatal Assimilation)',
    padaccheda: [
      { sa: 'स्तोः', caseRole: '6th (Ṣaṣṭhī)', role: 'target', gloss: 'in place of स् or तवर्ग (त्, थ्, द्, ध्, न्)' },
      { sa: 'श्चुना', caseRole: '3rd (Tṛtīyā)', role: 'contact', gloss: 'in contact (LEFT or RIGHT!) with श् or चवर्ग' },
      { sa: 'श्चुः', caseRole: '1st (Prathamā)', role: 'result', gloss: 'becomes corresponding श् or चवर्ग (च्, छ्, ज्, झ्, ञ्)!' },
    ],
    anuvritti: [
      { word: 'संहितायाम्', from: '8.2.108', role: 'scope', meaning: '7th: in close contact (BOTH padānta & internal!)' },
    ],
    eq: {
      kind: 'either_side',
      target:  { vib: '6th · TARGET', sa: 'स्तोः', sub: 'स् + त-varga (त्, थ्, द्, ध्, न्)' },
      result:  { vib: '1st · RESULT', sa: 'श्चुः', sub: 'श् + च-varga (च्, छ्, ज्, झ्, ञ्)' },
      contact: { vib: '3rd · EITHER SIDE', sa: 'श्चुना', sub: 'श् + च-varga (Left OR Right!)' },
    },
    formula: 'स्→श् • त्→च् • थ्→छ् • द्→ज् • ध्→झ् • न्→ञ्  (touching श्/च्/छ्/ज्/झ्/ञ् on EITHER side!)',
    condition: 'Whenever dental `स् / तवर्ग` touches palatal `श् / चवर्ग` on EITHER side (`श्चुना` is 3rd case `योगे`, NOT 7th case)!',
    mnemonic: '**Tṛtīyā (`श्चुना`) = Two-Way Magnet!** Works rightward (`सत् + जनः = सज्जनः`) AND leftward (`याच् + ना = याच्ञा`, `यज् + नः = यज्ञः`)! Exact 1-to-1 row mapping (`1.3.10 यथासंख्यम्`)!',
    trap: 'BLOCKED after `श्` by `शात् (8.4.44)` → `प्रश् + नः = प्रश्नः` (NOT `प्रश्ञः`)!',
    color: '#6D28D9',
    bg: '#F5F3FF',
    examples: [
      { w1: 'सत्', w2: 'चित्', res: 'सच्चित्', en: 'existence-consciousness (8.2.39→8.4.40→8.4.55!)' },
      { w1: 'सत्', w2: 'जनः', res: 'सज्जनः', en: 'noble person' },
      { w1: 'उद्', w2: 'चारणम्', res: 'उच्चारणम्', en: 'pronunciation' },
      { w1: 'रामस्', w2: 'शेते', res: 'रामश्शेते', en: 'Rāma sleeps' },
      { w1: 'शार्ङ्गिन्', w2: 'जय', res: 'शार्ङ्गिञ्जय', en: 'be victorious, O Śārṅgin!' },
      { w1: 'यज्', w2: 'नः', res: 'यज्ञः', en: 'sacrifice (leftward Ścutva!)' },
    ],
  },
  {
    id: 'shtutva',
    order: 14,
    section: '8.4a',
    sectionLabel: 'Adhyāya 8.4 (Part A · Place Assimilation: Ścutva, Ṣṭutva & Nasal)',
    code: '8.4.41',
    sutra: 'ष्टुना ष्टुः',
    roman: 'ṣṭunā ṣṭuḥ',
    nameSa: 'ष्टुत्व-सन्धिः',
    nameEn: 'Ṣṭutva (Dental → Retroflex Assimilation)',
    padaccheda: [
      { sa: 'ष्टुना', caseRole: '3rd (Tṛtīyā)', role: 'contact', gloss: 'in contact (LEFT or RIGHT!) with ष् or टवर्ग' },
      { sa: 'ष्टुः', caseRole: '1st (Prathamā)', role: 'result', gloss: 'becomes corresponding ष् or टवर्ग (ट्, ठ्, ड्, ढ्, ण्)!' },
    ],
    anuvritti: [
      { word: 'स्तोः', from: '8.4.40', role: 'target', meaning: '6th: in place of स् or तवर्ग (carried straight from 8.4.40!)' },
    ],
    eq: {
      kind: 'either_side',
      target:  { vib: '6th · TARGET', sa: 'स्तोः', sub: 'स् + त-varga (त्, थ्, द्, ध्, न्)', from: '8.4.40' },
      result:  { vib: '1st · RESULT', sa: 'ष्टुः', sub: 'ष् + ट-varga (ट्, ठ्, ड्, ढ्, ण्)' },
      contact: { vib: '3rd · EITHER SIDE', sa: 'ष्टुना', sub: 'ष् + ट-varga (Left OR Right!)' },
    },
    formula: 'स्→ष् • त्→ट् • थ्→ठ् • द्→ड् • ध्→ढ् • न्→ण्  (touching ष्/ट्/ठ्/ड्/ढ्/ण् on EITHER side!)',
    condition: 'Whenever dental `स् / तवर्ग` touches retroflex `ष् / टवर्ग` on EITHER side — exact Anuvṛtti twin of `8.4.40`!',
    mnemonic: 'Look at Anuvṛtti magic: `8.4.41` is ONLY 2 words (`ष्टुना ष्टुः`) because it inherits `स्तोः` right from `8.4.40`! Works rightward (`तत् + टीका = तट्टीका`) & leftward (`कृष् + नः = कृष्णः`)!',
    trap: 'Overridden by `8.4.42 न पदान्ताट्टोरनाम्` when word-final `टवर्ग` precedes `स्/तवर्ग` (`षट् + सन्तः = षट्सन्तः`, NO Ṣṭutva!), and by `8.4.43 तोः षि` (`सन् + षष्ठः = सन्षष्ठः`, NO Ṣṭutva before `ष्`)!',
    color: '#6D28D9',
    bg: '#F5F3FF',
    examples: [
      { w1: 'तत्', w2: 'टीका', res: 'तट्टीका', en: 'its commentary' },
      { w1: 'उद्', w2: 'डयनम्', res: 'उड्डयनम्', en: 'flying upward' },
      { w1: 'रामस्', w2: 'षष्ठः', res: 'रामष्षष्ठः', en: 'Rāma, the sixth' },
      { w1: 'चक्रिन्', w2: 'ढौकसे', res: 'चक्रिण्ढौकसे', en: 'O Viṣṇu, you approach' },
      { w1: 'कृष्', w2: 'नः', res: 'कृष्णः', en: 'Kṛṣṇa (leftward Ṣṭutva!)' },
    ],
  },
  {
    id: 'shtutva_nishedha',
    order: 15,
    section: '8.4a',
    sectionLabel: 'Adhyāya 8.4 (Part A · Place Assimilation: Ścutva, Ṣṭutva & Nasal)',
    code: '8.4.42',
    sutra: 'न पदान्ताट्टोरनाम्',
    roman: 'na padāntāṭ ṭor anām',
    nameSa: 'ष्टुत्व-निषेधः (+ अनाम् अपवादः)',
    nameEn: 'Ṣṭutva Blocker after Word-Final ṭavarga (Except nām/navati/nagarī)',
    padaccheda: [
      { sa: 'न', caseRole: 'Negation', role: 'mod', gloss: 'DOES NOT apply!' },
      { sa: 'पदान्तात्', caseRole: '5th (Pañcamī)', role: 'left', gloss: 'after a word-final...' },
      { sa: 'टोः', caseRole: '5th (Pañcamī)', role: 'left', gloss: '...टवर्ग (ट्/ठ्/ड्/ढ्/ण्)' },
      { sa: 'अनाम्', caseRole: 'Exception', role: 'mod', gloss: 'EXCEPT before नाम् (+ नवति, नगरी by Vārttika!)' },
    ],
    anuvritti: [
      { word: 'स्तोः', from: '8.4.40', role: 'target', meaning: '6th: for following स् / तवर्ग' },
      { word: 'ष्टुः', from: '8.4.41', role: 'result', meaning: '1st: retroflexion (ष्टुत्व) is BLOCKED!' },
    ],
    eq: {
      kind: 'left_target',
      blocked: true,
      modLabel: 'न · BLOCKED (except नाम्/नवति/नगरी)',
      left:   { vib: '5th · LEFT', sa: 'पदान्तात् टोः', sub: 'word-final ट-varga (ट्/ठ्/ड्/ढ्/ण्)' },
      target: { vib: '6th · TARGET', sa: 'स्तोः', sub: 'following स् or त-varga', from: '8.4.40' },
      result: { vib: 'न (BLOCKED)', sa: 'NO ष्टुः', sub: 'stays स् / त-varga (except षण्णाम्!)' },
    },
    formula: 'Padānta ट्/ड् + स्/तवर्ग → NO Ṣṭutva! (EXCEPT षट् + नाम्/नवति/नगरी → षण्णाम् / षण्णवतिः)',
    condition: 'Blocks `8.4.41` right after a word-final ट-varga letter (`5th: पदान्तात् टोः`, e.g. `षट् + सन्तः`, `षट् + ते`), EXCEPT before `नाम् / नवति / नगरी`!',
    mnemonic: 'Look at the 3-sūtra chain: `8.4.40` (Ścutva) → `8.4.41` (Ṣṭutva) → `8.4.42` (Blocks Ṣṭutva after padānta `ट्`, except `षण्णाम्` = 6 of them)!',
    trap: 'In `षट् + नाम्`, the exception `अनाम्` ALLOWS `8.4.41` (`न्→ण्`), and `8.4.45` turns `ड्→ण्` → **`षण्णाम्`** (double `ण्`)!',
    color: '#9F1239',
    bg: '#FFF1F2',
    examples: [
      { w1: 'षट्', w2: 'सन्तः', res: 'षट्सन्तः', en: 'six noble people (Ṣṭutva BLOCKED!)' },
      { w1: 'षट्', w2: 'ते', res: 'षट्ते', en: 'those six (Ṣṭutva BLOCKED!)' },
      { w1: 'षट्', w2: 'नाम्', res: 'षण्णाम्', en: 'of the six (अनाम् exception ALLOWS Ṣṭutva!)' },
      { w1: 'षट्', w2: 'नवतिः', res: 'षण्णवतिः', en: 'ninety-six (Vārttika exception!)' },
    ],
  },
  {
    id: 'shat_nishedha',
    order: 16,
    section: '8.4a',
    sectionLabel: 'Adhyāya 8.4 (Part A · Place Assimilation: Ścutva, Ṣṭutva & Nasal)',
    code: '8.4.44',
    sutra: 'शात्',
    roman: 'śāt',
    nameSa: 'श्चुत्व-निषेधः (शात् परस्य)',
    nameEn: 'Ścutva Blocker after ś (Why प्रश्नः stays न्!)',
    padaccheda: [
      { sa: 'शात्', caseRole: '5th (Pañcamī)', role: 'left', gloss: 'after श्' },
    ],
    anuvritti: [
      { word: 'न', from: '8.4.42', role: 'mod', meaning: 'DOES NOT apply!' },
      { word: 'तोः', from: '8.4.43', role: 'target', meaning: '6th: for तवर्ग (त्..न्) following श्' },
      { word: 'श्चुः', from: '8.4.40', role: 'result', meaning: '1st: palatalization is BLOCKED!' },
    ],
    eq: {
      kind: 'left_target',
      blocked: true,
      modLabel: 'न · BLOCKED (8.4.42)',
      left:   { vib: '5th · LEFT', sa: 'शात्', sub: 'after श्' },
      target: { vib: '6th · TARGET', sa: 'तोः', sub: 'त-varga (त्, थ्, द्, ध्, न्)', from: '8.4.43' },
      result: { vib: 'न (BLOCKED)', sa: 'NO श्चुः', sub: 'stays त-varga (प्रश्नः, NOT प्रश्ञः!)', from: '8.4.40' },
    },
    formula: 'श् + तवर्ग (त्/थ्/द्/ध्/न्) → NO Ścutva! (e.g. प्रश् + नः = प्रश्नः)',
    condition: 'A ONE-WORD sūtra (`शात्`) powered 100% by Anuvṛtti (`न` + `तोः` + `श्चुः`)! Blocks palatalization of `तवर्ग` when it comes *after* `श्`.',
    mnemonic: 'Anuvṛtti Masterpiece! Just ONE word `शात्` explains why `यज् + नः = यज्ञः` palatalizes (`8.4.40`), while `प्रश् + नः = प्रश्नः` does NOT (`8.4.44`)!',
    trap: 'ONLY blocks `तवर्ग` AFTER `श्` (`प्रश्नः`, `विश्नः`). Before `श्`, Ścutva still runs normally (`सत् + शीलः = सच्छीलः`)!',
    color: '#9F1239',
    bg: '#FFF1F2',
    examples: [
      { w1: 'प्रश्', w2: 'नः', res: 'प्रश्नः', en: 'question (NOT प्रश्ञः!)' },
      { w1: 'विश्', w2: 'नः', res: 'विश्नः', en: 'lustre / entering (NOT विश्ञः!)' },
    ],
  },
  {
    id: 'anunasika',
    order: 17,
    section: '8.4a',
    sectionLabel: 'Adhyāya 8.4 (Part A · Place Assimilation: Ścutva, Ṣṭutva & Nasal)',
    code: '8.4.45',
    sutra: 'यरोऽनुनासिकेऽनुनासिको वा',
    roman: 'yaro \'nunāsike \'nunāsiko vā',
    nameSa: 'अनुनासिक-सन्धिः',
    nameEn: 'Nasal Assimilation (Padānta यर् → Own Col-5 Nasal before Nasal)',
    padaccheda: [
      { sa: 'यरः', caseRole: '6th (Ṣaṣṭhī)', role: 'target', gloss: 'in place of word-final यर् (any consonant except ह्)' },
      { sa: 'अनुनासिके', caseRole: '7th (Saptamī)', role: 'right', gloss: 'before a Col-5 nasal (ङ्, ञ्, ण्, न्, म्)' },
      { sa: 'अनुनासिकः', caseRole: '1st (Prathamā)', role: 'result', gloss: 'becomes its OWN varga\'s Col-5 nasal (ङ्, ञ्, ण्, न्, म्)!' },
      { sa: 'वा', caseRole: 'Avyaya', role: 'mod', gloss: 'optionally (obligatory before प्रत्यय like मयट्/मात्रच्!)' },
    ],
    anuvritti: [
      { word: 'पदान्तस्य', from: '8.4.37', role: 'scope', meaning: '6th: at word-end (matching 6th-case यरः!)' },
    ],
    eq: {
      kind: 'target_right',
      optional: true,
      modLabel: 'वा · Opt. (Obligatory before मय/मात्र)',
      target: { vib: '6th · TARGET', sa: 'यरः (पदान्त)', sub: 'Cols 1–4 of क..प (e.g. क्/ग्, ट्/ड्, त्/द्, प्/ब्)' },
      result: { vib: '1st · RESULT', sa: 'अनुनासिकः', sub: 'OWN varga\'s Col 5 (ङ्, ञ्, ण्, न्, म्)' },
      right:  { vib: '7th · RIGHT', sa: 'अनुनासिके', sub: 'Col-5 nasal (न् / म्)' },
    },
    formula: 'Padānta क्/ग्→ङ् • च्/ज्→ञ् • ट्/ड्→ण् • त्/द्→न् • प्/ब्→म्  (before न् / म्)',
    condition: 'Word-final `यर्` (`6th`: Cols 1–4 of क..प) before a Col-5 nasal (`7th`: `न्` or `म्`). Optional between separate words (`जगन्नाथः / जगद्नाथः`), **OBLIGATORY** before suffixes like `-मय` / `-मात्र` (`वाङ्मयः`, `चिन्मयम्` via Vārttika `प्रत्यये भाषायां नित्यम्`)!',
    mnemonic: '**Target + Nasal → Col 5 of the TARGET\'S OWN varga row!** (`क्→ङ्` in `वाङ्मयः`, `ट्→ण्` in `षण्मासः`, `त्→न्` in `जगन्नाथः`, `प्→म्` in `अम्मयम्`)!',
    trap: 'Compare `8.4.45` (Target becomes its **OWN** varga\'s Col 5: `वाक् + मयः = वाङ्मयः`, क-varga `ङ्`!) vs `8.4.58` (Anusvāra becomes the **FOLLOWING** consonant\'s Col 5: `सं + करः = शङ्करः`)!',
    color: '#6D28D9',
    bg: '#F5F3FF',
    examples: [
      { w1: 'वाक्', w2: 'मयः', res: 'वाङ्मयः', en: 'literature (obligatory before मयट्!)' },
      { w1: 'जगत्', w2: 'नाथः', res: 'जगन्नाथः', alt: 'जगद्नाथः', en: 'lord of the world' },
      { w1: 'षट्', w2: 'मासः', res: 'षण्मासः', alt: 'षड्मासः', en: 'six months' },
      { w1: 'चित्', w2: 'मयम्', res: 'चिन्मयम्', en: 'made of pure consciousness' },
      { w1: 'एतत्', w2: 'मुरारिः', res: 'एतन्मुरारिः', alt: 'एतद्मुरारिः', en: 'this Murāri' },
    ],
  },
  {
    id: 'jashtva_apadanta',
    order: 18,
    section: '8.4b',
    sectionLabel: 'Adhyāya 8.4 (Part B · Voicing, Devoicing, Parasavarṇa, Latva & Chhatva)',
    code: '8.4.53',
    sutra: 'झलां जश् झशि',
    roman: 'jhalāṃ jaś jhaśi',
    nameSa: 'अपदान्त-जश्त्वम्',
    nameEn: 'Internal Col 1–4 → Col 3 before Cols 3–4 (Apadānta Jaśtva)',
    padaccheda: [
      { sa: 'झलाम्', caseRole: '6th (Ṣaṣṭhī)', role: 'target', gloss: 'in place of internal झल् (Cols 1–4 of क..प + श्/ष्/स्/ह्)' },
      { sa: 'जश्', caseRole: '1st (Prathamā)', role: 'result', gloss: 'becomes Col 3 (ग्, ज्, ड्, द्, ब्)' },
      { sa: 'झशि', caseRole: '7th (Saptamī)', role: 'right', gloss: 'before झश् (Cols 3 & 4: ग्/घ्, ज्/झ्, ड्/ढ्, द्/ध्, ब्/भ्!)' },
    ],
    anuvritti: [
      { word: 'संहितायाम्', from: '8.2.108', role: 'scope', meaning: '7th: inside a word (अपदान्त — NOT needing word-end!)' },
    ],
    eq: {
      kind: 'target_right',
      target: { vib: '6th · TARGET', sa: 'झलाम् (अपदान्त)', sub: 'internal Cols 1–4 (e.g. ध्, भ्, घ्)' },
      result: { vib: '1st · RESULT', sa: 'जश्', sub: 'Col 3 (ग्, ज्, ड्, द्, ब्)' },
      right:  { vib: '7th · RIGHT', sa: 'झशि', sub: 'Cols 3 & 4 (ग्/घ्..ब्/भ्)' },
    },
    formula: 'Internal Col 4/2/1 + Col 3/4 → Col 3 + Col 3/4 (e.g. ध् + ध → द्ध, भ् + ध → ब्ध)',
    condition: 'INSIDE a word (`अपदान्त`, e.g. Dhātu + Kṛdanta suffix `-त/-धा`), `झल्` (`6th`) before `झश्` (`7th`: Cols 3–4) drops to **Col 3 (`ग्, ज्, ड्, द्, ब्`)** (`1st`)!',
    mnemonic: '**Col 4 + Col 4 → Col 3 + Col 4!** That\'s why `बुध् + धः = बुद्धः` (NOT `बुध्धः`), `लभ् + धा = लब्धा`, `सिध् + धिः = सिद्धिः`, `दुघ् + धम् = दुग्धम्`!',
    trap: 'Contrast `8.2.39 झलां जशोऽन्ते` (at WORD-END before anything) vs `8.4.53 झलां जश् झशि` (INSIDE a word specifically before Cols 3–4 `झश्`)!',
    color: '#1D4ED8',
    bg: '#EFF6FF',
    examples: [
      { w1: 'बुध्', w2: 'धः', res: 'बुद्धः', en: 'awakened (after झषस्तथोर्धोऽधः 8.2.40!)' },
      { w1: 'लभ्', w2: 'धा', res: 'लब्धा', en: 'gainer / attained' },
      { w1: 'सिध्', w2: 'धिः', res: 'सिद्धिः', en: 'accomplishment' },
      { w1: 'दुघ्', w2: 'धम्', res: 'दुग्धम्', en: 'milk' },
      { w1: 'युध्', w2: 'धम्', res: 'युद्धम्', en: 'battle' },
    ],
  },
  {
    id: 'cartva',
    order: 19,
    section: '8.4b',
    sectionLabel: 'Adhyāya 8.4 (Part B · Voicing, Devoicing, Parasavarṇa, Latva & Chhatva)',
    code: '8.4.55',
    sutra: 'खरि च',
    roman: 'khari ca',
    nameSa: 'चर्त्व-सन्धिः',
    nameEn: 'Cartva (Cols 1–4 → Col 1 before khar: Cols 1–2 + श्/ष्/स्)',
    padaccheda: [
      { sa: 'खरि', caseRole: '7th (Saptamī)', role: 'right', gloss: 'before खर् (Cols 1–2 of क..प + श्/ष्/स्)' },
      { sa: 'च', caseRole: 'Avyaya', role: 'mod', gloss: 'and (pulls down चर् from 8.4.54!)' },
    ],
    anuvritti: [
      { word: 'झलाम्', from: '8.4.53', role: 'target', meaning: '6th: in place of ANY झल् (Cols 1–4 + श्/ष्/स्/ह्)' },
      { word: 'चर्', from: '8.4.54', role: 'result', meaning: '1st: becomes Col 1 (क्, च्, ट्, त्, प्)!' },
    ],
    eq: {
      kind: 'target_right',
      target: { vib: '6th · TARGET', sa: 'झलाम्', sub: 'Cols 1–4 (ग्/घ्..ब्/भ्)', from: '8.4.53' },
      result: { vib: '1st · RESULT', sa: 'चर्', sub: 'Col 1 (क्, च्, ट्, त्, प्)', from: '8.4.54' },
      right:  { vib: '7th · RIGHT', sa: 'खरि', sub: 'Cols 1–2 (क्/ख्..प्/फ्) + श्/ष्/स्' },
    },
    formula: 'ग्/घ्→क् • ज्/झ्→च् • ड्/ढ्→ट् • द्/ध्→त् • ब्/भ्→प्  (before ANY Col 1–2 or श्/ष्/स्!)',
    condition: 'ANY `झल्` (`6th`, Cols 1–4) followed by ANY `खर्` (`7th`: Cols 1–2 + `श्/ष्/स्`) snaps to **Col 1 (`क्, च्, ट्, त्, प्`)** (`1st`)!',
    mnemonic: '**Col 1–2 or श्/ष्/स् ahead (`खर्`) → snap to Col 1 (`क्, च्, ट्, त्, प्`)!** Watch the famous Tripādī 3-step cascade: `सत् + चित् → सद् (8.2.39) → सज् (8.4.40) → सच्चित् (8.4.55)`!',
    trap: 'Students wonder: "Why did `8.2.39` voice `त् → द्` if `8.4.55` just turns `द् → त्` back?" Because in `तद् + परः = तत्परः` or `सद् + कारः = सत्कारः` the base ends in `द्`, AND in `सत् + चित्` voicing happens first before Ścutva!',
    color: '#B45309',
    bg: '#FFFBEB',
    examples: [
      { w1: 'सद्', w2: 'कारः', res: 'सत्कारः', en: 'hospitality / honor' },
      { w1: 'तद्', w2: 'परः', res: 'तत्परः', en: 'devoted / intent upon' },
      { w1: 'उद्', w2: 'पन्नः', res: 'उत्पन्नः', en: 'born / arisen' },
      { w1: 'विपद्', w2: 'कालः', res: 'विपत्कालः', en: 'time of calamity' },
      { w1: 'लभ्', w2: 'स्यते', res: 'लप्स्यते', en: 'will obtain (internal Cartva!)' },
    ],
  },
  {
    id: 'va_avasane',
    order: 20,
    section: '8.4b',
    sectionLabel: 'Adhyāya 8.4 (Part B · Voicing, Devoicing, Parasavarṇa, Latva & Chhatva)',
    code: '8.4.56',
    sutra: 'वावसाने',
    roman: 'vāvasāne',
    nameSa: 'अवसान-चर्त्वम् (वा)',
    nameEn: 'Optional Col 3 → Col 1 at Pause / Sentence End',
    padaccheda: [
      { sa: 'वा', caseRole: 'Avyaya', role: 'mod', gloss: 'OPTIONALLY!' },
      { sa: 'अवसाने', caseRole: '7th (Saptamī)', role: 'right', gloss: 'at pause / end of utterance (अवसान)' },
    ],
    anuvritti: [
      { word: 'झलाम्', from: '8.4.53', role: 'target', meaning: '6th: in place of word-final झल् (already Col 3 via 8.2.39!)' },
      { word: 'चर्', from: '8.4.54', role: 'result', meaning: '1st: optionally becomes Col 1 (क्, ट्, त्, प्)' },
    ],
    eq: {
      kind: 'target_place',
      optional: true,
      modLabel: 'वा · Optional',
      target: { vib: '6th · TARGET', sa: 'झलाम् (जश्)', sub: 'word-final Col 3 (ग्, ड्, द्, ब्)', from: '8.4.53' },
      result: { vib: '1st · RESULT', sa: 'चर्', sub: 'Col 1 (क्, ट्, त्, प्)', from: '8.4.54' },
      place:  { vib: '7th · PLACE', sa: 'अवसाने', sub: 'at pause / sentence end (।)' },
    },
    formula: 'Sentence-final ग्/ड्/द्/ब् → optionally क्/ट्/त्/प् (e.g. वाग् / वाक्, तस्माद् / तस्मात्)',
    condition: 'At the very end of a sentence/clause (`7th: अवसाने`), the Col-3 output of `8.2.39` (`6th`) can OPTIONALLY (`वा`) become Col-1 `चर्` (`1st`)!',
    mnemonic: 'Why do textbooks print BOTH `तस्मात्` and `तस्माद्`, `वाक्` and `वाग्`, `सुहृत्` and `सुहृद्` at sentence end? **`8.2.39` gives `द्/ग्`, and `8.4.56` optionally gives `त्/क्`!**',
    trap: 'ONLY at pause (`अवसान`)! If a vowel follows (`तस्माद् एव`), `8.4.56` does NOT apply — it stays `द्` (`तस्मादेव`)!',
    color: '#B45309',
    bg: '#FFFBEB',
    examples: [
      { w1: 'वाग्', w2: '।', res: 'वाक् ।', alt: 'वाग् ।', en: 'speech (at pause)' },
      { w1: 'सुहृद्', w2: '।', res: 'सुहृत् ।', alt: 'सुहृद् ।', en: 'friend (at pause)' },
      { w1: 'तस्माद्', w2: '।', res: 'तस्मात् ।', alt: 'तस्माद् ।', en: 'therefore (at pause)' },
    ],
  },
  {
    id: 'parasavarna_int',
    order: 21,
    section: '8.4b',
    sectionLabel: 'Adhyāya 8.4 (Part B · Voicing, Devoicing, Parasavarṇa, Latva & Chhatva)',
    code: '8.4.58',
    sutra: 'अनुस्वारस्य ययि परसवर्णः',
    roman: 'anusvārasya yayi parasavarṇaḥ',
    nameSa: 'अपदान्त-परसवर्णः',
    nameEn: 'Internal Anusvāra → Following Letter\'s Col-5 Nasal',
    padaccheda: [
      { sa: 'अनुस्वारस्य', caseRole: '6th (Ṣaṣṭhī)', role: 'target', gloss: 'in place of internal anusvāra (ं)' },
      { sa: 'ययि', caseRole: '7th (Saptamī)', role: 'right', gloss: 'before यय् (all 25 varga letters + य्/व्/र्/ल् — NOT श्/ष्/स्/ह्!)' },
      { sa: 'परसवर्णः', caseRole: '1st (Prathamā)', role: 'result', gloss: 'becomes the Col-5 nasal of the FOLLOWING letter\'s varga!' },
    ],
    anuvritti: [
      { word: 'संहितायाम्', from: '8.2.108', role: 'scope', meaning: '7th: inside a word (obligatory!)' },
    ],
    eq: {
      kind: 'target_right',
      target: { vib: '6th · TARGET', sa: 'अनुस्वारस्य', sub: 'internal ं (inside a word)' },
      result: { vib: '1st · RESULT', sa: 'परसवर्णः', sub: 'Col 5 of RIGHT\'s varga (ङ्/ञ्/ण्/न्/म्)' },
      right:  { vib: '7th · RIGHT', sa: 'ययि', sub: 'any of 25 varga letters + य्/व्/र्/ल्' },
    },
    formula: 'Internal ं + कवर्ग→ङ् • + चवर्ग→ञ् • + टवर्ग→ण् • + तवर्ग→न् • + पवर्ग→म्',
    condition: 'Internal (non-padānta) `ं` (`6th`) followed by any `यय्` letter (`7th`) MUST transform into the **Col-5 nasal** (`1st`) of the next letter\'s varga!',
    mnemonic: '**Dot copies the NEXT letter\'s nose!** `शं+करः = शङ्करः`, `सं+चयः = सञ्चयः`, `कं+ठः = कण्ठः`, `शां+तः = शान्तः`, `गुं+फितः = गुम्फितः`!',
    trap: 'NEVER changes before `श्, ष्, स्, ह्` (they are NOT in `यय्`!): `संसारः`, `सिंहः`, `वंशः` keep `ं`!',
    color: '#15803D',
    bg: '#F0FDF4',
    examples: [
      { w1: 'शं', w2: 'करः', res: 'शङ्करः', en: 'Śaṅkara (auspicious maker)' },
      { w1: 'अं', w2: 'कितः', res: 'अङ्कितः', en: 'marked' },
      { w1: 'सं', w2: 'चयः', res: 'सञ्चयः', en: 'accumulation' },
      { w1: 'शां', w2: 'तः', res: 'शान्तः', en: 'peaceful' },
      { w1: 'गुं', w2: 'फितः', res: 'गुम्फितः', en: 'strung / woven' },
    ],
  },
  {
    id: 'parasavarna_padanta',
    order: 22,
    section: '8.4b',
    sectionLabel: 'Adhyāya 8.4 (Part B · Voicing, Devoicing, Parasavarṇa, Latva & Chhatva)',
    code: '8.4.59',
    sutra: 'वा पदान्तस्य',
    roman: 'vā padāntasya',
    nameSa: 'पदान्त-परसवर्णः (वा)',
    nameEn: 'Optional Word-Final Anusvāra → Following Letter\'s Col-5 Nasal',
    padaccheda: [
      { sa: 'वा', caseRole: 'Avyaya', role: 'mod', gloss: 'OPTIONALLY!' },
      { sa: 'पदान्तस्य', caseRole: '6th (Ṣaṣṭhī)', role: 'target', gloss: 'for a word-final (anusvāra born from 8.3.23!)' },
    ],
    anuvritti: [
      { word: 'अनुस्वारस्य', from: '8.4.58', role: 'target', meaning: '6th: in place of anusvāra' },
      { word: 'ययि', from: '8.4.58', role: 'right', meaning: '7th: before यय् (all 25 varga letters + य्/व्/र्/ल्)' },
      { word: 'परसवर्णः', from: '8.4.58', role: 'result', meaning: '1st: becomes the following letter\'s Col-5 nasal' },
    ],
    eq: {
      kind: 'target_right',
      optional: true,
      modLabel: 'वा · Optional',
      target: { vib: '6th · TARGET', sa: 'पदान्तस्य अनुस्वारस्य', sub: 'word-final ं (from 8.3.23)', from: '8.4.58' },
      result: { vib: '1st · RESULT', sa: 'परसवर्णः', sub: 'Col 5 of RIGHT\'s varga (ङ्/ञ्/ण्/न्/म्)', from: '8.4.58' },
      right:  { vib: '7th · RIGHT', sa: 'ययि', sub: '25 varga letters + य्/व्/र्/ल्', from: '8.4.58' },
    },
    formula: 'Padānta म् → ं (8.3.23) → optionally ङ्/ञ्/ण्/न्/म् matching next varga (8.4.59)!',
    condition: 'Word-final `ं` (`6th`, produced by `8.3.23 मोऽनुस्वारः`) before `यय्` (`7th`) can OPTIONALLY (`वा`) stay `ं` OR become the following varga\'s **Col-5 nasal** (`1st`)!',
    mnemonic: 'Anuvṛtti in action: `8.4.59` is just TWO words (`वा पदान्तस्य`) inheriting ALL of `8.4.58`! Explains `त्वं करोषि` OR `त्वङ्करोषि`, `संकल्पः` OR `सङ्कल्पः`!',
    trap: 'Look at the 2-step Tripādī chain: `त्वम् + करोषि → त्वं करोषि (8.3.23)` → optionally `त्वङ्करोषि (8.4.59)`!',
    color: '#15803D',
    bg: '#F0FDF4',
    examples: [
      { w1: 'त्वम्', w2: 'करोषि', res: 'त्वङ्करोषि', alt: 'त्वं करोषि', en: 'you do' },
      { w1: 'सम्', w2: 'कल्पः', res: 'सङ्कल्पः', alt: 'संकल्पः', en: 'resolve / intention' },
      { w1: 'अहम्', w2: 'गच्छामि', res: 'अहङ्गच्छामि', alt: 'अहं गच्छामि', en: 'I go' },
      { w1: 'सम्', w2: 'तोषः', res: 'सन्तोषः', alt: 'संतोषः', en: 'contentment' },
    ],
  },
  {
    id: 'latva',
    order: 23,
    section: '8.4b',
    sectionLabel: 'Adhyāya 8.4 (Part B · Voicing, Devoicing, Parasavarṇa, Latva & Chhatva)',
    code: '8.4.60',
    sutra: 'तोर्लि',
    roman: 'tor li',
    nameSa: 'लत्व-सन्धिः (परसवर्णः)',
    nameEn: 'Latva (त-varga + ल् → ल्ल् / लँल्)',
    padaccheda: [
      { sa: 'तोः', caseRole: '6th (Ṣaṣṭhī)', role: 'target', gloss: 'in place of तवर्ग (त्, थ्, द्, ध्, न्)' },
      { sa: 'लि', caseRole: '7th (Saptamī)', role: 'right', gloss: 'when followed by ल्!' },
    ],
    anuvritti: [
      { word: 'परसवर्णः', from: '8.4.58', role: 'result', meaning: '1st: becomes matching following ल् (ल् — or nasalized लँ for न्!)' },
    ],
    eq: {
      kind: 'target_right',
      target: { vib: '6th · TARGET', sa: 'तोः', sub: 'त-varga (त्, थ्, द्, ध्, न्)' },
      result: { vib: '1st · RESULT', sa: 'परसवर्णः (ल् / लँ)', sub: 'ल् (or nasal लँ for न्)', from: '8.4.58' },
      right:  { vib: '7th · RIGHT', sa: 'लि', sub: 'ल्' },
    },
    formula: 'त्/थ्/द्/ध् + ल् → ल्ल्  •  न् + ल् → लँल् (nasalized l!)',
    condition: 'ANY dental `तवर्ग` (`त्, थ्, द्, ध्, न्`) immediately followed by `ल्` becomes `ल्` (obligatory — `वा` from `8.4.59` stops!). If `न्`, it retains nasality (`लँल्`)!',
    mnemonic: 'Shortest sūtra (`तोर्लि` = 2 syllables!) inheriting `परसवर्णः` from `8.4.58`: **Dental melts into `ल्`!** `तत् + लयः = तल्लयः`, `उद् + लासः = उल्लासः`, `विद्वान् + लिखति = विद्वाँल्लिखति`!',
    trap: 'Don\'t drop the candrabindu (`ँ`) when the 1st letter is nasal **`न्`**! `महान + लाभः = महाँल्लाभः`, `विद्वान् + लिखति = विद्वाँल्लिखति`!',
    color: '#15803D',
    bg: '#F0FDF4',
    examples: [
      { w1: 'तत्', w2: 'लयः', res: 'तल्लयः', en: 'absorption in That' },
      { w1: 'उद्', w2: 'लासः', res: 'उल्लासः', en: 'joy / delight' },
      { w1: 'तत्', w2: 'लीनः', res: 'तल्लीनः', en: 'engrossed in that' },
      { w1: 'विद्वान्', w2: 'लिखति', res: 'विद्वाँल्लिखति', en: 'the scholar writes (nasal लँ!)' },
    ],
  },
  {
    id: 'purvasavarna_ha',
    order: 24,
    section: '8.4b',
    sectionLabel: 'Adhyāya 8.4 (Part B · Voicing, Devoicing, Parasavarṇa, Latva & Chhatva)',
    code: '8.4.62',
    sutra: 'झयो होऽन्यतरस्याम्',
    roman: 'jhayo ho \'nyatarasyām',
    nameSa: 'पूर्वसवर्ण-सन्धिः (हकारस्य)',
    nameEn: 'After झय् (Cols 1–4): Following ह् → Left\'s Col 4 (Optional)',
    padaccheda: [
      { sa: 'झयः', caseRole: '5th (Pañcamī)', role: 'left', gloss: 'AFTER झय् (Cols 1–4 of क-च-ट-त-प — at word-end already Col 3 via 8.2.39!)' },
      { sa: 'हः', caseRole: '6th (Ṣaṣṭhī)', role: 'target', gloss: 'in place of the FOLLOWING ह् (this is what changes!)' },
      { sa: 'अन्यतरस्याम्', caseRole: '7th (Optional)', role: 'mod', gloss: 'OPTIONALLY!' },
    ],
    anuvritti: [
      { word: 'पूर्वस्य', from: '8.4.61', role: 'result', meaning: '6th: matching the PRECEDING letter\'s varga row (picking Col 4: घ्, झ्, ढ्, ध्, भ्!)' },
      { word: 'सवर्णः', from: '8.4.58', role: 'result', meaning: '1st: matching-row letter (Col 4 of left\'s varga!)' },
    ],
    eq: {
      kind: 'left_target',
      optional: true,
      modLabel: 'अन्यतरस्याम् · Optional',
      left:   { vib: '5th · LEFT', sa: 'झयः', sub: 'Cols 1–4 (at word-end Col 3: ग्/ज्/ड्/द्/ब्)' },
      target: { vib: '6th · TARGET', sa: 'हः', sub: 'following ह्' },
      result: { vib: '1st · RESULT', sa: 'पूर्वसवर्णः', sub: 'Col 4 of LEFT\'s row (घ्, झ्, ढ्, ध्, भ्)', from: '8.4.61' },
    },
    formula: 'ग्+ह्→ग्घ् • ज्+ह्→ज्झ् • ड्+ह्→ड्ढ् • द्+ह्→द्ध् • ब्+ह्→ब्भ्  (optional!)',
    condition: 'Vibhakti check: **`झयः` is 5th (LEFT anchor)** = Col 1–4 of क..प (at word-end already Col 3 `ग्/ज्/ड्/द्/ब्` via `8.2.39`). **`हः` is 6th (TARGET)** = the following `ह्`! So `ह्` optionally transforms into **Col 4 (`घ्, झ्, ढ्, ध्, भ्`)** of the left letter\'s varga row!',
    mnemonic: '**Col 3 + `ह्` → Col 3 + Col 4 (same varga row)!** Look at the 5×5 table: `ग्+ह्→ग्घ्` (क-row), `ज्+ह्→ज्झ्` (च-row), `ड्+ह्→ड्ढ्` (ट-row), `द्+ह्→द्ध्` (त-row), `ब्+ह्→ब्भ्` (प-row)! (`उद् + हारः = उद्धारः`, `तत् + हितम् = तद्धितम्`, `वाक् + हरिः = वाग्घरिः`)!',
    trap: 'Don\'t touch the 1st word here — **`झयः` is 5th case (LEFT)** so it stays `ग्/ज्/ड्/द्/ब्`; **`हः` is 6th case (TARGET)** so ONLY `ह्` changes into Col 4!',
    color: '#9F1239',
    bg: '#FFF1F2',
    examples: [
      { w1: 'वाक्', w2: 'हरिः', res: 'वाग्घरिः', alt: 'वाग्हरिः', en: 'Vāk and Hari' },
      { w1: 'उद्', w2: 'हारः', res: 'उद्धारः', alt: 'उद्हारः', en: 'upliftment / rescue' },
      { w1: 'तत्', w2: 'हितम्', res: 'तद्धितम्', alt: 'तद्हितम्', en: 'beneficial to that (Taddhita!)' },
      { w1: 'अच्', w2: 'हीनः', res: 'अज्झीनः', alt: 'अज्हीनः', en: 'devoid of vowels' },
    ],
  },
  {
    id: 'chhatva',
    order: 25,
    section: '8.4b',
    sectionLabel: 'Adhyāya 8.4 (Part B · Voicing, Devoicing, Parasavarṇa, Latva & Chhatva)',
    code: '8.4.63',
    sutra: 'शश्छोऽटि',
    roman: 'śaś cho \'ṭi',
    nameSa: 'छत्व-सन्धिः (शकारस्य छः)',
    nameEn: 'Chhatva (After Padānta झय्: श् → छ् before अट् [Vowels + ह्/य्/व्/र्], Optional)',
    padaccheda: [
      { sa: 'शः', caseRole: '6th (Ṣaṣṭhī)', role: 'target', gloss: 'in place of the FOLLOWING श् (this changes!)' },
      { sa: 'छः', caseRole: '1st (Prathamā)', role: 'result', gloss: 'becomes छ्!' },
      { sa: 'अटि', caseRole: '7th (Saptamī)', role: 'right', gloss: 'before अट् = vowels + ह्, य्, व्, र्! (Vārttika छत्वममीति वाच्यम् extends to अम् = + ल्, ञ्, म्, ङ्, ण्, न्)' },
    ],
    anuvritti: [
      { word: 'झयः', from: '8.4.62', role: 'left', meaning: '5th: AFTER a झय् (Cols 1–4 of क..प)!' },
      { word: 'अन्यतरस्याम्', from: '8.4.62', role: 'mod', meaning: '7th (Optional): OPTIONALLY!' },
      { word: 'पदान्तात्', from: '8.4.42', role: 'scope', meaning: '5th: word-final (qualifying 5th-case झयः!)' },
    ],
    eq: {
      kind: 'left_target_right',
      optional: true,
      modLabel: 'अन्यतरस्याम् · Optional',
      left:   { vib: '5th · LEFT', sa: 'पदान्तात् झयः', sub: 'word-final Cols 1–4 (क्..भ्)', from: '8.4.62' },
      target: { vib: '6th · TARGET', sa: 'शः', sub: 'following श्' },
      result: { vib: '1st · RESULT', sa: 'छः', sub: 'becomes छ्' },
      right:  { vib: '7th · RIGHT', sa: 'अटि (वार्त्तिक: अमि)', sub: 'अट् = vowels + ह्, य्, व्, र् (Vārttika adds ल् + Col-5 nasals)' },
    },
    formula: 'Padānta झय् + श् + अट् (vowels, ह्, य्, व्, र्) → Col 1 + छ्  [Vārttika अम् adds ल् + ञ्/म्/ङ्/ण्/न्!]',
    condition: 'Sandwich of 3 Vibhaktis! **`पदान्तात् झयः` (5th LEFT)** = word-final Col 1–4 + **`शः` (6th TARGET)** = `श्` + **`अटि` (7th RIGHT)** = **vowels + `ह्, य्, व्, र्`** (Maheśvara Sūtras 1–5; NO `ल्` in `अट्`!) → `श्` optionally becomes **`छ्` (`1st`)**. Kātyāyana\'s Vārttika `छत्वममीति वाच्यम्` extends `अट्` → **`अम्`** (adding **`ल्`** + Col-5 nasals `ञ्, म्, ङ्, ण्, न्`)!',
    mnemonic: '**THE GRAND FINALE 4-STEP TRIPĀDĪ CASCADE!** Watch `तत् + शिवः`: `8.2.39 (त्→द्)` → `8.4.40 (द्→ज्)` → `8.4.55 (ज्→च्)` → `8.4.63 (श्→छ्)` = **`तच्छिवः`**! Every Tripādī rule firing in exact Aṣṭādhyāyī order!',
    trap: 'Exact Maheśvara Sūtra check: **`अट्` = vowels + `ह्, य्, व्, र्`** (`तत् + श्रुत्वा = तच्छ्रुत्वा` works by pure `8.4.63`!). **`ल्` and nasals are NOT in `अट्`** — forms like `तत् + श्लोकः = तच्छ्लोकः` or `तत् + श्मश्रु = तच्छ्मश्रु` work ONLY because of Vārttika `छत्वममीति वाच्यम्` (extending `अट् → अम्`)!',
    color: '#9F1239',
    bg: '#FFF1F2',
    examples: [
      { w1: 'तत्', w2: 'शिवः', res: 'तच्छिवः', alt: 'तच्शिवः', en: 'that Śiva (4-step Tripādī cascade!)' },
      { w1: 'तत्', w2: 'श्रुत्वा', res: 'तच्छ्रुत्वा', alt: 'तच्श्रुत्वा', en: 'having heard that' },
      { w1: 'सत्', w2: 'शीलः', res: 'सच्छीलः', alt: 'सच्शीलः', en: 'of noble character' },
      { w1: 'वाक्', w2: 'शूरः', res: 'वाक्छूरः', alt: 'वाक्शूरः', en: 'hero in words only' },
    ],
  },
];

export function getHalRuleById(id) {
  return HAL_RULES.find(r => r.id === id) || HAL_RULES[0];
}

// ---------------------------------------------------------------------------
// 2. DEVANAGARI CONSONANT BOUNDARY UTILITIES
// ---------------------------------------------------------------------------
function extractWordEnd(w) {
  const s = w.trim();
  if (!s) return null;
  const last = s[s.length - 1];
  if (last === HALANT && s.length >= 2 && ALL_CONS.has(s[s.length - 2])) {
    const c = s[s.length - 2];
    const stemBefore = s.slice(0, -2);
    // Check vowel immediately preceding c (for 8.3.32 short vowel check)
    let prevVowel = null;
    if (stemBefore.length > 0) {
      const prevCh = stemBefore[stemBefore.length - 1];
      if (MATRA_TO_VOWEL[prevCh]) prevVowel = MATRA_TO_VOWEL[prevCh];
      else if (ALL_CONS.has(prevCh)) prevVowel = 'अ';
      else if (INDEPENDENT_VOWELS.has(prevCh)) prevVowel = prevCh;
    }
    return { type: 'cons', cons: c, base: stemBefore, prevVowel };
  }
  if (last === 'ं') {
    return { type: 'anusvara', cons: 'ं', base: s.slice(0, -1), prevVowel: null };
  }
  if (MATRA_TO_VOWEL[last]) {
    return { type: 'vowel', vowel: MATRA_TO_VOWEL[last], base: s, isShort: SHORT_VOWELS.has(MATRA_TO_VOWEL[last]) };
  }
  if (ALL_CONS.has(last)) {
    return { type: 'vowel', vowel: 'अ', base: s, isShort: true };
  }
  if (INDEPENDENT_VOWELS.has(last)) {
    return { type: 'vowel', vowel: last, base: s, isShort: SHORT_VOWELS.has(last) };
  }
  return null;
}

function extractWordStart(w) {
  const s = w.trim();
  if (!s) return null;
  if (s === '।' || s === '॥') return { type: 'pause', raw: s, rest: '' };
  const first = s[0];
  if (INDEPENDENT_VOWELS.has(first)) {
    return { type: 'vowel', vowel: first, rest: s.slice(1) };
  }
  if (ALL_CONS.has(first)) {
    // Check what follows the consonant (for 8.3.7 & 8.4.63)
    let afterFirst = null;
    if (s.length === 1) {
      afterFirst = 'अ';
    } else if (s[1] === HALANT) {
      afterFirst = s[2] || null;
    } else if (MATRA_TO_VOWEL[s[1]]) {
      afterFirst = MATRA_TO_VOWEL[s[1]];
    } else {
      afterFirst = 'अ';
    }
    return { type: 'cons', cons: first, rest: s.slice(1), afterFirst, raw: s };
  }
  return null;
}

function joinConsonantWithRight(leftBase, consStr, w2) {
  if (!consStr) return leftBase + w2;
  const st = extractWordStart(w2);
  if (!st || st.type === 'pause') {
    return leftBase + consStr + (w2 ? ' ' + w2 : '');
  }
  if (st.type === 'vowel') {
    // Attach vowel mātrā cleanly onto final halant consonant!
    if (consStr.endsWith(HALANT)) {
      return leftBase + consStr.slice(0, -1) + VOWEL_TO_MATRA[st.vowel] + st.rest;
    }
    return leftBase + consStr + w2;
  }
  // Right starts with consonant
  return leftBase + consStr + w2;
}

// ---------------------------------------------------------------------------
// 3. DETERMINISTIC TRIPĀDĪ CASCADE HAL-SANDHI ENGINE (6.1 → 8.2 → 8.3 → 8.4!)
// ---------------------------------------------------------------------------
export function applyHalSandhi(rawW1, rawW2, opts = {}) {
  const isPadanta = opts.isPadanta !== false;
  const preferOptional = opts.preferOptional !== false;

  const w1 = romanToDevaSimple(rawW1 || '').trim();
  const w2 = romanToDevaSimple(rawW2 || '').trim();
  if (!w1 || !w2) {
    return { ok: false, error: 'Please enter both Word 1 (पूर्वपद) and Word 2 (परपद).' };
  }

  const end1 = extractWordEnd(w1);
  const start2 = extractWordStart(w2);
  if (!end1 || !start2) {
    return { ok: false, error: 'Could not parse Devanagari boundary sounds. Use Devanagari or Roman/ITRANS (e.g. sat + cit, vaak + ishaH).' };
  }

  const steps = [];
  const alternates = [];
  let curBase = end1.base;
  let curEnd = end1.type === 'cons' ? end1.cons : (end1.type === 'anusvara' ? 'ं' : '');
  let curW2 = w2;
  let curStart2 = start2;
  let primaryRuleId = null;

  const pushStep = (code, ruleId, name, before, after, note) => {
    steps.push({ code, ruleId, name, before, after, note });
    primaryRuleId = ruleId; // last decisive rule or tracked separately
  };

  // =========================================================================
  // STAGE 1: ADHYĀYA 6.1 (PRE-TRIPĀDĪ — TUK-ĀGAMA BEFORE छ्)
  // =========================================================================
  if (end1.type === 'vowel' && curStart2.type === 'cons' && curStart2.cons === 'छ') {
    if (end1.isShort) {
      // 6.1.73 छे च (obligatory)
      curBase = w1;
      curEnd = 'त';
      pushStep('6.1.73', 'tuk_short', 'छे च (तुगागमः)', `${w1} + ${curW2}`, `${w1}त् + ${curW2}`, `Short vowel ${end1.vowel} + छ → inserts त् (तुक्) obligatorily!`);
      // Cascade into 8.4.40 Ścutva (त् → च् before छ्)
      curEnd = 'च';
      pushStep('8.4.40', 'shcutva', 'स्तोः श्चुना श्चुः', `${w1}त् + ${curW2}`, `${w1}च् + ${curW2}`, `Tripādī sees the inserted त् before palatal छ् → त् becomes च्!`);
      return {
        ok: true, w1, w2, result: `${w1}च्${curW2}`, ruleId: 'tuk_short',
        steps, alternates,
        summary: `Short vowel + छ gets obligatory तुक् (त्) by 6.1.73, which then palatalizes to च् by 8.4.40 → ${w1}च्${curW2}.`,
      };
    } else if (isPadanta) {
      // 6.1.76 पदान्ताद्वा (optional)
      const withTuk = `${w1}च्${curW2}`;
      const withoutTuk = `${w1}${curW2}`;
      if (preferOptional) {
        pushStep('6.1.76', 'tuk_long', 'पदान्ताद्वा (तुगागमः वा)', `${w1} + ${curW2}`, `${w1}त् + ${curW2}`, `Padānta long vowel ${end1.vowel} + छ → optionally inserts त् (तुक्).`);
        pushStep('8.4.40', 'shcutva', 'स्तोः श्चुना श्चुः', `${w1}त् + ${curW2}`, withTuk, `Inserted त् palatalizes to च् before छ्.`);
        alternates.push({ form: withoutTuk, code: '6.1.76', note: 'Optional form without तुगागम' });
        return { ok: true, w1, w2, result: withTuk, ruleId: 'tuk_long', steps, alternates, summary: `Padānta long vowel + छ optionally inserts तुक् (6.1.76) → ${withTuk} (or ${withoutTuk}).` };
      } else {
        pushStep('6.1.76', 'tuk_long', 'पदान्ताद्वा (अभावपक्षः)', `${w1} + ${curW2}`, withoutTuk, `Optional तुक् declined → stays ${withoutTuk}.`);
        alternates.push({ form: withTuk, code: '6.1.76', note: 'Optional form with तुगागम + श्चुत्व' });
        return { ok: true, w1, w2, result: withoutTuk, ruleId: 'tuk_long', steps, alternates, summary: `Optional 6.1.76 not applied → ${withoutTuk} (or ${withTuk}).` };
      }
    }
  }

  // Special handling for 8.4.6 विभाषौषधिवनस्पतिभ्यः (Herb/Tree + वनम् → -वणम् / -वनम्)
  const OSHADHI_TREES = new Set(['दूर्वा', 'शिरीष', 'दर्भ', 'बदरी', 'इक्षु', 'आम्र', 'खदिर']);
  if (w2 === 'वनम्' && OSHADHI_TREES.has(w1)) {
    const withNatva = `${w1}वणम्`;
    const withoutNatva = `${w1}वनम्`;
    if (preferOptional) {
      pushStep('8.4.6', 'natva_oshadhi', 'विभाषौषधिवनस्पतिभ्यः (+ 8.4.1/3/4)', `${w1} + ${w2}`, withNatva, `After herb/tree name "${w1}" containing र्/ष्, न् of वनम् optionally retroflexes to ण्!`);
      alternates.push({ form: withoutNatva, code: '8.4.6', note: 'Optional dental form without Natva (विभाषा)' });
      return { ok: true, w1, w2, result: withNatva, ruleId: 'natva_oshadhi', steps, alternates, summary: `8.4.6 optionally turns वनम् → वणम् after herb/tree ${w1} → ${withNatva} (or ${withoutNatva}).` };
    } else {
      pushStep('8.4.6', 'natva_oshadhi', 'विभाषौषधिवनस्पतिभ्यः (अभावपक्षः)', `${w1} + ${w2}`, withoutNatva, `Optional 8.4.6 Natva declined → stays ${withoutNatva}.`);
      alternates.push({ form: withNatva, code: '8.4.6', note: 'Optional retroflex Natva form (-वणम्)' });
      return { ok: true, w1, w2, result: withoutNatva, ruleId: 'natva_oshadhi', steps, alternates, summary: `Optional 8.4.6 declined → ${withoutNatva} (or ${withNatva}).` };
    }
  }

  if (end1.type === 'vowel') {
    return {
      ok: false,
      error: `"${w1}" ends in a vowel (${end1.vowel}), not a consonant (हल्) or anusvāra (ं). For Vowel+Vowel Sandhi, switch to Ac-Sandhi above — or pair a vowel with छ (e.g. शिव + छाया) to test 6.1.73 Tuk-Āgama, or दूर्वा + वनम् for 8.4.6!`,
    };
  }

  // Special handling for 8.4.37 पदान्तस्य (Word-final न् at pause blocks Natva!)
  if (isPadanta && curEnd === 'न' && curStart2.type === 'pause' && /[रषृॄ]/.test(curBase)) {
    const res = `${w1} ${w2}`;
    pushStep('8.4.37', 'natva_padanta_block', 'पदान्तस्य (णत्व-निषेधः)', `${w1} ${w2}`, res, `Even though ${w1} contains र्/ष्/ऋ, 8.4.37 BLOCKS Natva (न् → ण्) at word-end → stays ${res}!`);
    return { ok: true, w1, w2, result: res, ruleId: 'natva_padanta_block', steps, alternates, summary: `8.4.37 blocks Natva at word-end → ${res}.` };
  }

  // Special handling for 8.4.1 / 8.4.2 Internal Natva (समानपदे: stem with र्/ष्/ऋ + suffix with न!)
  if (!isPadanta && curW2.includes('न') && !curW2.endsWith('न्') && /[रषृॄ]/.test(w1)) {
    // Check that everything between last र्/ष्/ऋ in (w1+w2) and the target न is in अट् / कवर्ग / पवर्ग!
    const joinedRaw = joinConsonantWithRight(curBase, curEnd + HALANT, curW2);
    const rIdx = Math.max(joinedRaw.lastIndexOf('र'), joinedRaw.lastIndexOf('ष'), joinedRaw.lastIndexOf('ऋ'), joinedRaw.lastIndexOf('ृ'), joinedRaw.lastIndexOf('ॄ'));
    const nIdx = joinedRaw.indexOf('न', rIdx + 1);
    const ALLOWED_VYAVAYA = new Set([
      'अ','आ','इ','ई','उ','ऊ','ऋ','ॠ','ऌ','ए','ऐ','ओ','औ',
      'ा','ि','ी','ु','ू','ृ','ॄ','ॢ','े','ै','ो','ौ','्','ं',
      'ह','य','व','र','क','ख','ग','घ','ङ','प','फ','ब','भ','म',
    ]);
    if (rIdx >= 0 && nIdx > rIdx) {
      const between = Array.from(joinedRaw.slice(rIdx + 1, nIdx));
      const blocked = between.some(ch => !ALLOWED_VYAVAYA.has(ch));
      if (!blocked) {
        const res = joinedRaw.slice(0, nIdx) + 'ण' + joinedRaw.slice(nIdx + 1);
        const hasConsIntervener = between.some(ch => ['क','ख','ग','घ','ङ','प','फ','ब','भ','म','ह','य','व'].includes(ch));
        const rCode = hasConsIntervener ? '8.4.2' : '8.4.1';
        const rId = hasConsIntervener ? 'natva_vyavaya' : 'natva_core';
        const rName = hasConsIntervener ? 'अट्कुप्वाङ्नुम्व्यवायेऽपि (+ 8.4.1)' : 'रषाभ्यां नो णः समानपदे';
        pushStep(rCode, rId, rName, `${w1} + ${w2} → ${joinedRaw}`, res, hasConsIntervener
          ? `Inside one word, र्/ष् reaches न् across allowed अट्/कवर्ग/पवर्ग letters (${between.join('')}) → न् becomes retroflex ण्!`
          : `Inside one word (समानपदे), न् following र्/ष् becomes retroflex ण्!`);
        return { ok: true, w1, w2, result: res, ruleId: rId, steps, alternates, summary: `Internal Natva (${rCode}) turns न् → ण् → ${res}.` };
      }
    }
  }

  // =========================================================================
  // STAGE 2: ADHYĀYA 8.2 (8.2.39 झलां जशोऽन्ते — PADĀNTA JAŚTVA)
  // =========================================================================
  let used8239 = false;
  if (isPadanta && curEnd !== 'ं' && JHAL.has(curEnd) && curEnd !== 'स') {
    // Note: padānta स् normally goes to Visarga (रुत्व 8.2.66), EXCEPT when demonstrating 8.4.40/41 (रामस् + शेते / षष्ठः)
    const jash = TO_JASH[curEnd];
    if (jash && jash !== curEnd) {
      const prev = `${curBase}${curEnd}् + ${curW2}`;
      curEnd = jash;
      used8239 = true;
      pushStep('8.2.39', 'jashtva_padanta', 'झलां जशोऽन्ते', prev, `${curBase}${curEnd}् + ${curW2}`, `Tripādī Step 1: Word-final झल् (6th) becomes its Col-3 letter जश् (${jash}्, 1st).`);
    } else if (jash === curEnd) {
      used8239 = true; // already 3rd letter (e.g. उद्, तद्, वाग्)
    }
  }

  // Special handling for Pause / Avasāna (8.4.56 वावसाने)
  if (curStart2.type === 'pause') {
    if (isPadanta && JHAL.has(curEnd) && TO_CAR[curEnd]) {
      const car = TO_CAR[curEnd];
      const formCar = `${curBase}${car}् ${curW2}`;
      const formJash = `${curBase}${curEnd}् ${curW2}`;
      if (preferOptional && car !== curEnd) {
        pushStep('8.4.56', 'va_avasane', 'वावसाने', formJash, formCar, `At pause (7th: अवसाने), word-final ${curEnd}् (6th) optionally snaps to Col-1 letter ${car}् (1st).`);
        alternates.push({ form: formJash, code: '8.2.39', note: 'Voiced जश् form when 8.4.56 is not applied' });
        return { ok: true, w1, w2, result: formCar, ruleId: 'va_avasane', steps, alternates, summary: `At pause, 8.4.56 optionally devoices ${curEnd}् → ${car}् (${formCar} or ${formJash}).` };
      } else {
        alternates.push({ form: formCar, code: '8.4.56', note: 'Devoiced चर् form at pause' });
        return { ok: true, w1, w2, result: formJash, ruleId: 'va_avasane', steps, alternates, summary: `At pause, voiced ${formJash} (or devoiced ${formCar} by 8.4.56).` };
      }
    }
  }

  // =========================================================================
  // STAGE 3: ADHYĀYA 8.3 (8.3.7 नश्छवि, 8.3.23 मोऽनुस्वारः, 8.3.28 कुक्टुक्, 8.3.32 ङमुट्)
  // =========================================================================

  // 8.3.7 नश्छव्यप्रशान् (padānta न् + छव् + अम् → ंस् + छव् → then 8.4.40/41!)
  if (isPadanta && curEnd === 'न' && w1 !== 'प्रशान्' && curStart2.type === 'cons' && CHAV.has(curStart2.cons) && AM.has(curStart2.afterFirst)) {
    let sib = 'स';
    pushStep('8.3.7', 'nash_chavi', 'नश्छव्यप्रशान् (+ 8.3.34)', `${w1} + ${curW2}`, `${curBase}ंस् + ${curW2}`, `Padānta न् before छव् (${curStart2.cons}्) + अम् becomes रुँ → ंस्.`);
    if (CAVARGA_SH.has(curStart2.cons)) {
      sib = 'श';
      pushStep('8.4.40', 'shcutva', 'स्तोः श्चुना श्चुः', `${curBase}ंस् + ${curW2}`, `${curBase}ंश् + ${curW2}`, `Sibilant स् before palatal ${curStart2.cons}् assimilates to श्.`);
    } else if (TAVARGA_R_SH.has(curStart2.cons)) {
      sib = 'ष';
      pushStep('8.4.41', 'shtutva', 'ष्टुना ष्टुः', `${curBase}ंस् + ${curW2}`, `${curBase}ंष् + ${curW2}`, `Sibilant स् before retroflex ${curStart2.cons}् assimilates to ष्.`);
    }
    const res = `${curBase}ं${sib}्${curW2}`;
    return { ok: true, w1, w2, result: res, ruleId: 'nash_chavi', steps, alternates, summary: `Padānta न् before ${curStart2.cons} (+ अम्) becomes ं + sibilant by 8.3.7 → ${res}.` };
  }

  // 8.3.23 मोऽनुस्वारः (padānta म् + हल् → ं, then optional 8.4.59!)
  if (isPadanta && curEnd === 'म' && curStart2.type === 'cons') {
    const withAnusvara = `${curBase}ं ${curW2}`;
    pushStep('8.3.23', 'mo_anusvarah', 'मोऽनुस्वारः', `${w1} + ${curW2}`, withAnusvara, `Padānta म् before consonant ${curStart2.cons}् becomes anusvāra (ं).`);
    // Check 8.4.59 वा पदान्तस्य (if followed by यय् stop/nasal!)
    if (YAY.has(curStart2.cons) && TO_NASAL[curStart2.cons]) {
      const nas = TO_NASAL[curStart2.cons];
      const withPara = `${curBase}${nas}्${curW2}`;
      if (preferOptional) {
        pushStep('8.4.59', 'parasavarna_padanta', 'वा पदान्तस्य (+ 8.4.58)', withAnusvara, withPara, `Optional Padānta Parasavarṇa: ं before यय् (${curStart2.cons}्) becomes its 5th nasal (${nas}्).`);
        alternates.push({ form: withAnusvara, code: '8.3.23', note: 'Standard anusvāra form (when 8.4.59 is not applied)' });
        return { ok: true, w1, w2, result: withPara, ruleId: 'parasavarna_padanta', steps, alternates, summary: `म् → ं (8.3.23) → optionally ${nas}् (8.4.59) → ${withPara} (or ${withAnusvara}).` };
      } else {
        alternates.push({ form: withPara, code: '8.4.59', note: 'Optional Parasavarṇa nasal form' });
        return { ok: true, w1, w2, result: withAnusvara, ruleId: 'mo_anusvarah', steps, alternates, summary: `Padānta म् becomes anusvāra (8.3.23) → ${withAnusvara} (or ${withPara} by 8.4.59).` };
      }
    }
    return { ok: true, w1, w2, result: withAnusvara, ruleId: 'mo_anusvarah', steps, alternates, summary: `Padānta म् before consonant becomes anusvāra (8.3.23) → ${withAnusvara}.` };
  }

  // 8.3.24 नश्चापदान्तस्य झलि (Internal/apadānta न् or म् before झल् → ं, then cascades to 8.4.58 if before यय्!)
  if (!isPadanta && (curEnd === 'न' || curEnd === 'म') && curStart2.type === 'cons' && JHAL.has(curStart2.cons)) {
    const prev = `${w1} + ${curW2}`;
    curEnd = 'ं';
    pushStep('8.3.24', 'nashca_apadantasya', 'नश्चापदान्तस्य झलि', prev, `${curBase}ं + ${curW2}`, `Internal (अपदान्त) ${end1.cons}् before झल् (${curStart2.cons}्) becomes anusvāra (ं)!`);
    // Falls through cleanly to Stage 4 (8.4.58) so stops turn ं → 5th nasal while श्/ष्/स्/ह् keep ं!
  }

  // 8.3.28 ङ्णोः कुक्टुक् शरि (padānta ङ्/ण् + श्/ष्/स् → optional क्/ट्)
  if (isPadanta && (curEnd === 'ङ' || curEnd === 'ण') && curStart2.type === 'cons' && SHAR.has(curStart2.cons)) {
    const aug = curEnd === 'ङ' ? 'क' : 'ट';
    const withAug = `${curBase}${curEnd}्${aug}्${curW2}`;
    const noAug = `${curBase}${curEnd}् ${curW2}`;
    if (preferOptional) {
      pushStep('8.3.28', 'kuktuk', 'ङ्णोः कुक्टुक् शरि', `${w1} + ${curW2}`, withAug, `Padānta ${curEnd}् before sibilant ${curStart2.cons}् optionally inserts ${aug}्.`);
      alternates.push({ form: noAug, code: '8.3.28', note: 'Optional form without कुक्/टुक् augment' });
      return { ok: true, w1, w2, result: withAug, ruleId: 'kuktuk', steps, alternates, summary: `Optional कुक्/टुक् augment (8.3.28) → ${withAug} (or ${noAug}).` };
    } else {
      alternates.push({ form: withAug, code: '8.3.28', note: 'Optional form with कुक्/टुक् augment' });
      return { ok: true, w1, w2, result: noAug, ruleId: 'kuktuk', steps, alternates, summary: `8.3.28 declined → ${noAug} (or ${withAug}).` };
    }
  }

  // 8.3.32 ङमो ह्रस्वादचि ङमुण्नित्यम् (short vowel + padānta ङ्/ण्/न् + vowel → doubled!)
  if (isPadanta && NGAM.has(curEnd) && curStart2.type === 'vowel' && end1.prevVowel && SHORT_VOWELS.has(end1.prevVowel)) {
    const res = `${curBase}${curEnd}्${curEnd}${VOWEL_TO_MATRA[curStart2.vowel]}${curStart2.rest}`;
    pushStep('8.3.32', 'ngamut', 'ङमो ह्रस्वादचि ङमुण्नित्यम्', `${w1} + ${curW2}`, res, `Short vowel (${end1.prevVowel}) + padānta ${curEnd}् + vowel (${curStart2.vowel}) → obligatory doubling (${curEnd}्${curEnd})!`);
    return { ok: true, w1, w2, result: res, ruleId: 'ngamut', steps, alternates, summary: `Obligatory ङमुट् doubling after short vowel (8.3.32) → ${res}.` };
  }

  // =========================================================================
  // STAGE 4: ADHYĀYA 8.4 (40, 41, 42, 44, 45, 53, 55, 58, 59, 60, 62, 63!)
  // =========================================================================

  // 8.4.58 Internal Anusvāra + यय् → Parasavarṇa (e.g. शं + करः = शङ्करः)
  if (curEnd === 'ं' && curStart2.type === 'cons') {
    if (YAY.has(curStart2.cons) && TO_NASAL[curStart2.cons]) {
      const nas = TO_NASAL[curStart2.cons];
      const withPara = `${curBase}${nas}्${curW2}`;
      const keepAnu = `${curBase}ं${curW2}`;
      if (!isPadanta) {
        pushStep('8.4.58', 'parasavarna_int', 'अनुस्वारस्य ययि परसवर्णः', `${w1} + ${curW2}`, withPara, `Internal ं before यय् (${curStart2.cons}्) obligatorily becomes its 5th nasal (${nas}्).`);
        return { ok: true, w1, w2, result: withPara, ruleId: 'parasavarna_int', steps, alternates, summary: `Internal Parasavarṇa (8.4.58) → ${withPara}.` };
      } else {
        if (preferOptional) {
          pushStep('8.4.59', 'parasavarna_padanta', 'वा पदान्तस्य (+ 8.4.58)', `${w1} + ${curW2}`, withPara, `Padānta ं before यय् (${curStart2.cons}्) optionally becomes ${nas}्.`);
          alternates.push({ form: `${curBase}ं ${curW2}`, code: '8.3.23', note: 'Anusvāra kept' });
          return { ok: true, w1, w2, result: withPara, ruleId: 'parasavarna_padanta', steps, alternates, summary: `Optional Padānta Parasavarṇa (8.4.59) → ${withPara}.` };
        }
        return { ok: true, w1, w2, result: `${curBase}ं ${curW2}`, ruleId: 'mo_anusvarah', steps, alternates: [{ form: withPara, code: '8.4.59', note: 'Optional Parasavarṇa nasal form' }], summary: `Anusvāra retained (${curBase}ं ${curW2}; or ${withPara} by 8.4.59).` };
      }
    }
    return { ok: true, w1, w2, result: `${curBase}ं${curW2}`, ruleId: 'mo_anusvarah', steps, alternates, summary: `Following ${curStart2.cons}् is NOT in यय् → anusvāra stays unchanged (${curBase}ं${curW2}).` };
  }

  // 8.4.40 स्तोः श्चुना श्चुः (and 8.4.44 शात् blocker!)
  if (curStart2.type === 'cons') {
    // 8.4.44 शात् blocker: श् + तवर्ग
    if (curEnd === 'श' && TAVARGA_SET.has(curStart2.cons)) {
      const res = `${curBase}${curEnd}्${curW2}`;
      pushStep('8.4.44', 'shat_nishedha', 'शात् (श्चुत्व-निषेधः)', `${w1} + ${curW2}`, res, `BLOCKED! After श्, following तवर्ग (${curStart2.cons}्) does NOT palatalize (8.4.44 overrides 8.4.40)!`);
      return { ok: true, w1, w2, result: res, ruleId: 'shat_nishedha', steps, alternates, summary: `8.4.44 शात् blocks Ścutva after श् → ${res}.` };
    }
    // Rightward Ścutva: (स्/तवर्ग) + (श्/चवर्ग)
    if ((curEnd === 'स' || TAVARGA_SET.has(curEnd)) && CAVARGA_SH.has(curStart2.cons)) {
      const prev = `${curBase}${curEnd}् + ${curW2}`;
      const nxt = TO_SCU[curEnd];
      curEnd = nxt;
      pushStep('8.4.40', 'shcutva', 'स्तोः श्चुना श्चुः', prev, `${curBase}${curEnd}् + ${curW2}`, `Dental assimilates to palatal ${curEnd}् before ${curStart2.cons}्.`);
    }
    // Leftward Ścutva: (चवर्ग) + (तवर्ग) e.g. यज् + नः → यज्ञः, याच् + ना → याच्ञा
    else if (CAVARGA_SH.has(curEnd) && curEnd !== 'श' && TAVARGA_SET.has(curStart2.cons)) {
      const prev = `${curBase}${curEnd}् + ${curW2}`;
      const mapped = TO_SCU[curStart2.cons];
      curW2 = mapped + curStart2.rest;
      curStart2 = extractWordStart(curW2);
      pushStep('8.4.40', 'shcutva', 'स्तोः श्चुना श्चुः (Leftward!)', prev, `${curBase}${curEnd}् + ${curW2}`, `Because श्चुना is 3rd case (contact on EITHER side), following dental assimilates leftward to palatal ${mapped}्!`);
    }

    // 8.4.41 ष्टुना ष्टुः & 8.4.42 न पदान्ताट्टोरनाम्
    // Rightward Ṣṭutva: (स्/तवर्ग) + (ष्/टवर्ग) — note 8.4.43 तोः षि blocks तवर्ग + ष्!
    if ((curEnd === 'स' || TAVARGA_SET.has(curEnd)) && TAVARGA_R_SH.has(curStart2.cons)) {
      if (TAVARGA_SET.has(curEnd) && curStart2.cons === 'ष') {
        pushStep('8.4.43', 'shtutva_nishedha', 'तोः षि (ष्टुत्व-निषेधः)', `${curBase}${curEnd}् + ${curW2}`, `${curBase}${curEnd}्${curW2}`, `8.4.43 तोः षि blocks Ṣṭutva for तवर्ग before ष्.`);
      } else {
        const prev = `${curBase}${curEnd}् + ${curW2}`;
        curEnd = TO_STU[curEnd];
        pushStep('8.4.41', 'shtutva', 'ष्टुना ष्टुः', prev, `${curBase}${curEnd}् + ${curW2}`, `Dental assimilates to retroflex ${curEnd}् before ${curStart2.cons}्.`);
      }
    }
    // Leftward Ṣṭutva: (ष्/टवर्ग) + (स्/तवर्ग)
    else if (TAVARGA_R_SH.has(curEnd) && (curStart2.cons === 'स' || TAVARGA_SET.has(curStart2.cons))) {
      const isAnamException = /^(नाम्|नवति|नगरी)/.test(curW2);
      if (isPadanta && TAVARGA_R_ONLY.has(curEnd) && !isAnamException) {
        // 8.4.42 BLOCKS Ṣṭutva! (still allow 8.4.55 Cartva if voiceless)
        pushStep('8.4.42', 'shtutva_nishedha', 'न पदान्ताट्टोरनाम्', `${curBase}${curEnd}् + ${curW2}`, `${curBase}${curEnd}् + ${curW2}`, `8.4.42 BLOCKS Ṣṭutva after padānta टवर्ग (${curEnd}्) because "${curW2}" is not नाम्/नवति/नगरी!`);
      } else {
        const prev = `${curBase}${curEnd}् + ${curW2}`;
        const mapped = TO_STU[curStart2.cons];
        curW2 = mapped + curStart2.rest;
        curStart2 = extractWordStart(curW2);
        const note = isAnamException
          ? `अनाम् Vārttika exception to 8.4.42 ALLOWS 8.4.41 Ṣṭutva → न् becomes ण्!`
          : `8.4.41 ष्टुना ष्टुः applies leftward after ${curEnd}् → dental becomes retroflex ${mapped}्!`;
        pushStep('8.4.41', isAnamException ? 'shtutva_nishedha' : 'shtutva', isAnamException ? 'ष्टुना ष्टुः (अनाम् अपवादः)' : 'ष्टुना ष्टुः (Leftward!)', prev, `${curBase}${curEnd}् + ${curW2}`, note);
      }
    }

    // 8.4.45 यरोऽनुनासिकेऽनुनासिको वा (padānta यर् + nasal → 5th nasal)
    if (isPadanta && YAR.has(curEnd) && !NASALS.has(curEnd) && NASALS.has(curStart2.cons) && TO_NASAL[curEnd]) {
      const nas = TO_NASAL[curEnd];
      const isPratyaya = /^(मय|मात्र)/.test(curW2) || /^(णाम्|णवति|णगरी)/.test(curW2);
      const withNasal = `${curBase}${nas}्${curW2}`;
      const withoutNasal = `${curBase}${curEnd}्${curW2}`;
      if (isPratyaya || preferOptional) {
        pushStep('8.4.45', 'anunasika', isPratyaya ? 'यरोऽनुनासिके... (प्रत्यये नित्यम्!)' : 'यरोऽनुनासिकेऽनुनासिको वा', `${curBase}${curEnd}् + ${curW2}`, withNasal, `Padānta ${curEnd}् before nasal ${curStart2.cons}् becomes its own 5th nasal (${nas}्)${isPratyaya ? ' OBLIGATORILY (Vārttika)!' : ' optionally.'}`);
        if (!isPratyaya) alternates.push({ form: withoutNasal, code: '8.2.39', note: 'Non-nasalized जश् alternate (8.4.45 optional)' });
        return { ok: true, w1, w2, result: withNasal, ruleId: /^(णाम्|णवति|णगरी)/.test(curW2) ? 'shtutva_nishedha' : 'anunasika', steps, alternates, summary: `Word-final यर् (${curEnd}्, 6th) becomes its own Col-5 nasal (${nas}्, 1st) before ${curStart2.cons}् (7th) by 8.4.45 → ${withNasal}.` };
      } else {
        alternates.push({ form: withNasal, code: '8.4.45', note: 'Optional nasalized form (8.4.45)' });
        return { ok: true, w1, w2, result: withoutNasal, ruleId: 'anunasika', steps, alternates, summary: `Optional 8.4.45 declined → ${withoutNasal} (or ${withNasal}).` };
      }
    }

    // 8.4.53 झलां जश् झशि (Internal Apadānta voicing before 3rd/4th stop!)
    if (!isPadanta && JHAL.has(curEnd) && JHASH.has(curStart2.cons) && TO_JASH[curEnd] && TO_JASH[curEnd] !== curEnd) {
      const prev = `${curBase}${curEnd}् + ${curW2}`;
      curEnd = TO_JASH[curEnd];
      pushStep('8.4.53', 'jashtva_apadanta', 'झलां जश् झशि', prev, `${curBase}${curEnd}् + ${curW2}`, `Internal झल् (6th) before Col 3/4 झश् (${curStart2.cons}्, 7th) becomes Col-3 letter ${curEnd}् (1st)!`);
    }

    // 8.4.55 खरि च (Devoicing before voiceless खर्!)
    if (JHAL.has(curEnd) && KHAR.has(curStart2.cons) && TO_CAR[curEnd] && TO_CAR[curEnd] !== curEnd) {
      const prev = `${curBase}${curEnd}् + ${curW2}`;
      curEnd = TO_CAR[curEnd];
      pushStep('8.4.55', 'cartva', 'खरि च', prev, `${curBase}${curEnd}् + ${curW2}`, `Before खर् (${curStart2.cons}्, 7th: Col 1–2 / श्-ष्-स्), ${prev.slice(curBase.length, curBase.length + 2)} (6th) snaps to Col-1 letter चर् (${curEnd}्, 1st)!`);
    }

    // 8.4.60 तोर्लि (तवर्ग + ल् → ल्ल् / लँल्!)
    if (TAVARGA_SET.has(curEnd) && curStart2.cons === 'ल') {
      const prev = `${curBase}${curEnd}् + ${curW2}`;
      const isNasal = curEnd === 'न';
      const res = isNasal ? `${curBase}ँल्${curW2}` : `${curBase}ल्${curW2}`;
      pushStep('8.4.60', 'latva', 'तोर्लि (+ 8.4.58 परसवर्णः)', prev, res, isNasal ? `Dental nasal न् before ल् becomes nasalized लँ (` + res + `)!` : `Dental ${curEnd}् before ल् assimilates completely to ल्!`);
      return { ok: true, w1, w2, result: res, ruleId: 'latva', steps, alternates, summary: `Latva (8.4.60 तोर्लि) turns dental before ल् into ${isNasal ? 'nasal लँल्' : 'ल्ल्'} → ${res}.` };
    }

    // 8.4.62 झयो होऽन्यतरस्याम् (Stop + ह् → Stop + 4th Aspirate!)
    if (JHAY.has(curEnd) && curStart2.cons === 'ह' && TO_4TH[curEnd]) {
      const asp4 = TO_4TH[curEnd];
      const with4th = `${curBase}${curEnd}्${asp4}${curStart2.rest}`;
      const withHa  = `${curBase}${curEnd}्${curW2}`;
      if (preferOptional) {
        pushStep('8.4.62', 'purvasavarna_ha', 'झयो होऽन्यतरस्याम्', `${curBase}${curEnd}् + ${curW2}`, with4th, `After ${curEnd}् (5th LEFT), following ह् (6th TARGET) optionally becomes Col 4 of ${curEnd}्'s varga (${asp4}्, 1st RESULT)!`);
        alternates.push({ form: withHa, code: '8.2.39', note: 'Alternate keeping ह् (8.4.62 optional)' });
        return { ok: true, w1, w2, result: with4th, ruleId: 'purvasavarna_ha', steps, alternates, summary: `After ${curEnd}् (5th), ह् (6th) optionally turns into Col-4 ${asp4}् (8.4.62) → ${with4th} (or ${withHa}).` };
      } else {
        alternates.push({ form: with4th, code: '8.4.62', note: 'Optional Col-4 Pūrvasavarṇa form' });
        return { ok: true, w1, w2, result: withHa, ruleId: 'purvasavarna_ha', steps, alternates, summary: `Optional 8.4.62 declined → ${withHa} (or ${with4th}).` };
      }
    }

    // 8.4.63 शश्छोऽटि (Padānta झय् + श् + अट् [vowels + ह्, य्, व्, र्], extended to अम् [+ ल्, ञ्/म्/ङ्/ण्/न्] by Vārttika!)
    if (isPadanta && JHAY.has(curEnd) && curStart2.cons === 'श' && AM.has(curStart2.afterFirst)) {
      const viaPureAt = AT.has(curStart2.afterFirst);
      const withCh = `${curBase}${curEnd}्छ${curStart2.rest}`;
      const withSh = `${curBase}${curEnd}्${curW2}`;
      const stepLabel = viaPureAt ? 'शश्छोऽटि' : 'शश्छोऽटि (+ वार्त्तिक: छत्वममीति वाच्यम्)';
      const rightWhy = viaPureAt
        ? `अट् (${curStart2.afterFirst} — vowels + ह्/य्/व्/र्)`
        : `अम् (${curStart2.afterFirst} — via Vārttika छत्वममीति वाच्यम् extending अट् → अम्!)`;
      if (preferOptional) {
        pushStep('8.4.63', 'chhatva', stepLabel, `${curBase}${curEnd}् + ${curW2}`, withCh, `After word-final ${curEnd}् (5th LEFT), following श् (6th TARGET) before ${rightWhy} (7th RIGHT) optionally becomes छ् (1st RESULT)!`);
        alternates.push({ form: withSh, code: '8.4.55', note: 'Alternate keeping श् (8.4.63 optional)' });
        return { ok: true, w1, w2, result: withCh, ruleId: 'chhatva', steps, alternates, summary: `Chhatva (8.4.63): after ${curEnd}् (5th), श् (6th) before ${rightWhy} → छ् (1st) → ${withCh} (or ${withSh}).` };
      } else {
        alternates.push({ form: withCh, code: '8.4.63', note: 'Optional Chhatva form (श् → छ्)' });
        return { ok: true, w1, w2, result: withSh, ruleId: 'chhatva', steps, alternates, summary: `Optional 8.4.63 declined → ${withSh} (or ${withCh}).` };
      }
    }
  }

  // Final Join
  const finalRes = joinConsonantWithRight(curBase, curEnd + HALANT, curW2);
  if (!steps.length) {
    return {
      ok: true,
      w1, w2,
      result: finalRes,
      ruleId: 'jashtva_padanta',
      steps: [{ code: '—', ruleId: 'none', name: 'संयोगः / Simple Join', before: `${w1} + ${w2}`, after: finalRes, note: 'No Hal-Sandhi modification triggered; sounds simply join cleanly.' }],
      alternates: [],
      summary: `Direct phonetic union without Hal-Sandhi mutation → ${finalRes}.`,
    };
  }

  // Choose the most pedagogically salient ruleId (e.g., if 8.4.40 ran before 8.4.55 in सत् + चित्, highlight श्चुत्व/चर्त्व!)
  const bestRuleId = primaryRuleId || steps[steps.length - 1].ruleId;
  return {
    ok: true,
    w1, w2,
    result: finalRes,
    ruleId: bestRuleId,
    steps,
    alternates,
    summary: `Applied ${steps.length} Aṣṭādhyāyī step${steps.length > 1 ? 's' : ''} (${steps.map(s => s.code).join(' → ')}) → ${finalRes}.`,
  };
}

// ---------------------------------------------------------------------------
// 4. ANUVṚTTI & AṢṬĀDHYĀYĪ READING DRILL BANK (ZERO TO HERO!)
// ---------------------------------------------------------------------------
export const ANUVRITTI_DRILLS = [
  {
    id: 'anuv_846',
    sutraCode: '8.4.6',
    sutraText: 'विभाषौषधिवनस्पतिभ्यः',
    prompt: '8.4.6 `विभाषौषधिवनस्पतिभ्यः` only says "optionally after herbs and trees"! Which Anuvṛtti words flow down from `8.4.1`, `8.4.3`, and `8.4.4` to produce `दूर्वावणम् / दूर्वावनम्`?',
    options: [
      { text: 'रषाभ्यां नो णः (8.4.1) + पूर्वपदात् (8.4.3) + वनम् (8.4.4) → optional न्→ण् in वनम् after herb/tree names!', ok: true },
      { text: 'स्तोः श्चुना श्चुः (8.4.40) → optional palatalization!', ok: false },
      { text: 'मोऽनुस्वारः (8.3.23) → optional anusvāra!', ok: false },
      { text: 'झलां जशोऽन्ते (8.2.39) → optional voicing!', ok: false },
    ],
    exp: 'Exact 4-sūtra Anuvṛtti chain: `रषाभ्यां नो णः` (8.4.1) + `पूर्वपदात्` (8.4.3) + `वनम्` (8.4.4) flow into `8.4.6`, making `दूर्वावणम् / दूर्वावनम्` and `शिरीषवणम् / शिरीषवनम्` optional!',
  },
  {
    id: 'anuv_8441',
    sutraCode: '8.4.41',
    sutraText: 'ष्टुना ष्टुः',
    prompt: 'Look at 8.4.41 `ष्टुना ष्टुः` (only 2 words!). Which TARGET word (6th case) MUST be carried down via Anuvṛtti from 8.4.40 to know WHAT changes into retroflex `ष्टु`?',
    options: [
      { text: 'स्तोः (स् and तवर्ग — from 8.4.40 स्तोः श्चुना श्चुः)', ok: true },
      { text: 'झलाम् (from 8.2.39 झलां जशोऽन्ते)', ok: false },
      { text: 'अनुस्वारस्य (from 8.4.58)', ok: false },
      { text: 'ह्रस्वस्य (from 6.1.71)', ok: false },
    ],
    exp: '`8.4.40 स्तोः श्चुना श्चुः` supplies the 6th-case target `स्तोः` (`स्` + `तवर्ग`) straight into `8.4.41 ष्टुना ष्टुः`! Without Anuvṛtti, you wouldn\'t even know what turns into `ष्टु`!',
  },
  {
    id: 'anuv_8444',
    sutraCode: '8.4.44',
    sutraText: 'शात्',
    prompt: '8.4.44 is literally ONE word: `शात्` (5th case: "after श्"). What exact 3-word Anuvṛtti completes its meaning so `प्रश् + नः = प्रश्नः`?',
    options: [
      { text: 'न (8.4.42) + तोः (8.4.43) + श्चुः (8.4.40) → "NO Ścutva for तवर्ग after श्"', ok: true },
      { text: 'तुक् (6.1.71) + छे (6.1.73) → "Insert त् after श्"', ok: false },
      { text: 'जशः (8.2.39) + अन्ते → "Voice श् to जश्"', ok: false },
      { text: 'परसवर्णः (8.4.58) → "Turn श् into 5th nasal"', ok: false },
    ],
    exp: 'Pure Pāṇinian compression! `न` flows from `8.4.42`, `तोः` (`तवर्ग`) flows from `8.4.43 तोः षि`, and `श्चुः` flows from `8.4.40` → "After `श्`, `तवर्ग` does NOT undergo Ścutva" (`प्रश्नः`, NOT `प्रश्ञः`)!',
  },
  {
    id: 'anuv_8455',
    sutraCode: '8.4.55',
    sutraText: 'खरि च',
    prompt: 'In `खरि च (8.4.55)`, `खरि` is 7th case ("before voiceless खर्"). What Target (6th) and Replacement (1st) arrive via Anuvṛtti from 8.4.53–54?',
    options: [
      { text: 'झलाम् (6th, from 8.4.53) + चर् (1st, from 8.4.54) → "झल् becomes Col-1 चर् (क्/च्/ट्/त्/प्) before खर्"', ok: true },
      { text: 'मः (6th, from 8.3.23) + अनुस्वारः → "म् becomes anusvāra before खर्"', ok: false },
      { text: 'यरः (6th, from 8.4.45) + अनुनासिकः → "यर् becomes nasal before खर्"', ok: false },
      { text: 'तोः (6th, from 8.4.60) + ल् → "Dental becomes ल् before खर्"', ok: false },
    ],
    exp: '`8.4.53 झलां जश् झशि` supplies `झलाम्` (6th: target), and `8.4.54 अभ्यासे चर्च` supplies `चर्` (1st: result)! So `8.4.55 खरि च` reads: "Before `खर्` (7th), `झल्` (6th) becomes `चर्` (1st: Col 1 क्/च्/ट्/त्/प्)"!',
  },
  {
    id: 'anuv_8459',
    sutraCode: '8.4.59',
    sutraText: 'वा पदान्तस्य',
    prompt: 'Read `वा पदान्तस्य (8.4.59)` using Anuvṛtti from `8.4.58`. What exact transformation does it authorize?',
    options: [
      { text: 'Word-final anusvāra (from 8.3.23) before यय् OPTIONALLY becomes the following letter\'s 5th nasal (`त्वं करोषि / त्वङ्करोषि`)', ok: true },
      { text: 'Word-final तवर्ग optionally becomes ल् (`तल्लयः`)', ok: false },
      { text: 'Word-final Col-3 letter optionally snaps to Col 1 at pause (`वाक् / वाग्`)', ok: false },
      { text: 'Word-final long vowel optionally inserts तुक् (`लक्ष्मीच्छाया`)', ok: false },
    ],
    exp: 'ALL of `8.4.58 अनुस्वारस्य ययि परसवर्णः` flows into `8.4.59 वा पदान्तस्य`, changing it from obligatory (internal `शङ्करः`) to optional at word-end (`त्वं करोषि` / `त्वङ्करोषि`)!',
  },
  {
    id: 'anuv_8460',
    sutraCode: '8.4.60',
    sutraText: 'तोर्लि',
    prompt: 'In `तोर्लि (8.4.60)`, `तोः` is 6th (target: तवर्ग) and `लि` is 7th (before ल्). Which ONE word inherited from `8.4.58` tells you what `तवर्ग` turns INTO?',
    options: [
      { text: 'परसवर्णः (from 8.4.58) → becomes homogeneous with following ल् (i.e. ल् / लँ)!', ok: true },
      { text: 'वा (from 8.4.59) → optional only!', ok: false },
      { text: 'जश् (from 8.4.53) → becomes द्!', ok: false },
      { text: 'तुक् (from 6.1.71) → inserts त्!', ok: false },
    ],
    exp: '`परसवर्णः` carries down from `8.4.58`, while `वा` from `8.4.59` STOPS (`निवृत्ति`)! So `तोर्लि` obligatorily turns `तवर्ग + ल् → ल्ल्` (`तत् + लयः = तल्लयः`)!',
  },
  {
    id: 'anuv_8463',
    sutraCode: '8.4.63',
    sutraText: 'शश्छोऽटि',
    prompt: 'Why does `8.4.63 शश्छोऽटि` ("श् becomes छ् before अट्/अम्") ONLY happen after a word-final झय् (Cols 1–4, e.g. `तत् + शिवः = तच्छिवः`) and NOT at the start of every word like `शिवः`?',
    options: [
      { text: 'Because `झयः` (5th LEFT: "after Cols 1–4") + `अन्यतरस्याम्` ("optionally") flow down via Anuvṛtti from 8.4.62!', ok: true },
      { text: 'Because `श` is in 7th case', ok: false },
      { text: 'Because `अट्` means Cols 1–4', ok: false },
      { text: 'Because 8.2.39 applies after 8.4.63', ok: false },
    ],
    exp: 'Both `झयः` (5th case LEFT: "after Cols 1–4 of क..प") AND `अन्यतरस्याम्` ("optionally") arrive directly from `8.4.62 झयो होऽन्यतरस्याम्`!',
  },
  {
    id: 'anuv_8323',
    sutraCode: '8.3.23',
    sutraText: 'मोऽनुस्वारः',
    prompt: 'Looking ONLY at `मोऽनुस्वारः (8.3.23)`, you see `मः` (6th) and `अनुस्वारः` (1st). Which single inherited word from `8.3.22` prevents `अहम् + अस्मि` from becoming `अहं अस्मि`?',
    options: [
      { text: 'हलि (7th, from 8.3.22 हलि सर्वेषाम्) → ONLY before a consonant!', ok: true },
      { text: 'अचि (7th, from 8.3.32) → ONLY before a vowel!', ok: false },
      { text: 'अवसाने (7th, from 8.4.56) → ONLY at pause!', ok: false },
      { text: 'खरि (7th, from 8.4.55) → ONLY before Cols 1–2 + श्/ष्/स्!', ok: false },
    ],
    exp: '`हलि` ("before a consonant") flows straight from `8.3.22 हलि सर्वेषाम्` into `8.3.23 मोऽनुस्वारः`! Before a vowel (`अच्`), `म्` NEVER becomes anusvāra!',
  },
  {
    id: 'anuv_8324',
    sutraCode: '8.3.24',
    sutraText: 'नश्चापदान्तस्य झलि',
    prompt: 'In `नश्चापदान्तस्य झलि (8.3.24)`, why does the little word `च` pull down `मः` and `अनुस्वारः` from `8.3.23`, AND what happens next in `गम् + तव्यम्`?',
    options: [
      { text: '8.3.24 turns internal म्/न् → ं before झल् (`गंतव्यम्`), then 8.4.58 turns ं → न् before त् (`गन्तव्यम्`)!', ok: true },
      { text: '8.3.24 applies only at word-end before vowels', ok: false },
      { text: '8.3.24 turns म् into द् via 8.2.39', ok: false },
      { text: '8.3.24 blocks 8.4.58 completely', ok: false },
    ],
    exp: 'Exact Tripādī chain! `8.3.24` inherits `मः` + `अनुस्वारः` from `8.3.23`, turning internal `न्/म्` (6th) before `झल्` (7th) into `ं` (`यशांसि`, `गंतव्यम्`), and then `8.4.58` turns `ं` into the next letter\'s Col-5 nasal whenever the next letter is in `यय्` (`गन्तव्यम्`, `शङ्करः`)!',
  },
  {
    id: 'anuv_tripadi',
    sutraCode: '8.2.1',
    sutraText: 'पूर्वत्रासिद्धम् (Tripādī Cascade)',
    prompt: 'Trace `सत् + चित् → सच्चित्` in strict Aṣṭādhyāyī Tripādī order! Which sequence of sūtras fires?',
    options: [
      { text: '8.2.39 (त्→द्) → 8.4.40 (द्→ज् before च्) → 8.4.55 (ज्→च् before voiceless च्)', ok: true },
      { text: '8.4.55 (त्→त्) → 8.2.39 (त्→द्) → 8.4.40 (द्→ज्)', ok: false },
      { text: '8.4.40 directly skips 8.2.39, then 8.4.53 voices it', ok: false },
      { text: '8.3.23 (त्→ं) → 8.4.58 (ं→ञ्)', ok: false },
    ],
    exp: 'Tripādī (`8.2.1 पूर्वत्रासिद्धम्`) ALWAYS executes in strict ascending sūtra number order: `8.2.39 (सत्→सद्)` → `8.4.40 (सद्→सज्)` → `8.4.55 (सज्→सच्चित्)`!',
  },
];

// ---------------------------------------------------------------------------
// 5. SENTENCE CONTEXT BANK + ADAPTIVE HAL-SANDHI QUIZ GENERATOR
// ---------------------------------------------------------------------------
const HAL_SENTENCE_BANK = [
  { ruleId: 'jashtva_padanta', w1: 'वाक्', w2: 'ईशः', joined: 'वागीशः', sentence: 'महाकविः कालिदासः [वागीशः] आसीत् ।', en: 'The great poet Kālidāsa was a lord of speech.' },
  { ruleId: 'jashtva_padanta', w1: 'सत्', w2: 'आचारः', joined: 'सदाचारः', sentence: '[सदाचारः] परमः धर्मः ।', en: 'Noble conduct is the highest dharma.' },
  { ruleId: 'mo_anusvarah', w1: 'सत्यम्', w2: 'वद', joined: 'सत्यं वद', sentence: '[सत्यं वद] धर्मं चर ।', en: 'Speak the truth, practice righteousness.' },
  { ruleId: 'shcutva', w1: 'सत्', w2: 'जनः', joined: 'सज्जनः', sentence: '[सज्जनः] सर्वेषां प्रियः भवति ।', en: 'A noble person is dear to all.' },
  { ruleId: 'shcutva', w1: 'सत्', w2: 'चित्', joined: 'सच्चित्', sentence: 'ब्रह्म [सच्चित्]-आनन्दस्वरूपम् ।', en: 'Brahman is of the nature of existence-consciousness-bliss.' },
  { ruleId: 'shtutva', w1: 'तत्', w2: 'टीका', joined: 'तट्टीका', sentence: 'पण्डितः [तट्टीका]म् अपठत् ।', en: 'The scholar read its commentary.' },
  { ruleId: 'anunasika', w1: 'जगत्', w2: 'नाथः', joined: 'जगन्नाथः', sentence: 'भक्ताः [जगन्नाथः] इति स्तुवन्ति ।', en: 'Devotees praise the Lord of the Universe.' },
  { ruleId: 'cartva', w1: 'सद्', w2: 'कारः', joined: 'सत्कारः', sentence: 'अतिथेः [सत्कारः] कर्तव्यः ।', en: 'Hospitality should be offered to a guest.' },
  { ruleId: 'latva', w1: 'उद्', w2: 'लासः', joined: 'उल्लासः', sentence: 'उत्सवे सर्वेषां मनसि [उल्लासः] अस्ति ।', en: 'During the festival there is joy in everyone\'s heart.' },
  { ruleId: 'purvasavarna_ha', w1: 'उद्', w2: 'हारः', joined: 'उद्धारः', sentence: 'धर्मस्य [उद्धारः] अवश्यं भविष्यति ।', en: 'The upliftment of dharma will surely happen.' },
  { ruleId: 'chhatva', w1: 'तत्', w2: 'श्रुत्वा', joined: 'तच्छ्रुत्वा', sentence: '[तच्छ्रुत्वा] अर्जुनः प्रहृष्टः अभवत् ।', en: 'Having heard that, Arjuna became delighted.' },
  { ruleId: 'tuk_short', w1: 'तरु', w2: 'छाया', joined: 'तरुच्छाया', sentence: 'पथिकः [तरुच्छाया]यां विश्राम्यति ।', en: 'The traveler rests in the shade of the tree.' },
  { ruleId: 'ngamut', w1: 'तस्मिन्', w2: 'इति', joined: 'तस्मिन्निति', sentence: '[तस्मिन्निति] निर्दिष्टे पूर्वस्य (१.१.६६) ।', en: 'When designated in the locative, the operation applies to the preceding item.' },
  { ruleId: 'nash_chavi', w1: 'तान्', w2: 'च', joined: 'तांश्च', sentence: 'आचार्यः शिष्यान् [तांश्च] ग्रन्थान् अपाठयत् ।', en: 'The teacher taught the students and those texts.' },
  { ruleId: 'parasavarna_padanta', w1: 'सम्', w2: 'कल्पः', joined: 'सङ्कल्पः', sentence: 'शुभः [सङ्कल्पः] सिद्धिं ददाति ।', en: 'A noble resolve brings success.' },
];

function shuffle(arr) {
  const a = arr.slice();
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

function makeCombineDistractors(ex, rule) {
  const cands = new Set();
  const baseRaw = ex.w1.endsWith(HALANT) ? ex.w1.slice(0, -1) : ex.w1;
  // 1. Naive join without Sandhi
  cands.add(`${ex.w1}${ex.w2}`);
  // 2. Voiced/Devoiced swap traps
  if (ex.res.includes('ग्')) cands.add(ex.res.replace('ग्', 'क्'));
  if (ex.res.includes('द्')) cands.add(ex.res.replace('द्', 'त्'));
  if (ex.res.includes('ज्')) cands.add(ex.res.replace('ज्', 'द्'));
  if (ex.res.includes('च्')) cands.add(ex.res.replace('च्', 'त्'));
  if (ex.res.includes('ट्')) cands.add(ex.res.replace('ट्', 'त्'));
  if (ex.res.includes('ड्')) cands.add(ex.res.replace('ड्', 'द्'));
  if (ex.res.includes('ल्ल्')) cands.add(ex.res.replace('ल्ल्', 'त्ल'));
  if (ex.res.includes('च्छ')) cands.add(ex.res.replace('च्छ', 'त्श'));
  if (ex.res.includes('द्ध')) cands.add(ex.res.replace('द्ध', 'त्ह'));
  if (ex.res.includes('ग्घ')) cands.add(ex.res.replace('ग्घ', 'क्ह'));
  if (ex.res.includes('ङ्म')) cands.add(ex.res.replace('ङ्म', 'क्म'));
  if (ex.res.includes('न्न')) cands.add(ex.res.replace('न्न', 'न'));
  if (ex.res.includes('ंश्')) cands.add(ex.res.replace('ंश्', 'न्'));
  if (ex.res.includes('ं ')) cands.add(ex.res.replace('ं ', 'म्'));
  // 3. Fallback plausible wrong joins
  cands.add(`${baseRaw}${ex.w2}`);
  cands.add(`${ex.w1} ${ex.w2}`);
  cands.delete(ex.res);
  if (ex.alt) cands.delete(ex.alt);
  return [...cands].slice(0, 3).map(t => ({
    text: t,
    isCorrect: false,
    whyWrong: `Missed ${rule.code} (${rule.sutra}): ${rule.formula}`,
  }));
}

export function generateHalQuizQuestion({ ruleScope = 'all', qMode = 'mixed', recentKeys = [] } = {}) {
  const allowedIds = Array.isArray(ruleScope)
    ? new Set(ruleScope)
    : (ruleScope === 'all' ? new Set(HAL_RULES.map(r => r.id)) : new Set([ruleScope]));

  // Choose mode
  let mode = qMode;
  if (mode === 'mixed') {
    const modes = ['combine', 'split', 'identify', 'sentence', 'anuvritti'];
    mode = modes[Math.floor(Math.random() * modes.length)];
  }

  // Anuvritti reading question mode
  if (mode === 'anuvritti') {
    const matching = ANUVRITTI_DRILLS.filter(d => !recentKeys.includes(d.id));
    const pick = (matching.length ? matching : ANUVRITTI_DRILLS)[Math.floor(Math.random() * (matching.length ? matching.length : ANUVRITTI_DRILLS.length))];
    const rule = HAL_RULES.find(r => r.code === pick.sutraCode) || HAL_RULES[0];
    return {
      key: pick.id,
      mode: 'anuvritti',
      ruleId: rule.id,
      rule,
      sutra: `${pick.sutraCode} ${pick.sutraText}`,
      promptTitle: `📖 Aṣṭādhyāyī Anuvṛtti & Reading Practice (${pick.sutraCode})`,
      sutraHeading: `${pick.sutraCode} — ${pick.sutraText}`,
      promptBody: pick.prompt,
      w1: rule.examples[0]?.w1 || 'सत्',
      w2: rule.examples[0]?.w2 || 'चित्',
      joined: rule.examples[0]?.res || 'सच्चित्',
      formula: rule.formula,
      explanation: pick.exp,
      correctAnswer: pick.options.find(o => o.ok).text,
      options: shuffle(pick.options.map(o => ({ text: o.text, isCorrect: o.ok, whyWrong: pick.exp }))),
    };
  }

  // Sentence context mode
  if (mode === 'sentence') {
    const sentPool = HAL_SENTENCE_BANK.filter(s => allowedIds.has(s.ruleId));
    if (sentPool.length) {
      const fresh = sentPool.filter(s => !recentKeys.includes(`hs_${s.joined}`));
      const pick = (fresh.length ? fresh : sentPool)[Math.floor(Math.random() * (fresh.length ? fresh.length : sentPool.length))];
      const rule = getHalRuleById(pick.ruleId);
      const splitAns = `${pick.w1} + ${pick.w2}`;
      const wrongSplits = shuffle(HAL_SENTENCE_BANK.filter(x => x.joined !== pick.joined))
        .slice(0, 3)
        .map(x => ({ text: `${x.w1} + ${pick.w2}`, isCorrect: false, whyWrong: `Check the Hal-Sandhi boundary in ${pick.joined}: ${rule.code} (${rule.sutra}).` }));
      return {
        key: `hs_${pick.joined}`,
        mode: 'sentence',
        subTask: 'split',
        ruleId: rule.id,
        rule,
        sutra: `${rule.code} ${rule.sutra}`,
        promptTitle: 'Split the highlighted Hal-Sandhi word in this sentence:',
        sentence: pick.sentence,
        sentenceEn: pick.en,
        w1: pick.w1, w2: pick.w2, joined: pick.joined,
        formula: rule.formula,
        explanation: `${pick.w1} + ${pick.w2} = ${pick.joined} by ${rule.code} (${rule.sutra}).`,
        correctAnswer: splitAns,
        acceptedAnswers: [splitAns],
        options: shuffle([{ text: splitAns, isCorrect: true }, ...wrongSplits]),
      };
    }
    mode = 'combine';
  }

  // Build pool of examples from allowed rules
  const pool = [];
  for (const r of HAL_RULES) {
    if (!allowedIds.has(r.id)) continue;
    for (const ex of r.examples) {
      pool.push({ rule: r, ex, key: `${mode}_${r.id}_${ex.w1}_${ex.w2}` });
    }
  }
  const fresh = pool.filter(p => !recentKeys.includes(p.key));
  const chosen = (fresh.length ? fresh : pool)[Math.floor(Math.random() * (fresh.length ? fresh.length : pool.length))];
  const { rule, ex } = chosen;

  if (mode === 'combine') {
    const distractors = makeCombineDistractors(ex, rule);
    return {
      key: chosen.key,
      mode: 'combine',
      ruleId: rule.id,
      rule,
      sutra: `${rule.code} ${rule.sutra}`,
      promptTitle: `Combine using Pāṇinian Hal-Sandhi (${ex.en}):`,
      w1: ex.w1, w2: ex.w2, joined: ex.res,
      formula: rule.formula,
      explanation: `${ex.w1} + ${ex.w2} = ${ex.res}${ex.alt ? ` (or ${ex.alt})` : ''} via ${rule.code} (${rule.sutra}). ${rule.condition}`,
      correctAnswer: ex.res,
      acceptedAnswers: ex.alt ? [ex.res, ex.alt] : [ex.res],
      options: shuffle([{ text: ex.res, isCorrect: true }, ...distractors]),
    };
  }

  if (mode === 'split') {
    const splitAns = `${ex.w1} + ${ex.w2}`;
    const otherRules = shuffle(HAL_RULES.filter(r => r.id !== rule.id)).slice(0, 3);
    const distractors = otherRules.map(or => {
      const altW1 = ex.res.slice(0, Math.max(1, ex.w1.length - 1)) + (or.examples[0]?.w1.slice(-2) || 'त्');
      return {
        text: `${altW1} + ${ex.w2}`,
        isCorrect: false,
        whyWrong: `Original split is ${splitAns} (${rule.code} ${rule.sutra}).`,
      };
    });
    return {
      key: chosen.key,
      mode: 'split',
      ruleId: rule.id,
      rule,
      sutra: `${rule.code} ${rule.sutra}`,
      promptTitle: `Split this Hal-Sandhi compound (${ex.en}):`,
      w1: ex.w1, w2: ex.w2, joined: ex.res,
      formula: rule.formula,
      explanation: `${ex.res} splits into ${ex.w1} + ${ex.w2} (${rule.code} ${rule.sutra}).`,
      correctAnswer: splitAns,
      acceptedAnswers: [splitAns],
      options: shuffle([{ text: splitAns, isCorrect: true }, ...distractors]),
    };
  }

  // mode === 'identify'
  const correctLbl = `${rule.code} ${rule.sutra} (${rule.nameSa})`;
  const otherOpts = shuffle(HAL_RULES.filter(r => r.id !== rule.id)).slice(0, 3).map(r => ({
    text: `${r.code} ${r.sutra} (${r.nameSa})`,
    isCorrect: false,
    whyWrong: `${r.code} (${r.sutra}) is for: ${r.condition}`,
  }));
  return {
    key: chosen.key,
    mode: 'identify',
    ruleId: rule.id,
    rule,
    sutra: `${rule.code} ${rule.sutra}`,
    promptTitle: 'Identify the Pāṇinian Hal-Sandhi Sūtra governing this transformation:',
    w1: ex.w1, w2: ex.w2, joined: ex.res,
    formula: rule.formula,
    explanation: `${ex.w1} + ${ex.w2} = ${ex.res} is governed by ${rule.code} (${rule.sutra}): ${rule.condition}`,
    correctAnswer: correctLbl,
    options: shuffle([{ text: correctLbl, isCorrect: true }, ...otherOpts]),
  };
}

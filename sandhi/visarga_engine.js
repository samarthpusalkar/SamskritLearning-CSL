/**
 * Pāṇinian Visarga-Sandhi (विसर्ग-सन्धिः) Engine, Aṣṭādhyāyī-Order Catalog,
 * Live Cascade Tracer, Anuvṛtti Reading Drills & Adaptive Quiz Generator.
 * ======================================================================================
 * Strictly organized in ascending Aṣṭādhyāyī order (6.1 → 8.2 → 8.3) so learners
 * see the true Pāṇinian Ru-tva → Utva / Lopa / Visarga → Satva / Ścutva / Ṣṭutva flow!
 */

import { romanToDevaSimple } from './ac_engine.js';

const HALANT = '्';
const INDEPENDENT_VOWELS = new Set(['अ','आ','इ','ई','उ','ऊ','ऋ','ॠ','ऌ','ए','ऐ','ओ','औ']);
const MATRA_TO_VOWEL = {
  'ा':'आ','ि':'इ','ी':'ई','ु':'उ','ू':'ऊ','ृ':'ऋ','ॄ':'ॠ','ॢ':'ऌ','े':'ए','ै':'ऐ','ो':'ओ','ौ':'औ',
};
const VOWEL_TO_MATRA = {
  'अ':'','आ':'ा','इ':'ि','ई':'ी','उ':'ु','ऊ':'ू','ऋ':'ृ','ॠ':'ॄ','ऌ':'ॢ','ए':'े','ऐ':'ै','ओ':'ो','औ':'ौ',
};
const ALL_CONS = new Set([
  'क','ख','ग','घ','ङ','च','छ','ज','झ','ञ','ट','ठ','ड','ढ','ण',
  'त','थ','द','ध','न','प','फ','ब','भ','म','य','र','ल','व','श','ष','स','ह',
]);
const HASH = new Set(['ग','घ','ङ','ज','झ','ञ','ड','ढ','ण','द','ध','न','ब','भ','म','ह','य','व','र','ल']);
const KHAR = new Set(['क','ख','च','छ','ट','ठ','त','थ','प','फ','श','ष','स']);
const SHAR = new Set(['श','ष','स']);
const KUPU = new Set(['क','ख','प','फ']);
const SHORT_TO_LONG = { 'अ': 'आ', 'इ': 'ई', 'उ': 'ऊ' };

// ---------------------------------------------------------------------------
// 1. MASTER VISARGA-SANDHI CATALOG — STRICTLY IN AṢṬĀDHYĀYĪ ORDER!
// ---------------------------------------------------------------------------
export const VISARGA_RULES = [
  {
    id: 'utva_a',
    order: 1,
    section: '6.1',
    sectionLabel: 'Adhyāya 6 · Pāda 1 (Utva ओ-Conversion & सः/एषः Drop)',
    code: '6.1.113',
    sutra: 'अतो रोरप्लुतादप्लुते',
    roman: 'ato ror aplutād aplute',
    nameSa: 'उत्व-सन्धिः (अः + अ → ओऽ)',
    nameEn: 'aḥ + short a → o \' (Utva + Guṇa + Pūrvarūpa)',
    padaccheda: [
      { sa: 'अतः अप्लुतात्', caseRole: '5th (Pañcamī)', role: 'left', gloss: 'after non-pluta short अ' },
      { sa: 'रोः', caseRole: '6th (Ṣaṣṭhī)', role: 'target', gloss: 'in place of रुँ (born from padānta स् via 8.2.66!)' },
      { sa: 'अप्लुते', caseRole: '7th (Saptamī)', role: 'right', gloss: 'when followed by non-pluta short अ (अति)' },
    ],
    anuvritti: [
      { word: 'उत्', from: '6.1.111', role: 'result', meaning: '1st: रुँ becomes short उ! (Then अ+उ → ओ 6.1.87, ओ+अ → ओऽ 6.1.109!)' },
      { word: 'अति', from: '6.1.109', role: 'right', meaning: '7th: strictly short अ' },
    ],
    eq: {
      kind: 'left_target_right',
      left:   { vib: '5th · LEFT', sa: 'अतः', sub: 'short अ' },
      target: { vib: '6th · TARGET', sa: 'रोः', sub: 'रुँ (from ः/स्)' },
      result: { vib: '1st · RESULT', sa: 'उत् (→ ओऽ)', sub: 'उ (+ अ → ओ → ओऽ)', from: '6.1.111' },
      right:  { vib: '7th · RIGHT', sa: 'अप्लुते अति', sub: 'short अ', from: '6.1.109' },
    },
    formula: 'अः (= अस् → अरुँ) + short अ → अ + उ + अ (6.1.113) → ओ + अ (6.1.87) → ओऽ (6.1.109)!',
    condition: 'Short `अः` (from `अस्`, NOT original `र्` like `पुनर्`!) followed strictly by short `अ`!',
    mnemonic: '**`-aḥ + a- = -o\'` (4-Step Symphony!):** `शिवः + अर्च्यः → शिवस् → शिवरुँ (8.2.66) → शिव उ (6.1.113) → शिवो (6.1.87) → शिवोऽर्च्यः (6.1.109)`!',
    trap: 'NEVER applies to `आः` (`देवाः + अत्र = देवा अत्र`, NOT देवोऽत्र!) and NEVER to original `र्` (`पुनर् + अपि = पुनरपि`, NOT पुनोऽपि)!',
    color: '#1D4ED8',
    bg: '#EFF6FF',
    examples: [
      { w1: 'शिवः', w2: 'अर्च्यः', res: 'शिवोऽर्च्यः', en: 'Śiva is worthy of worship' },
      { w1: 'रामः', w2: 'अयम्', res: 'रामोऽयम्', en: 'this Rāma' },
      { w1: 'कः', w2: 'अपि', res: 'कोऽपि', en: 'someone / anyone' },
      { w1: 'बालः', w2: 'अत्र', res: 'बालोऽत्र', en: 'the boy is here' },
      { w1: 'सः', w2: 'अपि', res: 'सोऽपि', en: 'he also (6.1.113 beats 6.1.132 before अ!)' },
    ],
  },
  {
    id: 'utva_hash',
    order: 2,
    section: '6.1',
    sectionLabel: 'Adhyāya 6 · Pāda 1 (Utva ओ-Conversion & सः/एषः Drop)',
    code: '6.1.114',
    sutra: 'हशि च',
    roman: 'haśi ca',
    nameSa: 'उत्व-सन्धिः (अः + हश् → ओ)',
    nameEn: 'aḥ + Soft Consonant (haś: Cols 3–5 + ह्/य्/र्/ल्/व्) → o',
    padaccheda: [
      { sa: 'हशि', caseRole: '7th (Saptamī)', role: 'right', gloss: 'before हश् (Cols 3–5 of क..प + ह्, य्, व्, र्, ल्)' },
      { sa: 'च', caseRole: 'Avyaya', role: 'mod', gloss: 'and (pulls down अतः रोः उत् from 6.1.113!)' },
    ],
    anuvritti: [
      { word: 'अतः अप्लुतात्', from: '6.1.113', role: 'left', meaning: '5th: after short अ' },
      { word: 'रोः', from: '6.1.113', role: 'target', meaning: '6th: in place of रुँ (from 8.2.66)' },
      { word: 'उत्', from: '6.1.111', role: 'result', meaning: '1st: becomes उ → merges with अ into ओ (6.1.87)!' },
    ],
    eq: {
      kind: 'left_target_right',
      left:   { vib: '5th · LEFT', sa: 'अतः', sub: 'short अ', from: '6.1.113' },
      target: { vib: '6th · TARGET', sa: 'रोः', sub: 'रुँ (from ः/स्)', from: '6.1.113' },
      result: { vib: '1st · RESULT', sa: 'उत् (→ ओ)', sub: 'उ (+ अ → ओ)', from: '6.1.111' },
      right:  { vib: '7th · RIGHT', sa: 'हशि', sub: 'Cols 3–5 + ह्, य्, व्, र्, ल्' },
    },
    formula: 'अः + हश् (Cols 3–5 + ह्/य्/र्/ल्/व्) → ओ + Consonant',
    condition: 'Short `अः` (from `अस्`) followed by ANY `हश्` letter (Cols 3–5: ग्/घ्/ङ्, ज्/झ्/ञ्, ड्/ढ्/ण्, द्/ध्/न्, ब्/भ्/म् + ह्, य्, व्, र्, ल्)!',
    mnemonic: '**Anuvṛtti Pair (`6.1.113–114`):** Short `अः` turns to **`ओ`** before (a) short `अ` (`शिवोऽर्च्यः`) AND (b) ANY `हश्` letter (`शिवो वन्द्यः`, `मनोरथः`, `यशोदा`, `तपोवनम्`)!',
    trap: 'Look closely at `सः / एषः`! `सः + गच्छति` is NOT `सो गच्छति` — `6.1.132` drops `ः` completely → **`स गच्छति`**!',
    color: '#1D4ED8',
    bg: '#EFF6FF',
    examples: [
      { w1: 'शिवः', w2: 'वन्द्यः', res: 'शिवो वन्द्यः', en: 'Śiva is praiseworthy' },
      { w1: 'मनः', w2: 'रथः', res: 'मनोरथः', en: 'heart\'s desire (chariot of mind)' },
      { w1: 'रामः', w2: 'गच्छति', res: 'रामो गच्छति', en: 'Rāma goes' },
      { w1: 'यशः', w2: 'दा', res: 'यशोदा', en: 'Yaśodā (giver of fame)' },
      { w1: 'तपः', w2: 'वनम्', res: 'तपोवनम्', en: 'penance grove' },
    ],
  },
  {
    id: 'sah_lopa',
    order: 3,
    section: '6.1',
    sectionLabel: 'Adhyāya 6 · Pāda 1 (Utva ओ-Conversion & सः/एषः Drop)',
    code: '6.1.132',
    sutra: 'एतत्तदोः सुलोपोऽकोरनञ्समासे हलि',
    roman: 'etat-tadoḥ sulopo \'kor anañ-samāse hali',
    nameSa: 'सः / एषः विसर्गलोपः',
    nameEn: 'Obligatory Visarga Drop on saḥ / eṣaḥ before ANY Consonant',
    padaccheda: [
      { sa: 'एतत्-तदोः', caseRole: '6th (Ṣaṣṭhī)', role: 'target', gloss: 'for pronouns एषः and सः' },
      { sa: 'सुलोपः', caseRole: '1st (Prathamā)', role: 'result', gloss: 'deletion of 1st Sg. सु (so NO Visarga/ओ/स्!)' },
      { sa: 'अकोः', caseRole: '6th (Ṣaṣṭhī)', role: 'mod', gloss: 'without -क- suffix (not एषकः/सकः)' },
      { sa: 'अनञ्समासे', caseRole: '7th (Saptamī)', role: 'mod', gloss: 'not in a Nañ-compound (not असः)' },
      { sa: 'हलि', caseRole: '7th (Saptamī)', role: 'right', gloss: 'before ANY consonant (हल्)' },
    ],
    anuvritti: [
      { word: 'संहितायाम्', from: '6.1.72', role: 'scope', meaning: '7th: in sentence junction' },
    ],
    eq: {
      kind: 'target_right',
      target: { vib: '6th · TARGET', sa: 'एतत्-तदोः सु', sub: 'ः of सः / एषः' },
      result: { vib: '1st · RESULT', sa: 'लोपः', sub: 'ः drops (स / एष)' },
      right:  { vib: '7th · RIGHT', sa: 'हलि', sub: 'ANY consonant (हल्)' },
    },
    formula: 'सः + ANY Consonant → स + Cons • एषः + ANY Consonant → एष + Cons',
    condition: 'Masc. Nom. Sg. `सः` or `एषः` followed by ANY consonant (`हल्`, even `क/च/त/श`!).',
    mnemonic: '**The `सः / एषः` VIP Rule:** Drop the Visarga before EVERY consonant (`स गच्छति`, `एष विष्णुः`, `स शम्भुः`), AND before every vowel except short `अ` (`स इह`)! ONLY before short `अ` does `सः` become `सोऽ` (`सोऽपि`)!',
    trap: 'At the very end of a sentence (`सः ।`) or before short `अ` (`सोऽपि`), the Visarga/ओ stays! Everywhere else inside a sentence, `सः` becomes bare **`स`**!',
    color: '#0F766E',
    bg: '#F0FDFA',
    examples: [
      { w1: 'सः', w2: 'गच्छति', res: 'स गच्छति', en: 'he goes' },
      { w1: 'एषः', w2: 'विष्णुः', res: 'एष विष्णुः', en: 'this is Viṣṇu' },
      { w1: 'सः', w2: 'शम्भुः', res: 'स शम्भुः', en: 'he is Śambhu' },
      { w1: 'सः', w2: 'रामः', res: 'स रामः', en: 'he is Rāma' },
      { w1: 'एषः', w2: 'कः', res: 'एष कः', en: 'who is this?' },
    ],
  },
  {
    id: 'rutva',
    order: 4,
    section: '8.2',
    sectionLabel: 'Adhyāya 8 · Pāda 2 (Tripādī · 8.2.66 Ru-tva: The Root of All Visarga!)',
    code: '8.2.66',
    sutra: 'ससजुषो रुः',
    roman: 'sa-sajuṣo ruḥ',
    nameSa: 'रुत्व-सन्धिः (इ/उ/ए/ओः → र्)',
    nameEn: 'Padānta s → r (Refa Kept after non-a/ā before अश्)',
    padaccheda: [
      { sa: 'स-सजुषोः', caseRole: '6th (Ṣaṣṭhī)', role: 'target', gloss: 'in place of word-final स् (and सजुष्)' },
      { sa: 'रुः', caseRole: '1st (Prathamā)', role: 'result', gloss: 'becomes रुँ (→ र् after उ-इत् drop!)' },
    ],
    anuvritti: [
      { word: 'पदस्य', from: '8.1.16', role: 'scope', meaning: '6th: at the end of a पद' },
    ],
    eq: {
      kind: 'target_place',
      target: { vib: '6th · TARGET', sa: 'स-सजुषोः', sub: 'word-final स् / सजुष्' },
      result: { vib: '1st · RESULT', sa: 'रुः (→ र्)', sub: 'becomes रुँ → र्' },
      place:  { vib: '6th · SCOPE', sa: 'पदस्य', sub: 'at end of a पद (stays र् before अश्!)', from: '8.1.16' },
    },
    formula: '(इ/ई/उ/ऊ/ए/ऐ/ओ/औ + ः) + अश् (any vowel or Cols 3–5 + ह्/य्/र्/ल्/व्) → र्!',
    condition: 'Every Visarga starts as `स् → रुँ (र्)` by `8.2.66`! When preceded by ANY vowel **other than अ/आ** (like `इ, उ, ए, ओ`) — OR for original `र्` words (`पुनर्`, `प्रातर्`, `अन्तर्`) — it stays **`र्`** before all vowels & `हश्` (Cols 3–5 + `ह्/य्/र्/ल्/व्`), except before another `र्` (`8.3.14`)!',
    mnemonic: '**Non-`a/ā` Visarga + Soft Sound (`अश्`) = `र्`!** `मुनिः + इति = मुनिरिति`, `गुरुः + अस्ति = गुरुरस्ति`, `कविः + गच्छति = कविर्गच्छति`, `आयुः + वेदः = आयुर्वेदः`, `पुनः + अपि = पुनरपि`!',
    trap: 'Remember the 3 special original-`र्` indeclinables (`पुनर्`, `प्रातर्`, `अन्तर्`): even though they have `अ` before `ः`, they take **`र्`** (`पुनरपि`, `प्रातर्गच्छति`), NOT `ओ`!',
    color: '#6D28D9',
    bg: '#F5F3FF',
    examples: [
      { w1: 'मुनिः', w2: 'इति', res: 'मुनिरिति', en: 'thus says the sage' },
      { w1: 'गुरुः', w2: 'अस्ति', res: 'गुरुरस्ति', en: 'the teacher is present' },
      { w1: 'कविः', w2: 'गच्छति', res: 'कविर्गच्छति', en: 'the poet goes' },
      { w1: 'आयुः', w2: 'वेदः', res: 'आयुर्वेदः', en: 'science of life (Āyurveda)' },
      { w1: 'पुनः', w2: 'अपि', res: 'पुनरपि', en: 'again also (original पुनर्!)' },
      { w1: 'निः', w2: 'गुणः', res: 'निर्गुणः', en: 'beyond qualities' },
    ],
  },
  {
    id: 'ro_ri',
    order: 5,
    section: '8.3a',
    sectionLabel: 'Adhyāya 8 · Pāda 3 (8.3.14–22 · र्-Drop, Visarga Birth & य्-Drop)',
    code: '8.3.14',
    sutra: 'रो रि (+ ढ्रलोपे पूर्वस्य दीर्घोऽणः ६.३.१११)',
    roman: 'ro ri (+ 6.3.111)',
    nameSa: 'रेफलोपः + पूर्वदीर्घः',
    nameEn: 'r + r → First r Drops & Preceding Short Vowel Lengthens!',
    padaccheda: [
      { sa: 'रः', caseRole: '6th (Ṣaṣṭhī)', role: 'target', gloss: 'in place of र् (any रेफ — both original र् and रुँ!)' },
      { sa: 'रि', caseRole: '7th (Saptamī)', role: 'right', gloss: 'when followed by another र्!' },
    ],
    anuvritti: [
      { word: 'लोपः', from: '8.3.13', role: 'result', meaning: '1st: deletion (1st र् drops! Then 6.3.111 lengthens preceding अ/इ/उ → आ/ई/ऊ!)' },
    ],
    eq: {
      kind: 'target_right',
      target: { vib: '6th · TARGET', sa: 'रः', sub: '1st र् (original र् or ः→र्)' },
      result: { vib: '1st · RESULT', sa: 'लोपः + दीर्घः', sub: '1st र् drops; अ/इ/उ → आ/ई/ऊ (6.3.111)', from: '8.3.13' },
      right:  { vib: '7th · RIGHT', sa: 'रि', sub: 'following र्' },
    },
    formula: '(अ/इ/उ + ः/र्) + र् → (आ/ई/ऊ) + र्!  (Two र्\'s never collide!)',
    condition: 'Whenever `र्` (including Visarga that turned to `र्` via `8.2.66`, like `हरिः + रम्यः` or `निः + रोगः`) meets another `र्`, the 1st `र्` drops (`8.3.14`) and preceding short `अ/इ/उ` lengthens (`6.3.111`)!',
    mnemonic: '**Double-R Allergy (`रो रि`):** `निर् + रोगः = नीरोगः`, `निर् + रसः = नीरसः`, `पुनर् + रमते = पुना रमते`, `हरिः + रम्यः = हरी रम्यः`, `शम्भुः + राजते = शम्भू राजते`!',
    trap: 'Wait: why does `रामः + रमते` become `रामो रमते` (NOT `रामा रमते`)? Because `6.1.114 हशि च` ran BEFORE `8.3.14` (turning `अरुँ → ओ` before voiced `र्`) — whereas `पुनर्` has original `र्` (`पुना रमते`) and `हरिः/शम्भुः` have `इ/उ` (`हरी रम्यः`, `शम्भू राजते`)!',
    color: '#9F1239',
    bg: '#FFF1F2',
    examples: [
      { w1: 'निर्', w2: 'रोगः', res: 'नीरोगः', en: 'free from disease (healthy)' },
      { w1: 'निर्', w2: 'रसः', res: 'नीरसः', en: 'juiceless / dry' },
      { w1: 'पुनः', w2: 'रमते', res: 'पुना रमते', en: 'delights again (original पुनर्!)' },
      { w1: 'हरिः', w2: 'रम्यः', res: 'हरी रम्यः', en: 'Hari is delightful' },
      { w1: 'शम्भुः', w2: 'राजते', res: 'शम्भू राजते', en: 'Śambhu shines' },
    ],
  },
  {
    id: 'visarjaniya_birth',
    order: 6,
    section: '8.3a',
    sectionLabel: 'Adhyāya 8 · Pāda 3 (8.3.14–22 · र्-Drop, Visarga Birth & य्-Drop)',
    code: '8.3.15',
    sutra: 'खरवसानयोर्विसर्जनीयः',
    roman: 'khar-avasānayor visarjanīyaḥ',
    nameSa: 'विसर्ग-उत्पत्तिः',
    nameEn: 'Birth of Visarga (r → ḥ before khar or Pause)',
    padaccheda: [
      { sa: 'खर्-अवसानयोः', caseRole: '7th (Saptamī)', role: 'right', gloss: 'before खर् (Cols 1–2 + श्/ष्/स्) OR at pause (अवसान)' },
      { sa: 'विसर्जनीयः', caseRole: '1st (Prathamā)', role: 'result', gloss: 'becomes Visarga (ः)!' },
    ],
    anuvritti: [
      { word: 'रेफस्य', from: '8.3.14', role: 'target', meaning: '6th: in place of word-final र् (born from 8.2.66 or original र्)' },
      { word: 'पदस्य', from: '8.1.16', role: 'scope', meaning: '6th: at word-end' },
    ],
    eq: {
      kind: 'target_right',
      target: { vib: '6th · TARGET', sa: 'रेफस्य (पदस्य)', sub: 'word-final र्', from: '8.3.14' },
      result: { vib: '1st · RESULT', sa: 'विसर्जनीयः', sub: 'becomes ः' },
      right:  { vib: '7th · RIGHT', sa: 'खर्-अवसानयोः', sub: 'Cols 1–2 + श्/ष्/स्  OR  Pause (।)' },
    },
    formula: 'Padānta र् + Pause (।) → ः  •  Padānta र् + खर् (Cols 1–2 + श्/ष्/स्) → ः (feeds 8.3.34–37!)',
    condition: 'This is the EXACT sūtra that creates the Visarga (`ः`) in Sanskrit! Every `रामः`, `हरिः`, `पुनः` at pause or before `खर्` (Cols 1–2 + `श्/ष्/स्`) gets its `ः` right here at `8.3.15`!',
    mnemonic: '**No Visarga exists before `8.3.15`!** First `रामस् → रामरुँ (8.2.66)` → then `8.3.15` creates `रामः` → then `8.3.34–37` decide whether `ः` turns into `स्/श्/ष्` or stays `ः`!',
    trap: 'Even original `र्` words like `पुनर्` and `प्रातर्` become Visarga at pause (`पुनः ।`, `प्रातः ।`) by `8.3.15`!',
    color: '#8C4A22',
    bg: '#F7ECE2',
    examples: [
      { w1: 'रामर्', w2: '।', res: 'रामः ।', en: 'Rāma (at pause)' },
      { w1: 'पुनर्', w2: '।', res: 'पुनः ।', en: 'again (at pause)' },
      { w1: 'प्रातर्', w2: '।', res: 'प्रातः ।', en: 'in the morning (at pause)' },
    ],
  },
  {
    id: 'visarga_lopa',
    order: 7,
    section: '8.3a',
    sectionLabel: 'Adhyāya 8 · Pāda 3 (8.3.14–22 · र्-Drop, Visarga Birth & य्-Drop)',
    code: '8.3.17',
    sutra: 'भोभगोअघोअपूर्वस्य योऽशि (+ ८.३.१९ / ८.३.२२)',
    roman: 'bho-bhago-agho-apūrvasya yo \'śi',
    nameSa: 'विसर्ग-लोपः (आः / अः + भिन्न-अच्)',
    nameEn: 'Visarga Drop after āḥ (+ aś) & aḥ (+ non-a Vowel)',
    padaccheda: [
      { sa: 'भो-भगो-अघो-अ-पूर्वस्य', caseRole: '6th (Ṣaṣṭhī)', role: 'left', gloss: 'of रुँ preceded by भो/भगो/अघो or अ/आ' },
      { sa: 'यः', caseRole: '1st (Prathamā)', role: 'result', gloss: 'becomes य् (later dropped by 8.3.19 before vowels & 8.3.22 before हश्!)' },
      { sa: 'अशि', caseRole: '7th (Saptamī)', role: 'right', gloss: 'before अश् (any vowel or Cols 3–5 + ह्/य्/व्/र्/ल्)' },
    ],
    anuvritti: [
      { word: 'रोः', from: '8.3.16', role: 'target', meaning: '6th: in place of रुँ (from 8.3.16 रोः सुपि ← 8.2.66)' },
      { word: 'पदस्य', from: '8.1.16', role: 'scope', meaning: '6th: at word-end' },
    ],
    eq: {
      kind: 'left_target_right',
      left:   { vib: '6th · LEFT-CONTEXT', sa: 'भो/भगो/अघो/अ/आ', sub: 'preceded by आ or अ' },
      target: { vib: '6th · TARGET', sa: 'रोः', sub: 'रुँ (ः)', from: '8.3.16' },
      result: { vib: '1st · RESULT', sa: 'यः (→ ∅ by 8.3.19/22)', sub: 'becomes य्, then drops (NO re-sandhi!)' },
      right:  { vib: '7th · RIGHT', sa: 'अशि', sub: 'vowel or Cols 3–5 + ह्/य्/व्/र्/ल्' },
    },
    formula: 'आः + अश् (Vowel / Cols 3–5 + ह्/य्/र्/ल्/व्) → आ (drop ः) • अः + Non-अ Vowel → अ (drop ः, NO re-sandhi!)',
    condition: '1) `आः` + ANY vowel OR `हश्` (Cols 3–5 + `ह्/य्/र्/ल्/व्`) → drops `ः` (`देवाः + इह = देवा इह`, `बालाः + गच्छन्ति = बाला गच्छन्ति`). 2) `अः` + any vowel EXCEPT short `अ` → drops `ः` (`रामः + आगच्छति = राम आगच्छति`, `अतः + एव = अत एव`)!',
    mnemonic: '**Why is `अतः + एव = अत एव` (NEVER `अतैव`)?** Because `8.3.17` (`र्→य्`) + `8.3.19` (`य्-drop`) sit in the **Tripādī (`8.2.1`)**, so `6.1.88 वृद्धिरेचि` is BLIND to the gap and CANNOT merge `अ + ए`!',
    trap: 'NEVER re-apply Ac-Sandhi after Visarga drop! `अतः + एव = अत एव` (NOT `अतैव`), `रामः + आगच्छति = राम आगच्छति` (NOT `रामागच्छति`)!',
    color: '#0F766E',
    bg: '#F0FDFA',
    examples: [
      { w1: 'अतः', w2: 'एव', res: 'अत एव', en: 'therefore indeed (NO Vṛddhi!)' },
      { w1: 'रामः', w2: 'आगच्छति', res: 'राम आगच्छति', en: 'Rāma comes (NO Dīrgha!)' },
      { w1: 'देवाः', w2: 'इह', res: 'देवा इह', en: 'the gods are here' },
      { w1: 'बालाः', w2: 'गच्छन्ति', res: 'बाला गच्छन्ति', en: 'the boys go (8.3.22 obligatory!)' },
      { w1: 'नराः', w2: 'वदन्ति', res: 'नरा वदन्ति', en: 'the men speak (8.3.22)' },
      { w1: 'भोः', w2: 'देवाः', res: 'भो देवाः', en: 'O gods! (8.3.17 + 8.3.22)' },
    ],
  },
  {
    id: 'visarga_satva',
    order: 8,
    section: '8.3b',
    sectionLabel: 'Adhyāya 8 · Pāda 3 (8.3.34–41 · Visarga → स् / श् / ष् Sibilant Chain)',
    code: '8.3.34',
    sutra: 'विसर्जनीयस्य सः',
    roman: 'visarjanīyasya saḥ',
    nameSa: 'विसर्ग-सत्वम् (ः → स् / श् / ष्)',
    nameEn: 'Visarga → s before khar (+ 8.4.40 ś / 8.4.41 ṣ!)',
    padaccheda: [
      { sa: 'विसर्जनीयस्य', caseRole: '6th (Ṣaṣṭhī)', role: 'target', gloss: 'in place of Visarga (ः born from 8.3.15!)' },
      { sa: 'सः', caseRole: '1st (Prathamā)', role: 'result', gloss: 'becomes स् (which then feeds 8.4.40 श्चुत्व & 8.4.41 ष्टुत्व!)' },
    ],
    anuvritti: [
      { word: 'खरि', from: '8.3.15', role: 'right', meaning: '7th: before खर् (Cols 1–2: च्/छ्, ट्/ठ्, त्/थ् + श्/ष्/स्)' },
    ],
    eq: {
      kind: 'target_right',
      target: { vib: '6th · TARGET', sa: 'विसर्जनीयस्य', sub: 'ः (from 8.3.15)' },
      result: { vib: '1st · RESULT', sa: 'सः (→ श् / ष्)', sub: 'स् (→ श् by 8.4.40, ष् by 8.4.41)' },
      right:  { vib: '7th · RIGHT', sa: 'खरि', sub: 'च्/छ्, ट्/ठ्, त्/थ् + श्/ष्/स्', from: '8.3.15' },
    },
    formula: 'ः + त्/थ् → स्  •  ः + च्/छ् → स् (8.3.34) → श् (8.4.40)  •  ः + ट्/ठ् → स् (8.3.34) → ष् (8.4.41)',
    condition: 'Visarga (`6th`) followed by `च्/छ्`, `ट्/ठ्`, or `त्/थ्` (`7th`) turns into `स्` (`1st`) by `8.3.34`, and then Tripādī `8.4.40/41` matches the varga row (`श्` before `च्/छ्`, `ष्` before `ट्/ठ्`, `स्` before `त्/थ्`)!',
    mnemonic: '**Match `श् / ष् / स्` to the following Varga row!** `त्/थ्` → **`स्`** (`नमस्ते`); `च्/छ्` → **`श्`** (`रामश्च`, `कश्चित्`); `ट्/ठ्` → **`ष्`** (`धनुष्टङ्कारः`)! All THREE start from ONE sūtra: `8.3.34`!',
    trap: 'Overridden before `क्/ख्/प्/फ्` by `8.3.37` (keeps `ः` normally), and made optional before `श्/ष्/स्` by `8.3.36 वा शरि`!',
    color: '#B45309',
    bg: '#FFFBEB',
    examples: [
      { w1: 'नमः', w2: 'ते', res: 'नमस्ते', en: 'salutations to you (8.3.34)' },
      { w1: 'मनः', w2: 'तापः', res: 'मनस्तापः', en: 'mental anguish (8.3.34)' },
      { w1: 'रामः', w2: 'च', res: 'रामश्च', en: 'and Rāma (8.3.34 → 8.4.40!)' },
      { w1: 'कः', w2: 'चित्', res: 'कश्चित्', en: 'someone (8.3.34 → 8.4.40!)' },
      { w1: 'निः', w2: 'छलः', res: 'निश्छलः', en: 'guileless (8.3.34 → 8.4.40!)' },
      { w1: 'धनुः', w2: 'टङ्कारः', res: 'धनुष्टङ्कारः', en: 'twang of the bow (8.3.34 → 8.4.41!)' },
    ],
  },
  {
    id: 'va_shari',
    order: 9,
    section: '8.3b',
    sectionLabel: 'Adhyāya 8 · Pāda 3 (8.3.34–41 · Visarga → स् / श् / ष् Sibilant Chain)',
    code: '8.3.36',
    sutra: 'वा शरि',
    roman: 'vā śari',
    nameSa: 'शरि विसर्गः (वा)',
    nameEn: 'Optional Visarga Retention before ś / ṣ / s (śar)',
    padaccheda: [
      { sa: 'वा', caseRole: 'Avyaya', role: 'mod', gloss: 'OPTIONALLY!' },
      { sa: 'शरि', caseRole: '7th (Saptamī)', role: 'right', gloss: 'before शर् (श्, ष्, स्)' },
    ],
    anuvritti: [
      { word: 'विसर्जनीयस्य', from: '8.3.34', role: 'target', meaning: '6th: in place of Visarga' },
      { word: 'विसर्जनीयः', from: '8.3.35', role: 'result', meaning: '1st: stays Visarga (ः) optionally (otherwise 8.3.34 → श्/ष्/स्)!' },
    ],
    eq: {
      kind: 'target_right',
      optional: true,
      modLabel: 'वा · Optional',
      target: { vib: '6th · TARGET', sa: 'विसर्जनीयस्य', sub: 'ः', from: '8.3.34' },
      result: { vib: '1st · RESULT', sa: 'ः  OR  श्/ष्/स्', sub: 'stays ः  OR  doubles श्/ष्/स्', from: '8.3.35' },
      right:  { vib: '7th · RIGHT', sa: 'शरि', sub: 'श्, ष्, स्' },
    },
    formula: 'ः + श् → ः श्  OR  श्श्  •  ः + ष् → ः ष्  OR  ष्ष्  •  ः + स् → ः स्  OR  स्स्',
    condition: 'Visarga (`6th`) followed by `श्`, `ष्`, or `स्` (`7th`) can OPTIONALLY stay `ः` OR double into `श्श् / ष्ष् / स्स्` via `8.3.34` + `8.4.40/41`!',
    mnemonic: 'Anuvṛtti in action: `वा शरि` (2 words!) lets you write BOTH `निःसन्देहः` AND `निस्सन्देहः`, `हरिः शेते` AND `हरिश्शेते`!',
    trap: 'Both forms are 100% grammatical! Notice how `8.3.35 शर्परे विसर्जनीयः` makes Visarga obligatory if the sibilant itself is followed by another `खर्` (e.g. `वासः क्षौमम्`).',
    color: '#B45309',
    bg: '#FFFBEB',
    examples: [
      { w1: 'हरिः', w2: 'शेते', res: 'हरिश्शेते', alt: 'हरिः शेते', en: 'Hari sleeps' },
      { w1: 'निः', w2: 'सन्देहः', res: 'निस्सन्देहः', alt: 'निःसन्देहः', en: 'without doubt' },
      { w1: 'रामः', w2: 'षष्ठः', res: 'रामष्षष्ठः', alt: 'रामः षष्ठः', en: 'Rāma, the sixth' },
      { w1: 'दुः', w2: 'शासनः', res: 'दुश्शासनः', alt: 'दुःशासनः', en: 'Duḥśāsana' },
    ],
  },
  {
    id: 'kupu_shatva',
    order: 10,
    section: '8.3b',
    sectionLabel: 'Adhyāya 8 · Pāda 3 (8.3.34–41 · Visarga → स् / श् / ष् Sibilant Chain)',
    code: '8.3.37',
    sutra: 'कुप्वोः ≍क≍पौ च (+ इदुदुपधस्य चाप्रत्ययस्य ८.३.४१)',
    roman: 'kupvoḥ ≍ka-≍pau ca (+ 8.3.41)',
    nameSa: 'कुप्वोः विसर्गः + इदुदुपध-षत्वम्',
    nameEn: 'Before k/kh/p/ph: Keeps Visarga (EXCEPT निः/दुः/आविः → ष् by 8.3.41!)',
    padaccheda: [
      { sa: 'कुप्वोः', caseRole: '7th (Saptamī)', role: 'right', gloss: 'before क्/ख् (कु) or प्/फ् (पु)' },
      { sa: '≍क≍पौ च', caseRole: '1st (Prathamā)', role: 'result', gloss: 'Jihvāmūlīya / Upadhmānīya OR Visarga (ः)!' },
    ],
    anuvritti: [
      { word: 'विसर्जनीयस्य', from: '8.3.34', role: 'target', meaning: '6th: in place of Visarga' },
      { word: 'विसर्जनीयः', from: '8.3.35', role: 'result', meaning: '1st: OR remains Visarga (ः) via च (EXCEPT 8.3.41 निः/दुः → ष् & 8.3.40 नमस् → स्!)' },
    ],
    eq: {
      kind: 'target_right',
      target: { vib: '6th · TARGET', sa: 'विसर्जनीयस्य', sub: 'ः (normal vs निः/दुः)', from: '8.3.34' },
      result: { vib: '1st · RESULT', sa: 'ः (or ष् · 8.3.41)', sub: 'keeps ः (निः/दुः → ष्)' },
      right:  { vib: '7th · RIGHT', sa: 'कुप्वोः', sub: 'क्, ख्, प्, फ्' },
    },
    formula: 'Normal ः + क्/ख्/प्/फ् → keeps ः  •  निः/दुः/आविः/बहिः + क्/ख्/प्/फ् → ष् (8.3.41)!',
    condition: 'Before `क्, ख्, प्, फ्`, regular Visarga stays `ः` (`बालः क्रीडति`, `रामः पठति`). **EXCEPTION (`8.3.41`):** Non-suffix `इः/उः` words (`निः, दुः, आविः, बहिः, चतुः`) become **`ष्`** (`निष्कामः`, `दुष्कर्म`, `निष्फलम्`, `आविष्कारः`), and `नमः/पुरः + कारः` becomes `स्` (`नमस्कारः`, `पुरस्कारः`, `8.3.40`)!',
    mnemonic: '**Regular words keep `ः` (`बालः क्रीडति`, `अन्तःकरणम्`); `निः/दुः/आविः/चतुः` hiss into `ष्` (`निष्कामः`, `दुष्करः`, `निष्फलम्`, `चतुष्पादः`)!**',
    trap: 'Don\'t turn `प्रातः + कालः` or `दुःखम्` into `ष्`! `प्रातःकालः` has `अ`, not `इ/उ` — and `निष्कामः / निष्फलम् / आविष्कारः` come strictly from `8.3.41`!',
    color: '#9F1239',
    bg: '#FFF1F2',
    examples: [
      { w1: 'बालः', w2: 'क्रीडति', res: 'बालः क्रीडति', en: 'the boy plays (stays ः — 8.3.37)' },
      { w1: 'रामः', w2: 'पठति', res: 'रामः पठति', en: 'Rāma reads (stays ः — 8.3.37)' },
      { w1: 'निः', w2: 'कामः', res: 'निष्कामः', en: 'desireless (इः + क् → ष् — 8.3.41!)' },
      { w1: 'निः', w2: 'फलम्', res: 'निष्फलम्', en: 'fruitless (इः + फ् → ष् — 8.3.41!)' },
      { w1: 'दुः', w2: 'कर्म', res: 'दुष्कर्म', en: 'bad deed (उः + क् → ष् — 8.3.41!)' },
      { w1: 'आविः', w2: 'कारः', res: 'आविष्कारः', en: 'discovery / manifestation (8.3.41)' },
      { w1: 'नमः', w2: 'कारः', res: 'नमस्कारः', en: 'salutation (8.3.40 नमस्पुरसोर्गत्योः!)' },
    ],
  },
];

export function getVisargaRuleById(id) {
  return VISARGA_RULES.find(r => r.id === id) || VISARGA_RULES[0];
}

// ---------------------------------------------------------------------------
// 2. DETERMINISTIC VISARGA-SANDHI CASCADE ENGINE
// ---------------------------------------------------------------------------
const ORIGINAL_R_WORDS = new Set(['पुनः', 'पुनर्', 'प्रातः', 'प्रातर्', 'अन्तः', 'अन्तर्', 'स्वः', 'स्वर्', 'मातः', 'पितः', 'भ्रातः', 'निः', 'निर्', 'दुः', 'दुर्']);
const IDUD_PREFIXES = new Set(['निः', 'निर्', 'दुः', 'दुर्', 'आविः', 'बहिः', 'प्रादुः', 'चतुः', 'अविः']);
const NAMAS_PURAS = new Set(['नमः', 'पुरः', 'तिरः']);

function parseVisargaLeft(w1) {
  const s = w1.trim();
  if (!s) return null;
  let core = null;
  let rawEnd = null;
  if (s.endsWith('ः')) {
    core = s.slice(0, -1);
    rawEnd = 'ः';
  } else if (s.endsWith('र्') || s.endsWith('स्')) {
    core = s.slice(0, -2);
    rawEnd = s.slice(-2);
  } else {
    return null;
  }
  if (!core) return null;
  const last = core[core.length - 1];
  let vowel = 'अ';
  let baseNoVowel = core;
  if (MATRA_TO_VOWEL[last]) {
    vowel = MATRA_TO_VOWEL[last];
    baseNoVowel = core.slice(0, -1);
  } else if (INDEPENDENT_VOWELS.has(last)) {
    vowel = last;
    baseNoVowel = core.slice(0, -1);
  } else if (ALL_CONS.has(last)) {
    vowel = 'अ';
    baseNoVowel = core;
  }
  const isOriginalR = ORIGINAL_R_WORDS.has(s) || rawEnd === 'र्';
  return { raw: s, core, baseNoVowel, vowel, rawEnd, isOriginalR };
}

function parseRightStart(w2) {
  const s = w2.trim();
  if (!s) return null;
  if (s === '।' || s === '॥') return { type: 'pause', raw: s };
  const c = s[0];
  if (INDEPENDENT_VOWELS.has(c)) return { type: 'vowel', vowel: c, rest: s.slice(1), raw: s };
  if (ALL_CONS.has(c)) return { type: 'cons', cons: c, rest: s.slice(1), raw: s };
  return null;
}

export function applyVisargaSandhi(rawW1, rawW2, opts = {}) {
  const preferOptional = opts.preferOptional !== false;
  const w1 = romanToDevaSimple(rawW1 || '').trim();
  const w2 = romanToDevaSimple(rawW2 || '').trim();
  if (!w1 || !w2) return { ok: false, error: 'Enter both Word 1 (ending in ः / र् / स्) and Word 2.' };

  const left = parseVisargaLeft(w1);
  const right = parseRightStart(w2);
  if (!left) {
    return { ok: false, error: `"${w1}" must end in a Visarga (ः), र्, or स् (e.g. शिवः, रामः, मुनिः, निः, पुनः).` };
  }
  if (!right) return { ok: false, error: `Could not parse the start of "${w2}".` };

  const steps = [];
  const alternates = [];
  const push = (code, ruleId, name, before, after, note) => steps.push({ code, ruleId, name, before, after, note });

  // Pause (8.3.15)
  if (right.type === 'pause') {
    const res = `${left.core}ः ${w2}`;
    push('8.3.15', 'visarjaniya_birth', 'खरवसानयोर्विसर्जनीयः', `${w1} ${w2}`, res, `At pause (अवसान), padānta ${left.rawEnd} surfaces as Visarga (ः).`);
    return { ok: true, w1, w2, result: res, ruleId: 'visarjaniya_birth', steps, alternates, summary: `At pause, 8.3.15 gives Visarga → ${res}.` };
  }

  // Special 6.1.132: सः / एषः + ANY consonant → drop सु!
  if ((w1 === 'सः' || w1 === 'एषः') && right.type === 'cons') {
    const res = `${left.core} ${w2}`;
    push('6.1.132', 'sah_lopa', 'एतत्तदोः सुलोपोऽकोरनञ्समासे हलि', `${w1} + ${w2}`, res, `Before ANY consonant (${right.cons}्), ${w1} drops its 1st Sg. सु obligatorily!`);
    return { ok: true, w1, w2, result: res, ruleId: 'sah_lopa', steps, alternates, summary: `6.1.132 drops Visarga on ${w1} before consonant → ${res}.` };
  }

  // Step 0 conceptually: 8.2.66 ससजुषो रुः (if not original र्)
  if (!left.isOriginalR) {
    push('8.2.66', 'rutva', 'ससजुषो रुः', `${w1} + ${w2}`, `${left.core}र् + ${w2}`, `Underlying padānta स् becomes रुँ (र्) — the starting point of all Visarga transformations.`);
  }

  // CASE A: Right is SHORT अ
  if (right.type === 'vowel' && right.vowel === 'अ') {
    if (left.vowel === 'अ' && !left.isOriginalR) {
      // 6.1.113 -> 6.1.87 -> 6.1.109
      const oForm = `${left.baseNoVowel}ो`;
      const res = `${oForm}ऽ${right.rest}`;
      push('6.1.113', 'utva_a', 'अतो रोरप्लुतादप्लुते', `${left.core}र् + ${w2}`, `${left.core} उ + ${w2}`, `Short अ + रुँ + short अ → रुँ becomes उ!`);
      push('6.1.87', 'utva_a', 'आद्गुणः', `${left.core} उ + ${w2}`, `${oForm} + ${w2}`, `Guṇa merges अ + उ → ओ.`);
      push('6.1.109', 'utva_a', 'एङः पदान्तादति', `${oForm} + ${w2}`, res, `Pūrvarūpa absorbs short अ into Avagraha (ऽ) → ${res}!`);
      return { ok: true, w1, w2, result: res, ruleId: 'utva_a', steps, alternates, summary: `4-step Utva cascade (8.2.66 → 6.1.113 → 6.1.87 → 6.1.109) → ${res}.` };
    }
    if (left.vowel === 'आ' && !left.isOriginalR) {
      const res = `${left.core} ${w2}`;
      push('8.3.17', 'visarga_lopa', 'भोभगोअघोअपूर्वस्य योऽशि', `${left.core}र् + ${w2}`, `${left.core}य् + ${w2}`, `After आ, रुँ becomes य् before vowel अ.`);
      push('8.3.19', 'visarga_lopa', 'लोपः शाकल्यस्य', `${left.core}य् + ${w2}`, res, `य् drops (and Tripādī 8.2.1 prevents re-merging आ + अ!) → ${res}.`);
      return { ok: true, w1, w2, result: res, ruleId: 'visarga_lopa', steps, alternates, summary: `After आः, 8.3.17 + 8.3.19 drop Visarga with NO re-sandhi → ${res}.` };
    }
    // Non-a/ā OR original र् (पुनरपि, गुरुरस्ति)
    const res = `${left.core}र${right.rest}`;
    push('8.2.66', 'rutva', 'रेफ-स्थितिः (र् Retained!)', `${left.core}र् + ${w2}`, res, `${left.isOriginalR ? 'Original र्' : 'Non-अ/आ vowel (' + left.vowel + ') + र्'} merges directly with vowel अ → ${res}!`);
    return { ok: true, w1, w2, result: res, ruleId: 'rutva', steps, alternates, summary: `र् stays intact before अ → ${res}.` };
  }

  // CASE B: Right is ANY OTHER VOWEL (आ, इ, ई, उ, ऊ, ऋ, ए, ऐ, ओ, औ)
  if (right.type === 'vowel') {
    if ((left.vowel === 'अ' || left.vowel === 'आ' || w1 === 'भोः' || w1 === 'भगोः' || w1 === 'अघोः') && !left.isOriginalR) {
      const res = `${left.core} ${w2}`;
      push('8.3.17', 'visarga_lopa', 'भोभगोअघोअपूर्वस्य योऽशि', `${left.core}र् + ${w2}`, `${left.core}य् + ${w2}`, `After ${left.vowel}, रुँ becomes य् before non-अ vowel ${right.vowel}.`);
      push('8.3.19', 'visarga_lopa', 'लोपः शाकल्यस्य (Tripādī!)', `${left.core}य् + ${w2}`, res, `य् drops! Because 8.3.19 is inside Tripādī (8.2.1), Ac-Sandhi CANNOT re-apply → ${res}!`);
      return { ok: true, w1, w2, result: res, ruleId: 'visarga_lopa', steps, alternates, summary: `8.3.17 + 8.3.19 drop Visarga before ${right.vowel} with NO re-sandhi → ${res}.` };
    }
    const res = `${left.core}र${VOWEL_TO_MATRA[right.vowel]}${right.rest}`;
    push('8.2.66', 'rutva', 'रेफ-स्थितिः (र् Retained!)', `${left.core}र् + ${w2}`, res, `${left.isOriginalR ? 'Original र्' : 'Non-अ/आ vowel (' + left.vowel + ') + र्'} joins vowel ${right.vowel} → ${res}!`);
    return { ok: true, w1, w2, result: res, ruleId: 'rutva', steps, alternates, summary: `र् stays intact and absorbs ${right.vowel} → ${res}.` };
  }

  // CASE C: Right is a VOICED CONSONANT (हश्)
  if (right.type === 'cons' && HASH.has(right.cons)) {
    // C1: 6.1.114 हशि च (short अः from स् + हश् → ओ!) — runs BEFORE 8.3.14 रो रि!
    if (left.vowel === 'अ' && !left.isOriginalR && w1 !== 'भोः' && w1 !== 'भगोः' && w1 !== 'अघोः') {
      const oWord = `${left.baseNoVowel}ो`;
      const isCompound = /^(रथः|दा|वनम्|हरः|बलम्|भावः|ज्ञः|योगः|मयः|जः|गतः)$/.test(w2);
      const res = isCompound ? `${oWord}${w2}` : `${oWord} ${w2}`;
      push('6.1.114', 'utva_hash', 'हशि च', `${left.core}र् + ${w2}`, `${left.core} उ + ${w2}`, `Short अ + रुँ before voiced consonant हश् (${right.cons}्) → रुँ becomes उ!`);
      push('6.1.87', 'utva_hash', 'आद्गुणः', `${left.core} उ + ${w2}`, res, `Guṇa merges अ + उ → ओ → ${res}!`);
      return { ok: true, w1, w2, result: res, ruleId: 'utva_hash', steps, alternates, summary: `Utva before हश् (6.1.114 + 6.1.87) → ${res}.` };
    }
    // C2: आः / भोः + हश् → 8.3.17 + 8.3.22 (obligatory drop!)
    if ((left.vowel === 'आ' || w1 === 'भोः' || w1 === 'भगोः' || w1 === 'अघोः') && !left.isOriginalR) {
      const res = `${left.core} ${w2}`;
      push('8.3.17', 'visarga_lopa', 'भोभगोअघोअपूर्वस्य योऽशि', `${left.core}र् + ${w2}`, `${left.core}य् + ${w2}`, `After ${w1}, रुँ becomes य् before voiced ${right.cons}्.`);
      push('8.3.22', 'visarga_lopa', 'हलि सर्वेषाम्', `${left.core}य् + ${w2}`, res, `OBLIGATORY drop of य् before consonant ${right.cons}् → ${res}!`);
      return { ok: true, w1, w2, result: res, ruleId: 'visarga_lopa', steps, alternates, summary: `8.3.17 + 8.3.22 drop Visarga obligatorily → ${res}.` };
    }
    // C3: 8.3.14 रो रि (+ 6.3.111) when right starts with र्!
    if (right.cons === 'र') {
      const longV = SHORT_TO_LONG[left.vowel] || left.vowel;
      const lengthened = left.baseNoVowel + VOWEL_TO_MATRA[longV];
      const isPrefix = left.raw === 'निर्' || left.raw === 'निः' || left.raw === 'दुर्' || left.raw === 'दुः';
      const res = isPrefix ? `${lengthened}${w2}` : `${lengthened} ${w2}`;
      push('8.3.14', 'ro_ri', 'रो रि (रेफलोपः)', `${left.core}र् + ${w2}`, `${left.core} + ${w2}`, `Two र्'s collide → 1st र् drops!`);
      if (longV !== left.vowel) {
        push('6.3.111', 'ro_ri', 'ढ्रलोपे पूर्वस्य दीर्घोऽणः', `${left.core} + ${w2}`, res, `Preceding short ${left.vowel} lengthens to ${longV} → ${res}!`);
      }
      return { ok: true, w1, w2, result: res, ruleId: 'ro_ri', steps, alternates, summary: `8.3.14 रो रि + 6.3.111 drops 1st र् and lengthens vowel → ${res}.` };
    }
    // C4: Regular र् retained (कविर्गच्छति, आयुर्वेदः, निर्गुणः)
    const res = `${left.core}र्${w2}`;
    push('8.2.66', 'rutva', 'रेफ-स्थितिः (र् Retained!)', `${left.core}र् + ${w2}`, res, `र् stays as repha above ${right.cons} before voiced consonant → ${res}!`);
    return { ok: true, w1, w2, result: res, ruleId: 'rutva', steps, alternates, summary: `र् stays as repha → ${res}.` };
  }

  // CASE D: Right is a VOICELESS CONSONANT (खर्)
  if (right.type === 'cons' && KHAR.has(right.cons)) {
    // First 8.3.15 creates Visarga ः
    const visForm = `${left.core}ः`;
    push('8.3.15', 'visarjaniya_birth', 'खरवसानयोर्विसर्जनीयः', `${left.core}र् + ${w2}`, `${visForm} + ${w2}`, `Before voiceless खर् (${right.cons}्), र् becomes Visarga (ः).`);

    // D1: Before क्/ख्/प्/फ् (8.3.37 vs 8.3.41 vs 8.3.40)
    if (KUPU.has(right.cons)) {
      if (IDUD_PREFIXES.has(w1)) {
        const res = `${left.core}ष्${w2}`;
        push('8.3.41', 'kupu_shatva', 'इदुदुपधस्य चाप्रत्ययस्य', `${visForm} + ${w2}`, res, `Non-suffix इः/उः word (${w1}) before ${right.cons}् turns Visarga into ष् → ${res}!`);
        return { ok: true, w1, w2, result: res, ruleId: 'kupu_shatva', steps, alternates, summary: `8.3.41 turns ${w1} before ${right.cons} into ष् → ${res}.` };
      }
      if (NAMAS_PURAS.has(w1) && /^क/.test(w2)) {
        const res = `${left.core}स्${w2}`;
        push('8.3.40', 'kupu_shatva', 'नमस्पुरसोर्गत्योः', `${visForm} + ${w2}`, res, `Special 8.3.40: ${w1} + ${w2} turns Visarga into स् → ${res}!`);
        return { ok: true, w1, w2, result: res, ruleId: 'kupu_shatva', steps, alternates, summary: `8.3.40 turns ${w1} + ${w2} → ${res}.` };
      }
      const res = `${visForm} ${w2}`;
      push('8.3.37', 'kupu_shatva', 'कुप्वोः ≍क≍पौ च', `${visForm} + ${w2}`, res, `Before क्/ख्/प्/फ्, regular Visarga stays unchanged (or Jihvāmūlīya/Upadhmānīya) → ${res}.`);
      return { ok: true, w1, w2, result: res, ruleId: 'kupu_shatva', steps, alternates, summary: `8.3.37 keeps Visarga before ${right.cons} → ${res}.` };
    }

    // D2: Before श्/ष्/स् (8.3.36 वा शरि — optional!)
    if (SHAR.has(right.cons)) {
      const keepVis = /^(निः|दुः)/.test(w1) ? `${visForm}${w2}` : `${visForm} ${w2}`;
      const assim = `${left.core}${right.cons}्${w2}`;
      if (preferOptional) {
        push('8.3.34', 'va_shari', 'विसर्जनीयस्य सः (+ 8.3.36 वा शरि)', `${visForm} + ${w2}`, `${left.core}स् + ${w2}`, `When optional 8.3.36 retention is skipped, 8.3.34 turns ः → स्.`);
        if (right.cons === 'श') push('8.4.40', 'va_shari', 'स्तोः श्चुना श्चुः', `${left.core}स् + ${w2}`, assim, `स् assimilates to श् before श् → ${assim}!`);
        else if (right.cons === 'ष') push('8.4.41', 'va_shari', 'ष्टुना ष्टुः', `${left.core}स् + ${w2}`, assim, `स् assimilates to ष् before ष् → ${assim}!`);
        alternates.push({ form: keepVis, code: '8.3.36', note: 'Optional form keeping Visarga (वा शरि)' });
        return { ok: true, w1, w2, result: assim, ruleId: 'va_shari', steps, alternates, summary: `Before ${right.cons}, sibilant assimilation gives ${assim} (or ${keepVis} via 8.3.36).` };
      } else {
        push('8.3.36', 'va_shari', 'वा शरि', `${visForm} + ${w2}`, keepVis, `8.3.36 optionally retains Visarga before ${right.cons} → ${keepVis}.`);
        alternates.push({ form: assim, code: '8.3.34', note: 'Assimilated sibilant form' });
        return { ok: true, w1, w2, result: keepVis, ruleId: 'va_shari', steps, alternates, summary: `8.3.36 retains Visarga → ${keepVis} (or ${assim}).` };
      }
    }

    // D3: Before च्/छ्, ट्/ठ्, त्/थ् (8.3.34 + 8.4.40/41!)
    push('8.3.34', 'visarga_satva', 'विसर्जनीयस्य सः', `${visForm} + ${w2}`, `${left.core}स् + ${w2}`, `Before ${right.cons}्, Visarga obligatorily becomes स्!`);
    if (right.cons === 'च' || right.cons === 'छ') {
      const res = `${left.core}श्${w2}`;
      push('8.4.40', 'visarga_satva', 'स्तोः श्चुना श्चुः', `${left.core}स् + ${w2}`, res, `Tripādī cascade: स् before palatal ${right.cons}् becomes श् → ${res}!`);
      return { ok: true, w1, w2, result: res, ruleId: 'visarga_satva', steps, alternates, summary: `8.3.15 → 8.3.34 (ः→स्) → 8.4.40 (स्→श्) → ${res}.` };
    }
    if (right.cons === 'ट' || right.cons === 'ठ') {
      const res = `${left.core}ष्${w2}`;
      push('8.4.41', 'visarga_satva', 'ष्टुना ष्टुः', `${left.core}स् + ${w2}`, res, `Tripādī cascade: स् before retroflex ${right.cons}् becomes ष् → ${res}!`);
      return { ok: true, w1, w2, result: res, ruleId: 'visarga_satva', steps, alternates, summary: `8.3.15 → 8.3.34 (ः→स्) → 8.4.41 (स्→ष्) → ${res}.` };
    }
    const res = `${left.core}स्${w2}`;
    return { ok: true, w1, w2, result: res, ruleId: 'visarga_satva', steps, alternates, summary: `8.3.15 → 8.3.34 (ः→स् before ${right.cons}) → ${res}.` };
  }

  return { ok: false, error: `Unhandled boundary between ${w1} and ${w2}.` };
}

// ---------------------------------------------------------------------------
// 3. VISARGA ANUVṚTTI DRILLS & ADAPTIVE QUIZ GENERATOR
// ---------------------------------------------------------------------------
export const VISARGA_ANUVRITTI_DRILLS = [
  {
    id: 'vanuv_61114',
    sutraCode: '6.1.114',
    sutraText: 'हशि च',
    prompt: '`हशि च (6.1.114)` has only TWO words! What exact Anuvṛtti flows down from `6.1.113` & `6.1.111` to turn `मनः + रथः` into `मनोरथः`?',
    options: [
      { text: 'अतः अप्लुतात् (5th, 6.1.113) + रोः (6th, 6.1.113) + उत् (1st, 6.1.111) → short अ + रुँ becomes उ (→ ओ)!', ok: true },
      { text: 'विसर्जनीयस्य सः (8.3.34) → becomes स् before हश्!', ok: false },
      { text: 'रो रि (8.3.14) → drops र् and lengthens vowel!', ok: false },
      { text: 'सुलोपः (6.1.132) → drops Visarga on all nouns!', ok: false },
    ],
    exp: '`अतः रोः उत्` flows directly from `6.1.113` into `6.1.114 हशि च`, turning `अरुँ → अ + उ → ओ` before `हश्` (Cols 3–5 + ह्/य्/व्/र्/ल्: `मनोरथः`, `शिवो वन्द्यः`)!',
  },
  {
    id: 'vanuv_8319',
    sutraCode: '8.3.17 / 8.3.19',
    sutraText: 'भोभगोअघोअपूर्वस्य योऽशि + लोपः शाकल्यस्य',
    prompt: 'Why does `अतः + एव` become `अत एव` and NEVER merge into `अतैव` via `6.1.88 वृद्धिरेचि`?',
    options: [
      { text: 'Because `8.3.17/19` sit inside the Tripādī (8.2.1 पूर्वत्रासिद्धम्) — invisible to 6.1.88!', ok: true },
      { text: 'Because `अतः` is a dual Pragṛhya word (1.1.11)', ok: false },
      { text: 'Because `एव` blocks all sandhi in Sanskrit', ok: false },
      { text: 'Because `8.3.19` converts `अ + ए` into `अ`', ok: false },
    ],
    exp: 'Textbook proof of `पूर्वत्रासिद्धम् (8.2.1)`! Once `8.3.19` drops `य्` to leave `अत एव`, earlier `6.1.88 वृद्धिरेचि` CANNOT see the deletion, so the gap stays open!',
  },
  {
    id: 'vanuv_8334',
    sutraCode: '8.3.34 → 8.4.40',
    sutraText: 'विसर्जनीयस्य सः + स्तोः श्चुना श्चुः',
    prompt: 'Trace `रामः + च → रामश्च` in exact Aṣṭādhyāyī Tripādī order!',
    options: [
      { text: '8.2.66 (स्→रुँ) → 8.3.15 (र्→ः) → 8.3.34 (ः→स्) → 8.4.40 (स्→श् before च्) = रामश्च!', ok: true },
      { text: '8.4.40 directly turns Visarga into श् without 8.3.34', ok: false },
      { text: '6.1.114 turns रामः into रामो before च्', ok: false },
      { text: '8.3.36 वा शरि makes रामश्च optional', ok: false },
    ],
    exp: 'Visarga NEVER skips `8.3.34`! It becomes `स्` at `8.3.34`, and THEN `8.4.40 स्तोः श्चुना श्चुः` palatalizes `स् → श्` (`रामश्च`)!',
  },
  {
    id: 'vanuv_8314',
    sutraCode: '8.3.14 + 6.3.111',
    sutraText: 'रो रि (+ ढ्रलोपे पूर्वस्य दीर्घोऽणः)',
    prompt: 'Why does `निर् + रोगः` become `नीरोगः` (long ई) and `पुनः + रमते` become `पुना रमते` (long आ)?',
    options: [
      { text: '8.3.14 रो रि deletes the 1st र् before र्, and 6.3.111 lengthens the preceding short अ/इ/उ!', ok: true },
      { text: '6.1.101 Savarṇa Dīrgha merges two vowels', ok: false },
      { text: '8.3.41 turns र् into ष् and drops it', ok: false },
      { text: '6.1.113 turns र् into उ', ok: false },
    ],
    exp: '`रो रि (8.3.14)` inherits `लोपः` from `8.3.13`, deleting the colliding `र्`, and `ढ्रलोपे पूर्वस्य दीर्घोऽणः (6.3.111)` lengthens the preceding short `अ/इ/उ`!',
  },
];

const VISARGA_SENTENCES = [
  { ruleId: 'utva_a', w1: 'कः', w2: 'अपि', joined: 'कोऽपि', sentence: 'अत्र [कोऽपि] नास्ति ।', en: 'There is no one here.' },
  { ruleId: 'utva_hash', w1: 'मनः', w2: 'रथः', joined: 'मनोरथः', sentence: 'तस्य [मनोरथः] सफलः अभवत् ।', en: 'His heart\'s desire succeeded.' },
  { ruleId: 'sah_lopa', w1: 'सः', w2: 'गच्छति', joined: 'स गच्छति', sentence: '[स गच्छति] विद्यालयं प्रतिदिनम् ।', en: 'He goes to school every day.' },
  { ruleId: 'rutva', w1: 'पुनः', w2: 'अपि', joined: 'पुनरपि', sentence: '[पुनरपि] जननं [पुनरपि] मरणम् ।', en: 'Again birth, again death.' },
  { ruleId: 'ro_ri', w1: 'निर्', w2: 'रोगः', joined: 'नीरोगः', sentence: 'योगी सदा [नीरोगः] भवति ।', en: 'A yogī is always free from disease.' },
  { ruleId: 'visarga_lopa', w1: 'अतः', w2: 'एव', joined: 'अत एव', sentence: '[अत एव] धर्मं चर ।', en: 'Therefore indeed, practice dharma.' },
  { ruleId: 'visarga_satva', w1: 'नमः', w2: 'ते', joined: 'नमस्ते', sentence: 'हे गुरो [नमस्ते] सदा ।', en: 'O Guru, salutations to you always.' },
  { ruleId: 'visarga_satva', w1: 'रामः', w2: 'च', joined: 'रामश्च', sentence: '[रामश्च] लक्ष्मणश्च वनं गतौ ।', en: 'Rāma and Lakṣmaṇa went to the forest.' },
  { ruleId: 'kupu_shatva', w1: 'निः', w2: 'कामः', joined: 'निष्कामः', sentence: '[निष्कामः] कर्मयोगी मुक्तः भवति ।', en: 'A desireless karmayogī becomes liberated.' },
];

function shuffle(arr) {
  const a = arr.slice();
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

export function generateVisargaQuizQuestion({ ruleScope = 'all', qMode = 'mixed', recentKeys = [] } = {}) {
  const allowed = Array.isArray(ruleScope)
    ? new Set(ruleScope)
    : (ruleScope === 'all' ? new Set(VISARGA_RULES.map(r => r.id)) : new Set([ruleScope]));

  let mode = qMode;
  if (mode === 'mixed') {
    const ms = ['combine', 'split', 'identify', 'sentence', 'anuvritti'];
    mode = ms[Math.floor(Math.random() * ms.length)];
  }

  if (mode === 'anuvritti') {
    const fresh = VISARGA_ANUVRITTI_DRILLS.filter(d => !recentKeys.includes(d.id));
    const pick = (fresh.length ? fresh : VISARGA_ANUVRITTI_DRILLS)[Math.floor(Math.random() * (fresh.length ? fresh.length : VISARGA_ANUVRITTI_DRILLS.length))];
    const rule = VISARGA_RULES.find(r => pick.sutraCode.includes(r.code)) || VISARGA_RULES[0];
    return {
      key: pick.id,
      mode: 'anuvritti',
      ruleId: rule.id,
      rule,
      sutra: `${pick.sutraCode} ${pick.sutraText}`,
      promptTitle: `📖 Visarga Anuvṛtti & Tripādī Reading (${pick.sutraCode})`,
      sutraHeading: `${pick.sutraCode} — ${pick.sutraText}`,
      promptBody: pick.prompt,
      w1: rule.examples[0].w1, w2: rule.examples[0].w2, joined: rule.examples[0].res,
      formula: rule.formula,
      explanation: pick.exp,
      correctAnswer: pick.options.find(o => o.ok).text,
      options: shuffle(pick.options.map(o => ({ text: o.text, isCorrect: o.ok, whyWrong: pick.exp }))),
    };
  }

  if (mode === 'sentence') {
    const pool = VISARGA_SENTENCES.filter(s => allowed.has(s.ruleId));
    if (pool.length) {
      const fresh = pool.filter(s => !recentKeys.includes(`vs_${s.joined}`));
      const pick = (fresh.length ? fresh : pool)[Math.floor(Math.random() * (fresh.length ? fresh.length : pool.length))];
      const rule = getVisargaRuleById(pick.ruleId);
      const ans = `${pick.w1} + ${pick.w2}`;
      const wrongs = shuffle(VISARGA_SENTENCES.filter(x => x.joined !== pick.joined)).slice(0, 3).map(x => ({
        text: `${x.w1} + ${pick.w2}`,
        isCorrect: false,
        whyWrong: `Check Visarga boundary: ${ans} = ${pick.joined} (${rule.code}).`,
      }));
      return {
        key: `vs_${pick.joined}`,
        mode: 'sentence',
        subTask: 'split',
        ruleId: rule.id,
        rule,
        sutra: `${rule.code} ${rule.sutra}`,
        promptTitle: 'Split the highlighted Visarga-Sandhi word in this sentence:',
        sentence: pick.sentence,
        sentenceEn: pick.en,
        w1: pick.w1, w2: pick.w2, joined: pick.joined,
        formula: rule.formula,
        explanation: `${pick.w1} + ${pick.w2} = ${pick.joined} via ${rule.code} (${rule.sutra}).`,
        correctAnswer: ans,
        acceptedAnswers: [ans],
        options: shuffle([{ text: ans, isCorrect: true }, ...wrongs]),
      };
    }
    mode = 'combine';
  }

  const pool = [];
  for (const r of VISARGA_RULES) {
    if (!allowed.has(r.id)) continue;
    for (const ex of r.examples) pool.push({ rule: r, ex, key: `v_${mode}_${r.id}_${ex.w1}_${ex.w2}` });
  }
  const fresh = pool.filter(p => !recentKeys.includes(p.key));
  const { rule, ex, key } = (fresh.length ? fresh : pool)[Math.floor(Math.random() * (fresh.length ? fresh.length : pool.length))];

  if (mode === 'combine') {
    const core = ex.w1.replace(/[ःर्स्]+$/, '');
    const cands = new Set([
      `${ex.w1} ${ex.w2}`,
      `${core}ो ${ex.w2}`,
      `${core}र्${ex.w2}`,
      `${core}स्${ex.w2}`,
      `${core} ${ex.w2}`,
      `${core}श्${ex.w2}`,
    ]);
    cands.delete(ex.res);
    if (ex.alt) cands.delete(ex.alt);
    const distractors = [...cands].slice(0, 3).map(t => ({
      text: t,
      isCorrect: false,
      whyWrong: `${rule.code} (${rule.sutra}): ${rule.formula}`,
    }));
    return {
      key,
      mode: 'combine',
      ruleId: rule.id,
      rule,
      sutra: `${rule.code} ${rule.sutra}`,
      promptTitle: `Combine using Pāṇinian Visarga-Sandhi (${ex.en}):`,
      w1: ex.w1, w2: ex.w2, joined: ex.res,
      formula: rule.formula,
      explanation: `${ex.w1} + ${ex.w2} = ${ex.res}${ex.alt ? ` (or ${ex.alt})` : ''} by ${rule.code} (${rule.sutra}).`,
      correctAnswer: ex.res,
      acceptedAnswers: ex.alt ? [ex.res, ex.alt] : [ex.res],
      options: shuffle([{ text: ex.res, isCorrect: true }, ...distractors]),
    };
  }

  if (mode === 'split') {
    const ans = `${ex.w1} + ${ex.w2}`;
    const core = ex.w1.replace(/[ःर्स्]+$/, '');
    const wrongs = [
      `${core} + ${ex.w2}`,
      `${core}म् + ${ex.w2}`,
      `${core}त् + ${ex.w2}`,
    ].filter(x => x !== ans).slice(0, 3).map(t => ({
      text: t,
      isCorrect: false,
      whyWrong: `Original split is ${ans} (${rule.code} ${rule.sutra}).`,
    }));
    return {
      key,
      mode: 'split',
      ruleId: rule.id,
      rule,
      sutra: `${rule.code} ${rule.sutra}`,
      promptTitle: `Split this Visarga-Sandhi form (${ex.en}):`,
      w1: ex.w1, w2: ex.w2, joined: ex.res,
      formula: rule.formula,
      explanation: `${ex.res} splits into ${ex.w1} + ${ex.w2} (${rule.code}).`,
      correctAnswer: ans,
      acceptedAnswers: [ans],
      options: shuffle([{ text: ans, isCorrect: true }, ...wrongs]),
    };
  }

  // identify
  const correctLbl = `${rule.code} ${rule.sutra} (${rule.nameSa})`;
  const wrongs = shuffle(VISARGA_RULES.filter(r => r.id !== rule.id)).slice(0, 3).map(r => ({
    text: `${r.code} ${r.sutra} (${r.nameSa})`,
    isCorrect: false,
    whyWrong: `${r.code} is for: ${r.condition}`,
  }));
  return {
    key,
    mode: 'identify',
    ruleId: rule.id,
    rule,
    sutra: `${rule.code} ${rule.sutra}`,
    promptTitle: 'Identify the Visarga-Sandhi Sūtra governing this change:',
    w1: ex.w1, w2: ex.w2, joined: ex.res,
    formula: rule.formula,
    explanation: `${ex.w1} + ${ex.w2} = ${ex.res} is governed by ${rule.code} (${rule.sutra}).`,
    correctAnswer: correctLbl,
    options: shuffle([{ text: correctLbl, isCorrect: true }, ...wrongs]),
  };
}

/**
 * Vākya-Decomposer v2 — Multi-Kriyā, Kṛdanta Subgraphs & Semantic-to-Sentence Recompiler
 * ======================================================================================
 * Supports:
 *   1. Multiple Kriyās in one sentence:
 *      - Primary Kriyā (Tiṅanta OR Independent Kṛdanta: क्तवतुँ, क्त, तव्यत्, अनीयर्, ल्युट्)
 *      - Sub-Kriyā Avyaya Kṛdantas (क्त्वा, ल्यप् = पूर्वकाल; तुमुँन् = प्रयोजन) sharing कर्ता
 *      - Viśeṣaṇa Kṛdantas (शतृँ, शानच्, क्त, तृच्, ण्वुल्) with ★ समानाधिकरण pointer to host Entity
 *   2. Multiple Abhihita pointers across Tiṅanta + Kṛdanta nodes
 *   3. Full Pāṇinian Semantic-to-Sentence Recompiler (recompileGraphToVakya) with exact
 *      Aṣṭādhyāyī sūtra traceability (2.3.2, 2.3.13, 2.3.18, 2.3.28, 2.3.36, 2.3.46,
 *      2.3.50, 2.3.65, 2.3.66, 2.3.69, 2.3.71, 3.3.10, 3.4.21, 7.1.37, समानाधिकरणम्)!
 */

import {
  PaniniEngine,
  SANADI_GLOSS,
  SANADI_ATOMS,
  slp1ToDeva,
  devaToSlp1,
  isDevanagari,
  romanToSlp1Candidates,
} from '../panini/engine.js?v=20261230a';

export const VIB_SHORT = ['प्रथमा', 'द्वितीया', 'तृतीया', 'चतुर्थी', 'पञ्चमी', 'षष्ठी', 'सप्तमी', 'सम्बोधनम्'];
export const VAC_SHORT = ['एक.', 'द्वि.', 'बहु.'];
export const PUR_SHORT = ['प्रथमपुरुषः', 'मध्यमपुरुषः', 'उत्तमपुरुषः'];

export const RELATIONS = [
  { key: 'karta',           sa: 'कर्ता',           en: 'Agent (Doer)',                 color: '#8C4A22', bg: '#F7ECE3', karaka: true },
  { key: 'karma',           sa: 'कर्म',            en: 'Object (Goal)',                color: '#1D4ED8', bg: '#EFF6FF', karaka: true },
  { key: 'karana',          sa: 'करणम्',           en: 'Instrument (Means)',           color: '#0F766E', bg: '#F0FDFA', karaka: true },
  { key: 'sampradana',      sa: 'सम्प्रदानम्',     en: 'Recipient (Beneficiary)',      color: '#6D28D9', bg: '#F5F3FF', karaka: true },
  { key: 'apadana',         sa: 'अपादानम्',        en: 'Source / Separation',          color: '#B91C1C', bg: '#FEF2F2', karaka: true },
  { key: 'adhikarana',      sa: 'अधिकरणम्',        en: 'Locus (Place / Time)',         color: '#166534', bg: '#ECFDF5', karaka: true },
  { key: 'purvakala',       sa: 'पूर्वकाल-क्रिया', en: 'Prior Sub-Action (क्त्वा/ल्यप्)', color: '#7E22CE', bg: '#FAF5FF', karaka: false, kriyaLink: true },
  { key: 'prayojana',       sa: 'प्रयोजन-क्रिया',  en: 'Purpose Sub-Action (तुमुँन्)', color: '#0369A1', bg: '#F0F9FF', karaka: false, kriyaLink: true },
  { key: 'bhavalakshana',   sa: 'भावलक्षण-सप्तमी', en: 'Locative Absolute (सति-सप्तमी २.३.३७)', color: '#0F766E', bg: '#F0FDFA', karaka: false, kriyaLink: true },
  { key: 'samanadhikarana', sa: 'समानाधिकरणम्',   en: 'Kṛdanta Abhihita Qualifier',   color: '#047857', bg: '#ECFDF5', karaka: false },
  { key: 'sambandha',       sa: 'सम्बन्धः',        en: 'Genitive / Possessor',         color: '#9A3412', bg: '#FFF7ED', karaka: false },
  { key: 'visheshana',      sa: 'विशेषणम्',        en: 'Adjective / Modifier',         color: '#4338CA', bg: '#EEF2FF', karaka: false },
  { key: 'kriyavisheshana', sa: 'क्रियाविशेषणम्',  en: 'Adverb / Manner',              color: '#B45309', bg: '#FFFBEB', karaka: false },
  { key: 'hetu',            sa: 'हेतुः',           en: 'Cause / Reason',               color: '#7C2D12', bg: '#FEF3C7', karaka: false },
  { key: 'sambodhana',      sa: 'सम्बोधनम्',       en: 'Vocative (Addressee)',         color: '#BE185D', bg: '#FDF2F8', karaka: false },
  { key: 'upapada',         sa: 'उपपद-विभक्तिः',   en: 'Upapada-Governed (सह/विना/नमः/अलम्/परितः)', color: '#0E7490', bg: '#ECFEFF', karaka: false },
  { key: 'avyaya',          sa: 'अव्ययम् / निपातः',en: 'Particle / Indeclinable',      color: '#4B5563', bg: '#F3F4F6', karaka: false },
];

export const MANIFEST_MODES = [
  { key: 'tin_kartari',  sa: 'तिङन्त (कर्तरि)',    abhi: 'karta', kind: 'tinanta', prayoga: 'Kartari', desc: 'Active verb — कर्ता अभिहितः ★' },
  { key: 'tin_karmani',  sa: 'तिङन्त (कर्मणि)',    abhi: 'karma', kind: 'tinanta', prayoga: 'Karmani', desc: 'Passive verb (यक्) — कर्म अभिहितम् ★' },
  { key: 'tin_bhave',    sa: 'तिङन्त (भावे)',      abhi: 'bhava', kind: 'tinanta', prayoga: 'Bhave',   desc: 'Impersonal verb (यक्) — भावः अभिहितः ★' },
  { key: 'krt_ktavatu',    sa: 'कृदन्त क्तवतुँ',            abhi: 'karta', kind: 'krdanta_kriya', pratyayaId: 'ktavatu', desc: 'Past active participle — कर्ता अभिहितः ★ (२.३.६९ द्वितीया)' },
  { key: 'krt_kta',        sa: 'कृदन्त क्त (कर्मणि)',        abhi: 'karma', kind: 'krdanta_kriya', pratyayaId: 'kta',     desc: 'Past passive participle — कर्म अभिहितम् ★ (कर्ता तृतीया)' },
  { key: 'krt_kta_kartr',  sa: 'कृदन्त क्त (कर्तरि ३.४.७२)', abhi: 'karta', kind: 'krdanta_kriya', pratyayaId: 'kta',     desc: 'Gatyarthaka/Akarmaka क्त (३.४.७२) — कर्ता अभिहितः ★ (कर्म द्वितीया)' },
  { key: 'krt_tavyat',     sa: 'कृत्य तव्यत्',               abhi: 'karma', kind: 'krdanta_kriya', pratyayaId: 'tavyat',  desc: 'Gerundive ("should be") — कर्म ★ (कर्ता तृतीया/षष्ठी २.३.७१)' },
  { key: 'krt_aniyar',     sa: 'कृत्य अनीयर्',               abhi: 'karma', kind: 'krdanta_kriya', pratyayaId: 'aniyar',  desc: 'Gerundive ("worthy of") — कर्म ★ (कर्ता तृतीया/षष्ठी २.३.७१)' },
  { key: 'krt_lyut',       sa: 'भाव-कृदन्त ल्युट्',          abhi: 'bhava', kind: 'krdanta_kriya', pratyayaId: 'lyut',    desc: 'Action noun — भावः ★ (षष्ठी २.३.६५ / तृतीया+षष्ठी २.३.६६!)' },
  { key: 'sub_ktva',       sa: 'उप-क्रिया क्त्वा',           abhi: 'bhava', kind: 'sub_kriya',     pratyayaId: 'ktva',    desc: 'Prior action ("having done") — अव्यय (३.४.२१)' },
  { key: 'sub_lyap',       sa: 'उप-क्रिया ल्यप्',            abhi: 'bhava', kind: 'sub_kriya',     pratyayaId: 'lyap',    desc: 'Prefixed prior action ("having offered") — अव्यय (७.१.३७)' },
  { key: 'sub_tumun',      sa: 'उप-क्रिया तुमुँन्',          abhi: 'bhava', kind: 'sub_kriya',     pratyayaId: 'tumun',   desc: 'Infinitive purpose ("to read") — अव्यय (३.३.१०)' },
  { key: 'sati_kta_kartr', sa: 'सति-सप्तमी क्त (कर्तरि)',    abhi: 'karta', kind: 'sati_saptami',  pratyayaId: 'kta',     desc: 'Locative Absolute (२.३.३७ + ३.४.७२) — गत्यर्थक/अकर्मक क्त + कर्ता in सप्तमी' },
  { key: 'sati_kta_karma', sa: 'सति-सप्तमी क्त (कर्मणि)',    abhi: 'karma', kind: 'sati_saptami',  pratyayaId: 'kta',     desc: 'Locative Absolute (२.३.३७) — क्त + कर्म in सप्तमी (कर्ता तृतीया)' },
  { key: 'sati_shatr',     sa: 'सति-सप्तमी शतृँ (कर्तरि)',   abhi: 'karta', kind: 'sati_saptami',  pratyayaId: 'shatr',   desc: 'Locative Absolute (२.३.३७) — शतृँ participle (सति, गच्छति…) + कर्ता in सप्तमी' },
  { key: 'sati_shanach',   sa: 'सति-सप्तमी शानच् (कर्तरि)',  abhi: 'karta', kind: 'sati_saptami',  pratyayaId: 'shanach', desc: 'Locative Absolute (२.३.३७) — शानच् participle (वर्तमाने…) + कर्ता in सप्तमी' },
  { key: 'vish_shatr',   sa: 'विशेषण शतृँ',         abhi: 'karta', kind: 'visheshana_krdanta', pratyayaId: 'shatr',   desc: 'Present participle qualifier — समानाधिकरणम् (२.३.६९ द्वितीया)' },
  { key: 'vish_shanach', sa: 'विशेषण शानच्',        abhi: 'karta', kind: 'visheshana_krdanta', pratyayaId: 'shanach', desc: 'Middle/passive participle qualifier — समानाधिकरणम् (२.३.६९)' },
  { key: 'vish_trch',    sa: 'विशेषण तृच्',         abhi: 'karta', kind: 'visheshana_krdanta', pratyayaId: 'trch',    desc: 'Agent Kṛdanta qualifier ("remover of") — समानाधिकरणम् (२.३.६५ षष्ठी!)' },
  { key: 'vish_nvul',    sa: 'विशेषण ण्वुल्',        abhi: 'karta', kind: 'visheshana_krdanta', pratyayaId: 'nvul',    desc: 'Agent Kṛdanta qualifier ("maker of") — समानाधिकरणम् (२.३.६५ षष्ठी!)' },
];

export function getRelationMeta(key) {
  const found = RELATIONS.find(r => r.key === key);
  if (found) return found;
  if (typeof key === 'string' && key.startsWith('ext:')) {
    const slug = key.slice(4) || 'custom';
    return { key, sa: slug, en: `Custom (${slug})`, color: '#475569', bg: '#F1F5F9', karaka: false, custom: true };
  }
  return RELATIONS[0];
}

export function getManifestMeta(key) {
  return MANIFEST_MODES.find(m => m.key === key) || MANIFEST_MODES[0];
}

// ============================================================================
// 1. CURATED v2 MULTI-KRIYA & KRDANTA SHOWCASE SENTENCES
// ============================================================================
export const SAMPLE_VAKYAS = [
  {
    id: 'ramayana_3kriya',
    title: 'त्रिक्रिया मुक्तक्रमः — रामः वनं गत्वा रावणं हत्वा सीताम् आनयति',
    text: 'रामः वनं गत्वा रावणं हत्वा सीताम् आनयति ।',
    gloss: '3-Kriyā Free-Word-Order showcase — click Shuffle Words repeatedly! PaniniGraph v7.0 resolves all 3 Karmas with 0% order-invariance drop!',
    tag: '3-Kriyā v7 ★',
  },
  {
    id: 'ramaraksha_shloka',
    title: 'सन्धि-श्लोकः — आपदां अपहर्तारं दातारं सर्वसम्पदाम् लोकाभिरामं श्रीरामं भूयो भूयो नमाम्यहम्',
    text: 'आपदां अपहर्तारं दातारं सर्वसम्पदाम् लोकाभिरामं श्रीरामं भूयो भूयो नमाम्यहम् ।',
    gloss: 'Full Rāma-Rakṣā śloka with live Padaccheda (भूयो→भूयः, नमाम्यहम्→नमामि+अहम्), 2.4.26 compound tail (सर्वसम्पदाम्) & dual 2.3.65 तृच् Kṛdantas!',
    tag: 'श्लोकः + सन्धि ★',
  },
  {
    id: 'sati_saptami',
    title: 'सति-सप्तमी + लिट् — चित्रकूटं गते रामे राजा दशरथः स्वर्गं जगाम',
    text: 'चित्रकूटं गते रामे राजा दशरथः स्वर्गं जगाम ।',
    gloss: 'When Rāma had gone to Chitrakūṭa (सति-सप्तमी २.३.३७ + गत्यर्थक क्त ३.४.७२), King Daśaratha went (लिट्) to heaven!',
    tag: 'सति-सप्तमी + लिट्',
  },
  {
    id: 'apahartaram',
    title: 'अभिहित-विशेषण — आपदाम् अपहर्तारं श्रीरामं नम',
    text: 'आपदाम् अपहर्तारं श्रीरामं नम ।',
    gloss: 'अपहर्तारम् (अप+हृ+तृच्) is a 2nd Kriyā linked ONLY via shared Entity श्रीराम (★ कर्ता) — NOT directly to नम! Takes आपदाम् in षष्ठी via २.३.६५!',
    tag: 'तृच् + Shared श्रीराम',
  },
  {
    id: 'ktva_multi',
    title: 'बहुक्रिया — क्त्वा + तिङन्त (Shared कर्ता + 2 कर्मs!)',
    text: 'बालकः भोजनं कृत्वा पाठं पठति ।',
    gloss: 'Having eaten food, the boy reads the lesson — 2 actions sharing बालकः as कर्ता!',
    tag: 'क्त्वा + तिङन्त',
  },
  {
    id: 'tumun_multi',
    title: 'प्रयोजन-उपक्रिया — तुमुँन् + तिङन्त',
    text: 'रामः पुस्तकं पठितुं विद्यालयं गच्छति ।',
    gloss: 'Rāma goes to school in order to read a book — try promoting पठ् to Primary Kriyā!',
    tag: 'तुमुँन् + तिङन्त',
  },
  {
    id: 'shatr_vish',
    title: 'विशेषण-कृदन्त — शतृँ (समानाधिकरणम् + Multiple अभिहित!)',
    text: 'पाठं पठन् बालकः ग्रामं गच्छति ।',
    gloss: 'The boy, reading the lesson, goes to the village — पठन् qualifies बालकः (★ समानाधिकरण) while taking पाठम् as its own कर्म!',
    tag: 'शतृँ विशेषण ★',
  },
  {
    id: 'kta_primary',
    title: 'कृदन्त मुख्य-क्रिया — क्त (Experiment with 6 Manifestations!)',
    text: 'रामेण ग्रन्थः पठितः ।',
    gloss: 'The book was read by Rāma — switch Primary Kriyā between कर्तरि, कर्मणि, क्तवतुँ, तव्यत्, ल्युट् (2.3.66)!',
    tag: 'क्त मुख्य-क्रिया',
  },
  {
    id: 'shatkarka',
    title: 'षट्कारक-वाक्यम् (All 6 Kārakas — Try Recompiling!)',
    text: 'राजा ग्रामे हस्तेन कोशात् ब्राह्मणाय धनं ददाति ।',
    gloss: 'King gives wealth with hand from treasury to brāhmaṇa in village — flip कर्तरि ↔ कर्मणि ↔ तव्यत् ↔ ल्युट्!',
    tag: '6 Kārakas',
  },
  {
    id: 'lyap_chain',
    title: 'ल्यप्-शृङ्खला (Course Slide: प्रदाय + आगम्य + उपविशति)',
    text: 'बालिका धनं प्रदाय आगम्य पठति ।',
    gloss: 'Having offered wealth and having come, the girl reads — multi sub-kriyā chain!',
    tag: 'ल्यप् Chain',
  },
  {
    id: 'ambig_dual',
    title: 'विभक्ति-सन्देहः (3-Way Ambiguous रामाभ्याम्)',
    text: 'गुरुः रामाभ्यां पुस्तकं ददाति ।',
    gloss: 'रामाभ्याम् = 3/2, 4/2, or 5/2 — override morphology or semantic edge and recompile!',
    tag: 'Ambiguity Lab',
  },
];

// ============================================================================
// 2. PRONOUNS (Full Decline Support for Both Parsing AND Recompilation!)
// ============================================================================
const PRONOUN_TABLES = {
  'अस्मद्': {
    m: [
      ['अहम्', 'आवाम्', 'वयम्'],
      ['माम्', 'आवाम्', 'अस्मान्'],
      ['मया', 'आवाभ्याम्', 'अस्माभिः'],
      ['मह्यम्', 'आवाभ्याम्', 'अस्मभ्यम्'],
      ['मत्', 'आवाभ्याम्', 'अस्मत्'],
      ['मम', 'आवयोः', 'अस्माकम्'],
      ['मयि', 'आवयोः', 'अस्मासु'],
      ['अहम्', 'आवाम्', 'वयम्'],
    ],
  },
  'युष्मद्': {
    m: [
      ['त्वम्', 'युवाम्', 'यूयम्'],
      ['त्वाम्', 'युवाम्', 'युष्मान्'],
      ['त्वया', 'युवाभ्याम्', 'युष्माभिः'],
      ['तुभ्यम्', 'युवाभ्याम्', 'युष्मभ्यम्'],
      ['त्वत्', 'युवाभ्याम्', 'युष्मत्'],
      ['तव', 'युवयोः', 'युष्माकम्'],
      ['त्वयि', 'युवयोः', 'युष्मासु'],
      ['त्वम्', 'युवाम्', 'यूयम्'],
    ],
  },
  'तद्': {
    m: [
      ['सः', 'तौ', 'ते'], ['तम्', 'तौ', 'तान्'], ['तेन', 'ताभ्याम्', 'तैः'],
      ['तस्मै', 'ताभ्याम्', 'तेभ्यः'], ['तस्मात्', 'ताभ्याम्', 'तेभ्यः'],
      ['तस्य', 'तयोः', 'तेषाम्'], ['तस्मिन्', 'तयोः', 'तेषु'], ['सः', 'तौ', 'ते'],
    ],
    f: [
      ['सा', 'ते', 'ताः'], ['ताम्', 'ते', 'ताः'], ['तया', 'ताभ्याम्', 'ताभिः'],
      ['तस्यै', 'ताभ्याम्', 'ताभ्यः'], ['तस्याः', 'ताभ्याम्', 'ताभ्यः'],
      ['तस्याः', 'तयोः', 'तासाम्'], ['तस्याम्', 'तयोः', 'तासु'], ['सा', 'ते', 'ताः'],
    ],
    n: [
      ['तत्', 'ते', 'तानि'], ['तत्', 'ते', 'तानि'], ['तेन', 'ताभ्याम्', 'तैः'],
      ['तस्मै', 'ताभ्याम्', 'तेभ्यः'], ['तस्मात्', 'ताभ्याम्', 'तेभ्यः'],
      ['तस्य', 'तयोः', 'तेषाम्'], ['तस्मिन्', 'तयोः', 'तेषु'], ['तत्', 'ते', 'तानि'],
    ],
  },
  'किम्': {
    m: [
      ['कः', 'कौ', 'के'], ['कम्', 'कौ', 'कान्'], ['केन', 'काभ्याम्', 'कैः'],
      ['कस्मै', 'काभ्याम्', 'केभ्यः'], ['कस्मात्', 'काभ्याम्', 'केभ्यः'],
      ['कस्य', 'कयोः', 'केषाम्'], ['कस्मिन्', 'कयोः', 'केषु'], ['कः', 'कौ', 'के'],
    ],
    f: [
      ['का', 'के', 'काः'], ['काम्', 'के', 'काः'], ['कया', 'काभ्याम्', 'काभिः'],
      ['कस्यै', 'काभ्याम्', 'काभ्यः'], ['कस्याः', 'काभ्याम्', 'काभ्यः'],
      ['कस्याः', 'कयोः', 'कासाम्'], ['कस्याम्', 'कयोः', 'कासु'], ['का', 'के', 'काः'],
    ],
    n: [
      ['किम्', 'के', 'कानि'], ['किम्', 'के', 'कानि'], ['केन', 'काभ्याम्', 'कैः'],
      ['कस्मै', 'काभ्याम्', 'केभ्यः'], ['कस्मात्', 'काभ्याम्', 'केभ्यः'],
      ['कस्य', 'कयोः', 'केषाम्'], ['कस्मिन्', 'कयोः', 'केषु'], ['किम्', 'के', 'कानि'],
    ],
  },
  'यद्': {
    m: [
      ['यः', 'यौ', 'ये'], ['यम्', 'यौ', 'यान्'], ['येन', 'याभ्याम्', 'यैः'],
      ['यस्मै', 'याभ्याम्', 'येभ्यः'], ['यस्मात्', 'याभ्याम्', 'येभ्यः'],
      ['यस्य', 'ययोः', 'येषाम्'], ['यस्मिन्', 'ययोः', 'येषु'], ['यः', 'यौ', 'ये'],
    ],
    f: [
      ['या', 'ये', 'याः'], ['याम्', 'ये', 'याः'], ['यया', 'याभ्याम्', 'याभिः'],
      ['यस्यै', 'याभ्याम्', 'याभ्यः'], ['यस्याः', 'याभ्याम्', 'याभ्यः'],
      ['यस्याः', 'ययोः', 'यासाम्'], ['यस्याम्', 'ययोः', 'यासु'], ['या', 'ये', 'याः'],
    ],
    n: [
      ['यत्', 'ये', 'यानि'], ['यत्', 'ये', 'यानि'], ['येन', 'याभ्याम्', 'यैः'],
      ['यस्मै', 'याभ्याम्', 'येभ्यः'], ['यस्मात्', 'याभ्याम्', 'येभ्यः'],
      ['यस्य', 'ययोः', 'येषाम्'], ['यस्मिन्', 'ययोः', 'येषु'], ['यत्', 'ये', 'यानि'],
    ],
  },
  'एतद्': {
    m: [
      ['एषः', 'एतौ', 'एते'], ['एतम्', 'एतौ', 'एतान्'], ['एतेन', 'एताभ्याम्', 'एतैः'],
      ['एतस्मै', 'एताभ्याम्', 'एतेभ्यः'], ['एतस्मात्', 'एताभ्याम्', 'एतेभ्यः'],
      ['एतस्य', 'एतयोः', 'एतेषाम्'], ['एतस्मिन्', 'एतयोः', 'एतेषु'], ['एषः', 'एतौ', 'एते'],
    ],
    f: [
      ['एषा', 'एते', 'एताः'], ['एताम्', 'एते', 'एताः'], ['एतया', 'एताभ्याम्', 'एताभिः'],
      ['एतस्यै', 'एताभ्याम्', 'एताभ्यः'], ['एतस्याः', 'एताभ्याम्', 'एताभ्यः'],
      ['एतस्याः', 'एतयोः', 'एतासाम्'], ['एतस्याम्', 'एतयोः', 'एतासु'], ['एषा', 'एते', 'एताः'],
    ],
    n: [
      ['एतत्', 'एते', 'एतानि'], ['एतत्', 'एते', 'एतानि'], ['एतेन', 'एताभ्याम्', 'एतैः'],
      ['एतस्मै', 'एताभ्याम्', 'एतेभ्यः'], ['एतस्मात्', 'एताभ्याम्', 'एतेभ्यः'],
      ['एतस्य', 'एतयोः', 'एतेषाम्'], ['एतस्मिन्', 'एतयोः', 'एतेषु'], ['एतत्', 'एते', 'एतानि'],
    ],
  },
  'इदम्': {
    m: [
      ['अयम्', 'इमौ', 'इमे'], ['इमम्', 'इमौ', 'इमान्'], ['अनेन', 'आभ्याम्', 'एभिः'],
      ['अस्मै', 'आभ्याम्', 'एभ्यः'], ['अस्मात्', 'आभ्याम्', 'एभ्यः'],
      ['अस्य', 'अनयोः', 'एषाम्'], ['अस्मिन्', 'अनयोः', 'एषु'], ['अयम्', 'इमौ', 'इमे'],
    ],
    f: [
      ['इयम्', 'इमे', 'इमाः'], ['इमाम्', 'इमे', 'इमाः'], ['अनया', 'आभ्याम्', 'आभिः'],
      ['अस्यै', 'आभ्याम्', 'आभ्यः'], ['अस्याः', 'आभ्याम्', 'आभ्यः'],
      ['अस्याः', 'अनयोः', 'आसाम्'], ['अस्याम्', 'अनयोः', 'आसु'], ['इयम्', 'इमे', 'इमाः'],
    ],
    n: [
      ['इदम्', 'इमे', 'इमानि'], ['इदम्', 'इमे', 'इमानि'], ['अनेन', 'आभ्याम्', 'एभिः'],
      ['अस्मै', 'आभ्याम्', 'एभ्यः'], ['अस्मात्', 'आभ्याम्', 'एभ्यः'],
      ['अस्य', 'अनयोः', 'एषाम्'], ['अस्मिन्', 'अनयोः', 'एषु'], ['इदम्', 'इमे', 'इमानि'],
    ],
  },
};

const PRONOUN_REVERSE = {};
for (const [stem, gMap] of Object.entries(PRONOUN_TABLES)) {
  for (const [lg, rows] of Object.entries(gMap)) {
    rows.forEach((row, vi) => {
      if (vi === 7) return;
      row.forEach((form, ci) => {
        if (!PRONOUN_REVERSE[form]) PRONOUN_REVERSE[form] = [];
        const exists = PRONOUN_REVERSE[form].some(x => x.stem === stem && x.linga === lg && x.vib === vi && x.vac === ci);
        if (!exists) PRONOUN_REVERSE[form].push({ stem, linga: lg, vib: vi, vac: ci });
      });
    });
  }
}
// Pāṇini 8.1.20–23 Enclitic personal pronoun alternatives (मे, ते, मा, त्वा, नः, वः)
for (const [form, entries] of [
  ['मे', [{ stem: 'अस्मद्', linga: 'm', vib: 5, vac: 0 }, { stem: 'अस्मद्', linga: 'm', vib: 3, vac: 0 }]],
  ['ते', [{ stem: 'युष्मद्', linga: 'm', vib: 5, vac: 0 }, { stem: 'युष्मद्', linga: 'm', vib: 3, vac: 0 }]],
  ['मा', [{ stem: 'अस्मद्', linga: 'm', vib: 1, vac: 0 }]],
  ['त्वा', [{ stem: 'युष्मद्', linga: 'm', vib: 1, vac: 0 }]],
  ['नः', [{ stem: 'अस्मद्', linga: 'm', vib: 5, vac: 2 }, { stem: 'अस्मद्', linga: 'm', vib: 3, vac: 2 }, { stem: 'अस्मद्', linga: 'm', vib: 1, vac: 2 }]],
  ['वः', [{ stem: 'युष्मद्', linga: 'm', vib: 5, vac: 2 }, { stem: 'युष्मद्', linga: 'm', vib: 3, vac: 2 }, { stem: 'युष्मद्', linga: 'm', vib: 1, vac: 2 }]],
]) {
  if (!PRONOUN_REVERSE[form]) PRONOUN_REVERSE[form] = [];
  for (const e of entries) {
    if (!PRONOUN_REVERSE[form].some(x => x.stem === e.stem && x.linga === e.linga && x.vib === e.vib && x.vac === e.vac)) {
      PRONOUN_REVERSE[form].push(e);
    }
  }
}

const AVYAYA_MAP = {
  'न': 'Negation (not)', 'हि': 'Emphatic particle (indeed / surely)', 'तु': 'Adversative (but / indeed)',
  'खलु': 'Emphatic (surely / indeed)', 'वै': 'Emphatic (indeed)', 'किल': 'Reportedly / indeed',
  'मा': 'Prohibitive (do not)', 'चेत्': 'Conditional (if)', 'अथ': 'Now / then', 'तर्हि': 'Then',
  'च': 'Conjunction (and)', 'वा': 'Disjunction (or)',
  'एव': 'Emphasis (only)', 'अपि': 'Also / even', 'अत्र': 'Here (अधिकरण)',
  'तत्र': 'There (अधिकरण)', 'कुत्र': 'Where? (अधिकरण)', 'सर्वत्र': 'Everywhere',
  'अद्य': 'Today (काल)', 'श्वः': 'Tomorrow (काल)', 'ह्यः': 'Yesterday (काल)',
  'प्रातः': 'In the morning', 'सायम्': 'In the evening', 'अधुना': 'Now', 'सदा': 'Always',
  'कदा': 'When? (काल)', 'कदाचन': 'Ever / at any time (काल)', 'कदाचित्': 'Ever / sometimes (काल)', 'कदाचिद्': 'Ever / sometimes (काल)',
  'क्वचित्': 'Somewhere / ever', 'क्वचन': 'Somewhere / ever', 'कुत्रचित्': 'Somewhere',
  'कुतः': 'Whence / why?', 'कुतश्चित्': 'From somewhere', 'कथम्': 'How?', 'कथञ्चित्': 'Somehow', 'किञ्चित्': 'Somewhat / a little',
  'उच्चैः': 'Loudly (क्रियाविशेषण)', 'शनैः': 'Slowly (क्रियाविशेषण)', 'शीघ्रम्': 'Quickly (क्रियाविशेषण)',
  'सह': 'With (सहयोगे तृतीया)', 'साकम्': 'With (सहयोगे तृतीया)', 'सार्धम्': 'With (सहयोगे तृतीया)', 'समम्': 'With (सहयोगे तृतीया)',
  'विना': 'Without (विना-योग)', 'नमः': 'Salutation (चतुर्थी-योग)', 'स्वस्ति': 'Well-being (चतुर्थी-योग)', 'स्वाहा': 'Offering (चतुर्थी-योग)',
  'अलम्': 'Enough / Capable (अलम्-योग)', 'अभितः': 'On both sides (द्वितीया-योग)', 'परितः': 'Around (द्वितीया-योग)',
  'उभयतः': 'On both sides (द्वितीया-योग)', 'सर्वतः': 'All around (द्वितीया-योग)', 'धिक्': 'Fie upon (द्वितीया-योग)',
  'प्रति': 'Towards (द्वितीया-योग)', 'बहिः': 'Outside (पञ्चमी-योग)', 'अन्तः': 'Inside', 'पुनः': 'Again', 'इव': 'Like', 'इति': 'Thus (उद्धरणम्)',
};

// Global Authoritative Paninian Avyaya Index (zero hardcoding!):
// Dynamically indexed from panini/data/ganapatha.json (1.1.37 स्वरादि + 1.4.57 चादि)
// and panini/data/kosha_full.json (1,111 dictionary 'a|' Avyayas), applying Pāṇini 8.2.66 + 8.3.15 (-स्/-र् → -ः)
// and Pāṇini 8.4.58 (अनुस्वारस्य ययि परसवर्णः: internal homorganic nasal <-> अनुस्वार normalization)!
let _globalAvyayaCache = null;
let _globalAvyayaSig = '';

// Pāṇini 8.4.58 अनुस्वारस्य ययि परसवर्णः: normalize internal homorganic nasal+stop clusters to अनुस्वार for canonical Kośa lookup
export function toAnusvaraInternal(deva) {
  return String(deva || '')
    .replace(/ङ्(?=[कखगघ])/g, 'ं')
    .replace(/ञ्(?=[चछजझ])/g, 'ं')
    .replace(/ण्(?=[टठडढ])/g, 'ं')
    .replace(/न्(?=[तथदध])/g, 'ं')
    .replace(/म्(?=[पफबभ])/g, 'ं');
}

function lookupKoshaNormalized(stemDeva) {
  if (!stemDeva || !PaniniEngine.koshaFull) return undefined;
  return PaniniEngine.koshaFull[stemDeva] ?? PaniniEngine.koshaFull[toAnusvaraInternal(stemDeva)];
}

const KNOWN_TRILINGA_DEVA_STEMS = new Set([
  'शूर', 'वीर', 'उत्तम', 'अधम', 'रक्त', 'शुक्ल', 'नील', 'पीत', 'कृष्ण', 'मधुर', 'सुन्दर',
  'वर', 'श्रेष्ठ', 'वरिष्ठ', 'प्रमुख', 'मुख्य', 'समर्थ', 'हित', 'अहित', 'प्रिय', 'जीर्ण',
  'नव', 'अपर', 'अन्य', 'सर्व', 'एक', 'मृदु', 'साधु', 'शान्त', 'सुप्त', 'काण', 'खञ्ज',
]);

function _addPadaAvyayaVariants(map, rawDeva, gloss, allowAmCompletion = false) {
  const w = (rawDeva || '').trim();
  if (!w || w.length > 20) return;
  const norm = w.endsWith('ं') ? (w.slice(0, -1) + 'म्') : w;
  const normAnu = toAnusvaraInternal(norm);
  if (!map.has(norm)) map.set(norm, gloss);
  if (normAnu !== norm && !map.has(normAnu)) map.set(normAnu, gloss);
  // 8.2.66 ससजुषो रुः + 8.3.15 खरवसानयोर्विसर्जनीयः: भूयस्→भूयः, पुनर्→पुनः, मुहुस्→मुहुः, उच्चैस्→उच्चैः
  if (norm.endsWith('स्') || norm.endsWith('र्')) {
    const vis = norm.slice(0, -2) + 'ः';
    const visAnu = toAnusvaraInternal(vis);
    if (vis.length >= 2 && !map.has(vis)) map.set(vis, gloss);
    if (visAnu.length >= 2 && !map.has(visAnu)) map.set(visAnu, gloss);
  }
  // Apte Kośa 'a|' entries whose headword dropped final -म् during dictionary scraping (e.g. सांप्रत -> सांप्रतम् / साम्प्रतम्)
  if (allowAmCompletion && w.length >= 3 && !/[ािीुूृॄेैोौःं्]$/.test(w)) {
    const amForm = w + 'म्';
    const amAnu = toAnusvaraInternal(amForm);
    if (!map.has(amForm)) map.set(amForm, gloss);
    if (!map.has(amAnu)) map.set(amAnu, gloss);
  }
}

export function lookupGlobalAvyaya(wordDeva) {
  const norm = (wordDeva || '').endsWith('ं') ? (wordDeva.slice(0, -1) + 'म्') : (wordDeva || '');
  if (!norm) return null;
  if (AVYAYA_MAP[norm]) return AVYAYA_MAP[norm];
  const normAnu = toAnusvaraInternal(norm);
  if (normAnu !== norm && AVYAYA_MAP[normAnu]) return AVYAYA_MAP[normAnu];

  const sig = `${PaniniEngine.ganas?.length || 0}:${PaniniEngine.koshaFull ? 1 : 0}`;
  if (!_globalAvyayaCache || _globalAvyayaSig !== sig) {
    const m = new Map();
    // 1. Pāṇini's Gaṇapāṭha 1.1.37 स्वरादिः (173) & 1.4.57 चादिः (156)
    if (Array.isArray(PaniniEngine.ganas)) {
      for (const g of PaniniEngine.ganas) {
        if (g.sutra === '1.1.37' || g.sutra === '1.4.57') {
          const tag = g.sutra === '1.1.37' ? 'स्वरादि-अव्ययम् (१.१.३७)' : 'चादि-निपातः (१.४.५७)';
          for (const mem of (g.members || [])) {
            // Skip multi-word phrases and ambiguous bare vowels/verbs
            if (mem.includes(' ') || mem.length < 2) continue;
            const en = PaniniEngine.getKoshaEntry?.(mem)?.en || '';
            _addPadaAvyayaVariants(m, mem, en ? `${en} • ${tag}` : tag, false);
          }
        }
      }
    }
    // 2. Complete Kośa 'a|' Avyaya entries (1,111 authoritative indeclinables)
    if (PaniniEngine.koshaFull && typeof PaniniEngine.koshaFull === 'object') {
      for (const [k, v] of Object.entries(PaniniEngine.koshaFull)) {
        if (typeof v === 'string' && v.startsWith('a|')) {
          if (k.includes(' ') || k.length < 2) continue;
          const parts = v.split('|');
          const en = (parts[2] || '').split(';')[0].trim();
          _addPadaAvyayaVariants(m, k, en ? `${en} (कोश-अव्ययम्)` : 'अव्ययम् (कोशः)', true);
        }
      }
    }
    _globalAvyayaCache = m;
    _globalAvyayaSig = sig;
  }

  const hit = _globalAvyayaCache.get(norm) || (normAnu !== norm ? _globalAvyayaCache.get(normAnu) : null);
  if (!hit) return null;
  // Never hijack pronouns, finite Tiṅanta verbs (e.g. अस्ति in स्वरादि!), or nominal -म् forms that are real nouns/adjectives (सत्यम्, सुखम्, मधुरम्, उत्तरम्)!
  if (PRONOUN_REVERSE[norm]) return null;
  if (PaniniEngine.lookupTinanta?.(norm)?.length > 0) return null;
  if (norm.endsWith('म्')) {
    const baseA = norm.slice(0, -2); // e.g. सत्यम् -> सत्य (note: 'म्' is 2 UTF-16 code units!)
    const baseAAnu = toAnusvaraInternal(baseA);
    if (PaniniEngine.shabdas?.some(x => (x.w === baseA || x.w === baseAAnu) && x.l !== 'a')) return null;
    const kfBase = lookupKoshaNormalized(baseA);
    if (kfBase && !String(kfBase).startsWith('a|')) return null;
  }
  return hit;
}

// Pāṇinian Upapada-Vibhakti Governance Table (२.३.२ वार्त्तिक, २.३.१६, २.३.१९, २.३.२९, २.३.३२)
const UPAPADA_RULES = {
  'सह':    { vibs: [2],       sutra: '२.३.१९', rule: 'सहयुक्तेऽप्रधाने — Companion with सह takes तृतीया' },
  'साकम्': { vibs: [2],       sutra: '२.३.१९', rule: 'सहयुक्तेऽप्रधाने — Companion with साकम् takes तृतीया' },
  'सार्धम्':{ vibs: [2],       sutra: '२.३.१९', rule: 'सहयुक्तेऽप्रधाने — Companion with सार्धम् takes तृतीया' },
  'समम्':  { vibs: [2],       sutra: '२.३.१९', rule: 'सहयुक्तेऽप्रधाने — Companion with समम् takes तृतीया' },
  'विना':  { vibs: [1, 2, 4], sutra: '२.३.३२', rule: 'पृथग्विनानानाभिस्तृतीयाऽन्यतरस्याम् — विना governs द्वितीया / तृतीया / पञ्चमी' },
  'नमः':   { vibs: [3],       sutra: '२.३.१६', rule: 'नमःस्वस्तिस्वाहास्वधालंवषड्योगाच्च — नमः governs चतुर्थी' },
  'स्वस्ति':{ vibs: [3],       sutra: '२.३.१६', rule: 'नमःस्वस्तिस्वाहास्वधालंवषड्योगाच्च — स्वस्ति governs चतुर्थी' },
  'स्वाहा': { vibs: [3],       sutra: '२.३.१६', rule: 'नमःस्वस्तिस्वाहास्वधालंवषड्योगाच्च — स्वाहा governs चतुर्थी' },
  'अलम्':  { vibs: [2, 3],    sutra: '२.३.१६', rule: 'अलम् + तृतीया (Prohibition: stop!) OR अलम् + चतुर्थी (Sufficiency: capable of)' },
  'अभितः': { vibs: [1],       sutra: '२.३.२ वा.', rule: 'अभितःपरितःसमयानिकषाहाप्रतियोगेऽपि — governs द्वितीया' },
  'परितः': { vibs: [1],       sutra: '२.३.२ वा.', rule: 'अभितःपरितःसमयानिकषाहाप्रतियोगेऽपि — governs द्वितीया' },
  'उभयतः': { vibs: [1],       sutra: '२.३.२ वा.', rule: 'अभितःपरितःसमयानिकषाहाप्रतियोगेऽपि — governs द्वितीया' },
  'सर्वतः': { vibs: [1],       sutra: '२.३.२ वा.', rule: 'अभितःपरितःसमयानिकषाहाप्रतियोगेऽपि — governs द्वितीया' },
  'प्रति': { vibs: [1],       sutra: '१.४.९० + २.३.२', rule: 'कर्मप्रवचनीय प्रति governs द्वितीया' },
  'धिक्':  { vibs: [1],       sutra: '२.३.२ वा.', rule: 'धिक् governs द्वितीया' },
  'बहिः':  { vibs: [4],       sutra: '२.३.२९', rule: 'बहिर्योगे पञ्चमी — बहिः governs पञ्चमी' },
};

// 16 Canonical Pāṇinian Dvikarmaka Roots (१.४.५१ अकथितं च)
const DVIKARMAKA_ROOTS = new Set([
  'दुह्', 'याच्', 'पच्', 'दण्ड्', 'रुध्', 'प्रच्छ्', 'चि', 'ब्रू', 'शास्', 'जि', 'मथ्', 'मुष्', 'नी', 'हृ', 'कृष्', 'वह्',
]);

// Pāṇini 1.2.64 / 1.2.70 Ekaśeṣa dual forms (1 surface word = 2 distinct entities!)
const EKASHESHA_DUALS = {
  'पितरौ':   'माता च पिता च (Mother and Father — १.२.७० पिता मात्रा)',
  'भ्रातरौ': 'भ्राता च स्वसा च (Brother and Sister — १.२.६८ भ्रातृपुत्रौ स्वसृदुहितृभ्याम्)',
  'श्वशुरौ': 'श्वश्रूः च श्वशुरः च (Mother-in-law and Father-in-law — १.२.७१)',
  'दम्पती':  'जाया च पतिश्च (Wife and Husband — द्वन्द्वः)',
};

// ============================================================================
// 3. SUBANTA ANALYZER + VIDYUT VERIFICATION
// ============================================================================
const SUBANTA_CACHE = new Map();

export function getCachedSubantaTable(stem, linga) {
  if (PRONOUN_TABLES[stem]) {
    const rows = PRONOUN_TABLES[stem][linga] || PRONOUN_TABLES[stem].m;
    return rows.map(r => r.map(f => [{ slp1: devaToSlp1(f), deva: f, steps: [] }]));
  }
  const key = stem + '|' + linga;
  if (SUBANTA_CACHE.has(key)) return SUBANTA_CACHE.get(key);
  if (!PaniniEngine.vidyut) return null;
  const tbl = PaniniEngine.deriveSubantaTableWithSteps({ basic: stem }, linga, { includeSambodhana: true });
  SUBANTA_CACHE.set(key, tbl);
  return tbl;
}

export function normalizeWordDeva(raw) {
  let w = (raw || '').replace(/[\u200B-\u200D\u2060\uFEFF]+/g, '').trim().replace(/[।॥,;.!?"'()\[\]]+/g, '');
  if (!w) return '';
  if (!isDevanagari(w)) {
    const cands = romanToSlp1Candidates(w);
    w = slp1ToDeva(cands[0] || w);
  }
  return w;
}

export function normAnusvara(w) {
  return (w || '').endsWith('ं') ? (w.slice(0, -1) + 'म्') : (w || '');
}

export function wordsEquivalent(a, b) {
  return normAnusvara((a || '').trim()) === normAnusvara((b || '').trim());
}

export function splitPrefixes(pfx) {
  return pfx ? String(pfx).split(',').map(s => s.trim()).filter(Boolean) : [];
}

const STEM_HYPOTHESES = [
  ['AByAm', [['a','m'],['a','n'],['A','f']]],
  ['AnAm',  [['a','m'],['a','n'],['A','f']]],
  ['ARAm',  [['a','m'],['a','n'],['A','f']]],
  ['eByaH', [['a','m'],['a','n']]],
  ['AByaH', [['A','f']]],
  ['AyAm',  [['A','f']]], ['AyAH', [['A','f']]], ['AyE', [['A','f']]], ['ayA', [['A','f']]],
  ['Asu',   [['A','f']]], ['ABiH', [['A','f']]],
  ['ena',   [['a','m'],['a','n']]], ['eRa', [['a','m'],['a','n']]],
  ['Aya',   [['a','m'],['a','n']]], ['At',  [['a','m'],['a','n']]],
  ['asya',  [['a','m'],['a','n']]], ['ezu', [['a','m'],['a','n']]],
  ['Ani',   [['a','n']]], ['ARi', [['a','n']]],
  ['AH',    [['a','m'],['A','f']]], ['An', [['a','m']]], ['EH', [['a','m'],['a','n']]],
  ['ayoH',  [['a','m'],['a','n'],['A','f']]],
  ['am',    [['a','m'],['a','n']]], ['Am', [['A','f']]], ['aH', [['a','m']]],
  ['O',     [['a','m']]], ['e', [['a','m'],['a','n'],['A','f'],['i','m'],['i','f']]], ['o', [['u','m'],['u','f']]], ['A', [['A','f'],['an','m']]],
  ['iByAm', [['i','m'],['i','f']]], ['uByAm', [['u','m'],['u','f']]],
  ['InAm',  [['i','m'],['i','f'],['I','f']]], ['UnAm', [['u','m'],['u','f']]],
  ['inA',   [['i','m'],['in','m']]], ['iRA', [['i','m'],['in','m']]],
  ['unA',   [['u','m'],['u','n']]], ['uRA', [['u','m'],['u','n']]], ['uni', [['u','n']]],
  ['aye',   [['i','m'],['i','f']]], ['ave', [['u','m'],['u','f']]],
  ['eH',    [['i','m'],['i','f']]], ['oH', [['u','m'],['u','f']]],
  ['im',    [['i','m'],['i','f']]], ['um', [['u','m'],['u','f']]],
  ['iH',    [['i','m'],['i','f']]], ['uH', [['u','m'],['u','f'],['f','m'],['f','f']]],
  ['Im',    [['I','f']]], ['IH', [['I','f']]],
  ['yAH',   [['I','f'],['i','f']]], ['yAm', [['I','f'],['i','f']]],
  ['yE',    [['I','f'],['i','f']]], ['yA', [['I','f'],['i','f']]], ['I', [['in','m'],['I','f']]],
  ['inam',  [['in','m']]], ['iRam', [['in','m']]], ['ini', [['in','m'],['i','n']]], ['iRi', [['in','m'],['i','n']]],
  ['inAm',  [['in','m']]], ['iRAm', [['in','m']]], ['inaH', [['in','m']]], ['iRaH', [['in','m']]],
  ['Anam',  [['an','m']]], ['aRi', [['an','n'],['an','m']]], ['ani', [['an','n'],['an','m']]],
  ['anA',   [['an','m'],['an','n']]], ['aRA', [['an','m'],['an','n']]], ['zRA', [['zi','n']]],
  ['anaH',  [['an','m'],['an','n']]], ['aRaH', [['an','m'],['an','n']]],
  ['AMsi',  [['as','n']]], ['IMzi', [['is','n']]], ['UMzi', [['us','n']]],
  ['asA',   [['as','n'],['as','m']]], ['asi', [['as','n'],['as','m']]], ['asaH', [['as','n'],['as','m']]],
  ['mAn',   [['mat','m']]], ['mantam', [['mat','m']]], ['mantaH', [['mat','m']]], ['matI', [['mat','f']]],
  ['vAn',   [['vat','m'],['vas','m']]], ['vantam', [['vat','m']]], ['vantaH', [['vat','m']]], ['vatI', [['vat','f']]],
  ['hAn',   [['hat','m']]], ['uzAm', [['vas','m']]],
  ['ntam',  [['t','m']]], ['ntaH', [['t','m']]], ['ntI', [['t','f']]], ['n', [['t','m']]],
  ['tA',    [['tf','m'],['tf','f']]], ['tAram', [['tf','m']]], ['tAraH', [['tf','m']]],
  ['dAm',   [['d','m'],['d','f']]], ['tAm', [['t','f'],['t','m']]], ['sAm', [['s','f'],['s','n']]],
];

const SPECIAL_STEMS = {
  'राजा': [['राजन्', 'm']], 'राजानम्': [['राजन्', 'm']], 'राज्ञा': [['राजन्', 'm']],
  'राज्ञे': [['राजन्', 'm']], 'राज्ञः': [['राजन्', 'm']], 'राज्ञि': [['राजन्', 'm']],
  'आपदाम्': [['आपद्', 'f']], 'आपदः': [['आपद्', 'f']], 'आपदम्': [['आपद्', 'f']], 'सम्पदाम्': [['सम्पद्', 'f']],
  'गुरोः': [['गुरु', 'm']], 'गुरवे': [['गुरु', 'm']], 'गुरुणा': [['गुरु', 'm']],
  'गुरुम्': [['गुरु', 'm']], 'गुरुः': [['गुरु', 'm']],
  'नद्याः': [['नदी', 'f']], 'नद्याम्': [['नदी', 'f']], 'नद्यै': [['नदी', 'f']],
  'नदीम्': [['नदी', 'f']], 'नदी': [['नदी', 'f']],
  'पिता': [['पितृ', 'm']], 'पित्रा': [['पितृ', 'm']], 'पितुः': [['पितृ', 'm']],
  'माता': [['मातृ', 'f']], 'मात्रा': [['मातृ', 'f']], 'मातुः': [['मातृ', 'f']],
  'अह्ना': [['अहन्', 'n']], 'अक्ष्णा': [['अक्षि', 'n']],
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
      stem, linga, vibhakti: vib, vacana: vac, verified, source,
      label: `${stem} (${linga === 'm' ? 'पुं.' : linga === 'f' ? 'स्त्री.' : 'नपुं.'} ${VIB_SHORT[vib]} ${VAC_SHORT[vac]})`,
    });
  };

  if (PRONOUN_REVERSE[norm]) {
    for (const p of PRONOUN_REVERSE[norm]) pushCand(p.stem, p.linga, p.vib, p.vac, true, 'pronoun');
    return candidates;
  }

  // Check precomputed Vidyut reverse Subanta index first (handles irregulars like गो->गाम्, राजन्->राज्ञा, अप्->अपाम्!)
  if (PaniniEngine.subantaReverse) {
    const revHits = PaniniEngine.lookupSubantaReverse(norm);
    if (revHits.length) {
      for (const r of revHits) pushCand(r.stem, r.linga, r.vibhakti, r.vacana, true, 'subanta-index');
    }
  }

  const hyps = [];
  const hypSeen = new Set();
  const addHyp = (stemDeva, linga, boost = 0) => {
    if (!stemDeva) return;
    const k = stemDeva + '|' + linga;
    if (hypSeen.has(k)) return;
    hypSeen.add(k);
    let score = boost;
    const isHalantaCons = /(न्|त्|स्|द्)$/.test(stemDeva);
    if (PaniniEngine.shabdas) {
      const sh = PaniniEngine.shabdas.find(x => x.w === stemDeva && (x.l === linga || x.l === 't' || (isHalantaCons && x.l === 'n' && linga === 'm')));
      if (sh) score += (sh.src === 'sp' ? 140 : 120);
    }
    const kfHit = lookupKoshaNormalized(stemDeva);
    if (score < 100 && !candidates.some(c => c.stem === stemDeva) && !PaniniEngine.shabdas?.some(x => x.w === stemDeva) && kfHit) {
      const kL = String(kfHit).split('|')[0].trim();
      // Apte kosha_full tags many halanta adjectives (-in, -mat, -vat, -vas, -at) and some Trilinga headwords (शूर, उत्तम, अधम) as 'n|' and many Kta/adjective headwords (भक्त, मुक्त, युक्त) with empty '|'!
      if (!kL || kL === linga || kL === 't' || kL.includes(linga) || KNOWN_TRILINGA_DEVA_STEMS.has(stemDeva) || (isHalantaCons && kL === 'n' && linga === 'm')) {
        score += (!kL ? 108 : 115);
      }
    }
    // Pāṇini 2.4.26 परवल्लिङ्गं द्वन्द्वतत्पुरुषयोः: boost compound's inherited उत्तरपद gender (always below real shabdas/kosha dictionary hits!)
    if (score < 100 && stemDeva.length >= 5 && typeof PaniniEngine.analyzeSamasaAndVyutpatti === 'function') {
      const sam = PaniniEngine.analyzeSamasaAndVyutpatti(stemDeva);
      if (sam && sam.isSamasa && sam.baseLinga && sam.baseLinga === linga) {
        score += 95;
      }
    }
    // Pāṇini 3.3.94 स्त्रियां क्तिन्: ALL क्तिन् / क्तिच् abstract nouns (इष्टि, भक्ति, शक्ति, मुक्ति, सृष्टि, दृष्टि, बुद्धि, सिद्धि, कीर्ति…) are नित्य-स्त्रीलिङ्ग!
    if (linga === 'f' && /[तटध]ि$/.test(stemDeva) && PaniniEngine.reverse && PaniniEngine.reverse.forms) {
      const kHits = PaniniEngine.reverse.forms[devaToSlp1(stemDeva)];
      if (kHits && kHits.some(([, pIdx]) => {
        const pid = PaniniEngine.reverse.pratyayas[pIdx];
        return pid === 'ktin' || pid === 'ktic';
      })) {
        score += 110;
      }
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
      // Give specific 3+ char consonant-stem suffixes (-dAm, -uzAm, -mAn, -vAn, -hAn, -inaH) slight priority over generic 2-char (-Am, -An)
      const sufBoost = (suf.length >= 3 && ['dAm', 'uzAm', 'mAn', 'vAn', 'hAn', 'inaH', 'iRaH', 'inam', 'iRam', 'Anam', 'aRi', 'ani', 'AMsi', 'IMzi', 'UMzi', 'uni'].includes(suf)) ? 32 : 20;
      for (const [rep, lg] of targets) addHyp(slp1ToDeva(base + rep), lg, sufBoost);
    }
  }
  const hasKoshBare = !!(PaniniEngine.shabdas && PaniniEngine.shabdas.some(x => x.w === norm));
  const looksInflected = /(ः|म्|ेन|ेण|ाय|ात्|स्य|ाभ्याम्|ानाम्|ाणाम्|ेषु|ानि|ाणि|ैः|ान्)$/.test(norm);
  if (hasKoshBare || !looksInflected) {
    if (norm.endsWith('ा')) {
      // Feminine आकारान्त stems (सीता, रमा, बालिका, लता) — don't pollute with bogus masculine 'm' तृतीया!
      addHyp(norm, 'f', hasKoshBare ? 110 : 40);
      addHyp(norm, 'm', 2);
    } else {
      addHyp(norm, 'm', hasKoshBare ? 90 : 5);
      addHyp(norm, 'f', hasKoshBare ? 90 : 5);
      addHyp(norm, 'n', hasKoshBare ? 90 : 5);
    }
  }

  hyps.sort((a, b) => b.score - a.score);

  const hasVerifiedIndexHit = candidates.some(c => c.source === 'subanta-index' || c.source === 'samasa-tail-2.4.26');
  // Consonant -त् / -मत् / -वत् stems in V5/1 & V6/1 (-तः -> -त्, e.g. असतः -> असत्, सतः -> सत्, महतः -> महत्, जगतः -> जगत्, भवतः -> भवत्)
  if (!hasVerifiedIndexHit && norm.endsWith('तः') && norm.length >= 4) {
    const atStem = norm.slice(0, -1) + '्';
    addHyp(atStem, 'm', 105);
    addHyp(atStem, 'n', 105);
    hyps.sort((a, b) => b.score - a.score);
  }
  if (PaniniEngine.vidyut) {
    let checked = 0, bestScore = hasVerifiedIndexHit ? 100 : -1;
    for (const h of hyps) {
      if (checked >= 6) break;
      // If subanta_reverse.json already matched a genuine Kośa stem (e.g. नगर n.), skip low-score invented stems (e.g. fake नगरा f. / नगरे m.)!
      if (hasVerifiedIndexHit && h.score < 100) break;
      if (bestScore >= 100 && h.score < bestScore - 30) break;
      const tbl = getCachedSubantaTable(h.stem, h.linga);
      if (!tbl) continue;
      checked++;
      let matchedHere = false;
      for (let vi = 0; vi < tbl.length; vi++) {
        for (let ci = 0; ci < 3; ci++) {
          if ((tbl[vi][ci] || []).some(f => f.deva === norm || f.deva === surfaceDeva)) {
            pushCand(h.stem, h.linga, vi, ci, true, 'vidyut');
            matchedHere = true;
          }
        }
      }
      if (matchedHere && h.score > bestScore) bestScore = h.score;
    }
  }

  // Pāṇini 2.4.26 परवल्लिङ्गं द्वन्द्वतत्पुरुषयोः — General compound-tail irregular/consonant-stem lookup!
  // Fires ONLY when no known standalone Kośa stem matched (e.g. सर्वसम्पदाम् = सर्व + सम्पदाम् → सर्वसम्पद् f. 6/3),
  // never overriding real standalone nouns like मत्स्यः!
  const hasRealKoshaCand = candidates.some(c =>
    c.source === 'subanta-index'
    || PaniniEngine.shabdas?.some(x => x.w === c.stem)
    || PaniniEngine.koshaFull?.[c.stem]
  );
  const PRONOUN_TAIL_STEMS = new Set(['त्यद्', 'तद्', 'यद्', 'एतद्', 'इदम्', 'किम्', 'अस्मद्', 'युष्मद्', 'अदस्']);
  if (!hasRealKoshaCand && PaniniEngine.subantaReverse && PaniniEngine.koshaFull) {
    const slpNorm = devaToSlp1(norm);
    if (slpNorm.length >= 7) {
      const tailFound = [];
      for (let sp = 2; sp <= slpNorm.length - 5; sp++) {
        const headSlp = slpNorm.slice(0, sp);
        const tailSlp = slpNorm.slice(sp);
        const tailHits = PaniniEngine.lookupSubantaReverse(slp1ToDeva(tailSlp));
        if (!tailHits.length) continue;
        const headDeva = slp1ToDeva(headSlp);
        const headValid = !!(PaniniEngine.koshaFull[headDeva] || PaniniEngine.shabdas?.some(x => x.w === headDeva));
        if (!headValid) continue;
        for (const th of tailHits) {
          if (PRONOUN_TAIL_STEMS.has(th.stem)) continue;
          const tSlp = devaToSlp1(th.stem || '');
          if (tSlp.endsWith('a') && !tSlp.endsWith('an')) continue;
          tailFound.push({ stem: headDeva + th.stem, linga: th.linga, vibhakti: th.vibhakti, vacana: th.vacana });
        }
        if (tailFound.length) break;
      }
      if (tailFound.length) {
        // Put verified 2.4.26 compound-tail candidates FIRST ahead of invented -a/-ā guesses (e.g. सर्वसम्पदा)
        const prevCands = candidates.splice(0, candidates.length);
        seen.clear();
        for (const tf of tailFound) pushCand(tf.stem, tf.linga, tf.vibhakti, tf.vacana, true, 'samasa-tail-2.4.26');
        for (const pc of prevCands) pushCand(pc.stem, pc.linga, pc.vibhakti, pc.vacana, pc.verified, pc.source);
      }
    }
  }

  // For Trilinga / multi-gender a-stem adjectives ending in -म् (e.g. नीलम्, प्रियम्, सत्यम्, लोकाभिरामम्),
  // ensure BOTH Masculine (2/1) and Neuter (1/1, 2/1) Vidyut declensions are present so downstream
  // gender agreement & neural Head 2 see the exact agreeing gender!
  if (norm.endsWith('म्') && PaniniEngine.vidyut && candidates.length) {
    const aCands = candidates.filter(c => c.stem && !c.stem.endsWith('्') && (c.linga === 'm' || c.linga === 'n') && (c.vibhakti === 0 || c.vibhakti === 1) && c.vacana === 0);
    const stemsChecked = new Set();
    for (const ac of aCands) {
      if (stemsChecked.has(ac.stem)) continue;
      stemsChecked.add(ac.stem);
      const hasM = candidates.some(x => x.stem === ac.stem && x.linga === 'm' && x.vibhakti === 1 && x.vacana === 0);
      const hasN = candidates.some(x => x.stem === ac.stem && x.linga === 'n' && x.vibhakti === 1 && x.vacana === 0);
      if (hasM && hasN) continue;
      const kf = lookupKoshaNormalized(ac.stem);
      const shAll = PaniniEngine.shabdas ? PaniniEngine.shabdas.filter(x => x.w === ac.stem) : [];
      const kfL = typeof kf === 'string' ? kf.split('|')[0] : (kf?.l || '');
      const isAdjOrMulti = KNOWN_TRILINGA_DEVA_STEMS.has(ac.stem)
        || shAll.some(x => x.l === 't')
        || new Set(shAll.map(x => x.l)).size > 1
        || /(^|[,/\s])(mfn|t|3|adj)([,/\s]|$)/i.test(kfL)
        || (kfL.includes('m') && kfL.includes('n'))
        || (!kf && !shAll.length && ac.stem.length >= 5); // unseen compound adjective (e.g. लोकाभिराम)
      if (!isAdjOrMulti) continue;
      const missingLinga = !hasN ? 'n' : 'm';
      const tbl = getCachedSubantaTable(ac.stem, missingLinga);
      if (tbl) {
        for (const vi of [0, 1]) {
          if ((tbl[vi]?.[0] || []).some(f => f.deva === norm || f.deva === surfaceDeva)) {
            pushCand(ac.stem, missingLinga, vi, 0, true, 'vidyut-trilinga');
          }
        }
      }
    }
  }

  const deduped = [];
  const svvSeen = new Set();
  for (const c of candidates) {
    // Always preserve distinct (stem, linga, vibhakti, vacana) so multi-gender & Trilinga stems
    // never lose their agreeing Masculine or Neuter reading.
    const k = `${c.stem}|${c.linga}|${c.vibhakti}|${c.vacana}`;
    if (svvSeen.has(k)) continue;
    svvSeen.add(k);
    deduped.push(c);
  }
  candidates.length = 0;
  deduped.forEach(c => candidates.push(c));
  candidates.sort((a, b) => (a.vibhakti === 7 ? 1 : 0) - (b.vibhakti === 7 ? 1 : 0));

  if (!candidates.length) {
    if (norm.endsWith('ः')) pushCand(norm.slice(0, -1), 'm', 0, 0, false, 'heuristic');
    else if (norm.endsWith('म्')) {
      pushCand(norm.slice(0, -2), 'n', 1, 0, false, 'heuristic');
      pushCand(norm.slice(0, -2), 'n', 0, 0, false, 'heuristic');
      pushCand(norm.slice(0, -2), 'm', 1, 0, false, 'heuristic');
    }
    else if (norm.endsWith('ेन') || norm.endsWith('ेण')) pushCand(norm.slice(0, -2), 'm', 2, 0, false, 'heuristic');
    else if (norm.endsWith('ाय')) pushCand(norm.slice(0, -2), 'm', 3, 0, false, 'heuristic');
    else if (norm.endsWith('ात्')) pushCand(norm.slice(0, -3), 'm', 4, 0, false, 'heuristic');
    else if (norm.endsWith('स्य')) pushCand(norm.slice(0, -3), 'm', 5, 0, false, 'heuristic');
    else if (norm.endsWith('े')) pushCand(norm.slice(0, -1), 'm', 6, 0, false, 'heuristic');
    else pushCand(norm, 'm', 0, 0, false, 'heuristic');
  }
  return candidates;
}

// ============================================================================
// 4. MULTI-KRIYA + KRDANTA SENTENCE PARSER -> SEMANTIC GRAPH
// ============================================================================
const SUB_KRIYA_PRATYAYAS = new Set(['ktva', 'lyap', 'tumun']);
const VISHESHANA_KRD_PRATYAYAS = new Set(['shatr', 'shanach', 'trch', 'nvul']);
// NOTE: lyut (3.3.115 -ana verbal nouns like vyAkaraRam, SaraRam, Bojanam) is NEVER a finite main predicate verb!
const PRIMARY_KRD_PRATYAYAS = new Set(['kta', 'ktavatu', 'tavyat', 'aniyar', 'yat', 'nyat', 'kyap']);

// Pāṇini 3.4.72: गत्यर्थाकर्मकश्लिषशीङ्स्थासवसजनरुहजीर्यतिभ्यश्च — roots taking क्त in कर्तरि (Agent-Abhihita!)
const KTA_KARTARI_ROOTS = new Set([
  'गम्', 'या', 'इ', 'चल्', 'व्रज्', 'पत्', 'सर्प्', 'धाव्', 'प्लु', 'क्रम्', 'सृ', 'विश्', 'आप्',
  'श्लिष्', 'शी', 'स्था', 'आस्', 'वस्', 'जन्', 'रुह्', 'जॄ',
  'भू', 'अस्', 'मृ', 'नश्', 'स्वप्', 'जागृ', 'भी', 'हस्', 'रुद्', 'कम्प्', 'जीव्', 'नृत्', 'क्रीड्',
]);

function isKtaKartariDhatu(dhatu) {
  if (!dhatu) return false;
  return dhatu.k === 'A' || KTA_KARTARI_ROOTS.has(dhatu.r);
}

function findKrdantaSubantaMatches(dhatu, pratyayaId, prefix, normWord) {
  const matches = [];
  if (!PaniniEngine.vidyut || !dhatu) return matches;
  try {
    const pfxArr = splitPrefixes(prefix);
    const kRes = PaniniEngine.deriveKrdanta(dhatu, pratyayaId, pfxArr.length ? { prefixes: pfxArr } : {});
    if (kRes.krdantaArgs) {
      for (const lg of ['m', 'n', 'f']) {
        const tbl = PaniniEngine.deriveSubantaTableWithSteps({ krdanta: kRes.krdantaArgs }, lg, { includeSambodhana: false });
        if (!tbl) continue;
        for (let vi = 0; vi < tbl.length; vi++) {
          for (let ci = 0; ci < 3; ci++) {
            if ((tbl[vi][ci] || []).some(f => f.deva === normWord)) {
              matches.push({ linga: lg, vib: vi, vac: ci });
            }
          }
        }
      }
    }
  } catch (_) {}
  return matches;
}

function detectKrdantaRole(normWord) {
  if (!PaniniEngine.reverse || !PaniniEngine.dhatus) return null;
  if (AVYAYA_MAP[normWord] || PRONOUN_REVERSE[normWord]) return null;
  // Don't misclassify common concrete / lexicalized everyday nouns & adjectives in Shabdapatha/Kosha as Kriya predicates!
  const COMMON_NOUNS = new Set([
    'राम','श्रीराम','श्रिराम','आपद्','आपदाम्','ग्राम','भोजन','पुस्तक','धन','पाठ','ग्रन्थ','विद्यालय','बालक','बालिका','गुरु','राजा','हस्त','कोश','ब्राह्मण','फल','वन','पुत्र','दशरथ','वृक्ष','स्वर्ग','चित्रकूट','चित्रकूत','माता','मातृ','पिता','पितृ','भ्राता','भ्रातृ','दुहिता','दुग्ध','दुग्धम्','सिंहासन','सिंहासनम्','मोदक','शिशु',
    'विद्या','पण्डित','पण्डिता','मन्त्री','मन्त्रिन्','योगी','योगिन्','तपस्वी','तपस्विन्','पक्षी','पक्षिन्','हस्ती','हस्तिन्','स्वामी','स्वामिन्','प्राणी','प्राणिन्','ज्ञानी','ज्ञानिन्','विद्वान्','महान्','भगवान्','श्रीमान्','बुद्धिमान्','हनुमान्','भक्त','दूत','मित्र','मूर्ख','शान्त','वृद्ध','अमृत','घृत','सत्','सत्य','दुःखित','सुखित','कार्य','हित','अहित','पवित्र',
  ]);
  const bare = normWord.replace(/(ः|म्|ेन|ेण|ाय|ात्|स्य|े|ानि|ाणि|ाम्)$/, '');
  if (COMMON_NOUNS.has(normWord) || COMMON_NOUNS.has(bare)) return null;
  // Never hijack feminine -आ nouns ending in ना/णा (गणना, रचना, भावना, प्रार्थना, कामना, कल्पना — युच् 3.3.107, NEVER neuter ल्युट्!)
  if (/(ना|णा)$/.test(normWord)) return null;
  // Also protect verified -in masculine nouns (मन्त्रिन्, योगिन्, स्वामिन्...) & lexicalized feminine -आ nouns (विद्या, हत्या, शय्या) in subantaReverse from bogus krdanta hijacking!
  const revSubHits = PaniniEngine.lookupSubantaReverse?.(normWord) || [];
  if (revSubHits.some(r => (r.linga === 'm' && r.stem.endsWith('िन्')) || (r.linga === 'f' && r.stem.endsWith('ा') && r.vibhakti === 0 && r.vacana === 0))) {
    return null;
  }
  const hits = PaniniEngine.reverseTraceKrdanta(normWord, { limit: 16 });
  if (!hits.length) return null;

  const collectAltDhatus = (pratyayaId, prefix) => {
    const alts = [];
    const seen = new Set();
    for (const x of hits) {
      if (x.matchType === 'prefix' || x.matchType === 'compound-tail' || x.matchType === 'compound-head' || x.matchType === 'compound-upasarga') continue;
      if (x.pratyayaId !== pratyayaId) continue;
      if (pratyayaId !== 'kta' && (x.prefix || '') !== (prefix || '')) continue;
      const key = `${x.prefix || ''}|${x.dhatu?.c || ''}`;
      if (!x.dhatu || seen.has(key)) continue;
      seen.add(key);
      alts.push(x);
    }
    return alts;
  };

  for (const h of hits) {
    if (h.matchType === 'prefix' || h.matchType === 'compound-tail' || h.matchType === 'compound-head' || h.matchType === 'compound-upasarga') continue;
    if (!h.prefix && COMMON_NOUNS.has(h.formDeva)) continue;
    if (SUB_KRIYA_PRATYAYAS.has(h.pratyayaId)) {
      return { kind: 'sub_kriya', hit: { ...h, altHits: collectAltDhatus(h.pratyayaId, h.prefix) } };
    }
    if (VISHESHANA_KRD_PRATYAYAS.has(h.pratyayaId)) {
      const krdForms = findKrdantaSubantaMatches(h.dhatu, h.pratyayaId, h.prefix, normWord);
      const first = krdForms[0] || null;
      return { kind: 'visheshana_krdanta', hit: { ...h, krdVib: first ? first.vib : null, krdVac: first ? first.vac : null, krdLinga: first ? first.linga : null, krdForms, altHits: collectAltDhatus(h.pratyayaId, h.prefix) } };
    }
    if (PRIMARY_KRD_PRATYAYAS.has(h.pratyayaId) && (h.matchType === 'exact' || h.matchType === 'subanta' || h.matchType === 'upasarga' || h.matchType === 'upasarga-subanta')) {
      // Protect everyday lexicalized adjectives/nouns in Kośa (e.g. आद्यम् "first", सत्यम्, पुण्यम्, मध्यम्) from spurious yat/nyat/kyap hijacking!
      if (['yat', 'nyat', 'kyap'].includes(h.pratyayaId)) {
        const kBare = normWord.replace(/(ः|म्|ा|े|ान्|ानि|ाणि)$/, '');
        const kfEntry = PaniniEngine.koshaFull?.[kBare];
        if (kfEntry && typeof kfEntry === 'string' && /^(t|n|m|f)\|/.test(kfEntry)) continue;
      }
      const krdForms = (h.pratyayaId === 'kta' || h.pratyayaId === 'ktavatu' || h.matchType === 'upasarga' || h.matchType === 'upasarga-subanta')
        ? findKrdantaSubantaMatches(h.dhatu, h.pratyayaId, h.prefix, normWord)
        : [];
      if ((h.matchType === 'upasarga' || h.matchType === 'upasarga-subanta') && !krdForms.length) continue;
      const first = krdForms[0] || null;
      return { kind: 'krdanta_candidate', hit: { ...h, krdVib: first ? first.vib : null, krdVac: first ? first.vac : null, krdLinga: first ? first.linga : null, krdForms, altHits: collectAltDhatus(h.pratyayaId, h.prefix) } };
    }
  }
  return null;
}

const SHASTHI_KRT_MODES = new Set(['krt_lyut', 'vish_trch', 'vish_nvul']);
const KRTYA_MODES = new Set(['krt_tavyat', 'krt_aniyar']);
const NO_SHASTHI_KRT_MODES = new Set(['krt_ktavatu', 'krt_kta', 'krt_kta_kartr', 'sati_kta_kartr', 'sati_kta_karma', 'sati_shatr', 'sati_shanach', 'sub_ktva', 'sub_lyap', 'sub_tumun', 'vish_shatr', 'vish_shanach']);

export function deduceEdgeForEntity(entityNode, kriyaNode, allNodes) {
  if (entityNode.role === 'avyaya') {
    const isPlaceTime = /अधिकरण|काल|Here|There|Where|Today|Tomorrow|Yesterday|Always|Now/.test(entityNode.avyayaGloss || '');
    const isManner = /क्रियाविशेषण|Slowly|Loudly|Quickly/.test(entityNode.avyayaGloss || '');
    return {
      sourceId: kriyaNode ? kriyaNode.id : null,
      relation: isPlaceTime ? 'adhikarana' : (isManner ? 'kriyavisheshana' : 'avyaya'),
      isAbhihita: false,
      reason: `अव्ययम् (${entityNode.avyayaGloss || 'indeclinable'})`,
    };
  }

  const cand = entityNode.candidates[entityNode.selectedCandidateIdx] || entityNode.candidates[0];
  if (!cand) return { sourceId: kriyaNode?.id || null, relation: 'karma', isAbhihita: false, reason: 'Entity' };

  const mm = kriyaNode ? getManifestMeta(kriyaNode.manifestMode) : MANIFEST_MODES[0];
  const abhi = mm.abhi; // 'karta' | 'karma' | 'bhava'
  const vib = cand.vibhakti;
  const vibStr = `${VIB_SHORT[vib]} (${vib + 1}/${cand.vacana + 1})`;

  if (vib === 0) {
    if (abhi === 'karma') {
      return { sourceId: kriyaNode?.id || null, relation: 'karma', isAbhihita: true, reason: `${vibStr} + ${mm.sa} → कर्म अभिहितम् ★ (२.३.४६)` };
    }
    return { sourceId: kriyaNode?.id || null, relation: 'karta', isAbhihita: true, reason: `${vibStr} + ${mm.sa} → कर्ता अभिहितः ★ (२.३.४६)` };
  }
  if (vib === 1) {
    const isDvik = !!(kriyaNode?.dhatu && (kriyaNode.dhatu.k === 'D' || DVIKARMAKA_ROOTS.has(kriyaNode.dhatu.r)));
    return {
      sourceId: kriyaNode?.id || null, relation: 'karma', isAbhihita: false,
      reason: isDvik
        ? `${vibStr} → कर्म अनुक्तम् (२.३.२ + १.४.५१ अकथितं च — द्विकर्मक धातु)`
        : `${vibStr} → कर्म अनुक्तम् (२.३.२)`,
    };
  }
  if (vib === 2) {
    if (abhi === 'karma' || abhi === 'bhava') {
      return { sourceId: kriyaNode?.id || null, relation: 'karta', isAbhihita: false, reason: `${vibStr} + ${mm.sa} → कर्ता अनुक्तः (२.३.१८)` };
    }
    return { sourceId: kriyaNode?.id || null, relation: 'karana', isAbhihita: false, reason: `${vibStr} → करणम् (१.४.४२)` };
  }
  if (vib === 3) {
    // २.३.१५ तुमर्थाच्च भाववचनात् / तादर्थ्ये चतुर्थी वाच्या: Purpose/Bhāva nouns in चतुर्थी (पुत्रलाभाय, ज्ञानार्थाय, मोक्षाय, रक्षणाय) = प्रयोजनम् (Purpose), NOT recipient सम्प्रदानम्!
    const isPurposeStem = /(लाभ|अर्थ|प्राप्ति|सिद्धि|रक्षण|ज्ञान|मोक्ष|नाश|दर्शन|पठन|गमन|भोजन|दान|शान्ति|सुख|हित|जय|विजय|फल)$/.test(cand.stem || '');
    if (isPurposeStem) {
      return { sourceId: kriyaNode?.id || null, relation: 'prayojana', isAbhihita: false, reason: `${vibStr} → प्रयोजनम् / तादर्थ्य (२.३.१५ तुमर्थाच्च भाववचनात् / तादर्थ्ये चतुर्थी)` };
    }
    return { sourceId: kriyaNode?.id || null, relation: 'sampradana', isAbhihita: false, reason: `${vibStr} → सम्प्रदानम् (२.३.१३)` };
  }
  if (vib === 4) return { sourceId: kriyaNode?.id || null, relation: 'apadana', isAbhihita: false, reason: `${vibStr} → अपादानम् (२.३.२८)` };
  if (vib === 5) {
    // 1) २.३.६५ / २.३.६६: भाव/कर्तृ कृदन्त (ल्युट्, तृच्, ण्वुल्) takes षष्ठी directly as कर्म (or कर्ता)!
    if (kriyaNode && SHASTHI_KRT_MODES.has(kriyaNode.manifestMode)) {
      const hasTrtiyaKarta = allNodes.some(x =>
        x.role === 'entity' && x.id !== entityNode.id &&
        (x.candidates[x.selectedCandidateIdx]?.vibhakti === 2)
      );
      return {
        sourceId: kriyaNode.id,
        relation: 'karma',
        isAbhihita: false,
        reason: `${vibStr} + ${mm.sa} → कर्म अनुक्तम् (${hasTrtiyaKarta ? '२.३.६६ उभयप्राप्तौ कर्मणि' : '२.३.६५ कर्तृकर्मणोः कृति'})`,
      };
    }
    // 2) २.३.७१ कृत्यानां कर्तरि वा: कृत्य (तव्यत् / अनीयर्) takes optional षष्ठी as अनुक्त कर्ता (e.g. मम कर्तव्यम् / मम कार्यं कर्तव्यम्)!
    if (kriyaNode && KRTYA_MODES.has(kriyaNode.manifestMode)) {
      const hasTrtiyaKarta = allNodes.some(x =>
        x.role === 'entity' && x.id !== entityNode.id &&
        (x.candidates[x.selectedCandidateIdx]?.vibhakti === 2)
      );
      if (!hasTrtiyaKarta) {
        return {
          sourceId: kriyaNode.id,
          relation: 'karta',
          isAbhihita: false,
          reason: `${vibStr} + ${mm.sa} → कर्ता अनुक्तः (२.३.७१ कृत्यानां कर्तरि वा — षष्ठी विकल्पः)`,
        };
      }
    }
    const myPos = allNodes.findIndex(n => n.id === entityNode.id);
    const SUPERLATIVE_DEVA = new Set(['वर', 'प्रवर', 'श्रेष्ठ', 'उत्तम', 'वरिष्ठ', 'अग्र्य', 'मुख्य', 'प्रमुख', 'ज्येष्ठ', 'कनिष्ठ', 'अधम', 'परम']);
    const isSuperlativeDeva = (st) => SUPERLATIVE_DEVA.has(st) || (st && st.length >= 4 && (st.endsWith('तम') || st.endsWith('इष्ठ')));
    const isV6QualifierDeva = (c) => {
      const st = c?.stem || '';
      if (!st || ['जन', 'नर', 'पुरुष', 'मुनि', 'ऋषि', 'कवि', 'देव', 'राजन्', 'सिंह', 'मृग', 'बालक', 'शिष्य', 'मित्र', 'गुरु'].includes(st)) return false;
      if (st.length >= 4 && (st.endsWith('विद्') || st.endsWith('वित्') || st.endsWith('कृत्') || st.endsWith('जित्') || st.endsWith('भृत्') || st.endsWith('ज्ञ'))) return true;
      if (c?.krtId || c?.isKrdanta || ['सुप्त', 'महत्', 'प्रिय', 'साधु', 'सज्जन', 'उत्तम', 'श्रेष्ठ', 'तपस्विन्', 'विद्वस्'].includes(st)) return true;
      return false;
    };
    // 3) Agreeing V6+V6 Visheshana (e.g. वाग्विदां जनानां वरम्, सुप्तस्य सिंहस्य मुखे):
    //    If this V6 entity is a qualifier and another V6 entity in the sentence is a concrete head noun with matching vacana & linga,
    //    attach as समानाधिकरण-विशेषणम् onto the concrete V6 head noun instead of hanging both off varam/mukhe!
    if (isV6QualifierDeva(cand)) {
      const agreeingV6Head = allNodes.find(x => {
        if (x.id === entityNode.id || x.role !== 'entity') return false;
        const xc = x.candidates?.[x.selectedCandidateIdx];
        return xc && xc.vibhakti === 5 && xc.vacana === cand.vacana && (xc.linga === cand.linga || !xc.linga || !cand.linga) && !isV6QualifierDeva(xc);
      });
      if (agreeingV6Head) {
        return {
          sourceId: agreeingV6Head.id,
          relation: 'visheshana',
          isAbhihita: false,
          reason: `${vibStr} समानाधिकरण-विशेषणम् — qualifies ${agreeingV6Head.surface}`,
        };
      }
    }
    // 4) 2.3.41 यतश्च निर्धारणम्: plural V6 group -> superlative noun (वर, श्रेष्ठ, उत्तम...)
    if (cand.vacana === 2) {
      const supHost = allNodes.find(x => x.id !== entityNode.id && x.role === 'entity' && isSuperlativeDeva(x.candidates?.[x.selectedCandidateIdx]?.stem));
      if (supHost) {
        return {
          sourceId: supHost.id,
          relation: 'sambandha',
          subRelation: 'nirdharana',
          isAbhihita: false,
          reason: `${vibStr} → निर्धारण-षष्ठी (२.३.४१ यतश्च निर्धारणम् — on ${supHost.surface})`,
        };
      }
    }
    const nextEnt = allNodes.slice(myPos + 1).find(n => n.role === 'entity' && n.candidates?.[n.selectedCandidateIdx]?.vibhakti !== 5);
    const prevEnt = allNodes.slice(0, myPos).reverse().find(n => n.role === 'entity' && n.candidates?.[n.selectedCandidateIdx]?.vibhakti !== 5);
    const anyOtherEnt = allNodes.slice(myPos + 1).find(n => n.role === 'entity') || allNodes.slice(0, myPos).reverse().find(n => n.role === 'entity');
    const host = nextEnt || prevEnt || anyOtherEnt || kriyaNode;
    return { sourceId: host?.id || null, relation: 'sambandha', isAbhihita: false, reason: `${vibStr} → सम्बन्धः (२.३.५० — on ${host ? host.surface : 'क्रिया'})` };
  }
  if (vib === 6) return { sourceId: kriyaNode?.id || null, relation: 'adhikarana', isAbhihita: false, reason: `${vibStr} → अधिकरणम् (२.३.३६)` };
  return { sourceId: kriyaNode?.id || null, relation: 'sambodhana', isAbhihita: false, reason: `${vibStr} → सम्बोधनम्` };
}

/**
 * Split multi-sentence input into independent Vākya strings on sentence demarcators
 * (।, ॥, ., !, ?, ;, newlines) while respecting quoted citations like "डुकृञ् करणे".
 * Each returned sentence is parsed into its own mutually exclusive semantic graph.
 */
const APADADI_ENCLITICS = new Set(['च', 'वा', 'तु', 'हि', 'नु', 'एव', 'वै', 'खलु']);
const INTERROG_SURFACE_SET = new Set([
  'कः', 'कौ', 'के', 'का', 'काः', 'किम्', 'कानि',
  'कम्', 'कान्', 'काम्', 'केन', 'कया', 'कैः', 'कस्मै', 'कस्यै', 'केभ्यः',
  'कस्मात्', 'कस्याः', 'कस्य', 'कयोः', 'केषाम्', 'कासाम्', 'कस्मिन्', 'कस्याम्', 'केषु', 'कासु',
  'कुतः', 'कुत्र', 'कदा', 'कथम्', 'क्व',
]);

/**
 * Principled 1-Vakya Multi-Interrogative Sub-Clause Partitioner (for Mahavakya complex graphs):
 * Detects K >= 2 coordinated/parallel verbless interrogative sub-clauses INSIDE a single vakya
 * (e.g. Valmiki Ramayana 1.1.2 & 1.1.3, Hitopadesha `alasasya kutaH vidyA avidyasya kutaH Danam`)
 * WITHOUT splitting the input into separate vakyas!
 * Returns K contiguous [startIdx, endIdx) spans over `classified` ONLY if:
 *   (0) ZERO finite Tinanta verbs exist in `classified`,
 *   (1) Each span m = 0..K-1 contains 1 interrogative pada,
 *   (2) Each span contains >= 1 non-interrogative V1 predicate nominal / participle
 *       (preserving Vipsa `kaH kaH paRqitaH` as a single simple clause!),
 *   (3) No span begins with an apadAdi Wackernagel enclitic (`ca/vA/tu/hi/nu/eva`).
 */
function findVerblessInterrogativeSubclauseSpans(classified) {
  const N = classified.length;
  if (N < 4 || classified.some(c => c.type === 'tinanta' || c.type === 'quoted_entity')) return null;

  const qPos = [];
  const isV1Pred = new Array(N).fill(false);
  const isOblique = new Array(N).fill(false);
  for (let i = 0; i < N; i++) {
    const c = classified[i];
    const np = c.norm;
    if (INTERROG_SURFACE_SET.has(np)) {
      qPos.push(i);
      continue;
    }
    if (c.type === 'avyaya' || c.type === 'sub_kriya') continue;
    if (c.type === 'krdanta_candidate') {
      isV1Pred[i] = true;
      continue;
    }
    const cands = analyzeSubanta(c.tok);
    const hasV1 = cands.some(x => x.vibhakti === 0);
    const topVib = cands[0]?.vibhakti;
    if (hasV1 && (topVib === 0 || /(ः|ान्|ी|ा)$/.test(np))) isV1Pred[i] = true;
    else if (topVib !== undefined && topVib >= 1 && topVib <= 6) isOblique[i] = true;
  }
  if (qPos.length < 2) return null;

  const K = qPos.length;
  const sliceScore = (a, b, m) => {
    if (a >= b || APADADI_ENCLITICS.has(classified[a].norm)) return -Infinity;
    const q = qPos[m];
    if (q < a || q >= b) return -Infinity;
    let predCnt = 0;
    for (let j = a; j < b; j++) if (isV1Pred[j]) predCnt++;
    if (predCnt < 1) return -Infinity;
    let sc = 0;
    if (predCnt > 1) sc -= 2.5 * (predCnt - 1);
    if (b < N && isOblique[b]) sc += 1.5;
    if (isV1Pred[b - 1] || (b - 1 > a && classified[b - 1].norm === 'च' && isV1Pred[b - 2])) sc += 1.0;
    return sc;
  };

  const dp = Array.from({ length: K + 1 }, () => new Float64Array(N + 1).fill(-Infinity));
  const nextCut = Array.from({ length: K }, () => new Int32Array(N + 1).fill(-1));
  dp[K][N] = 0;
  for (let m = K - 1; m >= 0; m--) {
    const minA = m === 0 ? 0 : qPos[m - 1] + 1;
    const maxA = qPos[m];
    const minB = m === K - 1 ? N : qPos[m] + 1;
    const maxB = m === K - 1 ? N : qPos[m + 1];
    for (let a = minA; a <= maxA; a++) {
      let best = -Infinity, bestB = -1;
      for (let b = minB; b <= maxB; b++) {
        if (dp[m + 1][b] === -Infinity) continue;
        const s = sliceScore(a, b, m);
        if (s === -Infinity) continue;
        const tot = s + dp[m + 1][b];
        if (tot > best) { best = tot; bestB = b; }
      }
      dp[m][a] = best;
      nextCut[m][a] = bestB;
    }
  }
  if (dp[0][0] === -Infinity) return null;

  const spans = [];
  let cur = 0;
  for (let m = 0; m < K; m++) {
    const nxt = nextCut[m][cur];
    if (nxt <= cur) return null;
    spans.push([cur, nxt]);
    cur = nxt;
  }
  return spans.length === K ? spans : null;
}

export function splitInputIntoVakyas(rawText) {
  const src = String(rawText || '').replace(/[\u200B-\u200D\u2060\uFEFF]+/g, '');
  // Classical Sanskrit Shloka handling: when double-danda (॥) is present, ॥ is the verse boundary
  // while single । and newlines inside a verse are half-verse (ardha-shloka) pauses, NOT sentence breaks!
  // Also strips verse numbers like "॥ १ ॥" or "॥ 1.1 ॥" so shlokas pasted from Gita/Ramayana work directly.
  if (src.includes('॥')) {
    const cleanedSrc = src.replace(/॥\s*[०-९0-9.\-]+\s*॥/g, '॥');
    const verses = [];
    let cur = '';
    let inQuote = false;
    for (let i = 0; i < cleanedSrc.length; i++) {
      const ch = cleanedSrc[i];
      if (ch === '"' || ch === '“' || ch === '”') { inQuote = !inQuote; cur += ch; continue; }
      if (!inQuote && ch === '॥') {
        const joined = cur.replace(/[।\n\r]+/g, ' ').replace(/\s+/g, ' ').trim();
        if (joined && /[^\s।॥,;.!?()\[\]"“”०-९0-9]/.test(joined)) verses.push(joined);
        cur = '';
        continue;
      }
      cur += ch;
    }
    const tail = cur.replace(/[।\n\r]+/g, ' ').replace(/\s+/g, ' ').trim();
    if (tail && /[^\s।॥,;.!?()\[\]"“”०-९0-9]/.test(tail)) verses.push(tail);
    if (verses.length) return verses;
  }

  const parts = [];
  let cur = '';
  let inQuote = false;
  for (let i = 0; i < src.length; i++) {
    const ch = src[i];
    if (ch === '"' || ch === '“' || ch === '”') {
      inQuote = !inQuote;
      cur += ch;
      continue;
    }
    if (!inQuote && (ch === '।' || ch === '॥' || ch === '.' || ch === '!' || ch === '?' || ch === ';' || ch === '\n')) {
      const cleaned = cur.trim();
      if (cleaned && /[^\s।॥,;.!?()\[\]"“”]/.test(cleaned)) {
        parts.push(cleaned);
      }
      cur = '';
      continue;
    }
    cur += ch;
  }
  const tail = cur.trim();
  if (tail && /[^\s।॥,;.!?()\[\]"“”]/.test(tail)) {
    parts.push(tail);
  }
  return parts;
}

export function parseVakyaToGraph(rawText, opts = {}) {
  // Preserve quoted citations like "डुकृञ् करणे" (अनुकरण / उद्धरण) as a single frozen nominal token!
  const rawTokens = [];
  const srcStr = String(rawText || '');
  const tokRe = /["“”]([^"“”]+)["“”]|[^\s।॥,;.!?()\[\]]+/g;
  let m;
  while ((m = tokRe.exec(srcStr)) !== null) {
    if (m[1]) {
      const inner = m[1].trim();
      if (inner) rawTokens.push({ text: `"${inner}"`, isQuoted: true });
    } else {
      const w = normalizeWordDeva(m[0]);
      if (w) rawTokens.push({ text: w, isQuoted: false });
    }
  }
  const tokens = rawTokens.map(t => t.text);

  if (!tokens.length) {
    return { rawText, primaryKriyaId: null, krtyaKartaVib: 2, nodes: [], edges: [] };
  }

  // Pass 0: Deterministic Reverse-Sandhi Padaccheda (Pāṇini 6.1.77 यण्, 6.1.87 गुण, 6.1.88 वृद्धि, 6.1.101 दीर्घ, 6.1.114 हशि च)
  // Splits unambiguous Sandhi-joined pairs like नमाम्यहम् → नमामि + अहम्, भूयो भूयो → भूयः भूयः, नास्ति → न + अस्ति, तत्रैव → तत्र + एव!
  // Fires ONLY on tokens unrecognized by Avyaya / Pronoun / Tiṅanta / Kṛdanta / verified Kośa Subanta, and ONLY when BOTH parts are 100% verified!
  const VOICED_CONS = new Set(['h','y','v','r','l','g','G','j','J','q','Q','d','D','b','B','n','m','R','N','Y']);
  const isVerifiedStandalone = (wDeva) => {
    const nw = normAnusvara(wDeva);
    if (!nw) return false;
    if (lookupGlobalAvyaya(nw)) return 'avyaya';
    if (PRONOUN_REVERSE[nw]) return 'pronoun';
    if (PaniniEngine.lookupTinanta?.(nw)?.length > 0) return 'tinanta';
    if (detectKrdantaRole(nw)) return 'krdanta';
    const subRev = PaniniEngine.lookupSubantaReverse?.(nw);
    if (subRev?.length > 0 && subRev.some(h => h.vibhakti !== 7)) return 'subanta';
    return false;
  };
  const FINITE_VERB_HINT = /(ति|तः|न्ति|सि|थः|थ|मि|वः|मः|ते|न्ते|तु|ताम्|न्ताम्|न्तु|स्व|ध्वम्|ेत|ेरन्|ेत्|ेयुः)$/;
  const CANONICAL_SANDHI_SPLITS = {
    'नास्ति': ['न', 'अस्ति'],
    'नैव': ['न', 'एव'],
    'नेति': ['न', 'इति'],
    'वेति': ['वा', 'इति'],
    'चेति': ['च', 'इति'],
    'नाहम्': ['न', 'अहम्'],
    'मास्तु': ['मा', 'अस्तु'],
  };
  const tryDeterministicSandhiSplit = (tokDeva, nextTokDeva, depth = 0) => {
    const nw = normAnusvara(tokDeva);
    if (CANONICAL_SANDHI_SPLITS[nw]) {
      return CANONICAL_SANDHI_SPLITS[nw].map(t => ({ text: t, isQuoted: false, sandhiFrom: tokDeva }));
    }
    if (isVerifiedStandalone(nw)) return null;
    // Protect live-traced finite Tinantas (e.g. त्रायते, अधितिष्ठति, उपवसति, पाययति, जयते) from bogus Sandhi splitting!
    if (FINITE_VERB_HINT.test(nw) && PaniniEngine.reverseTraceTinantaLive?.(nw)?.length > 0) return null;
    // Also skip if analyzeSubanta finds a verified non-Vocative Kośa stem or valid Samāsa compound (2.1.4 सह सुपा: both parts nominal stems, NEVER subanta+tinanta or pronoun+avyaya!)
    const subCheck = analyzeSubanta(nw);
    const isGenuineNominalSamasa = (stDeva) => {
      if (!stDeva || stDeva.length < 5 || /[ैौ]/.test(stDeva) || /श्च/.test(stDeva)) return false;
      const sam = PaniniEngine.analyzeSamasaAndVyutpatti?.(stDeva);
      if (!sam?.isSamasa || !Array.isArray(sam.parts) || sam.parts.length < 2) return false;
      return sam.parts.every((pt, idx) => {
        const ps = (typeof pt === 'string' ? pt : (pt?.sa || pt?.stem || '')).split('→')[0].trim();
        if (!ps || ps.length < 2 || AVYAYA_MAP[ps]) return false;
        // 2.4.71 सुपो धातुप्रातिपदिकयोः: Purvapada cannot retain an inflected oblique pronoun form (e.g. अस्मिन् in अस्मिन्साम्प्रतम्), nor can Uttarapada be a pure 'a|' Avyaya!
        if (idx === 0 && PRONOUN_REVERSE[ps]) return false;
        const kfPs = lookupKoshaNormalized(ps);
        if (typeof kfPs === 'string' && kfPs.startsWith('a|')) return false;
        if (FINITE_VERB_HINT.test(ps) && (PaniniEngine.lookupTinanta?.(ps)?.length > 0 || PaniniEngine.reverseTraceTinantaLive?.(ps)?.length > 0)) return false;
        return Boolean(kfPs || PaniniEngine.shabdas?.some(x => x.w === ps));
      });
    };
    const startsWithInflectedLocPronoun = /^(अस्मिन्|तस्मिन्|कस्मिन्|यस्मिन्|एतस्मिन्)/.test(nw) && nw.length > 8;
    const hasKnownStem = !startsWithInflectedLocPronoun && subCheck.some(c => c.verified && c.vibhakti !== 7 && (
      c.source === 'subanta-index' || c.source === 'samasa-tail-2.4.26'
      || PaniniEngine.shabdas?.some(x => x.w === c.stem)
      || (lookupKoshaNormalized(c.stem) && !String(lookupKoshaNormalized(c.stem)).startsWith('a|'))
      || isGenuineNominalSamasa(c.stem)
    ));
    if (hasKnownStem) return null;

    const slp = devaToSlp1(nw);
    // Rule A: Visarga-o restoration before voiced consonant (6.1.114 हशि च: को → कः, भूयो → भूयः, रामो → रामः, मातृदेवो → मातृदेवः)
    if (slp.endsWith('o') && nextTokDeva) {
      const nextFirst = devaToSlp1(nextTokDeva)[0];
      if (VOICED_CONS.has(nextFirst)) {
        const visDeva = slp1ToDeva(slp.slice(0, -1) + 'aH');
        const visOk = isVerifiedStandalone(visDeva)
          || analyzeSubanta(visDeva).some(c => c.verified && c.vibhakti !== 7 && (
            PaniniEngine.koshaFull?.[c.stem] || PaniniEngine.shabdas?.some(x => x.w === c.stem)
            || (c.stem && c.stem.length >= 5 && PaniniEngine.analyzeSamasaAndVyutpatti?.(c.stem)?.isSamasa)
          ));
        if (visOk) {
          return [{ text: visDeva, isQuoted: false, sandhiFrom: tokDeva }];
        }
      }
    }
    // Rule B: 2-word Ac / Visarga-Sibilant Sandhi split (6.1.77 यण्, 6.1.101 दीर्घ, 6.1.87 गुण, 6.1.88 वृद्धि, 8.3.34+8.4.40 विसर्ग-श्च/स्त)
    if (slp.length < 4) return null;
    const SPLIT_RULES = [
      // Avagraha Sandhi (6.1.109 एङः पदान्तादति + 6.1.113 अतो रोरप्लुतादप्लुते): सोऽहम् -> सः + अहम्, रामोऽपि -> रामः + अपि, लोकेऽस्मिन् -> लोके + अस्मिन्
      { isAvagraha: true, match: (s, i) => s[i] === "'" && i >= 2 && (s[i - 1] === 'o' || s[i - 1] === 'e'), pairs: (s, i) => s[i - 1] === 'o' ? [[s.slice(0, i - 1) + 'aH', 'a' + s.slice(i + 1)], [s.slice(0, i - 1) + 'o', 'a' + s.slice(i + 1)]] : [[s.slice(0, i), 'a' + s.slice(i + 1)]] },
      // Visarga-Sibilant Sandhi (8.3.34 विसर्जनीयस्य सः + 8.4.40 स्तोः श्चुना श्चुः): समर्थश्च -> समर्थः + च, कश्च -> कः + च, मनस्तु -> मनः + तु (protects कश्चित्/कश्चन!)
      { isVisargaS: true, match: (s, i) => i >= 2 && ((s[i] === 'S' && (s[i + 1] === 'c' || s[i + 1] === 'C') && !/^(cit|cid|cana)$/.test(s.slice(i + 1))) || (s[i] === 's' && (s[i + 1] === 't' || s[i + 1] === 'T'))), pairs: (s, i) => [[s.slice(0, i) + 'H', s.slice(i + 1)]] },
      // Yan (6.1.77): y + vowel -> i + vowel (नमाम्यहम् -> नमामि + अहम्)
      { match: (s, i) => s[i] === 'y' && 'aAiIuUeEoO'.includes(s[i + 1] || ''), pairs: (s, i) => [[s.slice(0, i) + 'i', s.slice(i + 1)], [s.slice(0, i) + 'I', s.slice(i + 1)]] },
      { match: (s, i) => s[i] === 'v' && 'aAiIuUeEoO'.includes(s[i + 1] || ''), pairs: (s, i) => [[s.slice(0, i) + 'u', s.slice(i + 1)], [s.slice(0, i) + 'U', s.slice(i + 1)]] },
      // Savarna-Dirgha (6.1.101): A -> a/A + a/A (नास्ति -> न + अस्ति)
      { match: (s, i) => s[i] === 'A', pairs: (s, i) => [[s.slice(0, i) + 'a', 'a' + s.slice(i + 1)], [s.slice(0, i) + 'A', 'a' + s.slice(i + 1)], [s.slice(0, i) + 'a', 'A' + s.slice(i + 1)]] },
      // Guna (6.1.87): e -> a/A + i/I (नेति -> न + इति), o -> a/A + u/U
      { match: (s, i) => s[i] === 'e', pairs: (s, i) => [[s.slice(0, i) + 'a', 'i' + s.slice(i + 1)], [s.slice(0, i) + 'A', 'i' + s.slice(i + 1)]] },
      { match: (s, i) => s[i] === 'o', pairs: (s, i) => [[s.slice(0, i) + 'a', 'u' + s.slice(i + 1)], [s.slice(0, i) + 'A', 'u' + s.slice(i + 1)]] },
      // Vrddhi (6.1.88): E -> a/A + e (तत्रैव -> तत्र + एव, चैकप्रियदर्शनः -> च + एकप्रियदर्शनः)
      { isVrddhi: true, match: (s, i) => s[i] === 'E', pairs: (s, i) => [[s.slice(0, i) + 'a', 'e' + s.slice(i + 1)], [s.slice(0, i) + 'A', 'e' + s.slice(i + 1)]] },
      // Hal-Ac merge: -m + vowel (सत्यमेव -> सत्यम् + एव, अहमपि -> अहम् + अपि, अमृतमश्नुते -> अमृतम् + अश्नुते) & 8.2.39 -d + vowel -> -t + vowel (उद्धरेदात्मनात्मानम् -> उद्धरेत् + आत्मनात्मानम्, तस्मादेव -> तस्मात् + एव)
      { isHalAcM: true, match: (s, i) => s[i] === 'm' && 'aAiIuUeEoO'.includes(s[i + 1] || ''), pairs: (s, i) => [[s.slice(0, i + 1), s.slice(i + 1)]] },
      { isHalAcD: true, match: (s, i) => s[i] === 'd' && i >= 2 && 'aAiIuUeEoO'.includes(s[i + 1] || ''), pairs: (s, i) => [[s.slice(0, i) + 't', s.slice(i + 1)]] },
      // Hal-Hal samyoga ligature join (अस्मिन्साम्प्रतम् -> अस्मिन् + साम्प्रतम्, वरान्निबोधत -> वरान् + निबोधत): strictly closed-class/verified halanta p1!
      { isHalHal: true, match: (s, i) => 'ntdm'.includes(s[i]) && i >= 2 && Boolean(s[i + 1]) && !'aAiIuUfFxXeEoOHM\''.includes(s[i + 1]), pairs: (s, i) => s[i] === 'd' ? [[s.slice(0, i + 1), s.slice(i + 1)], [s.slice(0, i) + 't', s.slice(i + 1)]] : [[s.slice(0, i + 1), s.slice(i + 1)]] },
      // Visarga-r Sandhi (8.2.66 ससजुषो रुः): -ir/-ur/-er/-or + voiced consonant/vowel (वाल्मीकिर्मुनिपुङ्गवम् -> वाल्मीकिः + मुनिपुङ्गवम्, मुनिर्गच्छति -> मुनिः + गच्छति, पुनरपि -> पुनः + अपि)
      { isVisargaR: true, match: (s, i) => s[i] === 'r' && i >= 2 && ('iIuUeEoO'.includes(s[i - 1]) || /(puna|prAta|anta|bahi)$/.test(s.slice(0, i))) && (VOICED_CONS.has(s[i + 1] || '') || 'aAiIuUeEoO'.includes(s[i + 1] || '')), pairs: (s, i) => [[s.slice(0, i) + 'H', s.slice(i + 1)]] },
    ];
    const isKnownKoshaWord = (stDeva) =>
      Boolean(lookupKoshaNormalized(stDeva) || PaniniEngine.shabdas?.some(x => x.w === stDeva));
    const isKnownKoshaCompoundStem = (stDeva, depthComp = 0) => {
      if (!stDeva || /[ैौ]|श्च/.test(stDeva)) return false;
      if (depthComp >= 1 && isKnownKoshaWord(stDeva)) return true;
      if (PaniniEngine.analyzeSamasaAndVyutpatti?.(stDeva)?.isSamasa) return true;
      if (depthComp >= 3) return false;
      const stSlp = devaToSlp1(stDeva);
      if (stSlp.length < 5) return false;
      for (let cut = 2; cut <= stSlp.length - 3; cut++) {
        const hDeva = slp1ToDeva(stSlp.slice(0, cut));
        if (hDeva.length >= 2 && isKnownKoshaWord(hDeva)) {
          const tDeva = slp1ToDeva(stSlp.slice(cut));
          if (tDeva.length >= 2 && isKnownKoshaCompoundStem(tDeva, depthComp + 1)) return true;
        }
      }
      return false;
    };
    const isVerifiedSandhiPart = (wDeva, allowSamasa = false) => {
      const k = isVerifiedStandalone(wDeva);
      if (k) return k;
      if (FINITE_VERB_HINT.test(wDeva) && PaniniEngine.reverseTraceTinantaLive?.(wDeva)?.length > 0) return 'tinanta';
      if (!allowSamasa) return false;
      const sc = analyzeSubanta(wDeva);
      const ok = sc.some(c => c.verified && c.vibhakti !== 7 && (
        isKnownKoshaWord(c.stem)
        || (c.stem && c.stem.length >= 5 && isKnownKoshaCompoundStem(c.stem))
      ));
      return ok ? 'subanta-verified' : false;
    };
    const validSplits = [];
    for (let i = 1; i < slp.length - 1; i++) {
      for (const rule of SPLIT_RULES) {
        if (!rule.match(slp, i)) continue;
        for (const [p1, p2] of rule.pairs(slp, i)) {
          if (p1.length < 2 || p2.length < 2) continue;
          if (!rule.isVisargaS && !rule.isVrddhi && !rule.isHalHal && slp.length < 5) continue;
          const d1 = slp1ToDeva(p1);
          const d2 = slp1ToDeva(p2);
          // 2.1.4 Compound-Boundary Guard on -m + a/A: NEVER shatter a valid -a stem Purvapada inside a Samasa (e.g. रामगिर्याश्रमेषु -> NOT राम् + अगिर्याश्रमेषु!)
          if (rule.isHalAcM && (slp[i + 1] === 'a' || slp[i + 1] === 'A') && isKnownKoshaWord(slp1ToDeva(slp.slice(0, i + 2)))) {
            const k1Quick = isVerifiedStandalone(d1);
            const k2Quick = isVerifiedStandalone(d2) || (FINITE_VERB_HINT.test(d2) && PaniniEngine.reverseTraceTinantaLive?.(d2)?.length > 0 ? 'tinanta' : false);
            if (k1Quick !== 'pronoun' && k1Quick !== 'avyaya' && !p1.endsWith('tum') && k2Quick !== 'tinanta' && k2Quick !== 'avyaya' && k2Quick !== 'pronoun') {
              continue;
            }
          }
          const allowSam1 = Boolean(rule.isVisargaR || rule.isVisargaS || rule.isAvagraha || rule.isHalAcM);
          const k1 = isVerifiedSandhiPart(d1, allowSam1);
          // 8.2.39 -d + vowel -> -t + vowel requires d1 to be a verified standalone tinanta/pronoun/avyaya/V5-At subanta (never shatters dur- compounds like ज्ञानलवदुर्विदग्धम्!)
          if (rule.isHalAcD && !k1) continue;
          // Hal-Hal samyoga join is strictly restricted to closed-class pronoun/tinanta/tumun p1, OR plural -An/-At subanta before finite tinanta/avyaya/pronoun!
          if (rule.isHalHal) {
            const isClosedHal1 = k1 === 'pronoun' || k1 === 'tinanta' || p1.endsWith('tum');
            const isPluralAnBeforeVerb = p1.length >= 4 && (p1.endsWith('An') || p1.endsWith('At')) && Boolean(isVerifiedSandhiPart(d1, true));
            if (!isClosedHal1 && !isPluralAnBeforeVerb) continue;
          }
          const allowSam2 = allowSam1 || Boolean(rule.isHalAcD) || Boolean(rule.isHalHal) || (rule.isVrddhi && (k1 === 'avyaya' || k1 === 'pronoun'));
          const k2 = isVerifiedSandhiPart(d2, allowSam2);
          if (rule.isHalHal && !(k1 === 'pronoun' || k1 === 'tinanta' || p1.endsWith('tum')) && k2 !== 'tinanta' && k2 !== 'avyaya' && k2 !== 'pronoun') {
            continue;
          }
          const k1IsRealPada = k1 === 'tinanta' || k1 === 'avyaya' || k1 === 'pronoun' || k1 === 'subanta-verified'
            || (k1 === 'subanta' && (PaniniEngine.lookupSubantaReverse?.(d1) || []).some(h => h.vibhakti !== 7));
          const k1AllowsMultiRecurse = Boolean(
            rule.isVisargaS || rule.isAvagraha || rule.isVisargaR
            || k1 === 'avyaya' || k1 === 'pronoun' || k1 === 'tinanta'
          );
          if (k1IsRealPada && k2) {
            const score = (k1 === 'tinanta' ? 5 : 2) + (k2 === 'pronoun' || k2 === 'avyaya' || k2 === 'tinanta' ? 4 : 1);
            validSplits.push({ parts: [d1, d2], score });
          } else if (depth < 3 && k1IsRealPada && !k2 && k1AllowsMultiRecurse && d2.length >= 4) {
            const subRes = tryDeterministicSandhiSplit(d2, nextTokDeva, depth + 1);
            if (subRes && subRes.length >= 2) {
              validSplits.push({ parts: [d1, ...subRes.map(x => x.text)], score: 5 });
            }
          }
        }
      }
    }
    if (!validSplits.length) return null;
    validSplits.sort((a, b) => b.score - a.score);
    const best = validSplits[0];
    return best.parts.map(t => ({ text: t, isQuoted: false, sandhiFrom: tokDeva }));
  };

  const expandedTokens = [];
  for (let ri = 0; ri < rawTokens.length; ri++) {
    const rt = rawTokens[ri];
    if (rt.isQuoted) { expandedTokens.push(rt); continue; }
    const nextTok = rawTokens[ri + 1] && !rawTokens[ri + 1].isQuoted ? rawTokens[ri + 1].text : null;
    const splitRes = tryDeterministicSandhiSplit(rt.text, nextTok);
    if (splitRes) expandedTokens.push(...splitRes);
    else expandedTokens.push(rt);
  }

  // Pass 1: Classify every token (Quoted citation, Tinanta, Live-Vidyut Tinanta, Sub-Kriya, Visheshana Krdanta, Primary Krdanta, Global Avyaya, Entity)
  const classified = expandedTokens.map((rt, i) => {
    const tok = rt.text;
    const norm = rt.isQuoted ? tok : normAnusvara(tok);
    if (rt.isQuoted) return { i, tok, norm, type: 'quoted_entity' };
    // Core Paninian Avyaya particles first; BEFORE dictionary 'a|' fallback, check verbal sub-Kridantas (ktvA/lyap/tumun like मुक्त्वा)!
    if (AVYAYA_MAP[norm]) return { i, tok, norm, type: 'avyaya', avyGloss: AVYAYA_MAP[norm] };
    if (PRONOUN_REVERSE[norm]) return { i, tok, norm, type: 'entity' };
    if (/(त्वा|ट्वा|ध्वा|थ्वा|तुम्|टुम्|धुम्|य)$/.test(norm)) {
      const subKrd = detectKrdantaRole(norm);
      if (subKrd && subKrd.kind === 'sub_kriya') return { i, tok, norm, type: subKrd.kind, krdHit: subKrd.hit };
    }
    const avyGloss = lookupGlobalAvyaya(norm);
    if (avyGloss) return { i, tok, norm, type: 'avyaya', avyGloss };

    // Protect common Subanta -म् nouns (दुग्धम्, विद्याम्) and plural -ाः nouns (शिष्याः) from rare homonymous Lot / Vidhilin Tinantas!
    const bareM = norm.endsWith('म्') ? norm.slice(0, -2) : '';
    const revSubM = bareM ? (PaniniEngine.lookupSubantaReverse?.(norm) || []) : [];
    const isCommonNeutNounM = Boolean(bareM) && (
      revSubM.some(h => h.linga === 'n' && (h.vibhakti === 0 || h.vibhakti === 1))
      || Boolean(PaniniEngine.koshaFull?.[bareM])
    );
    const isCommonFemAccM = Boolean(bareM) && revSubM.some(h => h.linga === 'f' && h.vibhakti === 1 && h.vacana === 0);
    const bareAH = norm.endsWith('ाः') ? norm.slice(0, -2) : '';
    const isCommonNomPlAH = Boolean(bareAH) && (
      Boolean(PaniniEngine.koshaFull?.[bareAH] || PaniniEngine.koshaFull?.[bareAH + 'ा'])
      || Boolean(PaniniEngine.shabdas?.some(x => x.w === bareAH || x.w === bareAH + 'ा'))
      || (PaniniEngine.lookupSubantaReverse?.(norm) || []).some(
        h => (h.linga === 'm' || h.linga === 'f') && h.vibhakti === 0 && h.vacana === 2
      )
    );
    const rawTinHits = PaniniEngine.lookupTinanta(norm);
    const tinHits = (
      (isCommonNeutNounM && rawTinHits.length && rawTinHits.every(h => String(h.lakara || '').toLowerCase() === 'lot'))
      || (isCommonFemAccM && rawTinHits.length && rawTinHits.every(h => ['vidhilin', 'lot'].includes(String(h.lakara || '').toLowerCase()) && h.purusha === 2 && h.vacana === 0))
      || (isCommonNomPlAH && rawTinHits.length && rawTinHits.every(h => ['vidhilin', 'ashirlin'].includes(String(h.lakara || '').toLowerCase()) && h.purusha === 1 && h.vacana === 0))
    ) ? [] : rawTinHits;
    if (tinHits.length > 0) {
      const altKrd = (norm.endsWith('ते') || norm.endsWith('ति')) ? detectKrdantaRole(norm) : null;
      return { i, tok, norm, type: 'tinanta', tinHits, altKrd };
    }

    // Live Vidyut verb lookup for finite verbs outside tinanta_common.json (including 5th/9th-gana अश्नुते, upasarga-sandhi अधीते!)
    if (FINITE_VERB_HINT.test(norm) && typeof PaniniEngine.reverseTraceTinantaLive === 'function') {
      const liveTin = PaniniEngine.reverseTraceTinantaLive(norm);
      if (liveTin.length > 0) {
        const altKrd = (norm.endsWith('ते') || norm.endsWith('ति')) ? detectKrdantaRole(norm) : null;
        return { i, tok, norm, type: 'tinanta', tinHits: liveTin, liveTraced: true, altKrd };
      }
      // Classical / Upanishadic Ārṣa Ātmanepada fallback (e.g. सत्यमेव जयते = जि Lat 3SG Ātmanepada!)
      if (norm.endsWith('ते') && !norm.endsWith('्यते') && !/ीयते$/.test(norm) && norm.length >= 4) {
        const parForm = norm.slice(0, -2) + 'ति';
        const parHits = PaniniEngine.lookupTinanta(parForm);
        if (parHits.length > 0) {
          const atmHits = parHits.map(h => ({ ...h, prayoga: 'Kartari', pada: 'Atmanepada' }));
          const altKrd = detectKrdantaRole(norm);
          return { i, tok, norm, type: 'tinanta', tinHits: atmHits, liveTraced: true, altKrd };
        }
      }
    }

    const krdInfo = detectKrdantaRole(norm);
    if (krdInfo) return { i, tok, norm, type: krdInfo.kind, krdHit: krdInfo.hit };

    return { i, tok, norm, type: 'entity' };
  });

  // Disambiguate Sati-Saptami (2.3.37) cross-POS homographs:
  //   (a) -ते (उदिते = ud+i+kta V7/1 vs archaic Atmanepada Tinanta)
  //   (b) -ति (आगच्छति = A+gam+shatr M/N.7/1 vs Lat 3SG Tinanta, e.g. गुरौ आगच्छति शिष्याः उत्तिष्ठन्ति!)
  // Fires ONLY when another unambiguous finite Tinanta exists AND an agreeing V7 entity exists (and no च/वा verb coordination for -ति)!
  const hasCoordCaOrVa = classified.some(c => c.type === 'avyaya' && (c.norm === 'च' || c.norm === 'वा'));
  const hasAnyV7Entity = classified.some(c => c.type === 'entity' && analyzeSubanta(c.tok).some(sc => sc.vibhakti === 6));
  if (hasAnyV7Entity) {
    const isTeSatiCand = (x) => x.type === 'tinanta' && x.norm.endsWith('ते') && x.altKrd?.hit?.pratyayaId === 'kta'
      && (x.altKrd.hit.krdForms || []).some(f => f.vib === 6);
    const isTiSatiCand = (x) => x.type === 'tinanta' && x.norm.endsWith('ति') && x.altKrd?.hit?.pratyayaId === 'shatr'
      && (x.altKrd.hit.krdForms || []).some(f => f.vib === 6 && f.vac === 0);
    if (classified.some(x => x.type === 'tinanta' && !isTeSatiCand(x))) {
      for (const c of classified) {
        if (isTeSatiCand(c)) {
          c.type = c.altKrd.kind;
          c.krdHit = c.altKrd.hit;
          delete c.tinHits;
        }
      }
    }
    const hasV7SgMNEntity = classified.some(c => c.type === 'entity' && analyzeSubanta(c.tok).some(
      sc => sc.vibhakti === 6 && sc.vacana === 0 && (sc.linga === 'm' || sc.linga === 'n')
    ));
    if (!hasCoordCaOrVa && hasV7SgMNEntity && classified.some(x => x.type === 'tinanta' && !isTiSatiCand(x))) {
      for (const c of classified) {
        if (isTiSatiCand(c)) {
          c.type = c.altKrd.kind;
          c.krdHit = c.altKrd.hit;
          delete c.tinHits;
        }
      }
    }
  }

  // Disambiguate dual-only -तः Tinanta homographs (e.g. हतः = han Lat 3DU vs han+kta m. 1/1 "killed"; असतः = as Lat 3DU vs asat V5/1 "from untruth"):
  // when there is NO dual V1 entity (and NOT >=2 V1 entities coordinated by च, e.g. रामः लक्ष्मणः च गच्छतः!), prefer kta/entity!
  const hasCoordCa = classified.some(c => c.type === 'avyaya' && c.norm === 'च');
  const v1EntCount = classified.filter(c => c.type === 'entity' && analyzeSubanta(c.tok).some(sc => sc.vibhakti === 0)).length;
  const hasAnyDualV1Entity = classified.some(c => c.type === 'entity' && analyzeSubanta(c.tok).some(sc => sc.vibhakti === 0 && sc.vacana === 1))
    || (hasCoordCa && v1EntCount >= 2);
  if (!hasAnyDualV1Entity) {
    for (const c of classified) {
      if (c.type === 'tinanta' && c.norm.endsWith('तः') && c.tinHits?.length && c.tinHits.every(h => h.vacana === 1)) {
        const krd = detectKrdantaRole(c.norm);
        if (krd && krd.hit?.pratyayaId === 'kta') {
          c.type = krd.kind;
          c.krdHit = krd.hit;
          delete c.tinHits;
        } else if (analyzeSubanta(c.norm).some(sc => sc.verified && (sc.vibhakti === 4 || sc.vibhakti === 5) && sc.vacana === 0)) {
          c.type = 'entity';
          delete c.tinHits;
        }
      }
    }
  }

  // If no finite Tinanta was found yet, probe bare-stem Lot 2SG imperatives (व्रज, गमय, पालय, स्मर) without ever hijacking Kośa vocatives (सञ्जय, भारत)!
  if (!classified.some(c => c.type === 'tinanta') && typeof PaniniEngine.reverseTraceTinantaLive === 'function') {
    for (let i = classified.length - 1; i >= 0; i--) {
      const c = classified[i];
      if (c.type !== 'entity') continue;
      if (/(ः|म्|ेन|ेण|ाय|ात्|स्य|े|ैः|ान्|ानि|ाणि|ासु|ेषु|आम्|ाम्|ाः|ी|ू|ौ)$/.test(c.norm)) continue;
      const isRightmost = (i === classified.length - 1);
      if (PaniniEngine.koshaFull?.[c.norm] && !c.norm.endsWith('य') && !isRightmost) continue;
      const liveLot = PaniniEngine.reverseTraceTinantaLive(c.norm);
      if (liveLot.some(h => h.lakara === 'Lot' && h.purusha === 1 && h.vacana === 0)) {
        c.type = 'tinanta';
        c.tinHits = liveLot.filter(h => h.lakara === 'Lot');
        c.liveTraced = true;
        break;
      }
    }
  }

  // Pāṇini 8.1.23 vs 3.3.175 Enclitic `मा` (अस्मद् V2.1 "me") vs Prohibitive `मा` (अव्ययम् "do not"):
  // Reclassify `मा` to `अस्मद्` V2.1 entity ONLY when a णिच्-causative / Dvikarmaka verb (e.g. गमय in असतो मा सद् गमय)
  // lacks another singular animate/pronoun V2 object, OR an indicative (non-Lot/Lun/Vidhilin) active Sakarmaka verb lacks any V2 object!
  if (classified.some(c => c.type === 'avyaya' && c.norm === 'मा')) {
    const tinToks = classified.filter(x => x.type === 'tinanta' && x.tinHits?.length);
    if (tinToks.length > 0) {
      const hasProhibMood = tinToks.some(x => x.tinHits.some(h => ['lot', 'lun', 'vidhilin', 'ashirlin'].includes(String(h.lakara || '').toLowerCase())));
      const hasNicOrDvik = tinToks.some(x => x.tinHits.some(h =>
        (Array.isArray(h.sanadi) && h.sanadi.some(s => ['nic', 'ric'].includes(String(s).toLowerCase())))
        || h.dhatu?.k === 'D'
      ));
      const hasActiveSak = tinToks.some(x => x.tinHits.some(h => h.dhatu?.k !== 'A' && h.prayoga !== 'Karmani' && h.prayoga !== 'Bhave'));
      const otherEnts = classified.filter(x => x.norm !== 'मा' && x.type === 'entity');
      const hasOtherAnimV2Sg = otherEnts.some(x => {
        if (PRONOUN_REVERSE[x.norm]?.some(p => p.vib === 1)) return true;
        const cs = analyzeSubanta(x.tok);
        return cs.some(sc => sc.vibhakti === 1 && sc.vacana === 0 && sc.linga !== 'n' && sc.verified);
      });
      const hasOtherAnyV2 = otherEnts.some(x => analyzeSubanta(x.tok).some(sc => sc.vibhakti === 1));
      if ((hasNicOrDvik && !hasOtherAnimV2Sg) || (hasActiveSak && !hasProhibMood && !hasOtherAnyV2)) {
        for (const c of classified) {
          if (c.type === 'avyaya' && c.norm === 'मा') {
            c.type = 'entity';
            delete c.avyGloss;
          }
        }
      }
    }
  }

  // Unified 1-Vakya Mahavakya Complex Graph Construction for K >= 2 Parallel Interrogative Clauses:
  // Keeps ALL nodes inside ONE single connected 1-vakya graph (k1..k_{K-1}: kriya.sub { clause: sub }
  // linked via k_K -[ext:samuccaya]-> k_m to k_K: kriya.primary — NEVER shatters into K separate vakyas!).
  if (!opts?._isSubclauseInternal) {
    const subSpans = findVerblessInterrogativeSubclauseSpans(classified);
    if (subSpans && subSpans.length >= 2) {
      const K = subSpans.length;
      const subGraphs = subSpans.map(([a, b]) => {
        const subTxt = classified.slice(a, b).map(x => x.tok).join(' ');
        return parseVakyaToGraph(subTxt, { _isSubclauseInternal: true });
      });
      const mergedNodes = [];
      const mergedEdges = [];
      const clauseNodeGroups = [];
      const subKriyaIds = [];
      let mainPrimaryId = null;
      let surfCounter = 0;
      let copCounter = 1;
      let eCounter = 0;

      for (let m = 0; m < K; m++) {
        const sg = subGraphs[m];
        const isLast = (m === K - 1);
        const idRemap = new Map();
        const grpIds = [];

        for (const sn of sg.nodes) {
          let newId;
          if (sn.isVirtual) {
            newId = isLast ? 'n_copula' : `n_copula_${copCounter++}`;
          } else {
            newId = `n${surfCounter++}`;
          }
          idRemap.set(sn.id, newId);
          const cloned = { ...sn, id: newId };
          if (sn.isVirtual) {
            cloned.isClauseCopula = true;
            cloned.virtualMode = cloned.virtualMode || 'nitya_adhyahara';
          }
          if (sn.id === sg.primaryKriyaId) {
            if (isLast) {
              cloned.kriyaRole = 'primary';
              mainPrimaryId = newId;
            } else {
              cloned.kriyaRole = 'sub';
              cloned.isSubClauseTinanta = true;
              cloned.isCoordinatedSubClause = true;
              subKriyaIds.push(newId);
            }
          }
          mergedNodes.push(cloned);
          grpIds.push(newId);
        }
        clauseNodeGroups.push(grpIds);

        for (const se of sg.edges) {
          const sNew = idRemap.get(se.sourceId);
          const tNew = idRemap.get(se.targetId);
          if (!sNew || !tNew) continue;
          mergedEdges.push({
            ...se,
            id: `e${eCounter++}`,
            sourceId: sNew,
            targetId: tNew,
          });
        }
      }

      if (mainPrimaryId) {
        for (const skId of subKriyaIds) {
          mergedEdges.push({
            id: `e${eCounter++}`,
            sourceId: mainPrimaryId,
            targetId: skId,
            relation: 'ext:samuccaya',
            isAbhihita: false,
            source: 'inferred',
            reason: 'समुच्चित-उपवाक्यम् (Coordinated sub-clause in 1-Vakya Mahāvākya)',
          });
        }
      }

      const complexGraph = {
        rawText,
        primaryKriyaId: mainPrimaryId,
        krtyaKartaVib: 2,
        nodes: mergedNodes,
        edges: mergedEdges,
        _clauseNodeGroups: clauseNodeGroups,
        _samuccayaSubKriyaIds: subKriyaIds,
      };
      complexGraph.grammarWarnings = detectGrammarWarnings(complexGraph);
      return complexGraph;
    }
  }

  // Determine Primary Kriyā: prefer rightmost Tiṅanta; else rightmost krdanta_candidate; else verb heuristic; else Virtual Copula [अस्ति] Adhyāhāra!
  let primaryIdx = -1;
  let needVirtualCopula = false;
  for (let i = classified.length - 1; i >= 0; i--) {
    if (classified[i].type === 'tinanta') { primaryIdx = i; break; }
  }
  if (primaryIdx === -1) {
    // Rank 0-Tinanta finite-predicate Kridantas by Paninian predicate priority (order-invariant across permutations!):
    // ktavatu (5) > tavyat/aniyar (4) > kta (3) > yat/nyat/kyap (2) > lyut (1)
    const KRT_PRED_PRIO = { ktavatu: 5, tavyat: 4, aniyar: 4, kta: 3, yat: 2, nyat: 2, kyap: 2, lyut: 1 };
    let bestPrio = -1;
    for (let i = classified.length - 1; i >= 0; i--) {
      if (classified[i].type === 'krdanta_candidate') {
        const pid = classified[i].krdHit?.pratyayaId || '';
        const pr = KRT_PRED_PRIO[pid] ?? 1;
        if (pr > bestPrio) { bestPrio = pr; primaryIdx = i; }
      }
    }
  }
  if (primaryIdx === -1) {
    const VERB_END = /(ति|न्ति|सि|थ|मि|ते|एते|न्ते|तु|ताम्|न्ताम्|न्तु|एत्|स्व|ध्वम्)$/;
    for (let i = classified.length - 1; i >= 0; i--) {
      if (classified[i].type === 'entity' && classified[i].norm.length >= 4 && !PRONOUN_REVERSE[classified[i].norm] && VERB_END.test(classified[i].tok)) { primaryIdx = i; break; }
    }
    if (primaryIdx === -1) {
      needVirtualCopula = true;
    }
  }

  // Detect mid-sentence इति embedded clause (e.g. रात्रिभोजनं सिद्धम् इति अत्र ज्ञायताम् / रामः वनं गच्छति इति सीता जानाति)
  const itiIdx = classified.findIndex((c, idx) => c.type === 'avyaya' && c.norm === 'इति' && idx >= 1 && primaryIdx > idx);
  let itiInnerKriyaIdx = -1;
  if (itiIdx !== -1) {
    for (let i = itiIdx - 1; i >= 0; i--) {
      if (classified[i].type === 'tinanta') { itiInnerKriyaIdx = i; break; }
    }
    if (itiInnerKriyaIdx === -1) {
      for (let i = itiIdx - 1; i >= 0; i--) {
        if (classified[i].type === 'krdanta_candidate') { itiInnerKriyaIdx = i; break; }
      }
    }
  }

  // Pass 2: Construct Graph Nodes
  // Helper to check if a non-primary क्त / शतृँ / शानच् participle in सप्तमी has a matching सप्तमी partner (सति-सप्तमी २.३.३७!)
  const hasFiniteTinanta = classified.some(x => x.type === 'tinanta');
  const hasAdjacentSaptami = (idx, krdForms) => {
    const sapForm = (krdForms || []).find(f => f.vib === 6);
    if (!sapForm) return null;
    const matchesSap = (nb) => {
      if (!nb) return false;
      if (nb.type === 'entity') {
        const cands = analyzeSubanta(nb.tok);
        return cands.some(sc => sc.vibhakti === 6 && sc.vacana === sapForm.vac);
      }
      if ((nb.type === 'krdanta_candidate' || nb.type === 'visheshana_krdanta') && nb.krdHit?.krdForms) {
        return nb.krdHit.krdForms.some(f => f.vib === 6 && f.vac === sapForm.vac);
      }
      return false;
    };
    const neighbors = [classified[idx + 1], classified[idx - 1], classified[idx + 2], classified[idx - 2]].filter(Boolean);
    for (const nb of neighbors) {
      if (matchesSap(nb)) return sapForm;
    }
    // Free-word-order fallback: when a finite Tiṅanta anchors the main clause, scan all other tokens for the Saptamī partner!
    if (hasFiniteTinanta) {
      for (let j = 0; j < classified.length; j++) {
        if (j === idx || j === primaryIdx) continue;
        if (matchesSap(classified[j])) return sapForm;
      }
    }
    return null;
  };

  // Pre-check whether sentence genuinely contains a तृतीया entity (check top-ranked candidate, NOT buried low-score parses like सीता-पुं.!)
  const sentenceHasTrtiya = classified.some((c, idx) => {
    if (idx === primaryIdx || c.type !== 'entity') return false;
    const cands = analyzeSubanta(c.tok);
    return cands.length > 0 && cands[0].vibhakti === 2;
  });

  const nodes = classified.map((c, i) => {
    const id = 'n' + i;
    if (i === primaryIdx) {
      if (c.type === 'krdanta_candidate' && c.krdHit) {
        let primaryHit = c.krdHit;
        if (primaryHit.pratyayaId === 'kta' && sentenceHasTrtiya && primaryHit.dhatu?.k === 'A' && Array.isArray(primaryHit.altHits)) {
          const sakAlt = primaryHit.altHits.find(a => a.dhatu && a.dhatu.k !== 'A' && a.dhatu.r === primaryHit.dhatu.r);
          if (sakAlt) primaryHit = { ...primaryHit, dhatu: sakAlt.dhatu, prefix: sakAlt.prefix || '' };
        }
        const pid = primaryHit.pratyayaId;
        const modeMap = { ktavatu: 'krt_ktavatu', kta: 'krt_kta', tavyat: 'krt_tavyat', aniyar: 'krt_aniyar', lyut: 'krt_lyut' };
        let mKey = modeMap[pid] || 'krt_kta';
        if (pid === 'kta' && isKtaKartariDhatu(primaryHit.dhatu) && !sentenceHasTrtiya) {
          mKey = 'krt_kta_kartr';
        }
        const primaryKrdForms = primaryHit.krdForms || [];
        return {
          id, surface: c.tok, norm: c.norm, role: 'kriya', kriyaRole: 'primary',
          manifestMode: mKey,
          dhatu: primaryHit.dhatu,
          lakara: 'Lat',
          prefix: primaryHit.prefix || '',
          padaFilter: '',
          purusha: 0, vacana: 0,
          krdLinga: primaryKrdForms[0]?.linga || (c.norm.endsWith('म्') ? 'n' : (c.norm.endsWith('ा') || c.norm.endsWith('ी') ? 'f' : 'm')),
          krdVac: primaryKrdForms[0]?.vac ?? 0,
          altDhatuHits: primaryHit.altHits || [],
          kriyaCandidates: [{ dhatu: primaryHit.dhatu, lakara: 'Lat', prayoga: (mKey === 'krt_ktavatu' || mKey === 'krt_kta_kartr') ? 'Kartari' : 'Karmani', purusha: 0, vacana: 0 }],
          selectedKriyaIdx: 0,
          ...(() => {
            const cands = analyzeSubanta(c.tok);
            const v1Idx = cands.findIndex(x => x.vibhakti === 0);
            return { candidates: cands, selectedCandidateIdx: v1Idx >= 0 ? v1Idx : 0 };
          })(),
          userOverriddenMorph: false,
        };
      }
      const hasTin = !!(c.tinHits && c.tinHits.length);
      const isPassiveSurface = /यते$|येते$|यन्ते$|यसे$|येथे$|यध्वे$|ये$|यावहे$|यामहे$/.test(c.norm);
      const kc = hasTin
        ? c.tinHits
        : [{ dhatu: null, lakara: 'Lat', prayoga: isPassiveSurface ? 'Karmani' : 'Kartari', purusha: 0, vacana: 0, prefix: '' }];
      const k0 = kc[0];
      const mKey = k0.prayoga === 'Karmani' ? 'tin_karmani' : (k0.prayoga === 'Bhave' ? 'tin_bhave' : 'tin_kartari');
      const inferVidyutPadaFilter = (hit, normSurf) => {
        if (!hit || hit.prayoga !== 'Kartari' || !hit.dhatu || !PaniniEngine.vidyut) return '';
        try {
          const pur = hit.purusha || 0, vac = hit.vacana || 0;
          const baseOpts = { lakara: hit.lakara || 'Lat', prayoga: 'Kartari', sanadi: hit.sanadi || [], prefixes: splitPrefixes(hit.prefix) };
          const both = PaniniEngine.deriveTinantaTable(hit.dhatu, { ...baseOpts, pada: null })?.[pur]?.[vac] || [];
          const nonTat0 = both.find(x => !/ता[त्द्]$/.test(x.deva)) || both[0];
          if (nonTat0 && wordsEquivalent(nonTat0.deva, normSurf)) return '';
          for (const pd of ['Parasmaipada', 'Atmanepada']) {
            const pCell = PaniniEngine.deriveTinantaTable(hit.dhatu, { ...baseOpts, pada: pd })?.[pur]?.[vac] || [];
            if (pCell.some(x => wordsEquivalent(x.deva, normSurf))) return pd;
          }
        } catch (_) {}
        return hit.pada || '';
      };
      return {
        id, surface: c.tok, norm: c.norm, role: 'kriya', kriyaRole: 'primary',
        manifestMode: mKey,
        dhatu: k0.dhatu,
        lakara: k0.lakara || 'Lat',
        prefix: k0.prefix || '',
        sanadiChain: k0.sanadi || [],
        padaFilter: inferVidyutPadaFilter(k0, c.norm),
        purusha: k0.purusha || 0,
        vacana: k0.vacana || 0,
        kriyaCandidates: hasTin ? kc : [],
        selectedKriyaIdx: 0,
        candidates: [], selectedCandidateIdx: 0,
        userOverriddenMorph: false,
      };
    }

    // Embedded इति-clause inner Kriyā (e.g. सिद्धम् in रात्रिभोजनं सिद्धम् इति अत्र ज्ञायताम्, or गच्छति in रामः वनं गच्छति इति सीता जानाति)
    if (i === itiInnerKriyaIdx) {
      if (c.type === 'tinanta' && c.tinHits?.length) {
        const k0 = c.tinHits[0];
        const mKey = k0.prayoga === 'Karmani' ? 'tin_karmani' : (k0.prayoga === 'Bhave' ? 'tin_bhave' : 'tin_kartari');
        return {
          id, surface: c.tok, norm: c.norm, role: 'kriya', kriyaRole: 'sub', isItiClause: true,
          manifestMode: mKey, dhatu: k0.dhatu, lakara: k0.lakara || 'Lat', prefix: k0.prefix || '',
          padaFilter: '', purusha: k0.purusha || 0, vacana: k0.vacana || 0,
          kriyaCandidates: c.tinHits, selectedKriyaIdx: 0,
          candidates: [], selectedCandidateIdx: 0, userOverriddenMorph: false,
        };
      }
      if (c.type === 'krdanta_candidate' && c.krdHit) {
        const pid = c.krdHit.pratyayaId;
        const modeMap = { ktavatu: 'krt_ktavatu', kta: 'krt_kta', tavyat: 'krt_tavyat', aniyar: 'krt_aniyar', lyut: 'krt_lyut' };
        let mKey = modeMap[pid] || 'krt_kta';
        if (pid === 'kta' && isKtaKartariDhatu(c.krdHit.dhatu)) mKey = 'krt_kta_kartr';
        const kForms = c.krdHit.krdForms || [];
        return {
          id, surface: c.tok, norm: c.norm, role: 'kriya', kriyaRole: 'sub', isItiClause: true,
          manifestMode: mKey, dhatu: c.krdHit.dhatu, lakara: 'Lat', prefix: c.krdHit.prefix || '',
          padaFilter: '', purusha: 0, vacana: 0,
          krdLinga: kForms[0]?.linga || (c.norm.endsWith('म्') ? 'n' : 'm'),
          krdVac: kForms[0]?.vac ?? 0,
          altDhatuHits: c.krdHit.altHits || [],
          kriyaCandidates: [{ dhatu: c.krdHit.dhatu, lakara: 'Lat', prayoga: (mKey === 'krt_ktavatu' || mKey === 'krt_kta_kartr') ? 'Kartari' : 'Karmani', purusha: 0, vacana: 0 }],
          selectedKriyaIdx: 0, candidates: analyzeSubanta(c.tok), selectedCandidateIdx: 0, userOverriddenMorph: false,
        };
      }
    }

    // Correlative / Subordinate finite Tiṅanta clause (e.g. यः पठति सः जानाति, यदि वृष्टिः भवति तर्हि सस्यं वर्धते)
    if (c.type === 'tinanta' && c.tinHits?.length) {
      const k0 = c.tinHits[0];
      const mKey = k0.prayoga === 'Karmani' ? 'tin_karmani' : (k0.prayoga === 'Bhave' ? 'tin_bhave' : 'tin_kartari');
      let subPadaFilter = '';
      if (k0.prayoga === 'Kartari' && k0.dhatu && PaniniEngine.vidyut) {
        try {
          const pur = k0.purusha || 0, vac = k0.vacana || 0;
          const baseOpts = { lakara: k0.lakara || 'Lat', prayoga: 'Kartari', sanadi: k0.sanadi || [], prefixes: splitPrefixes(k0.prefix) };
          const both = PaniniEngine.deriveTinantaTable(k0.dhatu, { ...baseOpts, pada: null })?.[pur]?.[vac] || [];
          const nonTat0 = both.find(x => !/ता[त्द्]$/.test(x.deva)) || both[0];
          if (!nonTat0 || !wordsEquivalent(nonTat0.deva, c.norm)) {
            for (const pd of ['Parasmaipada', 'Atmanepada']) {
              const pCell = PaniniEngine.deriveTinantaTable(k0.dhatu, { ...baseOpts, pada: pd })?.[pur]?.[vac] || [];
              if (pCell.some(x => wordsEquivalent(x.deva, c.norm))) { subPadaFilter = pd; break; }
            }
          }
        } catch (_) {}
      }
      return {
        id, surface: c.tok, norm: c.norm, role: 'kriya', kriyaRole: 'sub', isSubClauseTinanta: true,
        manifestMode: mKey, dhatu: k0.dhatu, lakara: k0.lakara || 'Lat', prefix: k0.prefix || '',
        sanadiChain: k0.sanadi || [],
        padaFilter: subPadaFilter,
        purusha: k0.purusha || 0, vacana: k0.vacana || 0,
        kriyaCandidates: c.tinHits, selectedKriyaIdx: 0,
        candidates: [], selectedCandidateIdx: 0, userOverriddenMorph: false,
      };
    }

    // सति-सप्तमी (२.३.३७ यस्य च भावेन भावलक्षणम्): non-primary क्त in सप्तमी paired with a सप्तमी subject/object (e.g. चित्रकूटं गते रामे ... जगाम)
    if (c.type === 'krdanta_candidate' && c.krdHit && c.krdHit.pratyayaId === 'kta') {
      const sapMatch = hasAdjacentSaptami(i, c.krdHit.krdForms);
      if (sapMatch) {
        // When no V3 Karta exists in the sentence, prefer a Panini 3.4.72 active kta hit (e.g. उद्+इ उदिते "risen" over वद् उदिते "spoken")!
        let useHit = c.krdHit;
        if (!sentenceHasTrtiya && !isKtaKartariDhatu(useHit.dhatu) && Array.isArray(c.krdHit.altHits)) {
          const kartariAlt = c.krdHit.altHits.find(h => isKtaKartariDhatu(h.dhatu));
          if (kartariAlt) useHit = { ...c.krdHit, dhatu: kartariAlt.dhatu, prefix: kartariAlt.prefix || '' };
        }
        const mKey = isKtaKartariDhatu(useHit.dhatu) ? 'sati_kta_kartr' : 'sati_kta_karma';
        return {
          id, surface: c.tok, norm: c.norm, role: 'kriya', kriyaRole: 'sub',
          manifestMode: mKey,
          dhatu: useHit.dhatu,
          lakara: 'Lat',
          prefix: useHit.prefix || '',
          padaFilter: '',
          purusha: 0, vacana: 0,
          krdVib: 6,
          krdVac: sapMatch.vac,
          krdLinga: sapMatch.linga,
          altDhatuHits: c.krdHit.altHits || [],
          kriyaCandidates: [{ dhatu: useHit.dhatu, lakara: 'Lat', prayoga: mKey === 'sati_kta_kartr' ? 'Kartari' : 'Karmani', purusha: 0, vacana: 0 }],
          selectedKriyaIdx: 0,
          candidates: analyzeSubanta(c.tok), selectedCandidateIdx: 0,
          userOverriddenMorph: false,
        };
      }
    }

    if (c.type === 'sub_kriya' && c.krdHit) {
      const mKey = c.krdHit.pratyayaId === 'lyap' ? 'sub_lyap' : (c.krdHit.pratyayaId === 'tumun' ? 'sub_tumun' : 'sub_ktva');
      return {
        id, surface: c.tok, norm: c.norm, role: 'kriya', kriyaRole: 'sub',
        manifestMode: mKey,
        dhatu: c.krdHit.dhatu,
        lakara: 'Lat',
        prefix: c.krdHit.prefix || (mKey === 'sub_lyap' ? 'pra' : ''),
        padaFilter: '',
        purusha: 0, vacana: 0,
        altDhatuHits: c.krdHit.altHits || [],
        kriyaCandidates: [{ dhatu: c.krdHit.dhatu, lakara: 'Lat', prayoga: 'Kartari', purusha: 0, vacana: 0 }],
        selectedKriyaIdx: 0,
        candidates: [], selectedCandidateIdx: 0,
        userOverriddenMorph: false,
      };
    }

    if (c.type === 'visheshana_krdanta' && c.krdHit) {
      // सति-सप्तमी शतृँ / शानच् (२.३.३७): e.g. सति (अस्+शतृँ 7/1), गच्छति, वर्तमाने!
      if (c.krdHit.pratyayaId === 'shatr' || c.krdHit.pratyayaId === 'shanach') {
        const isCanonicalSati = c.norm === 'सति' && c.krdHit.dhatu?.c === '02.0060';
        const sapForm = (c.krdHit.krdForms || []).find(f => f.vib === 6);
        const sapMatch = sapForm && (isCanonicalSati || hasAdjacentSaptami(i, c.krdHit.krdForms));
        if (sapMatch) {
          const mKey = c.krdHit.pratyayaId === 'shanach' ? 'sati_shanach' : 'sati_shatr';
          return {
            id, surface: c.tok, norm: c.norm, role: 'kriya', kriyaRole: 'sub',
            manifestMode: mKey,
            dhatu: c.krdHit.dhatu,
            lakara: 'Lat',
            prefix: c.krdHit.prefix || '',
            padaFilter: '',
            purusha: 0, vacana: 0,
            krdVib: 6,
            krdVac: sapForm.vac,
            krdLinga: sapForm.linga,
            altDhatuHits: c.krdHit.altHits || [],
            kriyaCandidates: [{ dhatu: c.krdHit.dhatu, lakara: 'Lat', prayoga: 'Kartari', purusha: 0, vacana: 0 }],
            selectedKriyaIdx: 0,
            candidates: analyzeSubanta(c.tok), selectedCandidateIdx: 0,
            userOverriddenMorph: false,
          };
        }
      }
      const vModeMap = { trch: 'vish_trch', nvul: 'vish_nvul', shanach: 'vish_shanach', shatr: 'vish_shatr' };
      const mKey = vModeMap[c.krdHit.pratyayaId] || 'vish_shatr';
      const allKForms = c.krdHit.krdForms || [];
      let chosenKF = allKForms[0] || null;
      if (allKForms.length > 1) {
        const matchKF = allKForms.find(kf =>
          classified.some((oc, oi) => oi !== i && oc.type === 'entity' && analyzeSubanta(oc.tok).some(
            sc => sc.linga === kf.linga && sc.vibhakti === kf.vib && sc.vacana === kf.vac
          ))
        );
        if (matchKF) chosenKF = matchKF;
      }
      return {
        id, surface: c.tok, norm: c.norm, role: 'kriya', kriyaRole: 'visheshana',
        manifestMode: mKey,
        dhatu: c.krdHit.dhatu,
        lakara: 'Lat',
        prefix: c.krdHit.prefix || '',
        padaFilter: '',
        purusha: 0, vacana: 0,
        krdLinga: chosenKF?.linga ?? c.krdHit.krdLinga ?? 'm',
        krdVib: chosenKF?.vib ?? c.krdHit.krdVib,
        krdVac: chosenKF?.vac ?? c.krdHit.krdVac,
        krdForms: allKForms,
        altDhatuHits: c.krdHit.altHits || [],
        kriyaCandidates: [{ dhatu: c.krdHit.dhatu, lakara: 'Lat', prayoga: 'Kartari', purusha: 0, vacana: 0 }],
        selectedKriyaIdx: 0,
        candidates: analyzeSubanta(c.tok), selectedCandidateIdx: 0,
        userOverriddenMorph: false,
      };
    }

    if (c.type === 'quoted_entity') {
      return {
        id, surface: c.tok, norm: c.norm, role: 'entity', isQuoted: true,
        candidates: [{ stem: c.tok, linga: 'n', vibhakti: 0, vacana: 0, verified: true, source: 'quote', label: `${c.tok} (उद्धरणम् • प्रथमा एक.)` }],
        selectedCandidateIdx: 0, userOverriddenMorph: true,
      };
    }

    if (c.type === 'avyaya') {
      return {
        id, surface: c.tok, norm: c.norm, role: 'avyaya', avyayaGloss: c.avyGloss || AVYAYA_MAP[c.norm] || 'अव्ययम्',
        candidates: [], selectedCandidateIdx: 0, userOverriddenMorph: false,
      };
    }

    return {
      id, surface: c.tok, norm: c.norm, role: 'entity',
      candidates: analyzeSubanta(c.tok), selectedCandidateIdx: 0, userOverriddenMorph: false,
    };
  });

  // Synthesize Virtual Copula Adhyāhāra node ([अस्ति]/[अस्मि]/[असि] via 1.4.105-108) for verbless sentences
  if (needVirtualCopula) {
    const asDhatu = PaniniEngine.dhatus ? PaniniEngine.dhatus.find(d => d.c === '02.0060') : null;
    let copPur = 0, copVac = 0;
    for (const nd of nodes) {
      if (nd.role !== 'entity' || !nd.candidates?.length) continue;
      const cAsm = nd.candidates.find(x => x.vibhakti === 0 && (x.stem === 'अस्मद्' || x.stem === 'asmad'));
      if (cAsm) { copPur = 2; copVac = cAsm.vacana ?? 0; break; }
      const cYuz = nd.candidates.find(x => x.vibhakti === 0 && (x.stem === 'युष्मद्' || x.stem === 'yuzmad'));
      if (cYuz) { copPur = 1; copVac = cYuz.vacana ?? 0; break; }
    }
    const COP_SURF = [
      ['[अस्ति]', '[स्तः]', '[सन्ति]'],
      ['[असि]', '[स्थः]', '[स्थ]'],
      ['[अस्मि]', '[स्वः]', '[स्मः]'],
    ];
    const copSurf = COP_SURF[copPur]?.[copVac] || '[अस्ति]';
    const copNorm = copSurf.replace(/^\[|\]$/g, '');
    primaryIdx = nodes.length;
    nodes.push({
      id: 'n_copula', surface: copSurf, norm: copNorm, role: 'kriya', kriyaRole: 'primary', isVirtual: true,
      manifestMode: 'tin_kartari', dhatu: asDhatu, lakara: 'Lat', prefix: '', padaFilter: '',
      purusha: copPur, vacana: copVac, kriyaCandidates: [], selectedKriyaIdx: 0, candidates: [], selectedCandidateIdx: 0,
      userOverriddenMorph: false,
    });
  }

  const primaryKriya = nodes[primaryIdx];
  const primaryMM = getManifestMeta(primaryKriya.manifestMode);

  // Pass 3: Context-aware Subanta ambiguity resolution
  const verbVac = primaryKriya.vacana || 0;
  const hasClearPrathama = nodes.some(n =>
    n.role === 'entity' && n.candidates.length > 0 &&
    n.candidates.some(c => c.vibhakti === 0 && c.vacana === verbVac) &&
    !n.candidates.some(c => c.vibhakti === 1 || c.vibhakti === 6)
  );
  for (let ni = 0; ni < nodes.length; ni++) {
    const n = nodes[ni];
    if (n.role !== 'entity' || n.candidates.length < 2) continue;
    const idxNomAgree = n.candidates.findIndex(c => c.vibhakti === 0 && c.vacana === verbVac);
    const idxAcc = n.candidates.findIndex(c => c.vibhakti === 1);
    const idxDat = n.candidates.findIndex(c => c.vibhakti === 3);
    const idxLoc = n.candidates.findIndex(c => c.vibhakti === 6);

    // Check if this entity sits inside a sub-kriyā / viśeṣaṇa clause (followed by sub/visheshana kriyā before primary)
    let nextKriya = null;
    for (let j = ni + 1; j < nodes.length; j++) {
      if (nodes[j].role === 'kriya') { nextKriya = nodes[j]; break; }
    }
    const beforeSubKriya = nextKriya && (nextKriya.kriyaRole === 'sub' || nextKriya.kriyaRole === 'visheshana');

    if (n.norm.endsWith('े') && idxLoc !== -1 && (hasClearPrathama || verbVac !== 1)) {
      n.selectedCandidateIdx = idxLoc;
    } else if (beforeSubKriya && idxAcc !== -1) {
      // e.g. रावणम् before हत्वा, भोजनम् before कृत्वा, पुस्तकम् before पठितुम् → द्वितीया कर्म of the sub-kriyā!
      n.selectedCandidateIdx = idxAcc;
    } else if (primaryMM.abhi === 'karta' && hasClearPrathama && idxAcc !== -1 && n.candidates.some(c => c.vibhakti === 0)) {
      n.selectedCandidateIdx = idxAcc;
    } else if (primaryMM.abhi === 'karta' && idxNomAgree === -1 && idxAcc !== -1 && n.candidates[0].vibhakti === 0) {
      n.selectedCandidateIdx = idxAcc;
    } else if (primaryMM.abhi === 'karma' && !hasClearPrathama && idxNomAgree !== -1) {
      n.selectedCandidateIdx = idxNomAgree;
    } else if (primaryKriya.dhatu && primaryKriya.dhatu.r === 'दा' && idxDat !== -1) {
      n.selectedCandidateIdx = idxDat;
    }
  }

  // Pass 4: Build Multi-Kriyā + Entity Semantic Edges!
  // Clause-scoping rule for multi-kriyā sentences:
  //   An अनुक्त entity (like द्वितीया कर्म `भोजनम्` right before `कृत्वा`, or `पुस्तकम्` before `पठितुम्`,
  //   or `पाठम्` before `पठन्`) attaches to the nearest following sub-kriyā / viśeṣaṇa-kriyā if one exists!
  //   Meanwhile, the shared अभिहित कर्ता (`बालकः`, `रामः`) links to Primary Kriyā (★) AND sub-kriyās!
  const edges = [];
  let eid = 0;
  const pushEdge = (sourceId, targetId, relation, isAbhihita, reason, subRelation) => {
    const edgeObj = { id: 'e' + (eid++), sourceId, targetId, relation, isAbhihita, source: 'inferred', reason };
    if (subRelation) edgeObj.subRelation = subRelation;
    edges.push(edgeObj);
  };

  // First connect sub-kriyās & viśeṣaṇa-kṛdantas!
  const subKriyas = nodes.filter(n => n.role === 'kriya' && n.kriyaRole === 'sub');
  const vishKriyas = nodes.filter(n => n.role === 'kriya' && n.kriyaRole === 'visheshana');
  const satiHandledEntities = new Set();
  const upapadaHandledEntities = new Set();
  const itiHandledNodes = new Set();

  // Connect Upapada-Vibhakti particles (सह, विना, नमः, स्वस्ति, अलम्, अभितः, परितः, प्रति, धिक्, बहिः) to their governed Entity!
  const NON_ADJ_UPAPADA_SET = new Set(['सह', 'साकम्', 'सार्धम्', 'समम्', 'विना', 'नमः', 'स्वस्ति', 'स्वाहा', 'अलम्', 'बहिः']);
  for (let i = 0; i < nodes.length; i++) {
    const upa = nodes[i];
    if (upa.role !== 'avyaya' || !UPAPADA_RULES[upa.norm]) continue;
    const ruleSpec = UPAPADA_RULES[upa.norm];
    const bindUpapadaEnt = (ent, matchCandIdx) => {
      ent.selectedCandidateIdx = matchCandIdx;
      upapadaHandledEntities.add(ent.id);
      const mc = ent.candidates[matchCandIdx];
      const vLabel = `${VIB_SHORT[mc.vibhakti]} (${mc.vibhakti + 1}/${mc.vacana + 1})`;
      const alamDetail = upa.norm === 'अलम्'
        ? (mc.vibhakti === 2 ? ' — निषेधे तृतीया ("enough/stop!")' : ' — पर्याप्ति-चतुर्थी ("capable of")')
        : '';
      pushEdge(upa.id, ent.id, 'upapada', false, `उपपद-विभक्तिः (${upa.surface} + ${vLabel}${alamDetail} • ${ruleSpec.sutra})`);
    };
    let bound = false;
    const neighborIdxs = [i - 1, i + 1].filter(idx => idx >= 0 && idx < nodes.length);
    for (const ni of neighborIdxs) {
      const ent = nodes[ni];
      if (!ent || ent.role !== 'entity' || upapadaHandledEntities.has(ent.id)) continue;
      const matchCandIdx = ent.candidates.findIndex(c => ruleSpec.vibs.includes(c.vibhakti));
      if (matchCandIdx !== -1) {
        bindUpapadaEnt(ent, matchCandIdx);
        bound = true;
        break;
      }
    }
    // Free-word-order fallback for unambiguous Upapada particles (सह, विना, नमः, अलम्, बहिः) when scrambled away from their governed noun
    if (!bound && NON_ADJ_UPAPADA_SET.has(upa.norm)) {
      const prefVibs = upa.norm === 'विना' ? [2, 4, 1] : ruleSpec.vibs;
      for (const pv of prefVibs) {
        // Prefer an entity whose currently selected / top-ranked candidate has this exact vibhakti
        const matches = nodes.filter(ent => {
          if (ent.role !== 'entity' || upapadaHandledEntities.has(ent.id)) return false;
          const sel = ent.candidates[ent.selectedCandidateIdx] || ent.candidates[0];
          return sel && sel.vibhakti === pv;
        });
        if (matches.length === 1) {
          const ent = matches[0];
          const matchCandIdx = ent.candidates.findIndex(c => c.vibhakti === pv);
          if (matchCandIdx !== -1) {
            bindUpapadaEnt(ent, matchCandIdx);
            bound = true;
            break;
          }
        }
      }
    }
  }

  for (const sk of subKriyas) {
    const skMM = getManifestMeta(sk.manifestMode);
    if (sk.isItiClause) {
      pushEdge(
        primaryKriya.id, sk.id,
        'karma',
        primaryMM.abhi === 'karma',
        `इति-उद्धरणम् / अनुकरण-वाक्यम् — Embedded clause as ${primaryMM.abhi === 'karma' ? 'कर्म अभिहितम् ★' : 'कर्म'}`
      );
      if (itiIdx !== -1 && nodes[itiIdx]) {
        itiHandledNodes.add(nodes[itiIdx].id);
        pushEdge(sk.id, nodes[itiIdx].id, 'avyaya', false, 'इति — Quotative / embedded-clause marker');
      }
      continue;
    }
    if (sk.isSubClauseTinanta) {
      const hasCond = nodes.some(x => x.role === 'avyaya' && (x.norm === 'यदि' || x.norm === 'चेत्'));
      pushEdge(
        primaryKriya.id, sk.id,
        hasCond ? 'hetu' : 'sambandha',
        false,
        hasCond ? 'यदि–तर्हि हेतु-उपवाक्यम् (Conditional subordinate clause)' : 'यद्–तद् सापेक्ष-उपवाक्यम् (Correlative subordinate clause)'
      );
      continue;
    }
    if (skMM.kind === 'sati_saptami') {
      pushEdge(
        primaryKriya.id, sk.id,
        'bhavalakshana',
        false,
        'सति-सप्तमी भावलक्षणम् (२.३.३७ यस्य च भावेन भावलक्षणम्)'
      );
      const skPos = nodes.indexOf(sk);
      const nearUnhandled = [
        ...nodes.slice(skPos + 1).filter(n => n.role === 'entity' && !satiHandledEntities.has(n.id)),
        ...nodes.slice(0, skPos).reverse().filter(n => n.role === 'entity' && !satiHandledEntities.has(n.id)),
      ];
      // Also allow multiple Sati-Saptamī participles (e.g. सम्प्राप्ते सन्निहिते काले) to share the same सप्तमी subject!
      const nearAll = [
        ...nodes.slice(skPos + 1).filter(n => n.role === 'entity'),
        ...nodes.slice(0, skPos).reverse().filter(n => n.role === 'entity'),
      ];
      const findSap = (list) => list.find(ent => ent.candidates.some(sc => sc.vibhakti === 6 && sc.vacana === (sk.krdVac ?? 0)))
        || list.find(ent => ent.candidates.some(sc => sc.vibhakti === 6));
      let satiEnt = findSap(nearUnhandled) || findSap(nearAll);
      if (satiEnt) {
        const sapIdx = satiEnt.candidates.findIndex(sc => sc.vibhakti === 6 && sc.vacana === (sk.krdVac ?? 0));
        const anySapIdx = sapIdx !== -1 ? sapIdx : satiEnt.candidates.findIndex(sc => sc.vibhakti === 6);
        if (anySapIdx !== -1) satiEnt.selectedCandidateIdx = anySapIdx;
        satiHandledEntities.add(satiEnt.id);
        const relKey = skMM.abhi === 'karma' ? 'karma' : 'karta';
        pushEdge(
          sk.id, satiEnt.id, relKey, true,
          skMM.abhi === 'karta'
            ? `सति-सप्तमी कर्ता ★ (${satiEnt.surface} • २.३.३७ + ३.४.७२ गत्यर्थक क्त)`
            : `सति-सप्तमी कर्म ★ (${satiEnt.surface} • २.३.३७ भावलक्षण-सप्तमी)`
        );
      }
      continue;
    }
    const isTumun = sk.manifestMode === 'sub_tumun';
    pushEdge(
      primaryKriya.id, sk.id,
      isTumun ? 'prayojana' : 'purvakala',
      false,
      isTumun ? 'तुमुँन् प्रयोजन-क्रिया (३.३.१०)' : `${sk.manifestMode === 'sub_lyap' ? 'ल्यप् (७.१.३७)' : 'क्त्वा (३.४.२१)'} पूर्वकाल-क्रिया`
    );
  }

  for (const vk of vishKriyas) {
    const vPos = nodes.indexOf(vk);
    const vMM = getManifestMeta(vk.manifestMode);
    // Search following entities first, then preceding entities, matching (vibhakti, vacana) for समानाधिकरणम्!
    const orderedEnts = [
      ...nodes.slice(vPos + 1).filter(n => n.role === 'entity'),
      ...nodes.slice(0, vPos).reverse().filter(n => n.role === 'entity'),
    ];
    let hostEntity = null;
    if (vk.krdVib !== null && vk.krdVib !== undefined) {
      // First pass: prefer entities whose CURRENTLY SELECTED (top-ranked) candidate matches (krdVib, krdVac)
      // (so श्रीरामम् V2/1 beats सर्वसम्पदाम् whose primary candidate is V6/3!)
      hostEntity = orderedEnts.find(ent => {
        const sel = ent.candidates[ent.selectedCandidateIdx];
        return sel && sel.vibhakti === vk.krdVib && sel.vacana === vk.krdVac;
      });
      if (!hostEntity) {
        hostEntity = orderedEnts.find(ent => ent.candidates.some(c => c.vibhakti === vk.krdVib && c.vacana === vk.krdVac));
        if (hostEntity) {
          const matchIdx = hostEntity.candidates.findIndex(c => c.vibhakti === vk.krdVib && c.vacana === vk.krdVac);
          if (matchIdx !== -1) hostEntity.selectedCandidateIdx = matchIdx;
        }
      }
    }
    hostEntity = hostEntity || orderedEnts[0];
    if (hostEntity) {
      // Connect vk ONLY to its qualified Entity (shared entity bridges both Kriyās — NO direct arrow from primaryKriya to vk!)
      pushEdge(vk.id, hostEntity.id, 'samanadhikarana', true, `${vMM.sa} अभिहित-कर्ता ★ → ${hostEntity.surface} (समानाधिकरणम्)`);
    }
  }

  // Connect entities (choosing local sub/viśeṣaṇa kriyā for immediately preceding द्वितीया/करण/अधिकरण, OR षष्ठी before २.३.६५ तृच्/ण्वुल्/ल्युट्!)
  let primaryKartaNode = null;
  const itiInnerKriya = itiInnerKriyaIdx !== -1 ? nodes[itiInnerKriyaIdx] : null;
  for (let i = 0; i < nodes.length; i++) {
    const n = nodes[i];
    if (n.role === 'kriya' || satiHandledEntities.has(n.id) || upapadaHandledEntities.has(n.id) || itiHandledNodes.has(n.id)) continue;
    const cand = n.candidates[n.selectedCandidateIdx];

    if (itiInnerKriya && itiIdx !== -1 && i < itiIdx) {
      const innerMM = getManifestMeta(itiInnerKriya.manifestMode);
      const itiHasClearPrathama = nodes.slice(0, itiIdx).some(x =>
        x.role === 'entity' && x.candidates?.length &&
        x.candidates.some(c => c.vibhakti === 0) && !x.candidates.some(c => c.vibhakti === 1)
      );
      if (n.role === 'entity' && innerMM.abhi === 'karta' && !itiHasClearPrathama) {
        const nomIdx = n.candidates.findIndex(c => c.vibhakti === 0);
        if (nomIdx !== -1 && n.candidates[n.selectedCandidateIdx]?.vibhakti === 1) n.selectedCandidateIdx = nomIdx;
      }
      const dIn = deduceEdgeForEntity(n, itiInnerKriya, nodes);
      pushEdge(dIn.sourceId || itiInnerKriya.id, n.id, dIn.relation, dIn.isAbhihita, dIn.reason);
      continue;
    }

    // Correlative / subordinate finite Tiṅanta scoping: tokens BEFORE an earlier finite Tiṅanta (e.g. यः before पठति,
    // यदि वृष्टिः before भवति) belong to that subordinate Tiṅanta clause (NOT the main clause verb)!
    let enclosingSubTin = null;
    for (let j = i + 1; j < nodes.length; j++) {
      if (nodes[j].role === 'kriya') {
        if (nodes[j].isSubClauseTinanta) enclosingSubTin = nodes[j];
        break;
      }
    }
    if (enclosingSubTin) {
      const subMM = getManifestMeta(enclosingSubTin.manifestMode);
      if (n.role === 'entity' && subMM.abhi === 'karta' && cand && cand.vibhakti === 1) {
        const nomIdx = n.candidates.findIndex(c => c.vibhakti === 0);
        const subHasNom = nodes.slice(0, nodes.indexOf(enclosingSubTin)).some(x => x.id !== n.id && x.role === 'entity' && x.candidates[x.selectedCandidateIdx]?.vibhakti === 0);
        if (nomIdx !== -1 && !subHasNom) n.selectedCandidateIdx = nomIdx;
      }
      const dSub = deduceEdgeForEntity(n, enclosingSubTin, nodes);
      pushEdge(dSub.sourceId || enclosingSubTin.id, n.id, dSub.relation, dSub.isAbhihita, dSub.reason);
      continue;
    }

    let localKriya = primaryKriya;
    let isSasthiKarmaOfKrt = false;
    // In passive/impersonal sentences (कर्मणि/भावे/क्त/तव्यत्), the first तृतीया (e.g. रामेण in रामेण रावणं हत्वा सीता आनीयते)
    // is the Primary Kriyā's अनुक्त कर्ता (which is ALSO shared with sub-kriyās like हत्वा via ३.४.२१) — don't steal it into sub-kriyā!
    const isPrimaryPassiveKarta = (cand && cand.vibhakti === 2 && primaryMM.abhi !== 'karta' && !primaryKartaNode);
    if (!isPrimaryPassiveKarta && cand && (cand.vibhakti === 1 || cand.vibhakti === 2 || cand.vibhakti === 3 || cand.vibhakti === 5 || cand.vibhakti === 6)) {
      for (let j = i + 1; j < nodes.length; j++) {
        if (nodes[j].role === 'kriya') {
          // Never attach an entity as कर्म/कारक of a विशेषण-कृदन्त whose समानाधिकरण host IS this same entity!
          // (e.g. श्रीरामं अपहर्तारं नम — श्रीरामम् is अपहर्तारम्'s host, NOT its कर्म; keep scanning to नम!)
          if (nodes[j].kriyaRole === 'visheshana' && edges.some(e => e.sourceId === nodes[j].id && e.targetId === n.id && e.relation === 'samanadhikarana')) {
            continue;
          }
          if (nodes[j].kriyaRole === 'sub' || nodes[j].kriyaRole === 'visheshana') {
            if (cand.vibhakti === 5) {
              // 2.3.65 कर्तृकर्मणोः कृति: षष्ठी (e.g. आपदाम्) right before तृच्/ण्वुल्/ल्युट् (e.g. अपहर्तारम्)!
              if (SHASTHI_KRT_MODES.has(nodes[j].manifestMode)) {
                localKriya = nodes[j];
                isSasthiKarmaOfKrt = true;
              }
            } else if (!(cand.vibhakti === 1 && getManifestMeta(nodes[j].manifestMode).kind === 'sati_saptami' && nodes[j].dhatu?.k === 'A')) {
              // If a non-Dvikarmaka sub-kriyā already has a closer Dvitīyā object between i and j
              // (e.g. ऋषीन् इष्टिं कर्तुं आहूतवान्), let the closer Dvitīyā (इष्टिं) attach to the sub-kriyā
              // and keep the outer Dvitīyā (ऋषीन्) on the Sakarmaka primary kriyā!
              const hasCloserDvitiya = cand.vibhakti === 1
                && nodes[j].dhatu?.k !== 'D'
                && primaryKriya.dhatu?.k !== 'A'
                && nodes.slice(i + 1, j).some(mid =>
                  mid.role === 'entity' && mid.candidates[mid.selectedCandidateIdx]?.vibhakti === 1
                );
              if (!hasCloserDvitiya) {
                localKriya = nodes[j];
              }
            }
          }
          break;
        }
      }
      // Also handle poetic/inverted/scrambled word order where षष्ठी appears after or separated from तृच्/ण्वुल्/ल्युट्
      // (e.g. दातारं सम्पदां श्रीरामं नमामि, OR श्रीरामं अपहर्तारं नम आपदाम्)!
      if (cand.vibhakti === 5 && !isSasthiKarmaOfKrt) {
        for (let j = i - 1; j >= 0; j--) {
          if (nodes[j].role === 'kriya') {
            if (SHASTHI_KRT_MODES.has(nodes[j].manifestMode)) {
              localKriya = nodes[j];
              isSasthiKarmaOfKrt = true;
            }
            break;
          }
        }
        if (!isSasthiKarmaOfKrt) {
          const shasthiKrts = nodes.filter(kn =>
            kn.role === 'kriya' && SHASTHI_KRT_MODES.has(kn.manifestMode)
            && !edges.some(e => e.sourceId === kn.id && e.relation === 'karma')
          );
          if (shasthiKrts.length === 1) {
            localKriya = shasthiKrts[0];
            isSasthiKarmaOfKrt = true;
          }
        }
      }
    }

    if (isSasthiKarmaOfKrt) {
      const lMM = getManifestMeta(localKriya.manifestMode);
      pushEdge(localKriya.id, n.id, 'karma', false, `${VIB_SHORT[5]} (${cand.vacana + 1}) + ${lMM.sa} → कर्म अनुक्तम् (२.३.६५ कर्तृकर्मणोः कृति)`);
      continue;
    }

    // Appositive समानाधिकरण प्रथमा nouns (e.g. राजा दशरथः OR scrambled दशरथः राजा):
    // Keep the proper noun as अभिहित ★ and link title/qualifier (राजा, महाराजः, मुनिः, ऋषिः, गुरुः) as विशेषणम्!
    const TITLE_STEMS = new Set(['राजन्', 'महाराज', 'देव', 'मुनि', 'ऋषि', 'गुरु', 'आचार्य', 'वीर', 'प्रभु', 'स्वामिन्', 'भगवत्', 'श्रीमत्', 'नृप', 'नृपति']);
    if (cand && cand.vibhakti === 0 && i > 0 && nodes[i - 1].role === 'entity' && !satiHandledEntities.has(nodes[i - 1].id)) {
      const prevEnt = nodes[i - 1];
      const prevCand = prevEnt.candidates[prevEnt.selectedCandidateIdx];
      const prevAbhiEdge = edges.find(e => e.sourceId === localKriya.id && e.targetId === prevEnt.id && e.isAbhihita);
      if (prevCand && prevCand.vibhakti === 0 && prevCand.vacana === cand.vacana && prevAbhiEdge) {
        const curIsTitle = TITLE_STEMS.has(cand.stem);
        const prevIsTitle = TITLE_STEMS.has(prevCand.stem);
        if (curIsTitle && !prevIsTitle) {
          // Scrambled order (e.g. दशरथः राजा): keep दशरथः as अभिहित ★ and link राजा as विशेषणम् of दशरथः!
          pushEdge(prevEnt.id, n.id, 'visheshana', false, `समानाधिकरण-विशेषणम् — appositive title of ${prevEnt.surface}`);
        } else {
          prevAbhiEdge.targetId = n.id;
          prevAbhiEdge.reason = `${VIB_SHORT[0]} (1/${cand.vacana + 1}) + ${getManifestMeta(localKriya.manifestMode).sa} → ${getRelationMeta(prevAbhiEdge.relation).sa} अभिहित ★ (२.३.४६)`;
          pushEdge(n.id, prevEnt.id, 'visheshana', false, `समानाधिकरण-विशेषणम् — appositive qualifier of ${n.surface}`);
          if (prevAbhiEdge.relation === 'karta' && localKriya.id === primaryKriya.id) {
            primaryKartaNode = n;
          }
        }
        continue;
      }
    }

    const d = deduceEdgeForEntity(n, localKriya, nodes);
    pushEdge(d.sourceId || localKriya.id, n.id, d.relation, d.isAbhihita, d.reason, d.subRelation);
    if (d.relation === 'karta' && (d.sourceId === primaryKriya.id || localKriya.id === primaryKriya.id)) {
      primaryKartaNode = n;
    }
  }

  // Add shared-कर्ता links from समानकर्तृक sub-kriyās (क्त्वा/ल्यप्/तुमुँन्) — NOT सति-सप्तमी, embedded इति, or correlative Tiṅanta clauses!
  if (primaryKartaNode) {
    for (const sk of subKriyas) {
      if (sk.isItiClause || sk.isSubClauseTinanta || getManifestMeta(sk.manifestMode).kind === 'sati_saptami') continue;
      pushEdge(sk.id, primaryKartaNode.id, 'karta', false, `समानकर्तृकः (Shared कर्ता with ${primaryKriya.surface})`);
    }
  }

  // Auto-detect २.३.७१ षष्ठी-कर्ता on कृत्य (e.g. मम कर्तव्यम् / मम कार्यं कर्तव्यम् → krtyaKartaVib = 5)
  let initKrtyaKartaVib = 2;
  if (KRTYA_MODES.has(primaryKriya.manifestMode)) {
    const pkEdge = edges.find(e => e.sourceId === primaryKriya.id && e.relation === 'karta');
    const pkEnt = pkEdge ? nodes.find(x => x.id === pkEdge.targetId) : null;
    if (pkEnt && pkEnt.candidates[pkEnt.selectedCandidateIdx]?.vibhakti === 5) {
      initKrtyaKartaVib = 5;
    }
  }

  const graph = {
    rawText,
    primaryKriyaId: primaryKriya.id,
    krtyaKartaVib: initKrtyaKartaVib, // 2 = तृतीया (default), 5 = षष्ठी (optional 2.3.71)
    nodes,
    edges,
  };

  // Pass 5: True End-to-End Round-Trip Self-Verification (Entities + Primary Kriyā Modes + २.३.७१ + ३.४.७२!)
  if (PaniniEngine.vidyut) {
    let bestRec = recompileGraphToVakya(graph);
    if (bestRec.validation && !bestRec.validation.isExact) {
      // 5A. Try alternate candidates on mismatched entity nodes
      for (const diff of bestRec.validation.diffs) {
        const node = graph.nodes.find(x => x.id === diff.nodeId);
        if (!node || node.role !== 'entity' || node.candidates.length < 2) continue;
        const origIdx = node.selectedCandidateIdx;
        const origEdges = graph.edges.map(e => ({ ...e }));
        let bestIdx = origIdx;
        let bestScore = bestRec.validation.matched;
        for (let ci = 0; ci < node.candidates.length; ci++) {
          if (ci === origIdx) continue;
          node.selectedCandidateIdx = ci;
          graph.edges.forEach((e, idx) => Object.assign(e, origEdges[idx]));
          refreshInferredEdges(graph);
          const trial = recompileGraphToVakya(graph);
          if (trial.validation && trial.validation.matched > bestScore) {
            bestScore = trial.validation.matched;
            bestIdx = ci;
            bestRec = trial;
          }
        }
        node.selectedCandidateIdx = bestIdx;
        graph.edges.forEach((e, idx) => Object.assign(e, origEdges[idx]));
        if (bestIdx !== origIdx) refreshInferredEdges(graph);
      }

      // 5B. If still mismatched, test Primary Kriyā structural toggles (३.४.७२ krt_kta ↔ krt_kta_kartr, २.३.७१ krtyaKartaVib 2 ↔ 5, alternate Tiṅanta kriyaCandidates)
      if (!bestRec.validation.isExact) {
        const pk = graph.nodes.find(n => n.id === graph.primaryKriyaId);
        if (pk && (pk.manifestMode === 'krt_kta' || pk.manifestMode === 'krt_kta_kartr')) {
          const origMode = pk.manifestMode;
          const origEdges = graph.edges.map(e => ({ ...e }));
          pk.manifestMode = origMode === 'krt_kta' ? 'krt_kta_kartr' : 'krt_kta';
          refreshInferredEdges(graph);
          const trial = recompileGraphToVakya(graph);
          if (trial.validation && trial.validation.matched > bestRec.validation.matched) {
            bestRec = trial;
          } else {
            pk.manifestMode = origMode;
            graph.edges.forEach((e, idx) => Object.assign(e, origEdges[idx]));
          }
        }
        if (pk && KRTYA_MODES.has(pk.manifestMode) && !bestRec.validation.isExact) {
          const origKv = graph.krtyaKartaVib;
          graph.krtyaKartaVib = origKv === 5 ? 2 : 5;
          const trial = recompileGraphToVakya(graph);
          if (trial.validation && trial.validation.matched > bestRec.validation.matched) {
            bestRec = trial;
          } else {
            graph.krtyaKartaVib = origKv;
          }
        }
        if (pk && pk.kriyaCandidates && pk.kriyaCandidates.length > 1 && !bestRec.validation.isExact) {
          const origSnap = { dhatu: pk.dhatu, lakara: pk.lakara, manifestMode: pk.manifestMode, prefix: pk.prefix, purusha: pk.purusha, vacana: pk.vacana };
          const origEdges = graph.edges.map(e => ({ ...e }));
          let won = false;
          for (let ki = 1; ki < pk.kriyaCandidates.length; ki++) {
            const kc = pk.kriyaCandidates[ki];
            pk.dhatu = kc.dhatu; pk.lakara = kc.lakara || 'Lat'; pk.prefix = kc.prefix || '';
            pk.purusha = kc.purusha || 0; pk.vacana = kc.vacana || 0;
            pk.manifestMode = kc.prayoga === 'Karmani' ? 'tin_karmani' : (kc.prayoga === 'Bhave' ? 'tin_bhave' : 'tin_kartari');
            graph.edges.forEach((e, idx) => Object.assign(e, origEdges[idx]));
            refreshInferredEdges(graph);
            const trial = recompileGraphToVakya(graph);
            if (trial.validation && trial.validation.matched > bestRec.validation.matched) {
              bestRec = trial;
              won = true;
              break;
            }
          }
          if (!won) {
            Object.assign(pk, origSnap);
            graph.edges.forEach((e, idx) => Object.assign(e, origEdges[idx]));
          }
        }
      }
    }
  }

  graph.grammarWarnings = detectGrammarWarnings(graph);
  return graph;
}

/**
 * High-certainty Pāṇinian Grammar & Agreement Validator (zero false positives).
 * Flags unambiguous input errors (e.g. 2.3.37 Sati-Saptamī case mismatch, 1.4.105/107
 * explicit pronoun-verb Puruṣa/Vacana clash) with live Vidyut-corrected suggestions,
 * plus informational Adhyāhāra notes (e.g. implicit Karma on Karmani Prayoga).
 */
export function detectGrammarWarnings(graph) {
  const warnings = [];
  if (!graph || !graph.nodes?.length) return warnings;
  const primary = graph.nodes.find(n => n.id === graph.primaryKriyaId);
  const pMM = primary ? getManifestMeta(primary.manifestMode) : null;

  // W1. Pāṇini 2.3.37 Sati-Saptamī Samānādhikaraṇa mismatch:
  // Fires ONLY when a सति-सप्तमी participle (like सति = अस्+शतृँ 7/1) has NO Saptamī subject anywhere,
  // while non-Saptamī Prathamā/Dvitīyā entity(ies) sit directly before it (e.g. रात्रिभोजनं सिद्धं सति ...)!
  const satiNodes = graph.nodes.filter(n => n.role === 'kriya' && getManifestMeta(n.manifestMode).kind === 'sati_saptami');
  if (satiNodes.length) {
    for (const sn of satiNodes) {
      const hasSaptamiArg = graph.edges.some(e => e.sourceId === sn.id && e.isAbhihita && (e.relation === 'karta' || e.relation === 'karma'));
      const anySaptamiEntity = graph.nodes.some(n =>
        n.role === 'entity' && (n.candidates || []).some(c => c.vibhakti === 6)
      );
      if (!hasSaptamiArg && !anySaptamiEntity) {
        const snIdx = graph.nodes.indexOf(sn);
        const preceding = graph.nodes.slice(0, snIdx).filter(n => n.role === 'entity' && n.candidates?.length);
        if (preceding.length) {
          const fixedWords = graph.nodes.map((n, idx) => {
            if (idx < snIdx && n.role === 'entity' && n.candidates?.length) {
              const c = n.candidates[n.selectedCandidateIdx] || n.candidates[0];
              if (c && (c.vibhakti === 0 || c.vibhakti === 1)) {
                return realizeSubantaWord(c.stem, c.linga, 6, c.vacana ?? 0);
              }
            }
            return n.surface;
          });
          const suggestedSaptami = fixedWords.join(' ') + ' ।';
          const itiWords = graph.nodes.map(n => (n.id === sn.id ? 'इति' : n.surface));
          const suggestedIti = itiWords.join(' ') + ' ।';
          warnings.push({
            code: 'SATI_SAPTAMI_MISMATCH',
            severity: 'error',
            sutra: '२.३.३७',
            nodeIds: [sn.id, ...preceding.map(x => x.id)],
            title: `Sati-Saptamī Vibhakti Mismatch (${sn.surface})`,
            message: `${sn.surface} (अस् + शतृँ, Saptamī 7/1) requires its clause subject & predicate (${preceding.map(x => x.surface).join(' ')}) in Saptamī (Samānādhikaraṇa, २.३.३७), not Prathamā/Dvitīyā. Alternatively, use इति instead of ${sn.surface} to quote a Prathamā clause.`,
            suggestedSentence: suggestedSaptami,
            altSentence: suggestedIti,
          });
        }
      }
    }
  }

  // W2. Explicit Pronoun-Verb Puruṣa / Vacana Agreement Check (1.4.105 / 1.4.107 — 100% certain only on Kartari Tiṅanta!)
  if (primary && pMM?.kind === 'tinanta' && pMM.abhi === 'karta' && primary.dhatu && primary.kriyaCandidates?.length) {
    const kartaEdge = graph.edges.find(e => e.sourceId === primary.id && e.relation === 'karta' && e.isAbhihita);
    const kartaNode = kartaEdge ? graph.nodes.find(n => n.id === kartaEdge.targetId) : null;
    const kCand = kartaNode?.candidates?.[kartaNode.selectedCandidateIdx];
    if (kCand && (kCand.stem === 'अस्मद्' || kCand.stem === 'युष्मद्') && kCand.vibhakti === 0) {
      const expPur = kCand.stem === 'अस्मद्' ? 2 : 1;
      const expVac = kCand.vacana ?? 0;
      const anyMatchingKriya = primary.kriyaCandidates.some(kc =>
        kc.prayoga === 'Kartari' && (kc.purusha ?? 0) === expPur && (kc.vacana ?? 0) === expVac
      );
      if (!anyMatchingKriya && ((primary.purusha ?? 0) !== expPur || (primary.vacana ?? 0) !== expVac)) {
        let fixedVerb = primary.surface;
        if (PaniniEngine.vidyut) {
          const grid = PaniniEngine.deriveTinantaTable(primary.dhatu, {
            lakara: primary.lakara || 'Lat',
            prayoga: 'Kartari',
            prefixes: splitPrefixes(primary.prefix),
            pada: primary.padaFilter || null,
          });
          if (grid?.[expPur]?.[expVac]?.length) fixedVerb = grid[expPur][expVac][0].deva;
        }
        const suggestedSentence = graph.nodes.map(n => (n.id === primary.id ? fixedVerb : n.surface)).join(' ') + ' ।';
        warnings.push({
          code: 'PURUSHA_VACANA_MISMATCH',
          severity: 'error',
          sutra: expPur === 2 ? '१.४.१०७' : '१.४.१०५',
          nodeIds: [kartaNode.id, primary.id],
          title: `Puruṣa / Vacana Disagreement (${kartaNode.surface} + ${primary.surface})`,
          message: `${kartaNode.surface} (${PUR_SHORT[expPur]} ${VAC_SHORT[expVac]}) requires ${PUR_SHORT[expPur]} ${VAC_SHORT[expVac]} on Kartari verb ${primary.surface} → ${fixedVerb}.`,
          suggestedSentence,
        });
      }
    }
  }

  // W3. Informational Adhyāhāra (Ellipsed Karma) note for Karmani Tiṅanta with no explicit Prathamā Karma
  if (primary && pMM?.kind === 'tinanta' && pMM.abhi === 'karma') {
    const hasExplicitKarma = graph.edges.some(e => e.sourceId === primary.id && e.relation === 'karma' && e.isAbhihita);
    if (!hasExplicitKarma) {
      warnings.push({
        code: 'ADHYAHARA_DROPPED_KARMA',
        severity: 'info',
        sutra: '३.४.६९ + अध्याहारः',
        nodeIds: [primary.id],
        badge: '+ [तत्] (अध्याहारः)',
        title: `Adhyāhāra (Implied Karma on ${primary.surface})`,
        message: `${primary.surface} is Karmani Prayoga (Abhihita = Karma, 3sg) with no explicit Prathamā Karma word — an implicit neuter Karma (तत् = "that [fact]") and Karta (त्वया = "by you") are understood by ellipsis (अध्याहारः).`,
      });
    }
  }

  // W4. Informational Adhyāhāra (1.4.105 / 1.4.107 Ellipsed 1st/2nd Person Karta)
  if (primary && !primary.isVirtual && pMM?.kind === 'tinanta' && pMM.abhi === 'karta' && (primary.purusha === 1 || primary.purusha === 2)) {
    const hasExplicitKarta = graph.edges.some(e => e.sourceId === primary.id && e.relation === 'karta' && e.isAbhihita);
    if (!hasExplicitKarta) {
      const PRON_BY_PV = {
        '1:0': 'त्वम्', '1:1': 'युवाम्', '1:2': 'यूयम्',
        '2:0': 'अहम्', '2:1': 'आवाम्', '2:2': 'वयम्',
      };
      const impPron = PRON_BY_PV[`${primary.purusha}:${primary.vacana ?? 0}`] || (primary.purusha === 1 ? 'त्वम्' : 'अहम्');
      const sut = primary.purusha === 1 ? '१.४.१०५' : '१.४.१०७';
      warnings.push({
        code: 'ADHYAHARA_DROPPED_KARTA',
        severity: 'info',
        sutra: sut,
        nodeIds: [primary.id],
        badge: `+ [${impPron}] (${sut})`,
        title: `Adhyāhāra — Implied Subject [${impPron}]`,
        message: `${primary.surface} (${PUR_SHORT[primary.purusha]} ${VAC_SHORT[primary.vacana ?? 0]}) inherently expresses the unstated subject [${impPron}] via ${sut}.`,
      });
    }
  }

  // W5. Informational Adhyāhāra (Implied Copula on verbless sentences)
  if (primary && primary.isVirtual) {
    warnings.push({
      code: 'ADHYAHARA_COPULA',
      severity: 'info',
      sutra: `अध्याहारः (${primary.norm || 'अस्ति'})`,
      nodeIds: [primary.id],
      badge: `${primary.surface || '[अस्ति]'} implied`,
      title: `Verbless Sentence — Implied Copula ${primary.surface || '[अस्ति]'}`,
      message: 'No explicit finite verb or Kṛdanta predicate was present — Pāṇinian syntax supplies an implicit copula [अस्ति / भवति] (अध्याहारः) as the root anchor.',
    });
  }

  // W6. Pāṇini 1.2.64 / 1.2.70 Ekaśeṣa dual annotation (e.g. पितरौ = माता च पिता च)
  for (const n of graph.nodes) {
    if (n.role === 'entity' && EKASHESHA_DUALS[n.norm]) {
      warnings.push({
        code: 'EKASHESHA_DUAL',
        severity: 'info',
        sutra: '१.२.६४ / १.२.७०',
        nodeIds: [n.id],
        title: `Ekaśeṣa Dual (${n.surface})`,
        message: `${n.surface} encodes two distinct entities in a single dual word: ${EKASHESHA_DUALS[n.norm]}.`,
      });
    }
  }

  return warnings;
}

export function refreshInferredEdges(graph) {
  const primary = graph.nodes.find(n => n.id === graph.primaryKriyaId);
  for (const edge of graph.edges) {
    if (edge.source === 'override') continue;
    const src = graph.nodes.find(n => n.id === edge.sourceId);
    const tgt = graph.nodes.find(n => n.id === edge.targetId);
    if (!src || !tgt) continue;
    if (tgt.role === 'kriya' || edge.relation === 'samanadhikarana' || edge.relation === 'visheshana' || edge.relation === 'upapada') continue;
    if (src.role === 'kriya' && src.kriyaRole === 'sub' && (edge.relation === 'karta' || getManifestMeta(src.manifestMode).kind === 'sati_saptami')) continue;
    const hostKriya = src.role === 'kriya' ? src : primary;
    const d = deduceEdgeForEntity(tgt, hostKriya, graph.nodes);
    edge.sourceId = d.sourceId || (hostKriya ? hostKriya.id : edge.sourceId);
    edge.relation = d.relation;
    if (d.subRelation) edge.subRelation = d.subRelation;
    else delete edge.subRelation;
    edge.isAbhihita = d.isAbhihita;
    edge.reason = d.reason;
  }
}

// ============================================================================
// 5. LIVE PĀṆINIAN SEMANTIC-TO-SENTENCE RECOMPILER (WITH RULE TRACEABILITY!)
// ============================================================================
function realizeSubantaWord(stem, linga, vib, vac) {
  const tbl = getCachedSubantaTable(stem, linga);
  if (tbl && tbl[vib] && tbl[vib][vac] && tbl[vib][vac].length) {
    return tbl[vib][vac][0].deva;
  }
  return stem;
}

function getPersonForEntity(entityNode) {
  const cand = entityNode?.candidates[entityNode.selectedCandidateIdx];
  if (!cand) return 0;
  if (cand.stem === 'अस्मद्') return 2; // उत्तमपुरुषः
  if (cand.stem === 'युष्मद्') return 1; // मध्यमपुरुषः
  return 0; // प्रथमपुरुषः
}

/**
 * Recompile the semantic graph + meta-semantic focus (primaryKriyaId, each Kriyā's
 * manifestMode, lakara, krtyaKartaVib) into a fresh manifested Sanskrit sentence
 * with full per-word Aṣṭādhyāyī sūtra traceability!
 */
export function recompileGraphToVakya(graph) {
  if (!graph || !graph.nodes.length) return { sentence: '', trace: [], validation: { total: 0, matched: 0, isExact: true, diffs: [] } };
  const primary = graph.nodes.find(n => n.id === graph.primaryKriyaId) || graph.nodes.find(n => n.role === 'kriya');
  if (!primary) return { sentence: '', trace: [], validation: { total: 0, matched: 0, isExact: true, diffs: [] } };

  const pMM = getManifestMeta(primary.manifestMode);
  const trace = [];
  const realizedByNodeId = new Map();

  // Identify primary kriya's direct arguments
  const pEdges = graph.edges.filter(e => e.sourceId === primary.id);
  const hasPrimaryKarta = pEdges.some(e => e.relation === 'karta');
  const hasPrimaryKarma = pEdges.some(e => e.relation === 'karma');

  // Identify which entity is Abhihita (★) by the Primary Kriyā!
  // Always prioritize an edge explicitly marked isAbhihita (so an अनुक्त द्वितीया never steals अभिहित from a प्रथमा entity!)
  let abhihitaEntity = null;
  if (pMM.abhi === 'karta') {
    const ke = pEdges.find(e => e.relation === 'karta' && e.isAbhihita)
      || pEdges.find(e => e.relation === 'karta');
    if (ke) abhihitaEntity = graph.nodes.find(n => n.id === ke.targetId);
  } else if (pMM.abhi === 'karma') {
    const ke = pEdges.find(e => e.relation === 'karma' && e.isAbhihita)
      || pEdges.find(e => e.relation === 'karma');
    if (ke) abhihitaEntity = graph.nodes.find(n => n.id === ke.targetId);
  }

  // Step 1: Realize every Entity & Avyaya node via Pāṇinian Vibhakti Selection Rules!
  for (const node of graph.nodes) {
    if (node.role === 'kriya') continue;
    if (node.role === 'avyaya') {
      realizedByNodeId.set(node.id, { word: node.surface, vib: null, vac: null, linga: null, sutra: '१.१.३७', rule: 'स्वरादिनिपातमव्ययम् — Indeclinable unchanged' });
      continue;
    }

    const cand = node.candidates[node.selectedCandidateIdx] || node.candidates[0];
    if (!cand) {
      realizedByNodeId.set(node.id, { word: node.surface, vib: 0, vac: 0, linga: 'm', sutra: '—', rule: 'Fallback surface' });
      continue;
    }

    // Pick governing edge (prefer Primary Kriyā edge; else non-karta sub-kriyā edge; else any incoming edge)
    const inEdges = graph.edges.filter(e => e.targetId === node.id && e.relation !== 'samanadhikarana' && !String(e.relation || '').startsWith('ext:'));
    const govEdge = inEdges.find(e => e.sourceId === primary.id)
      || inEdges.find(e => e.relation !== 'karta')
      || inEdges[0];

    const hostNode = govEdge ? graph.nodes.find(n => n.id === govEdge.sourceId) : primary;
    const hostMM = (hostNode && hostNode.role === 'kriya') ? getManifestMeta(hostNode.manifestMode) : pMM;
    const rel = govEdge ? govEdge.relation : 'karta';

    let vib = cand.vibhakti;
    let sutra = '२.३.४६';
    let rule = '';

    const isAbhiHere = (abhihitaEntity && abhihitaEntity.id === node.id) || !!((hostNode?.isItiClause || hostNode?.isSubClauseTinanta) && govEdge?.isAbhihita);
    const isSatiHost = hostNode && hostNode.role === 'kriya' && hostMM.kind === 'sati_saptami';
    const isSatiAbhi = isSatiHost && ((hostMM.abhi === 'karta' && rel === 'karta') || (hostMM.abhi === 'karma' && rel === 'karma'));

    if (isAbhiHere) {
      vib = 0;
      sutra = '२.३.४६';
      rule = `अभिहित ${getRelationMeta(rel).sa} ★ (by ${pMM.sa}) → प्रातिपदिकार्थे प्रथमा`;
    } else if (isSatiAbhi) {
      vib = 6;
      sutra = hostMM.abhi === 'karta' ? '२.३.३७ + ३.४.७२' : '२.३.३७';
      rule = `यस्य च भावेन भावलक्षणम् — सति-सप्तमी अभिहित ${getRelationMeta(rel).sa} ★ (${hostNode.surface}) → सप्तमी`;
    } else if (rel === 'karta') {
      if (hostNode && hostNode.id === primary.id && SHASTHI_KRT_MODES.has(primary.manifestMode)) {
        if (hasPrimaryKarma) {
          vib = 2; sutra = '२.३.६६';
          rule = 'उभयप्राप्तौ कर्मणि — दोनों (कर्ता+कर्म) present with ल्युट् → कर्ता takes तृतीया!';
        } else {
          vib = 5; sutra = '२.३.६५';
          rule = 'कर्तृकर्मणोः कृति — अनुक्त कर्ता with भाव-कृत् ल्युट् → षष्ठी';
        }
      } else if (hostNode && hostNode.id === primary.id && KRTYA_MODES.has(primary.manifestMode)) {
        vib = graph.krtyaKartaVib === 5 ? 5 : 2;
        sutra = '२.३.७१';
        rule = `कृत्यानां कर्तरि वा — optional तृतीया / षष्ठी with ${pMM.sa} (currently ${VIB_SHORT[vib]})`;
      } else {
        vib = 2; sutra = '२.३.१८';
        rule = `कर्तृकरणयोस्तृतीया — अनुक्त कर्ता under ${hostMM.sa} → तृतीया`;
      }
    } else if (rel === 'karma') {
      if (hostNode && SHASTHI_KRT_MODES.has(hostNode.manifestMode)) {
        const hostHasAnuktaKarta = graph.edges.some(e => e.sourceId === hostNode.id && e.relation === 'karta' && !e.isAbhihita);
        vib = 5; sutra = hostHasAnuktaKarta ? '२.३.६६' : '२.३.६५';
        rule = `${hostHasAnuktaKarta ? 'उभयप्राप्तौ कर्मणि' : 'कर्तृकर्मणोः कृति'} — अनुक्त कर्म with ${hostMM.sa} → षष्ठी`;
      } else if (hostNode && NO_SHASTHI_KRT_MODES.has(hostNode.manifestMode)) {
        vib = 1; sutra = '२.३.६९ + २.३.२';
        rule = `न लोकाव्ययनिष्ठाखलर्थतृनाम् (${hostMM.sa} blocks षष्ठी!) → कर्मणि द्वितीया`;
      } else {
        vib = 1; sutra = '२.३.२';
        rule = 'कर्मणि द्वितीया — अनुक्त कर्म → द्वितीया';
      }
    } else if (rel === 'karana') {
      vib = 2; sutra = '२.३.१८'; rule = 'कर्तृकरणयोस्तृतीया — करणम् → तृतीया';
    } else if (rel === 'sampradana') {
      vib = 3; sutra = '२.३.१३'; rule = 'चतुर्थी सम्प्रदाने — सम्प्रदानम् → चतुर्थी';
    } else if (rel === 'prayojana') {
      vib = 3; sutra = '२.३.१५ / तादर्थ्य'; rule = 'तुमर्थाच्च भाववचनात् / तादर्थ्ये चतुर्थी — प्रयोजनम् → चतुर्थी';
    } else if (rel === 'apadana') {
      vib = 4; sutra = '२.३.२८'; rule = 'अपादाने पञ्चमी — अपादानम् → पञ्चमी';
    } else if (rel === 'sambandha') {
      if (govEdge?.subRelation === 'nirdharana') {
        vib = 5; sutra = '२.३.४१'; rule = 'यतश्च निर्धारणम् — निर्धारण-षष्ठी (Group from which best/one is singled out)';
      } else {
        vib = 5; sutra = '२.३.५०'; rule = 'षष्ठी शेषे — सम्बन्धः (Non-Kāraka) → षष्ठी';
      }
    } else if (rel === 'adhikarana') {
      vib = 6; sutra = '२.३.३६'; rule = 'सप्तम्यधिकरणे च — अधिकरणम् → सप्तमी';
    } else if (rel === 'sambodhana') {
      vib = 7; sutra = '२.३.४७'; rule = 'सम्बोधने च → सम्बोधनम्';
    } else if (rel === 'hetu') {
      vib = 2; sutra = '२.३.२३'; rule = 'हेतौ — हेतुः → तृतीया';
    } else if (rel === 'upapada') {
      const upaSpec = hostNode ? UPAPADA_RULES[hostNode.norm] : null;
      vib = (upaSpec && !upaSpec.vibs.includes(cand.vibhakti)) ? upaSpec.vibs[0] : cand.vibhakti;
      sutra = upaSpec ? upaSpec.sutra : 'उपपद-विभक्तिः';
      rule = upaSpec ? upaSpec.rule : `Governed by Upapada (${hostNode?.surface || ''})`;
    } else if (rel === 'kriyavisheshana') {
      vib = 1; sutra = 'क्रियाविशेषणे द्वितीया'; rule = 'क्रियाविशेषणानां कर्मत्वं नपुंसकलिङ्गत्वं च → द्वितीया एक.';
    } else if (rel === 'visheshana') {
      // Defer to pass 2 (inherit host entity!)
      vib = cand.vibhakti; sutra = 'समानाधिकरणम्'; rule = 'Inherits host Entity लिङ्ग+वचन+विभक्ति';
    }

    const effCandLinga = (rel === 'kriyavisheshana') ? 'n' : cand.linga;
    const word = node.isQuoted ? node.surface : realizeSubantaWord(cand.stem, effCandLinga, vib, cand.vacana);
    realizedByNodeId.set(node.id, {
      word, stem: cand.stem, linga: effCandLinga, vib, vac: cand.vacana,
      roleLabel: getRelationMeta(rel).sa + (isAbhiHere ? ' ★' : (isSatiAbhi ? ' ★ (सति-सप्तमी)' : '')),
      sutra, rule,
      _deferredVisheshanaHostId: rel === 'visheshana' ? hostNode?.id : null,
    });
  }

  // Step 1B: Realize Appositive / Viśeṣaṇa Entities (and Vidheya-Viśeṣaṇas on copulas!) by inheriting host Entity's लिङ्ग + विभक्ति + वचन!
  for (const node of graph.nodes) {
    if (node.role !== 'entity') continue;
    const info = realizedByNodeId.get(node.id);
    if (!info || !info._deferredVisheshanaHostId) continue;
    let hostId = info._deferredVisheshanaHostId;
    const rawHost = graph.nodes.find(x => x.id === hostId);
    // Predicative Vidheya-Viśeṣaṇa on a Kriyā (e.g. मनः चञ्चलम् अस्ति) agrees with that Kriyā's Abhihita Kartā!
    if (rawHost && rawHost.role === 'kriya') {
      const kartaE = graph.edges.find(e => e.sourceId === rawHost.id && e.relation === 'karta');
      if (kartaE) hostId = kartaE.targetId;
    }
    const hostInfo = realizedByNodeId.get(hostId);
    if (!hostInfo || hostInfo.vib === null || hostInfo.vib === undefined) continue;
    const cand = node.candidates[node.selectedCandidateIdx] || node.candidates[0];
    if (!cand) continue;
    const kfEntry = lookupKoshaNormalized(cand.stem);
    const isKoshaTri = typeof kfEntry === 'string' && /^(?:[^|]*[,/])?t\|/.test(kfEntry);
    const isTriLinga = cand.linga === 't' || isKoshaTri || KNOWN_TRILINGA_DEVA_STEMS.has(cand.stem) || !!(PaniniEngine.shabdas && PaniniEngine.shabdas.some(x => x.w === cand.stem && x.l === 't'));
    const effLinga = isTriLinga && hostInfo.linga ? hostInfo.linga : cand.linga;
    const effVib = hostInfo.vib;
    const effVac = hostInfo.vac ?? cand.vacana;
    const word = realizeSubantaWord(cand.stem, effLinga, effVib, effVac);
    realizedByNodeId.set(node.id, {
      word, stem: cand.stem, linga: effLinga, vib: effVib, vac: effVac,
      roleLabel: 'विशेषणम् (समानाधिकरण)',
      sutra: 'समानाधिकरणम्',
      rule: `Matches host (${hostInfo.word}) in ${VIB_SHORT[effVib]} ${VAC_SHORT[effVac]}`,
    });
  }

  // Step 2: Realize Viśeṣaṇa Kṛdantas (तृच् / ण्वुल् / शतृँ / शानच् — inherit host Entity's लिङ्ग + वचन + विभक्ति!)
  for (const node of graph.nodes) {
    if (node.role !== 'kriya' || node.kriyaRole !== 'visheshana') continue;
    const vMM = getManifestMeta(node.manifestMode);
    const pid = vMM.pratyayaId || 'shatr';
    const outSam = graph.edges.find(e => e.sourceId === node.id && e.relation === 'samanadhikarana');
    const hostInfo = outSam ? realizedByNodeId.get(outSam.targetId) : null;
    const lg = hostInfo?.linga || 'm';
    const vib = hostInfo?.vib ?? 0;
    const vac = hostInfo?.vac ?? 0;

    let word = node.surface;
    let krdStem = '';
    const vTargetDhatu = node.isNamaDhatu && node.namaStem
      ? { isNamaDhatu: true, namaStem: node.namaStem, namaSanadi: node.namaSanadi || 'kyac' }
      : node.dhatu;
    if (PaniniEngine.vidyut && vTargetDhatu) {
      const pfxV = splitPrefixes(node.prefix);
      const sanV = Array.isArray(node.sanadiChain) && node.sanadiChain.length ? node.sanadiChain : [];
      const kOptsV = {};
      if (pfxV.length) kOptsV.prefixes = pfxV;
      if (sanV.length) kOptsV.sanadi = sanV;
      const kRes = PaniniEngine.deriveKrdanta(vTargetDhatu, pid, kOptsV);
      if (kRes.forms.length) krdStem = kRes.forms[0].deva;
      if (kRes.krdantaArgs) {
        const subTbl = PaniniEngine.deriveSubantaTableWithSteps({ krdanta: kRes.krdantaArgs }, lg, { includeSambodhana: false });
        if (subTbl && subTbl[vib] && subTbl[vib][vac]?.length) word = subTbl[vib][vac][0].deva;
      }
    }
    const sutraCode = pid === 'trch' ? '३.१.१३३ + समानाधिकरणम्' : (pid === 'nvul' ? '३.१.१३३ + समानाधिकरणम्' : '३.२.१२४ + समानाधिकरणम्');
    realizedByNodeId.set(node.id, {
      word,
      stem: (node.prefix ? node.prefix.split(',').map(slp1ToDeva).join('+') + '+' : '') + (node.dhatu?.r || '') + '+' + vMM.sa.split(' ').pop(),
      krdStem,
      linga: lg, vib, vac,
      roleLabel: vMM.sa + ' ★',
      sutra: sutraCode,
      rule: `Matches host (${hostInfo ? hostInfo.word : 'entity'}) in ${lg === 'm' ? 'पुं.' : lg === 'f' ? 'स्त्री.' : 'नपुं.'} ${VIB_SHORT[vib]} ${VAC_SHORT[vac]}`,
    });
  }

  // Step 3: Realize Sub-Kriyās (सति-सप्तमी क्त OR अव्यय क्त्वा / ल्यप् / तुमुँन्)
  for (const node of graph.nodes) {
    if (node.role !== 'kriya' || node.kriyaRole !== 'sub') continue;
    const mm = getManifestMeta(node.manifestMode);
    let word = node.surface;

    if (node.isItiClause || node.isSubClauseTinanta) {
      const innerAbhiEdge = graph.edges.find(e => e.sourceId === node.id && e.relation === mm.abhi && e.isAbhihita);
      const innerAbhiInfo = innerAbhiEdge ? realizedByNodeId.get(innerAbhiEdge.targetId) : null;
      if (mm.kind === 'tinanta' && PaniniEngine.vidyut && node.dhatu) {
        const pur = innerAbhiEdge ? getPersonForEntity(graph.nodes.find(x => x.id === innerAbhiEdge.targetId)) : (node.purusha ?? 0);
        const vac = innerAbhiInfo?.vac ?? node.vacana ?? 0;
        const reqPadaSub = mm.prayoga !== 'Kartari' ? 'Atmanepada' : (node.padaFilter || null);
        let grid = PaniniEngine.deriveTinantaTable(node.dhatu, {
          lakara: node.lakara || 'Lat', prayoga: mm.prayoga,
          sanadi: Array.isArray(node.sanadiChain) ? node.sanadiChain : [],
          prefixes: splitPrefixes(node.prefix),
          pada: reqPadaSub,
        });
        let arshaAtmaneSub = false;
        if (!grid?.[pur]?.[vac]?.length && reqPadaSub === 'Atmanepada' && mm.prayoga === 'Kartari') {
          grid = PaniniEngine.deriveTinantaTable(node.dhatu, {
            lakara: node.lakara || 'Lat', prayoga: mm.prayoga,
            sanadi: Array.isArray(node.sanadiChain) ? node.sanadiChain : [],
            prefixes: splitPrefixes(node.prefix),
            pada: null,
          });
          arshaAtmaneSub = true;
        }
        if (grid?.[pur]?.[vac]?.length) {
          const optsSub = grid[pur][vac];
          const exact = optsSub.find(x => wordsEquivalent(x.deva, node.surface));
          const nonTatSub = optsSub.find(x => !/ता[त्द्]$/.test(x.deva));
          word = (exact || nonTatSub || optsSub[0]).deva;
          if (arshaAtmaneSub && word.endsWith('ति')) word = word.slice(0, -2) + 'ते';
        }
      } else if (mm.kind === 'krdanta_kriya' && PaniniEngine.vidyut && node.dhatu && mm.pratyayaId) {
        const lg = innerAbhiInfo?.linga || node.krdLinga || 'n';
        const vac = innerAbhiInfo?.vac ?? node.krdVac ?? 0;
        const pfxK = splitPrefixes(node.prefix);
        const kRes = PaniniEngine.deriveKrdanta(node.dhatu, mm.pratyayaId, pfxK.length ? { prefixes: pfxK } : {});
        if (kRes.krdantaArgs) {
          const subTbl = PaniniEngine.deriveSubantaTableWithSteps({ krdanta: kRes.krdantaArgs }, lg, { includeSambodhana: false });
          if (subTbl?.[0]?.[vac]?.length) {
            const exact = subTbl[0][vac].find(x => wordsEquivalent(x.deva, node.surface));
            word = (exact || subTbl[0][vac][0]).deva;
          }
        }
      }
      realizedByNodeId.set(node.id, {
        word,
        roleLabel: node.isSubClauseTinanta ? `उपवाक्य-क्रिया (${mm.sa})` : `इति-उपवाक्यम् (${mm.sa})`,
        sutra: node.isSubClauseTinanta ? 'सापेक्ष-उपवाक्यम्' : 'इति-उद्धरणम्',
        rule: node.isSubClauseTinanta
          ? `Subordinate finite clause verb (${mm.sa}) linked to ${primary.surface}`
          : `Embedded clause predicate (${mm.sa}) linked via इति to ${primary.surface}`,
      });
      continue;
    }

    if (mm.kind === 'sati_saptami') {
      const satiAbhiEdge = graph.edges.find(e => e.sourceId === node.id && e.relation === mm.abhi);
      const hostInfo = satiAbhiEdge ? realizedByNodeId.get(satiAbhiEdge.targetId) : null;
      const lg = hostInfo?.linga || node.krdLinga || 'm';
      const vac = hostInfo?.vac ?? node.krdVac ?? 0;
      let krdStem = '';
      if (PaniniEngine.vidyut && node.dhatu && mm.pratyayaId) {
        const pfxK = splitPrefixes(node.prefix);
        const kRes = PaniniEngine.deriveKrdanta(node.dhatu, mm.pratyayaId, pfxK.length ? { prefixes: pfxK } : {});
        if (kRes.forms.length) krdStem = kRes.forms[0].deva;
        if (kRes.krdantaArgs) {
          const subTbl = PaniniEngine.deriveSubantaTableWithSteps({ krdanta: kRes.krdantaArgs }, lg, { includeSambodhana: false });
          if (subTbl && subTbl[6] && subTbl[6][vac]?.length) {
            const opts = subTbl[6][vac];
            const exact = opts.find(x => wordsEquivalent(x.deva, node.surface));
            word = (exact || opts[0]).deva;
          }
        }
      }
      const sutra = mm.pratyayaId === 'kta' && mm.abhi === 'karta' ? '२.३.३७ + ३.४.७२' : '२.३.३७';
      const prDeva = mm.pratyayaId === 'shatr' ? 'शतृँ' : (mm.pratyayaId === 'shanach' ? 'शानच्' : 'क्त');
      const rule = `यस्य च भावेन भावलक्षणम् — सति-सप्तमी ${mm.sa} agreeing with ${hostInfo ? hostInfo.word : 'subject'} (${lg === 'm' ? 'पुं.' : lg === 'f' ? 'स्त्री.' : 'नपुं.'} सप्तमी ${VAC_SHORT[vac]})`;
      realizedByNodeId.set(node.id, {
        word,
        stem: (node.prefix ? node.prefix.split(',').map(slp1ToDeva).join('+') + '+' : '') + (node.dhatu?.r || '') + '+' + prDeva,
        krdStem,
        linga: lg, vib: 6, vac,
        roleLabel: mm.sa,
        sutra,
        rule,
      });
      continue;
    }

    const subTargetDhatu = node.isNamaDhatu && node.namaStem
      ? { isNamaDhatu: true, namaStem: node.namaStem, namaSanadi: node.namaSanadi || 'kyac' }
      : node.dhatu;
    if (PaniniEngine.vidyut && subTargetDhatu && mm.pratyayaId) {
      const pfxSub = splitPrefixes(node.prefix);
      const sanSub = Array.isArray(node.sanadiChain) && node.sanadiChain.length ? node.sanadiChain : [];
      const opts = mm.pratyayaId === 'lyap' ? { prefixes: pfxSub.length ? pfxSub : ['pra'] } : (pfxSub.length ? { prefixes: pfxSub } : {});
      if (sanSub.length) opts.sanadi = sanSub;
      const kRes = PaniniEngine.deriveKrdanta(subTargetDhatu, mm.pratyayaId, opts);
      if (kRes.forms.length) word = kRes.forms[0].deva;
    }
    const sutra = mm.pratyayaId === 'lyap' ? '७.१.३७' : (mm.pratyayaId === 'tumun' ? '३.३.१०' : '३.४.२१');
    const rule = mm.pratyayaId === 'lyap'
      ? 'समासेऽनञ्पूर्वे क्त्वो ल्यप् — Prefixed prior action (अव्यय)'
      : (mm.pratyayaId === 'tumun'
        ? 'तुमुन्ण्वुलौ क्रियायां क्रियार्थायाम् — Purpose infinitive (अव्यय)'
        : 'समानकर्तृकयोः पूर्वकाले — Prior action sharing कर्ता (अव्यय)');
    realizedByNodeId.set(node.id, { word, roleLabel: mm.sa, sutra, rule });
  }

  // Step 4: Realize Primary Kriyā (Tiṅanta OR Independent Kṛdanta Kriyāpada!)
  let primaryWord = primary.surface;
  let primarySutra = '३.१.६८';
  let primaryRule = '';
  const abhiInfo = abhihitaEntity ? realizedByNodeId.get(abhihitaEntity.id) : null;

  const primaryTargetDhatu = primary.isNamaDhatu && primary.namaStem
    ? { isNamaDhatu: true, namaStem: primary.namaStem, namaSanadi: primary.namaSanadi || 'kyac' }
    : primary.dhatu;
  const primarySanChain = Array.isArray(primary.sanadiChain) && primary.sanadiChain.length
    ? primary.sanadiChain
    : ((SANADI_GLOSS.find(s => s.key === (primary.sanadiKey || '')) || {}).sanadi || []);
  const primarySanLabel = primarySanChain.length
    ? primarySanChain.map(sid => SANADI_ATOMS.find(a => a.id === sid)?.sa || sid).join('+')
    : '';

  if (pMM.kind === 'tinanta' && PaniniEngine.vidyut && primaryTargetDhatu) {
    const pur = pMM.abhi === 'bhava' ? 0 : (abhihitaEntity ? getPersonForEntity(abhihitaEntity) : (primary.purusha ?? 0));
    const vac = pMM.abhi === 'bhava' ? 0 : (abhiInfo?.vac ?? primary.vacana ?? 0);
    const sanSpec = SANADI_GLOSS.find(s => s.key === (primary.sanadiKey || '')) || SANADI_GLOSS[0];
    const effPrayoga = (pMM.prayoga === 'Karmani' || pMM.prayoga === 'Bhave') ? pMM.prayoga : (sanSpec.key ? sanSpec.prayoga : pMM.prayoga);
    const reqPada = effPrayoga !== 'Kartari' ? 'Atmanepada' : (primary.padaFilter || null);
    let grid = PaniniEngine.deriveTinantaTable(primaryTargetDhatu, {
      lakara: primary.lakara || 'Lat',
      prayoga: effPrayoga,
      sanadi: primarySanChain,
      prefixes: splitPrefixes(primary.prefix),
      pada: reqPada,
    });
    let arshaAtmane = false;
    if ((!grid || !grid[pur] || !grid[pur][vac]?.length) && reqPada === 'Atmanepada' && effPrayoga === 'Kartari') {
      grid = PaniniEngine.deriveTinantaTable(primaryTargetDhatu, {
        lakara: primary.lakara || 'Lat',
        prayoga: effPrayoga,
        sanadi: primarySanChain,
        prefixes: splitPrefixes(primary.prefix),
        pada: null,
      });
      arshaAtmane = true;
    }
    if (grid && grid[pur] && grid[pur][vac]?.length) {
      const opts = grid[pur][vac];
      const exactMatch = opts.find(c => c.deva === primary.norm || c.deva === primary.surface);
      const nonTat = opts.find(c => !/ता[त्द्]$/.test(c.deva));
      primaryWord = (exactMatch || nonTat || opts[0]).deva;
      if (arshaAtmane && primaryWord.endsWith('ति')) primaryWord = primaryWord.slice(0, -2) + 'ते';
    }
    const sanBadge = primarySanLabel || (sanSpec.key ? sanSpec.sa : '');
    primarySutra = primary.isNamaDhatu ? '३.१.८ + ३.१.३२' : (sanBadge ? '३.१.३२ सनाद्यन्ता धातवः' : (effPrayoga === 'Kartari' ? '१.४.१०१ + ३.४.६९' : '३.१.६७ + १.३.१३'));
    primaryRule = `${pMM.sa}${sanBadge ? ' + ' + sanBadge : ''} (${primary.lakara}) — agrees with ${pMM.abhi === 'bhava' ? 'भाव (प्रथम एक.)' : `${abhiInfo?.word || 'अभिहित'} (${PUR_SHORT[pur]} ${VAC_SHORT[vac]})`}`;
    realizedByNodeId.set(primary.id, {
      word: primaryWord,
      pur,
      vac,
      roleLabel: 'मुख्य-क्रिया (' + pMM.sa + (sanBadge ? ' + ' + sanBadge : '') + ')',
      sutra: primarySutra,
      rule: primaryRule,
    });
  } else if (pMM.kind === 'krdanta_kriya' && PaniniEngine.vidyut && primaryTargetDhatu && pMM.pratyayaId) {
    const pfxP = splitPrefixes(primary.prefix);
    const kOptsP = {};
    if (pfxP.length) kOptsP.prefixes = pfxP;
    if (primarySanChain.length) kOptsP.sanadi = primarySanChain;
    const kRes = PaniniEngine.deriveKrdanta(primaryTargetDhatu, pMM.pratyayaId, kOptsP);
    // Under ३.४.७० (तयोरेव कृत्यक्तखलर्थाः), when a कृत्य or क्त has NO अभिहित कर्म entity (e.g. मम कर्तव्यम्, मया कर्तव्यम्, तेन पठितव्यम्, बालकेन हसितम्),
    // it is भावे (impersonal) → ALWAYS नित्य-नपुंसकलिङ्ग एकवचनम् ('n', 0), NEVER masculine 'm'!
    const isBhaveKrd = (pMM.abhi === 'bhava') || (!abhiInfo && (KRTYA_MODES.has(primary.manifestMode) || primary.manifestMode === 'krt_kta'));
    const lg = isBhaveKrd ? 'n' : (abhiInfo?.linga || primary.krdLinga || 'm');
    const vac = isBhaveKrd ? 0 : (abhiInfo?.vac ?? primary.krdVac ?? 0);
    if (kRes.krdantaArgs) {
      const subTbl = PaniniEngine.deriveSubantaTableWithSteps({ krdanta: kRes.krdantaArgs }, lg, { includeSambodhana: false });
      if (subTbl && subTbl[0] && subTbl[0][vac]?.length) primaryWord = subTbl[0][vac][0].deva;
      else if (kRes.forms.length) primaryWord = kRes.forms[0].deva;
    }
    primarySutra = pMM.pratyayaId === 'lyut' ? '३.३.११५' : (KRTYA_MODES.has(primary.manifestMode) ? '३.१.९६ / ३.४.७०' : '३.२.१०२ / ३.४.७०');
    primaryRule = `${pMM.sa} — ${isBhaveKrd ? 'नित्य-नपुं. एकवचनम् (भावे ★ — ३.४.७०)' : `समानाधिकरण with अभिहित ${abhiInfo?.word || ''} (${lg === 'm' ? 'पुं.' : lg === 'f' ? 'स्त्री.' : 'नपुं.'} प्रथमा ${VAC_SHORT[vac]})`}`;
    realizedByNodeId.set(primary.id, {
      word: primaryWord,
      krdStem: kRes.forms.length ? kRes.forms[0].deva : '',
      isBhaveKrd,
      linga: lg, vib: 0, vac,
      roleLabel: 'मुख्य-क्रिया (' + pMM.sa + (isBhaveKrd && pMM.abhi !== 'bhava' ? ' • भावे' : '') + ')',
      sutra: primarySutra,
      rule: primaryRule,
    });
  } else {
    realizedByNodeId.set(primary.id, {
      word: primaryWord,
      roleLabel: 'मुख्य-क्रिया (' + pMM.sa + ')',
      sutra: primarySutra,
      rule: primaryRule,
    });
  }

  // Step 5: Assemble canonical Sanskrit SOV sentence order
  //   1) सति-सप्तमी locative-absolute clauses first (temporal setting: e.g. चित्रकूटं गते रामे)
  //   2) Primary कर्ता (with its विशेषण / षष्ठी / समानाधिकरण modifiers: e.g. राजा दशरथः)
  //   3) समानकर्तृक sub-kriyā clauses (क्त्वा / ल्यप् / तुमुँन्)
  //   4) Main-clause Kārakas + Primary Kriyā!
  const orderedNodes = [];
  const placed = new Set();
  const pushOrdered = (n) => { if (n && !placed.has(n.id)) { placed.add(n.id); orderedNodes.push(n); } };

  const visitingMod = new Set();
  const attachModifiers = (ent) => {
    if (!ent || visitingMod.has(ent.id)) return;
    visitingMod.add(ent.id);
    for (const e of graph.edges) {
      if (e.sourceId === ent.id && (e.relation === 'sambandha' || e.relation === 'visheshana' || e.relation === 'upapada')) {
        attachModifiers(graph.nodes.find(x => x.id === e.targetId));
      }
      if (e.targetId === ent.id && e.relation === 'samanadhikarana') {
        const vk = graph.nodes.find(x => x.id === e.sourceId);
        if (vk) {
          graph.edges.filter(x => x.sourceId === vk.id && x.relation !== 'samanadhikarana').forEach(x => attachModifiers(graph.nodes.find(y => y.id === x.targetId)));
          pushOrdered(vk);
        }
      }
    }
    pushOrdered(ent);
  };

  // 1) सति-सप्तमी clauses first (preserving natural order between participle and its सप्तमी subject!)
  for (const sk of graph.nodes.filter(n => n.role === 'kriya' && n.kriyaRole === 'sub' && getManifestMeta(n.manifestMode).kind === 'sati_saptami')) {
    const skMM = getManifestMeta(sk.manifestMode);
    const satiSubjEdge = graph.edges.find(e => e.sourceId === sk.id && e.relation === skMM.abhi);
    const satiSubj = satiSubjEdge ? graph.nodes.find(x => x.id === satiSubjEdge.targetId) : null;
    const otherEdges = graph.edges.filter(e => e.sourceId === sk.id && e !== satiSubjEdge);
    const subjBeforeSk = satiSubj && graph.nodes.indexOf(satiSubj) < graph.nodes.indexOf(sk);
    if (subjBeforeSk) attachModifiers(satiSubj);
    otherEdges.forEach(e => {
      const t = graph.nodes.find(x => x.id === e.targetId);
      if (t) attachModifiers(t);
    });
    pushOrdered(sk);
    if (satiSubj && !subjBeforeSk) attachModifiers(satiSubj);
  }

  // 1B) Independent coordinated / correlative sub-clauses (clause: sub) before main clause
  for (const sk of graph.nodes.filter(n => n.role === 'kriya' && n.kriyaRole === 'sub' && n.isSubClauseTinanta)) {
    graph.edges.filter(e => e.sourceId === sk.id && !String(e.relation || '').startsWith('ext:')).forEach(e => {
      const t = graph.nodes.find(x => x.id === e.targetId);
      if (t && t.role !== 'kriya') attachModifiers(t);
    });
    pushOrdered(sk);
  }

  // 2) Primary कर्ता
  const kartaEdge = pEdges.find(e => e.relation === 'karta' && e.isAbhihita) || pEdges.find(e => e.relation === 'karta');
  if (kartaEdge) attachModifiers(graph.nodes.find(n => n.id === kartaEdge.targetId));

  // 3) समानकर्तृक sub-kriyā clauses (क्त्वा / ल्यप् / तुमुँन्)
  for (const sk of graph.nodes.filter(n => n.role === 'kriya' && n.kriyaRole === 'sub' && !n.isSubClauseTinanta && getManifestMeta(n.manifestMode).kind !== 'sati_saptami')) {
    if (sk.isItiClause) {
      const skItiEdge = graph.edges.find(e => e.sourceId === sk.id && e.relation === 'avyaya');
      graph.edges.filter(e => e.sourceId === sk.id && e !== skItiEdge && !String(e.relation || '').startsWith('ext:')).forEach(e => {
        const t = graph.nodes.find(x => x.id === e.targetId);
        if (t) attachModifiers(t);
      });
      pushOrdered(sk);
      if (skItiEdge) pushOrdered(graph.nodes.find(x => x.id === skItiEdge.targetId));
      continue;
    }
    graph.edges.filter(e => e.sourceId === sk.id && e.relation !== 'karta').forEach(e => {
      const t = graph.nodes.find(n => n.id === e.targetId);
      if (t) attachModifiers(t);
    });
    pushOrdered(sk);
  }

  // 4) Remaining entities in canonical Kāraka order
  const CANON_ORDER = ['sambodhana', 'adhikarana', 'apadana', 'sampradana', 'karana', 'hetu', 'kriyavisheshana', 'avyaya', 'karma'];
  for (const rKey of CANON_ORDER) {
    for (const e of pEdges.filter(x => x.relation === rKey)) {
      const t = graph.nodes.find(n => n.id === e.targetId);
      if (t && t.role !== 'kriya') attachModifiers(t);
    }
  }
  for (const n of graph.nodes) {
    if (n.id !== primary.id) pushOrdered(n);
  }
  pushOrdered(primary);

  // Build sentence (applying gentle final म् -> ं sandhi before consonants!) & traceability list
  const words = [];
  const surfaceOrdered = orderedNodes.filter(n => !n.isVirtual);
  for (let i = 0; i < surfaceOrdered.length; i++) {
    const n = surfaceOrdered[i];
    const info = realizedByNodeId.get(n.id);
    if (!info) continue;
    let w = info.word;
    const nextW = (i + 1 < surfaceOrdered.length) ? (realizedByNodeId.get(surfaceOrdered[i + 1].id)?.word || '') : '';
    if (w.endsWith('म्') && nextW && /^[कखगघङचछजझञटठडढणतथदधनपफबभमयरलवशषसह]/.test(nextW)) {
      w = w.slice(0, -2) + 'ं';
    }
    // Compute live compositional English meaning (base + prefix + pratyaya + vibhakti/lakara -> finalEn)
    let meaning = null;
    if (n.role === 'kriya') {
      const nMM = getManifestMeta(n.manifestMode);
      if (nMM.kind === 'tinanta') {
        meaning = PaniniEngine.composeEnglishMeaning({
          kind: 'tinanta',
          dhatu: n.dhatu,
          prefix: n.prefix || '',
          sanadiKey: n.sanadiKey || '',
          prayoga: nMM.prayoga,
          lakara: n.lakara || 'Lat',
          purusha: info.pur ?? n.purusha ?? 0,
          vacana: info.vac ?? n.vacana ?? 0,
          customEn: n.customEn || '',
        });
      } else {
        meaning = PaniniEngine.composeEnglishMeaning({
          kind: 'subanta',
          stem: info.stem || n.surface,
          isKrdanta: true,
          isAvyaya: nMM.kind === 'sub_kriya',
          dhatu: n.dhatu,
          prefix: n.prefix || '',
          krtId: nMM.pratyayaId,
          linga: info.linga || 'm',
          vibhakti: info.vib ?? 0,
          vacana: info.vac ?? 0,
          customEn: n.customEn || '',
        });
      }
    } else if (n.role === 'avyaya') {
      meaning = PaniniEngine.composeEnglishMeaning({
        kind: 'subanta',
        stem: n.norm || n.surface,
        isAvyaya: true,
        customEn: n.customEn || n.avyayaGloss || '',
      });
    } else {
      const c = n.candidates[n.selectedCandidateIdx] || n.candidates[0];
      meaning = PaniniEngine.composeEnglishMeaning({
        kind: 'subanta',
        stem: c ? c.stem : n.surface,
        isKrdanta: !!n.krtId && !!n.dhatu,
        dhatu: n.dhatu || null,
        prefix: n.prefix || '',
        krtId: n.krtId || '',
        linga: info.linga || c?.linga || 'm',
        vibhakti: info.vib ?? c?.vibhakti ?? 0,
        vacana: info.vac ?? c?.vacana ?? 0,
        customEn: n.customEn || '',
      });
    }

    const matchesInput = wordsEquivalent(n.surface, w);
    words.push(w);
    trace.push({
      nodeId: n.id,
      original: n.surface,
      manifested: w,
      matchesInput,
      stem: info.stem || (n.candidates?.[n.selectedCandidateIdx]?.stem || ''),
      krdStem: info.krdStem || '',
      isBhaveKrd: !!info.isBhaveKrd,
      linga: info.linga || null,
      vib: info.vib ?? null,
      vac: info.vac ?? null,
      pur: info.pur ?? null,
      roleLabel: info.roleLabel,
      vibLabel: info.vib !== undefined && info.vib !== null ? `${VIB_SHORT[info.vib]} ${VAC_SHORT[info.vac]}` : 'अव्यय / तिङन्त',
      sutra: info.sutra,
      rule: info.rule,
      meaning,
    });
  }

  const diffs = trace
    .filter(t => !t.matchesInput)
    .map(t => ({
      nodeId: t.nodeId,
      original: t.original,
      manifested: t.manifested,
      roleLabel: t.roleLabel,
      vibLabel: t.vibLabel,
      sutra: t.sutra,
    }));
  const matched = trace.length - diffs.length;

  return {
    sentence: words.join(' ') + ' ।',
    trace,
    validation: {
      total: trace.length,
      matched,
      isExact: diffs.length === 0,
      diffs,
    },
  };
}

/**
 * PaniniGraph v7.6 Browser Client — Pure Order-Invariant Paninian Yogyata & Sub-Clause Solver
 * ==============================================================================================
 * Runs CodeIsAbstract/PaniniGraph-70M v7.6 (34.70 MB INT8 ONNX / 44.97 MB WASM-safe Web-INT8,
 * ~0.55-1.65 ms/sent, 27.15M params, ZERO positional features -> mathematically 0.00% free-word-order drop!)
 * 100% client-side in the browser alongside our deterministic Stage 1/2/4/5 Paninian Sub-Clause
 * Factorizer, Star-on-Visheshya Anti-Chaining, Shadow V5/V6 Syncretism, Multi-Clause Scoper,
 * Exact Global Akanksha Beam Solver & Shared-Slot DAG.
 * v7.6: dynamic Kosha 2.2.24 Bahuvrihi (v7_kosha_fixed_linga.json), M.2.1/N.2.1 multi-gender shadow
 * lattice, Upasarga valency 1.4.37-53, copula `ca` pronoun-subject lock, 2.3.66 krt_lyut + 1.4.33 enclitic
 * Sampradana, 2.3.19 saha-guarded 3.4.72 kta & 3-clause Lot/VidhiLin scoping.
 *
 * Locked 28-Input / 6-Output ONNX Contract (V7_DESIGN_CONFIRMATION.md):
 *   - Shared Lexical + CharCNN + Audited 362/362 Amarakosha Ontology Encoder (E_lex)
 *   - Head 1 (yogyata_kriya_arg):     Pairwise (Kriya, Role, Arg) semantic plausibility (Tinanta + Kridanta!)
 *   - Head 2 (samarthya_mod_pair):    Order-invariant Noun-Modifier / 5-Way Shashthi / 2.3.41 Nirdharana / 2.3.65 scorer
 *   - Head 3 (subclause_reranker):    4-Layer Set-Transformer global multi-Kriya sub-clause reranker
 */

import {
  ONTOLOGY_LIST,
  EDGE_LABELS,
  AI_LABEL_TO_VAKYA_REL,
  buildVakyaRecordFromGraph,
  applyAIPredictionToGraph,
} from './paninigraph_client.js?v=20261231b';

export const V7_MODEL_VERSION = 'v7.6';
const V7_CACHE_NAME = 'paninigraph-v7-6';
const V7_HF_BASE = 'https://huggingface.co/CodeIsAbstract/PaniniGraph-70M/resolve/v7.6';
const ORT_CDN = 'https://cdn.jsdelivr.net/npm/onnxruntime-web@1.20.1/dist/ort.min.mjs';
const ORT_WASM_DIR = 'https://cdn.jsdelivr.net/npm/onnxruntime-web@1.20.1/dist/';
const MAX_CHARS = 20;

const ONTOLOGY_TO_ID = Object.fromEntries(ONTOLOGY_LIST.map((k, i) => [k, i]));
const EDGE_LABEL_TO_ID = Object.fromEntries(EDGE_LABELS.map((k, i) => [k, i]));

export const MOD_REL_LABELS = [
  'NO_LINK',
  'VISHESHANA_ATTRIBUTIVE',
  'VIDHEYA_VISHESHANA',
  'APPOSITION',
  'SAMANADHIKARANA_SHARED_ENTITY',
  'SHESHA_SHASHTHI_SVASVAMI',
  'SHESHA_SHASHTHI_AVAYAVA',
  'SHESHA_SHASHTHI_JANYAJANAKA',
  'SHESHA_SHASHTHI_VIKARA',
  'SHESHA_SHASHTHI_OTHER',
  'KARMA_2_3_65',
  'KARTA_2_3_65',
];
const MOD_REL_TO_ID = Object.fromEntries(MOD_REL_LABELS.map((k, i) => [k, i]));

const UPASARGA_LIST = [
  '<PAD>', 'pra', 'parA', 'apa', 'sam', 'anu', 'ava', 'nis', 'nir', 'dus', 'dur',
  'vi', 'A', 'AN', 'ni', 'aDi', 'api', 'ati', 'su', 'ud', 'ut', 'aBi', 'prati', 'pari', 'upa',
];
const UPASARGA_TO_ID = Object.fromEntries(UPASARGA_LIST.map((k, i) => [k, i]));
const LINGA_BASE_TO_ID = { '<NA>': 0, M: 1, F: 2, N: 3, TRI: 4, AVY: 5, NITYA_M: 6, NITYA_F: 7, NITYA_N: 8 };
const LINGA_USED_TO_ID = { '<NA>': 0, M: 1, F: 2, N: 3, AVY: 4 };
const KARMAKATVA_TO_ID = { '<NA>': 0, AKARMAKA: 1, SAKARMAKA: 2, DVIKARMAKA: 3 };
const ABHIHITA_TO_ID = { '<NA>': 0, KARTA: 1, KARMA: 2, BHAVA: 3 };
const SANADI_TO_ID = { '<NA>': 0, nic: 1, san: 2, yan: 3, yanluk: 4, kyac: 5, kyan: 6, kamac: 7 };
const KRT_CLASS_TO_ID = {
  '<NA>': 0, NONE_TINANTA: 1, KTA: 2, KTAVATU: 3, SHATRI: 4, SHANAC: 5,
  KTVA_LYAP: 6, TUMUN: 7, KRITYA_TAVYAT_ANIYAR_YAT: 8, TRIN_NVUL: 9, LYUT_GHAN_KTIN: 10, OTHER_KRIT: 11,
};

// Panini 3.4.72: gatyarthAkarmakaSlizazINsTAsavasajanaruhajIryatiByaSca (active kta!)
const PANINI_3_4_72_ROOTS = new Set([
  'gam', 'gamlx', 'gaml', 'yA', 'i', 'iR', 'iN', 'ik', 'cal', 'car', 'vraj', 'pad',
  'sTA', 'As', 'SI', 'SIN', 'vas', 'jan', 'janI', 'ruh', 'Sliz', 'jF', 'jf',
  'pat', 'patlx', 'BU', 'as', 'vft', 'vfD', 'siD', 'sidD', 'viS', 'sf', 'plu',
  'dru', 'DAv', 'kram', 'tF', 'tf', 'svap', 'mf', 'jIv', 'has', 'rud', 'krIq',
  'tuz', 'kup', 'BI', 'lajj', 'rAj', 'SuB', 'dIp', 'BAs', 'naS', 'ram', 'sAd',
  'sad', 'Sram', 'klam', 'mfz', 'kzuB', 'sru', 'syand', 'prAp', 'Ap', 'nam',
  'ud+i', 'A+gam', 'pra+viS', 'ni+vas', 'upa+viS', 'prati+sTA', 'kas', 'vi+kas', 'Bram',
]);
const UPASARGA_1_4_48_SET = new Set(['upa', 'anu', 'aDi', 'A', 'AN']);
const UPASARGA_1_4_46_ROOTS = new Set(['SI', 'SIN', 'sTA', 'As']);
const VERBAL_KRT_CLASSES = new Set([
  'KTA', 'KTAVATU', 'SHATRI', 'SHANAC', 'KTVA_LYAP', 'TUMUN',
  'KRITYA_TAVYAT_ANIYAR_YAT', 'TRIN_NVUL',
]);

// Panini 2.3.41 (yataSca nirDAraRam): superlative / comparative / selectional O10 adjective heads (v7.3)
const SUPERLATIVE_ADJ_STEMS = new Set([
  'vara', 'pravara', 'sattama', 'SrezWa', 'uttama', 'varizWa', 'pramuKa', 'aDama', 'jyezWa', 'kanizWa',
  'garizWa', 'laGizWa', 'balizWa', 'pavitratama', 'unnatatama', 'mahattama',
  'priyatama', 'SrezWatama', 'uttamatama', 'prADAnyA', 'pramuKatama', 'agrya',
  'muKya', 'viSizwa', 'nikfzwa', 'praveka', 'uttara', 'para', 'parama',
]);

// Concrete non-adjective nouns / pronouns ending in -in/-min/-mat/-vat that must NOT trigger possessive Taddhita flag (v7.3 patch 0a40d35)
const POSSESSIVE_TADDHITA_NOUN_EXCLUSIONS = new Set([
  'pakzin', 'hastin', 'karin', 'mantrin', 'svAmin', 'Silpin', 'paTin',
  'grAmin', 'hanumat', 'marut', 'parvata', 'padmin', 'saKin', 'aSvin',
  'Bavat', 'himavat', 'sarasvat', 'sAraTin',
]);

function isSuperlativeAdjNode(node) {
  const st = node?.stem_slp1 || '';
  if (SUPERLATIVE_ADJ_STEMS.has(st)) return true;
  if (st.length >= 5 && (st.endsWith('tama') || st.endsWith('izWa'))) return true;
  if (st.length >= 6 && st.endsWith('Iyas')) return true;
  if (st.length >= 6 && st.endsWith('tara') && (
    node.node_ont_mh?.[ONTOLOGY_TO_ID.O10_QUALITY_GUNA] > 0.5
    || node.node_linga_base === LINGA_BASE_TO_ID.TRI
  )) return true;
  return false;
}

function isPossessiveTaddhitaAdjNode(node) {
  const st = node?.stem_slp1 || '';
  if (st.length < 5 || POSSESSIVE_TADDHITA_NOUN_EXCLUSIONS.has(st)) return false;
  const ont = node.node_ont_mh;
  if (ont && (
    ont[ONTOLOGY_TO_ID.O2_ANIMAL_PRANI] > 0.5
    || ont[ONTOLOGY_TO_ID.O6_PLACE_SPACE] > 0.5
    || ont[ONTOLOGY_TO_ID.O8_PATH_ADHVA] > 0.5
  )) return false;
  if (st.endsWith('vin') || st.endsWith('min') || st.endsWith('mat') || st.endsWith('vat')) return true;
  if (st.endsWith('in') && !st.endsWith('din') && !st.endsWith('pin')) return true;
  return false;
}

// v7.4 ISSUE-0004: Upapada-Kvip (3.2.61) / Upapada-Ka / Upapada-Da & Trilinga qualifier stems
const UPAPADA_QUALIFIER_STEMS = new Set([
  'vAgvid', 'vedavid', 'Darmavid', 'tattvavid', 'SAstravid', 'sarvavid', 'brahmavid', 'satyavid',
  'kAlavid', 'nayavid', 'nyAyavid', 'Atmavid', 'yogavid', 'kalAvid',
  'sarvajYa', 'DarmajYa', 'kftajYa', 'vedajYa', 'SAstrajYa', 'marmaJYa', 'tatvajYa', 'tattvajYa', 'lokajYa',
  'duzkft', 'sukft', 'puRyakft', 'pApakft', 'Darmakft', 'satyakft', 'upakft', 'indrajit', 'DarmaBft', 'SastraBft',
  'vidvas',
]);
const UPAPADA_KVIP_EXCLUSIONS = new Set([
  'yajYa', 'mahAyajYa', 'devayajYa', 'pitfyajYa', 'brahmayajYa', 'BUtayajYa',
  'aSvameDayajYa', 'vidyA', 'prajYA', 'saMjYA', 'AjYA', 'pratijYA',
]);
const CONCRETE_GROUP_NOUNS = new Set([
  'jana', 'nara', 'puruza', 'muni', 'fzi', 'kavi', 'deva', 'sura', 'rAjan', 'nfpa', 'siMha', 'mfga',
  'pakzin', 'bAla', 'bAlaka', 'Sizya', 'CAtra', 'dvija', 'brAhmaRa', 'kzatriya', 'vIra', 'SUra', 'yoDa', 'sEnika',
  'sajjana', 'durjana', 'prajA', 'strI', 'nArI', 'mitra', 'saKi', 'banDu', 'guru', 'AcArya', 'paRqita',
  'paSu', 'Kaga', 'gaja', 'aSva', 'vfkza', 'parvata', 'nadI', 'grAma', 'nagara', 'SAstra', 'veda', 'granTa',
]);

function isUpapadaQualifierStem(stem) {
  const st = String(stem || '').trim();
  if (!st || CONCRETE_GROUP_NOUNS.has(st) || UPAPADA_KVIP_EXCLUSIONS.has(st)) return false;
  if (UPAPADA_QUALIFIER_STEMS.has(st)) return true;
  if (st.length >= 5 && !st.endsWith('yajYa') && (st.endsWith('vid') || st.endsWith('kft') || st.endsWith('jit') || st.endsWith('Bft') || st.endsWith('jYa'))) return true;
  return false;
}

function isUpapadaQualifierNode(node) {
  return isUpapadaQualifierStem(node?.stem_slp1 || '');
}

function isQualifierV6Node(node) {
  if (!node) return false;
  if (CONCRETE_GROUP_NOUNS.has(node.stem_slp1)) return false;
  return isUpapadaQualifierNode(node)
    || Boolean(node.is_compound_qualifier)
    || Boolean(node.is_structural_bahuvrihi)
    || TRILINGA_ADJ_STEMS.has(node.stem_slp1)
    || isPossessiveTaddhitaAdjNode(node)
    || (node.node_linga_base === LINGA_BASE_TO_ID.TRI)
    || (node.node_ont_mh?.[ONTOLOGY_TO_ID.O10_QUALITY_GUNA] > 0.5)
    || (node.krt_class_str && ['KTA', 'KTAVATU', 'SHATRI', 'SHANAC', 'KRITYA_TAVYAT_ANIYAR_YAT'].includes(node.krt_class_str));
}

function isConcreteGroupV6Node(node) {
  if (!node || isQualifierV6Node(node)) return false;
  return CONCRETE_GROUP_NOUNS.has(node.stem_slp1)
    || ['tad', 'etad', 'idam', 'yad'].includes(node.stem_slp1)
    || (node.node_ont_mh?.[ONTOLOGY_TO_ID.O1_HUMAN_DEVA] > 0.5)
    || (node.node_ont_mh?.[ONTOLOGY_TO_ID.O2_ANIMAL_PRANI] > 0.5);
}

const TRILINGA_ADJ_STEMS = new Set([
  'vara', 'pravara', 'sattama', 'agrya', 'muKya', 'jyezWa', 'kanizWa',
  'nirata', 'rata', 'yukta', 'parAyaRa', 'tatpara', 'Asakta', 'asakta', 'sakta',
  'aBiyukta', 'saMyukta', 'niyukta', 'anvita', 'upeta', 'sampanna', 'rahita', 'hIna', 'sahita', 'sameta',
  'samarTa', 'sadfSa', 'tulya', 'ekapriyadarSana', 'priyadarSana',
  'nIla', 'sundara', 'maDura', 'satya', 'priya', 'uttama', 'mahat', 'mahAn',
  'vIra', 'SUra', 'sADu', 'dIrGa', 'hrasva', 'kfzRa', 'Sukla', 'rakta', 'pIta',
  'harita', 'navIna', 'purARa', 'nUtana', 'uttara', 'pUrva', 'dakziRa', 'paScima',
  'sarva', 'viSva', 'anya', 'eka', 'dvi', 'tri', 'catur', 'bahu', 'alpa',
  'SIGra', 'manda', 'tIvra', 'mfdu', 'kaWina', 'sTUla', 'sUkzma', 'SuBa', 'aSuBa',
  'pApa', 'puRya', 'hita', 'ahita', 'yogya', 'yogyA', 'kuSala', 'nipuRa', 'vidvas',
  'paRqita', 'mUrKa', 'Dfzwa', 'SAnta', 'krudDa', 'prIta', 'duHKita', 'suKita',
  'supta', 'alasa', 'avidya', 'vAgvid', 'vedavid', 'Darmavid', 'tattvavid', 'sarvavid', 'duzkft', 'DarmajYa', 'sarvajYa',
  'pItAmbara', 'caturBuja', 'nIlakaRWa', 'mahAbAhu', 'daSAnana', 'jitendriya',
  'kftakftya', 'prAptakAla', 'rAjaputra', 'DarmAtman', 'mahAtman', 'lokABirAma', 'parama', 'kARa', 'KaYja',
  'SrezWa', 'varizWa', 'pramuKa', 'aDama', 'baDira', 'anDa', 'pavitra', 'pavitratama', 'unnatatama',
  'tapasvin', 'tejasvin', 'manasvin', 'yaSasvin', 'jYAnin', 'balin', 'guRin',
  'SrImat', 'budDimat', 'balavat', 'Danavat', 'Bagavat', 'amara', 'nitya', 'caYcala',
]);

// Audited v7.0-v7.4 Amarakosha ontology overlay
const V7_ONTOLOGY_PATCHES = {
  Atman: [ONTOLOGY_TO_ID.O1_HUMAN_DEVA, ONTOLOGY_TO_ID.O13_ABSTRACT_VALUE_GOAL],
  amara: [ONTOLOGY_TO_ID.O10_QUALITY_GUNA, ONTOLOGY_TO_ID.O1_HUMAN_DEVA],
  vidyAlaya: [ONTOLOGY_TO_ID.O6_PLACE_SPACE],
  pAWaSAlA: [ONTOLOGY_TO_ID.O6_PLACE_SPACE],
  cikitsAlaya: [ONTOLOGY_TO_ID.O6_PLACE_SPACE],
  ayoDyA: [ONTOLOGY_TO_ID.O6_PLACE_SPACE],
  citrakUwa: [ONTOLOGY_TO_ID.O6_PLACE_SPACE],
  kASi: [ONTOLOGY_TO_ID.O6_PLACE_SPACE],
  kASI: [ONTOLOGY_TO_ID.O6_PLACE_SPACE],
  vEkuRWa: [ONTOLOGY_TO_ID.O6_PLACE_SPACE],
  mAMsa: [ONTOLOGY_TO_ID.O9_SUBSTANCE_DRAVYA],
  modaka: [ONTOLOGY_TO_ID.O9_SUBSTANCE_DRAVYA],
  dugDa: [ONTOLOGY_TO_ID.O9_SUBSTANCE_DRAVYA],
  siMhAsana: [ONTOLOGY_TO_ID.O5_TOOL_WEAPON_ARTIFACT],
  kARa: [ONTOLOGY_TO_ID.O10_QUALITY_GUNA],
  KaYja: [ONTOLOGY_TO_ID.O10_QUALITY_GUNA],
  parama: [ONTOLOGY_TO_ID.O10_QUALITY_GUNA],
  satya: [ONTOLOGY_TO_ID.O10_QUALITY_GUNA, ONTOLOGY_TO_ID.O13_ABSTRACT_VALUE_GOAL],
  Bikzuka: [ONTOLOGY_TO_ID.O1_HUMAN_DEVA],
  tApasa: [ONTOLOGY_TO_ID.O1_HUMAN_DEVA],
  santoza: [ONTOLOGY_TO_ID.O13_ABSTRACT_VALUE_GOAL],
  vinaya: [ONTOLOGY_TO_ID.O13_ABSTRACT_VALUE_GOAL],
  kzuDA: [ONTOLOGY_TO_ID.O13_ABSTRACT_VALUE_GOAL],
  paropakAra: [ONTOLOGY_TO_ID.O13_ABSTRACT_VALUE_GOAL],
  ahiMsA: [ONTOLOGY_TO_ID.O13_ABSTRACT_VALUE_GOAL],
  pApa: [ONTOLOGY_TO_ID.O13_ABSTRACT_VALUE_GOAL],
  jana: [ONTOLOGY_TO_ID.O1_HUMAN_DEVA],
  vAgvid: [ONTOLOGY_TO_ID.O10_QUALITY_GUNA, ONTOLOGY_TO_ID.O1_HUMAN_DEVA],
  vedavid: [ONTOLOGY_TO_ID.O10_QUALITY_GUNA, ONTOLOGY_TO_ID.O1_HUMAN_DEVA],
  Darmavid: [ONTOLOGY_TO_ID.O10_QUALITY_GUNA, ONTOLOGY_TO_ID.O1_HUMAN_DEVA],
  tattvavid: [ONTOLOGY_TO_ID.O10_QUALITY_GUNA, ONTOLOGY_TO_ID.O1_HUMAN_DEVA],
};

// Passive perception/naming/calling verbs that license V1 VIDHEYA_VISHESHANA in Karmani (e.g. muniH tApasaH dfSyate)
const PASSIVE_PRED_DHATUS = new Set([
  'DHATU:01.1143', // dfS (dfSyate)
  'DHATU:04.0073', // man (manyate)
  'DHATU:02.0058', // vac (ucyate)
  'DHATU:09.0043', // jYA (jYAyate)
  'DHATU:02.0039', // brU (ucyate/brUyate)
  'DHATU:10.0389', // kaT (kaTyate)
  'DHATU:10.0391', // gaR (gaRyate)
  'DHATU:08.0010', // kf (kriyate)
]);
const BAHUVRIHI_STEMS = new Set([
  'pItAmbara', 'caturBuja', 'nIlakaRWa', 'mahAbAhu', 'daSAnana', 'jitendriya',
  'kftakftya', 'DarmAtman', 'mahAtman', 'cakrapARi', 'SUlapARi', 'vIRApARi',
  'padmanABa', 'kamalanayana', 'candramuKa', 'rAjIvalocana', 'saPala', 'niHsva',
  'aputra', 'sapatnIka', 'sabAnDava', 'vItaBaya', 'gataprARa', 'labDakAma',
  'ekapriyadarSana', 'priyadarSana',
]);

// v7.5 WS-1A (Panini 2.2.24 vs 2.4.26): Fixed-gender concrete/abstract Uttarapada tails for structural Bahuvrihi detection
const FIXED_GENDER_BAHUVRIHI_TAILS = {
  netra: 'N', nayana: 'N', locana: 'N', akzi: 'N', akza: 'N',
  muKa: 'N', Anana: 'N', vadana: 'N', vaktra: 'N', hfdaya: 'N',
  Siras: 'N', aNga: 'N', SarIra: 'N', gAtra: 'N', udara: 'N',
  vastra: 'N', ambara: 'N', Danus: 'N', cakra: 'N', Sastra: 'N', astra: 'N',
  vrata: 'N', yaSas: 'N', bala: 'N', tejas: 'N', manas: 'N', cetas: 'N',
  vIrya: 'N', rUpa: 'N', darSana: 'N', varcas: 'N', Ayus: 'N',
  karman: 'N', kftya: 'N', Dana: 'N', indriya: 'N', Baya: 'N',
  mitra: 'N', Pala: 'N', puzpa: 'N', patra: 'N', kamala: 'N', utpala: 'N',
  bAhu: 'M', Buja: 'M', pARi: 'M', hasta: 'M', pAda: 'M',
  kaRWa: 'M', keSa: 'M', karRa: 'M', danta: 'M', skanDa: 'M',
  putra: 'M', prARa: 'M', kAma: 'M', kAla: 'M', Atman: 'M',
  kAya: 'M', deha: 'M', raTa: 'M', bARa: 'M',
  Kaqga: 'M', daRqa: 'M', guRa: 'M', darpa: 'M',
  nAsikA: 'F', jihvA: 'F', jaNGA: 'F', grIvA: 'F',
  budDi: 'F', mati: 'F', kIrti: 'F', SrI: 'F', vidyA: 'F',
  Sakti: 'F', mAlA: 'F', patnI: 'F', prajA: 'F',
};

// v7.6 Panini 1.4.33 (rucyarthAnAM prIyamARaH) & 1.4.34-37 Sampradana-expecting roots
const RUCYARTHA_1_4_33_ROOTS = new Set(['ruc', 'svad', 'hary', 'svAd']);
const SAMPRADANA_EXPECTING_ROOTS = new Set([
  'ruc', 'svad', 'hary', 'SlAG', 'hnu', 'Sap', 'spfh', 'kruD', 'druh', 'Irzy', 'asUy', 'dA',
]);

// v7.6 Universal Kosha Fixed-Gender Table (`v7_kosha_fixed_linga.json`, ~76.5k single-gender Kosha stems).
// By contrapositive of Panini 2.4.26, ANY compound whose Uttarapada is nitya-N / nitya-F in Kosha, when
// inflected in a divergent gender, is an exocentric 2.2.24 Bahuvrihi qualifier (O10_QUALITY_GUNA)!
// Registered from `resources.koshaFixedLinga` (optional; falls back to the static table + kosha_full).
let KOSHA_FIXED_LINGA = null;
let KOSHA_FIXED_LINGA_SRC = null;
export function registerKoshaFixedLinga(table) {
  if (table === KOSHA_FIXED_LINGA_SRC) return KOSHA_FIXED_LINGA;
  KOSHA_FIXED_LINGA_SRC = table || null;
  if (!table || typeof table !== 'object') {
    KOSHA_FIXED_LINGA = null;
    return null;
  }
  const mp = new Map();
  if (Array.isArray(table.N) || Array.isArray(table.F) || Array.isArray(table.M)) {
    for (const lg of ['N', 'F', 'M']) for (const st of (table[lg] || [])) mp.set(st, lg);
  } else {
    for (const [k, v] of Object.entries(table)) mp.set(String(k), String(v));
  }
  KOSHA_FIXED_LINGA = mp;
  return mp;
}

function lookupKoshaFullLinga(stem) {
  const kfObj = globalThis.PaniniEngine?.koshaFull;
  if (!kfObj || typeof slp1ToDeva !== 'function') return '';
  const rawEntry = kfObj[slp1ToDeva(stem)];
  if (typeof rawEntry !== 'string') return '';
  const posTag = rawEntry.split('|')[0].trim();
  if (posTag === 'n') return 'N';
  if (posTag === 'f') return 'F';
  return '';
}

// Primary: dynamic v7.6 Kosha table -> static WS-1A table -> kosha_full (N/F only). Trilinga qualifier
// tails (SUra, uttama, priya, yukta ...) are never nitya-linga Uttarapadas.
function getKoshaFixedLinga(stem) {
  if (!stem) return '';
  if (TRILINGA_ADJ_STEMS.has(stem) || COMPOUND_QUALIFIER_TAILS.has(stem) || SUPERLATIVE_ADJ_STEMS.has(stem)
      || ['SUra', 'uttama', 'aDama'].includes(stem)) {
    return FIXED_GENDER_BAHUVRIHI_TAILS[stem] || '';
  }
  // Short (<= 3 char) Kosha stems (Dan, fta, ...) are dense homographs of spurious halanta/sandhi splits;
  // only >= 4-char Uttarapadas are trusted from the dynamic table (same bound as the Kosha N/F tail fallback).
  if (KOSHA_FIXED_LINGA && stem.length >= 4) {
    const lg = KOSHA_FIXED_LINGA.get(stem);
    if (lg) return lg;
  }
  return FIXED_GENDER_BAHUVRIHI_TAILS[stem] || lookupKoshaFullLinga(stem);
}

// v7.5 WS-1B: Productive Uttarapada qualifier / Kta participle tails conferring O10 Trilinga qualifier status
const COMPOUND_QUALIFIER_TAILS = new Set([
  'yukta', 'aBiyukta', 'saMyukta', 'prayukta', 'niyukta',
  'nirata', 'rata', 'anvita', 'samanvita', 'sampanna', 'upeta', 'samupeta',
  'viSizwa', 'parAyaRa', 'tatpara', 'Asakta', 'sakta', 'asakta',
  'rahita', 'hIna', 'vihIna', 'sahita', 'sameta', 'varjita', 'SUnya',
  'priya', 'kuSala', 'nipuRa', 'samarTa', 'yogya', 'pUrRa',
  'Bfta', 'Dara', 'SIla', 'pUta', 'sidDa', 'vratin', 'priyadarSana',
  'jita', 'mukta', 'tyakta', 'labDa', 'tuzwa', 'prIta', 'supta', 'krudDa',
  'ADya', 'prada',
]);

// v7.5 WS-3D (AMB-30): Lexicalized Rudha O10 adjectives (hita, ahita — never DA+kta verbal predicates!)
const RUDHA_O10_ADJECTIVES = new Set(['hita', 'ahita']);

// v7.5 WS-1C (Panini 5.4.43 / 5.4.42): Productive -SaH Taddhita-Avyayas
const KNOWN_SHAH_AVYAYAS = new Set([
  'ekaSaH', 'dviSaH', 'triSaH', 'caturSaH', 'kramaSaH', 'sarvaSaH',
  'SataSaH', 'sahasraSaH', 'BAgaSaH', 'gaRaSaH', 'pAdaSaH', 'padaSaH',
  'akzaraSaH', 'alpaSaH', 'bahuSaH', 'prAyaSaH', 'varRaSaH', 'koWiSaH',
  'nAmaSaH', 'janaSaH', 'grAmaSaH', 'mAsaSaH', 'varzaSaH', 'dinaSaH',
  'kaRaSaH', 'binduSaH', 'vargaSaH', 'mAtraSaH', 'aMSaSaH',
  'ekaSas', 'dviSas', 'kramaSas', 'sarvaSas', 'SataSas', 'sahasraSas', 'BAgaSas',
]);
const NON_SHAH_NOUN_SUFFIXES = [
  'deSaH', 'veSaH', 'keSaH', 'leSaH', 'kleSaH', 'koSaH', 'pASaH',
  'nASaH', 'kASaH', 'vaSaH', 'daSaH', 'ISaH', 'eSaH', 'aMSaH',
  'vaMSaH', 'daMSaH', 'rASaH', 'mASaH', 'cASaH', 'tASaH', 'mESaH',
];

function isShahTaddhitaAvyaya(surf, stem = '', ontMap = null) {
  const sf = String(surf || '').trim();
  const st = String(stem || '').trim();
  if (KNOWN_SHAH_AVYAYAS.has(sf) || KNOWN_SHAH_AVYAYAS.has(st)) return true;
  if (sf.length >= 6 && (sf.endsWith('SaH') || sf.endsWith('Sas'))) {
    const sfH = sf.endsWith('s') ? (sf.slice(0, -1) + 'H') : sf;
    if (NON_SHAH_NOUN_SUFFIXES.some(bad => sfH.endsWith(bad))) return false;
    const base = sf.slice(0, -3);
    if (base.length >= 3 && ontMap && (ontMap[base] || KNOWN_SHAH_AVYAYAS.has(base + 'SaH'))) return true;
    if (/(BAga|krama|varRa|pAda|pada|varga|mAtra)Sa[Hs]$/.test(sfH)) return true;
  }
  return false;
}

function isArthayaPurposeCompound(node) {
  if (!node || node.node_vibhakti !== 4 || node.node_vacana !== 1) return false;
  const sf = String(node.surface_slp1 || '').trim();
  const st = String(node.stem_slp1 || '').trim();
  return (sf.length >= 8 && (sf.endsWith('ArTAya') || sf.endsWith('arTAya')))
    || (st.length >= 6 && (st.endsWith('ArTa') || st.endsWith('arTa')));
}

function isDualVoice3472Kta(node) {
  if (!node || node.krt_class_str !== 'KTA' || node.karmakatva_str === 'AKARMAKA') return false;
  return PANINI_3_4_72_ROOTS.has(node.root_slp1 || '');
}

const NEG_PARTICLES = new Set(['na', 'mA', 'no', 'naKa', 'nahi']);
const FOCUS_PARTICLES = new Set(['eva', 'api', 'hi', 'tu', 'Kalu', 'nAma', 'nUnam', 'kila', 'sma', 'vE', 'ho', 'aho', 'BUyaH', 'punaH']);
const COORD_PARTICLES = new Set(['ca', 'vA', 'aTa', 'uta', 'aTavA']);
const TIME_LOC_AVYAYAS = new Set([
  'atra', 'tatra', 'yatra', 'kutra', 'sarvatra', 'anyatra', 'ekatra',
  'tadA', 'yadA', 'kadA', 'sadA', 'aDunA', 'idAnIm', 'adya', 'SvaH', 'hyaH',
  'purA', 'paScAt', 'anantaram', 'tAvat', 'yAvat', 'sAmpratam', 'itaH', 'tataH', 'yataH',
]);
const CORREL_AVYS = new Set(['yadA', 'tadA', 'yatra', 'tatra', 'yadi', 'tarhi', 'yaTA', 'taTA', 'yAvat', 'tAvat']);
const UPAPADA_GOV_SPECS = {
  saha: { vibs: new Set([3]), rel: 'UPAPADA_VIBHAKTI' },
  sArDam: { vibs: new Set([3]), rel: 'UPAPADA_VIBHAKTI' },
  sAkam: { vibs: new Set([3]), rel: 'UPAPADA_VIBHAKTI' },
  samam: { vibs: new Set([3]), rel: 'UPAPADA_VIBHAKTI' },
  vinA: { vibs: new Set([2, 3, 5]), rel: 'UPAPADA_VIBHAKTI' },
  aBitaH: { vibs: new Set([2]), rel: 'UPAPADA_VIBHAKTI' },
  paritaH: { vibs: new Set([2]), rel: 'UPAPADA_VIBHAKTI' },
  nikazA: { vibs: new Set([2]), rel: 'UPAPADA_VIBHAKTI' },
  prati: { vibs: new Set([2]), rel: 'UPAPADA_VIBHAKTI' },
  namaH: { vibs: new Set([4]), rel: 'UPAPADA_VIBHAKTI' },
  svasti: { vibs: new Set([4]), rel: 'UPAPADA_VIBHAKTI' },
  svAhA: { vibs: new Set([4]), rel: 'UPAPADA_VIBHAKTI' },
  alam: { vibs: new Set([3, 4]), rel: 'UPAPADA_VIBHAKTI' },
  fte: { vibs: new Set([5]), rel: 'UPAPADA_VIBHAKTI' },
  kfte: { vibs: new Set([6]), rel: 'UPAPADA_VIBHAKTI' },
  upari: { vibs: new Set([6]), rel: 'UPAPADA_VIBHAKTI' },
  aDaH: { vibs: new Set([6]), rel: 'UPAPADA_VIBHAKTI' },
  agre: { vibs: new Set([6]), rel: 'UPAPADA_VIBHAKTI' },
  maDye: { vibs: new Set([6]), rel: 'UPAPADA_VIBHAKTI' },
  purataH: { vibs: new Set([6]), rel: 'UPAPADA_VIBHAKTI' },
};

const V1_M_PRONOUNS = new Set(['aham', 'ahaM', 'tvam', 'tvaM', 'vayam', 'vayaM', 'yUyam', 'yUyaM', 'ayam', 'ayaM', 'iyam', 'iyaM', 'svayam', 'svayaM']);

const SUF_FALLBACKS = [
  ['ena', 'a'], ['eRa', 'a'], ['asya', 'a'], ['AnAm', 'a'], ['eByaH', 'a'],
  ['ezu', 'a'], ['Aya', 'a'], ['At', 'a'], ['Am', 'a'], ['An', 'a'],
  ['AH', 'a'], ['aH', 'a'], ['am', 'a'], ['aM', 'a'], ['e', 'a'], ['O', 'a'],
  ['iH', 'i'], ['im', 'i'], ['uH', 'u'], ['um', 'u'], ['H', ''], ['m', ''], ['M', ''],
];

function canonicalizeSlp1Surface(s) {
  const str = String(s || '').trim();
  if (str.endsWith('M')) return str.slice(0, -1) + 'm';
  return str;
}

function encodeChars(s, maxLen = MAX_CHARS) {
  const c = canonicalizeSlp1Surface(s);
  const arr = new BigInt64Array(maxLen);
  for (let i = 0; i < Math.min(c.length, maxLen); i++) {
    const code = c.charCodeAt(i);
    arr[i] = BigInt(code > 0 && code < 128 ? code : 1);
  }
  return arr;
}

function sigmoid(x) {
  const c = Math.max(-15, Math.min(15, x));
  return 1 / (1 + Math.exp(-c));
}

function logSoftmaxMasked(logits, offset, legalIds) {
  let maxV = -Infinity;
  for (const id of legalIds) {
    const v = logits[offset + id];
    if (v > maxV) maxV = v;
  }
  let sum = 0;
  for (const id of legalIds) sum += Math.exp(logits[offset + id] - maxV);
  const lse = maxV + Math.log(sum + 1e-12);
  const out = new Map();
  for (const id of legalIds) out.set(id, logits[offset + id] - lse);
  return out;
}

function computeEffectiveKarmakatva(dhatuId, upasargas, sanadi, dhatuMeta) {
  const meta = dhatuMeta?.[dhatuId] || {};
  const root = meta.root_slp1 || '';
  const aup = (meta.aupadeshika_slp1 || '').replace(/[\\~^`]/g, '');
  let baseK = meta.base_karmakatva || 'SAKARMAKA';

  for (const ov of (meta.upasarga_overrides || [])) {
    const ovU = ov.upasargas_slp1 || [];
    if (ovU.length === upasargas.length && ovU.every((u, i) => u === upasargas[i])) {
      baseK = ov.karmakatva_override;
      break;
    }
  }
  if (root === 'gE' || root === 'raca' || root === 'rac' || root === 'ji' || dhatuId === 'DHATU:01.0642' || dhatuId === 'DHATU:01.1096') baseK = 'SAKARMAKA';
  if ((root === 'kas' || aup === 'kasa') && (!upasargas.length || upasargas.includes('vi'))) baseK = 'AKARMAKA';
  if (['sru', 'Sram', 'Bram', 'vfz'].includes(root) && !upasargas.length) baseK = 'AKARMAKA';
  // Panini 1.4.37 vs 1.4.38 (krudhadruhor upasrstayoh karma): bare kruD/druh is Akarmaka (V4 Sampradana),
  // whereas ANY Upasarga-prefixed kruD/druh (aBikruDyati, saMkruDyati, aBidruhyati) governs V2 Karma!
  if (['kruD', 'druh', 'kruDa', 'druha'].includes(root) || ['kruD', 'druh', 'kruDa', 'druha'].includes(aup)) {
    baseK = upasargas.length > 0 ? 'SAKARMAKA' : 'AKARMAKA';
  }
  if (root === 'vas' || aup === 'vas' || aup === 'vasa') {
    baseK = upasargas.some(u => UPASARGA_1_4_48_SET.has(u)) ? 'SAKARMAKA' : 'AKARMAKA';
  }
  // v7.6 Panini 1.4.37: Irzy / asUy take V4 Sampradana (bare AKARMAKA)
  if ((root === 'Irzy' || root === 'asUy' || aup === 'Irzya' || aup === 'asUy') && !upasargas.length) baseK = 'AKARMAKA';
  // v7.6 Panini 1.4.40 (pratyANByAM SruvaH) & 1.4.41 (anupratigfRaSca)
  if ((root === 'Sru' || aup === 'Sru') && upasargas.some(u => u === 'prati' || u === 'A' || u === 'AN')) baseK = 'SAKARMAKA';
  if ((root === 'gf' || aup === 'gf' || aup === 'gF') && upasargas.some(u => u === 'anu' || u === 'prati')) baseK = 'SAKARMAKA';
  // v7.6 Panini 1.4.43 (divaH karma ca): div (04.0001) admits V2 Karma / V3 Karana
  if ((root === 'div' || aup === 'divu') && (dhatuId === 'DHATU:04.0001' || dhatuId === '')) baseK = 'SAKARMAKA';
  // Panini 1.4.46: aDi + SI/sTA/As -> SAKARMAKA (v7.6: bare SI/sTA/As -> AKARMAKA)
  if (UPASARGA_1_4_46_ROOTS.has(root) || UPASARGA_1_4_46_ROOTS.has(aup)) {
    if (upasargas.includes('aDi')) baseK = 'SAKARMAKA';
    else if (!upasargas.length) baseK = 'AKARMAKA';
  }
  // v7.6 Panini 1.4.47 (aBiniviSaSca): aBi + ni + viS -> SAKARMAKA
  if ((root === 'viS' || aup === 'viS' || aup === 'viSa') && upasargas.includes('aBi') && upasargas.includes('ni')) baseK = 'SAKARMAKA';
  if ((root === 'ruh' || aup === 'ruh' || aup === 'ruha') && upasargas.some(u => u === 'A' || u === 'AN' || u === 'aDi')) {
    baseK = 'SAKARMAKA';
  }
  if ((root === 'i' || root === 'iN' || aup === 'iN' || dhatuId === 'DHATU:02.0041') && upasargas.includes('aDi')) {
    baseK = 'SAKARMAKA';
  }
  if (sanadi.includes('nic')) {
    if (baseK === 'AKARMAKA') return 'SAKARMAKA';
    if (baseK === 'SAKARMAKA') return 'DVIKARMAKA';
  }
  return baseK;
}

function computeKridantaAbhihita(krtClass, dhatuId, karmakatva, rawAbhi, dhatuMeta) {
  const meta = dhatuMeta?.[dhatuId] || {};
  const root = meta.root_slp1 || '';
  const aup = (meta.aupadeshika_slp1 || '').replace(/[\\~^`]/g, '');
  if (krtClass === 'KTA') {
    if (karmakatva === 'AKARMAKA' || PANINI_3_4_72_ROOTS.has(root) || PANINI_3_4_72_ROOTS.has(aup)) return 'KARTA';
    return 'KARMA';
  }
  if (krtClass === 'KRITYA_TAVYAT_ANIYAR_YAT') return karmakatva === 'AKARMAKA' ? 'BHAVA' : 'KARMA';
  if (['KTAVATU', 'SHATRI', 'SHANAC', 'KTVA_LYAP', 'TUMUN', 'TRIN_NVUL'].includes(krtClass)) return 'KARTA';
  if (krtClass === 'LYUT_GHAN_KTIN') return 'BHAVA';
  if (rawAbhi === 'KARTA' || rawAbhi === 'KARMA' || rawAbhi === 'BHAVA') return rawAbhi;
  return 'KARTA';
}

function resolveCompoundTailFull(stem, compSplit, pVocab, ontMap) {
  let tailStr = '';
  const stC = canonicalizeSlp1Surface(stem);
  if (Array.isArray(compSplit) && compSplit.length >= 2) {
    const candT = canonicalizeSlp1Surface(compSplit[compSplit.length - 1]);
    if (candT && candT !== stC && candT.length >= 2) tailStr = candT;
  } else if (stC && stC.length >= 7) {
    // NOTE: Python v7.6 lowers this to >= 6; the browser keeps 7 because live L0 padaccheda can leave
    // sandhi-fused 6-char tokens (nAnftam = na + anftam) that would otherwise be split into bogus nA + fta.
    const inOnt = Boolean(ontMap && (ontMap[stem] || ontMap[stC]));
    if (!inOnt) {
      let ontOnlyTail = '';
      let qualFallbackTail = '';
      let koshaNfTail = '';
      for (let cut = 2; cut <= stC.length - 3; cut++) {
        const rawTail = stC.slice(cut);
        if (rawTail.length < 3) break;
        const candVariants = [rawTail];
        if (rawTail.startsWith('A') && rawTail.length >= 4) candVariants.push('a' + rawTail.slice(1));
        else if (rawTail.startsWith('o') && rawTail.length >= 4) candVariants.push('u' + rawTail.slice(1));
        else if (rawTail.startsWith('e') && rawTail.length >= 4) candVariants.push('i' + rawTail.slice(1));
        let matchedT = '';
        for (const candTail of candVariants) {
          if (pVocab?.[`PRAT:${candTail}:1`] && (!ontMap || ontMap[candTail])) {
            matchedT = candTail;
            break;
          }
          const isKnownQual = COMPOUND_QUALIFIER_TAILS.has(candTail)
            || SUPERLATIVE_ADJ_STEMS.has(candTail);
          if (!qualFallbackTail && isKnownQual && candTail.length >= 3) {
            qualFallbackTail = candTail;
          }
          // v7.6: Dynamic Kosha nitya-N / nitya-F Uttarapada fallback (2.2.24 Bahuvrihi tails)
          if (!koshaNfTail && candTail.length >= 4) {
            const kFl = getKoshaFixedLinga(candTail);
            if (kFl === 'N' || kFl === 'F') koshaNfTail = candTail;
          }
          if (!ontOnlyTail && ontMap && ontMap[candTail] && candTail.length >= 4) {
            ontOnlyTail = candTail;
          }
        }
        if (matchedT) {
          tailStr = matchedT;
          break;
        }
      }
      if (!tailStr && qualFallbackTail) tailStr = qualFallbackTail;
      else if (!tailStr && koshaNfTail) tailStr = koshaNfTail;
      else if (!tailStr && ontOnlyTail) tailStr = ontOnlyTail;
    }
  }
  if (!tailStr) return { tailPid: 0, tailOnt: [], tailStr: '' };
  let tailPid = pVocab?.[`PRAT:${tailStr}:1`] || 0;
  if (!tailPid) {
    const alts = [tailStr + 'a', (tailStr.endsWith('A') || tailStr.endsWith('I')) ? tailStr.slice(0, -1) + 'a' : ''];
    for (const alt of alts) {
      if (alt && pVocab?.[`PRAT:${alt}:1`]) {
        tailPid = pVocab[`PRAT:${alt}:1`];
        tailStr = alt;
        break;
      }
    }
  }
  let tailOnt = Array.isArray(ontMap?.[tailStr]) ? ontMap[tailStr].slice() : [];
  if (!tailOnt.length && (
    COMPOUND_QUALIFIER_TAILS.has(tailStr)
    || TRILINGA_ADJ_STEMS.has(tailStr)
    || SUPERLATIVE_ADJ_STEMS.has(tailStr)
  )) {
    tailOnt = [ONTOLOGY_TO_ID.O10_QUALITY_GUNA];
  }
  return { tailPid, tailOnt, tailStr };
}

function backfillOntologyVec(ontCls, stem, surfaceSlp1, tailOnt, ontMap, isVerbalKrt) {
  const vec = new Float32Array(ONTOLOGY_LIST.length);
  // Verbal Kridantas (ktvA, tumun, kta, ktavatu, Satf, SAnac, kritya) use zero ontology matching v7 training!
  if (isVerbalKrt) return vec;

  // Prefer audited ontology patch -> Primary-Sense Amarakosha 28k (so noisy rule-glosses don't pollute v7!)
  const stC = canonicalizeSlp1Surface(stem);
  let mapped = V7_ONTOLOGY_PATCHES[stem] || V7_ONTOLOGY_PATCHES[stC] || ontMap?.[stem] || ontMap?.[stC] || null;
  if (!mapped && ontMap && surfaceSlp1) {
    const surfC = canonicalizeSlp1Surface(surfaceSlp1);
    for (const [suf, addCh] of SUF_FALLBACKS) {
      if (surfC.length > suf.length + 2 && surfC.endsWith(suf)) {
        const mTry = ontMap[surfC.slice(0, -suf.length) + addCh];
        if (mTry) { mapped = mTry; break; }
      }
    }
  }
  if (!mapped && tailOnt && tailOnt.length) mapped = tailOnt;

  if (Array.isArray(mapped) && mapped.length) {
    for (const ix of mapped) {
      if (ix >= 0 && ix < ONTOLOGY_LIST.length) vec[ix] = 1.0;
    }
    return vec;
  }
  for (const o of (ontCls || [])) {
    if (ONTOLOGY_TO_ID[o] !== undefined) vec[ONTOLOGY_TO_ID[o]] = 1.0;
  }
  return vec;
}

export function featurizeV7Node(tok, cand, dVocab, pVocab, ontMap, dhatuMeta) {
  const surf = tok.surface_slp1 || '';
  const chars = encodeChars(surf, MAX_CHARS);

  if (cand.pada_kind === 'TINANTA' && cand.tinanta) {
    const tin = cand.tinanta;
    const didStr = tin.dhatu_id || '';
    const upasList = (tin.upasargas_slp1 || []).slice(0, 3);
    const sanList = (tin.sanadi_chain || []).map(s => String(s).toLowerCase());
    const upasIds = new BigInt64Array(3);
    for (let i = 0; i < upasList.length; i++) upasIds[i] = BigInt(UPASARGA_TO_ID[upasList[i]] ?? 0);
    const sanId = sanList.length ? (SANADI_TO_ID[sanList[0]] ?? 0) : 0;
    const karmStr = dhatuMeta ? computeEffectiveKarmakatva(didStr, upasList, sanList, dhatuMeta) : (tin.karmakatva || 'SAKARMAKA');
    let abhStr = tin.abhihita_slot || 'KARTA';
    if (tin.yak_flag && abhStr === 'KARTA') abhStr = karmStr === 'AKARMAKA' ? 'BHAVA' : 'KARMA';
    const rootS = (dhatuMeta?.[didStr] || {}).root_slp1 || '';
    return {
      node_pada_kind: 1,
      node_dhatu_id: dVocab?.[didStr] ?? 1,
      node_upasarga_ids: upasIds,
      node_sanadi_id: sanId,
      node_karmakatva_id: KARMAKATVA_TO_ID[karmStr] ?? 2,
      node_abhihita_id: ABHIHITA_TO_ID[abhStr] ?? 1,
      node_krt_class_id: KRT_CLASS_TO_ID.NONE_TINANTA,
      node_prat_id: 0,
      node_compound_tail_id: 0,
      node_char_ids: chars,
      node_ont_mh: new Float32Array(ONTOLOGY_LIST.length),
      node_vritti_flags: new Float32Array(4),
      node_linga_base: 0,
      node_linga_used: 0,
      node_vibhakti: 0,
      node_vacana: Math.min(3, Math.max(0, Number(tin.vacana ?? 1))),
      is_kriya: true,
      is_tinanta: true,
      is_verbal_kridanta: false,
      dhatu_str: didStr,
      root_slp1: rootS,
      upasargas: upasList,
      sanadi: sanList,
      karmakatva_str: karmStr,
      abhihita_str: abhStr,
      krt_class_str: 'NONE_TINANTA',
      stem_slp1: '',
      surface_slp1: surf,
      purusha: Number(tin.purusha ?? 1),
      lakara: tin.lakara || 'LAT',
      compound_tail_str: '',
      tail_fixed_linga: '',
      is_structural_bahuvrihi: false,
      is_compound_qualifier: false,
    };
  }

  const sub = cand.subanta || {};
  const vf = sub.vritti_flags || {};
  const ks = sub.kridanta_spec || null;
  const pid = sub.pratipadika_id || '';
  const stem = (pid.startsWith('PRAT:') && pid.split(':').length >= 2) ? pid.split(':')[1] : (sub.pratipadika_slp1 || surf);
  let stemC = canonicalizeSlp1Surface(stem);
  const pratId = pVocab?.[pid] || pVocab?.[`PRAT:${stem}:1`] || pVocab?.[`PRAT:${stemC}:1`] || 1;

  let isAvy = Boolean(vf.is_avyaya) || sub.pada_linga === 'AVY';
  let isKrd = Boolean(vf.is_kridanta) || Boolean(ks);
  let isTad = Boolean(vf.is_taddhitanta);
  let krtClsStr = ks?.kridanta_class || '<NA>';
  let krtClsId = KRT_CLASS_TO_ID[krtClsStr] ?? 0;

  // v7.5 WS-1C (Panini 5.4.43): Productive -SaH Taddhita-Avyayas (ekaSaH, kramaSaH, sarvaSaH, guRakarmaviBAgaSaH)
  if (!isKrd && isShahTaddhitaAvyaya(surf, stemC, ontMap)) {
    isAvy = true;
    isTad = true;
    stemC = canonicalizeSlp1Surface(surf);
  }

  let isVerbalKrd = isKrd && VERBAL_KRT_CLASSES.has(krtClsStr);

  // Never falsely split verbal Kridantas (dAtAra, apahartAra) or atomic stems into compounds!
  const { tailPid, tailOnt, tailStr } = isVerbalKrd
    ? { tailPid: 0, tailOnt: [], tailStr: '' }
    : resolveCompoundTailFull(stem, tok.compound_split_slp1, pVocab, ontMap);
  let isSam = !isVerbalKrd && (
    Boolean(vf.is_samasta_pada)
    || tailPid > 0
    || Boolean(tailStr)
    || (Array.isArray(tok.compound_split_slp1) && tok.compound_split_slp1.length >= 2)
  );

  const isZeroOntKrt = isVerbalKrd && krtClsStr !== 'TRIN_NVUL';
  const ontVec = backfillOntologyVec(sub.ontology_classes, stemC, surf, tailOnt, ontMap, isZeroOntKrt);
  if (krtClsStr === 'TRIN_NVUL') {
    ontVec.fill(0);
    ontVec[ONTOLOGY_TO_ID.O1_HUMAN_DEVA] = 1.0;
  }
  // v7.4 ISSUE-0004: Upapada-Kvip (3.2.61) & Trilinga qualifier grounding (vAgvid, vedavid, Darmavid, duzkft, vidvas)
  if (!isAvy && isUpapadaQualifierStem(stemC)) {
    ontVec[ONTOLOGY_TO_ID.O10_QUALITY_GUNA] = 1.0;
    let sumOnt = 0;
    for (let k = 0; k < ontVec.length; k++) sumOnt += ontVec[k];
    if (sumOnt < 1.5 && ontVec[ONTOLOGY_TO_ID.O1_HUMAN_DEVA] < 0.5) {
      ontVec[ONTOLOGY_TO_ID.O1_HUMAN_DEVA] = 1.0;
    }
    isKrd = true;
    if (stemC !== 'vidvas') isSam = true;
  }

  // v7.5 WS-1B: Compound Uttarapada qualifier inheritance (-aBiyukta, -yukta, -nirata, -samarTa, etc.)
  let isCompoundQualifier = false;
  if (!isAvy && tailStr && (
    COMPOUND_QUALIFIER_TAILS.has(tailStr)
    || TRILINGA_ADJ_STEMS.has(tailStr)
    || SUPERLATIVE_ADJ_STEMS.has(tailStr)
    || (tailOnt.includes(ONTOLOGY_TO_ID.O10_QUALITY_GUNA) && !tailOnt.includes(ONTOLOGY_TO_ID.O1_HUMAN_DEVA))
  )) {
    ontVec[ONTOLOGY_TO_ID.O10_QUALITY_GUNA] = 1.0;
    isCompoundQualifier = true;
  }

  let didStr = ks?.dhatu_id || '';
  let dId = didStr ? (dVocab?.[didStr] ?? 0) : 0;
  let rootS = didStr ? ((dhatuMeta?.[didStr] || {}).root_slp1 || '') : '';
  const upasList = ks ? (ks.upasargas_slp1 || []).slice(0, 3) : [];
  const sanList = ks ? (ks.sanadi_chain || []).map(s => String(s).toLowerCase()) : [];
  const upasIds = new BigInt64Array(3);
  for (let i = 0; i < upasList.length; i++) upasIds[i] = BigInt(UPASARGA_TO_ID[upasList[i]] ?? 0);
  const sanId = sanList.length ? (SANADI_TO_ID[sanList[0]] ?? 0) : 0;

  // v7.5 WS-3D (AMB-30): Lexicalized Rudha adjectives (hita, ahita, pavitra) -> O10 predicate adj, NEVER live DA+kta!
  const surfCNorm = canonicalizeSlp1Surface(surf);
  const isRudhaAdj = RUDHA_O10_ADJECTIVES.has(stemC)
    || (krtClsStr === 'KTA' && ['hita', 'ahita'].some(r => surfCNorm.startsWith(r) && surfCNorm.length <= r.length + 4));
  if (isRudhaAdj && !isAvy) {
    isKrd = false;
    isVerbalKrd = false;
    krtClsStr = '<NA>';
    krtClsId = 0;
    didStr = '';
    dId = 0;
    rootS = '';
    ontVec[ONTOLOGY_TO_ID.O10_QUALITY_GUNA] = 1.0;
  }

  let karmStr = '<NA>', abhStr = '<NA>', karmId = 0, abhId = 0;
  if (isKrd && (didStr || krtClsStr !== '<NA>')) {
    karmStr = dhatuMeta ? computeEffectiveKarmakatva(didStr, upasList, sanList, dhatuMeta) : (ks?.karmakatva || 'SAKARMAKA');
    abhStr = computeKridantaAbhihita(krtClsStr, didStr, karmStr, ks?.kridanta_abhihita_slot, dhatuMeta);
    karmId = KARMAKATVA_TO_ID[karmStr] ?? 2;
    abhId = ABHIHITA_TO_ID[abhStr] ?? 1;
  }

  const pk = isVerbalKrd ? 3 : (isAvy ? 4 : 2);
  const vib = isAvy ? 0 : Math.min(8, Math.max(0, Number(sub.pada_vibhakti ?? 1)));
  const vac = isAvy ? 0 : Math.min(3, Math.max(0, Number(sub.pada_vacana ?? 1)));
  const rawLBase = isAvy ? LINGA_BASE_TO_ID.AVY : (LINGA_BASE_TO_ID[sub.pratipadika_linga || 'M'] ?? 1);
  let lBase = (!isAvy && !isVerbalKrd && (isRudhaAdj || TRILINGA_ADJ_STEMS.has(stemC))) ? LINGA_BASE_TO_ID.TRI : rawLBase;
  const lUsed = isAvy ? LINGA_USED_TO_ID.AVY : (LINGA_USED_TO_ID[sub.pada_linga || 'M'] ?? 1);

  // v7.6 Panini 3.3.115 (bhAve lyuw): Neuter lyut action nouns (paWanam, SravaRam, gamanam) are Nitya-Napumsaka!
  if (!isAvy && krtClsStr === 'LYUT_GHAN_KTIN' && lUsed === LINGA_USED_TO_ID.N
      && ['lyuw', 'lyut', 'lyu'].includes(String(ks?.kridanta_pratyaya_slp1 || '').toLowerCase().replace(/~/g, ''))) {
    lBase = LINGA_BASE_TO_ID.N;
  }

  // v7.6 Universal Panini 2.2.24 vs 2.4.26 Bahuvrihi Theorem (dynamic Kosha nitya-linga Uttarapada lookup)!
  let tailFixedLg = tailStr ? getKoshaFixedLinga(tailStr) : '';
  if (!tailFixedLg && tailStr && tailStr.endsWith('a') && tailStr.length >= 4 && (!ontMap || !ontMap[tailStr])) {
    // Shortened feminine Uttarapada in masc Bahuvrihi (e.g. CAyA -> -CAya in SItalacCAyaH)
    if (getKoshaFixedLinga(tailStr.slice(0, -1) + 'A') === 'F') tailFixedLg = 'F';
  }
  const isCompStem = Boolean(isSam || (tailStr && stemC.length >= tailStr.length + 2));
  const divergentGenderBahu = Boolean(
    isCompStem && tailFixedLg && lUsed > 0 && lUsed !== LINGA_USED_TO_ID.AVY && (
      ((tailFixedLg === 'N' || tailFixedLg === 'F') && lUsed !== LINGA_USED_TO_ID[tailFixedLg])
      || (tailFixedLg === 'M' && lUsed === LINGA_USED_TO_ID.F)
    )
  );
  let isStructBahu = false;
  if (!isAvy && (BAHUVRIHI_STEMS.has(stemC) || divergentGenderBahu)) {
    isStructBahu = true;
    isSam = true;
    lBase = LINGA_BASE_TO_ID.TRI;
    if (divergentGenderBahu && ontVec[ONTOLOGY_TO_ID.O1_HUMAN_DEVA] < 0.5) {
      // Exocentric Bahuvrihi denotes a quality-bearer (O10), NOT the raw Uttarapada object (vastra=O5, caritra=O4)!
      ontVec.fill(0);
    }
    ontVec[ONTOLOGY_TO_ID.O10_QUALITY_GUNA] = 1.0;
  }

  return {
    node_pada_kind: pk,
    node_dhatu_id: dId,
    node_upasarga_ids: upasIds,
    node_sanadi_id: sanId,
    node_karmakatva_id: karmId,
    node_abhihita_id: abhId,
    node_krt_class_id: krtClsId,
    node_prat_id: pratId,
    node_compound_tail_id: tailPid,
    node_char_ids: chars,
    node_ont_mh: ontVec,
    node_vritti_flags: Float32Array.from([isAvy ? 1 : 0, isKrd ? 1 : 0, isTad ? 1 : 0, isSam ? 1 : 0]),
    node_linga_base: lBase,
    node_linga_used: lUsed,
    node_vibhakti: vib,
    node_vacana: vac,
    is_kriya: isVerbalKrd,
    is_tinanta: false,
    is_verbal_kridanta: isVerbalKrd,
    dhatu_str: didStr,
    root_slp1: rootS,
    upasargas: upasList,
    sanadi: sanList,
    karmakatva_str: karmStr,
    abhihita_str: abhStr,
    krt_class_str: krtClsStr,
    stem_slp1: stemC,
    surface_slp1: surf,
    purusha: 1,
    lakara: '',
    compound_tail_str: tailStr,
    tail_fixed_linga: tailFixedLg,
    is_structural_bahuvrihi: isStructBahu,
    is_compound_qualifier: isCompoundQualifier,
  };
}

function canonicalNodeSortKey(n) {
  return [
    n.node_pada_kind,
    canonicalizeSlp1Surface(n.surface_slp1),
    n.node_dhatu_id,
    n.node_prat_id,
    n.node_compound_tail_id,
    n.node_sanadi_id,
    n.node_karmakatva_id,
    n.node_abhihita_id,
    n.node_krt_class_id,
    n.node_linga_base,
    n.node_linga_used,
    n.node_vibhakti,
    n.node_vacana,
    `${n.node_upasarga_ids[0]},${n.node_upasarga_ids[1]},${n.node_upasarga_ids[2]}`,
    `${n.node_vritti_flags[0] > 0.5 ? 1 : 0}${n.node_vritti_flags[1] > 0.5 ? 1 : 0}${n.node_vritti_flags[2] > 0.5 ? 1 : 0}${n.node_vritti_flags[3] > 0.5 ? 1 : 0}`,
    Array.from(n.node_ont_mh, v => (v > 0.5 ? '1' : '0')).join(''),
  ];
}

function compareSortKeys(a, b) {
  for (let i = 0; i < a.length; i++) {
    if (a[i] < b[i]) return -1;
    if (a[i] > b[i]) return 1;
  }
  return 0;
}

function computeH2CompatFlags(h, m) {
  const sameVib = (h.node_vibhakti > 0 && h.node_vibhakti === m.node_vibhakti) ? 1 : 0;
  const sameVac = (h.node_vacana > 0 && h.node_vacana === m.node_vacana) ? 1 : 0;
  const sameLin = (h.node_linga_used > 0 && h.node_linga_used === m.node_linga_used) ? 1 : 0;
  const modIsTriO10 = (
    m.node_linga_base === LINGA_BASE_TO_ID.TRI
    || m.node_ont_mh[ONTOLOGY_TO_ID.O10_QUALITY_GUNA] > 0.5
    || TRILINGA_ADJ_STEMS.has(m.stem_slp1)
    || Boolean(m.is_structural_bahuvrihi)
    || Boolean(m.is_compound_qualifier)
    || isSuperlativeAdjNode(m)
    || isPossessiveTaddhitaAdjNode(m)
    || isUpapadaQualifierNode(m)
    || [KRT_CLASS_TO_ID.KTA, KRT_CLASS_TO_ID.KTAVATU, KRT_CLASS_TO_ID.SHATRI, KRT_CLASS_TO_ID.SHANAC, KRT_CLASS_TO_ID.KRITYA_TAVYAT_ANIYAR_YAT].includes(m.node_krt_class_id)
  ) ? 1 : 0;
  const headIsKrd = (h.node_vritti_flags[1] > 0.5 || h.node_krt_class_id >= 2) ? 1 : 0;
  const modIsV6 = (m.node_vibhakti === 6) ? 1 : 0;
  const headIsBahu = (BAHUVRIHI_STEMS.has(h.stem_slp1) || Boolean(h.is_structural_bahuvrihi)) ? 1 : 0;
  const modIsBahu = (
    BAHUVRIHI_STEMS.has(m.stem_slp1)
    || Boolean(m.is_structural_bahuvrihi)
    || (m.node_vritti_flags[3] > 0.5 && m.node_linga_base === LINGA_BASE_TO_ID.TRI)
  ) ? 1 : 0;
  return Float32Array.from([sameVib, sameVac, sameLin, modIsTriO10, headIsKrd, modIsV6, headIsBahu, modIsBahu]);
}

/**
 * Position-free Paninian Morphological Candidate Disambiguator (Production Stage 1).
 * Fixes all 5 gaps caught in the minimal Python reference solver:
 *   1. Verb-number agreement (1.4.101) for Neuter V1/V2 & -e V7/1 vs V1/2
 *   2. Consonant-stem -Am V6/3 protection (sarvasampadAm, ApadAm)
 *   3. Trilinga/multi-gender adjective gender agreement (nIlaM utpalaM, priyaM mitraM, lokABirAmaM SrIrAmaM)
 *   4. Akarmaka main verb protection (kamalaM vikasati, sasyaM varDate -> V1 KARTA!)
 *   5. Non-neuter explicit V1 detection even when token has minor alternate candidates (rAjA, rAmalakzmaRO)
 */
export function selectBestMorphCandidatesV7(rec, dVocab, pVocab, ontMap, dhatuMeta) {
  const toks = rec.tokens || [];
  const T = toks.length;
  const candNodes = toks.map(tok => (tok.candidates || []).map(c => featurizeV7Node(tok, c, dVocab, pVocab, ontMap, dhatuMeta)));

  const tinNodes = [];
  const primaryTins = [];
  for (const cl of candNodes) {
    let firstTin = null;
    for (const cn of cl) {
      if (cn.is_tinanta) {
        tinNodes.push(cn);
        if (!firstTin) firstTin = cn;
      }
    }
    if (firstTin) primaryTins.push(firstTin);
  }
  const hasTinanta = primaryTins.length > 0;

  let mainPassive = false, mainBhave = false, mainActive = false, allMainsAkarmaka = true;
  const mainVacanas = new Set();
  for (const cn of primaryTins) {
    mainVacanas.add(cn.node_vacana);
    if (cn.abhihita_str === 'BHAVA' || (cn.abhihita_str === 'KARMA' && cn.karmakatva_str === 'AKARMAKA')) {
      mainPassive = true;
      mainBhave = true;
    } else if (cn.abhihita_str === 'KARMA') {
      mainPassive = true;
    } else {
      mainActive = true;
    }
    if (cn.karmakatva_str !== 'AKARMAKA') allMainsAkarmaka = false;
  }
  if (!hasTinanta) {
    allMainsAkarmaka = true;
    for (const cl of candNodes) {
      for (const cn of cl) {
        if ((cn.krt_class_str === 'KTA' || cn.krt_class_str === 'KRITYA_TAVYAT_ANIYAR_YAT') && cn.node_vibhakti === 1) {
          mainVacanas.add(cn.node_vacana);
          if (cn.abhihita_str === 'BHAVA') { mainPassive = true; mainBhave = true; }
          else if (cn.abhihita_str === 'KARMA') mainPassive = true;
          else mainActive = true;
          if (cn.karmakatva_str !== 'AKARMAKA') allMainsAkarmaka = false;
        } else if (cn.krt_class_str === 'KTAVATU' && cn.node_vibhakti === 1) {
          mainVacanas.add(cn.node_vacana);
          mainActive = true;
          if (cn.karmakatva_str !== 'AKARMAKA') allMainsAkarmaka = false;
        }
      }
    }
  }

  // Count how many distinct tokens already have a strong non-neuter V1 candidate matching a main verb's vacana!
  // Include TRIN_NVUL V1 agent nouns (e.g. gAyakaH, kartA, vaktA) as valid V1 subjects!
  const nonNeutV1Tokens = new Set();
  for (let ti = 0; ti < T; ti++) {
    const cl = candNodes[ti];
    const c0 = cl[0];
    if (!c0 || c0.is_tinanta || c0.node_pada_kind === 4 || (c0.is_verbal_kridanta && c0.krt_class_str !== 'TRIN_NVUL')) continue;
    const hasMatchV1 = cl.some(cn =>
      cn.node_vibhakti === 1 && cn.node_linga_used !== 3
      && (!mainVacanas.size || mainVacanas.has(cn.node_vacana))
    );
    const surfV1Chk = canonicalizeSlp1Surface(toks[ti]?.surface_slp1 || '');
    const isClearV3Surf = /(inA|iRA|unA|uRA|ena|eRa|ayA|ABiH|eBiH|EH)$/.test(surfV1Chk) && c0.node_vibhakti === 3;
    if (!isClearV3Surf && hasMatchV1 && (c0.node_vibhakti === 1 || cl.every(cn => cn.node_vibhakti === 1 || cn.node_vibhakti === 3))) {
      nonNeutV1Tokens.add(ti);
    }
  }
  const hasCoordTok = toks.some(t => COORD_PARTICLES.has(canonicalizeSlp1Surface(t.surface_slp1 || '')));
  const activeVerbCount = Math.max(1, tinNodes.filter(x => x.abhihita_str === 'KARTA').length);
  const needsMoreV1Subjects = hasCoordTok ? (nonNeutV1Tokens.size === 0) : (nonNeutV1Tokens.size < activeVerbCount);
  // Panini 1.4.105/1.4.107: 3rd-person Neuter V1/1 can ONLY be Karta of a Prathama-purusha (3rd-person) active verb!
  const hasPrathamaActive = !hasTinanta || tinNodes.some(x => x.abhihita_str === 'KARTA' && x.purusha === 1);
  // Prescriptive Optative/Imperative (Vidhilin/Lot: satyaM brUyAt, pustakaM paWet) with transitive verb & no subject -> pro-drop human agent, Neuter = V2 KARMA!
  const mainIsPrescriptive = tinNodes.length > 0 && tinNodes.every(x => x.lakara === 'VIDHILIN' || x.lakara === 'LOT');

  // Detect 1st/2nd person pronouns for Panini 1.4.105-108 syncretic Tinanta purusha disambiguation (e.g. Lit papracCa)
  const hasAsmadV1 = candNodes.some(cl => cl.some(cn => cn.stem_slp1 === 'asmad' && cn.node_vibhakti === 1));
  const hasYuzmadV1 = candNodes.some(cl => cl.some(cn => cn.stem_slp1 === 'yuzmad' && cn.node_vibhakti === 1));

  // Detect strong fixed-gender nominals & animate slots by (vib, vac) (WS-1A Bahuvrihi & WS-4A Trilinga agreement!)
  const fixedNounV2Lingas = new Set();
  const fixedNounV1Lingas = new Set();
  const concreteMToks = new Map();
  const concreteFToks = new Map();
  const concreteNToks = new Map();
  const animateVibsByLg = { 1: new Set(), 2: new Set() };
  const addSlotTok = (mp, key, ti) => {
    if (!mp.has(key)) mp.set(key, new Set());
    mp.get(key).add(ti);
  };
  for (let ti = 0; ti < T; ti++) {
    const cl = candNodes[ti];
    for (const cn of cl) {
      if (cn.is_tinanta || cn.node_pada_kind === 4 || (cn.krt_class_str !== '<NA>' && cn.krt_class_str !== 'NONE_TINANTA')) continue;
      const isAdjLike = cn.node_linga_base === LINGA_BASE_TO_ID.TRI
        || Boolean(cn.is_structural_bahuvrihi)
        || Boolean(cn.is_compound_qualifier)
        || isSuperlativeAdjNode(cn)
        || TRILINGA_ADJ_STEMS.has(cn.stem_slp1)
        || (cn.node_ont_mh[ONTOLOGY_TO_ID.O10_QUALITY_GUNA] > 0.5 && cn.node_ont_mh[ONTOLOGY_TO_ID.O1_HUMAN_DEVA] < 0.5);
      if (isAdjLike) continue;
      const vbC = cn.node_vibhakti, vacC = cn.node_vacana;
      if (vbC <= 0 || vbC === 8) continue;
      const slotKey = `${vbC}|${vacC}`;
      const isAnimC = cn.node_ont_mh[ONTOLOGY_TO_ID.O1_HUMAN_DEVA] > 0.5
        || cn.node_ont_mh[ONTOLOGY_TO_ID.O2_ANIMAL_PRANI] > 0.5
        || ['asmad', 'yuzmad', 'Bavat'].includes(cn.stem_slp1);
      if (isAnimC && (cn.node_linga_used === 1 || cn.node_linga_used === 2)) {
        animateVibsByLg[cn.node_linga_used].add(slotKey);
      }
      if (cn.node_linga_used === 1 && (isAnimC || cn.node_linga_base === 1 || !cl.some(x => x.node_linga_used === 3 && x.node_vibhakti === vbC))) {
        addSlotTok(concreteMToks, slotKey, ti);
      } else if (cn.node_linga_used === 2 && (cn.node_linga_base === 2 || isAnimC)) {
        addSlotTok(concreteFToks, slotKey, ti);
      } else if (cn.node_linga_used === 3 && !isAnimC && cn.node_linga_base !== 1 && cn.node_linga_base !== 2
                 && (cn.node_linga_base === 3 || !cl.some(x => (x.node_linga_used === 1 || x.node_linga_used === 2) && x.node_vibhakti === vbC))) {
        addSlotTok(concreteNToks, slotKey, ti);
      }
    }
    const c0 = cl[0];
    if (!c0 || c0.is_tinanta || c0.node_pada_kind === 4 || c0.is_verbal_kridanta) continue;
    if (TRILINGA_ADJ_STEMS.has(c0.stem_slp1) || isSuperlativeAdjNode(c0) || c0.node_ont_mh[ONTOLOGY_TO_ID.O10_QUALITY_GUNA] > 0.5
        || Boolean(c0.is_structural_bahuvrihi) || Boolean(c0.is_compound_qualifier)) continue;
    const surf = toks[ti].surface_slp1 || '';
    if (c0.node_vibhakti === 2 && !surf.endsWith('e')) fixedNounV2Lingas.add(c0.node_linga_used);
    if (c0.node_vibhakti === 1 && c0.node_linga_used === 3 && surf.endsWith('am')) fixedNounV2Lingas.add(3);
    if (c0.node_vibhakti === 1 && c0.node_linga_used !== 3) fixedNounV1Lingas.add(c0.node_linga_used);
  }
  const hasSgV1Nom = candNodes.some((cl, ti) =>
    canonicalizeSlp1Surface(toks[ti]?.surface_slp1 || '') !== 'te'
    && cl.some(cn => !cn.is_tinanta && cn.node_pada_kind !== 4 && cn.node_vibhakti === 1 && cn.node_vacana === 1
      && !['KTA', 'KTAVATU', 'OTHER_KRIT'].includes(cn.krt_class_str))
  );
  const hasDualV1Nom = candNodes.some((cl, ti) =>
    !['te', 'ke'].includes(canonicalizeSlp1Surface(toks[ti]?.surface_slp1 || ''))
    && cl.some(cn => !cn.is_tinanta && cn.node_pada_kind !== 4 && cn.node_vibhakti === 1 && cn.node_vacana === 2
      && !['KTA', 'KTAVATU', 'OTHER_KRIT'].includes(cn.krt_class_str))
  );
  // v7.6: (linga, vacana) -> token indices of V1 nominal candidates (for Sarvanama V1 linga grounding)
  const v1OtherLgVac = new Map();
  for (let ti = 0; ti < T; ti++) {
    for (const cn of candNodes[ti]) {
      if (!cn.is_tinanta && cn.node_pada_kind !== 4 && cn.node_vibhakti === 1
          && [1, 2, 3].includes(cn.node_vacana) && [1, 2, 3].includes(cn.node_linga_used) && cn.krt_class_str !== 'OTHER_KRIT') {
        addSlotTok(v1OtherLgVac, `${cn.node_linga_used}|${cn.node_vacana}`, ti);
      }
    }
  }
  const hasCoordRaw = candNodes.some(cl => cl.some(cn => (cn.node_pada_kind === 4 || cn.node_vibhakti === 0) && COORD_PARTICLES.has(cn.stem_slp1)));
  const hasDvikOrNicTin = tinNodes.some(cn => cn.karmakatva_str === 'DVIKARMAKA' || cn.sanadi.includes('nic'));
  // v7.6 (Panini 1.4.33-37): Rucyartha & Sampradana-expecting main verbs (ruc, svad, SlAG, spfh, bare kruD/druh, dA)
  const hasRucyarthaMain = tinNodes.some(cn => RUCYARTHA_1_4_33_ROOTS.has(cn.root_slp1 || ''));
  const hasSampradanaMain = tinNodes.some(cn => {
    const rt = cn.root_slp1 || '';
    return SAMPRADANA_EXPECTING_ROOTS.has(rt) && !((rt === 'kruD' || rt === 'druh') && (cn.upasargas || []).length);
  });
  const hasSakarmakaKriya = candNodes.some(cl => cl.some(cn =>
    (cn.is_tinanta && cn.karmakatva_str !== 'AKARMAKA')
    || (['KTVA_LYAP', 'TUMUN', 'SHATRI', 'SHANAC'].includes(cn.krt_class_str) && cn.karmakatva_str !== 'AKARMAKA')
  ));
  // v7.6 Gap 5 (Panini 2.3.19 sahayukta): a sole V3 governed by saha/sArDam/sAkam/samam NEVER flips
  // active 3.4.72 kta (`rAmaH sItayA saha vanaM gataH`) to passive!
  const hasSahaUpapadaRaw = candNodes.some(cl => cl.some(cn =>
    ['saha', 'sArDam', 'sAkam', 'samam'].includes(cn.stem_slp1) && (cn.node_pada_kind === 4 || cn.node_vibhakti === 0)
  ));
  const nV3ToksRaw = candNodes.filter(cl => cl.some(cn =>
    !cn.is_tinanta && cn.node_pada_kind !== 4 && cn.node_vibhakti === 3 && cn.krt_class_str !== 'OTHER_KRIT'
  )).length;
  const hasV3AgentRaw = !(hasSahaUpapadaRaw && nV3ToksRaw <= 1) && candNodes.some(cl => cl.some(cn =>
    !cn.is_tinanta && cn.node_pada_kind !== 4 && cn.node_vibhakti === 3 && cn.krt_class_str !== 'OTHER_KRIT'
    && (cn.node_ont_mh[ONTOLOGY_TO_ID.O1_HUMAN_DEVA] > 0.5 || ['tad', 'etad', 'idam', 'asmad', 'yuzmad', 'kim', 'yad', 'Bavat'].includes(cn.stem_slp1))
  ));
  const hasV6AnyRaw = candNodes.some(cl => cl.some(cn => !cn.is_tinanta && cn.node_pada_kind !== 4 && cn.node_vibhakti === 6));
  const hasNonNeutV2Raw = candNodes.some(cl =>
    !cl.some(x => x.krt_class_str === 'KTA')
    && !cl.some(x => x.node_vibhakti === 1 && x.node_linga_used === 3)
    && cl.some(cn => !cn.is_tinanta && cn.node_pada_kind !== 4 && cn.node_vibhakti === 2 && (cn.node_linga_used === 1 || cn.node_linga_used === 2) && cn.node_linga_base !== 3)
  );
  const hasClearV3Instr = candNodes.some((cl, ti) => {
    const sf3 = canonicalizeSlp1Surface(toks[ti]?.surface_slp1 || '');
    return cl[0]?.node_vibhakti === 3 && /(inA|iRA|unA|uRA|ena|eRa|ayA|ABiH|eBiH|EH)$/.test(sf3);
  });

  // Detect V7 Sati-Saptami participles on non-Tinanta tokens
  const v7PartSigs = new Map();
  for (let ti = 0; ti < T; ti++) {
    if (candNodes[ti].some(cn => cn.is_tinanta)) continue;
    for (const cn of candNodes[ti]) {
      if (['KTA', 'SHATRI', 'SHANAC'].includes(cn.krt_class_str) && cn.node_vibhakti === 7) {
        const key = `${cn.node_linga_used}|${cn.node_vacana}`;
        if (!v7PartSigs.has(key)) v7PartSigs.set(key, new Set());
        v7PartSigs.get(key).add(ti);
      }
    }
  }

  const GANAPATHA_AVYS = new Set([
    ...NEG_PARTICLES, ...FOCUS_PARTICLES, ...COORD_PARTICLES,
    ...TIME_LOC_AVYAYAS, ...CORREL_AVYS, ...Object.keys(UPAPADA_GOV_SPECS), 'iti', 'kutaH', 'ataH',
  ]);
  const hasOtherNonLutTin = Array.from({ length: T }, (_, ti) =>
    candNodes.some((cl2, ti2) => ti2 !== ti && cl2.some(cn2 => cn2.is_tinanta && String(cn2.lakara || '').toUpperCase() !== 'LUT'))
  );

  const selIdx = new Array(T).fill(0);
  const selNodes = [];
  for (let ti = 0; ti < T; ti++) {
    const cl = candNodes[ti];
    if (cl.length <= 1) {
      const nd0 = cl[0] ? { ...cl[0] } : cl[0];
      if (nd0 && !hasTinanta && nd0.krt_class_str === 'KTA' && isDualVoice3472Kta(nd0) && hasV3AgentRaw && !hasNonNeutV2Raw) {
        nd0.abhihita_str = 'KARMA';
        nd0.node_abhihita_id = ABHIHITA_TO_ID.KARMA;
      }
      selIdx[ti] = 0;
      selNodes.push(nd0);
      continue;
    }
    const surf = canonicalizeSlp1Surface(toks[ti].surface_slp1 || '');
    const hasFemAAccSg = cl.some(cn =>
      cn.stem_slp1.endsWith('A') && cn.node_linga_used === 2 && cn.node_vibhakti === 2 && cn.node_vacana === 1
      && (Boolean(ontMap?.[cn.stem_slp1]) || cn.stem_slp1.endsWith('tA'))
    );
    const hasConsonantV6Pl = surf.endsWith('Am') && !hasFemAAccSg && cl.some(cn => cn.node_vibhakti === 6 && cn.node_vacana === 3);
    const otherHasClearV2 = candNodes.some((cl2, ti2) =>
      ti2 !== ti && cl2.length > 0 && !cl2[0].is_tinanta && cl2[0].node_pada_kind !== 4
      && (cl2.every(x => x.node_vibhakti === 2) || /(am|aM|Im|Um|An|In|Un)$/.test(toks[ti2]?.surface_slp1 || ''))
    );
    const hasV7Sg = surf.endsWith('e') && cl.some(cn => cn.node_vibhakti === 7 && cn.node_vacana === 1);
    const isTrilingaLike = cl.some(cn =>
      cn.node_linga_base === LINGA_BASE_TO_ID.TRI
      || cn.node_ont_mh[ONTOLOGY_TO_ID.O10_QUALITY_GUNA] > 0.5
      || TRILINGA_ADJ_STEMS.has(cn.stem_slp1)
      || Boolean(cn.is_compound_qualifier)
      || isSuperlativeAdjNode(cn)
    );
    const hasNonV8Sub = cl.some(x => !x.is_tinanta && x.node_vibhakti !== 0 && x.node_vibhakti !== 8);
    const hasMultiTin = cl.filter(cn => cn.is_tinanta).length >= 2;
    const hasBothMAndN = cl.some(cn => cn.node_linga_used === 1 && cn.node_vibhakti === 2)
      && cl.some(cn => cn.node_linga_used === 3 && cn.node_vibhakti === 2);
    const hasBasicO1Sub = cl.some(x =>
      !x.is_tinanta && x.node_pada_kind !== 4 && (x.krt_class_str === '<NA>' || x.krt_class_str === 'NONE_TINANTA')
      && x.node_ont_mh[ONTOLOGY_TO_ID.O1_HUMAN_DEVA] > 0.5 && x.stem_slp1.length >= 3
    );
    const hasBasicO10Sub = cl.some(x =>
      !x.is_tinanta && x.node_pada_kind !== 4 && (x.krt_class_str === '<NA>' || x.krt_class_str === 'NONE_TINANTA')
      && x.node_ont_mh[ONTOLOGY_TO_ID.O10_QUALITY_GUNA] > 0.5 && x.stem_slp1.length >= 3
    );
    const hasBasicInOnt = cl.some(x =>
      !x.is_tinanta && x.node_pada_kind !== 4 && (x.krt_class_str === '<NA>' || x.krt_class_str === 'NONE_TINANTA')
      && Boolean(ontMap?.[x.stem_slp1]) && x.stem_slp1.length >= 3
    );

    let bestI = 0, bestSc = -Infinity;
    for (let ci = 0; ci < cl.length; ci++) {
      const cn = cl[ci];
      let sc = ci === 0 ? 0.35 : 0.0;
      if (GANAPATHA_AVYS.has(surf) && cn.node_pada_kind === 4) sc += 8.0;
      if (V1_M_PRONOUNS.has(surf) && cn.node_vibhakti === 1) sc += 8.0;
      if (cn.is_tinanta) {
        const lakU = String(cn.lakara || '').toUpperCase();
        const purT = cn.purusha ?? 1;
        // v7.6 Panini 1.4.101: -taH (aDItaH) with singular V1 nominal & no dual V1 selects KTA M.1.1 over TIN 3DU!
        const isTaHKtaHomograph = surf.endsWith('taH') && cn.node_vacana === 2 && hasSgV1Nom && !hasDualV1Nom && !hasCoordRaw
          && cl.some(x => x.krt_class_str === 'KTA' && x.node_vibhakti === 1 && x.node_vacana === 1);
        if (isTaHKtaHomograph) {
          sc -= 4.0;
        } else if (hasBasicO1Sub && ci > 0 && (purT === 2 || purT === 3) && lakU !== 'LOT'
                   && !((purT === 3 && hasAsmadV1) || (purT === 2 && hasYuzmadV1))) {
          // v7.6 Gap 1: never let a 2nd/1st-person homograph hijack a grounded O1 noun (rAmaH)!
          sc -= 4.0;
        } else if ((lakU === 'LUT' && hasOtherNonLutTin[ti] && hasBasicO1Sub)
            || (hasBasicInOnt && ci > 0 && hasOtherNonLutTin[ti] && !((lakU === 'LOT' || lakU === 'VIDHILIN') && (purT === 1 || purT === 2)))) {
          sc -= 2.5;
        } else {
          sc += 4.5;
        }
        if (hasMultiTin) {
          if (cn.purusha === 3) sc += hasAsmadV1 ? 2.5 : -2.5;
          else if (cn.purusha === 2) sc += hasYuzmadV1 ? 2.5 : -2.5;
          else if (cn.purusha === 1 && !hasAsmadV1 && !hasYuzmadV1) sc += 1.5;
        }
      }
      else if (['KTVA_LYAP', 'TUMUN', 'KTAVATU'].includes(cn.krt_class_str)) sc += 2.5;
      else if (cn.krt_class_str === 'TRIN_NVUL') {
        if (!hasBasicO1Sub) sc += 2.5;
      }
      else if (['KTA', 'SHATRI', 'SHANAC', 'KRITYA_TAVYAT_ANIYAR_YAT'].includes(cn.krt_class_str)) {
        if (cn.krt_class_str === 'SHATRI' && cn.stem_slp1.length <= 2 && hasBasicO1Sub) {
          // short spurious Shatri stem over known O1 noun
        } else if (cn.krt_class_str === 'KRITYA_TAVYAT_ANIYAR_YAT' && hasBasicInOnt) {
          sc -= 1.0;
        } else if (cn.krt_class_str === 'KTA' && !hasTinanta && isDualVoice3472Kta(cn) && cn.node_vibhakti === 1 && cn.stem_slp1.length >= 3
                   && !(hasV3AgentRaw && !hasNonNeutV2Raw)) {
          // v7.6: Active 3.4.72 Kta predicate in verbless clause (putreRa saha AgataH pitA, rAmaH vanaM gataH)
          sc += 5.5;
        } else if (cn.krt_class_str === 'KTA' && cn.node_vibhakti !== 7 && (hasBasicInOnt || hasBasicO10Sub)) {
          sc -= 1.0;
        } else {
          sc += 1.5;
        }
      } else if (cn.krt_class_str === 'LYUT_GHAN_KTIN' && hasV6AnyRaw && /(anam|anaM|aRam|aRaM)$/.test(surf) && cn.node_linga_used === 3) {
        // v7.6 Gap 4 (Panini 2.3.65/2.3.66): Prefer nominalized krt_lyut (paWanam, Bojanam, gamanam)
        // when a V6 nominal co-occurs in the clause so it governs inner V6 KARMA (+ V3 KARTA)!
        const dmLy = dhatuMeta?.[cn.dhatu_str] || {};
        const isTierALy = dmLy.tier === 'TIER_A_CORE' && Number(dmLy.gana || 1) !== 10;
        sc += isTierALy ? 6.2 : 4.2;
      } else if (
        cn.node_pada_kind !== 4
        && (cn.krt_class_str === '<NA>' || cn.krt_class_str === 'NONE_TINANTA')
        && Boolean(ontMap?.[cn.stem_slp1])
        && cn.stem_slp1.length >= 3
      ) {
        // v7.4 Amarakosha-grounded basic nominal stem beats OOV/rare stem homographs (e.g. akzRA -> akzi n.3.1 vs akzRa f.1.1!)
        // Only add the extra Nitya-Napumsaka +2.5 when this stem has NO Masculine/Feminine candidate (prevents flipping Trilinga compounds like tapaHsvADyAyaniratam to Neuter!).
        sc += 2.5;
        const stemHasNonNeuter = cl.some(x => x.stem_slp1 === cn.stem_slp1 && x.node_linga_used !== 3);
        if (cn.node_linga_base === 3 && cn.node_linga_used === 3 && !isTrilingaLike && !stemHasNonNeuter) {
          sc += 2.5;
        }
      }

      // WS-3C & v7.6 Gap 4: Enclitic 8.1.20-23 pronouns (te, me, naH, vaH) V4 vs V6 vs V2 disambiguation
      if (surf === 'te') {
        if ((mainVacanas.size && !mainVacanas.has(3)) || (!mainVacanas.size && hasSgV1Nom)) {
          if (cn.stem_slp1 === 'yuzmad' && (cn.node_vibhakti === 4 || cn.node_vibhakti === 6)) {
            sc += 5.5;
            if (hasSampradanaMain && cn.node_vibhakti === 4) sc += 0.8;
          } else if (cn.stem_slp1 === 'tad') sc -= 5.0;
        }
      } else if (['me', 'naH', 'vaH'].includes(surf) && (cn.stem_slp1 === 'asmad' || cn.stem_slp1 === 'yuzmad')) {
        if (hasSampradanaMain && cn.node_vibhakti === 4) sc += 4.2;
        else if ((surf === 'naH' || surf === 'vaH') && !hasSakarmakaKriya && cn.node_vibhakti === 2) sc -= 3.5;
      }
      // WS-3C: Never prefer V8 Sambodhana when a valid non-V8 case exists on the same token (guRAH, sat, karma, vayaH)!
      if (!cn.is_tinanta && cn.node_vibhakti === 8 && hasNonV8Sub) {
        sc -= 5.0;
      }
      // WS-3B: Non-V7 SHATRI/SHANAC gender agreement (bAlikA hasantI gfhaM gacCati -> F.1.1 beats N.1.2/2.2!)
      if ((cn.krt_class_str === 'SHATRI' || cn.krt_class_str === 'SHANAC') && cn.node_vibhakti !== 7) {
        const sk = `${cn.node_vibhakti}|${cn.node_vacana}`;
        if (cn.node_linga_used === 2 && concreteFToks.has(sk) && Array.from(concreteFToks.get(sk)).some(tc => tc !== ti)) sc += 4.5;
        else if (cn.node_linga_used === 1 && concreteMToks.has(sk) && Array.from(concreteMToks.get(sk)).some(tc => tc !== ti)) sc += 3.0;
        else if (cn.node_linga_used === 3 && concreteNToks.has(sk) && Array.from(concreteNToks.get(sk)).some(tc => tc !== ti)) sc += 3.0;
      }

      // Sati-Saptami (2.3.37) V7 subject match
      const sigKey = `${cn.node_linga_used}|${cn.node_vacana}`;
      if (!cn.is_tinanta && !cn.is_verbal_kridanta && cn.node_vibhakti === 7 && v7PartSigs.has(sigKey)) {
        for (const otherT of v7PartSigs.get(sigKey)) {
          if (otherT !== ti) { sc += 5.0; break; }
        }
      }

      // Consonant-stem -Am V6/3 Genitive Plural protection (sarvasampadAm, ApadAm!)
      if (hasConsonantV6Pl) {
        if (cn.node_vibhakti === 6 && cn.node_vacana === 3) sc += 4.0;
        else if (cn.node_vibhakti === 2) sc -= 2.0;
      }

      // Locative Singular -e (nagare, gfhe, vane) vs rare Neuter Dual V1/V2!
      if (hasV7Sg && !cn.is_tinanta) {
        if (cn.node_vibhakti === 7 && cn.node_vacana === 1) sc += 4.5;
        else if (cn.node_vacana === 2 && !mainVacanas.has(2)) sc -= 3.5;
      }

      // Standard Paninian surface-case sanity (4.1.2) — ONLY for clear non-neuter / non-consonant-V6 endings!
      if (!cn.is_tinanta && cn.node_pada_kind !== 4 && surf.length >= 3) {
        const vb = cn.node_vibhakti;
        if (surf.endsWith('ena') || surf.endsWith('eRa') || surf.endsWith('ayA') || surf.endsWith('ABiH') || surf.endsWith('eBiH')) {
          if (vb === 3) sc += 3.0;
          else if (vb === 1) sc -= 2.0;
        } else if (surf.endsWith('Aya') || surf.endsWith('eByaH')) {
          if (vb === 4) sc += 2.5;
        } else if (surf.endsWith('At') && cn.krt_class_str !== 'SHATRI') {
          if (vb === 5) sc += 2.5;
        } else if (surf.endsWith('asya') || surf.endsWith('AnAm') || surf.endsWith('InAm') || surf.endsWith('UnAm')) {
          if (vb === 6) sc += 2.5;
        } else if (surf.endsWith('ezu') || surf.endsWith('Asu') || surf.endsWith('izu') || surf.endsWith('uzu')) {
          if (vb === 7) sc += 2.5;
        } else if (!V1_M_PRONOUNS.has(surf) && !hasConsonantV6Pl && /(am|Am|im|um)$/.test(surf)) {
          // For -am: prefer genuine stem (not spurious truncated halanta stem like kamal vs kamala!)
          if (cn.node_linga_used === 1 && surf.endsWith('am') && cn.stem_slp1 && !cn.stem_slp1.endsWith('a') && cl.some(x => x.stem_slp1 === cn.stem_slp1 + 'a')) {
            sc -= 3.0;
          }
          if ((cn.node_linga_used === 1 || cn.node_linga_used === 2) && cn.node_linga_base !== 3) {
            if (vb === 2) sc += (mainPassive && !mainBhave && !mainActive && nonNeutV1Tokens.size === 0 && cl.some(x => x.node_linga_used === 3 && x.node_vibhakti === 1)) ? -1.5 : 2.2;
            else if (vb === 1) sc -= 2.5;
          }
        }
        // WS-1A: Structural 2.2.24 Bahuvrihi selection (e.g. viSAlanetram m.2.1 agreeing with animate yoDam m.2.1!)
        const tailFl = cn.tail_fixed_linga || '';
        if (tailFl && cn.node_vritti_flags[3] > 0.5 && vb > 0) {
          const tailFlId = LINGA_USED_TO_ID[tailFl] || 0;
          const skB = `${vb}|${cn.node_vacana}`;
          const hasAnimDivMatch = [1, 2].some(lgA => lgA !== tailFlId && animateVibsByLg[lgA].has(skB));
          if (hasAnimDivMatch) {
            if ((cn.node_linga_used === 1 || cn.node_linga_used === 2) && cn.node_linga_used !== tailFlId && animateVibsByLg[cn.node_linga_used].has(skB)) {
              sc += 5.0;
            } else if (cn.node_linga_used === tailFlId) {
              sc -= 2.0;
            }
          }
        }
        // v7.3/v7.4 Paninian Linga Grounding:
        // (0) v7.6: Sarvanama V1 (kim/tad/etad/idam/yad) agrees in linga+vacana with another V1 nominal token
        if (['kim', 'tad', 'etad', 'idam', 'yad'].includes(cn.stem_slp1) && vb === 1 && [1, 2, 3].includes(cn.node_linga_used)) {
          const lvSet = v1OtherLgVac.get(`${cn.node_linga_used}|${cn.node_vacana}`);
          if (lvSet && Array.from(lvSet).some(tc => tc !== ti)) sc += 3.0;
        }
        // (1) O1_HUMAN_DEVA stems prefer Masculine over Neuter
        if (cn.node_ont_mh[ONTOLOGY_TO_ID.O1_HUMAN_DEVA] > 0.5) {
          if (cn.node_linga_used === 1) sc += 2.0;
          else if (cn.node_linga_used === 3) sc -= 2.0;
        }
        // (2) Nitya-Pullinga nouns (linga_base === M, non-Trilinga, e.g. praSna, vinaya, prasAda, vfkza) cannot take bogus Neuter V1/V2!
        const isSubjectlessKarmani = mainPassive && !mainBhave && !mainActive && nonNeutV1Tokens.size === 0;
        if (!isSubjectlessKarmani && cn.node_linga_base === 1 && cn.node_linga_used === 3 && !isTrilingaLike && !tailFl
            && cl.some(x => x.stem_slp1 === cn.stem_slp1 && x.node_linga_used === 1)
            && !ontMap?.[cn.stem_slp1]?.includes(ONTOLOGY_TO_ID.O5_TOOL_WEAPON_ARTIFACT)
            && !ontMap?.[cn.stem_slp1]?.includes(ONTOLOGY_TO_ID.O12_KNOWLEDGE_SPEECH)) {
          sc -= 4.5;
        }
      }

      // Verb-number agreement (Panini 1.4.101) for V1 candidates WITHIN the same token (mahArAjaH 1/1 over mahArAj 1/3 with paSyati 3SG!)
      // NOTE: NEVER penalize when no V1 candidate on this token matches mainVacanas (e.g. plural subject guRAH 1.3 vs 8.3!), otherwise V8 Vocative wins!
      if (!cn.is_tinanta && cn.node_vibhakti === 1 && mainVacanas.size) {
        const anyV1MatchesVerb = cl.some(x => x.node_vibhakti === 1 && mainVacanas.has(x.node_vacana));
        if (anyV1MatchesVerb) {
          sc += mainVacanas.has(cn.node_vacana) ? 2.0 : -2.0;
        }
      }
      // In 0-Tinanta sentences, finite KTA/KRITYA/KTAVATU predicate MUST pick its V1 (Nominative) candidate (e.g. liKitam n.1.1 over m.2.1!)
      if (!hasTinanta && ['KTA', 'KTAVATU', 'KRITYA_TAVYAT_ANIYAR_YAT'].includes(cn.krt_class_str)) {
        if (cn.node_vibhakti === 1) sc += 6.0;
        else if (cn.node_vibhakti === 2) sc -= 4.0;
      }

      // Consonant/irregular V5/1 + V6/1 syncretism vs V2/3 plural (e.g. rAjYaH, himavataH, devyAH, nadyAH, AtmanaH):
      // Prefer V6/1 (+ Shadow V5/1!) over V2/3 when verb is Akarmaka or another clear V2 Karma already exists!
      // NEVER boost ungrounded root-kvip halanta stems (e.g. yukt, hit) over a grounded -a stem V1.SG on -aH words (yuktaH, hitaH)!
      const hasGroundedAStemV1Sg = surf.endsWith('aH') && cl.some(x =>
        x.stem_slp1.endsWith('a') && x.node_vibhakti === 1 && x.node_vacana === 1
        && (Boolean(ontMap?.[x.stem_slp1]) || TRILINGA_ADJ_STEMS.has(x.stem_slp1))
      );
      if (!cn.is_tinanta && cn.node_pada_kind !== 4 && (allMainsAkarmaka || otherHasClearV2)
          && !(hasGroundedAStemV1Sg && !cn.stem_slp1.endsWith('a') && !ontMap?.[cn.stem_slp1])) {
        const stemHasV56Sg = cl.some(x => x.stem_slp1 === cn.stem_slp1 && x.node_vibhakti === 5 && x.node_vacana === 1)
          && cl.some(x => x.stem_slp1 === cn.stem_slp1 && x.node_vibhakti === 6 && x.node_vacana === 1);
        if (stemHasV56Sg) {
          if (cn.node_vibhakti === 6 && cn.node_vacana === 1) sc += 1.8;
          else if (cn.node_vibhakti === 5 && cn.node_vacana === 1) sc += 1.5;
        }
      }

      // Neuter V1/V2 & Feminine-Plural V1/3 vs V2/3 syncretism disambiguation (Panini 2.3.46 / 3.4.69 / 1.4.101 + v7.4 Bhave INV-11)!
      const isSubjectlessKarmaniV = mainPassive && !mainBhave && !mainActive && nonNeutV1Tokens.size === 0;
      const isBogusNeutOfMascNoun = !isSubjectlessKarmaniV && cn.node_linga_used === 3 && cn.node_linga_base === 1 && !isTrilingaLike
        && cl.some(x => x.stem_slp1 === cn.stem_slp1 && x.node_linga_used === 1);
      if (!isBogusNeutOfMascNoun && (cn.node_linga_used === 3 || (cn.node_linga_used === 2 && cn.node_vacana === 3)) && (cn.node_vibhakti === 1 || cn.node_vibhakti === 2)) {
        const hasV1 = cl.some(x => x.stem_slp1 === cn.stem_slp1 && x.node_linga_used === cn.node_linga_used && x.node_vibhakti === 1 && x.node_vacana === cn.node_vacana);
        const hasV2 = cl.some(x => x.stem_slp1 === cn.stem_slp1 && x.node_linga_used === cn.node_linga_used && x.node_vibhakti === 2 && x.node_vacana === cn.node_vacana);
        const competingV56Sg = cn.node_linga_used === 2 && cl.some(x => x.node_vibhakti === 6 && x.node_vacana === 1 && Boolean(ontMap?.[x.stem_slp1]));
        if (hasV1 && hasV2 && !competingV56Sg) {
          const vacMatchesVerb = !mainVacanas.size || mainVacanas.has(cn.node_vacana);
          const isNeutAdv = cn.node_linga_used === 3 && (
            cn.node_ont_mh[ONTOLOGY_TO_ID.O10_QUALITY_GUNA] > 0.5
            || TRILINGA_ADJ_STEMS.has(cn.stem_slp1)
            || cn.node_linga_base === LINGA_BASE_TO_ID.TRI
          );
          // v7.6 Gap 1: On Trilinga / Sarvanama tokens having BOTH M.2.1 and N.2.1 on the same stem, NEVER let the
          // intra-Neuter V1-vs-V2 tie-breaker inflate N.2.1 above M.2.1! Penalize N.1.1 instead.
          const hasMV2SameStem = cn.node_linga_used === 3 && cl.some(x =>
            x.node_linga_used === 1 && x.node_vibhakti === 2 && x.node_vacana === cn.node_vacana && x.stem_slp1 === cn.stem_slp1
          );
          const isTriOrSarv = cn.node_linga_base === LINGA_BASE_TO_ID.TRI
            || TRILINGA_ADJ_STEMS.has(cn.stem_slp1)
            || cn.node_ont_mh[ONTOLOGY_TO_ID.O10_QUALITY_GUNA] > 0.5
            || cn.node_ont_mh[ONTOLOGY_TO_ID.O14_NUMBER_MEASURE] > 0.5;
          const skMV2 = `2|${cn.node_vacana}`;
          const hasOtherMV2Head = concreteMToks.has(skMV2) && Array.from(concreteMToks.get(skMV2)).some(tc => tc !== ti);
          // JS adaptation: only suppress when a non-neuter V2 agreement head actually exists in the clause (the
          // same precondition as the Stage-1 M/N shadow lattice); otherwise `satyaM vada` keeps its N.2.1 reading.
          const noV2Infl = hasMV2SameStem && isTriOrSarv && hasOtherMV2Head;
          const v2Pref = (bonus, pen) => (cn.node_vibhakti === 2 ? (noV2Infl ? 0.0 : bonus) : (noV2Infl ? Math.min(pen, -3.5) : pen));
          if (mainBhave && !mainActive && isNeutAdv) {
            // v7.4 ISSUE-0003 Sec 3.1 (INV-11): Bhave passive (SiSunA suKaM supyate) -> neuter quality/adverb MUST be V2 KRIYA_VISHESHANA!
            sc += cn.node_vibhakti === 2 ? (noV2Infl ? 0.0 : 4.5) : (noV2Infl ? -4.5 : -2.5);
          } else if (mainPassive && hasDvikOrNicTin && nonNeutV1Tokens.size > 0) {
            // WS-5A (Panini 1.4.51): Karmani passive Dvikarmaka (rAjA yAcakena vasu yAcyate) -> non-neuter V1 fills Abhihita Karma, neuter takes V2!
            sc += v2Pref(3.8, -1.8);
          } else if (mainPassive && !mainBhave && !mainActive && nonNeutV1Tokens.size === 0 && vacMatchesVerb) {
            sc += cn.node_vibhakti === 1 ? 4.5 : -2.0;
          } else if (mainActive && !mainPassive && !hasPrathamaActive && !allMainsAkarmaka) {
            // Strictly Madhyama/Uttama (2nd/1st-person) transitive active verb (mA kuru pApaM, vanaM gacCAmi) -> 3rd-person Neuter MUST be V2 KARMA (1.4.105/1.4.107)!
            // NOTE: Akarmaka copulas (ahaM brahma asmi, tat tvam asi) MUST keep Neuter as V1 VIDHEYA_VISHESHANA!
            sc += v2Pref(5.0, -3.0);
          } else if (mainActive && !mainPassive && !allMainsAkarmaka && !hasRucyarthaMain && (mainIsPrescriptive || hasClearV3Instr) && nonNeutV1Tokens.size === 0) {
            // Prescriptive Optative/Imperative OR pro-drop transitive verb with overt V3 Karana (vidyayA amftam aSnute, satyaM brUyAt) -> Neuter is V2 KARMA!
            // v7.6 (Panini 1.4.33): NEVER on Rucyartha verbs (svadate ... paWanam CAtreRa) whose V1 is the pleasing KARTA!
            sc += v2Pref(4.5, -2.5);
          } else if (mainActive && !mainPassive && nonNeutV1Tokens.size === 0 && vacMatchesVerb) {
            // Indicative statement with ZERO non-neuter V1 nominals (e.g. sUrye udite kamalaM vikasati, satyameva jayate) -> V1 KARTA!
            sc += cn.node_vibhakti === 1 ? 5.5 : -2.5;
          } else if (mainActive && allMainsAkarmaka && !isNeutAdv) {
            // Akarmaka / copula main verb (ahaM brahma asmi, tat tvam asi, kamalaM vikasati) NEVER takes V2 KARMA -> keep Neuter noun as V1!
            sc += cn.node_vibhakti === 1 ? 4.0 : -2.5;
          } else if (mainActive && !allMainsAkarmaka && (!needsMoreV1Subjects || !vacMatchesVerb)) {
            // Transitive active verb ALREADY has its matching-number V1 subject (or number disagrees, e.g. prajAH 3PL vs praviSati 3SG) -> V2 KARMA!
            sc += v2Pref(4.2, -2.5);
          }
        }
      }

      // WS-4A: (vib, vac)-scoped Trilinga / multi-gender adjective gender matching (mAm + ekam -> M.2.1; utpalam + nIlam -> N.2.1!)
      if (isTrilingaLike && hasBothMAndN && cn.node_vibhakti === 2) {
        const skT = `${cn.node_vibhakti}|${cn.node_vacana}`;
        const inM = concreteMToks.has(skT) && Array.from(concreteMToks.get(skT)).some(tc => tc !== ti);
        const inN = concreteNToks.has(skT) && Array.from(concreteNToks.get(skT)).some(tc => tc !== ti);
        if (inM && !inN) sc += cn.node_linga_used === 1 ? 3.2 : -1.8;
        else if (inN && !inM) sc += cn.node_linga_used === 3 ? 3.2 : -1.8;
        else if (cn.node_linga_used === 3 && fixedNounV2Lingas.has(3) && !fixedNounV2Lingas.has(1)) sc += 3.0;
        else if (cn.node_linga_used === 1 && fixedNounV2Lingas.has(1) && !fixedNounV2Lingas.has(3)) sc += 3.0;
        else if (cn.node_linga_used === 3 && !fixedNounV2Lingas.has(1) && !fixedNounV2Lingas.has(3)) sc += 1.0;
      }

      if (sc > bestSc) {
        bestSc = sc;
        bestI = ci;
      }
    }
    const chosenNd = { ...cl[bestI] };
    if (!hasTinanta && chosenNd.krt_class_str === 'KTA' && isDualVoice3472Kta(chosenNd) && hasV3AgentRaw && !hasNonNeutV2Raw) {
      chosenNd.abhihita_str = 'KARMA';
      chosenNd.node_abhihita_id = ABHIHITA_TO_ID.KARMA;
    }
    selIdx[ti] = bestI;
    selNodes.push(chosenNd);
  }
  return { selIdx, selNodes };
}

function sliceVakyaRecordByIndices(rec, origIndices) {
  const toks = rec.tokens || [];
  const subToks = origIndices.map((origIdx, newIdx) => ({
    ...toks[origIdx],
    index: newIdx,
  }));
  return {
    meta: { ...(rec.meta || {}) },
    text_slp1: subToks.map(t => t?.surface_slp1 || '').join(' '),
    tokens: subToks,
  };
}

function mergeClauseOutputsV7(rec, parts, usedH3Split = false) {
  const toks = rec.tokens || [];
  const T = toks.length;
  const selCands = toks.map((t, ti) => ({
    token_index: ti,
    node_id: t?.node_id,
    cand: t?.candidates?.[0],
  }));
  const edges = [];
  const seenEdgeKeys = new Set();
  const adhyahara = [];
  const seenAdhKeys = new Set();
  const explanations = [];
  let h1Cnt = 0, h2Cnt = 0;
  let usedH3 = Boolean(usedH3Split);

  for (const { origIndices, out } of parts) {
    for (const sc of (out.selected_candidates || [])) {
      const origTi = origIndices[sc.token_index];
      if (origTi !== undefined && origTi >= 0 && origTi < T && sc.cand) {
        // Do not overwrite virtual copula candidate if shared across parallel verbless clauses
        if (toks[origTi]?.node_id !== 'n_copula') {
          selCands[origTi] = {
            token_index: origTi,
            node_id: toks[origTi]?.node_id,
            cand: sc.cand,
          };
        }
      }
    }
    for (const e of (out.edges || [])) {
      const origSrc = origIndices[e.src];
      const origDst = origIndices[e.dst];
      if (origSrc === undefined || origDst === undefined || origSrc === origDst) continue;
      const eKey = `${origSrc}|${origDst}|${e.label}|${e.isSecondaryDag ? 1 : 0}`;
      if (seenEdgeKeys.has(eKey)) continue;
      seenEdgeKeys.add(eKey);
      edges.push({
        ...e,
        src: origSrc,
        dst: origDst,
        src_node_id: toks[origSrc]?.node_id,
        dst_node_id: toks[origDst]?.node_id,
        src_deva: toks[origSrc]?.surface_deva || '',
        dst_deva: toks[origDst]?.surface_deva || '',
      });
    }
    for (const a of (out.adhyahara || [])) {
      const origTi = origIndices[a.token_index];
      if (origTi === undefined) continue;
      const aKey = `${origTi}|${a.slot}`;
      if (seenAdhKeys.has(aKey)) continue;
      seenAdhKeys.add(aKey);
      adhyahara.push({
        ...a,
        token_index: origTi,
        node_id: toks[origTi]?.node_id,
        surface_deva: toks[origTi]?.surface_deva,
      });
    }
    for (const ex of (out.yogyata_explanations || [])) {
      const origTi = origIndices[ex.token_index];
      if (origTi !== undefined && toks[origTi]?.node_id !== 'n_copula') {
        explanations.push({ ...ex, token_index: origTi });
      }
    }
    h1Cnt += Number(out.v7_meta?.h1_pairs_scored || 0);
    h2Cnt += Number(out.v7_meta?.h2_pairs_scored || 0);
    usedH3 = usedH3 || Boolean(out.v7_meta?.used_h3_reranker);
  }

  edges.sort((a, b) => ((a.isSecondaryDag ? 1 : 0) - (b.isSecondaryDag ? 1 : 0)) || (a.src !== b.src ? a.src - b.src : a.dst - b.dst));
  return {
    selected_candidates: selCands,
    edges,
    adhyahara,
    yogyata_explanations: explanations,
    samasa_predictions: [],
    v7_meta: {
      h1_pairs_scored: h1Cnt,
      h2_pairs_scored: h2Cnt,
      used_h3_reranker: usedH3,
      multiclause_scoped: true,
      clause_count: parts.length,
    },
  };
}

function packNodeArrayToTensorsV7(allPackNodes) {
  const N = allPackNodes.length;
  const node_pada_kind = new BigInt64Array(N);
  const node_dhatu_id = new BigInt64Array(N);
  const node_upasarga_ids = new BigInt64Array(N * 3);
  const node_sanadi_id = new BigInt64Array(N);
  const node_karmakatva_id = new BigInt64Array(N);
  const node_abhihita_id = new BigInt64Array(N);
  const node_krt_class_id = new BigInt64Array(N);
  const node_prat_id = new BigInt64Array(N);
  const node_compound_tail_id = new BigInt64Array(N);
  const node_char_ids = new BigInt64Array(N * MAX_CHARS);
  const node_ont_mh = new Float32Array(N * ONTOLOGY_LIST.length);
  const node_vritti_flags = new Float32Array(N * 4);
  const node_linga_base = new BigInt64Array(N);
  const node_linga_used = new BigInt64Array(N);
  const node_vibhakti = new BigInt64Array(N);
  const node_vacana = new BigInt64Array(N);
  const kriya_mask = new Uint8Array(N);
  for (let i = 0; i < N; i++) {
    const n = allPackNodes[i];
    node_pada_kind[i] = BigInt(n.node_pada_kind);
    node_dhatu_id[i] = BigInt(n.node_dhatu_id);
    for (let u = 0; u < 3; u++) node_upasarga_ids[i * 3 + u] = n.node_upasarga_ids[u];
    node_sanadi_id[i] = BigInt(n.node_sanadi_id);
    node_karmakatva_id[i] = BigInt(n.node_karmakatva_id);
    node_abhihita_id[i] = BigInt(n.node_abhihita_id);
    node_krt_class_id[i] = BigInt(n.node_krt_class_id);
    node_prat_id[i] = BigInt(n.node_prat_id);
    node_compound_tail_id[i] = BigInt(n.node_compound_tail_id);
    for (let c = 0; c < MAX_CHARS; c++) node_char_ids[i * MAX_CHARS + c] = n.node_char_ids[c];
    for (let o = 0; o < ONTOLOGY_LIST.length; o++) node_ont_mh[i * ONTOLOGY_LIST.length + o] = n.node_ont_mh[o];
    for (let f = 0; f < 4; f++) node_vritti_flags[i * 4 + f] = n.node_vritti_flags[f];
    node_linga_base[i] = BigInt(n.node_linga_base);
    node_linga_used[i] = BigInt(n.node_linga_used);
    node_vibhakti[i] = BigInt(n.node_vibhakti);
    node_vacana[i] = BigInt(n.node_vacana);
    kriya_mask[i] = n.is_kriya ? 1 : 0;
  }
  return {
    N, node_pada_kind, node_dhatu_id, node_upasarga_ids, node_sanadi_id,
    node_karmakatva_id, node_abhihita_id, node_krt_class_id, node_prat_id,
    node_compound_tail_id, node_char_ids, node_ont_mh, node_vritti_flags,
    node_linga_base, node_linga_used, node_vibhakti, node_vacana, kriya_mask,
  };
}

/**
 * v7.4 ISSUE-0003 Principled Multi-Clause Boundary Scoping.
 * 100% INACTIVE for any single-finite-clause sentence (including 1 finite + N non-finite
 * ktvA/lyap/tumun/Satf/Sati-Saptami kriyas, OR coordinated ca/vA verbs!), preserving exact 0.00%
 * single-clause permutation drop!
 */
async function tryMulticlauseScopedParseV7(rec, resources, runNeuralFn, opts = {}) {
  const { dVocab, pVocab, ontMap, dhatuMeta } = resources;
  const mode = opts.mode || 'full';
  const lambdaH3 = opts.lambdaH3 ?? 0.85;
  const toks = rec.tokens || [];
  const T = toks.length;
  if (T < 4 || mode === 'raw') return null;

  // Case 0: Explicit 1-Vakya Multi-Interrogative Sub-Clause Partition (from parseVakyaToGraph._clauseNodeGroups)
  // Solves each sub-clause cleanly with PaniniGraph v7 inside ONE unified 1-vakya complex graph!
  if (Array.isArray(rec.meta?.clause_groups) && rec.meta.clause_groups.length >= 2) {
    const idxByNodeId = new Map();
    for (let ti = 0; ti < T; ti++) {
      if (toks[ti]?.node_id) idxByNodeId.set(toks[ti].node_id, ti);
    }
    const parts = [];
    let allValid = true;
    for (const grp of rec.meta.clause_groups) {
      const origIndices = (grp || []).map(nid => idxByNodeId.get(nid)).filter(x => x !== undefined);
      if (origIndices.length < 2) { allValid = false; break; }
      const { output: subOut } = await solveSingleClauseV7(sliceVakyaRecordByIndices(rec, origIndices), resources, runNeuralFn, opts);
      parts.push({ origIndices, out: subOut });
    }
    if (allValid && parts.length >= 2) {
      return mergeClauseOutputsV7(rec, parts);
    }
  }

  const { selNodes: rawNodes } = selectBestMorphCandidatesV7(rec, dVocab, pVocab, ontMap, dhatuMeta);
  const isTrailingVirtualCop = (ti) =>
    ti === T - 1 && (toks[ti]?.node_id === 'n_copula' || String(toks[ti]?.surface_deva || '').startsWith('['));
  const tinantasOrig = [];
  for (let ti = 0; ti < T; ti++) {
    if (rawNodes[ti]?.is_tinanta && !isTrailingVirtualCop(ti)) tinantasOrig.push(ti);
  }
  const hasTrailingVirtualCop = T >= 5 && isTrailingVirtualCop(T - 1) && rawNodes[T - 1]?.is_tinanta;
  const effT = hasTrailingVirtualCop ? T - 1 : T;

  const stemsOrig = rawNodes.map(n => n?.stem_slp1 || '');
  const hasCoordOrig = rawNodes.some(n => (n.node_pada_kind === 4 || n.node_vibhakti === 0) && COORD_PARTICLES.has(n.stem_slp1));
  const hasItiOrig = rawNodes.some(n => (n.node_pada_kind === 4 || n.node_vibhakti === 0) && n.stem_slp1 === 'iti');
  const hasNonfinSubOrig = rawNodes.some(n =>
    n.krt_class_str === 'KTVA_LYAP'
    || n.krt_class_str === 'TUMUN'
    || (['KTA', 'SHATRI', 'SHANAC'].includes(n.krt_class_str) && n.node_vibhakti === 7)
  );

  // Case A: Explicit paired correlative clause markers WITH >= 2 finite TINANTA verbs
  const CORREL_PAIRS = [
    ['yadi', 'tarhi'], ['yadA', 'tadA'], ['yatra', 'tatra'],
    ['yaTA', 'taTA'], ['yAvat', 'tAvat'], ['yataH', 'tataH'],
  ];
  if (tinantasOrig.length >= 2) {
    for (const [m1, m2] of CORREL_PAIRS) {
      const idx1 = stemsOrig.findIndex(s => s === m1);
      const idx2 = stemsOrig.findIndex(s => s === m2);
      if (idx1 === 0 && idx2 > idx1) {
        const sp = idx2;
        const hasTLeft = tinantasOrig.some(v => v < sp);
        const hasTRight = tinantasOrig.some(v => v >= sp);
        if (hasTLeft && hasTRight && sp >= 2 && (T - sp) >= 2) {
          const { output: gOut } = await solveSingleClauseV7(rec, resources, runNeuralFn, opts);
          const tinSet = new Set(tinantasOrig);
          const kartasFound = new Set(
            (gOut.edges || [])
              .filter(e => !e.isSecondaryDag && tinSet.has(e.src) && (e.label === 'KARTA' || e.label === 'PRAYOJAKA_KARTA'))
              .map(e => e.src)
          );
          if (kartasFound.size === tinSet.size) return gOut;
          const idxL = Array.from({ length: sp }, (_, i) => i);
          const idxR = Array.from({ length: T - sp }, (_, i) => sp + i);
          const { output: o1 } = await solveSingleClauseV7(sliceVakyaRecordByIndices(rec, idxL), resources, runNeuralFn, opts);
          const { output: o2 } = await solveSingleClauseV7(sliceVakyaRecordByIndices(rec, idxR), resources, runNeuralFn, opts);
          return mergeClauseOutputsV7(rec, [{ origIndices: idxL, out: o1 }, { origIndices: idxR, out: o2 }]);
        }
      }
    }
  }

  // Case B: Parallel verbless clauses with repeated interrogative marker (e.g. `alasasya kutaH vidyA avidyasya kutaH Danam`)
  const INTERROG_MARKERS = new Set(['kutaH', 'kutra', 'kadA', 'kim', 'kaH', 'kA']);
  if (tinantasOrig.length === 0 && effT >= 4 && !hasCoordOrig) {
    const posByQ = new Map();
    for (let i = 0; i < effT; i++) {
      const s = stemsOrig[i] || canonicalizeSlp1Surface(toks[i]?.surface_slp1 || '');
      if (INTERROG_MARKERS.has(s)) {
        if (!posByQ.has(s)) posByQ.set(s, []);
        posByQ.get(s).push(i);
      }
    }
    for (const qPos of posByQ.values()) {
      if (qPos.length === 2 && (qPos[1] - qPos[0]) >= 2 && qPos[1] < effT - 1) {
        const [q1, q2] = qPos;
        let bestSplit = null;
        for (let sp = q1 + 1; sp <= q2; sp++) {
          if (sp < 2 || (effT - sp) < 2) continue;
          const tokHasV1Cand = (j) =>
            rawNodes[j]?.node_vibhakti === 1
            || (toks[j]?.candidates || []).some(c => c?.subanta?.pada_vibhakti === 1);
          let hasV1L = false, hasV1R = false;
          for (let j = 0; j < sp; j++) if (tokHasV1Cand(j)) hasV1L = true;
          for (let j = sp; j < effT; j++) if (tokHasV1Cand(j)) hasV1R = true;
          if (!hasV1L || !hasV1R) continue;
          const idxL = Array.from({ length: sp }, (_, i) => i);
          const idxR = Array.from({ length: effT - sp }, (_, i) => sp + i);
          if (hasTrailingVirtualCop) {
            idxL.push(T - 1);
            idxR.push(T - 1);
          }
          const { output: o1, score: sc1 } = await solveSingleClauseV7(sliceVakyaRecordByIndices(rec, idxL), resources, runNeuralFn, opts);
          const { output: o2, score: sc2 } = await solveSingleClauseV7(sliceVakyaRecordByIndices(rec, idxR), resources, runNeuralFn, opts);
          const totSc = sc1 + sc2;
          if (!bestSplit || totSc > bestSplit.totSc) {
            bestSplit = { totSc, idxL, idxR, o1, o2 };
          }
        }
        if (bestSplit) {
          return mergeClauseOutputsV7(rec, [
            { origIndices: bestSplit.idxL, out: bestSplit.o1 },
            { origIndices: bestSplit.idxR, out: bestSplit.o2 },
          ]);
        }
      }
    }
  }

  // Case C: 2 independent uncoordinated finite TINANTA verbs (e.g. `vidyA dadAti vinayaM vinayAt yAti pAtratAm`)
  const CORREL_ALL = new Set(CORREL_PAIRS.flat());
  const hasCorrelOrig = stemsOrig.some(s => CORREL_ALL.has(s) || s === 'yad' || s === 'tad');
  if (
    tinantasOrig.length === 2
    && !hasCoordOrig
    && !hasItiOrig
    && !hasCorrelOrig
    && !hasNonfinSubOrig
    && T >= 5
  ) {
    const [v0, v1] = tinantasOrig;
    if (v1 - v0 >= 2) {
      const candSplits = [];
      for (let sp = v0 + 1; sp <= v1; sp++) {
        if (sp < 2 || (T - sp) < 2) continue;
        const idxL = Array.from({ length: sp }, (_, i) => i);
        const idxR = Array.from({ length: T - sp }, (_, i) => sp + i);
        const { output: o1, score: sc1 } = await solveSingleClauseV7(sliceVakyaRecordByIndices(rec, idxL), resources, runNeuralFn, opts);
        const { output: o2, score: sc2 } = await solveSingleClauseV7(sliceVakyaRecordByIndices(rec, idxR), resources, runNeuralFn, opts);
        candSplits.push({ totSc: sc1 + sc2, sp, idxL, idxR, o1, o2 });
      }
      if (candSplits.length) {
        let usedH3Sp = false;
        let bestIdx = 0;
        if (candSplits.length >= 2 && lambdaH3 > 0) {
          const sortKeysFull = rawNodes.map(canonicalNodeSortKey);
          const canonOrder = Array.from({ length: T }, (_, i) => i).sort((a, b) => compareSortKeys(sortKeysFull[a], sortKeysFull[b]));
          const origToCanon = new Map();
          canonOrder.forEach((ti, ci) => origToCanon.set(ti, ci));
          const vCanon = [origToCanon.get(v0), origToCanon.get(v1)].sort((a, b) => a - b);
          const vSet = new Set(vCanon);
          const nodesFull = canonOrder.map((ti, ci) => ({ ...rawNodes[ti], is_kriya: vSet.has(ci) }));
          const ntFull = packNodeArrayToTensorsV7(nodesFull);

          let maxS = 1;
          const cLists = candSplits.map(({ sp, o1, o2 }) => {
            const merged = [];
            for (const e of (o1.edges || [])) if (!e.isSecondaryDag) merged.push([e.src, e.dst, e.label]);
            for (const e of (o2.edges || [])) if (!e.isSecondaryDag) merged.push([e.src + sp, e.dst + sp, e.label]);
            return vCanon.map(kc => {
              const slots = merged
                .filter(([sO, , lb]) => origToCanon.get(sO) === kc && EDGE_LABEL_TO_ID[lb] !== undefined)
                .map(([, dO, lb]) => [origToCanon.get(dO), EDGE_LABEL_TO_ID[lb]])
                .sort((x, y) => (x[1] !== y[1] ? x[1] - y[1] : x[0] - y[0]));
              if (slots.length > maxS) maxS = slots.length;
              return { kc, slots };
            });
          });

          const C = candSplits.length;
          const M = vCanon.length;
          const h3K = new BigInt64Array(C * M);
          const h3A = new BigInt64Array(C * M * maxS);
          const h3R = new BigInt64Array(C * M * maxS);
          const h3Sm = new Uint8Array(C * M * maxS);
          const h3Cm = new Uint8Array(C * M).fill(1);
          for (let ci = 0; ci < C; ci++) {
            for (let mi = 0; mi < M; mi++) {
              const { kc, slots } = cLists[ci][mi];
              h3K[ci * M + mi] = BigInt(kc);
              for (let si = 0; si < slots.length; si++) {
                const idx = (ci * M + mi) * maxS + si;
                h3A[idx] = BigInt(slots[si][0]);
                h3R[idx] = BigInt(slots[si][1]);
                h3Sm[idx] = 1;
              }
            }
          }
          const passH3 = await runNeuralFn({
            ...ntFull,
            P1: 1, h1_kriya_idx: new BigInt64Array(1), h1_arg_idx: new BigInt64Array(1), h1_role_id: new BigInt64Array(1),
            P2: 1, h2_head_idx: new BigInt64Array(1), h2_mod_idx: new BigInt64Array(1), h2_compat_flags: new Float32Array(8),
            C, M, S: maxS,
            h3_kriya_idx: h3K, h3_arg_idx: h3A, h3_role_id: h3R, h3_slot_mask: h3Sm, h3_clause_mask: h3Cm,
          });
          const h3Coh = passH3.h3_coherence_logits;
          let meanH3 = 0;
          for (let ci = 0; ci < C; ci++) meanH3 += Number(h3Coh[ci]);
          meanH3 /= C;
          usedH3Sp = true;
          let bestVal = -Infinity;
          for (let ci = 0; ci < C; ci++) {
            const v = candSplits[ci].totSc + lambdaH3 * (Number(h3Coh[ci]) - meanH3);
            if (v > bestVal) { bestVal = v; bestIdx = ci; }
          }
        } else {
          for (let ci = 1; ci < candSplits.length; ci++) {
            if (candSplits[ci].totSc > candSplits[bestIdx].totSc) bestIdx = ci;
          }
        }
        const win = candSplits[bestIdx];
        return mergeClauseOutputsV7(rec, [
          { origIndices: win.idxL, out: win.o1 },
          { origIndices: win.idxR, out: win.o2 },
        ], usedH3Sp);
      }
    }
  }

  // Case C2 (v7.6 Gap 6): 3 independent finite TINANTA clauses inside 1-vakya Mahavakya
  // (e.g. 3 Lot imperatives / 3 VidhiLin optatives). Clause-scoped Karaka assignment only; the
  // ext:samuccaya spine between the clause Kriyas is owned by the graph layer.
  if (
    tinantasOrig.length === 3
    && !hasItiOrig
    && !hasCorrelOrig
    && !hasNonfinSubOrig
    && T >= 6
  ) {
    const [v0, v1, v2] = tinantasOrig;
    if ((v1 - v0) >= 2 && (v2 - v1) >= 2) {
      let best3 = null;
      for (let sp1 = v0 + 1; sp1 <= v1; sp1++) {
        if (sp1 < 2) continue;
        const idx1 = Array.from({ length: sp1 }, (_, i) => i);
        const { output: o1, score: sc1 } = await solveSingleClauseV7(sliceVakyaRecordByIndices(rec, idx1), resources, runNeuralFn, opts);
        for (let sp2 = Math.max(sp1 + 2, v1 + 1); sp2 <= v2; sp2++) {
          if ((T - sp2) < 2) continue;
          const idx2 = Array.from({ length: sp2 - sp1 }, (_, i) => sp1 + i);
          const idx3 = Array.from({ length: T - sp2 }, (_, i) => sp2 + i);
          const { output: o2, score: sc2 } = await solveSingleClauseV7(sliceVakyaRecordByIndices(rec, idx2), resources, runNeuralFn, opts);
          const { output: o3, score: sc3 } = await solveSingleClauseV7(sliceVakyaRecordByIndices(rec, idx3), resources, runNeuralFn, opts);
          const tot3 = sc1 + sc2 + sc3;
          if (!best3 || tot3 > best3.tot3) best3 = { tot3, idx1, idx2, idx3, o1, o2, o3 };
        }
      }
      if (best3) {
        return mergeClauseOutputsV7(rec, [
          { origIndices: best3.idx1, out: best3.o1 },
          { origIndices: best3.idx2, out: best3.o2 },
          { origIndices: best3.idx3, out: best3.o3 },
        ]);
      }
    }
  }
  return null;
}

/**
 * Pure Order-Invariant Paninian Stage 1/2/4 Factorizer & Exact Global Akanksha Solver!
 * Accepts `runNeuralFn(tensorsDict)` so it runs identically in browser WASM AND Node/Python verification!
 */
export async function solvePaninianV7(rec, resources, runNeuralFn, opts = {}) {
  const toks = rec.tokens || [];
  if (!toks.length) return { edges: [], selected_candidates: [], adhyahara: [], yogyata_explanations: [], v7_meta: {} };
  // v7.6: Optional dynamic Kosha fixed-gender table (2.2.24 Bahuvrihi Uttarapada lookup); absent -> static fallback
  registerKoshaFixedLinga(resources?.koshaFixedLinga || null);
  const mcOut = await tryMulticlauseScopedParseV7(rec, resources, runNeuralFn, opts);
  if (mcOut) return mcOut;
  const { output } = await solveSingleClauseV7(rec, resources, runNeuralFn, opts);
  return output;
}

async function solveSingleClauseV7(rec, resources, runNeuralFn, opts = {}) {
  const { dVocab, pVocab, ontMap, dhatuMeta } = resources;
  const mode = opts.mode || 'full';
  const lambdaH3 = opts.lambdaH3 ?? 0.85;
  const toks = rec.tokens || [];
  const T = toks.length;
  if (T === 0) {
    return {
      output: { edges: [], selected_candidates: [], adhyahara: [], yogyata_explanations: [], v7_meta: {} },
      score: 0.0,
    };
  }

  const { selIdx, selNodes: rawNodes } = selectBestMorphCandidatesV7(rec, dVocab, pVocab, ontMap, dhatuMeta);

  // v7.4/v7.5 Unified Shadow Syncretism Detector:
  //   1. V5 <-> V6 syncretism (guroH, kaveH, rAjYaH, nadyAH, muneH, pituH, mAtuH, devyAH, asataH)
  //   2. WS-5C: V4 <-> V5 plural -ByaH / -eByaH syncretism (vfkzeByaH, SizyeByaH, grAmeByaH)
  //   3. WS-3C: V4 <-> V6 enclitic pronoun syncretism (te, me, naH, vaH)
  //   4. v7.6 Gap 1: M.2.1 <-> N.2.1 multi-gender shadow on Trilinga / Sarvanama `-am` modifiers (ekam, sarvam,
  //      kevalam, param, priyam) whenever the clause has BOTH a non-neuter V2.SG head (mAm, tam, naram) AND a
  //      neuter V2.SG head (SaraRam, mitram)!
  const altV56Orig = new Map(); // origIdx -> { candIdx, node }
  const v2sgHeadToks = (lg) => rawNodes
    .map((sn, ti) => (sn && !sn.is_tinanta && sn.node_pada_kind !== 4 && sn.node_vibhakti === 2 && sn.node_vacana === 1 && sn.node_linga_used === lg) ? ti : -1)
    .filter(ti => ti >= 0);
  const v2sgMHeads = v2sgHeadToks(1);
  const v2sgNHeads = v2sgHeadToks(3);
  for (let ti = 0; ti < T; ti++) {
    const selN = rawNodes[ti];
    if (!selN || selN.is_tinanta || selN.node_pada_kind === 4) continue;
    const svb = selN.node_vibhakti;
    const surfT = canonicalizeSlp1Surface(toks[ti]?.surface_slp1 || '');
    const cands = toks[ti].candidates || [];
    if (cands.length < 2) continue;

    // Rule 4 (v7.6 Gap 1): Multi-gender M.2.1 <-> N.2.1 shadow for Trilinga/Sarvanama V2.SG modifiers
    const surfM = surfT.endsWith('M') ? surfT.slice(0, -1) + 'm' : surfT;
    if (
      svb === 2 && selN.node_vacana === 1 && (selN.node_linga_used === 1 || selN.node_linga_used === 3)
      && surfM.endsWith('am')
      && (
        selN.node_linga_base === LINGA_BASE_TO_ID.TRI
        || TRILINGA_ADJ_STEMS.has(selN.stem_slp1)
        || selN.node_ont_mh[ONTOLOGY_TO_ID.O10_QUALITY_GUNA] > 0.5
        || selN.node_ont_mh[ONTOLOGY_TO_ID.O14_NUMBER_MEASURE] > 0.5
      )
      && v2sgMHeads.some(h => h !== ti)
      && v2sgNHeads.some(h => h !== ti)
    ) {
      const targetLg = selN.node_linga_used === 1 ? 3 : 1;
      for (let ci = 0; ci < cands.length; ci++) {
        if (ci === selIdx[ti] || cands[ci]?.pada_kind === 'TINANTA') continue;
        const fn = featurizeV7Node(toks[ti], cands[ci], dVocab, pVocab, ontMap, dhatuMeta);
        if (fn.node_vibhakti === 2 && fn.node_vacana === 1 && fn.node_linga_used === targetLg && fn.stem_slp1 === selN.stem_slp1) {
          altV56Orig.set(ti, { candIdx: ci, node: fn });
          break;
        }
      }
      if (altV56Orig.has(ti)) continue;
    }

    let targetVbs = [];
    if (svb === 5 || svb === 6) {
      targetVbs = svb === 5 ? [6] : [5];
      if (svb === 5 && surfT.endsWith('ByaH')) targetVbs = [4, 6];
      else if (svb === 6 && ['asmad', 'yuzmad'].includes(selN.stem_slp1) && ['te', 'me', 'naH', 'vaH'].includes(surfT)) targetVbs = [4];
    } else if (svb === 4 && ['asmad', 'yuzmad'].includes(selN.stem_slp1) && ['te', 'me', 'naH', 'vaH'].includes(surfT)) {
      targetVbs = [6];
    } else if (svb === 2 && ['asmad', 'yuzmad'].includes(selN.stem_slp1) && ['naH', 'vaH'].includes(surfT)) {
      targetVbs = [4, 6];
    }
    if (!targetVbs.length) continue;
    let bestAlt = null;
    for (const targetVib of targetVbs) {
      for (let ci = 0; ci < cands.length; ci++) {
        if (ci === selIdx[ti] || cands[ci]?.pada_kind === 'TINANTA') continue;
        const fn = featurizeV7Node(toks[ti], cands[ci], dVocab, pVocab, ontMap, dhatuMeta);
        if (fn.node_vibhakti === targetVib && fn.stem_slp1 === selN.stem_slp1 && fn.node_vacana === selN.node_vacana) {
          if (fn.node_linga_used === selN.node_linga_used) {
            bestAlt = { candIdx: ci, node: fn };
            break;
          }
          if (!bestAlt) bestAlt = { candIdx: ci, node: fn };
        }
      }
      if (bestAlt) break;
    }
    if (bestAlt) altV56Orig.set(ti, bestAlt);
  }

  // STAGE 1: Position-Free Canonical Node Ordering (MATHEMATICALLY 0.00% Permutation Drop!)
  const sortKeys = rawNodes.map(canonicalNodeSortKey);
  const canonOrder = Array.from({ length: T }, (_, i) => i).sort((a, b) => compareSortKeys(sortKeys[a], sortKeys[b]));
  const nodes = canonOrder.map(ti => rawNodes[ti]);
  const canonToOrig = canonOrder.slice();
  const shadowNodes = []; // appended to neural batch at indices T..T+K-1 (purely per-node E_lex, zero effect on other nodes!)
  const canonShadowIdx = new Map(); // canonIdx -> { idx, candIdx, node }
  for (let ci = 0; ci < T; ci++) {
    const altInfo = altV56Orig.get(canonToOrig[ci]);
    if (altInfo) {
      const shNode = { ...altInfo.node, is_kriya: false };
      canonShadowIdx.set(ci, { idx: T + shadowNodes.length, candIdx: altInfo.candIdx, node: shNode });
      shadowNodes.push(shNode);
    }
  }

  // Classify Kriyas in canonical index space
  const tinantas = [], ktvas = [], tumuns = [], satiParts = [], finiteKrts = [], nonV7Shatri = [];
  for (let i = 0; i < T; i++) {
    const n = nodes[i];
    if (n.is_tinanta) tinantas.push(i);
    else if (n.krt_class_str === 'KTVA_LYAP') ktvas.push(i);
    else if (n.krt_class_str === 'TUMUN') tumuns.push(i);
    else if (['KTA', 'SHATRI', 'SHANAC'].includes(n.krt_class_str) && n.node_vibhakti === 7) satiParts.push(i);
    else if (['KTAVATU', 'KTA', 'KRITYA_TAVYAT_ANIYAR_YAT'].includes(n.krt_class_str) && n.node_vibhakti === 1) finiteKrts.push(i);
    else if (['SHATRI', 'SHANAC'].includes(n.krt_class_str) && n.node_vibhakti !== 7) nonV7Shatri.push(i);
  }

  let mainKriyas = [];
  if (tinantas.length) mainKriyas = tinantas.slice();
  else if (finiteKrts.length) {
    const ktav = finiteKrts.filter(i => ['KTAVATU', 'KRITYA_TAVYAT_ANIYAR_YAT'].includes(nodes[i].krt_class_str));
    mainKriyas = ktav.length ? [ktav[0]] : [finiteKrts[0]];
  } else if (ktvas.length || tumuns.length || satiParts.length) {
    mainKriyas = [ktvas[0] ?? tumuns[0] ?? satiParts[0]];
  }

  // Dual-Role SHATRI/SHANAC (paWan, piban) ARE live Kriyas that govern their own KARMA,
  // while STILL staying in `assignable` so Head 2 attaches them to their noun head (bAlakaH -> paWan)!
  const activeShatriKriyas = nonV7Shatri.filter(i => nodes[i].karmakatva_str !== 'AKARMAKA');
  const liveKriyaSet = new Set([...mainKriyas, ...ktvas, ...tumuns, ...satiParts, ...activeShatriKriyas]);
  if (!tinantas.length) for (const i of finiteKrts) liveKriyaSet.add(i);
  const liveKriyas = Array.from(liveKriyaSet).sort((a, b) => a - b);

  const satiSet = new Set(satiParts);
  const mainSet = new Set(mainKriyas);
  const nonV7ShatriSet = new Set(nonV7Shatri);

  for (let i = 0; i < T; i++) nodes[i].is_kriya = liveKriyaSet.has(i);

  // DETERMINISTIC VYAKARANA EDGES (Zero Neural Params)
  const fixedEdges = []; // { src, dst, label, prob }
  const fixedDsts = new Set(mainKriyas);
  // Prefer quotative/cognition outer verb when `iti` is present (100% order-invariant for embedded iti clauses!),
  // else primary main Kriya!
  const hasItiTok = nodes.some(n => n.stem_slp1 === 'iti');
  const QUOTATIVE_DHATUS = new Set([
    'DHATU:09.0043', 'DHATU:01.1164', 'DHATU:02.0039', 'DHATU:02.0058', 'DHATU:10.0397',
    'DHATU:05.0024', 'DHATU:04.0073', 'DHATU:10.0002', 'DHATU:01.1143', 'DHATU:06.0149', 'DHATU:01.1082',
  ]);
  const primaryMain = (hasItiTok ? mainKriyas.find(k => QUOTATIVE_DHATUS.has(nodes[k].dhatu_str)) : undefined)
    ?? mainKriyas.find(k => toks[canonToOrig[k]]?.is_primary_kriya)
    ?? mainKriyas.find(k => !toks[canonToOrig[k]]?.is_iti_clause)
    ?? (mainKriyas.length ? mainKriyas[0] : null);

  if (primaryMain !== null) {
    for (const k of ktvas) if (k !== primaryMain) { fixedEdges.push({ src: primaryMain, dst: k, label: 'KRIYA_SUBORDINATION_PURVAKALA', prob: 1.0 }); fixedDsts.add(k); }
    for (const k of tumuns) if (k !== primaryMain) { fixedEdges.push({ src: primaryMain, dst: k, label: 'KRIYA_SUBORDINATION_HETU_TUMUN', prob: 1.0 }); fixedDsts.add(k); }
    for (const k of satiParts) if (k !== primaryMain) { fixedEdges.push({ src: primaryMain, dst: k, label: 'SATI_SAPTAMI_FRAME', prob: 1.0 }); fixedDsts.add(k); }
  }

  const upapadaGovs = [];
  for (let i = 0; i < T; i++) {
    if (fixedDsts.has(i)) continue;
    // v7.3 patch 0a40d35: Vocative V8 check before Avyaya-only particle guard (so inflected nouns like mAtA -> mA are NEVER hijacked by NEG_PARTICLES!)
    if (nodes[i].node_vibhakti === 8 && primaryMain !== null) {
      fixedEdges.push({ src: primaryMain, dst: i, label: 'SAMBODHANA', prob: 1.0 });
      fixedDsts.add(i);
      continue;
    }
    if (nodes[i].node_pada_kind !== 4 && nodes[i].node_vibhakti > 0) continue;
    const st = nodes[i].stem_slp1;
    if (NEG_PARTICLES.has(st) && primaryMain !== null) { fixedEdges.push({ src: primaryMain, dst: i, label: 'NEGATION_PRASAJYA', prob: 1.0 }); fixedDsts.add(i); }
    else if (FOCUS_PARTICLES.has(st) && primaryMain !== null) { fixedEdges.push({ src: primaryMain, dst: i, label: 'PARTICLE_FOCUS', prob: 1.0 }); fixedDsts.add(i); }
    else if (COORD_PARTICLES.has(st) && primaryMain !== null) { fixedEdges.push({ src: primaryMain, dst: i, label: 'COORDINATION_CA_VA', prob: 1.0 }); fixedDsts.add(i); }
    else if (st === 'iti' && primaryMain !== null) { fixedEdges.push({ src: primaryMain, dst: i, label: 'QUOTATION_ITI', prob: 1.0 }); fixedDsts.add(i); }
    else if (UPAPADA_GOV_SPECS[st]) {
      upapadaGovs.push(i);
      if (primaryMain !== null) fixedEdges.push({ src: primaryMain, dst: i, label: 'PARTICLE_FOCUS', prob: 1.0 });
      fixedDsts.add(i);
    }
  }

  // Upapada governed arguments -> native /vakya/ schema: uIdx --[UPAPADA_VIBHAKTI]--> gIdx (e.g. saha -> rAmeRa, vinA -> jalena)!
  for (const uIdx of upapadaGovs) {
    const spec = UPAPADA_GOV_SPECS[nodes[uIdx].stem_slp1];
    const candsU = [];
    for (let i = 0; i < T; i++) {
      if (!fixedDsts.has(i) && spec.vibs.has(nodes[i].node_vibhakti)) candsU.push(i);
    }
    if (candsU.length === 1) {
      fixedEdges.push({ src: uIdx, dst: candsU[0], label: 'UPAPADA_VIBHAKTI', prob: 1.0 });
      fixedDsts.add(candsU[0]);
    }
  }

  const assignable = [];
  for (let i = 0; i < T; i++) if (!fixedDsts.has(i)) assignable.push(i);

  // ENUMERATE ONLY PANINIAN-LEGAL HEAD 1 TRIPLES & HEAD 2 PAIRS
  const h1K = [], h1A = [], h1R = [], h1Meta = [];
  const hasCoordFixed = fixedEdges.some(fe => fe.label === 'COORDINATION_CA_VA');
  const hasNegFixed = fixedEdges.some(fe => fe.label === 'NEGATION_PRASAJYA');
  const VIDHEYA_KARMA_ROOTS = new Set(['vraj', 'gam', 'yA', 'i', 'Ap', 'prAp', 'kf', 'man', 'jYA', 'vf', 'brU', 'vac', 'gaR', 'nI']);
  const nV2Noms = nodes.filter(n => n.node_vibhakti === 2 && n.node_pada_kind !== 4).length;
  const hasAnyV6 = nodes.some(n => n.node_vibhakti === 6)
    || Array.from(canonShadowIdx.values()).some(sh => sh.node.node_vibhakti === 6);
  const ANTONYM_PAIRS = new Set([
    'anfta|satya', 'duHKa|suKa', 'pApa|puRya', 'jaya|parAjaya', 'Satru|mitra', 'Darma|aDarma', 'avidyA|vidyA',
  ]);
  const isAntonymPair = (s1, s2) => {
    if (!s1 || !s2 || s1 === s2) return false;
    if (s1 === 'a' + s2 || s2 === 'a' + s1 || s1 === 'an' + s2 || s2 === 'an' + s1) return true;
    const key = [s1, s2].sort().join('|');
    return ANTONYM_PAIRS.has(key);
  };

  const enumH1ForNode = (realAi, extAi, an, isShadow) => {
    const vb = an.node_vibhakti;
    const isAvy = (an.node_pada_kind === 4 || vb === 0);
    const ont = an.node_ont_mh;
    const isNeutOrAvy = isAvy || (
      an.node_linga_used === 3 && an.node_krt_class_id === 0 && (
        an.node_linga_base === LINGA_BASE_TO_ID.TRI
        || ont[ONTOLOGY_TO_ID.O10_QUALITY_GUNA] > 0.5
        || TRILINGA_ADJ_STEMS.has(an.stem_slp1)
      )
    );

    // Sarvanama determiner (idaM kAryam, taM granTam) agreeing with another same-case nominal is a Visheshana,
    // never a predicative VIDHEYA_KARMA complement.
    const isSarvanamaDet = ['kim', 'tad', 'etad', 'idam', 'yad', 'adas'].includes(an.stem_slp1)
      && nodes.some((on, oi) => oi !== realAi && !on.is_tinanta && on.node_pada_kind !== 4 && on.node_vibhakti === vb
        && on.node_vacana === an.node_vacana && on.node_linga_used === an.node_linga_used);
    for (const kI of liveKriyas) {
      if (kI === realAi) continue;
      const kn = nodes[kI];
      const karm = kn.karmakatva_str;
      const abhi = kn.abhihita_str;
      const kcls = kn.krt_class_str;
      const kroot = kn.root_slp1 || '';
      const hasNic = kn.sanadi.includes('nic');

      let legalRoles = [];
      if (vb === 1) {
        // Panini 1.4.101-108 (HARD INV-01): Purusha & Vacana agreement on Abhihita V1 KARTA/KARMA of finite Tinanta
        const tinPurOk = !kn.is_tinanta || (
          kn.purusha === 3 ? (an.stem_slp1 === 'asmad' || (hasCoordFixed && nodes.some(x => x.stem_slp1 === 'asmad' && x.node_vibhakti === 1)))
          : kn.purusha === 2 ? (an.stem_slp1 === 'yuzmad' || (hasCoordFixed && nodes.some(x => x.stem_slp1 === 'yuzmad' && x.node_vibhakti === 1)))
          : (an.stem_slp1 !== 'asmad' && an.stem_slp1 !== 'yuzmad')
        );
        const tinVacOk = !kn.is_tinanta || hasCoordFixed || kn.node_vacana <= 0 || an.node_vacana <= 0 || kn.node_vacana === an.node_vacana;
        if ((kcls === 'KTVA_LYAP' || kcls === 'TUMUN' || nonV7ShatriSet.has(kI)) && mainKriyas.length) legalRoles = [];
        else if (satiSet.has(kI)) legalRoles = [];
        else if (abhi === 'BHAVA' || (abhi === 'KARMA' && karm === 'AKARMAKA')) {
          legalRoles = isNeutOrAvy ? ['KRIYA_VISHESHANA'] : [];
        } else if (abhi === 'KARMA') {
          legalRoles = (tinPurOk && tinVacOk) ? (karm === 'DVIKARMAKA' ? ['GAUNA_KARMA', 'PRADHANA_KARMA', 'KARMA'] : ['KARMA']) : [];
          if (PASSIVE_PRED_DHATUS.has(kn.dhatu_str) || ['dfS', 'man', 'jYA', 'khyA', 'BU', 'as'].includes(kroot)) {
            legalRoles.push('VIDHEYA_VISHESHANA');
          }
        } else {
          // v7.5 WS-3A: Remove active 'dfS' from copula list (paSyati NEVER takes V1 VIDHEYA_VISHESHANA sundaraH!)
          const isCopV = kn.dhatu_str === 'DHATU:02.0060' || kn.dhatu_str === 'DHATU:01.0001'
            || ['as', 'BU', 'vft', 'sTA', 'BAs', 'rAj'].includes(kroot);
          if (tinPurOk && tinVacOk) {
            legalRoles = hasNic ? ['PRAYOJAKA_KARTA', 'KARTA'] : ['KARTA'];
            if (isCopV) legalRoles.push('VIDHEYA_VISHESHANA');
          } else {
            // Non-agreeing V1 (e.g. asaktaH M.1.1 with Lot 2SG samAcara, or paRqitaH with asmi) -> allow VIDHEYA_VISHESHANA on 2nd/1st-person or copula when vacana agrees!
            if ((isCopV || kn.purusha === 2 || kn.purusha === 3) && tinVacOk) {
              legalRoles = ['VIDHEYA_VISHESHANA'];
            } else if (isNeutOrAvy) {
              legalRoles = ['KRIYA_VISHESHANA'];
            }
          }
        }
      } else if (vb === 2) {
        if (satiSet.has(kI) && karm === 'AKARMAKA') legalRoles = [];
        else if (abhi === 'BHAVA' || karm === 'AKARMAKA') {
          if (isNeutOrAvy) {
            legalRoles = abhi === 'BHAVA' ? ['KRIYA_VISHESHANA'] : ['KRIYA_VISHESHANA', 'ATYANTASAMYOGA_KALA_ADHVA'];
          } else if (abhi !== 'BHAVA' && (ont[ONTOLOGY_TO_ID.O7_TIME_KALA] > 0.5 || ont[ONTOLOGY_TO_ID.O8_PATH_ADHVA] > 0.5)) {
            legalRoles = ['ATYANTASAMYOGA_KALA_ADHVA'];
          }
        } else if (abhi === 'KARMA' && karm !== 'DVIKARMAKA') {
          if (isNeutOrAvy) legalRoles = ['KRIYA_VISHESHANA', 'ATYANTASAMYOGA_KALA_ADHVA'];
        } else if (karm === 'DVIKARMAKA') {
          legalRoles = hasNic ? ['PRAYOJYA_KARTA', 'KARMA'] : ['KARMA', 'PRADHANA_KARMA', 'GAUNA_KARMA'];
          if (abhi === 'KARTA' && nV2Noms >= 2 && !satiSet.has(kI) && VIDHEYA_KARMA_ROOTS.has(kroot) && !isSarvanamaDet) legalRoles.push('VIDHEYA_KARMA');
          if (isNeutOrAvy) legalRoles.push('KRIYA_VISHESHANA');
        } else {
          legalRoles = ['KARMA'];
          if (abhi === 'KARTA' && nV2Noms >= 2 && !satiSet.has(kI) && VIDHEYA_KARMA_ROOTS.has(kroot) && !isSarvanamaDet) legalRoles.push('VIDHEYA_KARMA');
          if (isNeutOrAvy) legalRoles.push('KRIYA_VISHESHANA');
          if (ont[ONTOLOGY_TO_ID.O7_TIME_KALA] > 0.5 || ont[ONTOLOGY_TO_ID.O8_PATH_ADHVA] > 0.5) legalRoles.push('ATYANTASAMYOGA_KALA_ADHVA');
        }
      } else if (vb === 3) {
        legalRoles = (abhi === 'KARMA' || abhi === 'BHAVA')
          ? ['KARTA', 'KARANA', 'HETU', 'APAVARGA', 'ANGAVIKARA', 'ITTHAMBHUTA_LAKSHANA']
          : ['KARANA', 'HETU', 'APAVARGA', 'ANGAVIKARA', 'ITTHAMBHUTA_LAKSHANA'];
      } else if (vb === 4) {
        // v7.5 WS-1C (Panini 2.1.36): -arTAya purpose compounds -> strictly TADARTHYA_PRAYOJANA
        legalRoles = isArthayaPurposeCompound(an) ? ['TADARTHYA_PRAYOJANA'] : ['SAMPRADANA', 'TADARTHYA_PRAYOJANA'];
      } else if (vb === 5) {
        legalRoles = ['APADANA', 'HETU', 'NIRDHARANA'];
      } else if (vb === 7) {
        if (satiSet.has(kI)) {
          const l1 = an.node_linga_used, l2 = kn.node_linga_used;
          const v7LingaMatch = (l1 === l2) || ((l1 === 1 || l1 === 3) && (l2 === 1 || l2 === 3));
          if (an.node_vacana === kn.node_vacana && v7LingaMatch) {
            legalRoles = abhi === 'KARMA' ? ['KARMA'] : ['KARTA'];
          } else {
            legalRoles = ['ADHIKARANA_AUPASHLESHIKA'];
          }
        } else {
          legalRoles = ['ADHIKARANA_AUPASHLESHIKA', 'ADHIKARANA_VAISHAYIKA', 'ADHIKARANA_ABHIVYAPAKA', 'NIMITTA', 'NIRDHARANA'];
        }
      } else if (vb === 0 && isAvy) {
        if (TIME_LOC_AVYAYAS.has(an.stem_slp1)) {
          legalRoles = (mainKriyas.length && satiSet.has(kI)) ? [] : ['ADHIKARANA_AUPASHLESHIKA', 'KRIYA_VISHESHANA'];
        } else {
          legalRoles = ['KRIYA_VISHESHANA'];
        }
      }

      if (!isShadow && nonV7ShatriSet.has(realAi) && mainSet.has(kI)) legalRoles.push('KRIYA_SUBORDINATION_SAMAKALA');

      const legalRids = legalRoles.map(r => EDGE_LABEL_TO_ID[r]).filter(id => id !== undefined);
      for (const rStr of legalRoles) {
        const rid = EDGE_LABEL_TO_ID[rStr];
        if (rid === undefined) continue;
        h1K.push(kI); h1A.push(extAi); h1R.push(rid);
        h1Meta.push({ kI, aI: realAi, rStr, legalRids, isShadow, extAi });
      }
    }
  };

  for (const aI of assignable) {
    enumH1ForNode(aI, aI, nodes[aI], false);
    const sh = canonShadowIdx.get(aI);
    if (sh && (sh.node.node_vibhakti === 4 || sh.node.node_vibhakti === 5
        || (sh.node.node_vibhakti === 2 && sh.node.node_linga_used !== nodes[aI].node_linga_used))) {
      enumH1ForNode(aI, sh.idx, sh.node, true);
    }
  }

  // Head 2 Legal Pairs (HeadNoun H, ModNoun M)
  const isSuperlativeNode = (n) => isSuperlativeAdjNode(n);
  const hasCorrelPair = nodes.some(n => CORREL_AVYS.has(n.stem_slp1));

  const h2H = [], h2M = [], h2Fl = [], h2Meta = [];
  const nominalHeads = [];
  for (let i = 0; i < T; i++) {
    const n = nodes[i];
    if (!n.is_tinanta && n.krt_class_str !== 'KTVA_LYAP' && n.krt_class_str !== 'TUMUN' && n.node_pada_kind !== 4) {
      nominalHeads.push(i);
    }
  }

  const enumH2ForMod = (realMi, extMi, mn, isShadow) => {
    const mvb = mn.node_vibhakti;
    if (mvb === 0 || satiSet.has(realMi)) return;
    // v7.5 WS-1C: -arTAya purpose compounds attach strictly to Kriya (TADARTHYA_PRAYOJANA), never H2 nominal!
    if (mvb === 4 && isArthayaPurposeCompound(mn)) return;
    for (const hI of nominalHeads) {
      if (hI === realMi) continue;
      if (satiSet.has(hI) && mvb === 7) continue;
      const hn = nodes[hI];
      const hnIsLyutLike = hn.krt_class_str === 'LYUT_GHAN_KTIN'
        || (hn.node_ont_mh[ONTOLOGY_TO_ID.O11_ACTION_BHAVA] > 0.5 && (hn.stem_slp1.endsWith('ana') || hn.stem_slp1.endsWith('aRa')));
      if (mvb === 6) {
        const legalMrels = (hn.node_vritti_flags[1] > 0.5 || hnIsLyutLike || ['TRIN_NVUL', 'LYUT_GHAN_KTIN', 'KRITYA_TAVYAT_ANIYAR_YAT'].includes(hn.krt_class_str))
          ? [MOD_REL_TO_ID.KARMA_2_3_65, MOD_REL_TO_ID.KARTA_2_3_65, MOD_REL_TO_ID.SHESHA_SHASHTHI_SVASVAMI, MOD_REL_TO_ID.SHESHA_SHASHTHI_AVAYAVA, MOD_REL_TO_ID.SHESHA_SHASHTHI_JANYAJANAKA, MOD_REL_TO_ID.SHESHA_SHASHTHI_VIKARA, MOD_REL_TO_ID.SHESHA_SHASHTHI_OTHER]
          : [MOD_REL_TO_ID.SHESHA_SHASHTHI_SVASVAMI, MOD_REL_TO_ID.SHESHA_SHASHTHI_AVAYAVA, MOD_REL_TO_ID.SHESHA_SHASHTHI_JANYAJANAKA, MOD_REL_TO_ID.SHESHA_SHASHTHI_VIKARA, MOD_REL_TO_ID.SHESHA_SHASHTHI_OTHER];
        let agreeV6Vish = null;
        if (hn.node_vibhakti === 6 && hn.node_vacana === mn.node_vacana && hn.node_linga_used === mn.node_linga_used
            && !(nonV7ShatriSet.has(hI) && !nonV7ShatriSet.has(realMi))) {
          agreeV6Vish = [
            MOD_REL_TO_ID.VISHESHANA_ATTRIBUTIVE,
            MOD_REL_TO_ID.APPOSITION,
            MOD_REL_TO_ID.SAMANADHIKARANA_SHARED_ENTITY,
          ];
        }
        h2H.push(hI); h2M.push(extMi); h2Fl.push(computeH2CompatFlags(hn, mn));
        h2Meta.push({ hI, mI: realMi, legalMrels, isShadow, extMi, agreeV6Vish });
      } else if (mvb === 3 && hasAnyV6 && hnIsLyutLike) {
        // v7.5 WS-5C (Panini 2.3.66 ubhayaprAptau karmaRi): LYUT action noun governs V3 KARTA alongside V6 KARMA!
        const legalMrels = [MOD_REL_TO_ID.KARTA_2_3_65];
        h2H.push(hI); h2M.push(extMi); h2Fl.push(computeH2CompatFlags(hn, mn));
        h2Meta.push({ hI, mI: realMi, legalMrels, isShadow, extMi, agreeV6Vish: null });
      } else if (mvb === 7 && mn.node_vacana === 3 && isSuperlativeNode(hn)) {
        const legalMrels = [MOD_REL_TO_ID.SHESHA_SHASHTHI_OTHER];
        h2H.push(hI); h2M.push(extMi); h2Fl.push(computeH2CompatFlags(hn, mn));
        h2Meta.push({ hI, mI: realMi, legalMrels, isShadow, extMi, agreeV6Vish: null, isNirdharana2341: true });
      } else if (hn.node_vibhakti === mvb && hn.node_vacana === mn.node_vacana && hn.node_linga_used === mn.node_linga_used) {
        if (nonV7ShatriSet.has(hI) && !nonV7ShatriSet.has(realMi)) continue;
        if (hasNegFixed && mvb === 1 && isAntonymPair(hn.stem_slp1, mn.stem_slp1)) continue;
        if (hasCorrelPair && mvb === 1 && !TRILINGA_ADJ_STEMS.has(mn.stem_slp1) && mn.node_ont_mh[ONTOLOGY_TO_ID.O10_QUALITY_GUNA] < 0.5 && mn.node_krt_class_id === 0) continue;
        const legalMrels = [
          MOD_REL_TO_ID.VISHESHANA_ATTRIBUTIVE,
          MOD_REL_TO_ID.VIDHEYA_VISHESHANA,
          MOD_REL_TO_ID.APPOSITION,
          MOD_REL_TO_ID.SAMANADHIKARANA_SHARED_ENTITY,
        ];
        h2H.push(hI); h2M.push(extMi); h2Fl.push(computeH2CompatFlags(hn, mn));
        h2Meta.push({ hI, mI: realMi, legalMrels, isShadow, extMi, agreeV6Vish: null });
      }
    }
  };

  for (const mI of assignable) {
    enumH2ForMod(mI, mI, nodes[mI], false);
    const sh = canonShadowIdx.get(mI);
    if (sh && (sh.node.node_vibhakti === 6
        || (sh.node.node_vibhakti === 2 && sh.node.node_linga_used !== nodes[mI].node_linga_used))) {
      enumH2ForMod(mI, sh.idx, sh.node, true);
    }
  }

  // Pack 17 Node Tensors (T real nodes + shadow V5/V6 nodes for syncretism joint scoring!)
  const allPackNodes = shadowNodes.length ? nodes.concat(shadowNodes) : nodes;
  const nt = packNodeArrayToTensorsV7(allPackNodes);

  // PASS 1: Head 1 + Head 2 Neural Scoring
  const P1 = Math.max(1, h1K.length);
  const P2 = Math.max(1, h2H.length);
  const h2FlFlat = new Float32Array(P2 * 8);
  for (let i = 0; i < h2Fl.length; i++) h2FlFlat.set(h2Fl[i], i * 8);

  const pass1 = await runNeuralFn({
    ...nt,
    P1,
    h1_kriya_idx: BigInt64Array.from(h1K.length ? h1K : [0], x => BigInt(x)),
    h1_arg_idx: BigInt64Array.from(h1A.length ? h1A : [0], x => BigInt(x)),
    h1_role_id: BigInt64Array.from(h1R.length ? h1R : [0], x => BigInt(x)),
    P2,
    h2_head_idx: BigInt64Array.from(h2H.length ? h2H : [0], x => BigInt(x)),
    h2_mod_idx: BigInt64Array.from(h2M.length ? h2M : [0], x => BigInt(x)),
    h2_compat_flags: h2FlFlat,
    C: 1, M: 1, S: 1,
    h3_kriya_idx: new BigInt64Array(1),
    h3_arg_idx: new BigInt64Array(1),
    h3_role_id: new BigInt64Array(1),
    h3_slot_mask: new Uint8Array(1),
    h3_clause_mask: new Uint8Array(1),
  });

  const h1Yog = pass1.h1_yogyata_logit;
  const h1RoleL = pass1.h1_role_logits;
  const h2Att = pass1.h2_attach_logit;
  const h2RelL = pass1.h2_mod_rel_logits;

  const optionsPerTok = new Map();
  // Paninian 2-Clause Correlative Scope (yad/yadi/yadA/yatra ... tad/tarhi/tadA/tatra with >=2 finite Tinantas)
  // Aligns symmetric V1 subjects with their respective protasis/apodosis clause without affecting single-clause free word order!
  const Y_CORREL = new Set(['yad', 'yadi', 'yadA', 'yatra', 'yaTA', 'yAvat']);
  const T_CORREL = new Set(['tad', 'tarhi', 'tadA', 'tatra', 'taTA', 'tAvat']);
  let correlSplitOrig = -1;
  if (tinantas.length >= 2) {
    const yOrigs = [], tOrigs = [];
    for (let i = 0; i < T; i++) {
      if (Y_CORREL.has(nodes[i].stem_slp1)) yOrigs.push(canonToOrig[i]);
      if (T_CORREL.has(nodes[i].stem_slp1)) tOrigs.push(canonToOrig[i]);
    }
    if (yOrigs.length && tOrigs.length) {
      const minY = Math.min(...yOrigs), minT = Math.min(...tOrigs);
      if (minT > minY) {
        const hasTinBefore = tinantas.some(k => canonToOrig[k] < minT);
        const hasTinAfter = tinantas.some(k => canonToOrig[k] >= minT);
        if (hasTinBefore && hasTinAfter) correlSplitOrig = minT;
      }
    }
  }

  // Detect Upama (simile) token immediately preceding `iva` (e.g. saH siMhaH iva garjati -> siMhaH is Upamana, NOT primary Karta!)
  const upamanaSet = new Set();
  for (let ci = 0; ci < T; ci++) {
    if (nodes[ci].stem_slp1 === 'iva') {
      const origIva = canonToOrig[ci];
      if (origIva > 0) {
        const prevCanon = canonToOrig.indexOf(origIva - 1);
        if (prevCanon >= 0 && nodes[prevCanon].node_vibhakti === 1) {
          const hasOtherV1 = nodes.some((nd, idx) => idx !== prevCanon && !nd.is_tinanta && nd.node_vibhakti === 1);
          if (hasOtherV1) upamanaSet.add(prevCanon);
        }
      }
    }
  }

  for (let i = 0; i < h1Meta.length; i++) {
    const { kI, aI, rStr, legalRids, isShadow, extAi } = h1Meta[i];
    const rid = EDGE_LABEL_TO_ID[rStr];
    const yogS = Number(h1Yog[i]);
    const lsm = legalRids.length > 1 ? logSoftmaxMasked(h1RoleL, i * 44, legalRids) : new Map([[rid, 0.0]]);
    let sc = yogS + 0.55 * (lsm.get(rid) ?? 0);
    if (upamanaSet.has(aI) && (rStr === 'KARTA' || rStr === 'PRAYOJAKA_KARTA')) sc -= 8.0;
    // Panini 2.1.36 (caturTI tadarTArTabalihitasuKarakzitEH): V4 -arTa compound (DarmasaMsTApanArTAya) is TADARTHYA_PRAYOJANA on the Kriya!
    if (nodes[aI].node_vibhakti === 4 && nodes[aI].stem_slp1.length >= 6 && nodes[aI].stem_slp1.endsWith('arTa') && rStr === 'TADARTHYA_PRAYOJANA') {
      sc += 2.5;
    }
    if (correlSplitOrig > 0 && (rStr === 'KARTA' || rStr === 'KRIYA_VISHESHANA' || rStr === 'ADHIKARANA_AUPASHLESHIKA')) {
      const sameClause = (canonToOrig[aI] < correlSplitOrig) === (canonToOrig[kI] < correlSplitOrig);
      sc += sameClause ? 1.6 : -1.6;
    }
    const prob = sigmoid(yogS);
    if (!optionsPerTok.has(aI)) optionsPerTok.set(aI, []);
    optionsPerTok.get(aI).push({ kind: 'KRIYA', parent: kI, label: rStr, sc, prob, yogS, isShadow, extIdx: extAi });
  }

  for (let i = 0; i < h2Meta.length; i++) {
    const { hI, mI, legalMrels, isShadow, extMi, agreeV6Vish, isNirdharana2341 } = h2Meta[i];
    const mnUsed = allPackNodes[extMi];
    const attS = Number(h2Att[i]);
    const off = i * 12;
    const allLegalForLsm = agreeV6Vish ? [0, ...legalMrels, ...agreeV6Vish] : [0, ...legalMrels];
    const lsmAll = logSoftmaxMasked(h2RelL, off, allLegalForLsm);

    let bestMrid = legalMrels[0];
    for (const r of legalMrels) if (h2RelL[off + r] > h2RelL[off + bestMrid]) bestMrid = r;

    // Panini 2.3.65 (kartfkarmaRoH kfti): for Sakarmaka TRIN_NVUL agent nouns (dAtf, apahartf, kartf),
    // a non-human/abstract/thing V6 dependent (sampadAm, sarvasampadAm, ApadAm) is KARMA_2_3_65!
    if (nodes[hI].krt_class_str === 'TRIN_NVUL' && nodes[hI].karmakatva_str !== 'AKARMAKA'
        && mnUsed.node_vibhakti === 6 && legalMrels.includes(MOD_REL_TO_ID.KARMA_2_3_65)) {
      const k2365 = MOD_REL_TO_ID.KARMA_2_3_65;
      const mIsPureHuman = mnUsed.node_ont_mh[ONTOLOGY_TO_ID.O1_HUMAN_DEVA] > 0.5 && mnUsed.node_ont_mh[ONTOLOGY_TO_ID.O13_ABSTRACT_VALUE_GOAL] < 0.5;
      if (bestMrid !== k2365 && (!mIsPureHuman || h2RelL[off + k2365] >= h2RelL[off + bestMrid] - 1.5)) {
        bestMrid = k2365;
      }
    }
    // Panini 2.3.71 (kftyAnAM kartari vA): for KRITYA predicates (kartavyam, paWitavyaH) + human/pronoun V6 (mama, tava),
    // prefer KARTA_2_3_65!
    let paniniBoost = 0.0;
    if (nodes[hI].krt_class_str === 'KRITYA_TAVYAT_ANIYAR_YAT' && mnUsed.node_vibhakti === 6
        && legalMrels.includes(MOD_REL_TO_ID.KARTA_2_3_65)
        && (mnUsed.node_ont_mh[ONTOLOGY_TO_ID.O1_HUMAN_DEVA] > 0.5 || ['mama', 'tava', 'asmAkam', 'yuzmAkam'].includes(mnUsed.surface_slp1))) {
      bestMrid = MOD_REL_TO_ID.KARTA_2_3_65;
      paniniBoost += 2.2;
    }
    // Panini 2.3.41 (yataSca nirDAraRam): V6/3 or V7/3 plural group -> superlative adjective head (vAgvidAM varam, kavInAM SrezWaH, narezu uttamaH)!
    const isNirdharanaShashthi = mnUsed.node_vibhakti === 6 && mnUsed.node_vacana === 3 && isSuperlativeNode(nodes[hI]);
    if (isNirdharana2341 || isNirdharanaShashthi) {
      paniniBoost += 2.8;
      if (isNirdharanaShashthi && !isQualifierV6Node(mnUsed)) {
        paniniBoost += 0.9;
      }
    }
    if (upamanaSet.has(mI) && !upamanaSet.has(hI)) paniniBoost += 3.0;
    if (upamanaSet.has(hI) && !upamanaSet.has(mI)) paniniBoost -= 6.0;
    const sc = attS + 0.45 * ((lsmAll.get(bestMrid) ?? 0) - (lsmAll.get(0) ?? 0)) + paniniBoost;
    const mrelStr = MOD_REL_LABELS[bestMrid];
    const outLabel = (isNirdharana2341 || isNirdharanaShashthi)
      ? 'NIRDHARANA'
      : (mrelStr === 'KARMA_2_3_65' ? 'KARMA' : (mrelStr === 'KARTA_2_3_65' ? 'KARTA' : mrelStr));
    let subRelation = undefined;
    let sutra = undefined;
    if (isNirdharana2341 || isNirdharanaShashthi) {
      subRelation = 'nirdharana';
      sutra = '2.3.41';
    } else if (mrelStr === 'SHESHA_SHASHTHI_SVASVAMI') {
      subRelation = 'sva_svami';
    } else if (mrelStr === 'SHESHA_SHASHTHI_AVAYAVA') {
      subRelation = 'avayava_avayavi';
    } else if (mrelStr === 'SHESHA_SHASHTHI_JANYAJANAKA') {
      subRelation = 'janya_janaka';
    }
    const prob = sigmoid(attS + paniniBoost * 0.5);
    if (!optionsPerTok.has(mI)) optionsPerTok.set(mI, []);
    optionsPerTok.get(mI).push({
      kind: 'MOD', parent: hI, label: outLabel, sc, prob, attS, subRelation, sutra, isShadow, extIdx: extMi,
    });

    // v7.6 Gap 4 (Panini 2.3.65/2.3.66): Also expose KARMA_2_3_65 on LYUT action nouns so 2.3.66
    // ubhayaprAptau karmaRi (V6 KARMA + V3 KARTA) competes cleanly against generic SHESHA_SHASHTHI!
    const k2365Id = MOD_REL_TO_ID.KARMA_2_3_65;
    if (nodes[hI].krt_class_str === 'LYUT_GHAN_KTIN' && legalMrels.includes(k2365Id) && bestMrid !== k2365Id
        && !(isNirdharana2341 || isNirdharanaShashthi)) {
      const scK = attS + 0.45 * ((lsmAll.get(k2365Id) ?? 0) - (lsmAll.get(0) ?? 0));
      optionsPerTok.get(mI).push({
        kind: 'MOD', parent: hI, label: 'KARMA', sc: scK, prob, attS, isShadow, extIdx: extMi,
      });
    }

    // v7.4 ISSUE-0002 & ISSUE-0004: Dual-option Agreeing V6+V6 Visheshana from the SAME Head 2 call!
    if (agreeV6Vish && agreeV6Vish.length) {
      let bestVrid = agreeV6Vish[0];
      for (const r of agreeV6Vish) if (h2RelL[off + r] > h2RelL[off + bestVrid]) bestVrid = r;
      let vBoost = 0.0;
      if (!isSuperlativeNode(nodes[hI])) {
        const mIsQual = isQualifierV6Node(mnUsed);
        const hIsQual = isQualifierV6Node(nodes[hI]);
        if (mIsQual && !hIsQual) vBoost += 0.6;
        else if (!mIsQual && hIsQual) vBoost -= 3.5;
      }
      const scV = attS + 0.45 * ((lsmAll.get(bestVrid) ?? 0) - (lsmAll.get(0) ?? 0)) + vBoost;
      const vLabel = MOD_REL_LABELS[bestVrid];
      optionsPerTok.get(mI).push({
        kind: 'MOD', parent: hI, label: vLabel, sc: scV, prob: sigmoid(attS + vBoost * 0.5), attS, isShadow, extIdx: extMi,
      });
    }
  }

  // Build transparent Yogyata explanations per assignable token!
  const buildExplanations = (chosenMap, usedH3, h3Info) => {
    const exps = [];
    for (const aI of assignable) {
      const opts = (optionsPerTok.get(aI) || []).slice().sort((a, b) => b.sc - a.sc);
      const chosen = chosenMap.get(aI);
      if (!chosen || opts.length < 2) continue;
      const origA = canonToOrig[aI];
      const topAlts = opts.slice(0, 3).map(o => ({
        head_deva: o.parent >= 0 ? (toks[canonToOrig[o.parent]]?.surface_deva || toks[canonToOrig[o.parent]]?.surface_slp1) : 'ROOT',
        head_slp1: o.parent >= 0 ? toks[canonToOrig[o.parent]]?.surface_slp1 : 'ROOT',
        label: o.label,
        score: Number(o.sc.toFixed(2)),
        prob: Number(o.prob.toFixed(3)),
        kind: o.kind,
      }));
      exps.push({
        token_index: origA,
        surface_deva: toks[origA]?.surface_deva || toks[origA]?.surface_slp1,
        surface_slp1: toks[origA]?.surface_slp1,
        chosen_head_deva: chosen.parent >= 0 ? (toks[canonToOrig[chosen.parent]]?.surface_deva || '') : 'ROOT',
        chosen_label: chosen.label,
        chosen_prob: Number(chosen.prob.toFixed(3)),
        alternatives: topAlts,
        used_h3: usedH3,
      });
    }
    return exps;
  };

  // RAW MODE: pure Head 1/2 argmax
  if (mode === 'raw') {
    const chosen = new Map();
    let rawSum = 0.0;
    for (const aI of assignable) {
      const opts = optionsPerTok.get(aI);
      if (opts && opts.length) {
        let best = opts[0];
        for (const o of opts) if (o.sc > best.sc) best = o;
        chosen.set(aI, best);
        rawSum += best.sc;
        if (best.isShadow && canonShadowIdx.has(aI)) {
          const sh = canonShadowIdx.get(aI);
          selIdx[canonToOrig[aI]] = sh.candIdx;
          nodes[aI] = sh.node;
        }
      }
    }
    return {
      output: formatV7Output(rec, canonToOrig, selIdx, nodes, liveKriyas, mainKriyas, primaryMain, fixedEdges, chosen, optionsPerTok, h1Meta.length, h2Meta.length, false, buildExplanations(chosen, false, null)),
      score: rawSum,
    };
  }

  // STAGE 3/4: EXACT GLOBAL AKANKSHA BEAM SOLVER (v7.4 Star-on-Visheshya + Top-10 Pruning + Unified Hard Invariants)
  const prunedOpts = new Map();
  const activeAssign = [];
  for (const aI of assignable) {
    const opts = optionsPerTok.get(aI);
    if (opts && opts.length) {
      prunedOpts.set(aI, opts.slice().sort((a, b) => b.sc - a.sc).slice(0, 10));
      activeAssign.push(aI);
    }
  }

  const fixedParentMap = new Map();
  for (const fe of fixedEdges) fixedParentMap.set(fe.dst, fe.src);

  const SAME_CASE_VISH_RELS = new Set([
    'VISHESHANA_ATTRIBUTIVE', 'APPOSITION', 'SAMANADHIKARANA_SHARED_ENTITY',
  ]);
  const O1_ID_S = ONTOLOGY_TO_ID.O1_HUMAN_DEVA;
  const O2_ID_S = ONTOLOGY_TO_ID.O2_ANIMAL_PRANI;
  const O10_ID_S = ONTOLOGY_TO_ID.O10_QUALITY_GUNA;

  const effVibOf = (idx, opt) => {
    if (opt && opt.isShadow && opt.extIdx !== undefined) return allPackNodes[opt.extIdx].node_vibhakti;
    return nodes[idx].node_vibhakti;
  };
  const isSameCaseVish = (parentIdx, childIdx, lbl, childOpt = null, parentOpt = null) => {
    if (!SAME_CASE_VISH_RELS.has(lbl) || parentIdx < 0 || childIdx < 0) return false;
    const pv = effVibOf(parentIdx, parentOpt);
    const cv = effVibOf(childIdx, childOpt);
    return pv > 0 && pv === cv;
  };
  const isPureSuperlativeAdj = (nd) => isSuperlativeAdjNode(nd) && nd.node_ont_mh[O1_ID_S] < 0.5;
  const isNonHeadQualifier = (nd) => {
    if (['KRITYA_TAVYAT_ANIYAR_YAT', 'SHATRI', 'SHANAC'].includes(nd.krt_class_str)) return true;
    if (Boolean(nd.is_structural_bahuvrihi) || Boolean(nd.is_compound_qualifier)) return nd.node_ont_mh[O1_ID_S] < 0.5;
    if (isPureSuperlativeAdj(nd)) return true;
    return false;
  };
  const isConcreteVisheshyaNoun = (nd) => {
    if (isSuperlativeAdjNode(nd) || Boolean(nd.is_structural_bahuvrihi) || Boolean(nd.is_compound_qualifier)) return false;
    if (nd.node_ont_mh[O10_ID_S] > 0.5 && nd.node_ont_mh[O1_ID_S] < 0.5 && nd.node_ont_mh[O2_ID_S] < 0.5) return false;
    let sumOnt = 0;
    for (let k = 0; k < nd.node_ont_mh.length; k++) sumOnt += nd.node_ont_mh[k];
    return sumOnt > 0.5;
  };
  const O6_ID_S = ONTOLOGY_TO_ID.O6_PLACE_SPACE;
  const O11_ID_S = ONTOLOGY_TO_ID.O11_ACTION_BHAVA;

  const createsCycle = (asgn, child, parent) => {
    let cur = parent;
    const seen = new Set([child]);
    while (cur >= 0) {
      if (seen.has(cur)) return true;
      seen.add(cur);
      const a = asgn.get(cur);
      if (a && a.kind !== 'ROOT') cur = a.parent;
      else if (fixedParentMap.has(cur)) cur = fixedParentMap.get(cur);
      else break;
    }
    return false;
  };

  // Detect Paninian coordination (ca / vA / aTavA) so coordinated arguments (e.g. hariM guruM ca Bajasva) are allowed!
  const hasCoordParticle = fixedEdges.some(fe => fe.label === 'COORDINATION_CA_VA');
  const COPULA_PRON_STEMS = new Set(['kim', 'tad', 'etad', 'idam', 'yad', 'asmad', 'yuzmad']);

  const violatesHardInvariant = (asgn, aI, opt) => {
    if (opt.kind === 'ROOT') return false;
    if (createsCycle(asgn, aI, opt.parent)) return true;
    if (opt.kind === 'KRIYA') {
      const kn = nodes[opt.parent];
      const curRoles = [];
      for (const v of asgn.values()) if (v.kind === 'KRIYA' && v.parent === opt.parent) curRoles.push(v.label);
      if ((opt.label === 'KARMA' || opt.label === 'PRADHANA_KARMA' || opt.label === 'GAUNA_KARMA' || opt.label === 'VIDHEYA_KARMA')
          && (kn.karmakatva_str === 'AKARMAKA' || kn.abhihita_str === 'BHAVA')) {
        return true; // HARD INV-11: zero KARMA on AKARMAKA / BHAVE!
      }
      const isDvikKarmani = kn.karmakatva_str === 'DVIKARMAKA' && kn.abhihita_str === 'KARMA';
      if (opt.label === 'KARMA' || opt.label === 'PRADHANA_KARMA' || opt.label === 'GAUNA_KARMA') {
        if (isDvikKarmani) {
          // WS-5A (Panini 1.4.51): Karmani passive Dvikarmaka (SizyeRa guruH praSnaM pfcCyate) -> at most ONE V1 Abhihita Karma + ONE V2 Anukta Karma!
          const aVib = effVibOf(aI, opt);
          const curKarmaItems = [];
          for (const [cI, v] of asgn.entries()) {
            if (v.kind === 'KRIYA' && v.parent === opt.parent && ['KARMA', 'PRADHANA_KARMA', 'GAUNA_KARMA'].includes(v.label)) {
              curKarmaItems.push({ role: v.label, vib: effVibOf(cI, v) });
            }
          }
          if (!hasCoordParticle) {
            if (curKarmaItems.some(x => x.vib === aVib)) return true;
            // v7.6 (Panini 1.4.51): KARMA is mutually exclusive with PRADHANA_KARMA / GAUNA_KARMA on Dvikarmaka Karmani!
            if (opt.label === 'KARMA' && curKarmaItems.some(x => x.role === 'PRADHANA_KARMA' || x.role === 'GAUNA_KARMA')) return true;
            if ((opt.label === 'PRADHANA_KARMA' || opt.label === 'GAUNA_KARMA') && curKarmaItems.some(x => x.role === 'KARMA')) return true;
            if (opt.label === 'PRADHANA_KARMA' && curKarmaItems.some(x => x.role === 'PRADHANA_KARMA')) return true;
            if (opt.label === 'GAUNA_KARMA' && curKarmaItems.some(x => x.role === 'GAUNA_KARMA')) return true;
          }
        } else if (opt.label === 'KARMA') {
          if (!hasCoordParticle && curRoles.some(r => r === 'KARMA' || r === 'PRADHANA_KARMA' || r === 'GAUNA_KARMA')) return true;
        } else if (opt.label === 'PRADHANA_KARMA') {
          if (curRoles.includes('PRADHANA_KARMA') || curRoles.includes('KARMA')) return true;
        } else if (opt.label === 'GAUNA_KARMA') {
          if (curRoles.includes('GAUNA_KARMA') || curRoles.includes('KARMA')) return true;
        }
      } else if (opt.label === 'VIDHEYA_KARMA') {
        if (!hasCoordParticle && curRoles.includes('VIDHEYA_KARMA')) return true;
      } else if (opt.label === 'PRAYOJYA_KARTA' && curRoles.includes('PRAYOJYA_KARTA')) {
        return true;
      } else if (opt.label === 'KARTA' || opt.label === 'PRAYOJAKA_KARTA') {
        if (!hasCoordParticle && Array.from(asgn.values()).some(v => v.parent === opt.parent && (v.label === 'KARTA' || v.label === 'PRAYOJAKA_KARTA'))) {
          return true; // HARD INV-02: unique KARTA unless coordinated!
        }
        // v7.6 Gap 3: On an active copula (as/BU) with an interrogative/personal/demonstrative pronoun subject
        // (kaH, saH, ayam, tvam, aham), `ca` coordinates descriptive VIDHEYA_VISHESHANA predicates — NEVER extra KARTA co-subjects!
        if (hasCoordParticle && kn.abhihita_str === 'KARTA'
            && (kn.dhatu_str === 'DHATU:02.0060' || kn.dhatu_str === 'DHATU:01.0001' || kn.root_slp1 === 'as' || kn.root_slp1 === 'BU')) {
          const existingKartas = [];
          for (const [cI, v] of asgn.entries()) {
            if (v.kind === 'KRIYA' && v.parent === opt.parent && (v.label === 'KARTA' || v.label === 'PRAYOJAKA_KARTA')) existingKartas.push(cI);
          }
          if (existingKartas.length && (COPULA_PRON_STEMS.has(nodes[aI].stem_slp1) || existingKartas.some(ek => COPULA_PRON_STEMS.has(nodes[ek].stem_slp1)))) {
            return true;
          }
        }
      } else if (opt.label === 'VIDHEYA_VISHESHANA') {
        if (!hasCoordParticle && curRoles.includes('VIDHEYA_VISHESHANA')) return true;
      }
    } else if (opt.kind === 'MOD') {
      if (opt.label === 'KARMA' && !hasCoordParticle && nodes[opt.parent].krt_class_str === 'TRIN_NVUL'
          && Array.from(asgn.values()).some(v => v.kind === 'MOD' && v.parent === opt.parent && v.label === 'KARMA')) {
        return true;
      }
      if (opt.label === 'KARTA' && !hasCoordParticle
          && Array.from(asgn.values()).some(v => v.parent === opt.parent && (v.label === 'KARTA' || v.label === 'PRAYOJAKA_KARTA'))) {
        return true;
      }
      if (opt.label === 'NIRDHARANA' && !hasCoordParticle
          && Array.from(asgn.values()).some(v => v.kind === 'MOD' && v.parent === opt.parent && v.label === 'NIRDHARANA')) {
        return true; // HARD Unique 2.3.41 NIRDHARANA per superlative head!
      }
      const pAsgn = asgn.get(opt.parent);
      if (isSameCaseVish(opt.parent, aI, opt.label, opt, pAsgn)) {
        if (pAsgn && pAsgn.kind === 'MOD' && isSameCaseVish(pAsgn.parent, opt.parent, pAsgn.label, pAsgn, asgn.get(pAsgn.parent))) {
          return true;
        }
        for (const [cI, cOpt] of asgn.entries()) {
          if (cOpt.kind === 'MOD' && cOpt.parent === aI && isSameCaseVish(aI, cI, cOpt.label, cOpt, opt)) {
            return true;
          }
        }
      }
    }
    return false;
  };

  const BEAM_W = 48;
  let beam = [{ sc: 0.0, asgn: new Map() }];
  for (const aI of activeAssign) {
    const nextBeam = [];
    const optsA = prunedOpts.get(aI).slice();
    if (!liveKriyas.length && nodes[aI].node_vibhakti === 1) {
      optsA.push({ kind: 'ROOT', parent: -1, label: 'ROOT', sc: 0.0, prob: 1.0 });
    } else if (hasNegFixed && nodes[aI].node_vibhakti === 1 && nodes.some((on, oi) => oi !== aI && on.node_vibhakti === 1 && isAntonymPair(nodes[aI].stem_slp1, on.stem_slp1))) {
      optsA.push({ kind: 'ROOT', parent: -1, label: 'ROOT', sc: -4.0, prob: 1.0 });
    }
    for (const st of beam) {
      for (const opt of optsA) {
        if (opt.kind === 'ROOT') {
          const na = new Map(st.asgn); na.set(aI, opt);
          nextBeam.push({ sc: st.sc + opt.sc, asgn: na });
          continue;
        }
        if (violatesHardInvariant(st.asgn, aI, opt)) continue;
        let pen = 0.0;
        if (opt.kind === 'KRIYA') {
          const curRoles = [];
          for (const v of st.asgn.values()) if (v.kind === 'KRIYA' && v.parent === opt.parent) curRoles.push(v.label);
          if (hasCoordParticle && (
            (opt.label === 'KARMA' && curRoles.some(r => r === 'KARMA' || r === 'PRADHANA_KARMA' || r === 'GAUNA_KARMA'))
            || ((opt.label === 'KARTA' || opt.label === 'PRAYOJAKA_KARTA') && Array.from(st.asgn.values()).some(v => v.parent === opt.parent && (v.label === 'KARTA' || v.label === 'PRAYOJAKA_KARTA')))
          )) {
            pen -= 0.15;
          } else if (!hasCoordParticle && curRoles.includes(opt.label) && ['KARANA', 'SAMPRADANA', 'APADANA', 'ADHIKARANA_AUPASHLESHIKA'].includes(opt.label)) {
            // WS-4B: Uncoordinated same-case O6_PLACE_SPACE V7.SG (Darmakzetre kurukzetre) prefers apposition/visheshana!
            const isDupPlaceV7 = opt.label === 'ADHIKARANA_AUPASHLESHIKA'
              && nodes[aI].node_vibhakti === 7 && nodes[aI].node_ont_mh[O6_ID_S] > 0.5
              && Array.from(st.asgn.entries()).some(([cI, v]) =>
                v.kind === 'KRIYA' && v.parent === opt.parent && v.label === 'ADHIKARANA_AUPASHLESHIKA'
                && nodes[cI].node_vibhakti === 7 && nodes[cI].node_vacana === nodes[aI].node_vacana
                && nodes[cI].node_linga_used === nodes[aI].node_linga_used && nodes[cI].node_ont_mh[O6_ID_S] > 0.5
              );
            pen -= isDupPlaceV7 ? 3.8 : 1.2;
          }
        }
        const na = new Map(st.asgn); na.set(aI, opt);
        nextBeam.push({ sc: st.sc + opt.sc + pen, asgn: na });
      }
    }
    if (!nextBeam.length) {
      // v7.4 ISSUE-0003 Sec 3.4: Duplicate-Slot Fallback Guard — enforce ALL hard Paninian invariants!
      for (const st of beam) {
        const fb = prunedOpts.get(aI).find(o => !violatesHardInvariant(st.asgn, aI, o));
        const na = new Map(st.asgn);
        if (fb) {
          na.set(aI, fb);
          nextBeam.push({ sc: st.sc + fb.sc - 4.0, asgn: na });
        } else {
          na.set(aI, { kind: 'ROOT', parent: -1, label: 'ROOT', sc: -4.0, prob: 1.0 });
          nextBeam.push({ sc: st.sc - 4.0, asgn: na });
        }
      }
    }
    nextBeam.sort((a, b) => b.sc - a.sc);
    beam = nextBeam.slice(0, BEAM_W);
  }

  // Global Akanksha Completeness Scoring
  const scoredCands = [];
  for (const st of beam) {
    let akBonus = 0.0;
    for (const kI of liveKriyas) {
      const kn = nodes[kI];
      const kRoleList = [];
      for (const v of st.asgn.values()) if (v.kind === 'KRIYA' && v.parent === kI) kRoleList.push(v.label);
      const kRoles = new Set(kRoleList);
      // Primary Karma satisfaction (+2.2 for main/ktvA/tumun; +1.0 for optional SHATRI so it never starves main verb!)
      if (kn.karmakatva_str === 'SAKARMAKA' && (kRoles.has('KARMA') || kRoles.has('PRADHANA_KARMA'))) {
        akBonus += nonV7ShatriSet.has(kI) ? 1.0 : 2.2;
      }
      // v7.6 Gap 4 (Panini 1.4.33-37): Sampradana-expecting verbs (ruc, svad, SlAG, spfh, bare kruD/druh, dA)
      const kRtS = kn.root_slp1 || '';
      if (SAMPRADANA_EXPECTING_ROOTS.has(kRtS) && !((kRtS === 'kruD' || kRtS === 'druh') && (kn.upasargas || []).length)
          && kRoles.has('SAMPRADANA')) {
        akBonus += 3.2;
      }
      if (kn.karmakatva_str === 'DVIKARMAKA') {
        if (kn.abhihita_str === 'KARMA') {
          // WS-5A (Panini 1.4.51): Karmani passive Dvikarmaka completeness (V1 Abhihita + V2 Anukta Karma!)
          const kKarmaVibs = new Set();
          for (const [cI, v] of st.asgn.entries()) {
            if (v.kind === 'KRIYA' && v.parent === kI && ['KARMA', 'PRADHANA_KARMA', 'GAUNA_KARMA'].includes(v.label)) {
              kKarmaVibs.add(effVibOf(cI, v));
            }
          }
          if (kKarmaVibs.has(1) && kKarmaVibs.has(2)) akBonus += 3.0;
          else if (kKarmaVibs.size) akBonus += 1.5;
        } else if (kRoles.has('PRADHANA_KARMA') && kRoles.has('GAUNA_KARMA')) akBonus += 3.0;
        else if (kRoles.has('PRAYOJYA_KARTA') && kRoles.has('KARMA')) akBonus += kn.sanadi.includes('nic') ? 5.5 : 3.0;
        else if (kRoles.has('KARMA')) akBonus += nonV7ShatriSet.has(kI) ? 1.0 : 2.2;
        else if (kRoles.has('PRADHANA_KARMA') || kRoles.has('GAUNA_KARMA')) akBonus -= 2.0;
      }
      // WS-5C: Contrastive `na` + `eva` with privative antonym pair (satyam eva jayate na anftam) -> prefer positive member for KARTA!
      if (hasNegFixed && kRoles.has('KARTA') && nodes.some(n => n.stem_slp1 === 'eva')) {
        for (const [cI, v] of st.asgn.entries()) {
          if (v.kind === 'KRIYA' && v.parent === kI && v.label === 'KARTA') {
            const stK = nodes[cI].stem_slp1;
            if ((stK.startsWith('a') || stK.startsWith('an')) && nodes.some((on, oi) =>
              oi !== cI && on.node_vibhakti === 1 && !on.stem_slp1.startsWith('a') && isAntonymPair(stK, on.stem_slp1)
            )) {
              akBonus -= 6.0;
            }
          }
        }
      }
      // WS-5B: VIDHEYA_KARMA requires a primary KARMA on the same Kriya!
      if (kRoles.has('VIDHEYA_KARMA')) {
        if (kRoles.has('KARMA') || kRoles.has('PRADHANA_KARMA') || kRoles.has('GAUNA_KARMA')) akBonus += 1.8;
        else akBonus -= 12.0;
      }
      if ((kn.abhihita_str === 'KARMA' || kn.abhihita_str === 'BHAVA') && kRoles.has('KARTA')) {
        const ANIMATE_PRON_STEMS = new Set(['asmad', 'yuzmad', 'tad', 'idam', 'etad', 'yad', 'kim', 'sarva', 'Bavat', 'Atman']);
        let hasAnimV3Karta = false;
        for (const [aI, v] of st.asgn.entries()) {
          if (v.kind === 'KRIYA' && v.parent === kI && v.label === 'KARTA') {
            const ndA = nodes[aI];
            if (ndA.node_ont_mh[ONTOLOGY_TO_ID.O1_HUMAN_DEVA] > 0.5
                || ndA.node_ont_mh[ONTOLOGY_TO_ID.O2_ANIMAL_PRANI] > 0.5
                || ANIMATE_PRON_STEMS.has(ndA.stem_slp1)) {
              hasAnimV3Karta = true;
              break;
            }
          }
        }
        if (hasAnimV3Karta) akBonus += 2.2;
      }
      if (satiSet.has(kI) && (kRoles.has('KARTA') || kRoles.has('KARMA'))) akBonus += 2.8;

      // v7.4 ISSUE-0003 Sec 3.2 + v7.6 Gap 3: Copula as/BU KARTA + VIDHEYA_VISHESHANA completeness (+6.5 non-locative, +2.4 locative)
      const isActiveCop = kn.abhihita_str === 'KARTA'
        && (kn.dhatu_str === 'DHATU:02.0060' || kn.dhatu_str === 'DHATU:01.0001' || kn.root_slp1 === 'as' || kn.root_slp1 === 'BU');
      if (isActiveCop) {
        // Existential-locative copula (vIraH rAmaH vane asti) = physical/pervasive locus (aupashleshika/abhivyapaka);
        // a Vaishayika domain locative (sarvaBUtezu hitaH, Sastrezu kuSalaH) is part of the Vidheya predication itself.
        const hasLocPred = Array.from(kRoles).some(r => r.startsWith('ADHIKARANA_') && r !== 'ADHIKARANA_VAISHAYIKA');
        const hasK = kRoles.has('KARTA') || kRoles.has('PRAYOJAKA_KARTA');
        if (hasK) akBonus += 2.2;
        if (kRoles.has('VIDHEYA_VISHESHANA') && !hasK) akBonus -= (kn.purusha === 1 ? 25.0 : 0.0);
        else if (kRoles.has('VIDHEYA_VISHESHANA') && hasK) {
          akBonus += hasLocPred ? 2.4 : 6.5;
          // v7.6 Gap 3: On a copula clause with an interrogative/personal pronoun (kim/tad/etad/idam/yad/asmad/yuzmad),
          // the pronoun is KARTA and descriptive epithets/Bahuvrihis are VIDHEYA_VISHESHANA!
          const kartaCs = [], vidCs = [];
          for (const [cI, v] of st.asgn.entries()) {
            if (v.kind === 'KRIYA' && v.parent === kI && v.label === 'KARTA') kartaCs.push(cI);
            else if (v.kind === 'KRIYA' && v.parent === kI && v.label === 'VIDHEYA_VISHESHANA') vidCs.push(cI);
          }
          const kartaHasPron = kartaCs.some(kc => COPULA_PRON_STEMS.has(nodes[kc].stem_slp1));
          if (vidCs.some(vc => COPULA_PRON_STEMS.has(nodes[vc].stem_slp1)) && !kartaHasPron) akBonus -= 8.0;
          if (!kartaHasPron && Array.from(st.asgn.entries()).some(([cI, v]) =>
            v.kind === 'MOD' && kartaCs.includes(v.parent) && COPULA_PRON_STEMS.has(nodes[cI].stem_slp1)
            && nodes[v.parent].node_ont_mh[O10_ID_S] > 0.5 && nodes[v.parent].node_ont_mh[O1_ID_S] < 0.5
          )) {
            akBonus -= 8.0;
          }
          // Gap 3 coordinated-predicate bonus is scoped to the pronoun-subject copula (kaH SucivastraH ca udAracaritraH ca)
          if (hasCoordParticle && vidCs.length >= 2 && kartaCs.length === 1 && kartaHasPron) akBonus += 3.5 * vidCs.length;
          // Paninian Uddeshya-Vidheya-Bhava: concrete non-adjective entity is Uddeshya (KARTA),
          // while quality/Trilinga/superlative qualifier is Vidheya (VIDHEYA_VISHESHANA)!
          let kartaAi = -1, vidAi = -1;
          for (const [aI, v] of st.asgn.entries()) {
            if (v.kind === 'KRIYA' && v.parent === kI) {
              if (v.label === 'KARTA' || v.label === 'PRAYOJAKA_KARTA') kartaAi = aI;
              else if (v.label === 'VIDHEYA_VISHESHANA') vidAi = aI;
            }
          }
          if (kartaAi >= 0 && vidAi >= 0) {
            const kNd = nodes[kartaAi], vNd = nodes[vidAi];
            // WS-4B: On copula with concrete O1 + TRIN_NVUL (kaviH kAvyasya racayitA asti), concrete O1 is KARTA and TRIN_NVUL is VIDHEYA_VISHESHANA!
            if (kNd.krt_class_str === 'TRIN_NVUL' && vNd.krt_class_str !== 'TRIN_NVUL' && vNd.node_ont_mh[O1_ID_S] > 0.5) {
              akBonus -= 5.0;
            } else if (vNd.krt_class_str === 'TRIN_NVUL' && kNd.krt_class_str !== 'TRIN_NVUL' && kNd.node_ont_mh[O1_ID_S] > 0.5) {
              akBonus += 2.0;
            }
            const isQualLike = (nd) =>
              isSuperlativeAdjNode(nd)
              || TRILINGA_ADJ_STEMS.has(nd.stem_slp1)
              || Boolean(nd.is_compound_qualifier)
              || Boolean(nd.is_structural_bahuvrihi)
              || isPossessiveTaddhitaAdjNode(nd)
              || isUpapadaQualifierNode(nd)
              || (nd.node_ont_mh[ONTOLOGY_TO_ID.O10_QUALITY_GUNA] > 0.5);
            const kIsQual = isQualLike(kNd);
            const vIsQual = isQualLike(vNd);
            if (!kIsQual && vIsQual) akBonus += 2.0;
            else if (kIsQual && !vIsQual) akBonus -= 5.0;
          }
        }
      } else if (kn.is_tinanta && kn.abhihita_str === 'KARTA' && kn.purusha === 1) {
        if (kRoles.has('KARTA') || kRoles.has('PRAYOJAKA_KARTA')) akBonus += 2.2;
        else if (kRoles.has('VIDHEYA_VISHESHANA')) akBonus -= 25.0;
      }

      // v7.4 ISSUE-0003 Sec 3.3: Symmetric coordination (ca / vA) parallel Karaka bonus!
      if (hasCoordParticle) {
        if (kRoleList.filter(r => r === 'KARTA' || r === 'PRAYOJAKA_KARTA').length >= 2 && !(isActiveCop && kn.node_vacana === 1)) akBonus += 2.8;
        if (kRoleList.filter(r => r === 'KARMA').length >= 2) akBonus += 2.2;
      }
    }
    // Panini 2.3.65, 2.3.66 & 2.3.71 Akanksha: TRIN_NVUL unique V6 KARMA (+1.8), KRITYA optional V6 KARTA (+1.5), LYUT V6 KARMA + V3 KARTA (+1.8)
    for (let i = 0; i < T; i++) {
      const ndI = nodes[i];
      if (ndI.krt_class_str === 'TRIN_NVUL') {
        for (const v of st.asgn.values()) if (v.kind === 'MOD' && v.parent === i && v.label === 'KARMA') { akBonus += 1.8; break; }
      } else if (ndI.krt_class_str === 'KRITYA_TAVYAT_ANIYAR_YAT') {
        for (const v of st.asgn.values()) if (v.kind === 'MOD' && v.parent === i && v.label === 'KARTA') { akBonus += 1.5; break; }
      } else if (ndI.krt_class_str === 'LYUT_GHAN_KTIN' || (ndI.node_ont_mh[O11_ID_S] > 0.5 && (ndI.stem_slp1.endsWith('ana') || ndI.stem_slp1.endsWith('aRa')))) {
        let hasLyKarma = false, hasLyKarta = false;
        for (const v of st.asgn.values()) {
          if (v.kind === 'MOD' && v.parent === i) {
            if (v.label === 'KARMA') hasLyKarma = true;
            if (v.label === 'KARTA') hasLyKarta = true;
          }
        }
        if (hasLyKarma && hasLyKarta) akBonus += 3.5;
        else if (hasLyKarma && ndI.krt_class_str === 'LYUT_GHAN_KTIN') akBonus += 1.5;
      }
    }

    // Track 2.3.41 NIRDHARANA targets per superlative & Star-on-Visheshya / WS-4A balanced coordinated modifiers
    const nirdChildren = new Map();
    const vishModsByHead = new Map();
    for (const [aI, opt] of st.asgn.entries()) {
      if (opt.kind === 'MOD' && opt.label === 'NIRDHARANA') {
        if (!nirdChildren.has(opt.parent)) nirdChildren.set(opt.parent, []);
        nirdChildren.get(opt.parent).push(aI);
      }
      const hOpt = st.asgn.get(opt.parent);
      if (opt.kind === 'MOD' && isSameCaseVish(opt.parent, aI, opt.label, opt, hOpt)) {
        const hI = opt.parent;
        vishModsByHead.set(hI, (vishModsByHead.get(hI) || 0) + 1);
        const aNode = (opt.isShadow && opt.extIdx !== undefined) ? allPackNodes[opt.extIdx] : nodes[aI];
        const hNode = (hOpt && hOpt.isShadow && hOpt.extIdx !== undefined) ? allPackNodes[hOpt.extIdx] : nodes[hI];
        // WS-4B + WS-3B + WS-1A: Concrete noun is ALWAYS Visheshya head over superlative / KRITYA / SHATRI / pure O10 qualifier!
        if (isNonHeadQualifier(hNode) && isConcreteVisheshyaNoun(aNode) && !['KRITYA_TAVYAT_ANIYAR_YAT', 'SHATRI', 'SHANAC'].includes(aNode.krt_class_str)) {
          akBonus -= 6.0;
        }
        if (hOpt && hOpt.kind === 'MOD' && isSameCaseVish(hOpt.parent, hI, hOpt.label, hOpt, st.asgn.get(hOpt.parent))) {
          akBonus -= 15.0;
        }
        // v7.4 ISSUE-0004 + v7.5 WS-1B: Concrete/Pronoun V6 head -> Qualifier V6 (NEVER Qualifier -> Head!)
        if (hNode.node_vibhakti === 6 && aNode.node_vibhakti === 6 && isQualifierV6Node(hNode) && isConcreteGroupV6Node(aNode)) {
          akBonus -= 6.0;
        }
        // v7.4 ISSUE-0003 Sec 3.3: Under ca/vA coordination, discourage concrete O1 -> O1 Visheshana
        if (hasCoordParticle && hNode.node_ont_mh[O1_ID_S] > 0.5 && aNode.node_ont_mh[O1_ID_S] > 0.5) {
          akBonus -= 3.5;
        }
      }
    }

    // WS-4A: Balanced 1-to-1 modifier pairing across coordinated sibling nouns of identical (kriya, role, vib, vac, linga)!
    if (hasCoordParticle) {
      const coordSibGroups = new Map();
      for (const [cI, optC] of st.asgn.entries()) {
        if (optC.kind === 'KRIYA' && isConcreteVisheshyaNoun(nodes[cI])) {
          const ndC = nodes[cI];
          const sigC = `${optC.parent}|${optC.label}|${ndC.node_vibhakti}|${ndC.node_vacana}|${ndC.node_linga_used}`;
          if (!coordSibGroups.has(sigC)) coordSibGroups.set(sigC, []);
          coordSibGroups.get(sigC).push(cI);
        }
      }
      for (const sibs of coordSibGroups.values()) {
        if (sibs.length >= 2) {
          const counts = sibs.map(sI => vishModsByHead.get(sI) || 0);
          if (Math.min(...counts) === 0 && Math.max(...counts) >= 2) {
            for (const cnt of counts) if (cnt > 1) akBonus -= 2.4 * (cnt - 1);
          }
        }
      }
    }

    // v7.4 ISSUE-0004: 2.3.41 Ontological Category Consistency (samAnajAtIya) + Concrete-Group-Noun Priority
    for (const [supI, cList] of nirdChildren.entries()) {
      const supOpt = st.asgn.get(supI);
      if (supOpt && supOpt.kind === 'MOD' && isSameCaseVish(supOpt.parent, supI, supOpt.label, supOpt, st.asgn.get(supOpt.parent))) {
        const supHead = supOpt.parent;
        const shAnim = nodes[supHead].node_ont_mh[O1_ID_S] > 0.5 || nodes[supHead].node_ont_mh[O2_ID_S] > 0.5;
        for (const cI of cList) {
          const cOpt = st.asgn.get(cI);
          const cNode = (cOpt && cOpt.isShadow && cOpt.extIdx !== undefined) ? allPackNodes[cOpt.extIdx] : nodes[cI];
          const cgAnim = cNode.node_ont_mh[O1_ID_S] > 0.5 || cNode.node_ont_mh[O2_ID_S] > 0.5;
          if (cgAnim && !shAnim) akBonus -= 6.0;
        }
      }
      for (const cI of cList) {
        const cOpt = st.asgn.get(cI);
        const cnC = (cOpt && cOpt.isShadow && cOpt.extIdx !== undefined) ? allPackNodes[cOpt.extIdx] : nodes[cI];
        if (isConcreteGroupV6Node(cnC)) {
          let hasQualMod = false;
          for (const [qI, optQ] of st.asgn.entries()) {
            const qNode = (optQ.isShadow && optQ.extIdx !== undefined) ? allPackNodes[optQ.extIdx] : nodes[qI];
            if (optQ.kind === 'MOD' && optQ.parent === cI && SAME_CASE_VISH_RELS.has(optQ.label) && isQualifierV6Node(qNode)) {
              hasQualMod = true;
              break;
            }
          }
          if (hasQualMod) akBonus += 3.5;
        } else if (isQualifierV6Node(cnC)) {
          const hasOtherConcreteV63 = assignable.some(otherI => {
            if (otherI === cI) return false;
            const oOpt = st.asgn.get(otherI);
            const oNode = (oOpt && oOpt.isShadow && oOpt.extIdx !== undefined) ? allPackNodes[oOpt.extIdx] : nodes[otherI];
            return oNode.node_vibhakti === 6 && oNode.node_vacana === cnC.node_vacana
              && oNode.node_linga_used === cnC.node_linga_used && isConcreteGroupV6Node(oNode);
          });
          if (hasOtherConcreteV63) akBonus -= 4.5;
        }
      }
    }

    scoredCands.push({ sc: st.sc + akBonus, asgn: st.asgn });
  }
  scoredCands.sort((a, b) => b.sc - a.sc);

  // Deduplicate Top-K = 4 partitions for Pass 2 Head 3 Sub-Clause Rerank
  const topK = [];
  const seenSigs = new Set();
  for (const c of scoredCands) {
    const sig = activeAssign.map(aI => {
      const v = c.asgn.get(aI);
      return `${aI}:${v?.parent}:${v?.label}`;
    }).join('|');
    if (!seenSigs.has(sig)) {
      seenSigs.add(sig);
      topK.push(c);
    }
    if (topK.length >= 4) break;
  }

  let usedH3 = false;
  let bestTotSc = topK[0]?.sc ?? 0.0;
  let bestAsgn = topK[0]?.asgn || new Map();
  const kriyasWithLegalKarma = new Set(
    h1Meta.filter(m => m.rStr === 'KARMA' || m.rStr === 'PRADHANA_KARMA' || m.rStr === 'GAUNA_KARMA').map(m => m.kI)
  );
  const optionalEmptyKriyas = new Set([
    ...nonV7ShatriSet,
    ...[...ktvas, ...tumuns].filter(kI => nodes[kI].karmakatva_str === 'AKARMAKA' || !kriyasWithLegalKarma.has(kI)),
  ]);
  const nonOptLive = liveKriyas.filter(kI => !optionalEmptyKriyas.has(kI));
  if (topK.length >= 2 && liveKriyas.length >= 2 && lambdaH3 > 0) {
    const C = topK.length;
    const M = liveKriyas.length;
    let maxS = 1;
    const clauseLists = topK.map(cand => {
      return liveKriyas.map(kI => {
        const slots = [];
        for (const [aI, v] of cand.asgn.entries()) {
          if (v.kind === 'KRIYA' && v.parent === kI) {
            const argIdx = (v.isShadow && v.extIdx !== undefined) ? v.extIdx : aI;
            slots.push([argIdx, EDGE_LABEL_TO_ID[v.label] ?? 0]);
          }
        }
        slots.sort((x, y) => (x[1] !== y[1] ? x[1] - y[1] : x[0] - y[0]));
        if (slots.length > maxS) maxS = slots.length;
        return { kI, slots };
      });
    });

    // v7.2/v7.3 empty-SHATRI & Akarmaka-ktvA Head 3 guard
    const shouldRunH3 = nonOptLive.length >= 2 || clauseLists.every(cl => cl.filter(x => x.slots.length > 0).length >= 2);
    if (shouldRunH3) {
      const h3K = new BigInt64Array(C * M);
      const h3A = new BigInt64Array(C * M * maxS);
      const h3R = new BigInt64Array(C * M * maxS);
      const h3Sm = new Uint8Array(C * M * maxS);
      const h3Cm = new Uint8Array(C * M).fill(1);
      for (let ci = 0; ci < C; ci++) {
        for (let mi = 0; mi < M; mi++) {
          const { kI, slots } = clauseLists[ci][mi];
          h3K[ci * M + mi] = BigInt(kI);
          if (optionalEmptyKriyas.has(kI) && !slots.length) h3Cm[ci * M + mi] = 0;
          for (let si = 0; si < slots.length; si++) {
            const idx = (ci * M + mi) * maxS + si;
            h3A[idx] = BigInt(slots[si][0]);
            h3R[idx] = BigInt(slots[si][1]);
            h3Sm[idx] = 1;
          }
        }
      }
      const pass2 = await runNeuralFn({
        ...nt,
        P1: 1, h1_kriya_idx: new BigInt64Array(1), h1_arg_idx: new BigInt64Array(1), h1_role_id: new BigInt64Array(1),
        P2: 1, h2_head_idx: new BigInt64Array(1), h2_mod_idx: new BigInt64Array(1), h2_compat_flags: new Float32Array(8),
        C, M, S: maxS,
        h3_kriya_idx: h3K, h3_arg_idx: h3A, h3_role_id: h3R, h3_slot_mask: h3Sm, h3_clause_mask: h3Cm,
      });
      usedH3 = true;
      const h3Coh = pass2.h3_coherence_logits;
      let meanH3 = 0;
      for (let ci = 0; ci < C; ci++) meanH3 += Number(h3Coh[ci]);
      meanH3 /= C;
      let bestTot = -Infinity;
      for (let ci = 0; ci < C; ci++) {
        const tot = topK[ci].sc + lambdaH3 * (Number(h3Coh[ci]) - meanH3);
        if (tot > bestTot) { bestTot = tot; bestTotSc = tot; bestAsgn = topK[ci].asgn; }
      }
    }
  }

  // Final v7.2 Gap C.2 safety invariant: active 3rd-person as/BU NEVER emits orphaned VIDHEYA_VISHESHANA without KARTA
  bestAsgn = new Map(bestAsgn);
  for (const kI of liveKriyas) {
    const kn = nodes[kI];
    if (kn.abhihita_str === 'KARTA' && kn.purusha === 1 && (kn.dhatu_str === 'DHATU:02.0060' || kn.dhatu_str === 'DHATU:01.0001' || kn.root_slp1 === 'as' || kn.root_slp1 === 'BU')) {
      const vidArgs = [];
      let hasKartaK = false;
      for (const [aI, v] of bestAsgn.entries()) {
        if (v.kind === 'KRIYA' && v.parent === kI) {
          if (v.label === 'VIDHEYA_VISHESHANA') vidArgs.push(aI);
          if (v.label === 'KARTA' || v.label === 'PRAYOJAKA_KARTA') hasKartaK = true;
        }
      }
      if (vidArgs.length && !hasKartaK) {
        let bestVa = vidArgs[0], bestKp = -1;
        for (const aI of vidArgs) {
          const ko = (optionsPerTok.get(aI) || []).find(o => o.kind === 'KRIYA' && o.parent === kI && o.label === 'KARTA');
          const p = ko ? ko.prob : 0;
          if (p > bestKp) { bestKp = p; bestVa = aI; }
        }
        const old = bestAsgn.get(bestVa);
        bestAsgn.set(bestVa, { ...old, label: 'KARTA', prob: bestKp > 0 ? bestKp : old.prob });
      }
    }
  }

  // v7.4 ISSUE-0002: Commit winning Shadow V5/V6 candidate reading back into selIdx & nodes!
  for (const [aI, opt] of bestAsgn.entries()) {
    if (opt && opt.isShadow && canonShadowIdx.has(aI)) {
      const sh = canonShadowIdx.get(aI);
      selIdx[canonToOrig[aI]] = sh.candIdx;
      nodes[aI] = sh.node;
    }
  }

  // Final v7.3/v7.4 ISSUE-0001 Star-on-Visheshya Post-Pass Guarantee:
  // Flatten any fallback-leaked same-vibhakti Visheshana chain V -> H -> M into flat star V -> H, V -> M.
  // Strictly preserves cross-vibhakti edges (e.g. 2.3.41 vAgvidAm V6 -> varam V2)!
  for (const aI of Array.from(bestAsgn.keys()).sort((a, b) => a - b)) {
    const opt = bestAsgn.get(aI);
    if (opt && opt.kind === 'MOD' && isSameCaseVish(opt.parent, aI, opt.label)) {
      let cur = opt.parent;
      const seenV = new Set([aI, cur]);
      while (bestAsgn.has(cur)) {
        const curOpt = bestAsgn.get(cur);
        if (!curOpt || curOpt.kind !== 'MOD' || !isSameCaseVish(curOpt.parent, cur, curOpt.label)) break;
        const nxt = curOpt.parent;
        if (seenV.has(nxt)) break;
        seenV.add(nxt);
        cur = nxt;
      }
      if (cur !== opt.parent) {
        const direct = (optionsPerTok.get(aI) || []).find(
          o => o.kind === 'MOD' && o.parent === cur && SAME_CASE_VISH_RELS.has(o.label)
        ) || { ...opt, parent: cur };
        bestAsgn.set(aI, direct);
      }
    }
  }

  return {
    output: formatV7Output(rec, canonToOrig, selIdx, nodes, liveKriyas, mainKriyas, primaryMain, fixedEdges, bestAsgn, optionsPerTok, h1Meta.length, h2Meta.length, usedH3, buildExplanations(bestAsgn, usedH3, null)),
    score: bestTotSc,
  };
}

/**
 * Unified Stage 5 — General Paninian Akanksha Shared-Slot DAG Resolver.
 * Replaces all per-construction patches with ONE general valency-completion pass over every Kriya-pada:
 *   1. samAnakartfka (3.4.21 ktvA/lyap, 3.3.158 tumun, coordinated finite verbs): empty KARTA -> inherit main KARTA
 *   2. Sati-Saptami (2.3.37): empty V7 abhihita slot -> share agreeing V7 subject (ranked by v7 Head 1 Yogyata)
 *   3. Yogyata-gated shared KARMA (e.g. pustakaM krItvA paWati, pustakaM paWati liKati ca):
 *      empty KARMA on active Sakarmaka Kriya -> query v7 Head 1 Yogyata(K, KARMA, arg) over bound V2 Karmas;
 *      share ONLY if neural Yogyata prob >= 0.70 (blocks semantically invalid sharing like BojanaM kftvA gacCati!).
 */
function resolveSharedAkankshaSlots(nodes, liveKriyas, mainKriyas, primaryMain, fixedEdges, chosenAsgn, optionsPerTok, canonToOrig, toks) {
  const sharedEdges = [];
  const hasCoord = fixedEdges.some(fe => fe.label === 'COORDINATION_CA_VA');

  // Index Pass 1 neural Head 1 Yogyata scores: "kC|aC|LABEL" -> { sc, prob, yogS }
  const h1Map = new Map();
  for (const [aC, opts] of optionsPerTok.entries()) {
    for (const o of opts) {
      if (o.kind === 'KRIYA') {
        const key = `${o.parent}|${aC}|${o.label}`;
        const prev = h1Map.get(key);
        if (!prev || o.sc > prev.sc) h1Map.set(key, o);
      }
    }
  }

  // Index currently filled roles & bound participants per Kriya in canonical space
  const kriyaRoles = new Map(liveKriyas.map(k => [k, new Set()]));
  const kriyaKarta = new Map();
  const kriyaKarma = new Map();
  const satiParts = [];
  const satiSubjMap = new Map();

  for (const kC of liveKriyas) {
    const kn = nodes[kC];
    if (!kn.is_tinanta && ['KTA', 'SHATRI', 'SHANAC'].includes(kn.krt_class_str) && kn.node_vibhakti === 7) {
      satiParts.push(kC);
    }
  }
  const satiSet = new Set(satiParts);

  for (const [aC, v] of chosenAsgn.entries()) {
    if (v.kind !== 'KRIYA' || !kriyaRoles.has(v.parent)) continue;
    kriyaRoles.get(v.parent).add(v.label);
    if (v.label === 'KARTA' || v.label === 'PRAYOJAKA_KARTA') {
      if (!kriyaKarta.has(v.parent)) kriyaKarta.set(v.parent, aC);
      if (satiSet.has(v.parent)) satiSubjMap.set(v.parent, aC);
    } else if (v.label === 'KARMA' || v.label === 'PRADHANA_KARMA') {
      if (!kriyaKarma.has(v.parent)) kriyaKarma.set(v.parent, aC);
      if (satiSet.has(v.parent)) satiSubjMap.set(v.parent, aC);
    }
  }

  const mainKartaC = (primaryMain !== null && kriyaKarta.has(primaryMain))
    ? kriyaKarta.get(primaryMain)
    : mainKriyas.map(k => kriyaKarta.get(k)).find(x => x !== undefined);

  // Pool of V2 Karma arguments bound to chained/coordinated Kriyas (eligible for Yogyata-gated shared Karma)
  const boundV2Karmas = [];
  for (const [kC, aC] of kriyaKarma.entries()) {
    const kn = nodes[kC];
    if (nodes[aC]?.node_vibhakti === 2 && !satiSet.has(kC)
        && (kC === primaryMain || kn.krt_class_str === 'KTVA_LYAP' || kn.krt_class_str === 'TUMUN' || (hasCoord && kn.is_tinanta))) {
      boundV2Karmas.push({ fromK: kC, aC });
    }
  }

  const pushShared = (sC, dC, lbl, prob, yogScore, sharedReason) => {
    const sO = canonToOrig[sC], dO = canonToOrig[dC];
    sharedEdges.push({
      src: sO, dst: dO,
      src_node_id: toks[sO]?.node_id, dst_node_id: toks[dO]?.node_id,
      src_deva: toks[sO]?.surface_deva || '', dst_deva: toks[dO]?.surface_deva || '',
      label: lbl,
      vakya_rel: AI_LABEL_TO_VAKYA_REL[lbl] || 'karta',
      arc_prob: Number(prob.toFixed(4)),
      rel_prob: Number(prob.toFixed(4)),
      v7_score: yogScore !== undefined ? Number(yogScore.toFixed(4)) : undefined,
      paniniResolved: true,
      isSecondaryDag: true,
      sharedReason,
    });
  };

  for (const kC of liveKriyas) {
    const kn = nodes[kC];
    const roles = kriyaRoles.get(kC);
    const hasKarta = roles.has('KARTA') || roles.has('PRAYOJAKA_KARTA');
    const hasKarma = roles.has('KARMA') || roles.has('PRADHANA_KARMA') || roles.has('GAUNA_KARMA');

    // (1) samAnakartfka Shared KARTA (3.4.21 ktvA/lyap, 3.3.158 tumun, coordinated finite verbs)
    if (!hasKarta && mainKartaC !== undefined) {
      const isSubShare = kn.krt_class_str === 'KTVA_LYAP' || kn.krt_class_str === 'TUMUN';
      let isCoordTin = hasCoord && kn.is_tinanta && kn.abhihita_str === 'KARTA';
      if (isCoordTin) {
        const akNode = nodes[mainKartaC];
        if (!akNode || akNode.node_vibhakti !== 1) isCoordTin = false;
        else if (kn.purusha === 3 && akNode.stem_slp1 !== 'asmad') isCoordTin = false;
        else if (kn.purusha === 2 && akNode.stem_slp1 !== 'yuzmad') isCoordTin = false;
        else if (kn.purusha === 1 && (akNode.stem_slp1 === 'asmad' || akNode.stem_slp1 === 'yuzmad')) isCoordTin = false;
        else if (kn.node_vacana > 0 && akNode.node_vacana > 0 && kn.node_vacana !== akNode.node_vacana) isCoordTin = false;
      }
      if (isSubShare || isCoordTin) {
        pushShared(
          kC, mainKartaC, 'KARTA', 0.99, undefined,
          isSubShare ? 'Panini 3.4.21/3.3.158 samAnakartfka (shared Karta)' : 'Coordinated Kriya (shared Karta)'
        );
      }
    }

    // (2) Sati-Saptami (2.3.37) Shared V7 Subject (ranked by v7 Head 1 Yogyata if multiple agreeing V7 nouns exist)
    if (satiSet.has(kC) && !satiSubjMap.has(kC) && satiSubjMap.size > 0) {
      const lbl = kn.abhihita_str === 'KARMA' ? 'KARMA' : 'KARTA';
      let bestCand = null;
      for (const aC of new Set(satiSubjMap.values())) {
        const an = nodes[aC];
        const l1 = an.node_linga_used, l2 = kn.node_linga_used;
        const v7LingaMatch = (l1 === l2) || ((l1 === 1 || l1 === 3) && (l2 === 1 || l2 === 3));
        if (an.node_vibhakti === 7 && an.node_vacana === kn.node_vacana && v7LingaMatch) {
          const h1 = h1Map.get(`${kC}|${aC}|${lbl}`);
          const sc = h1 ? h1.sc : 0.0;
          if (!bestCand || sc > bestCand.sc) bestCand = { aC, sc, prob: h1 ? Math.max(0.85, h1.prob) : 0.95 };
        }
      }
      if (bestCand) {
        pushShared(kC, bestCand.aC, lbl, bestCand.prob, bestCand.sc, `Panini 2.3.37 Shared Sati-Saptami (${lbl} ★)`);
      }
    }

    // (3) Yogyata-Gated Shared KARMA across chained/coordinated Sakarmaka Kriyas (e.g. pustakaM krItvA paWati)
    const isChainKriya = kC === primaryMain || kn.krt_class_str === 'KTVA_LYAP' || kn.krt_class_str === 'TUMUN' || (hasCoord && kn.is_tinanta);
    if (!hasKarma && !satiSet.has(kC) && isChainKriya && kn.karmakatva_str === 'SAKARMAKA' && kn.abhihita_str === 'KARTA' && boundV2Karmas.length > 0) {
      let bestSharedK = null;
      for (const { fromK, aC } of boundV2Karmas) {
        if (fromK === kC) continue;
        const h1 = h1Map.get(`${kC}|${aC}|KARMA`);
        if (h1 && h1.prob >= 0.70 && (!bestSharedK || h1.sc > bestSharedK.sc)) {
          bestSharedK = { aC, sc: h1.sc, prob: h1.prob };
        }
      }
      if (bestSharedK) {
        pushShared(kC, bestSharedK.aC, 'KARMA', bestSharedK.prob, bestSharedK.sc, `v7 Yogyata Shared Karma (${Math.round(bestSharedK.prob * 100)}%)`);
      }
    }
  }

  // (4) v7.5 WS-3B: Non-V7 SHATRI/SHANAC (both Sakarmaka & Akarmaka!) SAMANADHIKARANA_SHARED_ENTITY (3.2.124)
  if (mainKartaC !== undefined) {
    const akNode = nodes[mainKartaC];
    for (let sC = 0; sC < nodes.length; sC++) {
      const sn = nodes[sC];
      if (!sn.is_tinanta && (sn.krt_class_str === 'SHATRI' || sn.krt_class_str === 'SHANAC') && sn.node_vibhakti !== 7) {
        const curOpt = chosenAsgn.get(sC);
        const alreadyAgreeingHead = curOpt && curOpt.kind === 'MOD' && curOpt.parent === mainKartaC;
        if (!alreadyAgreeingHead && akNode
            && sn.node_vibhakti === akNode.node_vibhakti
            && sn.node_vacana === akNode.node_vacana
            && sn.node_linga_used === akNode.node_linga_used) {
          pushShared(sC, mainKartaC, 'SAMANADHIKARANA_SHARED_ENTITY', 0.99, undefined, 'Panini 3.2.124 Shatri/Shanac Samanadhikarana');
        }
      }
    }
  }

  return sharedEdges;
}

function formatV7Output(rec, canonToOrig, selIdx, nodes, liveKriyas, mainKriyas, primaryMain, fixedEdges, chosenAsgn, optionsPerTok, h1Cnt, h2Cnt, usedH3, explanations) {
  const toks = rec.tokens || [];
  const edges = [];
  for (const fe of fixedEdges) {
    const sO = canonToOrig[fe.src], dO = canonToOrig[fe.dst];
    edges.push({
      src: sO, dst: dO,
      src_node_id: toks[sO]?.node_id, dst_node_id: toks[dO]?.node_id,
      src_deva: toks[sO]?.surface_deva || '', dst_deva: toks[dO]?.surface_deva || '',
      label: fe.label,
      vakya_rel: AI_LABEL_TO_VAKYA_REL[fe.label] || 'avyaya',
      arc_prob: 1.0,
      rel_prob: Number(fe.prob.toFixed(4)),
      paniniResolved: true,
    });
  }
  for (const [aC, v] of chosenAsgn.entries()) {
    if (v.kind === 'ROOT' || v.parent < 0) continue;
    const sO = canonToOrig[v.parent], dO = canonToOrig[aC];
    edges.push({
      src: sO, dst: dO,
      src_node_id: toks[sO]?.node_id, dst_node_id: toks[dO]?.node_id,
      src_deva: toks[sO]?.surface_deva || '', dst_deva: toks[dO]?.surface_deva || '',
      label: v.label,
      vakya_rel: AI_LABEL_TO_VAKYA_REL[v.label] || 'visheshana',
      arc_prob: Number(v.prob.toFixed(4)),
      rel_prob: Number(v.prob.toFixed(4)),
      v7_score: Number(v.sc.toFixed(4)),
      subRelation: v.subRelation,
      sutra: v.sutra,
      paniniResolved: true,
    });
  }
  // Stage 5: Unified Paninian Shared-Akanksha DAG Layer
  const sharedDagEdges = resolveSharedAkankshaSlots(nodes, liveKriyas, mainKriyas, primaryMain, fixedEdges, chosenAsgn, optionsPerTok, canonToOrig, toks);
  for (const se of sharedDagEdges) edges.push(se);
  edges.sort((a, b) => ((a.isSecondaryDag ? 1 : 0) - (b.isSecondaryDag ? 1 : 0)) || (a.src !== b.src ? a.src - b.src : a.dst - b.dst));

  const kartaSrcs = new Set(edges.filter(e => e.label === 'KARTA' || e.label === 'PRAYOJAKA_KARTA').map(e => e.src));
  const karmaSrcs = new Set(edges.filter(e => e.label === 'KARMA' || e.label === 'PRADHANA_KARMA' || e.label === 'GAUNA_KARMA').map(e => e.src));
  const adhyahara = [];
  for (const mkC of mainKriyas) {
    const mkO = canonToOrig[mkC];
    const kn = nodes[mkC];
    if (kn.is_tinanta) {
      if (kn.abhihita_str === 'KARTA' && (kn.purusha === 2 || kn.purusha === 3) && !kartaSrcs.has(mkO)) {
        adhyahara.push({ token_index: mkO, node_id: toks[mkO]?.node_id, surface_deva: toks[mkO]?.surface_deva, slot: 'DROPPED_KARTA', prob: 1.0 });
      } else if (kn.abhihita_str === 'KARMA' && kn.karmakatva_str !== 'AKARMAKA' && !karmaSrcs.has(mkO)) {
        adhyahara.push({ token_index: mkO, node_id: toks[mkO]?.node_id, surface_deva: toks[mkO]?.surface_deva, slot: 'DROPPED_KARMA', prob: 1.0 });
      }
    }
  }

  return {
    selected_candidates: selIdx.map((ci, ti) => ({
      token_index: ti,
      node_id: toks[ti]?.node_id,
      cand: toks[ti]?.candidates?.[ci] || toks[ti]?.candidates?.[0],
    })),
    edges,
    adhyahara,
    yogyata_explanations: explanations || [],
    samasa_predictions: [],
    v7_meta: { h1_pairs_scored: h1Cnt, h2_pairs_scored: h2Cnt, used_h3_reranker: usedH3 },
  };
}

// ============================================================================
// BROWSER CLIENT SINGLETON (Cache API + ORT-Web WASM with Web-INT8 Fallback)
// ============================================================================
async function fetchCachedBytes(url, onProgress) {
  if (typeof caches !== 'undefined') {
    try {
      const cache = await caches.open(V7_CACHE_NAME);
      const cached = await cache.match(url);
      if (cached) {
        if (onProgress) onProgress(100, true);
        return new Uint8Array(await cached.arrayBuffer());
      }
    } catch (_) {}
  }
  const resp = await fetch(url);
  if (!resp.ok) throw new Error(`HTTP ${resp.status} fetching ${url}`);
  const total = Number(resp.headers.get('content-length') || 0);
  if (!resp.body || !total) {
    const buf = new Uint8Array(await resp.arrayBuffer());
    if (onProgress) onProgress(100, false, buf.byteLength, buf.byteLength);
    try {
      if (typeof caches !== 'undefined') {
        const cache = await caches.open(V7_CACHE_NAME);
        await cache.put(url, new Response(buf, { headers: { 'Content-Type': 'application/octet-stream' } }));
      }
    } catch (_) {}
    return buf;
  }
  const reader = resp.body.getReader();
  const chunks = [];
  let loaded = 0;
  while (true) {
    const { done, value } = await reader.read();
    if (done) break;
    chunks.push(value);
    loaded += value.byteLength;
    if (onProgress) onProgress(Math.min(99, Math.round((loaded / total) * 100)), false, loaded, total);
  }
  const out = new Uint8Array(loaded);
  let off = 0;
  for (const ch of chunks) { out.set(ch, off); off += ch.byteLength; }
  if (onProgress) onProgress(100, false, loaded, total);
  try {
    if (typeof caches !== 'undefined') {
      const cache = await caches.open(V7_CACHE_NAME);
      await cache.put(url, new Response(out, { headers: { 'Content-Type': 'application/octet-stream' } }));
    }
  } catch (_) {}
  return out;
}

export const PaniniGraphV7Client = {
  ort: null,
  session: null,
  dVocab: null,
  pVocab: null,
  amarakoshaMap: null,
  dhatuMeta: null,
  koshaFixedLinga: null,
  ready: false,
  loading: false,
  cachedLocally: false,
  activeVariant: 'int8',
  lastError: null,
  version: V7_MODEL_VERSION,

  async purgeStaleCaches({ includeActive = false } = {}) {
    if (typeof caches === 'undefined') return [];
    try {
      const keys = await caches.keys();
      const deleted = [];
      for (const k of keys) {
        if (k.startsWith('paninigraph-') && (includeActive || k !== V7_CACHE_NAME)) {
          await caches.delete(k);
          deleted.push(k);
        }
      }
      if (includeActive) this.cachedLocally = false;
      return deleted;
    } catch (_) {
      return [];
    }
  },

  async checkCached() {
    if (typeof caches === 'undefined') return false;
    try {
      await this.purgeStaleCaches({ includeActive: false });
      const cache = await caches.open(V7_CACHE_NAME);
      const m1 = await cache.match(`${V7_HF_BASE}/paninigraph_v7_yogyata_int8.onnx`);
      const m2 = await cache.match(`${V7_HF_BASE}/paninigraph_v7_yogyata_web_int8.onnx`);
      this.cachedLocally = Boolean(m1 || m2);
      return this.cachedLocally;
    } catch (_) {
      return false;
    }
  },

  async load(onStatus = () => {}) {
    if (this.ready) return true;
    if (this.loading) return false;
    this.loading = true;
    this.lastError = null;
    try {
      onStatus('Loading ONNX Runtime Web (WASM)…');
      const ort = await import(ORT_CDN);
      ort.env.wasm.wasmPaths = ORT_WASM_DIR;
      ort.env.wasm.numThreads = 1;
      this.ort = ort;

      onStatus('Fetching v7.6 vocabs, Amarakosha 28.3k (403/403 audited), Kosha fixed-linga 76.5k & Dhatu metadata…');
      const [dBytes, pBytes, amBytes, dmBytes] = await Promise.all([
        fetchCachedBytes(`${V7_HF_BASE}/dhatu_vocab.json`),
        fetchCachedBytes(`${V7_HF_BASE}/prat_vocab.json`),
        fetchCachedBytes(`${V7_HF_BASE}/amarakosha_ontology.json`),
        fetchCachedBytes(`${V7_HF_BASE}/v7_dhatu_meta.json`),
      ]);
      const td = new TextDecoder();
      this.dVocab = JSON.parse(td.decode(dBytes));
      this.pVocab = JSON.parse(td.decode(pBytes));
      this.amarakoshaMap = JSON.parse(td.decode(amBytes));
      this.dhatuMeta = JSON.parse(td.decode(dmBytes));
      // v7.6: Universal Kosha fixed-gender table for dynamic 2.2.24 Bahuvrihi detection (optional; static fallback)
      try {
        this.koshaFixedLinga = JSON.parse(td.decode(await fetchCachedBytes(`${V7_HF_BASE}/v7_kosha_fixed_linga.json`)));
      } catch (_) {
        this.koshaFixedLinga = null;
      }

      onStatus('Fetching PaniniGraph v7.6 Yogyata ONNX (34.70 MB)…');
      const int8Url = `${V7_HF_BASE}/paninigraph_v7_yogyata_int8.onnx`;
      const webUrl = `${V7_HF_BASE}/paninigraph_v7_yogyata_web_int8.onnx`;
      let bytes = await fetchCachedBytes(int8Url, (pct, fromCache, loaded, total) => {
        if (fromCache) onStatus('Loading PaniniGraph v7.6 from local cache…');
        else if (total) onStatus(`Downloading PaniniGraph v7.6… ${(loaded / 1e6).toFixed(1)} / ${(total / 1e6).toFixed(1)} MB (${pct}%)`);
      });
      try {
        this.session = await ort.InferenceSession.create(bytes, {
          executionProviders: ['wasm'],
          graphOptimizationLevel: 'basic',
        });
        this.activeVariant = 'int8';
      } catch (_) {
        onStatus('Switching to WASM-safe PaniniGraph v7.6 Web-INT8 (44.97 MB)…');
        bytes = await fetchCachedBytes(webUrl, (pct, fromCache, loaded, total) => {
          if (fromCache) onStatus('Loading v7.6 Web-INT8 from local cache…');
          else if (total) onStatus(`Downloading v7.6 Web-INT8… ${(loaded / 1e6).toFixed(1)} / ${(total / 1e6).toFixed(1)} MB (${pct}%)`);
        });
        this.session = await ort.InferenceSession.create(bytes, {
          executionProviders: ['wasm'],
          graphOptimizationLevel: 'basic',
        });
        this.activeVariant = 'web_int8';
      }
      this.ready = true;
      this.cachedLocally = true;
      onStatus(`✓ PaniniGraph v7.6 Ready (${this.activeVariant === 'web_int8' ? 'Web-INT8 44.97 MB' : 'INT8 34.70 MB'} • 0% Order Drop)`);
      return true;
    } catch (err) {
      this.lastError = err?.message || String(err);
      throw err;
    } finally {
      this.loading = false;
    }
  },

  async runOnGraph(graph, PaniniEngine) {
    if (!this.ready || !this.session) throw new Error('PaniniGraph v7.6 not loaded yet');
    const ort = this.ort;
    const rec = buildVakyaRecordFromGraph(graph, PaniniEngine);
    const t0 = performance.now();

    const runNeuralFn = async (d) => {
      const feeds = {
        node_pada_kind: new ort.Tensor('int64', d.node_pada_kind, [d.N]),
        node_dhatu_id: new ort.Tensor('int64', d.node_dhatu_id, [d.N]),
        node_upasarga_ids: new ort.Tensor('int64', d.node_upasarga_ids, [d.N, 3]),
        node_sanadi_id: new ort.Tensor('int64', d.node_sanadi_id, [d.N]),
        node_karmakatva_id: new ort.Tensor('int64', d.node_karmakatva_id, [d.N]),
        node_abhihita_id: new ort.Tensor('int64', d.node_abhihita_id, [d.N]),
        node_krt_class_id: new ort.Tensor('int64', d.node_krt_class_id, [d.N]),
        node_prat_id: new ort.Tensor('int64', d.node_prat_id, [d.N]),
        node_compound_tail_id: new ort.Tensor('int64', d.node_compound_tail_id, [d.N]),
        node_char_ids: new ort.Tensor('int64', d.node_char_ids, [d.N, MAX_CHARS]),
        node_ont_mh: new ort.Tensor('float32', d.node_ont_mh, [d.N, ONTOLOGY_LIST.length]),
        node_vritti_flags: new ort.Tensor('float32', d.node_vritti_flags, [d.N, 4]),
        node_linga_base: new ort.Tensor('int64', d.node_linga_base, [d.N]),
        node_linga_used: new ort.Tensor('int64', d.node_linga_used, [d.N]),
        node_vibhakti: new ort.Tensor('int64', d.node_vibhakti, [d.N]),
        node_vacana: new ort.Tensor('int64', d.node_vacana, [d.N]),
        kriya_mask: new ort.Tensor('bool', d.kriya_mask, [d.N]),
        h1_kriya_idx: new ort.Tensor('int64', d.h1_kriya_idx, [d.P1]),
        h1_arg_idx: new ort.Tensor('int64', d.h1_arg_idx, [d.P1]),
        h1_role_id: new ort.Tensor('int64', d.h1_role_id, [d.P1]),
        h2_head_idx: new ort.Tensor('int64', d.h2_head_idx, [d.P2]),
        h2_mod_idx: new ort.Tensor('int64', d.h2_mod_idx, [d.P2]),
        h2_compat_flags: new ort.Tensor('float32', d.h2_compat_flags, [d.P2, 8]),
        h3_kriya_idx: new ort.Tensor('int64', d.h3_kriya_idx, [d.C, d.M]),
        h3_arg_idx: new ort.Tensor('int64', d.h3_arg_idx, [d.C, d.M, d.S]),
        h3_role_id: new ort.Tensor('int64', d.h3_role_id, [d.C, d.M, d.S]),
        h3_slot_mask: new ort.Tensor('bool', d.h3_slot_mask, [d.C, d.M, d.S]),
        h3_clause_mask: new ort.Tensor('bool', d.h3_clause_mask, [d.C, d.M]),
      };
      const out = await this.session.run(feeds);
      return {
        h1_yogyata_logit: out.h1_yogyata_logit.data,
        h1_role_logits: out.h1_role_logits.data,
        h2_attach_logit: out.h2_attach_logit.data,
        h2_mod_rel_logits: out.h2_mod_rel_logits.data,
        h3_coherence_logits: out.h3_coherence_logits.data,
      };
    };

    const decoded = await solvePaninianV7(rec, {
      dVocab: this.dVocab,
      pVocab: this.pVocab,
      ontMap: this.amarakoshaMap,
      dhatuMeta: this.dhatuMeta,
      koshaFixedLinga: this.koshaFixedLinga,
    }, runNeuralFn, { mode: 'full', lambdaH3: 0.85 });

    decoded.latency_ms = Math.round((performance.now() - t0) * 10) / 10;
    decoded.record = rec;
    decoded.adhyahara_predictions = decoded.adhyahara || [];
    return decoded;
  },
};

/**
 * Apply PaniniGraph v7.0's globally solved, Paninian-legal assignment directly onto a /vakya/ graph.
 * Unlike v6 (which needed heavy defensive confidence gating because raw neural arcs could violate
 * Paninian case/valency rules), v7's edges are ALREADY guaranteed Paninian-legal, cycle-free, and
 * Akanksha-complete — we preserve /vakya/'s canonical UI edge conventions (samanadhikarana direction,
 * upapada edges, shared Karta propagation) and verify every change with Vidyut recompilation!
 */
export function applyV7PredictionToGraph(graph, v7Result, recompileFn) {
  if (!graph || !v7Result || !v7Result.edges?.length) return { applied: 0, changes: [] };
  const nodeById = new Map(graph.nodes.map(n => [n.id, n]));
  const changes = [];
  let applied = 0;

  // Preserve Upapada-governed edges and shared Karta edges
  const upapadaDsts = new Set(graph.edges.filter(e => e.relation === 'upapada').map(e => e.targetId));
  const newEdges = [];
  const handledDsts = new Set();

  // Keep existing Upapada & Mahavakya ext:samuccaya spine edges verbatim
  for (const e of graph.edges) {
    if (e.relation === 'upapada') {
      newEdges.push({ ...e });
      handledDsts.add(e.targetId);
    } else if (e.relation === 'ext:samuccaya') {
      newEdges.push({ ...e });
    }
  }

  for (const aiE of v7Result.edges) {
    const sId = aiE.src_node_id;
    const dId = aiE.dst_node_id;
    if (!sId || !dId || sId === dId) continue;
    const srcNode = nodeById.get(sId);
    const dstNode = nodeById.get(dId);
    if (!srcNode || !dstNode) continue;
    if (handledDsts.has(dId) && !aiE.isSecondaryDag) continue;

    // Canonical /vakya/ direction for visheshana-Kridanta (apahartAraM, dAtAraM, paWan, piban, hasantI):
    // ONLY when srcNode is an ENTITY (e.g. SrIrAmaM, bAlikA), /vakya/ draws: Kridanta --[samanadhikarana]--> HeadNoun!
    // When srcNode is a KRIYA (e.g. asti -> racayitA VIDHEYA_VISHESHANA), keep asti --[visheshana]--> racayitA!
    const isVishKrtDst = srcNode.role === 'entity' && dstNode.role === 'kriya'
      && ['vish_shatr', 'vish_shanach', 'vish_trch', 'vish_nvul'].includes(dstNode.manifestMode);
    if (isVishKrtDst && ['VISHESHANA_ATTRIBUTIVE', 'VIDHEYA_VISHESHANA', 'APPOSITION', 'SAMANADHIKARANA_SHARED_ENTITY'].includes(aiE.label)) {
      const prev = graph.edges.find(e => e.sourceId === dId && e.relation === 'samanadhikarana');
      newEdges.push({
        sourceId: dId,
        targetId: sId,
        relation: 'samanadhikarana',
        isAbhihita: false,
        aiVerified: true,
        aiConfidence: aiE.rel_prob,
        reason: `v7 Samarthya (${aiE.label} ${Math.round(aiE.rel_prob * 100)}%)`,
      });
      if (!aiE.isSecondaryDag) handledDsts.add(dId);
      if (!prev || prev.targetId !== sId) {
        applied++;
        changes.push(`v7 Samarthya: ${dstNode.surface} --[samanadhikarana]--> ${srcNode.surface}`);
      }
      continue;
    }

    const AI_LABEL_TO_SUBREL = {
      GAUNA_KARMA: 'gauna',
      PRADHANA_KARMA: 'pradhana',
      VIDHEYA_KARMA: 'vidheya',
      VIDHEYA_VISHESHANA: 'vidheya',
      VISHESHANA_ATTRIBUTIVE: 'bhedaka',
      SHESHA_SHASHTHI_SVASVAMI: 'sva_svami',
      NIRDHARANA_SHASHTHI: 'nirdharana',
      NIRDHARANA_SAPTAMI: 'nirdharana',
      ADHIKARANA_VAISHAYIKA: 'vaishayika',
      ADHIKARANA_AUPASHLESHIKA: 'aupashleshika',
      ADHIKARANA_ABHIVYAPAKA: 'abhivyapaka',
      KALA_ADHIKARANA: 'kala_adhva',
      ADHVA_ADHIKARANA: 'kala_adhva',
      KARANA_ANGAVIKARA: 'angavikara',
      ANADARA_SHASHTHI: 'anadara',
    };
    let rel = AI_LABEL_TO_VAKYA_REL[aiE.label] || 'visheshana';
    let subRel = aiE.subRelation || AI_LABEL_TO_SUBREL[aiE.label] || undefined;
    if (rel === 'samanadhikarana' && srcNode.role !== 'kriya') {
      rel = 'visheshana';
      subRel = subRel || 'samana_adhikarana';
    }
    const isSubKriya = srcNode.role === 'kriya' && ['sub_ktva', 'sub_lyap', 'sub_tumun'].includes(srcNode.manifestMode);
    const isSatiSrc = srcNode.role === 'kriya' && String(srcNode.manifestMode || '').startsWith('sati_');
    const selDstEntry = (v7Result.selected_candidates || []).find(sc => sc?.node_id === dId);
    const dstCandIdx = (typeof selDstEntry?.cand?._vakyaCandIdx === 'number' && selDstEntry.cand._vakyaCandIdx >= 0)
      ? selDstEntry.cand._vakyaCandIdx
      : (dstNode.selectedCandidateIdx ?? 0);
    const dstVib0 = dstNode.role === 'entity' ? dstNode.candidates?.[dstCandIdx]?.vibhakti : undefined;
    // v7.5 Paninian Fix: In Karmani passive of Dvikarmaka verbs (SizyeRa guruH praSnaM pfcCyate),
    // ONLY the V1 Karma (dstVib0 === 0, e.g. guruH) is @abhihita — NEVER V2 Anukta Karma (praSnam) or VIDHEYA_KARMA!
    const abhiVibOk = (dstVib0 === undefined) || (dstVib0 === (isSatiSrc ? 6 : 0));
    const isAbh = !isSubKriya && abhiVibOk && aiE.label !== 'VIDHEYA_KARMA' && (
      (rel === 'karta' && srcNode.role === 'kriya' && !['tin_karmani', 'tin_bhave', 'krt_kta', 'krt_tavyat', 'krt_aniyar', 'sati_kta_karma'].includes(srcNode.manifestMode))
      || (rel === 'karma' && srcNode.role === 'kriya' && ['tin_karmani', 'krt_kta', 'krt_tavyat', 'krt_aniyar', 'sati_kta_karma'].includes(srcNode.manifestMode))
    );
    newEdges.push({
      sourceId: sId,
      targetId: dId,
      relation: rel,
      isAbhihita: isAbh,
      isSecondaryDag: Boolean(aiE.isSecondaryDag),
      subRelation: subRel,
      sutra: aiE.sutra || undefined,
      aiVerified: true,
      aiConfidence: aiE.rel_prob,
      v7Score: aiE.v7_score,
      reason: aiE.isSecondaryDag
        ? (aiE.sharedReason || `Shared Akanksha (${aiE.label})`)
        : `PaniniGraph v7.6 (${aiE.label}${aiE.sutra ? ` ${aiE.sutra}` : ''}${aiE.v7_score !== undefined ? `, yogyata=${aiE.v7_score}` : ''})`,
    });
    if (!aiE.isSecondaryDag) handledDsts.add(dId);
    const oldExact = graph.edges.find(e => e.targetId === dId && e.sourceId === sId && e.relation === rel);
    if (!oldExact) {
      applied++;
      changes.push(`v7 Yogyata: ${srcNode.surface} --[${rel}]--> ${dstNode.surface}`);
    }
  }

  // Sync v7.4 Paninian morph & Shadow V5/V6 candidate selection onto entity nodes (preserving recompilation!)
  const oldEdges = graph.edges;
  graph.edges = newEdges;
  const savedCandIdx = new Map();
  for (const sc of (v7Result.selected_candidates || [])) {
    const nd = sc?.node_id ? nodeById.get(sc.node_id) : null;
    const newCi = sc?.cand?._vakyaCandIdx;
    if (nd && nd.role === 'entity' && !nd.userOverriddenMorph && typeof newCi === 'number' && newCi >= 0 && nd.candidates?.[newCi]) {
      if (nd.selectedCandidateIdx !== newCi) {
        savedCandIdx.set(nd, nd.selectedCandidateIdx);
        nd.selectedCandidateIdx = newCi;
      }
    }
  }
  if (typeof recompileFn === 'function') {
    try {
      let rc = recompileFn(graph);
      if (savedCandIdx.size) {
        const newMatched = rc?.validation?.matched ?? 0;
        for (const [nd, oldCi] of savedCandIdx.entries()) nd.selectedCandidateIdx = oldCi;
        const rcOld = recompileFn(graph);
        const oldMatched = rcOld?.validation?.matched ?? 0;
        if (newMatched >= oldMatched) {
          for (const sc of (v7Result.selected_candidates || [])) {
            const nd = sc?.node_id ? nodeById.get(sc.node_id) : null;
            const newCi = sc?.cand?._vakyaCandIdx;
            if (nd && savedCandIdx.has(nd) && typeof newCi === 'number') nd.selectedCandidateIdx = newCi;
          }
          rc = recompileFn(graph);
        } else {
          rc = rcOld;
        }
      }
      // Sanity check: never drop all edges
      if (!newEdges.length && oldEdges.length) graph.edges = oldEdges;
      return { applied, guarded: 0, log: changes, changes, recompile: rc };
    } catch (_) {
      for (const [nd, oldCi] of savedCandIdx.entries()) nd.selectedCandidateIdx = oldCi;
      graph.edges = oldEdges;
      return { applied: 0, guarded: 1, log: ['Reverted on recompile error'], changes: ['Reverted on recompile error'] };
    }
  }
  return { applied, guarded: 0, log: changes, changes };
}

export { buildVakyaRecordFromGraph, applyAIPredictionToGraph };

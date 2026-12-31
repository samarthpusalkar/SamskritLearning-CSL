/**
 * PaniniGraph-70M v5.0 Browser Client (Dual Main+Samasa ONNX + PaninianConstraintDecoder)
 * ============================================================================================
 * Runs CodeIsAbstract/PaniniGraph-70M v5.0 (83 MB INT8 ONNX + optional 24.5 MB Samasa CKY ONNX,
 * with automatic MatMul+Gemm Web-INT8 fallback for WASM/WebGPU browsers) 100% client-side.
 *
 * Includes full JS port of:
 *   - featurizeVakyaRecord (20 Main ONNX tensors, MAX_TOKS=64 + 9 Samasa ONNX tensors + O1..O14 ontology)
 *   - Chu-Liu-Edmonds cycle-free Maximum Spanning Arborescence + secondary DAG bridges
 *   - v5.0 PaninianConstraintDecoder (INV-01..24, Passive V2 syncretism guard, GAP-7 Rules A & B,
 *     REQ-2a/2b/2d guards, GAP-V5-A double Sati-Saptami V7 attachment, GAP-V5-B Karmani DROPPED_KARMA,
 *     Samasa Macro->Case INV-20..22 mask, 1.4.105 Adhyahara, Ambiguity Chips)
 */

import { PaniniEngine as DefaultPaniniEngine, devaToSlp1, isDevanagari } from '../panini/engine.js?v=20261230a';

export const HF_REPO_BASE = 'https://huggingface.co/CodeIsAbstract/PaniniGraph-70M/resolve/main';
export const MODEL_VERSION = 'v6.0';
const CACHE_NAME = 'paninigraph-70m-v6';
const ORT_CDN = 'https://cdn.jsdelivr.net/npm/onnxruntime-web@1.20.1/dist/ort.min.mjs';
const ORT_WASM_DIR = 'https://cdn.jsdelivr.net/npm/onnxruntime-web@1.20.1/dist/';

const MAX_TOKS = 64;
const MAX_CANDS = 8;
const MAX_CHARS = 20;
const MAX_COMPS = 8;

export const SAMASA_MACRO_LIST = [
  'AVYAYIBHAVA', 'TATPURUSHA_VIBHAKTI', 'KARMADHARAYA', 'DVIGU',
  'UPAPADA_TATPURUSHA', 'MADHYAMAPADALOPI', 'NAN_TATPURUSHA', 'PRADI_TATPURUSHA',
  'BAHUVRIHI', 'DVANDVA_ITARETARA', 'DVANDVA_SAMAHARA', 'EKASHESHA',
];
export const SAMASA_CASE_LIST = ['V1_SAMANADHIKARANA', 'V2', 'V3', 'V4', 'V5', 'V6', 'V7', 'AVYAYA_SENSE'];
const SAMASA_MACRO_ALLOWED_CASES = {
  AVYAYIBHAVA: new Set(['AVYAYA_SENSE']),
  KARMADHARAYA: new Set(['V1_SAMANADHIKARANA']),
  DVIGU: new Set(['V1_SAMANADHIKARANA']),
  NAN_TATPURUSHA: new Set(['V1_SAMANADHIKARANA']),
  PRADI_TATPURUSHA: new Set(['V1_SAMANADHIKARANA']),
  MADHYAMAPADALOPI: new Set(['V1_SAMANADHIKARANA']),
  DVANDVA_ITARETARA: new Set(['V1_SAMANADHIKARANA']),
  DVANDVA_SAMAHARA: new Set(['V1_SAMANADHIKARANA']),
  EKASHESHA: new Set(['V1_SAMANADHIKARANA']),
  TATPURUSHA_VIBHAKTI: new Set(['V2', 'V3', 'V4', 'V5', 'V6', 'V7']),
  UPAPADA_TATPURUSHA: new Set(['V2', 'V3', 'V4', 'V5', 'V6', 'V7']),
  BAHUVRIHI: new Set(['V1_SAMANADHIKARANA', 'V2', 'V3', 'V4', 'V5', 'V6', 'V7']),
};

export const ONTOLOGY_LIST = [
  'O1_HUMAN_DEVA', 'O2_ANIMAL_PRANI', 'O3_PLANT_NATURAL', 'O4_BODY_PART',
  'O5_TOOL_WEAPON_ARTIFACT', 'O6_PLACE_SPACE', 'O7_TIME_KALA', 'O8_PATH_ADHVA',
  'O9_SUBSTANCE_DRAVYA', 'O10_QUALITY_GUNA', 'O11_ACTION_BHAVA',
  'O12_KNOWLEDGE_SPEECH', 'O13_ABSTRACT_VALUE_GOAL', 'O14_NUMBER_MEASURE',
];
const ONTOLOGY_TO_ID = Object.fromEntries(ONTOLOGY_LIST.map((k, i) => [k, i]));

const UPASARGA_LIST = [
  '<PAD>', 'pra', 'parA', 'apa', 'sam', 'anu', 'ava', 'nis', 'nir', 'dus', 'dur',
  'vi', 'A', 'AN', 'ni', 'aDi', 'api', 'ati', 'su', 'ud', 'ut', 'aBi', 'prati', 'pari', 'upa',
];
const UPASARGA_TO_ID = Object.fromEntries(UPASARGA_LIST.map((k, i) => [k, i]));

const REGISTER_TO_ID = {
  '<UNK>': 0, PROSE_KATHA: 1, ITIHASA_PURANA: 2, KAVYA_VERSE: 3,
  SHASTRA_BHASHYA: 4, ARSHA_EPIC: 5, SUTRA_BRIEF: 6, OTHER: 7,
};
const LAKARA_TO_ID = {
  '<NA>': 0, LAT: 1, LIT: 2, LUT: 3, LRT: 4, LOT: 5, LAN: 6, VIDHILIN: 7, ASHIRLIN: 8, LUN: 9, LRN: 10,
};
const LINGA_BASE_TO_ID = { '<NA>': 0, M: 1, F: 2, N: 3, TRI: 4, AVY: 5, NITYA_M: 6, NITYA_F: 7, NITYA_N: 8 };
const LINGA_USED_TO_ID = { '<NA>': 0, M: 1, F: 2, N: 3, AVY: 4 };
const KARMAKATVA_TO_ID = { '<NA>': 0, AKARMAKA: 1, SAKARMAKA: 2, DVIKARMAKA: 3 };
const ABHIHITA_TO_ID = { '<NA>': 0, KARTA: 1, KARMA: 2, BHAVA: 3 };
const SANADI_TO_ID = { '<NA>': 0, nic: 1, san: 2, yan: 3, yanluk: 4, kyac: 5, kyan: 6, kamac: 7 };
const KRT_CLASS_TO_ID = {
  '<NA>': 0, NONE_TINANTA: 1, KTA: 2, KTAVATU: 3, SHATRI: 4, SHANAC: 5,
  KTVA_LYAP: 6, TUMUN: 7, KRITYA_TAVYAT_ANIYAR_YAT: 8, TRIN_NVUL: 9, LYUT_GHAN_KTIN: 10, OTHER_KRIT: 11,
};

export const EDGE_LABELS = [
  'NO_EDGE',
  'KARTA', 'PRAYOJAKA_KARTA', 'PRAYOJYA_KARTA', 'KARMA', 'PRADHANA_KARMA', 'GAUNA_KARMA',
  'KARANA', 'SAMPRADANA', 'APADANA',
  'ADHIKARANA_AUPASHLESHIKA', 'ADHIKARANA_VAISHAYIKA', 'ADHIKARANA_ABHIVYAPAKA',
  'SHESHA_SHASHTHI_SVASVAMI', 'SHESHA_SHASHTHI_AVAYAVA', 'SHESHA_SHASHTHI_JANYAJANAKA',
  'SHESHA_SHASHTHI_VIKARA', 'SHESHA_SHASHTHI_OTHER', 'UPAPADA_VIBHAKTI', 'HETU',
  'TADARTHYA_PRAYOJANA', 'KRIYA_VISHESHANA', 'ATYANTASAMYOGA_KALA_ADHVA', 'APAVARGA',
  'SAHAYUKTA', 'ANGAVIKARA', 'ITTHAMBHUTA_LAKSHANA', 'NIRDHARANA', 'ANADARA',
  'SATI_SAPTAMI_FRAME', 'NIMITTA',
  'KRIYA_SUBORDINATION_PURVAKALA', 'KRIYA_SUBORDINATION_HETU_TUMUN', 'KRIYA_SUBORDINATION_SAMAKALA',
  'NEGATION_PRASAJYA', 'NEGATION_PARYUDASA', 'PARTICLE_FOCUS', 'COORDINATION_CA_VA', 'QUOTATION_ITI',
  'VISHESHANA_ATTRIBUTIVE', 'VIDHEYA_VISHESHANA', 'VIDHEYA_KARMA',
  'APPOSITION', 'SAMANADHIKARANA_SHARED_ENTITY',
];
const EDGE_LABEL_TO_ID = Object.fromEntries(EDGE_LABELS.map((k, i) => [k, i]));
export const ADHYAHARA_LIST = ['NONE', 'DROPPED_KARTA', 'DROPPED_KARMA', 'DROPPED_COPULA'];

const VIBHAKTI_ALLOWED_KARAKAS = {
  0: new Set(['KRIYA_SUBORDINATION_PURVAKALA', 'KRIYA_SUBORDINATION_HETU_TUMUN', 'KRIYA_SUBORDINATION_SAMAKALA',
    'NEGATION_PRASAJYA', 'NEGATION_PARYUDASA', 'PARTICLE_FOCUS', 'COORDINATION_CA_VA',
    'QUOTATION_ITI', 'UPAPADA_VIBHAKTI', 'KRIYA_VISHESHANA', 'VISHESHANA_ATTRIBUTIVE']),
  1: new Set(['KARTA', 'PRAYOJAKA_KARTA', 'KARMA', 'PRADHANA_KARMA', 'VISHESHANA_ATTRIBUTIVE',
    'VIDHEYA_VISHESHANA', 'APPOSITION', 'SAMANADHIKARANA_SHARED_ENTITY',
    'COORDINATION_CA_VA', 'UPAPADA_VIBHAKTI', 'PARTICLE_FOCUS']),
  2: new Set(['KARMA', 'PRADHANA_KARMA', 'GAUNA_KARMA', 'PRAYOJYA_KARTA', 'KRIYA_VISHESHANA',
    'ATYANTASAMYOGA_KALA_ADHVA', 'UPAPADA_VIBHAKTI', 'VISHESHANA_ATTRIBUTIVE',
    'VIDHEYA_KARMA', 'APPOSITION', 'SAMANADHIKARANA_SHARED_ENTITY', 'COORDINATION_CA_VA', 'VIDHEYA_VISHESHANA']),
  3: new Set(['KARTA', 'KARANA', 'HETU', 'APAVARGA', 'SAHAYUKTA', 'ANGAVIKARA',
    'ITTHAMBHUTA_LAKSHANA', 'UPAPADA_VIBHAKTI', 'VISHESHANA_ATTRIBUTIVE',
    'APPOSITION', 'COORDINATION_CA_VA', 'KRIYA_VISHESHANA']),
  4: new Set(['SAMPRADANA', 'TADARTHYA_PRAYOJANA', 'UPAPADA_VIBHAKTI', 'VISHESHANA_ATTRIBUTIVE',
    'APPOSITION', 'COORDINATION_CA_VA']),
  5: new Set(['APADANA', 'HETU', 'UPAPADA_VIBHAKTI', 'NIRDHARANA', 'VISHESHANA_ATTRIBUTIVE',
    'APPOSITION', 'COORDINATION_CA_VA']),
  6: new Set(['KARTA', 'KARMA', 'SHESHA_SHASHTHI_SVASVAMI', 'SHESHA_SHASHTHI_AVAYAVA',
    'SHESHA_SHASHTHI_JANYAJANAKA', 'SHESHA_SHASHTHI_VIKARA', 'SHESHA_SHASHTHI_OTHER',
    'NIRDHARANA', 'ANADARA', 'UPAPADA_VIBHAKTI', 'VISHESHANA_ATTRIBUTIVE', 'APPOSITION', 'COORDINATION_CA_VA']),
  7: new Set(['ADHIKARANA_AUPASHLESHIKA', 'ADHIKARANA_VAISHAYIKA', 'ADHIKARANA_ABHIVYAPAKA',
    'SATI_SAPTAMI_FRAME', 'NIMITTA', 'NIRDHARANA', 'ANADARA', 'UPAPADA_VIBHAKTI',
    'VISHESHANA_ATTRIBUTIVE', 'APPOSITION', 'COORDINATION_CA_VA']),
  8: new Set(['UPAPADA_VIBHAKTI', 'VISHESHANA_ATTRIBUTIVE', 'APPOSITION', 'PARTICLE_FOCUS', 'COORDINATION_CA_VA']),
};

// Map 44 Paninian AI labels -> /vakya/ RELATIONS keys
export const AI_LABEL_TO_VAKYA_REL = {
  KARTA: 'karta',
  PRAYOJAKA_KARTA: 'karta',
  PRAYOJYA_KARTA: 'karma',
  KARMA: 'karma',
  PRADHANA_KARMA: 'karma',
  GAUNA_KARMA: 'karma',
  KARANA: 'karana',
  SAMPRADANA: 'sampradana',
  APADANA: 'apadana',
  ADHIKARANA_AUPASHLESHIKA: 'adhikarana',
  ADHIKARANA_VAISHAYIKA: 'adhikarana',
  ADHIKARANA_ABHIVYAPAKA: 'adhikarana',
  SHESHA_SHASHTHI_SVASVAMI: 'sambandha',
  SHESHA_SHASHTHI_AVAYAVA: 'sambandha',
  SHESHA_SHASHTHI_JANYAJANAKA: 'sambandha',
  SHESHA_SHASHTHI_VIKARA: 'sambandha',
  SHESHA_SHASHTHI_OTHER: 'sambandha',
  UPAPADA_VIBHAKTI: 'upapada',
  SAMBODHANA: 'sambodhana',
  HETU: 'hetu',
  TADARTHYA_PRAYOJANA: 'prayojana',
  KRIYA_VISHESHANA: 'kriyavisheshana',
  ATYANTASAMYOGA_KALA_ADHVA: 'adhikarana',
  APAVARGA: 'adhikarana',
  SAHAYUKTA: 'karana',
  ANGAVIKARA: 'karana',
  ITTHAMBHUTA_LAKSHANA: 'karana',
  NIRDHARANA: 'sambandha',
  ANADARA: 'sambandha',
  SATI_SAPTAMI_FRAME: 'bhavalakshana',
  NIMITTA: 'prayojana',
  KRIYA_SUBORDINATION_PURVAKALA: 'purvakala',
  KRIYA_SUBORDINATION_HETU_TUMUN: 'prayojana',
  KRIYA_SUBORDINATION_SAMAKALA: 'visheshana',
  NEGATION_PRASAJYA: 'avyaya',
  NEGATION_PARYUDASA: 'avyaya',
  PARTICLE_FOCUS: 'avyaya',
  COORDINATION_CA_VA: 'avyaya',
  QUOTATION_ITI: 'avyaya',
  VISHESHANA_ATTRIBUTIVE: 'visheshana',
  VIDHEYA_VISHESHANA: 'visheshana',
  VIDHEYA_KARMA: 'karma',
  APPOSITION: 'visheshana',
  SAMANADHIKARANA_SHARED_ENTITY: 'samanadhikarana',
};

// Lightweight Amarakosha/gloss -> O1..O14 ontology mapper for client-side inference
const ONT_LEXICON_OVERRIDES = {
  rAma: ['O1_HUMAN_DEVA'], SrIrAma: ['O1_HUMAN_DEVA'], sItA: ['O1_HUMAN_DEVA'],
  rAvaRa: ['O1_HUMAN_DEVA'], kfzRa: ['O1_HUMAN_DEVA'], daSaraTa: ['O1_HUMAN_DEVA'],
  mahArAja: ['O1_HUMAN_DEVA'], rAjan: ['O1_HUMAN_DEVA'], fzi: ['O1_HUMAN_DEVA'],
  aDyApaka: ['O1_HUMAN_DEVA'], bAlaka: ['O1_HUMAN_DEVA'], guru: ['O1_HUMAN_DEVA'],
  deva: ['O1_HUMAN_DEVA'], nara: ['O1_HUMAN_DEVA'], puruza: ['O1_HUMAN_DEVA'],
  go: ['O2_ANIMAL_PRANI'], aSva: ['O2_ANIMAL_PRANI'], gaja: ['O2_ANIMAL_PRANI'],
  vfkza: ['O3_PLANT_NATURAL'], utpala: ['O3_PLANT_NATURAL'], Pala: ['O3_PLANT_NATURAL', 'O9_SUBSTANCE_DRAVYA'],
  bARa: ['O5_TOOL_WEAPON_ARTIFACT'], asi: ['O5_TOOL_WEAPON_ARTIFACT'], SilA: ['O9_SUBSTANCE_DRAVYA', 'O5_TOOL_WEAPON_ARTIFACT'],
  nagara: ['O6_PLACE_SPACE'], grAma: ['O6_PLACE_SPACE'], vana: ['O6_PLACE_SPACE'],
  devAlaya: ['O6_PLACE_SPACE'], vidyAlaya: ['O6_PLACE_SPACE'], svarga: ['O6_PLACE_SPACE'],
  kAla: ['O7_TIME_KALA'], dina: ['O7_TIME_KALA'], mAsa: ['O7_TIME_KALA'],
  granTa: ['O12_KNOWLEDGE_SPEECH'], pustaka: ['O12_KNOWLEDGE_SPEECH'], pAWa: ['O12_KNOWLEDGE_SPEECH'], veda: ['O12_KNOWLEDGE_SPEECH'],
  izwi: ['O11_ACTION_BHAVA'], Bojana: ['O9_SUBSTANCE_DRAVYA', 'O11_ACTION_BHAVA'],
  Apad: ['O13_ABSTRACT_VALUE_GOAL'], sampad: ['O13_ABSTRACT_VALUE_GOAL'], putralABa: ['O13_ABSTRACT_VALUE_GOAL'],
};

export function inferOntologyClasses(stemSlp1, enGloss = '') {
  const clean = (stemSlp1 || '').replace(/[^a-zA-Z]/g, '');
  if (ONT_LEXICON_OVERRIDES[clean]) return ONT_LEXICON_OVERRIDES[clean];
  const g = (enGloss || '').toLowerCase();
  const res = [];
  if (/\b(king|man|person|god|deity|sage|boy|girl|woman|teacher|student|hero|demon|son|daughter|father|mother|friend|lord|brahmin)\b/.test(g)) res.push('O1_HUMAN_DEVA');
  if (/\b(cow|bull|horse|elephant|lion|bird|animal|deer|dog|snake|fish)\b/.test(g)) res.push('O2_ANIMAL_PRANI');
  if (/\b(tree|plant|flower|lotus|leaf|fruit|root|grass)\b/.test(g)) res.push('O3_PLANT_NATURAL');
  if (/\b(hand|foot|eye|head|arm|body|ear|mouth|heart)\b/.test(g)) res.push('O4_BODY_PART');
  if (/\b(arrow|sword|weapon|bow|chariot|vessel|pot|tool|instrument|axe|stone|rock)\b/.test(g)) res.push('O5_TOOL_WEAPON_ARTIFACT');
  if (/\b(city|town|village|forest|house|temple|school|place|world|heaven|earth|river|mountain|seat)\b/.test(g)) res.push('O6_PLACE_SPACE');
  if (/\b(time|day|night|month|year|hour|season|moment)\b/.test(g)) res.push('O7_TIME_KALA');
  if (/\b(road|path|way|distance)\b/.test(g)) res.push('O8_PATH_ADHVA');
  if (/\b(water|food|milk|rice|gold|fire|cloth|garment|substance|stone)\b/.test(g)) res.push('O9_SUBSTANCE_DRAVYA');
  if (/\b(blue|white|red|yellow|black|great|good|bad|sweet|fast|beautiful|small|old|new)\b/.test(g)) res.push('O10_QUALITY_GUNA');
  if (/\b(sacrifice|action|deed|going|cooking|battle|war|sleep|ritual|doing)\b/.test(g)) res.push('O11_ACTION_BHAVA');
  if (/\b(book|text|lesson|veda|word|speech|knowledge|science|mantra|verse|sutra)\b/.test(g)) res.push('O12_KNOWLEDGE_SPEECH');
  if (/\b(wealth|prosperity|misfortune|calamity|gain|attainment|goal|purpose|fear|joy|sorrow|dharma|merit|sin)\b/.test(g)) res.push('O13_ABSTRACT_VALUE_GOAL');
  if (/\b(one|two|three|four|five|ten|hundred|thousand|number)\b/.test(g)) res.push('O14_NUMBER_MEASURE');
  return res.length ? res : ['O9_SUBSTANCE_DRAVYA'];
}

function toSlp1Safe(str) {
  if (!str) return '';
  const s = String(str).replace(/[।॥,.;:!?'"“”‘’()]/g, '').trim();
  const slp = isDevanagari(s) ? devaToSlp1(s) : s;
  // Canonicalize word-final Devanagari anusvara 'M' -> 'm' (matches Vidyut/DCS/PaniniGraph CharCNN training!)
  return slp.replace(/M$/g, 'm');
}

function encodeChars(s, maxLen = MAX_CHARS) {
  const out = new Array(maxLen).fill(0);
  const str = s || '';
  for (let i = 0; i < Math.min(str.length, maxLen); i++) {
    const code = str.charCodeAt(i);
    out[i] = (code > 0 && code < 128) ? code : 1;
  }
  return out;
}

function mapLakaraCanon(lak) {
  const m = {
    Lat: 'LAT', Lit: 'LIT', Lut: 'LUT', Lrt: 'LRT', Lot: 'LOT',
    Lan: 'LAN', VidhiLin: 'VIDHILIN', AshirLin: 'ASHIRLIN', Lun: 'LUN', Lrn: 'LRN',
  };
  return m[lak] || 'LAT';
}

function mapLingaCanon(lg) {
  if (lg === 'm') return 'M';
  if (lg === 'f') return 'F';
  if (lg === 'n') return 'N';
  return 'M';
}

function mapKrtClassFromMode(mode, pratyayaId) {
  const pid = (pratyayaId || '').toLowerCase();
  if (mode === 'sub_tumun' || pid === 'tumun') return 'TUMUN';
  if (mode === 'sub_ktva' || mode === 'sub_lyap' || pid === 'ktva' || pid === 'lyap') return 'KTVA_LYAP';
  if (mode === 'krt_ktavatu' || pid === 'ktavatu') return 'KTAVATU';
  if (mode === 'krt_kta' || mode === 'krt_kta_kartr' || mode === 'sati_kta_kartr' || mode === 'sati_kta_karma' || pid === 'kta') return 'KTA';
  if (mode === 'krt_tavyat' || mode === 'krt_aniyar' || pid === 'tavyat' || pid === 'aniyar' || pid === 'yat' || pid === 'nyat' || pid === 'kyap') return 'KRITYA_TAVYAT_ANIYAR_YAT';
  if (mode === 'vish_shatr' || mode === 'sati_shatr' || pid === 'shatr') return 'SHATRI';
  if (mode === 'vish_shanach' || mode === 'sati_shanach' || pid === 'shanach') return 'SHANAC';
  if (mode === 'vish_trch' || mode === 'vish_nvul' || pid === 'trch' || pid === 'nvul') return 'TRIN_NVUL';
  if (mode === 'krt_lyut' || pid === 'lyut' || pid === 'ghan' || pid === 'ktin') return 'LYUT_GHAN_KTIN';
  return 'OTHER_KRIT';
}

/**
 * Convert a /vakya/ parsed graph (with Vidyut candidate lattices) into a canonical VakyaSampleRecord.
 */
export function buildVakyaRecordFromGraph(graph, PaniniEngine = DefaultPaniniEngine) {
  const hasRealKriya = (graph?.nodes || []).some(n => n.role === 'kriya' && !n.isVirtual);
  const nodes = (graph?.nodes || []).filter(n => !n.isVirtual || n.isClauseCopula || !hasRealKriya).slice(0, MAX_TOKS);
  const tokens = nodes.map((n, idx) => {
    const surfSlp1 = toSlp1Safe(n.surface || n.norm || '');
    const cands = [];

    if (n.role === 'kriya') {
      const dh = n.dhatu;
      const dhatuId = dh?.c ? `DHATU:${dh.c}` : 'DHATU:01.0001';
      const upas = (n.prefix || '').split(',').map(s => {
        const u = s.trim();
        return u === 'AN' ? 'A' : u;
      }).filter(Boolean);
      const karm = dh?.k === 'A' ? 'AKARMAKA' : (dh?.k === 'D' ? 'DVIKARMAKA' : 'SAKARMAKA');
      const isTin = (n.manifestMode || '').startsWith('tin_');

      if (isTin) {
        const abh = n.manifestMode === 'tin_karmani' ? 'KARMA' : (n.manifestMode === 'tin_bhave' ? 'BHAVA' : 'KARTA');
        const padi = (abh === 'KARMA' || abh === 'BHAVA' || n.padaFilter === 'Atmanepada') ? 'A' : 'P';
        const lak = mapLakaraCanon(n.lakara || 'Lat');
        const pur = (n.purusha ?? 0) + 1;
        const vac = (n.vacana ?? 0) + 1;
        const mapSan = s => { const l = String(s).toLowerCase(); return l === 'ric' ? 'nic' : l; };
        const sanArr = Array.isArray(n.sanadiChain) && n.sanadiChain.length
          ? n.sanadiChain.map(mapSan)
          : (n.sanadi ? [mapSan(n.sanadi)] : []);
        cands.push({
          candidate_id: 'C0',
          pada_kind: 'TINANTA',
          _vakyaCandIdx: n.selectedKriyaIdx ?? 0,
          tinanta: {
            dhatu_id: dhatuId, upasargas_slp1: upas, derivation_origin: 'AUPADESHIKA',
            sanadi_chain: sanArr, yak_flag: abh !== 'KARTA',
            padi, karmakatva: karm, lakara: lak, purusha: pur, vacana: vac, abhihita_slot: abh,
          },
        });
        // Add Karmani <-> Bhave competing candidate for yak passive/impersonal 3rd-sg forms (AMB-25)
        if ((abh === 'KARMA' || abh === 'BHAVA') && pur === 1 && vac === 1 && karm !== 'AKARMAKA') {
          const altAbh = abh === 'KARMA' ? 'BHAVA' : 'KARMA';
          cands.push({
            candidate_id: 'C1',
            pada_kind: 'TINANTA',
            _vakyaCandIdx: -1,
            tinanta: {
              dhatu_id: dhatuId, upasargas_slp1: upas, derivation_origin: 'AUPADESHIKA',
              sanadi_chain: sanArr, yak_flag: true,
              padi: 'A', karmakatva: karm, lakara: lak, purusha: 1, vacana: 1, abhihita_slot: altAbh,
            },
          });
        }
      } else {
        // Kridanta Kriya (ktva, lyap, tumun, kta, ktavatu, tavyat, aniyar, shatr, shanach, trch, nvul, sati-saptami)
        const isAvy = n.manifestMode === 'sub_ktva' || n.manifestMode === 'sub_lyap' || n.manifestMode === 'sub_tumun';
        const kcls = mapKrtClassFromMode(n.manifestMode, n.krdPratyayaId);
        let stemSlp1 = toSlp1Safe(n.krdPratipadika || n.surface || dh?.r || '');
        if (kcls === 'KTAVATU') stemSlp1 = stemSlp1.replace(/(vAn|vatI|vantaH|vantam)$/g, 'vat');
        else if (kcls === 'TRIN_NVUL') stemSlp1 = stemSlp1.replace(/(tAram|tAraM|tAraH|tArO|tA|tArA|tfByAm|tfBiH|tfByaH|tFRAM|tFzu)$/g, 'tf');
        const lgUsed = isAvy ? 'AVY' : mapLingaCanon(n.krdLinga || 'm');
        const vib = isAvy ? 0 : ((n.krdVib ?? 0) + 1);
        const vac = isAvy ? 0 : ((n.krdVac ?? 0) + 1);
        const krtAbhiSlot = (n.manifestMode === 'krt_kta' || n.manifestMode === 'sati_kta_karma' || n.manifestMode === 'krt_tavyat' || n.manifestMode === 'krt_aniyar')
          ? 'KARMA'
          : (n.manifestMode === 'krt_lyut' ? 'BHAVA' : 'KARTA');
        const krtKarm = dh?.k === 'A' ? 'AKARMAKA' : (dh?.k === 'D' ? 'DVIKARMAKA' : 'SAKARMAKA');
        const formList = (!isAvy && Array.isArray(n.krdForms) && n.krdForms.length > 1)
          ? [
              { linga: n.krdLinga || 'm', vib: n.krdVib ?? 0, vac: n.krdVac ?? 0 },
              ...n.krdForms.filter(f => !(f.linga === (n.krdLinga || 'm') && f.vib === (n.krdVib ?? 0) && f.vac === (n.krdVac ?? 0))),
            ].slice(0, MAX_CANDS)
          : [{ linga: n.krdLinga || 'm', vib: n.krdVib ?? 0, vac: n.krdVac ?? 0 }];
        formList.forEach((fm, fi) => {
          const fmLg = isAvy ? 'AVY' : mapLingaCanon(fm.linga || 'm');
          const fmVib = isAvy ? 0 : ((fm.vib ?? 0) + 1);
          const fmVac = isAvy ? 0 : ((fm.vac ?? 0) + 1);
          cands.push({
            candidate_id: `C${fi}`,
            pada_kind: 'SUBANTA',
            _vakyaCandIdx: fi,
            subanta: {
              pratipadika_id: `PRAT:${stemSlp1 || surfSlp1}:1`,
              pratipadika_linga: isAvy ? 'AVY' : fmLg,
              pada_linga: fmLg,
              pada_vibhakti: fmVib,
              pada_vacana: fmVac,
              ontology_classes: kcls === 'TRIN_NVUL' ? ['O1_HUMAN_DEVA'] : [],
              vritti_flags: { is_avyaya: isAvy, is_kridanta: true, is_taddhitanta: false, is_samasta_pada: false },
              kridanta_spec: { dhatu_id: dhatuId, upasargas_slp1: upas, kridanta_class: kcls, kridanta_abhihita_slot: krtAbhiSlot, karmakatva: krtKarm },
            },
          });
        });
      }
    } else if (n.role === 'avyaya') {
      cands.push({
        candidate_id: 'C0',
        pada_kind: 'SUBANTA',
        _vakyaCandIdx: 0,
        subanta: {
          pratipadika_id: `PRAT:${surfSlp1}:1`,
          pratipadika_linga: 'AVY',
          pada_linga: 'AVY',
          pada_vibhakti: 0,
          pada_vacana: 0,
          ontology_classes: ['O12_KNOWLEDGE_SPEECH'],
          vritti_flags: { is_avyaya: true, is_kridanta: false, is_taddhitanta: false, is_samasta_pada: false },
        },
      });
    } else {
      // Entity (Subanta) — expose up to MAX_CANDS Vidyut candidate readings!
      const rawCands = (n.candidates && n.candidates.length)
        ? n.candidates.slice(0, MAX_CANDS)
        : [{ stem: n.surface, linga: 'm', vibhakti: 0, vacana: 0 }];
      let compSplitSlp1 = null;
      const firstStem = rawCands[0]?.stem || n.surface;
      const firstStemSlp = toSlp1Safe(firstStem);
      const samInfo = (firstStemSlp.length >= 6 && PaniniEngine?.analyzeSamasaAndVyutpatti)
        ? PaniniEngine.analyzeSamasaAndVyutpatti(firstStem)
        : null;
      if (samInfo?.isSamasa && samInfo.parts?.length >= 2) {
        const parts = samInfo.parts
          .map(p => {
            const raw = (typeof p === 'string') ? p : (p.sa || p.stem || p.text || '');
            return toSlp1Safe(raw.split('→')[0].trim());
          })
          .filter(p => p.length >= 2);
        if (parts.length >= 2 && parts[parts.length - 1] !== firstStemSlp) compSplitSlp1 = parts;
      }
      rawCands.forEach((sc, ki) => {
        const stemSlp1 = toSlp1Safe(sc.stem || n.surface);
        const stemDeva = sc.stem || n.surface;
        const kosha = PaniniEngine?.getKoshaEntry ? PaniniEngine.getKoshaEntry(stemDeva) : null;
        const enGloss = kosha?.en || PaniniEngine?.getEnglishGloss?.(stemDeva) || '';
        const lgUsed = mapLingaCanon(sc.linga || 'm');
        const stemAllowsUsedLinga = Boolean(
          sc.linga && (
            sc.source === 'subanta-index'
            || PaniniEngine?.shabdas?.some?.(x => x.w === stemDeva && (x.l === sc.linga || x.l === 't'))
            || String(PaniniEngine?.koshaFull?.[stemDeva] || '').split('|')[0].includes(sc.linga)
          )
        );
        const lgBase = stemAllowsUsedLinga ? lgUsed : (kosha?.l ? mapLingaCanon(kosha.l) : lgUsed);
        const ont = inferOntologyClasses(stemSlp1, enGloss);
        cands.push({
          candidate_id: `C${ki}`,
          pada_kind: 'SUBANTA',
          _vakyaCandIdx: ki,
          subanta: {
            pratipadika_id: `PRAT:${stemSlp1 || surfSlp1}:1`,
            pratipadika_linga: lgBase,
            pada_linga: lgUsed,
            pada_vibhakti: Math.min(8, Math.max(1, (sc.vibhakti ?? 0) + 1)),
            pada_vacana: Math.min(3, Math.max(1, (sc.vacana ?? 0) + 1)),
            ontology_classes: ont,
            vritti_flags: { is_avyaya: false, is_kridanta: false, is_taddhitanta: false, is_samasta_pada: !!compSplitSlp1 },
          },
        });
      });
      return {
        token_id: n.id,
        node_id: n.id,
        index: idx,
        surface_slp1: surfSlp1 || 'a',
        surface_deva: n.surface,
        compound_split_slp1: compSplitSlp1,
        candidates: cands,
      };
    }

    return {
      token_id: n.id,
      node_id: n.id,
      index: idx,
      surface_slp1: surfSlp1 || 'a',
      surface_deva: n.surface,
      is_primary_kriya: n.role === 'kriya' && n.kriyaRole === 'primary',
      is_iti_clause: Boolean(n.isItiClause),
      compound_split_slp1: null,
      candidates: cands,
    };
  });

  return {
    meta: {
      sample_id: 'VAKYA-LIVE',
      register: 'PROSE_KATHA',
      panini_deviation: false,
      clause_groups: Array.isArray(graph?._clauseNodeGroups) ? graph._clauseNodeGroups : null,
      samuccaya_sub_kriyas: Array.isArray(graph?._samuccayaSubKriyaIds) ? graph._samuccayaSubKriyaIds : null,
    },
    tokens,
  };
}

// ============================================================================
// MATH HELPERS & CHU-LIU-EDMONDS MAXIMUM SPANNING ARBORESCENCE
// ============================================================================
function softmax1D(arr) {
  let maxV = -Infinity;
  for (let i = 0; i < arr.length; i++) if (arr[i] > maxV) maxV = arr[i];
  const exps = new Float64Array(arr.length);
  let sum = 0;
  for (let i = 0; i < arr.length; i++) {
    const v = Math.exp(arr[i] - maxV);
    exps[i] = v;
    sum += v;
  }
  const out = new Float64Array(arr.length);
  for (let i = 0; i < arr.length; i++) out[i] = exps[i] / (sum || 1);
  return out;
}

function logSoftmax1D(arr) {
  let maxV = -Infinity;
  for (let i = 0; i < arr.length; i++) if (arr[i] > maxV) maxV = arr[i];
  let sum = 0;
  for (let i = 0; i < arr.length; i++) sum += Math.exp(arr[i] - maxV);
  const logZ = maxV + Math.log(sum || 1e-12);
  const out = new Float64Array(arr.length);
  for (let i = 0; i < arr.length; i++) out[i] = arr[i] - logZ;
  return out;
}

export function chuLiuEdmonds(scoreMatrix) {
  const N = scoreMatrix.length;
  const scores = scoreMatrix.map(row => Float64Array.from(row));
  for (let i = 0; i < N; i++) {
    scores[i][i] = -Infinity;
    scores[i][0] = -Infinity;
  }

  const parents = new Int32Array(N);
  parents[0] = -1;
  for (let d = 1; d < N; d++) {
    let bestH = 0;
    let bestS = -Infinity;
    for (let h = 0; h < N; h++) {
      if (h === d) continue;
      const sc = scores[h][d];
      if (Number.isFinite(sc) && sc > bestS) { bestS = sc; bestH = h; }
    }
    parents[d] = bestH;
  }

  const visited = new Int8Array(N);
  visited[0] = 2;
  let cycle = null;
  for (let start = 1; start < N; start++) {
    if (visited[start] !== 0) continue;
    const path = [];
    const pos = new Map();
    let cur = start;
    while (visited[cur] === 0) {
      visited[cur] = 1;
      pos.set(cur, path.length);
      path.push(cur);
      cur = parents[cur];
    }
    if (visited[cur] === 1) {
      cycle = path.slice(pos.get(cur));
      break;
    }
    for (const node of path) visited[node] = 2;
  }

  if (!cycle || cycle.length <= 1) return parents;

  const inCycle = new Uint8Array(N);
  for (const v of cycle) inCycle[v] = 1;
  const nonCycle = [];
  for (let i = 0; i < N; i++) if (!inCycle[i]) nonCycle.push(i);
  const newN = nonCycle.length + 1;
  if (newN >= N) return parents;
  const superId = nonCycle.length;
  const oldToNew = new Map(nonCycle.map((old, idx) => [old, idx]));

  const newScores = Array.from({ length: newN }, () => new Float64Array(newN).fill(-1e9));
  const bestInNode = new Map();
  const bestOutNode = new Map();

  for (const u of nonCycle) {
    const nu = oldToNew.get(u);
    for (const v of nonCycle) {
      if (v === 0 || u === v) continue;
      newScores[nu][oldToNew.get(v)] = scores[u][v];
    }
  }

  let cycleTotal = 0;
  const cycleParScore = new Map();
  for (const v of cycle) {
    const s = scores[parents[v]][v];
    cycleParScore.set(v, s);
    cycleTotal += s;
  }

  for (const u of nonCycle) {
    const nu = oldToNew.get(u);
    let bestSc = -1e18;
    let bestV = cycle[0];
    for (const v of cycle) {
      const sc = scores[u][v] - cycleParScore.get(v) + cycleTotal;
      if (sc > bestSc) { bestSc = sc; bestV = v; }
    }
    newScores[nu][superId] = bestSc;
    bestInNode.set(nu, bestV);
  }

  for (const v of nonCycle) {
    if (v === 0) continue;
    const nv = oldToNew.get(v);
    let bestSc = -1e18;
    let bestU = cycle[0];
    for (const u of cycle) {
      if (scores[u][v] > bestSc) { bestSc = scores[u][v]; bestU = u; }
    }
    newScores[superId][nv] = bestSc;
    bestOutNode.set(nv, bestU);
  }

  const newParents = chuLiuEdmonds(newScores);
  const res = Int32Array.from(parents);
  for (const v of nonCycle) {
    if (v === 0) continue;
    const nv = oldToNew.get(v);
    const npv = newParents[nv];
    res[v] = (npv === superId) ? bestOutNode.get(nv) : nonCycle[npv];
  }
  const superPar = newParents[superId];
  const entryV = bestInNode.get(superPar);
  res[entryV] = nonCycle[superPar];
  return res;
}

// ============================================================================
// PATCHED PANINIAN CONSTRAINT DECODER (JS PORT OF pipeline/paninigraph_model.py)
// ============================================================================
export function decodePaninianSentence(rec, outputs, opts = {}) {
  const tokens = rec.tokens;
  const T = tokens.length;
  const secondaryDagThreshold = opts.secondaryDagThreshold ?? 0.78;
  const isArsha = !!rec.meta?.panini_deviation;

  const uData = outputs.unary_logits.data;
  const uDims = outputs.unary_logits.dims; // [1, T, K]
  const K = uDims[2];
  const ahData = outputs.arc_head_logits.data; // [1, T+1, T]
  const adData = outputs.arc_logits.data;      // [1, T, T]
  const rData = outputs.rel_logits.data;       // [1, T, T, 44]
  const R = outputs.rel_logits.dims[3];
  const adhData = outputs.adhyahara_logits.data; // [1, T, 4]

  // 1. Hard-constrained Unary Decoding (INV-03, INV-04, INV-05, INV-23)
  const selCands = [];
  const ambiguityChips = [];

  for (let i = 0; i < T; i++) {
    const cands = tokens[i].candidates;
    const kTok = Math.min(cands.length, K);
    const logits = new Float64Array(kTok);
    for (let k = 0; k < kTok; k++) logits[k] = uData[i * K + k];

    if (!isArsha) {
      let anyLegal = false;
      const legal = new Uint8Array(kTok);
      for (let k = 0; k < kTok; k++) {
        let ok = true;
        const c = cands[k];
        if (c.pada_kind === 'TINANTA' && c.tinanta) {
          const tin = c.tinanta;
          if ((tin.abhihita_slot === 'KARMA' || tin.abhihita_slot === 'BHAVA') && tin.padi !== 'A') ok = false;
          if (tin.karmakatva === 'AKARMAKA' && tin.abhihita_slot === 'KARMA') ok = false;
          if (tin.abhihita_slot === 'BHAVA' && (tin.purusha !== 1 || tin.vacana !== 1)) ok = false;
        }
        legal[k] = ok ? 1 : 0;
        if (ok) anyLegal = true;
      }
      if (anyLegal) {
        for (let k = 0; k < kTok; k++) if (!legal[k]) logits[k] = -1e4;
      }
    }

    const probs = softmax1D(logits);
    const order = Array.from({ length: kTok }, (_, k) => k).sort((a, b) => probs[b] - probs[a]);
    const bestK = order[0];
    const p1 = probs[bestK];
    const p2 = order.length > 1 ? probs[order[1]] : 0;
    if (kTok > 1 && (p1 - p2) < 0.20) {
      ambiguityChips.push({
        kind: 'UNARY_CLOSE_MARGIN',
        token_id: tokens[i].token_id,
        surface_deva: tokens[i].surface_deva,
        surface_slp1: tokens[i].surface_slp1,
        best_idx: bestK,
        alt_idx: order[1],
        p1: Number(p1.toFixed(4)),
        p2: Number(p2.toFixed(4)),
      });
    }
    selCands.push({ bestK, cand: cands[bestK], probs: Array.from(probs) });
  }

  // 1b. Sentence-Level Passive / Non-Dvikarmaka V2 Syncretism Guard (INV-01/02/07/19)
  const overriddenTokens = new Set();
  const hasCoordParticle = tokens.some(t => ['ca', 'vA', 'aTavA'].includes((t.surface_slp1 || '').trim()));
  if (!isArsha) {
    let hasV2Governor = false;
    let hasPassiveNonDvik = false;
    let hasOvertV1 = false;
    for (let i = 0; i < T; i++) {
      const c = selCands[i].cand;
      if (c.pada_kind === 'TINANTA' && c.tinanta) {
        const tin = c.tinanta;
        if (tin.abhihita_slot === 'KARTA' && tin.karmakatva !== 'AKARMAKA') hasV2Governor = true;
        else if (tin.karmakatva === 'DVIKARMAKA') hasV2Governor = true;
        else if (tin.abhihita_slot === 'KARMA' || tin.abhihita_slot === 'BHAVA') hasPassiveNonDvik = true;
      } else if (c.pada_kind === 'SUBANTA' && c.subanta) {
        const vf = c.subanta.vritti_flags || {};
        const ks = c.subanta.kridanta_spec || {};
        if (vf.is_kridanta && ['KTVA_LYAP', 'TUMUN', 'KTAVATU', 'SHATRI', 'SHANAC'].includes(ks.kridanta_class)) {
          hasV2Governor = true;
        }
        if (c.subanta.pada_vibhakti === 1 && tokens[i].candidates.length === 1) hasOvertV1 = true;
      }
    }
    if (hasPassiveNonDvik && !hasV2Governor && hasOvertV1) {
      for (let i = 0; i < T; i++) {
        const c = selCands[i].cand;
        if (c.pada_kind === 'SUBANTA' && c.subanta?.pada_vibhakti === 2) {
          const cands = tokens[i].candidates;
          const alts = cands
            .map((cc, k) => ({ cc, k }))
            .filter(x => x.cc.pada_kind === 'SUBANTA' && [7, 3, 5, 4, 6].includes(x.cc.subanta?.pada_vibhakti));
          if (alts.length) {
            alts.sort((a, b) => (selCands[i].probs[b.k] || 0) - (selCands[i].probs[a.k] || 0));
            const bestAlt = alts[0].k;
            selCands[i].bestK = bestAlt;
            selCands[i].cand = cands[bestAlt];
            overriddenTokens.add(i);
          }
        }
      }
    }
  }

  // 2. Cycle-Free CLE MST + Secondary Multi-Parent DAG Decoding (with v4.0 GAP-7 Rule A: VIRTUAL_ROOT Legality Mask)
  const LIVE_PRED_KRT = new Set(['KTA', 'KTAVATU', 'KRITYA_TAVYAT_ANIYAR_YAT', 'SHATRI', 'SHANAC', 'TRIN_NVUL']);
  let hasLegalRoot = false;
  if (!isArsha && T >= 2) {
    for (let i = 0; i < T; i++) {
      const c = selCands[i].cand;
      if (c.pada_kind === 'TINANTA') { hasLegalRoot = true; break; }
      if (c.pada_kind === 'SUBANTA' && c.subanta?.vritti_flags?.is_kridanta && LIVE_PRED_KRT.has(c.subanta?.kridanta_spec?.kridanta_class)) {
        hasLegalRoot = true; break;
      }
    }
  }

  const headProbs = Array.from({ length: T + 1 }, () => new Float64Array(T));
  const headLogProbs = Array.from({ length: T + 1 }, () => new Float64Array(T));
  // V5 REQ-2d (LIVE-5): Non-Kriya oblique Subantas (V3/V4/V5/V7) CANNOT head a V1 noun when a finite Tinanta exists!
  // V5/V5.1 REQ-2d & ISSUE 2B: Non-Kriya oblique/V2 Subantas (V2/V3/V4/V5/V7) CANNOT head a V1 noun
  // when a finite Tinanta exists; and a TUMUN infinitive CANNOT steal a V1 KARTA from an active Tinanta!
  const hasFiniteTin = selCands.some(sc => sc.cand.pada_kind === 'TINANTA');
  const hasActiveKartaTin = selCands.some(sc => sc.cand.pada_kind === 'TINANTA' && sc.cand.tinanta?.abhihita_slot === 'KARTA');
  const nonKriyaObliques = new Set();
  const tumunToks = new Set();
  if (!isArsha && hasFiniteTin) {
    for (let sI = 0; sI < T; sI++) {
      const cs = selCands[sI].cand;
      if (cs.pada_kind === 'SUBANTA' && cs.subanta) {
        if (!cs.subanta.vritti_flags?.is_kridanta && [2, 3, 4, 5, 7].includes(cs.subanta.pada_vibhakti)) {
          nonKriyaObliques.add(sI);
        }
        if (cs.subanta.vritti_flags?.is_kridanta && cs.subanta.kridanta_spec?.kridanta_class === 'TUMUN') {
          tumunToks.add(sI);
        }
      }
    }
  }
  for (let d = 0; d < T; d++) {
    const col = new Float64Array(T + 1);
    const cd = selCands[d].cand;
    const isObliqueNonPred = hasLegalRoot && cd.pada_kind === 'SUBANTA' && cd.subanta
      && !(cd.subanta.vritti_flags?.is_kridanta && LIVE_PRED_KRT.has(cd.subanta.kridanta_spec?.kridanta_class))
      && [2, 3, 4, 5, 6].includes(cd.subanta.pada_vibhakti);
    const depIsV1 = cd.pada_kind === 'SUBANTA' && cd.subanta?.pada_vibhakti === 1;
    for (let h = 0; h <= T; h++) {
      if (h === d + 1) col[h] = -1e4;
      else if (h === 0 && isObliqueNonPred) col[h] = -1e4;
      else if (h > 0 && depIsV1 && nonKriyaObliques.has(h - 1)) col[h] = -1e4;
      else if (h > 0 && depIsV1 && hasActiveKartaTin && tumunToks.has(h - 1)) col[h] = -1e4;
      else col[h] = ahData[h * T + d];
    }
    const p = softmax1D(col);
    const lp = logSoftmax1D(col);
    for (let h = 0; h <= T; h++) { headProbs[h][d] = p[h]; headLogProbs[h][d] = lp[h]; }
  }

  let primaryHeads;
  if (T >= 2) {
    const mat = Array.from({ length: T + 1 }, () => new Float64Array(T + 1).fill(-1e9));
    for (let h = 0; h <= T; h++) {
      for (let d = 0; d < T; d++) mat[h][d + 1] = headLogProbs[h][d];
    }
    const parents = chuLiuEdmonds(mat);
    primaryHeads = Array.from({ length: T }, (_, d) => parents[d + 1]);
  } else {
    primaryHeads = [0];
  }

  const chosenPairs = [];
  for (let d = 0; d < T; d++) {
    const hBest = primaryHeads[d];
    if (hBest > 0) chosenPairs.push({ ap: headProbs[hBest][d], s: hBest - 1, d, isSecondary: false });
    for (let s2 = 0; s2 < T; s2++) {
      if (s2 === d || (hBest > 0 && s2 === hBest - 1)) continue;
      const dpVal = 1 / (1 + Math.exp(-adData[s2 * T + d]));
      if (dpVal >= secondaryDagThreshold && headProbs[s2 + 1][d] >= 0.25) {
        chosenPairs.push({ ap: dpVal, s: s2, d, isSecondary: true });
      }
    }
  }
  chosenPairs.sort((a, b) => (a.isSecondary !== b.isSecondary ? (a.isSecondary ? 1 : -1) : b.ap - a.ap));

  const predEdges = [];
  const abhV1Assigned = new Set();
  const karmaAssigned = new Set();

  for (const { ap, s, d, isSecondary } of chosenPairs) {
    const srcC = selCands[s].cand;
    const depC = selCands[d].cand;
    const depSub = depC.pada_kind === 'SUBANTA' ? depC.subanta : null;
    const depVib = depSub ? depSub.pada_vibhakti : 0;
    const allowed = new Set(VIBHAKTI_ALLOWED_KARAKAS[depVib] || EDGE_LABELS.slice(1));

    if (!isArsha && depSub) {
      const vf = depSub.vritti_flags || {};
      const ks = depSub.kridanta_spec || {};
      const surf = (tokens[d].surface_slp1 || '').trim();
      if (vf.is_kridanta && ks.kridanta_class === 'TUMUN') {
        for (const k of Array.from(allowed)) if (k !== 'KRIYA_SUBORDINATION_HETU_TUMUN' && k !== 'TADARTHYA_PRAYOJANA') allowed.delete(k);
      } else if ((vf.is_kridanta && ks.kridanta_class === 'KTVA_LYAP') || (vf.is_avyaya && /(tvA|wvA|DvA)$/.test(surf))) {
        for (const k of Array.from(allowed)) if (k !== 'KRIYA_SUBORDINATION_PURVAKALA') allowed.delete(k);
      } else if (vf.is_avyaya && ['na', 'mA', 'no', 'naHi'].includes(surf)) {
        for (const k of Array.from(allowed)) if (k !== 'NEGATION_PRASAJYA' && k !== 'NEGATION_PARYUDASA') allowed.delete(k);
      }
      if (!hasCoordParticle) allowed.delete('COORDINATION_CA_VA');
      if (overriddenTokens.has(d) && depVib === 7 && srcC.pada_kind === 'TINANTA') {
        const sapSet = new Set(['ADHIKARANA_AUPASHLESHIKA', 'ADHIKARANA_VAISHAYIKA', 'ADHIKARANA_ABHIVYAPAKA', 'SATI_SAPTAMI_FRAME']);
        for (const k of Array.from(allowed)) if (!sapSet.has(k)) allowed.delete(k);
      }
      // SUTRA:2.3.5 (kAlADvanor atyantasaMyoge): ATYANTASAMYOGA_KALA_ADHVA strictly requires O7_TIME_KALA or O8_PATH_ADHVA,
      // and must not fire on a Dvikarmaka verb (1.4.51) or a neuter V2 sg O10_QUALITY_GUNA manner adverb!
      if (depVib === 2) {
        const dOnts = depSub.ontology_classes || [];
        const hasTP = dOnts.includes('O7_TIME_KALA') || dOnts.includes('O8_PATH_ADHVA');
        const srcIsDvikLocal = srcC.pada_kind === 'TINANTA' && srcC.tinanta?.karmakatva === 'DVIKARMAKA';
        if (!hasTP || srcIsDvikLocal || (depSub.pada_linga === 'N' && depSub.pada_vacana === 1 && dOnts.includes('O10_QUALITY_GUNA') && !hasTP)) {
          allowed.delete('ATYANTASAMYOGA_KALA_ADHVA');
        }
      }
      // SUTRA:2.3.37 Sati-Saptami subject (V7 Subanta attaching to V7 live Kridanta)
      if (depVib === 7 && srcC.pada_kind === 'SUBANTA' && srcC.subanta?.pada_vibhakti === 7 && srcC.subanta?.vritti_flags?.is_kridanta) {
        allowed.add('KARTA');
      }
    }

    const rOff = (s * T + d) * R;
    const relSlice = new Float64Array(R);
    for (let r = 0; r < R; r++) relSlice[r] = rData[rOff + r];
    const relProbs = softmax1D(relSlice);

    const masked = Float64Array.from(relProbs);
    masked[0] = -1;
    if (!isArsha) {
      const srcIsDvik = srcC.pada_kind === 'TINANTA' && srcC.tinanta?.karmakatva === 'DVIKARMAKA';
      // INV-01/04/07: Non-Dvikarmaka passive/impersonal Tinanta cannot take a V2 Anabhihita KARMA or Avyaya (vib=0) KARMA
      if ((depVib === 0 || depVib === 2) && srcC.pada_kind === 'TINANTA' && !srcIsDvik) {
        const abh = srcC.tinanta?.abhihita_slot;
        if (abh === 'KARMA' || abh === 'BHAVA') {
          allowed.delete('KARMA'); allowed.delete('PRADHANA_KARMA'); allowed.delete('GAUNA_KARMA');
        }
      }
      // Active Kartari Tinanta cannot assign KARMA to a V1 nominative; passive KARMA-abhihita Tinanta cannot assign KARTA to V1 (2.3.46/3.4.69/INV-02); non-Kriya V2 noun cannot head V1 KARTA/KARMA
      if (depVib === 1) {
        const srcAbhV1 = srcC.pada_kind === 'TINANTA' ? srcC.tinanta?.abhihita_slot : null;
        if (srcAbhV1 === 'KARTA') {
          allowed.delete('KARMA'); allowed.delete('PRADHANA_KARMA'); allowed.delete('GAUNA_KARMA');
        } else if (srcAbhV1 === 'KARMA') {
          allowed.delete('KARTA');
        } else if (srcC.pada_kind === 'SUBANTA' && srcC.subanta && !srcC.subanta.vritti_flags?.is_kridanta && srcC.subanta.pada_vibhakti === 2) {
          allowed.delete('KARTA'); allowed.delete('KARMA'); allowed.delete('PRADHANA_KARMA'); allowed.delete('GAUNA_KARMA');
        }
      }
      if (depVib === 1 && abhV1Assigned.has(s) && srcC.pada_kind === 'TINANTA') {
        const abh = srcC.tinanta?.abhihita_slot;
        if (abh === 'KARTA') allowed.delete('KARTA');
        else if (abh === 'KARMA') allowed.delete('KARMA');
      }
      let anyAllowed = false;
      for (const lbl of allowed) if (EDGE_LABEL_TO_ID[lbl] !== undefined) anyAllowed = true;
      if (anyAllowed) {
        for (let r = 1; r < R; r++) if (!allowed.has(EDGE_LABELS[r])) masked[r] = -1;
      }
    }

    let bestR = 1;
    for (let r = 2; r < R; r++) if (masked[r] > masked[bestR]) bestR = r;
    const lbl = EDGE_LABELS[bestR];
    // Prevent bidirectional 2-cycles on secondary DAG edges
    if (isSecondary && predEdges.some(pe => pe.src === d && pe.dst === s)) continue;
    if (isSecondary && (lbl === 'KARMA' || lbl === 'PRADHANA_KARMA' || lbl === 'GAUNA_KARMA') && karmaAssigned.has(s)) {
      const srcIsDvik = srcC.pada_kind === 'TINANTA' && srcC.tinanta?.karmakatva === 'DVIKARMAKA';
      if (!srcIsDvik) continue;
    }
    if (depVib === 1 && (lbl === 'KARTA' || lbl === 'KARMA')) abhV1Assigned.add(s);
    if (lbl === 'KARMA' || lbl === 'PRADHANA_KARMA') karmaAssigned.add(s);

    const relP = relProbs[bestR];
    if (relP < 0.25 || ap < 0.55) {
      ambiguityChips.push({
        kind: 'LOW_CONF_EDGE',
        src_token_id: tokens[s].token_id,
        dst_token_id: tokens[d].token_id,
        src_deva: tokens[s].surface_deva,
        dst_deva: tokens[d].surface_deva,
        label: lbl,
        arc_prob: Number(ap.toFixed(4)),
        rel_prob: Number(relP.toFixed(4)),
      });
    }
    predEdges.push({
      src: s, dst: d,
      src_node_id: tokens[s].node_id,
      dst_node_id: tokens[d].node_id,
      src_deva: tokens[s].surface_deva,
      dst_deva: tokens[d].surface_deva,
      label: lbl,
      vakya_rel: AI_LABEL_TO_VAKYA_REL[lbl] || 'visheshana',
      arc_prob: Number(ap.toFixed(4)),
      rel_prob: Number(relP.toFixed(4)),
      secondaryDag: isSecondary,
    });
  }

  // 2b. v4.0 GAP-7 Rule B: Multi-Kriya Non-Dvikarmaka 1-to-1 Karma Bipartite Allocation (0 params)
  if (!isArsha && !hasCoordParticle && T >= 4) {
    const sakKriyas = [];
    for (let i = 0; i < T; i++) {
      const c = selCands[i].cand;
      if (c.pada_kind === 'TINANTA' && c.tinanta?.abhihita_slot === 'KARTA' && c.tinanta?.karmakatva === 'SAKARMAKA') {
        sakKriyas.push(i);
      } else if (c.pada_kind === 'SUBANTA' && c.subanta?.vritti_flags?.is_kridanta
        && (
          ['TUMUN', 'KTVA_LYAP', 'KTAVATU', 'SHATRI', 'SHANAC'].includes(c.subanta?.kridanta_spec?.kridanta_class)
          || (c.subanta?.kridanta_spec?.kridanta_class === 'KTA' && c.subanta?.kridanta_spec?.kridanta_abhihita_slot === 'KARTA' && c.subanta?.kridanta_spec?.karmakatva !== 'AKARMAKA')
        )) {
        sakKriyas.push(i);
      }
    }
    if (sakKriyas.length >= 2 && sakKriyas.length <= 6) {
      const sakSet = new Set(sakKriyas);
      const v2KarmaEdgeIdxs = [];
      const seenV2Dst = new Set();
      const kCnt = new Map(sakKriyas.map(k => [k, 0]));
      // Count ONLY primary tree edges (deduped by dst) — never let a secondary DAG duplicate to the same
      // V2 noun (e.g. uktvA->santozaM + prAptavAn->santozaM) mask a starved Sakarmaka Kriyā!
      predEdges.forEach((e, ei) => {
        if (e.secondaryDag) return;
        if (sakSet.has(e.src) && (e.label === 'KARMA' || e.label === 'PRADHANA_KARMA')) {
          const dc = selCands[e.dst].cand;
          if (dc.pada_kind === 'SUBANTA' && dc.subanta?.pada_vibhakti === 2 && !seenV2Dst.has(e.dst)) {
            seenV2Dst.add(e.dst);
            v2KarmaEdgeIdxs.push(ei);
            kCnt.set(e.src, (kCnt.get(e.src) || 0) + 1);
          }
        }
      });
      let hasOverloaded = Array.from(kCnt.values()).some(v => v >= 2);
      const hasStarved = Array.from(kCnt.values()).some(v => v === 0);
      // Also rescue non-adjective V2 nouns (e.g. O6_PLACE_SPACE 'citrakUwaM', O12_KNOWLEDGE_SPEECH 'uttaraM')
      // mis-attached as VISHESHANA_ATTRIBUTIVE onto another V2 noun when a Sakarmaka Kriyā is starved of a Karma!
      if (hasStarved && !hasOverloaded && v2KarmaEdgeIdxs.length < sakKriyas.length) {
        predEdges.forEach((e, ei) => {
          if (e.secondaryDag) return;
          if (e.label === 'VISHESHANA_ATTRIBUTIVE') {
            const dc = selCands[e.dst].cand;
            const dsub = dc.pada_kind === 'SUBANTA' ? dc.subanta : null;
            const dOnts = dsub?.ontology_classes || [];
            if (dsub && dsub.pada_vibhakti === 2 && !dOnts.includes('O10_QUALITY_GUNA') && !seenV2Dst.has(e.dst)) {
              seenV2Dst.add(e.dst);
              v2KarmaEdgeIdxs.push(ei);
              hasOverloaded = true;
            }
          }
        });
      }
      if (hasOverloaded && hasStarved && v2KarmaEdgeIdxs.length >= 2 && v2KarmaEdgeIdxs.length <= 6) {
        const karmaRid = EDGE_LABEL_TO_ID.KARMA;
        const nK = sakKriyas.length;
        const nD = v2KarmaEdgeIdxs.length;
        const scoreMat = Array.from({ length: nK }, () => new Float64Array(nD));
        for (let ki = 0; ki < nK; ki++) {
          const kIdx = sakKriyas[ki];
          for (let di = 0; di < nD; di++) {
            const dIdx = predEdges[v2KarmaEdgeIdxs[di]].dst;
            if (kIdx === dIdx) {
              scoreMat[ki][di] = -1e9;
            } else {
              const hpV = Math.max(1e-6, headProbs[kIdx + 1][dIdx]);
              const rOff = (kIdx * T + dIdx) * R;
              const rSlice = new Float64Array(R);
              for (let r = 0; r < R; r++) rSlice[r] = rData[rOff + r];
              const rpV = Math.max(1e-6, softmax1D(rSlice)[karmaRid]);
              scoreMat[ki][di] = Math.log(hpV) + Math.log(rpV);
            }
          }
        }
        let bestTotal = -1e18;
        let bestAssign = null;
        const nMatch = Math.min(nK, nD);
        const dfs = (diCur, usedMask, curSc, curMap) => {
          if (diCur === nD) {
            if (curMap.length === nMatch && curSc > bestTotal) { bestTotal = curSc; bestAssign = curMap.slice(); }
            return;
          }
          const remD = nD - diCur;
          if (curMap.length + remD < nMatch) return;
          for (let ki = 0; ki < nK; ki++) {
            if (!(usedMask & (1 << ki))) {
              curMap.push([ki, diCur]);
              dfs(diCur + 1, usedMask | (1 << ki), curSc + scoreMat[ki][diCur], curMap);
              curMap.pop();
            }
          }
          if (curMap.length + (remD - 1) >= nMatch) dfs(diCur + 1, usedMask, curSc, curMap);
        };
        dfs(0, 0, 0, []);
        if (bestAssign) {
          const assignedDsts = new Set();
          for (const [ki, di] of bestAssign) {
            const kIdx = sakKriyas[ki];
            const ei = v2KarmaEdgeIdxs[di];
            const dIdx = predEdges[ei].dst;
            assignedDsts.add(dIdx);
            if (predEdges[ei].src !== kIdx || predEdges[ei].label !== 'KARMA') {
              const rOff = (kIdx * T + dIdx) * R;
              const rSlice = new Float64Array(R);
              for (let r = 0; r < R; r++) rSlice[r] = rData[rOff + r];
              const rpNew = softmax1D(rSlice)[karmaRid];
              predEdges[ei].src = kIdx;
              predEdges[ei].src_node_id = tokens[kIdx].node_id;
              predEdges[ei].src_deva = tokens[kIdx].surface_deva;
              predEdges[ei].label = 'KARMA';
              predEdges[ei].vakya_rel = AI_LABEL_TO_VAKYA_REL.KARMA;
              predEdges[ei].arc_prob = Number(headProbs[kIdx + 1][dIdx].toFixed(4));
              predEdges[ei].rel_prob = Number(rpNew.toFixed(4));
            }
            predEdges[ei].paniniResolved = true;
          }
          // Prune stale secondary DAG KARMA/VISHESHANA bridges into bipartite-assigned V2 nouns
          for (let ei = predEdges.length - 1; ei >= 0; ei--) {
            if (predEdges[ei].secondaryDag && assignedDsts.has(predEdges[ei].dst)) {
              predEdges.splice(ei, 1);
            }
          }
        }
      }
    }

    // Duplicate V3 KARTA -> KARANA Uniqueness Guard (SUTRA:1.4.54 + 2.3.18):
    // In passive/impersonal clauses without coordination (च/वा), a single verb has at most ONE V3 KARTA;
    // any additional V3 noun (e.g. शिलाभिः alongside महाराजेन on क्रियते) is KARANA!
    const v3KartasBySrc = new Map();
    predEdges.forEach((e, ei) => {
      if (e.label === 'KARTA') {
        const dc = selCands[e.dst].cand;
        if (dc.pada_kind === 'SUBANTA' && dc.subanta?.pada_vibhakti === 3) {
          if (!v3KartasBySrc.has(e.src)) v3KartasBySrc.set(e.src, []);
          v3KartasBySrc.get(e.src).push(ei);
        }
      }
    });
    const karanaRidU = EDGE_LABEL_TO_ID.KARANA;
    for (const [sIdx, kIdxs] of v3KartasBySrc.entries()) {
      if (kIdxs.length < 2) continue;
      // Pick the strongest animate/high-prob KARTA; demote remaining V3 KARTAs to KARANA
      const scoreKarta = (ei) => {
        const onts = selCands[predEdges[ei].dst].cand.subanta?.ontology_classes || [];
        const animBonus = (onts.includes('O1_HUMAN_DEVA') || onts.includes('O2_ANIMAL_PRANI')) ? 0.25 : 0;
        return predEdges[ei].rel_prob + animBonus;
      };
      let bestK = kIdxs[0];
      for (const ei of kIdxs) if (scoreKarta(ei) > scoreKarta(bestK)) bestK = ei;
      for (const ei of kIdxs) {
        if (ei === bestK) continue;
        const dIdx = predEdges[ei].dst;
        const rOff = (sIdx * T + dIdx) * R;
        const rSlice = new Float64Array(R);
        for (let r = 0; r < R; r++) rSlice[r] = rData[rOff + r];
        const rpKar = softmax1D(rSlice)[karanaRidU];
        predEdges[ei].label = 'KARANA';
        predEdges[ei].vakya_rel = AI_LABEL_TO_VAKYA_REL.KARANA;
        predEdges[ei].rel_prob = Number(Math.max(rpKar, 0.55).toFixed(4));
        predEdges[ei].paniniResolved = true;
      }
    }
  }

  // 2c. V5 REQ-2a: AMB-14 (SUTRA:2.3.5) ATYANTASAMYOGA_KALA_ADHVA vs V2 KARMA Guard (0 params)
  if (!isArsha && !hasCoordParticle && predEdges.length >= 2) {
    const karmaBySrc = new Map();
    predEdges.forEach((e, ei) => {
      if (e.paniniResolved) return;
      if (e.label === 'KARMA' || e.label === 'PRADHANA_KARMA') {
        const scK = selCands[e.src].cand;
        const isDvik = scK.pada_kind === 'TINANTA' && scK.tinanta?.karmakatva === 'DVIKARMAKA';
        if (!isDvik) {
          const dcK = selCands[e.dst].cand;
          if (dcK.pada_kind === 'SUBANTA' && dcK.subanta?.pada_vibhakti === 2) {
            if (!karmaBySrc.has(e.src)) karmaBySrc.set(e.src, []);
            karmaBySrc.get(e.src).push(ei);
          }
        }
      }
    });
    const atyRid = EDGE_LABEL_TO_ID.ATYANTASAMYOGA_KALA_ADHVA;
    for (const [, eIdxs] of karmaBySrc.entries()) {
      if (eIdxs.length < 2) continue;
      const tpIdxs = [];
      const objIdxs = [];
      for (const ei of eIdxs) {
        const onts = selCands[predEdges[ei].dst].cand.subanta?.ontology_classes || [];
        if (onts.includes('O7_TIME_KALA') || onts.includes('O8_PATH_ADHVA')) tpIdxs.push(ei);
        else objIdxs.push(ei);
      }
      if (tpIdxs.length && objIdxs.length) {
        for (const ei of tpIdxs) {
          const sE = predEdges[ei].src;
          const dE = predEdges[ei].dst;
          const rOff = (sE * T + dE) * R;
          const rSlice = new Float64Array(R);
          for (let r = 0; r < R; r++) rSlice[r] = rData[rOff + r];
          predEdges[ei].label = 'ATYANTASAMYOGA_KALA_ADHVA';
          predEdges[ei].vakya_rel = AI_LABEL_TO_VAKYA_REL.ATYANTASAMYOGA_KALA_ADHVA;
          predEdges[ei].rel_prob = Number(softmax1D(rSlice)[atyRid].toFixed(4));
        }
      }
      // Parallel V5.1 REQ-2b & ISSUE 2C: Joint VISHESHANA_ATTRIBUTIVE vs KRIYA_VISHESHANA resolution
      const remK = eIdxs.filter(ei => predEdges[ei].label === 'KARMA' || predEdges[ei].label === 'PRADHANA_KARMA');
      if (remK.length >= 2) {
        const vishRid = EDGE_LABEL_TO_ID.VISHESHANA_ATTRIBUTIVE;
        const kvRid = EDGE_LABEL_TO_ID.KRIYA_VISHESHANA;
        let bestEi = remK[0];
        for (const ei of remK) {
          if (predEdges[ei].arc_prob * predEdges[ei].rel_prob > predEdges[bestEi].arc_prob * predEdges[bestEi].rel_prob) bestEi = ei;
        }
        const objD = predEdges[bestEi].dst;
        const osub = selCands[objD].cand.subanta || {};
        const objLin = osub.pada_linga || '';
        const objVac = osub.pada_vacana ?? 1;
        for (const ei of remK) {
          if (ei === bestEi) continue;
          const sE = predEdges[ei].src;
          const dE = predEdges[ei].dst;
          const dsub = selCands[dE].cand.subanta || {};
          const dOnts = dsub.ontology_classes || [];
          const dVac = dsub.pada_vacana ?? 1;
          const sameGen = dsub.pada_linga === objLin || (tokens[dE].candidates || []).some(cc =>
            cc.pada_kind === 'SUBANTA' && cc.subanta?.pada_vibhakti === 2 && cc.subanta?.pada_linga === objLin && (cc.subanta?.pada_vacana ?? 1) === objVac
          );
          let rpAttr = 0, hpAttr = 0;
          if (objD !== dE) {
            const rOffA = (objD * T + dE) * R;
            const rSliceA = new Float64Array(R);
            for (let r = 0; r < R; r++) rSliceA[r] = rData[rOffA + r];
            rpAttr = softmax1D(rSliceA)[vishRid];
            hpAttr = headProbs[objD + 1][dE];
          }
          const scAttr = (sameGen && dVac === objVac && objD !== dE) ? (hpAttr * rpAttr) : 0;
          const isN21Guna = dsub.pada_linga === 'N' && dVac === 1 && dOnts.includes('O10_QUALITY_GUNA');
          const rOffK = (sE * T + dE) * R;
          const rSliceK = new Float64Array(R);
          for (let r = 0; r < R; r++) rSliceK[r] = rData[rOffK + r];
          const rpKv = softmax1D(rSliceK)[kvRid];
          const scKv = isN21Guna ? (headProbs[sE + 1][dE] * rpKv) : 0;
          if (scAttr > scKv && scAttr >= 0.05 && rpAttr >= 0.50) {
            predEdges[ei].src = objD;
            predEdges[ei].src_node_id = tokens[objD].node_id;
            predEdges[ei].src_deva = tokens[objD].surface_deva;
            predEdges[ei].label = 'VISHESHANA_ATTRIBUTIVE';
            predEdges[ei].vakya_rel = AI_LABEL_TO_VAKYA_REL.VISHESHANA_ATTRIBUTIVE;
            predEdges[ei].arc_prob = Number(hpAttr.toFixed(4));
            predEdges[ei].rel_prob = Number(rpAttr.toFixed(4));
          } else if (isN21Guna) {
            predEdges[ei].label = 'KRIYA_VISHESHANA';
            predEdges[ei].vakya_rel = AI_LABEL_TO_VAKYA_REL.KRIYA_VISHESHANA;
            predEdges[ei].rel_prob = Number(rpKv.toFixed(4));
          }
        }
      }
    }

    // V5.1 Masked Duplicate V1 KARTA/KARMA Hyperbaton Guard (SUTRA:2.3.46, 0 params)
    const vishRidH = EDGE_LABEL_TO_ID.VISHESHANA_ATTRIBUTIVE;
    const v1AbhByVerb = new Map();
    for (const e of predEdges) {
      if ((e.label === 'KARTA' || e.label === 'KARMA') && selCands[e.src].cand.pada_kind === 'TINANTA') {
        const dsub = selCands[e.dst].cand.pada_kind === 'SUBANTA' ? selCands[e.dst].cand.subanta : null;
        if (dsub && dsub.pada_vibhakti === 1 && !v1AbhByVerb.has(e.src)) v1AbhByVerb.set(e.src, e.dst);
      }
    }
    for (let ei = 0; ei < predEdges.length; ei++) {
      const e = predEdges[ei];
      if (v1AbhByVerb.has(e.src) && e.label !== 'KARTA' && e.label !== 'KARMA' && e.rel_prob < 0.05) {
        const kIdx = v1AbhByVerb.get(e.src);
        if (kIdx !== e.dst) {
          const dsub = selCands[e.dst].cand.pada_kind === 'SUBANTA' ? selCands[e.dst].cand.subanta : null;
          const ksub = selCands[kIdx].cand.pada_kind === 'SUBANTA' ? selCands[kIdx].cand.subanta : null;
          if (dsub && ksub && dsub.pada_vibhakti === 1 && dsub.pada_linga === ksub.pada_linga && dsub.pada_vacana === ksub.pada_vacana) {
            const rOffH = (kIdx * T + e.dst) * R;
            const rSliceH = new Float64Array(R);
            for (let r = 0; r < R; r++) rSliceH[r] = rData[rOffH + r];
            const rpAttr = softmax1D(rSliceH)[vishRidH];
            const hpAttr = headProbs[kIdx + 1][e.dst];
            if (rpAttr >= 0.50 && (hpAttr * rpAttr) > (e.arc_prob * Math.max(e.rel_prob, 1e-4))) {
              predEdges[ei].src = kIdx;
              predEdges[ei].src_node_id = tokens[kIdx].node_id;
              predEdges[ei].src_deva = tokens[kIdx].surface_deva;
              predEdges[ei].label = 'VISHESHANA_ATTRIBUTIVE';
              predEdges[ei].vakya_rel = AI_LABEL_TO_VAKYA_REL.VISHESHANA_ATTRIBUTIVE;
              predEdges[ei].arc_prob = Number(hpAttr.toFixed(4));
              predEdges[ei].rel_prob = Number(rpAttr.toFixed(4));
            }
          }
        }
      }
    }

    // V6.0 SUTRA:2.3.2 Cross-Linga AMB-38C Guard (0 params):
    // A neuter V2 sg O10_QUALITY_GUNA manner adverb CANNOT modify a Masculine/Feminine V2 noun as
    // VISHESHANA_ATTRIBUTIVE (strict Linga disagreement -> must attach to the finite verb as KRIYA_VISHESHANA!).
    const kvRidCl = EDGE_LABEL_TO_ID.KRIYA_VISHESHANA;
    const finiteTins = [];
    for (let iT = 0; iT < T; iT++) if (selCands[iT].cand.pada_kind === 'TINANTA') finiteTins.push(iT);
    if (finiteTins.length) {
      for (let ei = 0; ei < predEdges.length; ei++) {
        const e = predEdges[ei];
        if (e.label !== 'VISHESHANA_ATTRIBUTIVE') continue;
        const dcE = selCands[e.dst].cand;
        const scE = selCands[e.src].cand;
        if (dcE.pada_kind === 'SUBANTA' && scE.pada_kind === 'SUBANTA') {
          const dsub = dcE.subanta || {};
          const ssub = scE.subanta || {};
          const dOnts = dsub.ontology_classes || [];
          if (
            dsub.pada_vibhakti === 2 && dsub.pada_linga === 'N'
            && (dsub.pada_vacana ?? 1) === 1 && dOnts.includes('O10_QUALITY_GUNA')
            && ssub.pada_vibhakti === 2 && (ssub.pada_linga === 'M' || ssub.pada_linga === 'F')
          ) {
            const hasAgree = (tokens[e.dst].candidates || []).some(cc =>
              cc.pada_kind === 'SUBANTA' && cc.subanta?.pada_vibhakti === 2 && cc.subanta?.pada_linga === ssub.pada_linga
            );
            if (!hasAgree) {
              let bestV = finiteTins[0], bestScV = -1, bestRpV = 0;
              for (const vt of finiteTins) {
                const rOffV = (vt * T + e.dst) * R;
                const rSliceV = new Float64Array(R);
                for (let r = 0; r < R; r++) rSliceV[r] = rData[rOffV + r];
                const rpV = softmax1D(rSliceV)[kvRidCl];
                const scV = headProbs[vt + 1][e.dst] * rpV;
                if (scV > bestScV) { bestScV = scV; bestV = vt; bestRpV = rpV; }
              }
              predEdges[ei].src = bestV;
              predEdges[ei].src_node_id = tokens[bestV].node_id;
              predEdges[ei].src_deva = tokens[bestV].surface_deva;
              predEdges[ei].label = 'KRIYA_VISHESHANA';
              predEdges[ei].vakya_rel = AI_LABEL_TO_VAKYA_REL.KRIYA_VISHESHANA;
              predEdges[ei].arc_prob = Number(headProbs[bestV + 1][e.dst].toFixed(4));
              predEdges[ei].rel_prob = Number(bestRpV.toFixed(4));
              predEdges[ei].paniniResolved = true;
            }
          }
        }
      }
    }

    // V5.1/V6.0 SUTRA:1.4.51 Bidirectional Dvikarmaka PRADHANA_KARMA / GAUNA_KARMA Uniqueness Guard (0 params)
    const dvikPradh = new Map();
    const dvikGauna = new Map();
    predEdges.forEach((e, ei) => {
      const scD = selCands[e.src].cand;
      if (scD.pada_kind === 'TINANTA' && scD.tinanta?.karmakatva === 'DVIKARMAKA') {
        if (e.label === 'PRADHANA_KARMA') {
          if (!dvikPradh.has(e.src)) dvikPradh.set(e.src, []);
          dvikPradh.get(e.src).push(ei);
        } else if (e.label === 'GAUNA_KARMA') {
          if (!dvikGauna.has(e.src)) dvikGauna.set(e.src, []);
          dvikGauna.get(e.src).push(ei);
        }
      }
    });
    if (dvikPradh.size || dvikGauna.size) {
      const pradhRid = EDGE_LABEL_TO_ID.PRADHANA_KARMA;
      const gaunaRid = EDGE_LABEL_TO_ID.GAUNA_KARMA;
      const gaunaScore = (sD, ei) => {
        const dG = predEdges[ei].dst;
        const rOffG = (sD * T + dG) * R;
        const rSliceG = new Float64Array(R);
        for (let r = 0; r < R; r++) rSliceG[r] = rData[rOffG + r];
        const rpG = softmax1D(rSliceG);
        let sc = Math.log(Math.max(1e-6, rpG[gaunaRid])) - Math.log(Math.max(1e-6, rpG[pradhRid]));
        const ontsI = selCands[dG].cand.pada_kind === 'SUBANTA' ? (selCands[dG].cand.subanta?.ontology_classes || []) : [];
        if (ontsI.some(o => o === 'O1_HUMAN_DEVA' || o === 'O2_ANIMAL_PRANI' || o === 'O6_PLACE_SPACE')) sc += 0.35;
        if (ontsI.some(o => o === 'O9_SUBSTANCE_DRAVYA' || o === 'O12_KNOWLEDGE_SPEECH' || o === 'O13_ABSTRACT_VALUE_GOAL' || o === 'O5_TOOL_WEAPON_ARTIFACT')) sc -= 0.35;
        return { sc, gProb: rpG[gaunaRid], pProb: rpG[pradhRid] };
      };
      for (const [sD, pkIdxs] of dvikPradh.entries()) {
        if (pkIdxs.length >= 2 && !dvikGauna.has(sD)) {
          let gEi = pkIdxs[0], best = gaunaScore(sD, pkIdxs[0]);
          for (const ei of pkIdxs.slice(1)) {
            const cur = gaunaScore(sD, ei);
            if (cur.sc > best.sc) { best = cur; gEi = ei; }
          }
          predEdges[gEi].label = 'GAUNA_KARMA';
          predEdges[gEi].vakya_rel = AI_LABEL_TO_VAKYA_REL.GAUNA_KARMA;
          predEdges[gEi].rel_prob = Number(best.gProb.toFixed(4));
        }
      }
      for (const [sD, gkIdxs] of dvikGauna.entries()) {
        if (gkIdxs.length >= 2 && !dvikPradh.has(sD)) {
          let pEi = gkIdxs[0], best = gaunaScore(sD, gkIdxs[0]);
          for (const ei of gkIdxs.slice(1)) {
            const cur = gaunaScore(sD, ei);
            if (cur.sc < best.sc) { best = cur; pEi = ei; }
          }
          predEdges[pEi].label = 'PRADHANA_KARMA';
          predEdges[pEi].vakya_rel = AI_LABEL_TO_VAKYA_REL.PRADHANA_KARMA;
          predEdges[pEi].rel_prob = Number(best.pProb.toFixed(4));
        }
      }
    }

    // V6.0 DELTA-2.1 SUTRA:2.3.18 AMB-17 Passive V3 KARTA vs KARANA Animacy Swap Guard (0 params)
    const kartaRidP = EDGE_LABEL_TO_ID.KARTA;
    const karanaRidP = EDGE_LABEL_TO_ID.KARANA;
    const passV3Karta = new Map();
    const passV3Karana = new Map();
    predEdges.forEach((e, ei) => {
      const scP = selCands[e.src].cand;
      const dcP = selCands[e.dst].cand;
      const isPassHead = (
        (scP.pada_kind === 'TINANTA' && (scP.tinanta?.abhihita_slot === 'KARMA' || scP.tinanta?.abhihita_slot === 'BHAVA'))
        || (scP.pada_kind === 'SUBANTA' && ['KTA', 'KRITYA_TAVYAT_ANIYAR_YAT'].includes(scP.subanta?.kridanta_spec?.kridanta_class)
          && ['KARMA', 'BHAVA'].includes(scP.subanta?.kridanta_spec?.kridanta_abhihita_slot))
      );
      if (isPassHead && dcP.pada_kind === 'SUBANTA' && dcP.subanta?.pada_vibhakti === 3) {
        if (e.label === 'KARTA') {
          if (!passV3Karta.has(e.src)) passV3Karta.set(e.src, []);
          passV3Karta.get(e.src).push(ei);
        } else if (e.label === 'KARANA') {
          if (!passV3Karana.has(e.src)) passV3Karana.set(e.src, []);
          passV3Karana.get(e.src).push(ei);
        }
      }
    });
    const v3AnimTier = (dIdx) => {
      const ontsV = selCands[dIdx].cand.subanta?.ontology_classes || [];
      if (ontsV.includes('O1_HUMAN_DEVA') || ontsV.includes('O2_ANIMAL_PRANI')) return 2;
      if (ontsV.includes('O5_TOOL_WEAPON_ARTIFACT') || ontsV.includes('O9_SUBSTANCE_DRAVYA') || ontsV.includes('O4_BODY_PART')) return 0;
      return 1;
    };
    for (const [sP, kIdxs] of passV3Karta.entries()) {
      if (kIdxs.length === 1 && passV3Karana.has(sP)) {
        const kEi = kIdxs[0];
        if (v3AnimTier(predEdges[kEi].dst) === 0) {
          const animKaranas = passV3Karana.get(sP).filter(ei => v3AnimTier(predEdges[ei].dst) === 2);
          if (animKaranas.length) {
            const getRp = (srcI, dstI, rid) => {
              const rOff = (srcI * T + dstI) * R;
              const rSl = new Float64Array(R);
              for (let r = 0; r < R; r++) rSl[r] = rData[rOff + r];
              return softmax1D(rSl)[rid];
            };
            let aEi = animKaranas[0], bestA = getRp(sP, predEdges[aEi].dst, kartaRidP);
            for (const ei of animKaranas.slice(1)) {
              const p = getRp(sP, predEdges[ei].dst, kartaRidP);
              if (p > bestA) { bestA = p; aEi = ei; }
            }
            const rpT = getRp(sP, predEdges[kEi].dst, karanaRidP);
            if (bestA >= 0.03 && rpT >= 0.03) {
              predEdges[aEi].label = 'KARTA';
              predEdges[aEi].vakya_rel = AI_LABEL_TO_VAKYA_REL.KARTA;
              predEdges[aEi].rel_prob = Number(bestA.toFixed(4));
              predEdges[aEi].paniniResolved = true;
              predEdges[kEi].label = 'KARANA';
              predEdges[kEi].vakya_rel = AI_LABEL_TO_VAKYA_REL.KARANA;
              predEdges[kEi].rel_prob = Number(rpT.toFixed(4));
              predEdges[kEi].paniniResolved = true;
            }
          }
        }
      }
    }

    // V6.0 DELTA-2.2 SUTRA:2.3.23 (hetau) Abstract-Cause V3 HETU vs KARANA Guard (0 params)
    const hetuRid = EDGE_LABEL_TO_ID.HETU;
    if (hetuRid !== undefined) {
      const HETU_ABSTRACT_SET = new Set(['O13_ABSTRACT_VALUE_GOAL', 'O11_ACTION_BHAVA']);
      for (let ei = 0; ei < predEdges.length; ei++) {
        const e = predEdges[ei];
        if (e.label !== 'KARANA') continue;
        const scH = selCands[e.src].cand;
        const dcH = selCands[e.dst].cand;
        if (scH.pada_kind === 'TINANTA' && scH.tinanta?.abhihita_slot === 'KARTA'
            && dcH.pada_kind === 'SUBANTA' && dcH.subanta?.pada_vibhakti === 3) {
          const dOntsH = dcH.subanta?.ontology_classes || [];
          if (dOntsH.length && dOntsH.every(o => HETU_ABSTRACT_SET.has(o))) {
            const rOffH = (e.src * T + e.dst) * R;
            const rSlH = new Float64Array(R);
            for (let r = 0; r < R; r++) rSlH[r] = rData[rOffH + r];
            const pHetu = softmax1D(rSlH)[hetuRid];
            if (pHetu >= 0.12) {
              predEdges[ei].label = 'HETU';
              predEdges[ei].vakya_rel = AI_LABEL_TO_VAKYA_REL.HETU;
              predEdges[ei].rel_prob = Number(pHetu.toFixed(4));
              predEdges[ei].paniniResolved = true;
            }
          }
        }
      }
    }
  }

  // 2d. v5.1 GAP-V5-A: Copular 'sati' promotion + Orphan / Double-Participle Sati-Saptami (2.3.37) V7 Subject Attachment
  if (!isArsha && predEdges.length >= 2) {
    const satiPartsByMain = new Map();
    const satiHasSubj = new Set();
    for (const e of predEdges) {
      if (e.label === 'SATI_SAPTAMI_FRAME') {
        const dc = selCands[e.dst].cand;
        const dsub = dc.pada_kind === 'SUBANTA' ? dc.subanta : null;
        if (dsub && dsub.pada_vibhakti === 7 && dsub.vritti_flags?.is_kridanta) {
          if (!satiPartsByMain.has(e.src)) satiPartsByMain.set(e.src, []);
          satiPartsByMain.get(e.src).push(e.dst);
        }
      }
      if (e.label === 'KARTA' || e.label === 'KARMA') satiHasSubj.add(e.src);
    }
    if (satiPartsByMain.size) {
      const satiRid = EDGE_LABEL_TO_ID.SATI_SAPTAMI_FRAME;
      const COP_SATI_SET = new Set(['sati', 'satsu', 'satyoH']);
      for (let ei = 0; ei < predEdges.length; ei++) {
        const e = predEdges[ei];
        if (satiPartsByMain.has(e.src) && e.label.startsWith('ADHIKARANA_')) {
          const dSurf = (tokens[e.dst].surface_slp1 || '').trim();
          const dc = selCands[e.dst].cand;
          const dsub = dc.pada_kind === 'SUBANTA' ? dc.subanta : null;
          if (COP_SATI_SET.has(dSurf) && dsub && dsub.pada_vibhakti === 7) {
            const rOffS = (e.src * T + e.dst) * R;
            const rSliceS = new Float64Array(R);
            for (let r = 0; r < R; r++) rSliceS[r] = rData[rOffS + r];
            predEdges[ei].label = 'SATI_SAPTAMI_FRAME';
            predEdges[ei].vakya_rel = AI_LABEL_TO_VAKYA_REL.SATI_SAPTAMI_FRAME;
            predEdges[ei].rel_prob = Number(softmax1D(rSliceS)[satiRid].toFixed(4));
            satiPartsByMain.get(e.src).push(e.dst);
          }
        }
      }
    }
    for (const [mainV, pList] of satiPartsByMain.entries()) {
      let orphanPs = pList.filter(p => !satiHasSubj.has(p));
      if (!orphanPs.length) continue;
      const COP_SATI = new Set(['sati', 'satsu', 'satyoH']);
      orphanPs.sort((a, b) => {
        const ca = COP_SATI.has((tokens[a].surface_slp1 || '').trim()) ? 1 : 0;
        const cb = COP_SATI.has((tokens[b].surface_slp1 || '').trim()) ? 1 : 0;
        return ca !== cb ? ca - cb : a - b;
      });
      for (let ei = 0; ei < predEdges.length; ei++) {
        const e = predEdges[ei];
        if (e.src === mainV && e.label.startsWith('ADHIKARANA_') && e.rel_prob < 0.25) {
          const dIdx = e.dst;
          const dc = selCands[dIdx].cand;
          const dsub = dc.pada_kind === 'SUBANTA' ? dc.subanta : null;
          if (!dsub || dsub.pada_vibhakti !== 7 || dsub.vritti_flags?.is_kridanta) continue;
          const dVac = dsub.pada_vacana ?? 1;
          const dLin = dsub.pada_linga || '';
          let matchedP = null;
          for (const p of orphanPs) {
            const psub = selCands[p].cand.subanta || {};
            if ((psub.pada_vacana ?? 1) === dVac) {
              if (matchedP === null || psub.pada_linga === dLin) {
                matchedP = p;
                if (psub.pada_linga === dLin) break;
              }
            }
          }
          if (matchedP !== null && matchedP !== dIdx) {
            const psub = selCands[matchedP].cand.subanta || {};
            const pks = psub.kridanta_spec || {};
            const newLbl = (pks.kridanta_class === 'KTA' && pks.kridanta_abhihita_slot === 'KARMA') ? 'KARMA' : 'KARTA';
            const newRid = EDGE_LABEL_TO_ID[newLbl];
            const rOff = (matchedP * T + dIdx) * R;
            const rSlice = new Float64Array(R);
            for (let r = 0; r < R; r++) rSlice[r] = rData[rOff + r];
            predEdges[ei].src = matchedP;
            predEdges[ei].src_node_id = tokens[matchedP].node_id;
            predEdges[ei].src_deva = tokens[matchedP].surface_deva;
            predEdges[ei].label = newLbl;
            predEdges[ei].vakya_rel = AI_LABEL_TO_VAKYA_REL[newLbl];
            predEdges[ei].arc_prob = Number(headProbs[matchedP + 1][dIdx].toFixed(4));
            predEdges[ei].rel_prob = Number(softmax1D(rSlice)[newRid].toFixed(4));
            predEdges[ei].paniniResolved = true;
            satiHasSubj.add(matchedP);
            orphanPs = orphanPs.filter(p => p !== matchedP);
            if (!orphanPs.length) break;
          }
        }
      }
    }
  }

  // 3. Adhyahara (Neural Head + Deterministic SUTRA:1.4.105 DROPPED_KARTA & GAP-V5-B Karmani DROPPED_KARMA)
  const adhyahara = [];
  const adhSeen = new Set();
  for (let i = 0; i < T; i++) {
    let bestA = 0;
    for (let a = 1; a < 4; a++) if (adhData[i * 4 + a] > adhData[i * 4 + bestA]) bestA = a;
    if (bestA > 0) {
      const slot = ADHYAHARA_LIST[bestA];
      adhSeen.add(`${i}:${slot}`);
      adhyahara.push({ token_index: i, surface_deva: tokens[i].surface_deva, slot, source: 'neural' });
    }
  }
  const kartaSrcs = new Set(predEdges.filter(e => e.label === 'KARTA' || e.label === 'PRAYOJAKA_KARTA').map(e => e.src));
  const karmaSrcs = new Set(predEdges.filter(e => e.label === 'KARMA' || e.label === 'PRADHANA_KARMA' || e.label === 'GAUNA_KARMA').map(e => e.src));
  const PRON_MAP = { '3:1': 'अहम्', '3:2': 'आवाम्', '3:3': 'वयम्', '2:1': 'त्वम्', '2:2': 'युवाम्', '2:3': 'यूयम्' };
  const KARMA_PRON_MAP = { 1: 'तत्', 2: 'ते', 3: 'तानि' };
  for (let i = 0; i < T; i++) {
    const c = selCands[i].cand;
    if (c.pada_kind === 'TINANTA' && c.tinanta) {
      const tin = c.tinanta;
      if (tin.abhihita_slot === 'KARTA' && (tin.purusha === 2 || tin.purusha === 3) && !kartaSrcs.has(i)) {
        if (!adhSeen.has(`${i}:DROPPED_KARTA`)) {
          adhyahara.push({
            token_index: i,
            surface_deva: tokens[i].surface_deva,
            slot: 'DROPPED_KARTA',
            implied_deva: PRON_MAP[`${tin.purusha}:${tin.vacana}`] || 'अहम्/त्वम्',
            sutra: '1.4.105',
            source: 'panini_rule',
          });
        }
      } else if (tin.abhihita_slot === 'KARMA' && tin.karmakatva !== 'AKARMAKA' && !karmaSrcs.has(i)) {
        if (!adhSeen.has(`${i}:DROPPED_KARMA`)) {
          adhyahara.push({
            token_index: i,
            surface_deva: tokens[i].surface_deva,
            slot: 'DROPPED_KARMA',
            implied_deva: KARMA_PRON_MAP[tin.vacana] || 'तत्',
            sutra: '2.3.1',
            source: 'panini_rule',
          });
        }
      }
    }
  }

  return {
    record: rec,
    selected_cand_indices: selCands.map(x => x.bestK),
    selected_vakya_indices: selCands.map(x => x.cand._vakyaCandIdx ?? 0),
    selected_cands: selCands,
    edges: predEdges,
    ambiguity_chips: ambiguityChips,
    adhyahara_predictions: adhyahara,
    panini_invariant_violated: false,
  };
}

// ============================================================================
// BROWSER CLIENT WITH CACHESTORAGE PERSISTENCE + PROGRESS STREAMING
// ============================================================================
async function fetchCachedBytes(url, onProgress) {
  let cache = null;
  try {
    if (typeof caches !== 'undefined') cache = await caches.open(CACHE_NAME);
  } catch (_) {}

  if (cache) {
    const hit = await cache.match(url);
    if (hit) {
      if (onProgress) onProgress(100, true);
      return new Uint8Array(await hit.arrayBuffer());
    }
  }

  const resp = await fetch(url);
  if (!resp.ok) throw new Error(`HTTP ${resp.status} fetching ${url}`);
  const total = Number(resp.headers.get('content-length') || 0);

  let bytes;
  if (resp.body && total > 0 && onProgress) {
    const reader = resp.body.getReader();
    const chunks = [];
    let loaded = 0;
    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      chunks.push(value);
      loaded += value.byteLength;
      onProgress(Math.min(99, Math.round((loaded / total) * 100)), false, loaded, total);
    }
    bytes = new Uint8Array(loaded);
    let offset = 0;
    for (const ch of chunks) { bytes.set(ch, offset); offset += ch.byteLength; }
  } else {
    bytes = new Uint8Array(await resp.arrayBuffer());
  }

  if (cache) {
    try {
      await cache.put(url, new Response(bytes.buffer, { headers: { 'Content-Type': 'application/octet-stream' } }));
    } catch (_) {}
  }
  if (onProgress) onProgress(100, false, bytes.byteLength, bytes.byteLength);
  return bytes;
}

export const PaniniGraphClient = {
  ort: null,
  session: null,
  samasaSession: null,
  dVocab: null,
  pVocab: null,
  amarakoshaMap: null,
  activeVariant: 'int8',
  ready: false,
  samasaReady: false,
  loading: false,
  samasaLoading: false,
  cachedLocally: false,
  samasaCachedLocally: false,
  lastError: null,

  async checkCached() {
    try {
      if (typeof caches === 'undefined') return false;
      const cache = await caches.open(CACHE_NAME);
      const hitInt8 = await cache.match(`${HF_REPO_BASE}/paninigraph_70m_int8.onnx`);
      const hitWeb = await cache.match(`${HF_REPO_BASE}/paninigraph_70m_web_int8.onnx`);
      const hitSam = await cache.match(`${HF_REPO_BASE}/paninigraph_70m_samasa_int8.onnx`)
        || await cache.match(`${HF_REPO_BASE}/paninigraph_70m_samasa_web_int8.onnx`);
      this.cachedLocally = !!(hitInt8 || hitWeb);
      this.samasaCachedLocally = !!hitSam;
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
      onStatus('Loading ONNX Runtime Web…');
      const ort = await import(ORT_CDN);
      ort.env.wasm.wasmPaths = ORT_WASM_DIR;
      ort.env.wasm.numThreads = (typeof crossOriginIsolated !== 'undefined' && crossOriginIsolated) ? 4 : 1;
      this.ort = ort;

      onStatus('Loading PaniniGraph-70M v5.1 vocabularies & Primary-Sense Amarakosha (28k stems)…');
      const [dBytes, pBytes, oBytes] = await Promise.all([
        fetchCachedBytes(`${HF_REPO_BASE}/dhatu_vocab.json`),
        fetchCachedBytes(`${HF_REPO_BASE}/prat_vocab.json`),
        fetchCachedBytes(`${HF_REPO_BASE}/amarakosha_ontology.json`).catch(() => null),
      ]);
      const td = new TextDecoder();
      this.dVocab = JSON.parse(td.decode(dBytes));
      this.pVocab = JSON.parse(td.decode(pBytes));
      if (oBytes) {
        try { this.amarakoshaMap = JSON.parse(td.decode(oBytes)); } catch (_) {}
      }

      onStatus('Fetching PaniniGraph-70M v5.1 INT8 ONNX (87 MB)…');
      const modelBytes = await fetchCachedBytes(`${HF_REPO_BASE}/paninigraph_70m_int8.onnx`, (pct, fromCache, loaded, total) => {
        if (fromCache) onStatus('Loading PaniniGraph-70M v5.1 from local cache…');
        else if (total) onStatus(`Downloading PaniniGraph-70M v5.1… ${(loaded / 1e6).toFixed(1)} / ${(total / 1e6).toFixed(1)} MB (${pct}%)`);
      });

      onStatus('Initializing ONNX Runtime session…');
      try {
        this.session = await ort.InferenceSession.create(modelBytes, {
          executionProviders: ['wasm'],
          graphOptimizationLevel: 'basic',
        });
        this.activeVariant = 'int8';
      } catch (eGather) {
        // Automatic browser fallback to MatMul+Gemm-only Web-INT8 variant if ORT-Web rejects quantized Gather!
        onStatus('Switching to browser-safe Web-INT8 ONNX (109 MB)…');
        const webBytes = await fetchCachedBytes(`${HF_REPO_BASE}/paninigraph_70m_web_int8.onnx`, (pct, fromCache, loaded, total) => {
          if (fromCache) onStatus('Loading Web-INT8 ONNX from local cache…');
          else if (total) onStatus(`Downloading Web-INT8 ONNX… ${(loaded / 1e6).toFixed(1)} / ${(total / 1e6).toFixed(1)} MB (${pct}%)`);
        });
        this.session = await ort.InferenceSession.create(webBytes, {
          executionProviders: ['wasm'],
          graphOptimizationLevel: 'basic',
        });
        this.activeVariant = 'web_int8';
      }
      this.ready = true;
      this.cachedLocally = true;
      onStatus(`✓ PaniniGraph-70M v5.1 Ready (${this.activeVariant === 'web_int8' ? 'Web-INT8' : '87 MB INT8'} • Cached)`);
      // Auto-load Samasa companion if already cached locally
      if (this.samasaCachedLocally && !this.samasaReady) {
        this.loadSamasa(() => {}).catch(() => {});
      }
      return true;
    } catch (err) {
      this.lastError = err?.message || String(err);
      onStatus(`⚠ AI Load Failed: ${this.lastError}`);
      throw err;
    } finally {
      this.loading = false;
    }
  },

  async loadSamasa(onStatus = () => {}) {
    if (this.samasaReady) return true;
    if (!this.ready || !this.ort) throw new Error('Load main PaniniGraph-70M v6.0 first');
    if (this.samasaLoading) return false;
    this.samasaLoading = true;
    try {
      const ort = this.ort;
      const preferWeb = this.activeVariant === 'web_int8';
      const primaryUrl = `${HF_REPO_BASE}/${preferWeb ? 'paninigraph_70m_samasa_web_int8.onnx' : 'paninigraph_70m_samasa_int8.onnx'}`;
      onStatus(`Fetching Samasa CKY v6.0 ONNX (${preferWeb ? '41.3 MB' : '22.8 MB'})…`);
      const sBytes = await fetchCachedBytes(primaryUrl, (pct, fromCache, loaded, total) => {
        if (fromCache) onStatus('Loading Samasa ONNX from local cache…');
        else if (total) onStatus(`Downloading Samasa ONNX… ${(loaded / 1e6).toFixed(1)} / ${(total / 1e6).toFixed(1)} MB (${pct}%)`);
      });
      try {
        this.samasaSession = await ort.InferenceSession.create(sBytes, {
          executionProviders: ['wasm'],
          graphOptimizationLevel: 'basic',
        });
      } catch (_) {
        if (preferWeb) throw _;
        onStatus('Switching to browser-safe Samasa Web-INT8 ONNX (63 MB)…');
        const swBytes = await fetchCachedBytes(`${HF_REPO_BASE}/paninigraph_70m_samasa_web_int8.onnx`, (pct, fromCache, loaded, total) => {
          if (fromCache) onStatus('Loading Samasa Web-INT8 from cache…');
          else if (total) onStatus(`Downloading Samasa Web-INT8… ${(loaded / 1e6).toFixed(1)} / ${(total / 1e6).toFixed(1)} MB (${pct}%)`);
        });
        this.samasaSession = await ort.InferenceSession.create(swBytes, {
          executionProviders: ['wasm'],
          graphOptimizationLevel: 'basic',
        });
      }
      this.samasaReady = true;
      this.samasaCachedLocally = true;
      onStatus('✓ Dual ONNX Ready (Main + Nested Samasa CKY v6.0)');
      return true;
    } finally {
      this.samasaLoading = false;
    }
  },

  featurizeToTensors(rec) {
    const ort = this.ort;
    const tokens = rec.tokens.slice(0, MAX_TOKS);
    const T = tokens.length;
    const K = Math.max(1, Math.min(MAX_CANDS, Math.max(...tokens.map(t => t.candidates.length))));

    const dhatuId = new BigInt64Array(T * K);
    const pratId = new BigInt64Array(T * K);
    const ontMh = new Float32Array(T * K * ONTOLOGY_LIST.length);
    const upasIds = new BigInt64Array(T * K * 3);
    const tokChars = new BigInt64Array(T * MAX_CHARS);
    const padaKind = new BigInt64Array(T * K);
    const vrittiFlags = new Float32Array(T * K * 4);
    const lingaBase = new BigInt64Array(T * K);
    const lingaUsed = new BigInt64Array(T * K);
    const vibhakti = new BigInt64Array(T * K);
    const vacana = new BigInt64Array(T * K);
    const lakara = new BigInt64Array(T * K);
    const padi = new BigInt64Array(T * K);
    const purusha = new BigInt64Array(T * K);
    const karmakatva = new BigInt64Array(T * K);
    const abhihita = new BigInt64Array(T * K);
    const sanadi = new BigInt64Array(T * K);
    const krtClass = new BigInt64Array(T * K);
    const candMask = new Uint8Array(T * K);
    const registerId = BigInt64Array.from([BigInt(REGISTER_TO_ID[rec.meta?.register] ?? 1)]);

    for (let ti = 0; ti < T; ti++) {
      const tok = tokens[ti];
      const chs = encodeChars(tok.surface_slp1, MAX_CHARS);
      for (let ci = 0; ci < MAX_CHARS; ci++) tokChars[ti * MAX_CHARS + ci] = BigInt(chs[ci]);

      const cands = tok.candidates.slice(0, K);
      for (let ki = 0; ki < cands.length; ki++) {
        const c = cands[ki];
        const idx = ti * K + ki;
        candMask[idx] = 1;
        if (c.pada_kind === 'TINANTA' && c.tinanta) {
          const tin = c.tinanta;
          dhatuId[idx] = BigInt(this.dVocab[tin.dhatu_id] ?? 1);
          const ups = (tin.upasargas_slp1 || []).slice(0, 3);
          for (let ui = 0; ui < ups.length; ui++) upasIds[idx * 3 + ui] = BigInt(UPASARGA_TO_ID[ups[ui]] ?? 0);
          padaKind[idx] = 1n;
          vacana[idx] = BigInt(Math.min(4, Math.max(0, tin.vacana ?? 1)));
          lakara[idx] = BigInt(LAKARA_TO_ID[tin.lakara] ?? 1);
          padi[idx] = tin.padi === 'P' ? 1n : 2n;
          purusha[idx] = BigInt(Math.min(4, Math.max(0, tin.purusha ?? 1)));
          karmakatva[idx] = BigInt(KARMAKATVA_TO_ID[tin.karmakatva] ?? 2);
          abhihita[idx] = BigInt(ABHIHITA_TO_ID[tin.abhihita_slot] ?? 1);
          sanadi[idx] = BigInt(tin.sanadi_chain?.length ? (SANADI_TO_ID[tin.sanadi_chain[0]] ?? 0) : 0);
          krtClass[idx] = 1n;
        } else {
          const sub = c.subanta || {};
          const vf = sub.vritti_flags || {};
          const ks = sub.kridanta_spec || null;
          dhatuId[idx] = BigInt(ks ? (this.dVocab[ks.dhatu_id] ?? 0) : 0);
          pratId[idx] = BigInt(this.pVocab[sub.pratipadika_id] ?? 1);
          for (const o of (sub.ontology_classes || [])) {
            if (ONTOLOGY_TO_ID[o] !== undefined) ontMh[idx * ONTOLOGY_LIST.length + ONTOLOGY_TO_ID[o]] = 1.0;
          }
          if (ks?.upasargas_slp1) {
            const ups = ks.upasargas_slp1.slice(0, 3);
            for (let ui = 0; ui < ups.length; ui++) upasIds[idx * 3 + ui] = BigInt(UPASARGA_TO_ID[ups[ui]] ?? 0);
          }
          padaKind[idx] = 2n;
          vrittiFlags[idx * 4 + 0] = vf.is_avyaya ? 1.0 : 0.0;
          vrittiFlags[idx * 4 + 1] = vf.is_kridanta ? 1.0 : 0.0;
          vrittiFlags[idx * 4 + 2] = vf.is_taddhitanta ? 1.0 : 0.0;
          vrittiFlags[idx * 4 + 3] = vf.is_samasta_pada ? 1.0 : 0.0;
          lingaBase[idx] = BigInt(LINGA_BASE_TO_ID[sub.pratipadika_linga] ?? 1);
          lingaUsed[idx] = BigInt(LINGA_USED_TO_ID[sub.pada_linga] ?? 1);
          vibhakti[idx] = BigInt(Math.min(9, Math.max(0, sub.pada_vibhakti ?? 1)));
          vacana[idx] = BigInt(Math.min(4, Math.max(0, sub.pada_vacana ?? 1)));
          krtClass[idx] = BigInt(ks ? (KRT_CLASS_TO_ID[ks.kridanta_class] ?? 0) : 0);
        }
      }
    }

    return {
      dhatu_id: new ort.Tensor('int64', dhatuId, [1, T, K]),
      prat_id: new ort.Tensor('int64', pratId, [1, T, K]),
      ontology_mh: new ort.Tensor('float32', ontMh, [1, T, K, ONTOLOGY_LIST.length]),
      upasarga_ids: new ort.Tensor('int64', upasIds, [1, T, K, 3]),
      tok_chars: new ort.Tensor('int64', tokChars, [1, T, MAX_CHARS]),
      pada_kind: new ort.Tensor('int64', padaKind, [1, T, K]),
      vritti_flags: new ort.Tensor('float32', vrittiFlags, [1, T, K, 4]),
      linga_base: new ort.Tensor('int64', lingaBase, [1, T, K]),
      linga_used: new ort.Tensor('int64', lingaUsed, [1, T, K]),
      vibhakti: new ort.Tensor('int64', vibhakti, [1, T, K]),
      vacana: new ort.Tensor('int64', vacana, [1, T, K]),
      lakara: new ort.Tensor('int64', lakara, [1, T, K]),
      padi: new ort.Tensor('int64', padi, [1, T, K]),
      purusha: new ort.Tensor('int64', purusha, [1, T, K]),
      karmakatva: new ort.Tensor('int64', karmakatva, [1, T, K]),
      abhihita: new ort.Tensor('int64', abhihita, [1, T, K]),
      sanadi: new ort.Tensor('int64', sanadi, [1, T, K]),
      krt_class: new ort.Tensor('int64', krtClass, [1, T, K]),
      cand_mask: new ort.Tensor('bool', candMask, [1, T, K]),
      register_id: new ort.Tensor('int64', registerId, [1]),
    };
  },

  async runOnGraph(graph, PaniniEngine) {
    if (!this.ready || !this.session) throw new Error('PaniniGraph-70M v5.0 not loaded yet');
    const rec = buildVakyaRecordFromGraph(graph, PaniniEngine);
    if (!rec.tokens.length) return null;
    // v5.1/v6 Pillar 1 Rule 3: Primary-Sense Amarakosha fallback when caller ontology is empty or generic default (O9/O13)
    if (this.amarakoshaMap) {
      const SUF_FALLBACKS = [
        ['ena', 'a'], ['eRa', 'a'], ['asya', 'a'], ['AnAm', 'a'], ['eByaH', 'a'],
        ['ezu', 'a'], ['Aya', 'a'], ['At', 'a'], ['Am', 'a'], ['An', 'a'],
        ['AH', 'a'], ['aH', 'a'], ['am', 'a'], ['aM', 'a'], ['e', 'a'], ['O', 'a'],
        ['iH', 'i'], ['im', 'i'], ['uH', 'u'], ['um', 'u'], ['H', ''], ['m', ''], ['M', ''],
      ];
      for (const tok of rec.tokens) {
        const surfC = (tok.surface_slp1 || '').replace(/M$/, 'm');
        for (const c of tok.candidates) {
          if (c.pada_kind === 'SUBANTA' && c.subanta) {
            const stem = (c.subanta.pratipadika_id || '').split(':')[1] || '';
            const cur = c.subanta.ontology_classes || [];
            const isGeneric = cur.length === 0 || (cur.length === 1 && (cur[0] === 'O9_SUBSTANCE_DRAVYA' || cur[0] === 'O13_ABSTRACT_VALUE_GOAL'));
            let idxs = this.amarakoshaMap[stem] || this.amarakoshaMap[stem.replace(/M$/, 'm')];
            if (isGeneric && !idxs && surfC) {
              for (const [suf, addCh] of SUF_FALLBACKS) {
                if (surfC.length > suf.length + 2 && surfC.endsWith(suf)) {
                  const tryIdxs = this.amarakoshaMap[surfC.slice(0, -suf.length) + addCh];
                  if (tryIdxs) { idxs = tryIdxs; break; }
                }
              }
            }
            if (isGeneric && Array.isArray(idxs) && idxs.length) {
              c.subanta.ontology_classes = idxs.map(i => ONTOLOGY_LIST[i]).filter(Boolean);
            }
          }
        }
      }
    }
    const t0 = performance.now();
    const feeds = this.featurizeToTensors(rec);
    const outputs = await this.session.run(feeds);
    const decoded = decodePaninianSentence(rec, outputs);

    // Optional Dual Samasa CKY v4.0 ONNX pass when samasaSession is loaded & compounds are present
    decoded.samasa_predictions = [];
    if (this.samasaReady && this.samasaSession && outputs.z_tokens) {
      const samToks = rec.tokens
        .map((t, ti) => ({ t, ti, leaves: (t.compound_split_slp1 || []).slice(0, MAX_COMPS) }))
        .filter(x => x.leaves.length >= 2);
      if (samToks.length) {
        const ort = this.ort;
        const T = rec.tokens.length;
        const S = samToks.length;
        const M = Math.max(...samToks.map(x => x.leaves.length));
        const tokMask = new Uint8Array(T).fill(1);
        const sb = new BigInt64Array(S);
        const st = new BigInt64Array(S);
        const cp = new BigInt64Array(S * M);
        const co = new Float32Array(S * M * ONTOLOGY_LIST.length);
        const cf = new Float32Array(S * M * 6);
        const cc = new BigInt64Array(S * M * MAX_CHARS);
        const cm = new Uint8Array(S * M);
        const AVY_SET = new Set(['a', 'an', 'na', 'sa', 'su', 'dus', 'dur', 'niH', 'nir', 'upa', 'prati', 'yaTA', 'anu', 'aDi', 'ati', 'ku']);
        const KRD_SET = new Set(['sTa', 'ga', 'gata', 'kAra', 'kara', 'ja', 'da', 'jYa', 'vid', 'pAla', 'Dara', 'hara', 'BAj', 'BUta', 'kfta', 'hata', 'pa', 'ha', 'han', 'BU', 'kft', 'Bft', 'vit', 'dfS', 'yuj', 'sAd', 'mAtra']);
        const KRD_SUF = /(kAra|kara|pAla|Dara|hara|hAra|gata|BUta|kfta|jYa|sTa|dAyin|kArin|cAra|cara|vAda|vAha|nASa|prada|Bft|kft|Gna|BAj|vida|vit)$/;

        for (let si = 0; si < S; si++) {
          sb[si] = 0n;
          st[si] = BigInt(samToks[si].ti);
          const leaves = samToks[si].leaves;
          const tokSub0 = samToks[si].t.candidates?.[0]?.subanta || {};
          const tokVac = Number(tokSub0.pada_vacana || 0);
          for (let mi = 0; mi < leaves.length; mi++) {
            const lf = leaves[mi];
            const idx = si * M + mi;
            cp[idx] = BigInt(this.pVocab[`PRAT:${lf}:1`] ?? 1);
            const amIdxs = this.amarakoshaMap?.[lf];
            if (Array.isArray(amIdxs) && amIdxs.length) {
              for (const oi of amIdxs.slice(0, 2)) {
                if (oi >= 0 && oi < ONTOLOGY_LIST.length) co[idx * ONTOLOGY_LIST.length + oi] = 1.0;
              }
            } else {
              for (const o of inferOntologyClasses(lf, '')) {
                if (ONTOLOGY_TO_ID[o] !== undefined) co[idx * ONTOLOGY_LIST.length + ONTOLOGY_TO_ID[o]] = 1.0;
              }
            }
            const isFinal = mi === leaves.length - 1;
            const isFirst = mi === 0;
            cf[idx * 6 + 0] = AVY_SET.has(lf) ? 1.0 : 0.0;
            cf[idx * 6 + 1] = (KRD_SET.has(lf) || (lf.length >= 4 && KRD_SUF.test(lf))) ? 1.0 : 0.0;
            cf[idx * 6 + 3] = isFinal ? 1.0 : 0.0;
            cf[idx * 6 + 4] = isFinal ? 0.5 : (isFirst ? (tokVac === 2 ? 1.0 : (tokVac === 3 ? 0.5 : 0.0)) : 0.0);
            cf[idx * 6 + 5] = 0.25;
            const chs = encodeChars(lf, MAX_CHARS);
            for (let ci = 0; ci < MAX_CHARS; ci++) cc[idx * MAX_CHARS + ci] = BigInt(chs[ci]);
            cm[idx] = 1;
          }
        }
        const sFeeds = {
          z_tokens: outputs.z_tokens,
          tok_mask: new ort.Tensor('bool', tokMask, [1, T]),
          samasa_batch_idx: new ort.Tensor('int64', sb, [S]),
          samasa_tok_idx: new ort.Tensor('int64', st, [S]),
          samasa_comp_prat: new ort.Tensor('int64', cp, [S, M]),
          samasa_comp_ont: new ort.Tensor('float32', co, [S, M, ONTOLOGY_LIST.length]),
          samasa_comp_flags: new ort.Tensor('float32', cf, [S, M, 6]),
          samasa_comp_chars: new ort.Tensor('int64', cc, [S, M, MAX_CHARS]),
          samasa_comp_mask: new ort.Tensor('bool', cm, [S, M]),
        };
        const sOut = await this.samasaSession.run(sFeeds);
        const mData = sOut.samasa_macro_logits.data;
        const cData = sOut.samasa_case_logits.data;
        const T_SAM = 1.15;
        for (let si = 0; si < S; si++) {
          const mSlice = new Float64Array(12);
          for (let j = 0; j < 12; j++) mSlice[j] = mData[si * 12 + j] / T_SAM;
          const mp = softmax1D(mSlice);
          let bestM = 0;
          for (let j = 1; j < 12; j++) if (mp[j] > mp[bestM]) bestM = j;
          const macroName = SAMASA_MACRO_LIST[bestM];

          const cSlice = new Float64Array(8);
          for (let j = 0; j < 8; j++) cSlice[j] = cData[si * 8 + j] / T_SAM;
          const cpProbs = softmax1D(cSlice);
          const allowedC = SAMASA_MACRO_ALLOWED_CASES[macroName];
          let bestC = 0;
          let bestCv = -1;
          for (let j = 0; j < 8; j++) {
            if ((!allowedC || allowedC.has(SAMASA_CASE_LIST[j])) && cpProbs[j] > bestCv) {
              bestCv = cpProbs[j];
              bestC = j;
            }
          }
          decoded.samasa_predictions.push({
            token_index: samToks[si].ti,
            surface_deva: samToks[si].t.surface_deva,
            leaves_slp1: samToks[si].leaves,
            macro_class: macroName,
            case_label: SAMASA_CASE_LIST[bestC],
            macro_prob: Number(mp[bestM].toFixed(4)),
          });
        }
      }
    }

    decoded.latency_ms = Number((performance.now() - t0).toFixed(1));
    decoded.model_version = MODEL_VERSION;
    decoded.record = rec;
    return decoded;
  },
};

/**
 * Recompilation-Verified Surgical Hybrid Fusion:
 * Uses PaniniGraph-70M ONLY to resolve semantic ambiguities (same-vibhakti Karta vs Karana,
 * syncretic candidate selection, Karmani vs Bhave, scrambled attachments) while using
 * Vidyut reverse-path sentence recompilation (recompileFn) as a strict non-degradation guard!
 *
 * Guarantees:
 *   1. Never overwrites a round-trip-verified rule edge with a low-confidence AI edge (rel < 0.55).
 *   2. Never accepts any AI mutation that lowers recompiled exact surface-match score.
 *   3. Breaks genuine same-surface semantic ties (where BOTH parses compile to the exact same
 *      Sanskrit sentence, e.g. 3rd-case 'ramena' Karta vs 'banena' Karana) using high-confidence AI!
 */
export function applyAIPredictionToGraph(graph, aiRes, recompileFn = null) {
  if (!graph || !aiRes) return { applied: 0, guarded: 0, beforeExact: true, afterExact: true, log: [] };
  const nodeById = new Map(graph.nodes.map(n => [n.id, n]));
  const scoreGraph = (g) => {
    if (!recompileFn) return { matched: 0, total: 0, isExact: true };
    const r = recompileFn(g);
    const v = r?.validation || { matched: 0, total: 0, isExact: true };
    return { matched: v.matched ?? 0, total: v.total ?? 0, isExact: !!v.isExact };
  };

  let curScore = scoreGraph(graph);
  const beforeExact = curScore.isExact;
  let applied = 0;
  let guarded = 0;
  const log = [];

  // 1. Surgical Unary Candidate Disambiguation (only when AI is confident & round-trip does not degrade)
  (aiRes.record?.tokens || []).forEach((tok, idx) => {
    const node = nodeById.get(tok.node_id);
    if (!node || node.userOverriddenMorph) return;
    const sc = aiRes.selected_cands?.[idx];
    const topProb = sc?.probs?.[sc.bestK] ?? 1.0;

    if (node.role === 'entity' && node.candidates?.length > 1 && topProb >= 0.55) {
      const targetIdx = aiRes.selected_vakya_indices[idx];
      if (targetIdx >= 0 && targetIdx < node.candidates.length && node.selectedCandidateIdx !== targetIdx) {
        const prevIdx = node.selectedCandidateIdx;
        node.selectedCandidateIdx = targetIdx;
        const nextScore = scoreGraph(graph);
        if (nextScore.matched >= curScore.matched) {
          curScore = nextScore;
          applied++;
          log.push(`Unary disambiguated ${node.surface} -> candidate #${targetIdx + 1} (${Math.round(topProb * 100)}%)`);
        } else {
          node.selectedCandidateIdx = prevIdx;
          guarded++;
          log.push(`Recompile guard kept rule reading for ${node.surface}`);
        }
      }
    } else if (node.role === 'kriya' && (node.manifestMode === 'tin_karmani' || node.manifestMode === 'tin_bhave') && topProb >= 0.60) {
      const selC = sc?.cand;
      if (selC?.pada_kind === 'TINANTA' && selC.tinanta) {
        const nextMode = selC.tinanta.abhihita_slot === 'BHAVA' ? 'tin_bhave' : 'tin_karmani';
        if (node.manifestMode !== nextMode) {
          const prevMode = node.manifestMode;
          node.manifestMode = nextMode;
          const nextScore = scoreGraph(graph);
          if (nextScore.matched >= curScore.matched) {
            curScore = nextScore;
            applied++;
            log.push(`Voice disambiguated ${node.surface} -> ${nextMode}`);
          } else {
            node.manifestMode = prevMode;
            guarded++;
          }
        }
      }
    }
  });

  // 2. Surgical Semantic Edge Fusion (target-by-target with Recompile Guard!)
  // Protect round-trip-verified Visheshana-Kridanta subgraphs (e.g. ApadAm -> apahartAram -> SrIrAmam)
  // when AI confidence is low or when changing them degrades round-trip match.
  const aiEdgesByDst = new Map();
  for (const e of (aiRes.edges || [])) {
    if (!aiEdgesByDst.has(e.dst_node_id)) aiEdgesByDst.set(e.dst_node_id, []);
    aiEdgesByDst.get(e.dst_node_id).push(e);
  }

  const hasCoordAvyaya = graph.nodes.some(n => n.role === 'avyaya' && (n.norm === 'च' || n.norm === 'वा'));
  const KARAKA_RELS = new Set(['karta', 'karma', 'karana', 'sampradana', 'apadana', 'adhikarana']);

  for (const [dstId, candAiEdges] of aiEdgesByDst.entries()) {
    // Pick highest-confidence AI edge into dstId — always prioritize Panini-constraint-resolved
    // primary edges (GAP-7 Rule B bipartite, GAP-V5-A, AMB-17/38C) over secondary DAG bridges!
    candAiEdges.sort((a, b) => {
      if (!!a.paniniResolved !== !!b.paniniResolved) return a.paniniResolved ? -1 : 1;
      return (b.arc_prob * b.rel_prob) - (a.arc_prob * a.rel_prob);
    });
    const bestAi = candAiEdges[0];

    const existingEdges = graph.edges.filter(e => e.targetId === dstId);
    // Respect manual user overrides
    if (existingEdges.some(e => e.source === 'override')) continue;

    // Confidence gate: NEVER overwrite an existing rule edge with a low-confidence AI guess!
    // Accept when:
    //  (a) Standard gate: rel >= 55% AND (arc >= 70% OR paniniResolved via GAP-7/GAP-V5-A), OR
    //  (b) High-relation joint gate: rel >= 85% AND arc >= 50% (e.g. scrambled multi-verb KARMA), OR
    //  (c) Duplicate-Karta passive disambiguation: verb has >=2 rule KARTA edges, AI strongly affirms
    //      another token as KARTA (>=75%) and assigns this token to KARANA with arc >= 90%, rel >= 42%!
    const dstNodeEarly = nodeById.get(dstId);
    const dstCandEarly = dstNodeEarly?.candidates?.[dstNodeEarly.selectedCandidateIdx] || dstNodeEarly?.candidates?.[0];
    const standardConf = bestAi.rel_prob >= 0.55 && (bestAi.paniniResolved || bestAi.arc_prob >= 0.70);
    const highRelJointConf = bestAi.arc_prob >= 0.45 && bestAi.rel_prob >= 0.85;
    const resolvesDupKarta = (
      bestAi.vakya_rel === 'karana' &&
      dstCandEarly?.vibhakti === 2 &&
      bestAi.arc_prob >= 0.90 && bestAi.rel_prob >= 0.42 &&
      existingEdges.some(e => e.sourceId === bestAi.src_node_id && e.relation === 'karta') &&
      graph.edges.filter(e => e.sourceId === bestAi.src_node_id && e.relation === 'karta').length >= 2 &&
      (aiRes.edges || []).some(ae => ae.src_node_id === bestAi.src_node_id && ae.dst_node_id !== dstId && ae.vakya_rel === 'karta' && ae.rel_prob >= 0.75)
    );
    if (!standardConf && !highRelJointConf && !resolvesDupKarta) {
      guarded++;
      log.push(`Kept rule edge for ${bestAi.dst_deva} (AI low conf: ${bestAi.label} ${Math.round(bestAi.rel_prob * 100)}%)`);
      continue;
    }

    // If rule edge already matches AI (same source + same relation), just annotate AI agreement
    const exactMatch = existingEdges.find(e => e.sourceId === bestAi.src_node_id && e.relation === bestAi.vakya_rel);
    if (exactMatch) {
      exactMatch.aiBacked = true;
      continue;
    }

    const srcN = nodeById.get(bestAi.src_node_id);
    const dstNode = nodeById.get(dstId);

    // Grammatical Sanity Guard 1: Protect rule-verified Upapada-Vibhakti edges (2.3.16/19/29/32: सह/विना/नमः/अलम्)
    // and NEVER accept an Avyaya as a Kāraka governor (e.g. सह --[karta]--> रामेण) or a non-Avyaya as an Upapada governor!
    if (existingEdges.some(e => e.relation === 'upapada') && bestAi.vakya_rel !== 'upapada') {
      guarded++;
      log.push(`Protected Pāṇinian Upapada-Vibhakti edge for ${bestAi.dst_deva}`);
      continue;
    }
    if (srcN?.role === 'avyaya' && KARAKA_RELS.has(bestAi.vakya_rel)) {
      guarded++;
      log.push(`Blocked invalid Avyaya Kāraka edge: ${bestAi.src_deva} -> ${bestAi.dst_deva} (${bestAi.label})`);
      continue;
    }
    if (bestAi.vakya_rel === 'upapada' && srcN?.role !== 'avyaya') {
      guarded++;
      log.push(`Blocked invalid non-Avyaya Upapada edge: ${bestAi.src_deva} -> ${bestAi.dst_deva}`);
      continue;
    }
    if (dstNode?.role === 'kriya' && bestAi.vakya_rel === 'karta') {
      guarded++;
      log.push(`Blocked invalid Kriyā-as-Kartā edge: ${bestAi.src_deva} -> ${bestAi.dst_deva}`);
      continue;
    }

    // Grammatical Sanity Guard 2: Canonical /vakya/ schema represents Viśeṣaṇa-Kṛdantas (तृच्/ण्वुल्/शतृँ/शानच्)
    // as visheshana_kriya --[samanadhikarana ★]--> entity, NOT reversed entity --[visheshana]--> visheshana_kriya!
    // If AI identifies a different host Entity (e.g. श्रीरामम् instead of a mis-attached noun), re-point the canonical
    // samānādhikaraṇa ★ edge to AI's host Entity (guarded by Vidyut recompilation)!
    if (dstNode?.role === 'kriya' && dstNode.kriyaRole === 'visheshana' && bestAi.vakya_rel === 'visheshana') {
      const existingSam = graph.edges.find(e => e.sourceId === dstId && e.targetId === bestAi.src_node_id && e.relation === 'samanadhikarana');
      if (existingSam) {
        existingSam.aiBacked = true;
        log.push(`Confirmed canonical samānādhikaraṇa ★: ${bestAi.dst_deva} -> ${bestAi.src_deva}`);
      } else if (srcN?.role === 'entity' && bestAi.arc_prob >= 0.70 && bestAi.rel_prob >= 0.70) {
        const oldSam = graph.edges.find(e => e.sourceId === dstId && e.relation === 'samanadhikarana');
        if (oldSam && oldSam.source !== 'override') {
          const prevTarget = oldSam.targetId;
          oldSam.targetId = srcN.id;
          const nextScore = scoreGraph(graph);
          if (nextScore.matched >= curScore.matched) {
            curScore = nextScore;
            oldSam.aiBacked = true;
            applied++;
            log.push(`Re-targeted samānādhikaraṇa ★: ${bestAi.dst_deva} -> ${bestAi.src_deva} (${Math.round(bestAi.rel_prob * 100)}%)`);
          } else {
            oldSam.targetId = prevTarget;
            guarded++;
            log.push(`Recompile guard kept rule samānādhikaraṇa host for ${bestAi.dst_deva}`);
          }
        } else {
          guarded++;
          log.push(`Preserved canonical samānādhikaraṇa direction for ${bestAi.dst_deva}`);
        }
      } else {
        guarded++;
        log.push(`Preserved canonical samānādhikaraṇa direction for ${bestAi.dst_deva}`);
      }
      continue;
    }

    // Grammatical Sanity Guard 3: Coordinated parallel Kāraka entities (e.g. हरिं गुरुं च भजस्व):
    // When च/वा is present and two same-vibhakti entities already share parallel Kāraka edges from the same Kriyā,
    // never let AI downgrade one of the coordinated entities into a विशेषणम् of the other!
    if (hasCoordAvyaya && bestAi.vakya_rel === 'visheshana' && srcN?.role === 'entity' && dstNode?.role === 'entity') {
      const dstKaraka = existingEdges.find(e => KARAKA_RELS.has(e.relation));
      const srcKaraka = dstKaraka ? graph.edges.find(e => e.targetId === srcN.id && e.sourceId === dstKaraka.sourceId && e.relation === dstKaraka.relation) : null;
      if (dstKaraka && srcKaraka) {
        guarded++;
        log.push(`Protected coordinated parallel ${dstKaraka.relation} edge for ${bestAi.dst_deva} (च/वा)`);
        continue;
      }
    }

    // Protect coordinated nominal entities (e.g. 'gurum' in 'harim gurum ca bhajasva'):
    // PaniniGraph represents coordination as a chain (harim --COORDINATION_CA_VA--> gurum),
    // which maps to 'avyaya' for particles like 'ca'/'vA'. Never downgrade a nominal entity's
    // real Kāraka edge (e.g. bhajasva --karma--> gurum) to 'avyaya'!
    if (bestAi.label === 'COORDINATION_CA_VA' && dstNode && dstNode.role === 'entity') {
      const existingKaraka = existingEdges.find(e => e.relation !== 'avyaya');
      if (existingKaraka) {
        existingKaraka.aiBacked = true;
        log.push(`Kept Kāraka edge for coordinated entity ${bestAi.dst_deva} (linked via ${bestAi.src_deva})`);
        continue;
      }
      // If no Kāraka edge yet, inherit the head entity's primary incoming Kāraka edge
      const headKaraka = graph.edges.find(e => e.targetId === bestAi.src_node_id && e.relation !== 'avyaya' && e.relation !== 'samanadhikarana');
      if (headKaraka) {
        bestAi.src_node_id = headKaraka.sourceId;
        bestAi.vakya_rel = headKaraka.relation;
      } else {
        guarded++;
        continue;
      }
    }

    // Protect verified 2.3.65 Kridanta-Visheshana attachments when rule graph is already 100% exact
    const hasVerifiedKrtSubgraph = curScore.isExact && existingEdges.some(e => {
      const sNode = nodeById.get(e.sourceId);
      return sNode?.role === 'kriya' && sNode.kriyaRole === 'visheshana';
    });
    if (hasVerifiedKrtSubgraph) {
      guarded++;
      log.push(`Protected verified Kṛdanta subgraph for ${bestAi.dst_deva}`);
      continue;
    }

    // Speculatively apply this single AI edge and test via reverse-path recompilation!
    const prevEdges = graph.edges.slice();
    const isAbhi = !!(
      srcN && srcN.id === graph.primaryKriyaId && (
        (srcN.manifestMode === 'tin_kartari' && bestAi.vakya_rel === 'karta') ||
        (srcN.manifestMode === 'tin_karmani' && bestAi.vakya_rel === 'karma') ||
        (srcN.manifestMode === 'krt_ktavatu' && bestAi.vakya_rel === 'karta') ||
        (srcN.manifestMode === 'krt_kta_kartr' && bestAi.vakya_rel === 'karta') ||
        (srcN.manifestMode === 'krt_kta' && bestAi.vakya_rel === 'karma')
      )
    );
    // Preserve samānādhikaraṇa ★ bridges (from विशेषण-कृदन्तs) and shared-कर्ता links from समानकर्तृक sub-kriyās!
    const filtered = graph.edges.filter(e => {
      if (e.targetId !== dstId || e.source === 'override') return true;
      if (e.relation === 'samanadhikarana') return true;
      if (e.relation === 'karta' && bestAi.src_node_id === graph.primaryKriyaId && bestAi.vakya_rel === 'karta') {
        const es = nodeById.get(e.sourceId);
        if (es?.role === 'kriya' && es.kriyaRole === 'sub' && !es.isItiClause) return true;
      }
      return false;
    });
    filtered.push({
      id: `e_ai_${dstId}`,
      sourceId: bestAi.src_node_id,
      targetId: dstId,
      relation: bestAi.vakya_rel,
      isAbhihita: isAbhi,
      source: 'inferred',
      aiBacked: true,
      reason: `PaniniGraph-70M Verified: ${bestAi.label} (arc=${Math.round(bestAi.arc_prob * 100)}%, rel=${Math.round(bestAi.rel_prob * 100)}%)`,
    });
    graph.edges = filtered;

    const nextScore = scoreGraph(graph);
    if (nextScore.matched >= curScore.matched) {
      curScore = nextScore;
      applied++;
      log.push(`Semantic fix: ${bestAi.src_deva} --[${bestAi.vakya_rel}]--> ${bestAi.dst_deva} (${Math.round(bestAi.rel_prob * 100)}%)`);
    } else {
      // Revert! Reverse-path recompilation caught a grammatical mismatch!
      graph.edges = prevEdges;
      guarded++;
      log.push(`Recompile guard reverted ${bestAi.src_deva} -> ${bestAi.dst_deva} (${bestAi.label})`);
    }
  }

  return { applied, guarded, beforeExact, afterExact: curScore.isExact, log };
}

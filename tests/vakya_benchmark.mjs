#!/usr/bin/env node
/**
 * Tier 2 — Permanent 100-Sentence Stratified Classical Sanskrit Benchmark
 * ========================================================================
 * Honest, unvarnished end-to-end evaluation of /vakya/ (L0/L1/L2) + PaniniGraph v7.4 (L3)
 * across 10 Paninian grammar & literature domains (10 sentences each = 100 total):
 *   - Split 1 (50): Red-Team Dev/Diagnostic set
 *   - Split 2 (50): Blind Holdout set (never hand-tuned!)
 *
 * Usage:
 *   node tests/vakya_benchmark.mjs
 *   V7_REV=v7.4 node tests/vakya_benchmark.mjs --verbose
 */
import fs from 'fs';
import path from 'path';
import { spawn } from 'child_process';
import readline from 'readline';
import { fileURLToPath } from 'url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const REPO = path.resolve(__dirname, '..');
const VERBOSE = process.argv.includes('--verbose');

globalThis.fetch = async (url) => {
  const u = url instanceof URL ? fileURLToPath(url) : String(url).replace(/^file:\/\//, '').replace(/\?.*$/, '');
  const buf = fs.readFileSync(u);
  return {
    ok: true, status: 200,
    headers: new Map([['content-type', u.endsWith('.wasm') ? 'application/wasm' : 'application/json']]),
    arrayBuffer: async () => buf.buffer.slice(buf.byteOffset, buf.byteOffset + buf.byteLength),
    json: async () => JSON.parse(buf.toString('utf8')),
    text: async () => buf.toString('utf8'),
  };
};

const { PaniniEngine, devaToSlp1 } = await import(`${REPO}/panini/engine.js?v=20261230a`);
const { parseVakyaToGraph, splitInputIntoVakyas } = await import(`${REPO}/vakya/parser.js?v=20261230a`);
const { solvePaninianV7, buildVakyaRecordFromGraph, applyV7PredictionToGraph } = await import(`${REPO}/vakya/paninigraph_v7_client.js?v=20261230a`);

await PaniniEngine.loadWasm();
await Promise.all([
  PaniniEngine.loadDhatuKosh(), PaniniEngine.loadTinantaIndex(), PaniniEngine.loadReverseIndex(),
  PaniniEngine.loadShabdaKosh(), PaniniEngine.loadSubantaReverse(), PaniniEngine.loadFullKosha(),
]);

const py = spawn('python3', ['-c', `
import json, os, sys, numpy as np, onnxruntime as ort
from huggingface_hub import hf_hub_download
rev = os.environ.get("V7_REV", "v7.6")
dl = lambda fn: hf_hub_download("CodeIsAbstract/PaniniGraph-70M", fn, revision=rev)
sess = ort.InferenceSession(str(dl(os.environ.get("V7_ONNX_FILE", "paninigraph_v7_yogyata_int8.onnx"))), providers=["CPUExecutionProvider"])
OUT = ["h1_yogyata_logit", "h1_role_logits", "h2_attach_logit", "h2_mod_rel_logits", "h3_coherence_logits"]
def tdl(fn):
    try:
        return dl(fn)
    except Exception:
        return ""
sys.stdout.write(json.dumps({"k": tdl("v7_kosha_fixed_linga.json"), **{k: dl(f) for k,f in [("d","dhatu_vocab.json"),("p","prat_vocab.json"),("o","amarakosha_ontology.json"),("m","v7_dhatu_meta.json")]}}) + "\\n"); sys.stdout.flush()
for l in sys.stdin:
  if not l.strip(): continue
  d = json.loads(l); N,P1,P2,C,M,S = d["N"],d["P1"],d["P2"],d["C"],d["M"],d["S"]
  feed = {
    "node_pada_kind": np.array(d["node_pada_kind"], np.int64).reshape(N),
    "node_dhatu_id": np.array(d["node_dhatu_id"], np.int64).reshape(N),
    "node_upasarga_ids": np.array(d["node_upasarga_ids"], np.int64).reshape(N,3),
    "node_sanadi_id": np.array(d["node_sanadi_id"], np.int64).reshape(N),
    "node_karmakatva_id": np.array(d["node_karmakatva_id"], np.int64).reshape(N),
    "node_abhihita_id": np.array(d["node_abhihita_id"], np.int64).reshape(N),
    "node_krt_class_id": np.array(d["node_krt_class_id"], np.int64).reshape(N),
    "node_prat_id": np.array(d["node_prat_id"], np.int64).reshape(N),
    "node_compound_tail_id": np.array(d["node_compound_tail_id"], np.int64).reshape(N),
    "node_char_ids": np.array(d["node_char_ids"], np.int64).reshape(N,20),
    "node_ont_mh": np.array(d["node_ont_mh"], np.float32).reshape(N,14),
    "node_vritti_flags": np.array(d["node_vritti_flags"], np.float32).reshape(N,4),
    "node_linga_base": np.array(d["node_linga_base"], np.int64).reshape(N),
    "node_linga_used": np.array(d["node_linga_used"], np.int64).reshape(N),
    "node_vibhakti": np.array(d["node_vibhakti"], np.int64).reshape(N),
    "node_vacana": np.array(d["node_vacana"], np.int64).reshape(N),
    "kriya_mask": np.array(d["kriya_mask"], bool).reshape(N),
    "h1_kriya_idx": np.array(d["h1_kriya_idx"], np.int64).reshape(P1),
    "h1_arg_idx": np.array(d["h1_arg_idx"], np.int64).reshape(P1),
    "h1_role_id": np.array(d["h1_role_id"], np.int64).reshape(P1),
    "h2_head_idx": np.array(d["h2_head_idx"], np.int64).reshape(P2),
    "h2_mod_idx": np.array(d["h2_mod_idx"], np.int64).reshape(P2),
    "h2_compat_flags": np.array(d["h2_compat_flags"], np.float32).reshape(P2,8),
    "h3_kriya_idx": np.array(d["h3_kriya_idx"], np.int64).reshape(C,M),
    "h3_arg_idx": np.array(d["h3_arg_idx"], np.int64).reshape(C,M,S),
    "h3_role_id": np.array(d["h3_role_id"], np.int64).reshape(C,M,S),
    "h3_slot_mask": np.array(d["h3_slot_mask"], bool).reshape(C,M,S),
    "h3_clause_mask": np.array(d["h3_clause_mask"], bool).reshape(C,M),
  }
  outs = sess.run(OUT, feed)
  sys.stdout.write(json.dumps({k: np.asarray(v, np.float32).reshape(-1).tolist() for k,v in zip(OUT,outs)}) + "\\n"); sys.stdout.flush()
`], { stdio: ['pipe', 'pipe', 'inherit'] });

const rl = readline.createInterface({ input: py.stdout });
const q = []; rl.on('line', l => q.shift()?.(JSON.parse(l)));
const nxt = () => new Promise(r => q.push(r));
const m = await nxt();
const res = {
  dVocab: JSON.parse(fs.readFileSync(m.d, 'utf8')),
  pVocab: JSON.parse(fs.readFileSync(m.p, 'utf8')),
  ontMap: JSON.parse(fs.readFileSync(m.o, 'utf8')),
  dhatuMeta: JSON.parse(fs.readFileSync(m.m, 'utf8')),
  koshaFixedLinga: m.k ? JSON.parse(fs.readFileSync(m.k, 'utf8')) : null,
};
const runN = async t => {
  const p = {};
  for (const [k, v] of Object.entries(t)) p[k] = ArrayBuffer.isView(v) ? Array.from(v, Number) : v;
  py.stdin.write(JSON.stringify(p) + '\n');
  return await nxt();
};
const norm = s => devaToSlp1(s || '').replace(/M$/, 'm');

const CASES = [
  // =========================================================================
  // SPLIT 1 (DEV / RED-TEAM 50): 10 Categories x 5
  // =========================================================================
  { split: 'dev', cat: 'SK_KARAKA', id: 'SK_01_DVIKARMAKA_DUH', txt: 'गोपालः गां पयः दोग्धि ।',
    checks: [['dogDi','gopAlaH',['karta']], ['dogDi','gAm',['karma']], ['dogDi','payaH',['karma']]] },
  { split: 'dev', cat: 'SK_KARAKA', id: 'SK_02_DVIKARMAKA_YAC', txt: 'वामनः बलिं वसुधां याचते ।',
    checks: [['yAcate','vAmanaH',['karta']], ['yAcate','balim',['karma']], ['yAcate','vasuDAm',['karma']]] },
  { split: 'dev', cat: 'SK_KARAKA', id: 'SK_03_CAUSATIVE_NIC', txt: 'गुरुः छात्रं ग्रन्थं पाठयति ।',
    checks: [['pAWayati','guruH',['karta']], ['pAWayati','CAtram',['karma']], ['pAWayati','granTam',['karma']]] },
  { split: 'dev', cat: 'SK_KARAKA', id: 'SK_04_ANGAVIKARA_2_3_20', txt: 'देवदत्तः अक्ष्णा काणः अस्ति ।',
    checks: [['asti','devadattaH',['karta']], { anyOf: [['asti','kARaH',['visheshana']], ['devadattaH','kARaH',['visheshana']]] }, { anyOf: [['kARaH','akzRA',['hetu','karana','upapada']], ['asti','akzRA',['karana','hetu']]] }] },
  { split: 'dev', cat: 'SK_KARAKA', id: 'SK_05_ATYANTASAMYOGA', txt: 'छात्रः मासं व्याकरणम् अधीते ।',
    checks: [['aDIte','CAtraH',['karta']], ['aDIte','vyAkaraRam',['karma']], ['aDIte','mAsam',['adhikarana','kriyavisheshana']]] },

  { split: 'dev', cat: 'PASSIVE_KRT', id: 'PK_01_KARMANI_INSTR', txt: 'रामेण बाणेन हतः बाली ।',
    checks: [['hataH','bAlI',['karma']], ['hataH','rAmeRa',['karta']], ['hataH','bARena',['karana']]] },
  { split: 'dev', cat: 'PASSIVE_KRT', id: 'PK_02_BHAVE_VACHYA', txt: 'बालकेन हस्यते ।',
    checks: [['hasyate','bAlakena',['karta']]] },
  { split: 'dev', cat: 'PASSIVE_KRT', id: 'PK_03_KRITYA_V3_V1', txt: 'छात्रेण पुस्तकं पठितव्यम् ।',
    checks: [['paWitavyam','CAtreRa',['karta']], ['paWitavyam','pustakam',['karma']]] },
  { split: 'dev', cat: 'PASSIVE_KRT', id: 'PK_04_KTA_ACTIVE_3_4_72', txt: 'रामः वनं गतः ।',
    checks: [['gataH','rAmaH',['karta']], ['gataH','vanam',['karma']]] },
  { split: 'dev', cat: 'PASSIVE_KRT', id: 'PK_05_KTA_PASSIVE_TRANS', txt: 'वाल्मीकिना रामायणं लिखितम् ।',
    checks: [['liKitam','vAlmIkinA',['karta']], ['liKitam','rAmAyaRam',['karma']]] },

  { split: 'dev', cat: 'CASE_SYNCR', id: 'CS_01_V5_APADANA_FEAR', txt: 'बालकः चोरात् बिभेति ।',
    checks: [['biBeti','bAlakaH',['karta']], ['biBeti','corAt',['apadana']]] },
  { split: 'dev', cat: 'CASE_SYNCR', id: 'CS_02_V5_V6_GUROH_APADANA', txt: 'शिष्यः गुरोः विद्यां लभते ।',
    checks: [['laBate','SizyaH',['karta']], ['laBate','vidyAm',['karma']], ['laBate','guroH',['apadana']]] },
  { split: 'dev', cat: 'CASE_SYNCR', id: 'CS_03_V5_V6_GUROH_SHASHTHI', txt: 'शिष्यः गुरोः वचनं शृणोति ।',
    checks: [['SfRoti','SizyaH',['karta']], ['SfRoti','vacanam',['karma']], { anyOf: [['vacanam','guroH',['sambandha']], ['SfRoti','guroH',['apadana']]] }] },
  { split: 'dev', cat: 'CASE_SYNCR', id: 'CS_04_UPAPADA_SAHA', txt: 'सीता रामेण सह वनं गच्छति ।',
    checks: [['gacCati','sItA',['karta']], ['gacCati','vanam',['karma']], ['saha','rAmeRa',['upapada']]] },
  { split: 'dev', cat: 'CASE_SYNCR', id: 'CS_05_UPAPADA_NAMAH', txt: 'श्रीगणेशाय नमः ।',
    checks: [['namaH','SrIgaReSAya',['upapada']]] },

  { split: 'dev', cat: 'MULTI_KRIYA', id: 'MK_01_KTVA_TUMUN_CHAIN', txt: 'बालकः स्नात्वा देवं नन्तुं मन्दिरं गच्छति ।',
    checks: [['gacCati','bAlakaH',['karta']], ['gacCati','mandiram',['karma']], ['nantum','devam',['karma']], ['gacCati','snAtvA',['purvakala']], ['gacCati','nantum',['prayojana']]] },
  { split: 'dev', cat: 'MULTI_KRIYA', id: 'MK_02_SHATRI_WITH_KARMA', txt: 'कविः श्लोकं पठन् सभां प्रविशति ।',
    checks: [['praviSati','kaviH',['karta']], ['praviSati','saBAm',['karma']], ['paWan','Slokam',['karma']], ['paWan','kaviH',['samanadhikarana']]] },
  { split: 'dev', cat: 'MULTI_KRIYA', id: 'MK_03_SATI_SAPTAMI_CLASSIC', txt: 'सूर्ये उदिते कमलानि विकसन्ति ।',
    checks: [['vikasanti','kamalAni',['karta']], ['udite','sUrye',['karta']], ['vikasanti','udite',['bhavalakshana']]] },
  { split: 'dev', cat: 'MULTI_KRIYA', id: 'MK_04_DOUBLE_KTVA', txt: 'रामः धनुः गृहीत्वा बाणं मुक्त्वा रावणं हतवान् ।',
    checks: [['hatavAn','rAmaH',['karta']], ['hatavAn','rAvaRam',['karma']], ['gfhItvA','DanuH',['karma']], ['muktvA','bARam',['karma']], ['hatavAn','muktvA',['purvakala']], { anyOf: [['hatavAn','gfhItvA',['purvakala']], ['muktvA','gfhItvA',['purvakala']]] }] },
  { split: 'dev', cat: 'MULTI_KRIYA', id: 'MK_05_SHANAC_SUB', txt: 'भक्तः हरिं सेवमानः मोक्षं लभते ।',
    checks: [['laBate','BaktaH',['karta']], ['laBate','mokzam',['karma']], ['sevamAnaH','harim',['karma']], ['sevamAnaH','BaktaH',['samanadhikarana']]] },

  { split: 'dev', cat: 'GITA', id: 'GITA_01_1_1_FULL', txt: 'धर्मक्षेत्रे कुरुक्षेत्रे समवेताः युयुत्सवः मामकाः पाण्डवाः च एव किम् अकुर्वत सञ्जय ।',
    checks: [['akurvata','mAmakAH',['karta']], ['akurvata','pARqavAH',['karta']], ['akurvata','kim',['karma']], ['akurvata','saYjaya',['sambodhana']], ['kurukzetre','Darmakzetre',['visheshana']]] },
  { split: 'dev', cat: 'GITA', id: 'GITA_02_2_23', txt: 'नैनं छिन्दन्ति शस्त्राणि नैनं दहति पावकः ।',
    checks: [['Cindanti','SastrARi',['karta']], ['Cindanti','enam',['karma']], ['Cindanti','na',['avyaya']], ['dahati','pAvakaH',['karta']], ['dahati','enam',['karma']], ['dahati','na',['avyaya']]] },
  { split: 'dev', cat: 'GITA', id: 'GITA_03_2_47_HALF', txt: 'कर्मणि एव अधिकारः ते मा फलेषु कदाचन ।',
    checks: [['[asti]','aDikAraH',['karta']], ['[asti]','karmaRi',['adhikarana']], ['aDikAraH','te',['sambandha']]] },
  { split: 'dev', cat: 'GITA', id: 'GITA_04_4_8', txt: 'परित्राणाय साधूनां विनाशाय च दुष्कृताम् धर्मसंस्थापनार्थाय सम्भवामि युगे युगे ।',
    checks: [['samBavAmi','paritrARAya',['prayojana','sampradana']], ['samBavAmi','vinASAya',['prayojana','sampradana']], ['samBavAmi','DarmasaMsTApanArTAya',['prayojana','sampradana']], ['paritrARAya','sADUnAm',['karma','sambandha']], ['vinASAya','duzkftAm',['karma','sambandha']]] },
  { split: 'dev', cat: 'GITA', id: 'GITA_05_18_66_HALF', txt: 'सर्वधर्मान् परित्यज्य माम् एकं शरणं व्रज ।',
    checks: [['parityajya','sarvaDarmAn',['karma']], ['vraja','parityajya',['purvakala']], ['vraja','mAm',['karma']], ['mAm','ekam',['visheshana']], { anyOf: [['vraja','SaraRam',['karma']], ['mAm','SaraRam',['visheshana']]] }] },

  { split: 'dev', cat: 'UPANISHAD', id: 'UP_01_ASATO_MA', txt: 'असतः मा सत् गमय ।',
    checks: [['gamaya','mA',['karma']], ['gamaya','sat',['karma']], ['gamaya','asataH',['apadana']]] },
  { split: 'dev', cat: 'UPANISHAD', id: 'UP_02_VIDYA_AMRITAM', txt: 'विद्यया अमृतमश्नुते ।',
    checks: [['aSnute','amftam',['karma']], ['aSnute','vidyayA',['karana','hetu']]] },
  { split: 'dev', cat: 'UPANISHAD', id: 'UP_03_SANGHE_SHAKTI', txt: 'सङ्घे शक्तिः कलौ युगे ।',
    checks: [['[asti]','SaktiH',['karta']]] },
  { split: 'dev', cat: 'UPANISHAD', id: 'UP_04_SATYAM_VADA', txt: 'सत्यं वद धर्मं चर ।',
    checks: [['vada','satyam',['karma']], ['cara','Darmam',['karma']]] },
  { split: 'dev', cat: 'UPANISHAD', id: 'UP_05_NA_HI_JNANENA', txt: 'न हि ज्ञानेन सदृशं पवित्रम् इह विद्यते ।',
    checks: [['vidyate','pavitram',['karta']], ['vidyate','na',['avyaya']]] },

  { split: 'dev', cat: 'SUBHASHITA', id: 'SUB_01_VIDYA_DADATI', txt: 'विद्या ददाति विनयं विनयात् याति पात्रताम् ।',
    checks: [['dadAti','vidyA',['karta']], ['dadAti','vinayam',['karma']], ['yAti','pAtratAm',['karma']], ['yAti','vinayAt',['apadana','hetu']]] },
  { split: 'dev', cat: 'SUBHASHITA', id: 'SUB_02_ALASASYA_KUTO', txt: 'अलसस्य कुतः विद्या अविद्यस्य कुतः धनम् ।',
    checks: [['vidyA','alasasya',['sambandha']], ['Danam','avidyasya',['sambandha']]] },
  { split: 'dev', cat: 'SUBHASHITA', id: 'SUB_03_NAH_SUPTASYA_SIMHASYA', txt: 'न हि सुप्तस्य सिंहस्य प्रविशन्ति मुखे मृगाः ।',
    checks: [['praviSanti','mfgAH',['karta']], ['praviSanti','muKe',['adhikarana']], ['muKe','siMhasya',['sambandha']], ['siMhasya','suptasya',['visheshana']]] },
  { split: 'dev', cat: 'SUBHASHITA', id: 'SUB_04_SHARIRAM_ADYAM', txt: 'शरीरम् आद्यं खलु धर्मसाधनम् ।',
    checks: [['[asti]','SarIram',['karta']], ['[asti]','DarmasADanam',['visheshana']], ['DarmasADanam','Adyam',['visheshana']]] },
  { split: 'dev', cat: 'SUBHASHITA', id: 'SUB_05_PAROPAKARAYA_VAHANTI', txt: 'परोपकाराय वहन्ति नद्यः ।',
    checks: [['vahanti','nadyaH',['karta']], ['vahanti','paropakArAya',['prayojana','sampradana']]] },

  { split: 'dev', cat: 'COMPLEX_SYN', id: 'CX_01_YAD_TAD_REL', txt: 'यः पठति सः जानाति ।',
    checks: [['paWati','yaH',['karta']], ['jAnAti','saH',['karta']]] },
  { split: 'dev', cat: 'COMPLEX_SYN', id: 'CX_02_YADA_TADA', txt: 'यदा मेघः गर्जति तदा मयूरः नृत्यति ।',
    checks: [['garjati','meGaH',['karta']], ['nftyati','mayUraH',['karta']]] },
  { split: 'dev', cat: 'COMPLEX_SYN', id: 'CX_03_ITI_QUOTE', txt: 'रामः अहं वनं गच्छामि इति अवदत् ।',
    checks: [['avadat','rAmaH',['karta']], ['gacCAmi','aham',['karta']], ['gacCAmi','vanam',['karma']], { anyOf: [['gacCAmi','iti',['avyaya']], ['avadat','iti',['avyaya']]] }] },
  { split: 'dev', cat: 'COMPLEX_SYN', id: 'CX_04_SIMILE_IVA', txt: 'सः सिंहः इव गर्जति ।',
    checks: [['garjati','saH',['karta']]] },
  { split: 'dev', cat: 'COMPLEX_SYN', id: 'CX_05_DUAL_SUBJECTS_CA', txt: 'रामः लक्ष्मणः च वनं गच्छतः ।',
    checks: [['gacCataH','rAmaH',['karta']], ['gacCataH','lakzmaRaH',['karta']], ['gacCataH','vanam',['karma']]] },

  { split: 'dev', cat: 'SANDHI_MORPH', id: 'SM_01_SANDHI_SOHAM', txt: 'सोऽहं वनं गच्छामि ।',
    checks: [['gacCAmi','aham',['karta']], ['gacCAmi','vanam',['karma']]] },
  { split: 'dev', cat: 'SANDHI_MORPH', id: 'SM_02_SANDHI_ITYUKTVA', txt: 'सः इत्युक्त्वा अगच्छत् ।',
    checks: [['agacCat','saH',['karta']], ['agacCat','uktvA',['purvakala']]] },
  { split: 'dev', cat: 'SANDHI_MORPH', id: 'SM_03_CONSONANT_STEMS', txt: 'भूपतिः राज्ञे धनं ददाति ।',
    checks: [['dadAti','BUpatiH',['karta']], ['dadAti','rAjYe',['sampradana']], ['dadAti','Danam',['karma']]] },
  { split: 'dev', cat: 'SANDHI_MORPH', id: 'SM_04_FEM_I_STEMS', txt: 'नदी पर्वतात् सागरं प्रवहति ।',
    checks: [['pravahati','nadI',['karta']], ['pravahati','parvatAt',['apadana']], ['pravahati','sAgaram',['karma']]] },
  { split: 'dev', cat: 'SANDHI_MORPH', id: 'SM_05_LAN_PAST', txt: 'दशरथः पुत्रान् अपश्यत् ।',
    checks: [['apaSyat','daSaraTaH',['karta']], ['apaSyat','putrAn',['karma']]] },

  { split: 'dev', cat: 'SEM_TRAP', id: 'ST_01_SCRAMBLED_MULTI_ADJ', txt: 'नीलम् उत्पलं मधुरं फलं च सुन्दरः बालकः पश्यति ।',
    checks: [['paSyati','bAlakaH',['karta']], ['bAlakaH','sundaraH',['visheshana']], ['utpalam','nIlam',['visheshana']], ['Palam','maDuram',['visheshana']]] },
  { split: 'dev', cat: 'SEM_TRAP', id: 'ST_02_SHASHTHI_2_ADJ_NOUNS', txt: 'कवेः मधुरं काव्यं राजा सभायां शृणोति ।',
    checks: [['SfRoti','rAjA',['karta']], ['SfRoti','kAvyam',['karma']], ['kAvyam','maDuram',['visheshana']], ['kAvyam','kaveH',['sambandha']], ['SfRoti','saBAyAm',['adhikarana']]] },
  { split: 'dev', cat: 'SEM_TRAP', id: 'ST_03_2_3_41_NIRDHARANA_V7', txt: 'कविषु कालिदासः श्रेष्ठः अस्ति ।',
    checks: [['asti','kAlidAsaH',['karta']], { anyOf: [['asti','SrezWaH',['visheshana']], ['kAlidAsaH','SrezWaH',['visheshana']]] }, ['SrezWaH','kavizu',['sambandha','adhikarana']]] },
  { split: 'dev', cat: 'SEM_TRAP', id: 'ST_04_PRODROP_2P', txt: 'किं पुस्तकं पठसि ?',
    checks: [['paWasi','pustakam',['karma']], { anyOf: [['pustakam','kim',['visheshana']], ['paWasi','kim',['avyaya']]] }] },
  { split: 'dev', cat: 'SEM_TRAP', id: 'ST_05_RAMAYANA_1_1_2', txt: 'को नु अस्मिन् साम्प्रतं लोके गुणवान् कश्च वीर्यवान् ।',
    checks: [['loke','asmin',['visheshana']]] },

  // =========================================================================
  // SPLIT 2 (BLIND HOLDOUT 50): 10 Categories x 5 (NEVER HAND-TUNED!)
  // =========================================================================
  { split: 'blind', cat: 'SK_KARAKA', id: 'SK_06_ADHISTHA_1_4_46', txt: 'नृपः सिंहासनम् अधितिष्ठति ।',
    checks: [['aDitizWati','nfpaH',['karta']], ['aDitizWati','siMhAsanam',['karma']]] },
  { split: 'blind', cat: 'SK_KARAKA', id: 'SK_07_UPAVAS_1_4_48', txt: 'हरिः वैकुण्ठम् उपवसति ।',
    checks: [['upavasati','hariH',['karta']], ['upavasati','vEkuRWam',['karma']]] },
  { split: 'blind', cat: 'SK_KARAKA', id: 'SK_08_RUCI_1_4_33', txt: 'बालकाय मोदकः रोचते ।',
    checks: [['rocate','modakaH',['karta']], ['rocate','bAlakAya',['sampradana']]] },
  { split: 'blind', cat: 'SK_KARAKA', id: 'SK_09_KRUDH_1_4_37', txt: 'पिता पुत्राय क्रुध्यति ।',
    checks: [['kruDyati','pitA',['karta']], ['kruDyati','putrAya',['sampradana']]] },
  { split: 'blind', cat: 'SK_KARAKA', id: 'SK_10_CAUSATIVE_PAYAYATI', txt: 'माता शिशुं दुग्धं पाययति ।',
    checks: [['pAyayati','mAtA',['karta']], ['pAyayati','SiSum',['karma']], ['pAyayati','dugDam',['karma']]] },

  { split: 'blind', cat: 'PASSIVE_KRT', id: 'PK_06_KARMANI_PRES', txt: 'शिष्येण गुरुः सेव्यते ।',
    checks: [['sevyate','guruH',['karma']], ['sevyate','SizyeRa',['karta']]] },
  { split: 'blind', cat: 'PASSIVE_KRT', id: 'PK_07_KRITYA_V6_2_3_71', txt: 'मम इदं कार्यं कर्तव्यम् ।',
    checks: [['kartavyam','kAryam',['karma']], { anyOf: [['kartavyam','mama',['karta']], ['kAryam','mama',['sambandha']]] }] },
  { split: 'blind', cat: 'PASSIVE_KRT', id: 'PK_08_KTAVATU_TRANS', txt: 'राजा ब्राह्मणाय धनं दत्तवान् ।',
    checks: [['dattavAn','rAjA',['karta']], ['dattavAn','brAhmaRAya',['sampradana']], ['dattavAn','Danam',['karma']]] },
  { split: 'blind', cat: 'PASSIVE_KRT', id: 'PK_09_BHAVE_SUPYATE', txt: 'शिशुना सुखं सुप्यते ।',
    checks: [['supyate','SiSunA',['karta']], ['supyate','suKam',['kriyavisheshana']]] },
  { split: 'blind', cat: 'PASSIVE_KRT', id: 'PK_10_ANIYAR_PASSIVE', txt: 'सर्वैः सत्यं वदनीयम् ।',
    checks: [['vadanIyam','satyam',['karma']], ['vadanIyam','sarvEH',['karta']]] },

  { split: 'blind', cat: 'CASE_SYNCR', id: 'CS_06_UPAPADA_VINA', txt: 'जलेन विना मत्स्यः न जीवति ।',
    checks: [['jIvati','matsyaH',['karta']], ['vinA','jalena',['upapada']], ['jIvati','na',['avyaya']]] },
  { split: 'blind', cat: 'CASE_SYNCR', id: 'CS_07_UPAPADA_ABHITAH', txt: 'ग्रामम् अभितः वृक्षाः सन्ति ।',
    checks: [['santi','vfkzAH',['karta']], ['aBitaH','grAmam',['upapada']]] },
  { split: 'blind', cat: 'CASE_SYNCR', id: 'CS_08_V5_V6_NADYA_APADANA', txt: 'बालकः नद्याः जलम् आनयति ।',
    checks: [['Anayati','bAlakaH',['karta']], ['Anayati','jalam',['karma']], { anyOf: [['Anayati','nadyAH',['apadana']], ['jalam','nadyAH',['sambandha']]] }] },
  { split: 'blind', cat: 'CASE_SYNCR', id: 'CS_09_V5_V6_RAJNAH_SHASHTHI', txt: 'राज्ञः पुत्रः नगरं रक्षति ।',
    checks: [['rakzati','putraH',['karta']], ['rakzati','nagaram',['karma']], ['putraH','rAjYaH',['sambandha']]] },
  { split: 'blind', cat: 'CASE_SYNCR', id: 'CS_10_TRC_2_3_65', txt: 'कविः काव्यस्य रचयिता अस्ति ।',
    checks: [['asti','kaviH',['karta']], ['racayitA','kAvyasya',['karma','sambandha']], { anyOf: [['racayitA','kaviH',['samanadhikarana']], ['asti','racayitA',['visheshana']], ['kaviH','racayitA',['visheshana']]] }] },

  { split: 'blind', cat: 'MULTI_KRIYA', id: 'MK_06_LYAP_SUB', txt: 'मृगः व्याघ्रं दृष्ट्वा वनं प्रविश्य धावति ।',
    checks: [['DAvati','mfgaH',['karta']], ['dfzwvA','vyAGram',['karma']], ['praviSya','vanam',['karma']], ['DAvati','praviSya',['purvakala']]] },
  { split: 'blind', cat: 'MULTI_KRIYA', id: 'MK_07_TUMUN_PURPOSE', txt: 'छात्रः विद्यां पठितुं विद्यालयं गच्छति ।',
    checks: [['gacCati','CAtraH',['karta']], ['gacCati','vidyAlayam',['karma']], ['paWitum','vidyAm',['karma']], ['gacCati','paWitum',['prayojana']]] },
  { split: 'blind', cat: 'MULTI_KRIYA', id: 'MK_08_SATI_SAPTAMI_SHATRI', txt: 'गुरौ आगच्छति शिष्याः उत्तिष्ठन्ति ।',
    checks: [['uttizWanti','SizyAH',['karta']], ['AgacCati','gurO',['karta']], ['uttizWanti','AgacCati',['bhavalakshana']]] },
  { split: 'blind', cat: 'MULTI_KRIYA', id: 'MK_09_SHARED_KARMA_POS', txt: 'बालकः फलं प्रक्षाल्य खादति ।',
    checks: [['KAdati','bAlakaH',['karta']], ['prakzAlya','Palam',['karma']], ['KAdati','Palam',['karma']], ['KAdati','prakzAlya',['purvakala']]] },
  { split: 'blind', cat: 'MULTI_KRIYA', id: 'MK_10_SHATRI_INTRANS', txt: 'बालिका हसन्ती गृहं गच्छति ।',
    checks: [['gacCati','bAlikA',['karta']], ['gacCati','gfham',['karma']], ['hasantI','bAlikA',['samanadhikarana']]] },

  { split: 'blind', cat: 'GITA', id: 'GITA_06_2_20_SNIP', txt: 'न जायते म्रियते वा कदाचित् ।',
    checks: [{ anyOf: [['jAyate','na',['avyaya']], ['mriyate','na',['avyaya']]] }] },
  { split: 'blind', cat: 'GITA', id: 'GITA_07_3_19_HALF', txt: 'तस्मात् असक्तः सततं कार्यं कर्म समाचर ।',
    checks: [['samAcara','karma',['karma']], ['karma','kAryam',['visheshana']]] },
  { split: 'blind', cat: 'GITA', id: 'GITA_08_4_39_HALF', txt: 'श्रद्धावान् लभते ज्ञानम् ।',
    checks: [['laBate','SradDAvAn',['karta']], ['laBate','jYAnam',['karma']]] },
  { split: 'blind', cat: 'GITA', id: 'GITA_09_6_5_HALF', txt: 'उद्धरेत् आत्मना आत्मानम् ।',
    checks: [['udDaret','AtmAnam',['karma']], ['udDaret','AtmanA',['karana']]] },
  { split: 'blind', cat: 'GITA', id: 'GITA_10_9_22_HALF', txt: 'तेषां नित्याभियुक्तानां योगक्षेमं वहामि अहम् ।',
    checks: [['vahAmi','aham',['karta']], ['vahAmi','yogakzemam',['karma']], ['yogakzemam','tezAm',['sambandha']], ['tezAm','nityABiyuktAnAm',['visheshana']]] },

  { split: 'blind', cat: 'UPANISHAD', id: 'UP_06_MATRDEVO_BHAVA', txt: 'मातृदेवो भव ।',
    checks: [['Bava','mAtfdevaH',['visheshana']]] },
  { split: 'blind', cat: 'UPANISHAD', id: 'UP_07_SATYAMEVA_NA_ANRTAM', txt: 'सत्यम् एव जयते न अनृतम् ।',
    checks: [['jayate','satyam',['karta']], { anyOf: [['satyam','eva',['avyaya']], ['jayate','eva',['avyaya']]] }] },
  { split: 'blind', cat: 'UPANISHAD', id: 'UP_08_ATMANAM_VIDDHI', txt: 'आत्मानं विद्धि ।',
    checks: [['vidDi','AtmAnam',['karma']]] },
  { split: 'blind', cat: 'UPANISHAD', id: 'UP_09_AHAM_BRAHMASMI', txt: 'अहं ब्रह्म अस्मि ।',
    checks: [['asmi','aham',['karta']], ['asmi','brahma',['visheshana']]] },
  { split: 'blind', cat: 'UPANISHAD', id: 'UP_10_TAT_TVAM_ASI', txt: 'तत् त्वम् असि ।',
    checks: [['asi','tvam',['karta']], ['asi','tat',['visheshana']]] },

  { split: 'blind', cat: 'SUBHASHITA', id: 'SUB_06_AHIMSA_PARAMA', txt: 'अहिंसा परमो धर्मः ।',
    checks: [['[asti]','ahiMsA',['karta','visheshana']], ['DarmaH','paramaH',['visheshana']]] },
  { split: 'blind', cat: 'SUBHASHITA', id: 'SUB_07_VIDYA_DHANAM', txt: 'विद्या सर्वधनप्रधानम् अस्ति ।',
    checks: [['asti','vidyA',['karta']]] },
  { split: 'blind', cat: 'SUBHASHITA', id: 'SUB_08_GUNAH_PUJA', txt: 'गुणाः पूजास्थानं गुणेषु न च लिङ्गं न च वयः ।',
    checks: [{ anyOf: [['[santi]','guRAH',['karta']], ['[asti]','guRAH',['karta']]] }] },
  { split: 'blind', cat: 'SUBHASHITA', id: 'SUB_09_MITRAM_APADI', txt: 'मित्रम् आपदि ज्ञायते ।',
    checks: [['jYAyate','mitram',['karma']], ['jYAyate','Apadi',['adhikarana']]] },
  { split: 'blind', cat: 'SUBHASHITA', id: 'SUB_10_VRKSAH_CHAYA', txt: 'वृक्षाः पथिकेभ्यः छायां ददति ।',
    checks: [['dadati','vfkzAH',['karta']], ['dadati','paTikeByaH',['sampradana']], ['dadati','CAyAm',['karma']]] },

  { split: 'blind', cat: 'COMPLEX_SYN', id: 'CX_06_YATRA_TATRA', txt: 'यत्र धूमः तत्र वह्निः अस्ति ।',
    checks: [['asti','vahniH',['karta']]] },
  { split: 'blind', cat: 'COMPLEX_SYN', id: 'CX_07_YADI_TARHI', txt: 'यदि मेघः वर्षति तर्हि सस्यं वर्धते ।',
    checks: [['varzati','meGaH',['karta']], ['varDate','sasyam',['karta']]] },
  { split: 'blind', cat: 'COMPLEX_SYN', id: 'CX_08_COORD_OBJECTS', txt: 'बालकः फलं मोदकं च खादति ।',
    checks: [['KAdati','bAlakaH',['karta']], ['KAdati','Palam',['karma']], ['KAdati','modakam',['karma']]] },
  { split: 'blind', cat: 'COMPLEX_SYN', id: 'CX_09_VA_DISJUNCTION', txt: 'रामः वा कृष्णः वा गच्छति ।',
    checks: [['gacCati','rAmaH',['karta']], ['gacCati','kfzRaH',['karta']]] },
  { split: 'blind', cat: 'COMPLEX_SYN', id: 'CX_10_PRODROP_1P_PL', txt: 'संस्कृतं पठामः ।',
    checks: [['paWAmaH','saMskftam',['karma']]] },

  { split: 'blind', cat: 'SANDHI_MORPH', id: 'SM_06_AVAGRAHA_RAMOPI', txt: 'रामोऽपि वनं गच्छति ।',
    checks: [['gacCati','rAmaH',['karta']], ['gacCati','vanam',['karma']], { anyOf: [['rAmaH','api',['avyaya']], ['gacCati','api',['avyaya']]] }] },
  { split: 'blind', cat: 'SANDHI_MORPH', id: 'SM_07_VISARGA_R_MUNIR', txt: 'मुनिर्गच्छति आश्रमम् ।',
    checks: [['gacCati','muniH',['karta']], ['gacCati','ASramam',['karma']]] },
  { split: 'blind', cat: 'SANDHI_MORPH', id: 'SM_08_HAL_AC_AHAMAPI', txt: 'अहमपि पुस्तकं पठामि ।',
    checks: [['paWAmi','aham',['karta']], ['paWAmi','pustakam',['karma']], { anyOf: [['aham','api',['avyaya']], ['paWAmi','api',['avyaya']]] }] },
  { split: 'blind', cat: 'SANDHI_MORPH', id: 'SM_09_LRT_FUTURE', txt: 'शिष्यः श्वः पाठं पठिष्यति ।',
    checks: [['paWizyati','SizyaH',['karta']], ['paWizyati','pAWam',['karma']], ['paWizyati','SvaH',['adhikarana','avyaya','kriyavisheshana']]] },
  { split: 'blind', cat: 'SANDHI_MORPH', id: 'SM_10_FEM_DEVI_V5_V6', txt: 'भक्तः देव्याः प्रसादं लभते ।',
    checks: [['laBate','BaktaH',['karta']], ['laBate','prasAdam',['karma']], { anyOf: [['laBate','devyAH',['apadana']], ['prasAdam','devyAH',['sambandha']]] }] },

  { split: 'blind', cat: 'SEM_TRAP', id: 'ST_06_NIRDHARANA_V6_3', txt: 'कवीनां कालिदासः श्रेष्ठः अस्ति ।',
    checks: [['asti','kAlidAsaH',['karta']], { anyOf: [['asti','SrezWaH',['visheshana']], ['kAlidAsaH','SrezWaH',['visheshana']]] }, ['SrezWaH','kavInAm',['sambandha']]] },
  { split: 'blind', cat: 'SEM_TRAP', id: 'ST_07_SCRAMBLED_KARMANI', txt: 'शिलाभिः नगरे देवालयः महाराजेन क्रियते ।',
    checks: [['kriyate','devAlayaH',['karma']], ['kriyate','mahArAjena',['karta']], ['kriyate','SilABiH',['karana']], ['kriyate','nagare',['adhikarana']]] },
  { split: 'blind', cat: 'SEM_TRAP', id: 'ST_08_SCRAMBLED_3KRIYA', txt: 'पुस्तकं छात्रः क्रीत्वा पठितुं विद्यालयं गच्छति ।',
    checks: [['gacCati','CAtraH',['karta']], ['gacCati','vidyAlayam',['karma']], ['krItvA','pustakam',['karma']], ['gacCati','krItvA',['purvakala']], ['gacCati','paWitum',['prayojana']]] },
  { split: 'blind', cat: 'SEM_TRAP', id: 'ST_09_KRIYAVISHESHANA_AVY', txt: 'गायकः मधुरं गीतम् उच्चैः गायति ।',
    checks: [['gAyati','gAyakaH',['karta']], ['gAyati','gItam',['karma']], { anyOf: [['gItam','maDuram',['visheshana']], ['gAyati','maDuram',['kriyavisheshana']]] }, ['gAyati','uccEH',['kriyavisheshana','avyaya']]] },
  { split: 'blind', cat: 'SEM_TRAP', id: 'ST_10_TWO_V3_KARTA_KARANA', txt: 'शिल्पिना हस्तेन प्रतिमा रच्यते ।',
    checks: [['racyate','pratimA',['karma']], ['racyate','SilpinA',['karta']], ['racyate','hastena',['karana']]] },
];

const byCat = {};
const bySplit = { dev: { pass: 0, total: 0 }, blind: { pass: 0, total: 0 } };
const byLayer = { L0_TOK: 0, L1_MORPH: 0, L2_L3_SYN_SEM: 0, CRASH: 0 };
let passTotal = 0, orphanCases = 0, crashCases = 0;
const failures = [];

for (const tc of CASES) {
  if (!byCat[tc.cat]) byCat[tc.cat] = { pass: 0, total: 0, devPass: 0, blindPass: 0 };
  byCat[tc.cat].total++;
  bySplit[tc.split].total++;

  const chunks = splitInputIntoVakyas(tc.txt);
  const allEdges = [];
  const allNodes = [];
  let crash = null;
  let hasOrphan = false;

  try {
    for (const ch of chunks) {
      const g = parseVakyaToGraph(ch);
      const rec = buildVakyaRecordFromGraph(g);
      const out = await solvePaninianV7(rec, res, runN, { mode: 'full' });
      applyV7PredictionToGraph(g, out);
      const byId = Object.fromEntries(g.nodes.map(n => [n.id, norm(n.surface)]));
      const connected = new Set();
      for (const e of g.edges) {
        connected.add(e.sourceId); connected.add(e.targetId);
        allEdges.push({ src: byId[e.sourceId], dst: byId[e.targetId], rel: e.relation });
      }
      for (const n of g.nodes) {
        if (g.nodes.length > 1 && !connected.has(n.id)) hasOrphan = true;
        allNodes.push({ s: norm(n.surface), role: n.role, mm: n.manifestMode || '', c0: n.candidates?.[n.selectedCandidateIdx ?? 0] });
      }
    }
  } catch (err) {
    crash = err.message || String(err);
    crashCases++;
  }
  if (hasOrphan) orphanCases++;

  const errs = [];
  const layersHit = new Set();
  if (crash) { errs.push(`CRASH: ${crash}`); layersHit.add('CRASH'); }
  const nodeSurfs = new Set(allNodes.map(n => n.s));

  for (const chk of tc.checks) {
    const alts = Array.isArray(chk) ? [chk] : (chk.anyOf || []);
    const hit = alts.some(([wS, wD, wR]) => allEdges.find(e => e.src === wS && e.dst === wD && wR.includes(e.rel)));
    if (!hit) {
      const [wantSrc, wantDst, wantRels] = alts[0];
      const anySrcExists = alts.some(([wS]) => nodeSurfs.has(wS));
      const anyDstExists = alts.some(([, wD]) => nodeSurfs.has(wD));
      if (!anySrcExists || !anyDstExists) {
        layersHit.add('L0_TOK');
        errs.push(`[L0_TOK] missing: ${!anySrcExists ? wantSrc : ''} ${!anyDstExists ? wantDst : ''} (tokens: ${[...nodeSurfs].join(', ')})`);
      } else {
        const dstEdges = allEdges.filter(e => e.dst === wantDst).map(e => `${e.src}->${e.rel}`);
        const srcNode = allNodes.find(n => n.s === wantSrc);
        const dstNode = allNodes.find(n => n.s === wantDst);
        const isMorph = (srcNode?.role !== 'kriya' && ['karta','karma','karana','sampradana','apadana','adhikarana','purvakala','prayojana','bhavalakshana','sambodhana'].includes(wantRels[0]))
          || (dstNode?.role === 'kriya' && ['karta','karma','visheshana','sambandha'].includes(wantRels[0]) && !dstNode.mm.startsWith('vish_'));
        const layer = isMorph ? 'L1_MORPH' : 'L2_L3_SYN_SEM';
        layersHit.add(layer);
        const wantDesc = alts.map(([wS, wD, wR]) => `${wS}->${wD}:${wR.join('/')}`).join(' OR ');
        errs.push(`[${layer}] want ${wantDesc} got [${dstEdges.join(', ') || 'ORPHAN'}]`);
      }
    }
  }

  if (errs.length === 0) {
    passTotal++;
    byCat[tc.cat].pass++;
    bySplit[tc.split].pass++;
    if (tc.split === 'dev') byCat[tc.cat].devPass++;
    else byCat[tc.cat].blindPass++;
  } else {
    for (const l of layersHit) byLayer[l]++;
    failures.push({ split: tc.split, id: tc.id, cat: tc.cat, errs, edges: allEdges.map(e => `${e.src}-[${e.rel}]->${e.dst}`) });
  }
}

py.kill();

console.log(`\n=====================================================================`);
console.log(`TIER 2 — 100-SENTENCE STRATIFIED BENCHMARK (PaniniGraph ${process.env.V7_REV || 'v7.6'})`);
console.log(`=====================================================================`);
console.log(`  OVERALL        : ${passTotal}/${CASES.length} (${((passTotal/CASES.length)*100).toFixed(1)}%)`);
console.log(`  DEV SPLIT (50) : ${bySplit.dev.pass}/${bySplit.dev.total} (${((bySplit.dev.pass/bySplit.dev.total)*100).toFixed(1)}%)`);
console.log(`  BLIND (50)     : ${bySplit.blind.pass}/${bySplit.blind.total} (${((bySplit.blind.pass/bySplit.blind.total)*100).toFixed(1)}%)`);
console.log(`  INVARIANTS     : crashes=${crashCases}, graphs_with_orphans=${orphanCases}/100`);
console.log(`  FAILURE LAYERS : L0_TOK=${byLayer.L0_TOK}, L1_MORPH=${byLayer.L1_MORPH}, L2_L3_SYN_SEM=${byLayer.L2_L3_SYN_SEM}, CRASH=${byLayer.CRASH}`);
console.log(`\n--- BY DOMAIN (dev + blind) ---`);
for (const [cat, st] of Object.entries(byCat)) {
  console.log(`  ${cat.padEnd(14)}: ${String(st.pass).padStart(2)}/${st.total} (${String(Math.round((st.pass/st.total)*100)).padStart(3)}%)  [dev=${st.devPass}/5, blind=${st.blindPass}/5]`);
}
console.log(`\n--- ALL FAILURES (${failures.length}) ---`);
for (const f of failures) {
  console.log(`[${f.split.toUpperCase()}][${f.cat}] ${f.id}: ${f.errs.join(' ; ')}`);
  if (VERBOSE) console.log(`    PRED: ${f.edges.join(' ; ')}`);
}

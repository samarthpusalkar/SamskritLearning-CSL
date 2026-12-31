#!/usr/bin/env node
/**
 * Permanent /vakya/ + PaniniGraph v7.4 Automated Testing & Invariant Pipeline
 * ============================================================================
 * Run after ANY parser, engine, or AI client change:
 *   node tests/vakya_audit.mjs
 *
 * Verifies:
 *   1. Syntax integrity of parser.js, paninigraph_client.js, paninigraph_v7_client.js, index.html
 *   2. 52-word Morphology Matrix (-in/-vin/-min, -mat/-vat/-vas/-at, -an, -as, -f, V6/3 -Am, pronouns)
 *   3. 25 Real Classical Shlokas, Verbless Copulas, Sandhi Splits (8.2.66/6.1.77/6.1.88/6.1.114),
 *      Shared-Akanksha DAGs (positive & negative Yogyata gating), Pro-Drop Sakarmaka, and Vocatives
 *   4. Universal Structural Invariants (0 orphans, 0 duplicate Karta without ca/vA, 0 cycles, 0% order drop)
 */
import fs from 'fs';
import path from 'path';
import { spawn, execFileSync } from 'child_process';
import readline from 'readline';
import { fileURLToPath } from 'url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const REPO_ROOT = path.resolve(__dirname, '..');

// 1. JS Syntax check (including inline <script type="module"> in vakya/index.html)
for (const rel of ['vakya/parser.js', 'vakya/dsl.js', 'vakya/paninigraph_client.js', 'vakya/paninigraph_v7_client.js']) {
  execFileSync('node', ['--check', path.join(REPO_ROOT, rel)], { stdio: 'inherit' });
}
const vakyaHtmlSrc = fs.readFileSync(path.join(REPO_ROOT, 'vakya/index.html'), 'utf8');
{
  const m = vakyaHtmlSrc.match(/<script type="module">([\s\S]*?)<\/script>/);
  if (!m) throw new Error('Missing inline <script type="module"> in vakya/index.html');
  execFileSync('node', ['--input-type=module', '--check'], { input: m[1], stdio: ['pipe', 'inherit', 'inherit'] });
}

import { PaniniEngine, devaToSlp1, LAKARA_LIST } from '../panini/engine.js?v=20261230a';
import { parseVakyaToGraph, analyzeSubanta, splitInputIntoVakyas, recompileGraphToVakya, SAMPLE_VAKYAS, getManifestMeta, VIB_SHORT } from '../vakya/parser.js?v=20261230a';
import { exportGraphToDsl, exportVakyasToDsl, importDslToGraphs, validateVakyaDsl } from '../vakya/dsl.js?v=20261230a';
import { solvePaninianV7, buildVakyaRecordFromGraph, applyV7PredictionToGraph } from '../vakya/paninigraph_v7_client.js?v=20261230a';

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

await PaniniEngine.loadWasm();
await Promise.all([
  PaniniEngine.loadDhatuKosh(), PaniniEngine.loadTinantaIndex(), PaniniEngine.loadReverseIndex(),
  PaniniEngine.loadShabdaKosh(), PaniniEngine.loadSubantaReverse(), PaniniEngine.loadFullKosha(),
  PaniniEngine.loadGanapatha(), PaniniEngine.loadEnglishGloss(),
]);

// ============================================================================
// SUITE 1: 52-WORD MORPHOLOGY MATRIX (CONSONANT & IRREGULAR STEMS)
// ============================================================================
const MORPH_TESTS = [
  ['तपस्वी', 'm', 0, 0], ['योगी', 'm', 0, 0], ['मन्त्री', 'm', 0, 0], ['पक्षी', 'm', 0, 0],
  ['स्वामी', 'm', 0, 0], ['धनी', 'm', 0, 0], ['हस्ती', 'm', 0, 0], ['यशस्वी', 'm', 0, 0],
  ['तेजस्वी', 'm', 0, 0], ['मनस्वी', 'm', 0, 0], ['ज्ञानी', 'm', 0, 0], ['बली', 'm', 0, 0],
  ['गुणी', 'm', 0, 0], ['प्राणी', 'm', 0, 0], ['विद्यार्थी', 'm', 0, 0], ['अधिकारिणः', 'm', 0, 2],
  ['भगवान्', 'm', 0, 0], ['श्रीमान्', 'm', 0, 0], ['बुद्धिमान्', 'm', 0, 0], ['बलवान्', 'm', 0, 0],
  ['विद्वान्', 'm', 0, 0], ['महान्', 'm', 0, 0], ['हनुमान्', 'm', 0, 0], ['धनवान्', 'm', 0, 0],
  ['आत्मा', 'm', 0, 0], ['राजा', 'm', 0, 0], ['ब्रह्मा', 'm', 0, 0], ['नाम', 'n', 0, 0], ['कर्म', 'n', 0, 0],
  ['मनः', 'n', 0, 0], ['तपः', 'n', 0, 0], ['यशः', 'n', 0, 0], ['तेजः', 'n', 0, 0], ['पयः', 'n', 0, 0],
  ['पिता', 'm', 0, 0], ['माता', 'f', 0, 0], ['भ्राता', 'm', 0, 0], ['कर्ता', 'm', 0, 0], ['नेता', 'm', 0, 0],
  ['वाग्विदाम्', 'm', 5, 2], ['विदुषाम्', 'm', 5, 2], ['मरुताम्', 'm', 5, 2], ['सरिताम्', 'f', 5, 2],
  ['यस्य', 'm', 5, 0], ['तस्य', 'm', 5, 0], ['कः', 'm', 0, 0], ['किम्', 'n', 0, 0],
  ['इदम्', 'n', 0, 0], ['अयम्', 'm', 0, 0], ['इयम्', 'f', 0, 0], ['एषः', 'm', 0, 0], ['ते', 'm', 0, 2],
];

let morphPass = 0;
const morphFails = [];
for (const [w, wantL, wantV, wantC] of MORPH_TESTS) {
  const cands = analyzeSubanta(w);
  const c0 = cands[0];
  const ok = c0 && c0.linga === wantL && c0.vibhakti === wantV && c0.vacana === wantC;
  if (ok) morphPass++;
  else morphFails.push(`${devaToSlp1(w)} want=${wantL}:V${wantV + 1}/${wantC + 1} got=${c0 ? `${devaToSlp1(c0.stem)}:${c0.linga}:V${c0.vibhakti + 1}/${c0.vacana + 1}` : 'NONE'}`);
}
console.log(`=== SUITE 1: MORPHOLOGY MATRIX === ${morphPass}/${MORPH_TESTS.length}`);
for (const f of morphFails) console.log('  FAIL:', f);

// Verify shloka vs prose splitting (ardha-shloka । inside ॥ stays 1 vakya; multi-interrogative verse stays 1 unified Mahavakya; prose । splits!)
const shlokaSplit = splitInputIntoVakyas('तपःस्वाध्यायनिरतं तपस्वी वाग्विदां वरम् ।\nनारदं परिपप्रच्छ वाल्मीकिर्मुनिपुङ्गवम् ॥ १ ॥');
const proseSplit = splitInputIntoVakyas('रामः वनं गच्छति । सीता गृहं गच्छति । बालकः पुस्तकं पठति ।');
const multiInterrogOneVakya = splitInputIntoVakyas('चारित्रेण च को युक्तः सर्वभूतेषु को हितः विद्वान्\u200c कः कः समर्थश्च कश्चैकप्रियदर्शनः');
const vipsaKeepOne = splitInputIntoVakyas('कः कः पण्डितः');
if (shlokaSplit.length !== 1 || proseSplit.length !== 3 || multiInterrogOneVakya.length !== 1 || vipsaKeepOne.length !== 1) {
  console.error(`SPLIT FAIL: shloka=${shlokaSplit.length} (want 1), prose=${proseSplit.length} (want 3), multiInterrog=${multiInterrogOneVakya.length} (want 1), vipsa=${vipsaKeepOne.length} (want 1)`);
  process.exit(1);
}
console.log('=== SUITE 1B: SHLOKA / PROSE / 1-VAKYA MAHAVAKYA SPLIT === PASS (1, 3, 1, 1)');

// ============================================================================
// SUITE 2: CLASSICAL SHLOKAS, VERBLESS, SANDHI, SHARED-DAG & INVARIANTS (v7.4)
// ============================================================================
const bridgeScript = `
import json, os, sys, numpy as np, onnxruntime as ort
from huggingface_hub import hf_hub_download
rev = os.environ.get("V7_REV", "v7.6")
dl = lambda fn: hf_hub_download("CodeIsAbstract/PaniniGraph-70M", fn, revision=rev)
onnx_p = dl(os.environ.get("V7_ONNX_FILE", "paninigraph_v7_yogyata_int8.onnx"))
so = ort.SessionOptions(); so.intra_op_num_threads = 4
sess = ort.InferenceSession(str(onnx_p), sess_options=so, providers=["CPUExecutionProvider"])
OUT = ["h1_yogyata_logit", "h1_role_logits", "h2_attach_logit", "h2_mod_rel_logits", "h3_coherence_logits"]
def tdl(fn):
    try:
        return dl(fn)
    except Exception:
        return ""
sys.stdout.write(json.dumps({"kosha_fl": tdl("v7_kosha_fixed_linga.json"), "d_vocab": dl("dhatu_vocab.json"), "p_vocab": dl("prat_vocab.json"), "ont_map": dl("amarakosha_ontology.json"), "dhatu_meta": dl("v7_dhatu_meta.json")}) + "\\n")
sys.stdout.flush()
for line in sys.stdin:
    if not line.strip(): continue
    d = json.loads(line)
    N, P1, P2, C, M, S = d["N"], d["P1"], d["P2"], d["C"], d["M"], d["S"]
    feed = {
        "node_pada_kind": np.array(d["node_pada_kind"], np.int64).reshape(N),
        "node_dhatu_id": np.array(d["node_dhatu_id"], np.int64).reshape(N),
        "node_upasarga_ids": np.array(d["node_upasarga_ids"], np.int64).reshape(N, 3),
        "node_sanadi_id": np.array(d["node_sanadi_id"], np.int64).reshape(N),
        "node_karmakatva_id": np.array(d["node_karmakatva_id"], np.int64).reshape(N),
        "node_abhihita_id": np.array(d["node_abhihita_id"], np.int64).reshape(N),
        "node_krt_class_id": np.array(d["node_krt_class_id"], np.int64).reshape(N),
        "node_prat_id": np.array(d["node_prat_id"], np.int64).reshape(N),
        "node_compound_tail_id": np.array(d["node_compound_tail_id"], np.int64).reshape(N),
        "node_char_ids": np.array(d["node_char_ids"], np.int64).reshape(N, 20),
        "node_ont_mh": np.array(d["node_ont_mh"], np.float32).reshape(N, 14),
        "node_vritti_flags": np.array(d["node_vritti_flags"], np.float32).reshape(N, 4),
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
        "h2_compat_flags": np.array(d["h2_compat_flags"], np.float32).reshape(P2, 8),
        "h3_kriya_idx": np.array(d["h3_kriya_idx"], np.int64).reshape(C, M),
        "h3_arg_idx": np.array(d["h3_arg_idx"], np.int64).reshape(C, M, S),
        "h3_role_id": np.array(d["h3_role_id"], np.int64).reshape(C, M, S),
        "h3_slot_mask": np.array(d["h3_slot_mask"], bool).reshape(C, M, S),
        "h3_clause_mask": np.array(d["h3_clause_mask"], bool).reshape(C, M),
    }
    outs = sess.run(OUT, feed)
    sys.stdout.write(json.dumps({k: np.asarray(v, np.float32).reshape(-1).tolist() for k, v in zip(OUT, outs)}) + "\\n")
    sys.stdout.flush()
`;
const py = spawn('python3', ['-c', bridgeScript], { stdio: ['pipe', 'pipe', 'inherit'] });
const rl = readline.createInterface({ input: py.stdout });
const pending = [];
rl.on('line', l => pending.shift()?.(JSON.parse(l)));
const nextLine = () => new Promise(r => pending.push(r));
const meta = await nextLine();
const resources = {
  dVocab: JSON.parse(fs.readFileSync(meta.d_vocab, 'utf8')),
  pVocab: JSON.parse(fs.readFileSync(meta.p_vocab, 'utf8')),
  ontMap: JSON.parse(fs.readFileSync(meta.ont_map, 'utf8')),
  dhatuMeta: JSON.parse(fs.readFileSync(meta.dhatu_meta, 'utf8')),
  koshaFixedLinga: meta.kosha_fl ? JSON.parse(fs.readFileSync(meta.kosha_fl, 'utf8')) : null,
};
const runNeural = async (t) => {
  const p = {};
  for (const [k, v] of Object.entries(t)) p[k] = ArrayBuffer.isView(v) ? Array.from(v, x => Number(x)) : v;
  py.stdin.write(JSON.stringify(p) + '\n');
  return await nextLine();
};

const normSlp = s => devaToSlp1(s || '').replace(/M$/, 'm');

const SENT_TESTS = [
  { id: 'VALMIKI_1_1_FULL', txt: 'तपःस्वाध्यायनिरतं तपस्वी वाग्विदां वरम् नारदं परिपप्रच्छ वाल्मीकिः मुनिपुङ्गवम् ।',
    checks: [['paripapracCa','vAlmIkiH',['karta']], ['paripapracCa','nAradam',['karma']], ['vAlmIkiH','tapasvI',['visheshana']], ['varam','vAgvidAm',['sambandha']], ['nAradam','tapaHsvADyAyaniratam',['visheshana']], ['nAradam','varam',['visheshana']], ['nAradam','munipuNgavam',['visheshana']]] },
  { id: 'VALMIKI_1_1_SANDHI', txt: 'तपःस्वाध्यायनिरतं तपस्वी वाग्विदां वरम् नारदं परिपप्रच्छ वाल्मीकिर्मुनिपुङ्गवम् ।',
    checks: [['paripapracCa','vAlmIkiH',['karta']], ['paripapracCa','nAradam',['karma']], ['vAlmIkiH','tapasvI',['visheshana']], ['varam','vAgvidAm',['sambandha']], ['nAradam','tapaHsvADyAyaniratam',['visheshana']], ['nAradam','varam',['visheshana']], ['nAradam','munipuNgavam',['visheshana']]] },
  { id: 'VALMIKI_1_1_EXPLICIT_JANANAM', txt: 'तपःस्वाध्यायनिरतं तपस्वी वाग्विदां जनानां वरम् । नारदं परिपप्रच्छ वाल्मीकिर्मुनिपुङ्गवम् ॥',
    checks: [['paripapracCa','vAlmIkiH',['karta']], ['paripapracCa','nAradam',['karma']], ['vAlmIkiH','tapasvI',['visheshana']], ['varam','janAnAm',['sambandha']], ['janAnAm','vAgvidAm',['visheshana']], ['nAradam','varam',['visheshana']]],
    forbidEdge: [['varam','vAgvidAm','sambandha']] },
  { id: 'BHAJA_GOVINDAM', txt: 'सम्प्राप्ते सन्निहिते काले न हि न हि रक्षति "डुकृञ् करणे" ।',
    checks: [['samprApte','kAle',['karta']], ['sannihite','kAle',['karma','karta']], ['rakzati','"qukfY karaRe"',['karta']]] },
  { id: 'RAMA_RAKSHA', txt: 'आपदाम् अपहर्तारं दातारं सर्वसम्पदाम् लोकाभिरामं श्रीरामं भूयः भूयः नमाम्यहम् ।',
    checks: [['apahartAram','ApadAm',['karma']], ['dAtAram','sarvasampadAm',['karma']], ['namAmi','SrIrAmam',['karma']], ['namAmi','aham',['karta']]] },
  { id: 'GITA_4_7_VOC', txt: 'यदा यदा हि धर्मस्य ग्लानिः भवति भारत ।',
    checks: [['Bavati','glAniH',['karta']], ['glAniH','Darmasya',['sambandha']], ['Bavati','BArata',['sambodhana']]] },
  { id: 'VERBLESS_1', txt: 'रामः राजा ।', checks: [['[asti]','rAmaH',['karta']]] },
  { id: 'VERBLESS_2', txt: 'विद्या धनं श्रेष्ठम् ।', checks: [['[asti]','vidyA',['karta','visheshana']]], forbidKriya: ['vidyA'] },
  { id: 'VERBLESS_3', txt: 'अहं छात्रः ।', checks: [['[asmi]','aham',['karta']], ['[asmi]','CAtraH',['visheshana']]] },
  { id: 'VERBLESS_4', txt: 'सः पण्डितः ।', checks: [['[asti]','saH',['karta']]], forbidKriya: ['paRqitaH'] },
  { id: 'IN_YOGI', txt: 'योगी धर्मम् आचरति ।', checks: [['Acarati','yogI',['karta']], ['Acarati','Darmam',['karma']]] },
  { id: 'IN_MANTRI', txt: 'मन्त्री राज्ञे वार्तां कथयति ।', checks: [['kaTayati','mantrI',['karta']], ['kaTayati','rAjYe',['sampradana']], ['kaTayati','vArtAm',['karma']]], forbidKriya: ['mantrI'] },
  { id: 'IN_PAKSHI', txt: 'पक्षी वृक्षे उपविशति ।', checks: [['upaviSati','pakzI',['karta']], ['upaviSati','vfkze',['adhikarana']]] },
  { id: 'VAT_BHAGAVAN', txt: 'भगवान् कृष्णः अर्जुनाय गीताम् उपदिष्टवान् ।', checks: [['upadizwavAn','arjunAya',['sampradana']], ['upadizwavAn','gItAm',['karma']]] },
  { id: 'VAT_MAHAN', txt: 'महान् कविः कालिदासः काव्यं रचितवान् ।', checks: [['racitavAn','kAvyam',['karma']]], forbidEdge: [['racitavAn','mahAn','karma']] },
  { id: 'VAT_VIDVAN', txt: 'विद्वान् सर्वत्र पूज्यते ।', checks: [['pUjyate','vidvAn',['karma']], ['pUjyate','sarvatra',['adhikarana']]] },
  { id: 'AS_ATMA', txt: 'आत्मा अमरः अस्ति ।', checks: [['asti','AtmA',['karta']]] },
  { id: 'AS_MANAH', txt: 'मनः चञ्चलम् अस्ति ।', checks: [['asti','manaH',['karta']]] },
  { id: 'PRON_KIM_IDAM', txt: 'कः इदं कार्यं करोति ?', checks: [['karoti','kaH',['karta']], ['karoti','kAryam',['karma']], ['kAryam','idam',['visheshana']]] },
  { id: 'SUBH_SATYAM_PRODROP', txt: 'सत्यं ब्रूयात् प्रियं ब्रूयात् ।', checks: [['brUyAt','satyam',['karma']], ['brUyAt','priyam',['karma']]] },
  { id: 'SUBH_PAROPAKARA', txt: 'परोपकाराय फलन्ति वृक्षाः ।', checks: [['Palanti','vfkzAH',['karta']], ['Palanti','paropakArAya',['prayojana','sampradana']]] },
  { id: 'DAG_SHARED_KARMA_POS', txt: 'सः पुस्तकं क्रीत्वा पठति ।', checks: [['krItvA','pustakam',['karma']], ['paWati','pustakam',['karma']], ['krItvA','saH',['karta']]] },
  { id: 'DAG_SHARED_KARMA_NEG', txt: 'बालकः भोजनं कृत्वा गच्छति ।', checks: [['kftvA','Bojanam',['karma']], ['gacCati','bAlakaH',['karta']]], forbidEdge: [['gacCati','Bojanam','karma']] },
  { id: 'DAG_COORD_2VERBS', txt: 'छात्रः पुस्तकं पठति लिखति च ।', checks: [['paWati','CAtraH',['karta']], ['liKati','CAtraH',['karta']], ['paWati','pustakam',['karma']], ['liKati','pustakam',['karma']]] },
  { id: 'SHLOKA_UDYAMENA_4GANA', txt: 'उद्यमेन हि सिध्यन्ति कार्याणि न मनोरथैः ।', checks: [['siDyanti','kAryARi',['karta']], ['siDyanti','udyamena',['karana','hetu']]], forbidKriya: ['kAryARi'] },
  { id: 'SHLOKA_ASHVATTHAMA_DUAL', txt: 'अश्वत्थामा हतः नरो वा कुञ्जरो वा ।', checks: [['hataH','aSvatTAmA',['karma','karta']]] },
  { id: 'SHLOKA_SATYAMEVA_JAYATE', txt: 'सत्यमेव जयते ।', checks: [['jayate','satyam',['karta']], ['jayate','eva',['avyaya']]] },
  { id: 'SHLOKA_GANANA_LYUT', txt: 'अयं निजः परो वेति गणना लघुचेतसाम् ।', checks: [['[asti]','gaRanA',['karta','visheshana']]], forbidKriya: ['gaRanA'] },
  { id: 'VALMIKI_1_1_3_ONE_VAKYA', txt: 'चारित्रेण च को युक्तः सर्वभूतेषु को हितः विद्वान्\u200c कः कः समर्थश्च कश्चैकप्रियदर्शनः',
    checks: [['yuktaH','cAritreRa',['karana']], ['yuktaH','kaH',['karma']], ['[asti]','sarvaBUtezu',['adhikarana']], ['[asti]','hitaH',['visheshana']], ['[asti]','vidvAn',['visheshana']], ['[asti]','samarTaH',['visheshana']], ['[asti]','ekapriyadarSanaH',['visheshana']], ['[asti]','yuktaH',['ext:samuccaya']]],
    forbidKriya: ['hitaH', 'vidvAn'] },
];

let sentPass = 0;
const sentFails = [];
const layoutGraphs = [];
for (const tc of SENT_TESTS) {
  const gDet = parseVakyaToGraph(tc.txt);
  layoutGraphs.push([`${tc.id}:det`, gDet]);
  const g = parseVakyaToGraph(tc.txt);
  const rec = buildVakyaRecordFromGraph(g);
  const res = await solvePaninianV7(rec, resources, runNeural, { mode: 'full' });
  applyV7PredictionToGraph(g, res, rec);
  layoutGraphs.push([`${tc.id}:v7`, g]);
  const byId = Object.fromEntries(g.nodes.map(n => [n.id, normSlp(n.surface)]));
  const errs = [];

  // Structural invariants
  const connected = new Set();
  for (const e of g.edges) { connected.add(e.sourceId); connected.add(e.targetId); }
  for (const n of g.nodes) if (!connected.has(n.id) && g.nodes.length > 1) errs.push(`ORPHAN:${byId[n.id]}`);
  const hasCoord = g.nodes.some(n => ['च', 'वा', 'अथवा'].includes(n.surface));
  for (const n of g.nodes) {
    if (n.role === 'kriya') {
      const ks = g.edges.filter(e => e.sourceId === n.id && e.relation === 'karta');
      if (ks.length > 1 && !hasCoord) errs.push(`DUP_KARTA(${byId[n.id]}:${ks.map(e => byId[e.targetId]).join('+')})`);
    }
  }
  for (const fk of (tc.forbidKriya || [])) {
    if (g.nodes.some(n => normSlp(n.surface) === fk && n.role === 'kriya')) errs.push(`HIJACKED_KRIYA:${fk}`);
  }
  for (const [s, d, r] of (tc.forbidEdge || [])) {
    if (g.edges.some(e => byId[e.sourceId] === s && byId[e.targetId] === d && e.relation === r)) errs.push(`FORBID_EDGE:${s}->${d}:${r}`);
  }
  for (const [s, d, rels] of tc.checks) {
    const ok = g.edges.some(e => byId[e.sourceId] === s && byId[e.targetId] === d && rels.includes(e.relation));
    if (!ok) {
      const got = g.edges.filter(e => byId[e.targetId] === d).map(e => `${byId[e.sourceId]}->${e.relation}`);
      errs.push(`want ${s}->${d}:${rels.join('/')} got [${got.join(', ')}]`);
    }
  }
  if (!errs.length) sentPass++;
  else sentFails.push(`[${tc.id}] ${errs.join(' ; ')}`);
}
py.kill();

console.log(`=== SUITE 2: CLASSICAL SHLOKAS + VERBLESS + SANDHI + DAG + INVARIANTS === ${sentPass}/${SENT_TESTS.length}`);
for (const f of sentFails) console.log('  FAIL:', f);

// =========================================================================
// SUITE 3: DEFAULT LAYOUT ZERO-OVERLAP & VIEWBOX BOUNDS GATE
// =========================================================================
const layoutStart = vakyaHtmlSrc.indexOf('  function estimateNodeBox(');
const layoutEnd = vakyaHtmlSrc.indexOf('  // =========================================================================\n  // 2. META-SEMANTIC');
if (layoutStart < 0 || layoutEnd < 0) throw new Error('Could not extract layout functions from vakya/index.html');
const ROLE_ORDER = {
  karta: 1, karma: 2, karana: 3, sampradana: 4, apadana: 5, adhikarana: 6,
  purvakala: 7, prayojana: 8, bhavalakshana: 9, samanadhikarana: 10, kriyavisheshana: 11, hetu: 12, avyaya: 13, sambodhana: 14, sambandha: 15, visheshana: 16,
};
const { estimateNodeBox, computeCanonicalLayout } = new Function(
  'SVG_W', 'SVG_H', 'ROLE_ORDER', 'getManifestMeta', 'LAKARA_LIST', 'VIB_SHORT',
  vakyaHtmlSrc.slice(layoutStart, layoutEnd) + '\nreturn { estimateNodeBox, computeCanonicalLayout };'
)(1160, 500, ROLE_ORDER, getManifestMeta, LAKARA_LIST, VIB_SHORT);

for (const sv of SAMPLE_VAKYAS) {
  layoutGraphs.push([`SAMPLE:${sv.id}`, parseVakyaToGraph(sv.text)]);
}

let layoutPass = 0;
const layoutFails = [];
for (const [label, g] of layoutGraphs) {
  computeCanonicalLayout(g);
  const vb = g._viewBox;
  const boxes = g.nodes.map(n => ({ n, b: estimateNodeBox(n, g) }));
  let ov = 0, oob = 0;
  for (let i = 0; i < boxes.length; i++) {
    const { n: a, b: ba } = boxes[i];
    if (!Number.isFinite(a.x) || !Number.isFinite(a.y) ||
        a.x - ba.effW / 2 < vb.x || a.x + ba.effW / 2 > vb.x + vb.w ||
        a.y - ba.effH / 2 < vb.y || a.y + ba.effH / 2 > vb.y + vb.h) {
      oob++;
    }
    for (let j = i + 1; j < boxes.length; j++) {
      const { n: b, b: bb } = boxes[j];
      if (Math.abs(b.x - a.x) < (ba.effW + bb.effW) / 2 && Math.abs(b.y - a.y) < (ba.effH + bb.effH) / 2) {
        ov++;
      }
    }
  }
  if (ov === 0 && oob === 0) layoutPass++;
  else layoutFails.push(`[${label}] overlaps=${ov} oob=${oob} vb=${vb?.w}x${vb?.h}`);
}
console.log(`=== SUITE 3: DEFAULT LAYOUT ZERO-OVERLAP + VIEWBOX GATE === ${layoutPass}/${layoutGraphs.length}`);
for (const f of layoutFails) console.log('  FAIL:', f);

// =========================================================================
// SUITE 4: VAKYAGRAPH DSL (vkg/1) ROUND-TRIP, SCHEMA & EXTENSIBILITY GATE
// =========================================================================
let dslPass = 0, dslTotal = 0;
const dslFails = [];

// 4A. Lossless round-trip on all 28 post-v7.4 shloka graphs:
//     Pure Semantic default (zero surface/vibhakti!) + SLP1 + Observed Snapshot + layout pos
const normOrtho = (s) => String(s || '').replace(/म्([पफबभ])/g, 'ं$1').replace(/न्([तथदधन])/g, 'ं$1');
for (const [label, g] of layoutGraphs) {
  if (!label.endsWith(':v7')) continue;
  dslTotal++;
  const origSentence = recompileGraphToVakya(g).sentence;
  const dslSem = exportGraphToDsl(g, { script: 'deva', includeObserved: false, includeLayout: true, includeMeta: true, aiModel: 'PaniniGraph-v7.6' });
  const impSem = importDslToGraphs(dslSem);
  const dslObs = exportGraphToDsl(g, { script: 'deva', includeObserved: true, includeLayout: true, includeMeta: true });
  const impObs = importDslToGraphs(dslObs);
  const dslSlp1 = exportGraphToDsl(g, { script: 'slp1', includeObserved: false, includeLayout: false, includeMeta: true });
  const impSlp1 = importDslToGraphs(dslSlp1);

  const errs = [];
  if (!impSem.ok) errs.push(`semantic import failed: ${impSem.errors.map(e => `L${e.line}:${e.message}`).join('; ')}`);
  if (!impObs.ok) errs.push(`observed import failed: ${impObs.errors.map(e => `L${e.line}:${e.message}`).join('; ')}`);
  if (!impSlp1.ok) errs.push(`slp1 import failed: ${impSlp1.errors.map(e => `L${e.line}:${e.message}`).join('; ')}`);
  // Verify Pure Semantic export truly omits surface & vibhakti on entities!
  if (/^\s+e\d+: entity \{[^}]*\bvibhakti:/.test(dslSem)) errs.push('pure semantic leaked vibhakti');
  if (impSem.ok) {
    const g2 = impSem.graphs[0];
    if (g2.nodes.length !== g.nodes.length) errs.push(`node count ${g2.nodes.length}!=${g.nodes.length}`);
    if (g2.edges.length !== g.edges.length) errs.push(`edge count ${g2.edges.length}!=${g.edges.length}`);
    if (!g2._hasSavedPositions) errs.push('saved pos lost');
    const rtSentence = recompileGraphToVakya(g2).sentence;
    if (normOrtho(rtSentence) !== normOrtho(origSentence)) errs.push(`semantic recompile diff: got "${rtSentence}" want "${origSentence}"`);
  }
  if (impObs.ok) {
    const rtObs = recompileGraphToVakya(impObs.graphs[0]).sentence;
    if (rtObs !== origSentence) errs.push(`observed recompile diff: got "${rtObs}" want "${origSentence}"`);
  }
  if (impSlp1.ok) {
    const g3 = impSlp1.graphs[0];
    if (g3.nodes.length !== g.nodes.length) errs.push(`slp1 node count ${g3.nodes.length}!=${g.nodes.length}`);
    if (g3.edges.length !== g.edges.length) errs.push(`slp1 edge count ${g3.edges.length}!=${g.edges.length}`);
  }
  if (!errs.length) dslPass++;
  else dslFails.push(`[RT:${label}] ${errs.join(' | ')}`);
}

// 4B. Negative schema tests (restricted node nature, property composure, edge endpoints)
const NEGATIVE_DSL_CASES = [
  ['avyaya_forbids_vibhakti', 'vkg: 1\nnodes:\n  a1: avyaya { surface: "न", vibhakti: 2 }\nedges:\n'],
  ['entity_forbids_dhatu', 'vkg: 1\nnodes:\n  e1: entity { stem: "राम", dhatu: "01.0001" }\nedges:\n'],
  ['primary_forbids_sub_manifest', 'vkg: 1\nnodes:\n  k1: kriya.primary { dhatu: "01.1137", manifest: sub_ktva }\nedges:\n'],
  ['ktva_forbids_purusha', 'vkg: 1\nnodes:\n  k1: kriya.primary { dhatu: "01.1137", manifest: tin_kartari }\n  k2: kriya.sub { dhatu: "08.0010", manifest: sub_ktva, purusha: prathama }\nedges:\n  - k1 -[purvakala]-> k2\n'],
  ['vish_forbids_lakara', 'vkg: 1\nnodes:\n  vk1: kriya.visheshana { dhatu: "01.0381", manifest: vish_shatr, lakara: Lat }\nedges:\n'],
  ['dup_primary_forbidden', 'vkg: 1\nnodes:\n  k1: kriya.primary { dhatu: "01.1137", manifest: tin_kartari }\n  k2: kriya.primary { dhatu: "01.0381", manifest: tin_kartari }\nedges:\n'],
  ['samanadhikarana_src_must_be_vish', 'vkg: 1\nnodes:\n  e1: entity { stem: "राम" }\n  e2: entity { stem: "वीर" }\nedges:\n  - e1 -[samanadhikarana]-> e2\n'],
  ['purvakala_tgt_must_be_sub', 'vkg: 1\nnodes:\n  k1: kriya.primary { dhatu: "01.1137", manifest: tin_kartari }\n  e1: entity { stem: "राम" }\nedges:\n  - k1 -[purvakala]-> e1\n'],
  ['karta_src_must_be_kriya', 'vkg: 1\nnodes:\n  e1: entity { stem: "राम" }\n  e2: entity { stem: "वन" }\nedges:\n  - e1 -[karta]-> e2\n'],
  ['avyaya_edge_tgt_must_be_avyaya', 'vkg: 1\nnodes:\n  k1: kriya.primary { dhatu: "01.1137", manifest: tin_kartari }\n  e1: entity { stem: "राम" }\nedges:\n  - k1 -[avyaya]-> e1\n'],
  ['unknown_relation_rejected', 'vkg: 1\nnodes:\n  k1: kriya.primary { dhatu: "01.1137", manifest: tin_kartari }\n  e1: entity { stem: "राम" }\nedges:\n  - k1 -[bogus_rel]-> e1\n'],
  ['self_loop_rejected', 'vkg: 1\nnodes:\n  e1: entity { stem: "राम" }\nedges:\n  - e1 -[sambandha]-> e1\n'],
];
for (const [name, badDsl] of NEGATIVE_DSL_CASES) {
  dslTotal++;
  const v = validateVakyaDsl(badDsl);
  if (!v.ok && v.errors.length > 0) dslPass++;
  else dslFails.push(`[NEG:${name}] expected schema error, but passed!`);
}

// 4C. Multi-vakya `---` stream + custom metadata + ext:samuccaya + SLP1 round-trip
dslTotal++;
{
  const multiDsl = `
# Multi-Vakya SLP1 with custom metadata & ext:samuccaya
vkg: 1
meta:
  text: "rAmaH lakzmaRaH ca vanaM gacCati ."
  script: slp1
  shloka_ref: "custom.1"
  tags: [epic, coord]
nodes:
  k1: kriya.primary { root: "gam", manifest: tin_kartari, lakara: Lat, purusha: prathama, vacana: sg, surface: "gacCati" }
  e1: entity { stem: "rAma", linga: m, vacana: sg, vibhakti: 1, surface: "rAmaH" }
    meta: { gloss: "Rama", proper: true }
  e2: entity { stem: "lakzmaRa", linga: m, vacana: sg, vibhakti: 1, surface: "lakzmaRaH" }
  e3: entity { stem: "vana", linga: n, vacana: sg, vibhakti: 2, surface: "vanam" }
edges:
  - k1 -[karta @abhihita @verified]-> e1 { sutra: "2.3.46" }
  - k1 -[karma]-> e3 { sutra: "2.3.2" }
  - e1 -[ext:samuccaya]-> e2 { meta: { particle: "ca" } }
---
vkg: 1
meta:
  text: "sItA hasati ."
  script: slp1
nodes:
  k1: kriya.primary { root: "has", manifest: tin_kartari, lakara: Lat, purusha: prathama, vacana: sg, surface: "hasati" }
  e1: entity { stem: "sItA", linga: f, vacana: sg, vibhakti: 1, surface: "sItA" }
edges:
  - k1 -[karta @abhihita]-> e1
`;
  const imp = importDslToGraphs(multiDsl);
  const reExport = imp.ok ? exportVakyasToDsl(imp.graphs, { includeMeta: true }) : '';
  const imp2 = imp.ok ? importDslToGraphs(reExport) : { ok: false, graphs: [] };
  const ok = imp.ok && imp2.ok && imp.graphs.length === 2 &&
    imp2.graphs[0]._dslMeta?.shloka_ref === 'custom.1' &&
    imp2.graphs[0].nodes.find(n => n.id === 'e1')?._dslMeta?.gloss === 'Rama' &&
    imp2.graphs[0].edges.some(e => e.relation === 'ext:samuccaya' && e._dslMeta?.particle === 'ca');
  if (ok) dslPass++;
  else dslFails.push(`[MULTI_EXT_META] ok=${imp.ok}/${imp2.ok} errs=${JSON.stringify(imp.errors)}`);
}

// 4D. Virtual Arthapatti intermediate Visheshya bridge ([jana] -> vAgvidAm) DSL + Recompiler round-trip
dslTotal++;
{
  const arthDsl = `
ssl: 1
meta:
  script: slp1
nodes:
  k1: kriya.primary { dhatu: "06.0149", root: pracC, prefix: pari, manifest: tin_kartari, lakara: Lit, purusha: prathama, vacana: sg }
  e1: entity { stem: vAlmIki, linga: m, vacana: sg }
  e2: entity { stem: nArada, linga: m, vacana: sg }
  e3: entity { stem: vara, linga: m, vacana: sg }
  e_jana: entity { stem: jana, linga: m, vacana: pl, virtual: arthapatti }
  e4: entity { stem: vAgvid, linga: m, vacana: pl }
edges:
  - k1 -[karta @abhihita @verified]-> e1
  - k1 -[karma @verified]-> e2
  - e2 -[visheshana @verified]-> e3
  - e3 -[sambandha @verified]-> e_jana { sub: nirdharana, sutra: "2.3.41" }
  - e_jana -[visheshana @verified]-> e4 { sub: bhedaka }
`;
  const imp = importDslToGraphs(arthDsl);
  const gA = imp.ok ? imp.graphs[0] : null;
  const recA = gA ? recompileGraphToVakya(gA) : null;
  const outSsl = gA ? exportGraphToDsl(gA, { script: 'slp1', includeObserved: false, includeMeta: true }) : '';
  const hasVirt = /virtual:\s*arthapatti/.test(outSsl);
  const surfaceWords = recA ? recA.sentence : '';
  const ok = imp.ok && hasVirt && surfaceWords.includes('वाग्विदां') && !surfaceWords.includes('जनानां') && !surfaceWords.includes('जनानाम्');
  if (ok) dslPass++;
  else dslFails.push(`[ARTHAPATTI_BRIDGE] ok=${imp.ok} hasVirt=${hasVirt} sent=${surfaceWords}`);
}

console.log(`=== SUITE 4: VAKYAGRAPH DSL (vkg/1) ROUND-TRIP + SCHEMA + EXT === ${dslPass}/${dslTotal}`);
for (const f of dslFails) console.log('  FAIL:', f);

if (morphFails.length || sentFails.length || layoutFails.length || dslFails.length) process.exit(1);
console.log('ALL AUDIT GATES PASSED 100%!');

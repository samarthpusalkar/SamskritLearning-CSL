/**
 * Multi-Kriyā & Kṛdanta Sanskrit Sentence Parser -> Unified Semantic Graph
 * ========================================================================
 * Parses custom Sanskrit sentences (single-kriyā, multi-kriyā with क्त्वा/ल्यप्/तुमुँन्/शतृँ/शानच्,
 * or Kṛdanta-predicated sentences like रामेण ग्रन्थः पठितः / रामः ग्रन्थं पठितवान्) into the
 * unified Semantic Graph schema consumed by `compiler.js` and the Graph-First UI!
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

const PRONOUN_MAP = {
  'अहम्': [{ stem: 'अस्मद्', linga: 'm', vib: 0, vac: 0 }],
  'आवाम्': [{ stem: 'अस्मद्', linga: 'm', vib: 0, vac: 1 }, { stem: 'अस्मद्', linga: 'm', vib: 1, vac: 1 }],
  'वयम्': [{ stem: 'अस्मद्', linga: 'm', vib: 0, vac: 2 }],
  'माम्': [{ stem: 'अस्मद्', linga: 'm', vib: 1, vac: 0 }],
  'अस्मान्': [{ stem: 'अस्मद्', linga: 'm', vib: 1, vac: 2 }],
  'मया': [{ stem: 'अस्मद्', linga: 'm', vib: 2, vac: 0 }],
  'मह्यम्': [{ stem: 'अस्मद्', linga: 'm', vib: 3, vac: 0 }],
  'मम': [{ stem: 'अस्मद्', linga: 'm', vib: 5, vac: 0 }],
  'मयि': [{ stem: 'अस्मद्', linga: 'm', vib: 6, vac: 0 }],
  'त्वम्': [{ stem: 'युष्मद्', linga: 'm', vib: 0, vac: 0 }],
  'यूयम्': [{ stem: 'युष्मद्', linga: 'm', vib: 0, vac: 2 }],
  'त्वाम्': [{ stem: 'युष्मद्', linga: 'm', vib: 1, vac: 0 }],
  'त्वया': [{ stem: 'युष्मद्', linga: 'm', vib: 2, vac: 0 }],
  'तुभ्यम्': [{ stem: 'युष्मद्', linga: 'm', vib: 3, vac: 0 }],
  'तव': [{ stem: 'युष्मद्', linga: 'm', vib: 5, vac: 0 }],
  'सः': [{ stem: 'तद्', linga: 'm', vib: 0, vac: 0 }],
  'सा': [{ stem: 'तद्', linga: 'f', vib: 0, vac: 0 }],
  'तत्': [{ stem: 'तद्', linga: 'n', vib: 0, vac: 0 }, { stem: 'तद्', linga: 'n', vib: 1, vac: 0 }],
  'ते': [{ stem: 'तद्', linga: 'm', vib: 0, vac: 2 }, { stem: 'युष्मद्', linga: 'm', vib: 3, vac: 0 }, { stem: 'युष्मद्', linga: 'm', vib: 5, vac: 0 }],
  'तम्': [{ stem: 'तद्', linga: 'm', vib: 1, vac: 0 }],
  'तेन': [{ stem: 'तद्', linga: 'm', vib: 2, vac: 0 }],
  'तस्मै': [{ stem: 'तद्', linga: 'm', vib: 3, vac: 0 }],
  'तस्मात्': [{ stem: 'तद्', linga: 'm', vib: 4, vac: 0 }],
  'तस्य': [{ stem: 'तद्', linga: 'm', vib: 5, vac: 0 }],
  'तस्मिन्': [{ stem: 'तद्', linga: 'm', vib: 6, vac: 0 }],
};

const AVYAYA_MAP = {
  'न': 'Negation (not)', 'च': 'Conjunction (and)', 'वा': 'Or', 'एव': 'Only / indeed',
  'अपि': 'Also', 'अत्र': 'Here (अधिकरण)', 'तत्र': 'There (अधिकरण)', 'कुत्र': 'Where?',
  'अद्य': 'Today', 'श्वः': 'Tomorrow', 'ह्यः': 'Yesterday', 'सदा': 'Always', 'अधुना': 'Now',
  'उच्चैः': 'Loudly (क्रियाविशेषण)', 'शनैः': 'Slowly (क्रियाविशेषण)', 'शीघ्रम्': 'Quickly',
  'सह': 'With', 'विना': 'Without', 'नमः': 'Salutation', 'पुनः': 'Again', 'इति': 'Thus',
};

const SUBANTA_CACHE = new Map();
function getCachedSubanta(stem, linga) {
  const k = stem + '|' + linga;
  if (SUBANTA_CACHE.has(k)) return SUBANTA_CACHE.get(k);
  if (!PaniniEngine.vidyut) return null;
  const tbl = PaniniEngine.deriveSubantaTableWithSteps({ basic: stem }, linga, { includeSambodhana: true });
  SUBANTA_CACHE.set(k, tbl);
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

function normAnusvara(w) {
  return w.endsWith('ं') ? (w.slice(0, -1) + 'म्') : w;
}

const STEM_HYPOTHESES = [
  ['AByAm', [['a','m'],['a','n'],['A','f']]],
  ['AnAm',  [['a','m'],['a','n'],['A','f']]],
  ['ARAm',  [['a','m'],['a','n'],['A','f']]],
  ['eByaH', [['a','m'],['a','n']]],
  ['AByaH', [['A','f']]],
  ['AyAm',  [['A','f']]], ['AyAH', [['A','f']]], ['AyE', [['A','f']]], ['ayA', [['A','f']]],
  ['ena',   [['a','m'],['a','n']]], ['eRa', [['a','m'],['a','n']]],
  ['Aya',   [['a','m'],['a','n']]], ['At',  [['a','m'],['a','n']]],
  ['asya',  [['a','m'],['a','n']]], ['ezu', [['a','m'],['a','n']]],
  ['Ani',   [['a','n']]], ['ARi', [['a','n']]],
  ['AH',    [['a','m'],['A','f']]], ['An', [['a','m']]], ['EH', [['a','m'],['a','n']]],
  ['am',    [['a','m'],['a','n']]], ['Am', [['A','f']]],
  ['aH',    [['a','m']]], ['O', [['a','m']]], ['e', [['a','m'],['a','n'],['A','f']]],
  ['A',     [['A','f'],['an','m']]],
  ['inA',   [['i','m']]], ['unA', [['u','m']]], ['uRA', [['u','m']]],
  ['aye',   [['i','m'],['i','f']]], ['ave', [['u','m'],['u','f']]],
  ['eH',    [['i','m'],['i','f']]], ['oH', [['u','m'],['u','f']]],
  ['im',    [['i','m'],['i','f']]], ['um', [['u','m'],['u','f']]],
  ['iH',    [['i','m'],['i','f']]], ['uH', [['u','m'],['u','f'],['f','m']]],
  ['Im',    [['I','f']]], ['yAH', [['I','f'],['i','f']]], ['yAm', [['I','f'],['i','f']]],
];

const SPECIAL_STEMS = {
  'राजा': [['राजन्','m']], 'राजानम्': [['राजन्','m']], 'राज्ञा': [['राजन्','m']],
  'गुरोः': [['गुरु','m']], 'गुरवे': [['गुरु','m']], 'गुरुणा': [['गुरु','m']], 'गुरुम्': [['गुरु','m']], 'गुरुः': [['गुरु','m']],
  'नद्याः': [['नदी','f']], 'नद्याम्': [['नदी','f']], 'नदीम्': [['नदी','f']], 'नदी': [['नदी','f']],
  'पिता': [['पितृ','m']], 'पित्रा': [['पितृ','m']], 'माता': [['मातृ','f']], 'मात्रा': [['मातृ','f']],
};

export function analyzeSubanta(surfaceDeva) {
  const norm = normAnusvara(surfaceDeva);
  const candidates = [];
  const seen = new Set();
  const pushCand = (stem, linga, vib, vac, verified) => {
    const key = `${stem}|${linga}|${vib}|${vac}`;
    if (seen.has(key)) return;
    seen.add(key);
    candidates.push({
      stem, linga, vibhakti: vib, vacana: vac, verified,
      label: `${stem} (${linga === 'm' ? 'पुं.' : linga === 'f' ? 'स्त्री.' : 'नपुं.'} ${VIB_SHORT[vib]} ${VAC_SHORT[vac]})`,
    });
  };

  if (PRONOUN_MAP[norm]) {
    for (const p of PRONOUN_MAP[norm]) pushCand(p.stem, p.linga, p.vib, p.vac, true);
    return candidates;
  }

  const hyps = [];
  const hSeen = new Set();
  const addHyp = (st, lg, boost = 0) => {
    if (!st) return;
    const k = st + '|' + lg;
    if (hSeen.has(k)) return;
    hSeen.add(k);
    let score = boost;
    if (PaniniEngine.shabdas) {
      const sh = PaniniEngine.shabdas.find(x => x.w === st && (x.l === lg || x.l === 't'));
      if (sh) score += (sh.src === 'sp' ? 120 : 80);
    }
    hyps.push({ stem: st, linga: lg, score });
  };

  if (SPECIAL_STEMS[norm]) {
    for (const [st, lg] of SPECIAL_STEMS[norm]) addHyp(st, lg, 200);
  }
  const slp = devaToSlp1(norm);
  for (const [suf, targets] of STEM_HYPOTHESES) {
    if (slp.length > suf.length && slp.endsWith(suf)) {
      const base = slp.slice(0, -suf.length);
      for (const [rep, lg] of targets) addHyp(slp1ToDeva(base + rep), lg, 20);
    }
  }
  const hasKoshBare = !!(PaniniEngine.shabdas && PaniniEngine.shabdas.some(x => x.w === norm));
  const looksInflected = /(ः|म्|ेन|ेण|ाय|ात्|स्य|ाभ्याम्|ानाम्|ाणाम्|ेषु|ानि|ाणि|ैः|ान्)$/.test(norm);
  if (hasKoshBare || !looksInflected) {
    addHyp(norm, 'm', hasKoshBare ? 90 : 5);
    addHyp(norm, 'f', hasKoshBare ? 90 : 5);
    addHyp(norm, 'n', hasKoshBare ? 90 : 5);
  }
  hyps.sort((a, b) => b.score - a.score);

  if (PaniniEngine.vidyut) {
    let checked = 0, bestScore = -1;
    for (const h of hyps) {
      if (checked >= 6) break;
      if (bestScore >= 100 && h.score < bestScore - 30) break;
      const tbl = getCachedSubanta(h.stem, h.linga);
      if (!tbl) continue;
      checked++;
      let matched = false;
      for (let vi = 0; vi < tbl.length; vi++) {
        for (let ci = 0; ci < 3; ci++) {
          if ((tbl[vi][ci] || []).some(f => f.deva === norm || f.deva === surfaceDeva)) {
            pushCand(h.stem, h.linga, vi, ci, true);
            matched = true;
          }
        }
      }
      if (matched && h.score > bestScore) bestScore = h.score;
    }
  }

  const dedup = [];
  const svv = new Set();
  for (const c of candidates) {
    const k = `${c.stem}|${c.vibhakti}|${c.vacana}`;
    if (!svv.has(k)) { svv.add(k); dedup.push(c); }
  }
  dedup.sort((a, b) => (a.vibhakti === 7 ? 1 : 0) - (b.vibhakti === 7 ? 1 : 0));

  if (!dedup.length) {
    if (norm.endsWith('ः')) dedup.push({ stem: norm.slice(0, -1), linga: 'm', vibhakti: 0, vacana: 0, verified: false, label: `${norm.slice(0,-1)} (पुं. प्रथमा एक.)` });
    else if (norm.endsWith('म्')) dedup.push({ stem: norm.slice(0, -2), linga: 'n', vibhakti: 1, vacana: 0, verified: false, label: `${norm.slice(0,-2)} (नपुं. द्वितीया एक.)` });
    else dedup.push({ stem: norm, linga: 'm', vibhakti: 0, vacana: 0, verified: false, label: `${norm} (पुं. प्रथमा एक.)` });
  }
  return dedup;
}

// Krdanta realizations that act as Kriyā / Sub-Kriyā nodes when detected in a sentence
const VERBAL_KRT_IDS = new Set(['ktva', 'lyap', 'tumun', 'shatr', 'shanach', 'kta', 'ktavatu', 'tavyat', 'aniyar', 'lyut']);
const NOUN_GUARD = new Set(['राम', 'ग्रन्थ', 'पुस्तक', 'भोजन', 'फल', 'ग्राम', 'गृह', 'विद्यालय', 'गुरु', 'बालक', 'पुत्र', 'राजा', 'धन', 'हस्त', 'कोश', 'ब्राह्मण', 'दशरथ', 'वन', 'वृक्ष', 'नदी']);

function detectKrdantaKriya(tok) {
  const norm = normAnusvara(tok);
  if (AVYAYA_MAP[norm] || PRONOUN_MAP[norm]) return null;
  if (!PaniniEngine.reverse) return null;

  // Guard common nouns from being misclassified as krdantas (e.g. भोजनम् is usually noun कर्म, not main action!)
  const bare = norm.replace(/(ः|म्|ेन|ेण|ाय|ात्|स्य|े|ानि|ाणि)$/, '');
  if (NOUN_GUARD.has(bare) || NOUN_GUARD.has(norm)) return null;

  const traces = PaniniEngine.reverseTraceKrdanta(norm, { limit: 6 });
  for (const h of traces) {
    if (!VERBAL_KRT_IDS.has(h.pratyayaId)) continue;
    // Require exact, subanta, or upasarga-lyap match (never fuzzy prefix/compound!)
    if (!['exact', 'subanta', 'upasarga-lyap', 'upasarga'].includes(h.matchType)) continue;
    return h;
  }
  return null;
}

/**
 * Parse a custom Sanskrit sentence (1-kriyā, multi-kriyā with क्त्वा/ल्यप्/तुमुँन्/शतृँ,
 * or Kṛdanta predicate like रामेण ग्रन्थः पठितः) into our unified Semantic Graph!
 */
export function parseVakyaToSemanticGraph(rawText) {
  const tokens = (rawText || '')
    .replace(/[।॥,;.!?"'()\[\]]+/g, ' ')
    .trim()
    .split(/\s+/)
    .map(normalizeWordDeva)
    .filter(Boolean);

  if (!tokens.length) {
    return { title: 'Empty', primaryKriyaId: null, meta: { krtyaGenitive: false }, nodes: [], edges: [] };
  }

  // Classify each token: Tiṅanta | Kṛdanta-Kriyā | Avyaya | Entity
  const classified = tokens.map((tok, idx) => {
    const norm = normAnusvara(tok);
    if (AVYAYA_MAP[norm]) return { idx, tok, norm, kind: 'avyaya', gloss: AVYAYA_MAP[norm] };
    if (PRONOUN_MAP[norm]) return { idx, tok, norm, kind: 'entity', cands: analyzeSubanta(tok) };

    const tinHits = PaniniEngine.lookupTinanta(norm);
    if (tinHits.length > 0) {
      return { idx, tok, norm, kind: 'tinanta', tinHits };
    }

    const krdHit = detectKrdantaKriya(tok);
    if (krdHit) {
      return { idx, tok, norm, kind: 'krdanta', krdHit };
    }

    return { idx, tok, norm, kind: 'entity', cands: analyzeSubanta(tok) };
  });

  // Pick Primary Kriyā: rightmost finite Tiṅanta, else rightmost Kṛdanta-Kriyā!
  let primaryTokIdx = -1;
  for (let i = classified.length - 1; i >= 0; i--) {
    if (classified[i].kind === 'tinanta') { primaryTokIdx = i; break; }
  }
  if (primaryTokIdx === -1) {
    for (let i = classified.length - 1; i >= 0; i--) {
      if (classified[i].kind === 'krdanta') { primaryTokIdx = i; break; }
    }
  }

  const nodes = [];
  const tokToNode = new Map();

  for (const item of classified) {
    const id = (item.kind === 'tinanta' || item.kind === 'krdanta') ? ('k' + item.idx) : ('e' + item.idx);
    if (item.kind === 'tinanta') {
      const h = item.tinHits[0];
      const abhi = h.prayoga === 'Karmani' ? 'karma' : (h.prayoga === 'Bhave' ? 'bhava' : 'karta');
      const node = {
        id,
        type: 'kriya',
        surface: item.tok,
        dhatuCode: h.dhatu.c,
        dhatu: h.dhatu,
        realization: 'tinanta',
        lakara: h.lakara,
        abhihita: abhi,
        prefix: '',
        padaFilter: '',
        kriyaCandidates: item.tinHits,
        selectedKriyaIdx: 0,
      };
      nodes.push(node);
      tokToNode.set(item.idx, node);
    } else if (item.kind === 'krdanta') {
      const h = item.krdHit;
      const rz = h.pratyayaId;
      const abhi = (rz === 'ktavatu' || rz === 'shatr' || rz === 'trch' || rz === 'nvul')
        ? 'karta'
        : ((rz === 'kta' || rz === 'tavyat' || rz === 'aniyar' || rz === 'shanach') ? 'karma' : 'bhava');
      const node = {
        id,
        type: 'kriya',
        surface: item.tok,
        dhatuCode: h.dhatu.c,
        dhatu: h.dhatu,
        realization: rz,
        lakara: 'Lat',
        abhihita: abhi,
        prefix: h.prefix || (rz === 'lyap' ? 'pra' : ''),
        padaFilter: '',
        kriyaCandidates: [],
      };
      nodes.push(node);
      tokToNode.set(item.idx, node);
    } else if (item.kind === 'avyaya') {
      const node = { id, type: 'avyaya', stem: item.tok, surface: item.tok, gloss: item.gloss };
      nodes.push(node);
      tokToNode.set(item.idx, node);
    } else {
      const c0 = item.cands[0];
      const node = {
        id,
        type: 'entity',
        surface: item.tok,
        stem: c0.stem,
        linga: c0.linga,
        vacana: c0.vacana,
        candidates: item.cands,
        selectedCandidateIdx: 0,
        vibhaktiOverride: null,
      };
      nodes.push(node);
      tokToNode.set(item.idx, node);
    }
  }

  const primaryNode = primaryTokIdx !== -1 ? tokToNode.get(primaryTokIdx) : nodes.find(n => n.type === 'kriya');
  const primaryKriyaId = primaryNode ? primaryNode.id : null;

  // Smart disambiguation for entity candidates (1/1 vs 2/1, -े 7/1, दा -> 4/2)
  const verbVac = primaryNode?.kriyaCandidates?.[0]?.vacana ?? 0;
  const prayoga = primaryNode?.abhihita === 'karma' ? 'Karmani' : (primaryNode?.abhihita === 'bhava' ? 'Bhave' : 'Kartari');
  const hasClearNom = nodes.some(n =>
    n.type === 'entity' &&
    n.candidates?.some(c => c.vibhakti === 0 && c.vacana === verbVac) &&
    !n.candidates?.some(c => c.vibhakti === 1 || c.vibhakti === 6)
  );

  for (const n of nodes) {
    if (n.type !== 'entity' || !n.candidates || n.candidates.length < 2) continue;
    const idxNom = n.candidates.findIndex(c => c.vibhakti === 0 && c.vacana === verbVac);
    const idxAcc = n.candidates.findIndex(c => c.vibhakti === 1);
    const idxDat = n.candidates.findIndex(c => c.vibhakti === 3);
    const idxLoc = n.candidates.findIndex(c => c.vibhakti === 6);
    if (normAnusvara(n.surface).endsWith('े') && idxLoc !== -1 && (hasClearNom || verbVac !== 1)) {
      n.selectedCandidateIdx = idxLoc;
    } else if (prayoga === 'Kartari' && hasClearNom && idxAcc !== -1 && n.candidates.some(c => c.vibhakti === 0)) {
      n.selectedCandidateIdx = idxAcc;
    } else if (prayoga === 'Kartari' && idxNom === -1 && idxAcc !== -1 && n.candidates[0].vibhakti === 0) {
      n.selectedCandidateIdx = idxAcc;
    } else if (prayoga === 'Karmani' && idxNom !== -1) {
      n.selectedCandidateIdx = idxNom;
    } else if (primaryNode?.dhatu?.r === 'दा' && idxDat !== -1) {
      n.selectedCandidateIdx = idxDat;
    }
    const sel = n.candidates[n.selectedCandidateIdx];
    n.stem = sel.stem; n.linga = sel.linga; n.vacana = sel.vacana;
  }

  // Build semantic edges (handling multi-kriyā clause scoping!)
  const edges = [];
  let edgeSeq = 1;
  const addEdge = (sourceId, targetId, relation, source = 'inferred') => {
    if (!sourceId || !targetId || sourceId === targetId) return;
    if (edges.some(e => e.sourceId === sourceId && e.targetId === targetId && e.relation === relation)) return;
    edges.push({ id: 'ed' + (edgeSeq++), sourceId, targetId, relation, source });
  };

  // Identify main Kartā entity (for sharing with sub-kriyās like क्त्वा/ल्यप्/शतृँ/तुमुँन्)
  const mainKartaNode = nodes.find(n => {
    if (n.type !== 'entity') return false;
    const c = n.candidates?.[n.selectedCandidateIdx];
    if (!c) return false;
    return prayoga === 'Kartari' ? c.vibhakti === 0 : c.vibhakti === 2;
  });

  // Connect sub-kriyās to primary kriyā + shared Kartā
  const subKriyas = nodes.filter(n => n.type === 'kriya' && n.id !== primaryKriyaId);
  for (const sk of subKriyas) {
    const interRel = (sk.realization === 'ktva' || sk.realization === 'lyap')
      ? 'purvakala'
      : (sk.realization === 'tumun' ? 'prayojana' : 'samakala');
    if (primaryKriyaId) addEdge(primaryKriyaId, sk.id, interRel, 'inferred');
    if (mainKartaNode) addEdge(sk.id, mainKartaNode.id, 'karta', 'inferred');
  }

  // Connect entities & avyayas to their governing kriyā (or host noun for षष्ठी)
  // Clause heuristic: a द्वितीया/करण/अधिकरण appearing immediately before a sub-kriyā attaches to that sub-kriyā!
  const subKriyaTokIdxs = classified.filter(c => (c.kind === 'krdanta' || c.kind === 'tinanta') && tokToNode.get(c.idx)?.id !== primaryKriyaId).map(c => c.idx);

  for (const item of classified) {
    const node = tokToNode.get(item.idx);
    if (!node || node.type === 'kriya') continue;
    if (node.type === 'avyaya') {
      addEdge(primaryKriyaId, node.id, 'avyaya', 'inferred');
      continue;
    }

    const c = node.candidates[node.selectedCandidateIdx];
    const vib = c.vibhakti;

    // Check if this entity sits right before a sub-kriyā (and is NOT the main Kartā)
    let govKriyaId = primaryKriyaId;
    if (node.id !== mainKartaNode?.id && vib !== 0 && vib !== 5) {
      const nextSubIdx = subKriyaTokIdxs.find(si => si > item.idx && si - item.idx <= 2);
      if (nextSubIdx !== undefined) {
        govKriyaId = tokToNode.get(nextSubIdx).id;
      }
    }

    if (vib === 5) {
      // षष्ठी: if governing kriyā is ल्युट्/घञ् (2.3.65-66), treat as कर्म/कर्ता of that kriyā!
      if (primaryNode && (primaryNode.realization === 'lyut' || primaryNode.realization === 'ghan')) {
        addEdge(primaryKriyaId, node.id, 'karma', 'inferred');
      } else {
        // Otherwise non-kāraka सम्बन्धः attached to next entity
        const nextEnt = classified.slice(item.idx + 1).map(x => tokToNode.get(x.idx)).find(n => n && n.type === 'entity');
        addEdge(nextEnt ? nextEnt.id : primaryKriyaId, node.id, 'sambandha', 'inferred');
      }
    } else if (vib === 0) {
      const rel = prayoga === 'Karmani' ? 'karma' : 'karta';
      addEdge(primaryKriyaId, node.id, rel, 'inferred');
    } else if (vib === 1) {
      addEdge(govKriyaId, node.id, 'karma', 'inferred');
    } else if (vib === 2) {
      const rel = (prayoga === 'Karmani' || prayoga === 'Bhave') ? 'karta' : 'karana';
      addEdge(govKriyaId, node.id, rel, 'inferred');
    } else if (vib === 3) {
      addEdge(govKriyaId, node.id, 'sampradana', 'inferred');
    } else if (vib === 4) {
      addEdge(govKriyaId, node.id, 'apadana', 'inferred');
    } else if (vib === 6) {
      addEdge(govKriyaId, node.id, 'adhikarana', 'inferred');
    } else {
      addEdge(primaryKriyaId, node.id, 'sambodhana', 'inferred');
    }
  }

  return {
    title: 'Parsed Vākya',
    primaryKriyaId,
    meta: { krtyaGenitive: false },
    nodes,
    edges,
  };
}

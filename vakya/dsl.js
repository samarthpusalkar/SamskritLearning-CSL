/**
 * VakyaGraph DSL (vkg/1) — Schema-Validated YAML + Semi-Proto Graph Language
 * ==========================================================================
 * Compact, human-readable, zero-dependency DSL for exporting, editing, validating,
 * and importing Paninian Vakya Semantic Graphs (single or multi-vakya `---` streams).
 *
 * Example:
 *   vkg: 1
 *   meta:
 *     text: "बालकः भोजनं कृत्वा पाठं पठति ।"
 *     script: deva
 *     krtya_karta_vib: 3
 *   nodes:
 *     k1: kriya.primary { dhatu: "01.0381", root: "पठँ", manifest: tin_kartari, lakara: Lat, purusha: prathama, vacana: sg, surface: "पठति" }
 *     k2: kriya.sub { dhatu: "08.0010", root: "डुकृञ्", manifest: sub_ktva, surface: "कृत्वा" }
 *     e1: entity { stem: "बालक", linga: m, vacana: sg, vibhakti: 1, surface: "बालकः" }
 *     e2: entity { stem: "भोजन", linga: n, vacana: sg, vibhakti: 2, surface: "भोजनम्" }
 *     e3: entity { stem: "पाठ", linga: m, vacana: sg, vibhakti: 2, surface: "पाठम्" }
 *   edges:
 *     - k1 -[karta @abhihita]-> e1 { src: inferred, sutra: "2.3.46" }
 *     - k1 -[karma]-> e3 { src: inferred, sutra: "2.3.2" }
 *     - k1 -[purvakala]-> k2 { src: inferred, sutra: "3.4.21" }
 *     - k2 -[karta @shared]-> e1 { src: inferred }
 *     - k2 -[karma]-> e2 { src: inferred, sutra: "2.3.2" }
 */

import {
  PaniniEngine,
  LAKARA_LIST,
  slp1ToDeva,
  devaToSlp1,
  isDevanagari,
} from '../panini/engine.js?v=20261230a';
import {
  RELATIONS,
  MANIFEST_MODES,
  analyzeSubanta,
  getManifestMeta,
  getRelationMeta,
} from './parser.js?v=20261231b';

export const DSL_VERSION = 1;

// ============================================================================
// 1. STRICT NODE & EDGE TYPE SCHEMAS (Nature & Property Composition Rules)
// ============================================================================
const VALID_LAKARAS = new Set(LAKARA_LIST.map(l => l.key));
const VALID_LINGAS = new Set(['m', 'f', 'n', 't']);
// Canonical Shastric epistemic modes for virtual/unexpressed nodes (+ backwards-compatible English aliases)
const VIRTUAL_ALIAS_TO_CANON = {
  nitya_adhyahara: 'nitya_adhyahara',
  adhyahara: 'nitya_adhyahara',
  grammatical: 'nitya_adhyahara',
  arthapatti: 'arthapatti',
  inferred: 'arthapatti',
  anushanga: 'anushanga',
  discourse: 'anushanga',
  avivakshita: 'avivakshita',
  vivaksha: 'avivakshita',
  sandigdha: 'sandigdha',
  ambiguous: 'sandigdha',
};
const VALID_VIRTUAL_MODES = new Set(['nitya_adhyahara', 'arthapatti', 'anushanga', 'avivakshita', 'sandigdha']);

// First-class Paninian edge sub-types restricted by parent relation
export const EDGE_SUB_SCHEMAS = {
  karta:      new Set(['svatantra', 'prayojaka']),
  karma:      new Set(['ipsitatama', 'pradhana', 'gauna', 'prayojya', 'vidheya', 'akathita']),
  karana:     new Set(['sadhakatama', 'angavikara', 'itthambhuta_lakshana']),
  adhikarana: new Set(['aupashleshika', 'vaishayika', 'abhivyapaka', 'kala_adhva', 'nirdharana', 'nimitta']),
  sambandha:  new Set(['nirdharana', 'sva_svami', 'janya_janaka', 'avayava_avayavi', 'anadara', 'shesha', 'karyakarana']),
  visheshana: new Set(['bhedaka', 'vidheya', 'samana_adhikarana']),
  upapada:    new Set(['sahayukta', 'vibhakti']),
};
const VACANA_TO_IDX = { sg: 0, eka: 0, '1': 0, du: 1, dvi: 1, '2': 1, pl: 2, bahu: 2, '3': 2 };
const IDX_TO_VACANA = ['sg', 'du', 'pl'];
const PURUSHA_TO_IDX = { prathama: 0, '3p': 0, madhyama: 1, '2p': 1, uttama: 2, '1p': 2 };
const IDX_TO_PURUSHA = ['prathama', 'madhyama', 'uttama'];

const PRIMARY_MODES = new Set(MANIFEST_MODES.filter(m => m.kind === 'tinanta' || m.kind === 'krdanta_kriya').map(m => m.key));
const SUB_MODES = new Set(MANIFEST_MODES.filter(m => m.kind === 'sub_kriya' || m.kind === 'sati_saptami' || m.kind === 'tinanta' || m.kind === 'krdanta_kriya').map(m => m.key));
const VISH_MODES = new Set([
  ...MANIFEST_MODES.filter(m => m.kind === 'visheshana_krdanta').map(m => m.key),
  'krt_kta', 'krt_kta_kartr', 'krt_ktavatu', 'krt_tavyat', 'krt_aniyar',
]);
const NON_TINANTA_SUB_MODES = new Set(MANIFEST_MODES.filter(m => m.kind === 'sub_kriya' || m.kind === 'sati_saptami').map(m => m.key));

export const NODE_SCHEMAS = {
  'kriya.primary': {
    label: 'Primary Kriya (Main Verb / Independent Krdanta)',
    allowed: new Set(['dhatu', 'root', 'manifest', 'lakara', 'prefix', 'sanadi', 'pada', 'purusha', 'vacana', 'virtual', 'surface', 'norm', 'pos', 'meta']),
    requiredAny: [['dhatu', 'root', 'virtual']],
    allowedManifests: PRIMARY_MODES,
  },
  'kriya.sub': {
    label: 'Subordinate Kriya (Ktva / Lyap / Tumun / Sati-Saptami / Iti-Clause)',
    allowed: new Set(['dhatu', 'root', 'manifest', 'lakara', 'prefix', 'sanadi', 'pada', 'purusha', 'vacana', 'clause', 'virtual', 'surface', 'norm', 'pos', 'meta']),
    requiredAny: [['dhatu', 'root', 'virtual']],
    allowedManifests: SUB_MODES,
  },
  'kriya.visheshana': {
    label: 'Visheshana Krdanta (Participial Qualifier governing Karakas)',
    allowed: new Set(['dhatu', 'root', 'manifest', 'prefix', 'sanadi', 'surface', 'norm', 'pos', 'meta']),
    requiredAny: [['dhatu', 'root']],
    allowedManifests: VISH_MODES,
  },
  entity: {
    label: 'Entity (Subanta Nominal / Pronoun — supports virtual Adhyahara)',
    allowed: new Set(['stem', 'linga', 'vacana', 'vibhakti', 'quoted', 'override', 'virtual', 'surface', 'norm', 'pos', 'meta']),
    requiredAny: [['stem', 'surface', 'virtual']],
  },
  avyaya: {
    label: 'Avyaya (Indeclinable Particle / Adverb)',
    allowed: new Set(['surface', 'norm', 'gloss', 'pos', 'meta']),
    requiredAny: [['surface', 'norm']],
  },
};

const ALL_KRIYA_KINDS = new Set(['kriya.primary', 'kriya.sub', 'kriya.visheshana']);
const ALL_NODE_KINDS = new Set(Object.keys(NODE_SCHEMAS));
const ENTITY_OR_AVYAYA = new Set(['entity', 'avyaya']);
const ENTITY_ONLY = new Set(['entity']);

export const EDGE_SCHEMAS = {
  karta:           { src: ALL_KRIYA_KINDS, tgt: new Set(['entity', 'avyaya', 'kriya.sub']) },
  karma:           { src: ALL_KRIYA_KINDS, tgt: new Set(['entity', 'avyaya', 'kriya.sub']) },
  karana:          { src: ALL_KRIYA_KINDS, tgt: ENTITY_OR_AVYAYA },
  sampradana:      { src: ALL_KRIYA_KINDS, tgt: ENTITY_OR_AVYAYA },
  apadana:         { src: ALL_KRIYA_KINDS, tgt: ENTITY_OR_AVYAYA },
  adhikarana:      { src: ALL_KRIYA_KINDS, tgt: ENTITY_OR_AVYAYA },
  hetu:            { src: ALL_KRIYA_KINDS, tgt: ENTITY_OR_AVYAYA },
  kriyavisheshana: { src: ALL_KRIYA_KINDS, tgt: ENTITY_OR_AVYAYA },
  sambodhana:      { src: ALL_KRIYA_KINDS, tgt: ENTITY_OR_AVYAYA },
  purvakala:       { src: new Set(['kriya.primary', 'kriya.sub']), tgt: new Set(['kriya.sub']) },
  bhavalakshana:   { src: new Set(['kriya.primary', 'kriya.sub']), tgt: new Set(['kriya.sub']) },
  prayojana:       { src: new Set(['kriya.primary', 'kriya.sub']), tgt: new Set(['kriya.sub', 'entity']) },
  samanadhikarana: { src: new Set(['kriya.visheshana']), tgt: ENTITY_ONLY },
  sambandha:       { src: new Set(['entity', 'kriya.primary', 'kriya.sub', 'kriya.visheshana']), tgt: ENTITY_ONLY },
  visheshana:      { src: new Set(['entity', 'kriya.primary', 'kriya.sub', 'kriya.visheshana']), tgt: new Set(['entity', 'kriya.visheshana']) },
  upapada:         { src: new Set(['kriya.primary', 'kriya.sub', 'kriya.visheshana', 'entity', 'avyaya']), tgt: ENTITY_OR_AVYAYA },
  avyaya:          { src: new Set(['kriya.primary', 'kriya.sub', 'kriya.visheshana', 'entity']), tgt: new Set(['avyaya']) },
};

const VALID_EDGE_PROPS = new Set(['src', 'source', 'sub', 'sutra', 'reason', 'abhihita', 'shared', 'meta']);
const VALID_EDGE_FLAGS = new Set(['abhihita', 'shared', 'verified']);
const VALID_EDGE_SOURCES = new Set(['inferred', 'override', 'ai', 'dsl']);
const EXT_REL_RE = /^ext:[a-z][a-z0-9_-]*$/;

// ============================================================================
// 2. VALUE PARSER & SERIALIZER (Flow YAML / Semi-Proto Inline Literals)
// ============================================================================
function stripInlineComment(line) {
  let inSingle = false, inDouble = false, esc = false;
  for (let i = 0; i < line.length; i++) {
    const ch = line[i];
    if (esc) { esc = false; continue; }
    if (ch === '\\' && inDouble) { esc = true; continue; }
    if (ch === '"' && !inSingle) { inDouble = !inDouble; continue; }
    if (ch === "'" && !inDouble) { inSingle = !inSingle; continue; }
    if (ch === '#' && !inSingle && !inDouble) {
      if (i === 0 || /\s/.test(line[i - 1])) return line.slice(0, i);
    }
  }
  return line;
}

function splitTopLevel(str, delim = ',') {
  const out = [];
  let cur = '', depthBrace = 0, depthBrack = 0, inSingle = false, inDouble = false, esc = false;
  for (let i = 0; i < str.length; i++) {
    const ch = str[i];
    if (esc) { cur += ch; esc = false; continue; }
    if (ch === '\\' && inDouble) { cur += ch; esc = true; continue; }
    if (ch === '"' && !inSingle) { inDouble = !inDouble; cur += ch; continue; }
    if (ch === "'" && !inDouble) { inSingle = !inSingle; cur += ch; continue; }
    if (!inSingle && !inDouble) {
      if (ch === '{') depthBrace++;
      else if (ch === '}') depthBrace--;
      else if (ch === '[') depthBrack++;
      else if (ch === ']') depthBrack--;
      else if (ch === delim && depthBrace === 0 && depthBrack === 0) {
        out.push(cur);
        cur = '';
        continue;
      }
    }
    cur += ch;
  }
  if (cur.trim().length > 0 || out.length > 0) out.push(cur);
  return out;
}

function findTopLevelColon(str) {
  let depthBrace = 0, depthBrack = 0, inSingle = false, inDouble = false, esc = false;
  for (let i = 0; i < str.length; i++) {
    const ch = str[i];
    if (esc) { esc = false; continue; }
    if (ch === '\\' && inDouble) { esc = true; continue; }
    if (ch === '"' && !inSingle) { inDouble = !inDouble; continue; }
    if (ch === "'" && !inDouble) { inSingle = !inSingle; continue; }
    if (!inSingle && !inDouble) {
      if (ch === '{') depthBrace++;
      else if (ch === '}') depthBrace--;
      else if (ch === '[') depthBrack++;
      else if (ch === ']') depthBrack--;
      else if (ch === ':' && depthBrace === 0 && depthBrack === 0) return i;
    }
  }
  return -1;
}

function parseFlowValue(raw, lineNo, errors) {
  const s = String(raw || '').trim();
  if (!s) return '';
  if (s === 'true') return true;
  if (s === 'false') return false;
  if (s === 'null' || s === '~') return null;
  if (/^-?\d+(\.\d+)?$/.test(s)) return Number(s);
  if ((s.startsWith('"') && s.endsWith('"')) || (s.startsWith("'") && s.endsWith("'"))) {
    if (s[0] === "'") return s.slice(1, -1).replace(/''/g, "'");
    try {
      return JSON.parse(s);
    } catch {
      return s.slice(1, -1);
    }
  }
  if (s.startsWith('[') && s.endsWith(']')) {
    const inner = s.slice(1, -1).trim();
    if (!inner) return [];
    return splitTopLevel(inner, ',').filter(x => x.trim().length > 0).map(x => parseFlowValue(x, lineNo, errors));
  }
  if (s.startsWith('{') && s.endsWith('}')) {
    return parseInlineMap(s, lineNo, errors);
  }
  return s;
}

function parseInlineMap(raw, lineNo, errors) {
  const s = String(raw || '').trim();
  if (!s.startsWith('{') || !s.endsWith('}')) {
    errors.push({ line: lineNo, message: `Expected '{ ... }' inline map, got: ${s}` });
    return {};
  }
  const inner = s.slice(1, -1).trim();
  const obj = {};
  if (!inner) return obj;
  for (const part of splitTopLevel(inner, ',')) {
    const trimmed = part.trim();
    if (!trimmed) continue;
    const ci = findTopLevelColon(trimmed);
    if (ci < 0) {
      errors.push({ line: lineNo, message: `Expected 'key: value' inside inline map, got: '${trimmed}'` });
      continue;
    }
    const k = trimmed.slice(0, ci).trim().replace(/^["']|["']$/g, '');
    const v = trimmed.slice(ci + 1).trim();
    if (!k) {
      errors.push({ line: lineNo, message: `Empty key in inline map` });
      continue;
    }
    obj[k] = parseFlowValue(v, lineNo, errors);
  }
  return obj;
}

function formatScalar(v) {
  if (v === null || v === undefined) return 'null';
  if (typeof v === 'boolean' || typeof v === 'number') return String(v);
  if (Array.isArray(v)) return '[' + v.map(formatScalar).join(', ') + ']';
  if (typeof v === 'object') {
    const entries = Object.entries(v).filter(([, val]) => val !== undefined);
    return '{ ' + entries.map(([k, val]) => `${formatKey(k)}: ${formatScalar(val)}`).join(', ') + ' }';
  }
  const s = String(v);
  // Safe bareword: ASCII identifier / simple enum (never quote tin_kartari, Lat, sg, m, inferred, etc.)
  if (/^[A-Za-z_][A-Za-z0-9_.:-]*$/.test(s) && s !== 'true' && s !== 'false' && s !== 'null') {
    return s;
  }
  return JSON.stringify(s);
}

function formatKey(k) {
  return /^[A-Za-z_][A-Za-z0-9_.-]*$/.test(k) ? k : JSON.stringify(k);
}

// ============================================================================
// 3. DSL PARSER (Supports Single & Multi-Doc `---` Streams)
// ============================================================================
function parseBlockMap(lines, startIdx, baseIndent, errors) {
  const obj = {};
  let i = startIdx;
  while (i < lines.length) {
    const { indent, text, lineNo } = lines[i];
    if (indent < baseIndent) break;
    if (indent > baseIndent) {
      errors.push({ line: lineNo, message: `Unexpected indentation inside block (got ${indent}, expected ${baseIndent})` });
      i++;
      continue;
    }
    const ci = findTopLevelColon(text);
    if (ci < 0) {
      errors.push({ line: lineNo, message: `Expected 'key: value', got: '${text}'` });
      i++;
      continue;
    }
    const k = text.slice(0, ci).trim().replace(/^["']|["']$/g, '');
    const rest = text.slice(ci + 1).trim();
    if (rest) {
      obj[k] = parseFlowValue(rest, lineNo, errors);
      i++;
    } else if (i + 1 < lines.length && lines[i + 1].indent > indent) {
      const childIndent = lines[i + 1].indent;
      if (lines[i + 1].text.startsWith('- ')) {
        const arr = [];
        let j = i + 1;
        while (j < lines.length && lines[j].indent >= childIndent) {
          if (lines[j].indent === childIndent && lines[j].text.startsWith('- ')) {
            arr.push(parseFlowValue(lines[j].text.slice(2).trim(), lines[j].lineNo, errors));
            j++;
          } else {
            errors.push({ line: lines[j].lineNo, message: `Unexpected line in list: '${lines[j].text}'` });
            j++;
          }
        }
        obj[k] = arr;
        i = j;
      } else {
        const nested = parseBlockMap(lines, i + 1, childIndent, errors);
        obj[k] = nested.value;
        i = nested.nextIdx;
      }
    } else {
      obj[k] = null;
      i++;
    }
  }
  return { value: obj, nextIdx: i };
}

function parseEdgeArrowLine(body, lineNo, errors) {
  // Matches: src -[relation @flag1 @flag2]-> tgt { optional inline props }
  const m = body.match(/^([A-Za-z0-9_.-]+)\s*-\[\s*([^\]]+?)\s*\]->\s*([A-Za-z0-9_.-]+)(?:\s+(\{[\s\S]*\}))?$/);
  if (!m) return null;
  const [, sourceId, bracketSpec, targetId, propsRaw] = m;
  const tokens = bracketSpec.trim().split(/\s+/).filter(Boolean);
  const relation = tokens[0] || '';
  const flags = [];
  for (let i = 1; i < tokens.length; i++) {
    if (tokens[i].startsWith('@')) flags.push(tokens[i].slice(1));
    else errors.push({ line: lineNo, message: `Unexpected token '${tokens[i]}' inside edge bracket (flags must start with '@')` });
  }
  const props = propsRaw ? parseInlineMap(propsRaw, lineNo, errors) : {};
  for (const f of flags) {
    if (!VALID_EDGE_FLAGS.has(f)) {
      errors.push({ line: lineNo, message: `Unknown edge flag '@${f}' (allowed: @abhihita, @shared, @verified)` });
    } else if (f === 'abhihita') {
      props.abhihita = true;
    } else if (f === 'shared') {
      props.shared = true;
    } else if (f === 'verified') {
      props.src = 'override';
    }
  }
  return { sourceId, targetId, relation, props, lineNo };
}

function parseSingleDslDoc(rawLines, startLineNo) {
  const errors = [];
  const lines = [];
  for (let idx = 0; idx < rawLines.length; idx++) {
    const cleaned = stripInlineComment(rawLines[idx]);
    if (!cleaned.trim()) continue;
    const indent = cleaned.match(/^ */)[0].length;
    lines.push({ indent, text: cleaned.trim(), lineNo: startLineNo + idx });
  }

  const doc = {
    version: null,
    meta: {},
    nodes: [],
    edges: [],
    lineNo: lines[0]?.lineNo || startLineNo,
  };
  if (!lines.length) return { doc, errors };

  let i = 0;
  while (i < lines.length) {
    const { indent, text, lineNo } = lines[i];
    if (indent !== 0) {
      errors.push({ line: lineNo, message: `Unexpected top-level indentation (${indent} spaces): '${text}'` });
      i++;
      continue;
    }
    const ci = findTopLevelColon(text);
    if (ci < 0) {
      errors.push({ line: lineNo, message: `Expected top-level section 'vkg:', 'meta:', 'nodes:', or 'edges:', got: '${text}'` });
      i++;
      continue;
    }
    const key = text.slice(0, ci).trim();
    const rest = text.slice(ci + 1).trim();

    if (key === 'ssl' || key === 'vkg') {
      doc.version = parseFlowValue(rest, lineNo, errors);
      i++;
    } else if (key === 'meta') {
      if (rest) {
        doc.meta = parseFlowValue(rest, lineNo, errors) || {};
        i++;
      } else if (i + 1 < lines.length && lines[i + 1].indent > 0) {
        const res = parseBlockMap(lines, i + 1, lines[i + 1].indent, errors);
        doc.meta = res.value;
        i = res.nextIdx;
      } else {
        i++;
      }
    } else if (key === 'nodes') {
      i++;
      if (i >= lines.length || lines[i].indent === 0) continue;
      const nodeIndent = lines[i].indent;
      while (i < lines.length && lines[i].indent >= nodeIndent) {
        const nl = lines[i];
        if (nl.indent > nodeIndent) {
          errors.push({ line: nl.lineNo, message: `Orphan indented line in nodes section: '${nl.text}'` });
          i++;
          continue;
        }
        const nci = findTopLevelColon(nl.text);
        if (nci < 0) {
          errors.push({ line: nl.lineNo, message: `Expected 'node_id: kind { ... }', got: '${nl.text}'` });
          i++;
          continue;
        }
        const id = nl.text.slice(0, nci).trim();
        const rhs = nl.text.slice(nci + 1).trim();
        let kind = '';
        let props = {};
        if (rhs) {
          // Semi-proto form: `kind { ... }` or bare `kind`
          const pm = rhs.match(/^([a-z][a-z0-9_.]*)(?:\s+(\{[\s\S]*\}))?$/);
          if (!pm) {
            errors.push({ line: nl.lineNo, message: `Invalid node declaration '${rhs}' (expected 'kind { prop: val }')` });
            i++;
            continue;
          }
          kind = pm[1];
          props = pm[2] ? parseInlineMap(pm[2], nl.lineNo, errors) : {};
          i++;
        } else {
          i++;
        }
        // Optional indented child block (YAML block fields and/or nested meta)
        if (i < lines.length && lines[i].indent > nodeIndent) {
          const childBlock = parseBlockMap(lines, i, lines[i].indent, errors);
          const extra = childBlock.value;
          i = childBlock.nextIdx;
          if (!kind && extra.kind) {
            kind = String(extra.kind);
            delete extra.kind;
          }
          if (extra.meta && props.meta && typeof extra.meta === 'object' && typeof props.meta === 'object') {
            props.meta = { ...props.meta, ...extra.meta };
            delete extra.meta;
          }
          props = { ...props, ...extra };
        }
        doc.nodes.push({ id, kind, props, lineNo: nl.lineNo });
      }
    } else if (key === 'edges') {
      i++;
      if (i >= lines.length || lines[i].indent === 0) continue;
      const edgeIndent = lines[i].indent;
      while (i < lines.length && lines[i].indent >= edgeIndent) {
        const el = lines[i];
        if (el.indent > edgeIndent) {
          errors.push({ line: el.lineNo, message: `Orphan indented line in edges section: '${el.text}'` });
          i++;
          continue;
        }
        if (!el.text.startsWith('-')) {
          errors.push({ line: el.lineNo, message: `Edges must be list items starting with '- ', got: '${el.text}'` });
          i++;
          continue;
        }
        const body = el.text.slice(1).trim();
        let edgeObj = null;
        if (body.startsWith('{') && body.endsWith('}')) {
          const rawMap = parseInlineMap(body, el.lineNo, errors);
          const { from, to, rel, ...restProps } = rawMap;
          edgeObj = { sourceId: String(from || ''), targetId: String(to || ''), relation: String(rel || ''), props: restProps, lineNo: el.lineNo };
          i++;
        } else if (body) {
          edgeObj = parseEdgeArrowLine(body, el.lineNo, errors);
          if (!edgeObj) {
            errors.push({ line: el.lineNo, message: `Invalid edge syntax '${body}' (expected 'src -[relation @flag]-> tgt { ... }')` });
            i++;
            continue;
          }
          i++;
        } else {
          edgeObj = { sourceId: '', targetId: '', relation: '', props: {}, lineNo: el.lineNo };
          i++;
        }
        // Optional indented edge properties / meta block
        if (i < lines.length && lines[i].indent > edgeIndent) {
          const childBlock = parseBlockMap(lines, i, lines[i].indent, errors);
          const extra = childBlock.value;
          i = childBlock.nextIdx;
          if (!edgeObj.sourceId && extra.from) { edgeObj.sourceId = String(extra.from); delete extra.from; }
          if (!edgeObj.targetId && extra.to) { edgeObj.targetId = String(extra.to); delete extra.to; }
          if (!edgeObj.relation && extra.rel) { edgeObj.relation = String(extra.rel); delete extra.rel; }
          if (extra.meta && edgeObj.props.meta && typeof extra.meta === 'object' && typeof edgeObj.props.meta === 'object') {
            edgeObj.props.meta = { ...edgeObj.props.meta, ...extra.meta };
            delete extra.meta;
          }
          edgeObj.props = { ...edgeObj.props, ...extra };
        }
        doc.edges.push(edgeObj);
      }
    } else {
      // Allow extra top-level scalar/block metadata cleanly
      if (rest) {
        doc.meta[key] = parseFlowValue(rest, lineNo, errors);
        i++;
      } else if (i + 1 < lines.length && lines[i + 1].indent > 0) {
        const res = parseBlockMap(lines, i + 1, lines[i + 1].indent, errors);
        doc.meta[key] = res.value;
        i = res.nextIdx;
      } else {
        i++;
      }
    }
  }
  return { doc, errors };
}

export function parseVakyaDsl(dslText) {
  const raw = String(dslText || '').replace(/\r\n/g, '\n');
  const allLines = raw.split('\n');
  const chunks = [];
  let cur = [], curStart = 1;
  for (let idx = 0; idx < allLines.length; idx++) {
    if (allLines[idx].trim() === '---') {
      if (cur.some(l => stripInlineComment(l).trim().length > 0)) {
        chunks.push({ lines: cur, startLine: curStart });
      }
      cur = [];
      curStart = idx + 2;
    } else {
      cur.push(allLines[idx]);
    }
  }
  if (cur.some(l => stripInlineComment(l).trim().length > 0)) {
    chunks.push({ lines: cur, startLine: curStart });
  }

  const docs = [];
  const errors = [];
  for (const ch of chunks) {
    const res = parseSingleDslDoc(ch.lines, ch.startLine);
    docs.push(res.doc);
    errors.push(...res.errors);
  }
  return { docs, errors };
}

// ============================================================================
// 4. SCHEMA VALIDATOR (Enforces Node Nature, Property Composure & Edge Grammar)
// ============================================================================
export function validateVakyaDslDoc(doc) {
  const errors = [];
  const warnings = [];

  if (doc.version !== null && doc.version !== DSL_VERSION) {
    errors.push({ line: doc.lineNo, message: `Unsupported DSL version 'vkg: ${doc.version}' (supported: ${DSL_VERSION})` });
  }
  if (doc.meta?.script && doc.meta.script !== 'deva' && doc.meta.script !== 'slp1') {
    errors.push({ line: doc.lineNo, message: `Invalid meta.script '${doc.meta.script}' (allowed: deva, slp1)` });
  }
  if (doc.meta?.krtya_karta_vib !== undefined && doc.meta.krtya_karta_vib !== 3 && doc.meta.krtya_karta_vib !== 6) {
    errors.push({ line: doc.lineNo, message: `Invalid meta.krtya_karta_vib '${doc.meta.krtya_karta_vib}' (allowed: 3 or 6)` });
  }

  const nodeMap = new Map();
  let primaryCount = 0;

  for (const n of doc.nodes) {
    if (!/^[A-Za-z_][A-Za-z0-9_.-]*$/.test(n.id)) {
      errors.push({ line: n.lineNo, message: `Invalid node id '${n.id}' (must match /^[A-Za-z_][A-Za-z0-9_.-]*$/)` });
    }
    if (nodeMap.has(n.id)) {
      errors.push({ line: n.lineNo, message: `Duplicate node id '${n.id}'` });
      continue;
    }
    const schema = NODE_SCHEMAS[n.kind];
    if (!schema) {
      errors.push({
        line: n.lineNo,
        message: `Unknown node kind '${n.kind}' on '${n.id}' (allowed: ${[...ALL_NODE_KINDS].join(', ')})`,
      });
      continue;
    }
    nodeMap.set(n.id, n);
    if (n.kind === 'kriya.primary') primaryCount++;

    // Enforce property composure: reject forbidden/unknown properties for this node's nature!
    for (const propKey of Object.keys(n.props)) {
      if (!schema.allowed.has(propKey)) {
        errors.push({
          line: n.lineNo,
          message: `Property '${propKey}' is forbidden on node '${n.id}' of kind '${n.kind}' (allowed: ${[...schema.allowed].join(', ')})`,
        });
      }
    }

    // Enforce required properties
    for (const anyGroup of (schema.requiredAny || [])) {
      const ok = anyGroup.some(k => n.props[k] !== undefined && n.props[k] !== null && n.props[k] !== '' && n.props[k] !== false);
      if (!ok) {
        errors.push({
          line: n.lineNo,
          message: `Node '${n.id}' (${n.kind}) requires at least one of: ${anyGroup.join(' | ')}`,
        });
      }
    }

    // Value domain & conditional composure checks
    const p = n.props;
    if (schema.allowedManifests) {
      const mf = p.manifest || (n.kind === 'kriya.primary' ? 'tin_kartari' : (n.kind === 'kriya.visheshana' ? 'vish_shatr' : 'sub_ktva'));
      if (!schema.allowedManifests.has(mf)) {
        errors.push({
          line: n.lineNo,
          message: `Invalid manifest '${mf}' for '${n.kind}' on '${n.id}' (allowed: ${[...schema.allowedManifests].join(', ')})`,
        });
      }
      // Conditional composure: non-tinanta sub-kriyas (ktva/lyap/tumun/sati) cannot carry tinanta purusha/lakara!
      if (n.kind === 'kriya.sub' && NON_TINANTA_SUB_MODES.has(mf)) {
        if (p.purusha !== undefined) {
          errors.push({ line: n.lineNo, message: `Node '${n.id}' (${mf}) is a non-tinanta krdanta and cannot have 'purusha'` });
        }
        if (p.lakara !== undefined) {
          errors.push({ line: n.lineNo, message: `Node '${n.id}' (${mf}) is a non-tinanta krdanta and cannot have 'lakara'` });
        }
      }
      if (n.kind === 'kriya.primary' && mf && !mf.startsWith('tin_') && p.lakara !== undefined) {
        warnings.push({ line: n.lineNo, message: `Node '${n.id}' (${mf}) is a krdanta; 'lakara: ${p.lakara}' is ignored during manifestation` });
      }
    }
    if (p.lakara !== undefined && !VALID_LAKARAS.has(String(p.lakara))) {
      errors.push({ line: n.lineNo, message: `Invalid lakara '${p.lakara}' on '${n.id}' (allowed: ${[...VALID_LAKARAS].join(', ')})` });
    }
    if (p.linga !== undefined && !VALID_LINGAS.has(String(p.linga))) {
      errors.push({ line: n.lineNo, message: `Invalid linga '${p.linga}' on '${n.id}' (allowed: m, f, n, t)` });
    }
    if (p.vacana !== undefined && !(String(p.vacana) in VACANA_TO_IDX)) {
      errors.push({ line: n.lineNo, message: `Invalid vacana '${p.vacana}' on '${n.id}' (allowed: sg, du, pl)` });
    }
    if (p.purusha !== undefined && !(String(p.purusha) in PURUSHA_TO_IDX)) {
      errors.push({ line: n.lineNo, message: `Invalid purusha '${p.purusha}' on '${n.id}' (allowed: prathama, madhyama, uttama, 3p, 2p, 1p)` });
    }
    if (p.vibhakti !== undefined) {
      const vib = Number(p.vibhakti);
      if (!Number.isInteger(vib) || vib < 1 || vib > 8) {
        errors.push({ line: n.lineNo, message: `Invalid vibhakti '${p.vibhakti}' on '${n.id}' (must be integer 1..8)` });
      }
    }
    if (p.clause !== undefined && p.clause !== 'iti' && p.clause !== 'sub') {
      errors.push({ line: n.lineNo, message: `Invalid clause '${p.clause}' on '${n.id}' (allowed: iti, sub)` });
    }
    if (p.virtual !== undefined && typeof p.virtual !== 'boolean' && !(String(p.virtual) in VIRTUAL_ALIAS_TO_CANON)) {
      errors.push({
        line: n.lineNo,
        message: `Invalid virtual '${p.virtual}' on '${n.id}' (allowed: true, false, ${[...VALID_VIRTUAL_MODES].join(', ')})`,
      });
    }
    if (p.sanadi !== undefined && !Array.isArray(p.sanadi)) {
      errors.push({ line: n.lineNo, message: `Property 'sanadi' on '${n.id}' must be a list, e.g. [nic]` });
    }
    if (p.pos !== undefined) {
      if (!Array.isArray(p.pos) || p.pos.length !== 2 || !p.pos.every(x => typeof x === 'number' && Number.isFinite(x))) {
        errors.push({ line: n.lineNo, message: `Property 'pos' on '${n.id}' must be [x, y] numbers` });
      }
    }
    if (p.meta !== undefined && (typeof p.meta !== 'object' || p.meta === null || Array.isArray(p.meta))) {
      errors.push({ line: n.lineNo, message: `Property 'meta' on '${n.id}' must be a key-value map` });
    }
  }

  if (primaryCount > 1) {
    errors.push({ line: doc.lineNo, message: `A single vakya graph can have at most one 'kriya.primary' node (found ${primaryCount}; use '---' to separate multiple vakyas)` });
  }
  if (doc.nodes.length > 0 && primaryCount === 0) {
    warnings.push({ line: doc.lineNo, message: `Graph has no 'kriya.primary' node (verbless / fragment graph)` });
  }

  // Validate edges & endpoint grammar constraints
  const connected = new Set();
  for (const e of doc.edges) {
    const srcNode = nodeMap.get(e.sourceId);
    const tgtNode = nodeMap.get(e.targetId);
    if (!srcNode) {
      errors.push({ line: e.lineNo, message: `Edge references unknown source node '${e.sourceId}'` });
    }
    if (!tgtNode) {
      errors.push({ line: e.lineNo, message: `Edge references unknown target node '${e.targetId}'` });
    }
    if (e.sourceId && e.sourceId === e.targetId) {
      errors.push({ line: e.lineNo, message: `Self-loop edge '${e.sourceId} -[${e.relation}]-> ${e.targetId}' is forbidden` });
    }

    const isExtRel = EXT_REL_RE.test(e.relation);
    const edgeSchema = EDGE_SCHEMAS[e.relation];
    if (!edgeSchema && !isExtRel) {
      errors.push({
        line: e.lineNo,
        message: `Unknown edge relation '${e.relation}' (allowed built-ins: ${Object.keys(EDGE_SCHEMAS).join(', ')}, or custom 'ext:<name>')`,
      });
    } else if (edgeSchema && srcNode && tgtNode) {
      if (!edgeSchema.src.has(srcNode.kind)) {
        errors.push({
          line: e.lineNo,
          message: `Edge '${e.relation}' forbids source '${srcNode.id}' of kind '${srcNode.kind}' (allowed sources: ${[...edgeSchema.src].join(', ')})`,
        });
      }
      if (!edgeSchema.tgt.has(tgtNode.kind)) {
        errors.push({
          line: e.lineNo,
          message: `Edge '${e.relation}' forbids target '${tgtNode.id}' of kind '${tgtNode.kind}' (allowed targets: ${[...edgeSchema.tgt].join(', ')})`,
        });
      }
    }

    for (const pk of Object.keys(e.props || {})) {
      if (!VALID_EDGE_PROPS.has(pk)) {
        errors.push({ line: e.lineNo, message: `Unknown edge property '${pk}' (allowed: ${[...VALID_EDGE_PROPS].join(', ')})` });
      }
    }
    const edgeSrc = e.props?.src ?? e.props?.source;
    if (edgeSrc !== undefined && !VALID_EDGE_SOURCES.has(String(edgeSrc))) {
      errors.push({ line: e.lineNo, message: `Invalid edge src '${edgeSrc}' (allowed: ${[...VALID_EDGE_SOURCES].join(', ')})` });
    }
    if (e.props?.sub !== undefined) {
      const subVal = String(e.props.sub);
      const allowedSubs = EDGE_SUB_SCHEMAS[e.relation];
      if (!isExtRel && allowedSubs && !allowedSubs.has(subVal)) {
        errors.push({
          line: e.lineNo,
          message: `Invalid sub '${subVal}' for relation '${e.relation}' (allowed: ${[...allowedSubs].join(', ')})`,
        });
      }
    }
    if (e.props?.meta !== undefined && (typeof e.props.meta !== 'object' || e.props.meta === null || Array.isArray(e.props.meta))) {
      errors.push({ line: e.lineNo, message: `Edge 'meta' must be a key-value map` });
    }

    if (srcNode && tgtNode) {
      connected.add(srcNode.id);
      connected.add(tgtNode.id);
    }
  }

  if (doc.nodes.length > 1) {
    for (const n of doc.nodes) {
      if (!connected.has(n.id)) {
        warnings.push({ line: n.lineNo, message: `Node '${n.id}' is disconnected (no edges)` });
      }
    }
  }

  return { ok: errors.length === 0, errors, warnings };
}

export function validateVakyaDsl(dslText) {
  const { docs, errors } = parseVakyaDsl(dslText);
  const allErrors = [...errors];
  const allWarnings = [];
  if (!docs.length && !allErrors.length) {
    allErrors.push({ line: 1, message: 'Empty VakyaGraph DSL input' });
  }
  for (const doc of docs) {
    const v = validateVakyaDslDoc(doc);
    allErrors.push(...v.errors);
    allWarnings.push(...v.warnings);
  }
  return { ok: allErrors.length === 0, docs, errors: allErrors, warnings: allWarnings };
}

// ============================================================================
// 5. EXPORT: Internal Vakya Graph(s) -> Compact VakyaGraph DSL (`vkg/1`)
// ============================================================================
function nodeToDslKind(n, primaryKriyaId) {
  if (n.role === 'kriya') {
    if (n.id === primaryKriyaId || n.kriyaRole === 'primary') return 'kriya.primary';
    if (n.kriyaRole === 'visheshana') return 'kriya.visheshana';
    return 'kriya.sub';
  }
  if (n.role === 'avyaya') return 'avyaya';
  return 'entity';
}

function convertTextOut(str, script) {
  if (!str) return '';
  return script === 'slp1' ? devaToSlp1(String(str)) : String(str);
}

function extractSutraFromReason(reason) {
  const m = String(reason || '').match(/(?<![A-Za-z0-9_vV.])([१-८1-8]\.[१-४1-4]\.[०-९0-9]{1,3})(?![0-9.])/);
  if (!m) return '';
  const map = { '०': '0', '१': '1', '२': '2', '३': '3', '४': '4', '५': '5', '६': '6', '७': '7', '८': '8', '९': '9' };
  return m[1].replace(/[०-९]/g, ch => map[ch] || ch);
}

function assignCleanDslIds(graph) {
  // Preserve clean user-authored DSL IDs if present; otherwise assign readable compact IDs (k1, k2, vk1, e1, a1)
  const used = new Set();
  const idMap = new Map();
  let ki = 1, vki = 1, ei = 1, ai = 1;
  for (const n of graph.nodes) {
    if (n._dslId && /^[A-Za-z_][A-Za-z0-9_.-]*$/.test(n._dslId) && !used.has(n._dslId)) {
      idMap.set(n.id, n._dslId);
      used.add(n._dslId);
      continue;
    }
    const kind = nodeToDslKind(n, graph.primaryKriyaId);
    let cand;
    if (kind === 'kriya.primary' || kind === 'kriya.sub') {
      do { cand = 'k' + (ki++); } while (used.has(cand));
    } else if (kind === 'kriya.visheshana') {
      do { cand = 'vk' + (vki++); } while (used.has(cand));
    } else if (kind === 'avyaya') {
      do { cand = 'a' + (ai++); } while (used.has(cand));
    } else {
      do { cand = 'e' + (ei++); } while (used.has(cand));
    }
    idMap.set(n.id, cand);
    used.add(cand);
  }
  return idMap;
}

export function exportGraphToDsl(graph, opts = {}) {
  if (!graph) return '';
  const {
    script = 'deva',          // 'deva' | 'slp1'
    includeObserved = false,  // false = Pure Semantic Interlingua (no surface/vibhakti); true = Parse Snapshot
    includeLayout = false,    // emit `pos: [x, y]`
    includeMeta = true,       // emit sutras, reasons, glosses, AI metadata
    aiModel = '',
    rawText = '',
  } = opts;

  const lines = [];
  lines.push(`ssl: ${DSL_VERSION}`);

  // Meta block
  const metaEntries = { ...(graph._dslMeta || {}) };
  const textVal = rawText || graph.rawText || metaEntries.text || '';
  if (includeObserved && textVal) metaEntries.text = convertTextOut(textVal, script);
  else if (!includeObserved) delete metaEntries.text;
  if (script !== 'deva') metaEntries.script = script;
  else delete metaEntries.script;
  if (graph.krtyaKartaVib === 5) metaEntries.krtya_karta_vib = 6;
  else if (metaEntries.krtya_karta_vib === 6) delete metaEntries.krtya_karta_vib;
  if (includeMeta && aiModel) metaEntries.ai_model = aiModel;

  const metaKeys = Object.keys(metaEntries).filter(k => metaEntries[k] !== undefined && metaEntries[k] !== '');
  if (metaKeys.length) {
    lines.push('meta:');
    for (const k of metaKeys) {
      lines.push(`  ${formatKey(k)}: ${formatScalar(metaEntries[k])}`);
    }
  }

  const idMap = assignCleanDslIds(graph);
  const nodeById = new Map(graph.nodes.map(n => [n.id, n]));

  // Nodes block
  lines.push('nodes:');
  for (const n of graph.nodes) {
    const did = idMap.get(n.id);
    const kind = nodeToDslKind(n, graph.primaryKriyaId);
    const props = {};

    if (kind === 'kriya.primary' || kind === 'kriya.sub' || kind === 'kriya.visheshana') {
      if (n.dhatu?.c) props.dhatu = String(n.dhatu.c);
      if (n.dhatu?.r) props.root = convertTextOut(n.dhatu.r, script);
      if (n.prefix) props.prefix = convertTextOut(n.prefix, script);
      props.manifest = n.manifestMode || (kind === 'kriya.primary' ? 'tin_kartari' : (kind === 'kriya.visheshana' ? 'vish_shatr' : 'sub_ktva'));
      const mm = getManifestMeta(props.manifest);
      if (mm.kind === 'tinanta' && kind !== 'kriya.visheshana') {
        if (n.lakara) props.lakara = n.lakara;
        if (n.padaFilter) props.pada = n.padaFilter;
        // In Pure Semantic mode, omit redundant purusha/vacana when an explicit Abhihita entity already carries them!
        const hasExplicitAbhihita = graph.edges.some(e => {
          if (e.sourceId !== n.id || !e.isAbhihita) return false;
          const tgt = nodeById.get(e.targetId);
          return tgt && !tgt.isVirtual;
        });
        if (includeObserved || !hasExplicitAbhihita) {
          if (Number.isInteger(n.purusha) && IDX_TO_PURUSHA[n.purusha]) props.purusha = IDX_TO_PURUSHA[n.purusha];
          if (Number.isInteger(n.vacana) && IDX_TO_VACANA[n.vacana]) props.vacana = IDX_TO_VACANA[n.vacana];
        }
      }
      if (Array.isArray(n.sanadiChain) && n.sanadiChain.length) props.sanadi = [...n.sanadiChain];
      if ((kind === 'kriya.primary' || kind === 'kriya.sub') && n.isVirtual) {
        const vm = VIRTUAL_ALIAS_TO_CANON[String(n.virtualMode || '')];
        props.virtual = vm || 'nitya_adhyahara';
      }
      if (kind === 'kriya.sub') {
        if (n.isItiClause) props.clause = 'iti';
        else if (n.isSubClauseTinanta) props.clause = 'sub';
      }
      if (includeObserved && n.surface) props.surface = convertTextOut(n.surface, script);
    } else if (kind === 'entity') {
      const cand = n.candidates?.[n.selectedCandidateIdx] || n.candidates?.[0];
      if (cand?.stem) props.stem = convertTextOut(cand.stem, script);
      if (cand?.linga) props.linga = cand.linga;
      if (Number.isInteger(cand?.vacana) && IDX_TO_VACANA[cand.vacana]) props.vacana = IDX_TO_VACANA[cand.vacana];
      if (includeObserved && Number.isInteger(cand?.vibhakti)) props.vibhakti = cand.vibhakti + 1;
      if (n.isQuoted) props.quoted = true;
      if (includeObserved && n.userOverriddenMorph) props.override = true;
      if (n.isVirtual) {
        const vm = VIRTUAL_ALIAS_TO_CANON[String(n.virtualMode || '')];
        props.virtual = vm || 'arthapatti';
      }
      if (includeObserved && n.surface) props.surface = convertTextOut(n.surface, script);
    } else if (kind === 'avyaya') {
      if (n.surface) props.surface = convertTextOut(n.surface, script);
      if (includeMeta && n.avyayaGloss) props.gloss = n.avyayaGloss;
    }

    if (includeLayout && Number.isFinite(n.x) && Number.isFinite(n.y)) {
      props.pos = [Math.round(n.x), Math.round(n.y)];
    }

    const inlineStr = Object.entries(props)
      .map(([k, v]) => `${formatKey(k)}: ${formatScalar(v)}`)
      .join(', ');
    lines.push(`  ${did}: ${kind} { ${inlineStr} }`);

    if (includeMeta && n._dslMeta && Object.keys(n._dslMeta).length > 0) {
      lines.push(`    meta: ${formatScalar(n._dslMeta)}`);
    }
  }

  // Edges block
  lines.push('edges:');
  for (const e of graph.edges) {
    const sId = idMap.get(e.sourceId);
    const tId = idMap.get(e.targetId);
    if (!sId || !tId) continue;
    const flags = [];
    if (e.isAbhihita) flags.push('@abhihita');
    if (e.isSecondaryDag) flags.push('@shared');
    if (e.source === 'override') flags.push('@verified');

    const eProps = {};
    if (e.source && e.source !== 'override') eProps.src = e.source;
    if (e.subRelation) eProps.sub = e.subRelation;
    if (includeMeta) {
      const sutra = e.sutra || extractSutraFromReason(e.reason);
      if (sutra) eProps.sutra = sutra;
      if (e.reason) eProps.reason = script === 'slp1' ? devaToSlp1(e.reason) : e.reason;
      if (e._dslMeta && Object.keys(e._dslMeta).length > 0) eProps.meta = e._dslMeta;
    }
    const flagStr = flags.length ? ' ' + flags.join(' ') : '';
    const propEntries = Object.entries(eProps);
    const propStr = propEntries.length
      ? ' { ' + propEntries.map(([k, v]) => `${formatKey(k)}: ${formatScalar(v)}`).join(', ') + ' }'
      : '';
    lines.push(`  - ${sId} -[${e.relation}${flagStr}]-> ${tId}${propStr}`);
  }

  return lines.join('\n') + '\n';
}

export function exportVakyasToDsl(vakyas, opts = {}) {
  const list = Array.isArray(vakyas) ? vakyas : [];
  if (!list.length) return '';
  return list.map(slot => exportGraphToDsl(slot.graph || slot, {
    ...opts,
    rawText: slot.rawText || slot.graph?.rawText || '',
    aiModel: slot.aiResult ? (opts.aiModel || 'PaniniGraph-v7.4') : (opts.aiModel || ''),
  })).join('\n---\n\n');
}

// ============================================================================
// 6. IMPORT / HYDRATOR: Validated VakyaGraph DSL -> Live Interactive Graph(s)
// ============================================================================
function convertTextIn(str, script) {
  if (!str) return '';
  const s = String(str);
  if (script === 'slp1' && !isDevanagari(s)) return slp1ToDeva(s);
  return s;
}

function resolveDhatuFromProps(p, script) {
  if (p.dhatu) {
    const exact = PaniniEngine.getDhatuByCode(String(p.dhatu));
    if (exact) return exact;
  }
  if (p.virtual) {
    const asD = PaniniEngine.getDhatuByCode('02.0060') || PaniniEngine.searchDhatus('अस्', { limit: 5 })?.[0];
    if (asD) return asD;
  }
  if (p.root) {
    const rootDeva = convertTextIn(p.root, script);
    const hits = PaniniEngine.searchDhatus(rootDeva, { limit: 15 }) || [];
    const exact = hits.find(d => d.r === rootDeva || d.ad === rootDeva);
    if (exact) return exact;
    if (hits.length) return hits[0];
  }
  return PaniniEngine.getDhatuByCode('01.0001') || PaniniEngine.dhatus?.[0] || null;
}

function hydrateDocToGraph(doc) {
  const script = doc.meta?.script || 'deva';
  const reservedMeta = new Set(['text', 'script', 'krtya_karta_vib']);
  const customDocMeta = {};
  for (const [k, v] of Object.entries(doc.meta || {})) {
    if (!reservedMeta.has(k)) customDocMeta[k] = v;
  }

  let primaryKriyaId = null;
  let hasSavedPositions = doc.nodes.length > 0;
  const nodes = [];

  for (const dn of doc.nodes) {
    const p = dn.props || {};
    const hasPos = Array.isArray(p.pos) && p.pos.length === 2;
    if (!hasPos) hasSavedPositions = false;
    const basePos = hasPos ? { x: p.pos[0], y: p.pos[1] } : {};

    if (dn.kind === 'kriya.primary' || dn.kind === 'kriya.sub' || dn.kind === 'kriya.visheshana') {
      const dhatu = resolveDhatuFromProps(p, script);
      const kriyaRole = dn.kind === 'kriya.primary' ? 'primary' : (dn.kind === 'kriya.visheshana' ? 'visheshana' : 'sub');
      const manifestMode = p.manifest || (kriyaRole === 'primary' ? 'tin_kartari' : (kriyaRole === 'visheshana' ? 'vish_shatr' : 'sub_ktva'));
      const rawPrefix = String(p.prefix || '');
      const prefix = rawPrefix ? (isDevanagari(rawPrefix) ? devaToSlp1(rawPrefix) : rawPrefix) : '';
      const surface = convertTextIn(p.surface || (p.virtual ? '[अस्ति]' : (dhatu?.r || dn.id)), script);
      const norm = convertTextIn(p.norm || surface, script);
      if (kriyaRole === 'primary') primaryKriyaId = dn.id;

      nodes.push({
        id: dn.id,
        _dslId: dn.id,
        _dslMeta: p.meta ? { ...p.meta } : undefined,
        surface,
        norm,
        role: 'kriya',
        kriyaRole,
        manifestMode,
        dhatu,
        lakara: p.lakara || 'Lat',
        prefix,
        padaFilter: p.pada || '',
        purusha: p.purusha !== undefined ? (PURUSHA_TO_IDX[String(p.purusha)] ?? 0) : 0,
        vacana: p.vacana !== undefined ? (VACANA_TO_IDX[String(p.vacana)] ?? 0) : 0,
        sanadiChain: Array.isArray(p.sanadi) ? [...p.sanadi] : [],
        isVirtual: Boolean(p.virtual),
        virtualMode: typeof p.virtual === 'string'
          ? (VIRTUAL_ALIAS_TO_CANON[p.virtual] || 'nitya_adhyahara')
          : (p.virtual ? 'nitya_adhyahara' : undefined),
        hasObservedSurface: Boolean(p.surface),
        isItiClause: p.clause === 'iti',
        isSubClauseTinanta: p.clause === 'sub',
        kriyaCandidates: [],
        selectedKriyaIdx: 0,
        candidates: [],
        selectedCandidateIdx: 0,
        ...basePos,
      });
    } else if (dn.kind === 'entity') {
      const surface = convertTextIn(p.surface || (p.virtual ? `[${p.stem || dn.id}]` : (p.stem || dn.id)), script);
      const norm = convertTextIn(p.norm || surface, script);
      const stem = convertTextIn(p.stem || surface, script);
      const linga = p.linga || 'm';
      const vacana = p.vacana !== undefined ? (VACANA_TO_IDX[String(p.vacana)] ?? 0) : 0;
      const vibhakti = p.vibhakti !== undefined ? (Number(p.vibhakti) - 1) : 0;

      // Hydrate real subanta candidates only when an observed surface was given; pure semantic nodes synthesize live via Vidyut!
      let candidates = [];
      if (p.surface && !p.virtual) {
        try {
          candidates = analyzeSubanta(surface) || [];
        } catch {
          candidates = [];
        }
      }
      let selectedCandidateIdx = candidates.findIndex(c =>
        c.stem === stem && c.linga === linga && c.vibhakti === vibhakti && c.vacana === vacana
      );
      if (selectedCandidateIdx < 0) {
        candidates.unshift({
          stem,
          linga,
          vibhakti,
          vacana,
          verified: true,
          source: 'dsl',
          label: `${stem} (${linga})`,
        });
        selectedCandidateIdx = 0;
      }

      nodes.push({
        id: dn.id,
        _dslId: dn.id,
        _dslMeta: p.meta ? { ...p.meta } : undefined,
        surface,
        norm,
        role: 'entity',
        isQuoted: !!p.quoted,
        isVirtual: Boolean(p.virtual),
        virtualMode: typeof p.virtual === 'string'
          ? (VIRTUAL_ALIAS_TO_CANON[p.virtual] || 'arthapatti')
          : (p.virtual ? 'arthapatti' : undefined),
        hasObservedSurface: Boolean(p.surface),
        userOverriddenMorph: p.override !== undefined ? !!p.override : true,
        candidates,
        selectedCandidateIdx,
        ...basePos,
      });
    } else {
      // avyaya
      const surface = convertTextIn(p.surface || p.norm || dn.id, script);
      const norm = convertTextIn(p.norm || surface, script);
      nodes.push({
        id: dn.id,
        _dslId: dn.id,
        _dslMeta: p.meta ? { ...p.meta } : undefined,
        surface,
        norm,
        role: 'avyaya',
        avyayaGloss: p.gloss || 'अव्ययम्',
        candidates: [],
        selectedCandidateIdx: 0,
        ...basePos,
      });
    }
  }

  const edges = doc.edges.map((de, idx) => {
    const ep = de.props || {};
    const relMeta = getRelationMeta(de.relation);
    const reason = ep.reason
      ? convertTextIn(ep.reason, script)
      : (ep.sutra ? `${relMeta.sa} (${ep.sutra})` : `DSL: ${de.relation}`);
    return {
      id: 'e_dsl_' + idx,
      sourceId: de.sourceId,
      targetId: de.targetId,
      relation: de.relation,
      isAbhihita: !!ep.abhihita,
      isSecondaryDag: !!ep.shared,
      source: ep.src || ep.source || 'override',
      subRelation: ep.sub ? String(ep.sub) : undefined,
      sutra: ep.sutra || undefined,
      reason,
      _dslMeta: ep.meta ? { ...ep.meta } : undefined,
    };
  });

  const rawText = convertTextIn(doc.meta?.text || '', script);
  return {
    rawText,
    primaryKriyaId,
    krtyaKartaVib: doc.meta?.krtya_karta_vib === 6 ? 5 : 2,
    nodes,
    edges,
    grammarWarnings: [],
    _dslMeta: Object.keys(customDocMeta).length ? customDocMeta : undefined,
    _hasSavedPositions: hasSavedPositions,
  };
}

export function importDslToGraphs(dslText) {
  const validation = validateVakyaDsl(dslText);
  if (!validation.ok) {
    return { ok: false, graphs: [], errors: validation.errors, warnings: validation.warnings };
  }
  const graphs = validation.docs.map(hydrateDocToGraph);
  return { ok: true, graphs, errors: [], warnings: validation.warnings };
}

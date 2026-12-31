/**
 * Global Sandhi & Viccheda Sūtra Finder Engine (Ac + Hal + Visarga · 71 Sūtras)
 * =============================================================================
 * Powers:
 *   1. Bilingual Cross-Track Search (Devanagari, IAST/ITRANS/Roman, English, Sūtra #,
 *      Anuvṛtti, Pratyāhāra, Varga letter transitions) + Rich Faceted Filters
 *      (Track, Context: Padānta / Internal Prakriyā / Samāsa, Operation Type, Adhyāya).
 *   2. Paste-to-Detect Sandhi & Reverse-Viccheda Analyzer:
 *      - Pasted "Word1 + Word2" -> runs Ac, Hal (Padānta & Internal), and Visarga forward.
 *      - Pasted compound / Kṛdanta / Samāsa / Vākya phrase -> generates candidate splits
 *        at every phonetic junction, FORWARD-VERIFIES every candidate through the exact
 *        Pāṇinian engines (zero false rules!), and ranks splits using lexical/Kośa scoring.
 */

import { AC_RULES, romanToDevaSimple, applyAcSandhi } from './ac_engine.js?v=20261230c';
import { HAL_RULES, PRATYAHARA_GLOSSARY, isHalExampleInternal, applyHalSandhi } from './hal_engine.js?v=20261230c';
import { VISARGA_RULES, applyVisargaSandhi } from './visarga_engine.js?v=20261230c';

const HALANT = '्';
const MATRA_TO_VOWEL = {
  'ा': 'आ', 'ि': 'इ', 'ी': 'ई', 'ु': 'उ', 'ू': 'ऊ',
  'ृ': 'ऋ', 'ॄ': 'ॠ', 'ॢ': 'ऌ', 'े': 'ए', 'ै': 'ऐ', 'ो': 'ओ', 'ौ': 'औ',
};
const VOWEL_TO_MATRA = {
  'अ': '', 'आ': 'ा', 'इ': 'ि', 'ई': 'ी', 'उ': 'ु', 'ऊ': 'ू',
  'ऋ': 'ृ', 'ॠ': 'ॄ', 'ऌ': 'ॢ', 'ए': 'े', 'ऐ': 'ै', 'ओ': 'ो', 'औ': 'ौ',
};
const ALL_CONS = new Set([
  'क','ख','ग','घ','ङ','च','छ','ज','झ','ञ','ट','ठ','ड','ढ','ण',
  'त','थ','द','ध','न','प','फ','ब','भ','म','य','र','ल','व','श','ष','स','ह',
]);
const IND_VOWELS = new Set(['अ','आ','इ','ई','उ','ऊ','ऋ','ॠ','ऌ','ए','ऐ','ओ','औ']);

// ---------------------------------------------------------------------------
// 1. DIACRITIC-INSENSITIVE & PHONETIC SKELETON NORMALIZERS
// ---------------------------------------------------------------------------
export function stripDiacritics(str) {
  return String(str || '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[’'ऽ]/g, "'")
    .toLowerCase();
}

export function phoneticSkeleton(str) {
  return stripDiacritics(str)
    .replace(/[^a-z0-9\u0900-\u097f]/g, '')
    .replace(/shh|sh/g, 's')
    .replace(/chh|ch/g, 'c')
    .replace(/aa/g, 'a')
    .replace(/ii/g, 'i')
    .replace(/uu/g, 'u');
}

// ---------------------------------------------------------------------------
// 2. UNIFIED 71-SŪTRA CATALOG WITH CONTEXT & OPERATION FACETS
// ---------------------------------------------------------------------------
const SAMASA_RULE_IDS = new Set([
  'guna', 'vrddhi', 'vrddhi_apavada', 'pararupa', 'dirgha', 'yan',
  'tuk_short', 'tuk_ang_mang', 'tuk_long',
  'jashtva_padanta', 'mo_raji', 'natva_oshadhi',
  'shcutva', 'shtutva', 'anunasika', 'cartva', 'latva',
  'udah_stha_stambhoh', 'purvasavarna_ha', 'chhatva',
  'utva_hash', 'rutva', 'ro_ri', 'visarga_satva', 'kupu_shatva',
]);

const BOTH_BOUNDARY_IDS = new Set([
  'yan', 'dirgha', 'guna', 'vrddhi',
  'kutva', 'ho_dhah', 'naho_dhah', 'vrashcadi_shatva', 'basho_bhash', 'sko_lopa',
  'shcutva', 'shtutva', 'toh_shi', 'cartva', 'latva', 'purvasavarna_ha',
]);

let _unifiedCache = null;

export function getUnifiedSandhiCatalog() {
  if (_unifiedCache) return _unifiedCache;

  const tagRule = (r, track) => {
    const adhyaya = (r.code.match(/^(\d+\.\d+)/) || ['', ''])[1];

    // Contexts: 'padanta' | 'internal' | 'samasa'
    const contexts = new Set();
    if (r.isInternal || r.id === 'ayadi') {
      contexts.add('internal');
    } else {
      contexts.add('padanta');
    }
    if (BOTH_BOUNDARY_IDS.has(r.id)) {
      contexts.add('padanta');
      contexts.add('internal');
    }
    if (SAMASA_RULE_IDS.has(r.id)) {
      contexts.add('samasa');
    }

    // Operation types: 'adesha' | 'agama' | 'lopa' | 'dvitva' | 'nishedha' | 'optional'
    const ops = new Set();
    if (r.eq?.blocked) {
      ops.add('nishedha');
    } else if (r.id === 'ngamut' || r.id === 'aco_rahabhyam_dve' || r.id === 'anaci_ca') {
      ops.add('dvitva');
      if (r.eq?.kind === 'augment') ops.add('agama');
    } else if (r.eq?.kind === 'augment') {
      ops.add('agama');
    } else if (/लोप/.test(r.sutra) || /लोप/.test(r.nameSa) || r.anuvritti?.some(a => /लोप/.test(a.word))) {
      ops.add('lopa');
    } else {
      ops.add('adesha');
    }

    const isOpt = Boolean(
      r.eq?.optional ||
      /\bवा\b|विभाषा|अन्यतरस्याम्|शाकल्यस्य/.test(r.sutra + ' ' + (r.anuvritti || []).map(a => a.word).join(' '))
    );
    if (isOpt) ops.add('optional');

    const rawText = [
      r.code, r.sutra, r.roman || '', r.nameSa || '', r.nameEn || '',
      r.formula || '', r.condition || '', r.mnemonic || '', r.trap || '',
      ...(r.padaccheda || []).map(p => `${p.sa} ${p.caseRole} ${p.gloss}`),
      ...(r.anuvritti || []).map(a => `${a.word} ${a.from} ${a.meaning}`),
      ...(r.examples || []).map(e => `${e.w1} ${e.w2} ${e.res} ${e.alt || ''} ${e.en}`),
    ].join(' ');

    return {
      track,
      rule: r,
      code: r.code,
      adhyaya,
      contexts,
      ops,
      searchRaw: rawText.toLowerCase(),
      searchAscii: stripDiacritics(rawText),
      searchSkel: phoneticSkeleton(rawText),
    };
  };

  _unifiedCache = [
    ...AC_RULES.map(r => tagRule(r, 'ac')),
    ...HAL_RULES.map(r => tagRule(r, 'hal')),
    ...VISARGA_RULES.map(r => tagRule(r, 'visarga')),
  ];
  return _unifiedCache;
}

/**
 * Bilingual search matcher usable both by the Global Finder AND by per-track search bars!
 */
export function ruleMatchesQuery(entryOrRule, rawQuery, trackHint = 'hal') {
  const q = String(rawQuery || '').trim();
  if (!q) return true;

  let entry = entryOrRule;
  if (!entry.searchRaw) {
    const cat = getUnifiedSandhiCatalog();
    entry = cat.find(x => x.rule.id === entryOrRule.id && (!trackHint || x.track === trackHint)) || cat[0];
  }

  const qLower = q.toLowerCase();
  if (entry.searchRaw.includes(qLower)) return true;

  const qAscii = stripDiacritics(q);
  if (qAscii && entry.searchAscii.includes(qAscii)) return true;

  // Convert Roman query tokens to Devanagari (so "coh kuh", "iko yan", "shashchoti", "manoratha" match Devanagari!)
  if (!/[\u0900-\u097F]/.test(q) && /[a-zA-Z]/.test(q)) {
    const devaFull = romanToDevaSimple(q);
    if (devaFull && entry.searchRaw.includes(devaFull.toLowerCase())) return true;
    const devaNoHalant = devaFull.replace(/्$/g, '');
    if (devaNoHalant.length >= 2 && entry.searchRaw.includes(devaNoHalant.toLowerCase())) return true;

    // Multi-word token check (e.g. "8.4 optional", "natva herb", "anusvara internal")
    const tokens = qAscii.split(/\s+/).filter(Boolean);
    if (tokens.length > 1) {
      const allHit = tokens.every(tok => {
        if (entry.searchAscii.includes(tok)) return true;
        const td = romanToDevaSimple(tok).replace(/्$/g, '');
        return td.length >= 1 && entry.searchRaw.includes(td);
      });
      if (allHit) return true;
    }

    const qSkel = phoneticSkeleton(q);
    if (qSkel.length >= 4 && entry.searchSkel.includes(qSkel)) return true;
  }

  // Also check Pratyahara letter expansion if user searched a single Pratyahara like "झल्" or "अट्"
  const prat = PRATYAHARA_GLOSSARY.find(p => p.sa === q || p.id === qLower);
  if (prat && entry.searchRaw.includes(prat.sa)) return true;

  return false;
}

// ---------------------------------------------------------------------------
// 3. LEXICAL / KOŚA SCORING (BUILTIN + LAZY BACKGROUND KOŚA LOADER)
// ---------------------------------------------------------------------------
const BUILTIN_COMMON_WORDS = new Set([
  // Upasargas & Particles
  'प्र','परा','अप','सम्','अनु','अव','निस्','निर्','निः','दुस्','दुर्','दुः','वि','आ','नि','अधि','अपि','अति','सु','उद्','उत्','अभि','प्रति','परि','उप',
  'मा','न','च','वा','इति','एव','अपि','अत्र','तत्र','यत्र','कुत्र','इह','सदा','तथा','यथा','पुनः','पुनर्','प्रातः','प्रातर्','अन्तः','अन्तर्','अतः','नमः','बहिः','आविः','चतुः','पुरः','भोः',
  // Pronouns & Numbers
  'सः','एषः','कः','तत्','तद्','एतत्','एतद्','यत्','यद्','किम्','अहम्','त्वम्','वयम्','तान्','तौ','ते','तस्मिन्','कस्मिन्','तस्मात्','तस्माद्','तस्मै','अस्मिन्','अमी','इमौ','एतौ',
  'एक','एकम्','षट्','षड्',
  // High-frequency stems & inflected padas
  'राम','रामः','रामम्','रामान्','राम्','शिव','शिवः','हरि','हरिः','हरिम्','हरी','हरीन्','हरे','विष्णु','विष्णुः','विष्णू','विष्णो','गुरु','गुरुः','कवि','कविः','मुनि','मुनिः','भानु','भानुः','शम्भु','शम्भुः','पितृ','पितॄन्',
  'देव','देवाः','महा','परम','सत्','सद्','सन्','चित्','आनन्द','आनन्दः','जगत्','वाक्','वाग्','वाच्','दिक्','दिग्','अच्','सुप्','मनः','मनस्','तपः','यशः','धनुः','आयुः','शरत्','शरद्','विपद्','सुहृद्','सम्राज्','राट्','राजम्','विश्','भगवन्त्','महान्त्','गच्छन्त्','पचन्त्',
  'ईशः','इन्द्रः','उदयः','उत्सवः','आलयः','अर्थी','ऋषिः','ओघः','औषधम्','ऐश्वर्यम्','आत्मा','अम्बरः','अन्तः','आचारः','आननः','इच्छा','ईक्षा','उक्तिः','ऊर्जा','एकता','ओदनम्','विद्या','आगतम्',
  'छाया','छेदः','चन्द्रः','जनः','टीका','डयनम्','नाथः','मासः','मयः','मयम्','मात्रम्','मुखम्','मुरारिः','कारः','परः','कालः','पन्नः','लयः','लासः','लीनः','लिखति','हरिः','हारः','हितम्','हीनः','शूरः','शीलः','श्रुत्वा','श्लोकः','स्थानम्','स्थितः','स्तम्भनम्',
  'रथः','वनम्','दा','वेदः','रोगः','रसः','गुणः','सन्देहः','कामः','फलम्','कर्म','करः','चयः','तापः','टङ्कारः','छलः','ते','षष्ठः','सन्तः','नाम्','नवतिः','नगरी',
  'अर्च्यः','अयम्','अस्ति','अस्मि','गच्छति','गच्छन्ति','आगच्छति','वद','वदन्ति','चर','चरति','क्रीडति','पठति','पश्यन्ति','शृण्वन्ति','शेते','रमते','रमन्ते','राजते','नमामि','वन्दे','करोषि','सीदति','त्रायस्व','जय',
  // Common roots & Krdanta/Tinanta suffixes
  'दुह्','दह्','दिह्','लिह्','गुह्','मुह्','स्निह्','द्रुह्','नह्','सन्नह्','उपानह्','मधुलिह्','बुध्','बोध्','युध्','वृध्','लभ्','भिद्','छिद्','पद्','शीर्','मुच्','युज्','त्यज्','पच्','सृज्','मृज्','तक्ष्','काष्ठतक्ष्','द्वेष्','पेष्','लेढ्','गम्','मन्','शम्','यशान्','आक्रम्','कर्','नर्','हर्','पूर्','पुष्प्','ग्रह्','रम्','प्रश्','पौ','नै','भो','गो','नौ',
  'तः','तम्','ता','त्वा','तुम्','ति','तिः','थः','धि','तव्यम्','अनम्','अकः','एन','नः','सि','स्यति','स्यते','ध्वम्','छादयति','छिदत्','एति','एधते','ऋच्छति','एजते','ओषति','ऊढः','ऊहिनी','ईरः',
  'दूर्वा','शिरीष','दर्भ','बदरी',
]);

let _lazyKoshPromise = null;
let _lazyKoshSet = null;

export function loadLazyKoshSet() {
  if (_lazyKoshSet) return Promise.resolve(_lazyKoshSet);
  if (_lazyKoshPromise) return _lazyKoshPromise;

  _lazyKoshPromise = (async () => {
    const set = new Set(BUILTIN_COMMON_WORDS);
    try {
      if (typeof fetch === 'function') {
        const [skRes, dkRes] = await Promise.allSettled([
          fetch('../panini/data/shabda_kosh.json'),
          fetch('../panini/data/dhatu_kosh.json'),
        ]);
        if (skRes.status === 'fulfilled' && skRes.value.ok) {
          const sk = await skRes.value.json();
          const list = Array.isArray(sk) ? sk : (sk.words || sk.data || []);
          const addStem = raw => {
            const t = String(raw || '').trim();
            if (!t) return;
            if (countAksharas(t) >= 2 || t.endsWith(HALANT) || t.endsWith('ः')) {
              set.add(t);
              if (!t.endsWith(HALANT) && !t.endsWith('ः')) {
                set.add(t + 'ः');
                set.add(t + 'म्');
              }
            }
          };
          for (const item of list) {
            if (item && item.w) addStem(item.w);
            if (item && item.syn) {
              for (const s of String(item.syn).split(',')) addStem(s);
            }
          }
        }
        if (dkRes.status === 'fulfilled' && dkRes.value.ok) {
          const dk = await dkRes.value.json();
          const list = Array.isArray(dk) ? dk : (dk.dhatus || dk.data || []);
          for (const d of list) {
            const clean = d && (d.r || d.clean || d.dhatu || d.d);
            if (clean) {
              const t = String(clean).trim();
              // Avoid 1-akshara vowel-initial dhatus like अन् / अस् / इष् polluting padanta noun splits (e.g. राम + अन्)
              if (IND_VOWELS.has(t[0]) && countAksharas(t) <= 1) continue;
              set.add(t);
              if (!t.endsWith(HALANT)) set.add(t + HALANT);
            }
          }
        }
      }
    } catch (_) {
      // Offline or Node environment: BUILTIN_COMMON_WORDS works seamlessly!
    }
    _lazyKoshSet = set;
    return set;
  })();
  return _lazyKoshPromise;
}

function countAksharas(s) {
  let c = 0;
  for (let i = 0; i < s.length; i++) {
    const ch = s[i];
    if (IND_VOWELS.has(ch)) c++;
    else if (ALL_CONS.has(ch) && s[i + 1] !== HALANT) c++;
  }
  return c;
}

function isKnownSanskritPiece(piece, koshSet = BUILTIN_COMMON_WORDS) {
  if (!piece) return false;
  if (koshSet.has(piece) || BUILTIN_COMMON_WORDS.has(piece)) return true;
  // Strip trailing visarga / anusvara / halant / common vibhakti endings to check stem in koshSet
  const stripped = piece.replace(/[ःं]$/, '');
  if (stripped.length >= 2 && countAksharas(stripped) >= 2 && (koshSet.has(stripped) || BUILTIN_COMMON_WORDS.has(stripped))) return true;
  const noHal = piece.replace(/्$/, '');
  if (noHal.length >= 2 && countAksharas(noHal) >= 2 && (koshSet.has(noHal) || BUILTIN_COMMON_WORDS.has(noHal))) return true;
  for (const suf of ['स्य','ाय','ात्','ेन','े','ेषु','ानाम्','ैः','ाः','ान्','म्','ः','ति','ते','न्ति','न्ते','वान्','वती']) {
    if (piece.endsWith(suf) && piece.length > suf.length + 1) {
      const stem = piece.slice(0, -suf.length);
      if (countAksharas(stem) >= 2 && koshSet.has(stem)) return true;
    }
  }
  return false;
}

// ---------------------------------------------------------------------------
// 4. FORWARD VERIFIER HELPERS (RUN CANDIDATE SPLIT THROUGH EXACT ENGINES!)
// ---------------------------------------------------------------------------
function normalizeJoinCompare(s) {
  return String(s || '').replace(/\s+/g, ' ').trim();
}

function verifyCandidateForward(w1, w2, targetWord, track, opts = {}) {
  const targetNorm = normalizeJoinCompare(targetWord);
  const targetCompact = targetNorm.replace(/\s+/g, '');

  if (track === 'ac') {
    for (const isUpa of [false, true]) {
      const res = applyAcSandhi(w1, w2, { isPadanta: opts.isPadanta !== false, isUpasargaDhatu: isUpa });
      if (!res || !res.ok) continue;
      const primaryForms = String(res.result).split('/').map(x => normalizeJoinCompare(x));
      const altMatch = (res.alternates || []).find(a => {
        const af = normalizeJoinCompare(a.form);
        return af === targetNorm || af.replace(/\s+/g, '') === targetCompact;
      });
      const primaryMatched = primaryForms.some(f => f === targetNorm || f.replace(/\s+/g, '') === targetCompact);
      if (primaryMatched || altMatch) {
        const cat = getUnifiedSandhiCatalog();
        const ruleIds = [res.ruleId];
        const rules = [];
        const entry = cat.find(e => e.track === 'ac' && e.rule.id === res.ruleId);
        if (entry) rules.push(entry.rule);
        const steps = [{ code: res.rule?.code || '', name: res.sutra || '', note: res.why || res.formula || '' }];
        if (altMatch && /८\.३\.१९|8\.3\.19|शाकल्य/.test(altMatch.sutra || '')) {
          const shak = cat.find(e => e.track === 'ac' && e.code === '8.3.19');
          if (shak && !rules.includes(shak.rule)) {
            ruleIds.push(shak.rule.id);
            rules.push(shak.rule);
            steps.push({ code: '8.3.19', name: altMatch.sutra, note: altMatch.note || '' });
          }
        }
        return {
          track: 'ac',
          trackLabel: 'अच् Ac-Sandhi',
          w1, w2,
          result: targetWord,
          isPadanta: opts.isPadanta !== false,
          ruleIds,
          rules,
          steps,
          formula: rules.map(r => `${r.code} ${r.sutra.split('(')[0].trim()}`).join(' → ') || res.formula || '',
        };
      }
    }
  } else if (track === 'hal') {
    const isPad = opts.isPadanta !== false;
    const res = applyHalSandhi(w1, w2, { isPadanta: isPad, preferOptional: true });
    if (res && res.ok && res.steps?.[0]?.ruleId !== 'none') {
      const forms = [res.result, ...(res.alternates || []).map(a => a.form)].map(normalizeJoinCompare);
      if (forms.some(f => f === targetNorm || f.replace(/\s+/g, '') === targetCompact)) {
        const cat = getUnifiedSandhiCatalog();
        const stepIds = [...new Set((res.steps || []).map(s => s.ruleId).filter(id => id && id !== 'none'))];
        if (!stepIds.includes(res.ruleId) && res.ruleId) stepIds.push(res.ruleId);
        const rules = stepIds.map(id => cat.find(e => e.track === 'hal' && e.rule.id === id)?.rule).filter(Boolean);
        return {
          track: 'hal',
          trackLabel: isPad ? 'हल् Hal (Padānta)' : 'हल् Hal (Internal / Prakriyā)',
          w1, w2,
          result: targetWord,
          isPadanta: isPad,
          ruleIds: stepIds,
          rules,
          steps: res.steps || [],
          formula: rules.map(r => `${r.code} ${r.sutra.split('(')[0].trim()}`).join(' → '),
        };
      }
    }
  } else if (track === 'visarga') {
    const res = applyVisargaSandhi(w1, w2, { preferAssimilation: true });
    if (res && res.ok) {
      const forms = [res.result, ...(res.alternates || []).map(a => a.form)].map(normalizeJoinCompare);
      if (forms.some(f => f === targetNorm || f.replace(/\s+/g, '') === targetCompact)) {
        const cat = getUnifiedSandhiCatalog();
        const stepIds = [...new Set((res.steps || []).map(s => s.ruleId).filter(Boolean))];
        if (!stepIds.includes(res.ruleId) && res.ruleId) stepIds.push(res.ruleId);
        // Also link 8.4.40 / 8.4.41 from Hal if Visarga cascaded into Ścutva / Ṣṭutva!
        const rules = [];
        for (const s of (res.steps || [])) {
          const vHit = cat.find(e => e.track === 'visarga' && (e.rule.id === s.ruleId || e.code === s.code));
          if (vHit && !rules.includes(vHit.rule)) rules.push(vHit.rule);
          const hHit = cat.find(e => e.track === 'hal' && e.code === s.code);
          if (hHit && !rules.includes(hHit.rule)) rules.push(hHit.rule);
        }
        if (!rules.length) {
          const mainR = cat.find(e => e.track === 'visarga' && e.rule.id === res.ruleId);
          if (mainR) rules.push(mainR.rule);
        }
        return {
          track: 'visarga',
          trackLabel: 'विसर्ग Visarga-Sandhi',
          w1, w2,
          result: targetWord,
          isPadanta: true,
          ruleIds: stepIds,
          rules,
          steps: res.steps || [],
          formula: (res.steps || []).map(s => `${s.code} ${s.name.split('(')[0].trim()}`).join(' → '),
        };
      }
    }
  }
  return null;
}

// ---------------------------------------------------------------------------
// 5. REVERSE-VICCHEDA CANDIDATE GENERATOR FOR ANY SANSKRIT WORD
// ---------------------------------------------------------------------------
function attachVowelToPrefix(prefix, vowel) {
  if (!prefix) return vowel;
  const last = prefix[prefix.length - 1];
  if (ALL_CONS.has(last)) {
    return prefix + VOWEL_TO_MATRA[vowel];
  }
  return prefix + vowel;
}

export function detectWordViccheda(rawWord, koshSet = BUILTIN_COMMON_WORDS) {
  const word = String(rawWord || '').trim().replace(/[।॥,.;!?]+$/g, '').trim();
  if (!word || word.length < 2) return [];

  const candidates = []; // { w1, w2, track, isPadanta, exactExampleBoost }
  const seenCand = new Set();
  const addCand = (w1, w2, track, isPadanta = true, exactBoost = 0) => {
    if (!w1 || !w2) return;
    const k = `${track}|${isPadanta ? 1 : 0}|${w1}|${w2}`;
    if (seenCand.has(k)) return;
    seenCand.add(k);
    candidates.push({ w1, w2, track, isPadanta, exactBoost });
  };

  // A. Check exact built-in example matches across all 71 rules first!
  const cat = getUnifiedSandhiCatalog();
  for (const entry of cat) {
    for (const ex of (entry.rule.examples || [])) {
      const resClean = ex.res.replace(/[।॥]/g, '').trim();
      const altClean = (ex.alt || '').replace(/[।॥]/g, '').trim();
      const resForms = resClean.split('/').map(s => s.trim());
      if (resForms.includes(word) || (altClean && altClean === word) || resClean.replace(/\s+/g, '') === word) {
        const isInt = entry.track === 'hal' ? isHalExampleInternal(entry.rule, ex) : (entry.rule.id === 'ayadi');
        addCand(ex.w1, ex.w2, entry.track, !isInt, 50);
      }
    }
  }

  // B. Scan every character index i of `word` for Ac, Visarga & Hal junctions!
  const n = word.length;
  for (let i = 0; i < n; i++) {
    const ch = word[i];
    const next = word[i + 1] || '';
    const next2 = word[i + 2] || '';

    // --- 1. AC & VISARGA VOWEL / GLIDE JUNCTIONS ---
    // Pūrvarūpa & Visarga-Utva before short अ: "ेऽ" / "ोऽ"
    if ((ch === 'े' || ch === 'ो') && next === 'ऽ') {
      const leftStem = word.slice(0, i);
      const rightRest = 'अ' + word.slice(i + 2);
      addCand(leftStem + ch, rightRest, 'ac', true);
      if (ch === 'ो') {
        addCand(leftStem + 'ः', rightRest, 'visarga', true);
      }
    }

    // Long mātrās: ा, ी, ू, ॄ -> Savarṇa Dīrgha (6.1.101) & रो रि (8.3.14)
    if (ch === 'ा' && i >= 1 && i < n - 1) {
      const p = word.slice(0, i);
      const r = word.slice(i + 1);
      for (const v1 of ['अ', 'आ']) {
        for (const v2 of ['आ', 'अ']) {
          addCand(attachVowelToPrefix(p, v1), v2 + r, 'ac', true);
        }
      }
      // आर् -> अ/आ + ऋ (6.1.91 प्रार्च्छति, सुखार्तः)
      if (next === 'र' && next2 === HALANT && word[i + 3]) {
        const afterR = word.slice(i + 3);
        addCand(attachVowelToPrefix(p, 'अ'), 'ऋ' + afterR, 'ac', true);
        addCand(attachVowelToPrefix(p, 'आ'), 'ऋ' + afterR, 'ac', true);
      }
    }
    if (ch === 'ी' && i >= 1 && i < n - 1) {
      const p = word.slice(0, i);
      const r = word.slice(i + 1);
      for (const v1 of ['इ', 'ई']) {
        for (const v2 of ['इ', 'ई']) {
          addCand(attachVowelToPrefix(p, v1), v2 + r, 'ac', true);
        }
      }
      // ई + र -> 8.3.14 रो रि (नीरोगः -> निः/निर् + रोगः)
      if (next === 'र') {
        addCand(attachVowelToPrefix(p, 'इ') + 'ः', r, 'visarga', true);
        addCand(attachVowelToPrefix(p, 'इ') + 'र्', r, 'visarga', true);
      }
    }
    if (ch === 'ू' && i >= 1 && i < n - 1) {
      const p = word.slice(0, i);
      const r = word.slice(i + 1);
      for (const v1 of ['उ', 'ऊ']) {
        for (const v2 of ['उ', 'ऊ']) {
          addCand(attachVowelToPrefix(p, v1), v2 + r, 'ac', true);
        }
      }
      if (next === 'र') {
        addCand(attachVowelToPrefix(p, 'उ') + 'ः', r, 'visarga', true);
        addCand(attachVowelToPrefix(p, 'उ') + 'र्', r, 'visarga', true);
      }
    }
    if (ch === 'ॄ' && i >= 1 && i < n - 1) {
      const p = word.slice(0, i);
      const r = word.slice(i + 1);
      addCand(attachVowelToPrefix(p, 'ऋ'), 'ऋ' + r, 'ac', true);
    }

    // Guṇa / Pararūpa: े (ए)
    if (ch === 'े' && next !== 'ऽ' && i >= 1 && i < n - 1) {
      const p = word.slice(0, i);
      const r = word.slice(i + 1);
      for (const v1 of ['अ', 'आ']) {
        for (const v2 of ['इ', 'ई']) {
          addCand(attachVowelToPrefix(p, v1), v2 + r, 'ac', true);
        }
      }
      addCand(attachVowelToPrefix(p, 'अ'), 'ए' + r, 'ac', true);
    }

    // Guṇa / Pararūpa / Visarga Utva (6.1.114): ो (ओ)
    if (ch === 'ो' && next !== 'ऽ' && i >= 1 && i < n - 1) {
      const p = word.slice(0, i);
      const r = word.slice(i + 1);
      for (const v1 of ['अ', 'आ']) {
        for (const v2 of ['उ', 'ऊ']) {
          addCand(attachVowelToPrefix(p, v1), v2 + r, 'ac', true);
        }
      }
      addCand(attachVowelToPrefix(p, 'अ'), 'ओ' + r, 'ac', true);
      // Visarga Utva before हश्: मनोरथः -> मनः + रथः, तपोवनम् -> तपः + वनम्
      addCand(attachVowelToPrefix(p, 'अ') + 'ः', r, 'visarga', true);
    }

    // Vṛddhi: ै (ऐ) & ौ (औ)
    if (ch === 'ै' && i >= 1 && i < n - 1) {
      const p = word.slice(0, i);
      const r = word.slice(i + 1);
      for (const v1 of ['अ', 'आ']) {
        for (const v2 of ['ए', 'ऐ', 'ई']) {
          addCand(attachVowelToPrefix(p, v1), v2 + r, 'ac', true);
        }
      }
    }
    if (ch === 'ौ' && i >= 1 && i < n - 1) {
      const p = word.slice(0, i);
      const r = word.slice(i + 1);
      for (const v1 of ['अ', 'आ']) {
        for (const v2 of ['ओ', 'औ', 'ऊ']) {
          addCand(attachVowelToPrefix(p, v1), v2 + r, 'ac', true);
        }
      }
    }

    // Guṇa अर् (देवर्षिः -> देव + ऋषिः) & Visarga र् before consonant (आयुर्वेदः -> आयुः + वेदः)
    if (ch === 'र' && next === HALANT && i >= 1 && word[i + 2]) {
      const beforeR = word.slice(0, i);
      const afterR = word.slice(i + 2);
      const prevCh = word[i - 1];
      if (ALL_CONS.has(prevCh)) {
        addCand(beforeR, 'ऋ' + afterR, 'ac', true);
        addCand(beforeR + 'ा', 'ऋ' + afterR, 'ac', true);
      }
      addCand(beforeR + 'ः', afterR, 'visarga', true);
    }

    // Visarga र् before vowel: मुनिरिति -> मुनिः + इति, गुरुरस्ति -> गुरुः + अस्ति, पुनरपि -> पुनः + अपि
    if (ch === 'र' && next !== HALANT && i >= 2) {
      const beforeR = word.slice(0, i);
      let v2 = 'अ';
      let restAfterV = word.slice(i + 1);
      if (MATRA_TO_VOWEL[next]) {
        v2 = MATRA_TO_VOWEL[next];
        restAfterV = word.slice(i + 2);
      }
      if (restAfterV.length >= 1) {
        addCand(beforeR + 'ः', v2 + restAfterV, 'visarga', true);
      }
    }

    // Yaṇ Sandhi (6.1.77): C + ् + (य/व/र/ल) + vowel -> (C + इ/ई/उ/ऊ/ऋ) + vowel...
    // Note: त् + र is written त+्+र in Unicode!
    if (ch === HALANT && i >= 1 && (next === 'य' || next === 'व' || next === 'र' || next === 'ल')) {
      const prefixCons = word.slice(0, i); // ends in consonant
      const afterGlideIdx = i + 2;
      const mCh = word[afterGlideIdx] || '';
      if (mCh !== HALANT) {
        let v2 = 'अ';
        let tail = word.slice(afterGlideIdx);
        if (MATRA_TO_VOWEL[mCh]) {
          v2 = MATRA_TO_VOWEL[mCh];
          tail = word.slice(afterGlideIdx + 1);
        }
        const ikMap = { 'य': ['इ', 'ई'], 'व': ['उ', 'ऊ'], 'र': ['ऋ'], 'ल': ['ऌ'] };
        for (const ikV of (ikMap[next] || [])) {
          addCand(attachVowelToPrefix(prefixCons, ikV), v2 + tail, 'ac', true);
        }
      }
    }

    // Ayādi Sandhi (6.1.78): अय/अव/आय/आव + vowel -> (ए/ओ/ऐ/औ) + vowel (e.g. नयनम्, भवति, नायकः, पावकः)
    if ((ch === 'य' || ch === 'व') && next !== HALANT && i >= 1) {
      let v2 = 'अ';
      let tail = word.slice(i + 1);
      if (MATRA_TO_VOWEL[next]) {
        v2 = MATRA_TO_VOWEL[next];
        tail = word.slice(i + 2);
      }
      const prevCh = word[i - 1];
      if (prevCh === 'ा' && i >= 2) {
        const stem = word.slice(0, i - 1);
        addCand(attachVowelToPrefix(stem, ch === 'य' ? 'ऐ' : 'औ'), v2 + tail, 'ac', false);
      } else if (ALL_CONS.has(prevCh)) {
        const stem = word.slice(0, i);
        addCand(attachVowelToPrefix(stem, ch === 'य' ? 'ए' : 'ओ'), v2 + tail, 'ac', false);
      }
    }

    // --- 2. HAL & VISARGA CONSONANT JUNCTIONS ---
    // Cluster C1 + ् + C2 starting at index i
    if (ALL_CONS.has(ch) && next === HALANT && ALL_CONS.has(next2)) {
      const pre = word.slice(0, i);
      const rightFromC2 = word.slice(i + 2); // starts with C2

      // (a) च्छ -> Tuk-Āgama (6.1.73–76) OR Chhatva (8.4.63: त्/द् + श...)
      if (ch === 'च' && next2 === 'छ') {
        if (pre.length >= 1) {
          addCand(pre, rightFromC2, 'hal', true);
          addCand(pre, rightFromC2, 'hal', false);
        }
        const shRight = 'श' + word.slice(i + 3);
        addCand(pre + 'त्', shRight, 'hal', true);
        addCand(pre + 'द्', shRight, 'hal', true);
      }

      // (b) ञ्छ -> 8.3.31 शि तुक् (सन् + शम्भुः = सञ्छम्भुः)
      if (ch === 'ञ' && next2 === 'छ' && pre.length >= 1) {
        addCand(pre + 'न्', 'श' + word.slice(i + 3), 'hal', true);
      }

      // (c) क्छ / ट्छ / प्छ -> 8.4.63 (वाक् + शूरः = वाक्छूरः)
      if ((ch === 'क' || ch === 'ट' || ch === 'प') && next2 === 'छ' && pre.length >= 1) {
        addCand(pre + ch + HALANT, 'श' + word.slice(i + 3), 'hal', true);
      }

      // (d) श्च / श्छ / ष्ट / ष्ठ / स्त / स्थ / ष्क / ष्प / स्क -> Visarga 8.3.34/40/41 OR Hal 8.3.7 / 8.4.40 / 8.4.41 / 8.2.36 / 8.2.29
      if ((ch === 'श' || ch === 'ष' || ch === 'स') && pre.length >= 1) {
        if (pre.endsWith('ं')) {
          addCand(pre.slice(0, -1) + 'न्', rightFromC2, 'hal', true);
        } else {
          addCand(pre + 'ः', rightFromC2, 'visarga', true);
        }
        if (ch === 'श' && next2 === 'श') addCand(pre + 'स्', rightFromC2, 'hal', true);
        if (ch === 'ष' && next2 === 'ष') addCand(pre + 'स्', rightFromC2, 'hal', true);
        if (ch === 'ष' && (next2 === 'ट' || next2 === 'ठ')) {
          const tRight = (next2 === 'ट' ? 'त' : 'थ') + word.slice(i + 3);
          addCand(pre + 'ष्', tRight, 'hal', false);
          addCand(pre + 'ज्', tRight, 'hal', false);
          addCand(pre + 'क्ष्', tRight, 'hal', false);
        }
        if (ch === 'ष' && next2 === 'ण') {
          addCand(pre + 'ष्', 'न' + word.slice(i + 3), 'hal', false);
        }
        if (ch === 'क' && next2 === 'ष') {
          // क्ष -> 8.2.41 षढोः कः सि
          addCand(pre + 'ष्', 'स' + word.slice(i + 3), 'hal', false);
          addCand(pre + 'ढ्', 'स' + word.slice(i + 3), 'hal', false);
        }
      }
      if (ch === 'क' && next2 === 'ष' && pre.length >= 1) {
        addCand(pre + 'ष्', 'स' + word.slice(i + 3), 'hal', false);
        addCand(pre + 'ढ्', 'स' + word.slice(i + 3), 'hal', false);
      }

      // (e) Ścutva & Ṣṭutva clusters: च्च, ज्ज, ञ्जय, ट्ट, ड्ड, ण्ढ
      if ((ch === 'च' || ch === 'ज') && (next2 === 'च' || next2 === 'छ' || next2 === 'ज' || next2 === 'झ') && pre.length >= 1) {
        addCand(pre + 'त्', rightFromC2, 'hal', true);
        addCand(pre + 'द्', rightFromC2, 'hal', true);
      }
      if (ch === 'ज' && next2 === 'ञ' && pre.length >= 1) {
        // यज्ञः -> यज् + नः
        addCand(pre + 'ज्', 'न' + word.slice(i + 3), 'hal', false);
      }
      if (ch === 'ञ' && (next2 === 'च' || next2 === 'ज') && pre.length >= 1) {
        addCand(pre + 'न्', rightFromC2, 'hal', true);
        addCand(pre + 'म्', rightFromC2, 'hal', true);
        addCand(pre + 'ं', rightFromC2, 'hal', false);
      }
      if ((ch === 'ट' || ch === 'ड') && (next2 === 'ट' || next2 === 'ठ' || next2 === 'ड' || next2 === 'ढ') && pre.length >= 1) {
        addCand(pre + 'त्', rightFromC2, 'hal', true);
        addCand(pre + 'द्', rightFromC2, 'hal', true);
      }

      // (f) Pūrvasavarṇa 8.4.62 (ग्घ, ज्झ, ड्ढ, द्ध, ब्भ) & 8.4.47 अनचि च
      const p4Map = { 'ग': ['घ', 'क', 'ग'], 'ज': ['झ', 'च', 'ज'], 'ड': ['ढ', 'ट', 'ड'], 'द': ['ध', 'त', 'द'], 'ब': ['भ', 'प', 'ब'] };
      if (p4Map[ch] && next2 === p4Map[ch][0] && pre.length >= 1) {
        const hRight = 'ह' + word.slice(i + 3);
        addCand(pre + p4Map[ch][1] + HALANT, hRight, 'hal', true);
        addCand(pre + p4Map[ch][2] + HALANT, hRight, 'hal', true);
        addCand(pre + p4Map[ch][0] + HALANT, rightFromC2, 'hal', false);
        if (ch === 'द' && word[i + 3] === HALANT && (word[i + 4] === 'य' || word[i + 4] === 'व')) {
          addCand(pre + 'ध्', word.slice(i + 4), 'hal', false);
        }
      }

      // (f2) Internal 8.2.40 + 8.4.53 + 8.2.31–34 (ग्ध, ज्ध, ड्ध, द्ध, ब्ध, ड्ढ: दुग्धम्, दग्धः, मुग्धः, लब्धः, बुद्धः, नद्धः)
      if (p4Map[ch] && (next2 === 'ध' || next2 === 'ढ') && pre.length >= 1) {
        const tRight = 'त' + word.slice(i + 3);
        const thRight = 'थ' + word.slice(i + 3);
        addCand(pre + p4Map[ch][0] + HALANT, rightFromC2, 'hal', false);
        addCand(pre + p4Map[ch][0] + HALANT, tRight, 'hal', false);
        addCand(pre + p4Map[ch][0] + HALANT, thRight, 'hal', false);
        if (ch === 'ग' || ch === 'द' || ch === 'ड') {
          addCand(pre + 'ह्', tRight, 'hal', false);
          addCand(pre + 'ह्', thRight, 'hal', false);
          // Also try Guṇa-reverted root vowel (दोग्धि -> दुह् + ति, बोद्धुम् -> बुध् + तुम्)
          const gunaRev = pre.replace(/ो$/, 'ु').replace(/े$/, 'ि');
          if (gunaRev !== pre) {
            addCand(gunaRev + 'ह्', 'त' + word.slice(i + 3), 'hal', false);
            addCand(gunaRev + p4Map[ch][0] + HALANT, 'त' + word.slice(i + 3), 'hal', false);
          }
        }
      }

      // (g) Padānta Jaśtva 8.2.39 before consonant (दिग्गजः, षड्दर्शनम्, वाग्देवी, सद्धर्मः)
      if (p4Map[ch] && pre.length >= 1) {
        addCand(pre + p4Map[ch][1] + HALANT, rightFromC2, 'hal', true);
        addCand(pre + ch + HALANT, rightFromC2, 'hal', true);
      }

      // (h) Cartva 8.4.55 & Kutva 8.2.30 & 8.4.61 (क्त, त्क, त्प, त्स, उत्थ, उत्तम्भ)
      if (ch === 'क' && (next2 === 'त' || next2 === 'थ') && pre.length >= 1) {
        addCand(pre + 'च्', rightFromC2, 'hal', false);
        addCand(pre + 'ज्', rightFromC2, 'hal', false);
      }
      if (ch === 'त' && pre.length >= 1) {
        addCand(pre + 'द्', rightFromC2, 'hal', true);
        addCand(pre + 'त्', rightFromC2, 'hal', true);
        if (pre[0] === 'भ' && next2 === 'स') {
          // भोत्स्यति -> बोध् + स्यति (8.2.37)
          addCand('ब' + pre.slice(1) + 'ध्', rightFromC2, 'hal', false);
        }
        if (pre === 'उ' && (next2 === 'थ' || rightFromC2.startsWith('तम्भ'))) {
          addCand('उद्', 'स्' + rightFromC2, 'hal', true);
        }
      }
      if (ch === 'प' && next2 === 'स' && pre.length >= 1) {
        addCand(pre + 'भ्', rightFromC2, 'hal', false);
      }

      // (i) Latva 8.4.60 (ल्ल् / ँल्ल्)
      if (ch === 'ल' && next2 === 'ल' && pre.length >= 1) {
        if (pre.endsWith('ँ')) {
          addCand(pre.slice(0, -1) + 'न्', rightFromC2, 'hal', true);
        } else {
          addCand(pre + 'त्', rightFromC2, 'hal', true);
          addCand(pre + 'द्', rightFromC2, 'hal', true);
        }
      }

      // (j) Anunāsika 8.4.45 & Parasavarṇa 8.4.58/59 & Niṣṭhā 8.2.42 & 8.3.32 ङमुट्
      const nasToStop = { 'ङ': 'क', 'ञ': 'च', 'ण': 'ट', 'न': 'त', 'म': 'प' };
      if (nasToStop[ch] && pre.length >= 1) {
        // 8.4.45 before nasal (वाङ्मयः, जगन्नाथः, षण्मासः, तन्मात्रम्, षण्णाम्)
        if (nasToStop[next2]) {
          addCand(pre + nasToStop[ch] + HALANT, rightFromC2, 'hal', true);
          if (ch === 'न') addCand(pre + 'द्', rightFromC2, 'hal', true);
          if (ch === 'ण' && next2 === 'ण') {
            addCand(pre + 'ट्', 'न' + word.slice(i + 3), 'hal', true); // षण्णाम् -> षट् + नाम्
          }
          // 8.2.42 भिन्नः -> भिद् + तः
          if (ch === 'न' && next2 === 'न') {
            addCand(pre + 'द्', 'त' + word.slice(i + 3), 'hal', false);
          }
          // 8.3.32 ङमुट् doubling before vowel (तस्मिन्निति, प्रत्यङ्ङात्मा, सुगण्णीशः)
          if (ch === next2 && word[i + 3] !== HALANT) {
            let v2 = 'अ';
            let tail = word.slice(i + 3);
            if (MATRA_TO_VOWEL[word[i + 3]]) {
              v2 = MATRA_TO_VOWEL[word[i + 3]];
              tail = word.slice(i + 4);
            }
            addCand(pre + ch + HALANT, v2 + tail, 'hal', true);
          }
        }
        // 8.4.58 / 8.4.59 + 8.3.23 / 8.3.24 (सङ्कल्पः, शङ्करः, गन्तव्यम्, सन्तोषः, शान्तः)
        addCand(pre + 'म्', rightFromC2, 'hal', true);
        addCand(pre + 'म्', rightFromC2, 'hal', false);
        addCand(pre + 'न्', rightFromC2, 'hal', false);
        addCand(pre + 'ं', rightFromC2, 'hal', false);
      }

      // (k) 8.2.42 शीर्णः -> शीर् + तः (र्ण)
      if (ch === 'र' && next2 === 'ण' && pre.length >= 1) {
        addCand(pre + 'र्', 'त' + word.slice(i + 3), 'hal', false);
        addCand(pre + 'र्', 'न' + word.slice(i + 3), 'hal', false);
      }
    }

    // (l) Padānta Jaśtva 8.2.39 (& 8.2.30) BEFORE A VOWEL! (वागीशः, दिगम्बरः, जगदीशः, षडाननः, सुबन्तः, सदाचारः)
    const jashTo1st = { 'ग': ['क', 'च'], 'ज': ['च'], 'ड': ['ट'], 'द': ['त'], 'ब': ['प'] };
    if (jashTo1st[ch] && next !== HALANT && i >= 1) {
      const pre = word.slice(0, i);
      let v2 = 'अ';
      let tail = word.slice(i + 1);
      if (MATRA_TO_VOWEL[next]) {
        v2 = MATRA_TO_VOWEL[next];
        tail = word.slice(i + 2);
      }
      if (tail.length >= 1) {
        for (const c1 of jashTo1st[ch]) {
          addCand(pre + c1 + HALANT, v2 + tail, 'hal', true);
        }
      }
    }

    // (m) Internal Anusvāra before श/ष/स/ह (8.3.24 यशांसि -> यशान् + सि)
    if (ch === 'ं' && (next === 'श' || next === 'ष' || next === 'स' || next === 'ह') && i >= 1) {
      const pre = word.slice(0, i);
      const right = word.slice(i + 1);
      addCand(pre + 'न्', right, 'hal', false);
      addCand(pre + 'म्', right, 'hal', false);
    }

    // (n) Internal / Compound Natva (8.4.1 / 8.4.2 / 8.4.6: रामेण, पुष्पेण, करणम्, ग्रहणम्, दूर्वावणम्)
    if (ch === 'ण' && next !== HALANT && i >= 2) {
      if (word.endsWith('वणम्') && i === word.length - 3) {
        addCand(word.slice(0, i - 1), 'वनम्', 'hal', true);
      }
      const pre = word.slice(0, i);
      if (/[रषृॄ]/.test(pre)) {
        let vBeforeN = 'अ';
        let stemBeforeV = pre;
        const lastPre = pre[pre.length - 1];
        if (MATRA_TO_VOWEL[lastPre]) {
          vBeforeN = MATRA_TO_VOWEL[lastPre];
          stemBeforeV = pre.slice(0, -1);
        }
        if (stemBeforeV.length >= 1 && ALL_CONS.has(stemBeforeV[stemBeforeV.length - 1])) {
          const nSuffix = vBeforeN + 'न' + word.slice(i + 1);
          addCand(stemBeforeV + HALANT, nSuffix, 'hal', false);
        }
      }
    }

    // (o) 8.2.31 लीढः / गूढः (ीढ / ूढ -> लिह्/गुह् + तः)
    if (ch === 'ढ' && i >= 2 && (word[i - 1] === 'ी' || word[i - 1] === 'ू')) {
      const shortMatra = word[i - 1] === 'ी' ? 'ि' : 'ु';
      const base = word.slice(0, i - 1) + shortMatra;
      addCand(base + 'ह्', 'त' + word.slice(i + 1), 'hal', false);
    }
  }

  // C. Forward-Verify EVERY candidate through the deterministic engines & score!
  const verified = [];
  const seenOut = new Set();
  for (const c of candidates) {
    const hit = verifyCandidateForward(c.w1, c.w2, word, c.track, { isPadanta: c.isPadanta });
    if (!hit) continue;
    const dedupKey = `${hit.track}|${hit.w1}|${hit.w2}`;
    if (seenOut.has(dedupKey)) continue;
    seenOut.add(dedupKey);

    const k1 = isKnownSanskritPiece(c.w1, koshSet);
    const k2 = isKnownSanskritPiece(c.w2, koshSet);
    let score = c.exactBoost;
    if (k1) score += 24;
    if (k2) score += 24;
    if (k1 && k2) score += 34; // Both halves recognized!
    if (countAksharas(c.w1) >= 2 || c.w1.endsWith(HALANT)) score += 6;
    if (countAksharas(c.w2) >= 2) score += 6;
    if (!k1 && countAksharas(c.w1) <= 1) score -= 24;
    if (!k2 && countAksharas(c.w2) <= 1) score -= 24;

    hit.kosaVerified = Boolean(k1 && k2);
    hit.kosaLeft = k1;
    hit.kosaRight = k2;
    hit.score = score;
    verified.push(hit);
  }

  verified.sort((a, b) => b.score - a.score);
  if (!verified.length) return [];

  const topScore = verified[0].score;
  const wordAlreadyKnown = isKnownSanskritPiece(word, koshSet);
  // If the word itself is already a known simplex word and no split is both-halves-verified or an explicit example, suppress bogus splits
  if (wordAlreadyKnown && !verified[0].kosaVerified && topScore < 50) {
    return [];
  }
  if (topScore < 35 && wordAlreadyKnown) {
    return [];
  }
  const filtered = topScore >= 60
    ? verified.filter(v => v.kosaVerified || v.score >= Math.max(36, topScore - 50))
    : verified.filter(v => v.score >= 10);
  return filtered.slice(0, 5);
}

// ---------------------------------------------------------------------------
// 6. TOP-LEVEL PASTE / QUERY SANDHI & VICCHEDA ANALYZER
// ---------------------------------------------------------------------------
export function analyzePastedSandhiQuery(rawQuery, koshSet = BUILTIN_COMMON_WORDS) {
  const q = String(rawQuery || '').trim();
  if (!q) return { mode: 'empty', detections: [], relatedRuleKeys: new Set() };

  // Convert Roman input to Devanagari ONLY if it looks like a Sanskrit form / "A + B" (and NOT an English keyword!)
  const ENGLISH_STOPWORDS = new Set([
    'optional','blocker','block','blocked','doubling','double','drop','elision','augment','insert',
    'vowel','consonant','nasal','anusvara','visarga','natva','guna','vriddhi','vrddhi','dirgha',
    'savarna','yan','ayadi','purvarupa','pararupa','prakritibhava','jashtva','cartva','shcutva',
    'shtutva','kutva','latva','chhatva','tripadi','anuvritti','internal','padanta','samasa',
    'pause','short','long','herb','tree','before','after','rule','sutra',
  ]);
  const qWordsLower = q.toLowerCase().split(/\s+/);
  const looksEnglish = !/[\u0900-\u097F]/.test(q) && (
    qWordsLower.some(w => ENGLISH_STOPWORDS.has(w)) ||
    /^\d+(\.\d+)*$/.test(q)
  );
  if (looksEnglish) {
    return { mode: 'keyword', detections: [], relatedRuleKeys: new Set() };
  }

  const devaQ = /[\u0900-\u097F]/.test(q) ? q : romanToDevaSimple(q);
  const detections = [];
  const relatedRuleKeys = new Set(); // `${track}:${ruleId}`

  const recordHit = (hit, kindLabel) => {
    if (!hit) return;
    hit.kindLabel = kindLabel;
    detections.push(hit);
    for (const r of (hit.rules || [])) {
      // Find its track in catalog
      const cat = getUnifiedSandhiCatalog();
      const found = cat.find(e => e.rule.id === r.id && e.code === r.code);
      if (found) relatedRuleKeys.add(`${found.track}:${r.id}`);
    }
  };

  // CASE 1: Explicit "Word1 + Word2" forward Sandhi query!
  if (devaQ.includes('+')) {
    const parts = devaQ.split('+').map(s => s.trim()).filter(Boolean);
    if (parts.length >= 2) {
      const [w1, w2] = parts;
      // Try Visarga, Ac, Hal (Padānta), and Hal (Internal)
      if (/[ःर्स्]$/.test(w1)) {
        const vRes = applyVisargaSandhi(w1, w2, { preferAssimilation: true });
        if (vRes?.ok) {
          recordHit(verifyCandidateForward(w1, w2, vRes.result, 'visarga'), '⚡ Forward Visarga-Sandhi');
        }
      }
      const acRes = applyAcSandhi(w1, w2, { isPadanta: true });
      if (acRes?.ok) {
        recordHit(verifyCandidateForward(w1, w2, acRes.result.split('/')[0].trim(), 'ac'), '⚡ Forward Ac-Sandhi');
      }
      const halPad = applyHalSandhi(w1, w2, { isPadanta: true, preferOptional: true });
      if (halPad?.ok && halPad.steps?.[0]?.ruleId !== 'none') {
        recordHit(verifyCandidateForward(w1, w2, halPad.result, 'hal', { isPadanta: true }), '⚡ Forward Hal-Sandhi (Padānta)');
      }
      const halInt = applyHalSandhi(w1, w2, { isPadanta: false, preferOptional: true });
      if (halInt?.ok && halInt.steps?.[0]?.ruleId !== 'none' && halInt.result !== halPad?.result) {
        recordHit(verifyCandidateForward(w1, w2, halInt.result, 'hal', { isPadanta: false }), '⚡ Forward Hal-Sandhi (Internal / Prakriyā)');
      }
      return { mode: 'forward_pair', devaQuery: devaQ, detections, relatedRuleKeys };
    }
  }

  // Tokenize spaced input
  const tokens = devaQ.replace(/[।॥,.;!?]/g, ' ').split(/\s+/).filter(Boolean);

  // CASE 2: Multi-word spaced phrase / sentence (check spaced sandhi boundaries AND internal word splits!)
  if (tokens.length >= 2) {
    for (let i = 0; i < tokens.length - 1; i++) {
      const a = tokens[i];
      const b = tokens[i + 1];
      const joinedPair = `${a} ${b}`;

      // 2a. Could "a b" ALREADY be a spaced sandhi output? (e.g. अत एव <- अतः+एव, स गच्छति <- सः+गच्छति, हरिं वन्दे <- हरिम्+वन्दे, पुना रमते <- पुनः+रमते, हर इह <- हरे+इह)
      const pairHits = [];
      const pushPairHit = (h, lbl) => {
        if (!h) return;
        const k1 = isKnownSanskritPiece(h.w1, koshSet);
        const k2 = isKnownSanskritPiece(h.w2, koshSet);
        h.kosaVerified = Boolean(k1 && k2);
        h.score = (k1 ? 30 : 0) + (k2 ? 25 : 0) + (k1 && k2 ? 30 : 0);
        pairHits.push({ h, lbl });
      };
      if (a.endsWith('ं')) {
        pushPairHit(verifyCandidateForward(a.slice(0, -1) + 'म्', b, joinedPair, 'hal', { isPadanta: true }), `✂️ Spaced Boundary (${joinedPair})`);
      }
      if (!a.endsWith('ः') && !a.endsWith(HALANT)) {
        // रो रि lengthened vowel check (हरी रम्यः <- हरिः + रम्यः, पुना रमते <- पुनः + रमते)
        if (b.startsWith('र')) {
          const shortened = a.replace(/ा$/, '').replace(/ी$/, 'ि').replace(/ू$/, 'ु');
          if (shortened !== a) {
            pushPairHit(verifyCandidateForward(shortened + 'ः', b, joinedPair, 'visarga', { isPadanta: true }), `✂️ रो रि Boundary (${joinedPair})`);
          }
        }
        // 8.3.19 Śākalya glide-drop check (हर इह <- हरे + इह, विष्ण इह <- विष्णो + इह, ता अत्र <- तौ + अत्र)
        for (const ecV of ['ए', 'ओ', 'ऐ', 'औ']) {
          const base = a.endsWith('ा') ? a.slice(0, -1) : a;
          if ((ecV === 'ऐ' || ecV === 'औ') && !a.endsWith('ा')) continue;
          if ((ecV === 'ए' || ecV === 'ओ') && a.endsWith('ा')) continue;
          pushPairHit(verifyCandidateForward(attachVowelToPrefix(base, ecV), b, joinedPair, 'ac', { isPadanta: true }), `✂️ Śākalya Glide-Drop (${joinedPair})`);
        }
        pushPairHit(verifyCandidateForward(a + 'ः', b, joinedPair, 'visarga', { isPadanta: true }), `✂️ Visarga-Drop Boundary (${joinedPair})`);
      } else if (a.endsWith('ः')) {
        pushPairHit(verifyCandidateForward(a, b, joinedPair, 'visarga', { isPadanta: true }), `⚡ Retained Visarga (${joinedPair})`);
      }
      pairHits.sort((x, y) => y.h.score - x.h.score);
      if (pairHits.length) {
        const bestP = pairHits[0].h.score;
        for (const ph of pairHits.filter(p => p.h.score >= Math.max(25, bestP - 25)).slice(0, 2)) {
          recordHit(ph.h, ph.lbl);
        }
      }

      // 2b. If user pasted exactly 2 unjoined words ("तत् शिवः", "रामः च", "उप इन्द्रः"), also show their Forward Sandhi!
      if (tokens.length === 2 && detections.length === 0) {
        if (/[ःर्स्]$/.test(a)) {
          const vr = applyVisargaSandhi(a, b, { preferAssimilation: true });
          if (vr?.ok) recordHit(verifyCandidateForward(a, b, vr.result, 'visarga'), '⚡ Forward Visarga-Sandhi');
        }
        const ar = applyAcSandhi(a, b, { isPadanta: true });
        if (ar?.ok) recordHit(verifyCandidateForward(a, b, ar.result.split('/')[0].trim(), 'ac'), '⚡ Forward Ac-Sandhi');
        const hr = applyHalSandhi(a, b, { isPadanta: true, preferOptional: true });
        if (hr?.ok && hr.steps?.[0]?.ruleId !== 'none') {
          recordHit(verifyCandidateForward(a, b, hr.result, 'hal', { isPadanta: true }), '⚡ Forward Hal-Sandhi');
        }
      }
    }

    // Also decompose any compound/sandhi words inside the sentence!
    for (const tok of tokens) {
      if (tok.length >= 4) {
        const wordHits = detectWordViccheda(tok, koshSet);
        if (wordHits.length && (wordHits[0].kosaVerified || wordHits[0].score >= 25)) {
          recordHit(wordHits[0], `✂️ Inside "${tok}"`);
        }
      }
    }
    return { mode: 'phrase', devaQuery: devaQ, detections: detections.slice(0, 8), relatedRuleKeys };
  }

  // CASE 3: Single word / compound / Kṛdanta / Samāsa Viccheda!
  if (tokens.length === 1) {
    // Also check word-at-pause rules if input ended with danda or halant (e.g. रामान्, वाक्, भगवन्)
    const w = tokens[0];
    const vicchedaHits = detectWordViccheda(w, koshSet);
    for (const h of vicchedaHits) {
      recordHit(h, '✂️ Viccheda & Rule Match');
    }
    if (w.endsWith('न्') && /[रषृॄ]/.test(w.slice(0, -2))) {
      const pHit = verifyCandidateForward(w, '।', `${w} ।`, 'hal', { isPadanta: true });
      if (pHit) recordHit(pHit, '🛡️ Word-End Natva Blocker (8.4.37)');
    }
    return { mode: 'single_word', devaQuery: devaQ, detections, relatedRuleKeys };
  }

  return { mode: 'none', detections: [], relatedRuleKeys };
}

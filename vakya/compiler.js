/**
 * Pāṇinian Semantic Graph -> Worded Sanskrit Vākya Compiler & Rule Traceability Engine
 * ====================================================================================
 * Separates:
 *   1. SEMANTIC GRAPH: Actions (Kriyās), Entities (Prātipadikas + Liṅga + Vacana),
 *      and Semantic Relations (कर्ता, कर्म, करण, सम्प्रदान, अपादान, अधिकरण, सम्बन्ध, विशेषण, पूर्वकाल, प्रयोजन, समकाल).
 *   2. META-SEMANTIC FOCUS: Which Kriyā is Primary (मुख्य-क्रिया), how each Kriyā is realized
 *      (Tiṅanta vs Kṛdanta pratyaya), and which Kāraka is Abhihita (★ Focus).
 *   3. MANIFESTATION COMPILER: Applies Pāṇini's Vibhakti rules (2.3.2, 2.3.13, 2.3.18, 2.3.28,
 *      2.3.36, 2.3.46, 2.3.50, 2.3.65, 2.3.66, 2.3.69, 2.3.71, Samānādhikaraṇa) and derives
 *      every surface Sanskrit word live via Vidyut-Prakriya WASM, producing full traceability!
 */

import { PaniniEngine, slp1ToDeva, LAKARA_LIST } from '../panini/engine.js?v=20261229m';

export const VIB_NAMES = [
  'प्रथमा (1)', 'द्वितीया (2)', 'तृतीया (3)', 'चतुर्थी (4)',
  'पञ्चमी (5)', 'षष्ठी (6)', 'सप्तमी (7)', 'सम्बोधनम् (8)'
];
export const VAC_NAMES = ['एकवचनम्', 'द्विवचनम्', 'बहुवचनम्'];
export const PUR_NAMES = ['प्रथमपुरुषः', 'मध्यमपुरुषः', 'उत्तमपुरुषः'];

export const KRIYA_REALIZATIONS = [
  { key: 'tinanta', label: 'तिङन्त (Finite Verb)',  kind: 'tinanta', abhiOpts: ['karta', 'karma', 'bhava'], defaultAbhi: 'karta', desc: 'Finite verb in 10 Lakāras; agrees in Puruṣa & Vacana with ★ Abhihita.' },
  { key: 'kta',     label: 'क्त (Past Participle)', kind: 'krdanta', abhiOpts: ['karma', 'karta', 'bhava'], defaultAbhi: 'karma', desc: 'निष्ठा (2.3.69 blocks षष्ठी); agrees in Liṅga/Vacana/Vibhakti with ★ Abhihita.' },
  { key: 'ktavatu', label: 'क्तवतुँ (Past Active)', kind: 'krdanta', abhiOpts: ['karta'],                   defaultAbhi: 'karta', desc: 'निष्ठा (2.3.69 blocks षष्ठी); expresses कर्ता ★ (पुं. -वान् / स्त्री. -वती).' },
  { key: 'shatr',   label: 'शतृँ (Pres. Active)',   kind: 'krdanta', abhiOpts: ['karta'],                   defaultAbhi: 'karta', desc: 'लटः शतृँ (2.3.69 blocks षष्ठी); agrees with कर्ता ★ (समानाधिकरणम्).' },
  { key: 'shanach', label: 'शानच् (Pres. Mid/Pass)',kind: 'krdanta', abhiOpts: ['karta', 'karma'],          defaultAbhi: 'karma', desc: '2.3.69 blocks षष्ठी; कर्तरि (आत्मने.) or कर्मणि (यक् + शानच्).' },
  { key: 'tavyat',  label: 'तव्यत् (Gerundive)',    kind: 'krdanta', abhiOpts: ['karma', 'bhava'],          defaultAbhi: 'karma', desc: 'कृत्य (2.3.71: अनुक्त कर्ता takes तृतीया OR षष्ठी!).' },
  { key: 'aniyar',  label: 'अनीयर् (Gerundive)',   kind: 'krdanta', abhiOpts: ['karma', 'bhava'],          defaultAbhi: 'karma', desc: 'कृत्य (2.3.71: अनुक्त कर्ता takes तृतीया OR षष्ठी!).' },
  { key: 'trch',    label: 'तृच् (Agent Noun)',     kind: 'krdanta', abhiOpts: ['karta'],                   defaultAbhi: 'karta', desc: 'Agent Kṛdanta (2.3.65: अनुक्त कर्म takes षष्ठी!).' },
  { key: 'nvul',    label: 'ण्वुल् (Agent Noun)',   kind: 'krdanta', abhiOpts: ['karta'],                   defaultAbhi: 'karta', desc: 'Agent Kṛdanta (2.3.65: अनुक्त कर्म takes षष्ठी!).' },
  { key: 'lyut',    label: 'ल्युट् (Action Noun)',  kind: 'krdanta', abhiOpts: ['bhava'],                   defaultAbhi: 'bhava', desc: 'भाव-अभिहित (नित्य-नपुं. एक.); 2.3.65–66: कर्म → षष्ठी, कर्ता → तृतीया/षष्ठी!' },
  { key: 'ghan',    label: 'घञ् (Action Noun)',    kind: 'krdanta', abhiOpts: ['bhava'],                   defaultAbhi: 'bhava', desc: 'भाव-अभिहित (नित्य-पुं.); 2.3.65–66: कर्म → षष्ठी, कर्ता → तृतीया/षष्ठी!' },
  { key: 'ktva',    label: 'क्त्वा (Having done)',  kind: 'krdanta', abhiOpts: ['bhava'],                   defaultAbhi: 'bhava', avyaya: true, desc: 'पूर्वकाल-अव्यय (3.4.21, 2.3.69 keeps कर्म in द्वितीया!).' },
  { key: 'lyap',    label: 'ल्यप् (Upasarga + Having)', kind: 'krdanta', abhiOpts: ['bhava'],               defaultAbhi: 'bhava', avyaya: true, desc: 'पूर्वकाल-अव्यय with उपसर्ग (7.1.37, 2.3.69 keeps कर्म in द्वितीया!).' },
  { key: 'tumun',   label: 'तुमुँन् (In order to)', kind: 'krdanta', abhiOpts: ['bhava'],                   defaultAbhi: 'bhava', avyaya: true, desc: 'प्रयोजन-अव्यय (3.3.10, 2.3.69 keeps कर्म in द्वितीया!).' },
];

export const ALL_RELATIONS = [
  { key: 'karta',           sa: 'कर्ता',           en: 'Agent (Doer)',             color: '#8C4A22', bg: '#F7ECE3', kind: 'karaka' },
  { key: 'karma',           sa: 'कर्म',            en: 'Object (Goal)',            color: '#1D4ED8', bg: '#EFF6FF', kind: 'karaka' },
  { key: 'karana',          sa: 'करणम्',           en: 'Instrument (Means)',       color: '#0F766E', bg: '#F0FDFA', kind: 'karaka' },
  { key: 'sampradana',      sa: 'सम्प्रदानम्',     en: 'Recipient (Beneficiary)',  color: '#6D28D9', bg: '#F5F3FF', kind: 'karaka' },
  { key: 'apadana',         sa: 'अपादानम्',        en: 'Source / Separation',      color: '#B91C1C', bg: '#FEF2F2', kind: 'karaka' },
  { key: 'adhikarana',      sa: 'अधिकरणम्',        en: 'Locus (Place / Time)',     color: '#166534', bg: '#ECFDF5', kind: 'karaka' },
  { key: 'purvakala',       sa: 'पूर्वकालः',       en: 'Prior Action (क्त्वा/ल्यप्)',color: '#9333EA', bg: '#FAF5FF', kind: 'kriya' },
  { key: 'prayojana',       sa: 'प्रयोजनम्',       en: 'Purpose Action (तुमुँन्)', color: '#0284C7', bg: '#F0F9FF', kind: 'kriya' },
  { key: 'samakala',        sa: 'समकाल-विशेषणम्',  en: 'Simultaneous Action (शतृँ/शानच्)', color: '#0D9488', bg: '#F0FDFA', kind: 'kriya' },
  { key: 'visheshana',      sa: 'विशेषणम्',        en: 'Modifier (समानाधिकरणम्)', color: '#4338CA', bg: '#EEF2FF', kind: 'mod' },
  { key: 'sambandha',       sa: 'सम्बन्धः',        en: 'Genitive Relation (षष्ठी)',color: '#9A3412', bg: '#FFF7ED', kind: 'mod' },
  { key: 'hetu',            sa: 'हेतुः',           en: 'Cause / Reason',           color: '#7C2D12', bg: '#FEF3C7', kind: 'mod' },
  { key: 'kriyavisheshana', sa: 'क्रियाविशेषणम्',  en: 'Adverb / Manner',          color: '#B45309', bg: '#FFFBEB', kind: 'mod' },
  { key: 'sambodhana',      sa: 'सम्बोधनम्',       en: 'Vocative (Addressee)',     color: '#BE185D', bg: '#FDF2F8', kind: 'mod' },
  { key: 'avyaya',          sa: 'अव्ययम्',         en: 'Indeclinable Particle',    color: '#4B5563', bg: '#F3F4F6', kind: 'mod' },
];

export function getRelMeta(key) {
  return ALL_RELATIONS.find(r => r.key === key) || ALL_RELATIONS[0];
}

export function getRealizationMeta(key) {
  return KRIYA_REALIZATIONS.find(r => r.key === key) || KRIYA_REALIZATIONS[0];
}

// Rules classification for 2.3.65–71
const SASTHI_BLOCKED_2_3_69 = new Set(['shatr', 'shanach', 'kta', 'ktavatu', 'ktva', 'lyap', 'tumun']);
const SASTHI_TRIGGER_2_3_65 = new Set(['lyut', 'ghan', 'trch', 'nvul']);
const KRTYA_2_3_71 = new Set(['tavyat', 'aniyar', 'yat', 'nyat', 'kyap']);

// Pronoun declension fallback (for अस्मद् / युष्मद् / तद् where Vidyut basic stem may differ)
const PRONOUN_TABLE = {
  'अस्मद्|m': [
    ['अहम्','आवाम्','वयम्'], ['माम्','आवाम्','अस्मान्'], ['मया','आवाभ्याम्','अस्माभिः'],
    ['मह्यम्','आवाभ्याम्','अस्मभ्यम्'], ['मत्','आवाभ्याम्','अस्मत्'], ['मम','आवयोः','अस्माकम्'],
    ['मयि','आवयोः','अस्मासु'], ['अहम्','आवाम्','वयम्']
  ],
  'युष्मद्|m': [
    ['त्वम्','युवाम्','यूयम्'], ['त्वाम्','युवाम्','युष्मान्'], ['त्वया','युवाभ्याम्','युष्माभिः'],
    ['तुभ्यम्','युवाभ्याम्','युष्मभ्यम्'], ['त्वत्','युवाभ्याम्','युष्मत्'], ['तव','युवयोः','युष्माकम्'],
    ['त्वयि','युवयोः','युष्मासु'], ['त्वम्','युवाम्','यूयम्']
  ],
};

function declineEntityForm(stem, linga, vibhakti, vacana) {
  const pKey = `${stem}|${linga === 'f' || linga === 'n' ? 'm' : 'm'}`;
  if (PRONOUN_TABLE[pKey]) {
    return {
      deva: PRONOUN_TABLE[pKey][vibhakti]?.[vacana] || stem,
      steps: [],
    };
  }
  if (!PaniniEngine.vidyut) return { deva: stem, steps: [] };
  const tbl = PaniniEngine.deriveSubantaTableWithSteps({ basic: stem }, linga, { includeSambodhana: true });
  const cell = tbl?.[vibhakti]?.[vacana]?.[0];
  if (cell) return cell;
  // Fallback try masculine if neuter/feminine failed
  if (linga !== 'm') {
    const tblM = PaniniEngine.deriveSubantaTableWithSteps({ basic: stem }, 'm', { includeSambodhana: true });
    if (tblM?.[vibhakti]?.[vacana]?.[0]) return tblM[vibhakti][vacana][0];
  }
  return { deva: stem, steps: [] };
}

function getSutraMeta(code) {
  const s = PaniniEngine.getSutraByCode(code);
  return {
    code,
    sutra: s ? s.s : '',
    en: s ? (s.en || '') : '',
  };
}

/**
 * Compile a multi-kriyā / Kṛdanta semantic graph into a manifested Sanskrit vākya
 * with complete Pāṇinian Vibhakti & Agreement rule traceability!
 *
 * Mutates `node.manifested` and `edge.isAbhihita` on the graph and returns:
 *   { sentence, words: [{ nodeId, deva, role, rule, vibhakti, vacana, linga, ... }] }
 */
export function compileSemanticGraph(graph) {
  if (!graph || !graph.nodes || !graph.nodes.length) {
    return { sentence: '', words: [] };
  }

  const nodesById = new Map(graph.nodes.map(n => [n.id, n]));
  const kriyaNodes = graph.nodes.filter(n => n.type === 'kriya');
  const entityNodes = graph.nodes.filter(n => n.type === 'entity');
  const avyayaNodes = graph.nodes.filter(n => n.type === 'avyaya');

  // Ensure valid primaryKriyaId
  let primaryKriya = nodesById.get(graph.primaryKriyaId);
  if (!primaryKriya || primaryKriya.type !== 'kriya') {
    primaryKriya = kriyaNodes[0] || null;
    if (primaryKriya) graph.primaryKriyaId = primaryKriya.id;
  }

  // Clear previous Abhihita flags on edges
  for (const e of graph.edges) {
    if (e.source !== 'override-abhihita') e.isAbhihita = false;
  }

  // Track which entity is Abhihita by which Kriyā
  const entityAbhihitaBy = new Map(); // entityId -> [kriyaNode, ...]
  const kriyaAbhihitaEntity = new Map(); // kriyaId -> entityNode

  for (const k of kriyaNodes) {
    const abhiRole = k.abhihita || 'karta';
    if (abhiRole === 'bhava') continue;
    // Find outgoing edge from k with relation === abhiRole
    const matchEdge = graph.edges.find(e => e.sourceId === k.id && e.relation === abhiRole);
    if (matchEdge) {
      matchEdge.isAbhihita = true;
      const ent = nodesById.get(matchEdge.targetId);
      if (ent) {
        kriyaAbhihitaEntity.set(k.id, ent);
        const arr = entityAbhihitaBy.get(ent.id) || [];
        arr.push(k);
        entityAbhihitaBy.set(ent.id, arr);
      }
    }
  }

  // Step 1: Resolve EVERY Entity node's (vibhakti, vacana, linga) + Pāṇinian rule trace!
  const entityResolved = new Map(); // entityId -> { vibhakti, vacana, linga, ruleCode, ruleReason, deva, steps }

  // Helper to resolve an entity (with topological handling for विशेषणम् / समानाधिकरणम्)
  const resolving = new Set();
  function resolveEntity(ent) {
    if (entityResolved.has(ent.id)) return entityResolved.get(ent.id);
    if (resolving.has(ent.id)) {
      return { vibhakti: 0, vacana: ent.vacana || 0, linga: ent.linga || 'm', ruleCode: '2.3.46', ruleReason: 'Default प्रथमा' };
    }
    resolving.add(ent.id);

    const incoming = graph.edges.filter(e => e.targetId === ent.id);
    let vib = 0;
    let vac = ent.vacana ?? 0;
    let linga = ent.linga || 'm';
    let ruleCode = '2.3.46';
    let ruleReason = 'प्रातिपदिकार्थे प्रथमा (2.3.46)';
    let governingNodeId = primaryKriya?.id || null;

    // 1a. Explicit user vibhakti override wins!
    if (ent.vibhaktiOverride !== null && ent.vibhaktiOverride !== undefined) {
      vib = ent.vibhaktiOverride;
      ruleCode = 'Override';
      ruleReason = `User manually overrode Vibhakti → ${VIB_NAMES[vib]}`;
    } else {
      // 1b. Priority 1: Is this entity Abhihita (★) by the PRIMARY Kriyā?
      const primaryAbhiEdge = primaryKriya
        ? incoming.find(e => e.sourceId === primaryKriya.id && e.isAbhihita)
        : null;

      if (primaryAbhiEdge) {
        vib = 0; // प्रथमा
        governingNodeId = primaryKriya.id;
        ruleCode = '2.3.46';
        const rName = getRelMeta(primaryAbhiEdge.relation).sa;
        ruleReason = `${rName} is ★ अभिहित by primary क्रिया (${primaryKriya.dhatu?.r || ''}) → प्रथमा (2.3.46)`;
      } else {
        // Pick the highest-priority incoming edge: primaryKriya edge > modifier edge > sub-kriyā edge
        const primaryEdge = primaryKriya ? incoming.find(e => e.sourceId === primaryKriya.id) : null;
        const modEdge = incoming.find(e => e.relation === 'visheshana' || e.relation === 'sambandha');
        const subEdge = incoming.find(e => nodesById.get(e.sourceId)?.type === 'kriya');
        const chosenEdge = primaryEdge || modEdge || subEdge || incoming[0];

        if (chosenEdge) {
          const gov = nodesById.get(chosenEdge.sourceId);
          governingNodeId = gov?.id || null;
          const rel = chosenEdge.relation;

          if (rel === 'visheshana' && gov && gov.type === 'entity') {
            // समानाधिकरणम्: inherit Liṅga, Vacana, Vibhakti from modified entity!
            const host = resolveEntity(gov);
            vib = host.vibhakti;
            vac = host.vacana;
            linga = host.linga;
            ruleCode = 'समानाधिकरणम्';
            ruleReason = `विशेषणम् agrees with ${gov.stem} in लिङ्ग (${linga}) + वचन + विभक्ति (${VIB_NAMES[vib]})`;
          } else if (rel === 'sambandha') {
            vib = 5; // षष्ठी
            ruleCode = '2.3.50';
            ruleReason = `Non-Kāraka सम्बन्धः with ${gov ? (gov.stem || gov.dhatu?.r) : ''} → षष्ठी शेषे (2.3.50)`;
          } else if (rel === 'sambodhana') {
            vib = 7;
            ruleCode = '2.3.47';
            ruleReason = 'सम्बोधने च (2.3.47) → सम्बोधनम्';
          } else if (rel === 'karana') {
            vib = 2;
            ruleCode = '2.3.18';
            ruleReason = 'करणम् (साधकतमं करणम् 1.4.42) → कर्तृकरणयोस्तृतीया (2.3.18)';
          } else if (rel === 'sampradana') {
            vib = 3;
            ruleCode = '2.3.13';
            ruleReason = 'सम्प्रदानम् → चतुर्थी सम्प्रदाने (2.3.13)';
          } else if (rel === 'apadana') {
            vib = 4;
            ruleCode = '2.3.28';
            ruleReason = 'अपादानम् → अपादाने पञ्चमी (2.3.28)';
          } else if (rel === 'adhikarana') {
            vib = 6;
            ruleCode = '2.3.36';
            ruleReason = 'अधिकरणम् → सप्तम्यधिकरणे च (2.3.36)';
          } else if (rel === 'hetu') {
            vib = 2;
            ruleCode = '2.3.23';
            ruleReason = 'हेतुः → हेतौ तृतीया (2.3.23)';
          } else if (rel === 'karta' || rel === 'karma') {
            // Complex Pāṇinian Vibhakti selection depending on governing Kriyā's realization (Tiṅanta vs Kṛdanta)!
            const rz = gov?.realization || 'tinanta';
            const isAbhiByGov = chosenEdge.isAbhihita;

            if (isAbhiByGov) {
              vib = 0;
              ruleCode = '2.3.46';
              ruleReason = `${getRelMeta(rel).sa} is ★ अभिहित by ${gov?.dhatu?.r || ''} (${rz}) → प्रथमा (2.3.46)`;
            } else if (rz === 'tinanta') {
              if (rel === 'karma') {
                vib = 1; ruleCode = '2.3.2';
                ruleReason = 'अनुक्त कर्म with तिङन्त → कर्मणि द्वितीया (2.3.2)';
              } else {
                vib = 2; ruleCode = '2.3.18';
                ruleReason = 'अनुक्त कर्ता (कर्मणि/भावे तिङन्त) → कर्तृकरणयोस्तृतीया (2.3.18)';
              }
            } else if (SASTHI_BLOCKED_2_3_69.has(rz)) {
              // 2.3.69 blocks षष्ठी for शतृँ, शानच्, क्त, क्तवतुँ, क्त्वा, ल्यप्, तुमुँन्!
              if (rel === 'karma') {
                vib = 1; ruleCode = '2.3.69';
                ruleReason = `न लोकाव्ययनिष्ठाखलर्थतृनाम् (2.3.69) blocks षष्ठी for ${getRealizationMeta(rz).label.split(' ')[0]} → कर्मणि द्वितीया (2.3.2)`;
              } else {
                vib = 2; ruleCode = '2.3.18';
                ruleReason = `अनुक्त कर्ता with ${getRealizationMeta(rz).label.split(' ')[0]} → कर्तृकरणयोस्तृतीया (2.3.18)`;
              }
            } else if (KRTYA_2_3_71.has(rz)) {
              // 2.3.71 कृत्यानां कर्तरि वा: अनुक्त कर्ता can be तृतीया OR षष्ठी!
              if (rel === 'karta') {
                const useGen = !!graph.meta?.krtyaGenitive;
                vib = useGen ? 5 : 2;
                ruleCode = '2.3.71';
                ruleReason = `कृत्यानां कर्तरि वा (2.3.71): अनुक्त कर्ता with ${getRealizationMeta(rz).label.split(' ')[0]} → ${useGen ? 'षष्ठी (optional!)' : 'तृतीया (or optional षष्ठी)'}`;
              } else {
                vib = 1; ruleCode = '2.3.2';
                ruleReason = 'अनुक्त कर्म → कर्मणि द्वितीया (2.3.2)';
              }
            } else if (SASTHI_TRIGGER_2_3_65.has(rz)) {
              // 2.3.65 कर्तृकर्मणोः कृति + 2.3.66 उभयप्राप्तौ कर्मणि!
              const govHasAnuktaKarta = graph.edges.some(e => e.sourceId === gov.id && e.relation === 'karta' && !e.isAbhihita);
              const govHasAnuktaKarma = graph.edges.some(e => e.sourceId === gov.id && e.relation === 'karma' && !e.isAbhihita);
              if (govHasAnuktaKarta && govHasAnuktaKarma) {
                if (rel === 'karma') {
                  vib = 5; ruleCode = '2.3.66';
                  ruleReason = `उभयप्राप्तौ कर्मणि (2.3.66): both अनुक्त कर्ता & कर्म present with ${getRealizationMeta(rz).label.split(' ')[0]} → कर्म takes षष्ठी`;
                } else {
                  vib = 2; ruleCode = '2.3.66';
                  ruleReason = `उभयप्राप्तौ कर्मणि (2.3.66): कर्म took षष्ठी, so अनुक्त कर्ता takes तृतीया (2.3.18)`;
                }
              } else {
                vib = 5; ruleCode = '2.3.65';
                ruleReason = `कर्तृकर्मणोः कृति (2.3.65): अनुक्त ${getRelMeta(rel).sa} with ${getRealizationMeta(rz).label.split(' ')[0]} → षष्ठी`;
              }
            } else {
              vib = rel === 'karma' ? 1 : 2;
              ruleCode = rel === 'karma' ? '2.3.2' : '2.3.18';
              ruleReason = rel === 'karma' ? 'कर्मणि द्वितीया (2.3.2)' : 'कर्तृकरणयोस्तृतीया (2.3.18)';
            }
          }
        }
      }
    }

    const declined = declineEntityForm(ent.stem, linga, vib, vac);
    const result = {
      vibhakti: vib,
      vacana: vac,
      linga,
      ruleCode,
      ruleReason,
      governingNodeId,
      deva: declined.deva,
      steps: declined.steps,
    };
    ent.manifested = result;
    entityResolved.set(ent.id, result);
    resolving.delete(ent.id);
    return result;
  }

  for (const ent of entityNodes) resolveEntity(ent);

  // Step 2: Resolve EVERY Kriyā node (Primary + Sub-Kriyās / Kṛdantas) via Vidyut WASM!
  const kriyaResolved = new Map();
  for (const k of kriyaNodes) {
    const isPrimary = k.id === primaryKriya?.id;
    const dObj = k.dhatu || (k.dhatuCode ? PaniniEngine.getDhatuByCode(k.dhatuCode) : null) || PaniniEngine.getDhatuByCode('01.0001');
    k.dhatu = dObj;
    const rz = k.realization || 'tinanta';
    const abhiEnt = kriyaAbhihitaEntity.get(k.id);
    const abhiRes = abhiEnt ? entityResolved.get(abhiEnt.id) : null;

    let deva = k.surface || dObj?.r || '';
    let ruleCode = '';
    let ruleReason = '';
    let steps = [];
    let metaTag = '';

    if (rz === 'tinanta') {
      const prayoga = k.abhihita === 'karma' ? 'Karmani' : (k.abhihita === 'bhava' ? 'Bhave' : 'Kartari');
      const lakara = k.lakara || 'Lat';
      // Determine Puruṣa & Vacana from ★ Abhihita entity!
      let pur = 0; // प्रथमपुरुषः
      let vac = 0; // एकवचनम्
      if (k.abhihita !== 'bhava' && abhiEnt) {
        if (abhiEnt.stem === 'अस्मद्') pur = 2;
        else if (abhiEnt.stem === 'युष्मद्') pur = 1;
        else pur = 0;
        vac = abhiRes ? abhiRes.vacana : (abhiEnt.vacana || 0);
      }
      if (k.purushaOverride !== null && k.purushaOverride !== undefined) pur = k.purushaOverride;
      if (k.vacanaOverride !== null && k.vacanaOverride !== undefined) vac = k.vacanaOverride;

      const defaultPada = k.padaFilter || (prayoga === 'Kartari' && dObj && dObj.p === 'U' ? 'Parasmaipada' : null);
      const grid = PaniniEngine.vidyut && dObj
        ? PaniniEngine.deriveTinantaTable(dObj, {
            lakara,
            prayoga,
            sanadi: k.sanadi ? [k.sanadi] : [],
            prefixes: k.prefix ? [k.prefix] : [],
            pada: defaultPada,
          })
        : null;
      const cell = grid?.[pur]?.[vac]?.[0];
      if (cell) {
        deva = cell.deva;
        steps = cell.steps;
      }
      const lakSa = LAKARA_LIST.find(l => l.key === lakara)?.sa || lakara;
      const praySa = prayoga === 'Karmani' ? 'कर्मणि' : (prayoga === 'Bhave' ? 'भावे' : 'कर्तरि');
      ruleCode = prayoga === 'Kartari' ? '3.4.69' : '3.4.69 / 1.3.13';
      ruleReason = abhiEnt
        ? `तिङन्त (${dObj.r} + ${lakSa}, ${praySa}): agrees with ★ ${abhiEnt.stem} in ${PUR_NAMES[pur]} ${VAC_NAMES[vac]}`
        : `तिङन्त (${dObj.r} + ${lakSa}, ${praySa}): भावे always प्रथमपुरुष एकवचनम्`;
      metaTag = `${dObj.r} • ${lakSa} • ${praySa} • ${PUR_NAMES[pur].replace('पुरुषः', '')} ${VAC_NAMES[vac].slice(0, 3)}`;
      k.resolvedPurusha = pur;
      k.resolvedVacana = vac;
      k.resolvedPrayoga = prayoga;
    } else {
      // Kṛdanta Realization!
      const rzMeta = getRealizationMeta(rz);
      const opts = rz === 'lyap'
        ? { prefixes: [k.prefix || 'pra'] }
        : (k.prefix ? { prefixes: [k.prefix] } : {});
      let krdRes = null;
      if (PaniniEngine.vidyut && dObj) {
        try {
          krdRes = PaniniEngine.deriveKrdanta(dObj, rz, opts);
        } catch (_) { krdRes = null; }
      }

      if (rzMeta.avyaya) {
        if (krdRes?.forms?.[0]) {
          deva = krdRes.forms[0].deva;
          steps = krdRes.forms[0].steps;
        }
        ruleCode = rz === 'ktva' ? '3.4.21' : (rz === 'lyap' ? '7.1.37' : '3.3.10');
        ruleReason = rz === 'ktva'
          ? 'समानकर्तृकयोः पूर्वकाले (3.4.21): prior action with shared कर्ता → क्त्वा (अव्यय)'
          : (rz === 'lyap'
            ? 'समासेऽनञ्पूर्वे क्त्वो ल्यप् (7.1.37): upasarga replaces क्त्वा with ल्यप् (अव्यय)'
            : 'तुमुन्ण्वुलौ क्रियायां क्रियार्थायाम् (3.3.10): purpose action → तुमुँन् (अव्यय)');
        metaTag = `${dObj.r} + ${rzMeta.label.split(' ')[0]} • अव्ययम्`;
      } else if (k.abhihita === 'bhava' || rz === 'lyut' || rz === 'ghan') {
        const lg = rz === 'ghan' ? 'm' : 'n';
        const subVib = k.vibhaktiOverride ?? 0;
        if (krdRes?.krdantaArgs) {
          const tbl = PaniniEngine.deriveSubantaTableWithSteps({ krdanta: krdRes.krdantaArgs }, lg, { includeSambodhana: false });
          const cell = tbl?.[subVib]?.[0]?.[0];
          if (cell) { deva = cell.deva; steps = cell.steps; }
          else if (krdRes.forms[0]) { deva = krdRes.forms[0].deva; steps = krdRes.forms[0].steps; }
        }
        ruleCode = rz === 'lyut' ? '3.3.115' : (rz === 'ghan' ? '3.3.18' : '3.4.70');
        ruleReason = `भाव-अभिहित ${rzMeta.label.split(' ')[0]}: always ${lg === 'n' ? 'नित्य-नपुं. एक.' : 'नित्य-पुं. एक.'} (${VIB_NAMES[subVib]})`;
        metaTag = `${dObj.r} + ${rzMeta.label.split(' ')[0]} • भाव ★`;
      } else {
        // Viśeṣyanighna Kṛdanta (क्त, क्तवतुँ, शतृँ, शानच्, तव्यत्, अनीयर्, तृच्, ण्वुल्):
        // Agrees in लिङ्ग + वचन + विभक्ति with its ★ Abhihita Entity (समानाधिकरणम्)!
        const targetLinga = abhiRes ? abhiRes.linga : 'm';
        const targetVac = abhiRes ? abhiRes.vacana : 0;
        const targetVib = k.vibhaktiOverride ?? (abhiRes ? abhiRes.vibhakti : 0);

        if (krdRes?.krdantaArgs) {
          const tbl = PaniniEngine.deriveSubantaTableWithSteps({ krdanta: krdRes.krdantaArgs }, targetLinga, { includeSambodhana: true });
          const cell = tbl?.[targetVib]?.[targetVac]?.[0];
          if (cell) { deva = cell.deva; steps = cell.steps; }
          else if (krdRes.forms[0]) { deva = krdRes.forms[0].deva; steps = krdRes.forms[0].steps; }
        }
        ruleCode = isPrimary ? '3.4.70 / समानाधिकरणम्' : 'समानाधिकरणम्';
        ruleReason = abhiEnt
          ? `${rzMeta.label.split(' ')[0]} agrees with ★ ${abhiEnt.stem} in लिङ्ग (${targetLinga}) + ${VAC_NAMES[targetVac]} + ${VIB_NAMES[targetVib]}`
          : `${rzMeta.label.split(' ')[0]} (${targetLinga} ${VIB_NAMES[targetVib]} ${VAC_NAMES[targetVac]})`;
        metaTag = `${dObj.r} + ${rzMeta.label.split(' ')[0]} • ${getRelMeta(k.abhihita).sa} ★ (${VIB_NAMES[targetVib].split(' ')[0]})`;
      }
    }

    const res = { deva, ruleCode, ruleReason, steps, metaTag, isPrimary };
    k.manifested = res;
    kriyaResolved.set(k.id, res);
  }

  // Step 3: Build canonical Sanskrit word-order manifestation (SOV + Sub-Kriyā clause grouping!)
  // Natural Sanskrit order:
  //   1. Main Karta (with its modifiers/sambandha)
  //   2. Sub-Kriyā clauses (their local entities + sub-kriyā word!)
  //   3. Main Kriyā's other Kārakas (adhikarana, apadana, sampradana, karana, karma — each preceded by its modifiers)
  //   4. Primary Kriyā at the end!
  const placed = new Set();
  const orderedWords = [];

  function emitWord(node, roleKey) {
    if (!node || placed.has(node.id)) return;
    placed.add(node.id);
    // Emit any modifiers (sambandha / visheshana) attached to this entity BEFORE this entity
    const mods = graph.edges
      .filter(e => e.sourceId === node.id && (e.relation === 'sambandha' || e.relation === 'visheshana'))
      .map(e => ({ edge: e, child: nodesById.get(e.targetId) }))
      .filter(x => x.child && x.child.type === 'entity');
    for (const m of mods) emitWord(m.child, m.edge.relation);

    if (node.type === 'entity') {
      const m = entityResolved.get(node.id);
      orderedWords.push({
        nodeId: node.id,
        nodeType: 'entity',
        deva: m.deva,
        roleKey,
        vibhakti: m.vibhakti,
        vacana: m.vacana,
        linga: m.linga,
        ruleCode: m.ruleCode,
        ruleReason: m.ruleReason,
        sutraMeta: /^\d+\.\d+\.\d+$/.test(m.ruleCode) ? getSutraMeta(m.ruleCode) : null,
        steps: m.steps,
      });
    } else if (node.type === 'avyaya') {
      orderedWords.push({
        nodeId: node.id,
        nodeType: 'avyaya',
        deva: node.stem || node.surface,
        roleKey: roleKey || 'avyaya',
        vibhakti: null,
        vacana: null,
        linga: 'a',
        ruleCode: '1.1.37',
        ruleReason: `अव्ययम् (${node.gloss || 'indeclinable'}) — no vibhakti inflection (2.4.82 अव्ययादाप्सुपः)`,
        sutraMeta: getSutraMeta('2.4.82'),
        steps: [],
      });
    } else if (node.type === 'kriya') {
      const m = kriyaResolved.get(node.id);
      orderedWords.push({
        nodeId: node.id,
        nodeType: 'kriya',
        isPrimary: m.isPrimary,
        deva: m.deva,
        roleKey: m.isPrimary ? 'primary-kriya' : 'sub-kriya',
        vibhakti: null,
        vacana: null,
        linga: null,
        ruleCode: m.ruleCode,
        ruleReason: m.ruleReason,
        sutraMeta: /^\d+\.\d+\.\d+/.test(m.ruleCode) ? getSutraMeta(m.ruleCode.split(' ')[0]) : null,
        steps: m.steps,
      });
    }
  }

  // 3a. Emit Vocatives first
  for (const e of graph.edges.filter(x => x.relation === 'sambodhana')) {
    emitWord(nodesById.get(e.targetId), 'sambodhana');
  }

  // 3b. Emit Primary Kriyā's Kartā first (natural SOV)
  if (primaryKriya) {
    const mainKartaEdge = graph.edges.find(e => e.sourceId === primaryKriya.id && e.relation === 'karta');
    if (mainKartaEdge) emitWord(nodesById.get(mainKartaEdge.targetId), 'karta');
  }

  // 3c. Emit Sub-Kriyā clauses (each sub-kriyā's non-shared arguments + the sub-kriyā itself)
  const subKriyas = kriyaNodes.filter(k => k.id !== primaryKriya?.id);
  for (const sk of subKriyas) {
    const skArgs = graph.edges
      .filter(e => e.sourceId === sk.id && nodesById.get(e.targetId)?.type !== 'kriya')
      .sort((a, b) => {
        const ord = { adhikarana: 1, apadana: 2, sampradana: 3, karana: 4, karma: 5, karta: 0 };
        return (ord[a.relation] ?? 9) - (ord[b.relation] ?? 9);
      });
    for (const ae of skArgs) {
      emitWord(nodesById.get(ae.targetId), ae.relation);
    }
    emitWord(sk, 'sub-kriya');
  }

  // 3d. Emit Primary Kriyā's remaining arguments in natural Sanskrit order
  if (primaryKriya) {
    const order = { adhikarana: 1, apadana: 2, sampradana: 3, karana: 4, kriyavisheshana: 5, avyaya: 6, karma: 7 };
    const mainArgs = graph.edges
      .filter(e => e.sourceId === primaryKriya.id && nodesById.get(e.targetId)?.type !== 'kriya')
      .sort((a, b) => (order[a.relation] ?? 9) - (order[b.relation] ?? 9));
    for (const ae of mainArgs) {
      emitWord(nodesById.get(ae.targetId), ae.relation);
    }
  }

  // 3e. Emit any unplaced entities/avyayas, then Primary Kriyā last!
  for (const n of [...entityNodes, ...avyayaNodes]) emitWord(n, 'karma');
  if (primaryKriya) emitWord(primaryKriya, 'primary-kriya');

  // Apply gentle final-म् -> anusvāra (ं) before consonant for natural Sanskrit orthography
  const displayTokens = orderedWords.map((w, idx) => {
    let txt = w.deva;
    const nxt = orderedWords[idx + 1]?.deva || '';
    if (txt.endsWith('म्') && nxt && /^[क-ह]/.test(nxt)) {
      txt = txt.slice(0, -2) + 'ं';
    }
    return { ...w, displayDeva: txt };
  });

  const sentence = displayTokens.map(w => w.displayDeva).join(' ') + (displayTokens.length ? ' ।' : '');
  return { sentence, words: displayTokens };
}

// ============================================================================
// 2. RICH MULTI-KRIYĀ & KṚDANTA SEMANTIC GRAPH SCENARIOS
// ============================================================================
export function createPresetScenario(presetId) {
  const getD = (code) => PaniniEngine.getDhatuByCode(code);

  if (presetId === 'multi_ktva') {
    // 2 Kriyas: रामः भोजनं कृत्वा विद्यालयं गच्छति (can flip primary to कृ -> विद्यालयं गत्वा भोजनं करोति!)
    return {
      title: 'Multi-Kriyā (क्त्वा पूर्वकाल + Shared कर्ता)',
      primaryKriyaId: 'k1',
      meta: { krtyaGenitive: false },
      nodes: [
        { id: 'k1', type: 'kriya', dhatuCode: '01.1137', dhatu: getD('01.1137'), realization: 'tinanta', lakara: 'Lat', abhihita: 'karta', prefix: '' },
        { id: 'k2', type: 'kriya', dhatuCode: '08.0010', dhatu: getD('08.0010'), realization: 'ktva',    lakara: 'Lat', abhihita: 'bhava', prefix: '' },
        { id: 'e1', type: 'entity', stem: 'राम',     linga: 'm', vacana: 0, vibhaktiOverride: null },
        { id: 'e2', type: 'entity', stem: 'भोजन',    linga: 'n', vacana: 0, vibhaktiOverride: null },
        { id: 'e3', type: 'entity', stem: 'विद्यालय', linga: 'm', vacana: 0, vibhaktiOverride: null },
      ],
      edges: [
        { id: 'ed1', sourceId: 'k1', targetId: 'e1', relation: 'karta',     source: 'override' },
        { id: 'ed2', sourceId: 'k1', targetId: 'e3', relation: 'karma',     source: 'override' },
        { id: 'ed3', sourceId: 'k1', targetId: 'k2', relation: 'purvakala', source: 'override' },
        { id: 'ed4', sourceId: 'k2', targetId: 'e1', relation: 'karta',     source: 'override' },
        { id: 'ed5', sourceId: 'k2', targetId: 'e2', relation: 'karma',     source: 'override' },
      ],
    };
  }

  if (presetId === 'multi_shatr') {
    // 2 Kriyas with MULTIPLE ABHIHITA on shared entity राम!
    // बालकः पुस्तकं पठन् विद्यालयं गच्छति (BOTH गच्छति AND पठन् have ★ कर्ता pointing to बालक!)
    return {
      title: 'Multiple Abhihita (शतृँ समानाधिकरणम् + 2.3.69)',
      primaryKriyaId: 'k1',
      meta: { krtyaGenitive: false },
      nodes: [
        { id: 'k1', type: 'kriya', dhatuCode: '01.1137', dhatu: getD('01.1137'), realization: 'tinanta', lakara: 'Lat', abhihita: 'karta', prefix: '' },
        { id: 'k2', type: 'kriya', dhatuCode: '01.0381', dhatu: getD('01.0381'), realization: 'shatr',   lakara: 'Lat', abhihita: 'karta', prefix: '' },
        { id: 'e1', type: 'entity', stem: 'बालक',    linga: 'm', vacana: 0, vibhaktiOverride: null },
        { id: 'e2', type: 'entity', stem: 'पुस्तक',   linga: 'n', vacana: 0, vibhaktiOverride: null },
        { id: 'e3', type: 'entity', stem: 'विद्यालय', linga: 'm', vacana: 0, vibhaktiOverride: null },
      ],
      edges: [
        { id: 'ed1', sourceId: 'k1', targetId: 'e1', relation: 'karta',    source: 'override' },
        { id: 'ed2', sourceId: 'k1', targetId: 'e3', relation: 'karma',    source: 'override' },
        { id: 'ed3', sourceId: 'k1', targetId: 'k2', relation: 'samakala', source: 'override' },
        { id: 'ed4', sourceId: 'k2', targetId: 'e1', relation: 'karta',    source: 'override' },
        { id: 'ed5', sourceId: 'k2', targetId: 'e2', relation: 'karma',    source: 'override' },
      ],
    };
  }

  if (presetId === 'multi_tumun') {
    // Purpose sub-kriya: रामः ग्रन्थं पठितुं विद्यालयं गच्छति
    return {
      title: 'प्रयोजन Sub-Kriyā (तुमुँन् 3.3.10 + 2.3.69)',
      primaryKriyaId: 'k1',
      meta: { krtyaGenitive: false },
      nodes: [
        { id: 'k1', type: 'kriya', dhatuCode: '01.1137', dhatu: getD('01.1137'), realization: 'tinanta', lakara: 'Lat', abhihita: 'karta', prefix: '' },
        { id: 'k2', type: 'kriya', dhatuCode: '01.0381', dhatu: getD('01.0381'), realization: 'tumun',   lakara: 'Lat', abhihita: 'bhava', prefix: '' },
        { id: 'e1', type: 'entity', stem: 'राम',     linga: 'm', vacana: 0, vibhaktiOverride: null },
        { id: 'e2', type: 'entity', stem: 'ग्रन्थ',   linga: 'm', vacana: 0, vibhaktiOverride: null },
        { id: 'e3', type: 'entity', stem: 'विद्यालय', linga: 'm', vacana: 0, vibhaktiOverride: null },
      ],
      edges: [
        { id: 'ed1', sourceId: 'k1', targetId: 'e1', relation: 'karta',     source: 'override' },
        { id: 'ed2', sourceId: 'k1', targetId: 'e3', relation: 'karma',     source: 'override' },
        { id: 'ed3', sourceId: 'k1', targetId: 'k2', relation: 'prayojana', source: 'override' },
        { id: 'ed4', sourceId: 'k2', targetId: 'e1', relation: 'karta',     source: 'override' },
        { id: 'ed5', sourceId: 'k2', targetId: 'e2', relation: 'karma',     source: 'override' },
      ],
    };
  }

  if (presetId === 'krdanta_morph') {
    // Same 1-kriya semantic graph manifested via तिङन्त / कर्मणि / क्त / क्तवतुँ / तव्यत् (2.3.71) / ल्युट् (2.3.66)!
    return {
      title: 'Focus & Pratyaya Lab (2.3.65 / 2.3.66 / 2.3.69 / 2.3.71)',
      primaryKriyaId: 'k1',
      meta: { krtyaGenitive: false },
      nodes: [
        { id: 'k1', type: 'kriya', dhatuCode: '01.0381', dhatu: getD('01.0381'), realization: 'kta', lakara: 'Lat', abhihita: 'karma', prefix: '' },
        { id: 'e1', type: 'entity', stem: 'राम',   linga: 'm', vacana: 0, vibhaktiOverride: null },
        { id: 'e2', type: 'entity', stem: 'ग्रन्थ', linga: 'm', vacana: 0, vibhaktiOverride: null },
        { id: 'e3', type: 'entity', stem: 'गृह',   linga: 'n', vacana: 0, vibhaktiOverride: null },
      ],
      edges: [
        { id: 'ed1', sourceId: 'k1', targetId: 'e1', relation: 'karta',      source: 'override' },
        { id: 'ed2', sourceId: 'k1', targetId: 'e2', relation: 'karma',      source: 'override' },
        { id: 'ed3', sourceId: 'k1', targetId: 'e3', relation: 'adhikarana', source: 'override' },
      ],
    };
  }

  if (presetId === 'shatkaraka') {
    return {
      title: 'षट्कारक-वाक्यम् (All 6 Kārakas)',
      primaryKriyaId: 'k1',
      meta: { krtyaGenitive: false },
      nodes: [
        { id: 'k1', type: 'kriya', dhatuCode: '03.0010', dhatu: getD('03.0010'), realization: 'tinanta', lakara: 'Lat', abhihita: 'karta', prefix: '' },
        { id: 'e1', type: 'entity', stem: 'राजन्',   linga: 'm', vacana: 0, vibhaktiOverride: null },
        { id: 'e2', type: 'entity', stem: 'धन',     linga: 'n', vacana: 0, vibhaktiOverride: null },
        { id: 'e3', type: 'entity', stem: 'हस्त',    linga: 'm', vacana: 0, vibhaktiOverride: null },
        { id: 'e4', type: 'entity', stem: 'ब्राह्मण',linga: 'm', vacana: 0, vibhaktiOverride: null },
        { id: 'e5', type: 'entity', stem: 'कोश',    linga: 'm', vacana: 0, vibhaktiOverride: null },
        { id: 'e6', type: 'entity', stem: 'ग्राम',   linga: 'm', vacana: 0, vibhaktiOverride: null },
      ],
      edges: [
        { id: 'ed1', sourceId: 'k1', targetId: 'e1', relation: 'karta',      source: 'override' },
        { id: 'ed2', sourceId: 'k1', targetId: 'e2', relation: 'karma',      source: 'override' },
        { id: 'ed3', sourceId: 'k1', targetId: 'e3', relation: 'karana',     source: 'override' },
        { id: 'ed4', sourceId: 'k1', targetId: 'e4', relation: 'sampradana', source: 'override' },
        { id: 'ed5', sourceId: 'k1', targetId: 'e5', relation: 'apadana',    source: 'override' },
        { id: 'ed6', sourceId: 'k1', targetId: 'e6', relation: 'adhikarana', source: 'override' },
      ],
    };
  }

  // Default: multi_lyap_sambandha (दशरथस्य पुत्रः गुरुं प्रणम्य फलं खादति)
  return {
    title: 'सम्बन्ध + ल्यप् Sub-Kriyā (प्रणम्य + दशरथस्य पुत्रः)',
    primaryKriyaId: 'k1',
    meta: { krtyaGenitive: false },
    nodes: [
      { id: 'k1', type: 'kriya', dhatuCode: '01.0051', dhatu: getD('01.0051'), realization: 'tinanta', lakara: 'Lat', abhihita: 'karta', prefix: '' },
      { id: 'k2', type: 'kriya', dhatuCode: '01.1136', dhatu: getD('01.1136'), realization: 'lyap',    lakara: 'Lat', abhihita: 'bhava', prefix: 'pra' },
      { id: 'e1', type: 'entity', stem: 'पुत्र',  linga: 'm', vacana: 0, vibhaktiOverride: null },
      { id: 'e2', type: 'entity', stem: 'दशरथ',  linga: 'm', vacana: 0, vibhaktiOverride: null },
      { id: 'e3', type: 'entity', stem: 'गुरु',   linga: 'm', vacana: 0, vibhaktiOverride: null },
      { id: 'e4', type: 'entity', stem: 'फल',    linga: 'n', vacana: 0, vibhaktiOverride: null },
    ],
    edges: [
      { id: 'ed1', sourceId: 'k1', targetId: 'e1', relation: 'karta',     source: 'override' },
      { id: 'ed2', sourceId: 'k1', targetId: 'e4', relation: 'karma',     source: 'override' },
      { id: 'ed3', sourceId: 'k1', targetId: 'k2', relation: 'purvakala', source: 'override' },
      { id: 'ed4', sourceId: 'k2', targetId: 'e1', relation: 'karta',     source: 'override' },
      { id: 'ed5', sourceId: 'k2', targetId: 'e3', relation: 'karma',     source: 'override' },
      { id: 'ed6', sourceId: 'e1', targetId: 'e2', relation: 'sambandha', source: 'override' },
    ],
  };
}

export const PRESET_SCENARIOS = [
  { id: 'multi_ktva',          tag: '2 Kriyās • क्त्वा (कृत्वा → गच्छति)' },
  { id: 'multi_shatr',         tag: 'Multi-Abhihita • शतृँ (पठन् → गच्छति)' },
  { id: 'multi_tumun',         tag: 'प्रयोजन • तुमुँन् (पठितुम् → गच्छति)' },
  { id: 'krdanta_morph',       tag: 'Focus Lab • क्त/तव्यत्/ल्युट् (2.3.65–71)' },
  { id: 'multi_lyap_sambandha',tag: 'ल्यप् + षष्ठी (प्रणम्य + दशरथस्य)' },
  { id: 'shatkaraka',          tag: 'षट्कारक (All 6 Kārakas)' },
];

/**
 * Clone a semantic graph and generate alternative valid Sanskrit manifestations
 * of the EXACT SAME semantic graph (different Abhihita Focus, Pratyaya, or Primary Kriyā!).
 */
export function generateAlternativeManifestations(graph) {
  if (!graph || !graph.nodes.length) return [];
  const clone = (g) => JSON.parse(JSON.stringify(g));
  const rehydrate = (g) => {
    for (const n of g.nodes) {
      if (n.type === 'kriya' && n.dhatuCode) n.dhatu = PaniniEngine.getDhatuByCode(n.dhatuCode);
    }
    return g;
  };

  const variants = [];
  const prim = graph.nodes.find(n => n.id === graph.primaryKriyaId);
  if (!prim) return [];

  const specs = [
    { key: 'tin_kartari', label: 'कर्तरि तिङन्त',   desc: 'Primary verb active (कर्ता ★)',          rz: 'tinanta', abhi: 'karta', krtyaGen: false },
    { key: 'tin_karmani', label: 'कर्मणि तिङन्त',   desc: 'Primary verb passive (कर्म ★, 2.3.18)',  rz: 'tinanta', abhi: 'karma', krtyaGen: false },
    { key: 'krd_kta',     label: 'क्त (कर्म ★)',    desc: 'Past participle (2.3.69 + समानाधिकरण)',  rz: 'kta',     abhi: 'karma', krtyaGen: false },
    { key: 'krd_ktavatu', label: 'क्तवतुँ (कर्ता ★)',desc: 'Past active Kṛdanta (2.3.69)',          rz: 'ktavatu', abhi: 'karta', krtyaGen: false },
    { key: 'krd_tavyat3', label: 'तव्यत् (तृतीया)', desc: 'कृत्य gerundive (2.3.71 कर्ता = तृतीया)', rz: 'tavyat',  abhi: 'karma', krtyaGen: false },
    { key: 'krd_tavyat6', label: 'तव्यत् (षष्ठी!)', desc: 'कृत्य gerundive (2.3.71 कर्ता = षष्ठी!)', rz: 'tavyat',  abhi: 'karma', krtyaGen: true },
    { key: 'krd_lyut',    label: 'ल्युट् (भाव ★)',  desc: 'Action noun (2.3.65–66: कर्म → षष्ठी!)', rz: 'lyut',    abhi: 'bhava', krtyaGen: false },
  ];

  for (const sp of specs) {
    const g2 = rehydrate(clone(graph));
    g2.meta = { ...(g2.meta || {}), krtyaGenitive: sp.krtyaGen };
    const p2 = g2.nodes.find(n => n.id === g2.primaryKriyaId);
    // Clear manual vibhakti overrides so rules manifest cleanly
    g2.nodes.forEach(n => { if (n.type === 'entity') n.vibhaktiOverride = null; });
    p2.realization = sp.rz;
    p2.abhihita = sp.abhi;
    const comp = compileSemanticGraph(g2);
    if (comp.sentence) {
      variants.push({ ...sp, sentence: comp.sentence, words: comp.words, applyFn: { type: 'primarySpec', rz: sp.rz, abhi: sp.abhi, krtyaGen: sp.krtyaGen } });
    }
  }

  // If there is a second Kriyā, ALSO show the "Flip Primary Kriyā!" manifestation!
  const otherKriya = graph.nodes.find(n => n.type === 'kriya' && n.id !== graph.primaryKriyaId);
  if (otherKriya) {
    const gFlip = rehydrate(clone(graph));
    gFlip.nodes.forEach(n => { if (n.type === 'entity') n.vibhaktiOverride = null; });
    const oldP = gFlip.nodes.find(n => n.id === graph.primaryKriyaId);
    const newP = gFlip.nodes.find(n => n.id === otherKriya.id);
    // Swap roles: newP becomes primary finite verb, oldP becomes sub-kriya (ktva/lyap)
    gFlip.primaryKriyaId = newP.id;
    newP.realization = 'tinanta';
    newP.abhihita = 'karta';
    oldP.realization = oldP.prefix ? 'lyap' : 'ktva';
    oldP.abhihita = 'bhava';
    // Flip any inter-kriya edge direction so newP points to oldP
    for (const e of gFlip.edges) {
      if (e.sourceId === oldP.id && e.targetId === newP.id) {
        e.sourceId = newP.id;
        e.targetId = oldP.id;
      }
    }
    const comp = compileSemanticGraph(gFlip);
    variants.push({
      key: 'flip_primary',
      label: `⇄ Flip Primary → ${otherKriya.dhatu?.r || ''}`,
      desc: `Promote ${otherKriya.dhatu?.r || ''} to मुख्य-क्रिया & demote ${prim.dhatu?.r || ''} to sub-kriyā!`,
      sentence: comp.sentence,
      words: comp.words,
      applyFn: { type: 'flipPrimary', newPrimaryId: otherKriya.id },
    });
  }

  return variants;
}

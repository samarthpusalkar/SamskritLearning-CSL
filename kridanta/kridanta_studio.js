/**
 * Kṛdanta Mastery Studio Data & Adaptive Quiz Engine
 * ======================================================================================
 * Powers the 4-tab Kṛdanta Mastery Studio:
 *   - 6 conceptual families organizing all 30 course Kṛt pratyayas
 *   - Mini 4-node inline Transformation Equation Graph (Input + Pratyaya/इत् → Liṅga → Vibhakti)
 *   - Interactive इत्-Marker Superpower Decoder
 *   - Interactive 1-Hot Latent (अभिहित) Slot → Vibhakti Flow Blueprint
 *   - 6-Mode Adaptive Quiz Generator (Spot, Derive, Vibhakti Trap, इत्-Anatomy, Liṅga, In-Sentence)
 *
 * All Pāṇinian sūtra numbers verified directly against panini/data/sutras_kosh.json.
 */

export const KRIDANTA_FAMILIES = [
  {
    id: 'ongoing',
    order: 1,
    icon: '⚡',
    sa: 'वर्तमान-कृदन्ताः',
    en: 'Ongoing Action ("...-ing")',
    tag: 'सार्वधातुक · Gaṇa Matters!',
    color: '#15803D',
    bg: '#ECFDF5',
    sutra: '3.2.124',
    hook: 'The ONLY 2 Kṛt pratyayas where Dhātu Gaṇa (1–10) changes the stem! Use for simultaneous ongoing action ("while reading / being read").',
    ids: ['shatr', 'shanach'],
  },
  {
    id: 'past',
    order: 2,
    icon: '✅',
    sa: 'भूतकाल-निष्ठा',
    en: 'Completed Past ("...-ed / did")',
    tag: 'निष्ठा · क्-इत् Blocks Guṇa',
    color: '#1D4ED8',
    bg: '#EFF6FF',
    sutra: '3.2.102',
    hook: 'Easiest Sanskrit past tense without memorizing लङ्/लिट् tables! क्तवतुँ = Active ("he read"); क्त = Passive ("was read") — or Active on motion/intransitive roots (३.४.७२)!',
    ids: ['ktavatu', 'kta'],
  },
  {
    id: 'avyaya',
    order: 3,
    icon: '🔒',
    sa: 'अव्यय-कृदन्ताः',
    en: 'Indeclinable Connectors',
    tag: 'अव्ययम् · Zero Declension!',
    color: '#6D28D9',
    bg: '#F5F3FF',
    sutra: '3.4.21',
    hook: 'NEVER change for gender, number, or vibhakti! क्त्वा (no prefix: "having done"), ल्यप् (with prefix: "having bowed"), तुमुँन् ("in order to do"). Karma stays द्वितीया (२.३.६९)!',
    ids: ['ktva', 'lyap', 'tumun'],
  },
  {
    id: 'krtya',
    order: 4,
    icon: '⚖️',
    sa: 'कृत्य-प्रत्ययाः',
    en: 'Obligation & Worthiness ("should / -able")',
    tag: 'कृत्याः · कर्ता = तृतीया / षष्ठी',
    color: '#B45309',
    bg: '#FFFBEB',
    sutra: '3.1.95',
    hook: 'All 5 express कर्म ★ (if transitive) or भाव ★ (if intransitive, locked नपुं. एक.). Unexpressed कर्ता freely takes तृतीया OR षष्ठी (२.३.७१: मया / मम कर्तव्यम्)!',
    ids: ['tavyat', 'aniyar', 'yat', 'nyat', 'kyap'],
  },
  {
    id: 'karta',
    order: 5,
    icon: '🧑‍🎨',
    sa: 'कर्तृ-वाचकाः & उपपद-प्रत्ययाः',
    en: 'Doers & Upapada Agents ("-er / -maker")',
    tag: 'कर्तृ ★ · 3-Liṅga (विशेष्यनिघ्न)',
    color: '#0E7490',
    bg: '#ECFEFF',
    sutra: '3.1.133',
    hook: 'First 5 form standalone doers (कर्ता, पाठकः, मन्त्री, पचः, नन्दनः); last 6 glue onto an Upapada noun to build compounds (कुम्भकारः, सर्वज्ञः, वेदवित्, दिवाकरः, जलजम्, प्रियंवदः)!',
    ids: ['trch', 'nvul', 'nini', 'ach', 'lyu', 'an', 'ka', 'kvip', 'ta_krt', 'da_krt', 'khach'],
  },
  {
    id: 'bhava',
    order: 6,
    icon: '🏛️',
    sa: 'भाव-करण-अधिकरण-संज्ञाः',
    en: 'Action, Tool & Place Nouns',
    tag: 'नित्यलिङ्ग · Fixed Gender!',
    color: '#9F1239',
    bg: '#FFF1F2',
    sutra: '3.3.18',
    hook: 'Build fixed-gender nouns: Neuter ल्युट् (-अनम्), Masc. घञ्/अप् (-अः), Fem. क्तिन् (-तिः) / अङ् (-आ) / युच् (-अना) / अ-सन् (-सा)! Unexpressed कर्ता/कर्म takes षष्ठी (२.३.६५)!',
    ids: ['lyut', 'ghan', 'ktin', 'ap', 'ang', 'yuch', 'a_san'],
  },
];

// =========================================================================
// MINI 4-NODE TRANSFORMATION EQUATION GRAPH FOR ALL 30 COURSE PRATYAYAS
//   input  : Root / domain condition
//   suffix : Pratyaya + exact इत्-marker superpower
//   output : Resulting ending + Liṅga lock (3lg / fixed / avy)
//   syntax : 1-Hot अभिहित slot + अनभिहित Vibhakti rule (verified sūtras!)
// =========================================================================
export const PR_EQ = {
  shatr: {
    sutra: '3.2.124', sutraSa: 'लटः शतृशानचौ',
    input:  { tag: 'धातु · परस्मैपदी', sa: 'P-Pada + गणविकरण', sub: 'Gaṇa stem stays!' },
    suffix: { tag: 'प्रत्यय · शित् (सार्व.)', sa: 'शतृँ → अत्', sub: 'श्-इत् keeps Gaṇa!' },
    output: { tag: '3-Liṅga · विशेष्यनिघ्न', sa: '-अन् / -अन्ती / -अत्', sub: 'Matches कर्ता (समाना.)', lg: '3lg' },
    syntax: { tag: 'अभिहित = कर्तृ ★', sa: 'कर्म → द्वितीया (2.3.69)', sub: 'पाठं पठन् बालकः', vib: 'dvitiya' },
    trap: 'NEVER use शतृँ on purely आत्मनेपदी roots (वन्दन् is WRONG — use वन्दमानः!).',
  },
  shanach: {
    sutra: '3.2.124', sutraSa: 'लटः शतृशानचौ',
    input:  { tag: 'धातु · A-Pada / यक्', sa: 'A-Pada OR + यक्', sub: 'अ-stem adds मुक् (म्)' },
    suffix: { tag: 'प्रत्यय · शित् (सार्व.)', sa: 'शानच् → मान / आन', sub: 'श्-इत् keeps Gaṇa!' },
    output: { tag: '3-Liṅga (भाव: N.Sg)', sa: '-मानः / -माना / -मानम्', sub: 'or -आनः (Gaṇas 2,3,5,7–9)', lg: '3lg' },
    syntax: { tag: 'कर्तृ ★ / कर्म ★ / भाव ★', sa: 'कर्तृ: कर्म 2nd | कर्म: कर्ता 3rd', sub: 'पठ्यमानः ग्रन्थः', vib: 'dvitiya' },
    trap: 'Spot -्यमानः (यक् + शानच्): ALWAYS passive ("being ...-ed"), e.g. क्रियमाणम् = being done!',
  },
  ktavatu: {
    sutra: '3.2.102', sutraSa: 'निष्ठा (१.१.२६)',
    input:  { tag: 'धातु · All Roots', sa: 'Any धातु (आर्ध.)', sub: 'Gaṇa ignored' },
    suffix: { tag: 'प्रत्यय · कित् + उगित्', sa: 'क्तवतुँ → तवत्', sub: 'क् blocks Guṇa; उँ → ङीप्' },
    output: { tag: '3-Liṅga · विशेष्यनिघ्न', sa: '-तवान् / -तवती / -तवत्', sub: 'Agrees with कर्ता!', lg: '3lg' },
    syntax: { tag: 'अभिहित = कर्तृ ★', sa: 'कर्म → द्वितीया (2.3.69)', sub: 'रामः पाठं पठितवान्', vib: 'dvitiya' },
    trap: 'Acts like a full past verb without needing अस्ति! NEVER put कर्म in षष्ठी here (२.३.६९).',
  },
  kta: {
    sutra: '3.2.102', sutraSa: 'निष्ठा (+ ३.४.७०/७२)',
    input:  { tag: 'धातु · All Roots', sa: 'सकर्मक vs गत्यर्थक', sub: 'Gaṇa ignored' },
    suffix: { tag: 'प्रत्यय · कित् (निष्ठा)', sa: 'क्त → त (or न)', sub: 'क् blocks Guṇa!' },
    output: { tag: '3-Liṅga (भाव: N.Sg)', sa: '-तः / -ता / -तम्', sub: 'Matches कर्म (or motion कर्ता)', lg: '3lg' },
    syntax: { tag: 'कर्म ★ / कर्तृ ★ / भाव ★', sa: 'कर्म: कर्ता 3rd | गति: कर्म 2nd', sub: 'रामेण पठितः / रामो वनं गतः', vib: 'tritiya' },
    trap: 'Dual behavior: Transitive = Passive (ग्रन्थः पठितः), Motion/Intransitive (३.४.७२) = Active (रामः गतः)!',
  },
  ktva: {
    sutra: '3.4.21', sutraSa: 'समानकर्तृकयोः पूर्वकाले',
    input:  { tag: 'धातु · NO Upasarga', sa: 'Bare धातु (or अ-नञ्)', sub: 'Same कर्ता as main verb' },
    suffix: { tag: 'प्रत्यय · कित् (अव्यय)', sa: 'क्त्वा → त्वा', sub: 'क् blocks Guṇa!' },
    output: { tag: 'अव्ययम् · Frozen!', sa: '-त्वा / -इत्वा', sub: 'ZERO declension ever!', lg: 'avy' },
    syntax: { tag: 'अव्यय (भाव-मोड)', sa: 'कर्म → द्वितीया (2.3.69)', sub: 'भोजनं कृत्वा गच्छति', vib: 'dvitiya' },
    trap: 'With नञ् (अ-), it STAYS क्त्वा (अकृत्वा, अगत्वा — NEVER अकृत्य!). With any other prefix → ल्यप्!',
  },
  lyap: {
    sutra: '7.1.37', sutraSa: 'समासेऽनञ्पूर्वे क्त्वो ल्यप्',
    input:  { tag: 'उपसर्ग + धातु', sa: 'प्र/आ/वि/सम् + धातु', sub: 'Non-नञ् prefix required!' },
    suffix: { tag: 'प्रत्यय · पित् (अव्यय)', sa: 'ल्यप् → य (or त्य)', sub: 'Short vowel adds त् (तुक्)!' },
    output: { tag: 'अव्ययम् · Frozen!', sa: 'उप. + ... + य / त्य', sub: 'ZERO declension ever!', lg: 'avy' },
    syntax: { tag: 'अव्यय (भाव-मोड)', sa: 'कर्म → द्वितीया (2.3.69)', sub: 'गुरुं प्रणम्य पठति', vib: 'dvitiya' },
    trap: 'Short-vowel roots (कृ, जि, श्रु, स्तु) insert त् via तुक् (6.1.71) → प्रकृत्य, विजित्य, उपश्रुत्य!',
  },
  tumun: {
    sutra: '3.3.10', sutraSa: 'तुमुन्ण्वुलौ क्रियायां क्रियार्थायाम्',
    input:  { tag: 'धातु · All Roots', sa: 'Any धातु (आर्ध.)', sub: 'Purpose of main verb' },
    suffix: { tag: 'प्रत्यय · अव्यय', sa: 'तुमुँन् → तुम्', sub: 'Triggers root Guṇa!' },
    output: { tag: 'अव्ययम् · Frozen!', sa: '-तुम् / -इतुम्', sub: 'ZERO declension ever!', lg: 'avy' },
    syntax: { tag: 'अव्यय (क्रियार्थ)', sa: 'कर्म → द्वितीया (2.3.69)', sub: 'ग्रन्थं पठितुं गच्छति', vib: 'dvitiya' },
    trap: 'Same Guṇa stem as तव्यत् & तृच्! Know one, know all 3: कर्तुम् / कर्तव्यम् / कर्ता; नेतुम् / नेतव्यम् / नेता!',
  },
  tavyat: {
    sutra: '3.1.96', sutraSa: 'तव्यत्तव्यानीयरः',
    input:  { tag: 'धातु · All Roots', sa: 'Any धातु (आर्ध.)', sub: 'सकर्मक→कर्म | अकर्मक→भाव' },
    suffix: { tag: 'प्रत्यय · कृत्य', sa: 'तव्यत् → तव्य', sub: 'Triggers root Guṇa!' },
    output: { tag: '3-Liṅga (भाव: N.Sg)', sa: '-तव्यः / -तव्या / -तव्यम्', sub: 'Matches कर्म (or N.Sg भाव)', lg: '3lg' },
    syntax: { tag: 'कर्म ★ / भाव ★', sa: 'कर्ता → तृतीया OR षष्ठी (2.3.71)', sub: 'मया / मम कार्यं कर्तव्यम्', vib: 'opt_3_6' },
    trap: 'Without a 1st-case object, it defaults to भाव ★ locked in नपुं. एक. (मम कर्तव्यम्, NOT कर्तव्यः!).',
  },
  aniyar: {
    sutra: '3.1.96', sutraSa: 'तव्यत्तव्यानीयरः',
    input:  { tag: 'धातु · All Roots', sa: 'Any धातु (आर्ध.)', sub: 'Never needs इट्-आगम!' },
    suffix: { tag: 'प्रत्यय · कृत्य', sa: 'अनीयर् → अनीय', sub: 'Guṇa + णत्व after र्/ष्!' },
    output: { tag: '3-Liṅga (भाव: N.Sg)', sa: '-अनीयः / -अनीया / -अनीयम्', sub: 'Matches कर्म (or N.Sg भाव)', lg: '3lg' },
    syntax: { tag: 'कर्म ★ / भाव ★', sa: 'कर्ता → तृतीया OR षष्ठी (2.3.71)', sub: 'मया दर्शनीयः देशः', vib: 'opt_3_6' },
    trap: 'Watch णत्व (8.4.1/2): कृ → करणीयम्, दृश् → दर्शनीयः (श् blocks णत्व!), श्रु → श्रवणीयम्!',
  },
  yat: {
    sutra: '3.1.97', sutraSa: 'अचो यत्',
    input:  { tag: 'धातु · Vowel / प-varga', sa: 'अजन्त + प-varga roots', sub: 'दा→दे, पा→पे, जि→जे' },
    suffix: { tag: 'प्रत्यय · कृत्य', sa: 'यत् → य', sub: 'आ → ए (6.4.65); Guṇa!' },
    output: { tag: '3-Liṅga (भाव: N.Sg)', sa: '-यः / -या / -यम्', sub: 'देयम्, पेयम्, ज्ञेयम्, शक्यम्', lg: '3lg' },
    syntax: { tag: 'कर्म ★ / भाव ★', sa: 'कर्ता → तृतीया OR षष्ठी (2.3.71)', sub: 'दातव्यं / देयं धनम्', vib: 'opt_3_6' },
    trap: '3-Way -YA Split: यत् (vowel roots: देय, पेय) vs ण्यत् (consonant/ऋ roots + Vṛddhi: कार्य, पाठ्य) vs क्यप् (no Guṇa: शिष्य, कृत्य)!',
  },
  nyat: {
    sutra: '3.1.124', sutraSa: 'ऋहलोर्ण्यत्',
    input:  { tag: 'धातु · ऋ / Consonant', sa: 'ऋ-ending & हलन्त roots', sub: 'कृ, पठ्, वच्, भुज्, त्यज्' },
    suffix: { tag: 'प्रत्यय · णित् (कृत्य)', sa: 'ण्यत् → य', sub: 'ण्-इत् forces Vṛddhi + कुत्व!' },
    output: { tag: '3-Liṅga (भाव: N.Sg)', sa: 'Vṛddhi + -यः/-या/-यम्', sub: 'कार्यम्, पाठ्यम्, वाक्यम्', lg: '3lg' },
    syntax: { tag: 'कर्म ★ / भाव ★', sa: 'कर्ता → तृतीया OR षष्ठी (2.3.71)', sub: 'मया कार्यं कार्यम्', vib: 'opt_3_6' },
    trap: 'ण्-इत् both stretches the vowel (Vṛddhi) AND can flip च्/ज् → क्/ग् (7.3.52): वच् → वाक्यम्, भुज् → भोग्यम्!',
  },
  kyap: {
    sutra: '3.1.109', sutraSa: 'एतिस्तुशास्वृदृजुषः क्यप्',
    input:  { tag: 'धातु · Listed Roots', sa: 'इ, स्तु, शास्, वृ, दृ, जुष्...', sub: 'Special Pāṇinian list' },
    suffix: { tag: 'प्रत्यय · कित् + पित्', sa: 'क्यप् → य (or त्य)', sub: 'क् blocks Guṇa; short vowel + त्!' },
    output: { tag: '3-Liṅga (भाव: N.Sg)', sa: '-त्यः / -यः / -यम्', sub: 'शिष्यः, स्तुत्यः, कृत्यम्, भृत्यः', lg: '3lg' },
    syntax: { tag: 'कर्म ★ / भाव ★', sa: 'कर्ता → तृतीया OR षष्ठी (2.3.71)', sub: 'गुरुणा शास्यः = शिष्यः', vib: 'opt_3_6' },
    trap: 'Notice how क्-इत् weakens शास् → शिष् (6.4.34) giving शिष्यः ("one fit to be instructed = student")!',
  },
  trch: {
    sutra: '3.1.133', sutraSa: 'ण्वुल्तृचौ',
    input:  { tag: 'धातु · All Roots', sa: 'Any धातु (आर्ध.)', sub: 'Triggers Guṇa!' },
    suffix: { tag: 'प्रत्यय · कर्तृ', sa: 'तृच् → तृ', sub: 'Fem. adds ङीप् → त्री' },
    output: { tag: '3-Liṅga · ऋकारान्त', sa: '-ता / -त्री / -तृ', sub: 'कर्ता, दाता, नेता, अपहर्ता', lg: '3lg' },
    syntax: { tag: 'अभिहित = कर्तृ ★', sa: 'कर्म → षष्ठी (2.3.65!)', sub: 'आपदाम् अपहर्ता (NOT आपदः 2nd!)', vib: 'shashthi' },
    trap: 'With तृच् (not तृन्!), unexpressed कर्म takes षष्ठी (२.३.६५): दातारं सम्पदां, आपदाम् अपहर्तारम्!',
  },
  nvul: {
    sutra: '3.1.133', sutraSa: 'ण्वुल्तृचौ (+ ७.१.१)',
    input:  { tag: 'धातु · All Roots', sa: 'Any धातु (आर्ध.)', sub: 'Gaṇa ignored' },
    suffix: { tag: 'प्रत्यय · णित् (वु→अक)', sa: 'ण्वुल् → अक', sub: 'ण् forces Vṛddhi! 7.1.1 वु→अक' },
    output: { tag: '3-Liṅga · Fem -इका', sa: '-अकः / -इका / -अकम्', sub: 'पाठकः/पाठिका, गायकः/गायिका', lg: '3lg' },
    syntax: { tag: 'अभिहित = कर्तृ ★', sa: 'कर्म → षष्ठी (2.3.65)', sub: 'रामायणस्य लेखकः', vib: 'shashthi' },
    trap: 'Feminine of ण्वुल् is ALWAYS -इका (not -अका) by 7.3.44: पाठकः → पाठिका, गायकः → गायिका!',
  },
  nini: {
    sutra: '3.1.134', sutraSa: 'नन्दिग्रहिपचादिभ्यः (+ ३.२.७८)',
    input:  { tag: 'धातु · ग्रह्यादि / उपपद', sa: 'ग्रह्, मन्त्... OR उपपद', sub: 'Habit / nature (ताच्छील्य)' },
    suffix: { tag: 'प्रत्यय · णित्', sa: 'णिनिँ → इन्', sub: 'ण् forces Vṛddhi! इँ = अनुनासिक' },
    output: { tag: '3-Liṅga · नकारान्त', sa: '-ई / -इनी / -इ', sub: 'मन्त्री/मन्त्रिणी, सत्यवादी', lg: '3lg' },
    syntax: { tag: 'अभिहित = कर्तृ ★', sa: 'कर्म → उपपद or षष्ठी', sub: 'धर्मचारी, सत्यवादी', vib: 'shashthi' },
    trap: 'Stem ends in -इन् (मन्त्रिन्, वादिन्) — Nom.Sg drops न् and lengthens → मन्त्री, वादी (like करिन्)!',
  },
  ach: {
    sutra: '3.1.134', sutraSa: 'नन्दिग्रहिपचादिभ्यो ल्युणिन्यचः',
    input:  { tag: 'धातु · पचादि-गण', sa: 'पच्, चल्, वद्, दिव्...', sub: 'Listed Pachādi roots' },
    suffix: { tag: 'प्रत्यय · कर्तृ', sa: 'अच् → अ', sub: 'Light (no Vṛddhi!)' },
    output: { tag: '3-Liṅga · अकारान्त', sa: '-अः / -आ / -अम्', sub: 'पचः, चलः, चोरः, देवः', lg: '3lg' },
    syntax: { tag: 'अभिहित = कर्तृ ★', sa: 'Matches qualified noun', sub: 'चलः बिडालः, पचः देवदत्तः', vib: 'shashthi' },
    trap: 'Compare पचः (अच् = cook, 3-Liṅga doer) vs पाकः (घञ् = cooking, Always Masc. action noun)!',
  },
  lyu: {
    sutra: '3.1.134', sutraSa: 'नन्दिग्रहिपचादिभ्यो ल्युणिन्यचः',
    input:  { tag: 'धातु · नन्द्यादि-गण', sa: 'नन्द्, रम्, वृध्, सूद्...', sub: 'Listed Nandyādi roots' },
    suffix: { tag: 'प्रत्यय · यु→अन', sa: 'ल्यु → अन', sub: '7.1.1 यु→अन (agentive!)' },
    output: { tag: '3-Liṅga · अकारान्त', sa: '-अनः / -अना / -अनम्', sub: 'नन्दनः, रमणः, मधुसूदनः', lg: '3lg' },
    syntax: { tag: 'अभिहित = कर्तृ ★', sa: 'Matches qualified noun', sub: 'रमणः रामः, जनार्दनः', vib: 'shashthi' },
    trap: 'Don\'t confuse ल्यु (3-gender PERSON: नन्दनः = one who delights) with ल्युट् (neuter ACTION: नन्दनम्)!',
  },
  an: {
    sutra: '3.2.1', sutraSa: 'कर्मण्यण्',
    input:  { tag: 'कर्म-उपपद + धातु', sa: '[Object] + कृ / हृ / धृ...', sub: 'Upapada compound required!' },
    suffix: { tag: 'प्रत्यय · णित्', sa: 'अण् → अ', sub: 'ण् forces Vṛddhi (कृ→कार)!' },
    output: { tag: '3-Liṅga · Fem -ई', sa: 'उप. + -कारः / -कारी', sub: 'कुम्भकारः, स्वर्णकारः, सूत्रधारः', lg: '3lg' },
    syntax: { tag: 'अभिहित = कर्तृ ★', sa: 'कर्म fused as उपपद!', sub: 'कुम्भं करोति = कुम्भकारः', vib: 'upapada' },
    trap: 'Vṛddhi (-कारः) separates अण् (कुम्भकारः) from ट (-करः with short अ: दिवाकरः, प्रभाकरः)!',
  },
  ka: {
    sutra: '3.2.3', sutraSa: 'आतोऽनुपसर्गे कः',
    input:  { tag: 'उपपद + आ-धातु', sa: '[Upapada] + ज्ञा / दा / पा / स्था', sub: 'No upasarga on root' },
    suffix: { tag: 'प्रत्यय · कित्', sa: 'क → अ', sub: 'क् drops root-final आ (6.4.64)!' },
    output: { tag: '3-Liṅga · अकारान्त', sa: '-ज्ञः / -दः / -पः / -स्थः', sub: 'सर्वज्ञः, जलदः, नृपः, गृहस्थः', lg: '3lg' },
    syntax: { tag: 'अभिहित = कर्तृ ★', sa: 'Object/Locus fused as उपपद!', sub: 'जलं ददाति = जलदः', vib: 'upapada' },
    trap: 'If an upasarga sits on the आ-root, 3.2.3 कः is blocked — e.g. प्रदः uses special rule 3.2.5!',
  },
  kvip: {
    sutra: '3.2.76', sutraSa: 'क्विप् च (+ ६.१.६७)',
    input:  { tag: 'उपपद/उपसर्ग + धातु', sa: 'विद्, जि, कृ, भृ, भू...', sub: 'Short vowel adds त् (तुक्)!' },
    suffix: { tag: 'प्रत्यय · सर्वापहारी लोपः', sa: 'क्विप् → ∅ (ZERO!)', sub: 'Every letter drops (6.1.67)!' },
    output: { tag: '3-Liṅga · Halanta', sa: '-वित् / -जित् / -कृत् / -भूः', sub: 'वेदवित्, इन्द्रजित्, स्वयंभूः', lg: '3lg' },
    syntax: { tag: 'अभिहित = कर्तृ ★', sa: 'Object fused as उपपद!', sub: 'वेदं वेत्ति = वेदवित्', vib: 'upapada' },
    trap: 'Short-vowel roots (जि, कृ, भृ, श्रु) get तुक् (त्) before ∅ → इन्द्रजित्, पुण्यकृत्, धर्मभृत्!',
  },
  ta_krt: {
    sutra: '3.2.16', sutraSa: 'चरेष्टः (+ ३.२.२१ दिवाविभा...)',
    input:  { tag: 'विशेष-उपपद + कृ/चर्/सृ', sa: 'दिवा/प्रभा/निशा + कृ/चर्', sub: 'Specific upapadas' },
    suffix: { tag: 'प्रत्यय · टित्', sa: 'ट → अ', sub: 'ट् forces Fem. ङीप् (-ई)!' },
    output: { tag: '3-Liṅga · Fem -ई', sa: '-करः/-करी, -चरः/-चरी', sub: 'दिवाकरः, निशाचरः, अग्रेसरः', lg: '3lg' },
    syntax: { tag: 'अभिहित = कर्तृ ★', sa: 'Upapada compound!', sub: 'निशायां चरति = निशाचरः', vib: 'upapada' },
    trap: 'ट्-इत् means feminine is -ई (निशाचरी, प्रभाकरी — 4.1.15), NOT -आ!',
  },
  da_krt: {
    sutra: '3.2.97', sutraSa: 'सप्तम्यां जनेर्डः (+ ३.२.४८)',
    input:  { tag: 'उपपद + जन् / गम्', sa: 'जले+जन् / खे+गम्', sub: 'Locative/special upapada' },
    suffix: { tag: 'प्रत्यय · डित्', sa: 'ड → अ (टेलोपः!)', sub: 'ड् chops final -अन्/-अम्!' },
    output: { tag: '3-Liṅga · अकारान्त', sa: '-जः/-जा/-जम् • -गः/-गा', sub: 'जलजम्, पङ्कजम्, खगः, उरगः', lg: '3lg' },
    syntax: { tag: 'अभिहित = कर्तृ ★', sa: 'Locus/Manner fused as उपपद!', sub: 'जले जायते = जलजम्', vib: 'upapada' },
    trap: 'Remember ड्-इत् = "Deletes टि (last vowel+consonant)": जन् → ज, गम् → ग!',
  },
  khach: {
    sutra: '3.2.38', sutraSa: 'प्रियवशे वदः खच् (+ ६.३.६७)',
    input:  { tag: 'उपपद + वद् / कृ...', sa: 'प्रिय/वश + वद्, भय + कृ', sub: 'Listed upapadas' },
    suffix: { tag: 'प्रत्यय · खित्', sa: 'खच् → अ (+ मुम् ं!)', sub: 'ख् inserts मुम् (ं/म्) inside!' },
    output: { tag: '3-Liṅga · अकारान्त', sa: '-ंवदः / -ंकरः', sub: 'प्रियंवदः, वशंवदः, भयंकरः', lg: '3lg' },
    syntax: { tag: 'अभिहित = कर्तृ ★', sa: 'Upapada keeps ं/म्!', sub: 'प्रियं वदति = प्रियंवदः', vib: 'upapada' },
    trap: 'That extra ं/म् glued inside प्रियंवदः / भयंकरः is मुम्-आगम triggered specifically by ख्-इत् (6.3.67)!',
  },
  lyut: {
    sutra: '3.3.115', sutraSa: 'ल्युट् च (+ ३.३.११७)',
    input:  { tag: 'धातु · All Roots', sa: 'Any धातु (आर्ध.)', sub: 'Guṇa + णत्व if र्/ष्!' },
    suffix: { tag: 'प्रत्यय · यु→अन', sa: 'ल्युट् → अन', sub: '7.1.1 यु→अन' },
    output: { tag: 'नित्य-नपुं. (भाव)', sa: '-अनम् / -अणम्', sub: 'पठनम्, गमनम्, आसनम्, वाहनम्', lg: 'fixed' },
    syntax: { tag: 'भाव ★ / करण ★ / अधि. ★', sa: 'कर्ता/कर्म → षष्ठी (2.3.65/66)', sub: 'रामेण ग्रन्थस्य पठनम्', vib: 'shashthi_tie' },
    trap: 'When BOTH कर्ता & कर्म appear with ल्युट्, कर्ता moves to तृतीया and कर्म stays षष्ठी (2.3.66)!',
  },
  ghan: {
    sutra: '3.3.18', sutraSa: 'भावे (+ ३.३.१९)',
    input:  { tag: 'धातु · General', sa: 'पठ्, पच्, युज्, त्यज्, भू...', sub: 'च्/ज् → क्/ग् (7.3.52)!' },
    suffix: { tag: 'प्रत्यय · घित् + ञित्', sa: 'घञ् → अ', sub: 'ञ् forces Vṛddhi; घ् forces कुत्व!' },
    output: { tag: 'नित्य-पुंल्लिङ्ग!', sa: '-अः (ALWAYS Masc.!)', sub: 'पाठः, पाकः, योगः, त्यागः, भावः', lg: 'fixed' },
    syntax: { tag: 'भाव ★ / कर्म / करण / अधि.', sa: 'कर्ता/कर्म → षष्ठी (2.3.65/66)', sub: 'वेदस्य पाठः, फलस्य त्यागः', vib: 'shashthi_tie' },
    trap: 'TWO huge cues: ALWAYS Masculine (रामवत्) + Vṛddhi + च/ज→क/ग (पच्→पाकः, युज्→योगः, शुच्→शोकः)!',
  },
  ktin: {
    sutra: '3.3.94', sutraSa: 'स्त्रियां क्तिन्',
    input:  { tag: 'धातु · All Roots', sa: 'भज्, मुच्, गम्, मन्, कृ...', sub: 'Gaṇa ignored' },
    suffix: { tag: 'प्रत्यय · कित् (स्त्री.)', sa: 'क्तिन् → ति', sub: 'क् blocks Guṇa!' },
    output: { tag: 'नित्य-स्त्रीलिङ्ग!', sa: '-तिः / -धिः / -ष्टिः (ALWAYS Fem.!)', sub: 'भक्तिः, मुक्तिः, गतिः, मतिः, कृतिः', lg: 'fixed' },
    syntax: { tag: 'अभिहित = भाव ★', sa: 'कर्ता/कर्म → षष्ठी (2.3.65/66)', sub: 'कृष्णस्य भक्तिः, कालस्य गतिः', vib: 'shashthi_tie' },
    trap: 'NEVER declines in masculine or neuter! Even if the agent is male, it is ALWAYS feminine (रामस्य गतिः)!',
  },
  ap: {
    sutra: '3.3.57', sutraSa: 'ॠदोरप् (+ ३.३.५८)',
    input:  { tag: 'धातु · उ/ऊ/ॠ + ग्रह्..', sa: 'भू, स्तु, ग्रह्, वृ, गम्...', sub: '3.3.57–58 (3.3.56 अच् for इ)' },
    suffix: { tag: 'प्रत्यय · पित्', sa: 'अप् → अ', sub: 'Guṇa ONLY (NO Vṛddhi!)' },
    output: { tag: 'नित्य-पुंल्लिङ्ग!', sa: '-अः (ALWAYS Masc.!)', sub: 'भवः, करः, ग्रहः, जयः, क्षयः', lg: 'fixed' },
    syntax: { tag: 'भाव ★ / कारक', sa: 'कर्ता/कर्म → षष्ठी (2.3.65)', sub: 'धर्मस्य जयः, जगतः भवः', vib: 'shashthi_tie' },
    trap: 'Spot अप् vs घञ्: अप् keeps Guṇa (भवः, जयः), while घञ् boosts to Vṛddhi (भावः, पाकः)! Both are Masc.!',
  },
  ang: {
    sutra: '3.3.104', sutraSa: 'षिद्भिदादिभ्योऽङ्',
    input:  { tag: 'धातु · भिदादि / गुरुमत्', sa: 'भिद्, छिद्, चिन्त्, पूज्, जॄ...', sub: 'Listed feminine roots' },
    suffix: { tag: 'प्रत्यय · ङित् + टाप्', sa: 'अङ् + आ → आ', sub: 'ङ् blocks Guṇa! + टाप् (-आ)' },
    output: { tag: 'नित्य-स्त्रीलिङ्ग!', sa: '-आ (ALWAYS Fem.!)', sub: 'पूजा, चिन्ता, कथा, जरा, भिदा', lg: 'fixed' },
    syntax: { tag: 'अभिहित = भाव ★', sa: 'कर्ता/कर्म → षष्ठी (2.3.65)', sub: 'देवस्य पूजा, धर्मस्य कथा', vib: 'shashthi_tie' },
    trap: 'ALWAYS feminine (रमावत्)! Notice ङ्-इत् blocks Guṇa: भिद् → भिदा (NOT भेदा)!',
  },
  yuch: {
    sutra: '3.3.107', sutraSa: 'ण्यासश्रन्थो युच्',
    input:  { tag: 'धातु · णिजन्त / चुरादि', sa: 'भू+णिच्, रच्, प्र-अर्थ्, वेद्...', sub: 'Causative / Curādi stems' },
    suffix: { tag: 'प्रत्यय · यु→अन + टाप्', sa: 'युच् + आ → अना', sub: '7.1.1 यु→अन + Fem. टाप्' },
    output: { tag: 'नित्य-स्त्रीलिङ्ग!', sa: '-अना / -अणा (ALWAYS Fem.!)', sub: 'भावना, रचना, प्रार्थना, वेदना', lg: 'fixed' },
    syntax: { tag: 'अभिहित = भाव ★', sa: 'कर्ता/कर्म → षष्ठी (2.3.65)', sub: 'काव्यस्य रचना, ईश्वरस्य प्रार्थना', vib: 'shashthi_tie' },
    trap: 'Compare ल्युट् (neuter -अनम्: भावनम्) vs युच्+टाप् (ALWAYS feminine -अना: भावना, प्रार्थना, कल्पना)!',
  },
  a_san: {
    sutra: '3.3.102', sutraSa: 'अ प्रत्ययात्',
    input:  { tag: 'सन्नन्त (Desiderative)', sa: 'जिज्ञास्, पिपास्, मुमुक्ष्...', sub: 'Reduplicated root + सन्!' },
    suffix: { tag: 'प्रत्यय · अ + टाप्', sa: 'अ + आ → आ', sub: 'Forms desire noun!' },
    output: { tag: 'नित्य-स्त्रीलिङ्ग!', sa: '-सा / -षा / -क्षा (ALWAYS Fem.!)', sub: 'जिज्ञासा, पिपासा, बुभुक्षा, मुमुक्षा', lg: 'fixed' },
    syntax: { tag: 'अभिहित = भाव ★', sa: 'कर्म → षष्ठी (2.3.65)', sub: 'ब्रह्मणः जिज्ञासा, जलस्य पिपासा', vib: 'shashthi_tie' },
    trap: 'Instant 2-part spotter: Reduplicated front syllable (जि-ज्ञा, पि-पा, मु-मु) + feminine -सा / -षा / -क्षा!',
  },
};

// =========================================================================
// INTERACTIVE इत्-MARKER SUPERPOWER DECODER (TAB 3)
// =========================================================================
export const IT_DECODER = [
  {
    id: 'it_k',
    ch: 'क् / ङ्',
    sutra: '1.1.5 क्ङिति च',
    color: '#9F1C14',
    bg: '#FEF2F2',
    title: 'BLOCKS Guṇa & Vṛddhi! (Weak Root Lock)',
    desc: 'Whenever a pratyaya has initial क्-इत् or ङ्-इत् (e.g. क्त, क्तवतुँ, क्त्वा, क्तिन्, क्यप्, क, अङ्), the root vowel CANNOT strengthen to Guṇa/Vṛddhi! (Also drops final आ in क 6.4.64!)',
    examples: ['भू + क्त = भूतः (NOT भवितः!)', 'भिद् + अङ् = भिदा (NOT भेदा!)', 'गम् + क्त्वा = गत्वा', 'भज् + क्तिन् = भक्तिः'],
    prIds: ['kta', 'ktavatu', 'ktva', 'ktin', 'kyap', 'ka', 'ang'],
  },
  {
    id: 'it_n_ny',
    ch: 'ण् / ञ्',
    sutra: '7.2.115–116 अत उपधायाः',
    color: '#B45309',
    bg: '#FFFBEB',
    title: 'FORCES Vṛddhi! (Strong Stretched Root)',
    desc: 'Initial ण्-इत् or final ञ्-इत् stretches the root vowel to Vṛddhi (अ→आ, इ→ऐ, उ→औ, ऋ→आर्)! Look how पठ्→पाठकः / पाठः, कृ→कारकः / कार्यम्, गै→गायकः!',
    examples: ['पठ् + ण्वुल् = पाठकः', 'कृ + ण्यत् = कार्यम्', 'पठ् + घञ् = पाठः', 'कुम्भ + कृ + अण् = कुम्भकारः'],
    prIds: ['nvul', 'nini', 'nyat', 'an', 'ghan'],
  },
  {
    id: 'it_gh',
    ch: 'घ् (+ ण्/ञ्)',
    sutra: '7.3.52 चजोः कु घिण्ण्यतोः',
    color: '#6D28D9',
    bg: '#F5F3FF',
    title: 'Flips Root-Final च्/ज् → क्/ग् (Kutva!)',
    desc: 'In घञ् and ण्यत्, root-final च् flips to क् and ज् flips to ग्! Explains why पच्→पाकः, युज्→योगः, त्यज्→त्यागः, भज्→भागः, वच्→वाक्यम्!',
    examples: ['पच् + घञ् = पाकः', 'युज् + घञ् = योगः', 'त्यज् + घञ् = त्यागः', 'वच् + ण्यत् = वाक्यम्'],
    prIds: ['ghan', 'nyat'],
  },
  {
    id: 'it_sh',
    ch: 'श्',
    sutra: '3.4.113 तिङ्शित् सार्वधातुकम्',
    color: '#15803D',
    bg: '#ECFDF5',
    title: 'Makes Pratyaya सार्वधातुक (Gaṇa Vikaraṇa Applies!)',
    desc: 'ONLY शतृँ and शानच् carry श्-इत्! That makes them Sārvadhātuka, so all 10 Dhātu Gaṇa markers stay intact (पठन्, नृत्यन्, शृण्वन्, भुञ्जन्, कुर्वन्, क्रीणन्)!',
    examples: ['कृ (8) + शतृँ = कुर्वन्', 'श्रु (5) + शतृँ = शृण्वन्', 'वन्द् (1) + शानच् = वन्दमानः', 'कृ + यक् + शानच् = क्रियमाणः'],
    prIds: ['shatr', 'shanach'],
  },
  {
    id: 'it_p',
    ch: 'प् (पित्)',
    sutra: '6.1.71 ह्रस्वस्य पिति कृति तुक्',
    color: '#0E7490',
    bg: '#ECFEFF',
    title: 'Inserts त् (तुक्) after Short-Vowel Roots!',
    desc: 'Whenever a Kṛt pratyaya has प्-इत् (ल्यप्, क्यप्, क्विप्), any short-vowel root (जि, कृ, श्रु, स्तु, भृ) automatically inserts a protective त्!',
    examples: ['प्र + कृ + ल्यप् = प्रकृत्य', 'वि + जि + ल्यप् = विजित्य', 'स्तु + क्यप् = स्तुत्यः', 'इन्द्र + जि + क्विप् = इन्द्रजित्'],
    prIds: ['lyap', 'kyap', 'kvip'],
  },
  {
    id: 'it_t',
    ch: 'ट् (टित्)',
    sutra: '4.1.15 टिड्ढाणञ्...',
    color: '#1D4ED8',
    bg: '#EFF6FF',
    title: 'Triggers Feminine ङीप् (-ई) instead of -आ!',
    desc: 'In ट (दिवाकरः, निशाचरः) and णित्/उगित् stems, feminine takes long -ई (ङीप्): निशाचरी, प्रभाकरी, कुम्भकारी, पठितवती!',
    examples: ['निशाचरः → निशाचरी', 'प्रभाकरः → प्रभाकरी', 'गतवान् → गतवती (उगित्)', 'कर्ता → कर्त्री (ऋकारान्त)'],
    prIds: ['ta_krt', 'an', 'ktavatu', 'trch'],
  },
  {
    id: 'it_d',
    ch: 'ड् (डित्)',
    sutra: '6.4.143 टेः',
    color: '#9F1239',
    bg: '#FFF1F2',
    title: 'Chops the Root\'s Tail (टेलोपः)!',
    desc: 'ड्-इत् slices off the last vowel + trailing consonant (टि) of the root! जन् loses -अन् → ज; गम् loses -अम् → ग!',
    examples: ['जले + जन् + ड = जलजम्', 'पङ्के + जन् + ड = पङ्कजम्', 'खे + गम् + ड = खगः', 'उरसा + गम् + ड = उरगः'],
    prIds: ['da_krt'],
  },
  {
    id: 'it_kh',
    ch: 'ख् (खित्)',
    sutra: '6.3.67 अरुर्द्विषदजन्तस्य मुम्',
    color: '#513182',
    bg: '#F5F0FC',
    title: 'Glues Anusvāra (मुम् = ं / म्) Inside the Compound!',
    desc: 'ख्-इत् inserts मुम् (म्/ं) after the first member of an Upapada compound — creating the unmistakable "-ं-" bridge in प्रियंवदः & भयंकरः!',
    examples: ['प्रिय + वद् + खच् = प्रियंवदः', 'वश + वद् + खच् = वशंवदः', 'भय + कृ + खच् = भयंकरः', 'क्षेम + कृ + खच् = क्षेमंकरः'],
    prIds: ['khach'],
  },
  {
    id: 'it_yu_vu',
    ch: 'यु / वु',
    sutra: '7.1.1 युवोरनाकौ',
    color: '#0E5C4E',
    bg: '#ECFDF5',
    title: 'Code-Swap: यु → अन • वु → अक!',
    desc: 'Not an इत्, but the #1 substitution rule in Kṛdanta! Every यु becomes अन (ल्युट्, ल्यु, युच्) and every वु becomes अक (ण्वुल् — fem. -इका by 7.3.44)!',
    examples: ['पठ् + ल्युट् (यु→अन) = पठनम्', 'नन्द् + ल्यु (यु→अन) = नन्दनः', 'पठ् + ण्वुल् (वु→अक) = पाठकः', 'रच् + युच्+टाप् = रचना'],
    prIds: ['lyut', 'lyu', 'yuch', 'nvul'],
  },
];

// =========================================================================
// INTERACTIVE 1-HOT LATENT SLOT → VIBHAKTI FLOW BLUEPRINT (TAB 3)
// =========================================================================
export const VIBHAKTI_BLUEPRINT = [
  {
    id: 'slot_karta_2369',
    badge: 'कर्तृ ★ (2.3.69)',
    vec: '[1, 0, 0, 0, 0, 0, 0]',
    color: '#15803D',
    bg: '#ECFDF5',
    title: 'Active Action Participles (शतृँ, शानच्, क्तवतुँ, motion क्त)',
    kartaVib: 'अभिहित ★ → समानाधिकरणम् (matches noun!)',
    karmaVib: 'द्वितीया (2nd) — षष्ठी FORBIDDEN (2.3.69)!',
    samanadhikaranam: 'YES — 3-Liṅga agreement with कर्ता in Gender, Number & Case!',
    sutras: '२.३.६९ न लोकाव्ययनिष्ठाखलर्थतृनाम्',
    examples: [
      { sa: 'बालकः पाठं पठन् अस्ति', en: 'The boy is reading the lesson (पाठम् = 2nd!)' },
      { sa: 'रामः रावणं हतवान्', en: 'Rāma slew Rāvaṇa (रावणम् = 2nd!)' },
      { sa: 'सीता वनं गता', en: 'Sītā went to the forest (motion क्त 3.4.72 → वनम् = 2nd!)' },
    ],
  },
  {
    id: 'slot_karta_2365',
    badge: 'कर्तृ ★ (2.3.65)',
    vec: '[1, 0, 0, 0, 0, 0, 0]',
    color: '#0E7490',
    bg: '#ECFEFF',
    title: 'General Agent Nouns (तृच्, ण्वुल्, णिनिँ)',
    kartaVib: 'अभिहित ★ → समानाधिकरणम् (matches noun!)',
    karmaVib: 'षष्ठी (6th) — by २.३.६५ कर्तृकर्मणोः कृति!',
    samanadhikaranam: 'YES — 3-Liṅga agreement with कर्ता (e.g. अपहर्तारं श्रीरामम्)!',
    sutras: '२.३.६५ कर्तृकर्मणोः कृति',
    examples: [
      { sa: 'आपदाम् अपहर्तारं श्रीरामं नमामि', en: 'I bow to Śrī Rāma, remover of calamities (आपदाम् = 6th!)' },
      { sa: 'रामायणस्य लेखकः वाल्मीकिः', en: 'Vālmīki is the author of Rāmāyaṇa (रामायणस्य = 6th!)' },
      { sa: 'सम्पदां दातारं नमामि', en: 'I bow to the giver of prosperity (सम्पदाम् = 6th!)' },
    ],
  },
  {
    id: 'slot_karma',
    badge: 'कर्म ★ (Passive)',
    vec: '[0, 1, 0, 0, 0, 0, 0]',
    color: '#1D4ED8',
    bg: '#EFF6FF',
    title: 'Passive / Obligation (क्त, कृत्याः तव्यत्/अनीयर्/यत्/ण्यत्/क्यप्, यक्+शानच्)',
    kartaVib: 'क्त / यक्+शानच्: तृतीया (3rd) • कृत्याः: तृतीया OR षष्ठी (2.3.71)!',
    karmaVib: 'अभिहित ★ → समानाधिकरणम् (matches Object!)',
    samanadhikaranam: 'YES — 3-Liṅga agreement with कर्म (e.g. पठितव्यः ग्रन्थः / पठितव्या गीता)!',
    sutras: '२.३.१८ • २.३.७१ कृत्यानां कर्तरि वा • ३.४.७०',
    examples: [
      { sa: 'रामेण ग्रन्थः पठितः', en: 'The book was read by Rāma (क्त → कर्ता ONLY 3rd!)' },
      { sa: 'मया / मम ग्रन्थः पठितव्यः', en: 'The book should be read by me (कृत्य 2.3.71 → 3rd OR 6th!)' },
      { sa: 'बालकेन दृश्यमानः गजः', en: 'The elephant being seen by the boy (यक्+शानच्)' },
    ],
  },
  {
    id: 'slot_bhava',
    badge: 'भाव ★ (Action)',
    vec: '[0, 0, 0, 0, 0, 0, 1]',
    color: '#9F1239',
    bg: '#FFF1F2',
    title: 'Action Nouns (ल्युट्, घञ्, क्तिन्, अप्, अङ्, युच्, अ-सन्) + Intransitive क्त/कृत्य',
    kartaVib: 'Alone → षष्ठी (2.3.65) • WITH कर्म → तृतीया (2.3.66 tie-breaker!)',
    karmaVib: 'ALWAYS षष्ठी (6th) — by २.३.६५ & २.३.६६!',
    samanadhikaranam: 'NO! Locked to Fixed Liṅga (नित्यलिङ्ग) or Neuter Sg. (भाव क्त/कृत्य)!',
    sutras: '२.३.६५ कर्तृकर्मणोः कृति • २.३.६६ उभयप्राप्तौ कर्मणि',
    examples: [
      { sa: 'रामस्य गमनम्', en: 'Rāma\'s going (only कर्ता → 6th!)' },
      { sa: 'ग्रन्थस्य पठनम्', en: 'Reading of the book (only कर्म → 6th!)' },
      { sa: 'रामेण ग्रन्थस्य पठनम्', en: 'Reading of the book by Rāma (BOTH present → कर्ता 3rd, कर्म 6th!)' },
    ],
  },
  {
    id: 'slot_avyaya',
    badge: 'अव्यय (Frozen)',
    vec: '[0, 0, 0, 0, 0, 0, 1]',
    color: '#6D28D9',
    bg: '#F5F3FF',
    title: 'Indeclinable Sub-Actions (क्त्वा, ल्यप्, तुमुँन्)',
    kartaVib: 'Shared with the main verb\'s कर्ता (३.४.२१ समानकर्तृकयोः)!',
    karmaVib: 'ALWAYS द्वितीया (2nd) — षष्ठी FORBIDDEN (2.3.69)!',
    samanadhikaranam: 'NEVER — 100% indeclinable Avyaya!',
    sutras: '२.३.६९ न लोकाव्यय... • ३.४.२१ • ३.३.१० • ७.१.३७',
    examples: [
      { sa: 'रामः रावणं हत्वा अयोध्याम् अगच्छत्', en: 'Having slain Rāvaṇa (2nd), Rāma went to Ayodhyā' },
      { sa: 'शिष्यः गुरुं प्रणम्य उपविशति', en: 'Having bowed to the guru (2nd), the student sits' },
      { sa: 'अहं संस्कृतं पठितुम् इच्छामि', en: 'I wish to study Sanskrit (2nd)' },
    ],
  },
];

// =========================================================================
// CURATED QUIZ BANK (DERIVE + VIBHAKTI TRAPS + IN-SENTENCE DECODER)
// =========================================================================
const DERIVE_ITEMS = [
  { prId: 'shatr',   dhatu: 'पठ्',       prompt: 'पठ् + शतृँ (पुं. प्रथमा एक.)', ans: 'पठन्',      alts: ['पठत्'],      en: 'reading (male)', why: 'शतृँ adds अत् (Nom.Sg -अन्). Gaṇa 1 stem पठ + अत् → पठन्!' },
  { prId: 'shatr',   dhatu: 'कृ',         prompt: 'कृ (गण 8) + शतृँ (पुं. प्र.एक.)', ans: 'कुर्वन्',  alts: ['कुर्वत्'],    en: 'doing', why: 'शतृँ is सार्वधातुक (श्-इत्), so Gaṇa-8 stem कुर्व् is used → कुर्वन्!' },
  { prId: 'shatr',   dhatu: 'गम्',        prompt: 'गम् + शतृँ (पुं. प्रथमा एक.)', ans: 'गच्छन्',    alts: ['गच्छत्'],    en: 'going', why: 'Gaṇa-1 stem गच्छ + शतृँ → गच्छन् (Fem. गच्छन्ती, Neut. गच्छत्)!' },
  { prId: 'shanach', dhatu: 'वन्द्',      prompt: 'वन्द् + शानच् (पुं. प्र.एक.)', ans: 'वन्दमानः',  alts: ['वन्दमान'],   en: 'saluting', why: 'अ-ending stem वन्द takes मुक् (म्) before आन → वन्दमानः!' },
  { prId: 'shanach', dhatu: 'कृ (+यक्)', prompt: 'कृ + यक् (कर्मणि) + शानच् (पुं.)', ans: 'क्रियमाणः', alts: ['क्रियमाण'], en: 'being done', why: 'Passive यक् gives क्रिय + मुक् + आन + णत्व (8.4.2) → क्रियमाणः!' },
  { prId: 'ktavatu', dhatu: 'गम्',        prompt: 'गम् + क्तवतुँ (पुं. प्र.एक.)', ans: 'गतवान्',    alts: ['गतवत्'],     en: 'went (masc.)', why: 'क्-इत् drops म् (गम्→ग) + तवत् → गतवान् (Fem. गतवती)!' },
  { prId: 'ktavatu', dhatu: 'पठ्',        prompt: 'पठ् + क्तवतुँ (पुं. प्र.एक.)', ans: 'पठितवान्',  alts: ['पठितवत्'],   en: 'read (past)', why: 'सेट् root पठ् inserts इ + तवत् → पठितवान्!' },
  { prId: 'kta',     dhatu: 'कृ',         prompt: 'कृ + क्त (नपुं. प्रथमा एक.)', ans: 'कृतम्',     alts: ['कृतः', 'कृत'], en: 'done / made', why: 'क्-इत् blocks Guṇa (कृ stays कृ, NOT कर्!) → कृतः / कृता / कृतम्!' },
  { prId: 'kta',     dhatu: 'बुध्',       prompt: 'बुध् + क्त (पुं. प्रथमा एक.)', ans: 'बुद्धः',    alts: ['बुद्ध'],     en: 'awakened', why: 'क्-इत् blocks Guṇa; त→ध (8.2.40) + ध्→द् (8.4.53) → बुद्धः!' },
  { prId: 'ktva',    dhatu: 'गम्',        prompt: 'गम् + क्त्वा (अव्ययम्)',        ans: 'गत्वा',     alts: [],            en: 'having gone', why: 'No prefix → क्त्वा; क्-इत् drops म् → गत्वा (indeclinable!)' },
  { prId: 'ktva',    dhatu: 'कृ',         prompt: 'नञ् अ + कृ + क्त्वा',         ans: 'अकृत्वा',   alts: [],            en: 'without doing', why: 'नञ् (अ-) does NOT trigger ल्यप् (7.1.37 समासेऽनञ्पूर्वे) → stays अकृत्वा!' },
  { prId: 'lyap',    dhatu: 'प्र + नम्', prompt: 'प्र + नम् + ल्यप् (अव्ययम्)',   ans: 'प्रणम्य',   alts: [],            en: 'having bowed', why: 'Upasarga प्र replaces क्त्वा with ल्यप् (-य) + णत्व → प्रणम्य!' },
  { prId: 'lyap',    dhatu: 'प्र + कृ',  prompt: 'प्र + कृ + ल्यप् (short ऋ!)',   ans: 'प्रकृत्य',  alts: [],            en: 'having made', why: 'Short-vowel root + पित् ल्यप् inserts तुक् (त्, 6.1.71) → प्रकृत्य!' },
  { prId: 'tumun',   dhatu: 'कृ',         prompt: 'कृ + तुमुँन् (अव्ययम्)',       ans: 'कर्तुम्',   alts: [],            en: 'in order to do', why: 'तुमुँन् triggers root Guṇa (कृ → कर्) + तुम् → कर्तुम्!' },
  { prId: 'tumun',   dhatu: 'नी',         prompt: 'नी + तुमुँन् (अव्ययम्)',       ans: 'नेतुम्',    alts: [],            en: 'in order to lead', why: 'तुमुँन् triggers Guṇa (नी → ने) + तुम् → नेतुम्!' },
  { prId: 'tavyat',  dhatu: 'कृ',         prompt: 'कृ + तव्यत् (नपुं. प्र.एक.)', ans: 'कर्तव्यम्', alts: ['कर्तव्यः', 'कर्तव्य'], en: 'duty / to be done', why: 'Same Guṇa stem as कर्तुम्! कृ → कर् + तव्य → कर्तव्यम्!' },
  { prId: 'aniyar',  dhatu: 'कृ',         prompt: 'कृ + अनीयर् (नपुं. प्र.एक.)', ans: 'करणीयम्',   alts: ['करणीयः', 'करणीय'], en: 'worthy to be done', why: 'Guṇa (कृ→कर्) + अनीय + णत्व (8.4.1/2) → करणीयम्!' },
  { prId: 'yat',     dhatu: 'दा',         prompt: 'दा + यत् (नपुं. प्रथमा एक.)', ans: 'देयम्',     alts: ['देयः', 'देय'], en: 'fit to be given', why: 'अचो यत् (3.1.97): final आ turns to ए (6.4.65) → देयम्!' },
  { prId: 'nyat',    dhatu: 'कृ',         prompt: 'कृ + ण्यत् (नपुं. प्र.एक.)',  ans: 'कार्यम्',   alts: ['कार्यः', 'कार्य'], en: 'work / to be done', why: 'ऋहलोर्ण्यत् (3.1.124): ण्-इत् forces Vṛddhi (कृ → कार्) → कार्यम्!' },
  { prId: 'kyap',    dhatu: 'शास्',       prompt: 'शास् + क्यप् (पुं. प्र.एक.)', ans: 'शिष्यः',    alts: ['शिष्य'],     en: 'student (to be taught)', why: 'एतिस्तुशास्... क्यप् (3.1.109): क्-इत् weakens शास्→शिष् → शिष्यः!' },
  { prId: 'trch',    dhatu: 'दा',         prompt: 'दा + तृच् (पुं. प्रथमा एक.)', ans: 'दाता',      alts: ['दातृ'],      en: 'giver', why: 'तृच् adds तृ (Nom.Sg -ता, Fem. दात्री, Neut. दातृ)!' },
  { prId: 'nvul',    dhatu: 'पठ्',        prompt: 'पठ् + ण्वुल् (पुं. प्र.एक.)', ans: 'पाठकः',     alts: ['पाठक'],      en: 'reader', why: 'वु→अक (7.1.1) + ण्-इत् Vṛddhi (पठ्→पाठ्) → पाठकः (Fem. पाठिका)!' },
  { prId: 'nini',    dhatu: 'ग्रह्',      prompt: 'ग्रह् + णिनिँ (पुं. प्र.एक.)', ans: 'ग्राही',    alts: ['ग्राहिन्'],   en: 'grasper / taker', why: 'ण्-इत् Vṛddhi (ग्रह्→ग्राह्) + इन् → ग्राहिन् (Nom.Sg ग्राही)!' },
  { prId: 'ach',     dhatu: 'पच्',        prompt: 'पच् (पचादि) + अच् (पुं.)',    ans: 'पचः',       alts: ['पच'],        en: 'cook', why: 'पचादि अच् adds plain अ (no Vṛddhi!) → पचः (vs घञ् पाकः)!' },
  { prId: 'lyu',     dhatu: 'रम्',        prompt: 'रम् (नन्द्यादि) + ल्यु (पुं.)', ans: 'रमणः',      alts: ['रमण'],       en: 'one who delights', why: 'यु→अन (7.1.1) + णत्व → 3-Liṅga agent रमणः (vs neuter ल्युट् रमणम्)!' },
  { prId: 'an',      dhatu: 'कुम्भ+कृ',  prompt: 'कुम्भ + कृ + अण् (पुं.)',     ans: 'कुम्भकारः', alts: ['कुम्भकार'],  en: 'potter', why: 'कर्मण्यण् (3.2.1): ण्-इत् forces Vṛddhi (कृ→कार) → कुम्भकारः!' },
  { prId: 'ka',      dhatu: 'जल+दा',     prompt: 'जल + दा + क (पुं. प्र.एक.)',  ans: 'जलदः',      alts: ['जलद'],       en: 'cloud (water-giver)', why: 'आतोऽनुपसर्गे कः (3.2.3): क्-इत् drops आ of दा → जलदः!' },
  { prId: 'kvip',    dhatu: 'इन्द्र+जि', prompt: 'इन्द्र + जि + क्विप् (पुं.)', ans: 'इन्द्रजित्', alts: [],           en: 'conqueror of Indra', why: 'क्विप् vanishes completely (∅) + पित् तुक् (त्) after short इ → इन्द्रजित्!' },
  { prId: 'ta_krt',  dhatu: 'निशा+चर्',  prompt: 'निशा + चर् + ट (पुं.)',       ans: 'निशाचरः',   alts: ['निशाचर'],    en: 'night-wanderer', why: 'चरेष्टः (3.2.16): short अ (no Vṛddhi!), Fem. निशाचरी via टित् ङीप्!' },
  { prId: 'da_krt',  dhatu: 'जल+जन्',    prompt: 'जल + जन् + ड (नपुं.)',        ans: 'जलजम्',     alts: ['जलजः', 'जलज'], en: 'lotus (water-born)', why: 'सप्तम्यां जनेर्डः (3.2.97): ड्-इत् chops -अन् (टेलोपः) → जलजम्!' },
  { prId: 'khach',   dhatu: 'प्रिय+वद्', prompt: 'प्रिय + वद् + खच् (पुं.)',    ans: 'प्रियंवदः', alts: ['प्रियंवद'],  en: 'sweet-speaker', why: 'प्रियवशे वदः खच् (3.2.38): ख्-इत् inserts मुम् (ं) → प्रियंवदः!' },
  { prId: 'lyut',    dhatu: 'पठ्',        prompt: 'पठ् + ल्युट् (भाव · नपुं.)',  ans: 'पठनम्',     alts: ['पठन'],       en: 'the act of reading', why: 'ल्युट् (यु→अन 7.1.1) in भाव is ALWAYS neuter → पठनम्!' },
  { prId: 'ghan',    dhatu: 'पच्',        prompt: 'पच् + घञ् (भाव · पुं.)',      ans: 'पाकः',      alts: ['पाक'],       en: 'cooking', why: 'घञ्: ञ् forces Vṛddhi (प→पा) + घ् flips च्→क् (7.3.52) → Always Masc. पाकः!' },
  { prId: 'ktin',    dhatu: 'भज्',        prompt: 'भज् + क्तिन् (भाव · स्त्री.)', ans: 'भक्तिः',    alts: ['भक्ति'],     en: 'devotion', why: 'स्त्रियां क्तिन् (3.3.94): क् blocks Guṇa, ज्→क् (8.2.30) → Always Fem. भक्तिः!' },
  { prId: 'ap',      dhatu: 'भू',         prompt: 'भू + अप् (भाव · पुं.)',       ans: 'भवः',       alts: ['भव'],        en: 'existence / becoming', why: 'ॠदोरप् (3.3.57): Guṇa only (भू→भो→भव्), Always Masc. भवः (vs घञ् भावः)!' },
  { prId: 'ang',     dhatu: 'भिद्',       prompt: 'भिद् + अङ् (+ टाप् · स्त्री.)', ans: 'भिदा',     alts: [],            en: 'splitting / distinction', why: 'षिद्भिदादिभ्योऽङ् (3.3.104): ङ् blocks Guṇa + टाप् (-आ) → Always Fem. भिदा!' },
  { prId: 'yuch',    dhatu: 'रच्',        prompt: 'रच् (चुरादि) + युच् (+ टाप्)', ans: 'रचना',     alts: [],            en: 'creation / composition', why: 'ण्यासश्रन्थो युच् (3.3.107): यु→अन + Fem. टाप् → Always Fem. रचना!' },
  { prId: 'a_san',   dhatu: 'ज्ञा+सन्',  prompt: 'ज्ञा + सन् + अ (+ टाप्)',      ans: 'जिज्ञासा',  alts: [],            en: 'desire to know', why: 'अ प्रत्ययात् (3.3.102): desiderative जिज्ञास् + अ + टाप् → Always Fem. जिज्ञासा!' },
];

const VIBHAKTI_TRAPS = [
  {
    prId: 'lyut',
    prompt: 'In "___ ग्रन्थस्य पठनम्" (Reading of the book by Rāma — BOTH कर्ता & कर्म are present with भाव ल्युट्), which Vibhakti MUST राम take?',
    correct: 'तृतीया — रामेण (2.3.66 उभयप्राप्तौ कर्मणि)',
    distractors: [
      'षष्ठी — रामस्य (both take षष्ठी)',
      'प्रथमा — रामः (अभिहित कर्ता)',
      'द्वितीया — रामम् (कर्म)',
    ],
    why: 'With भाव ल्युट्, BOTH कर्ता and कर्म are अनभिहित. Alone each takes षष्ठी (2.3.65), but when BOTH appear together, 2.3.66 locks कर्म in षष्ठी (ग्रन्थस्य) and pushes कर्ता to तृतीया (रामेण)!',
  },
  {
    prId: 'tavyat',
    prompt: 'With कृत्य pratyayas ("___ कर्तव्यम्" = should be done by me), which Vibhakti can the unexpressed कर्ता take by 2.3.71?',
    correct: 'तृतीया OR षष्ठी — मया OR मम (2.3.71 कृत्यानां कर्तरि वा)',
    distractors: [
      'ONLY तृतीया — मया (षष्ठी is forbidden)',
      'ONLY षष्ठी — मम (तृतीया is forbidden)',
      'प्रथमा — अहम् (कर्ता is अभिहित)',
    ],
    why: '2.3.71 कृत्यानां कर्तरि वा explicitly makes षष्ठी OPTIONAL for the कर्ता of all 5 कृत्य pratyayas (तव्यत्, अनीयर्, यत्, ण्यत्, क्यप्) → BOTH "मया कर्तव्यम्" and "मम कर्तव्यम्" are valid!',
  },
  {
    prId: 'shatr',
    prompt: 'In "बालकः ___ पठन् अस्ति" (The boy is reading the lesson), why MUST पाठ be द्वितीया (पाठम्) and NOT षष्ठी (पाठस्य)?',
    correct: '2.3.69 forbids षष्ठी with शतृँ/शानच् (ल-आदेश) → कर्म stays द्वितीया!',
    distractors: [
      'Because शतृँ has अभिहित = कर्म ★',
      'Because शतृँ is an अव्ययम्',
      'Because पाठ is an अकर्मक noun',
    ],
    why: '2.3.69 न लोकाव्ययनिष्ठाखलर्थतृनाम् blocks 2.3.65 षष्ठी for शतृँ, शानच्, क्त, क्तवतुँ, क्त्वा, ल्यप्, and तुमुँन् — so कर्म MUST stay in द्वितीया (पाठं पठन्)!',
  },
  {
    prId: 'trch',
    prompt: 'In "___ अपहर्तारं श्रीरामं नमामि" (I bow to Śrī Rāma, remover of calamities), why is आपद् in षष्ठी (आपदाम्) instead of द्वितीया?',
    correct: '2.3.65 कर्तृकर्मणोः कृति — with तृच् (अपहर्तृ), अनभिहित कर्म takes षष्ठी!',
    distractors: [
      'Because तृच् has अभिहित = कर्म ★',
      'Because नमामि requires षष्ठी',
      'Because तृच् is a कृत्य pratyaya',
    ],
    why: 'तृच् (and ण्वुल्) express कर्तृ ★ and are NOT on the 2.3.69 block list — so their unexpressed कर्म takes षष्ठी by 2.3.65 (आपदाम् अपहर्तारम्, सम्पदां दातारम्)!',
  },
  {
    prId: 'kta',
    prompt: 'Why is "रामः वनं गतः" active (रामः in प्रथमा, वनम् in द्वितीया), while "रामेण ग्रन्थः पठितः" is passive (रामेण in तृतीया)?',
    correct: '3.4.72 makes क्त कर्तृ-अभिहित ★ on motion/intransitive roots (गम्) vs कर्म ★ on पठ्!',
    distractors: [
      'Because गतः uses क्तवतुँ instead of क्त',
      'Because गम् is always आत्मनेपदी',
      'Because वनम् is in प्रथमा here',
    ],
    why: 'Normally क्त is कर्म/भाव (3.4.70: रामेण ग्रन्थः पठितः). But 3.4.72 गत्यर्थाकर्मक... allows क्त in कर्तृ ★ for motion & intransitive roots → रामः वनं गतः!',
  },
  {
    prId: 'ktva',
    prompt: 'In "रामः ___ हत्वा अयोध्याम् अगच्छत्" (Having slain Rāvaṇa, Rāma went to Ayodhyā), which Vibhakti does रावण take?',
    correct: 'द्वितीया — रावणम् (2.3.69 forbids षष्ठी with अव्यय क्त्वा!)',
    distractors: [
      'षष्ठी — रावणस्य (by 2.3.65)',
      'प्रथमा — रावणः (अभिहित कर्म)',
      'तृतीया — रावणेन (by 2.3.66)',
    ],
    why: 'क्त्वा, ल्यप्, and तुमुँन् are अव्यय Kṛdantas — protected by 2.3.69 न लोकाव्यय..., so their unexpressed कर्म ALWAYS takes द्वितीया (रावणं हत्वा)!',
  },
  {
    prId: 'tavyat',
    prompt: 'Why does "मम कर्तव्यम्" (it is my duty — NO 1st-case object noun) ALWAYS stay neuter singular कर्तव्यम् (NEVER कर्तव्यः)?',
    correct: 'With NO object, अभिहित = भाव ★ (3.4.70) → locked forever to नपुं. एक.!',
    distractors: [
      'Because मम is neuter singular',
      'Because तव्यत् is always an अव्ययम्',
      'Because कृ is an अकर्मक root',
    ],
    why: 'Whenever a passive/कृत्य Kṛdanta has NO 1st-case object noun, its 1-Hot slot is भाव ★ (3.4.70), which locks gender & number strictly to नपुं. एक. (कर्तव्यम्, हसितम्, भवितव्यम्)!',
  },
  {
    prId: 'ktavatu',
    prompt: 'In "सीता रामायणं ___" (Sītā read the Rāmāyaṇa — using क्तवतुँ), which form agrees correctly?',
    correct: 'पठितवती (Fem. Sg. — समानाधिकरणम् with कर्ता सीता!)',
    distractors: [
      'पठितवान् (Masc. Sg.)',
      'पठितवत् (Neut. Sg. matching रामायणम्)',
      'पठितम् (Passive क्त)',
    ],
    why: 'क्तवतुँ has अभिहित = कर्तृ ★! So it matches the कर्ता (सीता = Fem. Sg.) in Liṅga, Vacana, and Vibhakti → पठितवती (NOT neuter matching रामायणम्)!',
  },
  {
    prId: 'aniyar',
    prompt: 'In "कविना ___ काव्यं रचनीयम् / ___ श्लोकः पठनीयः", what controls the Liṅga of अनीयर्?',
    correct: 'The कर्म (Object) — समानाधिकरणम् with अभिहित कर्म ★!',
    distractors: [
      'The कर्ता (कविना)',
      'Always fixed Feminine (नित्य-स्त्री.)',
      'Always fixed Neuter regardless of object',
    ],
    why: 'कृत्य pratyayas on transitive roots express कर्म ★, so they copy the Gender, Number, and Case of the Object (पठनीयः श्लोकः, पठनीया गीता, पठनीयं काव्यम्)!',
  },
  {
    prId: 'ghan',
    prompt: 'In "रामस्य ___ (पाकः)" vs "सीतायाः ___ (पाकः)", why does पाकः stay Masculine even when the cook is Sītā?',
    correct: 'घञ् is नित्य-पुंल्लिङ्ग (भाव ★ — no समानाधिकरणम् with कर्ता!)',
    distractors: [
      'Because पाकः is an अव्ययम्',
      'It should become पाका for Sītā',
      'Because सीतायाः is in षष्ठी',
    ],
    why: 'भाव-वाचक nouns like घञ् (Always Masc.), क्तिन् (Always Fem.), and ल्युट् (Always Neut.) have fixed नित्यलिङ्ग — they NEVER copy the gender of their कर्ता or कर्म!',
  },
  {
    prId: 'ktin',
    prompt: 'Why is "रामस्य गतिः" (Rāma\'s motion) Feminine even though राम is Masculine?',
    correct: 'क्तिन् (3.3.94 स्त्रियां क्तिन्) is ALWAYS नित्य-स्त्रीलिङ्ग (भाव ★)!',
    distractors: [
      'Because गम् is a feminine root',
      'Because रामस्य is in षष्ठी',
      'Because गतिः is an अव्ययम्',
    ],
    why: '3.3.94 स्त्रियां क्तिन् locks every क्तिन् noun (गतिः, भक्तिः, मुक्तिः, मतिः, शान्तिः) to feminine gender forever — zero agreement with the agent!',
  },
  {
    prId: 'tumun',
    prompt: 'In "बालिकाः फलं ___ उद्यानं गच्छन्ति" (The girls go to the garden to eat fruit), how does तुमुँन् decline for Fem. Pl. बालिकाः?',
    correct: 'भोक्तुम् — ZERO change! तुमुँन् is an अव्ययम्!',
    distractors: [
      'भोक्तुमाः (Fem. Pl.)',
      'भोक्त्र्यः (Fem. Pl.)',
      'भोक्तुमानि (Neut. Pl.)',
    ],
    why: 'तुमुँन् (along with क्त्वा & ल्यप्) is an अव्ययम् — completely frozen across all genders, numbers, and cases!',
  },
];

const SENTENCE_ITEMS = [
  { prId: 'shatr',   sent: 'बालकः पुस्तकं [पठन्] हसति।', en: 'While reading the book, the boy laughs.', word: 'पठन्', hint: 'Ongoing active action (-अन्) with द्वितीया कर्म' },
  { prId: 'shanach', sent: 'शिष्यः गुरुं [वन्दमानः] वदति।', en: 'Saluting the teacher, the student speaks.', word: 'वन्दमानः', hint: 'Atmanepadī ongoing (-मानः)' },
  { prId: 'shanach', sent: 'छात्रेण [पठ्यमानः] ग्रन्थः सुन्दरः।', en: 'The book being read by the student is lovely.', word: 'पठ्यमानः', hint: 'Passive यक् + -मानः ("being read")' },
  { prId: 'ktavatu', sent: 'रामः रावणं [हतवान्]।', en: 'Rāma slew Rāvaṇa.', word: 'हतवान्', hint: 'Active past tense (-तवान्) agreeing with रामः' },
  { prId: 'kta',     sent: 'रामेण ग्रन्थः [पठितः]।', en: 'The book was read by Rāma.', word: 'पठितः', hint: 'Passive past (-तः) agreeing with कर्म ग्रन्थः' },
  { prId: 'kta',     sent: 'सीता वनं [गता]।', en: 'Sītā went to the forest.', word: 'गता', hint: 'Motion root क्त (3.4.72) agreeing with कर्ता सीता' },
  { prId: 'ktva',    sent: 'भक्तः देवं [नत्वा] गृहं गच्छति।', en: 'Having bowed to God, the devotee goes home.', word: 'नत्वा', hint: 'No prefix + prior action (-त्वा, अव्ययम्)' },
  { prId: 'lyap',    sent: 'शिष्यः गुरुं [प्रणम्य] उपविशति।', en: 'Having bowed to the guru, the student sits.', word: 'प्रणम्य', hint: 'Prefix प्र- + prior action (-य, अव्ययम्)' },
  { prId: 'tumun',   sent: 'अहं संस्कृतं [पठितुम्] इच्छामि।', en: 'I wish to study Sanskrit.', word: 'पठितुम्', hint: 'Purpose / infinitive (-तुम्, अव्ययम्)' },
  { prId: 'tavyat',  sent: 'सदा सत्यं [वक्तव्यम्]।', en: 'Truth ought always to be spoken.', word: 'वक्तव्यम्', hint: 'Obligation (-तव्यम्) agreeing with सत्यम्' },
  { prId: 'aniyar',  sent: 'हिमालयः अतीव [दर्शनीयः] पर्वतः।', en: 'The Himalayas is a very sight-worthy mountain.', word: 'दर्शनीयः', hint: 'Worthiness (-अनीयः)' },
  { prId: 'yat',     sent: 'स्वच्छं जलं [पेयम्]।', en: 'Clean water is fit to be drunk.', word: 'पेयम्', hint: 'Vowel-root पा → पेयम् (3.1.97 अचो यत्)' },
  { prId: 'nyat',    sent: 'प्रतिदिनम् इदं [कार्यम्] कुरु।', en: 'Do this work every day.', word: 'कार्यम्', hint: 'ऋ-root कृ + Vṛddhi + य (3.1.124 ण्यत्)' },
  { prId: 'kyap',    sent: 'विनीतः [शिष्यः] विद्यां लभते।', en: 'A humble student attains knowledge.', word: 'शिष्यः', hint: 'शास् + weak stem (3.1.109 क्यप्)' },
  { prId: 'trch',    sent: 'आपदाम् [अपहर्तारं] श्रीरामं नमामि।', en: 'I bow to Śrī Rāma, remover of calamities.', word: 'अपहर्तारम्', hint: 'Agent (-तृ / -तारम्) with षष्ठी कर्म (2.3.65)' },
  { prId: 'nvul',    sent: 'वाल्मीकिः रामायणस्य [लेखकः]।', en: 'Vālmīki is the author of the Rāmāyaṇa.', word: 'लेखकः', hint: 'Agent (-अकः with Guṇa/Vṛddhi via ण्वुल्)' },
  { prId: 'nini',    sent: 'सः सदैव [सत्यवादी] अस्ति।', en: 'He is always a truth-speaker.', word: 'सत्यवादी', hint: 'Habitual agent (-इन् → -ई via णिनिँ)' },
  { prId: 'an',      sent: '[कुम्भकारः] सुन्दरं घटं रचयति।', en: 'The potter fashions a fine pot.', word: 'कुम्भकारः', hint: 'Upapada + Vṛddhi -कारः (3.2.1 कर्मण्यण्)' },
  { prId: 'ka',      sent: 'ईश्वरः [सर्वज्ञः] वर्तते।', en: 'God is all-knowing.', word: 'सर्वज्ञः', hint: 'Upapada + आ-root ज्ञा dropping आ (3.2.3 कः)' },
  { prId: 'kvip',    sent: 'सः महान् [वेदवित्] आसीत्।', en: 'He was a great knower of the Vedas.', word: 'वेदवित्', hint: 'Zero-suffix bare consonant root (क्विप्)' },
  { prId: 'da_krt',  sent: 'सरसि सुन्दरं [जलजम्] विकसति।', en: 'A lovely lotus blooms in the pond.', word: 'जलजम्', hint: 'जन् loses -अन् via ड्-इत् टेलोपः (3.2.97 ड)' },
  { prId: 'khach',   sent: 'सज्जनः सर्वदा [प्रियंवदः] भवति।', en: 'A noble person is always sweet-spoken.', word: 'प्रियंवदः', hint: 'Internal मुम् (-ं-) triggered by ख्-इत् (3.2.38 खच्)' },
  { prId: 'lyut',    sent: 'रामेण ग्रन्थस्य [पठनम्] क्रियते।', en: 'Reading of the book is done by Rāma.', word: 'पठनम्', hint: 'Neuter action noun (-अनम् via ल्युट्)' },
  { prId: 'ghan',    sent: 'कर्मफलस्य [त्यागः] शान्तिं ददाति।', en: 'Renunciation of fruit brings peace.', word: 'त्यागः', hint: 'Always Masc. + Vṛddhi + ज्→ग् (घञ्)' },
  { prId: 'ktin',    sent: 'ईश्वरे दृढा [भक्तिः] आवश्यकী।'.replace('ী', 'ी'), en: 'Firm devotion to God is essential.', word: 'भक्तिः', hint: 'Always Fem. abstract -तिः (3.3.94 क्तिन्)' },
  { prId: 'yuch',    sent: 'कवेः इयं [रचना] मनोहरा।', en: 'This composition of the poet is charming.', word: 'रचना', hint: 'Always Fem. -अना (3.3.107 युच् + टाप्)' },
  { prId: 'a_san',   sent: 'अथातो ब्रह्म-[जिज्ञासा]।', en: 'Now therefore, the inquiry (desire to know) into Brahman.', word: 'जिज्ञासा', hint: 'Reduplicated desiderative + Fem. -सा (3.3.102 अ)' },
];

// =========================================================================
// SIMPLE ROMAN / DEVANAGARI NORMALIZER FOR TYPED ANSWERS
// =========================================================================
export function normalizeKrdInput(raw) {
  if (!raw) return '';
  let s = String(raw).trim();
  if (/[\u0900-\u097F]/.test(s)) {
    return s.replace(/[।॥,.;!?]/g, '').replace(/\s+/g, ' ').replace(/ं(?=\s|$)/g, 'म्').trim();
  }
  const VOWS = [
    ['aa','आ','ा'], ['A','आ','ा'], ['ā','आ','ा'],
    ['ii','ई','ी'], ['I','ई','ी'], ['ī','ई','ी'],
    ['uu','ऊ','ू'], ['U','ऊ','ू'], ['ū','ऊ','ू'],
    ['RR','ॠ','ॄ'], ['R','ऋ','ृ'], ['ṛ','ऋ','ृ'],
    ['ai','ऐ','ै'], ['au','औ','ौ'],
    ['a','अ',''], ['i','इ','ि'], ['u','उ','ु'], ['e','ए','े'], ['o','ओ','ो'],
  ];
  const CONS = [
    ['kh','ख'], ['gh','घ'], ['ch','छ'], ['jh','झ'], ['Th','ठ'], ['Dh','ढ'],
    ['th','थ'], ['dh','ध'], ['ph','फ'], ['bh','भ'], ['sh','श'], ['Sh','ष'], ['S','ष'],
    ['~n','ञ'], ['~N','ङ'], ['ng','ङ'], ['ny','ञ'],
    ['k','क'], ['g','ग'], ['c','च'], ['j','ज'], ['T','ट'], ['D','ड'], ['N','ण'],
    ['ṭh','ठ'], ['ḍh','ढ'], ['ṭ','ट'], ['ḍ','ड'], ['ṇ','ण'], ['ś','श'], ['ṣ','ष'], ['ṅ','ङ'], ['ñ','ञ'],
    ['t','त'], ['d','द'], ['n','न'], ['p','प'], ['b','ब'], ['m','म'],
    ['y','य'], ['r','र'], ['l','ल'], ['v','व'], ['w','व'], ['s','स'], ['h','ह'],
  ];
  let out = '', i = 0, afterCons = false;
  while (i < s.length) {
    const ch = s[i];
    if (ch === ' ' || ch === '+' || ch === '-') {
      if (afterCons) { out += '्'; afterCons = false; }
      out += ch; i++; continue;
    }
    if (ch === 'M' || ch === 'ṃ') { afterCons = false; out += 'ं'; i++; continue; }
    if (ch === 'H' || ch === 'ḥ') { afterCons = false; out += 'ः'; i++; continue; }
    let hit = false;
    for (const [pat, ind, mat] of VOWS) {
      if (s.startsWith(pat, i)) {
        out += afterCons ? mat : ind;
        afterCons = false; i += pat.length; hit = true; break;
      }
    }
    if (hit) continue;
    for (const [pat, dev] of CONS) {
      if (s.startsWith(pat, i)) {
        if (afterCons) out += '्';
        out += dev; afterCons = true; i += pat.length; hit = true; break;
      }
    }
    if (!hit) { if (afterCons) { out += '्'; afterCons = false; } out += ch; i++; }
  }
  if (afterCons) out += '्';
  return out.replace(/ं(?=\s|$)/g, 'म्').trim();
}

function shuffle(arr) {
  const a = arr.slice();
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

function pickRandom(arr, recentKeys = [], keyFn = null) {
  if (!arr.length) return null;
  if (keyFn && arr.length > 1) {
    const fresh = arr.filter(x => !recentKeys.includes(keyFn(x)));
    if (fresh.length) return fresh[Math.floor(Math.random() * fresh.length)];
  }
  return arr[Math.floor(Math.random() * arr.length)];
}

export function getFamilyForPratyaya(prId) {
  return KRIDANTA_FAMILIES.find(f => f.ids.includes(prId)) || KRIDANTA_FAMILIES[0];
}

// =========================================================================
// 6-MODE ADAPTIVE QUIZ GENERATOR
// =========================================================================
export function generateKridantaQuizQuestion({ pratyayas, cheatsheetMeta, mode = 'mixed', scope = 'all', recentKeys = [] }) {
  const byId = new Map(pratyayas.map(p => [p.id, p]));

  // Resolve allowed Pratyaya IDs based on scope
  let allowedIds = pratyayas.map(p => p.id);
  if (Array.isArray(scope) && scope.length) {
    allowedIds = scope.filter(id => byId.has(id));
  } else if (typeof scope === 'string' && scope !== 'all') {
    const fam = KRIDANTA_FAMILIES.find(f => f.id === scope);
    if (fam) allowedIds = fam.ids.filter(id => byId.has(id));
    else if (byId.has(scope)) allowedIds = [scope];
  }
  if (!allowedIds.length) allowedIds = pratyayas.map(p => p.id);
  const allowedSet = new Set(allowedIds);

  // Pick effective mode
  const allModes = ['spot', 'derive', 'vibhakti', 'it', 'linga', 'sentence'];
  let activeMode = mode === 'mixed' ? allModes[Math.floor(Math.random() * allModes.length)] : mode;

  // Fallback gracefully if a narrowed scope has no vibhakti/sentence items
  if (activeMode === 'vibhakti' && !VIBHAKTI_TRAPS.some(v => allowedSet.has(v.prId))) {
    activeMode = 'spot';
  }
  if (activeMode === 'sentence' && !SENTENCE_ITEMS.some(s => allowedSet.has(s.prId))) {
    activeMode = 'spot';
  }
  if (activeMode === 'derive' && !DERIVE_ITEMS.some(d => allowedSet.has(d.prId))) {
    activeMode = 'spot';
  }

  // --- MODE 1: SPOT PRATYAYA FROM REAL WORD ---
  if (activeMode === 'spot') {
    const pool = DERIVE_ITEMS.filter(d => allowedSet.has(d.prId));
    const item = pickRandom(pool.length ? pool : DERIVE_ITEMS, recentKeys, d => 'spot_' + d.ans);
    const pr = byId.get(item.prId);
    const cm = cheatsheetMeta[item.prId];
    const eq = PR_EQ[item.prId];

    // Pick 3 plausible distractors (prefer same family or same tense!)
    const fam = getFamilyForPratyaya(pr.id);
    const sameFam = pratyayas.filter(p => p.id !== pr.id && fam.ids.includes(p.id));
    const others = pratyayas.filter(p => p.id !== pr.id && !fam.ids.includes(p.id));
    const distPrs = shuffle([...shuffle(sameFam).slice(0, 2), ...shuffle(others)]).slice(0, 3);

    const options = shuffle([
      { text: `${pr.name}  (adds: ${pr.added})`, isCorrect: true },
      ...distPrs.map(dp => ({
        text: `${dp.name}  (adds: ${dp.added})`,
        isCorrect: false,
        whyWrong: `${dp.name} gives ${cheatsheetMeta[dp.id]?.endShort || dp.added} (${cheatsheetMeta[dp.id]?.meaning || dp.brief}), not ${item.ans}.`,
      })),
    ]);

    return {
      key: 'spot_' + item.ans,
      mode: 'spot',
      prId: pr.id,
      pr,
      canType: false,
      promptTitle: `Which Kṛt pratyaya formed this word (${item.en})?`,
      promptBig: item.ans,
      promptSub: `Root cue: ${item.dhatu} • Spotter: ${cm?.cue || pr.added}`,
      correctAnswer: `${pr.name}  (adds: ${pr.added})`,
      acceptedAnswers: [pr.name, pr.rom.split(' ')[0]],
      options,
      explanation: `${item.why} (${eq?.sutra || ''} ${eq?.sutraSa || ''})`,
      mnemonic: cm?.mnem || pr.brief,
      labSeed: { prId: pr.id, dhatu: item.dhatu },
    };
  }

  // --- MODE 2: DERIVE KṚDANTA FROM DHĀTU + PRATYAYA ---
  if (activeMode === 'derive') {
    const pool = DERIVE_ITEMS.filter(d => allowedSet.has(d.prId));
    const item = pickRandom(pool.length ? pool : DERIVE_ITEMS, recentKeys, d => 'derive_' + d.ans);
    const pr = byId.get(item.prId);
    const cm = cheatsheetMeta[item.prId];
    const eq = PR_EQ[item.prId];

    // Pick 3 other derived forms as distractors (preferring same root or similar ending)
    const sameRoot = DERIVE_ITEMS.filter(d => d.ans !== item.ans && d.dhatu === item.dhatu);
    const diffRoot = DERIVE_ITEMS.filter(d => d.ans !== item.ans && d.dhatu !== item.dhatu);
    const dists = shuffle([...shuffle(sameRoot).slice(0, 2), ...shuffle(diffRoot)]).slice(0, 3);

    const options = shuffle([
      { text: item.ans, isCorrect: true },
      ...dists.map(d => ({
        text: d.ans,
        isCorrect: false,
        whyWrong: `${d.ans} comes from ${d.prompt} (${d.en}).`,
      })),
    ]);

    return {
      key: 'derive_' + item.ans,
      mode: 'derive',
      prId: pr.id,
      pr,
      canType: true,
      promptTitle: `Form the Kṛdanta (${item.en}):`,
      promptBig: item.prompt,
      promptSub: `Pratyaya adds: ${pr.added} • Sūtra: ${eq?.sutra || ''} ${eq?.sutraSa || ''}`,
      correctAnswer: item.ans,
      acceptedAnswers: [item.ans, ...(item.alts || [])],
      options,
      explanation: item.why,
      mnemonic: cm?.mnem || pr.brief,
      labSeed: { prId: pr.id, dhatu: item.dhatu },
    };
  }

  // --- MODE 3: 1-HOT ABHIHITA & VIBHAKTI TRAP ---
  if (activeMode === 'vibhakti') {
    const pool = VIBHAKTI_TRAPS.filter(v => allowedSet.has(v.prId));
    const item = pickRandom(pool.length ? pool : VIBHAKTI_TRAPS, recentKeys, v => 'vib_' + v.prId + '_' + v.prompt.slice(0, 18));
    const pr = byId.get(item.prId);
    const cm = cheatsheetMeta[item.prId];

    const options = shuffle([
      { text: item.correct, isCorrect: true },
      ...item.distractors.map(t => ({
        text: t,
        isCorrect: false,
        whyWrong: item.why,
      })),
    ]);

    return {
      key: 'vib_' + item.prId + '_' + item.prompt.slice(0, 18),
      mode: 'vibhakti',
      prId: pr.id,
      pr,
      canType: false,
      promptTitle: '1-Hot अभिहित & अनभिहित Vibhakti Trap:',
      promptBig: item.prompt,
      promptSub: `Pratyaya focus: ${pr.name} (${cm?.endShort || pr.added})`,
      correctAnswer: item.correct,
      acceptedAnswers: [item.correct],
      options,
      explanation: item.why,
      mnemonic: cm?.mnem || pr.brief,
      labSeed: { prId: pr.id },
    };
  }

  // --- MODE 4: इत्-MARKER & WHAT SURVIVES (अवशिष्टम्) ---
  if (activeMode === 'it') {
    const pool = pratyayas.filter(p => allowedSet.has(p.id));
    const pr = pickRandom(pool, recentKeys, p => 'it_' + p.id);
    const cm = cheatsheetMeta[pr.id];
    const eq = PR_EQ[pr.id];
    const itList = (pr.itNotes || []).map(n => `${n.ch} (${n.info})`).join(' • ') || 'No इत् markers dropped';

    const correctText = `Survives: ${pr.added}  |  ${eq?.suffix?.sub || itList}`;
    const others = shuffle(pratyayas.filter(p => p.id !== pr.id && p.added !== pr.added)).slice(0, 3);
    const options = shuffle([
      { text: correctText, isCorrect: true },
      ...others.map(op => ({
        text: `Survives: ${op.added}  |  ${PR_EQ[op.id]?.suffix?.sub || op.brief}`,
        isCorrect: false,
        whyWrong: `That describes ${op.name}, whereas ${pr.name} leaves ${pr.added} (${itList}).`,
      })),
    ]);

    return {
      key: 'it_' + pr.id,
      mode: 'it',
      prId: pr.id,
      pr,
      canType: false,
      promptTitle: 'Decode the इत्-markers & what actually survives (अवशिष्टम्):',
      promptBig: pr.name,
      promptSub: `Sūtra: ${eq?.sutra || ''} ${eq?.sutraSa || ''}`,
      correctAnswer: correctText,
      acceptedAnswers: [pr.added],
      options,
      explanation: `${pr.name} drops ${itList}, leaving "${pr.added}". ${eq?.trap || ''}`,
      mnemonic: cm?.mnem || pr.brief,
      labSeed: { prId: pr.id },
    };
  }

  // --- MODE 5: LIṄGA & AVYAYA CLASSIFIER ---
  if (activeMode === 'linga') {
    const pool = pratyayas.filter(p => allowedSet.has(p.id) && cheatsheetMeta[p.id]);
    const pr = pickRandom(pool, recentKeys, p => 'lg_' + p.id);
    const cm = cheatsheetMeta[pr.id];
    const eq = PR_EQ[pr.id];

    const lgBucket = (id) => {
      const m = cheatsheetMeta[id];
      if (!m) return 'विशेष्यनिघ्न (3-Liṅga — changes to match noun)';
      if (m.lgType === 'avy') return 'अव्ययम् (Indeclinable — ZERO gender/case changes ever!)';
      if (m.lgType === 'fixed') {
        if (m.linga.includes('पुंल्लिङ्ग')) return 'नित्य-पुंल्लिङ्ग (ALWAYS Masculine — रामवत्)';
        if (m.linga.includes('स्त्रीलिङ्ग')) return 'नित्य-स्त्रीलिङ्ग (ALWAYS Feminine — मतिवत् / रमावत्)';
        return 'नित्य-नपुंसकलिङ्ग (ALWAYS Neuter in भाव — फलवत्)';
      }
      return 'विशेष्यनिघ्न (3-Liṅga — changes to match noun in समानाधिकरणम्)';
    };

    const allBuckets = [
      'विशेष्यनिघ्न (3-Liṅga — changes to match noun in समानाधिकरणम्)',
      'अव्ययम् (Indeclinable — ZERO gender/case changes ever!)',
      'नित्य-पुंल्लिङ्ग (ALWAYS Masculine — रामवत्)',
      'नित्य-स्त्रीलिङ्ग (ALWAYS Feminine — मतिवत् / रमावत्)',
      'नित्य-नपुंसकलिङ्ग (ALWAYS Neuter in भाव — फलवत्)',
    ];
    const correct = lgBucket(pr.id);
    const dists = shuffle(allBuckets.filter(b => b !== correct)).slice(0, 3);
    const options = shuffle([
      { text: correct, isCorrect: true },
      ...dists.map(d => ({
        text: d,
        isCorrect: false,
        whyWrong: `${pr.name} (${cm.ex.split(',')[0]}) is ${correct}.`,
      })),
    ]);

    return {
      key: 'lg_' + pr.id,
      mode: 'linga',
      prId: pr.id,
      pr,
      canType: false,
      promptTitle: 'How does Liṅga (Gender) behave for this Kṛt pratyaya?',
      promptBig: `${pr.name}  (${cm.ex.split(',')[0].trim()})`,
      promptSub: `Meaning: ${cm.meaning}`,
      correctAnswer: correct,
      acceptedAnswers: [correct],
      options,
      explanation: `${cm.linga.replace(/<[^>]+>/g, '')} ${eq?.trap || ''}`,
      mnemonic: cm.mnem,
      labSeed: { prId: pr.id },
    };
  }

  // --- MODE 6: IN-SENTENCE KṚDANTA SPOTTER ---
  const pool = SENTENCE_ITEMS.filter(s => allowedSet.has(s.prId));
  const item = pickRandom(pool.length ? pool : SENTENCE_ITEMS, recentKeys, s => 'sent_' + s.word);
  const pr = byId.get(item.prId);
  const cm = cheatsheetMeta[item.prId];
  const eq = PR_EQ[item.prId];

  const fam = getFamilyForPratyaya(pr.id);
  const sameFam = pratyayas.filter(p => p.id !== pr.id && fam.ids.includes(p.id));
  const others = pratyayas.filter(p => p.id !== pr.id && !fam.ids.includes(p.id));
  const distPrs = shuffle([...shuffle(sameFam).slice(0, 2), ...shuffle(others)]).slice(0, 3);

  const options = shuffle([
    { text: `${pr.name} (${cm?.endShort || pr.added})`, isCorrect: true },
    ...distPrs.map(dp => ({
      text: `${dp.name} (${cheatsheetMeta[dp.id]?.endShort || dp.added})`,
      isCorrect: false,
      whyWrong: `${dp.name} means "${cheatsheetMeta[dp.id]?.meaning || dp.brief}", whereas [${item.word}] uses ${pr.name}.`,
    })),
  ]);

  return {
    key: 'sent_' + item.word,
    mode: 'sentence',
    prId: pr.id,
    pr,
    canType: false,
    promptTitle: 'Identify the Kṛt pratyaya inside the [bracketed] word:',
    sentence: item.sent,
    sentenceEn: item.en,
    promptBig: item.word,
    promptSub: item.hint,
    correctAnswer: `${pr.name} (${cm?.endShort || pr.added})`,
    acceptedAnswers: [pr.name],
    options,
    explanation: `[${item.word}] is formed with ${pr.name} (${eq?.sutra || ''} ${eq?.sutraSa || ''}) — ${item.hint}.`,
    mnemonic: cm?.mnem || pr.brief,
    labSeed: { prId: pr.id },
  };
}

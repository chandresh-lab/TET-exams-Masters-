import { DifficultyLevel, ExamFilter, ExamType, PaperType, Question, SubjectCode } from '../types';
import { inferQuestionDifficulty, stableStringHash } from '../utils/questionDifficulty';
export { inferQuestionDifficulty };
import { SUBJECT_POOLS, CuratedTemplate, CorePoolSubject } from './subjectPools';
import {
  GK_CA_POOL,
  TEACHING_SKILLS_POOL,
  COMPUTER_IT_POOL,
  REASONING_CURATED_POOL,
  generateReasoningQuestion,
} from './superTetPools';
import {
  TGT_PGT_HINDI_POOL,
  TGT_PGT_ENGLISH_POOL,
  TGT_PGT_SANSKRIT_POOL,
  TGT_PGT_SCIENCE_POOL,
  TGT_PGT_SST_POOL,
  generateTgtPgtMathQuestion,
} from './tgtPgtPools';

export const AVAILABLE_YEARS = [2017, 2018, 2019, 2020, 2021, 2022, 2023, 2024, 2025, 2026];
export const SUPER_TET_YEARS = [2018, 2019, 2021, 2022, 2023, 2024, 2025, 2026];
export const TGT_PGT_YEARS = [2013, 2016, 2019, 2021, 2022, 2024, 2025, 2026];
export const ALL_PAPER_YEARS = [2013, 2016, 2017, 2018, 2019, 2020, 2021, 2022, 2023, 2024, 2025, 2026];

export const AVAILABLE_EXAMS = [
  'UPTET',
  'CTET',
  'SUPER_TET_PRT',
  'SUPER_TET_JUNIOR',
  'TGT',
  'PGT',
] as const;

export const AVAILABLE_PAPERS = ['Paper 1', 'Paper 2'] as const;

export const EXAM_YEARS_BY_EXAM: Record<ExamType, number[]> = {
  UPTET: AVAILABLE_YEARS,
  CTET: AVAILABLE_YEARS,
  SUPER_TET_PRT: SUPER_TET_YEARS,
  SUPER_TET_JUNIOR: SUPER_TET_YEARS,
  TGT: TGT_PGT_YEARS,
  PGT: TGT_PGT_YEARS,
};

export interface ExamMetaInfo {
  id: ExamType;
  shortName: string;
  badgeHi: string;
  badgeEn: string;
  titleHi: string;
  titleEn: string;
  subtitleHi: string;
  subtitleEn: string;
  paperQuestionCount: number;
  durationMinutes: number;
  yearsLabel: string;
  paper1TagHi: string;
  paper1TagEn: string;
  paper1TitleHi: string;
  paper1TitleEn: string;
  paper1DescHi: string;
  paper1DescEn: string;
  paper2TagHi: string;
  paper2TagEn: string;
  paper2TitleHi: string;
  paper2TitleEn: string;
  paper2DescHi: string;
  paper2DescEn: string;
}

export const EXAM_METADATA: Record<ExamType, ExamMetaInfo> = {
  UPTET: {
    id: 'UPTET',
    shortName: 'UPTET',
    badgeHi: 'उत्तर प्रदेश',
    badgeEn: 'Uttar Pradesh',
    titleHi: 'UPTET',
    titleEn: 'UPTET',
    subtitleHi: 'उत्तर प्रदेश शिक्षक पात्रता परीक्षा',
    subtitleEn: 'Uttar Pradesh Teachers Eligibility Test',
    paperQuestionCount: 150,
    durationMinutes: 150,
    yearsLabel: '2017 - 2026',
    paper1TagHi: 'कक्षा 1 से 5',
    paper1TagEn: 'Class 1 to 5',
    paper1TitleHi: 'पेपर 1 (प्राथमिक)',
    paper1TitleEn: 'Paper 1 (Primary)',
    paper1DescHi: 'CDP, हिंदी, अंग्रेजी/संस्कृत, गणित, पर्यावरण (150 अंक)',
    paper1DescEn: 'CDP, Hindi, English/Sanskrit, Maths, EVS (150 Marks)',
    paper2TagHi: 'कक्षा 6 से 8',
    paper2TagEn: 'Class 6 to 8',
    paper2TitleHi: 'पेपर 2 (उच्च प्राथमिक)',
    paper2TitleEn: 'Paper 2 (Upper Primary)',
    paper2DescHi: 'CDP, हिंदी, अंग्रेजी, गणित एवं विज्ञान / सामाजिक अध्ययन (150 अंक)',
    paper2DescEn: 'CDP, Hindi, English, Maths & Science / Social Studies (150 Marks)',
  },
  CTET: {
    id: 'CTET',
    shortName: 'CTET',
    badgeHi: 'केंद्रीय CBSE',
    badgeEn: 'Central CBSE',
    titleHi: 'CTET',
    titleEn: 'CTET',
    subtitleHi: 'केंद्रीय शिक्षक पात्रता परीक्षा (CBSE)',
    subtitleEn: 'Central Teacher Eligibility Test (CBSE)',
    paperQuestionCount: 150,
    durationMinutes: 150,
    yearsLabel: '2017 - 2026',
    paper1TagHi: 'कक्षा 1 से 5',
    paper1TagEn: 'Class 1 to 5',
    paper1TitleHi: 'पेपर 1 (प्राथमिक)',
    paper1TitleEn: 'Paper 1 (Primary)',
    paper1DescHi: 'शिक्षण शास्त्र, हिंदी, अंग्रेजी, गणित, पर्यावरण (150 अंक)',
    paper1DescEn: 'Pedagogy, Hindi, English, Maths, EVS (150 Marks)',
    paper2TagHi: 'कक्षा 6 से 8',
    paper2TagEn: 'Class 6 to 8',
    paper2TitleHi: 'पेपर 2 (उच्च प्राथमिक)',
    paper2TitleEn: 'Paper 2 (Upper Primary)',
    paper2DescHi: 'शिक्षण शास्त्र, भाषा, विज्ञान-गणित / सामाजिक अध्ययन (150 अंक)',
    paper2DescEn: 'Pedagogy, Languages, Sci-Maths / Social Studies (150 Marks)',
  },
  SUPER_TET_PRT: {
    id: 'SUPER_TET_PRT',
    shortName: 'Super TET PRT',
    badgeHi: 'सहायक अध्यापक भर्ती',
    badgeEn: 'Assistant Teacher PRT',
    titleHi: 'Super TET Primary',
    titleEn: 'Super TET Primary',
    subtitleHi: 'प्राथमिक सहायक अध्यापक (कक्षा 1-5 · 1,200+ प्रश्न)',
    subtitleEn: 'UP Primary Assistant Teacher (Class 1–5 · 1,200 MCQs)',
    paperQuestionCount: 150,
    durationMinutes: 150,
    yearsLabel: '2018 - 2026',
    paper1TagHi: 'कक्षा 1 से 5 · सेट A',
    paper1TagEn: 'Class 1–5 · Set A',
    paper1TitleHi: 'पेपर 1 (पूर्ण PRT पाठ्यक्रम)',
    paper1TitleEn: 'Paper 1 (Full PRT Syllabus)',
    paper1DescHi: 'भाषा (40), विज्ञान-गणित (30), GK/CA (30), शिक्षण/जीवन कौशल (30), रीजनिंग/IT',
    paper1DescEn: 'Languages (40), Sci-Maths (30), GK/CA (30), Teaching/Life Skills (30), IT',
    paper2TagHi: 'कक्षा 1 से 5 · सेट B',
    paper2TagEn: 'Class 1–5 · Set B',
    paper2TitleHi: 'पेपर 2 (अभ्यास श्रृंखला B)',
    paper2TitleEn: 'Paper 2 (PRT Practice Series B)',
    paper2DescHi: '150 द्विभाषी प्रश्न: समसामयिकी, शिक्षण कौशल, तर्कशक्ति एवं विषय ज्ञान',
    paper2DescEn: '150 Bilingual MCQs: Current Affairs, Pedagogy, Reasoning & Core Subjects',
  },
  SUPER_TET_JUNIOR: {
    id: 'SUPER_TET_JUNIOR',
    shortName: 'Super TET Junior',
    badgeHi: 'एडेड जूनियर हाईस्कूल',
    badgeEn: 'Junior Aided Class 6–8',
    titleHi: 'Super TET Junior',
    titleEn: 'Super TET Junior',
    subtitleHi: 'जूनियर हाईस्कूल शिक्षक भर्ती (कक्षा 6-8 · 1,200+ प्रश्न)',
    subtitleEn: 'Aided Junior High School Teacher (Class 6–8 · 1,200 MCQs)',
    paperQuestionCount: 150,
    durationMinutes: 150,
    yearsLabel: '2018 - 2026',
    paper1TagHi: 'सामान्य ज्ञान + भाषा / SST',
    paper1TagEn: 'Part A + Language / SST',
    paper1TitleHi: 'पेपर 1 (भाषा एवं सामाजिक अध्ययन)',
    paper1TitleEn: 'Paper 1 (Languages & Social Studies)',
    paper1DescHi: 'अनिवार्य GK/रीजनिंग (50) + हिंदी, अंग्रेजी, संस्कृत एवं सामाजिक विज्ञान (100)',
    paper1DescEn: 'Compulsory GK/Reasoning (50) + Hindi, English, Sanskrit & SST (100)',
    paper2TagHi: 'सामान्य ज्ञान + गणित/विज्ञान',
    paper2TagEn: 'Part A + Maths & Science',
    paper2TitleHi: 'पेपर 2 (गणित एवं विज्ञान वर्ग)',
    paper2TitleEn: 'Paper 2 (Maths & Science Track)',
    paper2DescHi: 'अनिवार्य GK/रीजनिंग/ICT (50) + उच्च प्राथमिक गणित एवं विज्ञान (100)',
    paper2DescEn: 'Compulsory GK/Reasoning/ICT (50) + Upper Primary Maths & Science (100)',
  },
  TGT: {
    id: 'TGT',
    shortName: 'UP TGT',
    badgeHi: 'प्रशिक्षित स्नातक (9–10)',
    badgeEn: 'UPSESSB TGT Class 9–10',
    titleHi: 'TGT (9-10)',
    titleEn: 'TGT (Class 9–10)',
    subtitleHi: 'प्रशिक्षित स्नातक शिक्षक — वर्षवार पेपर (1,000+ प्रश्न)',
    subtitleEn: 'Trained Graduate Teacher Year-wise Papers (1,000 MCQs)',
    paperQuestionCount: 125,
    durationMinutes: 120,
    yearsLabel: '2013 - 2026',
    paper1TagHi: 'कला / भाषा / सामाजिक वर्ग',
    paper1TagEn: 'Humanities & Languages',
    paper1TitleHi: 'पेपर 1 (साहित्य एवं सामाजिक विषय)',
    paper1TitleEn: 'Paper 1 (Languages & Social Studies)',
    paper1DescHi: 'हिंदी साहित्य, English Literature, संस्कृत एवं इतिहास/राजनीति/भूगोल (125 प्रश्न)',
    paper1DescEn: 'Hindi Sahitya, English Lit, Sanskrit & History/Polity/Geo/Econ (125 Qs)',
    paper2TagHi: 'गणित एवं विज्ञान वर्ग',
    paper2TagEn: 'Maths & Science Stream',
    paper2TitleHi: 'पेपर 2 (गणित एवं विज्ञान)',
    paper2TitleEn: 'Paper 2 (Maths & Science)',
    paper2DescHi: 'उच्च गणित (कलन/बीजगणित/ज्यामिति) एवं भौतिक-रसायन-जीव विज्ञान (125 प्रश्न)',
    paper2DescEn: 'Higher Maths (Algebra/Calculus/Coord) & Physics/Chem/Biology (125 Qs)',
  },
  PGT: {
    id: 'PGT',
    shortName: 'UP PGT',
    badgeHi: 'प्रवक्ता वर्ग (11–12)',
    badgeEn: 'UPSESSB PGT Class 11–12',
    titleHi: 'PGT (11-12)',
    titleEn: 'PGT (Class 11–12)',
    subtitleHi: 'प्रवक्ता संवर्ग (Post Graduate) — वर्षवार पेपर (1,000+ प्रश्न)',
    subtitleEn: 'Post Graduate Teacher Year-wise Papers (1,000 MCQs)',
    paperQuestionCount: 125,
    durationMinutes: 120,
    yearsLabel: '2013 - 2026',
    paper1TagHi: 'कला / भाषा / मानविकी वर्ग',
    paper1TagEn: 'Humanities & Languages',
    paper1TitleHi: 'पेपर 1 (साहित्य एवं मानविकी प्रवक्ता)',
    paper1TitleEn: 'Paper 1 (Languages & Humanities PGT)',
    paper1DescHi: 'हिंदी काव्यशास्त्र, English Criticism, संस्कृत, इतिहास, अर्थशास्त्र (125 प्रश्न)',
    paper1DescEn: 'Hindi Poetics, Literary Criticism, Sanskrit, History, Economics (125 Qs)',
    paper2TagHi: 'गणित एवं विज्ञान प्रवक्ता',
    paper2TagEn: 'Maths & Science PGT',
    paper2TitleHi: 'पेपर 2 (उच्च गणित एवं विज्ञान)',
    paper2TitleEn: 'Paper 2 (Higher Maths & Science PGT)',
    paper2DescHi: 'अवकलन-समाकलन, सारणिक, ऊष्मागतिकी, कार्बनिक रसायन एवं आनुवंशिकी (125 प्रश्न)',
    paper2DescEn: 'Calculus, Matrices, Thermodynamics, Organic Chem & Genetics (125 Qs)',
  },
};

/**
 * Deterministic PRNG (Mulberry32) so every year produces consistent IDs, option orders, and math problems
 */
function mulberry32(seed: number) {
  let t = seed >>> 0;
  return () => {
    t += 0x6D2B79F5;
    let r = Math.imul(t ^ (t >>> 15), 1 | t);
    r ^= r + Math.imul(r ^ (r >>> 7), 61 | r);
    return ((r ^ (r >>> 14)) >>> 0) / 4294967296;
  };
}

// inferQuestionDifficulty & stableStringHash live in src/utils/questionDifficulty.ts

/**
 * Rotates options deterministically so correct answers distribute naturally across A, B, C, D.
 */
function rotateTemplateOptions(
  tpl: Omit<CuratedTemplate, 'subject'>,
  shift: number
): Pick<Question, 'optionsHi' | 'optionsEn' | 'correctOptionIndex'> {
  const s = ((shift % 4) + 4) % 4;
  if (s === 0) {
    return {
      optionsHi: [...tpl.optionsHi] as [string, string, string, string],
      optionsEn: [...tpl.optionsEn] as [string, string, string, string],
      correctOptionIndex: tpl.correctOptionIndex,
    };
  }
  const indices = [0, 1, 2, 3].map((_, idx) => (idx + s) % 4);
  const newCorrect = indices.indexOf(tpl.correctOptionIndex);
  return {
    optionsHi: indices.map((i) => tpl.optionsHi[i]) as [string, string, string, string],
    optionsEn: indices.map((i) => tpl.optionsEn[i]) as [string, string, string, string],
    correctOptionIndex: newCorrect >= 0 ? newCorrect : 0,
  };
}

/**
 * Normalizes a question stem by stripping bracketed exam/year/set prefixes
 * so identical stems never appear twice in the same exam paper.
 */
export function normalizeStemKey(text: string): string {
  return (text || '')
    .replace(/^\[[^\]]+\]\s*/g, '')
    .replace(/\s+/g, ' ')
    .trim()
    .toLowerCase();
}

export function hasDistinctFourOptions(q: Pick<Question, 'optionsEn' | 'optionsHi'>): boolean {
  const en = new Set((q.optionsEn || []).map((o) => o.trim().toLowerCase()));
  const hi = new Set((q.optionsHi || []).map((o) => o.trim().toLowerCase()));
  return en.size === 4 && hi.size === 4;
}

const MATHS_PEDAGOGY_TEMPLATES: Omit<CuratedTemplate, 'subject'>[] = [
  {
    questionHi: 'गणित शिक्षण में "वैन हीले" (Van Hiele) का सिद्धांत किस क्षेत्र के चिंतन स्तरों का वर्णन करता है?',
    questionEn: 'In Mathematics pedagogy, the Van Hiele model outlines developmental levels in which area?',
    optionsHi: ['ज्यामितीय चिंतन (Geometric Thinking)', 'बीजगणितीय गणना', 'सांख्यिकीय ग्राफ', 'त्रिकोणमिति'],
    optionsEn: ['Geometric Thinking and Spatial Reasoning', 'Arithmetic Drilling', 'Statistical Tables', 'Trigonometric Ratios'],
    correctOptionIndex: 0,
    explanationHi: 'वैन हीले मॉडल के 5 स्तर (दृश्यांकन, विश्लेषण, अनौपचारिक निगमन, औपचारिक निगमन, दृढ़ता) ज्यामितीय समझ को दर्शाते हैं।',
    explanationEn: 'Van Hiele’s 5 levels (Visualization to Rigor) track how learners progress in geometric reasoning.'
  },
  {
    questionHi: 'NCF 2005 के अनुसार विद्यालयी गणित शिक्षा का संकीर्ण उद्देश्य क्या है?',
    questionEn: 'According to NCF 2005, what is the "Narrow Aim" of teaching Mathematics in school?',
    optionsHi: ['संख्यात्मक व मापन संबंधी उपयोगी क्षमताओं का विकास', 'बालक के चिंतन का गणितीयकरण', 'अमूर्त प्रमेय सिद्ध करना', 'कलन शास्त्र पढ़ाना'],
    optionsEn: ['Developing useful numerical, fraction, and measurement numeracy', 'Mathematizing the child’s thought processes (Higher aim)', 'Proving abstract theorems', 'Teaching calculus early'],
    correctOptionIndex: 0,
    explanationHi: 'NCF 2005 के अनुसार गणित का संकीर्ण उद्देश्य उपयोगी संख्यात्मक कौशल देना है, जबकि उच्च उद्देश्य सोच का गणितीयकरण करना है।',
    explanationEn: 'The narrow aim focuses on practical numeracy, while the higher aim is to mathematize the child’s reasoning.'
  },
  {
    questionHi: 'प्राथमिक स्तर पर भिन्नों (Fractions) और दशमलव की अवधारणा समझाने के लिए सर्वोत्तम शिक्षण सामग्री (TLM) कौन सी है?',
    questionEn: 'Which TLM is best suited to introduce Fractions and Place Value at the primary level?',
    optionsHi: ['जियोबोर्ड, फ्रैक्शन डिस्क एवं डाइन्स ब्लॉक (Dienes Blocks)', 'केवल ब्लैकबोर्ड परिभाषा', 'वैज्ञानिक कैलकुटर', 'केवल कार्यपत्रक'],
    optionsEn: ['Fraction discs, Paper folding, and Dienes Blocks', 'Chalk-board definitions only', 'Scientific calculators', 'Plain worksheets'],
    correctOptionIndex: 0,
    explanationHi: 'मूर्त अनुभव के लिए पेपर फोल्डिंग, फ्रैक्शन किट और डाइन्स ब्लॉक स्थानीय मान व भिन्न को सहज बनाते हैं।',
    explanationEn: 'Tactile manipulatives like Dienes blocks and fraction circles turn abstract values concrete for young learners.'
  },
  {
    questionHi: 'आगमन विधि (Inductive Method) गणित शिक्षण में किस सूत्र पर कार्य करती है?',
    questionEn: 'The Inductive Method of teaching Mathematics moves along which pedagogical maxim?',
    optionsHi: ['उदाहरण से नियम की ओर (Specific to General)', 'नियम से उदाहरण की ओर', 'अमूर्त से मूर्त की ओर', 'कठिन से सरल की ओर'],
    optionsEn: ['From specific concrete examples to general rules', 'From general rule to example', 'Abstract to concrete', 'Complex to simple'],
    correctOptionIndex: 0,
    explanationHi: 'आगमन विधि में छात्र पहले अनेक विशिष्ट उदाहरणों का अवलोकन करके स्वयं सामान्य नियम (Formula) की खोज करते हैं।',
    explanationEn: 'Inductive reasoning guides students through observed instances to formulate a general mathematical rule.'
  },
  {
    questionHi: 'जॉर्ज पोल्या (George Polya) के अनुसार गणितीय समस्या समाधान (Problem Solving) के चार चरण कौन से हैं?',
    questionEn: 'What are George Polya’s four classic stages of mathematical problem solving?',
    optionsHi: ['समस्या को समझना -> योजना बनाना -> क्रियान्वयन -> पुनरावलोकन', 'रटना -> लिखना -> जांचना -> छोड़ना', 'सूत्र याद करना -> गुणा -> जोड़ -> उत्तर', 'पढ़ना -> बोलना -> पूछना -> भूलना'],
    optionsEn: ['Understand the problem -> Devise a plan -> Carry out the plan -> Look back', 'Memorize -> Write -> Test -> Skip', 'Recall formula -> Multiply -> Add -> Finish', 'Read -> Speak -> Ask -> Submit'],
    correctOptionIndex: 0,
    explanationHi: 'पोल्या की पुस्तक "How to Solve It" के 4 सोपान: (1) समझ, (2) योजना, (3) हल करना, (4) उत्तर की जांच/पुनरावलोकन।',
    explanationEn: 'Polya’s four heuristics: Understand, Plan, Execute, and Look Back/Verify.'
  },
  {
    questionHi: 'दो या दो से अधिक आकृतियों के क्षेत्रफल की तुलना करने के लिए प्रारंभिक कक्षा में कौन सी गतिविधि सबसे उपयुक्त है?',
    questionEn: 'Which activity best introduces area comparison of two irregular shapes in primary classes?',
    optionsHi: ['ग्राफ पेपर / वर्गाकार ग्रिड पर रखकर वर्गों की संख्या गिनना', 'केवल पाई (πr²) सूत्र रटवाना', 'रूलर से विकर्ण नापना', 'वजन तौलना'],
    optionsEn: ['Superimposing them on square grid / graph paper and counting unit squares', 'Memorizing pi formulas', 'Measuring only diagonals', 'Weighing cutouts'],
    correctOptionIndex: 0,
    explanationHi: 'ग्राफ पेपर (Unit square grid) पर वर्ग गिनने से बच्चों को क्षेत्रफल (सतह द्वारा घेरे गए स्थान) की वास्तविक समझ बनती है।',
    explanationEn: 'Counting unit squares on grid paper builds conceptual intuition for area before standard formulas.'
  },
  {
    questionHi: 'प्राथमिक स्तर पर स्थानीय मान (Place Value) सिखाने में "गिनतारा / अबैकस" (Abacus) का प्रमुख उपयोग क्या है?',
    questionEn: 'What is the primary pedagogical use of an Abacus in early primary mathematics?',
    optionsHi: ['इकाई, दहाई व सैकड़ा के स्थानीय मान और संख्या निर्माण की मूर्त समझ देना', 'वृत्त की परिधि मापना', 'त्रिकोणमिति के कोण निकालना', 'बीजगणितीय बहुपद का गुणनखंड करना'],
    optionsEn: ['Visualizing units, tens, and hundreds place value concretely', 'Measuring circular arcs', 'Computing trigonometric tables', 'Factoring polynomials'],
    correctOptionIndex: 0,
    explanationHi: 'अबैकस की छड़ों व मोतियों से छात्र संख्याओं में अंकों के स्थान और पुनर्समूहीकरण (Regrouping/Carry) को प्रत्यक्ष देख पाते हैं।',
    explanationEn: 'An abacus lets young students manipulate beads to grasp base-ten place value and regrouping.'
  },
  {
    questionHi: 'निगमन विधि (Deductive Method) का मुख्य शिक्षण क्रम कौन सा है?',
    questionEn: 'How does the Deductive Method proceed in teaching Mathematical theorems?',
    optionsHi: ['सामान्य नियम/सूत्र से विशिष्ट उदाहरण की ओर (General to Specific)', 'उदाहरण से सूत्र खोजने की ओर', 'चित्र से कहानी की ओर', 'अनुमान से तुक्का लगाने की ओर'],
    optionsEn: ['From general principle or formula to specific problems', 'From concrete samples to undiscovered rule', 'From story to drawing', 'Random trial and error'],
    correctOptionIndex: 0,
    explanationHi: 'निगमन विधि में पहले स्थापित सूत्र या प्रमेय बताया जाता है और फिर उस पर आधारित अनेक प्रश्न हल किए जाते हैं।',
    explanationEn: 'Deductive instruction begins with an established general law or formula and applies it to specific exercises.'
  },
  {
    questionHi: 'प्राथमिक कक्षा में एक छात्र ने लिखा: 56 + 27 = 713 (क्योंकि 5+2=7 और 6+7=13)। यह त्रुटि किस अवधारणा की कमी दर्शाती है?',
    questionEn: 'A primary pupil writes 56 + 27 = 713 (adding 5+2=7 and 6+7=13 separately). Which misconception does this reveal?',
    optionsHi: ['स्थानीय मान और पुनर्समूहीकरण (हासिल/Regrouping) की समझ का अभाव', 'दशमलव गुणन त्रुटि', 'पहाड़ों की अनभिज्ञता', 'दृष्टि दोष'],
    optionsEn: ['Misunderstanding of Place Value and Regrouping (Carrying tens)', 'Decimal alignment failure', 'Multiplication recall gap', 'Visual acuity deficit'],
    correctOptionIndex: 0,
    explanationHi: 'छात्र को यह स्पष्ट नहीं है कि 6+7=13 में "10" एक दहाई है जिसे दहाई के स्तंभ में हासिल (Carry over) के रूप में जोड़ना है।',
    explanationEn: 'The learner treats each column independently without regrouping 13 ones into 1 ten and 3 ones.'
  },
  {
    questionHi: 'गणित की भाषा की प्रमुख विशेषता क्या है जो इसे अन्य विषयों से अलग करती है?',
    questionEn: 'Which characteristic distinguishes the language of Mathematics across disciplines?',
    optionsHi: ['सटीकता, संक्षिप्तता, प्रतीकात्मकता एवं तार्किक सार्वभौमिकता', 'अलंकारिक अतिशयोक्ति', 'व्यक्तिपरक भावनात्मक अस्पष्टता', 'बिना नियम के अनुमान'],
    optionsEn: ['Precision, conciseness, symbolic notation, and universal logical validity', 'Poetic exaggeration', 'Subjective emotional ambiguity', 'Arbitrary phrasing'],
    correctOptionIndex: 0,
    explanationHi: 'गणितीय कथन (+, =, <, ∀, π) संक्षिप्त, सटीक व तर्कसंगत होते हैं जिनका अर्थ विश्वभर में एक समान रहता है।',
    explanationEn: 'Mathematical language uses exact symbolic statements whose logical truth holds universally.'
  },
  {
    questionHi: 'संख्यात्मक गणना से पहले बच्चों को संख्या ज्ञान कराने में "एक-से-एक संगति" (One-to-One Correspondence) का क्या महत्व है?',
    questionEn: 'Why is "One-to-One Correspondence" essential as a pre-number concept before formal counting?',
    optionsHi: ['प्रत्येक वस्तु के लिए ठीक एक संख्या नाम जोड़कर सटीक गिनती सुनिश्चित करना', 'केवल बड़े अंक लिखना', 'गुणा की सारणी रटना', 'समय देखना'],
    optionsEn: ['Pairing each physical object with exactly one count word for accurate cardinality', 'Writing large digits', 'Rote multiplication tables', 'Reading analog clocks'],
    correctOptionIndex: 0,
    explanationHi: 'एक-से-एक संगति के बिना बच्चा गिनते समय किसी वस्तु को दो बार गिन सकता है या छोड़ सकता है।',
    explanationEn: 'One-to-one correspondence prevents double-counting or skipping items when establishing set cardinality.'
  },
  {
    questionHi: 'वैकल्पिक/गणितीय संक्रियाओं में "क्रमविनिमेय नियम" (Commutative Property) किस पर लागू होता है?',
    questionEn: 'For whole numbers a and b, which arithmetic operations satisfy the Commutative Property?',
    optionsHi: ['योग (a+b = b+a) और गुणन (a×b = b×a)', 'व्यवकलन (घटाव) और भाग', 'केवल भाग', 'केवल घात (Exponentiation)'],
    optionsEn: ['Addition (a+b = b+a) and Multiplication (a×b = b×a)', 'Subtraction and Division', 'Division only', 'Exponentiation'],
    correctOptionIndex: 0,
    explanationHi: 'पूर्ण संख्याओं में जोड़ व गुणा क्रमविनिमेय नियम का पालन करते हैं, जबकि घटाना (5-3 ≠ 3-5) और भाग क्रमविनिमेय नहीं हैं।',
    explanationEn: 'Addition and multiplication are commutative over whole numbers; subtraction and division are not.'
  },
  {
    questionHi: 'जियोबोर्ड (Geoboard) और रबर बैंड का उपयोग कक्षा में किस विषय को पढ़ाने के लिए सबसे प्रभावी है?',
    questionEn: 'Which geometric topics are most effectively taught using a Geoboard and rubber bands?',
    optionsHi: ['बहुभुज, सममित आकृतियाँ, परिमाप और क्षेत्रफल की अवधारणा', 'दशमलव का विभाजन', 'लघुत्तम समापवर्त्य', 'साधारण ब्याज सूत्र'],
    optionsEn: ['Polygons, symmetry, angles, perimeter, and area on a dot lattice', 'Long decimal division', 'HCF and LCM', 'Simple interest'],
    correctOptionIndex: 0,
    explanationHi: 'कीलों के ग्रिड वाले जियोबोर्ड पर रबर बैंड फैलाकर छात्र त्रिभुज, आयत, वर्ग, समरूपता व परिमाप आसानी से समझते हैं।',
    explanationEn: 'Stretching bands over a peg grid lets pupils rapidly compare polygon sides, vertices, and areas.'
  },
  {
    questionHi: 'कक्षा में गणित के प्रति भय (Math Anxiety) को दूर करने का सर्वोत्तम उपाय क्या है?',
    questionEn: 'What is the most constructive approach to alleviate Mathematics Anxiety among school learners?',
    optionsHi: ['गलतियों को सीखने का अवसर मानकर खेल, गतिविधि व दैनिक जीवन के उदाहरणों से जोड़ना', 'कठिन प्रश्नों पर समयबद्ध दंड देना', 'केवल ब्लैकबोर्ड से सूत्र उतारने को कहना', 'गलती होने पर कक्षा के सामने डांटना'],
    optionsEn: ['Treating errors as diagnostic steps and connecting math to games & everyday life', 'Timed punitive drills', 'Silent formula copying', 'Public scolding for mistakes'],
    correctOptionIndex: 0,
    explanationHi: 'NCF 2005 बच्चों के भय-मुक्त व सहभागितापूर्ण वातावरण में सीखने तथा त्रुटियों को चिंतन की खिड़की मानने पर बल देता है।',
    explanationEn: 'NCF 2005 promotes activity-based math exploration where errors inform learning without fear.'
  },
];

function gcd(a: number, b: number): number {
  return b === 0 ? a : gcd(b, a % b);
}

/**
 * Generates solved, unique bilingual Mathematics MCQs deterministically for any year & index.
 */
function generateMathQuestion(
  year: number,
  qIndex: number,
  exam: ExamType,
  paper: PaperType,
  seedOffset: number
): Question {
  const rng = mulberry32(year * 997 + qIndex * 131 + seedOffset * 17);
  const type = qIndex % 12;

  if (qIndex >= 24 && qIndex < 30 && (exam === 'UPTET' || exam === 'CTET')) {
    const ped = MATHS_PEDAGOGY_TEMPLATES[(qIndex + year) % MATHS_PEDAGOGY_TEMPLATES.length];
    const rotated = rotateTemplateOptions(ped, year + qIndex);
    return {
      id: `q-${year}-${paper === 'Paper 1' ? 'p1' : 'p2'}-maths-${String(qIndex + 1).padStart(2, '0')}`,
      exam,
      year,
      paper,
      subject: 'maths',
      questionHi: ped.questionHi,
      questionEn: ped.questionEn,
      optionsHi: rotated.optionsHi,
      optionsEn: rotated.optionsEn,
      correctOptionIndex: rotated.correctOptionIndex,
      explanationHi: ped.explanationHi,
      explanationEn: ped.explanationEn,
      difficulty: qIndex % 2 === 0 ? 'hard' : 'medium',
      createdBy: 'system-tet-bank',
    };
  }

  let qHi = '';
  let qEn = '';
  let ansStr = '';
  let distractors: string[] = [];
  let expHi = '';
  let expEn = '';

  switch (type) {
    case 0: {
      const base = 4 + Math.floor(rng() * 14);
      const step = 2 + Math.floor(rng() * 5);
      const count = 5;
      const nums = Array.from({ length: count }, (_, i) => base + i * step);
      const sum = nums.reduce((a, b) => a + b, 0);
      const avg = sum / count;
      qHi = `पाँच संख्याओं ${nums.join(', ')} का औसत (Average) क्या होगा?`;
      qEn = `What is the arithmetic average of the five numbers ${nums.join(', ')}?`;
      ansStr = `${avg}`;
      distractors = [`${avg + step}`, `${avg - 2}`, `${avg + 3}`];
      expHi = `सभी संख्याओं का योग = ${sum}। कुल संख्याएँ = ${count}। औसत = ${sum} ÷ ${count} = ${avg}।`;
      expEn = `Sum = ${sum}. Count = ${count}. Average = ${sum} / ${count} = ${avg}.`;
      break;
    }
    case 1: {
      const f = 3 + Math.floor(rng() * 9);
      const m1 = 2 + Math.floor(rng() * 4);
      const m2 = m1 + 1 + Math.floor(rng() * 3);
      const g = gcd(m1, m2);
      const a = (f * m1) / g;
      const b = (f * m2) / g;
      const hcf = gcd(a, b);
      const lcm = (a * b) / hcf;
      qHi = `दो संख्याओं ${a} और ${b} का लघुत्तम समापवर्त्य (LCM) क्या होगा यदि उनका म.स. (HCF) ${hcf} है?`;
      qEn = `If the HCF of ${a} and ${b} is ${hcf}, what is their LCM?`;
      ansStr = `${lcm}`;
      distractors = [`${lcm + hcf}`, `${Math.max(12, lcm - a)}`, `${lcm * 2}`];
      expHi = `सूत्र: प्रथम संख्या × द्वितीय संख्या = HCF × LCM => ${a} × ${b} = ${hcf} × LCM => LCM = ${lcm}।`;
      expEn = `Using Product = HCF × LCM: (${a} × ${b}) / ${hcf} = ${lcm}.`;
      break;
    }
    case 2: {
      const l = 12 + Math.floor(rng() * 28);
      const b = 6 + Math.floor(rng() * 15);
      const perim = 2 * (l + b);
      const area = l * b;
      qHi = `एक आयताकार मैदान की लंबाई ${l} मीटर और चौड़ाई ${b} मीटर है। उसका परिमाप और क्षेत्रफल क्रमशः क्या होगा?`;
      qEn = `A rectangular field is ${l} m long and ${b} m wide. What are its perimeter and area respectively?`;
      ansStr = `${perim} m, ${area} m²`;
      distractors = [
        `${l + b} m, ${area} m²`,
        `${perim} m, ${area + l} m²`,
        `${perim + 4} m, ${perim * 2} m²`
      ];
      expHi = `परिमाप = 2(लंबाई + चौड़ाई) = 2(${l}+${b}) = ${perim} मीटर। क्षेत्रफल = लंबाई × चौड़ाई = ${l}×${b} = ${area} वर्ग मीटर।`;
      expEn = `Perimeter = 2(${l}+${b}) = ${perim} m; Area = ${l}×${b} = ${area} sq. m.`;
      break;
    }
    case 3: {
      const ang1 = 35 + Math.floor(rng() * 45);
      const ang2 = 40 + Math.floor(rng() * 40);
      const ang3 = 180 - (ang1 + ang2);
      qHi = `यदि किसी त्रिभुज के दो कोण क्रमशः ${ang1}° और ${ang2}° हैं, तो तीसरे कोण का मान क्या होगा?`;
      qEn = `If two interior angles of a triangle measure ${ang1}° and ${ang2}°, what is the measure of the third angle?`;
      ansStr = `${ang3}°`;
      distractors = [`${ang3 + 10}°`, `${Math.max(10, ang3 - 10)}°`, `${180 - ang1}°`];
      expHi = `त्रिभुज के तीनों अंतःकोणों का योग 180° होता है। तीसरा कोण = 180° - (${ang1}° + ${ang2}°) = ${ang3}°।`;
      expEn = `Sum of interior angles of a triangle is 180°. Third angle = 180° - ${ang1 + ang2}° = ${ang3}°.`;
      break;
    }
    case 4: {
      const pct = [10, 15, 20, 25, 30, 40][Math.floor(rng() * 6)];
      const base = (4 + Math.floor(rng() * 22)) * 20;
      const val = (pct * base) / 100;
      qHi = `${base} का ${pct}% कितना होगा?`;
      qEn = `What is ${pct}% of ${base}?`;
      ansStr = `${val}`;
      distractors = [`${val + 10}`, `${val + 5}`, `${Math.max(2, val - 8)}`];
      expHi = `${base} का ${pct}% = (${base} × ${pct}) / 100 = ${val}।`;
      expEn = `${pct}% of ${base} = (${pct}/100) × ${base} = ${val}.`;
      break;
    }
    case 5: {
      const cp = (2 + Math.floor(rng() * 12)) * 100;
      const gainPct = [10, 20, 25, 15][Math.floor(rng() * 4)];
      const sp = cp + (cp * gainPct) / 100;
      qHi = `एक पुस्तक ₹${cp} में खरीदकर ₹${sp} में बेची गई। प्रतिशत लाभ (Profit %) ज्ञात कीजिए।`;
      qEn = `A book bought for ₹${cp} is sold for ₹${sp}. Find the profit percentage.`;
      ansStr = `${gainPct}%`;
      distractors = [`${gainPct + 5}%`, `${gainPct - 4}%`, `${gainPct + 10}%`];
      expHi = `लाभ = विक्रय मूल्य - क्रय मूल्य = ₹${sp - cp}। लाभ% = (${sp - cp} / ${cp}) × 100 = ${gainPct}%।`;
      expEn = `Profit = ₹${sp - cp}. Profit % = (${sp - cp} / ${cp}) × 100 = ${gainPct}%.`;
      break;
    }
    case 6: {
      const p = (5 + Math.floor(rng() * 16)) * 200;
      const r = 4 + Math.floor(rng() * 6);
      const t = 2 + Math.floor(rng() * 4);
      const si = (p * r * t) / 100;
      qHi = `₹${p} पर ${r}% वार्षिक दर से ${t} वर्षों का साधारण ब्याज (Simple Interest) क्या होगा?`;
      qEn = `Calculate the Simple Interest on ₹${p} at ${r}% per annum for ${t} years.`;
      ansStr = `₹${si}`;
      distractors = [`₹${si + 100}`, `₹${Math.max(40, si - 80)}`, `₹${si + r * 20 + 10}`];
      expHi = `साधारण ब्याज = (मूलधन × दर × समय) / 100 = (${p} × ${r} × ${t}) / 100 = ₹${si}।`;
      expEn = `SI = (P × R × T) / 100 = (${p} × ${r} × ${t}) / 100 = ₹${si}.`;
      break;
    }
    case 7: {
      const speed = 30 + Math.floor(rng() * 7) * 10;
      const hrs = 2 + Math.floor(rng() * 4);
      const dist = speed * hrs;
      qHi = `एक बस ${speed} किमी/घंटा की एकसमान चाल से ${hrs} घंटे में कितनी दूरी तय करेगी?`;
      qEn = `How much distance will a bus cover in ${hrs} hours at a uniform speed of ${speed} km/h?`;
      ansStr = `${dist} km`;
      distractors = [`${dist + speed / 2} km`, `${dist - 20} km`, `${dist + 40} km`];
      expHi = `दूरी = चाल × समय = ${speed} × ${hrs} = ${dist} किलोमीटर।`;
      expEn = `Distance = Speed × Time = ${speed} × ${hrs} = ${dist} km.`;
      break;
    }
    case 8: {
      const d = [4, 5, 6, 8, 10][Math.floor(rng() * 5)];
      const n1 = 1 + Math.floor(rng() * (d - 2));
      const n2 = 1 + Math.floor(rng() * (d - 1));
      const num = n1 + n2;
      const g = gcd(num, d);
      const sn = num / g;
      const sd = d / g;
      const resText = sd === 1 ? `${sn}` : `${sn}/${sd}`;
      qHi = `भिन्न ${n1}/${d} + ${n2}/${d} का सरलतम मान क्या होगा?`;
      qEn = `Simplify the sum of fractions: ${n1}/${d} + ${n2}/${d}.`;
      ansStr = resText;
      distractors = [`${sn + 1}/${sd + 1}`, `${num}/${d * 2}`, `${sn}/${sd + 2}`];
      expHi = `समान हर होने पर अंश जुड़ते हैं: (${n1} + ${n2})/${d} = ${num}/${d} = सरलतम रूप ${resText}।`;
      expEn = `With common denominator ${d}, sum = (${n1}+${n2})/${d} = ${num}/${d}, which simplifies to ${resText}.`;
      break;
    }
    case 9: {
      // Ratio & Proportional Distribution
      const rA = 2 + Math.floor(rng() * 4);
      const rB = rA + 1 + Math.floor(rng() * 3);
      const unit = (4 + Math.floor(rng() * 8)) * 10;
      const total = (rA + rB) * unit;
      const shareB = rB * unit;
      qHi = `₹${total} को ${rA} : ${rB} के अनुपात में बाँटने पर बड़ा हिस्सा कितना होगा?`;
      qEn = `If ₹${total} is divided in the ratio ${rA} : ${rB}, what is the larger share?`;
      ansStr = `₹${shareB}`;
      distractors = [`₹${rA * unit}`, `₹${shareB + unit}`, `₹${Math.max(20, shareB - unit / 2)}`];
      expHi = `कुल भाग = ${rA} + ${rB} = ${rA + rB}। प्रत्येक भाग = ${total}/${rA + rB} = ₹${unit}। बड़ा हिस्सा = ${rB} × ${unit} = ₹${shareB}।`;
      expEn = `Total parts = ${rA + rB}, 1 part = ₹${unit}. Larger share = ${rB} × ${unit} = ₹${shareB}.`;
      break;
    }
    case 10: {
      // Square Area & Side from Perimeter
      const side = 7 + Math.floor(rng() * 14);
      const perim = 4 * side;
      const area = side * side;
      qHi = `यदि एक वर्गाकार पार्क का परिमाप ${perim} मीटर है, तो उसका क्षेत्रफल (वर्ग मीटर में) क्या होगा?`;
      qEn = `If the perimeter of a square park is ${perim} meters, what is its area (in sq. m)?`;
      ansStr = `${area} m²`;
      distractors = [`${area + side} m²`, `${side * 2} m²`, `${Math.max(16, area - perim)} m²`];
      expHi = `वर्ग की भुजा = परिमाप ÷ 4 = ${perim}/4 = ${side} मी। क्षेत्रफल = भुजा² = ${side}² = ${area} वर्ग मी।`;
      expEn = `Side = ${perim} / 4 = ${side} m. Area = ${side}² = ${area} sq. m.`;
      break;
    }
    default: {
      const x = 3 + Math.floor(rng() * 16);
      const coeff = 2 + Math.floor(rng() * 5);
      const add = 4 + Math.floor(rng() * 14);
      const rhs = coeff * x + add;
      qHi = `यदि ${coeff}x + ${add} = ${rhs} है, तो x का मान ज्ञात कीजिए।`;
      qEn = `Solve for x in the linear equation: ${coeff}x + ${add} = ${rhs}.`;
      ansStr = `${x}`;
      distractors = [`${x + 2}`, `${Math.max(1, x - 2)}`, `${x + 4}`];
      expHi = `${coeff}x = ${rhs} - ${add} = ${rhs - add} => x = ${rhs - add} / ${coeff} = ${x}।`;
      expEn = `${coeff}x = ${rhs} - ${add} = ${rhs - add}, therefore x = ${rhs - add} / ${coeff} = ${x}.`;
      break;
    }
  }

  const seen = new Set<string>([ansStr.trim().toLowerCase()]);
  const uniqDistractors: string[] = [];
  let pad = 1;
  for (const d of distractors) {
    let cand = d.trim();
    while (seen.has(cand.toLowerCase())) {
      cand = `${cand} (${pad++})`;
    }
    seen.add(cand.toLowerCase());
    uniqDistractors.push(cand);
  }

  const rawOpts = [ansStr, uniqDistractors[0], uniqDistractors[1], uniqDistractors[2]];
  const correctSlot = (year + qIndex) % 4;
  const arranged = ['', '', '', ''];
  arranged[correctSlot] = rawOpts[0];
  let dIdx = 1;
  for (let i = 0; i < 4; i++) {
    if (i !== correctSlot) {
      arranged[i] = rawOpts[dIdx++];
    }
  }

  const mathDifficulty: DifficultyLevel =
    type === 0 || type === 3 || type === 4 || type === 7 || type === 10
      ? 'easy'
      : type === 2 || type === 5 || type === 6 || type === 9
        ? 'medium'
        : 'hard';

  return {
    id: `q-${exam}-${year}-${paper === 'Paper 1' ? 'p1' : 'p2'}-maths-${String(qIndex + 1).padStart(2, '0')}`,
    exam,
    year,
    paper,
    subject: 'maths',
    questionHi: qHi,
    questionEn: qEn,
    optionsHi: arranged as [string, string, string, string],
    optionsEn: arranged as [string, string, string, string],
    correctOptionIndex: correctSlot,
    explanationHi: expHi,
    explanationEn: expEn,
    difficulty: mathDifficulty,
    createdBy: 'system-tet-bank',
  };
}

function getCombinedPoolForSubject(
  subject: SubjectCode,
  exam: ExamType
): Omit<CuratedTemplate, 'subject'>[] {
  switch (subject) {
    case 'maths':
      return [];
    case 'gk_ca':
      return GK_CA_POOL;
    case 'teaching_skills':
      return TEACHING_SKILLS_POOL;
    case 'computer_it':
      return COMPUTER_IT_POOL;
    case 'reasoning':
      return REASONING_CURATED_POOL;
    case 'hindi':
      return exam === 'TGT' || exam === 'PGT' || exam === 'SUPER_TET_JUNIOR'
        ? [...TGT_PGT_HINDI_POOL, ...SUBJECT_POOLS.hindi]
        : SUBJECT_POOLS.hindi;
    case 'english':
      return exam === 'TGT' || exam === 'PGT' || exam === 'SUPER_TET_JUNIOR'
        ? [...TGT_PGT_ENGLISH_POOL, ...SUBJECT_POOLS.english]
        : SUBJECT_POOLS.english;
    case 'sanskrit':
      return exam === 'TGT' || exam === 'PGT' || exam === 'SUPER_TET_JUNIOR'
        ? [...TGT_PGT_SANSKRIT_POOL, ...SUBJECT_POOLS.sanskrit]
        : SUBJECT_POOLS.sanskrit;
    case 'science':
      return exam === 'TGT' || exam === 'PGT' || exam === 'SUPER_TET_JUNIOR'
        ? [...TGT_PGT_SCIENCE_POOL, ...SUBJECT_POOLS.science]
        : [...SUBJECT_POOLS.science, ...TGT_PGT_SCIENCE_POOL];
    case 'social_science':
      return exam === 'TGT' || exam === 'PGT' || exam === 'SUPER_TET_JUNIOR'
        ? [...TGT_PGT_SST_POOL, ...SUBJECT_POOLS.social_science]
        : [...SUBJECT_POOLS.social_science, ...TGT_PGT_SST_POOL];
    case 'cdp':
      return exam === 'SUPER_TET_PRT' || exam === 'SUPER_TET_JUNIOR'
        ? [...SUBJECT_POOLS.cdp, ...TEACHING_SKILLS_POOL]
        : SUBJECT_POOLS.cdp;
    case 'evs':
      return SUBJECT_POOLS.evs;
    default:
      return SUBJECT_POOLS.cdp;
  }
}

let cachedFullQuestionBank: Question[] | null = null;

/**
 * Generates the complete bilingual Question Bank across all 6 exams:
 * - UPTET + CTET (2017–2026): 1,500 base + 750 complementary = 2,250 MCQs
 * - SUPER_TET_PRT (2018–2026, 8 yrs × 150 Qs): 1,200 MCQs
 * - SUPER_TET_JUNIOR (2018–2026, 8 yrs × 150 Qs): 1,200 MCQs
 * - TGT (2013–2026, 8 yrs × 125 Qs): 1,000 MCQs
 * - PGT (2013–2026, 8 yrs × 125 Qs): 1,000 MCQs
 * Total = 6,650 distinct bilingual MCQs with zero intra-paper duplicates and unique options.
 */
export function buildFullQuestionBank(): Question[] {
  if (cachedFullQuestionBank) {
    return cachedFullQuestionBank;
  }

  const bank: Question[] = [];

  // Track used stems per (exam, year) so NO duplicate stem ever enters the same year/exam bucket
  const yearExamStemMap = new Map<string, Set<string>>();
  const isStemUsedInYearExam = (exam: ExamType, year: number, stemEn: string, stemHi: string): boolean => {
    const key = `${exam}:${year}`;
    const set = yearExamStemMap.get(key);
    if (!set) return false;
    return set.has(normalizeStemKey(stemEn)) || set.has(normalizeStemKey(stemHi));
  };
  const registerStemInYearExam = (exam: ExamType, year: number, stemEn: string, stemHi: string) => {
    const key = `${exam}:${year}`;
    let set = yearExamStemMap.get(key);
    if (!set) {
      set = new Set<string>();
      yearExamStemMap.set(key, set);
    }
    set.add(normalizeStemKey(stemEn));
    set.add(normalizeStemKey(stemHi));
  };

  // 1. UPTET + CTET (1,500 legacy IDs tet-YYYY-001..150 + 750 complementary IDs tetsup-YYYY-001..075 = 2,250 MCQs)
  AVAILABLE_YEARS.forEach((year, yIdx) => {
    const sectionPlan: { subject: CorePoolSubject | 'maths'; count: number; paperForSlot: (i: number) => PaperType }[] = [
      { subject: 'cdp', count: 30, paperForSlot: (i) => (i % 2 === 0 ? 'Paper 1' : 'Paper 2') },
      { subject: 'hindi', count: 30, paperForSlot: (i) => (i % 2 === 0 ? 'Paper 1' : 'Paper 2') },
      { subject: 'english', count: 20, paperForSlot: (i) => (i % 2 === 0 ? 'Paper 1' : 'Paper 2') },
      { subject: 'sanskrit', count: 10, paperForSlot: (i) => (i % 2 === 0 ? 'Paper 1' : 'Paper 2') },
      { subject: 'maths', count: 30, paperForSlot: (i) => (i % 2 === 0 ? 'Paper 1' : 'Paper 2') },
      { subject: 'evs', count: 16, paperForSlot: () => 'Paper 1' },
      { subject: 'science', count: 7, paperForSlot: () => 'Paper 2' },
      { subject: 'social_science', count: 7, paperForSlot: () => 'Paper 2' },
    ];

    let yearCounter = 0;

    for (const sec of sectionPlan) {
      if (sec.subject === 'maths') {
        let genSeedOffset = yIdx + 1;
        for (let i = 0; i < sec.count; i++) {
          yearCounter++;
          const exam: ExamType = (yearCounter + yIdx) % 2 === 0 ? 'UPTET' : 'CTET';
          const paper = sec.paperForSlot(i);
          let probe = i;
          let retries = 0;
          let q = generateMathQuestion(year, probe, exam, paper, genSeedOffset);
          while (retries < 120 && isStemUsedInYearExam(exam, year, q.questionEn, q.questionHi)) {
            retries++;
            probe += 7;
            genSeedOffset += 11;
            q = generateMathQuestion(year, probe, exam, paper, genSeedOffset);
          }
          q.id = `tet-${year}-${String(yearCounter).padStart(3, '0')}`;
          registerStemInYearExam(exam, year, q.questionEn, q.questionHi);
          bank.push(q);
        }
      } else {
        const pool = SUBJECT_POOLS[sec.subject];
        for (let i = 0; i < sec.count; i++) {
          yearCounter++;
          const exam: ExamType = (yearCounter + yIdx) % 2 === 0 ? 'UPTET' : 'CTET';
          const paper = sec.paperForSlot(i);
          // Pick an unused template from pool for this (exam, year)
          let chosenIdx = (i + yIdx * 3) % pool.length;
          let hops = 0;
          while (
            hops < pool.length &&
            isStemUsedInYearExam(exam, year, pool[chosenIdx].questionEn, pool[chosenIdx].questionHi)
          ) {
            chosenIdx = (chosenIdx + 1) % pool.length;
            hops++;
          }
          const tpl = pool[chosenIdx];
          const rotated = rotateTemplateOptions(tpl, i + yIdx);
          const id = `tet-${year}-${String(yearCounter).padStart(3, '0')}`;
          const difficulty = inferQuestionDifficulty({
            id,
            questionEn: tpl.questionEn,
            explanationEn: tpl.explanationEn,
            slotIndex: i + yIdx,
          });

          registerStemInYearExam(exam, year, tpl.questionEn, tpl.questionHi);
          bank.push({
            id,
            exam,
            year,
            paper,
            subject: sec.subject,
            questionHi: tpl.questionHi,
            questionEn: tpl.questionEn,
            optionsHi: rotated.optionsHi,
            optionsEn: rotated.optionsEn,
            correctOptionIndex: rotated.correctOptionIndex,
            explanationHi: tpl.explanationHi,
            explanationEn: tpl.explanationEn,
            difficulty,
            createdBy: 'system-tet-bank',
          });
        }
      }
    }

    // 1B. Complementary UPTET/CTET Practice Block (+75 Qs/year = +750 MCQs)
    // Gives the alternate exam full 150-MCQ coverage in every single year without duplicating stems
    const compSubjects: { subject: CorePoolSubject | 'maths'; count: number; paper: PaperType }[] = [
      { subject: 'cdp', count: 12, paper: 'Paper 1' },
      { subject: 'hindi', count: 12, paper: 'Paper 1' },
      { subject: 'english', count: 10, paper: 'Paper 1' },
      { subject: 'evs', count: 10, paper: 'Paper 1' },
      { subject: 'science', count: 8, paper: 'Paper 2' },
      { subject: 'social_science', count: 8, paper: 'Paper 2' },
      { subject: 'maths', count: 15, paper: 'Paper 2' },
    ];
    let compCounter = 0;
    for (const sec of compSubjects) {
      for (let i = 0; i < sec.count; i++) {
        compCounter++;
        const exam: ExamType = (compCounter + yIdx) % 2 === 0 ? 'CTET' : 'UPTET';
        if (sec.subject === 'maths') {
          let probe = 50 + i + yIdx * 5;
          let retries = 0;
          let q = generateMathQuestion(year, probe, exam, sec.paper, 500 + yIdx + i);
          while (retries < 120 && isStemUsedInYearExam(exam, year, q.questionEn, q.questionHi)) {
            retries++;
            probe += 7;
            q = generateMathQuestion(year, probe, exam, sec.paper, 500 + yIdx + probe + retries * 13);
          }
          q.id = `tetsup-${year}-${String(compCounter).padStart(3, '0')}`;
          registerStemInYearExam(exam, year, q.questionEn, q.questionHi);
          bank.push(q);
        } else {
          const pool = getCombinedPoolForSubject(sec.subject, exam);
          let chosenIdx = (pool.length - 1 - ((i + yIdx * 2) % pool.length) + pool.length) % pool.length;
          let hops = 0;
          while (
            hops < pool.length &&
            isStemUsedInYearExam(exam, year, pool[chosenIdx].questionEn, pool[chosenIdx].questionHi)
          ) {
            chosenIdx = (chosenIdx + 1) % pool.length;
            hops++;
          }
          const tpl = pool[chosenIdx];
          const rotated = rotateTemplateOptions(tpl, compCounter + yIdx + 3);
          const id = `tetsup-${year}-${String(compCounter).padStart(3, '0')}`;
          const difficulty = inferQuestionDifficulty({
            id,
            questionEn: tpl.questionEn,
            explanationEn: tpl.explanationEn,
            slotIndex: compCounter + yIdx,
          });
          registerStemInYearExam(exam, year, tpl.questionEn, tpl.questionHi);
          bank.push({
            id,
            exam,
            year,
            paper: sec.paper,
            subject: sec.subject,
            questionHi: tpl.questionHi,
            questionEn: tpl.questionEn,
            optionsHi: rotated.optionsHi,
            optionsEn: rotated.optionsEn,
            correctOptionIndex: rotated.correctOptionIndex,
            explanationHi: tpl.explanationHi,
            explanationEn: tpl.explanationEn,
            difficulty,
            createdBy: 'system-tet-bank',
          });
        }
      }
    }
  });

  // Helper to build curated / generated blocks for Super TET PRT, Super TET Junior, TGT & PGT
  const appendSectionedExamYears = (
    exam: ExamType,
    idPrefix: string,
    years: number[],
    plan: { subject: SubjectCode; count: number; paperForSlot: (i: number) => PaperType }[],
    seedBase: number,
    useHigherMath: boolean
  ) => {
    years.forEach((year, yIdx) => {
      let counter = 0;
      for (const sec of plan) {
        if (sec.subject === 'maths') {
          let extraSeed = seedBase + yIdx;
          for (let i = 0; i < sec.count; i++) {
            counter++;
            const paper = sec.paperForSlot(i);
            let probe = i + yIdx * 7;
            let retries = 0;
            let q = useHigherMath
              ? generateTgtPgtMathQuestion(year, probe, exam, paper, extraSeed)
              : generateMathQuestion(year, probe, exam, paper, extraSeed);
            while (retries < 120 && isStemUsedInYearExam(exam, year, q.questionEn, q.questionHi)) {
              retries++;
              probe += 1;
              extraSeed += 13;
              q = useHigherMath
                ? generateTgtPgtMathQuestion(year, probe, exam, paper, extraSeed)
                : generateMathQuestion(year, probe, exam, paper, extraSeed);
            }
            q.id = `${idPrefix}-${year}-${String(counter).padStart(3, '0')}`;
            registerStemInYearExam(exam, year, q.questionEn, q.questionHi);
            bank.push(q);
          }
        } else if (sec.subject === 'reasoning') {
          let extraSeed = seedBase + yIdx;
          for (let i = 0; i < sec.count; i++) {
            counter++;
            const paper = sec.paperForSlot(i);
            let probe = i + yIdx * 9;
            let retries = 0;
            let q = generateReasoningQuestion(year, probe, exam, paper, extraSeed);
            while (retries < 120 && isStemUsedInYearExam(exam, year, q.questionEn, q.questionHi)) {
              retries++;
              probe += 1;
              extraSeed += 13;
              q = generateReasoningQuestion(year, probe, exam, paper, extraSeed);
            }
            q.id = `${idPrefix}-${year}-${String(counter).padStart(3, '0')}`;
            registerStemInYearExam(exam, year, q.questionEn, q.questionHi);
            bank.push(q);
          }
        } else {
          const pool = getCombinedPoolForSubject(sec.subject, exam);
          for (let i = 0; i < sec.count; i++) {
            counter++;
            let chosenIdx = (i + yIdx * 5) % pool.length;
            let hops = 0;
            while (
              hops < pool.length &&
              isStemUsedInYearExam(exam, year, pool[chosenIdx].questionEn, pool[chosenIdx].questionHi)
            ) {
              chosenIdx = (chosenIdx + 1) % pool.length;
              hops++;
            }
            const tpl = pool[chosenIdx];
            const paper = sec.paperForSlot(i);
            const rotated = rotateTemplateOptions(tpl, i + yIdx + seedBase);
            const id = `${idPrefix}-${year}-${String(counter).padStart(3, '0')}`;

            const difficulty = inferQuestionDifficulty({
              id,
              questionEn: tpl.questionEn,
              explanationEn: tpl.explanationEn,
              slotIndex: i + yIdx + seedBase,
            });

            registerStemInYearExam(exam, year, tpl.questionEn, tpl.questionHi);
            bank.push({
              id,
              exam,
              year,
              paper,
              subject: sec.subject,
              questionHi: tpl.questionHi,
              questionEn: tpl.questionEn,
              optionsHi: rotated.optionsHi,
              optionsEn: rotated.optionsEn,
              correctOptionIndex: rotated.correctOptionIndex,
              explanationHi: tpl.explanationHi,
              explanationEn: tpl.explanationEn,
              difficulty,
              createdBy: 'system-tet-bank',
            });
          }
        }
      }
    });
  };

  // 2. SUPER TET PRIMARY (150 Qs/year × 8 years = 1,200 MCQs)
  appendSectionedExamYears(
    'SUPER_TET_PRT',
    'stprt',
    SUPER_TET_YEARS,
    [
      { subject: 'hindi', count: 20, paperForSlot: (i) => (i % 2 === 0 ? 'Paper 1' : 'Paper 2') },
      { subject: 'english', count: 10, paperForSlot: (i) => (i % 2 === 0 ? 'Paper 1' : 'Paper 2') },
      { subject: 'sanskrit', count: 10, paperForSlot: (i) => (i % 2 === 0 ? 'Paper 1' : 'Paper 2') },
      { subject: 'science', count: 10, paperForSlot: (i) => (i % 2 === 0 ? 'Paper 1' : 'Paper 2') },
      { subject: 'maths', count: 20, paperForSlot: (i) => (i % 2 === 0 ? 'Paper 1' : 'Paper 2') },
      { subject: 'evs', count: 5, paperForSlot: (i) => (i % 2 === 0 ? 'Paper 1' : 'Paper 2') },
      { subject: 'social_science', count: 5, paperForSlot: (i) => (i % 2 === 0 ? 'Paper 1' : 'Paper 2') },
      { subject: 'teaching_skills', count: 20, paperForSlot: (i) => (i % 2 === 0 ? 'Paper 1' : 'Paper 2') },
      { subject: 'cdp', count: 10, paperForSlot: (i) => (i % 2 === 0 ? 'Paper 1' : 'Paper 2') },
      { subject: 'gk_ca', count: 30, paperForSlot: (i) => (i % 2 === 0 ? 'Paper 1' : 'Paper 2') },
      { subject: 'reasoning', count: 5, paperForSlot: (i) => (i % 2 === 0 ? 'Paper 1' : 'Paper 2') },
      { subject: 'computer_it', count: 5, paperForSlot: (i) => (i % 2 === 0 ? 'Paper 1' : 'Paper 2') },
    ],
    101,
    false
  );

  // 3. SUPER TET JUNIOR AIDED (150 Qs/year × 8 years = 1,200 MCQs)
  appendSectionedExamYears(
    'SUPER_TET_JUNIOR',
    'stjnr',
    SUPER_TET_YEARS,
    [
      { subject: 'gk_ca', count: 35, paperForSlot: (i) => (i % 2 === 0 ? 'Paper 1' : 'Paper 2') },
      { subject: 'reasoning', count: 10, paperForSlot: (i) => (i % 2 === 0 ? 'Paper 1' : 'Paper 2') },
      { subject: 'computer_it', count: 5, paperForSlot: (i) => (i % 2 === 0 ? 'Paper 1' : 'Paper 2') },
      { subject: 'teaching_skills', count: 10, paperForSlot: (i) => (i % 2 === 0 ? 'Paper 1' : 'Paper 2') },
      { subject: 'hindi', count: 20, paperForSlot: () => 'Paper 1' },
      { subject: 'english', count: 15, paperForSlot: () => 'Paper 1' },
      { subject: 'sanskrit', count: 10, paperForSlot: () => 'Paper 1' },
      { subject: 'social_science', count: 20, paperForSlot: () => 'Paper 1' },
      { subject: 'maths', count: 15, paperForSlot: () => 'Paper 2' },
      { subject: 'science', count: 10, paperForSlot: () => 'Paper 2' },
    ],
    202,
    false
  );

  // 4. TGT YEAR-WISE PAPERS (125 Qs/year × 8 years = 1,000 MCQs)
  appendSectionedExamYears(
    'TGT',
    'tgt',
    TGT_PGT_YEARS,
    [
      { subject: 'hindi', count: 25, paperForSlot: () => 'Paper 1' },
      { subject: 'english', count: 20, paperForSlot: () => 'Paper 1' },
      { subject: 'sanskrit', count: 15, paperForSlot: () => 'Paper 1' },
      { subject: 'social_science', count: 20, paperForSlot: () => 'Paper 1' },
      { subject: 'maths', count: 20, paperForSlot: () => 'Paper 2' },
      { subject: 'science', count: 20, paperForSlot: () => 'Paper 2' },
      { subject: 'cdp', count: 5, paperForSlot: (i) => (i % 2 === 0 ? 'Paper 1' : 'Paper 2') },
    ],
    303,
    true
  );

  // 5. PGT YEAR-WISE PAPERS (125 Qs/year × 8 years = 1,000 MCQs)
  appendSectionedExamYears(
    'PGT',
    'pgt',
    TGT_PGT_YEARS,
    [
      { subject: 'hindi', count: 25, paperForSlot: () => 'Paper 1' },
      { subject: 'english', count: 20, paperForSlot: () => 'Paper 1' },
      { subject: 'sanskrit', count: 15, paperForSlot: () => 'Paper 1' },
      { subject: 'social_science', count: 20, paperForSlot: () => 'Paper 1' },
      { subject: 'maths', count: 20, paperForSlot: () => 'Paper 2' },
      { subject: 'science', count: 20, paperForSlot: () => 'Paper 2' },
      { subject: 'cdp', count: 5, paperForSlot: (i) => (i % 2 === 0 ? 'Paper 1' : 'Paper 2') },
    ],
    404,
    true
  );

  cachedFullQuestionBank = bank;
  return cachedFullQuestionBank;
}

function generateMathForDifficulty(
  year: number,
  exam: ExamType,
  paper: PaperType,
  targetDifficulty: DifficultyLevel,
  count: number,
  seedStart = 200
): Question[] {
  const generated: Question[] = [];
  let probe = 0;
  let attempts = 0;
  const useHigherMath = exam === 'TGT' || exam === 'PGT';
  while (generated.length < count && attempts < 240) {
    attempts++;
    const q = useHigherMath
      ? generateTgtPgtMathQuestion(year, probe++, exam, paper, seedStart + attempts)
      : generateMathQuestion(year, probe++, exam, paper, seedStart + attempts);
    if (inferQuestionDifficulty(q) === targetDifficulty) {
      q.id = `diff-${targetDifficulty}-${exam}-${year}-${paper === 'Paper 1' ? 'p1' : 'p2'}-maths-${generated.length + 1}`;
      generated.push(q);
    }
  }
  return generated;
}

export function getAllowedSubjectsForExamPaper(exam: ExamType, paper: PaperType): SubjectCode[] {
  if (exam === 'SUPER_TET_PRT') {
    return [
      'hindi',
      'english',
      'sanskrit',
      'maths',
      'science',
      'evs',
      'social_science',
      'teaching_skills',
      'cdp',
      'gk_ca',
      'reasoning',
      'computer_it',
    ];
  }
  if (exam === 'SUPER_TET_JUNIOR') {
    return paper === 'Paper 1'
      ? ['gk_ca', 'reasoning', 'computer_it', 'teaching_skills', 'hindi', 'english', 'sanskrit', 'social_science']
      : ['gk_ca', 'reasoning', 'computer_it', 'teaching_skills', 'maths', 'science'];
  }
  if (exam === 'TGT' || exam === 'PGT') {
    return paper === 'Paper 1'
      ? ['hindi', 'english', 'sanskrit', 'social_science', 'cdp']
      : ['maths', 'science', 'cdp'];
  }
  // UPTET & CTET
  return paper === 'Paper 1'
    ? ['cdp', 'hindi', 'english', 'sanskrit', 'maths', 'evs']
    : ['cdp', 'hindi', 'english', 'sanskrit', 'maths', 'science', 'social_science'];
}

/**
 * Selects exact exam/year/paper/subject/difficulty quiz set:
 * - Default ('all' difficulty): 150 questions for Full TET / Super TET Paper, 125 questions for TGT / PGT Full Paper, 30 questions for single subject
 * - Difficulty filtered ('easy' | 'medium' | 'hard'): focused unique set matching the requested difficulty
 */
export function selectQuestionsForExam(
  allQuestions: Question[],
  filter: ExamFilter,
  _mode: 'practice' | 'mock'
): Question[] {
  const targetDifficulty =
    filter.difficulty && filter.difficulty !== 'all' ? filter.difficulty : null;

  const matchesDifficulty = (q: Question) =>
    !targetDifficulty || inferQuestionDifficulty(q) === targetDifficulty;

  const fullSeed = buildFullQuestionBank();
  const sourceQuestions = allQuestions.length > 0 ? allQuestions : fullSeed;

  // Prefer matching exam & year from loaded questions (which merges admin + Firestore edits)
  const examYearQuestions = sourceQuestions.filter(
    (q) => q.exam === filter.exam && q.year === filter.year
  );
  const seedExamYear = fullSeed.filter(
    (q) => q.exam === filter.exam && q.year === filter.year
  );
  const sameYearQuestions = sourceQuestions.filter((q) => q.year === filter.year);
  const workingPool =
    examYearQuestions.length >= 60
      ? examYearQuestions
      : seedExamYear.length > 0
      ? seedExamYear
      : sameYearQuestions.length >= 60
      ? sameYearQuestions
      : fullSeed.filter((q) => q.exam === filter.exam);

  const normalizeWithDifficulty = (q: Question, overridePaperAndExam = false): Question => ({
    ...q,
    ...(overridePaperAndExam ? { exam: filter.exam, paper: filter.paper } : {}),
    difficulty: inferQuestionDifficulty(q),
  });

  if (filter.subject && filter.subject !== 'all') {
    const exactSubject = workingPool.filter(
      (q) =>
        q.subject === filter.subject &&
        q.exam === filter.exam &&
        q.paper === filter.paper &&
        matchesDifficulty(q)
    );
    const examSubject = workingPool.filter(
      (q) => q.subject === filter.subject && matchesDifficulty(q)
    );
    const crossYearSubject = sourceQuestions.filter(
      (q) => q.exam === filter.exam && q.subject === filter.subject && matchesDifficulty(q)
    );

    const merged: Question[] = [];
    const usedIds = new Set<string>();
    const usedStemsEn = new Set<string>();
    const usedStemsHi = new Set<string>();

    const pushUnique = (q: Question, override = true): boolean => {
      if (!hasDistinctFourOptions(q)) return false;
      const stemEn = normalizeStemKey(q.questionEn);
      const stemHi = normalizeStemKey(q.questionHi);
      if (!usedIds.has(q.id) && !usedStemsEn.has(stemEn) && !usedStemsHi.has(stemHi)) {
        usedIds.add(q.id);
        usedStemsEn.add(stemEn);
        usedStemsHi.add(stemHi);
        merged.push(normalizeWithDifficulty(q, override));
        return true;
      }
      return false;
    };

    for (const q of [...exactSubject, ...examSubject, ...crossYearSubject]) {
      if (merged.length >= 30) break;
      pushUnique(q, true);
    }

    if (merged.length < 30 && filter.subject === 'maths') {
      if (targetDifficulty) {
        const moreMaths = generateMathForDifficulty(
          filter.year,
          filter.exam,
          filter.paper,
          targetDifficulty,
          30 - merged.length,
          120
        );
        moreMaths.forEach((q) => {
          if (merged.length < 30) pushUnique(q, false);
        });
      }
      let idx = 30;
      let attempts = 0;
      const useHigher = filter.exam === 'TGT' || filter.exam === 'PGT';
      while (merged.length < 30 && attempts < 220) {
        attempts++;
        const gen = useHigher
          ? generateTgtPgtMathQuestion(filter.year, idx++, filter.exam, filter.paper, 99 + attempts)
          : generateMathQuestion(filter.year, idx++, filter.exam, filter.paper, 99 + attempts);
        if (!targetDifficulty || inferQuestionDifficulty(gen) === targetDifficulty) {
          pushUnique(gen, false);
        }
      }
    } else if (merged.length < 30 && filter.subject === 'reasoning') {
      let idx = 30;
      let attempts = 0;
      while (merged.length < 30 && attempts < 240) {
        attempts++;
        const gen = generateReasoningQuestion(filter.year, idx++, filter.exam, filter.paper, 88 + attempts);
        if (matchesDifficulty(gen)) {
          pushUnique(gen, false);
        }
      }
    } else if (merged.length < 30) {
      const pool = getCombinedPoolForSubject(filter.subject, filter.exam);
      for (let i = 0; i < pool.length && merged.length < 30; i++) {
        const tpl = pool[i];
        const synthId = `sub-${filter.exam}-${filter.year}-${filter.subject}-${targetDifficulty || 'all'}-${i}`;
        const diff = inferQuestionDifficulty({
          id: synthId,
          questionEn: tpl.questionEn,
          explanationEn: tpl.explanationEn,
          slotIndex: i,
        });
        if (!targetDifficulty || diff === targetDifficulty) {
          const rot = rotateTemplateOptions(tpl, i + filter.year);
          pushUnique(
            {
              id: synthId,
              exam: filter.exam,
              year: filter.year,
              paper: filter.paper,
              subject: filter.subject,
              questionHi: tpl.questionHi,
              questionEn: tpl.questionEn,
              optionsHi: rot.optionsHi,
              optionsEn: rot.optionsEn,
              correctOptionIndex: rot.correctOptionIndex,
              explanationHi: tpl.explanationHi,
              explanationEn: tpl.explanationEn,
              difficulty: diff,
            },
            true
          );
        }
      }
    }

    return merged.slice(0, 30);
  }

  // FULL PAPER MODE ('all' subjects)
  const officialPaperCount = EXAM_METADATA[filter.exam]?.paperQuestionCount ?? 150;
  const targetCount = targetDifficulty ? 50 : officialPaperCount;
  const result: Question[] = [];
  const usedIds = new Set<string>();
  const usedStemsEn = new Set<string>();
  const usedStemsHi = new Set<string>();

  const pushPaperUnique = (q: Question, overridePaperAndExam = false): boolean => {
    if (!hasDistinctFourOptions(q)) return false;
    const stemEn = normalizeStemKey(q.questionEn);
    const stemHi = normalizeStemKey(q.questionHi);
    if (!usedIds.has(q.id) && !usedStemsEn.has(stemEn) && !usedStemsHi.has(stemHi)) {
      usedIds.add(q.id);
      usedStemsEn.add(stemEn);
      usedStemsHi.add(stemHi);
      result.push(normalizeWithDifficulty(q, overridePaperAndExam));
      return true;
    }
    return false;
  };

  // 1. Prioritize custom admin/Firestore questions matching exact exam/year/paper
  for (const q of sourceQuestions) {
    if (result.length >= targetCount) break;
    if (
      q.year === filter.year &&
      q.exam === filter.exam &&
      q.paper === filter.paper &&
      q.createdBy !== 'system-tet-bank' &&
      matchesDifficulty(q)
    ) {
      pushPaperUnique(q, false);
    }
  }

  // 2. Respect exam & paper syllabus subjects
  const allowedList = getAllowedSubjectsForExamPaper(filter.exam, filter.paper);
  const allowedSubjects = new Set<SubjectCode>(allowedList);

  // First pass: exact exam + paper from workingPool
  for (const q of workingPool) {
    if (result.length >= targetCount) break;
    if (allowedSubjects.has(q.subject) && q.exam === filter.exam && q.paper === filter.paper && matchesDifficulty(q)) {
      pushPaperUnique(q, false);
    }
  }

  // Second pass: remaining questions from same exam/year matching syllabus
  for (const q of workingPool) {
    if (result.length >= targetCount) break;
    if (allowedSubjects.has(q.subject) && matchesDifficulty(q)) {
      pushPaperUnique(q, true);
    }
  }

  // Third pass: fill remaining slots from curated subject pools (round-robin across syllabus subjects)
  const nonGenSubjects = allowedList.filter((s) => s !== 'maths' && s !== 'reasoning');
  const poolCursors = nonGenSubjects.map((sub) => ({
    sub,
    pool: getCombinedPoolForSubject(sub, filter.exam),
    idx: 0,
  }));
  let madeProgress = true;
  while (result.length < targetCount && madeProgress) {
    madeProgress = false;
    for (const entry of poolCursors) {
      if (result.length >= targetCount) break;
      while (entry.idx < entry.pool.length) {
        const i = entry.idx++;
        const tpl = entry.pool[(i + filter.year) % entry.pool.length];
        const synthId = `extra-${filter.exam}-${filter.year}-${filter.paper === 'Paper 1' ? 'p1' : 'p2'}-${entry.sub}-${i}`;
        const diff = inferQuestionDifficulty({
          id: synthId,
          questionEn: tpl.questionEn,
          explanationEn: tpl.explanationEn,
          slotIndex: i,
        });
        if (!targetDifficulty || diff === targetDifficulty) {
          const rot = rotateTemplateOptions(tpl, i + filter.year);
          const pushed = pushPaperUnique(
            {
              id: synthId,
              exam: filter.exam,
              year: filter.year,
              paper: filter.paper,
              subject: entry.sub,
              questionHi: tpl.questionHi,
              questionEn: tpl.questionEn,
              optionsHi: rot.optionsHi,
              optionsEn: rot.optionsEn,
              correctOptionIndex: rot.correctOptionIndex,
              explanationHi: tpl.explanationHi,
              explanationEn: tpl.explanationEn,
              difficulty: diff,
              createdBy: 'system-tet-bank',
            },
            false
          );
          if (pushed) {
            madeProgress = true;
            break;
          }
        }
      }
    }
  }

  // Fourth pass: deterministic Reasoning/Maths top-up up to exact targetCount (125 or 150)
  if (result.length < targetCount) {
    const hasReasoning = allowedSubjects.has('reasoning');
    const useHigherMath = filter.exam === 'TGT' || filter.exam === 'PGT';
    if (targetDifficulty) {
      const mathExtras = generateMathForDifficulty(
        filter.year,
        filter.exam,
        filter.paper,
        targetDifficulty,
        targetCount - result.length,
        300
      );
      mathExtras.forEach((q) => {
        if (result.length < targetCount) pushPaperUnique(q, false);
      });
    }
    let extraIdx = 120;
    let guard = 0;
    while (result.length < targetCount && guard < 600) {
      guard++;
      let candidate: Question;
      if (hasReasoning && guard % 3 === 0) {
        candidate = generateReasoningQuestion(filter.year, extraIdx++, filter.exam, filter.paper, 55 + guard);
      } else if (useHigherMath) {
        candidate = generateTgtPgtMathQuestion(filter.year, extraIdx++, filter.exam, filter.paper, 66 + guard);
      } else {
        candidate = generateMathQuestion(filter.year, extraIdx++, filter.exam, filter.paper, 77 + guard);
      }
      if (!targetDifficulty || inferQuestionDifficulty(candidate) === targetDifficulty) {
        pushPaperUnique(candidate, false);
      }
    }
  }

  return result.slice(0, targetCount);
}

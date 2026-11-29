import React, { useMemo, useState } from 'react';
import {
  ArrowRight,
  Award,
  BookOpen,
  CheckCircle2,
  Eye,
  EyeOff,
  FileText,
  GraduationCap,
  Search,
  Sparkles,
  Target,
  TrendingUp,
} from 'lucide-react';
import { useLanguage } from '../context/LanguageContext';
import { useAuth } from '../context/AuthContext';
import { ExamFilter, ExamType } from '../types';
import { DEMO_QUESTIONS } from '../data/demoQuestions';

interface ExamGuidesViewProps {
  onNavigate: (view: string) => void;
  onStartQuiz: (filter: ExamFilter, mode: 'practice' | 'mock') => void;
  onOpenAuth?: (mode: 'login' | 'register') => void;
}

type GuideTrackFilter = 'ALL' | 'UPTET' | 'CTET' | 'SUPER_TET' | 'TGT_PGT';

interface SolvedSampleQuestion {
  id: string;
  track: Exclude<GuideTrackFilter, 'ALL'>;
  examLabel: string;
  yearTag: string;
  questionHi: string;
  questionEn: string;
  answerHi: string;
  answerEn: string;
  explanationHi: string;
  explanationEn: string;
}

const CUTOFF_BENCHMARKS = [
  {
    exam: 'UPTET (Paper 1 & 2)',
    track: 'UPTET' as const,
    totalMarks: '150 Marks (150 MCQs)',
    negative: 'No Negative Marking',
    genCutoffHi: '90 अंक (60%)',
    genCutoffEn: '90 Marks (60%)',
    resCutoffHi: '82 अंक (55% OBC/SC/ST)',
    resCutoffEn: '82 Marks (55% OBC/SC/ST)',
    meritFormulaHi: 'पात्रता प्रमाणपत्र (आजीवन वैध)',
    meritFormulaEn: 'Eligibility Certificate (Lifetime Valid)',
  },
  {
    exam: 'CTET (CBSE Paper 1 & 2)',
    track: 'CTET' as const,
    totalMarks: '150 Marks (150 MCQs)',
    negative: 'No Negative Marking',
    genCutoffHi: '90+ अंक (60%)',
    genCutoffEn: '90+ Marks (60%)',
    resCutoffHi: '82+ अंक (55% आरक्षित)',
    resCutoffEn: '82+ Marks (55% Reserved)',
    meritFormulaHi: 'KVS, NVS, DSSSB व राज्य भर्ती हेतु पात्र',
    meritFormulaEn: 'Qualifies for KVS, NVS, DSSSB & State Recruitment',
  },
  {
    exam: 'Super TET (PRT & Junior)',
    track: 'SUPER_TET' as const,
    totalMarks: '150 Marks (150 MCQs)',
    negative: 'No Negative Marking',
    genCutoffHi: '97 अंक (65%) न्यूनतम + मेरिट',
    genCutoffEn: '97 Marks (65%) Min + Merit',
    resCutoffHi: '90 अंक (60%) न्यूनतम + मेरिट',
    resCutoffEn: '90 Marks (60%) Min + Merit',
    meritFormulaHi: '40% शैक्षिक गुणांक + 60% लिखित परीक्षा अंक',
    meritFormulaEn: '40% Academic Weightage + 60% Written Score',
  },
  {
    exam: 'UP TGT (Classes 9–10)',
    track: 'TGT_PGT' as const,
    totalMarks: '500 Marks (125 MCQs)',
    negative: 'No Negative Marking',
    genCutoffHi: '360–425+ (विषयवार मेरिट)',
    genCutoffEn: '360–425+ (Subject Merit)',
    resCutoffHi: '335–405+ (OBC/SC श्रेणी)',
    resCutoffEn: '335–405+ (OBC/SC Category)',
    meritFormulaHi: '100% लिखित परीक्षा मेरिट (कोई साक्षात्कार नहीं)',
    meritFormulaEn: '100% Written Exam Merit (No Interview)',
  },
  {
    exam: 'UP PGT (Classes 11–12)',
    track: 'TGT_PGT' as const,
    totalMarks: '425 Written + 50 Int. + 25 Wt.',
    negative: 'No Negative Marking',
    genCutoffHi: '355–405 / 500 (अंतिम मेरिट)',
    genCutoffEn: '355–405 / 500 (Final Merit)',
    resCutoffHi: '330–385 / 500 (आरक्षित मेरिट)',
    resCutoffEn: '330–385 / 500 (Reserved Merit)',
    meritFormulaHi: '85% लिखित + 10% साक्षात्कार + 5% विशेष योग्यता',
    meritFormulaEn: '85% Written + 10% Interview + 5% Academic Weightage',
  },
];

const EXTRA_PUBLIC_PYQS: SolvedSampleQuestion[] = [
  {
    id: 'guide-stet-1',
    track: 'SUPER_TET',
    examLabel: 'Super TET PRT · GK & Polity',
    yearTag: 'PYQ Model',
    questionHi: 'भारतीय संविधान के किस अनुच्छेद के अंतर्गत 6 से 14 वर्ष तक के बच्चों के लिए निःशुल्क एवं अनिवार्य शिक्षा का अधिकार (RTE) मौलिक अधिकार बनाया गया?',
    questionEn: 'Under which Article of the Indian Constitution is Free and Compulsory Education (RTE) for children aged 6–14 years guaranteed as a Fundamental Right?',
    answerHi: 'अनुच्छेद 21A (86वाँ संविधान संशोधन, 2002)',
    answerEn: 'Article 21A (86th Constitutional Amendment Act, 2002)',
    explanationHi: '86वें संविधान संशोधन अधिनियम 2002 द्वारा भाग III में अनुच्छेद 21A जोड़ा गया तथा 1 अप्रैल 2010 से शिक्षा का अधिकार अधिनियम (RTE 2009) पूरे देश में लागू हुआ।',
    explanationEn: 'The 86th Amendment (2002) inserted Article 21A into Part III of the Constitution, operationalized nationwide via the RTE Act 2009 effective April 1, 2010.',
  },
  {
    id: 'guide-stet-2',
    track: 'SUPER_TET',
    examLabel: 'Super TET · Teaching & ICT',
    yearTag: 'PYQ Model',
    questionHi: 'एनसीईआरटी (NCERT) तथा शिक्षा मंत्रालय द्वारा शुरू किया गया "DIKSHA" पोर्टल मुख्य रूप से किस उद्देश्य से संबंधित है?',
    questionEn: 'The "DIKSHA" digital platform launched by the Ministry of Education & NCERT is primarily designed for which purpose?',
    answerHi: 'शिक्षक प्रशिक्षण एवं डिजिटल ई-सामग्री (QR-कोडित पाठ्यपुस्तकें)',
    answerEn: 'Teacher capacity building & energized QR-coded school e-content',
    explanationHi: 'DIKSHA (Digital Infrastructure for Knowledge Sharing) शिक्षकों व विद्यार्थियों को बहुभाषी ई-कंटेंट, प्रशिक्षण मॉड्यूल और मूल्यांकन संसाधन उपलब्ध कराता है।',
    explanationEn: 'DIKSHA provides multilingual digital textbooks, teacher professional development courses, and interactive assessments across Indian states.',
  },
  {
    id: 'guide-tgt-1',
    track: 'TGT_PGT',
    examLabel: 'UP TGT Hindi Sahitya',
    yearTag: '2016–2021 PYQ',
    questionHi: 'आचार्य रामचंद्र शुक्ल ने हिंदी साहित्य के प्रारंभिक काल (संवत् 1050–1375) को किस नाम से अभिहित किया है?',
    questionEn: 'By what primary period name did Acharya Ramchandra Shukla classify the earliest era (Samvat 1050–1375) of Hindi Literature?',
    answerHi: 'वीरगाथा काल (Adikal)',
    answerEn: 'Veergatha Kal (Heroic Narrative Period)',
    explanationHi: 'आचार्य शुक्ल ने "हिंदी साहित्य का इतिहास" (1929) में रासो ग्रंथों की वीर रस प्रधान प्रवृत्ति के कारण इसे वीरगाथा काल नाम दिया, जिसे हजारी प्रसाद द्विवेदी ने आदिकाल कहा।',
    explanationEn: 'In "Hindi Sahitya ka Itihas" (1929), Shukla named it Veergatha Kal based on heroic Raso epics, while Hazari Prasad Dwivedi termed it Adikal.',
  },
  {
    id: 'guide-tgt-2',
    track: 'TGT_PGT',
    examLabel: 'UP TGT English Literature',
    yearTag: '2021 PYQ',
    questionHi: 'विलियम वर्ड्सवर्थ एवं सैमुअल टेलर कॉलरिज द्वारा प्रकाशित किस काव्य संग्रह को अंग्रेजी साहित्य में स्वच्छंदतावाद (Romantic Revival) की शुरुआत माना जाता है?',
    questionEn: 'Which joint poetry collection published by William Wordsworth and S.T. Coleridge marks the beginning of the Romantic Movement in English Literature?',
    answerHi: 'लिरिकल बैलेड्स (Lyrical Ballads, 1798)',
    answerEn: 'Lyrical Ballads (1798)',
    explanationHi: '1798 में प्रकाशित "Lyrical Ballads" में वर्ड्सवर्थ की "Tintern Abbey" तथा कॉलरिज की "The Rime of the Ancient Mariner" शामिल थीं। 1800 संस्करण की Preface स्वच्छंदतावाद का घोषणापत्र मानी जाती है।',
    explanationEn: 'Published in 1798 with poems including Tintern Abbey and The Rime of the Ancient Mariner, its 1800 Preface became the manifesto of English Romanticism.',
  },
  {
    id: 'guide-pgt-1',
    track: 'TGT_PGT',
    examLabel: 'UP PGT Physics / Science',
    yearTag: 'PYQ Model',
    questionHi: 'पृथ्वी की सतह से किसी वस्तु का पलायन वेग (Escape Velocity) लगभग कितना होता है?',
    questionEn: 'What is the approximate escape velocity required for an object to overcome Earth’s gravitational pull from the surface?',
    answerHi: '11.2 किमी/सेकंड (v_e = √(2gR))',
    answerEn: '11.2 km/s (v_e = √(2gR))',
    explanationHi: 'पलायन वेग प्रक्षेपण कोण या वस्तु के द्रव्यमान पर निर्भर नहीं करता। सूत्र v_e = √(2GM/R) से पृथ्वी के लिए इसका मान 11.2 km/s आता है।',
    explanationEn: 'Escape velocity is independent of launch angle and projectile mass; substituting Earth’s mass and radius in √(2GM/R) yields 11.2 km/s.',
  },
  {
    id: 'guide-ctet-2',
    track: 'CTET',
    examLabel: 'CTET Pedagogy · NEP 2020',
    yearTag: '2024–2026 PYQ',
    questionHi: 'राष्ट्रीय शिक्षा नीति (NEP 2020) में विद्यालयी शिक्षा की 10+2 संरचना के स्थान पर कौन-सी नई शैक्षणिक संरचना प्रस्तावित की गई है?',
    questionEn: 'In the National Education Policy (NEP 2020), which new curricular and pedagogical structure replaces the traditional 10+2 system?',
    answerHi: '5 + 3 + 3 + 4 संरचना (आयु 3 से 18 वर्ष)',
    answerEn: '5 + 3 + 3 + 4 Structure (Ages 3 to 18)',
    explanationHi: 'NEP 2020 के अंतर्गत 4 चरण हैं: Foundational (5 वर्ष: आंगनवाड़ी/बालवाटिका + कक्षा 1–2), Preparatory (3 वर्ष: कक्षा 3–5), Middle (3 वर्ष: कक्षा 6–8), और Secondary (4 वर्ष: कक्षा 9–12)।',
    explanationEn: 'NEP 2020 divides schooling into Foundational (5 yrs: Pre-school + Gr 1–2), Preparatory (3 yrs: Gr 3–5), Middle (3 yrs: Gr 6–8), and Secondary (4 yrs: Gr 9–12).',
  },
];

export const ExamGuidesView: React.FC<ExamGuidesViewProps> = ({
  onNavigate,
  onStartQuiz,
  onOpenAuth,
}) => {
  const { language } = useLanguage();
  const { isAuthorizedForTests } = useAuth();
  const isHi = language === 'hi';

  const [selectedTrack, setSelectedTrack] = useState<GuideTrackFilter>('ALL');
  const [searchQuery, setSearchQuery] = useState('');
  const [hiddenAnswers, setHiddenAnswers] = useState<Record<string, boolean>>({});

  const allPublicSamples: SolvedSampleQuestion[] = useMemo(() => {
    const demoMapped: SolvedSampleQuestion[] = DEMO_QUESTIONS.map((q) => ({
      id: q.id,
      track: q.exam === 'CTET' ? 'CTET' : 'UPTET',
      examLabel: `${q.exam} · ${q.subject.toUpperCase()}`,
      yearTag: `${q.year} Solved`,
      questionHi: q.questionHi,
      questionEn: q.questionEn,
      answerHi: q.optionsHi[q.correctOptionIndex] || '',
      answerEn: q.optionsEn[q.correctOptionIndex] || '',
      explanationHi: q.explanationHi || '',
      explanationEn: q.explanationEn || '',
    }));
    return [...demoMapped, ...EXTRA_PUBLIC_PYQS];
  }, []);

  const filteredSamples = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return allPublicSamples.filter((item) => {
      if (selectedTrack !== 'ALL' && item.track !== selectedTrack) return false;
      if (!q) return true;
      return `${item.examLabel} ${item.questionHi} ${item.questionEn} ${item.answerHi} ${item.answerEn} ${item.explanationHi} ${item.explanationEn}`
        .toLowerCase()
        .includes(q);
    });
  }, [allPublicSamples, selectedTrack, searchQuery]);

  const filteredCutoffs = useMemo(() => {
    return CUTOFF_BENCHMARKS.filter(
      (row) => selectedTrack === 'ALL' || row.track === selectedTrack
    );
  }, [selectedTrack]);

  const guideJsonLd = useMemo(
    () =>
      JSON.stringify({
        '@context': 'https://schema.org',
        '@type': 'LearningResource',
        name: 'UPTET, CTET, Super TET & UP TGT/PGT Cut-Offs & Solved PYQ Guide',
        description:
          'Public exam preparation guide covering UPTET, CTET, Super TET and UP TGT/PGT qualifying marks, cut-off trends, merit formulas, and bilingual solved previous-year questions.',
        educationalLevel: 'Teacher Eligibility & Government Teaching Recruitment',
        inLanguage: ['hi-IN', 'en-IN'],
        learningResourceType: ['Exam Guide', 'Sample Solved Questions', 'Cut-Off Reference'],
        provider: {
          '@type': 'EducationalOrganization',
          name: 'TET MASTER – Aarav IT Solutions',
        },
      }),
    []
  );

  const trackTabs: Array<{ id: GuideTrackFilter; labelHi: string; labelEn: string }> = [
    { id: 'ALL', labelHi: 'सभी परीक्षाएं', labelEn: 'All Exams' },
    { id: 'UPTET', labelHi: 'UPTET', labelEn: 'UPTET' },
    { id: 'CTET', labelHi: 'CTET', labelEn: 'CTET' },
    { id: 'SUPER_TET', labelHi: 'Super TET', labelEn: 'Super TET' },
    { id: 'TGT_PGT', labelHi: 'UP TGT & PGT', labelEn: 'UP TGT & PGT' },
  ];

  const handleLaunchExam = (exam: ExamType) => {
    if (!isAuthorizedForTests && onOpenAuth) {
      onOpenAuth('register');
      return;
    }
    onStartQuiz({ exam, year: 2026, paper: 'Paper 1', subject: 'all' }, 'practice');
  };

  return (
    <div className="max-w-6xl mx-auto space-y-8 pb-16">
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: guideJsonLd }} />

      {/* Editorial Hero Header */}
      <section className="rounded-3xl bg-[#0B1E3B] border border-slate-800/80 text-white p-6 sm:p-8 lg:p-10 shadow-xl space-y-5 relative overflow-hidden">
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 bg-[radial-gradient(ellipse_at_top_right,rgba(29,78,216,0.34),transparent_60%)]"
        />
        <div className="relative flex flex-col lg:flex-row lg:items-end justify-between gap-6">
          <div className="space-y-3 max-w-3xl">
            <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-amber-300">
              <TrendingUp className="w-4 h-4" />
              <span>
                {isHi
                  ? 'निःशुल्क परीक्षा गाइड · कट-ऑफ ट्रेंड्स एवं हल प्रश्न'
                  : 'Public Exam Guides · Cut-Off Trends & Solved Samples'}
              </span>
            </div>
            <h1 className="text-2xl sm:text-3xl lg:text-4xl font-extrabold tracking-tight text-balance">
              {isHi
                ? 'UPTET, CTET, Super TET एवं UP TGT/PGT कट-ऑफ व हल प्रश्न संग्रह'
                : 'UPTET, CTET, Super TET & TGT/PGT Cut-Offs & Solved PYQ Guide'}
            </h1>
            <p className="text-xs sm:text-sm text-slate-200 leading-relaxed max-w-2xl">
              {isHi
                ? 'सभी प्रमुख शिक्षक भर्ती परीक्षाओं के उत्तीर्णांक मानदंड, मेरिट गुणांक सूत्र, और 2013–2026 के महत्वपूर्ण द्विभाषी हल प्रश्न बिना लॉगिन के पढ़ें।'
                : 'Explore official qualifying cut-offs, final selection merit formulas, and bilingual solved previous-year questions (2013–2026) with zero login required.'}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-3 shrink-0">
            <button
              type="button"
              onClick={() => handleLaunchExam('UPTET')}
              className="px-5 py-3 bg-amber-400 hover:bg-amber-300 text-slate-950 font-extrabold text-xs sm:text-sm rounded-xl inline-flex items-center gap-2 shadow-md transition-colors whitespace-nowrap"
            >
              <span>
                {isAuthorizedForTests
                  ? isHi
                    ? 'फुल मॉक टेस्ट शुरू करें'
                    : 'Launch Full Mock Test'
                  : isHi
                    ? '6,650+ प्रश्न अनलॉक (मुफ़्त OTP)'
                    : 'Unlock All 6,650+ MCQs (Free OTP)'}
              </span>
              <ArrowRight className="w-4 h-4" />
            </button>
            <a
              href="/syllabus"
              onClick={(e) => {
                e.preventDefault();
                onNavigate('syllabus');
              }}
              className="px-4 py-3 bg-white/10 hover:bg-white/20 border border-white/20 text-white font-bold text-xs sm:text-sm rounded-xl inline-flex items-center gap-1.5 transition-colors whitespace-nowrap"
            >
              <BookOpen className="w-4 h-4 text-amber-300" />
              <span>{isHi ? 'सिलेबस देखें' : 'View Syllabus'}</span>
            </a>
          </div>
        </div>

        {/* Track Filter + Instant Search */}
        <div className="relative pt-4 border-t border-white/15 flex flex-col md:flex-row md:items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-2" role="tablist" aria-label="Exam Guide Track Filter">
            {trackTabs.map((tab) => {
              const active = selectedTrack === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  role="tab"
                  aria-selected={active}
                  onClick={() => setSelectedTrack(tab.id)}
                  className={`px-3.5 py-2 rounded-xl text-xs font-bold border transition-colors whitespace-nowrap ${
                    active
                      ? 'bg-amber-400 text-slate-950 border-amber-400 shadow-sm'
                      : 'bg-white/10 hover:bg-white/20 text-slate-200 border-white/15'
                  }`}
                >
                  {isHi ? tab.labelHi : tab.labelEn}
                </button>
              );
            })}
          </div>

          <div className="relative w-full md:w-72">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="search"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder={isHi ? 'टॉपिक या प्रश्न खोजें (जैसे RTE, NEP)...' : 'Search topic (RTE, NEP, Piaget)...'}
              aria-label={isHi ? 'हल प्रश्न खोजें' : 'Search solved guide questions'}
              className="w-full bg-[#10274A] border border-white/20 focus:border-amber-300 rounded-xl pl-9 pr-3 py-2 text-xs text-white placeholder:text-slate-400 focus:outline-none"
            />
          </div>
        </div>
      </section>

      {/* SECTION 1: OFFICIAL CUT-OFF & MERIT SELECTION MATRIX */}
      <section aria-labelledby="cutoff-matrix-heading" className="bg-tm-surface border border-tm-border rounded-3xl p-5 sm:p-7 shadow-sm space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-2">
          <div>
            <span className="text-xs font-extrabold uppercase tracking-wider text-tm-accent inline-flex items-center gap-1.5">
              <Target className="w-3.5 h-3.5" />
              <span>{isHi ? 'न्यूनतम उत्तीर्णांक एवं अंतिम मेरिट' : 'Qualifying Marks & Final Selection Criteria'}</span>
            </span>
            <h2 id="cutoff-matrix-heading" className="text-xl sm:text-2xl font-extrabold text-tm-text tracking-tight">
              {isHi
                ? 'UPTET, CTET, Super TET एवं TGT/PGT कट-ऑफ तालिका'
                : 'Cut-Off Benchmarks & Merit Weightage Matrix'}
            </h2>
          </div>
          <span className="text-xs font-semibold text-tm-text-muted tabular-nums">
            {isHi ? 'अद्यतन 2026 परीक्षा मानक' : 'Updated 2026 Exam Norms'}
          </span>
        </div>

        <div className="overflow-x-auto rounded-2xl border border-tm-border">
          <table className="w-full text-left border-collapse text-xs sm:text-sm">
            <thead className="bg-tm-surface-alt text-tm-text font-extrabold border-b border-tm-border">
              <tr>
                <th className="py-3 px-4">{isHi ? 'परीक्षा' : 'Examination'}</th>
                <th className="py-3 px-4">{isHi ? 'अंक व प्रश्न' : 'Total Marks'}</th>
                <th className="py-3 px-4">{isHi ? 'सामान्य वर्ग (Gen)' : 'General Cut-Off'}</th>
                <th className="py-3 px-4">{isHi ? 'आरक्षित वर्ग (OBC/SC/ST)' : 'Reserved Cut-Off'}</th>
                <th className="py-3 px-4">{isHi ? 'चयन / वैधता नियम' : 'Selection / Validity Rule'}</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-tm-border bg-tm-bg tabular-nums">
              {filteredCutoffs.map((row) => (
                <tr key={row.exam} className="hover:bg-tm-surface transition-colors">
                  <td className="py-3.5 px-4 font-extrabold text-tm-text whitespace-nowrap">{row.exam}</td>
                  <td className="py-3.5 px-4 text-tm-text-soft">
                    <div>{row.totalMarks}</div>
                    <div className="text-[11px] text-emerald-700 dark:text-emerald-400 font-semibold">
                      {row.negative}
                    </div>
                  </td>
                  <td className="py-3.5 px-4 font-bold text-tm-accent">
                    {isHi ? row.genCutoffHi : row.genCutoffEn}
                  </td>
                  <td className="py-3.5 px-4 font-semibold text-tm-text-soft">
                    {isHi ? row.resCutoffHi : row.resCutoffEn}
                  </td>
                  <td className="py-3.5 px-4 text-tm-text-soft">
                    {isHi ? row.meritFormulaHi : row.meritFormulaEn}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      {/* SECTION 2: FREE SAMPLE SOLVED PYQs (CRAWLABLE PUBLIC ARCHIVE) */}
      <section aria-labelledby="public-pyq-heading" className="space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-2">
          <div>
            <span className="text-xs font-extrabold uppercase tracking-wider text-tm-accent inline-flex items-center gap-1.5">
              <FileText className="w-3.5 h-3.5" />
              <span>{isHi ? 'प्रमुख हल किए गए नमूना प्रश्न' : 'Free Sample Solved Papers'}</span>
            </span>
            <h2 id="public-pyq-heading" className="text-xl sm:text-2xl font-extrabold text-tm-text tracking-tight">
              {isHi
                ? 'विस्तृत द्विभाषी व्याख्या सहित महत्वपूर्ण प्रश्न'
                : 'High-Yield Solved Questions with Bilingual Explanations'}
            </h2>
          </div>
          <span className="text-xs font-bold text-tm-text-muted tabular-nums">
            {isHi ? `कुल प्रश्न: ${filteredSamples.length}` : `Showing ${filteredSamples.length} Solved Samples`}
          </span>
        </div>

        {filteredSamples.length === 0 ? (
          <div className="bg-tm-surface border border-tm-border rounded-2xl p-6 text-center space-y-2">
            <p className="text-sm font-bold text-tm-text">
              {isHi ? 'आपकी खोज से मेल खाने वाला कोई प्रश्न नहीं मिला।' : 'No matching solved sample questions found.'}
            </p>
            <button
              type="button"
              onClick={() => {
                setSelectedTrack('ALL');
                setSearchQuery('');
              }}
              className="px-4 py-2 rounded-xl bg-tm-accent text-tm-accent-fg text-xs font-bold"
            >
              {isHi ? 'सभी प्रश्न दिखाएं' : 'Show All Samples'}
            </button>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {filteredSamples.map((item, idx) => {
              const isHidden = Boolean(hiddenAnswers[item.id]);
              return (
                <article
                  key={item.id}
                  className="bg-tm-surface border border-tm-border rounded-2xl p-5 flex flex-col justify-between space-y-4 shadow-sm"
                >
                  <div className="space-y-2.5">
                    <div className="flex items-center justify-between gap-2 text-xs">
                      <span className="font-extrabold text-tm-accent uppercase tracking-wide">
                        {item.examLabel}
                      </span>
                      <span className="text-tm-text-muted font-semibold tabular-nums">
                        #{String(idx + 1).padStart(2, '0')} · {item.yearTag}
                      </span>
                    </div>

                    <h3 className="text-sm sm:text-base font-bold text-tm-text leading-snug">
                      {item.questionHi}
                    </h3>
                    <p className="text-xs text-tm-text-soft italic leading-snug">
                      {item.questionEn}
                    </p>
                  </div>

                  <div className="space-y-2 pt-2 border-t border-tm-border">
                    <div className="flex items-center justify-between gap-2">
                      <span className="inline-flex items-center gap-1.5 text-xs font-extrabold text-emerald-700 dark:text-emerald-400">
                        <CheckCircle2 className="w-3.5 h-3.5 shrink-0" />
                        <span>{isHi ? 'सटीक उत्तर एवं व्याख्या' : 'Verified Answer & Solution'}</span>
                      </span>
                      <button
                        type="button"
                        onClick={() =>
                          setHiddenAnswers((prev) => ({
                            ...prev,
                            [item.id]: !prev[item.id],
                          }))
                        }
                        className="text-[11px] font-bold text-tm-text-muted hover:text-tm-accent inline-flex items-center gap-1"
                      >
                        {isHidden ? <Eye className="w-3.5 h-3.5" /> : <EyeOff className="w-3.5 h-3.5" />}
                        <span>{isHidden ? (isHi ? 'दिखाएं' : 'Show') : (isHi ? 'छुपाएं' : 'Hide')}</span>
                      </button>
                    </div>

                    {!isHidden && (
                      <div className="bg-tm-bg border border-tm-border rounded-xl p-3.5 space-y-1.5 text-xs">
                        <p className="font-extrabold text-tm-text">
                          {isHi ? item.answerHi : item.answerEn}
                        </p>
                        <p className="text-tm-text-soft leading-relaxed">
                          {isHi ? item.explanationHi : item.explanationEn}
                        </p>
                      </div>
                    )}
                  </div>
                </article>
              );
            })}
          </div>
        )}
      </section>

      {/* SECTION 3: 70-20-10 HIGH-SCORE BLUEPRINT & INTERNAL NAVIGATION */}
      <section className="bg-tm-surface border border-tm-border rounded-3xl p-6 sm:p-8 shadow-sm space-y-5">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="space-y-1">
            <span className="text-xs font-extrabold uppercase tracking-wider text-tm-accent inline-flex items-center gap-1.5">
              <GraduationCap className="w-4 h-4" />
              <span>{isHi ? 'चयन के लिए 70-20-10 रणनीति' : '70-20-10 High-Score Preparation Blueprint'}</span>
            </span>
            <h2 className="text-xl font-extrabold text-tm-text">
              {isHi
                ? 'पहली ही कोशिश में UPTET/CTET व Super TET उत्तीर्ण करने की कार्ययोजना'
                : 'Actionable Daily Blueprint for First-Attempt Selection'}
            </h2>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <a
              href="/leaderboard"
              onClick={(e) => {
                e.preventDefault();
                onNavigate('leaderboard');
              }}
              className="px-4 py-2 rounded-xl bg-tm-bg hover:bg-tm-surface-alt border border-tm-border text-xs font-bold text-tm-text inline-flex items-center gap-1.5"
            >
              <Award className="w-3.5 h-3.5 text-tm-accent" />
              <span>{isHi ? 'टॉपर्स लीडरबोर्ड' : 'Global Leaderboard'}</span>
            </a>
            <button
              type="button"
              onClick={() => handleLaunchExam('CTET')}
              className="px-4 py-2 rounded-xl bg-tm-accent hover:bg-tm-accent-hover text-tm-accent-fg text-xs font-bold inline-flex items-center gap-1.5"
            >
              <Sparkles className="w-3.5 h-3.5" />
              <span>{isHi ? 'पूर्ण टेस्ट शुरू करें' : 'Start Timed Mock'}</span>
            </button>
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-4 text-xs sm:text-sm">
          <div className="bg-tm-bg border border-tm-border rounded-2xl p-4 space-y-1.5">
            <p className="font-black text-tm-accent tabular-nums">70% · PYQ Drills</p>
            <h3 className="font-bold text-tm-text">
              {isHi ? '2013–2026 पिछले पेपर हल करें' : 'Solve 2013–2026 Past Papers'}
            </h3>
            <p className="text-xs text-tm-text-soft leading-relaxed">
              {isHi
                ? 'UPTET, CTET और TGT/PGT के 45–55% प्रश्न पूर्व वर्षों की अवधारणाओं और NCERT थीम्स के इर्द-गिर्द दोहराए जाते हैं।'
                : '45–55% of exam concepts in UPTET, CTET, and TGT/PGT recur directly from NCERT fundamentals and past-year papers.'}
            </p>
          </div>
          <div className="bg-tm-bg border border-tm-border rounded-2xl p-4 space-y-1.5">
            <p className="font-black text-emerald-700 dark:text-emerald-400 tabular-nums">20% · Revision Loop</p>
            <h3 className="font-bold text-tm-text">
              {isHi ? 'बुकमार्क व द्विभाषी व्याख्या' : 'Bookmarks & Weak Topics'}
            </h3>
            <p className="text-xs text-tm-text-soft leading-relaxed">
              {isHi
                ? 'गलत हुए प्रश्नों को बुकमार्क करें और AI Study Studio में सिद्धांतों की सटीक हिंदी/अंग्रेजी व्याख्या दोहराएं।'
                : 'Bookmark missed items and review bilingual explanations alongside your Profile subject strength heatmap.'}
            </p>
          </div>
          <div className="bg-tm-bg border border-tm-border rounded-2xl p-4 space-y-1.5">
            <p className="font-black text-amber-700 dark:text-amber-400 tabular-nums">10% · Timed OMR/CBT</p>
            <h3 className="font-bold text-tm-text">
              {isHi ? '150 / 125-प्रश्न फुल मॉक टेस्ट' : 'Full-Length Mock Simulation'}
            </h3>
            <p className="text-xs text-tm-text-soft leading-relaxed">
              {isHi
                ? 'बिना नेगेटिव मार्किंग वाली परीक्षा में 100% प्रश्न हल करने के लिए टू-पास (Two-Pass) गति अभ्यास अनिवार्य है।'
                : 'Practice Two-Pass exam pacing under real countdown timers so all 150 or 125 items are completed accurately.'}
            </p>
          </div>
        </div>
      </section>
    </div>
  );
};

import React, { useEffect, useMemo, useState } from 'react';
import {
  ArrowRight,
  Award,
  BookOpen,
  CheckCircle2,
  Clock,
  FileText,
  GraduationCap,
  Layers,
  Search,
  TrendingUp,
} from 'lucide-react';
import { useLanguage } from '../context/LanguageContext';
import { ExamFilter, ExamType } from '../types';
import heroSyllabusImg from '../assets/images/hero_syllabus_blueprint_1795628439538.jpg';

interface SyllabusGuideViewProps {
  onNavigate: (view: string) => void;
  onStartQuiz: (filter: ExamFilter, mode: 'practice' | 'mock') => void;
}

type SyllabusTrackId = 'UPTET' | 'CTET' | 'SUPER_TET' | 'TGT_PGT';

interface SubjectDistribution {
  subjectHi: string;
  subjectEn: string;
  questions: string;
  marks: string;
  topicsHi: string;
  topicsEn: string;
}

interface SyllabusTrackDetail {
  id: SyllabusTrackId;
  examType: ExamType;
  badgeHi: string;
  badgeEn: string;
  titleHi: string;
  titleEn: string;
  overviewHi: string;
  overviewEn: string;
  totalQuestions: string;
  maxMarks: string;
  duration: string;
  negativeMarkingHi: string;
  negativeMarkingEn: string;
  qualifyingHi: string;
  qualifyingEn: string;
  subjects: SubjectDistribution[];
}

const SYLLABUS_TRACKS: SyllabusTrackDetail[] = [
  {
    id: 'UPTET',
    examType: 'UPTET',
    badgeHi: 'उत्तर प्रदेश राज्य पात्रता',
    badgeEn: 'UP State Eligibility',
    titleHi: 'UPTET पेपर 1 (प्राथमिक) एवं पेपर 2 (उच्च प्राथमिक)',
    titleEn: 'UPTET Paper 1 (Class 1–5) & Paper 2 (Class 6–8)',
    overviewHi:
      'उत्तर प्रदेश बेसिक शिक्षा बोर्ड (UPBEB) द्वारा आयोजित UPTET परीक्षा कक्षा 1–5 एवं कक्षा 6–8 के शिक्षक पद के लिए अनिवार्य पात्रता परीक्षा है।',
    overviewEn:
      'Conducted for primary (Class 1–5) and upper primary (Class 6–8) teaching eligibility across Uttar Pradesh government and aided schools.',
    totalQuestions: '150 MCQs',
    maxMarks: '150 Marks',
    duration: '150 Minutes',
    negativeMarkingHi: 'नहीं (No Negative Marking)',
    negativeMarkingEn: 'None (No Negative Marking)',
    qualifyingHi: 'सामान्य: 90 (60%) · OBC/SC/ST: 82 (55%)',
    qualifyingEn: 'General: 90 (60%) · OBC/SC/ST: 82 (55%)',
    subjects: [
      {
        subjectHi: 'बाल विकास एवं शिक्षण शास्त्र (CDP)',
        subjectEn: 'Child Development & Pedagogy',
        questions: '30 MCQs',
        marks: '30',
        topicsHi: 'पियाजे, वाइगोत्सकी, कोहलबर्ग, समावेशी शिक्षा, सीखने के सिद्धांत एवं अभिप्रेरणा।',
        topicsEn: 'Piaget, Vygotsky, Kohlberg, Inclusive Education, Learning Theories & Motivation.',
      },
      {
        subjectHi: 'भाषा I – हिंदी (अनिवार्य)',
        subjectEn: 'Language I – Hindi (Compulsory)',
        questions: '30 MCQs',
        marks: '30',
        topicsHi: 'संधि, समास, अलंकार, रस, पर्यायवाची, अपठित गद्यांश व भाषा शिक्षण शास्त्र।',
        topicsEn: 'Sandhi, Samas, Alankar, Ras, Comprehension Passages & Hindi Pedagogy.',
      },
      {
        subjectHi: 'भाषा II – अंग्रेजी / संस्कृत / उर्दू',
        subjectEn: 'Language II – English / Sanskrit / Urdu',
        questions: '30 MCQs',
        marks: '30',
        topicsHi: 'Parts of Speech, Active-Passive, Narration, Vocabulary, Unseen Passage & Pedagogy.',
        topicsEn: 'Grammar, Active-Passive, Narration, Comprehension, Vocabulary & Language Pedagogy.',
      },
      {
        subjectHi: 'गणित (Paper 1) / गणित व विज्ञान या SST (Paper 2)',
        subjectEn: 'Mathematics (P1) / Maths-Science or SST (P2)',
        questions: '30 / 60 MCQs',
        marks: '30 / 60',
        topicsHi: 'संख्या पद्धति, प्रतिशत, लाभ-हानि, ज्यामिति, क्षेत्रमिति एवं एनसीईआरटी विज्ञान/सामाजिक अध्ययन।',
        topicsEn: 'Number System, Percentage, Profit-Loss, Geometry, Mensuration & NCERT Science/SST.',
      },
      {
        subjectHi: 'पर्यावरण अध्ययन (EVS – केवल पेपर 1)',
        subjectEn: 'Environmental Studies (EVS – Paper 1)',
        questions: '30 MCQs',
        marks: '30',
        topicsHi: 'पारिस्थितिकी तंत्र, भारतीय संविधान, नदी-पहाड़, राष्ट्रीय उद्यान, जल एवं प्रदूषण।',
        topicsEn: 'Ecosystem, Indian Constitution, Geography, National Parks, Water & Conservation.',
      },
    ],
  },
  {
    id: 'CTET',
    examType: 'CTET',
    badgeHi: 'CBSE केंद्रीय पात्रता (आजीवन वैध)',
    badgeEn: 'CBSE Central (Lifetime Valid)',
    titleHi: 'CTET पेपर 1 (PRT) एवं पेपर 2 (TGT Elementary)',
    titleEn: 'CTET Paper 1 (Class 1–5) & Paper 2 (Class 6–8)',
    overviewHi:
      'केंद्रीय माध्यमिक शिक्षा बोर्ड (CBSE) की CTET परीक्षा में 50% से अधिक प्रश्न व्यावहारिक शिक्षण शास्त्र (Applied Pedagogy) और NCERT कक्षा 1–8 अवधारणाओं पर आधारित होते हैं।',
    overviewEn:
      'Administered by CBSE with lifetime certificate validity across KVS, NVS, DSSSB, and Central Government schools. Strongly emphasizes NCERT concepts and applied pedagogy.',
    totalQuestions: '150 MCQs',
    maxMarks: '150 Marks',
    duration: '150 Minutes',
    negativeMarkingHi: 'नहीं (No Negative Marking)',
    negativeMarkingEn: 'None (No Negative Marking)',
    qualifyingHi: 'सामान्य: 90+ (60%) · आरक्षित: 82+ (55%)',
    qualifyingEn: 'General: 90+ (60%) · Reserved: 82+ (55%)',
    subjects: [
      {
        subjectHi: 'बाल विकास एवं शिक्षाशास्त्र (CDP)',
        subjectEn: 'Child Development & Pedagogy',
        questions: '30 MCQs',
        marks: '30',
        topicsHi: 'NCF 2005, NEP 2020, RTE Act 2009, बाल-केंद्रित शिक्षा एवं सतत मूल्यांकन (CCE)।',
        topicsEn: 'NCF 2005, NEP 2020, RTE Act 2009, Child-Centered Education & Formative Assessment.',
      },
      {
        subjectHi: 'भाषा I व भाषा II (गद्यांश + शिक्षण शास्त्र)',
        subjectEn: 'Language I & Language II',
        questions: '60 MCQs',
        marks: '60',
        topicsHi: '15 प्रश्न अपठित गद्यांश/पद्यांश और 15 प्रश्न भाषा अधिगम व उपचारात्मक शिक्षण पर।',
        topicsEn: '15 Unseen Passage/Poetry comprehension MCQs + 15 Language Acquisition & Remedial Pedagogy.',
      },
      {
        subjectHi: 'गणित एवं पर्यावरण अध्ययन (Paper 1)',
        subjectEn: 'Mathematics & EVS (Paper 1)',
        questions: '60 MCQs',
        marks: '60',
        topicsHi: 'NCERT कक्षा 3–5 EVS थीम्स (परिवार, भोजन, जल, आश्रय, यात्रा) व वैन हिले ज्यामितीय स्तर।',
        topicsEn: 'NCERT Class 3–5 EVS Themes (Family, Food, Water, Shelter, Travel) & Van Hiele Geometry.',
      },
      {
        subjectHi: 'विज्ञान एवं गणित या सामाजिक विज्ञान (Paper 2)',
        subjectEn: 'Maths & Science or Social Science (Paper 2)',
        questions: '60 MCQs',
        marks: '60',
        topicsHi: 'NCERT कक्षा 6–8 इतिहास, भूगोल, नागरिक शास्त्र, भौतिक/रसायन/जीव विज्ञान और शिक्षण विधियाँ।',
        topicsEn: 'NCERT Class 6–8 History, Geography, Civics, Physics/Chemistry/Biology & Inquiry Pedagogy.',
      },
    ],
  },
  {
    id: 'SUPER_TET',
    examType: 'SUPER_TET_PRT',
    badgeHi: 'सहायक अध्यापक भर्ती परीक्षा',
    badgeEn: 'Assistant Teacher Selection',
    titleHi: 'Super TET Primary (1–5) एवं Junior Aided (6–8)',
    titleEn: 'Super TET PRT & Junior Aided Teacher Recruitment',
    overviewHi:
      'UPTET/CTET उत्तीर्ण करने के बाद सरकारी प्राथमिक व उच्च प्राथमिक विद्यालयों में अंतिम चयन मेरिट हेतु Super TET परीक्षा आयोजित की जाती है।',
    overviewEn:
      'State selection examination taken after clearing UPTET/CTET to determine merit ranking for Assistant Teacher appointments.',
    totalQuestions: '150 MCQs',
    maxMarks: '150 Marks',
    duration: '150 Minutes',
    negativeMarkingHi: 'नहीं (No Negative Marking)',
    negativeMarkingEn: 'None (No Negative Marking)',
    qualifyingHi: 'सामान्य: 97 (65%) · OBC/SC/ST: 90 (60%)',
    qualifyingEn: 'General: 97 (65%) · Reserved: 90 (60%)',
    subjects: [
      {
        subjectHi: 'सामान्य ज्ञान एवं समसामयिकी (GK & CA)',
        subjectEn: 'General Knowledge & Current Affairs',
        questions: '30 MCQs',
        marks: '30',
        topicsHi: 'राष्ट्रीय/अंतर्राष्ट्रीय घटनाएं, उत्तर प्रदेश विशेष GK, पुरस्कार, खेल, कला व संस्कृति।',
        topicsEn: 'National/International Events, UP Special GK, Awards, Sports, Art & Culture.',
      },
      {
        subjectHi: 'भाषा (हिंदी 20 + अंग्रेजी 10 + संस्कृत 10)',
        subjectEn: 'Languages (Hindi + English + Sanskrit)',
        questions: '40 MCQs',
        marks: '40',
        topicsHi: 'तीनों भाषाओं का व्याकरण, अपठित गद्यांश, शब्द रचना एवं मुहावरे।',
        topicsEn: 'Grammar, Unseen Comprehension, Vocabulary, Idioms & Usage across all 3 languages.',
      },
      {
        subjectHi: 'गणित, विज्ञान व पर्यावरण/सामाजिक अध्ययन',
        subjectEn: 'Mathematics, Science & EVS/SST',
        questions: '40 MCQs',
        marks: '40',
        topicsHi: 'अंकगणित, बीजगणित, सामान्य विज्ञान, सौरमंडल, भारतीय स्वतंत्रता संग्राम व संविधान।',
        topicsEn: 'Arithmetic, Algebra, Everyday Science, Solar System, Freedom Movement & Polity.',
      },
      {
        subjectHi: 'शिक्षण कौशल, बाल मनोविज्ञान, जीवन कौशल, तार्किक ज्ञान व IT',
        subjectEn: 'Teaching/Life Skills, CDP, Reasoning & IT',
        questions: '40 MCQs',
        marks: '40',
        topicsHi: 'शिक्षण विधियाँ, व्यावसायिक आचरण, पहेलियाँ/कोडिंग और कंप्यूटर/ICT आधारित शिक्षण।',
        topicsEn: 'Pedagogy, Professional Ethics, Coding-Decoding Reasoning & ICT in Classrooms.',
      },
    ],
  },
  {
    id: 'TGT_PGT',
    examType: 'TGT',
    badgeHi: 'माध्यमिक एवं प्रवक्ता भर्ती',
    badgeEn: 'Secondary & Lecturer Posts',
    titleHi: 'UP TGT (कक्षा 9–10) एवं UP PGT (कक्षा 11–12)',
    titleEn: 'UP TGT (Trained Graduate) & UP PGT (Post Graduate)',
    overviewHi:
      'विषय-विशेषज्ञ शिक्षक पदों के लिए 125 प्रश्नों की लिखित परीक्षा। TGT में 500 अंक (सीधा चयन) तथा PGT में 425 अंक की लिखित परीक्षा + साक्षात्कार होता है।',
    overviewEn:
      'Subject-specialist recruitment exams with 125 MCQs in 2 hours. TGT carries 500 marks with no interview; PGT has 425 written marks + 50 interview + 25 special weightage.',
    totalQuestions: '125 MCQs',
    maxMarks: '500 (TGT) / 425 (PGT)',
    duration: '120 Minutes',
    negativeMarkingHi: 'नहीं (No Negative Marking)',
    negativeMarkingEn: 'None (No Negative Marking)',
    qualifyingHi: 'विषयवार राज्य स्तरीय मेरिट कट-ऑफ',
    qualifyingEn: 'Subject-wise Merit Cut-off List',
    subjects: [
      {
        subjectHi: 'हिंदी साहित्य एवं संस्कृत व्याकरण',
        subjectEn: 'Hindi Literature & Sanskrit Grammar',
        questions: '125 MCQs',
        marks: '500 / 425',
        topicsHi: 'आदिकाल से आधुनिक काल, प्रमुख रचनाएँ, काव्यशास्त्र, अलंकार, रस, छंद व व्याकरण।',
        topicsEn: 'History of Hindi Literature, Poetics, Literary Criticism, Rhetoric & Grammar.',
      },
      {
        subjectHi: 'English Literature & Grammar',
        subjectEn: 'English Literature, Criticism & Grammar',
        questions: '125 MCQs',
        marks: '500 / 425',
        topicsHi: 'Shakespeare, Milton, Wordsworth, Galsworthy, Literary Terms & Figures of Speech.',
        topicsEn: 'Shakespeare, Romantic & Victorian Poets, American/Indian Writing & Rhetoric.',
      },
      {
        subjectHi: 'गणित, भौतिक, रसायन एवं जीव विज्ञान',
        subjectEn: 'Mathematics, Physics, Chemistry & Biology',
        questions: '125 MCQs',
        marks: '500 / 425',
        topicsHi: 'Calculus, Linear Algebra, Mechanics, Optics, Organic/Inorganic Chemistry, Botany & Zoology.',
        topicsEn: 'Calculus, Matrices, Electromagnetism, Thermodynamics, Organic Mechanisms & Taxonomy.',
      },
      {
        subjectHi: 'सामाजिक विज्ञान (इतिहास, भूगोल, राजनीति, अर्थशास्त्र)',
        subjectEn: 'Social Studies (History, Geo, Polity, Econ)',
        questions: '125 MCQs',
        marks: '500 / 425',
        topicsHi: 'प्राचीन-आधुनिक भारत, विश्व भूगोल, संविधान के अनुच्छेद, सिद्धांत व समष्टि अर्थशास्त्र।',
        topicsEn: 'Indian & World History, Physical Geography, Constitutional Law & Macroeconomics.',
      },
    ],
  },
];

export const SyllabusGuideView: React.FC<SyllabusGuideViewProps> = ({
  onNavigate,
  onStartQuiz,
}) => {
  const { language } = useLanguage();
  const [selectedId, setSelectedId] = useState<SyllabusTrackId>('UPTET');
  const [searchQuery, setSearchQuery] = useState<string>(() => {
    if (typeof window === 'undefined') return '';
    return new URLSearchParams(window.location.search).get('q') || '';
  });
  const [heroImgFailed, setHeroImgFailed] = useState(false);

  useEffect(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return;
    if (q.includes('ctet')) setSelectedId('CTET');
    else if (q.includes('super')) setSelectedId('SUPER_TET');
    else if (q.includes('tgt') || q.includes('pgt')) setSelectedId('TGT_PGT');
    else if (q.includes('uptet')) setSelectedId('UPTET');
  }, [searchQuery]);

  const activeTrack =
    SYLLABUS_TRACKS.find((t) => t.id === selectedId) || SYLLABUS_TRACKS[0];

  const filteredSubjects = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return activeTrack.subjects;
    const trackHeaderMatch = `${activeTrack.id} ${activeTrack.titleHi} ${activeTrack.titleEn} ${activeTrack.overviewHi} ${activeTrack.overviewEn}`
      .toLowerCase()
      .includes(q);
    const matched = activeTrack.subjects.filter((s) =>
      `${s.subjectHi} ${s.subjectEn} ${s.topicsHi} ${s.topicsEn}`.toLowerCase().includes(q)
    );
    return matched.length > 0 ? matched : trackHeaderMatch ? activeTrack.subjects : [];
  }, [activeTrack, searchQuery]);

  return (
    <div className="max-w-5xl mx-auto space-y-6">
      {/* Header Banner */}
      <section className="bg-tm-surface border border-tm-border rounded-3xl p-6 sm:p-8 shadow-sm space-y-5">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-center">
          <div className="lg:col-span-7 space-y-4">
            <div className="space-y-2">
              <span className="text-xs font-extrabold uppercase tracking-wider text-tm-accent inline-flex items-center gap-1.5">
                <GraduationCap className="w-4 h-4" />
                <span>
                  {language === 'hi'
                    ? 'नवीनतम आधिकारिक पाठ्यक्रम व परीक्षा संरचना'
                    : 'Updated 2026 Bilingual Exam Syllabus & Blueprint'}
                </span>
              </span>
              <h1 className="text-2xl sm:text-3xl font-extrabold text-tm-text tracking-tight text-balance">
                {language === 'hi'
                  ? 'UPTET, CTET, Super TET एवं TGT/PGT संपूर्ण सिलेबस'
                  : 'UPTET, CTET, Super TET & UP TGT/PGT Syllabus Guide'}
              </h1>
              <p className="text-xs sm:text-sm text-tm-text-soft leading-relaxed">
                {language === 'hi'
                  ? 'प्रत्येक परीक्षा के विषयवार अंक विभाजन, समय सीमा व उत्तीर्ण मानदंड देखें।'
                  : 'Subject-wise question counts, marking schemes, duration, and qualifying marks.'}
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-2.5">
              <button
                type="button"
                onClick={() =>
                  onStartQuiz(
                    { exam: activeTrack.examType, year: 2026, paper: 'Paper 1', subject: 'all' },
                    'practice'
                  )
                }
                className="px-5 py-2.5 bg-tm-accent hover:bg-tm-accent-hover text-tm-accent-fg font-bold text-xs sm:text-sm rounded-xl inline-flex items-center gap-2 shadow-sm whitespace-nowrap"
              >
                <span>
                  {language === 'hi' ? 'इस परीक्षा का अभ्यास करें' : 'Practice This Track'}
                </span>
                <ArrowRight className="w-4 h-4" />
              </button>
              <button
                type="button"
                onClick={() => onNavigate('exam-guides')}
                className="px-4 py-2.5 bg-tm-bg hover:bg-tm-surface-alt border border-tm-border text-tm-text font-bold text-xs sm:text-sm rounded-xl inline-flex items-center gap-1.5 whitespace-nowrap"
              >
                <TrendingUp className="w-4 h-4 text-tm-accent" />
                <span>{language === 'hi' ? 'कट-ऑफ व हल प्रश्न' : 'Cut-Offs & Solved Samples'}</span>
              </button>
            </div>
          </div>

          <div className="lg:col-span-5">
            <div className="relative aspect-[16/9] rounded-2xl overflow-hidden border border-tm-border bg-slate-900 shadow-md group">
              {!heroImgFailed ? (
                <img
                  src={heroSyllabusImg}
                  alt={
                    language === 'hi'
                      ? 'UPTET, CTET एवं Super TET पाठ्यक्रम व तैयारी मानचित्र'
                      : 'UPTET, CTET & Super TET Exam Blueprint Guide'
                  }
                  referrerPolicy="no-referrer"
                  onError={() => setHeroImgFailed(true)}
                  className="w-full h-full object-cover object-center group-hover:scale-[1.03] transition-transform duration-500"
                />
              ) : (
                <div className="w-full h-full bg-gradient-to-br from-blue-950 via-slate-900 to-slate-950" />
              )}
              <div className="absolute inset-0 bg-gradient-to-t from-slate-950/90 via-slate-950/30 to-transparent" />
              <div className="absolute inset-x-0 bottom-0 p-3.5 text-white">
                <p className="text-[11px] font-bold text-amber-300 uppercase tracking-wider">
                  {language === 'hi' ? '2026 अद्यतन ब्लूप्रिंट' : '2026 Updated Pattern'}
                </p>
                <p className="text-xs font-semibold text-blue-100">
                  {language === 'hi'
                    ? '6,650+ द्विभाषी प्रश्नों के साथ टॉपिक-वाइज तैयारी'
                    : 'Topic-aligned with 6,650+ bilingual mock MCQs'}
                </p>
              </div>
            </div>
          </div>
        </div>

        {/* Track Switcher Tabs + Topic Search (?q= SearchAction target) */}
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-3 pt-3 border-t border-tm-border">
          <div
            role="tablist"
            aria-label={language === 'hi' ? 'परीक्षा पाठ्यक्रम चुनें' : 'Select exam syllabus'}
            className="flex flex-wrap items-center gap-2"
          >
            {SYLLABUS_TRACKS.map((track) => {
              const active = track.id === selectedId;
              return (
                <button
                  key={track.id}
                  type="button"
                  role="tab"
                  aria-selected={active}
                  onClick={() => setSelectedId(track.id)}
                  className={`px-4 py-2 rounded-xl text-xs sm:text-sm font-bold border transition-all whitespace-nowrap ${
                    active
                      ? 'bg-tm-accent text-tm-accent-fg border-tm-accent shadow-sm'
                      : 'bg-tm-bg hover:bg-tm-surface-alt text-tm-text-soft border-tm-border'
                  }`}
                >
                  {track.id === 'SUPER_TET'
                    ? 'Super TET (PRT/Jr)'
                    : track.id === 'TGT_PGT'
                      ? 'UP TGT & PGT'
                      : track.id}
                </button>
              );
            })}
          </div>

          <div className="relative w-full md:w-72">
            <Search className="w-4 h-4 text-tm-text-muted absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="search"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder={language === 'hi' ? 'विषय या टॉपिक खोजें (जैसे CDP, हिंदी)...' : 'Search syllabus topic (CDP, Maths)...'}
              aria-label={language === 'hi' ? 'सिलेबस खोजें' : 'Search syllabus topics'}
              className="w-full bg-tm-bg border border-tm-border focus:border-tm-accent rounded-xl pl-9 pr-3 py-2 text-xs text-tm-text placeholder:text-tm-text-muted focus:outline-none"
            />
          </div>
        </div>
      </section>

      {/* Active Track Blueprint & Key Facts */}
      <section className="bg-tm-surface border border-tm-border rounded-3xl p-6 sm:p-8 shadow-sm space-y-6">
        <div className="space-y-2">
          <span className="text-xs font-bold text-tm-accent">
            {language === 'hi' ? activeTrack.badgeHi : activeTrack.badgeEn}
          </span>
          <h2 className="text-xl sm:text-2xl font-extrabold text-tm-text">
            {language === 'hi' ? activeTrack.titleHi : activeTrack.titleEn}
          </h2>
          <p className="text-xs sm:text-sm text-tm-text-soft leading-relaxed">
            {language === 'hi' ? activeTrack.overviewHi : activeTrack.overviewEn}
          </p>
        </div>

        {/* 4 Key Specification Cards */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3.5 tabular-nums">
          <div className="bg-tm-bg border border-tm-border rounded-2xl p-4 space-y-1">
            <span className="text-[11px] font-semibold text-tm-text-muted inline-flex items-center gap-1.5">
              <Layers className="w-3.5 h-3.5 text-tm-accent" />
              <span>{language === 'hi' ? 'कुल प्रश्न व अंक' : 'Questions & Marks'}</span>
            </span>
            <p className="text-base font-extrabold text-tm-text">
              {activeTrack.totalQuestions} · {activeTrack.maxMarks}
            </p>
          </div>

          <div className="bg-tm-bg border border-tm-border rounded-2xl p-4 space-y-1">
            <span className="text-[11px] font-semibold text-tm-text-muted inline-flex items-center gap-1.5">
              <Clock className="w-3.5 h-3.5 text-tm-accent" />
              <span>{language === 'hi' ? 'परीक्षा अवधि' : 'Exam Duration'}</span>
            </span>
            <p className="text-base font-extrabold text-tm-text">{activeTrack.duration}</p>
          </div>

          <div className="bg-tm-bg border border-tm-border rounded-2xl p-4 space-y-1">
            <span className="text-[11px] font-semibold text-tm-text-muted inline-flex items-center gap-1.5">
              <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400" />
              <span>{language === 'hi' ? 'नकारात्मक अंकन' : 'Negative Marking'}</span>
            </span>
            <p className="text-sm font-extrabold text-emerald-700 dark:text-emerald-400">
              {language === 'hi' ? activeTrack.negativeMarkingHi : activeTrack.negativeMarkingEn}
            </p>
          </div>

          <div className="bg-tm-bg border border-tm-border rounded-2xl p-4 space-y-1">
            <span className="text-[11px] font-semibold text-tm-text-muted inline-flex items-center gap-1.5">
              <Award className="w-3.5 h-3.5 text-amber-500" />
              <span>{language === 'hi' ? 'उत्तीर्ण मानदंड' : 'Qualifying Marks'}</span>
            </span>
            <p className="text-xs sm:text-sm font-extrabold text-tm-accent">
              {language === 'hi' ? activeTrack.qualifyingHi : activeTrack.qualifyingEn}
            </p>
          </div>
        </div>

        {/* Subject Breakdown List */}
        <div className="space-y-3">
          <h3 className="text-base sm:text-lg font-extrabold text-tm-text flex items-center gap-2">
            <BookOpen className="w-4 h-4 text-tm-accent" />
            <span>
              {language === 'hi'
                ? 'विषयवार पाठ्यक्रम एवं महत्वपूर्ण टॉपिक्स'
                : 'Subject-wise Distribution & Core Syllabus Topics'}
            </span>
          </h3>

          {filteredSubjects.length === 0 ? (
            <div className="bg-tm-bg border border-tm-border rounded-2xl p-6 text-center space-y-2">
              <p className="text-xs sm:text-sm font-bold text-tm-text">
                {language === 'hi'
                  ? 'इस विषय या कीवर्ड के लिए कोई सिलेबस टॉपिक नहीं मिला।'
                  : 'No syllabus topics matched your query on this exam track.'}
              </p>
              <button
                type="button"
                onClick={() => setSearchQuery('')}
                className="px-4 py-2 rounded-xl bg-tm-accent text-tm-accent-fg text-xs font-bold"
              >
                {language === 'hi' ? 'सभी विषय दिखाएं' : 'Clear Search'}
              </button>
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {filteredSubjects.map((sub) => (
                <article
                  key={sub.subjectEn}
                  className="bg-tm-bg border border-tm-border rounded-2xl p-4 sm:p-5 space-y-2"
                >
                  <div className="flex items-start justify-between gap-3">
                    <h4 className="text-sm sm:text-base font-bold text-tm-text">
                      {language === 'hi' ? sub.subjectHi : sub.subjectEn}
                    </h4>
                    <span className="text-xs font-extrabold text-tm-accent tabular-nums whitespace-nowrap shrink-0">
                      {sub.questions} ({sub.marks})
                    </span>
                  </div>
                  <p className="text-xs text-tm-text-soft leading-relaxed">
                    {language === 'hi' ? sub.topicsHi : sub.topicsEn}
                  </p>
                </article>
              ))}
            </div>
          )}
        </div>
      </section>
    </div>
  );
};

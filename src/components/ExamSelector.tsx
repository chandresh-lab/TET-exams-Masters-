import React, { useState, useEffect, useMemo } from 'react';
import {
  Sparkles,
  Timer,
  Layers,
  Gauge,
  ArrowRight,
  HardDriveDownload,
  RefreshCw,
  BookOpen,
  Calendar,
  FileText,
  RotateCcw,
  PlayCircle,
  Trash2,
} from 'lucide-react';
import { DifficultyLevel, ExamType, PaperType, Question, SubjectCode, ExamFilter } from '../types';
import { useLanguage } from '../context/LanguageContext';
import { useAuth } from '../context/AuthContext';
import {
  AVAILABLE_EXAMS,
  EXAM_METADATA,
  EXAM_YEARS_BY_EXAM,
  SEED_QUESTIONS,
  getAllowedSubjectsForExamPaper,
  selectQuestionsForExam,
} from '../data/seedQuestions';
import { getQuestionBank } from '../firebase/db';
import {
  getOfflineQuestionCacheStatus,
  syncQuestionBankToSwCache,
} from '../utils/offlineQuestionCache';
import { DropdownOption, SelectDropdown } from './DropdownMenu';
import {
  SavedQuizProgress,
  QUIZ_PROGRESS_UPDATED_EVENT,
  deleteSavedQuizSession,
  getSavedQuizSessions,
} from '../hooks/useQuizProgress';
import { AaravBrandLogo } from './AaravBrandLogo';
import examArchiveImg from '../assets/images/exam_archive_desk_1795312690312.jpg';

interface ExamSelectorProps {
  onStartQuiz: (filter: ExamFilter, mode: 'practice' | 'mock') => void;
  onResumeQuiz?: (session: SavedQuizProgress) => void;
  availableQuestionsCount?: number;
  questions?: Question[];
}

export const ExamSelector: React.FC<ExamSelectorProps> = ({
  onStartQuiz,
  onResumeQuiz,
  questions
}) => {
  const { t, language } = useLanguage();
  const { currentUser, isAuthorizedForTests } = useAuth();

  const [selectedExam, setSelectedExam] = useState<ExamType>('UPTET');
  const [selectedYear, setSelectedYear] = useState<number>(2026);
  const [selectedPaper, setSelectedPaper] = useState<PaperType>('Paper 1');
  const [selectedSubject, setSelectedSubject] = useState<SubjectCode | 'all'>('all');
  const [selectedDifficulty, setSelectedDifficulty] = useState<DifficultyLevel | 'all'>('all');
  const [swCachedCount, setSwCachedCount] = useState<number>(0);
  const [isSyncingCache, setIsSyncingCache] = useState(false);
  const [savedSessions, setSavedSessions] = useState<SavedQuizProgress[]>(() =>
    getSavedQuizSessions(currentUser?.uid || 'guest-user')
  );

  const examYears = useMemo(
    () => (EXAM_YEARS_BY_EXAM[selectedExam] || EXAM_YEARS_BY_EXAM.UPTET).slice().reverse(),
    [selectedExam]
  );

  const activeMeta = EXAM_METADATA[selectedExam];

  const handleSelectExam = (exam: ExamType) => {
    setSelectedExam(exam);
    const validYears = EXAM_YEARS_BY_EXAM[exam];
    if (!validYears.includes(selectedYear)) {
      setSelectedYear(validYears[validYears.length - 1]);
    }
    const allowedSubs = new Set(getAllowedSubjectsForExamPaper(exam, selectedPaper));
    if (selectedSubject !== 'all' && !allowedSubs.has(selectedSubject)) {
      setSelectedSubject('all');
    }
  };

  const handleSelectPaper = (paper: PaperType) => {
    setSelectedPaper(paper);
    const allowedSubs = new Set(getAllowedSubjectsForExamPaper(selectedExam, paper));
    if (selectedSubject !== 'all' && !allowedSubs.has(selectedSubject)) {
      setSelectedSubject('all');
    }
  };

  const difficultyCounts = useMemo(() => {
    const pool = questions && questions.length > 0 ? questions : SEED_QUESTIONS;
    const baseFilter = {
      exam: selectedExam,
      year: selectedYear,
      paper: selectedPaper,
      subject: selectedSubject,
    };
    return {
      all: selectQuestionsForExam(pool, { ...baseFilter, difficulty: 'all' }, 'practice').length,
      easy: selectQuestionsForExam(pool, { ...baseFilter, difficulty: 'easy' }, 'practice').length,
      medium: selectQuestionsForExam(pool, { ...baseFilter, difficulty: 'medium' }, 'practice').length,
      hard: selectQuestionsForExam(pool, { ...baseFilter, difficulty: 'hard' }, 'practice').length,
    };
  }, [questions, selectedExam, selectedYear, selectedPaper, selectedSubject]);

  const previewQuestionCount = difficultyCounts[selectedDifficulty];

  useEffect(() => {
    const refreshCacheStatus = () => {
      getOfflineQuestionCacheStatus().then((status) => {
        setSwCachedCount(status.cachedCount);
      });
    };
    refreshCacheStatus();
    window.addEventListener('tet-sw-cache-updated', refreshCacheStatus);
    return () => window.removeEventListener('tet-sw-cache-updated', refreshCacheStatus);
  }, []);

  useEffect(() => {
    const activeUid = currentUser?.uid || 'guest-user';
    const refreshSessions = () => {
      setSavedSessions(getSavedQuizSessions(activeUid));
    };
    refreshSessions();
    window.addEventListener(QUIZ_PROGRESS_UPDATED_EVENT, refreshSessions);
    return () => window.removeEventListener(QUIZ_PROGRESS_UPDATED_EVENT, refreshSessions);
  }, [currentUser?.uid]);

  const handleSyncOfflineBank = async () => {
    setIsSyncingCache(true);
    try {
      const bank = await getQuestionBank();
      await syncQuestionBankToSwCache(bank);
      const status = await getOfflineQuestionCacheStatus();
      setSwCachedCount(status.cachedCount || bank.length);
    } finally {
      setIsSyncingCache(false);
    }
  };

  const allSubjectsList: { id: SubjectCode; hi: string; en: string }[] = [
    { id: 'cdp', hi: 'बाल विकास एवं शिक्षण शास्त्र (CDP)', en: 'Child Development & Pedagogy (CDP)' },
    { id: 'teaching_skills', hi: 'शिक्षण व जीवन कौशल', en: 'Teaching & Life Skills' },
    { id: 'gk_ca', hi: 'सामान्य ज्ञान व समसामयिकी', en: 'GK & Current Affairs' },
    { id: 'hindi', hi: 'हिंदी भाषा एवं साहित्य', en: 'Hindi Language & Lit.' },
    { id: 'english', hi: 'अंग्रेजी भाषा एवं साहित्य', en: 'English Language & Lit.' },
    { id: 'sanskrit', hi: 'संस्कृत भाषा एवं साहित्य', en: 'Sanskrit Language & Lit.' },
    { id: 'maths', hi: 'गणित (Mathematics)', en: 'Mathematics' },
    { id: 'reasoning', hi: 'तार्किक ज्ञान (Reasoning)', en: 'Logical Reasoning' },
    { id: 'computer_it', hi: 'सूचना तकनीकी / कंप्यूटर', en: 'Computer & ICT' },
    { id: 'evs', hi: 'पर्यावरण अध्ययन (EVS)', en: 'Environmental Studies (EVS)' },
    { id: 'science', hi: 'विज्ञान (Phy/Chem/Bio)', en: 'Science (Phy/Chem/Bio)' },
    { id: 'social_science', hi: 'सामाजिक अध्ययन (SST)', en: 'Social Science / Humanities' },
  ];

  const allowedSubjectsSet = useMemo(
    () => new Set(getAllowedSubjectsForExamPaper(selectedExam, selectedPaper)),
    [selectedExam, selectedPaper]
  );

  const visibleSubjects = useMemo(
    () => allSubjectsList.filter((s) => allowedSubjectsSet.has(s.id)),
    [allowedSubjectsSet]
  );

  const examOptions: DropdownOption<ExamType>[] = useMemo(
    () =>
      AVAILABLE_EXAMS.map((examKey) => {
        const meta = EXAM_METADATA[examKey];
        return {
          value: examKey,
          label: language === 'hi' ? meta.titleHi : meta.titleEn,
          sublabel: language === 'hi' ? meta.subtitleHi : meta.subtitleEn,
          badge: `${meta.yearsLabel} · ${meta.paperQuestionCount} Qs`,
        };
      }),
    [language]
  );

  const yearOptions: DropdownOption<string>[] = useMemo(
    () =>
      examYears.map((yr) => ({
        value: String(yr),
        label: `${yr} ${language === 'hi' ? 'प्रश्न पत्र' : 'Official Paper'}`,
        sublabel: `${activeMeta.shortName} · ${activeMeta.paperQuestionCount} MCQs`,
        badge: yr === 2026 ? (language === 'hi' ? 'नवीनतम' : 'Latest') : undefined,
      })),
    [examYears, activeMeta, language]
  );

  const paperOptions: DropdownOption<PaperType>[] = useMemo(
    () => [
      {
        value: 'Paper 1',
        label: language === 'hi' ? activeMeta.paper1TitleHi : activeMeta.paper1TitleEn,
        sublabel: language === 'hi' ? activeMeta.paper1DescHi : activeMeta.paper1DescEn,
        badge: language === 'hi' ? activeMeta.paper1TagHi : activeMeta.paper1TagEn,
      },
      {
        value: 'Paper 2',
        label: language === 'hi' ? activeMeta.paper2TitleHi : activeMeta.paper2TitleEn,
        sublabel: language === 'hi' ? activeMeta.paper2DescHi : activeMeta.paper2DescEn,
        badge: language === 'hi' ? activeMeta.paper2TagHi : activeMeta.paper2TagEn,
      },
    ],
    [activeMeta, language]
  );

  const difficultyOptions: Array<{
    value: DifficultyLevel | 'all';
    label: string;
    shortLabel: string;
    sublabel: string;
    dotClass: string;
    activeClass: string;
    count: number;
  }> = useMemo(
    () => [
      {
        value: 'all',
        label: t('difficultyAll'),
        shortLabel: language === 'hi' ? 'सभी (मिश्रित)' : 'All Levels',
        sublabel: language === 'hi' ? 'संतुलित पूर्ण परीक्षा अभ्यास' : 'Balanced Exam Mix',
        dotClass: 'bg-tm-accent',
        activeClass: 'border-tm-accent bg-tm-accent/15 text-tm-text ring-1 ring-tm-accent/50',
        count: difficultyCounts.all,
      },
      {
        value: 'easy',
        label: t('difficultyEasy'),
        shortLabel: language === 'hi' ? 'आसान' : 'Easy',
        sublabel: language === 'hi' ? 'मूल अवधारणा व आधार' : 'Foundation & Basics',
        dotClass: 'bg-emerald-500',
        activeClass: 'border-emerald-500 bg-emerald-500/15 text-tm-text ring-1 ring-emerald-500/40',
        count: difficultyCounts.easy,
      },
      {
        value: 'medium',
        label: t('difficultyMedium'),
        shortLabel: language === 'hi' ? 'मध्यम' : 'Medium',
        sublabel: language === 'hi' ? 'मानक परीक्षा स्तर' : 'Standard Exam Level',
        dotClass: 'bg-amber-500',
        activeClass: 'border-amber-500 bg-amber-500/15 text-tm-text ring-1 ring-amber-500/40',
        count: difficultyCounts.medium,
      },
      {
        value: 'hard',
        label: t('difficultyHard'),
        shortLabel: language === 'hi' ? 'कठिन' : 'Hard',
        sublabel: language === 'hi' ? 'उच्च विश्लेषण व सिद्धांत' : 'Analytical & Advanced',
        dotClass: 'bg-rose-500',
        activeClass: 'border-rose-500 bg-rose-500/15 text-tm-text ring-1 ring-rose-500/40',
        count: difficultyCounts.hard,
      },
    ],
    [language, t, difficultyCounts]
  );

  const subjectOptions: DropdownOption<SubjectCode | 'all'>[] = useMemo(
    () => [
      {
        value: 'all',
        label: `${t('allSubjects')} (${
          selectedDifficulty === 'all' ? activeMeta.paperQuestionCount : difficultyCounts[selectedDifficulty]
        } ${language === 'hi' ? 'प्रश्न' : 'Qs'})`,
        sublabel: language === 'hi' ? 'पूर्ण प्रश्न पत्र सभी खंडों सहित' : 'Complete paper across all sections',
        badge: language === 'hi' ? 'पूर्ण सेट' : 'Full Paper',
      },
      ...visibleSubjects.map((subj) => ({
        value: subj.id as SubjectCode | 'all',
        label: language === 'hi' ? subj.hi : subj.en,
        sublabel: language === 'hi' ? 'विषय-वार अभ्यास सेट' : 'Focused subject practice drill',
        badge: selectedDifficulty === 'all' ? '30 Qs' : language === 'hi' ? 'फ़िल्टर' : 'Filtered',
      })),
    ],
    [visibleSubjects, activeMeta.paperQuestionCount, selectedDifficulty, difficultyCounts, language, t]
  );

  const handleResetSelection = () => {
    setSelectedExam('UPTET');
    setSelectedYear(2026);
    setSelectedPaper('Paper 1');
    setSelectedDifficulty('all');
    setSelectedSubject('all');
  };

  const handleStartPractice = () => {
    onStartQuiz(
      {
        exam: selectedExam,
        year: selectedYear,
        paper: selectedPaper,
        subject: selectedSubject,
        difficulty: selectedDifficulty
      },
      'practice'
    );
  };

  const handleStartMock = () => {
    onStartQuiz(
      {
        exam: selectedExam,
        year: selectedYear,
        paper: selectedPaper,
        subject: selectedSubject,
        difficulty: selectedDifficulty
      },
      'mock'
    );
  };

  const selectedDifficultyLabel =
    difficultyOptions.find((d) => d.value === selectedDifficulty)?.label || '';
  const selectedSubjectLabel =
    subjectOptions.find((s) => s.value === selectedSubject)?.label || t('allSubjects');

  return (
    <div className="max-w-5xl mx-auto space-y-6 pb-12">

      {/* Title Banner with Authentic Exam Desk Visual */}
      <div className="bg-tm-surface p-5 sm:p-7 rounded-2xl border border-tm-border shadow-xl">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-center">
          <div className="lg:col-span-7 space-y-2.5">
            <span className="text-tm-accent text-xs font-extrabold tracking-widest uppercase">
              {language === 'hi' ? 'त्वरित परीक्षा चयन कंसोल' : 'EXAM & PAPER SELECTOR'}
            </span>
            <h1 className="text-2xl sm:text-3xl font-black text-tm-text text-balance">
              {language === 'hi' ? 'परीक्षा, वर्ष, पेपर और विषय चुनें' : 'Configure Your Practice or Mock Test'}
            </h1>
            <p className="text-tm-text-soft text-xs sm:text-sm">
              {language === 'hi'
                ? 'UPTET, CTET, दोनों Super TET (2,400+ प्रश्न) एवं TGT/PGT वर्षवार पेपर (2,000+ प्रश्न)'
                : 'UPTET, CTET, Both Super TET Exams (2,400+ MCQs) & Year-wise TGT/PGT Papers (2,000+ MCQs)'}
            </p>
            <div className="pt-1 flex flex-wrap items-center gap-3 text-xs font-bold text-tm-text-muted tabular-nums">
              <span className="text-tm-accent font-extrabold">6,650+ MCQs</span>
              <span aria-hidden="true">·</span>
              <span>{activeMeta.shortName} {selectedYear}</span>
              <span aria-hidden="true">·</span>
              <span>{activeMeta.paperQuestionCount} {language === 'hi' ? 'प्रश्न / सेट' : 'Qs / Paper'}</span>
            </div>
          </div>

          <div className="lg:col-span-5">
            <div className="relative aspect-[16/9] rounded-xl overflow-hidden border border-tm-border bg-slate-900 group">
              <img
                src={examArchiveImg}
                alt={language === 'hi' ? 'द्विभाषी परीक्षा प्रश्न पत्र संग्रह' : 'Bilingual teaching exam papers desk'}
                referrerPolicy="no-referrer"
                className="w-full h-full object-cover object-center group-hover:scale-[1.03] transition-transform duration-500"
              />
              <div className="absolute inset-0 bg-gradient-to-t from-slate-950/90 via-slate-950/35 to-transparent" />
              <div className="absolute inset-x-0 bottom-0 p-3 flex items-center justify-between gap-2">
                <div className="flex items-center gap-2 min-w-0">
                  <span className="p-0.5 shrink-0">
                    <AaravBrandLogo variant="icon" className="w-7 h-7" />
                  </span>
                  <div className="min-w-0 leading-tight text-white">
                    <p className="text-xs font-extrabold truncate">
                      {language === 'hi' ? activeMeta.titleHi : activeMeta.titleEn}
                    </p>
                    <p className="text-[10px] text-amber-300 font-semibold truncate">
                      {activeMeta.yearsLabel} · {language === 'hi' ? 'द्विभाषी अभ्यास' : 'Bilingual Practice'}
                    </p>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>

        {/* Service Worker Offline Question Bank Status Bar */}
        <div className="mt-4 pt-4 border-t border-tm-border flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex items-center gap-2 text-xs text-emerald-700 dark:text-emerald-300 font-bold">
            <HardDriveDownload className="w-4 h-4 text-emerald-700 dark:text-emerald-400 shrink-0" />
            <span>
              {swCachedCount > 0
                ? language === 'hi'
                  ? `ऑफ़लाइन अभ्यास तैयार: ${swCachedCount.toLocaleString()} प्रश्न सर्विस वर्कर में कैश किए गए हैं`
                  : `Offline Ready: ${swCachedCount.toLocaleString()} questions cached in Service Worker`
                : language === 'hi'
                ? 'बिना इंटरनेट अभ्यास के लिए 6,650+ प्रश्नों का ऑफ़लाइन कैश सिंक करें'
                : 'Sync all 6,650+ questions in Service Worker for offline mock tests'}
            </span>
          </div>
          <button
            type="button"
            disabled={isSyncingCache}
            onClick={handleSyncOfflineBank}
            className="inline-flex items-center justify-center gap-1.5 px-3.5 py-2 rounded-xl bg-tm-bg hover:bg-tm-surface-alt border border-emerald-500/40 text-emerald-700 dark:text-emerald-300 text-xs font-black transition-all disabled:opacity-60 shrink-0 whitespace-nowrap"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${isSyncingCache ? 'animate-spin' : ''}`} />
            <span>
              {isSyncingCache
                ? language === 'hi'
                  ? 'सिंक हो रहा है...'
                  : 'Syncing...'
                : language === 'hi'
                ? 'ऑफ़लाइन कैश सिंक करें'
                : 'Sync Offline Cache'}
            </span>
          </button>
        </div>
      </div>

      {/* MANDATORY REGISTRATION & 2FA GATE NOTICE */}
      {!isAuthorizedForTests && (
        <div className="bg-tm-surface-alt border border-amber-400 p-4 sm:p-5 rounded-2xl flex flex-col sm:flex-row items-center justify-between gap-3 shadow-lg">
          <div className="flex items-center gap-3">
            <span className="text-2xl">🔒</span>
            <div>
              <h4 className="text-sm font-black text-tm-text">
                {language === 'hi' ? 'अभ्यर्थी पंजीकरण एवं 2FA सत्यापन आवश्यक' : 'Candidate Registration & 2FA Required'}
              </h4>
              <p className="text-xs text-amber-700 dark:text-amber-300">
                {language === 'hi'
                  ? 'बिना पंजीकरण और 2FA के टेस्ट देना वर्जित है। पहले पंजीकरण, फिर लॉगिन करें।'
                  : 'Without registration and 2FA verification, taking tests is strictly restricted. First register then login.'}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={handleStartPractice}
            className="w-full sm:w-auto px-5 py-2.5 bg-tm-accent text-tm-accent-fg font-black text-xs rounded-xl shrink-0 shadow-md"
          >
            {!currentUser
              ? (language === 'hi' ? '👉 पहले पंजीकरण करें' : '👉 Register First')
              : (language === 'hi' ? '👉 2FA सत्यापित करें' : '👉 Verify 2FA')}
          </button>
        </div>
      )}

      {/* RESUME UNFINISHED SESSIONS (LOCALSTORAGE AUTO-SAVED) */}
      {isAuthorizedForTests && savedSessions.length > 0 && (
        <section className="bg-tm-surface border-2 border-tm-accent/60 rounded-2xl p-4 sm:p-5 space-y-3 shadow-lg">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <PlayCircle className="w-5 h-5 text-tm-accent shrink-0" />
              <div>
                <h2 className="text-sm sm:text-base font-black text-tm-text">
                  {language === 'hi'
                    ? 'अधूरे क्विज़ सत्र — वहीं से जारी रखें'
                    : 'Unfinished Quiz Sessions — Resume Progress'}
                </h2>
                <p className="text-xs text-tm-text-muted">
                  {language === 'hi'
                    ? 'आपकी पिछली परीक्षा की प्रगति ब्राउज़र में सुरक्षित है।'
                    : 'Your in-progress answers were auto-saved locally.'}
                </p>
              </div>
            </div>
          </div>

          <div className="space-y-2">
            {savedSessions.slice(0, 3).map((session) => (
              <div
                key={session.sessionKey}
                className="bg-tm-bg border border-tm-border rounded-xl p-3 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
              >
                <div className="min-w-0 space-y-0.5">
                  <p className="text-xs sm:text-sm font-black text-tm-text truncate">
                    {session.filter.exam} {session.filter.year} · {session.filter.paper} ·{' '}
                    {session.mode === 'mock'
                      ? language === 'hi'
                        ? 'मॉक टेस्ट'
                        : 'Mock Test'
                      : language === 'hi'
                      ? 'अभ्यास मोड'
                      : 'Practice'}
                  </p>
                  <p className="text-[11px] text-tm-text-soft">
                    {session.answeredCount}/{session.totalQuestions}{' '}
                    {language === 'hi' ? 'उत्तरित' : 'answered'} ·{' '}
                    {session.filter.subject && session.filter.subject !== 'all'
                      ? session.filter.subject.toUpperCase()
                      : language === 'hi'
                      ? 'सभी विषय'
                      : 'All Subjects'}{' '}
                    · {new Date(session.savedAt).toLocaleString()}
                  </p>
                </div>

                <div className="flex items-center gap-2 shrink-0 self-end sm:self-center">
                  <button
                    type="button"
                    onClick={() => deleteSavedQuizSession(session.sessionKey)}
                    className="min-h-[36px] px-3 py-1.5 rounded-xl text-xs font-bold bg-tm-surface hover:bg-tm-surface-alt text-tm-text-muted hover:text-rose-500 border border-tm-border flex items-center gap-1"
                    title={language === 'hi' ? 'सत्र हटाएं' : 'Discard session'}
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                    <span>{language === 'hi' ? 'हटाएं' : 'Discard'}</span>
                  </button>
                  <button
                    type="button"
                    onClick={() =>
                      onResumeQuiz
                        ? onResumeQuiz(session)
                        : onStartQuiz(session.filter, session.mode)
                    }
                    className="min-h-[36px] px-4 py-1.5 rounded-xl text-xs font-black bg-tm-accent hover:bg-tm-accent-hover text-tm-accent-fg shadow-sm flex items-center gap-1.5 active:scale-95 transition-all"
                  >
                    <PlayCircle className="w-3.5 h-3.5" />
                    <span>{language === 'hi' ? 'जारी रखें' : 'Resume'}</span>
                  </button>
                </div>
              </div>
            ))}
          </div>
        </section>
      )}

      {/* UNIFIED DROP-DOWN CONFIGURATION WORKSPACE */}
      <section className="bg-tm-surface border border-tm-border rounded-2xl p-5 sm:p-7 space-y-6 shadow-xl">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-tm-border pb-4">
          <div>
            <h2 className="text-lg font-extrabold text-tm-text">
              {language === 'hi' ? 'परीक्षा पैरामीटर ड्रॉप-डाउन मेनू' : 'Exam Configuration Menus'}
            </h2>
            <p className="text-xs text-tm-text-muted">
              {language === 'hi'
                ? 'प्रत्येक ड्रॉप-डाउन से अपनी परीक्षा, वर्ष, पेपर स्तर, कठिनाई और विषय चुनें।'
                : 'Use the dropdown selectors below to tailor your question paper.'}
            </p>
          </div>
          <button
            type="button"
            onClick={handleResetSelection}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-tm-bg hover:bg-tm-surface-alt border border-tm-border text-xs font-bold text-tm-text-soft hover:text-tm-text transition-colors"
          >
            <RotateCcw className="w-3.5 h-3.5 text-tm-accent" />
            <span>{language === 'hi' ? 'रीसेट करें' : 'Reset'}</span>
          </button>
        </div>

        {/* Row 1: Step 1 (Exam), Step 2 (Year), Step 3 (Paper) */}
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          <SelectDropdown<ExamType>
            label={`1. ${t('step1Exam')}`}
            labelIcon={<BookOpen className="w-3.5 h-3.5 text-tm-accent" />}
            value={selectedExam}
            options={examOptions}
            onChange={handleSelectExam}
          />

          <SelectDropdown<string>
            label={`2. ${t('step2Year')}`}
            labelIcon={<Calendar className="w-3.5 h-3.5 text-tm-accent" />}
            value={String(selectedYear)}
            options={yearOptions}
            searchable
            searchPlaceholder={language === 'hi' ? 'वर्ष खोजें (जैसे 2024)...' : 'Search year (e.g. 2024)...'}
            onChange={(val) => setSelectedYear(parseInt(val, 10))}
          />

          <SelectDropdown<PaperType>
            label={`3. ${t('step3Paper')}`}
            labelIcon={<FileText className="w-3.5 h-3.5 text-tm-accent" />}
            value={selectedPaper}
            options={paperOptions}
            onChange={handleSelectPaper}
          />
        </div>

        {/* Row 2: Step 4 (Difficulty Level Filter) & Step 5 (Subject Filter) */}
        <div className="space-y-4">
          <div className="space-y-2">
            <label className="text-xs font-extrabold text-tm-text-soft uppercase tracking-wider flex items-center gap-1.5">
              <Gauge className="w-3.5 h-3.5 text-tm-accent" />
              <span>4. {t('step4Difficulty')}</span>
            </label>
            <div
              role="radiogroup"
              aria-label={t('step4Difficulty')}
              className="grid grid-cols-2 lg:grid-cols-4 gap-2.5"
            >
              {difficultyOptions.map((opt) => {
                const isSelected = selectedDifficulty === opt.value;
                return (
                  <button
                    key={opt.value}
                    type="button"
                    role="radio"
                    aria-checked={isSelected}
                    onClick={() => setSelectedDifficulty(opt.value)}
                    className={`p-3 rounded-xl border text-left transition-all flex flex-col justify-between gap-1.5 ${
                      isSelected
                        ? opt.activeClass
                        : 'bg-tm-bg border-tm-border hover:border-tm-accent/60 text-tm-text-soft hover:text-tm-text'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2 w-full">
                      <span className="inline-flex items-center gap-2 font-black text-xs sm:text-sm text-tm-text">
                        <span className={`w-2.5 h-2.5 rounded-full shrink-0 ${opt.dotClass}`} />
                        <span>{opt.shortLabel}</span>
                      </span>
                      <span className="text-[11px] font-bold text-tm-accent tabular-nums shrink-0">
                        {opt.count} {language === 'hi' ? 'प्र.' : 'Qs'}
                      </span>
                    </div>
                    <span className="text-[11px] text-tm-text-muted leading-snug">
                      {opt.sublabel}
                    </span>
                  </button>
                );
              })}
            </div>
          </div>

          <SelectDropdown<SubjectCode | 'all'>
            label={`5. ${t('selectSubject')}`}
            labelIcon={<Layers className="w-3.5 h-3.5 text-tm-accent" />}
            value={selectedSubject}
            options={subjectOptions}
            searchable={subjectOptions.length > 6}
            searchPlaceholder={language === 'hi' ? 'विषय खोजें...' : 'Search subject...'}
            onChange={setSelectedSubject}
          />
        </div>

        {/* Selected Exam Snapshot */}
        <div className="bg-tm-bg border border-tm-border rounded-xl p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="space-y-0.5 min-w-0">
            <span className="text-[11px] font-bold text-tm-text-muted block uppercase tracking-wide">
              {language === 'hi' ? 'चयनित पेपर सारांश' : 'Selected Paper Summary'}
            </span>
            <p className="text-sm sm:text-base font-black text-tm-accent truncate">
              {activeMeta.shortName} · {selectedYear} · {selectedPaper} · {selectedDifficultyLabel}
            </p>
            <p className="text-xs text-tm-text-soft truncate">
              {selectedSubjectLabel} · {language === 'hi' ? activeMeta.subtitleHi : activeMeta.subtitleEn}
            </p>
          </div>
          <div className="text-xs text-tm-text font-extrabold bg-tm-surface px-4 py-2.5 rounded-xl border border-tm-border tabular-nums shrink-0 text-center">
            {language === 'hi'
              ? `${previewQuestionCount} प्रश्न तैयार`
              : `${previewQuestionCount} Questions Ready`}
          </div>
        </div>

        {/* ACTION CTAS */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-1">
          <button
            type="button"
            onClick={handleStartPractice}
            className="w-full min-h-[54px] py-4 px-6 bg-tm-accent hover:bg-tm-accent-hover text-tm-accent-fg font-black text-base rounded-2xl flex items-center justify-center gap-3 shadow-xl shadow-tm-accent/25 active:scale-[0.98] transition-all"
          >
            <Sparkles className="w-5 h-5 text-tm-accent-fg" />
            <span>{t('startPractice')}</span>
            <ArrowRight className="w-5 h-5 text-tm-accent-fg" />
          </button>

          <button
            type="button"
            onClick={handleStartMock}
            className="w-full min-h-[54px] py-4 px-6 bg-tm-bg hover:bg-tm-surface-alt text-tm-text border-2 border-tm-accent font-black text-base rounded-2xl flex items-center justify-center gap-3 shadow-lg active:scale-[0.98] transition-all"
          >
            <Timer className="w-5 h-5 text-tm-accent" />
            <span>
              {t('startMockTest')} (
              {previewQuestionCount >= 140
                ? '2.5h'
                : previewQuestionCount >= 120
                ? '2h'
                : `${Math.max(20, previewQuestionCount)}m`}
              )
            </span>
          </button>
        </div>
      </section>

    </div>
  );
};

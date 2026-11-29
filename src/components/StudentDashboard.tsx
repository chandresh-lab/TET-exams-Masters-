import React, { useEffect, useMemo, useState } from 'react';
import {
  Activity,
  ArrowRight,
  Award,
  BookOpen,
  CheckCircle2,
  Clock,
  FileCheck2,
  Flame,
  RefreshCw,
  Search,
  Target,
  TrendingUp,
  XCircle,
  Bookmark,
  FileText,
  MoreHorizontal,
  Filter,
  Trophy,
  BarChart3,
  AlertTriangle,
  ShieldCheck,
  Gauge,
} from 'lucide-react';
import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  ReferenceLine,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { useAuth } from '../context/AuthContext';
import { useLanguage } from '../context/LanguageContext';
import { getQuestionBank, getTelemetryLogs, getUserScoreCards, TelemetryLog } from '../firebase/db';
import {
  EXAM_YEARS_BY_EXAM,
  SEED_QUESTIONS,
  getAllowedSubjectsForExamPaper,
} from '../data/seedQuestions';
import { ExamFilter, ExamType, PaperType, Question, ScoreCard, SubjectCode } from '../types';
import { calculateDailyStreak } from '../utils/streak';
import { CLOUD_UPDATED_EVENT } from '../utils/cloudSync';
import { ActionDropdown, ActionDropdownItem, DropdownOption, SelectDropdown } from './DropdownMenu';
import { CircularAvatar } from './CircularAvatar';
import { AaravBrandLogo } from './AaravBrandLogo';
import studentStudyDeskImg from '../assets/images/student_study_desk_1795312691683.jpg';

interface StudentDashboardProps {
  onNavigate: (view: string) => void;
  onStartQuiz: (filter: ExamFilter, mode: 'practice' | 'mock') => void;
  onOpenScoreCard: (card: ScoreCard) => void;
}

type ExamFilterOption = 'ALL' | 'UPTET' | 'CTET' | 'SUPER_TET_PRT' | 'SUPER_TET_JUNIOR' | 'TGT' | 'PGT';

interface SubjectSummary {
  key: string;
  title: string;
  attempts: number;
  avgPercentage: number;
  totalAttempted: number;
  totalCorrect: number;
  accuracy: number;
  latestCard: ScoreCard;
}

interface ActivityEntry {
  id: string;
  kind: 'score' | 'telemetry';
  title: string;
  subtitle: string;
  timestamp: string;
  badgeText: string;
  statusTone: 'success' | 'warning' | 'neutral';
  scoreCard?: ScoreCard;
}

type StrengthTier = 'strong' | 'moderate' | 'weak';

interface SubjectStrengthMetric {
  subject: SubjectCode;
  shortLabel: string;
  fullLabel: string;
  seen: number;
  attempted: number;
  correct: number;
  wrong: number;
  skipped: number;
  accuracyPct: number;
  tier: StrengthTier;
  latestExam: ExamType;
}

const SUBJECT_DISPLAY_META: Record<
  SubjectCode,
  { shortEn: string; shortHi: string; fullEn: string; fullHi: string }
> = {
  cdp: {
    shortEn: 'Pedagogy',
    shortHi: 'शिक्षण शास्त्र',
    fullEn: 'Child Development & Pedagogy',
    fullHi: 'बाल विकास एवं शिक्षण शास्त्र',
  },
  maths: {
    shortEn: 'Math',
    shortHi: 'गणित',
    fullEn: 'Mathematics',
    fullHi: 'गणित (Mathematics)',
  },
  evs: {
    shortEn: 'EVS',
    shortHi: 'पर्यावरण',
    fullEn: 'Environmental Studies (EVS)',
    fullHi: 'पर्यावरण अध्ययन (EVS)',
  },
  hindi: {
    shortEn: 'Hindi',
    shortHi: 'हिंदी',
    fullEn: 'Hindi Language & Lit.',
    fullHi: 'हिंदी भाषा एवं साहित्य',
  },
  english: {
    shortEn: 'English',
    shortHi: 'अंग्रेजी',
    fullEn: 'English Language & Lit.',
    fullHi: 'अंग्रेजी भाषा एवं साहित्य',
  },
  sanskrit: {
    shortEn: 'Sanskrit',
    shortHi: 'संस्कृत',
    fullEn: 'Sanskrit Language & Lit.',
    fullHi: 'संस्कृत भाषा एवं साहित्य',
  },
  science: {
    shortEn: 'Science',
    shortHi: 'विज्ञान',
    fullEn: 'Science (Phy/Chem/Bio)',
    fullHi: 'विज्ञान (Science)',
  },
  social_science: {
    shortEn: 'SST',
    shortHi: 'सामाजिक',
    fullEn: 'Social Science / Humanities',
    fullHi: 'सामाजिक अध्ययन (SST)',
  },
  gk_ca: {
    shortEn: 'GK & CA',
    shortHi: 'सामान्य ज्ञान',
    fullEn: 'GK & Current Affairs',
    fullHi: 'सामान्य ज्ञान व समसामयिकी',
  },
  reasoning: {
    shortEn: 'Reasoning',
    shortHi: 'रीजनिंग',
    fullEn: 'Logical Reasoning',
    fullHi: 'तार्किक ज्ञान (Reasoning)',
  },
  computer_it: {
    shortEn: 'ICT',
    shortHi: 'कंप्यूटर',
    fullEn: 'Computer & ICT',
    fullHi: 'सूचना तकनीकी / कंप्यूटर',
  },
  teaching_skills: {
    shortEn: 'Teaching',
    shortHi: 'शिक्षण कौशल',
    fullEn: 'Teaching & Life Skills',
    fullHi: 'शिक्षण व जीवन कौशल',
  },
};

function inferSubjectFromQuestionIdOrTitle(qid?: string, subjectTitle?: string): SubjectCode | null {
  const raw = `${qid || ''} ${subjectTitle || ''}`.toLowerCase();
  if (raw.includes('teaching_skills') || raw.includes('शिक्षण कौशल') || raw.includes('teaching & life')) {
    return 'teaching_skills';
  }
  if (raw.includes('computer_it') || raw.includes('कंप्यूटर') || raw.includes('ict')) {
    return 'computer_it';
  }
  if (raw.includes('social_science') || raw.includes('सामाजिक') || raw.includes('sst')) {
    return 'social_science';
  }
  if (raw.includes('cdp') || raw.includes('pedagogy') || raw.includes('बाल विकास')) return 'cdp';
  if (raw.includes('evs') || raw.includes('पर्यावरण')) return 'evs';
  if (raw.includes('math') || raw.includes('गणित') || raw.startsWith('tpgmath-')) return 'maths';
  if (raw.includes('hindi') || raw.includes('हिंदी')) return 'hindi';
  if (raw.includes('english') || raw.includes('अंग्रेजी')) return 'english';
  if (raw.includes('sanskrit') || raw.includes('संस्कृत')) return 'sanskrit';
  if (raw.includes('science') || raw.includes('विज्ञान')) return 'science';
  if (raw.includes('gk_ca') || raw.includes('सामान्य ज्ञान') || raw.includes('current affairs')) return 'gk_ca';
  if (raw.includes('reasoning') || raw.includes('तार्किक') || raw.startsWith('rsn-')) return 'reasoning';
  return null;
}

function buildValidPracticeFilterForSubject(subject: SubjectCode, preferredExam: ExamType): ExamFilter {
  const candidateExams: ExamType[] = [
    preferredExam,
    'UPTET',
    'CTET',
    'SUPER_TET_PRT',
    'SUPER_TET_JUNIOR',
    'TGT',
    'PGT',
  ];
  for (const exam of candidateExams) {
    for (const paper of ['Paper 1', 'Paper 2'] as PaperType[]) {
      if (getAllowedSubjectsForExamPaper(exam, paper).includes(subject)) {
        const years = EXAM_YEARS_BY_EXAM[exam] || [2026];
        return {
          exam,
          year: years[years.length - 1],
          paper,
          subject,
        };
      }
    }
  }
  return { exam: 'SUPER_TET_PRT', year: 2026, paper: 'Paper 1', subject };
}

export const StudentDashboard: React.FC<StudentDashboardProps> = ({
  onNavigate,
  onStartQuiz,
  onOpenScoreCard,
}) => {
  const { currentUser } = useAuth();
  const { language, activeTheme } = useLanguage();

  const [scoreCards, setScoreCards] = useState<ScoreCard[]>([]);
  const [telemetryLogs, setTelemetryLogs] = useState<TelemetryLog[]>([]);
  const [questionBank, setQuestionBank] = useState<Question[]>(SEED_QUESTIONS);
  const [strengthSort, setStrengthSort] = useState<'weakest' | 'strongest'>('weakest');
  const [examFilter, setExamFilter] = useState<ExamFilterOption>('ALL');
  const [searchQuery, setSearchQuery] = useState('');
  const [isLoading, setIsLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);

  const loadDashboardData = async () => {
    if (!currentUser?.uid) {
      setScoreCards([]);
      setTelemetryLogs([]);
      setIsLoading(false);
      return;
    }

    setIsLoading(true);
    setLoadError(null);
    try {
      const [cards, logs, bank] = await Promise.all([
        getUserScoreCards(currentUser.uid),
        getTelemetryLogs(currentUser.uid),
        getQuestionBank().catch(() => SEED_QUESTIONS),
      ]);
      setScoreCards(cards);
      setTelemetryLogs(logs.filter((log) => log.userId === currentUser.uid));
      if (bank && bank.length > 0) {
        setQuestionBank(bank);
      }
    } catch (err) {
      console.error('Student dashboard load error:', err);
      setLoadError(
        language === 'hi'
          ? 'प्रगति डेटा लोड करने में समस्या आई। कृपया पुनः प्रयास करें।'
          : 'Unable to load progress data. Please retry.'
      );
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    loadDashboardData();
    const onCloudUpdated = () => {
      void loadDashboardData();
    };
    window.addEventListener(CLOUD_UPDATED_EVENT, onCloudUpdated);
    return () => window.removeEventListener(CLOUD_UPDATED_EVENT, onCloudUpdated);
  }, [currentUser?.uid]);

  const filteredCards = useMemo(() => {
    const query = searchQuery.trim().toLowerCase();
    return scoreCards.filter((card) => {
      const matchesExam = examFilter === 'ALL' || card.exam === examFilter;
      if (!matchesExam) return false;
      if (!query) return true;
      return (
        card.exam.toLowerCase().includes(query) ||
        card.paper.toLowerCase().includes(query) ||
        card.subjectTitle.toLowerCase().includes(query) ||
        card.certificateId.toLowerCase().includes(query) ||
        String(card.year).includes(query)
      );
    });
  }, [scoreCards, examFilter, searchQuery]);

  const summary = useMemo(() => {
    const totalTests = filteredCards.length;
    const totalAttempted = filteredCards.reduce((sum, c) => sum + (c.attempted || 0), 0);
    const totalQuestionsSeen = filteredCards.reduce((sum, c) => sum + (c.totalQuestions || 0), 0);
    const totalCorrect = filteredCards.reduce((sum, c) => sum + (c.correct || 0), 0);
    const totalWrong = filteredCards.reduce((sum, c) => sum + (c.wrong || 0), 0);
    const avgScore =
      totalTests > 0
        ? Math.round(filteredCards.reduce((sum, c) => sum + (c.percentage || 0), 0) / totalTests)
        : 0;
    const bestScore =
      totalTests > 0 ? Math.max(...filteredCards.map((c) => c.percentage || 0)) : 0;
    const qualifiedCount = filteredCards.filter((c) => c.result === 'QUALIFIED').length;
    const accuracy =
      totalAttempted > 0 ? Math.round((totalCorrect / totalAttempted) * 100) : 0;

    return {
      totalTests,
      totalAttempted,
      totalQuestionsSeen,
      totalCorrect,
      totalWrong,
      avgScore,
      bestScore,
      qualifiedCount,
      accuracy,
    };
  }, [filteredCards]);

  const streakInfo = useMemo(() => calculateDailyStreak(scoreCards), [scoreCards]);

  const chartData = useMemo(() => {
    return [...filteredCards]
      .slice(0, 12)
      .reverse()
      .map((card, idx) => {
        const dt = new Date(card.completedAt);
        const dateLabel = isNaN(dt.getTime())
          ? `#${idx + 1}`
          : dt.toLocaleDateString(language === 'hi' ? 'hi-IN' : 'en-IN', {
              day: '2-digit',
              month: 'short',
            });
        return {
          label: `${card.exam} ${dateLabel}`,
          score: card.percentage,
          marks: card.marks,
          total: card.totalQuestions,
          paper: card.paper,
          subject: card.subjectTitle,
        };
      });
  }, [filteredCards, language]);

  const subjectSummaries = useMemo<SubjectSummary[]>(() => {
    const grouped = new Map<
      string,
      {
        title: string;
        attempts: number;
        percentSum: number;
        totalAttempted: number;
        totalCorrect: number;
        latestCard: ScoreCard;
      }
    >();

    filteredCards.forEach((card) => {
      const title = card.subjectTitle || 'Full Paper';
      const key = `${card.exam}::${title}`.toLowerCase();
      const current = grouped.get(key);
      if (!current) {
        grouped.set(key, {
          title: `${card.exam} · ${title}`,
          attempts: 1,
          percentSum: card.percentage || 0,
          totalAttempted: card.attempted || 0,
          totalCorrect: card.correct || 0,
          latestCard: card,
        });
      } else {
        current.attempts += 1;
        current.percentSum += card.percentage || 0;
        current.totalAttempted += card.attempted || 0;
        current.totalCorrect += card.correct || 0;
      }
    });

    return Array.from(grouped.entries())
      .map(([key, item]) => ({
        key,
        title: item.title,
        attempts: item.attempts,
        avgPercentage: Math.round(item.percentSum / item.attempts),
        totalAttempted: item.totalAttempted,
        totalCorrect: item.totalCorrect,
        accuracy:
          item.totalAttempted > 0
            ? Math.round((item.totalCorrect / item.totalAttempted) * 100)
            : 0,
        latestCard: item.latestCard,
      }))
      .sort((a, b) => b.attempts - a.attempts)
      .slice(0, 6);
  }, [filteredCards]);

  const questionByIdMap = useMemo(() => {
    const map = new Map<string, Question>();
    questionBank.forEach((q) => {
      map.set(q.id, q);
    });
    return map;
  }, [questionBank]);

  const subjectStrengthAnalysis = useMemo<SubjectStrengthMetric[]>(() => {
    const buckets = new Map<
      SubjectCode,
      {
        seen: number;
        attempted: number;
        correct: number;
        wrong: number;
        skipped: number;
        latestExam: ExamType;
      }
    >();

    const addBucket = (
      subject: SubjectCode,
      exam: ExamType,
      delta: { seen: number; attempted: number; correct: number; wrong: number; skipped: number }
    ) => {
      const prev = buckets.get(subject);
      if (!prev) {
        buckets.set(subject, { ...delta, latestExam: exam });
      } else {
        prev.seen += delta.seen;
        prev.attempted += delta.attempted;
        prev.correct += delta.correct;
        prev.wrong += delta.wrong;
        prev.skipped += delta.skipped;
      }
    };

    filteredCards.forEach((card) => {
      if (Array.isArray(card.questionIds) && card.questionIds.length > 0) {
        let resolvedAny = false;
        card.questionIds.forEach((qid, idx) => {
          const matchedQ = questionByIdMap.get(qid);
          const subject = matchedQ?.subject || inferSubjectFromQuestionIdOrTitle(qid, card.subjectTitle);
          if (!subject) return;
          resolvedAny = true;

          const chosen = card.answers ? card.answers[idx] : undefined;
          const isAttempted = typeof chosen === 'number' && chosen >= 0;
          if (!isAttempted) {
            addBucket(subject, card.exam, { seen: 1, attempted: 0, correct: 0, wrong: 0, skipped: 1 });
          } else if (matchedQ) {
            const isCorrect = chosen === matchedQ.correctOptionIndex;
            addBucket(subject, card.exam, {
              seen: 1,
              attempted: 1,
              correct: isCorrect ? 1 : 0,
              wrong: isCorrect ? 0 : 1,
              skipped: 0,
            });
          } else {
            // Fallback ratio if a custom deleted question ID isn't in active bank
            const estCorrect = card.attempted > 0 && card.correct / card.attempted >= 0.5 ? 1 : 0;
            addBucket(subject, card.exam, {
              seen: 1,
              attempted: 1,
              correct: estCorrect,
              wrong: estCorrect ? 0 : 1,
              skipped: 0,
            });
          }
        });

        if (resolvedAny) return;
      }

      const inferred = inferSubjectFromQuestionIdOrTitle(undefined, card.subjectTitle);
      if (inferred) {
        addBucket(inferred, card.exam, {
          seen: card.totalQuestions || 0,
          attempted: card.attempted || 0,
          correct: card.correct || 0,
          wrong: card.wrong || 0,
          skipped: card.skipped || 0,
        });
      }
    });

    const items: SubjectStrengthMetric[] = Array.from(buckets.entries())
      .filter(([, stats]) => stats.seen > 0)
      .map(([subject, stats]) => {
        const meta = SUBJECT_DISPLAY_META[subject];
        const accuracyPct =
          stats.attempted > 0 ? Math.round((stats.correct / stats.attempted) * 100) : 0;
        const tier: StrengthTier =
          accuracyPct >= 75 ? 'strong' : accuracyPct >= 55 ? 'moderate' : 'weak';

        return {
          subject,
          shortLabel: language === 'hi' ? meta.shortHi : meta.shortEn,
          fullLabel: language === 'hi' ? meta.fullHi : meta.fullEn,
          seen: stats.seen,
          attempted: stats.attempted,
          correct: stats.correct,
          wrong: stats.wrong,
          skipped: stats.skipped,
          accuracyPct,
          tier,
          latestExam: stats.latestExam,
        };
      });

    items.sort((a, b) =>
      strengthSort === 'weakest'
        ? a.accuracyPct - b.accuracyPct || b.seen - a.seen
        : b.accuracyPct - a.accuracyPct || b.seen - a.seen
    );

    return items;
  }, [filteredCards, questionByIdMap, language, strengthSort]);

  const strengthSummaryInsights = useMemo(() => {
    const attemptedSubjects = subjectStrengthAnalysis.filter((s) => s.attempted > 0);
    if (attemptedSubjects.length === 0) return null;
    const sortedAsc = [...attemptedSubjects].sort((a, b) => a.accuracyPct - b.accuracyPct);
    const weakest = sortedAsc[0];
    const strongest = sortedAsc[sortedAsc.length - 1];
    const weakCount = attemptedSubjects.filter((s) => s.tier === 'weak').length;
    return { weakest, strongest, weakCount, totalTracked: attemptedSubjects.length };
  }, [subjectStrengthAnalysis]);

  const recentActivity = useMemo<ActivityEntry[]>(() => {
    const scoreEntries: ActivityEntry[] = filteredCards.slice(0, 8).map((card) => ({
      id: `sc-${card.id}`,
      kind: 'score',
      title: `${card.exam} ${card.year} · ${card.paper}`,
      subtitle: `${card.subjectTitle} · ${card.correct}/${card.totalQuestions} (${card.attempted} ${
        language === 'hi' ? 'प्रयास' : 'attempted'
      })`,
      timestamp: card.completedAt,
      badgeText: `${card.percentage}%`,
      statusTone: card.result === 'QUALIFIED' ? 'success' : 'warning',
      scoreCard: card,
    }));

    const seenTimestamps = new Set(scoreCards.map((c) => c.completedAt));
    const telemetryEntries: ActivityEntry[] = telemetryLogs
      .filter((log) => !seenTimestamps.has(log.timestamp))
      .slice(0, 4)
      .map((log) => {
        const labelMap: Record<TelemetryLog['eventType'], string> = {
          quiz_completed: language === 'hi' ? 'मॉक टेस्ट पूर्ण' : 'Mock Test Completed',
          quiz_started: language === 'hi' ? 'अभ्यास सत्र प्रारंभ' : 'Practice Session Started',
          question_answered: language === 'hi' ? 'प्रश्न हल किया' : 'Question Answered',
          login: language === 'hi' ? 'खाता लॉगिन सत्यापित' : 'Verified Session Login',
          daily_streak_updated: language === 'hi' ? 'दैनिक स्ट्रीक अपडेट' : 'Daily Streak Updated',
        };
        return {
          id: `tel-${log.id}`,
          kind: 'telemetry',
          title: labelMap[log.eventType] || log.eventType,
          subtitle: log.details?.exam
            ? `${log.details.exam} ${log.details.year || ''}`.trim()
            : language === 'hi'
            ? 'अभ्यर्थी गतिविधि लॉग'
            : 'Candidate Session Activity',
          timestamp: log.timestamp,
          badgeText: log.details?.deviceName ? 'Device' : 'Session',
          statusTone: 'neutral',
        };
      });

    return [...scoreEntries, ...telemetryEntries]
      .sort((a, b) => new Date(b.timestamp).getTime() - new Date(a.timestamp).getTime())
      .slice(0, 8);
  }, [filteredCards, telemetryLogs, scoreCards, language]);

  const formatDateTime = (iso: string) => {
    const dt = new Date(iso);
    if (isNaN(dt.getTime())) return '—';
    return dt.toLocaleString(language === 'hi' ? 'hi-IN' : 'en-IN', {
      day: '2-digit',
      month: 'short',
      hour: '2-digit',
      minute: '2-digit',
    });
  };

  if (!currentUser) {
    return (
      <div className="max-w-xl mx-auto bg-tm-surface border border-tm-border rounded-2xl p-8 text-center space-y-4">
        <Target className="w-12 h-12 text-tm-accent mx-auto" />
        <h2 className="text-xl font-bold text-tm-text">
          {language === 'hi' ? 'स्टूडेंट डैशबोर्ड देखने के लिए लॉगिन करें' : 'Sign In for Student Dashboard'}
        </h2>
        <p className="text-sm text-tm-text-soft">
          {language === 'hi'
            ? 'अपने औसत अंक, हल किए गए कुल प्रश्न और हाल की परीक्षा गतिविधि देखने के लिए लॉगिन करें।'
            : 'Login to view your average scores, total questions attempted, and recent exam activity.'}
        </p>
        <button
          onClick={() => onNavigate('home')}
          className="px-6 py-2.5 bg-tm-accent hover:bg-tm-accent-hover text-tm-accent-fg font-bold text-sm rounded-xl transition-colors"
        >
          {language === 'hi' ? 'होम पेज पर जाएं' : 'Go to Home'}
        </button>
      </div>
    );
  }

  const examDropdownOptions = useMemo<DropdownOption<ExamFilterOption>[]>(() => {
    const countFor = (exam: ExamFilterOption) =>
      exam === 'ALL' ? scoreCards.length : scoreCards.filter((c) => c.exam === exam).length;

    return [
      { value: 'ALL', label: language === 'hi' ? 'सभी परीक्षाएं' : 'All Exams', badge: countFor('ALL') },
      { value: 'UPTET', label: 'UPTET', badge: countFor('UPTET') },
      { value: 'CTET', label: 'CTET', badge: countFor('CTET') },
      { value: 'SUPER_TET_PRT', label: 'Super TET PRT', badge: countFor('SUPER_TET_PRT') },
      { value: 'SUPER_TET_JUNIOR', label: 'Super TET Junior', badge: countFor('SUPER_TET_JUNIOR') },
      { value: 'TGT', label: 'TGT', badge: countFor('TGT') },
      { value: 'PGT', label: 'PGT', badge: countFor('PGT') },
    ];
  }, [scoreCards, language]);

  const dashboardActionItems: ActionDropdownItem[] = useMemo(
    () => [
      {
        id: 'refresh',
        label: language === 'hi' ? 'डेटा रिफ्रेश करें' : 'Refresh Dashboard Data',
        icon: <RefreshCw className="w-3.5 h-3.5 text-tm-accent" />,
        onClick: () => void loadDashboardData(),
      },
      {
        id: 'history',
        label: language === 'hi' ? 'सभी स्कोर कार्ड देखें' : 'View All Score Cards',
        icon: <Award className="w-3.5 h-3.5 text-tm-accent" />,
        onClick: () => onNavigate('history'),
      },
      {
        id: 'papers',
        label: language === 'hi' ? 'पिछले वर्षों के पेपर' : 'Browse Past Papers',
        icon: <FileText className="w-3.5 h-3.5 text-tm-accent" />,
        onClick: () => onNavigate('papers'),
      },
      {
        id: 'leaderboard',
        label: language === 'hi' ? 'ग्लोबल लीडरबोर्ड' : 'Global Leaderboard',
        icon: <Trophy className="w-3.5 h-3.5 text-amber-500" />,
        onClick: () => onNavigate('leaderboard'),
      },
      {
        id: 'bookmarks',
        label: language === 'hi' ? 'बुकमार्क किए गए प्रश्न' : 'Saved Bookmarks',
        icon: <Bookmark className="w-3.5 h-3.5 text-tm-accent" />,
        onClick: () => onNavigate('profile'),
      },
    ],
    [language, onNavigate]
  );

  return (
    <div className="max-w-6xl mx-auto space-y-6 pb-20">
      {/* Top Header Strip with Candidate Circular Avatar & Study Desk Visual */}
      <section className="bg-tm-surface border border-tm-border rounded-2xl p-5 sm:p-6 shadow-xl">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-center">
          <div className="lg:col-span-8 flex flex-col gap-4">
            <div className="flex flex-col sm:flex-row sm:items-center gap-4">
              <CircularAvatar
                src={currentUser.photoUrl}
                alt={currentUser.fullName}
                fallbackText={currentUser.fullName}
                size="lg"
                ringTone="accent"
              />
              <div className="space-y-1 min-w-0">
                <button
                  type="button"
                  onClick={() => onNavigate('profile')}
                  className="inline-flex flex-wrap items-center gap-1.5 text-xs font-semibold text-tm-accent hover:underline text-left"
                >
                  <span>{currentUser.fullName}</span>
                  <span aria-hidden="true">·</span>
                  <span>{currentUser.qualification}</span>
                  <span aria-hidden="true">·</span>
                  <span>{currentUser.district}</span>
                  <span className="text-[11px] font-bold">
                    ({language === 'hi' ? 'प्रोफ़ाइल देखें' : 'View Profile'})
                  </span>
                </button>
                <h1 className="text-2xl sm:text-3xl font-bold text-tm-text tracking-tight text-balance">
                  {language === 'hi' ? 'स्टूडेंट प्रोग्रेस डैशबोर्ड' : 'Student Progress Dashboard'}
                </h1>
                <p className="text-xs sm:text-sm text-tm-text-soft">
                  {language === 'hi'
                    ? 'आपके सभी मॉक टेस्ट, औसत स्कोर, हल किए गए प्रश्न और हालिया गतिविधि का सारांश'
                    : 'Summary of your test performance, average scores, total questions attempted, and recent activity'}
                </p>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2.5">
              <ActionDropdown
                triggerLabel={language === 'hi' ? 'त्वरित विकल्प' : 'Quick Actions'}
                triggerIcon={<MoreHorizontal className="w-4 h-4 text-tm-accent" />}
                items={dashboardActionItems}
                align="left"
              />
              <button
                onClick={() => onNavigate('exams')}
                className="px-5 py-2.5 bg-tm-accent hover:bg-tm-accent-hover text-tm-accent-fg text-xs sm:text-sm font-bold rounded-xl flex items-center gap-2 transition-colors whitespace-nowrap shrink-0"
              >
                <BookOpen className="w-4 h-4" />
                <span>{language === 'hi' ? 'नया मॉक टेस्ट शुरू करें' : 'Start New Test'}</span>
              </button>
              <button
                onClick={() => onNavigate('leaderboard')}
                className="px-4 py-2.5 bg-tm-bg hover:bg-tm-surface-alt border border-tm-border text-tm-text text-xs sm:text-sm font-bold rounded-xl flex items-center gap-2 transition-colors whitespace-nowrap shrink-0"
              >
                <Trophy className="w-4 h-4 text-amber-500" />
                <span>{language === 'hi' ? 'ग्लोबल रैंकिंग' : 'Global Rank'}</span>
              </button>
            </div>
          </div>

          <div className="lg:col-span-4">
            <div className="relative aspect-[16/9] rounded-xl overflow-hidden border border-tm-border bg-slate-900 group">
              <img
                src={studentStudyDeskImg}
                alt={language === 'hi' ? 'छात्र अध्ययन डेस्क तैयारी' : 'Teaching exam aspirant study desk'}
                referrerPolicy="no-referrer"
                className="w-full h-full object-cover object-center group-hover:scale-[1.03] transition-transform duration-500"
              />
              <div className="absolute inset-0 bg-gradient-to-t from-slate-950/90 via-slate-950/35 to-transparent" />
              <div className="absolute inset-x-0 bottom-0 p-3 flex items-center gap-2">
                <span className="p-0.5 shrink-0">
                  <AaravBrandLogo variant="icon" className="w-7 h-7" />
                </span>
                <div className="min-w-0 leading-tight text-white">
                  <p className="text-xs font-extrabold tabular-nums truncate">
                    {streakInfo.currentStreak}{' '}
                    {language === 'hi' ? 'दिन की स्ट्रीक' : 'Day Streak'} · {summary.avgScore}%{' '}
                    {language === 'hi' ? 'औसत' : 'Avg'}
                  </p>
                  <p className="text-[10px] text-amber-300 font-semibold truncate">
                    {streakInfo.badgeLevel} · {summary.totalTests}{' '}
                    {language === 'hi' ? 'टेस्ट पूर्ण' : 'Tests Completed'}
                  </p>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Filter & Search Bar */}
      <section className="bg-tm-surface border border-tm-border rounded-2xl p-3.5 sm:p-4 grid grid-cols-1 sm:grid-cols-12 gap-3 items-center">
        <div className="sm:col-span-5 lg:col-span-4">
          <SelectDropdown
            value={examFilter}
            options={examDropdownOptions}
            onChange={(val) => setExamFilter(val)}
            labelIcon={<Filter className="w-3.5 h-3.5 text-tm-accent" />}
            compact
            ariaLabel={language === 'hi' ? 'परीक्षा फ़िल्टर' : 'Filter dashboard by exam'}
          />
        </div>

        <div className="relative sm:col-span-7 lg:col-span-8">
          <Search className="w-4 h-4 text-tm-text-muted absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder={
              language === 'hi'
                ? 'विषय, वर्ष या प्रमाण पत्र खोजें...'
                : 'Search subject, year, certificate ID...'
            }
            className="w-full min-h-[38px] bg-tm-bg border border-tm-border focus:border-tm-accent rounded-xl pl-9 pr-3 py-1.5 text-xs sm:text-sm text-tm-text placeholder:text-tm-text-muted focus:outline-none"
          />
        </div>
      </section>

      {loadError && (
        <div className="bg-red-500/12 border border-red-500/45 rounded-2xl p-4 flex items-center justify-between gap-4">
          <div className="flex items-center gap-3 text-sm text-red-800 dark:text-red-200 font-medium">
            <XCircle className="w-5 h-5 text-red-600 dark:text-red-400 shrink-0" />
            <span>{loadError}</span>
          </div>
          <button
            onClick={loadDashboardData}
            className="px-3.5 py-1.5 bg-red-500/20 hover:bg-red-500/30 text-red-800 dark:text-red-200 text-xs font-bold rounded-lg shrink-0"
          >
            {language === 'hi' ? 'पुनः प्रयास' : 'Retry'}
          </button>
        </div>
      )}

      {/* KPI Summary Strip (4 Tabular Cards) */}
      {isLoading ? (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          {[1, 2, 3, 4].map((idx) => (
            <div
              key={idx}
              className="bg-tm-surface border border-tm-border rounded-2xl p-5 h-28 animate-pulse"
            />
          ))}
        </div>
      ) : (
        <section className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          {/* Average Test Score */}
          <div className="bg-tm-surface border border-tm-border rounded-2xl p-5 space-y-2">
            <div className="flex items-center justify-between text-xs font-medium text-tm-text-muted">
              <span>{language === 'hi' ? 'औसत टेस्ट स्कोर' : 'Average Test Score'}</span>
              <TrendingUp className="w-4 h-4 text-tm-accent" />
            </div>
            <div className="text-3xl font-bold text-tm-text font-mono tabular-nums">
              {summary.avgScore}%
            </div>
            <div className="text-xs text-tm-text-muted flex items-center gap-1.5 tabular-nums">
              <span>
                {language === 'hi' ? 'सर्वश्रेष्ठ' : 'Best'}: {summary.bestScore}%
              </span>
              <span aria-hidden="true">·</span>
              <span>
                {language === 'hi' ? 'उत्तीर्ण' : 'Qualified'}: {summary.qualifiedCount}/{summary.totalTests}
              </span>
            </div>
          </div>

          {/* Total Questions Attempted */}
          <div className="bg-tm-surface border border-tm-border rounded-2xl p-5 space-y-2">
            <div className="flex items-center justify-between text-xs font-medium text-tm-text-muted">
              <span>{language === 'hi' ? 'कुल हल किए गए प्रश्न' : 'Total Questions Attempted'}</span>
              <FileCheck2 className="w-4 h-4 text-emerald-700 dark:text-emerald-400" />
            </div>
            <div className="text-3xl font-bold text-tm-text font-mono tabular-nums">
              {summary.totalAttempted.toLocaleString()}
            </div>
            <div className="text-xs text-tm-text-muted flex items-center gap-1.5 tabular-nums">
              <span>
                {language === 'hi' ? 'सही' : 'Correct'}: {summary.totalCorrect.toLocaleString()}
              </span>
              <span aria-hidden="true">·</span>
              <span>
                {language === 'hi' ? 'सटीकता' : 'Accuracy'}: {summary.accuracy}%
              </span>
            </div>
          </div>

          {/* Total Tests Completed */}
          <div className="bg-tm-surface border border-tm-border rounded-2xl p-5 space-y-2">
            <div className="flex items-center justify-between text-xs font-medium text-tm-text-muted">
              <span>{language === 'hi' ? 'पूर्ण किए गए टेस्ट' : 'Completed Tests'}</span>
              <Award className="w-4 h-4 text-sky-700 dark:text-sky-400" />
            </div>
            <div className="text-3xl font-bold text-tm-text font-mono tabular-nums">
              {summary.totalTests}
            </div>
            <div className="text-xs text-tm-text-muted flex items-center gap-1.5 tabular-nums">
              <span>
                {language === 'hi' ? 'कुल प्रश्न देखे' : 'Questions Reviewed'}:{' '}
                {summary.totalQuestionsSeen.toLocaleString()}
              </span>
            </div>
          </div>

          {/* Daily Study Streak */}
          <div className="bg-tm-surface border border-tm-border rounded-2xl p-5 space-y-2">
            <div className="flex items-center justify-between text-xs font-medium text-tm-text-muted">
              <span>{language === 'hi' ? 'अध्ययन निरंतरता' : 'Study Consistency'}</span>
              <Flame className="w-4 h-4 text-amber-700 dark:text-amber-400" />
            </div>
            <div className="text-3xl font-bold text-tm-text font-mono tabular-nums">
              {streakInfo.currentStreak} {language === 'hi' ? 'दिन' : 'Days'}
            </div>
            <div className="text-xs text-tm-text-muted flex items-center gap-1.5 tabular-nums">
              <span>
                {streakInfo.practicedToday
                  ? language === 'hi'
                    ? 'आज अभ्यास पूर्ण'
                    : 'Practiced today'
                  : language === 'hi'
                  ? 'आज का टेस्ट बाकी'
                  : 'Pending today'}
              </span>
              <span aria-hidden="true">·</span>
              <span>
                {language === 'hi' ? 'सक्रिय दिन' : 'Active Days'}: {streakInfo.totalDaysPracticed}
              </span>
            </div>
          </div>
        </section>
      )}

      {/* Main Content Split: Score Trend Chart + Subject Breakdown */}
      {!isLoading && filteredCards.length === 0 ? (
        <section className="bg-tm-surface border border-tm-border rounded-2xl p-10 text-center space-y-4">
          <Award className="w-12 h-12 text-tm-text-muted mx-auto" />
          <div className="space-y-1 max-w-md mx-auto">
            <h2 className="text-lg font-bold text-tm-text">
              {scoreCards.length === 0
                ? language === 'hi'
                  ? 'अभी तक कोई टेस्ट रिकॉर्ड उपलब्ध नहीं है'
                  : 'No Test Attempts Recorded Yet'
                : language === 'hi'
                ? 'इस फ़िल्टर से कोई परिणाम नहीं मिला'
                : 'No Results Match This Filter'}
            </h2>
            <p className="text-xs sm:text-sm text-tm-text-muted">
              {scoreCards.length === 0
                ? language === 'hi'
                  ? 'अपना औसत स्कोर, हल किए गए प्रश्न और विषय-वार प्रगति देखने के लिए पहला मॉक टेस्ट दें।'
                  : 'Attempt your first UPTET or CTET mock test to track average scores, questions attempted, and activity history.'
                : language === 'hi'
                ? 'फ़िल्टर बदलें या सभी परीक्षाएं चुनें।'
                : 'Clear your search query or switch back to All Exams.'}
            </p>
          </div>
          <div className="flex items-center justify-center gap-3 pt-1">
            {scoreCards.length > 0 ? (
              <button
                onClick={() => {
                  setExamFilter('ALL');
                  setSearchQuery('');
                }}
                className="px-5 py-2.5 bg-tm-surface-alt hover:bg-tm-border text-tm-text text-xs sm:text-sm font-bold rounded-xl border border-tm-border"
              >
                {language === 'hi' ? 'फ़िल्टर रीसेट करें' : 'Reset Filters'}
              </button>
            ) : (
              <>
                <button
                  onClick={() =>
                    onStartQuiz(
                      { exam: 'UPTET', year: 2026, paper: 'Paper 1', subject: 'all' },
                      'practice'
                    )
                  }
                  className="px-5 py-2.5 bg-tm-accent hover:bg-tm-accent-hover text-tm-accent-fg text-xs sm:text-sm font-bold rounded-xl transition-colors"
                >
                  {language === 'hi' ? 'UPTET 2026 अभ्यास शुरू करें' : 'Start UPTET 2026 Practice'}
                </button>
                <button
                  onClick={() => onNavigate('papers')}
                  className="px-5 py-2.5 bg-tm-bg hover:bg-tm-surface-alt text-tm-text-soft border border-tm-border text-xs sm:text-sm font-semibold rounded-xl transition-colors"
                >
                  {language === 'hi' ? 'पिछले पेपर देखें' : 'Browse Past Papers'}
                </button>
              </>
            )}
          </div>
        </section>
      ) : (
        !isLoading && (
          <div className="space-y-6">
            {/* Subject Strength Analysis (Recharts Bar Chart + Weak Area Action List) */}
            <section className="bg-tm-surface border border-tm-border rounded-2xl p-5 sm:p-6 space-y-5">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div className="space-y-1">
                  <div className="flex items-center gap-2">
                    <BarChart3 className="w-4 h-4 text-tm-accent shrink-0" />
                    <h2 className="text-base sm:text-lg font-bold text-tm-text">
                      {language === 'hi' ? 'विषयवार मजबूती विश्लेषण' : 'Subject Strength Analysis'}
                    </h2>
                  </div>
                  <p className="text-xs text-tm-text-muted">
                    {language === 'hi'
                      ? 'प्रत्येक विषय में आपकी सटीकता (%) और सुधार के लिए कमज़ोर क्षेत्रों की पहचान'
                      : 'Accuracy (%) across subjects from your attempted questions to pinpoint weak areas'}
                  </p>
                </div>

                <div className="flex flex-wrap items-center gap-3">
                  {/* Accessible Tier Legend */}
                  <div className="flex items-center gap-3 text-[11px] font-medium text-tm-text-muted">
                    <span className="inline-flex items-center gap-1.5">
                      <span className="w-2.5 h-2.5 rounded-sm bg-emerald-500 shrink-0" aria-hidden="true" />
                      <span>{language === 'hi' ? 'मजबूत (75%+)' : 'Strong (75%+)'}</span>
                    </span>
                    <span className="inline-flex items-center gap-1.5">
                      <span className="w-2.5 h-2.5 rounded-sm bg-amber-500 shrink-0" aria-hidden="true" />
                      <span>{language === 'hi' ? 'मध्यम (55–74%)' : 'Moderate (55–74%)'}</span>
                    </span>
                    <span className="inline-flex items-center gap-1.5">
                      <span className="w-2.5 h-2.5 rounded-sm bg-rose-500 shrink-0" aria-hidden="true" />
                      <span>{language === 'hi' ? 'कमज़ोर (<55%)' : 'Weak (<55%)'}</span>
                    </span>
                  </div>

                  {/* Interactive Sort Control */}
                  <div className="flex items-center gap-1 p-1 bg-tm-bg border border-tm-border rounded-lg">
                    <button
                      type="button"
                      onClick={() => setStrengthSort('weakest')}
                      className={`px-2.5 py-1 text-xs font-semibold rounded-md transition-colors whitespace-nowrap shrink-0 ${
                        strengthSort === 'weakest'
                          ? 'bg-tm-accent text-tm-accent-fg'
                          : 'text-tm-text-muted hover:text-tm-text'
                      }`}
                    >
                      {language === 'hi' ? 'कमज़ोर पहले' : 'Weakest First'}
                    </button>
                    <button
                      type="button"
                      onClick={() => setStrengthSort('strongest')}
                      className={`px-2.5 py-1 text-xs font-semibold rounded-md transition-colors whitespace-nowrap shrink-0 ${
                        strengthSort === 'strongest'
                          ? 'bg-tm-accent text-tm-accent-fg'
                          : 'text-tm-text-muted hover:text-tm-text'
                      }`}
                    >
                      {language === 'hi' ? 'मजबूत पहले' : 'Strongest First'}
                    </button>
                  </div>
                </div>
              </div>

              {subjectStrengthAnalysis.length === 0 ? (
                <div className="border-t border-tm-border pt-6 pb-2 text-center space-y-2">
                  <p className="text-xs sm:text-sm text-tm-text-muted">
                    {language === 'hi'
                      ? 'विषयवार बार चार्ट देखने के लिए एक नया अभ्यास या मॉक टेस्ट पूरा करें।'
                      : 'Complete a practice quiz or mock test to populate subject-by-subject strength analytics.'}
                  </p>
                  <button
                    type="button"
                    onClick={() => onNavigate('exams')}
                    className="px-4 py-2 bg-tm-accent hover:bg-tm-accent-hover text-tm-accent-fg text-xs font-bold rounded-xl transition-colors"
                  >
                    {language === 'hi' ? 'अभ्यास शुरू करें' : 'Start Subject Practice'}
                  </button>
                </div>
              ) : (
                <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start pt-1">
                  {/* Recharts Bar Chart (7 cols) */}
                  <div className="lg:col-span-7 space-y-3">
                    <div className="h-72 w-full">
                      <ResponsiveContainer width="100%" height="100%">
                        <BarChart
                          data={subjectStrengthAnalysis}
                          margin={{ top: 14, right: 12, left: -16, bottom: 8 }}
                        >
                          <CartesianGrid
                            strokeDasharray="3 3"
                            stroke={activeTheme.colors.border}
                            vertical={false}
                          />
                          <XAxis
                            dataKey="shortLabel"
                            tick={{ fill: activeTheme.colors.textMuted, fontSize: 11 }}
                            axisLine={{ stroke: activeTheme.colors.border }}
                            tickLine={false}
                            interval={0}
                            angle={subjectStrengthAnalysis.length > 6 ? -22 : 0}
                            textAnchor={subjectStrengthAnalysis.length > 6 ? 'end' : 'middle'}
                            height={subjectStrengthAnalysis.length > 6 ? 52 : 30}
                          />
                          <YAxis
                            domain={[0, 100]}
                            tick={{ fill: activeTheme.colors.textMuted, fontSize: 11 }}
                            axisLine={{ stroke: activeTheme.colors.border }}
                            tickLine={false}
                            unit="%"
                          />
                          <ReferenceLine
                            y={60}
                            stroke={activeTheme.colors.accent}
                            strokeDasharray="4 4"
                            label={{
                              value: language === 'hi' ? 'लक्ष्य 60%' : 'Target 60%',
                              position: 'insideTopRight',
                              fill: activeTheme.colors.accent,
                              fontSize: 10,
                            }}
                          />
                          <Tooltip
                            cursor={{ fill: activeTheme.colors.surfaceAlt, opacity: 0.4 }}
                            content={({ active, payload }) => {
                              if (!active || !payload || !payload.length) return null;
                              const row = payload[0].payload as SubjectStrengthMetric;
                              const tierLabel =
                                row.tier === 'strong'
                                  ? language === 'hi'
                                    ? 'मजबूत विषय'
                                    : 'Strong Subject'
                                  : row.tier === 'moderate'
                                  ? language === 'hi'
                                    ? 'मध्यम स्तर'
                                    : 'Moderate Level'
                                  : language === 'hi'
                                  ? 'कमज़ोर क्षेत्र (अभ्यास आवश्यक)'
                                  : 'Weak Area (Needs Focus)';
                              return (
                                <div
                                  className="rounded-xl p-3 shadow-lg text-xs space-y-1 border"
                                  style={{
                                    backgroundColor: activeTheme.colors.bg,
                                    borderColor: activeTheme.colors.border,
                                    color: activeTheme.colors.text,
                                  }}
                                >
                                  <p className="font-bold text-sm">{row.fullLabel}</p>
                                  <p className="font-mono tabular-nums font-semibold">
                                    {language === 'hi' ? 'सटीकता' : 'Accuracy'}: {row.accuracyPct}% · {tierLabel}
                                  </p>
                                  <p className="text-[11px] opacity-80 tabular-nums">
                                    {language === 'hi' ? 'सही' : 'Correct'}: {row.correct}/{row.attempted} ·{' '}
                                    {language === 'hi' ? 'गलत' : 'Wrong'}: {row.wrong} ·{' '}
                                    {language === 'hi' ? 'छोड़े' : 'Skipped'}: {row.skipped}
                                  </p>
                                </div>
                              );
                            }}
                          />
                          <Bar dataKey="accuracyPct" radius={[6, 6, 0, 0]} maxBarSize={42}>
                            {subjectStrengthAnalysis.map((entry) => (
                              <Cell
                                key={entry.subject}
                                fill={
                                  entry.tier === 'strong'
                                    ? '#10b981'
                                    : entry.tier === 'moderate'
                                    ? '#f59e0b'
                                    : '#ef4444'
                                }
                              />
                            ))}
                          </Bar>
                        </BarChart>
                      </ResponsiveContainer>
                    </div>
                  </div>

                  {/* Weak vs Strong Actionable Breakdown (5 cols, unnested hairline list) */}
                  <div className="lg:col-span-5 space-y-4">
                    {strengthSummaryInsights && (
                      <div className="grid grid-cols-2 gap-4 pb-3 border-b border-tm-border text-xs">
                        <div className="space-y-0.5 min-w-0">
                          <span className="text-tm-text-muted block">
                            {language === 'hi' ? 'प्राथमिक सुधार क्षेत्र' : 'Primary Weak Area'}
                          </span>
                          <p className="font-bold text-rose-600 dark:text-rose-400 truncate tabular-nums">
                            {strengthSummaryInsights.weakest.shortLabel} ({strengthSummaryInsights.weakest.accuracyPct}%)
                          </p>
                        </div>
                        <div className="space-y-0.5 min-w-0">
                          <span className="text-tm-text-muted block">
                            {language === 'hi' ? 'सबसे मजबूत विषय' : 'Strongest Subject'}
                          </span>
                          <p className="font-bold text-emerald-700 dark:text-emerald-400 truncate tabular-nums">
                            {strengthSummaryInsights.strongest.shortLabel} ({strengthSummaryInsights.strongest.accuracyPct}%)
                          </p>
                        </div>
                      </div>
                    )}

                    <div className="divide-y divide-tm-border max-h-60 overflow-y-auto pr-1">
                      {subjectStrengthAnalysis.map((item) => {
                        const preferredExam: ExamType =
                          examFilter !== 'ALL' ? (examFilter as ExamType) : item.latestExam;
                        return (
                          <div
                            key={item.subject}
                            className="py-2.5 first:pt-0 last:pb-0 flex items-center justify-between gap-3"
                          >
                            <div className="min-w-0 space-y-0.5">
                              <div className="flex items-center gap-2 text-xs sm:text-sm font-semibold text-tm-text">
                                <span className="truncate">{item.fullLabel}</span>
                              </div>
                              <div className="flex flex-wrap items-center gap-1.5 text-[11px] tabular-nums">
                                <span
                                  className={`inline-flex items-center gap-1 font-semibold ${
                                    item.tier === 'strong'
                                      ? 'text-emerald-700 dark:text-emerald-400'
                                      : item.tier === 'moderate'
                                      ? 'text-amber-700 dark:text-amber-400'
                                      : 'text-rose-600 dark:text-rose-400'
                                  }`}
                                >
                                  {item.tier === 'strong' ? (
                                    <ShieldCheck className="w-3.5 h-3.5 shrink-0" />
                                  ) : item.tier === 'moderate' ? (
                                    <Gauge className="w-3.5 h-3.5 shrink-0" />
                                  ) : (
                                    <AlertTriangle className="w-3.5 h-3.5 shrink-0" />
                                  )}
                                  <span>
                                    {item.tier === 'strong'
                                      ? language === 'hi'
                                        ? 'मजबूत'
                                        : 'Strong'
                                      : item.tier === 'moderate'
                                      ? language === 'hi'
                                        ? 'मध्यम'
                                        : 'Moderate'
                                      : language === 'hi'
                                      ? 'कमज़ोर'
                                      : 'Weak'}
                                  </span>
                                </span>
                                <span className="text-tm-text-muted" aria-hidden="true">·</span>
                                <span className="font-mono font-bold text-tm-text">
                                  {item.accuracyPct}%
                                </span>
                                <span className="text-tm-text-muted" aria-hidden="true">·</span>
                                <span className="text-tm-text-muted">
                                  {item.correct}/{item.attempted}{' '}
                                  {language === 'hi' ? 'सही' : 'correct'}
                                </span>
                              </div>
                            </div>

                            <button
                              type="button"
                              onClick={() =>
                                onStartQuiz(
                                  buildValidPracticeFilterForSubject(item.subject, preferredExam),
                                  'practice'
                                )
                              }
                              className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-colors whitespace-nowrap shrink-0 ${
                                item.tier === 'weak'
                                  ? 'bg-rose-600 hover:bg-rose-700 text-white'
                                  : 'bg-tm-bg hover:bg-tm-surface-alt border border-tm-border text-tm-text'
                              }`}
                            >
                              {language === 'hi' ? 'अभ्यास करें' : 'Practice'}
                            </button>
                          </div>
                        );
                      })}
                    </div>
                  </div>
                </div>
              )}
            </section>

            <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-stretch">
              {/* Score Trend Chart (7 cols) */}
              <section className="lg:col-span-7 bg-tm-surface border border-tm-border rounded-2xl p-5 sm:p-6 flex flex-col justify-between space-y-4">
              <div className="flex items-center justify-between gap-3">
                <div>
                  <h2 className="text-base sm:text-lg font-bold text-tm-text">
                    {language === 'hi' ? 'स्कोर प्रगति ग्राफ' : 'Score Progress Trend'}
                  </h2>
                  <p className="text-xs text-tm-text-muted">
                    {language === 'hi'
                      ? 'हाल के 12 टेस्ट्स में प्रतिशत प्रदर्शन'
                      : 'Percentage trajectory across your recent attempts'}
                  </p>
                </div>
                <span className="text-xs font-mono tabular-nums text-tm-accent">
                  {language === 'hi' ? 'लक्ष्य: 60%+' : 'Target: 60%+'}
                </span>
              </div>

              <div className="h-64 w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <AreaChart data={chartData} margin={{ top: 10, right: 12, left: -16, bottom: 0 }}>
                    <defs>
                      <linearGradient id="scoreTrendFill" x1="0" y1="0" x2="0" y2="1">
                        <stop offset="5%" stopColor={activeTheme.colors.accent} stopOpacity={0.35} />
                        <stop offset="95%" stopColor={activeTheme.colors.accent} stopOpacity={0.0} />
                      </linearGradient>
                    </defs>
                    <CartesianGrid strokeDasharray="3 3" stroke={activeTheme.colors.border} />
                    <XAxis
                      dataKey="label"
                      tick={{ fill: activeTheme.colors.textMuted, fontSize: 11 }}
                      axisLine={{ stroke: activeTheme.colors.border }}
                      tickLine={false}
                    />
                    <YAxis
                      domain={[0, 100]}
                      tick={{ fill: activeTheme.colors.textMuted, fontSize: 11 }}
                      axisLine={{ stroke: activeTheme.colors.border }}
                      tickLine={false}
                      unit="%"
                    />
                    <Tooltip
                      contentStyle={{
                        backgroundColor: activeTheme.colors.bg,
                        border: `1px solid ${activeTheme.colors.border}`,
                        borderRadius: '12px',
                        color: activeTheme.colors.text,
                        fontSize: '12px',
                      }}
                      formatter={(value: unknown, _name: unknown, item: any) => [
                        `${value}% (${item?.payload?.marks ?? 0}/${item?.payload?.total ?? 0})`,
                        language === 'hi' ? 'अंक' : 'Score',
                      ]}
                    />
                    <Area
                      type="monotone"
                      dataKey="score"
                      stroke={activeTheme.colors.accent}
                      strokeWidth={2.5}
                      fillOpacity={1}
                      fill="url(#scoreTrendFill)"
                      activeDot={{
                        r: 5,
                        fill: activeTheme.colors.accent,
                        stroke: activeTheme.colors.bg,
                        strokeWidth: 2,
                      }}
                    />
                  </AreaChart>
                </ResponsiveContainer>
              </div>
            </section>

            {/* Subject & Exam Breakdown (5 cols) */}
            <section className="lg:col-span-5 bg-tm-surface border border-tm-border rounded-2xl p-5 sm:p-6 flex flex-col justify-between space-y-4">
              <div className="flex items-center justify-between">
                <div>
                  <h2 className="text-base sm:text-lg font-bold text-tm-text">
                    {language === 'hi' ? 'विषय व पेपर सारांश' : 'Paper & Subject Summary'}
                  </h2>
                  <p className="text-xs text-tm-text-muted">
                    {language === 'hi'
                      ? 'प्रत्येक श्रेणी में औसत स्कोर व सटीकता'
                      : 'Average percentage & accuracy by category'}
                  </p>
                </div>
                <button
                  onClick={() => onNavigate('exams')}
                  className="text-xs font-semibold text-tm-accent hover:underline flex items-center gap-1 whitespace-nowrap shrink-0"
                >
                  <span>{language === 'hi' ? 'अभ्यास' : 'Practice'}</span>
                  <ArrowRight className="w-3.5 h-3.5" />
                </button>
              </div>

              <div className="divide-y divide-tm-border">
                {subjectSummaries.map((item) => (
                  <div key={item.key} className="py-3 first:pt-0 last:pb-0 space-y-1.5">
                    <div className="flex items-center justify-between gap-2 text-xs sm:text-sm">
                      <span className="font-semibold text-tm-text truncate">{item.title}</span>
                      <span className="font-mono tabular-nums font-bold text-tm-accent shrink-0">
                        {item.avgPercentage}%
                      </span>
                    </div>
                    <div className="w-full h-1.5 bg-tm-bg rounded-full overflow-hidden">
                      <div
                        className={`h-full rounded-full ${
                          item.avgPercentage >= 60 ? 'bg-emerald-500' : 'bg-amber-500'
                        }`}
                        style={{ width: `${Math.min(100, Math.max(4, item.avgPercentage))}%` }}
                      />
                    </div>
                    <div className="flex items-center justify-between text-[11px] text-tm-text-muted tabular-nums">
                      <span>
                        {item.attempts} {language === 'hi' ? 'टेस्ट' : 'tests'} · {item.totalAttempted}{' '}
                        {language === 'hi' ? 'प्रश्न' : 'Qs'}
                      </span>
                      <span>
                        {language === 'hi' ? 'सटीकता' : 'Accuracy'}: {item.accuracy}%
                      </span>
                    </div>
                  </div>
                ))}
              </div>
            </section>
            </div>
          </div>
        )
      )}

      {/* Recent Activity & Test History Table */}
      {!isLoading && (recentActivity.length > 0 || filteredCards.length > 0) && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          {/* Recent Activity Timeline (5 cols) */}
          <section className="lg:col-span-5 bg-tm-surface border border-tm-border rounded-2xl p-5 sm:p-6 space-y-4">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <Activity className="w-4 h-4 text-tm-accent" />
                <h2 className="text-base sm:text-lg font-bold text-tm-text">
                  {language === 'hi' ? 'हालिया गतिविधि' : 'Recent Activity'}
                </h2>
              </div>
              <span className="text-xs text-tm-text-muted tabular-nums">
                {recentActivity.length} {language === 'hi' ? 'प्रविष्टियाँ' : 'events'}
              </span>
            </div>

            <div className="divide-y divide-tm-border">
              {recentActivity.map((entry) => (
                <div
                  key={entry.id}
                  onClick={() => entry.scoreCard && onOpenScoreCard(entry.scoreCard)}
                  className={`py-3 first:pt-0 last:pb-0 flex items-start justify-between gap-3 ${
                    entry.scoreCard ? 'cursor-pointer hover:bg-tm-surface-alt/50 -mx-2 px-2 rounded-lg transition-colors' : ''
                  }`}
                >
                  <div className="min-w-0 space-y-0.5">
                    <p className="text-xs sm:text-sm font-semibold text-tm-text truncate">
                      {entry.title}
                    </p>
                    <p className="text-xs text-tm-text-muted truncate">{entry.subtitle}</p>
                    <div className="flex items-center gap-1.5 text-[11px] text-tm-text-muted tabular-nums">
                      <Clock className="w-3 h-3" />
                      <span>{formatDateTime(entry.timestamp)}</span>
                    </div>
                  </div>

                  <span
                    className={`text-xs font-mono font-bold tabular-nums shrink-0 ${
                      entry.statusTone === 'success'
                        ? 'text-emerald-700 dark:text-emerald-400'
                        : entry.statusTone === 'warning'
                        ? 'text-amber-700 dark:text-amber-400'
                        : 'text-tm-text-soft'
                    }`}
                  >
                    {entry.badgeText}
                  </span>
                </div>
              ))}
            </div>
          </section>

          {/* Recent Score Cards Data Grid (7 cols) */}
          <section className="lg:col-span-7 bg-tm-surface border border-tm-border rounded-2xl p-5 sm:p-6 space-y-4">
            <div className="flex items-center justify-between gap-3">
              <div>
                <h2 className="text-base sm:text-lg font-bold text-tm-text">
                  {language === 'hi' ? 'हाल के परीक्षा परिणाम' : 'Recent Test Results'}
                </h2>
                <p className="text-xs text-tm-text-muted">
                  {language === 'hi'
                    ? 'स्कोर कार्ड खोलने के लिए किसी भी पंक्ति पर क्लिक करें'
                    : 'Select any attempt to inspect the detailed certificate and solutions'}
                </p>
              </div>
              <button
                onClick={() => onNavigate('history')}
                className="text-xs font-semibold text-tm-accent hover:underline flex items-center gap-1 whitespace-nowrap shrink-0"
              >
                <span>{language === 'hi' ? 'सभी परिणाम' : 'View All'}</span>
                <ArrowRight className="w-3.5 h-3.5" />
              </button>
            </div>

            {filteredCards.length === 0 ? (
              <p className="text-xs text-tm-text-muted py-6 text-center">
                {language === 'hi'
                  ? 'फ़िल्टर के अनुसार कोई टेस्ट परिणाम नहीं मिला।'
                  : 'No test records match your current filter.'}
              </p>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse">
                  <thead>
                    <tr className="border-b border-tm-border text-[11px] font-semibold text-tm-text-muted">
                      <th className="py-2.5 pr-3">{language === 'hi' ? 'परीक्षा व विषय' : 'Exam & Subject'}</th>
                      <th className="py-2.5 px-3 text-right">{language === 'hi' ? 'प्रयास' : 'Attempted'}</th>
                      <th className="py-2.5 px-3 text-right">{language === 'hi' ? 'अंक' : 'Marks'}</th>
                      <th className="py-2.5 px-3 text-right">{language === 'hi' ? 'प्रतिशत' : 'Score'}</th>
                      <th className="py-2.5 pl-3 text-right">{language === 'hi' ? 'स्थिति' : 'Status'}</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-tm-border text-xs sm:text-sm">
                    {filteredCards.slice(0, 6).map((card) => (
                      <tr
                        key={card.id}
                        onClick={() => onOpenScoreCard(card)}
                        className="hover:bg-tm-surface-alt/60 cursor-pointer transition-colors"
                      >
                        <td className="py-3 pr-3">
                          <div className="font-semibold text-tm-text">
                            {card.exam} {card.year} · {card.paper}
                          </div>
                          <div className="text-[11px] text-tm-text-muted">
                            {card.subjectTitle} · {card.certificateId}
                          </div>
                        </td>
                        <td className="py-3 px-3 text-right font-mono tabular-nums text-tm-text-soft">
                          {card.attempted}/{card.totalQuestions}
                        </td>
                        <td className="py-3 px-3 text-right font-mono tabular-nums text-tm-text font-semibold">
                          {card.marks}/{card.totalQuestions}
                        </td>
                        <td className="py-3 px-3 text-right font-mono tabular-nums font-bold text-tm-accent">
                          {card.percentage}%
                        </td>
                        <td className="py-3 pl-3 text-right">
                          <span
                            className={`inline-flex items-center gap-1 text-xs font-semibold ${
                              card.result === 'QUALIFIED' ? 'text-emerald-700 dark:text-emerald-400' : 'text-red-600 dark:text-red-400'
                            }`}
                          >
                            {card.result === 'QUALIFIED' ? (
                              <CheckCircle2 className="w-3.5 h-3.5" />
                            ) : (
                              <XCircle className="w-3.5 h-3.5" />
                            )}
                            <span>
                              {card.result === 'QUALIFIED'
                                ? language === 'hi'
                                  ? 'उत्तीर्ण'
                                  : 'Qualified'
                                : language === 'hi'
                                ? 'अनुत्तीर्ण'
                                : 'Not Qualified'}
                            </span>
                          </span>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </section>
        </div>
      )}
    </div>
  );
};

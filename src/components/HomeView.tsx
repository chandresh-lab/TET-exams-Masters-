import React, { Suspense, lazy, useEffect, useMemo, useState } from 'react';
import {
  Award,
  Timer,
  BookOpen,
  ArrowRight,
  Globe,
  Flame,
  Smartphone,
  CheckCircle2,
  ShieldCheck,
  Sparkles,
  Crown,
  User,
  Star,
  Quote,
  Trophy,
  Youtube,
  ExternalLink,
  QrCode,
  Landmark,
  Video,
} from 'lucide-react';
import { useLanguage } from '../context/LanguageContext';
import { useAuth } from '../context/AuthContext';
import { ExamFilter, ExamType, PaperType, PaymentSettingsConfig } from '../types';
import { calculateDailyStreak, StreakInfo } from '../utils/streak';
import { getUserScoreCards } from '../firebase/db';
import { CLOUD_UPDATED_EVENT } from '../utils/cloudSync';
import {
  fetchLivePaymentSettings,
  getCachedPaymentSettings,
  subscribePaymentSettings,
} from '../utils/paymentConfig';
import { fetchPublicYouTubeVideos, YOUTUBE_VIDEOS_UPDATED_EVENT } from '../utils/youtubeService';
import { OFFICIAL_SOCIAL_CHANNELS } from '../config/marketingConfig';
import { CircularAvatar } from './CircularAvatar';

const FAQSection = lazy(() => import('./FAQSection').then((m) => ({ default: m.FAQSection })));
const SampleDemoQuiz = lazy(() => import('./SampleDemoQuiz').then((m) => ({ default: m.SampleDemoQuiz })));
const MarketingGrowthHub = lazy(() => import('./MarketingGrowthHub').then((m) => ({ default: m.MarketingGrowthHub })));
import uptetImg from '../assets/images/service_uptet_prep_1795252269543.jpg';
import ctetImg from '../assets/images/service_ctet_pedagogy_1795252269160.jpg';
import supertetImg from '../assets/images/service_supertet_master_1795252270226.jpg';
import tgtPgtImg from '../assets/images/service_tgt_pgt_1795252269690.jpg';
import heroClassroomImg from '../assets/images/hero_indian_classroom_1795312691662.jpg';
import aiTeacherMentorImg from '../assets/images/ai_teacher_mentor_1795312691757.jpg';

interface HomeViewProps {
  onNavigate: (view: string) => void;
  onStartQuiz: (filter: ExamFilter, mode: 'practice' | 'mock') => void;
  onOpenDownloadApp?: () => void;
  onOpenAuth?: (mode: 'login' | 'register') => void;
  onOpenUpgrade?: () => void;
}

type CategoryChip = 'ALL' | 'UPTET' | 'CTET' | 'SUPER_TET' | 'TGT_PGT';

interface FeaturedServiceItem {
  id: string;
  category: Exclude<CategoryChip, 'ALL'>;
  exam: ExamType;
  paper: PaperType;
  titleHi: string;
  titleEn: string;
  subtitleHi: string;
  subtitleEn: string;
  image: string;
  rating: string;
  reviewsCount: string;
  priceLabel: string;
  isProPack: boolean;
  ctaHi: string;
  ctaEn: string;
}

export const HomeView: React.FC<HomeViewProps> = ({
  onNavigate,
  onStartQuiz,
  onOpenDownloadApp,
  onOpenAuth,
  onOpenUpgrade,
}) => {
  const { t, language } = useLanguage();
  const { currentUser, isAuthorizedForTests, isPro } = useAuth();

  const [selectedCategory, setSelectedCategory] = useState<CategoryChip>('ALL');
  const [paymentSettings, setPaymentSettings] = useState<PaymentSettingsConfig>(() =>
    getCachedPaymentSettings()
  );
  const [recentYouTubeVideos, setRecentYouTubeVideos] = useState<
    Array<{ id?: string; youtubeUrl?: string; title?: string; topic?: string }>
  >([]);

  const [streakInfo, setStreakInfo] = useState<StreakInfo>({
    currentStreak: 0,
    longestStreak: 0,
    practicedToday: false,
    totalDaysPracticed: 0,
    lastPracticedDate: null,
    badgeLevel: 'Aspirant',
    badgeColor: 'text-tm-accent',
  });

  useEffect(() => {
    let active = true;
    fetchLivePaymentSettings().then((cfg) => {
      if (active) setPaymentSettings(cfg);
    });
    const loadPublicVideos = () => {
      fetchPublicYouTubeVideos()
        .then((res) => {
          if (active && res.ok && Array.isArray(res.videos)) {
            setRecentYouTubeVideos(res.videos.slice(0, 6));
          }
        })
        .catch(() => {});
    };
    loadPublicVideos();
    const onVideosUpdated = () => loadPublicVideos();
    window.addEventListener(YOUTUBE_VIDEOS_UPDATED_EVENT, onVideosUpdated);
    const unsubscribe = subscribePaymentSettings((cfg) => {
      if (active) setPaymentSettings(cfg);
    });
    return () => {
      active = false;
      window.removeEventListener(YOUTUBE_VIDEOS_UPDATED_EVENT, onVideosUpdated);
      unsubscribe();
    };
  }, []);

  useEffect(() => {
    const loadStreak = () => {
      if (!currentUser?.uid) return;
      getUserScoreCards(currentUser.uid).then((cards) => {
        if (cards.length > 0) {
          setStreakInfo(calculateDailyStreak(cards));
        } else {
          setStreakInfo({
            currentStreak: 0,
            longestStreak: 0,
            practicedToday: false,
            totalDaysPracticed: 0,
            lastPracticedDate: null,
            badgeLevel: 'Beginner Aspirant',
            badgeColor: 'text-tm-accent',
          });
        }
      });
    };

    loadStreak();
    window.addEventListener(CLOUD_UPDATED_EVENT, loadStreak);
    return () => window.removeEventListener(CLOUD_UPDATED_EVENT, loadStreak);
  }, [currentUser?.uid]);

  const enabledPlans = useMemo(
    () => paymentSettings.plans.filter((p) => p.enabled !== false),
    [paymentSettings.plans]
  );
  const sprintPrice = enabledPlans.find((p) => p.id === 'sprint')?.amount ?? enabledPlans[0]?.amount ?? 129;
  const annualPrice = enabledPlans.find((p) => p.id === 'annual')?.amount ?? enabledPlans[1]?.amount ?? 199;
  const youtubeChannel = OFFICIAL_SOCIAL_CHANNELS.find((c) => c.id === 'youtube');

  const handleQuickStart = (exam: ExamType, paper: PaperType) => {
    onStartQuiz(
      {
        exam,
        year: 2026,
        paper,
        subject: 'all',
      },
      'practice'
    );
  };

  const handleInstallApp = () => {
    if (onOpenDownloadApp) {
      onOpenDownloadApp();
      return;
    }
    const promptEvent = (window as unknown as { deferredPrompt?: { prompt: () => void } }).deferredPrompt;
    if (promptEvent) {
      promptEvent.prompt();
    }
  };

  const handleSelectCategory = (chip: CategoryChip) => {
    setSelectedCategory(chip);
  };

  const featuredServices: FeaturedServiceItem[] = [
    {
      id: 'uptet-2026',
      category: 'UPTET',
      exam: 'UPTET',
      paper: 'Paper 1',
      titleHi: 'UPTET पेपर 1 व 2 पूर्ण टेस्ट सीरीज़',
      titleEn: 'UPTET Complete Mock & PYQ Series',
      subtitleHi: '2017–2026 के सभी प्रश्न, बाल विकास, हिंदी, गणित एवं EVS व्याख्या सहित।',
      subtitleEn: '2017–2026 full-length 150-MCQ papers across CDP, Hindi, Maths & EVS.',
      image: uptetImg,
      rating: '4.9',
      reviewsCount: '12.4k',
      priceLabel: language === 'hi' ? 'निःशुल्क + PRO' : 'Free',
      isProPack: false,
      ctaHi: 'अभी शुरू करें',
      ctaEn: 'Start Practice',
    },
    {
      id: 'ctet-pedagogy',
      category: 'CTET',
      exam: 'CTET',
      paper: 'Paper 1',
      titleHi: 'CTET शिक्षण शास्त्र एवं NCERT पैक',
      titleEn: 'CTET Pedagogy & NCERT Pack',
      subtitleHi: 'CBSE पैटर्न आधारित द्विभाषी प्रश्न, गद्यांश व भाषा I/II अभ्यास।',
      subtitleEn: 'CBSE pattern pedagogy MCQs, comprehension & bilingual solutions.',
      image: ctetImg,
      rating: '4.8',
      reviewsCount: '9.8k',
      priceLabel: language === 'hi' ? 'निःशुल्क अभ्यास' : 'Free',
      isProPack: false,
      ctaHi: 'अभी शुरू करें',
      ctaEn: 'Start Practice',
    },
    {
      id: 'supertet-master',
      category: 'SUPER_TET',
      exam: 'SUPER_TET_PRT',
      paper: 'Paper 1',
      titleHi: 'Super TET PRT एवं जूनियर मास्टर बैच',
      titleEn: 'Super TET Primary & Junior Batch',
      subtitleHi: '2,400+ प्रश्न: सामान्य ज्ञान, शिक्षण कौशल, विज्ञान, गणित व कंप्यूटर।',
      subtitleEn: '2,400+ MCQs covering GK, Life Skills, Science, Maths & IT.',
      image: supertetImg,
      rating: '4.9',
      reviewsCount: '8.2k',
      priceLabel: language === 'hi' ? `निःशुल्क + ₹${sprintPrice} PRO` : `Free + ₹${sprintPrice} PRO`,
      isProPack: false,
      ctaHi: 'निःशुल्क अभ्यास शुरू करें',
      ctaEn: 'Start Free Practice',
    },
    {
      id: 'tgt-pgt-archive',
      category: 'TGT_PGT',
      exam: 'TGT',
      paper: 'Paper 1',
      titleHi: 'UP TGT & PGT वर्षवार पेपर संग्रह',
      titleEn: 'UP TGT & PGT Subject Papers',
      subtitleHi: '2013–2026 विषय विशेषज्ञ प्रश्न (हिंदी साहित्य, इंग्लिश, गणित, SST, विज्ञान)।',
      subtitleEn: '2013–2026 subject papers across Hindi, English, Maths, Science & SST.',
      image: tgtPgtImg,
      rating: '4.8',
      reviewsCount: '6.5k',
      priceLabel: language === 'hi' ? `निःशुल्क + ₹${annualPrice} PRO` : `Free + ₹${annualPrice} PRO`,
      isProPack: false,
      ctaHi: 'निःशुल्क अभ्यास शुरू करें',
      ctaEn: 'Start Free Practice',
    },
  ];

  const categoryChips: Array<{ id: CategoryChip; labelHi: string; labelEn: string }> = [
    { id: 'ALL', labelHi: 'सभी परीक्षाएं', labelEn: 'All Exams' },
    { id: 'UPTET', labelHi: 'UPTET', labelEn: 'UPTET' },
    { id: 'CTET', labelHi: 'CTET', labelEn: 'CTET' },
    { id: 'SUPER_TET', labelHi: 'Super TET', labelEn: 'Super TET' },
    { id: 'TGT_PGT', labelHi: 'TGT / PGT', labelEn: 'TGT / PGT' },
  ];

  const filteredServices = useMemo(() => {
    return featuredServices.filter(
      (item) => selectedCategory === 'ALL' || item.category === selectedCategory
    );
  }, [featuredServices, selectedCategory]);

  const quickExamTracks: Array<{
    exam: ExamType;
    paper: PaperType;
    levelLabel: string;
    metaTag: string;
    title: string;
    description: string;
  }> = [
    {
      exam: 'UPTET',
      paper: 'Paper 1',
      levelLabel: language === 'hi' ? 'कक्षा 1 से 5' : 'Class 1 to 5',
      metaTag: '2017–2026 · 150 MCQs',
      title: 'UPTET Paper 1',
      description: 'CDP, Hindi, English, Mathematics & Environmental Studies.',
    },
    {
      exam: 'CTET',
      paper: 'Paper 1',
      levelLabel: 'CBSE Central',
      metaTag: '2017–2026 · 150 MCQs',
      title: 'CTET Paper 1 & 2',
      description: 'Pedagogy, Languages, Mathematics, EVS, Science & Social Studies.',
    },
    {
      exam: 'SUPER_TET_PRT',
      paper: 'Paper 1',
      levelLabel: 'Primary PRT',
      metaTag: '1,200+ MCQs',
      title: 'Super TET Primary',
      description: 'GK & Current Affairs, Teaching & Life Skills, Hindi, Maths & IT.',
    },
    {
      exam: 'SUPER_TET_JUNIOR',
      paper: 'Paper 1',
      levelLabel: 'Junior Aided',
      metaTag: '1,200+ MCQs',
      title: 'Super TET Junior',
      description: 'Part A GK & Reasoning with Languages, Social Studies & Science-Maths.',
    },
    {
      exam: 'TGT',
      paper: 'Paper 1',
      levelLabel: language === 'hi' ? 'कक्षा 9–10' : 'Class 9–10',
      metaTag: '2013–2026 · 1,000+ MCQs',
      title: 'UP TGT Year-wise Papers',
      description: 'Hindi Sahitya, English Literature, Sanskrit, SST, Maths & Science (125 MCQs/Paper).',
    },
    {
      exam: 'PGT',
      paper: 'Paper 1',
      levelLabel: language === 'hi' ? 'कक्षा 11–12' : 'Class 11–12',
      metaTag: '2013–2026 · 1,000+ MCQs',
      title: 'UP PGT Year-wise Papers',
      description: 'Post Graduate Humanities, Literary Criticism, Higher Maths, Physics, Chemistry & Biology.',
    },
  ];

  const testimonials = [
    {
      name: 'Ankita Tiwari',
      city: 'Prayagraj, UP',
      exam: 'UPTET 124/150',
      quoteHi: 'द्विभाषी व्याख्या और 2017–2026 के सभी पेपर एक जगह मिलने से मेरा आत्मविश्वास काफी बढ़ा।',
      quoteEn: 'Having all 2017–2026 papers with clean Hindi & English explanations boosted my UPTET score.',
    },
    {
      name: 'Rohit Verma',
      city: 'Varanasi, UP',
      exam: 'CTET Paper 1 & 2',
      quoteHi: 'मोबाइल पर बिना किसी रुकावट के 2.5 घंटे का टाइमर मॉक टेस्ट बिल्कुल असली परीक्षा जैसा लगता है।',
      quoteEn: 'The 2.5-hour timed mock test feels just like the real exam center on mobile.',
    },
    {
      name: 'Priya Singh',
      city: 'Lucknow, UP',
      exam: 'Super TET PRT',
      quoteHi: 'बुकमार्क और दैनिक स्ट्रीक ट्रैकिंग ने मेरी रोज़ाना तैयारी की आदत बनाए रखने में मदद की।',
      quoteEn: 'Question bookmarks and daily study streaks kept my preparation consistent every day.',
    },
  ];

  return (
    <div className="space-y-8">
      {/* HERO SECTION: High-Contrast Academic Navy Editorial Banner */}
      <section
        aria-labelledby="home-hero-heading"
        className="rounded-3xl bg-[#0B1E3B] border border-slate-800/80 text-white shadow-xl p-6 sm:p-8 lg:p-10 space-y-7 relative overflow-hidden"
      >
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 bg-[radial-gradient(ellipse_at_top_right,rgba(29,78,216,0.34),transparent_60%)]"
        />

        <div className="relative grid grid-cols-1 lg:grid-cols-12 gap-6 lg:gap-8 items-stretch">
          {/* Left Column: Clear Hierarchy + Focused Primary/Secondary CTAs */}
          <div className="lg:col-span-7 flex flex-col justify-between space-y-6">
            <div className="space-y-4">
              <div className="flex flex-wrap items-center gap-2 text-xs font-semibold text-slate-300">
                <span>
                  {language === 'hi'
                    ? 'राष्ट्रीय शिक्षक पात्रता एवं भर्ती मंच'
                    : 'India’s Bilingual Teaching Exam Portal'}
                </span>
                <span aria-hidden="true" className="text-slate-500">·</span>
                <span className="tabular-nums text-amber-300 font-bold">2013–2026 Archive</span>
              </div>

              <h1
                id="home-hero-heading"
                className="text-3xl sm:text-4xl lg:text-5xl font-extrabold tracking-tight leading-tight text-balance text-white"
              >
                {t('appName')}{' '}
                <span className="text-amber-300">{t('appSubName')}</span>
              </h1>

              <p className="text-sm sm:text-base text-slate-200 leading-relaxed max-w-2xl">
                {language === 'hi'
                  ? 'UPTET, CTET, Super TET और TGT/PGT के 6,650+ द्विभाषी प्रश्न, समयबद्ध मॉक टेस्ट, विषयवार विश्लेषण व आधिकारिक सरकारी भर्ती अपडेट्स।'
                  : '6,650+ bilingual MCQs, timed mock exams, analytics, and official govt teaching job updates for UPTET, CTET, Super TET & TGT/PGT.'}
              </p>
            </div>

            {isAuthorizedForTests ? (
              <div className="flex flex-wrap items-center gap-3 pt-1">
                <button
                  type="button"
                  onClick={() => onNavigate('exams')}
                  className="px-6 py-3 bg-amber-400 hover:bg-amber-300 text-slate-950 font-extrabold text-sm rounded-xl flex items-center gap-2 transition-colors whitespace-nowrap shrink-0 shadow-md"
                >
                  <span>{t('startPractice')}</span>
                  <ArrowRight className="w-4 h-4" />
                </button>

                <button
                  type="button"
                  onClick={() =>
                    onStartQuiz({ exam: 'UPTET', year: 2026, paper: 'Paper 1', subject: 'all' }, 'mock')
                  }
                  className="px-5 py-3 bg-white/10 hover:bg-white/20 text-white border border-white/20 font-bold text-sm rounded-xl flex items-center gap-2 transition-colors whitespace-nowrap shrink-0"
                >
                  <Timer className="w-4 h-4 text-amber-300" />
                  <span>{t('startMockTest')}</span>
                </button>

                <a
                  href="/leaderboard"
                  onClick={(e) => {
                    e.preventDefault();
                    onNavigate('leaderboard');
                  }}
                  className="px-3 py-2 text-slate-200 hover:text-amber-300 font-bold text-sm inline-flex items-center gap-1.5 transition-colors whitespace-nowrap shrink-0"
                >
                  <Trophy className="w-4 h-4 text-amber-300" />
                  <span>{t('leaderboardNav')}</span>
                </a>
              </div>
            ) : (
              <div className="flex flex-wrap items-center gap-3 pt-1">
                <button
                  type="button"
                  onClick={() => (onOpenAuth ? onOpenAuth('login') : onNavigate('home'))}
                  className="px-6 py-3 bg-amber-400 hover:bg-amber-300 text-slate-950 font-extrabold text-sm rounded-xl flex items-center gap-2 transition-colors whitespace-nowrap shrink-0 shadow-md"
                >
                  <span>{language === 'hi' ? 'अभ्यर्थी लॉगिन (OTP)' : 'Candidate Login (OTP)'}</span>
                  <ArrowRight className="w-4 h-4" />
                </button>
                <button
                  type="button"
                  onClick={() => (onOpenAuth ? onOpenAuth('register') : onNavigate('home'))}
                  className="px-5 py-3 bg-white/10 hover:bg-white/20 text-white border border-white/20 font-bold text-sm rounded-xl transition-colors whitespace-nowrap shrink-0"
                >
                  {language === 'hi' ? 'नया पंजीकरण करें' : 'New Registration'}
                </button>
                <a
                  href="/syllabus"
                  onClick={(e) => {
                    e.preventDefault();
                    onNavigate('syllabus');
                  }}
                  className="px-3 py-2 text-slate-200 hover:text-amber-300 font-bold text-sm inline-flex items-center gap-1.5 transition-colors whitespace-nowrap shrink-0"
                >
                  <BookOpen className="w-4 h-4 text-amber-300" />
                  <span>{language === 'hi' ? 'सिलेबस देखें' : 'Exam Syllabus'}</span>
                </a>
              </div>
            )}
          </div>

          {/* Right Column: Elevated Classroom Stage + Candidate Readiness / Access Gate */}
          <div className="lg:col-span-5 bg-[#10274A] border border-white/12 rounded-2xl p-4 sm:p-5 flex flex-col justify-between space-y-4">
            {/* Classroom Visual Banner with Safe Circular Mentor Avatar */}
            <div className="relative aspect-[16/9] rounded-xl overflow-hidden border border-white/15 bg-slate-900 group">
              <img
                src={heroClassroomImg}
                alt={language === 'hi' ? 'भारतीय शिक्षक भर्ती तैयारी कक्षा' : 'Indian teaching exam classroom'}
                referrerPolicy="no-referrer"
                className="w-full h-full object-cover object-center group-hover:scale-[1.03] transition-transform duration-500"
              />
              <div className="absolute inset-0 bg-gradient-to-t from-slate-950/95 via-slate-950/35 to-transparent" />
              <div className="absolute inset-x-0 bottom-0 p-3 flex items-center justify-between gap-2.5">
                <div className="flex items-center gap-2 min-w-0">
                  <CircularAvatar
                    src={aiTeacherMentorImg}
                    alt="AI Teacher Studio"
                    fallbackText="AI"
                    size="sm"
                    ringTone="amber"
                    className="!p-0.5 shrink-0"
                  />
                  <div className="min-w-0 leading-tight">
                    <p className="text-[11px] font-extrabold text-amber-300 truncate">
                      {language === 'hi' ? 'AI शिक्षक वीडियो स्टूडियो' : 'AI Teacher Studio'}
                    </p>
                    <p className="text-[10px] text-slate-200 truncate">
                      Aarav IT Solutions · Jaunpur, UP
                    </p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => onNavigate('ai-studio')}
                  className="px-2.5 py-1.5 rounded-lg bg-amber-400 hover:bg-amber-300 text-slate-950 text-[11px] font-black whitespace-nowrap shrink-0 transition-colors"
                >
                  {language === 'hi' ? 'खोलें' : 'Open'}
                </button>
              </div>
            </div>

            {isAuthorizedForTests ? (
              <>
                <div className="space-y-2.5">
                  <div className="flex items-center justify-between text-xs">
                    <span className="font-bold text-amber-300 uppercase tracking-wider">
                      {language === 'hi' ? 'दैनिक अध्ययन निरंतरता' : 'Daily Study Readiness'}
                    </span>
                    <span className="text-slate-200 font-semibold">{streakInfo.badgeLevel}</span>
                  </div>
                  <div className="flex items-baseline gap-3">
                    <span className="text-3xl font-extrabold text-white tabular-nums">
                      {streakInfo.currentStreak}
                    </span>
                    <span className="text-sm font-semibold text-slate-200">
                      {language === 'hi' ? 'दिनों की अध्ययन लकीर' : 'Day Active Streak'}
                    </span>
                  </div>
                  <p className="text-xs text-slate-300 leading-relaxed">
                    {streakInfo.practicedToday
                      ? language === 'hi'
                        ? 'आज का अभ्यास सत्र पूर्ण। अगला पेपर हल करें।'
                        : 'Today’s session is complete. Keep your streak going.'
                      : language === 'hi'
                        ? 'आज एक मॉक टेस्ट हल करके अपनी तैयारी दर्ज करें।'
                        : 'Complete a mock test today to extend your active streak.'}
                  </p>
                </div>

                <div className="grid grid-cols-2 gap-2.5 pt-3 border-t border-white/15">
                  <button
                    type="button"
                    onClick={() => onNavigate('exams')}
                    className="px-3.5 py-2.5 bg-white/10 hover:bg-white/20 border border-white/15 text-white font-bold text-xs rounded-xl flex items-center justify-center gap-1.5 transition-colors whitespace-nowrap"
                  >
                    <Flame className="w-3.5 h-3.5 text-amber-300" />
                    <span>{language === 'hi' ? 'आज का टेस्ट दें' : 'Take Daily Test'}</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => onNavigate('ai-studio')}
                    className="px-3.5 py-2.5 bg-white/10 hover:bg-white/20 border border-white/15 text-white font-bold text-xs rounded-xl flex items-center justify-center gap-1.5 transition-colors whitespace-nowrap"
                  >
                    <Sparkles className="w-3.5 h-3.5 text-amber-300" />
                    <span>{language === 'hi' ? 'AI स्टूडियो' : 'AI Studio'}</span>
                  </button>
                  {onOpenUpgrade && (
                    <button
                      type="button"
                      onClick={onOpenUpgrade}
                      className="px-3.5 py-2.5 bg-amber-400/15 hover:bg-amber-400/25 border border-amber-300/40 text-amber-200 font-bold text-xs rounded-xl flex items-center justify-center gap-1.5 transition-colors whitespace-nowrap"
                    >
                      <Crown className="w-3.5 h-3.5" />
                      <span>{isPro ? (language === 'hi' ? 'PRO रसीद / QR' : 'PRO Pass') : (language === 'hi' ? 'PRO / UPI QR' : 'PRO & UPI QR')}</span>
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => onNavigate('profile')}
                    className="px-3.5 py-2.5 bg-white/10 hover:bg-white/20 border border-white/15 text-white font-bold text-xs rounded-xl flex items-center justify-center gap-1.5 transition-colors whitespace-nowrap"
                  >
                    <User className="w-3.5 h-3.5 text-amber-300" />
                    <span>{language === 'hi' ? 'मेरा प्रोफ़ाइल' : 'My Profile'}</span>
                  </button>
                </div>
              </>
            ) : (
              <>
                <div className="space-y-2.5">
                  <div className="flex items-center gap-2 text-xs font-bold text-amber-300">
                    <ShieldCheck className="w-4 h-4" />
                    <span>{language === 'hi' ? 'अभ्यर्थी प्रवेश द्वार' : 'Fast +91 Mobile OTP Access'}</span>
                  </div>
                  <h2 className="text-lg font-bold text-white leading-snug">
                    {language === 'hi'
                      ? 'सभी 6,650+ प्रश्न व जॉब अलर्ट अनलॉक करें'
                      : 'Unlock 6,650+ MCQs & Job Alerts'}
                  </h2>
                  <p className="text-xs text-slate-300 leading-relaxed">
                    {language === 'hi'
                      ? 'मोबाइल या ईमेल OTP से लॉगिन कर फुल मॉक टेस्ट व PDF स्कोर कार्ड प्राप्त करें।'
                      : 'Sign in with Mobile or Email OTP for timed mock tests, bookmarks, and PDF score cards.'}
                  </p>
                </div>

                <div className="pt-3 border-t border-white/15 flex items-center justify-between gap-3 text-xs text-slate-200">
                  <span>{language === 'hi' ? 'सरल द्विभाषी मोबाइल पोर्टल' : 'Fast 3G/4G Bilingual UI'}</span>
                  <button
                    type="button"
                    onClick={handleInstallApp}
                    className="font-bold text-amber-300 hover:underline flex items-center gap-1 whitespace-nowrap shrink-0"
                  >
                    <Smartphone className="w-3.5 h-3.5" />
                    <span>Android App</span>
                  </button>
                </div>
              </>
            )}
          </div>
        </div>

        {/* Clean 4-Column Institutional Key Metrics Bar */}
        <div className="relative grid grid-cols-2 lg:grid-cols-4 gap-4 pt-5 border-t border-white/15 tabular-nums">
          <div>
            <p className="text-xl sm:text-2xl font-extrabold text-white">6,650+</p>
            <p className="text-xs text-slate-300">
              {language === 'hi' ? 'द्विभाषी बहुविकल्पीय प्रश्न' : 'Bilingual Solved MCQs'}
            </p>
          </div>
          <div>
            <p className="text-xl sm:text-2xl font-extrabold text-white">6</p>
            <p className="text-xs text-slate-300">
              {language === 'hi' ? 'प्रमुख शिक्षक भर्ती परीक्षाएं' : 'Major Teaching Exam Tracks'}
            </p>
          </div>
          <div>
            <p className="text-xl sm:text-2xl font-extrabold text-white">2013–2026</p>
            <p className="text-xs text-slate-300">
              {language === 'hi' ? 'वर्षवार प्रश्न पत्र संग्रह' : 'Year-wise Archive Coverage'}
            </p>
          </div>
          <a
            href="/govt-jobs"
            onClick={(e) => {
              e.preventDefault();
              onNavigate('govt-jobs');
            }}
            className="text-left group cursor-pointer focus:outline-none block"
          >
            <p className="text-xl sm:text-2xl font-extrabold text-amber-300 group-hover:text-amber-200 flex items-center gap-1.5 transition-colors">
              <span>7+</span>
              <ArrowRight className="w-4 h-4 opacity-80 group-hover:translate-x-0.5 transition-transform" />
            </p>
            <p className="text-xs text-slate-300 group-hover:text-white transition-colors">
              {language === 'hi' ? 'आधिकारिक भर्ती पोर्टल्स' : 'Official Govt Job Portals'}
            </p>
          </a>
        </div>
      </section>

      {/* CATEGORY CHIPS & FEATURED SERVICES GRID */}
      <section className="space-y-5">
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3">
          <div>
            <span className="text-xs font-bold uppercase tracking-wider text-tm-accent">
              {language === 'hi' ? 'टेस्ट सीरीज़ और प्रश्न बैंक' : 'Curated Practice Series'}
            </span>
            <h2 className="text-xl sm:text-2xl font-extrabold text-tm-text tracking-tight">
              {language === 'hi' ? 'प्रमुख परीक्षा पैक एवं मॉक टेस्ट' : 'Featured Exam Packs'}
            </h2>
          </div>

          {/* Instant Category Filter Tabs */}
          <div className="flex flex-wrap items-center gap-2">
            {categoryChips.map((chip) => {
              const active = selectedCategory === chip.id;
              return (
                <button
                  key={chip.id}
                  type="button"
                  onClick={() => handleSelectCategory(chip.id)}
                  className={`px-3.5 py-2 rounded-xl text-xs font-bold border transition-all whitespace-nowrap ${
                    active
                      ? 'bg-tm-accent text-tm-accent-fg border-tm-accent shadow-sm'
                      : 'bg-tm-surface hover:bg-tm-surface-alt text-tm-text-soft border-tm-border'
                  }`}
                >
                  {language === 'hi' ? chip.labelHi : chip.labelEn}
                </button>
              );
            })}
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-5">
          {filteredServices.map((item) => (
            <div
              key={item.id}
              className="bg-tm-surface rounded-2xl border border-tm-border hover:border-tm-accent/45 shadow-sm hover:shadow-lg hover:-translate-y-0.5 transition-all duration-200 overflow-hidden flex flex-col justify-between group"
            >
              <div>
                <div className="aspect-[4/3] w-full overflow-hidden bg-tm-surface-alt">
                  <img
                    src={item.image}
                    alt={language === 'hi' ? item.titleHi : item.titleEn}
                    referrerPolicy="no-referrer"
                    loading="lazy"
                    decoding="async"
                    className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300"
                  />
                </div>
                <div className="p-4 space-y-2">
                  <div className="flex items-center justify-between gap-2 text-xs">
                    <span className="inline-flex items-center gap-1 font-bold text-amber-700 dark:text-amber-400">
                      <Star className="w-3.5 h-3.5 fill-amber-400 text-amber-500" />
                      <span className="tabular-nums">{item.rating}</span>
                      <span className="text-tm-text-muted font-medium tabular-nums">({item.reviewsCount})</span>
                    </span>
                    <span
                      className={`font-extrabold tabular-nums ${
                        item.isProPack ? 'text-tm-accent' : 'text-emerald-700 dark:text-emerald-400'
                      }`}
                    >
                      {item.priceLabel}
                    </span>
                  </div>

                  <h3 className="text-base font-bold text-tm-text leading-snug group-hover:text-tm-accent transition-colors">
                    {language === 'hi' ? item.titleHi : item.titleEn}
                  </h3>
                  <p className="text-xs text-tm-text-soft leading-relaxed line-clamp-2">
                    {language === 'hi' ? item.subtitleHi : item.subtitleEn}
                  </p>
                </div>
              </div>

              <div className="px-4 pb-4 pt-1">
                <button
                  type="button"
                  onClick={() => handleQuickStart(item.exam, item.paper)}
                  className="w-full py-2.5 px-4 rounded-xl bg-tm-accent hover:bg-tm-accent-hover text-tm-accent-fg font-bold text-xs sm:text-sm flex items-center justify-center gap-1.5 transition-colors"
                >
                  <span>{language === 'hi' ? item.ctaHi : item.ctaEn}</span>
                  <ArrowRight className="w-4 h-4" />
                </button>
              </div>
            </div>
          ))}
        </div>
      </section>

      {/* FREE 5-QUESTION INSTANT DEMO QUIZ (Pre-login frictionless trial) */}
      <Suspense fallback={null}>
        <SampleDemoQuiz
          isAuthorizedForTests={isAuthorizedForTests}
          onOpenAuth={onOpenAuth}
          onNavigateExams={() => onNavigate('exams')}
        />
      </Suspense>

      {/* QUICK EXAM LAUNCH TILES (Shown after login) */}
      {isAuthorizedForTests && (
        <section className="space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-2">
            <h2 className="text-xl sm:text-2xl font-extrabold text-tm-text tracking-tight">
              {language === 'hi' ? 'त्वरित परीक्षा अभ्यास' : 'Quick Exam Launch'}
            </h2>
            <button
              type="button"
              onClick={() => onNavigate('exams')}
              className="text-xs sm:text-sm font-bold text-tm-accent hover:underline flex items-center gap-1 self-start sm:self-auto"
            >
              <span>{language === 'hi' ? 'सभी वर्ष व विषय देखें' : 'View All Years & Subjects'}</span>
              <ArrowRight className="w-4 h-4" />
            </button>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
            {quickExamTracks.map((track) => (
              <button
                key={track.exam}
                type="button"
                onClick={() => handleQuickStart(track.exam, track.paper)}
                className="text-left bg-tm-surface hover:bg-tm-surface-alt p-5 rounded-2xl border border-tm-border hover:border-tm-accent shadow-sm hover:shadow-lg hover:-translate-y-0.5 transition-all duration-200 space-y-2.5 group flex flex-col justify-between"
              >
                <div className="space-y-2">
                  <div className="flex items-center gap-2 text-xs text-tm-text-muted tabular-nums">
                    <span className="font-semibold text-tm-accent">{track.levelLabel}</span>
                    <span aria-hidden="true">·</span>
                    <span>{track.metaTag}</span>
                  </div>
                  <h3 className="text-lg font-bold text-tm-text group-hover:text-tm-accent transition-colors">
                    {track.title}
                  </h3>
                  <p className="text-xs text-tm-text-soft leading-relaxed">{track.description}</p>
                </div>

                <div className="flex items-center gap-1.5 text-xs font-bold text-tm-accent pt-2 border-t border-tm-border/60 w-full">
                  <span>{t('practiceNow')}</span>
                  <ArrowRight className="w-3.5 h-3.5 group-hover:translate-x-1 transition-transform" />
                </div>
              </button>
            ))}
          </div>
        </section>
      )}

      {/* WHY CHOOSE US */}
      <section className="bg-tm-surface p-6 sm:p-8 rounded-2xl border border-tm-border shadow-sm space-y-6">
        <div className="space-y-1 max-w-xl">
          <span className="text-xs font-bold uppercase tracking-wider text-tm-accent">
            {language === 'hi' ? 'क्यों चुनें TET MASTER' : 'Why Choose Us'}
          </span>
          <h2 className="text-xl sm:text-2xl font-extrabold text-tm-text tracking-tight">
            {language === 'hi' ? 'गंभीर शिक्षक भर्ती तैयारी के लिए निर्मित' : 'Built for High-Score Exam Readiness'}
          </h2>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-4 pt-1">
          <div className="bg-tm-bg border border-tm-border rounded-2xl p-5 space-y-2.5">
            <div className="w-10 h-10 rounded-xl bg-tm-accent/10 flex items-center justify-center">
              <Globe className="w-5 h-5 text-tm-accent shrink-0" />
            </div>
            <h3 className="text-tm-text font-bold text-sm">
              {language === 'hi' ? '100% द्विभाषी (हिंदी + English)' : 'Full Bilingual Experience'}
            </h3>
            <p className="text-xs text-tm-text-soft leading-relaxed">
              {language === 'hi'
                ? 'हर प्रश्न, विकल्प व व्याख्या हिंदी और अंग्रेजी दोनों में तुरंत बदलें।'
                : 'Switch seamlessly between Hindi and English across every question and explanation.'}
            </p>
          </div>

          <div className="bg-tm-bg border border-tm-border rounded-2xl p-5 space-y-2.5">
            <div className="w-10 h-10 rounded-xl bg-emerald-500/10 flex items-center justify-center">
              <BookOpen className="w-5 h-5 text-emerald-600 dark:text-emerald-400 shrink-0" />
            </div>
            <h3 className="text-tm-text font-bold text-sm">
              {language === 'hi' ? 'विस्तृत व्याख्या सहित अध्ययन' : 'Verified Pedagogical Solutions'}
            </h3>
            <p className="text-xs text-tm-text-soft leading-relaxed">
              {language === 'hi'
                ? '2013–2026 परीक्षा प्रश्नों के साथ सटीक व्याख्या और बुकमार्क सुविधा।'
                : '2013–2026 exam papers with concept explanations and instant bookmarking.'}
            </p>
          </div>

          <div className="bg-tm-bg border border-tm-border rounded-2xl p-5 space-y-2.5">
            <div className="w-10 h-10 rounded-xl bg-amber-500/10 flex items-center justify-center">
              <Award className="w-5 h-5 text-amber-600 dark:text-amber-400 shrink-0" />
            </div>
            <h3 className="text-tm-text font-bold text-sm">
              {language === 'hi' ? 'प्रमाण पत्र व स्कोर कार्ड' : 'Verified Score Cards & PDF'}
            </h3>
            <p className="text-xs text-tm-text-soft leading-relaxed">
              {language === 'hi'
                ? 'उत्तीर्ण स्थिति, प्रमाण पत्र संख्या, PDF डाउनलोड और प्रगति विश्लेषण।'
                : 'Qualification status, certificate IDs, PDF reports, and subject analytics.'}
            </p>
          </div>
        </div>
      </section>

      {/* MEMBERSHIP PLANS (FREE VS PRO LIVE TIERS) */}
      <section aria-labelledby="home-plans-heading" className="space-y-5">
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3">
          <div className="space-y-1 max-w-2xl">
            <span className="text-xs font-extrabold uppercase tracking-wider text-tm-accent inline-flex items-center gap-1.5">
              <Crown className="w-3.5 h-3.5 text-amber-500" />
              <span>
                {language === 'hi'
                  ? 'पारदर्शी मेंबरशिप प्लान्स'
                  : 'Transparent Membership Plans'}
              </span>
            </span>
            <h2
              id="home-plans-heading"
              className="text-xl sm:text-2xl font-extrabold text-tm-text tracking-tight"
            >
              {language === 'hi'
                ? 'निःशुल्क अभ्यास या PRO अनलिमिटेड पास चुनें'
                : 'Start Free Forever or Unlock Full PRO Exam Access'}
            </h2>
            <p className="text-xs sm:text-sm text-tm-text-soft leading-relaxed">
              {language === 'hi'
                ? 'UPTET, CTET, Super TET और UP TGT/PGT के लिए सभी सक्रिय प्लान्स — एडमिन-सत्यापित UPI एवं बैंक ट्रांसफर सपोर्ट के साथ।'
                : 'Compare Free Aspirant access with live PRO Unlimited passes featuring instant UPI & bank verification.'}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2 text-xs text-tm-text-soft">
            {paymentSettings.enableUpi && (
              <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-tm-surface border border-tm-border font-semibold">
                <QrCode className="w-3.5 h-3.5 text-tm-accent" />
                <span>{language === 'hi' ? 'UPI / QR सत्यापन' : 'UPI / QR Verified'}</span>
              </span>
            )}
            {paymentSettings.enableBankTransfer && (
              <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-tm-surface border border-tm-border font-semibold">
                <Landmark className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400" />
                <span>{language === 'hi' ? 'IMPS / NEFT उपलब्ध' : 'IMPS / NEFT'}</span>
              </span>
            )}
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4 items-stretch">
          {/* Free Tier Card */}
          <article className="bg-tm-surface border border-tm-border rounded-2xl p-5 flex flex-col justify-between space-y-5 shadow-sm">
            <div className="space-y-4">
              <div className="flex items-start justify-between gap-2">
                <div>
                  <span className="text-[11px] font-bold uppercase tracking-wider text-tm-text-muted">
                    {language === 'hi' ? 'आधारभूत प्लान' : 'Starter Access'}
                  </span>
                  <h3 className="text-lg font-extrabold text-tm-text">
                    {language === 'hi' ? 'फ्री अभ्यर्थी प्लान' : 'Free Aspirant Plan'}
                  </h3>
                </div>
                <span className="px-2 py-0.5 rounded-full text-[11px] font-bold bg-emerald-500/10 text-emerald-700 dark:text-emerald-300 border border-emerald-500/25">
                  {language === 'hi' ? 'निःशुल्क' : 'Free'}
                </span>
              </div>

              <div className="flex items-baseline gap-1.5">
                <span className="text-3xl font-extrabold text-tm-text tabular-nums">₹0</span>
                <span className="text-xs text-tm-text-muted font-semibold">
                  / {language === 'hi' ? 'हमेशा मुफ्त' : 'Forever Free'}
                </span>
              </div>

              <ul className="space-y-2 text-xs text-tm-text-soft border-t border-tm-border/70 pt-3">
                {[
                  language === 'hi'
                    ? '5-प्रश्न त्वरित डेमो और विषयवार बेसिक अभ्यास'
                    : '5-Q instant demo & core topic practice sets',
                  language === 'hi'
                    ? '100% द्विभाषी (हिंदी व English) इंटरफ़ेस'
                    : 'Full bilingual Hindi & English quiz switching',
                  language === 'hi'
                    ? 'नवीनतम सरकारी जॉब्स व परीक्षा सिलेबस गाइड'
                    : 'Official Govt Jobs feed, syllabus & exam cut-offs',
                  language === 'hi'
                    ? 'साप्ताहिक अखिल भारतीय लीडरबोर्ड रैंकिंग'
                    : 'All-India weekly & monthly leaderboard rank',
                ].map((feature) => (
                  <li key={feature} className="flex items-start gap-2">
                    <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400 shrink-0 mt-0.5" />
                    <span>{feature}</span>
                  </li>
                ))}
              </ul>
            </div>

            <button
              type="button"
              onClick={() =>
                isAuthorizedForTests
                  ? onNavigate('exams')
                  : onOpenAuth
                    ? onOpenAuth('register')
                    : onNavigate('exams')
              }
              className="w-full py-2.5 px-4 rounded-xl bg-tm-bg hover:bg-tm-surface-alt border border-tm-border text-tm-text font-bold text-xs sm:text-sm inline-flex items-center justify-center gap-1.5 transition-colors"
            >
              <span>
                {isAuthorizedForTests
                  ? language === 'hi'
                    ? 'निःशुल्क टेस्ट खोलें'
                    : 'Open Free Tests'
                  : language === 'hi'
                    ? 'निःशुल्क खाता बनाएं'
                    : 'Start Free Now'}
              </span>
              <ArrowRight className="w-4 h-4" />
            </button>
          </article>

          {/* Dynamic Admin-Configured PRO Plans */}
          {enabledPlans.map((plan) => {
            const isPopular = Boolean(plan.badge) || plan.id === 'annual';
            const savingsPct =
              plan.originalAmount > plan.amount
                ? Math.round(((plan.originalAmount - plan.amount) / plan.originalAmount) * 100)
                : 0;
            const isCurrentUserPlan = isPro && currentUser?.planId === plan.id;

            return (
              <article
                key={plan.id}
                className={`rounded-2xl p-5 flex flex-col justify-between space-y-5 shadow-sm border transition-all ${
                  isPopular
                    ? 'bg-tm-surface border-amber-400/80 ring-2 ring-amber-400/20 shadow-md'
                    : 'bg-tm-surface border-tm-border'
                }`}
              >
                <div className="space-y-4">
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <span className="text-[11px] font-bold uppercase tracking-wider text-amber-600 dark:text-amber-400">
                        {language === 'hi' ? plan.durationHi : plan.durationEn}
                      </span>
                      <h3 className="text-lg font-extrabold text-tm-text leading-snug">
                        {language === 'hi' ? plan.titleHi : plan.titleEn}
                      </h3>
                    </div>
                    {(plan.badge || savingsPct > 0) && (
                      <span className="px-2 py-0.5 rounded-full text-[10px] font-extrabold bg-amber-400 text-slate-950 shrink-0 whitespace-nowrap">
                        {plan.badge || `${savingsPct}% OFF`}
                      </span>
                    )}
                  </div>

                  <div className="flex items-baseline gap-2 flex-wrap">
                    <span className="text-3xl font-extrabold text-tm-text tabular-nums">
                      ₹{plan.amount}
                    </span>
                    {plan.originalAmount > plan.amount && (
                      <span className="text-sm text-tm-text-muted line-through tabular-nums">
                        ₹{plan.originalAmount}
                      </span>
                    )}
                    {savingsPct > 0 && (
                      <span className="text-[11px] font-bold text-emerald-600 dark:text-emerald-400">
                        {language === 'hi' ? `${savingsPct}% बचत` : `Save ${savingsPct}%`}
                      </span>
                    )}
                  </div>

                  <ul className="space-y-2 text-xs text-tm-text-soft border-t border-tm-border/70 pt-3">
                    {[
                      language === 'hi'
                        ? 'सभी 6,650+ प्रश्न (UPTET, CTET, Super TET, TGT/PGT)'
                        : 'All 6,650+ MCQs (UPTET, CTET, Super TET & TGT/PGT)',
                      language === 'hi'
                        ? 'पूर्ण 150-MCQ टाइमर CBT मॉक टेस्ट व PYQ आर्काइव'
                        : 'Full 150-MCQ timed CBT mocks & 2013–2026 PYQ archive',
                      language === 'hi'
                        ? 'AI शिक्षक कॉन्सेप्ट वीडियो व वॉइस व्याख्या स्टूडियो'
                        : 'AI Concept Video & Teacher Voice explanation studio',
                      language === 'hi'
                        ? 'प्रिंटेबल PDF स्कोर कार्ड, मिस्टेक नोटबुक और क्लाउड सिंक'
                        : 'Printable PDF score cards, Mistake Notebook & cloud sync',
                    ].map((feature) => (
                      <li key={feature} className="flex items-start gap-2">
                        <CheckCircle2 className="w-3.5 h-3.5 text-amber-500 shrink-0 mt-0.5" />
                        <span>{feature}</span>
                      </li>
                    ))}
                  </ul>
                </div>

                <button
                  type="button"
                  onClick={() => {
                    if (onOpenUpgrade) {
                      onOpenUpgrade();
                    } else if (onOpenAuth) {
                      onOpenAuth('login');
                    }
                  }}
                  className={`w-full py-2.5 px-4 rounded-xl font-extrabold text-xs sm:text-sm inline-flex items-center justify-center gap-1.5 transition-colors ${
                    isCurrentUserPlan
                      ? 'bg-emerald-600 hover:bg-emerald-500 text-white'
                      : isPopular
                        ? 'bg-amber-400 hover:bg-amber-300 text-slate-950 shadow-sm'
                        : 'bg-tm-accent hover:bg-tm-accent-hover text-white'
                  }`}
                >
                  <Crown className="w-4 h-4" />
                  <span>
                    {isCurrentUserPlan
                      ? language === 'hi'
                        ? 'सक्रिय PRO प्लान'
                        : 'Active PRO Plan'
                      : isPro
                        ? language === 'hi'
                          ? 'प्लान विवरण देखें'
                          : 'View / Manage PRO'
                        : language === 'hi'
                          ? `₹${plan.amount} में अनलॉक करें`
                          : `Unlock for ₹${plan.amount}`}
                  </span>
                </button>
              </article>
            );
          })}
        </div>

        <div className="bg-tm-surface-alt/60 border border-tm-border rounded-2xl px-4 py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs text-tm-text-soft">
          <div className="flex items-center gap-2">
            <ShieldCheck className="w-4 h-4 text-emerald-600 dark:text-emerald-400 shrink-0" />
            <span>
              {language === 'hi'
                ? 'सुरक्षित भुगतान सत्यापन: UPI UTR / स्क्रीनशॉट अपलोड करें और एडमिन अनुमोदन के बाद तुरंत PRO एक्टिवेशन पाएं।'
                : 'Verified Activation: Submit your UPI UTR or payment receipt for fast admin verification and instant PRO activation.'}
            </span>
          </div>
          {paymentSettings.enableUpi && paymentSettings.upiId && (
            <span className="font-mono text-[11px] font-bold text-tm-text shrink-0">
              UPI: {paymentSettings.upiId}
            </span>
          )}
        </div>
      </section>

      {/* SEO EXAM PATTERN & QUALIFYING SPECIFICATIONS */}
      <section aria-labelledby="exam-pattern-heading" className="space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-2">
          <div>
            <span className="text-xs font-bold uppercase tracking-wider text-tm-accent">
              {language === 'hi' ? 'परीक्षा पैटर्न और उत्तीर्णांक मानदंड' : 'Official Exam Blueprint'}
            </span>
            <h2 id="exam-pattern-heading" className="text-xl sm:text-2xl font-extrabold text-tm-text tracking-tight">
              {language === 'hi'
                ? 'UPTET, CTET, Super TET एवं TGT/PGT परीक्षा संरचना'
                : 'Exam Pattern, Duration & Qualifying Criteria'}
            </h2>
          </div>
          <div className="flex flex-wrap items-center gap-4 self-start sm:self-auto">
            <a
              href="/syllabus"
              onClick={(e) => {
                e.preventDefault();
                onNavigate('syllabus');
              }}
              className="text-xs sm:text-sm font-bold text-tm-accent hover:underline flex items-center gap-1 whitespace-nowrap"
            >
              <span>{language === 'hi' ? 'संपूर्ण सिलेबस देखें' : 'View Full Syllabus'}</span>
              <ArrowRight className="w-4 h-4" />
            </a>
            <a
              href="/exam-guides"
              onClick={(e) => {
                e.preventDefault();
                onNavigate('exam-guides');
              }}
              className="text-xs sm:text-sm font-bold text-tm-accent hover:underline flex items-center gap-1 whitespace-nowrap"
            >
              <span>{language === 'hi' ? 'कट-ऑफ व हल प्रश्न' : 'Cut-Offs & Samples'}</span>
              <ArrowRight className="w-4 h-4" />
            </a>
            <a
              href="/papers"
              onClick={(e) => {
                e.preventDefault();
                onNavigate('papers');
              }}
              className="text-xs sm:text-sm font-bold text-tm-text-soft hover:text-tm-accent hover:underline flex items-center gap-1 whitespace-nowrap"
            >
              <span>{language === 'hi' ? 'गत वर्ष के पेपर (2013–2026)' : '2013–2026 Papers'}</span>
              <ArrowRight className="w-4 h-4" />
            </a>
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          {[
            {
              exam: 'UPTET' as ExamType,
              title: 'UPTET (Paper 1 & 2)',
              questions: '150 MCQs · 150 Marks',
              duration: '150 Mins · No Negative Marking',
              qualifying: language === 'hi' ? 'सामान्य: 90 (60%) · आरक्षित: 82 (55%)' : 'Gen: 90 (60%) · Res: 82 (55%)',
              subjects: 'CDP, Hindi, Eng/Sanskrit, Maths & EVS / SST-Science',
            },
            {
              exam: 'CTET' as ExamType,
              title: 'CTET (CBSE Central)',
              questions: '150 MCQs · 150 Marks',
              duration: '150 Mins · Lifetime Validity',
              qualifying: language === 'hi' ? 'सामान्य: 90+ · OBC/SC/ST: 82+' : 'Gen: 90+ · OBC/SC/ST: 82+',
              subjects: 'Pedagogy-focused NCERT, Language I & II, Maths, EVS/Sci',
            },
            {
              exam: 'SUPER_TET_PRT' as ExamType,
              title: 'Super TET (PRT & Jr)',
              questions: '150 MCQs · 150 Marks',
              duration: '150 Mins · State Merit Exam',
              qualifying: language === 'hi' ? 'सामान्य: 97 (65%) · आरक्षित: 90 (60%)' : 'Gen: 97 (65%) · Res: 90 (60%)',
              subjects: 'GK & Current Affairs, Teaching Skills, Science, Maths, IT',
            },
            {
              exam: 'TGT' as ExamType,
              title: 'UP TGT & PGT',
              questions: '125 MCQs · 500 / 425 Marks',
              duration: '120 Mins · Subject Specialist',
              qualifying: language === 'hi' ? 'विभागवार कट-ऑफ मेरिट सूची' : 'Subject-wise Merit Cut-off',
              subjects: 'Hindi Sahitya, English, Maths, Physics, Chem, Bio, SST',
            },
          ].map((spec) => (
            <article
              key={spec.title}
              className="bg-tm-surface border border-tm-border rounded-2xl p-4 sm:p-5 flex flex-col justify-between space-y-3 shadow-sm"
            >
              <div className="space-y-2">
                <h3 className="text-base font-bold text-tm-text">{spec.title}</h3>
                <dl className="space-y-1.5 text-xs tabular-nums">
                  <div className="flex items-center gap-1.5 text-tm-text-soft font-semibold">
                    <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400 shrink-0" />
                    <dt className="sr-only">Format</dt>
                    <dd>{spec.questions}</dd>
                  </div>
                  <div>
                    <dt className="sr-only">Duration</dt>
                    <dd className="text-tm-text-muted">{spec.duration}</dd>
                  </div>
                  <div>
                    <dt className="sr-only">Qualifying Criteria</dt>
                    <dd className="text-tm-accent font-bold pt-0.5">{spec.qualifying}</dd>
                  </div>
                </dl>
                <p className="text-[11px] text-tm-text-soft leading-relaxed pt-1 border-t border-tm-border/60">
                  {spec.subjects}
                </p>
              </div>
              <button
                type="button"
                onClick={() => handleQuickStart(spec.exam, 'Paper 1')}
                className="text-xs font-bold text-tm-accent hover:underline flex items-center gap-1 self-start whitespace-nowrap"
              >
                <span>{language === 'hi' ? 'अभ्यास शुरू करें' : 'Attempt Mock Test'}</span>
                <ArrowRight className="w-3.5 h-3.5" />
              </button>
            </article>
          ))}
        </div>
      </section>

      {/* STUDENT TESTIMONIALS */}
      <section className="space-y-4">
        <div>
          <span className="text-xs font-bold uppercase tracking-wider text-tm-accent">
            {language === 'hi' ? 'सफल अभ्यर्थियों के अनुभव' : 'Aspirant Stories'}
          </span>
          <h2 className="text-xl sm:text-2xl font-extrabold text-tm-text tracking-tight">
            {language === 'hi' ? 'हजारों भावी शिक्षकों का भरोसा' : 'Trusted by Teaching Aspirants Across UP & India'}
          </h2>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          {testimonials.map((review) => (
            <div
              key={review.name}
              className="bg-tm-surface border border-tm-border rounded-2xl p-5 space-y-3 shadow-sm flex flex-col justify-between"
            >
              <div className="space-y-2.5">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-0.5 text-amber-500">
                    {[1, 2, 3, 4, 5].map((s) => (
                      <Star key={s} className="w-3.5 h-3.5 fill-amber-400" />
                    ))}
                  </div>
                  <Quote className="w-4 h-4 text-tm-text-muted/40" />
                </div>
                <p className="text-xs sm:text-sm text-tm-text-soft leading-relaxed">
                  “{language === 'hi' ? review.quoteHi : review.quoteEn}”
                </p>
              </div>
              <div className="pt-2 border-t border-tm-border/60 flex items-center justify-between gap-2 text-xs">
                <div className="flex items-center gap-2 min-w-0">
                  <CircularAvatar
                    alt={review.name}
                    fallbackText={review.name}
                    size="sm"
                    ringTone="accent"
                    className="!p-0.5"
                  />
                  <div className="min-w-0">
                    <p className="font-bold text-tm-text truncate">{review.name}</p>
                    <p className="text-[11px] text-tm-text-muted truncate">{review.city}</p>
                  </div>
                </div>
                <span className="font-bold text-tm-accent whitespace-nowrap shrink-0">{review.exam}</span>
              </div>
            </div>
          ))}
        </div>
      </section>

      {/* OFFICIAL YOUTUBE DAILY AUTO AI VIDEO CONNECT */}
      <section
        aria-labelledby="youtube-ai-channel-heading"
        className="bg-gradient-to-br from-rose-950/90 via-slate-900 to-slate-950 text-white border border-rose-500/30 rounded-3xl p-5 sm:p-7 shadow-lg overflow-hidden relative"
      >
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-5">
          <div className="space-y-2.5 max-w-2xl">
            <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-rose-500/20 border border-rose-400/35 text-rose-200 text-xs font-extrabold">
              <Youtube className="w-4 h-4 text-rose-400" />
              <span>@Aarav_IT_Solutions_officials</span>
              <span aria-hidden="true">·</span>
              <span className="inline-flex items-center gap-1 text-amber-300">
                <Sparkles className="w-3 h-3" />
                {language === 'hi' ? 'दैनिक ऑटो AI वीडियो' : 'Daily Auto AI Videos'}
              </span>
            </div>

            <h2
              id="youtube-ai-channel-heading"
              className="text-xl sm:text-2xl font-extrabold tracking-tight text-white"
            >
              {language === 'hi'
                ? 'हमारे आधिकारिक YouTube चैनल से जुड़ें — रोज़ाना नए ऑटो AI वीडियो!'
                : 'Connect on YouTube — Daily Automated AI Videos for Your Exam Prep!'}
            </h2>

            <p className="text-xs sm:text-sm text-slate-200/90 leading-relaxed">
              {language === 'hi'
                ? 'Aarav IT Solutions Officials चैनल पर TET MASTER वेबसाइट से जुड़े ऑटो AI-आधारित शिक्षण वीडियो प्रतिदिन (2–3 वीडियो/दिन) अपलोड किए जाते हैं — जिनमें UPTET, CTET, Super TET के महत्वपूर्ण MCQ, PYQ हल और नई सरकारी नौकरी अलर्ट शामिल हैं।'
                : 'On @Aarav_IT_Solutions_officials, 2–3 automated AI-powered educational videos tied directly to TET MASTER are posted daily — covering UPTET, CTET, Super TET MCQs, PYQ breakdowns, and verified govt job updates.'}
            </p>

            {recentYouTubeVideos.length > 0 && (
              <div className="flex flex-wrap items-center gap-2 pt-1">
                {recentYouTubeVideos.map((vid) => (
                  <a
                    key={vid.id || vid.youtubeUrl}
                    href={vid.youtubeUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-white/10 hover:bg-white/20 border border-white/15 text-xs font-bold text-white transition-colors max-w-xs"
                  >
                    <Youtube className="w-3.5 h-3.5 text-rose-400 shrink-0" />
                    <span className="truncate">{vid.title}</span>
                    <ExternalLink className="w-3 h-3 shrink-0 opacity-75" />
                  </a>
                ))}
              </div>
            )}
          </div>

          <div className="flex flex-wrap items-center gap-3 shrink-0">
            <a
              href={
                youtubeChannel?.url ||
                'https://www.youtube.com/@Aarav_IT_Solutions_officials?sub_confirmation=1'
              }
              target="_blank"
              rel="noopener noreferrer"
              className="px-5 py-3 rounded-xl bg-[#FF0000] hover:bg-red-500 text-white font-extrabold text-xs sm:text-sm inline-flex items-center gap-2 shadow-md transition-colors whitespace-nowrap"
            >
              <Youtube className="w-4 h-4" />
              <span>
                {language === 'hi'
                  ? 'YouTube पर सब्सक्राइब करें'
                  : 'Subscribe on YouTube'}
              </span>
              <ExternalLink className="w-3.5 h-3.5" />
            </a>

            <button
              type="button"
              onClick={() => onNavigate('ai-video')}
              className="px-4 py-3 rounded-xl bg-white/10 hover:bg-white/15 border border-white/20 text-white font-bold text-xs sm:text-sm inline-flex items-center gap-2 transition-colors whitespace-nowrap"
            >
              <Video className="w-4 h-4 text-amber-300" />
              <span>
                {language === 'hi'
                  ? 'AI वीडियो स्टूडियो खोलें'
                  : 'Try AI Video Studio'}
              </span>
            </button>
          </div>
        </div>
      </section>

      {/* SOCIAL CHANNELS & SHARE HUB & FAQ */}
      <Suspense fallback={null}>
        <MarketingGrowthHub
          onOpenUpgrade={onOpenUpgrade}
          onOpenDownloadApp={onOpenDownloadApp}
        />

        <FAQSection
          onNavigateContact={() => onNavigate('contact')}
          onNavigateExams={() => onNavigate('exams')}
          onOpenUpgrade={onOpenUpgrade}
        />
      </Suspense>
    </div>
  );
};

import React, { Suspense, lazy, useState, useEffect } from 'react';
import { LanguageProvider, useLanguage } from './context/LanguageContext';
import { AuthProvider, useAuth } from './context/AuthContext';
import { Header } from './components/Header';
import { BottomNav } from './components/BottomNav';
import { OfflineIndicator } from './components/OfflineIndicator';
import { ToastProvider } from './components/ToastContext';
import type { GovtJobsPreset } from './components/GovtJobsFeed';
import { ExamFilter, Question, ScoreCard } from './types';
import { getQuestionBank, getUserScoreCards } from './firebase/db';
import { fetchAllNotifications, initializeFCM, onForegroundMessage } from './firebase/messaging';
import { CLOUD_UPDATED_EVENT } from './utils/cloudSync';
import { trackWebsiteVisit } from './utils/visitorTracker';
import { SavedQuizProgress } from './hooks/useQuizProgress';
import { getRouteForView, resolveViewFromUrl } from './config/sitemapRoutes';

const HomeView = lazy(() => import('./components/HomeView').then((m) => ({ default: m.HomeView })));
const SiteFooter = lazy(() => import('./components/SiteFooter').then((m) => ({ default: m.SiteFooter })));
const ScoreCardModal = lazy(() => import('./components/ScoreCardModal').then((m) => ({ default: m.ScoreCardModal })));
const SolutionsReviewModal = lazy(() => import('./components/SolutionsReviewModal').then((m) => ({ default: m.SolutionsReviewModal })));
const AuthModal = lazy(() => import('./components/AuthModal').then((m) => ({ default: m.AuthModal })));
const SettingsModal = lazy(() => import('./components/SettingsModal').then((m) => ({ default: m.SettingsModal })));
const DownloadAppModal = lazy(() => import('./components/DownloadAppModal').then((m) => ({ default: m.DownloadAppModal })));
const PaymentUpgradeModal = lazy(() => import('./components/PaymentUpgradeModal').then((m) => ({ default: m.PaymentUpgradeModal })));
const NotificationModal = lazy(() => import('./components/NotificationModal').then((m) => ({ default: m.NotificationModal })));
const FloatingSocialShare = lazy(() => import('./components/FloatingSocialShare').then((m) => ({ default: m.FloatingSocialShare })));
const PWAInstallPrompt = lazy(() => import('./components/PWAInstallPrompt').then((m) => ({ default: m.PWAInstallPrompt })));
const ExamSelector = lazy(() => import('./components/ExamSelector').then((m) => ({ default: m.ExamSelector })));
const QuizPlayer = lazy(() => import('./components/QuizPlayer').then((m) => ({ default: m.QuizPlayer })));
const AdminPanel = lazy(() => import('./components/AdminPanel').then((m) => ({ default: m.AdminPanel })));
const ProfileView = lazy(() => import('./components/ProfileView').then((m) => ({ default: m.ProfileView })));
const ScoreHistoryView = lazy(() => import('./components/ScoreHistoryView').then((m) => ({ default: m.ScoreHistoryView })));
const PreviousPapersView = lazy(() => import('./components/PreviousPapersView').then((m) => ({ default: m.PreviousPapersView })));
const StudentDashboard = lazy(() => import('./components/StudentDashboard').then((m) => ({ default: m.StudentDashboard })));
const AIStudioView = lazy(() => import('./components/AIStudioView').then((m) => ({ default: m.AIStudioView })));
const ExamCentersMapView = lazy(() => import('./components/ExamCentersMapView').then((m) => ({ default: m.ExamCentersMapView })));
const BookmarksPanel = lazy(() => import('./components/BookmarksPanel').then((m) => ({ default: m.BookmarksPanel })));
const LeaderboardView = lazy(() => import('./components/LeaderboardView').then((m) => ({ default: m.LeaderboardView })));
const GovtJobsFeed = lazy(() => import('./components/GovtJobsFeed').then((m) => ({ default: m.GovtJobsFeed })));
const SyllabusGuideView = lazy(() => import('./components/SyllabusGuideView').then((m) => ({ default: m.SyllabusGuideView })));
const ExamGuidesView = lazy(() => import('./components/ExamGuidesView').then((m) => ({ default: m.ExamGuidesView })));
const PrivacyPolicyView = lazy(() => import('./components/StaticPages').then((m) => ({ default: m.PrivacyPolicyView })));
const TermsConditionsView = lazy(() => import('./components/StaticPages').then((m) => ({ default: m.TermsConditionsView })));
const ContactUsView = lazy(() => import('./components/StaticPages').then((m) => ({ default: m.ContactUsView })));
const AboutUsView = lazy(() => import('./components/StaticPages').then((m) => ({ default: m.AboutUsView })));
const SupportTicketsView = lazy(() => import('./components/SupportTicketsView').then((m) => ({ default: m.SupportTicketsView })));

const PUBLIC_VIEWS = new Set(['home', 'leaderboard', 'syllabus', 'exam-guides', 'privacy', 'terms', 'contact', 'about']);

function resolvePublicViewFromLocation(): string | null {
  if (typeof window === 'undefined') return null;
  return resolveViewFromUrl(window.location.pathname, window.location.hash);
}

function AppContent() {
  const { language } = useLanguage();
  const { currentUser, isAdmin, isAuthorizedForTests, isLoading: isAuthLoading, logoutCount } = useAuth();

  const [currentView, setCurrentView] = useState<string>(() => resolvePublicViewFromLocation() || 'home');
  const [allQuestions, setAllQuestions] = useState<Question[]>([]);
  
  // Modals state
  const [isAuthOpen, setIsAuthOpen] = useState(false);
  const [authInitialMode, setAuthInitialMode] = useState<'login' | 'register' | '2fa'>('login');
  const [authAlertNotice, setAuthAlertNotice] = useState<string | null>(null);
  const [isDownloadAppOpen, setIsDownloadAppOpen] = useState(false);
  const [isUpgradeOpen, setIsUpgradeOpen] = useState(false);
  const [isSettingsOpen, setIsSettingsOpen] = useState(false);
  const [isNotificationsOpen, setIsNotificationsOpen] = useState(false);
  const [unreadNotifsCount, setUnreadNotifsCount] = useState(0);
  const [activeScoreCard, setActiveScoreCard] = useState<ScoreCard | null>(null);
  const [latestScoreCard, setLatestScoreCard] = useState<ScoreCard | null>(null);
  const [isSolutionsOpen, setIsSolutionsOpen] = useState(false);
  const [jobsPreset, setJobsPreset] = useState<GovtJobsPreset | null>(null);

  // Active Quiz State
  const [activeQuizFilter, setActiveQuizFilter] = useState<ExamFilter | null>(null);
  const [activeQuizMode, setActiveQuizMode] = useState<'practice' | 'mock'>('practice');
  const [activeQuizQuestions, setActiveQuizQuestions] = useState<Question[]>([]);
  const [autoResumeQuiz, setAutoResumeQuiz] = useState(false);
  const [quotaExceeded, setQuotaExceeded] = useState(false);

  const isAuthorizedRef = React.useRef(isAuthorizedForTests);
  const viewerRef = React.useRef<{ uid?: string; email?: string; isAdmin?: boolean }>({
    uid: currentUser?.uid,
    email: currentUser?.email,
    isAdmin,
  });
  useEffect(() => {
    isAuthorizedRef.current = isAuthorizedForTests;
  }, [isAuthorizedForTests]);
  useEffect(() => {
    viewerRef.current = {
      uid: currentUser?.uid,
      email: currentUser?.email,
      isAdmin,
    };
  }, [currentUser?.uid, currentUser?.email, isAdmin]);

  useEffect(() => {
    const onQuotaExceeded = () => setQuotaExceeded(true);
    const onCloudUpdated = () => {
      if (isAuthorizedRef.current) {
        void loadQuestions();
      }
      void loadNotificationCount();
    };
    window.addEventListener('gmp-quota-exceeded', onQuotaExceeded);
    window.addEventListener(CLOUD_UPDATED_EVENT, onCloudUpdated);

    if (isAuthorizedRef.current) {
      void loadQuestions();
    }
    loadNotificationCount();
    initializeFCM();

    // Listen for foreground push messages
    onForegroundMessage(() => {
      loadNotificationCount();
    });

    const onLocationSync = () => {
      const target = resolvePublicViewFromLocation();
      if (target) {
        setCurrentView(target);
      }
    };
    window.addEventListener('hashchange', onLocationSync);
    window.addEventListener('popstate', onLocationSync);

    return () => {
      window.removeEventListener('gmp-quota-exceeded', onQuotaExceeded);
      window.removeEventListener(CLOUD_UPDATED_EVENT, onCloudUpdated);
      window.removeEventListener('hashchange', onLocationSync);
      window.removeEventListener('popstate', onLocationSync);
    };
  }, []);

  // Once user logs out, immediately reset quiz/modal state and move cleanly to Home page for Login / Registration
  useEffect(() => {
    if (logoutCount > 0) {
      setCurrentView('home');
      setActiveQuizFilter(null);
      setActiveQuizQuestions([]);
      setActiveScoreCard(null);
      setLatestScoreCard(null);
      setIsSolutionsOpen(false);
      setIsDownloadAppOpen(false);
      setIsUpgradeOpen(false);
      setIsSettingsOpen(false);
      setIsNotificationsOpen(false);
      setIsAuthOpen(false);
      setAuthInitialMode('login');
      setAuthAlertNotice(null);
      window.scrollTo({ top: 0, behavior: 'smooth' });
    }
  }, [logoutCount]);

  // Keep protected routes inaccessible when user is logged out or OTP unverified (after session restore completes)
  useEffect(() => {
    if (!isAuthLoading && !isAuthorizedForTests && !PUBLIC_VIEWS.has(currentView)) {
      setCurrentView('home');
    }
  }, [isAuthLoading, isAuthorizedForTests, currentView]);

  useEffect(() => {
    void loadNotificationCount();
    if (isAuthorizedForTests && allQuestions.length === 0) {
      void loadQuestions();
    }
  }, [isAuthorizedForTests, currentUser?.uid, currentUser?.email, isAdmin]);

  useEffect(() => {
    let active = true;
    const loadLatestScore = async () => {
      if (!isAuthorizedForTests || !currentUser?.uid) {
        if (active) setLatestScoreCard(null);
        return;
      }
      try {
        const cards = await getUserScoreCards(currentUser.uid);
        if (active) {
          setLatestScoreCard(cards[0] ?? null);
        }
      } catch {
        // Keep existing state safely
      }
    };

    void loadLatestScore();
    const onScoreSync = () => {
      void loadLatestScore();
    };
    window.addEventListener(CLOUD_UPDATED_EVENT, onScoreSync);
    return () => {
      active = false;
      window.removeEventListener(CLOUD_UPDATED_EVENT, onScoreSync);
    };
  }, [isAuthorizedForTests, currentUser?.uid]);

  const prevTrackedViewRef = React.useRef<string | null>(null);
  const prevTrackedUidRef = React.useRef<string | null>(null);
  useEffect(() => {
    const viewChanged = prevTrackedViewRef.current !== null && prevTrackedViewRef.current !== currentView;
    const isInitialLoad = prevTrackedViewRef.current === null;
    const uid = currentUser?.uid || null;
    const userIdentified = uid !== null && prevTrackedUidRef.current !== uid;

    if (isInitialLoad) {
      void trackWebsiteVisit({ view: currentView, user: currentUser, eventType: 'page_load' });
    } else if (viewChanged) {
      void trackWebsiteVisit({ view: currentView, user: currentUser, eventType: 'view_change' });
    } else if (userIdentified) {
      void trackWebsiteVisit({ view: currentView, user: currentUser, eventType: 'auth_identify' });
    }

    prevTrackedViewRef.current = currentView;
    prevTrackedUidRef.current = uid;
  }, [currentView, currentUser]);

  const loadNotificationCount = async () => {
    try {
      const notifs = await fetchAllNotifications(viewerRef.current);
      const visible = isAuthorizedRef.current
        ? notifs
        : notifs.filter((n) => n.type !== 'govt_job');
      const unread = visible.filter(n => !n.read).length;
      setUnreadNotifsCount(unread);
    } catch (e) {
      console.warn('Error loading notification count:', e);
    }
  };

  const loadQuestions = async () => {
    const qs = await getQuestionBank();
    setAllQuestions(qs);
  };

  const openAuthModal = (mode: 'login' | 'register' | '2fa' = 'login', notice: string | null = null) => {
    setAuthInitialMode(mode);
    setAuthAlertNotice(notice);
    setIsAuthOpen(true);
  };

  const navigateWithGuard = (view: string) => {
    if (!isAuthorizedForTests && !PUBLIC_VIEWS.has(view)) {
      setCurrentView('home');
      openAuthModal(
        currentUser ? '2fa' : 'login',
        language === 'hi'
          ? '⚠️ आगे के पेज (परीक्षा, पिछले पेपर, स्कोर कार्ड व प्रोफ़ाइल) खोलने के लिए कृपया लॉगिन या नया पंजीकरण करके Email / Mobile OTP सत्यापित करें।'
          : '⚠️ Please complete Login or New Registration with Email / Mobile OTP verification to access exams, papers, score cards, and profile.'
      );
      window.scrollTo({ top: 0, behavior: 'smooth' });
      return;
    }

    setCurrentView(view);
    if (typeof window !== 'undefined') {
      const matchedRoute = getRouteForView(view);
      if (matchedRoute) {
        const targetPath = matchedRoute.path;
        if (window.location.pathname !== targetPath || window.location.hash) {
          window.history.pushState(null, '', targetPath);
        }
      }
    }
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  useEffect(() => {
    if (typeof window === 'undefined') return;
    document.documentElement.lang = language === 'hi' ? 'hi' : 'en';

    const activeRoute = getRouteForView(currentView);
    const resolvedTitle = activeRoute?.title || 'TET MASTER – UPTET, CTET & Super TET Mock Tests';
    const resolvedDescription =
      activeRoute?.description ||
      'Practice 6,650+ bilingual UPTET, CTET, Super TET & TGT/PGT MCQs (2013–2026) with timed mock tests, AI tutor & PDF score cards.';

    document.title = resolvedTitle;

    const upsertMeta = (attr: 'name' | 'property', key: string, content: string) => {
      let el = document.head.querySelector(`meta[${attr}="${key}"]`) as HTMLMetaElement | null;
      if (!el) {
        el = document.createElement('meta');
        el.setAttribute(attr, key);
        document.head.appendChild(el);
      }
      el.content = content;
    };

    const canonicalHref = `${window.location.origin}${window.location.pathname}`;
    let canonicalEl = document.querySelector('link[rel="canonical"]') as HTMLLinkElement | null;
    if (!canonicalEl) {
      canonicalEl = document.createElement('link');
      canonicalEl.rel = 'canonical';
      document.head.appendChild(canonicalEl);
    }
    canonicalEl.href = canonicalHref;

    (['hi-IN', 'en-IN', 'x-default'] as const).forEach((hreflang) => {
      let altEl = document.querySelector(
        `link[rel="alternate"][hreflang="${hreflang}"]`
      ) as HTMLLinkElement | null;
      if (!altEl) {
        altEl = document.createElement('link');
        altEl.rel = 'alternate';
        altEl.hreflang = hreflang;
        document.head.appendChild(altEl);
      }
      altEl.href = canonicalHref;
    });

    const isPrivateView = new Set([
      'admin',
      'quiz',
      'dashboard',
      'profile',
      'history',
      'bookmarks',
      'support-tickets',
    ]).has(currentView);
    const robotsDirective = isPrivateView
      ? 'noindex, nofollow'
      : 'index, follow, max-snippet:-1, max-image-preview:large, max-video-preview:-1';

    const ogImageHref = `${window.location.origin}/og-banner.jpg`;
    upsertMeta('name', 'description', resolvedDescription);
    upsertMeta('property', 'og:title', resolvedTitle);
    upsertMeta('property', 'og:description', resolvedDescription);
    upsertMeta('property', 'og:url', canonicalHref);
    upsertMeta('property', 'og:image', ogImageHref);
    upsertMeta('property', 'og:image:secure_url', ogImageHref);
    upsertMeta('property', 'og:image:alt', resolvedTitle);
    upsertMeta('name', 'twitter:title', resolvedTitle);
    upsertMeta('name', 'twitter:description', resolvedDescription);
    upsertMeta('name', 'twitter:image', ogImageHref);
    upsertMeta('name', 'twitter:image:alt', resolvedTitle);
    upsertMeta('name', 'robots', robotsDirective);
    upsertMeta('name', 'googlebot', robotsDirective);

    const breadcrumbItems = [
      {
        '@type': 'ListItem',
        position: 1,
        name: 'Home',
        item: `${window.location.origin}/`,
      },
    ];
    if (activeRoute && activeRoute.view !== 'home') {
      breadcrumbItems.push({
        '@type': 'ListItem',
        position: 2,
        name: activeRoute.breadcrumbLabel || activeRoute.title,
        item: `${window.location.origin}${activeRoute.path}`,
      });
    }

    let schemaEl = document.getElementById('tm-route-schema') as HTMLScriptElement | null;
    if (!schemaEl) {
      schemaEl = document.createElement('script');
      schemaEl.id = 'tm-route-schema';
      schemaEl.type = 'application/ld+json';
      document.head.appendChild(schemaEl);
    }
    schemaEl.textContent = JSON.stringify({
      '@context': 'https://schema.org',
      '@graph': [
        {
          '@type': 'WebPage',
          name: resolvedTitle,
          description: resolvedDescription,
          url: canonicalHref,
          inLanguage: ['hi-IN', 'en-IN'],
        },
        {
          '@type': 'BreadcrumbList',
          itemListElement: breadcrumbItems,
        },
      ],
    });
  }, [currentView, language]);

  const handleStartQuiz = async (filter: ExamFilter, mode: 'practice' | 'mock') => {
    // STRICT GATE: Without registration/login and Email/Mobile OTP verification, block tests
    if (!isAuthorizedForTests) {
      if (!currentUser) {
        openAuthModal(
          'login',
          language === 'hi'
            ? '⚠️ अनिवार्य सूचना: परीक्षा शुरू करने से पहले कृपया लॉगिन या नया पंजीकरण करें और Email / Mobile OTP सत्यापित करें।'
            : '⚠️ Mandatory Notice: Please Login or complete New Registration with Email / Mobile OTP verification before starting any test.'
        );
      } else {
        openAuthModal(
          '2fa',
          language === 'hi'
            ? '⚠️ OTP सत्यापन शेष है: परीक्षा देने से पहले कृपया अपना 6-अंकों का Email / Mobile OTP कोड दर्ज करें।'
            : '⚠️ OTP Verification Pending: Please enter your 6-digit Email / Mobile OTP code before taking any test.'
        );
      }
      return;
    }

    setActiveQuizFilter(filter);
    setActiveQuizMode(mode);
    setAutoResumeQuiz(false);

    const [{ selectQuestionsForExam }, loadedBank] = await Promise.all([
      import('./data/seedQuestions'),
      allQuestions.length > 0 ? Promise.resolve(allQuestions) : getQuestionBank(),
    ]);
    if (allQuestions.length === 0 && loadedBank.length > 0) {
      setAllQuestions(loadedBank);
    }

    // Select full 150 questions for Full Paper (all subjects) or 30 questions for single subject
    const selectedQuestions = selectQuestionsForExam(loadedBank, filter, mode);
    setActiveQuizQuestions(selectedQuestions);

    setCurrentView('quiz');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleResumeSavedQuiz = async (savedSession: SavedQuizProgress) => {
    if (!isAuthorizedForTests) {
      void handleStartQuiz(savedSession.filter, savedSession.mode);
      return;
    }

    const [{ SEED_QUESTIONS, selectQuestionsForExam }, loadedBank] = await Promise.all([
      import('./data/seedQuestions'),
      allQuestions.length > 0 ? Promise.resolve(allQuestions) : getQuestionBank(),
    ]);
    if (allQuestions.length === 0 && loadedBank.length > 0) {
      setAllQuestions(loadedBank);
    }

    const pool = loadedBank.length > 0 ? loadedBank : SEED_QUESTIONS;
    const byId = new Map<string, Question>(pool.map((q) => [q.id, q]));
    const restoredQuestions = (savedSession.questionIds || [])
      .map((id) => byId.get(id))
      .filter((q): q is Question => Boolean(q));

    const finalQuestions =
      restoredQuestions.length > 0
        ? restoredQuestions
        : selectQuestionsForExam(pool, savedSession.filter, savedSession.mode);

    setActiveQuizFilter(savedSession.filter);
    setActiveQuizMode(savedSession.mode);
    setActiveQuizQuestions(finalQuestions);
    setAutoResumeQuiz(true);
    setCurrentView('quiz');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleFinishQuiz = (scoreCard: ScoreCard) => {
    setAutoResumeQuiz(false);
    setActiveScoreCard(scoreCard);
    setLatestScoreCard(scoreCard);
    // Reload question bank in case new data exists
    loadQuestions();
  };

  const handleRetryTest = () => {
    if (activeQuizFilter) {
      setActiveScoreCard(null);
      handleStartQuiz(activeQuizFilter, activeQuizMode);
    }
  };

  return (
    <div className="min-h-screen bg-tm-bg text-tm-text flex flex-col font-sans transition-colors duration-200 selection:bg-tm-accent selection:text-tm-accent-fg">
      <a
        href="#main-content"
        className="sr-only focus:not-sr-only focus:fixed focus:top-3 focus:left-3 focus:z-[60] focus:px-4 focus:py-2 focus:rounded-xl focus:bg-tm-accent focus:text-tm-accent-fg focus:font-bold focus:shadow-lg"
      >
        {language === 'hi' ? 'मुख्य सामग्री पर जाएं' : 'Skip to main content'}
      </a>
      
      {/* Top App Header with persistent Bilingual Language Toggle */}
      <Header
        currentView={currentView}
        onNavigate={navigateWithGuard}
        onNavigateJobs={(preset) => {
          setJobsPreset({
            lifecycleTab: preset?.lifecycleTab ?? 'all',
            updateTypeFilter: preset?.updateTypeFilter ?? 'all',
            openAlertPanel: preset?.openAlertPanel ?? false,
            nonce: Date.now(),
          });
          navigateWithGuard('govt-jobs');
        }}
        onOpenAuth={() => openAuthModal('login')}
        onOpenRegister={() => openAuthModal('register')}
        onOpenSettings={() => setIsSettingsOpen(true)}
        onOpenDownloadApp={() => setIsDownloadAppOpen(true)}
        onOpenUpgrade={() => setIsUpgradeOpen(true)}
        onOpenNotifications={() => setIsNotificationsOpen(true)}
        unreadNotificationsCount={unreadNotifsCount}
      />

      {/* Google Maps Case A Demo Quota Exceeded Banner */}
      {quotaExceeded && (
        <div
          role="alert"
          className="sticky top-16 z-40 bg-amber-100 text-amber-950 border-b border-amber-300 px-4 py-2 text-xs sm:text-sm font-semibold text-center"
        >
          <span>
            Map quota limit reached for the preview demo key.{' '}
            <a
              href="https://developers.google.com/maps/ai/ai-studio?utm_campaign=gmp_mcp_codeassist_v1_aistudio#quota_exceeded_errors"
              target="_blank"
              rel="noopener noreferrer"
              className="underline font-black text-amber-900 hover:text-black"
            >
              Learn how to resolve quota exceeded errors
            </a>
          </span>
        </div>
      )}

      {/* Main Content Area */}
      <main
        id="main-content"
        className={`flex-1 max-w-7xl w-full mx-auto px-4 sm:px-6 pt-5 ${
          currentView === 'quiz' ? 'pb-20' : 'pb-6'
        }`}
      >
        
        {isAuthLoading && !PUBLIC_VIEWS.has(currentView) ? (
          <div className="flex flex-col items-center justify-center py-24 space-y-3 text-tm-text-muted">
            <div className="w-9 h-9 border-4 border-tm-accent/30 border-t-tm-accent rounded-full animate-spin" />
            <p className="text-xs font-bold">
              {language === 'hi' ? 'प्रोफ़ाइल व सत्र लोड हो रहा है...' : 'Loading your profile & session...'}
            </p>
          </div>
        ) : (
          <Suspense
            fallback={
              <div className="flex flex-col items-center justify-center py-20 space-y-3 text-tm-text-muted">
                <div className="w-8 h-8 border-4 border-tm-accent/30 border-t-tm-accent rounded-full animate-spin" />
                <p className="text-xs font-bold">
                  {language === 'hi' ? 'पेज लोड हो रहा है...' : 'Loading section...'}
                </p>
              </div>
            }
          >
            {(currentView === 'home' || (!isAuthorizedForTests && !PUBLIC_VIEWS.has(currentView))) && (
              <HomeView
                onNavigate={navigateWithGuard}
                onStartQuiz={handleStartQuiz}
                onOpenDownloadApp={() => setIsDownloadAppOpen(true)}
                onOpenAuth={(mode) => openAuthModal(mode)}
                onOpenUpgrade={() => setIsUpgradeOpen(true)}
              />
            )}

            {isAuthorizedForTests && currentView === 'dashboard' && (
            <StudentDashboard
              onNavigate={navigateWithGuard}
              onStartQuiz={handleStartQuiz}
              onOpenScoreCard={(card) => setActiveScoreCard(card)}
            />
          )}

          {isAuthorizedForTests && currentView === 'exams' && (
            <ExamSelector
              availableQuestionsCount={allQuestions.length}
              questions={allQuestions}
              onStartQuiz={handleStartQuiz}
              onResumeQuiz={handleResumeSavedQuiz}
            />
          )}

          {isAuthorizedForTests && currentView === 'papers' && (
            <PreviousPapersView onStartQuiz={handleStartQuiz} />
          )}

          {isAuthorizedForTests && currentView === 'history' && (
            <ScoreHistoryView
              onOpenScoreCard={(card) => setActiveScoreCard(card)}
              onNavigate={navigateWithGuard}
            />
          )}

          {isAuthorizedForTests && currentView === 'bookmarks' && (
            <BookmarksPanel onNavigate={navigateWithGuard} />
          )}

          {isAuthorizedForTests && currentView === 'profile' && (
            <ProfileView
              onNavigate={navigateWithGuard}
              onOpenScoreCard={(card) => setActiveScoreCard(card)}
              onOpenUpgrade={() => setIsUpgradeOpen(true)}
            />
          )}

          {isAuthorizedForTests && currentView === 'admin' && (
            <AdminPanel onOpenAuth={() => openAuthModal('login')} />
          )}

          {isAuthorizedForTests && currentView === 'ai-studio' && <AIStudioView />}
          {isAuthorizedForTests && currentView === 'centers-map' && <ExamCentersMapView />}

          {isAuthorizedForTests && currentView === 'govt-jobs' && (
            <GovtJobsFeed
              preset={jobsPreset}
              onNavigateToAdmin={() => navigateWithGuard('admin')}
              onBackHome={() => navigateWithGuard('home')}
            />
          )}

          {currentView === 'leaderboard' && (
            <LeaderboardView
              onNavigate={navigateWithGuard}
              onOpenAuth={(mode) => openAuthModal(mode)}
            />
          )}

          {currentView === 'syllabus' && (
            <SyllabusGuideView
              onNavigate={navigateWithGuard}
              onStartQuiz={handleStartQuiz}
            />
          )}

          {currentView === 'exam-guides' && (
            <ExamGuidesView
              onNavigate={navigateWithGuard}
              onStartQuiz={handleStartQuiz}
              onOpenAuth={(mode) => openAuthModal(mode)}
            />
          )}

          {isAuthorizedForTests && currentView === 'support-tickets' && (
            <SupportTicketsView onOpenAuth={() => openAuthModal('login')} />
          )}

          {currentView === 'privacy' && <PrivacyPolicyView />}
          {currentView === 'terms' && <TermsConditionsView />}
          {currentView === 'about' && <AboutUsView />}
          {currentView === 'contact' && (
            <ContactUsView onOpenTickets={() => navigateWithGuard('support-tickets')} />
          )}

          {isAuthorizedForTests && currentView === 'quiz' && activeQuizFilter && (
            <QuizPlayer
              questions={activeQuizQuestions}
              filter={activeQuizFilter}
              mode={activeQuizMode}
              autoResume={autoResumeQuiz}
              onFinishQuiz={handleFinishQuiz}
              onExit={() => {
                setAutoResumeQuiz(false);
                navigateWithGuard('exams');
              }}
            />
          )}
          </Suspense>
        )}

      </main>

      {currentView !== 'quiz' && (
        <Suspense fallback={null}>
          <SiteFooter
            onNavigate={navigateWithGuard}
            isAdmin={currentUser?.role === 'admin'}
          />
        </Suspense>
      )}

      {/* Mobile Ergonomic Bottom Thumb Bar */}
      <BottomNav
        currentView={currentView}
        onNavigate={navigateWithGuard}
      />

      {/* LAZY MODALS & NON-BLOCKING WIDGETS */}
      <Suspense fallback={null}>
        {/* 1. Candidate Login & Registration Modal */}
        {isAuthOpen && (
          <AuthModal
            isOpen={isAuthOpen}
            onClose={() => {
              setIsAuthOpen(false);
              setAuthAlertNotice(null);
            }}
            initialMode={authInitialMode}
            alertNotice={authAlertNotice}
          />
        )}

        {/* 2. Official Score Card & Certificate Modal */}
        {activeScoreCard && (
          <ScoreCardModal
            scoreCard={activeScoreCard}
            onClose={() => setActiveScoreCard(null)}
            onRetry={handleRetryTest}
            onViewSolutions={() => setIsSolutionsOpen(true)}
          />
        )}

        {/* 3. Solutions Review Modal */}
        {isSolutionsOpen && activeScoreCard && (
          <SolutionsReviewModal
            scoreCard={activeScoreCard}
            questions={activeQuizQuestions.length > 0 ? activeQuizQuestions : allQuestions}
            onClose={() => setIsSolutionsOpen(false)}
          />
        )}

        {/* 4. Settings Modal (Language / Font / Theme) */}
        {isSettingsOpen && (
          <SettingsModal
            isOpen={isSettingsOpen}
            onClose={() => setIsSettingsOpen(false)}
          />
        )}

        {/* 5. Android APK & Play Store AAB Download Modal */}
        {isDownloadAppOpen && (
          <DownloadAppModal
            isOpen={isDownloadAppOpen}
            onClose={() => setIsDownloadAppOpen(false)}
          />
        )}

        {/* 6. Payment & PRO Unlimited Upgrade Modal */}
        {isUpgradeOpen && (
          <PaymentUpgradeModal
            isOpen={isUpgradeOpen}
            onClose={() => setIsUpgradeOpen(false)}
            onOpenAuth={(mode) => {
              setIsUpgradeOpen(false);
              openAuthModal(mode || 'login');
            }}
          />
        )}

        {/* 7. Firebase Cloud Messaging (FCM) & Notifications Modal */}
        {isNotificationsOpen && (
          <NotificationModal
            isOpen={isNotificationsOpen}
            onClose={() => setIsNotificationsOpen(false)}
            onNavigateToExams={() => navigateWithGuard('exams')}
            onNavigateToJobs={() => navigateWithGuard('govt-jobs')}
            onNavigateToAdmin={() => navigateWithGuard('admin')}
            onNavigateToTickets={() => navigateWithGuard('support-tickets')}
            onNotificationsUpdated={loadNotificationCount}
          />
        )}

        <FloatingSocialShare
          currentView={currentView}
          latestScoreCard={activeScoreCard || latestScoreCard}
          onStartPractice={() => navigateWithGuard('exams')}
        />
        <PWAInstallPrompt />
      </Suspense>
      <OfflineIndicator />

    </div>
  );
}

export default function App() {
  return (
    <AuthProvider>
      <LanguageProvider>
        <ToastProvider>
          <AppContent />
        </ToastProvider>
      </LanguageProvider>
    </AuthProvider>
  );
}

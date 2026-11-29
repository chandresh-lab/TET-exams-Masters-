import React, { useEffect, useRef, useState } from 'react';
import {
  Languages,
  ShieldCheck,
  Type,
  LogOut,
  LogIn,
  Settings,
  Smartphone,
  Crown,
  Bell,
  UserPlus,
  ChevronDown,
  Check,
  Home,
  LayoutDashboard,
  BookOpen,
  FileText,
  History,
  Sparkles,
  MapPin,
  User,
  Menu,
  Palette,
  Bookmark,
  Trophy,
  Briefcase,
  Globe,
  ExternalLink,
  FileCheck2,
  Ticket,
  Award,
  BellRing,
  Sparkles as SparkleBadge,
} from 'lucide-react';
import type { GovtJobsPreset } from './GovtJobsFeed';
import { useLanguage } from '../context/LanguageContext';
import { useAuth } from '../context/AuthContext';
import { PWAInstallButton } from './PWAInstallButton';
import { AaravBrandLogo } from './AaravBrandLogo';
import { CircularAvatar } from './CircularAvatar';
import {
  fetchLivePaymentSettings,
  getCachedPaymentSettings,
  getFeaturedProPrice,
  subscribePaymentSettings,
} from '../utils/paymentConfig';

interface HeaderProps {
  onOpenAuth: () => void;
  onOpenRegister?: () => void;
  onOpenSettings: () => void;
  onOpenDownloadApp?: () => void;
  onOpenUpgrade?: () => void;
  onOpenNotifications?: () => void;
  unreadNotificationsCount?: number;
  onNavigate: (view: string) => void;
  onNavigateJobs?: (preset?: Omit<GovtJobsPreset, 'nonce'>) => void;
  currentView: string;
}

type OpenDropdown = 'nav' | 'jobs' | 'prefs' | 'account' | null;

export const Header: React.FC<HeaderProps> = ({
  onOpenAuth,
  onOpenRegister,
  onOpenSettings,
  onOpenDownloadApp,
  onOpenUpgrade,
  onOpenNotifications,
  unreadNotificationsCount = 0,
  onNavigate,
  onNavigateJobs,
  currentView,
}) => {
  const { language, setLanguage, fontSize, setFontSize, activeTheme, themeMode, t } = useLanguage();
  const { currentUser, isAdmin, isAuthorizedTicketStaff, isPro, logout } = useAuth();
  const [openMenu, setOpenMenu] = useState<OpenDropdown>(null);
  const [featuredProPrice, setFeaturedProPrice] = useState<number>(() =>
    getFeaturedProPrice(getCachedPaymentSettings())
  );
  const headerRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const unsub = subscribePaymentSettings((cfg) => {
      setFeaturedProPrice(getFeaturedProPrice(cfg));
    });
    void fetchLivePaymentSettings().then((cfg) => {
      setFeaturedProPrice(getFeaturedProPrice(cfg));
    });
    return unsub;
  }, []);

  useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      if (headerRef.current && !headerRef.current.contains(event.target as Node)) {
        setOpenMenu(null);
      }
    };

    const handleEscape = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        setOpenMenu(null);
      }
    };

    document.addEventListener('mousedown', handleClickOutside);
    document.addEventListener('keydown', handleEscape);
    return () => {
      document.removeEventListener('mousedown', handleClickOutside);
      document.removeEventListener('keydown', handleEscape);
    };
  }, []);

  const toggleMenu = (menu: Exclude<OpenDropdown, null>) => {
    setOpenMenu((prev) => (prev === menu ? null : menu));
  };

  const navItems: Array<{
    id: string;
    label: string;
    sublabel: string;
    icon: React.ComponentType<{ className?: string }>;
    accent?: boolean;
  }> = [
    {
      id: 'home',
      label: t('home'),
      sublabel: language === 'hi' ? 'मुख्य पृष्ठ' : 'Portal overview',
      icon: Home
    },
    {
      id: 'dashboard',
      label: language === 'hi' ? 'छात्र डैशबोर्ड' : 'Student Dashboard',
      sublabel: language === 'hi' ? 'प्रगति व औसत स्कोर' : 'Progress & analytics',
      icon: LayoutDashboard
    },
    {
      id: 'exams',
      label: t('exams'),
      sublabel: language === 'hi' ? 'विषयवार व मॉक टेस्ट' : 'Subject & mock practice',
      icon: BookOpen
    },
    {
      id: 'papers',
      label: t('previousYearPapers'),
      sublabel: '2017 - 2026 PYQ',
      icon: FileText
    },
    {
      id: 'syllabus',
      label: language === 'hi' ? 'सिलेबस एवं पैटर्न' : 'Syllabus & Pattern',
      sublabel: language === 'hi' ? 'UPTET, CTET, Super TET, TGT/PGT' : 'Public exam blueprint & subjects',
      icon: BookOpen
    },
    {
      id: 'exam-guides',
      label: language === 'hi' ? 'कट-ऑफ व हल प्रश्न गाइड' : 'Cut-Offs & Solved Samples',
      sublabel: language === 'hi' ? 'निःशुल्क परीक्षा गाइड व PYQs' : 'Public cut-off benchmarks & PYQs',
      icon: Award
    },
    {
      id: 'history',
      label: t('scoreHistory'),
      sublabel: language === 'hi' ? 'स्कोर कार्ड व परिणाम' : 'Past score cards',
      icon: History
    },
    {
      id: 'bookmarks',
      label: t('bookmarksNav'),
      sublabel: language === 'hi' ? 'सहेजे गए बुकमार्क प्रश्न' : 'Saved questions for review',
      icon: Bookmark
    },
    {
      id: 'ai-studio',
      label: language === 'hi' ? 'AI स्टडी स्टूडियो' : 'AI Study Studio',
      sublabel: language === 'hi' ? 'वॉइस, विज़ुअल व लाइव नोट्स' : 'Voice, notes & visual aids',
      icon: Sparkles
    },
    {
      id: 'centers-map',
      label: language === 'hi' ? 'परीक्षा केंद्र मैप' : 'Exam Centers Map',
      sublabel: language === 'hi' ? 'UPTET / CTET केंद्र खोजें' : 'Find nearby test centers',
      icon: MapPin
    },
    {
      id: 'leaderboard',
      label: t('leaderboardNav'),
      sublabel: language === 'hi' ? 'साप्ताहिक व मासिक ग्लोबल रैंक' : 'Weekly & monthly global ranks',
      icon: Trophy
    },
    {
      id: 'govt-jobs',
      label: t('govtJobsNav'),
      sublabel: language === 'hi' ? 'सरकारी नौकरी व आधिकारिक पोर्टल्स' : 'Govt vacancies & official portals',
      icon: Briefcase
    },
    {
      id: 'profile',
      label: t('profile'),
      sublabel: language === 'hi' ? 'मेरा पूरा विवरण व प्रोग्रेस' : 'My detailed profile & progress',
      icon: User
    },
    {
      id: 'support-tickets',
      label: language === 'hi' ? 'सपोर्ट टिकट' : 'Support Tickets',
      sublabel:
        isAdmin || isAuthorizedTicketStaff
          ? language === 'hi'
            ? 'टिकट डेस्क व आधिकारिक उत्तर'
            : 'Ticket Desk & Official Answers'
          : language === 'hi'
            ? 'नया सहायता टिकट दर्ज करें'
            : 'Raise a support request',
      icon: Ticket,
      accent: isAdmin || isAuthorizedTicketStaff
    }
  ];

  if (isAdmin) {
    navItems.push({
      id: 'admin',
      label: t('adminPanel'),
      sublabel: language === 'hi' ? 'एडमिन प्रबंधन' : 'Question bank & users',
      icon: ShieldCheck,
      accent: true
    });
  }

  const activeNavItem =
    navItems.find((item) => item.id === currentView) ||
    (currentView === 'profile'
      ? {
          id: 'profile',
          label: t('profile'),
          sublabel: '',
          icon: User
        }
      : navItems[0]);

  const ActiveNavIcon = activeNavItem.icon;

  const handleSelectRoute = (view: string) => {
    setOpenMenu(null);
    onNavigate(view);
  };

  const handleSelectJobsPreset = (preset?: Omit<GovtJobsPreset, 'nonce'>) => {
    setOpenMenu(null);
    if (onNavigateJobs) {
      onNavigateJobs(preset);
    } else {
      onNavigate('govt-jobs');
    }
  };

  const officialQuickPortals = [
    { name: 'CBSE CTET', url: 'https://ctet.nic.in/', tag: 'ctet.nic.in' },
    { name: 'UPBEB / UPDELED', url: 'https://updeled.gov.in/', tag: 'updeled.gov.in' },
    { name: 'UPPSC Prayagraj', url: 'https://uppsc.up.nic.in/', tag: 'uppsc.up.nic.in' },
    { name: 'DSSSB Delhi', url: 'https://dsssb.delhi.gov.in/', tag: 'dsssb.delhi.gov.in' },
    { name: 'KVS Sangathan', url: 'https://kvsangathan.nic.in/', tag: 'kvsangathan.nic.in' },
    { name: 'NVS Navodaya', url: 'https://navodaya.gov.in/', tag: 'navodaya.gov.in' },
    { name: 'SSC Official', url: 'https://ssc.gov.in/', tag: 'ssc.gov.in' },
  ];

  return (
    <header
      ref={headerRef}
      className="sticky top-0 z-50 bg-tm-bg/95 backdrop-blur-md border-b border-tm-border px-3 sm:px-6 py-2.5 transition-colors"
    >
      <div className="max-w-7xl mx-auto flex items-center justify-between gap-2 sm:gap-4">
        {/* Left: Brand Lockup + Primary Navigation Dropdown */}
        <div className="flex items-center gap-2.5 sm:gap-4 min-w-0">
          <button
            type="button"
            onClick={() => handleSelectRoute('home')}
            className="flex items-center gap-2.5 cursor-pointer group select-none shrink-0 text-left"
          >
            <span className="p-0.5 shrink-0">
              <AaravBrandLogo variant="icon" className="w-9 h-9 sm:w-10 sm:h-10 shadow-md shadow-tm-accent/20" />
            </span>
            <div className="leading-tight hidden xs:block sm:block">
              <div className="flex items-center gap-1.5">
                <span className="text-base sm:text-xl font-black tracking-tight text-tm-text group-hover:text-tm-accent transition-colors whitespace-nowrap">
                  TET MASTER
                </span>
                {isAdmin && (
                  <span className="bg-red-500/15 text-red-700 dark:text-red-400 border border-red-500/40 text-[10px] font-bold px-1.5 py-0.5 rounded whitespace-nowrap">
                    ADMIN
                  </span>
                )}
                {!isAdmin && isAuthorizedTicketStaff && (
                  <span className="bg-emerald-500/15 text-emerald-700 dark:text-emerald-400 border border-emerald-500/40 text-[10px] font-bold px-1.5 py-0.5 rounded whitespace-nowrap">
                    STAFF
                  </span>
                )}
              </div>
              <p className="text-[10px] sm:text-[11px] font-semibold text-tm-accent tracking-wide whitespace-nowrap">
                Aarav IT Solutions · TET Master Apps
              </p>
            </div>
          </button>

          {/* Navigation Dropdown Selection */}
          <div className="relative">
            <button
              type="button"
              onClick={() => toggleMenu('nav')}
              aria-haspopup="menu"
              aria-expanded={openMenu === 'nav'}
              className={`flex items-center gap-2 px-3 sm:px-3.5 py-2 rounded-xl border text-xs sm:text-sm font-bold transition-all whitespace-nowrap ${
                openMenu === 'nav'
                  ? 'bg-tm-surface-alt border-tm-accent text-tm-accent shadow-lg shadow-tm-accent/10'
                  : 'bg-tm-surface hover:bg-tm-surface-alt border-tm-border text-tm-text'
              }`}
            >
              <ActiveNavIcon className="w-4 h-4 text-tm-accent shrink-0" />
              <span className="max-w-[115px] sm:max-w-[180px] truncate">{activeNavItem.label}</span>
              <ChevronDown
                className={`w-4 h-4 text-tm-text-muted shrink-0 transition-transform duration-200 ${
                  openMenu === 'nav' ? 'rotate-180 text-tm-accent' : ''
                }`}
              />
            </button>

            {openMenu === 'nav' && (
              <div
                role="menu"
                className="absolute left-0 mt-2 w-72 sm:w-80 rounded-2xl bg-tm-surface-deep border border-tm-border shadow-2xl shadow-black/15 dark:shadow-black/60 p-2 z-50"
              >
                <div className="px-3 py-1.5 text-[11px] font-extrabold uppercase tracking-wider text-tm-text-muted border-b border-tm-border/80 mb-1.5">
                  {language === 'hi' ? 'सेक्शन चुनें' : 'Select Section'}
                </div>
                <div className="space-y-1 max-h-[70vh] overflow-y-auto">
                  {navItems.map((item) => {
                    const Icon = item.icon;
                    const isActive = currentView === item.id;
                    return (
                      <button
                        key={item.id}
                        type="button"
                        role="menuitem"
                        onClick={() => handleSelectRoute(item.id)}
                        className={`w-full flex items-center justify-between gap-3 px-3 py-2.5 rounded-xl text-left transition-colors ${
                          isActive
                            ? 'bg-tm-surface-hover border border-tm-accent/40 text-tm-text'
                            : item.accent
                              ? 'hover:bg-red-500/10 text-red-700 dark:text-red-300 border border-transparent'
                              : 'hover:bg-tm-surface-alt text-tm-text-soft border border-transparent'
                        }`}
                      >
                        <div className="flex items-center gap-3 min-w-0">
                          <div
                            className={`w-8 h-8 rounded-lg flex items-center justify-center shrink-0 ${
                              isActive
                                ? 'bg-tm-accent text-tm-accent-fg'
                                : item.accent
                                  ? 'bg-red-500/15 text-red-600 dark:text-red-400'
                                  : 'bg-tm-bg text-tm-accent'
                            }`}
                          >
                            <Icon className="w-4 h-4" />
                          </div>
                          <div className="min-w-0">
                            <p className={`text-sm font-bold truncate ${isActive ? 'text-tm-accent' : ''}`}>
                              {item.label}
                            </p>
                            <p className="text-[11px] text-tm-text-muted truncate">{item.sublabel}</p>
                          </div>
                        </div>
                        {isActive && <Check className="w-4 h-4 text-tm-accent shrink-0" />}
                      </button>
                    );
                  })}
                </div>
              </div>
            )}
          </div>

          {/* Direct Bookmarks & Leaderboard Tab Buttons in Top Navigation */}
          <button
            type="button"
            onClick={() => handleSelectRoute('bookmarks')}
            className={`hidden xl:flex items-center gap-1.5 px-3 py-2 rounded-xl border text-xs sm:text-sm font-bold transition-all whitespace-nowrap shrink-0 ${
              currentView === 'bookmarks'
                ? 'bg-tm-accent text-tm-accent-fg border-tm-accent shadow-md shadow-tm-accent/20'
                : 'bg-tm-surface hover:bg-tm-surface-alt border-tm-border text-tm-text-soft hover:text-tm-accent'
            }`}
          >
            <Bookmark
              className={`w-4 h-4 shrink-0 ${
                currentView === 'bookmarks' ? 'fill-tm-accent-fg text-tm-accent-fg' : 'text-tm-accent'
              }`}
            />
            <span>{t('bookmarksNav')}</span>
          </button>

          <button
            type="button"
            onClick={() => handleSelectRoute('leaderboard')}
            className={`hidden lg:flex items-center gap-1.5 px-3 py-2 rounded-xl border text-xs sm:text-sm font-bold transition-all whitespace-nowrap shrink-0 ${
              currentView === 'leaderboard'
                ? 'bg-tm-accent text-tm-accent-fg border-tm-accent shadow-md shadow-tm-accent/20'
                : 'bg-tm-surface hover:bg-tm-surface-alt border-tm-border text-tm-text-soft hover:text-tm-accent'
            }`}
          >
            <Trophy
              className={`w-4 h-4 shrink-0 ${
                currentView === 'leaderboard' ? 'text-tm-accent-fg' : 'text-amber-500'
              }`}
            />
            <span>{t('leaderboardNav')}</span>
          </button>

          {/* Direct Jobs Portals Tab + Dropdown Facility */}
          <div className="relative hidden md:block">
            <button
              type="button"
              onClick={() => toggleMenu('jobs')}
              aria-haspopup="menu"
              aria-expanded={openMenu === 'jobs'}
              className={`flex items-center gap-1.5 px-3 py-2 rounded-xl border text-xs sm:text-sm font-bold transition-all whitespace-nowrap shrink-0 ${
                currentView === 'govt-jobs' || openMenu === 'jobs'
                  ? 'bg-tm-accent text-tm-accent-fg border-tm-accent shadow-md shadow-tm-accent/20'
                  : 'bg-tm-surface hover:bg-tm-surface-alt border-tm-border text-tm-text-soft hover:text-tm-accent'
              }`}
            >
              <Briefcase
                className={`w-4 h-4 shrink-0 ${
                  currentView === 'govt-jobs' || openMenu === 'jobs' ? 'text-tm-accent-fg' : 'text-tm-accent'
                }`}
              />
              <span>{t('govtJobsNav')}</span>
              <ChevronDown
                className={`w-3.5 h-3.5 shrink-0 transition-transform duration-200 ${
                  openMenu === 'jobs' ? 'rotate-180' : ''
                }`}
              />
            </button>

            {openMenu === 'jobs' && (
              <div
                role="menu"
                className="absolute left-0 mt-2 w-80 max-w-[calc(100vw-2rem)] rounded-2xl bg-tm-surface-deep border border-tm-border shadow-2xl shadow-black/15 dark:shadow-black/60 p-2.5 z-50 space-y-2"
              >
                <div className="flex items-center justify-between px-2 py-1 border-b border-tm-border/80">
                  <span className="text-[11px] font-extrabold uppercase tracking-wider text-tm-text-muted">
                    {language === 'hi' ? 'सरकारी नौकरी पोर्टल्स टैब' : 'Govt Jobs & Portals Tab'}
                  </span>
                  <button
                    type="button"
                    role="menuitem"
                    onClick={() =>
                      handleSelectJobsPreset({
                        lifecycleTab: 'all',
                        updateTypeFilter: 'all',
                        openAlertPanel: false,
                      })
                    }
                    className="text-[11px] font-black text-tm-accent hover:underline"
                  >
                    {language === 'hi' ? 'पूरा पेज खोलें →' : 'Open Full Tab →'}
                  </button>
                </div>

                <div className="space-y-1">
                  <button
                    type="button"
                    role="menuitem"
                    onClick={() =>
                      handleSelectJobsPreset({
                        lifecycleTab: 'active',
                        updateTypeFilter: 'all',
                        openAlertPanel: false,
                      })
                    }
                    className="w-full flex items-center justify-between gap-2 px-3 py-2 rounded-xl text-xs font-bold text-tm-text hover:bg-tm-surface-alt transition-colors text-left"
                  >
                    <span className="flex items-center gap-2">
                      <FileCheck2 className="w-4 h-4 text-emerald-600 dark:text-emerald-400 shrink-0" />
                      <span>{language === 'hi' ? 'सक्रिय सरकारी भर्तियां (Active)' : 'Active Govt Openings'}</span>
                    </span>
                  </button>

                  <button
                    type="button"
                    role="menuitem"
                    onClick={() =>
                      handleSelectJobsPreset({
                        lifecycleTab: 'upcoming',
                        updateTypeFilter: 'all',
                        openAlertPanel: false,
                      })
                    }
                    className="w-full flex items-center justify-between gap-2 px-3 py-2 rounded-xl text-xs font-bold text-tm-text hover:bg-tm-surface-alt transition-colors text-left"
                  >
                    <span className="flex items-center gap-2">
                      <SparkleBadge className="w-4 h-4 text-sky-600 dark:text-sky-400 shrink-0" />
                      <span>{language === 'hi' ? 'आगामी भर्तियां (Upcoming)' : 'Upcoming Vacancies'}</span>
                    </span>
                  </button>

                  <button
                    type="button"
                    role="menuitem"
                    onClick={() =>
                      handleSelectJobsPreset({
                        lifecycleTab: 'all',
                        updateTypeFilter: 'admit_card',
                        openAlertPanel: false,
                      })
                    }
                    className="w-full flex items-center justify-between gap-2 px-3 py-2 rounded-xl text-xs font-bold text-tm-text hover:bg-tm-surface-alt transition-colors text-left"
                  >
                    <span className="flex items-center gap-2">
                      <Ticket className="w-4 h-4 text-tm-accent shrink-0" />
                      <span>{language === 'hi' ? 'एडमिट कार्ड (Admit Cards)' : 'Admit Cards'}</span>
                    </span>
                  </button>

                  <button
                    type="button"
                    role="menuitem"
                    onClick={() =>
                      handleSelectJobsPreset({
                        lifecycleTab: 'all',
                        updateTypeFilter: 'result',
                        openAlertPanel: false,
                      })
                    }
                    className="w-full flex items-center justify-between gap-2 px-3 py-2 rounded-xl text-xs font-bold text-tm-text hover:bg-tm-surface-alt transition-colors text-left"
                  >
                    <span className="flex items-center gap-2">
                      <Award className="w-4 h-4 text-amber-600 dark:text-amber-400 shrink-0" />
                      <span>{language === 'hi' ? 'घोषित परिणाम (Results)' : 'Declared Results'}</span>
                    </span>
                  </button>

                  <button
                    type="button"
                    role="menuitem"
                    onClick={() =>
                      handleSelectJobsPreset({
                        lifecycleTab: 'all',
                        updateTypeFilter: 'all',
                        openAlertPanel: true,
                      })
                    }
                    className="w-full flex items-center justify-between gap-2 px-3 py-2 rounded-xl text-xs font-bold text-tm-text hover:bg-tm-surface-alt transition-colors text-left"
                  >
                    <span className="flex items-center gap-2">
                      <BellRing className="w-4 h-4 text-tm-accent shrink-0" />
                      <span>{language === 'hi' ? 'जॉब अलर्ट सेट करें' : 'Custom Job Alerts'}</span>
                    </span>
                  </button>
                </div>

                <div className="border-t border-tm-border pt-2">
                  <p className="px-2 pb-1.5 text-[10px] font-extrabold uppercase tracking-wider text-tm-text-muted flex items-center gap-1.5">
                    <Globe className="w-3 h-3 text-tm-accent" />
                    <span>
                      {language === 'hi' ? 'आधिकारिक पोर्टल डायरेक्ट लिंक' : 'Direct Official Portals (New Tab)'}
                    </span>
                  </p>
                  <div className="max-h-44 overflow-y-auto space-y-0.5 pr-1">
                    {officialQuickPortals.map((portal) => (
                      <a
                        key={portal.url}
                        href={portal.url}
                        target="_blank"
                        rel="noopener noreferrer"
                        role="menuitem"
                        onClick={() => setOpenMenu(null)}
                        className="w-full flex items-center justify-between gap-2 px-2.5 py-1.5 rounded-lg text-xs text-tm-text-soft hover:bg-tm-surface-alt hover:text-tm-text transition-colors"
                      >
                        <span className="font-semibold truncate">{portal.name}</span>
                        <span className="flex items-center gap-1 text-[10px] text-tm-accent font-mono shrink-0">
                          <span>{portal.tag}</span>
                          <ExternalLink className="w-3 h-3" />
                        </span>
                      </a>
                    ))}
                  </div>
                </div>
              </div>
            )}
          </div>
        </div>

        {/* Right Action Cluster: Clean, Balanced Control Group */}
        <div className="flex items-center gap-2 shrink-0">
          {onOpenUpgrade && !isPro && (
            <button
              type="button"
              onClick={() => {
                setOpenMenu(null);
                onOpenUpgrade();
              }}
              className="hidden sm:inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-tm-surface hover:bg-tm-surface-alt border border-tm-accent/60 text-tm-accent text-xs font-black transition-all whitespace-nowrap"
              title={language === 'hi' ? 'PRO प्लान और UPI QR देखें' : 'Upgrade to PRO & UPI QR'}
            >
              <Crown className="w-3.5 h-3.5 shrink-0" />
              <span>PRO</span>
            </button>
          )}

          {/* 1. Language & Display Preferences Dropdown */}
          <div className="relative">
            <button
              type="button"
              onClick={() => toggleMenu('prefs')}
              aria-haspopup="menu"
              aria-expanded={openMenu === 'prefs'}
              title={language === 'hi' ? 'भाषा व फ़ॉन्ट चुनें' : 'Select Language & Text Size'}
              className={`flex items-center gap-1.5 px-2.5 sm:px-3 py-2 rounded-xl border text-xs sm:text-sm font-bold transition-all whitespace-nowrap ${
                openMenu === 'prefs'
                  ? 'bg-tm-surface-alt border-tm-accent text-tm-accent'
                  : 'bg-tm-surface hover:bg-tm-surface-alt border-tm-border text-tm-text'
              }`}
            >
              <Languages className="w-4 h-4 text-tm-accent shrink-0" />
              <span className="text-tm-accent">{language === 'hi' ? 'हिंदी' : 'EN'}</span>
              <ChevronDown
                className={`w-3.5 h-3.5 text-tm-text-muted shrink-0 transition-transform duration-200 ${
                  openMenu === 'prefs' ? 'rotate-180 text-tm-accent' : ''
                }`}
              />
            </button>

            {openMenu === 'prefs' && (
              <div
                role="menu"
                className="absolute right-0 mt-2 w-60 rounded-2xl bg-tm-surface-deep border border-tm-border shadow-2xl shadow-black/15 dark:shadow-black/60 p-2.5 z-50 space-y-2.5"
              >
                <div>
                  <p className="px-2 pb-1.5 text-[11px] font-extrabold uppercase tracking-wider text-tm-text-muted">
                    {language === 'hi' ? 'भाषा चुनें / Language' : 'Language / भाषा'}
                  </p>
                  <div className="space-y-1">
                    <button
                      type="button"
                      role="menuitem"
                      onClick={() => {
                        setLanguage('hi');
                        setOpenMenu(null);
                      }}
                      className={`w-full flex items-center justify-between px-3 py-2 rounded-xl text-xs sm:text-sm font-bold transition-colors ${
                        language === 'hi'
                          ? 'bg-tm-surface-hover text-tm-accent border border-tm-accent/40'
                          : 'text-tm-text-soft hover:bg-tm-surface-alt'
                      }`}
                    >
                      <span>हिंदी (Hindi)</span>
                      {language === 'hi' && <Check className="w-4 h-4 text-tm-accent" />}
                    </button>
                    <button
                      type="button"
                      role="menuitem"
                      onClick={() => {
                        setLanguage('en');
                        setOpenMenu(null);
                      }}
                      className={`w-full flex items-center justify-between px-3 py-2 rounded-xl text-xs sm:text-sm font-bold transition-colors ${
                        language === 'en'
                          ? 'bg-tm-surface-hover text-tm-accent border border-tm-accent/40'
                          : 'text-tm-text-soft hover:bg-tm-surface-alt'
                      }`}
                    >
                      <span>English</span>
                      {language === 'en' && <Check className="w-4 h-4 text-tm-accent" />}
                    </button>
                  </div>
                </div>

                <div className="border-t border-tm-border pt-2">
                  <p className="px-2 pb-1.5 text-[11px] font-extrabold uppercase tracking-wider text-tm-text-muted flex items-center gap-1.5">
                    <Type className="w-3.5 h-3.5 text-tm-accent" />
                    <span>{t('fontSize')}</span>
                  </p>
                  <div className="grid grid-cols-3 gap-1.5 px-1">
                    {(
                      [
                        { id: 'normal', label: 'A' },
                        { id: 'large', label: 'A+' },
                        { id: 'xl', label: 'A++' }
                      ] as const
                    ).map((sizeOption) => (
                      <button
                        key={sizeOption.id}
                        type="button"
                        onClick={() => setFontSize(sizeOption.id)}
                        className={`py-1.5 rounded-lg text-xs font-black transition-colors border ${
                          fontSize === sizeOption.id
                            ? 'bg-tm-accent text-tm-accent-fg border-tm-accent'
                            : 'bg-tm-bg text-tm-text-soft border-tm-border hover:border-slate-500'
                        }`}
                      >
                        {sizeOption.label}
                      </button>
                    ))}
                  </div>
                </div>

                <div className="border-t border-tm-border pt-2">
                  <button
                    type="button"
                    role="menuitem"
                    onClick={() => {
                      setOpenMenu(null);
                      onOpenSettings();
                    }}
                    className="w-full flex items-center justify-between gap-2 px-2.5 py-2 rounded-xl text-xs font-bold text-tm-text-soft hover:bg-tm-surface-alt transition-colors text-left"
                  >
                    <span className="flex items-center gap-2 min-w-0">
                      <Palette className="w-3.5 h-3.5 text-tm-accent shrink-0" />
                      <span className="truncate">
                        {language === 'hi' ? activeTheme.nameHi : activeTheme.nameEn}
                      </span>
                    </span>
                    <span className="text-[10px] font-semibold text-tm-accent shrink-0">
                      {themeMode === 'daily'
                        ? (language === 'hi' ? 'दैनिक' : 'Daily')
                        : (language === 'hi' ? 'थीम' : 'Theme')}
                    </span>
                  </button>
                </div>
              </div>
            )}
          </div>

          {/* 2. Notifications Bell */}
          {onOpenNotifications && (
            <button
              type="button"
              onClick={() => {
                setOpenMenu(null);
                onOpenNotifications();
              }}
              title={language === 'hi' ? 'सूचनाएं व अध्ययन रिमाइंडर' : 'Notifications & Study Reminders'}
              className="relative p-2.5 rounded-xl bg-tm-surface hover:bg-tm-surface-alt border border-tm-border text-tm-text-soft hover:text-tm-accent transition-colors"
            >
              <Bell className="w-4 h-4" />
              {unreadNotificationsCount > 0 && (
                <span className="absolute -top-1 -right-1 bg-red-500 text-white font-black text-[10px] w-4 h-4 rounded-full flex items-center justify-center shadow-md">
                  {unreadNotificationsCount > 9 ? '9+' : unreadNotificationsCount}
                </span>
              )}
            </button>
          )}

          {/* 3. Account & Tools Dropdown */}
          {currentUser ? (
            <div className="relative">
              <button
                type="button"
                onClick={() => toggleMenu('account')}
                aria-haspopup="menu"
                aria-expanded={openMenu === 'account'}
                className={`flex items-center gap-2 pl-1.5 pr-2.5 py-1.5 rounded-xl border transition-all ${
                  openMenu === 'account'
                    ? 'bg-tm-surface-alt border-tm-accent'
                    : 'bg-tm-surface hover:bg-tm-surface-alt border-tm-border'
                }`}
              >
                <CircularAvatar
                  src={currentUser.photoUrl}
                  alt={currentUser.fullName}
                  fallbackText={currentUser.fullName}
                  size="xs"
                  ringTone="accent"
                  className="!p-0.5"
                />
                <span className="hidden md:inline text-xs font-bold text-tm-text max-w-[100px] truncate">
                  {currentUser.fullName.split(' ')[0]}
                </span>
                {isPro && (
                  <span className="hidden sm:inline-flex items-center gap-0.5 bg-emerald-500/15 text-emerald-700 dark:text-emerald-400 border border-emerald-500/30 text-[10px] font-black px-1.5 py-0.5 rounded">
                    PRO
                  </span>
                )}
                <ChevronDown
                  className={`w-3.5 h-3.5 text-tm-text-muted transition-transform duration-200 ${
                    openMenu === 'account' ? 'rotate-180 text-tm-accent' : ''
                  }`}
                />
              </button>

              {openMenu === 'account' && (
                <div
                  role="menu"
                  className="absolute right-0 mt-2 w-64 rounded-2xl bg-tm-surface-deep border border-tm-border shadow-2xl shadow-black/15 dark:shadow-black/60 p-2 z-50 space-y-1"
                >
                  <div className="px-3 py-2 border-b border-tm-border mb-1">
                    <p className="text-sm font-black text-tm-text truncate">{currentUser.fullName}</p>
                    <p className="text-[11px] text-tm-text-muted capitalize truncate">
                      {currentUser.role === 'admin' ? 'Admin' : currentUser.qualification} ·{' '}
                      <span className={isPro ? 'text-emerald-700 dark:text-emerald-400 font-bold' : 'text-tm-accent font-bold'}>
                        {isPro ? 'PRO Unlimited' : 'Free Plan'}
                      </span>
                    </p>
                  </div>

                  <button
                    type="button"
                    role="menuitem"
                    onClick={() => handleSelectRoute('profile')}
                    className="w-full flex items-center gap-2.5 px-3 py-2 rounded-xl text-xs sm:text-sm font-semibold text-tm-text-soft hover:bg-tm-surface-alt hover:text-tm-text transition-colors text-left"
                  >
                    <User className="w-4 h-4 text-tm-accent" />
                    <span>{t('profile')}</span>
                  </button>

                  {onOpenUpgrade && (
                    <button
                      type="button"
                      role="menuitem"
                      onClick={() => {
                        setOpenMenu(null);
                        onOpenUpgrade();
                      }}
                      className="w-full flex items-center justify-between gap-2 px-3 py-2 rounded-xl text-xs sm:text-sm font-bold text-tm-accent hover:bg-tm-surface-alt transition-colors text-left"
                    >
                      <span className="flex items-center gap-2.5">
                        <Crown className="w-4 h-4" />
                        <span>{isPro ? 'PRO Membership' : 'Upgrade to PRO'}</span>
                      </span>
                      {!isPro && (
                        <span className="text-[10px] font-black bg-tm-accent text-tm-accent-fg px-1.5 py-0.5 rounded tabular-nums">
                          ₹{featuredProPrice}
                        </span>
                      )}
                    </button>
                  )}

                  {onOpenDownloadApp && (
                    <button
                      type="button"
                      role="menuitem"
                      onClick={() => {
                        setOpenMenu(null);
                        onOpenDownloadApp();
                      }}
                      className="w-full flex items-center gap-2.5 px-3 py-2 rounded-xl text-xs sm:text-sm font-semibold text-tm-text-soft hover:bg-tm-surface-alt hover:text-tm-text transition-colors text-left"
                    >
                      <Smartphone className="w-4 h-4 text-tm-accent" />
                      <span>{language === 'hi' ? 'Android APK / AAB डाउनलोड' : 'Download APK / AAB'}</span>
                    </button>
                  )}

                  <div className="px-1">
                    <PWAInstallButton compact />
                  </div>

                  <button
                    type="button"
                    role="menuitem"
                    onClick={() => {
                      setOpenMenu(null);
                      onOpenSettings();
                    }}
                    className="w-full flex items-center gap-2.5 px-3 py-2 rounded-xl text-xs sm:text-sm font-semibold text-tm-text-soft hover:bg-tm-surface-alt hover:text-tm-text transition-colors text-left"
                  >
                    <Settings className="w-4 h-4 text-tm-text-muted" />
                    <span>{t('settings')}</span>
                  </button>

                  <div className="border-t border-tm-border pt-1 mt-1">
                    <button
                      type="button"
                      role="menuitem"
                      onClick={() => {
                        setOpenMenu(null);
                        logout();
                      }}
                      className="w-full flex items-center gap-2.5 px-3 py-2 rounded-xl text-xs sm:text-sm font-bold text-red-600 dark:text-red-400 hover:bg-red-500/10 transition-colors text-left"
                    >
                      <LogOut className="w-4 h-4" />
                      <span>{t('logout')}</span>
                    </button>
                  </div>
                </div>
              )}
            </div>
          ) : (
            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={() => {
                  setOpenMenu(null);
                  onOpenAuth();
                }}
                className="bg-tm-accent hover:bg-tm-accent-hover text-tm-accent-fg font-black text-xs sm:text-sm px-3 sm:px-3.5 py-2 rounded-xl flex items-center gap-1.5 shadow-md shadow-tm-accent/20 active:scale-95 transition-all whitespace-nowrap"
              >
                <LogIn className="w-4 h-4" />
                <span>{t('login')}</span>
              </button>

              <div className="relative">
                <button
                  type="button"
                  onClick={() => toggleMenu('account')}
                  aria-haspopup="menu"
                  aria-expanded={openMenu === 'account'}
                  title={language === 'hi' ? 'अधिक विकल्प' : 'More Options'}
                  className={`p-2 rounded-xl border transition-colors ${
                    openMenu === 'account'
                      ? 'bg-tm-surface-alt border-tm-accent text-tm-accent'
                      : 'bg-tm-surface hover:bg-tm-surface-alt border-tm-border text-tm-text-soft'
                  }`}
                >
                  <Menu className="w-4 h-4" />
                </button>

                {openMenu === 'account' && (
                  <div
                    role="menu"
                    className="absolute right-0 mt-2 w-64 rounded-2xl bg-tm-surface-deep border border-tm-border shadow-2xl shadow-black/15 dark:shadow-black/60 p-2 z-50 space-y-1"
                  >
                    <button
                      type="button"
                      role="menuitem"
                      onClick={() => {
                        setOpenMenu(null);
                        (onOpenRegister || onOpenAuth)();
                      }}
                      className="w-full flex items-center gap-2.5 px-3 py-2.5 rounded-xl text-xs sm:text-sm font-bold text-emerald-700 dark:text-emerald-400 hover:bg-tm-surface-alt transition-colors text-left"
                    >
                      <UserPlus className="w-4 h-4" />
                      <span>{language === 'hi' ? 'नया पंजीकरण करें' : 'New Registration'}</span>
                    </button>

                    {onOpenUpgrade && (
                      <button
                        type="button"
                        role="menuitem"
                        onClick={() => {
                          setOpenMenu(null);
                          onOpenUpgrade();
                        }}
                        className="w-full flex items-center justify-between gap-2 px-3 py-2 rounded-xl text-xs sm:text-sm font-bold text-tm-accent hover:bg-tm-surface-alt transition-colors text-left"
                      >
                        <span className="flex items-center gap-2.5">
                          <Crown className="w-4 h-4" />
                          <span>Upgrade to PRO</span>
                        </span>
                        <span className="text-[10px] font-black bg-tm-accent text-tm-accent-fg px-1.5 py-0.5 rounded tabular-nums">
                          ₹{featuredProPrice}
                        </span>
                      </button>
                    )}

                    {onOpenDownloadApp && (
                      <button
                        type="button"
                        role="menuitem"
                        onClick={() => {
                          setOpenMenu(null);
                          onOpenDownloadApp();
                        }}
                        className="w-full flex items-center gap-2.5 px-3 py-2 rounded-xl text-xs sm:text-sm font-semibold text-tm-text-soft hover:bg-tm-surface-alt hover:text-tm-text transition-colors text-left"
                      >
                        <Smartphone className="w-4 h-4 text-tm-accent" />
                        <span>{language === 'hi' ? 'Android APK / AAB डाउनलोड' : 'Download APK / AAB'}</span>
                      </button>
                    )}

                    <div className="px-1">
                      <PWAInstallButton compact />
                    </div>

                    <button
                      type="button"
                      role="menuitem"
                      onClick={() => {
                        setOpenMenu(null);
                        onOpenSettings();
                      }}
                      className="w-full flex items-center gap-2.5 px-3 py-2 rounded-xl text-xs sm:text-sm font-semibold text-tm-text-soft hover:bg-tm-surface-alt hover:text-tm-text transition-colors text-left"
                    >
                      <Settings className="w-4 h-4 text-tm-text-muted" />
                      <span>{t('settings')}</span>
                    </button>
                  </div>
                )}
              </div>
            </div>
          )}
        </div>
      </div>
    </header>
  );
};

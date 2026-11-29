import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  Briefcase,
  ExternalLink,
  FileDown,
  Globe,
  Megaphone,
  RefreshCw,
  Send,
  CheckCircle2,
  Building2,
  FileCheck2,
  Award,
  Ticket,
  Layers,
  IndianRupee,
  ShieldCheck,
  BellRing,
  GraduationCap,
  Archive,
  Sparkles,
} from 'lucide-react';
import { useLanguage } from '../context/LanguageContext';
import { useAuth } from '../context/AuthContext';
import {
  AppNotification,
  GovtJobNotification,
  GovtJobNotificationsResponse,
  JobLifecycleStage,
  JobUpdateType,
  OfficialJobCategory,
  OfficialJobUpdate,
  OfficialJobsFeedResponse,
  UserJobAlertPreference,
} from '../types';
import { broadcastNotification, fetchAllNotifications, requestFCMToken } from '../firebase/messaging';
import { CLOUD_UPDATED_EVENT } from '../utils/cloudSync';
import { SelectDropdown, DropdownOption } from './DropdownMenu';
import {
  JobsFilter,
  JobsFilterValues,
  DEFAULT_JOBS_FILTER_VALUES,
  applyGovtJobsFilters,
} from './JobsFilter';
import heroGovtJobsImg from '../assets/images/hero_govt_jobs_portal_1795628439236.jpg';

export type LifecycleTabFilter = 'all' | 'upcoming' | 'active' | 'archive';
export type UpdateTypeFilter = 'all' | JobUpdateType;

export interface GovtJobsPreset {
  lifecycleTab?: LifecycleTabFilter;
  updateTypeFilter?: UpdateTypeFilter;
  openAlertPanel?: boolean;
  nonce: number;
}

interface GovtJobsFeedProps {
  onNavigateToAdmin?: () => void;
  onBackHome?: () => void;
  preset?: GovtJobsPreset | null;
}

const ALERT_PREF_STORAGE_KEY = 'tet_master_user_job_alert_pref_v1';
const SHORT_MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

function formatDateDisplay(isoOrText?: string): string {
  if (!isoOrText) return 'Latest Notice';
  const m = isoOrText.match(/^(\d{4})-(\d{2})-(\d{2})/);
  if (!m) return isoOrText;
  const idx = parseInt(m[2], 10) - 1;
  return `${m[3]} ${SHORT_MONTHS[idx] || m[2]} ${m[1]}`;
}

function diffDaysIso(targetIso: string, baseIso: string): number {
  const a = new Date(`${targetIso}T00:00:00Z`).getTime();
  const b = new Date(`${baseIso}T00:00:00Z`).getTime();
  if (Number.isNaN(a) || Number.isNaN(b)) return 0;
  return Math.round((a - b) / 86400000);
}

function isAllowlistedGovUrl(rawUrl: string): boolean {
  try {
    const parsed = new URL(rawUrl);
    return /(^|\.)(gov\.in|nic\.in|ac\.in|ibps\.in|sbi\.co\.in)$/i.test(parsed.hostname);
  } catch {
    return false;
  }
}

function getSafePdfHref(pdfUrl: string, title: string): string {
  if (!pdfUrl) return '';
  if (/\.pdf(\?|$)/i.test(pdfUrl) && isAllowlistedGovUrl(pdfUrl)) {
    const cleanName = title
      .replace(/[^a-zA-Z0-9\s_-]/g, '')
      .trim()
      .slice(0, 48);
    return `/api/jobs/download-pdf?url=${encodeURIComponent(pdfUrl)}&name=${encodeURIComponent(
      cleanName || 'official-notification'
    )}`;
  }
  return pdfUrl;
}

function normalizeLegacyToUnified(
  job: OfficialJobUpdate,
  todayIso: string
): GovtJobNotification {
  const notifDate = job.notificationReleaseDate || todayIso;
  const startDate =
    /^\d{4}-\d{2}-\d{2}/.test(job.applicationStartDate)
      ? job.applicationStartDate.slice(0, 10)
      : /upcoming|आगामी/i.test(job.applicationStartDate)
        ? new Date(Date.now() + 5 * 86400000).toISOString().slice(0, 10)
        : notifDate;
  const lastDate =
    job.lastDateIso && /^\d{4}-\d{2}-\d{2}/.test(job.lastDateIso)
      ? job.lastDateIso.slice(0, 10)
      : new Date(Date.now() + 25 * 86400000).toISOString().slice(0, 10);

  let lifecycle: JobLifecycleStage = 'active';
  if (startDate > todayIso) lifecycle = 'upcoming';
  else if (lastDate < todayIso) lifecycle = 'archive';

  const daysSinceNotif = diffDaysIso(todayIso, notifDate);
  const daysUntilStart = diffDaysIso(startDate, todayIso);
  const daysUntilLast = diffDaysIso(lastDate, todayIso);
  const isNewBadge = daysSinceNotif >= 0 && daysSinceNotif < 7;
  const isUpcomingBadge = startDate > todayIso;
  const isClosingSoonBadge = lifecycle === 'active' && daysUntilLast >= 0 && daysUntilLast < 7;

  return {
    id: `legacy-${job.id}`,
    job_title: job.titleEn,
    title_hi: job.titleHi,
    department: job.category || 'State Govt',
    organization: job.organization,
    notification_date: notifDate,
    start_date: startDate,
    last_date: lastDate,
    total_posts: job.vacancies || 'See Notice',
    qualification: job.qualification,
    age_limit: job.ageLimit || '18–40 Years',
    application_fee: job.applicationFee || 'As per Notification',
    job_location: job.state || 'All India',
    notification_pdf_url: job.pdfUrl,
    apply_link: job.applyUrl,
    source_website: job.portalName,
    category:
      job.updateType === 'admit_card'
        ? 'Admit Card'
        : job.updateType === 'result'
          ? 'Result'
          : isUpcomingBadge
            ? 'Upcoming'
            : isClosingSoonBadge
              ? 'Last Date Near'
              : 'New Notification',
    update_type: job.updateType || 'application',
    is_active: lifecycle !== 'archive',
    is_approved: true,
    lifecycle,
    is_new_badge: isNewBadge,
    is_upcoming_badge: isUpcomingBadge,
    is_closing_soon_badge: isClosingSoonBadge,
    days_until_start: daysUntilStart,
    days_until_last_date: daysUntilLast,
    summary_hi: job.summaryHi,
    summary_en: job.summaryEn,
    created_at: job.publishedAt,
    updated_at: job.publishedAt,
  };
}

export const GovtJobsFeed: React.FC<GovtJobsFeedProps> = ({
  onNavigateToAdmin,
  onBackHome,
  preset,
}) => {
  const { language, t } = useLanguage();
  const { currentUser, isAdmin } = useAuth();

  const [autoFeed, setAutoFeed] = useState<GovtJobNotificationsResponse | null>(null);
  const [portalFeed, setPortalFeed] = useState<OfficialJobsFeedResponse | null>(null);
  const [adminJobNotifs, setAdminJobNotifs] = useState<AppNotification[]>([]);
  const [isLoading, setIsLoading] = useState<boolean>(true);
  const [isRefreshing, setIsRefreshing] = useState<boolean>(false);
  const [fetchError, setFetchError] = useState<string | null>(null);

  // Filters & Tabs
  const [lifecycleTab, setLifecycleTab] = useState<LifecycleTabFilter>(preset?.lifecycleTab ?? 'all');
  const [updateTypeFilter, setUpdateTypeFilter] = useState<UpdateTypeFilter>(preset?.updateTypeFilter ?? 'all');
  const [jobFilters, setJobFilters] = useState<JobsFilterValues>({ ...DEFAULT_JOBS_FILTER_VALUES });
  const [showAll, setShowAll] = useState<boolean>(false);

  // User Job Alerts Preferences Drawer
  const [showAlertPanel, setShowAlertPanel] = useState<boolean>(Boolean(preset?.openAlertPanel));
  const [alertPref, setAlertPref] = useState<UserJobAlertPreference>(() => {
    try {
      const saved = localStorage.getItem(ALERT_PREF_STORAGE_KEY);
      if (saved) return JSON.parse(saved) as UserJobAlertPreference;
    } catch {
      // ignore
    }
    return {
      userId: currentUser?.uid || 'guest-device',
      email: currentUser?.email || '',
      qualification: currentUser?.qualification || 'All',
      department: 'All',
      state: 'All',
      pushEnabled: true,
      emailEnabled: false,
      updatedAt: new Date().toISOString(),
    };
  });
  const [isSavingAlert, setIsSavingAlert] = useState<boolean>(false);
  const [alertStatusMsg, setAlertStatusMsg] = useState<string | null>(null);

  const [broadcastFeedback, setBroadcastFeedback] = useState<string | null>(null);
  const [broadcastingId, setBroadcastingId] = useState<string | null>(null);
  const [heroImgFailed, setHeroImgFailed] = useState(false);

  const todayIso = useMemo(
    () => autoFeed?.todayIso || new Date().toISOString().slice(0, 10),
    [autoFeed?.todayIso]
  );

  const loadNotifications = useCallback(async () => {
    try {
      const notifs = await fetchAllNotifications();
      setAdminJobNotifs(notifs.filter((n) => n.type === 'govt_job'));
    } catch {
      // ignore
    }
  }, []);

  const loadJobsData = useCallback(async (forceFetchNow = false) => {
    if (forceFetchNow) setIsRefreshing(true);
    else setIsLoading(true);
    setFetchError(null);

    try {
      if (forceFetchNow) {
        await fetch('/api/jobs/fetch-now', { method: 'POST' }).catch(() => undefined);
      }

      const [autoRes, legacyRes] = await Promise.all([
        fetch(`/api/jobs/notifications?filter=all${forceFetchNow ? '&refresh=1' : ''}`),
        fetch(`/api/jobs/official${forceFetchNow ? '?refresh=1' : ''}`),
      ]);

      const autoJson =
        autoRes.ok && (autoRes.headers.get('content-type') || '').includes('application/json');
      const legacyJson =
        legacyRes.ok && (legacyRes.headers.get('content-type') || '').includes('application/json');

      if (!autoJson && !legacyJson) {
        throw new Error('Failed to load jobs endpoints');
      }

      if (autoJson) {
        const autoData = (await autoRes.json()) as GovtJobNotificationsResponse;
        setAutoFeed(autoData);
      }
      if (legacyJson) {
        const legacyData = (await legacyRes.json()) as OfficialJobsFeedResponse;
        setPortalFeed(legacyData);
      }
    } catch (err) {
      console.warn('Official job feed fetch issue:', err);
      setFetchError(
        language === 'hi'
          ? 'सरकारी पोर्टल्स से डेटा लोड करने में अस्थायी समस्या आई। कृपया पुनः प्रयास करें।'
          : 'Unable to reach official job feeds right now. Please retry.'
      );
    } finally {
      setIsLoading(false);
      setIsRefreshing(false);
    }
  }, [language]);

  useEffect(() => {
    void loadJobsData(false);
    void loadNotifications();

    const onCloudUpdated = () => {
      void loadNotifications();
    };
    window.addEventListener(CLOUD_UPDATED_EVENT, onCloudUpdated);
    return () => window.removeEventListener(CLOUD_UPDATED_EVENT, onCloudUpdated);
  }, [loadJobsData, loadNotifications]);

  // Apply quick-jump presets triggered from the Header Jobs Portals dropdown
  useEffect(() => {
    if (!preset) return;
    if (preset.lifecycleTab) setLifecycleTab(preset.lifecycleTab);
    if (preset.updateTypeFilter) setUpdateTypeFilter(preset.updateTypeFilter);
    if (typeof preset.openAlertPanel === 'boolean') setShowAlertPanel(preset.openAlertPanel);
    setShowAll(false);
  }, [preset]);

  // Load saved server-side user job alert preferences when logged in
  useEffect(() => {
    const uid = currentUser?.uid || alertPref.userId;
    if (!uid) return;
    fetch(`/api/jobs/alerts/preferences?userId=${encodeURIComponent(uid)}`)
      .then((r) => (r.ok ? r.json() : null))
      .then((data: { ok?: boolean; preference?: UserJobAlertPreference } | null) => {
        if (data?.ok && data.preference) {
          setAlertPref(data.preference);
          try {
            localStorage.setItem(ALERT_PREF_STORAGE_KEY, JSON.stringify(data.preference));
          } catch {
            // ignore
          }
        }
      })
      .catch(() => undefined);
  }, [currentUser?.uid]);

  // Merge automated govt_job_notifications + admin broadcasts + legacy state boards cleanly with deduplication
  const unifiedJobs: GovtJobNotification[] = useMemo(() => {
    const primary = autoFeed?.notifications || [];
    const seen = new Set<string>();
    const merged: GovtJobNotification[] = [];

    const addIfUnique = (item: GovtJobNotification) => {
      const key = `${item.job_title.toLowerCase().trim()}|${item.notification_pdf_url.toLowerCase().trim()}`;
      if (!seen.has(key)) {
        seen.add(key);
        merged.push(item);
      }
    };

    for (const job of primary) {
      addIfUnique(job);
    }

    // Add Admin-broadcasted notifications if not already present
    for (const n of adminJobNotifs) {
      const releaseIso =
        n.notificationReleaseDate && /^\d{4}-\d{2}-\d{2}/.test(n.notificationReleaseDate)
          ? n.notificationReleaseDate.slice(0, 10)
          : n.timestamp.slice(0, 10);
      const startIso =
        n.applicationStartDate && /^\d{4}-\d{2}-\d{2}/.test(n.applicationStartDate)
          ? n.applicationStartDate.slice(0, 10)
          : releaseIso;
      const lastIso =
        n.lastDateIso && /^\d{4}-\d{2}-\d{2}/.test(n.lastDateIso)
          ? n.lastDateIso.slice(0, 10)
          : new Date(Date.now() + 20 * 86400000).toISOString().slice(0, 10);

      let lifecycle: JobLifecycleStage = 'active';
      if (startIso > todayIso) lifecycle = 'upcoming';
      else if (lastIso < todayIso) lifecycle = 'archive';

      addIfUnique({
        id: `broadcast-${n.id}`,
        job_title: n.titleEn,
        title_hi: n.titleHi,
        department: n.organization || 'Admin Broadcast',
        organization: n.organization || 'Official Admin Broadcast',
        notification_date: releaseIso,
        start_date: startIso,
        last_date: lastIso,
        total_posts: n.vacancies || 'See Notice',
        qualification: n.qualification || 'Graduate / B.Ed',
        age_limit: n.ageLimit || '18–40 Years',
        application_fee: n.applicationFee || 'See Official Notice',
        job_location: n.state || 'All India',
        notification_pdf_url: n.pdfUrl || n.applyUrl || 'https://ctet.nic.in/',
        apply_link: n.applyUrl || n.actionUrl || 'https://ctet.nic.in/',
        source_website: n.portalSource || 'Admin Broadcast',
        category: lifecycle === 'upcoming' ? 'Upcoming' : 'New Notification',
        update_type: n.updateType || 'application',
        is_active: lifecycle !== 'archive',
        is_approved: true,
        lifecycle,
        is_new_badge: diffDaysIso(todayIso, releaseIso) < 7,
        is_upcoming_badge: startIso > todayIso,
        is_closing_soon_badge: lifecycle === 'active' && diffDaysIso(lastIso, todayIso) < 7,
        days_until_start: diffDaysIso(startIso, todayIso),
        days_until_last_date: diffDaysIso(lastIso, todayIso),
        summary_hi: n.messageHi,
        summary_en: n.messageEn,
        created_at: n.timestamp,
        updated_at: n.timestamp,
      });
    }

    // Include remaining state-specific boards from legacy feed without duplicating primary items
    for (const pj of portalFeed?.jobs || []) {
      const u = normalizeLegacyToUnified(pj, todayIso);
      const titleKey = u.job_title.toLowerCase().trim();
      const alreadySimilar = merged.some(
        (m) =>
          m.job_title.toLowerCase().trim() === titleKey ||
          (m.notification_pdf_url === u.notification_pdf_url && m.organization === u.organization)
      );
      if (!alreadySimilar) {
        addIfUnique(u);
      }
    }

    return merged.sort((a, b) => b.notification_date.localeCompare(a.notification_date));
  }, [autoFeed?.notifications, adminJobNotifs, portalFeed?.jobs, todayIso]);

  // Top "🔔 New Notifications" Strip (< 7 days old & not archived)
  const topNewNotifications = useMemo(() => {
    const preferred =
      autoFeed?.newNotifications && autoFeed.newNotifications.length > 0
        ? autoFeed.newNotifications
        : unifiedJobs.filter((j) => j.is_new_badge && j.lifecycle !== 'archive');
    return preferred.slice(0, 6);
  }, [autoFeed?.newNotifications, unifiedJobs]);

  // Lifecycle Counts (Requirement #7)
  const lifecycleCounts = useMemo(
    () => ({
      all: unifiedJobs.length,
      upcoming: unifiedJobs.filter((j) => j.lifecycle === 'upcoming').length,
      active: unifiedJobs.filter((j) => j.lifecycle === 'active').length,
      archive: unifiedJobs.filter((j) => j.lifecycle === 'archive').length,
    }),
    [unifiedJobs]
  );

  // Update Type Counts
  const updateTypeCounts = useMemo(
    () => ({
      all: unifiedJobs.length,
      application: unifiedJobs.filter((j) => (j.update_type || 'application') === 'application').length,
      result: unifiedJobs.filter((j) => j.update_type === 'result' || j.category === 'Result').length,
      admit_card: unifiedJobs.filter(
        (j) => j.update_type === 'admit_card' || j.category === 'Admit Card'
      ).length,
      other_vacancy: unifiedJobs.filter((j) => j.update_type === 'other_vacancy').length,
    }),
    [unifiedJobs]
  );

  const stateOptionsList = useMemo(() => {
    const counts = new Map<string, number>();
    for (const j of unifiedJobs) {
      const st = j.job_location || 'All India';
      counts.set(st, (counts.get(st) || 0) + 1);
    }
    return Array.from(counts.entries())
      .map(([name, count]) => ({ name, count }))
      .sort((a, b) => {
        if (a.name.startsWith('All India')) return -1;
        if (b.name.startsWith('All India')) return 1;
        return a.name.localeCompare(b.name);
      });
  }, [unifiedJobs]);

  // Apply Filters + Sort (`notification_date DESC` default) via shared JobsFilter helper
  const filteredJobs = useMemo(
    () =>
      applyGovtJobsFilters(unifiedJobs, jobFilters, {
        lifecycleTab,
        updateTypeFilter,
      }),
    [unifiedJobs, jobFilters, lifecycleTab, updateTypeFilter]
  );

  const hasActiveFilters =
    lifecycleTab !== 'all' ||
    updateTypeFilter !== 'all' ||
    jobFilters.department !== 'all' ||
    jobFilters.qualification !== 'all' ||
    jobFilters.state !== 'all' ||
    jobFilters.deadline !== 'all' ||
    jobFilters.searchQuery.trim() !== '';

  const resetAllFilters = () => {
    setLifecycleTab('all');
    setUpdateTypeFilter('all');
    setJobFilters({ ...DEFAULT_JOBS_FILTER_VALUES });
    setShowAll(false);
  };

  const defaultVisibleLimit = hasActiveFilters ? 12 : 10;
  const visibleJobs = showAll ? filteredJobs : filteredJobs.slice(0, defaultVisibleLimit);

  const handleSaveAlertPreferences = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsSavingAlert(true);
    setAlertStatusMsg(null);
    try {
      const uid = currentUser?.uid || alertPref.userId || `guest-${Date.now()}`;
      if (alertPref.pushEnabled && typeof window !== 'undefined' && 'Notification' in window) {
        if (Notification.permission === 'default') {
          await requestFCMToken(uid).catch(() => null);
        }
      }

      const payload: UserJobAlertPreference = {
        ...alertPref,
        userId: uid,
        email: alertPref.email || currentUser?.email || '',
        updatedAt: new Date().toISOString(),
      };

      const res = await fetch('/api/jobs/alerts/preferences', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });
      const data = (await res.json()) as {
        ok?: boolean;
        preference?: UserJobAlertPreference;
        matchedJobs?: GovtJobNotification[];
      };

      const saved = data.preference || payload;
      setAlertPref(saved);
      try {
        localStorage.setItem(ALERT_PREF_STORAGE_KEY, JSON.stringify(saved));
      } catch {
        // ignore
      }

      const matchCount = data.matchedJobs?.length ?? 0;
      setAlertStatusMsg(
        language === 'hi'
          ? `✅ जॉब अलर्ट सुरक्षित! आपकी योग्यता/विभाग से ${matchCount} सक्रिय नौकरियां मेल खाती हैं।`
          : `✅ Job Alert saved! ${matchCount} active opening(s) match your criteria now.`
      );
      setTimeout(() => setAlertStatusMsg(null), 5000);
    } catch {
      setAlertStatusMsg(
        language === 'hi'
          ? 'अलर्ट सेटिंग सहेजने में समस्या आई।'
          : 'Failed to save job alert preferences.'
      );
    } finally {
      setIsSavingAlert(false);
    }
  };

  const handleBroadcastJob = async (job: GovtJobNotification) => {
    if (!isAdmin) return;
    setBroadcastingId(job.id);
    try {
      await broadcastNotification({
        titleHi: job.title_hi || job.job_title,
        titleEn: job.job_title,
        messageHi: job.summary_hi || `${job.organization} — ${job.total_posts}`,
        messageEn: job.summary_en || `${job.organization} — ${job.total_posts}`,
        type: 'govt_job',
        targetAudience: 'all',
        organization: job.organization,
        postName: job.job_title,
        state: job.job_location,
        jobScope: job.job_location.toLowerCase().includes('all india') ? 'Central Govt' : 'State Govt',
        updateType: job.update_type || 'application',
        portalSource: job.source_website,
        vacancies: job.total_posts,
        qualification: job.qualification,
        applicationFee: job.application_fee,
        ageLimit: job.age_limit,
        notificationReleaseDate: job.notification_date,
        applicationStartDate: job.start_date,
        lastDate: job.last_date,
        lastDateIso: job.last_date,
        applyUrl: job.apply_link,
        pdfUrl: job.notification_pdf_url,
        actionUrl: job.apply_link,
        createdBy: currentUser?.email || 'aaravitssolutions@gmail.com',
      });
      await loadNotifications();
      setBroadcastFeedback(
        language === 'hi'
          ? `प्रसारित किया गया: ${job.source_website} सूचना सभी उपयोगकर्ताओं के लिए लाइव है।`
          : `Broadcast published: ${job.source_website} job alert dispatched.`
      );
      setTimeout(() => setBroadcastFeedback(null), 4000);
    } finally {
      setBroadcastingId(null);
    }
  };

  const renderCountdownLabel = (job: GovtJobNotification): { text: string; toneClass: string } => {
    if (job.lifecycle === 'upcoming') {
      const d = job.days_until_start ?? diffDaysIso(job.start_date, todayIso);
      return {
        text:
          language === 'hi'
            ? `${Math.max(1, d)} दिन में शुरू`
            : `Opens in ${Math.max(1, d)}d`,
        toneClass: 'text-sky-700 dark:text-sky-300 bg-sky-500/10 border-sky-500/30',
      };
    }
    if (job.lifecycle === 'archive') {
      return {
        text: language === 'hi' ? 'अंतिम तिथि समाप्त (Archive)' : 'Closed · Archived',
        toneClass: 'text-slate-600 dark:text-slate-400 bg-slate-500/10 border-slate-500/30',
      };
    }
    const left = job.days_until_last_date ?? diffDaysIso(job.last_date, todayIso);
    if (left === 0) {
      return {
        text: language === 'hi' ? 'आज अंतिम तिथि!' : 'Closes Today!',
        toneClass: 'text-red-600 dark:text-red-400 bg-red-500/10 border-red-500/30',
      };
    }
    if (left < 7) {
      return {
        text: language === 'hi' ? `${left} दिन शेष` : `${left} days left`,
        toneClass: 'text-amber-700 dark:text-amber-300 bg-amber-500/15 border-amber-500/40',
      };
    }
    return {
      text: language === 'hi' ? `${left} दिन शेष` : `${left}d remaining`,
      toneClass: 'text-emerald-700 dark:text-emerald-400 bg-emerald-500/10 border-emerald-500/30',
    };
  };

  const [selectedQuickPortalId, setSelectedQuickPortalId] = useState<string>('');
  const portalQuickOptions: DropdownOption<string>[] = useMemo(() => {
    if (!portalFeed?.portals) return [];
    return portalFeed.portals.map((p) => ({
      value: p.id,
      label: p.shortName,
      sublabel: p.applyUrl.replace(/^https?:\/\//, ''),
      badge: p.liveReachable ? (language === 'hi' ? 'लाइव' : 'Live') : 'Link',
      dotClass: p.liveReachable ? 'bg-emerald-500' : 'bg-slate-400',
    }));
  }, [portalFeed?.portals, language]);

  const activeQuickPortal = useMemo(() => {
    if (!portalFeed?.portals?.length) return null;
    return portalFeed.portals.find((p) => p.id === selectedQuickPortalId) || portalFeed.portals[0];
  }, [portalFeed?.portals, selectedQuickPortalId]);

  return (
    <section
      aria-labelledby="govt-jobs-heading"
      className="bg-tm-surface border border-tm-border rounded-2xl p-5 sm:p-8 space-y-6 animate-fadeIn"
    >
      {/* Header Row with Editorial Banner */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-center border-b border-tm-border pb-6">
        <div className="lg:col-span-7 space-y-4">
          <div className="space-y-1.5">
            {onBackHome && (
              <button
                type="button"
                onClick={onBackHome}
                className="text-xs font-bold text-tm-text-muted hover:text-tm-accent transition-colors inline-flex items-center gap-1 mb-1"
              >
                <span>← {language === 'hi' ? 'होम पेज पर लौटें' : 'Back to Home'}</span>
              </button>
            )}
            <div className="flex flex-wrap items-center gap-2 text-xs font-semibold text-tm-accent tabular-nums">
              <span>
                {language === 'hi'
                  ? 'स्वचालित 6-घंटे सरकारी नौकरी एवं आगामी भर्ती पोर्टल'
                  : 'Auto-Synced Official Govt Jobs & Upcoming Openings'}
              </span>
              <span aria-hidden="true" className="text-tm-text-muted">·</span>
              <span className="text-emerald-700 dark:text-emerald-400">
                UPSC · SSC · Railway · Banking · Teaching · State PSC
              </span>
              {autoFeed?.fromCache && (
                <>
                  <span aria-hidden="true" className="text-tm-text-muted">·</span>
                  <span className="text-tm-text-muted">
                    1h Cache ({autoFeed.cacheBackend === 'redis' ? 'Redis' : 'Memory'})
                  </span>
                </>
              )}
            </div>

            <h1
              id="govt-jobs-heading"
              className="text-xl sm:text-2xl lg:text-3xl font-extrabold text-tm-text tracking-tight text-balance"
            >
              {t('govtJobsTitle')}
            </h1>

            <p className="text-xs sm:text-sm text-tm-text-soft leading-relaxed">
              {t('govtJobsSubtitle')}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => setShowAlertPanel((v) => !v)}
              className={`px-3.5 py-2 rounded-xl border text-xs font-bold flex items-center gap-1.5 transition-colors whitespace-nowrap ${
                showAlertPanel
                  ? 'bg-amber-500/15 border-amber-500/40 text-amber-700 dark:text-amber-300'
                  : 'bg-tm-bg hover:bg-tm-surface-alt border-tm-border text-tm-text'
              }`}
            >
              <BellRing className="w-3.5 h-3.5 text-tm-accent" />
              <span>{language === 'hi' ? 'जॉब अलर्ट सेट करें' : 'Set Job Alerts'}</span>
            </button>

            {isAdmin && onNavigateToAdmin && (
              <button
                type="button"
                onClick={onNavigateToAdmin}
                className="px-3.5 py-2 rounded-xl bg-tm-bg hover:bg-tm-surface-alt border border-tm-border text-tm-text text-xs font-bold flex items-center gap-1.5 whitespace-nowrap"
              >
                <Megaphone className="w-3.5 h-3.5 text-tm-accent" />
                <span>{language === 'hi' ? 'एडमिन मैनेजर' : 'Admin Jobs Console'}</span>
              </button>
            )}

            <button
              type="button"
              onClick={() => void loadJobsData(true)}
              disabled={isRefreshing}
              className="px-4 py-2 rounded-xl bg-tm-accent hover:bg-tm-accent-hover text-tm-accent-fg text-xs font-bold flex items-center gap-2 transition-colors whitespace-nowrap disabled:opacity-60"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${isRefreshing ? 'animate-spin' : ''}`} />
              <span>
                {isRefreshing
                  ? language === 'hi'
                    ? 'सिंक हो रहा है...'
                    : 'Fetching...'
                  : t('syncPortals')}
              </span>
            </button>
          </div>
        </div>

        <div className="lg:col-span-5">
          <div className="relative aspect-[16/9] rounded-2xl overflow-hidden border border-tm-border bg-slate-900 shadow-md group">
            {!heroImgFailed ? (
              <img
                src={heroGovtJobsImg}
                alt={
                  language === 'hi'
                    ? 'आधिकारिक सरकारी नौकरी व शिक्षक भर्ती पोर्टल'
                    : 'Official Government Recruitment & Teaching Jobs Desk'
                }
                referrerPolicy="no-referrer"
                onError={() => setHeroImgFailed(true)}
                className="w-full h-full object-cover object-center group-hover:scale-[1.03] transition-transform duration-500"
              />
            ) : (
              <div className="w-full h-full bg-gradient-to-br from-blue-950 via-slate-900 to-slate-950" />
            )}
            <div className="absolute inset-0 bg-gradient-to-t from-slate-950/90 via-slate-950/30 to-transparent" />
            <div className="absolute inset-x-0 bottom-0 p-3.5 text-white flex items-center justify-between gap-2">
              <div className="min-w-0">
                <p className="text-[11px] font-bold text-amber-300 uppercase tracking-wider truncate">
                  {language === 'hi' ? 'सत्यापित आधिकारिक स्रोत' : 'Verified .gov.in & .nic.in Feed'}
                </p>
                <p className="text-xs font-semibold text-blue-100 truncate">
                  {language === 'hi'
                    ? 'सीधे आवेदन लिंक, अंतिम तिथि व PDF अधिसूचना'
                    : 'Direct official circulars, admit cards & result updates'}
                </p>
              </div>
              <ShieldCheck className="w-5 h-5 text-emerald-400 shrink-0" />
            </div>
          </div>
        </div>
      </div>

      {/* Quick Official Govt Recruitment Portal Dropdown Directory */}
      {portalFeed?.portals && portalFeed.portals.length > 0 && (
        <div className="bg-tm-bg border border-tm-border rounded-xl p-4 flex flex-col lg:flex-row lg:items-center justify-between gap-3">
          <div className="space-y-0.5 shrink-0">
            <p className="text-xs font-bold text-tm-text flex items-center gap-1.5">
              <Globe className="w-4 h-4 text-tm-accent shrink-0" />
              <span>
                {language === 'hi'
                  ? 'आधिकारिक सरकारी पोर्टल डायरेक्ट ड्रॉपडाउन (.gov.in / .nic.in)'
                  : 'Official Government Portals Directory (.gov.in / .nic.in)'}
              </span>
            </p>
            <p className="text-[11px] text-tm-text-muted">
              {language === 'hi'
                ? 'किसी भी सत्यापित भर्ती वेबसाइट को चुनें और सीधे नया टैब खोलें'
                : 'Select any verified recruitment portal from the dropdown to launch directly'}
            </p>
          </div>

          <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2 flex-1 lg:max-w-xl">
            <div className="flex-1 min-w-0">
              <SelectDropdown
                value={activeQuickPortal?.id || ''}
                options={portalQuickOptions}
                searchable
                compact
                searchPlaceholder={language === 'hi' ? 'पोर्टल खोजें (जैसे CTET, UPPSC, SSC)...' : 'Search official portal...'}
                onChange={(nextId) => setSelectedQuickPortalId(nextId)}
              />
            </div>
            {activeQuickPortal && (
              <a
                href={activeQuickPortal.applyUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="min-h-[38px] px-4 py-2 rounded-xl bg-tm-accent hover:bg-tm-accent-hover text-tm-accent-fg text-xs font-bold flex items-center justify-center gap-1.5 transition-colors whitespace-nowrap shrink-0"
              >
                <span>{language === 'hi' ? 'आधिकारिक पोर्टल खोलें' : 'Open Official Portal'}</span>
                <ExternalLink className="w-3.5 h-3.5" />
              </a>
            )}
          </div>
        </div>
      )}

      {/* User Job Alert Subscription Drawer */}
      {showAlertPanel && (
        <form
          onSubmit={handleSaveAlertPreferences}
          className="bg-tm-bg border-2 border-tm-accent/40 rounded-2xl p-4 sm:p-5 space-y-4"
        >
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h3 className="text-sm font-black text-tm-text flex items-center gap-2">
                <BellRing className="w-4 h-4 text-tm-accent" />
                <span>
                  {language === 'hi'
                    ? 'कस्टम सरकारी नौकरी पुश व ईमेल अलर्ट सेटिंग्स'
                    : 'Custom Job Alert Subscription (Push & Email)'}
                </span>
              </h3>
              <p className="text-xs text-tm-text-muted mt-0.5">
                {language === 'hi'
                  ? 'जब भी आपकी योग्यता, विभाग या राज्य से मेल खाती नई भर्ती जुड़ेगी, तुरंत सूचना मिलेगी।'
                  : 'Receive instant alerts whenever a new job matching your qualification, department, or state is published.'}
              </p>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
            <SelectDropdown
              label={language === 'hi' ? 'योग्यता (Qualification)' : 'Qualification'}
              value={alertPref.qualification}
              compact
              options={[
                { value: 'All', label: 'All Qualifications' },
                { value: '10th', label: '10th Pass' },
                { value: '12th', label: '12th Pass' },
                { value: 'Graduate', label: 'Graduate / Bachelor Degree' },
                { value: 'B.Ed', label: 'B.Ed' },
                { value: 'D.El.Ed', label: 'D.El.Ed / B.T.C' },
                { value: 'Diploma', label: 'ITI / Diploma' },
              ]}
              onChange={(val) => setAlertPref({ ...alertPref, qualification: val })}
            />

            <SelectDropdown
              label={language === 'hi' ? 'विभाग (Department)' : 'Department'}
              value={alertPref.department}
              compact
              options={[
                { value: 'All', label: 'All Departments' },
                { value: 'Teaching', label: 'Teaching & TET' },
                { value: 'Railway', label: 'Railway (RRB)' },
                { value: 'SSC', label: 'SSC' },
                { value: 'UPSC', label: 'UPSC' },
                { value: 'Banking', label: 'Banking (IBPS / SBI)' },
                { value: 'Police', label: 'Police & Defence' },
                { value: 'State PSC', label: 'State PSC' },
              ]}
              onChange={(val) => setAlertPref({ ...alertPref, department: val })}
            />

            <SelectDropdown
              label={language === 'hi' ? 'राज्य (State)' : 'State Preference'}
              value={alertPref.state}
              compact
              searchable
              options={[
                { value: 'All', label: 'All States & Central' },
                ...stateOptionsList.map((st) => ({ value: st.name, label: st.name })),
              ]}
              onChange={(val) => setAlertPref({ ...alertPref, state: val })}
            />

            <div>
              <label className="block text-[11px] font-bold text-tm-text-muted mb-1.5">
                {language === 'hi' ? 'अलर्ट ईमेल (Optional)' : 'Alert Email (Optional)'}
              </label>
              <input
                type="email"
                value={alertPref.email || ''}
                onChange={(e) => setAlertPref({ ...alertPref, email: e.target.value })}
                placeholder="student@example.com"
                className="w-full min-h-[38px] bg-tm-surface border border-tm-border rounded-xl px-3 py-1.5 text-xs text-tm-text"
              />
            </div>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
            <div className="flex flex-wrap items-center gap-4 text-xs">
              <label className="flex items-center gap-2 font-bold text-tm-text cursor-pointer">
                <input
                  type="checkbox"
                  checked={alertPref.pushEnabled}
                  onChange={(e) => setAlertPref({ ...alertPref, pushEnabled: e.target.checked })}
                  className="accent-tm-accent w-4 h-4"
                />
                <span>{language === 'hi' ? 'पुश नोटिफिकेशन अलर्ट' : 'Push Notification Alert'}</span>
              </label>
              <label className="flex items-center gap-2 font-bold text-tm-text cursor-pointer">
                <input
                  type="checkbox"
                  checked={alertPref.emailEnabled}
                  onChange={(e) => setAlertPref({ ...alertPref, emailEnabled: e.target.checked })}
                  className="accent-tm-accent w-4 h-4"
                />
                <span>{language === 'hi' ? 'ईमेल अलर्ट सक्रिय करें' : 'Email Alert'}</span>
              </label>
            </div>

            <button
              type="submit"
              disabled={isSavingAlert}
              className="px-4 py-2 rounded-xl bg-tm-accent hover:bg-tm-accent-hover text-tm-accent-fg text-xs font-black flex items-center gap-1.5"
            >
              <CheckCircle2 className="w-3.5 h-3.5" />
              <span>
                {isSavingAlert
                  ? '...'
                  : language === 'hi'
                    ? 'अलर्ट सेटिंग सहेजें'
                    : 'Save Job Alert Preferences'}
              </span>
            </button>
          </div>

          {alertStatusMsg && (
            <p className="text-xs font-bold text-emerald-700 dark:text-emerald-400">
              {alertStatusMsg}
            </p>
          )}
        </form>
      )}

      {broadcastFeedback && (
        <div
          role="status"
          className="bg-emerald-500/10 border border-emerald-500/30 text-emerald-700 dark:text-emerald-300 px-4 py-2.5 rounded-xl text-xs sm:text-sm font-semibold flex items-center gap-2"
        >
          <CheckCircle2 className="w-4 h-4 shrink-0" />
          <span>{broadcastFeedback}</span>
        </div>
      )}

      {/* TOP SECTION: "🔔 New Notifications" (Requirement #3) */}
      {topNewNotifications.length > 0 && (
        <div className="bg-tm-bg border border-tm-accent/40 rounded-2xl p-4 sm:p-5 space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h3 className="text-sm sm:text-base font-black text-tm-text flex items-center gap-2">
              <span aria-hidden="true">🔔</span>
              <span>
                {language === 'hi' ? 'नई अधिसूचनाएं (New Notifications)' : 'New Notifications'}
              </span>
              <span className="px-2 py-0.5 rounded-md bg-tm-accent/15 text-tm-accent text-[11px] font-black tabular-nums">
                {topNewNotifications.length} {language === 'hi' ? 'नवीनतम' : 'Latest (<7d)'}
              </span>
            </h3>
            <span className="text-[11px] text-tm-text-muted">
              {language === 'hi' ? 'पिछले 7 दिनों में जारी अधिसूचनाएं' : 'Published in last 7 days'}
            </span>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-2.5">
            {topNewNotifications.map((item) => {
              const countdown = renderCountdownLabel(item);
              const pdfHref = getSafePdfHref(item.notification_pdf_url, item.job_title);
              return (
                <div
                  key={`top-new-${item.id}`}
                  className="bg-tm-surface border border-tm-border hover:border-tm-accent/60 rounded-xl p-3 flex flex-col justify-between gap-2 transition-colors"
                >
                  <div className="space-y-1">
                    <div className="flex flex-wrap items-center gap-1.5 text-[10px] font-black uppercase">
                      <span className="px-1.5 py-0.5 rounded bg-emerald-500 text-white">NEW</span>
                      {item.is_upcoming_badge && (
                        <span className="px-1.5 py-0.5 rounded bg-sky-500 text-white">UPCOMING</span>
                      )}
                      {item.is_closing_soon_badge && (
                        <span className="px-1.5 py-0.5 rounded bg-amber-500 text-slate-950">
                          CLOSING SOON
                        </span>
                      )}
                      <span className="text-tm-text-muted ml-auto tabular-nums">
                        {formatDateDisplay(item.notification_date)}
                      </span>
                    </div>

                    <p className="text-xs font-bold text-tm-text line-clamp-2 leading-snug">
                      {language === 'hi' && item.title_hi ? item.title_hi : item.job_title}
                    </p>
                    <p className="text-[11px] text-tm-text-soft truncate">
                      {item.department} · <strong className="text-tm-accent">{item.total_posts}</strong>
                    </p>
                  </div>

                  <div className="flex items-center justify-between gap-2 pt-1.5 border-t border-tm-border/70 text-[11px]">
                    <span className={`px-2 py-0.5 rounded border font-bold tabular-nums ${countdown.toneClass}`}>
                      {countdown.text}
                    </span>
                    <div className="flex items-center gap-2 shrink-0">
                      <a
                        href={pdfHref}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="text-tm-text-soft hover:text-tm-text font-semibold"
                        title="Download Notification PDF"
                      >
                        PDF
                      </a>
                      <a
                        href={item.apply_link}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="text-tm-accent hover:underline font-black flex items-center gap-0.5"
                      >
                        <span>{language === 'hi' ? 'Apply' : 'Apply'}</span>
                        <ExternalLink className="w-3 h-3" />
                      </a>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* LIFECYCLE TABS: Upcoming Opening / Active / All / Archive (Requirement #7) */}
      <div
        role="tablist"
        aria-label={language === 'hi' ? 'भर्ती जीवनचक्र अनुभाग' : 'Job opening lifecycle tabs'}
        className="grid grid-cols-2 sm:grid-cols-4 gap-2.5"
      >
        {(
          [
            {
              id: 'upcoming' as LifecycleTabFilter,
              labelHi: 'आगामी भर्तियां (Upcoming)',
              labelEn: 'Upcoming Opening',
              subHi: 'आवेदन शीघ्र प्रारंभ',
              subEn: 'start_date > today',
              count: lifecycleCounts.upcoming,
              Icon: Sparkles,
              accent: 'text-sky-600 dark:text-sky-400',
            },
            {
              id: 'active' as LifecycleTabFilter,
              labelHi: 'सक्रिय भर्तियां (Active)',
              labelEn: 'Active Openings',
              subHi: 'आवेदन विंडो चालू',
              subEn: 'Open for Application',
              count: lifecycleCounts.active,
              Icon: CheckCircle2,
              accent: 'text-emerald-600 dark:text-emerald-400',
            },
            {
              id: 'all' as LifecycleTabFilter,
              labelHi: 'सभी सरकारी भर्तियां',
              labelEn: 'All Notifications',
              subHi: 'संपूर्ण संयुक्त सूची',
              subEn: 'Latest Released First',
              count: lifecycleCounts.all,
              Icon: Layers,
              accent: 'text-tm-accent',
            },
            {
              id: 'archive' as LifecycleTabFilter,
              labelHi: 'आर्काइव (समाप्त)',
              labelEn: 'Archive',
              subHi: 'अंतिम तिथि समाप्त',
              subEn: 'Past Deadlines',
              count: lifecycleCounts.archive,
              Icon: Archive,
              accent: 'text-slate-500',
            },
          ]
        ).map((tab) => {
          const isSelected = lifecycleTab === tab.id;
          const IconComp = tab.Icon;
          return (
            <button
              key={tab.id}
              type="button"
              role="tab"
              aria-selected={isSelected}
              onClick={() => {
                setLifecycleTab(tab.id);
                setShowAll(false);
              }}
              className={`text-left rounded-xl border p-3 transition-all flex flex-col justify-between gap-1 ${
                isSelected
                  ? 'bg-tm-accent/10 border-tm-accent ring-1 ring-tm-accent/30'
                  : 'bg-tm-bg border-tm-border hover:border-tm-accent/50'
              }`}
            >
              <div className="flex items-center justify-between gap-2">
                <span
                  className={`inline-flex items-center gap-1.5 text-xs font-extrabold ${
                    isSelected ? 'text-tm-accent' : 'text-tm-text'
                  }`}
                >
                  <IconComp className={`w-3.5 h-3.5 shrink-0 ${tab.accent}`} />
                  <span className="truncate">{language === 'hi' ? tab.labelHi : tab.labelEn}</span>
                </span>
                <span
                  className={`text-xs font-black tabular-nums px-1.5 py-0.5 rounded-md ${
                    isSelected
                      ? 'bg-tm-accent text-tm-accent-fg'
                      : 'bg-tm-surface border border-tm-border text-tm-text-soft'
                  }`}
                >
                  {tab.count}
                </span>
              </div>
              <p className="text-[11px] text-tm-text-muted truncate">
                {language === 'hi' ? tab.subHi : tab.subEn}
              </p>
            </button>
          );
        })}
      </div>

      {/* Update Type Pills (Application Details / Result Announced / Admit Cards / Other) */}
      <div className="flex flex-wrap items-center gap-2">
        {(
          [
            { id: 'all', labelHi: 'सभी श्रेणियां', labelEn: 'All Types', count: updateTypeCounts.all, Icon: Layers },
            { id: 'application', labelHi: 'आवेदन फॉर्म', labelEn: 'Applications', count: updateTypeCounts.application, Icon: FileCheck2 },
            { id: 'admit_card', labelHi: 'एडमिट कार्ड', labelEn: 'Admit Cards', count: updateTypeCounts.admit_card, Icon: Ticket },
            { id: 'result', labelHi: 'घोषित परिणाम', labelEn: 'Results', count: updateTypeCounts.result, Icon: Award },
            { id: 'other_vacancy', labelHi: 'उत्तर कुंजी व अन्य', labelEn: 'Other & Keys', count: updateTypeCounts.other_vacancy, Icon: ShieldCheck },
          ] as const
        ).map((item) => {
          const IconC = item.Icon;
          const active = updateTypeFilter === item.id;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => {
                setUpdateTypeFilter(item.id);
                setShowAll(false);
              }}
              className={`px-3 py-1.5 rounded-xl border text-xs font-bold flex items-center gap-1.5 transition-colors tabular-nums ${
                active
                  ? 'bg-tm-accent text-tm-accent-fg border-tm-accent'
                  : 'bg-tm-bg border-tm-border text-tm-text-soft hover:text-tm-text'
              }`}
            >
              <IconC className="w-3.5 h-3.5" />
              <span>{language === 'hi' ? item.labelHi : item.labelEn}</span>
              <span className="opacity-75">({item.count})</span>
            </button>
          );
        })}
      </div>

      {/* Dedicated JobsFilter Component: Department, Qualification Level, State + Deadline & Sort */}
      <JobsFilter
        notifications={unifiedJobs}
        serverFilterFacets={autoFeed?.filters}
        values={jobFilters}
        onChange={(nextValues) => {
          setJobFilters(nextValues);
          setShowAll(false);
        }}
        filteredCount={filteredJobs.length}
        visibleCount={visibleJobs.length}
        hasExternalActiveFilters={lifecycleTab !== 'all' || updateTypeFilter !== 'all'}
        onResetAll={resetAllFilters}
      />

      {/* Job Cards List */}
      {isLoading ? (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {[1, 2, 3, 4].map((sk) => (
            <div
              key={sk}
              className="bg-tm-bg border border-tm-border rounded-xl p-5 space-y-3 animate-pulse"
            >
              <div className="h-3 w-40 bg-tm-surface-alt rounded" />
              <div className="h-5 w-4/5 bg-tm-surface-alt rounded" />
              <div className="h-16 w-full bg-tm-surface-alt rounded" />
            </div>
          ))}
        </div>
      ) : fetchError && filteredJobs.length === 0 ? (
        <div className="bg-tm-bg border border-tm-border rounded-xl p-6 text-center space-y-3">
          <p className="text-sm font-semibold text-tm-text">{fetchError}</p>
          <button
            type="button"
            onClick={() => void loadJobsData(true)}
            className="px-4 py-2 rounded-xl bg-tm-accent text-tm-accent-fg text-xs font-bold"
          >
            {t('syncPortals')}
          </button>
        </div>
      ) : filteredJobs.length === 0 ? (
        <div className="bg-tm-bg border border-tm-border rounded-xl p-8 text-center space-y-2.5">
          <Briefcase className="w-8 h-8 text-tm-text-muted mx-auto" />
          <p className="text-sm font-bold text-tm-text">
            {language === 'hi'
              ? 'चयनित फ़िल्टर के लिए कोई भर्ती सूचना नहीं मिली।'
              : 'No job notifications matched the selected filters.'}
          </p>
          <button
            type="button"
            onClick={resetAllFilters}
            className="px-4 py-2 rounded-lg bg-tm-accent text-tm-accent-fg text-xs font-bold"
          >
            {language === 'hi' ? 'फ़िल्टर रीसेट करें' : 'Reset All Filters'}
          </button>
        </div>
      ) : (
        <>
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
            {visibleJobs.map((job) => {
              const countdown = renderCountdownLabel(job);
              const pdfHref = getSafePdfHref(job.notification_pdf_url, job.job_title);

              return (
                <article
                  key={job.id}
                  className="bg-tm-bg border border-tm-border hover:border-tm-accent/60 rounded-xl p-5 flex flex-col justify-between gap-4 transition-colors"
                >
                  <div className="space-y-3">
                    {/* Badges & Metadata Row */}
                    <div className="flex flex-wrap items-center justify-between gap-2 text-xs tabular-nums">
                      <div className="flex flex-wrap items-center gap-1.5">
                        {job.is_new_badge && (
                          <span className="px-2 py-0.5 rounded-md bg-emerald-600 text-white text-[10px] font-black uppercase">
                            NEW
                          </span>
                        )}
                        {job.is_upcoming_badge && (
                          <span className="px-2 py-0.5 rounded-md bg-sky-600 text-white text-[10px] font-black uppercase">
                            UPCOMING
                          </span>
                        )}
                        {job.is_closing_soon_badge && (
                          <span className="px-2 py-0.5 rounded-md bg-amber-500 text-slate-950 text-[10px] font-black uppercase">
                            CLOSING SOON
                          </span>
                        )}
                        {job.lifecycle === 'archive' && (
                          <span className="px-2 py-0.5 rounded-md bg-slate-500/20 text-slate-600 dark:text-slate-400 text-[10px] font-black uppercase">
                            ARCHIVE
                          </span>
                        )}
                        <span className="font-bold text-tm-accent">{job.department}</span>
                        <span aria-hidden="true" className="text-tm-text-muted">·</span>
                        <span className="font-semibold text-tm-text">{job.job_location}</span>
                      </div>

                      <span className={`px-2 py-0.5 rounded-lg border text-[11px] font-bold ${countdown.toneClass}`}>
                        {countdown.text}
                      </span>
                    </div>

                    {/* Title & Summary */}
                    <div className="space-y-1">
                      <h3 className="text-base font-bold text-tm-text leading-snug">
                        {language === 'hi' && job.title_hi ? job.title_hi : job.job_title}
                      </h3>
                      {(job.summary_hi || job.summary_en) && (
                        <p className="text-xs text-tm-text-soft leading-relaxed">
                          {language === 'hi'
                            ? job.summary_hi || job.summary_en
                            : job.summary_en || job.summary_hi}
                        </p>
                      )}
                    </div>

                    {/* Structured Key Recruitment Specs */}
                    <dl className="grid grid-cols-2 sm:grid-cols-3 gap-2.5 bg-tm-surface/70 border border-tm-border rounded-lg p-3 text-xs tabular-nums">
                      <div className="min-w-0">
                        <dt className="text-[10px] font-semibold uppercase tracking-wide text-tm-text-muted">
                          {language === 'hi' ? 'कुल पद (Posts)' : 'Total Posts'}
                        </dt>
                        <dd className="font-black text-tm-accent truncate" title={job.total_posts}>
                          {job.total_posts}
                        </dd>
                      </div>

                      <div className="min-w-0">
                        <dt className="text-[10px] font-semibold uppercase tracking-wide text-tm-text-muted">
                          {language === 'hi' ? 'जारी तिथि' : 'Notification Date'}
                        </dt>
                        <dd className="font-bold text-tm-text truncate">
                          {formatDateDisplay(job.notification_date)}
                        </dd>
                      </div>

                      <div className="min-w-0">
                        <dt className="text-[10px] font-semibold uppercase tracking-wide text-tm-text-muted">
                          {language === 'hi' ? 'आवेदन प्रारंभ' : 'Start Date'}
                        </dt>
                        <dd className="font-semibold text-tm-text-soft truncate">
                          {formatDateDisplay(job.start_date)}
                        </dd>
                      </div>

                      <div className="min-w-0">
                        <dt className="text-[10px] font-semibold uppercase tracking-wide text-tm-text-muted">
                          {language === 'hi' ? 'अंतिम तिथि' : 'Last Date'}
                        </dt>
                        <dd className="font-bold text-amber-700 dark:text-amber-400 truncate">
                          {formatDateDisplay(job.last_date)}
                        </dd>
                      </div>

                      <div className="min-w-0">
                        <dt className="text-[10px] font-semibold uppercase tracking-wide text-tm-text-muted">
                          {language === 'hi' ? 'आयु सीमा' : 'Age Limit'}
                        </dt>
                        <dd className="font-semibold text-tm-text-soft truncate">
                          {job.age_limit}
                        </dd>
                      </div>

                      <div className="min-w-0">
                        <dt className="text-[10px] font-semibold uppercase tracking-wide text-tm-text-muted">
                          {language === 'hi' ? 'स्रोत पोर्टल' : 'Source'}
                        </dt>
                        <dd className="font-semibold text-emerald-700 dark:text-emerald-400 truncate">
                          {job.source_website}
                        </dd>
                      </div>
                    </dl>

                    {/* Fee & Qualification Metadata */}
                    <div className="bg-tm-surface/50 border border-tm-border/80 rounded-lg px-3 py-2 text-[11px] space-y-1 text-tm-text-soft">
                      <div className="flex items-start gap-1.5">
                        <IndianRupee className="w-3.5 h-3.5 text-tm-accent shrink-0 mt-0.5" />
                        <span>
                          <strong className="text-tm-text">{t('jobFeeLabel')}:</strong>{' '}
                          {job.application_fee}
                        </span>
                      </div>
                      <div className="flex flex-wrap items-center justify-between gap-2 pt-0.5">
                        <span className="flex items-center gap-1 min-w-0 truncate">
                          <Building2 className="w-3.5 h-3.5 text-tm-accent shrink-0" />
                          <span className="truncate">{job.organization}</span>
                        </span>
                        <span className="flex items-center gap-1 min-w-0 truncate">
                          <GraduationCap className="w-3.5 h-3.5 text-tm-accent shrink-0" />
                          <span className="font-semibold text-tm-text truncate">{job.qualification}</span>
                        </span>
                      </div>
                    </div>
                  </div>

                  {/* Card Actions: Download Notification PDF + Apply Now + Admin Broadcast */}
                  <div className="flex flex-wrap items-center justify-between gap-2 pt-3 border-t border-tm-border">
                    <div className="flex flex-wrap items-center gap-2">
                      <a
                        href={pdfHref}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="px-3.5 py-2 rounded-lg bg-tm-surface hover:bg-tm-surface-alt border border-tm-border text-tm-text text-xs font-semibold flex items-center gap-1.5 transition-colors whitespace-nowrap"
                      >
                        <FileDown className="w-3.5 h-3.5 text-tm-accent" />
                        <span>
                          {language === 'hi'
                            ? 'नोटिफिकेशन PDF डाउनलोड'
                            : 'Download Notification PDF'}
                        </span>
                      </a>

                      <a
                        href={job.apply_link}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="px-4 py-2 rounded-lg bg-tm-accent hover:bg-tm-accent-hover text-tm-accent-fg text-xs font-bold flex items-center gap-1.5 transition-colors whitespace-nowrap"
                      >
                        <span>{language === 'hi' ? 'अभी आवेदन करें' : 'Apply Now'}</span>
                        <ExternalLink className="w-3.5 h-3.5" />
                      </a>
                    </div>

                    {isAdmin && !job.id.startsWith('broadcast-') && (
                      <button
                        type="button"
                        onClick={() => void handleBroadcastJob(job)}
                        disabled={broadcastingId === job.id}
                        className="px-3 py-2 rounded-lg bg-tm-surface hover:bg-tm-surface-alt border border-tm-border text-tm-accent text-xs font-bold flex items-center gap-1.5 whitespace-nowrap disabled:opacity-60"
                      >
                        <Send className="w-3 h-3" />
                        <span>{broadcastingId === job.id ? '...' : t('broadcastJobBtn')}</span>
                      </button>
                    )}
                  </div>
                </article>
              );
            })}
          </div>

          {filteredJobs.length > defaultVisibleLimit && (
            <div className="flex justify-center pt-1">
              <button
                type="button"
                onClick={() => setShowAll((prev) => !prev)}
                className="px-5 py-2 rounded-xl bg-tm-bg hover:bg-tm-surface-alt border border-tm-border text-xs font-bold text-tm-text transition-colors"
              >
                {showAll
                  ? language === 'hi'
                    ? 'कम अपडेट्स दिखाएं'
                    : 'Show Fewer Updates'
                  : language === 'hi'
                    ? `सभी ${filteredJobs.length} भर्ती अपडेट्स देखें`
                    : `View All ${filteredJobs.length} Job Updates`}
              </button>
            </div>
          )}
        </>
      )}
    </section>
  );
};

import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  Briefcase,
  CheckCircle2,
  Clock,
  Edit3,
  ExternalLink,
  FileDown,
  Globe,
  History,
  Lock,
  PlusCircle,
  RefreshCw,
  Save,
  ShieldCheck,
  ToggleLeft,
  ToggleRight,
  Trash2,
  X,
  AlertTriangle,
} from 'lucide-react';
import { useLanguage } from '../context/LanguageContext';
import { useAuth } from '../context/AuthContext';
import {
  GovtJobNotification,
  GovtJobNotificationsResponse,
  GovtJobPortalSettings,
  JobFetchLog,
  JobNotificationCategoryTag,
  UserProfile,
} from '../types';
import { SelectDropdown } from './DropdownMenu';
import { buildClientAuthHeaders } from '../utils/authHeaders';

interface GovtJobsAdminManagerProps {
  currentUser: UserProfile | null;
  isAdmin: boolean;
  onNotify: (text: string, type?: 'success' | 'error') => void;
}

const EMPTY_JOB_DRAFT = (todayIso: string): Partial<GovtJobNotification> => ({
  job_title: '',
  title_hi: '',
  department: 'Teaching & TET',
  organization: '',
  notification_date: todayIso,
  start_date: todayIso,
  last_date: new Date(Date.now() + 25 * 86400000).toISOString().slice(0, 10),
  total_posts: '',
  qualification: 'B.Ed / D.El.Ed / Graduate',
  age_limit: '18–40 Years',
  application_fee: 'Gen/OBC: ₹100 | SC/ST/Female: ₹0',
  job_location: 'All India',
  notification_pdf_url: '',
  apply_link: '',
  source_website: '',
  category: 'New Notification',
  is_active: true,
  is_approved: true,
  summary_hi: '',
  summary_en: '',
});

export const GovtJobsAdminManager: React.FC<GovtJobsAdminManagerProps> = ({
  currentUser,
  isAdmin,
  onNotify,
}) => {
  const { language } = useLanguage();
  const todayIso = useMemo(() => new Date().toISOString().slice(0, 10), []);

  const [jobs, setJobs] = useState<GovtJobNotification[]>([]);
  const [logs, setLogs] = useState<JobFetchLog[]>([]);
  const [settings, setSettings] = useState<GovtJobPortalSettings>({
    approveBeforePublish: false,
    cronIntervalHours: 6,
  });
  const [counts, setCounts] = useState<GovtJobNotificationsResponse['counts']>({
    all: 0,
    upcoming: 0,
    active: 0,
    archive: 0,
    pending: 0,
    newBadgeCount: 0,
    closingSoonCount: 0,
  });

  const [subView, setSubView] = useState<'all' | 'upcoming' | 'active' | 'archive' | 'pending' | 'logs'>('all');
  const [isLoading, setIsLoading] = useState<boolean>(true);
  const [isFetchingNow, setIsFetchingNow] = useState<boolean>(false);
  const [isTogglingApproval, setIsTogglingApproval] = useState<boolean>(false);
  const [isSavingForm, setIsSavingForm] = useState<boolean>(false);

  const [editingJob, setEditingJob] = useState<Partial<GovtJobNotification> | null>(null);
  const [isCreatingNew, setIsCreatingNew] = useState<boolean>(false);
  const [deleteTarget, setDeleteTarget] = useState<GovtJobNotification | null>(null);

  const adminHeaders = useCallback(async (): Promise<Record<string, string>> => {
    const extra: Record<string, string> = {};
    if (currentUser?.email) extra['x-admin-email'] = currentUser.email;
    if (currentUser?.mobile) extra['x-admin-mobile'] = currentUser.mobile;
    return buildClientAuthHeaders(extra);
  }, [currentUser?.email, currentUser?.mobile]);

  const loadJobsAdminData = useCallback(async () => {
    setIsLoading(true);
    try {
      const headers = await adminHeaders();
      const res = await fetch('/api/jobs/notifications?filter=all&includePending=1', {
        headers,
      });
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      const data = (await res.json()) as GovtJobNotificationsResponse;
      setJobs(data.notifications || []);
      setCounts(data.counts);
      if (data.settings) setSettings(data.settings);
      if (data.fetchLogs) setLogs(data.fetchLogs);

      // Also pull fresh admin-meta if needed
      if (isAdmin) {
        const metaRes = await fetch('/api/jobs/admin-meta', { headers });
        if (metaRes.ok) {
          const meta = (await metaRes.json()) as {
            settings: GovtJobPortalSettings;
            fetchLogs: JobFetchLog[];
          };
          if (meta.settings) setSettings(meta.settings);
          if (meta.fetchLogs) setLogs(meta.fetchLogs);
        }
      }
    } catch (err) {
      console.warn('Load govt jobs admin data error:', err);
    } finally {
      setIsLoading(false);
    }
  }, [adminHeaders, isAdmin]);

  useEffect(() => {
    void loadJobsAdminData();
  }, [loadJobsAdminData]);

  const handleFetchNow = async () => {
    setIsFetchingNow(true);
    try {
      const headers = await adminHeaders();
      const res = await fetch('/api/jobs/fetch-now', {
        method: 'POST',
        headers,
      });
      const data = (await res.json()) as {
        ok?: boolean;
        newItemsCount?: number;
        duplicatesSkipped?: number;
        matchedAlertsCount?: number;
      };
      if (!res.ok || !data.ok) {
        throw new Error('Fetch trigger failed');
      }
      await loadJobsAdminData();
      onNotify(
        language === 'hi'
          ? `✅ ऑटो-फ़ेच पूर्ण: ${data.newItemsCount ?? 0} नई भर्तियां जोड़ी गईं, ${data.duplicatesSkipped ?? 0} डुप्लिकेट रोके गए (${data.matchedAlertsCount ?? 0} अलर्ट)।`
          : `✅ Auto-fetch completed: ${data.newItemsCount ?? 0} new added, ${data.duplicatesSkipped ?? 0} duplicates skipped, ${data.matchedAlertsCount ?? 0} matched alert(s).`
      );
    } catch {
      onNotify(
        language === 'hi'
          ? 'सरकारी पोर्टल सिंक करने में त्रुटि हुई।'
          : 'Failed to trigger live job fetch.',
        'error'
      );
    } finally {
      setIsFetchingNow(false);
    }
  };

  const handleToggleApproveBeforePublish = async () => {
    if (!isAdmin) return;
    setIsTogglingApproval(true);
    try {
      const nextVal = !settings.approveBeforePublish;
      const headers = await adminHeaders();
      const res = await fetch('/api/jobs/admin-settings', {
        method: 'POST',
        headers,
        body: JSON.stringify({ approveBeforePublish: nextVal }),
      });
      if (!res.ok) throw new Error('Update settings failed');
      setSettings((prev) => ({ ...prev, approveBeforePublish: nextVal }));
      onNotify(
        nextVal
          ? language === 'hi'
            ? '🔒 "प्रकाशन से पूर्व अनुमोदन" चालू किया गया — नई ऑटो-फ़ेच नौकरियां पहले पेंडिंग कतार में आएंगी।'
            : '🔒 "Approve Before Publish" enabled — new auto-fetched jobs will wait in Pending queue.'
          : language === 'hi'
            ? '⚡ ऑटो-पब्लिश चालू किया गया — नई भर्तियां सीधे लाइव होंगी।'
            : '⚡ Auto-publish enabled — verified fetched jobs publish immediately.'
      );
    } catch {
      onNotify('Could not update approval mode.', 'error');
    } finally {
      setIsTogglingApproval(false);
    }
  };

  const handleQuickApproveOrToggle = async (
    job: GovtJobNotification,
    patch: Partial<GovtJobNotification>
  ) => {
    if (!isAdmin) return;
    try {
      const headers = await adminHeaders();
      const res = await fetch(`/api/jobs/notifications/${encodeURIComponent(job.id)}`, {
        method: 'PATCH',
        headers,
        body: JSON.stringify(patch),
      });
      if (!res.ok) throw new Error('Update failed');
      await loadJobsAdminData();
      onNotify(
        patch.is_approved === true
          ? language === 'hi'
            ? `✅ "${job.job_title}" स्वीकृत एवं प्रकाशित किया गया!`
            : `✅ Approved & published: ${job.job_title}`
          : language === 'hi'
            ? 'नौकरी स्थिति अपडेट की गई।'
            : 'Job notification updated.'
      );
    } catch {
      onNotify('Failed to update job notification.', 'error');
    }
  };

  const handleSaveManualJob = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!isAdmin || !editingJob) return;
    setIsSavingForm(true);
    try {
      const url = isCreatingNew
        ? '/api/jobs/notifications'
        : `/api/jobs/notifications/${encodeURIComponent(editingJob.id || '')}`;
      const method = isCreatingNew ? 'POST' : 'PATCH';
      const headers = await adminHeaders();
      const res = await fetch(url, {
        method,
        headers,
        body: JSON.stringify(editingJob),
      });
      const data = (await res.json()) as { ok?: boolean; error?: string };
      if (!res.ok) {
        throw new Error(data.error || 'Save failed');
      }
      setEditingJob(null);
      await loadJobsAdminData();
      onNotify(
        isCreatingNew
          ? language === 'hi'
            ? '✅ नई सरकारी नौकरी अधिसूचना सफलतापूर्वक जोड़ी गई!'
            : '✅ New job notification created and saved!'
          : language === 'hi'
            ? '✅ नौकरी अधिसूचना सफलतापूर्वक अपडेट की गई!'
            : '✅ Job notification updated!'
      );
    } catch (err: any) {
      onNotify(err?.message || 'Could not save job notification.', 'error');
    } finally {
      setIsSavingForm(false);
    }
  };

  const handleConfirmDelete = async () => {
    if (!isAdmin || !deleteTarget) return;
    const target = deleteTarget;
    setDeleteTarget(null);
    try {
      const headers = await adminHeaders();
      const res = await fetch(`/api/jobs/notifications/${encodeURIComponent(target.id)}`, {
        method: 'DELETE',
        headers,
      });
      if (!res.ok) throw new Error('Delete failed');
      await loadJobsAdminData();
      onNotify(
        language === 'hi'
          ? `🗑️ "${target.job_title}" सफलतापूर्वक हटाया गया।`
          : `🗑️ Deleted notification: ${target.job_title}`
      );
    } catch {
      onNotify('Failed to delete notification.', 'error');
    }
  };

  const filteredList = useMemo(() => {
    if (subView === 'upcoming') return jobs.filter((j) => j.lifecycle === 'upcoming' && j.is_approved);
    if (subView === 'active') return jobs.filter((j) => j.lifecycle === 'active' && j.is_approved);
    if (subView === 'archive') return jobs.filter((j) => j.lifecycle === 'archive');
    if (subView === 'pending') return jobs.filter((j) => !j.is_approved);
    return jobs;
  }, [jobs, subView]);

  const formatTimestamp = (iso?: string) => {
    if (!iso) return '—';
    try {
      return new Date(iso).toLocaleString(language === 'hi' ? 'hi-IN' : 'en-IN', {
        dateStyle: 'medium',
        timeStyle: 'short',
      });
    } catch {
      return iso;
    }
  };

  return (
    <div className="space-y-5">
      {/* Top Automation Control & Cron Card */}
      <div className="bg-tm-surface border border-tm-border rounded-2xl p-5 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div className="space-y-1.5">
          <div className="flex flex-wrap items-center gap-2 text-xs font-bold text-tm-accent">
            <Globe className="w-4 h-4" />
            <span>
              {language === 'hi'
                ? 'स्वचालित 6-घंटे सरकारी नौकरी क्रॉन व आगामी भर्ती प्रबंधक'
                : '6-Hour Auto-Fetch Worker & Upcoming Openings Manager'}
            </span>
            <span className="text-tm-text-muted">·</span>
            <span className="text-emerald-600 dark:text-emerald-400">
              1h Cache ({settings.cacheBackend === 'redis' ? 'Redis' : 'Memory'})
            </span>
          </div>
          <h3 className="text-lg font-black text-tm-text">
            {language === 'hi'
              ? 'सरकारी नौकरी अधिसूचनाएं, अनुमोदन एवं ऑटो-फ़ेच लॉग'
              : 'Govt Job Notifications, Manual CRUD & Auto-Fetch Logs'}
          </h3>
          <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-tm-text-muted tabular-nums">
            <span>
              {language === 'hi' ? 'अंतिम सिंक:' : 'Last Cron Run:'}{' '}
              <strong className="text-tm-text">{formatTimestamp(settings.lastCronRunAt)}</strong>
            </span>
            <span>
              {language === 'hi' ? 'अगला ऑटो-फ़ेच:' : 'Next Scheduled:'}{' '}
              <strong className="text-tm-accent">{formatTimestamp(settings.nextCronRunAt)}</strong>
            </span>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          {isAdmin && (
            <>
              <button
                type="button"
                onClick={handleToggleApproveBeforePublish}
                disabled={isTogglingApproval}
                className={`px-3.5 py-2 rounded-xl border text-xs font-bold flex items-center gap-2 transition-colors ${
                  settings.approveBeforePublish
                    ? 'bg-amber-500/15 border-amber-500/40 text-amber-700 dark:text-amber-300'
                    : 'bg-tm-bg border-tm-border text-tm-text-soft hover:text-tm-text'
                }`}
              >
                {settings.approveBeforePublish ? (
                  <ToggleRight className="w-4 h-4 text-amber-500" />
                ) : (
                  <ToggleLeft className="w-4 h-4 text-tm-text-muted" />
                )}
                <span>
                  {language === 'hi'
                    ? 'प्रकाशन से पूर्व अनुमोदन (Approve Toggle)'
                    : 'Approve Before Publish'}
                  : {settings.approveBeforePublish ? 'ON' : 'OFF'}
                </span>
              </button>

              <button
                type="button"
                onClick={() => {
                  setIsCreatingNew(true);
                  setEditingJob(EMPTY_JOB_DRAFT(todayIso));
                }}
                className="px-3.5 py-2 rounded-xl bg-tm-bg hover:bg-tm-surface-alt border border-tm-border text-tm-text text-xs font-bold flex items-center gap-1.5"
              >
                <PlusCircle className="w-4 h-4 text-tm-accent" />
                <span>{language === 'hi' ? 'मैन्युअल नौकरी जोड़ें' : 'Add Job Manually'}</span>
              </button>
            </>
          )}

          <button
            type="button"
            onClick={() => void handleFetchNow()}
            disabled={isFetchingNow}
            className="px-4 py-2 rounded-xl bg-tm-accent hover:bg-tm-accent-hover text-tm-accent-fg text-xs font-black flex items-center gap-2 disabled:opacity-60"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${isFetchingNow ? 'animate-spin' : ''}`} />
            <span>
              {isFetchingNow
                ? language === 'hi'
                  ? 'फ़ेच हो रहा है...'
                  : 'Fetching Portals...'
                : language === 'hi'
                  ? 'अभी फ़ेच करें (Fetch Now)'
                  : 'Fetch Now'}
            </span>
          </button>
        </div>
      </div>

      {/* Sub-view Filter Tabs */}
      <div className="flex flex-wrap items-center gap-2">
        {(
          [
            { id: 'all', labelHi: 'सभी रिकॉर्ड', labelEn: 'All Records', count: jobs.length },
            { id: 'upcoming', labelHi: 'आगामी (Upcoming)', labelEn: 'Upcoming Opening', count: counts.upcoming },
            { id: 'active', labelHi: 'सक्रिय (Active)', labelEn: 'Active Now', count: counts.active },
            { id: 'archive', labelHi: 'आर्काइव (Archive)', labelEn: 'Archive', count: counts.archive },
            {
              id: 'pending',
              labelHi: 'अनुमोदन लंबित (Pending)',
              labelEn: 'Pending Approval',
              count: jobs.filter((j) => !j.is_approved).length,
            },
            { id: 'logs', labelHi: 'ऑटो-फ़ेच लॉग', labelEn: 'Auto-Fetch Logs', count: logs.length },
          ] as const
        ).map((tab) => (
          <button
            key={tab.id}
            type="button"
            onClick={() => setSubView(tab.id)}
            className={`px-3.5 py-2 rounded-xl text-xs font-bold border transition-colors flex items-center gap-1.5 tabular-nums ${
              subView === tab.id
                ? 'bg-tm-accent text-tm-accent-fg border-tm-accent'
                : 'bg-tm-surface border-tm-border text-tm-text-soft hover:text-tm-text'
            }`}
          >
            {tab.id === 'logs' && <History className="w-3.5 h-3.5" />}
            {tab.id === 'pending' && <Lock className="w-3.5 h-3.5" />}
            <span>{language === 'hi' ? tab.labelHi : tab.labelEn}</span>
            <span
              className={`px-1.5 py-0.5 rounded text-[10px] font-black ${
                subView === tab.id ? 'bg-black/15' : 'bg-tm-bg border border-tm-border'
              }`}
            >
              {tab.count}
            </span>
          </button>
        ))}
      </div>

      {/* Main Content Area: Fetch Logs Table OR Job Notifications List */}
      {subView === 'logs' ? (
        <div className="bg-tm-surface border border-tm-border rounded-2xl overflow-hidden">
          <div className="px-5 py-3.5 border-b border-tm-border flex items-center justify-between">
            <h4 className="text-sm font-black text-tm-text flex items-center gap-2">
              <History className="w-4 h-4 text-tm-accent" />
              <span>{language === 'hi' ? 'ऑटो-फ़ेच निष्पादन लॉग' : 'Auto-Fetch Execution Log'}</span>
            </h4>
            <span className="text-xs text-tm-text-muted tabular-nums">
              {logs.length} {language === 'hi' ? 'प्रविष्टियाँ' : 'entries'}
            </span>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="bg-tm-bg border-b border-tm-border text-[11px] uppercase text-tm-text-muted">
                <tr>
                  <th className="py-3 px-4 font-bold">Source</th>
                  <th className="py-3 px-4 font-bold">Fetched At</th>
                  <th className="py-3 px-4 font-bold">New Items</th>
                  <th className="py-3 px-4 font-bold">Duplicates Skipped</th>
                  <th className="py-3 px-4 font-bold">Trigger</th>
                  <th className="py-3 px-4 font-bold">Status</th>
                  <th className="py-3 px-4 font-bold">Details</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-tm-border">
                {logs.length === 0 ? (
                  <tr>
                    <td colSpan={7} className="py-8 text-center text-tm-text-muted">
                      {language === 'hi'
                        ? 'अभी कोई फ़ेच लॉग नहीं है। "Fetch Now" दबाएं।'
                        : 'No fetch logs recorded yet. Click "Fetch Now" to run a sync.'}
                    </td>
                  </tr>
                ) : (
                  logs.map((log) => (
                    <tr key={log.id} className="hover:bg-tm-bg/60">
                      <td className="py-2.5 px-4 font-bold text-tm-text whitespace-nowrap">
                        {log.source}
                      </td>
                      <td className="py-2.5 px-4 text-tm-text-soft tabular-nums whitespace-nowrap">
                        {formatTimestamp(log.fetched_at)}
                      </td>
                      <td className="py-2.5 px-4 font-black text-tm-accent tabular-nums">
                        +{log.new_items_count}
                      </td>
                      <td className="py-2.5 px-4 text-tm-text-muted tabular-nums">
                        {log.duplicates_skipped ?? 0}
                      </td>
                      <td className="py-2.5 px-4 uppercase font-bold text-[10px] text-tm-text-soft">
                        {log.trigger_type || 'cron'}
                      </td>
                      <td className="py-2.5 px-4">
                        <span
                          className={`px-2 py-0.5 rounded-md text-[10px] font-black uppercase ${
                            log.status === 'success'
                              ? 'bg-emerald-500/15 text-emerald-600 dark:text-emerald-400'
                              : log.status === 'partial'
                                ? 'bg-amber-500/15 text-amber-600 dark:text-amber-400'
                                : 'bg-red-500/15 text-red-500'
                          }`}
                        >
                          {log.status}
                        </span>
                      </td>
                      <td className="py-2.5 px-4 text-tm-text-muted max-w-xs truncate" title={log.message}>
                        {log.message || '—'}
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>
      ) : isLoading ? (
        <div className="bg-tm-surface border border-tm-border rounded-2xl p-8 text-center text-xs text-tm-text-muted">
          {language === 'hi' ? 'नौकरी डेटा लोड हो रहा है...' : 'Loading govt job notifications...'}
        </div>
      ) : filteredList.length === 0 ? (
        <div className="bg-tm-surface border border-tm-border rounded-2xl p-8 text-center space-y-2">
          <Briefcase className="w-8 h-8 text-tm-text-muted mx-auto" />
          <p className="text-sm font-bold text-tm-text">
            {language === 'hi'
              ? 'इस श्रेणी में कोई भर्ती रिकॉर्ड उपलब्ध नहीं है।'
              : 'No job notifications in this view.'}
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
          {filteredList.map((job) => (
            <div
              key={job.id}
              className="bg-tm-surface border border-tm-border rounded-2xl p-4 flex flex-col justify-between gap-3"
            >
              <div className="space-y-2">
                <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] tabular-nums">
                  <div className="flex flex-wrap items-center gap-1.5">
                    {!job.is_approved && (
                      <span className="px-2 py-0.5 rounded bg-amber-500/20 text-amber-700 dark:text-amber-300 font-black uppercase text-[10px]">
                        PENDING APPROVAL
                      </span>
                    )}
                    <span
                      className={`px-2 py-0.5 rounded text-[10px] font-black uppercase ${
                        job.lifecycle === 'upcoming'
                          ? 'bg-sky-500/15 text-sky-700 dark:text-sky-300'
                          : job.lifecycle === 'archive'
                            ? 'bg-slate-500/15 text-slate-600 dark:text-slate-400'
                            : 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-300'
                      }`}
                    >
                      {job.lifecycle}
                    </span>
                    <span className="font-bold text-tm-accent">{job.department}</span>
                  </div>
                  <span className="text-tm-text-muted font-semibold">{job.source_website}</span>
                </div>

                <h4 className="text-sm font-black text-tm-text leading-snug">{job.job_title}</h4>
                <p className="text-xs text-tm-text-soft">
                  {job.organization} · <strong>{job.total_posts}</strong> · {job.job_location}
                </p>

                <div className="grid grid-cols-3 gap-2 bg-tm-bg border border-tm-border rounded-xl p-2.5 text-[11px] tabular-nums">
                  <div>
                    <span className="text-tm-text-muted block">Notified</span>
                    <strong className="text-tm-text">{job.notification_date}</strong>
                  </div>
                  <div>
                    <span className="text-tm-text-muted block">Start Date</span>
                    <strong className="text-tm-text">{job.start_date}</strong>
                  </div>
                  <div>
                    <span className="text-tm-text-muted block">Last Date</span>
                    <strong className="text-amber-700 dark:text-amber-400">{job.last_date}</strong>
                  </div>
                </div>
              </div>

              <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-tm-border">
                <div className="flex items-center gap-2 text-xs">
                  <a
                    href={job.apply_link}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="text-tm-accent font-bold hover:underline flex items-center gap-1"
                  >
                    <span>Apply</span>
                    <ExternalLink className="w-3 h-3" />
                  </a>
                  <a
                    href={job.notification_pdf_url}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="text-tm-text-soft hover:text-tm-text font-semibold flex items-center gap-1"
                  >
                    <FileDown className="w-3 h-3" />
                    <span>PDF</span>
                  </a>
                </div>

                {isAdmin && (
                  <div className="flex flex-wrap items-center gap-1.5">
                    {!job.is_approved && (
                      <button
                        type="button"
                        onClick={() => void handleQuickApproveOrToggle(job, { is_approved: true })}
                        className="px-2.5 py-1 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white text-[11px] font-bold flex items-center gap-1"
                      >
                        <CheckCircle2 className="w-3 h-3" />
                        <span>Approve & Publish</span>
                      </button>
                    )}

                    <button
                      type="button"
                      onClick={() => {
                        setIsCreatingNew(false);
                        setEditingJob({ ...job });
                      }}
                      className="px-2.5 py-1 rounded-lg bg-tm-bg hover:bg-tm-surface-alt border border-tm-border text-tm-text text-[11px] font-bold flex items-center gap-1"
                    >
                      <Edit3 className="w-3 h-3" />
                      <span>Edit</span>
                    </button>

                    <button
                      type="button"
                      onClick={() => setDeleteTarget(job)}
                      className="p-1.5 rounded-lg bg-red-500/12 hover:bg-red-500/20 text-red-700 dark:text-red-300 border border-red-500/35"
                      title="Delete notification"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                )}
              </div>
            </div>
          ))}
        </div>
      )}

      {/* MANUAL ADD / EDIT JOB MODAL */}
      {editingJob && (
        <div
          className="fixed inset-0 z-50 bg-black/85 backdrop-blur-sm overflow-y-auto p-4 flex items-center justify-center"
          onClick={() => setEditingJob(null)}
        >
          <div
            className="bg-tm-surface border-2 border-tm-accent rounded-3xl max-w-2xl w-full p-6 space-y-4 shadow-2xl my-auto max-h-[92vh] overflow-y-auto"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between border-b border-tm-border pb-3">
              <h3 className="text-lg font-black text-tm-text flex items-center gap-2">
                <ShieldCheck className="w-5 h-5 text-tm-accent" />
                <span>
                  {isCreatingNew
                    ? language === 'hi'
                      ? 'नई सरकारी नौकरी अधिसूचना जोड़ें'
                      : 'Add Govt Job Notification'
                    : language === 'hi'
                      ? 'नौकरी अधिसूचना संपादित करें'
                      : 'Edit Govt Job Notification'}
                </span>
              </h3>
              <button
                type="button"
                onClick={() => setEditingJob(null)}
                className="p-1.5 rounded-xl bg-tm-bg text-tm-text-muted hover:text-tm-text"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleSaveManualJob} className="space-y-3.5">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div className="sm:col-span-2">
                  <label className="text-xs font-bold text-tm-text-soft block mb-1">
                    Job Title (English) *
                  </label>
                  <input
                    type="text"
                    required
                    value={editingJob.job_title || ''}
                    onChange={(e) => setEditingJob({ ...editingJob, job_title: e.target.value })}
                    placeholder="e.g., RRB NTPC Graduate & Clerk Upcoming Opening 2026"
                    className="w-full bg-tm-bg border border-tm-border rounded-xl px-3 py-2 text-xs text-tm-text"
                  />
                </div>

                <div className="sm:col-span-2">
                  <label className="text-xs font-bold text-tm-text-soft block mb-1">
                    Job Title (Hindi Optional)
                  </label>
                  <input
                    type="text"
                    value={editingJob.title_hi || ''}
                    onChange={(e) => setEditingJob({ ...editingJob, title_hi: e.target.value })}
                    placeholder="हिंदी शीर्षक (वैकल्पिक)"
                    className="w-full bg-tm-bg border border-tm-border rounded-xl px-3 py-2 text-xs text-tm-text"
                  />
                </div>

                <div>
                  <label className="text-xs font-bold text-tm-text-soft block mb-1">Department *</label>
                  <input
                    type="text"
                    required
                    value={editingJob.department || ''}
                    onChange={(e) => setEditingJob({ ...editingJob, department: e.target.value })}
                    placeholder="Railway / Teaching & TET / SSC / Banking / UPSC"
                    className="w-full bg-tm-bg border border-tm-border rounded-xl px-3 py-2 text-xs text-tm-text"
                  />
                </div>

                <div>
                  <label className="text-xs font-bold text-tm-text-soft block mb-1">Organization *</label>
                  <input
                    type="text"
                    required
                    value={editingJob.organization || ''}
                    onChange={(e) => setEditingJob({ ...editingJob, organization: e.target.value })}
                    placeholder="e.g., Railway Recruitment Board (RRB)"
                    className="w-full bg-tm-bg border border-tm-border rounded-xl px-3 py-2 text-xs text-tm-text"
                  />
                </div>

                <div>
                  <label className="text-xs font-bold text-tm-text-soft block mb-1">
                    Notification Date *
                  </label>
                  <input
                    type="date"
                    required
                    value={editingJob.notification_date || todayIso}
                    onChange={(e) =>
                      setEditingJob({ ...editingJob, notification_date: e.target.value })
                    }
                    className="w-full bg-tm-bg border border-tm-border rounded-xl px-3 py-2 text-xs text-tm-text tabular-nums"
                  />
                </div>

                <div>
                  <label className="text-xs font-bold text-tm-text-soft block mb-1">
                    Application Start Date *
                  </label>
                  <input
                    type="date"
                    required
                    value={editingJob.start_date || todayIso}
                    onChange={(e) => setEditingJob({ ...editingJob, start_date: e.target.value })}
                    className="w-full bg-tm-bg border border-tm-border rounded-xl px-3 py-2 text-xs text-tm-text tabular-nums"
                  />
                </div>

                <div>
                  <label className="text-xs font-bold text-tm-text-soft block mb-1">
                    Last Date *
                  </label>
                  <input
                    type="date"
                    required
                    value={editingJob.last_date || todayIso}
                    onChange={(e) => setEditingJob({ ...editingJob, last_date: e.target.value })}
                    className="w-full bg-tm-bg border border-tm-border rounded-xl px-3 py-2 text-xs text-tm-text tabular-nums"
                  />
                </div>

                <div>
                  <label className="text-xs font-bold text-tm-text-soft block mb-1">Total Posts *</label>
                  <input
                    type="text"
                    required
                    value={editingJob.total_posts || ''}
                    onChange={(e) => setEditingJob({ ...editingJob, total_posts: e.target.value })}
                    placeholder="e.g., 11,558 Posts"
                    className="w-full bg-tm-bg border border-tm-border rounded-xl px-3 py-2 text-xs text-tm-text"
                  />
                </div>

                <div>
                  <label className="text-xs font-bold text-tm-text-soft block mb-1">
                    Qualification *
                  </label>
                  <input
                    type="text"
                    required
                    value={editingJob.qualification || ''}
                    onChange={(e) => setEditingJob({ ...editingJob, qualification: e.target.value })}
                    placeholder="e.g., Graduate / B.Ed / 12th"
                    className="w-full bg-tm-bg border border-tm-border rounded-xl px-3 py-2 text-xs text-tm-text"
                  />
                </div>

                <div>
                  <label className="text-xs font-bold text-tm-text-soft block mb-1">Age Limit</label>
                  <input
                    type="text"
                    value={editingJob.age_limit || ''}
                    onChange={(e) => setEditingJob({ ...editingJob, age_limit: e.target.value })}
                    placeholder="18–35 Years"
                    className="w-full bg-tm-bg border border-tm-border rounded-xl px-3 py-2 text-xs text-tm-text"
                  />
                </div>

                <div>
                  <label className="text-xs font-bold text-tm-text-soft block mb-1">
                    Application Fee
                  </label>
                  <input
                    type="text"
                    value={editingJob.application_fee || ''}
                    onChange={(e) =>
                      setEditingJob({ ...editingJob, application_fee: e.target.value })
                    }
                    className="w-full bg-tm-bg border border-tm-border rounded-xl px-3 py-2 text-xs text-tm-text"
                  />
                </div>

                <div>
                  <label className="text-xs font-bold text-tm-text-soft block mb-1">
                    Job Location (State) *
                  </label>
                  <input
                    type="text"
                    required
                    value={editingJob.job_location || ''}
                    onChange={(e) => setEditingJob({ ...editingJob, job_location: e.target.value })}
                    placeholder="All India / Uttar Pradesh / Bihar"
                    className="w-full bg-tm-bg border border-tm-border rounded-xl px-3 py-2 text-xs text-tm-text"
                  />
                </div>

                <div>
                  <label className="text-xs font-bold text-tm-text-soft block mb-1">
                    Source Website *
                  </label>
                  <input
                    type="text"
                    required
                    value={editingJob.source_website || ''}
                    onChange={(e) =>
                      setEditingJob({ ...editingJob, source_website: e.target.value })
                    }
                    placeholder="e.g., rrbapply.gov.in"
                    className="w-full bg-tm-bg border border-tm-border rounded-xl px-3 py-2 text-xs text-tm-text"
                  />
                </div>

                <SelectDropdown
                  label="Category"
                  value={(editingJob.category as JobNotificationCategoryTag) || 'New Notification'}
                  compact
                  options={[
                    { value: 'New Notification', label: 'New Notification' },
                    { value: 'Upcoming', label: 'Upcoming' },
                    { value: 'Last Date Near', label: 'Last Date Near' },
                    { value: 'Admit Card', label: 'Admit Card' },
                    { value: 'Result', label: 'Result' },
                  ]}
                  onChange={(val) =>
                    setEditingJob({ ...editingJob, category: val as JobNotificationCategoryTag })
                  }
                />

                <div className="sm:col-span-2">
                  <label className="text-xs font-bold text-tm-text-soft block mb-1">
                    Apply Link *
                  </label>
                  <input
                    type="url"
                    required
                    value={editingJob.apply_link || ''}
                    onChange={(e) => setEditingJob({ ...editingJob, apply_link: e.target.value })}
                    placeholder="https://..."
                    className="w-full bg-tm-bg border border-tm-border rounded-xl px-3 py-2 text-xs text-tm-text"
                  />
                </div>

                <div className="sm:col-span-2">
                  <label className="text-xs font-bold text-tm-text-soft block mb-1">
                    Notification PDF URL *
                  </label>
                  <input
                    type="url"
                    required
                    value={editingJob.notification_pdf_url || ''}
                    onChange={(e) =>
                      setEditingJob({ ...editingJob, notification_pdf_url: e.target.value })
                    }
                    placeholder="https://.../notification.pdf"
                    className="w-full bg-tm-bg border border-tm-border rounded-xl px-3 py-2 text-xs text-tm-text"
                  />
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-4 bg-tm-bg border border-tm-border rounded-xl p-3 text-xs">
                <label className="flex items-center gap-2 font-bold text-tm-text cursor-pointer">
                  <input
                    type="checkbox"
                    checked={editingJob.is_active !== false}
                    onChange={(e) => setEditingJob({ ...editingJob, is_active: e.target.checked })}
                    className="accent-tm-accent w-4 h-4"
                  />
                  <span>Active (is_active)</span>
                </label>

                <label className="flex items-center gap-2 font-bold text-tm-text cursor-pointer">
                  <input
                    type="checkbox"
                    checked={editingJob.is_approved !== false}
                    onChange={(e) => setEditingJob({ ...editingJob, is_approved: e.target.checked })}
                    className="accent-tm-accent w-4 h-4"
                  />
                  <span>Approved & Published</span>
                </label>
              </div>

              <div className="flex justify-end gap-2 pt-2 border-t border-tm-border">
                <button
                  type="button"
                  onClick={() => setEditingJob(null)}
                  className="px-4 py-2 rounded-xl text-xs font-bold bg-tm-bg text-tm-text-soft"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={isSavingForm}
                  className="px-5 py-2 rounded-xl text-xs font-black bg-tm-accent hover:bg-tm-accent-hover text-tm-accent-fg flex items-center gap-1.5"
                >
                  <Save className="w-4 h-4" />
                  <span>{isSavingForm ? 'Saving...' : 'Save Job Notification'}</span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* IN-APP DELETE CONFIRMATION */}
      {deleteTarget && (
        <div
          className="fixed inset-0 z-[60] bg-black/85 backdrop-blur-sm flex items-center justify-center p-4"
          onClick={() => setDeleteTarget(null)}
        >
          <div
            className="bg-tm-surface border-2 border-red-500 rounded-2xl max-w-sm w-full p-5 space-y-3.5"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center gap-2 text-red-500">
              <AlertTriangle className="w-5 h-5" />
              <h4 className="font-black text-base text-tm-text">Delete Job Notification</h4>
            </div>
            <p className="text-xs text-tm-text-soft">
              Permanently delete <strong>{deleteTarget.job_title}</strong>?
            </p>
            <div className="grid grid-cols-2 gap-2.5 pt-1">
              <button
                type="button"
                onClick={() => setDeleteTarget(null)}
                className="py-2 rounded-xl text-xs font-bold bg-tm-bg text-tm-text-soft"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={() => void handleConfirmDelete()}
                className="py-2 rounded-xl text-xs font-black bg-red-600 hover:bg-red-500 text-white"
              >
                Confirm Delete
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

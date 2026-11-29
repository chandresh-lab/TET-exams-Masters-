import React, { useMemo, useState } from 'react';
import {
  Activity,
  BarChart3,
  Calendar,
  CalendarDays,
  CalendarRange,
  CheckCircle2,
  Clock,
  Crown,
  Download,
  Eye,
  Globe,
  Laptop,
  MapPin,
  RefreshCw,
  Search,
  Share2,
  Smartphone,
  TrendingDown,
  TrendingUp,
  UserCheck,
  Users,
} from 'lucide-react';
import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  Legend,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import {
  Language,
  RecentVisitorSession,
  ScoreCard,
  UserProfile,
  VisitorSeriesPoint,
  WebsiteAnalyticsSummary,
} from '../types';
import { formatViewDisplayName } from '../utils/visitorTracker';

interface VisitorAnalyticsPanelProps {
  language: Language;
  summary: WebsiteAnalyticsSummary | null;
  users: UserProfile[];
  scoreCards: ScoreCard[];
  isLoading: boolean;
  onRefresh: () => void;
  onInspectUserById: (uid: string) => void;
}

type GranularityMode = 'daily' | 'weekly' | 'monthly' | 'yearly';
type SessionFilterMode = 'all' | 'live' | 'registered' | 'guest';

export const VisitorAnalyticsPanel: React.FC<VisitorAnalyticsPanelProps> = ({
  language,
  summary,
  users,
  scoreCards,
  isLoading,
  onRefresh,
  onInspectUserById,
}) => {
  const [granularity, setGranularity] = useState<GranularityMode>('daily');
  const [chartStyle, setChartStyle] = useState<'area' | 'bar'>('area');
  const [sessionFilter, setSessionFilter] = useState<SessionFilterMode>('all');
  const [sessionSearch, setSessionSearch] = useState('');

  const seriesData: VisitorSeriesPoint[] = useMemo(() => {
    if (!summary) return [];
    if (granularity === 'daily') return summary.dailySeries || [];
    if (granularity === 'weekly') return summary.weeklySeries || [];
    if (granularity === 'monthly') return summary.monthlySeries || [];
    return summary.yearlySeries || [];
  }, [summary, granularity]);

  const filteredSessions: RecentVisitorSession[] = useMemo(() => {
    const list = summary?.recentVisitors || [];
    const q = sessionSearch.trim().toLowerCase();
    return list.filter((s) => {
      if (sessionFilter === 'live' && !s.isLive) return false;
      if (sessionFilter === 'registered' && !s.isAuthenticated) return false;
      if (sessionFilter === 'guest' && s.isAuthenticated) return false;
      if (!q) return true;
      return (
        (s.userName || '').toLowerCase().includes(q) ||
        (s.userEmail || '').toLowerCase().includes(q) ||
        (s.userMobile || '').toLowerCase().includes(q) ||
        s.visitorId.toLowerCase().includes(q) ||
        s.deviceName.toLowerCase().includes(q) ||
        s.platform.toLowerCase().includes(q) ||
        s.currentView.toLowerCase().includes(q)
      );
    });
  }, [summary, sessionFilter, sessionSearch]);

  const userQuizStats = useMemo(() => {
    const map = new Map<string, { count: number; avgPct: number }>();
    const grouped = new Map<string, number[]>();
    scoreCards.forEach((sc) => {
      if (!sc.userId) return;
      const arr = grouped.get(sc.userId) || [];
      arr.push(Number(sc.percentage) || 0);
      grouped.set(sc.userId, arr);
    });
    grouped.forEach((pcts, uid) => {
      const avg = pcts.length > 0 ? Math.round(pcts.reduce((a, b) => a + b, 0) / pcts.length) : 0;
      map.set(uid, { count: pcts.length, avgPct: avg });
    });
    return map;
  }, [scoreCards]);

  const usersById = useMemo(() => new Map(users.map((u) => [u.uid, u])), [users]);

  const formatRelTime = (iso?: string) => {
    if (!iso) return 'N/A';
    try {
      const dt = new Date(iso);
      const diffMin = Math.floor((Date.now() - dt.getTime()) / 60000);
      if (diffMin < 1) return language === 'hi' ? 'अभी-अभी' : 'Just now';
      if (diffMin < 60) return language === 'hi' ? `${diffMin} मिनट पहले` : `${diffMin}m ago`;
      return dt.toLocaleString(language === 'hi' ? 'hi-IN' : 'en-IN', {
        dateStyle: 'medium',
        timeStyle: 'short',
      });
    } catch {
      return iso;
    }
  };

  const handleExportCsv = () => {
    if (!summary) return;
    const header = ['Period Key', 'Period Label', 'Total Visits', 'Unique Visitors', 'Logged-in Active Users', 'New Registrations', 'Quizzes Completed'];
    const rows = seriesData.map((r) => [
      r.key,
      `"${String(r.fullLabel).replace(/"/g, '""')}"`,
      r.visits,
      r.uniqueVisitors,
      r.loggedInUsers,
      r.registrations,
      r.quizzes,
    ]);
    const csvContent = [header.join(','), ...rows.map((r) => r.join(','))].join('\n');
    const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `tet-master-visitors-${granularity}-${new Date().toISOString().slice(0, 10)}.csv`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
  };

  const granularityLabels: Record<GranularityMode, { hi: string; en: string }> = {
    daily: { hi: 'दैनिक (14 दिन)', en: 'Daily (14d)' },
    weekly: { hi: 'साप्ताहिक (8 सप्ताह)', en: 'Weekly (8w)' },
    monthly: { hi: 'मासिक (12 माह)', en: 'Monthly (12m)' },
    yearly: { hi: 'वार्षिक / कुल', en: 'Yearly' },
  };

  if (!summary && isLoading) {
    return (
      <div className="bg-tm-surface border border-tm-border rounded-2xl p-10 text-center space-y-3">
        <RefreshCw className="w-7 h-7 text-tm-accent animate-spin mx-auto" />
        <p className="text-sm font-bold text-tm-text-soft">
          {language === 'hi' ? 'वेबसाइट विज़िटर विश्लेषण लोड हो रहा है...' : 'Loading website visitor analytics...'}
        </p>
      </div>
    );
  }

  return (
    <div className="space-y-5">
      {/* Header Control Bar */}
      <div className="bg-tm-surface border border-tm-border rounded-2xl p-4 sm:p-5 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div className="flex items-start sm:items-center gap-3">
          <div className="w-11 h-11 rounded-2xl bg-tm-accent/15 border border-tm-accent/30 flex items-center justify-center text-tm-accent shrink-0">
            <BarChart3 className="w-5 h-5" />
          </div>
          <div>
            <h3 className="text-base sm:text-lg font-black text-tm-text flex flex-wrap items-center gap-2">
              <span>{language === 'hi' ? 'वेबसाइट विज़िटर एवं ट्रैफ़िक विश्लेषण' : 'Website Visitor & Traffic Analytics'}</span>
              {summary && (
                <span className="inline-flex items-center gap-1.5 text-[11px] font-bold px-2.5 py-0.5 rounded-lg bg-emerald-500/15 text-emerald-600 dark:text-emerald-400 border border-emerald-500/30">
                  <span className="w-2 h-2 rounded-full bg-emerald-500 animate-pulse" />
                  {summary.allTime.activeSessionsLive} {language === 'hi' ? 'लाइव विज़िटर' : 'Live Now'}
                </span>
              )}
            </h3>
            <p className="text-xs text-tm-text-muted mt-0.5">
              {language === 'hi'
                ? 'दैनिक (Daily), साप्ताहिक (Weekly), मासिक (Monthly) व वार्षिक विज़िटर, सक्रिय अभ्यर्थी और डिवाइस रिपोर्ट।'
                : 'Track daily, weekly, monthly, and yearly website visitors, logged-in active users, devices, and live sessions.'}
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={onRefresh}
            disabled={isLoading}
            className="px-3.5 py-2 rounded-xl bg-tm-bg hover:bg-tm-surface-alt border border-tm-border text-xs font-bold text-tm-text flex items-center gap-1.5 transition-colors disabled:opacity-60"
          >
            <RefreshCw className={`w-3.5 h-3.5 text-tm-accent ${isLoading ? 'animate-spin' : ''}`} />
            <span>{language === 'hi' ? 'रिफ्रेश करें' : 'Refresh'}</span>
          </button>

          <button
            type="button"
            onClick={handleExportCsv}
            disabled={!summary || seriesData.length === 0}
            className="px-3.5 py-2 rounded-xl bg-tm-accent hover:bg-tm-accent-hover text-tm-accent-fg text-xs font-black flex items-center gap-1.5 shadow-sm disabled:opacity-50"
          >
            <Download className="w-3.5 h-3.5" />
            <span>{language === 'hi' ? 'CSV निर्यात' : 'Export CSV'}</span>
          </button>
        </div>
      </div>

      {/* 6-Card Traffic KPI Grid */}
      {summary && (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-6 gap-3">
          {/* Today (Daily) */}
          <div className="bg-tm-surface border border-tm-border rounded-2xl p-4 space-y-1.5">
            <div className="flex items-center justify-between text-[11px] font-bold text-tm-text-muted uppercase tracking-wider">
              <span>{language === 'hi' ? 'आज (दैनिक)' : 'Today (Daily)'}</span>
              <Calendar className="w-3.5 h-3.5 text-tm-accent" />
            </div>
            <div className="flex items-baseline gap-2">
              <span className="text-2xl font-black text-tm-text tabular-nums">{summary.today.totalVisits}</span>
              <span className="text-xs font-semibold text-tm-text-muted">
                {language === 'hi' ? 'विज़िट' : 'visits'}
              </span>
            </div>
            <p className="text-[11px] text-tm-text-soft tabular-nums">
              <span className="font-bold text-emerald-600 dark:text-emerald-400">{summary.today.uniqueVisitors}</span>{' '}
              {language === 'hi' ? 'अद्वितीय लोग' : 'unique'} · {summary.today.loggedInVisitors}{' '}
              {language === 'hi' ? 'लॉग-इन' : 'signed in'}
            </p>
          </div>

          {/* Weekly (7 Days) */}
          <div className="bg-tm-surface border border-tm-border rounded-2xl p-4 space-y-1.5">
            <div className="flex items-center justify-between text-[11px] font-bold text-tm-text-muted uppercase tracking-wider">
              <span>{language === 'hi' ? 'साप्ताहिक (7 दिन)' : 'Weekly (7 Days)'}</span>
              <CalendarDays className="w-3.5 h-3.5 text-sky-500" />
            </div>
            <div className="flex items-baseline gap-2">
              <span className="text-2xl font-black text-tm-text tabular-nums">{summary.weekly.totalVisits}</span>
              {summary.weekly.growthPct !== null && (
                <span
                  className={`inline-flex items-center gap-0.5 text-[11px] font-bold ${
                    summary.weekly.growthPct >= 0 ? 'text-emerald-500' : 'text-rose-500'
                  }`}
                >
                  {summary.weekly.growthPct >= 0 ? (
                    <TrendingUp className="w-3 h-3" />
                  ) : (
                    <TrendingDown className="w-3 h-3" />
                  )}
                  {summary.weekly.growthPct >= 0 ? '+' : ''}
                  {summary.weekly.growthPct}%
                </span>
              )}
            </div>
            <p className="text-[11px] text-tm-text-soft tabular-nums">
              <span className="font-bold text-sky-600 dark:text-sky-400">{summary.weekly.uniqueVisitors}</span>{' '}
              {language === 'hi' ? 'लोग' : 'people'} · ~{summary.weekly.avgDailyVisits}/
              {language === 'hi' ? 'दिन' : 'day'}
            </p>
          </div>

          {/* Monthly (This Month / 30d) */}
          <div className="bg-tm-surface border border-tm-border rounded-2xl p-4 space-y-1.5">
            <div className="flex items-center justify-between text-[11px] font-bold text-tm-text-muted uppercase tracking-wider">
              <span>{language === 'hi' ? 'मासिक (30 दिन)' : 'Monthly (30d)'}</span>
              <CalendarRange className="w-3.5 h-3.5 text-amber-500" />
            </div>
            <div className="flex items-baseline gap-2">
              <span className="text-2xl font-black text-tm-text tabular-nums">{summary.monthly.last30DaysVisits}</span>
              {summary.monthly.growthPct !== null && (
                <span
                  className={`inline-flex items-center gap-0.5 text-[11px] font-bold ${
                    summary.monthly.growthPct >= 0 ? 'text-emerald-500' : 'text-rose-500'
                  }`}
                >
                  {summary.monthly.growthPct >= 0 ? '+' : ''}
                  {summary.monthly.growthPct}%
                </span>
              )}
            </div>
            <p className="text-[11px] text-tm-text-soft tabular-nums">
              <span className="font-bold text-amber-600 dark:text-amber-400">
                {summary.monthly.last30DaysUniqueVisitors}
              </span>{' '}
              {language === 'hi' ? 'विज़िटर' : 'visitors'} ({summary.monthly.monthLabel}: {summary.monthly.monthVisits})
            </p>
          </div>

          {/* Yearly / All-Time */}
          <div className="bg-tm-surface border border-tm-border rounded-2xl p-4 space-y-1.5">
            <div className="flex items-center justify-between text-[11px] font-bold text-tm-text-muted uppercase tracking-wider">
              <span>{language === 'hi' ? `वार्षिक (${summary.yearly.yearKey})` : `Yearly (${summary.yearly.yearKey})`}</span>
              <Globe className="w-3.5 h-3.5 text-indigo-500" />
            </div>
            <div className="flex items-baseline gap-2">
              <span className="text-2xl font-black text-tm-text tabular-nums">{summary.yearly.totalVisits}</span>
              <span className="text-xs font-semibold text-tm-text-muted">
                / {summary.allTime.totalVisits} {language === 'hi' ? 'कुल' : 'all'}
              </span>
            </div>
            <p className="text-[11px] text-tm-text-soft tabular-nums">
              <span className="font-bold text-indigo-500 dark:text-indigo-400">
                {summary.allTime.totalUniqueVisitors}
              </span>{' '}
              {language === 'hi' ? 'कुल अद्वितीय विज़िटर' : 'all-time unique visitors'}
            </p>
          </div>

          {/* Active Registered Users */}
          <div className="bg-tm-surface border border-tm-border rounded-2xl p-4 space-y-1.5">
            <div className="flex items-center justify-between text-[11px] font-bold text-tm-text-muted uppercase tracking-wider">
              <span>{language === 'hi' ? 'सक्रिय यूज़र्स' : 'Active Accounts'}</span>
              <Activity className="w-3.5 h-3.5 text-emerald-500" />
            </div>
            <div className="flex items-baseline gap-2">
              <span className="text-2xl font-black text-emerald-600 dark:text-emerald-400 tabular-nums">
                {summary.allTime.activeUsers7d}
              </span>
              <span className="text-xs font-semibold text-tm-text-muted">
                {language === 'hi' ? '7 दिन में' : 'in 7d'}
              </span>
            </div>
            <p className="text-[11px] text-tm-text-soft tabular-nums">
              {language === 'hi' ? 'आज:' : 'Today:'} <strong>{summary.allTime.activeUsersToday}</strong> · 30d:{' '}
              <strong>{summary.allTime.activeUsers30d}</strong>
            </p>
          </div>

          {/* Registered Users & Tests */}
          <div className="bg-tm-surface border border-tm-border rounded-2xl p-4 space-y-1.5">
            <div className="flex items-center justify-between text-[11px] font-bold text-tm-text-muted uppercase tracking-wider">
              <span>{language === 'hi' ? 'पंजीकृत व टेस्ट' : 'Users & Quizzes'}</span>
              <Users className="w-3.5 h-3.5 text-tm-accent" />
            </div>
            <div className="flex items-baseline gap-2">
              <span className="text-2xl font-black text-tm-accent tabular-nums">
                {summary.allTime.totalRegisteredUsers}
              </span>
              <span className="text-xs font-semibold text-tm-text-muted">
                ({summary.allTime.proUsers} PRO)
              </span>
            </div>
            <p className="text-[11px] text-tm-text-soft tabular-nums">
              {summary.allTime.totalScoreCards} {language === 'hi' ? 'मॉक टेस्ट पूर्ण' : 'quizzes'} ·{' '}
              {summary.allTime.totalPayments} {language === 'hi' ? 'भुगतान' : 'payments'}
            </p>
          </div>
        </div>
      )}

      {/* Interactive Trend Chart + Period Switcher */}
      <div className="bg-tm-surface border border-tm-border rounded-2xl p-4 sm:p-5 space-y-4">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-3 border-b border-tm-border pb-3">
          <div>
            <h4 className="text-sm sm:text-base font-black text-tm-text">
              {language === 'hi'
                ? 'विज़िटर रुझान चार्ट (कुल विज़िट बनाम अद्वितीय लोग)'
                : 'Visitor Trend Chart (Total Visits vs Unique Visitors)'}
            </h4>
            <p className="text-xs text-tm-text-muted">
              {language === 'hi'
                ? 'दैनिक, साप्ताहिक, मासिक या वार्षिक डेटा देखने के लिए नीचे समय-अवधि चुनें।'
                : 'Switch granularity below to inspect daily, weekly, monthly, or yearly traffic.'}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {/* Granularity Buttons */}
            <div className="inline-flex bg-tm-bg border border-tm-border p-1 rounded-xl gap-1">
              {(['daily', 'weekly', 'monthly', 'yearly'] as GranularityMode[]).map((mode) => (
                <button
                  key={mode}
                  type="button"
                  onClick={() => setGranularity(mode)}
                  className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-all ${
                    granularity === mode
                      ? 'bg-tm-accent text-tm-accent-fg shadow-sm'
                      : 'text-tm-text-soft hover:text-tm-text'
                  }`}
                >
                  {language === 'hi' ? granularityLabels[mode].hi : granularityLabels[mode].en}
                </button>
              ))}
            </div>

            {/* Chart Type Toggle */}
            <div className="inline-flex bg-tm-bg border border-tm-border p-1 rounded-xl gap-1">
              <button
                type="button"
                onClick={() => setChartStyle('area')}
                className={`px-2.5 py-1.5 rounded-lg text-xs font-bold ${
                  chartStyle === 'area' ? 'bg-tm-surface-alt text-tm-accent' : 'text-tm-text-muted hover:text-tm-text'
                }`}
              >
                {language === 'hi' ? 'एरिया' : 'Area'}
              </button>
              <button
                type="button"
                onClick={() => setChartStyle('bar')}
                className={`px-2.5 py-1.5 rounded-lg text-xs font-bold ${
                  chartStyle === 'bar' ? 'bg-tm-surface-alt text-tm-accent' : 'text-tm-text-muted hover:text-tm-text'
                }`}
              >
                {language === 'hi' ? 'बार' : 'Bar'}
              </button>
            </div>
          </div>
        </div>

        {/* Recharts Container */}
        <div className="w-full h-72 sm:h-80">
          {seriesData.length === 0 ? (
            <div className="h-full flex items-center justify-center text-xs text-tm-text-muted">
              {language === 'hi' ? 'अभी कोई ट्रैफ़िक डेटा उपलब्ध नहीं है।' : 'No traffic data recorded yet.'}
            </div>
          ) : (
            <ResponsiveContainer width="100%" height="100%">
              {chartStyle === 'area' ? (
                <AreaChart data={seriesData} margin={{ top: 10, right: 16, left: -12, bottom: 0 }}>
                  <defs>
                    <linearGradient id="tmVisitsGrad" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="5%" stopColor="#f59e0b" stopOpacity={0.35} />
                      <stop offset="95%" stopColor="#f59e0b" stopOpacity={0.02} />
                    </linearGradient>
                    <linearGradient id="tmUniqueGrad" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="5%" stopColor="#10b981" stopOpacity={0.35} />
                      <stop offset="95%" stopColor="#10b981" stopOpacity={0.02} />
                    </linearGradient>
                  </defs>
                  <CartesianGrid strokeDasharray="3 3" stroke="rgba(148,163,184,0.2)" />
                  <XAxis dataKey="label" tick={{ fontSize: 11, fill: '#94a3b8' }} />
                  <YAxis allowDecimals={false} tick={{ fontSize: 11, fill: '#94a3b8' }} />
                  <Tooltip
                    contentStyle={{
                      backgroundColor: 'var(--color-tm-surface, #0f172a)',
                      borderColor: 'var(--color-tm-border, #334155)',
                      borderRadius: '12px',
                      fontSize: '12px',
                    }}
                  />
                  <Legend wrapperStyle={{ fontSize: '12px' }} />
                  <Area
                    type="monotone"
                    dataKey="visits"
                    name={language === 'hi' ? 'कुल विज़िट' : 'Total Visits'}
                    stroke="#f59e0b"
                    strokeWidth={2.5}
                    fillOpacity={1}
                    fill="url(#tmVisitsGrad)"
                  />
                  <Area
                    type="monotone"
                    dataKey="uniqueVisitors"
                    name={language === 'hi' ? 'अद्वितीय विज़िटर' : 'Unique Visitors'}
                    stroke="#10b981"
                    strokeWidth={2.5}
                    fillOpacity={1}
                    fill="url(#tmUniqueGrad)"
                  />
                  <Area
                    type="monotone"
                    dataKey="loggedInUsers"
                    name={language === 'hi' ? 'लॉग-इन यूज़र्स' : 'Logged-in Users'}
                    stroke="#38bdf8"
                    strokeWidth={2}
                    fillOpacity={0.08}
                    fill="#38bdf8"
                  />
                </AreaChart>
              ) : (
                <BarChart data={seriesData} margin={{ top: 10, right: 16, left: -12, bottom: 0 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="rgba(148,163,184,0.2)" />
                  <XAxis dataKey="label" tick={{ fontSize: 11, fill: '#94a3b8' }} />
                  <YAxis allowDecimals={false} tick={{ fontSize: 11, fill: '#94a3b8' }} />
                  <Tooltip
                    contentStyle={{
                      backgroundColor: 'var(--color-tm-surface, #0f172a)',
                      borderColor: 'var(--color-tm-border, #334155)',
                      borderRadius: '12px',
                      fontSize: '12px',
                    }}
                  />
                  <Legend wrapperStyle={{ fontSize: '12px' }} />
                  <Bar
                    dataKey="visits"
                    name={language === 'hi' ? 'कुल विज़िट' : 'Total Visits'}
                    fill="#f59e0b"
                    radius={[6, 6, 0, 0]}
                  />
                  <Bar
                    dataKey="uniqueVisitors"
                    name={language === 'hi' ? 'अद्वितीय विज़िटर' : 'Unique Visitors'}
                    fill="#10b981"
                    radius={[6, 6, 0, 0]}
                  />
                  <Bar
                    dataKey="loggedInUsers"
                    name={language === 'hi' ? 'लॉग-इन यूज़र्स' : 'Logged-in Users'}
                    fill="#38bdf8"
                    radius={[6, 6, 0, 0]}
                  />
                </BarChart>
              )}
            </ResponsiveContainer>
          )}
        </div>

        {/* Period Breakdown Table */}
        <div className="overflow-x-auto border-t border-tm-border pt-3">
          <table className="w-full text-left text-xs">
            <thead>
              <tr className="border-b border-tm-border text-tm-text-muted uppercase tracking-wider text-[10px]">
                <th className="py-2.5 px-3">{language === 'hi' ? 'अवधि' : 'Period'}</th>
                <th className="py-2.5 px-3 text-right">{language === 'hi' ? 'कुल विज़िट' : 'Total Visits'}</th>
                <th className="py-2.5 px-3 text-right">{language === 'hi' ? 'अद्वितीय विज़िटर' : 'Unique Visitors'}</th>
                <th className="py-2.5 px-3 text-right">{language === 'hi' ? 'सक्रिय लॉग-इन' : 'Logged-in Users'}</th>
                <th className="py-2.5 px-3 text-right">{language === 'hi' ? 'नए पंजीकरण' : 'New Signups'}</th>
                <th className="py-2.5 px-3 text-right">{language === 'hi' ? 'पूर्ण टेस्ट' : 'Quizzes'}</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-tm-border">
              {[...seriesData].reverse().map((row) => (
                <tr key={row.key} className="hover:bg-tm-surface-alt/50 transition-colors">
                  <td className="py-2.5 px-3 font-bold text-tm-text">
                    {row.label}{' '}
                    <span className="text-[10px] font-normal text-tm-text-muted">({row.fullLabel})</span>
                  </td>
                  <td className="py-2.5 px-3 text-right font-black text-tm-accent tabular-nums">{row.visits}</td>
                  <td className="py-2.5 px-3 text-right font-bold text-emerald-600 dark:text-emerald-400 tabular-nums">
                    {row.uniqueVisitors}
                  </td>
                  <td className="py-2.5 px-3 text-right font-semibold text-sky-600 dark:text-sky-400 tabular-nums">
                    {row.loggedInUsers}
                  </td>
                  <td className="py-2.5 px-3 text-right font-semibold text-tm-text tabular-nums">
                    {row.registrations}
                  </td>
                  <td className="py-2.5 px-3 text-right font-semibold text-tm-text-soft tabular-nums">
                    {row.quizzes}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {/* 4-Column Breakdown: Platforms, Traffic Sources, Popular Pages, Candidate Districts */}
      {summary && (
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-4 gap-4">
          {/* Device Platforms */}
          <div className="bg-tm-surface border border-tm-border rounded-2xl p-4 sm:p-5 space-y-3">
            <h4 className="text-sm font-black text-tm-text flex items-center gap-2">
              <Smartphone className="w-4 h-4 text-tm-accent" />
              <span>{language === 'hi' ? 'प्लेटफ़ॉर्म एवं डिवाइस' : 'Platforms & Devices'}</span>
            </h4>
            {summary.platformBreakdown.length === 0 ? (
              <p className="text-xs text-tm-text-muted">
                {language === 'hi' ? 'कोई डिवाइस डेटा अभी दर्ज नहीं है।' : 'No device visits recorded yet.'}
              </p>
            ) : (
              <div className="space-y-2.5">
                {summary.platformBreakdown.map((item) => (
                  <div key={item.name} className="space-y-1">
                    <div className="flex items-center justify-between text-xs">
                      <span className="font-semibold text-tm-text flex items-center gap-1.5">
                        {item.name.toLowerCase().includes('android') ? (
                          <Smartphone className="w-3.5 h-3.5 text-emerald-500" />
                        ) : (
                          <Laptop className="w-3.5 h-3.5 text-sky-500" />
                        )}
                        {item.name}
                      </span>
                      <span className="font-mono font-bold text-tm-accent tabular-nums">
                        {item.count} ({item.pct}%)
                      </span>
                    </div>
                    <div className="h-2 rounded-full bg-tm-bg overflow-hidden border border-tm-border/60">
                      <div
                        className="h-full bg-tm-accent rounded-full transition-all"
                        style={{ width: `${Math.max(4, item.pct)}%` }}
                      />
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* Most Visited Sections */}
          <div className="bg-tm-surface border border-tm-border rounded-2xl p-4 sm:p-5 space-y-3">
            <h4 className="text-sm font-black text-tm-text flex items-center gap-2">
              <Eye className="w-4 h-4 text-sky-500" />
              <span>{language === 'hi' ? 'सबसे लोकप्रिय अनुभाग' : 'Most Visited Sections'}</span>
            </h4>
            {summary.topViews.length === 0 ? (
              <p className="text-xs text-tm-text-muted">
                {language === 'hi' ? 'पेज व्यू डेटा अभी प्रतीक्षा में है।' : 'Waiting for page view data.'}
              </p>
            ) : (
              <div className="space-y-2.5">
                {summary.topViews.map((item) => (
                  <div key={item.view} className="space-y-1">
                    <div className="flex items-center justify-between text-xs">
                      <span className="font-semibold text-tm-text">
                        {formatViewDisplayName(item.view, language)}
                      </span>
                      <span className="font-mono font-bold text-sky-500 tabular-nums">
                        {item.count} ({item.pct}%)
                      </span>
                    </div>
                    <div className="h-2 rounded-full bg-tm-bg overflow-hidden border border-tm-border/60">
                      <div
                        className="h-full bg-sky-500 rounded-full transition-all"
                        style={{ width: `${Math.max(4, item.pct)}%` }}
                      />
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* Campaign & Social Traffic Sources */}
          <div className="bg-tm-surface border border-tm-border rounded-2xl p-4 sm:p-5 space-y-3">
            <h4 className="text-sm font-black text-tm-text flex items-center gap-2">
              <Share2 className="w-4 h-4 text-amber-500" />
              <span>{language === 'hi' ? 'ट्रैफ़िक स्रोत (SEO / सोशल)' : 'Campaign & Search Sources'}</span>
            </h4>
            {!summary.sourceBreakdown || summary.sourceBreakdown.length === 0 ? (
              <p className="text-xs text-tm-text-muted">
                {language === 'hi'
                  ? 'Facebook, Instagram, YouTube, X व Google स्रोत डेटा प्रतीक्षा में है।'
                  : 'Waiting for referral & UTM campaign visits.'}
              </p>
            ) : (
              <div className="space-y-2.5">
                {summary.sourceBreakdown.map((item) => (
                  <div key={item.source} className="space-y-1">
                    <div className="flex items-center justify-between text-xs">
                      <span className="font-semibold text-tm-text capitalize">{item.source}</span>
                      <span className="font-mono font-bold text-amber-600 dark:text-amber-400 tabular-nums">
                        {item.count} ({item.pct}%)
                      </span>
                    </div>
                    <div className="h-2 rounded-full bg-tm-bg overflow-hidden border border-tm-border/60">
                      <div
                        className="h-full bg-amber-500 rounded-full transition-all"
                        style={{ width: `${Math.max(4, item.pct)}%` }}
                      />
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* Top Districts */}
          <div className="bg-tm-surface border border-tm-border rounded-2xl p-4 sm:p-5 space-y-3">
            <h4 className="text-sm font-black text-tm-text flex items-center gap-2">
              <MapPin className="w-4 h-4 text-emerald-500" />
              <span>{language === 'hi' ? 'पंजीकृत यूज़र्स (जिले के अनुसार)' : 'Registered Users by District'}</span>
            </h4>
            {summary.districtBreakdown.length === 0 ? (
              <p className="text-xs text-tm-text-muted">
                {language === 'hi' ? 'जिला डेटा उपलब्ध नहीं है।' : 'No district records available yet.'}
              </p>
            ) : (
              <div className="space-y-2">
                {summary.districtBreakdown.map((item) => (
                  <div
                    key={item.district}
                    className="flex items-center justify-between text-xs bg-tm-bg border border-tm-border px-3 py-2 rounded-xl"
                  >
                    <span className="font-semibold text-tm-text truncate">{item.district}</span>
                    <span className="font-black text-emerald-600 dark:text-emerald-400 tabular-nums">
                      {item.count}
                    </span>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      )}

      {/* Recent Website Visitors & Sessions Log */}
      <div className="bg-tm-surface border border-tm-border rounded-2xl p-4 sm:p-5 space-y-4">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3 border-b border-tm-border pb-3">
          <div>
            <h4 className="text-sm sm:text-base font-black text-tm-text flex items-center gap-2">
              <UserCheck className="w-4 h-4 text-tm-accent" />
              <span>
                {language === 'hi' ? 'हालिया वेबसाइट विज़िटर एवं लाइव सत्र' : 'Recent Website Visitors & Live Sessions'} (
                {filteredSessions.length})
              </span>
            </h4>
            <p className="text-xs text-tm-text-muted">
              {language === 'hi'
                ? 'प्रत्येक आगंतुक का नाम/ईमेल (या गेस्ट आईडी), देखा गया पेज, डिवाइस और अंतिम गतिविधि समय।'
                : 'Inspect recent signed-in and guest visitors with viewed pages, device/OS telemetry, and last activity.'}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <div className="relative flex-1 sm:flex-none sm:w-56">
              <Search className="w-3.5 h-3.5 text-tm-text-muted absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={sessionSearch}
                onChange={(e) => setSessionSearch(e.target.value)}
                placeholder={language === 'hi' ? 'नाम, डिवाइस, पेज खोजें...' : 'Search visitor, device, view...'}
                className="w-full bg-tm-bg border border-tm-border pl-8 pr-3 py-1.5 rounded-xl text-xs text-tm-text placeholder-slate-400 focus:outline-none focus:border-tm-accent"
              />
            </div>

            <div className="inline-flex bg-tm-bg border border-tm-border p-1 rounded-xl gap-1">
              {(
                [
                  { id: 'all', hi: 'सभी', en: 'All' },
                  { id: 'live', hi: 'लाइव', en: 'Live' },
                  { id: 'registered', hi: 'पंजीकृत', en: 'Users' },
                  { id: 'guest', hi: 'गेस्ट', en: 'Guests' },
                ] as const
              ).map((f) => (
                <button
                  key={f.id}
                  type="button"
                  onClick={() => setSessionFilter(f.id)}
                  className={`px-2.5 py-1 rounded-lg text-[11px] font-bold transition-colors ${
                    sessionFilter === f.id
                      ? 'bg-tm-accent text-tm-accent-fg'
                      : 'text-tm-text-soft hover:text-tm-text'
                  }`}
                >
                  {language === 'hi' ? f.hi : f.en}
                </button>
              ))}
            </div>
          </div>
        </div>

        {filteredSessions.length === 0 ? (
          <div className="py-8 text-center text-xs text-tm-text-muted">
            {language === 'hi' ? 'कोई मेल खाने वाला विज़िटर सत्र नहीं मिला।' : 'No matching visitor sessions found.'}
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead>
                <tr className="border-b border-tm-border text-tm-text-muted uppercase tracking-wider text-[10px]">
                  <th className="py-2.5 px-3">{language === 'hi' ? 'विज़िटर / यूज़र विवरण' : 'Visitor / User'}</th>
                  <th className="py-2.5 px-3">{language === 'hi' ? 'संपर्क व परीक्षा गतिविधि' : 'Contact & Quiz Stats'}</th>
                  <th className="py-2.5 px-3">{language === 'hi' ? 'देखे गए पेज' : 'Pages Visited'}</th>
                  <th className="py-2.5 px-3">{language === 'hi' ? 'डिवाइस व प्लेटफ़ॉर्म' : 'Device & Platform'}</th>
                  <th className="py-2.5 px-3">{language === 'hi' ? 'अंतिम सक्रियता' : 'Last Active'}</th>
                  <th className="py-2.5 px-3 text-right">{language === 'hi' ? 'विवरण' : 'Inspect'}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-tm-border">
                {filteredSessions.map((s) => {
                  const matchedUser = s.userId ? usersById.get(s.userId) : undefined;
                  const qStats = s.userId ? userQuizStats.get(s.userId) : undefined;
                  return (
                    <tr key={s.sessionId} className="hover:bg-tm-surface-alt/50 transition-colors">
                      <td className="py-3 px-3">
                        <div className="flex items-center gap-2">
                          <span
                            className={`w-2.5 h-2.5 rounded-full shrink-0 ${
                              s.isLive ? 'bg-emerald-500 animate-pulse' : 'bg-slate-400'
                            }`}
                            title={s.isLive ? 'Live (active <15m)' : 'Recent session'}
                          />
                          <div>
                            <div className="flex items-center gap-1.5 flex-wrap">
                              <span className="font-bold text-tm-text">
                                {s.userName || (s.isAuthenticated ? 'Registered User' : 'Guest Visitor')}
                              </span>
                              {s.userPlan === 'pro' || s.userRole === 'admin' ? (
                                <span className="inline-flex items-center gap-0.5 text-[10px] font-black uppercase px-1.5 py-0.5 rounded bg-tm-accent/20 text-tm-accent">
                                  <Crown className="w-2.5 h-2.5" />
                                  {s.userRole === 'admin' ? 'ADMIN' : 'PRO'}
                                </span>
                              ) : s.isAuthenticated ? (
                                <span className="text-[10px] font-bold px-1.5 py-0.5 rounded bg-emerald-500/15 text-emerald-600 dark:text-emerald-400">
                                  USER
                                </span>
                              ) : (
                                <span className="text-[10px] font-bold px-1.5 py-0.5 rounded bg-tm-bg border border-tm-border text-tm-text-muted">
                                  GUEST
                                </span>
                              )}
                            </div>
                            <p className="text-[10px] font-mono text-tm-text-muted mt-0.5">
                              {s.visitorId}
                            </p>
                          </div>
                        </div>
                      </td>

                      <td className="py-3 px-3">
                        {s.isAuthenticated ? (
                          <div className="space-y-0.5">
                            {s.userEmail && <p className="text-tm-text-soft">{s.userEmail}</p>}
                            {s.userMobile && <p className="font-mono text-[11px] text-tm-text-muted">{s.userMobile}</p>}
                            {qStats && (
                              <p className="text-[10px] font-bold text-tm-accent">
                                {qStats.count} {language === 'hi' ? 'टेस्ट' : 'tests'} · Avg {qStats.avgPct}%
                              </p>
                            )}
                          </div>
                        ) : (
                          <span className="text-[11px] text-tm-text-muted italic">
                            {language === 'hi' ? 'अनाम विज़िटर (लॉग-इन नहीं)' : 'Anonymous visitor'}
                          </span>
                        )}
                      </td>

                      <td className="py-3 px-3">
                        <div className="space-y-1">
                          <span className="inline-flex items-center gap-1 text-[11px] font-bold text-tm-text">
                            <CheckCircle2 className="w-3 h-3 text-tm-accent" />
                            {formatViewDisplayName(s.currentView, language)}
                          </span>
                          <p className="text-[10px] text-tm-text-muted">
                            {s.pageViews} {language === 'hi' ? 'व्यू' : 'views'} ·{' '}
                            {s.viewsVisited
                              .slice(-3)
                              .map((v) => formatViewDisplayName(v, language))
                              .join(', ')}
                          </p>
                        </div>
                      </td>

                      <td className="py-3 px-3">
                        <p className="font-semibold text-tm-text truncate max-w-[180px]" title={s.deviceName}>
                          {s.deviceName}
                        </p>
                        <p className="text-[10px] text-tm-text-muted">
                          {s.platform} · v{s.appVersion}
                          {s.utmSource ? ` · via ${s.utmSource}` : ''}
                        </p>
                      </td>

                      <td className="py-3 px-3">
                        <div className="flex items-center gap-1 text-[11px] text-tm-text-soft">
                          <Clock className="w-3 h-3 text-tm-text-muted shrink-0" />
                          <span>{formatRelTime(s.lastSeenAt)}</span>
                        </div>
                      </td>

                      <td className="py-3 px-3 text-right">
                        {matchedUser ? (
                          <button
                            type="button"
                            onClick={() => onInspectUserById(matchedUser.uid)}
                            className="px-2.5 py-1.5 rounded-lg bg-tm-bg hover:bg-tm-surface-alt border border-tm-border text-[11px] font-bold text-tm-accent inline-flex items-center gap-1"
                          >
                            <Eye className="w-3.5 h-3.5" />
                            <span>{language === 'hi' ? 'प्रोफ़ाइल' : 'Profile'}</span>
                          </button>
                        ) : (
                          <span className="text-[10px] text-tm-text-muted">—</span>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
};

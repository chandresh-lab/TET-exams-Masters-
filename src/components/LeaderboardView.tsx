import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  Award,
  BookOpen,
  Calendar,
  Crown,
  Filter,
  Medal,
  RefreshCw,
  Search,
  Share2,
  Sparkles,
  Target,
  TrendingUp,
  Trophy,
  Users,
  XCircle,
  Copy,
  Check,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { useLanguage } from '../context/LanguageContext';
import { fetchGlobalLeaderboard } from '../firebase/db';
import {
  LeaderboardEntry,
  LeaderboardExamFilter,
  LeaderboardPeriod,
  LeaderboardResponse,
} from '../types';
import { CLOUD_UPDATED_EVENT } from '../utils/cloudSync';
import { getIstPeriodMeta } from '../utils/leaderboardUtils';
import { CircularAvatar } from './CircularAvatar';
import { AaravBrandLogo } from './AaravBrandLogo';
import { DropdownOption, SelectDropdown } from './DropdownMenu';
import { SocialShareBar } from './SocialShareBar';
import heroClassroomImg from '../assets/images/hero_indian_classroom_1795312691662.jpg';

interface LeaderboardViewProps {
  onNavigate: (view: string) => void;
  onOpenAuth?: (mode: 'login' | 'register') => void;
}

const EXAM_LABELS: Record<LeaderboardExamFilter, { hi: string; en: string }> = {
  ALL: { hi: 'सभी परीक्षाएं', en: 'All Exams' },
  UPTET: { hi: 'UPTET', en: 'UPTET' },
  CTET: { hi: 'CTET', en: 'CTET' },
  SUPER_TET_PRT: { hi: 'Super TET PRT', en: 'Super TET PRT' },
  SUPER_TET_JUNIOR: { hi: 'Super TET Junior', en: 'Super TET Junior' },
  TGT: { hi: 'UP TGT', en: 'UP TGT' },
  PGT: { hi: 'UP PGT', en: 'UP PGT' },
};

export const LeaderboardView: React.FC<LeaderboardViewProps> = ({
  onNavigate,
  onOpenAuth,
}) => {
  const { currentUser } = useAuth();
  const { language } = useLanguage();

  const [periodType, setPeriodType] = useState<LeaderboardPeriod>('weekly');
  const [examFilter, setExamFilter] = useState<LeaderboardExamFilter>('ALL');
  const [searchQuery, setSearchQuery] = useState('');
  const [data, setData] = useState<LeaderboardResponse | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [isRefreshing, setIsRefreshing] = useState(false);
  const [copiedRank, setCopiedRank] = useState(false);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [heroImgFailed, setHeroImgFailed] = useState(false);

  const loadLeaderboard = useCallback(
    async (silent = false) => {
      if (silent) {
        setIsRefreshing(true);
      } else {
        setIsLoading(true);
      }
      setLoadError(null);
      try {
        const res = await fetchGlobalLeaderboard({
          periodType,
          exam: examFilter,
          currentUserId: currentUser?.uid,
          limit: 50,
        });
        setData(res);
      } catch (err) {
        console.error('Leaderboard load error:', err);
        setLoadError(
          language === 'hi'
            ? 'लीडरबोर्ड रैंकिंग लोड करने में समस्या आई। कृपया पुनः प्रयास करें।'
            : 'Could not load global leaderboard rankings. Please retry.'
        );
      } finally {
        setIsLoading(false);
        setIsRefreshing(false);
      }
    },
    [periodType, examFilter, currentUser?.uid, language]
  );

  useEffect(() => {
    void loadLeaderboard(false);
    const onCloudUpdated = () => {
      void loadLeaderboard(true);
    };
    window.addEventListener(CLOUD_UPDATED_EVENT, onCloudUpdated);
    return () => window.removeEventListener(CLOUD_UPDATED_EVENT, onCloudUpdated);
  }, [loadLeaderboard]);

  const istMeta = useMemo(() => getIstPeriodMeta(), []);
  const activePeriodLabel =
    periodType === 'weekly'
      ? language === 'hi'
        ? data?.periodLabelHi || istMeta.weekRangeLabelHi
        : data?.periodLabelEn || istMeta.weekRangeLabelEn
      : language === 'hi'
        ? data?.periodLabelHi || istMeta.monthLabelHi
        : data?.periodLabelEn || istMeta.monthLabelEn;

  const entries = data?.entries || [];

  const filteredEntries = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return entries;
    return entries.filter(
      (entry) =>
        entry.displayName.toLowerCase().includes(q) ||
        (entry.district && entry.district.toLowerCase().includes(q)) ||
        (entry.qualification && entry.qualification.toLowerCase().includes(q))
    );
  }, [entries, searchQuery]);

  const topThree = useMemo(() => entries.slice(0, 3), [entries]);
  // Classic visual podium order on desktop: #2 (left), #1 (center), #3 (right)
  const podiumDisplayOrder = useMemo(() => {
    if (topThree.length === 3) return [topThree[1], topThree[0], topThree[2]];
    return topThree;
  }, [topThree]);

  const examOptions = useMemo<DropdownOption<LeaderboardExamFilter>[]>(() => {
    return (Object.keys(EXAM_LABELS) as LeaderboardExamFilter[]).map((key) => ({
      value: key,
      label: language === 'hi' ? EXAM_LABELS[key].hi : EXAM_LABELS[key].en,
    }));
  }, [language]);

  const currentUserEntry = data?.currentUserEntry || null;
  const currentUserRank = data?.currentUserRank ?? null;
  const leaderPoints = entries[0]?.scorePoints || 0;
  const pointsBehindLeader =
    currentUserEntry && leaderPoints > currentUserEntry.scorePoints
      ? leaderPoints - currentUserEntry.scorePoints
      : 0;

  const formatUpdatedTime = (iso: string) => {
    const dt = new Date(iso);
    if (Number.isNaN(dt.getTime())) return '—';
    return dt.toLocaleDateString(language === 'hi' ? 'hi-IN' : 'en-IN', {
      day: '2-digit',
      month: 'short',
      hour: '2-digit',
      minute: '2-digit',
    });
  };

  const renderRankIcon = (rank: number) => {
    if (rank === 1) return <Crown className="w-4 h-4 text-amber-500 shrink-0" />;
    if (rank === 2) return <Medal className="w-4 h-4 text-slate-400 shrink-0" />;
    if (rank === 3) return <Award className="w-4 h-4 text-amber-700 dark:text-amber-500 shrink-0" />;
    return null;
  };

  return (
    <div className="max-w-6xl mx-auto space-y-6 pb-20">
      {/* Editorial Hero Header */}
      <section className="relative rounded-3xl overflow-hidden border border-tm-border shadow-xl bg-slate-950 text-white">
        {!heroImgFailed ? (
          <img
            src={heroClassroomImg}
            alt={language === 'hi' ? 'TET MASTER वैश्विक लीडरबोर्ड' : 'TET MASTER Global Leaderboard'}
            referrerPolicy="no-referrer"
            onError={() => setHeroImgFailed(true)}
            className="absolute inset-0 w-full h-full object-cover object-center opacity-35"
          />
        ) : (
          <div className="absolute inset-0 bg-gradient-to-br from-blue-950 via-slate-900 to-slate-950" />
        )}
        <div className="absolute inset-0 bg-gradient-to-r from-slate-950/95 via-slate-950/80 to-slate-950/65" />

        <div className="relative p-5 sm:p-8 flex flex-col lg:flex-row lg:items-center justify-between gap-6">
          <div className="space-y-3 max-w-2xl">
            <div className="flex flex-wrap items-center gap-2 text-xs font-semibold text-blue-100/90">
              <span className="p-0.5 shrink-0">
                <AaravBrandLogo variant="icon" className="w-7 h-7" />
              </span>
              <span>
                {language === 'hi' ? 'अखिल भारतीय रैंकिंग' : 'All-India Rankings'}
              </span>
              <span aria-hidden="true" className="opacity-60">·</span>
              <span className="text-amber-300 font-bold tabular-nums">{activePeriodLabel}</span>
              <span aria-hidden="true" className="opacity-60">·</span>
              <span className="tabular-nums">
                {data?.totalParticipants ?? 0}{' '}
                {language === 'hi' ? 'सक्रिय प्रतिभागी' : 'Active Aspirants'}
              </span>
            </div>

            <h1 className="text-2xl sm:text-4xl font-extrabold tracking-tight text-balance leading-tight">
              {periodType === 'weekly'
                ? language === 'hi'
                  ? 'साप्ताहिक ग्लोबल लीडरबोर्ड'
                  : 'Weekly Global Leaderboard'
                : language === 'hi'
                  ? 'मासिक ग्लोबल लीडरबोर्ड'
                  : 'Monthly Global Leaderboard'}
            </h1>

            <p className="text-xs sm:text-sm text-blue-100/85 leading-relaxed">
              {language === 'hi'
                ? 'UPTET, CTET, Super TET एवं TGT/PGT मॉक टेस्ट में अर्जित अंकों, सटीकता और उत्तीर्ण टेस्ट की निरंतरता के आधार पर रीयल-टाइम वैश्विक रैंक।'
                : 'Live global standings ranked by total quiz marks earned, qualification consistency, and best accuracy across UPTET, CTET, Super TET & TGT/PGT tests.'}
            </p>
          </div>

          {/* Period & Exam Controls */}
          <div className="flex flex-col sm:flex-row lg:flex-col items-stretch sm:items-center lg:items-end gap-3 shrink-0">
            {/* Segmented Period Toggle */}
            <div
              role="tablist"
              aria-label={language === 'hi' ? 'रैंकिंग अवधि चुनें' : 'Select ranking period'}
              className="inline-flex items-center p-1 rounded-xl bg-white/10 border border-white/15 backdrop-blur-md"
            >
              <button
                type="button"
                role="tab"
                aria-selected={periodType === 'weekly'}
                onClick={() => setPeriodType('weekly')}
                className={`px-4 py-2 rounded-lg text-xs sm:text-sm font-bold transition-all whitespace-nowrap flex items-center gap-1.5 ${
                  periodType === 'weekly'
                    ? 'bg-amber-400 text-slate-950 shadow-sm'
                    : 'text-blue-100 hover:text-white'
                }`}
              >
                <Calendar className="w-3.5 h-3.5 shrink-0" />
                <span>{language === 'hi' ? 'साप्ताहिक' : 'Weekly'}</span>
              </button>
              <button
                type="button"
                role="tab"
                aria-selected={periodType === 'monthly'}
                onClick={() => setPeriodType('monthly')}
                className={`px-4 py-2 rounded-lg text-xs sm:text-sm font-bold transition-all whitespace-nowrap flex items-center gap-1.5 ${
                  periodType === 'monthly'
                    ? 'bg-amber-400 text-slate-950 shadow-sm'
                    : 'text-blue-100 hover:text-white'
                }`}
              >
                <Trophy className="w-3.5 h-3.5 shrink-0" />
                <span>{language === 'hi' ? 'मासिक' : 'Monthly'}</span>
              </button>
            </div>

            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => onNavigate('exams')}
                className="px-4 py-2 rounded-xl bg-white text-slate-950 hover:bg-blue-50 text-xs sm:text-sm font-extrabold flex items-center gap-1.5 transition-colors whitespace-nowrap"
              >
                <BookOpen className="w-4 h-4 text-blue-700" />
                <span>{language === 'hi' ? 'टेस्ट देकर रैंक बढ़ाएं' : 'Take Test & Climb'}</span>
              </button>

              <button
                type="button"
                onClick={() => void loadLeaderboard(true)}
                disabled={isRefreshing}
                title={language === 'hi' ? 'रैंकिंग रीफ्रेश करें' : 'Refresh Leaderboard'}
                className="p-2.5 rounded-xl bg-white/10 hover:bg-white/20 border border-white/15 text-white transition-colors disabled:opacity-60"
              >
                <RefreshCw className={`w-4 h-4 ${isRefreshing ? 'animate-spin' : ''}`} />
              </button>
            </div>
          </div>
        </div>
      </section>

      {/* Current User Standing Card */}
      <section className="bg-tm-surface border border-tm-border rounded-2xl p-4 sm:p-5 shadow-sm">
        {currentUser ? (
          <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
            <div className="flex items-center gap-3.5 min-w-0">
              <CircularAvatar
                src={currentUser.photoUrl}
                alt={currentUser.fullName}
                fallbackText={currentUser.fullName}
                size="md"
                ringTone={currentUserRank && currentUserRank <= 3 ? 'amber' : 'accent'}
              />
              <div className="min-w-0 space-y-0.5">
                <div className="flex flex-wrap items-center gap-2 text-xs text-tm-text-muted">
                  <span className="font-bold text-tm-accent">
                    {language === 'hi' ? 'आपकी वर्तमान स्थिति' : 'Your Current Standing'}
                  </span>
                  <span aria-hidden="true">·</span>
                  <span>{currentUser.district || currentUser.qualification}</span>
                </div>
                <p className="text-base sm:text-lg font-extrabold text-tm-text truncate">
                  {currentUser.fullName}
                </p>
                <p className="text-xs text-tm-text-soft tabular-nums">
                  {currentUserEntry ? (
                    pointsBehindLeader > 0 ? (
                      language === 'hi' ? (
                        `रैंक #1 से केवल ${pointsBehindLeader.toLocaleString()} अंक पीछे`
                      ) : (
                        `${pointsBehindLeader.toLocaleString()} pts behind Rank #1`
                      )
                    ) : (
                      language === 'hi'
                        ? 'आप इस अवधि में शीर्ष स्थान पर हैं!'
                        : 'You hold the top position for this period!'
                    )
                  ) : language === 'hi' ? (
                    `इस ${periodType === 'weekly' ? 'सप्ताह' : 'माह'} में अभी तक कोई टेस्ट सबमिट नहीं हुआ है`
                  ) : (
                    `No tests submitted yet for this ${periodType} window`
                  )}
                </p>
              </div>
            </div>

            <div className="flex flex-col sm:items-end gap-3 shrink-0">
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 sm:gap-5 pt-3 md:pt-0 border-t md:border-t-0 border-tm-border tabular-nums">
                <div>
                  <p className="text-[11px] font-medium text-tm-text-muted">
                    {language === 'hi' ? 'आपकी रैंक' : 'Global Rank'}
                  </p>
                  <p className="text-xl font-black font-mono text-tm-accent">
                    {currentUserRank ? `#${currentUserRank}` : '—'}
                  </p>
                </div>
                <div>
                  <p className="text-[11px] font-medium text-tm-text-muted">
                    {language === 'hi' ? 'कुल पॉइंट्स' : 'Score Points'}
                  </p>
                  <p className="text-xl font-black font-mono text-tm-text">
                    {currentUserEntry ? currentUserEntry.scorePoints.toLocaleString() : '0'}
                  </p>
                </div>
                <div>
                  <p className="text-[11px] font-medium text-tm-text-muted">
                    {language === 'hi' ? 'औसत सटीकता' : 'Avg Score'}
                  </p>
                  <p className="text-xl font-black font-mono text-emerald-600 dark:text-emerald-400">
                    {currentUserEntry ? `${currentUserEntry.avgPercentage}%` : '0%'}
                  </p>
                </div>
                <div>
                  <p className="text-[11px] font-medium text-tm-text-muted">
                    {language === 'hi' ? 'पूर्ण टेस्ट' : 'Tests Done'}
                  </p>
                  <p className="text-xl font-black font-mono text-tm-text">
                    {currentUserEntry ? currentUserEntry.testsCompleted : 0}
                  </p>
                </div>
              </div>

              {currentUserEntry && currentUserRank && (
                <div className="space-y-2.5 flex flex-col sm:items-end">
                  <div className="flex flex-wrap items-center gap-2">
                    <a
                      href={`https://api.whatsapp.com/send?text=${encodeURIComponent(
                        `🏆 TET MASTER ${periodType === 'weekly' ? 'Weekly' : 'Monthly'} Rank #${currentUserRank}\n` +
                          `👤 ${currentUser.fullName}\n` +
                          `📊 ${currentUserEntry.scorePoints.toLocaleString()} Points · ${currentUserEntry.avgPercentage}% Avg Score (${currentUserEntry.testsCompleted} Tests)\n` +
                          `Join & practice UPTET, CTET, Super TET & TGT/PGT on TET MASTER!`
                      )}`}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="px-3 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-bold inline-flex items-center gap-1.5 transition-colors whitespace-nowrap"
                    >
                      <Share2 className="w-3.5 h-3.5" />
                      <span>{language === 'hi' ? 'रैंक साझा करें' : 'Share Rank'}</span>
                    </a>
                    <button
                      type="button"
                      onClick={() => {
                        const rankText =
                          `🏆 TET MASTER ${periodType === 'weekly' ? 'Weekly' : 'Monthly'} Rank #${currentUserRank} — ` +
                          `${currentUser.fullName} (${currentUserEntry.scorePoints.toLocaleString()} pts, ${currentUserEntry.avgPercentage}% avg)`;
                        navigator.clipboard?.writeText(rankText).then(() => {
                          setCopiedRank(true);
                          window.setTimeout(() => setCopiedRank(false), 2200);
                        }).catch(() => {});
                      }}
                      className="px-3 py-1.5 rounded-lg bg-tm-bg hover:bg-tm-surface-alt border border-tm-border text-tm-text-soft text-xs font-bold inline-flex items-center gap-1.5 transition-colors whitespace-nowrap"
                    >
                      {copiedRank ? <Check className="w-3.5 h-3.5 text-emerald-500" /> : <Copy className="w-3.5 h-3.5 text-tm-accent" />}
                      <span>
                        {copiedRank
                          ? (language === 'hi' ? 'कॉपी हुआ!' : 'Copied!')
                          : (language === 'hi' ? 'रैंक कॉपी करें' : 'Copy Rank')}
                      </span>
                    </button>
                  </div>

                  <SocialShareBar
                    compact
                    hideWhatsapp
                    title={`TET MASTER ${periodType === 'weekly' ? 'Weekly' : 'Monthly'} Leaderboard Rank #${currentUserRank}`}
                    summaryText={`🏆 Ranked #${currentUserRank} on TET MASTER ${periodType === 'weekly' ? 'Weekly' : 'Monthly'} All-India Leaderboard (${currentUserEntry.scorePoints.toLocaleString()} pts · ${currentUserEntry.avgPercentage}% Avg)!`}
                    path="/leaderboard"
                    campaign="leaderboard_rank_share"
                  />
                </div>
              )}
            </div>
          </div>
        ) : (
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-xl bg-tm-accent/10 flex items-center justify-center shrink-0">
                <Target className="w-5 h-5 text-tm-accent" />
              </div>
              <div>
                <p className="text-sm font-bold text-tm-text">
                  {language === 'hi'
                    ? 'लीडरबोर्ड में अपनी रैंक दर्ज करने के लिए लॉगिन करें'
                    : 'Sign in to track your rank on the Global Leaderboard'}
                </p>
                <p className="text-xs text-tm-text-muted">
                  {language === 'hi'
                    ? 'प्रत्येक पूर्ण मॉक टेस्ट के बाद आपकी साप्ताहिक व मासिक रैंक स्वतः अपडेट होती है।'
                    : 'Your weekly and monthly standing updates automatically after every completed quiz.'}
                </p>
              </div>
            </div>
            {onOpenAuth && (
              <button
                type="button"
                onClick={() => onOpenAuth('login')}
                className="px-4 py-2 bg-tm-accent hover:bg-tm-accent-hover text-tm-accent-fg text-xs font-extrabold rounded-xl whitespace-nowrap shrink-0"
              >
                {language === 'hi' ? 'लॉगिन / पंजीकरण' : 'Login / Register'}
              </button>
            )}
          </div>
        )}
      </section>

      {/* Filter & Search Toolbar */}
      <section className="bg-tm-surface border border-tm-border rounded-2xl p-3.5 sm:p-4 grid grid-cols-1 sm:grid-cols-12 gap-3 items-center">
        <div className="sm:col-span-5 lg:col-span-4">
          <SelectDropdown
            value={examFilter}
            options={examOptions}
            onChange={(val) => setExamFilter(val)}
            labelIcon={<Filter className="w-3.5 h-3.5 text-tm-accent" />}
            compact
            ariaLabel={language === 'hi' ? 'परीक्षा फ़िल्टर' : 'Filter leaderboard by exam'}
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
                ? 'अभ्यर्थी का नाम, जिला या योग्यता खोजें...'
                : 'Search aspirant name, district, or qualification...'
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
            type="button"
            onClick={() => void loadLeaderboard(false)}
            className="px-3.5 py-1.5 bg-red-500/20 hover:bg-red-500/30 text-red-800 dark:text-red-200 text-xs font-bold rounded-lg shrink-0"
          >
            {language === 'hi' ? 'पुनः प्रयास' : 'Retry'}
          </button>
        </div>
      )}

      {/* Loading Skeleton */}
      {isLoading ? (
        <div className="space-y-5">
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            {[1, 2, 3].map((i) => (
              <div
                key={i}
                className="bg-tm-surface border border-tm-border rounded-2xl p-6 h-52 animate-pulse"
              />
            ))}
          </div>
          <div className="bg-tm-surface border border-tm-border rounded-2xl p-5 space-y-3">
            {[1, 2, 3, 4, 5].map((r) => (
              <div key={r} className="h-12 bg-tm-surface-alt rounded-xl animate-pulse" />
            ))}
          </div>
        </div>
      ) : entries.length === 0 ? (
        /* Empty State */
        <section className="bg-tm-surface border border-tm-border rounded-2xl p-10 text-center space-y-4">
          <Trophy className="w-12 h-12 text-amber-500 mx-auto" />
          <div className="space-y-1.5 max-w-md mx-auto">
            <h2 className="text-lg sm:text-xl font-extrabold text-tm-text">
              {language === 'hi'
                ? `इस ${periodType === 'weekly' ? 'सप्ताह' : 'माह'} में अभी कोई स्कोर दर्ज नहीं है`
                : `No Ranked Attempts for This ${periodType === 'weekly' ? 'Week' : 'Month'} Yet`}
            </h2>
            <p className="text-xs sm:text-sm text-tm-text-muted leading-relaxed">
              {language === 'hi'
                ? `${EXAM_LABELS[examFilter].hi} श्रेणी में पहला मॉक टेस्ट पूरा करें और रैंक #1 पर अपना नाम दर्ज करें!`
                : `Complete the first ${EXAM_LABELS[examFilter].en} practice or mock test in this window to claim Rank #1 on the global board.`}
            </p>
          </div>
          <div className="flex flex-wrap items-center justify-center gap-3 pt-1">
            <button
              type="button"
              onClick={() => onNavigate('exams')}
              className="px-5 py-2.5 bg-tm-accent hover:bg-tm-accent-hover text-tm-accent-fg text-xs sm:text-sm font-extrabold rounded-xl transition-colors"
            >
              {language === 'hi' ? 'मॉक टेस्ट शुरू करें' : 'Start a Mock Test'}
            </button>
            {periodType === 'weekly' && (
              <button
                type="button"
                onClick={() => setPeriodType('monthly')}
                className="px-5 py-2.5 bg-tm-bg hover:bg-tm-surface-alt text-tm-text-soft border border-tm-border text-xs sm:text-sm font-bold rounded-xl transition-colors"
              >
                {language === 'hi' ? 'मासिक रैंकिंग देखें' : 'View Monthly Rankings'}
              </button>
            )}
            {examFilter !== 'ALL' && (
              <button
                type="button"
                onClick={() => setExamFilter('ALL')}
                className="px-5 py-2.5 bg-tm-bg hover:bg-tm-surface-alt text-tm-text-soft border border-tm-border text-xs sm:text-sm font-bold rounded-xl transition-colors"
              >
                {language === 'hi' ? 'सभी परीक्षाएं दिखाएं' : 'Show All Exams'}
              </button>
            )}
          </div>
        </section>
      ) : (
        <>
          {/* Top 3 Performers Podium */}
          {!searchQuery.trim() && topThree.length > 0 && (
            <section aria-label={language === 'hi' ? 'शीर्ष 3 प्रदर्शनकर्ता' : 'Top 3 Performers'} className="space-y-3">
              <div className="flex items-center justify-between">
                <h2 className="text-base sm:text-lg font-extrabold text-tm-text flex items-center gap-2">
                  <Sparkles className="w-4 h-4 text-amber-500" />
                  <span>
                    {language === 'hi' ? 'शीर्ष 3 रैंक धारक' : 'Top 3 Performers'}
                  </span>
                </h2>
                <span className="text-xs text-tm-text-muted tabular-nums">
                  {activePeriodLabel}
                </span>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-3 gap-4 items-end">
                {podiumDisplayOrder.map((entry: LeaderboardEntry) => {
                  const rank = entry.rank || 1;
                  const isFirst = rank === 1;
                  const isSecond = rank === 2;
                  const isMe = currentUser?.uid === entry.userId;

                  const podiumSurface = isFirst
                    ? 'border-amber-400/70 bg-gradient-to-b from-amber-500/10 via-tm-surface to-tm-surface md:pb-8 shadow-lg'
                    : isSecond
                      ? 'border-slate-400/50 bg-tm-surface'
                      : 'border-amber-700/40 bg-tm-surface';

                  const orderClass =
                    topThree.length === 3
                      ? isFirst
                        ? 'order-1 md:order-2'
                        : isSecond
                          ? 'order-2 md:order-1'
                          : 'order-3 md:order-3'
                      : '';

                  return (
                    <div
                      key={entry.id}
                      className={`rounded-2xl border p-5 flex flex-col items-center text-center space-y-3 transition-transform ${podiumSurface} ${orderClass} ${
                        isMe ? 'ring-2 ring-tm-accent/60' : ''
                      }`}
                    >
                      <div className="flex items-center gap-1.5 text-xs font-black tracking-wide text-tm-text-muted">
                        {renderRankIcon(rank)}
                        <span className="font-mono tabular-nums text-sm text-tm-text">
                          #{rank}
                        </span>
                        {isMe && (
                          <span className="text-tm-accent font-extrabold">
                            · {language === 'hi' ? 'आप' : 'You'}
                          </span>
                        )}
                      </div>

                      <CircularAvatar
                        src={entry.photoUrl}
                        alt={entry.displayName}
                        fallbackText={entry.displayName}
                        size={isFirst ? 'xl' : 'lg'}
                        ringTone={isFirst ? 'amber' : 'accent'}
                      />

                      <div className="space-y-0.5 min-w-0 w-full">
                        <h3 className="text-base sm:text-lg font-extrabold text-tm-text truncate">
                          {entry.displayName}
                        </h3>
                        <p className="text-xs text-tm-text-muted truncate">
                          {[entry.district, entry.qualification].filter(Boolean).join(' · ') ||
                            (language === 'hi' ? 'पंजीकृत अभ्यर्थी' : 'Verified Aspirant')}
                        </p>
                      </div>

                      <div className="w-full pt-3 border-t border-tm-border grid grid-cols-3 gap-2 tabular-nums">
                        <div>
                          <p className="text-[11px] text-tm-text-muted">
                            {language === 'hi' ? 'पॉइंट्स' : 'Points'}
                          </p>
                          <p className="text-sm sm:text-base font-black font-mono text-tm-accent">
                            {entry.scorePoints.toLocaleString()}
                          </p>
                        </div>
                        <div>
                          <p className="text-[11px] text-tm-text-muted">
                            {language === 'hi' ? 'औसत' : 'Avg'}
                          </p>
                          <p className="text-sm sm:text-base font-bold font-mono text-emerald-600 dark:text-emerald-400">
                            {entry.avgPercentage}%
                          </p>
                        </div>
                        <div>
                          <p className="text-[11px] text-tm-text-muted">
                            {language === 'hi' ? 'टेस्ट' : 'Tests'}
                          </p>
                          <p className="text-sm sm:text-base font-bold font-mono text-tm-text">
                            {entry.testsCompleted}
                          </p>
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            </section>
          )}

          {/* Full Standings Table (Desktop) & Card List (Mobile) */}
          <section className="bg-tm-surface border border-tm-border rounded-2xl overflow-hidden shadow-sm">
            <div className="px-5 py-4 border-b border-tm-border flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <Users className="w-4 h-4 text-tm-accent" />
                <h2 className="text-base sm:text-lg font-extrabold text-tm-text">
                  {language === 'hi' ? 'पूर्ण रैंकिंग तालिका' : 'Global Standings'}
                </h2>
              </div>
              <span className="text-xs text-tm-text-muted tabular-nums">
                {filteredEntries.length}{' '}
                {language === 'hi' ? 'प्रविष्टियाँ प्रदर्शित' : 'ranked performers'}
              </span>
            </div>

            {filteredEntries.length === 0 ? (
              <div className="p-8 text-center space-y-2">
                <p className="text-sm font-bold text-tm-text">
                  {language === 'hi' ? 'खोज से कोई नाम नहीं मिला' : 'No Aspirants Match Your Search'}
                </p>
                <button
                  type="button"
                  onClick={() => setSearchQuery('')}
                  className="text-xs font-bold text-tm-accent hover:underline"
                >
                  {language === 'hi' ? 'खोज साफ़ करें' : 'Clear search filter'}
                </button>
              </div>
            ) : (
              <>
                {/* Desktop Table */}
                <div className="hidden md:block overflow-x-auto">
                  <table className="w-full text-left border-collapse">
                    <thead>
                      <tr className="border-b border-tm-border text-[11px] font-bold uppercase tracking-wider text-tm-text-muted bg-tm-bg/60">
                        <th className="py-3 px-4 w-20">{language === 'hi' ? 'रैंक' : 'Rank'}</th>
                        <th className="py-3 px-4">{language === 'hi' ? 'अभ्यर्थी' : 'Aspirant'}</th>
                        <th className="py-3 px-4 text-right">{language === 'hi' ? 'टेस्ट' : 'Tests'}</th>
                        <th className="py-3 px-4 text-right">{language === 'hi' ? 'कुल अंक' : 'Marks'}</th>
                        <th className="py-3 px-4 text-right">{language === 'hi' ? 'सर्वश्रेष्ठ' : 'Best'}</th>
                        <th className="py-3 px-4 text-right">{language === 'hi' ? 'औसत' : 'Avg'}</th>
                        <th className="py-3 px-4 text-right">{language === 'hi' ? 'पॉइंट्स' : 'Points'}</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-tm-border text-sm">
                      {filteredEntries.map((entry) => {
                        const rank = entry.rank || 0;
                        const isMe = currentUser?.uid === entry.userId;
                        return (
                          <tr
                            key={entry.id}
                            className={`transition-colors ${
                              isMe
                                ? 'bg-tm-accent/10 hover:bg-tm-accent/15'
                                : 'hover:bg-tm-surface-alt/55'
                            }`}
                          >
                            <td className="py-3 px-4 font-mono font-black tabular-nums">
                              <div className="flex items-center gap-1.5">
                                {renderRankIcon(rank)}
                                <span
                                  className={
                                    rank <= 3 ? 'text-amber-600 dark:text-amber-400' : 'text-tm-text'
                                  }
                                >
                                  #{rank}
                                </span>
                              </div>
                            </td>
                            <td className="py-3 px-4">
                              <div className="flex items-center gap-3 min-w-0">
                                <CircularAvatar
                                  src={entry.photoUrl}
                                  alt={entry.displayName}
                                  fallbackText={entry.displayName}
                                  size="sm"
                                  ringTone={rank === 1 ? 'amber' : isMe ? 'accent' : 'neutral'}
                                  className="!p-0.5"
                                />
                                <div className="min-w-0">
                                  <p className="font-bold text-tm-text truncate">
                                    {entry.displayName}
                                    {isMe && (
                                      <span className="ml-2 text-xs font-extrabold text-tm-accent">
                                        ({language === 'hi' ? 'आप' : 'You'})
                                      </span>
                                    )}
                                  </p>
                                  <p className="text-xs text-tm-text-muted truncate">
                                    {[entry.district, entry.qualification]
                                      .filter(Boolean)
                                      .join(' · ') || formatUpdatedTime(entry.updatedAt)}
                                  </p>
                                </div>
                              </div>
                            </td>
                            <td className="py-3 px-4 text-right font-mono tabular-nums text-tm-text-soft">
                              {entry.testsCompleted}
                            </td>
                            <td className="py-3 px-4 text-right font-mono tabular-nums text-tm-text">
                              {entry.totalMarks}/{entry.totalQuestions}
                            </td>
                            <td className="py-3 px-4 text-right font-mono tabular-nums text-tm-text-soft">
                              {entry.bestPercentage}%
                            </td>
                            <td className="py-3 px-4 text-right font-mono tabular-nums font-semibold text-emerald-600 dark:text-emerald-400">
                              {entry.avgPercentage}%
                            </td>
                            <td className="py-3 px-4 text-right font-mono tabular-nums font-black text-tm-accent">
                              {entry.scorePoints.toLocaleString()}
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>

                {/* Mobile Compact Cards (360px+) */}
                <div className="md:hidden divide-y divide-tm-border">
                  {filteredEntries.map((entry) => {
                    const rank = entry.rank || 0;
                    const isMe = currentUser?.uid === entry.userId;
                    return (
                      <div
                        key={entry.id}
                        className={`p-3.5 space-y-2.5 ${isMe ? 'bg-tm-accent/10' : ''}`}
                      >
                        <div className="flex items-center justify-between gap-2">
                          <div className="flex items-center gap-2.5 min-w-0">
                            <span className="w-8 text-center font-mono font-black text-sm tabular-nums shrink-0 text-tm-text">
                              #{rank}
                            </span>
                            <CircularAvatar
                              src={entry.photoUrl}
                              alt={entry.displayName}
                              fallbackText={entry.displayName}
                              size="sm"
                              ringTone={rank === 1 ? 'amber' : isMe ? 'accent' : 'neutral'}
                              className="!p-0.5"
                            />
                            <div className="min-w-0">
                              <p className="text-sm font-bold text-tm-text truncate">
                                {entry.displayName}
                                {isMe && (
                                  <span className="ml-1.5 text-xs font-extrabold text-tm-accent">
                                    ({language === 'hi' ? 'आप' : 'You'})
                                  </span>
                                )}
                              </p>
                              <p className="text-[11px] text-tm-text-muted truncate">
                                {[entry.district, entry.qualification]
                                  .filter(Boolean)
                                  .join(' · ') || (language === 'hi' ? 'अभ्यर्थी' : 'Aspirant')}
                              </p>
                            </div>
                          </div>

                          <div className="text-right shrink-0 tabular-nums">
                            <p className="text-sm font-black font-mono text-tm-accent">
                              {entry.scorePoints.toLocaleString()}
                            </p>
                            <p className="text-[10px] text-tm-text-muted">
                              {language === 'hi' ? 'पॉइंट्स' : 'pts'}
                            </p>
                          </div>
                        </div>

                        <div className="flex items-center justify-between text-[11px] text-tm-text-muted pl-10 tabular-nums">
                          <span>
                            {language === 'hi' ? 'टेस्ट' : 'Tests'}: {entry.testsCompleted}
                          </span>
                          <span>
                            {language === 'hi' ? 'अंक' : 'Marks'}: {entry.totalMarks}/{entry.totalQuestions}
                          </span>
                          <span className="font-semibold text-emerald-600 dark:text-emerald-400">
                            {language === 'hi' ? 'औसत' : 'Avg'}: {entry.avgPercentage}%
                          </span>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </>
            )}
          </section>
        </>
      )}

      {/* Scoring Formula & Reset Cadence Info */}
      <section className="bg-tm-surface border border-tm-border rounded-2xl p-4 sm:p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4 text-xs text-tm-text-soft">
        <div className="flex items-start gap-3">
          <TrendingUp className="w-4 h-4 text-tm-accent shrink-0 mt-0.5" />
          <p className="leading-relaxed">
            <strong className="text-tm-text">
              {language === 'hi' ? 'स्कोरिंग नियम: ' : 'Ranking Formula: '}
            </strong>
            {language === 'hi'
              ? 'प्रत्येक सही अंक पर 10 पॉइंट्स + प्रत्येक उत्तीर्ण (Qualified) टेस्ट पर 25 बोनस पॉइंट्स + अवधि का सर्वश्रेष्ठ प्रतिशत। साप्ताहिक बोर्ड हर सोमवार 00:00 IST और मासिक बोर्ड हर माह की 1 तारीख को रीसेट होता है।'
              : '10 points per mark scored + 25 bonus points per Qualified paper + your highest percentage in the period. Weekly resets every Monday 00:00 IST; Monthly resets on the 1st of each month.'}
          </p>
        </div>
        <button
          type="button"
          onClick={() => onNavigate('dashboard')}
          className="text-tm-accent font-bold hover:underline whitespace-nowrap shrink-0 self-start sm:self-center"
        >
          {language === 'hi' ? 'मेरा डैशबोर्ड देखें →' : 'View My Analytics →'}
        </button>
      </section>
    </div>
  );
};

import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Award,
  Check,
  CheckCircle2,
  Copy,
  ExternalLink,
  Share2,
  Smartphone,
  X,
  XCircle,
} from 'lucide-react';
import { ScoreCard } from '../types';
import { useLanguage } from '../context/LanguageContext';
import { buildPlatformShareIntents } from '../config/marketingConfig';
import { DEFAULT_APP_ORIGIN, getRouteForView } from '../config/sitemapRoutes';
import { SocialPlatformIcon } from './SocialShareBar';

interface FloatingSocialShareProps {
  currentView: string;
  latestScoreCard?: ScoreCard | null;
  onStartPractice?: () => void;
}

type ShareMode = 'app' | 'result';

const PUBLIC_SHAREABLE_VIEWS = new Set([
  'home',
  'leaderboard',
  'syllabus',
  'exam-guides',
  'about',
  'contact',
]);

export const FloatingSocialShare: React.FC<FloatingSocialShareProps> = ({
  currentView,
  latestScoreCard = null,
  onStartPractice,
}) => {
  const { language } = useLanguage();
  const [isOpen, setIsOpen] = useState(false);
  const [shareMode, setShareMode] = useState<ShareMode>(latestScoreCard ? 'result' : 'app');
  const [copiedState, setCopiedState] = useState<'link' | 'text' | null>(null);
  const containerRef = useRef<HTMLDivElement | null>(null);
  const lastScoreCardIdRef = useRef<string | null>(latestScoreCard?.id ?? null);

  // Switch automatically to Result mode when a fresh test result arrives
  useEffect(() => {
    const nextId = latestScoreCard?.id ?? null;
    if (nextId && nextId !== lastScoreCardIdRef.current) {
      setShareMode('result');
    } else if (!nextId && shareMode === 'result') {
      setShareMode('app');
    }
    lastScoreCardIdRef.current = nextId;
  }, [latestScoreCard?.id, shareMode]);

  // Dismiss panel on Escape key or outside click
  useEffect(() => {
    if (!isOpen) return;

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        setIsOpen(false);
      }
    };

    const handleClickOutside = (event: MouseEvent) => {
      if (containerRef.current && !containerRef.current.contains(event.target as Node)) {
        setIsOpen(false);
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    document.addEventListener('mousedown', handleClickOutside);
    return () => {
      window.removeEventListener('keydown', handleKeyDown);
      document.removeEventListener('mousedown', handleClickOutside);
    };
  }, [isOpen]);

  const origin =
    typeof window !== 'undefined' && window.location?.origin
      ? window.location.origin
      : DEFAULT_APP_ORIGIN;

  const publicSharePath = useMemo(() => {
    if (!PUBLIC_SHAREABLE_VIEWS.has(currentView)) return '/';
    return getRouteForView(currentView)?.path || '/';
  }, [currentView]);

  const activeRouteMeta = useMemo(
    () => getRouteForView(PUBLIC_SHAREABLE_VIEWS.has(currentView) ? currentView : 'home'),
    [currentView]
  );

  const activeMode: ShareMode = shareMode === 'result' && latestScoreCard ? 'result' : 'app';

  const sharePayload = useMemo(() => {
    if (activeMode === 'result' && latestScoreCard) {
      const isQualified = latestScoreCard.result === 'QUALIFIED';
      const statusText = isQualified
        ? language === 'hi'
          ? 'उत्तीर्ण (QUALIFIED)'
          : 'QUALIFIED'
        : language === 'hi'
          ? 'प्रयासरत (NOT QUALIFIED)'
          : 'NOT QUALIFIED';

      const summaryText =
        language === 'hi'
          ? `🎯 TET MASTER स्कोर कार्ड\n` +
            `👤 अभ्यर्थी: ${latestScoreCard.candidateName}\n` +
            `📋 परीक्षा: ${latestScoreCard.exam} ${latestScoreCard.year} (${latestScoreCard.paper})\n` +
            `📊 अंक: ${latestScoreCard.marks}/${latestScoreCard.totalQuestions} (${latestScoreCard.percentage}%)\n` +
            `🏆 परिणाम: ${statusText}\n` +
            `TET MASTER पर UPTET, CTET, Super TET व TGT/PGT मॉक टेस्ट का अभ्यास करें!`
          : `🎯 TET MASTER Score Card\n` +
            `👤 Candidate: ${latestScoreCard.candidateName}\n` +
            `📋 Exam: ${latestScoreCard.exam} ${latestScoreCard.year} (${latestScoreCard.paper})\n` +
            `📊 Score: ${latestScoreCard.marks}/${latestScoreCard.totalQuestions} (${latestScoreCard.percentage}%)\n` +
            `🏆 Result: ${statusText}\n` +
            `Practice UPTET, CTET, Super TET & TGT/PGT mock tests on TET MASTER!`;

      return {
        path: '/',
        title: `${latestScoreCard.exam} Score Card – ${latestScoreCard.marks}/${latestScoreCard.totalQuestions} (${latestScoreCard.percentage}%)`,
        summaryText,
        campaign: 'floating_result_share',
      };
    }

    const appSummary =
      language === 'hi'
        ? `TET MASTER पर UPTET, CTET, Super TET और UP TGT/PGT (2013–2026) के 6,650+ द्विभाषी मॉक टेस्ट व PDF स्कोर कार्ड के साथ निःशुल्क तैयारी करें!`
        : `Prepare for UPTET, CTET, Super TET & UP TGT/PGT (2013–2026) with 6,650+ bilingual mock tests, analytics, and instant PDF score cards on TET MASTER!`;

    return {
      path: publicSharePath,
      title: activeRouteMeta?.title || 'TET MASTER – UPTET, CTET & Super TET Mock Tests',
      summaryText: appSummary,
      campaign: 'floating_app_share',
    };
  }, [activeMode, latestScoreCard, language, publicSharePath, activeRouteMeta?.title]);

  const intents = useMemo(
    () =>
      buildPlatformShareIntents({
        origin,
        path: sharePayload.path,
        title: sharePayload.title,
        summaryText: sharePayload.summaryText,
        campaign: sharePayload.campaign,
        hashtags: ['UPTET', 'CTET', 'SuperTET', 'TETMaster'],
      }),
    [origin, sharePayload]
  );

  // Keep the timed mock test view distraction-free
  if (currentView === 'quiz') {
    return null;
  }

  const canUseNativeShare =
    typeof navigator !== 'undefined' && typeof navigator.share === 'function';

  const handleCopy = async (kind: 'link' | 'text') => {
    const contentToCopy =
      kind === 'link'
        ? intents.trackedUrls.whatsapp
        : `${sharePayload.summaryText}\n\n${intents.trackedUrls.whatsapp}`;

    try {
      await navigator.clipboard.writeText(contentToCopy);
      setCopiedState(kind);
      window.setTimeout(() => setCopiedState(null), 2200);
    } catch {
      // Clipboard access denied or unavailable
    }
  };

  const handleNativeShare = async () => {
    if (!canUseNativeShare) return;
    try {
      await navigator.share({
        title: sharePayload.title,
        text: sharePayload.summaryText,
        url: intents.trackedUrls.whatsapp,
      });
    } catch {
      // User dismissed share sheet cleanly
    }
  };

  return (
    <div
      ref={containerRef}
      className="fixed bottom-20 lg:bottom-6 right-4 sm:right-6 z-40 no-print flex flex-col items-end"
    >
      {/* Expandable Floating Share Panel */}
      {isOpen && (
        <div
          id="floating-social-share-panel"
          role="dialog"
          aria-label={language === 'hi' ? 'सोशल मीडिया पर साझा करें' : 'Share on Social Media'}
          className="absolute bottom-full mb-3 right-0 w-[calc(100vw-2rem)] max-w-[344px] sm:w-[344px] bg-tm-surface border border-tm-border rounded-2xl shadow-2xl p-4 space-y-3.5 animate-in fade-in slide-in-from-bottom-2 duration-150"
        >
          {/* Header */}
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2 min-w-0">
              <div className="w-8 h-8 rounded-xl bg-tm-accent/15 text-tm-accent flex items-center justify-center shrink-0">
                <Share2 className="w-4 h-4" />
              </div>
              <div className="min-w-0">
                <h3 className="text-sm font-extrabold text-tm-text truncate">
                  {language === 'hi' ? 'सोशल शेयर' : 'Social Share'}
                </h3>
                <p className="text-[11px] text-tm-text-muted truncate">
                  {language === 'hi'
                    ? 'WhatsApp, Facebook व Twitter (X) पर भेजें'
                    : 'Share on WhatsApp, Facebook & Twitter'}
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={() => setIsOpen(false)}
              aria-label={language === 'hi' ? 'शेयर पैनल बंद करें' : 'Close share panel'}
              className="p-1.5 rounded-lg text-tm-text-muted hover:text-tm-text hover:bg-tm-bg transition-colors shrink-0"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          {/* Mode Toggle: App Link vs Test Result */}
          <div
            role="tablist"
            aria-label={language === 'hi' ? 'साझा करने का प्रकार' : 'Share content type'}
            className="grid grid-cols-2 gap-1 p-1 bg-tm-bg border border-tm-border rounded-xl"
          >
            <button
              type="button"
              role="tab"
              aria-selected={shareMode === 'app'}
              onClick={() => setShareMode('app')}
              className={`py-2 px-2.5 rounded-lg text-xs font-bold inline-flex items-center justify-center gap-1.5 transition-colors whitespace-nowrap ${
                shareMode === 'app'
                  ? 'bg-tm-accent text-tm-accent-fg shadow-sm'
                  : 'text-tm-text-soft hover:text-tm-text'
              }`}
            >
              <Smartphone className="w-3.5 h-3.5 shrink-0" />
              <span>{language === 'hi' ? 'ऐप लिंक' : 'App Link'}</span>
            </button>

            <button
              type="button"
              role="tab"
              aria-selected={shareMode === 'result'}
              onClick={() => setShareMode('result')}
              className={`py-2 px-2.5 rounded-lg text-xs font-bold inline-flex items-center justify-center gap-1.5 transition-colors whitespace-nowrap ${
                shareMode === 'result'
                  ? 'bg-tm-accent text-tm-accent-fg shadow-sm'
                  : 'text-tm-text-soft hover:text-tm-text'
              }`}
            >
              <Award className="w-3.5 h-3.5 shrink-0" />
              <span>{language === 'hi' ? 'टेस्ट परिणाम' : 'Test Result'}</span>
            </button>
          </div>

          {/* Preview Card */}
          {shareMode === 'result' ? (
            latestScoreCard ? (
              <div className="bg-tm-bg border border-tm-border rounded-xl p-3 space-y-1.5">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs font-extrabold text-tm-text truncate">
                    {latestScoreCard.exam} {latestScoreCard.year} · {latestScoreCard.paper}
                  </span>
                  <span
                    className={`inline-flex items-center gap-1 text-[11px] font-bold whitespace-nowrap ${
                      latestScoreCard.result === 'QUALIFIED'
                        ? 'text-emerald-600 dark:text-emerald-400'
                        : 'text-rose-600 dark:text-rose-400'
                    }`}
                  >
                    {latestScoreCard.result === 'QUALIFIED' ? (
                      <CheckCircle2 className="w-3.5 h-3.5 shrink-0" />
                    ) : (
                      <XCircle className="w-3.5 h-3.5 shrink-0" />
                    )}
                    <span>
                      {latestScoreCard.result === 'QUALIFIED'
                        ? language === 'hi'
                          ? 'उत्तीर्ण'
                          : 'Qualified'
                        : language === 'hi'
                          ? 'अनुत्तीर्ण'
                          : 'Not Qualified'}
                    </span>
                  </span>
                </div>
                <div className="flex items-baseline justify-between gap-2">
                  <span className="text-base font-black text-tm-accent tabular-nums">
                    {latestScoreCard.marks}/{latestScoreCard.totalQuestions}{' '}
                    <span className="text-xs font-bold text-tm-text-soft">
                      ({latestScoreCard.percentage}%)
                    </span>
                  </span>
                  <span className="text-[11px] text-tm-text-muted truncate">
                    {latestScoreCard.candidateName}
                  </span>
                </div>
              </div>
            ) : (
              <div className="bg-tm-bg border border-dashed border-tm-border rounded-xl p-3 space-y-2 text-left">
                <p className="text-xs text-tm-text-soft leading-relaxed">
                  {language === 'hi'
                    ? 'अभी कोई टेस्ट स्कोर कार्ड उपलब्ध नहीं है। अभी नीचे से ऐप लिंक साझा करें या अपना पहला टेस्ट दें।'
                    : 'No test score card saved yet. Share the app link below or attempt a test to share your score.'}
                </p>
                {onStartPractice && (
                  <button
                    type="button"
                    onClick={() => {
                      setIsOpen(false);
                      onStartPractice();
                    }}
                    className="text-xs font-bold text-tm-accent hover:underline inline-flex items-center gap-1"
                  >
                    <span>{language === 'hi' ? 'मॉक टेस्ट शुरू करें' : 'Start a Mock Test'}</span>
                    <ExternalLink className="w-3 h-3" />
                  </button>
                )}
              </div>
            )
          ) : (
            <div className="bg-tm-bg border border-tm-border rounded-xl p-3 space-y-1">
              <p className="text-xs font-extrabold text-tm-text truncate">
                {activeRouteMeta?.breadcrumbLabel || 'TET MASTER'}
              </p>
              <p className="text-[11px] text-tm-text-soft line-clamp-2 leading-relaxed">
                {language === 'hi'
                  ? 'UPTET, CTET, Super TET व TGT/PGT मॉक टेस्ट, पिछले प्रश्न पत्र और PDF स्कोर कार्ड।'
                  : 'Bilingual UPTET, CTET, Super TET & TGT/PGT mock tests, PYQs & PDF score cards.'}
              </p>
            </div>
          )}

          {/* Primary Social Platform Buttons: WhatsApp, Facebook, Twitter (X) */}
          <div className="grid grid-cols-3 gap-2">
            <a
              href={intents.whatsappShareUrl}
              target="_blank"
              rel="noopener noreferrer"
              aria-label={language === 'hi' ? 'WhatsApp पर साझा करें' : 'Share on WhatsApp'}
              className="min-h-[44px] px-2 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-bold flex flex-col items-center justify-center gap-1 transition-colors"
            >
              <SocialPlatformIcon platform="whatsapp" className="w-4 h-4" />
              <span className="whitespace-nowrap">WhatsApp</span>
            </a>

            <a
              href={intents.facebookShareUrl}
              target="_blank"
              rel="noopener noreferrer"
              aria-label={language === 'hi' ? 'Facebook पर साझा करें' : 'Share on Facebook'}
              className="min-h-[44px] px-2 py-2 rounded-xl bg-[#1877F2] hover:bg-[#166FE5] text-white text-xs font-bold flex flex-col items-center justify-center gap-1 transition-colors"
            >
              <SocialPlatformIcon platform="facebook" className="w-4 h-4" />
              <span className="whitespace-nowrap">Facebook</span>
            </a>

            <a
              href={intents.xShareUrl}
              target="_blank"
              rel="noopener noreferrer"
              aria-label={language === 'hi' ? 'Twitter (X) पर साझा करें' : 'Share on Twitter'}
              className="min-h-[44px] px-2 py-2 rounded-xl bg-slate-900 hover:bg-slate-800 dark:bg-slate-800 dark:hover:bg-slate-700 text-white border border-slate-700 text-xs font-bold flex flex-col items-center justify-center gap-1 transition-colors"
            >
              <SocialPlatformIcon platform="x" className="w-4 h-4" />
              <span className="whitespace-nowrap">Twitter</span>
            </a>
          </div>

          {/* Copy Link / Copy Summary + Native Share */}
          <div className="flex items-center gap-2 pt-0.5">
            <button
              type="button"
              onClick={() => void handleCopy(activeMode === 'result' ? 'text' : 'link')}
              className="flex-1 min-h-[40px] px-3 py-2 rounded-xl bg-tm-bg hover:bg-tm-surface-alt border border-tm-border text-tm-text text-xs font-bold inline-flex items-center justify-center gap-1.5 transition-colors whitespace-nowrap"
            >
              {copiedState ? (
                <>
                  <Check className="w-3.5 h-3.5 text-emerald-500 shrink-0" />
                  <span>{language === 'hi' ? 'कॉपी हो गया!' : 'Copied!'}</span>
                </>
              ) : (
                <>
                  <Copy className="w-3.5 h-3.5 text-tm-accent shrink-0" />
                  <span>
                    {activeMode === 'result'
                      ? language === 'hi'
                        ? 'परिणाम कॉपी करें'
                        : 'Copy Result'
                      : language === 'hi'
                        ? 'लिंक कॉपी करें'
                        : 'Copy Link'}
                  </span>
                </>
              )}
            </button>

            {canUseNativeShare && (
              <button
                type="button"
                onClick={() => void handleNativeShare()}
                className="min-h-[40px] px-3 py-2 rounded-xl bg-tm-bg hover:bg-tm-surface-alt border border-tm-border text-tm-text text-xs font-bold inline-flex items-center justify-center gap-1.5 transition-colors whitespace-nowrap"
                aria-label={language === 'hi' ? 'अन्य ऐप्स में साझा करें' : 'More share options'}
              >
                <Share2 className="w-3.5 h-3.5 text-tm-accent shrink-0" />
                <span>{language === 'hi' ? 'अन्य' : 'More'}</span>
              </button>
            )}
          </div>
        </div>
      )}

      {/* Floating Action Button */}
      <button
        type="button"
        onClick={() => setIsOpen((prev) => !prev)}
        aria-expanded={isOpen}
        aria-controls="floating-social-share-panel"
        aria-label={
          isOpen
            ? language === 'hi'
              ? 'शेयर मेनू बंद करें'
              : 'Close social share menu'
            : language === 'hi'
              ? 'परिणाम या ऐप साझा करें'
              : 'Share test result or app link'
        }
        className="h-11 sm:h-12 px-3.5 sm:px-4 rounded-2xl bg-tm-accent hover:bg-tm-accent-hover text-tm-accent-fg shadow-xl border border-tm-accent/25 flex items-center gap-2 font-extrabold text-xs sm:text-sm transition-transform active:scale-95 whitespace-nowrap"
      >
        {isOpen ? <X className="w-4 h-4 shrink-0" /> : <Share2 className="w-4 h-4 shrink-0" />}
        <span>{language === 'hi' ? 'साझा करें' : 'Share'}</span>
      </button>
    </div>
  );
};

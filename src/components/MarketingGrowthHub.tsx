import React, { useEffect, useState } from 'react';
import {
  ArrowRight,
  Crown,
  ExternalLink,
  Megaphone,
  Smartphone,
  Sparkles,
} from 'lucide-react';
import { useLanguage } from '../context/LanguageContext';
import { useAuth } from '../context/AuthContext';
import { OFFICIAL_SOCIAL_CHANNELS } from '../config/marketingConfig';
import { SocialPlatformIcon, SocialShareBar } from './SocialShareBar';
import {
  fetchLivePaymentSettings,
  getCachedPaymentSettings,
  getFeaturedProPrice,
  subscribePaymentSettings,
} from '../utils/paymentConfig';
import { PaymentSettingsConfig } from '../types';

interface MarketingGrowthHubProps {
  onOpenUpgrade?: () => void;
  onOpenDownloadApp?: () => void;
}

const CHANNEL_ACCENT_CLASS: Record<string, string> = {
  youtube: 'text-[#FF0000] bg-[#FF0000]/10 border-[#FF0000]/25',
  instagram: 'text-[#E1306C] bg-[#E1306C]/10 border-[#E1306C]/25',
  facebook: 'text-[#1877F2] bg-[#1877F2]/10 border-[#1877F2]/25',
  x: 'text-tm-text bg-tm-surface-alt border-tm-border',
  whatsapp: 'text-emerald-600 dark:text-emerald-400 bg-emerald-500/10 border-emerald-500/25',
};

export const MarketingGrowthHub: React.FC<MarketingGrowthHubProps> = ({
  onOpenUpgrade,
  onOpenDownloadApp,
}) => {
  const { language } = useLanguage();
  const { isPro } = useAuth();
  const [paymentSettings, setPaymentSettings] = useState<PaymentSettingsConfig>(() =>
    getCachedPaymentSettings()
  );

  useEffect(() => {
    let active = true;
    fetchLivePaymentSettings().then((cfg) => {
      if (active) setPaymentSettings(cfg);
    });
    const unsub = subscribePaymentSettings((cfg) => {
      if (active) setPaymentSettings(cfg);
    });
    return () => {
      active = false;
      unsub();
    };
  }, []);

  const enabledPlans = paymentSettings.plans.filter((p) => p.enabled !== false);
  const lowestPlanAmount = enabledPlans.length
    ? Math.min(...enabledPlans.map((p) => p.amount))
    : getFeaturedProPrice(paymentSettings);

  return (
    <section
      aria-labelledby="growth-community-heading"
      className="bg-tm-surface border border-tm-border rounded-3xl p-5 sm:p-8 space-y-6 shadow-sm"
    >
      <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-4 border-b border-tm-border pb-5">
        <div className="space-y-1.5 max-w-2xl">
          <span className="text-xs font-extrabold uppercase tracking-wider text-tm-accent inline-flex items-center gap-1.5">
            <Megaphone className="w-3.5 h-3.5" />
            <span>
              {language === 'hi'
                ? 'आधिकारिक सोशल चैनल'
                : 'Official Social Channels'}
            </span>
          </span>
          <h2
            id="growth-community-heading"
            className="text-xl sm:text-2xl font-extrabold text-tm-text tracking-tight"
          >
            {language === 'hi'
              ? 'YouTube, Instagram, Facebook और X पर जुड़ें'
              : 'Follow & Share Across YouTube, Instagram, Facebook & X'}
          </h2>
          <p className="text-xs sm:text-sm text-tm-text-soft leading-relaxed">
            {language === 'hi'
              ? 'वेबसाइट से जुड़े दैनिक ऑटो AI-आधारित वीडियो (@Aarav_IT_Solutions_officials), PYQ हल, भर्ती अलर्ट और ट्रैक किए गए शेयर लिंक।'
              : 'Daily automated AI-based educational videos (@Aarav_IT_Solutions_officials), PYQ guides, job alerts, and tracked share links.'}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5 shrink-0">
          {onOpenUpgrade && (
            <button
              type="button"
              onClick={onOpenUpgrade}
              className="px-4 py-2.5 rounded-xl bg-amber-400 hover:bg-amber-300 text-slate-950 font-extrabold text-xs sm:text-sm inline-flex items-center gap-1.5 shadow-sm whitespace-nowrap transition-colors"
            >
              <Crown className="w-4 h-4" />
              <span>
                {isPro
                  ? language === 'hi'
                    ? 'PRO मेंबरशिप देखें'
                    : 'View PRO Pass'
                  : language === 'hi'
                    ? `₹${lowestPlanAmount} से PRO अनलॉक करें`
                    : `Unlock PRO Pass (₹${lowestPlanAmount})`}
              </span>
            </button>
          )}
          {onOpenDownloadApp && (
            <button
              type="button"
              onClick={onOpenDownloadApp}
              className="px-4 py-2.5 rounded-xl bg-tm-bg hover:bg-tm-surface-alt border border-tm-border text-tm-text font-bold text-xs sm:text-sm inline-flex items-center gap-1.5 whitespace-nowrap transition-colors"
            >
              <Smartphone className="w-4 h-4 text-tm-accent" />
              <span>{language === 'hi' ? 'Android ऐप इंस्टॉल' : 'Install App'}</span>
            </button>
          )}
        </div>
      </div>

      {/* 5 Social Channels Grid */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3.5">
        {OFFICIAL_SOCIAL_CHANNELS.map((ch) => {
          const iconBoxClass =
            CHANNEL_ACCENT_CLASS[ch.id] || 'text-tm-accent bg-tm-accent/10 border-tm-accent/25';
          const href =
            ch.id === 'whatsapp'
              ? `${ch.url}${encodeURIComponent(
                  typeof window !== 'undefined' && window.location?.origin
                    ? `${window.location.origin}/?utm_source=whatsapp&utm_medium=community_card&utm_campaign=organic_growth`
                    : 'https://ais-pre-3qt67sywo6uanclwpf7hx6-441609729142.asia-northeast1.run.app/'
                )}`
              : ch.url;

          return (
            <a
              key={ch.id}
              href={href}
              target="_blank"
              rel="noopener noreferrer"
              className={`bg-tm-bg hover:bg-tm-surface-alt border rounded-2xl p-4 flex flex-col justify-between gap-3 transition-all group ${
                ch.id === 'youtube'
                  ? 'border-[#FF0000]/40 hover:border-[#FF0000]/75 ring-1 ring-[#FF0000]/10'
                  : 'border-tm-border hover:border-tm-accent/60'
              }`}
            >
              <div className="space-y-2.5">
                <div className="flex items-center justify-between gap-2">
                  <div className={`w-9 h-9 rounded-xl border flex items-center justify-center ${iconBoxClass}`}>
                    <SocialPlatformIcon platform={ch.id} className="w-4 h-4" />
                  </div>
                  <div className="flex items-center gap-1.5">
                    {ch.id === 'youtube' && (
                      <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-bold bg-[#FF0000]/10 text-[#FF0000] border border-[#FF0000]/25">
                        <Sparkles className="w-2.5 h-2.5" />
                        <span>{language === 'hi' ? 'दैनिक AI' : 'Daily AI'}</span>
                      </span>
                    )}
                    <ExternalLink className="w-3.5 h-3.5 text-tm-text-muted group-hover:text-tm-accent transition-colors" />
                  </div>
                </div>
                <div>
                  <h3 className="text-sm font-extrabold text-tm-text">{ch.name}</h3>
                  <p className="text-[11px] font-mono text-tm-accent truncate">{ch.handle}</p>
                </div>
                <p className="text-xs text-tm-text-soft leading-relaxed">
                  {language === 'hi' ? ch.roleHi : ch.roleEn}
                </p>
              </div>
              <div className="pt-2 border-t border-tm-border/60 flex items-center justify-between text-xs font-bold text-tm-accent">
                <span>{language === 'hi' ? ch.ctaHi : ch.ctaEn}</span>
                <ArrowRight className="w-3.5 h-3.5 group-hover:translate-x-0.5 transition-transform" />
              </div>
            </a>
          );
        })}
      </div>

      {/* Share Bar */}
      <SocialShareBar
        title="TET MASTER – UPTET, CTET, Super TET & UP TGT/PGT 2026"
        summaryText={
          language === 'hi'
            ? 'UPTET, CTET, Super TET और UP TGT/PGT के 6,650+ द्विभाषी मॉक टेस्ट हल करें और अपनी रैंक देखें!'
            : 'Practice 6,650+ bilingual UPTET, CTET, Super TET & UP TGT/PGT mock tests (2013–2026) with PDF score cards!'
        }
        path="/"
        campaign="home_community_share"
      />
    </section>
  );
};

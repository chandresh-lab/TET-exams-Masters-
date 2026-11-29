import React, { useMemo, useState } from 'react';
import {
  Check,
  CheckCircle2,
  Copy,
  ExternalLink,
  Globe,
  Link2,
  Megaphone,
  Search,
  Share2,
  Sparkles,
  TrendingUp,
} from 'lucide-react';
import {
  AD_CAMPAIGN_TEMPLATES,
  buildUtmShareUrl,
} from '../config/marketingConfig';
import { Language, WebsiteAnalyticsSummary } from '../types';
import { SelectDropdown } from './DropdownMenu';
import { SocialPlatformIcon } from './SocialShareBar';

interface SeoMarketingAdminPanelProps {
  language: Language;
  summary: WebsiteAnalyticsSummary | null;
}

export const SeoMarketingAdminPanel: React.FC<SeoMarketingAdminPanelProps> = ({
  language,
  summary,
}) => {
  const origin =
    typeof window !== 'undefined' && window.location?.origin
      ? window.location.origin
      : 'https://ais-pre-3qt67sywo6uanclwpf7hx6-441609729142.asia-northeast1.run.app';

  const [utmSource, setUtmSource] = useState('facebook');
  const [utmMedium, setUtmMedium] = useState('paid_social');
  const [utmCampaign, setUtmCampaign] = useState('uptet_ctet_2026_pro');
  const [landingPath, setLandingPath] = useState('/');
  const [copiedId, setCopiedId] = useState<string | null>(null);

  const generatedUtmUrl = useMemo(
    () =>
      buildUtmShareUrl(origin, landingPath, {
        source: utmSource.trim() || 'social',
        medium: utmMedium.trim() || 'referral',
        campaign: utmCampaign.trim() || 'tet_2026',
      }),
    [origin, landingPath, utmSource, utmMedium, utmCampaign]
  );

  const handleCopy = async (text: string, id: string) => {
    try {
      await navigator.clipboard.writeText(text);
      setCopiedId(id);
      window.setTimeout(() => setCopiedId(null), 2200);
    } catch {
      // Ignore clipboard permission failure
    }
  };

  const seoEndpoints = [
    {
      label: 'sitemap.xml (Google Image + Public Routes)',
      href: '/sitemap.xml',
      descHi: 'सभी 7 पब्लिक इंडेक्सेबल रूट्स + OG इमेज मेटाडेटा',
      descEn: '7 public indexable routes with <image:image> XML extension',
    },
    {
      label: 'robots.txt (Googlebot, Meta, X Crawlers)',
      href: '/robots.txt',
      descHi: 'Googlebot, facebookexternalhit व Twitterbot को पूर्ण अनुमति',
      descEn: 'Allows Googlebot, facebookexternalhit, Twitterbot; disallows /admin',
    },
    {
      label: 'ads.txt (Ad Monetization Readiness)',
      href: '/ads.txt',
      descHi: 'IAB ads.txt सत्यापन फ़ाइल (AdSense Publisher ID तैयार)',
      descEn: 'IAB ads.txt seller verification endpoint',
    },
  ];

  const sourceList = summary?.sourceBreakdown || [];

  return (
    <div className="space-y-6">
      {/* Header Banner */}
      <div className="bg-tm-surface border border-tm-border rounded-2xl p-5 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div className="flex items-start sm:items-center gap-3">
          <div className="w-11 h-11 rounded-2xl bg-tm-accent/15 border border-tm-accent/30 flex items-center justify-center text-tm-accent shrink-0">
            <Megaphone className="w-5 h-5" />
          </div>
          <div>
            <h3 className="text-base sm:text-lg font-black text-tm-text">
              {language === 'hi'
                ? 'SEO, Google रैंकिंग एवं सोशल विज्ञापन (Facebook · IG · YouTube · X)'
                : 'SEO Search Front-Page & Social Ad Campaign Studio'}
            </h3>
            <p className="text-xs text-tm-text-muted mt-0.5">
              {language === 'hi'
                ? 'Google Search स्कीमा, OpenGraph प्रीव्यू, UTM लिंक बिल्डर और मोनेटाइजेशन विज्ञापन टेम्पलेट्स।'
                : 'Inspect live Google SERP/OpenGraph previews, crawler endpoints, UTM link builder, and bilingual ad creatives.'}
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2 text-xs font-bold">
          <span className="inline-flex items-center gap-1.5 text-emerald-600 dark:text-emerald-400 bg-emerald-500/10 border border-emerald-500/30 px-3 py-1.5 rounded-xl">
            <CheckCircle2 className="w-3.5 h-3.5" />
            <span>JSON-LD @graph Active</span>
          </span>
          <span className="inline-flex items-center gap-1.5 text-tm-accent bg-tm-accent/10 border border-tm-accent/30 px-3 py-1.5 rounded-xl">
            <Globe className="w-3.5 h-3.5" />
            <span>SSR Route Meta Live</span>
          </span>
        </div>
      </div>

      {/* Live Traffic Sources + Google SERP & Social Card Preview */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        {/* Google SERP + OpenGraph Social Preview */}
        <div className="lg:col-span-7 bg-tm-surface border border-tm-border rounded-2xl p-5 space-y-4">
          <div className="flex items-center justify-between gap-2 border-b border-tm-border pb-3">
            <h4 className="text-sm font-black text-tm-text flex items-center gap-2">
              <Search className="w-4 h-4 text-tm-accent" />
              <span>
                {language === 'hi'
                  ? 'Google सर्च व सोशल कार्ड प्रीव्यू'
                  : 'Google Search SERP & Facebook/X Social Preview'}
              </span>
            </h4>
            <span className="text-[11px] font-mono text-tm-text-muted">og-banner.jpg (1200×630)</span>
          </div>

          {/* Google Search Result Mock */}
          <div className="bg-tm-bg border border-tm-border rounded-xl p-4 space-y-1">
            <p className="text-[11px] text-emerald-700 dark:text-emerald-400 font-medium truncate">
              {origin} › syllabus
            </p>
            <p className="text-base font-bold text-[#1a0dab] dark:text-sky-400 leading-snug">
              TET MASTER – UPTET, CTET, Super TET &amp; UP TGT/PGT Mock Tests (2013–2026)
            </p>
            <p className="text-xs text-tm-text-soft leading-relaxed">
              Practice 6,650+ bilingual solved PYQs &amp; mock tests in Hindi &amp; English with instant PDF score cards, AI teacher guidance, All-India rankings, and govt job alerts.
            </p>
          </div>

          {/* Facebook / X Social Card Preview */}
          <div className="border border-tm-border rounded-xl overflow-hidden bg-tm-bg">
            <div className="aspect-[1200/630] max-h-48 w-full overflow-hidden bg-slate-900 relative">
              <img
                src="/og-banner.jpg"
                alt="TET MASTER Social OpenGraph Banner"
                referrerPolicy="no-referrer"
                className="w-full h-full object-cover"
              />
              <div className="absolute inset-0 bg-gradient-to-t from-slate-950/80 via-transparent to-transparent" />
              <span className="absolute bottom-2 left-3 text-[11px] font-bold text-amber-300">
                Facebook · Instagram · X · WhatsApp · LinkedIn Preview
              </span>
            </div>
            <div className="p-3.5 space-y-0.5">
              <p className="text-[10px] font-bold uppercase tracking-wider text-tm-text-muted truncate">
                {origin.replace(/^https?:\/\//, '')}
              </p>
              <p className="text-sm font-extrabold text-tm-text truncate">
                TET MASTER – UPTET, CTET, Super TET &amp; TGT/PGT Online Portal
              </p>
              <p className="text-xs text-tm-text-soft line-clamp-1">
                6,650+ Bilingual Solved MCQs · Subject Analytics · PDF Score Cards · PRO from ₹129
              </p>
            </div>
          </div>
        </div>

        {/* Crawler Endpoints & Channel Attribution */}
        <div className="lg:col-span-5 space-y-5">
          {/* Crawler Endpoints */}
          <div className="bg-tm-surface border border-tm-border rounded-2xl p-5 space-y-3">
            <h4 className="text-sm font-black text-tm-text flex items-center gap-2">
              <Globe className="w-4 h-4 text-emerald-500" />
              <span>{language === 'hi' ? 'सर्च इंजन क्रॉलर एंडपॉइंट्स' : 'Search & Ad Verification Endpoints'}</span>
            </h4>
            <div className="space-y-2.5">
              {seoEndpoints.map((ep) => (
                <a
                  key={ep.href}
                  href={ep.href}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="block bg-tm-bg hover:bg-tm-surface-alt border border-tm-border hover:border-tm-accent/60 rounded-xl p-3 transition-colors group"
                >
                  <div className="flex items-center justify-between gap-2 text-xs font-extrabold text-tm-text">
                    <span>{ep.label}</span>
                    <ExternalLink className="w-3.5 h-3.5 text-tm-accent shrink-0" />
                  </div>
                  <p className="text-[11px] text-tm-text-muted mt-0.5">
                    {language === 'hi' ? ep.descHi : ep.descEn}
                  </p>
                </a>
              ))}
            </div>
          </div>

          {/* Live Attribution Sources */}
          <div className="bg-tm-surface border border-tm-border rounded-2xl p-5 space-y-3">
            <h4 className="text-sm font-black text-tm-text flex items-center gap-2">
              <TrendingUp className="w-4 h-4 text-tm-accent" />
              <span>{language === 'hi' ? 'सोशल व सर्च ट्रैफ़िक स्रोत' : 'Recorded Campaign & Search Sources'}</span>
            </h4>
            {sourceList.length === 0 ? (
              <p className="text-xs text-tm-text-muted">
                {language === 'hi'
                  ? 'UTM लिंक से विज़िट आने पर Facebook, Instagram, YouTube, X व Google स्रोत यहाँ दिखेंगे।'
                  : 'Traffic attribution appears here as visits arrive from Google, Facebook, Instagram, YouTube, or X.'}
              </p>
            ) : (
              <div className="space-y-2">
                {sourceList.map((item) => (
                  <div key={item.source} className="space-y-1">
                    <div className="flex items-center justify-between text-xs">
                      <span className="font-bold text-tm-text capitalize">{item.source}</span>
                      <span className="font-mono font-bold text-tm-accent tabular-nums">
                        {item.count} ({item.pct}%)
                      </span>
                    </div>
                    <div className="h-1.5 rounded-full bg-tm-bg overflow-hidden border border-tm-border/60">
                      <div
                        className="h-full bg-tm-accent rounded-full"
                        style={{ width: `${Math.max(4, item.pct)}%` }}
                      />
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      </div>

      {/* UTM Campaign Link Builder */}
      <div className="bg-tm-surface border border-tm-border rounded-2xl p-5 space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 border-b border-tm-border pb-3">
          <div>
            <h4 className="text-sm sm:text-base font-black text-tm-text flex items-center gap-2">
              <Link2 className="w-4 h-4 text-tm-accent" />
              <span>
                {language === 'hi' ? 'UTM विज्ञापन लिंक बिल्डर' : 'UTM Campaign Link Builder (Track ROI)'}
              </span>
            </h4>
            <p className="text-xs text-tm-text-muted">
              {language === 'hi'
                ? 'Facebook Ads, Instagram Bio/Story, YouTube डिस्क्रिप्शन और Google Ads के लिए ट्रैक किए गए URL बनाएं।'
                : 'Generate tracked URLs for Meta Ads, Instagram Reels/Stories, YouTube descriptions, X threads, and Google Ads.'}
            </p>
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
          <div>
            <SelectDropdown
              label={language === 'hi' ? 'प्लेटफ़ॉर्म (utm_source)' : 'Platform (utm_source)'}
              value={utmSource}
              onChange={setUtmSource}
              options={[
                { value: 'facebook', label: 'Facebook Ads / Page' },
                { value: 'instagram', label: 'Instagram Reels / Story' },
                { value: 'youtube', label: 'YouTube Description' },
                { value: 'x', label: 'X (Twitter) Post' },
                { value: 'google', label: 'Google Search Ads' },
                { value: 'whatsapp', label: 'WhatsApp Study Groups' },
              ]}
            />
          </div>

          <div>
            <SelectDropdown
              label={language === 'hi' ? 'माध्यम (utm_medium)' : 'Medium (utm_medium)'}
              value={utmMedium}
              onChange={setUtmMedium}
              options={[
                { value: 'paid_social', label: 'Paid Social Ad' },
                { value: 'reels_promo', label: 'Reels / Short Video' },
                { value: 'video_description', label: 'YouTube Video Link' },
                { value: 'organic_post', label: 'Organic Post' },
                { value: 'cpc', label: 'Google CPC Ad' },
              ]}
            />
          </div>

          <div>
            <SelectDropdown
              label={language === 'hi' ? 'लैंडिंग पेज (Landing Route)' : 'Landing Page'}
              value={landingPath}
              onChange={setLandingPath}
              options={[
                { value: '/', label: '/ (Home Portal)' },
                { value: '/syllabus', label: '/syllabus (2026 Blueprint)' },
                { value: '/leaderboard', label: '/leaderboard (All-India Rank)' },
                { value: '/about', label: '/about (Platform Overview)' },
                { value: '/contact', label: '/contact (Support Desk)' },
              ]}
            />
          </div>

          <div>
            <label className="text-[11px] font-bold text-tm-text-muted uppercase tracking-wider block mb-1.5">
              {language === 'hi' ? 'अभियान नाम (utm_campaign)' : 'Campaign Slug'}
            </label>
            <input
              type="text"
              value={utmCampaign}
              onChange={(e) => setUtmCampaign(e.target.value.replace(/\s+/g, '_'))}
              placeholder="uptet_2026_pro"
              className="w-full min-h-[42px] bg-tm-bg border border-tm-border focus:border-tm-accent rounded-xl px-3 py-2 text-xs sm:text-sm text-tm-text focus:outline-none"
            />
          </div>
        </div>

        <div className="bg-tm-bg border border-tm-border rounded-xl p-3 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <code className="text-xs font-mono text-tm-accent break-all">{generatedUtmUrl}</code>
          <button
            type="button"
            onClick={() => void handleCopy(generatedUtmUrl, 'custom-utm')}
            className="px-4 py-2 rounded-xl bg-tm-accent hover:bg-tm-accent-hover text-tm-accent-fg text-xs font-extrabold inline-flex items-center justify-center gap-1.5 whitespace-nowrap shrink-0"
          >
            {copiedId === 'custom-utm' ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
            <span>{copiedId === 'custom-utm' ? (language === 'hi' ? 'कॉपी हुआ!' : 'Copied!') : (language === 'hi' ? 'URL कॉपी करें' : 'Copy Tracked URL')}</span>
          </button>
        </div>
      </div>

      {/* Ready-to-Publish Ad Campaign Templates */}
      <div className="bg-tm-surface border border-tm-border rounded-2xl p-5 space-y-4">
        <div className="flex items-center justify-between gap-2 border-b border-tm-border pb-3">
          <div>
            <h4 className="text-sm sm:text-base font-black text-tm-text flex items-center gap-2">
              <Sparkles className="w-4 h-4 text-tm-accent" />
              <span>
                {language === 'hi'
                  ? 'तैयार सोशल मीडिया व Google Ads क्रिएटिव (1-क्लिक कॉपी)'
                  : 'Ready-to-Launch Bilingual Ad & Social Campaign Copy'}
              </span>
            </h4>
            <p className="text-xs text-tm-text-muted">
              {language === 'hi'
                ? 'प्रत्येक टेम्पलेट में स्वचालित UTM ट्रैकिंग लिंक शामिल है — सीधे Facebook Ads Manager, YouTube, IG व X पर उपयोग करें।'
                : 'Each creative includes bilingual ad copy + tracked landing URL ready for Meta Ads, Instagram Reels, YouTube & X.'}
            </p>
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {AD_CAMPAIGN_TEMPLATES.map((tpl) => {
            const trackedUrl = buildUtmShareUrl(origin, tpl.landingPath, {
              source: tpl.utmSource,
              medium: tpl.utmMedium,
              campaign: tpl.utmCampaign,
            });
            const fullCopy =
              `${language === 'hi' ? tpl.headlineHi : tpl.headlineEn}\n\n` +
              `${language === 'hi' ? tpl.copyHi : tpl.copyEn}\n\n` +
              `👉 ${tpl.ctaLabel}: ${trackedUrl}`;

            const iconPlatform =
              tpl.utmSource === 'facebook' || tpl.utmSource === 'instagram' || tpl.utmSource === 'youtube' || tpl.utmSource === 'x'
                ? tpl.utmSource
                : null;

            return (
              <div
                key={tpl.id}
                className="bg-tm-bg border border-tm-border rounded-2xl p-4 flex flex-col justify-between gap-3"
              >
                <div className="space-y-2">
                  <div className="flex items-center justify-between gap-2 text-[11px] font-bold">
                    <span className="inline-flex items-center gap-1.5 text-tm-accent">
                      {iconPlatform ? (
                        <SocialPlatformIcon platform={iconPlatform} className="w-3.5 h-3.5" />
                      ) : (
                        <Share2 className="w-3.5 h-3.5" />
                      )}
                      <span>{tpl.platform}</span>
                    </span>
                    <span className="font-mono text-tm-text-muted">{tpl.landingPath}</span>
                  </div>

                  <h5 className="text-sm font-extrabold text-tm-text leading-snug">
                    {language === 'hi' ? tpl.headlineHi : tpl.headlineEn}
                  </h5>

                  <p className="text-xs text-tm-text-soft leading-relaxed">
                    {language === 'hi' ? tpl.copyHi : tpl.copyEn}
                  </p>

                  <p className="text-[11px] font-mono text-tm-accent break-all pt-1">
                    {trackedUrl}
                  </p>
                </div>

                <div className="flex items-center justify-between gap-2 pt-2 border-t border-tm-border/60">
                  <span className="text-[11px] font-bold text-tm-text-muted">
                    CTA: {tpl.ctaLabel}
                  </span>
                  <button
                    type="button"
                    onClick={() => void handleCopy(fullCopy, tpl.id)}
                    className="px-3 py-1.5 rounded-xl bg-tm-surface hover:bg-tm-surface-alt border border-tm-border text-xs font-bold text-tm-text inline-flex items-center gap-1.5 transition-colors whitespace-nowrap"
                  >
                    {copiedId === tpl.id ? (
                      <Check className="w-3.5 h-3.5 text-emerald-500" />
                    ) : (
                      <Copy className="w-3.5 h-3.5 text-tm-accent" />
                    )}
                    <span>
                      {copiedId === tpl.id
                        ? language === 'hi'
                          ? 'कॉपी हुआ!'
                          : 'Copied!'
                        : language === 'hi'
                          ? 'विज्ञापन कॉपी करें'
                          : 'Copy Ad Creative'}
                    </span>
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
};

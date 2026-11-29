import React from 'react';
import { ExternalLink, ShieldCheck } from 'lucide-react';
import { useLanguage } from '../context/LanguageContext';
import { AaravBrandLogo } from './AaravBrandLogo';
import { OFFICIAL_SOCIAL_CHANNELS } from '../config/marketingConfig';
import { getRouteForView } from '../config/sitemapRoutes';
import { SocialPlatformIcon } from './SocialShareBar';

interface SiteFooterProps {
  onNavigate: (view: string) => void;
  isAdmin?: boolean;
}

export const SiteFooter: React.FC<SiteFooterProps> = ({ onNavigate, isAdmin = false }) => {
  const { language, t } = useLanguage();

  const examLinks = [
    { view: 'exams', label: language === 'hi' ? 'मॉक टेस्ट और अभ्यास सेट' : 'Practice Mock Tests' },
    { view: 'papers', label: language === 'hi' ? 'गत वर्ष के पेपर (2013–2026)' : 'Previous Papers (2013–2026)' },
    { view: 'syllabus', label: language === 'hi' ? 'परीक्षा सिलेबस एवं पैटर्न' : 'Exam Syllabus & Pattern' },
    { view: 'exam-guides', label: language === 'hi' ? 'कट-ऑफ व हल प्रश्न गाइड' : 'Cut-Offs & Solved Samples' },
    { view: 'dashboard', label: language === 'hi' ? 'विषयवार प्रगति विश्लेषण' : 'Student Analytics' },
    { view: 'history', label: language === 'hi' ? 'स्कोर कार्ड एवं प्रमाण पत्र' : 'Score Cards Archive' },
  ];

  const toolLinks = [
    { view: 'govt-jobs', label: t('govtJobsNav') },
    { view: 'leaderboard', label: t('leaderboardNav') },
    { view: 'ai-studio', label: language === 'hi' ? 'AI शिक्षक वीडियो स्टूडियो' : 'AI Teacher Studio' },
    { view: 'centers-map', label: language === 'hi' ? 'परीक्षा केंद्र मानचित्र' : 'Exam Centers Locator' },
    { view: 'bookmarks', label: language === 'hi' ? 'सहेजे गए बुकमार्क' : 'Saved Bookmarks' },
  ];

  const orgLinks = [
    { view: 'about', label: language === 'hi' ? 'हमारे बारे में' : 'About Us' },
    { view: 'contact', label: language === 'hi' ? 'संपर्क एवं हेल्पलाइन' : 'Contact & Helpline' },
    { view: 'support-tickets', label: language === 'hi' ? 'सपोर्ट टिकट सिस्टम' : 'Support Tickets' },
    { view: 'privacy', label: language === 'hi' ? 'गोपनीयता नीति' : 'Privacy Policy' },
    { view: 'terms', label: language === 'hi' ? 'नियम एवं शर्तें' : 'Terms & Conditions' },
  ];

  const renderNavLink = (item: { view: string; label: string }) => {
    const href = getRouteForView(item.view)?.path || '/';
    return (
      <li key={item.view}>
        <a
          href={href}
          onClick={(e) => {
            e.preventDefault();
            onNavigate(item.view);
          }}
          className="hover:text-tm-accent hover:underline transition-colors inline-block text-left"
        >
          {item.label}
        </a>
      </li>
    );
  };

  return (
    <footer
      aria-label={language === 'hi' ? 'वेबसाइट फुटर नेविगेशन' : 'Site Footer'}
      className="bg-tm-surface border-t border-tm-border mt-8 pb-24 md:pb-8"
    >
      <div className="max-w-7xl mx-auto px-4 sm:px-6 pt-10 pb-6 space-y-8">
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-12 gap-8">
          {/* Brand & Independent Notice Column */}
          <div className="lg:col-span-4 space-y-3">
            <a
              href="/"
              onClick={(e) => {
                e.preventDefault();
                onNavigate('home');
              }}
              className="inline-flex items-center gap-2.5 text-left focus:outline-none focus-visible:ring-2 focus-visible:ring-tm-accent rounded-lg"
            >
              <AaravBrandLogo variant="compact" />
            </a>
            <p className="text-xs sm:text-sm text-tm-text-soft leading-relaxed max-w-sm">
              {language === 'hi'
                ? 'UPTET, CTET, Super TET एवं UP TGT/PGT के लिए 6,650+ द्विभाषी प्रश्न व पिछले पेपर।'
                : 'Bilingual UPTET, CTET, Super TET & UP TGT/PGT mock tests, 6,650+ MCQs & analytics.'}
            </p>
            <div className="flex items-start gap-2 text-[11px] text-tm-text-muted leading-relaxed bg-tm-bg border border-tm-border rounded-xl p-3 max-w-sm">
              <ShieldCheck className="w-4 h-4 text-tm-accent shrink-0 mt-0.5" />
              <span>
                {language === 'hi'
                  ? 'स्वतंत्र शैक्षिक मंच (Aarav IT Solutions)। किसी सरकारी संस्था से संबद्ध नहीं।'
                  : 'Independent platform by Aarav IT Solutions. Not affiliated with CBSE, UPBEB, or any government body.'}
              </span>
            </div>
            <div className="flex flex-wrap items-center gap-2 pt-1">
              {OFFICIAL_SOCIAL_CHANNELS.filter((c) => c.id !== 'whatsapp').map((ch) => (
                <a
                  key={ch.id}
                  href={ch.url}
                  target="_blank"
                  rel="noopener noreferrer"
                  aria-label={`${ch.name} (${ch.handle})`}
                  className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg bg-tm-bg hover:bg-tm-surface-alt border border-tm-border hover:border-tm-accent/50 text-[11px] font-bold text-tm-text-soft hover:text-tm-accent transition-colors"
                >
                  <SocialPlatformIcon platform={ch.id} className="w-3.5 h-3.5" />
                  <span>{ch.name === 'X (Twitter)' ? 'X' : ch.name}</span>
                </a>
              ))}
            </div>
          </div>

          {/* Exam Tracks */}
          <nav aria-label="Exam Tracks" className="lg:col-span-3 space-y-3">
            <h2 className="text-xs font-extrabold uppercase tracking-wider text-tm-text">
              {language === 'hi' ? 'परीक्षा एवं अभ्यास' : 'Exam Tracks'}
            </h2>
            <ul className="space-y-2 text-xs font-medium text-tm-text-soft">
              {examLinks.map(renderNavLink)}
            </ul>
          </nav>

          {/* Resources & Portals */}
          <nav aria-label="Resources & Tools" className="lg:col-span-3 space-y-3">
            <h2 className="text-xs font-extrabold uppercase tracking-wider text-tm-text">
              {language === 'hi' ? 'संसाधन एवं टूल्स' : 'Resources & Tools'}
            </h2>
            <ul className="space-y-2 text-xs font-medium text-tm-text-soft">
              {toolLinks.map(renderNavLink)}
            </ul>
          </nav>

          {/* Organization & Legal */}
          <nav aria-label="Organization & Legal" className="lg:col-span-2 space-y-3">
            <h2 className="text-xs font-extrabold uppercase tracking-wider text-tm-text">
              {language === 'hi' ? 'संस्थान एवं नीतियाँ' : 'Organization'}
            </h2>
            <ul className="space-y-2 text-xs font-medium text-tm-text-soft">
              {orgLinks.map(renderNavLink)}
              <li>
                <a
                  href="/sitemap.xml"
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1 hover:text-tm-accent hover:underline transition-colors"
                >
                  <span>Sitemap (XML)</span>
                  <ExternalLink className="w-3 h-3" />
                </a>
              </li>
              <li>
                <a
                  href="/ads.txt"
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1 hover:text-tm-accent hover:underline transition-colors"
                >
                  <span>Ads.txt</span>
                  <ExternalLink className="w-3 h-3" />
                </a>
              </li>
              {isAdmin && (
                <li>
                  <button
                    type="button"
                    onClick={() => onNavigate('admin')}
                    className="text-red-600 dark:text-red-400 font-bold hover:underline text-left"
                  >
                    Admin Console
                  </button>
                </li>
              )}
            </ul>
          </nav>
        </div>

        {/* Bottom Copyright Bar */}
        <div className="pt-5 border-t border-tm-border flex flex-col sm:flex-row items-center justify-between gap-3 text-xs text-tm-text-muted">
          <p className="font-semibold text-tm-text-soft">
            TET MASTER © 2017–2026 Aarav IT Solutions · Jaunpur, Uttar Pradesh
          </p>
          <p className="text-[11px] flex flex-wrap items-center gap-2">
            <span>{language === 'hi' ? 'द्विभाषी (हिंदी + English)' : 'Bilingual (Hindi & English)'}</span>
            <span aria-hidden="true">·</span>
            <a href="mailto:aaravitssolutions@gmail.com" className="hover:text-tm-accent hover:underline">
              aaravitssolutions@gmail.com
            </a>
            <span aria-hidden="true">·</span>
            <a href="tel:+917607640067" className="hover:text-tm-accent hover:underline tabular-nums">
              +91 7607640067
            </a>
          </p>
        </div>
      </div>
    </footer>
  );
};

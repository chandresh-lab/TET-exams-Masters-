import React, { useMemo, useState } from 'react';
import { Check, Copy, Share2 } from 'lucide-react';
import { useLanguage } from '../context/LanguageContext';
import {
  buildPlatformShareIntents,
  SocialPlatformId,
} from '../config/marketingConfig';

export const SocialPlatformIcon: React.FC<{
  platform: SocialPlatformId;
  className?: string;
}> = ({ platform, className = 'w-4 h-4' }) => {
  switch (platform) {
    case 'youtube':
      return (
        <svg viewBox="0 0 24 24" fill="currentColor" className={className} aria-hidden="true">
          <path d="M23.5 6.2a3.02 3.02 0 0 0-2.12-2.14C19.52 3.55 12 3.55 12 3.55s-7.52 0-9.38.51A3.02 3.02 0 0 0 .5 6.2C0 8.07 0 12 0 12s0 3.93.5 5.8a3.02 3.02 0 0 0 2.12 2.14c1.86.51 9.38.51 9.38.51s7.52 0 9.38-.51a3.02 3.02 0 0 0 2.12-2.14c.5-1.87.5-5.8.5-5.8s0-3.93-.5-5.8ZM9.6 15.6V8.4l6.24 3.6-6.24 3.6Z" />
        </svg>
      );
    case 'instagram':
      return (
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className={className} aria-hidden="true">
          <rect x="2" y="2" width="20" height="20" rx="5" ry="5" />
          <path d="M16 11.37A4 4 0 1 1 12.63 8 4 4 0 0 1 16 11.37z" />
          <line x1="17.5" y1="6.5" x2="17.51" y2="6.5" />
        </svg>
      );
    case 'facebook':
      return (
        <svg viewBox="0 0 24 24" fill="currentColor" className={className} aria-hidden="true">
          <path d="M22.68 0H1.32C.59 0 0 .59 0 1.32v21.36C0 23.41.59 24 1.32 24h11.5v-9.29H9.69v-3.62h3.13V8.41c0-3.1 1.89-4.79 4.66-4.79 1.32 0 2.46.1 2.79.14v3.24h-1.92c-1.5 0-1.79.71-1.79 1.76v2.31h3.59l-.47 3.62h-3.12V24h6.12c.73 0 1.32-.59 1.32-1.32V1.32C24 .59 23.41 0 22.68 0Z" />
        </svg>
      );
    case 'x':
      return (
        <svg viewBox="0 0 24 24" fill="currentColor" className={className} aria-hidden="true">
          <path d="M18.244 2.25h3.308l-7.227 8.26 8.502 11.24H16.17l-5.214-6.817L4.99 21.75H1.68l7.73-8.835L1.254 2.25H8.08l4.713 6.231zm-1.161 17.52h1.833L7.084 4.126H5.117z" />
        </svg>
      );
    case 'linkedin':
      return (
        <svg viewBox="0 0 24 24" fill="currentColor" className={className} aria-hidden="true">
          <path d="M20.45 20.45h-3.56v-5.57c0-1.33-.02-3.04-1.85-3.04-1.85 0-2.14 1.45-2.14 2.94v5.67H9.35V9h3.41v1.56h.05c.48-.9 1.64-1.85 3.37-1.85 3.6 0 4.27 2.37 4.27 5.46v6.28ZM5.34 7.43a2.06 2.06 0 1 1 0-4.12 2.06 2.06 0 0 1 0 4.12ZM7.12 20.45H3.56V9h3.56v11.45ZM22.22 0H1.77C.79 0 0 .77 0 1.73v20.54C0 23.23.79 24 1.77 24h20.45c.98 0 1.78-.77 1.78-1.73V1.73C24 .77 23.2 0 22.22 0Z" />
        </svg>
      );
    case 'whatsapp':
    default:
      return (
        <svg viewBox="0 0 24 24" fill="currentColor" className={className} aria-hidden="true">
          <path d="M12.04 2a9.9 9.9 0 0 0-8.46 15.08L2 22l5.06-1.53A9.9 9.9 0 1 0 12.04 2Zm5.78 14.02c-.24.69-1.42 1.32-1.95 1.4-.5.07-1.13.1-1.82-.12-.42-.13-.96-.31-1.65-.61-2.9-1.26-4.8-4.2-4.94-4.39-.15-.2-1.18-1.57-1.18-3s.75-2.12 1.02-2.41c.27-.3.59-.37.78-.37h.56c.18 0 .42-.07.66.5.24.59.83 2.03.9 2.18.08.15.13.32.03.52-.1.2-.15.32-.3.49-.15.17-.31.38-.44.51-.15.15-.3.31-.13.61.17.3.76 1.25 1.63 2.02 1.12 1 2.06 1.31 2.36 1.46.3.15.47.12.64-.07.17-.2.74-.86.93-1.16.2-.3.4-.25.66-.15.27.1 1.71.81 2 .95.3.15.49.22.56.34.08.13.08.73-.17 1.42Z" />
        </svg>
      );
  }
};

interface SocialShareBarProps {
  title: string;
  summaryText: string;
  path?: string;
  campaign?: string;
  hashtags?: string[];
  compact?: boolean;
  hideWhatsapp?: boolean;
}

export const SocialShareBar: React.FC<SocialShareBarProps> = ({
  title,
  summaryText,
  path = '/',
  campaign = 'organic_share',
  hashtags,
  compact = false,
  hideWhatsapp = false,
}) => {
  const { language } = useLanguage();
  const [copiedKey, setCopiedKey] = useState<'ig' | 'yt' | null>(null);

  const origin =
    typeof window !== 'undefined' && window.location?.origin
      ? window.location.origin
      : 'https://ais-pre-3qt67sywo6uanclwpf7hx6-441609729142.asia-northeast1.run.app';

  const intents = useMemo(
    () =>
      buildPlatformShareIntents({
        origin,
        path,
        title,
        summaryText,
        campaign,
        hashtags,
      }),
    [origin, path, title, summaryText, campaign, hashtags]
  );

  const handleCopy = async (text: string, key: 'ig' | 'yt') => {
    try {
      await navigator.clipboard.writeText(text);
      setCopiedKey(key);
      window.setTimeout(() => setCopiedKey(null), 2200);
    } catch {
      // Clipboard blocked cleanly ignored
    }
  };

  return (
    <div className={compact ? 'space-y-2' : 'bg-tm-bg border border-tm-border rounded-2xl p-3.5 space-y-2.5'}>
      <div className="flex items-center justify-between gap-2 text-[11px] font-bold text-tm-text-muted uppercase tracking-wider">
        <span className="inline-flex items-center gap-1.5">
          <Share2 className="w-3.5 h-3.5 text-tm-accent" />
          <span>
            {language === 'hi'
              ? 'Facebook, X, Instagram व YouTube पर साझा करें'
              : 'Share on Social & Study Networks'}
          </span>
        </span>
      </div>

      <div className="flex flex-wrap items-center gap-2">
        <a
          href={intents.facebookShareUrl}
          target="_blank"
          rel="noopener noreferrer"
          className="px-3 py-1.5 rounded-xl bg-[#1877F2] hover:bg-[#166FE5] text-white text-xs font-bold inline-flex items-center gap-1.5 transition-colors whitespace-nowrap"
        >
          <SocialPlatformIcon platform="facebook" className="w-3.5 h-3.5" />
          <span>Facebook</span>
        </a>

        <a
          href={intents.xShareUrl}
          target="_blank"
          rel="noopener noreferrer"
          className="px-3 py-1.5 rounded-xl bg-slate-900 hover:bg-slate-800 dark:bg-slate-800 dark:hover:bg-slate-700 text-white border border-slate-700 text-xs font-bold inline-flex items-center gap-1.5 transition-colors whitespace-nowrap"
        >
          <SocialPlatformIcon platform="x" className="w-3.5 h-3.5" />
          <span>X (Twitter)</span>
        </a>

        {!hideWhatsapp && (
          <a
            href={intents.whatsappShareUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="px-3 py-1.5 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-bold inline-flex items-center gap-1.5 transition-colors whitespace-nowrap"
          >
            <SocialPlatformIcon platform="whatsapp" className="w-3.5 h-3.5" />
            <span>WhatsApp</span>
          </a>
        )}

        <a
          href={intents.linkedinShareUrl}
          target="_blank"
          rel="noopener noreferrer"
          className="px-3 py-1.5 rounded-xl bg-[#0A66C2] hover:bg-[#0958A8] text-white text-xs font-bold inline-flex items-center gap-1.5 transition-colors whitespace-nowrap"
        >
          <SocialPlatformIcon platform="linkedin" className="w-3.5 h-3.5" />
          <span>LinkedIn</span>
        </a>

        <button
          type="button"
          onClick={() => void handleCopy(intents.instagramCaption, 'ig')}
          className="px-3 py-1.5 rounded-xl bg-gradient-to-r from-[#833AB4] via-[#FD1D1D] to-[#F77737] hover:opacity-95 text-white text-xs font-bold inline-flex items-center gap-1.5 transition-opacity whitespace-nowrap"
        >
          {copiedKey === 'ig' ? (
            <Check className="w-3.5 h-3.5" />
          ) : (
            <SocialPlatformIcon platform="instagram" className="w-3.5 h-3.5" />
          )}
          <span>
            {copiedKey === 'ig'
              ? language === 'hi'
                ? 'IG कैप्शन कॉपी हुआ!'
                : 'IG Caption Copied!'
              : language === 'hi'
                ? 'Instagram कैप्शन'
                : 'Copy IG Reel Caption'}
          </span>
        </button>

        <button
          type="button"
          onClick={() => void handleCopy(intents.youtubeDescription, 'yt')}
          className="px-3 py-1.5 rounded-xl bg-[#FF0000] hover:bg-[#DC0000] text-white text-xs font-bold inline-flex items-center gap-1.5 transition-colors whitespace-nowrap"
        >
          {copiedKey === 'yt' ? (
            <Check className="w-3.5 h-3.5" />
          ) : (
            <SocialPlatformIcon platform="youtube" className="w-3.5 h-3.5" />
          )}
          <span>
            {copiedKey === 'yt'
              ? language === 'hi'
                ? 'YT लिंक कॉपी हुआ!'
                : 'YT Snippet Copied!'
              : language === 'hi'
                ? 'YouTube विवरण कॉपी'
                : 'Copy YouTube Link'}
          </span>
        </button>

        <button
          type="button"
          onClick={() => void handleCopy(intents.trackedUrls.whatsapp, 'yt')}
          className="px-2.5 py-1.5 rounded-xl bg-tm-surface hover:bg-tm-surface-alt border border-tm-border text-tm-text-soft text-xs font-bold inline-flex items-center gap-1.5 transition-colors whitespace-nowrap"
          title={language === 'hi' ? 'अभियान लिंक कॉपी करें' : 'Copy tracked URL'}
        >
          <Copy className="w-3.5 h-3.5 text-tm-accent" />
          <span>{language === 'hi' ? 'लिंक' : 'Link'}</span>
        </button>
      </div>
    </div>
  );
};

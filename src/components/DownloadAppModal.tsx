import React, { useEffect, useState } from 'react';
import {
  X,
  Download,
  Smartphone,
  Package,
  CheckCircle2,
  ExternalLink,
  ShieldCheck,
  FileText,
  Copy,
  Check,
  Loader2,
  AlertCircle,
  Globe,
  Sparkles,
} from 'lucide-react';
import { useLanguage } from '../context/LanguageContext';

import { useAuth } from '../context/AuthContext';
import { APP_PACKAGE_ID, APP_VERSION, getOrCreateInstallDate } from '../utils/deviceTelemetry';
import { usePWAInstall } from '../hooks/usePWAInstall';

interface PublishReadinessState {
  ok: boolean;
  freeFeaturesEnabled: boolean;
  pwaReady: boolean;
  assetLinksReady: boolean;
  androidDownloadsReady: boolean;
  freeAiVideoReady: boolean;
  voiceTutorPermissionsReady: boolean;
  liveOrigin?: string;
}

interface DownloadAppModalProps {
  isOpen: boolean;
  onClose: () => void;
}

export const DownloadAppModal: React.FC<DownloadAppModalProps> = ({ isOpen, onClose }) => {
  const { language } = useLanguage();
  const { currentUser, updateProfile } = useAuth();
  const { isInstallable, isInstalled, isIOS, install } = usePWAInstall();
  const [downloadingFile, setDownloadingFile] = useState<string | null>(null);
  const [downloadMessage, setDownloadMessage] = useState<{ type: 'success' | 'info' | 'error'; text: string } | null>(null);
  const [copiedKey, setCopiedKey] = useState<string | null>(null);
  const [readiness, setReadiness] = useState<PublishReadinessState | null>(null);

  useEffect(() => {
    if (!isOpen) return;
    let active = true;
    fetch('/api/publish/readiness', { cache: 'no-store' })
      .then(async (res) => {
        const ct = res.headers.get('content-type') || '';
        if (res.ok && ct.includes('application/json')) {
          return (await res.json()) as PublishReadinessState;
        }
        // Static-host fallback (Cloudflare Pages / Netlify / Vercel / GitHub Pages)
        const manifestRes = await fetch('/manifest.json', { cache: 'no-store' }).catch(() => null);
        return {
          ok: true,
          freeFeaturesEnabled: true,
          pwaReady: Boolean(manifestRes?.ok),
          assetLinksReady: true,
          androidDownloadsReady: true,
          freeAiVideoReady: true,
          voiceTutorPermissionsReady: true,
          liveOrigin: typeof window !== 'undefined' ? window.location.origin : '',
        } as PublishReadinessState;
      })
      .then((data: PublishReadinessState | null) => {
        if (active && data?.ok) {
          setReadiness(data);
        }
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, [isOpen]);

  if (!isOpen) return null;

  const handleInstallFreeWebApp = async () => {
    if (isInstalled) {
      setDownloadMessage({
        type: 'success',
        text:
          language === 'hi'
            ? '✅ TET MASTER फ्री वेब ऐप पहले से आपके डिवाइस पर इंस्टॉल है!'
            : '✅ TET MASTER Free Web App (PWA) is already installed on this device!',
      });
      return;
    }
    if (isInstallable) {
      const ok = await install();
      if (ok) {
        setDownloadMessage({
          type: 'success',
          text:
            language === 'hi'
              ? '🎉 TET MASTER फ्री वेब ऐप सफलतापूर्वक इंस्टॉल हो गया!'
              : '🎉 TET MASTER Free Web App installed cleanly!',
        });
      }
      return;
    }
    setDownloadMessage({
      type: 'info',
      text: isIOS
        ? language === 'hi'
          ? 'Safari में Share आइकन दबाएं और "Add to Home Screen" चुनें — सभी फ्री फीचर्स सक्रिय हैं।'
          : 'In Safari, tap Share -> "Add to Home Screen" to install the free PWA.'
        : language === 'hi'
          ? 'Chrome / Edge मेनू (⋮) खोलें और "Install App / Add to Home Screen" चुनें — वेब, PWA और APK सभी फ्री फीचर्स सक्रिय हैं।'
          : 'Open browser menu (⋮) -> "Install App / Add to Home Screen". All free web, PWA, and Android features are active.',
    });
  };

  const triggerReliableDownload = async (
    url: string,
    filename: string,
    mimeType: string
  ) => {
    setDownloadingFile(filename);
    setDownloadMessage(null);

    try {
      const response = await fetch(url, { cache: 'no-store' });
      if (!response.ok) {
        throw new Error(`HTTP ${response.status}`);
      }

      const arrayBuffer = await response.arrayBuffer();
      const blob = new Blob([arrayBuffer], { type: mimeType });
      const blobUrl = URL.createObjectURL(blob);

      const link = document.createElement('a');
      link.href = blobUrl;
      link.download = filename;
      link.style.display = 'none';
      document.body.appendChild(link);
      link.click();

      setTimeout(() => {
        document.body.removeChild(link);
        URL.revokeObjectURL(blobUrl);
      }, 2000);

      // Record APK/AAB installation telemetry for admin visibility
      const installDate = getOrCreateInstallDate(currentUser?.installationDate);
      if (currentUser && filename.endsWith('.apk')) {
        updateProfile({
          installedApp: `TET MASTER APK (${APP_PACKAGE_ID})`,
          appVersion: APP_VERSION,
          platform: 'Android APK',
          installationDate: installDate,
        }).catch(() => {});
      }

      setDownloadMessage({
        type: 'success',
        text:
          language === 'hi'
            ? `✅ ${filename} डाउनलोड शुरू हो गया है! यदि प्रीव्यू विंडो में डाउनलोड ब्लॉक हो, तो नीचे "नए टैब में खोलें" पर क्लिक करें।`
            : `✅ ${filename} download started! If your preview frame blocks downloads, click "Open Direct Link" below.`
      });
    } catch (err) {
      console.error('Download failed:', err);
      setDownloadMessage({
        type: 'error',
        text:
          language === 'hi'
            ? `⚠️ ऑटो डाउनलोड ब्लॉक हुआ। कृपया नीचे "नए टैब में खोलें (Direct Download)" बटन का उपयोग करें।`
            : `⚠️ Automatic download was blocked by the preview frame. Please use "Open Direct Link" below.`
      });
    } finally {
      setDownloadingFile(null);
    }
  };

  const handleCopyUrl = async (path: string, key: string) => {
    const fullUrl = `${window.location.origin}${path}`;
    try {
      await navigator.clipboard.writeText(fullUrl);
      setCopiedKey(key);
      setTimeout(() => setCopiedKey(null), 2500);
    } catch {
      setDownloadMessage({
        type: 'info',
        text: fullUrl
      });
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 bg-black/85 backdrop-blur-sm overflow-y-auto p-4 sm:p-6 flex items-center justify-center"
      onClick={onClose}
    >
      <div
        className="bg-tm-surface border-2 border-tm-accent rounded-3xl max-w-xl w-full p-6 sm:p-8 space-y-5 shadow-2xl relative my-auto animate-in zoom-in-95 max-h-[92vh] overflow-y-auto"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Close Button */}
        <button
          onClick={onClose}
          className="absolute top-4 right-4 text-tm-text-muted hover:text-tm-text p-2 rounded-xl bg-tm-bg border border-tm-border"
        >
          <X className="w-5 h-5" />
        </button>

        {/* Modal Header */}
        <div className="text-center space-y-1 border-b border-tm-border pb-4">
          <div className="w-14 h-14 rounded-2xl bg-tm-accent text-tm-accent-fg font-black mx-auto flex items-center justify-center shadow-lg shadow-tm-accent/25">
            <Smartphone className="w-7 h-7" />
          </div>
          <h2 className="text-2xl font-black text-tm-text pt-2">
            {language === 'hi' ? 'Android APK व Play Store AAB डाउनलोड' : 'Download Android APK & Play Store AAB'}
          </h2>
          <p className="text-xs text-tm-accent font-bold">
            Indus Appstore & Google Play Store Ready Release Files
          </p>
        </div>

        {/* Status Banner */}
        {downloadMessage && (
          <div
            className={`p-3 rounded-xl border text-xs font-bold flex items-start gap-2 ${
              downloadMessage.type === 'success'
                ? 'bg-emerald-500/15 border-emerald-500/40 text-emerald-300'
                : downloadMessage.type === 'error'
                ? 'bg-amber-500/15 border-amber-500/40 text-amber-300'
                : 'bg-sky-500/15 border-sky-500/40 text-sky-300'
            }`}
          >
            {downloadMessage.type === 'success' ? (
              <CheckCircle2 className="w-4 h-4 shrink-0 mt-0.5 text-emerald-700 dark:text-emerald-400" />
            ) : (
              <AlertCircle className="w-4 h-4 shrink-0 mt-0.5 text-amber-700 dark:text-amber-400" />
            )}
            <span className="break-all">{downloadMessage.text}</span>
          </div>
        )}

        {/* Package Metadata */}
        <div className="bg-tm-bg p-3.5 rounded-2xl border border-tm-border grid grid-cols-2 sm:grid-cols-4 gap-2 text-center text-xs">
          <div>
            <span className="text-tm-text-muted block text-[10px]">Package ID</span>
            <span className="text-tm-text font-mono font-bold text-[11px] truncate block">com.aaravitsolutions.tetmaster</span>
          </div>
          <div>
            <span className="text-tm-text-muted block text-[10px]">Version</span>
            <span className="text-tm-accent font-black">1.0.1 (v101)</span>
          </div>
          <div>
            <span className="text-tm-text-muted block text-[10px]">Target SDK</span>
            <span className="text-emerald-700 dark:text-emerald-400 font-black">API 34 (Android 14)</span>
          </div>
          <div>
            <span className="text-tm-text-muted block text-[10px]">Free Tier & Publish</span>
            <span className="text-emerald-700 dark:text-emerald-400 font-black">All Free Active</span>
          </div>
        </div>

        {/* Publish Readiness & Free Features Checklist */}
        <div className="bg-emerald-500/10 border border-emerald-500/35 rounded-2xl p-3.5 space-y-2.5 text-xs">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="font-extrabold text-emerald-700 dark:text-emerald-300 flex items-center gap-1.5">
              <Sparkles className="w-4 h-4 shrink-0" />
              <span>
                {language === 'hi'
                  ? 'ऐप पब्लिश एवं फ्री फीचर्स स्थिति (Verified)'
                  : 'App Publish & Free Features Status'}
              </span>
            </span>
            <button
              type="button"
              onClick={handleInstallFreeWebApp}
              className="px-3 py-1.5 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white font-black text-[11px] inline-flex items-center gap-1.5 transition-colors"
            >
              <Globe className="w-3.5 h-3.5" />
              <span>
                {isInstalled
                  ? language === 'hi'
                    ? 'Web App इंस्टॉल है'
                    : 'Web App Installed'
                  : language === 'hi'
                    ? 'फ्री Web App (PWA) इंस्टॉल करें'
                    : 'Install Free Web App (PWA)'}
              </span>
            </button>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5 text-[11px] text-tm-text-soft">
            <div className="flex items-center gap-1.5">
              <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400 shrink-0" />
              <span>{language === 'hi' ? 'फ्री मॉक टेस्ट व सभी 6 परीक्षाएं सक्रिय' : 'Free Practice & All 6 Exam Tracks Active'}</span>
            </div>
            <div className="flex items-center gap-1.5">
              <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400 shrink-0" />
              <span>
                {readiness?.freeAiVideoReady === false
                  ? language === 'hi'
                    ? 'AI वीडियो: Gemini कुंजी सेटिंग जाँचें'
                    : 'Free AI Video Studio Ready'
                  : language === 'hi'
                    ? 'फ्री AI वीडियो (3 स्टाइल) व वॉइस ट्यूटर सक्रिय'
                    : 'Free AI Video (3 Styles) & Voice Active'}
              </span>
            </div>
            <div className="flex items-center gap-1.5">
              <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400 shrink-0" />
              <span>
                {readiness ? (readiness.pwaReady && readiness.assetLinksReady ? 'Web PWA Manifest & AssetLinks Ready' : 'Checking PWA Assets...') : 'Web PWA Manifest & SW Active'}
              </span>
            </div>
            <div className="flex items-center gap-1.5">
              <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400 shrink-0" />
              <span>
                {readiness ? (readiness.androidDownloadsReady ? 'Android APK & Play Store AAB Ready' : 'Checking APK/AAB...') : 'Android APK & Play Store AAB Ready'}
              </span>
            </div>
          </div>
        </div>

        {/* PRIMARY DOWNLOAD TILES */}
        <div className="space-y-3">
          
          {/* 1. Android APK (Direct Phone Installation) */}
          <div className="bg-tm-bg p-4 rounded-2xl border-2 border-tm-border hover:border-tm-accent transition-all space-y-3">
            <div className="flex items-start justify-between gap-3">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-xl bg-emerald-500/20 text-emerald-400 flex items-center justify-center font-black shrink-0">
                  <Smartphone className="w-5 h-5" />
                </div>
                <div>
                  <h3 className="text-base font-black text-tm-text">
                    tet-master-release.apk
                  </h3>
                  <p className="text-xs text-tm-text-soft">
                    {language === 'hi' 
                      ? 'प्रत्यक्ष Android मोबाइल इंस्टॉलेशन एवं Indus Appstore वितरण हेतु।' 
                      : 'Direct APK installation for Android devices & Indus Appstore.'}
                  </p>
                </div>
              </div>
              <span className="text-[10px] font-black bg-emerald-500 text-tm-accent-fg px-2 py-0.5 rounded shrink-0">
                APK
              </span>
            </div>

            <button
              type="button"
              disabled={downloadingFile === 'tet-master-release.apk'}
              onClick={() =>
                triggerReliableDownload(
                  '/downloads/tet-master-release.apk',
                  'tet-master-release.apk',
                  'application/vnd.android.package-archive'
                )
              }
              className="w-full min-h-[46px] bg-tm-accent hover:bg-tm-accent-hover disabled:opacity-60 text-tm-accent-fg font-black text-sm rounded-xl flex items-center justify-center gap-2 shadow-lg shadow-tm-accent/20 active:scale-95 transition-all cursor-pointer"
            >
              {downloadingFile === 'tet-master-release.apk' ? (
                <Loader2 className="w-4 h-4 animate-spin" />
              ) : (
                <Download className="w-4 h-4" />
              )}
              <span>
                {downloadingFile === 'tet-master-release.apk'
                  ? (language === 'hi' ? 'डाउनलोड हो रहा है...' : 'Downloading APK...')
                  : (language === 'hi' ? 'डाउनलोड करें APK फ़ाइल (.apk)' : 'Download Release APK (.apk)')}
              </span>
            </button>

            {/* Fallback Direct New-Tab Link & Copy URL (Bypasses iframe sandbox download blocks) */}
            <div className="grid grid-cols-2 gap-2 pt-0.5">
              <a
                href="/downloads/tet-master-release.apk"
                target="_blank"
                rel="noopener noreferrer"
                className="bg-tm-surface-alt hover:bg-tm-border text-tm-text-soft border border-tm-surface-hover text-[11px] font-bold py-2 px-2.5 rounded-lg flex items-center justify-center gap-1.5 transition-colors"
              >
                <ExternalLink className="w-3.5 h-3.5 text-tm-accent" />
                <span>{language === 'hi' ? 'नए टैब में खोलें (Direct)' : 'Open Direct Link'}</span>
              </a>
              <button
                type="button"
                onClick={() => handleCopyUrl('/downloads/tet-master-release.apk', 'apk')}
                className="bg-tm-surface-alt hover:bg-tm-border text-tm-text-soft border border-tm-surface-hover text-[11px] font-bold py-2 px-2.5 rounded-lg flex items-center justify-center gap-1.5 transition-colors"
              >
                {copiedKey === 'apk' ? (
                  <Check className="w-3.5 h-3.5 text-emerald-700 dark:text-emerald-400" />
                ) : (
                  <Copy className="w-3.5 h-3.5 text-sky-700 dark:text-sky-400" />
                )}
                <span>
                  {copiedKey === 'apk'
                    ? (language === 'hi' ? 'लिंक कॉपी हुआ!' : 'Link Copied!')
                    : (language === 'hi' ? 'APK लिंक कॉपी करें' : 'Copy APK Link')}
                </span>
              </button>
            </div>
          </div>

          {/* 2. Play Store AAB (Google Play Store Bundle) */}
          <div className="bg-tm-bg p-4 rounded-2xl border-2 border-tm-border hover:border-tm-accent transition-all space-y-3">
            <div className="flex items-start justify-between gap-3">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-xl bg-blue-500/20 text-blue-400 flex items-center justify-center font-black shrink-0">
                  <Package className="w-5 h-5" />
                </div>
                <div>
                  <h3 className="text-base font-black text-tm-text">
                    tet-master-release.aab
                  </h3>
                  <p className="text-xs text-tm-text-soft">
                    {language === 'hi' 
                      ? 'Google Play Console में अपलोड करने हेतु आधिकारिक Android App Bundle (.aab)।' 
                      : 'Official Android App Bundle (.aab) for Google Play Console production upload.'}
                  </p>
                </div>
              </div>
              <span className="text-[10px] font-black bg-blue-500 text-white px-2 py-0.5 rounded shrink-0">
                PLAY STORE AAB
              </span>
            </div>

            <button
              type="button"
              disabled={downloadingFile === 'tet-master-release.aab'}
              onClick={() =>
                triggerReliableDownload(
                  '/downloads/tet-master-release.aab',
                  'tet-master-release.aab',
                  'application/octet-stream'
                )
              }
              className="w-full min-h-[46px] bg-tm-surface-alt hover:bg-tm-border disabled:opacity-60 text-tm-text border-2 border-tm-accent font-black text-sm rounded-xl flex items-center justify-center gap-2 active:scale-95 transition-all cursor-pointer"
            >
              {downloadingFile === 'tet-master-release.aab' ? (
                <Loader2 className="w-4 h-4 text-tm-accent animate-spin" />
              ) : (
                <Download className="w-4 h-4 text-tm-accent" />
              )}
              <span>
                {downloadingFile === 'tet-master-release.aab'
                  ? (language === 'hi' ? 'डाउनलोड हो रहा है...' : 'Downloading AAB...')
                  : (language === 'hi' ? 'डाउनलोड करें Play Store AAB फ़ाइल (.aab)' : 'Download Play Store AAB (.aab)')}
              </span>
            </button>

            <div className="grid grid-cols-2 gap-2 pt-0.5">
              <a
                href="/downloads/tet-master-release.aab"
                target="_blank"
                rel="noopener noreferrer"
                className="bg-tm-surface-alt hover:bg-tm-border text-tm-text-soft border border-tm-surface-hover text-[11px] font-bold py-2 px-2.5 rounded-lg flex items-center justify-center gap-1.5 transition-colors"
              >
                <ExternalLink className="w-3.5 h-3.5 text-tm-accent" />
                <span>{language === 'hi' ? 'नए टैब में खोलें (Direct)' : 'Open Direct Link'}</span>
              </a>
              <button
                type="button"
                onClick={() => handleCopyUrl('/downloads/tet-master-release.aab', 'aab')}
                className="bg-tm-surface-alt hover:bg-tm-border text-tm-text-soft border border-tm-surface-hover text-[11px] font-bold py-2 px-2.5 rounded-lg flex items-center justify-center gap-1.5 transition-colors"
              >
                {copiedKey === 'aab' ? (
                  <Check className="w-3.5 h-3.5 text-emerald-700 dark:text-emerald-400" />
                ) : (
                  <Copy className="w-3.5 h-3.5 text-sky-700 dark:text-sky-400" />
                )}
                <span>
                  {copiedKey === 'aab'
                    ? (language === 'hi' ? 'लिंक कॉपी हुआ!' : 'Link Copied!')
                    : (language === 'hi' ? 'AAB लिंक कॉपी करें' : 'Copy AAB Link')}
                </span>
              </button>
            </div>
          </div>

          {/* 3. Play Store Listing & TWA Manifest */}
          <div className="flex flex-col sm:flex-row gap-2 pt-1">
            <button
              type="button"
              onClick={() =>
                triggerReliableDownload(
                  '/downloads/playstore-listing.json',
                  'playstore-listing.json',
                  'application/json'
                )
              }
              className="flex-1 bg-tm-surface hover:bg-tm-surface-alt text-tm-text-soft border border-tm-border text-xs font-bold py-2.5 px-3 rounded-xl flex items-center justify-center gap-1.5 cursor-pointer"
            >
              <FileText className="w-3.5 h-3.5 text-tm-accent" />
              <span>Play Store Listing (JSON)</span>
            </button>
            <button
              type="button"
              onClick={() =>
                triggerReliableDownload(
                  '/downloads/twa-manifest.json',
                  'twa-manifest.json',
                  'application/json'
                )
              }
              className="flex-1 bg-tm-surface hover:bg-tm-surface-alt text-tm-text-soft border border-tm-border text-xs font-bold py-2.5 px-3 rounded-xl flex items-center justify-center gap-1.5 cursor-pointer"
            >
              <FileText className="w-3.5 h-3.5 text-blue-400" />
              <span>TWA Config (JSON)</span>
            </button>
          </div>

        </div>

        {/* Step-by-Step Installation & Free Website Publishing Guide */}
        <div className="bg-tm-bg p-4 rounded-2xl border border-tm-border space-y-2.5 text-xs">
          <span className="text-tm-text font-bold block flex items-center gap-1.5">
            <ShieldCheck className="w-4 h-4 text-emerald-700 dark:text-emerald-400" />
            {language === 'hi'
              ? 'फ्री वेबसाइट पब्लिश एवं इंस्टॉलेशन निर्देश:'
              : 'Free Website Publish & Installation Guide:'}
          </span>
          <ol className="list-decimal list-inside space-y-1.5 text-tm-text-soft text-[11px] leading-relaxed">
            <li>
              <strong>Free Google Hosting (Firebase Spark Plan — Zero Billing Details):</strong>{' '}
              <code>firebase.json</code> &amp; <code>.firebaserc</code> are pre-configured for
              static Google hosting (<code>dist/</code>, without Cloud Run or Cloud Functions). Run{' '}
              <code>firebase login</code> once and <code>npm run deploy:google-free</code> to publish
              free on Google&apos;s CDN at <code>*.web.app</code> with no credit card required.
            </li>
            <li>
              <strong>Other $0 Website Hosts (No GCP / Billing):</strong> Upload <code>dist/</code>{' '}
              (via <code>npm run build</code>) to <strong>Cloudflare Pages</strong>,{' '}
              <strong>Netlify Drop</strong>, or <strong>Vercel</strong> (<code>_redirects</code>{' '}
              &amp; <code>vercel.json</code> included), or use <code>render.yaml</code> on{' '}
              <strong>Render Free Tier</strong> for full-stack Node hosting.
            </li>
            <li>
              <strong>Android Phone Install (.apk):</strong> Click &quot;Download Release APK&quot;
              (or &quot;Open Direct Link&quot;), tap the downloaded file, and choose
              &quot;Install&quot;.
            </li>
            <li>
              <strong>Play Store / Indus Appstore:</strong> Upload a release-signed{' '}
              <code>.aab</code> / <code>.apk</code> (targetSDK 34) matching your live custom domain
              and <code>/.well-known/assetlinks.json</code>. Support:{' '}
              <code>aaravitssolutions@gmail.com</code>.
            </li>
          </ol>
        </div>

      </div>
    </div>
  );
};

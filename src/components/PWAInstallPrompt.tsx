import React, { useState, useEffect } from 'react';
import { Download, Smartphone, X } from 'lucide-react';
import { usePWAInstall } from '../hooks/usePWAInstall';
import { useLanguage } from '../context/LanguageContext';

const DISMISS_KEY = 'tet_master_a2hs_dismissed_v1';

export const PWAInstallPrompt: React.FC = () => {
  const { isInstallable, isInstalled, isIOS, install } = usePWAInstall();
  const { language } = useLanguage();
  const [dismissed, setDismissed] = useState<boolean>(() => {
    try {
      return localStorage.getItem(DISMISS_KEY) === '1';
    } catch {
      return false;
    }
  });
  const [showIOSInstructions, setShowIOSInstructions] = useState(false);

  useEffect(() => {
    if (isInstalled) {
      setDismissed(true);
    }
  }, [isInstalled]);

  if (dismissed || isInstalled || (!isInstallable && !isIOS)) {
    return null;
  }

  const handleDismiss = () => {
    setDismissed(true);
    try {
      localStorage.setItem(DISMISS_KEY, '1');
    } catch {
      // Ignore storage failures
    }
  };

  return (
    <>
      <div className="fixed bottom-36 lg:bottom-24 left-3 right-3 sm:left-auto sm:right-6 sm:max-w-sm z-30">
        <div className="bg-tm-surface border border-tm-border rounded-2xl p-3.5 shadow-2xl flex items-center gap-3">
          <div className="w-10 h-10 rounded-xl bg-tm-accent/10 text-tm-accent flex items-center justify-center shrink-0">
            <Smartphone className="w-5 h-5" />
          </div>
          <div className="flex-1 min-w-0">
            <p className="text-xs sm:text-sm font-bold text-tm-text truncate">
              {language === 'hi' ? 'TET MASTER ऐप इंस्टॉल करें' : 'Add TET MASTER to Home Screen'}
            </p>
            <p className="text-[11px] text-tm-text-muted truncate">
              {language === 'hi' ? 'ऑफ़लाइन टेस्ट और तेज़ ऐप अनुभव' : 'Fast native feel & offline quiz practice'}
            </p>
          </div>
          <button
            type="button"
            onClick={() => {
              if (isInstallable) {
                void install();
              } else {
                setShowIOSInstructions(true);
              }
            }}
            className="px-3 py-1.5 rounded-xl bg-tm-accent hover:bg-tm-accent-hover text-tm-accent-fg text-xs font-bold flex items-center gap-1 shrink-0 transition-colors"
          >
            <Download className="w-3.5 h-3.5" />
            <span>{language === 'hi' ? 'इंस्टॉल' : 'Install'}</span>
          </button>
          <button
            type="button"
            onClick={handleDismiss}
            aria-label="Dismiss install prompt"
            className="p-1 text-tm-text-muted hover:text-tm-text rounded-lg shrink-0"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      </div>

      {showIOSInstructions && (
        <div
          className="fixed inset-0 z-[70] flex items-center justify-center bg-slate-950/75 backdrop-blur-sm p-4"
          onClick={() => setShowIOSInstructions(false)}
        >
          <div
            className="w-full max-w-sm rounded-2xl bg-tm-surface border border-tm-border p-6 shadow-2xl space-y-4 relative"
            onClick={(e) => e.stopPropagation()}
          >
            <button
              type="button"
              onClick={() => setShowIOSInstructions(false)}
              className="absolute top-3 right-3 text-tm-text-muted hover:text-tm-text p-1.5 rounded-lg bg-tm-bg"
            >
              <X className="w-4 h-4" />
            </button>
            <h3 className="text-lg font-bold text-tm-text">
              {language === 'hi' ? 'iPhone / iPad पर इंस्टॉल करें' : 'Add to Home Screen on iOS'}
            </h3>
            <p className="text-xs sm:text-sm text-tm-text-soft leading-relaxed">
              1. Tap the <strong>Share</strong> icon in Safari toolbar.
              <br />
              2. Scroll down and select <strong>Add to Home Screen</strong>.
            </p>
            <button
              type="button"
              onClick={() => setShowIOSInstructions(false)}
              className="w-full rounded-xl bg-tm-accent py-2.5 text-xs font-bold text-tm-accent-fg"
            >
              Got it
            </button>
          </div>
        </div>
      )}
    </>
  );
};

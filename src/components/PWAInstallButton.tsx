import React, { useState } from 'react';
import { Download, Smartphone, X } from 'lucide-react';
import { usePWAInstall } from '../hooks/usePWAInstall';
import { useLanguage } from '../context/LanguageContext';

interface PWAInstallButtonProps {
  compact?: boolean;
}

export const PWAInstallButton: React.FC<PWAInstallButtonProps> = ({ compact = false }) => {
  const { isInstallable, isInstalled, isIOS, install } = usePWAInstall();
  const { language } = useLanguage();
  const [showIOSGuide, setShowIOSGuide] = useState(false);

  // Suppress if already running inside installed standalone PWA
  if (isInstalled) {
    return null;
  }

  if (isInstallable) {
    return (
      <button
        type="button"
        onClick={install}
        title={language === 'hi' ? 'होम स्क्रीन पर ऐप इंस्टॉल करें' : 'Install TET MASTER App'}
        className={`flex items-center gap-1.5 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-black shadow-md shadow-emerald-500/20 active:scale-95 transition-all ${
          compact ? 'px-2.5 py-1.5 text-xs' : 'px-4 py-2.5 text-xs sm:text-sm'
        }`}
      >
        <Download className="w-3.5 h-3.5 shrink-0" />
        <span>{language === 'hi' ? 'ऐप इंस्टॉल' : 'Install App'}</span>
      </button>
    );
  }

  if (isIOS) {
    return (
      <>
        <button
          type="button"
          onClick={() => setShowIOSGuide(true)}
          className="flex items-center gap-1.5 rounded-xl bg-tm-surface-alt hover:bg-tm-border text-tm-accent border border-tm-accent/40 px-2.5 py-1.5 text-xs font-bold transition-all"
        >
          <Smartphone className="w-3.5 h-3.5 shrink-0" />
          <span>{language === 'hi' ? 'iPhone इंस्टॉल' : 'Install iOS'}</span>
        </button>

        {showIOSGuide && (
          <div
            className="fixed inset-0 z-[70] flex items-center justify-center bg-black/80 backdrop-blur-sm p-4"
            onClick={() => setShowIOSGuide(false)}
          >
            <div
              className="w-full max-w-sm rounded-2xl bg-tm-surface border-2 border-tm-accent p-6 shadow-2xl space-y-4 relative"
              onClick={(e) => e.stopPropagation()}
            >
              <button
                type="button"
                onClick={() => setShowIOSGuide(false)}
                className="absolute top-3 right-3 text-tm-text-muted hover:text-tm-text p-1.5 rounded-lg bg-tm-bg"
              >
                <X className="w-4 h-4" />
              </button>
              <h3 className="text-lg font-black text-tm-text">
                {language === 'hi' ? 'iPhone / iPad पर इंस्टॉल करें' : 'Install on iPhone / iPad'}
              </h3>
              <p className="text-xs sm:text-sm text-tm-text-soft leading-relaxed">
                {language === 'hi' ? (
                  <>
                    1. Safari टूलबार में <strong>Share</strong> बटन दबाएं।<br />
                    2. नीचे स्क्रॉल करके <strong>Add to Home Screen</strong> पर टैप करें।
                  </>
                ) : (
                  <>
                    1. Tap the <strong>Share</strong> icon in Safari toolbar.<br />
                    2. Scroll down and select <strong>Add to Home Screen</strong>.
                  </>
                )}
              </p>
              <button
                type="button"
                onClick={() => setShowIOSGuide(false)}
                className="w-full rounded-xl bg-tm-accent py-2.5 text-xs font-black text-tm-accent-fg"
              >
                {language === 'hi' ? 'ठीक है' : 'Got it'}
              </button>
            </div>
          </div>
        )}
      </>
    );
  }

  return null;
};

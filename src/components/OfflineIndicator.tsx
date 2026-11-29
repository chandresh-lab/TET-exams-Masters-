import React, { useEffect, useState } from 'react';
import { WifiOff } from 'lucide-react';
import { useLanguage } from '../context/LanguageContext';
import { getOfflineQuestionCacheStatus } from '../utils/offlineQuestionCache';

export function useOnlineStatus() {
  const [isOnline, setIsOnline] = useState(
    typeof navigator !== 'undefined' ? navigator.onLine : true
  );

  useEffect(() => {
    const handleOnline = () => setIsOnline(true);
    const handleOffline = () => setIsOnline(false);

    window.addEventListener('online', handleOnline);
    window.addEventListener('offline', handleOffline);

    return () => {
      window.removeEventListener('online', handleOnline);
      window.removeEventListener('offline', handleOffline);
    };
  }, []);

  return isOnline;
}

export const OfflineIndicator: React.FC = () => {
  const isOnline = useOnlineStatus();
  const { language } = useLanguage();
  const [cachedCount, setCachedCount] = useState<number>(1500);

  useEffect(() => {
    const refreshStatus = () => {
      getOfflineQuestionCacheStatus().then((status) => {
        if (status.cachedCount > 0) {
          setCachedCount(status.cachedCount);
        }
      });
    };
    refreshStatus();
    window.addEventListener('tet-sw-cache-updated', refreshStatus);
    return () => window.removeEventListener('tet-sw-cache-updated', refreshStatus);
  }, []);

  if (isOnline) return null;

  return (
    <div className="fixed bottom-20 sm:bottom-5 left-4 z-50 flex items-center gap-2 rounded-xl bg-amber-500 px-3.5 py-2 text-xs font-black text-slate-950 shadow-xl border border-amber-300">
      <WifiOff className="w-3.5 h-3.5 shrink-0" />
      <span>
        {language === 'hi'
          ? `ऑफ़लाइन मोड — ${cachedCount.toLocaleString()} प्रश्न सर्विस वर्कर में सुरक्षित हैं`
          : `Offline Mode — ${cachedCount.toLocaleString()} Questions Ready via Service Worker`}
      </span>
    </div>
  );
};

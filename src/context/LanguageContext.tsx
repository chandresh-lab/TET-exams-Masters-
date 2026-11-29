import React, { createContext, useContext, useState, useEffect, useLayoutEffect, useMemo } from 'react';
import { Language, FontSize } from '../types';
import { translations } from '../translations';
import {
  APP_THEMES,
  AppThemeDefinition,
  AppThemeId,
  DEFAULT_THEME_ID,
  ThemeRotationMode,
  applyThemeToDocument,
  getDailyTheme,
  getLocalDateKey,
  getThemeById,
  isValidThemeId,
} from '../themes';

const STORAGE_THEME_MODE = 'tet_master_theme_mode';
const STORAGE_THEME_ID = 'tet_master_theme_id';
const STORAGE_DAILY_OFFSET = 'tet_master_daily_offset';

interface LanguageContextType {
  language: Language;
  setLanguage: (lang: Language) => void;
  toggleLanguage: () => void;
  fontSize: FontSize;
  setFontSize: (size: FontSize) => void;
  theme: 'dark' | 'light';
  setTheme: (theme: 'dark' | 'light') => void;
  toggleTheme: () => void;
  themeMode: ThemeRotationMode;
  setThemeMode: (mode: ThemeRotationMode) => void;
  manualThemeId: AppThemeId;
  selectTheme: (id: AppThemeId) => void;
  dailyOffset: number;
  setDailyOffset: (offset: number) => void;
  advanceDailyPreview: () => void;
  resetDailySchedule: () => void;
  activeTheme: AppThemeDefinition;
  todaysDailyTheme: AppThemeDefinition;
  allThemes: AppThemeDefinition[];
  todayDateKey: string;
  t: (key: keyof typeof translations['hi']) => string;
}

const LanguageContext = createContext<LanguageContextType | undefined>(undefined);

export const LanguageProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [language, setLanguageState] = useState<Language>(() => {
    return (localStorage.getItem('tet_master_lang') as Language) || 'hi';
  });

  const [fontSize, setFontSizeState] = useState<FontSize>(() => {
    return (localStorage.getItem('tet_master_font') as FontSize) || 'large';
  });

  const [themeMode, setThemeModeState] = useState<ThemeRotationMode>(() => {
    const saved = localStorage.getItem(STORAGE_THEME_MODE);
    return saved === 'daily' ? 'daily' : 'manual';
  });

  const [manualThemeId, setManualThemeIdState] = useState<AppThemeId>(() => {
    const saved = localStorage.getItem(STORAGE_THEME_ID);
    return isValidThemeId(saved) ? saved : DEFAULT_THEME_ID;
  });

  const [dailyOffset, setDailyOffsetState] = useState<number>(() => {
    const raw = Number(localStorage.getItem(STORAGE_DAILY_OFFSET));
    return Number.isFinite(raw) ? raw : 0;
  });

  const [todayDateKey, setTodayDateKey] = useState<string>(() => getLocalDateKey());

  // Automatically detect midnight / calendar day rollovers for Daily Basis rotation
  useEffect(() => {
    const checkDateRollover = () => {
      const latestKey = getLocalDateKey();
      setTodayDateKey((prev) => (prev !== latestKey ? latestKey : prev));
    };

    const intervalId = window.setInterval(checkDateRollover, 60_000);
    const onVisibility = () => {
      if (document.visibilityState === 'visible') {
        checkDateRollover();
      }
    };
    window.addEventListener('focus', checkDateRollover);
    document.addEventListener('visibilitychange', onVisibility);

    return () => {
      window.clearInterval(intervalId);
      window.removeEventListener('focus', checkDateRollover);
      document.removeEventListener('visibilitychange', onVisibility);
    };
  }, []);

  const todaysDailyTheme = useMemo(() => {
    void todayDateKey;
    return getDailyTheme(new Date(), dailyOffset);
  }, [todayDateKey, dailyOffset]);

  const activeTheme = useMemo(() => {
    if (themeMode === 'daily') {
      return todaysDailyTheme;
    }
    return getThemeById(manualThemeId);
  }, [themeMode, todaysDailyTheme, manualThemeId]);

  useEffect(() => {
    localStorage.setItem('tet_master_lang', language);
    document.documentElement.lang = language;
  }, [language]);

  useEffect(() => {
    localStorage.setItem('tet_master_font', fontSize);
    const root = document.documentElement;
    root.classList.remove('font-scale-normal', 'font-scale-large', 'font-scale-xl');
    root.classList.add(`font-scale-${fontSize}`);
  }, [fontSize]);

  useEffect(() => {
    localStorage.setItem(STORAGE_THEME_MODE, themeMode);
  }, [themeMode]);

  useEffect(() => {
    localStorage.setItem(STORAGE_THEME_ID, manualThemeId);
  }, [manualThemeId]);

  useEffect(() => {
    localStorage.setItem(STORAGE_DAILY_OFFSET, String(dailyOffset));
  }, [dailyOffset]);

  useLayoutEffect(() => {
    applyThemeToDocument(activeTheme);
  }, [activeTheme]);

  const setLanguage = (lang: Language) => setLanguageState(lang);
  const toggleLanguage = () => setLanguageState((prev) => (prev === 'hi' ? 'en' : 'hi'));

  const setFontSize = (size: FontSize) => setFontSizeState(size);

  const setThemeMode = (mode: ThemeRotationMode) => setThemeModeState(mode);

  const selectTheme = (id: AppThemeId) => {
    setManualThemeIdState(id);
    setThemeModeState('manual');
  };

  const setDailyOffset = (offset: number) => {
    const normalized = ((offset % APP_THEMES.length) + APP_THEMES.length) % APP_THEMES.length;
    setDailyOffsetState(normalized);
  };

  const advanceDailyPreview = () => {
    setThemeModeState('daily');
    setDailyOffsetState((prev) => (prev + 1) % APP_THEMES.length);
  };

  const resetDailySchedule = () => {
    setDailyOffsetState(0);
    setThemeModeState('daily');
  };

  const setTheme = (tMode: 'dark' | 'light') => {
    setThemeModeState('manual');
    setManualThemeIdState(tMode === 'light' ? 'crisp-daylight' : 'midnight-navy');
  };

  const toggleTheme = () => {
    setTheme(activeTheme.isDark ? 'light' : 'dark');
  };

  const t = (key: keyof typeof translations['hi']): string => {
    const currentDict = translations[language] || translations.hi;
    return (currentDict[key] || translations.hi[key] || key) as string;
  };

  return (
    <LanguageContext.Provider
      value={{
        language,
        setLanguage,
        toggleLanguage,
        fontSize,
        setFontSize,
        theme: activeTheme.isDark ? 'dark' : 'light',
        setTheme,
        toggleTheme,
        themeMode,
        setThemeMode,
        manualThemeId,
        selectTheme,
        dailyOffset,
        setDailyOffset,
        advanceDailyPreview,
        resetDailySchedule,
        activeTheme,
        todaysDailyTheme,
        allThemes: APP_THEMES,
        todayDateKey,
        t,
      }}
    >
      {children}
    </LanguageContext.Provider>
  );
};

export const useLanguage = () => {
  const context = useContext(LanguageContext);
  if (!context) {
    throw new Error('useLanguage must be used within a LanguageProvider');
  }
  return context;
};

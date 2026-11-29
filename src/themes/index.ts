export type AppThemeId =
  | 'pro-cobalt'
  | 'midnight-navy'
  | 'royal-indigo'
  | 'forest-emerald'
  | 'obsidian-crimson'
  | 'deep-teal'
  | 'slate-graphite'
  | 'plum-dusk'
  | 'charcoal-bronze'
  | 'crisp-daylight'
  | 'warm-parchment'
  | 'sage-paper'
  | 'morning-sky';

export type ThemeRotationMode = 'daily' | 'manual';

export interface AppThemeColors {
  bg: string;
  surface: string;
  surfaceAlt: string;
  surfaceDeep: string;
  surfaceHover: string;
  border: string;
  accent: string;
  accentHover: string;
  accentFg: string;
  text: string;
  textSoft: string;
  textMuted: string;
}

export interface AppThemeDefinition {
  id: AppThemeId;
  daySlot: number; // 1..12
  nameHi: string;
  nameEn: string;
  subtitleHi: string;
  subtitleEn: string;
  isDark: boolean;
  colors: AppThemeColors;
}

export const APP_THEMES: AppThemeDefinition[] = [
  {
    id: 'pro-cobalt',
    daySlot: 1,
    nameHi: 'प्रो कोबाल्ट (क्लासिक)',
    nameEn: 'Academic Royal (Default)',
    subtitleHi: 'उच्च-पठनीयता रॉयल ब्लू और व्हाइट',
    subtitleEn: 'Royal Academic Blue & Crisp White',
    isDark: false,
    colors: {
      bg: '#F8FAFC',
      surface: '#FFFFFF',
      surfaceAlt: '#F1F5F9',
      surfaceDeep: '#FFFFFF',
      surfaceHover: '#E2E8F0',
      border: '#E2E8F0',
      accent: '#1D4ED8',
      accentHover: '#1E40AF',
      accentFg: '#FFFFFF',
      text: '#0B192C',
      textSoft: '#334155',
      textMuted: '#475569',
    },
  },
  {
    id: 'midnight-navy',
    daySlot: 1,
    nameHi: 'मिडनाइट नेवी',
    nameEn: 'Midnight Navy',
    subtitleHi: 'गहरा नेवी और स्वर्ण',
    subtitleEn: 'Deep Navy & Gold',
    isDark: true,
    colors: {
      bg: '#0A1628',
      surface: '#101F36',
      surfaceAlt: '#14233D',
      surfaceDeep: '#0E1C33',
      surfaceHover: '#1A2D4D',
      border: '#1E314F',
      accent: '#FFD400',
      accentHover: '#FFE259',
      accentFg: '#0A1628',
      text: '#F8FAFC',
      textSoft: '#CBD5E1',
      textMuted: '#94A3B8',
    },
  },
  {
    id: 'royal-indigo',
    daySlot: 2,
    nameHi: 'रॉयल इंडिगो',
    nameEn: 'Royal Indigo',
    subtitleHi: 'शाही इंडिगो और एम्बर',
    subtitleEn: 'Indigo & Amber Gold',
    isDark: true,
    colors: {
      bg: '#0D102B',
      surface: '#15193D',
      surfaceAlt: '#1C224F',
      surfaceDeep: '#111433',
      surfaceHover: '#242B61',
      border: '#2B326B',
      accent: '#FBBF24',
      accentHover: '#FCD34D',
      accentFg: '#0D102B',
      text: '#F8FAFC',
      textSoft: '#D1D5EE',
      textMuted: '#9CA3CC',
    },
  },
  {
    id: 'forest-emerald',
    daySlot: 3,
    nameHi: 'फॉरेस्ट एमराल्ड',
    nameEn: 'Forest Emerald',
    subtitleHi: 'वन हरित और पुदीना',
    subtitleEn: 'Botanical Green & Mint',
    isDark: true,
    colors: {
      bg: '#061A16',
      surface: '#0B2620',
      surfaceAlt: '#10332B',
      surfaceDeep: '#081F1A',
      surfaceHover: '#164238',
      border: '#1B493E',
      accent: '#34D399',
      accentHover: '#6EE7B7',
      accentFg: '#051A14',
      text: '#F3FAF7',
      textSoft: '#C3DFD5',
      textMuted: '#9BC4B7',
    },
  },
  {
    id: 'obsidian-crimson',
    daySlot: 4,
    nameHi: 'क्रिमसन वेलवेट',
    nameEn: 'Crimson Velvet',
    subtitleHi: 'गहरा वाइन और कोरल',
    subtitleEn: 'Deep Wine & Rose Gold',
    isDark: true,
    colors: {
      bg: '#180B12',
      surface: '#24111B',
      surfaceAlt: '#2F1624',
      surfaceDeep: '#1E0E17',
      surfaceHover: '#3B1D2E',
      border: '#472237',
      accent: '#FB7185',
      accentHover: '#FDA4AF',
      accentFg: '#1A0810',
      text: '#FDF2F5',
      textSoft: '#E2C4CE',
      textMuted: '#CAA2B0',
    },
  },
  {
    id: 'deep-teal',
    daySlot: 5,
    nameHi: 'ओशनिक टील',
    nameEn: 'Oceanic Teal',
    subtitleHi: 'समुद्री नीला और सियान',
    subtitleEn: 'Abyssal Teal & Cyan',
    isDark: true,
    colors: {
      bg: '#06181F',
      surface: '#0B242E',
      surfaceAlt: '#11303D',
      surfaceDeep: '#081D25',
      surfaceHover: '#173E4E',
      border: '#1B495C',
      accent: '#22D3EE',
      accentHover: '#67E8F9',
      accentFg: '#06181F',
      text: '#F2FAFC',
      textSoft: '#C2DFE8',
      textMuted: '#9AC2CF',
    },
  },
  {
    id: 'slate-graphite',
    daySlot: 6,
    nameHi: 'ग्रेफाइट स्काई',
    nameEn: 'Graphite Sky',
    subtitleHi: 'स्लेट चारकोल और आकाश',
    subtitleEn: 'Cool Slate & Azure',
    isDark: true,
    colors: {
      bg: '#0F172A',
      surface: '#162035',
      surfaceAlt: '#1E293B',
      surfaceDeep: '#111A2D',
      surfaceHover: '#28354D',
      border: '#334155',
      accent: '#38BDF8',
      accentHover: '#7DD3FC',
      accentFg: '#0A1322',
      text: '#F8FAFC',
      textSoft: '#CBD5E1',
      textMuted: '#94A3B8',
    },
  },
  {
    id: 'plum-dusk',
    daySlot: 7,
    nameHi: 'एमेथिस्ट डस्क',
    nameEn: 'Amethyst Dusk',
    subtitleHi: 'गहरा बैंगनी और गुलाबी',
    subtitleEn: 'Plum Dusk & Blossom',
    isDark: true,
    colors: {
      bg: '#160D26',
      surface: '#201436',
      surfaceAlt: '#2B1B47',
      surfaceDeep: '#1A102C',
      surfaceHover: '#362359',
      border: '#402B66',
      accent: '#F472B6',
      accentHover: '#F9A8D4',
      accentFg: '#1A0B24',
      text: '#FAF5FF',
      textSoft: '#DDD0EE',
      textMuted: '#AF9BC9',
    },
  },
  {
    id: 'charcoal-bronze',
    daySlot: 8,
    nameHi: 'एस्प्रेसो ब्रॉन्ज़',
    nameEn: 'Espresso Bronze',
    subtitleHi: 'वॉर्म चारकोल और ताम्र',
    subtitleEn: 'Warm Charcoal & Amber',
    isDark: true,
    colors: {
      bg: '#16120E',
      surface: '#221C16',
      surfaceAlt: '#2E251D',
      surfaceDeep: '#1B1611',
      surfaceHover: '#3B2F25',
      border: '#47392D',
      accent: '#F59E0B',
      accentHover: '#FBBF24',
      accentFg: '#1A130B',
      text: '#FAF7F2',
      textSoft: '#DED3C5',
      textMuted: '#B0A08E',
    },
  },
  {
    id: 'crisp-daylight',
    daySlot: 9,
    nameHi: 'क्रिस्प डेलाइट',
    nameEn: 'Crisp Daylight',
    subtitleHi: 'उजला दिन और कोबाल्ट',
    subtitleEn: 'Clean White & Cobalt',
    isDark: false,
    colors: {
      bg: '#F1F5F9',
      surface: '#FFFFFF',
      surfaceAlt: '#E2E8F0',
      surfaceDeep: '#F8FAFC',
      surfaceHover: '#D6E0EC',
      border: '#CBD5E1',
      accent: '#1D4ED8',
      accentHover: '#1E40AF',
      accentFg: '#FFFFFF',
      text: '#0F172A',
      textSoft: '#334155',
      textMuted: '#475569',
    },
  },
  {
    id: 'warm-parchment',
    daySlot: 10,
    nameHi: 'वॉर्म पार्चमेंट',
    nameEn: 'Warm Parchment',
    subtitleHi: 'पुस्तकीय क्रीम और टेराकोटा',
    subtitleEn: 'Reading Cream & Copper',
    isDark: false,
    colors: {
      bg: '#F7F1E5',
      surface: '#FFFDF8',
      surfaceAlt: '#EDE3D2',
      surfaceDeep: '#FAF5EB',
      surfaceHover: '#E3D5C0',
      border: '#D9CBB5',
      accent: '#B45309',
      accentHover: '#92400E',
      accentFg: '#FFFFFF',
      text: '#1C1917',
      textSoft: '#44403C',
      textMuted: '#57534E',
    },
  },
  {
    id: 'sage-paper',
    daySlot: 11,
    nameHi: 'सैज पेपर',
    nameEn: 'Botanical Paper',
    subtitleHi: 'सौम्य हरा और वन',
    subtitleEn: 'Soft Sage & Forest',
    isDark: false,
    colors: {
      bg: '#EDF5F0',
      surface: '#FBFDFC',
      surfaceAlt: '#DCEBE2',
      surfaceDeep: '#F3F9F5',
      surfaceHover: '#CFE3D7',
      border: '#BDD6C7',
      accent: '#047857',
      accentHover: '#065F46',
      accentFg: '#FFFFFF',
      text: '#0E241C',
      textSoft: '#254539',
      textMuted: '#3E6254',
    },
  },
  {
    id: 'morning-sky',
    daySlot: 12,
    nameHi: 'मॉर्निंग स्काई',
    nameEn: 'Morning Sky',
    subtitleHi: 'प्रातःकालीन नीला और इंडिगो',
    subtitleEn: 'Soft Ice & Indigo',
    isDark: false,
    colors: {
      bg: '#ECF3FB',
      surface: '#FFFFFF',
      surfaceAlt: '#DCE8F7',
      surfaceDeep: '#F3F8FE',
      surfaceHover: '#CEDFF3',
      border: '#BFCFE6',
      accent: '#4338CA',
      accentHover: '#3730A3',
      accentFg: '#FFFFFF',
      text: '#0F172A',
      textSoft: '#313E59',
      textMuted: '#475569',
    },
  },
];

export const DEFAULT_THEME_ID: AppThemeId = 'pro-cobalt';

export const isValidThemeId = (value: unknown): value is AppThemeId => {
  return typeof value === 'string' && APP_THEMES.some((t) => t.id === value);
};

export const getThemeById = (id?: string | null): AppThemeDefinition => {
  return APP_THEMES.find((t) => t.id === id) || APP_THEMES[0];
};

export const getLocalDateKey = (date = new Date()): string => {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
};

export const getLocalDaysSinceEpoch = (date = new Date()): number => {
  return Math.floor(Date.UTC(date.getFullYear(), date.getMonth(), date.getDate()) / 86400000);
};

export const getDailyThemeIndex = (date = new Date(), offset = 0): number => {
  const count = APP_THEMES.length;
  const raw = (getLocalDaysSinceEpoch(date) + offset) % count;
  return (raw + count) % count;
};

export const getDailyTheme = (date = new Date(), offset = 0): AppThemeDefinition => {
  return APP_THEMES[getDailyThemeIndex(date, offset)];
};

export const applyThemeToDocument = (theme: AppThemeDefinition): void => {
  if (typeof document === 'undefined') return;
  const root = document.documentElement;

  root.dataset.theme = theme.id;
  if (theme.isDark) {
    root.classList.add('dark');
  } else {
    root.classList.remove('dark');
  }

  root.style.colorScheme = theme.isDark ? 'dark' : 'light';
  root.style.setProperty('--tm-bg', theme.colors.bg);
  root.style.setProperty('--tm-surface', theme.colors.surface);
  root.style.setProperty('--tm-surface-alt', theme.colors.surfaceAlt);
  root.style.setProperty('--tm-surface-deep', theme.colors.surfaceDeep);
  root.style.setProperty('--tm-surface-hover', theme.colors.surfaceHover);
  root.style.setProperty('--tm-border', theme.colors.border);
  root.style.setProperty('--tm-accent', theme.colors.accent);
  root.style.setProperty('--tm-accent-hover', theme.colors.accentHover);
  root.style.setProperty('--tm-accent-fg', theme.colors.accentFg);
  root.style.setProperty('--tm-text', theme.colors.text);
  root.style.setProperty('--tm-text-soft', theme.colors.textSoft);
  root.style.setProperty('--tm-text-muted', theme.colors.textMuted);

  const metaTheme = document.querySelector('meta[name="theme-color"]');
  if (metaTheme) {
    metaTheme.setAttribute('content', theme.id === 'pro-cobalt' ? '#1D4ED8' : theme.colors.bg);
  }
};

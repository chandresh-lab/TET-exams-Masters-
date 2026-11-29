import React, { useEffect, useRef, useState } from 'react';
import {
  X,
  Moon,
  Sun,
  CheckCircle,
  CalendarClock,
  RefreshCw,
  RotateCcw,
  Palette,
  Volume2,
  Square,
  Loader2,
  UserRound,
} from 'lucide-react';
import { useLanguage } from '../context/LanguageContext';
import { FontSize } from '../types';
import { AppThemeId } from '../themes';
import { DropdownOption, SelectDropdown } from './DropdownMenu';
import {
  loadTeacherStudioPrefs,
  saveTeacherStudioPrefs,
  TEACHER_PREFS_UPDATED_EVENT,
  TeacherStudioPrefs,
  TeacherVoiceGender,
} from '../utils/teacherStudioPrefs';
import { speakAsTeacher, stopTeacherVoicePlayback, unlockTeacherAudio } from '../utils/teacherVoicePlayer';

interface SettingsModalProps {
  isOpen: boolean;
  onClose: () => void;
}

export const SettingsModal: React.FC<SettingsModalProps> = ({ isOpen, onClose }) => {
  const {
    language,
    setLanguage,
    fontSize,
    setFontSize,
    themeMode,
    setThemeMode,
    selectTheme,
    dailyOffset,
    advanceDailyPreview,
    resetDailySchedule,
    activeTheme,
    todaysDailyTheme,
    allThemes,
    t,
  } = useLanguage();

  const [teacherPrefs, setTeacherPrefs] = useState<TeacherStudioPrefs>(() => loadTeacherStudioPrefs());
  const [previewLoading, setPreviewLoading] = useState(false);
  const [previewSpeaking, setPreviewSpeaking] = useState(false);
  const [previewError, setPreviewError] = useState<string | null>(null);
  const previewAbortRef = useRef<AbortController | null>(null);

  useEffect(() => {
    const onUpdated = (ev: Event) => {
      const detail = (ev as CustomEvent<TeacherStudioPrefs>).detail;
      setTeacherPrefs(detail ?? loadTeacherStudioPrefs());
    };
    window.addEventListener(TEACHER_PREFS_UPDATED_EVENT, onUpdated);
    return () => window.removeEventListener(TEACHER_PREFS_UPDATED_EVENT, onUpdated);
  }, []);

  useEffect(() => {
    if (isOpen) {
      setTeacherPrefs(loadTeacherStudioPrefs());
      setPreviewError(null);
    } else {
      previewAbortRef.current?.abort();
      stopTeacherVoicePlayback();
      setPreviewLoading(false);
      setPreviewSpeaking(false);
    }
  }, [isOpen]);

  useEffect(() => {
    return () => {
      previewAbortRef.current?.abort();
      stopTeacherVoicePlayback();
    };
  }, []);

  if (!isOpen) return null;

  const isDaily = themeMode === 'daily';

  const handleSelectTeacherVoice = (gender: TeacherVoiceGender) => {
    unlockTeacherAudio();
    previewAbortRef.current?.abort();
    stopTeacherVoicePlayback();
    setPreviewLoading(false);
    setPreviewSpeaking(false);
    setPreviewError(null);
    const updated = saveTeacherStudioPrefs({ voiceGender: gender });
    setTeacherPrefs(updated);
  };

  const handleToggleAutoSpeak = () => {
    const updated = saveTeacherStudioPrefs({ autoSpeakInQuiz: !teacherPrefs.autoSpeakInQuiz });
    setTeacherPrefs(updated);
  };

  const handlePreviewTeacherVoice = async () => {
    unlockTeacherAudio();
    if (previewSpeaking || previewLoading) {
      previewAbortRef.current?.abort();
      stopTeacherVoicePlayback();
      setPreviewLoading(false);
      setPreviewSpeaking(false);
      return;
    }
    previewAbortRef.current?.abort();
    const ac = new AbortController();
    previewAbortRef.current = ac;
    setPreviewError(null);
    setPreviewLoading(true);

    const sampleText =
      language === 'hi'
        ? teacherPrefs.voiceGender === 'male'
          ? 'नमस्ते विद्यार्थियों! मैं आपका एआई शिक्षक हूँ। आइए मिलकर आज के प्रश्नों का अभ्यास करें।'
          : 'नमस्ते विद्यार्थियों! मैं आपकी एआई शिक्षिका हूँ। आइए मिलकर आज के प्रश्नों का अभ्यास करें।'
        : teacherPrefs.voiceGender === 'male'
          ? 'Namaste students! I am your male AI teacher voice for quiz hints and concept videos.'
          : 'Namaste students! I am your female AI teacher voice for quiz hints and concept videos.';

    try {
      await speakAsTeacher({
        text: sampleText,
        voiceGender: teacherPrefs.voiceGender,
        language,
        signal: ac.signal,
        onStart: () => {
          setPreviewLoading(false);
          setPreviewSpeaking(true);
        },
        onEnd: () => {
          setPreviewLoading(false);
          setPreviewSpeaking(false);
        },
        onError: (msg) => {
          setPreviewError(msg);
        },
      });
    } catch {
      setPreviewLoading(false);
      setPreviewSpeaking(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 bg-black/75 backdrop-blur-sm flex items-center justify-center p-3 sm:p-5 overflow-y-auto"
      role="dialog"
      aria-modal="true"
      aria-labelledby="settings-modal-title"
    >
      <div className="bg-tm-surface border border-tm-border rounded-3xl max-w-2xl w-full p-5 sm:p-6 space-y-5 shadow-2xl relative my-auto max-h-[92vh] overflow-y-auto">
        {/* Header */}
        <div className="flex items-center justify-between border-b border-tm-border pb-3.5">
          <div>
            <h2 id="settings-modal-title" className="text-xl font-black text-tm-text">
              {t('settings')}
            </h2>
            <p className="text-xs text-tm-text-muted mt-0.5">
              {language === 'hi'
                ? 'भाषा, फ़ॉन्ट आकार और 12 दैनिक थीम्स नियंत्रित करें'
                : 'Customize language, reading size, and 12 daily study themes'}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label={language === 'hi' ? 'बंद करें' : 'Close settings'}
            className="p-2 text-tm-text-muted hover:text-tm-text rounded-xl bg-tm-bg border border-tm-border transition-colors"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* 1. Language & Font Size Dropdowns */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <SelectDropdown
            label={t('language')}
            value={language}
            options={[
              {
                value: 'hi',
                label: 'हिंदी (Hindi)',
                sublabel: 'द्विभाषी परीक्षा इंटरफ़ेस',
              },
              {
                value: 'en',
                label: 'English',
                sublabel: 'Bilingual Exam Interface',
              },
            ]}
            onChange={(nextLang) => setLanguage(nextLang)}
          />

          <SelectDropdown
            label={t('fontSize')}
            value={fontSize}
            options={[
              { value: 'normal', label: t('fontSizeNormal'), sublabel: '100% Standard' },
              { value: 'large', label: t('fontSizeLarge'), sublabel: '112% Comfortable' },
              { value: 'xl', label: t('fontSizeXl'), sublabel: '125% High Readability' },
            ]}
            onChange={(nextSize) => setFontSize(nextSize as FontSize)}
          />
        </div>

        {/* 1B. AI Teacher Voice Profile Selection */}
        <div className="space-y-3 border-t border-tm-border pt-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <Volume2 className="w-4 h-4 text-tm-accent shrink-0" />
              <span className="text-sm font-black text-tm-text">
                {language === 'hi' ? 'AI शिक्षक आवाज़ (Teacher Voice Profile)' : 'AI Teacher Voice Profile'}
              </span>
            </div>
            <button
              type="button"
              onClick={() => void handlePreviewTeacherVoice()}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-tm-bg hover:bg-tm-surface-alt border border-tm-border text-xs font-bold text-tm-text transition-colors"
            >
              {previewLoading ? (
                <Loader2 className="w-3.5 h-3.5 animate-spin text-tm-accent" />
              ) : previewSpeaking ? (
                <Square className="w-3.5 h-3.5 text-red-500" />
              ) : (
                <Volume2 className="w-3.5 h-3.5 text-tm-accent" />
              )}
              <span>
                {previewSpeaking
                  ? language === 'hi'
                    ? 'आवाज़ रोकें'
                    : 'Stop Sample'
                  : language === 'hi'
                    ? 'आवाज़ सुनें'
                    : 'Preview Voice'}
              </span>
            </button>
          </div>

          <p className="text-xs text-tm-text-muted leading-relaxed">
            {language === 'hi'
              ? 'क्विज़ शिक्षक संकेत, AI कक्षा वीडियो और लाइव वॉइस ट्यूटर के लिए पुरुष या महिला आवाज़ चुनें।'
              : 'Choose the male or female voice profile used for quiz hints, classroom videos, and live voice tutoring.'}
          </p>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3" role="radiogroup" aria-label={language === 'hi' ? 'AI शिक्षक आवाज़' : 'AI Teacher Voice Profile'}>
            {(
              [
                {
                  id: 'female' as const,
                  titleHi: 'महिला आवाज़ (Female)',
                  titleEn: 'Female Voice',
                  descHi: 'कोमल व स्पष्ट शिक्षण शैली · Kore Neural',
                  descEn: 'Warm, articulate clarity · Kore Neural',
                },
                {
                  id: 'male' as const,
                  titleHi: 'पुरुष आवाज़ (Male)',
                  titleEn: 'Male Voice',
                  descHi: 'संतुलित व गंभीर शिक्षण शैली · Charon Neural',
                  descEn: 'Calm, confident delivery · Charon Neural',
                },
              ] as const
            ).map((opt) => {
              const selected = teacherPrefs.voiceGender === opt.id;
              return (
                <button
                  key={opt.id}
                  type="button"
                  role="radio"
                  aria-checked={selected}
                  onClick={() => handleSelectTeacherVoice(opt.id)}
                  className={`text-left p-3.5 rounded-2xl border transition-all flex items-center justify-between gap-3 ${
                    selected
                      ? 'bg-tm-accent/10 border-tm-accent shadow-sm ring-1 ring-tm-accent/30'
                      : 'bg-tm-bg hover:bg-tm-surface-alt border-tm-border'
                  }`}
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <div
                      className={`w-9 h-9 rounded-xl flex items-center justify-center shrink-0 border ${
                        selected
                          ? 'bg-tm-accent text-tm-accent-fg border-tm-accent'
                          : 'bg-tm-surface-alt text-tm-text-muted border-tm-border'
                      }`}
                    >
                      <UserRound className="w-4 h-4" />
                    </div>
                    <div className="min-w-0">
                      <p className="text-sm font-black text-tm-text truncate">
                        {language === 'hi' ? opt.titleHi : opt.titleEn}
                      </p>
                      <p className="text-[11px] text-tm-text-muted truncate">
                        {language === 'hi' ? opt.descHi : opt.descEn}
                      </p>
                    </div>
                  </div>
                  <CheckCircle
                    className={`w-4 h-4 shrink-0 transition-opacity ${
                      selected ? 'text-tm-accent opacity-100' : 'opacity-20 text-tm-text-muted'
                    }`}
                  />
                </button>
              );
            })}
          </div>

          {/* Auto-speak quiz hints switch */}
          <div className="bg-tm-bg border border-tm-border rounded-2xl px-3.5 py-2.5 flex items-center justify-between gap-3">
            <div className="min-w-0">
              <p className="text-xs sm:text-sm font-bold text-tm-text">
                {language === 'hi' ? 'प्रश्न फ्लैग करने पर स्वतः आवाज़ सुनाएं' : 'Auto-speak audio hints in quiz'}
              </p>
              <p className="text-[11px] text-tm-text-muted">
                {language === 'hi'
                  ? 'फ्लैग या सेक्शन पूर्ण होने पर AI शिक्षक का ऑडियो अपने आप चलेगा'
                  : 'Automatically play instructional audio when flagging a question or finishing a section'}
              </p>
            </div>
            <button
              type="button"
              role="switch"
              aria-checked={teacherPrefs.autoSpeakInQuiz}
              onClick={handleToggleAutoSpeak}
              className={`relative inline-flex h-7 w-12 shrink-0 cursor-pointer items-center rounded-full border transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-tm-accent ${
                teacherPrefs.autoSpeakInQuiz
                  ? 'bg-tm-accent border-tm-accent'
                  : 'bg-tm-surface-alt border-tm-border'
              }`}
            >
              <span className="sr-only">
                {language === 'hi' ? 'प्रश्न फ्लैग करने पर स्वतः आवाज़ सुनाएं' : 'Auto-speak audio hints in quiz'}
              </span>
              <span
                className={`pointer-events-none inline-block h-5 w-5 transform rounded-full shadow transition-transform ${
                  teacherPrefs.autoSpeakInQuiz
                    ? 'translate-x-6 bg-tm-accent-fg'
                    : 'translate-x-1 bg-tm-text-muted'
                }`}
              />
            </button>
          </div>

          {previewError && (
            <p className="text-xs text-amber-600 dark:text-amber-400 font-semibold">{previewError}</p>
          )}
        </div>

        {/* 2. 12 Themes & Daily Rotation */}
        <div className="space-y-3.5 border-t border-tm-border pt-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <Palette className="w-4 h-4 text-tm-accent shrink-0" />
              <span className="text-sm font-black text-tm-text">{t('themesTitle')}</span>
            </div>
            <div className="flex items-center gap-2 text-xs text-tm-text-muted">
              <span>{language === 'hi' ? 'सक्रिय' : 'Active'}</span>
              <span aria-hidden="true">·</span>
              <span className="font-bold text-tm-accent">
                {language === 'hi' ? activeTheme.nameHi : activeTheme.nameEn}
              </span>
            </div>
          </div>

          {/* Daily Basis Auto-Rotation Control */}
          <div className="bg-tm-bg border border-tm-border rounded-2xl p-3.5 space-y-3">
            <div className="flex items-center justify-between gap-3">
              <div className="flex items-start gap-2.5 min-w-0">
                <div className="w-9 h-9 rounded-xl bg-tm-surface-alt border border-tm-border flex items-center justify-center shrink-0 text-tm-accent mt-0.5">
                  <CalendarClock className="w-4 h-4" />
                </div>
                <div className="min-w-0">
                  <p className="text-sm font-bold text-tm-text">
                    {t('dailyThemeToggle')}
                  </p>
                  <p className="text-xs text-tm-text-muted leading-relaxed">
                    {t('dailyThemeDesc')}
                  </p>
                </div>
              </div>

              <button
                type="button"
                role="switch"
                aria-checked={isDaily}
                onClick={() => setThemeMode(isDaily ? 'manual' : 'daily')}
                className={`relative inline-flex h-7 w-12 shrink-0 cursor-pointer items-center rounded-full border transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-tm-accent ${
                  isDaily
                    ? 'bg-tm-accent border-tm-accent'
                    : 'bg-tm-surface-alt border-tm-border'
                }`}
              >
                <span className="sr-only">{t('dailyThemeToggle')}</span>
                <span
                  className={`pointer-events-none inline-block h-5 w-5 transform rounded-full shadow transition-transform ${
                    isDaily
                      ? 'translate-x-6 bg-tm-accent-fg'
                      : 'translate-x-1 bg-tm-text-muted'
                  }`}
                />
              </button>
            </div>

            {/* Active Daily Status & Instant Preview Controls */}
            <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-tm-border text-xs">
              <div className="flex items-center gap-1.5 text-tm-text-soft">
                <span>{isDaily ? t('todaysDailyPick') : t('fixedThemeMode')}</span>
                <span aria-hidden="true">·</span>
                <span className="font-mono tabular-nums text-tm-accent font-bold">
                  {language === 'hi'
                    ? `दिन ${todaysDailyTheme.daySlot}/12 (${todaysDailyTheme.nameHi})`
                    : `Day ${todaysDailyTheme.daySlot}/12 (${todaysDailyTheme.nameEn})`}
                </span>
              </div>

              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={advanceDailyPreview}
                  className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg bg-tm-surface hover:bg-tm-surface-alt border border-tm-border text-tm-text font-semibold transition-colors whitespace-nowrap"
                >
                  <RefreshCw className="w-3.5 h-3.5 text-tm-accent" />
                  <span>{t('nextDayPreview')}</span>
                </button>
                {dailyOffset !== 0 && (
                  <button
                    type="button"
                    onClick={resetDailySchedule}
                    className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-tm-surface hover:bg-tm-surface-alt border border-tm-border text-tm-text-muted hover:text-tm-text font-semibold transition-colors whitespace-nowrap"
                  >
                    <RotateCcw className="w-3.5 h-3.5" />
                    <span>{language === 'hi' ? 'रीसेट' : 'Reset'}</span>
                  </button>
                )}
              </div>
            </div>
          </div>

          {/* Theme Selector Dropdown (12 Curated Themes with Color Swatches) */}
          <div className="space-y-3">
            <SelectDropdown
              label={language === 'hi' ? 'थीम चुनें (12 क्यूरेटेड थीम्स)' : 'Select Color Theme (12 Themes)'}
              labelIcon={<Palette className="w-3.5 h-3.5 text-tm-accent" />}
              value={activeTheme.id}
              searchable
              searchPlaceholder={language === 'hi' ? 'थीम खोजें...' : 'Search theme name...'}
              options={allThemes.map(
                (item): DropdownOption<AppThemeId> => ({
                  value: item.id,
                  label: language === 'hi' ? item.nameHi : item.nameEn,
                  sublabel: `${language === 'hi' ? `दिन ${item.daySlot}/12` : `Day ${item.daySlot}/12`} · ${
                    item.isDark
                      ? language === 'hi'
                        ? 'डार्क'
                        : 'Dark'
                      : language === 'hi'
                        ? 'लाइट'
                        : 'Light'
                  }`,
                  swatches: [item.colors.bg, item.colors.surfaceAlt, item.colors.accent],
                  icon: item.isDark ? (
                    <Moon className="w-3.5 h-3.5 text-tm-text-muted" />
                  ) : (
                    <Sun className="w-3.5 h-3.5 text-amber-500" />
                  ),
                })
              )}
              onChange={(themeId) => selectTheme(themeId)}
            />

            {/* Active Theme Swatch Preview Strip */}
            <div
              className="rounded-2xl border p-3.5 flex items-center justify-between gap-3"
              style={{
                backgroundColor: activeTheme.colors.bg,
                borderColor: activeTheme.colors.border,
                color: activeTheme.colors.text,
              }}
            >
              <div className="flex items-center gap-3 min-w-0">
                <div className="flex items-center gap-1 shrink-0">
                  <span
                    className="w-5 h-5 rounded-md border"
                    style={{
                      backgroundColor: activeTheme.colors.bg,
                      borderColor: activeTheme.colors.border,
                    }}
                    aria-hidden="true"
                  />
                  <span
                    className="w-5 h-5 rounded-md border"
                    style={{
                      backgroundColor: activeTheme.colors.surfaceAlt,
                      borderColor: activeTheme.colors.border,
                    }}
                    aria-hidden="true"
                  />
                  <span
                    className="w-5 h-5 rounded-md"
                    style={{ backgroundColor: activeTheme.colors.accent }}
                    aria-hidden="true"
                  />
                </div>
                <div className="min-w-0">
                  <p className="text-xs sm:text-sm font-black truncate">
                    {language === 'hi' ? activeTheme.nameHi : activeTheme.nameEn}
                  </p>
                  <p
                    className="text-[11px] truncate"
                    style={{ color: activeTheme.colors.textMuted }}
                  >
                    {language === 'hi' ? `दिन ${activeTheme.daySlot}/12` : `Day ${activeTheme.daySlot}/12`} ·{' '}
                    {activeTheme.isDark
                      ? language === 'hi'
                        ? 'डार्क थीम'
                        : 'Dark Theme'
                      : language === 'hi'
                        ? 'लाइट थीम'
                        : 'Light Theme'}
                  </p>
                </div>
              </div>

              <CheckCircle
                className="w-4 h-4 shrink-0"
                style={{ color: activeTheme.colors.accent }}
              />
            </div>
          </div>
        </div>

        {/* Save / Done CTA */}
        <button
          type="button"
          onClick={onClose}
          className="w-full py-3 bg-tm-accent hover:bg-tm-accent-hover text-tm-accent-fg font-black rounded-xl text-sm shadow-md transition-colors"
        >
          {language === 'hi' ? 'सेव करें और बंद करें (Save & Close)' : 'Save & Close'}
        </button>
      </div>
    </div>
  );
};

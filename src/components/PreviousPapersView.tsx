import React, { useMemo, useState } from 'react';
import { BookOpen, Calendar } from 'lucide-react';
import { ExamType, ExamFilter } from '../types';
import { useLanguage } from '../context/LanguageContext';
import { useAuth } from '../context/AuthContext';
import {
  AVAILABLE_EXAMS,
  EXAM_METADATA,
  EXAM_YEARS_BY_EXAM,
} from '../data/seedQuestions';
import { DropdownOption, SelectDropdown } from './DropdownMenu';
import { AaravBrandLogo } from './AaravBrandLogo';
import examArchiveImg from '../assets/images/exam_archive_desk_1795312690312.jpg';

interface PreviousPapersViewProps {
  onStartQuiz: (filter: ExamFilter, mode: 'practice' | 'mock') => void;
}

export const PreviousPapersView: React.FC<PreviousPapersViewProps> = ({ onStartQuiz }) => {
  const { language } = useLanguage();
  const { currentUser, isAuthorizedForTests } = useAuth();
  const [selectedExam, setSelectedExam] = useState<ExamType>('UPTET');
  const [selectedYearFilter, setSelectedYearFilter] = useState<string>('all');

  const meta = EXAM_METADATA[selectedExam];
  const years = useMemo(
    () => (EXAM_YEARS_BY_EXAM[selectedExam] || []).slice().reverse(),
    [selectedExam]
  );
  const visibleYears = useMemo(
    () =>
      selectedYearFilter === 'all'
        ? years
        : years.filter((yr) => String(yr) === selectedYearFilter),
    [years, selectedYearFilter]
  );
  const latestYear = years[0] || 2026;
  const mockDurationLabel = meta.durationMinutes >= 150 ? '2.5h Mock' : '2h Mock';

  const examOptions: DropdownOption<ExamType>[] = useMemo(
    () =>
      AVAILABLE_EXAMS.map((examId) => {
        const itemMeta = EXAM_METADATA[examId];
        return {
          value: examId,
          label: language === 'hi' ? itemMeta.titleHi : itemMeta.titleEn,
          sublabel: language === 'hi' ? itemMeta.subtitleHi : itemMeta.subtitleEn,
          badge: `${itemMeta.yearsLabel}`,
        };
      }),
    [language]
  );

  const yearFilterOptions: DropdownOption<string>[] = useMemo(
    () => [
      {
        value: 'all',
        label: language === 'hi' ? `सभी वर्ष (${years.length} सेट)` : `All Years (${years.length} Papers)`,
        sublabel: `${meta.yearsLabel} Archive`,
      },
      ...years.map((yr) => ({
        value: String(yr),
        label: `${meta.shortName} ${yr}`,
        badge: yr === 2026 ? (language === 'hi' ? 'नवीनतम' : 'Latest') : undefined,
      })),
    ],
    [years, meta, language]
  );

  return (
    <div className="max-w-5xl mx-auto space-y-6 pb-20">

      {/* Banner with Archive Desk Photograph */}
      <div className="bg-tm-surface p-6 sm:p-7 rounded-2xl border border-tm-border shadow-xl space-y-5">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-center">
          <div className="lg:col-span-7 space-y-2">
            <span className="text-xs font-black text-tm-accent tracking-widest uppercase">
              {language === 'hi' ? 'गत वर्षों के प्रश्न पत्र' : 'PREVIOUS YEARS PAPERS'}
            </span>
            <h1 className="text-2xl sm:text-3xl font-black text-tm-text text-balance">
              {meta.shortName} · {meta.yearsLabel} Papers
            </h1>
            <p className="text-xs sm:text-sm text-tm-text-soft">
              {language === 'hi'
                ? `${meta.subtitleHi} — व्याख्या सहित वर्षवार आधिकारिक प्रश्न पत्र हल करें।`
                : `${meta.subtitleEn} — Solve year-wise papers with instant bilingual explanations.`}
            </p>
            <p className="text-xs font-extrabold text-tm-accent tabular-nums pt-1">
              {years.length} Years · {years.length * meta.paperQuestionCount} Official Pattern Questions
            </p>
          </div>

          <div className="lg:col-span-5">
            <div className="relative aspect-[16/9] rounded-xl overflow-hidden border border-tm-border bg-slate-900 group">
              <img
                src={examArchiveImg}
                alt={`${meta.shortName} ${meta.yearsLabel} archive`}
                referrerPolicy="no-referrer"
                className="w-full h-full object-cover object-center group-hover:scale-[1.03] transition-transform duration-500"
              />
              <div className="absolute inset-0 bg-gradient-to-t from-slate-950/90 via-slate-950/35 to-transparent" />
              <div className="absolute inset-x-0 bottom-0 p-3 flex items-center gap-2">
                <span className="p-0.5 shrink-0">
                  <AaravBrandLogo variant="icon" className="w-7 h-7" />
                </span>
                <div className="min-w-0 leading-tight text-white">
                  <p className="text-xs font-extrabold truncate">
                    {meta.shortName} {latestYear} {language === 'hi' ? 'नवीनतम सेट' : 'Latest Archive'}
                  </p>
                  <p className="text-[10px] text-amber-300 font-semibold truncate">
                    {language === 'hi' ? 'व्याख्या सहित पूर्ण प्रश्न पत्र' : 'Solved Papers with Explanations'}
                  </p>
                </div>
              </div>
            </div>
          </div>
        </div>

        {/* Exam & Year Filter Dropdowns */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-2 border-t border-tm-border">
          <SelectDropdown<ExamType>
            label={language === 'hi' ? 'परीक्षा चुनें (Exam Track)' : 'Select Exam Track'}
            labelIcon={<BookOpen className="w-3.5 h-3.5 text-tm-accent" />}
            value={selectedExam}
            options={examOptions}
            onChange={(nextExam) => {
              setSelectedExam(nextExam);
              setSelectedYearFilter('all');
            }}
          />

          <SelectDropdown<string>
            label={language === 'hi' ? 'वर्ष फ़िल्टर करें (Filter by Year)' : 'Filter by Year'}
            labelIcon={<Calendar className="w-3.5 h-3.5 text-tm-accent" />}
            value={selectedYearFilter}
            options={yearFilterOptions}
            searchable
            searchPlaceholder={language === 'hi' ? 'वर्ष खोजें...' : 'Search year...'}
            onChange={setSelectedYearFilter}
          />
        </div>
      </div>

      {/* MANDATORY REGISTRATION & 2FA GATE NOTICE */}
      {!isAuthorizedForTests && (
        <div className="bg-tm-surface-alt border-2 border-amber-400 p-4 sm:p-5 rounded-2xl flex flex-col sm:flex-row items-center justify-between gap-3 shadow-lg">
          <div className="flex items-center gap-3">
            <span className="text-2xl">🔒</span>
            <div>
              <h2 className="text-sm font-black text-tm-text">
                {language === 'hi' ? 'गत वर्ष पेपर हल करने के लिए पंजीकरण व 2FA अनिवार्य' : 'Registration & 2FA Required for Previous Papers'}
              </h2>
              <p className="text-xs text-amber-700 dark:text-amber-300">
                {language === 'hi'
                  ? 'बिना पंजीकरण और 2FA सत्यापन के कोई भी पेपर शुरू नहीं किया जा सकता।'
                  : 'Candidate registration, login, and 2FA verification are mandatory before attempting papers.'}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={() => onStartQuiz({ exam: selectedExam, year: latestYear, paper: 'Paper 1', subject: 'all' }, 'practice')}
            className="w-full sm:w-auto px-5 py-2.5 bg-tm-accent text-tm-accent-fg font-black text-xs rounded-xl shrink-0 shadow-md whitespace-nowrap"
          >
            {!currentUser
              ? (language === 'hi' ? '👉 पहले पंजीकरण करें' : '👉 Register First')
              : (language === 'hi' ? '👉 2FA सत्यापित करें' : '👉 Verify 2FA')}
          </button>
        </div>
      )}

      {/* List of Years */}
      <div className="space-y-4">
        {visibleYears.map((year) => (
          <div
            key={`${selectedExam}-${year}`}
            className="bg-tm-surface p-5 rounded-2xl border border-tm-border hover:border-tm-border/90 space-y-4 shadow-md transition-all"
          >
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 border-b border-tm-border pb-3">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-xl bg-tm-accent text-tm-accent-fg font-black flex items-center justify-center text-base shrink-0">
                  {year.toString().slice(-2)}
                </div>
                <div>
                  <h2 className="text-lg font-black text-tm-text">
                    {meta.shortName} {year} Official Year Paper
                  </h2>
                  <p className="text-xs text-tm-text-muted">
                    {meta.paperQuestionCount} Questions · {meta.paperQuestionCount} Marks · Bilingual (Hindi & English)
                  </p>
                </div>
              </div>

              {year === 2026 && (
                <span className="bg-emerald-500/20 text-emerald-700 dark:text-emerald-400 border border-emerald-500/40 text-[10px] font-black uppercase px-2.5 py-0.5 rounded-full self-start sm:self-auto">
                  New Pattern
                </span>
              )}
            </div>

            {/* Two Action Panels: Paper 1 and Paper 2 */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">

              {/* Paper 1 / Track 1 */}
              <div className="bg-tm-bg p-4 rounded-xl border border-tm-border flex items-center justify-between gap-3">
                <div className="min-w-0">
                  <span className="text-[11px] text-tm-accent font-bold block">
                    {language === 'hi' ? meta.paper1TagHi : meta.paper1TagEn}
                  </span>
                  <h3 className="text-sm font-black text-tm-text truncate">
                    {language === 'hi' ? meta.paper1TitleHi : meta.paper1TitleEn}
                  </h3>
                  <p className="text-[11px] text-tm-text-muted line-clamp-1">
                    {language === 'hi' ? meta.paper1DescHi : meta.paper1DescEn}
                  </p>
                </div>

                <div className="flex items-center gap-1.5 shrink-0">
                  <button
                    onClick={() => onStartQuiz({ exam: selectedExam, year, paper: 'Paper 1', subject: 'all' }, 'practice')}
                    className="bg-tm-surface-alt hover:bg-tm-border text-tm-text text-xs font-bold px-3 py-2 rounded-lg border border-tm-border whitespace-nowrap"
                  >
                    Practice
                  </button>
                  <button
                    onClick={() => onStartQuiz({ exam: selectedExam, year, paper: 'Paper 1', subject: 'all' }, 'mock')}
                    className="bg-tm-accent hover:bg-tm-accent-hover text-tm-accent-fg text-xs font-black px-3 py-2 rounded-lg whitespace-nowrap"
                  >
                    {mockDurationLabel}
                  </button>
                </div>
              </div>

              {/* Paper 2 / Track 2 */}
              <div className="bg-tm-bg p-4 rounded-xl border border-tm-border flex items-center justify-between gap-3">
                <div className="min-w-0">
                  <span className="text-[11px] text-tm-accent font-bold block">
                    {language === 'hi' ? meta.paper2TagHi : meta.paper2TagEn}
                  </span>
                  <h3 className="text-sm font-black text-tm-text truncate">
                    {language === 'hi' ? meta.paper2TitleHi : meta.paper2TitleEn}
                  </h3>
                  <p className="text-[11px] text-tm-text-muted line-clamp-1">
                    {language === 'hi' ? meta.paper2DescHi : meta.paper2DescEn}
                  </p>
                </div>

                <div className="flex items-center gap-1.5 shrink-0">
                  <button
                    onClick={() => onStartQuiz({ exam: selectedExam, year, paper: 'Paper 2', subject: 'all' }, 'practice')}
                    className="bg-tm-surface-alt hover:bg-tm-border text-tm-text text-xs font-bold px-3 py-2 rounded-lg border border-tm-border whitespace-nowrap"
                  >
                    Practice
                  </button>
                  <button
                    onClick={() => onStartQuiz({ exam: selectedExam, year, paper: 'Paper 2', subject: 'all' }, 'mock')}
                    className="bg-tm-accent hover:bg-tm-accent-hover text-tm-accent-fg text-xs font-black px-3 py-2 rounded-lg whitespace-nowrap"
                  >
                    {mockDurationLabel}
                  </button>
                </div>
              </div>

            </div>

          </div>
        ))}
      </div>

    </div>
  );
};

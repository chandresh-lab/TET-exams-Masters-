import React, { useMemo, useState } from 'react';
import {
  ArrowRight,
  CheckCircle2,
  Eye,
  EyeOff,
  LockOpen,
  RotateCcw,
  Sparkles,
  XCircle,
} from 'lucide-react';
import { DEMO_QUESTIONS } from '../data/demoQuestions';
import { useLanguage } from '../context/LanguageContext';
import { Question } from '../types';

interface SampleDemoQuizProps {
  isAuthorizedForTests: boolean;
  onOpenAuth?: (mode: 'login' | 'register') => void;
  onNavigateExams: () => void;
}

export const SampleDemoQuiz: React.FC<SampleDemoQuizProps> = ({
  isAuthorizedForTests,
  onOpenAuth,
  onNavigateExams,
}) => {
  const { language } = useLanguage();

  const demoQuestions: Question[] = DEMO_QUESTIONS;

  const [activeIdx, setActiveIdx] = useState(0);
  const [selectedMap, setSelectedMap] = useState<Record<number, number>>({});
  const [showExplainMap, setShowExplainMap] = useState<Record<number, boolean>>({});
  const [showSummary, setShowSummary] = useState(false);

  const currentQuestion = demoQuestions[activeIdx];
  if (!currentQuestion) return null;

  const letters = ['A', 'B', 'C', 'D'];
  const chosenOption = selectedMap[activeIdx];
  const isAnswered = chosenOption !== undefined;
  const isExplainOpen = Boolean(showExplainMap[activeIdx]) || isAnswered;

  const attemptedCount = Object.keys(selectedMap).length;
  const correctCount = demoQuestions.reduce((acc, q, idx) => {
    return acc + (selectedMap[idx] === q.correctOptionIndex ? 1 : 0);
  }, 0);

  const handleReset = () => {
    setActiveIdx(0);
    setSelectedMap({});
    setShowExplainMap({});
    setShowSummary(false);
  };

  return (
    <section
      aria-labelledby="sample-demo-quiz-heading"
      className="bg-tm-surface border border-tm-border rounded-3xl p-5 sm:p-7 shadow-sm space-y-5"
    >
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-tm-border pb-4">
        <div className="space-y-1">
          <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-tm-accent">
            <Sparkles className="w-4 h-4 shrink-0" />
            <span>
              {language === 'hi'
                ? '5-प्रश्नों का लाइव डेमो'
                : '5-Question Live Demo'}
            </span>
          </div>
          <h2
            id="sample-demo-quiz-heading"
            className="text-xl sm:text-2xl font-extrabold text-tm-text tracking-tight"
          >
            {language === 'hi'
              ? 'द्विभाषी परीक्षा अभ्यास आज़माएं'
              : 'Try a Quick Bilingual Warmup'}
          </h2>
        </div>

        <div className="flex items-center gap-2.5 self-start sm:self-center">
          <span className="text-xs font-bold text-tm-text-muted tabular-nums">
            {language === 'hi'
              ? `प्रयास: ${attemptedCount}/5 · सही: ${correctCount}`
              : `Attempted: ${attemptedCount}/5 · Score: ${correctCount}`}
          </span>
          <button
            type="button"
            onClick={handleReset}
            className="px-3 py-1.5 rounded-xl bg-tm-bg hover:bg-tm-surface-alt border border-tm-border text-xs font-bold text-tm-text-soft inline-flex items-center gap-1.5 whitespace-nowrap"
          >
            <RotateCcw className="w-3.5 h-3.5 text-tm-accent" />
            <span>{language === 'hi' ? 'रीसेट' : 'Reset'}</span>
          </button>
        </div>
      </div>

      {/* Question Number Tabs */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2">
          {demoQuestions.map((q, idx) => {
            const ans = selectedMap[idx];
            const answered = ans !== undefined;
            const correct = answered && ans === q.correctOptionIndex;
            const active = !showSummary && idx === activeIdx;

            let btnStyle = 'bg-tm-bg border-tm-border text-tm-text-soft hover:border-tm-accent/60';
            if (active) {
              btnStyle = 'bg-tm-accent border-tm-accent text-tm-accent-fg shadow-sm';
            } else if (answered) {
              btnStyle = correct
                ? 'bg-emerald-500/15 border-emerald-500/50 text-emerald-700 dark:text-emerald-300'
                : 'bg-red-500/15 border-red-500/50 text-red-700 dark:text-red-300';
            }

            return (
              <button
                key={q.id}
                type="button"
                onClick={() => {
                  setShowSummary(false);
                  setActiveIdx(idx);
                }}
                className={`w-9 h-9 rounded-xl border text-xs font-extrabold tabular-nums transition-all ${btnStyle}`}
              >
                {idx + 1}
              </button>
            );
          })}
        </div>

        <span className="text-xs font-semibold text-tm-text-muted uppercase">
          {currentQuestion.exam} · {currentQuestion.subject.replace(/_/g, ' ')}
        </span>
      </div>

      {showSummary ? (
        <div className="bg-tm-bg border border-tm-border rounded-2xl p-6 text-center space-y-4">
          <p className="text-xs font-bold uppercase tracking-wider text-tm-accent">
            {language === 'hi' ? 'डेमो परिणाम सारांश' : 'Demo Warmup Summary'}
          </p>
          <p className="text-3xl font-black text-tm-text tabular-nums">
            {correctCount} / {demoQuestions.length}{' '}
            <span className="text-base font-bold text-tm-accent">
              ({Math.round((correctCount / demoQuestions.length) * 100)}%)
            </span>
          </p>
          <p className="text-xs sm:text-sm text-tm-text-soft max-w-xl mx-auto leading-relaxed">
            {isAuthorizedForTests
              ? language === 'hi'
                ? 'बहुत बढ़िया! अब 150 प्रश्नों का पूर्ण मॉक टेस्ट शुरू करें और अपना PDF स्कोर कार्ड प्राप्त करें।'
                : 'Great warmup! Launch a full 150-MCQ timed mock test to generate your verified PDF score card.'
              : language === 'hi'
                ? 'सभी 6,650+ द्विभाषी प्रश्नों, पिछले पेपर (2013–2026), बुकमार्क व PDF प्रमाण पत्र अनलॉक करने के लिए निःशुल्क OTP लॉगिन करें।'
                : 'Sign in with fast Mobile or Email OTP to unlock all 6,650+ bilingual MCQs, 2013–2026 past papers, and PDF score cards.'}
          </p>
          <div className="flex flex-wrap items-center justify-center gap-3 pt-1">
            {isAuthorizedForTests ? (
              <button
                type="button"
                onClick={onNavigateExams}
                className="px-6 py-3 bg-tm-accent hover:bg-tm-accent-hover text-tm-accent-fg font-bold text-sm rounded-xl inline-flex items-center gap-2 shadow-md whitespace-nowrap"
              >
                <span>{language === 'hi' ? 'पूर्ण मॉक टेस्ट शुरू करें' : 'Open Full Mock Tests'}</span>
                <ArrowRight className="w-4 h-4" />
              </button>
            ) : (
              <button
                type="button"
                onClick={() => onOpenAuth?.('register')}
                className="px-6 py-3 bg-tm-accent hover:bg-tm-accent-hover text-tm-accent-fg font-bold text-sm rounded-xl inline-flex items-center gap-2 shadow-md whitespace-nowrap"
              >
                <LockOpen className="w-4 h-4" />
                <span>
                  {language === 'hi' ? 'मुफ़्त OTP पंजीकरण करें' : 'Unlock All 6,650+ MCQs (Free OTP)'}
                </span>
              </button>
            )}
            <button
              type="button"
              onClick={handleReset}
              className="px-5 py-3 bg-tm-surface hover:bg-tm-surface-alt border border-tm-border text-tm-text font-bold text-sm rounded-xl whitespace-nowrap"
            >
              {language === 'hi' ? 'पुनः अभ्यास करें' : 'Retry Warmup'}
            </button>
          </div>
        </div>
      ) : (
        <div className="space-y-4">
          {/* Bilingual Question Stem */}
          <div className="bg-tm-bg border border-tm-border rounded-2xl p-4 sm:p-5 space-y-1.5">
            <p className="text-base sm:text-lg font-bold text-tm-text leading-snug">
              <span className="text-tm-accent tabular-nums mr-1.5">Q{activeIdx + 1}.</span>
              {currentQuestion.questionHi}
            </p>
            <p className="text-xs sm:text-sm text-tm-text-soft italic leading-snug">
              {currentQuestion.questionEn}
            </p>
          </div>

          {/* 4 Bilingual Options */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            {currentQuestion.optionsHi.map((optHi, optIdx) => {
              const optEn = currentQuestion.optionsEn[optIdx];
              const isSelected = chosenOption === optIdx;
              const isCorrect = optIdx === currentQuestion.correctOptionIndex;

              let optClass =
                'bg-tm-bg border-tm-border text-tm-text-soft hover:border-tm-accent/60';
              let badgeClass = 'bg-tm-surface-alt text-tm-text-soft';

              if (isAnswered) {
                if (isCorrect) {
                  optClass =
                    'bg-emerald-500/15 border-emerald-500 text-tm-text';
                  badgeClass = 'bg-emerald-600 text-white font-black';
                } else if (isSelected && !isCorrect) {
                  optClass = 'bg-red-500/15 border-red-500 text-tm-text';
                  badgeClass = 'bg-red-600 text-white font-black';
                }
              }

              return (
                <button
                  key={optIdx}
                  type="button"
                  onClick={() =>
                    setSelectedMap((prev) => ({
                      ...prev,
                      [activeIdx]: optIdx,
                    }))
                  }
                  className={`p-3.5 rounded-xl border text-left flex items-start gap-3 transition-all ${optClass}`}
                >
                  <span
                    className={`w-7 h-7 rounded-lg flex items-center justify-center text-xs font-bold shrink-0 mt-0.5 ${badgeClass}`}
                  >
                    {letters[optIdx]}
                  </span>
                  <div className="flex-1 min-w-0">
                    <p className="text-xs sm:text-sm font-bold leading-snug">{optHi}</p>
                    <p className="text-xs text-tm-text-muted leading-snug mt-0.5">{optEn}</p>
                  </div>
                  {isAnswered && isCorrect && (
                    <CheckCircle2 className="w-4 h-4 text-emerald-600 dark:text-emerald-400 shrink-0 mt-1" />
                  )}
                  {isAnswered && isSelected && !isCorrect && (
                    <XCircle className="w-4 h-4 text-red-600 dark:text-red-400 shrink-0 mt-1" />
                  )}
                </button>
              );
            })}
          </div>

          {/* Bilingual Explanation & Navigation */}
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pt-1">
            <button
              type="button"
              onClick={() =>
                setShowExplainMap((prev) => ({
                  ...prev,
                  [activeIdx]: !prev[activeIdx],
                }))
              }
              className="px-3.5 py-2 rounded-xl bg-tm-bg hover:bg-tm-surface-alt border border-tm-border text-xs font-bold text-tm-accent inline-flex items-center gap-1.5 self-start whitespace-nowrap"
            >
              {isExplainOpen ? <EyeOff className="w-3.5 h-3.5" /> : <Eye className="w-3.5 h-3.5" />}
              <span>
                {isExplainOpen
                  ? language === 'hi'
                    ? 'व्याख्या छुपाएं'
                    : 'Hide Explanation'
                  : language === 'hi'
                    ? 'व्याख्या देखें'
                    : 'See Explanation'}
              </span>
            </button>

            <div className="flex items-center gap-2 self-end sm:self-auto">
              <button
                type="button"
                disabled={activeIdx === 0}
                onClick={() => setActiveIdx((prev) => Math.max(0, prev - 1))}
                className="px-4 py-2 rounded-xl bg-tm-bg hover:bg-tm-surface-alt disabled:opacity-40 border border-tm-border text-xs font-bold text-tm-text"
              >
                {language === 'hi' ? 'पिछला' : 'Previous'}
              </button>
              {activeIdx < demoQuestions.length - 1 ? (
                <button
                  type="button"
                  onClick={() => setActiveIdx((prev) => prev + 1)}
                  className="px-4 py-2 rounded-xl bg-tm-accent hover:bg-tm-accent-hover text-tm-accent-fg text-xs font-bold inline-flex items-center gap-1.5"
                >
                  <span>{language === 'hi' ? 'अगला प्रश्न' : 'Next Question'}</span>
                  <ArrowRight className="w-3.5 h-3.5" />
                </button>
              ) : (
                <button
                  type="button"
                  onClick={() => setShowSummary(true)}
                  className="px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-bold inline-flex items-center gap-1.5"
                >
                  <span>{language === 'hi' ? 'डेमो परिणाम देखें' : 'View Demo Result'}</span>
                  <ArrowRight className="w-3.5 h-3.5" />
                </button>
              )}
            </div>
          </div>

          {isExplainOpen && (
            <div className="bg-tm-bg border border-tm-accent/40 rounded-2xl p-4 space-y-1.5 text-xs sm:text-sm">
              <p className="font-bold text-tm-accent">
                {language === 'hi'
                  ? `सही उत्तर: विकल्प ${letters[currentQuestion.correctOptionIndex]}`
                  : `Correct Answer: Option ${letters[currentQuestion.correctOptionIndex]}`}
              </p>
              {currentQuestion.explanationHi && (
                <p className="text-tm-text-soft leading-relaxed">{currentQuestion.explanationHi}</p>
              )}
              {currentQuestion.explanationEn && (
                <p className="text-tm-text-muted leading-relaxed pt-1 border-t border-tm-border/60">
                  {currentQuestion.explanationEn}
                </p>
              )}
            </div>
          )}
        </div>
      )}
    </section>
  );
};

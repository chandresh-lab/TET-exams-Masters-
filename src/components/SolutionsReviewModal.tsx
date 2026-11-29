import React from 'react';
import { X, CheckCircle, XCircle, BookOpen } from 'lucide-react';
import { Question, ScoreCard } from '../types';
import { useLanguage } from '../context/LanguageContext';

interface SolutionsReviewModalProps {
  scoreCard: ScoreCard;
  questions: Question[];
  onClose: () => void;
}

export const SolutionsReviewModal: React.FC<SolutionsReviewModalProps> = ({
  scoreCard,
  questions,
  onClose
}) => {
  const { t, language } = useLanguage();

  const resolvedQuestions = React.useMemo(() => {
    if (scoreCard.questionIds && scoreCard.questionIds.length > 0) {
      const byId = new Map<string, Question>();
      questions.forEach(q => byId.set(q.id, q));
      const matched = scoreCard.questionIds
        .map(id => byId.get(id))
        .filter((q): q is Question => Boolean(q));
      if (matched.length > 0) return matched;
    }
    const yearMatched = questions.filter(
      q => q.year === scoreCard.year && q.paper === scoreCard.paper
    );
    if (yearMatched.length > 0) {
      return yearMatched.slice(0, scoreCard.totalQuestions || 150);
    }
    return questions.slice(0, scoreCard.totalQuestions || 150);
  }, [questions, scoreCard]);

  return (
    <div className="fixed inset-0 z-50 bg-black/85 backdrop-blur-sm overflow-y-auto p-4 sm:p-6 flex items-center justify-center">
      <div className="bg-tm-bg border-2 border-tm-border rounded-3xl max-w-3xl w-full p-5 sm:p-7 space-y-6 shadow-2xl relative my-auto max-h-[90vh] flex flex-col">
        
        {/* Header */}
        <div className="flex items-center justify-between border-b border-tm-border pb-4 shrink-0">
          <div>
            <h2 className="text-xl sm:text-2xl font-black text-tm-text">
              {t('viewSolutions')}
            </h2>
            <p className="text-xs text-tm-accent font-bold">
              {scoreCard.exam} {scoreCard.year} · {scoreCard.paper} · {scoreCard.correct}/{scoreCard.totalQuestions} {t('correct')}
            </p>
          </div>
          <button
            onClick={onClose}
            className="p-2 text-tm-text-muted hover:text-tm-text rounded-xl bg-tm-surface border border-tm-border"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Scrollable Questions list */}
        <div className="overflow-y-auto space-y-6 pr-1 flex-1">
          {resolvedQuestions.map((q, idx) => {
            const userChoice = scoreCard.answers[idx];
            const isCorrect = userChoice === q.correctOptionIndex;
            const isAttempted = userChoice !== undefined;
            const letters = ['A', 'B', 'C', 'D'];

            return (
              <div 
                key={q.id || idx}
                className={`p-5 rounded-2xl border-2 space-y-4 ${
                  !isAttempted
                    ? 'bg-tm-surface border-tm-border'
                    : isCorrect
                    ? 'bg-tm-surface border-emerald-500/50'
                    : 'bg-tm-surface border-red-500/50'
                }`}
              >
                {/* Question Info Bar */}
                <div className="flex items-center justify-between text-xs font-bold">
                  <span className="text-tm-accent uppercase tracking-wider">
                    {t('questionNumber')} {idx + 1} · {q.subject.toUpperCase()}
                  </span>
                  <div>
                    {isCorrect ? (
                      <span className="inline-flex items-center gap-1 text-emerald-800 dark:text-emerald-300 font-bold bg-emerald-500/15 border border-emerald-500/35 px-2.5 py-1 rounded-lg">
                        <CheckCircle className="w-4 h-4" /> {t('correctAnswer')} (+1)
                      </span>
                    ) : isAttempted ? (
                      <span className="inline-flex items-center gap-1 text-red-800 dark:text-red-300 font-bold bg-red-500/15 border border-red-500/35 px-2.5 py-1 rounded-lg">
                        <XCircle className="w-4 h-4" /> {t('wrongAnswer')} (0)
                      </span>
                    ) : (
                      <span className="text-tm-text-muted font-medium bg-tm-surface-alt px-2.5 py-1 rounded-lg">
                        {t('notAttempted')}
                      </span>
                    )}
                  </div>
                </div>

                {/* Bilingual Statements */}
                <div className="space-y-1">
                  <h3 className="text-lg font-bold text-tm-text leading-relaxed">
                    {q.questionHi}
                  </h3>
                  <p className="text-sm text-tm-text-soft italic">
                    {q.questionEn}
                  </p>
                </div>

                {/* 4 Options list with highlighting */}
                <div className="space-y-2">
                  {q.optionsHi.map((optHi, optIdx) => {
                    const optEn = q.optionsEn[optIdx];
                    const isOptionCorrect = optIdx === q.correctOptionIndex;
                    const isOptionUserChoice = userChoice === optIdx;

                    let optStyle = 'bg-tm-surface-alt border-tm-border text-tm-text-soft';
                    if (isOptionCorrect) {
                      optStyle = 'bg-emerald-500/15 border-emerald-600 text-emerald-950 dark:text-emerald-50 font-bold';
                    } else if (isOptionUserChoice && !isOptionCorrect) {
                      optStyle = 'bg-red-500/15 border-red-600 text-red-950 dark:text-red-50';
                    }

                    return (
                      <div
                        key={optIdx}
                        className={`p-3.5 rounded-xl border flex items-start gap-3 text-sm ${optStyle}`}
                      >
                        <span className={`w-6 h-6 rounded-lg flex items-center justify-center font-bold text-xs shrink-0 ${
                          isOptionCorrect 
                            ? 'bg-emerald-600 text-white' 
                            : isOptionUserChoice 
                            ? 'bg-red-600 text-white' 
                            : 'bg-tm-border text-tm-text-soft'
                        }`}>
                          {letters[optIdx]}
                        </span>
                        <div className="flex-1">
                          <p className="leading-snug">{optHi}</p>
                          <p className="text-xs text-tm-text-muted leading-snug">{optEn}</p>
                        </div>
                        {isOptionCorrect && (
                          <span className="text-xs text-emerald-700 dark:text-emerald-400 font-bold shrink-0">
                            ✓ {language === 'hi' ? 'सही उत्तर' : 'Correct'}
                          </span>
                        )}
                        {isOptionUserChoice && !isOptionCorrect && (
                          <span className="text-xs text-red-600 dark:text-red-400 font-bold shrink-0">
                            ✕ {language === 'hi' ? 'आपका चयन' : 'Your Choice'}
                          </span>
                        )}
                      </div>
                    );
                  })}
                </div>

                {/* Detailed Bilingual Explanation */}
                <div className="bg-tm-bg p-4 rounded-xl border border-tm-accent/40 space-y-2 text-xs sm:text-sm">
                  <div className="flex items-center gap-1.5 text-tm-accent font-black uppercase">
                    <BookOpen className="w-4 h-4" />
                    <span>{language === 'hi' ? 'उत्तर व्याख्या (Explanation):' : 'Answer Explanation:'}</span>
                  </div>
                  <p className="text-tm-text leading-relaxed">
                    {q.explanationHi}
                  </p>
                  <p className="text-tm-text-soft leading-relaxed italic border-t border-tm-border pt-2">
                    {q.explanationEn}
                  </p>
                </div>

              </div>
            );
          })}
        </div>

        {/* Footer */}
        <div className="border-t border-tm-border pt-3 flex justify-end shrink-0">
          <button
            type="button"
            onClick={onClose}
            className="py-2.5 px-6 rounded-xl font-black bg-tm-accent text-tm-accent-fg hover:bg-tm-accent-hover active:scale-95 transition-all text-sm"
          >
            {language === 'hi' ? 'बंद करें (Close)' : 'Close'}
          </button>
        </div>

      </div>
    </div>
  );
};

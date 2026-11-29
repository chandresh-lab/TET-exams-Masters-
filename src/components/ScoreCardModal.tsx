import React, { useEffect } from 'react';
import { 
  Award, 
  Download, 
  Share2, 
  RotateCcw, 
  FileSearch, 
  CheckCircle, 
  XCircle, 
  X,
  Copy,
  Check
} from 'lucide-react';
import confetti from 'canvas-confetti';
import { ScoreCard, SubjectCode } from '../types';
import { useLanguage } from '../context/LanguageContext';
import { generateScoreCardPdf } from '../utils/pdfGenerator';
import { CircularAvatar } from './CircularAvatar';
import { AaravBrandLogo } from './AaravBrandLogo';
import { SocialShareBar } from './SocialShareBar';

const SUBJECT_LABELS: Record<SubjectCode, { hi: string; en: string }> = {
  cdp: { hi: 'बाल विकास (CDP)', en: 'Child Dev & Pedagogy' },
  hindi: { hi: 'हिंदी भाषा', en: 'Hindi Language' },
  english: { hi: 'अंग्रेजी भाषा', en: 'English Language' },
  maths: { hi: 'गणित', en: 'Mathematics' },
  evs: { hi: 'पर्यावरण (EVS)', en: 'Environmental Studies' },
  science: { hi: 'विज्ञान', en: 'Science' },
  social_science: { hi: 'सामाजिक विज्ञान', en: 'Social Studies' },
  sanskrit: { hi: 'संस्कृत', en: 'Sanskrit' },
  gk_ca: { hi: 'सामान्य ज्ञान / CA', en: 'GK & Current Affairs' },
  reasoning: { hi: 'तर्कशक्ति', en: 'Reasoning Ability' },
  computer_it: { hi: 'कंप्यूटर व सूचना तकनीक', en: 'Computer & IT' },
  teaching_skills: { hi: 'शिक्षण कौशल', en: 'Teaching Methodology' },
};

interface ScoreCardModalProps {
  scoreCard: ScoreCard;
  onClose: () => void;
  onRetry: () => void;
  onViewSolutions: () => void;
}

export const ScoreCardModal: React.FC<ScoreCardModalProps> = ({
  scoreCard,
  onClose,
  onRetry,
  onViewSolutions
}) => {
  const { t, language } = useLanguage();
  const [copiedSummary, setCopiedSummary] = React.useState(false);
  const isQualified = scoreCard.result === 'QUALIFIED';

  useEffect(() => {
    if (isQualified) {
      try {
        confetti({
          particleCount: 100,
          spread: 70,
          origin: { y: 0.6 }
        });
      } catch (e) {
        // Safe fallback
      }
    }
  }, [isQualified]);

  const handleDownloadPdf = async () => {
    try {
      await generateScoreCardPdf(scoreCard);
    } catch (err) {
      console.warn('jsPDF generation notice, falling back to print:', err);
      window.print();
    }
  };

  const shareSummaryText =
    `🎯 TET MASTER Score Card\n` +
    `👤 Candidate: ${scoreCard.candidateName}\n` +
    `📋 Exam: ${scoreCard.exam} ${scoreCard.year} (${scoreCard.paper})\n` +
    `🏆 Result: ${isQualified ? 'उत्तीर्ण / QUALIFIED ✅' : 'NOT QUALIFIED'}\n` +
    `📊 Marks: ${scoreCard.marks}/${scoreCard.totalQuestions} (${scoreCard.percentage}%)\n` +
    `📜 Certificate ID: ${scoreCard.certificateId}\n` +
    `Practice UPTET, CTET, Super TET & TGT/PGT on TET MASTER!`;

  const whatsappShareUrl = `https://api.whatsapp.com/send?text=${encodeURIComponent(shareSummaryText)}`;

  const handleCopySummary = async () => {
    try {
      await navigator.clipboard.writeText(shareSummaryText);
      setCopiedSummary(true);
      window.setTimeout(() => setCopiedSummary(false), 2500);
    } catch {
      // Fallback ignored cleanly
    }
  };

  return (
    <div className="fixed inset-0 z-50 bg-black/85 backdrop-blur-sm overflow-y-auto p-4 sm:p-6 flex items-center justify-center">
      <div className="bg-tm-bg border-2 border-tm-accent rounded-3xl max-w-2xl w-full p-5 sm:p-8 space-y-6 shadow-2xl relative my-auto animate-in zoom-in-95">
        
        {/* Close Button */}
        <button
          onClick={onClose}
          className="no-print absolute top-4 right-4 text-tm-text-muted hover:text-tm-text p-2 rounded-xl bg-tm-surface border border-tm-border"
        >
          <X className="w-5 h-5" />
        </button>

        {/* Printable Score Card / Certificate Container */}
        <div className="score-card-sheet bg-gradient-to-b from-tm-surface to-tm-surface border-4 border-double border-tm-accent rounded-2xl p-6 sm:p-8 text-center space-y-6 shadow-inner relative overflow-hidden">
          
          {/* Subtle Watermark seal */}
          <div className="absolute inset-0 flex items-center justify-center opacity-5 pointer-events-none select-none">
            <Award className="w-80 h-80 text-tm-accent" />
          </div>

          {/* Certificate Header */}
          <div className="border-b-2 border-tm-accent/40 pb-5 space-y-2 relative">
            <div className="flex items-center justify-center p-1">
              <AaravBrandLogo variant="icon" className="w-14 h-14 sm:w-16 sm:h-16 shadow-lg" />
            </div>

            <h2 className="text-2xl sm:text-3xl font-black text-tm-text tracking-tight uppercase">
              TET MASTER
            </h2>
            <p className="text-xs sm:text-sm font-bold text-tm-accent uppercase tracking-wider">
              {t('scoreCardTitle')}
            </p>
            <p className="text-[11px] text-tm-text-muted font-mono">
              {t('certificateId')}: <span className="text-tm-accent font-bold">{scoreCard.certificateId}</span>
            </p>
          </div>

          {/* Candidate Details & Photo */}
          <div className="flex flex-col sm:flex-row items-center justify-center gap-4 bg-tm-bg/80 p-4 rounded-xl border border-tm-border">
            <CircularAvatar
              src={scoreCard.photoUrl}
              alt={scoreCard.candidateName}
              fallbackText={scoreCard.candidateName}
              size="lg"
              ringTone="accent"
            />
            <div className="text-center sm:text-left space-y-1">
              <span className="text-xs text-tm-text-muted font-semibold">{t('candidateName')}:</span>
              <h3 className="text-xl sm:text-2xl font-black text-tm-text">
                {scoreCard.candidateName}
              </h3>
              <p className="text-xs sm:text-sm font-bold text-tm-accent">
                {scoreCard.exam} {scoreCard.year} · {scoreCard.paper}
              </p>
            </div>
          </div>

          {/* RESULT BADGE: QUALIFIED / NOT QUALIFIED */}
          <div className="py-2">
            <div className={`inline-flex items-center gap-2.5 px-6 py-3 rounded-2xl border-2 text-lg sm:text-xl font-black shadow-lg ${
              isQualified
                ? 'bg-emerald-500/15 border-emerald-600 text-emerald-800 dark:text-emerald-200'
                : 'bg-red-500/15 border-red-600 text-red-800 dark:text-red-200'
            }`}>
              {isQualified ? (
                <CheckCircle className="w-7 h-7 text-emerald-700 dark:text-emerald-400" />
              ) : (
                <XCircle className="w-7 h-7 text-red-600 dark:text-red-400" />
              )}
              <span>
                {isQualified ? t('qualified') : t('notQualified')}
              </span>
            </div>

            <p className="text-xs sm:text-sm text-tm-text-soft mt-2 max-w-md mx-auto">
              {isQualified ? t('qualifiedMsg') : t('notQualifiedMsg')}
            </p>
          </div>

          {/* METRICS GRID */}
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-center">
            
            <div className="bg-tm-bg p-3 rounded-xl border border-tm-border">
              <span className="text-[11px] text-tm-text-muted font-medium block">
                {t('totalQuestions')}
              </span>
              <span className="text-xl font-black text-tm-text">
                {scoreCard.totalQuestions}
              </span>
            </div>

            <div className="bg-tm-bg p-3 rounded-xl border border-tm-border">
              <span className="text-[11px] text-tm-text-muted font-medium block">
                {t('attempted')}
              </span>
              <span className="text-xl font-black text-sky-700 dark:text-sky-400">
                {scoreCard.attempted}
              </span>
            </div>

            <div className="bg-tm-bg p-3 rounded-xl border border-emerald-500/40">
              <span className="text-[11px] text-emerald-700 dark:text-emerald-400 font-medium block">
                {t('correct')}
              </span>
              <span className="text-xl font-black text-emerald-700 dark:text-emerald-400">
                {scoreCard.correct}
              </span>
            </div>

            <div className="bg-tm-bg p-3 rounded-xl border border-red-500/40">
              <span className="text-[11px] text-red-600 dark:text-red-400 font-medium block">
                {t('wrong')}
              </span>
              <span className="text-xl font-black text-red-600 dark:text-red-400">
                {scoreCard.wrong}
              </span>
            </div>

          </div>

          {/* MARKS & PERCENTAGE HIGHLIGHT */}
          <div className="bg-gradient-to-r from-tm-surface-alt to-tm-surface p-4 rounded-xl border border-tm-accent/40 flex items-center justify-around">
            <div>
              <span className="text-xs text-tm-text-muted block font-semibold">{t('marks')}</span>
              <span className="text-2xl sm:text-3xl font-black text-tm-text">
                {scoreCard.marks} <span className="text-sm text-tm-text-muted">/ {scoreCard.totalQuestions}</span>
              </span>
            </div>

            <div className="h-10 w-px bg-tm-border" />

            <div>
              <span className="text-xs text-tm-text-muted block font-semibold">{t('percentage')}</span>
              <span className="text-2xl sm:text-3xl font-black text-tm-accent">
                {scoreCard.percentage}%
              </span>
            </div>
          </div>

          {/* SUBJECT-WISE PERFORMANCE BREAKDOWN */}
          {scoreCard.subjectBreakdown && scoreCard.subjectBreakdown.length > 0 && (
            <div className="bg-tm-bg/90 p-4 rounded-xl border border-tm-border text-left space-y-3">
              <div className="flex items-center justify-between gap-2 border-b border-tm-border pb-2">
                <h4 className="text-xs font-black uppercase tracking-wider text-tm-accent">
                  {language === 'hi' ? 'विषयवार अंक विश्लेषण' : 'Subject-wise Performance Breakdown'}
                </h4>
                <span className="text-[11px] font-semibold text-tm-text-muted tabular-nums">
                  {scoreCard.subjectBreakdown.length}{' '}
                  {language === 'hi' ? 'विषय' : scoreCard.subjectBreakdown.length === 1 ? 'Subject' : 'Subjects'}
                </span>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                {scoreCard.subjectBreakdown.map((item) => {
                  const pct = Math.max(0, Math.min(100, item.total > 0 ? Math.round((item.correct / item.total) * 100) : 0));
                  const barColor =
                    pct >= 60
                      ? 'bg-emerald-500'
                      : pct >= 40
                      ? 'bg-amber-500'
                      : 'bg-red-500';
                  const textColor =
                    pct >= 60
                      ? 'text-emerald-700 dark:text-emerald-400'
                      : pct >= 40
                      ? 'text-amber-700 dark:text-amber-400'
                      : 'text-red-600 dark:text-red-400';
                  const label = SUBJECT_LABELS[item.subject]
                    ? SUBJECT_LABELS[item.subject][language]
                    : item.subject.replace(/_/g, ' ').toUpperCase();

                  return (
                    <div
                      key={item.subject}
                      className="bg-tm-surface p-2.5 rounded-lg border border-tm-border/80 space-y-1.5"
                    >
                      <div className="flex items-center justify-between gap-2 text-xs">
                        <span className="font-bold text-tm-text truncate">{label}</span>
                        <span className={`font-black tabular-nums shrink-0 ${textColor}`}>
                          {item.correct}/{item.total} ({pct}%)
                        </span>
                      </div>
                      <div className="h-1.5 w-full rounded-full bg-tm-bg overflow-hidden">
                        <div
                          className={`h-full rounded-full transition-all ${barColor}`}
                          style={{ width: `${pct}%` }}
                        />
                      </div>
                      <div className="flex items-center justify-between text-[10px] text-tm-text-muted tabular-nums">
                        <span>
                          {language === 'hi' ? 'प्रयास' : 'Attempted'}: {item.attempted}/{item.total}
                        </span>
                        <span>
                          {language === 'hi' ? 'सटीकता' : 'Accuracy'}: {item.accuracy}%
                        </span>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          <div className="text-[11px] text-tm-text-muted border-t border-tm-border pt-4 flex flex-col sm:flex-row items-center justify-between gap-1">
            <span>Date: {new Date(scoreCard.completedAt).toLocaleDateString()}</span>
            <span>Verified by TET MASTER Examination Council</span>
          </div>

        </div>

        {/* 4 MANDATORY BUTTONS: DOWNLOAD PDF, SHARE ON WHATSAPP, RETRY TEST, VIEW SOLUTIONS */}
        <div className="no-print grid grid-cols-1 sm:grid-cols-2 gap-3 pt-2">
          
          {/* Download Score Card PDF */}
          <button
            type="button"
            onClick={handleDownloadPdf}
            className="min-h-[50px] py-3 px-4 bg-tm-accent hover:bg-tm-accent-hover text-tm-accent-fg font-black text-sm rounded-xl flex items-center justify-center gap-2 shadow-lg shadow-tm-accent/20 active:scale-95 transition-all"
          >
            <Download className="w-5 h-5" />
            <span>{t('downloadPdf')}</span>
          </button>

          {/* Share on WhatsApp */}
          <a
            href={whatsappShareUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="min-h-[50px] py-3 px-4 bg-emerald-600 hover:bg-emerald-500 text-white font-black text-sm rounded-xl flex items-center justify-center gap-2 shadow-lg shadow-emerald-600/20 active:scale-95 transition-all"
          >
            <Share2 className="w-5 h-5" />
            <span>{t('shareWhatsapp')}</span>
          </a>

          {/* View Solutions */}
          <button
            type="button"
            onClick={onViewSolutions}
            className="min-h-[50px] py-3 px-4 bg-tm-surface-alt hover:bg-tm-border text-tm-text border border-tm-border font-bold text-sm rounded-xl flex items-center justify-center gap-2 active:scale-95 transition-all"
          >
            <FileSearch className="w-5 h-5 text-tm-accent" />
            <span>{t('viewSolutions')}</span>
          </button>

          {/* Retry Test */}
          <button
            type="button"
            onClick={onRetry}
            className="min-h-[50px] py-3 px-4 bg-tm-surface hover:bg-tm-surface-alt text-tm-text-soft border border-tm-border font-bold text-sm rounded-xl flex items-center justify-center gap-2 active:scale-95 transition-all"
          >
            <RotateCcw className="w-5 h-5 text-amber-700 dark:text-amber-400" />
            <span>{t('retryTest')}</span>
          </button>

          {/* Copy Share Summary */}
          <button
            type="button"
            onClick={() => void handleCopySummary()}
            className="sm:col-span-2 min-h-[44px] py-2.5 px-4 bg-tm-bg hover:bg-tm-surface-alt text-tm-text-soft border border-tm-border font-bold text-xs sm:text-sm rounded-xl flex items-center justify-center gap-2 transition-all"
          >
            {copiedSummary ? <Check className="w-4 h-4 text-emerald-500" /> : <Copy className="w-4 h-4 text-tm-accent" />}
            <span>
              {copiedSummary
                ? (language === 'hi' ? 'परिणाम कॉपी हो गया!' : 'Score Summary Copied!')
                : (language === 'hi' ? 'स्कोर सारांश कॉपी करें' : 'Copy Score Summary')}
            </span>
          </button>

        </div>

        {/* Multi-Platform Social Share Bar */}
        <div className="no-print">
          <SocialShareBar
            title={`TET MASTER Score Card – ${scoreCard.exam} ${scoreCard.year}`}
            summaryText={shareSummaryText}
            path="/"
            campaign="score_card_share"
            hashtags={[scoreCard.exam.replace(/\s+/g, ''), 'TETMaster', 'TeacherExamIndia']}
            hideWhatsapp
          />
        </div>

      </div>
    </div>
  );
};

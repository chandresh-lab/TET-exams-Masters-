import React, { useState, useEffect, useRef } from 'react';
import { 
  CheckCircle, 
  XCircle, 
  HelpCircle, 
  ChevronLeft, 
  ChevronRight, 
  Timer, 
  Bookmark, 
  RotateCcw, 
  Send, 
  BookOpen,
  Eye,
  EyeOff,
  AlertCircle,
  Flag,
  LogOut,
  MoreHorizontal,
  Mic,
  MicOff,
  PlayCircle,
  Save,
  Trash2,
  Sparkles,
} from 'lucide-react';
import { QuizTeacherOverlay, TeacherOverlayFeedback } from './QuizTeacherOverlay';
import { fetchJsonWithRetry } from '../utils/aiRetry';
import { loadTeacherStudioPrefs } from '../utils/teacherStudioPrefs';
import { unlockTeacherAudio } from '../utils/teacherVoicePlayer';
import { Question, ExamFilter, ScoreCard, SubjectCode, SubjectScoreBreakdown } from '../types';
import { useLanguage } from '../context/LanguageContext';
import { useAuth } from '../context/AuthContext';
import { saveScoreCard, logTelemetry, getUserBookmarks, saveQuestionBookmark, removeQuestionBookmark } from '../firebase/db';
import { recordMistakeQuestions } from '../utils/mistakeBank';
import { CLOUD_UPDATED_EVENT } from '../utils/cloudSync';
import { inferQuestionDifficulty } from '../utils/questionDifficulty';
import { ActionDropdown, ActionDropdownItem, SelectDropdown } from './DropdownMenu';
import {
  useQuizProgress,
  buildQuizSessionKey,
  getSavedQuizSession,
} from '../hooks/useQuizProgress';
import confetti from 'canvas-confetti';

interface QuizPlayerProps {
  questions: Question[];
  filter: ExamFilter;
  mode: 'practice' | 'mock';
  autoResume?: boolean;
  onFinishQuiz: (scoreCard: ScoreCard) => void;
  onExit: () => void;
}

interface ISpeechRecognitionAlternative {
  transcript: string;
  confidence: number;
}

interface ISpeechRecognitionResult {
  isFinal: boolean;
  length: number;
  [index: number]: ISpeechRecognitionAlternative;
}

interface ISpeechRecognitionResultList {
  length: number;
  [index: number]: ISpeechRecognitionResult;
}

interface ISpeechRecognitionEvent {
  resultIndex: number;
  results: ISpeechRecognitionResultList;
}

interface ISpeechRecognitionErrorEvent {
  error: string;
  message?: string;
}

interface ISpeechRecognition {
  lang: string;
  continuous: boolean;
  interimResults: boolean;
  maxAlternatives: number;
  onresult: ((event: ISpeechRecognitionEvent) => void) | null;
  onerror: ((event: ISpeechRecognitionErrorEvent) => void) | null;
  onend: (() => void) | null;
  start: () => void;
  stop: () => void;
  abort: () => void;
}

type SpeechRecognitionCtor = new () => ISpeechRecognition;

type VoiceQuizCommand =
  | { type: 'option'; index: 0 | 1 | 2 | 3 }
  | { type: 'next' | 'prev' | 'clear' | 'review' | 'bookmark' | 'explain' | 'submit' };

const getSpeechRecognitionCtor = (): SpeechRecognitionCtor | null => {
  if (typeof window === 'undefined') return null;
  const w = window as unknown as {
    SpeechRecognition?: SpeechRecognitionCtor;
    webkitSpeechRecognition?: SpeechRecognitionCtor;
  };
  return w.SpeechRecognition || w.webkitSpeechRecognition || null;
};

const parseVoiceQuizCommand = (rawTranscript: string): VoiceQuizCommand | null => {
  const cleaned = rawTranscript
    .toLowerCase()
    .replace(/[.,!?;:"'()[\]।|/\\-]+/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();

  if (!cleaned) return null;

  // Navigation & action commands first (checked before single-letter option matching)
  if (
    /\b(next question|next|skip|forward)\b/.test(cleaned) ||
    /(अगला प्रश्न|अगला|आगे बढ़ें|आगे)/.test(cleaned)
  ) {
    return { type: 'next' };
  }

  if (
    /\b(previous question|previous|prev|go back|back)\b/.test(cleaned) ||
    /(पिछला प्रश्न|पिछला|वापस|पीछे)/.test(cleaned)
  ) {
    return { type: 'prev' };
  }

  if (
    /\b(submit test|submit quiz|submit|finish test|finish)\b/.test(cleaned) ||
    /(टेस्ट जमा|जमा करें|सबमिट करें|सबमिट)/.test(cleaned)
  ) {
    return { type: 'submit' };
  }

  if (
    /\b(clear response|clear answer|clear|reset answer|unselect)\b/.test(cleaned) ||
    /(उत्तर हटाएं|हटाएं|साफ करें|मिटाएं)/.test(cleaned)
  ) {
    return { type: 'clear' };
  }

  if (
    /\b(flag question|flag|mark for review|mark review|unmark|unflag|review)\b/.test(cleaned) ||
    /(फ़्लैग|समीक्षा के लिए|समीक्षा)/.test(cleaned)
  ) {
    return { type: 'review' };
  }

  if (/\b(bookmark|save question)\b/.test(cleaned) || /(बुकमार्क)/.test(cleaned)) {
    return { type: 'bookmark' };
  }

  if (
    /\b(explanation|explain|show explanation|hide explanation)\b/.test(cleaned) ||
    /(व्याख्या दिखाएं|व्याख्या|विवरण)/.test(cleaned)
  ) {
    return { type: 'explain' };
  }

  // Option A (0)
  if (
    /\b(option a|select a|choose a|answer a|option 1|option one|first option|first)\b/.test(cleaned) ||
    /^(a|ay|1|one)$/.test(cleaned) ||
    /(विकल्प ए|विकल्प अ|विकल्प 1|विकल्प एक|पहला विकल्प|पहला)/.test(cleaned) ||
    /^(ए|अ|एक)$/.test(cleaned)
  ) {
    return { type: 'option', index: 0 };
  }

  // Option B (1)
  if (
    /\b(option b|select b|choose b|answer b|option 2|option two|second option|second)\b/.test(cleaned) ||
    /^(b|be|bee|2|two)$/.test(cleaned) ||
    /(विकल्प बी|विकल्प ब|विकल्प 2|विकल्प दो|दूसरा विकल्प|दूसरा)/.test(cleaned) ||
    /^(बी|ब|दो)$/.test(cleaned)
  ) {
    return { type: 'option', index: 1 };
  }

  // Option C (2)
  if (
    /\b(option c|select c|choose c|answer c|option 3|option three|third option|third)\b/.test(cleaned) ||
    /^(c|see|sea|3|three)$/.test(cleaned) ||
    /(विकल्प सी|विकल्प स|विकल्प 3|विकल्प तीन|तीसरा विकल्प|तीसरा)/.test(cleaned) ||
    /^(सी|स|तीन)$/.test(cleaned)
  ) {
    return { type: 'option', index: 2 };
  }

  // Option D (3)
  if (
    /\b(option d|select d|choose d|answer d|option 4|option four|fourth option|fourth)\b/.test(cleaned) ||
    /^(d|dee|4|four)$/.test(cleaned) ||
    /(विकल्प डी|विकल्प द|विकल्प 4|विकल्प चार|चौथा विकल्प|चौथा)/.test(cleaned) ||
    /^(डी|द|चार)$/.test(cleaned)
  ) {
    return { type: 'option', index: 3 };
  }

  return null;
};

export const QuizPlayer: React.FC<QuizPlayerProps> = ({
  questions,
  filter,
  mode,
  autoResume = false,
  onFinishQuiz,
  onExit
}) => {
  const { t, language } = useLanguage();
  const { currentUser } = useAuth();

  const activeUid = currentUser?.uid || 'guest-user';
  const defaultSeconds =
    questions.length >= 140
      ? 150 * 60
      : questions.length >= 120
      ? 120 * 60
      : Math.max(20, questions.length) * 60;

  const initialResumeSnapshot = useRef(
    autoResume ? getSavedQuizSession(buildQuizSessionKey(activeUid, filter, mode)) : null
  );

  const [currentIndex, setCurrentIndex] = useState<number>(() => {
    const snap = initialResumeSnapshot.current;
    if (!snap) return 0;
    return Math.min(Math.max(0, snap.currentIndex || 0), Math.max(0, questions.length - 1));
  });
  const [userAnswers, setUserAnswers] = useState<Record<number, number>>(
    () => initialResumeSnapshot.current?.userAnswers || {}
  );
  const answersRef = useRef<Record<number, number>>(
    initialResumeSnapshot.current?.userAnswers || {}
  );
  const [markedForReview, setMarkedForReview] = useState<Record<number, boolean>>(
    () => initialResumeSnapshot.current?.markedForReview || {}
  );
  const [showExplanation, setShowExplanation] = useState<Record<number, boolean>>(
    () => initialResumeSnapshot.current?.showExplanation || {}
  );
  const [showPalette, setShowPalette] = useState(false);
  const [paletteFilter, setPaletteFilter] = useState<'all' | 'flagged'>('all');
  const [showConfirmSubmit, setShowConfirmSubmit] = useState(false);
  const [bookmarkedIds, setBookmarkedIds] = useState<Set<string>>(new Set());
  const [bookmarkFeedback, setBookmarkFeedback] = useState<string | null>(null);
  const bookmarkFeedbackTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const [wasAutoResumed, setWasAutoResumed] = useState<boolean>(() => Boolean(initialResumeSnapshot.current));
  const [canAutoSave, setCanAutoSave] = useState<boolean>(() => {
    if (autoResume) return true;
    const existing = getSavedQuizSession(buildQuizSessionKey(activeUid, filter, mode));
    return !existing;
  });

  // AI Cartoon Teacher Animation Overlay State
  const [teacherOverlayOpen, setTeacherOverlayOpen] = useState(false);
  const [teacherOverlayMinimized, setTeacherOverlayMinimized] = useState(false);
  const [teacherTrigger, setTeacherTrigger] = useState<'flag' | 'section_complete' | 'hint'>('flag');
  const [teacherSectionLabel, setTeacherSectionLabel] = useState<string>('');
  const [teacherLoading, setTeacherLoading] = useState(false);
  const [teacherError, setTeacherError] = useState<string | null>(null);
  const [teacherFeedback, setTeacherFeedback] = useState<TeacherOverlayFeedback | null>(null);
  const [lastTeacherPayload, setLastTeacherPayload] = useState<{
    trigger: 'flag' | 'section_complete' | 'hint';
    qIdx: number;
    sectionInfo?: {
      sectionName: string;
      totalInSection: number;
      attemptedInSection: number;
      flaggedInSection: number;
      correctInSection?: number;
      nextSectionName?: string;
    };
  } | null>(null);
  const completedSectionsRef = useRef<Set<string>>(new Set());
  const teacherAbortRef = useRef<AbortController | null>(null);

  // Web Speech API (SpeechRecognition) Voice Command State
  const [speechSupported] = useState<boolean>(() => Boolean(getSpeechRecognitionCtor()));
  const [isVoiceListening, setIsVoiceListening] = useState(false);
  const [voiceTranscript, setVoiceTranscript] = useState('');
  const [voiceFeedback, setVoiceFeedback] = useState<string | null>(null);
  const [voiceError, setVoiceError] = useState<string | null>(null);
  const recognitionRef = useRef<ISpeechRecognition | null>(null);
  const isListeningIntentRef = useRef(false);
  const restartTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const voiceHandlersRef = useRef<{
    currentIndex: number;
    questionsLength: number;
    mode: 'practice' | 'mock';
    isCurrentAnswered: boolean;
    currentQ: Question;
    language: 'hi' | 'en';
    handleSelectOption: (idx: number) => void;
    handleClearResponse: () => void;
    handleToggleReview: () => void;
    handleToggleExplanation: () => void;
    handleToggleBookmark: (q: Question) => Promise<void>;
    setCurrentIndex: React.Dispatch<React.SetStateAction<number>>;
    setShowConfirmSubmit: React.Dispatch<React.SetStateAction<boolean>>;
  } | null>(null);

  useEffect(() => {
    const loadBookmarks = () => {
      getUserBookmarks(activeUid).then((items) => {
        setBookmarkedIds(new Set(items.map((bm) => bm.questionId)));
      });
    };
    loadBookmarks();
    window.addEventListener(CLOUD_UPDATED_EVENT, loadBookmarks);
    return () => window.removeEventListener(CLOUD_UPDATED_EVENT, loadBookmarks);
  }, [activeUid]);

  // Keep answersRef synced for auto-submit timeout
  useEffect(() => {
    answersRef.current = userAnswers;
  }, [userAnswers]);

  // 150 mins for 150-Q TET/Super TET papers, 120 mins for 125-Q TGT/PGT papers, or 1 min/Q (min 20 mins)
  const [secondsRemaining, setSecondsRemaining] = useState<number>(() => {
    const snap = initialResumeSnapshot.current;
    if (snap && snap.secondsRemaining > 0) {
      return snap.secondsRemaining;
    }
    return defaultSeconds;
  });
  const [isTimerRunning, setIsTimerRunning] = useState(mode === 'mock');

  // Auto-save quiz progress to localStorage every time the user answers a question
  const {
    savedSession,
    lastSavedAt,
    clearSavedSession,
    dismissSavedPrompt,
  } = useQuizProgress({
    userId: activeUid,
    filter,
    mode,
    questions,
    currentIndex,
    userAnswers,
    markedForReview,
    showExplanation,
    secondsRemaining,
    canAutoSave,
  });

  const handleResumeSavedSession = () => {
    if (!savedSession) return;
    setCurrentIndex(
      Math.min(Math.max(0, savedSession.currentIndex || 0), Math.max(0, questions.length - 1))
    );
    setUserAnswers(savedSession.userAnswers || {});
    setMarkedForReview(savedSession.markedForReview || {});
    setShowExplanation(savedSession.showExplanation || {});
    if (savedSession.secondsRemaining > 0) {
      setSecondsRemaining(savedSession.secondsRemaining);
    }
    setCanAutoSave(true);
    setWasAutoResumed(true);
    dismissSavedPrompt();
  };

  const handleStartFreshSession = () => {
    clearSavedSession();
    setCurrentIndex(0);
    setUserAnswers({});
    setMarkedForReview({});
    setShowExplanation({});
    setSecondsRemaining(defaultSeconds);
    setWasAutoResumed(false);
    setCanAutoSave(true);
  };

  // Countdown timer for Mock Test
  useEffect(() => {
    if (!isTimerRunning) return;
    const timer = setInterval(() => {
      setSecondsRemaining(prev => {
        if (prev <= 1) {
          clearInterval(timer);
          setIsTimerRunning(false);
          handleSubmitTest(answersRef.current);
          return 0;
        }
        return prev - 1;
      });
    }, 1000);

    return () => clearInterval(timer);
  }, [isTimerRunning]);

  const currentQ = questions[currentIndex] || questions[0];

  const requestTeacherFeedback = async (
    trigger: 'flag' | 'section_complete' | 'hint',
    qIdx: number,
    sectionInfo?: {
      sectionName: string;
      totalInSection: number;
      attemptedInSection: number;
      flaggedInSection: number;
      correctInSection?: number;
      nextSectionName?: string;
    }
  ) => {
    teacherAbortRef.current?.abort();
    const ac = new AbortController();
    teacherAbortRef.current = ac;

    const targetQ = questions[qIdx] || currentQ;
    const prefs = loadTeacherStudioPrefs();
    setLastTeacherPayload({ trigger, qIdx, sectionInfo });
    setTeacherTrigger(trigger);
    setTeacherSectionLabel(sectionInfo?.sectionName || targetQ?.subject?.toUpperCase() || '');
    setTeacherOverlayOpen(true);
    setTeacherOverlayMinimized(false);
    setTeacherLoading(true);
    setTeacherError(null);

    try {
      const { data } = await fetchJsonWithRetry<{
        feedback?: TeacherOverlayFeedback;
      }>(
        '/api/ai/teacher-feedback',
        {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          signal: ac.signal,
          body: JSON.stringify({
            trigger,
            language,
            teacherName: prefs.teacherName,
            question: targetQ
              ? {
                  subject: targetQ.subject,
                  questionHi: targetQ.questionHi,
                  questionEn: targetQ.questionEn,
                  optionsHi: targetQ.optionsHi,
                  optionsEn: targetQ.optionsEn,
                  isAnswered: userAnswers[qIdx] !== undefined,
                }
              : undefined,
            sectionSummary: sectionInfo
              ? {
                  ...sectionInfo,
                  mode,
                }
              : undefined,
          }),
        },
        {
          maxRetries: 2,
          baseDelayMs: 800,
          factor: 2,
          maxDelayMs: 4500,
        }
      );

      if (ac.signal.aborted) return;
      if (data.feedback) {
        setTeacherFeedback(data.feedback);
      } else {
        setTeacherError(
          language === 'hi'
            ? 'AI शिक्षक प्रतिक्रिया प्राप्त नहीं हुई।'
            : 'No feedback returned from AI teacher.'
        );
      }
    } catch (err: any) {
      if (ac.signal.aborted || err?.name === 'AbortError') return;
      setTeacherError(
        err?.message ||
          (language === 'hi'
            ? 'AI शिक्षक हिंट लोड नहीं हो सका। कृपया पुनः प्रयास करें।'
            : 'Unable to load AI teacher feedback right now.')
      );
    } finally {
      if (!ac.signal.aborted) {
        setTeacherLoading(false);
      }
    }
  };

  const handleSelectOption = (optionIndex: number) => {
    unlockTeacherAudio();
    if (!canAutoSave) {
      setCanAutoSave(true);
      dismissSavedPrompt();
    }
    const nextAnswers = {
      ...userAnswers,
      [currentIndex]: optionIndex,
    };
    setUserAnswers(nextAnswers);

    // Check if this answer completes the active subject section (at least 2 Qs in section)
    const activeSubject = currentQ?.subject;
    if (activeSubject && !completedSectionsRef.current.has(activeSubject)) {
      const sectionIndices = questions
        .map((q, idx) => (q.subject === activeSubject ? idx : -1))
        .filter((idx) => idx >= 0);

      if (sectionIndices.length >= 2) {
        const allAttempted = sectionIndices.every((idx) => nextAnswers[idx] !== undefined);
        if (allAttempted) {
          completedSectionsRef.current.add(activeSubject);
          const flaggedInSection = sectionIndices.filter((idx) => Boolean(markedForReview[idx])).length;
          const correctInSection =
            mode === 'practice'
              ? sectionIndices.filter((idx) => nextAnswers[idx] === questions[idx]?.correctOptionIndex).length
              : undefined;
          const nextUncompleted = questions.find(
            (q) => q.subject !== activeSubject && !completedSectionsRef.current.has(q.subject)
          );
          void requestTeacherFeedback('section_complete', currentIndex, {
            sectionName: activeSubject.toUpperCase(),
            totalInSection: sectionIndices.length,
            attemptedInSection: sectionIndices.length,
            flaggedInSection,
            correctInSection,
            nextSectionName: nextUncompleted?.subject?.toUpperCase(),
          });
        }
      }
    }
  };

  const handleClearResponse = () => {
    setUserAnswers(prev => {
      const copy = { ...prev };
      delete copy[currentIndex];
      return copy;
    });
  };

  const handleToggleReview = () => {
    const willFlag = !markedForReview[currentIndex];
    if (willFlag) {
      unlockTeacherAudio();
    }
    setMarkedForReview(prev => ({
      ...prev,
      [currentIndex]: willFlag
    }));
    if (willFlag) {
      void requestTeacherFeedback('flag', currentIndex);
    }
  };

  const handleToggleExplanation = () => {
    setShowExplanation(prev => ({
      ...prev,
      [currentIndex]: !prev[currentIndex]
    }));
  };

  const handleToggleBookmark = async (question: Question) => {
    const currentlyBookmarked = bookmarkedIds.has(question.id);
    setBookmarkedIds((prev) => {
      const next = new Set(prev);
      if (currentlyBookmarked) {
        next.delete(question.id);
      } else {
        next.add(question.id);
      }
      return next;
    });

    if (currentlyBookmarked) {
      await removeQuestionBookmark(activeUid, question.id);
      setBookmarkFeedback(
        language === 'hi' ? 'बुकमार्क हटा दिया गया।' : 'Removed from Bookmarks.'
      );
    } else {
      await saveQuestionBookmark(activeUid, question);
      setBookmarkFeedback(
        language === 'hi'
          ? 'प्रश्न बुकमार्क में सहेजा गया! बाद में "बुकमार्क" टैब से दोहराएं।'
          : 'Question saved to Bookmarks! Review anytime from the Bookmarks tab.'
      );
    }

    if (bookmarkFeedbackTimerRef.current) {
      clearTimeout(bookmarkFeedbackTimerRef.current);
    }
    bookmarkFeedbackTimerRef.current = setTimeout(() => {
      setBookmarkFeedback(null);
    }, 3000);
  };

  const triggerCelebrationConfetti = (isQualified: boolean) => {
    try {
      const palette = ['#FFD400', '#10B981', '#38BDF8', '#FFFFFF', '#F59E0B'];
      confetti({
        particleCount: isQualified ? 110 : 80,
        spread: 75,
        startVelocity: 42,
        origin: { x: 0.5, y: 0.58 },
        colors: palette,
        zIndex: 9999,
      });

      setTimeout(() => {
        try {
          confetti({
            particleCount: 55,
            angle: 60,
            spread: 60,
            origin: { x: 0.08, y: 0.65 },
            colors: palette,
            zIndex: 9999,
          });
          confetti({
            particleCount: 55,
            angle: 120,
            spread: 60,
            origin: { x: 0.92, y: 0.65 },
            colors: palette,
            zIndex: 9999,
          });
        } catch {
          // Safe fallback if canvas context is unavailable
        }
      }, 180);

      if (isQualified) {
        setTimeout(() => {
          try {
            confetti({
              particleCount: 70,
              spread: 95,
              decay: 0.92,
              origin: { x: 0.5, y: 0.35 },
              colors: ['#FFD400', '#FDE047', '#10B981', '#FFFFFF'],
              zIndex: 9999,
            });
          } catch {
            // Safe fallback
          }
        }, 380);
      }
    } catch {
      // Ignore confetti rendering failures in headless/restricted environments
    }
  };

  const handleSubmitTest = async (answersOverride?: Record<number, number>) => {
    stopVoiceRecognition();
    const activeAnswers = answersOverride ?? userAnswers;
    // Calculate metrics
    let correctCount = 0;
    let wrongCount = 0;
    let attemptedCount = 0;
    const wrongPairs: Array<{ question: Question; selectedOptionIndex: number }> = [];
    const subjectBuckets = new Map<
      SubjectCode,
      { total: number; attempted: number; correct: number; wrong: number }
    >();

    questions.forEach((q, idx) => {
      const bucket = subjectBuckets.get(q.subject) || {
        total: 0,
        attempted: 0,
        correct: 0,
        wrong: 0,
      };
      bucket.total++;

      const selected = activeAnswers[idx];
      if (selected !== undefined) {
        attemptedCount++;
        bucket.attempted++;
        if (selected === q.correctOptionIndex) {
          correctCount++;
          bucket.correct++;
        } else {
          wrongCount++;
          bucket.wrong++;
          wrongPairs.push({ question: q, selectedOptionIndex: selected });
        }
      }
      subjectBuckets.set(q.subject, bucket);
    });

    const subjectBreakdown: SubjectScoreBreakdown[] = Array.from(subjectBuckets.entries()).map(
      ([subject, b]) => ({
        subject,
        total: b.total,
        attempted: b.attempted,
        correct: b.correct,
        wrong: b.wrong,
        accuracy: b.attempted > 0 ? Math.round((b.correct / b.attempted) * 100) : 0,
      })
    );

    if (wrongPairs.length > 0) {
      recordMistakeQuestions(activeUid, wrongPairs);
    }

    const skippedCount = questions.length - attemptedCount;
    const marks = correctCount; // 1 mark per question
    const percentage = Math.round((correctCount / questions.length) * 100);

    // Official TET Qualification rules: 60% (90/150) for General, 55% (82/150) for OBC/SC/ST
    const isReserved = currentUser?.category && currentUser.category !== 'General';
    const passThresholdPct = isReserved ? 55 : 60;
    const isQualified = percentage >= passThresholdPct;

    const certId = `TET-${filter.year}-${Math.floor(10000 + Math.random() * 90000)}`;

    const newScoreCard: ScoreCard = {
      id: 'score-' + Date.now(),
      userId: currentUser?.uid || 'guest-user',
      candidateName: currentUser?.fullName || (language === 'hi' ? 'परीक्षार्थी' : 'Candidate'),
      photoUrl: currentUser?.photoUrl,
      exam: filter.exam,
      year: filter.year,
      paper: filter.paper,
      subjectTitle: filter.subject && filter.subject !== 'all' ? filter.subject.toUpperCase() : 'Full Test',
      totalQuestions: questions.length,
      attempted: attemptedCount,
      correct: correctCount,
      wrong: wrongCount,
      skipped: skippedCount,
      marks: marks,
      percentage: percentage,
      result: isQualified ? 'QUALIFIED' : 'NOT_QUALIFIED',
      certificateId: certId,
      completedAt: new Date().toISOString(),
      answers: activeAnswers,
      questionIds: questions.map(q => q.id),
      subjectBreakdown,
    };

    await saveScoreCard(newScoreCard);
    clearSavedSession();

    // Telemetry log for candidate performance tracking
    await logTelemetry({
      userId: currentUser?.uid || 'guest-user',
      eventType: 'quiz_completed',
      details: {
        exam: filter.exam,
        year: filter.year,
        paper: filter.paper,
        subject: filter.subject,
        marks,
        percentage,
        isQualified,
        attempted: attemptedCount,
        mode
      }
    });

    if (mode === 'mock') {
      triggerCelebrationConfetti(isQualified);
    }

    onFinishQuiz(newScoreCard);
  };

  const formatTimer = (secs: number) => {
    const hours = Math.floor(secs / 3600);
    const minutes = Math.floor((secs % 3600) / 60);
    const seconds = secs % 60;
    return `${hours.toString().padStart(2, '0')}:${minutes.toString().padStart(2, '0')}:${seconds.toString().padStart(2, '0')}`;
  };

  const isCurrentAnswered = userAnswers[currentIndex] !== undefined;
  const currentSelectedOption = userAnswers[currentIndex];
  const isExplanationOpen = showExplanation[currentIndex];
  const isCurrentFlagged = Boolean(markedForReview[currentIndex]);
  const flaggedIndices = questions
    .map((_, idx) => idx)
    .filter((idx) => Boolean(markedForReview[idx]));

  const handleJumpToNextFlagged = () => {
    if (flaggedIndices.length === 0) return;
    const nextAfter = flaggedIndices.find((idx) => idx > currentIndex);
    setCurrentIndex(nextAfter !== undefined ? nextAfter : flaggedIndices[0]);
  };

  const executeVoiceCommand = (cmd: VoiceQuizCommand) => {
    const h = voiceHandlersRef.current;
    if (!h) return;
    const letters = ['A', 'B', 'C', 'D'] as const;

    switch (cmd.type) {
      case 'option': {
        h.handleSelectOption(cmd.index);
        const letter = letters[cmd.index];
        setVoiceFeedback(
          h.language === 'hi'
            ? `विकल्प ${letter} चुना गया`
            : `Selected Option ${letter}`
        );
        break;
      }
      case 'next': {
        if (h.currentIndex < h.questionsLength - 1) {
          h.setCurrentIndex((prev) => Math.min(h.questionsLength - 1, prev + 1));
          setVoiceFeedback(
            h.language === 'hi'
              ? `प्रश्न ${h.currentIndex + 2} पर गए`
              : `Moved to Question ${h.currentIndex + 2}`
          );
        } else {
          setVoiceFeedback(
            h.language === 'hi' ? 'यह अंतिम प्रश्न है' : 'Already at last question'
          );
        }
        break;
      }
      case 'prev': {
        if (h.currentIndex > 0) {
          h.setCurrentIndex((prev) => Math.max(0, prev - 1));
          setVoiceFeedback(
            h.language === 'hi'
              ? `प्रश्न ${h.currentIndex} पर लौटे`
              : `Moved to Question ${h.currentIndex}`
          );
        } else {
          setVoiceFeedback(
            h.language === 'hi' ? 'यह पहला प्रश्न है' : 'Already at first question'
          );
        }
        break;
      }
      case 'clear': {
        h.handleClearResponse();
        setVoiceFeedback(
          h.language === 'hi' ? 'उत्तर हटाया गया' : 'Response cleared'
        );
        break;
      }
      case 'review': {
        h.handleToggleReview();
        setVoiceFeedback(
          h.language === 'hi' ? 'समीक्षा चिह्न बदला गया' : 'Toggled Mark for Review'
        );
        break;
      }
      case 'bookmark': {
        void h.handleToggleBookmark(h.currentQ);
        setVoiceFeedback(
          h.language === 'hi' ? 'बुकमार्क अपडेट किया गया' : 'Bookmark updated'
        );
        break;
      }
      case 'explain': {
        if (h.mode === 'practice' && h.isCurrentAnswered) {
          h.handleToggleExplanation();
          setVoiceFeedback(
            h.language === 'hi' ? 'व्याख्या टॉगल की गई' : 'Toggled Explanation'
          );
        } else {
          setVoiceFeedback(
            h.language === 'hi'
              ? 'व्याख्या देखने के लिए पहले अभ्यास मोड में उत्तर चुनें'
              : 'Select an answer in Practice mode to view explanation'
          );
        }
        break;
      }
      case 'submit': {
        h.setShowConfirmSubmit(true);
        setVoiceFeedback(
          h.language === 'hi' ? 'सबमिट पुष्टि खोली गई' : 'Opened Submit confirmation'
        );
        break;
      }
    }
  };

  voiceHandlersRef.current = {
    currentIndex,
    questionsLength: questions.length,
    mode,
    isCurrentAnswered,
    currentQ,
    language,
    handleSelectOption,
    handleClearResponse,
    handleToggleReview,
    handleToggleExplanation,
    handleToggleBookmark,
    setCurrentIndex,
    setShowConfirmSubmit,
  };

  const stopVoiceRecognition = () => {
    isListeningIntentRef.current = false;
    if (restartTimerRef.current) {
      clearTimeout(restartTimerRef.current);
      restartTimerRef.current = null;
    }
    if (recognitionRef.current) {
      try {
        recognitionRef.current.onresult = null;
        recognitionRef.current.onerror = null;
        recognitionRef.current.onend = null;
        recognitionRef.current.stop();
      } catch {
        // Ignore stop errors if recognition already halted
      }
      recognitionRef.current = null;
    }
    setIsVoiceListening(false);
  };

  const startVoiceRecognition = (langOverride?: 'hi' | 'en') => {
    const Ctor = getSpeechRecognitionCtor();
    if (!Ctor) {
      setVoiceError(
        language === 'hi'
          ? 'इस ब्राउज़र में Voice Commands (SpeechRecognition) समर्थित नहीं है। कृपया Chrome या Edge का उपयोग करें।'
          : 'Voice commands (SpeechRecognition API) are not supported in this browser. Please try Chrome or Edge.'
      );
      return;
    }

    if (restartTimerRef.current) {
      clearTimeout(restartTimerRef.current);
      restartTimerRef.current = null;
    }
    if (recognitionRef.current) {
      try {
        recognitionRef.current.onresult = null;
        recognitionRef.current.onerror = null;
        recognitionRef.current.onend = null;
        recognitionRef.current.abort();
      } catch {
        // Ignore cleanup errors
      }
      recognitionRef.current = null;
    }

    const activeLang = langOverride || language;
    const recognition = new Ctor();
    recognition.lang = activeLang === 'hi' ? 'hi-IN' : 'en-IN';
    recognition.continuous = true;
    recognition.interimResults = true;
    recognition.maxAlternatives = 3;

    recognition.onresult = (event: ISpeechRecognitionEvent) => {
      let latestTranscript = '';
      for (let i = event.resultIndex; i < event.results.length; i++) {
        const res = event.results[i];
        const primaryText = res[0]?.transcript?.trim() || '';
        if (primaryText) {
          latestTranscript = primaryText;
        }
        if (res.isFinal) {
          for (let alt = 0; alt < res.length; alt++) {
            const altText = res[alt]?.transcript?.trim() || '';
            const parsed = parseVoiceQuizCommand(altText);
            if (parsed) {
              setVoiceTranscript(altText);
              executeVoiceCommand(parsed);
              return;
            }
          }
          if (primaryText) {
            setVoiceTranscript(primaryText);
            setVoiceFeedback(
              voiceHandlersRef.current?.language === 'hi'
                ? 'पहचाना नहीं गया — "विकल्प A/B/C/D" या "अगला" बोलें'
                : 'Not recognized — say "Option A/B/C/D", "Next", or "Submit"'
            );
          }
        }
      }
      if (latestTranscript) {
        setVoiceTranscript(latestTranscript);
      }
    };

    recognition.onerror = (event: ISpeechRecognitionErrorEvent) => {
      const code = event.error;
      if (code === 'no-speech' || code === 'aborted') {
        return;
      }
      if (code === 'not-allowed' || code === 'service-not-allowed') {
        setVoiceError(
          voiceHandlersRef.current?.language === 'hi'
            ? 'माइक्रोफ़ोन अनुमति अस्वीकृत है। ब्राउज़र सेटिंग्स से माइक्रोफ़ोन की अनुमति दें।'
            : 'Microphone permission denied. Please allow microphone access in your browser.'
        );
        stopVoiceRecognition();
        return;
      }
      if (code === 'audio-capture') {
        setVoiceError(
          voiceHandlersRef.current?.language === 'hi'
            ? 'कोई माइक्रोफ़ोन नहीं मिला। कृपया अपना माइक जांचें।'
            : 'No microphone detected. Please check your audio input device.'
        );
        stopVoiceRecognition();
        return;
      }
      setVoiceError(
        voiceHandlersRef.current?.language === 'hi'
          ? `वॉइस त्रुटि (${code})। कृपया पुनः प्रयास करें।`
          : `Voice recognition error (${code}). Please try again.`
      );
    };

    recognition.onend = () => {
      if (isListeningIntentRef.current) {
        restartTimerRef.current = setTimeout(() => {
          if (isListeningIntentRef.current) {
            startVoiceRecognition(voiceHandlersRef.current?.language);
          }
        }, 250);
      } else {
        setIsVoiceListening(false);
      }
    };

    try {
      isListeningIntentRef.current = true;
      setVoiceError(null);
      recognitionRef.current = recognition;
      recognition.start();
      setIsVoiceListening(true);
    } catch {
      isListeningIntentRef.current = false;
      setIsVoiceListening(false);
      setVoiceError(
        activeLang === 'hi'
          ? 'वॉइस रिकग्निशन शुरू करने में समस्या आई। कृपया पुनः प्रयास करें।'
          : 'Could not start voice recognition. Please try again.'
      );
    }
  };

  const handleToggleVoiceListening = () => {
    if (isVoiceListening) {
      stopVoiceRecognition();
    } else {
      setVoiceFeedback(null);
      setVoiceTranscript('');
      startVoiceRecognition();
    }
  };

  // Sync recognition language if user toggles hi/en while listening
  useEffect(() => {
    if (isVoiceListening && isListeningIntentRef.current) {
      startVoiceRecognition(language);
    }
  }, [language]);

  // Ensure SpeechRecognition and Teacher AI requests stop cleanly on unmount
  useEffect(() => {
    return () => {
      stopVoiceRecognition();
      teacherAbortRef.current?.abort();
      if (bookmarkFeedbackTimerRef.current) {
        clearTimeout(bookmarkFeedbackTimerRef.current);
      }
    };
  }, []);

  return (
    <div className="max-w-4xl mx-auto space-y-4 pb-16">
      
      {/* Top Test Header Bar */}
      <div className="bg-tm-surface p-4 sm:p-5 rounded-2xl border border-tm-border flex items-center justify-between gap-3 shadow-lg">
        
        <div>
          <span className="text-xs font-black text-tm-accent uppercase tracking-wider block">
            {filter.exam} {filter.year} · {filter.paper}
            {filter.difficulty && filter.difficulty !== 'all' ? ` · ${filter.difficulty.toUpperCase()}` : ''}
          </span>
          <h2 className="text-base sm:text-lg font-black text-tm-text">
            {t('questionNumber')} {currentIndex + 1} {t('of')} {questions.length}
          </h2>
        </div>

        {/* Timer (For Mock Mode) */}
        {mode === 'mock' && (
          <div className="flex items-center gap-2 bg-tm-bg border-2 border-tm-accent px-3.5 py-1.5 rounded-xl font-mono text-sm sm:text-base font-bold text-tm-accent">
            <Timer className="w-4 h-4 animate-pulse text-tm-accent" />
            <span>{formatTimer(secondsRemaining)}</span>
          </div>
        )}

        <div className="flex flex-wrap items-center gap-2">
          <div className="w-40 sm:w-48">
            <SelectDropdown
              value={String(currentIndex)}
              searchable
              compact
              align="right"
              searchPlaceholder={language === 'hi' ? 'प्र. सं. लिखें...' : 'Jump to Q#...'}
              ariaLabel={language === 'hi' ? 'प्रश्न पर जाएं' : 'Jump to question'}
              options={questions.map((q, idx) => {
                const isAnswered = userAnswers[idx] !== undefined;
                const isMarked = markedForReview[idx];
                return {
                  value: String(idx),
                  label: `${language === 'hi' ? 'प्रश्न' : 'Q.'} ${idx + 1}/${questions.length}`,
                  sublabel: q.subject.toUpperCase(),
                  dotClass: isMarked
                    ? 'bg-amber-500'
                    : isAnswered
                      ? 'bg-emerald-500'
                      : 'bg-slate-400',
                };
              })}
              onChange={(idxStr) => setCurrentIndex(Number(idxStr))}
            />
          </div>

          {/* Voice Answer Toggle (Web SpeechRecognition API) */}
          <button
            type="button"
            onClick={handleToggleVoiceListening}
            aria-pressed={isVoiceListening}
            title={
              !speechSupported
                ? language === 'hi'
                  ? 'ब्राउज़र Voice Commands समर्थित नहीं है'
                  : 'SpeechRecognition not supported in this browser'
                : isVoiceListening
                ? language === 'hi'
                  ? 'वॉइस कमांड बंद करें'
                  : 'Stop Voice Commands'
                : language === 'hi'
                ? 'आवाज़ से उत्तर दें (Voice Commands)'
                : 'Answer with Voice Commands'
            }
            className={`min-h-[38px] px-3 py-1.5 rounded-xl text-xs sm:text-sm font-bold border flex items-center gap-1.5 whitespace-nowrap shrink-0 transition-all active:scale-95 ${
              isVoiceListening
                ? 'bg-tm-accent text-tm-accent-fg border-tm-accent shadow-md shadow-tm-accent/25'
                : 'bg-tm-surface-alt hover:bg-tm-border text-tm-text-soft border-tm-border'
            }`}
          >
            {isVoiceListening ? (
              <Mic className="w-4 h-4 shrink-0" />
            ) : (
              <MicOff className="w-4 h-4 shrink-0 opacity-80" />
            )}
            <span>
              {isVoiceListening
                ? language === 'hi'
                  ? 'सुन रहा है...'
                  : 'Listening'
                : language === 'hi'
                ? 'वॉइस उत्तर'
                : 'Voice'}
            </span>
          </button>

          {/* Palette button */}
          <button
            type="button"
            onClick={() => setShowPalette(!showPalette)}
            className="min-h-[38px] bg-tm-surface-alt hover:bg-tm-border text-tm-text-soft px-3 py-1.5 rounded-xl text-xs sm:text-sm font-bold border border-tm-border whitespace-nowrap"
          >
            {t('questionPalette')} ({Object.keys(userAnswers).length}/{questions.length})
          </button>

          {/* AI Cartoon Teacher Hint & Avatar Button */}
          <button
            type="button"
            onClick={() => {
              unlockTeacherAudio();
              void requestTeacherFeedback('hint', currentIndex);
            }}
            className="min-h-[38px] bg-amber-500/15 hover:bg-amber-500/25 text-amber-700 dark:text-amber-300 border border-amber-500/40 px-3 py-1.5 rounded-xl text-xs sm:text-sm font-black flex items-center gap-1.5 whitespace-nowrap active:scale-95 transition-all"
            title={language === 'hi' ? 'AI कार्टून शिक्षक हिंट और फोटो/वॉइस खोलें' : 'Open AI Cartoon Teacher Hint & Voice'}
          >
            <Sparkles className="w-4 h-4 text-amber-500 shrink-0" />
            <span>{language === 'hi' ? 'AI शिक्षक' : 'AI Teacher'}</span>
          </button>

          <ActionDropdown
            compact
            align="right"
            triggerLabel={language === 'hi' ? 'विकल्प' : 'Tools'}
            triggerIcon={<MoreHorizontal className="w-3.5 h-3.5 text-tm-accent" />}
            items={
              [
                {
                  id: 'teacher-hint',
                  label: language === 'hi' ? 'AI शिक्षक संकेत (Teacher Hint)' : 'Ask AI Teacher Hint',
                  icon: <Sparkles className="w-3.5 h-3.5 text-amber-500" />,
                  onClick: () => {
                    unlockTeacherAudio();
                    void requestTeacherFeedback('hint', currentIndex);
                  },
                },
                {
                  id: 'bookmark',
                  label: bookmarkedIds.has(currentQ.id)
                    ? t('removeBookmark')
                    : t('bookmarkQuestion'),
                  icon: <Bookmark className="w-3.5 h-3.5 text-tm-accent" />,
                  onClick: () => void handleToggleBookmark(currentQ),
                },
                {
                  id: 'review',
                  label: isCurrentFlagged
                    ? language === 'hi'
                      ? 'फ़्लैग हटाएं (Unflag)'
                      : 'Unflag Question'
                    : language === 'hi'
                      ? 'प्रश्न फ़्लैग करें (Flag)'
                      : 'Flag Question',
                  icon: <Flag className={`w-3.5 h-3.5 text-amber-500 ${isCurrentFlagged ? 'fill-amber-500' : ''}`} />,
                  onClick: handleToggleReview,
                },
                {
                  id: 'clear',
                  label: t('clearResponse'),
                  icon: <RotateCcw className="w-3.5 h-3.5 text-tm-text-muted" />,
                  onClick: handleClearResponse,
                  disabled: !isCurrentAnswered,
                },
                {
                  id: 'exit',
                  label: language === 'hi' ? 'टेस्ट से बाहर निकलें' : 'Exit Test',
                  icon: <LogOut className="w-3.5 h-3.5" />,
                  tone: 'danger',
                  onClick: () => {
                    stopVoiceRecognition();
                    onExit();
                  },
                },
              ] as ActionDropdownItem[]
            }
          />
        </div>
      </div>

      {/* Live Voice Command Status & Transcript Bar */}
      {(isVoiceListening || voiceError) && (
        <div
          className={`p-3.5 sm:px-4 rounded-2xl border flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 shadow-md ${
            voiceError
              ? 'bg-rose-500/10 border-rose-500/40 text-rose-700 dark:text-rose-300'
              : 'bg-tm-surface border-tm-accent/60 text-tm-text'
          }`}
        >
          <div className="flex items-start sm:items-center gap-2.5 min-w-0">
            <div
              className={`w-8 h-8 rounded-xl flex items-center justify-center shrink-0 ${
                voiceError
                  ? 'bg-rose-500/20 text-rose-600 dark:text-rose-400'
                  : 'bg-tm-accent/15 text-tm-accent border border-tm-accent/40'
              }`}
            >
              {voiceError ? <AlertCircle className="w-4 h-4" /> : <Mic className="w-4 h-4" />}
            </div>

            {voiceError ? (
              <p className="text-xs sm:text-sm font-bold">{voiceError}</p>
            ) : (
              <div className="space-y-0.5 min-w-0">
                <div className="flex flex-wrap items-center gap-2 text-xs font-black">
                  <span className="text-tm-accent uppercase tracking-wider">
                    {language === 'hi' ? 'वॉइस कमांड सक्रिय (hi-IN)' : 'Voice Commands Active (en-IN)'}
                  </span>
                  {voiceFeedback && (
                    <span className="px-2 py-0.5 rounded-md bg-emerald-500/15 border border-emerald-500/40 text-emerald-700 dark:text-emerald-300 font-bold">
                      {voiceFeedback}
                    </span>
                  )}
                </div>
                <p className="text-xs text-tm-text-soft truncate">
                  {voiceTranscript
                    ? `${language === 'hi' ? 'सुना गया:' : 'Heard:'} "${voiceTranscript}"`
                    : language === 'hi'
                    ? 'बोलें: "विकल्प A / B / C / D", "अगला", "पिछला", "व्याख्या", "जमा करें"'
                    : 'Say: "Option A / B / C / D", "Next", "Previous", "Explain", "Submit"'}
                </p>
              </div>
            )}
          </div>

          <button
            type="button"
            onClick={() => {
              if (voiceError) setVoiceError(null);
              if (isVoiceListening) stopVoiceRecognition();
            }}
            className="min-h-[34px] px-3 py-1 rounded-xl text-xs font-bold bg-tm-surface-alt hover:bg-tm-border text-tm-text-soft border border-tm-border self-end sm:self-center shrink-0"
          >
            {voiceError
              ? language === 'hi'
                ? 'बंद करें'
                : 'Dismiss'
              : language === 'hi'
              ? 'माइक बंद करें'
              : 'Stop Mic'}
          </button>
        </div>
      )}

      {/* Unfinished Session Resume / Restored Banner */}
      {!autoResume && savedSession && Object.keys(userAnswers).length === 0 && (
        <div className="bg-tm-surface border-2 border-tm-accent/70 p-4 rounded-2xl shadow-lg flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex items-start sm:items-center gap-3 min-w-0">
            <div className="w-10 h-10 rounded-xl bg-tm-accent/15 border border-tm-accent/40 text-tm-accent flex items-center justify-center shrink-0">
              <PlayCircle className="w-5 h-5" />
            </div>
            <div className="min-w-0">
              <h3 className="text-sm sm:text-base font-black text-tm-text">
                {language === 'hi'
                  ? 'अधूरा क्विज़ सत्र मिला — वहीं से जारी रखें?'
                  : 'Unfinished Quiz Session Found — Resume Where You Left Off?'}
              </h3>
              <p className="text-xs text-tm-text-soft">
                {language === 'hi'
                  ? `${savedSession.answeredCount}/${savedSession.totalQuestions} उत्तर सहेजे गए · प्रश्न #${Math.min((savedSession.currentIndex || 0) + 1, questions.length)} पर थे (${new Date(savedSession.savedAt).toLocaleString()})`
                  : `${savedSession.answeredCount}/${savedSession.totalQuestions} answers auto-saved · Last on Q.${Math.min((savedSession.currentIndex || 0) + 1, questions.length)} (${new Date(savedSession.savedAt).toLocaleString()})`}
              </p>
            </div>
          </div>
          <div className="flex items-center gap-2 shrink-0 self-end sm:self-center">
            <button
              type="button"
              onClick={handleStartFreshSession}
              className="min-h-[38px] px-3.5 py-2 rounded-xl text-xs font-bold bg-tm-surface-alt hover:bg-tm-border text-tm-text-soft border border-tm-border flex items-center gap-1.5"
            >
              <Trash2 className="w-3.5 h-3.5" />
              <span>{language === 'hi' ? 'नया शुरू करें' : 'Start Fresh'}</span>
            </button>
            <button
              type="button"
              onClick={handleResumeSavedSession}
              className="min-h-[38px] px-4 py-2 rounded-xl text-xs font-black bg-tm-accent hover:bg-tm-accent-hover text-tm-accent-fg shadow-md shadow-tm-accent/20 flex items-center gap-1.5 active:scale-95 transition-all"
            >
              <PlayCircle className="w-4 h-4" />
              <span>
                {language === 'hi'
                  ? `सत्र जारी रखें (${savedSession.answeredCount})`
                  : `Resume (${savedSession.answeredCount} saved)`}
              </span>
            </button>
          </div>
        </div>
      )}

      {wasAutoResumed && (
        <div className="bg-emerald-500/10 border border-emerald-500/40 px-4 py-2.5 rounded-2xl flex flex-wrap items-center justify-between gap-2 text-xs">
          <div className="flex items-center gap-2 font-bold text-emerald-700 dark:text-emerald-300">
            <CheckCircle className="w-4 h-4 shrink-0" />
            <span>
              {language === 'hi'
                ? `अधूरा सत्र बहाल किया गया (${Object.keys(userAnswers).length}/${questions.length} उत्तर सहेजे गए थे)।`
                : `Resumed unfinished session (${Object.keys(userAnswers).length}/${questions.length} saved answers restored).`}
            </span>
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={handleStartFreshSession}
              className="px-2.5 py-1 rounded-lg font-bold bg-tm-surface border border-tm-border text-tm-text-soft hover:text-tm-text"
            >
              {language === 'hi' ? 'रीसेट करें' : 'Start Fresh'}
            </button>
            <button
              type="button"
              onClick={() => setWasAutoResumed(false)}
              className="px-2.5 py-1 rounded-lg font-bold text-tm-text-muted hover:text-tm-text"
            >
              {language === 'hi' ? 'ठीक है' : 'Dismiss'}
            </button>
          </div>
        </div>
      )}

      {/* Question Palette Dropdown / Sheet */}
      {showPalette && (
        <div className="bg-tm-surface border-2 border-tm-border p-4 rounded-2xl shadow-xl space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-tm-border pb-2.5">
            <div className="flex items-center gap-2 flex-wrap">
              <span className="text-sm font-bold text-tm-text">{t('questionPalette')}</span>
              <div className="inline-flex items-center bg-tm-bg border border-tm-border rounded-xl p-0.5 text-xs">
                <button
                  type="button"
                  onClick={() => setPaletteFilter('all')}
                  className={`px-2.5 py-1 rounded-lg font-bold transition-colors ${
                    paletteFilter === 'all'
                      ? 'bg-tm-accent text-tm-accent-fg'
                      : 'text-tm-text-soft hover:text-tm-text'
                  }`}
                >
                  {language === 'hi' ? `सभी (${questions.length})` : `All (${questions.length})`}
                </button>
                <button
                  type="button"
                  onClick={() => setPaletteFilter('flagged')}
                  className={`px-2.5 py-1 rounded-lg font-bold flex items-center gap-1 transition-colors ${
                    paletteFilter === 'flagged'
                      ? 'bg-amber-500 text-slate-950'
                      : 'text-amber-700 dark:text-amber-400 hover:bg-amber-500/10'
                  }`}
                >
                  <Flag className="w-3 h-3" />
                  <span>
                    {language === 'hi'
                      ? `फ़्लैग किए गए (${flaggedIndices.length})`
                      : `Flagged (${flaggedIndices.length})`}
                  </span>
                </button>
              </div>
            </div>
            <div className="flex items-center gap-3 text-xs flex-wrap">
              <span className="flex items-center gap-1 text-emerald-700 dark:text-emerald-400">
                <span className="w-2.5 h-2.5 rounded-full bg-emerald-400 inline-block" /> {t('attempted')}
              </span>
              <span className="flex items-center gap-1 text-amber-700 dark:text-amber-400">
                <span className="w-2.5 h-2.5 rounded-full bg-amber-400 inline-block" /> {language === 'hi' ? 'फ़्लैग किया गया' : 'Flagged'}
              </span>
              <span className="flex items-center gap-1 text-tm-text-muted">
                <span className="w-2.5 h-2.5 rounded-full bg-slate-500 inline-block" /> {t('notAttempted')}
              </span>
            </div>
          </div>

          {paletteFilter === 'flagged' && flaggedIndices.length === 0 ? (
            <div className="py-5 text-center text-xs text-tm-text-muted space-y-1">
              <Flag className="w-5 h-5 mx-auto text-amber-500/60" />
              <p>
                {language === 'hi'
                  ? 'अभी तक कोई प्रश्न फ़्लैग नहीं किया गया है। बाद में दोहराने के लिए "Flag Question" दबाएं।'
                  : 'No questions flagged yet. Tap "Flag Question" on any question to revisit it later.'}
              </p>
            </div>
          ) : (
            <div className="grid grid-cols-5 sm:grid-cols-10 gap-1.5 max-h-60 overflow-y-auto p-1">
              {questions.map((_, idx) => {
                if (paletteFilter === 'flagged' && !markedForReview[idx]) return null;
                const isAnswered = userAnswers[idx] !== undefined;
                const isMarked = markedForReview[idx];
                const isCurrent = idx === currentIndex;
                return (
                  <button
                    key={idx}
                    type="button"
                    onClick={() => {
                      setCurrentIndex(idx);
                      setShowPalette(false);
                    }}
                    className={`relative h-9 rounded-lg font-bold text-xs transition-all flex items-center justify-center gap-0.5 ${
                      isCurrent
                        ? 'ring-2 ring-tm-accent text-tm-accent-fg bg-white font-black'
                        : isMarked
                        ? 'bg-amber-500 text-slate-950 font-black'
                        : isAnswered
                        ? 'bg-emerald-600 text-white'
                        : 'bg-tm-surface-alt text-tm-text-soft hover:bg-tm-border'
                    }`}
                  >
                    <span>{idx + 1}</span>
                    {isMarked && <Flag className="w-2.5 h-2.5 fill-current shrink-0" />}
                  </button>
                );
              })}
            </div>
          )}
        </div>
      )}

      {/* QUESTION CARD */}
      <div className="bg-tm-surface p-5 sm:p-7 rounded-2xl border-2 border-tm-border shadow-xl space-y-6">
        
        {/* Bilingual Question Statement */}
        <div className="space-y-3 border-b border-tm-border pb-5">
          {(() => {
            const qDiff = inferQuestionDifficulty(currentQ);
            const diffBadgeClass =
              qDiff === 'easy'
                ? 'bg-emerald-500/15 text-emerald-400 border-emerald-500/40'
                : qDiff === 'medium'
                  ? 'bg-amber-500/15 text-amber-300 border-amber-500/40'
                  : 'bg-rose-500/15 text-rose-400 border-rose-500/40';
            const diffLabel =
              qDiff === 'easy'
                ? language === 'hi' ? 'आसान' : 'Easy'
                : qDiff === 'medium'
                  ? language === 'hi' ? 'मध्यम' : 'Medium'
                  : language === 'hi' ? 'कठिन' : 'Hard';
            const isBookmarked = bookmarkedIds.has(currentQ.id);
            return (
              <div className="flex flex-wrap items-center justify-between gap-2 text-xs font-bold text-tm-text-muted">
                <div className="flex items-center gap-2 flex-wrap">
                  <span className="uppercase tracking-wider text-tm-accent">
                    {currentQ.subject.toUpperCase()} · 1 {t('marks')}
                  </span>
                  <span aria-hidden="true">·</span>
                  <span>{diffLabel}</span>
                  <span aria-hidden="true">·</span>
                  <span className="font-mono">ID: {currentQ.id}</span>
                </div>

                <div className="flex items-center gap-2 flex-wrap">
                  <button
                    type="button"
                    onClick={handleToggleReview}
                    aria-pressed={isCurrentFlagged}
                    title={
                      isCurrentFlagged
                        ? language === 'hi'
                          ? 'फ़्लैग हटाएं'
                          : 'Unflag Question'
                        : language === 'hi'
                          ? 'सबमिट करने से पहले दोहराने के लिए फ़्लैग करें'
                          : 'Flag Question to revisit before submitting'
                    }
                    className={`min-h-[38px] px-3.5 py-1.5 rounded-xl border text-xs font-black flex items-center gap-1.5 transition-all whitespace-nowrap shrink-0 active:scale-95 ${
                      isCurrentFlagged
                        ? 'bg-amber-500 text-slate-950 border-amber-500 shadow-sm shadow-amber-500/25'
                        : 'bg-tm-surface-alt text-tm-text-soft border-tm-border hover:border-amber-500/60 hover:text-amber-600 dark:hover:text-amber-400'
                    }`}
                  >
                    <Flag className={`w-4 h-4 shrink-0 ${isCurrentFlagged ? 'fill-slate-950' : ''}`} />
                    <span>
                      {isCurrentFlagged
                        ? language === 'hi'
                          ? 'फ़्लैग किया गया'
                          : 'Flagged'
                        : language === 'hi'
                          ? 'फ़्लैग करें (Flag)'
                          : 'Flag Question'}
                    </span>
                  </button>

                  <button
                    type="button"
                    onClick={() => void handleToggleBookmark(currentQ)}
                    aria-pressed={isBookmarked}
                    title={isBookmarked ? t('removeBookmark') : t('bookmarkQuestion')}
                    className={`min-h-[38px] px-3.5 py-1.5 rounded-xl border text-xs font-black flex items-center gap-1.5 transition-all whitespace-nowrap shrink-0 active:scale-95 ${
                      isBookmarked
                        ? 'bg-tm-accent/15 text-tm-accent border-tm-accent shadow-sm shadow-tm-accent/15'
                        : 'bg-tm-surface-alt text-tm-text-soft border-tm-border hover:border-tm-accent/60 hover:text-tm-accent'
                    }`}
                  >
                    <Bookmark className={`w-4 h-4 shrink-0 ${isBookmarked ? 'fill-tm-accent text-tm-accent' : ''}`} />
                    <span>{isBookmarked ? t('bookmarkedLabel') : t('bookmarkQuestion')}</span>
                  </button>
                </div>
              </div>
            );
          })()}

          {isCurrentFlagged && (
            <div className="bg-amber-500/10 border border-amber-500/40 text-amber-800 dark:text-amber-300 text-xs font-bold px-3.5 py-2 rounded-xl flex items-center justify-between gap-2 flex-wrap">
              <span className="flex items-center gap-1.5">
                <Flag className="w-3.5 h-3.5 fill-amber-500 text-amber-500 shrink-0" />
                {language === 'hi'
                  ? 'यह प्रश्न अंतिम सबमिशन से पहले दोबारा देखने के लिए फ़्लैग किया गया है।'
                  : 'This question is flagged to revisit before final submission.'}
              </span>
              {flaggedIndices.length > 1 && (
                <button
                  type="button"
                  onClick={handleJumpToNextFlagged}
                  className="underline font-black hover:opacity-80"
                >
                  {language === 'hi' ? 'अगला फ़्लैग किया गया →' : 'Next Flagged →'}
                </button>
              )}
            </div>
          )}

          {bookmarkFeedback && (
            <div className="bg-tm-bg border border-tm-accent/50 text-tm-accent text-xs font-bold px-3.5 py-2 rounded-xl flex items-center gap-2">
              <Bookmark className="w-3.5 h-3.5 fill-tm-accent shrink-0" />
              <span>{bookmarkFeedback}</span>
            </div>
          )}

          {/* Hindi Statement */}
          <h3 className="text-xl sm:text-2xl font-black text-tm-text leading-relaxed">
            {currentQ.questionHi}
          </h3>

          {/* English Statement */}
          <p className="text-base sm:text-lg font-medium text-tm-text-soft leading-normal italic">
            {currentQ.questionEn}
          </p>
        </div>

        {/* 4 OPTIONS - HIGH CONTRAST & BIG TAP TARGETS */}
        <div className="space-y-3">
          {currentQ.optionsHi.map((optHi, optIdx) => {
            const optEn = currentQ.optionsEn[optIdx];
            const isSelected = currentSelectedOption === optIdx;
            const isCorrect = optIdx === currentQ.correctOptionIndex;

            // In Practice Mode: show feedback immediately once answered!
            let cardStyle = 'bg-tm-surface-alt border-tm-border text-tm-text hover:border-tm-accent/60';
            let badgeStyle = 'bg-tm-border text-tm-text-soft';

            if (mode === 'practice' && isCurrentAnswered) {
              if (isCorrect) {
                cardStyle = 'bg-emerald-500/15 border-emerald-600 text-emerald-950 dark:text-emerald-50 shadow-lg shadow-emerald-500/10';
                badgeStyle = 'bg-emerald-600 text-white font-black';
              } else if (isSelected && !isCorrect) {
                cardStyle = 'bg-red-500/15 border-red-600 text-red-950 dark:text-red-50 shadow-lg shadow-red-500/10';
                badgeStyle = 'bg-red-600 text-white font-black';
              }
            } else if (isSelected) {
              cardStyle = 'bg-tm-surface-alt border-tm-accent text-tm-text shadow-lg shadow-tm-accent/15';
              badgeStyle = 'bg-tm-accent text-tm-accent-fg font-black';
            }

            const letters = ['A', 'B', 'C', 'D'];

            return (
              <button
                key={optIdx}
                type="button"
                onClick={() => handleSelectOption(optIdx)}
                className={`w-full p-4 sm:p-5 rounded-2xl text-left border-2 transition-all flex items-start gap-3.5 min-h-[64px] active:scale-[0.99] ${cardStyle}`}
              >
                <div className={`w-8 h-8 rounded-xl flex items-center justify-center font-bold text-sm shrink-0 mt-0.5 ${badgeStyle}`}>
                  {letters[optIdx]}
                </div>

                <div className="flex-1 space-y-1">
                  <p className="text-base sm:text-lg font-bold leading-snug">
                    {optHi}
                  </p>
                  <p className="text-sm sm:text-base font-medium opacity-85 leading-snug">
                    {optEn}
                  </p>
                </div>

                {/* Status icon in Practice mode */}
                {mode === 'practice' && isCurrentAnswered && (
                  <div className="shrink-0 mt-1">
                    {isCorrect ? (
                      <CheckCircle className="w-6 h-6 text-emerald-700 dark:text-emerald-400" />
                    ) : isSelected ? (
                      <XCircle className="w-6 h-6 text-red-600 dark:text-red-400" />
                    ) : null}
                  </div>
                )}
              </button>
            );
          })}
        </div>

        {/* Immediate Result Banner in Practice Mode */}
        {mode === 'practice' && isCurrentAnswered && (
          <div className={`p-4 rounded-xl border flex items-center justify-between gap-3 ${
            currentSelectedOption === currentQ.correctOptionIndex
              ? 'bg-emerald-500/15 border-emerald-500/50 text-emerald-900 dark:text-emerald-100'
              : 'bg-red-500/15 border-red-500/50 text-red-900 dark:text-red-100'
          }`}>
            <div className="flex items-center gap-2 font-bold text-sm sm:text-base">
              {currentSelectedOption === currentQ.correctOptionIndex ? (
                <>
                  <CheckCircle className="w-5 h-5 text-emerald-700 dark:text-emerald-400" />
                  <span>{language === 'hi' ? 'शाबाश! आपका उत्तर सही है।' : 'Correct Answer!'}</span>
                </>
              ) : (
                <>
                  <XCircle className="w-5 h-5 text-red-600 dark:text-red-400" />
                  <span>
                    {language === 'hi' ? 'गलत उत्तर। सही विकल्प: ' : 'Incorrect. Correct option: '}
                    {['A', 'B', 'C', 'D'][currentQ.correctOptionIndex]}
                  </span>
                </>
              )}
            </div>

            {/* Explanation button: "Explanation Dekhein / See Explanation" */}
            <button
              type="button"
              onClick={handleToggleExplanation}
              className="bg-tm-accent hover:bg-tm-accent-hover text-tm-accent-fg font-black text-xs sm:text-sm px-3.5 py-1.5 rounded-lg flex items-center gap-1.5 shadow-md active:scale-95 transition-all"
            >
              {isExplanationOpen ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
              <span>{isExplanationOpen ? t('hideExplanation') : t('seeExplanation')}</span>
            </button>
          </div>
        )}

        {/* FEATURE 4 - EXPLANATION IN HINDI + ENGLISH */}
        {isExplanationOpen && (
          <div className="bg-tm-bg border-2 border-tm-accent/70 p-5 rounded-2xl space-y-3 animate-in fade-in duration-200">
            <div className="flex items-center gap-2 text-tm-accent font-black text-sm uppercase tracking-wider">
              <BookOpen className="w-4 h-4" />
              <span>{language === 'hi' ? 'विस्तृत व्याख्या (Explanation)' : 'Detailed Bilingual Explanation'}</span>
            </div>

            {/* Hindi Explanation */}
            <div className="space-y-1">
              <span className="text-xs text-tm-text-muted font-semibold">हिंदी व्याख्या:</span>
              <p className="text-sm sm:text-base text-tm-text leading-relaxed font-medium">
                {currentQ.explanationHi}
              </p>
            </div>

            {/* English Explanation */}
            <div className="space-y-1 border-t border-tm-border pt-2">
              <span className="text-xs text-tm-text-muted font-semibold">English Explanation:</span>
              <p className="text-sm sm:text-base text-tm-text-soft leading-relaxed font-medium">
                {currentQ.explanationEn}
              </p>
            </div>
          </div>
        )}

        {/* Action Controls Bar */}
        <div className="flex flex-wrap items-center justify-between gap-3 pt-3 border-t border-tm-border">
          
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={handleToggleReview}
              aria-pressed={isCurrentFlagged}
              className={`px-3 py-2 rounded-xl text-xs sm:text-sm font-bold flex items-center gap-1.5 border transition-all active:scale-95 ${
                isCurrentFlagged
                  ? 'bg-amber-500 text-slate-950 border-amber-500 font-black shadow-sm shadow-amber-500/20'
                  : 'bg-tm-surface-alt text-tm-text-soft border-tm-border hover:bg-tm-border hover:border-amber-500/50'
              }`}
            >
              <Flag className={`w-4 h-4 ${isCurrentFlagged ? 'fill-slate-950' : ''}`} />
              <span>
                {isCurrentFlagged
                  ? language === 'hi'
                    ? 'फ़्लैग किया गया (हटाएं)'
                    : 'Flagged (Unflag)'
                  : language === 'hi'
                    ? 'प्रश्न फ़्लैग करें'
                    : 'Flag Question'}
              </span>
            </button>

            {isCurrentAnswered && (
              <button
                type="button"
                onClick={handleClearResponse}
                className="px-3 py-2 rounded-xl text-xs sm:text-sm font-bold flex items-center gap-1 text-tm-text-muted hover:text-tm-text bg-tm-surface-alt border border-tm-border"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                <span>{t('clearResponse')}</span>
              </button>
            )}
          </div>

          <div className="flex items-center gap-2">
            {/* Prev Question */}
            <button
              type="button"
              disabled={currentIndex === 0}
              onClick={() => setCurrentIndex(prev => Math.max(0, prev - 1))}
              className="px-4 py-2.5 rounded-xl text-sm font-bold bg-tm-surface-alt text-tm-text border border-tm-border disabled:opacity-40 disabled:cursor-not-allowed flex items-center gap-1 hover:bg-tm-border"
            >
              <ChevronLeft className="w-4 h-4" />
              <span>{t('prevQuestion')}</span>
            </button>

            {/* Next or Submit Button */}
            {currentIndex < questions.length - 1 ? (
              <button
                type="button"
                onClick={() => setCurrentIndex(prev => Math.min(questions.length - 1, prev + 1))}
                className="px-5 py-2.5 rounded-xl text-sm font-black bg-tm-accent hover:bg-tm-accent-hover text-tm-accent-fg flex items-center gap-1 shadow-md shadow-tm-accent/20 active:scale-95 transition-all"
              >
                <span>{t('nextQuestion')}</span>
                <ChevronRight className="w-4 h-4" />
              </button>
            ) : (
              <button
                type="button"
                onClick={() => setShowConfirmSubmit(true)}
                className="px-5 py-2.5 rounded-xl text-sm font-black bg-emerald-500 hover:bg-emerald-400 text-tm-accent-fg flex items-center gap-1.5 shadow-md shadow-emerald-500/20 active:scale-95 transition-all"
              >
                <Send className="w-4 h-4" />
                <span>{t('submitTest')}</span>
              </button>
            )}
          </div>

        </div>

      </div>

      {/* Floating Bottom Submit CTA if mock mode */}
      <div className="flex flex-wrap justify-between items-center gap-3 bg-tm-surface p-4 rounded-xl border border-tm-border">
        <div className="flex flex-wrap items-center gap-3 text-xs sm:text-sm text-tm-text-soft">
          <span>
            <span className="font-bold text-tm-accent">{Object.keys(userAnswers).length}</span> / {questions.length} {t('attempted')}
          </span>
          {flaggedIndices.length > 0 && (
            <button
              type="button"
              onClick={handleJumpToNextFlagged}
              className="inline-flex items-center gap-1.5 text-xs font-black text-amber-700 dark:text-amber-300 bg-amber-500/15 border border-amber-500/40 px-2.5 py-1 rounded-lg hover:bg-amber-500/25 transition-colors"
            >
              <Flag className="w-3.5 h-3.5 fill-amber-500 text-amber-500" />
              <span>
                {language === 'hi'
                  ? `फ़्लैग किए गए देखें (${flaggedIndices.length})`
                  : `Revisit Flagged (${flaggedIndices.length})`}
              </span>
            </button>
          )}
          {lastSavedAt && Object.keys(userAnswers).length > 0 && (
            <span
              title={new Date(lastSavedAt).toLocaleString()}
              className="inline-flex items-center gap-1 text-[11px] font-bold text-emerald-700 dark:text-emerald-400 bg-emerald-500/10 border border-emerald-500/30 px-2.5 py-0.5 rounded-lg"
            >
              <Save className="w-3 h-3 shrink-0" />
              <span>
                {language === 'hi' ? 'प्रगति स्वतः सहेजी गई' : 'Progress auto-saved'}
              </span>
            </span>
          )}
        </div>
        <button
          type="button"
          onClick={() => setShowConfirmSubmit(true)}
          className="bg-emerald-500 hover:bg-emerald-400 text-tm-accent-fg font-black text-sm px-5 py-2 rounded-xl shadow-md active:scale-95 transition-all"
        >
          {t('submitTest')}
        </button>
      </div>

      {/* CONFIRM SUBMIT MODAL */}
      {showConfirmSubmit && (
        <div className="fixed inset-0 z-50 bg-black/75 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-tm-surface border-2 border-tm-accent rounded-2xl max-w-md w-full p-6 space-y-5 shadow-2xl text-center animate-in zoom-in-95 max-h-[90vh] overflow-y-auto">
            <div className="w-14 h-14 rounded-full bg-tm-accent/20 border-2 border-tm-accent flex items-center justify-center text-tm-accent mx-auto">
              <AlertCircle className="w-8 h-8 text-tm-accent" />
            </div>

            <div className="space-y-1">
              <h3 className="text-2xl font-black text-tm-text">{t('submitTest')}</h3>
              <p className="text-tm-text-soft text-sm">
                {t('confirmSubmit')}
              </p>
            </div>

            <div className="bg-tm-bg p-4 rounded-xl border border-tm-border grid grid-cols-2 sm:grid-cols-4 gap-2 text-center text-xs">
              <div>
                <span className="text-tm-text-muted block">{t('totalQuestions')}</span>
                <span className="text-lg font-black text-tm-text">{questions.length}</span>
              </div>
              <div>
                <span className="text-tm-text-muted block">{t('attempted')}</span>
                <span className="text-lg font-black text-emerald-700 dark:text-emerald-400">{Object.keys(userAnswers).length}</span>
              </div>
              <div>
                <span className="text-tm-text-muted block">{t('skipped')}</span>
                <span className="text-lg font-black text-tm-text-soft">{questions.length - Object.keys(userAnswers).length}</span>
              </div>
              <div>
                <span className="text-tm-text-muted block">{language === 'hi' ? 'फ़्लैग' : 'Flagged'}</span>
                <span className="text-lg font-black text-amber-600 dark:text-amber-400">{flaggedIndices.length}</span>
              </div>
            </div>

            {flaggedIndices.length > 0 && (
              <div className="bg-amber-500/10 border border-amber-500/40 rounded-xl p-3.5 text-left space-y-2.5">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs font-black text-amber-800 dark:text-amber-300 flex items-center gap-1.5">
                    <Flag className="w-3.5 h-3.5 fill-amber-500 text-amber-500 shrink-0" />
                    {language === 'hi'
                      ? `${flaggedIndices.length} फ़्लैग किए गए प्रश्न — सबमिट करने से पहले देखें:`
                      : `${flaggedIndices.length} Flagged Question${flaggedIndices.length > 1 ? 's' : ''} — Revisit before submitting:`}
                  </span>
                </div>
                <div className="flex flex-wrap gap-1.5 max-h-28 overflow-y-auto">
                  {flaggedIndices.map((idx) => (
                    <button
                      key={idx}
                      type="button"
                      onClick={() => {
                        setCurrentIndex(idx);
                        setShowConfirmSubmit(false);
                      }}
                      className="px-2.5 py-1 rounded-lg bg-amber-500 hover:bg-amber-400 text-slate-950 font-black text-xs transition-colors flex items-center gap-1"
                    >
                      <span>{language === 'hi' ? `प्र.${idx + 1}` : `Q.${idx + 1}`}</span>
                      <span className="text-[10px] opacity-80">
                        {userAnswers[idx] !== undefined ? '✓' : '•'}
                      </span>
                    </button>
                  ))}
                </div>
              </div>
            )}

            <div className="grid grid-cols-2 gap-3 pt-2">
              <button
                type="button"
                onClick={() => setShowConfirmSubmit(false)}
                className="py-3 px-4 rounded-xl font-bold text-sm bg-tm-surface-alt text-tm-text-soft hover:text-tm-text border border-tm-border"
              >
                {t('cancel')}
              </button>
              <button
                type="button"
                onClick={() => {
                  setShowConfirmSubmit(false);
                  handleSubmitTest();
                }}
                className="py-3 px-4 rounded-xl font-black text-sm bg-tm-accent hover:bg-tm-accent-hover text-tm-accent-fg shadow-lg shadow-tm-accent/25"
              >
                {t('submitTest')}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* AI-DRIVEN CARTOON TEACHER ANIMATION OVERLAY */}
      <QuizTeacherOverlay
        isOpen={teacherOverlayOpen}
        isMinimized={teacherOverlayMinimized}
        onToggleMinimize={() => setTeacherOverlayMinimized((v) => !v)}
        onClose={() => {
          teacherAbortRef.current?.abort();
          setTeacherOverlayOpen(false);
        }}
        triggerType={teacherTrigger}
        questionIndex={currentIndex}
        sectionLabel={teacherSectionLabel}
        language={language}
        profilePhotoUrl={currentUser?.photoUrl}
        loading={teacherLoading}
        error={teacherError}
        feedback={teacherFeedback}
        onRetry={() => {
          unlockTeacherAudio();
          if (lastTeacherPayload) {
            void requestTeacherFeedback(
              lastTeacherPayload.trigger,
              lastTeacherPayload.qIdx,
              lastTeacherPayload.sectionInfo
            );
          } else {
            void requestTeacherFeedback(teacherTrigger, currentIndex);
          }
        }}
      />

    </div>
  );
};

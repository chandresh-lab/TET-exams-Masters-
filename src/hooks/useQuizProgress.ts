import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { ExamFilter, Question } from '../types';

export const QUIZ_PROGRESS_STORAGE_KEY = 'tet_master_quiz_progress_v1';
export const QUIZ_PROGRESS_UPDATED_EVENT = 'tet-quiz-progress-updated';

export interface SavedQuizProgress {
  sessionKey: string;
  userId: string;
  filter: ExamFilter;
  mode: 'practice' | 'mock';
  questionIds: string[];
  currentIndex: number;
  userAnswers: Record<number, number>;
  markedForReview: Record<number, boolean>;
  showExplanation: Record<number, boolean>;
  secondsRemaining: number;
  totalQuestions: number;
  answeredCount: number;
  savedAt: string;
}

export function buildQuizSessionKey(
  userId: string,
  filter: ExamFilter,
  mode: 'practice' | 'mock'
): string {
  return [
    userId || 'guest-user',
    filter.exam,
    filter.year,
    filter.paper,
    filter.subject || 'all',
    filter.difficulty || 'all',
    mode,
  ].join('::');
}

function readAllSavedSessions(): Record<string, SavedQuizProgress> {
  if (typeof window === 'undefined') return {};
  try {
    const raw = window.localStorage.getItem(QUIZ_PROGRESS_STORAGE_KEY);
    if (!raw) return {};
    const parsed = JSON.parse(raw) as Record<string, SavedQuizProgress>;
    return parsed && typeof parsed === 'object' ? parsed : {};
  } catch {
    return {};
  }
}

function writeAllSavedSessions(sessions: Record<string, SavedQuizProgress>): void {
  if (typeof window === 'undefined') return;
  try {
    if (Object.keys(sessions).length === 0) {
      window.localStorage.removeItem(QUIZ_PROGRESS_STORAGE_KEY);
    } else {
      window.localStorage.setItem(QUIZ_PROGRESS_STORAGE_KEY, JSON.stringify(sessions));
    }
    window.dispatchEvent(new CustomEvent(QUIZ_PROGRESS_UPDATED_EVENT));
  } catch (err) {
    console.warn('Quiz progress localStorage write failed:', err);
  }
}

export function getSavedQuizSessions(userId: string): SavedQuizProgress[] {
  const all = readAllSavedSessions();
  const targetUid = userId || 'guest-user';
  return Object.values(all)
    .filter(
      (item) =>
        item &&
        item.userId === targetUid &&
        item.answeredCount > 0 &&
        item.userAnswers &&
        Object.keys(item.userAnswers).length > 0
    )
    .sort((a, b) => new Date(b.savedAt).getTime() - new Date(a.savedAt).getTime());
}

export function getSavedQuizSession(sessionKey: string): SavedQuizProgress | null {
  const all = readAllSavedSessions();
  const entry = all[sessionKey];
  if (!entry || !entry.userAnswers || Object.keys(entry.userAnswers).length === 0) {
    return null;
  }
  return entry;
}

export function deleteSavedQuizSession(sessionKey: string): void {
  const all = readAllSavedSessions();
  if (all[sessionKey]) {
    delete all[sessionKey];
    writeAllSavedSessions(all);
  }
}

interface UseQuizProgressOptions {
  userId: string;
  filter: ExamFilter;
  mode: 'practice' | 'mock';
  questions: Question[];
  currentIndex: number;
  userAnswers: Record<number, number>;
  markedForReview: Record<number, boolean>;
  showExplanation: Record<number, boolean>;
  secondsRemaining: number;
  canAutoSave: boolean;
}

export function useQuizProgress({
  userId,
  filter,
  mode,
  questions,
  currentIndex,
  userAnswers,
  markedForReview,
  showExplanation,
  secondsRemaining,
  canAutoSave,
}: UseQuizProgressOptions) {
  const sessionKey = useMemo(
    () => buildQuizSessionKey(userId, filter, mode),
    [userId, filter.exam, filter.year, filter.paper, filter.subject, filter.difficulty, mode]
  );

  const [initialSavedSession, setInitialSavedSession] = useState<SavedQuizProgress | null>(() =>
    getSavedQuizSession(sessionKey)
  );
  const [lastSavedAt, setLastSavedAt] = useState<string | null>(() => {
    const existing = getSavedQuizSession(sessionKey);
    return existing?.savedAt || null;
  });

  const secondsRef = useRef(secondsRemaining);
  secondsRef.current = secondsRemaining;

  const isCompletedRef = useRef(false);
  const latestStateRef = useRef({
    sessionKey,
    userId,
    filter,
    mode,
    questions,
    currentIndex,
    userAnswers,
    markedForReview,
    showExplanation,
    canAutoSave,
  });

  latestStateRef.current = {
    sessionKey,
    userId,
    filter,
    mode,
    questions,
    currentIndex,
    userAnswers,
    markedForReview,
    showExplanation,
    canAutoSave,
  };

  // Re-check saved session if sessionKey changes
  useEffect(() => {
    isCompletedRef.current = false;
    const found = getSavedQuizSession(sessionKey);
    setInitialSavedSession(found);
    setLastSavedAt(found?.savedAt || null);
  }, [sessionKey]);

  const persistProgressSnapshot = useCallback(() => {
    if (isCompletedRef.current) return;
    const state = latestStateRef.current;
    if (!state.canAutoSave) return;

    const answeredCount = Object.keys(state.userAnswers).length;
    if (answeredCount === 0) {
      deleteSavedQuizSession(state.sessionKey);
      setLastSavedAt(null);
      return;
    }

    const savedAt = new Date().toISOString();
    const payload: SavedQuizProgress = {
      sessionKey: state.sessionKey,
      userId: state.userId || 'guest-user',
      filter: state.filter,
      mode: state.mode,
      questionIds: state.questions.map((q) => q.id),
      currentIndex: Math.min(Math.max(0, state.currentIndex), Math.max(0, state.questions.length - 1)),
      userAnswers: state.userAnswers,
      markedForReview: state.markedForReview,
      showExplanation: state.showExplanation,
      secondsRemaining: secondsRef.current,
      totalQuestions: state.questions.length,
      answeredCount,
      savedAt,
    };

    const all = readAllSavedSessions();
    all[state.sessionKey] = payload;
    writeAllSavedSessions(all);
    setLastSavedAt(savedAt);
  }, []);

  // Auto-save to localStorage every time the user answers a question (or navigates/marks review after answering)
  useEffect(() => {
    if (!canAutoSave || isCompletedRef.current) return;
    const answeredCount = Object.keys(userAnswers).length;
    if (answeredCount === 0) {
      return;
    }
    persistProgressSnapshot();
  }, [canAutoSave, userAnswers, currentIndex, markedForReview, showExplanation, persistProgressSnapshot]);

  // Persist latest remaining timer when unloading/unmounting an unfinished session
  useEffect(() => {
    const handleBeforeUnload = () => {
      if (!isCompletedRef.current && Object.keys(latestStateRef.current.userAnswers).length > 0) {
        persistProgressSnapshot();
      }
    };
    window.addEventListener('beforeunload', handleBeforeUnload);
    return () => {
      window.removeEventListener('beforeunload', handleBeforeUnload);
      handleBeforeUnload();
    };
  }, [persistProgressSnapshot]);

  const clearSavedSession = useCallback(() => {
    isCompletedRef.current = true;
    deleteSavedQuizSession(sessionKey);
    setInitialSavedSession(null);
    setLastSavedAt(null);
  }, [sessionKey]);

  const dismissSavedPrompt = useCallback(() => {
    setInitialSavedSession(null);
  }, []);

  return {
    sessionKey,
    savedSession: initialSavedSession,
    lastSavedAt,
    persistProgressSnapshot,
    clearSavedSession,
    dismissSavedPrompt,
  };
}

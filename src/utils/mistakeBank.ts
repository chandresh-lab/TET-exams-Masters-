import { MistakeRecord, Question } from '../types';
import {
  getLocalMistakeRecords,
  getUserMistakes,
  removeMistakeRecord,
  saveMistakeRecords,
} from '../firebase/db';

export type MistakeEntry = MistakeRecord;

export const MISTAKE_BANK_UPDATED_EVENT = 'tet-master-mistake-bank-updated';

export function getMistakeEntries(uid: string): MistakeEntry[] {
  if (typeof window === 'undefined') return [];
  return getLocalMistakeRecords(uid);
}

export async function fetchSyncedMistakeEntries(uid: string): Promise<MistakeEntry[]> {
  if (typeof window === 'undefined') return [];
  return await getUserMistakes(uid);
}

export function recordMistakeQuestions(
  uid: string,
  wrongPairs: Array<{ question: Question; selectedOptionIndex: number }>
): MistakeEntry[] {
  if (typeof window === 'undefined' || wrongPairs.length === 0) {
    return getMistakeEntries(uid);
  }
  void saveMistakeRecords(uid, wrongPairs).then(() => {
    window.dispatchEvent(new Event(MISTAKE_BANK_UPDATED_EVENT));
  });
  return getMistakeEntries(uid);
}

export function removeMistakeEntry(uid: string, questionId: string): MistakeEntry[] {
  if (typeof window === 'undefined') return [];
  void removeMistakeRecord(uid, questionId).then(() => {
    window.dispatchEvent(new Event(MISTAKE_BANK_UPDATED_EVENT));
  });
  return getLocalMistakeRecords(uid).filter((item) => item.questionId !== questionId);
}

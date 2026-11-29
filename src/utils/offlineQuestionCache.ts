import { registerSW } from 'virtual:pwa-register';
import { Question } from '../types';

export const QUESTION_BANK_CACHE_NAME = 'tet-question-bank-sw-cache';
export const QUESTION_BANK_API_URL = '/api/question-bank.json';
export const QUESTION_BANK_VERSION = '2026.3';

interface CachedQuestionBankPayload {
  version: string;
  syncedAt?: string;
  generatedAt?: string;
  totalCount: number;
  questions: Question[];
}

export interface OfflineCacheStatus {
  swSupported: boolean;
  swActive: boolean;
  cachedCount: number;
  syncedAt: string | null;
}

let swInitialized = false;

/**
 * Registers the Workbox PWA Service Worker and warms the Question Bank runtime cache
 * so students can attempt full 150-question mock tests offline.
 */
export function initQuestionBankServiceWorker(): void {
  if (swInitialized || typeof window === 'undefined') return;
  swInitialized = true;

  if ('serviceWorker' in navigator) {
    try {
      registerSW({
        immediate: true,
        onRegisteredSW(_swUrl, registration) {
          if (registration) {
            void warmQuestionBankSwCache();
          }
        },
        onOfflineReady() {
          window.dispatchEvent(new CustomEvent('tet-sw-offline-ready'));
        },
      });
    } catch (err) {
      console.warn('Service worker registration skipped:', err);
    }
  }

  // Also warm the runtime cache directly if online
  if (typeof navigator !== 'undefined' && navigator.onLine) {
    void warmQuestionBankSwCache();
  }
}

/**
 * Triggers a fetch to /api/question-bank.json (handled via Workbox StaleWhileRevalidate)
 * and ensures Cache Storage holds a valid offline copy.
 */
export async function warmQuestionBankSwCache(): Promise<Question[] | null> {
  if (typeof window === 'undefined') return null;

  try {
    const response = await fetch(QUESTION_BANK_API_URL, { cache: 'no-cache' });
    if (!response.ok) return null;

    const cloneForCache = response.clone();
    const payload = (await response.json()) as CachedQuestionBankPayload;

    if (
      'caches' in window &&
      payload?.version === QUESTION_BANK_VERSION &&
      Array.isArray(payload?.questions)
    ) {
      const cache = await caches.open(QUESTION_BANK_CACHE_NAME);
      await cache.put(QUESTION_BANK_API_URL, cloneForCache);
      window.dispatchEvent(new CustomEvent('tet-sw-cache-updated'));
    }

    return Array.isArray(payload?.questions) ? payload.questions : null;
  } catch {
    return await readQuestionBankFromSwCache();
  }
}

/**
 * Reads cached Question Bank data directly from the Service Worker Cache Storage
 * or via Workbox's cached /api/question-bank.json route.
 */
export async function readQuestionBankFromSwCache(): Promise<Question[] | null> {
  if (typeof window === 'undefined') return null;

  if ('caches' in window) {
    try {
      const cache = await caches.open(QUESTION_BANK_CACHE_NAME);
      const cachedResponse = await cache.match(QUESTION_BANK_API_URL);
      if (cachedResponse) {
        const data = (await cachedResponse.json()) as CachedQuestionBankPayload;
        if (
          data?.version === QUESTION_BANK_VERSION &&
          Array.isArray(data?.questions) &&
          data.questions.length > 0
        ) {
          return data.questions;
        }
      }
    } catch (err) {
      console.warn('SW Cache Storage read notice:', err);
    }
  }

  try {
    const response = await fetch(QUESTION_BANK_API_URL);
    if (!response.ok) return null;
    const data = (await response.json()) as CachedQuestionBankPayload;
    if (data?.version !== QUESTION_BANK_VERSION) return null;
    return Array.isArray(data?.questions) ? data.questions : null;
  } catch {
    return null;
  }
}

/**
 * Writes the latest merged Question Bank (Seed + Firestore + Admin custom edits)
 * directly into the Service Worker Cache Storage so offline exams always reflect latest edits.
 */
export async function syncQuestionBankToSwCache(questions: Question[]): Promise<void> {
  if (typeof window === 'undefined' || !('caches' in window) || questions.length === 0) {
    return;
  }

  try {
    const payload: CachedQuestionBankPayload = {
      version: QUESTION_BANK_VERSION,
      syncedAt: new Date().toISOString(),
      totalCount: questions.length,
      questions,
    };
    const cache = await caches.open(QUESTION_BANK_CACHE_NAME);
    const response = new Response(JSON.stringify(payload), {
      headers: {
        'Content-Type': 'application/json',
        'Cache-Control': 'public, max-age=2592000',
      },
    });
    await cache.put(QUESTION_BANK_API_URL, response);
    window.dispatchEvent(new CustomEvent('tet-sw-cache-updated'));
  } catch (err) {
    console.warn('SW cache sync skipped:', err);
  }
}

/**
 * Inspects current Service Worker registration and cached Question Bank count.
 */
export async function getOfflineQuestionCacheStatus(): Promise<OfflineCacheStatus> {
  if (typeof window === 'undefined') {
    return { swSupported: false, swActive: false, cachedCount: 0, syncedAt: null };
  }

  const swSupported = 'serviceWorker' in navigator;
  let swActive = false;

  if (swSupported) {
    try {
      const reg = await navigator.serviceWorker.getRegistration();
      swActive = Boolean(navigator.serviceWorker.controller || reg?.active);
    } catch {
      swActive = Boolean(navigator.serviceWorker.controller);
    }
  }

  let cachedCount = 0;
  let syncedAt: string | null = null;

  if ('caches' in window) {
    try {
      const cache = await caches.open(QUESTION_BANK_CACHE_NAME);
      const match = await cache.match(QUESTION_BANK_API_URL);
      if (match) {
        const data = (await match.json()) as CachedQuestionBankPayload;
        cachedCount = Array.isArray(data?.questions) ? data.questions.length : 0;
        syncedAt = data?.syncedAt || data?.generatedAt || null;
      }
    } catch {
      // Ignore cache inspection failures
    }
  }

  return { swSupported, swActive, cachedCount, syncedAt };
}

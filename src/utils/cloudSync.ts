import {
  collection,
  deleteDoc,
  disableNetwork,
  doc,
  enableNetwork,
  getDoc,
  getDocs,
  onSnapshot,
  query,
  setDoc,
  where,
  type Unsubscribe,
} from 'firebase/firestore';
import { onAuthStateChanged } from 'firebase/auth';
import {
  auth,
  db,
  buildFirestoreErrorInfo,
  OperationType,
  ensureFirestoreReachable,
  isFirestoreNetworkUsable,
  markFirestoreUnavailable,
  resetFirestoreReachability,
} from '../firebase/config';
import {
  AppNotification,
  BookmarkedQuestion,
  MistakeRecord,
  PaymentRecord,
  Question,
  ScoreCard,
  UserProfile,
} from '../types';
import { syncQuestionBankToSwCache } from './offlineQuestionCache';
import {
  buildClientAuthHeaders,
  buildSyncAuthHeaders,
  hasAvailableAuthCredential,
} from './authHeaders';
import { getAuthSessionToken } from './otpService';

export interface TelemetryRecord {
  id: string;
  userId: string;
  eventType: 'quiz_completed' | 'quiz_started' | 'question_answered' | 'login' | 'daily_streak_updated';
  timestamp: string;
  details?: Record<string, any>;
}

export const CLOUD_UPDATED_EVENT = 'tet-cloud-data-updated';

export const STORAGE_KEYS = {
  USERS: 'tet_master_users_v2',
  SCORECARDS: 'tet_master_scorecards_v2',
  DELETED_SCORECARDS: 'tet_master_deleted_scorecards_v1',
  PAYMENTS: 'tet_master_payments_v2',
  TELEMETRY: 'tet_master_telemetry_v1',
  CUSTOM_QUESTIONS: 'tet_master_custom_questions_v3',
  DELETED_QUESTIONS: 'tet_master_deleted_questions_v3',
  NOTIFICATIONS: 'tet_master_notifications_v1',
  DELETED_NOTIFICATIONS: 'tet_master_deleted_notifications_v1',
  BOOKMARKS: 'tet_master_bookmarks_v1',
  DELETED_BOOKMARKS: 'tet_master_deleted_bookmarks_v1',
  MISTAKES: 'tet_master_mistakes_v1',
  DELETED_MISTAKES: 'tet_master_deleted_mistakes_v1',
  SESSION_USER: 'tet_master_session_user',
  OUTBOX: 'tet_master_sync_outbox_v1',
  LAST_SYNC_AT: 'tet_master_last_cloud_sync_at_v1',
  BOOTSTRAP_DONE: 'tet_master_cloud_bootstrap_done_v1',
} as const;

export interface CloudSyncOutbox {
  users: Record<string, UserProfile>;
  deletedUserIds: string[];
  scoreCards: Record<string, ScoreCard>;
  deletedScoreCardIds: string[];
  payments: Record<string, PaymentRecord>;
  telemetry: Record<string, TelemetryRecord>;
  questions: Record<string, Question>;
  deletedQuestionIds: string[];
  notifications: Record<string, AppNotification>;
  deletedNotificationIds: string[];
  bookmarks: Record<string, BookmarkedQuestion>;
  deletedBookmarkIds: string[];
  mistakes: Record<string, MistakeRecord>;
  deletedMistakeIds: string[];
}

const EMPTY_OUTBOX: CloudSyncOutbox = {
  users: {},
  deletedUserIds: [],
  scoreCards: {},
  deletedScoreCardIds: [],
  payments: {},
  telemetry: {},
  questions: {},
  deletedQuestionIds: [],
  notifications: {},
  deletedNotificationIds: [],
  bookmarks: {},
  deletedBookmarkIds: [],
  mistakes: {},
  deletedMistakeIds: [],
};

const ADMIN_EMAILS = new Set(['aaravitssolutions@gmail.com', 'admin@aaravitsolutions.com']);
const FIREBASE_TIMEOUT_MS = 5500;

let verifiedFirestoreAdminUid: string | null = null;
let flushInFlight: Promise<boolean> | null = null;
let pullInFlight: Promise<boolean> | null = null;
let debounceFlushTimer: ReturnType<typeof setTimeout> | null = null;
let autoSyncInitialized = false;
let realtimeUnsubs: Unsubscribe[] = [];
let realtimeBoundKey: string | null = null;
let activeUserGetter: (() => UserProfile | null) | null = null;

function readLocal<T>(key: string, fallback: T): T {
  if (typeof window === 'undefined') return fallback;
  try {
    const raw = localStorage.getItem(key);
    if (!raw) return fallback;
    return JSON.parse(raw) as T;
  } catch {
    return fallback;
  }
}

function writeLocal<T>(key: string, value: T): void {
  if (typeof window === 'undefined') return;
  try {
    localStorage.setItem(key, JSON.stringify(value));
  } catch (err) {
    console.warn('Local storage write error:', key, err);
  }
}

function readOutbox(): CloudSyncOutbox {
  const parsed = readLocal<Partial<CloudSyncOutbox>>(STORAGE_KEYS.OUTBOX, {});
  return {
    users: parsed.users || {},
    deletedUserIds: Array.isArray(parsed.deletedUserIds) ? parsed.deletedUserIds : [],
    scoreCards: parsed.scoreCards || {},
    deletedScoreCardIds: Array.isArray(parsed.deletedScoreCardIds) ? parsed.deletedScoreCardIds : [],
    payments: parsed.payments || {},
    telemetry: parsed.telemetry || {},
    questions: parsed.questions || {},
    deletedQuestionIds: Array.isArray(parsed.deletedQuestionIds) ? parsed.deletedQuestionIds : [],
    notifications: parsed.notifications || {},
    deletedNotificationIds: Array.isArray(parsed.deletedNotificationIds) ? parsed.deletedNotificationIds : [],
    bookmarks: parsed.bookmarks || {},
    deletedBookmarkIds: Array.isArray(parsed.deletedBookmarkIds) ? parsed.deletedBookmarkIds : [],
    mistakes: parsed.mistakes || {},
    deletedMistakeIds: Array.isArray(parsed.deletedMistakeIds) ? parsed.deletedMistakeIds : [],
  };
}

function writeOutbox(outbox: CloudSyncOutbox): void {
  writeLocal(STORAGE_KEYS.OUTBOX, outbox);
}

function hasOutboxItems(outbox: CloudSyncOutbox): boolean {
  return (
    Object.keys(outbox.users).length > 0 ||
    outbox.deletedUserIds.length > 0 ||
    Object.keys(outbox.scoreCards).length > 0 ||
    outbox.deletedScoreCardIds.length > 0 ||
    Object.keys(outbox.payments).length > 0 ||
    Object.keys(outbox.telemetry).length > 0 ||
    Object.keys(outbox.questions).length > 0 ||
    outbox.deletedQuestionIds.length > 0 ||
    Object.keys(outbox.notifications).length > 0 ||
    outbox.deletedNotificationIds.length > 0 ||
    Object.keys(outbox.bookmarks).length > 0 ||
    outbox.deletedBookmarkIds.length > 0 ||
    Object.keys(outbox.mistakes).length > 0 ||
    outbox.deletedMistakeIds.length > 0
  );
}

export function isOnline(): boolean {
  return typeof navigator === 'undefined' ? true : navigator.onLine !== false;
}

export function isFirebaseAdminUser(): boolean {
  const fbUser = auth.currentUser;
  if (!fbUser) return false;
  if (verifiedFirestoreAdminUid === fbUser.uid) return true;
  const email = (fbUser.email || '').trim().toLowerCase();
  return Boolean(fbUser.emailVerified && ADMIN_EMAILS.has(email));
}

async function resolveFirebaseAdminFlag(): Promise<boolean> {
  const fbUser = auth.currentUser;
  if (!fbUser) return false;
  if (isFirebaseAdminUser()) return true;
  if (!isFirestoreNetworkUsable()) return false;
  try {
    const adminSnap = await withTimeout(getDoc(doc(db, 'admins', fbUser.uid)), 3000);
    if (adminSnap.exists()) {
      verifiedFirestoreAdminUid = fbUser.uid;
      return true;
    }
  } catch (err) {
    markFirestoreUnavailable(err);
  }
  return false;
}

async function withTimeout<T>(promise: Promise<T>, ms = FIREBASE_TIMEOUT_MS): Promise<T> {
  if (!isOnline()) throw new Error('Client is offline');
  let timer: ReturnType<typeof setTimeout> | undefined;
  try {
    return await Promise.race([
      promise,
      new Promise<T>((_, reject) => {
        timer = setTimeout(() => {
          const timeoutErr = new Error('Cloud operation timeout');
          markFirestoreUnavailable(timeoutErr);
          reject(timeoutErr);
        }, ms);
      }),
    ]);
  } catch (err) {
    markFirestoreUnavailable(err);
    throw err;
  } finally {
    if (timer !== undefined) clearTimeout(timer);
  }
}

function getRecordTimestamp(record: any, fields: string[]): number {
  if (!record || typeof record !== 'object') return 0;
  for (const field of fields) {
    const val = record[field];
    if (val) {
      const ms = new Date(val).getTime();
      if (!Number.isNaN(ms)) return ms;
    }
  }
  return 0;
}

function pickNewer<T extends Record<string, any>>(existing: T | undefined, incoming: T, dateFields: string[]): T {
  if (!existing) return incoming;
  return getRecordTimestamp(incoming, dateFields) >= getRecordTimestamp(existing, dateFields)
    ? { ...existing, ...incoming }
    : existing;
}

function isProfileAdmin(user?: UserProfile | null): boolean {
  if (!user) return false;
  const email = (user.email || '').trim().toLowerCase();
  const digits = (user.mobile || '').replace(/[^\d]/g, '');
  return (
    user.role === 'admin' ||
    ADMIN_EMAILS.has(email) ||
    digits === '917607640067' ||
    digits === '7607640067'
  );
}

function emitCloudUpdated(): void {
  if (typeof window !== 'undefined') {
    window.dispatchEvent(new CustomEvent(CLOUD_UPDATED_EVENT));
  }
}

async function refreshQuestionBankSwCache(): Promise<void> {
  const customMap = readLocal<Record<string, Question>>(STORAGE_KEYS.CUSTOM_QUESTIONS, {});
  const deletedSet = new Set(readLocal<string[]>(STORAGE_KEYS.DELETED_QUESTIONS, []));
  const merged = new Map<string, Question>();

  const { SEED_QUESTIONS } = await import('../data/seedQuestions');
  SEED_QUESTIONS.forEach((q) => {
    if (!deletedSet.has(q.id)) merged.set(q.id, q);
  });
  Object.values(customMap).forEach((q) => {
    if (q?.id && !deletedSet.has(q.id)) merged.set(q.id, q);
  });

  await syncQuestionBankToSwCache(Array.from(merged.values()));
}

/**
 * Queues a local mutation into the persistent sync outbox and immediately schedules a background cloud flush.
 */
export function enqueueCloudMutation(patch: Partial<CloudSyncOutbox>, flushImmediately = false): void {
  const outbox = readOutbox();

  if (patch.users) {
    const delSet = new Set(outbox.deletedUserIds);
    Object.entries(patch.users).forEach(([uid, profile]) => {
      outbox.users[uid] = profile;
      delSet.delete(uid);
    });
    outbox.deletedUserIds = Array.from(delSet);
  }
  if (patch.deletedUserIds) {
    const delSet = new Set(outbox.deletedUserIds);
    patch.deletedUserIds.forEach((uid) => {
      delete outbox.users[uid];
      delSet.add(uid);
    });
    outbox.deletedUserIds = Array.from(delSet);
  }
  if (patch.scoreCards) {
    const delSet = new Set(outbox.deletedScoreCardIds);
    Object.entries(patch.scoreCards).forEach(([id, card]) => {
      outbox.scoreCards[id] = card;
      delSet.delete(id);
    });
    outbox.deletedScoreCardIds = Array.from(delSet);
  }
  if (patch.deletedScoreCardIds) {
    const delSet = new Set(outbox.deletedScoreCardIds);
    patch.deletedScoreCardIds.forEach((id) => {
      delete outbox.scoreCards[id];
      delSet.add(id);
    });
    outbox.deletedScoreCardIds = Array.from(delSet);
  }
  if (patch.payments) {
    Object.entries(patch.payments).forEach(([id, pay]) => {
      outbox.payments[id] = pay;
    });
  }
  if (patch.telemetry) {
    Object.entries(patch.telemetry).forEach(([id, log]) => {
      outbox.telemetry[id] = log;
    });
  }
  if (patch.questions) {
    const delSet = new Set(outbox.deletedQuestionIds);
    Object.entries(patch.questions).forEach(([id, q]) => {
      outbox.questions[id] = q;
      delSet.delete(id);
    });
    outbox.deletedQuestionIds = Array.from(delSet);
  }
  if (patch.deletedQuestionIds) {
    const delSet = new Set(outbox.deletedQuestionIds);
    patch.deletedQuestionIds.forEach((id) => {
      delete outbox.questions[id];
      delSet.add(id);
    });
    outbox.deletedQuestionIds = Array.from(delSet);
  }
  if (patch.notifications) {
    const delSet = new Set(outbox.deletedNotificationIds);
    Object.entries(patch.notifications).forEach(([id, notif]) => {
      outbox.notifications[id] = notif;
      delSet.delete(id);
    });
    outbox.deletedNotificationIds = Array.from(delSet);
  }
  if (patch.deletedNotificationIds) {
    const delSet = new Set(outbox.deletedNotificationIds);
    patch.deletedNotificationIds.forEach((id) => {
      delete outbox.notifications[id];
      delSet.add(id);
    });
    outbox.deletedNotificationIds = Array.from(delSet);
  }
  if (patch.bookmarks) {
    const delSet = new Set(outbox.deletedBookmarkIds);
    Object.entries(patch.bookmarks).forEach(([id, bm]) => {
      outbox.bookmarks[id] = bm;
      delSet.delete(id);
    });
    outbox.deletedBookmarkIds = Array.from(delSet);
  }
  if (patch.deletedBookmarkIds) {
    const delSet = new Set(outbox.deletedBookmarkIds);
    patch.deletedBookmarkIds.forEach((id) => {
      delete outbox.bookmarks[id];
      delSet.add(id);
    });
    outbox.deletedBookmarkIds = Array.from(delSet);
  }
  if (patch.mistakes) {
    const delSet = new Set(outbox.deletedMistakeIds);
    Object.entries(patch.mistakes).forEach(([id, mk]) => {
      outbox.mistakes[id] = mk;
      delSet.delete(id);
    });
    outbox.deletedMistakeIds = Array.from(delSet);
  }
  if (patch.deletedMistakeIds) {
    const delSet = new Set(outbox.deletedMistakeIds);
    patch.deletedMistakeIds.forEach((id) => {
      delete outbox.mistakes[id];
      delSet.add(id);
    });
    outbox.deletedMistakeIds = Array.from(delSet);
  }

  writeOutbox(outbox);

  if (flushImmediately) {
    if (debounceFlushTimer) {
      clearTimeout(debounceFlushTimer);
      debounceFlushTimer = null;
    }
    void flushCloudOutbox();
  } else {
    if (debounceFlushTimer) clearTimeout(debounceFlushTimer);
    debounceFlushTimer = setTimeout(() => {
      debounceFlushTimer = null;
      void flushCloudOutbox();
    }, 350);
  }
}

async function flushAuthorizedItemsToFirestore(snapshot: CloudSyncOutbox): Promise<void> {
  const fbUser = auth.currentUser;
  if (!fbUser || !isOnline() || !isFirestoreNetworkUsable()) return;
  const reachable = await ensureFirestoreReachable();
  if (!reachable || !isFirestoreNetworkUsable()) return;

  const fbAdmin = await resolveFirebaseAdminFlag();
  const tasks: Promise<void>[] = [];

  for (const profile of Object.values(snapshot.users)) {
    if (fbAdmin || profile.uid === fbUser.uid) {
      tasks.push(
        setDoc(doc(db, 'users', profile.uid), profile, { merge: true }).catch((err) => {
          console.warn('Firestore user sync notice:', buildFirestoreErrorInfo(err, OperationType.WRITE, `users/${profile.uid}`));
        })
      );
      if (fbAdmin && isProfileAdmin(profile)) {
        tasks.push(
          setDoc(
            doc(db, 'admins', profile.uid),
            { email: profile.email, grantedAt: new Date().toISOString() },
            { merge: true }
          ).catch(() => {})
        );
      }
    }
  }

  if (fbAdmin) {
    for (const uid of snapshot.deletedUserIds) {
      tasks.push(
        deleteDoc(doc(db, 'users', uid)).catch((err) => {
          console.warn('Firestore user delete notice:', buildFirestoreErrorInfo(err, OperationType.DELETE, `users/${uid}`));
        })
      );
    }
  }

  for (const sc of Object.values(snapshot.scoreCards)) {
    if (fbAdmin || sc.userId === fbUser.uid) {
      tasks.push(
        setDoc(doc(db, 'scoreCards', sc.id), sc, { merge: true }).catch((err) => {
          console.warn('Firestore scoreCard sync notice:', buildFirestoreErrorInfo(err, OperationType.WRITE, `scoreCards/${sc.id}`));
        })
      );
    }
  }

  if (fbAdmin) {
    for (const scId of snapshot.deletedScoreCardIds) {
      tasks.push(
        deleteDoc(doc(db, 'scoreCards', scId)).catch((err) => {
          console.warn('Firestore scoreCard delete notice:', buildFirestoreErrorInfo(err, OperationType.DELETE, `scoreCards/${scId}`));
        })
      );
    }
  }

  for (const p of Object.values(snapshot.payments)) {
    if (fbAdmin || p.userId === fbUser.uid) {
      tasks.push(
        setDoc(doc(db, 'payments', p.id), p, { merge: true }).catch((err) => {
          console.warn('Firestore payment sync notice:', buildFirestoreErrorInfo(err, OperationType.WRITE, `payments/${p.id}`));
        })
      );
    }
  }

  for (const t of Object.values(snapshot.telemetry)) {
    if (fbAdmin || t.userId === fbUser.uid) {
      tasks.push(
        setDoc(doc(db, 'telemetry', t.id), t, { merge: true }).catch((err) => {
          console.warn('Firestore telemetry sync notice:', buildFirestoreErrorInfo(err, OperationType.WRITE, `telemetry/${t.id}`));
        })
      );
    }
  }

  for (const bm of Object.values(snapshot.bookmarks)) {
    if (fbAdmin || bm.userId === fbUser.uid) {
      tasks.push(
        setDoc(doc(db, 'bookmarks', bm.id), bm, { merge: true }).catch((err) => {
          console.warn('Firestore bookmark sync notice:', buildFirestoreErrorInfo(err, OperationType.WRITE, `bookmarks/${bm.id}`));
        })
      );
    }
  }

  for (const bmId of snapshot.deletedBookmarkIds) {
    tasks.push(
      deleteDoc(doc(db, 'bookmarks', bmId)).catch((err) => {
        console.warn('Firestore bookmark delete notice:', buildFirestoreErrorInfo(err, OperationType.DELETE, `bookmarks/${bmId}`));
      })
    );
  }

  for (const mk of Object.values(snapshot.mistakes)) {
    if (fbAdmin || mk.userId === fbUser.uid) {
      tasks.push(
        setDoc(doc(db, 'mistakes', mk.id), mk, { merge: true }).catch((err) => {
          console.warn('Firestore mistake sync notice:', buildFirestoreErrorInfo(err, OperationType.WRITE, `mistakes/${mk.id}`));
        })
      );
    }
  }

  for (const mkId of snapshot.deletedMistakeIds) {
    tasks.push(
      deleteDoc(doc(db, 'mistakes', mkId)).catch((err) => {
        console.warn('Firestore mistake delete notice:', buildFirestoreErrorInfo(err, OperationType.DELETE, `mistakes/${mkId}`));
      })
    );
  }

  if (fbAdmin) {
    for (const q of Object.values(snapshot.questions)) {
      tasks.push(
        setDoc(doc(db, 'questions', q.id), q, { merge: true }).catch((err) => {
          console.warn('Firestore question sync notice:', buildFirestoreErrorInfo(err, OperationType.WRITE, `questions/${q.id}`));
        })
      );
    }
    for (const qId of snapshot.deletedQuestionIds) {
      tasks.push(
        deleteDoc(doc(db, 'questions', qId)).catch((err) => {
          console.warn('Firestore question delete notice:', buildFirestoreErrorInfo(err, OperationType.DELETE, `questions/${qId}`));
        })
      );
    }
    for (const n of Object.values(snapshot.notifications)) {
      tasks.push(
        setDoc(doc(db, 'notifications', n.id), n, { merge: true }).catch((err) => {
          console.warn('Firestore notification sync notice:', buildFirestoreErrorInfo(err, OperationType.WRITE, `notifications/${n.id}`));
        })
      );
    }
    for (const nId of snapshot.deletedNotificationIds) {
      tasks.push(
        deleteDoc(doc(db, 'notifications', nId)).catch((err) => {
          console.warn('Firestore notification delete notice:', buildFirestoreErrorInfo(err, OperationType.DELETE, `notifications/${nId}`));
        })
      );
    }
  }

  if (tasks.length > 0) {
    await Promise.allSettled(tasks);
  }
}

/**
 * Flushes queued local mutations to both the durable cloud API (/api/cloud/push)
 * and Firestore (when authenticated). Leaves outbox intact on network failure so zero data is ever lost.
 */
export async function flushCloudOutbox(): Promise<boolean> {
  if (typeof window === 'undefined' || !isOnline()) return false;
  if (flushInFlight) return flushInFlight;

  flushInFlight = (async () => {
    try {
      const snapshot = readOutbox();
      if (!hasOutboxItems(snapshot)) return true;
      if (!hasAvailableAuthCredential()) return false;

      const payload = {
        users: Object.values(snapshot.users),
        deletedUserIds: snapshot.deletedUserIds,
        scoreCards: Object.values(snapshot.scoreCards),
        deletedScoreCardIds: snapshot.deletedScoreCardIds,
        payments: Object.values(snapshot.payments),
        telemetry: Object.values(snapshot.telemetry),
        questions: Object.values(snapshot.questions),
        deletedQuestionIds: snapshot.deletedQuestionIds,
        notifications: Object.values(snapshot.notifications),
        deletedNotificationIds: snapshot.deletedNotificationIds,
        bookmarks: Object.values(snapshot.bookmarks),
        deletedBookmarkIds: snapshot.deletedBookmarkIds,
        mistakes: Object.values(snapshot.mistakes),
        deletedMistakeIds: snapshot.deletedMistakeIds,
      };

      const headers = await buildClientAuthHeaders();
      const res = await fetch('/api/cloud/push', {
        method: 'POST',
        headers,
        body: JSON.stringify(payload),
      });

      if (!res.ok) {
        return false;
      }

      // Also push authorized items to Firestore (offline-capable via IndexedDB persistence)
      void flushAuthorizedItemsToFirestore(snapshot);

      // Re-read current outbox in case new mutations arrived while fetch was in flight
      const latestOutbox = readOutbox();
      const nextOutbox: CloudSyncOutbox = {
        users: { ...latestOutbox.users },
        deletedUserIds: latestOutbox.deletedUserIds.filter((id) => !snapshot.deletedUserIds.includes(id)),
        scoreCards: { ...latestOutbox.scoreCards },
        deletedScoreCardIds: latestOutbox.deletedScoreCardIds.filter(
          (id) => !snapshot.deletedScoreCardIds.includes(id)
        ),
        payments: { ...latestOutbox.payments },
        telemetry: { ...latestOutbox.telemetry },
        questions: { ...latestOutbox.questions },
        deletedQuestionIds: latestOutbox.deletedQuestionIds.filter((id) => !snapshot.deletedQuestionIds.includes(id)),
        notifications: { ...latestOutbox.notifications },
        deletedNotificationIds: latestOutbox.deletedNotificationIds.filter(
          (id) => !snapshot.deletedNotificationIds.includes(id)
        ),
        bookmarks: { ...latestOutbox.bookmarks },
        deletedBookmarkIds: latestOutbox.deletedBookmarkIds.filter(
          (id) => !snapshot.deletedBookmarkIds.includes(id)
        ),
        mistakes: { ...latestOutbox.mistakes },
        deletedMistakeIds: latestOutbox.deletedMistakeIds.filter(
          (id) => !snapshot.deletedMistakeIds.includes(id)
        ),
      };

      Object.entries(snapshot.users).forEach(([k, v]) => {
        if (nextOutbox.users[k] === v || JSON.stringify(nextOutbox.users[k]) === JSON.stringify(v)) {
          delete nextOutbox.users[k];
        }
      });
      Object.entries(snapshot.scoreCards).forEach(([k, v]) => {
        if (JSON.stringify(nextOutbox.scoreCards[k]) === JSON.stringify(v)) {
          delete nextOutbox.scoreCards[k];
        }
      });
      Object.entries(snapshot.payments).forEach(([k, v]) => {
        if (JSON.stringify(nextOutbox.payments[k]) === JSON.stringify(v)) {
          delete nextOutbox.payments[k];
        }
      });
      Object.entries(snapshot.telemetry).forEach(([k, v]) => {
        if (JSON.stringify(nextOutbox.telemetry[k]) === JSON.stringify(v)) {
          delete nextOutbox.telemetry[k];
        }
      });
      Object.entries(snapshot.questions).forEach(([k, v]) => {
        if (JSON.stringify(nextOutbox.questions[k]) === JSON.stringify(v)) {
          delete nextOutbox.questions[k];
        }
      });
      Object.entries(snapshot.notifications).forEach(([k, v]) => {
        if (JSON.stringify(nextOutbox.notifications[k]) === JSON.stringify(v)) {
          delete nextOutbox.notifications[k];
        }
      });
      Object.entries(snapshot.bookmarks).forEach(([k, v]) => {
        if (JSON.stringify(nextOutbox.bookmarks[k]) === JSON.stringify(v)) {
          delete nextOutbox.bookmarks[k];
        }
      });
      Object.entries(snapshot.mistakes).forEach(([k, v]) => {
        if (JSON.stringify(nextOutbox.mistakes[k]) === JSON.stringify(v)) {
          delete nextOutbox.mistakes[k];
        }
      });

      writeOutbox(nextOutbox);
      writeLocal(STORAGE_KEYS.LAST_SYNC_AT, new Date().toISOString());

      // If more items arrived during flight, flush again
      if (hasOutboxItems(nextOutbox)) {
        setTimeout(() => void flushCloudOutbox(), 250);
      }

      return true;
    } catch {
      return false;
    } finally {
      flushInFlight = null;
    }
  })();

  return flushInFlight;
}

interface CloudDatasetBundle {
  users?: UserProfile[];
  scoreCards?: ScoreCard[];
  deletedScoreCardIds?: string[];
  payments?: PaymentRecord[];
  telemetry?: TelemetryRecord[];
  questions?: Question[];
  deletedQuestionIds?: string[];
  notifications?: AppNotification[];
  deletedNotificationIds?: string[];
  bookmarks?: BookmarkedQuestion[];
  deletedBookmarkIds?: string[];
  mistakes?: MistakeRecord[];
  deletedMistakeIds?: string[];
}

function mergeCloudDatasetIntoLocal(bundle: CloudDatasetBundle, activeUser: UserProfile | null): boolean {
  let changed = false;
  const outbox = readOutbox();
  const pendingDeletedUsers = new Set(outbox.deletedUserIds);
  const pendingDeletedScoreCards = new Set(outbox.deletedScoreCardIds);
  const pendingDeletedQuestions = new Set(outbox.deletedQuestionIds);
  const pendingDeletedNotifs = new Set(outbox.deletedNotificationIds);
  const pendingDeletedBookmarks = new Set(outbox.deletedBookmarkIds);
  const pendingDeletedMistakes = new Set(outbox.deletedMistakeIds);

  // 1. Merge Users
  if (Array.isArray(bundle.users) && bundle.users.length > 0) {
    const localUsers = readLocal<Record<string, UserProfile>>(STORAGE_KEYS.USERS, {});
    for (const incoming of bundle.users) {
      if (!incoming?.uid || pendingDeletedUsers.has(incoming.uid)) continue;
      if (outbox.users[incoming.uid]) continue;
      const merged = pickNewer(localUsers[incoming.uid], incoming, ['updatedAt', 'lastLoginAt', 'createdAt']);
      if (JSON.stringify(localUsers[incoming.uid]) !== JSON.stringify(merged)) {
        localUsers[incoming.uid] = merged;
        changed = true;
      }
      if (activeUser && activeUser.uid === incoming.uid) {
        const sessionUser = readLocal<UserProfile | null>(STORAGE_KEYS.SESSION_USER, null);
        if (sessionUser && sessionUser.uid === incoming.uid) {
          const nextSession = pickNewer(sessionUser, merged, ['updatedAt', 'lastLoginAt', 'createdAt']);
          if (JSON.stringify(sessionUser) !== JSON.stringify(nextSession)) {
            writeLocal(STORAGE_KEYS.SESSION_USER, nextSession);
            changed = true;
          }
        }
      }
    }
    writeLocal(STORAGE_KEYS.USERS, localUsers);
  }

  // 2. Merge ScoreCards & Deleted ScoreCards (deduplicated by id, newest timestamp wins)
  const deletedScoreCards = new Set(readLocal<string[]>(STORAGE_KEYS.DELETED_SCORECARDS, []));
  if (Array.isArray(bundle.deletedScoreCardIds)) {
    for (const scId of bundle.deletedScoreCardIds) {
      if (!outbox.scoreCards[scId] && !deletedScoreCards.has(scId)) {
        deletedScoreCards.add(scId);
        changed = true;
      }
    }
  }
  const localScoreCardList = readLocal<ScoreCard[]>(STORAGE_KEYS.SCORECARDS, []);
  const scById = new Map<string, ScoreCard>();
  localScoreCardList.forEach((c) => {
    if (c?.id && !deletedScoreCards.has(c.id)) {
      scById.set(c.id, c);
    } else if (c?.id && deletedScoreCards.has(c.id)) {
      changed = true;
    }
  });
  if (Array.isArray(bundle.scoreCards) && bundle.scoreCards.length > 0) {
    for (const incoming of bundle.scoreCards) {
      if (!incoming?.id || outbox.scoreCards[incoming.id] || pendingDeletedScoreCards.has(incoming.id) || deletedScoreCards.has(incoming.id)) {
        continue;
      }
      const prev = scById.get(incoming.id);
      const merged = pickNewer(prev, incoming, ['completedAt']);
      if (JSON.stringify(prev) !== JSON.stringify(merged)) {
        scById.set(incoming.id, merged);
        changed = true;
      }
    }
  }
  const sortedScoreCards = Array.from(scById.values()).sort(
    (a, b) => new Date(b.completedAt).getTime() - new Date(a.completedAt).getTime()
  );
  writeLocal(STORAGE_KEYS.DELETED_SCORECARDS, Array.from(deletedScoreCards));
  writeLocal(STORAGE_KEYS.SCORECARDS, sortedScoreCards);

  // 3. Merge Payments
  if (Array.isArray(bundle.payments) && bundle.payments.length > 0) {
    const localPayments = readLocal<Record<string, PaymentRecord>>(STORAGE_KEYS.PAYMENTS, {});
    for (const incoming of bundle.payments) {
      if (!incoming?.id || outbox.payments[incoming.id]) continue;
      const merged = pickNewer(localPayments[incoming.id], incoming, ['verifiedAt', 'createdAt']);
      if (JSON.stringify(localPayments[incoming.id]) !== JSON.stringify(merged)) {
        localPayments[incoming.id] = merged;
        changed = true;
      }
    }
    writeLocal(STORAGE_KEYS.PAYMENTS, localPayments);
  }

  // 4. Merge Telemetry
  if (Array.isArray(bundle.telemetry) && bundle.telemetry.length > 0) {
    const localTelemetry = readLocal<TelemetryRecord[]>(STORAGE_KEYS.TELEMETRY, []);
    const byId = new Map<string, TelemetryRecord>();
    localTelemetry.forEach((t) => {
      if (t?.id) byId.set(t.id, t);
    });
    for (const incoming of bundle.telemetry) {
      if (!incoming?.id || outbox.telemetry[incoming.id]) continue;
      const prev = byId.get(incoming.id);
      const merged = pickNewer(prev, incoming, ['timestamp']);
      if (JSON.stringify(prev) !== JSON.stringify(merged)) {
        byId.set(incoming.id, merged);
        changed = true;
      }
    }
    const sorted = Array.from(byId.values())
      .sort((a, b) => new Date(b.timestamp).getTime() - new Date(a.timestamp).getTime())
      .slice(0, 500);
    writeLocal(STORAGE_KEYS.TELEMETRY, sorted);
  }

  // 5. Merge Questions & Deleted Questions
  const deletedQs = new Set(readLocal<string[]>(STORAGE_KEYS.DELETED_QUESTIONS, []));
  if (Array.isArray(bundle.deletedQuestionIds)) {
    for (const qId of bundle.deletedQuestionIds) {
      if (!outbox.questions[qId] && !deletedQs.has(qId)) {
        deletedQs.add(qId);
        changed = true;
      }
    }
  }
  const customQs = readLocal<Record<string, Question>>(STORAGE_KEYS.CUSTOM_QUESTIONS, {});
  if (Array.isArray(bundle.questions)) {
    for (const q of bundle.questions) {
      if (!q?.id || pendingDeletedQuestions.has(q.id)) continue;
      if (deletedQs.has(q.id)) {
        deletedQs.delete(q.id);
        changed = true;
      }
      if (!outbox.questions[q.id]) {
        const merged = pickNewer(customQs[q.id], q, ['createdAt']);
        if (JSON.stringify(customQs[q.id]) !== JSON.stringify(merged)) {
          customQs[q.id] = merged;
          changed = true;
        }
      }
    }
  }
  deletedQs.forEach((id) => {
    if (customQs[id] && !outbox.questions[id]) {
      delete customQs[id];
      changed = true;
    }
  });
  writeLocal(STORAGE_KEYS.DELETED_QUESTIONS, Array.from(deletedQs));
  writeLocal(STORAGE_KEYS.CUSTOM_QUESTIONS, customQs);
  if (changed) {
    void refreshQuestionBankSwCache();
  }

  // 6. Merge Notifications & Deleted Notifications
  const deletedNotifs = new Set(readLocal<string[]>(STORAGE_KEYS.DELETED_NOTIFICATIONS, []));
  if (Array.isArray(bundle.deletedNotificationIds)) {
    for (const nId of bundle.deletedNotificationIds) {
      if (!outbox.notifications[nId] && !deletedNotifs.has(nId)) {
        deletedNotifs.add(nId);
        changed = true;
      }
    }
  }
  if (Array.isArray(bundle.notifications) && bundle.notifications.length > 0) {
    const localNotifs = readLocal<AppNotification[]>(STORAGE_KEYS.NOTIFICATIONS, []);
    const byId = new Map<string, AppNotification>();
    localNotifs.forEach((n) => {
      if (n?.id && !deletedNotifs.has(n.id)) byId.set(n.id, n);
    });
    for (const incoming of bundle.notifications) {
      if (!incoming?.id || pendingDeletedNotifs.has(incoming.id) || deletedNotifs.has(incoming.id)) continue;
      const existing = byId.get(incoming.id);
      const next: AppNotification = {
        ...incoming,
        read: existing ? Boolean(existing.read) : Boolean(incoming.read),
      };
      if (JSON.stringify(existing) !== JSON.stringify(next)) {
        byId.set(incoming.id, next);
        changed = true;
      }
      if (
        !existing &&
        incoming.type === 'ticket_update' &&
        !incoming.read &&
        activeUser &&
        (incoming.targetUserId === activeUser.uid ||
          (incoming.targetEmail &&
            activeUser.email &&
            incoming.targetEmail.toLowerCase() === activeUser.email.toLowerCase())) &&
        typeof window !== 'undefined' &&
        'Notification' in window &&
        Notification.permission === 'granted'
      ) {
        try {
          new Notification(incoming.titleEn || incoming.titleHi, {
            body: incoming.messageEn || incoming.messageHi,
            icon: '/pwa-192x192.png',
            badge: '/pwa-192x192.png',
            tag: incoming.id,
          });
        } catch {
          // Ignore browser notification errors in restricted iframes
        }
      }
    }
    const sorted = Array.from(byId.values()).sort(
      (a, b) => new Date(b.timestamp).getTime() - new Date(a.timestamp).getTime()
    );
    writeLocal(STORAGE_KEYS.NOTIFICATIONS, sorted);
  } else if (deletedNotifs.size > 0) {
    const localNotifs = readLocal<AppNotification[]>(STORAGE_KEYS.NOTIFICATIONS, []);
    const filtered = localNotifs.filter((n) => !deletedNotifs.has(n.id));
    if (filtered.length !== localNotifs.length) {
      writeLocal(STORAGE_KEYS.NOTIFICATIONS, filtered);
      changed = true;
    }
  }
  writeLocal(STORAGE_KEYS.DELETED_NOTIFICATIONS, Array.from(deletedNotifs));

  // 7. Merge Bookmarked Questions & Deleted Bookmarks
  const deletedBookmarks = new Set(readLocal<string[]>(STORAGE_KEYS.DELETED_BOOKMARKS, []));
  if (Array.isArray(bundle.deletedBookmarkIds)) {
    for (const bmId of bundle.deletedBookmarkIds) {
      if (!outbox.bookmarks[bmId] && !deletedBookmarks.has(bmId)) {
        deletedBookmarks.add(bmId);
        changed = true;
      }
    }
  }
  const localBookmarks = readLocal<Record<string, BookmarkedQuestion>>(STORAGE_KEYS.BOOKMARKS, {});
  if (Array.isArray(bundle.bookmarks)) {
    for (const incoming of bundle.bookmarks) {
      if (!incoming?.id || pendingDeletedBookmarks.has(incoming.id)) continue;
      if (deletedBookmarks.has(incoming.id)) {
        deletedBookmarks.delete(incoming.id);
        changed = true;
      }
      if (!outbox.bookmarks[incoming.id]) {
        const merged = pickNewer(localBookmarks[incoming.id], incoming, ['bookmarkedAt']);
        if (JSON.stringify(localBookmarks[incoming.id]) !== JSON.stringify(merged)) {
          localBookmarks[incoming.id] = merged;
          changed = true;
        }
      }
    }
  }
  deletedBookmarks.forEach((bmId) => {
    if (localBookmarks[bmId] && !outbox.bookmarks[bmId]) {
      delete localBookmarks[bmId];
      changed = true;
    }
  });
  writeLocal(STORAGE_KEYS.DELETED_BOOKMARKS, Array.from(deletedBookmarks));
  writeLocal(STORAGE_KEYS.BOOKMARKS, localBookmarks);

  // 8. Merge Mistake Notebook & Deleted Mistakes
  const deletedMistakes = new Set(readLocal<string[]>(STORAGE_KEYS.DELETED_MISTAKES, []));
  if (Array.isArray(bundle.deletedMistakeIds)) {
    for (const mkId of bundle.deletedMistakeIds) {
      if (!outbox.mistakes[mkId] && !deletedMistakes.has(mkId)) {
        deletedMistakes.add(mkId);
        changed = true;
      }
    }
  }
  const localMistakes = readLocal<Record<string, MistakeRecord>>(STORAGE_KEYS.MISTAKES, {});
  if (Array.isArray(bundle.mistakes)) {
    for (const incoming of bundle.mistakes) {
      if (!incoming?.id || pendingDeletedMistakes.has(incoming.id)) continue;
      if (deletedMistakes.has(incoming.id)) {
        deletedMistakes.delete(incoming.id);
        changed = true;
      }
      if (!outbox.mistakes[incoming.id]) {
        const prev = localMistakes[incoming.id];
        const merged = pickNewer(prev, incoming, ['lastMissedAt', 'bookmarkedAt']);
        if (prev && incoming) {
          merged.wrongCount = Math.max(prev.wrongCount || 1, incoming.wrongCount || 1);
        }
        if (JSON.stringify(prev) !== JSON.stringify(merged)) {
          localMistakes[incoming.id] = merged;
          changed = true;
        }
      }
    }
  }
  deletedMistakes.forEach((mkId) => {
    if (localMistakes[mkId] && !outbox.mistakes[mkId]) {
      delete localMistakes[mkId];
      changed = true;
    }
  });
  writeLocal(STORAGE_KEYS.DELETED_MISTAKES, Array.from(deletedMistakes));
  writeLocal(STORAGE_KEYS.MISTAKES, localMistakes);

  return changed;
}

/**
 * One-time bootstrap that uploads any pre-existing localStorage records (from earlier sessions)
 * to the cloud store so nothing created before cloud sync was enabled is ever left local-only.
 */
async function bootstrapPreexistingLocalDataOnce(activeUser: UserProfile | null): Promise<void> {
  if (typeof window === 'undefined' || !isOnline()) return;
  try {
    if (localStorage.getItem(STORAGE_KEYS.BOOTSTRAP_DONE) === '1') return;

    const users = readLocal<Record<string, UserProfile>>(STORAGE_KEYS.USERS, {});
    const scoreCards = readLocal<ScoreCard[]>(STORAGE_KEYS.SCORECARDS, []);
    const deletedScoreCardIds = readLocal<string[]>(STORAGE_KEYS.DELETED_SCORECARDS, []);
    const payments = readLocal<Record<string, PaymentRecord>>(STORAGE_KEYS.PAYMENTS, {});
    const telemetry = readLocal<TelemetryRecord[]>(STORAGE_KEYS.TELEMETRY, []);
    const questions = readLocal<Record<string, Question>>(STORAGE_KEYS.CUSTOM_QUESTIONS, {});
    const deletedQuestionIds = readLocal<string[]>(STORAGE_KEYS.DELETED_QUESTIONS, []);
    const notifications = readLocal<AppNotification[]>(STORAGE_KEYS.NOTIFICATIONS, []);
    const deletedNotificationIds = readLocal<string[]>(STORAGE_KEYS.DELETED_NOTIFICATIONS, []);
    const bookmarks = readLocal<Record<string, BookmarkedQuestion>>(STORAGE_KEYS.BOOKMARKS, {});
    const deletedBookmarkIds = readLocal<string[]>(STORAGE_KEYS.DELETED_BOOKMARKS, []);
    const mistakes = readLocal<Record<string, MistakeRecord>>(STORAGE_KEYS.MISTAKES, {});
    const deletedMistakeIds = readLocal<string[]>(STORAGE_KEYS.DELETED_MISTAKES, []);

    if (activeUser?.uid && !users[activeUser.uid]) {
      users[activeUser.uid] = activeUser;
      writeLocal(STORAGE_KEYS.USERS, users);
    }

    const userMap: Record<string, UserProfile> = users;
    const scoreCardMap: Record<string, ScoreCard> = {};
    scoreCards.forEach((sc) => {
      if (sc?.id) scoreCardMap[sc.id] = sc;
    });
    const telemetryMap: Record<string, TelemetryRecord> = {};
    telemetry.forEach((t) => {
      if (t?.id) telemetryMap[t.id] = t;
    });
    const notifMap: Record<string, AppNotification> = {};
    notifications
      .filter((n) => n?.id && !n.id.startsWith('notif-daily-reminder') && !n.id.startsWith('notif-new-mock-') && !n.id.startsWith('notif-streak-boost'))
      .forEach((n) => {
        notifMap[n.id] = n;
      });

    const hasAnything =
      Object.keys(userMap).length > 0 ||
      Object.keys(scoreCardMap).length > 0 ||
      deletedScoreCardIds.length > 0 ||
      Object.keys(payments).length > 0 ||
      Object.keys(telemetryMap).length > 0 ||
      Object.keys(questions).length > 0 ||
      deletedQuestionIds.length > 0 ||
      Object.keys(notifMap).length > 0 ||
      Object.keys(bookmarks).length > 0 ||
      deletedBookmarkIds.length > 0 ||
      Object.keys(mistakes).length > 0 ||
      deletedMistakeIds.length > 0;

    if (hasAnything) {
      enqueueCloudMutation(
        {
          users: userMap,
          scoreCards: scoreCardMap,
          deletedScoreCardIds,
          payments,
          telemetry: telemetryMap,
          questions,
          deletedQuestionIds,
          notifications: notifMap,
          deletedNotificationIds,
          bookmarks,
          deletedBookmarkIds,
          mistakes,
          deletedMistakeIds,
        },
        true
      );
    }

    localStorage.setItem(STORAGE_KEYS.BOOTSTRAP_DONE, '1');
  } catch {
    // Retry on next boot if interrupted
  }
}

/**
 * Pulls latest cloud data from BOTH /api/cloud/pull AND Firestore (via strictly rule-compliant queries)
 * and merges updates into local storage, notifying live UI views automatically.
 */
export async function pullAndMergeCloudData(
  activeUser?: UserProfile | null,
  forceNotify = false
): Promise<boolean> {
  if (typeof window === 'undefined' || !isOnline()) return false;
  if (pullInFlight) return pullInFlight;

  const user = activeUser !== undefined ? activeUser : activeUserGetter?.() || readLocal<UserProfile | null>(STORAGE_KEYS.SESSION_USER, null);

  pullInFlight = (async () => {
    let anyChanged = false;
    try {
      await bootstrapPreexistingLocalDataOnce(user);
      await flushCloudOutbox();

      // 1. Pull from Server Cloud Sync Store (requires verified session credential)
      if (hasAvailableAuthCredential()) {
        try {
          const headers = await buildClientAuthHeaders();
          const res = await fetch('/api/cloud/pull', {
            method: 'POST',
            headers,
            body: JSON.stringify({
              uid: user?.uid || undefined,
              email: user?.email || undefined,
              mobile: user?.mobile || undefined,
              isAdmin: isProfileAdmin(user),
            }),
          });
          if (res.ok) {
            const serverBundle = (await res.json()) as CloudDatasetBundle;
            if (mergeCloudDatasetIntoLocal(serverBundle, user)) {
              anyChanged = true;
            }
          }
        } catch {
          // Server sync fallback safely ignored offline
        }
      }

      // 2. Pull from Firebase Firestore (only when backend is reachable & strictly rule-compliant)
      const fbUser = auth.currentUser;
      const fsReachable = isFirestoreNetworkUsable() && (await ensureFirestoreReachable());
      if (fsReachable && isFirestoreNetworkUsable()) {
        const fbAdmin = fbUser ? await resolveFirebaseAdminFlag() : false;
        const fsBundle: CloudDatasetBundle = {
          users: [],
          scoreCards: [],
          payments: [],
          telemetry: [],
          questions: [],
          notifications: [],
          bookmarks: [],
          mistakes: [],
        };

        const fsReads: Promise<void>[] = [];

        // Public read collections
        fsReads.push(
          withTimeout(getDocs(collection(db, 'questions')))
            .then((snap) => {
              snap.forEach((d) => {
                fsBundle.questions!.push({ id: d.id, ...d.data() } as Question);
              });
            })
            .catch((err) => {
              markFirestoreUnavailable(err);
            })
        );
        fsReads.push(
          withTimeout(getDocs(collection(db, 'notifications')))
            .then((snap) => {
              snap.forEach((d) => {
                fsBundle.notifications!.push({ id: d.id, ...d.data() } as AppNotification);
              });
            })
            .catch((err) => {
              markFirestoreUnavailable(err);
            })
        );

        // Private/Owner or Admin collections
        if (fbUser) {
          if (fbAdmin) {
            fsReads.push(
              withTimeout(getDocs(collection(db, 'users')))
                .then((snap) => snap.forEach((d) => fsBundle.users!.push({ ...(d.data() as UserProfile), uid: d.id })))
                .catch((err) => {
                  markFirestoreUnavailable(err);
                  console.warn('Firestore users pull:', buildFirestoreErrorInfo(err, OperationType.LIST, 'users'));
                })
            );
            fsReads.push(
              withTimeout(getDocs(collection(db, 'scoreCards')))
                .then((snap) => snap.forEach((d) => fsBundle.scoreCards!.push({ ...(d.data() as ScoreCard), id: d.id })))
                .catch((err) => {
                  markFirestoreUnavailable(err);
                  console.warn('Firestore scoreCards pull:', buildFirestoreErrorInfo(err, OperationType.LIST, 'scoreCards'));
                })
            );
            fsReads.push(
              withTimeout(getDocs(collection(db, 'payments')))
                .then((snap) => snap.forEach((d) => fsBundle.payments!.push({ ...(d.data() as PaymentRecord), id: d.id })))
                .catch((err) => {
                  markFirestoreUnavailable(err);
                  console.warn('Firestore payments pull:', buildFirestoreErrorInfo(err, OperationType.LIST, 'payments'));
                })
            );
            fsReads.push(
              withTimeout(getDocs(collection(db, 'telemetry')))
                .then((snap) => snap.forEach((d) => fsBundle.telemetry!.push({ ...(d.data() as TelemetryRecord), id: d.id })))
                .catch((err) => {
                  markFirestoreUnavailable(err);
                  console.warn('Firestore telemetry pull:', buildFirestoreErrorInfo(err, OperationType.LIST, 'telemetry'));
                })
            );
          } else {
            fsReads.push(
              withTimeout(getDoc(doc(db, 'users', fbUser.uid)))
                .then((snap) => {
                  if (snap.exists()) {
                    fsBundle.users!.push({ ...(snap.data() as UserProfile), uid: snap.id });
                  }
                })
                .catch((err) => markFirestoreUnavailable(err))
            );
            fsReads.push(
              withTimeout(getDocs(query(collection(db, 'scoreCards'), where('userId', '==', fbUser.uid))))
                .then((snap) => snap.forEach((d) => fsBundle.scoreCards!.push({ ...(d.data() as ScoreCard), id: d.id })))
                .catch((err) => markFirestoreUnavailable(err))
            );
            fsReads.push(
              withTimeout(getDocs(query(collection(db, 'payments'), where('userId', '==', fbUser.uid))))
                .then((snap) => snap.forEach((d) => fsBundle.payments!.push({ ...(d.data() as PaymentRecord), id: d.id })))
                .catch((err) => markFirestoreUnavailable(err))
            );
            fsReads.push(
              withTimeout(getDocs(query(collection(db, 'telemetry'), where('userId', '==', fbUser.uid))))
                .then((snap) => snap.forEach((d) => fsBundle.telemetry!.push({ ...(d.data() as TelemetryRecord), id: d.id })))
                .catch((err) => markFirestoreUnavailable(err))
            );
          }
          fsReads.push(
            withTimeout(getDocs(query(collection(db, 'bookmarks'), where('userId', '==', fbUser.uid))))
              .then((snap) => snap.forEach((d) => fsBundle.bookmarks!.push({ ...(d.data() as BookmarkedQuestion), id: d.id })))
              .catch((err) => markFirestoreUnavailable(err))
          );
          fsReads.push(
            withTimeout(getDocs(query(collection(db, 'mistakes'), where('userId', '==', fbUser.uid))))
              .then((snap) => snap.forEach((d) => fsBundle.mistakes!.push({ ...(d.data() as MistakeRecord), id: d.id })))
              .catch((err) => markFirestoreUnavailable(err))
          );
        }

        await Promise.allSettled(fsReads);
        if (mergeCloudDatasetIntoLocal(fsBundle, user)) {
          anyChanged = true;
        }
      }

      writeLocal(STORAGE_KEYS.LAST_SYNC_AT, new Date().toISOString());
      if (anyChanged || forceNotify) {
        emitCloudUpdated();
      }
      return anyChanged;
    } finally {
      pullInFlight = null;
    }
  })();

  return pullInFlight;
}

function teardownRealtimeListeners(): void {
  realtimeUnsubs.forEach((unsub) => {
    try {
      unsub();
    } catch {
      // ignore
    }
  });
  realtimeUnsubs = [];
  realtimeBoundKey = null;
}

function handleRealtimeError(err: unknown, op: OperationType, path: string): void {
  markFirestoreUnavailable(err);
  const code = (err as any)?.code || '';
  if (code === 'unavailable') {
    teardownRealtimeListeners();
    void disableNetwork(db).catch(() => {});
  }
  console.warn(`Realtime ${path} listener notice:`, buildFirestoreErrorInfo(err, op, path));
}

async function attachRealtimeFirestoreListeners(activeUser: UserProfile | null): Promise<void> {
  if (typeof window === 'undefined' || !isOnline() || !isFirestoreNetworkUsable()) {
    return;
  }

  try {
    await auth.authStateReady();
  } catch {
    // proceed to check currentUser
  }

  const fbUser = auth.currentUser;
  if (!fbUser) {
    teardownRealtimeListeners();
    return;
  }

  const reachable = await ensureFirestoreReachable();
  if (!reachable || !isOnline() || !isFirestoreNetworkUsable()) {
    teardownRealtimeListeners();
    return;
  }

  try {
    await enableNetwork(db);
  } catch {
    // Ignore enableNetwork errors when offline/disabled
  }

  if (typeof document !== 'undefined' && document.visibilityState === 'hidden') {
    teardownRealtimeListeners();
    return;
  }

  const fbAdmin = await resolveFirebaseAdminFlag();
  const targetKey = `${fbUser.uid}:${fbAdmin ? 'admin' : 'std'}:${activeUser?.uid || 'none'}`;

  if (realtimeBoundKey === targetKey) return;
  teardownRealtimeListeners();
  realtimeBoundKey = targetKey;

  const user = activeUser || readLocal<UserProfile | null>(STORAGE_KEYS.SESSION_USER, null);

  // Public real-time listeners (Questions & Notifications) attached once authenticated & reachable
  realtimeUnsubs.push(
    onSnapshot(
      collection(db, 'questions'),
      (snap) => {
        const questions: Question[] = [];
        snap.forEach((d) => questions.push({ id: d.id, ...d.data() } as Question));
        if (mergeCloudDatasetIntoLocal({ questions }, user)) {
          emitCloudUpdated();
        }
      },
      (err) => handleRealtimeError(err, OperationType.LIST, 'questions')
    )
  );

  realtimeUnsubs.push(
    onSnapshot(
      collection(db, 'notifications'),
      (snap) => {
        const notifications: AppNotification[] = [];
        snap.forEach((d) => notifications.push({ id: d.id, ...d.data() } as AppNotification));
        if (mergeCloudDatasetIntoLocal({ notifications }, user)) {
          emitCloudUpdated();
        }
      },
      (err) => handleRealtimeError(err, OperationType.LIST, 'notifications')
    )
  );

  realtimeUnsubs.push(
    onSnapshot(
      query(collection(db, 'userNotifications'), where('userId', '==', fbUser.uid)),
      (snap) => {
        const notifications: AppNotification[] = [];
        snap.forEach((d) => {
          const raw = d.data() as Record<string, any>;
          notifications.push({
            id: d.id,
            ...raw,
            targetUserId: raw.userId,
          } as AppNotification);
        });
        if (mergeCloudDatasetIntoLocal({ notifications }, user)) {
          emitCloudUpdated();
        }
      },
      (err) => handleRealtimeError(err, OperationType.LIST, 'userNotifications')
    )
  );

  if (fbAdmin) {
    realtimeUnsubs.push(
      onSnapshot(
        collection(db, 'users'),
        (snap) => {
          const users: UserProfile[] = [];
          snap.forEach((d) => users.push({ ...(d.data() as UserProfile), uid: d.id }));
          if (mergeCloudDatasetIntoLocal({ users }, user)) {
            emitCloudUpdated();
          }
        },
        (err) => handleRealtimeError(err, OperationType.LIST, 'users')
      )
    );
    realtimeUnsubs.push(
      onSnapshot(
        collection(db, 'scoreCards'),
        (snap) => {
          const scoreCards: ScoreCard[] = [];
          const removedIds: string[] = [];
          snap.forEach((d) => scoreCards.push({ ...(d.data() as ScoreCard), id: d.id }));
          snap.docChanges().forEach((change) => {
            if (change.type === 'removed') removedIds.push(change.doc.id);
          });
          if (mergeCloudDatasetIntoLocal({ scoreCards, deletedScoreCardIds: removedIds }, user)) {
            emitCloudUpdated();
          }
        },
        (err) => handleRealtimeError(err, OperationType.LIST, 'scoreCards')
      )
    );
    realtimeUnsubs.push(
      onSnapshot(
        collection(db, 'payments'),
        (snap) => {
          const payments: PaymentRecord[] = [];
          snap.forEach((d) => payments.push({ ...(d.data() as PaymentRecord), id: d.id }));
          if (mergeCloudDatasetIntoLocal({ payments }, user)) {
            emitCloudUpdated();
          }
        },
        (err) => handleRealtimeError(err, OperationType.LIST, 'payments')
      )
    );
    realtimeUnsubs.push(
      onSnapshot(
        collection(db, 'telemetry'),
        (snap) => {
          const telemetry: TelemetryRecord[] = [];
          snap.forEach((d) => telemetry.push({ ...(d.data() as TelemetryRecord), id: d.id }));
          if (mergeCloudDatasetIntoLocal({ telemetry }, user)) {
            emitCloudUpdated();
          }
        },
        (err) => handleRealtimeError(err, OperationType.LIST, 'telemetry')
      )
    );
  } else {
    realtimeUnsubs.push(
      onSnapshot(
        doc(db, 'users', fbUser.uid),
        (snap) => {
          if (snap.exists()) {
            const profile = { ...(snap.data() as UserProfile), uid: snap.id };
            if (mergeCloudDatasetIntoLocal({ users: [profile] }, user)) {
              emitCloudUpdated();
            }
          }
        },
        (err) => handleRealtimeError(err, OperationType.GET, `users/${fbUser.uid}`)
      )
    );
    realtimeUnsubs.push(
      onSnapshot(
        query(collection(db, 'scoreCards'), where('userId', '==', fbUser.uid)),
        (snap) => {
          const scoreCards: ScoreCard[] = [];
          const removedIds: string[] = [];
          snap.forEach((d) => scoreCards.push({ ...(d.data() as ScoreCard), id: d.id }));
          snap.docChanges().forEach((change) => {
            if (change.type === 'removed') removedIds.push(change.doc.id);
          });
          if (mergeCloudDatasetIntoLocal({ scoreCards, deletedScoreCardIds: removedIds }, user)) {
            emitCloudUpdated();
          }
        },
        (err) => handleRealtimeError(err, OperationType.LIST, 'scoreCards')
      )
    );
    realtimeUnsubs.push(
      onSnapshot(
        query(collection(db, 'payments'), where('userId', '==', fbUser.uid)),
        (snap) => {
          const payments: PaymentRecord[] = [];
          snap.forEach((d) => payments.push({ ...(d.data() as PaymentRecord), id: d.id }));
          if (mergeCloudDatasetIntoLocal({ payments }, user)) {
            emitCloudUpdated();
          }
        },
        (err) => handleRealtimeError(err, OperationType.LIST, 'payments')
      )
    );
    realtimeUnsubs.push(
      onSnapshot(
        query(collection(db, 'telemetry'), where('userId', '==', fbUser.uid)),
        (snap) => {
          const telemetry: TelemetryRecord[] = [];
          snap.forEach((d) => telemetry.push({ ...(d.data() as TelemetryRecord), id: d.id }));
          if (mergeCloudDatasetIntoLocal({ telemetry }, user)) {
            emitCloudUpdated();
          }
        },
        (err) => handleRealtimeError(err, OperationType.LIST, 'telemetry')
      )
    );
  }

  // Real-time owner bookmarks & mistakes listeners (both candidate & admin)
  realtimeUnsubs.push(
    onSnapshot(
      query(collection(db, 'bookmarks'), where('userId', '==', fbUser.uid)),
      (snap) => {
        const bookmarks: BookmarkedQuestion[] = [];
        snap.forEach((d) => bookmarks.push({ ...(d.data() as BookmarkedQuestion), id: d.id }));
        if (mergeCloudDatasetIntoLocal({ bookmarks }, user)) {
          emitCloudUpdated();
        }
      },
      (err) => handleRealtimeError(err, OperationType.LIST, 'bookmarks')
    )
  );
  realtimeUnsubs.push(
    onSnapshot(
      query(collection(db, 'mistakes'), where('userId', '==', fbUser.uid)),
      (snap) => {
        const mistakes: MistakeRecord[] = [];
        const removedIds: string[] = [];
        snap.forEach((d) => mistakes.push({ ...(d.data() as MistakeRecord), id: d.id }));
        snap.docChanges().forEach((change) => {
          if (change.type === 'removed') removedIds.push(change.doc.id);
        });
        if (mergeCloudDatasetIntoLocal({ mistakes, deletedMistakeIds: removedIds }, user)) {
          emitCloudUpdated();
        }
      },
      (err) => handleRealtimeError(err, OperationType.LIST, 'mistakes')
    )
  );
}

/**
 * Initializes automatic two-way cloud sync across:
 * - Immediate & periodic background flush/pull
 * - Online network restoration
 * - Tab visibility changes & pagehide beacon/flush
 * - Firebase Auth state changes + real-time Firestore onSnapshot streams
 */
export function initCloudAutoSync(getActiveUser: () => UserProfile | null): () => void {
  activeUserGetter = getActiveUser;
  if (typeof window === 'undefined') return () => {};

  if (autoSyncInitialized) {
    void pullAndMergeCloudData(getActiveUser());
    void attachRealtimeFirestoreListeners(getActiveUser());
    return () => {};
  }

  autoSyncInitialized = true;

  const runSyncCycle = () => {
    const user = activeUserGetter?.() || null;
    if (isOnline()) {
      void pullAndMergeCloudData(user);
    }
  };

  const suspendRealtimeConnections = () => {
    teardownRealtimeListeners();
    void disableNetwork(db).catch(() => {});
  };

  const onOnline = async () => {
    resetFirestoreReachability();
    const user = activeUserGetter?.() || null;
    if (await ensureFirestoreReachable(true)) {
      await enableNetwork(db).catch(() => {});
      void attachRealtimeFirestoreListeners(user);
    }
    runSyncCycle();
  };
  const onOffline = () => {
    suspendRealtimeConnections();
  };
  const onVisibilityChange = () => {
    if (document.visibilityState === 'visible') {
      const user = activeUserGetter?.() || null;
      void (async () => {
        if (isOnline() && (await ensureFirestoreReachable())) {
          await enableNetwork(db).catch(() => {});
          void attachRealtimeFirestoreListeners(user);
        }
        runSyncCycle();
      })();
    } else {
      suspendRealtimeConnections();
      void flushCloudOutbox();
    }
  };
  const onPageHide = () => {
    suspendRealtimeConnections();
    // Best-effort keepalive backup for pending outbox on tab close/navigation with auth header
    try {
      const outbox = readOutbox();
      if (hasOutboxItems(outbox) && getAuthSessionToken() && typeof fetch !== 'undefined') {
        fetch('/api/cloud/push', {
          method: 'POST',
          keepalive: true,
          headers: buildSyncAuthHeaders(),
          body: JSON.stringify({
            users: Object.values(outbox.users),
            deletedUserIds: outbox.deletedUserIds,
            scoreCards: Object.values(outbox.scoreCards),
            deletedScoreCardIds: outbox.deletedScoreCardIds,
            payments: Object.values(outbox.payments),
            telemetry: Object.values(outbox.telemetry),
            questions: Object.values(outbox.questions),
            deletedQuestionIds: outbox.deletedQuestionIds,
            notifications: Object.values(outbox.notifications),
            deletedNotificationIds: outbox.deletedNotificationIds,
            bookmarks: Object.values(outbox.bookmarks),
            deletedBookmarkIds: outbox.deletedBookmarkIds,
            mistakes: Object.values(outbox.mistakes),
            deletedMistakeIds: outbox.deletedMistakeIds,
          }),
        }).catch(() => {});
      }
    } catch {
      // Fallback flush happens on next boot
    }
  };

  window.addEventListener('online', onOnline);
  window.addEventListener('offline', onOffline);
  document.addEventListener('visibilitychange', onVisibilityChange);
  window.addEventListener('pagehide', onPageHide);
  window.addEventListener('beforeunload', onPageHide);

  const intervalId = window.setInterval(() => {
    if (document.visibilityState === 'visible' && isOnline()) {
      runSyncCycle();
    }
  }, 30000);

  const authUnsub = onAuthStateChanged(auth, () => {
    verifiedFirestoreAdminUid = null;
    const user = activeUserGetter?.() || null;
    void attachRealtimeFirestoreListeners(user);
    void pullAndMergeCloudData(user);
  });

  // Initial pull sync cycle (realtime onSnapshot attaches inside onAuthStateChanged once authenticated)
  void pullAndMergeCloudData(getActiveUser());

  return () => {
    window.removeEventListener('online', onOnline);
    window.removeEventListener('offline', onOffline);
    document.removeEventListener('visibilitychange', onVisibilityChange);
    window.removeEventListener('pagehide', onPageHide);
    window.removeEventListener('beforeunload', onPageHide);
    window.clearInterval(intervalId);
    authUnsub();
    teardownRealtimeListeners();
    autoSyncInitialized = false;
  };
}

/**
 * Triggers an immediate bidirectional cloud sync for the specified user profile.
 */
export async function syncUserSessionWithCloud(user: UserProfile | null): Promise<boolean> {
  if (user) {
    enqueueCloudMutation({ users: { [user.uid]: user } }, true);
  }
  await attachRealtimeFirestoreListeners(user);
  return await pullAndMergeCloudData(user, true);
}

import { initializeApp, getApps } from 'firebase/app';
import { getAuth } from 'firebase/auth';
import {
  getFirestore,
  initializeFirestore,
  memoryLocalCache,
  persistentLocalCache,
  persistentSingleTabManager,
  doc,
  getDocFromServer,
  type FirestoreSettings,
} from 'firebase/firestore';
import firebaseConfigJson from '../../firebase-applet-config.json';

const rawEnv = (import.meta as { env?: Record<string, string | undefined> }).env || {};
export const isFreeStandaloneMode = rawEnv.VITE_FREE_STANDALONE_MODE === 'true';

const resolvedFirebaseConfig = {
  projectId: rawEnv.VITE_FIREBASE_PROJECT_ID || firebaseConfigJson?.projectId || '',
  appId: rawEnv.VITE_FIREBASE_APP_ID || firebaseConfigJson?.appId || '',
  apiKey: rawEnv.VITE_FIREBASE_API_KEY || firebaseConfigJson?.apiKey || '',
  authDomain: rawEnv.VITE_FIREBASE_AUTH_DOMAIN || firebaseConfigJson?.authDomain || '',
  storageBucket: rawEnv.VITE_FIREBASE_STORAGE_BUCKET || firebaseConfigJson?.storageBucket || '',
  messagingSenderId: rawEnv.VITE_FIREBASE_MESSAGING_SENDER_ID || firebaseConfigJson?.messagingSenderId || '',
  measurementId: firebaseConfigJson?.measurementId || '',
  firestoreDatabaseId: (firebaseConfigJson as { firestoreDatabaseId?: string })?.firestoreDatabaseId || undefined,
};

export const isFirebaseConfigured = Boolean(
  !isFreeStandaloneMode &&
    resolvedFirebaseConfig.projectId &&
    resolvedFirebaseConfig.apiKey &&
    resolvedFirebaseConfig.appId
);

export const firebasePublicRuntimeConfig = resolvedFirebaseConfig;

// Initialize Firebase SDK (falls back to harmless non-network placeholder when running in free standalone mode)
const initOptions = isFirebaseConfigured
  ? resolvedFirebaseConfig
  : {
      projectId: 'tet-master-local',
      appId: '1:000000000000:web:localfree',
      apiKey: 'local-standalone-mode',
      authDomain: 'localhost',
    };

export const app = !getApps().length ? initializeApp(initOptions) : getApps()[0];

const isBrowser = typeof window !== 'undefined' && typeof document !== 'undefined';

type ExtendedFirestoreSettings = FirestoreSettings & {
  useFetchStreams?: boolean;
};

const BASE_FIRESTORE_SETTINGS: ExtendedFirestoreSettings = {
  experimentalForceLongPolling: true,
  experimentalLongPollingOptions: { timeoutSeconds: 20 },
  // Disable experimental Fetch ReadableStream WebChannel transport in browser iframes/proxies;
  // XHR long-polling prevents premature ReadableStream aborts ("The operation could not be completed").
  useFetchStreams: false,
  ignoreUndefinedProperties: true,
};

const firestoreDatabaseId: string | undefined = resolvedFirebaseConfig.firestoreDatabaseId || undefined;

// Initialize Firestore targeting optional firebaseConfig.firestoreDatabaseId (or '(default)') with
// single-tab IndexedDB persistence and memory cache fallback.
export const db = (() => {
  try {
    return initializeFirestore(
      app,
      isBrowser && isFirebaseConfigured
        ? {
            ...BASE_FIRESTORE_SETTINGS,
            localCache: persistentLocalCache({
              tabManager: persistentSingleTabManager({ forceOwnership: true }),
            }),
          }
        : {
            ...BASE_FIRESTORE_SETTINGS,
            localCache: memoryLocalCache(),
          },
      firestoreDatabaseId
    );
  } catch {
    try {
      return initializeFirestore(
        app,
        {
          ...BASE_FIRESTORE_SETTINGS,
          localCache: memoryLocalCache(),
        },
        firestoreDatabaseId
      );
    } catch {
      return firestoreDatabaseId ? getFirestore(app, firestoreDatabaseId) : getFirestore(app);
    }
  }
})();

export const auth = getAuth(app);

// ---------------------------------------------------------------------------
// Firestore Backend Reachability & WebChannel Health Guard
// ---------------------------------------------------------------------------
const REACHABILITY_CACHE_TTL_MS = 25000;
const UNAVAILABLE_COOLDOWN_MS = 60000;

let reachabilityInFlight: Promise<boolean> | null = null;
let lastReachabilityCheckAt = 0;
let lastReachabilityResult = isFirebaseConfigured;
let webChannelDegradedUntil = 0;

export function isFirestoreNetworkUsable(): boolean {
  if (!isFirebaseConfigured) return false;
  if (typeof navigator !== 'undefined' && navigator.onLine === false) return false;
  if (typeof document !== 'undefined' && document.visibilityState === 'hidden') return false;
  if (Date.now() < webChannelDegradedUntil) return false;
  return true;
}

export function markFirestoreUnavailable(err?: unknown): void {
  const msg = err instanceof Error ? err.message : String(err || '');
  const code = (err as any)?.code || '';
  if (
    code === 'unavailable' ||
    msg.includes('unavailable') ||
    msg.includes('offline') ||
    msg.includes('timeout') ||
    msg.includes('Could not reach Cloud Firestore') ||
    msg.includes('The operation could not be completed')
  ) {
    webChannelDegradedUntil = Date.now() + UNAVAILABLE_COOLDOWN_MS;
    lastReachabilityResult = false;
    lastReachabilityCheckAt = Date.now();
  }
}

export function resetFirestoreReachability(): void {
  webChannelDegradedUntil = 0;
  lastReachabilityCheckAt = 0;
  lastReachabilityResult = isFirebaseConfigured;
}

/**
 * Lightweight REST pre-flight check against Firestore API.
 * Prevents opening doomed WebChannel Watch/Listen streams when offline, backgrounded, or firewalled.
 */
export async function ensureFirestoreReachable(force = false): Promise<boolean> {
  if (!isFirebaseConfigured) return false;
  if (!isBrowser) return true;
  if (typeof navigator !== 'undefined' && navigator.onLine === false) return false;
  if (typeof document !== 'undefined' && document.visibilityState === 'hidden') return false;
  if (!force && Date.now() < webChannelDegradedUntil) return false;

  const now = Date.now();
  if (!force && lastReachabilityCheckAt > 0 && now - lastReachabilityCheckAt < REACHABILITY_CACHE_TTL_MS) {
    return lastReachabilityResult;
  }

  if (reachabilityInFlight) return reachabilityInFlight;

  reachabilityInFlight = (async () => {
    const controller = typeof AbortController !== 'undefined' ? new AbortController() : null;
    const timer = controller ? setTimeout(() => controller.abort(), 3000) : null;
    try {
      const probeUrl = `https://firestore.googleapis.com/v1/projects/${encodeURIComponent(
        resolvedFirebaseConfig.projectId
      )}/databases/${encodeURIComponent(
        firestoreDatabaseId || '(default)'
      )}/documents/questions/_health?key=${encodeURIComponent(resolvedFirebaseConfig.apiKey)}`;

      const res = await fetch(probeUrl, {
        method: 'GET',
        mode: 'cors',
        cache: 'no-store',
        signal: controller?.signal,
      });

      // 200 (found), 404 (not found), or 403 (permission) all confirm live network connectivity to Firestore
      const reachable = res.status < 500;
      lastReachabilityResult = reachable;
      lastReachabilityCheckAt = Date.now();
      if (!reachable) {
        webChannelDegradedUntil = Date.now() + UNAVAILABLE_COOLDOWN_MS;
      }
      return reachable;
    } catch {
      lastReachabilityResult = false;
      lastReachabilityCheckAt = Date.now();
      webChannelDegradedUntil = Date.now() + UNAVAILABLE_COOLDOWN_MS;
      return false;
    } finally {
      if (timer !== null) clearTimeout(timer);
      reachabilityInFlight = null;
    }
  })();

  return reachabilityInFlight;
}

if (isBrowser) {
  window.addEventListener('online', () => {
    resetFirestoreReachability();
  });
  window.addEventListener('offline', () => {
    lastReachabilityResult = false;
    lastReachabilityCheckAt = Date.now();
  });
}

// Validation test connection to Firestore when online and reachable
async function testConnection() {
  if (!isFirebaseConfigured || !isFirestoreNetworkUsable()) {
    return;
  }
  const reachable = await ensureFirestoreReachable();
  if (!reachable || !isFirestoreNetworkUsable()) {
    return;
  }
  try {
    await getDocFromServer(doc(db, 'questions', '_health'));
  } catch (error) {
    markFirestoreUnavailable(error);
    if (error instanceof Error && error.message.includes('the client is offline')) {
      console.warn('Firebase client is offline or pending network sync.');
    }
  }
}

void testConnection();

export enum OperationType {
  CREATE = 'create',
  UPDATE = 'update',
  DELETE = 'delete',
  LIST = 'list',
  GET = 'get',
  WRITE = 'write',
}

export interface FirestoreErrorInfo {
  error: string;
  operationType: OperationType;
  path: string | null;
  authInfo: {
    userId?: string | null;
    email?: string | null;
    emailVerified?: boolean | null;
    isAnonymous?: boolean | null;
    tenantId?: string | null;
    providerInfo?: {
      providerId?: string | null;
      email?: string | null;
    }[];
  };
}

export function buildFirestoreErrorInfo(
  error: unknown,
  operationType: OperationType,
  path: string | null
): FirestoreErrorInfo {
  return {
    error: error instanceof Error ? error.message : String(error),
    authInfo: {
      userId: auth.currentUser?.uid,
      email: auth.currentUser?.email,
      emailVerified: auth.currentUser?.emailVerified,
      isAnonymous: auth.currentUser?.isAnonymous,
      tenantId: auth.currentUser?.tenantId,
      providerInfo:
        auth.currentUser?.providerData?.map((provider) => ({
          providerId: provider.providerId,
          email: provider.email,
        })) || [],
    },
    operationType,
    path,
  };
}

export function handleFirestoreError(error: unknown, operationType: OperationType, path: string | null) {
  const errInfo = buildFirestoreErrorInfo(error, operationType, path);
  console.error('Firestore Error: ', JSON.stringify(errInfo));
  throw new Error(JSON.stringify(errInfo));
}

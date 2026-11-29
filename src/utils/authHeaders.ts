import { auth } from '../firebase/config';
import { getAuthSessionToken, saveAuthSessionToken } from './otpService';

let exchangeInFlight: Promise<string | null> | null = null;

async function getFirebaseIdTokenSafe(): Promise<string | null> {
  try {
    if (!auth.currentUser) return null;
    return await auth.currentUser.getIdToken();
  } catch {
    return null;
  }
}

export function hasAvailableAuthCredential(): boolean {
  return Boolean(getAuthSessionToken() || auth.currentUser);
}

export async function ensureClientSessionToken(): Promise<string | null> {
  const existing = getAuthSessionToken();
  if (existing) return existing;

  const fbIdToken = await getFirebaseIdTokenSafe();
  if (!fbIdToken) return null;

  if (!exchangeInFlight) {
    exchangeInFlight = (async () => {
      try {
        const res = await fetch('/api/auth/firebase-session', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ idToken: fbIdToken }),
        });
        if (res.ok) {
          const data = (await res.json().catch(() => ({}))) as {
            ok?: boolean;
            sessionToken?: string;
          };
          if (data?.ok && data.sessionToken) {
            saveAuthSessionToken(data.sessionToken);
            return data.sessionToken;
          }
        }
      } catch {
        // Fallback to Firebase ID token directly in x-firebase-token header
      }
      return fbIdToken;
    })().finally(() => {
      exchangeInFlight = null;
    });
  }

  return exchangeInFlight;
}

export async function buildClientAuthHeaders(
  extraHeaders?: Record<string, string>
): Promise<Record<string, string>> {
  const headers: Record<string, string> = {
    'Content-Type': 'application/json',
    ...(extraHeaders || {}),
  };

  const token = await ensureClientSessionToken();
  if (token) {
    headers.Authorization = `Bearer ${token}`;
  }

  const fbIdToken = await getFirebaseIdTokenSafe();
  if (fbIdToken) {
    headers['x-firebase-token'] = fbIdToken;
  }

  return headers;
}

export function buildSyncAuthHeaders(
  extraHeaders?: Record<string, string>
): Record<string, string> {
  const headers: Record<string, string> = {
    'Content-Type': 'application/json',
    ...(extraHeaders || {}),
  };
  const token = getAuthSessionToken();
  if (token) {
    headers.Authorization = `Bearer ${token}`;
  }
  return headers;
}

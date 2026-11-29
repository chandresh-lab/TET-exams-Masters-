import { GoogleAuthProvider, onAuthStateChanged, signInWithPopup } from 'firebase/auth';
import { deleteDoc, doc, setDoc } from 'firebase/firestore';
import firebaseConfigJson from '../../firebase-applet-config.json';
import {
  auth,
  db,
  ensureFirestoreReachable,
  isFirestoreNetworkUsable,
  markFirestoreUnavailable,
} from '../firebase/config';
import {
  YouTubeAspectRatio,
  YouTubeAutomationSchedule,
  YouTubePrivacyStatus,
  YouTubeVideoRecord,
  YouTubeVisualStyle,
} from '../types';
import { buildClientAuthHeaders } from './authHeaders';
import { isFirebaseAdminUser } from './cloudSync';
import { fetchJsonWithRetry } from './aiRetry';
import { ConceptStoryboard, renderStoryboardToWebM } from './storyboardVideoRenderer';
import { loadTeacherStudioPrefs } from './teacherStudioPrefs';

export const YOUTUBE_SCOPES = [
  'https://www.googleapis.com/auth/youtube.upload',
  'https://www.googleapis.com/auth/youtube.force-ssl',
] as const;

const GOOGLE_OAUTH_CLIENT_ID: string =
  (import.meta as { env?: Record<string, string | undefined> }).env?.VITE_GOOGLE_OAUTH_CLIENT_ID ||
  (firebaseConfigJson as { oAuthClientId?: string }).oAuthClientId ||
  '';

export const YOUTUBE_VIDEOS_UPDATED_EVENT = 'tetmaster:youtube-videos-updated';

export function notifyYouTubeVideosUpdated(): void {
  if (typeof window !== 'undefined') {
    window.dispatchEvent(new CustomEvent(YOUTUBE_VIDEOS_UPDATED_EVENT));
  }
}

export function extractYouTubeVideoIdClient(raw?: string): string {
  const input = String(raw || '').trim();
  if (!input) return '';
  if (/^[a-zA-Z0-9_-]{11}$/.test(input)) return input;
  try {
    const candidate = /^https?:\/\//i.test(input) ? input : `https://${input}`;
    const parsed = new URL(candidate);
    const vParam = parsed.searchParams.get('v');
    if (vParam && /^[a-zA-Z0-9_-]{11}$/.test(vParam)) return vParam;
    const host = parsed.hostname.toLowerCase();
    const parts = parsed.pathname.split('/').filter(Boolean);
    if (host.includes('youtu.be') && parts[0] && /^[a-zA-Z0-9_-]{11}$/.test(parts[0])) {
      return parts[0];
    }
    if (
      (parts[0] === 'shorts' || parts[0] === 'embed' || parts[0] === 'live') &&
      parts[1] &&
      /^[a-zA-Z0-9_-]{11}$/.test(parts[1])
    ) {
      return parts[1];
    }
  } catch {
    // ignore invalid URL
  }
  return '';
}

export interface YouTubeOEmbedPreview {
  videoId: string;
  title: string;
  authorName: string;
  thumbnailUrl: string;
  verified: boolean;
}

export async function fetchYouTubeVideoMetadataPreview(
  urlOrId: string,
  signal?: AbortSignal
): Promise<YouTubeOEmbedPreview | null> {
  const videoId = extractYouTubeVideoIdClient(urlOrId);
  if (!videoId) return null;

  const fallback: YouTubeOEmbedPreview = {
    videoId,
    title: '',
    authorName: '',
    thumbnailUrl: `https://i.ytimg.com/vi/${videoId}/hqdefault.jpg`,
    verified: false,
  };

  try {
    const res = await fetch(`/api/youtube/oembed?videoId=${encodeURIComponent(videoId)}`, {
      cache: 'no-store',
      signal,
    });
    if (!res.ok) return fallback;
    const data = (await res.json()) as Partial<YouTubeOEmbedPreview> & { ok?: boolean };
    if (!data?.ok) return fallback;
    return {
      videoId,
      title: String(data.title || '').trim(),
      authorName: String(data.authorName || '').trim(),
      thumbnailUrl: String(data.thumbnailUrl || fallback.thumbnailUrl).trim() || fallback.thumbnailUrl,
      verified: Boolean(data.verified),
    };
  } catch {
    return fallback;
  }
}

export interface ConnectedYouTubeChannel {
  channelId: string;
  title: string;
  customUrl?: string;
  thumbnailUrl?: string;
  subscriberCount?: number;
  videoCount?: number;
}

// Memory-only OAuth access token cache (never stored in localStorage / sessionStorage)
let cachedYouTubeAccessToken: string | null = null;
let cachedConnectedChannel: ConnectedYouTubeChannel | null = null;

if (typeof window !== 'undefined') {
  onAuthStateChanged(auth, (user) => {
    if (!user) {
      cachedYouTubeAccessToken = null;
      cachedConnectedChannel = null;
    }
  });
}

export function getInMemoryYouTubeToken(): string | null {
  return cachedYouTubeAccessToken;
}

export function getInMemoryYouTubeChannel(): ConnectedYouTubeChannel | null {
  return cachedConnectedChannel;
}

export function disconnectYouTubeMemoryToken(): void {
  cachedYouTubeAccessToken = null;
  cachedConnectedChannel = null;
}

function formatYouTubeApiError(status: number, rawBody: string, context: string): string {
  let reason = '';
  let apiMessage = '';
  try {
    const parsed = JSON.parse(rawBody) as {
      error?: { message?: string; errors?: Array<{ reason?: string; message?: string }> };
    };
    apiMessage = parsed?.error?.message || '';
    reason = parsed?.error?.errors?.[0]?.reason || '';
  } catch {
    apiMessage = rawBody.slice(0, 220);
  }

  if (status === 401) {
    disconnectYouTubeMemoryToken();
    return 'YouTube OAuth session expired or was revoked. Please click "Sign in with Google" to reconnect.';
  }
  if (reason === 'youtubeSignupRequired' || /youtubeSignupRequired/i.test(rawBody)) {
    return 'The selected Google account does not have a YouTube channel yet. Choose the Google account managing @Aarav_IT_Solutions_officials.';
  }
  if (reason === 'accessNotConfigured' || /YouTube Data API v3 has not been used/i.test(rawBody)) {
    return 'YouTube Data API v3 is not enabled in Google Cloud Console for this project. Enable YouTube Data API v3 and retry.';
  }
  if (reason === 'quotaExceeded' || status === 429) {
    return 'YouTube API daily upload quota was reached for this Google project. Please retry after quota resets.';
  }
  return `${context} (${status}): ${apiMessage || rawBody.slice(0, 180)}`;
}

export async function fetchMyYouTubeChannel(
  accessToken: string
): Promise<ConnectedYouTubeChannel> {
  const res = await fetch(
    'https://www.googleapis.com/youtube/v3/channels?part=snippet,statistics&mine=true',
    {
      headers: {
        Authorization: `Bearer ${accessToken}`,
      },
    }
  );
  if (!res.ok) {
    const errText = await res.text().catch(() => '');
    throw new Error(formatYouTubeApiError(res.status, errText, 'YouTube channel lookup failed'));
  }
  const data = (await res.json()) as {
    items?: Array<{
      id: string;
      snippet?: {
        title?: string;
        customUrl?: string;
        thumbnails?: { default?: { url?: string }; medium?: { url?: string } };
      };
      statistics?: {
        subscriberCount?: string;
        videoCount?: string;
      };
    }>;
  };

  const ch = data.items?.[0];
  if (!ch) {
    throw new Error(
      'No YouTube channel was found on the selected Google account. Please select the Google account that manages @Aarav_IT_Solutions_officials.'
    );
  }

  return {
    channelId: ch.id,
    title: ch.snippet?.title || 'YouTube Channel',
    customUrl: ch.snippet?.customUrl,
    thumbnailUrl: ch.snippet?.thumbnails?.medium?.url || ch.snippet?.thumbnails?.default?.url,
    subscriberCount: ch.statistics?.subscriberCount ? Number(ch.statistics.subscriberCount) : undefined,
    videoCount: ch.statistics?.videoCount ? Number(ch.statistics.videoCount) : undefined,
  };
}

interface GisTokenResponse {
  access_token?: string;
  error?: string;
  error_description?: string;
}

interface GisNamespace {
  accounts?: {
    oauth2?: {
      initTokenClient: (config: {
        client_id: string;
        scope: string;
        prompt?: string;
        callback: (resp: GisTokenResponse) => void;
        error_callback?: (err: { type?: string; message?: string }) => void;
      }) => {
        requestAccessToken: (overrideConfig?: { prompt?: string }) => void;
      };
    };
  };
}

async function ensureGisScriptLoaded(): Promise<boolean> {
  if (typeof window === 'undefined') return false;
  const win = window as unknown as { google?: GisNamespace };
  if (win.google?.accounts?.oauth2?.initTokenClient) return true;

  const existing = document.querySelector<HTMLScriptElement>(
    'script[src*="accounts.google.com/gsi/client"]'
  );
  if (existing) {
    await new Promise<void>((resolve) => {
      const started = Date.now();
      const poll = () => {
        if (win.google?.accounts?.oauth2?.initTokenClient || Date.now() - started > 4500) {
          resolve();
        } else {
          setTimeout(poll, 120);
        }
      };
      poll();
    });
    return Boolean(win.google?.accounts?.oauth2?.initTokenClient);
  }

  return await new Promise<boolean>((resolve) => {
    const script = document.createElement('script');
    script.src = 'https://accounts.google.com/gsi/client';
    script.async = true;
    script.defer = true;
    script.onload = () => resolve(Boolean(win.google?.accounts?.oauth2?.initTokenClient));
    script.onerror = () => resolve(false);
    document.head.appendChild(script);
    setTimeout(() => resolve(Boolean(win.google?.accounts?.oauth2?.initTokenClient)), 5000);
  });
}

async function requestYouTubeTokenViaGis(): Promise<string | null> {
  if (!GOOGLE_OAUTH_CLIENT_ID) return null;
  const loaded = await ensureGisScriptLoaded();
  if (!loaded) return null;

  const win = window as unknown as { google?: GisNamespace };
  const initTokenClient = win.google?.accounts?.oauth2?.initTokenClient;
  if (!initTokenClient) return null;

  return await new Promise<string>((resolve, reject) => {
    let settled = false;
    const timeoutId = setTimeout(() => {
      if (!settled) {
        settled = true;
        reject(new Error('Google YouTube consent timed out or popup was closed.'));
      }
    }, 120_000);

    try {
      const client = initTokenClient({
        client_id: GOOGLE_OAUTH_CLIENT_ID,
        scope: YOUTUBE_SCOPES.join(' '),
        prompt: 'select_account consent',
        callback: (resp) => {
          if (settled) return;
          settled = true;
          clearTimeout(timeoutId);
          if (resp?.error || !resp?.access_token) {
            reject(
              new Error(
                resp?.error_description ||
                  resp?.error ||
                  'Google authorization did not return a YouTube upload token.'
              )
            );
            return;
          }
          resolve(resp.access_token);
        },
        error_callback: (err) => {
          if (settled) return;
          settled = true;
          clearTimeout(timeoutId);
          reject(
            new Error(
              err?.type === 'popup_failed_to_open'
                ? 'Popup blocked by browser. Please allow popups for this site and click Connect YouTube again.'
                : err?.message || 'Google YouTube OAuth popup failed or was closed.'
            )
          );
        },
      });
      client.requestAccessToken({ prompt: 'consent' });
    } catch (err) {
      if (!settled) {
        settled = true;
        clearTimeout(timeoutId);
        reject(err instanceof Error ? err : new Error('Failed to start Google OAuth flow.'));
      }
    }
  });
}

export async function connectYouTubeWithGoogle(): Promise<{
  accessToken: string;
  channel: ConnectedYouTubeChannel;
  googleEmail?: string;
}> {
  let accessToken: string | null = null;
  let googleEmail: string | undefined;

  // Prefer standalone GIS token client so Admin Firebase/OTP session is NEVER overwritten
  try {
    accessToken = await requestYouTubeTokenViaGis();
  } catch (gisErr: any) {
    // If the user explicitly cancelled or browser blocked the popup, surface the clear error directly
    if (/popup blocked|cancelled|closed|denied|timed out/i.test(String(gisErr?.message || ''))) {
      throw gisErr;
    }
  }

  // Fallback to Firebase Auth popup only if GIS script is unavailable
  if (!accessToken) {
    const provider = new GoogleAuthProvider();
    for (const scope of YOUTUBE_SCOPES) {
      provider.addScope(scope);
    }
    provider.setCustomParameters({
      prompt: 'consent select_account',
      include_granted_scopes: 'true',
    });

    const result = await signInWithPopup(auth, provider);
    const credential = GoogleAuthProvider.credentialFromResult(result);
    accessToken = credential?.accessToken || null;
    googleEmail = result.user?.email || undefined;
  }

  if (!accessToken) {
    throw new Error('Google sign-in completed, but no YouTube authorization token was returned.');
  }

  const channel = await fetchMyYouTubeChannel(accessToken);
  cachedYouTubeAccessToken = accessToken;
  cachedConnectedChannel = channel;

  return {
    accessToken,
    channel,
    googleEmail,
  };
}

export async function renderAiVideoForYouTube(params: {
  prompt: string;
  language: 'hi' | 'en';
  aspectRatio: YouTubeAspectRatio;
  durationSec: number;
  visualStyle: YouTubeVisualStyle;
  onProgress?: (stage: 'storyboard' | 'rendering', pct: number) => void;
  signal?: AbortSignal;
}): Promise<{
  blob: Blob;
  blobUrl: string;
  mimeType: string;
  storyboard: ConceptStoryboard | null;
}> {
  params.onProgress?.('storyboard', 15);
  const authHeaders = await buildClientAuthHeaders({ 'Content-Type': 'application/json' });
  const { data } = await fetchJsonWithRetry<{
    mode?: string;
    storyboard?: ConceptStoryboard;
    mimeType?: string;
    dataBase64?: string;
    uri?: string;
    error?: string;
  }>(
    '/api/ai/video',
    {
      method: 'POST',
      headers: authHeaders,
      body: JSON.stringify({
        prompt: params.prompt,
        aspectRatio: params.aspectRatio,
        duration: `${params.durationSec}s`,
        resolution: '720p',
        language: params.language,
        engine: 'free',
        visualStyle: params.visualStyle,
      }),
      signal: params.signal,
    },
    { signal: params.signal }
  );

  if (data.error) {
    throw new Error(data.error);
  }

  if (data.storyboard) {
    params.onProgress?.('rendering', 25);
    const teacherPrefs = loadTeacherStudioPrefs();
    const rendered = await renderStoryboardToWebM({
      storyboard: data.storyboard,
      voiceGender: teacherPrefs.voiceGender,
      teacherName: teacherPrefs.teacherName || 'Aarav IT Solutions',
      teacherPhotoDataUrl: teacherPrefs.teacherPhotoDataUrl,
      signal: params.signal,
      onProgress: (pct) => {
        params.onProgress?.('rendering', Math.max(25, Math.min(99, 25 + Math.round(pct * 0.75))));
      },
    });
    const fetched = await fetch(rendered.blobUrl);
    const blob = await fetched.blob();
    return {
      blob,
      blobUrl: rendered.blobUrl,
      mimeType: rendered.mimeType,
      storyboard: data.storyboard,
    };
  }

  if (data.dataBase64) {
    const bin = atob(data.dataBase64);
    const bytes = new Uint8Array(bin.length);
    for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
    const mime = data.mimeType || 'video/mp4';
    const blob = new Blob([bytes], { type: mime });
    return {
      blob,
      blobUrl: URL.createObjectURL(blob),
      mimeType: mime,
      storyboard: null,
    };
  }

  if (data.uri) {
    const mediaRes = await fetch(data.uri);
    const blob = await mediaRes.blob();
    return {
      blob,
      blobUrl: URL.createObjectURL(blob),
      mimeType: blob.type || 'video/mp4',
      storyboard: null,
    };
  }

  throw new Error('No video storyboard or media payload was returned by the server.');
}

export async function uploadVideoToYouTube(params: {
  accessToken: string;
  videoBlob: Blob;
  title: string;
  description: string;
  tags: string[];
  privacyStatus: YouTubePrivacyStatus;
  onProgress?: (pct: number) => void;
}): Promise<{
  videoId: string;
  youtubeUrl: string;
  shortUrl: string;
  thumbnailUrl?: string;
  privacyStatus: YouTubePrivacyStatus;
  publishedAt: string;
}> {
  const mimeType = params.videoBlob.type || 'video/webm';
  const cleanTitle = params.title.trim().slice(0, 100) || 'TET MASTER AI Study Video';
  const cleanDescription = params.description.trim().slice(0, 4900);
  const cleanTags = params.tags
    .map((t) => t.trim().replace(/^#/, ''))
    .filter(Boolean)
    .slice(0, 20);

  params.onProgress?.(10);

  // Step 1: Initiate YouTube Data API v3 Resumable Upload session
  const initRes = await fetch(
    'https://www.googleapis.com/upload/youtube/v3/videos?uploadType=resumable&part=snippet,status',
    {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${params.accessToken}`,
        'Content-Type': 'application/json; charset=UTF-8',
        'X-Upload-Content-Length': String(params.videoBlob.size),
        'X-Upload-Content-Type': mimeType,
      },
      body: JSON.stringify({
        snippet: {
          title: cleanTitle,
          description: cleanDescription,
          tags: cleanTags,
          categoryId: '27', // Education
          defaultLanguage: 'hi',
        },
        status: {
          privacyStatus: params.privacyStatus,
          selfDeclaredMadeForKids: false,
        },
      }),
    }
  );

  if (!initRes.ok) {
    const errText = await initRes.text().catch(() => '');
    throw new Error(formatYouTubeApiError(initRes.status, errText, 'YouTube upload initialization failed'));
  }

  const uploadUrl = initRes.headers.get('location') || initRes.headers.get('Location');
  if (!uploadUrl) {
    throw new Error('YouTube upload session did not return a resumable upload Location URL.');
  }

  params.onProgress?.(40);

  // Step 2: Upload video binary with live upload progress via XHR (with clean error handling)
  const ytData = await new Promise<{
    id?: string;
    snippet?: {
      publishedAt?: string;
      thumbnails?: {
        high?: { url?: string };
        medium?: { url?: string };
        default?: { url?: string };
      };
    };
    status?: {
      privacyStatus?: YouTubePrivacyStatus;
    };
  }>((resolve, reject) => {
    const xhr = new XMLHttpRequest();
    xhr.open('PUT', uploadUrl, true);
    xhr.setRequestHeader('Content-Type', mimeType);

    xhr.upload.onprogress = (ev) => {
      if (ev.lengthComputable && ev.total > 0) {
        const pct = 40 + Math.round((ev.loaded / ev.total) * 58);
        params.onProgress?.(Math.min(98, pct));
      }
    };

    xhr.onload = () => {
      if (xhr.status >= 200 && xhr.status < 300) {
        try {
          resolve(JSON.parse(xhr.responseText || '{}'));
        } catch {
          reject(new Error('YouTube returned an unreadable upload completion payload.'));
        }
      } else {
        reject(new Error(formatYouTubeApiError(xhr.status, xhr.responseText || '', 'YouTube binary upload failed')));
      }
    };

    xhr.onerror = () => {
      reject(new Error('Network error while uploading video file to YouTube. Check connection and try again.'));
    };

    xhr.send(params.videoBlob);
  });

  params.onProgress?.(100);

  if (!ytData.id) {
    throw new Error('YouTube upload completed without returning a video ID.');
  }

  return {
    videoId: ytData.id,
    youtubeUrl: `https://www.youtube.com/watch?v=${ytData.id}`,
    shortUrl: `https://youtu.be/${ytData.id}`,
    thumbnailUrl:
      ytData.snippet?.thumbnails?.high?.url ||
      ytData.snippet?.thumbnails?.medium?.url ||
      ytData.snippet?.thumbnails?.default?.url ||
      `https://i.ytimg.com/vi/${ytData.id}/hqdefault.jpg`,
    privacyStatus: ytData.status?.privacyStatus || params.privacyStatus,
    publishedAt: ytData.snippet?.publishedAt || new Date().toISOString(),
  };
}

export async function fetchYouTubeVideoStatsLive(
  accessToken: string,
  videoIds: string[]
): Promise<
  Record<
    string,
    {
      title?: string;
      description?: string;
      tags?: string[];
      privacyStatus?: YouTubePrivacyStatus;
      thumbnailUrl?: string;
      viewCount?: number;
      likeCount?: number;
    }
  >
> {
  const cleanIds = videoIds.map((id) => id.trim()).filter(Boolean).slice(0, 40);
  if (cleanIds.length === 0) return {};

  const res = await fetch(
    `https://www.googleapis.com/youtube/v3/videos?part=snippet,statistics,status&id=${encodeURIComponent(
      cleanIds.join(',')
    )}`,
    {
      headers: { Authorization: `Bearer ${accessToken}` },
    }
  );
  if (!res.ok) {
    throw new Error(`YouTube stats sync failed (${res.status}).`);
  }

  const json = (await res.json()) as {
    items?: Array<{
      id: string;
      snippet?: {
        title?: string;
        description?: string;
        tags?: string[];
        thumbnails?: { high?: { url?: string }; medium?: { url?: string } };
      };
      statistics?: {
        viewCount?: string;
        likeCount?: string;
      };
      status?: {
        privacyStatus?: YouTubePrivacyStatus;
      };
    }>;
  };

  const out: Record<
    string,
    {
      title?: string;
      description?: string;
      tags?: string[];
      privacyStatus?: YouTubePrivacyStatus;
      thumbnailUrl?: string;
      viewCount?: number;
      likeCount?: number;
    }
  > = {};

  for (const item of json.items || []) {
    out[item.id] = {
      title: item.snippet?.title,
      description: item.snippet?.description,
      tags: item.snippet?.tags,
      privacyStatus: item.status?.privacyStatus,
      thumbnailUrl: item.snippet?.thumbnails?.high?.url || item.snippet?.thumbnails?.medium?.url,
      viewCount: item.statistics?.viewCount !== undefined ? Number(item.statistics.viewCount) : undefined,
      likeCount: item.statistics?.likeCount !== undefined ? Number(item.statistics.likeCount) : undefined,
    };
  }
  return out;
}

async function mirrorVideoToFirestore(record: YouTubeVideoRecord): Promise<void> {
  if (!isFirebaseAdminUser() || !isFirestoreNetworkUsable()) return;
  try {
    const reachable = await ensureFirestoreReachable();
    if (!reachable) return;
    await setDoc(doc(db, 'youtubeVideos', record.id), record, { merge: false });
  } catch (err) {
    markFirestoreUnavailable(err);
  }
}

async function removeVideoFromFirestore(id: string): Promise<void> {
  if (!isFirebaseAdminUser() || !isFirestoreNetworkUsable()) return;
  try {
    const reachable = await ensureFirestoreReachable();
    if (!reachable) return;
    await deleteDoc(doc(db, 'youtubeVideos', id));
  } catch (err) {
    markFirestoreUnavailable(err);
  }
}

const STATIC_FALLBACK_YOUTUBE_VIDEOS: Partial<YouTubeVideoRecord>[] = [
  {
    id: 'yt-example-piaget-cdp',
    title: 'UPTET & CTET 2026: Jean Piaget Cognitive Development Theory Explained | TET MASTER',
    topic: 'UPTET',
    youtubeUrl: 'https://www.youtube.com/@Aarav_IT_Solutions_officials',
    status: 'published',
    visualStyle: 'cartoon-teacher',
  },
  {
    id: 'yt-example-ncf-pedagogy',
    title: 'CTET Pedagogy 2026: NCF 2005 & NEP 2020 Core Exam Points | TET MASTER',
    topic: 'CTET',
    youtubeUrl: 'https://www.youtube.com/@Aarav_IT_Solutions_officials',
    status: 'published',
    visualStyle: 'sketchbook',
  },
  {
    id: 'yt-example-supertet-math',
    title: 'Super TET Maths & Reasoning: Number System Shortcut Tricks | TET MASTER',
    topic: 'SUPER_TET',
    youtubeUrl: 'https://www.youtube.com/@Aarav_IT_Solutions_officials',
    status: 'published',
    visualStyle: 'diagram-pro',
  },
];

export async function fetchPublicYouTubeVideos(): Promise<{
  ok: boolean;
  channelHandle: string;
  channelUrl: string;
  videos: Partial<YouTubeVideoRecord>[];
}> {
  const staticFallback = {
    ok: true,
    channelHandle: '@Aarav_IT_Solutions_officials',
    channelUrl: 'https://www.youtube.com/@Aarav_IT_Solutions_officials?sub_confirmation=1',
    videos: STATIC_FALLBACK_YOUTUBE_VIDEOS,
  };
  try {
    const res = await fetch('/api/youtube/videos/public', { cache: 'no-store' });
    const ct = res.headers.get('content-type') || '';
    if (!res.ok || !ct.includes('application/json')) {
      return staticFallback;
    }
    const data = (await res.json()) as {
      ok: boolean;
      channelHandle: string;
      channelUrl: string;
      videos: Partial<YouTubeVideoRecord>[];
    };
    if (!data?.ok) return staticFallback;
    return data;
  } catch {
    return staticFallback;
  }
}

export async function fetchYouTubeAdminState(): Promise<{
  todayDateKey: string;
  channelHandle: string;
  channelUrl: string;
  schedule: YouTubeAutomationSchedule;
  videos: YouTubeVideoRecord[];
}> {
  const headers = await buildClientAuthHeaders();
  const res = await fetch('/api/youtube/admin/state', { headers });
  const data = await res.json();
  if (!res.ok || !data?.ok) {
    throw new Error(data?.error || `Failed to load YouTube Admin Console (${res.status}).`);
  }
  return {
    todayDateKey: data.todayDateKey,
    channelHandle: data.channelHandle,
    channelUrl: data.channelUrl,
    schedule: data.schedule,
    videos: data.videos || [],
  };
}

export async function saveYouTubeVideoRecord(
  record: Partial<YouTubeVideoRecord>
): Promise<YouTubeVideoRecord> {
  const headers = await buildClientAuthHeaders({ 'Content-Type': 'application/json' });
  const res = await fetch('/api/youtube/admin/videos', {
    method: 'POST',
    headers,
    body: JSON.stringify(record),
  });
  const data = await res.json();
  if (!res.ok || !data?.ok || !data?.video) {
    throw new Error(data?.error || 'Could not save video link to Admin Console.');
  }
  void mirrorVideoToFirestore(data.video);
  notifyYouTubeVideosUpdated();
  return data.video as YouTubeVideoRecord;
}

export async function updateYouTubeVideoRecord(
  id: string,
  updates: Partial<YouTubeVideoRecord> & { syncToYouTube?: boolean }
): Promise<{
  video: YouTubeVideoRecord;
  youtubeSynced: boolean;
  youtubeSyncWarning?: string;
}> {
  const ytToken = getInMemoryYouTubeToken();
  const extra: Record<string, string> = { 'Content-Type': 'application/json' };
  if (ytToken) {
    extra['x-youtube-access-token'] = ytToken;
  }
  const headers = await buildClientAuthHeaders(extra);
  const res = await fetch(`/api/youtube/admin/videos/${encodeURIComponent(id)}`, {
    method: 'PUT',
    headers,
    body: JSON.stringify(updates),
  });
  const data = await res.json();
  if (!res.ok || !data?.ok || !data?.video) {
    throw new Error(data?.error || 'Could not update video record.');
  }
  void mirrorVideoToFirestore(data.video);
  notifyYouTubeVideosUpdated();
  return {
    video: data.video as YouTubeVideoRecord,
    youtubeSynced: Boolean(data.youtubeSynced),
    youtubeSyncWarning: data.youtubeSyncWarning,
  };
}

export async function deleteYouTubeVideoRecord(id: string): Promise<void> {
  const headers = await buildClientAuthHeaders();
  const res = await fetch(`/api/youtube/admin/videos/${encodeURIComponent(id)}`, {
    method: 'DELETE',
    headers,
  });
  const data = await res.json();
  if (!res.ok || !data?.ok) {
    throw new Error(data?.error || 'Could not delete video record.');
  }
  void removeVideoFromFirestore(id);
  notifyYouTubeVideosUpdated();
}

export async function reorderYouTubeVideos(
  orderedIds: string[]
): Promise<{
  videos: YouTubeVideoRecord[];
  publicVideos: Partial<YouTubeVideoRecord>[];
}> {
  const headers = await buildClientAuthHeaders({ 'Content-Type': 'application/json' });
  const res = await fetch('/api/youtube/admin/videos/reorder', {
    method: 'PUT',
    headers,
    body: JSON.stringify({ orderedIds }),
  });
  const data = await res.json();
  if (!res.ok || !data?.ok || !Array.isArray(data?.videos)) {
    throw new Error(data?.error || 'Could not reorder YouTube videos.');
  }
  const updatedVideos = data.videos as YouTubeVideoRecord[];
  updatedVideos.slice(0, 12).forEach((v) => {
    void mirrorVideoToFirestore(v);
  });
  notifyYouTubeVideosUpdated();
  return {
    videos: updatedVideos,
    publicVideos: (data.publicVideos || []) as Partial<YouTubeVideoRecord>[],
  };
}

export async function saveYouTubeScheduleConfig(
  schedule: Partial<YouTubeAutomationSchedule>
): Promise<{ schedule: YouTubeAutomationSchedule; videos: YouTubeVideoRecord[] }> {
  const headers = await buildClientAuthHeaders({ 'Content-Type': 'application/json' });
  const res = await fetch('/api/youtube/admin/schedule', {
    method: 'PUT',
    headers,
    body: JSON.stringify(schedule),
  });
  const data = await res.json();
  if (!res.ok || !data?.ok) {
    throw new Error(data?.error || 'Could not save daily schedule settings.');
  }
  return { schedule: data.schedule, videos: data.videos || [] };
}

export interface PrepareTodaySlotsClientOptions {
  mode?: 'same_topic_3_styles' | 'rotate_topics';
  forceRefreshPending?: boolean;
  topic?: string;
  title?: string;
  prompt?: string;
  language?: 'hi' | 'en' | 'alternating';
  privacyStatus?: YouTubePrivacyStatus;
  aspectRatio?: YouTubeAspectRatio;
  durationSec?: number;
}

export async function prepareTodayYouTubeSlots(
  options?: PrepareTodaySlotsClientOptions
): Promise<{
  todayDateKey: string;
  createdCount: number;
  updatedCount?: number;
  slots: YouTubeVideoRecord[];
  videos: YouTubeVideoRecord[];
  schedule: YouTubeAutomationSchedule;
}> {
  const headers = await buildClientAuthHeaders({ 'Content-Type': 'application/json' });
  const res = await fetch('/api/youtube/admin/schedule/prepare-today', {
    method: 'POST',
    headers,
    body: JSON.stringify(options || {}),
  });
  const data = await res.json();
  if (!res.ok || !data?.ok) {
    throw new Error(data?.error || 'Could not prepare today daily slots.');
  }
  notifyYouTubeVideosUpdated();
  return data;
}

import { UserProfile, WebsiteAnalyticsSummary } from '../types';
import { detectDeviceAndAppInfo } from './deviceTelemetry';
import { buildClientAuthHeaders } from './authHeaders';

const VISITOR_ID_KEY = 'tet_master_visitor_id_v1';
const SESSION_ID_KEY = 'tet_master_visit_session_v1';
const SESSION_LAST_AT_KEY = 'tet_master_visit_session_last_v1';
const SESSION_IDLE_MS = 30 * 60 * 1000;

export const VISITOR_TRACKED_EVENT = 'tm-visitor-tracked';

let lastRecordedSignature = '';
let lastRecordedTime = 0;

function generateRandomId(prefix: string): string {
  const rand =
    typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function'
      ? crypto.randomUUID().replace(/-/g, '').slice(0, 14)
      : `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 10)}`;
  return `${prefix}-${rand}`;
}

export function getOrCreateVisitorId(): string {
  if (typeof window === 'undefined') return 'vis-ssr';
  try {
    const existing = localStorage.getItem(VISITOR_ID_KEY);
    if (existing && existing.trim().length >= 6) return existing;
    const created = generateRandomId('vis');
    localStorage.setItem(VISITOR_ID_KEY, created);
    return created;
  } catch {
    return generateRandomId('vis');
  }
}

export function getOrCreateSessionId(): string {
  if (typeof window === 'undefined') return 'sess-ssr';
  try {
    const now = Date.now();
    const existing = sessionStorage.getItem(SESSION_ID_KEY);
    const lastAtRaw = sessionStorage.getItem(SESSION_LAST_AT_KEY);
    const lastAt = lastAtRaw ? Number(lastAtRaw) : 0;

    if (existing && (!lastAt || now - lastAt <= SESSION_IDLE_MS)) {
      sessionStorage.setItem(SESSION_LAST_AT_KEY, String(now));
      return existing;
    }

    const fresh = generateRandomId('sess');
    sessionStorage.setItem(SESSION_ID_KEY, fresh);
    sessionStorage.setItem(SESSION_LAST_AT_KEY, String(now));
    return fresh;
  } catch {
    return generateRandomId('sess');
  }
}

function resolveCampaignAttribution(): {
  utmSource: string;
  utmMedium: string;
  utmCampaign: string;
} {
  const STORAGE_KEY = 'tet_master_utm_attribution_v1';
  if (typeof window === 'undefined') {
    return { utmSource: 'direct', utmMedium: 'none', utmCampaign: 'organic' };
  }
  try {
    const params = new URLSearchParams(window.location.search);
    const paramSource = (params.get('utm_source') || '').trim().toLowerCase().slice(0, 40);
    const paramMedium = (params.get('utm_medium') || '').trim().toLowerCase().slice(0, 40);
    const paramCampaign = (params.get('utm_campaign') || '').trim().toLowerCase().slice(0, 60);

    if (paramSource) {
      const next = {
        utmSource: paramSource,
        utmMedium: paramMedium || 'campaign',
        utmCampaign: paramCampaign || 'general',
      };
      sessionStorage.setItem(STORAGE_KEY, JSON.stringify(next));
      return next;
    }

    const cachedRaw = sessionStorage.getItem(STORAGE_KEY);
    if (cachedRaw) {
      const parsed = JSON.parse(cachedRaw) as {
        utmSource?: string;
        utmMedium?: string;
        utmCampaign?: string;
      };
      if (parsed.utmSource) {
        return {
          utmSource: parsed.utmSource,
          utmMedium: parsed.utmMedium || 'referral',
          utmCampaign: parsed.utmCampaign || 'organic',
        };
      }
    }

    const ref = (document.referrer || '').toLowerCase();
    if (ref) {
      let inferred = 'referral';
      if (ref.includes('google.')) inferred = 'google';
      else if (ref.includes('facebook.') || ref.includes('fb.com') || ref.includes('l.facebook')) inferred = 'facebook';
      else if (ref.includes('instagram.')) inferred = 'instagram';
      else if (ref.includes('youtube.') || ref.includes('youtu.be')) inferred = 'youtube';
      else if (ref.includes('t.co') || ref.includes('twitter.') || ref.includes('x.com')) inferred = 'x';
      else if (ref.includes('whatsapp.')) inferred = 'whatsapp';
      else if (ref.includes('bing.')) inferred = 'bing';

      const next = { utmSource: inferred, utmMedium: 'organic_ref', utmCampaign: 'organic' };
      sessionStorage.setItem(STORAGE_KEY, JSON.stringify(next));
      return next;
    }
  } catch {
    // Ignore storage issues
  }
  return { utmSource: 'direct', utmMedium: 'none', utmCampaign: 'organic' };
}

export async function trackWebsiteVisit(params: {
  view: string;
  user?: UserProfile | null;
  eventType?: 'page_load' | 'view_change' | 'auth_identify';
}): Promise<void> {
  if (typeof window === 'undefined') return;
  if (typeof navigator !== 'undefined' && navigator.onLine === false) return;

  const visitorId = getOrCreateVisitorId();
  const sessionId = getOrCreateSessionId();
  const view = params.view || 'home';
  const eventType = params.eventType || 'page_load';
  const uid = params.user?.uid || 'anon';
  const signature = `${sessionId}:${view}:${uid}:${eventType}`;
  const now = Date.now();

  // Deduplicate React StrictMode double-mounts or rapid identical calls within 4 seconds
  if (signature === lastRecordedSignature && now - lastRecordedTime < 4000) {
    return;
  }
  lastRecordedSignature = signature;
  lastRecordedTime = now;

  try {
    const device = detectDeviceAndAppInfo(params.user || undefined);
    const attribution = resolveCampaignAttribution();
    const res = await fetch('/api/analytics/visit', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      keepalive: true,
      body: JSON.stringify({
        visitorId,
        sessionId,
        view,
        eventType,
        attribution,
        user: params.user
          ? {
              uid: params.user.uid,
              fullName: params.user.fullName,
              email: params.user.email,
              mobile: params.user.mobile,
              role: params.user.role,
              plan: params.user.plan || 'free',
            }
          : null,
        device: {
          deviceName: device.deviceName,
          platform: device.platform,
          appVersion: device.appVersion,
        },
      }),
    });

    if (res.ok) {
      window.dispatchEvent(new CustomEvent(VISITOR_TRACKED_EVENT));
    }
  } catch {
    // Non-blocking telemetry
  }
}

export async function fetchWebsiteAnalyticsSummary(
  currentUser: UserProfile | null,
  isAdmin: boolean
): Promise<WebsiteAnalyticsSummary | null> {
  if (typeof window === 'undefined') return null;
  try {
    const headers = await buildClientAuthHeaders();
    const res = await fetch('/api/analytics/summary', {
      method: 'POST',
      headers,
      body: JSON.stringify({
        uid: currentUser?.uid,
        isAdmin,
      }),
    });
    if (!res.ok) return null;
    return (await res.json()) as WebsiteAnalyticsSummary;
  } catch {
    return null;
  }
}

export function formatViewDisplayName(view: string, language: 'hi' | 'en'): string {
  const labels: Record<string, { hi: string; en: string }> = {
    home: { hi: 'होम पेज', en: 'Home' },
    dashboard: { hi: 'अभ्यर्थी डैशबोर्ड', en: 'Dashboard' },
    exams: { hi: 'परीक्षा व मॉक टेस्ट', en: 'Exams & Tests' },
    papers: { hi: 'पिछले वर्षों के पेपर', en: 'Previous Papers' },
    history: { hi: 'स्कोर इतिहास', en: 'Score History' },
    bookmarks: { hi: 'बुकमार्क प्रश्न', en: 'Bookmarks' },
    profile: { hi: 'प्रोफ़ाइल', en: 'Profile' },
    admin: { hi: 'एडमिन कंसोल', en: 'Admin Console' },
    'ai-studio': { hi: 'AI स्टडी स्टूडियो', en: 'AI Study Studio' },
    'centers-map': { hi: 'परीक्षा केंद्र मानचित्र', en: 'Exam Centers Map' },
    quiz: { hi: 'लाइव टेस्ट प्लेयर', en: 'Live Quiz' },
    privacy: { hi: 'गोपनीयता नीति', en: 'Privacy Policy' },
    terms: { hi: 'नियम एवं शर्तें', en: 'Terms & Conditions' },
    contact: { hi: 'संपर्क करें', en: 'Contact Us' },
  };
  const entry = labels[view];
  if (!entry) return view || 'home';
  return language === 'hi' ? entry.hi : entry.en;
}

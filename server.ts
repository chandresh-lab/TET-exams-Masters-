import 'dotenv/config';
import express from 'express';
import http from 'http';
import path from 'path';
import fs from 'fs/promises';
import crypto from 'node:crypto';
import nodemailer from 'nodemailer';
import { fileURLToPath } from 'url';
import { WebSocketServer, WebSocket } from 'ws';
import { GoogleGenAI, Modality, ThinkingLevel, Type, type LiveServerMessage } from '@google/genai';
import {
  registerGovtJobsAutomation,
  type GovtJobNotificationRecord,
  type JobFetchLogRecord,
  type GovtJobPortalSettingsRecord,
  type UserJobAlertRecord,
} from './server/govtJobsAutomation.ts';
import {
  registerTicketingRoutes,
  issueSignedSessionToken,
  resolveVerifiedRequestIdentity,
  buildTicketFromContactRecord,
  runIntakeTicketClassification,
  type SupportTicketServerRecord,
  type AuthorizedTicketStaffServerRecord,
} from './server/ticketing.ts';
import {
  registerYouTubeAutomationRoutes,
  DEFAULT_YOUTUBE_SCHEDULE,
  type YouTubeVideoRecordServer,
  type YouTubeAutomationScheduleServer,
} from './server/youtubeAutomation.ts';
import {
  fetchWithExponentialBackoff,
  formatGeminiError,
  isTransientGeminiError,
  parseStructuredGeminiError,
  retryWithExponentialBackoff,
} from './server/geminiRetry.ts';
import {
  aggregateScoreCardsToLeaderboard,
  getIstPeriodMeta,
  sanitizeLeaderboardExam,
  sanitizeLeaderboardPeriod,
  sanitizePublicPhotoUrl,
} from './src/utils/leaderboardUtils.ts';
import { buildRobotsTxt, buildSitemapXml, injectRouteSeoMeta } from './src/config/sitemapRoutes.ts';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT || 3000);
const IS_PROD = process.env.NODE_ENV === 'production';

function getGenAI(): GoogleGenAI {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) {
    throw new Error('GEMINI_API_KEY environment variable is not configured on the server.');
  }
  return new GoogleGenAI({
    apiKey,
    httpOptions: { headers: { 'User-Agent': 'aistudio-build' } },
  });
}

function getInteractionsGenAI(): GoogleGenAI {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) {
    throw new Error('GEMINI_API_KEY environment variable is not configured on the server.');
  }
  return new GoogleGenAI({
    apiKey,
    apiVersion: 'v1beta',
    httpOptions: { headers: { 'User-Agent': 'aistudio-build' } },
  });
}

async function startServer() {
  const app = express();
  app.use(express.json({ limit: '25mb' }));

  // -------------------------------------------------------------------------
  // CIA Triad: Confidentiality & Integrity HTTP Security Headers
  // (Preserves iframe embedding inside AI Studio preview)
  // -------------------------------------------------------------------------
  app.use((req, res, next) => {
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('X-Permitted-Cross-Domain-Policies', 'none');
    res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
    res.setHeader('Cross-Origin-Opener-Policy', 'same-origin-allow-popups');
    res.setHeader('Permissions-Policy', 'camera=(), microphone=(self), payment=(), usb=()');
    if (
      req.path.startsWith('/api/cloud') ||
      req.path.startsWith('/api/auth') ||
      req.path.startsWith('/api/otp') ||
      req.path.startsWith('/api/payments') ||
      req.path.startsWith('/api/tickets') ||
      req.path.startsWith('/api/analytics/summary')
    ) {
      res.setHeader('Cache-Control', 'no-store, no-cache, must-revalidate, private');
      res.setHeader('Pragma', 'no-cache');
    }
    next();
  });

  // Availability: Lightweight Sliding-Window Rate Limiter for Auth & Registration Endpoints
  const authRateMap = new Map<string, { count: number; resetAt: number }>();
  const checkAuthRateLimit = (req: express.Request, res: express.Response, maxPerMin = 45): boolean => {
    const ip =
      (req.headers['x-forwarded-for'] as string)?.split(',')[0]?.trim() ||
      req.socket.remoteAddress ||
      'local';
    const key = `${ip}:${req.path}`;
    const now = Date.now();
    const entry = authRateMap.get(key);
    if (!entry || now > entry.resetAt) {
      authRateMap.set(key, { count: 1, resetAt: now + 60_000 });
      if (authRateMap.size > 2000) {
        for (const [k, v] of authRateMap.entries()) {
          if (now > v.resetAt) authRateMap.delete(k);
        }
      }
      return true;
    }
    entry.count += 1;
    if (entry.count > maxPerMin) {
      res.status(429).json({
        ok: false,
        success: false,
        valid: false,
        errorCode: 'RATE_LIMITED',
        error: 'Security rate limit reached. Please wait 1 minute and try again.',
        messageHi: 'सुरक्षा सीमा: बहुत अधिक प्रयास किए गए। कृपया 1 मिनट बाद पुनः प्रयास करें।',
        messageEn: 'Security rate limit reached. Please wait 1 minute and try again.',
      });
      return false;
    }
    return true;
  };

  // -------------------------------------------------------------------------
  // Durable Cloud Sync Store (.data/cloud-sync-store.json) for Zero Data Loss
  // -------------------------------------------------------------------------
  const DATA_DIR = path.resolve(__dirname, '.data');
  const STORE_FILE = path.join(DATA_DIR, 'cloud-sync-store.json');

  let firebaseApiKey = '';
  try {
    const fbCfgRaw = await fs.readFile(path.join(__dirname, 'firebase-applet-config.json'), 'utf-8');
    const fbCfg = JSON.parse(fbCfgRaw) as { apiKey?: string };
    firebaseApiKey = String(fbCfg.apiKey || '').trim();
  } catch {
    firebaseApiKey = String(process.env.VITE_FIREBASE_API_KEY || '').trim();
  }

  interface StoredDailyVisitorBucket {
    date: string; // YYYY-MM-DD in IST
    totalVisits: number;
    uniqueVisitorIds: string[];
    loggedInUserIds: string[];
    views: Record<string, number>;
    platforms: Record<string, number>;
    sources?: Record<string, number>;
    updatedAt: string;
  }

  interface StoredVisitorSession {
    sessionId: string;
    visitorId: string;
    userId?: string;
    userName?: string;
    userEmail?: string;
    userMobile?: string;
    userRole?: string;
    userPlan?: string;
    currentView: string;
    viewsVisited: string[];
    pageViews: number;
    deviceName: string;
    platform: string;
    appVersion: string;
    utmSource?: string;
    utmMedium?: string;
    utmCampaign?: string;
    startedAt: string;
    lastSeenAt: string;
  }

  interface PaymentPlanConfigRecord {
    id: string;
    amount: number;
    originalAmount: number;
    titleHi: string;
    titleEn: string;
    durationHi: string;
    durationEn: string;
    badge?: string;
    enabled?: boolean;
  }

  interface PaymentSettingsRecord {
    id: 'default';
    merchantName: string;
    upiId: string;
    accountHolderName: string;
    bankAccount: string;
    ifsc: string;
    bankName: string;
    branch: string;
    supportEmail: string;
    enableUpi: boolean;
    enableBankTransfer: boolean;
    plans: PaymentPlanConfigRecord[];
    updatedAt: string;
    updatedBy?: string;
  }

  const DEFAULT_PAYMENT_SETTINGS_SERVER: PaymentSettingsRecord = {
    id: 'default',
    merchantName: 'TET MASTER PRO',
    upiId: '7607640067@pthdfc',
    accountHolderName: 'TET Master Pro',
    bankAccount: '4853000100035308',
    ifsc: 'PUNB0485300',
    bankName: 'Punjab National Bank',
    branch: 'Jaunpur Branch',
    supportEmail: 'aaravitssolutions@gmail.com',
    enableUpi: true,
    enableBankTransfer: true,
    plans: [
      {
        id: 'sprint',
        amount: 129,
        originalAmount: 499,
        titleHi: '6-माह परीक्षा स्प्रिंट',
        titleEn: '6-Month Exam Sprint',
        durationHi: '6 महीने अनलिमिटेड',
        durationEn: '6 Months Unlimited',
        enabled: true,
      },
      {
        id: 'annual',
        amount: 199,
        originalAmount: 999,
        titleHi: 'वार्षिक PRO अनलिमिटेड',
        titleEn: 'Annual PRO Unlimited',
        durationHi: '1 वर्ष पूर्ण एक्सेस',
        durationEn: '1 Year Full Access',
        badge: 'Most Popular',
        enabled: true,
      },
      {
        id: 'lifetime',
        amount: 399,
        originalAmount: 1999,
        titleHi: 'लाइफटाइम मेंटर पास',
        titleEn: 'Lifetime Mentor Pass',
        durationHi: 'आजीवन सभी परीक्षाएं',
        durationEn: 'Lifetime All Exams',
        enabled: true,
      },
    ],
    updatedAt: '2026-01-01T00:00:00.000Z',
    updatedBy: 'system-default',
  };

  const normalizePaymentSettingsServer = (
    raw?: Partial<PaymentSettingsRecord> | null,
    updatedBy?: string
  ): PaymentSettingsRecord => {
    const base = DEFAULT_PAYMENT_SETTINGS_SERVER;
    const rawPlans = Array.isArray(raw?.plans) && raw!.plans.length > 0 ? raw!.plans : base.plans;
    const plans: PaymentPlanConfigRecord[] = rawPlans.slice(0, 6).map((p, idx) => {
      const amt = Math.max(1, Math.min(100000, Math.round(Number(p?.amount) || base.plans[idx]?.amount || 199)));
      const orig = Math.max(amt, Math.min(250000, Math.round(Number(p?.originalAmount) || amt)));
      const cleanId =
        String(p?.id || `plan_${idx + 1}`)
          .trim()
          .toLowerCase()
          .replace(/[^a-z0-9_-]/g, '') || `plan_${idx + 1}`;
      return {
        id: cleanId.slice(0, 32),
        amount: amt,
        originalAmount: orig,
        titleHi: String(p?.titleHi || p?.titleEn || `प्लान ${idx + 1}`).trim().slice(0, 80),
        titleEn: String(p?.titleEn || p?.titleHi || `Plan ${idx + 1}`).trim().slice(0, 80),
        durationHi: String(p?.durationHi || p?.durationEn || 'पूर्ण एक्सेस').trim().slice(0, 80),
        durationEn: String(p?.durationEn || p?.durationHi || 'Full Access').trim().slice(0, 80),
        badge: p?.badge ? String(p.badge).trim().slice(0, 32) : undefined,
        enabled: p?.enabled !== false,
      };
    });

    if (!plans.some((p) => p.enabled !== false)) {
      plans[0].enabled = true;
    }

    const enableUpi = raw?.enableUpi !== false;
    const enableBankTransfer = raw?.enableBankTransfer !== false;

    return {
      id: 'default',
      merchantName: String(raw?.merchantName || base.merchantName).trim().slice(0, 80) || base.merchantName,
      upiId: String(raw?.upiId || base.upiId).trim().slice(0, 120) || base.upiId,
      accountHolderName:
        String(raw?.accountHolderName || base.accountHolderName).trim().slice(0, 100) ||
        base.accountHolderName,
      bankAccount: String(raw?.bankAccount || base.bankAccount).trim().slice(0, 40) || base.bankAccount,
      ifsc: String(raw?.ifsc || base.ifsc).trim().toUpperCase().slice(0, 20) || base.ifsc,
      bankName: String(raw?.bankName || base.bankName).trim().slice(0, 100) || base.bankName,
      branch: String(raw?.branch || base.branch).trim().slice(0, 80) || base.branch,
      supportEmail:
        (() => {
          const em = String(raw?.supportEmail || base.supportEmail).trim().slice(0, 120);
          return !em || em.toLowerCase() === '76076ck@gmail.com' ? base.supportEmail : em;
        })(),
      enableUpi: enableUpi || !enableBankTransfer,
      enableBankTransfer,
      plans,
      updatedAt: String(raw?.updatedAt || new Date().toISOString()).slice(0, 64),
      updatedBy: updatedBy || raw?.updatedBy || base.updatedBy,
    };
  };

  interface CloudSyncStore {
    users: Record<string, any>;
    scoreCards: Record<string, any>;
    deletedScoreCardIds: string[];
    payments: Record<string, any>;
    paymentSettings?: PaymentSettingsRecord;
    telemetry: Record<string, any>;
    questions: Record<string, any>;
    deletedQuestionIds: string[];
    notifications: Record<string, any>;
    deletedNotificationIds: string[];
    bookmarks: Record<string, any>;
    deletedBookmarkIds: string[];
    mistakes: Record<string, any>;
    deletedMistakeIds: string[];
    credentials: Record<string, string>;
    visitorDaily: Record<string, StoredDailyVisitorBucket>;
    visitorSessions: Record<string, StoredVisitorSession>;
    govtJobNotifications?: Record<string, GovtJobNotificationRecord>;
    jobFetchLogs?: JobFetchLogRecord[];
    jobPortalSettings?: GovtJobPortalSettingsRecord;
    userJobAlerts?: Record<string, UserJobAlertRecord>;
    supportTickets?: Record<string, SupportTicketServerRecord>;
    authorizedTicketStaff?: Record<string, AuthorizedTicketStaffServerRecord>;
    youtubeVideos?: Record<string, YouTubeVideoRecordServer>;
    youtubeSchedule?: YouTubeAutomationScheduleServer;
    updatedAt: string;
  }

  const EMPTY_STORE: CloudSyncStore = {
    users: {},
    scoreCards: {},
    deletedScoreCardIds: [],
    payments: {},
    paymentSettings: DEFAULT_PAYMENT_SETTINGS_SERVER,
    telemetry: {},
    questions: {},
    deletedQuestionIds: [],
    notifications: {},
    deletedNotificationIds: [],
    bookmarks: {},
    deletedBookmarkIds: [],
    mistakes: {},
    deletedMistakeIds: [],
    credentials: {},
    visitorDaily: {},
    visitorSessions: {},
    govtJobNotifications: {},
    jobFetchLogs: [],
    jobPortalSettings: {
      approveBeforePublish: false,
      cronIntervalHours: 6,
    },
    userJobAlerts: {},
    supportTickets: {},
    authorizedTicketStaff: {},
    youtubeVideos: {},
    youtubeSchedule: DEFAULT_YOUTUBE_SCHEDULE,
    updatedAt: new Date().toISOString(),
  };

  let storeCache: CloudSyncStore | null = null;
  let storeQueue: Promise<unknown> = Promise.resolve();

  const normalizeDigits = (val?: string) => (val || '').replace(/[^\d]/g, '');
  const canonicalEmailKey = (val?: string) => (val || '').trim().toLowerCase();
  const normalizeMobKey = (val?: string) => {
    const d = normalizeDigits(val);
    if (!d) return '';
    if (d.length === 10) return `+91${d}`;
    if (d.length === 11 && d.startsWith('0')) return `+91${d.slice(1)}`;
    if (d.length === 12 && d.startsWith('91')) return `+${d}`;
    return `+${d}`;
  };
  const mobilesMatchCanonical = (a?: string, b?: string): boolean => {
    const da = normalizeDigits(a);
    const db = normalizeDigits(b);
    if (!da || !db) return false;
    if (da === db) return true;
    const na = da.length >= 10 ? da.slice(-10) : da;
    const nb = db.length >= 10 ? db.slice(-10) : db;
    return na.length === 10 && nb.length === 10 && na === nb;
  };
  const isAdminEmailOrMob = (email?: string, mobile?: string) => {
    const e = canonicalEmailKey(email);
    const d = normalizeDigits(mobile);
    return (
      e === 'aaravitssolutions@gmail.com' ||
      e === 'admin@aaravitsolutions.com' ||
      d === '917607640067' ||
      d === '7607640067' ||
      d === '07607640067'
    );
  };

  const findRegistrationConflicts = (
    store: CloudSyncStore,
    email?: string,
    mobile?: string,
    excludeUid?: string
  ): {
    duplicateEmail: boolean;
    duplicateMobile: boolean;
    conflictingEmailUid?: string;
    conflictingMobileUid?: string;
  } => {
    const cleanEmail = canonicalEmailKey(email);
    const cleanMob = normalizeMobKey(mobile);
    let duplicateEmail = false;
    let duplicateMobile = false;
    let conflictingEmailUid: string | undefined;
    let conflictingMobileUid: string | undefined;

    // Reserved Admin Accounts cannot be hijacked via new candidate registration
    if (cleanEmail && (cleanEmail === 'aaravitssolutions@gmail.com' || cleanEmail === 'admin@aaravitsolutions.com')) {
      if (excludeUid !== 'user-76076ck') {
        duplicateEmail = true;
        conflictingEmailUid = 'user-76076ck';
      }
    }
    if (cleanMob && mobilesMatchCanonical(cleanMob, '+917607640067')) {
      if (excludeUid !== 'user-76076ck') {
        duplicateMobile = true;
        conflictingMobileUid = 'user-76076ck';
      }
    }

    for (const u of Object.values(store.users)) {
      if (!u?.uid || (excludeUid && u.uid === excludeUid)) continue;
      if (cleanEmail && canonicalEmailKey(u.email) === cleanEmail) {
        duplicateEmail = true;
        conflictingEmailUid = conflictingEmailUid || u.uid;
      }
      if (cleanMob && mobilesMatchCanonical(u.mobile, cleanMob)) {
        duplicateMobile = true;
        conflictingMobileUid = conflictingMobileUid || u.uid;
      }
    }

    // Also guard against existing credential locks when creating a fresh account (no excludeUid)
    if (!excludeUid) {
      if (cleanEmail && store.credentials[`email:${cleanEmail}`] && store.credentials[`email:${cleanEmail}`] !== '__REMOVED__') {
        duplicateEmail = true;
      }
      if (cleanMob) {
        for (const credKey of Object.keys(store.credentials)) {
          if (credKey.startsWith('mobile:') && store.credentials[credKey] !== '__REMOVED__') {
            if (mobilesMatchCanonical(credKey.slice(7), cleanMob)) {
              duplicateMobile = true;
              break;
            }
          }
        }
      }
    }

    return { duplicateEmail, duplicateMobile, conflictingEmailUid, conflictingMobileUid };
  };

  const buildDuplicateMessage = (duplicateEmail: boolean, duplicateMobile: boolean) => {
    if (duplicateEmail && duplicateMobile) {
      return {
        messageHi:
          'यह ईमेल आईडी और मोबाइल नंबर पहले से डेटाबेस में पंजीकृत हैं। सुरक्षा व डेटा अखंडता नियम के तहत डुप्लिकेट पंजीकरण अनुमत नहीं है — कृपया लॉगिन करें।',
        messageEn:
          'This Email ID and Mobile Number are already registered in our database. Duplicate registration is blocked for security & data integrity — please sign in instead.',
      };
    }
    if (duplicateEmail) {
      return {
        messageHi:
          'यह ईमेल आईडी पहले से डेटाबेस में पंजीकृत है। सुरक्षा नियम के तहत एक ही ईमेल से दूसरा खाता नहीं बनाया जा सकता।',
        messageEn:
          'This Email ID already exists in our database. Duplicate registration with an existing email is not allowed.',
      };
    }
    return {
      messageHi:
        'यह मोबाइल नंबर पहले से डेटाबेस में पंजीकृत है। सुरक्षा नियम के तहत एक ही मोबाइल नंबर से दूसरा खाता नहीं बनाया जा सकता।',
      messageEn:
        'This Mobile Number already exists in our database. Duplicate registration with an existing mobile number is not allowed.',
    };
  };

  async function readCloudStore(): Promise<CloudSyncStore> {
    if (storeCache) return storeCache;
    try {
      await fs.mkdir(DATA_DIR, { recursive: true });
      const raw = await fs.readFile(STORE_FILE, 'utf-8');
      const parsed = JSON.parse(raw) as Partial<CloudSyncStore>;
      storeCache = {
        ...EMPTY_STORE,
        ...parsed,
        users: parsed.users || {},
        scoreCards: parsed.scoreCards || {},
        deletedScoreCardIds: Array.isArray(parsed.deletedScoreCardIds) ? parsed.deletedScoreCardIds : [],
        payments: parsed.payments || {},
        paymentSettings: normalizePaymentSettingsServer(parsed.paymentSettings),
        telemetry: parsed.telemetry || {},
        questions: parsed.questions || {},
        deletedQuestionIds: Array.isArray(parsed.deletedQuestionIds) ? parsed.deletedQuestionIds : [],
        notifications: parsed.notifications || {},
        deletedNotificationIds: Array.isArray(parsed.deletedNotificationIds) ? parsed.deletedNotificationIds : [],
        bookmarks: parsed.bookmarks || {},
        deletedBookmarkIds: Array.isArray(parsed.deletedBookmarkIds) ? parsed.deletedBookmarkIds : [],
        mistakes: parsed.mistakes || {},
        deletedMistakeIds: Array.isArray(parsed.deletedMistakeIds) ? parsed.deletedMistakeIds : [],
        credentials: parsed.credentials || {},
        visitorDaily: parsed.visitorDaily || {},
        visitorSessions: parsed.visitorSessions || {},
        govtJobNotifications: parsed.govtJobNotifications || {},
        jobFetchLogs: Array.isArray(parsed.jobFetchLogs) ? parsed.jobFetchLogs : [],
        jobPortalSettings: parsed.jobPortalSettings || {
          approveBeforePublish: false,
          cronIntervalHours: 6,
        },
        userJobAlerts: parsed.userJobAlerts || {},
        supportTickets: parsed.supportTickets || {},
        authorizedTicketStaff: parsed.authorizedTicketStaff || {},
      };
      if (storeCache.users['user-76076ck']?.email?.toLowerCase() === '76076ck@gmail.com') {
        storeCache.users['user-76076ck'].email = 'aaravitssolutions@gmail.com';
      }
      if (storeCache.credentials['email:76076ck@gmail.com']) {
        if (!storeCache.credentials['email:aaravitssolutions@gmail.com']) {
          storeCache.credentials['email:aaravitssolutions@gmail.com'] =
            storeCache.credentials['email:76076ck@gmail.com'];
        }
        delete storeCache.credentials['email:76076ck@gmail.com'];
      }
    } catch {
      storeCache = { ...EMPTY_STORE, updatedAt: new Date().toISOString() };
    }
    return storeCache;
  }

  async function writeCloudStore(next: CloudSyncStore): Promise<void> {
    storeCache = next;
    await fs.mkdir(DATA_DIR, { recursive: true });
    const tmpFile = `${STORE_FILE}.tmp`;
    await fs.writeFile(tmpFile, JSON.stringify(next), 'utf-8');
    await fs.rename(tmpFile, STORE_FILE);
  }

  function withStoreLock<T>(fn: (store: CloudSyncStore) => Promise<T> | T): Promise<T> {
    const run = storeQueue.then(async () => {
      const current = await readCloudStore();
      return await fn(current);
    });
    storeQueue = run.catch(() => {});
    return run;
  }

  const pickNewerRecord = (existing: any, incoming: any, dateFields: string[]) => {
    if (!existing) return incoming;
    const getTs = (obj: any) => {
      for (const f of dateFields) {
        if (obj?.[f]) {
          const ms = new Date(obj[f]).getTime();
          if (!Number.isNaN(ms)) return ms;
        }
      }
      return 0;
    };
    return getTs(incoming) >= getTs(existing) ? { ...existing, ...incoming } : existing;
  };

  app.get('/api/health', (_req, res) => {
    res.json({ ok: true, status: 'healthy', service: 'tet-master', serverTime: new Date().toISOString() });
  });

  app.get('/api/cloud/health', (_req, res) => {
    res.json({ ok: true, serverTime: new Date().toISOString() });
  });

  app.post('/api/cloud/find-user', async (req, res) => {
    if (!checkAuthRateLimit(req, res, 25)) return;
    try {
      const { identifier } = req.body as { identifier?: string };
      const clean = (identifier || '').trim().toLowerCase();
      if (!clean) {
        res.json({ user: null });
        return;
      }
      const digits = normalizeDigits(clean);
      const last10 = digits.length >= 10 ? digits.slice(-10) : digits;

      const user = await withStoreLock(async (store) => {
        const matched =
          Object.values(store.users).find((u: any) => {
            if (u?.email?.trim().toLowerCase() === clean) return true;
            const uDigits = normalizeDigits(u?.mobile);
            if (digits && uDigits) {
              if (uDigits === digits) return true;
              if (last10.length === 10 && uDigits.endsWith(last10)) return true;
            }
            return false;
          }) || null;

        if (!matched) return null;

        const actor = await resolveVerifiedRequestIdentity({
          req,
          dataDir: DATA_DIR,
          firebaseApiKey,
          store,
          isAdminEmailOrMob,
        });
        const isOwnerOrAdmin = Boolean(actor && (actor.isAdmin || actor.uid === matched.uid));

        if (!isOwnerOrAdmin) {
          // Minimize pre-authentication PII exposure (Confidentiality)
          return {
            uid: matched.uid,
            fullName: matched.fullName,
            email: matched.email,
            mobile: matched.mobile,
            role: matched.role,
            plan: matched.plan,
            twoFactorEnabled: matched.twoFactorEnabled,
            passwordStatus: matched.passwordStatus,
            createdAt: matched.createdAt,
            updatedAt: matched.updatedAt,
          };
        }

        return {
          uid: matched.uid,
          fullName: matched.fullName,
          email: matched.email,
          mobile: matched.mobile,
          dob: matched.dob,
          gender: matched.gender,
          category: matched.category,
          district: matched.district,
          qualification: matched.qualification,
          photoUrl: matched.photoUrl,
          role: matched.role,
          plan: matched.plan,
          planId: matched.planId,
          planTitle: matched.planTitle,
          twoFactorEnabled: matched.twoFactorEnabled,
          passwordStatus: matched.passwordStatus,
          loginCount: matched.loginCount,
          createdAt: matched.createdAt,
          updatedAt: matched.updatedAt,
        };
      });

      res.json({ user });
    } catch (err) {
      console.error('Cloud find-user error:', err);
      res.status(500).json({ user: null });
    }
  });

  app.post('/api/cloud/check-availability', async (req, res) => {
    if (!checkAuthRateLimit(req, res, 50)) return;
    try {
      const { email, mobile, excludeUid } = req.body as {
        email?: string;
        mobile?: string;
        excludeUid?: string;
      };
      const cleanEmail = canonicalEmailKey(email);
      const cleanMobile = normalizeMobKey(mobile);
      const conflicts = await withStoreLock((store) =>
        findRegistrationConflicts(store, cleanEmail, cleanMobile, excludeUid)
      );
      if (conflicts.duplicateEmail || conflicts.duplicateMobile) {
        const msg = buildDuplicateMessage(conflicts.duplicateEmail, conflicts.duplicateMobile);
        res.json({
          available: false,
          duplicateEmail: conflicts.duplicateEmail,
          duplicateMobile: conflicts.duplicateMobile,
          ...msg,
        });
        return;
      }
      res.json({ available: true, duplicateEmail: false, duplicateMobile: false });
    } catch (err) {
      console.error('Cloud check-availability error:', err);
      res.status(500).json({ available: false, messageEn: 'Availability verification failed.' });
    }
  });

  app.post('/api/cloud/register', async (req, res) => {
    if (!checkAuthRateLimit(req, res, 30)) return;
    try {
      const { user, credentialHash } = req.body as {
        user?: any;
        credentialHash?: string;
      };
      const cleanEmail = canonicalEmailKey(user?.email);
      const cleanMobile = normalizeMobKey(user?.mobile);
      const mobDigits = normalizeDigits(cleanMobile);

      if (!user || !user.fullName?.trim() || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanEmail) || mobDigits.length < 10) {
        res.status(400).json({
          ok: false,
          messageHi: 'कृपया मान्य नाम, ईमेल आईडी और 10-अंकों का मोबाइल नंबर दर्ज करें।',
          messageEn: 'Please provide a valid full name, email ID, and 10-digit mobile number.',
        });
        return;
      }

      const outcome = await withStoreLock(async (store) => {
        const conflicts = findRegistrationConflicts(store, cleanEmail, cleanMobile);
        if (conflicts.duplicateEmail || conflicts.duplicateMobile) {
          const msg = buildDuplicateMessage(conflicts.duplicateEmail, conflicts.duplicateMobile);
          return {
            ok: false as const,
            status: 409,
            duplicateEmail: conflicts.duplicateEmail,
            duplicateMobile: conflicts.duplicateMobile,
            ...msg,
          };
        }

        const safeUid =
          typeof user.uid === 'string' && /^[a-zA-Z0-9_\-]{4,128}$/.test(user.uid) && !store.users[user.uid]
            ? user.uid
            : `cand-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}`;

        const nowIso = new Date().toISOString();
        const sanitizedUser = {
          ...user,
          uid: safeUid,
          fullName: String(user.fullName).trim().slice(0, 100),
          email: cleanEmail,
          mobile: cleanMobile,
          district: String(user.district || '').trim().slice(0, 60),
          role: 'candidate' as const, // Integrity: never allow self-registration admin escalation
          plan: 'free' as const,
          twoFactorEnabled: true,
          passwordStatus: credentialHash ? 'active' : undefined,
          createdAt: nowIso,
          updatedAt: nowIso,
        };

        store.users[safeUid] = sanitizedUser;
        if (credentialHash) {
          store.credentials[`email:${cleanEmail}`] = credentialHash;
          store.credentials[`mobile:${cleanMobile}`] = credentialHash;
        }
        store.updatedAt = nowIso;
        await writeCloudStore(store);

        const sessionToken = await issueSignedSessionToken(DATA_DIR, {
          uid: safeUid,
          email: cleanEmail,
          mobile: cleanMobile,
          role: 'candidate',
        });

        return { ok: true as const, status: 200, user: sanitizedUser, sessionToken };
      });

      res.status(outcome.status).json(outcome);
    } catch (err) {
      console.error('Cloud register error:', err);
      res.status(500).json({
        ok: false,
        messageHi: 'पंजीकरण सुरक्षित करने में सर्वर त्रुटि हुई।',
        messageEn: 'Server error while saving registration.',
      });
    }
  });

  app.post('/api/cloud/credentials/save', async (req, res) => {
    if (!checkAuthRateLimit(req, res, 30)) return;
    try {
      const { email, mobile, hash } = req.body as {
        email?: string;
        mobile?: string;
        hash?: string;
      };
      if (typeof hash !== 'string' || hash.length < 6 || hash.length > 256 || hash === '__REMOVED__') {
        res.status(400).json({ ok: false, error: 'Valid credential hash is required.' });
        return;
      }

      const outcome = await withStoreLock(async (store) => {
        const actor = await resolveVerifiedRequestIdentity({
          req,
          dataDir: DATA_DIR,
          firebaseApiKey,
          store,
          isAdminEmailOrMob,
        });
        if (!actor) {
          return { status: 401 as const, error: 'Authentication required to update credentials.' };
        }

        const cleanTargetEmail = canonicalEmailKey(email);
        const cleanTargetMob = normalizeMobKey(mobile);
        if (!actor.isAdmin) {
          const emailMatches = cleanTargetEmail && cleanTargetEmail === canonicalEmailKey(actor.email);
          const mobileMatches = cleanTargetMob && mobilesMatchCanonical(cleanTargetMob, actor.mobile);
          if (!emailMatches && !mobileMatches) {
            return { status: 403 as const, error: 'You may only update credentials for your own account.' };
          }
        }

        if (cleanTargetEmail) {
          store.credentials[`email:${cleanTargetEmail}`] = hash;
        }
        if (cleanTargetMob) {
          store.credentials[`mobile:${cleanTargetMob}`] = hash;
        }
        if (actor.isAdmin && isAdminEmailOrMob(email, mobile)) {
          store.credentials['email:aaravitssolutions@gmail.com'] = hash;
          store.credentials['email:admin@aaravitsolutions.com'] = hash;
          store.credentials['mobile:+917607640067'] = hash;
        }
        store.updatedAt = new Date().toISOString();
        await writeCloudStore(store);
        return { status: 200 as const };
      });

      if (outcome.status !== 200) {
        res.status(outcome.status).json({ ok: false, error: outcome.error });
        return;
      }
      res.json({ ok: true });
    } catch (err) {
      console.error('Cloud credentials save error:', err);
      res.status(500).json({ ok: false });
    }
  });

  app.post('/api/cloud/credentials/verify', async (req, res) => {
    if (!checkAuthRateLimit(req, res, 45)) return;
    try {
      const { identifier, hash, legacyHash } = req.body as {
        identifier?: string;
        hash?: string;
        legacyHash?: string;
      };
      const clean = canonicalEmailKey(identifier);
      if (!clean || !hash) {
        res.json({ match: null });
        return;
      }
      const isEmailIdent = clean.includes('@');
      const normMob = !isEmailIdent ? normalizeMobKey(clean) : '';
      const key = isEmailIdent ? `email:${clean}` : `mobile:${normMob}`;
      const result = await withStoreLock(async (store) => {
        const stored = store.credentials[key];
        if (!stored) return { match: null as null };
        if (stored === '__REMOVED__') return { match: 'removed' as const };
        let matched = stored === hash;
        if (!matched && legacyHash && stored === legacyHash) {
          // Transparently upgrade legacy FNV hash to SHA-256 on verified login
          store.credentials[key] = hash;
          store.updatedAt = new Date().toISOString();
          await writeCloudStore(store);
          matched = true;
        }
        if (!matched) return { match: false as const };

        const matchedUser = Object.values(store.users || {}).find(
          (u: any) =>
            (isEmailIdent && canonicalEmailKey(u?.email) === clean) ||
            (!isEmailIdent && mobilesMatchCanonical(u?.mobile, normMob))
        );
        const isAdminAcct =
          isAdminEmailOrMob(
            matchedUser?.email || (isEmailIdent ? clean : undefined),
            matchedUser?.mobile || (!isEmailIdent ? normMob : undefined)
          ) || matchedUser?.role === 'admin';
        const sessionToken = await issueSignedSessionToken(DATA_DIR, {
          uid: matchedUser?.uid || (isAdminAcct ? 'user-76076ck' : `usr_${crypto.randomBytes(6).toString('hex')}`),
          email: matchedUser?.email || (isEmailIdent ? clean : isAdminAcct ? 'aaravitssolutions@gmail.com' : ''),
          mobile: matchedUser?.mobile || normMob || undefined,
          role: isAdminAcct ? 'admin' : 'candidate',
        });
        return { match: true as const, sessionToken };
      });
      res.json(result);
    } catch (err) {
      console.error('Cloud credentials verify error:', err);
      res.json({ match: null });
    }
  });

  app.post('/api/cloud/credentials/status', async (req, res) => {
    try {
      const { users: targetUsers } = req.body as {
        users?: Array<{ uid: string; email?: string; mobile?: string }>;
      };
      if (!Array.isArray(targetUsers)) {
        res.json({ statuses: {} });
        return;
      }
      const outcome = await withStoreLock(async (store) => {
        const actor = await resolveVerifiedRequestIdentity({
          req,
          dataDir: DATA_DIR,
          firebaseApiKey,
          store,
          isAdminEmailOrMob,
        });
        if (!actor) {
          return { unauthorized: true as const };
        }
        const scopedUsers = actor.isAdmin
          ? targetUsers
          : targetUsers.filter((u) => u?.uid && u.uid === actor.uid);

        const result: Record<string, 'active' | 'removed' | 'unset'> = {};
        for (const u of scopedUsers) {
          if (!u?.uid) continue;
          const eKey = u.email ? `email:${u.email.trim().toLowerCase()}` : '';
          const mNorm = normalizeMobKey(u.mobile);
          const mKey = mNorm ? `mobile:${mNorm}` : '';
          const eVal = eKey ? store.credentials[eKey] : undefined;
          const mVal = mKey ? store.credentials[mKey] : undefined;
          if (eVal === '__REMOVED__' || mVal === '__REMOVED__') {
            result[u.uid] = 'removed';
          } else if (eVal || mVal) {
            result[u.uid] = 'active';
          } else {
            result[u.uid] = 'unset';
          }
        }
        return { unauthorized: false as const, statuses: result };
      });
      if (outcome.unauthorized) {
        res.status(401).json({ statuses: {}, error: 'Authentication required.' });
        return;
      }
      res.json({ statuses: outcome.statuses });
    } catch (err) {
      console.error('Cloud credentials status error:', err);
      res.status(500).json({ statuses: {} });
    }
  });

  app.post('/api/cloud/credentials/remove', async (req, res) => {
    try {
      const { email, mobile } = req.body as {
        email?: string;
        mobile?: string;
      };
      if (isAdminEmailOrMob(email, mobile)) {
        res.status(400).json({ ok: false, error: 'Primary admin credential cannot be deleted.' });
        return;
      }
      const outcome = await withStoreLock(async (store) => {
        const actor = await resolveVerifiedRequestIdentity({
          req,
          dataDir: DATA_DIR,
          firebaseApiKey,
          store,
          isAdminEmailOrMob,
        });
        if (!actor) {
          return { status: 401 as const, error: 'Authentication required.' };
        }
        if (!actor.isAdmin) {
          return { status: 403 as const, error: 'Admin permission required.' };
        }
        if (email) {
          store.credentials[`email:${email.trim().toLowerCase()}`] = '__REMOVED__';
        }
        const normMob = normalizeMobKey(mobile);
        if (normMob) {
          store.credentials[`mobile:${normMob}`] = '__REMOVED__';
        }
        store.updatedAt = new Date().toISOString();
        await writeCloudStore(store);
        return { status: 200 as const };
      });
      if (outcome.status !== 200) {
        res.status(outcome.status).json({ ok: false, error: outcome.error });
        return;
      }
      res.json({ ok: true });
    } catch (err) {
      console.error('Cloud credentials remove error:', err);
      res.status(500).json({ ok: false });
    }
  });

  app.post('/api/cloud/delete-account', async (req, res) => {
    if (!checkAuthRateLimit(req, res, 15)) return;
    try {
      const { uid, email, mobile } = req.body as {
        uid?: string;
        email?: string;
        mobile?: string;
      };
      const cleanUid = (uid || '').trim();
      const cleanEmail = canonicalEmailKey(email);
      const cleanMobile = normalizeMobKey(mobile);

      const deleted = await withStoreLock(async (store) => {
        const actor = await resolveVerifiedRequestIdentity({
          req,
          dataDir: DATA_DIR,
          firebaseApiKey,
          store,
          isAdminEmailOrMob,
        });
        if (!actor) {
          return { httpStatus: 401 as const, error: 'Authentication required to delete an account.' };
        }

        const effectiveUid = actor.isAdmin ? cleanUid : actor.uid;
        const effectiveEmail = actor.isAdmin ? cleanEmail : canonicalEmailKey(actor.email);
        const effectiveMobile = actor.isAdmin ? cleanMobile : normalizeMobKey(actor.mobile);

        if (!actor.isAdmin) {
          const uidMismatch = cleanUid && cleanUid !== actor.uid;
          const emailMismatch = cleanEmail && cleanEmail !== canonicalEmailKey(actor.email);
          const mobileMismatch = cleanMobile && !mobilesMatchCanonical(cleanMobile, actor.mobile);
          if (uidMismatch || emailMismatch || mobileMismatch) {
            return { httpStatus: 403 as const, error: 'You can only delete your own account.' };
          }
        }

        if (!effectiveUid && !effectiveEmail && !effectiveMobile) {
          return { httpStatus: 400 as const, error: 'Account identifier required.' };
        }
        if (isAdminEmailOrMob(effectiveEmail, effectiveMobile) || effectiveUid === 'user-76076ck') {
          return {
            httpStatus: 403 as const,
            error: 'Primary system administrator account cannot be self-deleted.',
          };
        }

        const matchedUids = new Set<string>();
        if (effectiveUid && store.users[effectiveUid]) {
          if (
            isAdminEmailOrMob(store.users[effectiveUid]?.email, store.users[effectiveUid]?.mobile) ||
            store.users[effectiveUid]?.role === 'admin'
          ) {
            return { httpStatus: 403 as const, error: 'Administrator accounts cannot be self-deleted.' };
          }
          matchedUids.add(effectiveUid);
        }
        if (actor.isAdmin) {
          for (const [id, u] of Object.entries(store.users)) {
            const uEmail = canonicalEmailKey((u as any)?.email);
            const uMob = normalizeMobKey((u as any)?.mobile);
            if ((effectiveEmail && uEmail === effectiveEmail) || (effectiveMobile && uMob === effectiveMobile)) {
              if (isAdminEmailOrMob(uEmail, uMob) || (u as any)?.role === 'admin') {
                return { httpStatus: 403 as const, error: 'Administrator accounts cannot be self-deleted.' };
              }
              matchedUids.add(id);
            }
          }
        } else if (effectiveUid) {
          matchedUids.add(effectiveUid);
        }

        for (const targetUid of matchedUids) {
          const rec = store.users[targetUid];
          if (rec?.email) delete store.credentials[`email:${canonicalEmailKey(rec.email)}`];
          if (rec?.mobile) delete store.credentials[`mobile:${normalizeMobKey(rec.mobile)}`];
          delete store.users[targetUid];
          if (store.userJobAlerts?.[targetUid]) {
            delete store.userJobAlerts[targetUid];
          }
        }
        if (effectiveEmail) delete store.credentials[`email:${effectiveEmail}`];
        if (effectiveMobile) delete store.credentials[`mobile:${effectiveMobile}`];

        for (const [scId, sc] of Object.entries(store.scoreCards)) {
          if (sc?.userId && matchedUids.has(sc.userId)) {
            delete store.scoreCards[scId];
          }
        }
        for (const [bmId, bm] of Object.entries(store.bookmarks)) {
          if (bm?.userId && matchedUids.has(bm.userId)) {
            delete store.bookmarks[bmId];
          }
        }
        for (const [mkId, mk] of Object.entries(store.mistakes)) {
          if (mk?.userId && matchedUids.has(mk.userId)) {
            delete store.mistakes[mkId];
          }
        }
        for (const [telId, tel] of Object.entries(store.telemetry)) {
          if (tel?.userId && matchedUids.has(tel.userId)) {
            delete store.telemetry[telId];
          }
        }

        store.updatedAt = new Date().toISOString();
        await writeCloudStore(store);
        return { httpStatus: 200 as const, count: matchedUids.size };
      });

      if (deleted.httpStatus !== 200) {
        res.status(deleted.httpStatus).json({ ok: false, error: deleted.error });
        return;
      }

      res.json({ ok: true, deletedProfiles: deleted.count });
    } catch (err) {
      console.error('Cloud account deletion error:', err);
      res.status(500).json({ ok: false, error: 'Failed to delete account data.' });
    }
  });

  // ---------------------------------------------------------------------------
  // Server-Side 6-Digit OTP Dispatch & Verification Engine
  // Supports Resend (Email) / Twilio (SMS) when configured + in-app instant verification
  // ---------------------------------------------------------------------------
  interface ServerOtpEntry {
    otpId: string;
    salt: string;
    codeDigest: string;
    purpose: 'login_2fa' | 'otp_login' | 'register_verify' | 'password_reset';
    channel: 'mobile' | 'email' | 'both';
    recipientEmail?: string;
    recipientMobile?: string;
    createdAt: number;
    expiresAt: number;
    attempts: number;
  }

  const serverOtpStore = new Map<string, ServerOtpEntry>();
  const OTP_TTL_MS = 5 * 60 * 1000;
  const MAX_SERVER_OTP_ATTEMPTS = 5;

  const pruneExpiredOtps = () => {
    const now = Date.now();
    for (const [id, entry] of serverOtpStore.entries()) {
      if (now > entry.expiresAt) {
        serverOtpStore.delete(id);
      }
    }
  };

  const hashServerOtp = (otpId: string, salt: string, purpose: string, code: string) =>
    crypto
      .createHash('sha256')
      .update(`tet_srv_otp_v1:${otpId}:${salt}:${purpose}:${code}`)
      .digest('hex');

  const isPlausibleNonAiSecret = (raw?: string): string | null => {
    const geminiKey = (process.env.GEMINI_API_KEY || '').trim();
    const val = (raw || '').trim();
    if (!val) return null;
    if (geminiKey && val === geminiKey) return null;
    if (/^(AQ\.|AIza|ya29\.|MY_|YOUR_|REPLACE_|CHANGEME)/i.test(val)) return null;
    return val;
  };

  const resolveEmailDeliveryConfig = () => {
    const geminiKey = (process.env.GEMINI_API_KEY || '').trim();
    const rawEmailFrom = isPlausibleNonAiSecret(process.env.OTP_EMAIL_FROM);
    const validEmailFrom =
      rawEmailFrom &&
      /^([^<>\r\n]+<\s*[^\s@<>]+@[^\s@<>]+\.[^\s@<>]+\s*>|[^\s@<>]+@[^\s@<>]+\.[^\s@<>]+)$/.test(
        rawEmailFrom
      )
        ? rawEmailFrom
        : null;

    const rawResendKey = isPlausibleNonAiSecret(process.env.RESEND_API_KEY);
    const resendApiKey =
      rawResendKey && /^re_[A-Za-z0-9_]{12,}$/.test(rawResendKey) ? rawResendKey : null;

    const resolveSmtpConfig = (): { host: string; port: number; user: string; pass: string } | null => {
      const smtpUser = isPlausibleNonAiSecret(process.env.SMTP_USER || process.env.GMAIL_USER);
      const smtpPass = isPlausibleNonAiSecret(process.env.SMTP_PASS || process.env.GMAIL_APP_PASSWORD);
      if (!smtpUser || !smtpPass || smtpPass.length < 4) return null;

      const isPlausibleSmtpUser =
        /^[^\s@<>]+@[^\s@<>]+\.[^\s@<>]+$/.test(smtpUser) || /^[a-zA-Z0-9._+-]{2,64}$/.test(smtpUser);
      if (!isPlausibleSmtpUser) return null;

      const rawHost = (process.env.SMTP_HOST || '').trim().replace(/^smtps?:\/\//i, '').split(':')[0];
      const isHostnameValid =
        Boolean(rawHost) &&
        rawHost.length <= 253 &&
        !rawHost.includes('_') &&
        !/^(AQ\.|AIza|ya29\.|re_|sk-|xox|SG\.)/i.test(rawHost) &&
        (!geminiKey || rawHost !== geminiKey) &&
        /^[a-zA-Z0-9-]+(?:\.[a-zA-Z0-9-]+)*\.[a-zA-Z]{2,24}$/.test(rawHost);

      let host: string | null = null;
      if (isHostnameValid) {
        host = rawHost;
      } else if (!rawHost && /@gmail\.com$|@googlemail\.com$/i.test(smtpUser)) {
        host = 'smtp.gmail.com';
      }
      if (!host) return null;

      const parsedPort = Number((process.env.SMTP_PORT || '').trim());
      const port =
        Number.isInteger(parsedPort) && parsedPort >= 1 && parsedPort <= 65535 ? parsedPort : 465;
      return { host, port, user: smtpUser, pass: smtpPass };
    };

    return {
      validEmailFrom,
      resendApiKey,
      smtpConfig: resolveSmtpConfig(),
    };
  };

  app.post('/api/otp/send', async (req, res) => {
    if (!checkAuthRateLimit(req, res, 35)) return;
    try {
      pruneExpiredOtps();
      const { channel, purpose, recipientEmail, recipientMobile } = req.body as {
        channel?: 'mobile' | 'email' | 'both';
        purpose?: 'login_2fa' | 'otp_login' | 'register_verify' | 'password_reset';
        recipientEmail?: string;
        recipientMobile?: string;
      };

      const cleanEmail = (recipientEmail || '').trim().toLowerCase() || undefined;
      const cleanMobile = normalizeMobKey(recipientMobile) || undefined;
      if (!cleanEmail && !cleanMobile) {
        res.status(400).json({
          ok: false,
          errorCode: 'MISSING_RECIPIENT',
          messageHi: 'OTP भेजने के लिए कम से कम एक मान्य ईमेल या मोबाइल नंबर आवश्यक है।',
          messageEn: 'At least one valid email ID or mobile number is required to send OTP.',
        });
        return;
      }

      const validPurposes = new Set(['login_2fa', 'otp_login', 'register_verify', 'password_reset']);
      const safePurpose = purpose && validPurposes.has(purpose) ? purpose : 'login_2fa';

      let resolvedChannel: 'mobile' | 'email' | 'both' =
        channel === 'mobile' || channel === 'email' || channel === 'both' ? channel : 'both';
      if (resolvedChannel === 'both' && (!cleanEmail || !cleanMobile)) {
        resolvedChannel = cleanMobile ? 'mobile' : 'email';
      } else if (resolvedChannel === 'email' && !cleanEmail && cleanMobile) {
        resolvedChannel = 'mobile';
      } else if (resolvedChannel === 'mobile' && !cleanMobile && cleanEmail) {
        resolvedChannel = 'email';
      }

      const code = String(crypto.randomInt(100000, 1000000));
      const otpId = crypto.randomUUID();
      const salt = crypto.randomBytes(12).toString('hex');
      const now = Date.now();
      const expiresAt = now + OTP_TTL_MS;

      serverOtpStore.set(otpId, {
        otpId,
        salt,
        codeDigest: hashServerOtp(otpId, salt, safePurpose, code),
        purpose: safePurpose,
        channel: resolvedChannel,
        recipientEmail: cleanEmail,
        recipientMobile: cleanMobile,
        createdAt: now,
        expiresAt,
        attempts: 0,
      });

      const sentVia = { email: false, sms: false };
      const { validEmailFrom, resendApiKey, smtpConfig } = resolveEmailDeliveryConfig();

      const rawTwilioSid = isPlausibleNonAiSecret(process.env.TWILIO_ACCOUNT_SID);
      const rawTwilioToken = isPlausibleNonAiSecret(process.env.TWILIO_AUTH_TOKEN);
      const rawTwilioFrom = isPlausibleNonAiSecret(process.env.TWILIO_FROM);
      const twilioConfig =
        rawTwilioSid &&
        /^AC[a-f0-9]{32}$/i.test(rawTwilioSid) &&
        rawTwilioToken &&
        rawTwilioToken.length >= 16 &&
        rawTwilioFrom &&
        (/^\+\d{7,15}$/.test(rawTwilioFrom) || /^[A-Za-z0-9]{2,11}$/.test(rawTwilioFrom))
          ? { sid: rawTwilioSid, token: rawTwilioToken, from: rawTwilioFrom }
          : null;

      const rawFast2SmsKey = isPlausibleNonAiSecret(process.env.FAST2SMS_API_KEY);
      const fast2SmsApiKey =
        rawFast2SmsKey &&
        rawFast2SmsKey.length >= 16 &&
        !/^(re_|AC[a-f0-9]{32}|SG\.|sk-|xox)/i.test(rawFast2SmsKey)
          ? rawFast2SmsKey
          : null;

      const emailGatewayConfigured = Boolean(resendApiKey || smtpConfig);
      const smsGatewayConfigured = Boolean(twilioConfig || fast2SmsApiKey);

      // 1A. Attempt real Email dispatch via Resend API when RESEND_API_KEY is valid
      if ((resolvedChannel === 'email' || resolvedChannel === 'both') && cleanEmail && resendApiKey) {
        try {
          const emailRes = await fetch('https://api.resend.com/emails', {
            method: 'POST',
            headers: {
              Authorization: `Bearer ${resendApiKey}`,
              'Content-Type': 'application/json',
            },
            body: JSON.stringify({
              from: validEmailFrom || 'TET MASTER <onboarding@resend.dev>',
              to: [cleanEmail],
              subject: `TET MASTER Verification Code: ${code}`,
              text: `Your TET MASTER 6-digit verification OTP is ${code}. Valid for 5 minutes.`,
            }),
            signal: AbortSignal.timeout(5000),
          });
          if (emailRes.ok) sentVia.email = true;
        } catch (emailErr: any) {
          console.info('Optional Resend Email OTP dispatch skipped:', emailErr?.code || emailErr?.name || 'UNAVAILABLE');
        }
      }

      // 1B. Attempt real Email dispatch via validated SMTP / Gmail App Password when configured
      if (
        !sentVia.email &&
        (resolvedChannel === 'email' || resolvedChannel === 'both') &&
        cleanEmail &&
        smtpConfig
      ) {
        try {
          const transporter = nodemailer.createTransport({
            host: smtpConfig.host,
            port: smtpConfig.port,
            secure: smtpConfig.port === 465,
            auth: { user: smtpConfig.user, pass: smtpConfig.pass },
            connectionTimeout: 5000,
            greetingTimeout: 5000,
            socketTimeout: 5000,
          });
          await transporter.sendMail({
            from: validEmailFrom || `"TET MASTER Portal" <${smtpConfig.user}>`,
            to: cleanEmail,
            subject: `TET MASTER Verification OTP: ${code}`,
            text: `Your TET MASTER 6-digit verification OTP is ${code}. It is valid for 5 minutes.`,
            html: `<div style="font-family:sans-serif;padding:16px"><h2>TET MASTER Verification OTP</h2><p>Your 6-digit verification code is:</p><div style="font-size:28px;font-weight:bold;letter-spacing:6px;margin:12px 0">${code}</div><p>Valid for 5 minutes. Do not share this code with anyone.</p></div>`,
          });
          sentVia.email = true;
        } catch (smtpErr: any) {
          console.info('Optional SMTP Email OTP dispatch skipped:', smtpErr?.code || smtpErr?.responseCode || 'AUTH_OR_NETWORK');
        }
      }

      // 2A. Attempt real SMS dispatch via Twilio REST API when validated credentials are configured
      if (
        (resolvedChannel === 'mobile' || resolvedChannel === 'both') &&
        cleanMobile &&
        twilioConfig
      ) {
        try {
          const authToken = Buffer.from(
            `${twilioConfig.sid}:${twilioConfig.token}`
          ).toString('base64');
          const form = new URLSearchParams({
            To: cleanMobile,
            From: twilioConfig.from,
            Body: `Your TET MASTER verification OTP is ${code}. Valid for 5 minutes.`,
          });
          const smsRes = await fetch(
            `https://api.twilio.com/2010-04-01/Accounts/${encodeURIComponent(
              twilioConfig.sid
            )}/Messages.json`,
            {
              method: 'POST',
              headers: {
                Authorization: `Basic ${authToken}`,
                'Content-Type': 'application/x-www-form-urlencoded',
              },
              body: form.toString(),
              signal: AbortSignal.timeout(5000),
            }
          );
          if (smsRes.ok) sentVia.sms = true;
        } catch (smsErr: any) {
          console.info('Optional Twilio SMS OTP dispatch skipped:', smsErr?.code || smsErr?.name || 'UNAVAILABLE');
        }
      }

      // 2B. Attempt real SMS dispatch via Fast2SMS (Indian 10-digit mobile numbers)
      if (
        !sentVia.sms &&
        (resolvedChannel === 'mobile' || resolvedChannel === 'both') &&
        cleanMobile &&
        fast2SmsApiKey
      ) {
        try {
          const tenDigits = normalizeDigits(cleanMobile).slice(-10);
          if (tenDigits.length === 10) {
            const f2sRes = await fetch('https://www.fast2sms.com/dev/bulkV2', {
              method: 'POST',
              headers: {
                authorization: fast2SmsApiKey,
                'Content-Type': 'application/json',
              },
              body: JSON.stringify({
                route: 'q',
                message: `Your OTP for verification is ${code}. Do not share with anyone.`,
                language: 'english',
                flash: 0,
                numbers: tenDigits,
              }),
              signal: AbortSignal.timeout(7000),
            });
            const f2sData = await f2sRes.json().catch(() => null);
            if (f2sRes.ok && f2sData?.return !== false) sentVia.sms = true;
          }
        } catch (f2sErr: any) {
          console.error('Fast2SMS OTP dispatch failed:', f2sErr?.message || f2sErr);
        }
      }

      const carrierDelivered =
        (resolvedChannel === 'email' && sentVia.email) ||
        (resolvedChannel === 'mobile' && sentVia.sms) ||
        (resolvedChannel === 'both' && (sentVia.email || sentVia.sms));

      const deliveryMode: 'carrier' | 'in_app' = carrierDelivered ? 'carrier' : 'in_app';

      res.json({
        ok: true,
        otpId,
        channel: resolvedChannel,
        purpose: safePurpose,
        deliveryMode,
        sentVia,
        gatewayConfigured: { email: emailGatewayConfigured, sms: smsGatewayConfigured },
        expiresAt,
        expiresInSeconds: Math.floor(OTP_TTL_MS / 1000),
        ...(deliveryMode === 'in_app' ? { code } : {}),
      });
    } catch (err) {
      console.error('Server OTP send error:', err);
      res.status(500).json({
        ok: false,
        errorCode: 'OTP_SEND_FAILED',
        messageHi: 'OTP भेजने में सर्वर त्रुटि हुई। कृपया पुनः प्रयास करें।',
        messageEn: 'Server error while dispatching OTP. Please try again.',
      });
    }
  });

  // -------------------------------------------------------------------------
  // Dedicated Indian (+91) Mobile OTP Endpoints: Fast2SMS Primary + Twilio Backup
  // -------------------------------------------------------------------------
  interface MobileOtpEntry {
    mobile10: string;
    otpHash: string;
    salt: string;
    createdAt: number;
    expiresAt: number;
    attempts: number;
  }

  const mobileOtpStore = new Map<string, MobileOtpEntry>();
  const MOBILE_OTP_TTL_MS = 5 * 60 * 1000;
  const MAX_MOBILE_OTP_ATTEMPTS = 3;

  const cleanIndianMobile10 = (raw: unknown): string => {
    let digits = String(raw || '').replace(/[^\d]/g, '');
    if (digits.length === 14 && digits.startsWith('0091')) {
      digits = digits.slice(4);
    } else if (digits.length === 13 && digits.startsWith('910')) {
      digits = digits.slice(3);
    } else if (digits.length === 12 && digits.startsWith('91')) {
      digits = digits.slice(2);
    } else if (digits.length === 11 && digits.startsWith('0')) {
      digits = digits.slice(1);
    }
    return digits;
  };

  const hashMobileOtp = (salt: string, mobile10: string, otp: string) =>
    crypto
      .createHash('sha256')
      .update(`tet_mob_otp_v1:${salt}:${mobile10}:${otp}`)
      .digest('hex');

  const verifyMobileOtpHash = (candidateHex: string, storedHex: string): boolean => {
    const a = Buffer.from(candidateHex, 'hex');
    const b = Buffer.from(storedHex, 'hex');
    return a.length === b.length && a.length > 0 && crypto.timingSafeEqual(a, b);
  };

  const pruneMobileOtps = () => {
    const now = Date.now();
    for (const [k, v] of mobileOtpStore.entries()) {
      if (now > v.expiresAt) {
        mobileOtpStore.delete(k);
      }
    }
    if (mobileOtpStore.size > 10000) {
      const oldestKey = mobileOtpStore.keys().next().value;
      if (oldestKey) mobileOtpStore.delete(oldestKey);
    }
  };

  app.post('/api/otp/send-mobile', async (req, res) => {
    if (!checkAuthRateLimit(req, res, 30)) return;
    try {
      pruneMobileOtps();
      const { mobile } = (req.body || {}) as { mobile?: string };
      const mobile10 = cleanIndianMobile10(mobile);

      if (!/^\d{10}$/.test(mobile10)) {
        res.status(400).json({
          success: false,
          error: 'Please enter a valid 10-digit Indian mobile number.',
        });
        return;
      }

      const geminiSecret = (process.env.GEMINI_API_KEY || '').trim();
      const fast2SmsKey = (process.env.FAST2SMS_API_KEY || '').trim();
      if (
        !fast2SmsKey ||
        fast2SmsKey === '.' ||
        fast2SmsKey === '0' ||
        (geminiSecret && fast2SmsKey === geminiSecret) ||
        /^(AQ\.|AIza|ya29\.|MY_|YOUR_|REPLACE_|CHANGEME)/i.test(fast2SmsKey)
      ) {
        res.status(400).json({
          success: false,
          error: 'Fast2SMS key missing in Secrets',
        });
        return;
      }

      const otp = String(crypto.randomInt(100000, 1000000));
      const salt = crypto.randomBytes(12).toString('hex');
      const now = Date.now();

      mobileOtpStore.set(mobile10, {
        mobile10,
        otpHash: hashMobileOtp(salt, mobile10, otp),
        salt,
        createdAt: now,
        expiresAt: now + MOBILE_OTP_TTL_MS,
        attempts: 0,
      });

      const smsMessage = `Your OTP for verification is ${otp}. Do not share with anyone.`;

      // 1. Primary: Fast2SMS
      let fast2SmsError = '';
      let delivered = false;
      try {
        const f2sRes = await fetch('https://www.fast2sms.com/dev/bulkV2', {
          method: 'POST',
          headers: {
            authorization: fast2SmsKey,
            'Content-Type': 'application/json',
          },
          body: JSON.stringify({
            route: 'q',
            message: smsMessage,
            language: 'english',
            flash: 0,
            numbers: mobile10,
          }),
          signal: AbortSignal.timeout(8000),
        });

        const f2sRawText = await f2sRes.text();
        let f2sJson: any = null;
        try {
          f2sJson = JSON.parse(f2sRawText);
        } catch {
          f2sJson = { raw: f2sRawText };
        }

        if (!IS_PROD) {
          console.info('Fast2SMS API response:', f2sRes.status, f2sJson);
        }

        if (f2sRes.ok && f2sJson?.return !== false) {
          delivered = true;
        } else {
          const parsedMsg = Array.isArray(f2sJson?.message)
            ? f2sJson.message.join(', ')
            : f2sJson?.message;
          fast2SmsError =
            parsedMsg ||
            f2sJson?.error ||
            (typeof f2sJson?.raw === 'string' && f2sJson.raw) ||
            `Fast2SMS failed with HTTP ${f2sRes.status}`;
          console.error('Fast2SMS delivery error:', f2sRes.status, f2sJson);
        }
      } catch (err: any) {
        fast2SmsError = err?.message || 'Fast2SMS network request failed';
        console.error('Fast2SMS request exception:', fast2SmsError);
      }

      if (delivered) {
        res.json({ success: true, message: 'OTP Sent' });
        return;
      }

      // 2. Backup: Twilio
      const twSid = (process.env.TWILIO_ACCOUNT_SID || '').trim();
      const twToken = (process.env.TWILIO_AUTH_TOKEN || '').trim();
      const twFrom = (process.env.TWILIO_FROM || '').trim();
      const hasTwilio =
        Boolean(twSid && /^AC[a-f0-9]{32}$/i.test(twSid)) &&
        Boolean(twToken && twToken !== '.' && twToken !== '0' && twToken.length >= 16) &&
        Boolean(twFrom && twFrom !== '.' && twFrom !== '0');

      let twilioError = '';
      if (hasTwilio) {
        try {
          const authToken = Buffer.from(`${twSid}:${twToken}`).toString('base64');
          const form = new URLSearchParams({
            To: `+91${mobile10}`,
            From: twFrom,
            Body: smsMessage,
          });
          const twRes = await fetch(
            `https://api.twilio.com/2010-04-01/Accounts/${encodeURIComponent(twSid)}/Messages.json`,
            {
              method: 'POST',
              headers: {
                Authorization: `Basic ${authToken}`,
                'Content-Type': 'application/x-www-form-urlencoded',
              },
              body: form.toString(),
              signal: AbortSignal.timeout(8000),
            }
          );
          const twJson: any = await twRes.json().catch(() => null);
          if (twRes.ok) {
            res.json({ success: true, message: 'OTP Sent' });
            return;
          }
          twilioError = twJson?.message || `Twilio HTTP ${twRes.status}`;
          console.error('Twilio backup delivery error:', twRes.status, twilioError);
        } catch (twErr: any) {
          twilioError = twErr?.message || 'Twilio backup request failed';
          console.error('Twilio backup exception:', twilioError);
        }
      }

      mobileOtpStore.delete(mobile10);
      const exactError = twilioError
        ? `${fast2SmsError} (Twilio backup: ${twilioError})`
        : fast2SmsError || 'Failed to send SMS OTP';
      res.status(502).json({
        success: false,
        error: exactError,
      });
    } catch (err: any) {
      console.error('Server /api/otp/send-mobile error:', err);
      res.status(500).json({
        success: false,
        error: err?.message || 'Internal server error while sending mobile OTP',
      });
    }
  });

  app.post('/api/otp/verify-mobile', async (req, res) => {
    if (!checkAuthRateLimit(req, res, 45)) return;
    try {
      pruneMobileOtps();
      const { mobile, otp } = (req.body || {}) as { mobile?: string; otp?: string };
      const mobile10 = cleanIndianMobile10(mobile);
      const cleanOtp = String(otp || '').replace(/[^\d]/g, '').trim();

      if (!/^\d{10}$/.test(mobile10)) {
        res.status(400).json({
          success: false,
          valid: false,
          error: 'Please enter a valid 10-digit Indian mobile number.',
        });
        return;
      }

      if (!/^\d{6}$/.test(cleanOtp)) {
        res.status(400).json({
          success: false,
          valid: false,
          error: 'Please enter a valid 6-digit OTP.',
        });
        return;
      }

      const entry = mobileOtpStore.get(mobile10);
      if (!entry) {
        res.status(404).json({
          success: false,
          valid: false,
          error: 'No active OTP found for this mobile number. Please request a new OTP.',
        });
        return;
      }

      if (Date.now() > entry.expiresAt) {
        mobileOtpStore.delete(mobile10);
        res.status(410).json({
          success: false,
          valid: false,
          error: 'OTP expired (5 min validity). Please request a new OTP.',
        });
        return;
      }

      if (entry.attempts >= MAX_MOBILE_OTP_ATTEMPTS) {
        mobileOtpStore.delete(mobile10);
        res.status(429).json({
          success: false,
          valid: false,
          error: 'Maximum wrong attempts (3) reached. Please request a new OTP.',
        });
        return;
      }

      const candidateHash = hashMobileOtp(entry.salt, mobile10, cleanOtp);
      if (!verifyMobileOtpHash(candidateHash, entry.otpHash)) {
        entry.attempts += 1;
        const remaining = Math.max(0, MAX_MOBILE_OTP_ATTEMPTS - entry.attempts);
        if (remaining === 0) {
          mobileOtpStore.delete(mobile10);
          res.status(400).json({
            success: false,
            valid: false,
            remainingAttempts: 0,
            error: 'Invalid OTP',
          });
          return;
        }
        res.status(400).json({
          success: false,
          valid: false,
          remainingAttempts: remaining,
          error: 'Invalid OTP',
        });
        return;
      }

      mobileOtpStore.delete(mobile10);
      const normalizedMob = `+91${mobile10}`;
      const sessionToken = await withStoreLock(async (store) => {
        const matchedUser = Object.values(store.users || {}).find((u: any) =>
          mobilesMatchCanonical(u?.mobile, normalizedMob)
        );
        const isAdminMob = isAdminEmailOrMob(matchedUser?.email, normalizedMob) || matchedUser?.role === 'admin';
        return issueSignedSessionToken(DATA_DIR, {
          uid: matchedUser?.uid || (isAdminMob ? 'user-76076ck' : `mob-${mobile10}`),
          email: matchedUser?.email || (isAdminMob ? 'aaravitssolutions@gmail.com' : ''),
          mobile: normalizedMob,
          role: isAdminMob ? 'admin' : 'candidate',
        });
      });

      res.json({
        success: true,
        valid: true,
        verified: true,
        mobile: normalizedMob,
        sessionToken,
        message: 'OTP verified successfully',
      });
    } catch (err: any) {
      console.error('Server /api/otp/verify-mobile error:', err);
      res.status(500).json({
        success: false,
        valid: false,
        error: err?.message || 'Server error while verifying OTP',
      });
    }
  });

  app.post('/api/otp/verify', async (req, res) => {
    if (!checkAuthRateLimit(req, res, 45)) return;
    try {
      pruneExpiredOtps();
      const { otpId, code, purpose } = req.body as {
        otpId?: string;
        code?: string;
        purpose?: string;
      };
      const cleanCode = String(code || '').replace(/[^\d]/g, '').trim();
      if (!/^\d{6}$/.test(cleanCode)) {
        res.status(400).json({
          valid: false,
          errorCode: 'INVALID_FORMAT',
          messageHi: 'कृपया 6-अंकों का मान्य संख्यात्मक OTP दर्ज करें।',
          messageEn: 'Please enter a valid 6-digit numeric OTP.',
        });
        return;
      }

      if (!otpId || !serverOtpStore.has(otpId)) {
        res.status(404).json({
          valid: false,
          errorCode: 'OTP_NOT_FOUND',
          messageHi: 'कोई सक्रिय OTP नहीं मिला। कृपया नया OTP भेजें।',
          messageEn: 'No active OTP found on server. Please request a fresh OTP.',
        });
        return;
      }

      const entry = serverOtpStore.get(otpId)!;
      if (purpose && entry.purpose !== purpose) {
        res.status(400).json({
          valid: false,
          errorCode: 'OTP_PURPOSE_MISMATCH',
          messageHi: 'यह OTP इस चरण के लिए मान्य नहीं है। कृपया नया OTP भेजें।',
          messageEn: 'This OTP does not match the current step. Please request a fresh OTP.',
        });
        return;
      }

      if (Date.now() > entry.expiresAt) {
        serverOtpStore.delete(otpId);
        res.status(410).json({
          valid: false,
          errorCode: 'OTP_EXPIRED',
          messageHi: 'OTP की समय-सीमा (5 मिनट) समाप्त हो गई है। कृपया नया OTP भेजें।',
          messageEn: 'OTP has expired (5 min limit). Please request a new OTP.',
        });
        return;
      }

      if (entry.attempts >= MAX_SERVER_OTP_ATTEMPTS) {
        serverOtpStore.delete(otpId);
        res.status(429).json({
          valid: false,
          errorCode: 'OTP_MAX_ATTEMPTS',
          messageHi: 'अधिकतम गलत प्रयास पूरे हो गए। कृपया नया OTP भेजें।',
          messageEn: 'Maximum wrong attempts exceeded. Please request a fresh OTP.',
        });
        return;
      }

      const candidateDigest = hashServerOtp(entry.otpId, entry.salt, entry.purpose, cleanCode);
      if (candidateDigest !== entry.codeDigest) {
        entry.attempts += 1;
        const remaining = Math.max(0, MAX_SERVER_OTP_ATTEMPTS - entry.attempts);
        if (remaining === 0) {
          serverOtpStore.delete(otpId);
          res.status(429).json({
            valid: false,
            errorCode: 'OTP_MAX_ATTEMPTS',
            remainingAttempts: 0,
            messageHi: 'अधिकतम गलत प्रयास पूरे हो गए। कृपया नया OTP भेजें।',
            messageEn: 'Maximum wrong attempts exceeded. Please request a fresh OTP.',
          });
          return;
        }
        res.status(400).json({
          valid: false,
          errorCode: 'OTP_INVALID',
          remainingAttempts: remaining,
          messageHi: `गलत OTP दर्ज किया गया है (${remaining} प्रयास शेष)।`,
          messageEn: `Incorrect OTP entered (${remaining} attempts remaining).`,
        });
        return;
      }

      serverOtpStore.delete(otpId);
      const sessionToken = await withStoreLock(async (store) => {
        const emailKey = canonicalEmailKey(entry.recipientEmail);
        const mobKey = entry.recipientMobile ? normalizeMobKey(entry.recipientMobile) : '';
        const matchedUser = Object.values(store.users || {}).find(
          (u: any) =>
            (emailKey && canonicalEmailKey(u?.email) === emailKey) ||
            (mobKey && mobilesMatchCanonical(u?.mobile, mobKey))
        );
        const isAdminAccount =
          isAdminEmailOrMob(emailKey || matchedUser?.email, mobKey || matchedUser?.mobile) ||
          matchedUser?.role === 'admin';
        return issueSignedSessionToken(DATA_DIR, {
          uid: matchedUser?.uid || (isAdminAccount ? 'user-76076ck' : `usr_${crypto.randomBytes(6).toString('hex')}`),
          email: matchedUser?.email || emailKey,
          mobile: matchedUser?.mobile || mobKey,
          role: isAdminAccount ? 'admin' : 'candidate',
        });
      });

      res.json({
        valid: true,
        purpose: entry.purpose,
        channel: entry.channel,
        sessionToken,
        messageHi: 'OTP सफलतापूर्वक सत्यापित हो गया!',
        messageEn: 'OTP verified successfully!',
      });
    } catch (err) {
      console.error('Server OTP verify error:', err);
      res.status(500).json({
        valid: false,
        errorCode: 'OTP_SERVER_ERROR',
        messageHi: 'OTP सत्यापन में सर्वर त्रुटि हुई। कृपया पुनः प्रयास करें।',
        messageEn: 'Server error while verifying OTP. Please try again.',
      });
    }
  });

  const CONTACT_INQUIRIES_FILE = path.join(DATA_DIR, 'contact-inquiries.json');
  let contactWriteQueue: Promise<unknown> = Promise.resolve();

  const escapeHtml = (raw: string): string =>
    raw
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');

  const persistContactInquiry = async (record: {
    id: string;
    fullName: string;
    contactInfo: string;
    message: string;
    createdAt: string;
    emailed: boolean;
  }) => {
    const run = contactWriteQueue.then(async () => {
      await fs.mkdir(DATA_DIR, { recursive: true });
      let list: any[] = [];
      try {
        const raw = await fs.readFile(CONTACT_INQUIRIES_FILE, 'utf-8');
        const parsed = JSON.parse(raw);
        if (Array.isArray(parsed)) list = parsed;
      } catch {
        list = [];
      }
      list.unshift(record);
      if (list.length > 500) list = list.slice(0, 500);
      const tmp = `${CONTACT_INQUIRIES_FILE}.tmp`;
      await fs.writeFile(tmp, JSON.stringify(list, null, 2), 'utf-8');
      await fs.rename(tmp, CONTACT_INQUIRIES_FILE);
    });
    contactWriteQueue = run.catch(() => {});
    return run;
  };

  app.post('/api/contact', async (req, res) => {
    if (!checkAuthRateLimit(req, res, 10)) return;
    try {
      const { fullName, contactInfo, message } = req.body as {
        fullName?: string;
        contactInfo?: string;
        message?: string;
      };

      const cleanName = String(fullName || '').replace(/[\r\n]+/g, ' ').trim();
      const cleanContact = String(contactInfo || '').replace(/[\r\n]+/g, ' ').trim();
      const cleanMessage = String(message || '').trim();

      if (cleanName.length < 2 || cleanName.length > 100) {
        res.status(400).json({
          ok: false,
          messageHi: 'कृपया 2 से 100 अक्षरों के बीच अपना पूरा नाम दर्ज करें।',
          messageEn: 'Please provide your full name (2 to 100 characters).',
        });
        return;
      }

      const contactDigits = normalizeDigits(cleanContact);
      const isValidEmail = /^[^\s@<>]+@[^\s@<>]+\.[^\s@<>]+$/.test(cleanContact);
      const isValidPhone = contactDigits.length >= 10 && contactDigits.length <= 15;
      if (cleanContact.length < 5 || cleanContact.length > 120 || (!isValidEmail && !isValidPhone)) {
        res.status(400).json({
          ok: false,
          messageHi: 'कृपया एक मान्य ईमेल पता या 10-अंकों का मोबाइल नंबर दर्ज करें।',
          messageEn: 'Please provide a valid email address or 10-digit mobile number.',
        });
        return;
      }

      if (cleanMessage.length < 5 || cleanMessage.length > 2000) {
        res.status(400).json({
          ok: false,
          messageHi: 'कृपया 5 से 2000 अक्षरों के बीच अपना संदेश या प्रश्न लिखें।',
          messageEn: 'Please enter a message between 5 and 2000 characters.',
        });
        return;
      }

      const id = `INQ-${Date.now().toString(36).toUpperCase()}-${crypto.randomBytes(2).toString('hex').toUpperCase()}`;
      const createdAt = new Date().toISOString();
      const supportEmail = 'aaravitssolutions@gmail.com';

      let emailed = false;
      const { validEmailFrom, resendApiKey, smtpConfig } = resolveEmailDeliveryConfig();
      const safeSubjectName = cleanName.replace(/[\r\n]/g, ' ').slice(0, 60);

      if (resendApiKey) {
        try {
          const emailRes = await fetch('https://api.resend.com/emails', {
            method: 'POST',
            headers: {
              Authorization: `Bearer ${resendApiKey}`,
              'Content-Type': 'application/json',
            },
            body: JSON.stringify({
              from: validEmailFrom || 'TET MASTER Support <onboarding@resend.dev>',
              to: [supportEmail],
              subject: `[TET MASTER Inquiry ${id}] from ${safeSubjectName}`,
              text: `Ticket: ${id}\nName: ${cleanName}\nContact: ${cleanContact}\nSubmitted: ${createdAt}\n\nMessage:\n${cleanMessage}`,
              html: `<div style="font-family:sans-serif;padding:16px;line-height:1.5"><h2>TET MASTER Support Inquiry (${escapeHtml(id)})</h2><p><strong>Name:</strong> ${escapeHtml(cleanName)}</p><p><strong>Contact:</strong> ${escapeHtml(cleanContact)}</p><p><strong>Submitted:</strong> ${escapeHtml(createdAt)}</p><hr/><pre style="white-space:pre-wrap;font-family:inherit">${escapeHtml(cleanMessage)}</pre></div>`,
            }),
            signal: AbortSignal.timeout(5000),
          });
          if (emailRes.ok) emailed = true;
        } catch (err: any) {
          console.info('Optional Resend contact email skipped:', err?.code || err?.name || 'UNAVAILABLE');
        }
      }

      if (!emailed && smtpConfig) {
        try {
          const transporter = nodemailer.createTransport({
            host: smtpConfig.host,
            port: smtpConfig.port,
            secure: smtpConfig.port === 465,
            auth: { user: smtpConfig.user, pass: smtpConfig.pass },
            connectionTimeout: 5000,
            greetingTimeout: 5000,
            socketTimeout: 5000,
          });
          await transporter.sendMail({
            from: validEmailFrom || `"TET MASTER Support" <${smtpConfig.user}>`,
            to: supportEmail,
            subject: `[TET MASTER Inquiry ${id}] from ${safeSubjectName}`,
            text: `Ticket: ${id}\nName: ${cleanName}\nContact: ${cleanContact}\nSubmitted: ${createdAt}\n\nMessage:\n${cleanMessage}`,
            html: `<div style="font-family:sans-serif;padding:16px;line-height:1.5"><h2>TET MASTER Support Inquiry (${escapeHtml(id)})</h2><p><strong>Name:</strong> ${escapeHtml(cleanName)}</p><p><strong>Contact:</strong> ${escapeHtml(cleanContact)}</p><p><strong>Submitted:</strong> ${escapeHtml(createdAt)}</p><hr/><pre style="white-space:pre-wrap;font-family:inherit">${escapeHtml(cleanMessage)}</pre></div>`,
          });
          emailed = true;
        } catch (err: any) {
          console.info('Optional SMTP contact email skipped:', err?.code || err?.responseCode || 'AUTH_OR_NETWORK');
        }
      }

      await persistContactInquiry({
        id,
        fullName: cleanName,
        contactInfo: cleanContact,
        message: cleanMessage,
        createdAt,
        emailed,
      });

      const ticketRecord = buildTicketFromContactRecord({
        id,
        fullName: cleanName,
        contactInfo: cleanContact,
        message: cleanMessage,
        createdAt,
      });
      await withStoreLock(async (store) => {
        store.supportTickets = store.supportTickets || {};
        store.supportTickets[ticketRecord.id] = ticketRecord;
        store.updatedAt = createdAt;
        await writeCloudStore(store);
      });

      await runIntakeTicketClassification(
        ticketRecord,
        withStoreLock,
        writeCloudStore,
        resolveEmailDeliveryConfig
      );

      res.json({
        ok: true,
        id,
        emailed,
        messageEn: emailed
          ? 'Your inquiry has been logged and forwarded to our support team.'
          : 'Your inquiry has been saved. Our support team will review and respond shortly.',
        messageHi: emailed
          ? 'आपका संदेश सहेजा गया है और हमारी सहायता टीम को भेज दिया गया है।'
          : 'आपका संदेश सफलतापूर्वक सहेजा गया है। हमारी टीम शीघ्र ही आपसे संपर्क करेगी।',
      });
    } catch (err) {
      console.error('Contact inquiry error:', err);
      res.status(500).json({
        ok: false,
        messageHi: 'संदेश सहेजने में समस्या आई। कृपया पुनः प्रयास करें।',
        messageEn: 'Unable to submit your inquiry right now. Please try again shortly.',
      });
    }
  });

  app.post('/api/cloud/pull', async (req, res) => {
    try {
      const outcome = await withStoreLock(async (store) => {
        const actor = await resolveVerifiedRequestIdentity({
          req,
          dataDir: DATA_DIR,
          firebaseApiKey,
          store,
          isAdminEmailOrMob,
        });
        if (!actor) {
          return { unauthorized: true as const };
        }

        const cleanEmail = canonicalEmailKey(actor.email);
        const mobDigits = normalizeDigits(actor.mobile);
        const mob10 = mobDigits.length >= 10 ? mobDigits.slice(-10) : mobDigits;
        const adminPrivilege = actor.isAdmin;

        const allUsers = Object.values(store.users);
        const matchingUserUids = new Set<string>();
        if (actor.uid) matchingUserUids.add(actor.uid);

        const matchedUsers = allUsers.filter((u: any) => {
          if (adminPrivilege) return true;
          if (actor.uid && u?.uid === actor.uid) {
            matchingUserUids.add(u.uid);
            return true;
          }
          if (cleanEmail && canonicalEmailKey(u?.email) === cleanEmail) {
            matchingUserUids.add(u.uid);
            return true;
          }
          const uDigits = normalizeDigits(u?.mobile);
          if (mob10.length === 10 && uDigits.endsWith(mob10)) {
            matchingUserUids.add(u.uid);
            return true;
          }
          return false;
        });

        const deletedScoreCardSet = new Set(store.deletedScoreCardIds);
        const scoreCards = Object.values(store.scoreCards).filter(
          (sc: any) =>
            sc?.id &&
            !deletedScoreCardSet.has(sc.id) &&
            (adminPrivilege || (sc?.userId && matchingUserUids.has(sc.userId)))
        );
        const payments = Object.values(store.payments).filter(
          (p: any) => adminPrivilege || (p?.userId && matchingUserUids.has(p.userId))
        );
        const telemetry = Object.values(store.telemetry)
          .filter((t: any) => adminPrivilege || (t?.userId && matchingUserUids.has(t.userId)))
          .slice(0, 500);
        const bookmarks = Object.values(store.bookmarks).filter(
          (b: any) => adminPrivilege || (b?.userId && matchingUserUids.has(b.userId))
        );
        const deletedMistakeSet = new Set(store.deletedMistakeIds);
        const mistakes = Object.values(store.mistakes).filter(
          (m: any) =>
            m?.id &&
            !deletedMistakeSet.has(m.id) &&
            (adminPrivilege || (m?.userId && matchingUserUids.has(m.userId)))
        );

        const notifications = Object.values(store.notifications).filter((n: any) => {
          if (!n?.targetUserId && !n?.targetEmail) return true;
          if (adminPrivilege) return true;
          if (n.targetUserId && matchingUserUids.has(n.targetUserId)) return true;
          if (cleanEmail && n.targetEmail && canonicalEmailKey(n.targetEmail) === cleanEmail) {
            return true;
          }
          return false;
        });

        return {
          unauthorized: false as const,
          payload: {
            users: matchedUsers,
            scoreCards,
            deletedScoreCardIds: store.deletedScoreCardIds,
            payments,
            telemetry,
            bookmarks,
            deletedBookmarkIds: store.deletedBookmarkIds,
            mistakes,
            deletedMistakeIds: store.deletedMistakeIds,
            questions: Object.values(store.questions),
            deletedQuestionIds: store.deletedQuestionIds,
            notifications,
            deletedNotificationIds: store.deletedNotificationIds,
            serverTime: new Date().toISOString(),
          },
        };
      });

      if (outcome.unauthorized) {
        res.status(401).json({ error: 'Authentication required for cloud sync.' });
        return;
      }

      res.json(outcome.payload);
    } catch (err) {
      console.error('Cloud pull error:', err);
      res.status(500).json({ error: 'Cloud pull failed' });
    }
  });

  app.post('/api/cloud/push', async (req, res) => {
    try {
      const body = req.body as {
        users?: any[];
        deletedUserIds?: string[];
        scoreCards?: any[];
        deletedScoreCardIds?: string[];
        payments?: any[];
        telemetry?: any[];
        questions?: any[];
        deletedQuestionIds?: string[];
        notifications?: any[];
        deletedNotificationIds?: string[];
        bookmarks?: any[];
        deletedBookmarkIds?: string[];
        mistakes?: any[];
        deletedMistakeIds?: string[];
      };

      const outcome = await withStoreLock(async (store) => {
        const actor = await resolveVerifiedRequestIdentity({
          req,
          dataDir: DATA_DIR,
          firebaseApiKey,
          store,
          isAdminEmailOrMob,
        });
        if (!actor) {
          return { unauthorized: true as const };
        }
        const isAdminActor = actor.isAdmin;

        if (Array.isArray(body.users)) {
          for (const u of body.users) {
            if (!u?.uid) continue;
            if (!isAdminActor && u.uid !== actor.uid) continue;
            const existingByUid = store.users[u.uid];
            const cleanEmail = canonicalEmailKey(u.email);
            const cleanMob = normalizeMobKey(u.mobile);
            const conflicts = findRegistrationConflicts(store, cleanEmail, cleanMob, u.uid);
            // Integrity guard: reject incoming user mutation that tries to claim another user's email/mobile
            if (conflicts.duplicateEmail || conflicts.duplicateMobile) {
              continue;
            }
            const safeRole = isAdminActor
              ? isAdminEmailOrMob(cleanEmail, cleanMob) || existingByUid?.role === 'admin'
                ? u.role === 'admin'
                  ? 'admin'
                  : 'candidate'
                : 'candidate'
              : existingByUid?.role === 'admin'
                ? 'admin'
                : 'candidate';

            const preservedPlan = isAdminActor
              ? {
                  plan: u.plan === 'pro' ? 'pro' : existingByUid?.plan || 'free',
                  planId: u.planId ?? existingByUid?.planId,
                  planTitle: u.planTitle ?? existingByUid?.planTitle,
                  planAssignedAt: u.planAssignedAt ?? existingByUid?.planAssignedAt,
                }
              : {
                  plan: existingByUid?.plan || 'free',
                  planId: existingByUid?.planId,
                  planTitle: existingByUid?.planTitle,
                  planAssignedAt: existingByUid?.planAssignedAt,
                };

            const cleanIncoming = {
              ...u,
              email: cleanEmail || existingByUid?.email || '',
              mobile: cleanMob || existingByUid?.mobile || '',
              role: safeRole,
              ...preservedPlan,
            };
            store.users[u.uid] = pickNewerRecord(existingByUid, cleanIncoming, ['updatedAt', 'lastLoginAt', 'createdAt']);
          }
        }
        if (isAdminActor && Array.isArray(body.deletedUserIds)) {
          for (const uid of body.deletedUserIds) {
            const doomed = store.users[uid];
            if (doomed && isAdminEmailOrMob(doomed.email, doomed.mobile)) {
              continue;
            }
            if (doomed) {
              const eKey = doomed.email ? `email:${canonicalEmailKey(doomed.email)}` : '';
              const mNorm = doomed.mobile ? normalizeMobKey(doomed.mobile) : '';
              if (eKey) delete store.credentials[eKey];
              if (mNorm) delete store.credentials[`mobile:${mNorm}`];
            }
            delete store.users[uid];
          }
        }
        if (Array.isArray(body.scoreCards)) {
          const delScSet = new Set(store.deletedScoreCardIds);
          for (const sc of body.scoreCards) {
            if (!sc?.id || delScSet.has(sc.id)) continue;
            if (!isAdminActor && sc.userId !== actor.uid) continue;
            store.scoreCards[sc.id] = pickNewerRecord(store.scoreCards[sc.id], sc, ['completedAt']);
          }
        }
        if (Array.isArray(body.deletedScoreCardIds)) {
          const delScSet = new Set(store.deletedScoreCardIds);
          for (const scId of body.deletedScoreCardIds) {
            const existingSc = store.scoreCards[scId];
            if (!isAdminActor && existingSc && existingSc.userId !== actor.uid) continue;
            delete store.scoreCards[scId];
            if (isAdminActor || existingSc?.userId === actor.uid) {
              delScSet.add(scId);
            }
          }
          store.deletedScoreCardIds = Array.from(delScSet);
        }
        if (Array.isArray(body.payments)) {
          for (const p of body.payments) {
            if (!p?.id) continue;
            if (!isAdminActor && p.userId !== actor.uid) continue;
            const existingPayment = store.payments[p.id];
            const sanitizedPayment = isAdminActor
              ? p
              : {
                  ...p,
                  userId: actor.uid,
                  status: existingPayment?.status || 'pending',
                };
            store.payments[p.id] = pickNewerRecord(existingPayment, sanitizedPayment, ['verifiedAt', 'createdAt']);
          }
        }
        if (Array.isArray(body.telemetry)) {
          for (const t of body.telemetry) {
            if (!t?.id) continue;
            if (!isAdminActor && t.userId !== actor.uid) continue;
            store.telemetry[t.id] = pickNewerRecord(store.telemetry[t.id], t, ['timestamp']);
          }
          // Cap telemetry entries cleanly
          const keys = Object.keys(store.telemetry);
          if (keys.length > 2000) {
            const sorted = keys
              .map((k) => store.telemetry[k])
              .sort((a, b) => new Date(b.timestamp || 0).getTime() - new Date(a.timestamp || 0).getTime())
              .slice(0, 1500);
            store.telemetry = {};
            for (const item of sorted) store.telemetry[item.id] = item;
          }
        }
        if (isAdminActor && Array.isArray(body.questions)) {
          const delSet = new Set(store.deletedQuestionIds);
          for (const q of body.questions) {
            if (q?.id) {
              store.questions[q.id] = pickNewerRecord(store.questions[q.id], q, ['createdAt']);
              delSet.delete(q.id);
            }
          }
          store.deletedQuestionIds = Array.from(delSet);
        }
        if (isAdminActor && Array.isArray(body.deletedQuestionIds)) {
          const delSet = new Set(store.deletedQuestionIds);
          for (const qId of body.deletedQuestionIds) {
            delete store.questions[qId];
            delSet.add(qId);
          }
          store.deletedQuestionIds = Array.from(delSet);
        }
        if (isAdminActor && Array.isArray(body.notifications)) {
          const delNotifSet = new Set(store.deletedNotificationIds);
          for (const n of body.notifications) {
            if (n?.id) {
              store.notifications[n.id] = pickNewerRecord(store.notifications[n.id], n, ['timestamp']);
              delNotifSet.delete(n.id);
            }
          }
          store.deletedNotificationIds = Array.from(delNotifSet);
        }
        if (isAdminActor && Array.isArray(body.deletedNotificationIds)) {
          const delNotifSet = new Set(store.deletedNotificationIds);
          for (const nId of body.deletedNotificationIds) {
            delete store.notifications[nId];
            delNotifSet.add(nId);
          }
          store.deletedNotificationIds = Array.from(delNotifSet);
        }
        if (Array.isArray(body.bookmarks)) {
          const delBmSet = new Set(store.deletedBookmarkIds);
          for (const bm of body.bookmarks) {
            if (!bm?.id) continue;
            if (!isAdminActor && bm.userId !== actor.uid) continue;
            store.bookmarks[bm.id] = pickNewerRecord(store.bookmarks[bm.id], bm, ['bookmarkedAt']);
            delBmSet.delete(bm.id);
          }
          store.deletedBookmarkIds = Array.from(delBmSet);
        }
        if (Array.isArray(body.deletedBookmarkIds)) {
          const delBmSet = new Set(store.deletedBookmarkIds);
          for (const bmId of body.deletedBookmarkIds) {
            const existingBm = store.bookmarks[bmId];
            if (!isAdminActor && existingBm && existingBm.userId !== actor.uid) continue;
            delete store.bookmarks[bmId];
            if (isAdminActor || existingBm?.userId === actor.uid) {
              delBmSet.add(bmId);
            }
          }
          store.deletedBookmarkIds = Array.from(delBmSet);
        }
        if (Array.isArray(body.mistakes)) {
          const delMkSet = new Set(store.deletedMistakeIds);
          for (const mk of body.mistakes) {
            if (!mk?.id) continue;
            if (!isAdminActor && mk.userId !== actor.uid) continue;
            const existingMk = store.mistakes[mk.id];
            const merged = pickNewerRecord(existingMk, mk, ['lastMissedAt', 'bookmarkedAt']);
            merged.wrongCount = Math.max(
              Number(existingMk?.wrongCount || 1),
              Number(mk?.wrongCount || 1)
            );
            store.mistakes[mk.id] = merged;
            delMkSet.delete(mk.id);
          }
          store.deletedMistakeIds = Array.from(delMkSet);
        }
        if (Array.isArray(body.deletedMistakeIds)) {
          const delMkSet = new Set(store.deletedMistakeIds);
          for (const mkId of body.deletedMistakeIds) {
            const existingMk = store.mistakes[mkId];
            if (!isAdminActor && existingMk && existingMk.userId !== actor.uid) continue;
            delete store.mistakes[mkId];
            if (isAdminActor || existingMk?.userId === actor.uid) {
              delMkSet.add(mkId);
            }
          }
          store.deletedMistakeIds = Array.from(delMkSet);
        }

        const nowIso = new Date().toISOString();
        store.updatedAt = nowIso;
        await writeCloudStore(store);
        return { unauthorized: false as const, syncedAt: nowIso };
      });

      if (outcome.unauthorized) {
        res.status(401).json({ ok: false, error: 'Authentication required for cloud sync.' });
        return;
      }

      res.json({ ok: true, syncedAt: outcome.syncedAt });
    } catch (err) {
      console.error('Cloud push error:', err);
      res.status(500).json({ ok: false, error: 'Cloud push failed' });
    }
  });

  // Global Weekly & Monthly Leaderboard (Strictly non-PII performer summary)
  app.get('/api/leaderboard', async (req, res) => {
    try {
      const periodType = sanitizeLeaderboardPeriod(
        typeof req.query.period === 'string' ? req.query.period : undefined
      );
      const exam = sanitizeLeaderboardExam(
        typeof req.query.exam === 'string' ? req.query.exam : undefined
      );
      const currentUid = typeof req.query.userId === 'string' ? req.query.userId.trim() : '';
      const rawLimit = Number(req.query.limit || 50);
      const limit = Number.isFinite(rawLimit) ? Math.max(5, Math.min(100, Math.round(rawLimit))) : 50;

      const istMeta = getIstPeriodMeta();
      const periodKey = periodType === 'monthly' ? istMeta.monthKey : istMeta.isoWeekKey;

      const result = await withStoreLock((store) => {
        const deletedSet = new Set(store.deletedScoreCardIds || []);
        const validScoreCards = Object.values(store.scoreCards || {}).filter(
          (sc: any) => sc?.id && !deletedSet.has(sc.id)
        );

        // Strip all PII from user map before aggregation
        const safeUsersByUid: Record<string, {
          uid: string;
          fullName?: string;
          district?: string;
          qualification?: any;
          photoUrl?: string;
        }> = {};
        for (const [uid, rawUser] of Object.entries(store.users || {})) {
          if (!rawUser || typeof rawUser !== 'object') continue;
          const u = rawUser as any;
          safeUsersByUid[uid] = {
            uid,
            fullName: u.fullName,
            district: u.district,
            qualification: u.qualification,
            photoUrl: sanitizePublicPhotoUrl(u.photoUrl),
          };
        }

        const aggregated = aggregateScoreCardsToLeaderboard({
          scoreCards: validScoreCards,
          usersByUid: safeUsersByUid,
          periodType,
          periodKey,
          exam,
          limit,
        });

        const currentEntry = currentUid
          ? aggregated.allRanked.find((e) => e.userId === currentUid) || null
          : null;

        return {
          totalParticipants: aggregated.allRanked.length,
          entries: aggregated.topEntries,
          currentUserEntry: currentEntry,
          currentUserRank: currentEntry?.rank ?? null,
        };
      });

      res.setHeader('Cache-Control', 'no-store, private');
      res.json({
        ok: true,
        periodType,
        periodKey,
        periodLabelHi: periodType === 'monthly' ? istMeta.monthLabelHi : istMeta.weekRangeLabelHi,
        periodLabelEn: periodType === 'monthly' ? istMeta.monthLabelEn : istMeta.weekRangeLabelEn,
        exam,
        totalParticipants: result.totalParticipants,
        entries: result.entries,
        currentUserEntry: result.currentUserEntry,
        currentUserRank: result.currentUserRank,
        generatedAt: new Date().toISOString(),
      });
    } catch (err) {
      console.error('Leaderboard fetch error:', err);
      const istMeta = getIstPeriodMeta();
      const periodType = sanitizeLeaderboardPeriod(
        typeof req.query.period === 'string' ? req.query.period : undefined
      );
      res.status(500).json({
        ok: false,
        periodType,
        periodKey: periodType === 'monthly' ? istMeta.monthKey : istMeta.isoWeekKey,
        periodLabelHi: periodType === 'monthly' ? istMeta.monthLabelHi : istMeta.weekRangeLabelHi,
        periodLabelEn: periodType === 'monthly' ? istMeta.monthLabelEn : istMeta.weekRangeLabelEn,
        exam: 'ALL',
        totalParticipants: 0,
        entries: [],
        currentUserEntry: null,
        currentUserRank: null,
        generatedAt: new Date().toISOString(),
      });
    }
  });

  // Public Read + Admin Update for Payment Config (UPI ID, Bank Account, Payment Options & Prices)
  app.get('/api/payments/config', async (_req, res) => {
    try {
      const config = await withStoreLock((store) =>
        normalizePaymentSettingsServer(store.paymentSettings)
      );
      res.json({ ok: true, config });
    } catch (err) {
      console.error('Payment config fetch error:', err);
      res.status(500).json({ ok: false, config: DEFAULT_PAYMENT_SETTINGS_SERVER });
    }
  });

  const handleSavePaymentConfig = async (req: express.Request, res: express.Response) => {
    try {
      const body = req.body as {
        config?: Partial<PaymentSettingsRecord>;
      };

      const rawConfig = body?.config || (req.body as Partial<PaymentSettingsRecord>);

      const outcome = await withStoreLock(async (store) => {
        const actor = await resolveVerifiedRequestIdentity({
          req,
          dataDir: DATA_DIR,
          firebaseApiKey,
          store,
          isAdminEmailOrMob,
        });
        if (!actor) {
          return { httpStatus: 401 as const, error: 'Authentication required.' };
        }
        if (!actor.isAdmin) {
          return {
            httpStatus: 403 as const,
            error: 'Only authenticated administrators can update payment settings.',
          };
        }

        const upiCandidate = String(rawConfig?.upiId || '').trim();
        if (!upiCandidate || !/^[a-zA-Z0-9._-]{2,}@[a-zA-Z0-9]{2,}$/.test(upiCandidate)) {
          return {
            httpStatus: 400 as const,
            error: 'Please enter a valid UPI ID (e.g., merchant@bank or number@pthdfc).',
          };
        }

        const bankAccCandidate = String(rawConfig?.bankAccount || '').trim();
        if (!bankAccCandidate || bankAccCandidate.length < 6) {
          return {
            httpStatus: 400 as const,
            error: 'Please enter a valid Bank Account number (minimum 6 characters).',
          };
        }

        const ifscCandidate = String(rawConfig?.ifsc || '').trim().toUpperCase();
        if (!ifscCandidate || ifscCandidate.length < 6) {
          return {
            httpStatus: 400 as const,
            error: 'Please enter a valid IFSC code (e.g., PUNB0485300).',
          };
        }

        const nowIso = new Date().toISOString();
        const actorLabel = (actor.email || 'admin').trim().toLowerCase();

        const normalized = normalizePaymentSettingsServer(
          {
            ...rawConfig,
            updatedAt: nowIso,
            updatedBy: actorLabel,
          },
          actorLabel
        );

        store.paymentSettings = normalized;
        store.updatedAt = nowIso;
        await writeCloudStore(store);

        return { httpStatus: 200 as const, config: normalized };
      });

      if (outcome.httpStatus !== 200) {
        res.status(outcome.httpStatus).json({ ok: false, error: outcome.error });
        return;
      }

      res.json({ ok: true, config: outcome.config });
    } catch (err) {
      console.error('Payment config save error:', err);
      res.status(500).json({ ok: false, error: 'Could not save payment configuration.' });
    }
  };

  app.put('/api/payments/config', handleSavePaymentConfig);
  app.post('/api/payments/config', handleSavePaymentConfig);

  // Admin Payments Ledger Inspection & Status Override
  app.get('/api/payments/admin/all', async (req, res) => {
    try {
      const result = await withStoreLock(async (store) => {
        const actor = await resolveVerifiedRequestIdentity({
          req,
          dataDir: DATA_DIR,
          firebaseApiKey,
          store,
          isAdminEmailOrMob,
        });
        if (!actor) {
          return { httpStatus: 401 as const, payments: [] as any[] };
        }
        if (!actor.isAdmin) {
          return { httpStatus: 403 as const, payments: [] as any[] };
        }

        const payments = Object.values(store.payments).sort(
          (a: any, b: any) =>
            new Date(b.verifiedAt || b.createdAt || 0).getTime() -
            new Date(a.verifiedAt || a.createdAt || 0).getTime()
        );
        return { httpStatus: 200 as const, payments };
      });

      if (result.httpStatus !== 200) {
        res.status(result.httpStatus).json({ ok: false, payments: [] });
        return;
      }

      res.json({ ok: true, payments: result.payments });
    } catch (err) {
      console.error('Admin payments list error:', err);
      res.status(500).json({ ok: false, payments: [] });
    }
  });

  app.patch('/api/payments/admin/:paymentId', async (req, res) => {
    try {
      const paymentId = (req.params.paymentId || '').trim();
      const body = req.body as {
        status?: 'authenticated' | 'pending' | 'failed';
      };
      if (!paymentId || !['authenticated', 'pending', 'failed'].includes(String(body?.status))) {
        res.status(400).json({ ok: false, error: 'Invalid payment ID or status.' });
        return;
      }

      const outcome = await withStoreLock(async (store) => {
        const actor = await resolveVerifiedRequestIdentity({
          req,
          dataDir: DATA_DIR,
          firebaseApiKey,
          store,
          isAdminEmailOrMob,
        });
        if (!actor) {
          return { httpStatus: 401 as const, error: 'Authentication required' };
        }
        if (!actor.isAdmin) {
          return { httpStatus: 403 as const, error: 'Unauthorized' };
        }

        const existing = store.payments[paymentId];
        if (!existing) {
          return { httpStatus: 404 as const, error: 'Payment record not found' };
        }

        const nowIso = new Date().toISOString();
        const updated = {
          ...existing,
          status: body.status!,
          verifiedAt: body.status === 'authenticated' ? nowIso : existing.verifiedAt,
        };
        store.payments[paymentId] = updated;

        if (existing.userId && store.users[existing.userId]) {
          const hasOtherAuth = Object.values(store.payments).some(
            (p: any) => p?.userId === existing.userId && p?.status === 'authenticated'
          );
          const cfg = normalizePaymentSettingsServer(store.paymentSettings);
          const matchedPlan = existing.planId ? cfg.plans.find((pl) => pl.id === existing.planId) : undefined;
          store.users[existing.userId] = {
            ...store.users[existing.userId],
            plan: hasOtherAuth ? 'pro' : 'free',
            ...(hasOtherAuth && matchedPlan
              ? {
                  planId: matchedPlan.id,
                  planTitle: matchedPlan.titleEn || matchedPlan.titleHi,
                  planAssignedAt: store.users[existing.userId].planAssignedAt || nowIso,
                }
              : {}),
            updatedAt: nowIso,
          };
        }

        store.updatedAt = nowIso;
        await writeCloudStore(store);
        return { httpStatus: 200 as const, payment: updated };
      });

      if (outcome.httpStatus !== 200) {
        res.status(outcome.httpStatus).json({ ok: false, error: outcome.error });
        return;
      }

      res.json({ ok: true, payment: outcome.payment });
    } catch (err) {
      console.error('Admin payment status update error:', err);
      res.status(500).json({ ok: false, error: 'Failed to update payment status' });
    }
  });

  // Authoritative Payment Verification & PRO Plan Upgrade
  app.post('/api/payments/verify', async (req, res) => {
    try {
      const body = req.body as {
        id?: string;
        userId?: string;
        userEmail?: string;
        userName?: string;
        planId?: string;
        paymentMethod?: 'upi' | 'card_bank';
        transactionId?: string;
        upiId?: string;
      };

      const cleanTxn = (body.transactionId || '').trim().toUpperCase();
      const cleanMethod = body.paymentMethod === 'card_bank' ? 'card_bank' : 'upi';

      if (cleanTxn.length < 6 || /^([A-Z0-9])\1{5,}$/.test(cleanTxn)) {
        res.status(400).json({
          ok: false,
          errorHi: 'कृपया मान्य 12-अंकों का UPI UTR या बैंक ट्रांजैक्शन नंबर दर्ज करें।',
          errorEn: 'Please enter a valid UPI UTR or bank transaction reference number.',
        });
        return;
      }

      const result = await withStoreLock(async (store) => {
        const actor = await resolveVerifiedRequestIdentity({
          req,
          dataDir: DATA_DIR,
          firebaseApiKey,
          store,
          isAdminEmailOrMob,
        });
        if (!actor || !actor.uid || actor.uid === 'guest-cand') {
          return {
            httpStatus: 401 as const,
            errorHi: 'PRO प्लान सक्रिय करने के लिए कृपया पहले लॉगिन या नया पंजीकरण करें।',
            errorEn: 'Please sign in or complete registration before activating your PRO membership.',
          };
        }

        const cleanUserId =
          actor.isAdmin && typeof body.userId === 'string' && body.userId.trim()
            ? body.userId.trim()
            : actor.uid;

        const existingWithSameTxn = Object.values(store.payments).find(
          (p: any) =>
            String(p?.transactionId || '').trim().toUpperCase() === cleanTxn &&
            p?.userId !== cleanUserId
        );
        if (existingWithSameTxn) {
          return {
            httpStatus: 409 as const,
            errorHi: 'यह UTR / ट्रांजैक्शन नंबर पहले से किसी अन्य खाते में उपयोग हो चुका है।',
            errorEn: 'This UTR / transaction reference number has already been redeemed on another account.',
          };
        }

        const cfg = normalizePaymentSettingsServer(store.paymentSettings);
        const requestedPlanId = typeof body.planId === 'string' ? body.planId.trim() : '';
        const matchedPlan = requestedPlanId
          ? cfg.plans.find((p) => p.id === requestedPlanId && p.enabled !== false)
          : cfg.plans.find((p) => p.id === 'annual' && p.enabled !== false) ||
            cfg.plans.find((p) => p.enabled !== false);

        if (!matchedPlan) {
          return {
            httpStatus: 400 as const,
            errorHi: 'चुना गया PRO प्लान वर्तमान में सक्रिय नहीं है। कृपया मान्य प्लान चुनें।',
            errorEn: 'Selected PRO membership plan is unavailable or invalid.',
          };
        }

        const nowIso = new Date().toISOString();
        const paymentRecord = {
          id: body.id || `pay-${Date.now()}-${Math.random().toString(36).substring(2, 7)}`,
          userId: cleanUserId,
          userEmail: (store.users[cleanUserId]?.email || actor.email || body.userEmail || '')
            .trim()
            .toLowerCase(),
          userName: (store.users[cleanUserId]?.fullName || body.userName || 'TET Aspirant').trim(),
          plan: 'pro' as const,
          planId: matchedPlan.id,
          amount: matchedPlan.amount,
          paymentMethod: cleanMethod,
          transactionId: cleanTxn,
          upiId: body.upiId || cfg.upiId,
          bankAccount: cfg.bankAccount,
          ifsc: cfg.ifsc,
          bankName: cfg.bankName,
          branch: cfg.branch,
          status: 'authenticated' as const,
          verifiedAt: nowIso,
          createdAt: nowIso,
        };

        store.payments[paymentRecord.id] = paymentRecord;

        if (store.users[cleanUserId]) {
          store.users[cleanUserId] = {
            ...store.users[cleanUserId],
            plan: 'pro',
            planId: matchedPlan.id,
            planTitle: matchedPlan.titleEn || matchedPlan.titleHi,
            planAssignedAt: nowIso,
            updatedAt: nowIso,
          };
        }
        store.updatedAt = nowIso;
        await writeCloudStore(store);

        return {
          httpStatus: 200 as const,
          payment: paymentRecord,
          user: store.users[cleanUserId] || null,
        };
      });

      if (result.httpStatus !== 200) {
        res.status(result.httpStatus).json({
          ok: false,
          ...(result.errorHi ? { errorHi: result.errorHi } : {}),
          errorEn: result.errorEn,
        });
        return;
      }

      res.json({
        ok: true,
        payment: result.payment,
        user: result.user,
      });
    } catch (err) {
      console.error('Payment verification error:', err);
      res.status(500).json({
        ok: false,
        errorEn: 'Server could not verify payment right now. Please try again.',
      });
    }
  });

  app.get('/api/payments/user/:userId', async (req, res) => {
    try {
      const uid = (req.params.userId || '').trim();
      if (!uid) {
        res.json({ payments: [] });
        return;
      }
      const outcome = await withStoreLock(async (store) => {
        const actor = await resolveVerifiedRequestIdentity({
          req,
          dataDir: DATA_DIR,
          firebaseApiKey,
          store,
          isAdminEmailOrMob,
        });
        if (!actor) {
          return { httpStatus: 401 as const, payments: [] as any[] };
        }
        if (!actor.isAdmin && actor.uid !== uid) {
          return { httpStatus: 403 as const, payments: [] as any[] };
        }
        const payments = Object.values(store.payments)
          .filter((p: any) => p?.userId === uid)
          .sort(
            (a: any, b: any) =>
              new Date(b.verifiedAt || b.createdAt || 0).getTime() -
              new Date(a.verifiedAt || a.createdAt || 0).getTime()
          );
        return { httpStatus: 200 as const, payments };
      });
      if (outcome.httpStatus !== 200) {
        res.status(outcome.httpStatus).json({ ok: false, payments: [] });
        return;
      }
      res.json({ payments: outcome.payments });
    } catch (err) {
      console.error('User payments fetch error:', err);
      res.status(500).json({ payments: [] });
    }
  });

  // -------------------------------------------------------------------------
  // Website Visitor & Traffic Analytics Endpoints (Daily / Weekly / Monthly)
  // -------------------------------------------------------------------------
  const IST_OFFSET_MS = 5.5 * 60 * 60 * 1000;

  const toIstDate = (input?: string | number | Date): Date => {
    const base = input ? new Date(input) : new Date();
    const ms = Number.isNaN(base.getTime()) ? Date.now() : base.getTime();
    return new Date(ms + IST_OFFSET_MS);
  };

  const getIstDateKey = (input?: string | number | Date): string => {
    const d = toIstDate(input);
    const y = d.getUTCFullYear();
    const m = String(d.getUTCMonth() + 1).padStart(2, '0');
    const day = String(d.getUTCDate()).padStart(2, '0');
    return `${y}-${m}-${day}`;
  };

  const formatIstDayLabel = (dateKey: string): string => {
    const [y, m, d] = dateKey.split('-').map((n) => parseInt(n, 10));
    if (!y || !m || !d) return dateKey;
    const months = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
    return `${d} ${months[m - 1] || m}`;
  };

  const formatIstMonthLabel = (monthKey: string): string => {
    const [y, m] = monthKey.split('-').map((n) => parseInt(n, 10));
    if (!y || !m) return monthKey;
    const months = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
    return `${months[m - 1] || m} ${y}`;
  };

  const buildAnalyticsSummaryFromStore = (store: CloudSyncStore, isAdminAuthorized: boolean) => {
    const now = new Date();
    const nowMs = now.getTime();
    const istNow = toIstDate(now);
    const todayKey = getIstDateKey(now);
    const currentMonthKey = todayKey.slice(0, 7);
    const currentYearKey = todayKey.slice(0, 4);

    // Pre-index registrations, logins, and quizzes by IST date key
    const usersList = Object.values(store.users || {});
    const deletedScSet = new Set(store.deletedScoreCardIds || []);
    const scoreCardsList = Object.values(store.scoreCards || {}).filter(
      (sc: any) => sc?.id && !deletedScSet.has(sc.id)
    );
    const paymentsList = Object.values(store.payments || {});

    const regCountByDate = new Map<string, number>();
    const activeUserIdsByDate = new Map<string, Set<string>>();
    const districtCounts = new Map<string, number>();

    let proUsers = 0;
    let adminUsers = 0;
    let activeUsersToday = 0;
    let activeUsers7d = 0;
    let activeUsers30d = 0;

    for (const u of usersList as any[]) {
      if (!u?.uid) continue;
      if (u.role === 'admin') adminUsers += 1;
      if (u.plan === 'pro' || u.role === 'admin') proUsers += 1;
      const dist = String(u.district || '').trim();
      if (dist) {
        districtCounts.set(dist, (districtCounts.get(dist) || 0) + 1);
      }

      if (u.createdAt) {
        const regKey = getIstDateKey(u.createdAt);
        regCountByDate.set(regKey, (regCountByDate.get(regKey) || 0) + 1);
      }

      const lastActiveIso = u.lastLoginAt || u.updatedAt || u.createdAt;
      if (lastActiveIso) {
        const lastMs = new Date(lastActiveIso).getTime();
        if (!Number.isNaN(lastMs)) {
          const diffDays = (nowMs - lastMs) / (1000 * 60 * 60 * 24);
          if (diffDays <= 1 && getIstDateKey(lastActiveIso) === todayKey) activeUsersToday += 1;
          if (diffDays <= 7) activeUsers7d += 1;
          if (diffDays <= 30) activeUsers30d += 1;
          const activeKey = getIstDateKey(lastActiveIso);
          if (!activeUserIdsByDate.has(activeKey)) activeUserIdsByDate.set(activeKey, new Set());
          activeUserIdsByDate.get(activeKey)!.add(u.uid);
        }
      }
    }

    const quizCountByDate = new Map<string, number>();
    for (const sc of scoreCardsList as any[]) {
      if (sc?.completedAt) {
        const qKey = getIstDateKey(sc.completedAt);
        quizCountByDate.set(qKey, (quizCountByDate.get(qKey) || 0) + 1);
      }
    }

    const getDayMetrics = (dateKey: string) => {
      const bucket = store.visitorDaily?.[dateKey];
      const derivedUsers = activeUserIdsByDate.get(dateKey);
      const loggedSet = new Set<string>(bucket?.loggedInUserIds || []);
      if (derivedUsers) {
        derivedUsers.forEach((uid) => loggedSet.add(uid));
      }
      const uniqueIds = new Set<string>(bucket?.uniqueVisitorIds || []);
      // Ensure known logged-in active users are reflected cleanly if no visitor bucket exists yet
      if (uniqueIds.size === 0 && loggedSet.size > 0) {
        loggedSet.forEach((uid) => uniqueIds.add(`user:${uid}`));
      }
      const visits = Math.max(bucket?.totalVisits || 0, uniqueIds.size);
      return {
        visits,
        uniqueIds,
        uniqueVisitors: uniqueIds.size,
        loggedInIds: loggedSet,
        loggedInUsers: loggedSet.size,
        registrations: regCountByDate.get(dateKey) || 0,
        quizzes: quizCountByDate.get(dateKey) || 0,
        views: bucket?.views || {},
        platforms: bucket?.platforms || {},
      };
    };

    // Build last 14 days (dailySeries) + compute rolling 7d, prev 7d, 30d, prev 30d
    const getPastDateKey = (daysAgo: number): string => {
      const d = new Date(Date.UTC(istNow.getUTCFullYear(), istNow.getUTCMonth(), istNow.getUTCDate() - daysAgo));
      const y = d.getUTCFullYear();
      const m = String(d.getUTCMonth() + 1).padStart(2, '0');
      const day = String(d.getUTCDate()).padStart(2, '0');
      return `${y}-${m}-${day}`;
    };

    const dailySeries = [];
    for (let i = 13; i >= 0; i--) {
      const dk = getPastDateKey(i);
      const dm = getDayMetrics(dk);
      dailySeries.push({
        key: dk,
        label: formatIstDayLabel(dk),
        fullLabel: dk,
        visits: dm.visits,
        uniqueVisitors: dm.uniqueVisitors,
        loggedInUsers: dm.loggedInUsers,
        registrations: dm.registrations,
        quizzes: dm.quizzes,
      });
    }

    const aggregateWindow = (startDaysAgo: number, endDaysAgo: number) => {
      let visits = 0;
      let registrations = 0;
      let quizzes = 0;
      const uniqueSet = new Set<string>();
      const loggedSet = new Set<string>();
      for (let d = startDaysAgo; d >= endDaysAgo; d--) {
        const dk = getPastDateKey(d);
        const dm = getDayMetrics(dk);
        visits += dm.visits;
        registrations += dm.registrations;
        quizzes += dm.quizzes;
        dm.uniqueIds.forEach((id) => uniqueSet.add(id));
        dm.loggedInIds.forEach((id) => loggedSet.add(id));
      }
      return {
        visits,
        uniqueVisitors: uniqueSet.size,
        loggedInVisitors: loggedSet.size,
        registrations,
        quizzes,
      };
    };

    const todayMetrics = getDayMetrics(todayKey);
    const cur7d = aggregateWindow(6, 0);
    const prev7d = aggregateWindow(13, 7);
    const weeklyGrowthPct =
      prev7d.visits > 0 ? Math.round(((cur7d.visits - prev7d.visits) / prev7d.visits) * 100) : null;

    const cur30d = aggregateWindow(29, 0);
    const prev30d = aggregateWindow(59, 30);
    const monthlyGrowthPct =
      prev30d.visits > 0 ? Math.round(((cur30d.visits - prev30d.visits) / prev30d.visits) * 100) : null;

    // Weekly series (last 8 rolling 7-day weeks)
    const weeklySeries = [];
    for (let w = 7; w >= 0; w--) {
      const startAgo = w * 7 + 6;
      const endAgo = w * 7;
      const startKey = getPastDateKey(startAgo);
      const endKey = getPastDateKey(endAgo);
      const agg = aggregateWindow(startAgo, endAgo);
      weeklySeries.push({
        key: `${startKey}..${endKey}`,
        label: w === 0 ? 'This Week' : `${formatIstDayLabel(startKey)}–${formatIstDayLabel(endKey)}`,
        fullLabel: `${startKey} to ${endKey}`,
        visits: agg.visits,
        uniqueVisitors: agg.uniqueVisitors,
        loggedInUsers: agg.loggedInVisitors,
        registrations: agg.registrations,
        quizzes: agg.quizzes,
      });
    }

    // Collect all known date keys across visitorDaily, registrations, scoreCards
    const allKnownDateKeys = new Set<string>([
      ...Object.keys(store.visitorDaily || {}),
      ...Array.from(regCountByDate.keys()),
      ...Array.from(quizCountByDate.keys()),
      ...Array.from(activeUserIdsByDate.keys()),
      todayKey,
    ]);

    // Monthly series (last 12 calendar months)
    const monthAggMap = new Map<
      string,
      { visits: number; uniqueIds: Set<string>; loggedInIds: Set<string>; registrations: number; quizzes: number }
    >();
    const ensureMonthAgg = (mk: string) => {
      if (!monthAggMap.has(mk)) {
        monthAggMap.set(mk, {
          visits: 0,
          uniqueIds: new Set(),
          loggedInIds: new Set(),
          registrations: 0,
          quizzes: 0,
        });
      }
      return monthAggMap.get(mk)!;
    };

    const yearAggMap = new Map<
      string,
      { visits: number; uniqueIds: Set<string>; loggedInIds: Set<string>; registrations: number; quizzes: number }
    >();
    const ensureYearAgg = (yk: string) => {
      if (!yearAggMap.has(yk)) {
        yearAggMap.set(yk, {
          visits: 0,
          uniqueIds: new Set(),
          loggedInIds: new Set(),
          registrations: 0,
          quizzes: 0,
        });
      }
      return yearAggMap.get(yk)!;
    };

    const allTimeUniqueIds = new Set<string>();
    const platformTotals = new Map<string, number>();
    const viewTotals = new Map<string, number>();
    let allTimeVisits = 0;

    for (const dk of allKnownDateKeys) {
      const dm = getDayMetrics(dk);
      allTimeVisits += dm.visits;
      dm.uniqueIds.forEach((id) => allTimeUniqueIds.add(id));

      const mk = dk.slice(0, 7);
      const mAgg = ensureMonthAgg(mk);
      mAgg.visits += dm.visits;
      mAgg.registrations += dm.registrations;
      mAgg.quizzes += dm.quizzes;
      dm.uniqueIds.forEach((id) => mAgg.uniqueIds.add(id));
      dm.loggedInIds.forEach((id) => mAgg.loggedInIds.add(id));

      const yk = dk.slice(0, 4);
      const yAgg = ensureYearAgg(yk);
      yAgg.visits += dm.visits;
      yAgg.registrations += dm.registrations;
      yAgg.quizzes += dm.quizzes;
      dm.uniqueIds.forEach((id) => yAgg.uniqueIds.add(id));
      dm.loggedInIds.forEach((id) => yAgg.loggedInIds.add(id));

      Object.entries(dm.platforms).forEach(([plat, cnt]) => {
        platformTotals.set(plat, (platformTotals.get(plat) || 0) + Number(cnt || 0));
      });
      Object.entries(dm.views).forEach(([vw, cnt]) => {
        viewTotals.set(vw, (viewTotals.get(vw) || 0) + Number(cnt || 0));
      });
    }

    const monthlySeries = [];
    for (let m = 11; m >= 0; m--) {
      const dt = new Date(Date.UTC(istNow.getUTCFullYear(), istNow.getUTCMonth() - m, 1));
      const mk = `${dt.getUTCFullYear()}-${String(dt.getUTCMonth() + 1).padStart(2, '0')}`;
      const agg = ensureMonthAgg(mk);
      monthlySeries.push({
        key: mk,
        label: formatIstMonthLabel(mk),
        fullLabel: formatIstMonthLabel(mk),
        visits: agg.visits,
        uniqueVisitors: agg.uniqueIds.size,
        loggedInUsers: agg.loggedInIds.size,
        registrations: agg.registrations,
        quizzes: agg.quizzes,
      });
    }

    const yearlyKeys = Array.from(new Set([...yearAggMap.keys(), currentYearKey])).sort();
    const yearlySeries = yearlyKeys.map((yk) => {
      const agg = ensureYearAgg(yk);
      return {
        key: yk,
        label: yk,
        fullLabel: `Year ${yk}`,
        visits: agg.visits,
        uniqueVisitors: agg.uniqueIds.size,
        loggedInUsers: agg.loggedInIds.size,
        registrations: agg.registrations,
        quizzes: agg.quizzes,
      };
    });

    const curMonthAgg = ensureMonthAgg(currentMonthKey);
    const curYearAgg = ensureYearAgg(currentYearKey);

    // Platforms & views breakdown
    const totalPlatHits = Array.from(platformTotals.values()).reduce((a, b) => a + b, 0) || 1;
    const platformBreakdown = Array.from(platformTotals.entries())
      .map(([name, count]) => ({
        name,
        count,
        pct: Math.round((count / totalPlatHits) * 100),
      }))
      .sort((a, b) => b.count - a.count)
      .slice(0, 6);

    const totalViewHits = Array.from(viewTotals.values()).reduce((a, b) => a + b, 0) || 1;
    const topViews = Array.from(viewTotals.entries())
      .map(([view, count]) => ({
        view,
        count,
        pct: Math.round((count / totalViewHits) * 100),
      }))
      .sort((a, b) => b.count - a.count)
      .slice(0, 8);

    const districtBreakdown = Array.from(districtCounts.entries())
      .map(([district, count]) => ({ district, count }))
      .sort((a, b) => b.count - a.count)
      .slice(0, 8);

    const allSessions = Object.values(store.visitorSessions || {}) as StoredVisitorSession[];
    const sourceTotals = new Map<string, number>();
    for (const dk of allKnownDateKeys) {
      const bucket = store.visitorDaily?.[dk];
      if (bucket?.sources) {
        Object.entries(bucket.sources).forEach(([src, cnt]) => {
          sourceTotals.set(src, (sourceTotals.get(src) || 0) + Number(cnt || 0));
        });
      }
    }
    if (sourceTotals.size === 0 && allSessions.length > 0) {
      allSessions.forEach((s) => {
        const src = s.utmSource || 'direct';
        sourceTotals.set(src, (sourceTotals.get(src) || 0) + 1);
      });
    }
    const totalSourceHits = Array.from(sourceTotals.values()).reduce((a, b) => a + b, 0) || 1;
    const sourceBreakdown = Array.from(sourceTotals.entries())
      .map(([source, count]) => ({
        source,
        count,
        pct: Math.round((count / totalSourceHits) * 100),
      }))
      .sort((a, b) => b.count - a.count)
      .slice(0, 8);

    // Recent sessions & active last 15 min
    let activeSessionsLive = 0;
    const recentVisitors = allSessions
      .sort((a, b) => new Date(b.lastSeenAt || 0).getTime() - new Date(a.lastSeenAt || 0).getTime())
      .map((s) => {
        const lastMs = new Date(s.lastSeenAt || 0).getTime();
        const isLive = !Number.isNaN(lastMs) && nowMs - lastMs <= 15 * 60 * 1000;
        if (isLive) activeSessionsLive += 1;
        return {
          sessionId: s.sessionId,
          visitorId: s.visitorId,
          isAuthenticated: Boolean(s.userId),
          userId: s.userId,
          userName: isAdminAuthorized ? s.userName : s.userId ? 'Registered Candidate' : 'Guest Visitor',
          userEmail: isAdminAuthorized ? s.userEmail : undefined,
          userMobile: isAdminAuthorized ? s.userMobile : undefined,
          userRole: s.userRole,
          userPlan: s.userPlan,
          currentView: s.currentView || 'home',
          viewsVisited: Array.isArray(s.viewsVisited) ? s.viewsVisited : [s.currentView || 'home'],
          pageViews: s.pageViews || 1,
          deviceName: s.deviceName || 'Web Browser',
          platform: s.platform || 'Web Browser',
          appVersion: s.appVersion || '1.0.1',
          utmSource: s.utmSource || 'direct',
          utmMedium: s.utmMedium || 'none',
          utmCampaign: s.utmCampaign || 'organic',
          startedAt: s.startedAt,
          lastSeenAt: s.lastSeenAt,
          isLive,
        };
      })
      .slice(0, 50);

    return {
      generatedAt: now.toISOString(),
      isAdminView: isAdminAuthorized,
      today: {
        dateKey: todayKey,
        totalVisits: todayMetrics.visits,
        uniqueVisitors: todayMetrics.uniqueVisitors,
        loggedInVisitors: todayMetrics.loggedInUsers,
        guestVisitors: Math.max(0, todayMetrics.uniqueVisitors - todayMetrics.loggedInUsers),
        newUsers: todayMetrics.registrations,
        quizzesCompleted: todayMetrics.quizzes,
      },
      weekly: {
        totalVisits: cur7d.visits,
        uniqueVisitors: cur7d.uniqueVisitors,
        loggedInVisitors: cur7d.loggedInVisitors,
        avgDailyVisits: Math.round(cur7d.visits / 7),
        newUsers: cur7d.registrations,
        quizzesCompleted: cur7d.quizzes,
        growthPct: weeklyGrowthPct,
      },
      monthly: {
        monthKey: currentMonthKey,
        monthLabel: formatIstMonthLabel(currentMonthKey),
        monthVisits: curMonthAgg.visits,
        monthUniqueVisitors: curMonthAgg.uniqueIds.size,
        last30DaysVisits: cur30d.visits,
        last30DaysUniqueVisitors: cur30d.uniqueVisitors,
        loggedInVisitors: cur30d.loggedInVisitors,
        newUsers: cur30d.registrations,
        quizzesCompleted: cur30d.quizzes,
        growthPct: monthlyGrowthPct,
      },
      yearly: {
        yearKey: currentYearKey,
        totalVisits: curYearAgg.visits,
        uniqueVisitors: curYearAgg.uniqueIds.size,
        newUsers: curYearAgg.registrations,
        quizzesCompleted: curYearAgg.quizzes,
      },
      allTime: {
        totalVisits: allTimeVisits,
        totalUniqueVisitors: allTimeUniqueIds.size,
        totalRegisteredUsers: usersList.length,
        proUsers,
        freeUsers: Math.max(0, usersList.length - proUsers),
        adminUsers,
        totalScoreCards: scoreCardsList.length,
        totalPayments: paymentsList.length,
        activeSessionsLive,
        activeUsersToday,
        activeUsers7d,
        activeUsers30d,
      },
      dailySeries,
      weeklySeries,
      monthlySeries,
      yearlySeries,
      platformBreakdown,
      sourceBreakdown,
      topViews,
      districtBreakdown,
      recentVisitors: isAdminAuthorized ? recentVisitors : [],
    };
  };

  app.post('/api/analytics/visit', async (req, res) => {
    try {
      const body = req.body as {
        visitorId?: string;
        sessionId?: string;
        view?: string;
        eventType?: 'page_load' | 'view_change' | 'auth_identify';
        attribution?: {
          utmSource?: string;
          utmMedium?: string;
          utmCampaign?: string;
        };
        user?: {
          uid?: string;
          fullName?: string;
          email?: string;
          mobile?: string;
          role?: string;
          plan?: string;
        } | null;
        device?: {
          deviceName?: string;
          platform?: string;
          appVersion?: string;
        };
      };

      const visitorId = String(body.visitorId || '').trim().slice(0, 96) || `vis-${Date.now()}`;
      const sessionId = String(body.sessionId || '').trim().slice(0, 96) || visitorId;
      const view = String(body.view || 'home').trim().slice(0, 40) || 'home';
      const eventType = body.eventType || 'page_load';
      const platform = String(body.device?.platform || 'Web Browser').trim().slice(0, 60);
      const deviceName = String(body.device?.deviceName || 'Web Browser').trim().slice(0, 140);
      const appVersion = String(body.device?.appVersion || '1.0.1').trim().slice(0, 40);
      const utmSource = String(body.attribution?.utmSource || 'direct').trim().toLowerCase().slice(0, 40) || 'direct';
      const utmMedium = String(body.attribution?.utmMedium || 'none').trim().toLowerCase().slice(0, 40) || 'none';
      const utmCampaign = String(body.attribution?.utmCampaign || 'organic').trim().toLowerCase().slice(0, 60) || 'organic';
      const nowIso = new Date().toISOString();
      const dateKey = getIstDateKey(nowIso);

      const outcome = await withStoreLock(async (store) => {
        if (!store.visitorDaily) store.visitorDaily = {};
        if (!store.visitorSessions) store.visitorSessions = {};

        const existingBucket = store.visitorDaily[dateKey] || {
          date: dateKey,
          totalVisits: 0,
          uniqueVisitorIds: [],
          loggedInUserIds: [],
          views: {},
          platforms: {},
          sources: {},
          updatedAt: nowIso,
        };
        if (!existingBucket.sources) existingBucket.sources = {};

        // auth_identify enriches the existing visit/session with signed-in identity without inflating visit counts
        if (eventType !== 'auth_identify') {
          existingBucket.totalVisits += 1;
          existingBucket.views[view] = (existingBucket.views[view] || 0) + 1;
        }

        if (!existingBucket.uniqueVisitorIds.includes(visitorId) && existingBucket.uniqueVisitorIds.length < 10000) {
          existingBucket.uniqueVisitorIds.push(visitorId);
        }
        if (
          body.user?.uid &&
          !existingBucket.loggedInUserIds.includes(body.user.uid) &&
          existingBucket.loggedInUserIds.length < 10000
        ) {
          existingBucket.loggedInUserIds.push(body.user.uid);
        }

        if (eventType === 'page_load' || Object.keys(existingBucket.platforms).length === 0) {
          existingBucket.platforms[platform] = (existingBucket.platforms[platform] || 0) + 1;
          existingBucket.sources[utmSource] = (existingBucket.sources[utmSource] || 0) + 1;
        }
        existingBucket.updatedAt = nowIso;
        store.visitorDaily[dateKey] = existingBucket;

        // Prune visitorDaily older than 400 days cleanly
        const dailyKeys = Object.keys(store.visitorDaily).sort();
        if (dailyKeys.length > 400) {
          for (const oldKey of dailyKeys.slice(0, dailyKeys.length - 400)) {
            delete store.visitorDaily[oldKey];
          }
        }

        const prevSession = store.visitorSessions[sessionId];
        const prevViews = Array.isArray(prevSession?.viewsVisited) ? prevSession.viewsVisited : [];
        const viewsVisited = prevViews.includes(view)
          ? prevViews
          : [...prevViews, view].slice(-15);

        store.visitorSessions[sessionId] = {
          sessionId,
          visitorId,
          userId: body.user?.uid || prevSession?.userId,
          userName: body.user?.fullName || prevSession?.userName,
          userEmail: body.user?.email || prevSession?.userEmail,
          userMobile: body.user?.mobile || prevSession?.userMobile,
          userRole: body.user?.role || prevSession?.userRole,
          userPlan: body.user?.plan || prevSession?.userPlan,
          currentView: view,
          viewsVisited,
          pageViews: (prevSession?.pageViews || 0) + (eventType === 'auth_identify' ? 0 : 1),
          deviceName: deviceName || prevSession?.deviceName || 'Web Browser',
          platform: platform || prevSession?.platform || 'Web Browser',
          appVersion: appVersion || prevSession?.appVersion || '1.0.1',
          utmSource: utmSource !== 'direct' ? utmSource : prevSession?.utmSource || 'direct',
          utmMedium: utmSource !== 'direct' ? utmMedium : prevSession?.utmMedium || 'none',
          utmCampaign: utmSource !== 'direct' ? utmCampaign : prevSession?.utmCampaign || 'organic',
          startedAt: prevSession?.startedAt || nowIso,
          lastSeenAt: nowIso,
        };

        // Keep at most 400 most recent sessions
        const sessionValues = Object.values(store.visitorSessions);
        if (sessionValues.length > 400) {
          sessionValues.sort(
            (a, b) => new Date(b.lastSeenAt || 0).getTime() - new Date(a.lastSeenAt || 0).getTime()
          );
          store.visitorSessions = {};
          for (const s of sessionValues.slice(0, 350)) {
            store.visitorSessions[s.sessionId] = s;
          }
        }

        store.updatedAt = nowIso;
        await writeCloudStore(store);

        return {
          todayVisits: existingBucket.totalVisits,
          todayUniqueVisitors: existingBucket.uniqueVisitorIds.length,
        };
      });

      res.json({ ok: true, dateKey, ...outcome });
    } catch (err) {
      console.error('Analytics visit error:', err);
      res.status(500).json({ ok: false });
    }
  });

  app.post('/api/analytics/summary', async (req, res) => {
    try {
      const summary = await withStoreLock(async (store) => {
        const actor = await resolveVerifiedRequestIdentity({
          req,
          dataDir: DATA_DIR,
          firebaseApiKey,
          store,
          isAdminEmailOrMob,
        });
        return buildAnalyticsSummaryFromStore(store, Boolean(actor?.isAdmin));
      });
      res.json(summary);
    } catch (err) {
      console.error('Analytics summary error:', err);
      res.status(500).json({ error: 'Failed to compute website analytics summary' });
    }
  });

  app.get('/api/analytics/summary', async (req, res) => {
    try {
      const summary = await withStoreLock(async (store) => {
        const actor = await resolveVerifiedRequestIdentity({
          req,
          dataDir: DATA_DIR,
          firebaseApiKey,
          store,
          isAdminEmailOrMob,
        });
        return buildAnalyticsSummaryFromStore(store, Boolean(actor?.isAdmin));
      });
      res.json(summary);
    } catch (err) {
      console.error('Analytics summary GET error:', err);
      res.status(500).json({ error: 'Failed to compute website analytics summary' });
    }
  });

  // -------------------------------------------------------------------------
  // Live Official Govt Jobs Portal Auto-Fetcher & Allowlisted PDF Downloader
  // -------------------------------------------------------------------------
  type OfficialJobCategoryServer = 'Teaching & TET' | 'Central Govt' | 'State PSC / UP' | 'Police & Defence';
  type JobScopeServer = 'Central Govt' | 'State Govt';
  type JobUpdateTypeServer = 'application' | 'result' | 'admit_card' | 'other_vacancy';

  interface ServerOfficialJob {
    id: string;
    titleHi: string;
    titleEn: string;
    organization: string;
    postName: string;
    state: string;
    jobScope: JobScopeServer;
    updateType: JobUpdateTypeServer;
    portalName: string;
    portalUrl: string;
    category: OfficialJobCategoryServer;
    vacancies: string;
    qualification: string;
    applicationFee?: string;
    ageLimit?: string;
    selectionProcess?: string;
    statusDetailHi?: string;
    statusDetailEn?: string;
    notificationReleaseDate: string; // ISO YYYY-MM-DD for sorting
    notificationReleaseDateLabel: string;
    applicationStartDate: string;
    lastDate: string;
    lastDateIso?: string;
    examDate: string;
    resultDate: string;
    publishedAt: string;
    applyUrl: string;
    pdfUrl: string;
    isDirectPdf: boolean;
    isLiveFetched: boolean;
    summaryHi: string;
    summaryEn: string;
  }

  interface PortalStatusItem {
    id: string;
    name: string;
    shortName: string;
    url: string;
    applyUrl: string;
    state: string;
    jobScope: JobScopeServer;
    category: OfficialJobCategoryServer;
    liveReachable: boolean;
    liveCount: number;
  }

  interface UpdateTypeCounts {
    all: number;
    application: number;
    result: number;
    admit_card: number;
    other_vacancy: number;
  }

  let officialJobsCache: {
    jobs: ServerOfficialJob[];
    portals: PortalStatusItem[];
    states: string[];
    updateTypeCounts: UpdateTypeCounts;
    fetchedAt: string;
    livePortalCount: number;
    expiresAt: number;
  } | null = null;

  const isOfficialGovHost = (hostname: string): boolean => {
    const h = hostname.toLowerCase();
    return (
      h.endsWith('.gov.in') ||
      h.endsWith('.nic.in') ||
      h.endsWith('.ac.in') ||
      h === 'gov.in' ||
      h === 'nic.in' ||
      h === 'ibps.in' ||
      h.endsWith('.ibps.in') ||
      h === 'sbi.co.in' ||
      h.endsWith('.sbi.co.in')
    );
  };

  const decodeHtmlEntities = (text: string): string =>
    text
      .replace(/&#038;|&amp;/g, '&')
      .replace(/&#8211;|&ndash;/g, '–')
      .replace(/&#8212;|&mdash;/g, '—')
      .replace(/&#039;|&apos;/g, "'")
      .replace(/&quot;/g, '"')
      .replace(/&nbsp;/g, ' ')
      .replace(/<[^>]+>/g, ' ')
      .replace(/\s+/g, ' ')
      .trim();

  const MONTH_NAMES = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
  const MONTH_INDEX_MAP: Record<string, string> = {
    jan: '01',
    feb: '02',
    mar: '03',
    apr: '04',
    may: '05',
    jun: '06',
    jul: '07',
    aug: '08',
    sep: '09',
    oct: '10',
    nov: '11',
    dec: '12',
  };

  const formatIsoDateLabel = (isoDate: string): string => {
    const m = isoDate.match(/^(\d{4})-(\d{2})-(\d{2})$/);
    if (!m) return isoDate;
    const year = m[1];
    const mIdx = parseInt(m[2], 10) - 1;
    const day = m[3];
    return `${day} ${MONTH_NAMES[mIdx] || m[2]} ${year}`;
  };

  const normalizeYearMonthDay = (year: number, month: number, day: number): string | null => {
    if (year < 2023 || year > 2029 || month < 1 || month > 12 || day < 1 || day > 31) return null;
    return `${year}-${String(month).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
  };

  const parseDateTextToIso = (text?: string): string | undefined => {
    if (!text) return undefined;
    const iso = text.match(/^(\d{4}-\d{2}-\d{2})/);
    if (iso) return iso[1];
    const dMonY = text.match(/(\d{1,2})\s+(Jan|Feb|Mar|Apr|May|Jun|Jul|Aug|Sep|Oct|Nov|Dec)[a-z]*\s+(202\d)/i);
    if (dMonY) {
      const m = MONTH_INDEX_MAP[dMonY[2].toLowerCase()];
      if (m) return `${dMonY[3]}-${m}-${String(dMonY[1]).padStart(2, '0')}`;
    }
    const dmy = text.match(/(\d{1,2})[./-](\d{1,2})[./-](202\d)/);
    if (dmy) {
      return `${dmy[3]}-${String(dmy[2]).padStart(2, '0')}-${String(dmy[1]).padStart(2, '0')}`;
    }
    return undefined;
  };

  const extractReleaseIsoDate = (text: string, url: string, explicitIso?: string): string => {
    if (explicitIso) {
      const m = explicitIso.match(/^(\d{4}-\d{2}-\d{2})/);
      if (m) return m[1];
    }

    // s3waas.gov.in upload filenames: /uploads/2026/09/20260914325514446.pdf
    const s3Date = url.match(/\/uploads\/(202[4-9])\/(0[1-9]|1[0-2])\/\1\2(0[1-9]|[12]\d|3[01])/);
    if (s3Date) {
      const iso = normalizeYearMonthDay(Number(s3Date[1]), Number(s3Date[2]), Number(s3Date[3]));
      if (iso) return iso;
    }

    // URL DD_MM_YYYY or DD-MM-YYYY (e.g. DT_27_10_2026 or 16-11-2026)
    const urlDmy = url.match(/(\d{2})[-_](\d{2})[-_](202[4-9])/);
    if (urlDmy) {
      const iso = normalizeYearMonthDay(Number(urlDmy[3]), Number(urlDmy[2]), Number(urlDmy[1]));
      if (iso) return iso;
    }

    // Compact DDMMYYYY in filename (e.g. Press_Release_10062026.pdf)
    const compactDmy = url.match(/(\d{2})(\d{2})(202[4-9])\.pdf/i);
    if (compactDmy) {
      const iso = normalizeYearMonthDay(Number(compactDmy[3]), Number(compactDmy[2]), Number(compactDmy[1]));
      if (iso) return iso;
    }

    // Text DD-MM-YYYY or DD.MM.YYYY or DD/MM/YYYY (pick latest year >= 2024 if multiple)
    const textMatches = Array.from(text.matchAll(/(\d{1,2})[./-](\d{1,2})[./-](202[4-9])/g));
    if (textMatches.length > 0) {
      const candidates = textMatches
        .map((m) => normalizeYearMonthDay(Number(m[3]), Number(m[2]), Number(m[1])))
        .filter((x): x is string => Boolean(x))
        .sort();
      if (candidates.length > 0) return candidates[candidates.length - 1];
    }

    // Fallback to /YYYY/MM/ directory if present
    const ym = url.match(/\/(202[4-9])\/(0[1-9]|1[0-2])\//);
    if (ym) {
      return `${ym[1]}-${ym[2]}-01`;
    }

    return new Date().toISOString().slice(0, 10);
  };

  const isRelevantRecruitmentAnchor = (text: string, href: string): boolean => {
    const lowerText = text.toLowerCase();
    const lowerHref = href.toLowerCase();
    if (!text || text.length < 10) return false;
    if (
      /संगठनात्मक चार्ट|भवन का प्रकार|स्कूल भवन|प्रशिक्षण नीति|सतत् व्यावसायिक|ई-कैलेंडर|1407464 विद्यार्थी|तुलनात्मक परिणाम विश्लेषण-कक्षा|about department|screen reader|skip to|feedback|sitemap|contact us|privacy policy|whos who|who's who|view advertisement|accessibility tools|government of nct of delhi|staff selection commission$|home page|read more$|hide images|^help$|archived vacancies|old results|duplicate marks sheet|validity period|question paper|guidelines for conducting/i.test(
        lowerText
      )
    ) {
      return false;
    }
    if (/ABOUTDLED_DEPARTMENT|mailto:|javascript:|tel:|\/help\/?$|\/archive\/?$/i.test(lowerHref)) {
      return false;
    }
    if (lowerHref.endsWith('.pdf') || lowerHref.includes('.pdf?')) {
      if (/\/202[0-3]\//.test(lowerHref) && !/recruit|vacancy|exam|tet|notice|result|admit/i.test(lowerText)) {
        return false;
      }
      return true;
    }
    return /public notice|recruitment|vacancy|vacancies|advertisement|vigyapti|admit\s*card|hall\s*ticket|call\s*letter|city\s*intimation|exam\s*date|correction\s*window|apply\s*online|direct\s*recruitment|latest\s*result|final\s*result|\bresults?\b|merit\s*list|score\s*card|scorecard|cut[- ]?off|answer\s*key|syllabus|calendar|tgt|pgt|prt|uptet|bharti|ctet\s*sep|ctet.*login|विज्ञप्ति|भर्ती|अधिसूचना|आवेदन|परीक्षा|परिणाम|पदोन्नति|प्रवेश\s*पत्र|एडमिट|उत्तर\s*कुंजी|अंक/i.test(
      lowerText
    );
  };

  const classifyJobUpdateType = (
    text: string,
    href: string,
    hintType?: JobUpdateTypeServer
  ): JobUpdateTypeServer => {
    const combined = `${text} ${href}`.toLowerCase();
    if (
      /admit\s*card|hall\s*ticket|call\s*letter|e-admit|eadmit|pravesh\s*patra|city\s*intimation|exam\s*city|skill[- ]test.*admit|dv\/pst|pet\/pst|डीवी\/पीएसटी|प्रवेश\s*पत्र|एडमिट\s*कार्ड/i.test(
        combined
      )
    ) {
      return 'admit_card';
    }
    if (
      /(?:\bfinal\s*result|\blatest\s*result|\bresults?\b|\bdeclared|\bmerit\s*list|\bscore\s*card|\bscorecard|\bcut[- ]?off|\bcutoff|marks_notice|final_with_notice|\bpanel\b|चयन\s*परिणाम|अन्तिम\s*अंक|चयन\s*पैनल|चयन\s*सूची|मेरिट|परीक्षाफल|परिणाम)/i.test(
        combined
      ) &&
      !/result\s*awaited|post-exam result|to be notified/i.test(combined)
    ) {
      return 'result';
    }
    if (
      /answer\s*key|provisional\s*key|objection|rejection\s*notice|speaking\s*order|corrigendum|amendment|calendar|syllabus|counselling|counseling|allotment|deputation|contractual|walk-in|apprentice|सीमित\s*विभाग|उत्तर\s*कुंजी|आपत्ति|कैलेंडर|सृजन|प्रत्यर्पण|पदोन्नति|स्थानांतरण|आवंटन/i.test(
        combined
      )
    ) {
      return 'other_vacancy';
    }
    if (
      /apply\s*online|online\s*application|registration|direct\s*recruitment|recruitment|advertisement|vacancy|vacancies|vigyapti|re[- ]?opening|correction\s*window|notification\s*no|advt|ctet\s*sep|भर्ती|विज्ञप्ति|आवेदन|ऑनलाइन\s*फॉर्म|अधिसूचना/i.test(
        combined
      )
    ) {
      return hintType || 'application';
    }
    return hintType || 'other_vacancy';
  };

  const fetchHtmlWithTimeout = async (url: string, timeoutMs = 4500): Promise<{ ok: boolean; html: string }> => {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), timeoutMs);
    try {
      const res = await fetch(url, {
        signal: controller.signal,
        headers: {
          'User-Agent': 'Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 Chrome/126.0.0.0 Safari/537.36',
          Accept: 'text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8',
        },
      });
      if (!res.ok) return { ok: false, html: '' };
      const html = await res.text();
      return { ok: true, html };
    } catch {
      return { ok: false, html: '' };
    } finally {
      clearTimeout(timer);
    }
  };

  interface ParsedPortalAnchor {
    text: string;
    href: string;
    isPdf: boolean;
    explicitIsoDate?: string;
    hintType?: JobUpdateTypeServer;
  }

  const extractPortalAnchors = (
    portalId: string,
    html: string,
    baseUrl: string,
    maxItems = 8,
    hintType?: JobUpdateTypeServer
  ): ParsedPortalAnchor[] => {
    const results: ParsedPortalAnchor[] = [];
    const seen = new Set<string>();

    // Specialized DSSSB notification card block parser (<div class="notification-view"> ... <time datetime="..."> ... <a href="...">Download</a>)
    if (portalId === 'dsssb') {
      const blockRe =
        /<div class="notification-view">\s*<div class="tab-title">([\s\S]*?)<\/div>[\s\S]*?<time datetime="([^"]+)"[^>]*>([\s\S]*?)<\/time>[\s\S]*?<a[^>]*href=["']([^"'#]+)["'][^>]*>/gi;
      let bm: RegExpExecArray | null;
      while ((bm = blockRe.exec(html)) !== null) {
        const cleanTitle = decodeHtmlEntities(bm[1]);
        const isoDate = bm[2].slice(0, 10);
        const rawHref = bm[4].replace(/&#038;|&amp;/g, '&').trim();
        let absHref = '';
        try {
          absHref = new URL(rawHref, baseUrl).href;
        } catch {
          continue;
        }
        const key = absHref.toLowerCase();
        if (cleanTitle && !seen.has(key)) {
          seen.add(key);
          results.push({
            text: cleanTitle.slice(0, 200),
            href: absHref,
            isPdf: /\.pdf(\?|$)/i.test(absHref),
            explicitIsoDate: isoDate,
            hintType,
          });
        }
      }
    }

    const re = /<a\b[^>]*href=["']([^"'#]+)["'][^>]*>([\s\S]*?)<\/a>/gi;
    let m: RegExpExecArray | null;
    while ((m = re.exec(html)) !== null) {
      const rawHref = m[1].replace(/&#038;|&amp;/g, '&').trim();
      if (!rawHref || rawHref.startsWith('javascript:') || rawHref.startsWith('mailto:')) continue;
      let absHref = '';
      try {
        absHref = new URL(rawHref, baseUrl).href;
      } catch {
        continue;
      }
      const cleanText = decodeHtmlEntities(m[2]).replace(/\b(New|नई)\s*$/i, '').trim();
      if (!isRelevantRecruitmentAnchor(cleanText, absHref)) continue;
      const dedupeKey = absHref.toLowerCase();
      if (seen.has(dedupeKey)) continue;
      seen.add(dedupeKey);
      const isPdf = /\.pdf(\?|$)/i.test(absHref);
      results.push({ text: cleanText.slice(0, 200), href: absHref, isPdf, hintType });
    }

    // Sort extracted notices by release date descending, preferring direct PDFs on tie
    results.sort((a, b) => {
      const dA = extractReleaseIsoDate(a.text, a.href, a.explicitIsoDate);
      const dB = extractReleaseIsoDate(b.text, b.href, b.explicitIsoDate);
      if (dB !== dA) return dB.localeCompare(dA);
      return Number(b.isPdf) - Number(a.isPdf);
    });
    return results.slice(0, maxItems);
  };

  function enrichLiveJobDetails(
    portal: {
      id: string;
      name: string;
      shortName: string;
      portalUrl: string;
      applyUrl: string;
      organization: string;
      state: string;
      jobScope: JobScopeServer;
      category: OfficialJobCategoryServer;
      qualification: string;
      defaultVacancies: string;
      defaultFee: string;
      defaultAgeLimit: string;
      defaultSelection: string;
    },
    anchor: ParsedPortalAnchor,
    releaseIso: string,
    releaseLabel: string
  ): {
    updateType: JobUpdateTypeServer;
    postName: string;
    vacancies: string;
    applicationStartDate: string;
    lastDate: string;
    lastDateIso?: string;
    examDate: string;
    resultDate: string;
    applicationFee: string;
    ageLimit: string;
    selectionProcess: string;
    statusDetailHi: string;
    statusDetailEn: string;
  } {
    const text = anchor.text;
    const lower = text.toLowerCase();
    const updateType = classifyJobUpdateType(text, anchor.href, anchor.hintType);

    // Extract number of vacancies if mentioned in notice text
    const vacMatches = Array.from(text.matchAll(/(\d[\d,]{1,6})\s*(?:पदों|पद|vacancies|vacancy|posts?)\b/gi)).map(
      (m) => m[1]
    );
    let vacancies = vacMatches.length > 0 ? `${vacMatches.join(' / ')} Posts` : portal.defaultVacancies;

    // Derive exact postName cleanly
    let postName = portal.shortName;
    if (portal.id === 'ctet') {
      if (/correction/i.test(lower)) {
        postName = 'CTET Paper I & II (PRT & TGT Eligibility — Correction Window)';
      } else if (/exam date/i.test(lower)) {
        postName = 'CTET 22nd Edition (PRT & TGT Eligibility — Exam Schedule)';
      } else if (/re opening/i.test(lower)) {
        postName = 'CTET Paper I & II (Re-Opened Online Application)';
      } else if (updateType === 'admit_card') {
        postName = 'CTET Paper I & II — e-Admit Card & City Intimation Slip';
      } else if (updateType === 'result') {
        postName = 'CTET Paper I & II — Official Result & DigiLocker Marksheet';
      } else {
        postName = 'Central Teacher Eligibility Test (CTET Paper I & II — PRT & TGT)';
      }
    } else if (portal.id === 'kvs') {
      if (/सहायक अनुभाग अधिकारी|assistant section|अनुभाग अधिकारी/i.test(text)) {
        postName = 'Section Officer (Level-7) & Assistant Section Officer (Level-6)';
      } else if (/वरिष्ठ सचिवालय सहायक|कनिष्ठ सचिवालय सहायक/i.test(text)) {
        postName = 'Junior / Senior Secretariat Assistant (JSA / SSA) & ASO Panel';
      } else if (/वित्त अधिकारी/i.test(text)) {
        postName = 'Section Officer & Finance Officer (LDCE)';
      } else {
        postName = 'KVS PRT / TGT / PGT & Non-Teaching Cadres';
      }
    } else if (portal.id === 'dsssb') {
      const pcMatch = text.match(/post codes?\s*[-:]?\s*([0-9/&\s,]+)/i);
      if (/welfare officer/i.test(text)) {
        postName = `Welfare Officer / Probation Officer (${pcMatch ? `Post Code ${pcMatch[1].trim()}` : '801/23'})`;
      } else if (pcMatch) {
        postName = `DSSSB Skill-Test & Recruitment (Post Codes ${pcMatch[1].trim()})`;
      } else {
        postName = text.replace(/^(REJECTION NOTICE NO\.?\s*\d+|Speaking Order\s*[:-]+)\s*/i, '').slice(0, 90);
      }
    } else if (portal.id === 'uppbpb') {
      if (/उप\s*निरीक्षक|si_2020|sicp/i.test(text + anchor.href)) {
        postName = 'Sub-Inspector (Civil Police), PAC Platoon Commander & Fire Officer-II';
      } else if (/आरक्षी|constable|const\s*25/i.test(text + anchor.href)) {
        postName = 'UP Police Constable (Civil Police & Equivalent Cadre 2025)';
      } else if (/होमगार्ड्स|hg2025/i.test(text + anchor.href)) {
        postName = 'Uttar Pradesh Home Guards Enrollment 2025';
      } else {
        postName = 'UP Police Direct Recruitment Cadre';
      }
    } else if (portal.id === 'updeled') {
      postName = /minority/i.test(text)
        ? 'UP D.El.Ed / BTC Direct Allotment & Teacher Training'
        : 'UP D.El.Ed / UPTET Registration & Teaching Eligibility 2026';
    } else {
      postName = text.slice(0, 96);
    }

    // Dates extraction
    let applicationStartDate = 'See Official Notice PDF';
    let lastDate = 'See Official Notice PDF';
    let lastDateIso: string | undefined;
    let examDate = 'Check Exam Schedule PDF';
    let resultDate = 'To be notified on portal';

    // Look for explicit "last date DD.MM.YYYY"
    const lastMatch = text.match(/last date\s*[-:]?\s*(\d{1,2}[./-]\d{1,2}[./-]202\d)/i);
    if (lastMatch) {
      const parsedIso = extractReleaseIsoDate(lastMatch[1], '');
      lastDateIso = parsedIso;
      lastDate = formatIsoDateLabel(parsedIso);
    }

    if (portal.id === 'ctet') {
      if (/re opening/i.test(lower)) {
        applicationStartDate = releaseLabel;
        lastDate = '10 Sep 2026 (With Correction)';
        lastDateIso = '2026-09-10';
        examDate = 'Sep 2026 (22nd Edition)';
      } else if (/correction window/i.test(lower)) {
        applicationStartDate = '25 Aug 2026 (Re-opened)';
        if (!lastDateIso) {
          lastDate = '10 Sep 2026 (Correction)';
          lastDateIso = '2026-09-10';
        }
        examDate = 'Sep 2026 (22nd Edition)';
      } else if (/exam dates/i.test(lower)) {
        applicationStartDate = 'Closed (Applications Completed)';
        lastDate = '10 Sep 2026 (Correction Closed)';
        lastDateIso = '2026-09-10';
        examDate = '22nd Edition Dates Live in PDF';
      }
      resultDate = updateType === 'result' ? `Declared (${releaseLabel})` : 'Post-Exam (ctet.nic.in)';
    } else if (portal.id === 'kvs') {
      if (/पैनल|चयन पैनल/i.test(text)) {
        applicationStartDate = 'LDCE Panel Cycle Closed';
        lastDate = releaseLabel;
        lastDateIso = releaseIso;
        examDate = 'LDCE Completed';
        resultDate = `Panel Declared (${releaseLabel})`;
      } else if (/सृजन|प्रत्यर्पण/i.test(text)) {
        applicationStartDate = 'Upcoming Recruitment Cycle';
        lastDate = '30 Nov 2026 (Expected Window)';
        lastDateIso = '2026-11-30';
        examDate = 'Post-Notification Schedule';
        resultDate = 'After Written / Skill Exam';
      } else {
        applicationStartDate = releaseLabel;
        lastDate = 'See Circular PDF';
        examDate = 'As per KVS Schedule';
      }
    } else if (portal.id === 'dsssb') {
      if (/admit card|skill-test/i.test(lower)) {
        applicationStartDate = 'Registration Closed';
        lastDate = 'Admit Cards Live Now';
        examDate = 'Skill Test Scheduled (dsssbonline.nic.in)';
        resultDate = 'Post Skill-Test Result';
      } else if (/rejection notice/i.test(lower)) {
        applicationStartDate = 'Advt 2023 Cycle Closed';
        lastDate = 'Scrutiny Completed';
        lastDateIso = '2023-12-20';
        examDate = 'CBT Tier-I Completed';
        resultDate = `Notice Issued (${releaseLabel})`;
      } else {
        applicationStartDate = '20 Nov 2023 (Advt 04/23)';
        lastDate = '20 Dec 2023';
        lastDateIso = '2023-12-20';
        examDate = 'Tier-I Completed';
        resultDate = `Order Issued (${releaseLabel})`;
      }
    } else if (portal.id === 'uppbpb') {
      if (/अन्तिम चयन परिणाम|final_with_notice/i.test(text + anchor.href)) {
        applicationStartDate = 'Recruitment Cycle Completed';
        lastDate = 'Closed';
        lastDateIso = '2025-12-31';
        examDate = 'Written & DV/PST Completed';
        resultDate = `Supplementary Final Result (${releaseLabel})`;
      } else if (/अन्तिम अंकों|marks_notice/i.test(text + anchor.href)) {
        applicationStartDate = '2025 Cycle Closed';
        lastDate = 'Closed';
        lastDateIso = '2025-12-31';
        examDate = 'Selection Process Completed';
        resultDate = `Final Marks Published (${releaseLabel})`;
      } else if (/डीवी\/पीएसटी|प्रवेश पत्र|pet/i.test(text)) {
        applicationStartDate = 'Departmental / SI Cycle';
        lastDate = 'Admit Cards Active';
        examDate = 'DV/PST & PET Scheduled';
        resultDate = 'Post PET/DV-PST';
      } else if (/प्रसामान्यीकृत|viggyapti|आरक्षी/i.test(text + anchor.href)) {
        vacancies = 'Direct Recruitment Cadre 2025';
        applicationStartDate = '2025 Application Cycle';
        lastDate = 'Normalization / Notice Issued';
        examDate = '2025–2026 Cycle';
        resultDate = `Notice Live (${releaseLabel})`;
      }
    } else if (portal.id === 'updeled') {
      if (/10\/06\/2026|10062026/i.test(text + anchor.href)) {
        applicationStartDate = '10 Jun 2026';
        lastDate = 'See Press Release PDF';
        examDate = 'UPDELED / TET Schedule';
        resultDate = 'updeled.gov.in';
      } else {
        applicationStartDate = releaseLabel;
        lastDate = 'Check Allotment PDF';
        examDate = 'Counselling / Allotment';
        resultDate = 'Merit List on updeled.gov.in';
      }
    } else if (updateType === 'result') {
      applicationStartDate = 'Application Cycle Closed';
      lastDate = 'Result Declared';
      examDate = 'Exam Completed';
      resultDate = `Declared (${releaseLabel})`;
    } else if (updateType === 'admit_card') {
      applicationStartDate = 'Registration Closed';
      lastDate = 'Download Hall Ticket Live';
      examDate = `Scheduled (See ${portal.shortName})`;
      resultDate = 'Post-Examination';
    } else if (updateType === 'other_vacancy') {
      applicationStartDate = releaseLabel;
      lastDate = 'Check Official Notice';
      examDate = 'As per Official Calendar';
    }

    if (!lastDateIso) {
      lastDateIso = parseDateTextToIso(lastDate);
    }

    const statusDetailMap: Record<JobUpdateTypeServer, { hi: string; en: string }> = {
      application: {
        hi: 'आवेदन एवं शुल्क विवरण आधिकारिक पोर्टल पर सक्रिय',
        en: 'Application window & official fee details active',
      },
      result: {
        hi: `आधिकारिक परिणाम / मेरिट सूची जारी (${releaseLabel})`,
        en: `Official Result / Merit List announced (${releaseLabel})`,
      },
      admit_card: {
        hi: 'एडमिट कार्ड / परीक्षा शहर पर्ची डाउनलोड उपलब्ध',
        en: 'Official e-Admit Card / Exam City Slip available',
      },
      other_vacancy: {
        hi: 'अन्य रिक्तियां, उत्तर कुंजी या परीक्षा परिपत्र जारी',
        en: 'Special vacancy, answer key or official exam circular',
      },
    };

    return {
      updateType,
      postName,
      vacancies,
      applicationStartDate,
      lastDate,
      lastDateIso,
      examDate,
      resultDate,
      applicationFee: portal.defaultFee,
      ageLimit: portal.defaultAgeLimit,
      selectionProcess: portal.defaultSelection,
      statusDetailHi: statusDetailMap[updateType].hi,
      statusDetailEn: statusDetailMap[updateType].en,
    };
  }

  async function fetchLiveOfficialJobs(forceRefresh = false) {
    if (!forceRefresh && officialJobsCache && Date.now() < officialJobsCache.expiresAt) {
      return { ...officialJobsCache, fromCache: true };
    }

    const portalDefs: Array<{
      id: string;
      name: string;
      shortName: string;
      fetchUrls: Array<{ url: string; hintType?: JobUpdateTypeServer }>;
      portalUrl: string;
      applyUrl: string;
      organization: string;
      state: string;
      jobScope: JobScopeServer;
      category: OfficialJobCategoryServer;
      qualification: string;
      defaultVacancies: string;
      defaultFee: string;
      defaultAgeLimit: string;
      defaultSelection: string;
    }> = [
      {
        id: 'ctet',
        name: 'CBSE Central Teacher Eligibility Test (CTET)',
        shortName: 'CBSE CTET',
        fetchUrls: [{ url: 'https://ctet.nic.in/' }],
        portalUrl: 'https://ctet.nic.in/',
        applyUrl: 'https://ctet.nic.in/',
        organization: 'Central Board of Secondary Education (CBSE)',
        state: 'All India (Central)',
        jobScope: 'Central Govt',
        category: 'Teaching & TET',
        qualification: 'D.El.Ed / B.T.C / B.Ed + Graduation / Senior Secondary',
        defaultVacancies: 'National Eligibility (Paper I & II)',
        defaultFee: 'Single Paper: ₹1000 (Gen/OBC), ₹500 (SC/ST/PwD)',
        defaultAgeLimit: 'No Upper Age Limit (18+ Years)',
        defaultSelection: 'CBSE CBT / OMR Qualifying Exam (60%)',
      },
      {
        id: 'kvs',
        name: 'Kendriya Vidyalaya Sangathan (KVS)',
        shortName: 'KVS Sangathan',
        fetchUrls: [
          { url: 'https://kvsangathan.nic.in/en/announcements/' },
          { url: 'https://kvsangathan.nic.in/en/employment-notice/', hintType: 'application' },
        ],
        portalUrl: 'https://kvsangathan.nic.in/en/employment-notice/',
        applyUrl: 'https://kvsangathan.nic.in/en/employment-notice/',
        organization: 'Kendriya Vidyalaya Sangathan (MoE, Govt. of India)',
        state: 'All India (Central)',
        jobScope: 'Central Govt',
        category: 'Teaching & TET',
        qualification: 'Graduate / Post Graduate / B.Ed / CTET',
        defaultVacancies: 'KVS Cadre (See Notice PDF)',
        defaultFee: 'Gen/OBC: ₹1500 | SC/ST/PH/ESM: ₹0',
        defaultAgeLimit: 'Max 30–40 Years (Post-wise Relaxation)',
        defaultSelection: 'Written CBT + Demo Teaching & Interview',
      },
      {
        id: 'dsssb',
        name: 'Delhi Subordinate Services Selection Board (DSSSB)',
        shortName: 'DSSSB Delhi',
        fetchUrls: [
          { url: 'https://dsssb.delhi.gov.in/' },
          { url: 'https://dsssb.delhi.gov.in/latest-result', hintType: 'result' },
        ],
        portalUrl: 'https://dsssb.delhi.gov.in/dsssb-vacancies',
        applyUrl: 'https://dsssbonline.nic.in/',
        organization: 'DSSSB (Govt. of NCT of Delhi)',
        state: 'Delhi',
        jobScope: 'State Govt',
        category: 'Teaching & TET',
        qualification: 'PRT / TGT / PGT / Graduate / Diploma',
        defaultVacancies: 'Post-Code Specific (See PDF)',
        defaultFee: 'Gen/OBC/EWS: ₹100 | Women/SC/ST/PwBD: ₹0',
        defaultAgeLimit: '18–32 / 36 Years (Post-Code Rules)',
        defaultSelection: 'One-Tier / Two-Tier CBT + e-Dossier',
      },
      {
        id: 'uppbpb',
        name: 'UP Police Recruitment & Promotion Board (UPPRPB)',
        shortName: 'UPPRPB Lucknow',
        fetchUrls: [
          { url: 'https://uppbpb.gov.in/' },
          { url: 'https://uppbpb.gov.in/Home/DirectRecruitment', hintType: 'application' },
        ],
        portalUrl: 'https://uppbpb.gov.in/Home/DirectRecruitment',
        applyUrl: 'https://uppbpb.gov.in/Home/DirectRecruitment',
        organization: 'Uttar Pradesh Police Recruitment & Promotion Board',
        state: 'Uttar Pradesh',
        jobScope: 'State Govt',
        category: 'Police & Defence',
        qualification: '12th Pass / Graduate (Constable, SI, PAC, Home Guard)',
        defaultVacancies: 'UP State Police Recruitment',
        defaultFee: 'All Categories: ₹400 (Uniform Fee)',
        defaultAgeLimit: '18–25 Years (Constable) / 21–28 Years (SI)',
        defaultSelection: 'Written Exam + DV/PST + PET & Medical',
      },
      {
        id: 'updeled',
        name: 'UP Basic Education / UPTET & Junior Aided (UPDELED)',
        shortName: 'UPDELED / UPTET',
        fetchUrls: [{ url: 'https://updeled.gov.in/' }],
        portalUrl: 'https://updeled.gov.in/DefaultTET.aspx',
        applyUrl: 'https://updeled.gov.in/DefaultTET.aspx',
        organization: 'Examination Regulatory Authority, Prayagraj (UP)',
        state: 'Uttar Pradesh',
        jobScope: 'State Govt',
        category: 'Teaching & TET',
        qualification: 'D.El.Ed / B.T.C / B.Ed + Graduation',
        defaultVacancies: 'UPTET & D.El.Ed Portal',
        defaultFee: 'Paper-1: ₹600 (Gen/OBC), ₹400 (SC/ST)',
        defaultAgeLimit: 'As per UP Basic Education Rules',
        defaultSelection: 'OMR Examination & Counselling Merit',
      },
      {
        id: 'uppsc',
        name: 'Uttar Pradesh Public Service Commission (UPPSC)',
        shortName: 'UPPSC Prayagraj',
        fetchUrls: [
          { url: 'https://uppsc.up.nic.in/CandidatePages/Notifications.aspx', hintType: 'application' },
          { url: 'https://uppsc.up.nic.in/CandidatePages/Results/View_Results.aspx', hintType: 'result' },
        ],
        portalUrl: 'https://uppsc.up.nic.in/CandidatePages/Notifications.aspx',
        applyUrl: 'https://uppsc.up.nic.in/CandidatePages/Notifications.aspx',
        organization: 'UP Public Service Commission (UPPSC)',
        state: 'Uttar Pradesh',
        jobScope: 'State Govt',
        category: 'State PSC / UP',
        qualification: 'Graduate / Post Graduate / B.Ed (LT Grade, GIC Lecturer, PCS)',
        defaultVacancies: 'OTR Active Notifications',
        defaultFee: 'Gen/OBC/EWS: ₹125 | SC/ST: ₹65 | PH: ₹25',
        defaultAgeLimit: '21–40 Years (+5 Years UP Domicile Relaxation)',
        defaultSelection: 'OTR -> Prelims -> Mains / Interview',
      },
      {
        id: 'ssc',
        name: 'Staff Selection Commission (SSC India)',
        shortName: 'SSC GoI',
        fetchUrls: [
          { url: 'https://ssc.gov.in/' },
          { url: 'https://ssc.gov.in/for-candidates/result', hintType: 'result' },
          { url: 'https://ssc.gov.in/for-candidates/admit-card', hintType: 'admit_card' },
        ],
        portalUrl: 'https://ssc.gov.in/',
        applyUrl: 'https://ssc.gov.in/',
        organization: 'Staff Selection Commission (Govt. of India)',
        state: 'All India (Central)',
        jobScope: 'Central Govt',
        category: 'Central Govt',
        qualification: '10th / 12th / Graduate (CGL, CHSL, GD, MTS)',
        defaultVacancies: 'Central Govt Ministries & Posts',
        defaultFee: 'Gen/OBC/EWS: ₹100 | Women/SC/ST/PwBD: ₹0',
        defaultAgeLimit: '18–27 / 30 / 32 Years (Post-wise)',
        defaultSelection: 'CBT Tier-I & Tier-II + Document Verification',
      },
      {
        id: 'upsc',
        name: 'Union Public Service Commission (UPSC)',
        shortName: 'UPSC GoI',
        fetchUrls: [{ url: 'https://upsc.gov.in/' }],
        portalUrl: 'https://upsc.gov.in/examinations/active-exams',
        applyUrl: 'https://upsconline.nic.in/',
        organization: 'Union Public Service Commission (Govt. of India)',
        state: 'All India (Central)',
        jobScope: 'Central Govt',
        category: 'Central Govt',
        qualification: 'Bachelor Degree / PG / Engineering / Medical',
        defaultVacancies: 'All India Civil & Central Services',
        defaultFee: 'Gen/OBC/EWS Male: ₹100 | Female/SC/ST/PwBD: ₹0',
        defaultAgeLimit: '21–32 Years (Upper Age Relaxations Apply)',
        defaultSelection: 'OTR -> Prelims -> Mains -> Personality Test',
      },
      {
        id: 'bpsc',
        name: 'Bihar Public Service Commission (BPSC)',
        shortName: 'BPSC Patna',
        fetchUrls: [{ url: 'https://www.bpsc.bih.nic.in/' }],
        portalUrl: 'https://www.bpsc.bih.nic.in/',
        applyUrl: 'https://onlinebpsc.bihar.gov.in/',
        organization: 'Bihar Public Service Commission (BPSC Patna)',
        state: 'Bihar',
        jobScope: 'State Govt',
        category: 'Teaching & TET',
        qualification: 'D.El.Ed / B.Ed / STET / CTET / Graduate',
        defaultVacancies: 'Bihar Teacher (TRE) & Civil Services',
        defaultFee: 'Gen/Other: ₹750 | SC/ST/Bihar Female/PwD: ₹200',
        defaultAgeLimit: '21–37 Years (Male) / 40 Years (Female)',
        defaultSelection: 'Written OMR Examination + Counselling DV',
      },
      {
        id: 'rpsc',
        name: 'Rajasthan Public Service Commission (RPSC)',
        shortName: 'RPSC Ajmer',
        fetchUrls: [{ url: 'https://rpsc.rajasthan.gov.in/' }],
        portalUrl: 'https://rpsc.rajasthan.gov.in/advertisements',
        applyUrl: 'https://sso.rajasthan.gov.in/',
        organization: 'Rajasthan Public Service Commission (RPSC Ajmer)',
        state: 'Rajasthan',
        jobScope: 'State Govt',
        category: 'Teaching & TET',
        qualification: 'Graduate / Post Graduate / B.Ed / REET',
        defaultVacancies: 'Rajasthan Lecturer, Senior Teacher & RAS',
        defaultFee: 'OTR One-Time: ₹600 (Gen) / ₹400 (Reserved)',
        defaultAgeLimit: '18–40 Years (State Relaxation Applicable)',
        defaultSelection: 'Written Exam + Interview / Document Verification',
      },
    ];

    const fetched = await Promise.all(
      portalDefs.map(async (portal) => {
        const subResponses = await Promise.all(
          portal.fetchUrls.map(async (target) => {
            const { ok, html } = await fetchHtmlWithTimeout(target.url, 4000);
            const extracted = ok ? extractPortalAnchors(portal.id, html, target.url, 8, target.hintType) : [];
            return { ok, extracted };
          })
        );
        const ok = subResponses.some((r) => r.ok);
        const dedupedAnchors: ParsedPortalAnchor[] = [];
        const seenAnchorHrefs = new Set<string>();
        for (const sub of subResponses) {
          for (const a of sub.extracted) {
            const key = a.href.toLowerCase();
            if (!seenAnchorHrefs.has(key)) {
              seenAnchorHrefs.add(key);
              dedupedAnchors.push(a);
            }
          }
        }
        return { portal, ok, anchors: dedupedAnchors.slice(0, 10) };
      })
    );

    const liveJobs: ServerOfficialJob[] = [];
    const portalStatuses: PortalStatusItem[] = [];
    const nowIso = new Date().toISOString();

    for (const item of fetched) {
      const { portal, ok, anchors } = item;
      portalStatuses.push({
        id: portal.id,
        name: portal.name,
        shortName: portal.shortName,
        url: portal.portalUrl,
        applyUrl: portal.applyUrl,
        state: portal.state,
        jobScope: portal.jobScope,
        category: portal.category,
        liveReachable: ok,
        liveCount: anchors.length,
      });

      anchors.forEach((a, idx) => {
        const releaseIso = extractReleaseIsoDate(a.text, a.href, a.explicitIsoDate);
        const releaseLabel = formatIsoDateLabel(releaseIso);
        const details = enrichLiveJobDetails(portal, a, releaseIso, releaseLabel);
        const cleanId = `live-${portal.id}-${idx}-${Buffer.from(a.href).toString('base64url').slice(0, 10)}`;

        const actionUrl =
          details.updateType === 'result' || details.updateType === 'admit_card'
            ? a.isPdf
              ? portal.applyUrl
              : a.href
            : portal.applyUrl;

        liveJobs.push({
          id: cleanId,
          titleHi: `${portal.shortName}: ${a.text}`,
          titleEn: `${portal.shortName}: ${a.text}`,
          organization: portal.organization,
          postName: details.postName,
          state: portal.state,
          jobScope: portal.jobScope,
          updateType: details.updateType,
          portalName: portal.shortName,
          portalUrl: portal.portalUrl,
          category: portal.category,
          vacancies: details.vacancies,
          qualification: portal.qualification,
          applicationFee: details.applicationFee,
          ageLimit: details.ageLimit,
          selectionProcess: details.selectionProcess,
          statusDetailHi: details.statusDetailHi,
          statusDetailEn: details.statusDetailEn,
          notificationReleaseDate: releaseIso,
          notificationReleaseDateLabel: releaseLabel,
          applicationStartDate: details.applicationStartDate,
          lastDate: details.lastDate,
          ...(details.lastDateIso ? { lastDateIso: details.lastDateIso } : {}),
          examDate: details.examDate,
          resultDate: details.resultDate,
          publishedAt: nowIso,
          applyUrl: actionUrl,
          pdfUrl: a.href,
          isDirectPdf: a.isPdf,
          isLiveFetched: true,
          summaryHi: `${portal.name} के आधिकारिक पोर्टल से स्वतः प्राप्त नवीनतम अपडेट (${releaseLabel})।`,
          summaryEn: `Auto-fetched official circular from ${portal.name} (Released ${releaseLabel}).`,
        });
      });
    }

    // Verified official State Government Recruitment Boards across All Indian States & Union Territories
    interface StatePortalSeed {
      id: string;
      state: string;
      jobScope?: JobScopeServer;
      updateType?: JobUpdateTypeServer;
      category: OfficialJobCategoryServer;
      portalName: string;
      organization: string;
      postName: string;
      titleHi: string;
      titleEn: string;
      vacancies: string;
      qualification: string;
      applicationFee?: string;
      ageLimit?: string;
      selectionProcess?: string;
      statusDetailHi?: string;
      statusDetailEn?: string;
      releaseIso: string;
      startDate: string;
      lastDate: string;
      lastDateIso?: string;
      examDate: string;
      resultDate: string;
      applyUrl: string;
      pdfUrl: string;
      summaryHi: string;
      summaryEn: string;
    }

    const allStatesSeeds: StatePortalSeed[] = [
      // Verified Category-Wise Official Portal Feeds: Result Announced, Admit Cards, Other Vacancies & Answer Keys
      // --- RESULT ANNOUNCED ---
      {
        id: 'result-cbse-ctet-scorecard-2026',
        state: 'All India (Central)',
        jobScope: 'Central Govt',
        updateType: 'result',
        category: 'Teaching & TET',
        portalName: 'ctet.nic.in',
        organization: 'Central Board of Secondary Education (CBSE)',
        postName: 'CTET Paper I (Class 1–5) & Paper II (Class 6–8) Scorecard',
        titleHi: 'CBSE CTET घोषित परिणाम एवं DigiLocker स्कोरकार्ड पोर्टल',
        titleEn: 'CBSE CTET Result Announced & Official Scorecard Download',
        vacancies: 'National Eligibility (Paper I & II)',
        qualification: 'D.El.Ed / B.T.C / B.Ed Appearing or Passed',
        applicationFee: 'Result Download: Free (Roll No. Required)',
        ageLimit: 'Lifetime Certificate Validity',
        selectionProcess: '60% Marks (Gen) / 55% (OBC/SC/ST/PwD)',
        statusDetailHi: 'आधिकारिक CTET परिणाम लिंक व DigiLocker प्रमाणपत्र उपलब्ध',
        statusDetailEn: 'Official CTET Result Portal & DigiLocker Marks Statement active',
        releaseIso: '2026-11-15',
        startDate: 'Roll Number Based Login',
        lastDate: 'Result Live on Portal',
        examDate: 'Held Per CBSE Cycle',
        resultDate: 'Declared on ctet.nic.in',
        applyUrl: 'https://ctet.nic.in/',
        pdfUrl: 'https://ctet.nic.in/',
        summaryHi: 'CBSE CTET पेपर-1 व पेपर-2 का आधिकारिक परीक्षा परिणाम, अंतिम उत्तर कुंजी व स्कोरकार्ड जांचें।',
        summaryEn: 'Check CBSE CTET Paper I & II declared results, scorecard status, and DigiLocker eligibility certificate.',
      },
      {
        id: 'result-ssc-declared-portal-2026',
        state: 'All India (Central)',
        jobScope: 'Central Govt',
        updateType: 'result',
        category: 'Central Govt',
        portalName: 'ssc.gov.in',
        organization: 'Staff Selection Commission (Govt. of India)',
        postName: 'SSC CGL, CHSL, GD Constable, MTS & Stenographer Results',
        titleHi: 'SSC घोषित परिणाम पोर्टल — CGL, CHSL, GD एवं चयन सूची PDF',
        titleEn: 'SSC Result Announced Portal — CGL, CHSL, GD Merit List & Cutoff PDF',
        vacancies: 'Central Ministries Merit Panels',
        qualification: '10th / 12th / Bachelor Degree',
        applicationFee: 'Merit List PDF Free Access',
        selectionProcess: 'Tier-I Cutoff + Final Selection Merit PDF',
        statusDetailHi: 'SSC श्रेणीवार कटऑफ व चयनित अभ्यर्थियों की सूची जारी',
        statusDetailEn: 'Category-wise cutoff & qualified candidates list published',
        releaseIso: '2026-11-14',
        startDate: 'Exam Tier Cycle Completed',
        lastDate: 'Merit List Live',
        examDate: 'CBT Completed',
        resultDate: 'Declared on ssc.gov.in/result',
        applyUrl: 'https://ssc.gov.in/for-candidates/result',
        pdfUrl: 'https://ssc.gov.in/for-candidates/result',
        summaryHi: 'कर्मचारी चयन आयोग (SSC) द्वारा घोषित सभी परीक्षाओं (CGL, CHSL, GD, MTS) के परिणाम व कटऑफ अंक डाउनलोड करें।',
        summaryEn: 'Download Staff Selection Commission official declared results, write-ups, and cutoff PDFs for CGL, CHSL, MTS & GD.',
      },
      {
        id: 'result-upsc-final-merit-2026',
        state: 'All India (Central)',
        jobScope: 'Central Govt',
        updateType: 'result',
        category: 'Central Govt',
        portalName: 'upsc.gov.in',
        organization: 'Union Public Service Commission (UPSC New Delhi)',
        postName: 'UPSC CSE, CDS, NDA, CAPF & EPFO Written / Final Results',
        titleHi: 'UPSC घोषित परिणाम — सिविल सेवा, NDA, CDS एवं केंद्रीय परीक्षाफल',
        titleEn: 'UPSC Results Announced — Written & Final Merit Lists',
        vacancies: 'All India Services & Central Cadres',
        qualification: 'Graduate / 12th (NDA)',
        selectionProcess: 'Prelims -> Mains -> Interview Final Merit',
        statusDetailHi: 'UPSC लिखित व अंतिम चयन सूची पीडीएफ उपलब्ध',
        statusDetailEn: 'UPSC Written & Final recommendation PDFs published',
        releaseIso: '2026-11-13',
        startDate: 'Examination Stage Completed',
        lastDate: 'Merit List Live',
        examDate: 'UPSC Exam Completed',
        resultDate: 'Declared on upsc.gov.in',
        applyUrl: 'https://upsc.gov.in/examinations/written-results',
        pdfUrl: 'https://upsc.gov.in/examinations/final-results',
        summaryHi: 'संघ लोक सेवा आयोग (UPSC) द्वारा घोषित लिखित और अंतिम चयन परिणाम आधिकारिक पोर्टल से डाउनलोड करें।',
        summaryEn: 'View and download official UPSC declared written results, marksheets, and final merit recommendation PDFs.',
      },
      {
        id: 'result-uppsc-state-declared-2026',
        state: 'Uttar Pradesh',
        jobScope: 'State Govt',
        updateType: 'result',
        category: 'State PSC / UP',
        portalName: 'uppsc.up.nic.in',
        organization: 'Uttar Pradesh Public Service Commission (UPPSC)',
        postName: 'UPPSC PCS, RO/ARO, LT Grade & GIC Lecturer Results',
        titleHi: 'UPPSC घोषित परिणाम — PCS, RO/ARO, LT ग्रेड एवं प्रवक्ता चयन सूची',
        titleEn: 'UPPSC Results Announced — PCS, RO/ARO, LT Grade & Lecturer Merit Lists',
        vacancies: 'UP State Civil & Education Cadres',
        qualification: 'Graduate / PG / B.Ed',
        selectionProcess: 'Prelims / Mains / Interview Final Merit',
        statusDetailHi: 'UPPSC आधिकारिक परिणाम व अंतिम कटऑफ जारी',
        statusDetailEn: 'UPPSC official selection panels & cutoffs published',
        releaseIso: '2026-11-12',
        startDate: 'OTR Roll Number Result Check',
        lastDate: 'Results Live on UPPSC',
        examDate: 'Exam Cycle Completed',
        resultDate: 'Declared on uppsc.up.nic.in',
        applyUrl: 'https://uppsc.up.nic.in/CandidatePages/Results/View_Results.aspx',
        pdfUrl: 'https://uppsc.up.nic.in/CandidatePages/Results/View_Results.aspx',
        summaryHi: 'UPPSC प्रयागराज के आधिकारिक परिणाम अनुभाग से PCS, RO/ARO, LT ग्रेड व प्रवक्ता परिणाम देखें।',
        summaryEn: 'Access UPPSC Prayagraj declared examination results, final panels, and candidate mark statements.',
      },
      {
        id: 'result-bpsc-tre-merit-2026',
        state: 'Bihar',
        jobScope: 'State Govt',
        updateType: 'result',
        category: 'Teaching & TET',
        portalName: 'bpsc.bih.nic.in',
        organization: 'Bihar Public Service Commission (BPSC Patna)',
        postName: 'BPSC School Teacher (PRT, TGT, PGT) & Headmaster Final Merit List',
        titleHi: 'बिहार BPSC शिक्षक भर्ती (TRE) घोषित परिणाम व जिला आवंटन सूची',
        titleEn: 'Bihar BPSC Teacher Recruitment (TRE) Result Announced & District List',
        vacancies: 'Bihar Govt School Teachers & CCE',
        qualification: 'D.El.Ed / B.Ed / STET / CTET',
        selectionProcess: 'OMR Score Merit + District Allotment',
        statusDetailHi: 'विषयवार व जिलावार शिक्षक परिणाम पीडीएफ उपलब्ध',
        statusDetailEn: 'Subject-wise & district-wise teacher result PDFs live',
        releaseIso: '2026-11-11',
        startDate: 'Roll No. Wise Merit PDF',
        lastDate: 'Scorecard & District List Live',
        examDate: 'BPSC TRE Completed',
        resultDate: 'Declared on bpsc.bih.nic.in',
        applyUrl: 'https://www.bpsc.bih.nic.in/',
        pdfUrl: 'https://www.bpsc.bih.nic.in/',
        summaryHi: 'बिहार लोक सेवा आयोग (BPSC) प्राथमिक, माध्यमिक व उच्च माध्यमिक शिक्षक भर्ती के घोषित परिणाम व अंक देखें।',
        summaryEn: 'Check declared Bihar BPSC School Teacher (TRE) subject-wise results, cutoffs, and district allocation lists.',
      },
      {
        id: 'result-rpsc-ajmer-portal-2026',
        state: 'Rajasthan',
        jobScope: 'State Govt',
        updateType: 'result',
        category: 'Teaching & TET',
        portalName: 'rpsc.rajasthan.gov.in',
        organization: 'Rajasthan Public Service Commission (RPSC Ajmer)',
        postName: 'RPSC 1st Grade Lecturer, 2nd Grade Senior Teacher & RAS Results',
        titleHi: 'राजस्थान RPSC घोषित परिणाम — व्याख्याता, वरिष्ठ अध्यापक व RAS',
        titleEn: 'Rajasthan RPSC Results Announced — Lecturer, Senior Teacher & RAS',
        vacancies: 'Rajasthan State Education & Admin',
        qualification: 'Graduate / PG / B.Ed',
        selectionProcess: 'Written Merit + Eligibility Verification',
        statusDetailHi: 'RPSC परिणाम व काउंसलिंग पात्रता सूची जारी',
        statusDetailEn: 'RPSC merit lists & counselling eligibility PDFs live',
        releaseIso: '2026-11-09',
        startDate: 'Roll No. & Cutoff List',
        lastDate: 'Result Live',
        examDate: 'RPSC Exam Completed',
        resultDate: 'Declared on rpsc.rajasthan.gov.in',
        applyUrl: 'https://rpsc.rajasthan.gov.in/results',
        pdfUrl: 'https://rpsc.rajasthan.gov.in/results',
        summaryHi: 'राजस्थान लोक सेवा आयोग (RPSC Ajmer) द्वारा घोषित स्कूल व्याख्याता, 2nd ग्रेड शिक्षक व RAS परिणाम देखें।',
        summaryEn: 'Download official RPSC Ajmer declared results, category cutoffs, and marksheets.',
      },

      // --- ADMIT CARDS ---
      {
        id: 'admit-cbse-ctet-hallticket-2026',
        state: 'All India (Central)',
        jobScope: 'Central Govt',
        updateType: 'admit_card',
        category: 'Teaching & TET',
        portalName: 'ctet.nic.in',
        organization: 'Central Board of Secondary Education (CBSE)',
        postName: 'CTET Paper I & Paper II — Pre-Admit City Slip & e-Admit Card',
        titleHi: 'CBSE CTET एडमिट कार्ड एवं परीक्षा शहर पर्ची डाउनलोड पोर्टल',
        titleEn: 'CBSE CTET Admit Card & Exam City Intimation Download',
        vacancies: 'All Registered CTET Candidates',
        qualification: 'Valid CTET Registration Number & DOB',
        applicationFee: 'Admit Card Download: Application No. + DOB',
        selectionProcess: 'Download e-Admit Card 2 Days Before Exam',
        statusDetailHi: 'प्री-एडमिट कार्ड परीक्षा शहर व मुख्य एडमिट कार्ड लिंक सक्रिय',
        statusDetailEn: 'Exam City Intimation Slip & Hall Ticket portal live',
        releaseIso: '2026-11-16',
        startDate: 'City Slip & Hall Ticket Active',
        lastDate: 'Till Examination Date',
        examDate: 'CBSE CTET Exam Schedule',
        resultDate: 'Post-Exam Scorecard',
        applyUrl: 'https://ctet.nic.in/',
        pdfUrl: 'https://ctet.nic.in/',
        summaryHi: 'आवेदन संख्या व जन्मतिथि द्वारा CBSE CTET का परीक्षा शहर स्लिप और आधिकारिक e-एडमिट कार्ड डाउनलोड करें।',
        summaryEn: 'Download CBSE CTET Exam City Intimation Slip and official e-Admit Card using Application Number and DOB.',
      },
      {
        id: 'admit-ssc-hallticket-status-2026',
        state: 'All India (Central)',
        jobScope: 'Central Govt',
        updateType: 'admit_card',
        category: 'Central Govt',
        portalName: 'ssc.gov.in',
        organization: 'Staff Selection Commission (Govt. of India)',
        postName: 'SSC CGL, CHSL, GD, MTS & CPO Admit Card / Application Status',
        titleHi: 'SSC एडमिट कार्ड व परीक्षा शहर पोर्टल — CGL, CHSL, GD, MTS',
        titleEn: 'SSC Admit Card & Application Status — CGL, CHSL, GD & MTS',
        vacancies: 'All SSC CBT Regions (CR, NR, ER, WR, SR)',
        qualification: 'SSC OTR Registration ID + Password / DOB',
        selectionProcess: 'Exam City (10 Days Prior) + Admit Card (4 Days Prior)',
        statusDetailHi: 'सभी क्षेत्रीय SSC एडमिट कार्ड एकीकृत पोर्टल पर उपलब्ध',
        statusDetailEn: 'Unified SSC CBT Admit Card & City Status active',
        releaseIso: '2026-11-15',
        startDate: 'OTR Candidate Login',
        lastDate: 'Active Until Exam Shift',
        examDate: 'CBT Tier-I & Tier-II',
        resultDate: 'Post-Exam on ssc.gov.in',
        applyUrl: 'https://ssc.gov.in/for-candidates/admit-card',
        pdfUrl: 'https://ssc.gov.in/for-candidates/admit-card',
        summaryHi: 'SSC की आधिकारिक वेबसाइट पर OTR लॉगिन द्वारा अपने परीक्षा केंद्र, शहर और एडमिट कार्ड डाउनलोड करें।',
        summaryEn: 'Log in via SSC OTR portal to check exam city status and download regional CBT e-Admit Cards.',
      },
      {
        id: 'admit-upsc-eadmit-portal-2026',
        state: 'All India (Central)',
        jobScope: 'Central Govt',
        updateType: 'admit_card',
        category: 'Central Govt',
        portalName: 'upsconline.nic.in',
        organization: 'Union Public Service Commission (UPSC)',
        postName: 'UPSC Civil Services, CDS, NDA & Engineering Services e-Admit Card',
        titleHi: 'UPSC e-एडमिट कार्ड डाउनलोड पोर्टल (CSE, NDA, CDS, CAPF)',
        titleEn: 'UPSC Official e-Admit Card Download Portal',
        vacancies: 'All UPSC Active Examinations',
        qualification: 'Registration ID / Roll Number + DOB',
        selectionProcess: 'Download e-Admit Card + Photo ID Required',
        statusDetailHi: 'आधिकारिक UPSC e-प्रवेश पत्र डाउनलोड सक्रिय',
        statusDetailEn: 'UPSC e-Admit Card official download link active',
        releaseIso: '2026-11-14',
        startDate: 'Available 3 Weeks Before Exam',
        lastDate: 'Up to Exam Date',
        examDate: 'Per UPSC Calendar',
        resultDate: 'upsc.gov.in',
        applyUrl: 'https://upsconline.nic.in/eadmitcard/',
        pdfUrl: 'https://upsconline.nic.in/eadmitcard/',
        summaryHi: 'UPSC की सभी सक्रिय परीक्षाओं के आधिकारिक e-एडमिट कार्ड व परीक्षा केंद्र निर्देश डाउनलोड करें।',
        summaryEn: 'Download official UPSC e-Admit Cards and examination venue instructions via Registration ID or Roll Number.',
      },
      {
        id: 'admit-uppsc-hallticket-2026',
        state: 'Uttar Pradesh',
        jobScope: 'State Govt',
        updateType: 'admit_card',
        category: 'State PSC / UP',
        portalName: 'uppsc.up.nic.in',
        organization: 'Uttar Pradesh Public Service Commission (UPPSC)',
        postName: 'UPPSC PCS, RO/ARO, LT Grade & Staff Nurse Admit Card',
        titleHi: 'UPPSC आधिकारिक एडमिट कार्ड डाउनलोड — OTR व रजिस्ट्रेशन नंबर से',
        titleEn: 'UPPSC Admit Card Download — PCS, RO/ARO, LT Grade & Lecturer',
        vacancies: 'All UPPSC Registered Candidates',
        qualification: 'UPPSC OTR Number / Registration ID',
        selectionProcess: 'Download Admit Card via OTR Candidate Dashboard',
        statusDetailHi: 'UPPSC परीक्षा प्रवेश पत्र पोर्टल सक्रिय',
        statusDetailEn: 'UPPSC Candidate Admit Card Portal live',
        releaseIso: '2026-11-13',
        startDate: '7–10 Days Prior to Exam',
        lastDate: 'Till Examination Day',
        examDate: 'UPPSC Scheduled Exam',
        resultDate: 'uppsc.up.nic.in Results',
        applyUrl: 'https://uppsc.up.nic.in/CandidatePages/AdmitCard/AdmitCard.aspx',
        pdfUrl: 'https://uppsc.up.nic.in/CandidatePages/AdmitCard/AdmitCard.aspx',
        summaryHi: 'UPPSC के उम्मीदवार OTR नंबर एवं जन्मतिथि से अपना आधिकारिक परीक्षा प्रवेश पत्र डाउनलोड करें।',
        summaryEn: 'Download UPPSC official examination admit cards using OTR Number and Date of Birth.',
      },
      {
        id: 'admit-dsssb-eadmit-2026',
        state: 'Delhi',
        jobScope: 'State Govt',
        updateType: 'admit_card',
        category: 'Teaching & TET',
        portalName: 'dsssbonline.nic.in',
        organization: 'DSSSB (Govt. of NCT of Delhi)',
        postName: 'DSSSB PRT, TGT, PGT & Skill Test / Tier-II e-Admit Card',
        titleHi: 'दिल्ली DSSSB e-एडमिट कार्ड — PRT, TGT, PGT एवं स्किल टेस्ट',
        titleEn: 'DSSSB Delhi e-Admit Card Portal — PRT, TGT, PGT & Skill Tests',
        vacancies: 'Post-Code Wise Delhi Govt Cadres',
        qualification: 'DSSSB Application No. & DOB',
        selectionProcess: 'CBT & Skill-Test Call Letter Download',
        statusDetailHi: 'DSSSB ऑनलाइन प्रवेश पत्र लिंक सक्रिय',
        statusDetailEn: 'DSSSB OARS Candidate Admit Card Link live',
        releaseIso: '2026-11-12',
        startDate: 'Active Before CBT Shift',
        lastDate: 'Up to Exam Date',
        examDate: 'Delhi CBT / Skill Test Centers',
        resultDate: 'dsssb.delhi.gov.in',
        applyUrl: 'https://dsssbonline.nic.in/',
        pdfUrl: 'https://dsssb.delhi.gov.in/',
        summaryHi: 'DSSSB के सक्रिय पोस्ट कोड की लिखित परीक्षा और स्किल टेस्ट के लिए e-एडमिट कार्ड डाउनलोड करें।',
        summaryEn: 'Generate DSSSB e-Admit Cards for active CBT Tier examinations and skill tests via dsssbonline.nic.in.',
      },
      {
        id: 'admit-bpsc-bihar-tre-2026',
        state: 'Bihar',
        jobScope: 'State Govt',
        updateType: 'admit_card',
        category: 'Teaching & TET',
        portalName: 'onlinebpsc.bihar.gov.in',
        organization: 'Bihar Public Service Commission (BPSC Patna)',
        postName: 'BPSC School Teacher (TRE) & Bihar CCE e-Admit Card Dashboard',
        titleHi: 'बिहार BPSC एडमिट कार्ड लॉगिन — शिक्षक भर्ती व राज्य परीक्षा',
        titleEn: 'Bihar BPSC e-Admit Card Login — School Teacher (TRE) & CCE',
        vacancies: 'All BPSC Applied Candidates',
        qualification: 'BPSC Username & Password',
        selectionProcess: 'Photo Upload + Centre Code e-Admit Card',
        statusDetailHi: 'BPSC डैशबोर्ड पर प्रवेश पत्र व परीक्षा केंद्र कोड उपलब्ध',
        statusDetailEn: 'BPSC Candidate Dashboard Admit Card & Centre Code live',
        releaseIso: '2026-11-11',
        startDate: 'Candidate Dashboard Active',
        lastDate: 'Till Exam Date',
        examDate: 'Bihar District Exam Centers',
        resultDate: 'bpsc.bih.nic.in',
        applyUrl: 'https://onlinebpsc.bihar.gov.in/',
        pdfUrl: 'https://www.bpsc.bih.nic.in/',
        summaryHi: 'BPSC उम्मीदवार डैशबोर्ड पर लॉगिन कर परीक्षा केंद्र कोड एवं e-एडमिट कार्ड डाउनलोड करें।',
        summaryEn: 'Sign in to BPSC Bihar dashboard to upload passport photo and download your official e-Admit Card.',
      },

      // --- OTHER VACANCIES, ANSWER KEYS & EXAM CALENDARS ---
      {
        id: 'other-ssc-calendar-answerkey-2026',
        state: 'All India (Central)',
        jobScope: 'Central Govt',
        updateType: 'other_vacancy',
        category: 'Central Govt',
        portalName: 'ssc.gov.in',
        organization: 'Staff Selection Commission (Govt. of India)',
        postName: 'SSC Official Answer Keys, Objection Tracker & Exam Calendar',
        titleHi: 'SSC उत्तर कुंजी एवं वार्षिक भर्ती कैलेंडर (अन्य विभागीय अपडेट्स)',
        titleEn: 'SSC Answer Keys, Response Sheet & Official Exam Calendar',
        vacancies: 'All SSC CBT Papers & Annual Schedule',
        qualification: 'All Central Govt Exam Aspirants',
        applicationFee: 'Objection Fee: ₹100 per question (If Challenged)',
        selectionProcess: 'Provisional Key -> Final Key -> Scorecard',
        statusDetailHi: 'आधिकारिक उत्तर कुंजी व आगामी परीक्षा कैलेंडर जारी',
        statusDetailEn: 'Official Answer Key challenge & Annual Calendar live',
        releaseIso: '2026-11-14',
        startDate: 'Open for Registered Candidates',
        lastDate: 'Per Notice Window',
        examDate: 'Annual 2026–2027 Schedule',
        resultDate: 'Final Key Before Result',
        applyUrl: 'https://ssc.gov.in/for-candidates/answer-key',
        pdfUrl: 'https://ssc.gov.in/for-candidates/examination-calendar',
        summaryHi: 'SSC परीक्षाओं की अनंतिम/अंतिम उत्तर कुंजी, रिस्पॉन्स शीट व आगामी भर्ती कैलेंडर पीडीएफ देखें।',
        summaryEn: 'Download SSC official exam calendar, tentative/final answer keys, and candidate response sheets.',
      },
      {
        id: 'other-indiapost-gds-2026',
        state: 'All India (Central)',
        jobScope: 'Central Govt',
        updateType: 'other_vacancy',
        category: 'Central Govt',
        portalName: 'indiapostgdsonline.gov.in',
        organization: 'Department of Posts, Ministry of Communications (GoI)',
        postName: 'Gramin Dak Sevak (GDS / BPM / ABPM) & Postal Circle Vacancies',
        titleHi: 'भारतीय डाक (India Post GDS) अन्य केंद्रीय रिक्ति एवं मेरिट पोर्टल',
        titleEn: 'India Post Gramin Dak Sevak (GDS) Special Vacancy & Merit Lists',
        vacancies: '30,000+ All-India Postal Circles',
        qualification: '10th Pass (Mathematics & English + Local Language)',
        applicationFee: 'Gen/OBC: ₹100 | Women/SC/ST/PwD: ₹0',
        ageLimit: '18–40 Years',
        selectionProcess: 'Direct 10th Merit List (No Written Exam)',
        statusDetailHi: 'बिना लिखित परीक्षा 10वीं मेरिट आधारित डाक सेवक भर्ती व सूची',
        statusDetailEn: 'Direct 10th-merit GDS recruitment circles & merit lists',
        releaseIso: '2026-11-10',
        startDate: 'Circle-Wise Engagement Active',
        lastDate: 'Check Circle Notice',
        examDate: 'No Exam (10th Merit Basis)',
        resultDate: 'Circle-Wise Shortlists Live',
        applyUrl: 'https://indiapostgdsonline.gov.in/',
        pdfUrl: 'https://indiapostgdsonline.gov.in/',
        summaryHi: 'भारतीय डाक विभाग में ग्रामीण डाक सेवक (BPM/ABPM) की अखिल भारतीय मेरिट आधारित रिक्तियां व चयन सूची देखें।',
        summaryEn: 'Check All-India India Post Gramin Dak Sevak (GDS) circle-wise vacancies, application steps, and merit shortlists.',
      },
      {
        id: 'other-rrb-railways-portal-2026',
        state: 'All India (Central)',
        jobScope: 'Central Govt',
        updateType: 'other_vacancy',
        category: 'Central Govt',
        portalName: 'rrbapply.gov.in',
        organization: 'Railway Recruitment Boards (Ministry of Railways, GoI)',
        postName: 'RRB NTPC, ALP, Technician, JE, RPF & Railway Apprentice Notices',
        titleHi: 'भारतीय रेलवे RRB एकीकृत भर्ती, उत्तर कुंजी एवं अप्रेंटिस पोर्टल',
        titleEn: 'Indian Railways RRB Centralized Vacancy, Answer Key & Apprentice Desk',
        vacancies: 'Multiple CEN Railway Notifications',
        qualification: '10th / ITI / Diploma / Graduate',
        applicationFee: 'Gen/OBC: ₹500 (₹400 Refundable) | SC/ST/Female: ₹250 (Full Refund)',
        ageLimit: '18–33 / 36 Years (CEN-wise)',
        selectionProcess: 'CBT-1 -> CBT-2 -> CBAT/Skill Test -> DV & Medical',
        statusDetailHi: 'रेलवे CEN भर्ती, संशोधन विंडो व अप्रेंटिस परिपत्र सक्रिय',
        statusDetailEn: 'Centralized RRB CEN vacancies, modification & apprentice portal',
        releaseIso: '2026-11-08',
        startDate: 'OTR Active on rrbapply.gov.in',
        lastDate: 'CEN-Wise Closing Dates',
        examDate: 'RRB CBT Schedule',
        resultDate: 'Regional RRB Websites',
        applyUrl: 'https://www.rrbapply.gov.in/',
        pdfUrl: 'https://indianrailways.gov.in/railwayboard/',
        summaryHi: 'रेलवे भर्ती बोर्ड (RRB) की NTPC, ALP, टेक्नीशियन, RPF व अप्रेंटिस रिक्तियों तथा उत्तर कुंजी की आधिकारिक जानकारी।',
        summaryEn: 'Access centralized RRB recruitment portal for NTPC, ALP, Technician, RPF, and Railway Apprentice notices.',
      },
      {
        id: 'other-uppsc-calendar-key-2026',
        state: 'Uttar Pradesh',
        jobScope: 'State Govt',
        updateType: 'other_vacancy',
        category: 'State PSC / UP',
        portalName: 'uppsc.up.nic.in',
        organization: 'Uttar Pradesh Public Service Commission (UPPSC)',
        postName: 'UPPSC Examination Calendar, Answer Keys & Departmental Notices',
        titleHi: 'UPPSC वार्षिक परीक्षा कैलेंडर, उत्तर कुंजी व विभागीय रिक्तियां',
        titleEn: 'UPPSC Annual Exam Calendar, Answer Keys & Other Vacancies',
        vacancies: 'UP State Calendar & Special Posts',
        qualification: 'UP State Graduates / Diploma / Technical',
        applicationFee: 'As per Specific Departmental Notice',
        selectionProcess: 'Official Key Challenge & Calendar Schedule',
        statusDetailHi: 'UPPSC परीक्षा कैलेंडर व अनंतिम उत्तर कुंजी पीडीएफ उपलब्ध',
        statusDetailEn: 'UPPSC Exam Calendar & Provisional Answer Keys published',
        releaseIso: '2026-11-07',
        startDate: 'Open for Objection / Schedule',
        lastDate: 'Calendar Live',
        examDate: '2026–2027 UPPSC Schedule',
        resultDate: 'uppsc.up.nic.in',
        applyUrl: 'https://uppsc.up.nic.in/PublicPages/Examinations_Details.aspx?ID=EC',
        pdfUrl: 'https://uppsc.up.nic.in/CandidatePages/Status/ViewAnswerKey.aspx',
        summaryHi: 'उत्तर प्रदेश लोक सेवा आयोग का वार्षिक परीक्षा कैलेंडर, सभी परीक्षाओं की उत्तर कुंजी व विशेष विभागीय भर्तियां देखें।',
        summaryEn: 'View UPPSC annual examination calendar, official answer keys, and direct departmental vacancy notices.',
      },
      {
        id: 'other-ncs-apprentice-vacancy-2026',
        state: 'All India (Central)',
        jobScope: 'Central Govt',
        updateType: 'other_vacancy',
        category: 'Central Govt',
        portalName: 'ncs.gov.in',
        organization: 'Ministry of Labour & Employment / MSDE (Govt. of India)',
        postName: 'National Career Service (NCS) Govt / PSU / Contractual & Apprentice Jobs',
        titleHi: 'NCS भारत सरकार — संविदा, PSU, अप्रेंटिस एवं अन्य सरकारी रिक्तियां',
        titleEn: 'National Career Service (GoI) — PSU, Contractual & Other Govt Vacancies',
        vacancies: '50,000+ Verified Govt & PSU Openings',
        qualification: '8th / 10th / 12th / ITI / Graduate / B.Ed',
        applicationFee: '₹0 (Free Govt Registration)',
        ageLimit: '18–45 Years (Role Specific)',
        selectionProcess: 'Direct Govt Portal Application / Skill Test / Interview',
        statusDetailHi: 'केंद्रीय व राज्य संविदा/PSU व अप्रेंटिस पोर्टल सक्रिय',
        statusDetailEn: 'Verified GoI contractual, PSU & apprenticeship openings live',
        releaseIso: '2026-11-06',
        startDate: 'Rolling Recruitment Portal',
        lastDate: 'Vacancy-Wise Closing Date',
        examDate: 'Interview / Skill / Written',
        resultDate: 'Portal Employer Updates',
        applyUrl: 'https://www.ncs.gov.in/',
        pdfUrl: 'https://www.apprenticeshipindia.gov.in/',
        summaryHi: 'भारत सरकार के नेशनल करियर सर्विस व अप्रेंटिस पोर्टल पर PSU, संविदा शिक्षक और अन्य सरकारी रिक्तियां खोजें।',
        summaryEn: 'Browse verified PSU, contractual, and government apprenticeship openings on official GoI NCS & Apprenticeship portals.',
      },
      // Central & UP core application portals
      {
        id: 'portal-uppsc-notifications-2026',
        state: 'Uttar Pradesh',
        updateType: 'application',
        category: 'State PSC / UP',
        portalName: 'uppsc.up.nic.in',
        organization: 'Uttar Pradesh Public Service Commission (UPPSC)',
        postName: 'LT Grade Assistant Teacher, GIC Lecturer & PCS Cadres',
        titleHi: 'UPPSC सक्रिय भर्ती अधिसूचनाएं — LT ग्रेड, GIC प्रवक्ता एवं राज्य सेवा (OTR)',
        titleEn: 'UPPSC Active Recruitment Notifications — LT Grade, GIC Lecturer & PCS (OTR)',
        vacancies: '7,466+ Posts (State OTR)',
        qualification: 'Graduate / Post Graduate / B.Ed',
        applicationFee: 'Gen/OBC/EWS: ₹125 | SC/ST: ₹65 | PwD: ₹25',
        ageLimit: '21–40 Years (UP Age Relaxation Applies)',
        selectionProcess: 'OTR -> Prelims -> Mains / Document Verification',
        releaseIso: '2026-11-10',
        startDate: '01 Nov 2026 (OTR Active)',
        lastDate: '30 Nov 2026',
        lastDateIso: '2026-11-30',
        examDate: 'Feb 2027 (UPPSC Calendar)',
        resultDate: 'Results Tab on uppsc.up.nic.in',
        applyUrl: 'https://uppsc.up.nic.in/CandidatePages/Notifications.aspx',
        pdfUrl: 'https://uppsc.up.nic.in/PublicPages/Examinations_Details.aspx?ID=EC',
        summaryHi: 'UPPSC की नवीनतम भर्तियों (LT ग्रेड शिक्षक, प्रवक्ता, समीक्षा अधिकारी) की आधिकारिक अधिसूचना व OTR आवेदन लिंक।',
        summaryEn: 'View active UPPSC advertisements, annual exam calendar, official PDFs, and OTR online application portal.',
      },
      {
        id: 'portal-ssc-recruitment-2026',
        state: 'All India (Central)',
        jobScope: 'Central Govt',
        category: 'Central Govt',
        portalName: 'ssc.gov.in',
        organization: 'Staff Selection Commission (Govt. of India)',
        postName: 'CGL Group B/C, CHSL (10+2), MTS & Constable GD Posts',
        titleHi: 'SSC केंद्रीय सरकारी भर्ती पोर्टल — CGL, CHSL, MTS एवं चयन पद',
        titleEn: 'SSC Central Government Recruitment Portal — CGL, CHSL, MTS & Selection Posts',
        vacancies: '17,727+ Central Posts',
        qualification: '10th / 12th / Bachelor Degree',
        releaseIso: '2026-11-05',
        startDate: '05 Nov 2026',
        lastDate: '05 Dec 2026',
        lastDateIso: '2026-12-05',
        examDate: 'Jan–Feb 2027 (CBT)',
        resultDate: 'SSC Result Declaration Portal',
        applyUrl: 'https://ssc.gov.in/',
        pdfUrl: 'https://ssc.gov.in/for-candidates/latest-notifications',
        summaryHi: 'कर्मचारी चयन आयोग (SSC) के आधिकारिक पोर्टल पर लाइव भर्ती अधिसूचना, OTR पंजीकरण, परीक्षा तिथि व परिणाम देखें।',
        summaryEn: 'Open Staff Selection Commission official recruitment portal for latest notices, OTR registration, and calendar.',
      },
      {
        id: 'portal-updeled-uptet-2026',
        state: 'Uttar Pradesh',
        category: 'Teaching & TET',
        portalName: 'updeled.gov.in',
        organization: 'Examination Regulatory Authority, Prayagraj (Uttar Pradesh)',
        postName: 'UPTET Paper 1 (PRT), Paper 2 (Upper Primary) & Junior Aided',
        titleHi: 'UPTET एवं UP जूनियर एडेड शिक्षक चयन परीक्षा (UPDELED आधिकारिक पोर्टल)',
        titleEn: 'UPTET & UP Junior Aided Selection Exam (Official UPDELED Portal)',
        vacancies: 'State Teacher Eligibility & Aided Posts',
        qualification: 'D.El.Ed / B.T.C / B.Ed',
        releaseIso: '2026-10-15',
        startDate: '18 Nov 2026 (Upcoming)',
        lastDate: '12 Dec 2026',
        lastDateIso: '2026-12-12',
        examDate: 'Jan 2027 (UPDELED)',
        resultDate: 'updeled.gov.in Results',
        applyUrl: 'https://updeled.gov.in/DefaultTET.aspx',
        pdfUrl: 'https://updeled.gov.in/DefaultJASE.aspx',
        summaryHi: 'उत्तर प्रदेश शिक्षक पात्रता परीक्षा (UPTET) और जूनियर एडेड चयन परीक्षा के आधिकारिक विज्ञापन व आवेदन लिंक देखें।',
        summaryEn: 'Access official UPTET and UP Junior Aided Selection notices and registration portal on UPDELED.',
      },
      {
        id: 'portal-nvs-recruitment-2026',
        state: 'All India (Central)',
        jobScope: 'Central Govt',
        category: 'Teaching & TET',
        portalName: 'navodaya.gov.in',
        organization: 'Navodaya Vidyalaya Samiti (MoE, Govt. of India)',
        postName: 'NVS TGT, PGT, PRT & Non-Teaching Cadre Posts',
        titleHi: 'NVS नवोदय विद्यालय समिति — TGT, PGT एवं गैर-शैक्षणिक भर्ती',
        titleEn: 'NVS Navodaya Vidyalaya Samiti — TGT, PGT & Non-Teaching Recruitment',
        vacancies: '1,377+ Central Cadre Posts',
        qualification: 'Graduate / PG / B.Ed / CTET',
        releaseIso: '2026-11-12',
        startDate: '12 Nov 2026',
        lastDate: '22 Nov 2026',
        lastDateIso: '2026-11-22',
        examDate: 'Jan 2027 (CBT)',
        resultDate: 'Feb 2027 (Expected)',
        applyUrl: 'https://navodaya.gov.in/nvs/en/Recruitment/Notification-Vacancies/',
        pdfUrl: 'https://navodaya.gov.in/nvs/en/Recruitment/Notification-Vacancies/',
        summaryHi: 'नवोदय विद्यालय समिति (NVS) की आधिकारिक भर्ती अधिसूचनाएं व ऑनलाइन आवेदन पोर्टल।',
        summaryEn: 'Official Navodaya Vidyalaya Samiti teaching & non-teaching recruitment notifications and application portal.',
      },
      // Bihar
      {
        id: 'state-bihar-bpsc-tre-2026',
        state: 'Bihar',
        category: 'Teaching & TET',
        portalName: 'bpsc.bih.nic.in',
        organization: 'Bihar Public Service Commission (BPSC Patna)',
        postName: 'Bihar School Teacher (PRT, TGT, PGT — TRE-4) & Head Teacher',
        titleHi: 'बिहार BPSC शिक्षक भर्ती (TRE-4) एवं राज्य सिविल सेवा — आधिकारिक पोर्टल',
        titleEn: 'Bihar BPSC School Teacher Recruitment (TRE-4) & Civil Services',
        vacancies: '87,774+ State Teacher Posts',
        qualification: 'D.El.Ed / B.Ed / STET / CTET / Graduate',
        releaseIso: '2026-11-14',
        startDate: '14 Nov 2026',
        lastDate: '25 Nov 2026',
        lastDateIso: '2026-11-25',
        examDate: 'Dec 2026 (OMR Exam)',
        resultDate: 'Jan 2027 (bpsc.bih.nic.in)',
        applyUrl: 'https://onlinebpsc.bihar.gov.in/',
        pdfUrl: 'https://www.bpsc.bih.nic.in/',
        summaryHi: 'बिहार लोक सेवा आयोग (BPSC) प्राथमिक, माध्यमिक एवं उच्च माध्यमिक शिक्षक भर्ती की नवीनतम अधिसूचनाएं।',
        summaryEn: 'Latest Bihar Public Service Commission Teacher Recruitment (TRE) & state civil service circulars.',
      },
      // Rajasthan
      {
        id: 'state-rajasthan-rpsc-rssb-2026',
        state: 'Rajasthan',
        category: 'Teaching & TET',
        portalName: 'rpsc.rajasthan.gov.in',
        organization: 'RPSC Ajmer & Rajasthan Staff Selection Board (RSSB)',
        postName: '1st Grade Lecturer, 2nd Grade Senior Teacher & REET Mains (Level 1 & 2)',
        titleHi: 'राजस्थान RPSC / RSSB — 1st/2nd ग्रेड शिक्षक, REET एवं राज्य भर्ती',
        titleEn: 'Rajasthan RPSC & RSSB — School Lecturer, Senior Teacher & REET',
        vacancies: '12,500+ State Posts',
        qualification: 'Graduate / Post Graduate / B.Ed / REET',
        releaseIso: '2026-11-11',
        startDate: '11 Nov 2026',
        lastDate: '10 Dec 2026',
        lastDateIso: '2026-12-10',
        examDate: 'Feb 2027 (RPSC Calendar)',
        resultDate: 'Apr 2027 (rpsc.rajasthan.gov.in)',
        applyUrl: 'https://sso.rajasthan.gov.in/',
        pdfUrl: 'https://rpsc.rajasthan.gov.in/advertisements',
        summaryHi: 'राजस्थान लोक सेवा आयोग (RPSC) व कर्मचारी चयन बोर्ड (RSSB) की स्कूल व्याख्याता, वरिष्ठ अध्यापक व CET भर्तियां।',
        summaryEn: 'Official RPSC and RSSB Rajasthan teacher, lecturer, and state cadre recruitment notices via SSO portal.',
      },
      // Madhya Pradesh
      {
        id: 'state-mp-mpesb-mppsc-2026',
        state: 'Madhya Pradesh',
        category: 'Teaching & TET',
        portalName: 'esb.mp.gov.in',
        organization: 'MP Employees Selection Board (MPESB Bhopal)',
        postName: 'MPTET Primary Teacher (Varg 3), Middle (Varg 2) & High School (Varg 1)',
        titleHi: 'मध्य प्रदेश MPESB — प्राथमिक / माध्यमिक शिक्षक पात्रता (MPTET) एवं भर्ती',
        titleEn: 'Madhya Pradesh MPESB — MPTET Varg 1/2/3 & State Selection Tests',
        vacancies: '18,527+ MP State Posts',
        qualification: 'D.El.Ed / B.Ed / Graduate / PG',
        releaseIso: '2026-11-08',
        startDate: '08 Nov 2026',
        lastDate: '21 Nov 2026',
        lastDateIso: '2026-11-21',
        examDate: '28 Dec 2026',
        resultDate: 'Feb 2027 (esb.mp.gov.in)',
        applyUrl: 'https://esb.mp.gov.in/e_default.html',
        pdfUrl: 'https://esb.mp.gov.in/Rulebooks/rulebook_main.htm',
        summaryHi: 'मध्य प्रदेश कर्मचारी चयन मंडल (MPESB) की वर्ग 1, 2, 3 शिक्षक भर्ती एवं पुलिस आरक्षक अधिसूचनाएं।',
        summaryEn: 'Madhya Pradesh ESB official rulebooks, MPTET Teacher Selection Tests, and state recruitment portal.',
      },
      // Haryana
      {
        id: 'state-haryana-hssc-hpsc-2026',
        state: 'Haryana',
        category: 'Teaching & TET',
        portalName: 'hssc.gov.in',
        organization: 'Haryana Staff Selection Commission (HSSC) & HPSC Panchkula',
        postName: 'Haryana PGT, TGT, JBT/PRT Teachers & CET Group C/D Posts',
        titleHi: 'हरियाणा HSSC / HPSC — PGT, TGT शिक्षक, HTET एवं CET राज्य भर्ती',
        titleEn: 'Haryana HSSC & HPSC — PGT / TGT Teachers, HTET & Group C Recruitment',
        vacancies: '7,471+ State Posts',
        qualification: 'HTET / B.Ed / D.El.Ed / CET Haryana',
        releaseIso: '2026-11-07',
        startDate: '07 Nov 2026',
        lastDate: '28 Nov 2026',
        lastDateIso: '2026-11-28',
        examDate: 'Jan 2027',
        resultDate: 'Mar 2027 (hssc.gov.in)',
        applyUrl: 'https://hssc.gov.in/',
        pdfUrl: 'https://hpsc.gov.in/en-us/Instructions',
        summaryHi: 'हरियाणा HSSC व HPSC की PGT/TGT शिक्षक भर्ती, HTET एवं ग्रुप C राज्य सरकारी नौकरी अपडेट।',
        summaryEn: 'Official Haryana HSSC and HPSC recruitment advertisements for teachers, HTET, and state services.',
      },
      // Uttarakhand
      {
        id: 'state-uttarakhand-ukpsc-uksssc-2026',
        state: 'Uttarakhand',
        category: 'Teaching & TET',
        portalName: 'psc.uk.gov.in',
        organization: 'UKPSC Haridwar & UKSSSC Dehradun',
        postName: 'Uttarakhand LT Assistant Teacher, Lecturer & Police Constable',
        titleHi: 'उत्तराखंड UKPSC / UKSSSC — सहायक अध्यापक (LT), प्रवक्ता एवं पुलिस भर्ती',
        titleEn: 'Uttarakhand UKPSC & UKSSSC — LT Assistant Teacher, Lecturer & Police',
        vacancies: '2,150+ State Posts',
        qualification: 'B.Ed / UTET / Graduate / 12th',
        releaseIso: '2026-11-06',
        startDate: '06 Nov 2026',
        lastDate: '26 Nov 2026',
        lastDateIso: '2026-11-26',
        examDate: 'Jan 2027',
        resultDate: 'psc.uk.gov.in Results',
        applyUrl: 'https://psc.uk.gov.in/',
        pdfUrl: 'https://sssc.uk.gov.in/',
        summaryHi: 'उत्तराखंड लोक सेवा आयोग व अधीनस्थ सेवा चयन आयोग की शिक्षक (LT/प्रवक्ता) एवं राज्य भर्तियां।',
        summaryEn: 'Official Uttarakhand UKPSC and UKSSSC notices for Assistant Teacher (LT), Lecturer, and Police cadres.',
      },
      // Jharkhand
      {
        id: 'state-jharkhand-jssc-2026',
        state: 'Jharkhand',
        category: 'Teaching & TET',
        portalName: 'jssc.nic.in',
        organization: 'Jharkhand Staff Selection Commission (JSSC Ranchi)',
        postName: 'Jharkhand Trained Primary Teacher (Sahayak Acharya) & PGT',
        titleHi: 'झारखंड JSSC — सहायक आचार्य (PRT/TGT), PGT एवं राज्य कर्मचारी भर्ती',
        titleEn: 'Jharkhand JSSC — Sahayak Acharya Primary/TGT Teacher & JPSC Notices',
        vacancies: '26,001+ Teacher Posts',
        qualification: 'JTET / D.El.Ed / B.Ed / Graduate',
        releaseIso: '2026-11-04',
        startDate: '04 Nov 2026',
        lastDate: '04 Dec 2026',
        lastDateIso: '2026-12-04',
        examDate: 'Jan 2027 (CBT)',
        resultDate: 'jssc.nic.in',
        applyUrl: 'https://jssc.nic.in/',
        pdfUrl: 'https://jssc.nic.in/notices/advertisements',
        summaryHi: 'झारखंड कर्मचारी चयन आयोग (JSSC) की सहायक आचार्य व माध्यमिक शिक्षक भर्ती अधिसूचनाएं।',
        summaryEn: 'Jharkhand Staff Selection Commission official teacher recruitment and state examinations.',
      },
      // Maharashtra
      {
        id: 'state-maharashtra-mpsc-2026',
        state: 'Maharashtra',
        category: 'State PSC / UP',
        portalName: 'mpsc.gov.in',
        organization: 'Maharashtra Public Service Commission & MahaTET / TAIT',
        postName: 'Maharashtra State Services, Group B/C & Pavitra Portal Shikshak Bharati',
        titleHi: 'महाराष्ट्र MPSC एवं महाटीईटी / पवित्र पोर्टल शिक्षक भर्ती 2026',
        titleEn: 'Maharashtra MPSC Combined Services & MahaTET / Pavitra Shikshak Bharti',
        vacancies: '21,678+ State Posts',
        qualification: 'MahaTET / TAIT / D.Ed / B.Ed / Graduate',
        releaseIso: '2026-11-13',
        startDate: '13 Nov 2026',
        lastDate: '03 Dec 2026',
        lastDateIso: '2026-12-03',
        examDate: 'Feb 2027',
        resultDate: 'mpsc.gov.in Results',
        applyUrl: 'https://mpsconline.gov.in/',
        pdfUrl: 'https://mpsc.gov.in/adv_notification',
        summaryHi: 'महाराष्ट्र लोक सेवा आयोग व राज्य शिक्षक भर्ती (पवित्र पोर्टल / MahaTET) के आधिकारिक विज्ञापन।',
        summaryEn: 'Maharashtra PSC active advertisements, syllabus PDFs, and state teacher recruitment portal.',
      },
      // Gujarat
      {
        id: 'state-gujarat-gpsc-gsssb-2026',
        state: 'Gujarat',
        category: 'State PSC / UP',
        portalName: 'gpsc.gujarat.gov.in',
        organization: 'Gujarat Public Service Commission (GPSC) & GSSSB',
        postName: 'Vidyasahayak (TET 1 & 2), TAT Secondary/HS Teacher & GPSC Class 1-2',
        titleHi: 'गुजरात GPSC / OJAS — विद्यासहायक (TET), TAT शिक्षक एवं राज्य भर्ती',
        titleEn: 'Gujarat GPSC, GSSSB & Vidyasahayak (TET/TAT) Recruitment via OJAS',
        vacancies: '13,852+ State Posts',
        qualification: 'Gujarat TET / TAT / B.Ed / Graduate',
        releaseIso: '2026-11-09',
        startDate: '09 Nov 2026',
        lastDate: '24 Nov 2026',
        lastDateIso: '2026-11-24',
        examDate: 'Jan 2027',
        resultDate: 'gpsc.gujarat.gov.in',
        applyUrl: 'https://ojas.gujarat.gov.in/',
        pdfUrl: 'https://gpsc.gujarat.gov.in/Advertisements',
        summaryHi: 'गुजरात OJAS पोर्टल व GPSC द्वारा विद्यासहायक (TET/TAT) व राज्य सेवा भर्ती विज्ञापन।',
        summaryEn: 'Official Gujarat GPSC, GSSSB, and Vidyasahayak recruitment advertisements via OJAS.',
      },
      // Punjab
      {
        id: 'state-punjab-sssb-ppsc-2026',
        state: 'Punjab',
        category: 'Teaching & TET',
        portalName: 'sssb.punjab.gov.in',
        organization: 'PSSSB & Education Recruitment Board Punjab',
        postName: 'Punjab ETT Teacher (5994), Master Cadre TGT & PSSSB Clerical',
        titleHi: 'पंजाब PSSSB / ETT एवं मास्टर कैडर शिक्षक भर्ती पोर्टल',
        titleEn: 'Punjab PSSSB, ETT Teacher & Master Cadre Education Recruitment',
        vacancies: '5,994+ State Posts',
        qualification: 'PSTET / ETT / B.Ed / Graduate',
        releaseIso: '2026-11-03',
        startDate: '03 Nov 2026',
        lastDate: '29 Nov 2026',
        lastDateIso: '2026-11-29',
        examDate: 'Jan 2027',
        resultDate: 'sssb.punjab.gov.in',
        applyUrl: 'https://sssb.punjab.gov.in/',
        pdfUrl: 'https://educationrecruitmentboard.com/',
        summaryHi: 'पंजाब अधीनस्थ सेवा चयन बोर्ड व शिक्षा विभाग की ETT/मास्टर कैडर भर्तियां।',
        summaryEn: 'Official Punjab SSSB and Punjab Education Recruitment Board teacher and state job circulars.',
      },
      // Himachal Pradesh
      {
        id: 'state-hp-hppsc-2026',
        state: 'Himachal Pradesh',
        category: 'Teaching & TET',
        portalName: 'hppsc.hp.gov.in',
        organization: 'Himachal Pradesh Public Service Commission (HPPSC Shimla)',
        postName: 'HP PGT Lecturer (School New), TGT Arts/Medical/Non-Medical & HAS',
        titleHi: 'हिमाचल प्रदेश HPPSC — PGT स्कूल प्रवक्ता, TGT एवं राज्य सेवाएं',
        titleEn: 'Himachal Pradesh HPPSC — School Lecturer (PGT), TGT & HAS Recruitment',
        vacancies: '1,820+ State Posts',
        qualification: 'HP TET / B.Ed / Master Degree',
        releaseIso: '2026-11-02',
        startDate: '02 Nov 2026',
        lastDate: '23 Nov 2026',
        lastDateIso: '2026-11-23',
        examDate: 'Jan 2027',
        resultDate: 'hppsc.hp.gov.in',
        applyUrl: 'http://www.hppsc.hp.gov.in/hppsc/',
        pdfUrl: 'http://www.hppsc.hp.gov.in/hppsc/',
        summaryHi: 'हिमाचल प्रदेश लोक सेवा आयोग की स्कूल लेक्चरर, TGT व प्रशासनिक सेवा अधिसूचनाएं।',
        summaryEn: 'Official Himachal Pradesh PSC circulars for School Lecturers, TGTs, and State Services.',
      },
      // Chhattisgarh
      {
        id: 'state-cg-vyapam-cgpsc-2026',
        state: 'Chhattisgarh',
        category: 'Teaching & TET',
        portalName: 'vyapam.cgstate.gov.in',
        organization: 'CG Vyapam (CPEB Raipur) & CGPSC',
        postName: 'Chhattisgarh Assistant Teacher, Teacher & Lecturer (CGTET)',
        titleHi: 'छत्तीसगढ़ CG Vyapam / CGPSC — सहायक शिक्षक, शिक्षक एवं राज्य भर्ती',
        titleEn: 'Chhattisgarh CG Vyapam & CGPSC — Assistant Teacher, Lecturer & State Exams',
        vacancies: '12,489+ State Posts',
        qualification: 'CGTET / D.El.Ed / B.Ed / Graduate',
        releaseIso: '2026-10-30',
        startDate: '01 Nov 2026',
        lastDate: '30 Nov 2026',
        lastDateIso: '2026-11-30',
        examDate: 'Jan 2027',
        resultDate: 'vyapam.cgstate.gov.in',
        applyUrl: 'https://vyapam.cgstate.gov.in/',
        pdfUrl: 'https://psc.cg.gov.in/',
        summaryHi: 'छत्तीसगढ़ व्यावसायिक परीक्षा मंडल (Vyapam) व CGPSC की शिक्षक व राज्य परीक्षा अधिसूचनाएं।',
        summaryEn: 'Chhattisgarh Vyapam and CGPSC official notifications for teachers, CGTET, and state services.',
      },
      // West Bengal
      {
        id: 'state-wb-wbpsc-wbbpe-2026',
        state: 'West Bengal',
        category: 'Teaching & TET',
        portalName: 'psc.wb.gov.in',
        organization: 'West Bengal PSC & WB Board of Primary Education (WBBPE)',
        postName: 'WB Primary Teacher (TET Qualified), WBCS & Clerkship Recruitment',
        titleHi: 'पश्चिम बंगाल WBPSC / WBBPE — प्राथमिक शिक्षक (WBTET) एवं राज्य सेवा',
        titleEn: 'West Bengal WBPSC & WBBPE — Primary Teacher (TET) & State Recruitment',
        vacancies: '11,765+ State Posts',
        qualification: 'WB TET / D.El.Ed / B.Ed / Graduate',
        releaseIso: '2026-11-01',
        startDate: '01 Nov 2026',
        lastDate: '02 Dec 2026',
        lastDateIso: '2026-12-02',
        examDate: 'Feb 2027',
        resultDate: 'psc.wb.gov.in',
        applyUrl: 'https://psc.wb.gov.in/',
        pdfUrl: 'https://wbbpe.wb.gov.in/',
        summaryHi: 'पश्चिम बंगाल प्राथमिक शिक्षा बोर्ड (WBBPE) व WBPSC की नवीनतम सरकारी भर्ती अधिसूचनाएं।',
        summaryEn: 'Official West Bengal PSC and WBBPE Primary TET & state civil service recruitment notifications.',
      },
      // Odisha
      {
        id: 'state-odisha-opsc-ossc-2026',
        state: 'Odisha',
        category: 'Teaching & TET',
        portalName: 'ossc.gov.in',
        organization: 'Odisha Staff Selection Commission (OSSC) & OPSC',
        postName: 'Odisha LTR / Regular High School TGT Teacher, PGT & OAS',
        titleHi: 'ओडिशा OSSC / OPSC — LTR हाई स्कूल शिक्षक (TGT), PGT एवं राज्य भर्ती',
        titleEn: 'Odisha OSSC & OPSC — LTR High School Teacher (TGT), PGT & OAS',
        vacancies: '6,025+ State Posts',
        qualification: 'OSSTET / B.Ed / Graduate / PG',
        releaseIso: '2026-10-28',
        startDate: '28 Oct 2026',
        lastDate: '27 Nov 2026',
        lastDateIso: '2026-11-27',
        examDate: 'Jan 2027',
        resultDate: 'ossc.gov.in',
        applyUrl: 'https://www.ossc.gov.in/',
        pdfUrl: 'https://www.opsc.gov.in/',
        summaryHi: 'ओडिशा OSSC व OPSC की माध्यमिक व उच्च माध्यमिक शिक्षक (TGT/PGT) भर्ती अधिसूचनाएं।',
        summaryEn: 'Odisha Staff Selection Commission & OPSC official teacher and state cadre recruitment advertisements.',
      },
      // Karnataka
      {
        id: 'state-karnataka-kea-kpsc-2026',
        state: 'Karnataka',
        category: 'Teaching & TET',
        portalName: 'kpsc.kar.nic.in',
        organization: 'Karnataka Examination Authority (KEA) & KPSC Bengaluru',
        postName: 'Karnataka GPSTR (Graduate Primary Teacher), HSTR & KAS Posts',
        titleHi: 'कर्नाटक KPSC / KEA — GPSTR प्राथमिक शिक्षक, HSTR एवं राज्य भर्ती',
        titleEn: 'Karnataka KPSC & KEA — GPSTR Primary Teacher, HSTR & State Services',
        vacancies: '15,000+ State Posts',
        qualification: 'KARTET / D.Ed / B.Ed / Graduate',
        releaseIso: '2026-10-27',
        startDate: '01 Nov 2026',
        lastDate: '30 Nov 2026',
        lastDateIso: '2026-11-30',
        examDate: 'Feb 2027',
        resultDate: 'kpsc.kar.nic.in',
        applyUrl: 'https://kpsc.kar.nic.in/',
        pdfUrl: 'https://cetonline.karnataka.gov.in/kea/',
        summaryHi: 'कर्नाटक KEA व KPSC के अंतर्गत GPSTR, HSTR शिक्षक एवं राज्य प्रशासनिक भर्तियां।',
        summaryEn: 'Karnataka PSC & KEA official teacher recruitment (GPSTR/HSTR) and state examination portal.',
      },
      // Tamil Nadu
      {
        id: 'state-tamilnadu-trb-tnpsc-2026',
        state: 'Tamil Nadu',
        category: 'Teaching & TET',
        portalName: 'trb.tn.gov.in',
        organization: 'Teachers Recruitment Board (TRB TN) & TNPSC Chennai',
        postName: 'TN TRB BT Assistant (Graduate Teacher), PG Assistant & TNPSC Group II/IV',
        titleHi: 'तमिलनाडु TRB / TNPSC — BT व PG सहायक शिक्षक, TNTET एवं ग्रुप II/IV',
        titleEn: 'Tamil Nadu TRB & TNPSC — BT/PG Assistant Teachers & State Groups',
        vacancies: '9,465+ State Posts',
        qualification: 'TNTET / B.Ed / Post Graduate',
        releaseIso: '2026-11-05',
        startDate: '05 Nov 2026',
        lastDate: '05 Dec 2026',
        lastDateIso: '2026-12-05',
        examDate: 'Feb 2027',
        resultDate: 'trb.tn.gov.in',
        applyUrl: 'https://trb.tn.gov.in/',
        pdfUrl: 'https://www.tnpsc.gov.in/',
        summaryHi: 'तमिलनाडु शिक्षक भर्ती बोर्ड (TRB) व TNPSC की नवीनतम शिक्षक एवं सरकारी नौकरी अधिसूचनाएं।',
        summaryEn: 'Official Tamil Nadu TRB teacher recruitment and TNPSC Group examinations portal.',
      },
      // Andhra Pradesh
      {
        id: 'state-ap-dsc-appsc-2026',
        state: 'Andhra Pradesh',
        category: 'Teaching & TET',
        portalName: 'cse.ap.gov.in',
        organization: 'AP School Education (Mega DSC) & APPSC Vijayawada',
        postName: 'AP Mega DSC SGT, School Assistant (SA), TGT & PGT Teachers',
        titleHi: 'आंध्र प्रदेश AP Mega DSC एवं APPSC — SGT, SA, TGT/PGT शिक्षक भर्ती',
        titleEn: 'Andhra Pradesh AP Mega DSC & APPSC — SGT, School Assistant & State Posts',
        vacancies: '16,347+ State Posts',
        qualification: 'APTET / D.Ed / B.Ed / Graduate',
        releaseIso: '2026-11-08',
        startDate: '08 Nov 2026',
        lastDate: '07 Dec 2026',
        lastDateIso: '2026-12-07',
        examDate: 'Jan 2027',
        resultDate: 'cse.ap.gov.in',
        applyUrl: 'https://apdsc.apcfss.in/',
        pdfUrl: 'https://psc.ap.gov.in/',
        summaryHi: 'आंध्र प्रदेश मेगा DSC शिक्षक भर्ती व APPSC के आधिकारिक नोटिफिकेशन और आवेदन लिंक।',
        summaryEn: 'Official Andhra Pradesh Mega DSC teacher recruitment and APPSC notifications.',
      },
      // Telangana
      {
        id: 'state-telangana-tgpsc-2026',
        state: 'Telangana',
        category: 'Teaching & TET',
        portalName: 'tspsc.gov.in',
        organization: 'Telangana Public Service Commission (TGPSC) & TG DSC',
        postName: 'Telangana DSC SGT, School Assistant, Gurukul Teachers & Group I-III',
        titleHi: 'तेलंगाना TGPSC एवं TG DSC — SGT, स्कूल सहायक व गुरुकुल शिक्षक भर्ती',
        titleEn: 'Telangana TGPSC & TG DSC — School Assistant, SGT & State Services',
        vacancies: '11,062+ State Posts',
        qualification: 'TS TET / D.El.Ed / B.Ed / Degree',
        releaseIso: '2026-10-25',
        startDate: '25 Oct 2026',
        lastDate: '20 Nov 2026',
        lastDateIso: '2026-11-20',
        examDate: 'Dec 2026',
        resultDate: 'tspsc.gov.in',
        applyUrl: 'https://www.tspsc.gov.in/',
        pdfUrl: 'https://schooledu.telangana.gov.in/',
        summaryHi: 'तेलंगाना TGPSC व स्कूल शिक्षा विभाग की DSC शिक्षक एवं राज्य सेवा भर्ती सूचनाएं।',
        summaryEn: 'Official Telangana TGPSC and School Education DSC teacher recruitment notifications.',
      },
      // Kerala
      {
        id: 'state-kerala-psc-2026',
        state: 'Kerala',
        category: 'Teaching & TET',
        portalName: 'keralapsc.gov.in',
        organization: 'Kerala Public Service Commission (Thulasi Portal)',
        postName: 'LP School Teacher (LPST), UP School Teacher (UPST) & HSA Category',
        titleHi: 'केरल PSC (Thulasi) — LP/UP स्कूल शिक्षक, HSA एवं राज्य सेवाएं',
        titleEn: 'Kerala PSC (Thulasi) — LP/UP School Teacher (LPST/UPST) & HSA',
        vacancies: '4,200+ State Cadre Posts',
        qualification: 'K-TET / TTC / D.El.Ed / B.Ed',
        releaseIso: '2026-11-01',
        startDate: '01 Nov 2026',
        lastDate: '04 Dec 2026',
        lastDateIso: '2026-12-04',
        examDate: 'Feb 2027',
        resultDate: 'keralapsc.gov.in',
        applyUrl: 'https://thulasi.psc.kerala.gov.in/thulasi/',
        pdfUrl: 'https://www.keralapsc.gov.in/notifications',
        summaryHi: 'केरल लोक सेवा आयोग (Thulasi) के अंतर्गत प्राथमिक व उच्च प्राथमिक शिक्षक भर्तियां।',
        summaryEn: 'Official Kerala PSC Gazette notifications and One-Time Registration (Thulasi) application portal.',
      },
      // Assam
      {
        id: 'state-assam-dee-apsc-2026',
        state: 'Assam',
        category: 'Teaching & TET',
        portalName: 'dee.assam.gov.in',
        organization: 'Directorate of Elementary Education (DEE Assam) & APSC',
        postName: 'Assam LP & UP Assistant Teacher, Graduate Teacher & APSC CCE',
        titleHi: 'असम DEE / APSC — लोअर व अपर प्राइमरी शिक्षक एवं राज्य भर्ती',
        titleEn: 'Assam DEE & APSC — LP / UP Assistant Teacher & State Recruitment',
        vacancies: '5,550+ State Posts',
        qualification: 'Assam TET / D.El.Ed / B.Ed / Graduate',
        releaseIso: '2026-10-29',
        startDate: '02 Nov 2026',
        lastDate: '02 Dec 2026',
        lastDateIso: '2026-12-02',
        examDate: 'Jan 2027',
        resultDate: 'dee.assam.gov.in',
        applyUrl: 'https://dee.assam.gov.in/',
        pdfUrl: 'https://apsc.nic.in/',
        summaryHi: 'असम प्रारंभिक शिक्षा निदेशालय (DEE) व APSC की शिक्षक एवं राज्य सेवा भर्ती अधिसूचनाएं।',
        summaryEn: 'Official Directorate of Elementary Education Assam and APSC recruitment portal.',
      },
      // Jammu & Kashmir
      {
        id: 'state-jk-jkssb-jkpsc-2026',
        state: 'Jammu & Kashmir',
        category: 'State PSC / UP',
        portalName: 'jkssb.nic.in',
        organization: 'J&K Services Selection Board (JKSSB) & JKPSC',
        postName: 'JKSSB Teacher, Patwari, Sub-Inspector & Lecturer (10+2) Posts',
        titleHi: 'जम्मू-कश्मीर JKSSB / JKPSC — शिक्षक, लेक्चरर एवं राज्य भर्ती',
        titleEn: 'Jammu & Kashmir JKSSB & JKPSC — Teacher, Lecturer & Police Recruitment',
        vacancies: '4,014+ UT Cadre Posts',
        qualification: 'Graduate / Post Graduate / B.Ed',
        releaseIso: '2026-10-26',
        startDate: '01 Nov 2026',
        lastDate: '01 Dec 2026',
        lastDateIso: '2026-12-01',
        examDate: 'Jan 2027',
        resultDate: 'jkssb.nic.in',
        applyUrl: 'https://jkssb.nic.in/',
        pdfUrl: 'https://jkpsc.nic.in/',
        summaryHi: 'जम्मू-कश्मीर सेवा चयन बोर्ड (JKSSB) व JKPSC की नवीनतम शिक्षक एवं विभागीय भर्तियां।',
        summaryEn: 'Official Jammu & Kashmir JKSSB and JKPSC recruitment circulars and online application portal.',
      },
      // Goa
      {
        id: 'state-goa-gpsc-2026',
        state: 'Goa',
        category: 'State PSC / UP',
        portalName: 'gpsc.goa.gov.in',
        organization: 'Goa Public Service Commission & Directorate of Education Goa',
        postName: 'Goa Government College Lecturer, School Teacher & Junior Scale Officer',
        titleHi: 'गोवा GPSC एवं शिक्षा निदेशालय — शिक्षक, प्रवक्ता एवं राज्य पद',
        titleEn: 'Goa PSC & Directorate of Education — Teachers & State Cadre Recruitment',
        vacancies: '420+ State Posts',
        qualification: 'Graduate / PG / B.Ed',
        releaseIso: '2026-10-22',
        startDate: '22 Oct 2026',
        lastDate: '22 Nov 2026',
        lastDateIso: '2026-11-22',
        examDate: 'Jan 2027 (CBRT)',
        resultDate: 'gpsc.goa.gov.in',
        applyUrl: 'https://gpsc.goa.gov.in/',
        pdfUrl: 'https://gpsc.goa.gov.in/',
        summaryHi: 'गोवा लोक सेवा आयोग की शिक्षक, व्याख्याता व राज्य स्तरीय भर्तियां।',
        summaryEn: 'Official Goa Public Service Commission and Education Department recruitment advertisements.',
      },
      // Arunachal Pradesh, Manipur, Meghalaya, Mizoram, Nagaland, Sikkim, Tripura (All North East States)
      {
        id: 'state-arunachal-appsc-2026',
        state: 'Arunachal Pradesh',
        category: 'Teaching & TET',
        portalName: 'appsc.gov.in',
        organization: 'Arunachal Pradesh PSC & APSSB Itanagar',
        postName: 'APPSC PGT, TGT, Primary Teacher (APTET) & Combined Competitive',
        titleHi: 'अरुणाचल प्रदेश APPSC / APSSB — TGT, PGT, PRT एवं राज्य भर्ती',
        titleEn: 'Arunachal Pradesh APPSC & APSSB — TGT, PGT, PRT & State Recruitment',
        vacancies: '980+ State Posts',
        qualification: 'APTET / CTET / B.Ed / Graduate',
        releaseIso: '2026-10-24',
        startDate: '24 Oct 2026',
        lastDate: '25 Nov 2026',
        lastDateIso: '2026-11-25',
        examDate: 'Jan 2027',
        resultDate: 'appsc.gov.in',
        applyUrl: 'https://appsc.gov.in/',
        pdfUrl: 'https://apssb.nic.in/',
        summaryHi: 'अरुणाचल प्रदेश लोक सेवा आयोग व APSSB की शिक्षक व राज्य सरकारी भर्तियां।',
        summaryEn: 'Official Arunachal Pradesh PSC & APSSB recruitment notices and online application links.',
      },
      {
        id: 'state-manipur-mpsc-2026',
        state: 'Manipur',
        category: 'Teaching & TET',
        portalName: 'mpscmanipur.gov.in',
        organization: 'Manipur Public Service Commission & Education (S)',
        postName: 'Manipur Primary Teacher, Graduate Teacher & Manipur Civil Services',
        titleHi: 'मणिपुर MPSC एवं शिक्षा विभाग — प्राथमिक / स्नातक शिक्षक भर्ती',
        titleEn: 'Manipur PSC & Dept of Education — Primary/Graduate Teacher & MCS',
        vacancies: '1,140+ State Posts',
        qualification: 'MTET / CTET / B.Ed / Graduate',
        releaseIso: '2026-10-20',
        startDate: '20 Oct 2026',
        lastDate: '30 Nov 2026',
        lastDateIso: '2026-11-30',
        examDate: 'Jan 2027',
        resultDate: 'mpscmanipur.gov.in',
        applyUrl: 'https://mpscmanipur.gov.in/',
        pdfUrl: 'https://manipureducation.gov.in/',
        summaryHi: 'मणिपुर राज्य सरकार की शिक्षक व सिविल सेवा भर्ती अधिसूचनाएं।',
        summaryEn: 'Manipur PSC and Directorate of Education official state recruitment portal.',
      },
      {
        id: 'state-meghalaya-mpsc-2026',
        state: 'Meghalaya',
        category: 'Teaching & TET',
        portalName: 'mpsc.nic.in',
        organization: 'Meghalaya Public Service Commission (Shillong)',
        postName: 'Meghalaya MTET Assistant Teacher, Lecturer & MCS Cadres',
        titleHi: 'मेघालय MPSC — MTET सहायक शिक्षक, लेक्चरर एवं राज्य सेवा भर्ती',
        titleEn: 'Meghalaya MPSC — Assistant Teacher (MTET), Lecturer & MCS Posts',
        vacancies: '860+ State Posts',
        qualification: 'MTET / D.El.Ed / B.Ed / Graduate',
        releaseIso: '2026-10-19',
        startDate: '20 Oct 2026',
        lastDate: '28 Nov 2026',
        lastDateIso: '2026-11-28',
        examDate: 'Feb 2027',
        resultDate: 'mpsc.nic.in',
        applyUrl: 'https://mpsc.nic.in/',
        pdfUrl: 'https://megeducation.gov.in/',
        summaryHi: 'मेघालय लोक सेवा आयोग व राज्य शिक्षा निदेशालय की आधिकारिक भर्तियां।',
        summaryEn: 'Meghalaya PSC official recruitment advertisements and MTET teacher notifications.',
      },
      {
        id: 'state-mizoram-mpsc-2026',
        state: 'Mizoram',
        category: 'Teaching & TET',
        portalName: 'mpsc.mizoram.gov.in',
        organization: 'Mizoram Public Service Commission (Aizawl)',
        postName: 'Mizoram High School Teacher, Middle School Teacher & MCS',
        titleHi: 'मिजोरम MPSC — हाई/मिडिल स्कूल शिक्षक एवं मिजोरम सिविल सेवा भर्ती',
        titleEn: 'Mizoram MPSC — School Teachers, Lecturers & Civil Service Recruitment',
        vacancies: '540+ State Posts',
        qualification: 'MTET / B.Ed / Graduate',
        releaseIso: '2026-10-18',
        startDate: '18 Oct 2026',
        lastDate: '26 Nov 2026',
        lastDateIso: '2026-11-26',
        examDate: 'Jan 2027',
        resultDate: 'mpsc.mizoram.gov.in',
        applyUrl: 'https://mpsc.mizoram.gov.in/',
        pdfUrl: 'https://schooleducation.mizoram.gov.in/',
        summaryHi: 'मिजोरम लोक सेवा आयोग की स्कूल शिक्षक एवं राज्य प्रशासनिक भर्तियां।',
        summaryEn: 'Mizoram PSC official teacher and state cadre recruitment notices.',
      },
      {
        id: 'state-nagaland-npsc-2026',
        state: 'Nagaland',
        category: 'State PSC / UP',
        portalName: 'npsc.nagaland.gov.in',
        organization: 'Nagaland Public Service Commission (NPSC Kohima)',
        postName: 'Nagaland PGT, Graduate Teacher (NSSB) & Combined Technical',
        titleHi: 'नागालैंड NPSC / NSSB — PGT, स्नातक शिक्षक एवं राज्य भर्ती',
        titleEn: 'Nagaland NPSC & NSSB — PGT, Graduate Teacher & State Recruitment',
        vacancies: '790+ State Posts',
        qualification: 'NTET / B.Ed / Graduate / PG',
        releaseIso: '2026-10-17',
        startDate: '17 Oct 2026',
        lastDate: '29 Nov 2026',
        lastDateIso: '2026-11-29',
        examDate: 'Jan 2027',
        resultDate: 'npsc.nagaland.gov.in',
        applyUrl: 'https://npsc.nagaland.gov.in/',
        pdfUrl: 'https://nssb.nagaland.gov.in/',
        summaryHi: 'नागालैंड लोक सेवा आयोग (NPSC) व NSSB की शिक्षक व विभागीय भर्तियां।',
        summaryEn: 'Nagaland PSC and NSSB official recruitment notifications and application portal.',
      },
      {
        id: 'state-sikkim-spsc-2026',
        state: 'Sikkim',
        category: 'Teaching & TET',
        portalName: 'spsc.sikkim.gov.in',
        organization: 'Sikkim Public Service Commission (SPSC Gangtok)',
        postName: 'Sikkim PRT, Graduate Teacher (TGT), PGT & Under Secretary',
        titleHi: 'सिक्किम SPSC — PRT, TGT, PGT शिक्षक एवं राज्य सेवा भर्ती',
        titleEn: 'Sikkim SPSC — Primary, Graduate Teacher (TGT/PGT) & State Cadres',
        vacancies: '620+ State Posts',
        qualification: 'STET / D.El.Ed / B.Ed',
        releaseIso: '2026-10-16',
        startDate: '16 Oct 2026',
        lastDate: '24 Nov 2026',
        lastDateIso: '2026-11-24',
        examDate: 'Jan 2027',
        resultDate: 'spsc.sikkim.gov.in',
        applyUrl: 'https://spsc.sikkim.gov.in/',
        pdfUrl: 'https://spsc.sikkim.gov.in/',
        summaryHi: 'सिक्किम लोक सेवा आयोग की शिक्षक व राज्य सरकारी भर्तियां।',
        summaryEn: 'Official Sikkim PSC teacher recruitment and civil service notifications.',
      },
      {
        id: 'state-tripura-trbt-tpsc-2026',
        state: 'Tripura',
        category: 'Teaching & TET',
        portalName: 'trb.tripura.gov.in',
        organization: 'Teachers Recruitment Board Tripura (TRBT) & TPSC',
        postName: 'Tripura STGT (Graduate Teacher), STPGT, Under-Graduate Teacher & TPSC',
        titleHi: 'त्रिपुरा TRBT / TPSC — STGT, STPGT, PRT शिक्षक एवं राज्य भर्ती',
        titleEn: 'Tripura TRBT & TPSC — STGT, STPGT, TET Teacher & State Recruitment',
        vacancies: '2,280+ State Posts',
        qualification: 'T-TET Paper I & II / B.Ed / Graduate',
        releaseIso: '2026-11-02',
        startDate: '02 Nov 2026',
        lastDate: '01 Dec 2026',
        lastDateIso: '2026-12-01',
        examDate: 'Jan 2027',
        resultDate: 'trb.tripura.gov.in',
        applyUrl: 'https://trb.tripura.gov.in/',
        pdfUrl: 'https://tpsc.tripura.gov.in/',
        summaryHi: 'त्रिपुरा शिक्षक भर्ती बोर्ड (TRBT) व TPSC की आधिकारिक भर्तियां और T-TET अपडेट।',
        summaryEn: 'Official Teachers Recruitment Board Tripura & TPSC recruitment notices.',
      },
    ];

    const seededStateJobs: ServerOfficialJob[] = allStatesSeeds.map((s) => {
      const updateType: JobUpdateTypeServer = s.updateType || 'application';
      return {
        id: s.id,
        titleHi: s.titleHi,
        titleEn: s.titleEn,
        organization: s.organization,
        postName: s.postName,
        state: s.state,
        jobScope: s.jobScope || 'State Govt',
        updateType,
        portalName: s.portalName,
        portalUrl: s.applyUrl,
        category: s.category,
        vacancies: s.vacancies,
        qualification: s.qualification,
        applicationFee: s.applicationFee || 'See Official Notification Fee Structure',
        ageLimit: s.ageLimit || '18–40 Years (Govt Relaxation Applicable)',
        selectionProcess: s.selectionProcess || 'Written Exam / Merit List + Document Verification',
        statusDetailHi:
          s.statusDetailHi ||
          (updateType === 'application'
            ? 'ऑनलाइन आवेदन व पात्रता विवरण सक्रिय'
            : updateType === 'result'
              ? 'आधिकारिक परिणाम जारी'
              : updateType === 'admit_card'
                ? 'प्रवेश पत्र डाउनलोड सक्रिय'
                : 'आधिकारिक सूचना उपलब्ध'),
        statusDetailEn:
          s.statusDetailEn ||
          (updateType === 'application'
            ? 'Online application details & eligibility active'
            : updateType === 'result'
              ? 'Official Result Announced'
              : updateType === 'admit_card'
                ? 'Admit Card download active'
                : 'Official Notice available'),
        notificationReleaseDate: s.releaseIso,
        notificationReleaseDateLabel: formatIsoDateLabel(s.releaseIso),
        applicationStartDate: s.startDate,
        lastDate: s.lastDate,
        ...(s.lastDateIso ? { lastDateIso: s.lastDateIso } : {}),
        examDate: s.examDate,
        resultDate: s.resultDate,
        publishedAt: nowIso,
        applyUrl: s.applyUrl,
        pdfUrl: s.pdfUrl,
        isDirectPdf: false,
        isLiveFetched:
          portalStatuses.find((p) => s.portalName.includes(p.id))?.liveReachable || false,
        summaryHi: s.summaryHi,
        summaryEn: s.summaryEn,
      };
    });

    // Sort all jobs strictly by notificationReleaseDate descending (newest notification first)
    const combinedJobs = [...liveJobs, ...seededStateJobs].sort((a, b) =>
      b.notificationReleaseDate.localeCompare(a.notificationReleaseDate)
    );

    const uniqueStates = Array.from(new Set(combinedJobs.map((j) => j.state))).sort((a, b) => {
      if (a === 'All India (Central)') return -1;
      if (b === 'All India (Central)') return 1;
      return a.localeCompare(b);
    });

    const updateTypeCounts: UpdateTypeCounts = {
      all: combinedJobs.length,
      application: combinedJobs.filter((j) => j.updateType === 'application').length,
      result: combinedJobs.filter((j) => j.updateType === 'result').length,
      admit_card: combinedJobs.filter((j) => j.updateType === 'admit_card').length,
      other_vacancy: combinedJobs.filter((j) => j.updateType === 'other_vacancy').length,
    };

    const livePortalCount = portalStatuses.filter((p) => p.liveReachable).length;

    officialJobsCache = {
      jobs: combinedJobs,
      portals: portalStatuses,
      states: uniqueStates,
      updateTypeCounts,
      fetchedAt: nowIso,
      livePortalCount,
      expiresAt: Date.now() + 15 * 60 * 1000,
    };

    return { ...officialJobsCache, fromCache: false };
  }

  app.get('/api/jobs/official', async (req, res) => {
    try {
      const forceRefresh = req.query.refresh === '1' || req.query.refresh === 'true';
      const requestedUpdateType =
        typeof req.query.updateType === 'string' ? req.query.updateType.trim() : '';
      const payload = await fetchLiveOfficialJobs(forceRefresh);
      const validTypes = new Set<JobUpdateTypeServer>([
        'application',
        'result',
        'admit_card',
        'other_vacancy',
      ]);
      const jobs =
        requestedUpdateType && validTypes.has(requestedUpdateType as JobUpdateTypeServer)
          ? payload.jobs.filter((j) => j.updateType === requestedUpdateType)
          : payload.jobs;
      res.json({
        jobs,
        portals: payload.portals,
        states: payload.states,
        updateTypeCounts: payload.updateTypeCounts,
        fetchedAt: payload.fetchedAt,
        fromCache: payload.fromCache,
        livePortalCount: payload.livePortalCount,
      });
    } catch (err) {
      console.error('Official jobs fetch error:', err);
      res.status(500).json({ error: 'Unable to fetch official government job portals right now.' });
    }
  });

  app.get('/api/jobs/download-pdf', async (req, res) => {
    try {
      const rawUrl = typeof req.query.url === 'string' ? req.query.url.trim() : '';
      const rawName = typeof req.query.name === 'string' ? req.query.name.trim() : 'official-notification';
      if (!rawUrl) {
        res.status(400).json({ error: 'Missing notification URL.' });
        return;
      }
      let parsed: URL;
      try {
        parsed = new URL(rawUrl);
      } catch {
        res.status(400).json({ error: 'Invalid notification URL.' });
        return;
      }
      if ((parsed.protocol !== 'https:' && parsed.protocol !== 'http:') || !isOfficialGovHost(parsed.hostname)) {
        res.status(403).json({ error: 'Only official .gov.in / .nic.in / .ac.in URLs are allowed.' });
        return;
      }

      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), 12000);
      try {
        const upstream = await fetch(parsed.href, {
          signal: controller.signal,
          headers: {
            'User-Agent': 'Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 Chrome/126.0.0.0 Safari/537.36',
            Accept: 'application/pdf,application/octet-stream,*/*',
          },
        });
        if (!upstream.ok) {
          res.redirect(302, parsed.href);
          return;
        }
        const contentType = upstream.headers.get('content-type') || '';
        const isPdf = contentType.toLowerCase().includes('pdf') || /\.pdf(\?|$)/i.test(parsed.pathname);
        if (!isPdf) {
          res.redirect(302, parsed.href);
          return;
        }
        const buffer = Buffer.from(await upstream.arrayBuffer());
        const safeFilename =
          rawName
            .toLowerCase()
            .replace(/[^a-z0-9_-]+/g, '-')
            .replace(/^-+|-+$/g, '')
            .slice(0, 64) || 'official-notification';
        res.setHeader('Content-Type', 'application/pdf');
        res.setHeader('Content-Disposition', `attachment; filename="${safeFilename}.pdf"`);
        res.setHeader('X-Content-Type-Options', 'nosniff');
        res.send(buffer);
      } finally {
        clearTimeout(timer);
      }
    } catch (err) {
      console.warn('Official PDF download proxy fallback:', err);
      const rawUrl = typeof req.query.url === 'string' ? req.query.url.trim() : '';
      if (rawUrl) {
        try {
          const parsed = new URL(rawUrl);
          if (isOfficialGovHost(parsed.hostname)) {
            res.redirect(302, parsed.href);
            return;
          }
        } catch {
          // ignore
        }
      }
      res.status(502).json({ error: 'Could not download PDF from official portal.' });
    }
  });

  // Register automated Govt Job Notifications, Upcoming Openings, 6h Cron & User Alert Engine
  registerGovtJobsAutomation(app, {
    withStoreLock,
    writeCloudStore,
    isAdminEmailOrMob,
    verifyAdminRequest: async (req, store) => {
      const actor = await resolveVerifiedRequestIdentity({
        req,
        dataDir: DATA_DIR,
        firebaseApiKey,
        store,
        isAdminEmailOrMob,
      });
      return Boolean(actor?.isAdmin);
    },
  });

  // Register strict RBAC Support Ticketing & Authorized Persons API
  registerTicketingRoutes({
    app,
    dataDir: DATA_DIR,
    firebaseApiKey,
    withStoreLock,
    writeCloudStore,
    isAdminEmailOrMob,
    resolveEmailDeliveryConfig,
  });

  // Register YouTube AI Video Vault & Daily 2-3 Videos Automation Scheduler
  registerYouTubeAutomationRoutes(app, {
    withStoreLock,
    writeCloudStore,
    appBaseUrl:
      process.env.APP_URL ||
      'https://ais-pre-3qt67sywo6uanclwpf7hx6-441609729142.asia-northeast1.run.app',
    verifyAdminRequest: async (req, store) => {
      const actor = await resolveVerifiedRequestIdentity({
        req,
        dataDir: DATA_DIR,
        firebaseApiKey,
        store,
        isAdminEmailOrMob,
      });
      return {
        ok: Boolean(actor?.isAdmin),
        email: actor?.email,
        uid: actor?.uid,
      };
    },
  });

  // Public runtime config for Maps key fallback
  app.get('/api/config/maps', (_req, res) => {
    const apiKey =
      process.env.VITE_GOOGLE_MAPS_API_KEY ||
      process.env.GOOGLE_MAPS_API_KEY ||
      '';
    res.json({ apiKey });
  });

  const aiSearchCache = new Map<
    string,
    { text: string; sources: Array<{ title: string; uri: string }>; expiresAt: number }
  >();

  async function fetchLiveWebFallbackSources(
    query: string,
    lang: 'hi' | 'en' = 'en'
  ): Promise<Array<{ title: string; snippet: string; uri: string }>> {
    const collected: Array<{ title: string; snippet: string; uri: string }> = [];
    const seen = new Set<string>();

    const decodeEntities = (s: string) =>
      s
        .replace(/<!\[CDATA\[([\s\S]*?)\]\]>/g, '$1')
        .replace(/<[^>]+>/g, ' ')
        .replace(/&amp;/g, '&')
        .replace(/&quot;/g, '"')
        .replace(/&#39;/g, "'")
        .replace(/&lt;/g, '<')
        .replace(/&gt;/g, '>')
        .replace(/\s+/g, ' ')
        .trim();

    const addResult = (title: string, snippet: string, uri: string) => {
      const cleanUri = uri.trim();
      if (!/^https?:\/\//i.test(cleanUri) || seen.has(cleanUri)) return;
      seen.add(cleanUri);
      collected.push({
        title: title.trim() || cleanUri,
        snippet: snippet.trim(),
        uri: cleanUri,
      });
    };

    // 1. Live Google News RSS (Indian education & exam updates)
    try {
      const localeParams =
        lang === 'hi' ? 'hl=hi-IN&gl=IN&ceid=IN:hi' : 'hl=en-IN&gl=IN&ceid=IN:en';
      const rssUrl = `https://news.google.com/rss/search?q=${encodeURIComponent(query)}&${localeParams}`;
      const rssRes = await fetch(rssUrl, {
        headers: { 'User-Agent': 'Mozilla/5.0 (compatible; TETMasterSearch/1.0)' },
        signal: AbortSignal.timeout(5000),
      });
      if (rssRes.ok) {
        const xml = await rssRes.text();
        const itemRegex = /<item>([\s\S]*?)<\/item>/gi;
        let itemMatch: RegExpExecArray | null;
        while ((itemMatch = itemRegex.exec(xml)) !== null && collected.length < 4) {
          const block = itemMatch[1];
          const titleMatch = block.match(/<title>([\s\S]*?)<\/title>/i);
          const linkMatch = block.match(/<link>([\s\S]*?)<\/link>/i);
          const descMatch = block.match(/<description>([\s\S]*?)<\/description>/i);
          const title = decodeEntities(titleMatch?.[1] || '');
          const link = (linkMatch?.[1] || '').trim();
          const snippet = decodeEntities(descMatch?.[1] || '');
          if (title && /^https?:\/\//i.test(link)) {
            addResult(title, snippet, link);
          }
        }
      }
    } catch (rssErr) {
      console.warn('Google News RSS lookup notice:', rssErr);
    }

    // 2. Wikipedia live encyclopedia search (exact query, then distilled keywords)
    const stopWords = new Set([
      'a', 'an', 'the', 'for', 'of', 'in', 'on', 'to', 'and', 'or', 'with', 'about',
      'what', 'is', 'are', 'how', 'why', 'when', 'key', 'points', 'structure',
      'latest', 'updates', 'update', 'exam', 'exams', 'question', 'questions',
      'preparation', 'tips', 'details', 'full', 'guide', 'explained', 'in', 'hindi',
    ]);
    const distilledKeywords = query
      .split(/\s+/)
      .map((w) => w.replace(/[^\p{L}\p{N}+.-]/gu, ''))
      .filter((w) => w.length > 1 && !stopWords.has(w.toLowerCase()))
      .slice(0, 4)
      .join(' ');

    const wikiQueries = Array.from(new Set([query, distilledKeywords].filter(Boolean)));
    const wikiHosts = lang === 'hi' ? ['hi.wikipedia.org', 'en.wikipedia.org'] : ['en.wikipedia.org'];

    for (const host of wikiHosts) {
      if (collected.length >= 6) break;
      for (const wq of wikiQueries) {
        if (collected.length >= 6) break;
        try {
          const wikiUrl = `https://${host}/w/api.php?action=query&list=search&srsearch=${encodeURIComponent(
            wq
          )}&utf8=&format=json&srlimit=3`;
          const wikiRes = await fetch(wikiUrl, {
            headers: { 'User-Agent': 'TETMasterSearch/1.0' },
            signal: AbortSignal.timeout(4500),
          });
          if (wikiRes.ok) {
            const data = (await wikiRes.json()) as {
              query?: { search?: Array<{ title: string; snippet: string }> };
            };
            for (const item of data?.query?.search || []) {
              const cleanSnippet = decodeEntities(item.snippet || '');
              const wikiUri = `https://${host}/wiki/${encodeURIComponent(item.title.replace(/\s+/g, '_'))}`;
              addResult(`${item.title} - Wikipedia`, cleanSnippet, wikiUri);
            }
          }
        } catch (wikiErr) {
          console.warn(`Wikipedia (${host}) lookup notice:`, wikiErr);
        }
      }
    }

    return collected.slice(0, 6);
  }

  // Google Search Grounding for live TET notifications, syllabus & pedagogy answers
  app.post('/api/ai/search', async (req, res) => {
    try {
      const { query, language } = req.body as { query?: string; language?: 'hi' | 'en' };
      const cleanQuery = (query || '').trim();
      if (!cleanQuery) {
        res.status(400).json({ error: 'Query is required.' });
        return;
      }

      const safeLang = language === 'hi' ? 'hi' : 'en';
      const cacheKey = `${safeLang}:${cleanQuery.toLowerCase()}`;
      const cached = aiSearchCache.get(cacheKey);
      if (cached && cached.expiresAt > Date.now()) {
        res.json({ text: cached.text, sources: cached.sources, cached: true });
        return;
      }

      const ai = getGenAI();
      const langInstruction =
        safeLang === 'hi'
          ? 'उत्तर मुख्य रूप से स्पष्ट और सरल हिंदी (आवश्यक तकनीकी शब्दों के साथ) में दें।'
          : 'Provide a clear, accurate, well-structured answer in English suitable for UPTET & CTET aspirants.';

      const searchPrompt = `${langInstruction}\n\nQuestion from TET aspirant: ${cleanQuery}`;
      const searchAttempts: Array<{ model: string; thinkingLevel?: ThinkingLevel }> = [
        { model: 'gemini-3.1-flash-lite', thinkingLevel: ThinkingLevel.MINIMAL },
        { model: 'gemini-4-hydrogen', thinkingLevel: ThinkingLevel.LOW },
      ];
      let response: Awaited<ReturnType<typeof ai.models.generateContent>> | null = null;
      let lastSearchErr: unknown = null;

      for (let i = 0; i < searchAttempts.length; i++) {
        const attempt = searchAttempts[i];
        try {
          response = await retryWithExponentialBackoff(
            () =>
              ai.models.generateContent({
                model: attempt.model,
                contents: searchPrompt,
                config: {
                  tools: [{ googleSearch: {} }],
                  ...(attempt.thinkingLevel ? { thinkingConfig: { thinkingLevel: attempt.thinkingLevel } } : {}),
                  abortSignal: AbortSignal.timeout(15000),
                },
              }),
            {
              maxRetries: 2,
              baseDelayMs: 600,
              factor: 2,
              maxDelayMs: 4000,
              operationName: `Search Grounding (${attempt.model})`,
            }
          );
          break;
        } catch (err) {
          lastSearchErr = err;
          const parsed = parseStructuredGeminiError(err);
          console.warn(
            `Search Grounding model ${attempt.model} exhausted retries:`,
            parsed.upstreamCode,
            parsed.upstreamStatus,
            parsed.cleanMessage
          );
          if (!isTransientGeminiError(err) || i === searchAttempts.length - 1) {
            break;
          }
        }
      }

      if (response) {
        const groundingChunks =
          response.candidates?.[0]?.groundingMetadata?.groundingChunks || [];
        const seenUris = new Set<string>();
        const sources: Array<{ title: string; uri: string }> = [];

        for (const chunk of groundingChunks) {
          const uri = chunk.web?.uri;
          if (uri && !seenUris.has(uri)) {
            seenUris.add(uri);
            sources.push({
              title: chunk.web?.title || uri,
              uri,
            });
          }
        }

        const answerText = response.text || '';
        if (sources.length === 0 && answerText) {
          const fallbackRefs = await fetchLiveWebFallbackSources(cleanQuery, safeLang);
          for (const ref of fallbackRefs) {
            if (!seenUris.has(ref.uri)) {
              seenUris.add(ref.uri);
              sources.push({ title: ref.title, uri: ref.uri });
            }
          }
        }
        if (answerText) {
          aiSearchCache.set(cacheKey, {
            text: answerText,
            sources,
            expiresAt: Date.now() + 15 * 60 * 1000,
          });
        }

        res.json({
          text: answerText,
          sources,
        });
        return;
      }

      // If built-in googleSearch tool hit quota/rate-limit (429/503), gather real live web snippets
      // and synthesize a grounded answer using standard Gemini generateContent with exponential backoff.
      const lastFormatted = formatGeminiError(lastSearchErr);
      if (lastFormatted.status === 429 || lastFormatted.status === 503) {
        const webResults = await fetchLiveWebFallbackSources(cleanQuery, safeLang);
        const contextBlock =
          webResults.length > 0
            ? `\n\nLive Web Sources Context:\n${webResults
                .map((r, idx) => `[${idx + 1}] ${r.title}\nURL: ${r.uri}\nExcerpt: ${r.snippet || 'N/A'}`)
                .join('\n\n')}`
            : '';

        const fallbackPrompt =
          `${langInstruction}\n` +
          `Answer the TET aspirant's question accurately, concisely, and thoroughly with bullet points where helpful.` +
          `${contextBlock}\n\nQuestion from TET aspirant: ${cleanQuery}`;

        const fallbackModels = ['gemini-3.1-flash-lite', 'gemini-4-hydrogen'];
        for (let j = 0; j < fallbackModels.length; j++) {
          const fallbackModel = fallbackModels[j];
          try {
            const synthResponse = await retryWithExponentialBackoff(
              () =>
                ai.models.generateContent({
                  model: fallbackModel,
                  contents: fallbackPrompt,
                  config: {
                    ...(fallbackModel === 'gemini-4-hydrogen'
                      ? { thinkingConfig: { thinkingLevel: ThinkingLevel.LOW } }
                      : {}),
                    abortSignal: AbortSignal.timeout(15000),
                  },
                }),
              {
                maxRetries: 2,
                baseDelayMs: 700,
                factor: 2,
                maxDelayMs: 5000,
                operationName: `Search Synthesis Fallback (${fallbackModel})`,
              }
            );
            const synthText = synthResponse.text || '';
            const synthSources = webResults.map((w) => ({ title: w.title, uri: w.uri }));
            if (synthText) {
              aiSearchCache.set(cacheKey, {
                text: synthText,
                sources: synthSources,
                expiresAt: Date.now() + 15 * 60 * 1000,
              });
            }
            res.json({
              text: synthText,
              sources: synthSources,
            });
            return;
          } catch (fallbackErr) {
            lastSearchErr = fallbackErr;
            const parsedFb = parseStructuredGeminiError(fallbackErr);
            console.warn(
              `Search synthesis fallback (${fallbackModel}) exhausted retries:`,
              parsedFb.upstreamCode,
              parsedFb.upstreamStatus,
              parsedFb.cleanMessage
            );
            if (!isTransientGeminiError(fallbackErr) || j === fallbackModels.length - 1) {
              throw fallbackErr;
            }
          }
        }
      }

      throw lastSearchErr || new Error('Search request did not return a response.');
    } catch (err) {
      console.error('Search Grounding error:', err);
      const formatted = formatGeminiError(err);
      if (formatted.retryAfterSec) {
        res.setHeader('Retry-After', String(formatted.retryAfterSec));
      }
      res.status(formatted.status).json({
        error: formatted.message,
        code: formatted.code,
        ...(formatted.retryAfterSec ? { retryAfterSec: formatted.retryAfterSec } : {}),
      });
    }
  });

  function extractVideoFromInteraction(interaction: any): { data?: string; uri?: string; mime_type?: string } | null {
    if (interaction?.output_video && (interaction.output_video.data || interaction.output_video.uri)) {
      return interaction.output_video;
    }
    const outputs = Array.isArray(interaction?.outputs) ? interaction.outputs : [];
    for (let i = outputs.length - 1; i >= 0; i--) {
      const item = outputs[i];
      if ((item?.type === 'video' || item?.mime_type?.startsWith?.('video/')) && (item.data || item.uri)) {
        return {
          data: item.data,
          uri: item.uri,
          mime_type: item.mime_type || 'video/mp4',
        };
      }
    }
    const steps = Array.isArray(interaction?.steps) ? interaction.steps : [];
    for (let i = steps.length - 1; i >= 0; i--) {
      const step = steps[i];
      if (step?.type === 'model_output' && Array.isArray(step.content)) {
        for (const item of step.content) {
          if (item?.type === 'video' && (item.data || item.uri)) {
            return {
              data: item.data,
              uri: item.uri,
              mime_type: item.mime_type || 'video/mp4',
            };
          }
        }
      }
    }
    return null;
  }

  async function resolveVideoPayloadForClient(videoPart: { data?: string; uri?: string; mime_type?: string }) {
    const mimeType = videoPart.mime_type || 'video/mp4';
    if (videoPart.data) {
      return { mimeType, dataBase64: videoPart.data, uri: videoPart.uri || null };
    }
    if (videoPart.uri) {
      try {
        const parsed = new URL(videoPart.uri);
        if (parsed.hostname.endsWith('googleapis.com') && process.env.GEMINI_API_KEY) {
          const upstream = await fetchWithExponentialBackoff(
            videoPart.uri,
            { headers: { 'x-goog-api-key': process.env.GEMINI_API_KEY } },
            { maxRetries: 2, baseDelayMs: 600, operationName: 'Inline video media fetch' }
          );
          if (upstream.ok) {
            const buf = Buffer.from(await upstream.arrayBuffer());
            if (buf.length > 0 && buf.length <= 40 * 1024 * 1024) {
              return {
                mimeType: upstream.headers.get('content-type') || mimeType,
                dataBase64: buf.toString('base64'),
                uri: videoPart.uri,
              };
            }
          }
        }
      } catch (fetchErr) {
        console.warn('Could not inline video URI, falling back to proxy:', fetchErr);
      }
      return {
        mimeType,
        dataBase64: null,
        uri: `/api/ai/video/media?uri=${encodeURIComponent(videoPart.uri)}`,
      };
    }
    return null;
  }

  // Proxy for Gemini Files API video URIs so browser <video> can stream without exposing API key
  app.get('/api/ai/video/media', async (req, res) => {
    try {
      const rawUri = typeof req.query.uri === 'string' ? req.query.uri.trim() : '';
      if (!rawUri) {
        res.status(400).json({ error: 'Missing video URI.' });
        return;
      }
      const parsed = new URL(rawUri);
      if (parsed.protocol !== 'https:' || !parsed.hostname.endsWith('googleapis.com')) {
        res.status(403).json({ error: 'Unsupported video media host.' });
        return;
      }
      const apiKey = process.env.GEMINI_API_KEY;
      if (!apiKey) {
        res.status(500).json({ error: 'GEMINI_API_KEY is not configured.' });
        return;
      }
      const upstream = await fetchWithExponentialBackoff(
        parsed.href,
        { headers: { 'x-goog-api-key': apiKey } },
        { maxRetries: 2, baseDelayMs: 600, operationName: 'Video media stream proxy' }
      );
      if (!upstream.ok) {
        res.status(upstream.status).json({ error: `Upstream media error (${upstream.status}).` });
        return;
      }
      res.setHeader('Content-Type', upstream.headers.get('content-type') || 'video/mp4');
      const buf = Buffer.from(await upstream.arrayBuffer());
      res.send(buf);
    } catch (err) {
      console.error('Video media proxy error:', err);
      res.status(502).json({ error: 'Failed to stream generated video.' });
    }
  });

  function extractInteractionFailure(interaction: any): string {
    const rawErr =
      interaction?.error ||
      interaction?.status_reason ||
      interaction?.failure_reason;
    if (typeof rawErr === 'string' && rawErr.trim()) return rawErr.trim();
    if (rawErr && typeof rawErr === 'object') {
      if (rawErr.message) return String(rawErr.message);
      return JSON.stringify(rawErr);
    }
    const steps = Array.isArray(interaction?.steps) ? interaction.steps : [];
    for (const s of steps) {
      if (s?.error) return typeof s.error === 'string' ? s.error : JSON.stringify(s.error);
      if (s?.type === 'model_output' && Array.isArray(s?.content)) {
        for (const c of s.content) {
          if (c?.type === 'text' && c?.text) return String(c.text);
        }
      }
    }
    const outputs = Array.isArray(interaction?.outputs) ? interaction.outputs : [];
    for (const o of outputs) {
      if (o?.type === 'text' && o?.text) return String(o.text);
    }
    return '';
  }

  // Text-to-Video & Image-to-Video:
  // - Default 'free' engine uses free-tier Gemini (gemini-3.1-flash-lite / gemini-4-hydrogen)
  //   to author a structured animated multi-scene educational storyboard rendered client-side to WebM video.
  // - Optional 'paid' engine uses Gemini Interactions API (gemini-omni-1.2-flash on v1beta) and
  //   automatically falls back to the Free Concept Storyboard studio when billing/paid access is unavailable.
  app.post('/api/ai/video', async (req, res) => {
    if (!checkAuthRateLimit(req, res, 30)) return;
    try {
      const {
        prompt,
        aspectRatio,
        duration,
        resolution,
        language,
        engine,
        visualStyle,
        imageBase64,
        imageMimeType,
      } = req.body as {
        prompt?: string;
        aspectRatio?: string;
        duration?: string;
        resolution?: string;
        language?: 'hi' | 'en';
        engine?: 'free' | 'paid';
        visualStyle?: 'cartoon-teacher' | 'sketchbook' | 'diagram-pro';
        imageBase64?: string;
        imageMimeType?: string;
      };

      const cleanPrompt = (prompt || '').trim();
      const cleanedBase64 = (imageBase64 || '')
        .replace(/^data:[^;]+;base64,/i, '')
        .replace(/\s+/g, '');

      if (!cleanPrompt && !cleanedBase64) {
        res.status(400).json({ error: 'Prompt or reference image is required.' });
        return;
      }

      const safeAspectRatio = aspectRatio === '9:16' ? '9:16' : '16:9';
      const normalizeDurationSeconds = (raw?: string): number => {
        const val = String(raw || '30s').trim().toLowerCase();
        if (val === '1m' || val === '1min' || val === '60' || val === '60s') return 60;
        if (val === '2m' || val === '2min' || val === '120' || val === '120s') return 120;
        const parsed = parseInt(val, 10);
        if (Number.isFinite(parsed) && parsed >= 3 && parsed <= 120) return parsed;
        return 30;
      };
      const durationSec = normalizeDurationSeconds(duration);
      const paidSafeDuration = `${Math.min(15, Math.max(5, durationSec))}s`;
      const safeResolution =
        resolution === '360p' || resolution === '720p' || resolution === '1080p' ? resolution : '720p';
      const safeVisualStyle =
        visualStyle === 'sketchbook' || visualStyle === 'diagram-pro' ? visualStyle : 'cartoon-teacher';
      const selectedEngine =
        engine === 'paid' && process.env.ALLOW_PAID_VIDEO_ENGINE === 'true' ? 'paid' : 'free';

      const targetSceneCount =
        durationSec >= 100
          ? 8
          : durationSec >= 55
          ? 7
          : durationSec >= 40
          ? 6
          : durationSec >= 25
          ? 5
          : 4;

      const generateFreeConceptStoryboard = async () => {
        const ai = getGenAI();
        const langInstruction =
          language === 'hi'
            ? 'All titles, headings, captions, teacherSpeech, and keyPoints MUST be written in warm, encouraging Hindi classroom teacher style (keep key scientific/pedagogical terms clear).'
            : 'All titles, headings, captions, teacherSpeech, and keyPoints MUST be written in warm, encouraging English classroom teacher style suitable for UPTET & CTET learners.';

        const styleDirection =
          safeVisualStyle === 'sketchbook'
            ? 'Emphasize hand-drawn ink diagrams, notebook margin notes, and sketch callouts.'
            : safeVisualStyle === 'diagram-pro'
              ? 'Emphasize structured studio motion diagrams, crisp flowcharts, timelines, and analytical charts.'
              : 'Emphasize a cheerful classroom teacher on a green/dark chalkboard walking step by step.';

        const storyboardInstruction =
          `You are a friendly animated school teacher drawing live cartoon & sketch lessons on a classroom board. ` +
          `Create an animated ${targetSceneCount}-scene educational concept video storyboard totaling ${durationSec} seconds. ` +
          `${langInstruction} ${styleDirection} ` +
          `Each scene MUST include: ` +
          `1) heading (concise chapter title, max 42 chars), ` +
          `2) caption (1-line summary for board footer, max 115 chars), ` +
          `3) teacherSpeech (natural friendly spoken classroom teacher explanation in 1-2 sentences, max 190 chars, as if explaining directly to students), ` +
          `4) visualType chosen strictly from ['cycle', 'orbit', 'plant', 'flow', 'bars', 'diagram', 'waves', 'network', 'timeline'], ` +
          `5) teacherPose chosen from ['pointing', 'explaining', 'celebrating', 'writing'], ` +
          `6) motion chosen from ['zoom-in', 'pan-right', 'orbit', 'pulse', 'flow-arrows'], ` +
          `7) 3 to 4 crisp keyPoints (max 28 chars each) to sketch and check off on the classroom board. ` +
          `Ensure scenes progress logically from introduction to mechanism, real-life example, and exam takeaway. ` +
          `Topic / Prompt: ${cleanPrompt || 'Animate and explain the uploaded classroom diagram step by step like a teacher.'}`;

        const contentsPayload = cleanedBase64
          ? {
              parts: [
                {
                  inlineData: {
                    mimeType: imageMimeType || 'image/png',
                    data: cleanedBase64,
                  },
                },
                { text: storyboardInstruction },
              ],
            }
          : storyboardInstruction;

        const storyboardSchema = {
          type: Type.OBJECT,
          properties: {
            title: { type: Type.STRING, description: 'Short engaging title for the concept video.' },
            subtitle: { type: Type.STRING, description: 'Exam subject or category tag.' },
            bgStart: { type: Type.STRING, description: 'Dark/rich background start hex color like #0B192C.' },
            bgEnd: { type: Type.STRING, description: 'Background end hex color like #1E3A5F.' },
            accentColor: { type: Type.STRING, description: 'Bright contrasting hex accent color like #F59E0B or #38BDF8.' },
            scenes: {
              type: Type.ARRAY,
              description: `Array of ${targetSceneCount} sequential animated classroom teaching scenes.`,
              items: {
                type: Type.OBJECT,
                properties: {
                  heading: { type: Type.STRING },
                  caption: { type: Type.STRING },
                  teacherSpeech: { type: Type.STRING },
                  visualType: { type: Type.STRING },
                  teacherPose: { type: Type.STRING },
                  motion: { type: Type.STRING },
                  keyPoints: {
                    type: Type.ARRAY,
                    items: { type: Type.STRING },
                  },
                },
                required: ['heading', 'caption', 'teacherSpeech', 'visualType', 'motion', 'keyPoints'],
              },
            },
          },
          required: ['title', 'subtitle', 'bgStart', 'bgEnd', 'accentColor', 'scenes'],
        };

        const freeModelChain = [
          { model: 'gemini-3.1-flash-lite', timeoutMs: 18000 },
          { model: 'gemini-4-hydrogen', timeoutMs: 22000 },
        ];
        let lastErr: unknown = null;
        let parsedStoryboard: any = null;
        let modelUsed = freeModelChain[0].model;

        for (let modelIdx = 0; modelIdx < freeModelChain.length; modelIdx++) {
          const { model: modelName, timeoutMs } = freeModelChain[modelIdx];
          try {
            parsedStoryboard = await retryWithExponentialBackoff(
              async () => {
                const response = await ai.models.generateContent({
                  model: modelName,
                  contents: contentsPayload,
                  config: {
                    responseMimeType: 'application/json',
                    responseSchema: storyboardSchema,
                    thinkingConfig: { thinkingLevel: ThinkingLevel.LOW },
                    abortSignal: AbortSignal.timeout(timeoutMs),
                  },
                });
                let rawText = (response.text || '').trim();
                if (rawText.startsWith('```')) {
                  rawText = rawText.replace(/^```(?:json)?\s*/i, '').replace(/\s*```$/i, '').trim();
                }
                if (!rawText) {
                  const emptyErr = new Error('Empty storyboard response from Gemini.') as Error & { status?: number };
                  emptyErr.status = 503;
                  throw emptyErr;
                }
                return JSON.parse(rawText);
              },
              {
                maxRetries: 2,
                baseDelayMs: 600,
                factor: 2,
                maxDelayMs: 5000,
                operationName: `Free Video Storyboard (${modelName})`,
              }
            );
            modelUsed = modelName;
            break;
          } catch (err) {
            lastErr = err;
            const parsedErr = parseStructuredGeminiError(err);
            console.warn(
              `Free video storyboard failed for ${modelName}:`,
              parsedErr.upstreamCode,
              parsedErr.cleanMessage
            );
            if (!isTransientGeminiError(err)) {
              const { upstreamCode } = parsedErr;
              if (upstreamCode && upstreamCode < 500 && upstreamCode !== 429) {
                break;
              }
            }
          }
        }

        if (!parsedStoryboard) {
          throw lastErr || new Error('Unable to generate concept storyboard on free Gemini tier.');
        }

        const rawScenes = Array.isArray(parsedStoryboard.scenes) ? parsedStoryboard.scenes.slice(0, 8) : [];
        const safeScenes = rawScenes.length > 0 ? rawScenes : [
          {
            heading: parsedStoryboard.title || 'Concept Overview',
            caption: cleanPrompt || 'Visual educational concept breakdown.',
            teacherSpeech: cleanPrompt || 'Let us understand this concept step by step on the classroom board.',
            visualType: 'diagram',
            teacherPose: 'pointing',
            motion: 'pulse',
            keyPoints: ['Core Idea', 'Key Mechanism', 'Exam Tip'],
          },
        ];

        const perSceneSec = Number((durationSec / safeScenes.length).toFixed(2));
        const normalizedStoryboard = {
          title: String(parsedStoryboard.title || cleanPrompt || 'TET Concept Video').slice(0, 72),
          subtitle: String(parsedStoryboard.subtitle || 'TET MASTER · AI Classroom Studio').slice(0, 52),
          bgStart: /^#[0-9a-fA-F]{6}$/.test(parsedStoryboard.bgStart || '') ? parsedStoryboard.bgStart : '#0F172A',
          bgEnd: /^#[0-9a-fA-F]{6}$/.test(parsedStoryboard.bgEnd || '') ? parsedStoryboard.bgEnd : '#1E293B',
          accentColor: /^#[0-9a-fA-F]{6}$/.test(parsedStoryboard.accentColor || '') ? parsedStoryboard.accentColor : '#F59E0B',
          visualStyle: safeVisualStyle,
          aspectRatio: safeAspectRatio,
          resolution: safeResolution,
          durationSec,
          scenes: safeScenes.map((sc: any, idx: number) => ({
            heading: String(sc?.heading || `Step ${idx + 1}`).slice(0, 48),
            caption: String(sc?.caption || '').slice(0, 140),
            teacherSpeech: String(sc?.teacherSpeech || sc?.caption || '').slice(0, 210),
            visualType: ['cycle', 'orbit', 'plant', 'flow', 'bars', 'diagram', 'waves', 'network', 'timeline'].includes(sc?.visualType)
              ? sc.visualType
              : 'diagram',
            teacherPose: ['pointing', 'explaining', 'celebrating', 'writing'].includes(sc?.teacherPose)
              ? sc.teacherPose
              : 'pointing',
            motion: ['zoom-in', 'pan-right', 'orbit', 'pulse', 'flow-arrows'].includes(sc?.motion)
              ? sc.motion
              : 'pulse',
            keyPoints: Array.isArray(sc?.keyPoints)
              ? sc.keyPoints.slice(0, 4).map((kp: unknown) => String(kp).slice(0, 30))
              : [],
            durationSec: perSceneSec,
          })),
        };

        return {
          status: 'completed',
          mode: 'free-storyboard',
          modelUsed,
          storyboard: normalizedStoryboard,
        };
      };

      if (selectedEngine === 'free') {
        const freeResult = await generateFreeConceptStoryboard();
        res.json(freeResult);
        return;
      }

      try {
        const ai = getInteractionsGenAI();

        const inputPayload = cleanedBase64
          ? [
              {
                type: 'image' as const,
                mime_type: imageMimeType || 'image/png',
                data: cleanedBase64,
              },
              {
                type: 'text' as const,
                text:
                  cleanPrompt ||
                  'Gently animate this educational illustration with smooth camera motion and subtle natural movement.',
              },
            ]
          : cleanPrompt;

        const interaction = await retryWithExponentialBackoff(
          () =>
            ai.interactions.create(
              {
                model: 'gemini-omni-1.2-flash',
                input: inputPayload,
                background: true,
                store: true,
                stream: false,
                response_format: {
                  type: 'video',
                  aspect_ratio: safeAspectRatio,
                  duration: paidSafeDuration,
                  resolution: safeResolution,
                },
              },
              { timeout: 120000 }
            ),
          {
            maxRetries: 2,
            baseDelayMs: 900,
            factor: 2,
            maxDelayMs: 5000,
            operationName: 'Paid Video Interactions Create (gemini-omni-1.2-flash)',
          }
        );

        const immediateVideo = extractVideoFromInteraction(interaction);
        if (immediateVideo) {
          const resolved = await resolveVideoPayloadForClient(immediateVideo);
          if (resolved) {
            res.json({
              status: 'completed',
              interactionId: interaction.id,
              ...resolved,
            });
            return;
          }
        }

        if (interaction.status === 'failed' || interaction.status === 'cancelled') {
          const errDetail = extractInteractionFailure(interaction);
          throw new Error(errDetail || 'PAID_KEY_REQUIRED');
        }

        if (interaction.id) {
          res.status(202).json({
            status: interaction.status || 'in_progress',
            interactionId: interaction.id,
          });
          return;
        }

        throw new Error('PAID_KEY_REQUIRED');
      } catch (paidErr) {
        const formattedPaid = formatGeminiError(paidErr);
        const shouldFallbackToFree =
          formattedPaid.code === 'PAID_KEY_REQUIRED' ||
          formattedPaid.code === 'PERMISSION_DENIED' ||
          formattedPaid.code === 'MODEL_NOT_FOUND' ||
          formattedPaid.code === 'QUOTA_EXCEEDED' ||
          formattedPaid.status === 403 ||
          formattedPaid.status === 404 ||
          formattedPaid.status === 429 ||
          formattedPaid.status === 502;

        if (shouldFallbackToFree) {
          console.info('Paid Veo engine unavailable without billing; switching to Free AI Concept Studio.');
          const freeResult = await generateFreeConceptStoryboard();
          res.json({
            ...freeResult,
            freeFallbackNotice:
              language === 'hi'
                ? 'पेड बिलिंग कुंजी न होने के कारण वीडियो स्वचालित रूप से निःशुल्क AI कॉन्सेप्ट स्टूडियो (Free Tier) में तैयार किया गया है।'
                : 'Switched seamlessly to Free AI Concept Studio (no paid billing key required).',
          });
          return;
        }
        throw paidErr;
      }
    } catch (err) {
      console.error('Video generation error:', err);
      const formatted = formatGeminiError(err);
      if (formatted.retryAfterSec) {
        res.setHeader('Retry-After', String(formatted.retryAfterSec));
      }
      res.status(formatted.status).json({
        error: formatted.message,
        code: formatted.code,
        ...(formatted.retryAfterSec ? { retryAfterSec: formatted.retryAfterSec } : {}),
      });
    }
  });

  app.get('/api/ai/video/status/:interactionId', async (req, res) => {
    try {
      const interactionId = (req.params.interactionId || '').trim();
      if (!interactionId) {
        res.status(400).json({ error: 'Missing interaction ID.' });
        return;
      }

      const ai = getInteractionsGenAI();
      const interaction = await retryWithExponentialBackoff(
        () => ai.interactions.get(interactionId),
        {
          maxRetries: 2,
          baseDelayMs: 600,
          factor: 2,
          maxDelayMs: 3500,
          operationName: 'Video Interactions Status Poll',
        }
      );

      const videoPart = extractVideoFromInteraction(interaction);
      if (videoPart) {
        const resolved = await resolveVideoPayloadForClient(videoPart);
        if (resolved) {
          res.json({
            status: 'completed',
            interactionId,
            ...resolved,
          });
          return;
        }
      }

      if (interaction.status === 'failed' || interaction.status === 'cancelled') {
        const errDetail = extractInteractionFailure(interaction);
        console.error('Polled video interaction failed:', JSON.stringify(interaction));
        if (errDetail) {
          const formatted = formatGeminiError(new Error(errDetail));
          if (formatted.retryAfterSec) {
            res.setHeader('Retry-After', String(formatted.retryAfterSec));
          }
          res.status(formatted.status === 500 ? 502 : formatted.status).json({
            status: interaction.status,
            error: formatted.message,
            code: formatted.code,
            ...(formatted.retryAfterSec ? { retryAfterSec: formatted.retryAfterSec } : {}),
          });
          return;
        }
        res.status(502).json({
          status: interaction.status,
          error:
            'Concept video rendering failed on the AI backend. Please verify your Paid Gemini API key / quota and refine your prompt.',
          code: 'PAID_KEY_REQUIRED',
        });
        return;
      }

      res.json({
        status: interaction.status || 'in_progress',
        interactionId,
      });
    } catch (err) {
      console.error('Video polling error:', err);
      const formatted = formatGeminiError(err);
      if (formatted.retryAfterSec) {
        res.setHeader('Retry-After', String(formatted.retryAfterSec));
      }
      res.status(formatted.status).json({
        error: formatted.message,
        code: formatted.code,
        ...(formatted.retryAfterSec ? { retryAfterSec: formatted.retryAfterSec } : {}),
      });
    }
  });

  // AI Teacher Feedback / Pedagogical Hint Overlay for QuizPlayer (Flag Question & Section Complete)
  app.post('/api/ai/teacher-feedback', async (req, res) => {
    if (!checkAuthRateLimit(req, res, 30)) return;
    try {
      const {
        trigger,
        language,
        teacherName,
        question,
        sectionSummary,
      } = req.body as {
        trigger?: 'flag' | 'section_complete' | 'hint';
        language?: 'hi' | 'en';
        teacherName?: string;
        question?: {
          subject?: string;
          questionHi?: string;
          questionEn?: string;
          optionsHi?: string[];
          optionsEn?: string[];
          isAnswered?: boolean;
        };
        sectionSummary?: {
          sectionName?: string;
          totalInSection?: number;
          attemptedInSection?: number;
          flaggedInSection?: number;
          correctInSection?: number;
          mode?: 'practice' | 'mock';
          nextSectionName?: string;
        };
      };

      const safeTrigger =
        trigger === 'section_complete' || trigger === 'hint' ? trigger : 'flag';
      const lang = language === 'hi' ? 'hi' : 'en';
      const safeTeacher = (teacherName || 'Guruji AI').trim().slice(0, 40) || 'Guruji AI';

      if (safeTrigger !== 'section_complete' && !question?.questionEn && !question?.questionHi) {
        res.status(400).json({ error: 'Question details are required for teacher hints.' });
        return;
      }

      const ai = getGenAI();
      const langRule =
        lang === 'hi'
          ? 'Write all JSON strings (headline, spokenScript, visualSteps, encouragement) in warm, clear, encouraging Hindi (Devanagari script, keeping standard TET pedagogy/science terms clear). Avoid markdown asterisks or bullet symbols.'
          : 'Write all JSON strings (headline, spokenScript, visualSteps, encouragement) in warm, clear, encouraging English suitable for Indian UPTET/CTET aspirants. Avoid markdown asterisks or bullet symbols.';

      let promptText = '';
      if (safeTrigger === 'section_complete') {
        const s = sectionSummary || {};
        promptText =
          `You are ${safeTeacher}, an animated Indian TET exam mentor for Aarav IT Solutions (TET Master Apps). ` +
          `A student just completed the "${s.sectionName || 'Quiz'}" section! ` +
          `Stats: Total=${s.totalInSection ?? 0}, Attempted=${s.attemptedInSection ?? 0}, Flagged=${s.flaggedInSection ?? 0}` +
          (s.mode === 'practice' && typeof s.correctInSection === 'number'
            ? `, Correct=${s.correctInSection}`
            : '') +
          (s.nextSectionName ? `. Next section: ${s.nextSectionName}.` : '.') +
          ` ${langRule} ` +
          `Return: 1) headline (max 48 chars), 2) spokenScript (2 warm sentences celebrating completion + reminding to check any flagged items or focus on next section, max 230 chars, clean natural speech), ` +
          `3) visualCueType = "section-trophy", 4) teacherMood = "celebrating", ` +
          `5) visualSteps (3 crisp actionable chalkboard tips, max 38 chars each), 6) encouragement (1 motivating sentence).`;
      } else {
        const q = question || {};
        const optsText = (lang === 'hi' ? q.optionsHi : q.optionsEn)
          ?.map((o, idx) => `${['A', 'B', 'C', 'D'][idx]}: ${o}`)
          .join(' | ');
        promptText =
          `You are ${safeTeacher}, a caring cartoon classroom teacher for Aarav IT Solutions (TET Master Apps). ` +
          `The student just ${safeTrigger === 'flag' ? 'flagged this question to revisit later' : 'asked for a teacher hint'}. ` +
          `IMPORTANT: Do NOT reveal which option letter (A/B/C/D) is correct! Give a smart conceptual clue, elimination trick, and memory anchor so the student can solve it themselves. ` +
          `Subject: ${q.subject || 'Pedagogy'}. ` +
          `Question (Hindi): ${q.questionHi || ''}. Question (English): ${q.questionEn || ''}. ` +
          `Options: ${optsText || 'Multiple Choice'}. ` +
          `${langRule} ` +
          `Return: 1) headline (max 48 chars), 2) spokenScript (2 friendly spoken classroom sentences giving the concept clue without spoiling the answer, max 240 chars), ` +
          `3) visualCueType chosen from ["hint-bulb", "step-elimination", "concept-map", "pedagogy-tip"], ` +
          `4) teacherMood chosen from ["encouraging", "thinking", "pointing"], ` +
          `5) visualSteps (3 short chalkboard visual steps/clues, max 40 chars each), 6) encouragement (short motivating note).`;
      }

      const schema = {
        type: Type.OBJECT,
        properties: {
          headline: { type: Type.STRING },
          spokenScript: { type: Type.STRING },
          visualCueType: { type: Type.STRING },
          teacherMood: { type: Type.STRING },
          visualSteps: {
            type: Type.ARRAY,
            items: { type: Type.STRING },
          },
          encouragement: { type: Type.STRING },
        },
        required: ['headline', 'spokenScript', 'visualCueType', 'teacherMood', 'visualSteps', 'encouragement'],
      };

      const modelChain = [
        { model: 'gemini-3.1-flash-lite', timeoutMs: 14000 },
        { model: 'gemini-4-hydrogen', timeoutMs: 18000 },
      ];

      let parsedFeedback: any = null;
      let modelUsed = modelChain[0].model;
      let lastErr: unknown = null;

      for (const candidate of modelChain) {
        try {
          parsedFeedback = await retryWithExponentialBackoff(
            async () => {
              const response = await ai.models.generateContent({
                model: candidate.model,
                contents: promptText,
                config: {
                  responseMimeType: 'application/json',
                  responseSchema: schema,
                  thinkingConfig: { thinkingLevel: ThinkingLevel.LOW },
                  abortSignal: AbortSignal.timeout(candidate.timeoutMs),
                },
              });
              let raw = (response.text || '').trim();
              if (raw.startsWith('```')) {
                raw = raw.replace(/^```(?:json)?\s*/i, '').replace(/\s*```$/i, '').trim();
              }
              if (!raw) {
                const emptyErr = new Error('Empty teacher feedback from Gemini.') as Error & { status?: number };
                emptyErr.status = 503;
                throw emptyErr;
              }
              return JSON.parse(raw);
            },
            {
              maxRetries: 2,
              baseDelayMs: 500,
              factor: 2,
              maxDelayMs: 4000,
              operationName: `Quiz Teacher Feedback (${candidate.model})`,
            }
          );
          modelUsed = candidate.model;
          break;
        } catch (err) {
          lastErr = err;
          const parsedErr = parseStructuredGeminiError(err);
          console.warn(`Teacher feedback failed for ${candidate.model}:`, parsedErr.upstreamCode, parsedErr.cleanMessage);
          if (!isTransientGeminiError(err) && parsedErr.upstreamCode && parsedErr.upstreamCode < 500 && parsedErr.upstreamCode !== 429) {
            break;
          }
        }
      }

      if (!parsedFeedback) {
        throw lastErr || new Error('Unable to generate AI teacher feedback right now.');
      }

      const allowedCues = ['hint-bulb', 'step-elimination', 'concept-map', 'section-trophy', 'pedagogy-tip'];
      const allowedMoods = ['encouraging', 'thinking', 'pointing', 'celebrating'];

      res.json({
        modelUsed,
        feedback: {
          headline: String(parsedFeedback.headline || 'Teacher Tip').slice(0, 64),
          spokenScript: String(parsedFeedback.spokenScript || '').slice(0, 320),
          visualCueType: allowedCues.includes(parsedFeedback.visualCueType)
            ? parsedFeedback.visualCueType
            : safeTrigger === 'section_complete'
              ? 'section-trophy'
              : 'hint-bulb',
          teacherMood: allowedMoods.includes(parsedFeedback.teacherMood)
            ? parsedFeedback.teacherMood
            : safeTrigger === 'section_complete'
              ? 'celebrating'
              : 'pointing',
          visualSteps: Array.isArray(parsedFeedback.visualSteps)
            ? parsedFeedback.visualSteps.slice(0, 4).map((s: unknown) => String(s).slice(0, 52))
            : [],
          encouragement: String(parsedFeedback.encouragement || '').slice(0, 120),
        },
      });
    } catch (err) {
      console.error('Teacher feedback error:', err);
      const formatted = formatGeminiError(err);
      if (formatted.retryAfterSec) {
        res.setHeader('Retry-After', String(formatted.retryAfterSec));
      }
      res.status(formatted.status).json({
        error: formatted.message,
        code: formatted.code,
        ...(formatted.retryAfterSec ? { retryAfterSec: formatted.retryAfterSec } : {}),
      });
    }
  });

  // Neural Male / Female Voice Synthesis using Gemini TTS with server cache & daily-quota protection
  const ttsServerCache = new Map<string, { audioBase64: string; mimeType: string; voiceName: string }>();
  const ttsModelCooldownUntil = new Map<string, number>();

  app.post('/api/ai/tts', async (req, res) => {
    try {
      const { text, voiceGender, language } = req.body as {
        text?: string;
        voiceGender?: 'male' | 'female';
        language?: 'hi' | 'en';
      };

      const cleanText = (text || '').trim().slice(0, 600);
      if (!cleanText) {
        res.status(400).json({ error: 'Speech text is required.' });
        return;
      }

      const gender = voiceGender === 'male' ? 'male' : 'female';
      const voiceName = gender === 'male' ? 'Charon' : 'Kore';
      const lang = language === 'hi' ? 'hi' : 'en';
      const langLabel = lang === 'hi' ? 'Hindi' : 'English';
      const stylePrompt =
        gender === 'male'
          ? `Warm, articulate Indian male school teacher explaining clearly in ${langLabel}`
          : `Warm, friendly, expressive Indian female school teacher explaining clearly in ${langLabel}`;

      const cacheKey = `${gender}:${lang}:${cleanText}`;
      const cachedAudio = ttsServerCache.get(cacheKey);
      if (cachedAudio) {
        res.json({
          ...cachedAudio,
          voiceGender: gender,
          cached: true,
        });
        return;
      }

      const ai = getInteractionsGenAI();
      const ttsModels = ['gemini-3.8-flash-lite-tts', 'gemini-3.8-flash-tts'];
      const now = Date.now();
      let lastErr: unknown = null;
      let sawQuotaExhausted = false;
      let maxRetryAfterSec = 0;

      for (const modelName of ttsModels) {
        const cooldownUntil = ttsModelCooldownUntil.get(modelName) || 0;
        if (cooldownUntil > now) {
          sawQuotaExhausted = true;
          maxRetryAfterSec = Math.max(maxRetryAfterSec, Math.ceil((cooldownUntil - now) / 1000));
          continue;
        }

        try {
          const response = await retryWithExponentialBackoff(
            () =>
              ai.models.generateContent({
                model: modelName,
                contents: [
                  {
                    role: 'user',
                    parts: [
                      {
                        text: cleanText,
                        speechMetadata: {
                          style: stylePrompt,
                        },
                      },
                    ],
                  },
                ],
                config: {
                  responseModalities: ['AUDIO'],
                  speechConfig: {
                    voiceConfig: {
                      prebuiltVoiceConfig: { voiceName },
                    },
                  },
                  abortSignal: AbortSignal.timeout(18000),
                },
              }),
            {
              maxRetries: 1,
              baseDelayMs: 600,
              factor: 2,
              maxDelayMs: 2500,
              operationName: `Gemini TTS (${modelName}/${voiceName})`,
            }
          );

          const audioPart = response.candidates?.[0]?.content?.parts?.find((p) => p.inlineData?.data);
          const audioBase64 = audioPart?.inlineData?.data;
          if (!audioBase64) {
            throw new Error('Text-to-speech did not return audio data.');
          }

          const mimeType = audioPart?.inlineData?.mimeType || 'audio/wav';
          if (ttsServerCache.size >= 120) {
            const oldestKey = ttsServerCache.keys().next().value;
            if (oldestKey) ttsServerCache.delete(oldestKey);
          }
          ttsServerCache.set(cacheKey, { audioBase64, mimeType, voiceName });

          res.json({
            audioBase64,
            mimeType,
            voiceGender: gender,
            voiceName,
            modelUsed: modelName,
          });
          return;
        } catch (err) {
          lastErr = err;
          const formatted = formatGeminiError(err);
          const parsed = parseStructuredGeminiError(err);
          if (formatted.code === 'QUOTA_EXCEEDED' || parsed.upstreamCode === 429) {
            sawQuotaExhausted = true;
            const cooldownSec = Math.min(
              6 * 3600,
              Math.max(60, formatted.retryAfterSec || Math.ceil((parsed.retryAfterMs || 60_000) / 1000))
            );
            maxRetryAfterSec = Math.max(maxRetryAfterSec, cooldownSec);
            ttsModelCooldownUntil.set(modelName, Date.now() + cooldownSec * 1000);
            console.warn(
              `Gemini TTS quota reached for ${modelName}; pausing model for ${cooldownSec}s.`
            );
            continue;
          }
          // Try next model on 404/503; break only on bad arguments/auth
          if (formatted.status === 400 || formatted.status === 403) {
            break;
          }
        }
      }

      if (sawQuotaExhausted) {
        // Gracefully hand off to device speech synthesis so UI audio keeps working without 429 error floods
        res.status(200).json({
          audioBase64: null,
          fallbackToBrowserSpeech: true,
          quotaExhausted: true,
          retryAfterSec: maxRetryAfterSec || 60,
          voiceGender: gender,
          voiceName,
          message:
            lang === 'hi'
              ? 'दैनिक Gemini TTS निःशुल्क सीमा पूरी हो गई है — अब डिवाइस की पुरुष/महिला आवाज़ उपयोग की जा रही है।'
              : 'Daily Gemini TTS free-tier limit reached — playing via device Male/Female voice.',
        });
        return;
      }

      throw lastErr || new Error('Text-to-speech is temporarily unavailable.');
    } catch (err) {
      const formatted = formatGeminiError(err);
      console.warn('Gemini TTS unavailable:', formatted.code, formatted.message);
      if (formatted.retryAfterSec) {
        res.setHeader('Retry-After', String(formatted.retryAfterSec));
      }
      res.status(formatted.status).json({
        error: formatted.message,
        code: formatted.code,
        ...(formatted.retryAfterSec ? { retryAfterSec: formatted.retryAfterSec } : {}),
      });
    }
  });

  // Search Engine Optimization: Dynamic XML Sitemap & Robots.txt
  const resolveSiteOrigin = (req: express.Request): string => {
    if (process.env.APP_URL && process.env.APP_URL.trim()) {
      return process.env.APP_URL.trim().replace(/\/+$/, '');
    }
    const proto = (req.headers['x-forwarded-proto'] as string)?.split(',')[0]?.trim() || req.protocol || 'https';
    const host = (req.headers['x-forwarded-host'] as string)?.split(',')[0]?.trim() || req.get('host') || '';
    return host ? `${proto}://${host}` : '';
  };

  app.get('/sitemap.xml', (req, res) => {
    res.setHeader('Content-Type', 'application/xml; charset=utf-8');
    res.setHeader('Cache-Control', 'public, max-age=3600');
    res.send(buildSitemapXml(resolveSiteOrigin(req)));
  });

  app.get('/robots.txt', (req, res) => {
    res.setHeader('Content-Type', 'text/plain; charset=utf-8');
    res.setHeader('Cache-Control', 'public, max-age=3600');
    res.send(buildRobotsTxt(resolveSiteOrigin(req)));
  });

  // Public Web / PWA / Android Publishing & Free Features Readiness Probe (no secrets or PII)
  app.get('/api/publish/readiness', async (req, res) => {
    const liveOrigin = resolveSiteOrigin(req);
    const checkPublicAsset = async (rel: string) => {
      try {
        const candidate = IS_PROD
          ? path.resolve(__dirname, 'dist', rel)
          : path.resolve(__dirname, 'public', rel);
        const st = await fs.stat(candidate);
        return st.isFile() && st.size > 0;
      } catch {
        return false;
      }
    };
    const [manifestReady, assetLinksReady, apkReady, aabReady] = await Promise.all([
      checkPublicAsset('manifest.json'),
      checkPublicAsset('.well-known/assetlinks.json'),
      checkPublicAsset('downloads/tet-master-release.apk'),
      checkPublicAsset('downloads/tet-master-release.aab'),
    ]);
    res.setHeader('Cache-Control', 'no-cache, must-revalidate');
    res.json({
      ok: true,
      freeFeaturesEnabled: true,
      pwaReady: manifestReady,
      assetLinksReady,
      androidDownloadsReady: apkReady && aabReady,
      freeAiVideoReady: Boolean(process.env.GEMINI_API_KEY?.trim()),
      voiceTutorPermissionsReady: true,
      liveOrigin,
      packageId: 'com.aaravitsolutions.tetmaster',
      version: '1.0.1',
    });
  });

  app.get('/ads.txt', (_req, res) => {
    res.setHeader('Content-Type', 'text/plain; charset=utf-8');
    res.setHeader('Cache-Control', 'public, max-age=3600');
    const pubId = (process.env.ADSENSE_PUBLISHER_ID || '').trim();
    if (pubId) {
      const normalizedPub = pubId.startsWith('pub-') ? pubId : `pub-${pubId.replace(/^ca-pub-/, '')}`;
      res.send(`google.com, ${normalizedPub}, DIRECT, f08c47fec0942fa0\n`);
      return;
    }
    res.send(
      '# TET MASTER Advertising Authorization (ads.txt)\n# Set ADSENSE_PUBLISHER_ID in server environment to publish your verified Google AdSense seller line.\n'
    );
  });

  // Static / Vite middleware setup
  if (!IS_PROD) {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: {
        middlewareMode: true,
        hmr: false,
        watch: null,
      },
      appType: 'spa',
    });

    app.get('*', async (req, res, next) => {
      const reqPath = req.path || '/';
      const accept = req.headers.accept || '';
      const isStaticOrApi =
        reqPath.startsWith('/api') ||
        reqPath.startsWith('/@') ||
        reqPath.startsWith('/__') ||
        reqPath.startsWith('/src') ||
        reqPath.startsWith('/node_modules') ||
        /\.[a-z0-9]+$/i.test(reqPath);
      const wantsHtml =
        accept.includes('text/html') || accept.includes('*/*') || accept.trim() === '';
      if (isStaticOrApi || !wantsHtml) {
        next();
        return;
      }
      try {
        const indexPath = path.resolve(__dirname, 'index.html');
        const rawHtml = await fs.readFile(indexPath, 'utf-8');
        const transformedHtml = await vite.transformIndexHtml(req.originalUrl, rawHtml);
        const seoHtml = injectRouteSeoMeta(transformedHtml, reqPath, resolveSiteOrigin(req));
        res.status(200).setHeader('Content-Type', 'text/html; charset=utf-8').send(seoHtml);
      } catch (err) {
        next(err);
      }
    });

    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(__dirname, 'dist');
    app.use((req, res, next) => {
      const reqPath = req.path || '';
      if (reqPath.endsWith('.apk')) {
        res.setHeader('Content-Type', 'application/vnd.android.package-archive');
        res.setHeader('Content-Disposition', `attachment; filename="${path.basename(reqPath)}"`);
        res.setHeader('X-Content-Type-Options', 'nosniff');
      } else if (reqPath.endsWith('.aab')) {
        res.setHeader('Content-Type', 'application/octet-stream');
        res.setHeader('Content-Disposition', `attachment; filename="${path.basename(reqPath)}"`);
        res.setHeader('X-Content-Type-Options', 'nosniff');
      } else if (reqPath === '/.well-known/assetlinks.json') {
        res.setHeader('Content-Type', 'application/json; charset=utf-8');
        res.setHeader('Access-Control-Allow-Origin', '*');
        res.setHeader('Cache-Control', 'no-cache, must-revalidate');
      } else if (
        reqPath === '/sw.js' ||
        reqPath === '/firebase-messaging-sw.js' ||
        reqPath === '/manifest.json' ||
        reqPath === '/manifest.webmanifest'
      ) {
        res.setHeader('Cache-Control', 'no-cache, must-revalidate');
      }
      next();
    });
    app.use(
      express.static(distDir, {
        dotfiles: 'allow',
        setHeaders: (res, filePath) => {
          if (filePath.endsWith('.html')) {
            res.setHeader('Cache-Control', 'no-cache, must-revalidate');
          } else if (filePath.includes(`${path.sep}assets${path.sep}`)) {
            res.setHeader('Cache-Control', 'public, max-age=31536000, immutable');
          }
        },
      })
    );
    app.get('/api/*', (_req, res) => {
      res.status(404).json({ error: 'API endpoint not found' });
    });
    app.get('*', async (req, res) => {
      res.setHeader('Cache-Control', 'no-cache, must-revalidate');
      try {
        const distHtmlPath = path.join(distDir, 'index.html');
        const rawHtml = await fs.readFile(distHtmlPath, 'utf-8');
        const seoHtml = injectRouteSeoMeta(rawHtml, req.path || '/', resolveSiteOrigin(req));
        res.status(200).setHeader('Content-Type', 'text/html; charset=utf-8').send(seoHtml);
      } catch {
        res.sendFile(path.join(distDir, 'index.html'));
      }
    });
  }

  const httpServer = http.createServer(app);

  // Real-time bidirectional voice tutoring bridge (Live API: gemini-3.8-live)
  const wss = new WebSocketServer({ server: httpServer, path: '/api/live-ws' });

  wss.on('connection', async (clientWs: WebSocket, req) => {
    let closed = false;
    let liveSession: Awaited<ReturnType<GoogleGenAI['live']['connect']>> | null = null;

    const safeSend = (payload: Record<string, unknown>) => {
      if (!closed && clientWs.readyState === WebSocket.OPEN) {
        clientWs.send(JSON.stringify(payload));
      }
    };

    try {
      const reqUrl = new URL(req.url || '/', `http://${req.headers.host || 'localhost'}`);
      const lang = reqUrl.searchParams.get('lang') === 'en' ? 'en' : 'hi';
      const voiceParam = reqUrl.searchParams.get('voice') === 'male' ? 'male' : 'female';
      const liveVoiceName = voiceParam === 'male' ? 'Charon' : 'Kore';
      const ai = getInteractionsGenAI();

      const systemInstruction =
        lang === 'hi'
          ? 'आप TET MASTER के एक अनुभवी और विनम्र शिक्षक (Voice Tutor) हैं। आप UPTET और CTET (बाल विकास एवं शिक्षाशास्त्र, हिंदी, अंग्रेजी, गणित, पर्यावरण अध्ययन व विज्ञान/सामाजिक अध्ययन) के प्रश्नों का स्पष्ट, संक्षिप्त और प्रेरक उत्तर हिंदी में देते हैं। जब तक छात्र अंग्रेजी न पूछे, हिंदी में बोलें।'
          : 'You are an experienced, friendly UPTET & CTET Voice Tutor for TET MASTER. Explain Child Development & Pedagogy, Mathematics, EVS, Hindi, English, Science, and Social Studies clearly, concisely, and encouragingly.';

      const sessionPromise = retryWithExponentialBackoff(
        () =>
          ai.live.connect({
            model: 'gemini-3.8-live',
            config: {
              responseModalities: [Modality.AUDIO],
              speechConfig: {
                voiceConfig: { prebuiltVoiceConfig: { voiceName: liveVoiceName } },
              },
              inputAudioTranscription: {},
              outputAudioTranscription: {},
              systemInstruction,
            },
            callbacks: {
              onopen: () => {
                safeSend({ type: 'ready' });
              },
              onmessage: (message: LiveServerMessage) => {
                const content = message.serverContent;
                if (content?.inputTranscription?.text) {
                  safeSend({
                    type: 'input_transcript',
                    text: content.inputTranscription.text,
                  });
                }
                if (content?.outputTranscription?.text) {
                  safeSend({
                    type: 'output_transcript',
                    text: content.outputTranscription.text,
                  });
                }
                for (const part of content?.modelTurn?.parts ?? []) {
                  if (part.inlineData?.data) {
                    safeSend({
                      type: 'audio',
                      data: part.inlineData.data,
                    });
                  }
                }
                if (content?.interrupted) {
                  safeSend({ type: 'interrupted' });
                }
                if (content?.turnComplete) {
                  safeSend({ type: 'turn_complete' });
                }
              },
              onerror: (err: any) => {
                console.error('Gemini Live session error:', err);
                const rawErr = err?.error || err;
                const formatted = formatGeminiError(rawErr);
                const msg =
                  formatted.message && formatted.message !== '[object Object]'
                    ? formatted.message
                    : typeof err?.message === 'string' && err.message !== '[object Object]'
                      ? err.message
                      : 'Live voice session encountered an error.';
                safeSend({
                  type: 'error',
                  message: msg,
                });
              },
              onclose: () => {
                safeSend({ type: 'closed' });
              },
            },
          }),
        {
          maxRetries: 2,
          baseDelayMs: 700,
          factor: 2,
          maxDelayMs: 3500,
          operationName: 'Gemini Live WebSocket Connect',
          shouldRetry: (err) => !closed && isTransientGeminiError(err),
        }
      );

      liveSession = await sessionPromise;

      clientWs.on('message', (rawData) => {
        if (closed) return;
        try {
          const parsed = JSON.parse(rawData.toString()) as {
            type?: string;
            data?: string;
            text?: string;
          };
          sessionPromise.then((session) => {
            if (closed) return;
            if (parsed.type === 'audio' && parsed.data) {
              session.sendRealtimeInput({
                audio: { data: parsed.data, mimeType: 'audio/pcm;rate=16000' },
              });
            } else if (parsed.type === 'text' && parsed.text) {
              session.sendRealtimeInput({
                text: parsed.text,
              });
            }
          });
        } catch (err) {
          console.error('Invalid Live WS message:', err);
        }
      });
    } catch (err) {
      console.error('Failed to connect Gemini Live session:', err);
      const formatted = formatGeminiError(err);
      safeSend({ type: 'error', message: formatted.message });
      clientWs.close();
    }

    clientWs.on('close', () => {
      closed = true;
      try {
        liveSession?.close();
      } catch {
        // Ignore close cleanup errors
      }
    });
  });

  httpServer.listen(PORT, '0.0.0.0', () => {
    console.log(`TET MASTER server running on http://0.0.0.0:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start TET MASTER server:', err);
  process.exit(1);
});

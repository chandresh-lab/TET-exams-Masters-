import type express from 'express';

export type YouTubeVideoStatusServer = 'published' | 'scheduled' | 'draft_ready' | 'failed';
export type YouTubePrivacyStatusServer = 'public' | 'unlisted' | 'private';
export type YouTubeAspectRatioServer = '16:9' | '9:16';
export type YouTubeVisualStyleServer = 'cartoon-teacher' | 'sketchbook' | 'diagram-pro';

export interface YouTubeTopicTemplateServer {
  id: string;
  topic: string;
  titleTemplate: string;
  prompt: string;
  language?: 'hi' | 'en';
}

export interface YouTubeVideoRecordServer {
  id: string;
  youtubeVideoId?: string;
  youtubeUrl?: string;
  shortUrl?: string;
  channelId?: string;
  channelTitle?: string;
  title: string;
  description: string;
  tags: string[];
  topic: string;
  prompt: string;
  language: 'hi' | 'en';
  aspectRatio: YouTubeAspectRatioServer;
  durationSec: number;
  visualStyle: YouTubeVisualStyleServer;
  status: YouTubeVideoStatusServer;
  privacyStatus: YouTubePrivacyStatusServer;
  isExampleVideo?: boolean;
  isAutoDaily?: boolean;
  scheduleDateKey?: string;
  slotIndex?: number;
  displayOrder?: number;
  scheduledSlotLabel?: string;
  thumbnailUrl?: string;
  viewCount?: number;
  likeCount?: number;
  errorMessage?: string;
  notes?: string;
  publishedAt?: string;
  createdAt: string;
  updatedAt: string;
  createdBy?: string;
}

export interface YouTubeAutomationScheduleServer {
  enabled: boolean;
  videosPerDay: 2 | 3;
  rotationMode?: 'same_topic_3_styles' | 'rotate_topics';
  slotTimesIst: string[];
  defaultLanguage: 'hi' | 'en' | 'alternating';
  defaultAspectRatio: YouTubeAspectRatioServer;
  defaultPrivacyStatus: YouTubePrivacyStatusServer;
  defaultVisualStyle: YouTubeVisualStyleServer;
  durationSec: number;
  topicPool: YouTubeTopicTemplateServer[];
  lastGeneratedDateKey?: string;
  lastAutoRunAt?: string;
  updatedAt: string;
  updatedBy?: string;
}

export interface YouTubeStoreSlice {
  youtubeVideos?: Record<string, YouTubeVideoRecordServer>;
  youtubeSchedule?: YouTubeAutomationScheduleServer;
  updatedAt: string;
}

export interface RegisterYouTubeAutomationDeps<TStore extends YouTubeStoreSlice> {
  withStoreLock: <T>(fn: (store: TStore) => Promise<T> | T) => Promise<T>;
  writeCloudStore: (store: TStore) => Promise<void>;
  verifyAdminRequest: (req: express.Request, store: TStore) => Promise<{ ok: boolean; email?: string; uid?: string }>;
  appBaseUrl: string;
}

const DEFAULT_TOPIC_POOL: YouTubeTopicTemplateServer[] = [
  {
    id: 'topic_cdp_piaget',
    topic: 'UPTET',
    titleTemplate: 'UPTET & CTET 2026: Jean Piaget Cognitive Development Theory Explained | TET MASTER',
    prompt:
      'Explain Jean Piaget 4 stages of cognitive development (Sensorimotor, Preoperational, Concrete Operational, Formal Operational) with clear classroom examples and 1 quick UPTET MCQ check.',
    language: 'hi',
  },
  {
    id: 'topic_ctet_ncf',
    topic: 'CTET',
    titleTemplate: 'CTET Pedagogy 2026: NCF 2005 & NEP 2020 Core Exam Points | TET MASTER',
    prompt:
      'Teach the key principles of NCF 2005 and NEP 2020 5+3+3+4 school structure for CTET Paper 1 & Paper 2 pedagogy with memory tricks.',
    language: 'en',
  },
  {
    id: 'topic_supertet_math',
    topic: 'SUPER_TET',
    titleTemplate: 'Super TET Maths & Reasoning: Number System Shortcut Tricks | TET MASTER',
    prompt:
      'Demonstrate fast exam shortcut tricks for Number System, LCM-HCF, and Percentage questions frequently asked in Super TET PRT.',
    language: 'hi',
  },
  {
    id: 'topic_evs_ecology',
    topic: 'UPTET',
    titleTemplate: 'UPTET EVS Masterclass: Ecosystem, Food Chain & Biodiversity | TET MASTER',
    prompt:
      'Draw and explain ecosystem levels, food chain 10% energy law by Lindeman, and Biosphere Reserves for UPTET Paper 1 EVS.',
    language: 'en',
  },
  {
    id: 'topic_hindi_vyakaran',
    topic: 'TGT_PGT',
    titleTemplate: 'UPTET & TGT Hindi Grammar: Sandhi, Samas & Alankar Revision | TET MASTER',
    prompt:
      'Explain Hindi Grammar Swar Sandhi, Samas types, and key Alankar examples clearly for teaching aspirants.',
    language: 'hi',
  },
  {
    id: 'topic_vygotsky_kohlberg',
    topic: 'CTET',
    titleTemplate: 'Vygotsky ZPD & Kohlberg Moral Development Stages | CTET CDP Revision',
    prompt:
      'Compare Vygotsky Zone of Proximal Development (ZPD & Scaffolding) and Kohlberg 3 levels of moral development for CTET.',
    language: 'en',
  },
  {
    id: 'topic_govt_jobs_update',
    topic: 'GOVT_JOBS',
    titleTemplate: 'Teaching Jobs & Exam Strategy: How to Score 125+ in UPTET & CTET 2026',
    prompt:
      'Share a practical daily study blueprint, subject weightage strategy, and mistake-notebook revision method to qualify UPTET, CTET & Super TET with 125+ marks.',
    language: 'hi',
  },
];

export const DEFAULT_YOUTUBE_SCHEDULE: YouTubeAutomationScheduleServer = {
  enabled: true,
  videosPerDay: 3,
  rotationMode: 'same_topic_3_styles',
  slotTimesIst: ['09:00', '14:00', '19:30'],
  defaultLanguage: 'alternating',
  defaultAspectRatio: '16:9',
  defaultPrivacyStatus: 'public',
  defaultVisualStyle: 'cartoon-teacher',
  durationSec: 20,
  topicPool: DEFAULT_TOPIC_POOL,
  updatedAt: '2026-01-01T00:00:00.000Z',
  updatedBy: 'system-default',
};

const VISUAL_STYLE_SEQUENCE: YouTubeVisualStyleServer[] = [
  'cartoon-teacher',
  'sketchbook',
  'diagram-pro',
];

const VISUAL_STYLE_LABELS: Record<YouTubeVisualStyleServer, string> = {
  'cartoon-teacher': 'Cartoon Teacher',
  sketchbook: 'Sketchbook',
  'diagram-pro': 'Diagram Pro',
};

function sanitizeRecordId(raw?: string): string {
  const clean = String(raw || '')
    .trim()
    .replace(/[^a-zA-Z0-9_-]/g, '_')
    .slice(0, 120);
  return clean || `yt_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;
}

export function extractYouTubeVideoId(raw?: string): string {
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
    if ((parts[0] === 'shorts' || parts[0] === 'embed' || parts[0] === 'live') && parts[1] && /^[a-zA-Z0-9_-]{11}$/.test(parts[1])) {
      return parts[1];
    }
  } catch {
    // ignore malformed URL
  }
  return '';
}

function getIstDateKey(date = new Date()): string {
  const istMs = date.getTime() + 5.5 * 60 * 60 * 1000;
  return new Date(istMs).toISOString().slice(0, 10);
}

function getIstSlotTimes(raw?: unknown, count: 2 | 3 = 3): string[] {
  const defaults = ['09:00', '14:00', '19:30'];
  const arr = Array.isArray(raw) ? raw : defaults;
  const cleaned = arr
    .map((s) => String(s || '').trim())
    .filter((s) => /^\d{2}:\d{2}$/.test(s))
    .slice(0, 3);
  while (cleaned.length < 3) {
    cleaned.push(defaults[cleaned.length]);
  }
  return count === 2 ? [cleaned[0], cleaned[2]] : cleaned;
}

export function normalizeYouTubeSchedule(
  raw?: Partial<YouTubeAutomationScheduleServer> | null,
  updatedBy?: string
): YouTubeAutomationScheduleServer {
  const base = DEFAULT_YOUTUBE_SCHEDULE;
  const videosPerDay: 2 | 3 = raw?.videosPerDay === 2 ? 2 : 3;
  const slotTimesIst = getIstSlotTimes(raw?.slotTimesIst, 3);
  const rawPool = Array.isArray(raw?.topicPool) && raw!.topicPool.length > 0 ? raw!.topicPool : base.topicPool;
  const topicPool: YouTubeTopicTemplateServer[] = rawPool.slice(0, 25).map((item, idx) => {
    const fallback = base.topicPool[idx % base.topicPool.length];
    return {
      id: sanitizeRecordId(item?.id || `topic_${idx + 1}`),
      topic: String(item?.topic || fallback.topic).trim().slice(0, 40) || 'UPTET',
      titleTemplate: String(item?.titleTemplate || fallback.titleTemplate).trim().slice(0, 100) || fallback.titleTemplate,
      prompt: String(item?.prompt || fallback.prompt).trim().slice(0, 500) || fallback.prompt,
      language: item?.language === 'en' ? 'en' : item?.language === 'hi' ? 'hi' : fallback.language,
    };
  });

  const dur = Math.max(10, Math.min(60, Math.round(Number(raw?.durationSec) || base.durationSec)));

  return {
    enabled: raw?.enabled !== false,
    videosPerDay,
    rotationMode: raw?.rotationMode === 'rotate_topics' ? 'rotate_topics' : 'same_topic_3_styles',
    slotTimesIst,
    defaultLanguage:
      raw?.defaultLanguage === 'hi' || raw?.defaultLanguage === 'en' ? raw.defaultLanguage : 'alternating',
    defaultAspectRatio: raw?.defaultAspectRatio === '9:16' ? '9:16' : '16:9',
    defaultPrivacyStatus:
      raw?.defaultPrivacyStatus === 'unlisted' || raw?.defaultPrivacyStatus === 'private'
        ? raw.defaultPrivacyStatus
        : 'public',
    defaultVisualStyle:
      raw?.defaultVisualStyle === 'sketchbook' || raw?.defaultVisualStyle === 'diagram-pro'
        ? raw.defaultVisualStyle
        : 'cartoon-teacher',
    durationSec: dur,
    topicPool,
    lastGeneratedDateKey: raw?.lastGeneratedDateKey ? String(raw.lastGeneratedDateKey).slice(0, 20) : undefined,
    lastAutoRunAt: raw?.lastAutoRunAt ? String(raw.lastAutoRunAt).slice(0, 64) : undefined,
    updatedAt: String(raw?.updatedAt || new Date().toISOString()).slice(0, 64),
    updatedBy: updatedBy || raw?.updatedBy || base.updatedBy,
  };
}

function sanitizeTags(raw: unknown): string[] {
  const fallback = ['UPTET', 'CTET', 'SuperTET', 'TETMaster', 'AaravITSolutions', 'TeachingJobs'];
  if (!Array.isArray(raw)) return fallback;
  const clean = raw
    .map((t) => String(t || '').trim().replace(/^#/, '').slice(0, 40))
    .filter(Boolean)
    .slice(0, 20);
  return clean.length > 0 ? clean : fallback;
}

export function normalizeYouTubeVideoRecord(
  raw: Partial<YouTubeVideoRecordServer>,
  actorEmail?: string
): YouTubeVideoRecordServer {
  const nowIso = new Date().toISOString();
  const hasExplicitUrl = typeof raw.youtubeUrl === 'string';
  const trimmedRawUrl = hasExplicitUrl ? String(raw.youtubeUrl || '').trim() : '';
  const urlYtId = trimmedRawUrl ? extractYouTubeVideoId(trimmedRawUrl) : '';
  const ytId = urlYtId || (hasExplicitUrl && trimmedRawUrl === '' ? '' : extractYouTubeVideoId(raw.youtubeVideoId || ''));
  const id = sanitizeRecordId(raw.id || (ytId ? `yt_${ytId}` : undefined));
  const youtubeUrl = ytId
    ? `https://www.youtube.com/watch?v=${ytId}`
    : trimmedRawUrl.startsWith('https://')
      ? trimmedRawUrl.slice(0, 300)
      : trimmedRawUrl.startsWith('http://')
        ? `https://${trimmedRawUrl.slice(7)}`.slice(0, 300)
        : undefined;
  const shortUrl = ytId ? `https://youtu.be/${ytId}` : raw.shortUrl?.slice(0, 120);
  const autoThumbnail = ytId ? `https://i.ytimg.com/vi/${ytId}/hqdefault.jpg` : undefined;

  const status: YouTubeVideoStatusServer =
    raw.status === 'published' || raw.status === 'scheduled' || raw.status === 'draft_ready' || raw.status === 'failed'
      ? raw.status
      : ytId
        ? 'published'
        : 'scheduled';

  const privacyStatus: YouTubePrivacyStatusServer =
    raw.privacyStatus === 'unlisted' || raw.privacyStatus === 'private' ? raw.privacyStatus : 'public';

  return {
    id,
    ...(ytId ? { youtubeVideoId: ytId } : {}),
    ...(youtubeUrl ? { youtubeUrl } : {}),
    ...(shortUrl ? { shortUrl } : {}),
    ...(raw.channelId ? { channelId: String(raw.channelId).trim().slice(0, 80) } : {}),
    ...(raw.channelTitle ? { channelTitle: String(raw.channelTitle).trim().slice(0, 120) } : {}),
    title: String(raw.title || 'TET MASTER AI Lesson').trim().slice(0, 100) || 'TET MASTER AI Lesson',
    description: String(raw.description || '').trim().slice(0, 4500),
    tags: sanitizeTags(raw.tags),
    topic: String(raw.topic || 'UPTET').trim().slice(0, 40) || 'UPTET',
    prompt: String(raw.prompt || '').trim().slice(0, 1000),
    language: raw.language === 'en' ? 'en' : 'hi',
    aspectRatio: raw.aspectRatio === '9:16' ? '9:16' : '16:9',
    durationSec: Math.max(5, Math.min(180, Math.round(Number(raw.durationSec) || 25))),
    visualStyle:
      raw.visualStyle === 'sketchbook' || raw.visualStyle === 'diagram-pro'
        ? raw.visualStyle
        : 'cartoon-teacher',
    status,
    privacyStatus,
    ...(raw.isExampleVideo ? { isExampleVideo: true } : {}),
    ...(raw.isAutoDaily ? { isAutoDaily: true } : {}),
    ...(raw.scheduleDateKey ? { scheduleDateKey: String(raw.scheduleDateKey).slice(0, 20) } : {}),
    ...(typeof raw.slotIndex === 'number' ? { slotIndex: raw.slotIndex } : {}),
    ...(typeof raw.displayOrder === 'number' && Number.isFinite(raw.displayOrder)
      ? { displayOrder: Math.max(0, Math.round(raw.displayOrder)) }
      : {}),
    ...(raw.scheduledSlotLabel ? { scheduledSlotLabel: String(raw.scheduledSlotLabel).slice(0, 40) } : {}),
    ...(raw.thumbnailUrl
      ? { thumbnailUrl: String(raw.thumbnailUrl).slice(0, 500) }
      : autoThumbnail
        ? { thumbnailUrl: autoThumbnail }
        : {}),
    ...(typeof raw.viewCount === 'number' && Number.isFinite(raw.viewCount) ? { viewCount: raw.viewCount } : {}),
    ...(typeof raw.likeCount === 'number' && Number.isFinite(raw.likeCount) ? { likeCount: raw.likeCount } : {}),
    ...(raw.errorMessage ? { errorMessage: String(raw.errorMessage).slice(0, 400) } : {}),
    ...(raw.notes ? { notes: String(raw.notes).slice(0, 1000) } : {}),
    ...(raw.publishedAt ? { publishedAt: String(raw.publishedAt).slice(0, 64) } : status === 'published' ? { publishedAt: nowIso } : {}),
    createdAt: String(raw.createdAt || nowIso).slice(0, 64),
    updatedAt: nowIso,
    createdBy: raw.createdBy || actorEmail || 'admin',
  };
}

function buildDailySlotVideoDescription(topicTitle: string, prompt: string, appBaseUrl: string): string {
  const cleanOrigin = (appBaseUrl || 'https://ais-pre-3qt67sywo6uanclwpf7hx6-441609729142.asia-northeast1.run.app').replace(/\/+$/, '');
  return (
    `${topicTitle}\n\n` +
    `Lesson Overview: ${prompt}\n\n` +
    `Practice Free Timed Mock Tests, Previous Year Papers (2013-2026), and Download PDF Score Cards on TET MASTER:\n` +
    `${cleanOrigin}/?utm_source=youtube&utm_medium=daily_ai_video&utm_campaign=aarav_it_solutions_daily\n\n` +
    `Subscribe to @Aarav_IT_Solutions_officials for 2-3 Daily AI Exam Prep Videos.\n` +
    `#UPTET #CTET #SuperTET #TGT #PGT #TETMASTER #AaravITSolutions`
  );
}

export interface PrepareTodaySlotsOptions {
  mode?: 'same_topic_3_styles' | 'rotate_topics';
  forceRefreshPending?: boolean;
  topic?: string;
  title?: string;
  prompt?: string;
  language?: 'hi' | 'en' | 'alternating';
  privacyStatus?: YouTubePrivacyStatusServer;
  aspectRatio?: YouTubeAspectRatioServer;
  durationSec?: number;
}

function stripStyleSuffix(title: string): string {
  return title
    .replace(/\s*\[(Cartoon Teacher|Sketchbook|Diagram Pro)\]\s*$/i, '')
    .trim();
}

export function ensureDailyYouTubeSlotsInStore<TStore extends YouTubeStoreSlice>(
  store: TStore,
  appBaseUrl: string,
  dateKey = getIstDateKey(),
  options?: PrepareTodaySlotsOptions
): { createdCount: number; updatedCount: number; slots: YouTubeVideoRecordServer[] } {
  if (!store.youtubeVideos) store.youtubeVideos = {};
  const schedule = normalizeYouTubeSchedule(store.youtubeSchedule);
  store.youtubeSchedule = schedule;

  const effectiveMode =
    options?.mode || schedule.rotationMode || 'same_topic_3_styles';
  const targetCount: 2 | 3 =
    effectiveMode === 'same_topic_3_styles' ? 3 : schedule.videosPerDay;
  const activeSlotTimes = getIstSlotTimes(schedule.slotTimesIst, targetCount);
  const existingForToday = Object.values(store.youtubeVideos).filter(
    (v) => v.scheduleDateKey === dateKey && v.isAutoDaily
  );

  const daySeed = Number(dateKey.replace(/-/g, '')) || 1;
  const anchorTemplate = schedule.topicPool[daySeed % schedule.topicPool.length];
  let createdCount = 0;
  let updatedCount = 0;

  for (let i = 0; i < targetCount; i++) {
    const slotNum = i + 1;
    const recordId = `daily_${dateKey.replace(/-/g, '')}_slot_${slotNum}`;
    const existingSlot =
      store.youtubeVideos[recordId] ||
      existingForToday.find((v) => v.slotIndex === slotNum);

    if (existingSlot && existingSlot.status === 'published') {
      continue;
    }
    if (existingSlot && !options?.forceRefreshPending) {
      continue;
    }

    const poolIdx =
      effectiveMode === 'same_topic_3_styles'
        ? daySeed % schedule.topicPool.length
        : (daySeed + i) % schedule.topicPool.length;
    const tpl = schedule.topicPool[poolIdx] || anchorTemplate;

    const slotTopic =
      (effectiveMode === 'same_topic_3_styles' && options?.topic?.trim()) || tpl.topic;
    const slotPrompt =
      (effectiveMode === 'same_topic_3_styles' && options?.prompt?.trim()) || tpl.prompt;

    const visualStyle: YouTubeVisualStyleServer =
      effectiveMode === 'same_topic_3_styles'
        ? VISUAL_STYLE_SEQUENCE[i % VISUAL_STYLE_SEQUENCE.length]
        : schedule.defaultVisualStyle;
    const styleLabel = VISUAL_STYLE_LABELS[visualStyle];

    const effectiveLangPref = options?.language || schedule.defaultLanguage;
    const lang: 'hi' | 'en' =
      effectiveLangPref === 'hi' || effectiveLangPref === 'en'
        ? effectiveLangPref
        : slotNum % 2 === 1
          ? 'hi'
          : 'en';

    const rawBaseTitle = stripStyleSuffix(
      (effectiveMode === 'same_topic_3_styles' && options?.title?.trim()) || tpl.titleTemplate
    );
    const title =
      effectiveMode === 'same_topic_3_styles'
        ? `${rawBaseTitle.slice(0, Math.max(20, 96 - styleLabel.length - 3))} [${styleLabel}]`
        : rawBaseTitle.slice(0, 100);

    const slotTime = activeSlotTimes[i] || activeSlotTimes[0];
    const effectivePrivacy = options?.privacyStatus || schedule.defaultPrivacyStatus;
    const effectiveAspect = options?.aspectRatio || schedule.defaultAspectRatio;
    const effectiveDuration = Math.max(
      10,
      Math.min(60, Math.round(Number(options?.durationSec) || schedule.durationSec))
    );
    const description = buildDailySlotVideoDescription(
      title,
      `${slotPrompt} (Visual Style: ${styleLabel})`,
      appBaseUrl
    );

    const record = normalizeYouTubeVideoRecord(
      {
        ...(existingSlot || {}),
        id: existingSlot?.id || recordId,
        title,
        description,
        tags: [slotTopic, styleLabel.replace(/\s+/g, ''), 'UPTET', 'CTET', 'SuperTET', 'TETMaster', 'AaravITSolutions'],
        topic: slotTopic,
        prompt: slotPrompt,
        language: lang,
        aspectRatio: effectiveAspect,
        durationSec: effectiveDuration,
        visualStyle,
        status: 'scheduled',
        privacyStatus: effectivePrivacy,
        isAutoDaily: true,
        scheduleDateKey: dateKey,
        slotIndex: slotNum,
        scheduledSlotLabel: `${slotTime} IST`,
        errorMessage: undefined,
        notes:
          effectiveMode === 'same_topic_3_styles'
            ? `Same-topic 3-style series (${styleLabel} · ${slotNum}/${targetCount}) scheduled for ${dateKey} at ${slotTime} IST`
            : `Automated daily batch (${slotNum}/${targetCount}) scheduled for ${dateKey} at ${slotTime} IST`,
      },
      'daily-scheduler'
    );

    store.youtubeVideos[record.id] = record;
    if (existingSlot) {
      updatedCount += 1;
    } else {
      createdCount += 1;
    }
  }

  schedule.lastGeneratedDateKey = dateKey;
  schedule.lastAutoRunAt = new Date().toISOString();
  store.youtubeSchedule = schedule;

  const slots = Object.values(store.youtubeVideos)
    .filter((v) => v.scheduleDateKey === dateKey)
    .sort((a, b) => (a.slotIndex || 0) - (b.slotIndex || 0));

  return { createdCount, updatedCount, slots };
}

export function registerYouTubeAutomationRoutes<TStore extends YouTubeStoreSlice>(
  app: express.Application,
  deps: RegisterYouTubeAutomationDeps<TStore>
): void {
  const { withStoreLock, writeCloudStore, verifyAdminRequest, appBaseUrl } = deps;

  // Prepare today's 2-3 daily slots on startup if daily automation is enabled
  void withStoreLock(async (store) => {
    const schedule = normalizeYouTubeSchedule(store.youtubeSchedule);
    store.youtubeSchedule = schedule;
    if (!store.youtubeVideos) store.youtubeVideos = {};
    if (schedule.enabled) {
      const { createdCount } = ensureDailyYouTubeSlotsInStore(store, appBaseUrl);
      if (createdCount > 0) {
        store.updatedAt = new Date().toISOString();
        await writeCloudStore(store);
      }
    }
  }).catch((err) => {
    console.warn('Initial YouTube daily slot check skipped:', err);
  });

  // Periodic background check every 15 minutes to keep daily 2-3 slots prepared on day rollover
  const timer = setInterval(() => {
    void withStoreLock(async (store) => {
      const schedule = normalizeYouTubeSchedule(store.youtubeSchedule);
      if (!schedule.enabled) return;
      const todayKey = getIstDateKey();
      const { createdCount } = ensureDailyYouTubeSlotsInStore(store, appBaseUrl, todayKey);
      if (createdCount > 0) {
        store.updatedAt = new Date().toISOString();
        await writeCloudStore(store);
      }
    }).catch((err) => {
      console.warn('YouTube daily scheduler interval notice:', err);
    });
  }, 15 * 60 * 1000);
  if (typeof (timer as any)?.unref === 'function') {
    (timer as any).unref();
  }

  const sortYouTubeVideosByPriority = (a: YouTubeVideoRecordServer, b: YouTubeVideoRecordServer): number => {
    const aOrder =
      typeof a.displayOrder === 'number' && Number.isFinite(a.displayOrder)
        ? a.displayOrder
        : Number.MAX_SAFE_INTEGER;
    const bOrder =
      typeof b.displayOrder === 'number' && Number.isFinite(b.displayOrder)
        ? b.displayOrder
        : Number.MAX_SAFE_INTEGER;
    if (aOrder !== bOrder) return aOrder - bOrder;
    return Date.parse(b.publishedAt || b.updatedAt || b.createdAt) - Date.parse(a.publishedAt || a.updatedAt || a.createdAt);
  };

  // Public feed of latest / prioritized published YouTube videos (no PII)
  app.get('/api/youtube/videos/public', async (_req, res) => {
    try {
      const videos = await withStoreLock((store) => {
        const list = Object.values(store.youtubeVideos || {})
          .filter((v) => v.status === 'published' && v.privacyStatus === 'public' && v.youtubeUrl)
          .sort(sortYouTubeVideosByPriority)
          .slice(0, 6)
          .map((v) => ({
            id: v.id,
            youtubeVideoId: v.youtubeVideoId,
            youtubeUrl: v.youtubeUrl,
            shortUrl: v.shortUrl,
            title: v.title,
            topic: v.topic,
            language: v.language,
            aspectRatio: v.aspectRatio,
            thumbnailUrl: v.thumbnailUrl,
            displayOrder: v.displayOrder,
            publishedAt: v.publishedAt,
            isExampleVideo: v.isExampleVideo,
            isAutoDaily: v.isAutoDaily,
          }));
        return list;
      });
      res.json({
        ok: true,
        channelHandle: '@Aarav_IT_Solutions_officials',
        channelUrl: 'https://www.youtube.com/@Aarav_IT_Solutions_officials?sub_confirmation=1',
        videos,
      });
    } catch (err) {
      console.error('Public YouTube videos fetch error:', err);
      res.status(500).json({ ok: false, error: 'Could not load YouTube videos.' });
    }
  });

  // Safe YouTube oEmbed metadata lookup (strictly 11-char videoId validated) for admin preview verification
  app.get('/api/youtube/oembed', async (req, res) => {
    try {
      const rawInput = String(req.query.videoId || req.query.url || '').trim();
      const videoId = extractYouTubeVideoId(rawInput);
      if (!videoId || !/^[a-zA-Z0-9_-]{11}$/.test(videoId)) {
        res.status(400).json({ ok: false, error: 'Valid YouTube video URL or 11-character ID is required.' });
        return;
      }

      const fallbackThumb = `https://i.ytimg.com/vi/${videoId}/hqdefault.jpg`;
      const oembedTarget = `https://www.youtube.com/oembed?url=${encodeURIComponent(
        `https://www.youtube.com/watch?v=${videoId}`
      )}&format=json`;

      const controller = new AbortController();
      const timeout = setTimeout(() => controller.abort(), 4500);
      try {
        const ytRes = await fetch(oembedTarget, { signal: controller.signal });
        if (ytRes.ok) {
          const data = (await ytRes.json()) as {
            title?: string;
            author_name?: string;
            thumbnail_url?: string;
          };
          res.json({
            ok: true,
            videoId,
            title: String(data.title || '').trim(),
            authorName: String(data.author_name || '').trim(),
            thumbnailUrl: String(data.thumbnail_url || fallbackThumb).trim() || fallbackThumb,
            verified: Boolean(data.title),
          });
          return;
        }
      } catch {
        // graceful fallback below
      } finally {
        clearTimeout(timeout);
      }

      res.json({
        ok: true,
        videoId,
        title: '',
        authorName: '',
        thumbnailUrl: fallbackThumb,
        verified: false,
      });
    } catch (err) {
      console.error('YouTube oEmbed preview lookup error:', err);
      res.status(500).json({ ok: false, error: 'Could not verify YouTube video metadata.' });
    }
  });

  // Admin Console: Get all stored videos + schedule
  app.get('/api/youtube/admin/state', async (req, res) => {
    try {
      const payload = await withStoreLock(async (store) => {
        const auth = await verifyAdminRequest(req, store);
        if (!auth.ok) return { forbidden: true as const };

        const schedule = normalizeYouTubeSchedule(store.youtubeSchedule);
        const videos = Object.values(store.youtubeVideos || {}).sort(sortYouTubeVideosByPriority);
        return {
          forbidden: false as const,
          todayDateKey: getIstDateKey(),
          channelHandle: '@Aarav_IT_Solutions_officials',
          channelUrl: 'https://www.youtube.com/@Aarav_IT_Solutions_officials?sub_confirmation=1',
          schedule,
          videos,
        };
      });

      if (payload.forbidden) {
        res.status(403).json({ ok: false, error: 'Admin privileges required.' });
        return;
      }

      res.json({ ok: true, ...payload });
    } catch (err) {
      console.error('Admin YouTube state fetch error:', err);
      res.status(500).json({ ok: false, error: 'Failed to load YouTube admin state.' });
    }
  });

  // Admin Console: Save / Register a video record (from direct YouTube upload or manual link)
  app.post('/api/youtube/admin/videos', async (req, res) => {
    try {
      const body = (req.body || {}) as Partial<YouTubeVideoRecordServer>;
      const outcome = await withStoreLock(async (store) => {
        const auth = await verifyAdminRequest(req, store);
        if (!auth.ok) return { forbidden: true as const };

        if (!store.youtubeVideos) store.youtubeVideos = {};
        const existing = body.id ? store.youtubeVideos[body.id] : undefined;
        const normalized = normalizeYouTubeVideoRecord(
          {
            ...existing,
            ...body,
            createdAt: existing?.createdAt || body.createdAt,
          },
          auth.email
        );

        store.youtubeVideos[normalized.id] = normalized;
        store.updatedAt = new Date().toISOString();
        await writeCloudStore(store);

        return { forbidden: false as const, video: normalized };
      });

      if (outcome.forbidden) {
        res.status(403).json({ ok: false, error: 'Admin privileges required.' });
        return;
      }

      res.json({ ok: true, video: outcome.video });
    } catch (err) {
      console.error('Admin YouTube video save error:', err);
      res.status(500).json({ ok: false, error: 'Could not save YouTube video record.' });
    }
  });

  // Admin Console: Persist manual/drag-and-drop display order priority for front-end YouTube feed
  app.put('/api/youtube/admin/videos/reorder', async (req, res) => {
    try {
      const rawOrderedIds = (req.body as { orderedIds?: unknown })?.orderedIds;
      if (!Array.isArray(rawOrderedIds) || rawOrderedIds.length === 0) {
        res.status(400).json({ ok: false, error: 'orderedIds array is required.' });
        return;
      }

      const orderedIds = Array.from(
        new Set(
          rawOrderedIds
            .map((id) => sanitizeRecordId(String(id || '')))
            .filter(Boolean)
        )
      );

      const outcome = await withStoreLock(async (store) => {
        const auth = await verifyAdminRequest(req, store);
        if (!auth.ok) return { forbidden: true as const };

        if (!store.youtubeVideos) store.youtubeVideos = {};
        const existingOrdered = Object.values(store.youtubeVideos).sort(sortYouTubeVideosByPriority);

        const rankList: string[] = [];
        const seen = new Set<string>();
        for (const id of orderedIds) {
          if (store.youtubeVideos[id] && !seen.has(id)) {
            seen.add(id);
            rankList.push(id);
          }
        }
        for (const rec of existingOrdered) {
          if (!seen.has(rec.id)) {
            seen.add(rec.id);
            rankList.push(rec.id);
          }
        }

        const nowIso = new Date().toISOString();
        rankList.forEach((id, idx) => {
          const rec = store.youtubeVideos![id];
          if (rec) {
            store.youtubeVideos![id] = {
              ...rec,
              displayOrder: idx,
              updatedAt: nowIso,
            };
          }
        });

        store.updatedAt = nowIso;
        await writeCloudStore(store);

        const videos = Object.values(store.youtubeVideos).sort(sortYouTubeVideosByPriority);
        const publicVideos = videos
          .filter((v) => v.status === 'published' && v.privacyStatus === 'public' && v.youtubeUrl)
          .slice(0, 6)
          .map((v) => ({
            id: v.id,
            youtubeVideoId: v.youtubeVideoId,
            youtubeUrl: v.youtubeUrl,
            shortUrl: v.shortUrl,
            title: v.title,
            topic: v.topic,
            language: v.language,
            aspectRatio: v.aspectRatio,
            thumbnailUrl: v.thumbnailUrl,
            displayOrder: v.displayOrder,
            publishedAt: v.publishedAt,
            isExampleVideo: v.isExampleVideo,
            isAutoDaily: v.isAutoDaily,
          }));

        return { forbidden: false as const, videos, publicVideos };
      });

      if (outcome.forbidden) {
        res.status(403).json({ ok: false, error: 'Admin privileges required.' });
        return;
      }

      res.json({ ok: true, videos: outcome.videos, publicVideos: outcome.publicVideos });
    } catch (err) {
      console.error('Admin YouTube reorder error:', err);
      res.status(500).json({ ok: false, error: 'Could not save video display priority order.' });
    }
  });

  // Admin Console: Edit & Update an existing stored video (and optionally push snippet/status update to YouTube API)
  app.put('/api/youtube/admin/videos/:id', async (req, res) => {
    try {
      const id = sanitizeRecordId(req.params.id);
      const body = (req.body || {}) as Partial<YouTubeVideoRecordServer> & {
        syncToYouTube?: boolean;
      };
      const ytAccessToken = String(req.headers['x-youtube-access-token'] || '').trim();

      const preCheck = await withStoreLock(async (store) => {
        const auth = await verifyAdminRequest(req, store);
        if (!auth.ok) return { status: 403 as const };
        const existing = store.youtubeVideos?.[id];
        if (!existing) return { status: 404 as const };
        return { status: 200 as const, auth, existing };
      });

      if (preCheck.status === 403) {
        res.status(403).json({ ok: false, error: 'Admin privileges required.' });
        return;
      }
      if (preCheck.status === 404) {
        res.status(404).json({ ok: false, error: 'Video record not found.' });
        return;
      }

      const nextUrlYtId =
        typeof body.youtubeUrl === 'string' ? extractYouTubeVideoId(body.youtubeUrl) : undefined;
      const urlChangedVideoId =
        typeof body.youtubeUrl === 'string' && nextUrlYtId !== preCheck.existing.youtubeVideoId;

      const mergedCandidate = normalizeYouTubeVideoRecord(
        {
          ...preCheck.existing,
          ...body,
          ...(urlChangedVideoId
            ? {
                youtubeVideoId: nextUrlYtId || undefined,
                thumbnailUrl:
                  body.thumbnailUrl ||
                  (nextUrlYtId ? `https://i.ytimg.com/vi/${nextUrlYtId}/hqdefault.jpg` : undefined),
              }
            : {}),
          id,
          createdAt: preCheck.existing.createdAt,
        },
        preCheck.auth.email
      );

      let youtubeSynced = false;
      let youtubeSyncWarning: string | undefined;

      if (body.syncToYouTube && mergedCandidate.youtubeVideoId && ytAccessToken) {
        try {
          const ytRes = await fetch(
            'https://www.googleapis.com/youtube/v3/videos?part=snippet,status',
            {
              method: 'PUT',
              headers: {
                Authorization: `Bearer ${ytAccessToken}`,
                'Content-Type': 'application/json',
              },
              body: JSON.stringify({
                id: mergedCandidate.youtubeVideoId,
                snippet: {
                  title: mergedCandidate.title,
                  description: mergedCandidate.description,
                  tags: mergedCandidate.tags,
                  categoryId: '27',
                },
                status: {
                  privacyStatus: mergedCandidate.privacyStatus,
                },
              }),
            }
          );
          if (ytRes.ok) {
            youtubeSynced = true;
          } else {
            const errText = await ytRes.text().catch(() => '');
            youtubeSyncWarning = `YouTube update returned HTTP ${ytRes.status}: ${errText.slice(0, 180)}`;
          }
        } catch (ytErr: any) {
          youtubeSyncWarning = ytErr?.message || 'Could not reach YouTube Data API.';
        }
      }

      const saved = await withStoreLock(async (store) => {
        if (!store.youtubeVideos) store.youtubeVideos = {};
        store.youtubeVideos[id] = mergedCandidate;
        store.updatedAt = new Date().toISOString();
        await writeCloudStore(store);
        return mergedCandidate;
      });

      res.json({
        ok: true,
        video: saved,
        youtubeSynced,
        ...(youtubeSyncWarning ? { youtubeSyncWarning } : {}),
      });
    } catch (err) {
      console.error('Admin YouTube video update error:', err);
      res.status(500).json({ ok: false, error: 'Failed to update YouTube video record.' });
    }
  });

  // Admin Console: Delete video record from Admin Vault
  app.delete('/api/youtube/admin/videos/:id', async (req, res) => {
    try {
      const id = sanitizeRecordId(req.params.id);
      const outcome = await withStoreLock(async (store) => {
        const auth = await verifyAdminRequest(req, store);
        if (!auth.ok) return { forbidden: true as const };
        if (store.youtubeVideos && store.youtubeVideos[id]) {
          delete store.youtubeVideos[id];
          store.updatedAt = new Date().toISOString();
          await writeCloudStore(store);
        }
        return { forbidden: false as const };
      });

      if (outcome.forbidden) {
        res.status(403).json({ ok: false, error: 'Admin privileges required.' });
        return;
      }

      res.json({ ok: true, deletedId: id });
    } catch (err) {
      console.error('Admin YouTube video delete error:', err);
      res.status(500).json({ ok: false, error: 'Failed to delete YouTube video record.' });
    }
  });

  // Admin Console: Save Daily 2-3 Videos Automation Schedule Settings
  app.put('/api/youtube/admin/schedule', async (req, res) => {
    try {
      const body = (req.body || {}) as Partial<YouTubeAutomationScheduleServer>;
      const outcome = await withStoreLock(async (store) => {
        const auth = await verifyAdminRequest(req, store);
        if (!auth.ok) return { forbidden: true as const };

        const normalized = normalizeYouTubeSchedule(
          {
            ...store.youtubeSchedule,
            ...body,
            updatedAt: new Date().toISOString(),
          },
          auth.email
        );
        store.youtubeSchedule = normalized;
        if (normalized.enabled) {
          ensureDailyYouTubeSlotsInStore(store, appBaseUrl);
        }
        store.updatedAt = new Date().toISOString();
        await writeCloudStore(store);

        const videos = Object.values(store.youtubeVideos || {}).sort(sortYouTubeVideosByPriority);

        return { forbidden: false as const, schedule: store.youtubeSchedule, videos };
      });

      if (outcome.forbidden) {
        res.status(403).json({ ok: false, error: 'Admin privileges required.' });
        return;
      }

      res.json({ ok: true, schedule: outcome.schedule, videos: outcome.videos });
    } catch (err) {
      console.error('Admin YouTube schedule save error:', err);
      res.status(500).json({ ok: false, error: 'Failed to save YouTube daily schedule.' });
    }
  });

  // Admin Console: Prepare / Refresh today's 2-3 Daily Video Slots (supports same-topic 3 visual styles)
  app.post('/api/youtube/admin/schedule/prepare-today', async (req, res) => {
    try {
      const body = (req.body || {}) as PrepareTodaySlotsOptions;
      const outcome = await withStoreLock(async (store) => {
        const auth = await verifyAdminRequest(req, store);
        if (!auth.ok) return { forbidden: true as const };

        if (body.mode === 'same_topic_3_styles' || body.mode === 'rotate_topics') {
          store.youtubeSchedule = normalizeYouTubeSchedule(
            {
              ...store.youtubeSchedule,
              rotationMode: body.mode,
              videosPerDay: body.mode === 'same_topic_3_styles' ? 3 : store.youtubeSchedule?.videosPerDay,
              updatedAt: new Date().toISOString(),
            },
            auth.email
          );
        }

        const todayKey = getIstDateKey();
        const { createdCount, updatedCount, slots } = ensureDailyYouTubeSlotsInStore(
          store,
          appBaseUrl,
          todayKey,
          body
        );
        store.updatedAt = new Date().toISOString();
        await writeCloudStore(store);

        const videos = Object.values(store.youtubeVideos || {}).sort(sortYouTubeVideosByPriority);
        return {
          forbidden: false as const,
          todayDateKey: todayKey,
          createdCount,
          updatedCount,
          slots,
          videos,
          schedule: store.youtubeSchedule,
        };
      });

      if (outcome.forbidden) {
        res.status(403).json({ ok: false, error: 'Admin privileges required.' });
        return;
      }

      res.json({ ok: true, ...outcome });
    } catch (err) {
      console.error('Admin YouTube prepare-today error:', err);
      res.status(500).json({ ok: false, error: 'Failed to prepare daily YouTube slots.' });
    }
  });
}

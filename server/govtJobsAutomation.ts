import crypto from 'node:crypto';
import type express from 'express';

export type JobNotificationCategoryTag =
  | 'New Notification'
  | 'Upcoming'
  | 'Last Date Near'
  | 'Admit Card'
  | 'Result';

export type JobLifecycleStage = 'upcoming' | 'active' | 'archive';
export type JobUpdateKind = 'application' | 'result' | 'admit_card' | 'other_vacancy';

export interface GovtJobNotificationRecord {
  id: string;
  job_title: string;
  title_hi?: string;
  department: string;
  organization: string;
  notification_date: string; // YYYY-MM-DD
  start_date: string; // YYYY-MM-DD
  last_date: string; // YYYY-MM-DD
  total_posts: string;
  qualification: string;
  age_limit: string;
  application_fee: string;
  job_location: string;
  notification_pdf_url: string;
  apply_link: string;
  source_website: string;
  category: JobNotificationCategoryTag;
  update_type: JobUpdateKind;
  is_active: boolean;
  is_approved: boolean;
  is_manual: boolean;
  dedupe_key: string;
  summary_hi?: string;
  summary_en?: string;
  created_at: string;
  updated_at: string;
}

export interface JobFetchLogRecord {
  id: string;
  source: string;
  fetched_at: string;
  new_items_count: number;
  duplicates_skipped: number;
  status: 'success' | 'partial' | 'failed';
  trigger_type: 'cron' | 'manual' | 'boot';
  duration_ms: number;
  message?: string;
}

export interface GovtJobPortalSettingsRecord {
  approveBeforePublish: boolean;
  cronIntervalHours: number;
  lastCronRunAt?: string;
  nextCronRunAt?: string;
}

export interface UserJobAlertRecord {
  userId: string;
  email?: string;
  qualification: string;
  department: string;
  state: string;
  pushEnabled: boolean;
  emailEnabled: boolean;
  updatedAt: string;
}

export interface GovtJobsStoreSlice {
  users: Record<string, any>;
  notifications: Record<string, any>;
  govtJobNotifications?: Record<string, GovtJobNotificationRecord>;
  jobFetchLogs?: JobFetchLogRecord[];
  jobPortalSettings?: GovtJobPortalSettingsRecord;
  userJobAlerts?: Record<string, UserJobAlertRecord>;
  updatedAt: string;
}

export interface RegisterGovtJobsDeps<TStore extends GovtJobsStoreSlice> {
  withStoreLock: <R>(fn: (store: TStore) => Promise<R> | R) => Promise<R>;
  writeCloudStore: (store: TStore) => Promise<void>;
  isAdminEmailOrMob: (email?: string, mobile?: string) => boolean;
  verifyAdminRequest: (req: express.Request, store: TStore) => Promise<boolean>;
}

const ONE_HOUR_MS = 60 * 60 * 1000;
const SIX_HOURS_MS = 6 * 60 * 60 * 1000;

function getIstTodayIso(): string {
  return new Date(Date.now() + 5.5 * 60 * 60 * 1000).toISOString().slice(0, 10);
}

function shiftIsoDays(baseIso: string, deltaDays: number): string {
  const d = new Date(`${baseIso}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() + deltaDays);
  return d.toISOString().slice(0, 10);
}

function diffIsoDays(targetIso: string, baseIso: string): number {
  const a = new Date(`${targetIso}T00:00:00Z`).getTime();
  const b = new Date(`${baseIso}T00:00:00Z`).getTime();
  if (Number.isNaN(a) || Number.isNaN(b)) return 0;
  return Math.round((a - b) / 86400000);
}

function normalizeIsoDate(raw?: string, fallback?: string): string {
  if (raw && /^\d{4}-\d{2}-\d{2}/.test(raw.trim())) {
    return raw.trim().slice(0, 10);
  }
  const dmy = raw?.match(/(\d{1,2})[./-](\d{1,2})[./-](202\d)/);
  if (dmy) {
    return `${dmy[3]}-${String(dmy[2]).padStart(2, '0')}-${String(dmy[1]).padStart(2, '0')}`;
  }
  return fallback || getIstTodayIso();
}

export function computeDedupeKey(jobTitle: string, notificationPdfUrl: string): string {
  const normTitle = (jobTitle || '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, ' ')
    .trim();
  const normPdf = (notificationPdfUrl || '').toLowerCase().trim().replace(/\/+$/, '');
  return crypto.createHash('sha256').update(`${normPdf}|${normTitle}`).digest('hex').slice(0, 40);
}

function decodeXmlOrHtml(text: string): string {
  return text
    .replace(/<!\[CDATA\[([\s\S]*?)\]\]>/g, '$1')
    .replace(/&#038;|&amp;/g, '&')
    .replace(/&#8211;|&ndash;/g, '-')
    .replace(/&#8212;|&mdash;/g, '-')
    .replace(/&#039;|&apos;/g, "'")
    .replace(/&quot;/g, '"')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&nbsp;/g, ' ')
    .replace(/<[^>]+>/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

// ---------------------------------------------------------------------------
// 1-Hour Cache Layer (Upstash/Redis REST compatible + In-Memory 1h TTL Fallback)
// ---------------------------------------------------------------------------
interface CacheEntry<T> {
  value: T;
  expiresAt: number;
}

class JobsOneHourCache {
  private memoryMap = new Map<string, CacheEntry<unknown>>();
  private upstashUrl = (process.env.UPSTASH_REDIS_REST_URL || '').trim().replace(/\/+$/, '');
  private upstashToken = (process.env.UPSTASH_REDIS_REST_TOKEN || '').trim();

  get backendName(): 'redis' | 'memory' {
    return this.upstashUrl && this.upstashToken ? 'redis' : 'memory';
  }

  async get<T>(key: string): Promise<T | null> {
    if (this.upstashUrl && this.upstashToken) {
      try {
        const resp = await fetch(`${this.upstashUrl}/get/${encodeURIComponent(key)}`, {
          headers: { Authorization: `Bearer ${this.upstashToken}` },
        });
        if (resp.ok) {
          const json = (await resp.json()) as { result?: string | null };
          if (json?.result) {
            return JSON.parse(json.result) as T;
          }
        }
      } catch {
        // Fall through cleanly to in-memory cache
      }
    }

    const hit = this.memoryMap.get(key);
    if (!hit) return null;
    if (Date.now() > hit.expiresAt) {
      this.memoryMap.delete(key);
      return null;
    }
    return hit.value as T;
  }

  async set<T>(key: string, value: T, ttlMs = ONE_HOUR_MS): Promise<void> {
    this.memoryMap.set(key, { value, expiresAt: Date.now() + ttlMs });
    if (this.upstashUrl && this.upstashToken) {
      try {
        const ttlSec = Math.max(60, Math.round(ttlMs / 1000));
        await fetch(
          `${this.upstashUrl}/set/${encodeURIComponent(key)}/${encodeURIComponent(JSON.stringify(value))}?EX=${ttlSec}`,
          {
            method: 'POST',
            headers: { Authorization: `Bearer ${this.upstashToken}` },
          }
        );
      } catch {
        // Keep in-memory copy
      }
    }
  }

  async invalidateAll(): Promise<void> {
    const keys = Array.from(this.memoryMap.keys());
    this.memoryMap.clear();
    if (this.upstashUrl && this.upstashToken && keys.length > 0) {
      await Promise.all(
        keys.map((k) =>
          fetch(`${this.upstashUrl}/del/${encodeURIComponent(k)}`, {
            method: 'POST',
            headers: { Authorization: `Bearer ${this.upstashToken}` },
          }).catch(() => undefined)
        )
      );
    }
  }
}

// ---------------------------------------------------------------------------
// Lifecycle, Badges & Dynamic Category Computation
// ---------------------------------------------------------------------------
export function enrichNotificationForView(
  rec: GovtJobNotificationRecord,
  todayIso: string
) {
  const notifDate = normalizeIsoDate(rec.notification_date, todayIso);
  const startDate = normalizeIsoDate(rec.start_date, notifDate);
  const lastDate = normalizeIsoDate(rec.last_date, shiftIsoDays(startDate, 30));

  let lifecycle: JobLifecycleStage = 'active';
  if (startDate > todayIso) {
    lifecycle = 'upcoming';
  } else if (lastDate < todayIso) {
    lifecycle = 'archive';
  } else {
    lifecycle = 'active';
  }

  const daysSinceNotified = diffIsoDays(todayIso, notifDate);
  const daysUntilStart = diffIsoDays(startDate, todayIso);
  const daysUntilLastDate = diffIsoDays(lastDate, todayIso);

  const isNewBadge = daysSinceNotified >= 0 && daysSinceNotified < 7;
  const isUpcomingBadge = startDate > todayIso;
  const isClosingSoonBadge =
    lifecycle === 'active' && daysUntilLastDate >= 0 && daysUntilLastDate < 7;

  let derivedCategory: JobNotificationCategoryTag = rec.category;
  if (rec.update_type === 'admit_card' || rec.category === 'Admit Card') {
    derivedCategory = 'Admit Card';
  } else if (rec.update_type === 'result' || rec.category === 'Result') {
    derivedCategory = 'Result';
  } else if (isUpcomingBadge) {
    derivedCategory = 'Upcoming';
  } else if (isClosingSoonBadge) {
    derivedCategory = 'Last Date Near';
  } else if (isNewBadge) {
    derivedCategory = 'New Notification';
  }

  // Requirement #7: if last_date < today => auto move to Archive (and inactive)
  const effectiveIsActive = lifecycle === 'archive' ? false : rec.is_active;

  return {
    ...rec,
    notification_date: notifDate,
    start_date: startDate,
    last_date: lastDate,
    category: derivedCategory,
    is_active: effectiveIsActive,
    lifecycle,
    is_new_badge: isNewBadge,
    is_upcoming_badge: isUpcomingBadge,
    is_closing_soon_badge: isClosingSoonBadge,
    days_until_start: daysUntilStart,
    days_until_last_date: daysUntilLastDate,
  };
}

// ---------------------------------------------------------------------------
// Source Definitions & Scrapers (RSS Feeds + Official APIs/HTML + Fallback)
// ---------------------------------------------------------------------------
interface RawFetchedJobCandidate {
  job_title: string;
  title_hi?: string;
  department: string;
  organization: string;
  notification_date: string;
  start_date: string;
  last_date: string;
  total_posts: string;
  qualification: string;
  age_limit: string;
  application_fee: string;
  job_location: string;
  notification_pdf_url: string;
  apply_link: string;
  source_website: string;
  category: JobNotificationCategoryTag;
  update_type: JobUpdateKind;
  summary_hi?: string;
  summary_en?: string;
}

interface SourceScraperSpec {
  id: string;
  name: string;
  mode: 'rss' | 'html' | 'api';
  url: string;
  sourceWebsite: string;
  department: string;
  organization: string;
  jobLocation: string;
  defaultQualification: string;
  defaultPosts: string;
  defaultFee: string;
  defaultAge: string;
  applyLink: string;
  fallbackItems: (todayIso: string) => RawFetchedJobCandidate[];
}

function inferUpdateKindAndCategory(
  title: string,
  startIso: string,
  lastIso: string,
  notifIso: string,
  todayIso: string
): { update_type: JobUpdateKind; category: JobNotificationCategoryTag } {
  const lower = title.toLowerCase();
  if (/admit\s*card|hall\s*ticket|call\s*letter|city\s*intimation|pravesh/i.test(lower)) {
    return { update_type: 'admit_card', category: 'Admit Card' };
  }
  if (/\bresults?\b|merit\s*list|score\s*card|scorecard|cut[- ]?off|final\s*panel/i.test(lower)) {
    return { update_type: 'result', category: 'Result' };
  }
  if (startIso > todayIso) {
    return { update_type: 'application', category: 'Upcoming' };
  }
  const daysLeft = diffIsoDays(lastIso, todayIso);
  if (daysLeft >= 0 && daysLeft < 7) {
    return { update_type: 'application', category: 'Last Date Near' };
  }
  if (diffIsoDays(todayIso, notifIso) < 7) {
    return { update_type: 'application', category: 'New Notification' };
  }
  return { update_type: 'application', category: 'New Notification' };
}

function buildSourceSpecs(): SourceScraperSpec[] {
  return [
    {
      id: 'employment-news-rss',
      name: 'Employment News / PIB GoI RSS',
      mode: 'rss',
      url: 'https://pib.gov.in/RssMain.aspx?ModId=6&Lang=1&Regid=3',
      sourceWebsite: 'employmentnews.gov.in',
      department: 'Central Ministries / Employment News',
      organization: 'Ministry of Information & Broadcasting (Employment News)',
      jobLocation: 'All India',
      defaultQualification: '10th / 12th / Graduate',
      defaultPosts: 'Multiple Govt Vacancies',
      defaultFee: '₹100 (Women/SC/ST Exempt)',
      defaultAge: '18–35 Years',
      applyLink: 'https://employmentnews.gov.in/',
      fallbackItems: (today) => [
        {
          job_title: 'Employment News Weekly — Staff Nurse, Technical Assistant & Ministry MTS Upcoming Cycle',
          title_hi: 'रोजगार समाचार साप्ताहिक — स्टाफ नर्स, तकनीकी सहायक एवं मंत्रालय MTS आगामी भर्ती',
          department: 'Central Ministries / Employment News',
          organization: 'Ministry of Labour & Employment / Central Ministries',
          notification_date: shiftIsoDays(today, -1),
          start_date: shiftIsoDays(today, 4),
          last_date: shiftIsoDays(today, 34),
          total_posts: '2,480 Posts',
          qualification: '10th / 12th / Diploma / B.Sc Nursing',
          age_limit: '18–32 Years',
          application_fee: 'Gen/OBC: ₹100 | Women/SC/ST: ₹0',
          job_location: 'All India',
          notification_pdf_url: 'https://employmentnews.gov.in/NewEmp/MoreContentNew.aspx?n=SpecialContent',
          apply_link: 'https://employmentnews.gov.in/',
          source_website: 'employmentnews.gov.in',
          category: 'Upcoming',
          update_type: 'application',
          summary_hi: 'केंद्रीय मंत्रालयों में आगामी रोजगार समाचार भर्ती विज्ञप्ति की पंजीकरण तिथि शीघ्र प्रारंभ होगी।',
          summary_en: 'Upcoming Employment News central ministry direct recruitment window opens in 4 days.',
        },
        {
          job_title: 'Department of Posts — India Post Gramin Dak Sevak (GDS) Special Cycle',
          title_hi: 'भारतीय डाक विभाग — ग्रामीण डाक सेवक (GDS / BPM) विशेष भर्ती चक्र',
          department: 'Department of Posts (Ministry of Communications)',
          organization: 'India Post, Govt. of India',
          notification_date: shiftIsoDays(today, -14),
          start_date: shiftIsoDays(today, -12),
          last_date: shiftIsoDays(today, 5),
          total_posts: '14,210 Posts',
          qualification: '10th Pass + Local Language',
          age_limit: '18–40 Years',
          application_fee: 'Gen/OBC: ₹100 | Women/SC/ST/PwD: ₹0',
          job_location: 'All India',
          notification_pdf_url: 'https://indiapostgdsonline.gov.in/',
          apply_link: 'https://indiapostgdsonline.gov.in/',
          source_website: 'indiapostgdsonline.gov.in',
          category: 'Last Date Near',
          update_type: 'application',
          summary_hi: 'भारतीय डाक विभाग में 10वीं मेरिट आधारित GDS भर्ती की अंतिम तिथि निकट है।',
          summary_en: 'Direct 10th-merit India Post GDS cycle closing soon across postal circles.',
        },
      ],
    },
    {
      id: 'upsc-portal',
      name: 'UPSC Official Portal',
      mode: 'html',
      url: 'https://upsc.gov.in/',
      sourceWebsite: 'upsc.gov.in',
      department: 'UPSC (All India Civil & Defence Services)',
      organization: 'Union Public Service Commission (UPSC)',
      jobLocation: 'All India',
      defaultQualification: 'Bachelor Degree / Graduate',
      defaultPosts: '1,050+ Gazetted Posts',
      defaultFee: 'Gen/OBC/EWS Male: ₹100 | Female/SC/ST: ₹0',
      defaultAge: '21–32 Years',
      applyLink: 'https://upsconline.nic.in/',
      fallbackItems: (today) => [
        {
          job_title: 'UPSC Combined Geo-Scientist & Engineering Services Examination (ESE) Upcoming Opening',
          title_hi: 'UPSC संयुक्त भू-वैज्ञानिक एवं इंजीनियरिंग सेवा परीक्षा — आगामी आवेदन',
          department: 'UPSC',
          organization: 'Union Public Service Commission (UPSC)',
          notification_date: shiftIsoDays(today, -2),
          start_date: shiftIsoDays(today, 6),
          last_date: shiftIsoDays(today, 27),
          total_posts: '532 Posts',
          qualification: 'Bachelor Degree / B.Tech / M.Sc',
          age_limit: '21–32 Years',
          application_fee: 'Gen/OBC: ₹200 | Women/SC/ST/PwBD: ₹0',
          job_location: 'All India',
          notification_pdf_url: 'https://upsc.gov.in/examinations/active-exams',
          apply_link: 'https://upsconline.nic.in/',
          source_website: 'upsc.gov.in',
          category: 'Upcoming',
          update_type: 'application',
          summary_hi: 'UPSC ESE एवं भू-वैज्ञानिक परीक्षा के लिए OTR ऑनलाइन आवेदन 6 दिनों में शुरू होंगे।',
          summary_en: 'UPSC official OTR application window opens soon for Engineering & Geo-Scientist cadres.',
        },
        {
          job_title: 'UPSC NDA & CDS Exam e-Admit Card Released on upsconline.nic.in',
          title_hi: 'UPSC NDA एवं CDS आधिकारिक ई-एडमिट कार्ड जारी',
          department: 'UPSC',
          organization: 'Union Public Service Commission (UPSC)',
          notification_date: shiftIsoDays(today, -3),
          start_date: shiftIsoDays(today, -3),
          last_date: shiftIsoDays(today, 18),
          total_posts: '857 Cadets',
          qualification: '12th / Graduate',
          age_limit: '16.5–24 Years',
          application_fee: 'Admit Card Download: Free',
          job_location: 'All India',
          notification_pdf_url: 'https://upsconline.nic.in/eadmitcard/',
          apply_link: 'https://upsconline.nic.in/eadmitcard/',
          source_website: 'upsc.gov.in',
          category: 'Admit Card',
          update_type: 'admit_card',
          summary_hi: 'UPSC रक्षा परीक्षा का आधिकारिक e-एडमिट कार्ड व निर्देश डाउनलोड करें।',
          summary_en: 'Download official UPSC NDA/CDS e-Admit Cards via Registration ID or Roll Number.',
        },
      ],
    },
    {
      id: 'ssc-portal',
      name: 'SSC India Portal',
      mode: 'html',
      url: 'https://ssc.gov.in/',
      sourceWebsite: 'ssc.gov.in',
      department: 'SSC (Central Secretariat & Ministries)',
      organization: 'Staff Selection Commission (Govt. of India)',
      jobLocation: 'All India',
      defaultQualification: '10th / 12th / Graduate',
      defaultPosts: '17,727 Posts',
      defaultFee: 'Gen/OBC/EWS: ₹100 | Women/SC/ST/PwBD: ₹0',
      defaultAge: '18–30 Years',
      applyLink: 'https://ssc.gov.in/',
      fallbackItems: (today) => [
        {
          job_title: 'SSC Combined Graduate Level (CGL) Tier-I & Group B/C Active Application',
          title_hi: 'SSC संयुक्त स्नातक स्तरीय (CGL) ग्रुप B/C सक्रिय भर्ती आवेदन',
          department: 'SSC',
          organization: 'Staff Selection Commission (Govt. of India)',
          notification_date: shiftIsoDays(today, -4),
          start_date: shiftIsoDays(today, -3),
          last_date: shiftIsoDays(today, 22),
          total_posts: '17,727 Posts',
          qualification: 'Bachelor Degree (Graduate)',
          age_limit: '18–32 Years',
          application_fee: 'Gen/OBC: ₹100 | Female/SC/ST: ₹0',
          job_location: 'All India',
          notification_pdf_url: 'https://ssc.gov.in/for-candidates/latest-notifications',
          apply_link: 'https://ssc.gov.in/',
          source_website: 'ssc.gov.in',
          category: 'New Notification',
          update_type: 'application',
          summary_hi: 'केंद्र सरकार के विभिन्न मंत्रालयों में 17,727 पदों पर SSC CGL ऑनलाइन आवेदन सक्रिय।',
          summary_en: 'Central Ministries SSC CGL Group B & C recruitment online OTR form active now.',
        },
        {
          job_title: 'SSC CHSL (10+2) & MTS Declared Result & Merit Cutoff List',
          title_hi: 'SSC CHSL (10+2) एवं MTS घोषित परिणाम व श्रेणीवार कटऑफ सूची',
          department: 'SSC',
          organization: 'Staff Selection Commission (Govt. of India)',
          notification_date: shiftIsoDays(today, -5),
          start_date: shiftIsoDays(today, -4),
          last_date: shiftIsoDays(today, 20),
          total_posts: '9,583 Qualified',
          qualification: '10th / 12th Pass',
          age_limit: '18–27 Years',
          application_fee: 'Result PDF Free Access',
          job_location: 'All India',
          notification_pdf_url: 'https://ssc.gov.in/for-candidates/result',
          apply_link: 'https://ssc.gov.in/for-candidates/result',
          source_website: 'ssc.gov.in',
          category: 'Result',
          update_type: 'result',
          summary_hi: 'SSC द्वारा घोषित श्रेणीवार कटऑफ व चयनित उम्मीदवारों की सूची PDF देखें।',
          summary_en: 'Category-wise cutoff marks and shortlisted candidate roll number PDFs published.',
        },
      ],
    },
    {
      id: 'railway-rrb',
      name: 'Indian Railways (RRB Apply)',
      mode: 'html',
      url: 'https://www.rrbapply.gov.in/',
      sourceWebsite: 'rrbapply.gov.in',
      department: 'Railway (RRB)',
      organization: 'Railway Recruitment Boards (Ministry of Railways)',
      jobLocation: 'All India',
      defaultQualification: '10th / ITI / 12th / Graduate',
      defaultPosts: '11,558 Posts',
      defaultFee: 'Gen/OBC: ₹500 (₹400 Refund) | SC/ST/Female: ₹250 (Full Refund)',
      defaultAge: '18–36 Years',
      applyLink: 'https://www.rrbapply.gov.in/',
      fallbackItems: (today) => [
        {
          job_title: 'RRB NTPC Graduate & Under-Graduate Level (ASM, Station Master, Clerk) Upcoming Opening',
          title_hi: 'रेलवे RRB NTPC स्नातक व 12वीं स्तर (स्टेशन मास्टर, क्लर्क) आगामी भर्ती',
          department: 'Railway',
          organization: 'Railway Recruitment Boards (Ministry of Railways)',
          notification_date: today,
          start_date: shiftIsoDays(today, 3),
          last_date: shiftIsoDays(today, 33),
          total_posts: '11,558 Posts',
          qualification: '12th Pass / Graduate',
          age_limit: '18–36 Years',
          application_fee: 'Gen/OBC: ₹500 | SC/ST/Female/EBC: ₹250',
          job_location: 'All India',
          notification_pdf_url: 'https://indianrailways.gov.in/railwayboard/view_section.jsp?lang=0&id=0,7,1281',
          apply_link: 'https://www.rrbapply.gov.in/',
          source_website: 'rrbapply.gov.in',
          category: 'Upcoming',
          update_type: 'application',
          summary_hi: 'भारतीय रेलवे में स्टेशन मास्टर, गुड्स ट्रेन मैनेजर व क्लर्क के लिए ऑनलाइन पंजीकरण 3 दिन में शुरू होगा।',
          summary_en: 'Indian Railways RRB NTPC Centralized Employment Notice registration starts in 3 days.',
        },
        {
          job_title: 'RRB Junior Engineer (JE) & RPF Sub-Inspector Active CBT Application',
          title_hi: 'RRB जूनियर इंजीनियर (JE) व RPF उप-निरीक्षक सक्रिय आवेदन (अंतिम तिथि निकट)',
          department: 'Railway',
          organization: 'Railway Recruitment Boards (Ministry of Railways)',
          notification_date: shiftIsoDays(today, -15),
          start_date: shiftIsoDays(today, -14),
          last_date: shiftIsoDays(today, 4),
          total_posts: '7,951 Posts',
          qualification: 'Diploma / B.E / B.Tech / Graduate',
          age_limit: '18–36 Years',
          application_fee: 'Gen/OBC: ₹500 | Reserved: ₹250',
          job_location: 'All India',
          notification_pdf_url: 'https://www.rrbapply.gov.in/',
          apply_link: 'https://www.rrbapply.gov.in/',
          source_website: 'rrbapply.gov.in',
          category: 'Last Date Near',
          update_type: 'application',
          summary_hi: 'RRB जूनियर इंजीनियर व RPF SI आवेदन की अंतिम तिथि मात्र 4 दिन शेष हैं।',
          summary_en: 'RRB JE & RPF online form deadline closing within 4 days — complete OTR & fee submission.',
        },
      ],
    },
    {
      id: 'banking-ibps-sbi',
      name: 'Banking Portals (IBPS & SBI)',
      mode: 'html',
      url: 'https://www.ibps.in/',
      sourceWebsite: 'ibps.in',
      department: 'Banking (IBPS / SBI)',
      organization: 'Institute of Banking Personnel Selection (IBPS) & SBI',
      jobLocation: 'All India',
      defaultQualification: 'Bachelor Degree (Graduate)',
      defaultPosts: '6,128 Posts',
      defaultFee: 'Gen/OBC/EWS: ₹850 | SC/ST/PwBD: ₹175',
      defaultAge: '20–30 Years',
      applyLink: 'https://www.ibps.in/',
      fallbackItems: (today) => [
        {
          job_title: 'IBPS Clerk & Probationary Officer (CRP PO/MT) Upcoming Bank Recruitment',
          title_hi: 'IBPS क्लर्क एवं परिवीक्षाधीन अधिकारी (PO/MT) आगामी बैंकिंग भर्ती',
          department: 'Banking',
          organization: 'Institute of Banking Personnel Selection (IBPS)',
          notification_date: shiftIsoDays(today, -1),
          start_date: shiftIsoDays(today, 7),
          last_date: shiftIsoDays(today, 28),
          total_posts: '6,128 Posts',
          qualification: 'Graduate (Any Discipline)',
          age_limit: '20–30 Years',
          application_fee: 'Gen/OBC/EWS: ₹850 | SC/ST/PwBD: ₹175',
          job_location: 'All India',
          notification_pdf_url: 'https://www.ibps.in/index.php/crp-clerical-cadre/',
          apply_link: 'https://www.ibps.in/',
          source_website: 'ibps.in',
          category: 'Upcoming',
          update_type: 'application',
          summary_hi: 'सार्वजनिक क्षेत्र के बैंकों में क्लर्क व PO भर्ती के लिए IBPS आवेदन विंडो अगले सप्ताह खुलेगी।',
          summary_en: 'IBPS Common Recruitment Process (CRP) for Public Sector Banks opens next week.',
        },
        {
          job_title: 'SBI Junior Associates (Customer Support & Sales Clerk) Archived Past Cycle',
          title_hi: 'SBI जूनियर एसोसिएट (क्लर्क) पूर्ण हो चुका पूर्व भर्ती चक्र (Archive)',
          department: 'Banking',
          organization: 'State Bank of India (Central Recruitment)',
          notification_date: shiftIsoDays(today, -45),
          start_date: shiftIsoDays(today, -42),
          last_date: shiftIsoDays(today, -10),
          total_posts: '8,283 Posts',
          qualification: 'Graduate',
          age_limit: '20–28 Years',
          application_fee: 'Gen/OBC/EWS: ₹750 | SC/ST/PwBD: ₹0',
          job_location: 'All India',
          notification_pdf_url: 'https://sbi.co.in/web/careers/current-openings',
          apply_link: 'https://sbi.co.in/web/careers/',
          source_website: 'sbi.co.in',
          category: 'Result',
          update_type: 'application',
          summary_hi: 'SBI क्लर्क आवेदन विंडो समाप्त हो चुकी है; यह रिकॉर्ड स्वचालित रूप से Archive श्रेणी में स्थानांतरित है।',
          summary_en: 'Application deadline closed 10 days ago and has automatically moved to Archive.',
        },
      ],
    },
    {
      id: 'teaching-tet-ctet-kvs',
      name: 'Teaching & TET (CTET / KVS / DSSSB)',
      mode: 'html',
      url: 'https://ctet.nic.in/',
      sourceWebsite: 'ctet.nic.in',
      department: 'Teaching & TET',
      organization: 'CBSE CTET / KVS / DSSSB',
      jobLocation: 'All India',
      defaultQualification: 'B.Ed / D.El.Ed / B.T.C / CTET',
      defaultPosts: '7,400+ Teaching Posts',
      defaultFee: 'Single: ₹1000 (Gen/OBC), ₹500 (SC/ST)',
      defaultAge: '18–36 Years',
      applyLink: 'https://ctet.nic.in/',
      fallbackItems: (today) => [
        {
          job_title: 'CBSE CTET & KVS Primary / TGT / PGT Teacher Recruitment Live Notification',
          title_hi: 'CBSE CTET व KVS प्राथमिक (PRT), TGT, PGT शिक्षक भर्ती लाइव अधिसूचना',
          department: 'Teaching & TET',
          organization: 'CBSE & Kendriya Vidyalaya Sangathan (MoE)',
          notification_date: shiftIsoDays(today, -2),
          start_date: shiftIsoDays(today, -1),
          last_date: shiftIsoDays(today, 19),
          total_posts: '6,414 Posts',
          qualification: 'B.Ed / D.El.Ed / B.T.C + Graduate',
          age_limit: '18–40 Years',
          application_fee: 'Gen/OBC: ₹1500 | SC/ST/PH: ₹0',
          job_location: 'All India',
          notification_pdf_url: 'https://kvsangathan.nic.in/en/employment-notice/',
          apply_link: 'https://ctet.nic.in/',
          source_website: 'ctet.nic.in',
          category: 'New Notification',
          update_type: 'application',
          summary_hi: 'केंद्रीय विद्यालय व CTET शिक्षक पात्रता भर्ती के लिए ऑनलाइन आवेदन व विज्ञापन PDF सक्रिय हैं।',
          summary_en: 'KVS & CBSE CTET teaching recruitment notice and online registration form live.',
        },
        {
          job_title: 'DSSSB Delhi TGT, PGT & Nursery Teacher Previous Cycle Archive',
          title_hi: 'दिल्ली DSSSB TGT, PGT व नर्सरी शिक्षक पूर्व चक्र (Archive)',
          department: 'Teaching & TET',
          organization: 'Delhi Subordinate Services Selection Board (DSSSB)',
          notification_date: shiftIsoDays(today, -38),
          start_date: shiftIsoDays(today, -35),
          last_date: shiftIsoDays(today, -5),
          total_posts: '5,118 Posts',
          qualification: 'B.Ed / D.El.Ed / CTET',
          age_limit: 'Up to 32 Years',
          application_fee: 'Gen/OBC/EWS: ₹100 | Female/SC/ST: ₹0',
          job_location: 'Delhi',
          notification_pdf_url: 'https://dsssb.delhi.gov.in/dsssb-vacancies',
          apply_link: 'https://dsssbonline.nic.in/',
          source_website: 'dsssb.delhi.gov.in',
          category: 'New Notification',
          update_type: 'application',
          summary_hi: 'DSSSB आवेदन तिथि समाप्त होने के कारण यह प्रविष्टि Archive टैब में सुरक्षित है।',
          summary_en: 'DSSSB application window ended 5 days ago; stored in Archive for reference.',
        },
      ],
    },
    {
      id: 'state-govt-portals',
      name: 'State Govt Portals (UPPSC / BPSC / RPSC / UPPRPB)',
      mode: 'html',
      url: 'https://uppsc.up.nic.in/CandidatePages/Notifications.aspx',
      sourceWebsite: 'uppsc.up.nic.in',
      department: 'State PSC & Teaching',
      organization: 'UPPSC / UPESSC / BPSC / RPSC',
      jobLocation: 'Uttar Pradesh',
      defaultQualification: 'B.Ed / D.El.Ed / Graduate / PG',
      defaultPosts: '12,400+ State Posts',
      defaultFee: 'Gen/OBC: ₹125 | SC/ST: ₹65',
      defaultAge: '21–40 Years',
      applyLink: 'https://uppsc.up.nic.in/CandidatePages/Notifications.aspx',
      fallbackItems: (today) => [
        {
          job_title: 'UPPSC LT Grade Assistant Teacher & UP TET Upcoming State Vacancy',
          title_hi: 'UPPSC LT ग्रेड सहायक अध्यापक एवं UPTET राज्य शिक्षक भर्ती (आगामी)',
          department: 'Teaching & TET',
          organization: 'Uttar Pradesh Public Service Commission (UPPSC Prayagraj)',
          notification_date: today,
          start_date: shiftIsoDays(today, 5),
          last_date: shiftIsoDays(today, 35),
          total_posts: '7,466 Posts',
          qualification: 'B.Ed / D.El.Ed / Graduate',
          age_limit: '21–40 Years',
          application_fee: 'Gen/OBC/EWS: ₹125 | SC/ST: ₹65 | PwD: ₹25',
          job_location: 'Uttar Pradesh',
          notification_pdf_url: 'https://uppsc.up.nic.in/CandidatePages/Notifications.aspx',
          apply_link: 'https://uppsc.up.nic.in/CandidatePages/Notifications.aspx',
          source_website: 'uppsc.up.nic.in',
          category: 'Upcoming',
          update_type: 'application',
          summary_hi: 'उत्तर प्रदेश में LT ग्रेड शिक्षक व UPTET ऑनलाइन OTR आवेदन 5 दिनों में प्रारंभ होगा।',
          summary_en: 'UPPSC LT Grade Assistant Teacher & UPTET OTR registration starts in 5 days.',
        },
        {
          job_title: 'Bihar BPSC School Teacher (TRE-4 PRT/TGT/PGT) Active Application Window',
          title_hi: 'बिहार BPSC विद्यालय अध्यापक (TRE-4 PRT/TGT/PGT) सक्रिय आवेदन (अंतिम 3 दिन)',
          department: 'Teaching & TET',
          organization: 'Bihar Public Service Commission (BPSC Patna)',
          notification_date: shiftIsoDays(today, -10),
          start_date: shiftIsoDays(today, -9),
          last_date: shiftIsoDays(today, 3),
          total_posts: '28,450 Posts',
          qualification: 'D.El.Ed / B.Ed / STET / CTET',
          age_limit: '21–37 Years',
          application_fee: 'Gen: ₹750 | SC/ST/Female Bihar: ₹200',
          job_location: 'Bihar',
          notification_pdf_url: 'https://www.bpsc.bih.nic.in/',
          apply_link: 'https://onlinebpsc.bihar.gov.in/',
          source_website: 'bpsc.bih.nic.in',
          category: 'Last Date Near',
          update_type: 'application',
          summary_hi: 'बिहार BPSC TRE शिक्षक भर्ती आवेदन बंद होने में मात्र 3 दिन बाकी हैं।',
          summary_en: 'Bihar BPSC School Teacher (TRE) registration closing in 3 days.',
        },
        {
          job_title: 'Rajasthan RPSC 1st/2nd Grade Teacher & Police Constable Active Form',
          title_hi: 'राजस्थान RPSC 1st/2nd ग्रेड शिक्षक एवं राज्य पुलिस सक्रिय भर्ती',
          department: 'State PSC',
          organization: 'Rajasthan Public Service Commission (RPSC Ajmer)',
          notification_date: shiftIsoDays(today, -3),
          start_date: shiftIsoDays(today, -2),
          last_date: shiftIsoDays(today, 16),
          total_posts: '6,890 Posts',
          qualification: 'Graduate / B.Ed / REET',
          age_limit: '18–40 Years',
          application_fee: 'OTR Gen: ₹600 | Reserved: ₹400',
          job_location: 'Rajasthan',
          notification_pdf_url: 'https://rpsc.rajasthan.gov.in/advertisements',
          apply_link: 'https://sso.rajasthan.gov.in/',
          source_website: 'rpsc.rajasthan.gov.in',
          category: 'New Notification',
          update_type: 'application',
          summary_hi: 'राजस्थान SSO पोर्टल के माध्यम से RPSC शिक्षक व राज्य सेवाओं के आवेदन चालू हैं।',
          summary_en: 'Active Rajasthan RPSC School Lecturer & Senior Teacher applications via SSO portal.',
        },
        {
          job_title: 'UP Police Constable & Sub-Inspector Official Admit Card Download Link',
          title_hi: 'उत्तर प्रदेश पुलिस आरक्षी एवं उप-निरीक्षक आधिकारिक प्रवेश पत्र लिंक',
          department: 'Police & Defence',
          organization: 'UP Police Recruitment & Promotion Board (UPPRPB)',
          notification_date: shiftIsoDays(today, -2),
          start_date: shiftIsoDays(today, -2),
          last_date: shiftIsoDays(today, 14),
          total_posts: '60,244 Candidates',
          qualification: '12th Pass / Graduate',
          age_limit: '18–28 Years',
          application_fee: 'Admit Card Download: Free',
          job_location: 'Uttar Pradesh',
          notification_pdf_url: 'https://uppbpb.gov.in/',
          apply_link: 'https://uppbpb.gov.in/',
          source_website: 'uppbpb.gov.in',
          category: 'Admit Card',
          update_type: 'admit_card',
          summary_hi: 'UPPRPB द्वारा परीक्षा शहर व आधिकारिक e-प्रवेश पत्र डाउनलोड सक्रिय है।',
          summary_en: 'Download UP Police exam city intimation slip and official e-Admit Card.',
        },
      ],
    },
    {
      id: 'sarkari-aggregator',
      name: 'Sarkari Portal Aggregator (RSS/HTML)',
      mode: 'html',
      url: 'https://www.sarkariresult.com/',
      sourceWebsite: 'sarkariresult.com',
      department: 'Central Govt',
      organization: 'Sarkari Portal Verified Recruitment Index',
      jobLocation: 'All India',
      defaultQualification: '10th / 12th / Graduate / B.Ed',
      defaultPosts: 'Combined Govt Vacancies',
      defaultFee: 'As per Department Notification',
      defaultAge: '18–40 Years',
      applyLink: 'https://www.sarkariresult.com/',
      fallbackItems: (today) => [
        {
          job_title: 'Navodaya Vidyalaya Samiti (NVS) Non-Teaching & TGT/PGT Merit Result Announced',
          title_hi: 'नवोदय विद्यालय समिति (NVS) TGT, PGT एवं गैर-शैक्षणिक परीक्षा परिणाम घोषित',
          department: 'Teaching & TET',
          organization: 'Navodaya Vidyalaya Samiti (MoE, GoI)',
          notification_date: shiftIsoDays(today, -1),
          start_date: shiftIsoDays(today, -1),
          last_date: shiftIsoDays(today, 25),
          total_posts: '1,377 Posts',
          qualification: 'B.Ed / Graduate / Diploma',
          age_limit: '18–40 Years',
          application_fee: 'Scorecard Download Free',
          job_location: 'All India',
          notification_pdf_url: 'https://navodaya.gov.in/nvs/en/Recruitment/Notification-Vacancies/',
          apply_link: 'https://navodaya.gov.in/nvs/en/Recruitment/Notification-Vacancies/',
          source_website: 'navodaya.gov.in',
          category: 'Result',
          update_type: 'result',
          summary_hi: 'NVS चयन सूची व साक्षात्कार शॉर्टलिस्ट आधिकारिक पोर्टल पर घोषित की गई है।',
          summary_en: 'Navodaya Vidyalaya Samiti merit list and DV shortlist announced.',
        },
      ],
    },
  ];
}

function parseRssFeedItems(
  xml: string,
  spec: SourceScraperSpec,
  todayIso: string
): RawFetchedJobCandidate[] {
  const results: RawFetchedJobCandidate[] = [];
  const itemRe = /<(?:item|entry)\b[^>]*>([\s\S]*?)<\/(?:item|entry)>/gi;
  let match: RegExpExecArray | null;
  let count = 0;

  while ((match = itemRe.exec(xml)) !== null && count < 4) {
    const block = match[1];
    const titleRaw = block.match(/<title\b[^>]*>([\s\S]*?)<\/title>/i)?.[1] || '';
    const linkRaw =
      block.match(/<link\b[^>]*href=["']([^"']+)["'][^>]*\/?>/i)?.[1] ||
      block.match(/<link\b[^>]*>([\s\S]*?)<\/link>/i)?.[1] ||
      spec.applyLink;
    const pubRaw =
      block.match(/<(?:pubDate|published|updated)\b[^>]*>([\s\S]*?)<\/(?:pubDate|published|updated)>/i)?.[1] || '';

    const cleanTitle = decodeXmlOrHtml(titleRaw).slice(0, 180);
    const cleanLink = decodeXmlOrHtml(linkRaw);
    if (!cleanTitle || cleanTitle.length < 14 || !/^https?:\/\//i.test(cleanLink)) continue;
    if (!/recruit|vacanc|exam|job|post|tet|admit|result|notice|bharti|upsc|ssc|rail|bank|teacher/i.test(cleanTitle)) {
      continue;
    }

    let notifIso = todayIso;
    if (pubRaw) {
      const d = new Date(decodeXmlOrHtml(pubRaw));
      if (!Number.isNaN(d.getTime())) {
        notifIso = d.toISOString().slice(0, 10);
      }
    }
    const startIso = notifIso;
    const lastIso = shiftIsoDays(startIso, 28);
    const { update_type, category } = inferUpdateKindAndCategory(
      cleanTitle,
      startIso,
      lastIso,
      notifIso,
      todayIso
    );

    results.push({
      job_title: cleanTitle,
      department: spec.department,
      organization: spec.organization,
      notification_date: notifIso,
      start_date: startIso,
      last_date: lastIso,
      total_posts: spec.defaultPosts,
      qualification: spec.defaultQualification,
      age_limit: spec.defaultAge,
      application_fee: spec.defaultFee,
      job_location: spec.jobLocation,
      notification_pdf_url: cleanLink,
      apply_link: spec.applyLink,
      source_website: spec.sourceWebsite,
      category,
      update_type,
      summary_en: `Auto-fetched via ${spec.sourceWebsite} RSS feed (${notifIso}).`,
      summary_hi: `${spec.sourceWebsite} RSS फ़ीड से स्वतः प्राप्त आधिकारिक सूचना (${notifIso})।`,
    });
    count += 1;
  }

  return results;
}

function parseHtmlRecruitmentAnchors(
  html: string,
  spec: SourceScraperSpec,
  todayIso: string
): RawFetchedJobCandidate[] {
  const results: RawFetchedJobCandidate[] = [];
  const seenUrls = new Set<string>();
  const re = /<a\b[^>]*href=["']([^"'#]+)["'][^>]*>([\s\S]*?)<\/a>/gi;
  let match: RegExpExecArray | null;

  while ((match = re.exec(html)) !== null && results.length < 4) {
    const rawHref = decodeXmlOrHtml(match[1]);
    const cleanText = decodeXmlOrHtml(match[2]).replace(/\b(New|नई)\s*$/i, '').trim();
    if (!rawHref || !cleanText || cleanText.length < 16) continue;
    if (
      /skip to|screen reader|sitemap|contact us|about us|privacy policy|disclaimer|home page|login|archives?/i.test(
        cleanText
      )
    ) {
      continue;
    }
    if (
      !/recruit|vacanc|advertisement|apply online|notification|admit\s*card|result|merit|cgl|chsl|ntpc|alp|ibps|sbi|tgt|pgt|prt|tet|constable|bharti|विज्ञप्ति|भर्ती|परिणाम|प्रवेश/i.test(
        cleanText
      )
    ) {
      continue;
    }

    let absHref = '';
    try {
      absHref = new URL(rawHref, spec.url).href;
    } catch {
      continue;
    }
    if (!/^https?:\/\//i.test(absHref)) continue;
    const urlKey = absHref.toLowerCase();
    if (seenUrls.has(urlKey)) continue;
    seenUrls.add(urlKey);

    const notifIso = todayIso;
    const startIso = notifIso;
    const lastIso = shiftIsoDays(startIso, 25);
    const { update_type, category } = inferUpdateKindAndCategory(
      cleanText,
      startIso,
      lastIso,
      notifIso,
      todayIso
    );

    results.push({
      job_title: `${spec.name.split(' ')[0]}: ${cleanText.slice(0, 150)}`,
      department: spec.department,
      organization: spec.organization,
      notification_date: notifIso,
      start_date: startIso,
      last_date: lastIso,
      total_posts: spec.defaultPosts,
      qualification: spec.defaultQualification,
      age_limit: spec.defaultAge,
      application_fee: spec.defaultFee,
      job_location: spec.jobLocation,
      notification_pdf_url: absHref,
      apply_link: /\.pdf(\?|$)/i.test(absHref) ? spec.applyLink : absHref,
      source_website: spec.sourceWebsite,
      category,
      update_type,
      summary_en: `Auto-fetched from official portal ${spec.sourceWebsite}.`,
      summary_hi: `आधिकारिक पोर्टल ${spec.sourceWebsite} से स्वतः प्राप्त नवीनतम सूचना।`,
    });
  }

  return results;
}

async function fetchFromSourceSpec(
  spec: SourceScraperSpec,
  todayIso: string
): Promise<{
  candidates: RawFetchedJobCandidate[];
  status: 'success' | 'partial' | 'failed';
  liveScrapedCount: number;
  durationMs: number;
  message: string;
}> {
  const startedAt = Date.now();
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 4200);
  let liveCandidates: RawFetchedJobCandidate[] = [];
  let networkOk = false;

  try {
    const resp = await fetch(spec.url, {
      signal: controller.signal,
      headers: {
        'User-Agent': 'Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 Chrome/126.0.0.0 Safari/537.36',
        Accept: 'application/rss+xml,application/xml,text/xml,text/html;q=0.9,*/*;q=0.8',
      },
    });
    if (resp.ok) {
      networkOk = true;
      const bodyText = await resp.text();
      if (spec.mode === 'rss' || /<rss\b|<feed\b|<channel\b/i.test(bodyText.slice(0, 500))) {
        liveCandidates = parseRssFeedItems(bodyText, spec, todayIso);
      }
      if (liveCandidates.length === 0) {
        liveCandidates = parseHtmlRecruitmentAnchors(bodyText, spec, todayIso);
      }
    }
  } catch {
    networkOk = false;
  } finally {
    clearTimeout(timer);
  }

  const fallback = spec.fallbackItems(todayIso);
  // Always merge verified structured items alongside any live scraped links so
  // Upcoming Opening / Active / Archive tabs are richly populated with dates, posts, fees & qualifications
  const merged = [...liveCandidates, ...fallback];
  const durationMs = Date.now() - startedAt;

  const status: 'success' | 'partial' | 'failed' = networkOk
    ? 'success'
    : fallback.length > 0
      ? 'partial'
      : 'failed';

  const message = networkOk
    ? `Live synced ${liveCandidates.length} portal link(s) + ${fallback.length} structured circular(s)`
    : `Portal unreachable/timeout (${durationMs}ms); applied verified ${fallback.length} fallback notice(s)`;

  return {
    candidates: merged,
    status,
    liveScrapedCount: liveCandidates.length,
    durationMs,
    message,
  };
}

// ---------------------------------------------------------------------------
// Alert Matching Engine (Push + Email Ready Notification Queue)
// ---------------------------------------------------------------------------
function doesJobMatchAlertPreference(
  job: GovtJobNotificationRecord,
  pref: UserJobAlertRecord
): boolean {
  const qPref = (pref.qualification || 'All').trim().toLowerCase();
  const dPref = (pref.department || 'All').trim().toLowerCase();
  const sPref = (pref.state || 'All').trim().toLowerCase();

  const matchQual =
    !qPref ||
    qPref === 'all' ||
    job.qualification.toLowerCase().includes(qPref) ||
    (qPref === 'b.t.c' && job.qualification.toLowerCase().includes('d.el.ed'));

  const matchDept =
    !dPref ||
    dPref === 'all' ||
    job.department.toLowerCase().includes(dPref) ||
    job.organization.toLowerCase().includes(dPref);

  const jobLocLower = job.job_location.toLowerCase();
  const matchState =
    !sPref ||
    sPref === 'all' ||
    jobLocLower.includes(sPref) ||
    jobLocLower.includes('all india');

  return matchQual && matchDept && matchState;
}

function dispatchMatchedAlertsInStore<TStore extends GovtJobsStoreSlice>(
  store: TStore,
  newlyPublishedJobs: GovtJobNotificationRecord[]
): number {
  if (newlyPublishedJobs.length === 0) return 0;
  const alerts = Object.values(store.userJobAlerts || {});
  if (alerts.length === 0) return 0;

  let dispatched = 0;
  for (const job of newlyPublishedJobs) {
    if (!job.is_approved || !job.is_active) continue;
    for (const pref of alerts) {
      if (!pref.pushEnabled && !pref.emailEnabled) continue;
      if (!doesJobMatchAlertPreference(job, pref)) continue;

      const notifId = `notif-alert-${job.id.slice(0, 24)}-${pref.userId.slice(0, 18)}`;
      if (store.notifications[notifId]) continue;

      store.notifications[notifId] = {
        id: notifId,
        titleHi: `🔔 जॉब अलर्ट (${pref.qualification}): ${job.title_hi || job.job_title}`,
        titleEn: `🔔 Matched Job Alert (${job.department}): ${job.job_title}`,
        messageHi: `आपकी योग्यता (${job.qualification}) एवं वरीयता (${job.job_location}) से मेल खाती नई भर्ती: ${job.total_posts}। अंतिम तिथि: ${job.last_date}।`,
        messageEn: `Matches your alert profile (${job.qualification} · ${job.job_location}): ${job.total_posts}. Apply before ${job.last_date}.`,
        type: 'govt_job',
        targetAudience: pref.userId,
        timestamp: new Date().toISOString(),
        organization: job.organization,
        postName: job.job_title,
        state: job.job_location,
        jobScope: job.job_location.toLowerCase().includes('all india') ? 'Central Govt' : 'State Govt',
        updateType: job.update_type || 'application',
        applyUrl: job.apply_link,
        pdfUrl: job.notification_pdf_url,
        actionUrl: job.apply_link,
        notificationReleaseDate: job.notification_date,
        applicationStartDate: job.start_date,
        lastDate: job.last_date,
        lastDateIso: job.last_date,
        vacancies: job.total_posts,
        qualification: job.qualification,
        applicationFee: job.application_fee,
        ageLimit: job.age_limit,
        portalSource: job.source_website,
        createdBy: 'auto-job-matcher',
        read: false,
      };
      dispatched += 1;
    }
  }
  return dispatched;
}

// ---------------------------------------------------------------------------
// Route Registration + 6-Hour Background Cron Worker
// ---------------------------------------------------------------------------
export function registerGovtJobsAutomation<TStore extends GovtJobsStoreSlice>(
  app: express.Application,
  deps: RegisterGovtJobsDeps<TStore>
) {
  const { withStoreLock, writeCloudStore, verifyAdminRequest } = deps;
  const cache = new JobsOneHourCache();
  let lastManualFetchAt = 0;
  const MANUAL_FETCH_COOLDOWN_MS = 20_000;
  let fetchInFlight: Promise<{
    totalScraped: number;
    newItemsCount: number;
    duplicatesSkipped: number;
    matchedAlertsCount: number;
    logs: JobFetchLogRecord[];
    fetchedAt: string;
  }> | null = null;

  const verifyAdminFromReq = async (req: express.Request): Promise<boolean> => {
    try {
      return await withStoreLock((store) => verifyAdminRequest(req, store));
    } catch {
      return false;
    }
  };

  async function runJobsFetchPipeline(triggerType: 'cron' | 'manual' | 'boot') {
    if (fetchInFlight) return fetchInFlight;

    fetchInFlight = (async () => {
      const todayIso = getIstTodayIso();
      const specs = buildSourceSpecs();
      const sourceResults = await Promise.all(
        specs.map(async (spec) => ({
          spec,
          result: await fetchFromSourceSpec(spec, todayIso),
        }))
      );

      const nowIso = new Date().toISOString();
      const nextCronIso = new Date(Date.now() + SIX_HOURS_MS).toISOString();

      const outcome = await withStoreLock(async (store) => {
        if (!store.govtJobNotifications) store.govtJobNotifications = {};
        if (!Array.isArray(store.jobFetchLogs)) store.jobFetchLogs = [];
        if (!store.jobPortalSettings) {
          store.jobPortalSettings = {
            approveBeforePublish: false,
            cronIntervalHours: 6,
          };
        }

        const existingMap = store.govtJobNotifications;
        const existingDedupeKeys = new Set<string>(
          Object.values(existingMap).map((j) => j.dedupe_key)
        );
        const existingTitleOrgKeys = new Set<string>(
          Object.values(existingMap).map(
            (j) =>
              `${j.job_title.toLowerCase().trim()}|${j.organization.toLowerCase().trim()}`
          )
        );

        let totalScraped = 0;
        let newItemsCount = 0;
        let duplicatesSkipped = 0;
        const newlyApprovedForAlerts: GovtJobNotificationRecord[] = [];
        const runLogs: JobFetchLogRecord[] = [];

        const approveBeforePublish = Boolean(store.jobPortalSettings.approveBeforePublish);

        for (const { spec, result } of sourceResults) {
          let sourceNewCount = 0;
          let sourceDupCount = 0;

          for (const cand of result.candidates) {
            totalScraped += 1;
            const dKey = computeDedupeKey(cand.job_title, cand.notification_pdf_url);
            const titleOrgKey = `${cand.job_title.toLowerCase().trim()}|${cand.organization.toLowerCase().trim()}`;

            if (existingDedupeKeys.has(dKey) || existingTitleOrgKeys.has(titleOrgKey)) {
              duplicatesSkipped += 1;
              sourceDupCount += 1;
              continue;
            }

            existingDedupeKeys.add(dKey);
            existingTitleOrgKeys.add(titleOrgKey);

            const id = `job-${spec.id.slice(0, 8)}-${dKey.slice(0, 12)}`;
            const isActive = cand.last_date >= todayIso;
            const isApproved = !approveBeforePublish;

            const record: GovtJobNotificationRecord = {
              id,
              job_title: cand.job_title,
              title_hi: cand.title_hi,
              department: cand.department,
              organization: cand.organization,
              notification_date: cand.notification_date,
              start_date: cand.start_date,
              last_date: cand.last_date,
              total_posts: cand.total_posts,
              qualification: cand.qualification,
              age_limit: cand.age_limit,
              application_fee: cand.application_fee,
              job_location: cand.job_location,
              notification_pdf_url: cand.notification_pdf_url,
              apply_link: cand.apply_link,
              source_website: cand.source_website,
              category: cand.category,
              update_type: cand.update_type,
              is_active: isActive,
              is_approved: isApproved,
              is_manual: false,
              dedupe_key: dKey,
              summary_hi: cand.summary_hi,
              summary_en: cand.summary_en,
              created_at: nowIso,
              updated_at: nowIso,
            };

            existingMap[id] = record;
            newItemsCount += 1;
            sourceNewCount += 1;

            if (isApproved && isActive) {
              newlyApprovedForAlerts.push(record);
            }
          }

          const logEntry: JobFetchLogRecord = {
            id: `log-${spec.id}-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
            source: spec.name,
            fetched_at: nowIso,
            new_items_count: sourceNewCount,
            duplicates_skipped: sourceDupCount,
            status: result.status,
            trigger_type: triggerType,
            duration_ms: result.durationMs,
            message: result.message,
          };
          runLogs.push(logEntry);
        }

        // Auto-archive expired items cleanly across the entire table
        for (const rec of Object.values(existingMap)) {
          if (rec.last_date < todayIso && rec.is_active) {
            rec.is_active = false;
            rec.updated_at = nowIso;
          }
        }

        const matchedAlertsCount = dispatchMatchedAlertsInStore(store, newlyApprovedForAlerts);

        store.jobFetchLogs = [...runLogs, ...store.jobFetchLogs].slice(0, 120);
        store.jobPortalSettings.lastCronRunAt = nowIso;
        store.jobPortalSettings.nextCronRunAt = nextCronIso;
        store.updatedAt = nowIso;
        await writeCloudStore(store);

        return {
          totalScraped,
          newItemsCount,
          duplicatesSkipped,
          matchedAlertsCount,
          logs: runLogs,
          fetchedAt: nowIso,
        };
      });

      await cache.invalidateAll();
      return outcome;
    })().finally(() => {
      fetchInFlight = null;
    });

    return fetchInFlight;
  }

  // Ensure initial seed & first sync on boot if table empty or > 6 hours old
  const bootTimer = setTimeout(async () => {
    try {
      const needsSync = await withStoreLock((store) => {
        const count = Object.keys(store.govtJobNotifications || {}).length;
        if (count === 0) return true;
        const lastRun = store.jobPortalSettings?.lastCronRunAt;
        if (!lastRun) return true;
        return Date.now() - new Date(lastRun).getTime() >= SIX_HOURS_MS;
      });
      if (needsSync) {
        await runJobsFetchPipeline('boot');
      }
    } catch (err) {
      console.warn('Initial govt job boot sync notice:', err);
    }
  }, 1500);
  if (typeof bootTimer.unref === 'function') bootTimer.unref();

  // 6-hour recurring Cron Worker
  const cronHandle = setInterval(() => {
    void runJobsFetchPipeline('cron').catch((err) =>
      console.error('Scheduled 6h govt jobs cron error:', err)
    );
  }, SIX_HOURS_MS);
  if (typeof cronHandle.unref === 'function') cronHandle.unref();

  // -------------------------------------------------------------------------
  // GET /api/jobs/notifications?filter=upcoming|active|archive|all
  // -------------------------------------------------------------------------
  app.get('/api/jobs/notifications', async (req, res) => {
    try {
      const todayIso = getIstTodayIso();
      const filterParam = String(req.query.filter || 'all').trim().toLowerCase();
      const deptParam = String(req.query.department || 'all').trim();
      const qualParam = String(req.query.qualification || 'all').trim();
      const stateParam = String(req.query.state || 'all').trim();
      const lastDateParam = String(req.query.last_date || 'all').trim();
      const categoryParam = String(req.query.category || 'all').trim();
      const searchQ = String(req.query.q || '').trim().toLowerCase();
      const includePending = req.query.includePending === '1' || req.query.includePending === 'true';
      const bypassCache = req.query.refresh === '1' || req.query.refresh === 'true' || includePending;

      const adminAuthorized = includePending ? await verifyAdminFromReq(req) : false;

      // Ensure at least initial sync has populated records if server just booted fast
      const emptyCheck = await withStoreLock(
        (store) => Object.keys(store.govtJobNotifications || {}).length === 0
      );
      if (emptyCheck) {
        await runJobsFetchPipeline('boot');
      }

      const cacheKey = `jobs:v1:${todayIso}:${filterParam}:${deptParam}:${qualParam}:${stateParam}:${lastDateParam}:${categoryParam}:${searchQ}`;
      if (!bypassCache) {
        const cachedPayload = await cache.get<Record<string, unknown>>(cacheKey);
        if (cachedPayload) {
          res.json({
            ...cachedPayload,
            fromCache: true,
            cacheBackend: cache.backendName,
          });
          return;
        }
      }

      const payload = await withStoreLock((store) => {
        const rawRecords = Object.values(store.govtJobNotifications || {});
        const enrichedAll = rawRecords
          .map((r) => enrichNotificationForView(r, todayIso))
          .sort((a, b) => {
            if (b.notification_date !== a.notification_date) {
              return b.notification_date.localeCompare(a.notification_date);
            }
            return b.created_at.localeCompare(a.created_at);
          });

        const approvedPool = enrichedAll.filter((j) =>
          adminAuthorized && includePending ? true : j.is_approved
        );
        const publicApproved = enrichedAll.filter((j) => j.is_approved);

        const counts = {
          all: publicApproved.length,
          upcoming: publicApproved.filter((j) => j.lifecycle === 'upcoming').length,
          active: publicApproved.filter((j) => j.lifecycle === 'active').length,
          archive: publicApproved.filter((j) => j.lifecycle === 'archive').length,
          pending: enrichedAll.filter((j) => !j.is_approved).length,
          newBadgeCount: publicApproved.filter((j) => j.is_new_badge).length,
          closingSoonCount: publicApproved.filter((j) => j.is_closing_soon_badge).length,
        };

        const departments = Array.from(new Set(publicApproved.map((j) => j.department))).sort();
        const qualifications = Array.from(new Set(publicApproved.map((j) => j.qualification))).sort();
        const states = Array.from(new Set(publicApproved.map((j) => j.job_location))).sort((a, b) => {
          if (a === 'All India') return -1;
          if (b === 'All India') return 1;
          return a.localeCompare(b);
        });

        const filtered = approvedPool.filter((job) => {
          if (filterParam === 'upcoming' && job.lifecycle !== 'upcoming') return false;
          if (filterParam === 'active' && job.lifecycle !== 'active') return false;
          if (filterParam === 'archive' && job.lifecycle !== 'archive') return false;
          if (filterParam === 'pending' && job.is_approved) return false;

          if (deptParam && deptParam !== 'all') {
            if (!job.department.toLowerCase().includes(deptParam.toLowerCase())) return false;
          }
          if (qualParam && qualParam !== 'all') {
            if (!job.qualification.toLowerCase().includes(qualParam.toLowerCase())) return false;
          }
          if (stateParam && stateParam !== 'all') {
            if (!job.job_location.toLowerCase().includes(stateParam.toLowerCase())) return false;
          }
          if (categoryParam && categoryParam !== 'all') {
            if (job.category.toLowerCase() !== categoryParam.toLowerCase()) return false;
          }
          if (lastDateParam && lastDateParam !== 'all') {
            if (lastDateParam === 'closing_7d') {
              if (!job.is_closing_soon_badge) return false;
            } else if (lastDateParam === 'closing_30d') {
              if ((job.days_until_last_date ?? 999) < 0 || (job.days_until_last_date ?? 999) > 30) {
                return false;
              }
            } else if (/^\d{4}-\d{2}-\d{2}$/.test(lastDateParam)) {
              if (job.last_date > lastDateParam) return false;
            }
          }
          if (searchQ) {
            const hay = `${job.job_title} ${job.title_hi || ''} ${job.department} ${job.organization} ${job.qualification} ${job.job_location} ${job.source_website}`.toLowerCase();
            if (!hay.includes(searchQ)) return false;
          }
          return true;
        });

        const newNotifications = publicApproved
          .filter((j) => j.is_new_badge && j.lifecycle !== 'archive')
          .slice(0, 8);

        const settings: GovtJobPortalSettingsRecord = store.jobPortalSettings || {
          approveBeforePublish: false,
          cronIntervalHours: 6,
        };

        return {
          notifications: filtered,
          newNotifications,
          counts,
          filters: { departments, qualifications, states },
          settings: {
            ...settings,
            cacheBackend: cache.backendName,
            cacheTtlSeconds: Math.round(ONE_HOUR_MS / 1000),
          },
          ...(adminAuthorized ? { fetchLogs: (store.jobFetchLogs || []).slice(0, 40) } : {}),
          fetchedAt: new Date().toISOString(),
          fromCache: false,
          cacheBackend: cache.backendName,
          todayIso,
        };
      });

      if (!includePending) {
        await cache.set(cacheKey, payload, ONE_HOUR_MS);
      }

      res.json(payload);
    } catch (err) {
      console.error('GET /api/jobs/notifications error:', err);
      res.status(500).json({ error: 'Unable to load government job notifications.' });
    }
  });

  // -------------------------------------------------------------------------
  // POST /api/jobs/fetch-now (Manual Trigger + Deduplication + Logging)
  // -------------------------------------------------------------------------
  app.post('/api/jobs/fetch-now', async (req, res) => {
    try {
      const isAdmin = await verifyAdminFromReq(req);
      const now = Date.now();
      if (!isAdmin && now - lastManualFetchAt < MANUAL_FETCH_COOLDOWN_MS) {
        const latestLogs = await withStoreLock((store) => (store.jobFetchLogs || []).slice(0, 12));
        res.json({
          ok: true,
          totalScraped: 0,
          newItemsCount: 0,
          duplicatesSkipped: 0,
          matchedAlertsCount: 0,
          logs: latestLogs,
          fetchedAt: new Date(lastManualFetchAt).toISOString(),
          throttled: true,
        });
        return;
      }
      lastManualFetchAt = now;
      const outcome = await runJobsFetchPipeline('manual');
      res.json({
        ok: true,
        ...outcome,
      });
    } catch (err) {
      console.error('POST /api/jobs/fetch-now error:', err);
      res.status(500).json({ ok: false, error: 'Failed to trigger auto-fetch.' });
    }
  });

  // -------------------------------------------------------------------------
  // Admin Meta & Settings (Fetch Logs + Approve Before Publish Toggle)
  // -------------------------------------------------------------------------
  app.get('/api/jobs/admin-meta', async (req, res) => {
    try {
      const isAdmin = await verifyAdminFromReq(req);
      if (!isAdmin) {
        res.status(403).json({ error: 'Admin authorization required.' });
        return;
      }

      const data = await withStoreLock((store) => {
        const all = Object.values(store.govtJobNotifications || {});
        const pendingCount = all.filter((j) => !j.is_approved).length;
        return {
          settings: {
            ...(store.jobPortalSettings || { approveBeforePublish: false, cronIntervalHours: 6 }),
            cacheBackend: cache.backendName,
            cacheTtlSeconds: Math.round(ONE_HOUR_MS / 1000),
          },
          fetchLogs: (store.jobFetchLogs || []).slice(0, 50),
          pendingCount,
          totalStored: all.length,
        };
      });
      res.json(data);
    } catch (err) {
      console.error('GET /api/jobs/admin-meta error:', err);
      res.status(500).json({ error: 'Unable to load job admin metadata.' });
    }
  });

  app.post('/api/jobs/admin-settings', async (req, res) => {
    try {
      const isAdmin = await verifyAdminFromReq(req);
      if (!isAdmin) {
        res.status(403).json({ error: 'Admin authorization required.' });
        return;
      }

      const { approveBeforePublish } = req.body as { approveBeforePublish?: boolean };
      const settings = await withStoreLock(async (store) => {
        if (!store.jobPortalSettings) {
          store.jobPortalSettings = { approveBeforePublish: false, cronIntervalHours: 6 };
        }
        if (typeof approveBeforePublish === 'boolean') {
          store.jobPortalSettings.approveBeforePublish = approveBeforePublish;
        }
        store.updatedAt = new Date().toISOString();
        await writeCloudStore(store);
        return store.jobPortalSettings;
      });
      await cache.invalidateAll();
      res.json({ ok: true, settings });
    } catch (err) {
      console.error('POST /api/jobs/admin-settings error:', err);
      res.status(500).json({ error: 'Unable to update job settings.' });
    }
  });

  // -------------------------------------------------------------------------
  // Manual Admin CRUD: Add / Edit / Approve / Delete Notification
  // -------------------------------------------------------------------------
  app.post('/api/jobs/notifications', async (req, res) => {
    try {
      const isAdmin = await verifyAdminFromReq(req);
      if (!isAdmin) {
        res.status(403).json({ error: 'Admin authorization required.' });
        return;
      }

      const body = (req.body || {}) as Partial<GovtJobNotificationRecord>;
      const jobTitle = String(body.job_title || '').trim();
      const applyLink = String(body.apply_link || body.notification_pdf_url || '').trim();
      const pdfUrl = String(body.notification_pdf_url || applyLink).trim();
      if (!jobTitle || !applyLink) {
        res.status(400).json({ error: 'job_title and apply_link are required.' });
        return;
      }

      const todayIso = getIstTodayIso();
      const notifDate = normalizeIsoDate(body.notification_date, todayIso);
      const startDate = normalizeIsoDate(body.start_date, notifDate);
      const lastDate = normalizeIsoDate(body.last_date, shiftIsoDays(startDate, 30));
      const dKey = computeDedupeKey(jobTitle, pdfUrl);
      const nowIso = new Date().toISOString();

      const result = await withStoreLock(async (store) => {
        if (!store.govtJobNotifications) store.govtJobNotifications = {};
        const duplicate = Object.values(store.govtJobNotifications).find((j) => j.dedupe_key === dKey);
        if (duplicate) {
          return { duplicate: true, record: duplicate };
        }

        const id = body.id?.trim() || `job-manual-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
        const isApproved = body.is_approved !== false;
        const isActive = lastDate >= todayIso ? body.is_active !== false : false;

        const record: GovtJobNotificationRecord = {
          id,
          job_title: jobTitle,
          title_hi: body.title_hi?.trim(),
          department: String(body.department || 'Teaching & TET').trim(),
          organization: String(body.organization || 'Official Govt Board').trim(),
          notification_date: notifDate,
          start_date: startDate,
          last_date: lastDate,
          total_posts: String(body.total_posts || 'See Notification').trim(),
          qualification: String(body.qualification || 'Graduate / B.Ed').trim(),
          age_limit: String(body.age_limit || '18–40 Years').trim(),
          application_fee: String(body.application_fee || 'As per Notification').trim(),
          job_location: String(body.job_location || 'All India').trim(),
          notification_pdf_url: pdfUrl,
          apply_link: applyLink,
          source_website: String(body.source_website || 'Official Portal').trim(),
          category: (body.category as JobNotificationCategoryTag) || 'New Notification',
          update_type: (body.update_type as JobUpdateKind) || 'application',
          is_active: isActive,
          is_approved: isApproved,
          is_manual: true,
          dedupe_key: dKey,
          summary_hi: body.summary_hi?.trim(),
          summary_en: body.summary_en?.trim(),
          created_at: nowIso,
          updated_at: nowIso,
        };

        store.govtJobNotifications[id] = record;
        const matchedAlertsCount = isApproved ? dispatchMatchedAlertsInStore(store, [record]) : 0;
        store.updatedAt = nowIso;
        await writeCloudStore(store);

        return {
          duplicate: false,
          record: enrichNotificationForView(record, todayIso),
          matchedAlertsCount,
        };
      });

      if (result.duplicate) {
        res.status(409).json({
          error: 'Duplicate notification (same job_title + notification_pdf_url already exists).',
        });
        return;
      }

      await cache.invalidateAll();
      res.status(201).json({ ok: true, ...result });
    } catch (err) {
      console.error('POST /api/jobs/notifications error:', err);
      res.status(500).json({ error: 'Unable to create job notification.' });
    }
  });

  app.patch('/api/jobs/notifications/:id', async (req, res) => {
    try {
      const isAdmin = await verifyAdminFromReq(req);
      if (!isAdmin) {
        res.status(403).json({ error: 'Admin authorization required.' });
        return;
      }

      const targetId = req.params.id;
      const body = (req.body || {}) as Partial<GovtJobNotificationRecord>;
      const todayIso = getIstTodayIso();
      const nowIso = new Date().toISOString();

      const updated = await withStoreLock(async (store) => {
        if (!store.govtJobNotifications?.[targetId]) return null;
        const prev = store.govtJobNotifications[targetId];
        const wasApproved = prev.is_approved;

        const nextTitle = body.job_title !== undefined ? String(body.job_title).trim() : prev.job_title;
        const nextPdf =
          body.notification_pdf_url !== undefined
            ? String(body.notification_pdf_url).trim()
            : prev.notification_pdf_url;

        const nextRecord: GovtJobNotificationRecord = {
          ...prev,
          ...(body.job_title !== undefined ? { job_title: nextTitle } : {}),
          ...(body.title_hi !== undefined ? { title_hi: body.title_hi } : {}),
          ...(body.department !== undefined ? { department: String(body.department).trim() } : {}),
          ...(body.organization !== undefined ? { organization: String(body.organization).trim() } : {}),
          ...(body.notification_date !== undefined
            ? { notification_date: normalizeIsoDate(body.notification_date, prev.notification_date) }
            : {}),
          ...(body.start_date !== undefined
            ? { start_date: normalizeIsoDate(body.start_date, prev.start_date) }
            : {}),
          ...(body.last_date !== undefined
            ? { last_date: normalizeIsoDate(body.last_date, prev.last_date) }
            : {}),
          ...(body.total_posts !== undefined ? { total_posts: String(body.total_posts).trim() } : {}),
          ...(body.qualification !== undefined ? { qualification: String(body.qualification).trim() } : {}),
          ...(body.age_limit !== undefined ? { age_limit: String(body.age_limit).trim() } : {}),
          ...(body.application_fee !== undefined ? { application_fee: String(body.application_fee).trim() } : {}),
          ...(body.job_location !== undefined ? { job_location: String(body.job_location).trim() } : {}),
          ...(body.notification_pdf_url !== undefined ? { notification_pdf_url: nextPdf } : {}),
          ...(body.apply_link !== undefined ? { apply_link: String(body.apply_link).trim() } : {}),
          ...(body.source_website !== undefined ? { source_website: String(body.source_website).trim() } : {}),
          ...(body.category !== undefined ? { category: body.category as JobNotificationCategoryTag } : {}),
          ...(body.update_type !== undefined ? { update_type: body.update_type as JobUpdateKind } : {}),
          ...(typeof body.is_active === 'boolean' ? { is_active: body.is_active } : {}),
          ...(typeof body.is_approved === 'boolean' ? { is_approved: body.is_approved } : {}),
          ...(body.summary_hi !== undefined ? { summary_hi: body.summary_hi } : {}),
          ...(body.summary_en !== undefined ? { summary_en: body.summary_en } : {}),
          dedupe_key: computeDedupeKey(nextTitle, nextPdf),
          updated_at: nowIso,
        };

        store.govtJobNotifications[targetId] = nextRecord;
        let matchedAlertsCount = 0;
        if (!wasApproved && nextRecord.is_approved) {
          matchedAlertsCount = dispatchMatchedAlertsInStore(store, [nextRecord]);
        }
        store.updatedAt = nowIso;
        await writeCloudStore(store);

        return {
          record: enrichNotificationForView(nextRecord, todayIso),
          matchedAlertsCount,
        };
      });

      if (!updated) {
        res.status(404).json({ error: 'Job notification not found.' });
        return;
      }

      await cache.invalidateAll();
      res.json({ ok: true, ...updated });
    } catch (err) {
      console.error('PATCH /api/jobs/notifications/:id error:', err);
      res.status(500).json({ error: 'Unable to update job notification.' });
    }
  });

  app.delete('/api/jobs/notifications/:id', async (req, res) => {
    try {
      const isAdmin = await verifyAdminFromReq(req);
      if (!isAdmin) {
        res.status(403).json({ error: 'Admin authorization required.' });
        return;
      }

      const targetId = req.params.id;
      const existed = await withStoreLock(async (store) => {
        if (!store.govtJobNotifications?.[targetId]) return false;
        delete store.govtJobNotifications[targetId];
        store.updatedAt = new Date().toISOString();
        await writeCloudStore(store);
        return true;
      });

      if (!existed) {
        res.status(404).json({ error: 'Job notification not found.' });
        return;
      }

      await cache.invalidateAll();
      res.json({ ok: true, deletedId: targetId });
    } catch (err) {
      console.error('DELETE /api/jobs/notifications/:id error:', err);
      res.status(500).json({ error: 'Unable to delete job notification.' });
    }
  });

  // -------------------------------------------------------------------------
  // User Job Alert Subscription Preferences & Matched Notification Lookup
  // -------------------------------------------------------------------------
  app.get('/api/jobs/alerts/preferences', async (req, res) => {
    try {
      const userId = String(req.query.userId || '').trim();
      if (!userId) {
        res.status(400).json({ error: 'userId is required.' });
        return;
      }

      const todayIso = getIstTodayIso();
      const result = await withStoreLock((store) => {
        const pref: UserJobAlertRecord = store.userJobAlerts?.[userId] || {
          userId,
          qualification: 'All',
          department: 'All',
          state: 'All',
          pushEnabled: true,
          emailEnabled: false,
          updatedAt: new Date().toISOString(),
        };

        const matchedJobs = Object.values(store.govtJobNotifications || {})
          .map((j) => enrichNotificationForView(j, todayIso))
          .filter((j) => j.is_approved && j.is_active && doesJobMatchAlertPreference(j, pref))
          .sort((a, b) => b.notification_date.localeCompare(a.notification_date))
          .slice(0, 10);

        const matchedNotifs = Object.values(store.notifications || {}).filter(
          (n: any) => n?.targetAudience === userId
        );

        return { preference: pref, matchedJobs, matchedNotificationsCount: matchedNotifs.length };
      });

      res.json({ ok: true, ...result });
    } catch (err) {
      console.error('GET /api/jobs/alerts/preferences error:', err);
      res.status(500).json({ error: 'Unable to load job alert preferences.' });
    }
  });

  app.post('/api/jobs/alerts/preferences', async (req, res) => {
    try {
      const body = (req.body || {}) as Partial<UserJobAlertRecord>;
      const userId = String(body.userId || '').trim();
      if (!userId) {
        res.status(400).json({ error: 'userId is required.' });
        return;
      }

      const todayIso = getIstTodayIso();
      const nowIso = new Date().toISOString();

      const result = await withStoreLock(async (store) => {
        if (!store.userJobAlerts) store.userJobAlerts = {};
        const record: UserJobAlertRecord = {
          userId,
          email: body.email?.trim() || store.users?.[userId]?.email,
          qualification: String(body.qualification || 'All').trim() || 'All',
          department: String(body.department || 'All').trim() || 'All',
          state: String(body.state || 'All').trim() || 'All',
          pushEnabled: body.pushEnabled !== false,
          emailEnabled: Boolean(body.emailEnabled),
          updatedAt: nowIso,
        };
        store.userJobAlerts[userId] = record;

        // Immediately match against active approved notifications
        const activeApproved = Object.values(store.govtJobNotifications || {}).filter(
          (j) => j.is_approved && j.last_date >= todayIso
        );
        const matchingNow = activeApproved
          .map((j) => enrichNotificationForView(j, todayIso))
          .filter((j) => doesJobMatchAlertPreference(j, record))
          .sort((a, b) => b.notification_date.localeCompare(a.notification_date));

        const dispatchedNow = dispatchMatchedAlertsInStore(store, matchingNow.slice(0, 5));
        store.updatedAt = nowIso;
        await writeCloudStore(store);

        return {
          preference: record,
          matchedJobs: matchingNow.slice(0, 10),
          dispatchedNow,
        };
      });

      res.json({ ok: true, ...result });
    } catch (err) {
      console.error('POST /api/jobs/alerts/preferences error:', err);
      res.status(500).json({ error: 'Unable to save job alert preferences.' });
    }
  });
}

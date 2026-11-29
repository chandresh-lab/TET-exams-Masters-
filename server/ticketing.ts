import crypto from 'node:crypto';
import fs from 'node:fs/promises';
import path from 'node:path';
import type express from 'express';
import nodemailer from 'nodemailer';
import {
  classifyTicketWithAI,
  generateTicketAnswerWithAI,
  TicketAiClassifierError,
} from './ticketClassifier.ts';

export type TicketStatusServer = 'open' | 'in_progress' | 'waiting_user' | 'resolved' | 'closed';
export type TicketPriorityServer = 'low' | 'medium' | 'high' | 'urgent';
export type TicketCategoryServer =
  | 'exam_doubt'
  | 'payment_pro'
  | 'technical_bug'
  | 'account_otp'
  | 'feedback'
  | 'other';
export type TicketResourceTypeServer = 'pdf' | 'article' | 'video' | 'portal' | 'other';

export interface TicketResourceLinkServerRecord {
  id: string;
  title: string;
  url: string;
  type: TicketResourceTypeServer;
}

export interface TicketNotificationDispatchServerRecord {
  autoTriggered: boolean;
  emailAttempted: boolean;
  emailSent: boolean;
  emailProvider: 'resend' | 'smtp' | 'none';
  emailTarget?: string;
  emailNote?: string;
  pushDispatched: boolean;
  pushNotificationId?: string;
  statusFrom: TicketStatusServer;
  statusTo: TicketStatusServer;
  dispatchedAt: string;
}

export interface TicketReplyServerRecord {
  id: string;
  ticketId: string;
  authorUid: string;
  authorName: string;
  authorRole: 'admin' | 'authorized_staff';
  authorDesignation?: string;
  message: string;
  isInternalNote: boolean;
  isAiAssisted?: boolean;
  aiModel?: string;
  resources?: TicketResourceLinkServerRecord[];
  notificationDispatch?: TicketNotificationDispatchServerRecord;
  createdAt: string;
}

export type TicketClassificationStatusServer = 'classified' | 'unavailable' | 'failed';

export interface TicketAiClassificationServerRecord {
  category: TicketCategoryServer;
  categoryLabel: string;
  priority: TicketPriorityServer;
  urgencyScore: number;
  confidence: number;
  workflowQueue: string;
  reasoning: string;
  suggestedNextAction: string;
  keywords: string[];
  appliedToTicket: boolean;
  model: string;
  classifiedAt: string;
}

export type TicketAttachmentKindServer = 'screenshot' | 'payment_confirmation' | 'other';

export interface TicketAttachmentServerRecord {
  id: string;
  name: string;
  kind: TicketAttachmentKindServer;
  mimeType: string;
  dataUrl: string;
  sizeBytes?: number;
  createdAt: string;
}

export type TicketPaymentVerificationStatusServer = 'pending_verification' | 'verified' | 'rejected';

export interface TicketPaymentVerificationServerRecord {
  status: TicketPaymentVerificationStatusServer;
  selectedPlanId: string;
  selectedPlanTitle?: string;
  expectedAmount?: number;
  transactionRef?: string;
  paymentMethod?: 'upi' | 'card_bank';
  attachmentId?: string;
  assignedPlanId?: string;
  assignedPlanTitle?: string;
  paymentRecordId?: string;
  verifiedByUid?: string;
  verifiedByName?: string;
  verifiedAt?: string;
  verificationNote?: string;
}

export interface SupportTicketServerRecord {
  id: string;
  ticketNumber: string;
  userId: string;
  requesterName: string;
  requesterEmail: string;
  requesterMobile?: string;
  subject: string;
  description: string;
  category: TicketCategoryServer;
  priority: TicketPriorityServer;
  userSelectedCategory?: TicketCategoryServer;
  userSelectedPriority?: TicketPriorityServer;
  aiClassification?: TicketAiClassificationServerRecord;
  aiClassificationStatus?: TicketClassificationStatusServer;
  aiClassificationError?: string;
  attachments?: TicketAttachmentServerRecord[];
  paymentVerification?: TicketPaymentVerificationServerRecord;
  status: TicketStatusServer;
  source: 'ticket_portal' | 'contact_form';
  relatedExam?: string;
  assignedToUid?: string;
  assignedToName?: string;
  assignedToEmail?: string;
  resolutionSummary?: string;
  officialAnswer?: string;
  officialResources?: TicketResourceLinkServerRecord[];
  lastNotificationStatus?: TicketNotificationDispatchServerRecord;
  replies: TicketReplyServerRecord[];
  createdAt: string;
  updatedAt: string;
  resolvedAt?: string;
  lastRepliedBy?: string;
  lastRepliedAt?: string;
}

export interface AuthorizedTicketStaffServerRecord {
  uid: string;
  email: string;
  mobile?: string;
  fullName: string;
  designation: string;
  canAccessAll: boolean;
  canEdit: boolean;
  canAnswer: boolean;
  active: boolean;
  grantedBy: string;
  grantedAt: string;
  updatedAt: string;
}

export interface TicketingSettingsServerRecord {
  autoAiEmailReply?: boolean;
  updatedBy?: string;
  updatedAt?: string;
}

export interface TicketingStoreSlice {
  users: Record<string, any>;
  payments?: Record<string, any>;
  paymentSettings?: any;
  notifications?: Record<string, any>;
  supportTickets?: Record<string, SupportTicketServerRecord>;
  authorizedTicketStaff?: Record<string, AuthorizedTicketStaffServerRecord>;
  ticketingSettings?: TicketingSettingsServerRecord;
  updatedAt: string;
}

export interface SignedTokenPayload {
  uid: string;
  email: string;
  mobile?: string;
  role: 'admin' | 'candidate';
  iat: number;
  exp: number;
}

export interface VerifiedTicketActor {
  uid: string;
  email: string;
  mobile?: string;
  fullName: string;
  isAdmin: boolean;
  isAuthorizedPerson: boolean;
  staffProfile: AuthorizedTicketStaffServerRecord | null;
  canAccessTickets: boolean;
  canEditTickets: boolean;
  canAnswerTickets: boolean;
  canManageStaff: boolean;
}

const VALID_STATUSES = new Set<TicketStatusServer>([
  'open',
  'in_progress',
  'waiting_user',
  'resolved',
  'closed',
]);
const VALID_PRIORITIES = new Set<TicketPriorityServer>(['low', 'medium', 'high', 'urgent']);
const VALID_CATEGORIES = new Set<TicketCategoryServer>([
  'exam_doubt',
  'payment_pro',
  'technical_bug',
  'account_otp',
  'feedback',
  'other',
]);
const VALID_RESOURCE_TYPES = new Set<TicketResourceTypeServer>([
  'pdf',
  'article',
  'video',
  'portal',
  'other',
]);

const STATUS_LABELS_EN: Record<TicketStatusServer, string> = {
  open: 'Open',
  in_progress: 'In Progress',
  waiting_user: 'Waiting Candidate',
  resolved: 'Resolved / Answered',
  closed: 'Closed',
};

const STATUS_LABELS_HI: Record<TicketStatusServer, string> = {
  open: 'नया (Open)',
  in_progress: 'प्रगति पर',
  waiting_user: 'अभ्यर्थी प्रतीक्षा',
  resolved: 'समाधान पूर्ण',
  closed: 'बंद (Closed)',
};

const TOKEN_TTL_MS = 14 * 24 * 60 * 60 * 1000;
const FIREBASE_TOKEN_CACHE_TTL_MS = 5 * 60 * 1000;

let cachedHmacSecret: Buffer | null = null;
const firebaseIdTokenCache = new Map<
  string,
  { uid: string; email: string; emailVerified: boolean; expiresAt: number }
>();

function canonicalEmail(val?: string): string {
  return (val || '').trim().toLowerCase();
}

function normalizeDigits(val?: string): string {
  return (val || '').replace(/[^\d]/g, '');
}

function canonicalMobile(val?: string): string {
  const d = normalizeDigits(val);
  if (!d) return '';
  if (d.length === 10) return `+91${d}`;
  if (d.length === 11 && d.startsWith('0')) return `+91${d.slice(1)}`;
  if (d.length === 12 && d.startsWith('91')) return `+${d}`;
  return `+${d}`;
}

function mobilesMatch(a?: string, b?: string): boolean {
  const da = normalizeDigits(a);
  const db = normalizeDigits(b);
  if (!da || !db) return false;
  if (da === db) return true;
  const la = da.length >= 10 ? da.slice(-10) : da;
  const lb = db.length >= 10 ? db.slice(-10) : db;
  return la.length === 10 && lb.length === 10 && la === lb;
}

async function getSessionHmacSecret(dataDir: string): Promise<Buffer> {
  if (cachedHmacSecret) return cachedHmacSecret;

  const envSecret = (process.env.SESSION_SECRET || '').trim();
  if (envSecret.length >= 32) {
    cachedHmacSecret = crypto.createHash('sha256').update(envSecret).digest();
    return cachedHmacSecret;
  }

  const secretPath = path.join(dataDir, '.session-secret');
  try {
    await fs.mkdir(dataDir, { recursive: true });
    const existing = (await fs.readFile(secretPath, 'utf-8')).trim();
    if (/^[a-f0-9]{64}$/i.test(existing)) {
      cachedHmacSecret = Buffer.from(existing, 'hex');
      return cachedHmacSecret;
    }
  } catch {
    // Generate persistent secret on first run
  }

  const generated = crypto.randomBytes(32);
  try {
    await fs.mkdir(dataDir, { recursive: true });
    await fs.writeFile(secretPath, generated.toString('hex'), { encoding: 'utf-8', mode: 0o600 });
  } catch {
    // Keep in-memory secret if disk write fails
  }
  cachedHmacSecret = generated;
  return cachedHmacSecret;
}

export async function issueSignedSessionToken(
  dataDir: string,
  user: { uid: string; email?: string; mobile?: string; role?: string }
): Promise<string> {
  const secret = await getSessionHmacSecret(dataDir);
  const now = Date.now();
  const payload: SignedTokenPayload = {
    uid: String(user.uid || '').trim(),
    email: canonicalEmail(user.email),
    mobile: user.mobile ? canonicalMobile(user.mobile) : undefined,
    role: user.role === 'admin' ? 'admin' : 'candidate',
    iat: now,
    exp: now + TOKEN_TTL_MS,
  };
  const encodedPayload = Buffer.from(JSON.stringify(payload), 'utf-8').toString('base64url');
  const sig = crypto.createHmac('sha256', secret).update(encodedPayload).digest('base64url');
  return `tm1.${encodedPayload}.${sig}`;
}

export async function verifySignedSessionToken(
  dataDir: string,
  token: string
): Promise<SignedTokenPayload | null> {
  const clean = (token || '').trim();
  if (!clean.startsWith('tm1.')) return null;
  const parts = clean.split('.');
  if (parts.length !== 3) return null;
  const [, encodedPayload, providedSig] = parts;
  if (!encodedPayload || !providedSig) return null;

  try {
    const secret = await getSessionHmacSecret(dataDir);
    const expectedSig = crypto
      .createHmac('sha256', secret)
      .update(encodedPayload)
      .digest('base64url');
    const a = Buffer.from(providedSig, 'utf-8');
    const b = Buffer.from(expectedSig, 'utf-8');
    if (a.length !== b.length || !crypto.timingSafeEqual(a, b)) {
      return null;
    }
    const decoded = JSON.parse(
      Buffer.from(encodedPayload, 'base64url').toString('utf-8')
    ) as SignedTokenPayload;
    if (!decoded?.uid || typeof decoded.exp !== 'number' || decoded.exp <= Date.now()) {
      return null;
    }
    return decoded;
  } catch {
    return null;
  }
}

async function verifyFirebaseIdTokenRemote(
  idToken: string,
  firebaseApiKey: string
): Promise<{ uid: string; email: string; emailVerified: boolean } | null> {
  const clean = (idToken || '').trim();
  if (!clean || clean.length < 40 || !firebaseApiKey || clean.startsWith('tm1.')) {
    return null;
  }

  const cacheKey = crypto.createHash('sha256').update(clean).digest('hex');
  const cached = firebaseIdTokenCache.get(cacheKey);
  if (cached && cached.expiresAt > Date.now()) {
    return { uid: cached.uid, email: cached.email, emailVerified: cached.emailVerified };
  }

  try {
    const res = await fetch(
      `https://identitytoolkit.googleapis.com/v1/accounts:lookup?key=${encodeURIComponent(firebaseApiKey)}`,
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ idToken: clean }),
        signal: AbortSignal.timeout(4500),
      }
    );
    if (!res.ok) return null;
    const data = (await res.json().catch(() => ({}))) as {
      users?: Array<{ localId?: string; email?: string; emailVerified?: boolean }>;
    };
    const fbUser = data?.users?.[0];
    if (!fbUser?.localId) return null;
    const verified = {
      uid: String(fbUser.localId),
      email: canonicalEmail(fbUser.email),
      emailVerified: Boolean(fbUser.emailVerified),
    };
    firebaseIdTokenCache.set(cacheKey, {
      ...verified,
      expiresAt: Date.now() + FIREBASE_TOKEN_CACHE_TTL_MS,
    });
    if (firebaseIdTokenCache.size > 500) {
      const now = Date.now();
      for (const [k, v] of firebaseIdTokenCache.entries()) {
        if (v.expiresAt <= now) firebaseIdTokenCache.delete(k);
      }
    }
    return verified;
  } catch {
    return null;
  }
}

export function buildTicketFromContactRecord(record: {
  id: string;
  fullName: string;
  contactInfo: string;
  message: string;
  createdAt: string;
}): SupportTicketServerRecord {
  const cleanContact = String(record.contactInfo || '').trim();
  const isEmail = /^[^\s@<>]+@[^\s@<>]+\.[^\s@<>]+$/.test(cleanContact);
  const safeId = record.id.replace(/[^a-zA-Z0-9_-]/g, '-');
  const cleanMessage = String(record.message || '').trim().slice(0, 4000);
  const firstLine = cleanMessage.split(/\r?\n/)[0]?.trim() || 'Contact Us Inquiry';
  return {
    id: safeId,
    ticketNumber: safeId,
    userId: 'contact-form-user',
    requesterName: String(record.fullName || 'Visitor').trim().slice(0, 100),
    requesterEmail: isEmail ? cleanContact.toLowerCase().slice(0, 120) : 'helpline-contact@tetmaster.in',
    requesterMobile: !isEmail ? canonicalMobile(cleanContact).slice(0, 25) : undefined,
    subject: `Contact Inquiry: ${firstLine.slice(0, 110)}`.slice(0, 160),
    description: cleanMessage,
    category: 'other',
    priority: 'medium',
    userSelectedCategory: 'other',
    userSelectedPriority: 'medium',
    status: 'open',
    source: 'contact_form',
    replies: [],
    createdAt: record.createdAt,
    updatedAt: record.createdAt,
  };
}

export interface EmailDeliveryConfig {
  validEmailFrom: string | null;
  resendApiKey: string | null;
  smtpConfig: { host: string; port: number; user: string; pass: string } | null;
}

async function sendTicketOwnerEmailWithConfig(
  params: {
    ticket: SupportTicketServerRecord;
    reply: TicketReplyServerRecord;
    statusFrom: TicketStatusServer;
    statusTo: TicketStatusServer;
    resources: TicketResourceLinkServerRecord[];
  },
  resolveEmailDeliveryConfig: () => EmailDeliveryConfig
): Promise<{
  emailAttempted: boolean;
  emailSent: boolean;
  emailProvider: 'resend' | 'smtp' | 'none';
  emailTarget?: string;
  emailNote?: string;
}> {
  const targetEmail = canonicalEmail(params.ticket.requesterEmail);
  if (!isDeliverableOwnerEmail(targetEmail)) {
    return {
      emailAttempted: false,
      emailSent: false,
      emailProvider: 'none',
      emailNote: 'No deliverable owner email address on ticket.',
    };
  }

  const { validEmailFrom, resendApiKey, smtpConfig } = resolveEmailDeliveryConfig();
  if (!resendApiKey && !smtpConfig) {
    return {
      emailAttempted: false,
      emailSent: false,
      emailProvider: 'none',
      emailTarget: targetEmail,
      emailNote: 'Email gateway not configured on server (Push notification delivered).',
    };
  }

  const statusFromLabel = STATUS_LABELS_EN[params.statusFrom] || params.statusFrom;
  const statusToLabel = STATUS_LABELS_EN[params.statusTo] || params.statusTo;
  const safeTicketNumber = params.ticket.ticketNumber.replace(/[\r\n]/g, ' ');
  const safeSubject = params.ticket.subject.replace(/[\r\n]/g, ' ').slice(0, 120);
  const subjectLine = `[TET MASTER ${safeTicketNumber}] Status: ${statusToLabel} — ${safeSubject}`;

  const resourcesText =
    params.resources.length > 0
      ? `\n\nSupporting Resources:\n${params.resources
          .map((r, idx) => `${idx + 1}. ${r.title}: ${r.url}`)
          .join('\n')}`
      : '';

  const textBody = [
    `Hello ${params.ticket.requesterName},`,
    '',
    `Your support ticket (${safeTicketNumber}) has been updated by ${params.reply.authorName} (${params.reply.authorDesignation || 'Support Team'}).`,
    `Status Update: ${statusFromLabel} -> ${statusToLabel}`,
    '',
    'Official Response:',
    params.reply.message,
    resourcesText,
    '',
    'Aarav IT Solutions · Jaunpur, Uttar Pradesh · TET MASTER Helpdesk',
  ].join('\n');

  const resourcesHtml =
    params.resources.length > 0
      ? `<div style="margin-top:16px;padding:12px;border-radius:10px;background:#f8fafc;border:1px solid #e2e8f0">
          <strong style="font-size:13px;color:#0f172a">Supporting Resources & Links:</strong>
          <ul style="margin:8px 0 0 18px;padding:0;font-size:13px">
            ${params.resources
              .map(
                (r) =>
                  `<li style="margin:4px 0"><a href="${escapeTicketHtml(r.url)}" target="_blank" rel="noopener noreferrer" style="color:#b45309;font-weight:600">${escapeTicketHtml(r.title)}</a> <span style="color:#64748b">(${escapeTicketHtml((r.type || 'link').toUpperCase())})</span></li>`
              )
              .join('')}
          </ul>
        </div>`
      : '';

  const htmlBody = `<div style="font-family:system-ui,-apple-system,sans-serif;max-width:620px;margin:0 auto;padding:20px;color:#0f172a;background:#ffffff;border:1px solid #e2e8f0;border-radius:14px">
    <div style="border-bottom:1px solid #e2e8f0;padding-bottom:12px;margin-bottom:16px">
      <div style="font-size:11px;font-weight:800;letter-spacing:0.06em;color:#b45309;text-transform:uppercase">TET MASTER SUPPORT DESK</div>
      <h2 style="margin:4px 0 0;font-size:18px;color:#0f172a">Ticket ${escapeTicketHtml(safeTicketNumber)} Updated</h2>
    </div>
    <p style="font-size:14px;margin:0 0 10px">Hello <strong>${escapeTicketHtml(params.ticket.requesterName)}</strong>,</p>
    <p style="font-size:13px;color:#334155;margin:0 0 12px">
      Your support inquiry <strong>"${escapeTicketHtml(safeSubject)}"</strong> has received an official response from
      <strong>${escapeTicketHtml(params.reply.authorName)}</strong> (${escapeTicketHtml(params.reply.authorDesignation || 'Authorized Staff')}).
    </p>
    <div style="display:inline-block;padding:6px 12px;border-radius:8px;background:#ecfdf5;border:1px solid #a7f3d0;color:#065f46;font-size:12px;font-weight:700;margin-bottom:14px">
      Status: ${escapeTicketHtml(statusFromLabel)} &rarr; ${escapeTicketHtml(statusToLabel)}
    </div>
    <div style="padding:14px;border-radius:10px;background:#f8fafc;border:1px solid #cbd5e1;font-size:14px;line-height:1.6;white-space:pre-wrap">${escapeTicketHtml(params.reply.message)}</div>
    ${resourcesHtml}
    <p style="font-size:11px;color:#64748b;margin-top:20px;padding-top:12px;border-top:1px solid #e2e8f0">
      Aarav IT Solutions · Jaunpur, Uttar Pradesh · TET MASTER Helpdesk
    </p>
  </div>`;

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
          to: [targetEmail],
          subject: subjectLine,
          text: textBody,
          html: htmlBody,
        }),
        signal: AbortSignal.timeout(5000),
      });
      if (emailRes.ok) {
        return {
          emailAttempted: true,
          emailSent: true,
          emailProvider: 'resend',
          emailTarget: targetEmail,
          emailNote: `Status update emailed via Resend to ${targetEmail}.`,
        };
      }
    } catch (err: any) {
      console.info('Ticket owner Resend email skipped:', err?.code || err?.name || 'UNAVAILABLE');
    }
  }

  if (smtpConfig) {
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
        to: targetEmail,
        subject: subjectLine,
        text: textBody,
        html: htmlBody,
      });
      return {
        emailAttempted: true,
        emailSent: true,
        emailProvider: 'smtp',
        emailTarget: targetEmail,
        emailNote: `Status update emailed via SMTP to ${targetEmail}.`,
      };
    } catch (err: any) {
      console.info('Ticket owner SMTP email skipped:', err?.code || err?.responseCode || 'AUTH_OR_NETWORK');
    }
  }

  return {
    emailAttempted: true,
    emailSent: false,
    emailProvider: 'none',
    emailTarget: targetEmail,
    emailNote: 'Email gateway unavailable; push notification delivered to ticket owner.',
  };
}

export async function runIntakeTicketClassification<TStore extends TicketingStoreSlice>(
  ticket: SupportTicketServerRecord,
  withStoreLock: <R>(fn: (store: TStore) => Promise<R> | R) => Promise<R>,
  writeCloudStore: (store: TStore) => Promise<void>,
  resolveEmailDeliveryConfig?: () => EmailDeliveryConfig
): Promise<SupportTicketServerRecord> {
  let classifiedTicket = ticket;
  let aiOk = false;

  try {
    const ai = await classifyTicketWithAI(
      {
        subject: ticket.subject,
        description: ticket.description,
        relatedExam: ticket.relatedExam,
        source: ticket.source,
        userSelectedCategory: ticket.userSelectedCategory || ticket.category,
        userSelectedPriority: ticket.userSelectedPriority || ticket.priority,
      },
      true
    );
    aiOk = true;
    const nowIso = new Date().toISOString();
    const updated = await withStoreLock(async (store) => {
      const existing = store.supportTickets?.[ticket.id];
      if (!existing) return null;
      const next: SupportTicketServerRecord = {
        ...existing,
        category: ai.category,
        priority: ai.priority,
        aiClassification: ai,
        aiClassificationStatus: 'classified',
        aiClassificationError: undefined,
        updatedAt: nowIso,
      };
      store.supportTickets![ticket.id] = next;
      store.updatedAt = nowIso;
      await writeCloudStore(store);
      return next;
    });
    classifiedTicket = updated || {
      ...ticket,
      category: ai.category,
      priority: ai.priority,
      aiClassification: ai,
      aiClassificationStatus: 'classified',
      updatedAt: nowIso,
    };
  } catch (err: any) {
    const status: TicketClassificationStatusServer =
      err instanceof TicketAiClassifierError && err.code === 'GEMINI_KEY_MISSING'
        ? 'unavailable'
        : 'failed';
    const cleanErr = String(err?.message || 'AI classification failed.')
      .replace(/[\r\n]+/g, ' ')
      .trim()
      .slice(0, 280);
    const nowIso = new Date().toISOString();
    const updated = await withStoreLock(async (store) => {
      const existing = store.supportTickets?.[ticket.id];
      if (!existing) return null;
      const next: SupportTicketServerRecord = {
        ...existing,
        aiClassificationStatus: status,
        aiClassificationError: cleanErr,
        updatedAt: nowIso,
      };
      store.supportTickets![ticket.id] = next;
      store.updatedAt = nowIso;
      await writeCloudStore(store);
      return next;
    });
    classifiedTicket = updated || {
      ...ticket,
      aiClassificationStatus: status,
      aiClassificationError: cleanErr,
    };
  }

  // Optional Admin-enabled Auto AI Email Reply for new queries
  if (aiOk && resolveEmailDeliveryConfig) {
    try {
      const autoReplyEnabled = await withStoreLock((store) =>
        Boolean(store.ticketingSettings?.autoAiEmailReply)
      );
      if (autoReplyEnabled) {
        const aiAns = await generateTicketAnswerWithAI({
          ticketNumber: classifiedTicket.ticketNumber,
          requesterName: classifiedTicket.requesterName,
          subject: classifiedTicket.subject,
          description: classifiedTicket.description,
          category: classifiedTicket.category,
          priority: classifiedTicket.priority,
          relatedExam: classifiedTicket.relatedExam,
          source: classifiedTicket.source,
          aiClassification: classifiedTicket.aiClassification,
          priorReplies: classifiedTicket.replies,
        });

        const persistedReply = await withStoreLock(async (store) => {
          const latest = store.supportTickets?.[classifiedTicket.id];
          if (!latest) return null;
          const nowIso = new Date().toISOString();
          const previousStatus = latest.status;
          const nextStatus: TicketStatusServer = aiAns.recommendedStatus;
          const replyId = `rep_ai_${Date.now().toString(36)}_${crypto.randomBytes(2).toString('hex')}`;
          const reply: TicketReplyServerRecord = {
            id: replyId,
            ticketId: latest.id,
            authorUid: 'user-76076ck',
            authorName: 'TET MASTER AI Support',
            authorRole: 'admin',
            authorDesignation: 'AI Auto-Responder (Admin Enabled)',
            message: aiAns.answer,
            isInternalNote: false,
            isAiAssisted: true,
            aiModel: aiAns.model,
            createdAt: nowIso,
          };

          const notifId = `notif_tkt_${latest.id}_${Date.now().toString(36)}`;
          const snippet =
            aiAns.answer.length > 220 ? `${aiAns.answer.slice(0, 217)}...` : aiAns.answer;
          const pushNotification = {
            id: notifId,
            type: 'ticket_update',
            targetAudience: 'candidates',
            targetUserId: latest.userId,
            targetEmail: canonicalEmail(latest.requesterEmail),
            ticketId: latest.id,
            ticketNumber: latest.ticketNumber,
            ticketStatus: nextStatus,
            resources: [],
            titleHi: `🤖 टिकट ${latest.ticketNumber} पर AI उत्तर: ${STATUS_LABELS_HI[nextStatus]}`,
            titleEn: `🤖 AI Reply on Ticket ${latest.ticketNumber}: ${STATUS_LABELS_EN[nextStatus]}`,
            messageHi: `स्थिति: ${STATUS_LABELS_HI[previousStatus]} → ${STATUS_LABELS_HI[nextStatus]}। AI उत्तर: ${snippet}`,
            messageEn: `Status: ${STATUS_LABELS_EN[previousStatus]} → ${STATUS_LABELS_EN[nextStatus]}. AI Reply: ${snippet}`,
            actionUrl: '/support-tickets',
            createdBy: 'TET MASTER AI Support',
            timestamp: nowIso,
            read: false,
          };

          store.notifications = store.notifications || {};
          store.notifications[notifId] = pushNotification;

          const updated: SupportTicketServerRecord = {
            ...latest,
            status: nextStatus,
            officialAnswer: aiAns.answer,
            resolutionSummary: latest.resolutionSummary || aiAns.resolutionSummary,
            lastRepliedBy: reply.authorName,
            lastRepliedAt: nowIso,
            resolvedAt:
              nextStatus === 'resolved'
                ? latest.resolvedAt || nowIso
                : latest.resolvedAt,
            replies: [...(Array.isArray(latest.replies) ? latest.replies : []), reply],
            updatedAt: nowIso,
          };

          store.supportTickets![latest.id] = updated;
          store.updatedAt = nowIso;
          await writeCloudStore(store);

          return {
            ticket: updated,
            reply,
            previousStatus,
            nextStatus,
            pushNotification,
          };
        });

        if (persistedReply) {
          const emailResult = await sendTicketOwnerEmailWithConfig(
            {
              ticket: persistedReply.ticket,
              reply: persistedReply.reply,
              statusFrom: persistedReply.previousStatus,
              statusTo: persistedReply.nextStatus,
              resources: [],
            },
            resolveEmailDeliveryConfig
          );

          const dispatch: TicketNotificationDispatchServerRecord = {
            autoTriggered: true,
            emailAttempted: emailResult.emailAttempted,
            emailSent: emailResult.emailSent,
            emailProvider: emailResult.emailProvider,
            emailTarget: emailResult.emailTarget,
            emailNote: emailResult.emailNote,
            pushDispatched: Boolean(persistedReply.pushNotification),
            pushNotificationId: persistedReply.pushNotification?.id,
            statusFrom: persistedReply.previousStatus,
            statusTo: persistedReply.nextStatus,
            dispatchedAt: new Date().toISOString(),
          };

          const finalized = await withStoreLock(async (store) => {
            const latest = store.supportTickets?.[classifiedTicket.id];
            if (!latest) return null;
            const patchedReplies = (latest.replies || []).map((r) =>
              r.id === persistedReply.reply.id ? { ...r, notificationDispatch: dispatch } : r
            );
            const next: SupportTicketServerRecord = {
              ...latest,
              lastNotificationStatus: dispatch,
              replies: patchedReplies,
            };
            store.supportTickets![classifiedTicket.id] = next;
            store.updatedAt = new Date().toISOString();
            await writeCloudStore(store);
            return next;
          });

          classifiedTicket = finalized || persistedReply.ticket;
        }
      }
    } catch (autoErr) {
      console.warn('Intake auto AI email reply skipped:', autoErr);
    }
  }

  return classifiedTicket;
}

function escapeTicketHtml(raw: string): string {
  return String(raw || '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function isDeliverableOwnerEmail(email?: string): boolean {
  const clean = canonicalEmail(email);
  if (!/^[^\s@<>]+@[^\s@<>]+\.[^\s@<>]+$/.test(clean)) return false;
  if (clean === 'candidate@tetmaster.in' || clean === 'helpline-contact@tetmaster.in') {
    return false;
  }
  return true;
}

function sanitizeResourceLinks(raw: unknown): {
  links: TicketResourceLinkServerRecord[];
  error?: string;
} {
  if (raw === undefined || raw === null) return { links: [] };
  if (!Array.isArray(raw)) {
    return { links: [], error: 'Supporting resources must be an array of links.' };
  }
  if (raw.length > 10) {
    return { links: [], error: 'Maximum 10 supporting resource links allowed per response.' };
  }

  const links: TicketResourceLinkServerRecord[] = [];
  for (let i = 0; i < raw.length; i++) {
    const item = raw[i] as { id?: string; title?: string; url?: string; type?: string } | null;
    if (!item || typeof item !== 'object') continue;
    const rawUrl = String(item.url || '').trim();
    if (!rawUrl) continue;

    let parsed: URL;
    try {
      parsed = new URL(rawUrl);
    } catch {
      return { links: [], error: `Invalid supporting resource URL at item #${i + 1}.` };
    }

    if (parsed.protocol !== 'https:' && parsed.protocol !== 'http:') {
      return {
        links: [],
        error: `Only http:// and https:// links are allowed for supporting resources (item #${i + 1}).`,
      };
    }

    const safeHref = parsed.href.slice(0, 512);
    const cleanTitle = String(item.title || '')
      .replace(/[\r\n]+/g, ' ')
      .trim()
      .slice(0, 120);
    const safeType: TicketResourceTypeServer = VALID_RESOURCE_TYPES.has(
      item.type as TicketResourceTypeServer
    )
      ? (item.type as TicketResourceTypeServer)
      : /\.pdf(\?|$)/i.test(parsed.pathname)
        ? 'pdf'
        : 'article';
    const safeId = String(item.id || `res_${Date.now().toString(36)}_${i}`)
      .replace(/[^a-zA-Z0-9_-]/g, '_')
      .slice(0, 64);

    links.push({
      id: safeId,
      title: cleanTitle || parsed.hostname,
      url: safeHref,
      type: safeType,
    });
  }

  return { links };
}

const VALID_ATTACHMENT_KINDS = new Set<TicketAttachmentKindServer>([
  'screenshot',
  'payment_confirmation',
  'other',
]);

const DEFAULT_TICKET_PRO_PLANS = [
  { id: 'sprint', amount: 129, titleEn: '6-Month Exam Sprint', titleHi: '6-माह परीक्षा स्प्रिंट', enabled: true },
  { id: 'annual', amount: 199, titleEn: 'Annual PRO Unlimited', titleHi: 'वार्षिक PRO अनलिमिटेड', enabled: true },
  { id: 'lifetime', amount: 399, titleEn: 'Lifetime Mentor Pass', titleHi: 'लाइफटाइम मेंटर पास', enabled: true },
];

function resolveAvailablePaymentPlans(store: TicketingStoreSlice): Array<{
  id: string;
  amount: number;
  titleEn: string;
  titleHi: string;
  enabled: boolean;
}> {
  const rawPlans = Array.isArray(store.paymentSettings?.plans) && store.paymentSettings.plans.length > 0
    ? store.paymentSettings.plans
    : DEFAULT_TICKET_PRO_PLANS;
  return rawPlans
    .filter((p: any) => p && p.enabled !== false)
    .map((p: any) => ({
      id: String(p.id || '').trim().toLowerCase().slice(0, 32),
      amount: Math.max(1, Math.round(Number(p.amount) || 199)),
      titleEn: String(p.titleEn || p.titleHi || p.id || 'PRO Plan').trim().slice(0, 80),
      titleHi: String(p.titleHi || p.titleEn || p.id || 'PRO प्लान').trim().slice(0, 80),
      enabled: true,
    }))
    .filter((p: any) => Boolean(p.id));
}

function sanitizeTicketAttachments(raw: unknown): {
  attachments: TicketAttachmentServerRecord[];
  error?: string;
} {
  if (raw === undefined || raw === null) return { attachments: [] };
  if (!Array.isArray(raw)) {
    return { attachments: [], error: 'Ticket attachments must be a list.' };
  }
  if (raw.length > 4) {
    return { attachments: [], error: 'Maximum 4 image attachments allowed per ticket.' };
  }

  const attachments: TicketAttachmentServerRecord[] = [];
  for (let i = 0; i < raw.length; i++) {
    const item = raw[i] as {
      id?: string;
      name?: string;
      kind?: string;
      mimeType?: string;
      dataUrl?: string;
      sizeBytes?: number;
      createdAt?: string;
    } | null;
    if (!item || typeof item !== 'object') continue;

    const rawDataUrl = String(item.dataUrl || '').trim();
    if (!rawDataUrl) continue;

    const isBase64Raster = /^data:image\/(png|jpeg|jpg|webp);base64,[A-Za-z0-9+/=]+$/i.test(rawDataUrl);
    const isBundledAsset = /^\/(src\/)?assets\/images\/[a-zA-Z0-9_.\-/]+\.(png|jpe?g|webp)$/i.test(rawDataUrl);
    if (!isBase64Raster && !isBundledAsset) {
      return {
        attachments: [],
        error: `Attachment #${i + 1} must be a valid PNG, JPEG, or WebP screenshot/receipt image.`,
      };
    }

    if (rawDataUrl.length > 360000) {
      return {
        attachments: [],
        error: `Attachment #${i + 1} exceeds the 260 KB compressed image limit.`,
      };
    }

    const kind: TicketAttachmentKindServer = VALID_ATTACHMENT_KINDS.has(
      item.kind as TicketAttachmentKindServer
    )
      ? (item.kind as TicketAttachmentKindServer)
      : 'screenshot';

    const cleanId = String(item.id || `att_${Date.now().toString(36)}_${i}`)
      .replace(/[^a-zA-Z0-9_-]/g, '_')
      .slice(0, 64);

    const cleanName = String(item.name || (kind === 'payment_confirmation' ? 'payment-receipt.jpg' : 'screenshot.jpg'))
      .replace(/[\r\n<>]+/g, ' ')
      .trim()
      .slice(0, 120);

    const mimeType = isBase64Raster
      ? rawDataUrl.slice(5, rawDataUrl.indexOf(';')).toLowerCase()
      : 'image/jpeg';

    attachments.push({
      id: cleanId,
      name: cleanName || `attachment-${i + 1}.jpg`,
      kind,
      mimeType,
      dataUrl: rawDataUrl,
      sizeBytes: Number(item.sizeBytes) > 0 ? Math.round(Number(item.sizeBytes)) : rawDataUrl.length,
      createdAt: String(item.createdAt || new Date().toISOString()).slice(0, 64),
    });
  }

  return { attachments };
}

export interface RegisterTicketingDeps<TStore extends TicketingStoreSlice> {
  app: express.Express;
  dataDir: string;
  firebaseApiKey: string;
  withStoreLock: <R>(fn: (store: TStore) => Promise<R> | R) => Promise<R>;
  writeCloudStore: (store: TStore) => Promise<void>;
  isAdminEmailOrMob: (email?: string, mobile?: string) => boolean;
  resolveEmailDeliveryConfig: () => EmailDeliveryConfig;
}

export interface VerifiedRequestIdentity {
  uid: string;
  email: string;
  mobile?: string;
  role: 'admin' | 'candidate';
  isAdmin: boolean;
}

export async function resolveVerifiedRequestIdentity<TStore extends TicketingStoreSlice>(params: {
  req: express.Request;
  dataDir: string;
  firebaseApiKey: string;
  store: TStore;
  isAdminEmailOrMob: (email?: string, mobile?: string) => boolean;
}): Promise<VerifiedRequestIdentity | null> {
  const { req, dataDir, firebaseApiKey, store, isAdminEmailOrMob } = params;
  const authHeader = String(req.headers.authorization || '');
  const bearer = authHeader.toLowerCase().startsWith('bearer ')
    ? authHeader.slice(7).trim()
    : String(req.headers['x-session-token'] || '').trim();
  const firebaseHeader = String(req.headers['x-firebase-token'] || '').trim();

  let verifiedIdentity: {
    uid: string;
    email: string;
    mobile?: string;
    emailVerified: boolean;
    signedRole?: 'admin' | 'candidate';
  } | null = null;

  if (bearer) {
    const signed = await verifySignedSessionToken(dataDir, bearer);
    if (signed) {
      verifiedIdentity = {
        uid: signed.uid,
        email: canonicalEmail(signed.email),
        mobile: signed.mobile,
        emailVerified: true,
        signedRole: signed.role,
      };
    } else {
      const fbVerified = await verifyFirebaseIdTokenRemote(bearer, firebaseApiKey);
      if (fbVerified) {
        verifiedIdentity = {
          uid: fbVerified.uid,
          email: fbVerified.email,
          emailVerified: fbVerified.emailVerified,
        };
      }
    }
  }

  if (!verifiedIdentity && firebaseHeader) {
    const fbVerified = await verifyFirebaseIdTokenRemote(firebaseHeader, firebaseApiKey);
    if (fbVerified) {
      verifiedIdentity = {
        uid: fbVerified.uid,
        email: fbVerified.email,
        emailVerified: fbVerified.emailVerified,
      };
    }
  }

  if (!verifiedIdentity) return null;

  const usersMap = store.users || {};
  const matchedUser =
    usersMap[verifiedIdentity.uid] ||
    Object.values(usersMap).find(
      (u: any) =>
        (verifiedIdentity!.email && canonicalEmail(u?.email) === verifiedIdentity!.email) ||
        (verifiedIdentity!.mobile && mobilesMatch(u?.mobile, verifiedIdentity!.mobile))
    ) ||
    null;

  const resolvedUid = matchedUser?.uid || verifiedIdentity.uid;
  const resolvedEmail = canonicalEmail(matchedUser?.email || verifiedIdentity.email);
  const resolvedMobile = matchedUser?.mobile || verifiedIdentity.mobile;

  const isAdmin =
    verifiedIdentity.signedRole === 'admin' ||
    (verifiedIdentity.emailVerified && isAdminEmailOrMob(resolvedEmail, resolvedMobile)) ||
    matchedUser?.role === 'admin' ||
    resolvedUid === 'user-76076ck';

  return {
    uid: resolvedUid,
    email: resolvedEmail,
    mobile: resolvedMobile,
    role: isAdmin ? 'admin' : 'candidate',
    isAdmin,
  };
}

export function registerTicketingRoutes<TStore extends TicketingStoreSlice>({
  app,
  dataDir,
  firebaseApiKey,
  withStoreLock,
  writeCloudStore,
  isAdminEmailOrMob,
  resolveEmailDeliveryConfig,
}: RegisterTicketingDeps<TStore>) {
  const resolveActorFromRequest = async (
    req: express.Request,
    store: TStore
  ): Promise<VerifiedTicketActor | null> => {
    const verified = await resolveVerifiedRequestIdentity({
      req,
      dataDir,
      firebaseApiKey,
      store,
      isAdminEmailOrMob,
    });
    if (!verified) return null;

    const usersMap = store.users || {};
    const matchedUser = usersMap[verified.uid] || null;
    const resolvedName = String(
      matchedUser?.fullName || (verified.email ? verified.email.split('@')[0] : 'Staff Member')
    ).slice(0, 100);

    const staffMap = store.authorizedTicketStaff || {};
    const staffProfile =
      Object.values(staffMap).find((s) => {
        if (!s || !s.active) return false;
        if (s.uid === verified.uid) return true;
        if (verified.email && canonicalEmail(s.email) === verified.email) return true;
        if (verified.mobile && s.mobile && mobilesMatch(s.mobile, verified.mobile)) return true;
        return false;
      }) || null;

    const isAuthorizedPerson = Boolean(staffProfile && staffProfile.active && staffProfile.canAccessAll !== false);

    return {
      uid: verified.uid,
      email: verified.email,
      mobile: verified.mobile,
      fullName: resolvedName,
      isAdmin: verified.isAdmin,
      isAuthorizedPerson,
      staffProfile,
      canAccessTickets: verified.isAdmin || isAuthorizedPerson,
      canEditTickets: verified.isAdmin || Boolean(isAuthorizedPerson && staffProfile?.canEdit !== false),
      canAnswerTickets: verified.isAdmin || Boolean(isAuthorizedPerson && staffProfile?.canAnswer !== false),
      canManageStaff: verified.isAdmin,
    };
  };

  // Exchange verified Firebase ID Token (Google Sign-In) for durable server session token
  app.post('/api/auth/firebase-session', async (req, res) => {
    try {
      const { idToken } = (req.body || {}) as { idToken?: string };
      if (!idToken) {
        res.status(400).json({ ok: false, error: 'Missing Firebase ID token.' });
        return;
      }
      const fbUser = await verifyFirebaseIdTokenRemote(idToken, firebaseApiKey);
      if (!fbUser) {
        res.status(401).json({ ok: false, error: 'Invalid or expired Firebase token.' });
        return;
      }

      const tokenResult = await withStoreLock(async (store) => {
        const matched =
          store.users[fbUser.uid] ||
          Object.values(store.users || {}).find(
            (u: any) => fbUser.email && canonicalEmail(u?.email) === fbUser.email
          );
        const isAdmin =
          (fbUser.emailVerified && isAdminEmailOrMob(fbUser.email, matched?.mobile)) ||
          matched?.role === 'admin';

        const sessionToken = await issueSignedSessionToken(dataDir, {
          uid: matched?.uid || fbUser.uid,
          email: fbUser.email || matched?.email,
          mobile: matched?.mobile,
          role: isAdmin ? 'admin' : 'candidate',
        });
        return { sessionToken };
      });

      res.json({ ok: true, sessionToken: tokenResult.sessionToken });
    } catch (err) {
      console.error('Firebase session exchange error:', err);
      res.status(500).json({ ok: false, error: 'Unable to create verified session token.' });
    }
  });

  // Return verified caller's ticket permissions only (no leakage of tickets or staff lists)
  app.get('/api/tickets/me-access', async (req, res) => {
    try {
      const actor = await withStoreLock((store) => resolveActorFromRequest(req, store));
      if (!actor) {
        res.json({
          authenticated: false,
          isAdmin: false,
          isAuthorizedPerson: false,
          canAccessTickets: false,
          canEditTickets: false,
          canAnswerTickets: false,
          canManageStaff: false,
          staffProfile: null,
        });
        return;
      }

      res.json({
        authenticated: true,
        isAdmin: actor.isAdmin,
        isAuthorizedPerson: actor.isAuthorizedPerson,
        canAccessTickets: actor.canAccessTickets,
        canEditTickets: actor.canEditTickets,
        canAnswerTickets: actor.canAnswerTickets,
        canManageStaff: actor.canManageStaff,
        staffProfile: actor.staffProfile,
      });
    } catch (err) {
      console.error('Ticket access check error:', err);
      res.status(500).json({
        authenticated: false,
        isAdmin: false,
        isAuthorizedPerson: false,
        canAccessTickets: false,
        canEditTickets: false,
        canAnswerTickets: false,
        canManageStaff: false,
        staffProfile: null,
      });
    }
  });

  // Authenticated candidate/user ticket submission
  app.post('/api/tickets', async (req, res) => {
    try {
      const body = (req.body || {}) as {
        subject?: string;
        description?: string;
        category?: TicketCategoryServer;
        priority?: TicketPriorityServer;
        relatedExam?: string;
        attachments?: Array<{
          id?: string;
          name?: string;
          kind?: string;
          mimeType?: string;
          dataUrl?: string;
          sizeBytes?: number;
          createdAt?: string;
        }>;
        paymentVerification?: {
          selectedPlanId?: string;
          transactionRef?: string;
          paymentMethod?: 'upi' | 'card_bank';
          attachmentId?: string;
        };
      };

      const subject = String(body.subject || '').replace(/[\r\n]+/g, ' ').trim();
      const description = String(body.description || '').trim();
      const category: TicketCategoryServer = VALID_CATEGORIES.has(body.category as TicketCategoryServer)
        ? (body.category as TicketCategoryServer)
        : 'other';
      const priority: TicketPriorityServer = VALID_PRIORITIES.has(body.priority as TicketPriorityServer)
        ? (body.priority as TicketPriorityServer)
        : 'medium';
      const relatedExam = String(body.relatedExam || '').trim().slice(0, 60);

      if (subject.length < 3 || subject.length > 160) {
        res.status(400).json({
          ok: false,
          messageHi: 'कृपया 3 से 160 अक्षरों के बीच स्पष्ट विषय (Subject) लिखें।',
          messageEn: 'Please provide a clear subject (3 to 160 characters).',
        });
        return;
      }

      if (description.length < 5 || description.length > 4000) {
        res.status(400).json({
          ok: false,
          messageHi: 'कृपया 5 से 4000 अक्षरों के बीच समस्या का विस्तृत विवरण लिखें।',
          messageEn: 'Please provide a detailed description (5 to 4000 characters).',
        });
        return;
      }

      const { attachments: validatedAttachments, error: attachmentError } = sanitizeTicketAttachments(
        body.attachments
      );
      if (attachmentError) {
        res.status(400).json({
          ok: false,
          messageHi: attachmentError,
          messageEn: attachmentError,
        });
        return;
      }

      const outcome = await withStoreLock(async (store) => {
        const actor = await resolveActorFromRequest(req, store);
        if (!actor) {
          return { unauthorized: true as const };
        }

        if (!store.supportTickets) store.supportTickets = {};
        const nowIso = new Date().toISOString();
        const yearStr = nowIso.slice(0, 4);
        const randCode = crypto.randomBytes(2).toString('hex').toUpperCase();
        const ticketId = `tkt_${Date.now().toString(36)}_${randCode.toLowerCase()}`;
        const ticketNumber = `TKT-${yearStr}-${randCode}${Date.now().toString(36).slice(-3).toUpperCase()}`;

        const availablePlans = resolveAvailablePaymentPlans(store);
        const paymentProofAttachment = validatedAttachments.find(
          (a) => a.kind === 'payment_confirmation'
        );
        let paymentVerification: TicketPaymentVerificationServerRecord | undefined;
        if (body.paymentVerification?.selectedPlanId || paymentProofAttachment) {
          const requestedPlanId = String(body.paymentVerification?.selectedPlanId || 'annual')
            .trim()
            .toLowerCase();
          const matchedPlan =
            availablePlans.find((p) => p.id === requestedPlanId) || availablePlans[0];
          const cleanTxnRef = String(body.paymentVerification?.transactionRef || '')
            .replace(/[^a-zA-Z0-9_-]/g, '')
            .toUpperCase()
            .slice(0, 64);
          paymentVerification = {
            status: 'pending_verification',
            selectedPlanId: matchedPlan.id,
            selectedPlanTitle: matchedPlan.titleEn,
            expectedAmount: matchedPlan.amount,
            ...(cleanTxnRef ? { transactionRef: cleanTxnRef } : {}),
            paymentMethod:
              body.paymentVerification?.paymentMethod === 'card_bank' ? 'card_bank' : 'upi',
            ...(paymentProofAttachment
              ? { attachmentId: paymentProofAttachment.id }
              : body.paymentVerification?.attachmentId
                ? {
                    attachmentId: String(body.paymentVerification.attachmentId)
                      .replace(/[^a-zA-Z0-9_-]/g, '_')
                      .slice(0, 64),
                  }
                : {}),
          };
        }

        const ticket: SupportTicketServerRecord = {
          id: ticketId,
          ticketNumber,
          userId: actor.uid,
          requesterName: actor.fullName,
          requesterEmail: actor.email || 'candidate@tetmaster.in',
          requesterMobile: actor.mobile,
          subject,
          description,
          category,
          priority,
          userSelectedCategory: category,
          userSelectedPriority: priority,
          ...(validatedAttachments.length > 0 ? { attachments: validatedAttachments } : {}),
          ...(paymentVerification ? { paymentVerification } : {}),
          status: 'open',
          source: 'ticket_portal',
          relatedExam: relatedExam || undefined,
          replies: [],
          createdAt: nowIso,
          updatedAt: nowIso,
        };

        store.supportTickets[ticket.id] = ticket;
        store.updatedAt = nowIso;
        await writeCloudStore(store);

        return { ok: true as const, ticket };
      });

      if ('unauthorized' in outcome) {
        res.status(401).json({
          ok: false,
          messageHi: 'टिकट दर्ज करने के लिए कृपया सत्यापित सत्र से लॉगिन करें।',
          messageEn: 'Please sign in with a verified session to submit a support ticket.',
        });
        return;
      }

      const finalTicket = await runIntakeTicketClassification(
        outcome.ticket,
        withStoreLock,
        writeCloudStore,
        resolveEmailDeliveryConfig
      );

      res.status(201).json({
        ok: true,
        id: finalTicket.id,
        ticketNumber: finalTicket.ticketNumber,
        status: finalTicket.status,
        category: finalTicket.category,
        priority: finalTicket.priority,
        attachments: finalTicket.attachments,
        paymentVerification: finalTicket.paymentVerification,
        aiClassification: finalTicket.aiClassification,
        aiClassificationStatus: finalTicket.aiClassificationStatus,
        autoAiReplySent: Boolean(finalTicket.officialAnswer),
        lastNotificationStatus: finalTicket.lastNotificationStatus,
        createdAt: finalTicket.createdAt,
        messageHi: `आपका सहायता टिकट (${finalTicket.ticketNumber}) सफलतापूर्वक दर्ज हो गया है। केवल एडमिन एवं अधिकृत अधिकारी ही टिकट देखकर उत्तर देंगे।`,
        messageEn: `Your support ticket (${finalTicket.ticketNumber}) has been submitted. Only Admin and Authorized Persons can access and answer it.`,
      });
    } catch (err) {
      console.error('Create ticket error:', err);
      res.status(500).json({ ok: false, error: 'Failed to submit support ticket.' });
    }
  });

  // Strictly Admin & Authorized Staff: List all tickets + assignee options
  app.get('/api/tickets', async (req, res) => {
    try {
      const outcome = await withStoreLock(async (store) => {
        const actor = await resolveActorFromRequest(req, store);
        if (!actor || !actor.canAccessTickets) {
          return { forbidden: true as const, authenticated: Boolean(actor) };
        }

        const allTickets = Object.values(store.supportTickets || {}).sort(
          (a, b) => new Date(b.updatedAt || b.createdAt).getTime() - new Date(a.updatedAt || a.createdAt).getTime()
        );

        const activeStaff = Object.values(store.authorizedTicketStaff || {})
          .filter((s) => s?.active)
          .sort((a, b) => a.fullName.localeCompare(b.fullName));

        const counts = {
          total: allTickets.length,
          open: allTickets.filter((t) => t.status === 'open').length,
          in_progress: allTickets.filter((t) => t.status === 'in_progress').length,
          waiting_user: allTickets.filter((t) => t.status === 'waiting_user').length,
          resolved: allTickets.filter((t) => t.status === 'resolved').length,
          closed: allTickets.filter((t) => t.status === 'closed').length,
        };

        return { tickets: allTickets, activeStaff, counts, actor };
      });

      if ('forbidden' in outcome) {
        res.status(outcome.authenticated ? 403 : 401).json({
          ok: false,
          error: 'Access Denied: Only Admin and Authorized Persons can access tickets.',
          tickets: [],
        });
        return;
      }

      res.json({
        ok: true,
        tickets: outcome.tickets,
        activeStaff: outcome.activeStaff,
        counts: outcome.counts,
      });
    } catch (err) {
      console.error('List tickets error:', err);
      res.status(500).json({ ok: false, tickets: [] });
    }
  });

  // Strictly Admin & Authorized Staff (canEdit): Batch AI auto-triage & workflow classification
  app.post('/api/tickets/classify-batch', async (req, res) => {
    try {
      const body = (req.body || {}) as {
        ticketIds?: string[];
        onlyUnclassified?: boolean;
      };

      const prep = await withStoreLock(async (store) => {
        const actor = await resolveActorFromRequest(req, store);
        if (!actor || !actor.canEditTickets) {
          return { forbidden: true as const, authenticated: Boolean(actor) };
        }
        const all = Object.values(store.supportTickets || {});
        const onlyUnclassified = body.onlyUnclassified !== false;

        let targets: SupportTicketServerRecord[] = [];
        if (Array.isArray(body.ticketIds) && body.ticketIds.length > 0) {
          const wanted = new Set(body.ticketIds.map((id) => String(id || '').trim()).filter(Boolean));
          targets = all.filter((t) => wanted.has(t.id)).slice(0, 10);
        } else {
          targets = all
            .filter((t) => {
              if (onlyUnclassified) {
                return !t.aiClassification || t.aiClassificationStatus !== 'classified';
              }
              return t.status === 'open' || t.status === 'in_progress' || t.status === 'waiting_user';
            })
            .sort(
              (a, b) =>
                new Date(b.updatedAt || b.createdAt).getTime() -
                new Date(a.updatedAt || a.createdAt).getTime()
            )
            .slice(0, 10);
        }

        return { ok: true as const, targets };
      });

      if ('forbidden' in prep) {
        res.status(prep.authenticated ? 403 : 401).json({
          ok: false,
          error: 'Access Denied: Only Admin and Authorized Staff with edit permission can run AI triage.',
        });
        return;
      }

      if (prep.targets.length === 0) {
        res.json({
          ok: true,
          classifiedCount: 0,
          failedCount: 0,
          tickets: [],
          message: 'All targeted support tickets already have active AI classifications.',
        });
        return;
      }

      const succeeded: Array<{ id: string; ai: TicketAiClassificationServerRecord }> = [];
      const failed: Array<{ id: string; error: string }> = [];

      for (const t of prep.targets) {
        try {
          const ai = await classifyTicketWithAI(
            {
              subject: t.subject,
              description: t.description,
              relatedExam: t.relatedExam,
              source: t.source,
              userSelectedCategory: t.userSelectedCategory || t.category,
              userSelectedPriority: t.userSelectedPriority || t.priority,
            },
            true
          );
          succeeded.push({ id: t.id, ai });
        } catch (err: any) {
          if (err instanceof TicketAiClassifierError && err.code === 'GEMINI_KEY_MISSING') {
            res.status(503).json({
              ok: false,
              code: err.code,
              error: err.message,
            });
            return;
          }
          failed.push({
            id: t.id,
            error: String(err?.message || 'AI classification failed.')
              .replace(/[\r\n]+/g, ' ')
              .trim()
              .slice(0, 280),
          });
        }
      }

      const updatedTickets = await withStoreLock(async (store) => {
        const nowIso = new Date().toISOString();
        store.supportTickets = store.supportTickets || {};
        const changed: SupportTicketServerRecord[] = [];

        for (const item of succeeded) {
          const existing = store.supportTickets[item.id];
          if (!existing) continue;
          const next: SupportTicketServerRecord = {
            ...existing,
            userSelectedCategory: existing.userSelectedCategory || existing.category,
            userSelectedPriority: existing.userSelectedPriority || existing.priority,
            category: item.ai.category,
            priority: item.ai.priority,
            aiClassification: item.ai,
            aiClassificationStatus: 'classified',
            aiClassificationError: undefined,
            updatedAt: nowIso,
          };
          store.supportTickets[item.id] = next;
          changed.push(next);
        }

        for (const item of failed) {
          const existing = store.supportTickets[item.id];
          if (!existing) continue;
          const next: SupportTicketServerRecord = {
            ...existing,
            aiClassificationStatus: 'failed',
            aiClassificationError: item.error,
            updatedAt: nowIso,
          };
          store.supportTickets[item.id] = next;
          changed.push(next);
        }

        if (changed.length > 0) {
          store.updatedAt = nowIso;
          await writeCloudStore(store);
        }

        return changed;
      });

      if (succeeded.length === 0 && failed.length > 0) {
        res.status(502).json({
          ok: false,
          classifiedCount: 0,
          failedCount: failed.length,
          error: failed[0].error,
        });
        return;
      }

      res.json({
        ok: true,
        classifiedCount: succeeded.length,
        failedCount: failed.length,
        tickets: updatedTickets,
        lastError: failed[0]?.error,
      });
    } catch (err) {
      console.error('Batch classify tickets error:', err);
      res.status(500).json({ ok: false, error: 'Failed to run batch AI ticket classification.' });
    }
  });

  // Strictly Admin & Authorized Staff (canEdit): Classify or re-classify a single ticket with AI
  app.post('/api/tickets/:ticketId/classify', async (req, res) => {
    try {
      const ticketId = String(req.params.ticketId || '').trim();
      if (!ticketId || ticketId === 'classify-batch' || ticketId === 'staff') {
        res.status(404).json({ ok: false, error: 'Ticket not found.' });
        return;
      }

      const body = (req.body || {}) as { applyToTicket?: boolean };
      const applyToTicket = body.applyToTicket !== false;

      const lookup = await withStoreLock(async (store) => {
        const actor = await resolveActorFromRequest(req, store);
        if (!actor || !actor.canEditTickets) {
          return { forbidden: true as const, authenticated: Boolean(actor) };
        }
        const ticket = store.supportTickets?.[ticketId];
        if (!ticket) return { notFound: true as const };
        return { ticket };
      });

      if ('forbidden' in lookup) {
        res.status(lookup.authenticated ? 403 : 401).json({
          ok: false,
          error: 'Access Denied: Only Admin and Authorized Staff with edit permission can classify tickets.',
        });
        return;
      }
      if ('notFound' in lookup) {
        res.status(404).json({ ok: false, error: 'Ticket not found.' });
        return;
      }

      let ai: TicketAiClassificationServerRecord;
      try {
        ai = await classifyTicketWithAI(
          {
            subject: lookup.ticket.subject,
            description: lookup.ticket.description,
            relatedExam: lookup.ticket.relatedExam,
            source: lookup.ticket.source,
            userSelectedCategory: lookup.ticket.userSelectedCategory || lookup.ticket.category,
            userSelectedPriority: lookup.ticket.userSelectedPriority || lookup.ticket.priority,
          },
          applyToTicket
        );
      } catch (err: any) {
        const classifierErr =
          err instanceof TicketAiClassifierError
            ? err
            : new TicketAiClassifierError(
                String(err?.message || 'AI classification failed.'),
                'GEMINI_UPSTREAM_ERROR',
                502
              );
        const status: TicketClassificationStatusServer =
          classifierErr.code === 'GEMINI_KEY_MISSING' ? 'unavailable' : 'failed';
        const cleanErr = classifierErr.message.replace(/[\r\n]+/g, ' ').trim().slice(0, 280);

        await withStoreLock(async (store) => {
          const latest = store.supportTickets?.[ticketId];
          if (!latest) return;
          const nowIso = new Date().toISOString();
          store.supportTickets![ticketId] = {
            ...latest,
            aiClassificationStatus: status,
            aiClassificationError: cleanErr,
            updatedAt: nowIso,
          };
          store.updatedAt = nowIso;
          await writeCloudStore(store);
        });

        res.status(classifierErr.statusCode || 502).json({
          ok: false,
          code: classifierErr.code,
          aiClassificationStatus: status,
          error: cleanErr,
        });
        return;
      }

      const updatedTicket = await withStoreLock(async (store) => {
        const latest = store.supportTickets?.[ticketId];
        if (!latest) return null;
        const nowIso = new Date().toISOString();
        const next: SupportTicketServerRecord = {
          ...latest,
          userSelectedCategory: latest.userSelectedCategory || latest.category,
          userSelectedPriority: latest.userSelectedPriority || latest.priority,
          ...(applyToTicket ? { category: ai.category, priority: ai.priority } : {}),
          aiClassification: ai,
          aiClassificationStatus: 'classified',
          aiClassificationError: undefined,
          updatedAt: nowIso,
        };
        store.supportTickets![ticketId] = next;
        store.updatedAt = nowIso;
        await writeCloudStore(store);
        return next;
      });

      if (!updatedTicket) {
        res.status(404).json({ ok: false, error: 'Ticket not found.' });
        return;
      }

      res.json({
        ok: true,
        ticket: updatedTicket,
        aiClassification: ai,
      });
    } catch (err) {
      console.error('Classify ticket error:', err);
      res.status(500).json({ ok: false, error: 'Failed to classify ticket with AI.' });
    }
  });

  // Strictly Admin & Authorized Staff: Read & Update ticketing automation settings
  app.get('/api/tickets/settings', async (req, res) => {
    try {
      const outcome = await withStoreLock(async (store) => {
        const actor = await resolveActorFromRequest(req, store);
        if (!actor || !actor.canAccessTickets) {
          return { forbidden: true as const, authenticated: Boolean(actor) };
        }
        return {
          settings: {
            autoAiEmailReply: Boolean(store.ticketingSettings?.autoAiEmailReply),
            updatedBy: store.ticketingSettings?.updatedBy,
            updatedAt: store.ticketingSettings?.updatedAt,
          },
        };
      });
      if ('forbidden' in outcome) {
        res.status(outcome.authenticated ? 403 : 401).json({
          ok: false,
          error: 'Access Denied: Only Admin and Authorized Staff can view ticketing settings.',
        });
        return;
      }
      res.json({ ok: true, settings: outcome.settings });
    } catch (err) {
      console.error('Get ticket settings error:', err);
      res.status(500).json({ ok: false, error: 'Failed to load ticketing settings.' });
    }
  });

  app.patch('/api/tickets/settings', async (req, res) => {
    try {
      const body = (req.body || {}) as { autoAiEmailReply?: boolean };
      const outcome = await withStoreLock(async (store) => {
        const actor = await resolveActorFromRequest(req, store);
        if (!actor || !actor.isAdmin) {
          return { forbidden: true as const, authenticated: Boolean(actor) };
        }
        const nowIso = new Date().toISOString();
        const nextSettings: TicketingSettingsServerRecord = {
          autoAiEmailReply: Boolean(body.autoAiEmailReply),
          updatedBy: actor.email || actor.fullName,
          updatedAt: nowIso,
        };
        store.ticketingSettings = nextSettings;
        store.updatedAt = nowIso;
        await writeCloudStore(store);
        return { settings: nextSettings };
      });
      if ('forbidden' in outcome) {
        res.status(outcome.authenticated ? 403 : 401).json({
          ok: false,
          error: 'Only Admin can modify automated AI email reply settings.',
        });
        return;
      }
      res.json({ ok: true, settings: outcome.settings });
    } catch (err) {
      console.error('Update ticket settings error:', err);
      res.status(500).json({ ok: false, error: 'Failed to update ticketing settings.' });
    }
  });

  // Strictly Admin & Authorized Staff: Read single ticket details
  app.get('/api/tickets/:ticketId', async (req, res) => {
    try {
      const ticketId = String(req.params.ticketId || '').trim();
      if (
        !ticketId ||
        ticketId === 'staff' ||
        ticketId === 'me-access' ||
        ticketId === 'classify-batch' ||
        ticketId === 'settings'
      ) {
        res.status(404).json({ ok: false, error: 'Ticket not found.' });
        return;
      }

      const outcome = await withStoreLock(async (store) => {
        const actor = await resolveActorFromRequest(req, store);
        if (!actor || !actor.canAccessTickets) {
          return { forbidden: true as const, authenticated: Boolean(actor) };
        }
        const ticket = store.supportTickets?.[ticketId];
        if (!ticket) return { notFound: true as const };
        return { ticket };
      });

      if ('forbidden' in outcome) {
        res.status(outcome.authenticated ? 403 : 401).json({
          ok: false,
          error: 'Access Denied: Only Admin and Authorized Persons can access tickets.',
        });
        return;
      }
      if ('notFound' in outcome) {
        res.status(404).json({ ok: false, error: 'Ticket not found.' });
        return;
      }

      res.json({ ok: true, ticket: outcome.ticket });
    } catch (err) {
      console.error('Get ticket error:', err);
      res.status(500).json({ ok: false, error: 'Failed to load ticket.' });
    }
  });

  // Strictly Admin & Authorized Staff (canEdit): Edit / Update ticket fields, status, priority, assignment
  app.patch('/api/tickets/:ticketId', async (req, res) => {
    try {
      const ticketId = String(req.params.ticketId || '').trim();
      if (!ticketId) {
        res.status(400).json({ ok: false, error: 'Invalid ticket ID.' });
        return;
      }

      const body = (req.body || {}) as {
        status?: TicketStatusServer;
        priority?: TicketPriorityServer;
        category?: TicketCategoryServer;
        subject?: string;
        description?: string;
        relatedExam?: string;
        assignedToUid?: string;
        resolutionSummary?: string;
      };

      const outcome = await withStoreLock(async (store) => {
        const actor = await resolveActorFromRequest(req, store);
        if (!actor || !actor.canEditTickets) {
          return { forbidden: true as const, authenticated: Boolean(actor) };
        }

        const existing = store.supportTickets?.[ticketId];
        if (!existing) {
          return { notFound: true as const };
        }

        const nowIso = new Date().toISOString();
        const nextStatus =
          body.status && VALID_STATUSES.has(body.status) ? body.status : existing.status;
        const nextPriority =
          body.priority && VALID_PRIORITIES.has(body.priority) ? body.priority : existing.priority;
        const nextCategory =
          body.category && VALID_CATEGORIES.has(body.category) ? body.category : existing.category;

        const nextSubject =
          typeof body.subject === 'string' && body.subject.trim().length >= 3
            ? body.subject.replace(/[\r\n]+/g, ' ').trim().slice(0, 160)
            : existing.subject;

        const nextDescription =
          typeof body.description === 'string' && body.description.trim().length >= 5
            ? body.description.trim().slice(0, 4000)
            : existing.description;

        const nextResolution =
          typeof body.resolutionSummary === 'string'
            ? body.resolutionSummary.trim().slice(0, 2000)
            : existing.resolutionSummary;

        const nextRelatedExam =
          typeof body.relatedExam === 'string'
            ? body.relatedExam.trim().slice(0, 60) || undefined
            : existing.relatedExam;

        let assignedToUid = existing.assignedToUid;
        let assignedToName = existing.assignedToName;
        let assignedToEmail = existing.assignedToEmail;

        if (typeof body.assignedToUid === 'string') {
          const cleanAssignee = body.assignedToUid.trim();
          if (!cleanAssignee) {
            assignedToUid = undefined;
            assignedToName = undefined;
            assignedToEmail = undefined;
          } else if (cleanAssignee === 'user-76076ck' || cleanAssignee === actor.uid) {
            assignedToUid = actor.uid;
            assignedToName = actor.fullName;
            assignedToEmail = actor.email;
          } else {
            const staffMember = store.authorizedTicketStaff?.[cleanAssignee];
            if (!staffMember || !staffMember.active) {
              return {
                validationError: 'Assignee must be Admin or an active Authorized Person.',
              };
            }
            assignedToUid = staffMember.uid;
            assignedToName = staffMember.fullName;
            assignedToEmail = staffMember.email;
          }
        }

        const resolvedAt =
          nextStatus === 'resolved' || nextStatus === 'closed'
            ? existing.resolvedAt || nowIso
            : undefined;

        const updated: SupportTicketServerRecord = {
          ...existing,
          subject: nextSubject,
          description: nextDescription,
          category: nextCategory,
          priority: nextPriority,
          status: nextStatus,
          relatedExam: nextRelatedExam,
          assignedToUid,
          assignedToName,
          assignedToEmail,
          resolutionSummary: nextResolution,
          resolvedAt,
          updatedAt: nowIso,
        };

        store.supportTickets = store.supportTickets || {};
        store.supportTickets[ticketId] = updated;
        store.updatedAt = nowIso;
        await writeCloudStore(store);

        return { ok: true as const, ticket: updated };
      });

      if ('forbidden' in outcome) {
        res.status(outcome.authenticated ? 403 : 401).json({
          ok: false,
          error: 'Access Denied: Only Admin and Authorized Persons can edit or update tickets.',
        });
        return;
      }
      if ('notFound' in outcome) {
        res.status(404).json({ ok: false, error: 'Ticket not found.' });
        return;
      }
      if ('validationError' in outcome) {
        res.status(400).json({ ok: false, error: outcome.validationError });
        return;
      }

      res.json({ ok: true, ticket: outcome.ticket });
    } catch (err) {
      console.error('Update ticket error:', err);
      res.status(500).json({ ok: false, error: 'Failed to update ticket.' });
    }
  });

  // Strictly Admin & Authorized Staff (canAnswer): Generate AI ticket answer (draft or immediate email reply)
  app.post('/api/tickets/:ticketId/ai-answer', async (req, res) => {
    try {
      const ticketId = String(req.params.ticketId || '').trim();
      if (!ticketId) {
        res.status(400).json({ ok: false, error: 'Invalid ticket ID.' });
        return;
      }

      const body = (req.body || {}) as {
        mode?: 'draft' | 'send';
        staffInstruction?: string;
        preferredLanguage?: 'hi' | 'en' | 'auto';
        nextStatus?: TicketStatusServer;
        notifyOwner?: boolean;
        resources?: Array<{ id?: string; title?: string; url?: string; type?: string }>;
      };

      const mode = body.mode === 'send' ? 'send' : 'draft';
      const { links: validatedResources, error: resourceError } = sanitizeResourceLinks(
        body.resources
      );
      if (resourceError) {
        res.status(400).json({ ok: false, error: resourceError });
        return;
      }

      const lookup = await withStoreLock(async (store) => {
        const actor = await resolveActorFromRequest(req, store);
        if (!actor || !actor.canAnswerTickets) {
          return { forbidden: true as const, authenticated: Boolean(actor) };
        }
        const ticket = store.supportTickets?.[ticketId];
        if (!ticket) return { notFound: true as const };
        return { ticket, actor };
      });

      if ('forbidden' in lookup) {
        res.status(lookup.authenticated ? 403 : 401).json({
          ok: false,
          error: 'Access Denied: Only Admin and Authorized Persons can generate AI ticket answers.',
        });
        return;
      }
      if ('notFound' in lookup) {
        res.status(404).json({ ok: false, error: 'Ticket not found.' });
        return;
      }

      let aiAnswer;
      try {
        aiAnswer = await generateTicketAnswerWithAI({
          ticketNumber: lookup.ticket.ticketNumber,
          requesterName: lookup.ticket.requesterName,
          subject: lookup.ticket.subject,
          description: lookup.ticket.description,
          category: lookup.ticket.category,
          priority: lookup.ticket.priority,
          relatedExam: lookup.ticket.relatedExam,
          source: lookup.ticket.source,
          aiClassification: lookup.ticket.aiClassification,
          priorReplies: lookup.ticket.replies,
          staffInstruction: body.staffInstruction,
          preferredLanguage: body.preferredLanguage,
        });
      } catch (err: any) {
        const classifierErr =
          err instanceof TicketAiClassifierError
            ? err
            : new TicketAiClassifierError(
                String(err?.message || 'AI answer generation failed.'),
                'GEMINI_UPSTREAM_ERROR',
                502
              );
        res.status(classifierErr.statusCode || 502).json({
          ok: false,
          code: classifierErr.code,
          error: classifierErr.message,
        });
        return;
      }

      if (mode === 'draft') {
        res.json({
          ok: true,
          mode: 'draft',
          draftAnswer: aiAnswer.answer,
          recommendedStatus: aiAnswer.recommendedStatus,
          resolutionSummary: aiAnswer.resolutionSummary,
          confidence: aiAnswer.confidence,
          model: aiAnswer.model,
          generatedAt: aiAnswer.generatedAt,
        });
        return;
      }

      // mode === 'send': Persist official AI reply & trigger Email + Push notification to ticket owner
      const sendOutcome = await withStoreLock(async (store) => {
        const existing = store.supportTickets?.[ticketId];
        if (!existing) return { notFound: true as const };

        const nowIso = new Date().toISOString();
        const shouldAutoNotify = body.notifyOwner !== false;
        const previousStatus = existing.status;
        const nextStatus: TicketStatusServer =
          body.nextStatus && VALID_STATUSES.has(body.nextStatus)
            ? body.nextStatus
            : aiAnswer.recommendedStatus;

        const replyId = `rep_ai_${Date.now().toString(36)}_${crypto.randomBytes(2).toString('hex')}`;
        const reply: TicketReplyServerRecord = {
          id: replyId,
          ticketId,
          authorUid: lookup.actor.uid,
          authorName: lookup.actor.fullName,
          authorRole: lookup.actor.isAdmin ? 'admin' : 'authorized_staff',
          authorDesignation: lookup.actor.isAdmin
            ? 'Administrator (AI-Assisted)'
            : `${lookup.actor.staffProfile?.designation || 'Authorized Support Staff'} (AI-Assisted)`,
          message: aiAnswer.answer,
          isInternalNote: false,
          isAiAssisted: true,
          aiModel: aiAnswer.model,
          ...(validatedResources.length > 0 ? { resources: validatedResources } : {}),
          createdAt: nowIso,
        };

        let pushNotification: Record<string, any> | null = null;
        if (shouldAutoNotify) {
          const notifId = `notif_tkt_${ticketId}_${Date.now().toString(36)}`;
          const snippet =
            aiAnswer.answer.length > 220 ? `${aiAnswer.answer.slice(0, 217)}...` : aiAnswer.answer;
          const resNoteHi =
            validatedResources.length > 0
              ? ` (${validatedResources.length} सहायक लिंक संलग्न)`
              : '';
          const resNoteEn =
            validatedResources.length > 0
              ? ` (${validatedResources.length} supporting resource link${validatedResources.length > 1 ? 's' : ''} attached)`
              : '';

          pushNotification = {
            id: notifId,
            type: 'ticket_update',
            targetAudience: 'candidates',
            targetUserId: existing.userId,
            targetEmail: canonicalEmail(existing.requesterEmail),
            ticketId: existing.id,
            ticketNumber: existing.ticketNumber,
            ticketStatus: nextStatus,
            resources: validatedResources,
            titleHi: `🎫 टिकट ${existing.ticketNumber} अपडेट: ${STATUS_LABELS_HI[nextStatus]}`,
            titleEn: `🎫 Ticket ${existing.ticketNumber} Update: ${STATUS_LABELS_EN[nextStatus]}`,
            messageHi: `स्थिति: ${STATUS_LABELS_HI[previousStatus]} → ${STATUS_LABELS_HI[nextStatus]}। ${reply.authorName} का AI-सहायता प्राप्त उत्तर: ${snippet}${resNoteHi}`,
            messageEn: `Status: ${STATUS_LABELS_EN[previousStatus]} → ${STATUS_LABELS_EN[nextStatus]}. Reply from ${reply.authorName}: ${snippet}${resNoteEn}`,
            actionUrl: '/support-tickets',
            createdBy: lookup.actor.email || lookup.actor.fullName,
            timestamp: nowIso,
            read: false,
          };

          store.notifications = store.notifications || {};
          store.notifications[notifId] = pushNotification;
        }

        const updated: SupportTicketServerRecord = {
          ...existing,
          status: nextStatus,
          officialAnswer: aiAnswer.answer,
          resolutionSummary: existing.resolutionSummary || aiAnswer.resolutionSummary,
          officialResources:
            validatedResources.length > 0 ? validatedResources : existing.officialResources,
          lastRepliedBy: lookup.actor.fullName,
          lastRepliedAt: nowIso,
          resolvedAt:
            nextStatus === 'resolved' || nextStatus === 'closed'
              ? existing.resolvedAt || nowIso
              : existing.resolvedAt,
          replies: [...(Array.isArray(existing.replies) ? existing.replies : []), reply],
          updatedAt: nowIso,
        };

        store.supportTickets = store.supportTickets || {};
        store.supportTickets[ticketId] = updated;
        store.updatedAt = nowIso;
        await writeCloudStore(store);

        return {
          ok: true as const,
          ticket: updated,
          reply,
          previousStatus,
          nextStatus,
          shouldAutoNotify,
          pushNotification,
        };
      });

      if ('notFound' in sendOutcome) {
        res.status(404).json({ ok: false, error: 'Ticket not found.' });
        return;
      }

      let finalTicket = sendOutcome.ticket;
      let finalReply = sendOutcome.reply;
      let notificationDispatch: TicketNotificationDispatchServerRecord | undefined;

      if (sendOutcome.shouldAutoNotify) {
        const emailResult = await sendTicketOwnerEmailWithConfig(
          {
            ticket: sendOutcome.ticket,
            reply: sendOutcome.reply,
            statusFrom: sendOutcome.previousStatus,
            statusTo: sendOutcome.nextStatus,
            resources: validatedResources,
          },
          resolveEmailDeliveryConfig
        );

        notificationDispatch = {
          autoTriggered: true,
          emailAttempted: emailResult.emailAttempted,
          emailSent: emailResult.emailSent,
          emailProvider: emailResult.emailProvider,
          emailTarget: emailResult.emailTarget,
          emailNote: emailResult.emailNote,
          pushDispatched: Boolean(sendOutcome.pushNotification),
          pushNotificationId: sendOutcome.pushNotification?.id,
          statusFrom: sendOutcome.previousStatus,
          statusTo: sendOutcome.nextStatus,
          dispatchedAt: new Date().toISOString(),
        };

        const persisted = await withStoreLock(async (store) => {
          const latest = store.supportTickets?.[ticketId];
          if (!latest) return null;
          const patchedReplies = (latest.replies || []).map((r) =>
            r.id === sendOutcome.reply.id ? { ...r, notificationDispatch } : r
          );
          const nextTicket: SupportTicketServerRecord = {
            ...latest,
            lastNotificationStatus: notificationDispatch,
            replies: patchedReplies,
          };
          store.supportTickets![ticketId] = nextTicket;
          store.updatedAt = new Date().toISOString();
          await writeCloudStore(store);
          return {
            ticket: nextTicket,
            reply: patchedReplies.find((r) => r.id === sendOutcome.reply.id) || sendOutcome.reply,
          };
        });

        if (persisted) {
          finalTicket = persisted.ticket;
          finalReply = persisted.reply;
        }
      }

      res.json({
        ok: true,
        mode: 'send',
        ticket: finalTicket,
        reply: finalReply,
        aiAnswer,
        notificationDispatch,
        pushNotification: sendOutcome.pushNotification,
      });
    } catch (err) {
      console.error('AI answer ticket error:', err);
      res.status(500).json({ ok: false, error: 'Failed to generate AI ticket answer.' });
    }
  });

  // Strictly Admin & Authorized Staff (canAnswer): Post official answer, attach links, and auto-trigger Email/Push status update
  app.post('/api/tickets/:ticketId/reply', async (req, res) => {
    try {
      const ticketId = String(req.params.ticketId || '').trim();
      const body = (req.body || {}) as {
        message?: string;
        isInternalNote?: boolean;
        isAiAssisted?: boolean;
        aiModel?: string;
        nextStatus?: TicketStatusServer;
        resources?: Array<{ id?: string; title?: string; url?: string; type?: string }>;
        notifyOwner?: boolean;
      };

      const message = String(body.message || '').trim();
      if (!ticketId || message.length < 2 || message.length > 4000) {
        res.status(400).json({
          ok: false,
          error: 'Please enter an answer/reply between 2 and 4000 characters.',
        });
        return;
      }

      const { links: validatedResources, error: resourceError } = sanitizeResourceLinks(body.resources);
      if (resourceError) {
        res.status(400).json({ ok: false, error: resourceError });
        return;
      }

      const outcome = await withStoreLock(async (store) => {
        const actor = await resolveActorFromRequest(req, store);
        if (!actor || !actor.canAnswerTickets) {
          return { forbidden: true as const, authenticated: Boolean(actor) };
        }

        const existing = store.supportTickets?.[ticketId];
        if (!existing) {
          return { notFound: true as const };
        }

        const nowIso = new Date().toISOString();
        const isInternalNote = Boolean(body.isInternalNote);
        const shouldAutoNotify = !isInternalNote && body.notifyOwner !== false;
        const previousStatus = existing.status;

        const nextStatus =
          body.nextStatus && VALID_STATUSES.has(body.nextStatus)
            ? body.nextStatus
            : isInternalNote
              ? existing.status
              : existing.status === 'open'
                ? 'resolved'
                : existing.status;

        const replyId = `rep_${Date.now().toString(36)}_${crypto.randomBytes(2).toString('hex')}`;
        const reply: TicketReplyServerRecord = {
          id: replyId,
          ticketId,
          authorUid: actor.uid,
          authorName: actor.fullName,
          authorRole: actor.isAdmin ? 'admin' : 'authorized_staff',
          authorDesignation: actor.isAdmin
            ? 'Administrator'
            : actor.staffProfile?.designation || 'Authorized Support Staff',
          message,
          isInternalNote,
          ...(body.isAiAssisted ? { isAiAssisted: true, aiModel: String(body.aiModel || 'gemini-4-hydrogen').slice(0, 64) } : {}),
          ...(validatedResources.length > 0 ? { resources: validatedResources } : {}),
          createdAt: nowIso,
        };

        let pushNotification: Record<string, any> | null = null;
        if (shouldAutoNotify) {
          const notifId = `notif_tkt_${ticketId}_${Date.now().toString(36)}`;
          const snippet = message.length > 220 ? `${message.slice(0, 217)}...` : message;
          const resNoteHi =
            validatedResources.length > 0
              ? ` (${validatedResources.length} सहायक लिंक संलग्न)`
              : '';
          const resNoteEn =
            validatedResources.length > 0
              ? ` (${validatedResources.length} supporting resource link${validatedResources.length > 1 ? 's' : ''} attached)`
              : '';

          pushNotification = {
            id: notifId,
            type: 'ticket_update',
            targetAudience: 'candidates',
            targetUserId: existing.userId,
            targetEmail: canonicalEmail(existing.requesterEmail),
            ticketId: existing.id,
            ticketNumber: existing.ticketNumber,
            ticketStatus: nextStatus,
            resources: validatedResources,
            titleHi: `🎫 टिकट ${existing.ticketNumber} अपडेट: ${STATUS_LABELS_HI[nextStatus]}`,
            titleEn: `🎫 Ticket ${existing.ticketNumber} Update: ${STATUS_LABELS_EN[nextStatus]}`,
            messageHi: `स्थिति: ${STATUS_LABELS_HI[previousStatus]} → ${STATUS_LABELS_HI[nextStatus]}। ${reply.authorName} का उत्तर: ${snippet}${resNoteHi}`,
            messageEn: `Status: ${STATUS_LABELS_EN[previousStatus]} → ${STATUS_LABELS_EN[nextStatus]}. Reply from ${reply.authorName}: ${snippet}${resNoteEn}`,
            actionUrl: '/support-tickets',
            createdBy: actor.email || actor.fullName,
            timestamp: nowIso,
            read: false,
          };

          store.notifications = store.notifications || {};
          store.notifications[notifId] = pushNotification;
        }

        const updated: SupportTicketServerRecord = {
          ...existing,
          status: nextStatus,
          officialAnswer: isInternalNote ? existing.officialAnswer : message,
          officialResources:
            !isInternalNote && validatedResources.length > 0
              ? validatedResources
              : existing.officialResources,
          lastRepliedBy: actor.fullName,
          lastRepliedAt: nowIso,
          resolvedAt:
            nextStatus === 'resolved' || nextStatus === 'closed'
              ? existing.resolvedAt || nowIso
              : existing.resolvedAt,
          replies: [...(Array.isArray(existing.replies) ? existing.replies : []), reply],
          updatedAt: nowIso,
        };

        store.supportTickets = store.supportTickets || {};
        store.supportTickets[ticketId] = updated;
        store.updatedAt = nowIso;
        await writeCloudStore(store);

        return {
          ok: true as const,
          ticket: updated,
          reply,
          previousStatus,
          nextStatus,
          shouldAutoNotify,
          pushNotification,
        };
      });

      if ('forbidden' in outcome) {
        res.status(outcome.authenticated ? 403 : 401).json({
          ok: false,
          error: 'Access Denied: Only Admin and Authorized Persons can answer tickets.',
        });
        return;
      }
      if ('notFound' in outcome) {
        res.status(404).json({ ok: false, error: 'Ticket not found.' });
        return;
      }

      let finalTicket = outcome.ticket;
      let finalReply = outcome.reply;
      let notificationDispatch: TicketNotificationDispatchServerRecord | undefined;

      if (outcome.shouldAutoNotify) {
        const emailResult = await sendTicketOwnerEmailWithConfig(
          {
            ticket: outcome.ticket,
            reply: outcome.reply,
            statusFrom: outcome.previousStatus,
            statusTo: outcome.nextStatus,
            resources: validatedResources,
          },
          resolveEmailDeliveryConfig
        );

        notificationDispatch = {
          autoTriggered: true,
          emailAttempted: emailResult.emailAttempted,
          emailSent: emailResult.emailSent,
          emailProvider: emailResult.emailProvider,
          emailTarget: emailResult.emailTarget,
          emailNote: emailResult.emailNote,
          pushDispatched: Boolean(outcome.pushNotification),
          pushNotificationId: outcome.pushNotification?.id,
          statusFrom: outcome.previousStatus,
          statusTo: outcome.nextStatus,
          dispatchedAt: new Date().toISOString(),
        };

        const persisted = await withStoreLock(async (store) => {
          const latest = store.supportTickets?.[ticketId];
          if (!latest) return null;
          const patchedReplies = (latest.replies || []).map((r) =>
            r.id === outcome.reply.id ? { ...r, notificationDispatch } : r
          );
          const nextTicket: SupportTicketServerRecord = {
            ...latest,
            lastNotificationStatus: notificationDispatch,
            replies: patchedReplies,
          };
          store.supportTickets![ticketId] = nextTicket;
          store.updatedAt = new Date().toISOString();
          await writeCloudStore(store);
          return {
            ticket: nextTicket,
            reply: patchedReplies.find((r) => r.id === outcome.reply.id) || outcome.reply,
          };
        });

        if (persisted) {
          finalTicket = persisted.ticket;
          finalReply = persisted.reply;
        }
      }

      res.json({
        ok: true,
        ticket: finalTicket,
        reply: finalReply,
        notificationDispatch,
        pushNotification: outcome.pushNotification,
      });
    } catch (err) {
      console.error('Reply ticket error:', err);
      res.status(500).json({ ok: false, error: 'Failed to submit ticket answer.' });
    }
  });

  // Strictly Admin-only: Check & verify payment confirmation ONCE and assign the selected PRO plan
  app.post('/api/tickets/:ticketId/verify-payment', async (req, res) => {
    try {
      const ticketId = String(req.params.ticketId || '').trim();
      if (!ticketId) {
        res.status(400).json({ ok: false, error: 'Invalid ticket ID.' });
        return;
      }

      const body = (req.body || {}) as {
        decision?: 'verify' | 'reject';
        planId?: string;
        transactionRef?: string;
        paymentMethod?: 'upi' | 'card_bank';
        verificationNote?: string;
      };

      const decision = body.decision === 'reject' ? 'reject' : 'verify';
      const cleanNote = String(body.verificationNote || '').trim().slice(0, 500);

      const outcome = await withStoreLock(async (store) => {
        const actor = await resolveActorFromRequest(req, store);
        if (!actor || !actor.isAdmin) {
          return { forbidden: true as const, authenticated: Boolean(actor) };
        }

        const existing = store.supportTickets?.[ticketId];
        if (!existing) {
          return { notFound: true as const };
        }

        if (existing.paymentVerification?.status === 'verified') {
          return { alreadyVerified: true as const, ticket: existing };
        }

        const nowIso = new Date().toISOString();
        const previousStatus = existing.status;

        if (decision === 'reject') {
          const noteText =
            cleanNote ||
            'Payment confirmation could not be matched. Please attach a valid UPI/Bank payment screenshot and 12-digit UTR number.';
          const nextStatus: TicketStatusServer = 'waiting_user';
          const nextPaymentVerification: TicketPaymentVerificationServerRecord = {
            selectedPlanId: existing.paymentVerification?.selectedPlanId || 'annual',
            selectedPlanTitle: existing.paymentVerification?.selectedPlanTitle,
            expectedAmount: existing.paymentVerification?.expectedAmount,
            transactionRef: existing.paymentVerification?.transactionRef,
            paymentMethod: existing.paymentVerification?.paymentMethod || 'upi',
            attachmentId: existing.paymentVerification?.attachmentId,
            status: 'rejected',
            verifiedByUid: actor.uid,
            verifiedByName: actor.fullName,
            verifiedAt: nowIso,
            verificationNote: noteText,
          };

          const replyId = `rep_pay_${Date.now().toString(36)}_${crypto.randomBytes(2).toString('hex')}`;
          const replyMessage = `Payment Verification Rejected: ${noteText}`;
          const reply: TicketReplyServerRecord = {
            id: replyId,
            ticketId,
            authorUid: actor.uid,
            authorName: actor.fullName,
            authorRole: 'admin',
            authorDesignation: 'Administrator (Payment Verification)',
            message: replyMessage,
            isInternalNote: false,
            createdAt: nowIso,
          };

          const notifId = `notif_pay_${ticketId}_${Date.now().toString(36)}`;
          const pushNotification = {
            id: notifId,
            type: 'ticket_update',
            targetAudience: 'candidates',
            targetUserId: existing.userId,
            targetEmail: canonicalEmail(existing.requesterEmail),
            ticketId: existing.id,
            ticketNumber: existing.ticketNumber,
            ticketStatus: nextStatus,
            resources: [],
            titleHi: `⚠️ टिकट ${existing.ticketNumber}: भुगतान सत्यापन अपडेट`,
            titleEn: `⚠️ Ticket ${existing.ticketNumber}: Payment Verification Update`,
            messageHi: `एडमिन द्वारा भुगतान प्रमाण अस्वीकृत: ${noteText}`,
            messageEn: `Payment verification declined by Admin: ${noteText}`,
            actionUrl: '/support-tickets',
            createdBy: actor.email || actor.fullName,
            timestamp: nowIso,
            read: false,
          };
          store.notifications = store.notifications || {};
          store.notifications[notifId] = pushNotification;

          const updatedTicket: SupportTicketServerRecord = {
            ...existing,
            status: nextStatus,
            paymentVerification: nextPaymentVerification,
            officialAnswer: replyMessage,
            resolutionSummary: noteText,
            lastRepliedBy: actor.fullName,
            lastRepliedAt: nowIso,
            replies: [...(Array.isArray(existing.replies) ? existing.replies : []), reply],
            updatedAt: nowIso,
          };

          store.supportTickets = store.supportTickets || {};
          store.supportTickets[ticketId] = updatedTicket;
          store.updatedAt = nowIso;
          await writeCloudStore(store);

          return {
            ok: true as const,
            ticket: updatedTicket,
            reply,
            previousStatus,
            nextStatus,
            pushNotification,
            paymentRecord: null,
            upgradedUser: null,
          };
        }

        const availablePlans = resolveAvailablePaymentPlans(store);
        const requestedPlanId = String(
          body.planId || existing.paymentVerification?.selectedPlanId || ''
        )
          .trim()
          .toLowerCase();
        const chosenPlan =
          availablePlans.find((p) => p.id === requestedPlanId) || availablePlans[0];
        if (!chosenPlan) {
          return { validationError: 'Please choose an active PRO plan to assign.' };
        }

        const cleanTxnRef = String(
          body.transactionRef ||
            existing.paymentVerification?.transactionRef ||
            `TKT-${existing.ticketNumber}`
        )
          .replace(/[^a-zA-Z0-9_-]/g, '')
          .toUpperCase()
          .slice(0, 64);

        const cleanMethod: 'upi' | 'card_bank' =
          body.paymentMethod === 'card_bank' ||
          existing.paymentVerification?.paymentMethod === 'card_bank'
            ? 'card_bank'
            : 'upi';

        const matchedUser =
          store.users[existing.userId] ||
          Object.values(store.users || {}).find(
            (u: any) =>
              existing.requesterEmail &&
              canonicalEmail(u?.email) === canonicalEmail(existing.requesterEmail)
          ) ||
          null;

        const targetUserId = matchedUser?.uid || existing.userId;
        const paymentRecordId = `pay-tkt-${ticketId}-${Date.now().toString(36)}`;
        const paymentSettings = store.paymentSettings || {};

        const paymentRecord = {
          id: paymentRecordId,
          userId: targetUserId,
          userEmail: matchedUser?.email || canonicalEmail(existing.requesterEmail),
          userName: matchedUser?.fullName || existing.requesterName,
          plan: 'pro' as const,
          planId: chosenPlan.id,
          amount: chosenPlan.amount,
          paymentMethod: cleanMethod,
          transactionId: cleanTxnRef || `TKT-${existing.ticketNumber}`,
          upiId: paymentSettings.upiId || '7607640067@pthdfc',
          bankAccount: paymentSettings.bankAccount || '4853000100035308',
          ifsc: paymentSettings.ifsc || 'PUNB0485300',
          bankName: paymentSettings.bankName || 'Punjab National Bank',
          branch: paymentSettings.branch || 'Jaunpur Branch',
          status: 'authenticated' as const,
          verifiedAt: nowIso,
          createdAt: nowIso,
        };

        store.payments = store.payments || {};
        store.payments[paymentRecordId] = paymentRecord;

        let upgradedUser: any = null;
        if (matchedUser && matchedUser.uid) {
          upgradedUser = {
            ...matchedUser,
            plan: 'pro',
            planId: chosenPlan.id,
            planTitle: chosenPlan.titleEn,
            planAssignedAt: nowIso,
            updatedAt: nowIso,
          };
          store.users[matchedUser.uid] = upgradedUser;
        }

        const nextStatus: TicketStatusServer = 'resolved';
        const noteText =
          cleanNote ||
          `Payment verified once (Ref: ${paymentRecord.transactionId}) and ${chosenPlan.titleEn} (₹${chosenPlan.amount}) PRO plan assigned.`;

        const nextPaymentVerification: TicketPaymentVerificationServerRecord = {
          status: 'verified',
          selectedPlanId: existing.paymentVerification?.selectedPlanId || chosenPlan.id,
          selectedPlanTitle: existing.paymentVerification?.selectedPlanTitle || chosenPlan.titleEn,
          expectedAmount: chosenPlan.amount,
          transactionRef: paymentRecord.transactionId,
          paymentMethod: cleanMethod,
          attachmentId: existing.paymentVerification?.attachmentId,
          assignedPlanId: chosenPlan.id,
          assignedPlanTitle: chosenPlan.titleEn,
          paymentRecordId,
          verifiedByUid: actor.uid,
          verifiedByName: actor.fullName,
          verifiedAt: nowIso,
          verificationNote: noteText,
        };

        const replyId = `rep_pay_${Date.now().toString(36)}_${crypto.randomBytes(2).toString('hex')}`;
        const replyMessage = `Payment Verified & PRO Plan Assigned: ${chosenPlan.titleEn} (₹${chosenPlan.amount}) is now active for ${existing.requesterName}. Reference: ${paymentRecord.transactionId}.${cleanNote ? ` Note: ${cleanNote}` : ''}`;
        const reply: TicketReplyServerRecord = {
          id: replyId,
          ticketId,
          authorUid: actor.uid,
          authorName: actor.fullName,
          authorRole: 'admin',
          authorDesignation: 'Administrator (Payment Verification)',
          message: replyMessage,
          isInternalNote: false,
          createdAt: nowIso,
        };

        const notifId = `notif_pay_${ticketId}_${Date.now().toString(36)}`;
        const pushNotification = {
          id: notifId,
          type: 'ticket_update',
          targetAudience: 'candidates',
          targetUserId,
          targetEmail: canonicalEmail(existing.requesterEmail),
          ticketId: existing.id,
          ticketNumber: existing.ticketNumber,
          ticketStatus: nextStatus,
          resources: [],
          titleHi: `✅ PRO प्लान सक्रिय: ${chosenPlan.titleHi} (टिकट ${existing.ticketNumber})`,
          titleEn: `✅ PRO Plan Assigned: ${chosenPlan.titleEn} (Ticket ${existing.ticketNumber})`,
          messageHi: `आपका भुगतान सत्यापित हो गया है और ${chosenPlan.titleHi} (₹${chosenPlan.amount}) सक्रिय कर दिया गया है। रेफ़रेंस: ${paymentRecord.transactionId}`,
          messageEn: `Your payment was verified by Admin and ${chosenPlan.titleEn} (₹${chosenPlan.amount}) has been assigned to your account. Ref: ${paymentRecord.transactionId}`,
          actionUrl: '/support-tickets',
          createdBy: actor.email || actor.fullName,
          timestamp: nowIso,
          read: false,
        };
        store.notifications = store.notifications || {};
        store.notifications[notifId] = pushNotification;

        const updatedTicket: SupportTicketServerRecord = {
          ...existing,
          status: nextStatus,
          paymentVerification: nextPaymentVerification,
          officialAnswer: replyMessage,
          resolutionSummary: noteText,
          lastRepliedBy: actor.fullName,
          lastRepliedAt: nowIso,
          resolvedAt: existing.resolvedAt || nowIso,
          replies: [...(Array.isArray(existing.replies) ? existing.replies : []), reply],
          updatedAt: nowIso,
        };

        store.supportTickets = store.supportTickets || {};
        store.supportTickets[ticketId] = updatedTicket;
        store.updatedAt = nowIso;
        await writeCloudStore(store);

        return {
          ok: true as const,
          ticket: updatedTicket,
          reply,
          previousStatus,
          nextStatus,
          pushNotification,
          paymentRecord,
          upgradedUser,
        };
      });

      if ('forbidden' in outcome) {
        res.status(outcome.authenticated ? 403 : 401).json({
          ok: false,
          error: 'Access Denied: Only Admin can verify payments and assign PRO plans.',
        });
        return;
      }
      if ('notFound' in outcome) {
        res.status(404).json({ ok: false, error: 'Ticket not found.' });
        return;
      }
      if ('alreadyVerified' in outcome) {
        res.status(409).json({
          ok: false,
          code: 'PAYMENT_ALREADY_VERIFIED',
          error: 'Payment for this ticket has already been verified once and cannot be re-verified.',
          ticket: outcome.ticket,
        });
        return;
      }
      if ('validationError' in outcome) {
        res.status(400).json({ ok: false, error: outcome.validationError });
        return;
      }

      let finalTicket = outcome.ticket;
      let finalReply = outcome.reply;

      const emailResult = await sendTicketOwnerEmailWithConfig(
        {
          ticket: outcome.ticket,
          reply: outcome.reply,
          statusFrom: outcome.previousStatus,
          statusTo: outcome.nextStatus,
          resources: [],
        },
        resolveEmailDeliveryConfig
      );

      const notificationDispatch: TicketNotificationDispatchServerRecord = {
        autoTriggered: true,
        emailAttempted: emailResult.emailAttempted,
        emailSent: emailResult.emailSent,
        emailProvider: emailResult.emailProvider,
        emailTarget: emailResult.emailTarget,
        emailNote: emailResult.emailNote,
        pushDispatched: Boolean(outcome.pushNotification),
        pushNotificationId: outcome.pushNotification?.id,
        statusFrom: outcome.previousStatus,
        statusTo: outcome.nextStatus,
        dispatchedAt: new Date().toISOString(),
      };

      const persisted = await withStoreLock(async (store) => {
        const latest = store.supportTickets?.[ticketId];
        if (!latest) return null;
        const patchedReplies = (latest.replies || []).map((r) =>
          r.id === outcome.reply.id ? { ...r, notificationDispatch } : r
        );
        const nextTicket: SupportTicketServerRecord = {
          ...latest,
          lastNotificationStatus: notificationDispatch,
          replies: patchedReplies,
        };
        store.supportTickets![ticketId] = nextTicket;
        store.updatedAt = new Date().toISOString();
        await writeCloudStore(store);
        return {
          ticket: nextTicket,
          reply: patchedReplies.find((r) => r.id === outcome.reply.id) || outcome.reply,
        };
      });

      if (persisted) {
        finalTicket = persisted.ticket;
        finalReply = persisted.reply;
      }

      res.json({
        ok: true,
        ticket: finalTicket,
        reply: finalReply,
        paymentRecord: outcome.paymentRecord,
        upgradedUser: outcome.upgradedUser,
        notificationDispatch,
        pushNotification: outcome.pushNotification,
      });
    } catch (err) {
      console.error('Verify ticket payment error:', err);
      res.status(500).json({ ok: false, error: 'Failed to verify payment and assign plan.' });
    }
  });

  // Strictly Admin-only: Delete ticket
  app.delete('/api/tickets/:ticketId', async (req, res) => {
    try {
      const ticketId = String(req.params.ticketId || '').trim();
      const outcome = await withStoreLock(async (store) => {
        const actor = await resolveActorFromRequest(req, store);
        if (!actor || !actor.isAdmin) {
          return { forbidden: true as const, authenticated: Boolean(actor) };
        }
        if (!store.supportTickets?.[ticketId]) {
          return { notFound: true as const };
        }
        delete store.supportTickets[ticketId];
        store.updatedAt = new Date().toISOString();
        await writeCloudStore(store);
        return { ok: true as const };
      });

      if ('forbidden' in outcome) {
        res.status(outcome.authenticated ? 403 : 401).json({
          ok: false,
          error: 'Only Admin can permanently delete support tickets.',
        });
        return;
      }
      if ('notFound' in outcome) {
        res.status(404).json({ ok: false, error: 'Ticket not found.' });
        return;
      }
      res.json({ ok: true });
    } catch (err) {
      console.error('Delete ticket error:', err);
      res.status(500).json({ ok: false, error: 'Failed to delete ticket.' });
    }
  });

  // Strictly Admin-only: Manage Authorized Persons Registry
  app.get('/api/tickets/staff/list', async (req, res) => {
    try {
      const outcome = await withStoreLock(async (store) => {
        const actor = await resolveActorFromRequest(req, store);
        if (!actor || !actor.canManageStaff) {
          return { forbidden: true as const, authenticated: Boolean(actor) };
        }
        const staff = Object.values(store.authorizedTicketStaff || {}).sort(
          (a, b) => new Date(b.updatedAt || b.grantedAt).getTime() - new Date(a.updatedAt || a.grantedAt).getTime()
        );
        return { staff };
      });

      if ('forbidden' in outcome) {
        res.status(outcome.authenticated ? 403 : 401).json({
          ok: false,
          error: 'Only Admin can view authorized ticket staff.',
          staff: [],
        });
        return;
      }

      res.json({ ok: true, staff: outcome.staff });
    } catch (err) {
      console.error('List authorized staff error:', err);
      res.status(500).json({ ok: false, staff: [] });
    }
  });

  app.post('/api/tickets/staff', async (req, res) => {
    try {
      const body = (req.body || {}) as {
        uid?: string;
        email?: string;
        mobile?: string;
        fullName?: string;
        designation?: string;
        canEdit?: boolean;
        canAnswer?: boolean;
        active?: boolean;
      };

      const cleanEmail = canonicalEmail(body.email);
      const cleanDesignation = String(body.designation || 'Support Executive').trim().slice(0, 80);

      if (!/^[^\s@<>]+@[^\s@<>]+\.[^\s@<>]+$/.test(cleanEmail)) {
        res.status(400).json({ ok: false, error: 'Please provide a valid email address.' });
        return;
      }

      const outcome = await withStoreLock(async (store) => {
        const actor = await resolveActorFromRequest(req, store);
        if (!actor || !actor.canManageStaff) {
          return { forbidden: true as const, authenticated: Boolean(actor) };
        }

        const matchedUser =
          (body.uid && store.users[body.uid]) ||
          Object.values(store.users || {}).find((u: any) => canonicalEmail(u?.email) === cleanEmail) ||
          null;

        const targetUid = String(
          matchedUser?.uid ||
            body.uid ||
            `staff_${crypto.createHash('sha256').update(cleanEmail).digest('hex').slice(0, 16)}`
        )
          .replace(/[^a-zA-Z0-9_-]/g, '_')
          .slice(0, 128);

        const fullName = String(
          body.fullName || matchedUser?.fullName || cleanEmail.split('@')[0]
        )
          .trim()
          .slice(0, 100);

        if (fullName.length < 2) {
          return { validationError: 'Please provide the authorized person’s full name.' };
        }

        const nowIso = new Date().toISOString();
        const existingStaff = store.authorizedTicketStaff?.[targetUid];

        const record: AuthorizedTicketStaffServerRecord = {
          uid: targetUid,
          email: cleanEmail,
          mobile: body.mobile
            ? canonicalMobile(body.mobile).slice(0, 20)
            : matchedUser?.mobile
              ? canonicalMobile(matchedUser.mobile).slice(0, 20)
              : existingStaff?.mobile,
          fullName,
          designation: cleanDesignation || 'Support Executive',
          canAccessAll: true,
          canEdit: body.canEdit !== false,
          canAnswer: body.canAnswer !== false,
          active: body.active !== false,
          grantedBy: actor.email || actor.uid,
          grantedAt: existingStaff?.grantedAt || nowIso,
          updatedAt: nowIso,
        };

        store.authorizedTicketStaff = store.authorizedTicketStaff || {};
        store.authorizedTicketStaff[targetUid] = record;
        store.updatedAt = nowIso;
        await writeCloudStore(store);

        return { ok: true as const, staff: record };
      });

      if ('forbidden' in outcome) {
        res.status(outcome.authenticated ? 403 : 401).json({
          ok: false,
          error: 'Only Admin can authorize ticket support personnel.',
        });
        return;
      }
      if ('validationError' in outcome) {
        res.status(400).json({ ok: false, error: outcome.validationError });
        return;
      }

      res.json({ ok: true, staff: outcome.staff });
    } catch (err) {
      console.error('Authorize staff error:', err);
      res.status(500).json({ ok: false, error: 'Failed to authorize support staff.' });
    }
  });

  app.patch('/api/tickets/staff/:staffUid', async (req, res) => {
    try {
      const staffUid = String(req.params.staffUid || '').trim();
      const body = (req.body || {}) as {
        designation?: string;
        canEdit?: boolean;
        canAnswer?: boolean;
        active?: boolean;
      };

      const outcome = await withStoreLock(async (store) => {
        const actor = await resolveActorFromRequest(req, store);
        if (!actor || !actor.canManageStaff) {
          return { forbidden: true as const, authenticated: Boolean(actor) };
        }
        const existing = store.authorizedTicketStaff?.[staffUid];
        if (!existing) {
          return { notFound: true as const };
        }
        const nowIso = new Date().toISOString();
        const updated: AuthorizedTicketStaffServerRecord = {
          ...existing,
          designation:
            typeof body.designation === 'string' && body.designation.trim()
              ? body.designation.trim().slice(0, 80)
              : existing.designation,
          canEdit: typeof body.canEdit === 'boolean' ? body.canEdit : existing.canEdit,
          canAnswer: typeof body.canAnswer === 'boolean' ? body.canAnswer : existing.canAnswer,
          active: typeof body.active === 'boolean' ? body.active : existing.active,
          updatedAt: nowIso,
        };
        store.authorizedTicketStaff![staffUid] = updated;
        store.updatedAt = nowIso;
        await writeCloudStore(store);
        return { ok: true as const, staff: updated };
      });

      if ('forbidden' in outcome) {
        res.status(outcome.authenticated ? 403 : 401).json({
          ok: false,
          error: 'Only Admin can update staff permissions.',
        });
        return;
      }
      if ('notFound' in outcome) {
        res.status(404).json({ ok: false, error: 'Authorized staff record not found.' });
        return;
      }
      res.json({ ok: true, staff: outcome.staff });
    } catch (err) {
      console.error('Patch staff error:', err);
      res.status(500).json({ ok: false, error: 'Failed to update staff permissions.' });
    }
  });

  app.delete('/api/tickets/staff/:staffUid', async (req, res) => {
    try {
      const staffUid = String(req.params.staffUid || '').trim();
      const outcome = await withStoreLock(async (store) => {
        const actor = await resolveActorFromRequest(req, store);
        if (!actor || !actor.canManageStaff) {
          return { forbidden: true as const, authenticated: Boolean(actor) };
        }
        if (!store.authorizedTicketStaff?.[staffUid]) {
          return { notFound: true as const };
        }
        delete store.authorizedTicketStaff[staffUid];
        store.updatedAt = new Date().toISOString();
        await writeCloudStore(store);
        return { ok: true as const };
      });

      if ('forbidden' in outcome) {
        res.status(outcome.authenticated ? 403 : 401).json({
          ok: false,
          error: 'Only Admin can revoke authorized ticket staff.',
        });
        return;
      }
      if ('notFound' in outcome) {
        res.status(404).json({ ok: false, error: 'Authorized staff record not found.' });
        return;
      }
      res.json({ ok: true });
    } catch (err) {
      console.error('Delete staff error:', err);
      res.status(500).json({ ok: false, error: 'Failed to remove authorized staff.' });
    }
  });
}

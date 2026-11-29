import { collection, deleteDoc, doc, setDoc } from 'firebase/firestore';
import {
  auth,
  buildFirestoreErrorInfo,
  db,
  isFirestoreNetworkUsable,
  OperationType,
} from '../firebase/config';
import type {
  AppNotification,
  AuthorizedTicketStaff,
  PaymentRecord,
  SupportTicket,
  TicketActorPermissions,
  TicketAiClassification,
  TicketAttachment,
  TicketCategory,
  TicketClassificationStatus,
  TicketNotificationDispatch,
  TicketPaymentVerification,
  TicketPriority,
  TicketResourceLink,
  TicketStatus,
  UserProfile,
} from '../types';
import { getAuthSessionToken, saveAuthSessionToken } from '../utils/otpService';

const DEFAULT_DENIED_ACCESS: TicketActorPermissions = {
  authenticated: false,
  isAdmin: false,
  isAuthorizedPerson: false,
  canAccessTickets: false,
  canEditTickets: false,
  canAnswerTickets: false,
  canManageStaff: false,
  staffProfile: null,
};

async function getFirebaseIdTokenSafe(): Promise<string | null> {
  try {
    if (!auth.currentUser) return null;
    return await auth.currentUser.getIdToken();
  } catch {
    return null;
  }
}

export async function ensureVerifiedTicketAuthToken(): Promise<string | null> {
  const existing = getAuthSessionToken();
  if (existing) return existing;

  const fbIdToken = await getFirebaseIdTokenSafe();
  if (!fbIdToken) return null;

  try {
    const res = await fetch('/api/auth/firebase-session', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ idToken: fbIdToken }),
    });
    if (res.ok) {
      const data = (await res.json().catch(() => ({}))) as { ok?: boolean; sessionToken?: string };
      if (data?.ok && data.sessionToken) {
        saveAuthSessionToken(data.sessionToken);
        return data.sessionToken;
      }
    }
  } catch {
    // Fallback to raw Firebase ID token header below
  }
  return fbIdToken;
}

async function buildAuthHeaders(): Promise<Record<string, string>> {
  const headers: Record<string, string> = { 'Content-Type': 'application/json' };
  const token = await ensureVerifiedTicketAuthToken();
  if (token) {
    headers.Authorization = `Bearer ${token}`;
  }
  const fbIdToken = await getFirebaseIdTokenSafe();
  if (fbIdToken) {
    headers['x-firebase-token'] = fbIdToken;
  }
  return headers;
}

export async function fetchMyTicketAccess(): Promise<TicketActorPermissions> {
  try {
    const headers = await buildAuthHeaders();
    if (!headers.Authorization && !headers['x-firebase-token']) {
      return DEFAULT_DENIED_ACCESS;
    }
    const res = await fetch('/api/tickets/me-access', {
      method: 'GET',
      headers,
    });
    if (!res.ok) return DEFAULT_DENIED_ACCESS;
    const data = (await res.json().catch(() => null)) as TicketActorPermissions | null;
    if (!data) return DEFAULT_DENIED_ACCESS;
    return {
      authenticated: Boolean(data.authenticated),
      isAdmin: Boolean(data.isAdmin),
      isAuthorizedPerson: Boolean(data.isAuthorizedPerson),
      canAccessTickets: Boolean(data.canAccessTickets),
      canEditTickets: Boolean(data.canEditTickets),
      canAnswerTickets: Boolean(data.canAnswerTickets),
      canManageStaff: Boolean(data.canManageStaff),
      staffProfile: data.staffProfile || null,
    };
  } catch {
    return DEFAULT_DENIED_ACCESS;
  }
}

export async function submitSupportTicket(payload: {
  subject: string;
  description: string;
  category: TicketCategory;
  priority: TicketPriority;
  relatedExam?: string;
  attachments?: TicketAttachment[];
  paymentVerification?: {
    selectedPlanId: string;
    transactionRef?: string;
    paymentMethod?: 'upi' | 'card_bank';
    attachmentId?: string;
  };
}): Promise<{
  ok: boolean;
  id?: string;
  ticketNumber?: string;
  status?: TicketStatus;
  category?: TicketCategory;
  priority?: TicketPriority;
  attachments?: TicketAttachment[];
  paymentVerification?: TicketPaymentVerification;
  aiClassification?: TicketAiClassification;
  aiClassificationStatus?: TicketClassificationStatus;
  createdAt?: string;
  messageHi?: string;
  messageEn?: string;
  requiresSessionVerify?: boolean;
}> {
  const headers = await buildAuthHeaders();
  if (!headers.Authorization && !headers['x-firebase-token']) {
    return {
      ok: false,
      requiresSessionVerify: true,
      messageHi: 'सत्र सत्यापन आवश्यक है। कृपया OTP सत्यापित करें या दोबारा लॉगिन करें।',
      messageEn: 'Verified session required. Please verify OTP or sign in again.',
    };
  }

  const res = await fetch('/api/tickets', {
    method: 'POST',
    headers,
    body: JSON.stringify(payload),
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok || !data?.ok) {
    return {
      ok: false,
      requiresSessionVerify: res.status === 401,
      messageHi: data?.messageHi || data?.error || 'टिकट दर्ज नहीं हो सका।',
      messageEn: data?.messageEn || data?.error || 'Failed to submit support ticket.',
    };
  }

  const normalizedAttachments: TicketAttachment[] = Array.isArray(data.attachments)
    ? data.attachments
    : Array.isArray(payload.attachments)
      ? payload.attachments
      : [];

  // Mirror newly created ticket to Firestore when Firebase Auth is active
  if (auth.currentUser && isFirestoreNetworkUsable() && data.id) {
    try {
      await setDoc(doc(db, 'supportTickets', String(data.id)), {
        id: String(data.id),
        ticketNumber: String(data.ticketNumber || data.id),
        userId: auth.currentUser.uid,
        requesterName: auth.currentUser.displayName || 'Candidate',
        requesterEmail: auth.currentUser.email || 'candidate@tetmaster.in',
        subject: payload.subject.trim().slice(0, 160),
        description: payload.description.trim().slice(0, 4000),
        category: data.category || payload.category,
        priority: data.priority || payload.priority,
        userSelectedCategory: payload.category,
        userSelectedPriority: payload.priority,
        ...(normalizedAttachments.length > 0 ? { attachments: normalizedAttachments } : {}),
        ...(data.paymentVerification ? { paymentVerification: data.paymentVerification } : {}),
        ...(data.aiClassification ? { aiClassification: data.aiClassification } : {}),
        ...(data.aiClassificationStatus ? { aiClassificationStatus: data.aiClassificationStatus } : {}),
        status: 'open',
        source: 'ticket_portal',
        ...(payload.relatedExam ? { relatedExam: payload.relatedExam } : {}),
        createdAt: data.createdAt || new Date().toISOString(),
        updatedAt: data.createdAt || new Date().toISOString(),
      });
    } catch {
      // Server store remains authoritative
    }
  }

  return {
    ok: true,
    id: data.id,
    ticketNumber: data.ticketNumber,
    status: data.status,
    category: data.category,
    priority: data.priority,
    attachments: normalizedAttachments,
    paymentVerification: data.paymentVerification,
    aiClassification: data.aiClassification,
    aiClassificationStatus: data.aiClassificationStatus,
    createdAt: data.createdAt,
    messageHi: data.messageHi,
    messageEn: data.messageEn,
  };
}

export async function fetchAllSupportTickets(): Promise<{
  ok: boolean;
  forbidden?: boolean;
  tickets: SupportTicket[];
  activeStaff: AuthorizedTicketStaff[];
  counts?: {
    total: number;
    open: number;
    in_progress: number;
    waiting_user: number;
    resolved: number;
    closed: number;
  };
  error?: string;
}> {
  const headers = await buildAuthHeaders();
  const res = await fetch('/api/tickets', {
    method: 'GET',
    headers,
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok || !data?.ok) {
    return {
      ok: false,
      forbidden: res.status === 401 || res.status === 403,
      tickets: [],
      activeStaff: [],
      error: data?.error || 'Access denied.',
    };
  }
  return {
    ok: true,
    tickets: Array.isArray(data.tickets) ? data.tickets : [],
    activeStaff: Array.isArray(data.activeStaff) ? data.activeStaff : [],
    counts: data.counts,
  };
}

export async function updateSupportTicket(
  ticketId: string,
  patch: {
    status?: TicketStatus;
    priority?: TicketPriority;
    category?: TicketCategory;
    subject?: string;
    description?: string;
    relatedExam?: string;
    assignedToUid?: string;
    resolutionSummary?: string;
  }
): Promise<{ ok: boolean; ticket?: SupportTicket; error?: string }> {
  const headers = await buildAuthHeaders();
  const res = await fetch(`/api/tickets/${encodeURIComponent(ticketId)}`, {
    method: 'PATCH',
    headers,
    body: JSON.stringify(patch),
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok || !data?.ok) {
    return { ok: false, error: data?.error || 'Failed to update ticket.' };
  }

  if (auth.currentUser && isFirestoreNetworkUsable() && data.ticket) {
    try {
      const tkt = data.ticket as SupportTicket;
      await setDoc(doc(db, 'supportTickets', ticketId), tkt, { merge: true });
    } catch {
      // Ignore optional Firestore mirror failure
    }
  }

  return { ok: true, ticket: data.ticket };
}

export async function classifySupportTicketWithAi(
  ticketId: string,
  applyToTicket = true
): Promise<{
  ok: boolean;
  ticket?: SupportTicket;
  aiClassification?: TicketAiClassification;
  code?: string;
  error?: string;
}> {
  const headers = await buildAuthHeaders();
  const res = await fetch(`/api/tickets/${encodeURIComponent(ticketId)}/classify`, {
    method: 'POST',
    headers,
    body: JSON.stringify({ applyToTicket }),
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok || !data?.ok) {
    return {
      ok: false,
      code: data?.code,
      error: data?.error || 'Failed to classify support ticket with AI.',
    };
  }

  if (auth.currentUser && isFirestoreNetworkUsable() && data.ticket) {
    try {
      await setDoc(doc(db, 'supportTickets', ticketId), data.ticket as SupportTicket, {
        merge: true,
      });
    } catch {
      // Ignore optional Firestore mirror failure
    }
  }

  return {
    ok: true,
    ticket: data.ticket,
    aiClassification: data.aiClassification,
  };
}

export async function batchClassifySupportTickets(
  ticketIds?: string[],
  onlyUnclassified = true
): Promise<{
  ok: boolean;
  classifiedCount: number;
  failedCount: number;
  tickets: SupportTicket[];
  lastError?: string;
  code?: string;
  message?: string;
  error?: string;
}> {
  const headers = await buildAuthHeaders();
  const res = await fetch('/api/tickets/classify-batch', {
    method: 'POST',
    headers,
    body: JSON.stringify({ ticketIds, onlyUnclassified }),
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok || !data?.ok) {
    return {
      ok: false,
      classifiedCount: Number(data?.classifiedCount || 0),
      failedCount: Number(data?.failedCount || 0),
      tickets: [],
      code: data?.code,
      error: data?.error || 'Failed to run batch AI ticket classification.',
    };
  }

  const updatedList: SupportTicket[] = Array.isArray(data.tickets) ? data.tickets : [];
  if (auth.currentUser && isFirestoreNetworkUsable() && updatedList.length > 0) {
    try {
      await Promise.all(
        updatedList.map((t) => setDoc(doc(db, 'supportTickets', t.id), t, { merge: true }))
      );
    } catch {
      // Ignore optional Firestore mirror failure
    }
  }

  return {
    ok: true,
    classifiedCount: Number(data.classifiedCount || 0),
    failedCount: Number(data.failedCount || 0),
    tickets: updatedList,
    lastError: data.lastError,
    message: data.message,
  };
}

async function mirrorTicketReplyAndPushToFirestore(
  ticketId: string,
  data: any,
  skipPush: boolean
): Promise<void> {
  if (!auth.currentUser || !isFirestoreNetworkUsable() || !data?.ticket || !data?.reply) {
    return;
  }
  try {
    await setDoc(doc(db, 'supportTickets', ticketId), data.ticket, { merge: true });
    await setDoc(
      doc(collection(db, 'supportTickets', ticketId, 'replies'), String(data.reply.id)),
      data.reply
    );
    if (!skipPush && data.pushNotification?.id && data.pushNotification?.targetUserId) {
      const pushRec = {
        id: String(data.pushNotification.id),
        userId: String(data.pushNotification.targetUserId),
        type: 'ticket_update',
        ticketId: String(data.pushNotification.ticketId || ticketId),
        ticketNumber: String(data.pushNotification.ticketNumber || data.ticket.ticketNumber),
        ticketStatus: String(data.pushNotification.ticketStatus || data.ticket.status),
        titleHi: String(data.pushNotification.titleHi || ''),
        titleEn: String(data.pushNotification.titleEn || ''),
        messageHi: String(data.pushNotification.messageHi || ''),
        messageEn: String(data.pushNotification.messageEn || ''),
        resources: Array.isArray(data.pushNotification.resources)
          ? data.pushNotification.resources
          : [],
        actionUrl: String(data.pushNotification.actionUrl || '/support-tickets'),
        timestamp: String(data.pushNotification.timestamp || new Date().toISOString()),
        read: false,
      };
      await setDoc(doc(db, 'userNotifications', pushRec.id), pushRec, { merge: true });
    }
  } catch (err) {
    console.warn(
      'Firestore ticket reply mirror notice:',
      buildFirestoreErrorInfo(err, OperationType.WRITE, `supportTickets/${ticketId}`)
    );
  }
}

export async function generateTicketAiAnswer(
  ticketId: string,
  options: {
    mode: 'draft' | 'send';
    staffInstruction?: string;
    preferredLanguage?: 'hi' | 'en' | 'auto';
    nextStatus?: TicketStatus;
    notifyOwner?: boolean;
    resources?: TicketResourceLink[];
  }
): Promise<{
  ok: boolean;
  mode?: 'draft' | 'send';
  draftAnswer?: string;
  recommendedStatus?: TicketStatus;
  resolutionSummary?: string;
  confidence?: number;
  model?: string;
  generatedAt?: string;
  ticket?: SupportTicket;
  notificationDispatch?: TicketNotificationDispatch;
  pushNotification?: AppNotification | null;
  code?: string;
  error?: string;
}> {
  const headers = await buildAuthHeaders();
  const res = await fetch(`/api/tickets/${encodeURIComponent(ticketId)}/ai-answer`, {
    method: 'POST',
    headers,
    body: JSON.stringify(options),
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok || !data?.ok) {
    return {
      ok: false,
      code: data?.code,
      error: data?.error || 'Failed to generate AI ticket answer.',
    };
  }

  if (options.mode === 'send') {
    await mirrorTicketReplyAndPushToFirestore(ticketId, data, options.notifyOwner === false);
  }

  return {
    ok: true,
    mode: data.mode || options.mode,
    draftAnswer: data.draftAnswer || data.aiAnswer?.answer,
    recommendedStatus: data.recommendedStatus || data.aiAnswer?.recommendedStatus,
    resolutionSummary: data.resolutionSummary || data.aiAnswer?.resolutionSummary,
    confidence: data.confidence ?? data.aiAnswer?.confidence,
    model: data.model || data.aiAnswer?.model,
    generatedAt: data.generatedAt || data.aiAnswer?.generatedAt,
    ticket: data.ticket,
    notificationDispatch: data.notificationDispatch,
    pushNotification: data.pushNotification || null,
  };
}

export async function fetchTicketingSettings(): Promise<{
  ok: boolean;
  settings?: { autoAiEmailReply: boolean; updatedBy?: string; updatedAt?: string };
  error?: string;
}> {
  const headers = await buildAuthHeaders();
  const res = await fetch('/api/tickets/settings', { method: 'GET', headers });
  const data = await res.json().catch(() => ({}));
  if (!res.ok || !data?.ok) {
    return { ok: false, error: data?.error || 'Failed to load ticketing settings.' };
  }
  return { ok: true, settings: data.settings };
}

export async function updateTicketingSettings(patch: {
  autoAiEmailReply: boolean;
}): Promise<{
  ok: boolean;
  settings?: { autoAiEmailReply: boolean; updatedBy?: string; updatedAt?: string };
  error?: string;
}> {
  const headers = await buildAuthHeaders();
  const res = await fetch('/api/tickets/settings', {
    method: 'PATCH',
    headers,
    body: JSON.stringify(patch),
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok || !data?.ok) {
    return { ok: false, error: data?.error || 'Failed to update ticketing settings.' };
  }
  return { ok: true, settings: data.settings };
}

export async function replyToSupportTicket(
  ticketId: string,
  payload: {
    message: string;
    isInternalNote?: boolean;
    isAiAssisted?: boolean;
    aiModel?: string;
    nextStatus?: TicketStatus;
    resources?: TicketResourceLink[];
    notifyOwner?: boolean;
  }
): Promise<{
  ok: boolean;
  ticket?: SupportTicket;
  notificationDispatch?: TicketNotificationDispatch;
  pushNotification?: AppNotification | null;
  error?: string;
}> {
  const headers = await buildAuthHeaders();
  const res = await fetch(`/api/tickets/${encodeURIComponent(ticketId)}/reply`, {
    method: 'POST',
    headers,
    body: JSON.stringify(payload),
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok || !data?.ok) {
    return { ok: false, error: data?.error || 'Failed to post ticket answer.' };
  }

  await mirrorTicketReplyAndPushToFirestore(ticketId, data, Boolean(payload.isInternalNote));

  return {
    ok: true,
    ticket: data.ticket,
    notificationDispatch: data.notificationDispatch,
    pushNotification: data.pushNotification || null,
  };
}

export async function verifyTicketPaymentAndAssignPlan(
  ticketId: string,
  payload: {
    decision?: 'verify' | 'reject';
    planId?: string;
    transactionRef?: string;
    paymentMethod?: 'upi' | 'card_bank';
    verificationNote?: string;
  }
): Promise<{
  ok: boolean;
  ticket?: SupportTicket;
  paymentRecord?: PaymentRecord | null;
  upgradedUser?: UserProfile | null;
  notificationDispatch?: TicketNotificationDispatch;
  pushNotification?: AppNotification | null;
  code?: string;
  error?: string;
}> {
  const headers = await buildAuthHeaders();
  const res = await fetch(`/api/tickets/${encodeURIComponent(ticketId)}/verify-payment`, {
    method: 'POST',
    headers,
    body: JSON.stringify(payload),
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok || !data?.ok) {
    return {
      ok: false,
      code: data?.code,
      ticket: data?.ticket,
      error: data?.error || 'Failed to verify ticket payment.',
    };
  }

  await mirrorTicketReplyAndPushToFirestore(ticketId, data, false);

  if (auth.currentUser && isFirestoreNetworkUsable()) {
    try {
      if (data.paymentRecord?.id) {
        await setDoc(doc(db, 'payments', String(data.paymentRecord.id)), data.paymentRecord, {
          merge: true,
        });
      }
      if (data.upgradedUser?.uid) {
        await setDoc(doc(db, 'users', String(data.upgradedUser.uid)), data.upgradedUser, {
          merge: true,
        });
      }
    } catch {
      // Server store remains authoritative
    }
  }

  return {
    ok: true,
    ticket: data.ticket,
    paymentRecord: data.paymentRecord || null,
    upgradedUser: data.upgradedUser || null,
    notificationDispatch: data.notificationDispatch,
    pushNotification: data.pushNotification || null,
  };
}

export async function deleteSupportTicket(ticketId: string): Promise<{ ok: boolean; error?: string }> {
  const headers = await buildAuthHeaders();
  const res = await fetch(`/api/tickets/${encodeURIComponent(ticketId)}`, {
    method: 'DELETE',
    headers,
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok || !data?.ok) {
    return { ok: false, error: data?.error || 'Failed to delete ticket.' };
  }

  if (auth.currentUser && isFirestoreNetworkUsable()) {
    try {
      await deleteDoc(doc(db, 'supportTickets', ticketId));
    } catch {
      // Ignore optional Firestore delete failure
    }
  }

  return { ok: true };
}

export async function fetchAuthorizedStaffList(): Promise<{
  ok: boolean;
  staff: AuthorizedTicketStaff[];
  error?: string;
}> {
  const headers = await buildAuthHeaders();
  const res = await fetch('/api/tickets/staff/list', {
    method: 'GET',
    headers,
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok || !data?.ok) {
    return { ok: false, staff: [], error: data?.error || 'Failed to load authorized staff.' };
  }
  return { ok: true, staff: Array.isArray(data.staff) ? data.staff : [] };
}

export async function upsertAuthorizedStaff(payload: {
  uid?: string;
  email: string;
  mobile?: string;
  fullName: string;
  designation: string;
  canEdit: boolean;
  canAnswer: boolean;
  active?: boolean;
}): Promise<{ ok: boolean; staff?: AuthorizedTicketStaff; error?: string }> {
  const headers = await buildAuthHeaders();
  const res = await fetch('/api/tickets/staff', {
    method: 'POST',
    headers,
    body: JSON.stringify(payload),
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok || !data?.ok) {
    return { ok: false, error: data?.error || 'Failed to authorize person.' };
  }

  if (auth.currentUser && isFirestoreNetworkUsable() && data.staff?.uid) {
    try {
      await setDoc(doc(db, 'authorizedStaff', String(data.staff.uid)), data.staff, { merge: true });
    } catch {
      // Ignore optional Firestore mirror failure
    }
  }

  return { ok: true, staff: data.staff };
}

export async function updateAuthorizedStaff(
  staffUid: string,
  patch: {
    designation?: string;
    canEdit?: boolean;
    canAnswer?: boolean;
    active?: boolean;
  }
): Promise<{ ok: boolean; staff?: AuthorizedTicketStaff; error?: string }> {
  const headers = await buildAuthHeaders();
  const res = await fetch(`/api/tickets/staff/${encodeURIComponent(staffUid)}`, {
    method: 'PATCH',
    headers,
    body: JSON.stringify(patch),
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok || !data?.ok) {
    return { ok: false, error: data?.error || 'Failed to update staff permissions.' };
  }

  if (auth.currentUser && isFirestoreNetworkUsable() && data.staff) {
    try {
      await setDoc(doc(db, 'authorizedStaff', staffUid), data.staff, { merge: true });
    } catch {
      // Ignore optional Firestore mirror failure
    }
  }

  return { ok: true, staff: data.staff };
}

export async function removeAuthorizedStaff(staffUid: string): Promise<{ ok: boolean; error?: string }> {
  const headers = await buildAuthHeaders();
  const res = await fetch(`/api/tickets/staff/${encodeURIComponent(staffUid)}`, {
    method: 'DELETE',
    headers,
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok || !data?.ok) {
    return { ok: false, error: data?.error || 'Failed to remove authorized staff.' };
  }

  if (auth.currentUser && isFirestoreNetworkUsable()) {
    try {
      await deleteDoc(doc(db, 'authorizedStaff', staffUid));
    } catch {
      // Ignore optional Firestore delete failure
    }
  }

  return { ok: true };
}

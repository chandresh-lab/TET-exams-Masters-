// Bilingual Email & Mobile SMS OTP Service (Browser + Offline Android APK compatible)
import { buildClientAuthHeaders } from './authHeaders';

export type OtpChannel = 'mobile' | 'email' | 'both';
export type OtpPurpose = 'login_2fa' | 'otp_login' | 'register_verify' | 'password_reset';
export type OtpErrorCode =
  | 'INVALID_FORMAT'
  | 'OTP_NOT_FOUND'
  | 'OTP_PURPOSE_MISMATCH'
  | 'OTP_EXPIRED'
  | 'OTP_MAX_ATTEMPTS'
  | 'OTP_INVALID'
  | 'RATE_LIMITED'
  | 'MISSING_RECIPIENT'
  | 'OTP_SEND_FAILED'
  | 'OTP_SERVER_ERROR'
  | 'SESSION_EXPIRED'
  | 'ADMIN_PASSWORD_REQUIRED'
  | 'NETWORK_ERROR';

export interface ActiveOtpRecord {
  otpId?: string;
  codeDigest: string;
  previewCode?: string;
  deliveryMode?: 'in_app' | 'carrier';
  sentVia?: { email?: boolean; sms?: boolean };
  gatewayConfigured?: { email?: boolean; sms?: boolean };
  channel: OtpChannel;
  purpose: OtpPurpose;
  recipientEmail?: string;
  recipientMobile?: string;
  createdAt: number;
  expiresAt: number;
  attempts: number;
}

export interface SendOtpResult {
  success: boolean;
  errorCode?: OtpErrorCode;
  otpId?: string;
  code: string;
  deliveryMode?: 'in_app' | 'carrier';
  sentVia?: { email?: boolean; sms?: boolean };
  gatewayConfigured?: { email?: boolean; sms?: boolean };
  channel: OtpChannel;
  maskedEmail?: string;
  maskedMobile?: string;
  expiresAt: number;
  expiresInSeconds: number;
  messageHi: string;
  messageEn: string;
}

export interface VerifyOtpResult {
  valid: boolean;
  errorCode?: OtpErrorCode;
  remainingAttempts?: number;
  messageHi?: string;
  messageEn?: string;
  record?: ActiveOtpRecord;
  verifiedVia?: 'server' | 'local';
}

const ACTIVE_OTP_KEY = 'tet_master_active_otp_v1';
const CREDENTIALS_KEY = 'tet_master_credentials_v1';
const AUTH_SESSION_TOKEN_KEY = 'tet_master_auth_token_v1';
const OTP_TTL_MS = 5 * 60 * 1000; // 5 minutes
const MAX_OTP_ATTEMPTS = 5;

export function saveAuthSessionToken(token?: string | null): void {
  if (typeof window === 'undefined') return;
  const clean = (token || '').trim();
  if (!clean) return;
  try {
    localStorage.setItem(AUTH_SESSION_TOKEN_KEY, clean);
  } catch {
    // Ignore storage quota errors
  }
}

export function getAuthSessionToken(): string | null {
  if (typeof window === 'undefined') return null;
  try {
    const token = localStorage.getItem(AUTH_SESSION_TOKEN_KEY);
    return token && token.trim() ? token.trim() : null;
  } catch {
    return null;
  }
}

export function clearAuthSessionToken(): void {
  if (typeof window === 'undefined') return;
  try {
    localStorage.removeItem(AUTH_SESSION_TOKEN_KEY);
  } catch {
    // Ignore storage cleanup errors
  }
}

export function normalizeMobileNumber(input: string): string {
  const digits = input.replace(/[^\d]/g, '');
  if (!digits) return '';
  if (digits.length === 10) {
    return `+91${digits}`;
  }
  if (digits.length === 11 && digits.startsWith('0')) {
    return `+91${digits.slice(1)}`;
  }
  if (digits.length === 12 && digits.startsWith('91')) {
    return `+${digits}`;
  }
  return input.trim().startsWith('+') ? `+${digits}` : `+${digits}`;
}

export function isEmailIdentifier(value: string): boolean {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value.trim());
}

export function isMobileIdentifier(value: string): boolean {
  const digits = value.replace(/[^\d]/g, '');
  return digits.length >= 10 && digits.length <= 13;
}

export function maskEmail(email?: string): string | undefined {
  if (!email || !email.includes('@')) return undefined;
  const [local, domain] = email.split('@');
  if (local.length <= 2) return `${local[0] || '*'}*@${domain}`;
  return `${local.slice(0, 2)}${'*'.repeat(Math.min(5, local.length - 2))}@${domain}`;
}

export function maskMobile(mobile?: string): string | undefined {
  if (!mobile) return undefined;
  const normalized = normalizeMobileNumber(mobile);
  if (normalized.length <= 4) return normalized;
  return `${normalized.slice(0, 3)} ******${normalized.slice(-4)}`;
}

function generateSixDigitCode(): string {
  try {
    if (typeof crypto !== 'undefined' && crypto.getRandomValues) {
      const buf = new Uint32Array(1);
      crypto.getRandomValues(buf);
      return String(100000 + (buf[0] % 900000));
    }
  } catch {
    // Fallback below
  }
  return String(Math.floor(100000 + Math.random() * 900000));
}

function saveOtpRecord(record: ActiveOtpRecord) {
  try {
    sessionStorage.setItem(ACTIVE_OTP_KEY, JSON.stringify(record));
  } catch {
    // Ignore storage quota errors
  }
  try {
    localStorage.setItem(ACTIVE_OTP_KEY, JSON.stringify(record));
  } catch {
    // Ignore storage quota errors
  }
}

function readOtpRecord(): ActiveOtpRecord | null {
  try {
    const raw = sessionStorage.getItem(ACTIVE_OTP_KEY) || localStorage.getItem(ACTIVE_OTP_KEY);
    if (!raw) return null;
    return JSON.parse(raw) as ActiveOtpRecord;
  } catch {
    return null;
  }
}

export function clearOtpRecord() {
  try {
    sessionStorage.removeItem(ACTIVE_OTP_KEY);
  } catch {
    // ignore
  }
  try {
    localStorage.removeItem(ACTIVE_OTP_KEY);
  } catch {
    // ignore
  }
}

function buildOtpMessages(
  resolvedChannel: OtpChannel,
  maskedEmail?: string,
  maskedMobile?: string,
  deliveryMode: 'in_app' | 'carrier' = 'in_app'
) {
  const targetHi =
    resolvedChannel === 'both'
      ? `मोबाइल (${maskedMobile}) एवं ईमेल (${maskedEmail})`
      : resolvedChannel === 'mobile'
      ? `मोबाइल (${maskedMobile})`
      : `ईमेल (${maskedEmail})`;

  const targetEn =
    resolvedChannel === 'both'
      ? `Mobile (${maskedMobile}) and Email (${maskedEmail})`
      : resolvedChannel === 'mobile'
      ? `Mobile (${maskedMobile})`
      : `Email (${maskedEmail})`;

  if (deliveryMode === 'carrier') {
    return {
      messageHi: `6-अंकों का सत्यापन OTP ${targetHi} पर सफलतापूर्वक भेजा गया है।`,
      messageEn: `6-digit verification OTP has been dispatched to ${targetEn}.`,
    };
  }
  return {
    messageHi: `इन-ऐप सत्यापन कोड (${targetHi}) तैयार है — 5 मिनट मान्य।`,
    messageEn: `In-app verification code ready for ${targetEn} (valid for 5 minutes).`,
  };
}

function triggerBrowserOtpNotification(code: string) {
  try {
    if (typeof window !== 'undefined' && 'Notification' in window && Notification.permission === 'granted') {
      new Notification('TET MASTER - Verification OTP', {
        body: `Your 6-digit OTP is ${code}. Valid for 5 minutes.`,
        icon: '/pwa-192x192.png',
        tag: 'tet-master-otp',
      });
    }
  } catch {
    // Safe fallback inside Android WebView / restricted contexts
  }
}

export function getActiveOtpPreview(expectedPurpose?: OtpPurpose): SendOtpResult | null {
  const record = readOtpRecord();
  if (!record) return null;
  if (expectedPurpose && record.purpose !== expectedPurpose) return null;
  if (Date.now() > record.expiresAt || record.attempts >= MAX_OTP_ATTEMPTS) return null;

  const mEmail = maskEmail(record.recipientEmail);
  const mMobile = maskMobile(record.recipientMobile);
  const { messageHi, messageEn } = buildOtpMessages(
    record.channel,
    mEmail,
    mMobile,
    record.deliveryMode || 'in_app'
  );

  return {
    success: true,
    otpId: record.otpId,
    code: record.previewCode || '',
    deliveryMode: record.deliveryMode || 'in_app',
    sentVia: record.sentVia,
    gatewayConfigured: record.gatewayConfigured,
    channel: record.channel,
    maskedEmail: mEmail,
    maskedMobile: mMobile,
    expiresAt: record.expiresAt,
    expiresInSeconds: Math.max(1, Math.floor((record.expiresAt - Date.now()) / 1000)),
    messageHi,
    messageEn,
  };
}

export function dispatchOtpNotification(params: {
  channel: OtpChannel;
  purpose: OtpPurpose;
  recipientEmail?: string;
  recipientMobile?: string;
}): SendOtpResult {
  const cleanEmail = params.recipientEmail?.trim().toLowerCase() || undefined;
  const cleanMobile = params.recipientMobile ? normalizeMobileNumber(params.recipientMobile) : undefined;

  let resolvedChannel = params.channel;
  if (resolvedChannel === 'both' && (!cleanEmail || !cleanMobile)) {
    resolvedChannel = cleanMobile ? 'mobile' : 'email';
  } else if (resolvedChannel === 'email' && !cleanEmail && cleanMobile) {
    resolvedChannel = 'mobile';
  } else if (resolvedChannel === 'mobile' && !cleanMobile && cleanEmail) {
    resolvedChannel = 'email';
  }

  const code = generateSixDigitCode();
  const now = Date.now();
  const expiresAt = now + OTP_TTL_MS;
  const record: ActiveOtpRecord = {
    codeDigest: sha256Hex(`tet_otp_v2:${params.purpose}:${code}`),
    previewCode: code,
    deliveryMode: 'in_app',
    channel: resolvedChannel,
    purpose: params.purpose,
    recipientEmail: cleanEmail,
    recipientMobile: cleanMobile,
    createdAt: now,
    expiresAt,
    attempts: 0,
  };

  saveOtpRecord(record);
  triggerBrowserOtpNotification(code);

  const mEmail = maskEmail(cleanEmail);
  const mMobile = maskMobile(cleanMobile);
  const { messageHi, messageEn } = buildOtpMessages(resolvedChannel, mEmail, mMobile, 'in_app');

  return {
    success: true,
    code,
    deliveryMode: 'in_app',
    channel: resolvedChannel,
    maskedEmail: mEmail,
    maskedMobile: mMobile,
    expiresAt,
    expiresInSeconds: Math.floor(OTP_TTL_MS / 1000),
    messageHi,
    messageEn,
  };
}

export async function dispatchOtpNotificationAsync(params: {
  channel: OtpChannel;
  purpose: OtpPurpose;
  recipientEmail?: string;
  recipientMobile?: string;
}): Promise<SendOtpResult> {
  const cleanEmail = params.recipientEmail?.trim().toLowerCase() || undefined;
  const cleanMobile = params.recipientMobile ? normalizeMobileNumber(params.recipientMobile) : undefined;

  if (typeof window !== 'undefined' && (typeof navigator === 'undefined' || navigator.onLine)) {
    try {
      const res = await fetch('/api/otp/send', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          channel: params.channel,
          purpose: params.purpose,
          recipientEmail: cleanEmail,
          recipientMobile: cleanMobile,
        }),
      });
      if (res.ok) {
        const data = (await res.json()) as {
          ok?: boolean;
          otpId?: string;
          channel?: OtpChannel;
          deliveryMode?: 'in_app' | 'carrier';
          sentVia?: { email?: boolean; sms?: boolean };
          gatewayConfigured?: { email?: boolean; sms?: boolean };
          expiresAt?: number;
          expiresInSeconds?: number;
          code?: string;
        };
        if (data?.ok && data.otpId) {
          const resolvedChannel = data.channel || params.channel;
          const now = Date.now();
          const expiresAt = data.expiresAt || now + OTP_TTL_MS;
          const serverCode = data.code || '';
          const deliveryMode = data.deliveryMode || (serverCode ? 'in_app' : 'carrier');

          const record: ActiveOtpRecord = {
            otpId: data.otpId,
            codeDigest: serverCode ? sha256Hex(`tet_otp_v2:${params.purpose}:${serverCode}`) : '',
            previewCode: serverCode || undefined,
            deliveryMode,
            sentVia: data.sentVia,
            gatewayConfigured: data.gatewayConfigured,
            channel: resolvedChannel,
            purpose: params.purpose,
            recipientEmail: cleanEmail,
            recipientMobile: cleanMobile,
            createdAt: now,
            expiresAt,
            attempts: 0,
          };
          saveOtpRecord(record);
          if (serverCode) {
            triggerBrowserOtpNotification(serverCode);
          }

          const mEmail = maskEmail(cleanEmail);
          const mMobile = maskMobile(cleanMobile);
          const { messageHi, messageEn } = buildOtpMessages(
            resolvedChannel,
            mEmail,
            mMobile,
            deliveryMode
          );

          return {
            success: true,
            otpId: data.otpId,
            code: serverCode,
            deliveryMode,
            sentVia: data.sentVia,
            gatewayConfigured: data.gatewayConfigured,
            channel: resolvedChannel,
            maskedEmail: mEmail,
            maskedMobile: mMobile,
            expiresAt,
            expiresInSeconds: data.expiresInSeconds || Math.floor(OTP_TTL_MS / 1000),
            messageHi,
            messageEn,
          };
        }
      } else if (res.status === 400 || res.status === 429) {
        const errBody = (await res.json().catch(() => ({}))) as {
          errorCode?: OtpErrorCode;
          messageHi?: string;
          messageEn?: string;
        };
        return {
          success: false,
          errorCode: errBody?.errorCode || (res.status === 429 ? 'RATE_LIMITED' : 'MISSING_RECIPIENT'),
          code: '',
          channel: params.channel,
          expiresAt: 0,
          expiresInSeconds: 0,
          messageHi:
            errBody?.messageHi ||
            (res.status === 429
              ? 'सुरक्षा सीमा: बहुत अधिक OTP अनुरोध। कृपया 1 मिनट बाद पुनः प्रयास करें।'
              : 'OTP भेजने के लिए मान्य ईमेल या मोबाइल नंबर आवश्यक है।'),
          messageEn:
            errBody?.messageEn ||
            (res.status === 429
              ? 'Too many OTP requests. Please wait 1 minute and try again.'
              : 'A valid email ID or mobile number is required to send OTP.'),
        };
      }
    } catch {
      // Fall back cleanly to local WebView / offline OTP engine
    }
  }

  return dispatchOtpNotification(params);
}

export function verifyOtpCode(
  inputCode: string,
  expectedPurpose?: OtpPurpose
): VerifyOtpResult {
  const clean = inputCode.replace(/[^\d]/g, '').trim();
  if (!/^\d{6}$/.test(clean)) {
    return {
      valid: false,
      errorCode: 'INVALID_FORMAT',
      messageHi: 'कृपया 6-अंकों का मान्य संख्यात्मक OTP दर्ज करें।',
      messageEn: 'Please enter a valid 6-digit numeric OTP.',
    };
  }

  const record = readOtpRecord();
  if (!record) {
    return {
      valid: false,
      errorCode: 'OTP_NOT_FOUND',
      messageHi: 'कोई सक्रिय OTP नहीं मिला। कृपया "OTP भेजें / पुनः भेजें" पर क्लिक करें।',
      messageEn: 'No active OTP found. Please click "Send / Resend OTP" first.',
    };
  }

  if (expectedPurpose && record.purpose !== expectedPurpose) {
    return {
      valid: false,
      errorCode: 'OTP_PURPOSE_MISMATCH',
      messageHi: 'यह OTP इस चरण के लिए मान्य नहीं है। कृपया नया OTP भेजें।',
      messageEn: 'This OTP does not match the current step. Please request a fresh OTP.',
    };
  }

  if (Date.now() > record.expiresAt) {
    clearOtpRecord();
    return {
      valid: false,
      errorCode: 'OTP_EXPIRED',
      messageHi: 'OTP की समय-सीमा (5 मिनट) समाप्त हो गई है। कृपया नया OTP भेजें।',
      messageEn: 'OTP has expired (5 min limit). Please request a new OTP.',
    };
  }

  if (record.attempts >= MAX_OTP_ATTEMPTS) {
    clearOtpRecord();
    return {
      valid: false,
      errorCode: 'OTP_MAX_ATTEMPTS',
      remainingAttempts: 0,
      messageHi: 'अधिकतम गलत प्रयास पूरे हो गए। कृपया नया OTP भेजें।',
      messageEn: 'Maximum wrong attempts exceeded. Please request a fresh OTP.',
    };
  }

  if (!record.codeDigest) {
    return {
      valid: false,
      errorCode: 'OTP_NOT_FOUND',
      messageHi: 'सर्वर OTP सत्यापन सत्र उपलब्ध नहीं है। कृपया नया OTP भेजें।',
      messageEn: 'Server OTP verification session unavailable. Please request a new OTP.',
    };
  }

  const expectedDigest = sha256Hex(`tet_otp_v2:${record.purpose}:${clean}`);
  if (expectedDigest !== record.codeDigest) {
    record.attempts += 1;
    const remaining = Math.max(0, MAX_OTP_ATTEMPTS - record.attempts);
    if (remaining === 0) {
      clearOtpRecord();
      return {
        valid: false,
        errorCode: 'OTP_MAX_ATTEMPTS',
        remainingAttempts: 0,
        messageHi: 'अधिकतम गलत प्रयास पूरे हो गए। कृपया नया OTP भेजें।',
        messageEn: 'Maximum wrong attempts exceeded. Please request a fresh OTP.',
      };
    }
    saveOtpRecord(record);
    return {
      valid: false,
      errorCode: 'OTP_INVALID',
      remainingAttempts: remaining,
      messageHi: `गलत OTP दर्ज किया गया है (${remaining} प्रयास शेष)।`,
      messageEn: `Incorrect OTP entered (${remaining} attempts remaining).`,
    };
  }

  clearOtpRecord();
  return {
    valid: true,
    record,
    verifiedVia: 'local',
    messageHi: 'OTP सफलतापूर्वक सत्यापित हो गया!',
    messageEn: 'OTP verified successfully!',
  };
}

export async function verifyOtpCodeAsync(
  inputCode: string,
  expectedPurpose?: OtpPurpose
): Promise<VerifyOtpResult> {
  const clean = inputCode.replace(/[^\d]/g, '').trim();
  if (!/^\d{6}$/.test(clean)) {
    return {
      valid: false,
      errorCode: 'INVALID_FORMAT',
      messageHi: 'कृपया 6-अंकों का मान्य संख्यात्मक OTP दर्ज करें।',
      messageEn: 'Please enter a valid 6-digit numeric OTP.',
    };
  }

  const record = readOtpRecord();
  if (record?.otpId && (typeof navigator === 'undefined' || navigator.onLine)) {
    try {
      const res = await fetch('/api/otp/verify', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          otpId: record.otpId,
          code: clean,
          purpose: expectedPurpose || record.purpose,
        }),
      });
      const body = (await res.json().catch(() => ({}))) as {
        valid?: boolean;
        errorCode?: OtpErrorCode;
        remainingAttempts?: number;
        sessionToken?: string;
        messageHi?: string;
        messageEn?: string;
      };

      if (res.ok && body?.valid) {
        clearOtpRecord();
        if (body.sessionToken) {
          saveAuthSessionToken(body.sessionToken);
        }
        return {
          valid: true,
          record,
          verifiedVia: 'server',
          messageHi: body?.messageHi || 'OTP सफलतापूर्वक सत्यापित हो गया!',
          messageEn: body?.messageEn || 'OTP verified successfully!',
        };
      }

      // If server restarted / cleared in-memory store, allow verified local digest fallback when present
      if (body?.errorCode === 'OTP_NOT_FOUND' && record.codeDigest) {
        return verifyOtpCode(clean, expectedPurpose);
      }

      if (
        body?.errorCode === 'OTP_EXPIRED' ||
        body?.errorCode === 'OTP_MAX_ATTEMPTS' ||
        body?.errorCode === 'OTP_NOT_FOUND'
      ) {
        clearOtpRecord();
      } else if (body?.errorCode === 'OTP_INVALID') {
        record.attempts += 1;
        saveOtpRecord(record);
      }

      return {
        valid: false,
        errorCode: body?.errorCode || (res.status === 429 ? 'RATE_LIMITED' : 'OTP_INVALID'),
        remainingAttempts: body?.remainingAttempts,
        messageHi: body?.messageHi || 'अमान्य OTP कोड! कृपया दोबारा जांचें।',
        messageEn: body?.messageEn || 'Invalid OTP code! Please check and retry.',
      };
    } catch {
      // Network error -> fall back cleanly to local verification if cached digest exists
      if (record.codeDigest) {
        return verifyOtpCode(clean, expectedPurpose);
      }
      return {
        valid: false,
        errorCode: 'NETWORK_ERROR',
        messageHi: 'नेटवर्क त्रुटि: सर्वर से OTP सत्यापित नहीं हो सका। कृपया पुनः प्रयास करें।',
        messageEn: 'Network error: could not reach server to verify OTP. Please retry.',
      };
    }
  }

  return verifyOtpCode(clean, expectedPurpose);
}

// -------------------------------------------------------------
// Dedicated Indian (+91) Mobile OTP API Helpers (Fast2SMS Primary)
// -------------------------------------------------------------
export interface MobileOtpSendResult {
  success: boolean;
  mobile10: string;
  message?: string;
  error?: string;
}

export interface MobileOtpVerifyResult {
  success: boolean;
  valid?: boolean;
  mobile?: string;
  sessionToken?: string;
  message?: string;
  error?: string;
  remainingAttempts?: number;
}

export function cleanIndian10Digits(input: string): string {
  let digits = (input || '').replace(/[^\d]/g, '');
  if (digits.length === 12 && digits.startsWith('91')) {
    digits = digits.slice(2);
  } else if (digits.length === 11 && digits.startsWith('0')) {
    digits = digits.slice(1);
  }
  return digits.slice(0, 10);
}

export async function sendMobileOtp(mobile: string): Promise<MobileOtpSendResult> {
  const mobile10 = cleanIndian10Digits(mobile);
  if (!/^\d{10}$/.test(mobile10)) {
    return {
      success: false,
      mobile10,
      error: 'Please enter a valid 10-digit Indian mobile number.',
    };
  }
  try {
    const res = await fetch('/api/otp/send-mobile', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ mobile: mobile10 }),
    });
    const data = (await res.json().catch(() => ({}))) as {
      success?: boolean;
      message?: string;
      error?: string;
    };
    if (res.ok && data.success) {
      return {
        success: true,
        mobile10,
        message: data.message || 'OTP Sent',
      };
    }
    return {
      success: false,
      mobile10,
      error: data.error || data.message || `Server returned HTTP ${res.status}`,
    };
  } catch (err: any) {
    return {
      success: false,
      mobile10,
      error: err?.message || 'Unable to connect to OTP server',
    };
  }
}

export async function verifyMobileOtp(mobile: string, otp: string): Promise<MobileOtpVerifyResult> {
  const mobile10 = cleanIndian10Digits(mobile);
  const cleanOtp = (otp || '').replace(/[^\d]/g, '').slice(0, 6);
  if (!/^\d{10}$/.test(mobile10) || !/^\d{6}$/.test(cleanOtp)) {
    return {
      success: false,
      valid: false,
      error: 'Please enter a valid 10-digit mobile number and 6-digit OTP.',
    };
  }
  try {
    const res = await fetch('/api/otp/verify-mobile', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ mobile: mobile10, otp: cleanOtp }),
    });
    const data = (await res.json().catch(() => ({}))) as MobileOtpVerifyResult;
    if (res.ok && data.success) {
      if (data.sessionToken) {
        saveAuthSessionToken(data.sessionToken);
      }
      return {
        success: true,
        valid: true,
        mobile: data.mobile || `+91${mobile10}`,
        sessionToken: data.sessionToken,
        message: data.message || 'OTP verified successfully',
      };
    }
    return {
      success: false,
      valid: false,
      remainingAttempts: data.remainingAttempts,
      error: data.error || data.message || `Verification failed (HTTP ${res.status})`,
    };
  } catch (err: any) {
    return {
      success: false,
      valid: false,
      error: err?.message || 'Unable to verify OTP with server',
    };
  }
}

// -------------------------------------------------------------
// Credential Store & Admin Identifier Guards
// -------------------------------------------------------------
export const ADMIN_EMAIL_PRIMARY = 'aaravitssolutions@gmail.com';
export const ADMIN_EMAIL_ALIAS = 'admin@aaravitsolutions.com';
export const ADMIN_MOBILE_PRIMARY = '+917607640067';
export const DEFAULT_ADMIN_PASSWORD = import.meta.env.VITE_ADMIN_DEFAULT_PASSWORD || 'TetAdmin@2026';

export function isAdminIdentifier(identifier: string): boolean {
  const cleanId = identifier.trim().toLowerCase();
  const digits = cleanId.replace(/[^\d]/g, '');
  return (
    cleanId === ADMIN_EMAIL_PRIMARY ||
    cleanId === ADMIN_EMAIL_ALIAS ||
    digits === '917607640067' ||
    digits === '7607640067' ||
    digits === '07607640067'
  );
}

// Pure TypeScript FIPS 180-4 SHA-256 (works synchronously on Web, Android WebView & SSR)
export function sha256Hex(message: string): string {
  const bytes = new TextEncoder().encode(message);
  const K = new Uint32Array([
    0x428a2f98, 0x71374491, 0xb5c0fbcf, 0xe9b5dba5, 0x3956c25b, 0x59f111f1, 0x923f82a4, 0xab1c5ed5,
    0xd807aa98, 0x12835b01, 0x243185be, 0x550c7dc3, 0x72be5d74, 0x80deb1fe, 0x9bdc06a7, 0xc19bf174,
    0xe49b69c1, 0xefbe4786, 0x0fc19dc6, 0x240ca1cc, 0x2de92c6f, 0x4a7484aa, 0x5cb0a9dc, 0x76f988da,
    0x983e5152, 0xa831c66d, 0xb00327c8, 0xbf597fc7, 0xc6e00bf3, 0xd5a79147, 0x06ca6351, 0x14292967,
    0x27b70a85, 0x2e1b2138, 0x4d2c6dfc, 0x53380d13, 0x650a7354, 0x766a0abb, 0x81c2c92e, 0x92722c85,
    0xa2bfe8a1, 0xa81a664b, 0xc24b8b70, 0xc76c51a3, 0xd192e819, 0xd6990624, 0xf40e3585, 0x106aa070,
    0x19a4c116, 0x1e376c08, 0x2748774c, 0x34b0bcb5, 0x391c0cb3, 0x4ed8aa4a, 0x5b9cca4f, 0x682e6ff3,
    0x748f82ee, 0x78a5636f, 0x84c87814, 0x8cc70208, 0x90befffa, 0xa4506ceb, 0xbef9a3f7, 0xc67178f2,
  ]);
  const H = new Uint32Array([
    0x6a09e667, 0xbb67ae85, 0x3c6ef372, 0xa54ff53a, 0x510e527f, 0x9b05688c, 0x1f83d9ab, 0x5be0cd19,
  ]);
  const bitLen = bytes.length * 8;
  const paddedLen = Math.ceil((bytes.length + 9) / 64) * 64;
  const padded = new Uint8Array(paddedLen);
  padded.set(bytes);
  padded[bytes.length] = 0x80;
  const view = new DataView(padded.buffer);
  view.setUint32(paddedLen - 8, Math.floor(bitLen / 0x100000000), false);
  view.setUint32(paddedLen - 4, bitLen >>> 0, false);

  const W = new Uint32Array(64);
  const rotr = (x: number, n: number) => (x >>> n) | (x << (32 - n));

  for (let offset = 0; offset < paddedLen; offset += 64) {
    for (let i = 0; i < 16; i++) {
      W[i] = view.getUint32(offset + i * 4, false);
    }
    for (let i = 16; i < 64; i++) {
      const s0 = rotr(W[i - 15], 7) ^ rotr(W[i - 15], 18) ^ (W[i - 15] >>> 3);
      const s1 = rotr(W[i - 2], 17) ^ rotr(W[i - 2], 19) ^ (W[i - 2] >>> 10);
      W[i] = (W[i - 16] + s0 + W[i - 7] + s1) >>> 0;
    }
    let [a, b, c, d, e, f, g, h] = H;
    for (let i = 0; i < 64; i++) {
      const S1 = rotr(e, 6) ^ rotr(e, 11) ^ rotr(e, 25);
      const ch = (e & f) ^ (~e & g);
      const temp1 = (h + S1 + ch + K[i] + W[i]) >>> 0;
      const S0 = rotr(a, 2) ^ rotr(a, 13) ^ rotr(a, 22);
      const maj = (a & b) ^ (a & c) ^ (b & c);
      const temp2 = (S0 + maj) >>> 0;
      h = g;
      g = f;
      f = e;
      e = (d + temp1) >>> 0;
      d = c;
      c = b;
      b = a;
      a = (temp1 + temp2) >>> 0;
    }
    H[0] = (H[0] + a) >>> 0;
    H[1] = (H[1] + b) >>> 0;
    H[2] = (H[2] + c) >>> 0;
    H[3] = (H[3] + d) >>> 0;
    H[4] = (H[4] + e) >>> 0;
    H[5] = (H[5] + f) >>> 0;
    H[6] = (H[6] + g) >>> 0;
    H[7] = (H[7] + h) >>> 0;
  }

  return Array.from(H)
    .map((n) => n.toString(16).padStart(8, '0'))
    .join('');
}

export function hashIdentityKey(kind: 'email' | 'mobile', value: string): string {
  const normalized =
    kind === 'email' ? value.trim().toLowerCase() : normalizeMobileNumber(value);
  return `${kind}_${sha256Hex(`tet_cia_id_v1:${kind}:${normalized}`).slice(0, 48)}`;
}

export function hashCredentialPassword(password: string): string {
  return `s2_${sha256Hex(`tet_master_cia_v2:${password}`)}`;
}

function legacyHashPassword(password: string): string {
  let hash = 2166136261;
  for (let i = 0; i < password.length; i++) {
    hash ^= password.charCodeAt(i);
    hash = Math.imul(hash, 16777619);
  }
  return `h_${(hash >>> 0).toString(16)}_${password.length}`;
}

function syncCredentialToCloud(email: string, mobile: string, hash: string) {
  if (typeof window === 'undefined') return;
  if (typeof navigator !== 'undefined' && !navigator.onLine) return;
  (async () => {
    const headers = await buildClientAuthHeaders();
    await fetch('/api/cloud/credentials/save', {
      method: 'POST',
      headers,
      body: JSON.stringify({ email, mobile, hash }),
    });
  })().catch(() => {
    // Ignore transient offline errors; local credential remains intact
  });
}

export function ensureDefaultAdminCredential() {
  try {
    const raw = localStorage.getItem(CREDENTIALS_KEY);
    const map: Record<string, string> = raw ? JSON.parse(raw) : {};
    const adminKeys = [
      `email:${ADMIN_EMAIL_PRIMARY}`,
      `email:${ADMIN_EMAIL_ALIAS}`,
      `mobile:${ADMIN_MOBILE_PRIMARY}`,
    ];
    const existingHash = adminKeys.map(k => map[k]).find(Boolean);
    const targetHash = existingHash || hashCredentialPassword(DEFAULT_ADMIN_PASSWORD);

    let changed = false;
    for (const k of adminKeys) {
      if (!map[k]) {
        map[k] = targetHash;
        changed = true;
      }
    }
    if (changed) {
      localStorage.setItem(CREDENTIALS_KEY, JSON.stringify(map));
    }
  } catch (e) {
    console.warn('Admin credential bootstrap warning:', e);
  }
}

export type CredentialVerificationResult = boolean | 'removed' | null;
export type UserPasswordStatus = 'active' | 'removed' | 'unset';

export function generateTemporaryPassword(length = 10): string {
  const upper = 'ABCDEFGHJKLMNPQRSTUVWXYZ';
  const lower = 'abcdefghijkmnpqrstuvwxyz';
  const digits = '23456789';
  const symbols = '@#$%';
  const all = upper + lower + digits + symbols;
  const pick = (pool: string) => pool[Math.floor(Math.random() * pool.length)];
  const chars = [pick(upper), pick(lower), pick(digits), pick(symbols)];
  while (chars.length < Math.max(8, length)) {
    chars.push(pick(all));
  }
  return chars.sort(() => Math.random() - 0.5).join('');
}

export function saveUserCredential(email: string, mobile: string, password: string) {
  try {
    const raw = localStorage.getItem(CREDENTIALS_KEY);
    const map: Record<string, string> = raw ? JSON.parse(raw) : {};
    const hashed = hashCredentialPassword(password);
    const cleanEmail = email ? email.trim().toLowerCase() : '';
    const normMob = normalizeMobileNumber(mobile);
    if (cleanEmail) {
      map[`email:${cleanEmail}`] = hashed;
    }
    if (normMob) {
      map[`mobile:${normMob}`] = hashed;
    }

    // Keep all admin aliases synchronized when an admin sets/resets their password
    if (isAdminIdentifier(cleanEmail) || isAdminIdentifier(normMob)) {
      map[`email:${ADMIN_EMAIL_PRIMARY}`] = hashed;
      map[`email:${ADMIN_EMAIL_ALIAS}`] = hashed;
      map[`mobile:${ADMIN_MOBILE_PRIMARY}`] = hashed;
    }

    localStorage.setItem(CREDENTIALS_KEY, JSON.stringify(map));
    syncCredentialToCloud(cleanEmail, normMob, hashed);
  } catch (e) {
    console.warn('Credential save warning:', e);
  }
}

export function purgeLocalUserCredential(email?: string, mobile?: string) {
  try {
    const raw = localStorage.getItem(CREDENTIALS_KEY);
    if (!raw) return;
    const map: Record<string, string> = JSON.parse(raw);
    const cleanEmail = email ? email.trim().toLowerCase() : '';
    const normMob = mobile ? normalizeMobileNumber(mobile) : '';
    if (cleanEmail && !isAdminIdentifier(cleanEmail)) {
      delete map[`email:${cleanEmail}`];
    }
    if (normMob && !isAdminIdentifier(normMob)) {
      delete map[`mobile:${normMob}`];
    }
    localStorage.setItem(CREDENTIALS_KEY, JSON.stringify(map));
  } catch {
    // Ignore storage cleanup errors
  }
}

export async function adminUpdateUserPassword(
  email: string,
  mobile: string,
  newPassword: string
): Promise<boolean> {
  if (!newPassword || newPassword.length < 6) {
    throw new Error('Password must be at least 6 characters.');
  }
  const hashed = hashCredentialPassword(newPassword);
  const cleanEmail = email ? email.trim().toLowerCase() : '';
  const normMob = normalizeMobileNumber(mobile);

  try {
    const raw = localStorage.getItem(CREDENTIALS_KEY);
    const map: Record<string, string> = raw ? JSON.parse(raw) : {};
    if (cleanEmail) map[`email:${cleanEmail}`] = hashed;
    if (normMob) map[`mobile:${normMob}`] = hashed;
    if (isAdminIdentifier(cleanEmail) || isAdminIdentifier(normMob)) {
      map[`email:${ADMIN_EMAIL_PRIMARY}`] = hashed;
      map[`email:${ADMIN_EMAIL_ALIAS}`] = hashed;
      map[`mobile:${ADMIN_MOBILE_PRIMARY}`] = hashed;
    }
    localStorage.setItem(CREDENTIALS_KEY, JSON.stringify(map));
  } catch {
    // ignore storage errors
  }

  if (typeof window !== 'undefined' && (typeof navigator === 'undefined' || navigator.onLine)) {
    try {
      const headers = await buildClientAuthHeaders();
      const res = await fetch('/api/cloud/credentials/save', {
        method: 'POST',
        headers,
        body: JSON.stringify({ email: cleanEmail, mobile: normMob, hash: hashed }),
      });
      return res.ok;
    } catch {
      return true;
    }
  }
  return true;
}

export async function adminRemoveUserPassword(
  email: string,
  mobile: string,
  adminEmail?: string,
  adminMobile?: string
): Promise<{ ok: boolean; error?: string }> {
  const cleanEmail = email ? email.trim().toLowerCase() : '';
  const normMob = normalizeMobileNumber(mobile);
  if (isAdminIdentifier(cleanEmail) || isAdminIdentifier(normMob)) {
    return { ok: false, error: 'Primary admin credential cannot be deleted.' };
  }

  try {
    const raw = localStorage.getItem(CREDENTIALS_KEY);
    const map: Record<string, string> = raw ? JSON.parse(raw) : {};
    if (cleanEmail) map[`email:${cleanEmail}`] = '__REMOVED__';
    if (normMob) map[`mobile:${normMob}`] = '__REMOVED__';
    localStorage.setItem(CREDENTIALS_KEY, JSON.stringify(map));
  } catch {
    // ignore storage errors
  }

  if (typeof window !== 'undefined' && (typeof navigator === 'undefined' || navigator.onLine)) {
    try {
      const headers = await buildClientAuthHeaders();
      const res = await fetch('/api/cloud/credentials/remove', {
        method: 'POST',
        headers,
        body: JSON.stringify({ email: cleanEmail, mobile: normMob, adminEmail, adminMobile }),
      });
      if (!res.ok) {
        const errBody = await res.json().catch(() => ({}));
        return { ok: false, error: errBody?.error || 'Failed to remove password on server.' };
      }
    } catch {
      // Offline fallback already recorded '__REMOVED__' locally
    }
  }
  return { ok: true };
}

export async function fetchCloudCredentialStatuses(
  users: Array<{ uid: string; email?: string; mobile?: string }>
): Promise<Record<string, UserPasswordStatus>> {
  const fallback: Record<string, UserPasswordStatus> = {};
  try {
    const raw = localStorage.getItem(CREDENTIALS_KEY);
    const map: Record<string, string> = raw ? JSON.parse(raw) : {};
    for (const u of users) {
      const eKey = u.email ? `email:${u.email.trim().toLowerCase()}` : '';
      const mNorm = u.mobile ? normalizeMobileNumber(u.mobile) : '';
      const mKey = mNorm ? `mobile:${mNorm}` : '';
      const eVal = eKey ? map[eKey] : undefined;
      const mVal = mKey ? map[mKey] : undefined;
      if (eVal === '__REMOVED__' || mVal === '__REMOVED__') fallback[u.uid] = 'removed';
      else if (eVal || mVal) fallback[u.uid] = 'active';
      else fallback[u.uid] = 'unset';
    }
  } catch {
    // ignore
  }

  if (typeof window !== 'undefined' && (typeof navigator === 'undefined' || navigator.onLine)) {
    try {
      const headers = await buildClientAuthHeaders();
      const res = await fetch('/api/cloud/credentials/status', {
        method: 'POST',
        headers,
        body: JSON.stringify({ users }),
      });
      if (res.ok) {
        const data = (await res.json()) as { statuses?: Record<string, UserPasswordStatus> };
        if (data?.statuses) {
          return { ...fallback, ...data.statuses };
        }
      }
    } catch {
      // fallback to local
    }
  }
  return fallback;
}

export function verifyUserCredential(identifier: string, password: string): CredentialVerificationResult {
  try {
    if (isAdminIdentifier(identifier)) {
      ensureDefaultAdminCredential();
    }
    const raw = localStorage.getItem(CREDENTIALS_KEY);
    const map: Record<string, string> = raw ? JSON.parse(raw) : {};
    const clean = identifier.trim().toLowerCase();
    const key = clean.includes('@')
      ? `email:${clean}`
      : `mobile:${normalizeMobileNumber(clean)}`;
    const storedHash = map[key];
    if (!storedHash) return null;
    if (storedHash === '__REMOVED__') return 'removed';
    const shaHash = hashCredentialPassword(password);
    if (storedHash === shaHash) return true;
    const legacyHash = legacyHashPassword(password);
    if (storedHash === legacyHash) {
      // Auto-upgrade legacy local credential hash to SHA-256
      map[key] = shaHash;
      localStorage.setItem(CREDENTIALS_KEY, JSON.stringify(map));
      return true;
    }
    return false;
  } catch {
    return null;
  }
}

export async function verifyUserCredentialWithCloud(
  identifier: string,
  password: string
): Promise<CredentialVerificationResult> {
  const hashed = hashCredentialPassword(password);
  const legacyHash = legacyHashPassword(password);
  const clean = identifier.trim().toLowerCase();

  if (typeof navigator === 'undefined' || navigator.onLine) {
    try {
      const res = await fetch('/api/cloud/credentials/verify', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ identifier: clean, hash: hashed, legacyHash }),
      });
      if (res.ok) {
        const data = (await res.json()) as {
          match: CredentialVerificationResult;
          sessionToken?: string;
        };
        if (data.match !== null) {
          if (data.match === true) {
            if (data.sessionToken) {
              saveAuthSessionToken(data.sessionToken);
            }
            saveUserCredential(
              clean.includes('@') ? clean : '',
              clean.includes('@') ? '' : clean,
              password
            );
          } else if (data.match === 'removed') {
            try {
              const raw = localStorage.getItem(CREDENTIALS_KEY);
              const map: Record<string, string> = raw ? JSON.parse(raw) : {};
              const key = clean.includes('@')
                ? `email:${clean}`
                : `mobile:${normalizeMobileNumber(clean)}`;
              map[key] = '__REMOVED__';
              localStorage.setItem(CREDENTIALS_KEY, JSON.stringify(map));
            } catch {
              // ignore
            }
          }
          return data.match;
        }
      }
    } catch {
      // Offline fallback below
    }
  }

  return verifyUserCredential(identifier, password);
}

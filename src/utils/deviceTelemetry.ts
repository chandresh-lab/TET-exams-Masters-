import { UserProfile } from '../types';

export const APP_VERSION = '1.0.1 (v101)';
export const APP_PACKAGE_ID = 'com.aaravitsolutions.tetmaster';
const INSTALL_DATE_KEY = 'tet_master_install_date';

export interface DeviceTelemetry {
  deviceName: string;
  installedApp: string;
  appVersion: string;
  platform: string;
  installationDate: string;
  lastLoginAt: string;
}

export function getOrCreateInstallDate(existingDate?: string): string {
  if (existingDate) return existingDate;
  try {
    const saved = localStorage.getItem(INSTALL_DATE_KEY);
    if (saved) return saved;
    const now = new Date().toISOString();
    localStorage.setItem(INSTALL_DATE_KEY, now);
    return now;
  } catch {
    return new Date().toISOString();
  }
}

export function detectDeviceAndAppInfo(existing?: Partial<UserProfile>): DeviceTelemetry {
  const ua = typeof navigator !== 'undefined' ? navigator.userAgent : '';
  const isStandalone =
    typeof window !== 'undefined' &&
    (window.matchMedia?.('(display-mode: standalone)').matches ||
      (window.navigator as any)?.standalone === true);
  const isAndroidWebView = /\bwv\b/i.test(ua) || (/Android/i.test(ua) && /Version\/\d/i.test(ua));

  // Detect OS / Device
  let deviceOS = 'Desktop Web';
  const androidMatch = ua.match(/Android\s+([\d.]+)(?:;\s*([^;)]+))?/i);
  if (androidMatch) {
    const ver = androidMatch[1] || '';
    const model = androidMatch[2]?.replace(/\s*Build\/.*$/i, '').trim();
    deviceOS = model ? `${model} (Android ${ver})` : `Android ${ver} Device`;
  } else if (/iPhone|iPad|iPod/i.test(ua)) {
    const iosMatch = ua.match(/OS\s+([\d_]+)/i);
    const ver = iosMatch ? iosMatch[1].replace(/_/g, '.') : '';
    deviceOS = /iPad/i.test(ua) ? `iPadOS ${ver}`.trim() : `iPhone iOS ${ver}`.trim();
  } else if (/Windows NT/i.test(ua)) {
    deviceOS = 'Windows PC';
  } else if (/Mac OS X/i.test(ua)) {
    deviceOS = 'macOS Desktop';
  } else if (/Linux/i.test(ua)) {
    deviceOS = 'Linux Desktop';
  }

  // Detect Browser / Runtime
  let browser = 'Web Browser';
  if (isAndroidWebView) {
    browser = 'Android APK WebView';
  } else if (/Edg\//i.test(ua)) {
    browser = 'Edge';
  } else if (/Chrome\//i.test(ua)) {
    browser = 'Chrome';
  } else if (/Firefox\//i.test(ua)) {
    browser = 'Firefox';
  } else if (/Safari\//i.test(ua)) {
    browser = 'Safari';
  }

  const deviceName = existing?.deviceName && !existing.deviceName.includes('Unknown')
    ? `${deviceOS} · ${browser}`
    : `${deviceOS} · ${browser}`;

  let platform = 'Web Browser';
  let installedApp = `TET MASTER Web (${APP_PACKAGE_ID})`;

  if (isAndroidWebView) {
    platform = 'Android APK';
    installedApp = `TET MASTER APK (${APP_PACKAGE_ID})`;
  } else if (isStandalone) {
    platform = /Android/i.test(ua) ? 'Android PWA' : 'Desktop/Mobile PWA';
    installedApp = `TET MASTER PWA (${APP_PACKAGE_ID})`;
  } else if (/Android/i.test(ua)) {
    platform = 'Android Web';
  }

  const installationDate = getOrCreateInstallDate(existing?.installationDate || existing?.createdAt);
  const lastLoginAt = new Date().toISOString();

  return {
    deviceName,
    installedApp,
    appVersion: APP_VERSION,
    platform,
    installationDate,
    lastLoginAt,
  };
}

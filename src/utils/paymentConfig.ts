import { doc, getDoc, setDoc } from 'firebase/firestore';
import {
  db,
  buildFirestoreErrorInfo,
  OperationType,
  ensureFirestoreReachable,
  isFirestoreNetworkUsable,
  markFirestoreUnavailable,
} from '../firebase/config';
import { isFirebaseAdminUser } from './cloudSync';
import { PaymentPlanConfig, PaymentSettingsConfig, UserProfile } from '../types';
import { buildClientAuthHeaders } from './authHeaders';

export const PAYMENT_SETTINGS_STORAGE_KEY = 'tet_master_payment_settings_v1';
export const PAYMENT_SETTINGS_UPDATED_EVENT = 'tet-payment-settings-updated';

export const DEFAULT_PRO_PLANS: PaymentPlanConfig[] = [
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
];

export const DEFAULT_PAYMENT_SETTINGS: PaymentSettingsConfig = {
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
  plans: DEFAULT_PRO_PLANS,
  updatedAt: '2026-01-01T00:00:00.000Z',
  updatedBy: 'system-default',
};

export function normalizePaymentSettings(
  raw?: Partial<PaymentSettingsConfig> | null
): PaymentSettingsConfig {
  const base = DEFAULT_PAYMENT_SETTINGS;
  const rawPlans = Array.isArray(raw?.plans) && raw!.plans.length > 0 ? raw!.plans : base.plans;

  const plans: PaymentPlanConfig[] = rawPlans.slice(0, 6).map((p, idx) => {
    const fallback = base.plans[idx] || base.plans[1];
    const amount = Math.max(1, Math.min(100000, Math.round(Number(p?.amount) || fallback.amount)));
    const originalAmount = Math.max(
      amount,
      Math.min(250000, Math.round(Number(p?.originalAmount) || amount))
    );
    const cleanId =
      String(p?.id || `plan_${idx + 1}`)
        .trim()
        .toLowerCase()
        .replace(/[^a-z0-9_-]/g, '') || `plan_${idx + 1}`;

    return {
      id: cleanId.slice(0, 32),
      amount,
      originalAmount,
      titleHi: String(p?.titleHi || p?.titleEn || fallback.titleHi).trim().slice(0, 80),
      titleEn: String(p?.titleEn || p?.titleHi || fallback.titleEn).trim().slice(0, 80),
      durationHi: String(p?.durationHi || p?.durationEn || fallback.durationHi).trim().slice(0, 80),
      durationEn: String(p?.durationEn || p?.durationHi || fallback.durationEn).trim().slice(0, 80),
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
        const em = typeof raw?.supportEmail === 'string' ? raw.supportEmail.trim().slice(0, 120) : '';
        return !em || em.toLowerCase() === '76076ck@gmail.com' ? base.supportEmail : em;
      })(),
    enableUpi: enableUpi || !enableBankTransfer,
    enableBankTransfer,
    plans,
    updatedAt: String(raw?.updatedAt || base.updatedAt).slice(0, 64),
    updatedBy: raw?.updatedBy || base.updatedBy,
  };
}

export function getCachedPaymentSettings(): PaymentSettingsConfig {
  if (typeof window === 'undefined') return DEFAULT_PAYMENT_SETTINGS;
  try {
    const raw = localStorage.getItem(PAYMENT_SETTINGS_STORAGE_KEY);
    if (!raw) return DEFAULT_PAYMENT_SETTINGS;
    return normalizePaymentSettings(JSON.parse(raw) as Partial<PaymentSettingsConfig>);
  } catch {
    return DEFAULT_PAYMENT_SETTINGS;
  }
}

export function writeCachedPaymentSettings(config: PaymentSettingsConfig): void {
  if (typeof window === 'undefined') return;
  try {
    localStorage.setItem(PAYMENT_SETTINGS_STORAGE_KEY, JSON.stringify(config));
    window.dispatchEvent(
      new CustomEvent<PaymentSettingsConfig>(PAYMENT_SETTINGS_UPDATED_EVENT, {
        detail: config,
      })
    );
  } catch {
    // Ignore storage quota errors
  }
}

export function getFeaturedProPrice(config?: PaymentSettingsConfig): number {
  const cfg = config || getCachedPaymentSettings();
  const enabledPlans = cfg.plans.filter((p) => p.enabled !== false);
  const preferred =
    enabledPlans.find((p) => p.id === 'annual') ||
    enabledPlans.find((p) => Boolean(p.badge)) ||
    enabledPlans[0];
  return preferred?.amount || 199;
}

function pickNewerPaymentConfig(
  a: PaymentSettingsConfig,
  b: PaymentSettingsConfig
): PaymentSettingsConfig {
  const ta = Date.parse(a.updatedAt || '0') || 0;
  const tb = Date.parse(b.updatedAt || '0') || 0;
  return tb >= ta ? b : a;
}

export async function fetchLivePaymentSettings(): Promise<PaymentSettingsConfig> {
  let best = getCachedPaymentSettings();

  if (typeof navigator !== 'undefined' && navigator.onLine === false) {
    return best;
  }

  // 1. Server authoritative store
  try {
    const res = await fetch('/api/payments/config');
    const ct = res.headers.get('content-type') || '';
    if (res.ok && ct.includes('application/json')) {
      const data = (await res.json()) as { ok?: boolean; config?: Partial<PaymentSettingsConfig> };
      if (data?.config) {
        best = pickNewerPaymentConfig(best, normalizePaymentSettings(data.config));
      }
    }
  } catch {
    // Offline / static hosting fallback uses cache/Firestore
  }

  // 2. Firestore shared settings document (public single-doc get)
  if (isFirestoreNetworkUsable()) {
    try {
      const reachable = await ensureFirestoreReachable();
      if (reachable) {
        const snap = await getDoc(doc(db, 'appSettings', 'payment_config'));
        if (snap.exists()) {
          const fsData = normalizePaymentSettings(snap.data() as Partial<PaymentSettingsConfig>);
          best = pickNewerPaymentConfig(best, fsData);
        }
      }
    } catch (err) {
      markFirestoreUnavailable(err);
      console.warn(
        'Payment config Firestore read notice:',
        buildFirestoreErrorInfo(err, OperationType.GET, 'appSettings/payment_config')
      );
    }
  }

  writeCachedPaymentSettings(best);
  return best;
}

export async function saveAdminPaymentSettings(
  nextConfig: PaymentSettingsConfig,
  adminUser?: UserProfile | null
): Promise<{ ok: boolean; config: PaymentSettingsConfig; error?: string }> {
  const nowIso = new Date().toISOString();
  const normalized = normalizePaymentSettings({
    ...nextConfig,
    id: 'default',
    updatedAt: nowIso,
    updatedBy: adminUser?.email || nextConfig.updatedBy || 'admin',
  });

  // 1. Save to backend API
  try {
    const headers = await buildClientAuthHeaders();
    const res = await fetch('/api/payments/config', {
      method: 'PUT',
      headers,
      body: JSON.stringify({
        config: normalized,
      }),
    });
    const payload = (await res.json().catch(() => ({}))) as {
      ok?: boolean;
      config?: PaymentSettingsConfig;
      error?: string;
    };

    if (!res.ok || !payload?.ok) {
      return {
        ok: false,
        config: normalized,
        error: payload?.error || 'Failed to save payment configuration on server.',
      };
    }

    const saved = normalizePaymentSettings(payload.config || normalized);

    // 2. Persist to Firestore appSettings/payment_config if Firebase admin session is active
    if (isFirebaseAdminUser() && isFirestoreNetworkUsable()) {
      try {
        const firestoreDocPayload = {
          id: saved.id,
          merchantName: saved.merchantName,
          upiId: saved.upiId,
          accountHolderName: saved.accountHolderName,
          bankAccount: saved.bankAccount,
          ifsc: saved.ifsc,
          bankName: saved.bankName,
          branch: saved.branch,
          supportEmail: saved.supportEmail,
          enableUpi: saved.enableUpi,
          enableBankTransfer: saved.enableBankTransfer,
          plans: saved.plans.map((p) => ({
            id: p.id,
            amount: p.amount,
            originalAmount: p.originalAmount,
            titleHi: p.titleHi,
            titleEn: p.titleEn,
            durationHi: p.durationHi,
            durationEn: p.durationEn,
            ...(p.badge ? { badge: p.badge } : {}),
            enabled: p.enabled !== false,
          })),
          updatedAt: saved.updatedAt,
          updatedBy: saved.updatedBy || 'admin',
        };
        await setDoc(doc(db, 'appSettings', 'payment_config'), firestoreDocPayload, { merge: false });
      } catch (err) {
        markFirestoreUnavailable(err);
        console.warn(
          'Payment config Firestore write notice:',
          buildFirestoreErrorInfo(err, OperationType.WRITE, 'appSettings/payment_config')
        );
      }
    }

    writeCachedPaymentSettings(saved);
    return { ok: true, config: saved };
  } catch (err: any) {
    return {
      ok: false,
      config: normalized,
      error: err?.message || 'Network error saving payment settings.',
    };
  }
}

export function subscribePaymentSettings(
  listener: (config: PaymentSettingsConfig) => void
): () => void {
  if (typeof window === 'undefined') return () => {};
  const onUpdate = (e: Event) => {
    const custom = e as CustomEvent<PaymentSettingsConfig>;
    listener(normalizePaymentSettings(custom.detail || getCachedPaymentSettings()));
  };
  const onStorage = (e: StorageEvent) => {
    if (e.key === PAYMENT_SETTINGS_STORAGE_KEY) {
      listener(getCachedPaymentSettings());
    }
  };
  window.addEventListener(PAYMENT_SETTINGS_UPDATED_EVENT, onUpdate);
  window.addEventListener('storage', onStorage);
  return () => {
    window.removeEventListener(PAYMENT_SETTINGS_UPDATED_EVENT, onUpdate);
    window.removeEventListener('storage', onStorage);
  };
}

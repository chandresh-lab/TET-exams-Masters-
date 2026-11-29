import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  Building2,
  CheckCircle2,
  CreditCard,
  IndianRupee,
  Landmark,
  Plus,
  QrCode,
  Receipt,
  RefreshCw,
  RotateCcw,
  Save,
  Search,
  ShieldAlert,
  ShieldCheck,
  Trash2,
} from 'lucide-react';
import { QRCodeCanvas } from 'qrcode.react';
import {
  Language,
  PaymentPlanConfig,
  PaymentRecord,
  PaymentSettingsConfig,
  UserProfile,
} from '../types';
import {
  DEFAULT_PAYMENT_SETTINGS,
  fetchLivePaymentSettings,
  getCachedPaymentSettings,
  getFeaturedProPrice,
  saveAdminPaymentSettings,
} from '../utils/paymentConfig';
import { getAllPayments } from '../firebase/db';
import { SelectDropdown } from './DropdownMenu';
import { buildClientAuthHeaders } from '../utils/authHeaders';

interface AdminPaymentSettingsPanelProps {
  language: Language;
  isAdmin: boolean;
  currentUser: UserProfile | null;
  onNotify: (msg: string, type?: 'success' | 'error') => void;
}

export const AdminPaymentSettingsPanel: React.FC<AdminPaymentSettingsPanelProps> = ({
  language,
  isAdmin,
  currentUser,
  onNotify,
}) => {
  const [draft, setDraft] = useState<PaymentSettingsConfig>(() => getCachedPaymentSettings());
  const [isLoadingConfig, setIsLoadingConfig] = useState(true);
  const [isSaving, setIsSaving] = useState(false);
  const [showResetConfirm, setShowResetConfirm] = useState(false);

  // Payment ledger state
  const [payments, setPayments] = useState<PaymentRecord[]>([]);
  const [isLoadingPayments, setIsLoadingPayments] = useState(false);
  const [txnSearch, setTxnSearch] = useState('');
  const [updatingPaymentId, setUpdatingPaymentId] = useState<string | null>(null);

  const loadConfigAndLedger = useCallback(async () => {
    setIsLoadingConfig(true);
    try {
      const liveCfg = await fetchLivePaymentSettings();
      setDraft(liveCfg);
    } finally {
      setIsLoadingConfig(false);
    }

    if (!isAdmin) return;
    setIsLoadingPayments(true);
    try {
      const localAndFs = await getAllPayments();
      const map = new Map<string, PaymentRecord>();
      localAndFs.forEach((p) => {
        if (p?.id) map.set(p.id, p);
      });

      const headers = await buildClientAuthHeaders();
      const res = await fetch('/api/payments/admin/all', { headers });
      if (res.ok) {
        const data = (await res.json()) as { ok?: boolean; payments?: PaymentRecord[] };
        if (Array.isArray(data.payments)) {
          data.payments.forEach((p) => {
            if (p?.id) map.set(p.id, p);
          });
        }
      }

      const sorted = Array.from(map.values()).sort(
        (a, b) =>
          new Date(b.verifiedAt || b.createdAt || 0).getTime() -
          new Date(a.verifiedAt || a.createdAt || 0).getTime()
      );
      setPayments(sorted);
    } catch {
      // Fallback to whatever is loaded locally
    } finally {
      setIsLoadingPayments(false);
    }
  }, [isAdmin, currentUser?.uid, currentUser?.email, currentUser?.mobile]);

  useEffect(() => {
    void loadConfigAndLedger();
  }, [loadConfigAndLedger]);

  const previewAmount = useMemo(() => getFeaturedProPrice(draft), [draft]);

  const previewUpiDeepLink = useMemo(() => {
    const params = new URLSearchParams({
      pa: draft.upiId.trim() || DEFAULT_PAYMENT_SETTINGS.upiId,
      pn: draft.merchantName.trim() || DEFAULT_PAYMENT_SETTINGS.merchantName,
      am: previewAmount.toFixed(2),
      cu: 'INR',
      tn: `${draft.merchantName || 'TET MASTER PRO'} Preview`,
      tr: 'PREVIEWQR01',
    });
    return `upi://pay?${params.toString()}`;
  }, [draft.upiId, draft.merchantName, previewAmount]);

  const handlePlanFieldChange = <K extends keyof PaymentPlanConfig>(
    index: number,
    field: K,
    value: PaymentPlanConfig[K]
  ) => {
    setDraft((prev) => {
      const nextPlans = prev.plans.map((p, i) => (i === index ? { ...p, [field]: value } : p));
      return { ...prev, plans: nextPlans };
    });
  };

  const handleAddPlan = () => {
    if (draft.plans.length >= 6) {
      onNotify(
        language === 'hi'
          ? 'अधिकतम 6 प्लान स्लैब जोड़े जा सकते हैं।'
          : 'Maximum of 6 plan tiers supported.',
        'error'
      );
      return;
    }
    const nextIndex = draft.plans.length + 1;
    const newPlan: PaymentPlanConfig = {
      id: `custom_${Date.now().toString(36).slice(-4)}`,
      amount: 249,
      originalAmount: 999,
      titleHi: `विशेष PRO पैक ${nextIndex}`,
      titleEn: `Special PRO Pack ${nextIndex}`,
      durationHi: '6 महीने वैधता',
      durationEn: '6 Months Validity',
      enabled: true,
    };
    setDraft((prev) => ({
      ...prev,
      plans: [...prev.plans, newPlan],
    }));
  };

  const handleRemovePlan = (index: number) => {
    if (draft.plans.length <= 1) {
      onNotify(
        language === 'hi'
          ? 'कम से कम 1 सक्रिय प्लान होना अनिवार्य है।'
          : 'At least 1 membership plan must remain.',
        'error'
      );
      return;
    }
    setDraft((prev) => {
      const remaining = prev.plans.filter((_, i) => i !== index);
      if (!remaining.some((p) => p.enabled !== false)) {
        remaining[0] = { ...remaining[0], enabled: true };
      }
      return { ...prev, plans: remaining };
    });
  };

  const handleSaveSettings = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!isAdmin) {
      onNotify(
        language === 'hi'
          ? 'केवल एडमिन भुगतान सेटिंग्स बदल सकते हैं।'
          : 'Only administrators can update payment settings.',
        'error'
      );
      return;
    }

    const cleanUpi = draft.upiId.trim();
    if (!/^[a-zA-Z0-9._-]{2,}@[a-zA-Z0-9]{2,}$/.test(cleanUpi)) {
      onNotify(
        language === 'hi'
          ? 'कृपया मान्य UPI ID दर्ज करें (उदा. 7607640067@pthdfc)।'
          : 'Please enter a valid UPI ID (e.g., 7607640067@pthdfc).',
        'error'
      );
      return;
    }

    if (draft.bankAccount.trim().length < 6 || draft.ifsc.trim().length < 6) {
      onNotify(
        language === 'hi'
          ? 'कृपया मान्य बैंक खाता संख्या और IFSC कोड दर्ज करें।'
          : 'Please enter a valid bank account number and IFSC code.',
        'error'
      );
      return;
    }

    if (!draft.enableUpi && !draft.enableBankTransfer) {
      onNotify(
        language === 'hi'
          ? 'कम से कम एक भुगतान विकल्प (UPI या बैंक ट्रांसफर) सक्रिय रखें।'
          : 'Keep at least one payment option (UPI or Bank Transfer) enabled.',
        'error'
      );
      return;
    }

    if (!draft.plans.some((p) => p.enabled !== false)) {
      onNotify(
        language === 'hi'
          ? 'कम से कम एक प्लान सक्रिय होना चाहिए।'
          : 'At least one pricing plan must be enabled.',
        'error'
      );
      return;
    }

    setIsSaving(true);
    try {
      const res = await saveAdminPaymentSettings(draft, currentUser);
      if (!res.ok) {
        onNotify(res.error || 'Could not save payment settings.', 'error');
        return;
      }
      setDraft(res.config);
      onNotify(
        language === 'hi'
          ? '✅ UPI ID, बैंक खाता व प्लान मूल्य सफलतापूर्वक अपडेट हो गए और तुरंत लाइव हैं!'
          : '✅ UPI ID, bank account details, and plan prices updated live!'
      );
    } finally {
      setIsSaving(false);
    }
  };

  const handleRestoreDefaults = async () => {
    setShowResetConfirm(false);
    if (!isAdmin) return;
    setIsSaving(true);
    try {
      const res = await saveAdminPaymentSettings(DEFAULT_PAYMENT_SETTINGS, currentUser);
      if (res.ok) {
        setDraft(res.config);
        onNotify(
          language === 'hi'
            ? 'डिफ़ॉल्ट भुगतान व मूल्य सेटिंग्स पुनः बहाल कर दी गईं।'
            : 'Default payment and pricing settings restored.'
        );
      } else {
        onNotify(res.error || 'Failed to restore defaults.', 'error');
      }
    } finally {
      setIsSaving(false);
    }
  };

  const handleUpdatePaymentStatus = async (
    paymentId: string,
    nextStatus: 'authenticated' | 'pending' | 'failed'
  ) => {
    if (!isAdmin) return;
    setUpdatingPaymentId(paymentId);
    try {
      const headers = await buildClientAuthHeaders();
      const res = await fetch(`/api/payments/admin/${encodeURIComponent(paymentId)}`, {
        method: 'PATCH',
        headers,
        body: JSON.stringify({
          status: nextStatus,
        }),
      });
      const data = (await res.json()) as { ok?: boolean; payment?: PaymentRecord; error?: string };
      if (!res.ok || !data.ok || !data.payment) {
        onNotify(data.error || 'Could not update payment status.', 'error');
        return;
      }
      setPayments((prev) => prev.map((p) => (p.id === paymentId ? data.payment! : p)));
      onNotify(
        language === 'hi'
          ? `भुगतान स्थिति "${nextStatus}" में अपडेट की गई।`
          : `Payment status updated to "${nextStatus}".`
      );
    } catch {
      onNotify('Network error updating payment record.', 'error');
    } finally {
      setUpdatingPaymentId(null);
    }
  };

  const filteredPayments = useMemo(() => {
    const q = txnSearch.trim().toLowerCase();
    if (!q) return payments;
    return payments.filter(
      (p) =>
        (p.userName || '').toLowerCase().includes(q) ||
        (p.userEmail || '').toLowerCase().includes(q) ||
        (p.transactionId || '').toLowerCase().includes(q) ||
        (p.upiId || '').toLowerCase().includes(q)
    );
  }, [payments, txnSearch]);

  const ledgerStats = useMemo(() => {
    let totalRevenue = 0;
    let verifiedCount = 0;
    let pendingCount = 0;
    for (const p of payments) {
      if (p.status === 'authenticated') {
        verifiedCount += 1;
        totalRevenue += Number(p.amount) || 0;
      } else if (p.status === 'pending') {
        pendingCount += 1;
      }
    }
    return { totalRevenue, verifiedCount, pendingCount };
  }, [payments]);

  return (
    <div className="space-y-6">
      {/* Header Banner */}
      <div className="bg-tm-surface border border-tm-border rounded-2xl p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="space-y-1">
          <h3 className="text-lg font-black text-tm-text flex items-center gap-2">
            <Landmark className="w-5 h-5 text-tm-accent" />
            <span>
              {language === 'hi'
                ? 'भुगतान विकल्प, बैंक खाता, UPI ID एवं प्लान मूल्य प्रबंधन'
                : 'Payment Options, Bank Account, UPI ID & Pricing Manager'}
            </span>
          </h3>
          <p className="text-xs text-tm-text-soft">
            {language === 'hi'
              ? 'यहां किए गए बदलाव तुरंत सभी विद्यार्थियों के Checkout, UPI QR कोड और बैंक ट्रांसफर पैनल में लागू होते हैं।'
              : 'Changes saved here immediately update the live UPI QR generator, bank transfer details, and PRO pricing packs for all users.'}
          </p>
          {draft.updatedAt && (
            <p className="text-[11px] text-tm-text-muted tabular-nums">
              {language === 'hi' ? 'अंतिम अपडेट' : 'Last updated'}:{' '}
              <strong className="text-tm-text">
                {new Date(draft.updatedAt).toLocaleString(language === 'hi' ? 'hi-IN' : 'en-IN')}
              </strong>
              {draft.updatedBy ? ` · by ${draft.updatedBy}` : ''}
            </p>
          )}
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={() => void loadConfigAndLedger()}
            disabled={isLoadingConfig}
            className="px-3.5 py-2 rounded-xl bg-tm-bg hover:bg-tm-surface-alt border border-tm-border text-xs font-bold text-tm-text flex items-center gap-1.5"
          >
            <RefreshCw className={`w-3.5 h-3.5 text-tm-accent ${isLoadingConfig ? 'animate-spin' : ''}`} />
            <span>{language === 'hi' ? 'रीफ्रेश' : 'Refresh'}</span>
          </button>

          {isAdmin && (
            <button
              type="button"
              onClick={() => setShowResetConfirm(true)}
              className="px-3.5 py-2 rounded-xl bg-tm-bg hover:bg-tm-surface-alt border border-tm-border text-xs font-bold text-tm-text-soft hover:text-tm-text flex items-center gap-1.5"
            >
              <RotateCcw className="w-3.5 h-3.5 text-amber-500" />
              <span>{language === 'hi' ? 'डिफ़ॉल्ट बहाल करें' : 'Restore Defaults'}</span>
            </button>
          )}
        </div>
      </div>

      {!isAdmin && (
        <div className="bg-red-500/10 border border-red-500/40 rounded-2xl p-4 flex items-center gap-3 text-xs text-red-700 dark:text-red-300 font-bold">
          <ShieldAlert className="w-5 h-5 shrink-0" />
          <span>
            {language === 'hi'
              ? 'केवल प्रमाणित एडमिन ही बैंक खाता, UPI ID और प्लान कीमतें बदल सकते हैं।'
              : 'Read-only mode: Sign in with an authorized Admin account to modify payment settings.'}
          </span>
        </div>
      )}

      {/* Main Payment Settings Form */}
      <form onSubmit={handleSaveSettings} className="space-y-6">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
          {/* Left 8 cols: UPI Settings + Bank Account */}
          <div className="lg:col-span-8 space-y-5">
            {/* UPI & Channel Toggles Card */}
            <div className="bg-tm-surface border border-tm-border rounded-2xl p-5 space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-2 border-b border-tm-border pb-3">
                <h4 className="text-sm font-black text-tm-text flex items-center gap-2">
                  <QrCode className="w-4 h-4 text-tm-accent" />
                  <span>
                    {language === 'hi'
                      ? '1. UPI ID एवं मर्चेंट विवरण'
                      : '1. UPI ID, Merchant Name & Payment Channels'}
                  </span>
                </h4>

                <div className="flex flex-wrap items-center gap-3 text-xs">
                  <label className="flex items-center gap-1.5 font-bold text-tm-text cursor-pointer">
                    <input
                      type="checkbox"
                      disabled={!isAdmin}
                      checked={draft.enableUpi}
                      onChange={(e) =>
                        setDraft((prev) => ({
                          ...prev,
                          enableUpi: e.target.checked,
                          enableBankTransfer: e.target.checked ? prev.enableBankTransfer : true,
                        }))
                      }
                      className="accent-tm-accent w-4 h-4"
                    />
                    <span>{language === 'hi' ? 'UPI QR चालू' : 'Enable UPI QR'}</span>
                  </label>

                  <label className="flex items-center gap-1.5 font-bold text-tm-text cursor-pointer">
                    <input
                      type="checkbox"
                      disabled={!isAdmin}
                      checked={draft.enableBankTransfer}
                      onChange={(e) =>
                        setDraft((prev) => ({
                          ...prev,
                          enableBankTransfer: e.target.checked,
                          enableUpi: e.target.checked ? prev.enableUpi : true,
                        }))
                      }
                      className="accent-tm-accent w-4 h-4"
                    />
                    <span>{language === 'hi' ? 'बैंक ट्रांसफर चालू' : 'Enable Bank Transfer'}</span>
                  </label>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                <div>
                  <label className="block text-[11px] font-bold text-tm-text-muted mb-1">
                    {language === 'hi' ? 'सत्यापित UPI ID (VPA) *' : 'Verified Merchant UPI ID (VPA) *'}
                  </label>
                  <input
                    type="text"
                    required
                    disabled={!isAdmin}
                    value={draft.upiId}
                    onChange={(e) => setDraft((prev) => ({ ...prev, upiId: e.target.value }))}
                    placeholder="e.g. 7607640067@pthdfc"
                    className="w-full bg-tm-bg border border-tm-border focus:border-tm-accent rounded-xl px-3.5 py-2.5 text-sm font-mono font-bold text-tm-text focus:outline-none disabled:opacity-60"
                  />
                </div>

                <div>
                  <label className="block text-[11px] font-bold text-tm-text-muted mb-1">
                    {language === 'hi' ? 'मर्चेंट / पेई नाम (QR पर दिखेगा) *' : 'Merchant Display Name *'}
                  </label>
                  <input
                    type="text"
                    required
                    disabled={!isAdmin}
                    value={draft.merchantName}
                    onChange={(e) => setDraft((prev) => ({ ...prev, merchantName: e.target.value }))}
                    placeholder="TET MASTER PRO"
                    className="w-full bg-tm-bg border border-tm-border focus:border-tm-accent rounded-xl px-3.5 py-2.5 text-sm font-bold text-tm-text focus:outline-none disabled:opacity-60"
                  />
                </div>

                <div className="sm:col-span-2">
                  <label className="block text-[11px] font-bold text-tm-text-muted mb-1">
                    {language === 'hi' ? 'भुगतान सहायता ईमेल (Support Email)' : 'Payment Support Email'}
                  </label>
                  <input
                    type="email"
                    required
                    disabled={!isAdmin}
                    value={draft.supportEmail}
                    onChange={(e) => setDraft((prev) => ({ ...prev, supportEmail: e.target.value }))}
                    placeholder="aaravitssolutions@gmail.com"
                    className="w-full bg-tm-bg border border-tm-border focus:border-tm-accent rounded-xl px-3.5 py-2.5 text-sm text-tm-text focus:outline-none disabled:opacity-60"
                  />
                </div>
              </div>
            </div>

            {/* Bank Account Details Card */}
            <div className="bg-tm-surface border border-tm-border rounded-2xl p-5 space-y-4">
              <div className="flex items-center justify-between border-b border-tm-border pb-3">
                <h4 className="text-sm font-black text-tm-text flex items-center gap-2">
                  <CreditCard className="w-4 h-4 text-tm-accent" />
                  <span>
                    {language === 'hi'
                      ? '2. बैंक खाता विवरण (IMPS / NEFT / RTGS)'
                      : '2. Bank Account Details (IMPS / NEFT Transfer)'}
                  </span>
                </h4>
                <span className="text-[11px] font-semibold text-tm-text-muted">
                  {draft.enableBankTransfer
                    ? language === 'hi'
                      ? 'सक्रिय'
                      : 'Visible at Checkout'
                    : language === 'hi'
                      ? 'छुपा हुआ'
                      : 'Hidden at Checkout'}
                </span>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                <div>
                  <label className="block text-[11px] font-bold text-tm-text-muted mb-1">
                    {language === 'hi' ? 'खाताधारक का नाम *' : 'Account Holder Name *'}
                  </label>
                  <input
                    type="text"
                    required
                    disabled={!isAdmin}
                    value={draft.accountHolderName}
                    onChange={(e) =>
                      setDraft((prev) => ({ ...prev, accountHolderName: e.target.value }))
                    }
                    placeholder="TET Master Pro"
                    className="w-full bg-tm-bg border border-tm-border focus:border-tm-accent rounded-xl px-3.5 py-2.5 text-sm font-semibold text-tm-text focus:outline-none disabled:opacity-60"
                  />
                </div>

                <div>
                  <label className="block text-[11px] font-bold text-tm-text-muted mb-1">
                    {language === 'hi' ? 'बैंक का नाम *' : 'Bank Name *'}
                  </label>
                  <input
                    type="text"
                    required
                    disabled={!isAdmin}
                    value={draft.bankName}
                    onChange={(e) => setDraft((prev) => ({ ...prev, bankName: e.target.value }))}
                    placeholder="Punjab National Bank"
                    className="w-full bg-tm-bg border border-tm-border focus:border-tm-accent rounded-xl px-3.5 py-2.5 text-sm font-semibold text-tm-text focus:outline-none disabled:opacity-60"
                  />
                </div>

                <div>
                  <label className="block text-[11px] font-bold text-tm-text-muted mb-1">
                    {language === 'hi' ? 'बैंक खाता संख्या *' : 'Bank Account Number *'}
                  </label>
                  <input
                    type="text"
                    required
                    disabled={!isAdmin}
                    value={draft.bankAccount}
                    onChange={(e) => setDraft((prev) => ({ ...prev, bankAccount: e.target.value }))}
                    placeholder="4853000100035308"
                    className="w-full bg-tm-bg border border-tm-border focus:border-tm-accent rounded-xl px-3.5 py-2.5 text-sm font-mono font-bold text-tm-text focus:outline-none disabled:opacity-60"
                  />
                </div>

                <div className="grid grid-cols-2 gap-2.5">
                  <div>
                    <label className="block text-[11px] font-bold text-tm-text-muted mb-1">
                      IFSC Code *
                    </label>
                    <input
                      type="text"
                      required
                      disabled={!isAdmin}
                      value={draft.ifsc}
                      onChange={(e) =>
                        setDraft((prev) => ({ ...prev, ifsc: e.target.value.toUpperCase() }))
                      }
                      placeholder="PUNB0485300"
                      className="w-full bg-tm-bg border border-tm-border focus:border-tm-accent rounded-xl px-3 py-2.5 text-sm font-mono font-bold text-tm-accent uppercase focus:outline-none disabled:opacity-60"
                    />
                  </div>

                  <div>
                    <label className="block text-[11px] font-bold text-tm-text-muted mb-1">
                      {language === 'hi' ? 'शाखा (Branch) *' : 'Branch *'}
                    </label>
                    <input
                      type="text"
                      required
                      disabled={!isAdmin}
                      value={draft.branch}
                      onChange={(e) => setDraft((prev) => ({ ...prev, branch: e.target.value }))}
                      placeholder="Jaunpur Branch"
                      className="w-full bg-tm-bg border border-tm-border focus:border-tm-accent rounded-xl px-3 py-2.5 text-sm font-semibold text-tm-text focus:outline-none disabled:opacity-60"
                    />
                  </div>
                </div>
              </div>
            </div>
          </div>

          {/* Right 4 cols: Live UPI QR Code Preview Card */}
          <div className="lg:col-span-4 bg-tm-surface border border-tm-border rounded-2xl p-5 flex flex-col items-center text-center space-y-3">
            <div className="w-full flex items-center justify-between text-xs font-bold text-tm-text-muted">
              <span className="flex items-center gap-1.5 text-tm-text">
                <Building2 className="w-3.5 h-3.5 text-tm-accent" />
                <span>{language === 'hi' ? 'लाइव QR पूर्वावलोकन' : 'Live UPI QR Preview'}</span>
              </span>
              <span className="tabular-nums text-tm-accent font-black">₹{previewAmount}</span>
            </div>

            <div className="bg-white p-3.5 rounded-2xl border-2 border-tm-accent/50 shadow-md">
              <QRCodeCanvas
                value={previewUpiDeepLink}
                size={168}
                level="M"
                includeMargin
                bgColor="#FFFFFF"
                fgColor="#0A1628"
              />
              <div className="mt-1.5 pt-1.5 border-t border-slate-200 text-slate-900">
                <p className="text-xs font-black truncate max-w-[168px]">
                  {draft.merchantName || DEFAULT_PAYMENT_SETTINGS.merchantName}
                </p>
                <p className="text-[11px] font-mono font-bold text-slate-700 truncate max-w-[168px]">
                  {draft.upiId || DEFAULT_PAYMENT_SETTINGS.upiId}
                </p>
              </div>
            </div>

            <p className="text-[11px] text-tm-text-soft leading-relaxed">
              {language === 'hi'
                ? 'जैसे ही आप ऊपर UPI ID या मूल्य बदलते हैं, यह QR कोड तुरंत अपडेट होता है।'
                : 'QR updates dynamically as you edit UPI ID, merchant name, or featured plan price.'}
            </p>
          </div>
        </div>

        {/* Section 3: Membership Plans & Pricing Manager */}
        <div className="bg-tm-surface border border-tm-border rounded-2xl p-5 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-tm-border pb-3">
            <div>
              <h4 className="text-sm font-black text-tm-text flex items-center gap-2">
                <IndianRupee className="w-4 h-4 text-tm-accent" />
                <span>
                  {language === 'hi'
                    ? '3. मेंबरशिप प्लान व कीमतें (PRO Pricing Tiers)'
                    : '3. PRO Membership Plans & Dynamic Prices'}
                </span>
              </h4>
              <p className="text-xs text-tm-text-muted mt-0.5">
                {language === 'hi'
                  ? 'प्रत्येक पैक की बिक्री कीमत (₹), MRP व अवधि आवश्यकतानुसार अपडेट करें।'
                  : 'Adjust sale price (₹), original strike-through MRP, titles, or add seasonal offer plans.'}
              </p>
            </div>

            {isAdmin && (
              <button
                type="button"
                onClick={handleAddPlan}
                disabled={draft.plans.length >= 6}
                className="px-3.5 py-2 rounded-xl bg-tm-bg hover:bg-tm-surface-alt border border-tm-border text-xs font-bold text-tm-text flex items-center gap-1.5 disabled:opacity-50"
              >
                <Plus className="w-3.5 h-3.5 text-tm-accent" />
                <span>{language === 'hi' ? 'नया प्लान जोड़ें' : 'Add Plan Tier'}</span>
              </button>
            )}
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            {draft.plans.map((plan, idx) => {
              const discountPct =
                plan.originalAmount > plan.amount && plan.originalAmount > 0
                  ? Math.round(((plan.originalAmount - plan.amount) / plan.originalAmount) * 100)
                  : 0;

              return (
                <div
                  key={`${plan.id}-${idx}`}
                  className={`bg-tm-bg border rounded-2xl p-4 space-y-3 ${
                    plan.enabled !== false ? 'border-tm-border' : 'border-tm-border/50 opacity-70'
                  }`}
                >
                  <div className="flex items-center justify-between gap-2 border-b border-tm-border/70 pb-2">
                    <label className="flex items-center gap-2 text-xs font-black text-tm-text cursor-pointer">
                      <input
                        type="checkbox"
                        disabled={!isAdmin}
                        checked={plan.enabled !== false}
                        onChange={(e) => handlePlanFieldChange(idx, 'enabled', e.target.checked)}
                        className="accent-tm-accent w-4 h-4"
                      />
                      <span className="font-mono uppercase text-[11px] text-tm-accent">
                        {plan.id}
                      </span>
                    </label>

                    <div className="flex items-center gap-2">
                      {discountPct > 0 && (
                        <span className="text-[11px] font-black text-emerald-600 dark:text-emerald-400 tabular-nums">
                          {discountPct}% OFF
                        </span>
                      )}
                      {isAdmin && draft.plans.length > 1 && (
                        <button
                          type="button"
                          onClick={() => handleRemovePlan(idx)}
                          title="Remove Plan"
                          className="p-1 text-tm-text-muted hover:text-red-500 rounded-lg"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      )}
                    </div>
                  </div>

                  <div className="grid grid-cols-2 gap-2.5">
                    <div>
                      <label className="block text-[10px] font-bold text-tm-text-muted mb-1">
                        {language === 'hi' ? 'बिक्री मूल्य (₹) *' : 'Sale Price (₹) *'}
                      </label>
                      <input
                        type="number"
                        min={1}
                        max={100000}
                        required
                        disabled={!isAdmin}
                        value={plan.amount}
                        onChange={(e) =>
                          handlePlanFieldChange(idx, 'amount', Math.max(1, Number(e.target.value) || 1))
                        }
                        className="w-full bg-tm-surface border border-tm-border focus:border-tm-accent rounded-xl px-3 py-2 text-sm font-black text-tm-accent tabular-nums focus:outline-none"
                      />
                    </div>

                    <div>
                      <label className="block text-[10px] font-bold text-tm-text-muted mb-1">
                        {language === 'hi' ? 'मूल MRP (₹)' : 'Original MRP (₹)'}
                      </label>
                      <input
                        type="number"
                        min={1}
                        max={250000}
                        required
                        disabled={!isAdmin}
                        value={plan.originalAmount}
                        onChange={(e) =>
                          handlePlanFieldChange(
                            idx,
                            'originalAmount',
                            Math.max(1, Number(e.target.value) || 1)
                          )
                        }
                        className="w-full bg-tm-surface border border-tm-border focus:border-tm-accent rounded-xl px-3 py-2 text-sm font-bold text-tm-text tabular-nums focus:outline-none"
                      />
                    </div>
                  </div>

                  <div className="space-y-2">
                    <div>
                      <label className="block text-[10px] font-bold text-tm-text-muted mb-1">
                        Title (English)
                      </label>
                      <input
                        type="text"
                        required
                        disabled={!isAdmin}
                        value={plan.titleEn}
                        onChange={(e) => handlePlanFieldChange(idx, 'titleEn', e.target.value)}
                        className="w-full bg-tm-surface border border-tm-border rounded-lg px-2.5 py-1.5 text-xs font-semibold text-tm-text focus:outline-none focus:border-tm-accent"
                      />
                    </div>

                    <div>
                      <label className="block text-[10px] font-bold text-tm-text-muted mb-1">
                        Title (Hindi)
                      </label>
                      <input
                        type="text"
                        required
                        disabled={!isAdmin}
                        value={plan.titleHi}
                        onChange={(e) => handlePlanFieldChange(idx, 'titleHi', e.target.value)}
                        className="w-full bg-tm-surface border border-tm-border rounded-lg px-2.5 py-1.5 text-xs font-semibold text-tm-text focus:outline-none focus:border-tm-accent"
                      />
                    </div>

                    <div className="grid grid-cols-2 gap-2">
                      <div>
                        <label className="block text-[10px] font-bold text-tm-text-muted mb-1">
                          Duration (En)
                        </label>
                        <input
                          type="text"
                          required
                          disabled={!isAdmin}
                          value={plan.durationEn}
                          onChange={(e) => handlePlanFieldChange(idx, 'durationEn', e.target.value)}
                          className="w-full bg-tm-surface border border-tm-border rounded-lg px-2.5 py-1.5 text-xs text-tm-text focus:outline-none focus:border-tm-accent"
                        />
                      </div>
                      <div>
                        <label className="block text-[10px] font-bold text-tm-text-muted mb-1">
                          Badge (Optional)
                        </label>
                        <input
                          type="text"
                          disabled={!isAdmin}
                          value={plan.badge || ''}
                          placeholder="e.g. Popular"
                          onChange={(e) => handlePlanFieldChange(idx, 'badge', e.target.value)}
                          className="w-full bg-tm-surface border border-tm-border rounded-lg px-2.5 py-1.5 text-xs text-tm-text focus:outline-none focus:border-tm-accent"
                        />
                      </div>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        {/* Save Action Bar */}
        {isAdmin && (
          <div className="flex flex-wrap items-center justify-between gap-3 bg-tm-surface border border-tm-border rounded-2xl p-4">
            <div className="text-xs text-tm-text-soft flex items-center gap-2">
              <ShieldCheck className="w-4 h-4 text-emerald-500 shrink-0" />
              <span>
                {language === 'hi'
                  ? 'सहेजने पर सभी भुगतान विकल्प व मूल्य तुरंत लाइव हो जाएंगे।'
                  : 'Saving immediately applies new UPI ID, bank details, and pricing across the app.'}
              </span>
            </div>

            <button
              type="submit"
              disabled={isSaving}
              className="px-6 py-2.5 rounded-xl bg-tm-accent hover:bg-tm-accent-hover text-tm-accent-fg font-black text-xs sm:text-sm shadow-lg shadow-tm-accent/20 flex items-center gap-2 transition-all disabled:opacity-60"
            >
              {isSaving ? <RefreshCw className="w-4 h-4 animate-spin" /> : <Save className="w-4 h-4" />}
              <span>
                {isSaving
                  ? language === 'hi'
                    ? 'सहेजा जा रहा है...'
                    : 'Saving...'
                  : language === 'hi'
                    ? 'भुगतान व मूल्य सेटिंग्स सहेजें'
                    : 'Save Payment & Pricing Settings'}
              </span>
            </button>
          </div>
        )}
      </form>

      {/* Section 4: Candidate Payment Ledger & UTR Audit */}
      {isAdmin && (
        <div className="bg-tm-surface border border-tm-border rounded-2xl p-5 space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-tm-border pb-3">
            <div>
              <h4 className="text-sm font-black text-tm-text flex items-center gap-2">
                <Receipt className="w-4 h-4 text-tm-accent" />
                <span>
                  {language === 'hi'
                    ? '4. सत्यापित भुगतान व UTR खाता बही (Payments Ledger)'
                    : '4. Candidate Payment Transactions Ledger'}
                </span>
              </h4>
              <p className="text-xs text-tm-text-muted mt-0.5 tabular-nums">
                {language === 'hi'
                  ? `कुल आय: ₹${ledgerStats.totalRevenue} · सत्यापित: ${ledgerStats.verifiedCount} · लंबित: ${ledgerStats.pendingCount}`
                  : `Total Revenue: ₹${ledgerStats.totalRevenue} · Authenticated: ${ledgerStats.verifiedCount} · Pending: ${ledgerStats.pendingCount}`}
              </p>
            </div>

            <div className="relative w-full sm:w-72">
              <Search className="w-4 h-4 text-tm-text-muted absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="search"
                value={txnSearch}
                onChange={(e) => setTxnSearch(e.target.value)}
                placeholder={language === 'hi' ? 'UTR, नाम या ईमेल खोजें...' : 'Search UTR, name, email...'}
                className="w-full bg-tm-bg border border-tm-border rounded-xl pl-9 pr-3 py-2 text-xs text-tm-text focus:outline-none focus:border-tm-accent"
              />
            </div>
          </div>

          {isLoadingPayments ? (
            <div className="py-6 text-center text-xs text-tm-text-muted">
              {language === 'hi' ? 'भुगतान रिकॉर्ड लोड हो रहे हैं...' : 'Loading transactions...'}
            </div>
          ) : filteredPayments.length === 0 ? (
            <div className="py-8 text-center text-xs text-tm-text-muted">
              {language === 'hi'
                ? 'अभी तक कोई भुगतान ट्रांजैक्शन दर्ज नहीं है।'
                : 'No payment transactions found matching your filter.'}
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse text-xs">
                <thead>
                  <tr className="border-b border-tm-border text-[11px] font-bold text-tm-text-muted uppercase">
                    <th className="py-2.5 pr-3">Candidate</th>
                    <th className="py-2.5 pr-3">UTR / Reference</th>
                    <th className="py-2.5 pr-3">Method &amp; Target</th>
                    <th className="py-2.5 pr-3 text-right">Amount</th>
                    <th className="py-2.5 pr-3">Status</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-tm-border/60">
                  {filteredPayments.slice(0, 50).map((pay) => (
                    <tr key={pay.id} className="hover:bg-tm-bg/60">
                      <td className="py-2.5 pr-3">
                        <div className="font-bold text-tm-text">{pay.userName || 'Candidate'}</div>
                        <div className="text-[11px] text-tm-text-muted">{pay.userEmail || pay.userId}</div>
                      </td>
                      <td className="py-2.5 pr-3 font-mono font-bold text-tm-text">
                        {pay.transactionId}
                        <div className="text-[10px] text-tm-text-muted font-sans font-normal tabular-nums">
                          {new Date(pay.verifiedAt || pay.createdAt).toLocaleString()}
                        </div>
                      </td>
                      <td className="py-2.5 pr-3 text-[11px] text-tm-text-soft">
                        <span className="font-bold text-tm-text uppercase">
                          {pay.paymentMethod === 'upi' ? 'UPI QR' : 'Bank/IMPS'}
                        </span>
                        <div className="font-mono text-[10px] text-tm-text-muted truncate max-w-[190px]">
                          {pay.paymentMethod === 'upi' ? pay.upiId : `${pay.bankAccount} (${pay.ifsc})`}
                        </div>
                      </td>
                      <td className="py-2.5 pr-3 text-right font-black text-tm-accent tabular-nums">
                        ₹{pay.amount}
                      </td>
                      <td className="py-2.5 pr-3 w-40">
                        <SelectDropdown
                          compact
                          value={pay.status}
                          disabled={updatingPaymentId === pay.id}
                          options={[
                            { value: 'authenticated', label: 'Authenticated', dotClass: 'bg-emerald-500' },
                            { value: 'pending', label: 'Pending', dotClass: 'bg-amber-500' },
                            { value: 'failed', label: 'Failed', dotClass: 'bg-red-500' },
                          ]}
                          onChange={(nextStatus) =>
                            void handleUpdatePaymentStatus(
                              pay.id,
                              nextStatus as 'authenticated' | 'pending' | 'failed'
                            )
                          }
                        />
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}

      {/* Restore Defaults In-App Confirmation Modal */}
      {showResetConfirm && (
        <div className="fixed inset-0 z-50 bg-black/75 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-tm-surface border border-tm-border rounded-2xl max-w-md w-full p-5 space-y-4 shadow-2xl">
            <h4 className="text-base font-black text-tm-text flex items-center gap-2">
              <CheckCircle2 className="w-5 h-5 text-amber-500" />
              <span>
                {language === 'hi'
                  ? 'डिफ़ॉल्ट भुगतान सेटिंग्स बहाल करें?'
                  : 'Restore Default Payment Settings?'}
              </span>
            </h4>
            <p className="text-xs text-tm-text-soft leading-relaxed">
              {language === 'hi'
                ? 'क्या आप UPI ID, बैंक खाता और सभी प्लान कीमतों को मूल डिफ़ॉल्ट मानों पर वापस सेट करना चाहते हैं?'
                : 'This will reset the UPI ID, bank account, IFSC, and pricing plans back to the original factory values and publish immediately.'}
            </p>
            <div className="flex items-center justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setShowResetConfirm(false)}
                className="px-4 py-2 rounded-xl bg-tm-bg border border-tm-border text-xs font-bold text-tm-text"
              >
                {language === 'hi' ? 'रद्द करें' : 'Cancel'}
              </button>
              <button
                type="button"
                onClick={() => void handleRestoreDefaults()}
                className="px-4 py-2 rounded-xl bg-tm-accent text-tm-accent-fg text-xs font-black"
              >
                {language === 'hi' ? 'हाँ, बहाल करें' : 'Yes, Restore Defaults'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

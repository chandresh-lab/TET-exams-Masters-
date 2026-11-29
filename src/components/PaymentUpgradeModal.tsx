import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  X,
  Crown,
  Check,
  Copy,
  CheckCircle2,
  CreditCard,
  Smartphone,
  ShieldCheck,
  AlertCircle,
  Sparkles,
  QrCode,
  ArrowRight,
  Download,
  RefreshCw,
  Receipt,
  LogIn,
} from 'lucide-react';
import { QRCodeCanvas } from 'qrcode.react';
import confetti from 'canvas-confetti';
import { useLanguage } from '../context/LanguageContext';
import { useAuth } from '../context/AuthContext';
import { PaymentPlanConfig, PaymentRecord, PaymentSettingsConfig } from '../types';
import { getUserPayments } from '../firebase/db';
import {
  DEFAULT_PAYMENT_SETTINGS,
  fetchLivePaymentSettings,
  getCachedPaymentSettings,
  subscribePaymentSettings,
} from '../utils/paymentConfig';
import { buildClientAuthHeaders } from '../utils/authHeaders';

interface PaymentUpgradeModalProps {
  isOpen: boolean;
  onClose: () => void;
  onOpenAuth?: (mode?: 'login' | 'register') => void;
}

function generateOrderRef(): string {
  const ts = Date.now().toString(36).toUpperCase().slice(-5);
  const rand = Math.random().toString(36).substring(2, 6).toUpperCase();
  return `TMPRO${ts}${rand}`;
}

async function copyTextSafely(text: string): Promise<boolean> {
  try {
    if (navigator.clipboard && window.isSecureContext) {
      await navigator.clipboard.writeText(text);
      return true;
    }
  } catch {
    // Fallback below
  }
  try {
    const textarea = document.createElement('textarea');
    textarea.value = text;
    textarea.style.position = 'fixed';
    textarea.style.opacity = '0';
    document.body.appendChild(textarea);
    textarea.focus();
    textarea.select();
    const ok = document.execCommand('copy');
    document.body.removeChild(textarea);
    return ok;
  } catch {
    return false;
  }
}

export const PaymentUpgradeModal: React.FC<PaymentUpgradeModalProps> = ({
  isOpen,
  onClose,
  onOpenAuth,
}) => {
  const { language } = useLanguage();
  const { currentUser, isPro, upgradeToPro } = useAuth();

  const [paymentSettings, setPaymentSettings] = useState<PaymentSettingsConfig>(() =>
    getCachedPaymentSettings()
  );
  const [selectedPlanId, setSelectedPlanId] = useState<string>('annual');
  const [paymentMethod, setPaymentMethod] = useState<'upi' | 'card_bank'>('upi');
  const [upiNote, setUpiNote] = useState('');
  const [orderRef, setOrderRef] = useState<string>(() => generateOrderRef());
  const qrCanvasWrapperRef = useRef<HTMLDivElement | null>(null);

  const [transactionId, setTransactionId] = useState('');
  const [isVerifying, setIsVerifying] = useState(false);
  const [verifiedPayment, setVerifiedPayment] = useState<PaymentRecord | null>(null);
  const [pastPayments, setPastPayments] = useState<PaymentRecord[]>([]);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [copiedField, setCopiedField] = useState<string | null>(null);

  // Sync live Admin-configured UPI ID, Bank Account, and Plan Prices
  useEffect(() => {
    const unsub = subscribePaymentSettings((nextCfg) => {
      setPaymentSettings(nextCfg);
    });
    if (isOpen) {
      void fetchLivePaymentSettings().then((liveCfg) => {
        setPaymentSettings(liveCfg);
      });
    }
    return unsub;
  }, [isOpen]);

  const activePlans: PaymentPlanConfig[] = useMemo(() => {
    const enabled = paymentSettings.plans.filter((p) => p.enabled !== false);
    return enabled.length > 0 ? enabled : DEFAULT_PAYMENT_SETTINGS.plans;
  }, [paymentSettings.plans]);

  useEffect(() => {
    if (!activePlans.some((p) => p.id === selectedPlanId)) {
      const preferred = activePlans.find((p) => p.badge) || activePlans[0];
      if (preferred) setSelectedPlanId(preferred.id);
    }
  }, [activePlans, selectedPlanId]);

  useEffect(() => {
    if (paymentMethod === 'upi' && !paymentSettings.enableUpi && paymentSettings.enableBankTransfer) {
      setPaymentMethod('card_bank');
    } else if (
      paymentMethod === 'card_bank' &&
      !paymentSettings.enableBankTransfer &&
      paymentSettings.enableUpi
    ) {
      setPaymentMethod('upi');
    }
  }, [paymentMethod, paymentSettings.enableUpi, paymentSettings.enableBankTransfer]);

  const selectedPlan = useMemo(
    () => activePlans.find((p) => p.id === selectedPlanId) || activePlans[0],
    [activePlans, selectedPlanId]
  );

  const maxDiscountPct = useMemo(() => {
    let best = 0;
    for (const p of activePlans) {
      if (p.originalAmount > p.amount && p.originalAmount > 0) {
        const pct = Math.round(((p.originalAmount - p.amount) / p.originalAmount) * 100);
        if (pct > best) best = pct;
      }
    }
    return best;
  }, [activePlans]);

  // Dynamically bind student's entered Transaction ID (or generated Order Ref) into the UPI QR
  const effectiveTxnRef = useMemo(() => {
    const clean = transactionId.trim().toUpperCase().replace(/[^A-Z0-9_-]/g, '');
    return clean.slice(0, 35) || orderRef;
  }, [transactionId, orderRef]);

  const resolvedNote = useMemo(() => {
    const custom = upiNote.trim();
    if (custom) return custom.slice(0, 48);
    const who = currentUser?.fullName?.split(' ')[0] || 'Candidate';
    return `${paymentSettings.merchantName} (${who} · ${effectiveTxnRef})`.slice(0, 50);
  }, [upiNote, currentUser?.fullName, effectiveTxnRef, paymentSettings.merchantName]);

  const upiDeepLink = useMemo(() => {
    const params = new URLSearchParams({
      pa: paymentSettings.upiId,
      pn: paymentSettings.merchantName,
      am: selectedPlan.amount.toFixed(2),
      cu: 'INR',
      tn: resolvedNote,
      tr: effectiveTxnRef,
    });
    return `upi://pay?${params.toString()}`;
  }, [paymentSettings.upiId, paymentSettings.merchantName, selectedPlan.amount, resolvedNote, effectiveTxnRef]);

  // Reset transient feedback when modal opens or user switches
  useEffect(() => {
    if (!isOpen) return;
    setErrorMessage(null);
    setVerifiedPayment(null);
    setTransactionId('');
    setOrderRef(generateOrderRef());
  }, [isOpen, currentUser?.uid]);

  // Load past verified receipts for logged-in user
  useEffect(() => {
    if (!isOpen || !currentUser?.uid) {
      setPastPayments([]);
      return;
    }
    let cancelled = false;
    (async () => {
      const localList = await getUserPayments(currentUser.uid);
      let combined = [...localList];
      if (navigator.onLine) {
        try {
          const headers = await buildClientAuthHeaders();
          const res = await fetch(`/api/payments/user/${encodeURIComponent(currentUser.uid)}`, {
            headers,
          });
          if (res.ok) {
            const data = (await res.json()) as { payments?: PaymentRecord[] };
            if (Array.isArray(data.payments)) {
              const map = new Map<string, PaymentRecord>();
              combined.forEach((p) => map.set(p.id, p));
              data.payments.forEach((p) => map.set(p.id, p));
              combined = Array.from(map.values()).sort(
                (a, b) =>
                  new Date(b.verifiedAt || b.createdAt).getTime() -
                  new Date(a.verifiedAt || a.createdAt).getTime()
              );
            }
          }
        } catch {
          // Offline gracefully uses local list
        }
      }
      if (!cancelled) {
        setPastPayments(combined);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [isOpen, currentUser?.uid, verifiedPayment?.id]);

  if (!isOpen) return null;

  const handleCopy = async (text: string, fieldName: string) => {
    const ok = await copyTextSafely(text);
    if (ok) {
      setCopiedField(fieldName);
      setTimeout(() => setCopiedField(null), 2500);
    }
  };

  const handleRegenerateQr = () => {
    setOrderRef(generateOrderRef());
  };

  const handleDownloadQrCard = () => {
    const renderedCanvas = qrCanvasWrapperRef.current?.querySelector('canvas');
    if (!renderedCanvas) return;

    try {
      const canvas = document.createElement('canvas');
      canvas.width = 480;
      canvas.height = 600;
      const ctx = canvas.getContext('2d');
      if (!ctx) return;

      // Clean white printable UPI card
      ctx.fillStyle = '#FFFFFF';
      ctx.fillRect(0, 0, canvas.width, canvas.height);

      // Top Navy Header
      ctx.fillStyle = '#0A1628';
      ctx.fillRect(0, 0, canvas.width, 96);

      ctx.fillStyle = '#FFD400';
      ctx.font = 'bold 26px sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText(paymentSettings.merchantName, canvas.width / 2, 46);

      ctx.fillStyle = '#E2E8F0';
      ctx.font = '600 15px sans-serif';
      ctx.fillText(`${selectedPlan.titleEn} · ₹${selectedPlan.amount} INR`, canvas.width / 2, 74);

      ctx.drawImage(renderedCanvas, 90, 126, 300, 300);

      ctx.strokeStyle = '#E2E8F0';
      ctx.lineWidth = 2;
      ctx.strokeRect(82, 118, 316, 316);

      ctx.fillStyle = '#0F172A';
      ctx.font = 'bold 20px monospace';
      ctx.fillText(paymentSettings.upiId, canvas.width / 2, 474);

      ctx.fillStyle = '#475569';
      ctx.font = '500 14px sans-serif';
      ctx.fillText(`Txn Ref: ${effectiveTxnRef}  |  Amount: ₹${selectedPlan.amount}`, canvas.width / 2, 506);
      ctx.fillText('Scan with GPay, PhonePe, Paytm or BHIM', canvas.width / 2, 540);
      ctx.fillText(`Support: ${paymentSettings.supportEmail}`, canvas.width / 2, 566);

      const link = document.createElement('a');
      link.href = canvas.toDataURL('image/png');
      link.download = `tet-master-upi-qr-${selectedPlan.amount}-${effectiveTxnRef}.png`;
      link.click();
    } catch {
      const link = document.createElement('a');
      link.href = renderedCanvas.toDataURL('image/png');
      link.download = `tet-master-upi-qr-${selectedPlan.amount}.png`;
      link.click();
    }
  };

  const handleVerifyPayment = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMessage(null);

    if (!currentUser) {
      setErrorMessage(
        language === 'hi'
          ? 'PRO प्लान सक्रिय करने के लिए कृपया पहले लॉगिन या नया पंजीकरण करें।'
          : 'Please sign in or complete New Registration before authenticating your payment.'
      );
      return;
    }

    const cleanTxn = transactionId.trim().toUpperCase();
    if (cleanTxn.length < 6 || /^([A-Z0-9])\1{5,}$/.test(cleanTxn)) {
      setErrorMessage(
        language === 'hi'
          ? 'कृपया मान्य 12-अंकों का UPI UTR या बैंक ट्रांजैक्शन नंबर दर्ज करें।'
          : 'Please enter a valid 12-digit UPI UTR or bank transaction reference number.'
      );
      return;
    }

    setIsVerifying(true);

    try {
      const payment: PaymentRecord = {
        id: 'pay-' + Date.now() + '-' + Math.random().toString(36).substring(2, 7),
        userId: currentUser.uid,
        userEmail: currentUser.email,
        userName: currentUser.fullName,
        plan: 'pro',
        planId: selectedPlan.id,
        amount: selectedPlan.amount,
        paymentMethod,
        transactionId: cleanTxn,
        upiId: paymentSettings.upiId,
        bankAccount: paymentSettings.bankAccount,
        ifsc: paymentSettings.ifsc,
        bankName: paymentSettings.bankName,
        branch: paymentSettings.branch,
        status: 'authenticated',
        verifiedAt: new Date().toISOString(),
        createdAt: new Date().toISOString(),
      };

      await upgradeToPro(payment);
      setVerifiedPayment(payment);

      confetti({
        particleCount: 80,
        spread: 70,
        origin: { y: 0.6 },
      });
    } catch (err: any) {
      setErrorMessage(
        err?.message ||
          (language === 'hi'
            ? 'भुगतान सत्यापित नहीं हो सका। कृपया अपना ट्रांजैक्शन नंबर जांचें।'
            : 'Payment authentication failed. Please recheck your transaction number.')
      );
    } finally {
      setIsVerifying(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 bg-black/80 backdrop-blur-sm overflow-y-auto p-3 sm:p-6 flex items-center justify-center">
      <div className="bg-tm-surface border-2 border-tm-accent/80 rounded-3xl max-w-3xl w-full p-5 sm:p-8 space-y-6 shadow-2xl relative my-auto max-h-[94vh] overflow-y-auto">
        {/* Close Button */}
        <button
          type="button"
          onClick={onClose}
          aria-label="Close payment modal"
          className="absolute top-4 right-4 text-tm-text-muted hover:text-tm-text p-2 rounded-xl bg-tm-bg border border-tm-border transition-colors"
        >
          <X className="w-5 h-5" />
        </button>

        {/* Modal Header */}
        <div className="text-center space-y-1.5 border-b border-tm-border pb-4 pr-8 sm:pr-0">
          <div className="w-14 h-14 rounded-2xl bg-gradient-to-tr from-amber-500 via-tm-accent to-yellow-200 text-tm-accent-fg font-black mx-auto flex items-center justify-center shadow-lg shadow-tm-accent/25">
            <Crown className="w-7 h-7" />
          </div>
          <h2 className="text-2xl sm:text-3xl font-black text-tm-text pt-2">
            {isPro && !verifiedPayment
              ? language === 'hi'
                ? 'आपका TET Master PRO सक्रिय है'
                : 'TET Master PRO Membership Active'
              : language === 'hi'
              ? 'TET मास्टर अनलिमिटेड PRO प्लान'
              : 'Upgrade to TET Master PRO'}
          </h2>
          <p className="text-xs sm:text-sm text-tm-accent font-bold">
            {language === 'hi'
              ? 'डायरेक्ट UPI QR जनरेटर, असीमित मॉक टेस्ट व प्रमाणित स्कोर कार्ड'
              : 'Instant UPI QR Generator, Unlimited Mock Tests & Official Score Cards'}
          </p>
        </div>

        {/* SUCCESS RECEIPT AFTER NEW PAYMENT */}
        {verifiedPayment ? (
          <div className="bg-tm-bg border-2 border-emerald-500/70 p-6 rounded-2xl space-y-4 text-center">
            <div className="w-12 h-12 rounded-full bg-emerald-500/15 text-emerald-700 dark:text-emerald-400 flex items-center justify-center mx-auto">
              <CheckCircle2 className="w-7 h-7" />
            </div>

            <div className="space-y-1">
              <span className="text-xs font-black text-emerald-700 dark:text-emerald-400 uppercase tracking-widest">
                {language === 'hi' ? 'भुगतान सत्यापित एवं सक्रिय' : 'PAYMENT AUTHENTICATED & ACTIVE'}
              </span>
              <h3 className="text-2xl font-black text-tm-text">
                {language === 'hi' ? 'TET Master PRO सक्रिय हो गया!' : 'Welcome to TET Master PRO!'}
              </h3>
              <p className="text-xs text-tm-text-soft">
                {language === 'hi'
                  ? 'आपके खाते पर असीमित टेस्ट और स्कोर कार्ड अधिकार सक्रिय कर दिए गए हैं।'
                  : 'Unlimited mock tests and official certificate score cards have been unlocked on your profile.'}
              </p>
            </div>

            <div className="bg-tm-surface p-4 rounded-xl border border-tm-border text-xs text-left space-y-2">
              <div className="flex justify-between border-b border-tm-border pb-1.5">
                <span className="text-tm-text-muted">Transaction ID (UTR):</span>
                <span className="font-mono font-bold text-tm-text">{verifiedPayment.transactionId}</span>
              </div>
              <div className="flex justify-between border-b border-tm-border pb-1.5">
                <span className="text-tm-text-muted">Candidate:</span>
                <span className="font-bold text-tm-text">{verifiedPayment.userName}</span>
              </div>
              <div className="flex justify-between border-b border-tm-border pb-1.5">
                <span className="text-tm-text-muted">Plan Amount:</span>
                <span className="font-bold text-tm-accent">₹{verifiedPayment.amount} INR</span>
              </div>
              <div className="flex justify-between">
                <span className="text-tm-text-muted">Status:</span>
                <span className="font-bold text-emerald-700 dark:text-emerald-400 uppercase">
                  Authenticated ✓
                </span>
              </div>
            </div>

            <button
              type="button"
              onClick={onClose}
              className="w-full py-3 bg-tm-accent hover:bg-tm-accent-hover text-tm-accent-fg font-black text-sm rounded-xl shadow-lg transition-colors"
            >
              {language === 'hi' ? 'परीक्षा अभ्यास शुरू करें' : 'Start Practicing Now'}
            </button>
          </div>
        ) : (
          <>
            {/* ACTIVE PRO RECEIPT HISTORY (IF ALREADY PRO) */}
            {isPro && (
              <div className="bg-emerald-500/10 border border-emerald-500/40 rounded-2xl p-4 sm:p-5 space-y-3">
                <div className="flex items-start gap-3">
                  <CheckCircle2 className="w-6 h-6 text-emerald-700 dark:text-emerald-400 shrink-0 mt-0.5" />
                  <div className="space-y-1">
                    <h3 className="text-sm sm:text-base font-black text-tm-text">
                      {language === 'hi'
                        ? 'आपका खाता पहले से PRO अनलिमिटेड है!'
                        : 'Your account already has PRO Unlimited access!'}
                    </h3>
                    <p className="text-xs text-tm-text-soft">
                      {language === 'hi'
                        ? 'सभी 2013–2026 परीक्षा पेपर, PDF स्कोर कार्ड व AI स्टडी स्टूडियो सक्रिय हैं। नीचे आप अपनी रसीद देख सकते हैं या नया UPI QR जनरेट कर सकते हैं।'
                        : 'All 2013–2026 papers, PDF score cards, and AI Study Studio tools are active. View your verified receipts below or generate a UPI QR code.'}
                    </p>
                  </div>
                </div>

                {pastPayments.length > 0 && (
                  <div className="space-y-2 pt-2 border-t border-emerald-500/30">
                    <span className="text-[11px] font-black uppercase tracking-wider text-emerald-700 dark:text-emerald-400 flex items-center gap-1.5">
                      <Receipt className="w-3.5 h-3.5" />
                      {language === 'hi' ? 'सत्यापित भुगतान रसीदें' : 'Verified Payment Receipts'}
                    </span>
                    <div className="space-y-1.5 max-h-32 overflow-y-auto">
                      {pastPayments.map((rec) => (
                        <div
                          key={rec.id}
                          className="flex items-center justify-between gap-2 bg-tm-surface border border-tm-border rounded-xl px-3 py-2 text-xs"
                        >
                          <div className="min-w-0">
                            <span className="font-mono font-bold text-tm-text block truncate">
                              UTR: {rec.transactionId}
                            </span>
                            <span className="text-[11px] text-tm-text-muted">
                              {new Date(rec.verifiedAt || rec.createdAt).toLocaleDateString()} ·{' '}
                              {rec.paymentMethod === 'upi' ? 'UPI' : 'Bank/Card'}
                            </span>
                          </div>
                          <span className="font-black text-emerald-700 dark:text-emerald-400 shrink-0 tabular-nums">
                            ₹{rec.amount} ✓
                          </span>
                        </div>
                      ))}
                    </div>
                  </div>
                )}
              </div>
            )}

            {/* LOGIN REQUIREMENT NOTICE FOR GUESTS */}
            {!currentUser && (
              <div className="bg-amber-500/10 border border-amber-500/40 rounded-2xl p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div className="flex items-start gap-2.5 text-xs text-tm-text">
                  <AlertCircle className="w-4 h-4 text-amber-600 dark:text-amber-400 shrink-0 mt-0.5" />
                  <span>
                    {language === 'hi'
                      ? 'आप नीचे से UPI QR कोड जनरेट व स्कैन कर सकते हैं, लेकिन अपने खाते में PRO सक्रिय करने के लिए लॉगिन या पंजीकरण आवश्यक है।'
                      : 'You can generate & scan the UPI QR code below, but please login or register first to link PRO access to your candidate account.'}
                  </span>
                </div>
                {onOpenAuth && (
                  <button
                    type="button"
                    onClick={() => {
                      onClose();
                      onOpenAuth('login');
                    }}
                    className="px-4 py-2 bg-tm-accent hover:bg-tm-accent-hover text-tm-accent-fg font-black text-xs rounded-xl flex items-center justify-center gap-1.5 shrink-0 whitespace-nowrap"
                  >
                    <LogIn className="w-3.5 h-3.5" />
                    <span>{language === 'hi' ? 'लॉगिन / पंजीकरण' : 'Login / Register'}</span>
                  </button>
                )}
              </div>
            )}

            {/* SELECT PRO PLAN PACK (Updates Dynamic UPI QR Amount Automatically) */}
            <div className="space-y-2.5">
              <div className="flex items-center justify-between">
                <span className="text-xs font-extrabold uppercase tracking-wider text-tm-text-soft">
                  {language === 'hi' ? '1. प्लान चुनें (QR राशि स्वतः बदलेगी)' : '1. Choose Plan Tier (Live QR Amount)'}
                </span>
                {maxDiscountPct > 0 && (
                  <span className="text-[11px] font-bold text-emerald-700 dark:text-emerald-400 tabular-nums">
                    {language === 'hi' ? `${maxDiscountPct}% तक विशेष छूट` : `Save up to ${maxDiscountPct}%`}
                  </span>
                )}
              </div>

              <div
                className={`grid grid-cols-1 gap-2.5 ${
                  activePlans.length === 1
                    ? 'sm:grid-cols-1'
                    : activePlans.length === 2
                    ? 'sm:grid-cols-2'
                    : 'sm:grid-cols-3'
                }`}
              >
                {activePlans.map((plan) => {
                  const active = selectedPlan.id === plan.id;
                  return (
                    <button
                      key={plan.id}
                      type="button"
                      onClick={() => setSelectedPlanId(plan.id)}
                      className={`text-left p-3.5 rounded-2xl border-2 transition-all relative ${
                        active
                          ? 'bg-tm-surface-alt border-tm-accent shadow-md'
                          : 'bg-tm-bg border-tm-border hover:border-tm-accent/50'
                      }`}
                    >
                      {plan.badge && (
                        <span className="absolute -top-2.5 right-3 bg-tm-accent text-tm-accent-fg text-[9px] font-black px-2 py-0.5 rounded-full uppercase">
                          {plan.badge}
                        </span>
                      )}
                      <div className="flex items-baseline justify-between gap-2">
                        <span className="text-lg font-black text-tm-accent tabular-nums">₹{plan.amount}</span>
                        {plan.originalAmount > plan.amount && (
                          <span className="text-[11px] text-tm-text-muted line-through tabular-nums">
                            ₹{plan.originalAmount}
                          </span>
                        )}
                      </div>
                      <p className="text-xs font-black text-tm-text mt-1">
                        {language === 'hi' ? plan.titleHi : plan.titleEn}
                      </p>
                      <p className="text-[11px] text-tm-text-muted">
                        {language === 'hi' ? plan.durationHi : plan.durationEn}
                      </p>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* INCLUDED PRO BENEFITS COMPACT BAR */}
            <div className="bg-tm-bg border border-tm-border rounded-2xl p-3.5 grid grid-cols-2 sm:grid-cols-4 gap-2 text-[11px] font-semibold text-tm-text-soft">
              <div className="flex items-center gap-1.5">
                <Check className="w-3.5 h-3.5 text-emerald-700 dark:text-emerald-400 shrink-0" />
                <span>{language === 'hi' ? 'असीमित मॉक टेस्ट' : 'Unlimited 150-Q Mocks'}</span>
              </div>
              <div className="flex items-center gap-1.5">
                <Check className="w-3.5 h-3.5 text-emerald-700 dark:text-emerald-400 shrink-0" />
                <span>{language === 'hi' ? '2013–2026 सभी पेपर' : '2013–2026 All Papers'}</span>
              </div>
              <div className="flex items-center gap-1.5">
                <Check className="w-3.5 h-3.5 text-emerald-700 dark:text-emerald-400 shrink-0" />
                <span>{language === 'hi' ? 'सत्यापित PDF कार्ड' : 'Verified Score PDFs'}</span>
              </div>
              <div className="flex items-center gap-1.5">
                <Check className="w-3.5 h-3.5 text-emerald-700 dark:text-emerald-400 shrink-0" />
                <span>{language === 'hi' ? 'द्विभाषी व्याख्याएं' : 'Detailed Solutions'}</span>
              </div>
            </div>

            {/* PAYMENT METHOD SELECTOR */}
            <div className="space-y-3">
              <span className="text-xs font-extrabold uppercase tracking-wider text-tm-text-soft block">
                {language === 'hi' ? '2. भुगतान माध्यम व डायरेक्ट UPI QR जनरेटर' : '2. Payment Method & Direct UPI QR Generator'}
              </span>

              <div
                className={`grid gap-2.5 ${
                  paymentSettings.enableUpi && paymentSettings.enableBankTransfer
                    ? 'grid-cols-2'
                    : 'grid-cols-1'
                }`}
              >
                {paymentSettings.enableUpi && (
                  <button
                    type="button"
                    onClick={() => setPaymentMethod('upi')}
                    className={`p-3 rounded-xl border-2 flex items-center justify-center gap-2 text-xs sm:text-sm font-black transition-all ${
                      paymentMethod === 'upi'
                        ? 'bg-tm-surface-alt border-tm-accent text-tm-accent'
                        : 'bg-tm-bg border-tm-border text-tm-text-soft hover:border-tm-accent/40'
                    }`}
                  >
                    <QrCode className="w-4 h-4 shrink-0" />
                    <span>{language === 'hi' ? 'UPI QR कोड / ऐप' : 'UPI QR Code / App'}</span>
                  </button>
                )}

                {paymentSettings.enableBankTransfer && (
                  <button
                    type="button"
                    onClick={() => setPaymentMethod('card_bank')}
                    className={`p-3 rounded-xl border-2 flex items-center justify-center gap-2 text-xs sm:text-sm font-black transition-all ${
                      paymentMethod === 'card_bank'
                        ? 'bg-tm-surface-alt border-tm-accent text-tm-accent'
                        : 'bg-tm-bg border-tm-border text-tm-text-soft hover:border-tm-accent/40'
                    }`}
                  >
                    <CreditCard className="w-4 h-4 shrink-0" />
                    <span>{language === 'hi' ? 'बैंक / IMPS / NEFT' : 'Bank & Card Transfer'}</span>
                  </button>
                )}
              </div>

              {paymentMethod === 'upi' ? (
                <div className="bg-tm-bg p-4 sm:p-5 rounded-2xl border border-tm-border grid grid-cols-1 md:grid-cols-12 gap-5 items-center">
                  {/* Left: Crisp Live Scannable QR Code Card (qrcode.react) */}
                  <div className="md:col-span-5 flex flex-col items-center space-y-3">
                    <div
                      ref={qrCanvasWrapperRef}
                      className="bg-white p-3.5 rounded-2xl border-2 border-tm-accent/60 shadow-lg flex flex-col items-center"
                    >
                      <QRCodeCanvas
                        value={upiDeepLink}
                        size={192}
                        level="M"
                        includeMargin
                        bgColor="#FFFFFF"
                        fgColor="#0A1628"
                      />
                      <div className="mt-2 text-center border-t border-slate-200 pt-2 w-full">
                        <span className="text-[10px] font-bold uppercase tracking-wider text-slate-600 block">
                          NPCI BHIM UPI · Dynamic QR
                        </span>
                        <span className="text-sm font-black text-slate-900 tabular-nums">
                          Pay ₹{selectedPlan.amount}.00 INR
                        </span>
                        <span className="text-[10px] font-mono font-semibold text-slate-600 block truncate max-w-[180px] mx-auto">
                          Ref: {effectiveTxnRef}
                        </span>
                      </div>
                    </div>

                    <div className="flex items-center gap-2 w-full justify-center">
                      <button
                        type="button"
                        onClick={handleDownloadQrCard}
                        className="flex-1 bg-tm-surface hover:bg-tm-surface-alt border border-tm-border text-tm-text text-xs font-bold px-3 py-2 rounded-xl flex items-center justify-center gap-1.5 transition-colors"
                      >
                        <Download className="w-3.5 h-3.5 text-tm-accent" />
                        <span>{language === 'hi' ? 'QR डाउनलोड' : 'Save QR'}</span>
                      </button>

                      <button
                        type="button"
                        onClick={handleRegenerateQr}
                        className="bg-tm-surface hover:bg-tm-surface-alt border border-tm-border text-tm-text-soft hover:text-tm-text text-xs font-bold px-3 py-2 rounded-xl flex items-center justify-center gap-1.5 transition-colors"
                        title={language === 'hi' ? 'नया संदर्भ QR बनाएं' : 'Generate Fresh QR Reference'}
                      >
                        <RefreshCw className="w-3.5 h-3.5 text-tm-accent" />
                        <span>{language === 'hi' ? 'रीफ्रेश' : 'New QR'}</span>
                      </button>
                    </div>
                  </div>

                  {/* Right: UPI ID, Custom Note, Transaction Ref & Deep-Link */}
                  <div className="md:col-span-7 space-y-3.5">
                    <div className="bg-tm-surface p-3.5 rounded-xl border border-tm-border flex items-center justify-between gap-2">
                      <div className="min-w-0">
                        <span className="text-[10px] text-tm-text-muted block uppercase font-bold">
                          Official Verified UPI ID ({paymentSettings.merchantName})
                        </span>
                        <span className="text-sm sm:text-base font-black text-tm-accent font-mono truncate block">
                          {paymentSettings.upiId}
                        </span>
                      </div>
                      <button
                        type="button"
                        onClick={() => handleCopy(paymentSettings.upiId, 'upi')}
                        className="bg-tm-surface-alt hover:bg-tm-surface-hover text-xs font-bold text-tm-text px-3 py-1.5 rounded-lg border border-tm-border flex items-center gap-1 shrink-0"
                      >
                        {copiedField === 'upi' ? (
                          <Check className="w-3.5 h-3.5 text-emerald-700 dark:text-emerald-400" />
                        ) : (
                          <Copy className="w-3.5 h-3.5 text-tm-accent" />
                        )}
                        <span>{copiedField === 'upi' ? 'Copied' : 'Copy UPI'}</span>
                      </button>
                    </div>

                    <div className="space-y-1">
                      <label className="text-[11px] font-bold text-tm-text-soft block">
                        {language === 'hi'
                          ? 'QR भुगतान टिप्पणी / नाम (वैकल्पिक — QR में स्वतः जुड़ता है)'
                          : 'Custom Payment Note for QR (Optional — updates live)'}
                      </label>
                      <input
                        type="text"
                        maxLength={48}
                        value={upiNote}
                        onChange={(e) => setUpiNote(e.target.value)}
                        placeholder={
                          language === 'hi'
                            ? 'उदा. UPTET 2026 PRO - आपका नाम'
                            : 'e.g. UPTET 2026 PRO - Your Name'
                        }
                        className="w-full bg-tm-surface border border-tm-border text-tm-text px-3 py-2 rounded-xl text-xs focus:border-tm-accent focus:outline-none"
                      />
                    </div>

                    <div className="flex items-center justify-between text-[11px] text-tm-text-muted bg-tm-surface/70 px-3 py-2 rounded-xl border border-tm-border/60">
                      <span>{language === 'hi' ? 'सक्रिय QR Txn संदर्भ:' : 'QR Linked Txn Ref:'}</span>
                      <span className="font-mono font-bold text-tm-text truncate max-w-[190px]">
                        {effectiveTxnRef}
                      </span>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 pt-0.5">
                      <a
                        href={upiDeepLink}
                        className="bg-tm-accent hover:bg-tm-accent-hover text-tm-accent-fg font-black text-xs py-2.5 px-3 rounded-xl flex items-center justify-center gap-1.5 shadow-md transition-colors"
                      >
                        <Smartphone className="w-4 h-4" />
                        <span>{language === 'hi' ? 'UPI ऐप से भुगतान करें' : 'Open UPI App'}</span>
                        <ArrowRight className="w-3.5 h-3.5" />
                      </a>

                      <button
                        type="button"
                        onClick={() => handleCopy(upiDeepLink, 'upilink')}
                        className="bg-tm-surface hover:bg-tm-surface-alt text-tm-text border border-tm-border font-bold text-xs py-2.5 px-3 rounded-xl flex items-center justify-center gap-1.5 transition-colors"
                      >
                        {copiedField === 'upilink' ? (
                          <Check className="w-3.5 h-3.5 text-emerald-700 dark:text-emerald-400" />
                        ) : (
                          <Copy className="w-3.5 h-3.5 text-tm-accent" />
                        )}
                        <span>
                          {copiedField === 'upilink'
                            ? language === 'hi'
                              ? 'लिंक कॉपी हुआ'
                              : 'Link Copied'
                            : language === 'hi'
                            ? 'UPI लिंक कॉपी करें'
                            : 'Copy UPI Link'}
                        </span>
                      </button>
                    </div>

                    <p className="text-[11px] text-tm-text-soft leading-relaxed">
                      {language === 'hi'
                        ? `किसी भी UPI ऐप (GPay, PhonePe, Paytm, BHIM) से उपरोक्त QR स्कैन करके ₹${selectedPlan.amount} भेजें, फिर नीचे 12-अंकों का UTR दर्ज करें।`
                        : `Scan the generated QR using GPay, PhonePe, Paytm, or BHIM to pay ₹${selectedPlan.amount}, then enter your 12-digit UTR below.`}
                    </p>
                  </div>
                </div>
              ) : (
                <div className="bg-tm-bg p-4 rounded-2xl border border-tm-border space-y-2.5 text-xs">
                  <div className="flex items-center justify-between border-b border-tm-border pb-2">
                    <span className="text-tm-text-muted">Account Holder:</span>
                    <div className="flex items-center gap-2">
                      <span className="font-bold text-tm-text">{paymentSettings.accountHolderName}</span>
                      <button
                        type="button"
                        onClick={() => handleCopy(paymentSettings.accountHolderName, 'holder')}
                        className="text-tm-accent hover:underline text-[11px] font-bold"
                      >
                        {copiedField === 'holder' ? '✓ Copied' : 'Copy'}
                      </button>
                    </div>
                  </div>

                  <div className="flex items-center justify-between border-b border-tm-border pb-2">
                    <span className="text-tm-text-muted">Bank Account No:</span>
                    <div className="flex items-center gap-2">
                      <span className="font-mono font-bold text-tm-text text-sm">
                        {paymentSettings.bankAccount}
                      </span>
                      <button
                        type="button"
                        onClick={() => handleCopy(paymentSettings.bankAccount, 'account')}
                        className="text-tm-accent hover:underline text-[11px] font-bold"
                      >
                        {copiedField === 'account' ? '✓ Copied' : 'Copy'}
                      </button>
                    </div>
                  </div>

                  <div className="flex items-center justify-between border-b border-tm-border pb-2">
                    <span className="text-tm-text-muted">IFSC Code:</span>
                    <div className="flex items-center gap-2">
                      <span className="font-mono font-bold text-tm-accent">{paymentSettings.ifsc}</span>
                      <button
                        type="button"
                        onClick={() => handleCopy(paymentSettings.ifsc, 'ifsc')}
                        className="text-tm-accent hover:underline text-[11px] font-bold"
                      >
                        {copiedField === 'ifsc' ? '✓ Copied' : 'Copy'}
                      </button>
                    </div>
                  </div>

                  <div className="flex items-center justify-between border-b border-tm-border pb-2">
                    <span className="text-tm-text-muted">Bank &amp; Branch:</span>
                    <span className="font-bold text-tm-text text-right">
                      {paymentSettings.bankName} · {paymentSettings.branch}
                    </span>
                  </div>

                  <div className="flex items-center justify-between">
                    <span className="text-tm-text-muted">Payable Amount:</span>
                    <span className="font-bold text-emerald-700 dark:text-emerald-400 tabular-nums">
                      ₹{selectedPlan.amount} INR ({language === 'hi' ? selectedPlan.titleHi : selectedPlan.titleEn})
                    </span>
                  </div>
                </div>
              )}
            </div>

            {/* ERROR ALERT */}
            {errorMessage && (
              <div className="bg-red-500/10 border border-red-500/40 text-red-700 dark:text-red-300 text-xs p-3.5 rounded-xl flex items-start gap-2 font-semibold">
                <AlertCircle className="w-4 h-4 shrink-0 text-red-600 dark:text-red-400 mt-0.5" />
                <span>{errorMessage}</span>
              </div>
            )}

            {/* AUTHENTICATION & VERIFICATION FORM */}
            <form
              onSubmit={handleVerifyPayment}
              className="space-y-3 bg-tm-bg p-4 sm:p-5 rounded-2xl border-2 border-emerald-500/50"
            >
              <div>
                <label className="text-xs font-bold text-tm-text block mb-1.5">
                  {paymentMethod === 'upi'
                    ? language === 'hi'
                      ? '3. भुगतान के बाद 12-अंकों का UPI UTR / Ref No दर्ज करें *'
                      : '3. Enter 12-Digit UPI UTR / Transaction Reference No *'
                    : language === 'hi'
                    ? '3. बैंक / IMPS / कार्ड ट्रांजैक्शन नंबर दर्ज करें *'
                    : '3. Enter Card / Bank Transaction Reference No *'}
                </label>
                <input
                  type="text"
                  required
                  placeholder="e.g. 412345678901 or TXN98765432"
                  value={transactionId}
                  onChange={(e) => setTransactionId(e.target.value)}
                  className="w-full bg-tm-surface border border-tm-border text-tm-text p-3 rounded-xl text-sm font-mono tracking-wider focus:border-tm-accent focus:outline-none"
                />
              </div>

              <button
                type="submit"
                disabled={isVerifying || !currentUser}
                className="w-full min-h-[50px] bg-tm-accent hover:bg-tm-accent-hover disabled:opacity-50 text-tm-accent-fg font-black text-sm sm:text-base rounded-xl shadow-lg shadow-tm-accent/20 flex items-center justify-center gap-2 active:scale-[0.99] transition-all"
              >
                {isVerifying ? (
                  <RefreshCw className="w-5 h-5 animate-spin" />
                ) : (
                  <ShieldCheck className="w-5 h-5 text-tm-accent-fg" />
                )}
                <span>
                  {isVerifying
                    ? language === 'hi'
                      ? 'प्रमाणीकरण जांच जारी है...'
                      : 'Authenticating Transaction...'
                    : language === 'hi'
                    ? `₹${selectedPlan.amount} भुगतान सत्यापित करें और PRO सक्रिय करें`
                    : `Authenticate ₹${selectedPlan.amount} Payment & Unlock PRO`}
                </span>
              </button>
            </form>

            <div className="text-center text-[11px] text-tm-text-muted flex items-center justify-center gap-2 flex-wrap">
              <span className="flex items-center gap-1">
                <Sparkles className="w-3.5 h-3.5 text-tm-accent" />
                {language === 'hi' ? 'सुरक्षित सत्यापन' : 'Encrypted Receipt Ledger'}
              </span>
              <span aria-hidden="true">·</span>
              <span>
                Support: <strong className="text-tm-text">{paymentSettings.supportEmail}</strong>
              </span>
            </div>
          </>
        )}
      </div>
    </div>
  );
};

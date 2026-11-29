import React, { useEffect, useMemo, useState } from 'react';
import {
  BadgeCheck,
  BellRing,
  CheckCircle2,
  CreditCard,
  ExternalLink,
  FileText,
  Globe,
  Image as ImageIcon,
  Link2,
  Lock,
  Mail,
  Plus,
  Receipt,
  Send,
  ShieldAlert,
  Sparkles,
  Trash2,
  Video,
  X,
  XCircle,
  ZoomIn,
} from 'lucide-react';
import {
  PaymentPlanConfig,
  SupportTicket,
  TicketAttachment,
  TicketNotificationDispatch,
  TicketResourceLink,
  TicketResourceType,
  TicketStatus,
  UserProfile,
} from '../types';
import {
  generateTicketAiAnswer,
  replyToSupportTicket,
  verifyTicketPaymentAndAssignPlan,
} from '../services/ticketService';
import { DEFAULT_PRO_PLANS } from '../utils/paymentConfig';
import { isSafeTicketImageSrc } from '../utils/ticketAttachments';
import { SelectDropdown } from './DropdownMenu';

export interface AdminResponseFormProps {
  ticket: SupportTicket;
  canAnswerTickets: boolean;
  isAdmin?: boolean;
  paymentPlans?: PaymentPlanConfig[];
  language: 'hi' | 'en';
  onSubmitted: (result: {
    ticket: SupportTicket;
    notificationDispatch?: TicketNotificationDispatch;
  }) => void;
  onUserPlanUpgraded?: (user: UserProfile) => void;
  onNotify?: (msg: string, type?: 'success' | 'error') => void;
}

const STATUS_META: Record<
  TicketStatus,
  { labelEn: string; labelHi: string; dotClass: string }
> = {
  open: { labelEn: 'Open', labelHi: 'नया (Open)', dotClass: 'bg-sky-500' },
  in_progress: { labelEn: 'In Progress', labelHi: 'प्रगति पर', dotClass: 'bg-amber-500' },
  waiting_user: { labelEn: 'Waiting Candidate', labelHi: 'अभ्यर्थी प्रतीक्षा', dotClass: 'bg-purple-500' },
  resolved: { labelEn: 'Resolved / Answered', labelHi: 'समाधान पूर्ण', dotClass: 'bg-emerald-500' },
  closed: { labelEn: 'Closed', labelHi: 'बंद (Closed)', dotClass: 'bg-slate-400' },
};

const RESOURCE_TYPE_OPTIONS: Array<{
  value: TicketResourceType;
  labelEn: string;
  labelHi: string;
}> = [
  { value: 'article', labelEn: 'Guide / Web Page', labelHi: 'गाइड / वेब लिंक' },
  { value: 'pdf', labelEn: 'PDF Document', labelHi: 'PDF दस्तावेज़' },
  { value: 'portal', labelEn: 'Official Portal', labelHi: 'आधिकारिक पोर्टल' },
  { value: 'video', labelEn: 'Video Solution', labelHi: 'वीडियो समाधान' },
  { value: 'other', labelEn: 'Other Link', labelHi: 'अन्य लिंक' },
];

export function validateSafeHttpUrl(rawUrl: string): { ok: true; href: string; hostname: string } | { ok: false; error: string } {
  const trimmed = rawUrl.trim();
  if (!trimmed) {
    return { ok: false, error: 'Please enter a valid resource URL.' };
  }
  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol !== 'https:' && parsed.protocol !== 'http:') {
      return {
        ok: false,
        error: 'Only https:// or http:// URLs are permitted for supporting links.',
      };
    }
    return { ok: true, href: parsed.href.slice(0, 512), hostname: parsed.hostname };
  } catch {
    return {
      ok: false,
      error: 'Please enter a complete URL starting with https:// or http://.',
    };
  }
}

export const AdminResponseForm: React.FC<AdminResponseFormProps> = ({
  ticket,
  canAnswerTickets,
  isAdmin = false,
  paymentPlans,
  language,
  onSubmitted,
  onUserPlanUpgraded,
  onNotify,
}) => {
  const [message, setMessage] = useState('');
  const [isInternalNote, setIsInternalNote] = useState(false);
  const [nextStatus, setNextStatus] = useState<TicketStatus>(
    ticket.status === 'open' || ticket.status === 'in_progress' ? 'resolved' : ticket.status
  );
  const [notifyOwner, setNotifyOwner] = useState(true);

  // Supporting resource links state
  const [resources, setResources] = useState<TicketResourceLink[]>([]);
  const [linkTitle, setLinkTitle] = useState('');
  const [linkUrl, setLinkUrl] = useState('');
  const [linkType, setLinkType] = useState<TicketResourceType>('article');
  const [linkError, setLinkError] = useState<string | null>(null);

  const [isSubmitting, setIsSubmitting] = useState(false);
  const [aiHint, setAiHint] = useState('');
  const [isGeneratingAiDraft, setIsGeneratingAiDraft] = useState(false);
  const [isSendingAiReply, setIsSendingAiReply] = useState(false);
  const [aiAssistedInfo, setAiAssistedInfo] = useState<{
    model: string;
    confidence?: number;
  } | null>(null);
  const [aiError, setAiError] = useState<string | null>(null);
  const [lastDispatch, setLastDispatch] = useState<TicketNotificationDispatch | null>(
    ticket.lastNotificationStatus || null
  );

  // Attached image preview lightbox
  const [previewAttachment, setPreviewAttachment] = useState<TicketAttachment | null>(null);

  // One-time Payment Verification & PRO Plan Assignment state
  const enabledPlans = useMemo(() => {
    const base = Array.isArray(paymentPlans) && paymentPlans.length > 0 ? paymentPlans : DEFAULT_PRO_PLANS;
    const filtered = base.filter((p) => p && p.enabled !== false);
    return filtered.length > 0 ? filtered : DEFAULT_PRO_PLANS;
  }, [paymentPlans]);

  const [verifyPlanId, setVerifyPlanId] = useState<string>(
    ticket.paymentVerification?.assignedPlanId ||
      ticket.paymentVerification?.selectedPlanId ||
      enabledPlans[1]?.id ||
      enabledPlans[0]?.id ||
      'annual'
  );
  const [verifyTxnRef, setVerifyTxnRef] = useState<string>(
    ticket.paymentVerification?.transactionRef || ''
  );
  const [verifyMethod, setVerifyMethod] = useState<'upi' | 'card_bank'>(
    ticket.paymentVerification?.paymentMethod || 'upi'
  );
  const [verifyNote, setVerifyNote] = useState<string>('');
  const [isVerifyingPayment, setIsVerifyingPayment] = useState(false);
  const [verifyPaymentError, setVerifyPaymentError] = useState<string | null>(null);

  useEffect(() => {
    setMessage('');
    setResources([]);
    setLinkTitle('');
    setLinkUrl('');
    setLinkError(null);
    setAiHint('');
    setAiAssistedInfo(null);
    setAiError(null);
    setNextStatus(
      ticket.status === 'open' || ticket.status === 'in_progress' ? 'resolved' : ticket.status
    );
    setLastDispatch(ticket.lastNotificationStatus || null);
    setPreviewAttachment(null);
    setVerifyPlanId(
      ticket.paymentVerification?.assignedPlanId ||
        ticket.paymentVerification?.selectedPlanId ||
        enabledPlans[1]?.id ||
        enabledPlans[0]?.id ||
        'annual'
    );
    setVerifyTxnRef(ticket.paymentVerification?.transactionRef || '');
    setVerifyMethod(ticket.paymentVerification?.paymentMethod || 'upi');
    setVerifyNote('');
    setVerifyPaymentError(null);
  }, [ticket.id]);

  if (!canAnswerTickets) {
    return (
      <div className="p-3.5 rounded-2xl bg-amber-500/10 border border-amber-500/35 text-xs font-bold text-amber-800 dark:text-amber-200 flex items-center gap-2">
        <ShieldAlert className="w-4 h-4 shrink-0" />
        <span>
          {language === 'hi'
            ? 'आपके खाते को टिकट का उत्तर देने का अधिकार नहीं दिया गया है।'
            : 'Your staff authorization is view/edit only and does not permit posting official answers.'}
        </span>
      </div>
    );
  }

  const handleAddResourceLink = () => {
    setLinkError(null);
    if (resources.length >= 10) {
      setLinkError(
        language === 'hi'
          ? 'एक उत्तर में अधिकतम 10 सहायक लिंक जोड़े जा सकते हैं।'
          : 'Maximum 10 supporting resource links allowed per response.'
      );
      return;
    }

    const check = validateSafeHttpUrl(linkUrl);
    if (!check.ok) {
      setLinkError(check.error);
      return;
    }

    const duplicate = resources.some((r) => r.url === check.href);
    if (duplicate) {
      setLinkError(
        language === 'hi'
          ? 'यह लिंक पहले ही संलग्न किया जा चुका है।'
          : 'This supporting resource link is already attached.'
      );
      return;
    }

    const cleanTitle = linkTitle.replace(/[\r\n]+/g, ' ').trim().slice(0, 120);
    const inferredType: TicketResourceType =
      linkType === 'article' && /\.pdf(\?|$)/i.test(check.href) ? 'pdf' : linkType;

    setResources((prev) => [
      ...prev,
      {
        id: `res_${Date.now().toString(36)}_${prev.length}`,
        title: cleanTitle || check.hostname,
        url: check.href,
        type: inferredType,
      },
    ]);
    setLinkTitle('');
    setLinkUrl('');
    setLinkType('article');
  };

  const handleRemoveResource = (id: string) => {
    setResources((prev) => prev.filter((r) => r.id !== id));
  };

  const resolveValidatedPendingResources = (): TicketResourceLink[] | null => {
    const finalResources = [...resources];
    if (linkUrl.trim()) {
      const check = validateSafeHttpUrl(linkUrl);
      if (!check.ok) {
        setLinkError(check.error);
        return null;
      }
      if (finalResources.length >= 10) {
        setLinkError(
          language === 'hi'
            ? 'अधिकतम 10 सहायक लिंक ही संलग्न किए जा सकते हैं।'
            : 'Maximum 10 supporting resource links allowed.'
        );
        return null;
      }
      if (!finalResources.some((r) => r.url === check.href)) {
        const cleanTitle = linkTitle.replace(/[\r\n]+/g, ' ').trim().slice(0, 120);
        finalResources.push({
          id: `res_${Date.now().toString(36)}_${finalResources.length}`,
          title: cleanTitle || check.hostname,
          url: check.href,
          type: linkType,
        });
      }
    }
    return finalResources;
  };

  const handleGenerateAiDraft = async () => {
    if (isGeneratingAiDraft || isSendingAiReply || isSubmitting) return;
    setAiError(null);
    setIsGeneratingAiDraft(true);
    try {
      const res = await generateTicketAiAnswer(ticket.id, {
        mode: 'draft',
        staffInstruction: aiHint.trim() || undefined,
        preferredLanguage: 'auto',
      });
      if (!res.ok || !res.draftAnswer) {
        const errMsg = res.error || 'Failed to generate AI ticket answer.';
        setAiError(errMsg);
        onNotify?.(errMsg, 'error');
        return;
      }
      setIsInternalNote(false);
      setNotifyOwner(true);
      setMessage(res.draftAnswer);
      if (res.recommendedStatus) {
        setNextStatus(res.recommendedStatus);
      }
      setAiAssistedInfo({
        model: res.model || 'gemini-4-hydrogen',
        confidence: res.confidence,
      });
      onNotify?.(
        language === 'hi'
          ? 'अभ्यर्थी के प्रश्न के अनुसार AI उत्तर तैयार है — समीक्षा करके ईमेल द्वारा भेजें।'
          : 'AI answer drafted from user query — review or edit and send via email.',
        'success'
      );
    } finally {
      setIsGeneratingAiDraft(false);
    }
  };

  const handleAiAnswerAndSendEmail = async () => {
    if (isSendingAiReply || isGeneratingAiDraft || isSubmitting) return;
    setLinkError(null);
    setAiError(null);
    const finalResources = resolveValidatedPendingResources();
    if (!finalResources) return;

    setIsSendingAiReply(true);
    try {
      const res = await generateTicketAiAnswer(ticket.id, {
        mode: 'send',
        staffInstruction: aiHint.trim() || undefined,
        preferredLanguage: 'auto',
        nextStatus,
        notifyOwner: true,
        resources: finalResources,
      });
      if (!res.ok || !res.ticket) {
        const errMsg = res.error || 'Failed to send AI answer via email.';
        setAiError(errMsg);
        onNotify?.(errMsg, 'error');
        return;
      }

      setMessage('');
      setResources([]);
      setLinkTitle('');
      setLinkUrl('');
      setLinkError(null);
      setAiHint('');
      setAiAssistedInfo(null);
      if (res.notificationDispatch) {
        setLastDispatch(res.notificationDispatch);
      }

      onSubmitted({
        ticket: res.ticket,
        notificationDispatch: res.notificationDispatch,
      });

      const emailDone = res.notificationDispatch?.emailSent;
      const pushDone = res.notificationDispatch?.pushDispatched;
      onNotify?.(
        language === 'hi'
          ? `AI आधारित उत्तर सहेजा गया${emailDone ? ` · ईमेल (${res.notificationDispatch?.emailTarget}) भेजा गया` : ' · ईमेल कतार/पुश अलर्ट जारी'}${pushDone ? ' · पुश अलर्ट भेजा गया' : ''}`
          : `AI answer posted${emailDone ? ` · Reply emailed to ${res.notificationDispatch?.emailTarget}` : ' · Email gateway pending (Push sent)'}`,
        'success'
      );
    } finally {
      setIsSendingAiReply(false);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (isSubmitting || isGeneratingAiDraft || isSendingAiReply) return;
    setLinkError(null);

    if (message.trim().length < 2) {
      onNotify?.(
        language === 'hi'
          ? 'कृपया कम से कम 2 अक्षरों का उत्तर लिखें।'
          : 'Please enter a response of at least 2 characters.',
        'error'
      );
      return;
    }

    const finalResources = resolveValidatedPendingResources();
    if (!finalResources) return;

    setIsSubmitting(true);
    try {
      const res = await replyToSupportTicket(ticket.id, {
        message: message.trim(),
        isInternalNote,
        ...(aiAssistedInfo && !isInternalNote
          ? { isAiAssisted: true, aiModel: aiAssistedInfo.model }
          : {}),
        nextStatus: isInternalNote ? undefined : nextStatus,
        resources: finalResources,
        notifyOwner: isInternalNote ? false : notifyOwner,
      });

      if (!res.ok || !res.ticket) {
        onNotify?.(res.error || 'Failed to submit ticket response.', 'error');
        return;
      }

      setMessage('');
      setResources([]);
      setLinkTitle('');
      setLinkUrl('');
      setLinkError(null);
      setAiAssistedInfo(null);
      setAiHint('');
      if (res.notificationDispatch) {
        setLastDispatch(res.notificationDispatch);
      }

      onSubmitted({
        ticket: res.ticket,
        notificationDispatch: res.notificationDispatch,
      });

      if (isInternalNote) {
        onNotify?.(
          language === 'hi' ? 'आंतरिक स्टाफ नोट सहेजा गया।' : 'Internal staff note saved.',
          'success'
        );
      } else {
        const emailDone = res.notificationDispatch?.emailSent;
        const pushDone = res.notificationDispatch?.pushDispatched;
        onNotify?.(
          language === 'hi'
            ? `आधिकारिक उत्तर भेजा गया${pushDone ? ' · पुश अलर्ट जारी' : ''}${emailDone ? ' · ईमेल भेजा गया' : ''}`
            : `Official response posted${pushDone ? ' · Push notification sent' : ''}${emailDone ? ' · Email delivered' : ''}`,
          'success'
        );
      }
    } finally {
      setIsSubmitting(false);
    }
  };

  const renderResourceIcon = (type?: TicketResourceType) => {
    switch (type) {
      case 'pdf':
        return <FileText className="w-3.5 h-3.5 text-red-500 shrink-0" />;
      case 'video':
        return <Video className="w-3.5 h-3.5 text-purple-500 shrink-0" />;
      case 'portal':
        return <Globe className="w-3.5 h-3.5 text-emerald-500 shrink-0" />;
      default:
        return <Link2 className="w-3.5 h-3.5 text-tm-accent shrink-0" />;
    }
  };

  const safeAttachments = useMemo(
    () =>
      (Array.isArray(ticket.attachments) ? ticket.attachments : []).filter((att) =>
        isSafeTicketImageSrc(att?.dataUrl)
      ),
    [ticket.attachments]
  );

  const paymentProofAttachment = useMemo(() => {
    if (ticket.paymentVerification?.attachmentId) {
      const matched = safeAttachments.find((a) => a.id === ticket.paymentVerification?.attachmentId);
      if (matched) return matched;
    }
    return safeAttachments.find((a) => a.kind === 'payment_confirmation') || null;
  }, [safeAttachments, ticket.paymentVerification?.attachmentId]);

  const showPaymentVerificationPanel = Boolean(
    ticket.paymentVerification ||
      paymentProofAttachment ||
      ticket.category === 'payment_pro'
  );

  const selectedPlanObj = useMemo(
    () => enabledPlans.find((p) => p.id === verifyPlanId) || enabledPlans[0],
    [enabledPlans, verifyPlanId]
  );

  const handleVerifyPaymentDecision = async (decision: 'verify' | 'reject') => {
    if (!isAdmin || isVerifyingPayment) return;
    if (ticket.paymentVerification?.status === 'verified') return;
    setVerifyPaymentError(null);
    setIsVerifyingPayment(true);
    try {
      const res = await verifyTicketPaymentAndAssignPlan(ticket.id, {
        decision,
        planId: verifyPlanId,
        transactionRef: verifyTxnRef.trim() || undefined,
        paymentMethod: verifyMethod,
        verificationNote: verifyNote.trim() || undefined,
      });

      if (!res.ok || !res.ticket) {
        const errMsg = res.error || 'Unable to process payment verification.';
        setVerifyPaymentError(errMsg);
        if (res.ticket) {
          onSubmitted({ ticket: res.ticket });
        }
        onNotify?.(errMsg, 'error');
        return;
      }

      if (res.notificationDispatch) {
        setLastDispatch(res.notificationDispatch);
      }
      if (res.upgradedUser) {
        onUserPlanUpgraded?.(res.upgradedUser);
      }
      setVerifyNote('');
      onSubmitted({
        ticket: res.ticket,
        notificationDispatch: res.notificationDispatch,
      });

      if (decision === 'verify') {
        onNotify?.(
          language === 'hi'
            ? `भुगतान एक बार सत्यापित! ${res.ticket.paymentVerification?.assignedPlanTitle || 'PRO प्लान'} सफलतापूर्वक आवंटित किया गया।`
            : `Payment verified once & ${res.ticket.paymentVerification?.assignedPlanTitle || 'PRO Plan'} assigned to requester.`,
          'success'
        );
      } else {
        onNotify?.(
          language === 'hi'
            ? 'भुगतान प्रमाण अस्वीकृत कर अभ्यर्थी को सूचित किया गया।'
            : 'Payment receipt marked rejected and requester notified.',
          'success'
        );
      }
    } finally {
      setIsVerifyingPayment(false);
    }
  };

  const deliverableEmail =
    ticket.requesterEmail &&
    ticket.requesterEmail !== 'candidate@tetmaster.in' &&
    ticket.requesterEmail !== 'helpline-contact@tetmaster.in';

  return (
    <>
      <form
        onSubmit={(e) => void handleSubmit(e)}
        data-testid="admin-response-form"
        className="bg-tm-bg border border-tm-border rounded-2xl p-4 sm:p-5 space-y-4 shadow-sm"
      >
        {/* User Attached Screenshots & Payment Confirmation Images */}
        {safeAttachments.length > 0 && (
          <div
            data-testid="admin-ticket-attachments"
            className="bg-tm-surface border border-tm-border rounded-xl p-3.5 space-y-2.5"
          >
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-1.5 text-xs font-black text-tm-text">
                <ImageIcon className="w-4 h-4 text-tm-accent shrink-0" />
                <span>
                  {language === 'hi'
                    ? `अभ्यर्थी द्वारा संलग्न स्क्रीनशॉट एवं प्रमाण (${safeAttachments.length})`
                    : `Requester Attached Screenshots & Receipts (${safeAttachments.length})`}
                </span>
              </div>
              <span className="text-[10px] font-bold text-tm-text-muted">
                {language === 'hi' ? 'बड़ा देखने के लिए क्लिक करें' : 'Click any image to inspect full-size'}
              </span>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-2.5">
              {safeAttachments.map((att) => {
                const isPaymentProof = att.kind === 'payment_confirmation';
                return (
                  <button
                    key={att.id}
                    type="button"
                    onClick={() => setPreviewAttachment(att)}
                    className={`group relative text-left rounded-xl overflow-hidden border transition-all bg-tm-bg hover:border-tm-accent ${
                      isPaymentProof ? 'border-emerald-500/50 ring-1 ring-emerald-500/20' : 'border-tm-border'
                    }`}
                  >
                    <div className="aspect-[4/3] w-full bg-tm-surface-alt overflow-hidden relative">
                      <img
                        src={att.dataUrl}
                        alt={att.name}
                        referrerPolicy="no-referrer"
                        className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-200"
                      />
                      <span className="absolute top-1.5 right-1.5 w-6 h-6 rounded-md bg-black/65 text-white flex items-center justify-center opacity-85 group-hover:opacity-100">
                        <ZoomIn className="w-3.5 h-3.5" />
                      </span>
                      <span
                        className={`absolute bottom-1.5 left-1.5 px-1.5 py-0.5 rounded text-[9px] font-black uppercase ${
                          isPaymentProof
                            ? 'bg-emerald-600 text-white'
                            : 'bg-sky-600 text-white'
                        }`}
                      >
                        {isPaymentProof
                          ? language === 'hi'
                            ? 'पेमेंट रसीद'
                            : 'Payment Proof'
                          : language === 'hi'
                            ? 'स्क्रीनशॉट'
                            : 'Screenshot'}
                      </span>
                    </div>
                    <div className="px-2 py-1.5 space-y-0.5">
                      <p className="text-[11px] font-bold text-tm-text truncate">{att.name}</p>
                      {att.sizeBytes && (
                        <p className="text-[10px] text-tm-text-muted tabular-nums">
                          {Math.max(1, Math.round(att.sizeBytes / 1024))} KB
                        </p>
                      )}
                    </div>
                  </button>
                );
              })}
            </div>
          </div>
        )}

        {/* Payment Confirmation Verification & One-Time PRO Plan Assignment */}
        {showPaymentVerificationPanel && (
          <div
            data-testid="admin-payment-verification-panel"
            className={`rounded-xl border p-3.5 sm:p-4 space-y-3 ${
              ticket.paymentVerification?.status === 'verified'
                ? 'bg-emerald-500/10 border-emerald-500/45'
                : ticket.paymentVerification?.status === 'rejected'
                  ? 'bg-red-500/8 border-red-500/35'
                  : 'bg-tm-surface border-tm-accent/40'
            }`}
          >
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-tm-border/60 pb-2.5">
              <div className="flex items-center gap-2">
                <Receipt className="w-4 h-4 text-emerald-600 dark:text-emerald-400 shrink-0" />
                <div>
                  <h4 className="text-xs font-black text-tm-text">
                    {language === 'hi'
                      ? 'भुगतान पुष्टि सत्यापन एवं PRO प्लान आवंटन (One-Time Verification)'
                      : 'Payment Confirmation Verification & Plan Assignment'}
                  </h4>
                  <p className="text-[11px] text-tm-text-muted">
                    {language === 'hi'
                      ? 'एक बार सत्यापन पूर्ण होने पर चुना गया PRO प्लान खाते में स्वतः सक्रिय हो जाएगा।'
                      : 'Verify payment confirmation once to assign the selected PRO plan permanently.'}
                  </p>
                </div>
              </div>

              {ticket.paymentVerification?.status === 'verified' ? (
                <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-emerald-600 text-white text-[10px] font-black uppercase shadow-sm">
                  <Lock className="w-3 h-3" />
                  <span>{language === 'hi' ? 'एक बार सत्यापित (लॉक्ड)' : 'Verified Once (Locked)'}</span>
                </span>
              ) : ticket.paymentVerification?.status === 'rejected' ? (
                <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-red-600 text-white text-[10px] font-black uppercase">
                  <XCircle className="w-3 h-3" />
                  <span>{language === 'hi' ? 'रसीद अस्वीकृत' : 'Receipt Rejected'}</span>
                </span>
              ) : (
                <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-amber-500/20 border border-amber-500/40 text-amber-800 dark:text-amber-200 text-[10px] font-black uppercase">
                  <CreditCard className="w-3 h-3" />
                  <span>{language === 'hi' ? 'सत्यापन लंबित' : 'Pending Verification'}</span>
                </span>
              )}
            </div>

            {/* Requester Submitted Payment Summary */}
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2 text-xs">
              <div className="bg-tm-bg border border-tm-border rounded-lg px-3 py-2">
                <span className="text-[10px] font-bold text-tm-text-muted block">
                  {language === 'hi' ? 'चयनित प्लान' : 'Requested Plan'}
                </span>
                <span className="font-black text-tm-text">
                  {ticket.paymentVerification?.selectedPlanTitle || selectedPlanObj?.titleEn || 'Annual PRO Unlimited'}
                  {ticket.paymentVerification?.expectedAmount
                    ? ` (₹${ticket.paymentVerification.expectedAmount})`
                    : selectedPlanObj
                      ? ` (₹${selectedPlanObj.amount})`
                      : ''}
                </span>
              </div>
              <div className="bg-tm-bg border border-tm-border rounded-lg px-3 py-2">
                <span className="text-[10px] font-bold text-tm-text-muted block">
                  {language === 'hi' ? 'UTR / ट्रांजैक्शन रेफ़रेंस' : 'Submitted UTR / Ref'}
                </span>
                <span className="font-mono font-black text-tm-accent break-all">
                  {ticket.paymentVerification?.transactionRef || (language === 'hi' ? 'उपलब्ध नहीं' : 'Not specified')}
                </span>
              </div>
              <div className="bg-tm-bg border border-tm-border rounded-lg px-3 py-2 flex items-center justify-between gap-2">
                <div>
                  <span className="text-[10px] font-bold text-tm-text-muted block">
                    {language === 'hi' ? 'भुगतान रसीद' : 'Payment Attachment'}
                  </span>
                  <span className="font-bold text-tm-text">
                    {paymentProofAttachment
                      ? language === 'hi'
                        ? 'संलग्न है'
                        : 'Attached'
                      : language === 'hi'
                        ? 'कोई रसीद नहीं'
                        : 'None attached'}
                  </span>
                </div>
                {paymentProofAttachment && (
                  <button
                    type="button"
                    onClick={() => setPreviewAttachment(paymentProofAttachment)}
                    className="px-2 py-1 rounded-md bg-emerald-500/15 hover:bg-emerald-500/25 border border-emerald-500/35 text-[10px] font-black text-emerald-700 dark:text-emerald-300 shrink-0"
                  >
                    {language === 'hi' ? 'रसीद देखें' : 'Inspect'}
                  </button>
                )}
              </div>
            </div>

            {ticket.paymentVerification?.status === 'verified' ? (
              <div className="bg-tm-bg border border-emerald-500/40 rounded-lg p-3 space-y-1.5 text-xs">
                <div className="flex flex-wrap items-center gap-2 font-black text-emerald-700 dark:text-emerald-300">
                  <BadgeCheck className="w-4 h-4 shrink-0" />
                  <span>
                    {language === 'hi'
                      ? `आवंटित प्लान: ${ticket.paymentVerification.assignedPlanTitle || ticket.paymentVerification.selectedPlanTitle || 'PRO'} · भुगतान ID: ${ticket.paymentVerification.paymentRecordId || 'RECORDED'}`
                      : `Assigned Plan: ${ticket.paymentVerification.assignedPlanTitle || ticket.paymentVerification.selectedPlanTitle || 'PRO'} · Payment ID: ${ticket.paymentVerification.paymentRecordId || 'RECORDED'}`}
                  </span>
                </div>
                <p className="text-[11px] text-tm-text-muted">
                  {language === 'hi' ? 'सत्यापनकर्ता:' : 'Verified by:'}{' '}
                  <strong className="text-tm-text">{ticket.paymentVerification.verifiedByName || 'Administrator'}</strong>
                  {ticket.paymentVerification.verifiedAt
                    ? ` · ${new Date(ticket.paymentVerification.verifiedAt).toLocaleString()}`
                    : ''}
                </p>
                {ticket.paymentVerification.verificationNote && (
                  <p className="text-[11px] text-tm-text-soft">{ticket.paymentVerification.verificationNote}</p>
                )}
              </div>
            ) : !isAdmin ? (
              <div className="p-2.5 rounded-lg bg-amber-500/12 border border-amber-500/35 text-[11px] font-bold text-amber-800 dark:text-amber-200 flex items-center gap-2">
                <Lock className="w-3.5 h-3.5 shrink-0" />
                <span>
                  {language === 'hi'
                    ? 'केवल मुख्य एडमिन ही भुगतान सत्यापित करके PRO प्लान आवंटित कर सकते हैं।'
                    : 'Only Primary Admin can verify payments and assign PRO plans.'}
                </span>
              </div>
            ) : (
              <div className="space-y-2.5 pt-1">
                {ticket.paymentVerification?.status === 'rejected' && ticket.paymentVerification.verificationNote && (
                  <div className="p-2.5 rounded-lg bg-red-500/12 border border-red-500/35 text-[11px] text-red-700 dark:text-red-300">
                    <strong>{language === 'hi' ? 'पिछली टिप्पणी:' : 'Last Review Note:'}</strong>{' '}
                    {ticket.paymentVerification.verificationNote}
                  </div>
                )}

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                  <div>
                    <label className="text-[10px] font-bold text-tm-text-muted block mb-1">
                      {language === 'hi' ? 'आवंटित करने वाला PRO प्लान' : 'Assign PRO Plan'}
                    </label>
                    <SelectDropdown
                      compact
                      value={verifyPlanId}
                      ariaLabel="Select PRO plan to assign"
                      options={enabledPlans.map((p) => ({
                        value: p.id,
                        label: `${language === 'hi' ? p.titleHi : p.titleEn} (₹${p.amount})`,
                      }))}
                      onChange={setVerifyPlanId}
                    />
                  </div>

                  <div>
                    <label className="text-[10px] font-bold text-tm-text-muted block mb-1">
                      {language === 'hi' ? 'भुगतान माध्यम' : 'Payment Method'}
                    </label>
                    <SelectDropdown
                      compact
                      value={verifyMethod}
                      ariaLabel="Payment Method"
                      options={[
                        { value: 'upi', label: 'UPI / QR Transfer' },
                        { value: 'card_bank', label: 'Bank IMPS / NEFT / Card' },
                      ]}
                      onChange={(v) => setVerifyMethod(v as 'upi' | 'card_bank')}
                    />
                  </div>

                  <div>
                    <label className="text-[10px] font-bold text-tm-text-muted block mb-1">
                      {language === 'hi' ? 'सत्यापित UTR / रेफ़रेंस' : 'Verified UTR / Reference'}
                    </label>
                    <input
                      type="text"
                      value={verifyTxnRef}
                      onChange={(e) => setVerifyTxnRef(e.target.value.toUpperCase())}
                      maxLength={64}
                      placeholder="e.g. UPI4198234512"
                      className="w-full bg-tm-bg border border-tm-border focus:border-tm-accent rounded-lg px-2.5 py-1.5 text-xs font-mono text-tm-text focus:outline-none"
                    />
                  </div>
                </div>

                <div className="flex flex-col sm:flex-row gap-2">
                  <input
                    type="text"
                    value={verifyNote}
                    onChange={(e) => setVerifyNote(e.target.value)}
                    maxLength={500}
                    placeholder={
                      language === 'hi'
                        ? 'सत्यापन टिप्पणी (वैकल्पिक, जैसे: HDFC UPI स्टेटमेंट से मिलाया गया)'
                        : 'Optional verification note (e.g. Matched on bank/UPI statement)'
                    }
                    className="flex-1 bg-tm-bg border border-tm-border focus:border-tm-accent rounded-lg px-3 py-2 text-xs text-tm-text focus:outline-none"
                  />
                  <div className="flex flex-wrap items-center gap-2 shrink-0">
                    <button
                      type="button"
                      onClick={() => void handleVerifyPaymentDecision('verify')}
                      disabled={isVerifyingPayment || isSubmitting}
                      className="px-3.5 py-2 rounded-lg bg-emerald-600 hover:bg-emerald-700 disabled:opacity-55 text-white text-xs font-black flex items-center gap-1.5 shadow-sm"
                    >
                      <BadgeCheck className="w-3.5 h-3.5" />
                      <span>
                        {isVerifyingPayment
                          ? language === 'hi'
                            ? 'सत्यापन जारी...'
                            : 'Verifying...'
                          : language === 'hi'
                            ? 'भुगतान सत्यापित कर प्लान दें'
                            : 'Verify Payment Once & Assign Plan'}
                      </span>
                    </button>
                    <button
                      type="button"
                      onClick={() => void handleVerifyPaymentDecision('reject')}
                      disabled={isVerifyingPayment || isSubmitting}
                      className="px-3 py-2 rounded-lg bg-red-500/12 hover:bg-red-500/20 disabled:opacity-55 border border-red-500/35 text-red-700 dark:text-red-300 text-xs font-black flex items-center gap-1"
                    >
                      <XCircle className="w-3.5 h-3.5" />
                      <span>{language === 'hi' ? 'अस्वीकार' : 'Reject Receipt'}</span>
                    </button>
                  </div>
                </div>

                {verifyPaymentError && (
                  <p className="text-[11px] font-bold text-red-600 dark:text-red-400">
                    {verifyPaymentError}
                  </p>
                )}
              </div>
            )}
          </div>
        )}

        {/* Header & Mode Switcher */}
        <div className="flex flex-wrap items-center justify-between gap-2.5 border-b border-tm-border pb-3">
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => setIsInternalNote(false)}
            className={`px-3 py-1.5 rounded-lg text-xs font-black border transition-all ${
              !isInternalNote
                ? 'bg-emerald-600 text-white border-emerald-600 shadow-sm'
                : 'bg-tm-surface border-tm-border text-tm-text-soft hover:text-tm-text'
            }`}
          >
            {language === 'hi' ? 'आधिकारिक उत्तर (Answer)' : 'Official Answer'}
          </button>
          <button
            type="button"
            onClick={() => setIsInternalNote(true)}
            className={`px-3 py-1.5 rounded-lg text-xs font-black border transition-all ${
              isInternalNote
                ? 'bg-amber-600 text-white border-amber-600 shadow-sm'
                : 'bg-tm-surface border-tm-border text-tm-text-soft hover:text-tm-text'
            }`}
          >
            {language === 'hi' ? 'आंतरिक स्टाफ नोट' : 'Internal Staff Note'}
          </button>
        </div>

        {!isInternalNote && (
          <div className="flex items-center gap-2">
            <span className="text-[11px] font-bold text-tm-text-muted">
              {language === 'hi' ? 'नई स्थिति:' : 'Update Status:'}
            </span>
            <div className="w-44">
              <SelectDropdown
                compact
                value={nextStatus}
                ariaLabel="Next status after answer"
                options={(Object.keys(STATUS_META) as TicketStatus[]).map((k) => ({
                  value: k,
                  label: language === 'hi' ? STATUS_META[k].labelHi : STATUS_META[k].labelEn,
                  dotClass: STATUS_META[k].dotClass,
                }))}
                onChange={(v) => setNextStatus(v as TicketStatus)}
              />
            </div>
          </div>
        )}
      </div>

      {/* AI Query-Based Answer & Email Reply Assistant */}
      {!isInternalNote && (
        <div className="bg-tm-surface border border-tm-accent/35 rounded-xl p-3.5 space-y-2.5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-1.5 text-xs font-black text-tm-text">
              <Sparkles className="w-4 h-4 text-tm-accent shrink-0" />
              <span>
                {language === 'hi'
                  ? 'अभ्यर्थी के प्रश्न के अनुसार AI उत्तर एवं ईमेल रिप्लाई'
                  : 'AI Query-Based Answer & Email Reply'}
              </span>
            </div>
            {aiAssistedInfo && (
              <span className="text-[10px] font-black px-2 py-0.5 rounded bg-tm-accent/15 border border-tm-accent/35 text-tm-accent">
                AI Draft Ready ({aiAssistedInfo.model})
              </span>
            )}
          </div>

          <div className="flex flex-col sm:flex-row gap-2">
            <input
              type="text"
              value={aiHint}
              onChange={(e) => setAiHint(e.target.value)}
              maxLength={500}
              placeholder={
                language === 'hi'
                  ? 'वैकल्पिक स्टाफ निर्देश (जैसे: UTR सत्यापित व PRO सक्रिय, या खाली छोड़ें)...'
                  : 'Optional staff context for AI (e.g. UTR verified & PRO activated, or leave blank)...'
              }
              className="flex-1 bg-tm-bg border border-tm-border focus:border-tm-accent rounded-lg px-3 py-2 text-xs text-tm-text focus:outline-none"
            />
            <div className="flex flex-wrap items-center gap-2 shrink-0">
              <button
                type="button"
                onClick={() => void handleGenerateAiDraft()}
                disabled={isGeneratingAiDraft || isSendingAiReply || isSubmitting}
                className="px-3 py-2 rounded-lg bg-tm-accent/15 hover:bg-tm-accent/25 disabled:opacity-55 border border-tm-accent/40 text-xs font-black text-tm-accent flex items-center gap-1.5"
              >
                <Sparkles className={`w-3.5 h-3.5 ${isGeneratingAiDraft ? 'animate-spin' : ''}`} />
                <span>
                  {isGeneratingAiDraft
                    ? language === 'hi'
                      ? 'उत्तर तैयार...'
                      : 'Drafting...'
                    : language === 'hi'
                      ? 'AI ड्राफ्ट बनाएं'
                      : 'Draft AI Answer'}
                </span>
              </button>

              <button
                type="button"
                onClick={() => void handleAiAnswerAndSendEmail()}
                disabled={isSendingAiReply || isGeneratingAiDraft || isSubmitting}
                className="px-3 py-2 rounded-lg bg-sky-600 hover:bg-sky-700 disabled:opacity-55 text-white text-xs font-black flex items-center gap-1.5 shadow-sm"
              >
                <Mail className="w-3.5 h-3.5" />
                <span>
                  {isSendingAiReply
                    ? language === 'hi'
                      ? 'AI ईमेल भेज रहा है...'
                      : 'Sending AI Email...'
                    : language === 'hi'
                      ? 'AI उत्तर व ईमेल भेजें'
                      : 'AI Answer & Send Email'}
                </span>
              </button>
            </div>
          </div>

          {aiError && (
            <p className="text-[11px] font-bold text-red-600 dark:text-red-400">{aiError}</p>
          )}
        </div>
      )}

      {/* Answer Input */}
      <div className="space-y-1.5">
        <div className="flex items-center justify-between text-[11px] font-bold text-tm-text-muted">
          <label htmlFor={`admin-reply-${ticket.id}`}>
            {isInternalNote
              ? language === 'hi'
                ? 'आंतरिक स्टाफ टिप्पणी (अभ्यर्थी को नहीं दिखेगी)'
                : 'Internal Staff Note (Hidden from ticket owner)'
              : language === 'hi'
                ? 'अभ्यर्थी के लिए आधिकारिक उत्तर एवं समाधान'
                : 'Official Answer & Resolution for Ticket Owner'}{' '}
            *
          </label>
          <span className="tabular-nums">{message.length}/4000</span>
        </div>
        <textarea
          id={`admin-reply-${ticket.id}`}
          rows={4}
          required
          minLength={2}
          maxLength={4000}
          value={message}
          onChange={(e) => setMessage(e.target.value)}
          placeholder={
            isInternalNote
              ? language === 'hi'
                ? 'अधिकृत स्टाफ टीम के लिए आंतरिक नोट लिखें...'
                : 'Add an internal staff note visible only to Admin & Authorized Persons...'
              : language === 'hi'
                ? 'अभ्यर्थी की समस्या का स्पष्ट, विस्तृत आधिकारिक उत्तर लिखें या ऊपर से AI ड्राफ्ट बनाएं...'
                : 'Write an official answer or click "Draft AI Answer" above to generate from the query...'
          }
          className="w-full bg-tm-surface border border-tm-border focus:border-tm-accent rounded-xl px-3.5 py-2.5 text-xs sm:text-sm text-tm-text focus:outline-none"
        />
      </div>

      {/* Supporting Resources (Links) Attachment Builder */}
      <div className="bg-tm-surface border border-tm-border rounded-xl p-3.5 space-y-3">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-1.5 text-xs font-black text-tm-text">
            <Link2 className="w-4 h-4 text-tm-accent" />
            <span>
              {language === 'hi'
                ? 'सहायक संसाधन व लिंक संलग्न करें (Supporting Links)'
                : 'Attach Supporting Resources (Links)'}
            </span>
          </div>
          <span className="text-[11px] font-bold text-tm-text-muted tabular-nums">
            {resources.length}/10
          </span>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-12 gap-2 items-center">
          <input
            type="text"
            value={linkTitle}
            onChange={(e) => {
              setLinkTitle(e.target.value);
              if (linkError) setLinkError(null);
            }}
            maxLength={120}
            placeholder={language === 'hi' ? 'लिंक शीर्षक (उदा. पाठ्यक्रम PDF)' : 'Resource title (e.g. UPTET Syllabus PDF)'}
            className="sm:col-span-4 bg-tm-bg border border-tm-border focus:border-tm-accent rounded-lg px-3 py-2 text-xs text-tm-text focus:outline-none"
          />
          <input
            type="url"
            value={linkUrl}
            onChange={(e) => {
              setLinkUrl(e.target.value);
              if (linkError) setLinkError(null);
            }}
            maxLength={512}
            placeholder="https://example.com/guide.pdf"
            className="sm:col-span-5 bg-tm-bg border border-tm-border focus:border-tm-accent rounded-lg px-3 py-2 text-xs text-tm-text focus:outline-none"
          />
          <div className="sm:col-span-3 flex items-center gap-1.5">
            <div className="flex-1">
              <SelectDropdown
                compact
                value={linkType}
                ariaLabel="Supporting resource link type"
                options={RESOURCE_TYPE_OPTIONS.map((opt) => ({
                  value: opt.value,
                  label: language === 'hi' ? opt.labelHi : opt.labelEn,
                }))}
                onChange={(v) => setLinkType(v as TicketResourceType)}
              />
            </div>
            <button
              type="button"
              onClick={handleAddResourceLink}
              className="px-2.5 py-2 rounded-lg bg-tm-accent hover:bg-tm-accent-hover text-tm-accent-fg text-xs font-black flex items-center gap-1 shrink-0"
              title={language === 'hi' ? 'लिंक जोड़ें' : 'Attach Link'}
            >
              <Plus className="w-3.5 h-3.5" />
              <span>{language === 'hi' ? 'जोड़ें' : 'Add'}</span>
            </button>
          </div>
        </div>

        {linkError && (
          <p className="text-[11px] font-bold text-red-600 dark:text-red-400">{linkError}</p>
        )}

        {resources.length > 0 && (
          <div className="space-y-1.5 pt-1">
            {resources.map((res) => (
              <div
                key={res.id}
                className="flex items-center justify-between gap-2 px-3 py-2 rounded-lg bg-tm-bg border border-tm-border text-xs"
              >
                <div className="flex items-center gap-2 min-w-0">
                  {renderResourceIcon(res.type)}
                  <span className="font-bold text-tm-text truncate">{res.title}</span>
                  <a
                    href={res.url}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="text-tm-accent hover:underline flex items-center gap-1 truncate max-w-[200px]"
                  >
                    <span className="truncate">{res.url}</span>
                    <ExternalLink className="w-3 h-3 shrink-0" />
                  </a>
                </div>
                <button
                  type="button"
                  onClick={() => handleRemoveResource(res.id)}
                  className="p-1 rounded hover:bg-red-500/15 text-red-600 dark:text-red-400 shrink-0"
                  aria-label="Remove resource link"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                </button>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Automatic Email & Push Notification Status Update Bar */}
      {!isInternalNote && (
        <div className="bg-emerald-500/8 border border-emerald-500/30 rounded-xl p-3.5 space-y-2">
          <label className="flex items-start gap-2.5 cursor-pointer">
            <input
              type="checkbox"
              checked={notifyOwner}
              onChange={(e) => setNotifyOwner(e.target.checked)}
              className="w-4 h-4 mt-0.5 accent-emerald-600 shrink-0"
            />
            <div className="space-y-1 text-xs">
              <div className="font-black text-tm-text flex flex-wrap items-center gap-1.5">
                <BellRing className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400" />
                <span>
                  {language === 'hi'
                    ? 'टिकट मालिक को ईमेल एवं पुश नोटिफिकेशन स्थिति अपडेट स्वतः भेजें'
                    : 'Auto-trigger Email & Push Notification status update to ticket owner'}
                </span>
              </div>
              <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-[11px] text-tm-text-muted">
                <span className="flex items-center gap-1">
                  <Mail className="w-3 h-3 text-tm-accent" />
                  <span>
                    {deliverableEmail
                      ? ticket.requesterEmail
                      : language === 'hi'
                        ? 'ईमेल उपलब्ध नहीं (केवल पुश अलर्ट)'
                        : 'No owner email (Push alert only)'}
                  </span>
                </span>
                <span>·</span>
                <span>
                  {language === 'hi' ? 'स्थिति अपडेट:' : 'Status:'}{' '}
                  <strong className="text-tm-text">
                    {language === 'hi'
                      ? `${STATUS_META[ticket.status].labelHi} → ${STATUS_META[nextStatus].labelHi}`
                      : `${STATUS_META[ticket.status].labelEn} → ${STATUS_META[nextStatus].labelEn}`}
                  </strong>
                </span>
              </div>
            </div>
          </label>
        </div>
      )}

      {/* Last Notification Dispatch Receipt */}
      {lastDispatch && (
        <div className="bg-tm-surface border border-tm-border rounded-xl px-3.5 py-2.5 text-[11px] flex flex-wrap items-center justify-between gap-2">
          <div className="flex flex-wrap items-center gap-2">
            <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400 shrink-0" />
            <span className="font-bold text-tm-text">
              {language === 'hi' ? 'अंतिम सूचना स्थिति:' : 'Last Owner Alert:'}
            </span>
            <span
              className={`px-1.5 py-0.5 rounded font-bold ${
                lastDispatch.pushDispatched
                  ? 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-300'
                  : 'bg-slate-500/15 text-tm-text-muted'
              }`}
            >
              Push: {lastDispatch.pushDispatched ? 'Sent' : 'Skipped'}
            </span>
            <span
              className={`px-1.5 py-0.5 rounded font-bold ${
                lastDispatch.emailSent
                  ? 'bg-sky-500/15 text-sky-700 dark:text-sky-300'
                  : 'bg-amber-500/15 text-amber-700 dark:text-amber-300'
              }`}
            >
              Email:{' '}
              {lastDispatch.emailSent
                ? `Delivered (${lastDispatch.emailProvider.toUpperCase()})`
                : lastDispatch.emailNote || 'Queued / Gateway unconfigured'}
            </span>
          </div>
          <span className="text-tm-text-muted">
            {new Date(lastDispatch.dispatchedAt).toLocaleString()}
          </span>
        </div>
      )}

      {/* Submit Action */}
      <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
        <span className="text-[11px] text-tm-text-muted">
          {!isInternalNote && resources.length > 0
            ? language === 'hi'
              ? `${resources.length} सहायक लिंक उत्तर के साथ भेजे जाएंगे`
              : `${resources.length} supporting resource link${resources.length > 1 ? 's' : ''} attached`
            : ''}
        </span>
        <button
          type="submit"
          disabled={isSubmitting}
          className="px-5 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 disabled:opacity-55 text-white text-xs font-black flex items-center gap-1.5 shadow-sm transition-all"
        >
          <Send className="w-3.5 h-3.5" />
          <span>
            {isSubmitting
              ? language === 'hi'
                ? 'उत्तर एवं सूचना भेजी जा रही है...'
                : 'Sending Response & Alerts...'
              : isInternalNote
                ? language === 'hi'
                  ? 'आंतरिक नोट सहेजें'
                  : 'Save Internal Note'
                : language === 'hi'
                  ? 'उत्तर सबमिट करें व सूचना भेजें'
                  : 'Submit Answer & Notify Owner'}
          </span>
        </button>
      </div>
    </form>

      {/* In-App Lightbox Modal for Ticket Screenshot / Payment Confirmation Inspection */}
      {previewAttachment && isSafeTicketImageSrc(previewAttachment.dataUrl) && (
        <div
          role="dialog"
          aria-modal="true"
          className="fixed inset-0 z-50 bg-black/80 backdrop-blur-sm flex items-center justify-center p-4"
          onClick={() => setPreviewAttachment(null)}
        >
          <div
            className="bg-tm-surface border border-tm-border rounded-2xl max-w-3xl w-full overflow-hidden shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between gap-3 px-4 py-3 border-b border-tm-border">
              <div className="flex items-center gap-2 min-w-0">
                <span
                  className={`px-2 py-0.5 rounded text-[10px] font-black uppercase shrink-0 ${
                    previewAttachment.kind === 'payment_confirmation'
                      ? 'bg-emerald-600 text-white'
                      : 'bg-sky-600 text-white'
                  }`}
                >
                  {previewAttachment.kind === 'payment_confirmation'
                    ? language === 'hi'
                      ? 'पेमेंट रसीद'
                      : 'Payment Confirmation'
                    : language === 'hi'
                      ? 'स्क्रीनशॉट'
                      : 'Screenshot'}
                </span>
                <span className="text-xs sm:text-sm font-bold text-tm-text truncate">
                  {previewAttachment.name}
                </span>
              </div>
              <button
                type="button"
                onClick={() => setPreviewAttachment(null)}
                className="p-1.5 rounded-lg hover:bg-tm-bg text-tm-text-muted hover:text-tm-text"
                aria-label="Close image preview"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="bg-black/90 flex items-center justify-center p-3 max-h-[75vh] overflow-auto">
              <img
                src={previewAttachment.dataUrl}
                alt={previewAttachment.name}
                referrerPolicy="no-referrer"
                className="max-w-full max-h-[68vh] object-contain rounded-lg"
              />
            </div>
          </div>
        </div>
      )}
    </>
  );
};

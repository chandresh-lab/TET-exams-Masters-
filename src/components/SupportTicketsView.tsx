import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertTriangle,
  BadgeCheck,
  BellRing,
  CheckCircle2,
  Clock,
  CreditCard,
  Download,
  Edit3,
  ExternalLink,
  Filter,
  Image as ImageIcon,
  KeyRound,
  Link2,
  Lock,
  Mail,
  MessageSquare,
  Paperclip,
  Phone,
  PlusCircle,
  Receipt,
  RefreshCw,
  Search,
  Send,
  ShieldAlert,
  ShieldCheck,
  Sparkles,
  Ticket,
  Trash2,
  Upload,
  UserCheck,
  UserPlus,
  Users,
  X,
  ZoomIn,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { useLanguage } from '../context/LanguageContext';
import {
  AuthorizedTicketStaff,
  PaymentPlanConfig,
  SupportTicket,
  TicketAttachment,
  TicketCategory,
  TicketPriority,
  TicketStatus,
  UserProfile,
} from '../types';
import {
  batchClassifySupportTickets,
  classifySupportTicketWithAi,
  deleteSupportTicket,
  fetchAllSupportTickets,
  fetchAuthorizedStaffList,
  fetchTicketingSettings,
  removeAuthorizedStaff,
  submitSupportTicket,
  updateAuthorizedStaff,
  updateSupportTicket,
  updateTicketingSettings,
  upsertAuthorizedStaff,
} from '../services/ticketService';
import { dispatchOtpNotificationAsync, verifyOtpCodeAsync } from '../utils/otpService';
import { downloadSupportTicketsCsv } from '../utils/ticketCsvExport';
import { DEFAULT_PRO_PLANS, fetchLivePaymentSettings } from '../utils/paymentConfig';
import {
  MAX_TICKET_ATTACHMENTS,
  compressTicketImageFile,
  createSamplePlaceholderAttachment,
  isSafeTicketImageSrc,
} from '../utils/ticketAttachments';
import { STORAGE_KEYS } from '../utils/cloudSync';
import { getAllUsers } from '../firebase/db';
import { SelectDropdown } from './DropdownMenu';
import { AdminResponseForm } from './AdminResponseForm';

interface SupportTicketsViewProps {
  embeddedInAdmin?: boolean;
  registeredUsers?: UserProfile[];
  onOpenAuth?: () => void;
  onNotify?: (msg: string, type?: 'success' | 'error') => void;
}

const STATUS_META: Record<
  TicketStatus,
  { labelEn: string; labelHi: string; badgeClass: string; dotClass: string }
> = {
  open: {
    labelEn: 'Open',
    labelHi: 'नया (Open)',
    badgeClass: 'bg-sky-500/15 text-sky-700 dark:text-sky-300 border-sky-500/35',
    dotClass: 'bg-sky-500',
  },
  in_progress: {
    labelEn: 'In Progress',
    labelHi: 'प्रगति पर',
    badgeClass: 'bg-amber-500/15 text-amber-800 dark:text-amber-300 border-amber-500/35',
    dotClass: 'bg-amber-500',
  },
  waiting_user: {
    labelEn: 'Waiting Candidate',
    labelHi: 'अभ्यर्थी प्रतीक्षा',
    badgeClass: 'bg-purple-500/15 text-purple-700 dark:text-purple-300 border-purple-500/35',
    dotClass: 'bg-purple-500',
  },
  resolved: {
    labelEn: 'Resolved / Answered',
    labelHi: 'समाधान पूर्ण',
    badgeClass: 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 border-emerald-500/35',
    dotClass: 'bg-emerald-500',
  },
  closed: {
    labelEn: 'Closed',
    labelHi: 'बंद (Closed)',
    badgeClass: 'bg-slate-500/15 text-slate-700 dark:text-slate-300 border-slate-500/35',
    dotClass: 'bg-slate-400',
  },
};

const PRIORITY_META: Record<
  TicketPriority,
  { labelEn: string; labelHi: string; badgeClass: string; dotClass: string }
> = {
  low: {
    labelEn: 'Low',
    labelHi: 'सामान्य (Low)',
    badgeClass: 'bg-slate-500/10 text-tm-text-muted border-tm-border',
    dotClass: 'bg-slate-400',
  },
  medium: {
    labelEn: 'Medium',
    labelHi: 'मध्यम (Medium)',
    badgeClass: 'bg-sky-500/10 text-sky-700 dark:text-sky-300 border-sky-500/30',
    dotClass: 'bg-sky-500',
  },
  high: {
    labelEn: 'High',
    labelHi: 'उच्च (High)',
    badgeClass: 'bg-orange-500/15 text-orange-700 dark:text-orange-300 border-orange-500/35',
    dotClass: 'bg-orange-500',
  },
  urgent: {
    labelEn: 'Urgent',
    labelHi: 'अति आवश्यक (Urgent)',
    badgeClass: 'bg-red-500/15 text-red-700 dark:text-red-300 border-red-500/40',
    dotClass: 'bg-red-500',
  },
};

const CATEGORY_META: Record<TicketCategory, { labelEn: string; labelHi: string }> = {
  exam_doubt: { labelEn: 'Exam / Question Doubt', labelHi: 'परीक्षा / प्रश्न संदेह' },
  payment_pro: { labelEn: 'PRO Plan & Payment', labelHi: 'PRO प्लान व भुगतान' },
  technical_bug: { labelEn: 'Technical / App Issue', labelHi: 'तकनीकी / ऐप समस्या' },
  account_otp: { labelEn: 'Account / OTP Login', labelHi: 'खाता / OTP लॉगिन' },
  feedback: { labelEn: 'Suggestion / Feedback', labelHi: 'सुझाव / फ़ीडबैक' },
  other: { labelEn: 'Other Support', labelHi: 'अन्य सहायता' },
};

export const SupportTicketsView: React.FC<SupportTicketsViewProps> = ({
  embeddedInAdmin = false,
  registeredUsers,
  onOpenAuth,
  onNotify,
}) => {
  const { currentUser, isAdmin, ticketAccess, refreshTicketAccess, updateProfile } = useAuth();
  const { language } = useLanguage();

  const [subTab, setSubTab] = useState<'desk' | 'staff' | 'raise'>(
    embeddedInAdmin ? 'desk' : ticketAccess.canAccessTickets ? 'desk' : 'raise'
  );

  // Live PRO Plans for payment confirmation requests & admin assignment
  const [availablePlans, setAvailablePlans] = useState<PaymentPlanConfig[]>(DEFAULT_PRO_PLANS);

  // Raise Ticket Form state (all authenticated users)
  const [subject, setSubject] = useState('');
  const [category, setCategory] = useState<TicketCategory>('exam_doubt');
  const [priority, setPriority] = useState<TicketPriority>('medium');
  const [relatedExam, setRelatedExam] = useState('UPTET');
  const [description, setDescription] = useState('');
  const [attachments, setAttachments] = useState<TicketAttachment[]>([]);
  const [isProcessingAttachment, setIsProcessingAttachment] = useState(false);
  const [attachmentError, setAttachmentError] = useState<string | null>(null);
  const [includePaymentConfirmation, setIncludePaymentConfirmation] = useState(false);
  const [selectedPlanId, setSelectedPlanId] = useState('annual');
  const [paymentMethod, setPaymentMethod] = useState<'upi' | 'card_bank'>('upi');
  const [transactionRef, setTransactionRef] = useState('');
  const [previewTicketImage, setPreviewTicketImage] = useState<TicketAttachment | null>(null);
  const screenshotInputRef = useRef<HTMLInputElement | null>(null);
  const receiptInputRef = useRef<HTMLInputElement | null>(null);

  const [isSubmittingTicket, setIsSubmittingTicket] = useState(false);
  const [submitNotice, setSubmitNotice] = useState<{
    ok: boolean;
    ticketNumber?: string;
    message: string;
    aiSummary?: string;
  } | null>(null);

  // Session OTP upgrade helper (for legacy pre-update browser sessions without token)
  const [otpRequested, setOtpRequested] = useState(false);
  const [otpPreviewHint, setOtpPreviewHint] = useState<string | null>(null);
  const [otpCodeInput, setOtpCodeInput] = useState('');
  const [isVerifyingSessionOtp, setIsVerifyingSessionOtp] = useState(false);
  const [sessionOtpError, setSessionOtpError] = useState<string | null>(null);

  // Admin & Authorized Persons Desk state
  const [tickets, setTickets] = useState<SupportTicket[]>([]);
  const [activeStaff, setActiveStaff] = useState<AuthorizedTicketStaff[]>([]);
  const [counts, setCounts] = useState({
    total: 0,
    open: 0,
    in_progress: 0,
    waiting_user: 0,
    resolved: 0,
    closed: 0,
  });
  const [isLoadingTickets, setIsLoadingTickets] = useState(false);
  const [deskError, setDeskError] = useState<string | null>(null);
  const [isBatchClassifying, setIsBatchClassifying] = useState(false);
  const [classifyingTicketId, setClassifyingTicketId] = useState<string | null>(null);
  const [autoAiEmailReply, setAutoAiEmailReply] = useState(false);
  const [isUpdatingAutoReply, setIsUpdatingAutoReply] = useState(false);

  // Filters & Workflow Sort
  const [searchQuery, setSearchQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState<'all' | TicketStatus>('all');
  const [priorityFilter, setPriorityFilter] = useState<'all' | TicketPriority>('all');
  const [categoryFilter, setCategoryFilter] = useState<'all' | TicketCategory>('all');
  const [queueSortMode, setQueueSortMode] = useState<'ai_priority' | 'recent'>('ai_priority');
  const [selectedTicketId, setSelectedTicketId] = useState<string | null>(null);

  // Ticket Edit Form state
  const [editSubject, setEditSubject] = useState('');
  const [editDescription, setEditDescription] = useState('');
  const [editStatus, setEditStatus] = useState<TicketStatus>('open');
  const [editPriority, setEditPriority] = useState<TicketPriority>('medium');
  const [editCategory, setEditCategory] = useState<TicketCategory>('other');
  const [editRelatedExam, setEditRelatedExam] = useState('');
  const [editAssignedToUid, setEditAssignedToUid] = useState('');
  const [editResolutionSummary, setEditResolutionSummary] = useState('');
  const [isSavingTicketEdit, setIsSavingTicketEdit] = useState(false);

  // Authorized Staff Registry state (Admin-only)
  const [allStaffList, setAllStaffList] = useState<AuthorizedTicketStaff[]>([]);
  const [candidatePool, setCandidatePool] = useState<UserProfile[]>(registeredUsers || []);
  const [isLoadingStaff, setIsLoadingStaff] = useState(false);
  const [staffPickerUid, setStaffPickerUid] = useState('');
  const [staffEmail, setStaffEmail] = useState('');
  const [staffMobile, setStaffMobile] = useState('');
  const [staffFullName, setStaffFullName] = useState('');
  const [staffDesignation, setStaffDesignation] = useState('Support Executive');
  const [staffCanEdit, setStaffCanEdit] = useState(true);
  const [staffCanAnswer, setStaffCanAnswer] = useState(true);
  const [isSavingStaff, setIsSavingStaff] = useState(false);

  // In-app delete confirmation modal
  const [confirmDeleteTicket, setConfirmDeleteTicket] = useState<SupportTicket | null>(null);
  const [confirmRemoveStaff, setConfirmRemoveStaff] = useState<AuthorizedTicketStaff | null>(null);
  const [localBanner, setLocalBanner] = useState<{ type: 'success' | 'error'; text: string } | null>(
    null
  );

  const notify = (text: string, type: 'success' | 'error' = 'success') => {
    setLocalBanner({ type, text });
    onNotify?.(text, type);
    setTimeout(() => setLocalBanner(null), 4500);
  };

  useEffect(() => {
    let active = true;
    void fetchLivePaymentSettings()
      .then((cfg) => {
        if (!active || !Array.isArray(cfg?.plans) || cfg.plans.length === 0) return;
        const enabled = cfg.plans.filter((p) => p.enabled !== false);
        if (enabled.length > 0) {
          setAvailablePlans(enabled);
          setSelectedPlanId((prev) =>
            enabled.some((p) => p.id === prev) ? prev : enabled[0].id
          );
        }
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    if (registeredUsers && registeredUsers.length > 0) {
      setCandidatePool(registeredUsers);
    }
  }, [registeredUsers]);

  useEffect(() => {
    if (ticketAccess.canAccessTickets && !embeddedInAdmin && subTab === 'raise') {
      setSubTab('desk');
    }
  }, [ticketAccess.canAccessTickets, embeddedInAdmin]);

  const loadTicketDesk = async () => {
    if (!ticketAccess.canAccessTickets) return;
    setIsLoadingTickets(true);
    setDeskError(null);
    try {
      const res = await fetchAllSupportTickets();
      if (!res.ok) {
        setDeskError(
          res.error ||
            (language === 'hi'
              ? 'केवल एडमिन और अधिकृत व्यक्ति ही टिकट देख सकते हैं।'
              : 'Only Admin and Authorized Persons can access tickets.')
        );
        setTickets([]);
        return;
      }
      setTickets(res.tickets);
      setActiveStaff(res.activeStaff);
      if (res.counts) setCounts(res.counts);
      if (!selectedTicketId && res.tickets.length > 0) {
        setSelectedTicketId(res.tickets[0].id);
      } else if (selectedTicketId && !res.tickets.some((t) => t.id === selectedTicketId)) {
        setSelectedTicketId(res.tickets[0]?.id || null);
      }
      const settingsRes = await fetchTicketingSettings();
      if (settingsRes.ok && settingsRes.settings) {
        setAutoAiEmailReply(Boolean(settingsRes.settings.autoAiEmailReply));
      }
    } finally {
      setIsLoadingTickets(false);
    }
  };

  const loadStaffRegistry = async () => {
    if (!ticketAccess.canManageStaff) return;
    setIsLoadingStaff(true);
    try {
      const [staffRes, usersRes] = await Promise.all([
        fetchAuthorizedStaffList(),
        registeredUsers && registeredUsers.length > 0
          ? Promise.resolve(registeredUsers)
          : getAllUsers().catch(() => []),
      ]);
      if (staffRes.ok) {
        setAllStaffList(staffRes.staff);
      }
      if (usersRes.length > 0) {
        setCandidatePool(usersRes);
      }
    } finally {
      setIsLoadingStaff(false);
    }
  };

  useEffect(() => {
    if (ticketAccess.canAccessTickets) {
      void loadTicketDesk();
    }
    if (ticketAccess.canManageStaff) {
      void loadStaffRegistry();
    }
  }, [ticketAccess.canAccessTickets, ticketAccess.canManageStaff]);

  const selectedTicket = useMemo(
    () => tickets.find((t) => t.id === selectedTicketId) || null,
    [tickets, selectedTicketId]
  );

  useEffect(() => {
    if (!selectedTicket) return;
    setEditSubject(selectedTicket.subject || '');
    setEditDescription(selectedTicket.description || '');
    setEditStatus(selectedTicket.status || 'open');
    setEditPriority(selectedTicket.priority || 'medium');
    setEditCategory(selectedTicket.category || 'other');
    setEditRelatedExam(selectedTicket.relatedExam || '');
    setEditAssignedToUid(selectedTicket.assignedToUid || '');
    setEditResolutionSummary(selectedTicket.resolutionSummary || '');
  }, [selectedTicket?.id, selectedTicket?.updatedAt]);

  const filteredTickets = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    const fallbackPriorityScore: Record<TicketPriority, number> = {
      urgent: 90,
      high: 70,
      medium: 45,
      low: 20,
    };

    const list = tickets.filter((t) => {
      if (statusFilter !== 'all' && t.status !== statusFilter) return false;
      if (priorityFilter !== 'all' && t.priority !== priorityFilter) return false;
      if (categoryFilter !== 'all' && t.category !== categoryFilter) return false;
      if (!q) return true;
      return (
        t.ticketNumber.toLowerCase().includes(q) ||
        t.subject.toLowerCase().includes(q) ||
        t.requesterName.toLowerCase().includes(q) ||
        t.requesterEmail.toLowerCase().includes(q) ||
        (t.requesterMobile || '').toLowerCase().includes(q) ||
        (t.assignedToName || '').toLowerCase().includes(q) ||
        (t.aiClassification?.categoryLabel || '').toLowerCase().includes(q) ||
        (t.aiClassification?.workflowQueue || '').toLowerCase().includes(q) ||
        (t.aiClassification?.keywords || []).some((k) => k.toLowerCase().includes(q))
      );
    });

    return [...list].sort((a, b) => {
      if (queueSortMode === 'ai_priority') {
        const aDone = a.status === 'resolved' || a.status === 'closed' ? 1 : 0;
        const bDone = b.status === 'resolved' || b.status === 'closed' ? 1 : 0;
        if (aDone !== bDone) return aDone - bDone;

        const aScore = a.aiClassification?.urgencyScore ?? fallbackPriorityScore[a.priority] ?? 45;
        const bScore = b.aiClassification?.urgencyScore ?? fallbackPriorityScore[b.priority] ?? 45;
        if (aScore !== bScore) return bScore - aScore;
      }
      return (
        new Date(b.updatedAt || b.createdAt).getTime() -
        new Date(a.updatedAt || a.createdAt).getTime()
      );
    });
  }, [tickets, searchQuery, statusFilter, priorityFilter, categoryFilter, queueSortMode]);

  const unclassifiedCount = useMemo(
    () =>
      tickets.filter((t) => !t.aiClassification || t.aiClassificationStatus !== 'classified')
        .length,
    [tickets]
  );

  const handleRequestSessionOtp = async () => {
    if (!currentUser) return;
    setSessionOtpError(null);
    const res = await dispatchOtpNotificationAsync({
      channel: 'both',
      purpose: 'login_2fa',
      recipientEmail: currentUser.email,
      recipientMobile: currentUser.mobile,
    });
    if (!res.success) {
      setSessionOtpError(language === 'hi' ? res.messageHi : res.messageEn);
      return;
    }
    setOtpRequested(true);
    setOtpPreviewHint(res.code ? `OTP: ${res.code}` : null);
  };

  const handleVerifySessionOtp = async (e: React.FormEvent) => {
    e.preventDefault();
    if (isVerifyingSessionOtp) return;
    setSessionOtpError(null);
    setIsVerifyingSessionOtp(true);
    try {
      const check = await verifyOtpCodeAsync(otpCodeInput, 'login_2fa');
      if (!check.valid) {
        setSessionOtpError(
          language === 'hi'
            ? check.messageHi || 'अमान्य OTP'
            : check.messageEn || 'Invalid OTP'
        );
        return;
      }
      setOtpRequested(false);
      setOtpCodeInput('');
      setOtpPreviewHint(null);
      const access = await refreshTicketAccess();
      notify(
        access.canAccessTickets
          ? language === 'hi'
            ? 'सत्र सत्यापित! टिकट डेस्क अनलॉक हो गया।'
            : 'Session verified! Ticket Desk unlocked.'
          : language === 'hi'
            ? 'सत्र सत्यापित हो गया है।'
            : 'Verified session active!'
      );
    } finally {
      setIsVerifyingSessionOtp(false);
    }
  };

  const handleScreenshotFileChange = async (
    e: React.ChangeEvent<HTMLInputElement>,
    kind: 'screenshot' | 'payment_confirmation'
  ) => {
    const files = Array.from(e.target.files || []);
    e.target.value = '';
    if (files.length === 0) return;
    setAttachmentError(null);

    const remainingSlots = MAX_TICKET_ATTACHMENTS - attachments.length;
    if (remainingSlots <= 0) {
      setAttachmentError(
        language === 'hi'
          ? `अधिकतम ${MAX_TICKET_ATTACHMENTS} छवियाँ ही संलग्न की जा सकती हैं।`
          : `Maximum ${MAX_TICKET_ATTACHMENTS} images can be attached per ticket.`
      );
      return;
    }

    setIsProcessingAttachment(true);
    try {
      const added: TicketAttachment[] = [];
      for (const file of files.slice(0, remainingSlots)) {
        const compressed = await compressTicketImageFile(file, kind);
        added.push(compressed);
      }
      if (added.length > 0) {
        setAttachments((prev) => [...prev, ...added].slice(0, MAX_TICKET_ATTACHMENTS));
        if (kind === 'payment_confirmation') {
          setIncludePaymentConfirmation(true);
        }
      }
    } catch (err: any) {
      setAttachmentError(err?.message || 'Unable to process selected image.');
    } finally {
      setIsProcessingAttachment(false);
    }
  };

  const handleInsertSampleImage = async (kind: 'screenshot' | 'payment_confirmation') => {
    if (isProcessingAttachment) return;
    setAttachmentError(null);
    if (attachments.length >= MAX_TICKET_ATTACHMENTS) {
      setAttachmentError(
        language === 'hi'
          ? `अधिकतम ${MAX_TICKET_ATTACHMENTS} छवियाँ ही संलग्न की जा सकती हैं।`
          : `Maximum ${MAX_TICKET_ATTACHMENTS} images can be attached per ticket.`
      );
      return;
    }
    setIsProcessingAttachment(true);
    try {
      const sample = await createSamplePlaceholderAttachment(kind);
      setAttachments((prev) => [...prev, sample].slice(0, MAX_TICKET_ATTACHMENTS));
      if (kind === 'payment_confirmation') {
        setIncludePaymentConfirmation(true);
      }
    } catch (err: any) {
      setAttachmentError(err?.message || 'Could not generate sample attachment.');
    } finally {
      setIsProcessingAttachment(false);
    }
  };

  const handleRemoveAttachment = (id: string) => {
    setAttachments((prev) => prev.filter((item) => item.id !== id));
    setAttachmentError(null);
  };

  const handleCreateTicket = async (e: React.FormEvent) => {
    e.preventDefault();
    if (isSubmittingTicket || isProcessingAttachment) return;
    setSubmitNotice(null);
    setAttachmentError(null);

    const paymentProofAttachment = attachments.find((a) => a.kind === 'payment_confirmation');
    const attachPaymentMeta = includePaymentConfirmation || Boolean(paymentProofAttachment);

    setIsSubmittingTicket(true);
    try {
      const res = await submitSupportTicket({
        subject,
        description,
        category,
        priority,
        relatedExam,
        ...(attachments.length > 0 ? { attachments } : {}),
        ...(attachPaymentMeta
          ? {
              paymentVerification: {
                selectedPlanId,
                paymentMethod,
                transactionRef: transactionRef.trim() || undefined,
                attachmentId: paymentProofAttachment?.id,
              },
            }
          : {}),
      });
      if (!res.ok) {
        setSubmitNotice({
          ok: false,
          message:
            (language === 'hi' ? res.messageHi : res.messageEn) ||
            'Failed to submit support ticket.',
        });
        return;
      }
      const aiSummary = res.aiClassification
        ? language === 'hi'
          ? `AI वर्गीकरण: ${res.aiClassification.categoryLabel} · कतार: ${res.aiClassification.workflowQueue}`
          : `Auto-routed via AI: ${res.aiClassification.categoryLabel} · Queue: ${res.aiClassification.workflowQueue}`
        : undefined;
      setSubmitNotice({
        ok: true,
        ticketNumber: res.ticketNumber,
        aiSummary,
        message:
          (language === 'hi' ? res.messageHi : res.messageEn) ||
          `Support ticket ${res.ticketNumber} submitted.`,
      });
      setSubject('');
      setDescription('');
      setAttachments([]);
      setTransactionRef('');
      setIncludePaymentConfirmation(false);
      if (ticketAccess.canAccessTickets) {
        await loadTicketDesk();
      }
    } finally {
      setIsSubmittingTicket(false);
    }
  };

  const handleBatchClassifyQueue = async () => {
    if (!ticketAccess.canEditTickets || isBatchClassifying) return;
    setIsBatchClassifying(true);
    try {
      const res = await batchClassifySupportTickets(undefined, true);
      if (!res.ok) {
        notify(res.error || 'AI triage failed.', 'error');
        return;
      }
      if (res.classifiedCount === 0 && res.failedCount === 0) {
        notify(
          language === 'hi'
            ? 'सभी सक्रिय टिकट पहले से AI द्वारा वर्गीकृत हैं।'
            : res.message || 'All active tickets are already classified.'
        );
        return;
      }
      if (res.tickets.length > 0) {
        const map = new Map(res.tickets.map((t) => [t.id, t]));
        setTickets((prev) => prev.map((t) => map.get(t.id) || t));
      }
      notify(
        language === 'hi'
          ? `AI ट्रायाज पूर्ण: ${res.classifiedCount} टिकट वर्गीकृत${res.failedCount ? `, ${res.failedCount} विफल` : ''}।`
          : `AI Auto-Triage complete: ${res.classifiedCount} classified${res.failedCount ? `, ${res.failedCount} failed` : ''}.`
      );
      void loadTicketDesk();
    } finally {
      setIsBatchClassifying(false);
    }
  };

  const handleToggleAutoAiEmailReply = async () => {
    if (!(isAdmin || ticketAccess.isAdmin) || isUpdatingAutoReply) return;
    setIsUpdatingAutoReply(true);
    try {
      const nextVal = !autoAiEmailReply;
      const res = await updateTicketingSettings({ autoAiEmailReply: nextVal });
      if (!res.ok || !res.settings) {
        notify(res.error || 'Failed to update Auto AI Email Reply setting.', 'error');
        return;
      }
      setAutoAiEmailReply(Boolean(res.settings.autoAiEmailReply));
      notify(
        res.settings.autoAiEmailReply
          ? language === 'hi'
            ? 'स्वचालित AI ईमेल उत्तर चालू (ON) कर दिया गया।'
            : 'Auto AI Email Reply is now ON for incoming tickets.'
          : language === 'hi'
            ? 'स्वचालित AI ईमेल उत्तर बंद (OFF) कर दिया गया।'
            : 'Auto AI Email Reply is now OFF.'
      );
    } finally {
      setIsUpdatingAutoReply(false);
    }
  };

  const handleDownloadCsv = () => {
    if (!(isAdmin || ticketAccess.isAdmin)) {
      notify(
        language === 'hi'
          ? 'केवल एडमिन ही CSV रिपोर्ट डाउनलोड कर सकते हैं।'
          : 'Only Admins can download the CSV report.',
        'error'
      );
      return;
    }
    if (filteredTickets.length === 0) {
      notify(
        language === 'hi'
          ? 'CSV निर्यात करने के लिए कोई टिकट उपलब्ध नहीं है।'
          : 'No tickets match your current filters to export.',
        'error'
      );
      return;
    }
    const { filename, rowCount } = downloadSupportTicketsCsv(filteredTickets);
    notify(
      language === 'hi'
        ? `${rowCount} टिकट व उत्तर CSV में डाउनलोड किए गए (${filename})।`
        : `Exported ${rowCount} ticket${rowCount === 1 ? '' : 's'} & responses to ${filename}.`
    );
  };

  const handleClassifySingleTicket = async (ticketId: string) => {
    if (!ticketAccess.canEditTickets || classifyingTicketId) return;
    setClassifyingTicketId(ticketId);
    try {
      const res = await classifySupportTicketWithAi(ticketId, true);
      if (!res.ok || !res.ticket) {
        notify(res.error || 'AI classification failed.', 'error');
        void loadTicketDesk();
        return;
      }
      setTickets((prev) => prev.map((t) => (t.id === res.ticket!.id ? res.ticket! : t)));
      notify(
        language === 'hi'
          ? `AI वर्गीकरण: ${res.aiClassification?.categoryLabel || res.ticket.category} (${res.ticket.priority.toUpperCase()}) लागू किया गया।`
          : `AI routed ticket to ${res.aiClassification?.categoryLabel || res.ticket.category} (${res.ticket.priority.toUpperCase()} priority).`
      );
    } finally {
      setClassifyingTicketId(null);
    }
  };

  const handleSaveTicketEdits = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedTicket || !ticketAccess.canEditTickets || isSavingTicketEdit) return;
    setIsSavingTicketEdit(true);
    try {
      const res = await updateSupportTicket(selectedTicket.id, {
        subject: editSubject,
        description: editDescription,
        status: editStatus,
        priority: editPriority,
        category: editCategory,
        relatedExam: editRelatedExam,
        assignedToUid: editAssignedToUid,
        resolutionSummary: editResolutionSummary,
      });
      if (!res.ok || !res.ticket) {
        notify(res.error || 'Failed to update ticket.', 'error');
        return;
      }
      setTickets((prev) => prev.map((t) => (t.id === res.ticket!.id ? res.ticket! : t)));
      notify(
        language === 'hi'
          ? `टिकट ${res.ticket.ticketNumber} सफलतापूर्वक अपडेट हुआ।`
          : `Ticket ${res.ticket.ticketNumber} updated.`
      );
      void loadTicketDesk();
    } finally {
      setIsSavingTicketEdit(false);
    }
  };

  const handleConfirmDeleteTicket = async () => {
    if (!confirmDeleteTicket) return;
    const target = confirmDeleteTicket;
    setConfirmDeleteTicket(null);
    const res = await deleteSupportTicket(target.id);
    if (!res.ok) {
      notify(res.error || 'Failed to delete ticket.', 'error');
      return;
    }
    setTickets((prev) => prev.filter((t) => t.id !== target.id));
    if (selectedTicketId === target.id) {
      setSelectedTicketId(null);
    }
    notify(
      language === 'hi'
        ? `टिकट ${target.ticketNumber} स्थायी रूप से हटा दिया गया।`
        : `Ticket ${target.ticketNumber} deleted.`
    );
    void loadTicketDesk();
  };

  const handlePickCandidateForStaff = (uid: string) => {
    setStaffPickerUid(uid);
    const u = candidatePool.find((item) => item.uid === uid);
    if (u) {
      setStaffEmail(u.email || '');
      setStaffMobile(u.mobile || '');
      setStaffFullName(u.fullName || '');
    }
  };

  const handleAuthorizeStaffSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!ticketAccess.canManageStaff || isSavingStaff) return;
    setIsSavingStaff(true);
    try {
      const res = await upsertAuthorizedStaff({
        uid: staffPickerUid || undefined,
        email: staffEmail.trim(),
        mobile: staffMobile.trim() || undefined,
        fullName: staffFullName.trim(),
        designation: staffDesignation.trim() || 'Support Executive',
        canEdit: staffCanEdit,
        canAnswer: staffCanAnswer,
        active: true,
      });
      if (!res.ok || !res.staff) {
        notify(res.error || 'Failed to authorize support staff.', 'error');
        return;
      }
      setStaffPickerUid('');
      setStaffEmail('');
      setStaffMobile('');
      setStaffFullName('');
      setStaffDesignation('Support Executive');
      setStaffCanEdit(true);
      setStaffCanAnswer(true);
      notify(
        language === 'hi'
          ? `${res.staff.fullName} को टिकट प्रबंधन के लिए अधिकृत किया गया।`
          : `${res.staff.fullName} authorized for support tickets.`
      );
      await Promise.all([loadStaffRegistry(), loadTicketDesk()]);
    } finally {
      setIsSavingStaff(false);
    }
  };

  const handleToggleStaffFlag = async (
    staff: AuthorizedTicketStaff,
    field: 'active' | 'canEdit' | 'canAnswer'
  ) => {
    const res = await updateAuthorizedStaff(staff.uid, {
      [field]: !staff[field],
    });
    if (!res.ok || !res.staff) {
      notify(res.error || 'Failed to update staff permissions.', 'error');
      return;
    }
    setAllStaffList((prev) => prev.map((s) => (s.uid === staff.uid ? res.staff! : s)));
    notify(
      language === 'hi'
        ? `${staff.fullName} के अधिकार अपडेट किए गए।`
        : `Updated permissions for ${staff.fullName}.`
    );
    void loadTicketDesk();
  };

  const handleConfirmRemoveStaff = async () => {
    if (!confirmRemoveStaff) return;
    const target = confirmRemoveStaff;
    setConfirmRemoveStaff(null);
    const res = await removeAuthorizedStaff(target.uid);
    if (!res.ok) {
      notify(res.error || 'Failed to revoke authorization.', 'error');
      return;
    }
    setAllStaffList((prev) => prev.filter((s) => s.uid !== target.uid));
    notify(
      language === 'hi'
        ? `${target.fullName} से टिकट अधिकार वापस ले लिए गए।`
        : `Revoked ticket authorization for ${target.fullName}.`
    );
    void loadTicketDesk();
  };

  return (
    <div className="space-y-6 pb-16">
      {/* Header Banner */}
      {!embeddedInAdmin && (
        <div className="bg-tm-surface border border-tm-border rounded-3xl p-5 sm:p-6 flex flex-col md:flex-row items-start md:items-center justify-between gap-4 shadow-sm">
          <div className="flex items-start gap-3.5">
            <div className="w-12 h-12 rounded-2xl bg-tm-accent/15 border border-tm-accent/35 flex items-center justify-center text-tm-accent shrink-0">
              <Ticket className="w-6 h-6" />
            </div>
            <div>
              <div className="flex flex-wrap items-center gap-2">
                <h1 className="text-xl sm:text-2xl font-black text-tm-text">
                  {language === 'hi'
                    ? 'सपोर्ट एवं सहायता टिकट प्रणाली'
                    : 'Support & Helpdesk Ticketing'}
                </h1>
                {ticketAccess.isAdmin ? (
                  <span className="px-2 py-0.5 rounded-lg bg-red-500/15 text-red-700 dark:text-red-300 border border-red-500/35 text-[10px] font-black uppercase">
                    ADMIN FULL ACCESS
                  </span>
                ) : ticketAccess.isAuthorizedPerson ? (
                  <span className="px-2 py-0.5 rounded-lg bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 border border-emerald-500/35 text-[10px] font-black uppercase">
                    AUTHORIZED STAFF
                  </span>
                ) : (
                  <span className="px-2 py-0.5 rounded-lg bg-slate-500/15 text-tm-text-muted border border-tm-border text-[10px] font-black uppercase">
                    STRICT RBAC
                  </span>
                )}
              </div>
              <p className="text-xs sm:text-sm text-tm-text-muted mt-1">
                {language === 'hi'
                  ? 'अभ्यर्थी यहाँ सहायता टिकट दर्ज कर सकते हैं। टिकट देखने, संपादित करने, अपडेट करने और उत्तर देने का अधिकार केवल एडमिन व अधिकृत व्यक्तियों के पास है।'
                  : 'Submit support requests here. Accessing, editing, updating, and answering tickets is strictly restricted to Admin and Admin-Authorized Persons.'}
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {ticketAccess.canAccessTickets && (
              <button
                type="button"
                onClick={() => setSubTab('desk')}
                className={`px-3.5 py-2 rounded-xl text-xs font-black border transition-all flex items-center gap-1.5 ${
                  subTab === 'desk'
                    ? 'bg-tm-accent text-tm-accent-fg border-tm-accent shadow-sm'
                    : 'bg-tm-bg border-tm-border text-tm-text-soft hover:text-tm-text'
                }`}
              >
                <ShieldCheck className="w-4 h-4" />
                <span>
                  {language === 'hi' ? 'टिकट डेस्क' : 'Ticket Desk'} ({counts.total})
                </span>
              </button>
            )}

            {ticketAccess.canManageStaff && (
              <button
                type="button"
                onClick={() => setSubTab('staff')}
                className={`px-3.5 py-2 rounded-xl text-xs font-black border transition-all flex items-center gap-1.5 ${
                  subTab === 'staff'
                    ? 'bg-tm-accent text-tm-accent-fg border-tm-accent shadow-sm'
                    : 'bg-tm-bg border-tm-border text-tm-text-soft hover:text-tm-text'
                }`}
              >
                <UserCheck className="w-4 h-4" />
                <span>
                  {language === 'hi' ? 'अधिकृत व्यक्ति' : 'Authorized Staff'} ({allStaffList.length})
                </span>
              </button>
            )}

            <button
              type="button"
              onClick={() => setSubTab('raise')}
              className={`px-3.5 py-2 rounded-xl text-xs font-black border transition-all flex items-center gap-1.5 ${
                subTab === 'raise'
                  ? 'bg-tm-accent text-tm-accent-fg border-tm-accent shadow-sm'
                  : 'bg-tm-bg border-tm-border text-tm-text-soft hover:text-tm-text'
              }`}
            >
              <PlusCircle className="w-4 h-4" />
              <span>{language === 'hi' ? 'नया टिकट दर्ज करें' : 'Raise Support Ticket'}</span>
            </button>
          </div>
        </div>
      )}

      {/* Embedded Admin Sub-Tabs */}
      {embeddedInAdmin && (
        <div className="bg-tm-surface border border-tm-border rounded-2xl p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-tm-accent/15 border border-tm-accent/35 flex items-center justify-center text-tm-accent shrink-0">
              <Ticket className="w-5 h-5" />
            </div>
            <div>
              <h2 className="text-base sm:text-lg font-black text-tm-text">
                {language === 'hi'
                  ? 'सपोर्ट टिकट प्रबंधन एवं अधिकृत स्टाफ'
                  : 'Support Tickets & Authorized Personnel'}
              </h2>
              <p className="text-xs text-tm-text-muted">
                {language === 'hi'
                  ? 'केवल एडमिन और सक्रिय अधिकृत अधिकारी ही टिकट देख, संपादित, अपडेट और उत्तर दे सकते हैं।'
                  : 'Strictly restricted to Admin & active Admin-Authorized staff.'}
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => setSubTab('desk')}
              className={`px-3 py-1.5 rounded-xl text-xs font-black border transition-all flex items-center gap-1.5 ${
                subTab === 'desk'
                  ? 'bg-tm-accent text-tm-accent-fg border-tm-accent'
                  : 'bg-tm-bg border-tm-border text-tm-text-soft hover:text-tm-text'
              }`}
            >
              <MessageSquare className="w-3.5 h-3.5" />
              <span>
                {language === 'hi' ? 'टिकट सूची' : 'Tickets'} ({counts.total})
              </span>
            </button>
            {ticketAccess.canManageStaff && (
              <button
                type="button"
                onClick={() => setSubTab('staff')}
                className={`px-3 py-1.5 rounded-xl text-xs font-black border transition-all flex items-center gap-1.5 ${
                  subTab === 'staff'
                    ? 'bg-tm-accent text-tm-accent-fg border-tm-accent'
                    : 'bg-tm-bg border-tm-border text-tm-text-soft hover:text-tm-text'
                }`}
              >
                <Users className="w-3.5 h-3.5" />
                <span>
                  {language === 'hi' ? 'अधिकृत व्यक्ति प्रबंधन' : 'Authorized Persons'} ({allStaffList.length})
                </span>
              </button>
            )}
            <button
              type="button"
              onClick={() => setSubTab('raise')}
              className={`px-3 py-1.5 rounded-xl text-xs font-black border transition-all flex items-center gap-1.5 ${
                subTab === 'raise'
                  ? 'bg-tm-accent text-tm-accent-fg border-tm-accent'
                  : 'bg-tm-bg border-tm-border text-tm-text-soft hover:text-tm-text'
              }`}
            >
              <PlusCircle className="w-3.5 h-3.5" />
              <span>{language === 'hi' ? 'टेस्ट टिकट बनाएं' : 'Create Ticket'}</span>
            </button>
          </div>
        </div>
      )}

      {/* Status Toast Banner */}
      {localBanner && (
        <div
          role="status"
          className={`p-3.5 rounded-2xl border flex items-center gap-2.5 text-xs sm:text-sm font-bold ${
            localBanner.type === 'success'
              ? 'bg-emerald-500/12 border-emerald-500/40 text-emerald-800 dark:text-emerald-200'
              : 'bg-red-500/12 border-red-500/40 text-red-800 dark:text-red-200'
          }`}
        >
          {localBanner.type === 'success' ? (
            <CheckCircle2 className="w-4 h-4 shrink-0" />
          ) : (
            <AlertTriangle className="w-4 h-4 shrink-0" />
          )}
          <span>{localBanner.text}</span>
        </div>
      )}

      {/* Session Token Verification Upgrade Prompt (only when user logged in via legacy session without signed token) */}
      {currentUser && !ticketAccess.authenticated && (
        <div className="bg-amber-500/10 border border-amber-500/40 rounded-2xl p-4 sm:p-5 space-y-3">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="flex items-start gap-3">
              <KeyRound className="w-5 h-5 text-amber-600 dark:text-amber-400 shrink-0 mt-0.5" />
              <div>
                <h3 className="text-sm font-black text-tm-text">
                  {language === 'hi'
                    ? 'टिकट सिस्टम सुरक्षा सत्यापन आवश्यक'
                    : 'Ticketing Session Verification Required'}
                </h3>
                <p className="text-xs text-tm-text-soft mt-0.5">
                  {language === 'hi'
                    ? 'टिकट दर्ज करने या अधिकृत टिकट डेस्क अनलॉक करने के लिए कृपया 6-अंकों का OTP सत्यापित करें।'
                    : 'Verify a quick 6-digit OTP to activate your signed ticketing session token.'}
                </p>
              </div>
            </div>
            {!otpRequested && (
              <button
                type="button"
                onClick={() => void handleRequestSessionOtp()}
                className="px-4 py-2 rounded-xl bg-tm-accent hover:bg-tm-accent-hover text-tm-accent-fg text-xs font-black whitespace-nowrap shrink-0"
              >
                {language === 'hi' ? 'OTP भेजें' : 'Send Verification OTP'}
              </button>
            )}
          </div>

          {sessionOtpError && (
            <p className="text-xs font-bold text-red-600 dark:text-red-400">{sessionOtpError}</p>
          )}

          {otpRequested && (
            <form onSubmit={(e) => void handleVerifySessionOtp(e)} className="flex flex-wrap items-center gap-2 pt-1">
              <input
                type="text"
                inputMode="numeric"
                maxLength={6}
                value={otpCodeInput}
                onChange={(e) => setOtpCodeInput(e.target.value.replace(/[^\d]/g, ''))}
                placeholder={language === 'hi' ? '6-अंकों का OTP' : '6-digit OTP'}
                className="bg-tm-bg border border-tm-border focus:border-tm-accent rounded-xl px-3 py-2 text-xs font-mono font-bold text-tm-text w-40 focus:outline-none"
              />
              <button
                type="submit"
                disabled={isVerifyingSessionOtp || otpCodeInput.length !== 6}
                className="px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 disabled:opacity-50 text-white text-xs font-black"
              >
                {isVerifyingSessionOtp
                  ? language === 'hi'
                    ? 'सत्यापन...'
                    : 'Verifying...'
                  : language === 'hi'
                    ? 'OTP सत्यापित करें'
                    : 'Verify OTP'}
              </button>
              {otpPreviewHint && (
                <span className="text-[11px] font-mono font-bold text-tm-accent bg-tm-bg border border-tm-border px-2.5 py-1.5 rounded-lg">
                  {otpPreviewHint}
                </span>
              )}
            </form>
          )}
        </div>
      )}

      {/* VIEW 1: RAISE SUPPORT TICKET (AUTHENTICATED CANDIDATES) */}
      {subTab === 'raise' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          <div className="lg:col-span-7 bg-tm-surface border border-tm-border rounded-3xl p-5 sm:p-6 space-y-5 shadow-sm">
            <div className="flex items-center justify-between gap-2 border-b border-tm-border pb-3">
              <div>
                <h2 className="text-lg font-black text-tm-text">
                  {language === 'hi' ? 'नया सहायता टिकट दर्ज करें' : 'Submit a Support Ticket'}
                </h2>
                <p className="text-xs text-tm-text-muted">
                  {language === 'hi'
                    ? 'परीक्षा संदेह, PRO भुगतान या तकनीकी समस्या का विवरण भेजें।'
                    : 'Report exam doubts, PRO activation issues, or technical bugs directly to our Admin desk.'}
                </p>
              </div>
            </div>

            {!currentUser ? (
              <div className="p-6 rounded-2xl bg-tm-bg border border-tm-border text-center space-y-3">
                <Lock className="w-8 h-8 text-tm-accent mx-auto" />
                <p className="text-sm font-bold text-tm-text">
                  {language === 'hi'
                    ? 'टिकट दर्ज करने के लिए कृपया पहले लॉगिन करें।'
                    : 'Please sign in first to submit a support ticket.'}
                </p>
                {onOpenAuth && (
                  <button
                    type="button"
                    onClick={onOpenAuth}
                    className="px-4 py-2 rounded-xl bg-tm-accent text-tm-accent-fg text-xs font-black"
                  >
                    {language === 'hi' ? 'लॉगिन / पंजीकरण' : 'Login / Register'}
                  </button>
                )}
              </div>
            ) : (
              <form onSubmit={(e) => void handleCreateTicket(e)} className="space-y-4">
                {submitNotice && (
                  <div
                    role="alert"
                    className={`p-4 rounded-2xl border text-xs sm:text-sm font-semibold space-y-1 ${
                      submitNotice.ok
                        ? 'bg-emerald-500/12 border-emerald-500/45 text-emerald-800 dark:text-emerald-200'
                        : 'bg-red-500/12 border-red-500/45 text-red-800 dark:text-red-200'
                    }`}
                  >
                    {submitNotice.ticketNumber && (
                      <p className="font-mono font-black text-tm-accent">
                        {language === 'hi' ? 'टिकट क्रमांक' : 'Ticket Number'}: {submitNotice.ticketNumber}
                      </p>
                    )}
                    <p>{submitNotice.message}</p>
                    {submitNotice.aiSummary && (
                      <p className="text-[11px] font-bold flex items-center gap-1.5 pt-0.5 text-tm-text-soft">
                        <Sparkles className="w-3.5 h-3.5 text-tm-accent shrink-0" />
                        <span>{submitNotice.aiSummary}</span>
                      </p>
                    )}
                  </div>
                )}

                <div>
                  <label className="text-xs font-bold text-tm-text-soft block mb-1">
                    {language === 'hi' ? 'समस्या का विषय (Subject)' : 'Ticket Subject'} *
                  </label>
                  <input
                    type="text"
                    required
                    minLength={3}
                    maxLength={160}
                    value={subject}
                    onChange={(e) => setSubject(e.target.value)}
                    placeholder={
                      language === 'hi'
                        ? 'उदा. UPTET 2024 प्रश्न संख्या 42 / PRO पास सक्रियण'
                        : 'e.g. UPTET Paper 1 question doubt / PRO activation UTR help'
                    }
                    className="w-full bg-tm-bg border border-tm-border focus:border-tm-accent rounded-xl px-3.5 py-2.5 text-sm text-tm-text focus:outline-none"
                  />
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                  <div>
                    <label className="text-xs font-bold text-tm-text-soft block mb-1">
                      {language === 'hi' ? 'श्रेणी (Category)' : 'Category'}
                    </label>
                    <SelectDropdown
                      value={category}
                      ariaLabel="Ticket Category"
                      options={(Object.keys(CATEGORY_META) as TicketCategory[]).map((k) => ({
                        value: k,
                        label: language === 'hi' ? CATEGORY_META[k].labelHi : CATEGORY_META[k].labelEn,
                      }))}
                      onChange={(val) => {
                        const nextCat = val as TicketCategory;
                        setCategory(nextCat);
                        if (nextCat === 'payment_pro') {
                          setIncludePaymentConfirmation(true);
                        }
                      }}
                    />
                  </div>

                  <div>
                    <label className="text-xs font-bold text-tm-text-soft block mb-1">
                      {language === 'hi' ? 'प्राथमिकता (Priority)' : 'Priority'}
                    </label>
                    <SelectDropdown
                      value={priority}
                      ariaLabel="Ticket Priority"
                      options={(Object.keys(PRIORITY_META) as TicketPriority[]).map((k) => ({
                        value: k,
                        label: language === 'hi' ? PRIORITY_META[k].labelHi : PRIORITY_META[k].labelEn,
                        dotClass: PRIORITY_META[k].dotClass,
                      }))}
                      onChange={(val) => setPriority(val as TicketPriority)}
                    />
                  </div>

                  <div>
                    <label className="text-xs font-bold text-tm-text-soft block mb-1">
                      {language === 'hi' ? 'संबंधित परीक्षा' : 'Related Exam'}
                    </label>
                    <SelectDropdown
                      value={relatedExam}
                      ariaLabel="Related Exam"
                      options={[
                        { value: 'UPTET', label: 'UPTET' },
                        { value: 'CTET', label: 'CTET' },
                        { value: 'Super TET', label: 'Super TET' },
                        { value: 'UP TGT', label: 'UP TGT' },
                        { value: 'UP PGT', label: 'UP PGT' },
                        { value: 'Portal / Account', label: language === 'hi' ? 'पोर्टल / खाता' : 'Portal / Account' },
                      ]}
                      onChange={setRelatedExam}
                    />
                  </div>
                </div>

                <div>
                  <label className="text-xs font-bold text-tm-text-soft block mb-1">
                    {language === 'hi' ? 'विस्तृत विवरण (Description)' : 'Detailed Description'} *
                  </label>
                  <textarea
                    rows={4}
                    required
                    minLength={5}
                    maxLength={4000}
                    value={description}
                    onChange={(e) => setDescription(e.target.value)}
                    placeholder={
                      language === 'hi'
                        ? 'कृपया अपनी समस्या या प्रश्न का पूरा विवरण लिखें...'
                        : 'Explain your issue, UTR reference, or exam question clearly...'
                    }
                    className="w-full bg-tm-bg border border-tm-border focus:border-tm-accent rounded-xl px-3.5 py-2.5 text-sm text-tm-text focus:outline-none"
                  />
                </div>

                {/* Screenshot & Image Attachments Section */}
                <div className="bg-tm-bg border border-tm-border rounded-2xl p-4 space-y-3">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex items-center gap-2">
                      <ImageIcon className="w-4 h-4 text-tm-accent shrink-0" />
                      <span className="text-xs font-black text-tm-text">
                        {language === 'hi'
                          ? 'स्क्रीनशॉट या समस्या की छवि संलग्न करें (वैकल्पिक)'
                          : 'Attach Screenshots or Issue Images (Optional)'}
                      </span>
                    </div>
                    <span className="text-[11px] font-bold text-tm-text-muted tabular-nums">
                      {attachments.length}/{MAX_TICKET_ATTACHMENTS}
                    </span>
                  </div>

                  <div className="flex flex-wrap items-center gap-2">
                    <input
                      ref={screenshotInputRef}
                      type="file"
                      accept="image/png,image/jpeg,image/webp"
                      multiple
                      className="hidden"
                      onChange={(e) => void handleScreenshotFileChange(e, 'screenshot')}
                    />
                    <button
                      type="button"
                      disabled={isProcessingAttachment || attachments.length >= MAX_TICKET_ATTACHMENTS}
                      onClick={() => screenshotInputRef.current?.click()}
                      className="px-3 py-2 rounded-xl bg-tm-surface hover:bg-tm-surface-alt disabled:opacity-50 border border-tm-border text-xs font-black text-tm-text flex items-center gap-1.5"
                    >
                      <Upload className="w-3.5 h-3.5 text-tm-accent" />
                      <span>
                        {language === 'hi' ? 'स्क्रीनशॉट अपलोड करें' : 'Upload Screenshot'}
                      </span>
                    </button>
                    <button
                      type="button"
                      disabled={isProcessingAttachment || attachments.length >= MAX_TICKET_ATTACHMENTS}
                      onClick={() => void handleInsertSampleImage('screenshot')}
                      className="px-3 py-2 rounded-xl bg-tm-accent/12 hover:bg-tm-accent/20 disabled:opacity-50 border border-tm-accent/35 text-xs font-black text-tm-accent flex items-center gap-1.5"
                    >
                      <Sparkles className="w-3.5 h-3.5" />
                      <span>
                        {language === 'hi' ? 'सैंपल स्क्रीनशॉट जोड़ें' : 'Insert Sample Screenshot'}
                      </span>
                    </button>
                  </div>

                  {attachmentError && (
                    <p className="text-[11px] font-bold text-red-600 dark:text-red-400">
                      {attachmentError}
                    </p>
                  )}

                  {attachments.length > 0 && (
                    <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5 pt-1">
                      {attachments
                        .filter((att) => isSafeTicketImageSrc(att.dataUrl))
                        .map((att) => (
                          <div
                            key={att.id}
                            className="relative rounded-xl overflow-hidden border border-tm-border bg-tm-surface"
                          >
                            <button
                              type="button"
                              onClick={() => setPreviewTicketImage(att)}
                              className="block w-full aspect-[4/3] bg-tm-surface-alt overflow-hidden relative group"
                            >
                              <img
                                src={att.dataUrl}
                                alt={att.name}
                                referrerPolicy="no-referrer"
                                className="w-full h-full object-cover group-hover:scale-105 transition-transform"
                              />
                              <span className="absolute top-1.5 left-1.5 px-1.5 py-0.5 rounded bg-black/65 text-white text-[9px] font-black uppercase">
                                {att.kind === 'payment_confirmation'
                                  ? language === 'hi'
                                    ? 'पेमेंट'
                                    : 'Receipt'
                                  : language === 'hi'
                                    ? 'इमेज'
                                    : 'Image'}
                              </span>
                              <span className="absolute bottom-1.5 right-1.5 w-6 h-6 rounded bg-black/65 text-white flex items-center justify-center">
                                <ZoomIn className="w-3 h-3" />
                              </span>
                            </button>
                            <div className="px-2 py-1.5 flex items-center justify-between gap-1">
                              <span className="text-[10px] font-bold text-tm-text truncate">
                                {att.name}
                              </span>
                              <button
                                type="button"
                                onClick={() => handleRemoveAttachment(att.id)}
                                className="p-1 rounded hover:bg-red-500/15 text-red-600 dark:text-red-400 shrink-0"
                                aria-label="Remove attachment"
                              >
                                <Trash2 className="w-3 h-3" />
                              </button>
                            </div>
                          </div>
                        ))}
                    </div>
                  )}
                </div>

                {/* Payment Confirmation Attachment & Plan Verification Option */}
                <div className="bg-tm-bg border border-emerald-500/35 rounded-2xl p-4 space-y-3">
                  <label className="flex items-start gap-2.5 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={includePaymentConfirmation}
                      onChange={(e) => setIncludePaymentConfirmation(e.target.checked)}
                      className="w-4 h-4 mt-0.5 accent-emerald-600 shrink-0"
                    />
                    <div>
                      <div className="flex items-center gap-1.5 text-xs font-black text-tm-text">
                        <Receipt className="w-4 h-4 text-emerald-600 dark:text-emerald-400 shrink-0" />
                        <span>
                          {language === 'hi'
                            ? 'PRO प्लान सत्यापन के लिए भुगतान पुष्टि (Payment Confirmation) संलग्न करें'
                            : 'Attach Payment Confirmation for PRO Plan Verification'}
                        </span>
                      </div>
                      <p className="text-[11px] text-tm-text-muted mt-0.5">
                        {language === 'hi'
                          ? 'अपना खरीदा गया प्लान चुनें व रसीद/UTR जोड़ें — एडमिन एक बार सत्यापित करके प्लान सक्रिय कर देंगे।'
                          : 'Select your purchased plan and attach UPI/bank receipt or UTR — Admin verifies once and assigns your plan.'}
                      </p>
                    </div>
                  </label>

                  {includePaymentConfirmation && (
                    <div className="space-y-3 pt-1 border-t border-tm-border/70">
                      <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                        <div>
                          <label className="text-[11px] font-bold text-tm-text-soft block mb-1">
                            {language === 'hi' ? 'चयनित PRO प्लान' : 'Selected PRO Plan'}
                          </label>
                          <SelectDropdown
                            compact
                            value={selectedPlanId}
                            ariaLabel="Select PRO plan for verification"
                            options={availablePlans.map((p) => ({
                              value: p.id,
                              label: `${language === 'hi' ? p.titleHi : p.titleEn} (₹${p.amount})`,
                            }))}
                            onChange={setSelectedPlanId}
                          />
                        </div>

                        <div>
                          <label className="text-[11px] font-bold text-tm-text-soft block mb-1">
                            {language === 'hi' ? 'भुगतान माध्यम' : 'Payment Method'}
                          </label>
                          <SelectDropdown
                            compact
                            value={paymentMethod}
                            ariaLabel="Payment method"
                            options={[
                              { value: 'upi', label: 'UPI / QR Transfer' },
                              { value: 'card_bank', label: 'Bank IMPS / NEFT / Card' },
                            ]}
                            onChange={(v) => setPaymentMethod(v as 'upi' | 'card_bank')}
                          />
                        </div>

                        <div>
                          <label className="text-[11px] font-bold text-tm-text-soft block mb-1">
                            {language === 'hi' ? 'UTR / ट्रांजैक्शन रेफ़रेंस' : 'UTR / Transaction Ref'}
                          </label>
                          <input
                            type="text"
                            value={transactionRef}
                            onChange={(e) => setTransactionRef(e.target.value.toUpperCase())}
                            maxLength={64}
                            placeholder="e.g. UPI4198234512"
                            className="w-full bg-tm-surface border border-tm-border focus:border-tm-accent rounded-xl px-3 py-1.5 text-xs font-mono text-tm-text focus:outline-none"
                          />
                        </div>
                      </div>

                      <div className="flex flex-wrap items-center gap-2">
                        <input
                          ref={receiptInputRef}
                          type="file"
                          accept="image/png,image/jpeg,image/webp"
                          className="hidden"
                          onChange={(e) => void handleScreenshotFileChange(e, 'payment_confirmation')}
                        />
                        <button
                          type="button"
                          disabled={isProcessingAttachment || attachments.length >= MAX_TICKET_ATTACHMENTS}
                          onClick={() => receiptInputRef.current?.click()}
                          className="px-3 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 disabled:opacity-50 text-white text-xs font-black flex items-center gap-1.5"
                        >
                          <Upload className="w-3.5 h-3.5" />
                          <span>
                            {language === 'hi' ? 'भुगतान रसीद अपलोड करें' : 'Upload Payment Receipt'}
                          </span>
                        </button>
                        <button
                          type="button"
                          disabled={isProcessingAttachment || attachments.length >= MAX_TICKET_ATTACHMENTS}
                          onClick={() => void handleInsertSampleImage('payment_confirmation')}
                          className="px-3 py-2 rounded-xl bg-emerald-500/12 hover:bg-emerald-500/20 disabled:opacity-50 border border-emerald-500/35 text-xs font-black text-emerald-700 dark:text-emerald-300 flex items-center gap-1.5"
                        >
                          <CreditCard className="w-3.5 h-3.5" />
                          <span>
                            {language === 'hi' ? 'सैंपल पेमेंट रसीद जोड़ें' : 'Use Sample Payment Receipt'}
                          </span>
                        </button>
                      </div>
                    </div>
                  )}
                </div>

                <button
                  type="submit"
                  disabled={isSubmittingTicket || isProcessingAttachment || !ticketAccess.authenticated}
                  className="w-full sm:w-auto px-6 py-3 rounded-xl bg-tm-accent hover:bg-tm-accent-hover disabled:opacity-55 text-tm-accent-fg text-sm font-black flex items-center justify-center gap-2 shadow-md transition-all"
                >
                  <Send className="w-4 h-4" />
                  <span>
                    {isSubmittingTicket
                      ? language === 'hi'
                        ? 'टिकट दर्ज हो रहा है...'
                        : 'Submitting Ticket...'
                      : language === 'hi'
                        ? 'सहायता टिकट सबमिट करें'
                        : 'Submit Support Ticket'}
                  </span>
                </button>
              </form>
            )}
          </div>

          {/* Right: Strict RBAC Security Notice */}
          <div className="lg:col-span-5 space-y-4">
            <div className="bg-tm-surface border border-tm-border rounded-3xl p-5 sm:p-6 space-y-4 shadow-sm">
              <div className="flex items-center gap-2.5">
                <div className="w-10 h-10 rounded-xl bg-red-500/12 border border-red-500/35 flex items-center justify-center text-red-600 dark:text-red-400 shrink-0">
                  <Lock className="w-5 h-5" />
                </div>
                <div>
                  <h3 className="text-sm font-black text-tm-text">
                    {language === 'hi'
                      ? 'सख्त टिकट गोपनीयता नियम (Strict RBAC)'
                      : 'Strict Ticket Privacy & Access Policy'}
                  </h3>
                  <p className="text-[11px] text-tm-text-muted">Aarav IT Solutions · TET MASTER</p>
                </div>
              </div>

              <div className="bg-tm-bg border border-tm-border rounded-2xl p-4 space-y-2.5 text-xs text-tm-text-soft leading-relaxed">
                <p>
                  {language === 'hi'
                    ? '• कोई भी सामान्य अभ्यर्थी या बाहरी उपयोगकर्ता टिकट सूची देख, संपादित, अपडेट या उत्तर नहीं दे सकता।'
                    : '• Support ticket queues, editing tools, status updates, and official replies cannot be accessed by general candidates or unauthorized accounts.'}
                </p>
                <p>
                  {language === 'hi'
                    ? '• केवल मुख्य एडमिन और एडमिन द्वारा सक्रिय रूप से अधिकृत अधिकारी (Authorized Persons) ही टिकट खोलकर कार्रवाई कर सकते हैं।'
                    : '• Only the primary Administrator and explicitly Admin-authorized support staff can access, edit, update, and answer tickets.'}
                </p>
                <p>
                  {language === 'hi'
                    ? '• हमारी टीम आपके पंजीकृत ईमेल व मोबाइल पर उत्तर और अपडेट साझा करेगी।'
                    : '• Once reviewed by Admin or Authorized Staff, our team reaches back on your registered email or mobile number.'}
                </p>
              </div>

              {!ticketAccess.canAccessTickets && currentUser && (
                <div className="p-3.5 rounded-2xl bg-amber-500/10 border border-amber-500/35 flex items-start gap-2.5 text-xs text-amber-900 dark:text-amber-200">
                  <ShieldAlert className="w-4 h-4 shrink-0 mt-0.5 text-amber-600 dark:text-amber-400" />
                  <span>
                    {language === 'hi'
                      ? 'आपका खाता अभ्यर्थी श्रेणी में है। टिकट प्रबंधन डेस्क केवल एडमिन व अधिकृत स्टाफ के लिए लॉक है।'
                      : 'Your account is a Candidate profile. Ticket management & replies remain locked to Admin and Authorized Staff only.'}
                  </span>
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      {/* VIEW 2: TICKET MANAGEMENT DESK (ADMIN & AUTHORIZED PERSONS ONLY) */}
      {subTab === 'desk' && (
        !ticketAccess.canAccessTickets ? (
          <div className="bg-tm-surface border border-red-500/40 rounded-3xl p-8 text-center space-y-3">
            <Lock className="w-10 h-10 text-red-500 mx-auto" />
            <h2 className="text-lg font-black text-tm-text">
              {language === 'hi' ? 'प्रवेश वर्जित (Access Restricted)' : 'Access Restricted'}
            </h2>
            <p className="text-xs sm:text-sm text-tm-text-muted max-w-md mx-auto">
              {language === 'hi'
                ? 'टिकट देखने, संपादित करने, अपडेट करने और उत्तर देने का अधिकार केवल एडमिन एवं अधिकृत व्यक्तियों के पास है।'
                : 'Accessing, editing, updating, and answering support tickets is strictly limited to Admin and Admin-Authorized Persons.'}
            </p>
            <button
              type="button"
              onClick={() => setSubTab('raise')}
              className="px-4 py-2 rounded-xl bg-tm-accent text-tm-accent-fg text-xs font-black"
            >
              {language === 'hi' ? 'नया टिकट दर्ज करें' : 'Submit a Support Ticket'}
            </button>
          </div>
        ) : (
          <div className="space-y-5">
            {/* KPI Bar */}
            <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3">
              {[
                { key: 'total', label: language === 'hi' ? 'कुल टिकट' : 'Total', val: counts.total, tone: 'text-tm-text' },
                { key: 'open', label: language === 'hi' ? 'नए (Open)' : 'Open', val: counts.open, tone: 'text-sky-600 dark:text-sky-400' },
                { key: 'in_progress', label: language === 'hi' ? 'प्रगति पर' : 'In Progress', val: counts.in_progress, tone: 'text-amber-600 dark:text-amber-400' },
                { key: 'waiting_user', label: language === 'hi' ? 'प्रतीक्षा' : 'Waiting User', val: counts.waiting_user, tone: 'text-purple-600 dark:text-purple-400' },
                { key: 'resolved', label: language === 'hi' ? 'समाधान' : 'Resolved', val: counts.resolved, tone: 'text-emerald-600 dark:text-emerald-400' },
                { key: 'closed', label: language === 'hi' ? 'बंद' : 'Closed', val: counts.closed, tone: 'text-tm-text-muted' },
              ].map((stat) => (
                <button
                  key={stat.key}
                  type="button"
                  onClick={() =>
                    setStatusFilter(stat.key === 'total' ? 'all' : (stat.key as TicketStatus))
                  }
                  className={`bg-tm-surface border rounded-2xl p-3 text-left transition-all ${
                    (stat.key === 'total' && statusFilter === 'all') || statusFilter === stat.key
                      ? 'border-tm-accent shadow-sm'
                      : 'border-tm-border hover:border-tm-accent/40'
                  }`}
                >
                  <p className="text-[11px] font-bold text-tm-text-muted">{stat.label}</p>
                  <p className={`text-xl font-black tabular-nums mt-0.5 ${stat.tone}`}>{stat.val}</p>
                </button>
              ))}
            </div>

            {/* Filter Toolbar */}
            <div className="bg-tm-surface border border-tm-border rounded-2xl p-3.5 flex flex-wrap items-center gap-2.5">
              <div className="relative flex-1 min-w-[200px]">
                <Search className="w-4 h-4 text-tm-text-muted absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder={
                    language === 'hi'
                      ? 'टिकट #, नाम, ईमेल या विषय खोजें...'
                      : 'Search ticket #, requester, email, subject...'
                  }
                  className="w-full bg-tm-bg border border-tm-border focus:border-tm-accent rounded-xl pl-9 pr-3 py-2 text-xs text-tm-text focus:outline-none"
                />
              </div>

              <div className="w-40">
                <SelectDropdown
                  compact
                  value={statusFilter}
                  ariaLabel="Filter by ticket status"
                  options={[
                    { value: 'all', label: language === 'hi' ? 'सभी स्थितियाँ' : 'All Statuses' },
                    ...(Object.keys(STATUS_META) as TicketStatus[]).map((k) => ({
                      value: k,
                      label: language === 'hi' ? STATUS_META[k].labelHi : STATUS_META[k].labelEn,
                      dotClass: STATUS_META[k].dotClass,
                    })),
                  ]}
                  onChange={(v) => setStatusFilter(v as 'all' | TicketStatus)}
                />
              </div>

              <div className="w-36">
                <SelectDropdown
                  compact
                  value={priorityFilter}
                  ariaLabel="Filter by priority"
                  options={[
                    { value: 'all', label: language === 'hi' ? 'सभी प्राथमिकता' : 'All Priorities' },
                    ...(Object.keys(PRIORITY_META) as TicketPriority[]).map((k) => ({
                      value: k,
                      label: language === 'hi' ? PRIORITY_META[k].labelHi : PRIORITY_META[k].labelEn,
                      dotClass: PRIORITY_META[k].dotClass,
                    })),
                  ]}
                  onChange={(v) => setPriorityFilter(v as 'all' | TicketPriority)}
                />
              </div>

              <div className="w-44">
                <SelectDropdown
                  compact
                  value={categoryFilter}
                  ariaLabel="Filter by category"
                  options={[
                    { value: 'all', label: language === 'hi' ? 'सभी श्रेणियाँ' : 'All Categories' },
                    ...(Object.keys(CATEGORY_META) as TicketCategory[]).map((k) => ({
                      value: k,
                      label: language === 'hi' ? CATEGORY_META[k].labelHi : CATEGORY_META[k].labelEn,
                    })),
                  ]}
                  onChange={(v) => setCategoryFilter(v as 'all' | TicketCategory)}
                />
              </div>

              <div className="w-40">
                <SelectDropdown
                  compact
                  value={queueSortMode}
                  ariaLabel="Sort ticket queue"
                  options={[
                    {
                      value: 'ai_priority',
                      label: language === 'hi' ? 'AI प्राथमिकता क्रम' : 'AI Priority Queue',
                    },
                    {
                      value: 'recent',
                      label: language === 'hi' ? 'नवीनतम पहले' : 'Most Recent',
                    },
                  ]}
                  onChange={(v) => setQueueSortMode(v as 'ai_priority' | 'recent')}
                />
              </div>

              {ticketAccess.canEditTickets && (
                <button
                  type="button"
                  onClick={() => void handleBatchClassifyQueue()}
                  disabled={isBatchClassifying}
                  className="px-3 py-2 rounded-xl bg-amber-500/15 hover:bg-amber-500/25 disabled:opacity-55 border border-amber-500/40 text-xs font-black text-amber-800 dark:text-amber-200 flex items-center gap-1.5"
                >
                  <Sparkles className={`w-3.5 h-3.5 ${isBatchClassifying ? 'animate-pulse' : ''}`} />
                  <span>
                    {isBatchClassifying
                      ? language === 'hi'
                        ? 'AI विश्लेषण...'
                        : 'Auto-Triaging...'
                      : language === 'hi'
                        ? `AI ऑटो-ट्रायाज (${unclassifiedCount})`
                        : `AI Auto-Triage (${unclassifiedCount})`}
                  </span>
                </button>
              )}

              {(isAdmin || ticketAccess.isAdmin) && (
                <>
                  <button
                    type="button"
                    onClick={() => void handleToggleAutoAiEmailReply()}
                    disabled={isUpdatingAutoReply}
                    title={
                      language === 'hi'
                        ? 'नए टिकट पर AI द्वारा स्वतः उत्तर और ईमेल भेजने की सेटिंग'
                        : 'Automatically send an AI-generated answer by email when a new query arrives'
                    }
                    className={`px-3 py-2 rounded-xl border text-xs font-black flex items-center gap-1.5 transition-colors disabled:opacity-55 ${
                      autoAiEmailReply
                        ? 'bg-emerald-500/15 hover:bg-emerald-500/25 border-emerald-500/45 text-emerald-700 dark:text-emerald-300'
                        : 'bg-tm-bg hover:bg-tm-surface-alt border-tm-border text-tm-text-soft'
                    }`}
                  >
                    <Mail className="w-3.5 h-3.5" />
                    <span>
                      {language === 'hi'
                        ? `ऑटो AI ईमेल: ${autoAiEmailReply ? 'ON' : 'OFF'}`
                        : `Auto AI Email Reply: ${autoAiEmailReply ? 'ON' : 'OFF'}`}
                    </span>
                  </button>

                  <button
                    type="button"
                    onClick={handleDownloadCsv}
                    className="px-3 py-2 rounded-xl bg-emerald-500/15 hover:bg-emerald-500/25 border border-emerald-500/40 text-xs font-black text-emerald-800 dark:text-emerald-200 flex items-center gap-1.5"
                  >
                    <Download className="w-3.5 h-3.5" />
                    <span>
                      {language === 'hi'
                        ? `CSV डाउनलोड (${filteredTickets.length})`
                        : `Download CSV (${filteredTickets.length})`}
                    </span>
                  </button>
                </>
              )}

              <button
                type="button"
                onClick={() => void loadTicketDesk()}
                disabled={isLoadingTickets}
                className="px-3 py-2 rounded-xl bg-tm-bg hover:bg-tm-surface-alt border border-tm-border text-xs font-bold text-tm-text flex items-center gap-1.5"
              >
                <RefreshCw className={`w-3.5 h-3.5 text-tm-accent ${isLoadingTickets ? 'animate-spin' : ''}`} />
                <span>{language === 'hi' ? 'रीफ़्रेश' : 'Refresh'}</span>
              </button>
            </div>

            {deskError && (
              <div className="bg-red-500/12 border border-red-500/40 rounded-2xl p-4 text-xs font-bold text-red-700 dark:text-red-300">
                {deskError}
              </div>
            )}

            {/* Split Queue + Detail Editor/Answer Workspace */}
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
              {/* Left Queue */}
              <div className="lg:col-span-5 bg-tm-surface border border-tm-border rounded-3xl p-4 space-y-2.5 max-h-[760px] overflow-y-auto">
                <div className="flex items-center justify-between px-1 pb-2 border-b border-tm-border">
                  <span className="text-xs font-black uppercase tracking-wider text-tm-text-muted flex items-center gap-1.5">
                    <Filter className="w-3.5 h-3.5 text-tm-accent" />
                    <span>
                      {language === 'hi' ? 'टिकट कतार' : 'Support Queue'} ({filteredTickets.length})
                    </span>
                  </span>
                  {ticketAccess.staffProfile && !ticketAccess.isAdmin && (
                    <span className="text-[10px] font-bold px-2 py-0.5 rounded bg-emerald-500/15 text-emerald-700 dark:text-emerald-300">
                      {ticketAccess.staffProfile.designation}
                    </span>
                  )}
                </div>

                {isLoadingTickets && tickets.length === 0 ? (
                  <div className="py-12 text-center text-xs text-tm-text-muted">
                    {language === 'hi' ? 'टिकट लोड हो रहे हैं...' : 'Loading tickets...'}
                  </div>
                ) : filteredTickets.length === 0 ? (
                  <div className="py-12 text-center text-xs text-tm-text-muted">
                    {language === 'hi' ? 'कोई टिकट नहीं मिला।' : 'No matching tickets found.'}
                  </div>
                ) : (
                  filteredTickets.map((t) => {
                    const isSelected = selectedTicket?.id === t.id;
                    const sMeta = STATUS_META[t.status] || STATUS_META.open;
                    const pMeta = PRIORITY_META[t.priority] || PRIORITY_META.medium;
                    return (
                      <button
                        key={t.id}
                        type="button"
                        onClick={() => setSelectedTicketId(t.id)}
                        className={`w-full text-left p-3.5 rounded-2xl border transition-all space-y-2 ${
                          isSelected
                            ? 'bg-tm-surface-hover border-tm-accent shadow-sm'
                            : 'bg-tm-bg border-tm-border hover:border-tm-accent/45'
                        }`}
                      >
                        <div className="flex items-center justify-between gap-2">
                          <span className="text-[11px] font-mono font-black text-tm-accent truncate">
                            {t.ticketNumber}
                          </span>
                          <span className={`text-[10px] font-black px-2 py-0.5 rounded-md border ${sMeta.badgeClass}`}>
                            {language === 'hi' ? sMeta.labelHi : sMeta.labelEn}
                          </span>
                        </div>
                        <p className="text-xs sm:text-sm font-bold text-tm-text line-clamp-2">
                          {t.subject}
                        </p>
                        <div className="flex flex-wrap items-center justify-between gap-1.5 text-[11px] text-tm-text-muted">
                          <span className="truncate font-semibold text-tm-text-soft">
                            {t.requesterName}
                          </span>
                          <div className="flex flex-wrap items-center gap-1.5 shrink-0">
                            {t.aiClassification ? (
                              <span className="inline-flex items-center gap-1 text-[10px] font-bold px-1.5 py-0.5 rounded bg-tm-accent/12 border border-tm-accent/35 text-tm-accent">
                                <Sparkles className="w-2.5 h-2.5 shrink-0" />
                                <span>{t.aiClassification.categoryLabel}</span>
                                <span className="opacity-80">· {t.aiClassification.urgencyScore}</span>
                              </span>
                            ) : t.aiClassificationStatus === 'failed' || t.aiClassificationStatus === 'unavailable' ? (
                              <span className="text-[10px] font-bold px-1.5 py-0.5 rounded bg-amber-500/12 border border-amber-500/35 text-amber-700 dark:text-amber-300">
                                AI Pending
                              </span>
                            ) : null}
                            {t.paymentVerification && (
                              <span
                                className={`inline-flex items-center gap-1 text-[10px] font-black px-1.5 py-0.5 rounded border ${
                                  t.paymentVerification.status === 'verified'
                                    ? 'bg-emerald-500/15 border-emerald-500/40 text-emerald-700 dark:text-emerald-300'
                                    : t.paymentVerification.status === 'rejected'
                                      ? 'bg-red-500/15 border-red-500/40 text-red-700 dark:text-red-300'
                                      : 'bg-amber-500/15 border-amber-500/40 text-amber-800 dark:text-amber-200'
                                }`}
                              >
                                {t.paymentVerification.status === 'verified'
                                  ? language === 'hi'
                                    ? 'प्लान आवंटित'
                                    : 'Plan Assigned'
                                  : t.paymentVerification.status === 'rejected'
                                    ? language === 'hi'
                                      ? 'रसीद अस्वीकृत'
                                      : 'Receipt Rejected'
                                    : language === 'hi'
                                      ? 'पेमेंट सत्यापन'
                                      : 'Payment Pending'}
                              </span>
                            )}
                            {Array.isArray(t.attachments) && t.attachments.length > 0 && (
                              <span className="inline-flex items-center gap-0.5 text-[10px] font-bold px-1.5 py-0.5 rounded bg-tm-surface border border-tm-border text-tm-text-soft">
                                <Paperclip className="w-2.5 h-2.5 text-tm-accent" />
                                {t.attachments.length}
                              </span>
                            )}
                            <span className={`text-[10px] font-bold px-1.5 py-0.5 rounded border ${pMeta.badgeClass}`}>
                              {pMeta.labelEn}
                            </span>
                            {t.source === 'contact_form' && (
                              <span className="text-[10px] font-bold px-1.5 py-0.5 rounded bg-amber-500/15 text-amber-700 dark:text-amber-300">
                                Contact
                              </span>
                            )}
                          </div>
                        </div>
                        <div className="flex items-center justify-between text-[10px] text-tm-text-muted">
                          <span className="flex items-center gap-1 truncate">
                            <Clock className="w-3 h-3 shrink-0" />
                            <span className="truncate">
                              {t.aiClassification?.workflowQueue
                                ? `${t.aiClassification.workflowQueue} · `
                                : ''}
                              {new Date(t.updatedAt || t.createdAt).toLocaleString()}
                            </span>
                          </span>
                          <span className="shrink-0">
                            {t.replies?.length || 0} {language === 'hi' ? 'उत्तर' : 'replies'}
                          </span>
                        </div>
                      </button>
                    );
                  })
                )}
              </div>

              {/* Right Ticket Detail, Edit & Answer Workspace */}
              <div className="lg:col-span-7 bg-tm-surface border border-tm-border rounded-3xl p-5 sm:p-6 space-y-5">
                {!selectedTicket ? (
                  <div className="py-20 text-center space-y-2 text-tm-text-muted">
                    <Ticket className="w-10 h-10 mx-auto opacity-60" />
                    <p className="text-sm font-bold">
                      {language === 'hi'
                        ? 'देखने, संपादित करने या उत्तर देने के लिए बाईं ओर से कोई टिकट चुनें।'
                        : 'Select a ticket from the queue to view, edit, update, or answer.'}
                    </p>
                  </div>
                ) : (
                  <>
                    {/* Ticket Header & Requester Details */}
                    <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-3 border-b border-tm-border pb-4">
                      <div className="space-y-1 min-w-0">
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="text-xs font-mono font-black px-2 py-0.5 rounded bg-tm-bg border border-tm-border text-tm-accent">
                            {selectedTicket.ticketNumber}
                          </span>
                          <span
                            className={`text-[11px] font-black px-2 py-0.5 rounded border ${
                              STATUS_META[selectedTicket.status].badgeClass
                            }`}
                          >
                            {language === 'hi'
                              ? STATUS_META[selectedTicket.status].labelHi
                              : STATUS_META[selectedTicket.status].labelEn}
                          </span>
                          {selectedTicket.relatedExam && (
                            <span className="text-[11px] font-bold px-2 py-0.5 rounded bg-tm-bg border border-tm-border text-tm-text-soft">
                              {selectedTicket.relatedExam}
                            </span>
                          )}
                          {Array.isArray(selectedTicket.attachments) &&
                            selectedTicket.attachments.length > 0 && (
                              <span className="inline-flex items-center gap-1 text-[11px] font-bold px-2 py-0.5 rounded bg-tm-bg border border-tm-border text-tm-text-soft">
                                <Paperclip className="w-3 h-3 text-tm-accent" />
                                <span>
                                  {selectedTicket.attachments.length}{' '}
                                  {language === 'hi' ? 'छवि' : 'image(s)'}
                                </span>
                              </span>
                            )}
                          {selectedTicket.paymentVerification && (
                            <span
                              className={`inline-flex items-center gap-1 text-[11px] font-black px-2 py-0.5 rounded border ${
                                selectedTicket.paymentVerification.status === 'verified'
                                  ? 'bg-emerald-500/15 border-emerald-500/40 text-emerald-700 dark:text-emerald-300'
                                  : selectedTicket.paymentVerification.status === 'rejected'
                                    ? 'bg-red-500/15 border-red-500/40 text-red-700 dark:text-red-300'
                                    : 'bg-amber-500/15 border-amber-500/40 text-amber-800 dark:text-amber-200'
                              }`}
                            >
                              <BadgeCheck className="w-3 h-3" />
                              <span>
                                {selectedTicket.paymentVerification.status === 'verified'
                                  ? language === 'hi'
                                    ? `सत्यापित प्लान: ${selectedTicket.paymentVerification.assignedPlanTitle || selectedTicket.paymentVerification.selectedPlanId}`
                                    : `Plan Assigned: ${selectedTicket.paymentVerification.assignedPlanTitle || selectedTicket.paymentVerification.selectedPlanId}`
                                  : selectedTicket.paymentVerification.status === 'rejected'
                                    ? language === 'hi'
                                      ? 'भुगतान प्रमाण अस्वीकृत'
                                      : 'Receipt Rejected'
                                    : language === 'hi'
                                      ? 'भुगतान सत्यापन लंबित'
                                      : 'Payment Verification Pending'}
                              </span>
                            </span>
                          )}
                        </div>
                        <h3 className="text-base sm:text-lg font-black text-tm-text">
                          {selectedTicket.subject}
                        </h3>
                        <div className="flex flex-wrap items-center gap-3 text-xs text-tm-text-muted pt-1">
                          <span className="font-bold text-tm-text-soft">{selectedTicket.requesterName}</span>
                          <span className="flex items-center gap-1">
                            <Mail className="w-3.5 h-3.5 text-tm-accent" />
                            {selectedTicket.requesterEmail}
                          </span>
                          {selectedTicket.requesterMobile && (
                            <span className="flex items-center gap-1 tabular-nums">
                              <Phone className="w-3.5 h-3.5 text-emerald-500" />
                              {selectedTicket.requesterMobile}
                            </span>
                          )}
                        </div>
                      </div>

                      {isAdmin && (
                        <button
                          type="button"
                          onClick={() => setConfirmDeleteTicket(selectedTicket)}
                          className="px-3 py-1.5 rounded-xl bg-red-500/10 hover:bg-red-500/20 border border-red-500/35 text-red-700 dark:text-red-300 text-xs font-bold flex items-center gap-1.5 shrink-0"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                          <span>{language === 'hi' ? 'हटाएं' : 'Delete'}</span>
                        </button>
                      )}
                    </div>

                    {/* AI Classification & Workflow Prioritization Card */}
                    <div className="bg-tm-bg border border-tm-accent/35 rounded-2xl p-4 space-y-3">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <div className="flex items-center gap-2">
                          <div className="w-8 h-8 rounded-xl bg-tm-accent/15 border border-tm-accent/35 flex items-center justify-center text-tm-accent shrink-0">
                            <Sparkles className="w-4 h-4" />
                          </div>
                          <div>
                            <h4 className="text-xs font-black uppercase tracking-wider text-tm-text">
                              {language === 'hi'
                                ? 'AI स्वचालित वर्गीकरण एवं वर्कफ़्लो प्राथमिकता'
                                : 'AI Ticket Classification & Workflow Triage'}
                            </h4>
                            <p className="text-[11px] text-tm-text-muted">
                              {selectedTicket.aiClassification
                                ? `${selectedTicket.aiClassification.model} · ${new Date(
                                    selectedTicket.aiClassification.classifiedAt
                                  ).toLocaleString()}`
                                : language === 'hi'
                                  ? 'स्वचालित श्रेणी, कतार रूटिंग और तात्कालिकता स्कोर'
                                  : 'Automated category routing, urgency scoring & next workflow step'}
                            </p>
                          </div>
                        </div>

                        {ticketAccess.canEditTickets && (
                          <button
                            type="button"
                            onClick={() => void handleClassifySingleTicket(selectedTicket.id)}
                            disabled={classifyingTicketId === selectedTicket.id}
                            className="px-3 py-1.5 rounded-xl bg-tm-accent/15 hover:bg-tm-accent/25 disabled:opacity-55 border border-tm-accent/40 text-xs font-black text-tm-accent flex items-center gap-1.5 shrink-0"
                          >
                            <Sparkles
                              className={`w-3.5 h-3.5 ${
                                classifyingTicketId === selectedTicket.id ? 'animate-spin' : ''
                              }`}
                            />
                            <span>
                              {classifyingTicketId === selectedTicket.id
                                ? language === 'hi'
                                  ? 'विश्लेषण जारी...'
                                  : 'Classifying...'
                                : selectedTicket.aiClassification
                                  ? language === 'hi'
                                    ? 'AI से पुनः वर्गीकृत करें'
                                    : 'Re-classify with AI'
                                  : language === 'hi'
                                    ? 'AI से वर्गीकृत करें'
                                    : 'Classify with AI'}
                            </span>
                          </button>
                        )}
                      </div>

                      {selectedTicket.aiClassification ? (
                        <div className="space-y-3 pt-1">
                          <div className="flex flex-wrap items-center gap-2">
                            <span className="px-2.5 py-1 rounded-lg bg-tm-accent/15 border border-tm-accent/35 text-xs font-black text-tm-accent">
                              {selectedTicket.aiClassification.categoryLabel}
                            </span>
                            <span
                              className={`px-2 py-1 rounded-lg border text-[11px] font-black ${
                                (PRIORITY_META[selectedTicket.aiClassification.priority] || PRIORITY_META.medium)
                                  .badgeClass
                              }`}
                            >
                              AI Priority: {selectedTicket.aiClassification.priority.toUpperCase()}
                            </span>
                            <span className="px-2.5 py-1 rounded-lg bg-tm-surface border border-tm-border text-[11px] font-bold text-tm-text">
                              {language === 'hi' ? 'कतार' : 'Queue'}: {selectedTicket.aiClassification.workflowQueue}
                            </span>
                            <span className="px-2 py-1 rounded-lg bg-tm-surface border border-tm-border text-[11px] font-bold text-tm-text-muted tabular-nums">
                              {language === 'hi' ? 'विश्वास' : 'Confidence'}:{' '}
                              {Math.round((selectedTicket.aiClassification.confidence || 0.85) * 100)}%
                            </span>
                          </div>

                          <div className="space-y-1">
                            <div className="flex items-center justify-between text-[11px] font-bold">
                              <span className="text-tm-text-muted">
                                {language === 'hi' ? 'तात्कालिकता स्कोर (Urgency Score)' : 'Urgency Score'}
                              </span>
                              <span className="text-tm-text tabular-nums font-black">
                                {selectedTicket.aiClassification.urgencyScore}/100
                              </span>
                            </div>
                            <div className="h-2 rounded-full bg-tm-surface border border-tm-border overflow-hidden">
                              <div
                                className={`h-full transition-all ${
                                  selectedTicket.aiClassification.urgencyScore >= 85
                                    ? 'bg-red-500'
                                    : selectedTicket.aiClassification.urgencyScore >= 65
                                      ? 'bg-orange-500'
                                      : selectedTicket.aiClassification.urgencyScore >= 35
                                        ? 'bg-amber-500'
                                        : 'bg-emerald-500'
                                }`}
                                style={{
                                  width: `${Math.max(
                                    5,
                                    Math.min(100, selectedTicket.aiClassification.urgencyScore)
                                  )}%`,
                                }}
                              />
                            </div>
                          </div>

                          {selectedTicket.userSelectedCategory &&
                            selectedTicket.userSelectedCategory !== selectedTicket.aiClassification.category && (
                              <p className="text-[11px] font-semibold text-amber-700 dark:text-amber-300 bg-amber-500/10 border border-amber-500/30 rounded-xl px-3 py-1.5">
                                {language === 'hi'
                                  ? `अभ्यर्थी द्वारा चुनी श्रेणी: "${CATEGORY_META[selectedTicket.userSelectedCategory]?.labelHi}" → AI ने "${selectedTicket.aiClassification.categoryLabel}" में रूट किया।`
                                  : `Requester initially selected "${CATEGORY_META[selectedTicket.userSelectedCategory]?.labelEn}" → AI routed to "${selectedTicket.aiClassification.categoryLabel}".`}
                              </p>
                            )}

                          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 text-xs">
                            <div className="p-2.5 rounded-xl bg-tm-surface border border-tm-border space-y-1">
                              <p className="text-[10px] font-black uppercase tracking-wider text-tm-text-muted">
                                {language === 'hi' ? 'AI विश्लेषण कारण' : 'Classification Reasoning'}
                              </p>
                              <p className="text-tm-text leading-relaxed">
                                {selectedTicket.aiClassification.reasoning}
                              </p>
                            </div>
                            <div className="p-2.5 rounded-xl bg-tm-surface border border-tm-border space-y-1">
                              <p className="text-[10px] font-black uppercase tracking-wider text-tm-accent">
                                {language === 'hi' ? 'सुझावित अगला कार्य' : 'Suggested Workflow Step'}
                              </p>
                              <p className="text-tm-text font-semibold leading-relaxed">
                                {selectedTicket.aiClassification.suggestedNextAction}
                              </p>
                            </div>
                          </div>

                          {Array.isArray(selectedTicket.aiClassification.keywords) &&
                            selectedTicket.aiClassification.keywords.length > 0 && (
                              <div className="flex flex-wrap items-center gap-1.5">
                                <span className="text-[10px] font-bold text-tm-text-muted uppercase mr-1">
                                  {language === 'hi' ? 'मुख्य संकेत:' : 'Signals:'}
                                </span>
                                {selectedTicket.aiClassification.keywords.map((kw, i) => (
                                  <span
                                    key={`${kw}-${i}`}
                                    className="px-2 py-0.5 rounded-md bg-tm-surface border border-tm-border text-[11px] font-semibold text-tm-text-soft"
                                  >
                                    #{kw}
                                  </span>
                                ))}
                              </div>
                            )}
                        </div>
                      ) : selectedTicket.aiClassificationStatus === 'unavailable' ||
                        selectedTicket.aiClassificationStatus === 'failed' ? (
                        <div className="p-3 rounded-xl bg-amber-500/10 border border-amber-500/35 text-xs text-amber-800 dark:text-amber-200 flex items-start gap-2">
                          <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" />
                          <div>
                            <p className="font-bold">
                              {selectedTicket.aiClassificationStatus === 'unavailable'
                                ? language === 'hi'
                                  ? 'सर्वर पर Gemini AI कुंजी उपलब्ध नहीं है।'
                                  : 'Automated AI triage is currently unconfigured on the server.'
                                : language === 'hi'
                                  ? 'पिछला AI वर्गीकरण प्रयास विफल रहा।'
                                  : 'Previous AI classification attempt encountered an error.'}
                            </p>
                            {selectedTicket.aiClassificationError && (
                              <p className="text-[11px] opacity-90 mt-0.5">
                                {selectedTicket.aiClassificationError}
                              </p>
                            )}
                          </div>
                        </div>
                      ) : (
                        <p className="text-xs text-tm-text-muted">
                          {language === 'hi'
                            ? 'यह टिकट अभी AI द्वारा वर्गीकृत नहीं है। ऊपर "AI से वर्गीकृत करें" पर क्लिक करें।'
                            : 'This ticket has not been analyzed by AI yet. Click "Classify with AI" above to prioritize it.'}
                        </p>
                      )}
                    </div>

                    {/* Edit & Update Ticket Form (Admin & Authorized Staff with canEdit) */}
                    <form onSubmit={(e) => void handleSaveTicketEdits(e)} className="bg-tm-bg border border-tm-border rounded-2xl p-4 space-y-3">
                      <div className="flex items-center justify-between">
                        <h4 className="text-xs font-black uppercase tracking-wider text-tm-text flex items-center gap-1.5">
                          <Edit3 className="w-3.5 h-3.5 text-tm-accent" />
                          <span>
                            {language === 'hi'
                              ? 'टिकट संपादित एवं अपडेट करें'
                              : 'Edit & Update Ticket'}
                          </span>
                        </h4>
                        {!ticketAccess.canEditTickets && (
                          <span className="text-[10px] font-bold text-amber-600 dark:text-amber-400">
                            {language === 'hi' ? 'केवल देखने की अनुमति' : 'Read-Only Edit Permission'}
                          </span>
                        )}
                      </div>

                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                        <div>
                          <label className="text-[11px] font-bold text-tm-text-muted block mb-1">
                            {language === 'hi' ? 'स्थिति (Status)' : 'Status'}
                          </label>
                          <SelectDropdown
                            compact
                            disabled={!ticketAccess.canEditTickets}
                            value={editStatus}
                            ariaLabel="Edit Ticket Status"
                            options={(Object.keys(STATUS_META) as TicketStatus[]).map((k) => ({
                              value: k,
                              label: language === 'hi' ? STATUS_META[k].labelHi : STATUS_META[k].labelEn,
                              dotClass: STATUS_META[k].dotClass,
                            }))}
                            onChange={(v) => setEditStatus(v as TicketStatus)}
                          />
                        </div>

                        <div>
                          <label className="text-[11px] font-bold text-tm-text-muted block mb-1">
                            {language === 'hi' ? 'प्राथमिकता (Priority)' : 'Priority'}
                          </label>
                          <SelectDropdown
                            compact
                            disabled={!ticketAccess.canEditTickets}
                            value={editPriority}
                            ariaLabel="Edit Ticket Priority"
                            options={(Object.keys(PRIORITY_META) as TicketPriority[]).map((k) => ({
                              value: k,
                              label: language === 'hi' ? PRIORITY_META[k].labelHi : PRIORITY_META[k].labelEn,
                              dotClass: PRIORITY_META[k].dotClass,
                            }))}
                            onChange={(v) => setEditPriority(v as TicketPriority)}
                          />
                        </div>

                        <div>
                          <label className="text-[11px] font-bold text-tm-text-muted block mb-1">
                            {language === 'hi' ? 'श्रेणी (Category)' : 'Category'}
                          </label>
                          <SelectDropdown
                            compact
                            disabled={!ticketAccess.canEditTickets}
                            value={editCategory}
                            ariaLabel="Edit Ticket Category"
                            options={(Object.keys(CATEGORY_META) as TicketCategory[]).map((k) => ({
                              value: k,
                              label: language === 'hi' ? CATEGORY_META[k].labelHi : CATEGORY_META[k].labelEn,
                            }))}
                            onChange={(v) => setEditCategory(v as TicketCategory)}
                          />
                        </div>

                        <div>
                          <label className="text-[11px] font-bold text-tm-text-muted block mb-1">
                            {language === 'hi' ? 'जिम्मेदार अधिकारी (Assign To)' : 'Assign To'}
                          </label>
                          <SelectDropdown
                            compact
                            disabled={!ticketAccess.canEditTickets}
                            value={editAssignedToUid}
                            ariaLabel="Assign Ticket To"
                            options={[
                              { value: '', label: language === 'hi' ? 'असाइन नहीं (Unassigned)' : 'Unassigned' },
                              { value: 'user-76076ck', label: 'Primary Admin (aaravitssolutions@gmail.com)' },
                              ...activeStaff.map((s) => ({
                                value: s.uid,
                                label: `${s.fullName} (${s.designation})`,
                              })),
                            ]}
                            onChange={setEditAssignedToUid}
                          />
                        </div>
                      </div>

                      <div>
                        <label className="text-[11px] font-bold text-tm-text-muted block mb-1">
                          {language === 'hi' ? 'विषय (Subject)' : 'Subject'}
                        </label>
                        <input
                          type="text"
                          disabled={!ticketAccess.canEditTickets}
                          value={editSubject}
                          onChange={(e) => setEditSubject(e.target.value)}
                          maxLength={160}
                          className="w-full bg-tm-surface border border-tm-border focus:border-tm-accent disabled:opacity-70 rounded-xl px-3 py-2 text-xs font-semibold text-tm-text focus:outline-none"
                        />
                      </div>

                      <div>
                        <label className="text-[11px] font-bold text-tm-text-muted block mb-1">
                          {language === 'hi' ? 'विवरण (Description)' : 'Description'}
                        </label>
                        <textarea
                          rows={3}
                          disabled={!ticketAccess.canEditTickets}
                          value={editDescription}
                          onChange={(e) => setEditDescription(e.target.value)}
                          maxLength={4000}
                          className="w-full bg-tm-surface border border-tm-border focus:border-tm-accent disabled:opacity-70 rounded-xl px-3 py-2 text-xs text-tm-text focus:outline-none"
                        />
                      </div>

                      <div>
                        <label className="text-[11px] font-bold text-tm-text-muted block mb-1">
                          {language === 'hi' ? 'समाधान सारांश (Resolution Summary)' : 'Resolution Summary'}
                        </label>
                        <input
                          type="text"
                          disabled={!ticketAccess.canEditTickets}
                          value={editResolutionSummary}
                          onChange={(e) => setEditResolutionSummary(e.target.value)}
                          maxLength={2000}
                          placeholder={
                            language === 'hi'
                              ? 'एडमिन / अधिकृत अधिकारी द्वारा संक्षिप्त निष्कर्ष...'
                              : 'Brief resolution summary by Admin / Authorized Person...'
                          }
                          className="w-full bg-tm-surface border border-tm-border focus:border-tm-accent disabled:opacity-70 rounded-xl px-3 py-2 text-xs text-tm-text focus:outline-none"
                        />
                      </div>

                      {ticketAccess.canEditTickets && (
                        <div className="flex justify-end">
                          <button
                            type="submit"
                            disabled={isSavingTicketEdit}
                            className="px-4 py-2 rounded-xl bg-tm-accent hover:bg-tm-accent-hover disabled:opacity-55 text-tm-accent-fg text-xs font-black"
                          >
                            {isSavingTicketEdit
                              ? language === 'hi'
                                ? 'सहेजा जा रहा है...'
                                : 'Saving...'
                              : language === 'hi'
                                ? 'टिकट अपडेट सहेजें'
                                : 'Save Ticket Updates'}
                          </button>
                        </div>
                      )}
                    </form>

                    {/* Replies & Official Answers Thread */}
                    <div className="space-y-3">
                      <h4 className="text-xs font-black uppercase tracking-wider text-tm-text flex items-center gap-1.5">
                        <MessageSquare className="w-3.5 h-3.5 text-tm-accent" />
                        <span>
                          {language === 'hi'
                            ? 'उत्तर एवं स्टाफ टिप्पणियाँ'
                            : 'Official Answers & Staff Notes'}{' '}
                          ({selectedTicket.replies?.length || 0})
                        </span>
                      </h4>

                      {(!selectedTicket.replies || selectedTicket.replies.length === 0) ? (
                        <div className="bg-tm-bg border border-tm-border rounded-2xl p-4 text-xs text-tm-text-muted text-center">
                          {language === 'hi'
                            ? 'अभी तक कोई उत्तर दर्ज नहीं हुआ है। नीचे आधिकारिक उत्तर लिखें।'
                            : 'No answers posted yet. Write an official response below.'}
                        </div>
                      ) : (
                        <div className="space-y-2.5 max-h-72 overflow-y-auto pr-1">
                          {selectedTicket.replies.map((rep) => (
                            <div
                              key={rep.id}
                              className={`p-3.5 rounded-2xl border space-y-1.5 ${
                                rep.isInternalNote
                                  ? 'bg-amber-500/8 border-amber-500/35'
                                  : 'bg-emerald-500/8 border-emerald-500/35'
                              }`}
                            >
                              <div className="flex flex-wrap items-center justify-between gap-2 text-[11px]">
                                <div className="flex flex-wrap items-center gap-1.5">
                                  <span className="font-black text-tm-text">{rep.authorName}</span>
                                  <span
                                    className={`text-[10px] font-black px-1.5 py-0.5 rounded uppercase ${
                                      rep.authorRole === 'admin'
                                        ? 'bg-red-500/15 text-red-700 dark:text-red-300'
                                        : 'bg-sky-500/15 text-sky-700 dark:text-sky-300'
                                    }`}
                                  >
                                    {rep.authorRole === 'admin' ? 'ADMIN' : rep.authorDesignation || 'AUTHORIZED'}
                                  </span>
                                  <span
                                    className={`text-[10px] font-bold px-1.5 py-0.5 rounded ${
                                      rep.isInternalNote
                                        ? 'bg-amber-500/20 text-amber-800 dark:text-amber-300'
                                        : 'bg-emerald-500/20 text-emerald-800 dark:text-emerald-300'
                                    }`}
                                  >
                                    {rep.isInternalNote
                                      ? language === 'hi'
                                        ? 'आंतरिक नोट'
                                        : 'Internal Note'
                                      : language === 'hi'
                                        ? 'आधिकारिक उत्तर'
                                        : 'Official Answer'}
                                  </span>
                                  {rep.isAiAssisted && (
                                    <span className="inline-flex items-center gap-1 text-[10px] font-bold px-1.5 py-0.5 rounded bg-tm-accent/15 border border-tm-accent/30 text-tm-accent">
                                      <Sparkles className="w-2.5 h-2.5" />
                                      <span>{language === 'hi' ? 'AI उत्तर' : 'AI Answer'}</span>
                                    </span>
                                  )}
                                </div>
                                <span className="text-[10px] text-tm-text-muted">
                                  {new Date(rep.createdAt).toLocaleString()}
                                </span>
                              </div>
                              <p className="text-xs sm:text-sm text-tm-text whitespace-pre-wrap leading-relaxed">
                                {rep.message}
                              </p>

                              {Array.isArray(rep.resources) && rep.resources.length > 0 && (
                                <div className="pt-2 border-t border-tm-border/60 flex flex-wrap gap-1.5">
                                  {rep.resources
                                    .filter((r) => /^https?:\/\//i.test(r.url))
                                    .map((resLink) => (
                                      <a
                                        key={resLink.id}
                                        href={resLink.url}
                                        target="_blank"
                                        rel="noopener noreferrer"
                                        className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-tm-surface border border-tm-border hover:border-tm-accent text-[11px] font-bold text-tm-accent transition-colors"
                                      >
                                        <Link2 className="w-3 h-3 shrink-0" />
                                        <span className="truncate max-w-[200px]">{resLink.title}</span>
                                        <ExternalLink className="w-3 h-3 shrink-0" />
                                      </a>
                                    ))}
                                </div>
                              )}

                              {rep.notificationDispatch && (
                                <div className="pt-1.5 flex flex-wrap items-center gap-2 text-[10px] text-tm-text-muted">
                                  <span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded bg-emerald-500/12 text-emerald-700 dark:text-emerald-300 font-bold">
                                    <BellRing className="w-3 h-3" />
                                    {rep.notificationDispatch.pushDispatched
                                      ? language === 'hi'
                                        ? 'पुश अपडेट भेजा गया'
                                        : 'Push Sent'
                                      : 'Push Skipped'}
                                  </span>
                                  <span
                                    className={`inline-flex items-center gap-1 px-1.5 py-0.5 rounded font-bold ${
                                      rep.notificationDispatch.emailSent
                                        ? 'bg-sky-500/12 text-sky-700 dark:text-sky-300'
                                        : 'bg-amber-500/12 text-amber-700 dark:text-amber-300'
                                    }`}
                                  >
                                    <Mail className="w-3 h-3" />
                                    {rep.notificationDispatch.emailSent
                                      ? language === 'hi'
                                        ? `ईमेल भेजा गया (${rep.notificationDispatch.emailProvider.toUpperCase()})`
                                        : `Email Sent (${rep.notificationDispatch.emailProvider.toUpperCase()})`
                                      : language === 'hi'
                                        ? 'ईमेल कतार/उपलब्ध नहीं'
                                        : 'Email Gateway Pending'}
                                  </span>
                                  <span>
                                    {rep.notificationDispatch.statusFrom} &rarr; {rep.notificationDispatch.statusTo}
                                  </span>
                                </div>
                              )}
                            </div>
                          ))}
                        </div>
                      )}

                      {/* Official Supporting Resources Summary */}
                      {Array.isArray(selectedTicket.officialResources) &&
                        selectedTicket.officialResources.length > 0 && (
                          <div className="bg-tm-bg border border-tm-border rounded-2xl p-3.5 space-y-2">
                            <p className="text-[11px] font-black uppercase tracking-wider text-tm-text-muted flex items-center gap-1.5">
                              <Link2 className="w-3.5 h-3.5 text-tm-accent" />
                              <span>
                                {language === 'hi'
                                  ? 'संलग्न आधिकारिक संसाधन लिंक'
                                  : 'Attached Official Supporting Resources'}
                              </span>
                            </p>
                            <div className="flex flex-wrap gap-2">
                              {selectedTicket.officialResources
                                .filter((r) => /^https?:\/\//i.test(r.url))
                                .map((r) => (
                                  <a
                                    key={r.id}
                                    href={r.url}
                                    target="_blank"
                                    rel="noopener noreferrer"
                                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-tm-surface border border-tm-border hover:border-tm-accent text-xs font-bold text-tm-accent"
                                  >
                                    <span>{r.title}</span>
                                    <ExternalLink className="w-3.5 h-3.5" />
                                  </a>
                                ))}
                            </div>
                          </div>
                        )}

                      {/* Admin & Authorized Staff Response Form */}
                      <AdminResponseForm
                        ticket={selectedTicket}
                        canAnswerTickets={ticketAccess.canAnswerTickets}
                        isAdmin={Boolean(isAdmin || ticketAccess.isAdmin)}
                        paymentPlans={availablePlans}
                        language={language}
                        onSubmitted={({ ticket }) => {
                          setTickets((prev) => prev.map((t) => (t.id === ticket.id ? ticket : t)));
                          void loadTicketDesk();
                        }}
                        onUserPlanUpgraded={(upgradedUser) => {
                          setCandidatePool((prev) => {
                            const exists = prev.some((u) => u.uid === upgradedUser.uid);
                            return exists
                              ? prev.map((u) => (u.uid === upgradedUser.uid ? upgradedUser : u))
                              : [upgradedUser, ...prev];
                          });
                          try {
                            const rawUsers = localStorage.getItem(STORAGE_KEYS.USERS);
                            const usersMap = rawUsers
                              ? (JSON.parse(rawUsers) as Record<string, UserProfile>)
                              : {};
                            usersMap[upgradedUser.uid] = upgradedUser;
                            localStorage.setItem(STORAGE_KEYS.USERS, JSON.stringify(usersMap));
                          } catch {
                            // Ignore localStorage quota failure
                          }
                          if (currentUser && currentUser.uid === upgradedUser.uid) {
                            void updateProfile({
                              plan: upgradedUser.plan,
                              planId: upgradedUser.planId,
                              planTitle: upgradedUser.planTitle,
                              planAssignedAt: upgradedUser.planAssignedAt,
                            });
                          }
                        }}
                        onNotify={notify}
                      />
                    </div>
                  </>
                )}
              </div>
            </div>
          </div>
        )
      )}

      {/* VIEW 3: AUTHORIZED PERSONS REGISTRY (STRICTLY ADMIN ONLY) */}
      {subTab === 'staff' && ticketAccess.canManageStaff && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          {/* Grant / Authorize Staff Form */}
          <form
            onSubmit={(e) => void handleAuthorizeStaffSubmit(e)}
            className="lg:col-span-5 bg-tm-surface border border-tm-border rounded-3xl p-5 sm:p-6 space-y-4 shadow-sm"
          >
            <div className="flex items-center gap-2.5 border-b border-tm-border pb-3">
              <UserPlus className="w-5 h-5 text-tm-accent" />
              <div>
                <h3 className="text-base font-black text-tm-text">
                  {language === 'hi' ? 'अधिकृत व्यक्ति जोड़ें' : 'Authorize Support Person'}
                </h3>
                <p className="text-xs text-tm-text-muted">
                  {language === 'hi'
                    ? 'अधिकृत व्यक्ति टिकट देख, संपादित व उत्तर दे सकेंगे।'
                    : 'Authorized persons can access, edit, update, and answer tickets.'}
                </p>
              </div>
            </div>

            {candidatePool.length > 0 && (
              <div>
                <label className="text-xs font-bold text-tm-text-soft block mb-1">
                  {language === 'hi' ? 'पंजीकृत उपयोगकर्ता चुनें (वैकल्पिक)' : 'Pick Registered User (Optional)'}
                </label>
                <SelectDropdown
                  value={staffPickerUid}
                  ariaLabel="Pick registered user to authorize"
                  options={[
                    { value: '', label: language === 'hi' ? '-- मैन्युअल विवरण भरें --' : '-- Enter details manually --' },
                    ...candidatePool
                      .filter((u) => u.role !== 'admin')
                      .map((u) => ({
                        value: u.uid,
                        label: `${u.fullName} (${u.email})`,
                      })),
                  ]}
                  onChange={handlePickCandidateForStaff}
                />
              </div>
            )}

            <div>
              <label className="text-xs font-bold text-tm-text-soft block mb-1">
                {language === 'hi' ? 'पूरा नाम' : 'Full Name'} *
              </label>
              <input
                type="text"
                required
                minLength={2}
                maxLength={100}
                value={staffFullName}
                onChange={(e) => setStaffFullName(e.target.value)}
                placeholder="e.g. Ankit Verma"
                className="w-full bg-tm-bg border border-tm-border focus:border-tm-accent rounded-xl px-3.5 py-2.5 text-sm text-tm-text focus:outline-none"
              />
            </div>

            <div>
              <label className="text-xs font-bold text-tm-text-soft block mb-1">
                {language === 'hi' ? 'ईमेल आईडी' : 'Registered Email'} *
              </label>
              <input
                type="email"
                required
                value={staffEmail}
                onChange={(e) => setStaffEmail(e.target.value)}
                placeholder="staff@aaravitsolutions.com"
                className="w-full bg-tm-bg border border-tm-border focus:border-tm-accent rounded-xl px-3.5 py-2.5 text-sm text-tm-text focus:outline-none"
              />
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="text-xs font-bold text-tm-text-soft block mb-1">
                  {language === 'hi' ? 'मोबाइल (वैकल्पिक)' : 'Mobile (Optional)'}
                </label>
                <input
                  type="text"
                  value={staffMobile}
                  onChange={(e) => setStaffMobile(e.target.value)}
                  placeholder="+9198XXXXXXXX"
                  className="w-full bg-tm-bg border border-tm-border focus:border-tm-accent rounded-xl px-3.5 py-2.5 text-sm text-tm-text focus:outline-none"
                />
              </div>

              <div>
                <label className="text-xs font-bold text-tm-text-soft block mb-1">
                  {language === 'hi' ? 'पदनाम (Designation)' : 'Designation'}
                </label>
                <input
                  type="text"
                  required
                  maxLength={80}
                  value={staffDesignation}
                  onChange={(e) => setStaffDesignation(e.target.value)}
                  placeholder="Support Executive"
                  className="w-full bg-tm-bg border border-tm-border focus:border-tm-accent rounded-xl px-3.5 py-2.5 text-sm text-tm-text focus:outline-none"
                />
              </div>
            </div>

            <div className="bg-tm-bg border border-tm-border rounded-2xl p-3.5 space-y-2.5">
              <label className="flex items-center justify-between gap-2 text-xs font-bold text-tm-text cursor-pointer">
                <span>{language === 'hi' ? 'टिकट संपादन व अपडेट अनुमति (Edit/Update)' : 'Can Edit & Update Tickets'}</span>
                <input
                  type="checkbox"
                  checked={staffCanEdit}
                  onChange={(e) => setStaffCanEdit(e.target.checked)}
                  className="w-4 h-4 accent-tm-accent"
                />
              </label>
              <label className="flex items-center justify-between gap-2 text-xs font-bold text-tm-text cursor-pointer">
                <span>{language === 'hi' ? 'आधिकारिक उत्तर देने की अनुमति (Answer)' : 'Can Answer Support Tickets'}</span>
                <input
                  type="checkbox"
                  checked={staffCanAnswer}
                  onChange={(e) => setStaffCanAnswer(e.target.checked)}
                  className="w-4 h-4 accent-tm-accent"
                />
              </label>
            </div>

            <button
              type="submit"
              disabled={isSavingStaff}
              className="w-full py-2.5 rounded-xl bg-tm-accent hover:bg-tm-accent-hover disabled:opacity-55 text-tm-accent-fg text-xs font-black flex items-center justify-center gap-1.5"
            >
              <ShieldCheck className="w-4 h-4" />
              <span>
                {isSavingStaff
                  ? language === 'hi'
                    ? 'अधिकृत किया जा रहा है...'
                    : 'Authorizing...'
                  : language === 'hi'
                    ? 'अधिकृत व्यक्ति सहेजें'
                    : 'Grant Ticket Authorization'}
              </span>
            </button>
          </form>

          {/* Authorized Staff List */}
          <div className="lg:col-span-7 bg-tm-surface border border-tm-border rounded-3xl p-5 sm:p-6 space-y-4 shadow-sm">
            <div className="flex items-center justify-between border-b border-tm-border pb-3">
              <div>
                <h3 className="text-base font-black text-tm-text">
                  {language === 'hi'
                    ? 'अधिकृत टिकट अधिकारी सूची'
                    : 'Authorized Ticket Personnel'}
                </h3>
                <p className="text-xs text-tm-text-muted">
                  {language === 'hi'
                    ? 'एडमिन के अलावा केवल नीचे सूचीबद्ध सक्रिय व्यक्ति ही टिकट प्रबंधित कर सकते हैं।'
                    : 'Only Admin and the active individuals listed below can view, edit, update, and answer tickets.'}
                </p>
              </div>
              <button
                type="button"
                onClick={() => void loadStaffRegistry()}
                disabled={isLoadingStaff}
                className="p-2 rounded-xl bg-tm-bg border border-tm-border hover:border-tm-accent text-tm-text"
              >
                <RefreshCw className={`w-4 h-4 text-tm-accent ${isLoadingStaff ? 'animate-spin' : ''}`} />
              </button>
            </div>

            {allStaffList.length === 0 ? (
              <div className="py-12 text-center text-xs text-tm-text-muted">
                {language === 'hi'
                  ? 'अभी कोई अतिरिक्त अधिकृत व्यक्ति नहीं जोड़ा गया है। वर्तमान में केवल मुख्य एडमिन के पास अधिकार है।'
                  : 'No additional authorized staff added yet. Currently only Primary Admin holds ticket permissions.'}
              </div>
            ) : (
              <div className="space-y-3">
                {allStaffList.map((s) => (
                  <div
                    key={s.uid}
                    className="bg-tm-bg border border-tm-border rounded-2xl p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                  >
                    <div className="space-y-1 min-w-0">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="text-sm font-black text-tm-text">{s.fullName}</span>
                        <span className="text-[10px] font-bold px-2 py-0.5 rounded bg-tm-surface border border-tm-border text-tm-accent">
                          {s.designation}
                        </span>
                        <span
                          className={`text-[10px] font-black px-2 py-0.5 rounded ${
                            s.active
                              ? 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-300'
                              : 'bg-red-500/15 text-red-700 dark:text-red-300'
                          }`}
                        >
                          {s.active ? 'ACTIVE' : 'PAUSED'}
                        </span>
                      </div>
                      <p className="text-xs text-tm-text-muted truncate">
                        {s.email}
                        {s.mobile ? ` · ${s.mobile}` : ''}
                      </p>
                    </div>

                    <div className="flex flex-wrap items-center gap-1.5 shrink-0">
                      <button
                        type="button"
                        onClick={() => void handleToggleStaffFlag(s, 'active')}
                        className={`px-2.5 py-1 rounded-lg text-[11px] font-bold border ${
                          s.active
                            ? 'bg-emerald-500/12 border-emerald-500/35 text-emerald-700 dark:text-emerald-300'
                            : 'bg-tm-surface border-tm-border text-tm-text-muted'
                        }`}
                      >
                        {s.active ? 'Active' : 'Enable'}
                      </button>
                      <button
                        type="button"
                        onClick={() => void handleToggleStaffFlag(s, 'canEdit')}
                        className={`px-2.5 py-1 rounded-lg text-[11px] font-bold border ${
                          s.canEdit
                            ? 'bg-sky-500/12 border-sky-500/35 text-sky-700 dark:text-sky-300'
                            : 'bg-tm-surface border-tm-border text-tm-text-muted'
                        }`}
                      >
                        Edit: {s.canEdit ? 'ON' : 'OFF'}
                      </button>
                      <button
                        type="button"
                        onClick={() => void handleToggleStaffFlag(s, 'canAnswer')}
                        className={`px-2.5 py-1 rounded-lg text-[11px] font-bold border ${
                          s.canAnswer
                            ? 'bg-purple-500/12 border-purple-500/35 text-purple-700 dark:text-purple-300'
                            : 'bg-tm-surface border-tm-border text-tm-text-muted'
                        }`}
                      >
                        Answer: {s.canAnswer ? 'ON' : 'OFF'}
                      </button>
                      <button
                        type="button"
                        onClick={() => setConfirmRemoveStaff(s)}
                        className="p-1.5 rounded-lg bg-red-500/10 hover:bg-red-500/20 border border-red-500/35 text-red-600 dark:text-red-400"
                        title={language === 'hi' ? 'अधिकार हटाएं' : 'Revoke Access'}
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      )}

      {/* Delete Ticket Confirmation Modal */}
      {confirmDeleteTicket && (
        <div className="fixed inset-0 z-50 bg-black/70 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-tm-surface border border-tm-border rounded-2xl max-w-md w-full p-5 space-y-4 shadow-2xl">
            <div className="flex items-center justify-between">
              <h3 className="text-base font-black text-tm-text">
                {language === 'hi' ? 'टिकट हटाने की पुष्टि' : 'Confirm Delete Ticket'}
              </h3>
              <button
                type="button"
                onClick={() => setConfirmDeleteTicket(null)}
                className="text-tm-text-muted hover:text-tm-text"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <p className="text-xs sm:text-sm text-tm-text-soft">
              {language === 'hi'
                ? `क्या आप वाकई टिकट ${confirmDeleteTicket.ticketNumber} को स्थायी रूप से हटाना चाहते हैं?`
                : `Are you sure you want to permanently delete ticket ${confirmDeleteTicket.ticketNumber}?`}
            </p>
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setConfirmDeleteTicket(null)}
                className="px-4 py-2 rounded-xl bg-tm-bg border border-tm-border text-xs font-bold text-tm-text"
              >
                {language === 'hi' ? 'रद्द करें' : 'Cancel'}
              </button>
              <button
                type="button"
                onClick={() => void handleConfirmDeleteTicket()}
                className="px-4 py-2 rounded-xl bg-red-600 hover:bg-red-700 text-white text-xs font-black"
              >
                {language === 'hi' ? 'हटाएं' : 'Delete Ticket'}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Revoke Staff Confirmation Modal */}
      {confirmRemoveStaff && (
        <div className="fixed inset-0 z-50 bg-black/70 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-tm-surface border border-tm-border rounded-2xl max-w-md w-full p-5 space-y-4 shadow-2xl">
            <div className="flex items-center justify-between">
              <h3 className="text-base font-black text-tm-text">
                {language === 'hi' ? 'स्टाफ अधिकार समाप्त करें' : 'Revoke Ticket Access'}
              </h3>
              <button
                type="button"
                onClick={() => setConfirmRemoveStaff(null)}
                className="text-tm-text-muted hover:text-tm-text"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <p className="text-xs sm:text-sm text-tm-text-soft">
              {language === 'hi'
                ? `क्या आप वाकई ${confirmRemoveStaff.fullName} (${confirmRemoveStaff.email}) के टिकट प्रबंधन अधिकार समाप्त करना चाहते हैं?`
                : `Revoke all support ticket access, edit, and answer permissions for ${confirmRemoveStaff.fullName}?`}
            </p>
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setConfirmRemoveStaff(null)}
                className="px-4 py-2 rounded-xl bg-tm-bg border border-tm-border text-xs font-bold text-tm-text"
              >
                {language === 'hi' ? 'रद्द करें' : 'Cancel'}
              </button>
              <button
                type="button"
                onClick={() => void handleConfirmRemoveStaff()}
                className="px-4 py-2 rounded-xl bg-red-600 hover:bg-red-700 text-white text-xs font-black"
              >
                {language === 'hi' ? 'अधिकार समाप्त करें' : 'Revoke Access'}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* In-App Lightbox Modal for Ticket Form Attachment Preview */}
      {previewTicketImage && isSafeTicketImageSrc(previewTicketImage.dataUrl) && (
        <div
          role="dialog"
          aria-modal="true"
          className="fixed inset-0 z-50 bg-black/80 backdrop-blur-sm flex items-center justify-center p-4"
          onClick={() => setPreviewTicketImage(null)}
        >
          <div
            className="bg-tm-surface border border-tm-border rounded-2xl max-w-3xl w-full overflow-hidden shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between gap-3 px-4 py-3 border-b border-tm-border">
              <div className="flex items-center gap-2 min-w-0">
                <span
                  className={`px-2 py-0.5 rounded text-[10px] font-black uppercase shrink-0 ${
                    previewTicketImage.kind === 'payment_confirmation'
                      ? 'bg-emerald-600 text-white'
                      : 'bg-sky-600 text-white'
                  }`}
                >
                  {previewTicketImage.kind === 'payment_confirmation'
                    ? language === 'hi'
                      ? 'पेमेंट रसीद'
                      : 'Payment Receipt'
                    : language === 'hi'
                      ? 'स्क्रीनशॉट'
                      : 'Screenshot'}
                </span>
                <span className="text-xs sm:text-sm font-bold text-tm-text truncate">
                  {previewTicketImage.name}
                </span>
              </div>
              <button
                type="button"
                onClick={() => setPreviewTicketImage(null)}
                className="p-1.5 rounded-lg hover:bg-tm-bg text-tm-text-muted hover:text-tm-text"
                aria-label="Close attachment preview"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="bg-black/90 flex items-center justify-center p-3 max-h-[75vh] overflow-auto">
              <img
                src={previewTicketImage.dataUrl}
                alt={previewTicketImage.name}
                referrerPolicy="no-referrer"
                className="max-w-full max-h-[68vh] object-contain rounded-lg"
              />
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

import React, { useState, useEffect } from 'react';
import { 
  ShieldCheck, 
  ShieldAlert, 
  PlusCircle, 
  Edit3, 
  Trash2, 
  Users, 
  Award, 
  Calendar, 
  Save, 
  X, 
  CheckCircle, 
  Search,
  Filter,
  Layers,
  Lock,
  Bell,
  Send,
  Flame,
  BookOpen,
  Eye,
  Smartphone,
  Clock,
  Cpu,
  Phone,
  Mail,
  MapPin,
  Crown,
  AlertTriangle,
  KeyRound,
  RefreshCw,
  Copy,
  EyeOff,
  Briefcase,
  ExternalLink,
  FileDown,
  Globe,
  Megaphone,
  MoreHorizontal,
  BarChart3,
  Activity,
  CalendarDays,
  Download,
  Landmark,
  Ticket,
  Youtube,
  Link2,
  Video,
  Play,
  Loader2,
  Volume2,
  VolumeX,
  Sparkles,
  GripVertical,
  ArrowUp,
  ArrowDown,
  ArrowUpToLine,
} from 'lucide-react';
import { ActionDropdown, ActionDropdownItem, SelectDropdown } from './DropdownMenu';
import { VisitorAnalyticsPanel } from './VisitorAnalyticsPanel';
import { GovtJobsAdminManager } from './GovtJobsAdminManager';
import { AdminPaymentSettingsPanel } from './AdminPaymentSettingsPanel';
import { SeoMarketingAdminPanel } from './SeoMarketingAdminPanel';
import { SupportTicketsView } from './SupportTicketsView';
import { YouTubeAutomationAdminPanel } from './YouTubeAutomationAdminPanel';
import { CircularAvatar } from './CircularAvatar';
import {
  Question,
  UserProfile,
  ScoreCard,
  ExamType,
  PaperType,
  SubjectCode,
  DifficultyLevel,
  AppNotification,
  NotificationType,
  Gender,
  Category,
  Qualification,
  MembershipPlan,
  OfficialJobUpdate,
  OfficialJobsFeedResponse,
  WebsiteAnalyticsSummary,
  YouTubeVideoRecord,
  YouTubePrivacyStatus,
  YouTubeAspectRatio,
} from '../types';
import { useLanguage } from '../context/LanguageContext';
import { useAuth } from '../context/AuthContext';
import { 
  getQuestionBank, 
  addOrUpdateQuestion, 
  deleteQuestionFromBank, 
  getAllUsers, 
  getAllScoreCards,
  updateUserProfileByAdmin,
  deleteUserProfile,
  deleteScoreCardFromDatabase,
  deleteScoreCardsBulkFromDatabase
} from '../firebase/db';
import { 
  fetchAllNotifications, 
  broadcastNotification, 
  deleteNotificationById 
} from '../firebase/messaging';
import {
  adminRemoveUserPassword,
  adminUpdateUserPassword,
  dispatchOtpNotification,
  fetchCloudCredentialStatuses,
  generateTemporaryPassword,
  isAdminIdentifier,
  UserPasswordStatus
} from '../utils/otpService';
import { APP_PACKAGE_ID, APP_VERSION } from '../utils/deviceTelemetry';
import { ALL_PAPER_YEARS } from '../data/seedQuestions';
import { CLOUD_UPDATED_EVENT } from '../utils/cloudSync';
import {
  fetchWebsiteAnalyticsSummary,
  formatViewDisplayName,
  VISITOR_TRACKED_EVENT,
} from '../utils/visitorTracker';
import {
  deleteYouTubeVideoRecord,
  extractYouTubeVideoIdClient,
  fetchPublicYouTubeVideos,
  fetchYouTubeAdminState,
  fetchYouTubeVideoMetadataPreview,
  getInMemoryYouTubeToken,
  reorderYouTubeVideos,
  saveYouTubeVideoRecord,
  updateYouTubeVideoRecord,
  YOUTUBE_VIDEOS_UPDATED_EVENT,
  YouTubeOEmbedPreview,
} from '../utils/youtubeService';

interface AdminPanelProps {
  onOpenAuth: () => void;
}

export const AdminPanel: React.FC<AdminPanelProps> = ({ onOpenAuth }) => {
  const { t, language } = useLanguage();
  const { currentUser, isAdmin, updateProfile } = useAuth();

  const [activeTab, setActiveTab] = useState<'analytics' | 'users' | 'questions' | 'scorecards' | 'govt_jobs' | 'payments' | 'marketing' | 'youtube_ai' | 'tickets' | 'notifications'>('analytics');
  const [questions, setQuestions] = useState<Question[]>([]);
  const [users, setUsers] = useState<UserProfile[]>([]);
  const [scoreCards, setScoreCards] = useState<ScoreCard[]>([]);
  const [notifications, setNotifications] = useState<AppNotification[]>([]);
  const [analyticsSummary, setAnalyticsSummary] = useState<WebsiteAnalyticsSummary | null>(null);
  const [isAnalyticsLoading, setIsAnalyticsLoading] = useState(false);
  const [isLoading, setIsLoading] = useState(true);

  // Question editing / adding modal
  const [editingQuestion, setEditingQuestion] = useState<Partial<Question> | null>(null);
  const [isNewQuestion, setIsNewQuestion] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [filterExam, setFilterExam] = useState<string>('all');
  const [filterYear, setFilterYear] = useState<string>('all');
  const [questionPage, setQuestionPage] = useState<number>(1);
  const [statusMessage, setStatusMessage] = useState<{ type: 'success' | 'error'; text: string } | null>(null);

  // User Management & Telemetry state
  const [userSearchQuery, setUserSearchQuery] = useState('');
  const [userRoleFilter, setUserRoleFilter] = useState<'all' | 'admin' | 'candidate'>('all');
  const [userPlanFilter, setUserPlanFilter] = useState<'all' | 'pro' | 'free'>('all');
  const [viewingUser, setViewingUser] = useState<UserProfile | null>(null);
  const [editingUser, setEditingUser] = useState<UserProfile | null>(null);
  const [isSavingUser, setIsSavingUser] = useState(false);

  // Admin Password Management Modal state
  const [passwordStatuses, setPasswordStatuses] = useState<Record<string, UserPasswordStatus>>({});
  const [passwordUser, setPasswordUser] = useState<UserProfile | null>(null);
  const [newPasswordInput, setNewPasswordInput] = useState('');
  const [showNewPassword, setShowNewPassword] = useState(false);
  const [generatedTempPassword, setGeneratedTempPassword] = useState<string | null>(null);
  const [generatedResetOtp, setGeneratedResetOtp] = useState<string | null>(null);
  const [isUpdatingPassword, setIsUpdatingPassword] = useState(false);

  // Score Cards Filter & Deletion state
  const [scoreSearchQuery, setScoreSearchQuery] = useState('');
  const [scoreResultFilter, setScoreResultFilter] = useState<'all' | 'QUALIFIED' | 'NOT_QUALIFIED'>('all');
  const [selectedScoreCardIds, setSelectedScoreCardIds] = useState<Set<string>>(new Set());

  // In-app Confirmation Modal (avoids window.confirm inside iframes)
  const [confirmModal, setConfirmModal] = useState<{
    title: string;
    message: string;
    confirmLabel?: string;
    onConfirm: () => Promise<void> | void;
  } | null>(null);

  // New Year modal
  const [showAddYearModal, setShowAddYearModal] = useState(false);
  const [newYearInput, setNewYearInput] = useState('2027');

  // FCM Notification Broadcast Form State
  const [notifType, setNotifType] = useState<NotificationType>('new_mock_test');
  const [notifTitleHi, setNotifTitleHi] = useState('🎯 नया मॉक टेस्ट: UPTET 2026 विशेष टेस्ट');
  const [notifTitleEn, setNotifTitleEn] = useState('🎯 New Mock Test: UPTET 2026 Special Mock Paper');
  const [notifMsgHi, setNotifMsgHi] = useState('150 बहुविकल्पीय प्रश्न (MCQ) विस्तृत हिंदी और अंग्रेजी व्याख्या सहित लाइव कर दिए गए हैं।');
  const [notifMsgEn, setNotifMsgEn] = useState('150 MCQs with detailed bilingual explanations are now available for practice.');
  const [notifOrg, setNotifOrg] = useState('');
  const [notifPostName, setNotifPostName] = useState('');
  const [notifState, setNotifState] = useState('All India (Central)');
  const [notifJobScope, setNotifJobScope] = useState<'Central Govt' | 'State Govt'>('State Govt');
  const [notifVacancies, setNotifVacancies] = useState('');
  const [notifQualification, setNotifQualification] = useState('');
  const [notifReleaseDate, setNotifReleaseDate] = useState(() => new Date().toISOString().slice(0, 10));
  const [notifAppStartDate, setNotifAppStartDate] = useState('');
  const [notifLastDate, setNotifLastDate] = useState('');
  const [notifExamDate, setNotifExamDate] = useState('');
  const [notifResultDate, setNotifResultDate] = useState('');
  const [notifPortalSource, setNotifPortalSource] = useState('');
  const [notifApplyUrl, setNotifApplyUrl] = useState('');
  const [notifPdfUrl, setNotifPdfUrl] = useState('');
  const [liveOfficialJobsAdmin, setLiveOfficialJobsAdmin] = useState<OfficialJobUpdate[]>([]);
  const [isFetchingOfficialJobsAdmin, setIsFetchingOfficialJobsAdmin] = useState(false);
  const [isBroadcasting, setIsBroadcasting] = useState(false);

  // Front-End YouTube Video Links Manager state (displayed on Home Page)
  const [ytLinksList, setYtLinksList] = useState<YouTubeVideoRecord[]>([]);
  const [ytPublicFeed, setYtPublicFeed] = useState<Partial<YouTubeVideoRecord>[]>([]);
  const [isLoadingYtLinks, setIsLoadingYtLinks] = useState(false);
  const [ytLinkSearch, setYtLinkSearch] = useState('');
  const [isNewYtLink, setIsNewYtLink] = useState(false);
  const [savingYtLink, setSavingYtLink] = useState(false);
  const [ytBusyId, setYtBusyId] = useState<string | null>(null);
  const [editingYtLink, setEditingYtLink] = useState<{
    id?: string;
    youtubeUrl: string;
    title: string;
    topic: string;
    language: 'hi' | 'en';
    aspectRatio: YouTubeAspectRatio;
    privacyStatus: YouTubePrivacyStatus;
    status: 'published' | 'scheduled';
    description: string;
    notes: string;
    youtubeVideoId?: string;
  } | null>(null);
  const [ytAutoPlayPreview, setYtAutoPlayPreview] = useState(true);
  const [ytPreviewMuted, setYtPreviewMuted] = useState(true);
  const [ytPreviewReplayKey, setYtPreviewReplayKey] = useState(0);
  const [ytOEmbedMeta, setYtOEmbedMeta] = useState<YouTubeOEmbedPreview | null>(null);
  const [isFetchingYtMeta, setIsFetchingYtMeta] = useState(false);
  const [ytPreviewModalVideo, setYtPreviewModalVideo] = useState<Partial<YouTubeVideoRecord> | null>(null);
  const [isReorderingYt, setIsReorderingYt] = useState(false);
  const [ytDraggingId, setYtDraggingId] = useState<string | null>(null);
  const [ytDragOverId, setYtDragOverId] = useState<string | null>(null);
  const [ytDragScope, setYtDragScope] = useState<'public' | 'all' | null>(null);

  const loadAnalyticsOnly = async () => {
    setIsAnalyticsLoading(true);
    try {
      const summary = await fetchWebsiteAnalyticsSummary(currentUser, isAdmin);
      if (summary) setAnalyticsSummary(summary);
    } finally {
      setIsAnalyticsLoading(false);
    }
  };

  const loadYouTubeLinksOnly = async () => {
    setIsLoadingYtLinks(true);
    try {
      const pubRes = await fetchPublicYouTubeVideos().catch(() => null);
      if (pubRes?.ok && Array.isArray(pubRes.videos)) {
        setYtPublicFeed(pubRes.videos);
      }
      if (isAdmin) {
        const adminState = await fetchYouTubeAdminState().catch(() => null);
        if (adminState?.videos) {
          setYtLinksList(adminState.videos);
        }
      }
    } finally {
      setIsLoadingYtLinks(false);
    }
  };

  useEffect(() => {
    void loadData();
    void loadYouTubeLinksOnly();
    const onCloudUpdated = () => {
      void loadData();
    };
    const onVisitorTracked = () => {
      void loadAnalyticsOnly();
    };
    const onYtVideosUpdated = () => {
      void loadYouTubeLinksOnly();
    };
    window.addEventListener(CLOUD_UPDATED_EVENT, onCloudUpdated);
    window.addEventListener(VISITOR_TRACKED_EVENT, onVisitorTracked);
    window.addEventListener(YOUTUBE_VIDEOS_UPDATED_EVENT, onYtVideosUpdated);
    return () => {
      window.removeEventListener(CLOUD_UPDATED_EVENT, onCloudUpdated);
      window.removeEventListener(VISITOR_TRACKED_EVENT, onVisitorTracked);
      window.removeEventListener(YOUTUBE_VIDEOS_UPDATED_EVENT, onYtVideosUpdated);
    };
  }, [currentUser?.uid, isAdmin]);

  // Verify official YouTube thumbnail & title via oEmbed whenever the admin types/edits a YouTube URL
  const currentYtEditingVideoId = editingYtLink
    ? extractYouTubeVideoIdClient(editingYtLink.youtubeUrl)
    : '';

  useEffect(() => {
    if (!editingYtLink || !currentYtEditingVideoId) {
      setYtOEmbedMeta(null);
      setIsFetchingYtMeta(false);
      return;
    }

    let cancelled = false;
    const controller = new AbortController();
    setIsFetchingYtMeta(true);

    const timer = window.setTimeout(() => {
      fetchYouTubeVideoMetadataPreview(currentYtEditingVideoId, controller.signal)
        .then((meta) => {
          if (cancelled) return;
          setYtOEmbedMeta(meta);
          if (meta?.title) {
            setEditingYtLink((prev) => {
              if (!prev) return prev;
              const prevVidId = extractYouTubeVideoIdClient(prev.youtubeUrl);
              if (prevVidId !== meta.videoId) return prev;
              if (prev.title.trim()) return prev;
              return { ...prev, title: meta.title.slice(0, 100) };
            });
          }
        })
        .catch(() => {
          if (!cancelled) setYtOEmbedMeta(null);
        })
        .finally(() => {
          if (!cancelled) setIsFetchingYtMeta(false);
        });
    }, 250);

    return () => {
      cancelled = true;
      window.clearTimeout(timer);
      controller.abort();
    };
  }, [Boolean(editingYtLink), currentYtEditingVideoId]);

  const loadData = async () => {
    setIsLoading(true);
    setIsAnalyticsLoading(true);
    try {
      const [qs, us, scs, notifs, summary] = await Promise.all([
        getQuestionBank(),
        getAllUsers(),
        getAllScoreCards(),
        fetchAllNotifications(),
        fetchWebsiteAnalyticsSummary(currentUser, isAdmin),
      ]);
      setQuestions(qs);
      setUsers(us);
      setScoreCards(scs);
      setNotifications(notifs);
      if (summary) setAnalyticsSummary(summary);
      if (us.length > 0) {
        const statuses = await fetchCloudCredentialStatuses(
          us.map((u) => ({ uid: u.uid, email: u.email, mobile: u.mobile }))
        );
        setPasswordStatuses(statuses);
      }
    } catch (e) {
      console.error('Error loading admin data:', e);
    } finally {
      setIsLoading(false);
      setIsAnalyticsLoading(false);
    }
  };

  const showNotification = (msg: string, type: 'success' | 'error' = 'success') => {
    setStatusMessage({ type, text: msg });
    setTimeout(() => setStatusMessage(null), 4000);
  };

  const handleOpenAddYtLink = () => {
    setIsNewYtLink(true);
    setEditingYtLink({
      youtubeUrl: '',
      title: '',
      topic: 'UPTET',
      language: language === 'hi' ? 'hi' : 'en',
      aspectRatio: '16:9',
      privacyStatus: 'public',
      status: 'published',
      description: '',
      notes: 'Manually added in Admin Panel for Home Page display.',
    });
  };

  const handleOpenEditYtLink = (vid: Partial<YouTubeVideoRecord>) => {
    setIsNewYtLink(false);
    setEditingYtLink({
      id: vid.id,
      youtubeUrl: vid.youtubeUrl || '',
      title: vid.title || '',
      topic: vid.topic || 'UPTET',
      language: vid.language === 'en' ? 'en' : 'hi',
      aspectRatio: vid.aspectRatio === '9:16' ? '9:16' : '16:9',
      privacyStatus: vid.privacyStatus || 'public',
      status: vid.status === 'scheduled' ? 'scheduled' : 'published',
      description: vid.description || '',
      notes: vid.notes || '',
      youtubeVideoId: vid.youtubeVideoId,
    });
  };

  const handleSaveYtLinkForm = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingYtLink) return;
    const rawUrl = editingYtLink.youtubeUrl.trim();
    const cleanTitle = editingYtLink.title.trim();
    const extractedId = extractYouTubeVideoIdClient(rawUrl);

    if (!cleanTitle) {
      showNotification(
        language === 'hi' ? 'कृपया वीडियो शीर्षक दर्ज करें।' : 'Please enter a video title.',
        'error'
      );
      return;
    }
    if (!rawUrl || (!extractedId && !/^https?:\/\/(www\.)?(youtube\.com|youtu\.be)\//i.test(rawUrl))) {
      showNotification(
        language === 'hi'
          ? 'कृपया मान्य YouTube वीडियो लिंक (youtube.com/watch?v=... या youtu.be/...) या 11-अक्षर का वीडियो ID दर्ज करें।'
          : 'Please enter a valid YouTube link (youtube.com/watch?v=... or youtu.be/...) or 11-character video ID.',
        'error'
      );
      return;
    }

    const normalizedUrl = extractedId
      ? `https://www.youtube.com/watch?v=${extractedId}`
      : rawUrl.startsWith('http://')
        ? `https://${rawUrl.slice(7)}`
        : rawUrl.startsWith('https://')
          ? rawUrl
          : `https://${rawUrl}`;

    setSavingYtLink(true);
    try {
      if (isNewYtLink || !editingYtLink.id) {
        await saveYouTubeVideoRecord({
          youtubeUrl: normalizedUrl,
          youtubeVideoId: extractedId || undefined,
          thumbnailUrl: extractedId ? `https://i.ytimg.com/vi/${extractedId}/hqdefault.jpg` : undefined,
          title: cleanTitle,
          topic: editingYtLink.topic || 'UPTET',
          language: editingYtLink.language,
          aspectRatio: editingYtLink.aspectRatio,
          privacyStatus: editingYtLink.privacyStatus,
          status: editingYtLink.status,
          description:
            editingYtLink.description.trim() ||
            `${cleanTitle}\n\nWatch on @Aarav_IT_Solutions_officials & attempt free mock tests on TET MASTER.`,
          notes: editingYtLink.notes.trim() || 'Added manually in Admin Panel.',
          createdBy: currentUser?.email || 'admin',
        });
        showNotification(
          language === 'hi'
            ? '✅ YouTube वीडियो लिंक सफलतापूर्वक जोड़ा गया और फ्रंट-एंड पर अपडेट किया गया!'
            : '✅ YouTube video link added and synced to the front-end!'
        );
      } else {
        await updateYouTubeVideoRecord(editingYtLink.id, {
          youtubeUrl: normalizedUrl,
          title: cleanTitle,
          topic: editingYtLink.topic || 'UPTET',
          language: editingYtLink.language,
          aspectRatio: editingYtLink.aspectRatio,
          privacyStatus: editingYtLink.privacyStatus,
          status: editingYtLink.status,
          description: editingYtLink.description.trim(),
          notes: editingYtLink.notes.trim(),
          syncToYouTube: Boolean(getInMemoryYouTubeToken() && (extractedId || editingYtLink.youtubeVideoId)),
        });
        showNotification(
          language === 'hi'
            ? '✅ YouTube वीडियो लिंक अपडेट कर दिया गया!'
            : '✅ Front-end YouTube video link updated!'
        );
      }
      setEditingYtLink(null);
      await loadYouTubeLinksOnly();
    } catch (err: any) {
      showNotification(err?.message || 'Could not save YouTube video link.', 'error');
    } finally {
      setSavingYtLink(false);
    }
  };

  const handleToggleYtFrontEndVisibility = async (vid: YouTubeVideoRecord) => {
    setYtBusyId(vid.id);
    const isCurrentlyLiveOnFrontEnd = vid.status === 'published' && vid.privacyStatus === 'public';
    const nextPrivacy: YouTubePrivacyStatus = isCurrentlyLiveOnFrontEnd ? 'unlisted' : 'public';
    try {
      await updateYouTubeVideoRecord(vid.id, {
        status: 'published',
        privacyStatus: nextPrivacy,
        syncToYouTube: false,
      });
      showNotification(
        isCurrentlyLiveOnFrontEnd
          ? language === 'hi'
            ? 'वीडियो को होम पेज फ़्रंट-एंड से छुपाया गया (Unlisted)।'
            : 'Video hidden from front-end Home Page feed (set to Unlisted).'
          : language === 'hi'
            ? '✅ वीडियो अब होम पेज फ़्रंट-एंड पर लाइव है!'
            : '✅ Video is now live on the front-end Home Page!'
      );
      await loadYouTubeLinksOnly();
    } catch (err: any) {
      showNotification(err?.message || 'Could not update video visibility.', 'error');
    } finally {
      setYtBusyId(null);
    }
  };

  const handleRemoveYtLink = (vid: YouTubeVideoRecord) => {
    setConfirmModal({
      title: language === 'hi' ? 'YouTube वीडियो लिंक हटाएं?' : 'Remove YouTube Video Link?',
      message:
        language === 'hi'
          ? `क्या आप "${vid.title}" को वेबसाइट के फ़्रंट-एंड और एडमिन सूची से हटाना चाहते हैं?`
          : `Remove "${vid.title}" from the front-end video feed and Admin list? (Your YouTube channel video itself is not deleted.)`,
      confirmLabel: language === 'hi' ? 'हटाएं (Remove)' : 'Remove Link',
      onConfirm: async () => {
        setYtBusyId(vid.id);
        try {
          await deleteYouTubeVideoRecord(vid.id);
          await loadYouTubeLinksOnly();
          showNotification(
            language === 'hi'
              ? '🗑️ YouTube वीडियो लिंक हटा दिया गया।'
              : '🗑️ YouTube video link removed from front-end list.'
          );
        } catch (err: any) {
          showNotification(err?.message || 'Failed to remove video link.', 'error');
        } finally {
          setYtBusyId(null);
        }
      },
    });
  };

  const commitYouTubePriorityOrder = async (orderedIds: string[]) => {
    if (isReorderingYt || orderedIds.length === 0) return;
    const byId = new Map(ytLinksList.map((v) => [v.id, v]));
    const nextList: YouTubeVideoRecord[] = [];
    const seen = new Set<string>();
    for (const id of orderedIds) {
      const rec = byId.get(id);
      if (rec && !seen.has(id)) {
        seen.add(id);
        nextList.push({ ...rec, displayOrder: nextList.length });
      }
    }
    for (const rec of ytLinksList) {
      if (!seen.has(rec.id)) {
        seen.add(rec.id);
        nextList.push({ ...rec, displayOrder: nextList.length });
      }
    }

    // Optimistic update for snappy drag/reorder feedback
    setYtLinksList(nextList);
    setYtPublicFeed(
      nextList
        .filter((v) => v.status === 'published' && v.privacyStatus === 'public' && Boolean(v.youtubeUrl))
        .slice(0, 6)
    );

    setIsReorderingYt(true);
    try {
      const result = await reorderYouTubeVideos(nextList.map((v) => v.id));
      setYtLinksList(result.videos);
      setYtPublicFeed(result.publicVideos);
      showNotification(
        language === 'hi'
          ? '✅ वीडियो क्रम अपडेट हो गया — होम पेज फ़्रंट-एंड पर प्राथमिकता लागू!'
          : '✅ Video priority order saved — Home Page front-end order updated!'
      );
    } catch (err: any) {
      showNotification(err?.message || 'Failed to save video priority order.', 'error');
      await loadYouTubeLinksOnly();
    } finally {
      setIsReorderingYt(false);
    }
  };

  const handleMoveYtVideo = async (
    videoId: string,
    direction: 'top' | 'up' | 'down',
    scope: 'public' | 'all'
  ) => {
    if (isReorderingYt || !videoId) return;
    const fullIds = ytLinksList.map((v) => v.id);
    const currentIdx = fullIds.indexOf(videoId);
    if (currentIdx === -1) return;

    if (direction === 'top') {
      if (currentIdx === 0) return;
      const reordered = [videoId, ...fullIds.filter((id) => id !== videoId)];
      await commitYouTubePriorityOrder(reordered);
      return;
    }

    if (scope === 'public') {
      const liveIds = ytLinksList
        .filter((v) => v.status === 'published' && v.privacyStatus === 'public' && Boolean(v.youtubeUrl))
        .map((v) => v.id);
      const livePos = liveIds.indexOf(videoId);
      if (livePos === -1) return;
      const swapPos = direction === 'up' ? livePos - 1 : livePos + 1;
      if (swapPos < 0 || swapPos >= liveIds.length) return;
      const partnerId = liveIds[swapPos];
      const partnerIdx = fullIds.indexOf(partnerId);
      if (partnerIdx === -1) return;
      const nextIds = [...fullIds];
      nextIds[currentIdx] = partnerId;
      nextIds[partnerIdx] = videoId;
      await commitYouTubePriorityOrder(nextIds);
      return;
    }

    const q = ytLinkSearch.trim().toLowerCase();
    const scopedIds = (q
      ? ytLinksList.filter(
          (vid) =>
            vid.title.toLowerCase().includes(q) ||
            (vid.youtubeUrl || '').toLowerCase().includes(q) ||
            vid.topic.toLowerCase().includes(q)
        )
      : ytLinksList
    ).map((v) => v.id);

    const pos = scopedIds.indexOf(videoId);
    if (pos === -1) return;
    const swapPos = direction === 'up' ? pos - 1 : pos + 1;
    if (swapPos < 0 || swapPos >= scopedIds.length) return;
    const partnerId = scopedIds[swapPos];
    const partnerIdx = fullIds.indexOf(partnerId);
    if (partnerIdx === -1) return;
    const nextIds = [...fullIds];
    nextIds[currentIdx] = partnerId;
    nextIds[partnerIdx] = videoId;
    await commitYouTubePriorityOrder(nextIds);
  };

  const handleYtDragStart = (
    e: React.DragEvent,
    videoId: string,
    scope: 'public' | 'all'
  ) => {
    setYtDraggingId(videoId);
    setYtDragScope(scope);
    e.dataTransfer.effectAllowed = 'move';
    try {
      e.dataTransfer.setData('text/plain', videoId);
    } catch {
      // ignore
    }
  };

  const handleYtDragOver = (
    e: React.DragEvent,
    targetId: string,
    scope: 'public' | 'all'
  ) => {
    if (!ytDraggingId || ytDragScope !== scope) return;
    e.preventDefault();
    e.dataTransfer.dropEffect = 'move';
    if (ytDragOverId !== targetId) {
      setYtDragOverId(targetId);
    }
  };

  const handleYtDrop = async (
    e: React.DragEvent,
    targetId: string,
    scope: 'public' | 'all'
  ) => {
    e.preventDefault();
    const draggedId = ytDraggingId || e.dataTransfer.getData('text/plain');
    setYtDraggingId(null);
    setYtDragOverId(null);
    setYtDragScope(null);
    if (!draggedId || draggedId === targetId) return;

    const fullIds = ytLinksList.map((v) => v.id);
    const fromIdx = fullIds.indexOf(draggedId);
    const toIdx = fullIds.indexOf(targetId);
    if (fromIdx === -1 || toIdx === -1) return;

    const nextIds = [...fullIds];
    const [moved] = nextIds.splice(fromIdx, 1);
    nextIds.splice(toIdx, 0, moved);
    await commitYouTubePriorityOrder(nextIds);
  };

  const handleYtDragEnd = () => {
    setYtDraggingId(null);
    setYtDragOverId(null);
    setYtDragScope(null);
  };

  const handleNotifTypeChange = (nextType: NotificationType) => {
    setNotifType(nextType);
    if (nextType === 'govt_job') {
      if (notifTitleEn.includes('UPTET 2026 Special Mock Paper')) {
        setNotifTitleHi('🏛️ नई सरकारी नौकरी भर्ती: KVS / CTET / राज्य शिक्षक भर्ती अपडेट');
        setNotifTitleEn('🏛️ New Govt Job Update: Official Recruitment Notification Live');
        setNotifMsgHi('आधिकारिक सरकारी भर्ती पोर्टल पर नया विज्ञापन जारी। नीचे दिए गए डायरेक्ट अप्लाई लिंक और PDF अधिसूचना देखें।');
        setNotifMsgEn('Official government recruitment circular published. Check direct apply link and official PDF below.');
      }
      if (!notifOrg) setNotifOrg('Official Govt Recruitment Board');
      if (!notifPostName) setNotifPostName('TGT / PGT / PRT Teaching & Recruitment Post');
      if (!notifReleaseDate) setNotifReleaseDate(new Date().toISOString().slice(0, 10));
      if (!notifAppStartDate) setNotifAppStartDate('As per official circular');
      if (!notifExamDate) setNotifExamDate('Exam Calendar Awaited');
      if (!notifResultDate) setNotifResultDate('After Exam Cycle');
      if (!notifPortalSource) setNotifPortalSource('ctet.nic.in / kvsangathan.nic.in');
      if (!notifApplyUrl) setNotifApplyUrl('https://ctet.nic.in/');
      if (!notifPdfUrl) setNotifPdfUrl('https://ctet.nic.in/');
    }
  };

  const handleSyncOfficialJobsAdmin = async () => {
    setIsFetchingOfficialJobsAdmin(true);
    try {
      const res = await fetch('/api/jobs/official?refresh=1');
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      const data = (await res.json()) as OfficialJobsFeedResponse;
      setLiveOfficialJobsAdmin(data.jobs || []);
      showNotification(
        language === 'hi'
          ? `✅ ${data.livePortalCount}/${data.portals.length} आधिकारिक सरकारी पोर्टलों से ${data.jobs.length} अपडेट सिंक किए गए।`
          : `✅ Synced ${data.jobs.length} updates from ${data.livePortalCount}/${data.portals.length} live government portals.`
      );
    } catch (err) {
      console.error('Official jobs sync failed:', err);
      showNotification(
        language === 'hi' ? 'सरकारी पोर्टल सिंक करने में त्रुटि हुई।' : 'Failed to sync official govt portals.',
        'error'
      );
    } finally {
      setIsFetchingOfficialJobsAdmin(false);
    }
  };

  const handleUseOfficialJobInComposer = (job: OfficialJobUpdate) => {
    setNotifType('govt_job');
    setNotifTitleHi(job.titleHi);
    setNotifTitleEn(job.titleEn);
    setNotifMsgHi(job.summaryHi);
    setNotifMsgEn(job.summaryEn);
    setNotifOrg(job.organization);
    setNotifPostName(job.postName);
    setNotifState(job.state);
    setNotifJobScope(job.jobScope);
    setNotifVacancies(job.vacancies);
    setNotifQualification(job.qualification);
    setNotifReleaseDate(job.notificationReleaseDate);
    setNotifAppStartDate(job.applicationStartDate);
    setNotifLastDate(job.lastDate);
    setNotifExamDate(job.examDate);
    setNotifResultDate(job.resultDate);
    setNotifPortalSource(job.portalName);
    setNotifApplyUrl(job.applyUrl);
    setNotifPdfUrl(job.pdfUrl);
    showNotification(
      language === 'hi'
        ? 'आधिकारिक भर्ती विवरण फॉर्म में लोड कर दिया गया है। अब प्रसारित करें।'
        : 'Official recruitment details loaded into the composer.'
    );
  };

  const handleDirectBroadcastOfficialJob = async (job: OfficialJobUpdate) => {
    if (!isAdmin) {
      showNotification(t('onlyAdminNotice'), 'error');
      return;
    }
    setIsBroadcasting(true);
    try {
      const created = await broadcastNotification({
        titleHi: job.titleHi,
        titleEn: job.titleEn,
        messageHi: job.summaryHi,
        messageEn: job.summaryEn,
        type: 'govt_job',
        targetAudience: 'all',
        organization: job.organization,
        postName: job.postName,
        state: job.state,
        jobScope: job.jobScope,
        portalSource: job.portalName,
        vacancies: job.vacancies,
        qualification: job.qualification,
        notificationReleaseDate: job.notificationReleaseDate,
        applicationStartDate: job.applicationStartDate,
        lastDate: job.lastDate,
        lastDateIso: job.lastDateIso,
        examDate: job.examDate,
        resultDate: job.resultDate,
        applyUrl: job.applyUrl,
        pdfUrl: job.pdfUrl,
        actionUrl: job.applyUrl,
        createdBy: currentUser?.email || 'aaravitssolutions@gmail.com'
      });
      setNotifications(prev => [created, ...prev]);
      showNotification(
        language === 'hi'
          ? `🔔 ${job.portalName} सरकारी नौकरी अपडेट सभी अभ्यर्थियों और होम स्क्रीन पर लाइव कर दिया गया!`
          : `🔔 ${job.portalName} govt job broadcast is now live on Home & Notification Center!`
      );
    } catch (err) {
      console.error('Direct job broadcast failed:', err);
      showNotification(language === 'hi' ? 'प्रसारण में त्रुटि हुई।' : 'Broadcast failed.', 'error');
    } finally {
      setIsBroadcasting(false);
    }
  };

  const handleBroadcastNotification = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!isAdmin) {
      showNotification(t('onlyAdminNotice'), 'error');
      return;
    }
    if (!notifTitleHi || !notifMsgHi) {
      showNotification(language === 'hi' ? 'कृपया शीर्षक और संदेश दर्ज करें' : 'Please fill title and message', 'error');
      return;
    }

    setIsBroadcasting(true);
    try {
      const isJob = notifType === 'govt_job';
      const created = await broadcastNotification({
        titleHi: notifTitleHi,
        titleEn: notifTitleEn || notifTitleHi,
        messageHi: notifMsgHi,
        messageEn: notifMsgEn || notifMsgHi,
        type: notifType,
        targetAudience: 'all',
        createdBy: currentUser?.email || 'aaravitssolutions@gmail.com',
        ...(isJob
          ? {
              organization: notifOrg.trim() || 'Official Recruitment Board',
              postName: notifPostName.trim() || 'Official Recruitment Post',
              state: notifState.trim() || 'All India (Central)',
              jobScope: notifJobScope,
              vacancies: notifVacancies.trim() || 'As per official notification',
              qualification: notifQualification.trim() || 'Check official circular',
              notificationReleaseDate: notifReleaseDate.trim() || new Date().toISOString().slice(0, 10),
              applicationStartDate: notifAppStartDate.trim() || 'Check official circular',
              lastDate: notifLastDate.trim() || 'Check official schedule',
              examDate: notifExamDate.trim() || 'Check exam calendar',
              resultDate: notifResultDate.trim() || 'After exam cycle',
              portalSource: notifPortalSource.trim() || 'Official Portal',
              applyUrl: notifApplyUrl.trim() || 'https://ctet.nic.in/',
              pdfUrl: notifPdfUrl.trim() || notifApplyUrl.trim() || 'https://ctet.nic.in/',
              actionUrl: notifApplyUrl.trim() || '/exams',
            }
          : {}),
      });
      setNotifications(prev => [created, ...prev]);
      showNotification(
        isJob
          ? language === 'hi'
            ? '🏛️ नई सरकारी नौकरी सूचना होम स्क्रीन व सभी डिवाइस पर लाइव प्रसारित कर दी गई!'
            : '🏛️ Government Job Update broadcast to Home Screen & all devices!'
          : language === 'hi'
            ? '🔔 सूचना सफलतापूर्वक सभी अभ्यर्थियों को प्रसारित कर दी गई!'
            : '🔔 Notification successfully broadcast to all candidates!'
      );
    } catch (err) {
      console.error('Broadcast error:', err);
      showNotification(language === 'hi' ? 'प्रसारण में त्रुटि हुई।' : 'Broadcast failed.', 'error');
    } finally {
      setIsBroadcasting(false);
    }
  };

  const handleDeleteNotification = (id: string) => {
    if (!isAdmin) {
      showNotification(t('onlyAdminNotice'), 'error');
      return;
    }
    setConfirmModal({
      title: language === 'hi' ? 'सूचना हटाएं' : 'Delete Notification',
      message: language === 'hi' ? 'क्या आप इस सूचना को स्थायी रूप से हटाना चाहते हैं?' : 'Are you sure you want to delete this notification?',
      onConfirm: async () => {
        await deleteNotificationById(id);
        setNotifications(prev => prev.filter(n => n.id !== id));
        showNotification(language === 'hi' ? 'सूचना हटा दी गई।' : 'Notification removed.');
      }
    });
  };

  const handleOpenAddQuestion = () => {
    setIsNewQuestion(true);
    setEditingQuestion({
      id: 'q-' + Date.now(),
      exam: 'UPTET',
      year: 2026,
      paper: 'Paper 1',
      subject: 'cdp',
      difficulty: 'medium',
      questionHi: '',
      questionEn: '',
      optionsHi: ['', '', '', ''],
      optionsEn: ['', '', '', ''],
      correctOptionIndex: 0,
      explanationHi: '',
      explanationEn: '',
      createdBy: currentUser?.email || 'admin@aaravitsolutions.com'
    });
  };

  const handleEditQuestion = (q: Question) => {
    setIsNewQuestion(false);
    setEditingQuestion({ ...q });
  };

  const handleDeleteQuestion = (qId: string) => {
    if (!isAdmin) {
      showNotification(t('onlyAdminNotice'), 'error');
      return;
    }
    setConfirmModal({
      title: language === 'hi' ? 'प्रश्न हटाएं' : 'Delete Question',
      message: t('confirmDelete'),
      onConfirm: async () => {
        await deleteQuestionFromBank(qId);
        setQuestions(prev => prev.filter(q => q.id !== qId));
        showNotification(language === 'hi' ? 'प्रश्न सफलतापूर्वक हटा दिया गया!' : 'Question deleted successfully!');
      }
    });
  };

  const handleSaveQuestion = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!isAdmin) {
      showNotification(t('onlyAdminNotice'), 'error');
      return;
    }
    if (!editingQuestion || !editingQuestion.questionHi || !editingQuestion.questionEn) {
      showNotification(language === 'hi' ? 'कृपया सभी प्रश्न फ़ील्ड भरें।' : 'Please fill all question fields.', 'error');
      return;
    }

    const completeQ: Question = {
      id: editingQuestion.id || 'q-' + Date.now(),
      exam: (editingQuestion.exam as ExamType) || 'UPTET',
      year: editingQuestion.year || 2026,
      paper: (editingQuestion.paper as PaperType) || 'Paper 1',
      subject: (editingQuestion.subject as SubjectCode) || 'cdp',
      questionHi: editingQuestion.questionHi || '',
      questionEn: editingQuestion.questionEn || '',
      optionsHi: (editingQuestion.optionsHi as [string, string, string, string]) || ['', '', '', ''],
      optionsEn: (editingQuestion.optionsEn as [string, string, string, string]) || ['', '', '', ''],
      correctOptionIndex: Number(editingQuestion.correctOptionIndex ?? 0),
      explanationHi: editingQuestion.explanationHi || '',
      explanationEn: editingQuestion.explanationEn || '',
      difficulty: (editingQuestion.difficulty as DifficultyLevel) || 'medium',
      createdBy: currentUser?.email || 'aaravitssolutions@gmail.com',
      createdAt: new Date().toISOString()
    };

    await addOrUpdateQuestion(completeQ);
    await loadData();
    setEditingQuestion(null);
    showNotification(language === 'hi' ? 'प्रश्न सफलतापूर्वक सुरक्षित किया गया!' : 'Question saved successfully!');
  };

  const handleAddNewYear = async () => {
    const yr = parseInt(newYearInput, 10);
    if (!yr || yr < 2000 || yr > 2030) {
      showNotification('Please enter a valid year between 2000 and 2030', 'error');
      return;
    }
    // Create starter sample question for that year
    const starterQ: Question = {
      id: `q-${yr}-starter`,
      exam: 'UPTET',
      year: yr,
      paper: 'Paper 1',
      subject: 'cdp',
      questionHi: `${yr} परीक्षा प्रश्न: प्राथमिक स्तर पर बालक के समग्र विकास में सबसे महत्वपूर्ण कारक क्या है?`,
      questionEn: `${yr} Exam Question: What is the most critical factor in the holistic development of a primary school child?`,
      optionsHi: [
        'अनुकूल और समृद्ध वातावरण',
        'कठोर अनुशासन',
        'पाठ्यपुस्तक रटना',
        'लगातार परीक्षा लेना'
      ],
      optionsEn: [
        'Enriched and supportive learning environment',
        'Rigid punitive discipline',
        'Rote textbook memorization',
        'Continuous high-stakes examination'
      ],
      correctOptionIndex: 0,
      explanationHi: `बाल विकास विशेषज्ञों के अनुसार एक समृद्ध और बाल-केंद्रित वातावरण बालक के संज्ञानात्मक, संवेगात्मक और सामाजिक विकास के लिए सर्वाधिक आवश्यक है।`,
      explanationEn: `Developmental psychology underscores that an enriched, child-centered ecosystem nurtures cognitive, social, and emotional domains simultaneously.`,
      createdBy: currentUser?.email || 'aaravitssolutions@gmail.com',
      createdAt: new Date().toISOString()
    };

    await addOrUpdateQuestion(starterQ);
    await loadData();
    setShowAddYearModal(false);
    showNotification(language === 'hi' ? `वर्ष ${yr} का नया पेपर जोड़ दिया गया!` : `New Paper for year ${yr} added!`);
  };

  // User Management CRUD Handlers
  const handleSaveEditedUser = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!isAdmin) {
      showNotification(t('onlyAdminNotice'), 'error');
      return;
    }
    if (!editingUser) return;

    setIsSavingUser(true);
    try {
      const saved = await updateUserProfileByAdmin(editingUser);
      setUsers(prev => prev.map(u => u.uid === saved.uid ? saved : u));
      if (viewingUser?.uid === saved.uid) {
        setViewingUser(saved);
      }
      if (currentUser?.uid === saved.uid) {
        await updateProfile(saved);
      }
      setEditingUser(null);
      showNotification(
        language === 'hi'
          ? `✅ ${saved.fullName} का विवरण सफलतापूर्वक अपडेट किया गया!`
          : `✅ Updated profile & device details for ${saved.fullName}.`
      );
    } catch (err: any) {
      console.error('Error saving user:', err);
      showNotification(
        err?.message || (language === 'hi' ? 'यूज़र अपडेट करने में त्रुटि।' : 'Failed to update user details.'),
        'error'
      );
    } finally {
      setIsSavingUser(false);
    }
  };

  const handleRequestDeleteUser = (u: UserProfile) => {
    if (!isAdmin) {
      showNotification(t('onlyAdminNotice'), 'error');
      return;
    }
    if (currentUser?.uid === u.uid) {
      showNotification(
        language === 'hi'
          ? '⚠️ आप अपने स्वयं के सक्रिय एडमिन खाते को नहीं हटा सकते।'
          : '⚠️ You cannot delete the currently signed-in primary admin session.',
        'error'
      );
      return;
    }
    setConfirmModal({
      title: language === 'hi' ? 'यूज़र खाता हटाएं' : 'Delete Candidate / User',
      message: language === 'hi'
        ? `क्या आप वाकई "${u.fullName}" (${u.email}) को डेटाबेस से स्थायी रूप से हटाना चाहते हैं?`
        : `Are you sure you want to permanently delete "${u.fullName}" (${u.email}) and their device records?`,
      onConfirm: async () => {
        await deleteUserProfile(u.uid);
        setUsers(prev => prev.filter(item => item.uid !== u.uid));
        if (viewingUser?.uid === u.uid) setViewingUser(null);
        if (editingUser?.uid === u.uid) setEditingUser(null);
        showNotification(
          language === 'hi'
            ? `🗑️ यूज़र "${u.fullName}" सफलतापूर्वक हटाया गया।`
            : `🗑️ User "${u.fullName}" deleted successfully.`
        );
      }
    });
  };

  // Admin Password Management Handlers (Change / Update / Reset / Delete-Remove)
  const openPasswordManager = (u: UserProfile) => {
    setPasswordUser(u);
    setNewPasswordInput('');
    setShowNewPassword(false);
    setGeneratedTempPassword(null);
    setGeneratedResetOtp(null);
  };

  const getEffectivePasswordState = (u: UserProfile): 'active' | 'reset_required' | 'removed' | 'unset' => {
    const cloudState = passwordStatuses[u.uid];
    if (cloudState === 'removed' || u.passwordStatus === 'removed') return 'removed';
    if (u.passwordStatus === 'reset_required') return 'reset_required';
    if (cloudState === 'active' || u.passwordStatus === 'active') return 'active';
    return 'unset';
  };

  const escapeCsvCell = (raw: unknown): string => {
    const str = raw === undefined || raw === null ? '' : String(raw);
    const trimmed = str.replace(/\r\n/g, ' ').replace(/[\r\n]/g, ' ');
    // Prevent spreadsheet formula injection while preserving valid +91 mobile numbers
    const safe = /^[=@\t]/.test(trimmed) ? `'${trimmed}` : trimmed;
    return `"${safe.replace(/"/g, '""')}"`;
  };

  const handleExportUsersCsv = (targetList: UserProfile[], scopeLabel: 'all' | 'filtered' = 'all') => {
    if (!isAdmin) {
      showNotification(t('onlyAdminNotice'), 'error');
      return;
    }
    if (targetList.length === 0) {
      showNotification(
        language === 'hi'
          ? 'निर्यात करने के लिए कोई यूज़र रिकॉर्ड उपलब्ध नहीं है।'
          : 'No user records available to export.',
        'error'
      );
      return;
    }

    const headers = [
      'UID',
      'Full Name',
      'Father Name',
      'Email',
      'Mobile',
      'Role',
      'Plan',
      'Qualification',
      'Qualification Status',
      'Passing Year',
      'Institution',
      'Target Exam',
      'Target Paper',
      'Study Medium',
      'Category',
      'Gender',
      'DOB',
      'State',
      'District',
      'PIN Code',
      'Address',
      '2FA Enabled',
      'Password Status',
      'Tests Attempted',
      'Avg Score (%)',
      'Device Name',
      'Platform',
      'Installed App',
      'App Version',
      'Login Count',
      'Joined Date (ISO)',
      'Last Login (ISO)',
    ];

    const rows = targetList.map((u) => {
      const userTests = scoreCards.filter((sc) => sc.userId === u.uid);
      const userAvg =
        userTests.length > 0
          ? Math.round(userTests.reduce((acc, c) => acc + c.percentage, 0) / userTests.length)
          : 0;
      const pState = getEffectivePasswordState(u);
      const installDt = u.installationDate || u.createdAt || '';
      const lastLoginDt = u.lastLoginAt || u.updatedAt || u.createdAt || '';

      return [
        u.uid,
        u.fullName,
        u.fatherName || '',
        u.email,
        u.mobile,
        u.role,
        u.role === 'admin' ? 'pro' : u.plan || 'free',
        u.qualification || '',
        u.qualificationStatus || '',
        u.passingYear || '',
        u.institution || '',
        u.targetExam || '',
        u.targetPaper || '',
        u.studyMedium || '',
        u.category || '',
        u.gender || '',
        u.dob || '',
        u.state || '',
        u.district || '',
        u.pincode || '',
        u.address || '',
        u.twoFactorEnabled !== false ? 'Yes' : 'No',
        pState,
        userTests.length,
        userTests.length > 0 ? userAvg : '',
        u.deviceName || '',
        u.platform || '',
        u.installedApp || `TET MASTER (${APP_PACKAGE_ID})`,
        u.appVersion || APP_VERSION,
        u.loginCount ?? 0,
        installDt,
        lastLoginDt,
      ].map(escapeCsvCell).join(',');
    });

    const csvContent = `\uFEFF${[headers.map(escapeCsvCell).join(','), ...rows].join('\n')}`;
    const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    const dateStamp = new Date().toISOString().slice(0, 10);
    link.href = url;
    link.download = `tet-master-users-${scopeLabel}-${dateStamp}.csv`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);

    showNotification(
      language === 'hi'
        ? `✅ ${targetList.length} पंजीकृत यूज़र रिकॉर्ड CSV फ़ाइल में सफलतापूर्वक निर्यात किए गए।`
        : `✅ Exported ${targetList.length} registered user record(s) to CSV.`
    );
  };

  const handleAdminChangePassword = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!isAdmin || !passwordUser) {
      showNotification(t('onlyAdminNotice'), 'error');
      return;
    }
    if (newPasswordInput.trim().length < 6) {
      showNotification(
        language === 'hi'
          ? 'पासवर्ड कम से कम 6 अक्षरों का होना चाहिए।'
          : 'New password must be at least 6 characters.',
        'error'
      );
      return;
    }

    setIsUpdatingPassword(true);
    try {
      await adminUpdateUserPassword(passwordUser.email, passwordUser.mobile, newPasswordInput.trim());
      const updated = await updateUserProfileByAdmin({
        ...passwordUser,
        passwordStatus: 'active',
        passwordUpdatedAt: new Date().toISOString(),
        passwordUpdatedBy: currentUser?.email || 'admin',
      });
      setUsers((prev) => prev.map((u) => (u.uid === updated.uid ? updated : u)));
      setPasswordStatuses((prev) => ({ ...prev, [updated.uid]: 'active' }));
      setPasswordUser(updated);
      setGeneratedTempPassword(null);
      setNewPasswordInput('');
      showNotification(
        language === 'hi'
          ? `✅ ${updated.fullName} का पासवर्ड सफलतापूर्वक बदल / अपडेट कर दिया गया!`
          : `✅ Password changed & updated for ${updated.fullName}.`
      );
    } catch (err: any) {
      showNotification(err?.message || 'Failed to update password.', 'error');
    } finally {
      setIsUpdatingPassword(false);
    }
  };

  const handleAdminResetTempPassword = async () => {
    if (!isAdmin || !passwordUser) {
      showNotification(t('onlyAdminNotice'), 'error');
      return;
    }
    setIsUpdatingPassword(true);
    try {
      const tempPass = generateTemporaryPassword(10);
      await adminUpdateUserPassword(passwordUser.email, passwordUser.mobile, tempPass);
      const updated = await updateUserProfileByAdmin({
        ...passwordUser,
        passwordStatus: 'reset_required',
        passwordUpdatedAt: new Date().toISOString(),
        passwordUpdatedBy: currentUser?.email || 'admin',
      });
      setUsers((prev) => prev.map((u) => (u.uid === updated.uid ? updated : u)));
      setPasswordStatuses((prev) => ({ ...prev, [updated.uid]: 'active' }));
      setPasswordUser(updated);
      setGeneratedTempPassword(tempPass);
      setNewPasswordInput(tempPass);
      setShowNewPassword(true);
      showNotification(
        language === 'hi'
          ? `🔑 ${updated.fullName} के लिए अस्थायी रीसेट पासवर्ड तैयार और सुरक्षित किया गया!`
          : `🔑 Temporary reset password generated & saved for ${updated.fullName}.`
      );
    } catch (err: any) {
      showNotification(err?.message || 'Failed to reset password.', 'error');
    } finally {
      setIsUpdatingPassword(false);
    }
  };

  const handleAdminSendResetOtp = () => {
    if (!isAdmin || !passwordUser) return;
    const sent = dispatchOtpNotification({
      channel: 'both',
      purpose: 'password_reset',
      recipientEmail: passwordUser.email,
      recipientMobile: passwordUser.mobile,
    });
    setGeneratedResetOtp(sent.code);
    showNotification(
      language === 'hi'
        ? `📩 ${passwordUser.fullName} के लिए रीसेट OTP (${sent.code}) जनरेट किया गया।`
        : `📩 Password reset OTP (${sent.code}) dispatched for ${passwordUser.fullName}.`
    );
  };

  const handleAdminRemovePassword = (target: UserProfile) => {
    if (!isAdmin) {
      showNotification(t('onlyAdminNotice'), 'error');
      return;
    }
    if (
      currentUser?.uid === target.uid ||
      isAdminIdentifier(target.email) ||
      isAdminIdentifier(target.mobile)
    ) {
      showNotification(
        language === 'hi'
          ? '⚠️ मुख्य एडमिन खाते का पासवर्ड हटाया नहीं जा सकता (केवल बदला या रीसेट किया जा सकता है)।'
          : '⚠️ Primary admin password cannot be deleted (you can still change or reset it).',
        'error'
      );
      return;
    }

    setConfirmModal({
      title: language === 'hi' ? 'पासवर्ड हटाएं (Delete Password)' : 'Delete / Remove User Password',
      message:
        language === 'hi'
          ? `क्या आप वाकई "${target.fullName}" (${target.email}) का पासवर्ड हटाना चाहते हैं? इसके बाद वे केवल Email/Mobile OTP से लॉगिन कर पाएंगे या Forgot Password से नया पासवर्ड बना पाएंगे।`
          : `Are you sure you want to delete/remove the password for "${target.fullName}" (${target.email})? They will not be able to sign in with a password until reset via OTP or set by Admin.`,
      confirmLabel: language === 'hi' ? 'पासवर्ड हटाएं' : 'Remove Password',
      onConfirm: async () => {
        setIsUpdatingPassword(true);
        try {
          const res = await adminRemoveUserPassword(
            target.email,
            target.mobile,
            currentUser?.email,
            currentUser?.mobile
          );
          if (!res.ok) {
            showNotification(res.error || 'Could not remove password.', 'error');
            return;
          }
          const updated = await updateUserProfileByAdmin({
            ...target,
            passwordStatus: 'removed',
            passwordUpdatedAt: new Date().toISOString(),
            passwordUpdatedBy: currentUser?.email || 'admin',
          });
          setUsers((prev) => prev.map((u) => (u.uid === updated.uid ? updated : u)));
          setPasswordStatuses((prev) => ({ ...prev, [updated.uid]: 'removed' }));
          if (passwordUser?.uid === updated.uid) {
            setPasswordUser(updated);
            setGeneratedTempPassword(null);
            setNewPasswordInput('');
          }
          showNotification(
            language === 'hi'
              ? `🗑️ "${updated.fullName}" का पासवर्ड डेटाबेस से हटा दिया गया।`
              : `🗑️ Password removed from database for "${updated.fullName}".`
          );
        } finally {
          setIsUpdatingPassword(false);
        }
      },
    });
  };

  // ScoreCard Delete Handlers (supports deleting QUALIFIED & NOT_QUALIFIED results)
  const handleDeleteScoreCard = (sc: ScoreCard) => {
    if (!isAdmin) {
      showNotification(t('onlyAdminNotice'), 'error');
      return;
    }
    setConfirmModal({
      title: language === 'hi' ? 'परिणाम / स्कोर कार्ड हटाएं' : 'Delete Exam Result / Score Card',
      message:
        language === 'hi'
          ? `क्या आप वाकई "${sc.candidateName}" का ${sc.exam} ${sc.year} (${sc.result} · ${sc.marks}/${sc.totalQuestions} · ${sc.certificateId}) परिणाम डेटाबेस से स्थायी रूप से हटाना चाहते हैं?`
          : `Are you sure you want to permanently delete "${sc.candidateName}"'s ${sc.exam} ${sc.year} result (${sc.result} · ${sc.marks}/${sc.totalQuestions} · ${sc.certificateId}) from the database?`,
      confirmLabel: language === 'hi' ? 'परिणाम हटाएं' : 'Delete Result',
      onConfirm: async () => {
        await deleteScoreCardFromDatabase(sc.id);
        setScoreCards((prev) => prev.filter((item) => item.id !== sc.id));
        setSelectedScoreCardIds((prev) => {
          const next = new Set(prev);
          next.delete(sc.id);
          return next;
        });
        showNotification(
          language === 'hi'
            ? `🗑️ परिणाम (${sc.certificateId}) डेटाबेस से हटाया गया।`
            : `🗑️ Score Card (${sc.certificateId}) deleted from database.`
        );
      },
    });
  };

  const handleBulkDeleteScoreCards = () => {
    if (!isAdmin) {
      showNotification(t('onlyAdminNotice'), 'error');
      return;
    }
    const idsToDelete = Array.from(selectedScoreCardIds);
    if (idsToDelete.length === 0) return;

    setConfirmModal({
      title: language === 'hi' ? 'चयनित परिणाम हटाएं' : 'Delete Selected Results',
      message:
        language === 'hi'
          ? `क्या आप वाकई चयनित ${idsToDelete.length} परीक्षा परिणामों (उत्तीर्ण/अनुत्तीर्ण सहित) को डेटाबेस से स्थायी रूप से हटाना चाहते हैं?`
          : `Are you sure you want to permanently delete ${idsToDelete.length} selected exam results from the database?`,
      confirmLabel: language === 'hi' ? `${idsToDelete.length} परिणाम हटाएं` : `Delete ${idsToDelete.length} Results`,
      onConfirm: async () => {
        await deleteScoreCardsBulkFromDatabase(idsToDelete);
        const delSet = new Set(idsToDelete);
        setScoreCards((prev) => prev.filter((sc) => !delSet.has(sc.id)));
        setSelectedScoreCardIds(new Set());
        showNotification(
          language === 'hi'
            ? `🗑️ ${idsToDelete.length} परिणाम डेटाबेस से सफलतापूर्वक हटाए गए।`
            : `🗑️ Deleted ${idsToDelete.length} results from the database.`
        );
      },
    });
  };

  const formatDateTime = (iso?: string) => {
    if (!iso) return 'N/A';
    try {
      return new Date(iso).toLocaleString(language === 'hi' ? 'hi-IN' : 'en-IN', {
        dateStyle: 'medium',
        timeStyle: 'short',
      });
    } catch {
      return iso;
    }
  };

  const filteredQuestions = questions.filter(q => {
    const matchesSearch = 
      q.questionHi.toLowerCase().includes(searchQuery.toLowerCase()) ||
      q.questionEn.toLowerCase().includes(searchQuery.toLowerCase()) ||
      q.subject.toLowerCase().includes(searchQuery.toLowerCase()) ||
      q.id.toLowerCase().includes(searchQuery.toLowerCase());
    const matchesExam = filterExam === 'all' || q.exam === filterExam;
    const matchesYear = filterYear === 'all' || String(q.year) === filterYear;
    return matchesSearch && matchesExam && matchesYear;
  });

  const QUESTIONS_PER_PAGE = 20;
  const totalQuestionPages = Math.max(1, Math.ceil(filteredQuestions.length / QUESTIONS_PER_PAGE));
  const safeQuestionPage = Math.min(questionPage, totalQuestionPages);
  const paginatedQuestions = filteredQuestions.slice(
    (safeQuestionPage - 1) * QUESTIONS_PER_PAGE,
    safeQuestionPage * QUESTIONS_PER_PAGE
  );

  const filteredUsers = users.filter(u => {
    const q = userSearchQuery.trim().toLowerCase();
    const matchesQuery = !q || (
      u.fullName.toLowerCase().includes(q) ||
      u.email.toLowerCase().includes(q) ||
      u.mobile.toLowerCase().includes(q) ||
      (u.district || '').toLowerCase().includes(q) ||
      (u.deviceName || '').toLowerCase().includes(q) ||
      (u.installedApp || '').toLowerCase().includes(q) ||
      u.uid.toLowerCase().includes(q)
    );
    const matchesRole = userRoleFilter === 'all' || u.role === userRoleFilter;
    const plan = u.plan || 'free';
    const matchesPlan = userPlanFilter === 'all' || plan === userPlanFilter;
    return matchesQuery && matchesRole && matchesPlan;
  });

  const filteredScoreCards = scoreCards.filter((sc) => {
    if (scoreResultFilter !== 'all' && sc.result !== scoreResultFilter) {
      return false;
    }
    const q = scoreSearchQuery.trim().toLowerCase();
    if (!q) return true;
    return (
      sc.candidateName.toLowerCase().includes(q) ||
      sc.certificateId.toLowerCase().includes(q) ||
      sc.exam.toLowerCase().includes(q) ||
      String(sc.year).includes(q) ||
      sc.paper.toLowerCase().includes(q)
    );
  });

  const qualifiedResultsCount = scoreCards.filter((sc) => sc.result === 'QUALIFIED').length;
  const notQualifiedResultsCount = scoreCards.length - qualifiedResultsCount;
  const allFilteredSelected =
    filteredScoreCards.length > 0 &&
    filteredScoreCards.every((sc) => selectedScoreCardIds.has(sc.id));

  return (
    <div className="max-w-6xl mx-auto space-y-6 pb-20">
      
      {/* MANDATORY PROMINENT NOTICE BANNER */}
      <div className={`p-5 sm:p-6 rounded-2xl border-2 flex flex-col md:flex-row items-center justify-between gap-4 shadow-xl ${
        isAdmin 
          ? 'bg-gradient-to-r from-emerald-950/70 to-tm-surface border-emerald-500'
          : 'bg-gradient-to-r from-red-950/80 to-tm-surface border-red-500'
      }`}>
        <div className="flex items-start gap-4">
          <div className={`p-3 rounded-2xl shrink-0 ${isAdmin ? 'bg-emerald-500/20 text-emerald-400' : 'bg-red-500/20 text-red-400'}`}>
            {isAdmin ? <ShieldCheck className="w-8 h-8" /> : <ShieldAlert className="w-8 h-8" />}
          </div>
          <div className="space-y-1">
            <span className={`text-xs font-black tracking-widest uppercase ${isAdmin ? 'text-emerald-700 dark:text-emerald-400' : 'text-red-600 dark:text-red-400'}`}>
              {isAdmin ? 'ADMINISTRATOR AUTHENTICATED' : 'PERMISSION RULE: ADMIN ONLY'}
            </span>
            <h2 className="text-xl sm:text-2xl font-black text-tm-text">
              {t('onlyAdminNotice')}
            </h2>
            <p className="text-xs sm:text-sm text-tm-text-soft">
              {t('adminNoticeSub')}
            </p>
            <p className="text-xs text-tm-text-muted font-mono">
              Authorized Admin: <span className="text-tm-accent font-bold">aaravitssolutions@gmail.com</span> · Mobile: <span className="text-tm-accent font-bold">+917607640067</span>
            </p>
          </div>
        </div>

        {!isAdmin && (
          <button
            type="button"
            onClick={onOpenAuth}
            className="w-full md:w-auto px-6 py-3 bg-tm-accent hover:bg-tm-accent-hover text-tm-accent-fg font-black text-sm rounded-xl shadow-lg active:scale-95 transition-all shrink-0 flex items-center justify-center gap-2"
          >
            <Lock className="w-4 h-4" />
            <span>{language === 'hi' ? 'एडमिन लॉगिन करें' : 'Login as Admin'}</span>
          </button>
        )}
      </div>

      {/* Notification Toast */}
      {statusMessage && (
        <div className={`font-black p-3.5 rounded-xl shadow-lg flex items-center justify-between gap-2 animate-in fade-in ${
          statusMessage.type === 'error' ? 'bg-red-500 text-white' : 'bg-emerald-500 text-tm-accent-fg'
        }`}>
          <div className="flex items-center gap-2">
            {statusMessage.type === 'error' ? <AlertTriangle className="w-5 h-5 shrink-0" /> : <CheckCircle className="w-5 h-5 shrink-0" />}
            <span>{statusMessage.text}</span>
          </div>
          <button onClick={() => setStatusMessage(null)} className="p-1 rounded-lg hover:bg-black/10">
            <X className="w-4 h-4" />
          </button>
        </div>
      )}

      {/* Quick Website Visitor & User Overview Strip */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        <button
          type="button"
          onClick={() => setActiveTab('analytics')}
          className="text-left bg-tm-surface hover:border-tm-accent/60 border border-tm-border rounded-2xl p-4 transition-all group"
        >
          <div className="flex items-center justify-between text-[11px] font-bold text-tm-text-muted uppercase">
            <span>{language === 'hi' ? 'आज के विज़िटर (Daily)' : 'Visitors Today (Daily)'}</span>
            <Activity className="w-3.5 h-3.5 text-emerald-500" />
          </div>
          <div className="mt-1 flex items-baseline gap-2">
            <span className="text-2xl font-black text-tm-text tabular-nums">
              {analyticsSummary?.today.totalVisits ?? 0}
            </span>
            <span className="text-xs font-bold text-emerald-600 dark:text-emerald-400 tabular-nums">
              ({analyticsSummary?.today.uniqueVisitors ?? 0} {language === 'hi' ? 'लोग' : 'people'})
            </span>
          </div>
        </button>

        <button
          type="button"
          onClick={() => setActiveTab('analytics')}
          className="text-left bg-tm-surface hover:border-tm-accent/60 border border-tm-border rounded-2xl p-4 transition-all group"
        >
          <div className="flex items-center justify-between text-[11px] font-bold text-tm-text-muted uppercase">
            <span>{language === 'hi' ? 'साप्ताहिक विज़िटर (Weekly)' : 'Weekly Visitors (7d)'}</span>
            <CalendarDays className="w-3.5 h-3.5 text-sky-500" />
          </div>
          <div className="mt-1 flex items-baseline gap-2">
            <span className="text-2xl font-black text-tm-text tabular-nums">
              {analyticsSummary?.weekly.totalVisits ?? 0}
            </span>
            <span className="text-xs font-bold text-sky-600 dark:text-sky-400 tabular-nums">
              ({analyticsSummary?.weekly.uniqueVisitors ?? 0} {language === 'hi' ? 'लोग' : 'unique'})
            </span>
          </div>
        </button>

        <button
          type="button"
          onClick={() => setActiveTab('analytics')}
          className="text-left bg-tm-surface hover:border-tm-accent/60 border border-tm-border rounded-2xl p-4 transition-all group"
        >
          <div className="flex items-center justify-between text-[11px] font-bold text-tm-text-muted uppercase">
            <span>{language === 'hi' ? 'मासिक विज़िटर (Monthly)' : 'Monthly Visitors (30d)'}</span>
            <BarChart3 className="w-3.5 h-3.5 text-tm-accent" />
          </div>
          <div className="mt-1 flex items-baseline gap-2">
            <span className="text-2xl font-black text-tm-accent tabular-nums">
              {analyticsSummary?.monthly.last30DaysVisits ?? 0}
            </span>
            <span className="text-xs font-bold text-tm-text-soft tabular-nums">
              ({analyticsSummary?.monthly.last30DaysUniqueVisitors ?? 0} {language === 'hi' ? 'लोग' : 'unique'})
            </span>
          </div>
        </button>

        <button
          type="button"
          onClick={() => setActiveTab('users')}
          className="text-left bg-tm-surface hover:border-tm-accent/60 border border-tm-border rounded-2xl p-4 transition-all group"
        >
          <div className="flex items-center justify-between text-[11px] font-bold text-tm-text-muted uppercase">
            <span>{language === 'hi' ? 'कुल यूज़र्स व लाइव' : 'Users & Live Sessions'}</span>
            <Users className="w-3.5 h-3.5 text-amber-500" />
          </div>
          <div className="mt-1 flex items-baseline gap-2">
            <span className="text-2xl font-black text-tm-text tabular-nums">{users.length}</span>
            <span className="text-xs font-bold text-emerald-600 dark:text-emerald-400 tabular-nums">
              · {analyticsSummary?.allTime.activeSessionsLive ?? 0} {language === 'hi' ? 'लाइव' : 'live'}
            </span>
          </div>
        </button>
      </div>

      {/* Tabs: Analytics, Users, Questions, Score Cards, Notifications */}
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-tm-border pb-3">
        <div className="w-full sm:hidden">
          <SelectDropdown
            label={language === 'hi' ? 'एडमिन अनुभाग' : 'Admin Section'}
            value={activeTab}
            options={[
              {
                value: 'analytics',
                label: language === 'hi' ? 'विज़िटर विश्लेषण' : 'Visitor Analytics',
                badge: analyticsSummary?.today.totalVisits ?? 0,
                icon: <BarChart3 className="w-3.5 h-3.5 text-tm-accent" />,
              },
              {
                value: 'users',
                label: t('viewUsers'),
                badge: users.length,
                icon: <Users className="w-3.5 h-3.5 text-tm-accent" />,
              },
              {
                value: 'questions',
                label: language === 'hi' ? 'प्रश्न बैंक' : 'Question Bank',
                badge: questions.length,
                icon: <Layers className="w-3.5 h-3.5 text-tm-accent" />,
              },
              {
                value: 'scorecards',
                label: t('viewScoreCards'),
                badge: scoreCards.length,
                icon: <Award className="w-3.5 h-3.5 text-tm-accent" />,
              },
              {
                value: 'govt_jobs',
                label: language === 'hi' ? 'सरकारी नौकरी व ऑटो-फ़ेच' : 'Govt Jobs & Auto-Fetch',
                icon: <Briefcase className="w-3.5 h-3.5 text-tm-accent" />,
              },
              {
                value: 'payments',
                label: language === 'hi' ? 'भुगतान, बैंक व मूल्य' : 'Payment & Pricing',
                icon: <Landmark className="w-3.5 h-3.5 text-tm-accent" />,
              },
              {
                value: 'marketing',
                label: language === 'hi' ? 'SEO व सोशल विज्ञापन' : 'SEO & Ads Studio',
                icon: <Megaphone className="w-3.5 h-3.5 text-tm-accent" />,
              },
              {
                value: 'youtube_ai',
                label: language === 'hi' ? 'YouTube लिंक व AI' : 'YouTube Links & AI',
                badge: ytPublicFeed.length,
                icon: <Youtube className="w-3.5 h-3.5 text-[#FF0000]" />,
              },
              {
                value: 'tickets',
                label: language === 'hi' ? 'सपोर्ट टिकट डेस्क' : 'Support Tickets',
                icon: <Ticket className="w-3.5 h-3.5 text-tm-accent" />,
              },
              {
                value: 'notifications',
                label: language === 'hi' ? 'FCM सूचना प्रसारण' : 'Broadcast Alerts',
                badge: notifications.length,
                icon: <Bell className="w-3.5 h-3.5 text-tm-accent" />,
              },
            ]}
            onChange={(tab) => setActiveTab(tab)}
          />
        </div>

        <div className="hidden sm:flex flex-wrap items-center gap-1.5 bg-tm-surface p-1.5 rounded-2xl border border-tm-border">
          <button
            onClick={() => setActiveTab('analytics')}
            className={`px-3.5 py-2 rounded-xl text-xs sm:text-sm font-bold flex items-center gap-2 transition-all ${
              activeTab === 'analytics' ? 'bg-tm-accent text-tm-accent-fg shadow-md' : 'text-tm-text-soft hover:text-tm-text'
            }`}
          >
            <BarChart3 className="w-4 h-4" />
            <span>{language === 'hi' ? 'विज़िटर विश्लेषण' : 'Visitor Analytics'}</span>
          </button>

          <button
            onClick={() => setActiveTab('users')}
            className={`px-3.5 py-2 rounded-xl text-xs sm:text-sm font-bold flex items-center gap-2 transition-all ${
              activeTab === 'users' ? 'bg-tm-accent text-tm-accent-fg shadow-md' : 'text-tm-text-soft hover:text-tm-text'
            }`}
          >
            <Users className="w-4 h-4" />
            <span>{t('viewUsers')} ({users.length})</span>
          </button>

          <button
            onClick={() => setActiveTab('questions')}
            className={`px-3.5 py-2 rounded-xl text-xs sm:text-sm font-bold flex items-center gap-2 transition-all ${
              activeTab === 'questions' ? 'bg-tm-accent text-tm-accent-fg shadow-md' : 'text-tm-text-soft hover:text-tm-text'
            }`}
          >
            <Layers className="w-4 h-4" />
            <span>{language === 'hi' ? 'प्रश्न बैंक' : 'Question Bank'} ({questions.length})</span>
          </button>

          <button
            onClick={() => setActiveTab('scorecards')}
            className={`px-3.5 py-2 rounded-xl text-xs sm:text-sm font-bold flex items-center gap-2 transition-all ${
              activeTab === 'scorecards' ? 'bg-tm-accent text-tm-accent-fg shadow-md' : 'text-tm-text-soft hover:text-tm-text'
            }`}
          >
            <Award className="w-4 h-4" />
            <span>{t('viewScoreCards')} ({scoreCards.length})</span>
          </button>

          <button
            onClick={() => setActiveTab('govt_jobs')}
            className={`px-3.5 py-2 rounded-xl text-xs sm:text-sm font-bold flex items-center gap-2 transition-all ${
              activeTab === 'govt_jobs' ? 'bg-tm-accent text-tm-accent-fg shadow-md' : 'text-tm-text-soft hover:text-tm-text'
            }`}
          >
            <Briefcase className="w-4 h-4" />
            <span>{language === 'hi' ? 'सरकारी नौकरी व ऑटो-फ़ेच' : 'Govt Jobs & Auto-Fetch'}</span>
          </button>

          <button
            onClick={() => setActiveTab('payments')}
            className={`px-3.5 py-2 rounded-xl text-xs sm:text-sm font-bold flex items-center gap-2 transition-all ${
              activeTab === 'payments' ? 'bg-tm-accent text-tm-accent-fg shadow-md' : 'text-tm-text-soft hover:text-tm-text'
            }`}
          >
            <Landmark className="w-4 h-4" />
            <span>{language === 'hi' ? 'भुगतान, बैंक व मूल्य' : 'Payment & Pricing'}</span>
          </button>

          <button
            onClick={() => setActiveTab('marketing')}
            className={`px-3.5 py-2 rounded-xl text-xs sm:text-sm font-bold flex items-center gap-2 transition-all ${
              activeTab === 'marketing' ? 'bg-tm-accent text-tm-accent-fg shadow-md' : 'text-tm-text-soft hover:text-tm-text'
            }`}
          >
            <Megaphone className="w-4 h-4" />
            <span>{language === 'hi' ? 'SEO व सोशल विज्ञापन' : 'SEO & Ads Studio'}</span>
          </button>

          <button
            onClick={() => setActiveTab('youtube_ai')}
            className={`px-3.5 py-2 rounded-xl text-xs sm:text-sm font-bold flex items-center gap-2 transition-all ${
              activeTab === 'youtube_ai' ? 'bg-[#FF0000] text-white shadow-md' : 'text-tm-text-soft hover:text-tm-text'
            }`}
          >
            <Youtube className="w-4 h-4" />
            <span>
              {language === 'hi' ? 'YouTube लिंक व AI' : 'YouTube Links & AI'} ({ytPublicFeed.length})
            </span>
          </button>

          <button
            onClick={() => setActiveTab('tickets')}
            className={`px-3.5 py-2 rounded-xl text-xs sm:text-sm font-bold flex items-center gap-2 transition-all ${
              activeTab === 'tickets' ? 'bg-tm-accent text-tm-accent-fg shadow-md' : 'text-tm-text-soft hover:text-tm-text'
            }`}
          >
            <Ticket className="w-4 h-4" />
            <span>{language === 'hi' ? 'सपोर्ट टिकट' : 'Support Tickets'}</span>
          </button>

          <button
            onClick={() => setActiveTab('notifications')}
            className={`px-3.5 py-2 rounded-xl text-xs sm:text-sm font-bold flex items-center gap-2 transition-all ${
              activeTab === 'notifications' ? 'bg-tm-accent text-tm-accent-fg shadow-md' : 'text-tm-text-soft hover:text-tm-text'
            }`}
          >
            <Bell className="w-4 h-4" />
            <span>{language === 'hi' ? 'FCM सूचना प्रसारण' : 'Broadcast Alerts'} ({notifications.length})</span>
          </button>

        </div>

        {/* Admin Action Buttons */}
        {isAdmin && activeTab === 'questions' && (
          <div className="flex items-center gap-2">
            <button
              onClick={() => setShowAddYearModal(true)}
              className="px-3.5 py-2 bg-tm-surface-alt hover:bg-tm-border text-tm-text border border-tm-border font-bold text-xs sm:text-sm rounded-xl flex items-center gap-1.5 transition-all"
            >
              <Calendar className="w-4 h-4 text-tm-accent" />
              <span>{t('addNewYear')}</span>
            </button>

            <button
              onClick={handleOpenAddQuestion}
              className="px-4 py-2 bg-tm-accent hover:bg-tm-accent-hover text-tm-accent-fg font-black text-xs sm:text-sm rounded-xl flex items-center gap-1.5 shadow-md shadow-tm-accent/20 active:scale-95 transition-all"
            >
              <PlusCircle className="w-4 h-4" />
              <span>{t('addNewQuestion')}</span>
            </button>
          </div>
        )}
      </div>

      {/* TAB 0: WEBSITE VISITOR & TRAFFIC ANALYTICS (DAILY / WEEKLY / MONTHLY / YEARLY) */}
      {activeTab === 'analytics' && (
        <div className="space-y-5">
          {/* Quick Front-End YouTube Links Summary Strip */}
          <div className="bg-tm-surface border border-tm-border rounded-2xl p-4 sm:p-5 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
            <div className="space-y-1">
              <div className="flex flex-wrap items-center gap-2">
                <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-xs font-extrabold bg-[#FF0000]/15 text-[#FF0000] border border-[#FF0000]/30">
                  <Youtube className="w-3.5 h-3.5" />
                  <span>@Aarav_IT_Solutions_officials</span>
                </span>
                <span className="text-xs font-bold text-tm-text-soft">
                  {ytPublicFeed.length > 0
                    ? language === 'hi'
                      ? `${ytPublicFeed.length} वीडियो लिंक होम पेज पर लाइव दिख रहे हैं`
                      : `${ytPublicFeed.length} YouTube video link(s) live on Home Page`
                    : language === 'hi'
                      ? 'होम पेज पर अभी कोई पब्लिक YouTube वीडियो लिंक नहीं जोड़ा गया है'
                      : 'No public YouTube video links on Home Page yet'}
                </span>
              </div>
              {ytPublicFeed.length > 0 && (
                <div className="flex flex-wrap items-center gap-2 pt-1">
                  {ytPublicFeed.slice(0, 3).map((vid) => (
                    <a
                      key={vid.id || vid.youtubeUrl}
                      href={vid.youtubeUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-tm-bg border border-tm-border text-xs font-bold text-tm-text hover:border-[#FF0000]/50 max-w-xs"
                    >
                      <Youtube className="w-3.5 h-3.5 text-[#FF0000] shrink-0" />
                      <span className="truncate">{vid.title}</span>
                      <ExternalLink className="w-3 h-3 shrink-0 opacity-65" />
                    </a>
                  ))}
                </div>
              )}
            </div>

            <div className="flex flex-wrap items-center gap-2 shrink-0">
              {isAdmin && (
                <button
                  type="button"
                  onClick={() => {
                    setActiveTab('youtube_ai');
                    handleOpenAddYtLink();
                  }}
                  className="px-3.5 py-2 rounded-xl bg-[#FF0000] hover:bg-red-500 text-white font-bold text-xs inline-flex items-center gap-1.5 shadow-sm"
                >
                  <PlusCircle className="w-3.5 h-3.5" />
                  <span>{language === 'hi' ? 'वीडियो लिंक जोड़ें' : 'Add Front-End Video Link'}</span>
                </button>
              )}
              <button
                type="button"
                onClick={() => setActiveTab('youtube_ai')}
                className="px-3.5 py-2 rounded-xl bg-tm-bg hover:bg-tm-surface-alt border border-tm-border text-tm-text font-bold text-xs inline-flex items-center gap-1.5"
              >
                <Edit3 className="w-3.5 h-3.5 text-tm-accent" />
                <span>{language === 'hi' ? 'फ्रंट-एंड लिंक प्रबंधित करें' : 'Manage Front-End Links'}</span>
              </button>
            </div>
          </div>

          <VisitorAnalyticsPanel
            language={language}
            summary={analyticsSummary}
            users={users}
            scoreCards={scoreCards}
            isLoading={isAnalyticsLoading}
            onRefresh={() => void loadAnalyticsOnly()}
            onInspectUserById={(uid) => {
              const found = users.find((u) => u.uid === uid);
              if (found) setViewingUser(found);
            }}
          />
        </div>
      )}

      {/* TAB 1: QUESTION BANK */}
      {activeTab === 'questions' && (
        <div className="space-y-4">
          
          {/* Search & Filter Bar */}
          <div className="bg-tm-surface p-4 rounded-2xl border border-tm-border flex flex-col sm:flex-row items-center justify-between gap-3">
            <div className="relative w-full sm:w-80">
              <Search className="w-4 h-4 text-tm-text-muted absolute left-3.5 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                placeholder={language === 'hi' ? 'प्रश्न खोजें...' : 'Search questions...'}
                value={searchQuery}
                onChange={(e) => {
                  setSearchQuery(e.target.value);
                  setQuestionPage(1);
                }}
                className="w-full bg-tm-bg border border-tm-border pl-10 pr-4 py-2 rounded-xl text-sm text-tm-text placeholder-slate-400 focus:outline-none focus:border-tm-accent"
              />
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 w-full sm:w-auto sm:min-w-[360px]">
              <SelectDropdown
                value={filterYear}
                searchable
                compact
                searchPlaceholder={language === 'hi' ? 'वर्ष खोजें...' : 'Search year...'}
                ariaLabel={language === 'hi' ? 'वर्ष फ़िल्टर' : 'Filter by Year'}
                options={[
                  {
                    value: 'all',
                    label: language === 'hi' ? 'सभी वर्ष (2013–2026)' : 'All Years (2013–2026)',
                  },
                  ...ALL_PAPER_YEARS.map((yr) => ({
                    value: String(yr),
                    label: String(yr),
                  })),
                ]}
                onChange={(val) => {
                  setFilterYear(val);
                  setQuestionPage(1);
                }}
              />

              <SelectDropdown
                value={filterExam}
                compact
                align="right"
                ariaLabel={language === 'hi' ? 'परीक्षा फ़िल्टर' : 'Filter by Exam'}
                options={[
                  { value: 'all', label: language === 'hi' ? 'सभी परीक्षाएं' : 'All Exams' },
                  { value: 'UPTET', label: 'UPTET' },
                  { value: 'CTET', label: 'CTET' },
                  { value: 'SUPER_TET_PRT', label: 'Super TET Primary' },
                  { value: 'SUPER_TET_JUNIOR', label: 'Super TET Junior' },
                  { value: 'TGT', label: 'TGT' },
                  { value: 'PGT', label: 'PGT' },
                ]}
                onChange={(val) => {
                  setFilterExam(val);
                  setQuestionPage(1);
                }}
              />
            </div>
          </div>

          <div className="flex items-center justify-between text-xs text-tm-text-muted px-1">
            <span>
              Showing {filteredQuestions.length === 0 ? 0 : (safeQuestionPage - 1) * QUESTIONS_PER_PAGE + 1}–{Math.min(safeQuestionPage * QUESTIONS_PER_PAGE, filteredQuestions.length)} of {filteredQuestions.length} questions
            </span>
            <div className="flex items-center gap-1.5">
              <button
                type="button"
                disabled={safeQuestionPage <= 1}
                onClick={() => setQuestionPage(p => Math.max(1, p - 1))}
                className="px-2.5 py-1 rounded-lg bg-tm-surface border border-tm-border text-tm-text disabled:opacity-40"
              >
                Prev
              </button>
              <span className="font-bold text-tm-accent">Page {safeQuestionPage}/{totalQuestionPages}</span>
              <button
                type="button"
                disabled={safeQuestionPage >= totalQuestionPages}
                onClick={() => setQuestionPage(p => Math.min(totalQuestionPages, p + 1))}
                className="px-2.5 py-1 rounded-lg bg-tm-surface border border-tm-border text-tm-text disabled:opacity-40"
              >
                Next
              </button>
            </div>
          </div>

          {/* Questions Grid */}
          <div className="space-y-3">
            {paginatedQuestions.map((q, idx) => (
              <div 
                key={q.id || idx}
                className="bg-tm-surface p-5 rounded-2xl border border-tm-border hover:border-tm-border/80 space-y-3 transition-all"
              >
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 border-b border-tm-border pb-3">
                  <div className="flex items-center gap-2 flex-wrap">
                    <span className="bg-tm-accent text-tm-accent-fg text-xs font-black px-2.5 py-0.5 rounded-lg">
                      {q.exam} {q.year}
                    </span>
                    <span className="bg-tm-surface-alt text-tm-text-soft text-xs font-bold px-2 py-0.5 rounded-lg border border-tm-border">
                      {q.paper}
                    </span>
                    <span className="bg-tm-surface-alt text-tm-accent text-xs font-bold px-2 py-0.5 rounded-lg border border-tm-border uppercase">
                      {q.subject}
                    </span>
                  </div>

                  {isAdmin && (
                    <div className="flex items-center gap-2 self-end sm:self-auto">
                      <button
                        onClick={() => handleEditQuestion(q)}
                        className="p-1.5 text-tm-text-soft hover:text-tm-accent bg-tm-surface-alt hover:bg-tm-border rounded-lg border border-tm-border text-xs flex items-center gap-1 font-bold"
                      >
                        <Edit3 className="w-3.5 h-3.5" />
                        <span>{t('editQuestion')}</span>
                      </button>
                      <button
                        onClick={() => handleDeleteQuestion(q.id)}
                        className="p-1.5 text-red-700 dark:text-red-300 bg-red-500/12 hover:bg-red-500/20 rounded-lg border border-red-500/40 text-xs flex items-center gap-1 font-bold"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                        <span>{t('deleteQuestion')}</span>
                      </button>
                    </div>
                  )}
                </div>

                <div>
                  <h4 className="text-base font-bold text-tm-text leading-snug">
                    {q.questionHi}
                  </h4>
                  <p className="text-xs sm:text-sm text-tm-text-soft italic mt-0.5">
                    {q.questionEn}
                  </p>
                </div>

                {/* Options Preview */}
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-xs">
                  {q.optionsHi.map((opt, oIdx) => (
                    <div
                      key={oIdx}
                      className={`p-2.5 rounded-xl border flex items-center gap-2 ${
                        oIdx === q.correctOptionIndex
                          ? 'bg-emerald-500/15 border-emerald-500/50 text-emerald-900 dark:text-emerald-100 font-bold'
                          : 'bg-tm-bg border-tm-border text-tm-text-soft'
                      }`}
                    >
                      <span className="w-5 h-5 rounded-md bg-tm-surface-alt flex items-center justify-center font-bold text-[10px] shrink-0">
                        {['A', 'B', 'C', 'D'][oIdx]}
                      </span>
                      <span className="truncate">{opt}</span>
                    </div>
                  ))}
                </div>

                {/* Explanation preview */}
                <div className="bg-tm-bg p-3 rounded-xl border border-tm-border text-xs text-tm-text-soft">
                  <span className="text-tm-accent font-bold block mb-1">
                    {language === 'hi' ? 'व्याख्या:' : 'Explanation:'}
                  </span>
                  <p className="line-clamp-2">{q.explanationHi}</p>
                </div>
              </div>
            ))}
          </div>

        </div>
      )}

      {/* TAB 2: ALL REGISTERED CANDIDATES & DEVICE / INSTALLED APP TELEMETRY */}
      {activeTab === 'users' && (
        <div className="space-y-4">
          {/* KPI Summary Cards */}
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
            <div className="bg-tm-surface border border-tm-border rounded-2xl p-4">
              <span className="text-[11px] font-bold text-tm-text-muted uppercase block">Total Users</span>
              <span className="text-2xl font-black text-tm-text mt-1 block">{users.length}</span>
            </div>
            <div className="bg-tm-surface border border-tm-border rounded-2xl p-4">
              <span className="text-[11px] font-bold text-tm-text-muted uppercase block">PRO Members</span>
              <span className="text-2xl font-black text-tm-accent mt-1 block">
                {users.filter(u => u.plan === 'pro' || u.role === 'admin').length}
              </span>
            </div>
            <div className="bg-tm-surface border border-tm-border rounded-2xl p-4">
              <span className="text-[11px] font-bold text-tm-text-muted uppercase block">Installed App Devices</span>
              <span className="text-2xl font-black text-emerald-700 dark:text-emerald-400 mt-1 block">
                {users.filter(u => Boolean(u.deviceName || u.installedApp)).length}
              </span>
            </div>
            <div className="bg-tm-surface border border-tm-border rounded-2xl p-4">
              <span className="text-[11px] font-bold text-tm-text-muted uppercase block">Admin Accounts</span>
              <span className="text-2xl font-black text-red-600 dark:text-red-400 mt-1 block">
                {users.filter(u => u.role === 'admin').length}
              </span>
            </div>
          </div>

          <div className="bg-tm-surface p-5 rounded-2xl border border-tm-border space-y-4">
            <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3 border-b border-tm-border pb-4">
              <div>
                <h3 className="text-lg font-black text-tm-text flex items-center gap-2">
                  <Users className="w-5 h-5 text-tm-accent" />
                  <span>{t('viewUsers')}</span>
                </h3>
                <p className="text-xs text-tm-text-muted">
                  {language === 'hi'
                    ? 'अभ्यर्थियों का पूर्ण विवरण, इंस्टॉल ऐप, डिवाइस नाम, वर्ज़न, इंस्टॉलेशन तिथि व अंतिम लॉगिन देखें, संपादित करें या हटाएं।'
                    : 'View, edit, or delete candidate profiles along with installed app, device name, version, install date, and last login.'}
                </p>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <div className="relative flex-1 sm:flex-none sm:w-64">
                  <Search className="w-4 h-4 text-tm-text-muted absolute left-3 top-1/2 -translate-y-1/2" />
                  <input
                    type="text"
                    placeholder={language === 'hi' ? 'नाम, मोबाइल, डिवाइस खोजें...' : 'Search user, phone, device...'}
                    value={userSearchQuery}
                    onChange={(e) => setUserSearchQuery(e.target.value)}
                    className="w-full bg-tm-bg border border-tm-border pl-9 pr-3 py-2 rounded-xl text-xs text-tm-text placeholder-slate-400 focus:outline-none focus:border-tm-accent"
                  />
                </div>

                <div className="w-36">
                  <SelectDropdown
                    value={userRoleFilter}
                    compact
                    ariaLabel="Filter users by role"
                    options={[
                      { value: 'all', label: language === 'hi' ? 'सभी भूमिकाएं' : 'All Roles' },
                      { value: 'admin', label: 'Admin', dotClass: 'bg-red-500' },
                      { value: 'candidate', label: 'Candidate', dotClass: 'bg-emerald-500' },
                    ]}
                    onChange={(val) => setUserRoleFilter(val as 'all' | 'admin' | 'candidate')}
                  />
                </div>

                <div className="w-36">
                  <SelectDropdown
                    value={userPlanFilter}
                    compact
                    align="right"
                    ariaLabel="Filter users by plan"
                    options={[
                      { value: 'all', label: language === 'hi' ? 'सभी प्लान' : 'All Plans' },
                      { value: 'pro', label: 'PRO', dotClass: 'bg-tm-accent' },
                      { value: 'free', label: 'FREE', dotClass: 'bg-slate-400' },
                    ]}
                    onChange={(val) => setUserPlanFilter(val as 'all' | 'pro' | 'free')}
                  />
                </div>

                {isAdmin && (
                  filteredUsers.length !== users.length && users.length > 0 ? (
                    <ActionDropdown
                      compact
                      align="right"
                      triggerLabel={language === 'hi' ? 'CSV निर्यात' : 'Export CSV'}
                      triggerIcon={<Download className="w-3.5 h-3.5 text-tm-accent" />}
                      ariaLabel={language === 'hi' ? 'यूज़र सूची CSV निर्यात विकल्प' : 'Export user list CSV options'}
                      items={[
                        {
                          id: 'export-filtered',
                          label:
                            language === 'hi'
                              ? `फ़िल्टर किए गए यूज़र (${filteredUsers.length})`
                              : `Export Filtered (${filteredUsers.length})`,
                          icon: <Download className="w-3.5 h-3.5 text-tm-accent" />,
                          disabled: filteredUsers.length === 0,
                          onClick: () => handleExportUsersCsv(filteredUsers, 'filtered'),
                        },
                        {
                          id: 'export-all',
                          label:
                            language === 'hi'
                              ? `सभी पंजीकृत यूज़र (${users.length})`
                              : `Export All Users (${users.length})`,
                          icon: <Users className="w-3.5 h-3.5 text-emerald-500" />,
                          onClick: () => handleExportUsersCsv(users, 'all'),
                        },
                      ]}
                    />
                  ) : (
                    <button
                      type="button"
                      onClick={() => handleExportUsersCsv(users, 'all')}
                      disabled={users.length === 0}
                      className="px-3.5 py-2 rounded-xl bg-tm-accent hover:bg-tm-accent-hover disabled:opacity-50 disabled:cursor-not-allowed text-tm-accent-fg text-xs font-black flex items-center gap-1.5 shadow-sm whitespace-nowrap shrink-0 transition-all"
                    >
                      <Download className="w-3.5 h-3.5" />
                      <span>
                        {language === 'hi' ? `CSV निर्यात (${users.length})` : `Export CSV (${users.length})`}
                      </span>
                    </button>
                  )
                )}
              </div>
            </div>

            {filteredUsers.length === 0 ? (
              <div className="text-center py-10 text-tm-text-muted text-sm">
                {language === 'hi' ? 'कोई पंजीकृत अभ्यर्थी या मेल खाने वाला रिकॉर्ड नहीं मिला।' : 'No matching candidate records found.'}
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs sm:text-sm">
                  <thead>
                    <tr className="border-b border-tm-border text-tm-text-muted font-bold uppercase tracking-wider text-[11px]">
                      <th className="py-3 px-3">Candidate</th>
                      <th className="py-3 px-3">Mobile & Email</th>
                      <th className="py-3 px-3">Role & Plan</th>
                      <th className="py-3 px-3">Installed App & Device</th>
                      <th className="py-3 px-3">Install Date & Last Login</th>
                      <th className="py-3 px-3 text-right">Actions</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-tm-border">
                    {filteredUsers.map((u) => {
                      const installDt = u.installationDate || u.createdAt;
                      const lastLoginDt = u.lastLoginAt || u.updatedAt || u.createdAt;
                      const userTests = scoreCards.filter((sc) => sc.userId === u.uid);
                      const userAvg =
                        userTests.length > 0
                          ? Math.round(userTests.reduce((acc, c) => acc + c.percentage, 0) / userTests.length)
                          : null;
                      return (
                        <tr key={u.uid} className="hover:bg-tm-surface-alt/60 transition-colors">
                          <td className="py-3.5 px-3">
                            <div className="flex items-center gap-2.5">
                              <CircularAvatar
                                src={u.photoUrl}
                                alt={u.fullName}
                                fallbackText={u.fullName}
                                size="sm"
                                ringTone="accent"
                              />
                              <div>
                                <p className="font-bold text-tm-text">{u.fullName}</p>
                                <p className="text-[11px] text-tm-text-muted">
                                  {u.qualification} · {u.gender} · {u.category} · {u.district || 'UP'}
                                </p>
                              </div>
                            </div>
                          </td>

                          <td className="py-3.5 px-3">
                            <p className="text-tm-text-soft font-bold font-mono text-xs">{u.mobile}</p>
                            <p className="text-xs text-tm-text-muted">{u.email}</p>
                            <p className="text-[10px] text-tm-accent font-bold mt-0.5 tabular-nums">
                              {userTests.length} {language === 'hi' ? 'टेस्ट' : 'tests'}
                              {userAvg !== null ? ` · Avg ${userAvg}%` : ''}
                            </p>
                          </td>

                          <td className="py-3.5 px-3">
                            <div className="flex flex-wrap items-center gap-1.5">
                              <span className={`text-[10px] font-black uppercase px-2 py-0.5 rounded ${
                                u.role === 'admin'
                                  ? 'bg-red-500/20 text-red-400 border border-red-500/40'
                                  : 'bg-emerald-500/20 text-emerald-400 border border-emerald-500/40'
                              }`}>
                                {u.role}
                              </span>
                              <span className={`text-[10px] font-black uppercase px-2 py-0.5 rounded ${
                                (u.plan === 'pro' || u.role === 'admin')
                                  ? 'bg-tm-accent/20 text-tm-accent border border-tm-accent/40'
                                  : 'bg-slate-700/40 text-tm-text-soft border border-slate-600/40'
                              }`}>
                                {u.role === 'admin' ? 'PRO' : (u.plan || 'free').toUpperCase()}
                              </span>
                              {(() => {
                                const pState = getEffectivePasswordState(u);
                                return (
                                  <span className={`text-[10px] font-bold px-2 py-0.5 rounded border ${
                                    pState === 'removed'
                                      ? 'bg-red-500/15 text-red-700 dark:text-red-300 border-red-500/40'
                                      : pState === 'reset_required'
                                      ? 'bg-amber-500/15 text-amber-800 dark:text-amber-300 border-amber-500/40'
                                      : pState === 'active'
                                      ? 'bg-sky-500/15 text-sky-700 dark:text-sky-300 border-sky-500/40'
                                      : 'bg-tm-bg text-tm-text-muted border-tm-border'
                                  }`}>
                                    {pState === 'removed'
                                      ? (language === 'hi' ? 'पासवर्ड हटाया' : 'Pass Removed')
                                      : pState === 'reset_required'
                                      ? (language === 'hi' ? 'रीसेट पासवर्ड' : 'Temp Reset')
                                      : pState === 'active'
                                      ? (language === 'hi' ? 'पासवर्ड सक्रिय' : 'Pass Set')
                                      : (language === 'hi' ? 'OTP / अनसेट' : 'OTP Only')}
                                  </span>
                                );
                              })()}
                            </div>
                          </td>

                          <td className="py-3.5 px-3">
                            <div className="space-y-0.5 text-xs">
                              <p className="font-bold text-tm-text flex items-center gap-1.5">
                                <Smartphone className="w-3.5 h-3.5 text-tm-accent shrink-0" />
                                <span className="truncate max-w-[180px]" title={u.deviceName || 'Web Browser Device'}>
                                  {u.deviceName || 'Web / Android Device'}
                                </span>
                              </p>
                              <p className="text-[11px] text-sky-700 dark:text-sky-300 truncate max-w-[200px]" title={u.installedApp || `TET MASTER (${APP_PACKAGE_ID})`}>
                                {u.installedApp || `TET MASTER (${APP_PACKAGE_ID})`}
                              </p>
                              <span className="inline-block text-[10px] font-mono bg-tm-bg border border-tm-border px-1.5 py-0.5 rounded text-tm-text-soft">
                                v{u.appVersion || APP_VERSION}
                              </span>
                            </div>
                          </td>

                          <td className="py-3.5 px-3">
                            <div className="space-y-1 text-[11px]">
                              <p className="text-tm-text-soft">
                                <span className="text-tm-text-muted font-semibold">Joined:</span>{' '}
                                {formatDateTime(installDt)}
                              </p>
                              <p className="text-emerald-700 dark:text-emerald-300 font-medium">
                                <span className="text-tm-text-muted font-semibold">Last Login:</span>{' '}
                                {formatDateTime(lastLoginDt)}
                              </p>
                              {typeof u.loginCount === 'number' && (
                                <span className="inline-block text-[10px] text-tm-accent font-bold">
                                  Logins: {u.loginCount}
                                </span>
                              )}
                            </div>
                          </td>

                          <td className="py-3.5 px-3 text-right">
                            <ActionDropdown
                              compact
                              align="right"
                              triggerLabel={language === 'hi' ? 'कार्रवाई' : 'Actions'}
                              triggerIcon={<MoreHorizontal className="w-3.5 h-3.5 text-tm-accent" />}
                              ariaLabel={`Actions for ${u.fullName}`}
                              items={
                                [
                                  {
                                    id: 'view',
                                    label: language === 'hi' ? 'पूरा विवरण देखें' : 'View Profile & Device',
                                    icon: <Eye className="w-3.5 h-3.5 text-sky-500" />,
                                    onClick: () => setViewingUser(u),
                                  },
                                  ...(isAdmin
                                    ? [
                                        {
                                          id: 'password',
                                          label:
                                            language === 'hi'
                                              ? 'पासवर्ड प्रबंधित करें'
                                              : 'Manage Password',
                                          icon: <KeyRound className="w-3.5 h-3.5 text-amber-500" />,
                                          onClick: () => openPasswordManager(u),
                                        },
                                        {
                                          id: 'edit',
                                          label:
                                            language === 'hi'
                                              ? 'विवरण संपादित करें'
                                              : 'Edit Candidate Details',
                                          icon: <Edit3 className="w-3.5 h-3.5 text-tm-accent" />,
                                          onClick: () => setEditingUser({ ...u }),
                                        },
                                        {
                                          id: 'delete',
                                          label: language === 'hi' ? 'यूज़र हटाएं' : 'Delete Candidate',
                                          icon: <Trash2 className="w-3.5 h-3.5" />,
                                          tone: 'danger' as const,
                                          onClick: () => handleRequestDeleteUser(u),
                                        },
                                      ]
                                    : []),
                                ] as ActionDropdownItem[]
                              }
                            />
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </div>
      )}

      {/* TAB 3: ALL SCORE CARDS */}
      {activeTab === 'scorecards' && (
        <div className="space-y-4">
          {/* Score Cards KPI Summary */}
          <div className="grid grid-cols-3 gap-3">
            <div className="bg-tm-surface border border-tm-border rounded-2xl p-4">
              <span className="text-[11px] font-bold text-tm-text-muted uppercase block">
                {language === 'hi' ? 'कुल परिणाम' : 'Total Results'}
              </span>
              <span className="text-2xl font-black text-tm-text mt-1 block tabular-nums">{scoreCards.length}</span>
            </div>
            <div className="bg-tm-surface border border-tm-border rounded-2xl p-4">
              <span className="text-[11px] font-bold text-tm-text-muted uppercase block">
                {language === 'hi' ? 'उत्तीर्ण (Qualified)' : 'Qualified Results'}
              </span>
              <span className="text-2xl font-black text-emerald-700 dark:text-emerald-400 mt-1 block tabular-nums">
                {qualifiedResultsCount}
              </span>
            </div>
            <div className="bg-tm-surface border border-tm-border rounded-2xl p-4">
              <span className="text-[11px] font-bold text-tm-text-muted uppercase block">
                {language === 'hi' ? 'अनुत्तीर्ण (Not Qualified)' : 'Not Qualified'}
              </span>
              <span className="text-2xl font-black text-red-600 dark:text-red-400 mt-1 block tabular-nums">
                {notQualifiedResultsCount}
              </span>
            </div>
          </div>

          <div className="bg-tm-surface p-5 rounded-2xl border border-tm-border space-y-4">
            <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3 border-b border-tm-border pb-3">
              <div>
                <h3 className="text-lg font-black text-tm-text">{t('viewScoreCards')}</h3>
                <p className="text-xs text-tm-text-muted">
                  {language === 'hi'
                    ? 'एडमिन अनावश्यक या पुराने उत्तीर्ण (Qualified) व अनुत्तीर्ण परिणाम डेटाबेस से हटा सकते हैं।'
                    : 'Admin can review, filter, and delete any qualified or unwanted exam results from the database.'}
                </p>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <div className="relative flex-1 sm:flex-none sm:w-64">
                  <Search className="w-4 h-4 text-tm-text-muted absolute left-3 top-1/2 -translate-y-1/2" />
                  <input
                    type="text"
                    placeholder={language === 'hi' ? 'नाम, सर्टिफिकेट ID, परीक्षा खोजें...' : 'Search name, cert ID, exam...'}
                    value={scoreSearchQuery}
                    onChange={(e) => setScoreSearchQuery(e.target.value)}
                    className="w-full bg-tm-bg border border-tm-border pl-9 pr-3 py-2 rounded-xl text-xs text-tm-text placeholder-slate-400 focus:outline-none focus:border-tm-accent"
                  />
                </div>

                <div className="w-44">
                  <SelectDropdown
                    value={scoreResultFilter}
                    compact
                    align="right"
                    ariaLabel="Filter scorecards by result"
                    options={[
                      { value: 'all', label: language === 'hi' ? 'सभी परिणाम' : 'All Results' },
                      {
                        value: 'QUALIFIED',
                        label: language === 'hi' ? 'केवल उत्तीर्ण (Qualified)' : 'Qualified Only',
                        dotClass: 'bg-emerald-500',
                      },
                      {
                        value: 'NOT_QUALIFIED',
                        label: language === 'hi' ? 'केवल अनुत्तीर्ण' : 'Not Qualified Only',
                        dotClass: 'bg-red-500',
                      },
                    ]}
                    onChange={(val) =>
                      setScoreResultFilter(val as 'all' | 'QUALIFIED' | 'NOT_QUALIFIED')
                    }
                  />
                </div>

                {isAdmin && selectedScoreCardIds.size > 0 && (
                  <button
                    type="button"
                    onClick={handleBulkDeleteScoreCards}
                    className="px-3.5 py-2 rounded-xl bg-red-600 hover:bg-red-500 text-white font-black text-xs flex items-center gap-1.5 shadow-md whitespace-nowrap shrink-0"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                    <span>
                      {language === 'hi'
                        ? `चयनित हटाएं (${selectedScoreCardIds.size})`
                        : `Delete Selected (${selectedScoreCardIds.size})`}
                    </span>
                  </button>
                )}
              </div>
            </div>

            {filteredScoreCards.length === 0 ? (
              <div className="text-center py-10 text-tm-text-muted text-sm">
                {language === 'hi' ? 'कोई परीक्षा परिणाम नहीं मिला।' : 'No matching exam results found.'}
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs sm:text-sm">
                  <thead>
                    <tr className="border-b border-tm-border text-tm-text-muted font-bold uppercase tracking-wider text-[11px]">
                      {isAdmin && (
                        <th className="py-3 px-2 w-9">
                          <input
                            type="checkbox"
                            aria-label="Select all filtered results"
                            checked={allFilteredSelected}
                            onChange={(e) => {
                              if (e.target.checked) {
                                setSelectedScoreCardIds(new Set(filteredScoreCards.map((c) => c.id)));
                              } else {
                                setSelectedScoreCardIds(new Set());
                              }
                            }}
                            className="w-4 h-4 accent-tm-accent"
                          />
                        </th>
                      )}
                      <th className="py-3 px-3">Certificate ID</th>
                      <th className="py-3 px-3">Candidate</th>
                      <th className="py-3 px-3">Exam & Paper</th>
                      <th className="py-3 px-3">Marks</th>
                      <th className="py-3 px-3">Score %</th>
                      <th className="py-3 px-3">Result</th>
                      {isAdmin && <th className="py-3 px-3 text-right">Actions</th>}
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-tm-border">
                    {filteredScoreCards.map((sc) => (
                      <tr key={sc.id} className="hover:bg-tm-surface-alt/60 transition-colors">
                        {isAdmin && (
                          <td className="py-3.5 px-2">
                            <input
                              type="checkbox"
                              aria-label={`Select ${sc.certificateId}`}
                              checked={selectedScoreCardIds.has(sc.id)}
                              onChange={(e) => {
                                setSelectedScoreCardIds((prev) => {
                                  const next = new Set(prev);
                                  if (e.target.checked) next.add(sc.id);
                                  else next.delete(sc.id);
                                  return next;
                                });
                              }}
                              className="w-4 h-4 accent-tm-accent"
                            />
                          </td>
                        )}
                        <td className="py-3.5 px-3 font-mono font-bold text-tm-accent">
                          {sc.certificateId}
                        </td>
                        <td className="py-3.5 px-3 font-bold text-tm-text">
                          {sc.candidateName}
                        </td>
                        <td className="py-3.5 px-3 text-tm-text-soft">
                          {sc.exam} {sc.year} ({sc.paper})
                        </td>
                        <td className="py-3.5 px-3 font-bold text-tm-text tabular-nums">
                          {sc.marks} / {sc.totalQuestions}
                        </td>
                        <td className="py-3.5 px-3 font-bold text-tm-accent tabular-nums">
                          {sc.percentage}%
                        </td>
                        <td className="py-3.5 px-3">
                          <span className={`text-xs font-black px-2.5 py-0.5 rounded-lg ${
                            sc.result === 'QUALIFIED' ? 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 border border-emerald-500/40' : 'bg-red-500/15 text-red-700 dark:text-red-300 border border-red-500/40'
                          }`}>
                            {sc.result}
                          </span>
                        </td>
                        {isAdmin && (
                          <td className="py-3.5 px-3 text-right">
                            <button
                              type="button"
                              onClick={() => handleDeleteScoreCard(sc)}
                              title={language === 'hi' ? 'परिणाम हटाएं' : 'Delete result from database'}
                              className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-red-500/12 hover:bg-red-500/20 text-red-700 dark:text-red-300 border border-red-500/40 text-xs font-bold transition-colors whitespace-nowrap"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                              <span>{language === 'hi' ? 'हटाएं' : 'Delete'}</span>
                            </button>
                          </td>
                        )}
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </div>
      )}

      {/* GOVT JOBS AUTOMATION, UPCOMING OPENINGS & FETCH LOGS TAB */}
      {activeTab === 'govt_jobs' && (
        <GovtJobsAdminManager
          currentUser={currentUser}
          isAdmin={isAdmin}
          onNotify={showNotification}
        />
      )}

      {/* PAYMENT OPTIONS, BANK ACCOUNT, UPI ID & PRICING SETTINGS TAB */}
      {activeTab === 'payments' && (
        <AdminPaymentSettingsPanel
          language={language}
          isAdmin={isAdmin}
          currentUser={currentUser}
          onNotify={showNotification}
        />
      )}

      {/* SEO, GOOGLE SEARCH & SOCIAL ADS MARKETING STUDIO TAB */}
      {activeTab === 'marketing' && (
        <SeoMarketingAdminPanel
          language={language}
          summary={analyticsSummary}
        />
      )}

      {/* FRONT-END YOUTUBE VIDEO LINKS MANAGER + AI AUTOMATION STUDIO TAB */}
      {activeTab === 'youtube_ai' && (
        <div className="space-y-6">
          {/* DEDICATED ADMIN SECTION: FRONT-END YOUTUBE VIDEO LINKS (LIVE ON HOME PAGE) */}
          <div className="bg-tm-surface border border-tm-border rounded-2xl p-5 sm:p-6 space-y-5 shadow-sm">
            <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4 border-b border-tm-border pb-4">
              <div className="space-y-1">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-[11px] font-extrabold bg-[#FF0000]/15 text-[#FF0000] border border-[#FF0000]/30">
                    <Globe className="w-3.5 h-3.5" />
                    <span>{language === 'hi' ? 'फ़्रंट-एंड होम पेज फ़ीड' : 'Front-End Home Page Feed'}</span>
                  </span>
                  <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-bold bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 border border-emerald-500/30">
                    <CheckCircle className="w-3 h-3" />
                    <span>
                      {ytPublicFeed.length} / 6 {language === 'hi' ? 'होम पेज पर दिख रहे लिंक' : 'Live on Home Page'}
                    </span>
                  </span>
                </div>
                <h3 className="text-lg sm:text-xl font-black text-tm-text">
                  {language === 'hi'
                    ? 'फ़्रंट-एंड YouTube वीडियो लिंक प्रबंधक (जोड़ें, एडिट करें या हटाएं)'
                    : 'Front-End YouTube Video Links Manager (Add, Edit & Remove)'}
                </h3>
                <p className="text-xs sm:text-sm text-tm-text-soft max-w-3xl">
                  {language === 'hi'
                    ? 'यहाँ सहेजे गए "Published + Public" YouTube वीडियो लिंक सीधे वेबसाइट के होम पेज पर प्रदर्शित होते हैं। आप मैन्युअल रूप से कोई भी नया लिंक जोड़ सकते हैं, शीर्षक/लिंक बदल सकते हैं, दृश्यता छुपा सकते हैं या हटा सकते हैं।'
                    : 'Manage the YouTube video links fetched by the Home Page front end (/api/youtube/videos/public). Links marked Published + Public (up to 6 newest) appear immediately in the website banner.'}
                </p>
              </div>

              <div className="flex flex-wrap items-center gap-2 shrink-0">
                <button
                  type="button"
                  onClick={() => void loadYouTubeLinksOnly()}
                  disabled={isLoadingYtLinks}
                  className="px-3.5 py-2 rounded-xl bg-tm-bg hover:bg-tm-surface-alt border border-tm-border text-xs font-bold text-tm-text inline-flex items-center gap-1.5"
                >
                  <RefreshCw className={`w-3.5 h-3.5 text-tm-accent ${isLoadingYtLinks ? 'animate-spin' : ''}`} />
                  <span>{language === 'hi' ? 'रिफ्रेश करें' : 'Refresh Feed'}</span>
                </button>

                {isAdmin && (
                  <button
                    type="button"
                    onClick={handleOpenAddYtLink}
                    className="px-4 py-2 rounded-xl bg-[#FF0000] hover:bg-red-500 text-white font-black text-xs sm:text-sm inline-flex items-center gap-1.5 shadow-sm"
                  >
                    <PlusCircle className="w-4 h-4" />
                    <span>{language === 'hi' ? 'नया YouTube लिंक जोड़ें' : 'Add YouTube Video Link'}</span>
                  </button>
                )}
              </div>
            </div>

            {/* Live Front-End Preview Strip (Supports Drag-and-Drop & Manual Priority Ordering) */}
            <div className="bg-tm-bg border border-tm-border rounded-2xl p-4 space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="text-xs font-extrabold text-tm-text inline-flex items-center gap-1.5">
                    <Eye className="w-4 h-4 text-emerald-500" />
                    <span>
                      {language === 'hi'
                        ? `होम पेज पर अभी दिख रहे वीडियो (${ytPublicFeed.length})`
                        : `Currently Displayed on Front End (${ytPublicFeed.length})`}
                    </span>
                  </span>
                  {isAdmin && ytPublicFeed.length > 1 && (
                    <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-tm-accent/15 text-tm-accent">
                      {language === 'hi'
                        ? 'ड्रैग करें या ↑ ↓ से क्रम बदलें'
                        : 'Drag cards or use ↑ ↓ to prioritize'}
                    </span>
                  )}
                </div>
                <span className="text-[11px] text-tm-text-muted flex items-center gap-1.5">
                  {isReorderingYt && <Loader2 className="w-3 h-3 animate-spin text-tm-accent" />}
                  <span>GET /api/youtube/videos/public</span>
                </span>
              </div>

              {ytPublicFeed.length === 0 ? (
                <div className="text-xs text-tm-text-muted py-2">
                  {language === 'hi'
                    ? 'अभी होम पेज पर कोई पब्लिक YouTube वीडियो लिंक नहीं दिख रहा है। ऊपर "नया YouTube लिंक जोड़ें" पर क्लिक करें।'
                    : 'No YouTube video links are currently displayed on the Home Page front end. Click "Add YouTube Video Link" to publish your first link.'}
                </div>
              ) : (
                <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-3">
                  {ytPublicFeed.map((vid, idx) => {
                    const canReorderCard = Boolean(isAdmin && vid.id && ytPublicFeed.length > 1);
                    const isDragged = Boolean(vid.id && ytDraggingId === vid.id && ytDragScope === 'public');
                    const isDragOver = Boolean(vid.id && ytDragOverId === vid.id && ytDragScope === 'public' && ytDraggingId !== vid.id);
                    return (
                      <div
                        key={vid.id || vid.youtubeUrl || idx}
                        draggable={canReorderCard}
                        onDragStart={(e) => canReorderCard && vid.id && handleYtDragStart(e, vid.id, 'public')}
                        onDragOver={(e) => canReorderCard && vid.id && handleYtDragOver(e, vid.id, 'public')}
                        onDrop={(e) => canReorderCard && vid.id && void handleYtDrop(e, vid.id, 'public')}
                        onDragEnd={handleYtDragEnd}
                        className={`bg-tm-surface border rounded-xl p-3 flex items-start gap-2.5 transition-all ${
                          canReorderCard ? 'cursor-grab active:cursor-grabbing' : ''
                        } ${
                          isDragged
                            ? 'opacity-50 border-tm-accent scale-[0.98]'
                            : isDragOver
                              ? 'border-tm-accent ring-2 ring-tm-accent/40 bg-tm-accent/5'
                              : 'border-tm-border'
                        }`}
                      >
                        {canReorderCard && (
                          <div
                            className="pt-1 text-tm-text-muted hover:text-tm-accent shrink-0"
                            title={language === 'hi' ? 'क्रम बदलने के लिए ड्रैग करें' : 'Drag to reorder'}
                          >
                            <GripVertical className="w-4 h-4" />
                          </div>
                        )}
                        <div className="w-20 h-14 rounded-lg bg-slate-900 border border-tm-border overflow-hidden shrink-0 flex items-center justify-center">
                          {vid.thumbnailUrl ? (
                            <img src={vid.thumbnailUrl} alt={vid.title || 'YouTube thumbnail'} className="w-full h-full object-cover" />
                          ) : (
                            <Youtube className="w-5 h-5 text-[#FF0000]" />
                          )}
                        </div>
                        <div className="min-w-0 flex-1 space-y-1">
                          <div className="flex items-center justify-between gap-1.5 text-[10px] font-bold">
                            <div className="flex items-center gap-1.5 min-w-0">
                              <span className="px-1.5 py-0.5 rounded bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 shrink-0">
                                #{idx + 1} Live
                              </span>
                              <span className="text-tm-text-muted uppercase truncate">{vid.topic || 'UPTET'}</span>
                            </div>

                            {canReorderCard && vid.id && (
                              <div className="flex items-center gap-0.5 shrink-0">
                                <button
                                  type="button"
                                  disabled={idx === 0 || isReorderingYt}
                                  onClick={() => void handleMoveYtVideo(vid.id!, 'top', 'public')}
                                  title={language === 'hi' ? '#1 स्थान पर पिन करें' : 'Pin to #1'}
                                  className="p-1 rounded bg-tm-bg border border-tm-border text-tm-text-soft hover:text-tm-accent disabled:opacity-35"
                                >
                                  <ArrowUpToLine className="w-3 h-3" />
                                </button>
                                <button
                                  type="button"
                                  disabled={idx === 0 || isReorderingYt}
                                  onClick={() => void handleMoveYtVideo(vid.id!, 'up', 'public')}
                                  title={language === 'hi' ? 'आगे बढ़ाएं' : 'Move earlier'}
                                  className="p-1 rounded bg-tm-bg border border-tm-border text-tm-text-soft hover:text-tm-accent disabled:opacity-35"
                                >
                                  <ArrowUp className="w-3 h-3" />
                                </button>
                                <button
                                  type="button"
                                  disabled={idx === ytPublicFeed.length - 1 || isReorderingYt}
                                  onClick={() => void handleMoveYtVideo(vid.id!, 'down', 'public')}
                                  title={language === 'hi' ? 'पीछे ले जाएं' : 'Move later'}
                                  className="p-1 rounded bg-tm-bg border border-tm-border text-tm-text-soft hover:text-tm-accent disabled:opacity-35"
                                >
                                  <ArrowDown className="w-3 h-3" />
                                </button>
                              </div>
                            )}
                          </div>
                          <p className="text-xs font-extrabold text-tm-text line-clamp-1">{vid.title}</p>
                          {vid.youtubeUrl && (
                            <a
                              href={vid.youtubeUrl}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="text-[11px] font-mono text-[#FF0000] hover:underline truncate block"
                            >
                              {vid.youtubeUrl}
                            </a>
                          )}
                          {isAdmin && vid.id && (
                            <div className="flex flex-wrap items-center gap-2.5 pt-0.5">
                              {vid.youtubeUrl && extractYouTubeVideoIdClient(vid.youtubeUrl) && (
                                <button
                                  type="button"
                                  onClick={() => setYtPreviewModalVideo(vid)}
                                  className="text-[11px] font-bold text-emerald-600 dark:text-emerald-400 hover:underline inline-flex items-center gap-1"
                                >
                                  <Play className="w-3 h-3" />
                                  <span>{language === 'hi' ? 'ऑटो-प्ले प्रीव्यू' : 'Auto-Play'}</span>
                                </button>
                              )}
                              <button
                                type="button"
                                onClick={() => {
                                  const fullRec = ytLinksList.find((item) => item.id === vid.id) || vid;
                                  handleOpenEditYtLink(fullRec);
                                }}
                                className="text-[11px] font-bold text-tm-accent hover:underline inline-flex items-center gap-1"
                              >
                                <Edit3 className="w-3 h-3" />
                                <span>Edit</span>
                              </button>
                              <button
                                type="button"
                                onClick={() => {
                                  const fullRec = ytLinksList.find((item) => item.id === vid.id);
                                  if (fullRec) handleRemoveYtLink(fullRec);
                                }}
                                className="text-[11px] font-bold text-red-500 hover:underline inline-flex items-center gap-1"
                              >
                                <Trash2 className="w-3 h-3" />
                                <span>Remove</span>
                              </button>
                            </div>
                          )}
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>

            {/* Search & Full Manageable YouTube Video Links Table (Supports Drag-and-Drop & Manual Ordering) */}
            <div className="space-y-3">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                <div className="flex flex-wrap items-center gap-2">
                  <h4 className="text-xs font-extrabold uppercase tracking-wider text-tm-text-muted">
                    {language === 'hi'
                      ? `सभी YouTube वीडियो लिंक सूची (${ytLinksList.filter((v) => Boolean(v.youtubeUrl)).length} लिंक सहित / ${ytLinksList.length} कुल)`
                      : `All Saved YouTube Video Links (${ytLinksList.filter((v) => Boolean(v.youtubeUrl)).length} with URLs / ${ytLinksList.length} total)`}
                  </h4>
                  {isAdmin && ytLinksList.length > 1 && (
                    <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-tm-surface border border-tm-border text-tm-text-soft">
                      {language === 'hi'
                        ? '☰ ड्रैग या Top/↑/↓ से प्राथमिकता तय करें'
                        : '☰ Drag rows or use Top / ↑ / ↓ to reorder'}
                    </span>
                  )}
                </div>
                <div className="relative w-full sm:w-72">
                  <Search className="w-3.5 h-3.5 text-tm-text-muted absolute left-3 top-1/2 -translate-y-1/2" />
                  <input
                    type="search"
                    value={ytLinkSearch}
                    onChange={(e) => setYtLinkSearch(e.target.value)}
                    placeholder={language === 'hi' ? 'शीर्षक, विषय या लिंक खोजें...' : 'Filter by title, topic, or URL...'}
                    className="w-full bg-tm-bg border border-tm-border rounded-xl pl-8 pr-3 py-1.5 text-xs text-tm-text"
                  />
                </div>
              </div>

              {(() => {
                const q = ytLinkSearch.trim().toLowerCase();
                const displayRows = ytLinksList.filter((vid) => {
                  if (!q) return true;
                  return (
                    vid.title.toLowerCase().includes(q) ||
                    (vid.youtubeUrl || '').toLowerCase().includes(q) ||
                    vid.topic.toLowerCase().includes(q)
                  );
                });

                if (displayRows.length === 0) {
                  return (
                    <div className="bg-tm-bg border border-tm-border rounded-xl p-6 text-center text-xs text-tm-text-muted">
                      {language === 'hi'
                        ? 'कोई मिलान वाला YouTube वीडियो लिंक नहीं मिला।'
                        : 'No YouTube video links match your search yet.'}
                    </div>
                  );
                }

                return (
                  <div className="space-y-2.5 max-h-[460px] overflow-y-auto pr-1">
                    {displayRows.map((vid, rowIdx) => {
                      const isLiveOnFrontEnd =
                        vid.status === 'published' && vid.privacyStatus === 'public' && Boolean(vid.youtubeUrl);
                      const isRowBusy = ytBusyId === vid.id || isReorderingYt;
                      const fullRankIdx = ytLinksList.findIndex((item) => item.id === vid.id);
                      const isDragged = ytDraggingId === vid.id && ytDragScope === 'all';
                      const isDragOver = ytDragOverId === vid.id && ytDragScope === 'all' && ytDraggingId !== vid.id;
                      const canDragRow = isAdmin && displayRows.length > 1;
                      return (
                        <div
                          key={vid.id}
                          draggable={canDragRow}
                          onDragStart={(e) => canDragRow && handleYtDragStart(e, vid.id, 'all')}
                          onDragOver={(e) => canDragRow && handleYtDragOver(e, vid.id, 'all')}
                          onDrop={(e) => canDragRow && void handleYtDrop(e, vid.id, 'all')}
                          onDragEnd={handleYtDragEnd}
                          className={`bg-tm-bg border rounded-xl p-3.5 flex flex-col lg:flex-row lg:items-center justify-between gap-3 transition-all ${
                            canDragRow ? 'cursor-grab active:cursor-grabbing' : ''
                          } ${
                            isDragged
                              ? 'opacity-50 border-tm-accent scale-[0.99]'
                              : isDragOver
                                ? 'border-tm-accent ring-2 ring-tm-accent/40 bg-tm-accent/5'
                                : 'border-tm-border'
                          }`}
                        >
                          <div className="flex items-start gap-3 min-w-0 flex-1">
                            {isAdmin && (
                              <div
                                className="pt-2 text-tm-text-muted hover:text-tm-accent shrink-0 flex flex-col items-center gap-0.5"
                                title={language === 'hi' ? 'क्रम बदलने के लिए ड्रैग करें' : 'Drag row to reorder'}
                              >
                                <GripVertical className="w-4 h-4" />
                                <span className="text-[10px] font-black text-tm-text-muted">
                                  #{fullRankIdx >= 0 ? fullRankIdx + 1 : rowIdx + 1}
                                </span>
                              </div>
                            )}
                            <div className="w-20 h-12 rounded-lg bg-slate-900 border border-tm-border overflow-hidden shrink-0 flex items-center justify-center">
                              {vid.thumbnailUrl ? (
                                <img src={vid.thumbnailUrl} alt={vid.title} className="w-full h-full object-cover" />
                              ) : (
                                <Video className="w-4 h-4 text-rose-400" />
                              )}
                            </div>

                            <div className="min-w-0 flex-1 space-y-1">
                              <div className="flex flex-wrap items-center gap-1.5 text-[10px] font-bold">
                                <span
                                  className={`px-2 py-0.5 rounded-full ${
                                    isLiveOnFrontEnd
                                      ? 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-300'
                                      : 'bg-tm-surface border border-tm-border text-tm-text-muted'
                                  }`}
                                >
                                  {isLiveOnFrontEnd
                                    ? language === 'hi'
                                      ? 'फ़्रंट-एंड पर लाइव'
                                      : 'Live on Front End'
                                    : `${vid.status} · ${vid.privacyStatus}`}
                                </span>
                                <span className="px-2 py-0.5 rounded-full bg-tm-surface border border-tm-border text-tm-text-soft">
                                  {vid.topic} · {vid.language.toUpperCase()} · {vid.aspectRatio}
                                </span>
                              </div>

                              <p className="text-xs sm:text-sm font-extrabold text-tm-text truncate">{vid.title}</p>

                              {vid.youtubeUrl ? (
                                <div className="flex flex-wrap items-center gap-2 text-xs">
                                  <a
                                    href={vid.youtubeUrl}
                                    target="_blank"
                                    rel="noopener noreferrer"
                                    className="font-mono text-[#FF0000] hover:underline truncate max-w-md inline-flex items-center gap-1"
                                  >
                                    <Link2 className="w-3 h-3 shrink-0" />
                                    <span className="truncate">{vid.youtubeUrl}</span>
                                    <ExternalLink className="w-3 h-3 shrink-0" />
                                  </a>
                                  <button
                                    type="button"
                                    onClick={() => {
                                      navigator.clipboard?.writeText(vid.youtubeUrl || '').catch(() => {});
                                      showNotification(language === 'hi' ? 'लिंक कॉपी हो गया!' : 'YouTube link copied!');
                                    }}
                                    className="px-2 py-0.5 rounded bg-tm-surface border border-tm-border text-[10px] font-bold text-tm-text-soft hover:text-tm-text inline-flex items-center gap-1"
                                  >
                                    <Copy className="w-2.5 h-2.5" />
                                    <span>Copy</span>
                                  </button>
                                </div>
                              ) : (
                                <p className="text-[11px] text-amber-600 dark:text-amber-300">
                                  {language === 'hi'
                                    ? 'अभी तक YouTube लिंक जुड़ा नहीं है — "Edit" से लिंक जोड़ सकते हैं।'
                                    : 'No YouTube URL linked yet — click Edit to attach one.'}
                                </p>
                              )}
                            </div>
                          </div>

                          {isAdmin && (
                            <div className="flex flex-wrap items-center gap-2 shrink-0">
                              {displayRows.length > 1 && (
                                <div className="flex items-center gap-1 bg-tm-surface border border-tm-border rounded-xl p-1">
                                  <button
                                    type="button"
                                    disabled={fullRankIdx === 0 || isRowBusy}
                                    onClick={() => void handleMoveYtVideo(vid.id, 'top', 'all')}
                                    title={language === 'hi' ? 'सबसे ऊपर रखें (#1)' : 'Move to Top (#1)'}
                                    className="px-2 py-1 rounded-lg hover:bg-tm-surface-alt text-[11px] font-bold text-tm-text-soft hover:text-tm-accent disabled:opacity-35 inline-flex items-center gap-0.5"
                                  >
                                    <ArrowUpToLine className="w-3 h-3" />
                                    <span className="hidden sm:inline">Top</span>
                                  </button>
                                  <button
                                    type="button"
                                    disabled={rowIdx === 0 || isRowBusy}
                                    onClick={() => void handleMoveYtVideo(vid.id, 'up', 'all')}
                                    title={language === 'hi' ? 'ऊपर ले जाएं' : 'Move Up'}
                                    className="p-1 rounded-lg hover:bg-tm-surface-alt text-tm-text-soft hover:text-tm-accent disabled:opacity-35"
                                  >
                                    <ArrowUp className="w-3.5 h-3.5" />
                                  </button>
                                  <button
                                    type="button"
                                    disabled={rowIdx === displayRows.length - 1 || isRowBusy}
                                    onClick={() => void handleMoveYtVideo(vid.id, 'down', 'all')}
                                    title={language === 'hi' ? 'नीचे ले जाएं' : 'Move Down'}
                                    className="p-1 rounded-lg hover:bg-tm-surface-alt text-tm-text-soft hover:text-tm-accent disabled:opacity-35"
                                  >
                                    <ArrowDown className="w-3.5 h-3.5" />
                                  </button>
                                </div>
                              )}

                              {vid.youtubeUrl && extractYouTubeVideoIdClient(vid.youtubeUrl) && (
                                <button
                                  type="button"
                                  onClick={() => setYtPreviewModalVideo(vid)}
                                  className="px-3 py-1.5 rounded-xl bg-emerald-500/10 hover:bg-emerald-500/20 border border-emerald-500/35 text-xs font-bold text-emerald-700 dark:text-emerald-300 inline-flex items-center gap-1"
                                >
                                  <Play className="w-3.5 h-3.5" />
                                  <span>{language === 'hi' ? 'प्रीव्यू' : 'Auto-Play'}</span>
                                </button>
                              )}

                              {vid.youtubeUrl && (
                                <button
                                  type="button"
                                  disabled={isRowBusy}
                                  onClick={() => void handleToggleYtFrontEndVisibility(vid)}
                                  className={`px-3 py-1.5 rounded-xl border text-xs font-bold inline-flex items-center gap-1.5 disabled:opacity-50 ${
                                    isLiveOnFrontEnd
                                      ? 'bg-tm-surface border-tm-border text-tm-text-soft hover:text-tm-text'
                                      : 'bg-emerald-600 hover:bg-emerald-500 border-emerald-600 text-white'
                                  }`}
                                >
                                  {isLiveOnFrontEnd ? (
                                    <>
                                      <EyeOff className="w-3.5 h-3.5" />
                                      <span>{language === 'hi' ? 'होम से छुपाएं' : 'Hide from Front End'}</span>
                                    </>
                                  ) : (
                                    <>
                                      <Eye className="w-3.5 h-3.5" />
                                      <span>{language === 'hi' ? 'होम पर दिखाएं' : 'Show on Front End'}</span>
                                    </>
                                  )}
                                </button>
                              )}

                              <button
                                type="button"
                                disabled={isRowBusy}
                                onClick={() => handleOpenEditYtLink(vid)}
                                className="px-3 py-1.5 rounded-xl bg-tm-surface hover:bg-tm-surface-alt border border-tm-border text-xs font-bold text-tm-text inline-flex items-center gap-1"
                              >
                                <Edit3 className="w-3.5 h-3.5 text-tm-accent" />
                                <span>{language === 'hi' ? 'एडिट' : 'Edit'}</span>
                              </button>

                              <button
                                type="button"
                                disabled={isRowBusy}
                                onClick={() => handleRemoveYtLink(vid)}
                                className="px-3 py-1.5 rounded-xl bg-red-500/10 hover:bg-red-500/20 border border-red-500/35 text-xs font-bold text-red-600 dark:text-red-300 inline-flex items-center gap-1"
                              >
                                <Trash2 className="w-3.5 h-3.5" />
                                <span>{language === 'hi' ? 'हटाएं' : 'Remove'}</span>
                              </button>
                            </div>
                          )}
                        </div>
                      );
                    })}
                  </div>
                );
              })()}
            </div>
          </div>

          <YouTubeAutomationAdminPanel
            language={language}
            adminEmail={currentUser?.email}
            onNotify={showNotification}
          />
        </div>
      )}

      {/* SUPPORT TICKETING & AUTHORIZED STAFF TAB */}
      {activeTab === 'tickets' && (
        <SupportTicketsView
          embeddedInAdmin
          registeredUsers={users}
          onOpenAuth={onOpenAuth}
          onNotify={showNotification}
        />
      )}

      {/* NOTIFICATIONS & FCM BROADCAST TAB */}
      {activeTab === 'notifications' && (
        <div className="space-y-6">
          {/* Header Banner */}
          <div className="bg-tm-surface border border-tm-border rounded-2xl p-5 flex flex-col md:flex-row items-start md:items-center justify-between gap-4">
            <div className="flex items-center gap-3">
              <div className="w-12 h-12 rounded-2xl bg-tm-accent/10 border border-tm-accent/30 flex items-center justify-center text-tm-accent">
                <Bell className="w-6 h-6 text-tm-accent" />
              </div>
              <div>
                <h3 className="text-lg font-black text-tm-text">
                  {language === 'hi' ? 'Firebase Cloud Messaging (FCM) प्रसारण कंसोल' : 'Firebase Cloud Messaging (FCM) Broadcast Console'}
                </h3>
                <p className="text-xs text-tm-text-muted">
                  {language === 'hi'
                    ? 'सभी पंजीकृत अभ्यर्थियों को दैनिक अध्ययन रिमाइंडर व नए मॉक टेस्ट के पुश नोटिफिकेशन भेजें'
                    : 'Dispatch daily study reminders and new mock test announcements to all candidates'}
                </p>
              </div>
            </div>

            <div className="bg-tm-bg border border-tm-border px-4 py-2 rounded-xl text-xs font-bold text-tm-text-soft">
              <span className="text-tm-accent">FCM Sender ID:</span> 28960388192
            </div>
          </div>

          {/* Broadcast Composer Form (Admin Only) */}
          {isAdmin ? (
            <form onSubmit={handleBroadcastNotification} className="bg-tm-surface border-2 border-tm-border focus-within:border-tm-accent/50 rounded-2xl p-5 space-y-4">
              <div className="flex items-center justify-between border-b border-tm-border pb-3">
                <h4 className="text-sm font-black text-tm-accent flex items-center gap-2">
                  <Send className="w-4 h-4" />
                  <span>{language === 'hi' ? 'नई सूचना / मॉक टेस्ट अलर्ट प्रसारित करें' : 'Compose & Broadcast Push Notification'}</span>
                </h4>
                <span className="bg-red-500/15 text-red-700 dark:text-red-300 border border-red-500/30 text-[10px] font-bold px-2 py-0.5 rounded">
                  ADMIN ONLY
                </span>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
                <div>
                  <SelectDropdown
                    label={language === 'hi' ? 'सूचना प्रकार (Category)' : 'Notification Type'}
                    value={notifType}
                    compact
                    options={[
                      {
                        value: 'new_mock_test',
                        label: language === 'hi' ? 'नया मॉक टेस्ट (New Mock Test)' : 'New Mock Test Added',
                      },
                      {
                        value: 'govt_job',
                        label: language === 'hi' ? 'नई सरकारी नौकरी अपडेट' : 'Government Job Update',
                      },
                      {
                        value: 'daily_reminder',
                        label: language === 'hi' ? 'दैनिक अध्ययन रिमाइंडर' : 'Daily Study Reminder',
                      },
                      {
                        value: 'streak_alert',
                        label: language === 'hi' ? 'स्ट्रीक बूस्टर अलर्ट' : 'Streak Booster Alert',
                      },
                      {
                        value: 'exam_alert',
                        label: language === 'hi' ? 'आधिकारिक परीक्षा सूचना' : 'Official Exam Alert',
                      },
                    ]}
                    onChange={(val) => handleNotifTypeChange(val as NotificationType)}
                  />
                </div>

                <div>
                  <label className="block text-xs font-bold text-tm-text-soft mb-1">
                    {language === 'hi' ? 'शीर्षक हिंदी में (Title Hindi)' : 'Title in Hindi'}
                  </label>
                  <input
                    type="text"
                    value={notifTitleHi}
                    onChange={(e) => setNotifTitleHi(e.target.value)}
                    required
                    placeholder="उदा: 🎯 UPTET 2026 पेपर 1 नया मॉक टेस्ट"
                    className="w-full bg-tm-bg border border-tm-border rounded-xl px-3 py-2 text-xs text-tm-text focus:outline-none focus:border-tm-accent"
                  />
                </div>

                <div>
                  <label className="block text-xs font-bold text-tm-text-soft mb-1">
                    {language === 'hi' ? 'शीर्षक अंग्रेजी में (Title English)' : 'Title in English'}
                  </label>
                  <input
                    type="text"
                    value={notifTitleEn}
                    onChange={(e) => setNotifTitleEn(e.target.value)}
                    required
                    placeholder="Ex: 🎯 New UPTET 2026 Paper 1 Mock Test"
                    className="w-full bg-tm-bg border border-tm-border rounded-xl px-3 py-2 text-xs text-tm-text focus:outline-none focus:border-tm-accent"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-bold text-tm-text-soft mb-1">
                    {language === 'hi' ? 'विस्तृत संदेश हिंदी में (Message Hindi)' : 'Message Body in Hindi'}
                  </label>
                  <textarea
                    value={notifMsgHi}
                    onChange={(e) => setNotifMsgHi(e.target.value)}
                    required
                    rows={2}
                    placeholder="150 प्रश्नों का नवीनतम टेस्ट उपलब्ध है, तुरंत अभ्यास करें..."
                    className="w-full bg-tm-bg border border-tm-border rounded-xl px-3 py-2 text-xs text-tm-text focus:outline-none focus:border-tm-accent"
                  />
                </div>

                <div>
                  <label className="block text-xs font-bold text-tm-text-soft mb-1">
                    {language === 'hi' ? 'विस्तृत संदेश अंग्रेजी में (Message English)' : 'Message Body in English'}
                  </label>
                  <textarea
                    value={notifMsgEn}
                    onChange={(e) => setNotifMsgEn(e.target.value)}
                    required
                    rows={2}
                    placeholder="150 questions latest pattern mock test is live, start practicing now..."
                    className="w-full bg-tm-bg border border-tm-border rounded-xl px-3 py-2 text-xs text-tm-text focus:outline-none focus:border-tm-accent"
                  />
                </div>
              </div>

              {/* Govt Job Specific Fields */}
              {notifType === 'govt_job' && (
                <div className="p-4 rounded-xl bg-tm-bg border border-tm-border space-y-3">
                  <div className="flex items-center gap-2 text-xs font-bold text-tm-accent">
                    <Briefcase className="w-4 h-4" />
                    <span>
                      {language === 'hi'
                        ? 'सरकारी भर्ती विवरण, डायरेक्ट अप्लाई लिंक एवं PDF अधिसूचना'
                        : 'Government Job Metadata, Direct Apply Link & Notification PDF'}
                    </span>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
                    <div>
                      <label className="block text-[11px] font-bold text-tm-text-soft mb-1">
                        {language === 'hi' ? 'विभाग / बोर्ड (Organization)' : 'Organization / Board'}
                      </label>
                      <input
                        type="text"
                        value={notifOrg}
                        onChange={(e) => setNotifOrg(e.target.value)}
                        placeholder="e.g., Kendriya Vidyalaya Sangathan (KVS)"
                        className="w-full bg-tm-surface border border-tm-border rounded-lg px-3 py-2 text-xs text-tm-text focus:outline-none focus:border-tm-accent"
                      />
                    </div>
                    <div>
                      <label className="block text-[11px] font-bold text-tm-text-soft mb-1">
                        {t('jobPostName')}
                      </label>
                      <input
                        type="text"
                        value={notifPostName}
                        onChange={(e) => setNotifPostName(e.target.value)}
                        placeholder="e.g., Primary Teacher (PRT) & TGT/PGT"
                        className="w-full bg-tm-surface border border-tm-border rounded-lg px-3 py-2 text-xs text-tm-text focus:outline-none focus:border-tm-accent"
                      />
                    </div>
                    <div>
                      <label className="block text-[11px] font-bold text-tm-text-soft mb-1">
                        {t('jobStateLabel')}
                      </label>
                      <input
                        type="text"
                        value={notifState}
                        onChange={(e) => setNotifState(e.target.value)}
                        placeholder="e.g., Uttar Pradesh, Bihar, Rajasthan"
                        className="w-full bg-tm-surface border border-tm-border rounded-lg px-3 py-2 text-xs text-tm-text focus:outline-none focus:border-tm-accent"
                      />
                    </div>
                    <div>
                      <SelectDropdown
                        label={language === 'hi' ? 'नौकरी क्षेत्र (Scope)' : 'Govt Tier (Scope)'}
                        value={notifJobScope}
                        compact
                        options={[
                          { value: 'State Govt', label: 'State Govt' },
                          { value: 'Central Govt', label: 'Central Govt' },
                        ]}
                        onChange={(val) => setNotifJobScope(val as 'Central Govt' | 'State Govt')}
                      />
                    </div>
                    <div>
                      <label className="block text-[11px] font-bold text-tm-text-soft mb-1">
                        {t('jobVacanciesCount')}
                      </label>
                      <input
                        type="text"
                        value={notifVacancies}
                        onChange={(e) => setNotifVacancies(e.target.value)}
                        placeholder="e.g., 6,414 Posts"
                        className="w-full bg-tm-surface border border-tm-border rounded-lg px-3 py-2 text-xs text-tm-text focus:outline-none focus:border-tm-accent"
                      />
                    </div>
                    <div>
                      <label className="block text-[11px] font-bold text-tm-text-soft mb-1">
                        {t('jobReleaseDate')} (YYYY-MM-DD)
                      </label>
                      <input
                        type="date"
                        value={notifReleaseDate}
                        onChange={(e) => setNotifReleaseDate(e.target.value)}
                        className="w-full bg-tm-surface border border-tm-border rounded-lg px-3 py-2 text-xs text-tm-text focus:outline-none focus:border-tm-accent tabular-nums"
                      />
                    </div>
                    <div>
                      <label className="block text-[11px] font-bold text-tm-text-soft mb-1">
                        {t('jobAppStartDate')}
                      </label>
                      <input
                        type="text"
                        value={notifAppStartDate}
                        onChange={(e) => setNotifAppStartDate(e.target.value)}
                        placeholder="e.g., 10 Nov 2026"
                        className="w-full bg-tm-surface border border-tm-border rounded-lg px-3 py-2 text-xs text-tm-text focus:outline-none focus:border-tm-accent"
                      />
                    </div>
                    <div>
                      <label className="block text-[11px] font-bold text-tm-text-soft mb-1">
                        {t('jobAppLastDate')}
                      </label>
                      <input
                        type="text"
                        value={notifLastDate}
                        onChange={(e) => setNotifLastDate(e.target.value)}
                        placeholder="e.g., 30 Nov 2026"
                        className="w-full bg-tm-surface border border-tm-border rounded-lg px-3 py-2 text-xs text-tm-text focus:outline-none focus:border-tm-accent"
                      />
                    </div>
                    <div>
                      <label className="block text-[11px] font-bold text-tm-text-soft mb-1">
                        {t('jobExamDate')}
                      </label>
                      <input
                        type="text"
                        value={notifExamDate}
                        onChange={(e) => setNotifExamDate(e.target.value)}
                        placeholder="e.g., 14 Feb 2027 (CBT)"
                        className="w-full bg-tm-surface border border-tm-border rounded-lg px-3 py-2 text-xs text-tm-text focus:outline-none focus:border-tm-accent"
                      />
                    </div>
                    <div>
                      <label className="block text-[11px] font-bold text-tm-text-soft mb-1">
                        {t('jobResultDate')}
                      </label>
                      <input
                        type="text"
                        value={notifResultDate}
                        onChange={(e) => setNotifResultDate(e.target.value)}
                        placeholder="e.g., March 2027 (Expected)"
                        className="w-full bg-tm-surface border border-tm-border rounded-lg px-3 py-2 text-xs text-tm-text focus:outline-none focus:border-tm-accent"
                      />
                    </div>
                    <div>
                      <label className="block text-[11px] font-bold text-tm-text-soft mb-1">
                        {language === 'hi' ? 'आधिकारिक पोर्टल नाम (Source)' : 'Portal Source'}
                      </label>
                      <input
                        type="text"
                        value={notifPortalSource}
                        onChange={(e) => setNotifPortalSource(e.target.value)}
                        placeholder="e.g., kvsangathan.nic.in"
                        className="w-full bg-tm-surface border border-tm-border rounded-lg px-3 py-2 text-xs text-tm-text focus:outline-none focus:border-tm-accent"
                      />
                    </div>
                    <div>
                      <label className="block text-[11px] font-bold text-tm-text-soft mb-1">
                        {language === 'hi' ? 'योग्यता (Qualification)' : 'Qualification'}
                      </label>
                      <input
                        type="text"
                        value={notifQualification}
                        onChange={(e) => setNotifQualification(e.target.value)}
                        placeholder="e.g., B.Ed / D.El.Ed + CTET"
                        className="w-full bg-tm-surface border border-tm-border rounded-lg px-3 py-2 text-xs text-tm-text focus:outline-none focus:border-tm-accent"
                      />
                    </div>
                    <div className="sm:col-span-2">
                      <label className="block text-[11px] font-bold text-tm-text-soft mb-1">
                        {language === 'hi' ? 'डायरेक्ट अप्लाई लिंक (Apply URL)' : 'Direct Apply URL'}
                      </label>
                      <input
                        type="url"
                        value={notifApplyUrl}
                        onChange={(e) => setNotifApplyUrl(e.target.value)}
                        placeholder="https://..."
                        className="w-full bg-tm-surface border border-tm-border rounded-lg px-3 py-2 text-xs text-tm-text focus:outline-none focus:border-tm-accent"
                      />
                    </div>
                  </div>

                  <div>
                    <label className="block text-[11px] font-bold text-tm-text-soft mb-1">
                      {language === 'hi' ? 'आधिकारिक नोटिफिकेशन PDF लिंक (Official PDF URL)' : 'Official Notification PDF URL'}
                    </label>
                    <input
                      type="url"
                      value={notifPdfUrl}
                      onChange={(e) => setNotifPdfUrl(e.target.value)}
                      placeholder="https://cdnbbsr.s3waas.gov.in/.../notification.pdf"
                      className="w-full bg-tm-surface border border-tm-border rounded-lg px-3 py-2 text-xs text-tm-text focus:outline-none focus:border-tm-accent"
                    />
                  </div>
                </div>
              )}

              <div className="flex items-center justify-between pt-2">
                <span className="text-xs text-tm-text-muted">
                  {notifType === 'govt_job'
                    ? language === 'hi'
                      ? '🏛️ यह भर्ती अपडेट होम स्क्रीन के "आधिकारिक सरकारी नौकरी फ़ीड" और नोटिफिकेशन केंद्र दोनों में लाइव होगा।'
                      : '🏛️ Publishes simultaneously to the Home Screen Govt Jobs Feed & Notification Center.'
                    : language === 'hi'
                      ? '📢 यह सूचना सभी सक्रिय उपकरणों व इन-ऐप नोटिफिकेशन केंद्र में भेजी जाएगी।'
                      : '📢 Broadcasts instantly to all devices and the in-app notification center.'}
                </span>

                <button
                  type="submit"
                  disabled={isBroadcasting}
                  className="bg-tm-accent hover:bg-tm-accent-hover text-tm-accent-fg font-black text-xs sm:text-sm px-5 py-2.5 rounded-xl shadow-md shadow-tm-accent/20 flex items-center gap-2 active:scale-95 transition-all whitespace-nowrap shrink-0"
                >
                  <Send className="w-4 h-4" />
                  <span>{isBroadcasting ? 'प्रसारित हो रहा है...' : (language === 'hi' ? 'तुरंत प्रसारित करें (Broadcast Now)' : 'Broadcast Notification')}</span>
                </button>
              </div>
            </form>
          ) : (
            <div className="bg-tm-surface border border-amber-500/30 rounded-2xl p-5 text-center">
              <p className="text-sm font-bold text-amber-700 dark:text-amber-400">
                {t('onlyAdminNotice')}
              </p>
              <p className="text-xs text-tm-text-muted mt-1">
                {language === 'hi'
                  ? 'सूचनाएं प्रसारित करने का अधिकार केवल अधिकृत एडमिन (aaravitssolutions@gmail.com) को है।'
                  : 'Only authorized administrator (aaravitssolutions@gmail.com) can broadcast notifications.'}
              </p>
            </div>
          )}

          {/* Auto-Fetch Official Government Job Portals & Broadcast Panel (Admin Only) */}
          {isAdmin && (
            <div className="bg-tm-surface border border-tm-border rounded-2xl p-5 space-y-4">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-tm-border pb-3">
                <div className="flex items-center gap-2.5">
                  <div className="w-9 h-9 rounded-xl bg-tm-accent/10 border border-tm-accent/30 flex items-center justify-center text-tm-accent shrink-0">
                    <Globe className="w-4 h-4" />
                  </div>
                  <div>
                    <h4 className="text-sm font-black text-tm-text">
                      {language === 'hi'
                        ? 'आधिकारिक सरकारी नौकरी पोर्टल ऑटो-फ़ेच (One-Click Broadcast)'
                        : 'Auto-Fetch Official Govt Job Portals (One-Click Broadcast)'}
                    </h4>
                    <p className="text-xs text-tm-text-muted">
                      {language === 'hi'
                        ? 'CTET, KVS, DSSSB, UPPSC, SSC, UPPBPB से लाइव भर्ती अधिसूचनाएं सिंक करके सीधे प्रसारित करें'
                        : 'Pull live recruitment circulars from CTET, KVS, DSSSB, UPPSC, SSC & UPPBPB and broadcast immediately'}
                    </p>
                  </div>
                </div>

                <button
                  type="button"
                  onClick={() => void handleSyncOfficialJobsAdmin()}
                  disabled={isFetchingOfficialJobsAdmin}
                  className="px-4 py-2 rounded-xl bg-tm-accent hover:bg-tm-accent-hover text-tm-accent-fg text-xs font-bold flex items-center gap-2 transition-colors whitespace-nowrap shrink-0 disabled:opacity-60"
                >
                  <RefreshCw className={`w-3.5 h-3.5 ${isFetchingOfficialJobsAdmin ? 'animate-spin' : ''}`} />
                  <span>
                    {isFetchingOfficialJobsAdmin
                      ? language === 'hi'
                        ? 'सिंक हो रहा है...'
                        : 'Fetching...'
                      : language === 'hi'
                        ? 'लाइव पोर्टल सिंक करें'
                        : 'Sync Official Portals'}
                  </span>
                </button>
              </div>

              {liveOfficialJobsAdmin.length === 0 ? (
                <p className="text-xs text-tm-text-muted py-2">
                  {language === 'hi'
                    ? 'आधिकारिक वेबसाइटों से नवीनतम भर्ती PDF और आवेदन लिंक लोड करने के लिए "लाइव पोर्टल सिंक करें" पर क्लिक करें।'
                    : 'Click "Sync Official Portals" to inspect live government recruitment circulars and broadcast them to users.'}
                </p>
              ) : (
                <div className="grid grid-cols-1 md:grid-cols-2 gap-3 max-h-80 overflow-y-auto pr-1">
                  {liveOfficialJobsAdmin.map((job) => (
                    <div
                      key={job.id}
                      className="bg-tm-bg border border-tm-border rounded-xl p-3.5 flex flex-col justify-between gap-2.5"
                    >
                      <div className="space-y-1.5">
                        <div className="flex flex-wrap items-center justify-between gap-1.5 text-[11px] text-tm-text-muted tabular-nums">
                          <div className="flex items-center gap-1.5">
                            <span className="font-bold text-emerald-700 dark:text-emerald-400">
                              {job.portalName}
                            </span>
                            <span>·</span>
                            <span className="font-semibold text-tm-text">{job.state}</span>
                            <span>·</span>
                            <span>{job.jobScope}</span>
                          </div>
                          <span className="font-semibold text-tm-text-soft">
                            {job.notificationReleaseDateLabel}
                          </span>
                        </div>
                        <p className="text-xs font-bold text-tm-text line-clamp-2">
                          {language === 'hi' ? job.titleHi : job.titleEn}
                        </p>
                        <div className="text-[11px] text-tm-text-soft space-y-0.5 tabular-nums">
                          <p className="truncate">
                            <span className="text-tm-text-muted">{t('jobPostName')}:</span>{' '}
                            <span className="font-semibold text-tm-text">{job.postName}</span>
                          </p>
                          <p className="truncate">
                            <span className="text-tm-text-muted">{t('jobVacanciesCount')}:</span>{' '}
                            <span className="font-semibold text-tm-accent">{job.vacancies}</span>
                            {' · '}
                            <span className="text-tm-text-muted">{t('jobAppLastDate')}:</span>{' '}
                            <span className="font-semibold text-amber-700 dark:text-amber-400">{job.lastDate}</span>
                          </p>
                          <p className="truncate">
                            <span className="text-tm-text-muted">{t('jobAppStartDate')}:</span> {job.applicationStartDate}
                            {' · '}
                            <span className="text-tm-text-muted">{t('jobExamDate')}:</span> {job.examDate}
                            {' · '}
                            <span className="text-tm-text-muted">{t('jobResultDate')}:</span> {job.resultDate}
                          </p>
                        </div>
                      </div>

                      <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-tm-border">
                        <div className="flex items-center gap-2 text-[11px]">
                          <a
                            href={job.applyUrl}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="text-tm-accent hover:underline flex items-center gap-1 font-semibold"
                          >
                            <span>Apply</span>
                            <ExternalLink className="w-3 h-3" />
                          </a>
                          <a
                            href={job.pdfUrl}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="text-tm-text-soft hover:text-tm-text hover:underline flex items-center gap-1 font-semibold"
                          >
                            <FileDown className="w-3 h-3" />
                            <span>PDF</span>
                          </a>
                        </div>

                        <div className="flex items-center gap-1.5">
                          <button
                            type="button"
                            onClick={() => handleUseOfficialJobInComposer(job)}
                            className="px-2.5 py-1 rounded-lg bg-tm-surface hover:bg-tm-surface-alt border border-tm-border text-[11px] font-semibold text-tm-text whitespace-nowrap"
                          >
                            {language === 'hi' ? 'फॉर्म में लोड करें' : 'Edit & Load'}
                          </button>
                          <button
                            type="button"
                            onClick={() => void handleDirectBroadcastOfficialJob(job)}
                            disabled={isBroadcasting}
                            className="px-2.5 py-1 rounded-lg bg-tm-accent hover:bg-tm-accent-hover text-tm-accent-fg text-[11px] font-bold flex items-center gap-1 whitespace-nowrap"
                          >
                            <Megaphone className="w-3 h-3" />
                            <span>{language === 'hi' ? 'प्रसारित करें' : 'Broadcast'}</span>
                          </button>
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}

          {/* List of Previously Sent / Seeded Notifications */}
          <div className="bg-tm-surface border border-tm-border rounded-2xl p-5 space-y-4">
            <h4 className="text-sm font-black text-tm-text flex items-center justify-between">
              <span>{language === 'hi' ? 'हालिया प्रसारित सूचनाएं' : 'Recent Broadcasts & Alerts'} ({notifications.length})</span>
            </h4>

            <div className="space-y-3">
              {notifications.map((notif) => (
                <div 
                  key={notif.id}
                  className="bg-tm-bg border border-tm-border rounded-xl p-4 flex items-start justify-between gap-3"
                >
                  <div className="flex items-start gap-3">
                    <div className="w-9 h-9 rounded-lg bg-tm-surface-alt border border-tm-border flex items-center justify-center text-tm-accent shrink-0 mt-0.5">
                      {notif.type === 'govt_job' ? <Briefcase className="w-5 h-5 text-tm-accent" /> :
                       notif.type === 'daily_reminder' ? <Flame className="w-5 h-5 text-amber-700 dark:text-amber-400" /> :
                       notif.type === 'new_mock_test' ? <BookOpen className="w-5 h-5 text-emerald-700 dark:text-emerald-400" /> :
                       <Bell className="w-5 h-5 text-tm-accent" />}
                    </div>

                    <div>
                      <div className="flex flex-wrap items-center gap-2 mb-1">
                        <span className="text-[10px] font-black uppercase px-1.5 py-0.5 rounded bg-tm-surface text-tm-accent border border-tm-border">
                          {notif.type}
                        </span>
                        {notif.organization && (
                          <span className="text-[11px] font-semibold text-tm-text-soft">
                            {notif.organization}
                          </span>
                        )}
                        <span className="text-[11px] text-tm-text-muted">
                          {new Date(notif.timestamp).toLocaleString()}
                        </span>
                      </div>

                      <h5 className="text-sm font-bold text-tm-text">
                        {notif.titleHi} <span className="text-tm-text-muted text-xs font-normal">/ {notif.titleEn}</span>
                      </h5>

                      <p className="text-xs text-tm-text-soft mt-1">
                        {notif.messageHi}
                      </p>
                      <p className="text-[11px] text-tm-text-muted italic">
                        {notif.messageEn}
                      </p>

                      {notif.type === 'govt_job' && (
                        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-x-4 gap-y-1 mt-2 text-[11px] text-tm-text-soft tabular-nums bg-tm-surface border border-tm-border/80 rounded-lg px-3 py-2">
                          {notif.postName && (
                            <p className="sm:col-span-2 lg:col-span-3 truncate">
                              <span className="text-tm-text-muted">{t('jobPostName')}:</span>{' '}
                              <span className="font-bold text-tm-text">{notif.postName}</span>
                            </p>
                          )}
                          {notif.vacancies && (
                            <p className="truncate">
                              <span className="text-tm-text-muted">{t('jobVacanciesCount')}:</span>{' '}
                              <span className="font-semibold text-tm-accent">{notif.vacancies}</span>
                            </p>
                          )}
                          {notif.notificationReleaseDate && (
                            <p className="truncate">
                              <span className="text-tm-text-muted">{t('jobReleaseDate')}:</span>{' '}
                              <span className="font-semibold text-tm-text">{notif.notificationReleaseDate}</span>
                            </p>
                          )}
                          {notif.applicationStartDate && (
                            <p className="truncate">
                              <span className="text-tm-text-muted">{t('jobAppStartDate')}:</span>{' '}
                              <span className="font-semibold text-tm-text">{notif.applicationStartDate}</span>
                            </p>
                          )}
                          {notif.lastDate && (
                            <p className="truncate">
                              <span className="text-tm-text-muted">{t('jobAppLastDate')}:</span>{' '}
                              <span className="font-semibold text-amber-700 dark:text-amber-400">{notif.lastDate}</span>
                            </p>
                          )}
                          {notif.examDate && (
                            <p className="truncate">
                              <span className="text-tm-text-muted">{t('jobExamDate')}:</span>{' '}
                              <span className="font-semibold text-tm-text">{notif.examDate}</span>
                            </p>
                          )}
                          {notif.resultDate && (
                            <p className="truncate">
                              <span className="text-tm-text-muted">{t('jobResultDate')}:</span>{' '}
                              <span className="font-semibold text-tm-text">{notif.resultDate}</span>
                            </p>
                          )}
                        </div>
                      )}

                      {notif.type === 'govt_job' && (notif.applyUrl || notif.pdfUrl) && (
                        <div className="flex flex-wrap items-center gap-3 mt-2 text-xs">
                          {notif.pdfUrl && (
                            <a
                              href={notif.pdfUrl}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="inline-flex items-center gap-1 font-semibold text-tm-text-soft hover:text-tm-accent"
                            >
                              <FileDown className="w-3.5 h-3.5 text-tm-accent" />
                              <span>{language === 'hi' ? 'नोटिफिकेशन PDF' : 'Official PDF'}</span>
                            </a>
                          )}
                          {notif.applyUrl && (
                            <a
                              href={notif.applyUrl}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="inline-flex items-center gap-1 font-bold text-tm-accent hover:underline"
                            >
                              <span>{language === 'hi' ? 'डायरेक्ट अप्लाई लिंक' : 'Direct Apply'}</span>
                              <ExternalLink className="w-3.5 h-3.5" />
                            </a>
                          )}
                        </div>
                      )}
                    </div>
                  </div>

                  {isAdmin && (
                    <button
                      onClick={() => handleDeleteNotification(notif.id)}
                      title="Delete notification"
                      className="p-1.5 text-tm-text-muted hover:text-red-500 rounded-lg hover:bg-tm-surface-alt transition-colors shrink-0"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  )}
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* ADD / EDIT QUESTION MODAL */}
      {editingQuestion && (
        <div className="fixed inset-0 z-50 bg-black/85 backdrop-blur-sm overflow-y-auto p-4 flex items-center justify-center">
          <div className="bg-tm-surface border-2 border-tm-accent rounded-3xl max-w-2xl w-full p-6 space-y-5 shadow-2xl relative my-auto animate-in zoom-in-95 max-h-[95vh] overflow-y-auto">
            
            <div className="flex items-center justify-between border-b border-tm-border pb-3">
              <h3 className="text-xl font-black text-tm-text">
                {isNewQuestion ? t('addNewQuestion') : t('editQuestion')}
              </h3>
              <button
                onClick={() => setEditingQuestion(null)}
                className="p-1.5 text-tm-text-muted hover:text-tm-text rounded-lg bg-tm-bg"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleSaveQuestion} className="space-y-4">
              
              <div className="grid grid-cols-1 sm:grid-cols-5 gap-3">
                <SelectDropdown
                  label="Exam"
                  value={(editingQuestion.exam as ExamType) || 'UPTET'}
                  compact
                  options={[
                    { value: 'UPTET', label: 'UPTET' },
                    { value: 'CTET', label: 'CTET' },
                    { value: 'SUPER_TET_PRT', label: 'Super TET PRT' },
                    { value: 'SUPER_TET_JUNIOR', label: 'Super TET Junior' },
                    { value: 'TGT', label: 'TGT' },
                    { value: 'PGT', label: 'PGT' },
                  ]}
                  onChange={(val) => setEditingQuestion({ ...editingQuestion, exam: val as ExamType })}
                />

                <div>
                  <label className="text-[11px] font-bold text-tm-text-muted block mb-1.5">Year</label>
                  <input
                    type="number"
                    value={editingQuestion.year}
                    onChange={(e) => setEditingQuestion({ ...editingQuestion, year: parseInt(e.target.value, 10) })}
                    className="w-full min-h-[38px] bg-tm-bg border border-tm-border text-tm-text px-3 py-1.5 rounded-xl text-xs font-bold"
                  />
                </div>

                <SelectDropdown
                  label="Paper"
                  value={(editingQuestion.paper as PaperType) || 'Paper 1'}
                  compact
                  options={[
                    { value: 'Paper 1', label: 'Paper 1' },
                    { value: 'Paper 2', label: 'Paper 2' },
                  ]}
                  onChange={(val) => setEditingQuestion({ ...editingQuestion, paper: val as PaperType })}
                />

                <SelectDropdown
                  label="Subject"
                  value={(editingQuestion.subject as SubjectCode) || 'cdp'}
                  searchable
                  compact
                  searchPlaceholder="Search subject..."
                  options={[
                    { value: 'cdp', label: 'CDP' },
                    { value: 'teaching_skills', label: 'Teaching & Life Skills' },
                    { value: 'gk_ca', label: 'GK & Current Affairs' },
                    { value: 'hindi', label: 'Hindi' },
                    { value: 'english', label: 'English' },
                    { value: 'maths', label: 'Maths' },
                    { value: 'reasoning', label: 'Reasoning' },
                    { value: 'computer_it', label: 'Computer / ICT' },
                    { value: 'evs', label: 'EVS' },
                    { value: 'science', label: 'Science' },
                    { value: 'social_science', label: 'Social Science' },
                    { value: 'sanskrit', label: 'Sanskrit' },
                  ]}
                  onChange={(val) => setEditingQuestion({ ...editingQuestion, subject: val as SubjectCode })}
                />

                <SelectDropdown
                  label="Difficulty"
                  value={(editingQuestion.difficulty as DifficultyLevel) || 'medium'}
                  compact
                  align="right"
                  options={[
                    { value: 'easy', label: 'Easy', dotClass: 'bg-emerald-500' },
                    { value: 'medium', label: 'Medium', dotClass: 'bg-amber-500' },
                    { value: 'hard', label: 'Hard', dotClass: 'bg-rose-500' },
                  ]}
                  onChange={(val) => setEditingQuestion({ ...editingQuestion, difficulty: val as DifficultyLevel })}
                />
              </div>

              {/* Hindi Question */}
              <div>
                <label className="text-xs font-bold text-tm-accent block mb-1">
                  Question in Hindi (प्रश्न हिंदी में) *
                </label>
                <textarea
                  rows={2}
                  required
                  value={editingQuestion.questionHi || ''}
                  onChange={(e) => setEditingQuestion({ ...editingQuestion, questionHi: e.target.value })}
                  placeholder="उदा: बच्चे का विकास किस से प्रभावित होता है?"
                  className="w-full bg-tm-bg border border-tm-border text-tm-text p-3 rounded-xl text-sm font-medium focus:border-tm-accent focus:outline-none"
                />
              </div>

              {/* English Question */}
              <div>
                <label className="text-xs font-bold text-tm-accent block mb-1">
                  Question in English (अंग्रेजी में) *
                </label>
                <textarea
                  rows={2}
                  required
                  value={editingQuestion.questionEn || ''}
                  onChange={(e) => setEditingQuestion({ ...editingQuestion, questionEn: e.target.value })}
                  placeholder="e.g. Child development is influenced by which factor?"
                  className="w-full bg-tm-bg border border-tm-border text-tm-text p-3 rounded-xl text-sm font-medium focus:border-tm-accent focus:outline-none"
                />
              </div>

              {/* 4 Options Hindi & English */}
              <div className="space-y-2.5">
                <label className="text-xs font-bold text-tm-text-soft block">
                  4 Options (Hindi + English) & Mark Correct
                </label>

                {[0, 1, 2, 3].map((optIdx) => {
                  const letters = ['A', 'B', 'C', 'D'];
                  return (
                    <div key={optIdx} className="bg-tm-bg p-3 rounded-xl border border-tm-border space-y-2">
                      <div className="flex items-center justify-between">
                        <span className="font-bold text-xs text-tm-accent">Option {letters[optIdx]}</span>
                        <label className="flex items-center gap-1.5 text-xs text-emerald-700 dark:text-emerald-400 font-bold cursor-pointer">
                          <input
                            type="radio"
                            name="correctOpt"
                            checked={editingQuestion.correctOptionIndex === optIdx}
                            onChange={() => setEditingQuestion({ ...editingQuestion, correctOptionIndex: optIdx })}
                            className="accent-emerald-500"
                          />
                          <span>Correct Answer</span>
                        </label>
                      </div>

                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                        <input
                          type="text"
                          placeholder={`Hindi Option ${letters[optIdx]}`}
                          value={editingQuestion.optionsHi?.[optIdx] || ''}
                          onChange={(e) => {
                            const newHi = [...(editingQuestion.optionsHi || ['', '', '', ''])];
                            newHi[optIdx] = e.target.value;
                            setEditingQuestion({ ...editingQuestion, optionsHi: newHi as any });
                          }}
                          className="w-full bg-tm-surface border border-tm-border text-tm-text px-3 py-2 rounded-lg text-xs"
                        />
                        <input
                          type="text"
                          placeholder={`English Option ${letters[optIdx]}`}
                          value={editingQuestion.optionsEn?.[optIdx] || ''}
                          onChange={(e) => {
                            const newEn = [...(editingQuestion.optionsEn || ['', '', '', ''])];
                            newEn[optIdx] = e.target.value;
                            setEditingQuestion({ ...editingQuestion, optionsEn: newEn as any });
                          }}
                          className="w-full bg-tm-surface border border-tm-border text-tm-text px-3 py-2 rounded-lg text-xs"
                        />
                      </div>
                    </div>
                  );
                })}
              </div>

              {/* Explanations */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="text-xs font-bold text-tm-text-soft block mb-1">
                    Explanation in Hindi (हिंदी व्याख्या)
                  </label>
                  <textarea
                    rows={2}
                    value={editingQuestion.explanationHi || ''}
                    onChange={(e) => setEditingQuestion({ ...editingQuestion, explanationHi: e.target.value })}
                    className="w-full bg-tm-bg border border-tm-border text-tm-text p-2.5 rounded-xl text-xs"
                  />
                </div>
                <div>
                  <label className="text-xs font-bold text-tm-text-soft block mb-1">
                    Explanation in English (अंग्रेजी व्याख्या)
                  </label>
                  <textarea
                    rows={2}
                    value={editingQuestion.explanationEn || ''}
                    onChange={(e) => setEditingQuestion({ ...editingQuestion, explanationEn: e.target.value })}
                    className="w-full bg-tm-bg border border-tm-border text-tm-text p-2.5 rounded-xl text-xs"
                  />
                </div>
              </div>

              <div className="flex justify-end gap-3 pt-3 border-t border-tm-border">
                <button
                  type="button"
                  onClick={() => setEditingQuestion(null)}
                  className="py-2.5 px-5 rounded-xl text-sm font-bold bg-tm-bg text-tm-text-soft hover:text-tm-text"
                >
                  {t('cancel')}
                </button>
                <button
                  type="submit"
                  className="py-2.5 px-6 rounded-xl text-sm font-black bg-tm-accent hover:bg-tm-accent-hover text-tm-accent-fg flex items-center gap-1.5 shadow-lg shadow-tm-accent/25"
                >
                  <Save className="w-4 h-4" />
                  <span>{t('saveQuestion')}</span>
                </button>
              </div>

            </form>

          </div>
        </div>
      )}

      {/* ADD NEW YEAR PAPER MODAL */}
      {showAddYearModal && (
        <div className="fixed inset-0 z-50 bg-black/85 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-tm-surface border-2 border-tm-accent rounded-2xl max-w-sm w-full p-6 space-y-4 shadow-2xl animate-in zoom-in-95">
            <h3 className="text-xl font-black text-tm-text">{t('addNewYear')}</h3>
            <p className="text-xs text-tm-text-soft">
              {language === 'hi' ? 'नया परीक्षा वर्ष दर्ज करें (जैसे 2027)' : 'Enter new exam year (e.g. 2027)'}
            </p>
            <input
              type="number"
              value={newYearInput}
              onChange={(e) => setNewYearInput(e.target.value)}
              className="w-full bg-tm-bg border border-tm-border text-tm-text p-3 rounded-xl text-lg font-bold text-center focus:border-tm-accent"
            />
            <div className="grid grid-cols-2 gap-3 pt-2">
              <button
                type="button"
                onClick={() => setShowAddYearModal(false)}
                className="py-2.5 rounded-xl text-sm font-bold bg-tm-surface-alt text-tm-text-soft"
              >
                {t('cancel')}
              </button>
              <button
                type="button"
                onClick={handleAddNewYear}
                className="py-2.5 rounded-xl text-sm font-black bg-tm-accent text-tm-accent-fg"
              >
                {language === 'hi' ? 'जोड़ें (Add)' : 'Add'}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* VIEW USER DETAILS & INSTALLED APP TELEMETRY MODAL */}
      {viewingUser && (
        <div
          className="fixed inset-0 z-50 bg-black/85 backdrop-blur-sm overflow-y-auto p-4 flex items-center justify-center"
          onClick={() => setViewingUser(null)}
        >
          <div
            className="bg-tm-surface border-2 border-tm-accent rounded-3xl max-w-2xl w-full p-6 space-y-5 shadow-2xl relative my-auto max-h-[92vh] overflow-y-auto"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-start justify-between border-b border-tm-border pb-4 gap-3">
              <div className="flex items-center gap-3.5">
                <CircularAvatar
                  src={viewingUser.photoUrl}
                  alt={viewingUser.fullName}
                  fallbackText={viewingUser.fullName}
                  size="lg"
                  ringTone="accent"
                />
                <div>
                  <div className="flex items-center gap-2 flex-wrap">
                    <h3 className="text-xl font-black text-tm-text">{viewingUser.fullName}</h3>
                    <span className={`text-[10px] font-black uppercase px-2 py-0.5 rounded ${
                      viewingUser.role === 'admin' ? 'bg-red-500/15 text-red-700 dark:text-red-300 border border-red-500/40' : 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 border border-emerald-500/40'
                    }`}>
                      {viewingUser.role}
                    </span>
                    <span className="text-[10px] font-black uppercase px-2 py-0.5 rounded bg-tm-accent/20 text-tm-accent border border-tm-accent/40">
                      {(viewingUser.plan || (viewingUser.role === 'admin' ? 'pro' : 'free')).toUpperCase()}
                    </span>
                  </div>
                  <p className="text-xs font-mono text-tm-text-muted mt-0.5">UID: {viewingUser.uid}</p>
                </div>
              </div>

              <button
                type="button"
                onClick={() => setViewingUser(null)}
                className="p-2 text-tm-text-muted hover:text-tm-text rounded-xl bg-tm-bg border border-tm-border"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {/* Candidate Personal & Academic Grid */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
              <div className="bg-tm-bg p-3.5 rounded-xl border border-tm-border space-y-2">
                <span className="text-[10px] font-black uppercase text-tm-accent tracking-wider block">
                  Candidate Information
                </span>
                {viewingUser.fatherName && (
                  <p className="text-tm-text-soft">
                    <span className="text-tm-text-muted">Father / Guardian:</span>{' '}
                    <span className="font-bold text-tm-text">{viewingUser.fatherName}</span>
                  </p>
                )}
                <p className="text-tm-text-soft flex items-center gap-2">
                  <Mail className="w-3.5 h-3.5 text-tm-text-muted shrink-0" />
                  <span className="break-all">{viewingUser.email}</span>
                </p>
                <p className="text-tm-text-soft flex items-center gap-2">
                  <Phone className="w-3.5 h-3.5 text-emerald-700 dark:text-emerald-400 shrink-0" />
                  <span className="font-mono font-bold text-tm-text">{viewingUser.mobile}</span>
                </p>
                <p className="text-tm-text-soft flex items-start gap-2">
                  <MapPin className="w-3.5 h-3.5 text-sky-700 dark:text-sky-400 shrink-0 mt-0.5" />
                  <span>
                    {[viewingUser.district, viewingUser.state].filter(Boolean).join(', ') || 'Uttar Pradesh'}
                    {viewingUser.pincode ? ` - ${viewingUser.pincode}` : ''} · {viewingUser.gender} · {viewingUser.category}
                  </span>
                </p>
                {viewingUser.address && (
                  <p className="text-tm-text-soft">
                    <span className="text-tm-text-muted">Address:</span> {viewingUser.address}
                  </p>
                )}
                <p className="text-tm-text-soft">
                  <span className="text-tm-text-muted">DOB:</span> {viewingUser.dob || 'N/A'} · <span className="text-tm-text-muted">Qual:</span> {viewingUser.qualification}
                  {viewingUser.qualificationStatus ? ` (${viewingUser.qualificationStatus}${viewingUser.passingYear ? ` · ${viewingUser.passingYear}` : ''})` : ''}
                </p>
                {viewingUser.institution && (
                  <p className="text-tm-text-soft">
                    <span className="text-tm-text-muted">Institution:</span> {viewingUser.institution}
                  </p>
                )}
                <p className="text-tm-text-soft">
                  <span className="text-tm-text-muted">Target Goal:</span>{' '}
                  <span className="font-bold text-tm-accent">{viewingUser.targetExam || 'UPTET'} ({viewingUser.targetPaper || 'Both'})</span>
                  {' · '}
                  <span>{viewingUser.studyMedium || 'Bilingual'}</span>
                </p>
                <p className="text-tm-text-soft">
                  <span className="text-tm-text-muted">2FA Security:</span>{' '}
                  <span className={viewingUser.twoFactorEnabled !== false ? 'text-emerald-700 dark:text-emerald-400 font-bold' : 'text-amber-700 dark:text-amber-400 font-bold'}>
                    {viewingUser.twoFactorEnabled !== false ? 'Enabled (Verified)' : 'Disabled'}
                  </span>
                </p>
              </div>

              {/* Installed App & Device Telemetry */}
              <div className="bg-tm-bg p-3.5 rounded-xl border border-sky-500/40 space-y-2">
                <span className="text-[10px] font-black uppercase text-sky-700 dark:text-sky-400 tracking-wider flex items-center gap-1.5">
                  <Cpu className="w-3.5 h-3.5" />
                  Installed App & Device Telemetry
                </span>
                <p className="text-tm-text-soft">
                  <span className="text-tm-text-muted">Device Name:</span>{' '}
                  <span className="font-bold text-tm-text">{viewingUser.deviceName || 'Web / Android Device'}</span>
                </p>
                <p className="text-tm-text-soft">
                  <span className="text-tm-text-muted">Installed App:</span>{' '}
                  <span className="font-bold text-sky-700 dark:text-sky-300">{viewingUser.installedApp || `TET MASTER (${APP_PACKAGE_ID})`}</span>
                </p>
                <p className="text-tm-text-soft">
                  <span className="text-tm-text-muted">App Version:</span>{' '}
                  <span className="font-mono text-tm-accent font-bold">{viewingUser.appVersion || APP_VERSION}</span>
                  {' · '}
                  <span className="text-tm-text-muted">Platform:</span> {viewingUser.platform || 'Web / Android'}
                </p>
                <p className="text-tm-text-soft flex items-center gap-1.5">
                  <Calendar className="w-3.5 h-3.5 text-tm-text-muted" />
                  <span className="text-tm-text-muted">Installation Date:</span>{' '}
                  <span className="text-tm-text font-semibold">{formatDateTime(viewingUser.installationDate || viewingUser.createdAt)}</span>
                </p>
                <p className="text-tm-text-soft flex items-center gap-1.5">
                  <Clock className="w-3.5 h-3.5 text-emerald-700 dark:text-emerald-400" />
                  <span className="text-tm-text-muted">Last Login:</span>{' '}
                  <span className="text-emerald-700 dark:text-emerald-300 font-bold">{formatDateTime(viewingUser.lastLoginAt || viewingUser.updatedAt || viewingUser.createdAt)}</span>
                </p>
                <p className="text-tm-text-soft">
                  <span className="text-tm-text-muted">Total Authenticated Logins:</span>{' '}
                  <span className="font-bold text-tm-accent">{viewingUser.loginCount ?? 1}</span>
                </p>
              </div>
            </div>

            {/* Recent Website Visit Sessions for this User */}
            {(() => {
              const userSessions = (analyticsSummary?.recentVisitors || []).filter(
                (s) => s.userId === viewingUser.uid
              );
              return (
                <div className="bg-tm-bg p-4 rounded-xl border border-tm-border space-y-2">
                  <div className="flex items-center justify-between text-xs">
                    <span className="font-black text-tm-text uppercase tracking-wider flex items-center gap-1.5">
                      <Activity className="w-4 h-4 text-emerald-500" />
                      {language === 'hi' ? 'वेबसाइट विज़िट इतिहास' : 'Website Visit History'} ({userSessions.length})
                    </span>
                    <span className="text-tm-text-muted text-[11px]">
                      {userSessions.reduce((acc, s) => acc + (s.pageViews || 0), 0)}{' '}
                      {language === 'hi' ? 'पेज व्यू' : 'page views'}
                    </span>
                  </div>
                  {userSessions.length === 0 ? (
                    <p className="text-xs text-tm-text-muted">
                      {language === 'hi'
                        ? 'इस यूज़र के कोई हालिया विज़िट सत्र दर्ज नहीं हैं।'
                        : 'No recent website visit sessions recorded for this user yet.'}
                    </p>
                  ) : (
                    <div className="space-y-1.5 max-h-32 overflow-y-auto">
                      {userSessions.slice(0, 5).map((sess) => (
                        <div
                          key={sess.sessionId}
                          className="flex flex-wrap items-center justify-between gap-2 text-xs bg-tm-surface px-3 py-2 rounded-lg border border-tm-border"
                        >
                          <div className="flex items-center gap-2 min-w-0">
                            <span
                              className={`w-2 h-2 rounded-full shrink-0 ${
                                sess.isLive ? 'bg-emerald-500' : 'bg-slate-400'
                              }`}
                            />
                            <span className="font-semibold text-tm-text truncate">
                              {sess.viewsVisited.map((v) => formatViewDisplayName(v, language)).join(' → ')}
                            </span>
                          </div>
                          <span className="text-[11px] text-tm-text-muted font-mono shrink-0">
                            {sess.pageViews} views · {formatDateTime(sess.lastSeenAt)}
                          </span>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              );
            })()}

            {/* Candidate Score Cards Summary */}
            {(() => {
              const userCards = scoreCards.filter(sc => sc.userId === viewingUser.uid);
              const avgPct = userCards.length > 0
                ? Math.round(userCards.reduce((acc, c) => acc + c.percentage, 0) / userCards.length)
                : 0;
              return (
                <div className="bg-tm-bg p-4 rounded-xl border border-tm-border space-y-2">
                  <div className="flex items-center justify-between text-xs">
                    <span className="font-black text-tm-text uppercase tracking-wider flex items-center gap-1.5">
                      <Award className="w-4 h-4 text-tm-accent" />
                      Mock Test Activity ({userCards.length} Tests)
                    </span>
                    <span className="text-tm-accent font-bold">Avg Score: {avgPct}%</span>
                  </div>
                  {userCards.length === 0 ? (
                    <p className="text-xs text-tm-text-muted">No mock tests submitted by this candidate yet.</p>
                  ) : (
                    <div className="space-y-1.5 max-h-36 overflow-y-auto">
                      {userCards.slice(0, 5).map(sc => (
                        <div key={sc.id} className="flex items-center justify-between gap-2 text-xs bg-tm-surface px-3 py-2 rounded-lg border border-tm-border">
                          <span className="text-tm-text font-semibold truncate">
                            {sc.exam} {sc.year} ({sc.paper}) · <span className={sc.result === 'QUALIFIED' ? 'text-emerald-700 dark:text-emerald-400' : 'text-red-700 dark:text-red-400'}>{sc.result}</span>
                          </span>
                          <div className="flex items-center gap-2 shrink-0">
                            <span className="font-mono text-tm-accent font-bold">{sc.marks}/{sc.totalQuestions} ({sc.percentage}%)</span>
                            {isAdmin && (
                              <button
                                type="button"
                                onClick={() => handleDeleteScoreCard(sc)}
                                title={language === 'hi' ? 'परिणाम हटाएं' : 'Delete result'}
                                className="p-1 rounded bg-red-500/12 hover:bg-red-500/20 text-red-700 dark:text-red-300 border border-red-500/35"
                              >
                                <Trash2 className="w-3 h-3" />
                              </button>
                            )}
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              );
            })()}

            <div className="flex flex-wrap items-center justify-end gap-2 pt-2 border-t border-tm-border">
              {isAdmin && (
                <>
                  <button
                    type="button"
                    onClick={() => {
                      const target = viewingUser;
                      setViewingUser(null);
                      openPasswordManager(target);
                    }}
                    className="px-4 py-2 rounded-xl text-xs font-black bg-tm-surface-alt hover:bg-tm-border text-amber-700 dark:text-amber-400 border border-amber-500/40 flex items-center gap-1.5"
                  >
                    <KeyRound className="w-3.5 h-3.5" />
                    <span>{language === 'hi' ? 'पासवर्ड प्रबंधन' : 'Manage Password'}</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      const target = viewingUser;
                      setViewingUser(null);
                      setEditingUser({ ...target });
                    }}
                    className="px-4 py-2 rounded-xl text-xs font-black bg-tm-accent hover:bg-tm-accent-hover text-tm-accent-fg flex items-center gap-1.5"
                  >
                    <Edit3 className="w-3.5 h-3.5" />
                    <span>Edit User Details</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => handleRequestDeleteUser(viewingUser)}
                    className="px-4 py-2 rounded-xl text-xs font-bold bg-red-500/12 hover:bg-red-500/20 text-red-700 dark:text-red-300 border border-red-500/40 flex items-center gap-1.5"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                    <span>Delete User</span>
                  </button>
                </>
              )}
              <button
                type="button"
                onClick={() => setViewingUser(null)}
                className="px-4 py-2 rounded-xl text-xs font-bold bg-tm-surface-alt text-tm-text-soft hover:text-tm-text"
              >
                Close
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ADMIN EDIT USER & DEVICE TELEMETRY MODAL */}
      {editingUser && (
        <div
          className="fixed inset-0 z-50 bg-black/85 backdrop-blur-sm overflow-y-auto p-4 flex items-center justify-center"
          onClick={() => setEditingUser(null)}
        >
          <div
            className="bg-tm-surface border-2 border-tm-accent rounded-3xl max-w-2xl w-full p-6 space-y-4 shadow-2xl relative my-auto max-h-[92vh] overflow-y-auto"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between border-b border-tm-border pb-3">
              <div>
                <h3 className="text-xl font-black text-tm-text">
                  {language === 'hi' ? 'यूज़र विवरण संपादित करें' : 'Edit User & Device Telemetry'}
                </h3>
                <p className="text-xs font-mono text-tm-text-muted">UID: {editingUser.uid}</p>
              </div>
              <button
                type="button"
                onClick={() => setEditingUser(null)}
                className="p-2 text-tm-text-muted hover:text-tm-text rounded-xl bg-tm-bg"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleSaveEditedUser} className="space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="text-xs font-bold text-tm-text-soft block mb-1">Full Name *</label>
                  <input
                    type="text"
                    required
                    value={editingUser.fullName}
                    onChange={(e) => setEditingUser({ ...editingUser, fullName: e.target.value })}
                    className="w-full bg-tm-bg border border-tm-border text-tm-text px-3 py-2 rounded-xl text-xs"
                  />
                </div>
                <div>
                  <label className="text-xs font-bold text-tm-text-soft block mb-1">Father / Guardian Name</label>
                  <input
                    type="text"
                    value={editingUser.fatherName || ''}
                    onChange={(e) => setEditingUser({ ...editingUser, fatherName: e.target.value })}
                    className="w-full bg-tm-bg border border-tm-border text-tm-text px-3 py-2 rounded-xl text-xs"
                  />
                </div>
                <div>
                  <label className="text-xs font-bold text-tm-text-soft block mb-1">Email Address *</label>
                  <input
                    type="email"
                    required
                    value={editingUser.email}
                    onChange={(e) => setEditingUser({ ...editingUser, email: e.target.value })}
                    className="w-full bg-tm-bg border border-tm-border text-tm-text px-3 py-2 rounded-xl text-xs"
                  />
                </div>
                <div>
                  <label className="text-xs font-bold text-tm-text-soft block mb-1">Mobile Number *</label>
                  <input
                    type="text"
                    required
                    value={editingUser.mobile}
                    onChange={(e) => setEditingUser({ ...editingUser, mobile: e.target.value })}
                    className="w-full bg-tm-bg border border-tm-border text-tm-text px-3 py-2 rounded-xl text-xs font-mono"
                  />
                </div>
                <div>
                  <label className="text-xs font-bold text-tm-text-soft block mb-1">Date of Birth</label>
                  <input
                    type="date"
                    value={editingUser.dob || ''}
                    onChange={(e) => setEditingUser({ ...editingUser, dob: e.target.value })}
                    className="w-full bg-tm-bg border border-tm-border text-tm-text px-3 py-2 rounded-xl text-xs"
                  />
                </div>
                <div>
                  <label className="text-xs font-bold text-tm-text-soft block mb-1">State / UT</label>
                  <input
                    type="text"
                    value={editingUser.state || ''}
                    onChange={(e) => setEditingUser({ ...editingUser, state: e.target.value })}
                    placeholder="Uttar Pradesh"
                    className="w-full bg-tm-bg border border-tm-border text-tm-text px-3 py-2 rounded-xl text-xs"
                  />
                </div>
                <div>
                  <label className="text-xs font-bold text-tm-text-soft block mb-1">District / City</label>
                  <input
                    type="text"
                    value={editingUser.district || ''}
                    onChange={(e) => setEditingUser({ ...editingUser, district: e.target.value })}
                    className="w-full bg-tm-bg border border-tm-border text-tm-text px-3 py-2 rounded-xl text-xs"
                  />
                </div>
                <div>
                  <label className="text-xs font-bold text-tm-text-soft block mb-1">PIN Code</label>
                  <input
                    type="text"
                    maxLength={6}
                    value={editingUser.pincode || ''}
                    onChange={(e) => setEditingUser({ ...editingUser, pincode: e.target.value.replace(/[^\d]/g, '').slice(0, 6) })}
                    className="w-full bg-tm-bg border border-tm-border text-tm-text px-3 py-2 rounded-xl text-xs font-mono"
                  />
                </div>
                <div className="sm:col-span-2">
                  <label className="text-xs font-bold text-tm-text-soft block mb-1">Correspondence Address</label>
                  <input
                    type="text"
                    value={editingUser.address || ''}
                    onChange={(e) => setEditingUser({ ...editingUser, address: e.target.value })}
                    className="w-full bg-tm-bg border border-tm-border text-tm-text px-3 py-2 rounded-xl text-xs"
                  />
                </div>
                <SelectDropdown
                  label="Qualification"
                  value={editingUser.qualification}
                  compact
                  options={[
                    { value: 'B.Ed', label: 'B.Ed' },
                    { value: 'D.El.Ed', label: 'D.El.Ed' },
                    { value: 'B.T.C', label: 'B.T.C' },
                    { value: 'Other', label: 'Other' },
                  ]}
                  onChange={(val) => setEditingUser({ ...editingUser, qualification: val as Qualification })}
                />
                <SelectDropdown
                  label="Target Exam"
                  value={editingUser.targetExam || 'UPTET'}
                  compact
                  options={[
                    { value: 'UPTET', label: 'UPTET' },
                    { value: 'CTET', label: 'CTET' },
                    { value: 'SUPER_TET_PRT', label: 'Super TET PRT' },
                    { value: 'SUPER_TET_JUNIOR', label: 'Super TET Junior' },
                    { value: 'TGT', label: 'UP TGT' },
                    { value: 'PGT', label: 'UP PGT' },
                  ]}
                  onChange={(val) => setEditingUser({ ...editingUser, targetExam: val as ExamType })}
                />
                <SelectDropdown
                  label="Target Paper"
                  value={editingUser.targetPaper || 'Both'}
                  compact
                  options={[
                    { value: 'Both', label: 'Both Papers' },
                    { value: 'Paper 1', label: 'Paper 1' },
                    { value: 'Paper 2', label: 'Paper 2' },
                  ]}
                  onChange={(val) => setEditingUser({ ...editingUser, targetPaper: val as 'Paper 1' | 'Paper 2' | 'Both' })}
                />
                <SelectDropdown
                  label="Study Medium"
                  value={editingUser.studyMedium || 'Bilingual'}
                  compact
                  options={[
                    { value: 'Bilingual', label: 'Bilingual' },
                    { value: 'Hindi', label: 'Hindi' },
                    { value: 'English', label: 'English' },
                  ]}
                  onChange={(val) => setEditingUser({ ...editingUser, studyMedium: val as 'Hindi' | 'English' | 'Bilingual' })}
                />
                <SelectDropdown
                  label="Gender"
                  value={editingUser.gender}
                  compact
                  options={[
                    { value: 'Male', label: 'Male' },
                    { value: 'Female', label: 'Female' },
                    { value: 'Other', label: 'Other' },
                  ]}
                  onChange={(val) => setEditingUser({ ...editingUser, gender: val as Gender })}
                />
                <SelectDropdown
                  label="Category"
                  value={editingUser.category}
                  compact
                  options={[
                    { value: 'General', label: 'General' },
                    { value: 'OBC', label: 'OBC' },
                    { value: 'SC', label: 'SC' },
                    { value: 'ST', label: 'ST' },
                  ]}
                  onChange={(val) => setEditingUser({ ...editingUser, category: val as Category })}
                />
                <SelectDropdown
                  label="Account Role"
                  value={editingUser.role}
                  compact
                  options={[
                    { value: 'candidate', label: 'Candidate', dotClass: 'bg-emerald-500' },
                    { value: 'admin', label: 'Admin', dotClass: 'bg-red-500' },
                  ]}
                  onChange={(val) => setEditingUser({ ...editingUser, role: val as 'candidate' | 'admin' })}
                />
                <SelectDropdown
                  label="Membership Plan"
                  value={editingUser.plan || 'free'}
                  compact
                  options={[
                    { value: 'free', label: 'Free', dotClass: 'bg-slate-400' },
                    { value: 'pro', label: 'PRO Unlimited', dotClass: 'bg-tm-accent' },
                  ]}
                  onChange={(val) => setEditingUser({ ...editingUser, plan: val as MembershipPlan })}
                />
              </div>

              {/* Device & Installed App Section */}
              <div className="bg-tm-bg border border-tm-border rounded-2xl p-4 space-y-3">
                <span className="text-xs font-black text-sky-700 dark:text-sky-400 uppercase tracking-wider flex items-center gap-1.5">
                  <Smartphone className="w-4 h-4" />
                  Installed App & Device Details
                </span>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="text-[11px] font-bold text-tm-text-muted block mb-1">Device Name</label>
                    <input
                      type="text"
                      value={editingUser.deviceName || ''}
                      placeholder="e.g. Android 14 · Mobile"
                      onChange={(e) => setEditingUser({ ...editingUser, deviceName: e.target.value })}
                      className="w-full bg-tm-surface border border-tm-border text-tm-text px-3 py-2 rounded-xl text-xs"
                    />
                  </div>
                  <div>
                    <label className="text-[11px] font-bold text-tm-text-muted block mb-1">Installed App</label>
                    <input
                      type="text"
                      value={editingUser.installedApp || ''}
                      placeholder={`TET MASTER APK (${APP_PACKAGE_ID})`}
                      onChange={(e) => setEditingUser({ ...editingUser, installedApp: e.target.value })}
                      className="w-full bg-tm-surface border border-tm-border text-tm-text px-3 py-2 rounded-xl text-xs"
                    />
                  </div>
                  <div>
                    <label className="text-[11px] font-bold text-tm-text-muted block mb-1">App Version</label>
                    <input
                      type="text"
                      value={editingUser.appVersion || ''}
                      placeholder={APP_VERSION}
                      onChange={(e) => setEditingUser({ ...editingUser, appVersion: e.target.value })}
                      className="w-full bg-tm-surface border border-tm-border text-tm-text px-3 py-2 rounded-xl text-xs font-mono"
                    />
                  </div>
                  <div>
                    <label className="text-[11px] font-bold text-tm-text-muted block mb-1">Platform</label>
                    <input
                      type="text"
                      value={editingUser.platform || ''}
                      placeholder="Android APK / Web PWA"
                      onChange={(e) => setEditingUser({ ...editingUser, platform: e.target.value })}
                      className="w-full bg-tm-surface border border-tm-border text-tm-text px-3 py-2 rounded-xl text-xs"
                    />
                  </div>
                </div>
              </div>

              <div className="flex items-center gap-2 bg-tm-bg p-3 rounded-xl border border-tm-border">
                <input
                  type="checkbox"
                  id="editUser2fa"
                  checked={editingUser.twoFactorEnabled !== false}
                  onChange={(e) => setEditingUser({ ...editingUser, twoFactorEnabled: e.target.checked })}
                  className="w-4 h-4 accent-tm-accent"
                />
                <label htmlFor="editUser2fa" className="text-xs font-bold text-tm-text cursor-pointer">
                  2-Factor Authentication (2FA) Enabled
                </label>
              </div>

              <div className="flex justify-end gap-2 pt-2 border-t border-tm-border">
                <button
                  type="button"
                  onClick={() => setEditingUser(null)}
                  className="px-4 py-2 rounded-xl text-xs font-bold bg-tm-bg text-tm-text-soft"
                >
                  {t('cancel')}
                </button>
                <button
                  type="submit"
                  disabled={isSavingUser}
                  className="px-5 py-2 rounded-xl text-xs font-black bg-tm-accent hover:bg-tm-accent-hover text-tm-accent-fg flex items-center gap-1.5"
                >
                  <Save className="w-4 h-4" />
                  <span>{isSavingUser ? 'Saving...' : 'Save Changes'}</span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* ADMIN PASSWORD MANAGEMENT MODAL (CHANGE, UPDATE, RESET, DELETE/REMOVE) */}
      {passwordUser && (
        <div
          className="fixed inset-0 z-50 bg-black/85 backdrop-blur-sm overflow-y-auto p-4 flex items-center justify-center"
          onClick={() => setPasswordUser(null)}
        >
          <div
            className="bg-tm-surface border-2 border-tm-accent rounded-3xl max-w-lg w-full p-6 space-y-5 shadow-2xl relative my-auto max-h-[92vh] overflow-y-auto"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-start justify-between gap-3 border-b border-tm-border pb-3">
              <div className="flex items-center gap-3">
                <div className="w-11 h-11 rounded-2xl bg-tm-accent/15 text-tm-accent flex items-center justify-center shrink-0">
                  <KeyRound className="w-5 h-5" />
                </div>
                <div>
                  <h3 className="text-lg font-black text-tm-text">
                    {language === 'hi' ? 'यूज़र पासवर्ड प्रबंधन' : 'User Password Management'}
                  </h3>
                  <p className="text-xs text-tm-text-soft font-semibold">
                    {passwordUser.fullName} · <span className="font-mono">{passwordUser.email}</span>
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setPasswordUser(null)}
                className="p-2 text-tm-text-muted hover:text-tm-text rounded-xl bg-tm-bg border border-tm-border"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {/* Current Credential Status */}
            {(() => {
              const state = getEffectivePasswordState(passwordUser);
              return (
                <div className="bg-tm-bg border border-tm-border rounded-xl p-3.5 flex items-center justify-between gap-2 text-xs">
                  <div>
                    <span className="text-tm-text-muted block font-semibold">
                      {language === 'hi' ? 'वर्तमान पासवर्ड स्थिति' : 'Current Password Status'}
                    </span>
                    <span className={`font-black text-sm ${
                      state === 'removed'
                        ? 'text-red-500'
                        : state === 'reset_required'
                        ? 'text-amber-400'
                        : state === 'active'
                        ? 'text-emerald-400'
                        : 'text-tm-text-soft'
                    }`}>
                      {state === 'removed'
                        ? (language === 'hi' ? 'पासवर्ड हटाया गया (केवल OTP लॉगिन)' : 'Password Removed (OTP Login Only)')
                        : state === 'reset_required'
                        ? (language === 'hi' ? 'अस्थायी रीसेट पासवर्ड सक्रिय' : 'Temporary Reset Password Active')
                        : state === 'active'
                        ? (language === 'hi' ? 'सक्रिय पासवर्ड सेट है' : 'Active Password Configured')
                        : (language === 'hi' ? 'स्थानीय पासवर्ड नहीं मिला' : 'Unset / OTP Only')}
                    </span>
                  </div>
                  {passwordUser.passwordUpdatedAt && (
                    <span className="text-[11px] text-tm-text-muted text-right">
                      {formatDateTime(passwordUser.passwordUpdatedAt)}
                    </span>
                  )}
                </div>
              );
            })()}

            {/* Change / Update Password Form */}
            <form onSubmit={handleAdminChangePassword} className="space-y-3 bg-tm-bg border border-tm-border rounded-2xl p-4">
              <label className="text-xs font-black text-tm-accent uppercase tracking-wider block">
                {language === 'hi' ? '1. नया पासवर्ड बदलें / अपडेट करें' : '1. Change / Update User Password'}
              </label>
              <div className="relative">
                <input
                  type={showNewPassword ? 'text' : 'password'}
                  required
                  minLength={6}
                  value={newPasswordInput}
                  onChange={(e) => setNewPasswordInput(e.target.value)}
                  placeholder={language === 'hi' ? 'नया पासवर्ड लिखें (कम से कम 6 अक्षर)' : 'Enter new password (min 6 chars)'}
                  className="w-full bg-tm-surface border border-tm-border focus:border-tm-accent focus:outline-none text-tm-text pl-3.5 pr-10 py-2.5 rounded-xl text-sm font-mono"
                />
                <button
                  type="button"
                  onClick={() => setShowNewPassword((v) => !v)}
                  aria-label={showNewPassword ? 'Hide password' : 'Show password'}
                  className="absolute right-2.5 top-1/2 -translate-y-1/2 text-tm-text-muted hover:text-tm-text p-1"
                >
                  {showNewPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                </button>
              </div>
              <button
                type="submit"
                disabled={isUpdatingPassword}
                className="w-full py-2.5 px-4 rounded-xl bg-tm-accent hover:bg-tm-accent-hover disabled:opacity-60 text-tm-accent-fg font-black text-xs sm:text-sm flex items-center justify-center gap-2 transition-all"
              >
                <Save className="w-4 h-4" />
                <span>{language === 'hi' ? 'पासवर्ड बदलें और सहेजें' : 'Change / Update Password'}</span>
              </button>
            </form>

            {/* Reset Password Options */}
            <div className="bg-tm-bg border border-tm-border rounded-2xl p-4 space-y-3">
              <span className="text-xs font-black text-tm-text uppercase tracking-wider block">
                {language === 'hi' ? '2. पासवर्ड रीसेट विकल्प' : '2. Reset User Password'}
              </span>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                <button
                  type="button"
                  disabled={isUpdatingPassword}
                  onClick={handleAdminResetTempPassword}
                  className="py-2.5 px-3 rounded-xl bg-tm-surface hover:bg-tm-surface-alt border border-tm-accent/40 text-tm-accent font-black text-xs flex items-center justify-center gap-1.5"
                >
                  <RefreshCw className="w-3.5 h-3.5" />
                  <span>{language === 'hi' ? 'नया टेम्प पासवर्ड बनाएं' : 'Generate & Reset Temp'}</span>
                </button>

                <button
                  type="button"
                  onClick={handleAdminSendResetOtp}
                  className="py-2.5 px-3 rounded-xl bg-tm-surface hover:bg-tm-surface-alt border border-tm-border text-tm-text-soft hover:text-tm-text font-bold text-xs flex items-center justify-center gap-1.5"
                >
                  <Send className="w-3.5 h-3.5 text-tm-accent" />
                  <span>{language === 'hi' ? 'रीसेट OTP भेजें' : 'Dispatch Reset OTP'}</span>
                </button>
              </div>

              {generatedTempPassword && (
                <div className="bg-emerald-500/12 border border-emerald-500/45 rounded-xl p-3 flex items-center justify-between gap-2 text-xs">
                  <div>
                    <span className="text-emerald-700 dark:text-emerald-300 font-bold block">
                      {language === 'hi' ? 'नया रीसेट पासवर्ड:' : 'New Temporary Password:'}
                    </span>
                    <span className="font-mono text-base font-black text-tm-text select-all">
                      {generatedTempPassword}
                    </span>
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      navigator.clipboard?.writeText(generatedTempPassword).catch(() => {});
                      showNotification(language === 'hi' ? 'पासवर्ड कॉपी किया गया!' : 'Password copied to clipboard!');
                    }}
                    className="px-3 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white font-black text-xs flex items-center gap-1"
                  >
                    <Copy className="w-3.5 h-3.5" />
                    <span>Copy</span>
                  </button>
                </div>
              )}

              {generatedResetOtp && (
                <div className="bg-tm-surface border border-tm-accent/40 rounded-xl p-3 flex items-center justify-between gap-2 text-xs">
                  <div>
                    <span className="text-tm-text-soft font-bold block">
                      {language === 'hi' ? 'सक्रिय रीसेट OTP (5 मिनट):' : 'Active Reset OTP (5 min):'}
                    </span>
                    <span className="font-mono text-base font-black text-tm-accent tracking-widest">
                      {generatedResetOtp}
                    </span>
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      navigator.clipboard?.writeText(generatedResetOtp).catch(() => {});
                      showNotification(language === 'hi' ? 'OTP कॉपी किया गया!' : 'OTP copied!');
                    }}
                    className="px-3 py-1.5 rounded-lg bg-tm-accent text-tm-accent-fg font-black text-xs flex items-center gap-1"
                  >
                    <Copy className="w-3.5 h-3.5" />
                    <span>Copy</span>
                  </button>
                </div>
              )}
            </div>

            {/* Delete / Remove Password */}
            <div className="bg-red-500/10 border border-red-500/35 rounded-2xl p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div className="text-xs space-y-0.5">
                <span className="font-black text-red-700 dark:text-red-400 block">
                  {language === 'hi' ? '3. पासवर्ड हटाएं (Delete / Remove)' : '3. Delete / Remove User Password'}
                </span>
                <p className="text-tm-text-muted">
                  {language === 'hi'
                    ? 'पासवर्ड लॉगिन अक्षम करें; अभ्यर्थी को OTP या रीसेट का उपयोग करना होगा।'
                    : 'Clears stored password so user must sign in with OTP or reset password.'}
                </p>
              </div>
              <button
                type="button"
                disabled={
                  isUpdatingPassword ||
                  currentUser?.uid === passwordUser.uid ||
                  isAdminIdentifier(passwordUser.email) ||
                  isAdminIdentifier(passwordUser.mobile)
                }
                onClick={() => handleAdminRemovePassword(passwordUser)}
                className="px-4 py-2 rounded-xl bg-red-600 hover:bg-red-500 disabled:opacity-40 disabled:cursor-not-allowed text-white font-black text-xs flex items-center justify-center gap-1.5 whitespace-nowrap shrink-0"
              >
                <Trash2 className="w-3.5 h-3.5" />
                <span>{language === 'hi' ? 'पासवर्ड हटाएं' : 'Remove Password'}</span>
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ADD / EDIT FRONT-END YOUTUBE VIDEO LINK MODAL */}
      {editingYtLink && (
        <div
          className="fixed inset-0 z-50 bg-black/80 backdrop-blur-sm p-4 flex items-center justify-center overflow-y-auto"
          onClick={() => setEditingYtLink(null)}
        >
          <form
            onSubmit={handleSaveYtLinkForm}
            onClick={(e) => e.stopPropagation()}
            className="bg-tm-surface border-2 border-tm-accent rounded-3xl max-w-lg w-full p-6 space-y-4 shadow-2xl my-auto max-h-[92vh] overflow-y-auto"
          >
            <div className="flex items-center justify-between border-b border-tm-border pb-3">
              <div className="flex items-center gap-2">
                <Youtube className="w-5 h-5 text-[#FF0000]" />
                <h3 className="text-lg font-black text-tm-text">
                  {isNewYtLink
                    ? language === 'hi'
                      ? 'नया YouTube वीडियो लिंक जोड़ें'
                      : 'Add Front-End YouTube Video Link'
                    : language === 'hi'
                      ? 'YouTube वीडियो लिंक एडिट करें'
                      : 'Edit Front-End YouTube Video Link'}
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setEditingYtLink(null)}
                className="p-1.5 rounded-lg bg-tm-bg border border-tm-border text-tm-text-muted hover:text-tm-text"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {(() => {
              const previewId = extractYouTubeVideoIdClient(editingYtLink.youtubeUrl);
              if (!previewId) return null;
              const verifiedThumb =
                ytOEmbedMeta?.thumbnailUrl || `https://i.ytimg.com/vi/${previewId}/hqdefault.jpg`;
              const officialTitle = ytOEmbedMeta?.title || '';
              return (
                <div className="bg-tm-bg border border-tm-border rounded-2xl p-3.5 space-y-3">
                  {/* Auto-Play Verification Controls Header */}
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex items-center gap-2 text-xs">
                      <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 font-bold">
                        {isFetchingYtMeta ? (
                          <Loader2 className="w-3 h-3 animate-spin" />
                        ) : (
                          <CheckCircle className="w-3 h-3" />
                        )}
                        <span>
                          {isFetchingYtMeta
                            ? language === 'hi'
                              ? 'YouTube से सत्यापित हो रहा है...'
                              : 'Verifying YouTube title & thumbnail...'
                            : ytOEmbedMeta?.verified
                              ? language === 'hi'
                                ? 'YouTube वीडियो सत्यापित'
                                : 'Verified on YouTube'
                              : language === 'hi'
                                ? 'वीडियो ID पहचाना गया'
                                : 'YouTube Video Detected'}
                        </span>
                      </span>
                      <span className="font-mono text-[11px] text-tm-text-muted">ID: {previewId}</span>
                    </div>

                    <div className="flex items-center gap-2">
                      <label className="inline-flex items-center gap-1.5 text-[11px] font-bold text-tm-text cursor-pointer select-none px-2 py-1 rounded-lg bg-tm-surface border border-tm-border">
                        <input
                          type="checkbox"
                          checked={ytAutoPlayPreview}
                          onChange={(e) => setYtAutoPlayPreview(e.target.checked)}
                          className="w-3.5 h-3.5 accent-[#FF0000]"
                        />
                        <span>{language === 'hi' ? 'ऑटो-प्ले प्रीव्यू' : 'Auto-Play Preview'}</span>
                      </label>

                      {ytAutoPlayPreview && (
                        <>
                          <button
                            type="button"
                            onClick={() => setYtPreviewMuted((m) => !m)}
                            title={ytPreviewMuted ? 'Unmute preview' : 'Mute preview'}
                            className="p-1.5 rounded-lg bg-tm-surface border border-tm-border text-tm-text-soft hover:text-tm-text"
                          >
                            {ytPreviewMuted ? (
                              <VolumeX className="w-3.5 h-3.5" />
                            ) : (
                              <Volume2 className="w-3.5 h-3.5 text-tm-accent" />
                            )}
                          </button>
                          <button
                            type="button"
                            onClick={() => setYtPreviewReplayKey((k) => k + 1)}
                            title={language === 'hi' ? 'प्रीव्यू फिर चलाएं' : 'Replay Auto-Play Preview'}
                            className="p-1.5 rounded-lg bg-tm-surface border border-tm-border text-tm-text-soft hover:text-tm-text"
                          >
                            <RefreshCw className="w-3.5 h-3.5" />
                          </button>
                        </>
                      )}
                    </div>
                  </div>

                  {/* Embedded Auto-Play YouTube Video Player */}
                  {ytAutoPlayPreview && (
                    <div className="w-full aspect-video rounded-xl overflow-hidden bg-black border border-tm-border shadow-inner">
                      <iframe
                        key={`${previewId}-${ytPreviewMuted ? 'muted' : 'audio'}-${ytPreviewReplayKey}`}
                        src={`https://www.youtube-nocookie.com/embed/${encodeURIComponent(
                          previewId
                        )}?autoplay=1&mute=${ytPreviewMuted ? 1 : 0}&rel=0&modestbranding=1&playsinline=1`}
                        title={officialTitle || editingYtLink.title || 'YouTube Auto-Play Verification Preview'}
                        className="w-full h-full"
                        allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share"
                        allowFullScreen
                      />
                    </div>
                  )}

                  {/* Verified Thumbnail & Title Comparison Card */}
                  <div className="flex items-start gap-3 bg-tm-surface border border-tm-border rounded-xl p-2.5">
                    <img
                      src={verifiedThumb}
                      alt="YouTube thumbnail preview"
                      className="w-28 h-16 rounded-lg object-cover border border-tm-border shrink-0"
                    />
                    <div className="text-xs min-w-0 flex-1 space-y-1">
                      <div className="flex flex-wrap items-center justify-between gap-1.5">
                        <span className="text-[10px] font-extrabold uppercase tracking-wider text-tm-text-muted">
                          {language === 'hi' ? 'सत्यापित थंबनेल और शीर्षक' : 'Verified Thumbnail & Title'}
                        </span>
                        {officialTitle && editingYtLink.title.trim() !== officialTitle.slice(0, 100) && (
                          <button
                            type="button"
                            onClick={() =>
                              setEditingYtLink((prev) =>
                                prev ? { ...prev, title: officialTitle.slice(0, 100) } : prev
                              )
                            }
                            className="text-[10px] font-extrabold text-tm-accent hover:underline inline-flex items-center gap-1"
                          >
                            <Sparkles className="w-3 h-3" />
                            <span>{language === 'hi' ? 'आधिकारिक शीर्षक भरें' : 'Use Official Title'}</span>
                          </button>
                        )}
                      </div>
                      <p className="font-bold text-tm-text line-clamp-2">
                        {officialTitle ||
                          editingYtLink.title ||
                          (language === 'hi'
                            ? 'वीडियो शीर्षक ऊपर दर्ज करें या ऑटो-प्रीव्यू से जांचें।'
                            : 'Enter display title below or verify video in player above.')}
                      </p>
                      {ytOEmbedMeta?.authorName && (
                        <p className="text-[11px] text-tm-text-muted truncate">
                          Channel: <span className="font-semibold text-tm-text-soft">{ytOEmbedMeta.authorName}</span>
                        </p>
                      )}
                    </div>
                  </div>
                </div>
              );
            })()}

            <div className="space-y-3">
              <div>
                <label className="text-xs font-bold text-tm-text-muted block mb-1">
                  {language === 'hi' ? 'YouTube वीडियो URL या ID *' : 'YouTube Video URL or ID *'}
                </label>
                <input
                  type="text"
                  required
                  value={editingYtLink.youtubeUrl}
                  onChange={(e) => setEditingYtLink({ ...editingYtLink, youtubeUrl: e.target.value })}
                  placeholder="https://www.youtube.com/watch?v=... or https://youtu.be/..."
                  className="w-full bg-tm-bg border border-tm-border rounded-xl px-3.5 py-2 text-xs font-mono text-tm-text"
                />
              </div>

              <div>
                <label className="text-xs font-bold text-tm-text-muted block mb-1">
                  {language === 'hi' ? 'फ़्रंट-एंड पर दिखने वाला शीर्षक *' : 'Display Title on Front End *'}
                </label>
                <input
                  type="text"
                  required
                  maxLength={100}
                  value={editingYtLink.title}
                  onChange={(e) => setEditingYtLink({ ...editingYtLink, title: e.target.value })}
                  placeholder="UPTET & CTET 2026: Important CDP Revision | TET MASTER"
                  className="w-full bg-tm-bg border border-tm-border rounded-xl px-3.5 py-2 text-sm font-bold text-tm-text"
                />
              </div>

              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
                <div>
                  <label className="text-[11px] font-bold text-tm-text-muted block mb-1">Topic</label>
                  <select
                    value={editingYtLink.topic}
                    onChange={(e) => setEditingYtLink({ ...editingYtLink, topic: e.target.value })}
                    className="w-full bg-tm-bg border border-tm-border rounded-xl px-2.5 py-2 text-xs font-bold text-tm-text"
                  >
                    <option value="UPTET">UPTET</option>
                    <option value="CTET">CTET</option>
                    <option value="SUPER_TET">Super TET</option>
                    <option value="TGT_PGT">TGT / PGT</option>
                    <option value="GOVT_JOBS">Govt Jobs</option>
                  </select>
                </div>

                <div>
                  <label className="text-[11px] font-bold text-tm-text-muted block mb-1">Language</label>
                  <select
                    value={editingYtLink.language}
                    onChange={(e) =>
                      setEditingYtLink({ ...editingYtLink, language: e.target.value as 'hi' | 'en' })
                    }
                    className="w-full bg-tm-bg border border-tm-border rounded-xl px-2.5 py-2 text-xs font-bold text-tm-text"
                  >
                    <option value="hi">Hindi</option>
                    <option value="en">English</option>
                  </select>
                </div>

                <div>
                  <label className="text-[11px] font-bold text-tm-text-muted block mb-1">Format</label>
                  <select
                    value={editingYtLink.aspectRatio}
                    onChange={(e) =>
                      setEditingYtLink({
                        ...editingYtLink,
                        aspectRatio: e.target.value as YouTubeAspectRatio,
                      })
                    }
                    className="w-full bg-tm-bg border border-tm-border rounded-xl px-2.5 py-2 text-xs font-bold text-tm-text"
                  >
                    <option value="16:9">16:9 Video</option>
                    <option value="9:16">9:16 Shorts</option>
                  </select>
                </div>

                <div>
                  <label className="text-[11px] font-bold text-tm-text-muted block mb-1">Front End</label>
                  <select
                    value={editingYtLink.privacyStatus}
                    onChange={(e) =>
                      setEditingYtLink({
                        ...editingYtLink,
                        privacyStatus: e.target.value as YouTubePrivacyStatus,
                      })
                    }
                    className="w-full bg-tm-bg border border-tm-border rounded-xl px-2.5 py-2 text-xs font-bold text-tm-text"
                  >
                    <option value="public">Public (Show)</option>
                    <option value="unlisted">Unlisted (Hide)</option>
                    <option value="private">Private (Hide)</option>
                  </select>
                </div>
              </div>

              <div>
                <label className="text-xs font-bold text-tm-text-muted block mb-1">
                  {language === 'hi' ? 'विवरण (वैकल्पिक)' : 'Description (Optional)'}
                </label>
                <textarea
                  rows={3}
                  value={editingYtLink.description}
                  onChange={(e) => setEditingYtLink({ ...editingYtLink, description: e.target.value })}
                  placeholder="Optional summary or SEO description..."
                  className="w-full bg-tm-bg border border-tm-border rounded-xl px-3.5 py-2 text-xs text-tm-text"
                />
              </div>
            </div>

            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setEditingYtLink(null)}
                className="px-4 py-2 rounded-xl bg-tm-bg border border-tm-border text-xs font-bold text-tm-text-soft"
              >
                {t('cancel')}
              </button>
              <button
                type="submit"
                disabled={savingYtLink}
                className="px-5 py-2 rounded-xl bg-[#FF0000] hover:bg-red-500 text-white font-black text-xs inline-flex items-center gap-1.5 disabled:opacity-60"
              >
                <Save className="w-3.5 h-3.5" />
                <span>
                  {savingYtLink
                    ? language === 'hi'
                      ? 'सहेजा जा रहा है...'
                      : 'Saving...'
                    : isNewYtLink
                      ? language === 'hi'
                        ? 'लिंक जोड़ें और दिखाएं'
                        : 'Save & Add Link'
                      : language === 'hi'
                        ? 'बदलाव सहेजें'
                        : 'Update Link'}
                </span>
              </button>
            </div>
          </form>
        </div>
      )}

      {/* STANDALONE AUTO-PLAY YOUTUBE VIDEO VERIFICATION MODAL */}
      {ytPreviewModalVideo && (() => {
        const modalVidId = extractYouTubeVideoIdClient(
          ytPreviewModalVideo.youtubeUrl || ytPreviewModalVideo.youtubeVideoId || ''
        );
        if (!modalVidId) return null;
        return (
          <div
            className="fixed inset-0 z-50 bg-black/85 backdrop-blur-sm p-4 flex items-center justify-center"
            onClick={() => setYtPreviewModalVideo(null)}
          >
            <div
              onClick={(e) => e.stopPropagation()}
              className="bg-tm-surface border-2 border-tm-accent rounded-3xl max-w-2xl w-full p-5 space-y-4 shadow-2xl"
            >
              <div className="flex items-center justify-between gap-3 border-b border-tm-border pb-3">
                <div className="min-w-0">
                  <div className="flex items-center gap-2 text-[11px] font-bold text-emerald-600 dark:text-emerald-400">
                    <Play className="w-3.5 h-3.5" />
                    <span>{language === 'hi' ? 'ऑटो-प्ले वीडियो सत्यापन प्रीव्यू' : 'Auto-Play Verification Preview'}</span>
                  </div>
                  <h3 className="text-base sm:text-lg font-black text-tm-text truncate">
                    {ytPreviewModalVideo.title}
                  </h3>
                </div>
                <div className="flex items-center gap-2 shrink-0">
                  <button
                    type="button"
                    onClick={() => setYtPreviewMuted((m) => !m)}
                    className="p-2 rounded-xl bg-tm-bg border border-tm-border text-tm-text-soft hover:text-tm-text"
                    title={ytPreviewMuted ? 'Unmute' : 'Mute'}
                  >
                    {ytPreviewMuted ? <VolumeX className="w-4 h-4" /> : <Volume2 className="w-4 h-4 text-tm-accent" />}
                  </button>
                  <button
                    type="button"
                    onClick={() => setYtPreviewModalVideo(null)}
                    className="p-2 rounded-xl bg-tm-bg border border-tm-border text-tm-text-muted hover:text-tm-text"
                  >
                    <X className="w-4 h-4" />
                  </button>
                </div>
              </div>

              <div className="w-full aspect-video rounded-2xl overflow-hidden bg-black border border-tm-border">
                <iframe
                  key={`modal-preview-${modalVidId}-${ytPreviewMuted ? 'muted' : 'audio'}`}
                  src={`https://www.youtube-nocookie.com/embed/${encodeURIComponent(
                    modalVidId
                  )}?autoplay=1&mute=${ytPreviewMuted ? 1 : 0}&rel=0&modestbranding=1&playsinline=1`}
                  title={ytPreviewModalVideo.title || 'YouTube Video Auto-Play Preview'}
                  className="w-full h-full"
                  allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share"
                  allowFullScreen
                />
              </div>

              <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                <a
                  href={`https://www.youtube.com/watch?v=${modalVidId}`}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="font-mono text-[#FF0000] hover:underline inline-flex items-center gap-1"
                >
                  <span>https://www.youtube.com/watch?v={modalVidId}</span>
                  <ExternalLink className="w-3.5 h-3.5" />
                </a>
                <button
                  type="button"
                  onClick={() => setYtPreviewModalVideo(null)}
                  className="px-4 py-2 rounded-xl bg-tm-bg border border-tm-border font-bold text-tm-text-soft hover:text-tm-text"
                >
                  {language === 'hi' ? 'बंद करें' : 'Close Preview'}
                </button>
              </div>
            </div>
          </div>
        );
      })()}

      {/* IN-APP CONFIRMATION DIALOG (Replaces window.confirm) */}
      {confirmModal && (
        <div
          className="fixed inset-0 z-[60] bg-black/85 backdrop-blur-sm flex items-center justify-center p-4"
          onClick={() => setConfirmModal(null)}
        >
          <div
            className="bg-tm-surface border-2 border-red-500 rounded-2xl max-w-sm w-full p-6 space-y-4 shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center gap-2.5 text-red-600 dark:text-red-400">
              <AlertTriangle className="w-6 h-6 shrink-0" />
              <h3 className="text-lg font-black text-tm-text">{confirmModal.title}</h3>
            </div>
            <p className="text-xs sm:text-sm text-tm-text-soft leading-relaxed">
              {confirmModal.message}
            </p>
            <div className="grid grid-cols-2 gap-3 pt-2">
              <button
                type="button"
                onClick={() => setConfirmModal(null)}
                className="py-2.5 rounded-xl text-xs font-bold bg-tm-surface-alt text-tm-text-soft hover:bg-tm-border"
              >
                {t('cancel')}
              </button>
              <button
                type="button"
                onClick={async () => {
                  const action = confirmModal.onConfirm;
                  setConfirmModal(null);
                  await action();
                }}
                className="py-2.5 rounded-xl text-xs font-black bg-red-600 hover:bg-red-500 text-white"
              >
                {confirmModal.confirmLabel || (language === 'hi' ? 'पुष्टि करें (Confirm)' : 'Confirm Delete')}
              </button>
            </div>
          </div>
        </div>
      )}

    </div>
  );
};

export type Language = 'hi' | 'en';

export type FontSize = 'normal' | 'large' | 'xl';

export type ExamType =
  | 'UPTET'
  | 'CTET'
  | 'SUPER_TET_PRT'
  | 'SUPER_TET_JUNIOR'
  | 'TGT'
  | 'PGT';

export type PaperType = 'Paper 1' | 'Paper 2';

export type DifficultyLevel = 'easy' | 'medium' | 'hard';

export type SubjectCode =
  | 'cdp'
  | 'hindi'
  | 'english'
  | 'maths'
  | 'evs'
  | 'science'
  | 'social_science'
  | 'sanskrit'
  | 'gk_ca'
  | 'reasoning'
  | 'computer_it'
  | 'teaching_skills';

export type Category = 'General' | 'OBC' | 'SC' | 'ST';

export type Qualification = 'B.Ed' | 'D.El.Ed' | 'B.T.C' | 'Other';

export type Gender = 'Male' | 'Female' | 'Other';

export type MembershipPlan = 'free' | 'pro';

export interface PaymentRecord {
  id: string;
  userId: string;
  userEmail: string;
  userName: string;
  plan: MembershipPlan;
  planId?: string;
  amount: number;
  paymentMethod: 'upi' | 'card_bank';
  transactionId: string; // UPI UTR or Bank/Card reference
  upiId?: string;
  bankAccount?: string;
  ifsc?: string;
  bankName?: string;
  branch?: string;
  status: 'authenticated' | 'pending' | 'failed';
  verifiedAt: string;
  createdAt: string;
}

export interface PaymentPlanConfig {
  id: string;
  amount: number;
  originalAmount: number;
  titleHi: string;
  titleEn: string;
  durationHi: string;
  durationEn: string;
  badge?: string;
  enabled?: boolean;
}

export interface PaymentSettingsConfig {
  id: 'default';
  merchantName: string;
  upiId: string;
  accountHolderName: string;
  bankAccount: string;
  ifsc: string;
  bankName: string;
  branch: string;
  supportEmail: string;
  enableUpi: boolean;
  enableBankTransfer: boolean;
  plans: PaymentPlanConfig[];
  updatedAt: string;
  updatedBy?: string;
}

export interface ContactPreferences {
  emailUpdates: boolean;
  smsAlerts: boolean;
  whatsappAlerts: boolean;
  pushNotifications: boolean;
  preferredChannel: 'email' | 'sms' | 'whatsapp';
}

export interface UserProfile {
  uid: string;
  fullName: string;
  fatherName?: string;
  email: string;
  mobile: string;
  dob: string;
  gender: Gender;
  category: Category;
  state?: string;
  district: string;
  pincode?: string;
  address?: string;
  qualification: Qualification;
  qualificationStatus?: 'Passed' | 'Appearing';
  passingYear?: string;
  institution?: string;
  targetExam?: ExamType;
  targetPaper?: 'Paper 1' | 'Paper 2' | 'Both';
  studyMedium?: 'Hindi' | 'English' | 'Bilingual';
  photoUrl: string;
  role: 'candidate' | 'admin';
  plan?: MembershipPlan;
  planId?: string;
  planTitle?: string;
  planAssignedAt?: string;
  twoFactorEnabled?: boolean;
  contactPreferences?: ContactPreferences;
  deviceName?: string;
  installedApp?: string;
  appVersion?: string;
  platform?: string;
  installationDate?: string;
  lastLoginAt?: string;
  loginCount?: number;
  passwordStatus?: 'active' | 'reset_required' | 'removed';
  passwordUpdatedAt?: string;
  passwordUpdatedBy?: string;
  createdAt: string;
  updatedAt?: string;
}

export interface Question {
  id: string;
  exam: ExamType;
  year: number; // 2017 .. 2026
  paper: PaperType;
  subject: SubjectCode;
  questionHi: string;
  questionEn: string;
  optionsHi: [string, string, string, string];
  optionsEn: [string, string, string, string];
  correctOptionIndex: number; // 0, 1, 2, 3
  explanationHi: string;
  explanationEn: string;
  difficulty?: DifficultyLevel;
  createdBy?: string;
  createdAt?: string;
}

export interface SubjectScoreBreakdown {
  subject: SubjectCode;
  total: number;
  attempted: number;
  correct: number;
  wrong: number;
  accuracy: number;
}

export interface ScoreCard {
  id: string;
  userId: string;
  candidateName: string;
  photoUrl?: string;
  exam: ExamType;
  year: number;
  paper: PaperType;
  subjectTitle: string;
  totalQuestions: number;
  attempted: number;
  correct: number;
  wrong: number;
  skipped: number;
  marks: number;
  percentage: number;
  result: 'QUALIFIED' | 'NOT_QUALIFIED';
  certificateId: string;
  completedAt: string;
  answers: Record<number, number>; // questionIndex -> chosenOptionIndex
  questionIds: string[];
  subjectBreakdown?: SubjectScoreBreakdown[];
}

export interface ExamFilter {
  exam: ExamType;
  year: number;
  paper: PaperType;
  subject?: SubjectCode | 'all';
  difficulty?: DifficultyLevel | 'all';
}

export type NotificationType =
  | 'daily_reminder'
  | 'new_mock_test'
  | 'exam_alert'
  | 'streak_alert'
  | 'govt_job'
  | 'ticket_update';

export type JobScopeType = 'Central Govt' | 'State Govt';
export type JobUpdateType = 'application' | 'result' | 'admit_card' | 'other_vacancy';

export interface AppNotification {
  id: string;
  titleHi: string;
  titleEn: string;
  messageHi: string;
  messageEn: string;
  type: NotificationType;
  targetAudience?: 'all' | 'candidates' | 'pro';
  targetUserId?: string;
  targetEmail?: string;
  ticketId?: string;
  ticketNumber?: string;
  ticketStatus?: TicketStatus;
  resources?: TicketResourceLink[];
  timestamp: string;
  actionUrl?: string;
  createdBy?: string;
  read?: boolean;
  organization?: string;
  postName?: string;
  state?: string;
  jobScope?: JobScopeType;
  updateType?: JobUpdateType;
  applyUrl?: string;
  pdfUrl?: string;
  notificationReleaseDate?: string;
  applicationStartDate?: string;
  lastDate?: string;
  lastDateIso?: string;
  examDate?: string;
  resultDate?: string;
  vacancies?: string;
  portalSource?: string;
  qualification?: string;
  applicationFee?: string;
  ageLimit?: string;
}

export type OfficialJobCategory = 'Teaching & TET' | 'Central Govt' | 'State PSC / UP' | 'Police & Defence';

export type JobNotificationCategoryTag =
  | 'New Notification'
  | 'Upcoming'
  | 'Last Date Near'
  | 'Admit Card'
  | 'Result';

export type JobLifecycleStage = 'upcoming' | 'active' | 'archive';

export interface GovtJobNotification {
  id: string;
  job_title: string;
  title_hi?: string;
  department: string;
  organization: string;
  notification_date: string; // ISO YYYY-MM-DD
  start_date: string; // ISO YYYY-MM-DD
  last_date: string; // ISO YYYY-MM-DD
  total_posts: string;
  qualification: string;
  age_limit: string;
  application_fee: string;
  job_location: string; // State or All India
  notification_pdf_url: string;
  apply_link: string;
  source_website: string;
  category: JobNotificationCategoryTag;
  update_type?: JobUpdateType;
  is_active: boolean;
  is_approved: boolean;
  is_manual?: boolean;
  lifecycle: JobLifecycleStage;
  is_new_badge: boolean; // notification_date < 7 days ago
  is_upcoming_badge: boolean; // start_date > today
  is_closing_soon_badge: boolean; // 0 <= last_date - today < 7 days
  days_until_start?: number;
  days_until_last_date?: number;
  summary_hi?: string;
  summary_en?: string;
  created_at: string;
  updated_at: string;
}

export interface JobFetchLog {
  id: string;
  source: string;
  fetched_at: string;
  new_items_count: number;
  duplicates_skipped?: number;
  status: 'success' | 'partial' | 'failed';
  trigger_type?: 'cron' | 'manual' | 'boot';
  duration_ms?: number;
  message?: string;
}

export interface GovtJobPortalSettings {
  approveBeforePublish: boolean;
  cronIntervalHours: number;
  lastCronRunAt?: string;
  nextCronRunAt?: string;
  cacheBackend?: 'redis' | 'memory';
  cacheTtlSeconds?: number;
}

export interface GovtJobNotificationsResponse {
  notifications: GovtJobNotification[];
  newNotifications: GovtJobNotification[];
  counts: {
    all: number;
    upcoming: number;
    active: number;
    archive: number;
    pending: number;
    newBadgeCount: number;
    closingSoonCount: number;
  };
  filters: {
    departments: string[];
    qualifications: string[];
    states: string[];
  };
  settings: GovtJobPortalSettings;
  fetchLogs?: JobFetchLog[];
  fetchedAt: string;
  fromCache: boolean;
  cacheBackend: 'redis' | 'memory';
  todayIso: string;
}

export interface UserJobAlertPreference {
  userId: string;
  email?: string;
  qualification: string;
  department: string;
  state: string;
  pushEnabled: boolean;
  emailEnabled: boolean;
  updatedAt: string;
}

export interface OfficialJobUpdate {
  id: string;
  titleHi: string;
  titleEn: string;
  organization: string;
  postName: string;
  state: string;
  jobScope: JobScopeType;
  updateType: JobUpdateType;
  portalName: string;
  portalUrl: string;
  category: OfficialJobCategory;
  vacancies: string;
  qualification: string;
  applicationFee?: string;
  ageLimit?: string;
  selectionProcess?: string;
  statusDetailHi?: string;
  statusDetailEn?: string;
  notificationReleaseDate: string; // ISO YYYY-MM-DD for deterministic sorting
  notificationReleaseDateLabel: string;
  applicationStartDate: string;
  lastDate: string;
  lastDateIso?: string; // ISO YYYY-MM-DD when a fixed closing date applies
  examDate: string;
  resultDate: string;
  publishedAt: string;
  applyUrl: string;
  pdfUrl: string;
  isDirectPdf: boolean;
  isLiveFetched: boolean;
  isAdminBroadcast?: boolean;
  summaryHi: string;
  summaryEn: string;
}

export interface OfficialJobsFeedResponse {
  jobs: OfficialJobUpdate[];
  portals: Array<{
    id: string;
    name: string;
    shortName: string;
    url: string;
    applyUrl: string;
    state: string;
    jobScope: JobScopeType;
    category: OfficialJobCategory;
    liveReachable: boolean;
    liveCount: number;
  }>;
  states: string[];
  updateTypeCounts?: {
    all: number;
    application: number;
    result: number;
    admit_card: number;
    other_vacancy: number;
  };
  fetchedAt: string;
  fromCache: boolean;
  livePortalCount: number;
}

export interface BookmarkedQuestion {
  id: string;
  userId: string;
  questionId: string;
  exam: ExamType;
  year: number;
  paper: PaperType;
  subject: SubjectCode;
  difficulty?: DifficultyLevel;
  questionHi: string;
  questionEn: string;
  optionsHi: [string, string, string, string];
  optionsEn: [string, string, string, string];
  correctOptionIndex: number;
  explanationHi: string;
  explanationEn: string;
  bookmarkedAt: string;
}

export interface MistakeRecord extends BookmarkedQuestion {
  selectedOptionIndex?: number;
  wrongCount: number;
  lastMissedAt: string;
}

export interface VisitorSeriesPoint {
  key: string;
  label: string;
  fullLabel: string;
  visits: number;
  uniqueVisitors: number;
  loggedInUsers: number;
  registrations: number;
  quizzes: number;
}

export interface RecentVisitorSession {
  sessionId: string;
  visitorId: string;
  isAuthenticated: boolean;
  userId?: string;
  userName?: string;
  userEmail?: string;
  userMobile?: string;
  userRole?: string;
  userPlan?: string;
  currentView: string;
  viewsVisited: string[];
  pageViews: number;
  deviceName: string;
  platform: string;
  appVersion: string;
  utmSource?: string;
  utmMedium?: string;
  utmCampaign?: string;
  startedAt: string;
  lastSeenAt: string;
  isLive: boolean;
}

export interface WebsiteAnalyticsSummary {
  generatedAt: string;
  isAdminView: boolean;
  today: {
    dateKey: string;
    totalVisits: number;
    uniqueVisitors: number;
    loggedInVisitors: number;
    guestVisitors: number;
    newUsers: number;
    quizzesCompleted: number;
  };
  weekly: {
    totalVisits: number;
    uniqueVisitors: number;
    loggedInVisitors: number;
    avgDailyVisits: number;
    newUsers: number;
    quizzesCompleted: number;
    growthPct: number | null;
  };
  monthly: {
    monthKey: string;
    monthLabel: string;
    monthVisits: number;
    monthUniqueVisitors: number;
    last30DaysVisits: number;
    last30DaysUniqueVisitors: number;
    loggedInVisitors: number;
    newUsers: number;
    quizzesCompleted: number;
    growthPct: number | null;
  };
  yearly: {
    yearKey: string;
    totalVisits: number;
    uniqueVisitors: number;
    newUsers: number;
    quizzesCompleted: number;
  };
  allTime: {
    totalVisits: number;
    totalUniqueVisitors: number;
    totalRegisteredUsers: number;
    proUsers: number;
    freeUsers: number;
    adminUsers: number;
    totalScoreCards: number;
    totalPayments: number;
    activeSessionsLive: number;
    activeUsersToday: number;
    activeUsers7d: number;
    activeUsers30d: number;
  };
  dailySeries: VisitorSeriesPoint[];
  weeklySeries: VisitorSeriesPoint[];
  monthlySeries: VisitorSeriesPoint[];
  yearlySeries: VisitorSeriesPoint[];
  platformBreakdown: Array<{ name: string; count: number; pct: number }>;
  sourceBreakdown?: Array<{ source: string; count: number; pct: number }>;
  topViews: Array<{ view: string; count: number; pct: number }>;
  districtBreakdown: Array<{ district: string; count: number }>;
  recentVisitors: RecentVisitorSession[];
}

export type LeaderboardPeriod = 'weekly' | 'monthly';
export type LeaderboardExamFilter = 'ALL' | ExamType;

export interface LeaderboardEntry {
  id: string;
  userId: string;
  displayName: string;
  photoUrl?: string;
  district?: string;
  qualification?: Qualification;
  periodType: LeaderboardPeriod;
  periodKey: string;
  exam: LeaderboardExamFilter;
  totalMarks: number;
  totalQuestions: number;
  testsCompleted: number;
  qualifiedCount: number;
  bestPercentage: number;
  avgPercentage: number;
  scorePoints: number;
  updatedAt: string;
  rank?: number;
}

export interface LeaderboardResponse {
  ok: boolean;
  periodType: LeaderboardPeriod;
  periodKey: string;
  periodLabelHi: string;
  periodLabelEn: string;
  exam: LeaderboardExamFilter;
  totalParticipants: number;
  entries: LeaderboardEntry[];
  currentUserEntry?: LeaderboardEntry | null;
  currentUserRank?: number | null;
  generatedAt: string;
}

export type TicketStatus = 'open' | 'in_progress' | 'waiting_user' | 'resolved' | 'closed';
export type TicketPriority = 'low' | 'medium' | 'high' | 'urgent';
export type TicketCategory =
  | 'exam_doubt'
  | 'payment_pro'
  | 'technical_bug'
  | 'account_otp'
  | 'feedback'
  | 'other';

export type TicketResourceType = 'pdf' | 'article' | 'video' | 'portal' | 'other';

export interface TicketResourceLink {
  id: string;
  title: string;
  url: string;
  type?: TicketResourceType;
}

export interface TicketNotificationDispatch {
  autoTriggered: boolean;
  emailAttempted: boolean;
  emailSent: boolean;
  emailProvider: 'resend' | 'smtp' | 'none';
  emailTarget?: string;
  emailNote?: string;
  pushDispatched: boolean;
  pushNotificationId?: string;
  statusFrom: TicketStatus;
  statusTo: TicketStatus;
  dispatchedAt: string;
}

export type TicketClassificationStatus = 'classified' | 'unavailable' | 'failed';

export interface TicketAiClassification {
  category: TicketCategory;
  categoryLabel: string;
  priority: TicketPriority;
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

export interface TicketReply {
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
  resources?: TicketResourceLink[];
  notificationDispatch?: TicketNotificationDispatch;
  createdAt: string;
}

export type TicketAttachmentKind = 'screenshot' | 'payment_confirmation' | 'other';

export interface TicketAttachment {
  id: string;
  name: string;
  kind: TicketAttachmentKind;
  mimeType: string;
  dataUrl: string;
  sizeBytes?: number;
  createdAt: string;
}

export type TicketPaymentVerificationStatus = 'pending_verification' | 'verified' | 'rejected';

export interface TicketPaymentVerification {
  status: TicketPaymentVerificationStatus;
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

export interface SupportTicket {
  id: string;
  ticketNumber: string;
  userId: string;
  requesterName: string;
  requesterEmail: string;
  requesterMobile?: string;
  subject: string;
  description: string;
  category: TicketCategory;
  priority: TicketPriority;
  userSelectedCategory?: TicketCategory;
  userSelectedPriority?: TicketPriority;
  aiClassification?: TicketAiClassification;
  aiClassificationStatus?: TicketClassificationStatus;
  aiClassificationError?: string;
  attachments?: TicketAttachment[];
  paymentVerification?: TicketPaymentVerification;
  status: TicketStatus;
  source: 'ticket_portal' | 'contact_form';
  relatedExam?: string;
  assignedToUid?: string;
  assignedToName?: string;
  assignedToEmail?: string;
  resolutionSummary?: string;
  officialAnswer?: string;
  officialResources?: TicketResourceLink[];
  lastNotificationStatus?: TicketNotificationDispatch;
  replies: TicketReply[];
  createdAt: string;
  updatedAt: string;
  resolvedAt?: string;
  lastRepliedBy?: string;
  lastRepliedAt?: string;
}

export interface AuthorizedTicketStaff {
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

export interface TicketActorPermissions {
  authenticated: boolean;
  isAdmin: boolean;
  isAuthorizedPerson: boolean;
  canAccessTickets: boolean;
  canEditTickets: boolean;
  canAnswerTickets: boolean;
  canManageStaff: boolean;
  staffProfile?: AuthorizedTicketStaff | null;
}

export type YouTubeVideoStatus = 'published' | 'scheduled' | 'draft_ready' | 'failed';
export type YouTubePrivacyStatus = 'public' | 'unlisted' | 'private';
export type YouTubeAspectRatio = '16:9' | '9:16';
export type YouTubeVisualStyle = 'cartoon-teacher' | 'sketchbook' | 'diagram-pro';

export interface YouTubeTopicTemplate {
  id: string;
  topic: string;
  titleTemplate: string;
  prompt: string;
  language?: 'hi' | 'en';
}

export interface YouTubeVideoRecord {
  id: string;
  youtubeVideoId?: string;
  youtubeUrl?: string;
  shortUrl?: string;
  channelId?: string;
  channelTitle?: string;
  title: string;
  description: string;
  tags: string[];
  topic: string;
  prompt: string;
  language: 'hi' | 'en';
  aspectRatio: YouTubeAspectRatio;
  durationSec: number;
  visualStyle: YouTubeVisualStyle;
  status: YouTubeVideoStatus;
  privacyStatus: YouTubePrivacyStatus;
  isExampleVideo?: boolean;
  isAutoDaily?: boolean;
  scheduleDateKey?: string;
  slotIndex?: number;
  displayOrder?: number;
  scheduledSlotLabel?: string;
  thumbnailUrl?: string;
  viewCount?: number;
  likeCount?: number;
  errorMessage?: string;
  notes?: string;
  publishedAt?: string;
  createdAt: string;
  updatedAt: string;
  createdBy?: string;
}

export interface YouTubeAutomationSchedule {
  enabled: boolean;
  videosPerDay: 2 | 3;
  rotationMode?: 'same_topic_3_styles' | 'rotate_topics';
  slotTimesIst: string[];
  defaultLanguage: 'hi' | 'en' | 'alternating';
  defaultAspectRatio: YouTubeAspectRatio;
  defaultPrivacyStatus: YouTubePrivacyStatus;
  defaultVisualStyle: YouTubeVisualStyle;
  durationSec: number;
  topicPool: YouTubeTopicTemplate[];
  lastGeneratedDateKey?: string;
  lastAutoRunAt?: string;
  updatedAt: string;
  updatedBy?: string;
}



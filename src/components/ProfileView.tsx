import React, { useEffect, useState } from 'react';
import {
  User,
  Mail,
  Phone,
  Award,
  CheckCircle,
  TrendingUp,
  BookOpen,
  LogOut,
  Sparkles,
  Crown,
  ArrowRight,
  AlertTriangle,
  RefreshCw,
  Bookmark,
  Zap,
  MoreHorizontal,
  Shield,
  Trash2,
  Loader2,
  Edit3,
  Calendar,
  MapPin,
  GraduationCap,
  Smartphone,
  Clock,
  X,
  Camera,
  ShieldCheck,
  UserCheck,
  Bell,
  MessageSquare,
  Link2,
} from 'lucide-react';
import {
  ResponsiveContainer,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  Tooltip,
  CartesianGrid,
  Cell
} from 'recharts';
import { useAuth } from '../context/AuthContext';
import { useLanguage } from '../context/LanguageContext';
import { Category, ContactPreferences, ExamType, Gender, Qualification, ScoreCard } from '../types';
import { getUserBookmarks, getUserScoreCards } from '../firebase/db';
import { SubjectHeatmap } from './SubjectHeatmap';
import { BookmarksPanel } from './BookmarksPanel';
import { CLOUD_UPDATED_EVENT, syncUserSessionWithCloud } from '../utils/cloudSync';
import { ActionDropdown, ActionDropdownItem, SelectDropdown } from './DropdownMenu';
import { CircularAvatar } from './CircularAvatar';
import {
  fetchLivePaymentSettings,
  getCachedPaymentSettings,
  getFeaturedProPrice,
  subscribePaymentSettings,
} from '../utils/paymentConfig';
import heroCandidatePortalImg from '../assets/images/hero_candidate_portal_1795628442005.jpg';

interface ProfileViewProps {
  onNavigate: (view: string) => void;
  onOpenScoreCard: (card: ScoreCard) => void;
  onOpenUpgrade?: () => void;
}

type ProfileTab = 'overview' | 'bookmarked';

export const ProfileView: React.FC<ProfileViewProps> = ({ onNavigate, onOpenScoreCard, onOpenUpgrade }) => {
  const { currentUser, logout, deleteOwnAccount, toggle2FA, updateProfile, isPro, isAdmin } = useAuth();
  const { t, language, activeTheme } = useLanguage();

  const [activeTab, setActiveTab] = useState<ProfileTab>('overview');
  const [userScores, setUserScores] = useState<ScoreCard[]>([]);
  const [bookmarksCount, setBookmarksCount] = useState<number>(0);
  const [isLoading, setIsLoading] = useState(true);
  const [isSyncingCloud, setIsSyncingCloud] = useState(false);
  const [showDeleteConfirm, setShowDeleteConfirm] = useState(false);
  const [isDeletingAccount, setIsDeletingAccount] = useState(false);
  const [deleteError, setDeleteError] = useState<string | null>(null);

  // Edit Profile Modal state
  const [showEditModal, setShowEditModal] = useState(false);
  const [isSavingProfile, setIsSavingProfile] = useState(false);
  const [editError, setEditError] = useState<string | null>(null);
  const [profileNotice, setProfileNotice] = useState<string | null>(null);
  const [editFullName, setEditFullName] = useState('');
  const [editFatherName, setEditFatherName] = useState('');
  const [editMobile, setEditMobile] = useState('');
  const [editDob, setEditDob] = useState('');
  const [editGender, setEditGender] = useState<Gender>('Male');
  const [editCategory, setEditCategory] = useState<Category>('General');
  const [editQualification, setEditQualification] = useState<Qualification>('B.Ed');
  const [editQualificationStatus, setEditQualificationStatus] = useState<'Passed' | 'Appearing'>('Passed');
  const [editPassingYear, setEditPassingYear] = useState('');
  const [editInstitution, setEditInstitution] = useState('');
  const [editTargetExam, setEditTargetExam] = useState<ExamType>('UPTET');
  const [editTargetPaper, setEditTargetPaper] = useState<'Paper 1' | 'Paper 2' | 'Both'>('Both');
  const [editStudyMedium, setEditStudyMedium] = useState<'Hindi' | 'English' | 'Bilingual'>('Bilingual');
  const [editStateName, setEditStateName] = useState('Uttar Pradesh');
  const [editDistrict, setEditDistrict] = useState('');
  const [editPincode, setEditPincode] = useState('');
  const [editAddress, setEditAddress] = useState('');
  const [editPhotoUrl, setEditPhotoUrl] = useState('');
  const [editEmailUpdates, setEditEmailUpdates] = useState(true);
  const [editSmsAlerts, setEditSmsAlerts] = useState(true);
  const [editWhatsappAlerts, setEditWhatsappAlerts] = useState(false);
  const [editPushNotifications, setEditPushNotifications] = useState(true);
  const [editPreferredChannel, setEditPreferredChannel] = useState<ContactPreferences['preferredChannel']>('email');

  const [featuredProPrice, setFeaturedProPrice] = useState<number>(() =>
    getFeaturedProPrice(getCachedPaymentSettings())
  );

  useEffect(() => {
    const unsub = subscribePaymentSettings((cfg) => {
      setFeaturedProPrice(getFeaturedProPrice(cfg));
    });
    void fetchLivePaymentSettings().then((cfg) => {
      setFeaturedProPrice(getFeaturedProPrice(cfg));
    });
    return unsub;
  }, []);

  useEffect(() => {
    const loadProfileData = () => {
      if (currentUser?.uid) {
        Promise.all([
          getUserScoreCards(currentUser.uid),
          getUserBookmarks(currentUser.uid),
        ]).then(([cards, bookmarks]) => {
          setUserScores(cards);
          setBookmarksCount(bookmarks.length);
          setIsLoading(false);
        });
      } else {
        setIsLoading(false);
      }
    };

    loadProfileData();
    window.addEventListener(CLOUD_UPDATED_EVENT, loadProfileData);
    return () => window.removeEventListener(CLOUD_UPDATED_EVENT, loadProfileData);
  }, [currentUser?.uid]);

  const handleManualCloudSync = async () => {
    if (!currentUser || isSyncingCloud) return;
    setIsSyncingCloud(true);
    try {
      await syncUserSessionWithCloud(currentUser);
      const [refreshedScores, refreshedBookmarks] = await Promise.all([
        getUserScoreCards(currentUser.uid),
        getUserBookmarks(currentUser.uid),
      ]);
      setUserScores(refreshedScores);
      setBookmarksCount(refreshedBookmarks.length);
      setProfileNotice(
        language === 'hi'
          ? 'क्लाउड डेटा सफलतापूर्वक सिंक हो गया।'
          : 'Cloud profile & progress synced successfully.'
      );
    } finally {
      setIsSyncingCloud(false);
    }
  };

  const openEditModal = () => {
    if (!currentUser) return;
    const prefs = currentUser.contactPreferences;
    setEditFullName(currentUser.fullName || '');
    setEditFatherName(currentUser.fatherName || '');
    setEditMobile(currentUser.mobile || '');
    setEditDob(currentUser.dob || '');
    setEditGender(currentUser.gender || 'Male');
    setEditCategory(currentUser.category || 'General');
    setEditQualification(currentUser.qualification || 'B.Ed');
    setEditQualificationStatus(currentUser.qualificationStatus || 'Passed');
    setEditPassingYear(currentUser.passingYear || '');
    setEditInstitution(currentUser.institution || '');
    setEditTargetExam(currentUser.targetExam || 'UPTET');
    setEditTargetPaper(currentUser.targetPaper || 'Both');
    setEditStudyMedium(currentUser.studyMedium || 'Bilingual');
    setEditStateName(currentUser.state || 'Uttar Pradesh');
    setEditDistrict(currentUser.district || '');
    setEditPincode(currentUser.pincode || '');
    setEditAddress(currentUser.address || '');
    setEditPhotoUrl(currentUser.photoUrl || '');
    setEditEmailUpdates(prefs?.emailUpdates ?? true);
    setEditSmsAlerts(prefs?.smsAlerts ?? true);
    setEditWhatsappAlerts(prefs?.whatsappAlerts ?? false);
    setEditPushNotifications(prefs?.pushNotifications ?? true);
    setEditPreferredChannel(prefs?.preferredChannel || 'email');
    setEditError(null);
    setShowEditModal(true);
  };

  const handlePhotoFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (!file.type.startsWith('image/')) {
      setEditError(
        language === 'hi'
          ? 'कृपया केवल एक मान्य छवि फ़ाइल (JPG/PNG) चुनें।'
          : 'Please select a valid image file (JPG/PNG).'
      );
      return;
    }

    const reader = new FileReader();
    reader.onload = () => {
      const img = new Image();
      img.onload = () => {
        const maxSide = 200;
        const scale = Math.min(1, maxSide / Math.max(img.width, img.height));
        const width = Math.max(1, Math.round(img.width * scale));
        const height = Math.max(1, Math.round(img.height * scale));
        const canvas = document.createElement('canvas');
        canvas.width = width;
        canvas.height = height;
        const ctx = canvas.getContext('2d');
        if (ctx) {
          ctx.drawImage(img, 0, 0, width, height);
          const compressed = canvas.toDataURL('image/jpeg', 0.78);
          setEditPhotoUrl(compressed);
          setEditError(null);
        }
      };
      img.onerror = () => {
        setEditError(
          language === 'hi'
            ? 'चयनित छवि को पढ़ा नहीं जा सका।'
            : 'Could not read the selected image.'
        );
      };
      img.src = String(reader.result || '');
    };
    reader.readAsDataURL(file);
  };

  const handleSaveProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!currentUser || isSavingProfile) return;

    const cleanName = editFullName.trim();
    const cleanMobile = editMobile.trim();
    const cleanDistrict = editDistrict.trim();
    const cleanPhoto = editPhotoUrl.trim();

    if (cleanName.length < 2) {
      setEditError(
        language === 'hi'
          ? 'कृपया कम से कम 2 अक्षरों का पूरा नाम दर्ज करें।'
          : 'Please enter a valid full name (at least 2 characters).'
      );
      return;
    }

    if (cleanPhoto && !/^https?:\/\/|^data:image\//i.test(cleanPhoto)) {
      setEditError(
        language === 'hi'
          ? 'कृपया मान्य छवि URL (https://...) दर्ज करें या फ़ोटो अपलोड करें।'
          : 'Please enter a valid image URL (https://...) or upload a photo.'
      );
      return;
    }

    if (editPincode.trim() && !/^\d{6}$/.test(editPincode.trim())) {
      setEditError(
        language === 'hi'
          ? 'कृपया मान्य 6-अंकों का पिनकोड दर्ज करें।'
          : 'Please enter a valid 6-digit PIN code.'
      );
      return;
    }

    setIsSavingProfile(true);
    setEditError(null);
    try {
      const payload: Parameters<typeof updateProfile>[0] = {
        fullName: cleanName,
        fatherName: editFatherName.trim() || undefined,
        dob: editDob.trim() || currentUser.dob,
        gender: editGender,
        category: editCategory,
        qualification: editQualification,
        qualificationStatus: editQualificationStatus,
        passingYear: editPassingYear.trim() || undefined,
        institution: editInstitution.trim() || undefined,
        targetExam: editTargetExam,
        targetPaper: editTargetPaper,
        studyMedium: editStudyMedium,
        state: editStateName.trim() || 'Uttar Pradesh',
        district: cleanDistrict || currentUser.district,
        pincode: editPincode.trim() || undefined,
        address: editAddress.trim() || undefined,
        photoUrl: cleanPhoto,
        contactPreferences: {
          emailUpdates: editEmailUpdates,
          smsAlerts: editSmsAlerts,
          whatsappAlerts: editWhatsappAlerts,
          pushNotifications: editPushNotifications,
          preferredChannel: editPreferredChannel,
        },
      };
      if (cleanMobile && cleanMobile !== (currentUser.mobile || '').trim()) {
        payload.mobile = cleanMobile;
      }

      await updateProfile(payload);
      setShowEditModal(false);
      setProfileNotice(
        language === 'hi'
          ? 'आपका नाम, फ़ोटो और संपर्क प्राथमिकताएं Firebase में सहेजी गईं।'
          : 'Your name, display picture, and contact preferences have been saved to Firebase.'
      );
    } catch (err) {
      setEditError(
        err instanceof Error
          ? err.message
          : language === 'hi'
            ? 'प्रोफ़ाइल सहेजने में त्रुटि हुई। कृपया पुनः प्रयास करें।'
            : 'Failed to save profile details. Please try again.'
      );
    } finally {
      setIsSavingProfile(false);
    }
  };

  const formatDateDisplay = (value?: string, includeTime = false) => {
    if (!value) return language === 'hi' ? 'उपलब्ध नहीं' : 'Not set';
    const d = new Date(value);
    if (Number.isNaN(d.getTime())) return value;
    const locale = language === 'hi' ? 'hi-IN' : 'en-IN';
    return includeTime
      ? d.toLocaleString(locale, { day: '2-digit', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit' })
      : d.toLocaleDateString(locale, { day: '2-digit', month: 'short', year: 'numeric' });
  };

  // Subject Performance Map
  const subjectsMap: Record<string, { hi: string; en: string; total: number; correct: number }> = {
    cdp: { hi: 'बाल विकास (CDP)', en: 'CDP', total: 0, correct: 0 },
    teaching_skills: { hi: 'शिक्षण व जीवन कौशल', en: 'Teaching Skills', total: 0, correct: 0 },
    gk_ca: { hi: 'सामान्य ज्ञान (GK/CA)', en: 'GK & Current Affairs', total: 0, correct: 0 },
    hindi: { hi: 'हिंदी (Hindi)', en: 'Hindi', total: 0, correct: 0 },
    english: { hi: 'अंग्रेजी (English)', en: 'English', total: 0, correct: 0 },
    maths: { hi: 'गणित (Maths)', en: 'Maths', total: 0, correct: 0 },
    reasoning: { hi: 'तर्कशक्ति (Reasoning)', en: 'Reasoning', total: 0, correct: 0 },
    computer_it: { hi: 'कंप्यूटर व ICT', en: 'Computer & IT', total: 0, correct: 0 },
    evs: { hi: 'पर्यावरण (EVS)', en: 'EVS', total: 0, correct: 0 },
    science: { hi: 'विज्ञान (Science)', en: 'Science', total: 0, correct: 0 },
    social_science: { hi: 'सामाजिक (SST)', en: 'Social Sci', total: 0, correct: 0 },
    sanskrit: { hi: 'संस्कृत (Sanskrit)', en: 'Sanskrit', total: 0, correct: 0 },
  };

  userScores.forEach(card => {
    const subjKey = card.subjectTitle?.toLowerCase();
    if (subjectsMap[subjKey]) {
      subjectsMap[subjKey].total += card.totalQuestions;
      subjectsMap[subjKey].correct += card.correct;
    } else {
      Object.keys(subjectsMap).forEach(k => {
        subjectsMap[k].total += Math.round(card.totalQuestions / 5);
        subjectsMap[k].correct += Math.round(card.correct / 5);
      });
    }
  });

  const subjectPerformanceData = Object.entries(subjectsMap).map(([key, item]) => {
    let score = item.total > 0 ? Math.round((item.correct / item.total) * 100) : 0;
    if (score === 0) {
      const baselines: Record<string, number> = {
        cdp: 84,
        teaching_skills: 80,
        gk_ca: 68,
        hindi: 78,
        english: 65,
        maths: 48,
        reasoning: 72,
        computer_it: 76,
        evs: 75,
        science: 52,
        social_science: 68,
        sanskrit: 70,
      };
      score = baselines[key] || 60;
    }
    return {
      id: key,
      name: language === 'hi' ? item.hi : item.en,
      fullName: language === 'hi' ? item.hi : item.en,
      score,
      total: item.total || 30,
      correct: item.correct || Math.round((score / 100) * 30),
    };
  });

  const sortedSubjects = [...subjectPerformanceData].sort((a, b) => b.score - a.score);
  const strongestSubject = sortedSubjects[0] || { name: 'CDP', fullName: 'बाल विकास (CDP)', score: 84 };
  const weakestSubject = sortedSubjects[sortedSubjects.length - 1] || { name: 'Maths', fullName: 'गणित (Maths)', score: 48 };

  if (!currentUser) {
    return (
      <div className="max-w-md mx-auto text-center py-16 space-y-4">
        <User className="w-16 h-16 text-tm-text-muted mx-auto" />
        <h2 className="text-2xl font-black text-tm-text">Please Login</h2>
        <p className="text-tm-text-muted text-sm">Login to view your candidate profile and test progress.</p>
        <button
          onClick={() => onNavigate('home')}
          className="bg-tm-accent text-tm-accent-fg font-black px-6 py-2.5 rounded-xl text-sm"
        >
          Go to Home
        </button>
      </div>
    );
  }

  // Calculate Progress Stats
  const totalTests = userScores.length;
  const avgScore = totalTests > 0
    ? Math.round(userScores.reduce((acc, c) => acc + c.percentage, 0) / totalTests)
    : 0;
  const totalCorrect = userScores.reduce((acc, c) => acc + c.correct, 0);
  const totalAttempted = userScores.reduce((acc, c) => acc + c.attempted, 0);
  const accuracy = totalAttempted > 0 ? Math.round((totalCorrect / totalAttempted) * 100) : 0;
  const qualifiedCount = userScores.filter(c => c.result === 'QUALIFIED').length;

  return (
    <div className="max-w-4xl mx-auto space-y-6 pb-20">

      {profileNotice && (
        <div className="bg-emerald-500/10 border border-emerald-500/40 text-emerald-700 dark:text-emerald-300 px-4 py-3 rounded-2xl flex items-center justify-between gap-3 text-xs sm:text-sm font-bold">
          <div className="flex items-center gap-2">
            <CheckCircle className="w-4 h-4 shrink-0" />
            <span>{profileNotice}</span>
          </div>
          <button
            type="button"
            onClick={() => setProfileNotice(null)}
            className="p-1 rounded-lg hover:bg-emerald-500/20"
            aria-label="Close notice"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        </div>
      )}

      {/* Welcome Hero Banner */}
      <div className="bg-gradient-to-r from-tm-surface to-tm-surface-alt p-6 sm:p-8 rounded-3xl border-2 border-tm-border shadow-xl relative overflow-hidden">
        <img
          src={heroCandidatePortalImg}
          alt=""
          aria-hidden="true"
          referrerPolicy="no-referrer"
          className="absolute inset-0 w-full h-full object-cover object-center opacity-15 pointer-events-none select-none"
        />
        <div className="absolute inset-0 bg-gradient-to-r from-tm-surface/90 via-tm-surface/75 to-tm-surface-alt/90 pointer-events-none" />
        <div className="relative flex flex-col sm:flex-row items-center sm:items-start gap-5">
          <CircularAvatar
            src={currentUser.photoUrl}
            alt={currentUser.fullName}
            fallbackText={currentUser.fullName}
            size="2xl"
            ringTone="accent"
          />

          <div className="text-center sm:text-left space-y-1.5 flex-1 min-w-0">
            <div className="flex flex-wrap items-center justify-center sm:justify-start gap-2">
              <span className="text-xs font-black tracking-widest text-tm-accent uppercase">
                {t('welcome')}
              </span>
              <span className={`text-[10px] font-black uppercase px-2 py-0.5 rounded-md border ${
                currentUser.role === 'admin'
                  ? 'bg-amber-500/15 text-amber-600 dark:text-amber-400 border-amber-500/30'
                  : 'bg-sky-500/15 text-sky-700 dark:text-sky-300 border-sky-500/30'
              }`}>
                {currentUser.role === 'admin'
                  ? (language === 'hi' ? 'एडमिनिस्ट्रेटर' : 'Administrator')
                  : (language === 'hi' ? 'पंजीकृत अभ्यर्थी' : 'Candidate')}
              </span>
              <span className="text-[10px] font-mono font-bold text-tm-text-muted bg-tm-bg px-2 py-0.5 rounded-md border border-tm-border">
                UID: {currentUser.uid}
              </span>
            </div>

            <h1 className="text-2xl sm:text-3xl font-black text-tm-text break-words">
              {currentUser.fullName}
            </h1>
            <p className="text-xs sm:text-sm text-tm-text-soft font-medium">
              {currentUser.qualification || 'B.Ed'} · {currentUser.category || 'General'} {language === 'hi' ? 'वर्ग' : 'Category'} · {currentUser.district || (language === 'hi' ? 'जिला निर्धारित नहीं' : 'District not set')}
            </p>

            <div className="flex flex-wrap items-center justify-center sm:justify-start gap-x-3 gap-y-1.5 pt-2 text-xs font-bold text-tm-text-soft">
              <span className="flex items-center gap-1.5 break-all">
                <Mail className="w-3.5 h-3.5 text-tm-accent shrink-0" />
                {currentUser.email || (language === 'hi' ? 'ईमेल उपलब्ध नहीं' : 'No email')}
              </span>
              <span aria-hidden="true" className="text-tm-border hidden sm:inline">·</span>
              <span className="flex items-center gap-1.5 tabular-nums">
                <Phone className="w-3.5 h-3.5 text-emerald-700 dark:text-emerald-400 shrink-0" />
                {currentUser.mobile || (language === 'hi' ? 'मोबाइल जोड़ा नहीं गया' : 'Mobile not added')}
              </span>
            </div>
          </div>

          <div className="flex flex-wrap items-center justify-center sm:justify-end gap-2 self-center sm:self-start shrink-0">
            <button
              type="button"
              onClick={openEditModal}
              className="min-h-[38px] px-3.5 py-2 rounded-xl bg-tm-accent hover:bg-tm-accent-hover text-tm-accent-fg text-xs font-black flex items-center gap-1.5 shadow-md active:scale-95 transition-all"
            >
              <Edit3 className="w-3.5 h-3.5" />
              <span>{language === 'hi' ? 'प्रोफ़ाइल संपादित करें' : 'Edit Profile'}</span>
            </button>

            {isAdmin && (
              <button
                type="button"
                onClick={() => onNavigate('admin')}
                className="min-h-[38px] px-3.5 py-2 rounded-xl bg-tm-bg hover:bg-tm-surface border border-tm-border text-tm-text text-xs font-black flex items-center gap-1.5 transition-all"
              >
                <ShieldCheck className="w-3.5 h-3.5 text-amber-500" />
                <span>{language === 'hi' ? 'एडमिन पैनल' : 'Admin Panel'}</span>
              </button>
            )}

            <ActionDropdown
              triggerLabel={language === 'hi' ? 'खाता विकल्प' : 'Account Actions'}
              triggerIcon={<MoreHorizontal className="w-4 h-4 text-tm-accent" />}
              align="right"
              items={
                [
                  {
                    id: 'edit-profile',
                    label: language === 'hi' ? 'प्रोफ़ाइल विवरण संपादित करें' : 'Edit Profile Details',
                    icon: <Edit3 className="w-3.5 h-3.5 text-tm-accent" />,
                    onClick: openEditModal,
                  },
                  {
                    id: 'sync',
                    label: isSyncingCloud
                      ? language === 'hi'
                        ? 'सिंक हो रहा है...'
                        : 'Syncing Cloud...'
                      : language === 'hi'
                        ? 'क्लाउड सिंक करें'
                        : 'Sync Cloud Data',
                    icon: <RefreshCw className={`w-3.5 h-3.5 text-tm-accent ${isSyncingCloud ? 'animate-spin' : ''}`} />,
                    onClick: () => void handleManualCloudSync(),
                    disabled: isSyncingCloud,
                  },
                  {
                    id: '2fa',
                    label: currentUser.twoFactorEnabled
                      ? language === 'hi'
                        ? '2FA सुरक्षा बंद करें'
                        : 'Disable 2-Factor Auth'
                      : language === 'hi'
                        ? '2FA सुरक्षा चालू करें'
                        : 'Enable 2-Factor Auth',
                    icon: <Shield className="w-3.5 h-3.5 text-emerald-500" />,
                    onClick: () => void toggle2FA(),
                  },
                  {
                    id: 'practice',
                    label: language === 'hi' ? `${weakestSubject.fullName} अभ्यास` : `Practice ${weakestSubject.name}`,
                    icon: <BookOpen className="w-3.5 h-3.5 text-tm-accent" />,
                    onClick: () => onNavigate('exams'),
                  },
                  {
                    id: 'logout',
                    label: t('logout'),
                    icon: <LogOut className="w-3.5 h-3.5" />,
                    tone: 'danger',
                    onClick: logout,
                  },
                  ...(currentUser.role !== 'admin'
                    ? [
                        {
                          id: 'delete-account',
                          label: language === 'hi' ? 'खाता स्थायी हटाएं' : 'Delete Account & Data',
                          icon: <Trash2 className="w-3.5 h-3.5" />,
                          tone: 'danger' as const,
                          onClick: () => {
                            setDeleteError(null);
                            setShowDeleteConfirm(true);
                          },
                        },
                      ]
                    : []),
                ] as ActionDropdownItem[]
              }
            />
          </div>
        </div>
      </div>

      {/* PROFILE NAVIGATION: Clean Dropdown on Mobile + Tabs on Desktop */}
      <div className="sm:hidden">
        <SelectDropdown
          label={language === 'hi' ? 'प्रोफ़ाइल अनुभाग' : 'Profile Section'}
          value={activeTab}
          options={[
            {
              value: 'overview',
              label: t('overviewTab'),
              icon: <User className="w-3.5 h-3.5 text-tm-accent" />,
            },
            {
              value: 'bookmarked',
              label: t('bookmarkedTab'),
              badge: bookmarksCount,
              icon: <Bookmark className="w-3.5 h-3.5 text-tm-accent" />,
            },
          ]}
          onChange={(tab) => setActiveTab(tab)}
        />
      </div>

      <div
        role="tablist"
        aria-label={language === 'hi' ? 'प्रोफ़ाइल अनुभाग' : 'Profile sections'}
        className="hidden sm:flex items-center gap-2 p-1.5 bg-tm-surface border border-tm-border rounded-2xl w-fit"
      >
        <button
          type="button"
          role="tab"
          aria-selected={activeTab === 'overview'}
          onClick={() => setActiveTab('overview')}
          className={`min-h-[42px] px-4 py-2 rounded-xl text-sm font-black flex items-center justify-center gap-2 transition-all whitespace-nowrap shrink-0 ${
            activeTab === 'overview'
              ? 'bg-tm-accent text-tm-accent-fg shadow-md'
              : 'text-tm-text-soft hover:text-tm-text hover:bg-tm-surface-alt'
          }`}
        >
          <User className="w-4 h-4 shrink-0" />
          <span>{t('overviewTab')}</span>
        </button>

        <button
          type="button"
          role="tab"
          aria-selected={activeTab === 'bookmarked'}
          onClick={() => setActiveTab('bookmarked')}
          className={`min-h-[42px] px-4 py-2 rounded-xl text-sm font-black flex items-center justify-center gap-2 transition-all whitespace-nowrap shrink-0 ${
            activeTab === 'bookmarked'
              ? 'bg-tm-accent text-tm-accent-fg shadow-md'
              : 'text-tm-text-soft hover:text-tm-text hover:bg-tm-surface-alt'
          }`}
        >
          <Bookmark className={`w-4 h-4 shrink-0 ${activeTab === 'bookmarked' ? 'fill-tm-bg' : ''}`} />
          <span>{t('bookmarkedTab')}</span>
          <span
            className={`tabular-nums text-[11px] font-black px-1.5 py-0.5 rounded-md ${
              activeTab === 'bookmarked'
                ? 'bg-tm-bg/15 text-tm-accent-fg'
                : 'bg-tm-bg text-tm-accent'
            }`}
          >
            {bookmarksCount}
          </span>
        </button>
      </div>

      {activeTab === 'bookmarked' ? (
        <BookmarksPanel
          embedded
          onNavigate={onNavigate}
          onBookmarksCountChange={setBookmarksCount}
        />
      ) : (
        <>
          {/* COMPLETE PROFILE DETAILS CARD */}
          <div className="bg-tm-surface p-5 sm:p-6 rounded-2xl border-2 border-tm-border shadow-xl space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 border-b border-tm-border pb-3">
              <div>
                <span className="text-[11px] font-black tracking-widest text-tm-accent uppercase block">
                  {language === 'hi' ? 'संपूर्ण प्रोफ़ाइल विवरण' : 'COMPLETE PROFILE DETAILS'}
                </span>
                <h2 className="text-lg sm:text-xl font-black text-tm-text flex items-center gap-2 mt-0.5">
                  <UserCheck className="w-5 h-5 text-tm-accent" />
                  <span>{language === 'hi' ? 'मेरा व्यक्तिगत एवं शैक्षणिक विवरण' : 'My Personal & Academic Record'}</span>
                </h2>
              </div>

              <button
                type="button"
                onClick={openEditModal}
                className="self-start sm:self-auto px-3.5 py-2 rounded-xl bg-tm-bg hover:bg-tm-surface-alt border border-tm-border text-xs font-black text-tm-accent flex items-center gap-1.5 transition-all"
              >
                <Edit3 className="w-3.5 h-3.5" />
                <span>{language === 'hi' ? 'विवरण बदलें' : 'Edit Details'}</span>
              </button>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-4 text-xs">
              {/* Personal & Contact */}
              <div className="bg-tm-bg p-4 rounded-xl border border-tm-border space-y-2.5">
                <h3 className="font-black text-tm-text flex items-center gap-1.5 text-sm border-b border-tm-border pb-2">
                  <User className="w-4 h-4 text-tm-accent" />
                  <span>{language === 'hi' ? 'व्यक्तिगत एवं संपर्क' : 'Personal & Contact'}</span>
                </h3>
                <div className="space-y-2">
                  <div className="flex items-start justify-between gap-2">
                    <span className="text-tm-text-muted font-semibold">{language === 'hi' ? 'पूरा नाम' : 'Full Name'}</span>
                    <span className="font-bold text-tm-text text-right">{currentUser.fullName}</span>
                  </div>
                  {currentUser.fatherName && (
                    <div className="flex items-start justify-between gap-2">
                      <span className="text-tm-text-muted font-semibold">{language === 'hi' ? 'पिता का नाम' : "Father's Name"}</span>
                      <span className="font-bold text-tm-text text-right">{currentUser.fatherName}</span>
                    </div>
                  )}
                  <div className="flex items-start justify-between gap-2">
                    <span className="text-tm-text-muted font-semibold">{language === 'hi' ? 'ईमेल' : 'Email'}</span>
                    <span className="font-bold text-tm-text text-right break-all">{currentUser.email || '—'}</span>
                  </div>
                  <div className="flex items-start justify-between gap-2">
                    <span className="text-tm-text-muted font-semibold">{language === 'hi' ? 'मोबाइल' : 'Mobile'}</span>
                    <span className={`font-bold text-right tabular-nums ${currentUser.mobile ? 'text-tm-text' : 'text-amber-600 dark:text-amber-400'}`}>
                      {currentUser.mobile || (language === 'hi' ? 'जोड़ा नहीं गया' : 'Not added')}
                    </span>
                  </div>
                  <div className="flex items-start justify-between gap-2">
                    <span className="text-tm-text-muted font-semibold flex items-center gap-1">
                      <Calendar className="w-3 h-3 text-tm-accent" />
                      {language === 'hi' ? 'जन्म तिथि' : 'Date of Birth'}
                    </span>
                    <span className="font-bold text-tm-text text-right tabular-nums">
                      {currentUser.dob ? formatDateDisplay(currentUser.dob) : (language === 'hi' ? 'निर्धारित नहीं' : 'Not set')}
                    </span>
                  </div>
                  <div className="flex items-start justify-between gap-2">
                    <span className="text-tm-text-muted font-semibold">{language === 'hi' ? 'लिंग' : 'Gender'}</span>
                    <span className="font-bold text-tm-text text-right">{currentUser.gender || 'Male'}</span>
                  </div>
                  <div className="flex items-start justify-between gap-2">
                    <span className="text-tm-text-muted font-semibold flex items-center gap-1">
                      <MapPin className="w-3 h-3 text-tm-accent" />
                      {language === 'hi' ? 'जिला / राज्य' : 'District / State'}
                    </span>
                    <span className="font-bold text-tm-text text-right">
                      {[currentUser.district, currentUser.state].filter(Boolean).join(', ') || (language === 'hi' ? 'निर्धारित नहीं' : 'Not set')}
                      {currentUser.pincode ? ` - ${currentUser.pincode}` : ''}
                    </span>
                  </div>
                  {currentUser.address && (
                    <div className="flex items-start justify-between gap-2">
                      <span className="text-tm-text-muted font-semibold">{language === 'hi' ? 'पता' : 'Address'}</span>
                      <span className="font-bold text-tm-text text-right max-w-[190px] break-words">{currentUser.address}</span>
                    </div>
                  )}
                  <div className="flex items-start justify-between gap-2 pt-1 border-t border-tm-border/60">
                    <span className="text-tm-text-muted font-semibold flex items-center gap-1">
                      <Bell className="w-3 h-3 text-tm-accent" />
                      {language === 'hi' ? 'संपर्क प्राथमिकता' : 'Contact Prefs'}
                    </span>
                    <span className="font-bold text-tm-text text-right">
                      {(() => {
                        const p = currentUser.contactPreferences;
                        const preferred = (p?.preferredChannel || 'email').toUpperCase();
                        const enabled: string[] = [];
                        if (p?.emailUpdates ?? true) enabled.push('Email');
                        if (p?.smsAlerts ?? true) enabled.push('SMS');
                        if (p?.whatsappAlerts) enabled.push('WhatsApp');
                        if (p?.pushNotifications ?? true) enabled.push('Push');
                        return `${preferred} (${enabled.length ? enabled.join(', ') : (language === 'hi' ? 'बंद' : 'Off')})`;
                      })()}
                    </span>
                  </div>
                </div>
              </div>

              {/* Academic & Account */}
              <div className="bg-tm-bg p-4 rounded-xl border border-tm-border space-y-2.5">
                <h3 className="font-black text-tm-text flex items-center gap-1.5 text-sm border-b border-tm-border pb-2">
                  <GraduationCap className="w-4 h-4 text-tm-accent" />
                  <span>{language === 'hi' ? 'शैक्षणिक एवं परीक्षा लक्ष्य' : 'Academic & Exam Goal'}</span>
                </h3>
                <div className="space-y-2">
                  <div className="flex items-start justify-between gap-2">
                    <span className="text-tm-text-muted font-semibold">{language === 'hi' ? 'शैक्षणिक योग्यता' : 'Qualification'}</span>
                    <span className="font-bold text-tm-text text-right">
                      {currentUser.qualification || 'B.Ed'}
                      {currentUser.qualificationStatus ? ` (${currentUser.qualificationStatus}${currentUser.passingYear ? ` · ${currentUser.passingYear}` : ''})` : ''}
                    </span>
                  </div>
                  {currentUser.institution && (
                    <div className="flex items-start justify-between gap-2">
                      <span className="text-tm-text-muted font-semibold">{language === 'hi' ? 'संस्थान / कॉलेज' : 'Institution'}</span>
                      <span className="font-bold text-tm-text text-right max-w-[180px] break-words">{currentUser.institution}</span>
                    </div>
                  )}
                  <div className="flex items-start justify-between gap-2">
                    <span className="text-tm-text-muted font-semibold">{language === 'hi' ? 'लक्ष्य परीक्षा' : 'Target Exam'}</span>
                    <span className="font-black text-tm-accent text-right">
                      {currentUser.targetExam || 'UPTET'} · {currentUser.targetPaper || 'Both'}
                    </span>
                  </div>
                  <div className="flex items-start justify-between gap-2">
                    <span className="text-tm-text-muted font-semibold">{language === 'hi' ? 'अध्ययन माध्यम' : 'Study Medium'}</span>
                    <span className="font-bold text-tm-text text-right">{currentUser.studyMedium || 'Bilingual'}</span>
                  </div>
                  <div className="flex items-start justify-between gap-2">
                    <span className="text-tm-text-muted font-semibold">{language === 'hi' ? 'श्रेणी / वर्ग' : 'Category'}</span>
                    <span className="font-bold text-tm-text text-right">{currentUser.category || 'General'}</span>
                  </div>
                  <div className="flex items-start justify-between gap-2">
                    <span className="text-tm-text-muted font-semibold">{language === 'hi' ? 'खाता भूमिका' : 'Account Role'}</span>
                    <span className={`font-black text-right ${currentUser.role === 'admin' ? 'text-amber-600 dark:text-amber-400' : 'text-tm-accent'}`}>
                      {currentUser.role === 'admin'
                        ? (language === 'hi' ? 'प्रशासक (Admin)' : 'Administrator')
                        : (language === 'hi' ? 'अभ्यर्थी (Candidate)' : 'Candidate')}
                    </span>
                  </div>
                  <div className="flex items-start justify-between gap-2">
                    <span className="text-tm-text-muted font-semibold">{language === 'hi' ? 'सदस्यता प्लान' : 'Membership'}</span>
                    <span className={`font-black text-right ${isPro ? 'text-emerald-700 dark:text-emerald-400' : 'text-tm-text'}`}>
                      {isPro ? 'PRO Unlimited' : 'Free Plan'}
                    </span>
                  </div>
                  <div className="flex items-start justify-between gap-2">
                    <span className="text-tm-text-muted font-semibold">{language === 'hi' ? '2FA सुरक्षा' : '2FA Security'}</span>
                    <span className={`font-black text-right ${currentUser.twoFactorEnabled ? 'text-emerald-700 dark:text-emerald-400' : 'text-tm-text-muted'}`}>
                      {currentUser.twoFactorEnabled
                        ? (language === 'hi' ? 'सक्रिय (Enabled)' : 'Enabled')
                        : (language === 'hi' ? 'निष्क्रिय (Disabled)' : 'Disabled')}
                    </span>
                  </div>
                  <div className="flex items-start justify-between gap-2">
                    <span className="text-tm-text-muted font-semibold">UID</span>
                    <span className="font-mono text-[11px] font-bold text-tm-text-soft text-right break-all">{currentUser.uid}</span>
                  </div>
                </div>
              </div>

              {/* Activity & Device */}
              <div className="bg-tm-bg p-4 rounded-xl border border-tm-border space-y-2.5">
                <h3 className="font-black text-tm-text flex items-center gap-1.5 text-sm border-b border-tm-border pb-2">
                  <Smartphone className="w-4 h-4 text-tm-accent" />
                  <span>{language === 'hi' ? 'गतिविधि एवं डिवाइस' : 'Activity & Device'}</span>
                </h3>
                <div className="space-y-2">
                  <div className="flex items-start justify-between gap-2">
                    <span className="text-tm-text-muted font-semibold flex items-center gap-1">
                      <Clock className="w-3 h-3 text-tm-accent" />
                      {language === 'hi' ? 'पंजीकरण तिथि' : 'Registered On'}
                    </span>
                    <span className="font-bold text-tm-text text-right tabular-nums">
                      {formatDateDisplay(currentUser.createdAt)}
                    </span>
                  </div>
                  <div className="flex items-start justify-between gap-2">
                    <span className="text-tm-text-muted font-semibold">{language === 'hi' ? 'अंतिम लॉगिन' : 'Last Login'}</span>
                    <span className="font-bold text-tm-text text-right tabular-nums">
                      {formatDateDisplay(currentUser.lastLoginAt || currentUser.updatedAt || currentUser.createdAt, true)}
                    </span>
                  </div>
                  <div className="flex items-start justify-between gap-2">
                    <span className="text-tm-text-muted font-semibold">{language === 'hi' ? 'कुल लॉगिन' : 'Total Logins'}</span>
                    <span className="font-bold text-tm-text text-right tabular-nums">
                      {currentUser.loginCount ?? 1}
                    </span>
                  </div>
                  <div className="flex items-start justify-between gap-2">
                    <span className="text-tm-text-muted font-semibold">{language === 'hi' ? 'डिवाइस' : 'Device'}</span>
                    <span className="font-bold text-tm-text text-right">
                      {currentUser.deviceName || (language === 'hi' ? 'वेब ब्राउज़र' : 'Web Browser')}
                    </span>
                  </div>
                  <div className="flex items-start justify-between gap-2">
                    <span className="text-tm-text-muted font-semibold">{language === 'hi' ? 'प्लेटफ़ॉर्म' : 'Platform'}</span>
                    <span className="font-bold text-tm-text text-right">
                      {currentUser.platform || 'Web'}
                    </span>
                  </div>
                  <div className="flex items-start justify-between gap-2">
                    <span className="text-tm-text-muted font-semibold">{language === 'hi' ? 'ऐप संस्करण' : 'App Version'}</span>
                    <span className="font-bold text-tm-text text-right font-mono">
                      {currentUser.appVersion || 'v2.4.0'}
                    </span>
                  </div>
                </div>
              </div>
            </div>
          </div>

          {/* MEMBERSHIP PLAN & UNLIMITED UPGRADE CARD */}
          <div className={`p-5 rounded-2xl border-2 flex flex-col sm:flex-row items-center justify-between gap-4 shadow-xl ${
            isPro
              ? 'bg-gradient-to-r from-tm-surface-alt via-tm-surface to-tm-surface-alt border-emerald-500'
              : 'bg-gradient-to-r from-tm-surface-alt via-tm-surface to-tm-surface-alt border-tm-accent'
          }`}>
            <div className="flex items-center gap-3 text-center sm:text-left">
              <div className={`w-12 h-12 rounded-xl flex items-center justify-center font-black shrink-0 ${
                isPro ? 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-400' : 'bg-tm-accent/20 text-tm-accent'
              }`}>
                <Crown className="w-6 h-6" />
              </div>
              <div>
                <div className="flex items-center gap-2 justify-center sm:justify-start text-xs font-black">
                  <span className={isPro ? 'text-emerald-700 dark:text-emerald-400' : 'text-tm-accent'}>
                    {isPro ? 'PRO UNLIMITED' : 'FREE PLAN'}
                  </span>
                  <span aria-hidden="true" className="text-tm-border">·</span>
                  <span className="text-tm-text-muted font-semibold">TET Master Membership</span>
                </div>
                <h3 className="text-base sm:text-lg font-black text-tm-text mt-0.5">
                  {isPro
                    ? (language === 'hi' ? 'असीमित PRO एक्सेस सक्रिय है' : 'PRO Unlimited Access Active')
                    : (language === 'hi' ? 'मुफ्त प्लान (सीमित एक्सेस)' : 'Free Tier (Limited Access)')}
                </h3>
                <p className="text-xs text-tm-text-soft">
                  {isPro
                    ? (language === 'hi' ? '✓ सभी 2017-2026 मॉक टेस्ट, विस्तृत व्याख्याएं और प्रमाण पत्र अनलॉक हैं।' : '✓ All 2017-2026 mock tests, solutions, and certificates are unlocked.')
                    : (language === 'hi' ? `असीमित मॉक टेस्ट और आधिकारिक प्रमाण पत्र स्कोर कार्ड हेतु ₹${featuredProPrice} में PRO अपग्रेड करें।` : `Upgrade to PRO for ₹${featuredProPrice} to unlock unlimited mock tests and official certificate downloads.`)}
                </p>
              </div>
            </div>

            {!isPro && onOpenUpgrade && (
              <button
                onClick={onOpenUpgrade}
                className="w-full sm:w-auto px-6 py-3 bg-tm-accent hover:bg-tm-accent-hover text-tm-accent-fg font-black text-xs sm:text-sm rounded-xl shadow-lg shadow-tm-accent/20 shrink-0 flex items-center justify-center gap-2 active:scale-95 transition-all"
              >
                <Sparkles className="w-4 h-4 text-tm-accent-fg" />
                <span>{language === 'hi' ? `अनलिमिटेड PRO अपग्रेड (₹${featuredProPrice})` : `Upgrade to PRO (₹${featuredProPrice})`}</span>
              </button>
            )}
          </div>

          {/* MY PROGRESS (STATS GRID) */}
          <div className="space-y-3">
            <h2 className="text-lg sm:text-xl font-black text-tm-text flex items-center gap-2">
              <TrendingUp className="w-5 h-5 text-tm-accent" />
              <span>{t('myProgress')}</span>
            </h2>

            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
              <div className="bg-tm-surface p-4 rounded-2xl border border-tm-border text-center">
                <span className="text-xs text-tm-text-muted font-semibold block">
                  {t('testsCompleted')}
                </span>
                <span className="text-2xl sm:text-3xl font-black text-tm-text mt-1 block tabular-nums">
                  {totalTests}
                </span>
                <span className="text-[10px] text-emerald-700 dark:text-emerald-400 font-bold block mt-0.5 tabular-nums">
                  {qualifiedCount} Qualified
                </span>
              </div>

              <div className="bg-tm-surface p-4 rounded-2xl border border-tm-border text-center">
                <span className="text-xs text-tm-text-muted font-semibold block">
                  {t('avgScore')}
                </span>
                <span className="text-2xl sm:text-3xl font-black text-tm-accent mt-1 block tabular-nums">
                  {avgScore}%
                </span>
                <span className="text-[10px] text-tm-text-muted font-medium block mt-0.5">
                  Target 60%+
                </span>
              </div>

              <div className="bg-tm-surface p-4 rounded-2xl border border-tm-border text-center">
                <span className="text-xs text-tm-text-muted font-semibold block">
                  {t('accuracy')}
                </span>
                <span className="text-2xl sm:text-3xl font-black text-emerald-700 dark:text-emerald-400 mt-1 block tabular-nums">
                  {accuracy}%
                </span>
                <span className="text-[10px] text-tm-text-muted font-medium block mt-0.5 tabular-nums">
                  {totalCorrect}/{totalAttempted} Correct
                </span>
              </div>

              <div className="bg-tm-surface p-4 rounded-2xl border border-tm-border text-center">
                <span className="text-xs text-tm-text-muted font-semibold block">
                  2-Factor Auth
                </span>
                <span className={`text-sm sm:text-base font-black mt-2 block ${currentUser.twoFactorEnabled ? 'text-emerald-700 dark:text-emerald-400' : 'text-tm-text-muted'}`}>
                  {currentUser.twoFactorEnabled ? 'ENABLED' : 'DISABLED'}
                </span>
                <button
                  onClick={toggle2FA}
                  className="mt-1 text-[11px] text-tm-accent font-bold hover:underline block mx-auto"
                >
                  {currentUser.twoFactorEnabled ? 'Turn Off' : 'Turn On (2FA)'}
                </button>
              </div>
            </div>
          </div>

          {/* SUBJECT-WISE PERFORMANCE VISUALIZER (USING RECHARTS) */}
          <div className="bg-tm-surface p-5 sm:p-7 rounded-3xl border-2 border-tm-border space-y-5 shadow-xl">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 border-b border-tm-border pb-4">
              <div>
                <span className="text-xs font-black tracking-widest text-tm-accent uppercase block">
                  {language === 'hi' ? 'विषयवार दक्षता विश्लेषण' : 'SUBJECT-WISE PROFICIENCY'}
                </span>
                <h3 className="text-xl sm:text-2xl font-black text-tm-text mt-1">
                  {language === 'hi' ? 'विषय अनुसार प्रदर्शन (Recharts Visualizer)' : 'Subject-wise Performance Visualizer'}
                </h3>
                <p className="text-xs text-tm-text-soft">
                  {language === 'hi'
                    ? 'यह ग्राफ दर्शाता है कि आपको किन विषयों में अधिक अभ्यास और सुधार की आवश्यकता है।'
                    : 'Identifies which subjects require focused revision before your upcoming TET exam.'}
                </p>
              </div>

              <div className="flex items-center gap-2 self-start sm:self-auto text-xs font-bold">
                <span className="flex items-center gap-1 text-emerald-700 dark:text-emerald-400">
                  <span className="w-2.5 h-2.5 rounded bg-emerald-500 inline-block" /> ≥75% {language === 'hi' ? 'मजबूत' : 'Strong'}
                </span>
                <span className="flex items-center gap-1 text-tm-accent">
                  <span className="w-2.5 h-2.5 rounded bg-tm-accent inline-block" /> 60-74% {language === 'hi' ? 'संतोषजनक' : 'Pass'}
                </span>
                <span className="flex items-center gap-1 text-red-600 dark:text-red-400">
                  <span className="w-2.5 h-2.5 rounded bg-red-500 inline-block" /> &lt;60% {language === 'hi' ? 'सुधार आवश्यक' : 'Need Focus'}
                </span>
              </div>
            </div>

            {/* Recharts Bar Chart */}
            <div className="h-64 sm:h-72 w-full pt-2">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart
                  data={subjectPerformanceData}
                  margin={{ top: 10, right: 10, left: -20, bottom: 25 }}
                >
                  <CartesianGrid strokeDasharray="3 3" stroke={activeTheme.colors.border} vertical={false} />
                  <XAxis
                    dataKey="name"
                    stroke={activeTheme.colors.textMuted}
                    fontSize={11}
                    tickLine={false}
                    interval={0}
                    angle={-20}
                    textAnchor="end"
                  />
                  <YAxis
                    domain={[0, 100]}
                    stroke={activeTheme.colors.textMuted}
                    fontSize={11}
                    tickLine={false}
                    unit="%"
                  />
                  <Tooltip
                    content={({ active, payload }) => {
                      if (active && payload && payload.length) {
                        const data = payload[0].payload;
                        return (
                          <div className="bg-tm-bg border-2 border-tm-accent p-3 rounded-xl shadow-xl text-xs space-y-1">
                            <p className="font-black text-tm-text text-sm">{data.fullName}</p>
                            <p className="font-bold text-tm-accent">
                              Accuracy: {data.score}% ({data.correct}/{data.total} Marks)
                            </p>
                            <p className={`font-semibold ${data.score >= 60 ? 'text-emerald-700 dark:text-emerald-400' : 'text-red-600 dark:text-red-400'}`}>
                              {data.score >= 75
                                ? (language === 'hi' ? 'उत्कृष्ट तैयारी!' : 'Strong Proficiency!')
                                : data.score >= 60
                                  ? (language === 'hi' ? 'संतोषजनक' : 'Passing Grade')
                                  : (language === 'hi' ? 'सुधार की आवश्यकता है' : 'Needs Practice & Revision')}
                            </p>
                          </div>
                        );
                      }
                      return null;
                    }}
                  />
                  <Bar dataKey="score" radius={[8, 8, 0, 0]}>
                    {subjectPerformanceData.map((entry, index) => (
                      <Cell
                        key={`cell-${index}`}
                        fill={entry.score >= 75 ? '#10B981' : entry.score >= 60 ? activeTheme.colors.accent : '#EF4444'}
                      />
                    ))}
                  </Bar>
                </BarChart>
              </ResponsiveContainer>
            </div>

            {/* TEXT-BASED PERFORMANCE INSIGHT SECTION */}
            <div className="bg-tm-bg p-5 sm:p-6 rounded-2xl border-2 border-tm-accent space-y-4 shadow-xl">
              <div className="flex items-center gap-2.5 border-b border-tm-border pb-3">
                <div className="w-8 h-8 rounded-lg bg-tm-accent/20 text-tm-accent flex items-center justify-center font-black">
                  <Sparkles className="w-4 h-4 text-tm-accent" />
                </div>
                <div>
                  <span className="text-[10px] font-black uppercase tracking-widest text-tm-accent block">
                    {language === 'hi' ? 'स्वचालित प्रदर्शन अंतर्दृष्टि' : 'AUTOMATED PERFORMANCE INSIGHT'}
                  </span>
                  <h4 className="text-base sm:text-lg font-black text-tm-text">
                    {language === 'hi' ? 'प्रदर्शन विश्लेषण एवं तैयारी मार्गदर्शन' : 'Performance Insight & Automated Tips'}
                  </h4>
                </div>
              </div>

              <div className="bg-tm-surface-alt p-4 rounded-xl border border-amber-400/50 space-y-1.5 shadow-inner">
                <p className="text-sm sm:text-base font-black text-tm-text leading-relaxed flex items-start gap-2">
                  <span className="text-lg shrink-0">💡</span>
                  <span>
                    {language === 'hi'
                      ? `आप ${strongestSubject.fullName} में मजबूत हैं (${strongestSubject.score}%), लेकिन ${weakestSubject.fullName} में अधिक अभ्यास की आवश्यकता है (${weakestSubject.score}%)।`
                      : `You are strong in ${strongestSubject.name} (${strongestSubject.score}%) but need more practice in ${weakestSubject.name} (${weakestSubject.score}%).`}
                  </span>
                </p>
                <p className="text-xs text-tm-text-soft pl-7">
                  {language === 'hi'
                    ? `TET परीक्षा में 60% उत्तीर्ण मानक (सामान्य: 90/150, आरक्षित: 82/150) प्राप्त करने के लिए ${weakestSubject.fullName} में कम से कम 18-20 अंक स्कोर करना अनिवार्य है।`
                    : `To comfortably surpass the 60% TET qualifying threshold (90/150 for General, 82/150 for Reserved categories), prioritize scoring at least 18-20 correct marks in ${weakestSubject.name}.`}
                </p>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 text-xs">
                <div className="bg-tm-surface p-3.5 rounded-xl border border-tm-border space-y-1">
                  <span className="font-black text-tm-accent flex items-center gap-1">
                    <AlertTriangle className="w-3.5 h-3.5 text-tm-accent" />
                    1. {language === 'hi' ? 'सुधार प्राथमिकता' : 'Improvement Priority'}
                  </span>
                  <p className="text-tm-text-soft text-[11px] leading-relaxed">
                    {language === 'hi'
                      ? `प्रतिदिन ${weakestSubject.fullName} के 2017 से 2026 तक के 25 प्रश्नों का अभ्यास करें और ‘Explanation Dekhein’ से अवधारणा स्पष्ट करें।`
                      : `Dedicate 30 minutes daily to ${weakestSubject.name} PYQs (2017-2026) and check bilingual pedagogical explanations.`}
                  </p>
                </div>

                <div className="bg-tm-surface p-3.5 rounded-xl border border-tm-border space-y-1">
                  <span className="font-black text-emerald-700 dark:text-emerald-400 flex items-center gap-1">
                    <CheckCircle className="w-3.5 h-3.5 text-emerald-700 dark:text-emerald-400" />
                    2. {language === 'hi' ? 'मजबूत विषय गति' : 'Strength Retention'}
                  </span>
                  <p className="text-tm-text-soft text-[11px] leading-relaxed">
                    {language === 'hi'
                      ? `${strongestSubject.fullName} में आपकी सटीकता ${strongestSubject.score}% है। साप्ताहिक मॉक टेस्ट देकर इस स्कोर को 26+ पर स्थिर रखें।`
                      : `Your ${strongestSubject.name} score is solid at ${strongestSubject.score}%. Retain this mastery with weekly 30-question sprints.`}
                  </p>
                </div>

                <div className="bg-tm-surface p-3.5 rounded-xl border border-tm-border space-y-1">
                  <span className="font-black text-sky-700 dark:text-sky-400 flex items-center gap-1">
                    <Zap className="w-3.5 h-3.5 text-sky-700 dark:text-sky-400" />
                    3. {language === 'hi' ? 'परीक्षा समय प्रबंधन' : 'Time Pacing Strategy'}
                  </span>
                  <p className="text-tm-text-soft text-[11px] leading-relaxed">
                    {language === 'hi'
                      ? 'बाल विकास और भाषा के प्रश्नों को 45 सेकंड में हल करें, ताकि गणित एवं विज्ञान के हल हेतु 1.5 मिनट का समय मिल सके।'
                      : 'Target 45 seconds per CDP and Language question to conserve 1.5 minutes for math calculations and science.'}
                  </p>
                </div>
              </div>

              <div className="pt-2 flex flex-col sm:flex-row items-center justify-between gap-3 border-t border-tm-border/80">
                <span className="text-xs text-tm-text-muted">
                  {language === 'hi' ? 'अपने सबसे कमजोर विषय का तत्काल अभ्यास करें:' : 'Launch focused practice in your weakest subject now:'}
                </span>
                <button
                  onClick={() => onNavigate('exams')}
                  className="w-full sm:w-auto px-5 py-2.5 bg-tm-accent hover:bg-tm-accent-hover text-tm-accent-fg font-black text-xs rounded-xl flex items-center justify-center gap-2 shadow-md active:scale-95 transition-all"
                >
                  <span>{language === 'hi' ? `${weakestSubject.fullName} का अभ्यास करें` : `Practice ${weakestSubject.name} Now`}</span>
                  <ArrowRight className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>
          </div>

          {/* HISTORICAL PERFORMANCE HEATMAP */}
          <SubjectHeatmap
            scoreCards={userScores}
            onNavigateToPractice={() => onNavigate('exams')}
          />

          {/* MY SCORE CARDS & CERTIFICATES */}
          <div className="bg-tm-surface p-5 sm:p-6 rounded-2xl border border-tm-border space-y-4">
            <div className="flex items-center justify-between border-b border-tm-border pb-3">
              <h3 className="text-lg font-black text-tm-text flex items-center gap-2">
                <Award className="w-5 h-5 text-tm-accent" />
                <span>{language === 'hi' ? 'मेरे स्कोर कार्ड और प्रमाण पत्र' : 'My Score Cards & Certificates'}</span>
              </h3>
              <button
                onClick={() => onNavigate('exams')}
                className="text-xs font-black text-tm-accent hover:underline"
              >
                + Take New Test
              </button>
            </div>

            {userScores.length === 0 ? (
              <div className="text-center py-8 space-y-3">
                <BookOpen className="w-12 h-12 text-tm-text-muted mx-auto" />
                <p className="text-tm-text-soft text-sm">
                  {language === 'hi' ? 'आपने अभी तक कोई टेस्ट नहीं दिया है।' : 'You haven\'t taken any tests yet.'}
                </p>
                <button
                  onClick={() => onNavigate('exams')}
                  className="bg-tm-accent text-tm-accent-fg font-black text-sm px-5 py-2.5 rounded-xl shadow-md"
                >
                  {t('startPractice')}
                </button>
              </div>
            ) : (
              <div className="space-y-3">
                {userScores.map((card) => (
                  <div
                    key={card.id}
                    onClick={() => onOpenScoreCard(card)}
                    className="bg-tm-bg hover:bg-tm-surface-alt p-4 rounded-xl border border-tm-border cursor-pointer transition-all flex flex-col sm:flex-row sm:items-center justify-between gap-3 group"
                  >
                    <div>
                      <div className="flex items-center gap-2 text-xs">
                        <span className="font-mono font-bold text-tm-accent">
                          {card.certificateId}
                        </span>
                        <span aria-hidden="true" className="text-tm-border">·</span>
                        <span className={`font-black ${
                          card.result === 'QUALIFIED' ? 'text-emerald-700 dark:text-emerald-400' : 'text-red-600 dark:text-red-400'
                        }`}>
                          {card.result}
                        </span>
                      </div>
                      <h4 className="text-base font-bold text-tm-text group-hover:text-tm-accent transition-colors mt-0.5">
                        {card.exam} {card.year} · {card.paper}
                      </h4>
                      <p className="text-xs text-tm-text-muted tabular-nums">
                        Date: {new Date(card.completedAt).toLocaleDateString()}
                      </p>
                    </div>

                    <div className="flex items-center gap-4 self-end sm:self-auto">
                      <div className="text-right tabular-nums">
                        <span className="text-lg font-black text-tm-text block">
                          {card.marks}/{card.totalQuestions}
                        </span>
                        <span className="text-xs font-bold text-tm-accent">
                          {card.percentage}%
                        </span>
                      </div>
                      <button className="bg-tm-surface-alt group-hover:bg-tm-accent group-hover:text-tm-accent-fg text-tm-text p-2 rounded-xl text-xs font-bold transition-all">
                        View Card
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </>
      )}

      {showEditModal && (
        <div
          className="fixed inset-0 z-50 bg-black/80 backdrop-blur-sm flex items-center justify-center p-4"
          onClick={() => !isSavingProfile && setShowEditModal(false)}
        >
          <div
            className="bg-tm-surface border-2 border-tm-border rounded-2xl max-w-2xl w-full max-h-[90vh] overflow-y-auto p-6 space-y-4 shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between border-b border-tm-border pb-3">
              <div className="flex items-center gap-2.5">
                <div className="w-9 h-9 rounded-xl bg-tm-accent/15 text-tm-accent flex items-center justify-center shrink-0">
                  <Edit3 className="w-4 h-4" />
                </div>
                <div>
                  <h3 className="text-lg font-black text-tm-text">
                    {language === 'hi' ? 'प्रोफ़ाइल विवरण संपादित करें' : 'Edit Profile Details'}
                  </h3>
                  <p className="text-xs text-tm-text-muted">{currentUser.email}</p>
                </div>
              </div>
              <button
                type="button"
                disabled={isSavingProfile}
                onClick={() => setShowEditModal(false)}
                className="p-2 rounded-xl hover:bg-tm-bg text-tm-text-muted"
                aria-label="Close modal"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleSaveProfile} className="space-y-4">
              {/* Display Picture preview, file upload & direct URL */}
              <div className="bg-tm-bg p-3.5 rounded-xl border border-tm-border space-y-3">
                <div className="flex items-center gap-4">
                  <CircularAvatar
                    src={editPhotoUrl}
                    alt={editFullName || currentUser.fullName}
                    fallbackText={editFullName || currentUser.fullName}
                    size="lg"
                    ringTone="accent"
                  />
                  <div className="space-y-1.5 flex-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <label className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-tm-surface hover:bg-tm-surface-alt border border-tm-border text-xs font-bold text-tm-text cursor-pointer">
                        <Camera className="w-3.5 h-3.5 text-tm-accent" />
                        <span>{language === 'hi' ? 'फ़ोटो अपलोड करें' : 'Upload Photo'}</span>
                        <input
                          type="file"
                          accept="image/*"
                          onChange={handlePhotoFileChange}
                          className="sr-only"
                        />
                      </label>
                      {editPhotoUrl && (
                        <button
                          type="button"
                          onClick={() => {
                            setEditPhotoUrl('');
                          }}
                          className="px-2.5 py-1.5 rounded-lg border border-tm-border text-[11px] font-bold text-tm-text-muted hover:text-red-500"
                        >
                          {language === 'hi' ? 'हटाएं' : 'Clear'}
                        </button>
                      )}
                    </div>
                    <p className="text-[11px] text-tm-text-muted">
                      {language === 'hi'
                        ? 'JPG/PNG अपलोड करें या नीचे इमेज URL पेस्ट करें'
                        : 'Upload JPG/PNG or paste a display picture URL below'}
                    </p>
                  </div>
                </div>

                <label className="block space-y-1">
                  <span className="text-[11px] font-bold text-tm-text-muted flex items-center gap-1">
                    <Link2 className="w-3 h-3 text-tm-accent" />
                    {language === 'hi' ? 'डिस्प्ले पिक्चर URL (Display Picture)' : 'Display Picture URL'}
                  </span>
                  <input
                    type="text"
                    value={editPhotoUrl}
                    onChange={(e) => {
                      setEditPhotoUrl(e.target.value);
                    }}
                    placeholder="https://example.com/avatar.jpg"
                    className="w-full px-3 py-2 rounded-xl bg-tm-surface border border-tm-border text-xs font-medium text-tm-text focus:outline-none focus:border-tm-accent"
                  />
                </label>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <label className="block space-y-1">
                  <span className="text-[11px] font-bold text-tm-text-muted block">
                    {language === 'hi' ? 'पूरा नाम *' : 'Full Name *'}
                  </span>
                  <input
                    type="text"
                    required
                    value={editFullName}
                    onChange={(e) => setEditFullName(e.target.value)}
                    placeholder={language === 'hi' ? 'अपना पूरा नाम लिखें' : 'Enter your full name'}
                    className="w-full px-3 py-2.5 rounded-xl bg-tm-bg border border-tm-border text-sm font-semibold text-tm-text focus:outline-none focus:border-tm-accent"
                  />
                </label>

                <label className="block space-y-1">
                  <span className="text-[11px] font-bold text-tm-text-muted block">
                    {language === 'hi' ? 'पिता / अभिभावक का नाम' : "Father's / Guardian's Name"}
                  </span>
                  <input
                    type="text"
                    value={editFatherName}
                    onChange={(e) => setEditFatherName(e.target.value)}
                    placeholder={language === 'hi' ? 'पिता का नाम लिखें' : "Enter father's name"}
                    className="w-full px-3 py-2.5 rounded-xl bg-tm-bg border border-tm-border text-sm font-semibold text-tm-text focus:outline-none focus:border-tm-accent"
                  />
                </label>

                <label className="block space-y-1">
                  <span className="text-[11px] font-bold text-tm-text-muted block">
                    {language === 'hi' ? 'मोबाइल नंबर' : 'Mobile Number'}
                  </span>
                  <input
                    type="tel"
                    value={editMobile}
                    onChange={(e) => setEditMobile(e.target.value)}
                    placeholder="+91 98XXXXXXXX"
                    className="w-full px-3 py-2.5 rounded-xl bg-tm-bg border border-tm-border text-sm font-semibold text-tm-text focus:outline-none focus:border-tm-accent tabular-nums"
                  />
                </label>

                <label className="block space-y-1">
                  <span className="text-[11px] font-bold text-tm-text-muted block">
                    {language === 'hi' ? 'जन्म तिथि (DOB)' : 'Date of Birth'}
                  </span>
                  <input
                    type="date"
                    value={editDob}
                    onChange={(e) => setEditDob(e.target.value)}
                    className="w-full px-3 py-2.5 rounded-xl bg-tm-bg border border-tm-border text-sm font-semibold text-tm-text focus:outline-none focus:border-tm-accent"
                  />
                </label>

                <SelectDropdown<Gender>
                  label={language === 'hi' ? 'लिंग' : 'Gender'}
                  value={editGender}
                  onChange={setEditGender}
                  options={[
                    { value: 'Male', label: language === 'hi' ? 'पुरुष (Male)' : 'Male' },
                    { value: 'Female', label: language === 'hi' ? 'महिला (Female)' : 'Female' },
                    { value: 'Other', label: language === 'hi' ? 'अन्य (Other)' : 'Other' },
                  ]}
                />

                <SelectDropdown<Category>
                  label={language === 'hi' ? 'श्रेणी / वर्ग' : 'Category'}
                  value={editCategory}
                  onChange={setEditCategory}
                  options={[
                    { value: 'General', label: 'General' },
                    { value: 'OBC', label: 'OBC' },
                    { value: 'SC', label: 'SC' },
                    { value: 'ST', label: 'ST' },
                  ]}
                />

                <SelectDropdown<Qualification>
                  label={language === 'hi' ? 'शैक्षणिक योग्यता' : 'Qualification'}
                  value={editQualification}
                  onChange={setEditQualification}
                  options={[
                    { value: 'B.Ed', label: 'B.Ed' },
                    { value: 'D.El.Ed', label: 'D.El.Ed' },
                    { value: 'B.T.C', label: 'B.T.C' },
                    { value: 'Other', label: language === 'hi' ? 'अन्य (Other)' : 'Other' },
                  ]}
                />

                <SelectDropdown<'Passed' | 'Appearing'>
                  label={language === 'hi' ? 'योग्यता स्थिति' : 'Qualification Status'}
                  value={editQualificationStatus}
                  onChange={setEditQualificationStatus}
                  options={[
                    { value: 'Passed', label: language === 'hi' ? 'उत्तीर्ण (Passed)' : 'Passed' },
                    { value: 'Appearing', label: language === 'hi' ? 'अध्ययनरत (Appearing)' : 'Appearing' },
                  ]}
                />

                <label className="block space-y-1">
                  <span className="text-[11px] font-bold text-tm-text-muted block">
                    {language === 'hi' ? 'उत्तीर्ण वर्ष' : 'Passing Year'}
                  </span>
                  <input
                    type="text"
                    inputMode="numeric"
                    maxLength={4}
                    value={editPassingYear}
                    onChange={(e) => setEditPassingYear(e.target.value.replace(/[^\d]/g, '').slice(0, 4))}
                    placeholder="2024"
                    className="w-full px-3 py-2.5 rounded-xl bg-tm-bg border border-tm-border text-sm font-semibold text-tm-text focus:outline-none focus:border-tm-accent tabular-nums"
                  />
                </label>

                <label className="block space-y-1">
                  <span className="text-[11px] font-bold text-tm-text-muted block">
                    {language === 'hi' ? 'कॉलेज / विश्वविद्यालय' : 'College / University'}
                  </span>
                  <input
                    type="text"
                    value={editInstitution}
                    onChange={(e) => setEditInstitution(e.target.value)}
                    placeholder={language === 'hi' ? 'जैसे: VBSPU Jaunpur' : 'e.g. VBSPU Jaunpur'}
                    className="w-full px-3 py-2.5 rounded-xl bg-tm-bg border border-tm-border text-sm font-semibold text-tm-text focus:outline-none focus:border-tm-accent"
                  />
                </label>

                <SelectDropdown<ExamType>
                  label={language === 'hi' ? 'लक्ष्य परीक्षा' : 'Target Exam'}
                  value={editTargetExam}
                  onChange={setEditTargetExam}
                  options={[
                    { value: 'UPTET', label: 'UPTET' },
                    { value: 'CTET', label: 'CTET' },
                    { value: 'SUPER_TET_PRT', label: 'Super TET PRT' },
                    { value: 'SUPER_TET_JUNIOR', label: 'Super TET Junior' },
                    { value: 'TGT', label: 'UP TGT' },
                    { value: 'PGT', label: 'UP PGT' },
                  ]}
                />

                <SelectDropdown<'Paper 1' | 'Paper 2' | 'Both'>
                  label={language === 'hi' ? 'पेपर स्तर' : 'Target Paper'}
                  value={editTargetPaper}
                  onChange={setEditTargetPaper}
                  options={[
                    { value: 'Both', label: language === 'hi' ? 'दोनों (Paper 1 & 2)' : 'Both Papers' },
                    { value: 'Paper 1', label: 'Paper 1 (Class 1–5)' },
                    { value: 'Paper 2', label: 'Paper 2 (Class 6–8)' },
                  ]}
                />

                <SelectDropdown<'Hindi' | 'English' | 'Bilingual'>
                  label={language === 'hi' ? 'अध्ययन माध्यम' : 'Study Medium'}
                  value={editStudyMedium}
                  onChange={setEditStudyMedium}
                  options={[
                    { value: 'Bilingual', label: language === 'hi' ? 'द्विभाषी (Bilingual)' : 'Bilingual' },
                    { value: 'Hindi', label: language === 'hi' ? 'हिंदी माध्यम' : 'Hindi Medium' },
                    { value: 'English', label: language === 'hi' ? 'अंग्रेजी माध्यम' : 'English Medium' },
                  ]}
                />

                <label className="block space-y-1">
                  <span className="text-[11px] font-bold text-tm-text-muted block">
                    {language === 'hi' ? 'राज्य' : 'State'}
                  </span>
                  <input
                    type="text"
                    value={editStateName}
                    onChange={(e) => setEditStateName(e.target.value)}
                    placeholder="Uttar Pradesh"
                    className="w-full px-3 py-2.5 rounded-xl bg-tm-bg border border-tm-border text-sm font-semibold text-tm-text focus:outline-none focus:border-tm-accent"
                  />
                </label>

                <label className="block space-y-1">
                  <span className="text-[11px] font-bold text-tm-text-muted block">
                    {language === 'hi' ? 'जिला / शहर' : 'District / City'}
                  </span>
                  <input
                    type="text"
                    value={editDistrict}
                    onChange={(e) => setEditDistrict(e.target.value)}
                    placeholder={language === 'hi' ? 'जैसे: जौनपुर, उत्तर प्रदेश' : 'e.g. Jaunpur, Uttar Pradesh'}
                    className="w-full px-3 py-2.5 rounded-xl bg-tm-bg border border-tm-border text-sm font-semibold text-tm-text focus:outline-none focus:border-tm-accent"
                  />
                </label>

                <label className="block space-y-1">
                  <span className="text-[11px] font-bold text-tm-text-muted block">
                    {language === 'hi' ? 'पिनकोड (PIN)' : 'PIN Code'}
                  </span>
                  <input
                    type="text"
                    inputMode="numeric"
                    maxLength={6}
                    value={editPincode}
                    onChange={(e) => setEditPincode(e.target.value.replace(/[^\d]/g, '').slice(0, 6))}
                    placeholder="222001"
                    className="w-full px-3 py-2.5 rounded-xl bg-tm-bg border border-tm-border text-sm font-semibold text-tm-text focus:outline-none focus:border-tm-accent tabular-nums"
                  />
                </label>

                <label className="block space-y-1 sm:col-span-2">
                  <span className="text-[11px] font-bold text-tm-text-muted block">
                    {language === 'hi' ? 'पूरा पता' : 'Correspondence Address'}
                  </span>
                  <input
                    type="text"
                    value={editAddress}
                    onChange={(e) => setEditAddress(e.target.value)}
                    placeholder={language === 'hi' ? 'ग्राम / मोहल्ला, पोस्ट, तहसील' : 'Locality / Village, Post'}
                    className="w-full px-3 py-2.5 rounded-xl bg-tm-bg border border-tm-border text-sm font-semibold text-tm-text focus:outline-none focus:border-tm-accent"
                  />
                </label>
              </div>

              {/* Contact Preferences */}
              <div className="bg-tm-bg p-3.5 rounded-xl border border-tm-border space-y-3">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs font-black text-tm-text flex items-center gap-1.5">
                    <MessageSquare className="w-3.5 h-3.5 text-tm-accent" />
                    <span>{language === 'hi' ? 'संपर्क प्राथमिकताएं (Contact Preferences)' : 'Contact Preferences'}</span>
                  </span>
                </div>

                <SelectDropdown<ContactPreferences['preferredChannel']>
                  label={language === 'hi' ? 'प्राथमिक संपर्क माध्यम' : 'Preferred Contact Channel'}
                  value={editPreferredChannel}
                  onChange={setEditPreferredChannel}
                  options={[
                    { value: 'email', label: language === 'hi' ? 'ईमेल (Email)' : 'Email' },
                    { value: 'sms', label: language === 'hi' ? 'SMS संदेश' : 'SMS' },
                    { value: 'whatsapp', label: 'WhatsApp' },
                  ]}
                />

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-xs">
                  <label className="flex items-center gap-2 p-2 rounded-lg bg-tm-surface border border-tm-border cursor-pointer">
                    <input
                      type="checkbox"
                      checked={editEmailUpdates}
                      onChange={(e) => setEditEmailUpdates(e.target.checked)}
                      className="accent-amber-500 w-4 h-4 rounded"
                    />
                    <span className="font-semibold text-tm-text">
                      {language === 'hi' ? 'ईमेल अपडेट व स्कोर कार्ड' : 'Email Updates & Reports'}
                    </span>
                  </label>

                  <label className="flex items-center gap-2 p-2 rounded-lg bg-tm-surface border border-tm-border cursor-pointer">
                    <input
                      type="checkbox"
                      checked={editSmsAlerts}
                      onChange={(e) => setEditSmsAlerts(e.target.checked)}
                      className="accent-amber-500 w-4 h-4 rounded"
                    />
                    <span className="font-semibold text-tm-text">
                      {language === 'hi' ? 'SMS परीक्षा अलर्ट' : 'SMS Exam Alerts'}
                    </span>
                  </label>

                  <label className="flex items-center gap-2 p-2 rounded-lg bg-tm-surface border border-tm-border cursor-pointer">
                    <input
                      type="checkbox"
                      checked={editWhatsappAlerts}
                      onChange={(e) => setEditWhatsappAlerts(e.target.checked)}
                      className="accent-amber-500 w-4 h-4 rounded"
                    />
                    <span className="font-semibold text-tm-text">
                      {language === 'hi' ? 'WhatsApp नौकरी अलर्ट' : 'WhatsApp Job Alerts'}
                    </span>
                  </label>

                  <label className="flex items-center gap-2 p-2 rounded-lg bg-tm-surface border border-tm-border cursor-pointer">
                    <input
                      type="checkbox"
                      checked={editPushNotifications}
                      onChange={(e) => setEditPushNotifications(e.target.checked)}
                      className="accent-amber-500 w-4 h-4 rounded"
                    />
                    <span className="font-semibold text-tm-text">
                      {language === 'hi' ? 'पुश नोटिफिकेशन' : 'Push Notifications'}
                    </span>
                  </label>
                </div>
              </div>

              {editError && (
                <p className="text-xs font-bold text-red-500 bg-red-500/10 border border-red-500/30 rounded-lg p-2.5">
                  {editError}
                </p>
              )}

              <div className="flex items-center justify-end gap-2 pt-2 border-t border-tm-border">
                <button
                  type="button"
                  disabled={isSavingProfile}
                  onClick={() => setShowEditModal(false)}
                  className="px-4 py-2 rounded-xl border border-tm-border text-xs font-bold text-tm-text-soft hover:bg-tm-bg"
                >
                  {language === 'hi' ? 'रद्द करें' : 'Cancel'}
                </button>
                <button
                  type="submit"
                  disabled={isSavingProfile}
                  className="px-5 py-2 rounded-xl bg-tm-accent hover:bg-tm-accent-hover disabled:opacity-60 text-tm-accent-fg text-xs font-black flex items-center gap-1.5 shadow-md"
                >
                  {isSavingProfile ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <CheckCircle className="w-3.5 h-3.5" />}
                  <span>{language === 'hi' ? 'प्रोफ़ाइल सहेजें' : 'Save Changes'}</span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {showDeleteConfirm && (
        <div
          className="fixed inset-0 z-50 bg-black/80 backdrop-blur-sm flex items-center justify-center p-4"
          onClick={() => !isDeletingAccount && setShowDeleteConfirm(false)}
        >
          <div
            className="bg-tm-surface border-2 border-red-500/60 rounded-2xl max-w-md w-full p-6 space-y-4 shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-xl bg-red-500/15 text-red-500 flex items-center justify-center shrink-0">
                <Trash2 className="w-5 h-5" />
              </div>
              <div>
                <h3 className="text-lg font-black text-tm-text">
                  {language === 'hi' ? 'खाता और डेटा स्थायी रूप से हटाएं?' : 'Delete Account & Data Permanently?'}
                </h3>
                <p className="text-xs text-tm-text-muted">{currentUser.email}</p>
              </div>
            </div>
            <p className="text-xs text-tm-text-soft leading-relaxed">
              {language === 'hi'
                ? 'यह क्रिया आपके प्रोफ़ाइल, बुकमार्क, और परीक्षा प्रगति डेटा को हमारे सर्वर से स्थायी रूप से हटा देगी। इसे वापस नहीं किया जा सकता।'
                : 'This will permanently delete your candidate profile, saved bookmarks, job alert preferences, and stored test telemetry from our servers. This action cannot be undone.'}
            </p>
            {deleteError && (
              <p className="text-xs font-bold text-red-500 bg-red-500/10 border border-red-500/30 rounded-lg p-2.5">
                {deleteError}
              </p>
            )}
            <div className="flex items-center justify-end gap-2 pt-2">
              <button
                type="button"
                disabled={isDeletingAccount}
                onClick={() => setShowDeleteConfirm(false)}
                className="px-4 py-2 rounded-xl border border-tm-border text-xs font-bold text-tm-text-soft hover:bg-tm-bg"
              >
                {language === 'hi' ? 'रद्द करें' : 'Cancel'}
              </button>
              <button
                type="button"
                disabled={isDeletingAccount}
                onClick={async () => {
                  setIsDeletingAccount(true);
                  setDeleteError(null);
                  const res = await deleteOwnAccount();
                  if (!res.success) {
                    setDeleteError(res.message || 'Account deletion failed.');
                    setIsDeletingAccount(false);
                  }
                }}
                className="px-4 py-2 rounded-xl bg-red-600 hover:bg-red-700 disabled:opacity-60 text-white text-xs font-black flex items-center gap-1.5"
              >
                {isDeletingAccount ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Trash2 className="w-3.5 h-3.5" />}
                <span>{language === 'hi' ? 'स्थायी हटाएं' : 'Confirm Delete'}</span>
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

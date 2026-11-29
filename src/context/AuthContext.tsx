import React, { createContext, useContext, useState, useEffect, useRef } from 'react';
import { GoogleAuthProvider, signInWithPopup, signOut } from 'firebase/auth';
import { deleteDoc, doc } from 'firebase/firestore';
import { auth, db } from '../firebase/config';
import { UserProfile, Qualification, Category, Gender, PaymentRecord, ExamType, ContactPreferences, TicketActorPermissions } from '../types';
import {
  getUserProfile,
  saveUserProfile,
  savePaymentRecord,
  findUserByIdentifier,
  checkRegistrationAvailability,
  commitAtomicRegistration,
} from '../firebase/db';
import { detectDeviceAndAppInfo } from '../utils/deviceTelemetry';
import {
  OtpChannel,
  OtpErrorCode,
  SendOtpResult,
  clearAuthSessionToken,
  clearOtpRecord,
  dispatchOtpNotificationAsync,
  ensureDefaultAdminCredential,
  isAdminIdentifier,
  isEmailIdentifier,
  isMobileIdentifier,
  normalizeMobileNumber,
  saveUserCredential,
  verifyOtpCodeAsync,
  verifyUserCredentialWithCloud,
} from '../utils/otpService';
import {
  CLOUD_UPDATED_EVENT,
  initCloudAutoSync,
  STORAGE_KEYS,
  syncUserSessionWithCloud,
} from '../utils/cloudSync';
import {
  ensureVerifiedTicketAuthToken,
  fetchMyTicketAccess,
} from '../services/ticketService';
import { buildClientAuthHeaders } from '../utils/authHeaders';

interface RegisterData {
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
  contactPreferences?: ContactPreferences;
  photoUrl: string;
  password?: string;
  twoFactorEnabled?: boolean;
}

interface AuthContextType {
  currentUser: UserProfile | null;
  pendingUser2FA: UserProfile | null;
  isAdmin: boolean;
  isPro: boolean;
  is2FAVerified: boolean;
  isLoading: boolean;
  isAuthorizedForTests: boolean;
  isAuthorizedTicketStaff: boolean;
  ticketAccess: TicketActorPermissions;
  refreshTicketAccess: () => Promise<TicketActorPermissions>;
  logoutCount: number;
  login: (identifier: string, pass: string) => Promise<{
    success: boolean;
    requires2FA?: boolean;
    isAdminStep2?: boolean;
    targetEmail?: string;
    targetMobile?: string;
    message?: string;
  }>;
  requestLoginOtp: (identifier: string, channel?: OtpChannel) => Promise<{
    success: boolean;
    requiresPasswordFirst?: boolean;
    otpResult?: SendOtpResult;
    message?: string;
  }>;
  completeMobileOtpLogin: (mobile10: string) => Promise<{
    success: boolean;
    user?: UserProfile;
    message?: string;
  }>;
  resendPendingOtp: (channel?: OtpChannel) => Promise<SendOtpResult | null>;
  cancelPending2FA: () => void;
  verify2FA: (code: string) => Promise<boolean>;
  verify2FAWithDetails: (code: string) => Promise<{
    valid: boolean;
    errorCode?: OtpErrorCode;
    remainingAttempts?: number;
    messageHi?: string;
    messageEn?: string;
  }>;
  register: (data: RegisterData) => Promise<{
    success: boolean;
    user?: UserProfile;
    duplicateEmail?: boolean;
    duplicateMobile?: boolean;
    message?: string;
  }>;
  completeRegistrationWithOtp: (
    user: UserProfile,
    otpCode: string,
    pendingPassword?: string
  ) => Promise<{
    success: boolean;
    errorCode?: OtpErrorCode;
    remainingAttempts?: number;
    duplicateEmail?: boolean;
    duplicateMobile?: boolean;
    messageHi?: string;
    messageEn?: string;
  }>;
  requestPasswordResetOtp: (identifier: string, channel?: OtpChannel) => Promise<{
    success: boolean;
    otpResult?: SendOtpResult;
    message?: string;
  }>;
  resetPasswordWithOtp: (identifier: string, otpCode: string, newPassword: string) => Promise<{
    success: boolean;
    errorCode?: OtpErrorCode;
    remainingAttempts?: number;
    messageHi?: string;
    messageEn?: string;
    message?: string;
  }>;
  loginWithGoogle: () => Promise<{ success: boolean; user?: UserProfile; message?: string }>;
  logout: () => void;
  deleteOwnAccount: () => Promise<{ success: boolean; message?: string }>;
  updateProfile: (data: Partial<UserProfile>) => Promise<void>;
  toggle2FA: () => Promise<void>;
  upgradeToPro: (payment: PaymentRecord) => Promise<void>;
}

const AuthContext = createContext<AuthContextType | undefined>(undefined);

// Primary authorized profile for aaravitssolutions@gmail.com
const PRIMARY_USER: UserProfile = {
  uid: 'user-76076ck',
  fullName: 'TET Candidate & Educator',
  email: 'aaravitssolutions@gmail.com',
  mobile: '+917607640067',
  dob: '1996-08-15',
  gender: 'Male',
  category: 'General',
  district: 'Jaunpur, Uttar Pradesh',
  qualification: 'B.Ed',
  photoUrl: '/pwa-192x192.png',
  role: 'admin',
  plan: 'pro',
  twoFactorEnabled: true,
  createdAt: new Date().toISOString()
};

const PENDING_2FA_KEY = 'tet_master_pending_2fa_v1';
const ADMIN_PWD_VERIFIED_KEY = 'tet_master_admin_pwd_v1';

const EMPTY_TICKET_ACCESS: TicketActorPermissions = {
  authenticated: false,
  isAdmin: false,
  isAuthorizedPerson: false,
  canAccessTickets: false,
  canEditTickets: false,
  canAnswerTickets: false,
  canManageStaff: false,
  staffProfile: null,
};

export const AuthProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [currentUser, setCurrentUser] = useState<UserProfile | null>(null);
  const [is2FAVerified, setIs2FAVerified] = useState<boolean>(false);
  const [isLoading, setIsLoading] = useState(true);
  const [ticketAccess, setTicketAccess] = useState<TicketActorPermissions>(EMPTY_TICKET_ACCESS);
  const [pendingUser2FA, setPendingUser2FAState] = useState<UserProfile | null>(() => {
    try {
      const raw = sessionStorage.getItem(PENDING_2FA_KEY);
      return raw ? (JSON.parse(raw) as UserProfile) : null;
    } catch {
      return null;
    }
  });
  const [logoutCount, setLogoutCount] = useState(0);
  const adminPasswordVerifiedRef = useRef<boolean>((() => {
    try {
      return sessionStorage.getItem(ADMIN_PWD_VERIFIED_KEY) === 'true';
    } catch {
      return false;
    }
  })());
  const currentUserRef = useRef<UserProfile | null>(null);

  const setAdminPasswordVerified = (verified: boolean) => {
    adminPasswordVerifiedRef.current = verified;
    try {
      if (verified) {
        sessionStorage.setItem(ADMIN_PWD_VERIFIED_KEY, 'true');
      } else {
        sessionStorage.removeItem(ADMIN_PWD_VERIFIED_KEY);
      }
    } catch {
      // Ignore storage quota errors
    }
  };

  const setPendingUser2FA = (user: UserProfile | null) => {
    setPendingUser2FAState(user);
    try {
      if (user) {
        sessionStorage.setItem(PENDING_2FA_KEY, JSON.stringify(user));
      } else {
        sessionStorage.removeItem(PENDING_2FA_KEY);
      }
    } catch {
      // Ignore storage quota errors
    }
  };

  useEffect(() => {
    currentUserRef.current = currentUser;
  }, [currentUser]);

  // Load session from localStorage, bootstrap admin credentials, and initialize two-way cloud auto-sync
  useEffect(() => {
    ensureDefaultAdminCredential();
    let restoredUser: UserProfile | null = null;
    try {
      const stored = localStorage.getItem('tet_master_session_user');
      const stored2FA = localStorage.getItem('tet_master_2fa_verified');

      if (stored) {
        let parsed: UserProfile = JSON.parse(stored);
        if (parsed.email === 'sharma.candidate@tetmaster.com' || parsed.email === 'support@tetmaster.com') {
          setCurrentUser(null);
          setIs2FAVerified(false);
          localStorage.removeItem('tet_master_session_user');
          localStorage.removeItem('tet_master_2fa_verified');
        } else {
          const isAdminAccount =
            parsed.role === 'admin' ||
            parsed.email === 'aaravitssolutions@gmail.com' ||
            parsed.email === '76076ck@gmail.com' ||
            parsed.email === 'admin@aaravitsolutions.com' ||
            parsed.uid === 'user-76076ck';
          if (isAdminAccount && parsed.email === '76076ck@gmail.com') {
            parsed.email = 'aaravitssolutions@gmail.com';
          }
          if (isAdminAccount && (!parsed.mobile || parsed.mobile.replace(/\s+/g, '') === '+919876543210')) {
            parsed.mobile = '+917607640067';
          }
          const telemetry = detectDeviceAndAppInfo(parsed);
          parsed = {
            ...parsed,
            ...telemetry,
            lastLoginAt: parsed.lastLoginAt || telemetry.lastLoginAt,
          };
          restoredUser = parsed;
          currentUserRef.current = parsed;
          localStorage.setItem('tet_master_session_user', JSON.stringify(parsed));
          void saveUserProfile(parsed);
          setCurrentUser(parsed);
          setIs2FAVerified(stored2FA === 'true');
        }
      } else {
        setCurrentUser(null);
        setIs2FAVerified(false);
      }
    } catch (e) {
      console.warn('Session parse error:', e);
      setCurrentUser(null);
      setIs2FAVerified(false);
    } finally {
      setIsLoading(false);
    }

    const cleanupAutoSync = initCloudAutoSync(() => currentUserRef.current);
    if (restoredUser) {
      void syncUserSessionWithCloud(restoredUser);
    }

    const onCloudUpdated = () => {
      const active = currentUserRef.current;
      if (!active) return;
      try {
        const rawUsers = localStorage.getItem(STORAGE_KEYS.USERS);
        const usersMap = rawUsers ? (JSON.parse(rawUsers) as Record<string, UserProfile>) : {};
        const cloudProfile = usersMap[active.uid];
        if (cloudProfile && JSON.stringify(cloudProfile) !== JSON.stringify(active)) {
          currentUserRef.current = cloudProfile;
          localStorage.setItem(STORAGE_KEYS.SESSION_USER, JSON.stringify(cloudProfile));
          setCurrentUser(cloudProfile);
        }
      } catch {
        // Ignore parse failures
      }
    };

    window.addEventListener(CLOUD_UPDATED_EVENT, onCloudUpdated);
    return () => {
      window.removeEventListener(CLOUD_UPDATED_EVENT, onCloudUpdated);
      cleanupAutoSync();
    };
  }, []);

  const refreshTicketAccess = async (): Promise<TicketActorPermissions> => {
    await ensureVerifiedTicketAuthToken().catch(() => null);
    const access = await fetchMyTicketAccess();
    setTicketAccess(access);
    return access;
  };

  useEffect(() => {
    if (currentUser && is2FAVerified) {
      void refreshTicketAccess();
    } else {
      setTicketAccess(EMPTY_TICKET_ACCESS);
    }
  }, [currentUser?.uid, is2FAVerified]);

  const resolveAdminProfile = async (identifier: string): Promise<UserProfile> => {
    const cleanId = identifier.trim().toLowerCase();
    const existingAdmin = await getUserProfile(PRIMARY_USER.uid);
    return {
      ...PRIMARY_USER,
      ...(existingAdmin || {}),
      email: cleanId.includes('@') ? cleanId : PRIMARY_USER.email,
      mobile: '+917607640067',
      role: 'admin' as const,
    };
  };

  const finalizeVerifiedSession = (user: UserProfile) => {
    const telemetry = detectDeviceAndAppInfo(user);
    const enrichedUser: UserProfile = {
      ...user,
      ...telemetry,
      twoFactorEnabled: true,
      loginCount: (user.loginCount || 0) + 1,
      updatedAt: new Date().toISOString(),
    };
    currentUserRef.current = enrichedUser;
    setCurrentUser(enrichedUser);
    setIs2FAVerified(true);
    localStorage.setItem('tet_master_session_user', JSON.stringify(enrichedUser));
    localStorage.setItem('tet_master_2fa_verified', 'true');
    void saveUserProfile(enrichedUser);
    void refreshTicketAccess().finally(() => {
      void syncUserSessionWithCloud(enrichedUser);
    });
    setPendingUser2FA(null);
  };

  const login = async (identifier: string, pass: string) => {
    const cleanId = identifier.trim().toLowerCase();

    if (isAdminIdentifier(cleanId)) {
      ensureDefaultAdminCredential();
      const credCheck = await verifyUserCredentialWithCloud(cleanId, pass);
      if (credCheck !== true) {
        setAdminPasswordVerified(false);
        setPendingUser2FA(null);
        return {
          success: false,
          message:
            'गलत एडमिन पासवर्ड! कृपया सही एडमिन पासवर्ड दर्ज करें। (पासवर्ड भूलने पर "Forgot Password" से OTP द्वारा रीसेट करें)। / Incorrect Admin Password! Please enter the valid Admin Password first.',
        };
      }
      setAdminPasswordVerified(true);
      const adminProfile = await resolveAdminProfile(cleanId);
      setPendingUser2FA(adminProfile);
      return {
        success: false,
        requires2FA: true,
        isAdminStep2: true,
        targetEmail: adminProfile.email,
        targetMobile: adminProfile.mobile,
      };
    }

    setAdminPasswordVerified(false);
    const matchedUser = await findUserByIdentifier(cleanId);
    if (!matchedUser) {
      return {
        success: false,
        message: 'अभ्यर्थी नहीं मिला। कृपया पहले नया पंजीकरण करें। / Candidate not found. Please complete New Registration first.',
      };
    }

    if (matchedUser.passwordStatus === 'removed') {
      return {
        success: false,
        message:
          'आपका पासवर्ड एडमिन द्वारा हटाया गया है। कृपया "Email / Mobile OTP" से लॉगिन करें या "Forgot Password" द्वारा नया पासवर्ड बनाएं। / Your password was removed by Admin. Please login using Email/Mobile OTP or set a new password via Forgot Password.',
      };
    }

    const credCheck =
      (await verifyUserCredentialWithCloud(cleanId, pass)) ??
      (await verifyUserCredentialWithCloud(matchedUser.email, pass));
    if (credCheck === 'removed') {
      return {
        success: false,
        message:
          'आपका पासवर्ड एडमिन द्वारा हटाया गया है। कृपया "Email / Mobile OTP" से लॉगिन करें या "Forgot Password" द्वारा नया पासवर्ड बनाएं। / Your password was removed by Admin. Please login using Email/Mobile OTP or set a new password via Forgot Password.',
      };
    }
    if (credCheck === false) {
      return {
        success: false,
        message: 'गलत पासवर्ड दर्ज किया गया है। कृपया सही पासवर्ड डालें या "OTP से लॉगिन" का उपयोग करें। / Incorrect password. Try again or use Email/Mobile OTP login.',
      };
    }
    if (credCheck === null && pass.length < 4) {
      return {
        success: false,
        message: 'पासवर्ड कम से कम 4 अक्षरों का होना चाहिए। / Password must be at least 4 characters.',
      };
    }

    setPendingUser2FA(matchedUser);
    return {
      success: false,
      requires2FA: true,
      targetEmail: matchedUser.email,
      targetMobile: matchedUser.mobile,
    };
  };

  const requestLoginOtp = async (identifier: string, channel: OtpChannel = 'both') => {
    const cleanId = identifier.trim().toLowerCase();
    if (!cleanId) {
      return {
        success: false,
        message: 'कृपया अपना ईमेल आईडी या 10-अंकों का मोबाइल नंबर दर्ज करें। / Please enter your Email ID or Mobile number.',
      };
    }

    // Strict Admin Security: Step 1 Password MUST be verified before OTP is dispatched
    if (isAdminIdentifier(cleanId)) {
      setAdminPasswordVerified(false);
      setPendingUser2FA(null);
      return {
        success: false,
        requiresPasswordFirst: true,
        message:
          'एडमिन लॉगिन नियम: पहले एडमिन पासवर्ड सत्यापित करें, उसके बाद OTP सत्यापन होगा। / Admin Security: Please verify your Admin Password FIRST, then complete OTP verification.',
      };
    }

    const matchedUser = await findUserByIdentifier(cleanId);

    if (!matchedUser) {
      return {
        success: false,
        message: 'यह ईमेल/मोबाइल पंजीकृत नहीं है। कृपया पहले नया पंजीकरण करें। / Account not registered. Please complete New Registration first.',
      };
    }

    setPendingUser2FA(matchedUser);
    const otpResult = await dispatchOtpNotificationAsync({
      channel,
      purpose: 'login_2fa',
      recipientEmail: matchedUser.email,
      recipientMobile: matchedUser.mobile,
    });

    if (!otpResult.success) {
      return {
        success: false,
        otpResult,
        message: `${otpResult.messageHi} / ${otpResult.messageEn}`,
      };
    }

    return {
      success: true,
      otpResult,
    };
  };

  const completeMobileOtpLogin = async (
    mobile10: string
  ): Promise<{ success: boolean; user?: UserProfile; message?: string }> => {
    const cleanMobile = normalizeMobileNumber(mobile10);
    if (!cleanMobile) {
      return { success: false, message: 'Invalid Indian mobile number.' };
    }

    if (isAdminIdentifier(cleanMobile)) {
      const adminProfile = await resolveAdminProfile(cleanMobile);
      setAdminPasswordVerified(false);
      finalizeVerifiedSession(adminProfile);
      return { success: true, user: adminProfile };
    }

    const existing = await findUserByIdentifier(cleanMobile);
    if (existing) {
      finalizeVerifiedSession(existing);
      return { success: true, user: existing };
    }

    const telemetry = detectDeviceAndAppInfo(undefined);
    const nowIso = new Date().toISOString();
    const newMobileUser: UserProfile = {
      uid: `cand-${Date.now().toString(36)}-${Math.random().toString(36).substring(2, 8)}`,
      fullName: `TET Aspirant (${cleanMobile.slice(-4)})`,
      email: `${cleanMobile.replace(/[^\d]/g, '')}@mobile.tetmaster.in`,
      mobile: cleanMobile,
      dob: '1998-01-01',
      gender: 'Male',
      category: 'General',
      state: 'Uttar Pradesh',
      district: 'Lucknow',
      qualification: 'B.Ed',
      targetExam: 'UPTET',
      targetPaper: 'Both',
      studyMedium: 'Bilingual',
      photoUrl: '/pwa-192x192.png',
      role: 'candidate',
      plan: 'free',
      twoFactorEnabled: true,
      ...telemetry,
      loginCount: 0,
      createdAt: nowIso,
      updatedAt: nowIso,
    };

    finalizeVerifiedSession(newMobileUser);
    return { success: true, user: newMobileUser };
  };

  const resendPendingOtp = async (channel: OtpChannel = 'both'): Promise<SendOtpResult | null> => {
    const targetUser = pendingUser2FA || currentUser;
    if (!targetUser) return null;
    const isAdminTarget =
      targetUser.role === 'admin' ||
      isAdminIdentifier(targetUser.email) ||
      isAdminIdentifier(targetUser.mobile);
    if (isAdminTarget && !adminPasswordVerifiedRef.current && !currentUser) {
      return null;
    }
    if (!pendingUser2FA) setPendingUser2FA(targetUser);
    return dispatchOtpNotificationAsync({
      channel,
      purpose: 'login_2fa',
      recipientEmail: targetUser.email,
      recipientMobile: targetUser.mobile,
    });
  };

  const cancelPending2FA = () => {
    clearOtpRecord();
    setAdminPasswordVerified(false);
    setPendingUser2FA(null);
  };

  const verify2FAWithDetails = async (code: string) => {
    const targetUser = pendingUser2FA || currentUser;
    if (!targetUser) {
      return {
        valid: false,
        errorCode: 'SESSION_EXPIRED' as OtpErrorCode,
        messageHi: 'सत्र समाप्त हो गया है। कृपया फिर से लॉगिन करें।',
        messageEn: 'Verification session expired. Please login again.',
      };
    }
    const isAdminTarget =
      targetUser.role === 'admin' ||
      isAdminIdentifier(targetUser.email) ||
      isAdminIdentifier(targetUser.mobile);
    if (isAdminTarget && !adminPasswordVerifiedRef.current && !currentUser) {
      return {
        valid: false,
        errorCode: 'ADMIN_PASSWORD_REQUIRED' as OtpErrorCode,
        messageHi: 'एडमिन लॉगिन के लिए पहले पासवर्ड सत्यापित करना अनिवार्य है।',
        messageEn: 'Admin password must be verified first before OTP verification.',
      };
    }
    const result = await verifyOtpCodeAsync(code, 'login_2fa');
    if (!result.valid) {
      return {
        valid: false,
        errorCode: result.errorCode,
        remainingAttempts: result.remainingAttempts,
        messageHi: result.messageHi,
        messageEn: result.messageEn,
      };
    }
    setAdminPasswordVerified(false);
    finalizeVerifiedSession(targetUser);
    return {
      valid: true,
      messageHi: result.messageHi || 'OTP सफलतापूर्वक सत्यापित! प्रवेश किया जा रहा है...',
      messageEn: result.messageEn || 'OTP verified successfully! Entering portal...',
    };
  };

  const verify2FA = async (code: string): Promise<boolean> => {
    const res = await verify2FAWithDetails(code);
    return res.valid;
  };

  const register = async (
    data: RegisterData
  ): Promise<{
    success: boolean;
    user?: UserProfile;
    duplicateEmail?: boolean;
    duplicateMobile?: boolean;
    message?: string;
  }> => {
    const cleanEmail = data.email.trim().toLowerCase();
    const cleanMobile = normalizeMobileNumber(data.mobile);

    if (!data.fullName.trim()) {
      return {
        success: false,
        message: 'कृपया अपना पूरा नाम दर्ज करें। / Please enter your full name.',
      };
    }
    if (!isEmailIdentifier(cleanEmail)) {
      return {
        success: false,
        message: 'कृपया मान्य ईमेल आईडी दर्ज करें। / Please enter a valid Email ID.',
      };
    }
    if (!isMobileIdentifier(cleanMobile)) {
      return {
        success: false,
        message: 'कृपया 10-अंकों का मान्य मोबाइल नंबर दर्ज करें। / Please enter a valid 10-digit Mobile number.',
      };
    }
    if (data.password && data.password.length < 6) {
      return {
        success: false,
        message: 'पासवर्ड कम से कम 6 अक्षरों का होना चाहिए। / Password must be at least 6 characters.',
      };
    }

    // Strict CIA Integrity Guard: Never allow duplicate Email ID or Mobile Number or Admin hijacking
    const availability = await checkRegistrationAvailability(cleanEmail, cleanMobile);
    if (!availability.available) {
      return {
        success: false,
        duplicateEmail: availability.duplicateEmail,
        duplicateMobile: availability.duplicateMobile,
        message: `${availability.messageHi || ''} / ${availability.messageEn || 'Email ID or Mobile Number already exists.'}`,
      };
    }

    const telemetry = detectDeviceAndAppInfo(undefined);

    const candidateDraft: UserProfile = {
      uid: `cand-${Date.now().toString(36)}-${Math.random().toString(36).substring(2, 8)}`,
      fullName: data.fullName.trim(),
      fatherName: data.fatherName?.trim() || undefined,
      email: cleanEmail,
      mobile: cleanMobile || data.mobile.trim(),
      dob: data.dob,
      gender: data.gender,
      category: data.category,
      state: data.state?.trim() || 'Uttar Pradesh',
      district: data.district.trim(),
      pincode: data.pincode?.trim() || undefined,
      address: data.address?.trim() || undefined,
      qualification: data.qualification,
      qualificationStatus: data.qualificationStatus || 'Passed',
      passingYear: data.passingYear?.trim() || undefined,
      institution: data.institution?.trim() || undefined,
      targetExam: data.targetExam || 'UPTET',
      targetPaper: data.targetPaper || 'Both',
      studyMedium: data.studyMedium || 'Bilingual',
      contactPreferences: data.contactPreferences || {
        emailUpdates: true,
        smsAlerts: true,
        whatsappAlerts: true,
        pushNotifications: true,
        preferredChannel: 'email',
      },
      photoUrl: data.photoUrl || '/pwa-192x192.png',
      role: 'candidate',
      plan: 'free',
      twoFactorEnabled: true,
      ...telemetry,
      loginCount: 0,
      passwordStatus: data.password ? 'active' : undefined,
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    };

    // Defer permanent DB commit until OTP passes in completeRegistrationWithOtp
    setPendingUser2FA(candidateDraft);

    return {
      success: true,
      user: candidateDraft,
      message: 'ईमेल व मोबाइल उपलब्ध हैं! अब OTP सत्यापित करके पंजीकरण पूर्ण करें। / Email & Mobile verified unique! Verify OTP to complete registration.',
    };
  };

  const completeRegistrationWithOtp = async (
    user: UserProfile,
    otpCode: string,
    pendingPassword?: string
  ) => {
    const result = await verifyOtpCodeAsync(otpCode, 'register_verify');
    if (!result.valid) {
      return {
        success: false,
        errorCode: result.errorCode,
        remainingAttempts: result.remainingAttempts,
        messageHi: result.messageHi,
        messageEn: result.messageEn,
      };
    }

    const commitRes = await commitAtomicRegistration(user, pendingPassword);
    if (!commitRes.ok || !commitRes.user) {
      setPendingUser2FA(null);
      return {
        success: false,
        duplicateEmail: commitRes.duplicateEmail,
        duplicateMobile: commitRes.duplicateMobile,
        messageHi: commitRes.messageHi || 'यह ईमेल आईडी या मोबाइल नंबर पहले से डेटाबेस में पंजीकृत है।',
        messageEn: commitRes.messageEn || 'This Email ID or Mobile Number already exists in our database.',
      };
    }

    finalizeVerifiedSession(commitRes.user);
    return {
      success: true,
      messageHi: result.messageHi || 'OTP सत्यापित! आपका खाता सक्रिय हो गया है।',
      messageEn: result.messageEn || 'OTP verified! Your account is now active.',
    };
  };

  const requestPasswordResetOtp = async (identifier: string, channel: OtpChannel = 'both') => {
    const cleanId = identifier.trim().toLowerCase();
    const matched = isAdminIdentifier(cleanId)
      ? await resolveAdminProfile(cleanId)
      : await findUserByIdentifier(cleanId);

    if (!matched) {
      return {
        success: false,
        message: 'यह ईमेल या मोबाइल नंबर पंजीकृत नहीं है। / Email or Mobile number is not registered.',
      };
    }

    const otpResult = await dispatchOtpNotificationAsync({
      channel,
      purpose: 'password_reset',
      recipientEmail: matched.email,
      recipientMobile: matched.mobile,
    });

    if (!otpResult.success) {
      return {
        success: false,
        otpResult,
        message: `${otpResult.messageHi} / ${otpResult.messageEn}`,
      };
    }

    return { success: true, otpResult };
  };

  const resetPasswordWithOtp = async (identifier: string, otpCode: string, newPassword: string) => {
    if (newPassword.length < 6) {
      return {
        success: false,
        messageHi: 'नया पासवर्ड कम से कम 6 अक्षरों का होना चाहिए।',
        messageEn: 'New password must be at least 6 characters.',
        message: 'नया पासवर्ड कम से कम 6 अक्षरों का होना चाहिए। / New password must be at least 6 characters.',
      };
    }

    const otpCheck = await verifyOtpCodeAsync(otpCode, 'password_reset');
    if (!otpCheck.valid) {
      return {
        success: false,
        errorCode: otpCheck.errorCode,
        remainingAttempts: otpCheck.remainingAttempts,
        messageHi: otpCheck.messageHi,
        messageEn: otpCheck.messageEn,
        message: `${otpCheck.messageHi} / ${otpCheck.messageEn}`,
      };
    }

    const cleanId = identifier.trim().toLowerCase();
    const matched = isAdminIdentifier(cleanId)
      ? await resolveAdminProfile(cleanId)
      : await findUserByIdentifier(cleanId);

    if (!matched) {
      return {
        success: false,
        message: 'अभ्यर्थी खाता नहीं मिला। / Candidate account not found.',
      };
    }

    saveUserCredential(matched.email, matched.mobile, newPassword);
    await saveUserProfile({
      ...matched,
      passwordStatus: 'active',
      passwordUpdatedAt: new Date().toISOString(),
      passwordUpdatedBy: matched.email,
    });
    return {
      success: true,
      message: 'पासवर्ड सफलतापूर्वक रीसेट हो गया! कृपया अब नए पासवर्ड से लॉगिन करें। / Password reset successful! Please login with your new password.',
    };
  };

  const loginWithGoogle = async (): Promise<{ success: boolean; user?: UserProfile; message?: string }> => {
    try {
      const provider = new GoogleAuthProvider();
      provider.setCustomParameters({ prompt: 'select_account' });
      const cred = await signInWithPopup(auth, provider);
      const fbUser = cred.user;
      const cleanEmail = (fbUser.email || '').trim().toLowerCase();
      const isAdminAccount = isAdminIdentifier(cleanEmail);

      const cleanMobile = fbUser.phoneNumber ? normalizeMobileNumber(fbUser.phoneNumber) : '';
      const existingByUid = await getUserProfile(fbUser.uid);
      const existingByEmail = cleanEmail ? await findUserByIdentifier(cleanEmail) : null;
      const existing = existingByUid || existingByEmail;

      if (!existing && cleanEmail) {
        const conflictCheck = await checkRegistrationAvailability(cleanEmail, cleanMobile);
        if (!conflictCheck.available) {
          return {
            success: false,
            message: `${conflictCheck.messageHi || ''} / ${conflictCheck.messageEn || 'Email ID or Mobile Number already exists.'}`,
          };
        }
      }

      const resolvedUid = existing?.uid || fbUser.uid;
      const profile: UserProfile = {
        uid: resolvedUid,
        fullName: existing?.fullName || fbUser.displayName || 'TET Aspirant',
        fatherName: existing?.fatherName,
        email: cleanEmail || existing?.email || '',
        mobile: existing?.mobile || cleanMobile || (isAdminAccount ? '+917607640067' : ''),
        dob: existing?.dob || '1998-01-01',
        gender: existing?.gender || 'Male',
        category: existing?.category || 'General',
        state: existing?.state || 'Uttar Pradesh',
        district: existing?.district || 'Lucknow, Uttar Pradesh',
        pincode: existing?.pincode,
        address: existing?.address,
        qualification: existing?.qualification || 'B.Ed',
        qualificationStatus: existing?.qualificationStatus || 'Passed',
        passingYear: existing?.passingYear,
        institution: existing?.institution,
        targetExam: existing?.targetExam || 'UPTET',
        targetPaper: existing?.targetPaper || 'Both',
        studyMedium: existing?.studyMedium || 'Bilingual',
        contactPreferences: existing?.contactPreferences,
        photoUrl:
          fbUser.photoURL ||
          existing?.photoUrl ||
          '/pwa-192x192.png',
        role: isAdminAccount ? 'admin' : existing?.role || 'candidate',
        plan: isAdminAccount ? 'pro' : existing?.plan || 'free',
        twoFactorEnabled: true,
        loginCount: existing?.loginCount || 0,
        createdAt: existing?.createdAt || new Date().toISOString(),
        updatedAt: new Date().toISOString(),
      };

      finalizeVerifiedSession(profile);
      return { success: true, user: profile };
    } catch (err: any) {
      const code = err?.code || '';
      if (code === 'auth/popup-closed-by-user' || code === 'auth/cancelled-popup-request') {
        return {
          success: false,
          message: 'Google Sign-In cancelled. Please try again or use Email / Mobile OTP.',
        };
      }
      return {
        success: false,
        message: err?.message || 'Google Sign-In failed. Please use Email / Mobile OTP login.',
      };
    }
  };

  const logout = () => {
    clearOtpRecord();
    clearAuthSessionToken();
    setAdminPasswordVerified(false);
    currentUserRef.current = null;
    signOut(auth).catch(() => {});
    setCurrentUser(null);
    setIs2FAVerified(false);
    setTicketAccess(EMPTY_TICKET_ACCESS);
    setPendingUser2FA(null);
    localStorage.removeItem('tet_master_session_user');
    localStorage.removeItem('tet_master_2fa_verified');
    setLogoutCount(c => c + 1);
  };

  const deleteOwnAccount = async (): Promise<{ success: boolean; message?: string }> => {
    const active = currentUserRef.current || currentUser;
    if (!active) {
      return { success: false, message: 'No active session found.' };
    }
    if (
      active.role === 'admin' ||
      active.uid === 'user-76076ck' ||
      isAdminIdentifier(active.email) ||
      isAdminIdentifier(active.mobile)
    ) {
      return {
        success: false,
        message: 'Primary administrator accounts cannot be self-deleted from profile settings.',
      };
    }

    try {
      const headers = await buildClientAuthHeaders();
      const resp = await fetch('/api/cloud/delete-account', {
        method: 'POST',
        headers,
        body: JSON.stringify({
          uid: active.uid,
          email: active.email,
          mobile: active.mobile,
        }),
      });
      const json = await resp.json().catch(() => ({}));
      if (!resp.ok || json?.ok === false) {
        return { success: false, message: json?.error || 'Could not delete account on server.' };
      }

      if (auth.currentUser?.uid) {
        await deleteDoc(doc(db, 'users', auth.currentUser.uid)).catch(() => {});
      }

      try {
        const rawUsers = localStorage.getItem(STORAGE_KEYS.USERS);
        if (rawUsers) {
          const usersMap = JSON.parse(rawUsers) as Record<string, UserProfile>;
          delete usersMap[active.uid];
          localStorage.setItem(STORAGE_KEYS.USERS, JSON.stringify(usersMap));
        }
      } catch {
        // Ignore local cache cleanup errors
      }

      logout();
      return { success: true };
    } catch (err) {
      return {
        success: false,
        message: err instanceof Error ? err.message : 'Account deletion failed. Please try again.',
      };
    }
  };

  const updateProfile = async (data: Partial<UserProfile>) => {
    if (!currentUser) return;
    const nextEmail = (data.email ?? currentUser.email).trim().toLowerCase();
    const nextMobile = normalizeMobileNumber(data.mobile ?? currentUser.mobile);
    if (data.email !== undefined || data.mobile !== undefined) {
      const conflictCheck = await checkRegistrationAvailability(nextEmail, nextMobile, currentUser.uid);
      if (!conflictCheck.available) {
        throw new Error(
          `${conflictCheck.messageHi || ''} / ${conflictCheck.messageEn || 'Email ID or Mobile Number already belongs to another account.'}`
        );
      }
    }
    const mergedContactPrefs = data.contactPreferences
      ? {
          emailUpdates: data.contactPreferences.emailUpdates ?? currentUser.contactPreferences?.emailUpdates ?? true,
          smsAlerts: data.contactPreferences.smsAlerts ?? currentUser.contactPreferences?.smsAlerts ?? true,
          whatsappAlerts: data.contactPreferences.whatsappAlerts ?? currentUser.contactPreferences?.whatsappAlerts ?? false,
          pushNotifications: data.contactPreferences.pushNotifications ?? currentUser.contactPreferences?.pushNotifications ?? true,
          preferredChannel: data.contactPreferences.preferredChannel ?? currentUser.contactPreferences?.preferredChannel ?? ('email' as const),
        }
      : currentUser.contactPreferences;

    const updated: UserProfile = {
      ...currentUser,
      ...data,
      email: nextEmail,
      mobile: nextMobile || currentUser.mobile,
      contactPreferences: mergedContactPrefs,
      updatedAt: new Date().toISOString(),
    };
    currentUserRef.current = updated;
    setCurrentUser(updated);
    localStorage.setItem('tet_master_session_user', JSON.stringify(updated));
    await saveUserProfile(updated);
    await syncUserSessionWithCloud(updated).catch(() => {});
  };

  const toggle2FA = async () => {
    if (!currentUser) return;
    await updateProfile({ twoFactorEnabled: !currentUser.twoFactorEnabled });
  };

  const upgradeToPro = async (payment: PaymentRecord) => {
    const activeUser = currentUserRef.current || currentUser;
    if (!activeUser) {
      throw new Error(
        'PRO प्लान सक्रिय करने के लिए कृपया पहले लॉगिन या नया पंजीकरण करें। / Please login or complete registration before activating PRO.'
      );
    }

    let verifiedRecord: PaymentRecord = {
      ...payment,
      userId: activeUser.uid,
      userEmail: activeUser.email,
      userName: activeUser.fullName,
    };

    if (typeof navigator === 'undefined' || navigator.onLine) {
      try {
        const headers = await buildClientAuthHeaders();
        const res = await fetch('/api/payments/verify', {
          method: 'POST',
          headers,
          body: JSON.stringify(verifiedRecord),
        });
        const body = await res.json().catch(() => ({}));
        if (!res.ok || body?.ok === false) {
          throw new Error(
            body?.errorHi && body?.errorEn
              ? `${body.errorHi} / ${body.errorEn}`
              : body?.errorEn || body?.errorHi || 'Payment verification failed.'
          );
        }
        if (body?.payment?.id) {
          verifiedRecord = body.payment as PaymentRecord;
        }
      } catch (err: any) {
        // Re-throw explicit validation/conflict errors from server; allow offline local fallback only on network failure
        if (err instanceof Error && !/failed to fetch|networkerror|network request failed/i.test(err.message)) {
          throw err;
        }
      }
    }

    await savePaymentRecord(verifiedRecord);
    const updatedUser: UserProfile = {
      ...activeUser,
      plan: 'pro',
      updatedAt: new Date().toISOString(),
    };
    currentUserRef.current = updatedUser;
    setCurrentUser(updatedUser);
    localStorage.setItem('tet_master_session_user', JSON.stringify(updatedUser));
    await saveUserProfile(updatedUser);
    void syncUserSessionWithCloud(updatedUser);
  };

  const isPro = currentUser?.role === 'admin' || currentUser?.plan === 'pro' || currentUser?.email === 'aaravitssolutions@gmail.com' || currentUser?.email === 'admin@aaravitsolutions.com';

  return (
    <AuthContext.Provider
      value={{
        currentUser,
        pendingUser2FA,
        isAdmin: currentUser?.role === 'admin' || currentUser?.email === 'admin@aaravitsolutions.com' || currentUser?.email === 'aaravitssolutions@gmail.com',
        isPro: Boolean(isPro),
        is2FAVerified,
        isLoading,
        isAuthorizedForTests: Boolean(currentUser && is2FAVerified),
        isAuthorizedTicketStaff: Boolean(ticketAccess.isAuthorizedPerson),
        ticketAccess,
        refreshTicketAccess,
        logoutCount,
        login,
        requestLoginOtp,
        completeMobileOtpLogin,
        resendPendingOtp,
        cancelPending2FA,
        verify2FA,
        verify2FAWithDetails,
        register,
        completeRegistrationWithOtp,
        requestPasswordResetOtp,
        resetPasswordWithOtp,
        loginWithGoogle,
        logout,
        deleteOwnAccount,
        updateProfile,
        toggle2FA,
        upgradeToPro,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
};

export const useAuth = () => {
  const context = useContext(AuthContext);
  if (!context) {
    throw new Error('useAuth must be used within an AuthProvider');
  }
  return context;
};

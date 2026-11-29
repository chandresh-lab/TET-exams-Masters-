import React, { useState, useEffect, useRef } from 'react';
import {
  X,
  LogIn,
  UserPlus,
  KeyRound,
  ShieldCheck,
  Upload,
  Phone,
  Mail,
  AlertCircle,
  CheckCircle2,
  RefreshCw,
  Send,
  Smartphone,
  Sparkles,
  Eye,
  EyeOff,
  Copy,
  Check,
  Clock,
  Loader2,
  GraduationCap,
  MapPin,
  Bell,
  Target,
  User,
  MessageSquare
} from 'lucide-react';
import { useLanguage } from '../context/LanguageContext';
import { useAuth } from '../context/AuthContext';
import { useToast } from './ToastContext';
import { OtpDigitInput } from './OtpDigitInput';
import { Gender, Category, Qualification, UserProfile, ExamType } from '../types';
import {
  OtpChannel,
  OtpErrorCode,
  SendOtpResult,
  cleanIndian10Digits,
  dispatchOtpNotificationAsync,
  getActiveOtpPreview,
  isAdminIdentifier,
  isEmailIdentifier,
  isMobileIdentifier,
  sendMobileOtp,
  verifyMobileOtp,
} from '../utils/otpService';
import { SelectDropdown } from './DropdownMenu';
import { CircularAvatar } from './CircularAvatar';

interface AuthModalProps {
  isOpen: boolean;
  onClose: () => void;
  initialMode?: 'login' | 'register' | '2fa';
  alertNotice?: string | null;
}

type OtpFeedbackState =
  | { status: 'idle' }
  | { status: 'verifying'; message: string }
  | { status: 'verified'; message: string }
  | {
      status: 'error';
      errorCode?: OtpErrorCode;
      message: string;
      remainingAttempts?: number;
      canResendNow?: boolean;
      needsRelogin?: boolean;
    };

export const AuthModal: React.FC<AuthModalProps> = ({
  isOpen,
  onClose,
  initialMode = 'login',
  alertNotice = null
}) => {
  const { t, language } = useLanguage();
  const { showToast } = useToast();
  const {
    login,
    requestLoginOtp,
    completeMobileOtpLogin,
    resendPendingOtp,
    cancelPending2FA,
    verify2FAWithDetails,
    register,
    completeRegistrationWithOtp,
    requestPasswordResetOtp,
    resetPasswordWithOtp,
    loginWithGoogle,
    pendingUser2FA,
  } = useAuth();

  const [mode, setMode] = useState<'login' | 'register' | 'forgot' | '2fa' | 'register_otp'>(initialMode);
  const [loginMethod, setLoginMethod] = useState<'mobile_otp' | 'email_otp' | 'password'>('mobile_otp');
  const [otpChannel, setOtpChannel] = useState<OtpChannel>('both');

  // Dedicated +91 Mobile OTP flow state
  const [mobileInput, setMobileInput] = useState('');
  const [mobileOtpStage, setMobileOtpStage] = useState<'enter_phone' | 'enter_otp' | 'verified'>('enter_phone');
  const [mobileOtpCode, setMobileOtpCode] = useState('');
  const [mobileBackendError, setMobileBackendError] = useState<string | null>(null);
  const [mobileRemainingAttempts, setMobileRemainingAttempts] = useState<number | undefined>(undefined);
  const [mobileFallbackSuggested, setMobileFallbackSuggested] = useState(false);

  // Login fields (Email OTP / Password)
  const [identifier, setIdentifier] = useState('');
  const [password, setPassword] = useState('');

  // OTP Verification fields & state
  const [twoFactorCode, setTwoFactorCode] = useState('');
  const [activeOtpInfo, setActiveOtpInfo] = useState<SendOtpResult | null>(null);
  const [resendCooldown, setResendCooldown] = useState(0);
  const [otpSecondsLeft, setOtpSecondsLeft] = useState(0);
  const [otpCopied, setOtpCopied] = useState(false);
  const [registeredPendingUser, setRegisteredPendingUser] = useState<UserProfile | null>(null);

  // Forgot password fields
  const [forgotIdentifier, setForgotIdentifier] = useState('');
  const [forgotStep, setForgotStep] = useState<'request' | 'verify' | 'done'>('request');
  const [forgotOtpCode, setForgotOtpCode] = useState('');
  const [newResetPassword, setNewResetPassword] = useState('');

  // Registration Form Fields
  const [fullName, setFullName] = useState('');
  const [fatherName, setFatherName] = useState('');
  const [email, setEmail] = useState('');
  const [mobile, setMobile] = useState('');
  const [dob, setDob] = useState('1998-07-20');
  const [gender, setGender] = useState<Gender>('Male');
  const [category, setCategory] = useState<Category>('OBC');
  const [stateName, setStateName] = useState('Uttar Pradesh');
  const [district, setDistrict] = useState('Jaunpur');
  const [pincode, setPincode] = useState('');
  const [address, setAddress] = useState('');
  const [qualification, setQualification] = useState<Qualification>('B.Ed');
  const [qualificationStatus, setQualificationStatus] = useState<'Passed' | 'Appearing'>('Passed');
  const [passingYear, setPassingYear] = useState('2024');
  const [institution, setInstitution] = useState('');
  const [targetExam, setTargetExam] = useState<ExamType>('UPTET');
  const [targetPaper, setTargetPaper] = useState<'Paper 1' | 'Paper 2' | 'Both'>('Both');
  const [studyMedium, setStudyMedium] = useState<'Hindi' | 'English' | 'Bilingual'>('Bilingual');
  const [regEmailUpdates, setRegEmailUpdates] = useState(true);
  const [regSmsAlerts, setRegSmsAlerts] = useState(true);
  const [regWhatsappAlerts, setRegWhatsappAlerts] = useState(true);
  const [regPushNotifications, setRegPushNotifications] = useState(true);
  const [photoUrl, setPhotoUrl] = useState('/pwa-192x192.png');
  const [regPassword, setRegPassword] = useState('');
  const [confirmRegPassword, setConfirmRegPassword] = useState('');
  const [showRegPassword, setShowRegPassword] = useState(false);
  const [showConfirmRegPassword, setShowConfirmRegPassword] = useState(false);
  const [showResetPassword, setShowResetPassword] = useState(false);

  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [successMessage, setSuccessMessage] = useState<string | null>(null);
  const [otpFeedback, setOtpFeedback] = useState<OtpFeedbackState>({ status: 'idle' });
  const [duplicateField, setDuplicateField] = useState<'email' | 'mobile' | 'both' | null>(null);
  const [isLoading, setIsLoading] = useState(false);
  const wasOpenRef = useRef(false);
  const otpInputRef = useRef<HTMLInputElement | null>(null);
  const successCloseTimerRef = useRef<number | null>(null);

  const isAdminInput = isAdminIdentifier(identifier);
  const isAdmin2FAPending = Boolean(
    pendingUser2FA &&
      (pendingUser2FA.role === 'admin' ||
        isAdminIdentifier(pendingUser2FA.email) ||
        isAdminIdentifier(pendingUser2FA.mobile))
  );
  const isValidMobile10 = /^\d{10}$/.test(mobileInput);

  // Only initialize modal state when transitioning from closed -> open (prevents resetting active OTP mid-flow)
  useEffect(() => {
    const justOpened = isOpen && !wasOpenRef.current;
    wasOpenRef.current = isOpen;
    if (!isOpen && successCloseTimerRef.current !== null) {
      window.clearTimeout(successCloseTimerRef.current);
      successCloseTimerRef.current = null;
    }
    if (!justOpened) return;

    setMode(initialMode);
    setErrorMessage(alertNotice);
    setSuccessMessage(null);
    setOtpFeedback({ status: 'idle' });
    setTwoFactorCode('');
    setMobileOtpStage('enter_phone');
    setMobileOtpCode('');
    setMobileBackendError(null);
    setMobileRemainingAttempts(undefined);
    setMobileFallbackSuggested(false);
    setForgotStep('request');
    setForgotOtpCode('');
    setNewResetPassword('');
    setConfirmRegPassword('');
    setShowConfirmRegPassword(false);
    setOtpCopied(false);

    if (initialMode === '2fa') {
      const existingOtp = getActiveOtpPreview('login_2fa');
      if (existingOtp) {
        setActiveOtpInfo(existingOtp);
      } else {
        void resendPendingOtp(otpChannel).then((sent) => {
          if (sent && sent.success) {
            setActiveOtpInfo(sent);
            setResendCooldown(30);
          } else if (sent && !sent.success) {
            setOtpFeedback({
              status: 'error',
              errorCode: sent.errorCode,
              message: language === 'hi' ? sent.messageHi : sent.messageEn,
              canResendNow: sent.errorCode !== 'RATE_LIMITED',
            });
          } else {
            setOtpFeedback({
              status: 'error',
              errorCode: 'SESSION_EXPIRED',
              message:
                language === 'hi'
                  ? 'सत्र समाप्त हो गया है। कृपया पुनः लॉगिन करें।'
                  : 'Verification session expired. Please return to login.',
              needsRelogin: true,
            });
          }
        });
      }
    }
  }, [isOpen, initialMode, alertNotice]);

  useEffect(() => {
    return () => {
      if (successCloseTimerRef.current !== null) {
        window.clearTimeout(successCloseTimerRef.current);
      }
    };
  }, []);

  useEffect(() => {
    if (resendCooldown <= 0) return;
    const timer = setTimeout(() => setResendCooldown(c => Math.max(0, c - 1)), 1000);
    return () => clearTimeout(timer);
  }, [resendCooldown]);

  useEffect(() => {
    if (!activeOtpInfo?.expiresAt) {
      setOtpSecondsLeft(0);
      return;
    }
    const updateRemaining = () => {
      const rem = Math.max(0, Math.ceil((activeOtpInfo.expiresAt - Date.now()) / 1000));
      setOtpSecondsLeft(rem);
      if (rem === 0) {
        setResendCooldown(0);
      }
    };
    updateRemaining();
    const interval = window.setInterval(updateRemaining, 1000);
    return () => window.clearInterval(interval);
  }, [activeOtpInfo]);

  if (!isOpen) return null;

  const handlePhotoUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      const reader = new FileReader();
      reader.onloadend = () => {
        setPhotoUrl(reader.result as string);
      };
      reader.readAsDataURL(file);
    }
  };

  const switchMode = (next: 'login' | 'register' | 'forgot' | '2fa' | 'register_otp') => {
    if (successCloseTimerRef.current !== null) {
      window.clearTimeout(successCloseTimerRef.current);
      successCloseTimerRef.current = null;
    }
    setErrorMessage(null);
    setSuccessMessage(null);
    setOtpFeedback({ status: 'idle' });
    setDuplicateField(null);
    setOtpCopied(false);
    setMobileBackendError(null);
    setMobileRemainingAttempts(undefined);
    if (next === 'login' || next === 'register') {
      setTwoFactorCode('');
      setForgotOtpCode('');
      setActiveOtpInfo(null);
      setMobileOtpStage('enter_phone');
      setMobileOtpCode('');
    }
    if (next !== 'register') {
      setConfirmRegPassword('');
      setShowConfirmRegPassword(false);
    }
    setMode(next);
  };

  const handleGoogleSignIn = async () => {
    setErrorMessage(null);
    setSuccessMessage(null);
    setIsLoading(true);
    try {
      const res = await loginWithGoogle();
      if (res.success) {
        onClose();
      } else {
        setErrorMessage(res.message || 'Google Sign-In failed');
      }
    } finally {
      setIsLoading(false);
    }
  };

  // Password login -> dispatches Email/Mobile 2FA OTP
  const handlePasswordLoginSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMessage(null);
    setSuccessMessage(null);
    setIsLoading(true);

    try {
      const res = await login(identifier, password);
      if (res.success) {
        onClose();
      } else if (res.requires2FA) {
        const sent = await dispatchOtpNotificationAsync({
          channel: otpChannel,
          purpose: 'login_2fa',
          recipientEmail: res.targetEmail,
          recipientMobile: res.targetMobile,
        });
        if (!sent.success) {
          setErrorMessage(language === 'hi' ? sent.messageHi : sent.messageEn);
          return;
        }
        setActiveOtpInfo(sent);
        setResendCooldown(30);
        setTwoFactorCode('');
        setSuccessMessage(null);
        setOtpFeedback({ status: 'idle' });
        setMode('2fa');
      } else {
        setErrorMessage(res.message || 'Login failed');
      }
    } catch (err: any) {
      setErrorMessage(err.message || 'Error occurred');
    } finally {
      setIsLoading(false);
    }
  };

  // Dedicated Mobile OTP Send (Fast2SMS Primary + Twilio Backup)
  const handleSendMobileOtp = async (e?: React.FormEvent) => {
    e?.preventDefault();
    const cleaned = cleanIndian10Digits(mobileInput);
    if (!/^\d{10}$/.test(cleaned)) {
      setMobileBackendError('Please enter a valid 10-digit Indian mobile number.');
      return;
    }
    setErrorMessage(null);
    setMobileBackendError(null);
    setMobileRemainingAttempts(undefined);
    setMobileFallbackSuggested(false);
    setIsLoading(true);
    try {
      const res = await sendMobileOtp(cleaned);
      if (res.success) {
        setMobileOtpCode('');
        setMobileOtpStage('enter_otp');
        setResendCooldown(30);
        showToast(`OTP Sent to +91 ${res.mobile10}`, 'success');
      } else {
        const exactErr = res.error || 'Failed to send SMS OTP';
        setMobileBackendError(exactErr);
        setMobileFallbackSuggested(true);
        showToast(exactErr, 'error');
      }
    } finally {
      setIsLoading(false);
    }
  };

  // Dedicated Mobile OTP Verify (auto-called on 6th digit or Verify button)
  const handleVerifyMobileOtp = async (codeOverride?: string) => {
    const code = (codeOverride ?? mobileOtpCode).replace(/[^\d]/g, '').slice(0, 6);
    if (isLoading || mobileOtpStage === 'verified' || code.length !== 6) return;
    setErrorMessage(null);
    setMobileBackendError(null);
    setIsLoading(true);
    try {
      const res = await verifyMobileOtp(mobileInput, code);
      if (res.success) {
        const loginRes = await completeMobileOtpLogin(mobileInput);
        if (loginRes.success) {
          setMobileOtpStage('verified');
          showToast('Mobile number verified! Welcome to TET MASTER.', 'success');
          successCloseTimerRef.current = window.setTimeout(() => {
            onClose();
          }, 900);
        } else {
          setMobileBackendError(loginRes.message || 'Unable to initialize account session.');
        }
      } else {
        const exactErr = res.error || 'Invalid OTP';
        setMobileBackendError(exactErr);
        setMobileRemainingAttempts(res.remainingAttempts);
        setMobileFallbackSuggested(true);
        setMobileOtpCode('');
        showToast(exactErr, 'error');
      }
    } finally {
      setIsLoading(false);
    }
  };

  const switchToEmailOtpFallback = () => {
    setMobileBackendError(null);
    setMobileFallbackSuggested(false);
    setMobileOtpStage('enter_phone');
    setLoginMethod('email_otp');
    setOtpChannel('email');
    if (isAdminIdentifier(mobileInput)) {
      setIdentifier('aaravitssolutions@gmail.com');
    }
  };

  // Direct Email OTP login
  const handleOtpLoginSend = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMessage(null);
    setSuccessMessage(null);
    setOtpFeedback({ status: 'idle' });
    if (isAdminIdentifier(identifier)) {
      setLoginMethod('password');
      setErrorMessage(
        language === 'hi'
          ? 'एडमिन ईमेल लॉगिन के लिए पहले पासवर्ड दर्ज करें, फिर ईमेल OTP प्राप्त करें।'
          : 'Admin email login requires Password verification first, then Email OTP.'
      );
      return;
    }
    setIsLoading(true);

    try {
      const res = await requestLoginOtp(identifier, 'email');
      if (res.success && res.otpResult) {
        setActiveOtpInfo(res.otpResult);
        setResendCooldown(30);
        setTwoFactorCode('');
        setSuccessMessage(null);
        setOtpFeedback({ status: 'idle' });
        showToast(`OTP Sent to ${res.otpResult.maskedEmail || identifier}`, 'success');
        setMode('2fa');
      } else if (res.requiresPasswordFirst) {
        setLoginMethod('password');
        setErrorMessage(res.message || 'Admin login requires Password verification first.');
      } else {
        setErrorMessage(res.message || 'Failed to send Email OTP.');
      }
    } catch (err: any) {
      setErrorMessage(err.message || 'OTP dispatch error.');
    } finally {
      setIsLoading(false);
    }
  };

  const applyOtpFailureFeedback = (params: {
    errorCode?: OtpErrorCode;
    remainingAttempts?: number;
    messageHi?: string;
    messageEn?: string;
    clearCode?: () => void;
  }) => {
    const { errorCode, remainingAttempts, messageHi, messageEn, clearCode } = params;
    const msg =
      language === 'hi'
        ? messageHi || 'अमान्य OTP कोड! कृपया दोबारा जांचें।'
        : messageEn || 'Invalid OTP code! Please check and retry.';

    const needsFreshOtp =
      errorCode === 'OTP_EXPIRED' ||
      errorCode === 'OTP_MAX_ATTEMPTS' ||
      errorCode === 'OTP_NOT_FOUND' ||
      errorCode === 'OTP_PURPOSE_MISMATCH';
    const needsRelogin =
      errorCode === 'SESSION_EXPIRED' || errorCode === 'ADMIN_PASSWORD_REQUIRED';

    if (needsFreshOtp) {
      setActiveOtpInfo(null);
      setResendCooldown(0);
      clearCode?.();
    }

    setOtpFeedback({
      status: 'error',
      errorCode,
      remainingAttempts,
      message: msg,
      canResendNow: needsFreshOtp || errorCode === 'NETWORK_ERROR',
      needsRelogin,
    });
  };

  const handleResend2FAOtp = async (overrideChannel?: OtpChannel) => {
    if (
      isLoading ||
      otpFeedback.status === 'verified' ||
      (resendCooldown > 0 && !(otpFeedback.status === 'error' && otpFeedback.canResendNow))
    )
      return;
    const ch = overrideChannel || otpChannel;
    if (overrideChannel) setOtpChannel(overrideChannel);
    setErrorMessage(null);
    setOtpFeedback({ status: 'idle' });
    setIsLoading(true);
    try {
      const sent = await resendPendingOtp(ch);
      if (sent && sent.success) {
        setActiveOtpInfo(sent);
        setTwoFactorCode('');
        setOtpCopied(false);
        setResendCooldown(30);
        setSuccessMessage(null);
        window.setTimeout(() => otpInputRef.current?.focus(), 30);
      } else if (sent && !sent.success) {
        setOtpFeedback({
          status: 'error',
          errorCode: sent.errorCode,
          message: language === 'hi' ? sent.messageHi : sent.messageEn,
          canResendNow: sent.errorCode !== 'RATE_LIMITED',
        });
      } else {
        setOtpFeedback({
          status: 'error',
          errorCode: 'SESSION_EXPIRED',
          message:
            language === 'hi'
              ? 'सत्र समाप्त हो गया है। कृपया फिर से लॉगिन करें।'
              : 'Session expired. Please go back and login again.',
          needsRelogin: true,
        });
      }
    } finally {
      setIsLoading(false);
    }
  };

  const verify2FACode = async (codeToVerify: string) => {
    if (isLoading || otpFeedback.status === 'verified') return;
    setErrorMessage(null);
    setOtpFeedback({
      status: 'verifying',
      message: language === 'hi' ? 'OTP सत्यापित किया जा रहा है...' : 'Verifying OTP with server...',
    });
    setIsLoading(true);
    try {
      const result = await verify2FAWithDetails(codeToVerify);
      if (result.valid) {
        setActiveOtpInfo(null);
        setTwoFactorCode('');
        setOtpFeedback({
          status: 'verified',
          message:
            language === 'hi'
              ? (result.messageHi || '✓ OTP सफलतापूर्वक सत्यापित! प्रवेश किया जा रहा है...')
              : (result.messageEn || '✓ OTP verified successfully! Entering portal...'),
        });
        successCloseTimerRef.current = window.setTimeout(() => {
          onClose();
        }, 650);
      } else {
        applyOtpFailureFeedback({
          errorCode: result.errorCode,
          remainingAttempts: result.remainingAttempts,
          messageHi: result.messageHi,
          messageEn: result.messageEn,
          clearCode: () => setTwoFactorCode(''),
        });
      }
    } finally {
      setIsLoading(false);
    }
  };

  const handle2FASubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    await verify2FACode(twoFactorCode);
  };

  const handleRegisterSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMessage(null);
    setSuccessMessage(null);
    setDuplicateField(null);

    if (!fatherName.trim() || fatherName.trim().length < 2) {
      setErrorMessage(
        language === 'hi'
          ? 'कृपया पिता / अभिभावक का पूरा नाम दर्ज करें।'
          : 'Please enter Father / Guardian full name.'
      );
      return;
    }
    if (!isEmailIdentifier(email)) {
      setErrorMessage(language === 'hi' ? 'कृपया मान्य ईमेल आईडी दर्ज करें।' : 'Please enter a valid Email ID.');
      return;
    }
    if (!isMobileIdentifier(mobile)) {
      setErrorMessage(
        language === 'hi'
          ? 'कृपया 10-अंकों का मान्य मोबाइल नंबर दर्ज करें (उदा. +917607640067)।'
          : 'Please enter a valid 10-digit Mobile number (e.g. +917607640067).'
      );
      return;
    }
    if (!stateName.trim() || !district.trim()) {
      setErrorMessage(
        language === 'hi'
          ? 'कृपया अपना राज्य और जिला चुनें / दर्ज करें।'
          : 'Please select your State and enter your District.'
      );
      return;
    }
    if (pincode.trim() && !/^\d{6}$/.test(pincode.trim())) {
      setErrorMessage(
        language === 'hi'
          ? 'कृपया मान्य 6-अंकों का पिनकोड (PIN Code) दर्ज करें।'
          : 'Please enter a valid 6-digit Indian PIN code.'
      );
      return;
    }
    if (regPassword.length < 6) {
      setErrorMessage(
        language === 'hi'
          ? 'पासवर्ड कम से कम 6 अक्षरों का होना चाहिए।'
          : 'Password must be at least 6 characters.'
      );
      return;
    }
    if (regPassword !== confirmRegPassword) {
      setErrorMessage(
        language === 'hi'
          ? 'पासवर्ड और कन्फर्म पासवर्ड मेल नहीं खाते। कृपया दोनों को एक समान दर्ज करें।'
          : 'Password and Confirm Password do not match. Please enter the same password.'
      );
      return;
    }

    setIsLoading(true);
    try {
      const res = await register({
        fullName,
        fatherName,
        email,
        mobile,
        dob,
        gender,
        category,
        state: stateName,
        district,
        pincode,
        address,
        qualification,
        qualificationStatus,
        passingYear,
        institution,
        targetExam,
        targetPaper,
        studyMedium,
        contactPreferences: {
          emailUpdates: regEmailUpdates,
          smsAlerts: regSmsAlerts,
          whatsappAlerts: regWhatsappAlerts,
          pushNotifications: regPushNotifications,
          preferredChannel: otpChannel === 'mobile' ? 'sms' : 'email',
        },
        photoUrl,
        password: regPassword,
        twoFactorEnabled: true,
      });

      if (res.success && res.user) {
        setDuplicateField(null);
        setRegisteredPendingUser(res.user);
        const sent = await dispatchOtpNotificationAsync({
          channel: otpChannel,
          purpose: 'register_verify',
          recipientEmail: res.user.email,
          recipientMobile: res.user.mobile,
        });
        if (!sent.success) {
          setErrorMessage(language === 'hi' ? sent.messageHi : sent.messageEn);
          return;
        }
        setActiveOtpInfo(sent);
        setResendCooldown(30);
        setTwoFactorCode('');
        setSuccessMessage(null);
        setOtpFeedback({ status: 'idle' });
        setMode('register_otp');
      } else {
        if (res.duplicateEmail && res.duplicateMobile) {
          setDuplicateField('both');
        } else if (res.duplicateEmail) {
          setDuplicateField('email');
        } else if (res.duplicateMobile) {
          setDuplicateField('mobile');
        }
        setErrorMessage(
          res.message ||
            (language === 'hi'
              ? 'यह ईमेल आईडी या मोबाइल नंबर पहले से डेटाबेस में पंजीकृत है।'
              : 'This Email ID or Mobile Number is already registered in our database.')
        );
      }
    } catch (err: any) {
      setErrorMessage(err.message || 'Registration failed');
    } finally {
      setIsLoading(false);
    }
  };

  const verifyRegistrationOtpCode = async (codeToVerify: string) => {
    if (isLoading || otpFeedback.status === 'verified') return;
    setErrorMessage(null);
    if (!registeredPendingUser) {
      setOtpFeedback({
        status: 'error',
        errorCode: 'SESSION_EXPIRED',
        message:
          language === 'hi'
            ? 'पंजीकरण सत्र समाप्त हो गया। कृपया विवरण दोबारा जांचें।'
            : 'Registration session expired. Please review your details.',
        needsRelogin: true,
      });
      setMode('register');
      return;
    }
    setOtpFeedback({
      status: 'verifying',
      message: language === 'hi' ? 'OTP सत्यापित किया जा रहा है...' : 'Verifying OTP with server...',
    });
    setIsLoading(true);
    try {
      const result = await completeRegistrationWithOtp(registeredPendingUser, codeToVerify, regPassword);
      if (result.success) {
        setActiveOtpInfo(null);
        setRegisteredPendingUser(null);
        setTwoFactorCode('');
        setRegPassword('');
        setConfirmRegPassword('');
        setShowConfirmRegPassword(false);
        setDuplicateField(null);
        setOtpFeedback({
          status: 'verified',
          message:
            language === 'hi'
              ? (result.messageHi || '✓ OTP सत्यापित! आपका खाता सक्रिय हो गया है।')
              : (result.messageEn || '✓ OTP verified! Your account is now active.'),
        });
        successCloseTimerRef.current = window.setTimeout(() => {
          onClose();
        }, 650);
      } else {
        if (result.duplicateEmail && result.duplicateMobile) setDuplicateField('both');
        else if (result.duplicateEmail) setDuplicateField('email');
        else if (result.duplicateMobile) setDuplicateField('mobile');

        if (result.duplicateEmail || result.duplicateMobile) {
          setRegisteredPendingUser(null);
          setOtpFeedback({ status: 'idle' });
          setErrorMessage(
            language === 'hi'
              ? (result.messageHi || 'यह ईमेल आईडी या मोबाइल नंबर पहले से पंजीकृत है।')
              : (result.messageEn || 'This Email ID or Mobile Number is already registered.')
          );
          setMode('register');
        } else {
          applyOtpFailureFeedback({
            errorCode: result.errorCode,
            remainingAttempts: result.remainingAttempts,
            messageHi: result.messageHi,
            messageEn: result.messageEn,
            clearCode: () => setTwoFactorCode(''),
          });
        }
      }
    } finally {
      setIsLoading(false);
    }
  };

  const handleVerifyRegistrationOtp = async (e: React.FormEvent) => {
    e.preventDefault();
    await verifyRegistrationOtpCode(twoFactorCode);
  };

  const handleResendRegistrationOtp = async (overrideChannel?: OtpChannel) => {
    if (
      !registeredPendingUser ||
      isLoading ||
      otpFeedback.status === 'verified' ||
      (resendCooldown > 0 && !(otpFeedback.status === 'error' && otpFeedback.canResendNow))
    )
      return;
    const ch = overrideChannel || otpChannel;
    if (overrideChannel) setOtpChannel(overrideChannel);
    setErrorMessage(null);
    setOtpFeedback({ status: 'idle' });
    setIsLoading(true);
    try {
      const sent = await dispatchOtpNotificationAsync({
        channel: ch,
        purpose: 'register_verify',
        recipientEmail: registeredPendingUser.email,
        recipientMobile: registeredPendingUser.mobile,
      });
      if (!sent.success) {
        setOtpFeedback({
          status: 'error',
          errorCode: sent.errorCode,
          message: language === 'hi' ? sent.messageHi : sent.messageEn,
          canResendNow: sent.errorCode !== 'RATE_LIMITED',
        });
        return;
      }
      setActiveOtpInfo(sent);
      setTwoFactorCode('');
      setOtpCopied(false);
      setResendCooldown(30);
      setSuccessMessage(null);
      window.setTimeout(() => otpInputRef.current?.focus(), 30);
    } finally {
      setIsLoading(false);
    }
  };

  const handleForgotSendOtp = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMessage(null);
    setSuccessMessage(null);
    setOtpFeedback({ status: 'idle' });
    setIsLoading(true);
    try {
      const res = await requestPasswordResetOtp(forgotIdentifier, otpChannel);
      if (res.success && res.otpResult) {
        setActiveOtpInfo(res.otpResult);
        setResendCooldown(30);
        setForgotOtpCode('');
        setSuccessMessage(null);
        setForgotStep('verify');
      } else {
        setErrorMessage(res.message || 'Could not send reset OTP.');
      }
    } finally {
      setIsLoading(false);
    }
  };

  const handleForgotResendOtp = async () => {
    if (isLoading) return;
    setErrorMessage(null);
    setOtpFeedback({ status: 'idle' });
    setIsLoading(true);
    try {
      const res = await requestPasswordResetOtp(forgotIdentifier, otpChannel);
      if (res.success && res.otpResult) {
        setActiveOtpInfo(res.otpResult);
        setResendCooldown(30);
        setForgotOtpCode('');
      } else {
        setOtpFeedback({
          status: 'error',
          errorCode: res.otpResult?.errorCode,
          message: res.message || 'Could not resend reset OTP.',
        });
      }
    } finally {
      setIsLoading(false);
    }
  };

  const handleForgotResetSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (isLoading) return;
    setErrorMessage(null);
    setOtpFeedback({
      status: 'verifying',
      message: language === 'hi' ? 'OTP सत्यापित व पासवर्ड अपडेट हो रहा है...' : 'Verifying OTP & updating password...',
    });
    setIsLoading(true);
    try {
      const res = await resetPasswordWithOtp(forgotIdentifier, forgotOtpCode, newResetPassword);
      if (res.success) {
        setActiveOtpInfo(null);
        setOtpFeedback({ status: 'idle' });
        setSuccessMessage(res.message || 'Password reset complete!');
        setForgotStep('done');
        setIdentifier(forgotIdentifier);
      } else if (res.errorCode) {
        applyOtpFailureFeedback({
          errorCode: res.errorCode,
          remainingAttempts: res.remainingAttempts,
          messageHi: res.messageHi,
          messageEn: res.messageEn,
          clearCode: () => setForgotOtpCode(''),
        });
      } else {
        setOtpFeedback({
          status: 'error',
          message:
            language === 'hi'
              ? (res.messageHi || res.message || 'पासवर्ड रीसेट विफल रहा।')
              : (res.messageEn || res.message || 'Reset failed.'),
        });
      }
    } finally {
      setIsLoading(false);
    }
  };

  const renderChannelSelector = () => (
    <SelectDropdown
      label={language === 'hi' ? 'OTP प्राप्त करने का माध्यम चुनें:' : 'Select OTP Delivery Channel:'}
      value={otpChannel}
      compact
      options={[
        {
          value: 'both',
          label: language === 'hi' ? 'SMS + ईमेल (दोनों)' : 'SMS + Email (Recommended)',
          icon: <Sparkles className="w-3.5 h-3.5 text-tm-accent" />,
        },
        {
          value: 'mobile',
          label: language === 'hi' ? 'केवल मोबाइल SMS' : 'Mobile SMS Only',
          icon: <Smartphone className="w-3.5 h-3.5 text-tm-accent" />,
        },
        {
          value: 'email',
          label: language === 'hi' ? 'केवल ईमेल OTP' : 'Email OTP Only',
          icon: <Mail className="w-3.5 h-3.5 text-tm-accent" />,
        },
      ]}
      onChange={(nextChannel) => setOtpChannel(nextChannel)}
    />
  );

  const formatCountdown = (totalSec: number) => {
    const mins = Math.floor(totalSec / 60);
    const secs = totalSec % 60;
    return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
  };

  const handleCopyOtp = async (code: string) => {
    try {
      await navigator.clipboard.writeText(code);
      setOtpCopied(true);
      window.setTimeout(() => setOtpCopied(false), 2000);
    } catch {
      // Ignore clipboard failures
    }
  };

  const renderOtpDispatchCard = (
    onFillCode: (code: string) => void,
    onFillAndVerify?: (code: string) => void
  ) => {
    if (!activeOtpInfo) return null;
    const isExpired = otpSecondsLeft === 0;
    const isCarrierDelivered = activeOtpInfo.deliveryMode === 'carrier';
    return (
      <div className="bg-tm-bg border-2 border-emerald-500/45 rounded-2xl p-3 text-left space-y-2 shadow-inner">
        <div className="flex items-center justify-between gap-2 flex-wrap">
          <span className="text-[11px] font-black uppercase tracking-wider text-emerald-700 dark:text-emerald-400 flex items-center gap-1.5">
            <Sparkles className="w-3.5 h-3.5" />
            {isExpired
              ? language === 'hi'
                ? 'OTP समय समाप्त'
                : 'OTP EXPIRED'
              : isCarrierDelivered
              ? language === 'hi'
                ? `OTP भेजा गया (${formatCountdown(otpSecondsLeft)})`
                : `OTP SENT (${formatCountdown(otpSecondsLeft)})`
              : language === 'hi'
              ? `इन-ऐप OTP (${formatCountdown(otpSecondsLeft)})`
              : `IN-APP OTP (${formatCountdown(otpSecondsLeft)})`}
          </span>

          <div className="flex items-center gap-1.5">
            {activeOtpInfo.code && !isExpired && (
              <>
                <button
                  type="button"
                  onClick={() => void handleCopyOtp(activeOtpInfo.code)}
                  className="bg-tm-surface hover:bg-tm-surface-alt border border-tm-border text-tm-text text-[11px] font-bold px-2 py-1 rounded-lg transition-colors flex items-center gap-1"
                >
                  {otpCopied ? <Check className="w-3 h-3 text-emerald-500" /> : <Copy className="w-3 h-3" />}
                  <span>{otpCopied ? (language === 'hi' ? 'कॉपी हुआ' : 'Copied') : (language === 'hi' ? 'कॉपी' : 'Copy')}</span>
                </button>
                <button
                  type="button"
                  disabled={isLoading || otpFeedback.status === 'verified'}
                  onClick={() => {
                    setErrorMessage(null);
                    if (otpFeedback.status === 'error') setOtpFeedback({ status: 'idle' });
                    onFillCode(activeOtpInfo.code);
                    if (onFillAndVerify) {
                      onFillAndVerify(activeOtpInfo.code);
                    } else {
                      otpInputRef.current?.focus();
                    }
                  }}
                  className="bg-emerald-600 hover:bg-emerald-500 disabled:opacity-60 text-white text-[11px] font-black px-2.5 py-1 rounded-lg transition-colors"
                >
                  {onFillAndVerify
                    ? (language === 'hi' ? 'OTP भरें व सत्यापित करें' : 'Auto-Fill & Verify')
                    : (language === 'hi' ? 'OTP भरें' : 'Auto-Fill OTP')}
                </button>
              </>
            )}
          </div>
        </div>

        <div className="text-[11px] text-tm-text-soft flex flex-wrap gap-x-4 gap-y-0.5">
          {activeOtpInfo.maskedMobile && (
            <p className="flex items-center gap-1">
              <Smartphone className="w-3.5 h-3.5 text-tm-accent" />
              <span>SMS: <strong className="text-tm-text">{activeOtpInfo.maskedMobile}</strong></span>
            </p>
          )}
          {activeOtpInfo.maskedEmail && (
            <p className="flex items-center gap-1">
              <Mail className="w-3.5 h-3.5 text-sky-600 dark:text-sky-400" />
              <span>Email: <strong className="text-tm-text">{activeOtpInfo.maskedEmail}</strong></span>
            </p>
          )}
        </div>

        {activeOtpInfo.code && !isCarrierDelivered ? (
          <div className="flex items-center justify-between bg-tm-surface border border-tm-border px-3 py-1.5 rounded-xl">
            <span className="text-[11px] text-tm-text-muted font-bold">
              {language === 'hi' ? 'आपका सत्यापन कोड:' : 'Your Verification Code:'}
            </span>
            <span className="font-mono text-lg font-black tracking-[0.25em] text-tm-accent select-all">
              {activeOtpInfo.code}
            </span>
          </div>
        ) : (
          <div className="bg-emerald-500/10 border border-emerald-500/30 px-3 py-2 rounded-xl text-[11px] font-semibold text-emerald-800 dark:text-emerald-200 flex items-center gap-1.5">
            <Clock className="w-3.5 h-3.5 shrink-0" />
            <span>
              {language === 'hi'
                ? 'आपके पंजीकृत ईमेल / मोबाइल नंबर पर 6-अंकों का सत्यापन OTP भेज दिया गया है।'
                : 'A 6-digit verification OTP has been dispatched to your registered Email / Mobile.'}
            </span>
          </div>
        )}

        <p className="text-[11px] text-tm-text-muted leading-snug">
          {isExpired
            ? language === 'hi'
              ? 'यह OTP 5 मिनट के बाद समाप्त हो गया है। कृपया नीचे से नया OTP भेजें।'
              : 'This OTP expired after 5 minutes. Please request a fresh OTP below.'
            : isCarrierDelivered
            ? language === 'hi'
              ? 'कृपया अपना SMS इनबॉक्स या ईमेल जांचें और 6-अंकों का कोड नीचे दर्ज करें।'
              : 'Please check your SMS inbox or Email and enter the 6-digit code below.'
            : language === 'hi'
            ? 'SMS/Email गेटवे (Resend/SMTP/Twilio) सक्रिय न होने के कारण कोड ऊपर दिखाया गया है — सीधे दर्ज करें या "OTP भरें व सत्यापित करें" दबाएं।'
            : 'No external SMS/Email gateway is configured on the server, so instant in-app verification is active — enter the code above or tap "Auto-Fill & Verify".'}
        </p>
      </div>
    );
  };

  const renderOtpFeedbackBanner = (
    onResendFresh?: () => void,
    onBackToLogin?: () => void
  ) => {
    if (otpFeedback.status === 'idle') return null;

    if (otpFeedback.status === 'verifying') {
      return (
        <div
          role="status"
          aria-live="polite"
          className="bg-tm-accent/10 border border-tm-accent/40 text-tm-accent text-xs px-3.5 py-2.5 rounded-xl flex items-center justify-center gap-2 font-bold text-left"
        >
          <Loader2 className="w-4 h-4 animate-spin shrink-0" />
          <span>{otpFeedback.message}</span>
        </div>
      );
    }

    if (otpFeedback.status === 'verified') {
      return (
        <div
          role="status"
          aria-live="polite"
          className="bg-emerald-500/15 border border-emerald-500/50 text-emerald-800 dark:text-emerald-200 text-xs px-3.5 py-3 rounded-xl flex items-center gap-2.5 font-bold text-left shadow-sm"
        >
          <CheckCircle2 className="w-4 h-4 shrink-0 text-emerald-600 dark:text-emerald-400" />
          <span>{otpFeedback.message}</span>
        </div>
      );
    }

    return (
      <div
        role="alert"
        aria-live="assertive"
        className="bg-red-500/10 border border-red-500/45 text-red-800 dark:text-red-200 text-xs p-3.5 rounded-xl space-y-2.5 text-left"
      >
        <div className="flex items-start gap-2">
          <AlertCircle className="w-4 h-4 shrink-0 text-red-600 dark:text-red-400 mt-0.5" />
          <div className="space-y-1.5 flex-1">
            <p className="font-bold leading-relaxed">{otpFeedback.message}</p>
            {(otpFeedback.remainingAttempts !== undefined || otpFeedback.errorCode) && (
              <div className="flex flex-wrap items-center gap-1.5">
                {otpFeedback.remainingAttempts !== undefined && (
                  <span className="inline-flex items-center px-2 py-0.5 rounded-md bg-red-500/15 border border-red-500/30 text-[10px] font-black text-red-700 dark:text-red-300">
                    {language === 'hi'
                      ? `शेष प्रयास: ${otpFeedback.remainingAttempts}`
                      : `Attempts left: ${otpFeedback.remainingAttempts}`}
                  </span>
                )}
                {otpFeedback.errorCode && (
                  <span className="inline-flex items-center px-2 py-0.5 rounded-md bg-tm-bg border border-tm-border text-[10px] font-mono font-bold text-tm-text-muted">
                    {otpFeedback.errorCode}
                  </span>
                )}
              </div>
            )}
          </div>
        </div>

        {(otpFeedback.canResendNow || otpFeedback.needsRelogin) && (
          <div className="flex flex-wrap items-center gap-2 pl-6">
            {otpFeedback.canResendNow && onResendFresh && (
              <button
                type="button"
                disabled={isLoading}
                onClick={onResendFresh}
                className="bg-tm-accent hover:bg-tm-accent-hover disabled:opacity-60 text-tm-accent-fg px-3 py-1.5 rounded-lg text-[11px] font-black inline-flex items-center gap-1.5 transition-colors"
              >
                <RefreshCw className={`w-3 h-3 ${isLoading ? 'animate-spin' : ''}`} />
                <span>{language === 'hi' ? 'नया OTP भेजें' : 'Send Fresh OTP'}</span>
              </button>
            )}
            {otpFeedback.needsRelogin && onBackToLogin && (
              <button
                type="button"
                disabled={isLoading}
                onClick={onBackToLogin}
                className="bg-red-600 hover:bg-red-700 disabled:opacity-60 text-white px-3 py-1.5 rounded-lg text-[11px] font-black transition-colors"
              >
                {language === 'hi' ? 'लॉगिन पर वापस जाएं' : 'Back to Login'}
              </button>
            )}
          </div>
        )}
      </div>
    );
  };

  const evaluatePasswordStrength = (pwd: string) => {
    const hasMin6 = pwd.length >= 6;
    const hasMin8 = pwd.length >= 8;
    const hasUpper = /[A-Z]/.test(pwd);
    const hasLower = /[a-z]/.test(pwd);
    const hasNumber = /[0-9]/.test(pwd);
    const hasSymbol = /[^A-Za-z0-9]/.test(pwd);
    const hasWeakPattern =
      pwd.length > 0 &&
      (/(password|123456|qwerty|admin123|abcdef|111111|000000)/i.test(pwd) ||
        /^(.)\1+$/.test(pwd));

    const classCount = [hasUpper, hasLower, hasNumber, hasSymbol].filter(Boolean).length;

    let tier: 0 | 1 | 2 | 3 | 4 = 0;
    if (pwd.length === 0) {
      tier = 0;
    } else if (!hasMin6 || hasWeakPattern || (classCount <= 1 && pwd.length < 10)) {
      tier = 1;
    } else if (!hasMin8 || classCount <= 2) {
      tier = 2;
    } else if (classCount === 3 && pwd.length < 12) {
      tier = 3;
    } else {
      tier = 4;
    }

    return {
      tier,
      hasMin6,
      hasMin8,
      hasUpper,
      hasLower,
      hasNumber,
      hasSymbol,
      hasWeakPattern,
    };
  };

  const renderPasswordStrengthMeter = (pwd: string) => {
    const stats = evaluatePasswordStrength(pwd);

    const tierMeta: Record<
      0 | 1 | 2 | 3 | 4,
      { labelHi: string; labelEn: string; barColor: string; textColor: string; bgBadge: string }
    > = {
      0: {
        labelHi: 'पासवर्ड चुनें',
        labelEn: 'Enter password',
        barColor: 'bg-tm-border',
        textColor: 'text-tm-text-muted',
        bgBadge: 'bg-tm-surface-alt border-tm-border',
      },
      1: {
        labelHi: 'कमजोर (Weak)',
        labelEn: 'Weak',
        barColor: 'bg-red-500',
        textColor: 'text-red-500 dark:text-red-400',
        bgBadge: 'bg-red-500/10 border-red-500/30',
      },
      2: {
        labelHi: 'मध्यम (Fair)',
        labelEn: 'Fair',
        barColor: 'bg-amber-500',
        textColor: 'text-amber-600 dark:text-amber-400',
        bgBadge: 'bg-amber-500/10 border-amber-500/30',
      },
      3: {
        labelHi: 'अच्छा (Good)',
        labelEn: 'Good',
        barColor: 'bg-sky-500',
        textColor: 'text-sky-600 dark:text-sky-400',
        bgBadge: 'bg-sky-500/10 border-sky-500/30',
      },
      4: {
        labelHi: 'मजबूत (Strong)',
        labelEn: 'Strong',
        barColor: 'bg-emerald-500',
        textColor: 'text-emerald-600 dark:text-emerald-400',
        bgBadge: 'bg-emerald-500/10 border-emerald-500/30',
      },
    };

    const meta = tierMeta[stats.tier];

    const checks = [
      {
        ok: stats.hasMin8,
        labelHi: 'कम से कम 8 अक्षर (8+ chars)',
        labelEn: '8+ characters',
      },
      {
        ok: stats.hasUpper,
        labelHi: 'बड़ा अक्षर (A-Z)',
        labelEn: 'Uppercase (A-Z)',
      },
      {
        ok: stats.hasLower,
        labelHi: 'छोटा अक्षर (a-z)',
        labelEn: 'Lowercase (a-z)',
      },
      {
        ok: stats.hasNumber,
        labelHi: 'अंक (0-9)',
        labelEn: 'Number (0-9)',
      },
      {
        ok: stats.hasSymbol,
        labelHi: 'विशेष चिह्न (@#$!)',
        labelEn: 'Symbol (@#$!)',
      },
    ];

    return (
      <div
        className="mt-2 bg-tm-bg border border-tm-border rounded-xl p-3 space-y-2.5"
        aria-live="polite"
      >
        {/* Header & Strength Label */}
        <div className="flex items-center justify-between gap-2">
          <span className="text-[11px] font-bold text-tm-text-soft">
            {language === 'hi' ? 'पासवर्ड सुरक्षा स्तर:' : 'Password Strength:'}
          </span>
          <span
            className={`text-[11px] font-black px-2 py-0.5 rounded-md border ${meta.textColor} ${meta.bgBadge}`}
          >
            {language === 'hi' ? meta.labelHi : meta.labelEn}
          </span>
        </div>

        {/* 4-Segment Progress Bar */}
        <div className="grid grid-cols-4 gap-1.5" role="progressbar" aria-valuenow={stats.tier} aria-valuemin={0} aria-valuemax={4}>
          {[1, 2, 3, 4].map((seg) => (
            <div
              key={seg}
              className={`h-1.5 rounded-full transition-all duration-300 ${
                stats.tier >= seg ? meta.barColor : 'bg-tm-border/60'
              }`}
            />
          ))}
        </div>

        {/* Common Pattern Warning */}
        {stats.hasWeakPattern && (
          <p className="text-[11px] text-red-500 dark:text-red-400 font-bold flex items-center gap-1.5">
            <AlertCircle className="w-3.5 h-3.5 shrink-0" />
            <span>
              {language === 'hi'
                ? 'सामान्य या दोहराव वाला पैटर्न (जैसे 123456/password) उपयोग न करें।'
                : 'Avoid common or repeated patterns like 123456 or password.'}
            </span>
          </p>
        )}

        {/* Security Checklist */}
        <div className="grid grid-cols-2 sm:grid-cols-3 gap-x-2 gap-y-1 pt-0.5">
          {checks.map((item) => (
            <div
              key={item.labelEn}
              className={`flex items-center gap-1.5 text-[10px] font-semibold transition-colors ${
                item.ok ? 'text-emerald-600 dark:text-emerald-400' : 'text-tm-text-muted'
              }`}
            >
              <CheckCircle2
                className={`w-3 h-3 shrink-0 ${
                  item.ok ? 'text-emerald-500' : 'text-tm-text-muted/40'
                }`}
              />
              <span className="truncate">{language === 'hi' ? item.labelHi : item.labelEn}</span>
            </div>
          ))}
        </div>
      </div>
    );
  };

  return (
    <div className="fixed inset-0 z-50 bg-slate-950/75 backdrop-blur-md overflow-y-auto p-3 sm:p-6 flex items-center justify-center">
      <div
        className={`bg-tm-surface border border-tm-border rounded-2xl w-full p-5 sm:p-7 space-y-5 shadow-2xl relative my-auto max-h-[92vh] overflow-y-auto transition-all ${
          mode === 'register' ? 'max-w-2xl' : 'max-w-lg'
        }`}
      >

        {/* Close Button */}
        <button
          onClick={onClose}
          aria-label="Close"
          className="absolute top-4 right-4 text-tm-text-muted hover:text-tm-text p-2 rounded-xl bg-tm-bg border border-tm-border transition-colors"
        >
          <X className="w-5 h-5" />
        </button>

        {/* Modal Header */}
        <div className="text-center space-y-1 border-b border-tm-border pb-4 pr-8 sm:pr-0">
          <div className="w-12 h-12 rounded-2xl bg-tm-accent text-tm-accent-fg font-black mx-auto flex items-center justify-center shadow-md shadow-tm-accent/25">
            {mode === 'login' ? <LogIn className="w-6 h-6" /> : mode === 'register' ? <UserPlus className="w-6 h-6" /> : <ShieldCheck className="w-6 h-6" />}
          </div>
          <h2 className="text-xl sm:text-2xl font-black text-tm-text pt-2">
            {mode === 'login'
              ? t('candidateLogin')
              : mode === 'register'
              ? t('candidateRegister')
              : mode === '2fa' || mode === 'register_otp'
              ? (language === 'hi' ? 'OTP सत्यापन' : 'OTP Verification')
              : t('forgotPassword')}
          </h2>
          <p className="text-xs text-tm-accent font-semibold">
            TET MASTER · UPTET &amp; CTET India Portal
          </p>
        </div>

        {/* Mode Switcher Tabs (Login / New Registration) */}
        {(mode === 'login' || mode === 'register') && (
          <div className="bg-tm-bg p-1.5 rounded-2xl border border-tm-border grid grid-cols-2 gap-1.5">
            <button
              type="button"
              onClick={() => switchMode('login')}
              className={`py-2.5 rounded-xl text-xs sm:text-sm font-black transition-all flex items-center justify-center gap-1.5 ${
                mode === 'login' ? 'bg-tm-accent text-tm-accent-fg shadow' : 'text-tm-text-soft hover:text-tm-text'
              }`}
            >
              <LogIn className="w-4 h-4" />
              <span>{language === 'hi' ? 'लॉगिन करें' : 'Candidate Login'}</span>
            </button>
            <button
              type="button"
              onClick={() => switchMode('register')}
              className={`py-2.5 rounded-xl text-xs sm:text-sm font-black transition-all flex items-center justify-center gap-1.5 ${
                mode === 'register' ? 'bg-tm-accent text-tm-accent-fg shadow' : 'text-tm-text-soft hover:text-tm-text'
              }`}
            >
              <UserPlus className="w-4 h-4" />
              <span>{language === 'hi' ? 'नया पंजीकरण' : 'New Registration'}</span>
            </button>
          </div>
        )}


        {successMessage && mode !== '2fa' && mode !== 'register_otp' && (
          <div className="bg-emerald-500/10 border border-emerald-500/40 text-emerald-800 dark:text-emerald-200 text-xs p-3 rounded-xl flex items-center gap-2 font-medium">
            <CheckCircle2 className="w-4 h-4 shrink-0 text-emerald-600 dark:text-emerald-400" />
            <span>{successMessage}</span>
          </div>
        )}

        {errorMessage && (
          <div className="bg-red-500/10 border border-red-500/40 text-red-800 dark:text-red-200 text-xs p-3.5 rounded-xl space-y-2 font-medium">
            <div className="flex items-start gap-2">
              <AlertCircle className="w-4 h-4 shrink-0 text-red-600 dark:text-red-400 mt-0.5" />
              <span className="leading-relaxed">{errorMessage}</span>
            </div>
            {duplicateField && mode === 'register' && (
              <div className="flex flex-wrap items-center gap-2 pl-6 pt-0.5">
                <button
                  type="button"
                  onClick={() => {
                    setIdentifier(duplicateField === 'mobile' ? mobile.trim() : email.trim());
                    switchMode('login');
                  }}
                  className="bg-red-600 hover:bg-red-700 text-white px-3 py-1.5 rounded-lg text-[11px] font-black transition-colors"
                >
                  {language === 'hi' ? 'मौजूदा खाते से लॉगिन करें →' : 'Sign In with Existing Account →'}
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setForgotIdentifier(duplicateField === 'mobile' ? mobile.trim() : email.trim());
                    switchMode('forgot');
                  }}
                  className="text-red-700 dark:text-red-200 hover:underline text-[11px] font-bold"
                >
                  {language === 'hi' ? 'पासवर्ड रीसेट करें' : 'Reset Password'}
                </button>
              </div>
            )}
          </div>
        )}

        {/* MODE 1: LOGIN (MOBILE OTP | EMAIL OTP | PASSWORD + 2FA) */}
        {mode === 'login' && (
          <div className="space-y-4">
            {/* Primary Auth Tabs: [Mobile OTP | Email OTP] */}
            <div className="grid grid-cols-2 gap-1.5 bg-tm-bg p-1.5 rounded-2xl border border-tm-border">
              <button
                type="button"
                onClick={() => {
                  setLoginMethod('mobile_otp');
                  setErrorMessage(null);
                  setMobileBackendError(null);
                }}
                className={`py-2.5 px-2 rounded-xl text-xs sm:text-sm font-bold transition-all flex items-center justify-center gap-1.5 ${
                  loginMethod === 'mobile_otp'
                    ? 'bg-tm-surface text-tm-accent shadow-sm border border-tm-border'
                    : 'text-tm-text-muted hover:text-tm-text'
                }`}
              >
                <Smartphone className="w-4 h-4 shrink-0" />
                <span>{language === 'hi' ? 'मोबाइल OTP' : 'Mobile OTP'}</span>
              </button>
              <button
                type="button"
                onClick={() => {
                  setLoginMethod('email_otp');
                  setOtpChannel('email');
                  setErrorMessage(null);
                  setMobileBackendError(null);
                }}
                className={`py-2.5 px-2 rounded-xl text-xs sm:text-sm font-bold transition-all flex items-center justify-center gap-1.5 ${
                  loginMethod === 'email_otp'
                    ? 'bg-tm-surface text-tm-accent shadow-sm border border-tm-border'
                    : 'text-tm-text-muted hover:text-tm-text'
                }`}
              >
                <Mail className="w-4 h-4 shrink-0" />
                <span>{language === 'hi' ? 'ईमेल OTP' : 'Email OTP'}</span>
              </button>
            </div>

            {loginMethod === 'mobile_otp' && (
              <div className="space-y-4">
                {mobileOtpStage === 'verified' ? (
                  <div className="py-6 px-4 rounded-2xl bg-emerald-50 dark:bg-emerald-950/50 border border-emerald-200 dark:border-emerald-700 text-center space-y-2.5">
                    <div className="w-14 h-14 mx-auto rounded-full bg-emerald-600 text-white flex items-center justify-center shadow-lg animate-bounce">
                      <CheckCircle2 className="w-8 h-8" />
                    </div>
                    <h3 className="text-lg font-black text-emerald-900 dark:text-emerald-100">
                      {language === 'hi' ? 'मोबाइल नंबर सत्यापित!' : 'Mobile Number Verified!'}
                    </h3>
                    <p className="text-xs text-emerald-700 dark:text-emerald-300 font-medium">
                      +91 {mobileInput} · {language === 'hi' ? 'पोर्टल में प्रवेश हो रहा है...' : 'Signing you into TET MASTER...'}
                    </p>
                  </div>
                ) : mobileOtpStage === 'enter_otp' ? (
                  <form
                    onSubmit={(e) => {
                      e.preventDefault();
                      void handleVerifyMobileOtp();
                    }}
                    className="space-y-4 text-center"
                  >
                    <div className="bg-tm-bg border border-tm-border rounded-xl p-3 flex items-center justify-between gap-2 text-xs">
                      <div className="flex items-center gap-2 text-left">
                        <Smartphone className="w-4 h-4 text-tm-accent shrink-0" />
                        <div>
                          <p className="font-bold text-tm-text">+91 {mobileInput}</p>
                          <p className="text-[11px] text-tm-text-muted">
                            {language === 'hi' ? '6-अंकों का SMS OTP दर्ज करें' : 'Enter the 6-digit SMS OTP'}
                          </p>
                        </div>
                      </div>
                      <button
                        type="button"
                        disabled={isLoading}
                        onClick={() => {
                          setMobileOtpStage('enter_phone');
                          setMobileOtpCode('');
                          setMobileBackendError(null);
                        }}
                        className="text-tm-accent font-bold hover:underline shrink-0"
                      >
                        {language === 'hi' ? 'बदलें' : 'Change'}
                      </button>
                    </div>

                    {mobileBackendError && (
                      <div
                        role="alert"
                        className="bg-red-500/10 border border-red-500/45 text-red-800 dark:text-red-200 text-xs p-3 rounded-xl text-left space-y-1.5"
                      >
                        <div className="flex items-start gap-2">
                          <AlertCircle className="w-4 h-4 text-red-600 dark:text-red-400 shrink-0 mt-0.5" />
                          <div className="flex-1">
                            <p className="font-bold">{mobileBackendError}</p>
                            {mobileRemainingAttempts !== undefined && (
                              <p className="text-[11px] opacity-85 mt-0.5">
                                Attempts left: {mobileRemainingAttempts}
                              </p>
                            )}
                          </div>
                        </div>
                      </div>
                    )}

                    <OtpDigitInput
                      value={mobileOtpCode}
                      disabled={isLoading}
                      hasError={Boolean(mobileBackendError)}
                      onChange={(next) => {
                        setMobileBackendError(null);
                        setMobileOtpCode(next);
                      }}
                      onComplete={(fullCode) => {
                        void handleVerifyMobileOtp(fullCode);
                      }}
                    />

                    <button
                      type="submit"
                      disabled={isLoading || mobileOtpCode.length !== 6}
                      className="w-full min-h-[48px] bg-tm-accent hover:bg-tm-accent-hover disabled:opacity-60 text-tm-accent-fg font-bold text-sm sm:text-base rounded-2xl shadow-lg shadow-tm-accent/20 flex items-center justify-center gap-2 transition-all"
                    >
                      {isLoading ? (
                        <>
                          <Loader2 className="w-4 h-4 animate-spin" />
                          <span>{language === 'hi' ? 'सत्यापित हो रहा है...' : 'Verifying OTP...'}</span>
                        </>
                      ) : (
                        <>
                          <ShieldCheck className="w-4 h-4" />
                          <span>{language === 'hi' ? 'OTP सत्यापित करें' : 'Verify OTP & Continue'}</span>
                        </>
                      )}
                    </button>

                    <div className="flex flex-wrap items-center justify-between gap-2 text-xs pt-1">
                      <button
                        type="button"
                        disabled={isLoading || resendCooldown > 0}
                        onClick={() => void handleSendMobileOtp()}
                        className="text-tm-accent disabled:text-tm-text-muted font-bold hover:underline flex items-center gap-1"
                      >
                        <RefreshCw className={`w-3.5 h-3.5 ${isLoading ? 'animate-spin' : ''}`} />
                        <span>
                          {resendCooldown > 0
                            ? `Resend OTP in ${resendCooldown}s`
                            : language === 'hi'
                            ? 'OTP पुनः भेजें'
                            : 'Resend OTP'}
                        </span>
                      </button>

                      <button
                        type="button"
                        onClick={switchToEmailOtpFallback}
                        className="text-tm-text-soft hover:text-tm-accent font-bold hover:underline flex items-center gap-1"
                      >
                        <Mail className="w-3.5 h-3.5" />
                        <span>Try Email OTP</span>
                      </button>
                    </div>
                  </form>
                ) : (
                  <form onSubmit={(e) => void handleSendMobileOtp(e)} className="space-y-4">
                    <div>
                      <div className="flex items-center justify-between mb-1.5">
                        <label className="text-xs font-bold text-tm-text-soft">
                          {language === 'hi' ? '10-अंकों का मोबाइल नंबर (India)' : '10-Digit Mobile Number (India)'} *
                        </label>
                        {mobileInput.length > 0 && (
                          <span
                            className={`text-[11px] font-bold ${
                              isValidMobile10 ? 'text-emerald-600 dark:text-emerald-400' : 'text-tm-text-muted'
                            }`}
                          >
                            {isValidMobile10 ? '✓ 10 digits valid' : `${mobileInput.length}/10 digits`}
                          </span>
                        )}
                      </div>
                      <div className="flex items-stretch rounded-xl overflow-hidden border border-tm-border focus-within:border-tm-accent focus-within:ring-2 focus-within:ring-tm-accent/20 bg-tm-bg transition-all">
                        <span className="px-3.5 flex items-center gap-1.5 bg-tm-surface-alt border-r border-tm-border text-sm font-bold text-tm-text select-none shrink-0">
                          <Phone className="w-3.5 h-3.5 text-tm-accent" />
                          <span>+91</span>
                        </span>
                        <input
                          type="tel"
                          inputMode="numeric"
                          maxLength={10}
                          required
                          placeholder="7607640067"
                          value={mobileInput}
                          onChange={(e) => {
                            setMobileBackendError(null);
                            setMobileFallbackSuggested(false);
                            const only10 = e.target.value.replace(/[^\d]/g, '').slice(0, 10);
                            setMobileInput(only10);
                          }}
                          className="flex-1 bg-transparent text-tm-text px-3.5 py-3 text-sm sm:text-base font-semibold tracking-wider focus:outline-none min-w-0"
                        />
                      </div>
                    </div>

                    {mobileBackendError && (
                      <div
                        role="alert"
                        className="bg-red-500/10 border border-red-500/45 text-red-800 dark:text-red-200 text-xs p-3.5 rounded-xl space-y-2.5 text-left"
                      >
                        <div className="flex items-start gap-2">
                          <AlertCircle className="w-4 h-4 text-red-600 dark:text-red-400 shrink-0 mt-0.5" />
                          <span className="font-bold leading-relaxed">{mobileBackendError}</span>
                        </div>
                        {mobileFallbackSuggested && (
                          <div className="pl-6">
                            <button
                              type="button"
                              onClick={switchToEmailOtpFallback}
                              className="bg-tm-surface hover:bg-tm-surface-alt border border-tm-border text-tm-accent font-bold text-xs px-3 py-1.5 rounded-lg inline-flex items-center gap-1.5 transition-colors"
                            >
                              <Mail className="w-3.5 h-3.5" />
                              <span>Try Email OTP</span>
                            </button>
                          </div>
                        )}
                      </div>
                    )}

                    <button
                      type="submit"
                      disabled={isLoading || !isValidMobile10}
                      className="w-full min-h-[50px] bg-tm-accent hover:bg-tm-accent-hover disabled:opacity-55 text-tm-accent-fg font-bold text-sm sm:text-base rounded-2xl shadow-lg shadow-tm-accent/25 flex items-center justify-center gap-2 active:scale-[0.99] transition-all"
                    >
                      {isLoading ? (
                        <>
                          <Loader2 className="w-4 h-4 animate-spin" />
                          <span>{language === 'hi' ? 'OTP भेजा जा रहा है...' : 'Sending OTP...'}</span>
                        </>
                      ) : (
                        <>
                          <Send className="w-4 h-4" />
                          <span>{language === 'hi' ? 'मोबाइल OTP भेजें' : 'Send OTP'}</span>
                        </>
                      )}
                    </button>
                  </form>
                )}
              </div>
            )}

            {loginMethod === 'email_otp' && (
              <form onSubmit={handleOtpLoginSend} className="space-y-4">
                <div>
                  <label className="text-xs font-bold text-tm-text-soft block mb-1.5">
                    {language === 'hi' ? 'पंजीकृत ईमेल आईडी' : 'Registered Email Address'} *
                  </label>
                  <div className="relative">
                    <Mail className="w-4 h-4 text-tm-text-muted absolute left-3.5 top-1/2 -translate-y-1/2" />
                    <input
                      type="email"
                      required
                      placeholder="name@example.com"
                      value={identifier}
                      onChange={(e) => setIdentifier(e.target.value)}
                      className="w-full bg-tm-bg border border-tm-border text-tm-text pl-10 pr-4 py-3 rounded-xl text-sm focus:border-tm-accent focus:outline-none"
                    />
                  </div>
                </div>

                <button
                  type="submit"
                  disabled={isLoading}
                  className="w-full min-h-[50px] bg-tm-accent hover:bg-tm-accent-hover disabled:opacity-60 text-tm-accent-fg font-bold text-sm sm:text-base rounded-2xl shadow-lg shadow-tm-accent/25 flex items-center justify-center gap-2 active:scale-[0.99] transition-all"
                >
                  {isLoading ? (
                    <>
                      <Loader2 className="w-4 h-4 animate-spin" />
                      <span>{language === 'hi' ? 'ईमेल OTP भेजा जा रहा है...' : 'Sending Email OTP...'}</span>
                    </>
                  ) : (
                    <>
                      <Send className="w-4 h-4" />
                      <span>{language === 'hi' ? 'ईमेल OTP भेजें' : 'Send Email OTP'}</span>
                    </>
                  )}
                </button>
              </form>
            )}

            {loginMethod === 'password' && (
              <form onSubmit={handlePasswordLoginSubmit} className="space-y-4">
                {isAdminInput && (
                  <div className="bg-tm-accent/10 border border-tm-accent/40 rounded-xl px-3.5 py-2.5 flex items-start gap-2.5 text-xs">
                    <ShieldCheck className="w-4 h-4 text-tm-accent shrink-0 mt-0.5" />
                    <div className="text-tm-text leading-relaxed">
                      <strong className="text-tm-accent block">
                        {language === 'hi' ? 'एडमिन 2-स्तरीय सुरक्षा' : 'Admin 2-Step Verification'}
                      </strong>
                      <span>
                        {language === 'hi'
                          ? 'पहले पासवर्ड सत्यापित करें, फिर OTP दर्ज करें।'
                          : 'Verify your Password first, then complete OTP verification.'}
                      </span>
                    </div>
                  </div>
                )}

                <div>
                  <label className="text-xs font-bold text-tm-text-soft block mb-1">
                    {language === 'hi' ? 'ईमेल आईडी या मोबाइल नंबर' : 'Email ID or Mobile Number'} *
                  </label>
                  <div className="relative">
                    <Mail className="w-4 h-4 text-tm-text-muted absolute left-3.5 top-1/2 -translate-y-1/2" />
                    <input
                      type="text"
                      required
                      placeholder="name@example.com or 7607640067"
                      value={identifier}
                      onChange={(e) => setIdentifier(e.target.value)}
                      className="w-full bg-tm-bg border border-tm-border text-tm-text pl-10 pr-4 py-3 rounded-xl text-sm focus:border-tm-accent focus:outline-none"
                    />
                  </div>
                </div>

                <div>
                  <div className="flex items-center justify-between mb-1">
                    <label className="text-xs font-bold text-tm-text-soft">{t('password')} *</label>
                    <button
                      type="button"
                      onClick={() => {
                        setForgotIdentifier(identifier);
                        setForgotStep('request');
                        switchMode('forgot');
                      }}
                      className="text-xs text-tm-accent hover:underline font-semibold"
                    >
                      {t('forgotPassword')}
                    </button>
                  </div>
                  <div className="relative">
                    <KeyRound className="w-4 h-4 text-tm-text-muted absolute left-3.5 top-1/2 -translate-y-1/2" />
                    <input
                      type="password"
                      required
                      placeholder="••••••••"
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                      className="w-full bg-tm-bg border border-tm-border text-tm-text pl-10 pr-4 py-3 rounded-xl text-sm focus:border-tm-accent focus:outline-none"
                    />
                  </div>
                </div>

                {renderChannelSelector()}

                <button
                  type="submit"
                  disabled={isLoading}
                  className="w-full min-h-[50px] bg-tm-accent hover:bg-tm-accent-hover disabled:opacity-60 text-tm-accent-fg font-bold text-sm sm:text-base rounded-2xl shadow-lg shadow-tm-accent/25 flex items-center justify-center gap-2 transition-all"
                >
                  <LogIn className="w-5 h-5" />
                  <span>{language === 'hi' ? 'लॉगिन करें व OTP प्राप्त करें' : 'Login & Send 2FA OTP'}</span>
                </button>
              </form>
            )}

            {/* Secondary Login Method Links */}
            <div className="flex items-center justify-between text-xs pt-0.5">
              <button
                type="button"
                onClick={() => {
                  setErrorMessage(null);
                  setLoginMethod(loginMethod === 'password' ? 'mobile_otp' : 'password');
                }}
                className="text-tm-text-soft hover:text-tm-accent font-semibold flex items-center gap-1"
              >
                <KeyRound className="w-3.5 h-3.5" />
                <span>
                  {loginMethod === 'password'
                    ? language === 'hi'
                      ? 'OTP से लॉगिन करें'
                      : 'Sign in with OTP'
                    : language === 'hi'
                    ? 'पासवर्ड से लॉगिन करें'
                    : 'Sign in with Password'}
                </span>
              </button>

              <button
                type="button"
                onClick={() => {
                  setForgotIdentifier(identifier || mobileInput);
                  setForgotStep('request');
                  switchMode('forgot');
                }}
                className="text-tm-accent hover:underline font-semibold"
              >
                {t('forgotPassword')}
              </button>
            </div>

            <div className="relative flex items-center py-1">
              <div className="flex-grow border-t border-tm-border" />
              <span className="mx-3 text-[11px] font-bold text-tm-text-muted uppercase">
                {language === 'hi' ? 'या सीधे जुड़ें' : 'OR'}
              </span>
              <div className="flex-grow border-t border-tm-border" />
            </div>

            <button
              type="button"
              disabled={isLoading}
              onClick={handleGoogleSignIn}
              className="w-full min-h-[46px] bg-white hover:bg-slate-50 border border-slate-200 disabled:opacity-60 text-slate-900 font-bold text-sm rounded-xl shadow-sm flex items-center justify-center gap-2.5 active:scale-[0.99] transition-all"
            >
              <svg className="w-4 h-4 shrink-0" viewBox="0 0 24 24" aria-hidden="true">
                <path fill="#4285F4" d="M23.745 12.27c0-.7-.06-1.4-.19-2.07H12v4.51h6.6c-.29 1.52-1.14 2.82-2.4 3.68v3.05h3.88c2.27-2.09 3.665-5.17 3.665-9.17z"/>
                <path fill="#34A853" d="M12 24c3.24 0 5.95-1.08 7.93-2.91l-3.88-3.05c-1.08.72-2.45 1.16-4.05 1.16-3.12 0-5.77-2.11-6.72-4.96H1.29v3.14C3.26 21.3 7.31 24 12 24z"/>
                <path fill="#FBBC05" d="M5.28 14.24c-.24-.72-.38-1.49-.38-2.24s.14-1.52.38-2.24V6.62H1.29C.47 8.24 0 10.06 0 12s.47 3.76 1.29 5.38l3.99-3.14z"/>
                <path fill="#EA4335" d="M12 4.75c1.77 0 3.35.61 4.6 1.8l3.42-3.42C17.95 1.19 15.24 0 12 0 7.31 0 3.26 2.7 1.29 6.62l3.99 3.14c.95-2.85 3.6-4.96 6.72-4.96z"/>
              </svg>
              <span>{language === 'hi' ? 'Google से साइन इन करें' : 'Continue with Google'}</span>
            </button>

            <div className="text-center pt-1">
              <button
                type="button"
                onClick={() => switchMode('register')}
                className="text-xs sm:text-sm font-bold text-tm-text-soft hover:text-tm-accent"
              >
                {t('newHere')}
              </button>
            </div>
          </div>
        )}

        {/* MODE 2: 2FA EMAIL / MOBILE OTP VERIFICATION */}
        {mode === '2fa' && (
          <form onSubmit={handle2FASubmit} className="space-y-3 text-center">
            {isAdmin2FAPending && (
              <div className="bg-emerald-500/10 border border-emerald-500/40 text-emerald-800 dark:text-emerald-200 text-[11px] font-bold px-3 py-1.5 rounded-xl inline-flex items-center gap-1.5">
                <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400" />
                <span>
                  {language === 'hi'
                    ? 'चरण 1 पूर्ण: एडमिन पासवर्ड सत्यापित ✓ — चरण 2: OTP दर्ज करें'
                    : 'Step 1 Complete: Admin Password Verified ✓ — Step 2: Enter OTP'}
                </span>
              </div>
            )}

            {renderOtpDispatchCard(
              (code) => setTwoFactorCode(code),
              (code) => void verify2FACode(code)
            )}

            {renderOtpFeedbackBanner(
              () => void handleResend2FAOtp(),
              () => {
                cancelPending2FA();
                if (isAdmin2FAPending) setLoginMethod('password');
                switchMode('login');
              }
            )}

            <div className="py-1">
              <OtpDigitInput
                value={twoFactorCode}
                disabled={isLoading || otpFeedback.status === 'verified'}
                hasError={otpFeedback.status === 'error'}
                onChange={(next) => {
                  setErrorMessage(null);
                  if (otpFeedback.status === 'error') setOtpFeedback({ status: 'idle' });
                  setTwoFactorCode(next);
                }}
                onComplete={(fullCode) => {
                  void verify2FACode(fullCode);
                }}
              />
            </div>

            <button
              type="submit"
              disabled={isLoading || otpFeedback.status === 'verified' || twoFactorCode.length !== 6}
              className="w-full min-h-[46px] bg-tm-accent hover:bg-tm-accent-hover disabled:opacity-60 text-tm-accent-fg font-black text-base rounded-xl shadow-lg active:scale-95 transition-all"
            >
              {otpFeedback.status === 'verified'
                ? (language === 'hi' ? 'सत्यापित ✓' : 'Verified ✓')
                : isLoading
                ? (language === 'hi' ? 'OTP सत्यापित हो रहा है...' : 'Verifying OTP...')
                : isAdmin2FAPending
                ? (language === 'hi' ? 'चरण 2: OTP सत्यापित करें व एडमिन प्रवेश करें' : 'Step 2: Verify OTP & Enter Admin')
                : (language === 'hi' ? 'OTP सत्यापित करें व प्रवेश करें' : 'Verify OTP & Enter App')}
            </button>

            <div className="flex flex-wrap items-center justify-between gap-2 pt-1 text-xs">
              <button
                type="button"
                disabled={isLoading || otpFeedback.status === 'verified'}
                onClick={() => {
                  cancelPending2FA();
                  if (isAdmin2FAPending) setLoginMethod('password');
                  switchMode('login');
                }}
                className="text-tm-text-muted hover:text-tm-text font-bold disabled:opacity-50"
              >
                ← {language === 'hi' ? 'वापस लॉगिन' : 'Back to Login'}
              </button>

              <div className="flex items-center gap-2">
                {(!pendingUser2FA || Boolean(pendingUser2FA.mobile)) && (
                  <button
                    type="button"
                    disabled={
                      isLoading ||
                      otpFeedback.status === 'verified' ||
                      (resendCooldown > 0 && !(otpFeedback.status === 'error' && otpFeedback.canResendNow))
                    }
                    onClick={() => void handleResend2FAOtp('mobile')}
                    className="text-tm-accent disabled:text-tm-text-muted font-bold hover:underline flex items-center gap-1"
                  >
                    <RefreshCw className={`w-3 h-3 ${isLoading ? 'animate-spin' : ''}`} />
                    <span>
                      {resendCooldown > 0 && !(otpFeedback.status === 'error' && otpFeedback.canResendNow)
                        ? `${resendCooldown}s`
                        : (language === 'hi' ? 'SMS पुनः भेजें' : 'Resend SMS')}
                    </span>
                  </button>
                )}
                {(!pendingUser2FA || (Boolean(pendingUser2FA.mobile) && Boolean(pendingUser2FA.email))) && (
                  <span className="text-tm-border">|</span>
                )}
                {(!pendingUser2FA || Boolean(pendingUser2FA.email)) && (
                  <button
                    type="button"
                    disabled={
                      isLoading ||
                      otpFeedback.status === 'verified' ||
                      (resendCooldown > 0 && !(otpFeedback.status === 'error' && otpFeedback.canResendNow))
                    }
                    onClick={() => void handleResend2FAOtp('email')}
                    className="text-sky-700 dark:text-sky-400 disabled:text-tm-text-muted font-bold hover:underline"
                  >
                    {language === 'hi' ? 'ईमेल OTP भेजें' : 'Send Email OTP'}
                  </button>
                )}
              </div>
            </div>
          </form>
        )}

        {/* MODE 2B: REGISTRATION OTP VERIFICATION */}
        {mode === 'register_otp' && (
          <form onSubmit={handleVerifyRegistrationOtp} className="space-y-3 text-center">
            {renderOtpDispatchCard(
              (code) => setTwoFactorCode(code),
              (code) => void verifyRegistrationOtpCode(code)
            )}

            {renderOtpFeedbackBanner(
              () => void handleResendRegistrationOtp(),
              () => {
                cancelPending2FA();
                switchMode('register');
              }
            )}

            <div className="py-1">
              <OtpDigitInput
                value={twoFactorCode}
                disabled={isLoading || otpFeedback.status === 'verified'}
                hasError={otpFeedback.status === 'error'}
                onChange={(next) => {
                  setErrorMessage(null);
                  if (otpFeedback.status === 'error') setOtpFeedback({ status: 'idle' });
                  setTwoFactorCode(next);
                }}
                onComplete={(fullCode) => {
                  void verifyRegistrationOtpCode(fullCode);
                }}
              />
            </div>

            <button
              type="submit"
              disabled={isLoading || otpFeedback.status === 'verified' || twoFactorCode.length !== 6}
              className="w-full min-h-[46px] bg-tm-accent hover:bg-tm-accent-hover disabled:opacity-60 text-tm-accent-fg font-black text-base rounded-xl shadow-lg active:scale-95 transition-all"
            >
              {otpFeedback.status === 'verified'
                ? (language === 'hi' ? 'सत्यापित ✓' : 'Verified ✓')
                : isLoading
                ? (language === 'hi' ? 'सत्यापन हो रहा है...' : 'Verifying OTP...')
                : (language === 'hi' ? 'सत्यापित करें व होम खोलें' : 'Verify OTP & Continue')}
            </button>

            <div className="flex flex-wrap items-center justify-between gap-2 pt-1 text-xs">
              <button
                type="button"
                disabled={isLoading || otpFeedback.status === 'verified'}
                onClick={() => {
                  cancelPending2FA();
                  switchMode('register');
                }}
                className="text-tm-text-muted hover:text-tm-text font-bold disabled:opacity-50"
              >
                ← {language === 'hi' ? 'विवरण बदलें' : 'Edit Details'}
              </button>

              <div className="flex items-center gap-2">
                <button
                  type="button"
                  disabled={
                    isLoading ||
                    otpFeedback.status === 'verified' ||
                    (resendCooldown > 0 && !(otpFeedback.status === 'error' && otpFeedback.canResendNow))
                  }
                  onClick={() => void handleResendRegistrationOtp('mobile')}
                  className="text-tm-accent disabled:text-tm-text-muted font-bold hover:underline"
                >
                  {resendCooldown > 0 && !(otpFeedback.status === 'error' && otpFeedback.canResendNow)
                    ? `${resendCooldown}s`
                    : (language === 'hi' ? 'SMS पुनः भेजें' : 'Resend SMS')}
                </button>
                <span className="text-tm-border">|</span>
                <button
                  type="button"
                  disabled={
                    isLoading ||
                    otpFeedback.status === 'verified' ||
                    (resendCooldown > 0 && !(otpFeedback.status === 'error' && otpFeedback.canResendNow))
                  }
                  onClick={() => void handleResendRegistrationOtp('email')}
                  className="text-sky-700 dark:text-sky-400 disabled:text-tm-text-muted font-bold hover:underline"
                >
                  {language === 'hi' ? 'ईमेल OTP भेजें' : 'Send Email OTP'}
                </button>
              </div>
            </div>
          </form>
        )}

        {/* MODE 3: FORGOT PASSWORD VIA EMAIL / MOBILE OTP */}
        {mode === 'forgot' && (
          <div className="space-y-4">
            {forgotStep === 'done' ? (
              <div className="bg-emerald-500/10 border border-emerald-500/40 p-4 rounded-xl text-center space-y-3">
                <CheckCircle2 className="w-8 h-8 text-emerald-600 dark:text-emerald-400 mx-auto" />
                <h4 className="font-bold text-emerald-800 dark:text-emerald-300">
                  {language === 'hi' ? 'पासवर्ड सफलतापूर्वक बदल गया!' : 'Password Reset Successful!'}
                </h4>
                <button
                  type="button"
                  onClick={() => {
                    if (isAdminIdentifier(forgotIdentifier)) {
                      setLoginMethod('password');
                    }
                    switchMode('login');
                  }}
                  className="w-full py-2.5 bg-tm-accent text-tm-accent-fg rounded-xl text-xs font-black"
                >
                  {language === 'hi' ? 'लॉगिन पर जाएं' : 'Proceed to Login'}
                </button>
              </div>
            ) : forgotStep === 'verify' ? (
              <form onSubmit={handleForgotResetSubmit} className="space-y-3">
                {renderOtpDispatchCard((code) => setForgotOtpCode(code))}
                {renderOtpFeedbackBanner(
                  () => void handleForgotResendOtp(),
                  () => {
                    setForgotStep('request');
                    switchMode('login');
                  }
                )}
                <div>
                  <label className="text-xs font-bold text-tm-text-soft block mb-1">
                    {language === 'hi' ? '6-अंकों का रीसेट OTP दर्ज करें' : 'Enter 6-digit Reset OTP'} *
                  </label>
                  <input
                    type="text"
                    inputMode="numeric"
                    autoComplete="one-time-code"
                    required
                    disabled={isLoading}
                    value={forgotOtpCode}
                    onChange={(e) => {
                      setErrorMessage(null);
                      if (otpFeedback.status === 'error') setOtpFeedback({ status: 'idle' });
                      setForgotOtpCode(e.target.value.replace(/[^\d]/g, '').slice(0, 6));
                    }}
                    placeholder="••••••"
                    className="w-full bg-tm-bg border border-tm-accent text-tm-text text-center tracking-widest font-black p-3 rounded-xl text-lg disabled:opacity-60"
                  />
                </div>
                <div>
                  <label className="text-xs font-bold text-tm-text-soft block mb-1">
                    {language === 'hi' ? 'नया पासवर्ड (कम से कम 6 अक्षर)' : 'New Password (Min 6 characters)'} *
                  </label>
                  <div className="relative">
                    <input
                      type={showResetPassword ? 'text' : 'password'}
                      required
                      minLength={6}
                      disabled={isLoading}
                      value={newResetPassword}
                      onChange={(e) => setNewResetPassword(e.target.value)}
                      placeholder="••••••••"
                      className="w-full bg-tm-bg border border-tm-border text-tm-text p-3 pr-10 rounded-xl text-sm disabled:opacity-60"
                    />
                    <button
                      type="button"
                      onClick={() => setShowResetPassword(v => !v)}
                      aria-label={showResetPassword ? 'Hide password' : 'Show password'}
                      className="absolute right-3 top-1/2 -translate-y-1/2 text-tm-text-muted hover:text-tm-text p-1"
                    >
                      {showResetPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                    </button>
                  </div>
                  {renderPasswordStrengthMeter(newResetPassword)}
                </div>
                <button
                  type="submit"
                  disabled={isLoading || forgotOtpCode.length !== 6}
                  className="w-full min-h-[48px] bg-tm-accent hover:bg-tm-accent-hover disabled:opacity-60 text-tm-accent-fg font-black text-sm rounded-xl transition-all"
                >
                  {isLoading
                    ? (language === 'hi' ? 'सत्यापित हो रहा है...' : 'Verifying OTP...')
                    : (language === 'hi' ? 'OTP सत्यापित करें व पासवर्ड बदलें' : 'Verify OTP & Reset Password')}
                </button>
                <div className="flex items-center justify-between gap-2 pt-1 text-xs">
                  <button
                    type="button"
                    disabled={isLoading}
                    onClick={() => {
                      setOtpFeedback({ status: 'idle' });
                      setForgotStep('request');
                    }}
                    className="text-tm-text-muted hover:text-tm-text font-bold disabled:opacity-50"
                  >
                    ← {language === 'hi' ? 'ईमेल/मोबाइल बदलें' : 'Change Email/Mobile'}
                  </button>
                  <button
                    type="button"
                    disabled={
                      isLoading ||
                      (resendCooldown > 0 && !(otpFeedback.status === 'error' && otpFeedback.canResendNow))
                    }
                    onClick={() => void handleForgotResendOtp()}
                    className="text-tm-accent disabled:text-tm-text-muted font-bold hover:underline flex items-center gap-1"
                  >
                    <RefreshCw className={`w-3 h-3 ${isLoading ? 'animate-spin' : ''}`} />
                    <span>
                      {resendCooldown > 0 && !(otpFeedback.status === 'error' && otpFeedback.canResendNow)
                        ? `${resendCooldown}s`
                        : (language === 'hi' ? 'नया OTP भेजें' : 'Resend OTP')}
                    </span>
                  </button>
                </div>
              </form>
            ) : (
              <form onSubmit={handleForgotSendOtp} className="space-y-4">
                <p className="text-xs text-tm-text-soft">
                  {language === 'hi'
                    ? 'पासवर्ड रीसेट OTP प्राप्त करने के लिए अपना पंजीकृत ईमेल या मोबाइल नंबर दर्ज करें।'
                    : 'Enter your registered Email or Mobile number to receive a password reset OTP.'}
                </p>
                <input
                  type="text"
                  required
                  placeholder="Email or Mobile (+917607640067)"
                  value={forgotIdentifier}
                  onChange={(e) => setForgotIdentifier(e.target.value)}
                  className="w-full bg-tm-bg border border-tm-border text-tm-text p-3 rounded-xl text-sm"
                />
                {renderChannelSelector()}
                <button
                  type="submit"
                  disabled={isLoading}
                  className="w-full min-h-[48px] bg-tm-accent text-tm-accent-fg font-black text-sm rounded-xl"
                >
                  {language === 'hi' ? 'रीसेट OTP भेजें' : 'Send Reset OTP'}
                </button>
                <button
                  type="button"
                  onClick={() => switchMode('login')}
                  className="w-full text-center text-xs text-tm-text-muted hover:text-tm-text"
                >
                  {language === 'hi' ? 'वापस लॉगिन पर जाएं' : 'Back to Login'}
                </button>
              </form>
            )}
          </div>
        )}

        {/* MODE 4: FULL REGISTRATION FORM */}
        {mode === 'register' && (
          <form onSubmit={handleRegisterSubmit} className="space-y-4">
            {/* CIA Security & Uniqueness Integrity Notice */}
            <div className="bg-tm-bg border border-tm-border rounded-xl px-3.5 py-2.5 flex items-center gap-2.5 text-xs text-tm-text-soft">
              <ShieldCheck className="w-4 h-4 text-emerald-600 dark:text-emerald-400 shrink-0" />
              <span>
                {language === 'hi'
                  ? 'सटीक विवरण भरने से व्यक्तिगत मॉक टेस्ट, स्कोर कार्ड प्रमाण-पत्र और परीक्षा अलर्ट स्वतः सक्रिय हो जाएंगे।'
                  : 'Complete your candidate profile for personalized mock test recommendations, verified score certificates & exam alerts.'}
              </span>
            </div>

            {/* SECTION 1: PERSONAL DETAILS & PHOTO */}
            <div className="bg-tm-bg/70 border border-tm-border rounded-2xl p-4 space-y-3.5">
              <div className="flex items-center gap-2 border-b border-tm-border pb-2">
                <User className="w-4 h-4 text-tm-accent shrink-0" />
                <h3 className="text-xs sm:text-sm font-black uppercase tracking-wider text-tm-text">
                  {language === 'hi' ? '1. व्यक्तिगत विवरण एवं फोटो' : '1. Personal Details & Photo'}
                </h3>
              </div>

              {/* Photo Upload & Preview */}
              <div className="flex items-center gap-4 bg-tm-surface p-3 rounded-xl border border-tm-border">
                <CircularAvatar
                  src={photoUrl}
                  alt={fullName || 'Candidate'}
                  fallbackText={fullName || 'TM'}
                  size="lg"
                  ringTone="accent"
                />
                <div className="space-y-1">
                  <span className="text-xs font-bold text-tm-text block">
                    {t('photoUpload')}
                  </span>
                  <label className="inline-flex items-center gap-1.5 bg-tm-surface-alt hover:bg-tm-border text-tm-text border border-tm-border px-3 py-1.5 rounded-lg text-xs font-bold cursor-pointer transition-colors">
                    <Upload className="w-3.5 h-3.5 text-tm-accent" />
                    <span>{language === 'hi' ? 'फोटो चुनें' : 'Choose Photo'}</span>
                    <input
                      type="file"
                      accept="image/*"
                      onChange={handlePhotoUpload}
                      className="hidden"
                    />
                  </label>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="text-xs font-bold text-tm-text-soft block mb-1">
                    {t('fullName')} *
                  </label>
                  <input
                    type="text"
                    required
                    placeholder={language === 'hi' ? 'उदा. राहुल कुमार (Rahul Kumar)' : 'e.g. Rahul Kumar'}
                    value={fullName}
                    onChange={(e) => setFullName(e.target.value)}
                    className="w-full bg-tm-surface border border-tm-border text-tm-text px-3 py-2.5 rounded-xl text-sm"
                  />
                </div>

                <div>
                  <label className="text-xs font-bold text-tm-text-soft block mb-1">
                    {language === 'hi' ? 'पिता / अभिभावक का नाम' : "Father's / Guardian's Name"} *
                  </label>
                  <input
                    type="text"
                    required
                    placeholder={language === 'hi' ? 'उदा. राजेश कुमार सिंह' : 'e.g. Rajesh Kumar Singh'}
                    value={fatherName}
                    onChange={(e) => setFatherName(e.target.value)}
                    className="w-full bg-tm-surface border border-tm-border text-tm-text px-3 py-2.5 rounded-xl text-sm"
                  />
                </div>

                <div>
                  <label className="text-xs font-bold text-tm-text-soft block mb-1">
                    {t('dob')} *
                  </label>
                  <input
                    type="date"
                    required
                    value={dob}
                    onChange={(e) => setDob(e.target.value)}
                    className="w-full bg-tm-surface border border-tm-border text-tm-text px-3 py-2.5 rounded-xl text-sm"
                  />
                </div>

                <SelectDropdown
                  label={`${t('gender')} *`}
                  value={gender}
                  options={[
                    { value: 'Male', label: language === 'hi' ? 'पुरुष (Male)' : 'Male (पुरुष)' },
                    { value: 'Female', label: language === 'hi' ? 'महिला (Female)' : 'Female (महिला)' },
                    { value: 'Other', label: language === 'hi' ? 'अन्य (Other)' : 'Other (अन्य)' },
                  ]}
                  onChange={(val) => setGender(val as Gender)}
                />

                <div className="sm:col-span-2">
                  <SelectDropdown
                    label={`${t('category')} *`}
                    value={category}
                    options={[
                      { value: 'General', label: 'General (सामान्य)' },
                      { value: 'OBC', label: 'OBC (अन्य पिछड़ा वर्ग)' },
                      { value: 'SC', label: 'SC (अनुसूचित जाति)' },
                      { value: 'ST', label: 'ST (अनुसूचित जनजाति)' },
                    ]}
                    onChange={(val) => setCategory(val as Category)}
                  />
                </div>
              </div>
            </div>

            {/* SECTION 2: CONTACT & LOCATION DETAILS */}
            <div className="bg-tm-bg/70 border border-tm-border rounded-2xl p-4 space-y-3.5">
              <div className="flex items-center gap-2 border-b border-tm-border pb-2">
                <MapPin className="w-4 h-4 text-tm-accent shrink-0" />
                <h3 className="text-xs sm:text-sm font-black uppercase tracking-wider text-tm-text">
                  {language === 'hi' ? '2. संपर्क एवं पता विवरण' : '2. Contact & Location Details'}
                </h3>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="text-xs font-bold text-tm-text-soft block mb-1">
                    {t('emailId')} *
                  </label>
                  <input
                    type="email"
                    required
                    placeholder="student@example.com"
                    value={email}
                    onChange={(e) => {
                      setEmail(e.target.value);
                      if (duplicateField === 'email' || duplicateField === 'both') {
                        setDuplicateField(duplicateField === 'both' ? 'mobile' : null);
                        setErrorMessage(null);
                      }
                    }}
                    className={`w-full bg-tm-surface border text-tm-text px-3 py-2.5 rounded-xl text-sm ${
                      duplicateField === 'email' || duplicateField === 'both'
                        ? 'border-red-500 ring-2 ring-red-500/25'
                        : 'border-tm-border'
                    }`}
                  />
                </div>

                <div>
                  <label className="text-xs font-bold text-tm-text-soft block mb-1">
                    {t('mobileNumber')} *
                  </label>
                  <input
                    type="tel"
                    required
                    placeholder="+917607640067"
                    value={mobile}
                    onChange={(e) => {
                      setMobile(e.target.value);
                      if (duplicateField === 'mobile' || duplicateField === 'both') {
                        setDuplicateField(duplicateField === 'both' ? 'email' : null);
                        setErrorMessage(null);
                      }
                    }}
                    className={`w-full bg-tm-surface border text-tm-text px-3 py-2.5 rounded-xl text-sm ${
                      duplicateField === 'mobile' || duplicateField === 'both'
                        ? 'border-red-500 ring-2 ring-red-500/25'
                        : 'border-tm-border'
                    }`}
                  />
                </div>

                <SelectDropdown
                  label={`${language === 'hi' ? 'राज्य / केंद्र शासित प्रदेश' : 'State / UT'} *`}
                  value={stateName}
                  options={[
                    { value: 'Uttar Pradesh', label: 'Uttar Pradesh (उत्तर प्रदेश)' },
                    { value: 'Bihar', label: 'Bihar (बिहार)' },
                    { value: 'Madhya Pradesh', label: 'Madhya Pradesh (मध्य प्रदेश)' },
                    { value: 'Rajasthan', label: 'Rajasthan (राजस्थान)' },
                    { value: 'Uttarakhand', label: 'Uttarakhand (उत्तराखंड)' },
                    { value: 'Delhi NCR', label: 'Delhi NCR (दिल्ली एनसीआर)' },
                    { value: 'Haryana', label: 'Haryana (हरियाणा)' },
                    { value: 'Jharkhand', label: 'Jharkhand (झारखंड)' },
                    { value: 'Other', label: language === 'hi' ? 'अन्य राज्य' : 'Other State / UT' },
                  ]}
                  onChange={(val) => setStateName(val)}
                />

                <div>
                  <label className="text-xs font-bold text-tm-text-soft block mb-1">
                    {t('district')} *
                  </label>
                  <input
                    type="text"
                    required
                    placeholder={language === 'hi' ? 'उदा. जौनपुर, प्रयागराज, लखनऊ' : 'e.g. Jaunpur, Prayagraj, Lucknow'}
                    value={district}
                    onChange={(e) => setDistrict(e.target.value)}
                    className="w-full bg-tm-surface border border-tm-border text-tm-text px-3 py-2.5 rounded-xl text-sm"
                  />
                </div>

                <div>
                  <label className="text-xs font-bold text-tm-text-soft block mb-1">
                    {language === 'hi' ? 'पिनकोड (PIN Code)' : '6-Digit PIN Code'}
                  </label>
                  <input
                    type="text"
                    inputMode="numeric"
                    maxLength={6}
                    placeholder="222001"
                    value={pincode}
                    onChange={(e) => setPincode(e.target.value.replace(/[^\d]/g, '').slice(0, 6))}
                    className="w-full bg-tm-surface border border-tm-border text-tm-text px-3 py-2.5 rounded-xl text-sm tabular-nums"
                  />
                </div>

                <div>
                  <label className="text-xs font-bold text-tm-text-soft block mb-1">
                    {language === 'hi' ? 'पूरा पता / ग्राम / मोहल्ला' : 'Correspondence Address / Locality'}
                  </label>
                  <input
                    type="text"
                    maxLength={200}
                    placeholder={language === 'hi' ? 'मकान नं., मोहल्ला/ग्राम, तहसील' : 'House No., Locality / Village, Post'}
                    value={address}
                    onChange={(e) => setAddress(e.target.value)}
                    className="w-full bg-tm-surface border border-tm-border text-tm-text px-3 py-2.5 rounded-xl text-sm"
                  />
                </div>
              </div>
            </div>

            {/* SECTION 3: ACADEMIC & EXAM TARGET */}
            <div className="bg-tm-bg/70 border border-tm-border rounded-2xl p-4 space-y-3.5">
              <div className="flex items-center gap-2 border-b border-tm-border pb-2">
                <GraduationCap className="w-4 h-4 text-tm-accent shrink-0" />
                <h3 className="text-xs sm:text-sm font-black uppercase tracking-wider text-tm-text">
                  {language === 'hi' ? '3. शैक्षणिक योग्यता एवं परीक्षा लक्ष्य' : '3. Academic Qualification & Exam Goal'}
                </h3>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <SelectDropdown
                  label={`${t('qualification')} *`}
                  value={qualification}
                  options={[
                    { value: 'B.Ed', label: 'B.Ed (Bachelor of Education)' },
                    { value: 'D.El.Ed', label: 'D.El.Ed (Diploma in Elementary Edu.)' },
                    { value: 'B.T.C', label: 'B.T.C (Basic Teaching Certificate)' },
                    { value: 'Other', label: 'Other / Integrated B.A.-B.Ed' },
                  ]}
                  onChange={(val) => setQualification(val as Qualification)}
                />

                <SelectDropdown<'Passed' | 'Appearing'>
                  label={language === 'hi' ? 'योग्यता स्थिति *' : 'Qualification Status *'}
                  value={qualificationStatus}
                  options={[
                    { value: 'Passed', label: language === 'hi' ? 'उत्तीर्ण (Passed)' : 'Passed / Completed' },
                    { value: 'Appearing', label: language === 'hi' ? 'अध्ययनरत (Appearing)' : 'Appearing / Final Year' },
                  ]}
                  onChange={(val) => setQualificationStatus(val)}
                />

                <div>
                  <label className="text-xs font-bold text-tm-text-soft block mb-1">
                    {language === 'hi' ? 'उत्तीर्ण / संभावित वर्ष' : 'Passing / Expected Year'}
                  </label>
                  <input
                    type="text"
                    inputMode="numeric"
                    maxLength={4}
                    placeholder="2024"
                    value={passingYear}
                    onChange={(e) => setPassingYear(e.target.value.replace(/[^\d]/g, '').slice(0, 4))}
                    className="w-full bg-tm-surface border border-tm-border text-tm-text px-3 py-2.5 rounded-xl text-sm tabular-nums"
                  />
                </div>

                <div>
                  <label className="text-xs font-bold text-tm-text-soft block mb-1">
                    {language === 'hi' ? 'महाविद्यालय / विश्वविद्यालय / DIET' : 'College / University / DIET Name'}
                  </label>
                  <input
                    type="text"
                    maxLength={120}
                    placeholder={language === 'hi' ? 'उदा. VBSPU Jaunpur / DIET' : 'e.g. VBSPU Jaunpur / DIET'}
                    value={institution}
                    onChange={(e) => setInstitution(e.target.value)}
                    className="w-full bg-tm-surface border border-tm-border text-tm-text px-3 py-2.5 rounded-xl text-sm"
                  />
                </div>

                <SelectDropdown<ExamType>
                  label={`${language === 'hi' ? 'लक्ष्य परीक्षा' : 'Target Exam'} *`}
                  labelIcon={<Target className="w-3.5 h-3.5 text-tm-accent" />}
                  value={targetExam}
                  options={[
                    { value: 'UPTET', label: 'UPTET (Uttar Pradesh TET)' },
                    { value: 'CTET', label: 'CTET (Central TET)' },
                    { value: 'SUPER_TET_PRT', label: 'Super TET Primary (PRT)' },
                    { value: 'SUPER_TET_JUNIOR', label: 'Super TET Junior (6–8)' },
                    { value: 'TGT', label: 'UP TGT (Trained Graduate Teacher)' },
                    { value: 'PGT', label: 'UP PGT (Post Graduate Teacher)' },
                  ]}
                  onChange={(val) => setTargetExam(val)}
                />

                <SelectDropdown<'Paper 1' | 'Paper 2' | 'Both'>
                  label={`${language === 'hi' ? 'पेपर स्तर' : 'Target Paper Level'} *`}
                  value={targetPaper}
                  options={[
                    { value: 'Both', label: language === 'hi' ? 'दोनों (Paper 1 & Paper 2)' : 'Both (Paper 1 & Paper 2)' },
                    { value: 'Paper 1', label: language === 'hi' ? 'Paper 1 (कक्षा 1–5 प्राथमिक)' : 'Paper 1 (Primary Class 1–5)' },
                    { value: 'Paper 2', label: language === 'hi' ? 'Paper 2 (कक्षा 6–8 उच्च प्राथमिक)' : 'Paper 2 (Junior Class 6–8)' },
                  ]}
                  onChange={(val) => setTargetPaper(val)}
                />

                <div className="sm:col-span-2">
                  <SelectDropdown<'Hindi' | 'English' | 'Bilingual'>
                    label={language === 'hi' ? 'पसंदीदा अध्ययन माध्यम (Medium)' : 'Preferred Study Medium'}
                    value={studyMedium}
                    options={[
                      { value: 'Bilingual', label: language === 'hi' ? 'द्विभाषी (हिंदी + English दोनों)' : 'Bilingual (Hindi + English)' },
                      { value: 'Hindi', label: language === 'hi' ? 'हिंदी माध्यम (Hindi)' : 'Hindi Medium' },
                      { value: 'English', label: language === 'hi' ? 'अंग्रेजी माध्यम (English)' : 'English Medium' },
                    ]}
                    onChange={(val) => setStudyMedium(val)}
                  />
                </div>
              </div>
            </div>

            {/* SECTION 4: PASSWORD, ALERTS & OTP VERIFICATION */}
            <div className="bg-tm-bg/70 border border-tm-border rounded-2xl p-4 space-y-3.5">
              <div className="flex items-center gap-2 border-b border-tm-border pb-2">
                <KeyRound className="w-4 h-4 text-tm-accent shrink-0" />
                <h3 className="text-xs sm:text-sm font-black uppercase tracking-wider text-tm-text">
                  {language === 'hi' ? '4. पासवर्ड एवं परीक्षा अलर्ट प्राथमिकताएं' : '4. Account Password & Alert Preferences'}
                </h3>
              </div>

              {/* Password & Confirm Password */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="text-xs font-bold text-tm-text-soft block mb-1">
                    {t('password')} *
                  </label>
                  <div className="relative">
                    <input
                      type={showRegPassword ? 'text' : 'password'}
                      required
                      minLength={6}
                      placeholder="कम से कम 6 अक्षर (Min 6 Characters)"
                      value={regPassword}
                      onChange={(e) => setRegPassword(e.target.value)}
                      className="w-full bg-tm-surface border border-tm-border text-tm-text px-3 py-2.5 pr-10 rounded-xl text-sm"
                    />
                    <button
                      type="button"
                      onClick={() => setShowRegPassword(v => !v)}
                      aria-label={showRegPassword ? 'Hide password' : 'Show password'}
                      className="absolute right-3 top-1/2 -translate-y-1/2 text-tm-text-muted hover:text-tm-text p-1"
                    >
                      {showRegPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                    </button>
                  </div>
                </div>

                <div>
                  <label className="text-xs font-bold text-tm-text-soft block mb-1">
                    {language === 'hi' ? 'पासवर्ड की पुष्टि करें' : 'Confirm Password'} *
                  </label>
                  <div className="relative">
                    <input
                      type={showConfirmRegPassword ? 'text' : 'password'}
                      required
                      minLength={6}
                      placeholder={
                        language === 'hi'
                          ? 'पासवर्ड दोबारा लिखें'
                          : 'Re-enter your password'
                      }
                      value={confirmRegPassword}
                      onChange={(e) => setConfirmRegPassword(e.target.value)}
                      className={`w-full bg-tm-surface border text-tm-text px-3 py-2.5 pr-10 rounded-xl text-sm transition-colors ${
                        confirmRegPassword.length === 0
                          ? 'border-tm-border'
                          : regPassword === confirmRegPassword
                          ? 'border-emerald-500/70 focus:border-emerald-500'
                          : 'border-rose-500/70 focus:border-rose-500'
                      }`}
                    />
                    <button
                      type="button"
                      onClick={() => setShowConfirmRegPassword(v => !v)}
                      aria-label={showConfirmRegPassword ? 'Hide confirm password' : 'Show confirm password'}
                      className="absolute right-3 top-1/2 -translate-y-1/2 text-tm-text-muted hover:text-tm-text p-1"
                    >
                      {showConfirmRegPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                    </button>
                  </div>
                  {confirmRegPassword.length > 0 && (
                    <p
                      className={`mt-1 text-[11px] font-bold flex items-center gap-1 ${
                        regPassword === confirmRegPassword
                          ? 'text-emerald-700 dark:text-emerald-400'
                          : 'text-rose-700 dark:text-rose-400'
                      }`}
                    >
                      {regPassword === confirmRegPassword ? (
                        <>
                          <CheckCircle2 className="w-3.5 h-3.5 shrink-0" />
                          <span>{language === 'hi' ? 'पासवर्ड मेल खाते हैं' : 'Passwords match'}</span>
                        </>
                      ) : (
                        <>
                          <AlertCircle className="w-3.5 h-3.5 shrink-0" />
                          <span>{language === 'hi' ? 'पासवर्ड मेल नहीं खाते' : 'Passwords do not match'}</span>
                        </>
                      )}
                    </p>
                  )}
                </div>
              </div>

              {renderPasswordStrengthMeter(regPassword)}

              {/* Alert & Notification Opt-in */}
              <div className="space-y-2 pt-1">
                <span className="text-xs font-bold text-tm-text-soft flex items-center gap-1.5">
                  <Bell className="w-3.5 h-3.5 text-tm-accent" />
                  <span>{language === 'hi' ? 'परीक्षा व भर्ती अलर्ट प्राप्त करें:' : 'Receive Exam & Vacancy Alerts via:'}</span>
                </span>
                <div className="grid grid-cols-2 gap-2 text-xs">
                  <label className="flex items-center gap-2 p-2.5 rounded-xl bg-tm-surface border border-tm-border cursor-pointer">
                    <input
                      type="checkbox"
                      checked={regEmailUpdates}
                      onChange={(e) => setRegEmailUpdates(e.target.checked)}
                      className="accent-tm-accent w-4 h-4 rounded"
                    />
                    <span className="font-semibold text-tm-text">
                      {language === 'hi' ? 'ईमेल अपडेट' : 'Email Updates'}
                    </span>
                  </label>
                  <label className="flex items-center gap-2 p-2.5 rounded-xl bg-tm-surface border border-tm-border cursor-pointer">
                    <input
                      type="checkbox"
                      checked={regSmsAlerts}
                      onChange={(e) => setRegSmsAlerts(e.target.checked)}
                      className="accent-tm-accent w-4 h-4 rounded"
                    />
                    <span className="font-semibold text-tm-text">
                      {language === 'hi' ? 'SMS परीक्षा अलर्ट' : 'SMS Exam Alerts'}
                    </span>
                  </label>
                  <label className="flex items-center gap-2 p-2.5 rounded-xl bg-tm-surface border border-tm-border cursor-pointer">
                    <input
                      type="checkbox"
                      checked={regWhatsappAlerts}
                      onChange={(e) => setRegWhatsappAlerts(e.target.checked)}
                      className="accent-tm-accent w-4 h-4 rounded"
                    />
                    <span className="font-semibold text-tm-text flex items-center gap-1">
                      <MessageSquare className="w-3 h-3 text-emerald-600 dark:text-emerald-400" />
                      {language === 'hi' ? 'WhatsApp अलर्ट' : 'WhatsApp Alerts'}
                    </span>
                  </label>
                  <label className="flex items-center gap-2 p-2.5 rounded-xl bg-tm-surface border border-tm-border cursor-pointer">
                    <input
                      type="checkbox"
                      checked={regPushNotifications}
                      onChange={(e) => setRegPushNotifications(e.target.checked)}
                      className="accent-tm-accent w-4 h-4 rounded"
                    />
                    <span className="font-semibold text-tm-text">
                      {language === 'hi' ? 'पुश नोटिफिकेशन' : 'Push Notifications'}
                    </span>
                  </label>
                </div>
              </div>

              {renderChannelSelector()}
            </div>

            <button
              type="submit"
              disabled={isLoading}
              className="w-full min-h-[50px] bg-tm-accent hover:bg-tm-accent-hover disabled:opacity-60 text-tm-accent-fg font-black text-base rounded-2xl shadow-xl shadow-tm-accent/25 flex items-center justify-center gap-2 active:scale-95 transition-all"
            >
              <UserPlus className="w-5 h-5" />
              <span>{language === 'hi' ? 'पंजीकरण करें व OTP भेजें' : 'Register & Send Verification OTP'}</span>
            </button>

            <div className="text-center pt-1">
              <button
                type="button"
                onClick={() => switchMode('login')}
                className="text-xs sm:text-sm font-bold text-tm-text-soft hover:text-tm-accent"
              >
                {t('alreadyRegistered')}
              </button>
            </div>
          </form>
        )}
      </div>
    </div>
  );
};

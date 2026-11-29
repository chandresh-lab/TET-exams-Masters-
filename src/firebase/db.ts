import {
  collection,
  doc,
  setDoc,
  getDoc,
  getDocs,
  deleteDoc,
  query,
  where,
} from 'firebase/firestore';
import { updateProfile as updateFirebaseAuthProfile } from 'firebase/auth';
import {
  auth,
  db,
  buildFirestoreErrorInfo,
  OperationType,
  ensureFirestoreReachable,
  isFirestoreNetworkUsable,
  markFirestoreUnavailable,
} from './config';
import {
  BookmarkedQuestion,
  LeaderboardEntry,
  LeaderboardExamFilter,
  LeaderboardPeriod,
  LeaderboardResponse,
  MistakeRecord,
  Question,
  ScoreCard,
  UserProfile,
  PaymentRecord,
} from '../types';
import {
  aggregateScoreCardsToLeaderboard,
  getIstPeriodMeta,
  sanitizeLeaderboardExam,
  sanitizeLeaderboardPeriod,
} from '../utils/leaderboardUtils';
import { inferQuestionDifficulty } from '../utils/questionDifficulty';
import {
  readQuestionBankFromSwCache,
  syncQuestionBankToSwCache,
} from '../utils/offlineQuestionCache';
import {
  enqueueCloudMutation,
  isFirebaseAdminUser,
  pullAndMergeCloudData,
  STORAGE_KEYS,
} from '../utils/cloudSync';
import {
  hashCredentialPassword,
  hashIdentityKey,
  isAdminIdentifier,
  normalizeMobileNumber,
  purgeLocalUserCredential,
  saveAuthSessionToken,
  saveUserCredential,
} from '../utils/otpService';

const LOCAL_STORAGE_USERS_KEY = STORAGE_KEYS.USERS;
const LOCAL_STORAGE_SCORECARDS_KEY = STORAGE_KEYS.SCORECARDS;
const LOCAL_STORAGE_DELETED_SCORECARDS_KEY = STORAGE_KEYS.DELETED_SCORECARDS;
const LOCAL_STORAGE_PAYMENTS_KEY = STORAGE_KEYS.PAYMENTS;
const LOCAL_STORAGE_TELEMETRY_KEY = STORAGE_KEYS.TELEMETRY;
const LOCAL_STORAGE_CUSTOM_QUESTIONS_KEY = STORAGE_KEYS.CUSTOM_QUESTIONS;
const LOCAL_STORAGE_DELETED_QUESTIONS_KEY = STORAGE_KEYS.DELETED_QUESTIONS;
const LOCAL_STORAGE_BOOKMARKS_KEY = STORAGE_KEYS.BOOKMARKS;
const LOCAL_STORAGE_DELETED_BOOKMARKS_KEY = STORAGE_KEYS.DELETED_BOOKMARKS;
const LOCAL_STORAGE_MISTAKES_KEY = STORAGE_KEYS.MISTAKES;
const LOCAL_STORAGE_DELETED_MISTAKES_KEY = STORAGE_KEYS.DELETED_MISTAKES;
const FIRESTORE_READ_TIMEOUT_MS = 5000;

async function withFirestoreTimeout<T>(promise: Promise<T>, ms = FIRESTORE_READ_TIMEOUT_MS): Promise<T> {
  if (!isFirestoreNetworkUsable()) {
    throw new Error('Client is offline');
  }
  const reachable = await ensureFirestoreReachable();
  if (!reachable || !isFirestoreNetworkUsable()) {
    throw new Error('Firestore backend temporarily unreachable');
  }
  let timer: ReturnType<typeof setTimeout> | undefined;
  try {
    return await Promise.race([
      promise,
      new Promise<T>((_, reject) => {
        timer = setTimeout(() => {
          const timeoutErr = new Error('Firestore read timeout');
          markFirestoreUnavailable(timeoutErr);
          reject(timeoutErr);
        }, ms);
      }),
    ]);
  } catch (err) {
    markFirestoreUnavailable(err);
    throw err;
  } finally {
    if (timer !== undefined) clearTimeout(timer);
  }
}

// -------------------------------------------------------------
// LOCAL STORAGE BACKING LAYER (Zero data loss offline + refresh)
// -------------------------------------------------------------
function getLocal<T>(key: string, defaultVal: T): T {
  try {
    const raw = localStorage.getItem(key);
    if (!raw) return defaultVal;
    return JSON.parse(raw) as T;
  } catch (err) {
    console.error('Local storage read error for key:', key, err);
    return defaultVal;
  }
}

function setLocal<T>(key: string, data: T) {
  try {
    localStorage.setItem(key, JSON.stringify(data));
  } catch (err) {
    console.error('Local storage write error for key:', key, err);
  }
}

const ADMIN_MOBILE = '+917607640067';

function normalizeAdminUser(profile: UserProfile): UserProfile {
  const isAdminAccount =
    profile.role === 'admin' ||
    profile.email === 'aaravitssolutions@gmail.com' ||
    profile.email === '76076ck@gmail.com' ||
    profile.email === 'admin@aaravitsolutions.com' ||
    profile.uid === 'user-76076ck';

  let next = profile;
  if (isAdminAccount && profile.email === '76076ck@gmail.com') {
    next = { ...next, email: 'aaravitssolutions@gmail.com' };
  }
  if (
    isAdminAccount &&
    (!next.mobile || next.mobile.replace(/\s+/g, '') === '+919876543210' || next.mobile === '9876543210')
  ) {
    return { ...next, mobile: ADMIN_MOBILE };
  }
  return next;
}

// -------------------------------------------------------------
// USER OPERATIONS
// -------------------------------------------------------------
export async function saveUserProfile(profile: UserProfile): Promise<void> {
  const cleanProfile = normalizeAdminUser({
    ...profile,
    updatedAt: profile.updatedAt || new Date().toISOString(),
  });

  // 1. Save locally for instant availability
  const allUsers = getLocal<Record<string, UserProfile>>(LOCAL_STORAGE_USERS_KEY, {});
  allUsers[cleanProfile.uid] = cleanProfile;
  setLocal(LOCAL_STORAGE_USERS_KEY, allUsers);

  // 2. Queue into persistent cloud outbox & trigger /api/cloud/push + Firestore sync
  enqueueCloudMutation({ users: { [cleanProfile.uid]: cleanProfile } }, true);

  // 3. Direct Firestore write & Firebase Auth profile sync when authenticated
  const fbUser = auth.currentUser;
  if (fbUser && (fbUser.uid === cleanProfile.uid || isFirebaseAdminUser())) {
    const reachable = await ensureFirestoreReachable();
    if (reachable && isFirestoreNetworkUsable()) {
      try {
        const firestoreUserDoc = isFirebaseAdminUser()
          ? cleanProfile
          : (() => {
              const { plan: _p, planId: _pid, planTitle: _pt, planAssignedAt: _pa, role: _r, ...safeFields } = cleanProfile;
              return { ...safeFields, role: 'candidate' as const };
            })();
        await setDoc(doc(db, 'users', cleanProfile.uid), firestoreUserDoc, { merge: true });
        if (isFirebaseAdminUser() && (cleanProfile.role === 'admin' || cleanProfile.email === 'admin@aaravitsolutions.com' || cleanProfile.email === 'aaravitssolutions@gmail.com')) {
          await setDoc(
            doc(db, 'admins', cleanProfile.uid),
            {
              email: cleanProfile.email,
              grantedAt: new Date().toISOString(),
            },
            { merge: true }
          );
        }
      } catch (error) {
        markFirestoreUnavailable(error);
        console.warn('Firestore user sync notice (cloud & local backup retained):', buildFirestoreErrorInfo(error, OperationType.WRITE, `users/${cleanProfile.uid}`));
      }
    }

    if (fbUser.uid === cleanProfile.uid || fbUser.email?.toLowerCase() === cleanProfile.email?.toLowerCase()) {
      const authPatch: { displayName?: string; photoURL?: string } = {};
      if (cleanProfile.fullName) authPatch.displayName = cleanProfile.fullName;
      if (cleanProfile.photoUrl && /^https?:\/\//i.test(cleanProfile.photoUrl) && cleanProfile.photoUrl.length <= 1500) {
        authPatch.photoURL = cleanProfile.photoUrl;
      }
      if (authPatch.displayName || authPatch.photoURL) {
        await updateFirebaseAuthProfile(fbUser, authPatch).catch(() => {});
      }
    }
  }
}

export async function getUserProfile(uid: string): Promise<UserProfile | null> {
  const localUsers = getLocal<Record<string, UserProfile>>(LOCAL_STORAGE_USERS_KEY, {});
  if (localUsers[uid]) {
    return normalizeAdminUser(localUsers[uid]);
  }

  const fbUser = auth.currentUser;
  if (fbUser && (fbUser.uid === uid || isFirebaseAdminUser())) {
    try {
      const snap = await withFirestoreTimeout(getDoc(doc(db, 'users', uid)));
      if (snap.exists()) {
        const data = normalizeAdminUser({ ...(snap.data() as UserProfile), uid: snap.id });
        localUsers[uid] = data;
        setLocal(LOCAL_STORAGE_USERS_KEY, localUsers);
        return data;
      }
    } catch (error) {
      console.warn('Firestore user fetch notice, checking cloud/local:', buildFirestoreErrorInfo(error, OperationType.GET, `users/${uid}`));
    }
  }

  return null;
}

export async function getAllUsers(): Promise<UserProfile[]> {
  await pullAndMergeCloudData(undefined, false).catch(() => {});

  const localUsers = getLocal<Record<string, UserProfile>>(LOCAL_STORAGE_USERS_KEY, {});
  const normalizedLocal: Record<string, UserProfile> = {};
  Object.values(localUsers).forEach((u) => {
    if (u?.uid) normalizedLocal[u.uid] = normalizeAdminUser(u);
  });
  setLocal(LOCAL_STORAGE_USERS_KEY, normalizedLocal);

  if (isFirebaseAdminUser()) {
    try {
      const snap = await withFirestoreTimeout(getDocs(collection(db, 'users')));
      if (!snap.empty) {
        snap.forEach((d) => {
          const u = normalizeAdminUser({ ...(d.data() as UserProfile), uid: d.id });
          normalizedLocal[u.uid] = u;
        });
        setLocal(LOCAL_STORAGE_USERS_KEY, normalizedLocal);
      }
    } catch (error) {
      console.warn('Using merged cloud/local users cache:', buildFirestoreErrorInfo(error, OperationType.LIST, 'users'));
    }
  }

  return Object.values(normalizedLocal);
}

export async function findUserByIdentifier(identifier: string): Promise<UserProfile | null> {
  const clean = identifier.trim().toLowerCase();
  if (!clean) return null;
  const digits = clean.replace(/[^\d]/g, '');
  const normalized10 = digits.length >= 10 ? digits.slice(-10) : digits;

  const matches = (u: UserProfile) => {
    if (u.email?.trim().toLowerCase() === clean) return true;
    const uDigits = (u.mobile || '').replace(/[^\d]/g, '');
    if (digits && uDigits) {
      if (uDigits === digits) return true;
      if (normalized10.length === 10 && uDigits.endsWith(normalized10)) return true;
    }
    return false;
  };

  // 1. Check local cache immediately
  const localUsers = getLocal<Record<string, UserProfile>>(LOCAL_STORAGE_USERS_KEY, {});
  const localMatch = Object.values(localUsers).find(matches);
  if (localMatch) {
    return normalizeAdminUser(localMatch);
  }

  // 2. Check durable cloud store API (works across devices even before login)
  if (typeof navigator === 'undefined' || navigator.onLine) {
    try {
      const res = await fetch('/api/cloud/find-user', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ identifier: clean }),
      });
      if (res.ok) {
        const data = (await res.json()) as { user?: UserProfile | null };
        if (data?.user?.uid) {
          const normalized = normalizeAdminUser(data.user);
          localUsers[normalized.uid] = normalized;
          setLocal(LOCAL_STORAGE_USERS_KEY, localUsers);
          return normalized;
        }
      }
    } catch {
      // Offline fallback below
    }
  }

  // 3. Fallback to Firestore users collection ONLY when authenticated as Admin
  if (isFirebaseAdminUser()) {
    try {
      const snap = await withFirestoreTimeout(getDocs(collection(db, 'users')));
      const all: UserProfile[] = [];
      snap.forEach((d) => all.push(normalizeAdminUser({ ...(d.data() as UserProfile), uid: d.id })));
      const remoteMatch = all.find(matches);
      if (remoteMatch) {
        localUsers[remoteMatch.uid] = remoteMatch;
        setLocal(LOCAL_STORAGE_USERS_KEY, localUsers);
        return remoteMatch;
      }
    } catch {
      // Ignore fallback error
    }
  }

  return null;
}

export interface DuplicateCheckResult {
  available: boolean;
  duplicateEmail: boolean;
  duplicateMobile: boolean;
  messageHi?: string;
  messageEn?: string;
}

function buildBilingualDuplicateMessages(duplicateEmail: boolean, duplicateMobile: boolean) {
  if (duplicateEmail && duplicateMobile) {
    return {
      messageHi:
        'यह ईमेल आईडी और मोबाइल नंबर पहले से डेटाबेस में पंजीकृत हैं। कृपया नया खाता बनाने के बजाय लॉगिन करें।',
      messageEn:
        'This Email ID and Mobile Number already exist in our database. Duplicate registration is blocked — please login instead.',
    };
  }
  if (duplicateEmail) {
    return {
      messageHi:
        'यह ईमेल आईडी पहले से डेटाबेस में पंजीकृत है। सुरक्षा नियम के तहत एक ही ईमेल से दोबारा पंजीकरण नहीं किया जा सकता।',
      messageEn:
        'This Email ID already exists in our database. Duplicate registration with an existing email is not allowed.',
    };
  }
  return {
    messageHi:
      'यह मोबाइल नंबर पहले से डेटाबेस में पंजीकृत है। सुरक्षा नियम के तहत एक ही मोबाइल नंबर से दोबारा पंजीकरण नहीं किया जा सकता।',
    messageEn:
      'This Mobile Number already exists in our database. Duplicate registration with an existing mobile number is not allowed.',
  };
}

function mobilesEqualCanonical(a?: string, b?: string): boolean {
  const da = (a || '').replace(/[^\d]/g, '');
  const dbStr = (b || '').replace(/[^\d]/g, '');
  if (!da || !dbStr) return false;
  if (da === dbStr) return true;
  const la = da.length >= 10 ? da.slice(-10) : da;
  const lb = dbStr.length >= 10 ? dbStr.slice(-10) : dbStr;
  return la.length === 10 && lb.length === 10 && la === lb;
}

export async function checkRegistrationAvailability(
  email: string,
  mobile: string,
  excludeUid?: string
): Promise<DuplicateCheckResult> {
  const cleanEmail = email.trim().toLowerCase();
  const cleanMobile = normalizeMobileNumber(mobile);
  let duplicateEmail = false;
  let duplicateMobile = false;

  // 1. Protect reserved Admin email/mobile identifiers
  if (cleanEmail && isAdminIdentifier(cleanEmail) && excludeUid !== 'user-76076ck') {
    duplicateEmail = true;
  }
  if (cleanMobile && isAdminIdentifier(cleanMobile) && excludeUid !== 'user-76076ck') {
    duplicateMobile = true;
  }

  // 2. Check local synced users cache immediately
  const localUsers = getLocal<Record<string, UserProfile>>(LOCAL_STORAGE_USERS_KEY, {});
  for (const u of Object.values(localUsers)) {
    if (!u?.uid || (excludeUid && u.uid === excludeUid)) continue;
    if (cleanEmail && u.email?.trim().toLowerCase() === cleanEmail) {
      duplicateEmail = true;
    }
    if (cleanMobile && mobilesEqualCanonical(u.mobile, cleanMobile)) {
      duplicateMobile = true;
    }
  }

  // 3. Check authoritative server Cloud Sync Store
  if (typeof navigator === 'undefined' || navigator.onLine) {
    try {
      const res = await fetch('/api/cloud/check-availability', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email: cleanEmail, mobile: cleanMobile, excludeUid }),
      });
      if (res.ok) {
        const data = (await res.json()) as Partial<DuplicateCheckResult>;
        if (data.duplicateEmail) duplicateEmail = true;
        if (data.duplicateMobile) duplicateMobile = true;
      }
    } catch {
      // Offline fallback gracefully uses local/Firestore checks
    }
  }

  // 4. Check non-PII SHA-256 uniqueness locks in Firestore when authenticated
  if (auth.currentUser && isFirestoreNetworkUsable()) {
    try {
      if (cleanEmail && !duplicateEmail) {
        const emailDocId = hashIdentityKey('email', cleanEmail);
        const emailSnap = await withFirestoreTimeout(getDoc(doc(db, 'uniqueIdentities', emailDocId)));
        if (emailSnap.exists() && emailSnap.data()?.uid !== excludeUid) {
          duplicateEmail = true;
        }
      }
      if (cleanMobile && !duplicateMobile) {
        const mobileDocId = hashIdentityKey('mobile', cleanMobile);
        const mobileSnap = await withFirestoreTimeout(getDoc(doc(db, 'uniqueIdentities', mobileDocId)));
        if (mobileSnap.exists() && mobileSnap.data()?.uid !== excludeUid) {
          duplicateMobile = true;
        }
      }
    } catch {
      // Ignore transient Firestore lookup issues; server lock enforces uniqueness
    }
  }

  if (duplicateEmail || duplicateMobile) {
    return {
      available: false,
      duplicateEmail,
      duplicateMobile,
      ...buildBilingualDuplicateMessages(duplicateEmail, duplicateMobile),
    };
  }

  return { available: true, duplicateEmail: false, duplicateMobile: false };
}

export async function commitAtomicRegistration(
  profile: UserProfile,
  password?: string
): Promise<{
  ok: boolean;
  user?: UserProfile;
  duplicateEmail?: boolean;
  duplicateMobile?: boolean;
  messageHi?: string;
  messageEn?: string;
}> {
  const cleanEmail = profile.email.trim().toLowerCase();
  const cleanMobile = normalizeMobileNumber(profile.mobile);
  const cleanProfile: UserProfile = {
    ...profile,
    email: cleanEmail,
    mobile: cleanMobile || profile.mobile.trim(),
    role: 'candidate', // Strict Integrity: self-registration is strictly candidate-only
    plan: 'free',
    passwordStatus: password ? 'active' : profile.passwordStatus,
    updatedAt: new Date().toISOString(),
  };

  // Pre-flight check (covers offline + local + Firestore locks)
  const preCheck = await checkRegistrationAvailability(cleanEmail, cleanProfile.mobile);
  if (!preCheck.available) {
    return {
      ok: false,
      duplicateEmail: preCheck.duplicateEmail,
      duplicateMobile: preCheck.duplicateMobile,
      messageHi: preCheck.messageHi,
      messageEn: preCheck.messageEn,
    };
  }

  let committedUser = cleanProfile;

  // Atomic server commit (HTTP 409 on race-condition duplicate)
  if (typeof navigator === 'undefined' || navigator.onLine) {
    try {
      const credentialHash = password ? hashCredentialPassword(password) : undefined;
      const res = await fetch('/api/cloud/register', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ user: cleanProfile, credentialHash }),
      });
      const body = await res.json().catch(() => ({}));
      if (!res.ok || body?.ok === false) {
        return {
          ok: false,
          duplicateEmail: Boolean(body?.duplicateEmail),
          duplicateMobile: Boolean(body?.duplicateMobile),
          messageHi: body?.messageHi || 'यह ईमेल या मोबाइल नंबर पहले से पंजीकृत है।',
          messageEn: body?.messageEn || 'This Email ID or Mobile Number is already registered.',
        };
      }
      if (body?.sessionToken) {
        saveAuthSessionToken(String(body.sessionToken));
      }
      if (body?.user?.uid) {
        committedUser = body.user as UserProfile;
      }
    } catch {
      // Offline mode: local check above already passed cleanly
    }
  }

  // Persist credential locally & sync to local cache
  if (password) {
    saveUserCredential(committedUser.email, committedUser.mobile, password);
  }
  const allUsers = getLocal<Record<string, UserProfile>>(LOCAL_STORAGE_USERS_KEY, {});
  allUsers[committedUser.uid] = committedUser;
  setLocal(LOCAL_STORAGE_USERS_KEY, allUsers);
  enqueueCloudMutation({ users: { [committedUser.uid]: committedUser } }, true);

  // Sync non-PII SHA-256 identity locks to Firestore if authenticated
  const fbUser = auth.currentUser;
  if (fbUser && isFirestoreNetworkUsable() && (fbUser.uid === committedUser.uid || isFirebaseAdminUser())) {
    try {
      const createdAt = committedUser.createdAt || new Date().toISOString();
      await setDoc(doc(db, 'uniqueIdentities', hashIdentityKey('email', committedUser.email)), {
        kind: 'email',
        uid: committedUser.uid,
        createdAt,
      });
      if (committedUser.mobile) {
        await setDoc(doc(db, 'uniqueIdentities', hashIdentityKey('mobile', committedUser.mobile)), {
          kind: 'mobile',
          uid: committedUser.uid,
          createdAt,
        });
      }
      await setDoc(doc(db, 'users', committedUser.uid), committedUser, { merge: true });
    } catch (error) {
      markFirestoreUnavailable(error);
    }
  }

  return { ok: true, user: committedUser };
}

export async function updateUserProfileByAdmin(profile: UserProfile): Promise<UserProfile> {
  const cleanEmail = (profile.email || '').trim().toLowerCase();
  const cleanMobile = profile.mobile ? normalizeMobileNumber(profile.mobile) : '';

  const conflictCheck = await checkRegistrationAvailability(cleanEmail, cleanMobile, profile.uid);
  if (!conflictCheck.available) {
    throw new Error(
      `${conflictCheck.messageHi || ''} / ${conflictCheck.messageEn || 'Email ID or Mobile Number already belongs to another account.'}`
    );
  }

  const updated: UserProfile = normalizeAdminUser({
    ...profile,
    email: cleanEmail,
    mobile: cleanMobile || profile.mobile,
    updatedAt: new Date().toISOString(),
  });

  const allUsers = getLocal<Record<string, UserProfile>>(LOCAL_STORAGE_USERS_KEY, {});
  allUsers[updated.uid] = updated;
  setLocal(LOCAL_STORAGE_USERS_KEY, allUsers);

  // Sync active session if the edited user is currently signed in
  try {
    const rawSession = localStorage.getItem(STORAGE_KEYS.SESSION_USER);
    if (rawSession) {
      const sessionUser = JSON.parse(rawSession) as UserProfile;
      if (sessionUser.uid === updated.uid) {
        localStorage.setItem(STORAGE_KEYS.SESSION_USER, JSON.stringify(updated));
      }
    }
  } catch (err) {
    console.warn('Session sync notice:', err);
  }

  enqueueCloudMutation({ users: { [updated.uid]: updated } }, true);

  if (isFirebaseAdminUser() && isFirestoreNetworkUsable()) {
    try {
      await setDoc(doc(db, 'users', updated.uid), updated, { merge: true });
      if (updated.role === 'admin') {
        await setDoc(
          doc(db, 'admins', updated.uid),
          {
            email: updated.email,
            grantedAt: new Date().toISOString(),
          },
          { merge: true }
        );
      } else {
        await deleteDoc(doc(db, 'admins', updated.uid)).catch(() => {});
      }
    } catch (error) {
      markFirestoreUnavailable(error);
      console.warn('Firestore admin update notice (cloud & local cache updated):', buildFirestoreErrorInfo(error, OperationType.UPDATE, `users/${updated.uid}`));
    }
  }

  return updated;
}

export async function deleteUserProfile(uid: string): Promise<void> {
  const allUsers = getLocal<Record<string, UserProfile>>(LOCAL_STORAGE_USERS_KEY, {});
  const doomed = allUsers[uid];
  if (doomed) {
    purgeLocalUserCredential(doomed.email, doomed.mobile);
    delete allUsers[uid];
    setLocal(LOCAL_STORAGE_USERS_KEY, allUsers);
  }

  enqueueCloudMutation({ deletedUserIds: [uid] }, true);

  if (isFirebaseAdminUser() && isFirestoreNetworkUsable()) {
    try {
      if (doomed?.email) {
        await deleteDoc(doc(db, 'uniqueIdentities', hashIdentityKey('email', doomed.email))).catch(() => {});
      }
      if (doomed?.mobile) {
        await deleteDoc(doc(db, 'uniqueIdentities', hashIdentityKey('mobile', doomed.mobile))).catch(() => {});
      }
      await deleteDoc(doc(db, 'users', uid));
      await deleteDoc(doc(db, 'admins', uid)).catch(() => {});
    } catch (error) {
      markFirestoreUnavailable(error);
      console.warn('Firestore user delete notice (removed from cloud & local cache):', buildFirestoreErrorInfo(error, OperationType.DELETE, `users/${uid}`));
    }
  }
}

// -------------------------------------------------------------
// QUESTION BANK OPERATIONS
// -------------------------------------------------------------
export async function getQuestionBank(): Promise<Question[]> {
  const customMap = getLocal<Record<string, Question>>(LOCAL_STORAGE_CUSTOM_QUESTIONS_KEY, {});
  const deletedSet = new Set(getLocal<string[]>(LOCAL_STORAGE_DELETED_QUESTIONS_KEY, []));

  const mergedMap = new Map<string, Question>();
  const swCached = await readQuestionBankFromSwCache();
  if (swCached && swCached.length > 0) {
    swCached.forEach((q) => {
      if (!deletedSet.has(q.id) && q.createdBy !== 'system-tet-bank') {
        mergedMap.set(q.id, q);
      }
    });
  }

  const { SEED_QUESTIONS } = await import('../data/seedQuestions');
  SEED_QUESTIONS.forEach((q) => {
    if (!deletedSet.has(q.id)) {
      mergedMap.set(q.id, q);
    }
  });

  Object.values(customMap).forEach((q) => {
    if (!deletedSet.has(q.id)) {
      mergedMap.set(q.id, q);
    }
  });

  // Public Firestore questions read (fast timeout + reachability fallback)
  if (isFirestoreNetworkUsable() && (await ensureFirestoreReachable())) {
    try {
      const snap = await withFirestoreTimeout(getDocs(collection(db, 'questions')));
      if (!snap.empty) {
        snap.forEach((d) => {
          const remoteQ = { id: d.id, ...d.data() } as Question;
          if (!deletedSet.has(remoteQ.id)) {
            mergedMap.set(remoteQ.id, remoteQ);
            customMap[remoteQ.id] = remoteQ;
          }
        });
        setLocal(LOCAL_STORAGE_CUSTOM_QUESTIONS_KEY, customMap);
      }
    } catch (err) {
      markFirestoreUnavailable(err);
    }
  }

  const finalQuestions = Array.from(mergedMap.values());
  void syncQuestionBankToSwCache(finalQuestions);
  return finalQuestions;
}

export async function addOrUpdateQuestion(question: Question): Promise<void> {
  const customMap = getLocal<Record<string, Question>>(LOCAL_STORAGE_CUSTOM_QUESTIONS_KEY, {});
  customMap[question.id] = question;
  setLocal(LOCAL_STORAGE_CUSTOM_QUESTIONS_KEY, customMap);

  const deletedList = getLocal<string[]>(LOCAL_STORAGE_DELETED_QUESTIONS_KEY, []).filter(
    (id) => id !== question.id
  );
  setLocal(LOCAL_STORAGE_DELETED_QUESTIONS_KEY, deletedList);

  const deletedSet = new Set(deletedList);
  const updatedMap = new Map<string, Question>();
  const { SEED_QUESTIONS } = await import('../data/seedQuestions');
  SEED_QUESTIONS.forEach((q) => {
    if (!deletedSet.has(q.id)) updatedMap.set(q.id, q);
  });
  Object.values(customMap).forEach((q) => {
    if (!deletedSet.has(q.id)) updatedMap.set(q.id, q);
  });
  void syncQuestionBankToSwCache(Array.from(updatedMap.values()));

  enqueueCloudMutation({ questions: { [question.id]: question } }, true);

  if (isFirebaseAdminUser() && isFirestoreNetworkUsable()) {
    try {
      await setDoc(doc(db, 'questions', question.id), question, { merge: true });
    } catch (error) {
      markFirestoreUnavailable(error);
      console.warn('Firestore question sync notice:', buildFirestoreErrorInfo(error, OperationType.WRITE, `questions/${question.id}`));
    }
  }
}

export async function deleteQuestionFromBank(questionId: string): Promise<void> {
  const customMap = getLocal<Record<string, Question>>(LOCAL_STORAGE_CUSTOM_QUESTIONS_KEY, {});
  if (customMap[questionId]) {
    delete customMap[questionId];
    setLocal(LOCAL_STORAGE_CUSTOM_QUESTIONS_KEY, customMap);
  }

  const deletedList = getLocal<string[]>(LOCAL_STORAGE_DELETED_QUESTIONS_KEY, []);
  if (!deletedList.includes(questionId)) {
    deletedList.push(questionId);
    setLocal(LOCAL_STORAGE_DELETED_QUESTIONS_KEY, deletedList);
  }

  const deletedSet = new Set(deletedList);
  const updatedMap = new Map<string, Question>();
  const { SEED_QUESTIONS } = await import('../data/seedQuestions');
  SEED_QUESTIONS.forEach((q) => {
    if (!deletedSet.has(q.id)) updatedMap.set(q.id, q);
  });
  Object.values(customMap).forEach((q) => {
    if (!deletedSet.has(q.id)) updatedMap.set(q.id, q);
  });
  void syncQuestionBankToSwCache(Array.from(updatedMap.values()));

  enqueueCloudMutation({ deletedQuestionIds: [questionId] }, true);

  if (isFirebaseAdminUser() && isFirestoreNetworkUsable()) {
    try {
      await deleteDoc(doc(db, 'questions', questionId));
    } catch (error) {
      markFirestoreUnavailable(error);
      console.warn('Firestore question delete notice:', buildFirestoreErrorInfo(error, OperationType.DELETE, `questions/${questionId}`));
    }
  }
}

// -------------------------------------------------------------
// SCORE CARD OPERATIONS (Upsert + Cloud Auto-Sync)
// -------------------------------------------------------------
export async function saveScoreCard(scoreCard: ScoreCard): Promise<void> {
  const allCards = getLocal<ScoreCard[]>(LOCAL_STORAGE_SCORECARDS_KEY, []);
  const byId = new Map<string, ScoreCard>();
  byId.set(scoreCard.id, scoreCard);
  allCards.forEach((c) => {
    if (c?.id && c.id !== scoreCard.id) byId.set(c.id, c);
  });
  const deduped = Array.from(byId.values()).sort(
    (a, b) => new Date(b.completedAt).getTime() - new Date(a.completedAt).getTime()
  );
  setLocal(LOCAL_STORAGE_SCORECARDS_KEY, deduped);

  enqueueCloudMutation({ scoreCards: { [scoreCard.id]: scoreCard } }, true);

  const fbUser = auth.currentUser;
  if (fbUser && isFirestoreNetworkUsable() && (fbUser.uid === scoreCard.userId || isFirebaseAdminUser())) {
    try {
      await setDoc(doc(db, 'scoreCards', scoreCard.id), scoreCard, { merge: true });
    } catch (error) {
      markFirestoreUnavailable(error);
      console.warn('Firestore score card sync notice:', buildFirestoreErrorInfo(error, OperationType.WRITE, `scoreCards/${scoreCard.id}`));
    }
  }

  // Update non-PII weekly & monthly leaderboard aggregates in Firestore (when signed in)
  void syncLeaderboardEntriesForUser(scoreCard.userId, scoreCard.exam);
}

export async function getUserScoreCards(userId: string): Promise<ScoreCard[]> {
  const allLocal = getLocal<ScoreCard[]>(LOCAL_STORAGE_SCORECARDS_KEY, []);
  const deletedSet = new Set(getLocal<string[]>(LOCAL_STORAGE_DELETED_SCORECARDS_KEY, []));
  const allById = new Map<string, ScoreCard>();
  allLocal.forEach((c) => {
    if (c?.id && !deletedSet.has(c.id)) allById.set(c.id, c);
  });

  // Rule-compliant Firestore read ONLY when signed in to Firebase Auth
  const fbUser = auth.currentUser;
  if (fbUser) {
    try {
      const targetUid = isFirebaseAdminUser() ? userId : fbUser.uid;
      const snap = await withFirestoreTimeout(
        getDocs(query(collection(db, 'scoreCards'), where('userId', '==', targetUid)))
      );
      if (!snap.empty) {
        snap.forEach((d) => {
          const item = { ...(d.data() as ScoreCard), id: d.id };
          if (!deletedSet.has(item.id)) {
            allById.set(item.id, item);
          }
        });
        setLocal(
          LOCAL_STORAGE_SCORECARDS_KEY,
          Array.from(allById.values()).sort(
            (a, b) => new Date(b.completedAt).getTime() - new Date(a.completedAt).getTime()
          )
        );
      }
    } catch (error) {
      console.warn('Firestore scoreCards query notice (using cloud/local cache):', buildFirestoreErrorInfo(error, OperationType.LIST, 'scoreCards'));
    }
  }

  return Array.from(allById.values())
    .filter((c) => c.userId === userId && !deletedSet.has(c.id))
    .sort((a, b) => new Date(b.completedAt).getTime() - new Date(a.completedAt).getTime());
}

export async function getAllScoreCards(): Promise<ScoreCard[]> {
  await pullAndMergeCloudData(undefined, false).catch(() => {});

  const allLocal = getLocal<ScoreCard[]>(LOCAL_STORAGE_SCORECARDS_KEY, []);
  const deletedSet = new Set(getLocal<string[]>(LOCAL_STORAGE_DELETED_SCORECARDS_KEY, []));
  const byId = new Map<string, ScoreCard>();
  allLocal.forEach((c) => {
    if (c?.id && !deletedSet.has(c.id)) byId.set(c.id, c);
  });

  if (isFirebaseAdminUser()) {
    try {
      const snap = await withFirestoreTimeout(getDocs(collection(db, 'scoreCards')));
      if (!snap.empty) {
        snap.forEach((d) => {
          const item = { ...(d.data() as ScoreCard), id: d.id };
          if (!deletedSet.has(item.id)) {
            byId.set(item.id, item);
          }
        });
        setLocal(
          LOCAL_STORAGE_SCORECARDS_KEY,
          Array.from(byId.values()).sort(
            (a, b) => new Date(b.completedAt).getTime() - new Date(a.completedAt).getTime()
          )
        );
      }
    } catch (error) {
      console.warn('Reading all score cards from merged cache:', buildFirestoreErrorInfo(error, OperationType.LIST, 'scoreCards'));
    }
  }

  return Array.from(byId.values())
    .filter((c) => !deletedSet.has(c.id))
    .sort((a, b) => new Date(b.completedAt).getTime() - new Date(a.completedAt).getTime());
}

export async function deleteScoreCardFromDatabase(scoreCardId: string): Promise<void> {
  await deleteScoreCardsBulkFromDatabase([scoreCardId]);
}

export async function deleteScoreCardsBulkFromDatabase(scoreCardIds: string[]): Promise<void> {
  const uniqueIds = Array.from(new Set(scoreCardIds.filter(Boolean)));
  if (uniqueIds.length === 0) return;

  const idSet = new Set(uniqueIds);
  const allLocal = getLocal<ScoreCard[]>(LOCAL_STORAGE_SCORECARDS_KEY, []);
  setLocal(
    LOCAL_STORAGE_SCORECARDS_KEY,
    allLocal.filter((c) => c?.id && !idSet.has(c.id))
  );

  const deletedList = getLocal<string[]>(LOCAL_STORAGE_DELETED_SCORECARDS_KEY, []);
  const mergedDeleted = Array.from(new Set([...deletedList, ...uniqueIds]));
  setLocal(LOCAL_STORAGE_DELETED_SCORECARDS_KEY, mergedDeleted);

  enqueueCloudMutation({ deletedScoreCardIds: uniqueIds }, true);

  if (isFirebaseAdminUser() && isFirestoreNetworkUsable()) {
    await Promise.allSettled(
      uniqueIds.map(async (scId) => {
        try {
          await deleteDoc(doc(db, 'scoreCards', scId));
        } catch (error) {
          markFirestoreUnavailable(error);
          console.warn(
            'Firestore scoreCard delete notice:',
            buildFirestoreErrorInfo(error, OperationType.DELETE, `scoreCards/${scId}`)
          );
        }
      })
    );
  }
}

// -------------------------------------------------------------
// TELEMETRY OPERATIONS (Rule-compliant Owner Query + Cloud Sync)
// -------------------------------------------------------------
export interface TelemetryLog {
  id: string;
  userId: string;
  eventType: 'quiz_completed' | 'quiz_started' | 'question_answered' | 'login' | 'daily_streak_updated';
  timestamp: string;
  details?: Record<string, any>;
}

export async function logTelemetry(
  log: Omit<TelemetryLog, 'id' | 'timestamp'> & { id?: string; timestamp?: string }
): Promise<void> {
  const completeLog: TelemetryLog = {
    id: log.id || 'tel-' + Date.now() + '-' + Math.random().toString(36).substring(2, 7),
    userId: log.userId,
    eventType: log.eventType,
    timestamp: log.timestamp || new Date().toISOString(),
    details: log.details || {},
  };

  try {
    const existing = getLocal<TelemetryLog[]>(LOCAL_STORAGE_TELEMETRY_KEY, []);
    const filtered = existing.filter((t) => t.id !== completeLog.id);
    filtered.unshift(completeLog);
    setLocal(LOCAL_STORAGE_TELEMETRY_KEY, filtered.slice(0, 500));
  } catch (e) {
    console.warn('Local telemetry error:', e);
  }

  enqueueCloudMutation({ telemetry: { [completeLog.id]: completeLog } }, false);

  const fbUser = auth.currentUser;
  if (fbUser && isFirestoreNetworkUsable() && (fbUser.uid === completeLog.userId || isFirebaseAdminUser())) {
    try {
      await setDoc(doc(db, 'telemetry', completeLog.id), completeLog, { merge: true });
    } catch (err) {
      markFirestoreUnavailable(err);
      console.warn('Telemetry firestore write notice:', buildFirestoreErrorInfo(err, OperationType.WRITE, `telemetry/${completeLog.id}`));
    }
  }
}

export async function getTelemetryLogs(userId?: string): Promise<TelemetryLog[]> {
  const localLogs = getLocal<TelemetryLog[]>(LOCAL_STORAGE_TELEMETRY_KEY, []);
  const byId = new Map<string, TelemetryLog>();
  localLogs.forEach((item) => {
    if (item?.id) byId.set(item.id, item);
  });

  const fbUser = auth.currentUser;
  if (fbUser) {
    try {
      const q = isFirebaseAdminUser()
        ? collection(db, 'telemetry')
        : query(collection(db, 'telemetry'), where('userId', '==', fbUser.uid));
      const snap = await withFirestoreTimeout(getDocs(q));
      if (!snap.empty) {
        snap.forEach((d) => {
          const item = { ...(d.data() as TelemetryLog), id: d.id };
          byId.set(item.id, item);
        });
        const mergedAll = Array.from(byId.values())
          .sort((a, b) => new Date(b.timestamp).getTime() - new Date(a.timestamp).getTime())
          .slice(0, 500);
        setLocal(LOCAL_STORAGE_TELEMETRY_KEY, mergedAll);
      }
    } catch (e) {
      console.warn('Telemetry fetch notice (using cloud/local cache):', buildFirestoreErrorInfo(e, OperationType.LIST, 'telemetry'));
    }
  }

  return Array.from(byId.values())
    .filter((item) => !userId || item.userId === userId)
    .sort((a, b) => new Date(b.timestamp).getTime() - new Date(a.timestamp).getTime());
}

// -------------------------------------------------------------
// PAYMENT & PLAN UPGRADE OPERATIONS
// -------------------------------------------------------------
export async function savePaymentRecord(payment: PaymentRecord): Promise<void> {
  const allPayments = getLocal<Record<string, PaymentRecord>>(LOCAL_STORAGE_PAYMENTS_KEY, {});
  allPayments[payment.id] = payment;
  setLocal(LOCAL_STORAGE_PAYMENTS_KEY, allPayments);

  enqueueCloudMutation({ payments: { [payment.id]: payment } }, true);

  const fbUser = auth.currentUser;
  if (fbUser && isFirestoreNetworkUsable() && (fbUser.uid === payment.userId || isFirebaseAdminUser())) {
    try {
      await setDoc(doc(db, 'payments', payment.id), payment, { merge: true });
    } catch (err) {
      markFirestoreUnavailable(err);
      console.warn('Payment firestore sync notice:', buildFirestoreErrorInfo(err, OperationType.WRITE, `payments/${payment.id}`));
    }
  }
}

export async function getUserPayments(userId: string): Promise<PaymentRecord[]> {
  const allPayments = getLocal<Record<string, PaymentRecord>>(LOCAL_STORAGE_PAYMENTS_KEY, {});
  const byId = new Map<string, PaymentRecord>();
  Object.values(allPayments).forEach((p) => {
    if (p?.id) byId.set(p.id, p);
  });

  const fbUser = auth.currentUser;
  if (fbUser) {
    try {
      const targetUid = isFirebaseAdminUser() ? userId : fbUser.uid;
      const snap = await withFirestoreTimeout(
        getDocs(query(collection(db, 'payments'), where('userId', '==', targetUid)))
      );
      if (!snap.empty) {
        snap.forEach((d) => {
          const item = { ...(d.data() as PaymentRecord), id: d.id };
          byId.set(item.id, item);
          allPayments[item.id] = item;
        });
        setLocal(LOCAL_STORAGE_PAYMENTS_KEY, allPayments);
      }
    } catch (e) {
      console.warn('Payment fetch notice (using cloud/local cache):', buildFirestoreErrorInfo(e, OperationType.LIST, 'payments'));
    }
  }

  return Array.from(byId.values()).filter((p) => p.userId === userId);
}

export async function getAllPayments(): Promise<PaymentRecord[]> {
  await pullAndMergeCloudData(undefined, false).catch(() => {});
  const allPayments = getLocal<Record<string, PaymentRecord>>(LOCAL_STORAGE_PAYMENTS_KEY, {});

  if (isFirebaseAdminUser()) {
    try {
      const snap = await withFirestoreTimeout(getDocs(collection(db, 'payments')));
      if (!snap.empty) {
        snap.forEach((d) => {
          const p = { ...(d.data() as PaymentRecord), id: d.id };
          allPayments[p.id] = p;
        });
        setLocal(LOCAL_STORAGE_PAYMENTS_KEY, allPayments);
      }
    } catch (e) {
      console.warn('Fetch all payments notice:', buildFirestoreErrorInfo(e, OperationType.LIST, 'payments'));
    }
  }

  return Object.values(allPayments);
}

// -------------------------------------------------------------
// BOOKMARKED QUESTIONS OPERATIONS (Owner-Scoped + Cloud Sync)
// -------------------------------------------------------------
export function buildBookmarkId(userId: string, questionId: string): string {
  const safeUid = (userId || 'guest').replace(/[^a-zA-Z0-9_-]/g, '_');
  const safeQid = (questionId || 'q').replace(/[^a-zA-Z0-9_-]/g, '_');
  return `bm_${safeUid}__${safeQid}`.slice(0, 128);
}

export async function saveQuestionBookmark(userId: string, question: Question): Promise<BookmarkedQuestion> {
  const uid = userId || 'guest-user';
  const id = buildBookmarkId(uid, question.id);
  const resolvedDifficulty = question.difficulty || inferQuestionDifficulty(question);

  const record: BookmarkedQuestion = {
    id,
    userId: uid.slice(0, 128),
    questionId: question.id.slice(0, 128),
    exam: question.exam,
    year: question.year,
    paper: question.paper,
    subject: question.subject,
    difficulty: resolvedDifficulty,
    questionHi: (question.questionHi || '').slice(0, 2000),
    questionEn: (question.questionEn || question.questionHi || '').slice(0, 2000),
    optionsHi: [
      String(question.optionsHi?.[0] ?? ''),
      String(question.optionsHi?.[1] ?? ''),
      String(question.optionsHi?.[2] ?? ''),
      String(question.optionsHi?.[3] ?? ''),
    ],
    optionsEn: [
      String(question.optionsEn?.[0] ?? question.optionsHi?.[0] ?? ''),
      String(question.optionsEn?.[1] ?? question.optionsHi?.[1] ?? ''),
      String(question.optionsEn?.[2] ?? question.optionsHi?.[2] ?? ''),
      String(question.optionsEn?.[3] ?? question.optionsHi?.[3] ?? ''),
    ],
    correctOptionIndex: Math.min(3, Math.max(0, Number(question.correctOptionIndex) || 0)),
    explanationHi: (question.explanationHi || '').slice(0, 2500),
    explanationEn: (question.explanationEn || '').slice(0, 2500),
    bookmarkedAt: new Date().toISOString(),
  };

  const localMap = getLocal<Record<string, BookmarkedQuestion>>(LOCAL_STORAGE_BOOKMARKS_KEY, {});
  localMap[id] = record;
  setLocal(LOCAL_STORAGE_BOOKMARKS_KEY, localMap);

  const deletedList = getLocal<string[]>(LOCAL_STORAGE_DELETED_BOOKMARKS_KEY, []).filter((d) => d !== id);
  setLocal(LOCAL_STORAGE_DELETED_BOOKMARKS_KEY, deletedList);

  enqueueCloudMutation({ bookmarks: { [id]: record } }, true);

  const fbUser = auth.currentUser;
  if (fbUser && isFirestoreNetworkUsable() && (fbUser.uid === uid || isFirebaseAdminUser())) {
    try {
      await setDoc(doc(db, 'bookmarks', id), record, { merge: true });
    } catch (error) {
      markFirestoreUnavailable(error);
      console.warn('Firestore bookmark save notice:', buildFirestoreErrorInfo(error, OperationType.WRITE, `bookmarks/${id}`));
    }
  }

  return record;
}

export async function removeQuestionBookmark(userId: string, questionId: string): Promise<void> {
  const uid = userId || 'guest-user';
  const id = buildBookmarkId(uid, questionId);

  const localMap = getLocal<Record<string, BookmarkedQuestion>>(LOCAL_STORAGE_BOOKMARKS_KEY, {});
  if (localMap[id]) {
    delete localMap[id];
    setLocal(LOCAL_STORAGE_BOOKMARKS_KEY, localMap);
  }

  const deletedList = getLocal<string[]>(LOCAL_STORAGE_DELETED_BOOKMARKS_KEY, []);
  if (!deletedList.includes(id)) {
    deletedList.push(id);
    setLocal(LOCAL_STORAGE_DELETED_BOOKMARKS_KEY, deletedList);
  }

  enqueueCloudMutation({ deletedBookmarkIds: [id] }, true);

  const fbUser = auth.currentUser;
  if (fbUser && isFirestoreNetworkUsable() && (fbUser.uid === uid || isFirebaseAdminUser())) {
    try {
      await deleteDoc(doc(db, 'bookmarks', id));
    } catch (error) {
      markFirestoreUnavailable(error);
      console.warn('Firestore bookmark delete notice:', buildFirestoreErrorInfo(error, OperationType.DELETE, `bookmarks/${id}`));
    }
  }
}

export async function getUserBookmarks(userId: string): Promise<BookmarkedQuestion[]> {
  const uid = userId || 'guest-user';
  const localMap = getLocal<Record<string, BookmarkedQuestion>>(LOCAL_STORAGE_BOOKMARKS_KEY, {});
  const deletedSet = new Set(getLocal<string[]>(LOCAL_STORAGE_DELETED_BOOKMARKS_KEY, []));

  const fbUser = auth.currentUser;
  if (fbUser && (fbUser.uid === uid || isFirebaseAdminUser())) {
    try {
      const snap = await withFirestoreTimeout(
        getDocs(query(collection(db, 'bookmarks'), where('userId', '==', uid)))
      );
      if (!snap.empty) {
        snap.forEach((d) => {
          const bm = { ...(d.data() as BookmarkedQuestion), id: d.id };
          if (!deletedSet.has(bm.id)) {
            localMap[bm.id] = bm;
          }
        });
        setLocal(LOCAL_STORAGE_BOOKMARKS_KEY, localMap);
      }
    } catch (error) {
      console.warn('Firestore bookmarks query notice (using cloud/local cache):', buildFirestoreErrorInfo(error, OperationType.LIST, 'bookmarks'));
    }
  }

  return Object.values(localMap)
    .filter((bm) => bm?.userId === uid && !deletedSet.has(bm.id))
    .sort((a, b) => new Date(b.bookmarkedAt).getTime() - new Date(a.bookmarkedAt).getTime());
}

// -------------------------------------------------------------
// MISTAKE NOTEBOOK OPERATIONS (Cross-Device Owner-Scoped + Cloud Sync)
// -------------------------------------------------------------
export function buildMistakeId(userId: string, questionId: string): string {
  const safeUid = (userId || 'guest').replace(/[^a-zA-Z0-9_-]/g, '_');
  const safeQid = (questionId || 'q').replace(/[^a-zA-Z0-9_-]/g, '_');
  return `mk_${safeUid}__${safeQid}`.slice(0, 128);
}

function migrateLegacyMistakesForUid(uid: string): Record<string, MistakeRecord> {
  const localMap = getLocal<Record<string, MistakeRecord>>(LOCAL_STORAGE_MISTAKES_KEY, {});
  const legacyKey = `tet_master_mistakes_${uid}`;
  try {
    const legacyRaw = localStorage.getItem(legacyKey);
    if (legacyRaw) {
      const parsed = JSON.parse(legacyRaw);
      if (Array.isArray(parsed) && parsed.length > 0) {
        const migratedBatch: Record<string, MistakeRecord> = {};
        parsed.forEach((item: Partial<MistakeRecord>) => {
          if (!item?.questionId) return;
          const detId = buildMistakeId(uid, item.questionId);
          if (!localMap[detId]) {
            const normalized: MistakeRecord = {
              id: detId,
              userId: uid.slice(0, 128),
              questionId: String(item.questionId).slice(0, 128),
              exam: item.exam || 'UPTET',
              year: Number(item.year) || 2026,
              paper: item.paper || 'Paper 1',
              subject: item.subject || 'cdp',
              difficulty: item.difficulty || 'medium',
              questionHi: String(item.questionHi || '').slice(0, 2000) || String(item.questionEn || 'Question').slice(0, 2000),
              questionEn: String(item.questionEn || item.questionHi || 'Question').slice(0, 2000),
              optionsHi: [
                String(item.optionsHi?.[0] ?? ''),
                String(item.optionsHi?.[1] ?? ''),
                String(item.optionsHi?.[2] ?? ''),
                String(item.optionsHi?.[3] ?? ''),
              ],
              optionsEn: [
                String(item.optionsEn?.[0] ?? item.optionsHi?.[0] ?? ''),
                String(item.optionsEn?.[1] ?? item.optionsHi?.[1] ?? ''),
                String(item.optionsEn?.[2] ?? item.optionsHi?.[2] ?? ''),
                String(item.optionsEn?.[3] ?? item.optionsHi?.[3] ?? ''),
              ],
              correctOptionIndex: Math.min(3, Math.max(0, Number(item.correctOptionIndex) || 0)),
              ...(typeof item.selectedOptionIndex === 'number'
                ? { selectedOptionIndex: Math.min(3, Math.max(0, item.selectedOptionIndex)) }
                : {}),
              explanationHi: String(item.explanationHi || '').slice(0, 2500),
              explanationEn: String(item.explanationEn || '').slice(0, 2500),
              bookmarkedAt: item.bookmarkedAt || item.lastMissedAt || new Date().toISOString(),
              wrongCount: Math.max(1, Math.min(1000, Number(item.wrongCount) || 1)),
              lastMissedAt: item.lastMissedAt || item.bookmarkedAt || new Date().toISOString(),
            };
            localMap[detId] = normalized;
            migratedBatch[detId] = normalized;
          }
        });
        setLocal(LOCAL_STORAGE_MISTAKES_KEY, localMap);
        if (Object.keys(migratedBatch).length > 0) {
          enqueueCloudMutation({ mistakes: migratedBatch }, false);
        }
      }
      localStorage.removeItem(legacyKey);
    }
  } catch {
    // Ignore storage migration errors cleanly
  }
  return localMap;
}

export async function saveMistakeRecords(
  userId: string,
  wrongPairs: Array<{ question: Question; selectedOptionIndex: number }>
): Promise<MistakeRecord[]> {
  const uid = userId || 'guest-user';
  if (wrongPairs.length === 0) {
    return getLocalMistakeRecords(uid);
  }

  const localMap = migrateLegacyMistakesForUid(uid);
  const deletedSet = new Set(getLocal<string[]>(LOCAL_STORAGE_DELETED_MISTAKES_KEY, []));
  const now = new Date().toISOString();
  const batch: Record<string, MistakeRecord> = {};

  for (const { question, selectedOptionIndex } of wrongPairs) {
    if (!question?.id) continue;
    const id = buildMistakeId(uid, question.id);
    const prev = localMap[id];
    const resolvedDifficulty = question.difficulty || inferQuestionDifficulty(question);

    const record: MistakeRecord = {
      id,
      userId: uid.slice(0, 128),
      questionId: question.id.slice(0, 128),
      exam: question.exam,
      year: question.year,
      paper: question.paper,
      subject: question.subject,
      difficulty: resolvedDifficulty,
      questionHi: (question.questionHi || question.questionEn || 'Question').slice(0, 2000),
      questionEn: (question.questionEn || question.questionHi || 'Question').slice(0, 2000),
      optionsHi: [
        String(question.optionsHi?.[0] ?? ''),
        String(question.optionsHi?.[1] ?? ''),
        String(question.optionsHi?.[2] ?? ''),
        String(question.optionsHi?.[3] ?? ''),
      ],
      optionsEn: [
        String(question.optionsEn?.[0] ?? question.optionsHi?.[0] ?? ''),
        String(question.optionsEn?.[1] ?? question.optionsHi?.[1] ?? ''),
        String(question.optionsEn?.[2] ?? question.optionsHi?.[2] ?? ''),
        String(question.optionsEn?.[3] ?? question.optionsHi?.[3] ?? ''),
      ],
      correctOptionIndex: Math.min(3, Math.max(0, Number(question.correctOptionIndex) || 0)),
      selectedOptionIndex: Math.min(3, Math.max(0, Number(selectedOptionIndex) || 0)),
      explanationHi: (question.explanationHi || '').slice(0, 2500),
      explanationEn: (question.explanationEn || '').slice(0, 2500),
      bookmarkedAt: prev?.bookmarkedAt || now,
      wrongCount: Math.min(1000, (prev?.wrongCount || 0) + 1),
      lastMissedAt: now,
    };

    localMap[id] = record;
    batch[id] = record;
    deletedSet.delete(id);
  }

  // Cap stored entries per user cleanly at 150 most recent
  const userRecords = Object.values(localMap)
    .filter((m) => m?.userId === uid)
    .sort((a, b) => new Date(b.lastMissedAt).getTime() - new Date(a.lastMissedAt).getTime());
  if (userRecords.length > 150) {
    userRecords.slice(150).forEach((oldRec) => {
      delete localMap[oldRec.id];
      delete batch[oldRec.id];
    });
  }

  setLocal(LOCAL_STORAGE_MISTAKES_KEY, localMap);
  setLocal(LOCAL_STORAGE_DELETED_MISTAKES_KEY, Array.from(deletedSet));

  if (Object.keys(batch).length > 0) {
    enqueueCloudMutation({ mistakes: batch }, true);
  }

  const fbUser = auth.currentUser;
  if (fbUser && isFirestoreNetworkUsable() && (fbUser.uid === uid || isFirebaseAdminUser())) {
    await Promise.allSettled(
      Object.values(batch).map(async (record) => {
        try {
          await setDoc(doc(db, 'mistakes', record.id), record, { merge: true });
        } catch (error) {
          markFirestoreUnavailable(error);
          console.warn(
            'Firestore mistake save notice:',
            buildFirestoreErrorInfo(error, OperationType.WRITE, `mistakes/${record.id}`)
          );
        }
      })
    );
  }

  return getLocalMistakeRecords(uid);
}

export function getLocalMistakeRecords(userId: string): MistakeRecord[] {
  const uid = userId || 'guest-user';
  const localMap = migrateLegacyMistakesForUid(uid);
  const deletedSet = new Set(getLocal<string[]>(LOCAL_STORAGE_DELETED_MISTAKES_KEY, []));
  return Object.values(localMap)
    .filter((m) => m?.userId === uid && !deletedSet.has(m.id))
    .sort((a, b) => new Date(b.lastMissedAt).getTime() - new Date(a.lastMissedAt).getTime());
}

export async function removeMistakeRecord(userId: string, questionId: string): Promise<MistakeRecord[]> {
  const uid = userId || 'guest-user';
  const id = buildMistakeId(uid, questionId);
  const localMap = migrateLegacyMistakesForUid(uid);
  if (localMap[id]) {
    delete localMap[id];
    setLocal(LOCAL_STORAGE_MISTAKES_KEY, localMap);
  }

  const deletedList = getLocal<string[]>(LOCAL_STORAGE_DELETED_MISTAKES_KEY, []);
  if (!deletedList.includes(id)) {
    deletedList.push(id);
    setLocal(LOCAL_STORAGE_DELETED_MISTAKES_KEY, deletedList);
  }

  enqueueCloudMutation({ deletedMistakeIds: [id] }, true);

  const fbUser = auth.currentUser;
  if (fbUser && isFirestoreNetworkUsable() && (fbUser.uid === uid || isFirebaseAdminUser())) {
    try {
      await deleteDoc(doc(db, 'mistakes', id));
    } catch (error) {
      markFirestoreUnavailable(error);
      console.warn(
        'Firestore mistake delete notice:',
        buildFirestoreErrorInfo(error, OperationType.DELETE, `mistakes/${id}`)
      );
    }
  }

  return getLocalMistakeRecords(uid);
}

export async function getUserMistakes(userId: string): Promise<MistakeRecord[]> {
  const uid = userId || 'guest-user';
  const localMap = migrateLegacyMistakesForUid(uid);
  const deletedSet = new Set(getLocal<string[]>(LOCAL_STORAGE_DELETED_MISTAKES_KEY, []));

  const fbUser = auth.currentUser;
  if (fbUser && (fbUser.uid === uid || isFirebaseAdminUser())) {
    try {
      const snap = await withFirestoreTimeout(
        getDocs(query(collection(db, 'mistakes'), where('userId', '==', uid)))
      );
      if (!snap.empty) {
        snap.forEach((d) => {
          const mk = { ...(d.data() as MistakeRecord), id: d.id };
          if (!deletedSet.has(mk.id)) {
            const prev = localMap[mk.id];
            if (!prev || new Date(mk.lastMissedAt).getTime() >= new Date(prev.lastMissedAt).getTime()) {
              localMap[mk.id] = {
                ...mk,
                wrongCount: Math.max(prev?.wrongCount || 1, mk.wrongCount || 1),
              };
            }
          }
        });
        setLocal(LOCAL_STORAGE_MISTAKES_KEY, localMap);
      }
    } catch (error) {
      console.warn(
        'Firestore mistakes query notice (using cloud/local cache):',
        buildFirestoreErrorInfo(error, OperationType.LIST, 'mistakes')
      );
    }
  }

  return Object.values(localMap)
    .filter((m) => m?.userId === uid && !deletedSet.has(m.id))
    .sort((a, b) => new Date(b.lastMissedAt).getTime() - new Date(a.lastMissedAt).getTime());
}

// -------------------------------------------------------------
// GLOBAL WEEKLY & MONTHLY LEADERBOARD (Non-PII Firestore + Cloud API)
// -------------------------------------------------------------
export async function syncLeaderboardEntriesForUser(
  userId: string,
  specificExam?: ScoreCard['exam']
): Promise<void> {
  if (!userId || userId === 'guest-user') return;

  const fbUser = auth.currentUser;
  if (!fbUser || !isFirestoreNetworkUsable()) return;
  if (fbUser.uid !== userId && !isFirebaseAdminUser()) return;

  try {
    const allCards = getLocal<ScoreCard[]>(LOCAL_STORAGE_SCORECARDS_KEY, []);
    const deletedSet = new Set(getLocal<string[]>(LOCAL_STORAGE_DELETED_SCORECARDS_KEY, []));
    const userCards = allCards.filter((c) => c?.userId === userId && !deletedSet.has(c.id));
    if (userCards.length === 0) return;

    const usersMap = getLocal<Record<string, UserProfile>>(LOCAL_STORAGE_USERS_KEY, {});
    const istMeta = getIstPeriodMeta();
    const examsToSync: LeaderboardExamFilter[] = specificExam
      ? ['ALL', specificExam]
      : ['ALL'];

    const periods: Array<{ periodType: LeaderboardPeriod; periodKey: string }> = [
      { periodType: 'weekly', periodKey: istMeta.isoWeekKey },
      { periodType: 'monthly', periodKey: istMeta.monthKey },
    ];

    for (const { periodType, periodKey } of periods) {
      for (const exam of examsToSync) {
        const { allRanked } = aggregateScoreCardsToLeaderboard({
          scoreCards: userCards,
          usersByUid: usersMap,
          periodType,
          periodKey,
          exam,
          limit: 5,
        });
        const entry = allRanked.find((e) => e.userId === userId);
        if (!entry) continue;

        const { rank: _omitRank, ...firestoreDoc } = entry;
        await setDoc(doc(db, 'leaderboard', firestoreDoc.id), firestoreDoc, { merge: true });
      }
    }
  } catch (error) {
    markFirestoreUnavailable(error);
    console.warn(
      'Firestore leaderboard sync notice:',
      buildFirestoreErrorInfo(error, OperationType.WRITE, 'leaderboard')
    );
  }
}

export async function fetchGlobalLeaderboard(options: {
  periodType: LeaderboardPeriod;
  exam?: LeaderboardExamFilter;
  currentUserId?: string;
  limit?: number;
}): Promise<LeaderboardResponse> {
  const periodType = sanitizeLeaderboardPeriod(options.periodType);
  const exam = sanitizeLeaderboardExam(options.exam);
  const currentUserId = options.currentUserId?.trim() || '';
  const limit = Math.max(5, Math.min(100, options.limit || 50));
  const istMeta = getIstPeriodMeta();
  const periodKey = periodType === 'monthly' ? istMeta.monthKey : istMeta.isoWeekKey;

  const mergedByUser = new Map<string, LeaderboardEntry>();
  const upsertEntry = (incoming: LeaderboardEntry) => {
    if (!incoming?.userId || incoming.userId === 'guest-user') return;
    const prev = mergedByUser.get(incoming.userId);
    if (!prev) {
      mergedByUser.set(incoming.userId, incoming);
      return;
    }
    const prevTime = new Date(prev.updatedAt || 0).getTime() || 0;
    const nextTime = new Date(incoming.updatedAt || 0).getTime() || 0;
    if (
      incoming.scorePoints > prev.scorePoints ||
      incoming.testsCompleted > prev.testsCompleted ||
      (incoming.scorePoints === prev.scorePoints && nextTime >= prevTime)
    ) {
      mergedByUser.set(incoming.userId, {
        ...prev,
        ...incoming,
        photoUrl: incoming.photoUrl || prev.photoUrl,
        district: incoming.district || prev.district,
        qualification: incoming.qualification || prev.qualification,
      });
    }
  };

  let serverPeriodLabelHi = periodType === 'monthly' ? istMeta.monthLabelHi : istMeta.weekRangeLabelHi;
  let serverPeriodLabelEn = periodType === 'monthly' ? istMeta.monthLabelEn : istMeta.weekRangeLabelEn;

  // 1. Fetch server-aggregated leaderboard across all registered candidates
  if (typeof navigator === 'undefined' || navigator.onLine) {
    try {
      const qs = new URLSearchParams({
        period: periodType,
        exam,
        limit: String(limit),
      });
      if (currentUserId) qs.set('userId', currentUserId);
      const res = await fetch(`/api/leaderboard?${qs.toString()}`, { cache: 'no-store' });
      const ct = res.headers.get('content-type') || '';
      if (res.ok && ct.includes('application/json')) {
        const data = (await res.json()) as LeaderboardResponse;
        if (data?.periodLabelHi) serverPeriodLabelHi = data.periodLabelHi;
        if (data?.periodLabelEn) serverPeriodLabelEn = data.periodLabelEn;
        if (Array.isArray(data?.entries)) {
          data.entries.forEach(upsertEntry);
        }
        if (data?.currentUserEntry) {
          upsertEntry(data.currentUserEntry);
        }
      }
    } catch (err) {
      console.warn('Server leaderboard fetch notice:', err);
    }
  }

  // 2. Merge Firestore /leaderboard collection records for current period & exam
  if (isFirestoreNetworkUsable()) {
    try {
      const snap = await withFirestoreTimeout(
        getDocs(
          query(
            collection(db, 'leaderboard'),
            where('periodType', '==', periodType),
            where('periodKey', '==', periodKey),
            where('exam', '==', exam)
          )
        )
      );
      if (!snap.empty) {
        snap.forEach((d) => {
          const item = { ...(d.data() as LeaderboardEntry), id: d.id };
          upsertEntry(item);
        });
      }
    } catch (error) {
      console.warn(
        'Firestore leaderboard query notice (using server/local cache):',
        buildFirestoreErrorInfo(error, OperationType.LIST, 'leaderboard')
      );
    }
  }

  // 3. Fold in local cached scoreCards so newly completed quizzes reflect instantaneously
  const localCards = getLocal<ScoreCard[]>(LOCAL_STORAGE_SCORECARDS_KEY, []);
  const deletedSet = new Set(getLocal<string[]>(LOCAL_STORAGE_DELETED_SCORECARDS_KEY, []));
  const localUsers = getLocal<Record<string, UserProfile>>(LOCAL_STORAGE_USERS_KEY, {});
  const validLocalCards = localCards.filter((c) => c?.id && !deletedSet.has(c.id));
  if (validLocalCards.length > 0) {
    const localAgg = aggregateScoreCardsToLeaderboard({
      scoreCards: validLocalCards,
      usersByUid: localUsers,
      periodType,
      periodKey,
      exam,
      limit: 100,
    });
    localAgg.allRanked.forEach(upsertEntry);
  }

  // 4. Re-rank all merged participants deterministically
  const sorted = Array.from(mergedByUser.values()).sort((a, b) => {
    if (b.scorePoints !== a.scorePoints) return b.scorePoints - a.scorePoints;
    if (b.avgPercentage !== a.avgPercentage) return b.avgPercentage - a.avgPercentage;
    if (b.bestPercentage !== a.bestPercentage) return b.bestPercentage - a.bestPercentage;
    if (b.testsCompleted !== a.testsCompleted) return b.testsCompleted - a.testsCompleted;
    return new Date(b.updatedAt || 0).getTime() - new Date(a.updatedAt || 0).getTime();
  });

  const ranked = sorted.map((entry, idx) => ({
    ...entry,
    rank: idx + 1,
  }));

  const currentUserEntry = currentUserId
    ? ranked.find((e) => e.userId === currentUserId) || null
    : null;

  return {
    ok: true,
    periodType,
    periodKey,
    periodLabelHi: serverPeriodLabelHi,
    periodLabelEn: serverPeriodLabelEn,
    exam,
    totalParticipants: ranked.length,
    entries: ranked.slice(0, limit),
    currentUserEntry,
    currentUserRank: currentUserEntry?.rank ?? null,
    generatedAt: new Date().toISOString(),
  };
}


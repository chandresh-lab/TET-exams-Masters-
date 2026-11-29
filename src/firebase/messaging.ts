import { 
  getMessaging, 
  getToken, 
  onMessage, 
  isSupported, 
  Messaging 
} from 'firebase/messaging';
import { 
  collection, 
  doc, 
  setDoc, 
  getDocs, 
  deleteDoc,
  query,
  where,
} from 'firebase/firestore';
import {
  app,
  auth,
  buildFirestoreErrorInfo,
  db,
  ensureFirestoreReachable,
  firebasePublicRuntimeConfig,
  isFirebaseConfigured,
  isFirestoreNetworkUsable,
  markFirestoreUnavailable,
  OperationType,
} from './config';
import { AppNotification } from '../types';
import {
  enqueueCloudMutation,
  isFirebaseAdminUser,
  STORAGE_KEYS,
} from '../utils/cloudSync';

const LOCAL_STORAGE_NOTIFS_KEY = STORAGE_KEYS.NOTIFICATIONS;
const LOCAL_STORAGE_DELETED_NOTIFS_KEY = STORAGE_KEYS.DELETED_NOTIFICATIONS;
const LOCAL_STORAGE_FCM_TOKEN_KEY = 'tet_master_fcm_token_v1';
const LOCAL_STORAGE_REMINDER_SETTINGS_KEY = 'tet_master_reminder_settings_v1';
const FCM_SW_SCOPE = '/firebase-cloud-messaging-push-scope';

export const SEED_NOTIFICATIONS: AppNotification[] = [
  {
    id: 'notif-govt-job-ctet-portal',
    titleHi: '📢 सरकारी नौकरी एवं पात्रता अलर्ट: CBSE CTET / KVS / DSSSB आधिकारिक पोर्टल',
    titleEn: '📢 Official Govt Job & Teaching Recruitment Updates Live',
    messageHi: 'CTET, KVS, DSSSB, UPPSC एवं UPPRPB के नवीनतम आधिकारिक भर्ती परिपत्र, सीधा आवेदन लिंक व Notification PDF डाउनलोड होम स्क्रीन पर उपलब्ध हैं।',
    messageEn: 'Live official circulars, direct Apply Online links, and Notification PDF downloads from CTET, KVS, DSSSB, UPPSC & UPPRPB are now active on the Home screen.',
    type: 'govt_job',
    organization: 'CBSE CTET / KVS / DSSSB / UPPSC',
    postName: 'PRT, TGT, PGT & Teacher Eligibility (Paper I & II)',
    state: 'All India (Central)',
    jobScope: 'Central Govt',
    portalSource: 'ctet.nic.in · kvsangathan.nic.in',
    vacancies: 'Multiple Cadres & National Eligibility',
    notificationReleaseDate: '2026-11-16',
    applicationStartDate: 'Check Active Window',
    lastDate: 'Portal Schedule Active',
    lastDateIso: '2026-12-15',
    examDate: 'Sep–Dec 2026 Cycle',
    resultDate: 'Post-Exam Schedule',
    applyUrl: 'https://ctet.nic.in/',
    pdfUrl: 'https://kvsangathan.nic.in/en/announcements/',
    timestamp: new Date(Date.now() - 1800000).toISOString(),
    read: false,
    actionUrl: 'https://ctet.nic.in/'
  },
  {
    id: 'notif-daily-reminder-1',
    titleHi: '🔥 दैनिक अध्ययन रिमाइंडर (Daily Streak)',
    titleEn: '🔥 Daily Study Reminder (Keep Your Streak Alive!)',
    messageHi: 'आज का 150 प्रश्नों का UPTET / CTET मॉक टेस्ट अभ्यास पूरा करें और अपने स्कोर में सुधार करें।',
    messageEn: 'Complete your 150 questions mock test practice today and elevate your score!',
    type: 'daily_reminder',
    timestamp: new Date(Date.now() - 3600000 * 2).toISOString(),
    read: false,
    actionUrl: '/exams'
  },
  {
    id: 'notif-new-mock-uptet-2026',
    titleHi: '🎯 नया मॉक टेस्ट: UPTET 2026 पेपर 1 (कक्षा 1-5)',
    titleEn: '🎯 New Mock Test Added: UPTET 2026 Paper 1 (Class 1-5)',
    messageHi: 'नवीनतम परीक्षा पैटर्न पर आधारित 150 बहुविकल्पीय प्रश्न (MCQ) विस्तृत हिंदी और अंग्रेजी व्याख्या सहित जोड़े गए हैं।',
    messageEn: '150 MCQs based on the latest exam pattern with in-depth bilingual explanations are now live.',
    type: 'new_mock_test',
    timestamp: new Date(Date.now() - 3600000 * 12).toISOString(),
    read: false,
    actionUrl: '/exams'
  },
  {
    id: 'notif-new-mock-ctet-2026',
    titleHi: '📚 नया मॉक टेस्ट: CTET 2026 पेपर 2 (कक्षा 6-8)',
    titleEn: '📚 New Mock Test Added: CTET 2026 Paper 2 (Class 6-8)',
    messageHi: 'बाल विकास (CDP) एवं विज्ञान/गणित/सामाजिक अध्ययन के गत वर्षों के ट्रेंड्स पर आधारित नया टेस्ट उपलब्ध है।',
    messageEn: 'New test based on CDP and Science/Maths/Social Science previous trends is now active.',
    type: 'new_mock_test',
    timestamp: new Date(Date.now() - 3600000 * 24).toISOString(),
    read: true,
    actionUrl: '/exams'
  },
  {
    id: 'notif-streak-boost',
    titleHi: '⚡ स्ट्रीक बूस्टर: दैनिक अभ्यास से सफलता',
    titleEn: '⚡ Streak Booster: Consistency Leads to Success',
    messageHi: 'गाँव और शहर के हजारों अभ्यर्थी आज अभ्यास कर रहे हैं। अपना आज का अभ्यास पूरा करें!',
    messageEn: 'Thousands of aspirants are practicing today. Complete your test session now!',
    type: 'streak_alert',
    timestamp: new Date(Date.now() - 3600000 * 48).toISOString(),
    read: true,
    actionUrl: '/exams'
  }
];

let messagingInstance: Messaging | null = null;
let isFCMSupported = false;

// Helper to access LocalStorage safely
function getLocalNotifs(): AppNotification[] {
  try {
    const raw = localStorage.getItem(LOCAL_STORAGE_NOTIFS_KEY);
    if (!raw) {
      localStorage.setItem(LOCAL_STORAGE_NOTIFS_KEY, JSON.stringify(SEED_NOTIFICATIONS));
      return SEED_NOTIFICATIONS;
    }
    return JSON.parse(raw);
  } catch (e) {
    console.warn('Error reading local notifications:', e);
    return SEED_NOTIFICATIONS;
  }
}

function setLocalNotifs(notifs: AppNotification[]) {
  try {
    localStorage.setItem(LOCAL_STORAGE_NOTIFS_KEY, JSON.stringify(notifs));
  } catch (e) {
    console.warn('Error saving local notifications:', e);
  }
}

const isHttpOrigin =
  typeof window !== 'undefined' &&
  (window.location.protocol === 'https:' || window.location.protocol === 'http:');

function buildMessagingSwUrl(): string {
  const params = new URLSearchParams({
    projectId: firebasePublicRuntimeConfig.projectId,
    appId: firebasePublicRuntimeConfig.appId,
    apiKey: firebasePublicRuntimeConfig.apiKey,
    messagingSenderId: firebasePublicRuntimeConfig.messagingSenderId,
    authDomain: firebasePublicRuntimeConfig.authDomain,
  });
  return `/firebase-messaging-sw.js?${params.toString()}`;
}

// 1. Initialize Firebase Messaging
export async function initializeFCM(): Promise<Messaging | null> {
  if (messagingInstance) return messagingInstance;
  if (!isHttpOrigin || !isFirebaseConfigured) {
    isFCMSupported = false;
    return null;
  }

  try {
    const supported = await isSupported();
    if (!supported) {
      console.info('Firebase Cloud Messaging is not supported in this browser/environment. Falling back to Web Notifications API.');
      isFCMSupported = false;
      return null;
    }

    messagingInstance = getMessaging(app);
    isFCMSupported = true;

    // Register FCM service worker on an isolated scope so it never collides with Workbox SW on /
    if ('serviceWorker' in navigator) {
      try {
        await navigator.serviceWorker.register(buildMessagingSwUrl(), {
          scope: FCM_SW_SCOPE,
        });
      } catch (swErr) {
        console.warn('Could not register firebase-messaging-sw.js:', swErr);
      }
    }

    return messagingInstance;
  } catch (err) {
    console.warn('FCM Initialization note:', err);
    isFCMSupported = false;
    return null;
  }
}

// 2. Request Notification Permission & Get FCM Registration Token
export async function requestFCMToken(userId?: string): Promise<string | null> {
  if (!('Notification' in window)) {
    console.warn('This browser does not support desktop notifications');
    return null;
  }

  const permission = await Notification.requestPermission();
  if (permission !== 'granted') {
    console.info('Notification permission not granted:', permission);
    return null;
  }

  try {
    const messaging = await initializeFCM();
    let token: string | null = null;

    if (messaging) {
      try {
        let swRegistration: ServiceWorkerRegistration | undefined;
        if ('serviceWorker' in navigator) {
          swRegistration = await navigator.serviceWorker.getRegistration(FCM_SW_SCOPE);
          if (!swRegistration) {
            swRegistration = await navigator.serviceWorker.register(buildMessagingSwUrl(), {
              scope: FCM_SW_SCOPE,
            });
          }
        }

        token = await getToken(messaging, {
          serviceWorkerRegistration: swRegistration
        });
      } catch (tokenErr) {
        console.warn('FCM getToken error (generating local device client token):', tokenErr);
        token = 'client-token-' + (userId || 'device') + '-' + Date.now();
      }
    } else {
      token = 'client-token-' + (userId || 'device') + '-' + Date.now();
    }

    if (token) {
      localStorage.setItem(LOCAL_STORAGE_FCM_TOKEN_KEY, token);
      
      // Store in Firestore tokens collection for authenticated users only (aligned with security rules)
      if (
        auth.currentUser &&
        (!userId || auth.currentUser.uid === userId) &&
        isFirestoreNetworkUsable() &&
        (await ensureFirestoreReachable())
      ) {
        try {
          const tokenId = token.replace(/[^a-zA-Z0-9_-]/g, '_').substring(0, 80);
          await setDoc(doc(db, 'fcmTokens', tokenId), {
            token,
            userId: auth.currentUser.uid,
            platform: 'web',
            registeredAt: new Date().toISOString(),
            active: true
          }, { merge: true });
        } catch (fsErr) {
          markFirestoreUnavailable(fsErr);
          console.warn('Firestore FCM token record notice:', fsErr);
        }
      }
    }

    return token;
  } catch (err) {
    console.error('Error during FCM registration:', err);
    return null;
  }
}

// 3. Listen for Foreground Push Messages
export function onForegroundMessage(callback: (payload: any) => void) {
  if (!messagingInstance) {
    initializeFCM().then((m) => {
      if (m) {
        onMessage(m, (payload) => {
          callback(payload);
        });
      }
    });
    return;
  }

  try {
    onMessage(messagingInstance, (payload) => {
      callback(payload);
    });
  } catch (err) {
    console.warn('onMessage registration note:', err);
  }
}

function getDeletedNotifIds(): Set<string> {
  try {
    const raw = localStorage.getItem(LOCAL_STORAGE_DELETED_NOTIFS_KEY);
    return new Set(raw ? (JSON.parse(raw) as string[]) : []);
  } catch {
    return new Set();
  }
}

function canViewerSeeNotification(
  n: AppNotification,
  viewer?: { uid?: string; email?: string; isAdmin?: boolean }
): boolean {
  if (!n.targetUserId && !n.targetEmail && n.type !== 'ticket_update') {
    return true;
  }
  const activeUid = viewer?.uid || auth.currentUser?.uid;
  const activeEmail = (viewer?.email || auth.currentUser?.email || '').trim().toLowerCase();
  if (viewer?.isAdmin) return true;
  if (activeUid && n.targetUserId && n.targetUserId === activeUid) return true;
  if (activeEmail && n.targetEmail && n.targetEmail.trim().toLowerCase() === activeEmail) {
    return true;
  }
  return false;
}

// 4. Fetch All Notifications (Combines Local Storage + Firestore + Cloud Sync + Owner-scoped Ticket Updates)
export async function fetchAllNotifications(viewer?: {
  uid?: string;
  email?: string;
  isAdmin?: boolean;
}): Promise<AppNotification[]> {
  const deletedSet = getDeletedNotifIds();
  const localList = getLocalNotifs().filter(
    (n) => !deletedSet.has(n.id) && canViewerSeeNotification(n, viewer)
  );

  if (isFirestoreNetworkUsable() && (await ensureFirestoreReachable())) {
    let timer: ReturnType<typeof setTimeout> | undefined;
    try {
      const publicPromise = getDocs(collection(db, 'notifications'));
      const ownerPromise = auth.currentUser
        ? getDocs(
            query(
              collection(db, 'userNotifications'),
              where('userId', '==', auth.currentUser.uid)
            )
          ).catch((err) => {
            console.warn(
              'User notifications query notice:',
              buildFirestoreErrorInfo(err, OperationType.LIST, 'userNotifications')
            );
            return null;
          })
        : Promise.resolve(null);

      const [snap, userSnap] = await Promise.race([
        Promise.all([publicPromise, ownerPromise]),
        new Promise<never>((_, reject) => {
          timer = setTimeout(() => reject(new Error('Firestore notifications read timeout')), 5000);
        }),
      ]);

      const remoteList: AppNotification[] = [];
      if (snap && !snap.empty) {
        snap.forEach((d) => {
          if (!deletedSet.has(d.id)) {
            remoteList.push({ id: d.id, ...d.data() } as AppNotification);
          }
        });
      }
      if (userSnap && !userSnap.empty) {
        userSnap.forEach((d) => {
          if (!deletedSet.has(d.id)) {
            const raw = d.data() as Record<string, any>;
            remoteList.push({
              id: d.id,
              ...raw,
              targetUserId: raw.userId,
            } as AppNotification);
          }
        });
      }

      if (remoteList.length > 0) {
        const map = new Map<string, AppNotification>();
        SEED_NOTIFICATIONS.forEach((n) => {
          if (!deletedSet.has(n.id)) map.set(n.id, n);
        });
        localList.forEach((n) => {
          if (!deletedSet.has(n.id) && canViewerSeeNotification(n, viewer)) {
            map.set(n.id, n);
          }
        });
        remoteList.forEach((n) => {
          if (!canViewerSeeNotification(n, viewer)) return;
          const existing = map.get(n.id);
          map.set(n.id, {
            ...n,
            read: existing ? existing.read : n.read,
          });
        });

        const merged = Array.from(map.values()).sort(
          (a, b) => new Date(b.timestamp).getTime() - new Date(a.timestamp).getTime()
        );
        return merged;
      }
    } catch (e) {
      markFirestoreUnavailable(e);
      console.warn('Fetching notifications from Firestore note:', e);
    } finally {
      if (timer !== undefined) clearTimeout(timer);
    }
  }

  return localList.sort((a, b) => new Date(b.timestamp).getTime() - new Date(a.timestamp).getTime());
}

// 5. Add / Broadcast a Notification (Admin Feature or Daily Study Auto-trigger)
export async function broadcastNotification(notif: Omit<AppNotification, 'id' | 'timestamp'> & { id?: string; timestamp?: string }): Promise<AppNotification> {
  const newNotif: AppNotification = {
    id: notif.id || 'notif-' + Date.now(),
    titleHi: notif.titleHi,
    titleEn: notif.titleEn,
    messageHi: notif.messageHi,
    messageEn: notif.messageEn,
    type: notif.type,
    targetAudience: notif.targetAudience || 'all',
    timestamp: notif.timestamp || new Date().toISOString(),
    actionUrl: notif.actionUrl || notif.applyUrl || '/exams',
    createdBy: notif.createdBy || 'aaravitssolutions@gmail.com',
    read: false,
    ...(notif.organization ? { organization: notif.organization } : {}),
    ...(notif.postName ? { postName: notif.postName } : {}),
    ...(notif.state ? { state: notif.state } : {}),
    ...(notif.jobScope ? { jobScope: notif.jobScope } : {}),
    ...(notif.applyUrl ? { applyUrl: notif.applyUrl } : {}),
    ...(notif.pdfUrl ? { pdfUrl: notif.pdfUrl } : {}),
    ...(notif.notificationReleaseDate ? { notificationReleaseDate: notif.notificationReleaseDate } : {}),
    ...(notif.applicationStartDate ? { applicationStartDate: notif.applicationStartDate } : {}),
    ...(notif.lastDate ? { lastDate: notif.lastDate } : {}),
    ...(notif.lastDateIso ? { lastDateIso: notif.lastDateIso } : {}),
    ...(notif.examDate ? { examDate: notif.examDate } : {}),
    ...(notif.resultDate ? { resultDate: notif.resultDate } : {}),
    ...(notif.vacancies ? { vacancies: notif.vacancies } : {}),
    ...(notif.portalSource ? { portalSource: notif.portalSource } : {}),
    ...(notif.qualification ? { qualification: notif.qualification } : {}),
  };

  // 1. Update local storage
  const current = getLocalNotifs().filter((n) => n.id !== newNotif.id);
  current.unshift(newNotif);
  setLocalNotifs(current);

  // 2. Queue in persistent cloud outbox
  enqueueCloudMutation({ notifications: { [newNotif.id]: newNotif } }, true);

  // 3. Persist to Firestore /notifications when signed in as admin and network usable
  if (isFirebaseAdminUser() && isFirestoreNetworkUsable()) {
    try {
      await setDoc(doc(db, 'notifications', newNotif.id), newNotif, { merge: true });
    } catch (err) {
      markFirestoreUnavailable(err);
      console.warn('Firestore notification broadcast note:', err);
    }
  }

  // 4. Dispatch native browser notification if user allowed
  if (typeof window !== 'undefined' && 'Notification' in window && Notification.permission === 'granted') {
    try {
      new Notification(newNotif.titleHi, {
        body: newNotif.messageHi,
        icon: '/pwa-192x192.png',
        badge: '/pwa-192x192.png'
      });
    } catch (e) {
      console.warn('Browser notification display note:', e);
    }
  }

  return newNotif;
}

// 6. Delete a notification (Admin only)
export async function deleteNotificationById(notifId: string): Promise<void> {
  const current = getLocalNotifs().filter(n => n.id !== notifId);
  setLocalNotifs(current);

  const deletedSet = getDeletedNotifIds();
  deletedSet.add(notifId);
  try {
    localStorage.setItem(LOCAL_STORAGE_DELETED_NOTIFS_KEY, JSON.stringify(Array.from(deletedSet)));
  } catch {
    // ignore
  }

  enqueueCloudMutation({ deletedNotificationIds: [notifId] }, true);

  if (isFirebaseAdminUser() && isFirestoreNetworkUsable()) {
    try {
      await deleteDoc(doc(db, 'notifications', notifId));
    } catch (err) {
      markFirestoreUnavailable(err);
      console.warn('Firestore notification delete note:', err);
    }
  }
}

// 7. Mark single notification as read
export function markNotificationAsRead(notifId: string): void {
  const list = getLocalNotifs();
  const target = list.find((n) => n.id === notifId);
  if (target) {
    target.read = true;
    setLocalNotifs(list);
  }
}

// 8. Mark all notifications as read
export function markAllNotificationsAsRead(): void {
  const list = getLocalNotifs().map((n) => ({ ...n, read: true }));
  setLocalNotifs(list);
}

// 9. Send Instant Daily Study Practice Reminder
export async function sendInstantStudyReminder(language: 'hi' | 'en'): Promise<boolean> {
  const title = language === 'hi' 
    ? '🔥 दैनिक अध्ययन अलर्ट: अपनी स्ट्रीक जारी रखें!' 
    : '🔥 Daily Study Alert: Keep Your Streak Alive!';
  const body = language === 'hi'
    ? 'TET MASTER पर आज 150 बहुविकल्पीय प्रश्नों (MCQ) का अभ्यास करें और अपनी तैयारी सुनिश्चित करें।'
    : 'Practice 150 MCQs on TET MASTER today and elevate your qualification score.';

  // Check Notification permission
  if (typeof window !== 'undefined' && 'Notification' in window) {
    if (Notification.permission === 'default') {
      const perm = await Notification.requestPermission();
      if (perm !== 'granted') return false;
    }

    if (Notification.permission === 'granted') {
      try {
        if (isHttpOrigin && 'serviceWorker' in navigator) {
          const reg = await navigator.serviceWorker.getRegistration();
          if (reg && reg.showNotification) {
            await reg.showNotification(title, {
              body,
              icon: '/pwa-192x192.png',
              badge: '/pwa-192x192.png',
              tag: 'daily-study-reminder',
              renotify: true
            } as any);
            return true;
          }
        }
        new Notification(title, {
          body,
          icon: '/pwa-192x192.png',
          badge: '/pwa-192x192.png'
        });
        return true;
      } catch (err) {
        console.warn('Notification trigger fallback:', err);
      }
    }
  }

  // Also add as in-app notification
  await broadcastNotification({
    titleHi: '🔥 दैनिक अध्ययन अलर्ट: अपनी स्ट्रीक जारी रखें!',
    titleEn: '🔥 Daily Study Alert: Keep Your Streak Alive!',
    messageHi: 'आज 150 बहुविकल्पीय प्रश्नों का मॉक टेस्ट देकर अपनी तैयारी को मजबूत करें।',
    messageEn: 'Practice 150 questions in today\'s mock test session to achieve 120+ marks.',
    type: 'daily_reminder'
  });

  return true;
}

// 10. Daily Reminder Schedule Settings
export interface ReminderSettings {
  enabled: boolean;
  time: string; // e.g. "08:00"
  streakAlerts: boolean;
  newTestAlerts: boolean;
}

export function getReminderSettings(): ReminderSettings {
  try {
    const raw = localStorage.getItem(LOCAL_STORAGE_REMINDER_SETTINGS_KEY);
    if (raw) return JSON.parse(raw);
  } catch (e) {
    console.warn('Reminder settings read error:', e);
  }
  return {
    enabled: true,
    time: '08:00',
    streakAlerts: true,
    newTestAlerts: true
  };
}

export function saveReminderSettings(settings: ReminderSettings): void {
  try {
    localStorage.setItem(LOCAL_STORAGE_REMINDER_SETTINGS_KEY, JSON.stringify(settings));
  } catch (e) {
    console.warn('Reminder settings write error:', e);
  }
}

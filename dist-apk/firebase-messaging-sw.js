// Firebase Cloud Messaging Service Worker for TET MASTER
// Handles background push notifications, daily study reminders, and new mock test alerts

importScripts('https://www.gstatic.com/firebasejs/10.12.0/firebase-app-compat.js');
importScripts('https://www.gstatic.com/firebasejs/10.12.0/firebase-messaging-compat.js');

// Initialize Firebase app in service worker
firebase.initializeApp({
  projectId: "inner-epigram-plvvl",
  appId: "1:28960388192:web:c21358790a42de24be3f05",
  apiKey: "AIzaSyAGuqp0nr6uwj7rI0m3WGw0AuSsCiwmqz0",
  authDomain: "inner-epigram-plvvl.firebaseapp.com",
  messagingSenderId: "28960388192"
});

try {
  const messaging = firebase.messaging();

  messaging.onBackgroundMessage((payload) => {
    console.log('[firebase-messaging-sw.js] Background Push Received:', payload);
    const title = payload.notification?.title || payload.data?.title || 'TET MASTER - दैनिक अभ्यास रिमाइंडर';
    const body = payload.notification?.body || payload.data?.body || 'आज का UPTET / CTET मॉक टेस्ट पूरा करें और अपनी तैयारी को मजबूत बनाएं!';
    
    const notificationOptions = {
      body: body,
      icon: '/icon-192.svg',
      badge: '/icon-192.svg',
      vibrate: [200, 100, 200],
      tag: payload.data?.type || 'tet-master-reminder',
      renotify: true,
      data: {
        dateOfArrival: Date.now(),
        click_action: payload.data?.click_action || '/',
        type: payload.data?.type || 'daily_reminder'
      },
      actions: [
        { action: 'open_test', title: 'अभ्यास शुरू करें / Start Practice' },
        { action: 'dismiss', title: 'बंद करें / Dismiss' }
      ]
    };

    return self.registration.showNotification(title, notificationOptions);
  });
} catch (e) {
  console.warn('[firebase-messaging-sw.js] Messaging background worker init:', e);
}

// Background push event listener fallback
self.addEventListener('push', (event) => {
  if (event.data) {
    try {
      const data = event.data.json();
      const title = data.notification?.title || data.title || 'TET MASTER - अलर्ट';
      const body = data.notification?.body || data.body || 'नया UPTET/CTET मॉक टेस्ट उपलब्ध है!';
      const options = {
        body: body,
        icon: '/icon-192.svg',
        badge: '/icon-192.svg',
        data: data.data || { click_action: '/' }
      };
      event.waitUntil(self.registration.showNotification(title, options));
    } catch (err) {
      const text = event.data.text();
      event.waitUntil(
        self.registration.showNotification('TET MASTER', {
          body: text,
          icon: '/icon-192.svg'
        })
      );
    }
  }
});

self.addEventListener('notificationclick', (event) => {
  event.notification.close();
  if (event.action === 'dismiss') return;

  event.waitUntil(
    clients.matchAll({ type: 'window', includeUncontrolled: true }).then((clientList) => {
      for (const client of clientList) {
        if (client.url && 'focus' in client) {
          return client.focus();
        }
      }
      if (clients.openWindow) {
        return clients.openWindow('/');
      }
    })
  );
});

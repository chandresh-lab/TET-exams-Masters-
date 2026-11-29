// Background & Push Notification Service Worker for TET MASTER
// Works standalone via standard Web Push API with zero required Google Cloud dependencies,
// and optionally supports Firebase Messaging when config params are provided.

try {
  const swUrl = new URL(self.location.href);
  const projectId = swUrl.searchParams.get('projectId') || '';
  const appId = swUrl.searchParams.get('appId') || '';
  const apiKey = swUrl.searchParams.get('apiKey') || '';
  const messagingSenderId = swUrl.searchParams.get('messagingSenderId') || '';

  if (projectId && appId && apiKey && messagingSenderId) {
    importScripts('https://www.gstatic.com/firebasejs/10.12.0/firebase-app-compat.js');
    importScripts('https://www.gstatic.com/firebasejs/10.12.0/firebase-messaging-compat.js');

    firebase.initializeApp({
      projectId,
      appId,
      apiKey,
      messagingSenderId,
      authDomain: swUrl.searchParams.get('authDomain') || `${projectId}.firebaseapp.com`,
    });

    const messaging = firebase.messaging();

    messaging.onBackgroundMessage((payload) => {
      const title = payload.notification?.title || payload.data?.title || 'TET MASTER - दैनिक अभ्यास रिमाइंडर';
      const body = payload.notification?.body || payload.data?.body || 'आज का UPTET / CTET मॉक टेस्ट पूरा करें और अपनी तैयारी को मजबूत बनाएं!';

      const notificationOptions = {
        body,
        icon: '/icon-192.svg',
        badge: '/icon-192.svg',
        vibrate: [200, 100, 200],
        tag: payload.data?.type || 'tet-master-reminder',
        renotify: true,
        data: {
          dateOfArrival: Date.now(),
          click_action: payload.data?.click_action || '/',
          type: payload.data?.type || 'daily_reminder',
        },
        actions: [
          { action: 'open_test', title: 'अभ्यास शुरू करें / Start Practice' },
          { action: 'dismiss', title: 'बंद करें / Dismiss' },
        ],
      };

      return self.registration.showNotification(title, notificationOptions);
    });
  }
} catch {
  // Standard Web Push event listeners below remain active in free standalone mode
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

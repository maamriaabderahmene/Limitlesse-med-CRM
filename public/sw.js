// LimitlesseMed CRM — Service Worker for Push Notifications
// This runs in the background and handles push events

self.addEventListener('install', (event) => {
  console.log('[SW] Service Worker installed');
  self.skipWaiting();
});

self.addEventListener('activate', (event) => {
  console.log('[SW] Service Worker activated');
  event.waitUntil(self.clients.claim());
});

// Handle push notifications
self.addEventListener('push', (event) => {
  console.log('[SW] Push received:', event);

  let data = {
    title: 'LimitlesseMed CRM',
    body: 'You have a new notification',
    icon: '/icons/notification-icon.svg',
    badge: '/icons/badge-icon.svg',
    data: {},
  };

  if (event.data) {
    try {
      const payload = event.data.json();
      data = {
        ...data,
        ...payload,
      };
    } catch (e) {
      console.error('[SW] Failed to parse push data:', e);
    }
  }

  const options = {
    body: data.body,
    icon: data.icon || '/icons/notification-icon.svg',
    badge: data.badge || '/icons/badge-icon.svg',
    vibrate: [100, 50, 100],
    data: data.data,
    actions: [
      { action: 'open', title: 'View' },
      { action: 'dismiss', title: 'Dismiss' },
    ],
    requireInteraction: true,
    tag: data.data?.notificationId || 'default',
  };

  event.waitUntil(
    self.registration.showNotification(data.title, options)
  );
});

// Handle notification click
self.addEventListener('notificationclick', (event) => {
  console.log('[SW] Notification clicked:', event);
  event.notification.close();

  if (event.action === 'dismiss') {
    return;
  }

  const link = event.notification.data?.link || '/notifications';
  
  event.waitUntil(
    self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then((clients) => {
      // Check if any existing window is available
      for (const client of clients) {
        if (client.url.includes(self.location.origin) && 'focus' in client) {
          client.focus();
          client.postMessage({
            type: 'NOTIFICATION_CLICKED',
            link: link,
            notificationId: event.notification.data?.notificationId,
          });
          return;
        }
      }

      // Open new window if no existing window
      if (self.clients.openWindow) {
        return self.clients.openWindow(link);
      }
    })
  );
});

// Handle messages from main thread
self.addEventListener('message', (event) => {
  console.log('[SW] Message received:', event.data);
  
  if (event.data?.type === 'SKIP_WAITING') {
    self.skipWaiting();
  }
});

// Handle push subscription change (key rotation, ~every 60 days in Chrome)
self.addEventListener('pushsubscriptionchange', (event) => {
  console.log('[SW] Push subscription changed, resubscribing...');

  const subscribeOptions = {
    userVisibleOnly: true,
    // Chrome remembers the applicationServerKey from the original subscription
    // so subscribing without it should reuse the same key
  };

  event.waitUntil(
    self.registration.pushManager.subscribe(subscribeOptions)
      .then((subscription) => {
        console.log('[SW] New subscription created');
        return fetch('/api/notifications/subscribe', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            ...subscription.toJSON(),
            reason: 'rotation',
          }),
        });
      })
      .then((response) => {
        if (!response.ok) {
          console.error('[SW] Failed to send new subscription:', response.status);
        } else {
          console.log('[SW] New subscription sent to server');
        }
      })
      .catch((err) => {
        console.error('[SW] Failed to re-subscribe:', err);
      })
  );
});

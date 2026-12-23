/* Background Push Notification Service Worker for RCA Admin */
self.addEventListener('push', function (event) {
  let data = { title: 'RCA Studio Alert', body: 'New studio activity received.', url: '/admin' };
  try {
    if (event.data) {
      const parsed = event.data.json();
      const notif = parsed.notification || parsed.data || parsed;
      data = {
        title: notif.title || data.title,
        body: notif.body || data.body,
        url:
          (parsed.data && (parsed.data.url || parsed.data.link)) ||
          parsed.fcmOptions?.link ||
          '/admin',
      };
    }
  } catch {
    // Keep defaults
  }

  event.waitUntil(
    self.registration.showNotification(data.title, {
      body: data.body,
      icon: '/images/rca-logo-crest.svg',
      badge: '/images/rca-logo-crest.svg',
      data: { url: data.url },
    })
  );
});

self.addEventListener('notificationclick', function (event) {
  event.notification.close();
  const targetUrl = (event.notification.data && event.notification.data.url) || '/admin';
  event.waitUntil(
    clients.matchAll({ type: 'window', includeUncontrolled: true }).then(function (clientList) {
      for (const client of clientList) {
        if ('focus' in client) {
          client.navigate(targetUrl);
          return client.focus();
        }
      }
      if (clients.openWindow) {
        return clients.openWindow(targetUrl);
      }
    })
  );
});

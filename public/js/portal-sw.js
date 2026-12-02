/* Maple Journey portal service worker: shows push notifications even when the portal is closed. */
self.addEventListener('install', () => self.skipWaiting());
self.addEventListener('activate', e => e.waitUntil(self.clients.claim()));

self.addEventListener('push', e => {
  let d = {};
  try { d = e.data ? e.data.json() : {}; } catch (err) { d = { title: 'Maple Journey', body: e.data ? e.data.text() : '' }; }
  const title = d.title || 'Maple Journey portal';
  const jobs = [self.registration.showNotification(title, {
    body: d.body || '', tag: d.tag || undefined, renotify: !!d.tag, requireInteraction: !!d.urgent,
    icon: '/android-chrome-192.png', badge: '/favicon-96.png', vibrate: d.urgent ? [600, 250, 600, 250, 600, 250, 600] : [140, 70, 140], silent: false,
    timestamp: Date.now(), data: { url: d.url || '/admin' }
  })];
  if (self.navigator && 'setAppBadge' in self.navigator && typeof d.unread === 'number') jobs.push(d.unread ? self.navigator.setAppBadge(d.unread) : self.navigator.clearAppBadge());
  e.waitUntil(Promise.all(jobs).catch(() => {}));
});

self.addEventListener('notificationclick', e => {
  e.notification.close();
  const url = new URL((e.notification.data && e.notification.data.url) || '/admin', self.location.origin).href;
  e.waitUntil(self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then(list => {
    for (const c of list) if (c.url.startsWith(self.location.origin + '/admin')) return c.focus().then(w => (w && w.navigate ? w.navigate(url) : null)).catch(() => self.clients.openWindow(url));
    return self.clients.openWindow(url);
  }));
});

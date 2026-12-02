/* Maple Journey portal service worker: shows push notifications even when the portal is closed.
   Website calls arrive as a call alert that keeps ringing (the server re-sends it every few seconds)
   with Answer / Decline buttons; Answer opens the portal and picks the call up. */
self.addEventListener('install', () => self.skipWaiting());
self.addEventListener('activate', e => e.waitUntil(self.clients.claim()));

const RING = [900, 400, 900, 400, 900, 400, 900, 400, 900];
const declined = new Set();

self.addEventListener('push', e => {
  let d = {};
  try { d = e.data ? e.data.json() : {}; } catch (err) { d = { title: 'Maple Journey', body: e.data ? e.data.text() : '' }; }
  const title = d.title || 'Maple Journey portal';
  const jobs = [];
  if (d.call) {
    // Declined on this phone: stay quiet for this call (a notification still has to be shown).
    const quiet = declined.has(d.call.id);
    jobs.push(self.registration.showNotification(title, {
      body: quiet ? 'You declined. The rest of the team is still being rung.' : d.body || '', tag: d.tag, renotify: !quiet, requireInteraction: !quiet, silent: quiet,
      icon: '/android-chrome-192.png', badge: '/favicon-96.png', vibrate: quiet ? undefined : RING, timestamp: Date.now(),
      actions: quiet ? [] : [{ action: 'answer', title: '✅ Answer' }, { action: 'decline', title: '✕ Decline' }],
      data: { url: d.url || '/admin/phone', call: d.call.id }
    }));
    // A portal that's open and on screen shows its own full-screen ringing.
    jobs.push(self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then(list => list.forEach(c => c.postMessage({ t: 'push-call', id: d.call.id }))));
  } else {
    jobs.push(self.registration.showNotification(title, {
      body: d.body || '', tag: d.tag || undefined, renotify: !!d.tag && !d.silent, requireInteraction: !!d.urgent && !d.silent, silent: !!d.silent,
      icon: '/android-chrome-192.png', badge: '/favicon-96.png', vibrate: d.silent ? undefined : d.urgent ? [600, 250, 600, 250, 600, 250, 600] : [140, 70, 140],
      timestamp: Date.now(), data: { url: d.url || '/admin' }
    }));
  }
  if (d.endCall) declined.delete(d.endCall);
  if (self.navigator && 'setAppBadge' in self.navigator && typeof d.unread === 'number') jobs.push(d.unread ? self.navigator.setAppBadge(d.unread) : self.navigator.clearAppBadge());
  e.waitUntil(Promise.all(jobs).catch(() => {}));
});

function open(url) {
  url = new URL(url, self.location.origin).href;
  return self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then(list => {
    for (const c of list) if (c.url.startsWith(self.location.origin + '/admin')) return c.focus().then(w => (w && w.navigate ? w.navigate(url) : null)).catch(() => self.clients.openWindow(url));
    return self.clients.openWindow(url);
  });
}

self.addEventListener('notificationclick', e => {
  const data = e.notification.data || {};
  e.notification.close();
  if (data.call) {
    if (e.action === 'decline') { declined.add(data.call); return; }
    // "Answer" picks up straight away; tapping the alert itself opens the full-screen ringing screen.
    return e.waitUntil(open(`/admin/phone?call=${encodeURIComponent(data.call)}${e.action === 'answer' ? '&answer=1' : ''}`));
  }
  e.waitUntil(open(data.url || '/admin'));
});

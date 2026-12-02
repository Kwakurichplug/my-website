/* Phone notifications: turn on/off, test, and keep this device registered. */
(function () {
  window.addEventListener('beforeinstallprompt', function (e) { e.preventDefault(); window.__mjInstall = e; try { document.dispatchEvent(new Event('mjinstall')); } catch (x) {} });
  var meta = document.querySelector('meta[name="mj-vapid"]'); var KEY = meta ? meta.content : '';
  var ua = navigator.userAgent, isIOS = /iP(hone|ad|od)/.test(ua) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
  var standalone = (window.matchMedia && matchMedia('(display-mode: standalone)').matches) || navigator.standalone === true;
  var supported = 'serviceWorker' in navigator && 'PushManager' in window && 'Notification' in window;
  function store(k, v) { try { v === undefined ? localStorage.removeItem(k) : localStorage.setItem(k, v); } catch (e) {} }
  function read(k) { try { return localStorage.getItem(k); } catch (e) { return null; } }
  function b64(s) { var p = '='.repeat((4 - s.length % 4) % 4), b = atob((s + p).replace(/-/g, '+').replace(/_/g, '/')), a = new Uint8Array(b.length); for (var i = 0; i < b.length; i++) a[i] = b.charCodeAt(i); return a; }
  function post(url, body) { return fetch(url, { method: 'POST', credentials: 'same-origin', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body || {}) }).then(function (r) { return r.json().then(function (j) { if (!r.ok) throw new Error(j.error || 'Something went wrong.'); return j; }); }); }
  function reg() { return navigator.serviceWorker.register('/admin/sw.js', { scope: '/admin' }).then(function () { return navigator.serviceWorker.ready; }); }

  function state() {
    if (!KEY) return Promise.resolve('server');
    if (isIOS && !standalone) return Promise.resolve('ios');
    if (!supported) return Promise.resolve('unsupported');
    if (Notification.permission === 'denied') return Promise.resolve('denied');
    return reg().then(function (r) { return r.pushManager.getSubscription(); }).then(function (s) { if (s) { store('mj-push-on', '1'); return 'on'; } store('mj-push-on'); return 'off'; }).catch(function () { return 'off'; });
  }
  function enable() {
    return Notification.requestPermission().then(function (p) {
      if (p !== 'granted') throw new Error('Notifications were blocked. Allow them in your browser or phone settings, then try again.');
      return reg();
    }).then(function (r) { return r.pushManager.getSubscription().then(function (s) { return s || r.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: b64(KEY) }); }); })
      .then(function (s) { return post('/admin/push/subscribe', { subscription: s.toJSON() }); })
      .then(function () { store('mj-push-on', '1'); return post('/admin/push/test'); });
  }
  function disable() {
    return reg().then(function (r) { return r.pushManager.getSubscription(); }).then(function (s) { if (!s) return; var ep = s.endpoint; return s.unsubscribe().then(function () { return post('/admin/push/unsubscribe', { endpoint: ep }); }); }).then(function () { store('mj-push-on'); });
  }

  var TEXT = {
    on: ['On for this device', 'You’ll get new leads, hand-overs and overdue alerts here, even when the portal is closed.'],
    off: ['Off on this device', 'Turn them on to get a notification on this phone or computer the moment something needs you.'],
    ios: ['One step first on iPhone', 'iPhone only allows notifications for apps on the Home Screen. In Safari tap Share (the square with an arrow), then “Add to Home Screen”. Open MJ Portal from your Home Screen, then come back here and turn notifications on.'],
    denied: ['Blocked on this device', 'Notifications are blocked for this site. On iPhone: Settings → Notifications → MJ Portal → Allow. On Android or a computer: tap the lock icon next to the address, then allow Notifications.'],
    unsupported: ['Not available in this browser', 'Open the portal in Chrome, Safari, Edge or Firefox to turn notifications on.'],
    server: ['Not switched on yet', 'Phone notifications need to be enabled on the server first.']
  };
  function paint(card, st, msg) {
    var t = TEXT[st] || TEXT.off;
    card.querySelector('[data-push-state]').textContent = t[0];
    card.querySelector('[data-push-state]').className = 'push-pill ' + st;
    card.querySelector('[data-push-help]').textContent = msg || t[1];
    card.querySelector('[data-push-on]').hidden = st !== 'off';
    card.querySelector('[data-push-test]').hidden = st !== 'on';
    card.querySelector('[data-push-off]').hidden = st !== 'on';
  }
  function busy(card, on) { card.querySelectorAll('button').forEach(function (b) { b.disabled = on; }); }

  // Setup banner on every portal page until this device rings for calls.
  var banner = document.getElementById('su-banner');
  if (banner) state().then(function (st) {
    var mobile = isIOS || /Android|Mobi/i.test(ua);
    if ((mobile && !standalone) || st === 'off' || st === 'ios') banner.hidden = false;
  });

  window.MJPush = { state: state, enable: enable, post: post, isIOS: isIOS, standalone: standalone };
  try { document.dispatchEvent(new Event('mjpush-ready')); } catch (e) {}

  var card = document.getElementById('push-card');
  if (card) state().then(function (st) {
    paint(card, st);
    card.querySelector('[data-push-on]').onclick = function () { busy(card, true); enable().then(function () { paint(card, 'on', 'Done! A test notification is on its way to this device.'); }).catch(function (e) { state().then(function (s) { paint(card, s, e.message); }); }).then(function () { busy(card, false); }); };
    card.querySelector('[data-push-test]').onclick = function () { busy(card, true); post('/admin/push/test').then(function (j) { paint(card, 'on', j.sent ? 'Test sent. It should arrive in a few seconds.' : 'No device received it. Turn notifications off and on again.'); }).catch(function (e) { paint(card, 'on', e.message); }).then(function () { busy(card, false); }); };
    card.querySelector('[data-push-off]').onclick = function () { busy(card, true); disable().then(function () { paint(card, 'off', 'Turned off for this device.'); }).catch(function (e) { paint(card, 'on', e.message); }).then(function () { busy(card, false); }); };
  });

  var nudge = document.getElementById('push-nudge');
  if (nudge && !read('mj-push-nudge-hide')) state().then(function (st) {
    if (st !== 'off' && st !== 'ios') return;
    nudge.querySelector('[data-nudge-text]').textContent = st === 'ios' ? 'Get lead alerts on your iPhone: add MJ Portal to your Home Screen, then turn on notifications.' : 'Get an alert on this device the moment a new lead or hand-over comes in.';
    nudge.hidden = false;
    nudge.querySelector('[data-nudge-close]').onclick = function () { nudge.hidden = true; store('mj-push-nudge-hide', '1'); };
  });

  // Keep an existing subscription registered with the server (e.g. after the browser renews it).
  if (KEY && supported && Notification.permission === 'granted' && !card) reg().then(function (r) { return r.pushManager.getSubscription(); }).then(function (s) { if (s) { store('mj-push-on', '1'); post('/admin/push/subscribe', { subscription: s.toJSON() }).catch(function () {}); } }).catch(function () {});
})();

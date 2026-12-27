/* "Get calls on your phone" setup: home screen, call alerts, test ring. */
(function () {
  var ASK = (document.currentScript && document.currentScript.getAttribute('data-ask')) || 'the owner';
  var $ = function (s) { return document.querySelector(s); };
  function go() {
    var P = window.MJPush; if (!P) return;
    var ua = navigator.userAgent, android = /Android/i.test(ua), mobile = P.isIOS || android || /Mobi/i.test(ua);
    var os = P.standalone ? 'done' : P.isIOS ? 'ios' : android ? 'android' : 'desktop';
    document.querySelectorAll('[data-os]').forEach(function (e) { e.hidden = e.getAttribute('data-os') !== os; });
    $('#su-1').classList.toggle('ok', os === 'done');
    // One-tap install where the browser allows it (Chrome, Edge, Samsung Internet).
    function installBtn() {
      var b = $(os === 'desktop' ? '#su-install-d' : '#su-install'); if (!b) return;
      if (os === 'desktop') b.hidden = !window.__mjInstall;
      b.onclick = function () {
        var ev = window.__mjInstall;
        if (!ev) { var h = $('#su-install-help'); if (h) h.hidden = false; return; }
        ev.prompt(); ev.userChoice.then(function (r) { if (r.outcome === 'accepted') { window.__mjInstall = null; $('#su-1').classList.add('ok'); b.outerHTML = '<p class="su-ok">✓ Added. Open <b>MJ Portal</b> from your home screen and do steps 2 and 3 there.</p>'; } });
      };
    }
    installBtn(); document.addEventListener('mjinstall', installBtn);
    window.addEventListener('appinstalled', function () { $('#su-1').classList.add('ok'); });

    var pushBtn = $('#su-push'), ok = $('#su-push-ok'), wait = $('#su-push-wait'), msg = document.querySelector('[data-push-msg]'), test = $('#su-test'), tmsg = $('#su-test-msg');
    var MSG = {
      denied: 'Notifications are blocked for MJ Portal. iPhone: Settings → Notifications → MJ Portal → Allow Notifications. Android: long-press the MJ Portal icon → App info → Notifications → On. Then come back here.',
      unsupported: 'This browser can’t ring for calls. Use Chrome on Android, or Safari on iPhone (from the home screen).',
      server: 'Call alerts aren’t switched on on the server yet. Ask ' + ASK + '.'
    };
    function paint(st) {
      pushBtn.hidden = st !== 'off'; ok.hidden = st !== 'on'; wait.hidden = st !== 'ios';
      if (msg) { msg.textContent = MSG[st] || (st === 'on' ? 'Calls will ring this phone.' : 'Allow notifications so calls can ring this phone.'); msg.hidden = st === 'on'; }
      $('#su-2').classList.toggle('ok', st === 'on');
      test.disabled = st !== 'on';
    }
    P.state().then(paint);
    pushBtn.onclick = function () {
      pushBtn.disabled = true; pushBtn.textContent = 'Allow notifications in the popup…';
      P.enable().then(function () { paint('on'); }).catch(function (e) { P.state().then(function (s) { paint(s); if (msg) { msg.hidden = false; msg.textContent = e.message; } }); })
        .then(function () { pushBtn.disabled = false; pushBtn.textContent = '🔔 Turn on call alerts'; });
    };
    test.onclick = function () {
      test.disabled = true; tmsg.textContent = 'Ringing in a few seconds… go to your home screen or lock your phone now.';
      setTimeout(function () {
        P.post('/admin/push/test-call').then(function (j) { tmsg.textContent = j.sent ? 'Sent! Your phone should be ringing. Tap Answer on the alert.' : 'This phone didn’t receive it. Turn call alerts off and on again in My settings.'; $('#su-3').classList.add('ok'); })
          .catch(function (e) { tmsg.textContent = e.message; }).then(function () { setTimeout(function () { test.disabled = false; }, 5000); });
      }, 4000);
    };
    if (!mobile) { var t = $('#su-test'); if (t) t.textContent = '📞 Ring this computer'; }
  }
  if (window.MJPush) go(); else document.addEventListener('mjpush-ready', go, { once: true });
})();

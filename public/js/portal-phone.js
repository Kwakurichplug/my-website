/* Portal phone: rings for everyone signed in, first to answer gets the call (WebRTC audio). */
(function () {
  var qw = null, ws, fails = 0, retry = 1000, pc, stream, current = null, ringing = {}, audioCtx, ringTimer, startedAt, tick;
  var ICE = { iceServers: [{ urls: ['stun:stun.l.google.com:19302', 'stun:stun1.l.google.com:19302'] }] };
  function el(h) { var d = document.createElement('div'); d.innerHTML = h.trim(); return d.firstChild; }
  function esc(t) { return String(t || '').replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); }
  var box = el('<div class="ph-box" hidden role="dialog" aria-live="assertive"></div>'); document.body.appendChild(box);
  // Loud ringtone (loops until answered), played through Web Audio. Phones only allow sound after
  // a tap, so the first tap on a page silently wakes the audio up (a zero-volume blip, no ringtone).
  var AC = window.AudioContext || window.webkitAudioContext, ringBuf = null, ringSrc = null, ringGain = null, unlocked = false;
  function ctx() { if (!audioCtx && AC) { try { audioCtx = new AC(); } catch (e) {} } return audioCtx; }
  function loadTone() {
    var c = ctx(); if (!c || ringBuf) return;
    fetch('/sounds/ring.wav').then(function (r) { return r.arrayBuffer(); }).then(function (data) {
      return new Promise(function (ok, bad) { var p = c.decodeAudioData(data, ok, bad); if (p && p.then) p.then(ok, bad); });
    }).then(function (buf) { ringBuf = buf; }).catch(function () {});
  }
  function unlock() {
    var c = ctx(); if (!c) return;
    try {
      if (c.state === 'suspended') c.resume();
      var b = c.createBuffer(1, 1, 22050), src = c.createBufferSource(), g = c.createGain();
      g.gain.value = 0; src.buffer = b; src.connect(g); g.connect(c.destination); src.start(0);
    } catch (e) {}
    loadTone();
    if (c.state !== 'suspended') { unlocked = true; hint(false); ['click', 'touchend', 'keydown'].forEach(function (ev) { document.removeEventListener(ev, unlock); }); }
  }
  ['click', 'touchend', 'keydown'].forEach(function (ev) { document.addEventListener(ev, unlock, { passive: true }); });
  loadTone();
  function hint(show) { var h = document.getElementById('ph-sound'); if (h) h.hidden = !show; }
  var TOPIC = { project: 'New project', support: 'Existing project · support', careers: 'Careers', other: 'General question' };
  var remote = document.createElement('audio'); remote.autoplay = true; remote.setAttribute('playsinline', ''); document.body.appendChild(remote);
  var status = document.getElementById('ph-status');
  function setStatus(t, cls) { if (status) { status.textContent = t; status.className = 'ph-status ' + (cls || ''); } }

  function connect() {
    var k = document.querySelector('meta[name="mj-rt"]');
    ws = new WebSocket((location.protocol === 'https:' ? 'wss://' : 'ws://') + location.host + '/admin/rt' + (k ? '?k=' + encodeURIComponent(k.content) : ''));
    var opened = false; ws.addEventListener('open', function () { opened = true; fails = 0; });
    ws.addEventListener('close', function () { if (!opened && ++fails >= 3) setStatus('Can’t connect to the phone line. Refresh the page; if it keeps happening, sign out and back in.', 'off'); });
    ws.onopen = function () { retry = 1000; setStatus('You’re online. Calls ring here while the portal is open.', 'on'); };
    ws.onclose = function () { if (fails < 3) setStatus('Reconnecting…', 'off'); setTimeout(connect, retry); retry = Math.min(retry * 2, 15000); };
    ws.onmessage = function (e) { var m; try { m = JSON.parse(e.data); } catch (x) { return; } handle(m); };
  }
  function tx(m) { if (ws && ws.readyState === 1) ws.send(JSON.stringify(m)); }

  function ringSound(on) {
    clearInterval(ringTimer);
    if (ringSrc) { try { ringSrc.stop(); } catch (e) {} ringSrc = null; }
    if (!on) { if (navigator.vibrate) navigator.vibrate(0); return; }
    if (navigator.vibrate) navigator.vibrate([700, 300, 700, 300, 700, 300, 700, 300, 700]);
    var c = ctx();
    if (c && c.state === 'suspended') c.resume();
    if (c && ringBuf && c.state !== 'suspended') {
      try { ringGain = ringGain || c.createGain(); ringGain.gain.value = 1; ringGain.connect(c.destination); ringSrc = c.createBufferSource(); ringSrc.buffer = ringBuf; ringSrc.loop = true; ringSrc.connect(ringGain); ringSrc.start(0); return; } catch (e) {}
    }
    if (!c || c.state === 'suspended') hint(true);
    beeps();
  }
  function beeps() {
    if (!ctx()) return;
    function beep() { [0, 0.35].forEach(function (t) { var o = audioCtx.createOscillator(), g = audioCtx.createGain(); o.frequency.value = 880; o.connect(g); g.connect(audioCtx.destination); g.gain.setValueAtTime(0.0001, audioCtx.currentTime + t); g.gain.exponentialRampToValueAtTime(0.9, audioCtx.currentTime + t + 0.02); g.gain.exponentialRampToValueAtTime(0.0001, audioCtx.currentTime + t + 0.3); o.start(audioCtx.currentTime + t); o.stop(audioCtx.currentTime + t + 0.32); }); }
    beep(); ringTimer = setInterval(beep, 2000);
  }
  // Full-screen incoming call, like a phone: caller, topic, big Answer / Decline.
  var inc = el('<div class="ph-in" hidden role="alertdialog" aria-modal="true" aria-label="Incoming call"></div>'); document.body.appendChild(inc);
  var baseTitle = document.title, flash;
  function titleFlash(on, name) { clearInterval(flash); document.title = baseTitle; if (!on) return; var i = 0; flash = setInterval(function () { document.title = (i++ % 2) ? baseTitle : '📞 ' + (name || 'Incoming call') + '…'; }, 900); }
  function initials(n) { n = String(n || '').trim(); if (!n) return '📞'; var p = n.split(/\s+/); return esc((p[0][0] + (p[1] ? p[1][0] : '')).toUpperCase()); }
  function showRing() {
    var ids = Object.keys(ringing);
    if (current) return;
    if (!ids.length) { inc.hidden = true; document.documentElement.classList.remove('ph-lock'); ringSound(false); titleFlash(false); if (!stayReady) wake(false); return; }
    var c = ringing[ids[0]];
    var r = c.returning, sub = (TOPIC[c.topic] || 'Website call');
    var more = ids.length > 1 ? '<p class="ph-in-more">+' + (ids.length - 1) + ' more call' + (ids.length > 2 ? 's' : '') + ' waiting</p>' : '';
    inc.innerHTML = '<div class="ph-in-top"><p class="ph-in-brand"><svg viewBox="0 0 100 100" aria-hidden="true"><path fill="currentColor" d="M50 2 L57.5 18 L67 12 L63.5 33 L85 21 L80 40 L97 43 L84 55 L89 61 L70 69 L73 80 L54 72.5 L53 86 L53 98 L47 98 L47 86 L46 72.5 L27 80 L30 69 L11 61 L16 55 L3 43 L20 40 L15 21 L36.5 33 L33 12 L42.5 18Z"/></svg>Maple Journey</p><p class="ph-in-kicker"><span class="ph-in-dot"></span>Incoming call · maplejourney.tech</p>'
      + '<div class="ph-in-av"><span></span><span></span><b>' + initials(c.name) + '</b></div>'
      + '<h2 class="ph-in-name">' + esc(c.name || 'Website caller') + '</h2><p class="ph-in-sub">' + esc(sub) + '</p>'
      + (r && r.count ? '<p class="ph-in-back">Returning caller · ' + r.count + ' earlier call' + (r.count > 1 ? 's' : '') + (r.lastNeed ? '<br><em>Last time: ' + esc(String(r.lastNeed).slice(0, 90)) + '</em>' : '') + '</p>' : '')
      + more + '</div>'
      + '<div class="ph-in-btns"><button type="button" class="ph-in-no" aria-label="Decline"><i><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6.6 10.8a15.1 15.1 0 0 0 6.6 6.6l2.2-2.2a1 1 0 0 1 1-.25 11.4 11.4 0 0 0 3.6.57 1 1 0 0 1 1 1V20a1 1 0 0 1-1 1A17 17 0 0 1 3 4a1 1 0 0 1 1-1h3.5a1 1 0 0 1 1 1c0 1.25.2 2.45.57 3.57a1 1 0 0 1-.25 1z"/></svg></i><span>Decline</span></button><button type="button" class="ph-in-yes" aria-label="Answer"><i><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6.6 10.8a15.1 15.1 0 0 0 6.6 6.6l2.2-2.2a1 1 0 0 1 1-.25 11.4 11.4 0 0 0 3.6.57 1 1 0 0 1 1 1V20a1 1 0 0 1-1 1A17 17 0 0 1 3 4a1 1 0 0 1 1-1h3.5a1 1 0 0 1 1 1c0 1.25.2 2.45.57 3.57a1 1 0 0 1-.25 1z"/></svg></i><span>Answer</span></button></div>'
      + '<p class="ph-in-note">The first person to answer gets the call. If nobody does, the caller leaves a voice message.</p>';
    inc.hidden = false; document.documentElement.classList.add('ph-lock'); box.hidden = true; wake(true);
    ringSound(true); titleFlash(true, c.name);
    inc.querySelector('.ph-in-yes').onclick = function () { answer(c.id); };
    // Declining needs a deliberate press-and-hold, so nobody rejects a customer by accident.
    var no = inc.querySelector('.ph-in-no'), holdT = null, holdStart = 0, raf = 0;
    var lab = no.querySelector('span'), ring = document.createElement('b'); ring.className = 'ph-hold'; no.querySelector('i').appendChild(ring);
    function cancelHold() { clearTimeout(holdT); cancelAnimationFrame(raf); holdT = null; ring.style.setProperty('--p', 0); no.classList.remove('holding'); }
    function prog() { if (!holdT) return; ring.style.setProperty('--p', Math.min(1, (Date.now() - holdStart) / 1500)); raf = requestAnimationFrame(prog); }
    function startHold(e) { e.preventDefault(); holdStart = Date.now(); no.classList.add('holding'); lab.textContent = 'Keep holding…'; holdT = setTimeout(function () { cancelHold(); delete ringing[c.id]; showRing(); }, 1500); prog(); }
    function endHold() { if (!holdT) return; cancelHold(); lab.textContent = 'Hold to decline'; setTimeout(function () { if (lab) lab.textContent = 'Decline'; }, 1800); }
    no.addEventListener('pointerdown', startHold); ['pointerup', 'pointerleave', 'pointercancel'].forEach(function (ev) { no.addEventListener(ev, endHold); });
    no.addEventListener('contextmenu', function (e) { e.preventDefault(); });
    no.onclick = function (e) { e.preventDefault(); };
    if (autoAnswer && autoAnswer === c.id) { autoAnswer = ''; answer(c.id); }
  }
  // ---------- keep the screen awake ----------
  var wl = null, stayReady = false;
  function wake(on) {
    if (!('wakeLock' in navigator)) return;
    if (on && !wl) navigator.wakeLock.request('screen').then(function (l) { wl = l; l.addEventListener('release', function () { wl = null; }); }).catch(function () {});
    if (!on && wl) { try { wl.release(); } catch (e) {} wl = null; }
  }
  document.addEventListener('visibilitychange', function () { if (!document.hidden && (stayReady || Object.keys(ringing).length)) wake(true); });
  var sr = document.getElementById('ph-stay');
  if (sr) {
    if (!('wakeLock' in navigator)) sr.hidden = true;
    try { stayReady = localStorage.getItem('mj-stay') === '1'; } catch (e) {}
    var paintStay = function () { sr.classList.toggle('on', stayReady); sr.setAttribute('aria-pressed', String(stayReady)); sr.querySelector('span').textContent = stayReady ? 'Ready for calls: screen stays on' : 'Stay ready: keep the screen on'; };
    paintStay(); if (stayReady) wake(true);
    sr.onclick = function () { stayReady = !stayReady; try { localStorage.setItem('mj-stay', stayReady ? '1' : '0'); } catch (e) {} paintStay(); wake(stayReady); };
  }
  // Opened from a call alert: ?call=<id> shows that call; &answer=1 picks it up straight away.
  var qs = new URLSearchParams(location.search), wantCall = qs.get('call') || '', autoAnswer = qs.get('answer') ? wantCall : '';
  if (wantCall === 'test') {
    // The "Ring my phone" test from the setup page.
    try { history.replaceState(null, '', location.pathname); } catch (e) {}
    setTimeout(function () { ringing.test = { id: 'test', name: 'Test caller', topic: 'project' }; showRing(); }, 300);
  } else if (wantCall) {
    try { history.replaceState(null, '', location.pathname); } catch (e) {}
    setTimeout(function () { if (!ringing[wantCall] && !current) { box.className = 'ph-box'; box.innerHTML = '<div class="ph-ico">ℹ️</div><div class="ph-txt"><b>That call isn’t ringing any more</b><span>Someone else answered or the caller left a voice message. Check the call log below.</span></div><div class="ph-btns"><button type="button" class="ph-ignore">OK</button></div>'; box.hidden = false; box.querySelector('.ph-ignore').onclick = function () { box.hidden = true; }; } }, 6000);
  }
  if (navigator.serviceWorker) navigator.serviceWorker.addEventListener('message', function (e) { if (e.data && e.data.t === 'push-call' && ws && ws.readyState !== 1) { try { ws.close(); } catch (x) {} } });
  function answer(id) {
    ringSound(false); titleFlash(false); inc.hidden = true; document.documentElement.classList.remove('ph-lock');
    if (id === 'test') { delete ringing.test; box.className = 'ph-box'; box.innerHTML = '<div class="ph-ico">✅</div><div class="ph-txt"><b>It works!</b><span>This is exactly how website calls ring. You’re all set.</span></div><div class="ph-btns"><button type="button" class="ph-ignore">Close</button></div>'; box.hidden = false; box.querySelector('.ph-ignore').onclick = function () { box.hidden = true; }; return; }
    box.className = 'ph-box live'; box.hidden = false;
    box.innerHTML = '<div class="ph-ico">🎙️</div><div class="ph-txt"><b>Connecting…</b><span>Allow the microphone if asked.</span></div>';
    navigator.mediaDevices.getUserMedia({ audio: true }).then(function (s) { stream = s; tx({ t: 'answer', id: id }); })
      .catch(function () { box.innerHTML = '<div class="ph-ico">🎙️</div><div class="ph-txt"><b>Microphone blocked</b><span>Allow the microphone for this site, then answer again.</span></div><div class="ph-btns"><button type="button" class="ph-ignore">Close</button></div>'; box.querySelector('.ph-ignore').onclick = function () { box.hidden = true; }; });
  }
  function live(c) {
    current = c; delete ringing[c.id]; startedAt = Date.now(); inc.hidden = true; document.documentElement.classList.remove('ph-lock'); titleFlash(false);
    box.className = 'ph-box live';
    box.innerHTML = '<div class="ph-ico">🟢</div><div class="ph-txt"><b>' + esc(c.name || 'Website caller') + '</b><span class="ph-time">00:00</span></div><div class="ph-btns"><button type="button" class="ph-mute">Mute</button><button type="button" class="ph-hang">Hang up</button></div>';
    box.hidden = false;
    tick = setInterval(function () { var s = Math.round((Date.now() - startedAt) / 1000); var t = box.querySelector('.ph-time'); if (t) t.textContent = String(Math.floor(s / 60)).padStart(2, '0') + ':' + String(s % 60).padStart(2, '0'); }, 1000);
    box.querySelector('.ph-mute').onclick = function (e) { var tr = stream && stream.getAudioTracks()[0]; if (!tr) return; tr.enabled = !tr.enabled; e.target.textContent = tr.enabled ? 'Mute' : 'Unmute'; e.target.classList.toggle('on', !tr.enabled); };
    box.querySelector('.ph-hang').onclick = function () { if (qw) tx({ t: 'quality', id: c.id, q: qw.stop() }); tx({ t: 'hangup', id: c.id }); finish('Call ended.'); };
    pc = new RTCPeerConnection(c.ice && c.ice.length ? { iceServers: c.ice } : ICE);
    if (window.MJQuality) qw = MJQuality.watch(pc, { onReport: function (q) { tx({ t: 'quality', id: c.id, q: q }); }, onFail: function (r, q) { tx({ t: 'media-failed', id: c.id, reason: r, q: q }); } });
    stream.getTracks().forEach(function (t) { pc.addTrack(t, stream); });
    pc.ontrack = function (e) { remote.srcObject = e.streams[0]; remote.play().catch(function () {}); };
    pc.onicecandidate = function (e) { if (e.candidate) tx({ t: 'signal', id: c.id, data: { candidate: e.candidate } }); };
    pc.onconnectionstatechange = function () { if (pc && pc.connectionState === 'failed') { var t = box.querySelector('.ph-txt span'); if (t) t.textContent = 'Connection problem: the caller’s network may block calls.'; } };
    pc.createOffer().then(function (o) { return pc.setLocalDescription(o); }).then(function () { tx({ t: 'signal', id: c.id, data: { sdp: pc.localDescription } }); });
  }
  function finish(msg, sub, warn) {
    clearInterval(tick); if (qw) { try { qw.stop(); } catch (e) {} qw = null; }
    if (pc) { try { pc.close(); } catch (e) {} pc = null; }
    if (stream) { stream.getTracks().forEach(function (t) { t.stop(); }); stream = null; }
    current = null;
    box.className = 'ph-box';
    box.innerHTML = '<div class="ph-ico">' + (warn ? '⚠️' : '✅') + '</div><div class="ph-txt"><b>' + esc(msg) + '</b><span>' + esc(sub || 'It’s saved as a lead in your queue.') + '</span></div><div class="ph-btns">' + (warn ? '<a class="ph-answer" href="/admin/phone?f=voicemail">Voice messages</a>' : '<a class="ph-answer" href="/admin">Open queue</a>') + '<button type="button" class="ph-ignore">Close</button></div>';
    box.hidden = false; box.querySelector('.ph-ignore').onclick = function () { box.hidden = true; showRing(); };
  }
  function handle(m) {
    if (m.t === 'ring') { ringing[m.id] = m; showRing(); }
    else if (m.t === 'taken' || m.t === 'gone') { var was = !!ringing[m.id]; delete ringing[m.id]; if (Object.keys(ringing).length) { showRing(); return; } inc.hidden = true; document.documentElement.classList.remove('ph-lock'); titleFlash(false); if (!current && was) { ringSound(false); var info = m.t === 'taken' ? m.by + ' answered the call.' : m.reason + '.'; box.className = 'ph-box'; box.innerHTML = '<div class="ph-ico">ℹ️</div><div class="ph-txt"><b>' + esc(info) + '</b></div>'; box.hidden = false; setTimeout(function () { if (!current) { box.hidden = true; showRing(); } }, 3500); } else if (!current) ringSound(false); }
    else if (m.t === 'connected') live(m);
    else if (m.t === 'missed') { if (stream) { stream.getTracks().forEach(function (t) { t.stop(); }); stream = null; } box.innerHTML = '<div class="ph-ico">ℹ️</div><div class="ph-txt"><b>' + esc(m.reason) + '</b></div>'; setTimeout(function () { box.hidden = true; showRing(); }, 3000); }
    else if (m.t === 'signal' && pc) { var d = m.data || {}; if (d.sdp) pc.setRemoteDescription(d.sdp).catch(function () {}); else if (d.candidate) pc.addIceCandidate(d.candidate).catch(function () {}); }
    else if (m.t === 'ended') { if (current && current.id === m.id) { if (m.reason === 'audio') finish('The sound couldn’t connect', 'The caller’s network blocked the audio. They’re leaving a voice message now: call them back from Voice messages.', true); else finish('The caller hung up.'); } }
  }
  if ('WebSocket' in window && window.RTCPeerConnection) connect(); else setStatus('This browser can’t take calls. Use Chrome or Safari.', 'off');
  setTimeout(function () { if (!unlocked && (!audioCtx || audioCtx.state === 'suspended')) hint(true); }, 800);
})();

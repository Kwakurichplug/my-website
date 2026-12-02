/* Portal phone: rings for everyone signed in, first to answer gets the call (WebRTC audio). */
(function () {
  var ws, fails = 0, retry = 1000, pc, stream, current = null, ringing = {}, audioCtx, ringTimer, startedAt, tick;
  var ICE = { iceServers: [{ urls: ['stun:stun.l.google.com:19302', 'stun:stun1.l.google.com:19302'] }] };
  function el(h) { var d = document.createElement('div'); d.innerHTML = h.trim(); return d.firstChild; }
  function esc(t) { return String(t || '').replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); }
  var box = el('<div class="ph-box" hidden role="dialog" aria-live="assertive"></div>'); document.body.appendChild(box);
  // Loud ringtone (loops until answered). Browsers only allow sound after the first tap on the page.
  var tone = new Audio('/sounds/ring.wav'); tone.loop = true; tone.volume = 1; tone.preload = 'auto';
  var unlocked = false;
  function unlock() { if (unlocked) return; tone.muted = true; var p = tone.play(); if (p && p.then) p.then(function () { tone.pause(); tone.currentTime = 0; tone.muted = false; unlocked = true; hint(false); }).catch(function () {}); else { tone.pause(); tone.muted = false; unlocked = true; } }
  ['click', 'touchstart', 'keydown'].forEach(function (ev) { document.addEventListener(ev, unlock, { passive: true }); });
  function hint(show) { var h = document.getElementById('ph-sound'); if (h) h.hidden = !show; }
  var TOPIC = { project: '🚀 New project', support: '🛠️ Existing project / support', careers: '💼 Careers', other: '💬 General' };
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
    if (!on) { try { tone.pause(); tone.currentTime = 0; } catch (e) {} if (navigator.vibrate) navigator.vibrate(0); return; }
    if (navigator.vibrate) navigator.vibrate([700, 300, 700, 300, 700, 300, 700, 300, 700]);
    var p; try { tone.currentTime = 0; p = tone.play(); } catch (e) {}
    if (p && p.then) { p.then(function () { }).catch(function () { hint(true); beeps(); }); return; }
    beeps();
  }
  function beeps() {
    try { audioCtx = audioCtx || new (window.AudioContext || window.webkitAudioContext)(); } catch (e) { return; }
    function beep() { [0, 0.35].forEach(function (t) { var o = audioCtx.createOscillator(), g = audioCtx.createGain(); o.frequency.value = 880; o.connect(g); g.connect(audioCtx.destination); g.gain.setValueAtTime(0.0001, audioCtx.currentTime + t); g.gain.exponentialRampToValueAtTime(0.9, audioCtx.currentTime + t + 0.02); g.gain.exponentialRampToValueAtTime(0.0001, audioCtx.currentTime + t + 0.3); o.start(audioCtx.currentTime + t); o.stop(audioCtx.currentTime + t + 0.32); }); }
    beep(); ringTimer = setInterval(beep, 2000);
  }
  function showRing() {
    var ids = Object.keys(ringing);
    if (current) return;
    if (!ids.length) { box.hidden = true; ringSound(false); return; }
    var c = ringing[ids[0]];
    box.className = 'ph-box ringing';
    var r = c.returning, sub = (TOPIC[c.topic] || 'Website call') + (r && r.count ? ' · returning caller (' + r.count + ' earlier call' + (r.count > 1 ? 's' : '') + ')' : '');
    box.innerHTML = '<div class="ph-ico">📞</div><div class="ph-txt"><b>' + esc(c.name || 'Incoming call') + '</b><span>' + esc(sub) + '</span>' + (r && r.lastNeed ? '<em>Last time: ' + esc(String(r.lastNeed).slice(0, 90)) + (r.lastRef ? ' (' + esc(r.lastRef) + ')' : '') + '</em>' : '') + '</div><div class="ph-btns"><button type="button" class="ph-answer">Answer</button><button type="button" class="ph-ignore">Ignore</button></div>';
    box.hidden = false; ringSound(true);
    box.querySelector('.ph-answer').onclick = function () { answer(c.id); };
    box.querySelector('.ph-ignore').onclick = function () { delete ringing[c.id]; showRing(); };
  }
  function answer(id) {
    ringSound(false);
    box.innerHTML = '<div class="ph-ico">🎙️</div><div class="ph-txt"><b>Connecting…</b><span>Allow the microphone if asked.</span></div>';
    navigator.mediaDevices.getUserMedia({ audio: true }).then(function (s) { stream = s; tx({ t: 'answer', id: id }); })
      .catch(function () { box.innerHTML = '<div class="ph-ico">🎙️</div><div class="ph-txt"><b>Microphone blocked</b><span>Allow the microphone for this site, then answer again.</span></div><div class="ph-btns"><button type="button" class="ph-ignore">Close</button></div>'; box.querySelector('.ph-ignore').onclick = function () { box.hidden = true; }; });
  }
  function live(c) {
    current = c; delete ringing[c.id]; startedAt = Date.now();
    box.className = 'ph-box live';
    box.innerHTML = '<div class="ph-ico">🟢</div><div class="ph-txt"><b>' + esc(c.name || 'Website caller') + '</b><span class="ph-time">00:00</span></div><div class="ph-btns"><button type="button" class="ph-mute">Mute</button><button type="button" class="ph-hang">Hang up</button></div>';
    box.hidden = false;
    tick = setInterval(function () { var s = Math.round((Date.now() - startedAt) / 1000); var t = box.querySelector('.ph-time'); if (t) t.textContent = String(Math.floor(s / 60)).padStart(2, '0') + ':' + String(s % 60).padStart(2, '0'); }, 1000);
    box.querySelector('.ph-mute').onclick = function (e) { var tr = stream && stream.getAudioTracks()[0]; if (!tr) return; tr.enabled = !tr.enabled; e.target.textContent = tr.enabled ? 'Mute' : 'Unmute'; e.target.classList.toggle('on', !tr.enabled); };
    box.querySelector('.ph-hang').onclick = function () { tx({ t: 'hangup', id: c.id }); finish('Call ended.'); };
    pc = new RTCPeerConnection(ICE);
    stream.getTracks().forEach(function (t) { pc.addTrack(t, stream); });
    pc.ontrack = function (e) { remote.srcObject = e.streams[0]; remote.play().catch(function () {}); };
    pc.onicecandidate = function (e) { if (e.candidate) tx({ t: 'signal', id: c.id, data: { candidate: e.candidate } }); };
    pc.onconnectionstatechange = function () { if (pc && pc.connectionState === 'failed') { var t = box.querySelector('.ph-txt span'); if (t) t.textContent = 'Connection problem: the caller’s network may block calls.'; } };
    pc.createOffer().then(function (o) { return pc.setLocalDescription(o); }).then(function () { tx({ t: 'signal', id: c.id, data: { sdp: pc.localDescription } }); });
  }
  function finish(msg) {
    clearInterval(tick);
    if (pc) { try { pc.close(); } catch (e) {} pc = null; }
    if (stream) { stream.getTracks().forEach(function (t) { t.stop(); }); stream = null; }
    current = null;
    box.className = 'ph-box';
    box.innerHTML = '<div class="ph-ico">✅</div><div class="ph-txt"><b>' + esc(msg) + '</b><span>It’s saved as a lead in your queue.</span></div><div class="ph-btns"><a class="ph-answer" href="/admin">Open queue</a><button type="button" class="ph-ignore">Close</button></div>';
    box.hidden = false; box.querySelector('.ph-ignore').onclick = function () { box.hidden = true; showRing(); };
  }
  function handle(m) {
    if (m.t === 'ring') { ringing[m.id] = m; showRing(); }
    else if (m.t === 'taken' || m.t === 'gone') { delete ringing[m.id]; if (!current) { ringSound(false); var info = m.t === 'taken' ? m.by + ' answered the call.' : m.reason + '.'; box.className = 'ph-box'; box.innerHTML = '<div class="ph-ico">ℹ️</div><div class="ph-txt"><b>' + esc(info) + '</b></div>'; box.hidden = false; setTimeout(function () { if (!current) { box.hidden = true; showRing(); } }, 3500); } }
    else if (m.t === 'connected') live(m);
    else if (m.t === 'missed') { if (stream) { stream.getTracks().forEach(function (t) { t.stop(); }); stream = null; } box.innerHTML = '<div class="ph-ico">ℹ️</div><div class="ph-txt"><b>' + esc(m.reason) + '</b></div>'; setTimeout(function () { box.hidden = true; showRing(); }, 3000); }
    else if (m.t === 'signal' && pc) { var d = m.data || {}; if (d.sdp) pc.setRemoteDescription(d.sdp).catch(function () {}); else if (d.candidate) pc.addIceCandidate(d.candidate).catch(function () {}); }
    else if (m.t === 'ended') { if (current && current.id === m.id) finish('The caller hung up.'); }
  }
  if ('WebSocket' in window && window.RTCPeerConnection) connect(); else setStatus('This browser can’t take calls. Use Chrome or Safari.', 'off');
  document.addEventListener('click', function () { try { audioCtx = audioCtx || new (window.AudioContext || window.webkitAudioContext)(); if (audioCtx.state === 'suspended') audioCtx.resume(); } catch (e) {} }, { once: true });
  setTimeout(function () { if (!unlocked) hint(true); }, 800);
})();

/* "Call us" from the website: rings everyone in the team portal; if nobody answers, the caller
   hears a greeting and leaves a voice message (recorded as WAV, with a live transcript). */
(function () {
  var triggers = document.querySelectorAll('[data-call]'); if (!triggers.length) return;
  var ok = 'WebSocket' in window;
  var SR = window.SpeechRecognition || window.webkitSpeechRecognition;
  var ICE = { iceServers: [{ urls: ['stun:stun.l.google.com:19302', 'stun:stun1.l.google.com:19302'] }] };
  var ws, pc, stream, rec, listening = false, speaking = false, mode = '', tick, t0, ended = false;
  var actx, vm = null, vmWait = 0, qw = null; // voicemail recorder state; call quality watcher
  function esc(t) { return String(t || '').replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); }
  var TOPICS = [['project', 'New project'], ['support', 'Existing project / support'], ['careers', 'Careers'], ['other', 'Something else']];
  function callerKey() { try { var k = localStorage.getItem('mj-caller'); if (!k) { var a = new Uint8Array(12); crypto.getRandomValues(a); k = Array.prototype.map.call(a, function (x) { return ('0' + x.toString(16)).slice(-2); }).join(''); localStorage.setItem('mj-caller', k); } return k; } catch (e) { return ''; } }
  // Crisp line icons (no emoji) for a native call-app look.
  var I = {
    phone: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6.6 10.8a15.1 15.1 0 0 0 6.6 6.6l2.2-2.2a1 1 0 0 1 1-.25 11.4 11.4 0 0 0 3.6.57 1 1 0 0 1 1 1V20a1 1 0 0 1-1 1A17 17 0 0 1 3 4a1 1 0 0 1 1-1h3.5a1 1 0 0 1 1 1c0 1.25.2 2.45.57 3.57a1 1 0 0 1-.25 1z"/></svg>',
    mic: '<svg viewBox="0 0 24 24" aria-hidden="true" class="ln"><rect x="9" y="3" width="6" height="11" rx="3"/><path d="M5 11a7 7 0 0 0 14 0M12 18v3"/></svg>',
    micOff: '<svg viewBox="0 0 24 24" aria-hidden="true" class="ln"><path d="M9 9v2a3 3 0 0 0 5.1 2.1M15 10V6a3 3 0 0 0-5.9-.8M5 11a7 7 0 0 0 11.5 5.4M19 11a7 7 0 0 1-.4 2.3M12 18v3M3 3l18 18"/></svg>',
    msg: '<svg viewBox="0 0 24 24" aria-hidden="true" class="ln"><circle cx="7" cy="13" r="3.2"/><circle cx="17" cy="13" r="3.2"/><path d="M7 16.2h10"/></svg>',
    lock: '<svg viewBox="0 0 24 24" aria-hidden="true" class="ln"><rect x="5" y="11" width="14" height="10" rx="2"/><path d="M8 11V8a4 4 0 0 1 8 0v3"/></svg>',
    check: '<svg viewBox="0 0 24 24" aria-hidden="true" class="ln"><path d="M5 12.5l4.5 4.5L19 7.5"/></svg>',
    leaf: '<svg viewBox="0 0 100 100" aria-hidden="true"><path d="M50 2 L57.5 18 L67 12 L63.5 33 L85 21 L80 40 L97 43 L84 55 L89 61 L70 69 L73 80 L54 72.5 L53 86 L53 98 L47 98 L47 86 L46 72.5 L27 80 L30 69 L11 61 L16 55 L3 43 L20 40 L15 21 L36.5 33 L33 12 L42.5 18Z" fill="currentColor"/></svg>'
  };
  var m = document.createElement('div'); m.className = 'cw'; m.hidden = true; m.setAttribute('role', 'dialog'); m.setAttribute('aria-modal', 'true'); m.setAttribute('aria-label', 'Call Maple Journey');
  document.body.appendChild(m);
  var remote = document.createElement('audio'); remote.autoplay = true; remote.setAttribute('playsinline', ''); document.body.appendChild(remote);
  function view(h) {
    m.innerHTML = '<div class="cw-card"><div class="cwp-top"><span class="cwp-brand"><i>' + I.leaf + '</i>Maple Journey</span><span class="cwp-secure">' + I.lock + 'Secure call</span><button type="button" class="cw-x" aria-label="Close">×</button></div>' + h + '</div>';
    m.querySelector('.cw-x').onclick = close;
  }
  function close() { if (vm && vm.recording && !vm.sending) { vmSend(true); return; } if (qw && mode === 'live') tx({ t: 'quality', q: qw.stop() }); if (!ended && ws) { tx({ t: 'hangup' }); } cleanup(); m.hidden = true; document.body.style.overflow = ''; }
  function cleanup() { ended = true; clearInterval(tick); if (qw) { try { qw.stop(); } catch (e) {} qw = null; } ringback(false); stopGreeting(); stopListening(); vmStop(true); try { speechSynthesis.cancel(); } catch (e) {} if (pc) { try { pc.close(); } catch (e) {} pc = null; } if (stream) { stream.getTracks().forEach(function (t) { t.stop(); }); stream = null; } if (ws) { try { ws.close(); } catch (e) {} ws = null; } }
  function tx(o) { if (ws && ws.readyState === 1) ws.send(JSON.stringify(o)); }

  function start() {
    ended = false; mode = '';
    view('<div class="cwp-hero"><div class="cwp-av sm"><b class="leaf">' + I.leaf + '</b></div><h2>Talk to our team</h2><p class="cwp-meta">A free call from your browser. No phone number needed.</p></div><label class="cw-l" for="cw-name">Your name <span>(optional)</span></label><input id="cw-name" class="cw-in" autocomplete="name" maxlength="80" placeholder="e.g. Ama"><p class="cw-l" style="margin-top:2px">What’s it about?</p><div class="cw-topics" role="radiogroup">' + TOPICS.map(function (t, i) { return '<label class="cw-topic"><input type="radio" name="cw-topic" value="' + t[0] + '"' + (i === 0 ? ' checked' : '') + '><span>' + t[1] + '</span></label>'; }).join('') + '</div><button type="button" class="cw-go cwp-go" id="cw-go">' + I.phone + '<span>Start free call</span></button><p class="cw-small">We’ll ask to use your microphone. If the team is busy, you can leave a voice message and we’ll call you back within one business day.</p>');
    m.hidden = false; document.body.style.overflow = 'hidden';
    var n = m.querySelector('#cw-name'); setTimeout(function () { n.focus(); }, 50);
    var topic = function () { var r = m.querySelector('input[name=cw-topic]:checked'); return r ? r.value : 'other'; };
    m.querySelector('#cw-go').onclick = function () { dial(n.value.trim(), topic()); };
    n.onkeydown = function (e) { if (e.key === 'Enter') dial(n.value.trim(), topic()); };
  }
  // Ringback: the familiar "ring… ring…" a caller hears while the other side rings.
  var rb = null;
  function ringback(on) {
    if (rb) { clearInterval(rb.t); try { rb.g.gain.cancelScheduledValues(0); rb.g.gain.value = 0; rb.o1.stop(); rb.o2.stop(); } catch (e) {} rb = null; }
    if (!on || !actx) return;
    try {
      if (actx.state === 'suspended') actx.resume();
      var g = actx.createGain(), o1 = actx.createOscillator(), o2 = actx.createOscillator();
      o1.frequency.value = 440; o2.frequency.value = 480; g.gain.value = 0; o1.connect(g); o2.connect(g); g.connect(actx.destination); o1.start(); o2.start();
      var cycle = function () { var t = actx.currentTime; g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(0.12, t + 0.03); g.gain.setValueAtTime(0.12, t + 0.4); g.gain.linearRampToValueAtTime(0, t + 0.43); g.gain.setValueAtTime(0, t + 0.6); g.gain.linearRampToValueAtTime(0.12, t + 0.63); g.gain.setValueAtTime(0.12, t + 1.0); g.gain.linearRampToValueAtTime(0, t + 1.03); };
      cycle(); rb = { g: g, o1: o1, o2: o2, t: setInterval(cycle, 3000) };
    } catch (e) {}
  }
  function stage(n, txt) {
    var st = m.querySelectorAll('.cw-steps li'); for (var i = 0; i < st.length; i++) st[i].className = i < n ? 'done' : i === n ? 'now' : '';
    var h = m.querySelector('#cw-status'); if (h && txt) h.textContent = txt;
  }
  function dial(name, topic) {
    view('<div class="cwp-call"><p class="cwp-state" id="cw-status">Connecting…</p>'
      + '<div class="cwp-av ringing"><span></span><span></span><span></span><b class="leaf">' + I.leaf + '</b></div>'
      + '<h2 class="cwp-name">Maple Journey</h2><p class="cwp-meta" id="cw-detail">Please allow the microphone so the team can hear you.</p>'
      + '<p class="cwp-clock" id="cw-clock">0:00</p><div class="cw-prog" aria-hidden="true"><span id="cw-bar"></span></div>'
      + '<div class="cwp-ctrls"><button type="button" class="cwp-btn" disabled>' + I.mic + '<span>Mute</span></button><button type="button" class="cw-end cwp-end" aria-label="Hang up">' + I.phone + '<span>End</span></button><button type="button" class="cwp-btn" id="cw-leave2" disabled>' + I.msg + '<span>Message</span></button></div>'
      + '<button type="button" class="cw-link" id="cw-leave" hidden>Leave a voice message instead</button></div>');
    m.querySelector('.cw-end').onclick = close;
    m.querySelector('#cw-leave').onclick = function () { tx({ t: 'leave' }); };
    m.querySelector('#cw-leave2').onclick = function () { tx({ t: 'leave' }); };
    // Phones only allow sound and recording that start from a tap, so unlock them now.
    try { var AC = window.AudioContext || window.webkitAudioContext; if (AC && !actx) actx = new AC(); if (actx && actx.state === 'suspended') actx.resume(); } catch (e) {}
    try { if ('speechSynthesis' in window) { var un = new SpeechSynthesisUtterance(' '); un.volume = 0; speechSynthesis.speak(un); } } catch (e) {}
    var go = function () {
      ws = new WebSocket((location.protocol === 'https:' ? 'wss://' : 'ws://') + location.host + '/rt/call');
      ws.onopen = function () { var at = {}; try { at = JSON.parse(sessionStorage.getItem('mj_attr') || '{}'); } catch (e) {} tx({ t: 'start', name: name, topic: topic || 'other', key: callerKey(), page: location.pathname, speech: !!SR, attr: at }); };
      ws.onmessage = function (e) { var d; try { d = JSON.parse(e.data); } catch (x) { return; } handle(d); };
      ws.onclose = function () { if (!ended && mode !== 'vm-sent' && !(vm && vm.sending)) done('The call ended.'); };
      ws.onerror = function () { if (!ended) done('We couldn’t connect the call. Please try WhatsApp or our contact form.'); };
    };
    if (navigator.mediaDevices && navigator.mediaDevices.getUserMedia) navigator.mediaDevices.getUserMedia({ audio: true }).then(function (s) { stream = s; go(); }).catch(function () { stream = null; go(); });
    else go();
  }
  function handle(d) {
    if (d.t === 'ringing') {
      loadGreeting();
      stage(1, 'Ringing…'); var dt = m.querySelector('#cw-detail'); if (dt) dt.textContent = 'We’re ringing the team now. Please stay on the line.';
      ringback(true); var t0r = Date.now(); clearInterval(tick);
      tick = setInterval(function () { var s = Math.floor((Date.now() - t0r) / 1000), c = m.querySelector('#cw-clock'); if (c) c.textContent = Math.floor(s / 60) + ':' + String(s % 60).padStart(2, '0'); var bar = m.querySelector('#cw-bar'); if (bar && vmWait) bar.style.width = Math.min(100, (Date.now() - t0r) / (vmWait * 10)) + '%'; }, 250);
      setTimeout(function () { var l = m.querySelector('#cw-leave'), l2 = m.querySelector('#cw-leave2'); if (mode !== '') return; if (l) l.hidden = false; if (l2) l2.disabled = false; }, 6000);
    }
    else if (d.t === 'rung') {
      vmWait = d.waitS || 28; var dt2 = m.querySelector('#cw-detail');
      if (dt2) dt2.textContent = d.team ? (d.team === 1 ? 'A team member’s phone is ringing.' : d.team + ' team members’ phones are ringing.') + ' Please stay on the line.' : 'The team is away from their desks right now. In a few seconds you can leave a voice message and we’ll call you back.';
    }
    else if (d.t === 'voicemail') { voicemail(d); }
    else if (d.t === 'answered') {
      ringback(false); clearInterval(tick); mode = 'live'; t0 = Date.now();
      view('<div class="cwp-call live"><p class="cwp-state on"><i></i>Connected</p>'
        + '<div class="cwp-av live" id="cw-av"><b>' + esc(String(d.agent || '?').charAt(0)) + '</b></div>'
        + '<h2 class="cwp-name">You’re talking with ' + esc(d.agent) + '</h2><p class="cwp-meta">' + esc(d.title ? d.title + ' · ' : '') + 'Maple Journey Technologies</p>'
        + '<p class="cw-time cwp-clock">00:00</p>'
        + '<div class="cwp-ctrls"><button type="button" class="cwp-btn cw-mute" aria-pressed="false">' + I.mic + '<span>Mute</span></button><button type="button" class="cw-end cwp-end" aria-label="Hang up">' + I.phone + '<span>End</span></button></div>'
        + (stream ? '' : '<p class="cw-small">Your microphone is off, so they can’t hear you. Allow it in your browser and call again, or use WhatsApp.</p>') + '</div>');
      m.querySelector('.cw-end').onclick = close;
      m.querySelector('.cw-mute').onclick = function () { var b = this, tr = stream && stream.getAudioTracks()[0]; if (!tr) return; tr.enabled = !tr.enabled; b.setAttribute('aria-pressed', String(!tr.enabled)); b.classList.toggle('on', !tr.enabled); b.innerHTML = (tr.enabled ? I.mic : I.micOff) + '<span>' + (tr.enabled ? 'Mute' : 'Unmute') + '</span>'; };
      tick = setInterval(function () { var s = Math.round((Date.now() - t0) / 1000), el = m.querySelector('.cw-time'); if (el) el.textContent = String(Math.floor(s / 60)).padStart(2, '0') + ':' + String(s % 60).padStart(2, '0'); }, 1000);
      pc = new RTCPeerConnection(d.ice && d.ice.length ? { iceServers: d.ice } : ICE);
      if (window.MJQuality) qw = MJQuality.watch(pc, { onReport: function (q) { tx({ t: 'quality', q: q }); }, onFail: function (r, q) { tx({ t: 'media-failed', reason: r, q: q }); } });
      if (stream) stream.getTracks().forEach(function (t) { pc.addTrack(t, stream); });
      pc.ontrack = function (e) {
        remote.srcObject = e.streams[0]; remote.play().catch(function () {});
        try {
          if (!actx) return; var an = actx.createAnalyser(); an.fftSize = 512; actx.createMediaStreamSource(e.streams[0]).connect(an);
          var buf = new Uint8Array(an.fftSize), lv = 0;
          (function loop() { if (mode !== 'live') return; an.getByteTimeDomainData(buf); var sum = 0; for (var i = 0; i < buf.length; i += 4) { var v = (buf[i] - 128) / 128; sum += v * v; } lv = lv * 0.7 + Math.min(1, Math.sqrt(sum / (buf.length / 4)) * 5) * 0.3; var av = m.querySelector('#cw-av'); if (av) av.style.setProperty('--lvl', lv.toFixed(3)); requestAnimationFrame(loop); })();
        } catch (x) {}
      };
      pc.onicecandidate = function (e) { if (e.candidate) tx({ t: 'signal', data: { candidate: e.candidate } }); };
    }
    else if (d.t === 'signal' && pc) {
      var x = d.data || {};
      if (x.sdp) pc.setRemoteDescription(x.sdp).then(function () { if (x.sdp.type === 'offer') return pc.createAnswer().then(function (a) { return pc.setLocalDescription(a); }).then(function () { tx({ t: 'signal', data: { sdp: pc.localDescription } }); }); }).catch(function () {});
      else if (x.candidate) pc.addIceCandidate(x.candidate).catch(function () {});
    }
    else if (d.t === 'ai-mode') {
      ringback(false); clearInterval(tick); mode = 'ai';
      view('<div class="cw-ic">🤖</div><h2>Our assistant is answering</h2><p class="cw-sub">The team is busy, so our virtual assistant will help and pass your message on.</p><div class="cw-log" id="cw-log"></div><p class="cw-mic" id="cw-mic">' + (SR ? '🎙️ Speak after it finishes talking' : 'Type your answer below') + '</p><form class="cw-type" id="cw-type"><input class="cw-in" id="cw-text" maxlength="600" placeholder="Or type here…" autocomplete="off"><button type="submit">Send</button></form><button type="button" class="cw-end">End call</button>');
      m.querySelector('.cw-end').onclick = close;
      m.querySelector('#cw-type').onsubmit = function (e) { e.preventDefault(); var i = m.querySelector('#cw-text'), v = i.value.trim(); if (!v) return; i.value = ''; line('you', v); stopListening(); tx({ t: 'typed', text: v }); };
    }
    else if (d.t === 'ai') { line('ai', d.text); speak(d.text, d.done); }
    else if (d.t === 'ended') { if (mode === 'vm-sent') sent(); else if (mode === 'vm' && vm && vm.sending) { /* upload finishing */ } else done(mode === 'ai' ? 'Thanks for calling. The team has your message.' : 'The call ended. Thanks for calling Maple Journey.'); }
  }

  // ---------- voice message ----------
  var ANDROID = /Android/i.test(navigator.userAgent); // speech recognition takes over the microphone there
  function mmss(s) { return Math.floor(s / 60) + ':' + String(s % 60).padStart(2, '0'); }
  function voicemail(d) {
    if (qw) { try { qw.stop(); } catch (e) {} qw = null; }
    if (pc) { try { pc.close(); } catch (e) {} pc = null; remote.srcObject = null; }
    ringback(false); clearInterval(tick); mode = 'vm'; vm = { id: d.id, token: d.token, maxS: d.maxS || 180, chunks: [], rate: 48000, text: '', interim: '', recording: false, sending: false };
    if (!stream) return vmTyped(d, 'Your microphone is off, so please type your message instead.');
    view('<div class="vm"><div class="vm-badge" aria-hidden="true"><span class="vm-dot"></span>Voice message</div><h2>Nobody could pick up</h2><p class="vm-greet" id="vm-greet">' + esc(d.greeting) + '</p>'
      + '<div class="vm-stage" id="vm-stage"><div class="vm-wave" id="vm-wave" aria-hidden="true">' + new Array(24).join('<i></i>') + '<i></i></div><p class="vm-state" id="vm-state">🔊 Playing the greeting…</p><p class="vm-time" id="vm-time">0:00</p></div>'
      + '<div class="vm-said" id="vm-said" hidden><p class="vm-lab">What we’re hearing</p><p class="vm-text" id="vm-text"></p></div>'
      + '<label class="cw-l" for="vm-who">Your phone or email <span>(so we can call you back)</span></label><input id="vm-who" class="cw-in" maxlength="200" autocomplete="tel" inputmode="email" placeholder="e.g. +1 416 555 0134 or you@email.com"><p class="vm-note" id="vm-who-err" hidden>Please add your phone number or email so we can get back to you.</p>'
      + '<button type="button" class="cw-go" id="vm-send" disabled>Send message</button><div class="cw-row"><button type="button" class="cw-mute" id="vm-redo" disabled>Start again</button><button type="button" class="cw-mute" id="vm-type">Type instead</button></div>'
      + (d.ai ? '<button type="button" class="cw-link" id="vm-ai">Chat with our assistant instead</button>' : '')
      + '<button type="button" class="cw-link danger" id="vm-cancel">Hang up without a message</button></div>');
    m.querySelector('#vm-send').onclick = function () {
      var w = m.querySelector('#vm-who'), c = w.value.trim();
      if (!reachable(c)) { m.querySelector('#vm-who-err').hidden = false; w.focus(); return; }
      tx({ t: 'vm-contact', contact: c }); vmSend(false);
    };
    m.querySelector('#vm-redo').onclick = function () { vmStop(true); vm.chunks = []; vm.text = ''; vm.interim = ''; vmShowText(); beep(vmRecord); };
    m.querySelector('#vm-type').onclick = function () { vmStop(true); vmTyped(d, ''); };
    m.querySelector('#vm-cancel').onclick = function () { vmStop(true); vm = null; mode = ''; tx({ t: 'hangup' }); cleanup(); m.hidden = true; document.body.style.overflow = ''; };
    var ai = m.querySelector('#vm-ai'); if (ai) ai.onclick = function () { vmStop(true); vm = null; tx({ t: 'assistant' }); };
    // Recorded greeting (played through the audio the "Start call" tap unlocked), then the
    // tone, then record. If the phone blocks sound, one big tap starts the recording.
    var started = false;
    var go = function () { if (started || !vm || vm.recording || vm.sending || mode !== 'vm') return; started = true; stopGreeting(); beep(vmRecord); };
    var skip = document.createElement('button'); skip.type = 'button'; skip.className = 'cw-link'; skip.textContent = 'Skip the greeting'; skip.onclick = go;
    var stage = m.querySelector('#vm-stage'); if (stage) stage.appendChild(skip);
    var tapToStart = function (why) {
      setText('#vm-state', why || 'Tap the button to start recording');
      var st = m.querySelector('#vm-stage'); if (!st || st.querySelector('.vm-tap')) return;
      var t = document.createElement('button'); t.type = 'button'; t.className = 'cw-go vm-tap'; t.textContent = '🎙️ Tap to record your message';
      t.onclick = function () { try { if (actx && actx.state === 'suspended') actx.resume(); } catch (e) {} t.remove(); go(); };
      st.appendChild(t); skip.hidden = true;
    };
    playGreeting(function () { setTimeout(go, 300); }, function () { tapToStart('Tap the button, then speak after the tone'); });
    setTimeout(function () { if (!started && !greetSrc) tapToStart(); }, 4000);
  }
  // The greeting audio is fetched while the call is still ringing, so it's ready instantly.
  var greetBuf = null, greetSrc = null, greetLoading = null;
  function loadGreeting() {
    if (greetBuf || greetLoading || !actx) return greetLoading;
    greetLoading = fetch('/sounds/greeting.mp3').then(function (r) { return r.arrayBuffer(); })
      .then(function (data) { return new Promise(function (ok, bad) { var p = actx.decodeAudioData(data, ok, bad); if (p && p.then) p.then(ok, bad); }); })
      .then(function (b) { greetBuf = b; return b; }).catch(function () { greetLoading = null; return null; });
    return greetLoading;
  }
  function playGreeting(done, blocked) {
    if (!actx) return blocked();
    var p = actx.state === 'suspended' ? actx.resume() : null;
    Promise.resolve(p).catch(function () {}).then(function () { return greetBuf || loadGreeting(); }).then(function (buf) {
      if (!buf || actx.state !== 'running') return blocked();
      try {
        var src = actx.createBufferSource(), g = actx.createGain(); g.gain.value = 1; src.buffer = buf; src.connect(g); g.connect(actx.destination);
        src.onended = function () { if (greetSrc === src) { greetSrc = null; done(); } };
        greetSrc = src; src.start(0);
        setText('#vm-state', '🔊 Listen to the greeting…');
        var t0 = Date.now(), dur = buf.duration, bar = m.querySelectorAll('#vm-wave i');
        var anim = setInterval(function () { if (greetSrc !== src) return clearInterval(anim); var x = (Date.now() - t0) / 1000; setText('#vm-time', '0:' + String(Math.max(0, Math.ceil(dur - x))).padStart(2, '0')); for (var i = 0; i < bar.length; i++) bar[i].style.transform = 'scaleY(' + (0.15 + 0.5 * Math.abs(Math.sin(x * 6 + i * 0.7))).toFixed(2) + ')'; }, 90);
      } catch (e) { blocked(); }
    });
  }
  function stopGreeting() { if (greetSrc) { var s = greetSrc; greetSrc = null; try { s.onended = null; s.stop(); } catch (e) {} } }
  function beep(then) {
    try {
      if (actx.state === 'suspended') actx.resume();
      var o = actx.createOscillator(), g = actx.createGain(); o.type = 'sine'; o.frequency.value = 880;
      g.gain.setValueAtTime(0.0001, actx.currentTime); g.gain.exponentialRampToValueAtTime(0.35, actx.currentTime + 0.02); g.gain.exponentialRampToValueAtTime(0.0001, actx.currentTime + 0.45);
      o.connect(g); g.connect(actx.destination); o.start(); o.stop(actx.currentTime + 0.5);
      setTimeout(then, 550);
    } catch (e) { then(); }
  }
  function vmRecord() {
    if (!vm || ended) return;
    try {
      if (!actx) { var AC = window.AudioContext || window.webkitAudioContext; actx = new AC(); }
      vm.rate = actx.sampleRate; vm.chunks = [];
      vm.src = actx.createMediaStreamSource(stream);
      vm.node = actx.createScriptProcessor(4096, 1, 1);
      vm.mute = actx.createGain(); vm.mute.gain.value = 0; // keep the graph running without echoing the caller
      var bars = m.querySelectorAll('#vm-wave i'), bi = 0;
      vm.node.onaudioprocess = function (e) {
        if (!vm || !vm.recording) return;
        var x = e.inputBuffer.getChannelData(0); vm.chunks.push(new Float32Array(x));
        var sum = 0; for (var i = 0; i < x.length; i += 8) sum += x[i] * x[i];
        var lvl = Math.min(1, Math.sqrt(sum / (x.length / 8)) * 6);
        if (bars.length) { bars[bi % bars.length].style.transform = 'scaleY(' + (0.12 + lvl * 0.88).toFixed(2) + ')'; bi++; }
      };
      vm.src.connect(vm.node); vm.node.connect(vm.mute); vm.mute.connect(actx.destination);
      vm.recording = true; vm.t0 = Date.now();
      var st = m.querySelector('#vm-stage'); if (st) st.classList.add('rec');
      setText('#vm-state', '🔴 Recording… speak now');
      var sb = m.querySelector('#vm-send'), rb = m.querySelector('#vm-redo'); if (rb) rb.disabled = false;
      clearInterval(tick);
      tick = setInterval(function () {
        if (!vm || !vm.recording) return;
        var s = Math.floor((Date.now() - vm.t0) / 1000); setText('#vm-time', mmss(s) + ' / ' + mmss(vm.maxS));
        if (sb) sb.disabled = s < 2;
        if (s >= vm.maxS) vmSend(false);
      }, 250);
      vmListen();
    } catch (e) { vmTyped({ greeting: '' }, 'We couldn’t start the recording on this device. Please type your message instead.'); }
  }
  // Live transcript while they speak (Chrome, Edge, Safari). The recording is always the original.
  function vmListen() {
    if (!SR || ANDROID || !vm || !vm.recording) return;
    try {
      var r = new SR(); r.lang = (navigator.language || 'en-GB'); r.continuous = true; r.interimResults = true; vm.sr = r;
      r.onresult = function (e) {
        var fin = '', mid = '';
        for (var i = e.resultIndex; i < e.results.length; i++) { var t = e.results[i][0].transcript; if (e.results[i].isFinal) fin += t + ' '; else mid += t; }
        if (fin) { vm.text = (vm.text + ' ' + fin).replace(/\s+/g, ' ').trim(); tx({ t: 'vm-text', text: vm.text, live: true }); }
        vm.interim = mid; vmShowText();
      };
      r.onerror = function () {};
      r.onend = function () { if (vm && vm.recording && vm.sr === r) setTimeout(vmListen, 150); }; // browsers stop after a pause
      r.start();
    } catch (e) {}
  }
  function vmShowText() { var box = m.querySelector('#vm-said'), t = m.querySelector('#vm-text'); if (!box || !t || !vm) return; var all = (vm.text + ' ' + (vm.interim || '')).trim(); box.hidden = !all; t.textContent = all; t.scrollTop = t.scrollHeight; }
  function setText(sel, v) { var e = m.querySelector(sel); if (e) e.textContent = v; }
  function vmStop(discard) {
    if (!vm) return;
    vm.recording = false; clearInterval(tick);
    if (vm.sr) { var r = vm.sr; vm.sr = null; try { r.stop(); } catch (e) {} }
    try { if (vm.src) vm.src.disconnect(); if (vm.node) { vm.node.disconnect(); vm.node.onaudioprocess = null; } if (vm.mute) vm.mute.disconnect(); } catch (e) {}
    vm.src = vm.node = vm.mute = null;
    if (discard) vm.chunks = [];
  }
  // 16 kHz, 16-bit mono WAV: small, and plays on every phone and computer.
  function wav(chunks, rate) {
    var n = 0, i, j; for (i = 0; i < chunks.length; i++) n += chunks[i].length;
    var all = new Float32Array(n), o = 0; for (i = 0; i < chunks.length; i++) { all.set(chunks[i], o); o += chunks[i].length; }
    var out = 16000, ratio = rate / out, len = Math.floor(n / ratio), pcm = new Int16Array(len), peak = 0;
    for (i = 0; i < len; i++) { var a = Math.floor(i * ratio), b = Math.min(n, Math.floor((i + 1) * ratio)), s = 0; for (j = a; j < b; j++) s += all[j]; s = b > a ? s / (b - a) : all[a] || 0; all[i] = s; if (Math.abs(s) > peak) peak = Math.abs(s); }
    var gain = peak > 0.02 && peak < 0.5 ? Math.min(4, 0.9 / peak) : 1; // gently lift quiet voices
    for (i = 0; i < len; i++) { var v = Math.max(-1, Math.min(1, all[i] * gain)); pcm[i] = v < 0 ? v * 0x8000 : v * 0x7fff; }
    var buf = new ArrayBuffer(44 + pcm.length * 2), dv = new DataView(buf);
    function str(off, t) { for (var k = 0; k < t.length; k++) dv.setUint8(off + k, t.charCodeAt(k)); }
    str(0, 'RIFF'); dv.setUint32(4, 36 + pcm.length * 2, true); str(8, 'WAVE'); str(12, 'fmt '); dv.setUint32(16, 16, true); dv.setUint16(20, 1, true); dv.setUint16(22, 1, true);
    dv.setUint32(24, out, true); dv.setUint32(28, out * 2, true); dv.setUint16(32, 2, true); dv.setUint16(34, 16, true); str(36, 'data'); dv.setUint32(40, pcm.length * 2, true);
    new Int16Array(buf, 44).set(pcm);
    return new Blob([buf], { type: 'audio/wav' });
  }
  function vmSend(closing) {
    if (!vm || vm.sending) return;
    var chunks = vm.chunks, rate = vm.rate; vmStop(false); vm.sending = true;
    var text = (vm.text + ' ' + (vm.interim || '')).trim();
    if (text) tx({ t: 'vm-text', text: text, live: true });
    if (!chunks.length) { if (text) { mode = 'vm-sent'; tx({ t: 'hangup' }); sent(); } else { vm = null; tx({ t: 'hangup' }); cleanup(); m.hidden = true; document.body.style.overflow = ''; } return; }
    view('<div class="cw-ring sending"><span></span><span></span><span></span></div><h2>Sending your message…</h2><p>One moment, please don’t close this window.</p>');
    var body = wav(chunks, rate);
    fetch('/rt/voicemail?id=' + encodeURIComponent(vm.id) + '&k=' + encodeURIComponent(vm.token), { method: 'POST', headers: { 'Content-Type': 'audio/wav' }, body: body, credentials: 'same-origin' })
      .then(function (r) { if (!r.ok) throw new Error(r.status); mode = 'vm-sent'; sent(); })
      .catch(function () { mode = 'vm'; vm.sending = false; vmTyped({ greeting: '' }, 'Sorry, the recording didn’t go through. Please type your message and we’ll still get it.', text); });
  }
  function vmTyped(d, note, prefill) {
    mode = 'vm';
    view('<div class="vm"><div class="vm-badge" aria-hidden="true"><span class="vm-dot"></span>Message</div><h2>Leave us a message</h2>' + (note ? '<p class="vm-note">' + esc(note) + '</p>' : '<p>Tell us what you need and how to reach you. The team will get back to you within one business day.</p>')
      + '<form id="vm-form" class="vm-form"><label class="cw-l" for="vm-msg">Your message</label><textarea id="vm-msg" class="cw-in vm-area" maxlength="3000" required placeholder="Hi, I’m calling about…">' + esc(prefill || '') + '</textarea>'
      + '<label class="cw-l" for="vm-contact">Phone or email</label><input id="vm-contact" class="cw-in" maxlength="200" autocomplete="tel" placeholder="So we can call you back" required>'
      + '<button type="submit" class="cw-go">Send message</button></form><button type="button" class="cw-link danger" id="vm-cancel">Hang up without a message</button></div>');
    m.querySelector('#vm-cancel').onclick = function () { vm = null; mode = ''; tx({ t: 'hangup' }); cleanup(); m.hidden = true; document.body.style.overflow = ''; };
    m.querySelector('#vm-form').onsubmit = function (e) {
      e.preventDefault(); var t = m.querySelector('#vm-msg').value.trim(), c = m.querySelector('#vm-contact').value.trim(); if (!t || !c) return;
      if (!reachable(c)) { var ci = m.querySelector('#vm-contact'); ci.setCustomValidity('Please enter a phone number or email address.'); ci.reportValidity(); ci.oninput = function () { ci.setCustomValidity(''); }; return; }
      mode = 'vm-sent'; if (vm) vm.sending = true; tx({ t: 'vm-typed', text: t, contact: c }); sent();
    };
    setTimeout(function () { var a = m.querySelector('#vm-msg'); if (a) a.focus(); }, 50);
  }
  // A real way to reach them: an email address, or a phone number with at least 7 digits.
  function reachable(c) { c = String(c || ''); return /[^\s@]+@[^\s@]+\.[a-z]{2,}/i.test(c) || c.replace(/\D/g, '').length >= 7; }
  function sent() {
    if (m.querySelector('#vm-done')) return;
    cleanup();
    view('<div class="cwp-av sm ok" id="vm-done" aria-hidden="true"><b>' + I.check + '</b></div><h2>Message sent</h2><p>Thank you. The Maple Journey team has your message and will get back to you within one business day.</p><button type="button" class="cw-go cwp-go" id="cw-close"><span>Done</span></button>');
    m.querySelector('#cw-close').onclick = function () { m.hidden = true; document.body.style.overflow = ''; };
  }
  function line(who, t) { var log = m.querySelector('#cw-log'); if (!log) return; var p = document.createElement('p'); p.className = 'cw-' + who; p.textContent = t; log.appendChild(p); log.scrollTop = log.scrollHeight; }
  function micText(t) { var e = m.querySelector('#cw-mic'); if (e) e.textContent = t; }
  function speak(t, done) {
    stopListening();
    if (!('speechSynthesis' in window)) { if (!done) listen(); return; }
    try {
      var u = new SpeechSynthesisUtterance(t); u.rate = 1; u.pitch = 1; u.lang = 'en-GB';
      var vs = speechSynthesis.getVoices(), pick = vs.find(function (v) { return /en-(GB|US)/.test(v.lang) && /female|samantha|serena|google uk english female|libby|sonia|aria|jenny/i.test(v.name); }) || vs.find(function (v) { return /^en/.test(v.lang); }); if (pick) u.voice = pick;
      speaking = true; micText('🔊 The assistant is speaking…');
      u.onend = u.onerror = function () { speaking = false; if (!done && !ended) listen(); else micText(''); };
      speechSynthesis.cancel(); speechSynthesis.speak(u);
    } catch (e) { speaking = false; if (!done) listen(); }
  }
  function listen() {
    if (!SR || ended || speaking || listening) { if (!SR) micText('Type your answer below'); return; }
    try {
      rec = new SR(); rec.lang = 'en-GB'; rec.interimResults = false; rec.maxAlternatives = 1; rec.continuous = false;
      rec.onresult = function (e) { var t = (e.results[0] && e.results[0][0] && e.results[0][0].transcript || '').trim(); if (t) { line('you', t); tx({ t: 'said', text: t }); micText('…'); } };
      rec.onend = function () { listening = false; };
      rec.onerror = function (e) { listening = false; if (e.error === 'not-allowed') micText('Microphone blocked. Type your answer below.'); else if (e.error === 'no-speech' && !ended && !speaking) setTimeout(listen, 300); };
      listening = true; micText('🎙️ Listening… speak now'); rec.start();
    } catch (e) { listening = false; }
  }
  function stopListening() { if (rec) { try { rec.abort(); } catch (e) {} } listening = false; }
  function done(msg) { cleanup(); view('<div class="cwp-hero"><div class="cwp-av sm ok"><b>' + I.check + '</b></div><h2>' + esc(msg) + '</h2><p class="cwp-meta">You can also reach us on WhatsApp or through the contact form any time.</p></div><button type="button" class="cw-go cwp-go" id="cw-close"><span>Close</span></button>'); m.querySelector('#cw-close').onclick = function () { m.hidden = true; document.body.style.overflow = ''; }; }
  m.addEventListener('click', function (e) { if (e.target === m) close(); });
  document.addEventListener('keydown', function (e) { if (e.key === 'Escape' && !m.hidden) close(); });
  if ('speechSynthesis' in window) speechSynthesis.getVoices();
  triggers.forEach(function (b) { b.addEventListener('click', function (e) { e.preventDefault(); if (!ok) { location.href = '/contact'; return; } start(); }); });
})();

/* "Call us" from the website: rings the team in the portal; if nobody answers, the AI
   receptionist talks with the caller (browser speech) or chats by text. */
(function () {
  var triggers = document.querySelectorAll('[data-call]'); if (!triggers.length) return;
  var ok = 'WebSocket' in window;
  var SR = window.SpeechRecognition || window.webkitSpeechRecognition;
  var ICE = { iceServers: [{ urls: ['stun:stun.l.google.com:19302', 'stun:stun1.l.google.com:19302'] }] };
  var ws, pc, stream, rec, listening = false, speaking = false, mode = '', tick, t0, ended = false;
  function esc(t) { return String(t || '').replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); }
  var TOPICS = [['project', '🚀 New project'], ['support', '🛠️ Existing project or support'], ['careers', '💼 Careers'], ['other', '💬 Something else']];
  function callerKey() { try { var k = localStorage.getItem('mj-caller'); if (!k) { var a = new Uint8Array(12); crypto.getRandomValues(a); k = Array.prototype.map.call(a, function (x) { return ('0' + x.toString(16)).slice(-2); }).join(''); localStorage.setItem('mj-caller', k); } return k; } catch (e) { return ''; } }
  var m = document.createElement('div'); m.className = 'cw'; m.hidden = true; m.setAttribute('role', 'dialog'); m.setAttribute('aria-modal', 'true'); m.setAttribute('aria-label', 'Call Maple Journey');
  document.body.appendChild(m);
  var remote = document.createElement('audio'); remote.autoplay = true; remote.setAttribute('playsinline', ''); document.body.appendChild(remote);
  function view(h) { m.innerHTML = '<div class="cw-card"><button type="button" class="cw-x" aria-label="Close">×</button>' + h + '</div>'; m.querySelector('.cw-x').onclick = close; }
  function close() { if (!ended && ws) { tx({ t: 'hangup' }); } cleanup(); m.hidden = true; document.body.style.overflow = ''; }
  function cleanup() { ended = true; clearInterval(tick); stopListening(); try { speechSynthesis.cancel(); } catch (e) {} if (pc) { try { pc.close(); } catch (e) {} pc = null; } if (stream) { stream.getTracks().forEach(function (t) { t.stop(); }); stream = null; } if (ws) { try { ws.close(); } catch (e) {} ws = null; } }
  function tx(o) { if (ws && ws.readyState === 1) ws.send(JSON.stringify(o)); }

  function start() {
    ended = false; mode = '';
    view('<div class="cw-ic">📞</div><h2>Call Maple Journey</h2><p>Talk to our team from your browser. It’s free and you don’t need a phone.</p><label class="cw-l" for="cw-name">Your name <span>(optional)</span></label><input id="cw-name" class="cw-in" autocomplete="name" maxlength="80" placeholder="e.g. Ama"><p class="cw-l" style="margin-top:2px">What’s it about?</p><div class="cw-topics" role="radiogroup">' + TOPICS.map(function (t, i) { return '<label class="cw-topic"><input type="radio" name="cw-topic" value="' + t[0] + '"' + (i === 0 ? ' checked' : '') + '><span>' + t[1] + '</span></label>'; }).join('') + '</div><button type="button" class="cw-go" id="cw-go">Start call</button><p class="cw-small">We’ll ask to use your microphone. If the team is busy, our assistant will answer and take a message.</p>');
    m.hidden = false; document.body.style.overflow = 'hidden';
    var n = m.querySelector('#cw-name'); setTimeout(function () { n.focus(); }, 50);
    var topic = function () { var r = m.querySelector('input[name=cw-topic]:checked'); return r ? r.value : 'other'; };
    m.querySelector('#cw-go').onclick = function () { dial(n.value.trim(), topic()); };
    n.onkeydown = function (e) { if (e.key === 'Enter') dial(n.value.trim(), topic()); };
  }
  function dial(name, topic) {
    view('<div class="cw-ring"><span></span><span></span><span></span></div><h2>Calling the team…</h2><p>Please allow the microphone so we can hear you.</p><button type="button" class="cw-end">Hang up</button>');
    m.querySelector('.cw-end').onclick = close;
    var go = function () {
      ws = new WebSocket((location.protocol === 'https:' ? 'wss://' : 'ws://') + location.host + '/rt/call');
      ws.onopen = function () { tx({ t: 'start', name: name, topic: topic || 'other', key: callerKey(), page: location.pathname, speech: !!SR }); };
      ws.onmessage = function (e) { var d; try { d = JSON.parse(e.data); } catch (x) { return; } handle(d); };
      ws.onclose = function () { if (!ended) done('The call ended.'); };
      ws.onerror = function () { if (!ended) done('We couldn’t connect the call. Please try WhatsApp or our contact form.'); };
    };
    if (navigator.mediaDevices && navigator.mediaDevices.getUserMedia) navigator.mediaDevices.getUserMedia({ audio: true }).then(function (s) { stream = s; go(); }).catch(function () { stream = null; go(); });
    else go();
  }
  function handle(d) {
    if (d.t === 'ringing') { var p = m.querySelector('p'); if (p) p.textContent = 'Ringing the Maple Journey team…'; }
    else if (d.t === 'answered') {
      mode = 'live'; t0 = Date.now();
      view('<div class="cw-ic live">🟢</div><h2>Connected with ' + esc(d.agent) + '</h2><p class="cw-time">00:00</p><div class="cw-row"><button type="button" class="cw-mute">Mute</button><button type="button" class="cw-end">Hang up</button></div>' + (stream ? '' : '<p class="cw-small">Your microphone is off, so they can’t hear you. Allow it in your browser and call again, or use WhatsApp.</p>'));
      m.querySelector('.cw-end').onclick = close;
      m.querySelector('.cw-mute').onclick = function (e) { var tr = stream && stream.getAudioTracks()[0]; if (!tr) return; tr.enabled = !tr.enabled; e.target.textContent = tr.enabled ? 'Mute' : 'Unmute'; };
      tick = setInterval(function () { var s = Math.round((Date.now() - t0) / 1000), el = m.querySelector('.cw-time'); if (el) el.textContent = String(Math.floor(s / 60)).padStart(2, '0') + ':' + String(s % 60).padStart(2, '0'); }, 1000);
      pc = new RTCPeerConnection(ICE);
      if (stream) stream.getTracks().forEach(function (t) { pc.addTrack(t, stream); });
      pc.ontrack = function (e) { remote.srcObject = e.streams[0]; remote.play().catch(function () {}); };
      pc.onicecandidate = function (e) { if (e.candidate) tx({ t: 'signal', data: { candidate: e.candidate } }); };
    }
    else if (d.t === 'signal' && pc) {
      var x = d.data || {};
      if (x.sdp) pc.setRemoteDescription(x.sdp).then(function () { if (x.sdp.type === 'offer') return pc.createAnswer().then(function (a) { return pc.setLocalDescription(a); }).then(function () { tx({ t: 'signal', data: { sdp: pc.localDescription } }); }); }).catch(function () {});
      else if (x.candidate) pc.addIceCandidate(x.candidate).catch(function () {});
    }
    else if (d.t === 'ai-mode') {
      mode = 'ai';
      view('<div class="cw-ic">🤖</div><h2>Our assistant is answering</h2><p class="cw-sub">The team is busy, so our virtual assistant will help and pass your message on.</p><div class="cw-log" id="cw-log"></div><p class="cw-mic" id="cw-mic">' + (SR ? '🎙️ Speak after it finishes talking' : 'Type your answer below') + '</p><form class="cw-type" id="cw-type"><input class="cw-in" id="cw-text" maxlength="600" placeholder="Or type here…" autocomplete="off"><button type="submit">Send</button></form><button type="button" class="cw-end">End call</button>');
      m.querySelector('.cw-end').onclick = close;
      m.querySelector('#cw-type').onsubmit = function (e) { e.preventDefault(); var i = m.querySelector('#cw-text'), v = i.value.trim(); if (!v) return; i.value = ''; line('you', v); stopListening(); tx({ t: 'typed', text: v }); };
    }
    else if (d.t === 'ai') { line('ai', d.text); speak(d.text, d.done); }
    else if (d.t === 'ended') { done(mode === 'ai' ? 'Thanks for calling. The team has your message.' : 'The call ended. Thanks for calling Maple Journey.'); }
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
  function done(msg) { cleanup(); view('<div class="cw-ic">✅</div><h2>' + esc(msg) + '</h2><p>You can also reach us on WhatsApp or through the contact form any time.</p><button type="button" class="cw-go" id="cw-close">Close</button>'); m.querySelector('#cw-close').onclick = function () { m.hidden = true; document.body.style.overflow = ''; }; }
  m.addEventListener('click', function (e) { if (e.target === m) close(); });
  document.addEventListener('keydown', function (e) { if (e.key === 'Escape' && !m.hidden) close(); });
  if ('speechSynthesis' in window) speechSynthesis.getVoices();
  triggers.forEach(function (b) { b.addEventListener('click', function (e) { e.preventDefault(); if (!ok) { location.href = '/contact'; return; } start(); }); });
})();

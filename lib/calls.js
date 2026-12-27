'use strict';
// Web calls: a website visitor calls from their browser, the call rings at once for everyone in
// the team who is online and free (plus a push notification), and whoever answers first gets a
// live voice line (WebRTC, peer to peer). If nobody answers in time, the caller hears a greeting
// and leaves a voice message: the recording, a transcript and their contact details go to the
// team's phone log. Every call is saved as a lead.
//
// Signalling runs over WebSockets on this server:
//   /rt/call    callers (anonymous, rate-limited)
//   /admin/rt   team members (signed-in portal session required)
const { WebSocketServer } = require('ws');
const crypto = require('crypto');

const RING_MS = Number(process.env.CALLS_RING_MS || 28e3); // ring before voicemail answers
const RING_MS_NOBODY = 8e3;    // shorter when nobody is online in the portal
const MAX_CALL_MS = 20 * 60e3; // hard stop
const MAX_ACTIVE = Number(process.env.CALLS_MAX || 300); // open calls at once (most become voice messages when the team is busy)
const VM_MAX_BYTES = 6 * 1024 * 1024; // a 3-minute message at 16 kHz is about 5.8 MB
const VM_MAX_S = 180;
const id = () => crypto.randomBytes(8).toString('hex');
const clean = (v, n = 500) => String(v ?? '').replace(/[\u0000-\u001f]+/g, ' ').trim().slice(0, n);

function attach(server, deps) {
  const { userFromReq, sameOrigin, rateLimit, ipOf, onRing, onCallEnded, assistant, firstName, targetsFor, history } = deps;
  const state = (c, what, extra) => { try { if (deps.onCallState) deps.onCallState(c, what, extra); } catch (e) { console.warn('[calls] state hook', e.message); } };
  const agents = new Map();   // ws -> { user }
  const calls = new Map();    // id -> call
  const wss = new WebSocketServer({ noServer: true, maxPayload: 64 * 1024 });

  const send = (ws, msg) => { try { if (ws && ws.readyState === 1) ws.send(JSON.stringify(msg)); } catch {} };
  const toAgents = (msg, except) => { for (const [ws] of agents) if (ws !== except) send(ws, msg); };
  const online = () => [...new Set([...agents.values()].map(a => a.user.email))];
  // Someone on a live call isn't rung for another one.
  const busy = () => new Set([...calls.values()].filter(c => c.state === 'live' && c.agent).map(c => c.agent.email));
  const free = () => online().filter(e => !busy().has(e));
  const ringMsg = c => ({ t: 'ring', id: c.id, name: c.name, page: c.page, topic: c.topic, returning: c.returning || null });
  // Ring the given people (all their open portal tabs), remembering who has been rung.
  function ringTo(c, emails) {
    const want = new Set(emails); const b = busy();
    for (const [ws, a] of agents) if (want.has(a.user.email) && !b.has(a.user.email) && !c.rung.has(ws)) { c.rung.add(ws); send(ws, ringMsg(c)); }
  }

  server.on('upgrade', (req, socket, head) => {
    const path = (req.url || '').split('?')[0];
    if (path !== '/rt/call' && path !== '/admin/rt') return socket.destroy();
    if (!sameOrigin(req)) return socket.destroy();
    if (path === '/admin/rt') {
      const user = userFromReq(req);
      if (!user) return socket.destroy();
      return wss.handleUpgrade(req, socket, head, ws => agentConnected(ws, user));
    }
    const ip = ipOf(req);
    if (calls.size >= MAX_ACTIVE || !rateLimit('call:' + ip, 6, 60 * 60e3)) { console.warn(`[calls] refused: ${calls.size >= MAX_ACTIVE ? 'line full (' + calls.size + ')' : 'rate limit'}`); socket.write('HTTP/1.1 429 Too Many Requests\r\n\r\n'); return socket.destroy(); }
    wss.handleUpgrade(req, socket, head, ws => callerConnected(ws, req));
  });

  // ---------- team members ----------
  function agentConnected(ws, user) {
    ws.on('error', () => {}); // the line closes by itself
    agents.set(ws, { user });
    for (const c of calls.values()) if (c.state === 'ringing' && c.widened && !busy().has(user.email)) { c.rung.add(ws); send(ws, ringMsg(c)); }
    ws.on('message', raw => {
      let m; try { m = JSON.parse(raw); } catch { return; }
      const c = calls.get(String(m.id || ''));
      if (m.t === 'answer' && c && c.state === 'ringing') {
        c.state = 'live'; c.agentWs = ws; c.agent = user; c.answeredAt = Date.now(); clearTimeout(c.ringTimer); c.q = {};
        // Both sides get the same network routes (direct, plus the relay when one is set up).
        Promise.resolve(deps.ice ? deps.ice() : null).catch(() => null).then(ice => {
          if (c.state !== 'live' || c.agentWs !== ws) return;
          send(ws, { t: 'connected', id: c.id, name: c.name, ice });
          send(c.ws, { t: 'answered', agent: firstName(user.name), title: String(user.title || '').slice(0, 60), ice });
        });
        for (const w of c.rung) if (w !== ws) send(w, { t: 'taken', id: c.id, by: firstName(user.name) });
        // Anyone else this person was being rung for moves on without them.
        for (const o of calls.values()) if (o !== c && o.state === 'ringing' && o.rung.has(ws)) { o.rung.delete(ws); send(ws, { t: 'gone', id: o.id, reason: 'You’re on another call' }); widen(o); }
        c.log.push({ who: 'system', text: `Answered by ${user.name}` });
        state(c, 'answered', { by: user });
      } else if (m.t === 'answer' && c) {
        send(ws, { t: 'missed', id: c.id, reason: c.state === 'ai' ? 'The assistant already answered.' : c.state === 'vm' ? 'They’re leaving a voice message.' : 'Someone else answered.' });
      } else if (m.t === 'signal' && c && c.agentWs === ws) {
        send(c.ws, { t: 'signal', data: m.data });
      } else if (m.t === 'quality' && c && c.agentWs === ws) {
        c.q = c.q || {}; c.q.agent = cleanQ(m.q);
      } else if (m.t === 'media-failed' && c && c.agentWs === ws) {
        mediaFailed(c, 'agent', m.reason, m.q);
      } else if (m.t === 'hangup' && c && c.agentWs === ws) {
        end(c, 'agent');
      }
    });
    ws.on('close', () => {
      agents.delete(ws);
      for (const c of calls.values()) if (c.agentWs === ws && c.state === 'live') end(c, 'agent-left');
    });
  }

  // ---------- callers ----------
  function callerConnected(ws, req) {
    ws.on('error', () => {}); // the line closes by itself
    const c = { id: id(), ws, state: 'new', name: '', page: '', topic: 'other', callerKey: '', started: Date.now(), log: [], rung: new Set(), ai: { history: [], step: 0, fields: {} }, ip: ipOf(req), ua: clean(req.headers['user-agent'], 300) };
    calls.set(c.id, c);
    c.maxTimer = setTimeout(() => end(c, 'time-limit'), MAX_CALL_MS);
    ws.on('message', raw => {
      let m; try { m = JSON.parse(raw); } catch { return; }
      if (m.t === 'start' && c.state === 'new') {
        c.name = clean(m.name, 80); c.page = clean(m.page, 200); c.speech = !!m.speech;
        // Where the caller came from (ads, Google…), as the site recorded it on their first page.
        const at = m.attr && typeof m.attr === 'object' ? m.attr : {};
        c.attr = { landing_page: clean(at.landing_page, 300), referrer: clean(at.referrer, 300), utm_source: clean(at.utm_source, 100), utm_medium: clean(at.utm_medium, 100), utm_campaign: clean(at.utm_campaign, 100), promo: (require('../content/promos').promoOf(at.promo) || {}).name || '' };
        c.topic = ['project', 'support', 'careers', 'other'].includes(m.topic) ? m.topic : 'other';
        c.callerKey = /^[a-f0-9]{16,40}$/.test(String(m.key || '')) ? String(m.key) : '';
        c.state = 'ringing'; c.ringAt = Date.now();
        send(ws, { t: 'ringing' });
        Promise.resolve(history ? history(c) : null).catch(() => null).then(h => {
          if (h && h.count) { c.returning = h; if (!c.name && h.name) c.name = h.name; }
          if (c.state !== 'ringing') return;
          // Everyone who is online and free rings at once; the first to answer gets the call.
          widen(c);
          // Tell the caller how many people are being rung, and how long before they can leave a message.
          send(ws, { t: 'rung', team: new Set([...c.rung].map(w => (agents.get(w) || {}).user && agents.get(w).user.email).filter(Boolean)).size, waitS: Math.round(((online().length ? RING_MS : RING_MS_NOBODY) - (Date.now() - c.ringAt)) / 1000) });
          onRing(c).catch(() => {});
        });
        // Nobody free (all on calls or offline)? Go to the voice message quickly instead of a long wait.
        c.ringTimer = setTimeout(() => startVoicemail(c), free().length ? RING_MS : RING_MS_NOBODY);
      } else if (m.t === 'leave' && c.state === 'ringing') {
        startVoicemail(c); // the caller chose to leave a message instead of waiting
      } else if (m.t === 'vm-text' && c.state === 'vm') {
        c.vm.text = clean(m.text, 6000); c.vm.live = !!m.live;
      } else if (m.t === 'vm-contact' && c.state === 'vm') {
        c.vm.contact = clean(m.contact, 200);
      } else if (m.t === 'vm-typed' && c.state === 'vm') {
        c.vm.text = clean(m.text, 6000); c.vm.typed = true;
        if (m.contact) c.vm.contact = clean(m.contact, 200);
        end(c, 'voicemail');
      } else if (m.t === 'assistant' && c.state === 'vm' && !c.vm.audio && assistant.configured()) {
        c.state = 'ringing'; startAI(c);
      } else if (m.t === 'quality' && c.state === 'live') {
        c.q = c.q || {}; c.q.caller = cleanQ(m.q);
      } else if (m.t === 'media-failed' && c.state === 'live') {
        mediaFailed(c, 'caller', m.reason, m.q);
      } else if (m.t === 'signal' && c.state === 'live') {
        send(c.agentWs, { t: 'signal', id: c.id, data: m.data });
      } else if ((m.t === 'said' || m.t === 'typed') && c.state === 'ai') {
        const text = clean(m.text, 600); if (text) heard(c, text);
      } else if (m.t === 'hangup') {
        end(c, 'caller');
      }
    });
    ws.on('close', () => { if (c.state !== 'ended') end(c, 'caller-left'); });
  }

  // 2) then everyone else who is free
  function widen(c) { if (c.state !== 'ringing') return; c.widened = true; clearTimeout(c.widenTimer); ringTo(c, free()); }

  // ---------- voicemail ----------
  // Quality numbers from a browser: only plain, bounded values are kept.
  function cleanQ(q) {
    q = q && typeof q === 'object' ? q : {}; const n = (v, max) => (typeof v === 'number' && isFinite(v) && v >= 0 ? Math.min(v, max) : null);
    return { connect_ms: n(q.connect_ms, 120e3), audio_ms: n(q.audio_ms, 120e3), audio_ok: !!q.audio_ok, path: q.path === 'relay' ? 'relay' : q.path === 'direct' ? 'direct' : '', rtt_ms: n(q.rtt_ms, 10e3), loss_pct: n(q.loss_pct, 100), jitter_ms: n(q.jitter_ms, 10e3), failed: ['network', 'no-audio'].includes(q.failed) ? q.failed : null };
  }
  // The call was answered but the audio can't get through (usually a network that blocks direct
  // calls). Nobody sits in silence: the team member is told, and the caller leaves a voice message.
  function mediaFailed(c, who, reason, q) {
    if (c.state !== 'live') return;
    const why = ['network', 'no-audio'].includes(reason) ? reason : 'network';
    c.q = c.q || {}; c.q[who] = cleanQ({ ...(q || {}), failed: why });
    c.mediaFail = { who, reason: why, at: Date.now(), agent: c.agent };
    console.warn(`[calls] audio failed on ${who} side (${why}) · ${c.id}`);
    send(c.agentWs, { t: 'ended', id: c.id, reason: 'audio' });
    c.agentWs = null; c.state = 'ringing';
    startVoicemail(c, true);
  }
  function startVoicemail(c, failover) {
    if (c.state !== 'ringing') return;
    c.state = 'vm'; c.vmAt = Date.now(); clearTimeout(c.ringTimer); clearTimeout(c.widenTimer);
    c.vm = { token: crypto.randomBytes(16).toString('hex'), text: '' };
    for (const w of c.rung) send(w, { t: 'gone', id: c.id, reason: 'The caller is leaving a voice message' });
    const first = c.name ? c.name.split(' ')[0] : '';
    const greeting = failover
      ? `Sorry${first ? ' ' + first : ''}, we couldn’t connect the sound on this network. Please leave your name, your phone number or email, and a short message after the tone, and we’ll call you straight back.`
      : `${first ? (c.returning && c.returning.count ? 'Welcome back ' : 'Hi ') + first + ', thank' : 'Thank'} you for calling Maple Journey Technologies. Our team is helping other customers right now. Please leave your name, your phone number or email, and a short message after the tone, and we’ll get back to you within one business day.`;
    c.log.push({ who: 'system', text: 'Went to voicemail' });
    state(c, 'voicemail');
    send(c.ws, { t: 'voicemail', id: c.id, token: c.vm.token, greeting, maxS: VM_MAX_S, ai: assistant.configured() });
  }
  // The caller's browser uploads the recording (16 kHz mono WAV) over HTTPS, then the call ends.
  async function voicemailUpload(req, res, q, readRaw) {
    const reply = (code, o) => { res.writeHead(code, { 'Content-Type': 'application/json', 'Cache-Control': 'no-store' }); res.end(JSON.stringify(o)); };
    const c = calls.get(String(q.id || ''));
    if (!c || c.state !== 'vm' || !c.vm || String(q.k || '') !== c.vm.token) return reply(404, { error: 'This call has ended.' });
    if (c.vm.audio) return reply(409, { error: 'Already received.' });
    let buf; try { buf = await readRaw(req, VM_MAX_BYTES); } catch { return reply(413, { error: 'The message is too long.' }); }
    if (!buf || buf.length < 44 || buf.toString('ascii', 0, 4) !== 'RIFF' || buf.toString('ascii', 8, 12) !== 'WAVE') return reply(400, { error: 'We couldn’t read the recording.' });
    const rate = buf.readUInt32LE(24) || 16000, bytesPerSec = buf.readUInt32LE(28) || rate * 2;
    c.vm.audio = buf; c.vm.seconds = Math.min(VM_MAX_S + 5, Math.round((buf.length - 44) / bytesPerSec));
    if (typeof q.text === 'string' && q.text.trim() && !c.vm.text) c.vm.text = clean(q.text, 6000);
    reply(200, { ok: true });
    end(c, 'voicemail');
  }

  // ---------- AI receptionist ----------
  const say = (c, text, extra = {}) => { c.log.push({ who: 'assistant', text }); c.ai.history.push({ role: 'assistant', content: text }); send(c.ws, { t: 'ai', text, ...extra }); };
  function startAI(c) {
    if (c.state !== 'ringing') return;
    c.state = 'ai'; c.aiAt = Date.now(); for (const w of c.rung) send(w, { t: 'gone', id: c.id, reason: 'The assistant answered' }); state(c, 'assistant');
    send(c.ws, { t: 'ai-mode' });
    const back = c.returning && c.returning.count;
    const hi = c.name
      ? `${back ? 'Welcome back' : 'Hi'} ${c.name.split(' ')[0]}, thanks for calling Maple Journey Technologies. The team can’t pick up right now, so I’m the virtual assistant.${back && c.returning.lastNeed ? ' Is this about ' + c.returning.lastNeed.replace(/[.?!]+$/, '').slice(0, 90) + ', or something new?' : ' How can we help you today?'}`
      : 'Hi, thanks for calling Maple Journey Technologies. The team can’t pick up right now, so I’m the virtual assistant. May I have your name, please?';
    c.ai.step = c.name ? 2 : 1;
    say(c, hi);
  }
  const EMAIL = /[^\s@]+@[^\s@]+\.[a-z]{2,}/i;
  const PHONE = /(\+?\d[\d\s().-]{6,}\d)/;
  function capture(c, text) {
    const f = c.ai.fields;
    const em = text.replace(/\s+at\s+/gi, '@').replace(/\s+dot\s+/gi, '.').match(EMAIL); if (em && !f.email) f.email = em[0].toLowerCase();
    const ph = text.match(PHONE); if (ph && !f.phone && ph[1].replace(/\D/g, '').length >= 7) f.phone = ph[1].trim();
  }
  async function heard(c, text) {
    if (c.busy) return; c.busy = true;
    c.log.push({ who: 'caller', text }); c.ai.history.push({ role: 'user', content: text }); capture(c, text);
    const f = c.ai.fields;
    try {
      if (c.ai.step === 1 && !c.name) { c.name = clean(text.replace(/^(hi|hello|hey)[,!. ]*/i, '').replace(/^(my name is|i am|i'm|this is|it'?s)\s+/i, '').replace(/[.!]+$/, ''), 60); }
      if (assistant.configured()) {
        let reply = await assistant.voiceReply({ history: c.ai.history, callerName: c.name, captured: f, topic: c.topic, past: c.returning });
        const done = /\[END\]\s*$/.test(reply); reply = reply.replace(/\s*\[END\]\s*$/, '');
        say(c, reply, done ? { done: true } : {});
        if (done) setTimeout(() => end(c, 'ai-done'), 8000);
      } else {
        // Scripted receptionist (until the AI key is added): name -> contact -> need -> wrap up.
        if (c.ai.step <= 1) { c.ai.step = 2; say(c, `Thanks${c.name ? ', ' + c.name.split(' ')[0] : ''}. How can we help you today? Tell me a little about what you need.`); }
        else if (c.ai.step === 2) { f.need = text; c.ai.step = 3; say(c, 'Got it, thank you. What’s the best phone number or email for the team to reach you?'); }
        else if (c.ai.step === 3) { c.ai.step = 4; say(c, `Perfect. I’ve passed everything to the team, and someone will get back to you${f.phone || f.email ? '' : ' as soon as possible'} within one business day. Thanks for calling Maple Journey. Goodbye!`, { done: true }); setTimeout(() => end(c, 'ai-done'), 8000); }
        else { f.extra = (f.extra ? f.extra + ' ' : '') + text; say(c, 'Thank you, I’ve added that to your message for the team. Goodbye!', { done: true }); setTimeout(() => end(c, 'ai-done'), 6000); }
      }
    } catch (e) {
      say(c, 'Sorry, I didn’t catch that. Could you say it again, or leave your phone number and the team will call you back?');
    } finally { c.busy = false; }
  }

  // ---------- end of call ----------
  function end(c, why) {
    if (c.state === 'ended') return;
    const was = c.state; c.state = 'ended'; c.endedAt = Date.now();
    clearTimeout(c.ringTimer); clearTimeout(c.maxTimer); clearTimeout(c.widenTimer);
    send(c.ws, { t: 'ended' }); if (c.agentWs) send(c.agentWs, { t: 'ended', id: c.id });
    if (was === 'ringing') { for (const w of c.rung) send(w, { t: 'gone', id: c.id, reason: 'The caller hung up' }); state(c, 'hungup'); }
    if (was === 'vm') { c.vm.token = ''; }
    try { c.ws.close(); } catch {}
    calls.delete(c.id);
    if (was === 'new') return;
    onCallEnded({ ...c, was, why }).catch(e => console.error('[calls] save failed', e.message));
  }

  return { online, busy: () => [...busy()], active: () => calls.size, voicemailUpload, isRinging: cid => { const c = calls.get(cid); return !!c && c.state === 'ringing'; } };
}

module.exports = { attach };

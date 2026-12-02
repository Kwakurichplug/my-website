'use strict';
// Web calls: a website visitor calls from their browser, the call rings in the team portal for
// everyone online (plus a push notification), and whoever answers first gets a live voice line
// (WebRTC, peer to peer). If nobody answers in time, the AI receptionist takes the call: it talks
// with the caller (the caller's browser does speech-to-text and text-to-speech), answers questions
// from the company knowledge and takes their details. Every call is saved as a lead.
//
// Signalling runs over WebSockets on this server:
//   /rt/call    callers (anonymous, rate-limited)
//   /admin/rt   team members (signed-in portal session required)
const { WebSocketServer } = require('ws');
const crypto = require('crypto');

const FIRST_MS = 10e3;         // ring the responsible person (or team) alone this long
const RING_MS = 28e3;          // ring before the AI answers
const RING_MS_NOBODY = 8e3;    // shorter when nobody is online in the portal
const MAX_CALL_MS = 20 * 60e3; // hard stop
const MAX_ACTIVE = 8;          // concurrent calls
const id = () => crypto.randomBytes(8).toString('hex');
const clean = (v, n = 500) => String(v ?? '').replace(/[\u0000-\u001f]+/g, ' ').trim().slice(0, n);

function attach(server, deps) {
  const { userFromReq, sameOrigin, rateLimit, ipOf, onRing, onCallEnded, assistant, firstName, targetsFor, history } = deps;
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
    if (calls.size >= MAX_ACTIVE || !rateLimit('call:' + ip, 6, 60 * 60e3)) { socket.write('HTTP/1.1 429 Too Many Requests\r\n\r\n'); return socket.destroy(); }
    wss.handleUpgrade(req, socket, head, ws => callerConnected(ws, req));
  });

  // ---------- team members ----------
  function agentConnected(ws, user) {
    agents.set(ws, { user });
    for (const c of calls.values()) if (c.state === 'ringing' && c.widened && !busy().has(user.email)) { c.rung.add(ws); send(ws, ringMsg(c)); }
    ws.on('message', raw => {
      let m; try { m = JSON.parse(raw); } catch { return; }
      const c = calls.get(String(m.id || ''));
      if (m.t === 'answer' && c && c.state === 'ringing') {
        c.state = 'live'; c.agentWs = ws; c.agent = user; c.answeredAt = Date.now(); clearTimeout(c.ringTimer);
        send(ws, { t: 'connected', id: c.id, name: c.name });
        send(c.ws, { t: 'answered', agent: firstName(user.name) });
        for (const w of c.rung) if (w !== ws) send(w, { t: 'taken', id: c.id, by: firstName(user.name) });
        // Anyone else this person was being rung for moves on without them.
        for (const o of calls.values()) if (o !== c && o.state === 'ringing' && o.rung.has(ws)) { o.rung.delete(ws); send(ws, { t: 'gone', id: o.id, reason: 'You’re on another call' }); widen(o); }
        c.log.push({ who: 'system', text: `Answered by ${user.name}` });
      } else if (m.t === 'answer' && c) {
        send(ws, { t: 'missed', id: c.id, reason: c.state === 'ai' ? 'The assistant already answered.' : 'Someone else answered.' });
      } else if (m.t === 'signal' && c && c.agentWs === ws) {
        send(c.ws, { t: 'signal', data: m.data });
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
    const c = { id: id(), ws, state: 'new', name: '', page: '', topic: 'other', callerKey: '', started: Date.now(), log: [], rung: new Set(), ai: { history: [], step: 0, fields: {} }, ip: ipOf(req), ua: clean(req.headers['user-agent'], 300) };
    calls.set(c.id, c);
    c.maxTimer = setTimeout(() => end(c, 'time-limit'), MAX_CALL_MS);
    ws.on('message', raw => {
      let m; try { m = JSON.parse(raw); } catch { return; }
      if (m.t === 'start' && c.state === 'new') {
        c.name = clean(m.name, 80); c.page = clean(m.page, 200); c.speech = !!m.speech;
        c.topic = ['project', 'support', 'careers', 'other'].includes(m.topic) ? m.topic : 'other';
        c.callerKey = /^[a-f0-9]{16,40}$/.test(String(m.key || '')) ? String(m.key) : '';
        c.state = 'ringing'; c.ringAt = Date.now();
        send(ws, { t: 'ringing' });
        Promise.resolve(history ? history(c) : null).catch(() => null).then(h => {
          if (h && h.count) { c.returning = h; if (!c.name && h.name) c.name = h.name; }
          if (c.state !== 'ringing') return;
          // 1) the person responsible for this kind of call, if they're online and free
          const first = [...new Set([c.returning && c.returning.owner, ...(targetsFor ? targetsFor(c.topic) : [])].filter(Boolean))].filter(e => free().includes(e));
          if (first.length) { ringTo(c, first); c.widenTimer = setTimeout(() => widen(c), FIRST_MS); } else widen(c);
          onRing(c, first).catch(() => {});
        });
        c.ringTimer = setTimeout(() => startAI(c), online().length ? RING_MS : RING_MS_NOBODY);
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

  // ---------- AI receptionist ----------
  const say = (c, text, extra = {}) => { c.log.push({ who: 'assistant', text }); c.ai.history.push({ role: 'assistant', content: text }); send(c.ws, { t: 'ai', text, ...extra }); };
  function startAI(c) {
    if (c.state !== 'ringing') return;
    c.state = 'ai'; c.aiAt = Date.now(); for (const w of c.rung) send(w, { t: 'gone', id: c.id, reason: 'The assistant answered' });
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
    if (was === 'ringing') for (const w of c.rung) send(w, { t: 'gone', id: c.id, reason: 'The caller hung up' });
    try { c.ws.close(); } catch {}
    calls.delete(c.id);
    if (was === 'new') return;
    onCallEnded({ ...c, was, why }).catch(e => console.error('[calls] save failed', e.message));
  }

  return { online, busy: () => [...busy()], active: () => calls.size };
}

module.exports = { attach };

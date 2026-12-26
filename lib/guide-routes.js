'use strict';
// What happens when somebody opens or taps something on the guide pages. server.js hands over everything under /admin/guide.
const T = require('./team');
const G = require('./guide');
const C = require('./guide-chat');
const sec = require('./security');
const V = require('../views/guide');

const text = v => { const x = Array.isArray(v) ? v[0] : v; return typeof x === 'string' ? x : typeof x === 'number' ? String(x) : ''; };
// Cut to length without leaving half an emoji behind, which the database would refuse.
const str = (v, max = 300) => text(v).replace(/\u0000/g, '').replace(/\r\n?/g, '\n').trim().slice(0, max).toWellFormed();
const zoneOf = req => G.zone(sec.parseCookies(req.headers.cookie).mj_tz || (T.settings().alert_hours || {}).tz || 'Africa/Accra');
const byId = id => T.active().find(u => u.id === id) || null;
const name1 = u => String((u || {}).name || '').split(' ')[0];

// The day a person is in: one still running (also past midnight), or the one that belongs to today's date where they are.
async function where(store, u, z) {
  const today = G.dayIn(z), run = await store.openWorkDay(u.email), st = G.state(run);
  let d = run && st !== 'forgot' ? run : await store.getWorkDay(u.email, today);
  // Finished just after midnight: that day stays in view for a while, so a tap by mistake can be put right.
  if (!d && !run) { const y = await store.getWorkDay(u.email, G.addDays(today, -1)); if (y && y.ended_at && Date.now() - Date.parse(y.ended_at) < 90 * 60e3) d = y; }
  return { today, d: d && G.state(d) === 'forgot' ? null : d, forgot: run && st === 'forgot' ? run : null };
}
async function strip(store, u, z) {
  if (!G.canOpen(u)) return null;
  const { d } = await where(store, u, z), st = G.state(d), r = G.role(u); if (!r) return null;
  const l = (r.day || []).filter(b => !(d && d.parts || {})[b.id]), min = G.hm(G.worked(d));
  return st === 'new' ? { title: 'Start your day with Claude', text: r.purpose || r.title } : st === 'on' ? { title: l[0] ? `Now: ${l[0].name}` : 'All parts done', text: `${min} worked today` } : st === 'break' ? { title: 'You’re on a break', text: `${min} worked today` } : null;
}

async function get({ req, res, p, q, user, store, sendHtml, redirect, nc }) {
  const main = T.isMain(user), z = zoneOf(req), rules = { ...G.rules(), z }, flash = str(q.flash), error = str(q.error);
  if (!G.canOpen(user) || !store) return redirect(res, '/admin');
  if (p === '/admin/guide') {
    const pre = main && q.as ? byId(str(q.as, 40)) : null, person = pre || user, r = G.role(person) || G.EMPTY(person), asks = G.chips(r, await store.listAsks({ kept: true }), T.isMain(person) || C.on());
    if (pre) return sendHtml(req, res, V.page({ user, person, r, d: null, st: 'new', z, live: {}, rules, pre: true, today: G.dayIn(z), days: [], notes: [], first: true, on: C.on(), asks }), 200, nc);
    const { today, d, forgot } = await where(store, user, z), st = G.state(d), cur = d ? d.day : today;
    const [days, back, answered, n] = await Promise.all([store.listWorkDays({ from: G.monday(today), to: G.addDays(today, 1), email: user.email }), store.listWorkDays({ from: G.addDays(cur, -10), to: G.addDays(cur, -1), email: user.email }), main ? [] : store.listAsks({ email: user.email }), store.countWorkDays(user.email)]);
    const prev = back.filter(x => x.started_at).pop(), names = Object.fromEntries((r.day || []).map(b => [b.id, b.name]));
    return sendHtml(req, res, V.page({ user, person, r, d, st, z, live: await G.live(store, user), rules, today, days, first: !n, close: q.close === '1', forgot, flash, error, on: C.on(), asks,
      notes: main ? [] : G.noteFor(user), later: prev && prev.later, moved: prev ? Object.entries(prev.parts).filter(([k, v]) => String(v).startsWith('skip') && names[k]).map(([k]) => names[k]) : [], answers: answered.filter(a => a.answered_at && !a.seen_at).slice(0, 5), waiting: answered.filter(a => !a.answered_at).slice(0, 5) }), 200, nc);
  }
  if (!main) return redirect(res, '/admin/guide');
  const M = require('../views/guide-team');
  if (p === '/admin/guide/team') {
    const today = G.dayIn(z), week = await store.listWorkDays({ from: G.addDays(G.monday(today), -1), to: G.addDays(today, 1) });
    const rows = await Promise.all(G.people().map(async u => { const last = week.filter(x => x.email === u.email).pop(), uz = G.zone((last && last.tz) || z), w = await where(store, u, uz), mon = G.monday(w.today); return { u, r: G.role(u), d: w.d, st: G.state(w.d), z: uz, week: week.filter(x => x.email === u.email && x.day >= mon && G.state(x) !== 'forgot').reduce((n, x) => n + G.worked(x), 0) }; }));
    return sendHtml(req, res, M.team({ user, rows, asks: await store.listAsks({ open: true }), rules, use: await C.spent(store), faqN: G.faq().filter(f => f.s === 'me').length, flash, error }), 200, nc);
  }
  if (p === '/admin/guide/role') { const person = byId(str(q.who, 40)); return person ? sendHtml(req, res, M.role({ user, person, r: G.role(person) || G.EMPTY(person), rules, flash, error }), 200, nc) : redirect(res, '/admin/guide/team'); }
  if (p === '/admin/guide/answers') return sendHtml(req, res, M.answers({ user, faq: G.faq(), kept: await store.listAsks({ kept: true }), flash, error }), 200, nc);
  return redirect(res, '/admin/guide');
}

const rows = (s, n = 12, len = 240) => str(s, 6000).split('\n').map(x => x.replace(/^[-•\s]+/, '').trim().slice(0, len).toWellFormed()).filter(Boolean).slice(0, n);
// Reads the edit form back. A line that didn't change keeps where it came from; a new or changed one is the owner's own.
function readRole(b, old) {
  const keep = (l, t) => { const x = (l || []).find(o => o.t === t); return x ? x.s : ''; }, list = (k, n) => rows(b[k], n).map(t => ({ t, s: keep(old[k], t) }));
  const arr = k => [].concat(b[k] ?? []), was = Object.fromEntries((old.day || []).map(x => [x.id, x])), used = new Set();
  const day = arr('p_name').map((nm, i) => {
    const brk = arr('p_kind')[i] === 'break', name = str(nm, 80).replace(/\s+/g, ' '); if (!name) return null;
    let id = str(arr('p_id')[i], 12).replace(/[^a-z0-9]/gi, ''); if (!id || used.has(id)) { let k = 1; while (used.has('n' + k) || was['n' + k]) k++; id = 'n' + k; } used.add(id);
    const mins = Math.max(0, Math.min(480, Math.round(+arr('p_mins')[i] || 0))); if (brk) return { id, name, mins, kind: 'break' };
    const o = was[id] || {}, n = { id, name, mins, why: str(arr('p_why')[i], 300), steps: rows(arr('p_steps')[i], 8, 300), open: Object.hasOwn(G.PLACES, text(arr('p_open')[i])) ? arr('p_open')[i] : '', quiet: str(arr('p_quiet')[i], 300) };
    for (const k of ['live', 'guide', 'last']) if (o[k]) n[k] = o[k];
    const same = o.name === n.name && o.mins === n.mins && (o.why || '') === n.why && JSON.stringify(o.steps || []) === JSON.stringify(n.steps); n.s = same ? o.s || '' : ''; if (o.check) n.check = o.check;
    return n;
  }).filter(Boolean).slice(0, 24);
  const week = {}; for (const d of [0, 1, 2, 3, 4, 5, 6]) { const o = (old.week || {})[d]; if (!('w' + d in b)) { if (o) week[d] = o; continue; } const t = str(b['w' + d], 200).replace(/\s+/g, ' '); if (t) week[d] = { t, s: o && o.t === t ? o.s : '' }; }
  const grows = str(b.grows, 300), purpose = str(b.purpose, 240), hands = [].concat(b.pass_to ?? []);
  return { title: str(b.title, 120), purpose, owns: list('owns'), decides: list('decides'), good: list('good', 8), week, day, ready: !!old.ready, ...(old.back ? { back: true } : {}),
    passes: [].concat(b.pass_t ?? []).slice(0, 14).map((x, i) => { const t = str(x, 240).replace(/\s+/g, ' '), w = str(hands[i], 40).toLowerCase(), o = (old.passes || []).find(y => y.t === t && y.to === w); return { t, to: w, s: o ? o.s : '' }; }).filter(x => x.t), asks: rows(b.asks, 6, 90),
    grows: { t: grows, s: old.grows && old.grows.t === grows ? old.grows.s : '' } };
}
// A time like 17:30 on a given date, in a given place.
function moment(day, hhmm, z) {
  const m = /^([01]\d|2[0-3]):([0-5]\d)$/.exec(hhmm || ''); if (!m) return null;
  let t = Date.parse(`${day}T${hhmm}:00Z`); for (let i = 0; i < 2; i++) { const p = new Intl.DateTimeFormat('en-CA', { timeZone: z, year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', hourCycle: 'h23' }).format(t).replace(', ', 'T'); t += Date.parse(`${day}T${hhmm}:00Z`) - Date.parse(p + ':00Z'); }
  return t;
}

async function post({ req, res, p, user, store, send, redirect, readBody, notify }) {
  const main = T.isMain(user), json = (c, o) => send(req, res, c, JSON.stringify(o), 'application/json; charset=utf-8', { 'Cache-Control': 'no-store' });
  const to = (where, k, v) => redirect(res, where + (v ? (where.includes('?') ? '&' : '?') + k + '=' + encodeURIComponent(v) : ''), 303);
  if (!store || !G.canOpen(user)) return p.endsWith('/ask') || p.endsWith('/send') ? json(403, { error: 'This page isn’t open for you yet.' }) : redirect(res, '/admin', 303);
  let b; try { b = await readBody(req, 128 * 1024); } catch (e) { return e.status === 413 ? json(413, { error: 'That’s too long.' }) : json(400, { error: 'That didn’t arrive in one piece. Please try again.' }); }
  if (!b || typeof b !== 'object') b = {};
  const z = zoneOf(req), me = '/admin/guide', now = new Date().toISOString(), what = str(b.do, 20), what1 = p.slice('/admin/guide/'.length);

  if (what1 === 'clock') {
    const { today, d, forgot } = await where(store, user, z), st = G.state(d), save = f => store.saveWorkDay(user.email, d ? d.day : today, { tz: z, ...f });
    if (what === 'forgot' || what === 'forgotstart') {
      const day = str(b.day, 10); if (!forgot || forgot.day !== day) return to(me); const from = Date.parse(forgot.started_at); let t = moment(G.dayIn(G.zone(forgot.tz), from), str(b.at, 5), G.zone(forgot.tz));
      if (t && t <= from) t += 864e5; // past midnight
      if (!t || t - G.since(forgot) > 16 * 3600e3 || t > Date.now()) return to(me, 'error', 'That time doesn’t fit. You started at ' + G.clock(forgot.started_at, G.zone(forgot.tz)) + '.');
      const end = new Date(t).toISOString(), breaks = (forgot.breaks || []).filter(x => Date.parse(x.s) < t).map(x => ({ s: x.s, e: x.e && Date.parse(x.e) < t ? x.e : end }));
      await store.saveWorkDay(user.email, day, { ended_at: end, breaks });
      if (what === 'forgotstart' && day !== today) await store.saveWorkDay(user.email, today, { tz: z, state: 'on', started_at: now, ended_at: null, breaks: [], parts: {} });
      return to(me, 'flash', `Saved: ${G.DAYS[G.weekday(day)]} is closed.`);
    }
    if (forgot) return to(me, 'error', 'First, when did you stop last time?');
    if (what === 'start' && ['new', 'off'].includes(st)) { await save({ state: 'on', started_at: now, ended_at: null, breaks: [], parts: {} }); return to(me); }
    if (what === 'off' && st === 'new') { await save({ state: 'off' }); return to(me); }
    if (what === 'on' && st === 'off') { await save({ state: 'on' }); return to(me); }
    if (what === 'break' && st === 'on') { await save({ breaks: [...d.breaks, { s: now }] }); return to(me); }
    if (what === 'back' && st === 'break') {
      const on = G.onBreak(d), long = (Date.now() - Date.parse(on.s)) / 60e3, r = G.role(user) || G.EMPTY(user), left = (r.day || []).filter(x => !d.parts[x.id]), brk = left[0] && G.isBreak(left[0]) ? left[0] : long >= 10 ? left.find(G.isBreak) : null;
      await save({ breaks: d.breaks.map(x => x.e ? x : { ...x, e: now }) }); if (brk) await store.setWorkPart(user.email, d.day, brk.id, 'done@' + now); return to(me);
    }
    if (what === 'finish' && ['on', 'break'].includes(st)) { await save({ ended_at: now, later: str(b.later, 300), breaks: d.breaks.map(x => x.e ? x : { ...x, e: now }) }); const end = ((G.role(user) || {}).day || []).find(x => x.last); if (end && !d.parts[end.id]) await store.setWorkPart(user.email, d.day, end.id, 'done@' + now); return to(me); }
    // Back after Finish: the time in between was a break, or it was work and Finish was a mistake.
    if (['again', 'never'].includes(what) && st === 'done' && Date.now() - Date.parse(d.ended_at) < (what === 'never' ? 3 : 12) * 3600e3) {
      await save({ breaks: what === 'never' ? d.breaks : [...d.breaks, { s: d.ended_at, e: now }], ended_at: null }); const end = ((G.role(user) || {}).day || []).find(x => x.last); if (end) await store.setWorkPart(user.email, d.day, end.id, ''); return to(me);
    }
    return to(me);
  }
  if (what1 === 'part') {
    const { d } = await where(store, user, z), id = str(b.skipbreak || b.id, 12), r = G.role(user) || G.EMPTY(user); if (!d || !['on', 'break'].includes(G.state(d)) || !(r.day || []).some(x => x.id === id && !x.last)) return to(me);
    await store.setWorkPart(user.email, d.day, id, b.skipbreak ? 'skip@' + now : what === 'done' ? 'done@' + now : what === 'skip' ? 'skip@' + now : ''); return to(me + (what === 'undo' ? '#day' : ''));
  }
  if (what1 === 'seen') { await store.seeAsks(user.email, [].concat(b.id || []).map(x => str(x, 24)).slice(0, 20)); return to(me); }
  if (what1 === 'ask') {
    if (!sec.rateLimit('guide:' + user.email, 60, 3600e3)) return json(429, { error: 'That’s a lot of questions this hour. Take a short break and try again.' });
    const q = str(b.q, C.MAX_ASK); if (q.length < 2) return json(400, { error: 'Type your question first.' });
    const kept = await store.listAsks({ kept: true }), hit = G.find(q, kept, main), more = hit.more.map(x => ({ t: x.kind === 'doc' ? x.title : x.q, href: x.doc ? '/admin/library/' + x.doc : '', a: x.kind === 'doc' ? '' : x.a }));
    let why = '';
    if (C.on()) {
      try {
        const { d } = await where(store, user, z), r = G.role(user) || G.EMPTY(user), cur = d && G.state(d) === 'on' ? (r.day || []).find(x => !d.parts[x.id]) : null;
        const a = await C.ask({ store, user, question: q, turns: Array.isArray(b.turns) ? b.turns : [], counts: await G.live(store, user), now: cur && !G.isBreak(cur) ? cur.name : '' });
        return json(200, { from: 'live', text: a.text, go: a.go, hidden: a.hidden });
      } catch (e) { if (e.code === 'REFUSED') return json(200, { from: 'none', text: e.message }); if (!e.code) console.error('[guide] ask', e.message); why = C.known2say(e); }
    }
    const x = hit.best; if (!x) return json(200, { from: 'none', text: 'I don’t have that written down.', more, why });
    // An answer that sends people to the owner makes no sense to the owner.
    const boss = name1(T.owner()), said = x.kind === 'doc' ? G.passage(x.doc, q) || x.a : x.a, yours = main && x.kind === 'guide' && new RegExp('\\b' + boss.replace(/[^\p{L}\p{N}]/gu, '') + '\\b').test(said);
    return json(200, { from: x.kind, sure: hit.sure, q: x.kind === 'doc' ? '' : x.q, text: yours ? `This one is yours to decide. What I tell the others: “${said}”` : said, title: x.kind === 'doc' || x.kind === 'library' ? x.title : '', href: x.doc ? '/admin/library/' + x.doc : '', at: x.at ? V.ago(x.at, z) : '', more, why });
  }
  if (what1 === 'send') { // a question for the owner, on the person's own tap
    if (main) return json(400, { error: 'That’s you.' }); const q = str(b.q, C.MAX_ASK); if (q.length < 4) return json(400, { error: 'Type your question first.' });
    if (!sec.rateLimit('guide-send:' + user.email, 20, 3600e3)) return json(429, { error: 'That’s a lot of questions this hour. Try again later.' });
    await store.addAsk(user.email, q); await notify([T.owner().email], { kind: 'guide', link: '/admin/guide/team#asks', title: `${name1(user)} needs your decision`, body: q.slice(0, 140) });
    return json(200, { ok: true });
  }

  // From here on: the main owner alone.
  if (!main) return to(me);
  const team = '/admin/guide/team', person = b.who ? byId(str(b.who, 40)) : null;
  if (what1 === 'answer') {
    const id = str(b.id, 24), one = await store.getAsk(id), page = '/admin/guide/answers', a = str(b.answer, 1500), topic = str(b.topic, 200).replace(/\s+/g, ' '); if (!one) return to(team);
    if (what === 'unkeep') { await store.rewordAsk(id, { answer: one.answer, topic: one.topic, keep: false }); return to(page, 'flash', 'I won’t use that answer any more.'); }
    if (what === 'edit') { if (!a || !topic) return to(page, 'error', 'It needs a question and an answer.'); await store.rewordAsk(id, { answer: a, topic, keep: true }); return to(page, 'flash', 'Saved.'); }
    if (one.answered_at) return to(team, 'error', 'This one already has an answer.');
    if (what === 'close') { await store.answerAsk(id, { answer: '', by: user.email }); return to(team, 'flash', `Closed. ${name1(T.byEmail(one.email))}’s page says so.`); }
    if (!a) return to(team, 'error', 'Write your answer first.');
    const row = await store.answerAsk(id, { answer: a, topic, by: user.email });
    if (row.email !== user.email) await notify([row.email], { kind: 'guide', link: '/admin/guide#ask', title: `${name1(user)} answered your question`, body: a.slice(0, 140) });
    return to(team, 'flash', `${name1(T.byEmail(row.email))} has your answer.`);
  }
  if (what1 === 'note') { const t = what === 'clear' ? '' : str(b.text, 400); await store.setSetting('guide_notes', { ...(T.settings().guide_notes || {}), all: { text: t, at: now } }); await T.refresh(); return to(team, 'flash', t ? 'Your note is on their pages.' : 'The note is off their pages.'); }
  if (what1 === 'rules') { const days = [].concat(b.days || []).map(Number).filter(d => d >= 0 && d <= 6), hours = Math.round(Math.max(1, Math.min(12, +b.hours || 8)) * 2) / 2; if (!days.length) return to(team, 'error', 'Pick at least one working day.'); await store.setSetting('guide_rules', { days, hours }); await T.refresh(); return to(team, 'flash', 'Saved.'); }
  if (what1 === 'faq') { // one answer at a time, so changing one never approves the others
    const L = '/admin/guide/answers', was = str(b.was, 200), q = str(b.q, 200).replace(/\s+/g, ' '), a = str(b.a, 1500); let faq = G.faq().map(f => ({ q: f.q, a: f.a, s: f.s || '' }));
    if (what === 'keepall') faq = faq.map(f => ({ ...f, s: f.s === 'me' ? '' : f.s })); else if (what === 'cut') faq = faq.filter(f => f.q !== was);
    else { if (!q || !a) return to(L, 'error', 'It needs a question and an answer.'); const i = was ? faq.findIndex(f => f.q === was) : -1; if (i > -1) faq[i] = { q, a, s: '' }; else { const same = faq.findIndex(f => f.q.toLowerCase() === q.toLowerCase()); if (same > -1) faq[same] = { q, a, s: '' }; else if (faq.length >= 100) return to(L, 'error', 'That’s 100 answers. Remove one you no longer need first.'); else faq.push({ q, a, s: '' }); } }
    await store.setSetting('guide_faq', faq.slice(0, 100)); await T.refresh(); return to(L, 'flash', what === 'cut' ? 'Removed.' : 'Saved. I use it from now on.');
  }
  if (what1 === 'role' && person) {
    const all = { ...G.saved(), [person.email]: readRole(b, G.role(person) || G.EMPTY(person)) }; await store.setSetting('guide_people', all); await T.refresh();
    return to('/admin/guide/role?who=' + person.id, 'flash', person.email === user.email || all[person.email].ready ? 'Saved.' : `Saved. Only you can see it until you show it to ${name1(person)}.`);
  }
  if (what1 === 'show' && person) {
    const r = G.role(person); if (!r) return to(team); const mine = person.email === user.email, next = what === 'hide' ? { ...r, ready: false, back: true } : { ...G.settle(r), ready: mine ? true : what === 'show' ? true : !!r.ready }; if (what === 'show') delete next.back;
    if (what === 'show' && !(r.day || []).length) return to('/admin/guide/role?who=' + person.id, 'error', 'Write the day first.');
    await store.setSetting('guide_people', { ...G.saved(), [person.email]: next }); await T.refresh();
    // Their page is gone, so a day that still runs is closed for them.
    if (what === 'hide' && !mine) { const run = await store.openWorkDay(person.email); if (run) await store.saveWorkDay(person.email, run.day, { ended_at: now, breaks: run.breaks.map(x => x.e ? x : { ...x, e: now }) }); }
    return to('/admin/guide/role?who=' + person.id, 'flash', what === 'hide' ? `${name1(person)} can’t see it any more.` : what === 'show' && !mine ? `${name1(person)} can see it now.` : 'Kept.');
  }
  if (what1 === 'live') {
    const L = '/admin/guide/team', set = async f => { await store.setSetting('guide_live', { ...C.live(), ...f }); await T.refresh(); };
    if (what === 'forget' && process.env.GUIDE_API_KEY) { await set({ on: false }); return to(L, 'flash', 'Live answers are off. This key is set on the server, so it has to be deleted there.'); }
    if (what === 'forget') { await set({ on: false }); await store.setSetting('guide_key', ''); await T.refresh(); return to(L, 'flash', 'The key is deleted, and live answers are off.'); }
    if (what === 'off') { await set({ on: false }); return to(L, 'flash', 'Live answers are off.'); }
    if (what === 'cap' || what === 'on') { const c = Math.max(.5, Math.min(20, +b.cap || C.CAP)); if (what === 'on' && (!C.hasKey() || !C.price())) return to(L, 'error', 'Save your key first.'); await set({ cap: c, ...(what === 'on' ? { on: true } : {}) }); return to(L, 'flash', what === 'on' ? `Live answers are on, up to US$${c} a day.` : 'Saved.'); }
    if (what === 'key') {
      const k = String(b.key || '').trim(); if (!/^sk-ant-[A-Za-z0-9_-]{20,}$/.test(k)) return to(L, 'error', 'That doesn’t look like an Anthropic key. It starts with sk-ant-');
      if (!sec.rateLimit('aikey:' + user.email, 10, 3600e3)) return to(L, 'error', 'Too many tries. Wait a bit and try again.');
      const t = await require('./assistant').testKey(k); if (!t.ok) return to(L, 'error', t.error);
      await store.setSetting('guide_key', k); await set({ on: false }); return to(L, 'flash', 'Your key works and is saved. Live answers are still off.');
    }
  }
  return to(team);
}
module.exports = { get, post, strip, zoneOf, where, readRole, moment };

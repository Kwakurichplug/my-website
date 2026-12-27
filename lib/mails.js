'use strict';
// "Maple Journey Mails": everything between the shared mailbox and the portal page. Brings new mail in, decides who may see
// it (lib/mail-sort), keeps conversations together, tells the right people, and sends replies from the shared address.
//
// One rule runs through all of it: a private email is only ever handed to the main owner's sign-in. Every read below goes
// through visible(), so a list, a search, a file or a picture can't show it to anyone else.
const crypto = require('crypto');
const MB = require('./mailbox');
const SORT = require('./mail-sort');
const TX = require('./mail-text');
const SPAM = require('./spam');
const T = require('./team');
const SIG = require('./signature');
const LIBRARY = require('./library');
const pool = require('./smtp-pool');
const { esc } = require('./html');
const { company } = require('../content/site');

const DAY = 864e5, FIRST_DAYS = 90, FIRST_MAX = 600, OLD_DAYS = 14;
const first = n => String(n || '').trim().split(/\s+/)[0];
let store = null, tell = async () => {};
const log = (...a) => console.log('[mails]', ...a), warn = (...a) => console.warn('[mails]', ...a);

// ---------- who ----------
// Everyone with their own portal sign-in, unless the owner chose otherwise on the Mail settings page. The old shared "Admin"
// sign-in is left out because nobody could tell who read or answered.
function people() {
  const s = T.settings().mails_people, main = T.owner();
  const list = T.active().filter(u => (main && u.email === main.email) || (Array.isArray(s) ? s.includes(u.email) : !SIG.isGeneric(u)));
  return list;
}
const canOpen = u => !!u && people().some(p => p.email === u.email);
const isMain = u => T.isMain(u);
const ownerName = () => first((T.owner() || {}).name) || 'the owner';
const visible = (u, m) => !!m && canOpen(u) && (m.audience === 'team' || isMain(u));
const privateFrom = () => { const l = T.settings().mails_private; return Array.isArray(l) ? l : []; };
const libraryPrivate = () => T.settings().mails_library_private === true;

// The team's own addresses. An email passed on from one of them shows who first wrote it.
function ownAddresses() {
  const out = new Map(), main = T.owner(), add = (a, u) => { a = String(a || '').trim().toLowerCase(); if (/^[^\s@]+@[^\s@]+\.[a-z]{2,}$/.test(a) && a !== MB.address() && !out.has(a)) out.set(a, u ? first(u.name) : 'the team'); };
  for (const u of T.active()) if (!SIG.isGeneric(u)) for (const a of [u.email, u.mailbox, u.contact_email]) add(a, u);
  for (const a of [].concat(T.settings().mails_own || [], String(process.env.MAIL_TEST_TO || '').split(/[\s,;]+/))) add(a, main);
  return out;
}
function passedOn(m) {
  const by = ownAddresses().get(m.from.email); if (!by || m.unsure || m.bulk || m.list || m.auto) return m;
  const f = TX.forwarded(m.text, m.subject); if (!f || f.email === MB.address() || f.email === m.from.email) return m;
  return { ...m, from: { name: f.name, email: f.email }, replyTo: '', subject: f.subject || TX.baseSubject(m.subject), text: f.body, fwd: { by, email: m.from.email, date: f.date, note: f.note } };
}

// ---------- the library's readers, so an answer to them goes out in the library's name ----------
let readers = null, readersAt = 0;
async function readerSet(maxAge) {
  if (!LIBRARY.configured()) return new Set();
  if (readers && Date.now() - readersAt < maxAge) return readers;
  try { const l = await LIBRARY.ask('readers'); readers = new Set((l.readers || []).map(r => String(r.email || '').toLowerCase()).filter(Boolean)); readersAt = Date.now(); }
  catch (e) { warn('reader list not available:', e.message); }
  return readers || new Set();
}

// ---------- a small cache of the newest messages, for lists and counts ----------
let cache = null;
const changed = () => { cache = null; };
async function recent() {
  if (cache && Date.now() - cache.at < 15e3) return cache.rows;
  const rows = await store.recentMails({ limit: 1200, owner: true });
  cache = { at: Date.now(), rows };
  return rows;
}

// ---------- bringing one email in ----------
async function place(m) {
  const refs = [m.inReplyTo, ...m.refs.slice().reverse()].filter(Boolean);
  if (refs.length) { const known = await store.mailsByMessageId(refs); for (const r of refs) { const hit = known.find(k => k.message_id === r); if (hit) return { thread: hit.thread_id, parent: hit }; } }
  const base = TX.baseSubject(m.subject).toLowerCase();
  if (base.length > 3 && m.from.email) for (const t of await store.mailThreadsFrom(m.from.email)) {
    if (TX.baseSubject(t.subject).toLowerCase() !== base || Date.parse(m.date) - Date.parse(t.last_at) > 30 * DAY) continue;
    // Two people writing through the same web form are two conversations.
    const list = await store.mailsInThread(t.id), lastIn = list.filter(x => x.dir === 'in').pop();
    if (lastIn && lastIn.reply_to === m.replyTo) return { thread: t.id, parent: list[list.length - 1] };
  }
  return { thread: null, parent: null };
}
// "Re: your project with Maple Journey [MJ-12]" from the person who sent that enquiry belongs to it.
async function leadOf(m) {
  const ref = (/\[(MJ-\d{1,7})\]/i.exec(m.subject) || [])[1]; if (!ref) return null;
  const l = (await store.listLeads({ q: ref.toUpperCase() })).find(x => x.ref === ref.toUpperCase());
  return l && String(l.email).toLowerCase() === m.from.email ? l.id : null;
}
const hideCode = s => s.replace(/\b(?=[A-Z0-9-]*\d)[A-Z0-9][A-Z0-9-]{3,}\b/g, x => /^(19|20)\d\d$/.test(x) ? x : '••••');
function warning(m) {
  const w = [];
  if (m.unsure) w.push('The sender’s address could not be confirmed. Be careful with links, files and requests for money.');
  const n = m.from.name.toLowerCase(), who = T.active().find(u => !SIG.isGeneric(u) && u.name.trim().includes(' ') && n.includes(u.name.trim().toLowerCase()));
  if (who && ![who.email, who.mailbox, who.contact_email].map(x => String(x || '').toLowerCase()).includes(m.from.email)) w.push(`It uses ${first(who.name)}’s name, but it came from an address we don’t have for ${first(who.name)}. Check with them another way before you act on it.`);
  if (String(m.from.email.split('@')[1] || '').includes('maplejourney') && !/@maplejourney\.tech$/.test(m.from.email)) w.push('This address only looks like ours.');
  return w.join(' ');
}

// Two clocks never agree to the second: an answer always sits after the email it answers.
const after = (date, parent) => parent && date <= parent.at && Date.parse(parent.at) - Date.parse(date) < DAY ? new Date(Date.parse(parent.at) + 1).toISOString() : date;
async function take(m, { quiet = false, back = false } = {}) {
  // The mailbox was renumbered: keep what we have and just note the new number.
  if (back) { const same = (m.messageId ? await store.mailsByMessageId([m.messageId]) : (await recent()).filter(x => x.from_email === m.from.email && x.subject === m.subject && Math.abs(Date.parse(x.at) - Date.parse(m.date)) < 2000)).find(x => x.dir === 'in' && x.uidv !== m.uidv); if (same) { await store.updateMails([same.id], { uidv: m.uidv, uid: m.uid, folder: m.folder }); return null; } }
  m = passedOn(m);
  const { thread, parent } = await place(m); m.date = after(m.date, parent);
  const lead = await leadOf(m).catch(() => null);
  const robot = m.auto || m.bulk || m.list || SORT.NOREPLY.test(m.from.email.split('@')[0] + '@');
  const got = SORT.sort({ ...m, to: m.to.concat(m.cc).map(p => p.email) }, {
    ours: MB.address(), readers: await readerSet(quiet ? 3600e3 : robot ? 600e3 : 60e3), customer: !!lead, passedOn: !!m.fwd, libraryPrivate: libraryPrivate(), privateFrom: privateFrom(), parent,
    teamEmails: new Set(T.active().flatMap(u => [u.email, u.mailbox, u.contact_email]).filter(Boolean).map(x => String(x).toLowerCase()))
  });
  const sealed = got.kind === 'code' || got.kind === 'system'; // codes and sign-in links are never copied into the portal
  const top = TX.split(m.text).top;
  // Our own address in a quoted signature must not count against anyone.
  const sp = !parent && !lead && !m.fwd && got.audience === 'team' && got.kind !== 'bounce' ? SPAM.check({ email: m.from.email, name: m.from.name, description: (m.subject + '\n' + top).slice(0, 8000).replace(/\S*@maplejourney\.tech|https?:\/\/(www\.)?maplejourney\.tech\S*/gi, '') }) : { spam: false, reasons: [] };
  const spam = m.spamFlag || (sp.spam && (sp.reasons.some(r => /lookalike|known spam/.test(r)) || sp.reasons.some(r => !/many links|outside link/.test(r))));
  const subject = got.kind === 'code' ? hideCode(m.subject) : m.subject;
  let tid = thread;
  if (!tid) tid = (await store.addMailThread({ subject, who_name: m.from.name, who_email: m.from.email, lead_id: lead, last_at: m.date })).id;
  const row = await store.addMail({
    thread_id: tid, dir: 'in', folder: m.folder, uidv: m.uidv, uid: m.uid, message_id: m.messageId, in_reply_to: m.inReplyTo, refs: m.refs, from_name: m.from.name, from_email: m.from.email, reply_to: m.replyTo, to_list: m.to, cc_list: m.cc,
    subject, body: sealed ? '' : m.text, snippet: sealed ? 'Open it to read it.' : TX.snippet(m.text) || (m.atts.length ? '' : 'No words in this email.'), has_html: !!m.html, atts: sealed ? [] : m.atts,
    audience: got.audience, kind: got.kind, auto: robot, quiet: !!(m.quiet || m.bulk || m.list || got.kind === 'system'), spam, warn: m.fwd ? '' : warning(m), fwd: m.fwd ? { ...m.fwd, note: sealed ? '' : m.fwd.note } : null, at: m.date
  });
  if (!row) return null; // already here
  if (thread) { const t = await store.getMailThread(tid); if (t) await store.updateMailThread(tid, { ...(t.last_at < m.date ? { last_at: m.date } : {}), ...(lead && !t.lead_id ? { lead_id: lead } : {}) }); }
  changed();
  if (!quiet && !row.quiet && !row.spam) await alert(row).catch(e => warn('alert', e.message));
  if (!quiet && !row.quiet && !row.spam && !robot) await require('./bookings').wrote(m.from.email).catch(e => warn('booking', e.message)); // their automatic emails wait for a real answer
  return row;
}
async function alert(m) {
  const who = (m.from_name || m.from_email).slice(0, 60), link = '/admin/mails/' + m.thread_id, tag = 'mail-' + m.thread_id;
  if (m.audience === 'owner') {
    const title = { code: 'Account mail for info@', id: `ID papers from ${who}`, library: `Library mail from ${who}`, unsure: `Check first: email from ${who}` }[m.kind] || `Private email from ${who}`;
    return tell([(T.owner() || {}).email], { kind: 'mail', link, tag, title, body: m.kind === 'code' ? 'Open Maple Journey Mails to read it.' : `${m.subject || 'No subject'} · only you can see it` });
  }
  return tell(people().map(p => p.email), { kind: 'mail', link, tag, title: m.kind === 'bounce' ? 'An email did not arrive' : m.kind === 'library' ? `Library mail from ${who}` : `New email from ${who}`, body: [m.subject || 'No subject', m.snippet].filter(Boolean).join(' · ').slice(0, 180) });
}

// ---------- keeping up with the mailbox ----------
const health = { on: false, ok: false, at: null, badSince: null, why: '', told: false };
const reason = e => e && (e.authenticationFailed || /AUTHENTICATIONFAILED|Invalid credentials|LOGIN failed/i.test(String(e.responseText || e.response || e.message))) ? 'password' : e && e.code === 'NOLOGIN' ? 'missing' : 'connection';
const within = (p, ms) => { let t; return Promise.race([p, new Promise((_, no) => { t = setTimeout(() => no(Object.assign(new Error('the mail server took too long'), { code: 'SLOW' })), ms); })]).finally(() => clearTimeout(t)); };
let stopped = false, line = null, wake = null, timer = null;
const nap = ms => new Promise(r => { const t = setTimeout(done, ms); if (t.unref) t.unref(); function done() { clearTimeout(t); wake = null; r(); } wake = done; });

async function inbox(c) {
  const uidv = String(c.mailbox.uidValidity), s = (await store.getSettings()).mails_sync || null;
  const begin = !s || !s.since || s.since === '9999', back = !!(s && s.uidv) && s.uidv !== uidv;
  let last = !s || back ? 0 : s.last || 0;
  // A mailbox that shrank or has nothing new costs one tiny question.
  const found = begin || back ? await c.search({ since: new Date(Date.now() - FIRST_DAYS * DAY) }, { uid: true }) : await c.search({ uid: `${last + 1}:*` }, { uid: true });
  let uids = (found || []).filter(u => u > last).sort((a, b) => a - b); if (begin || back) uids = uids.slice(-FIRST_MAX);
  const state = { ...(s || {}), uidv, last, ...(begin ? { since: '9999' } : {}) };
  let n = 0;
  for (const uid of uids) {
    if (stopped) return;
    let m = null;
    try { m = await within(MB.read(c, uid), 90e3); }
    catch (e) {
      if (!c.usable || e.code === 'SLOW') throw e;
      warn(`one email could not be read whole (${e.message}); keeping its first lines`);
      m = await within(MB.read(c, uid, { body: false }), 60e3).catch(() => null);
      if (m) m.sealed = true;
    }
    if (m && await take(m, { quiet: begin || (back && Date.parse(m.date) < Date.parse(s.seen || 0) - DAY), back })) n++;
    state.last = uid;
    if (!begin || uid === uids[uids.length - 1] || n % 25 === 0) await store.setSetting('mails_sync', { ...state, seen: new Date().toISOString() });
  }
  if (!uids.length && (begin || back)) state.last = Math.max(0, Number(c.mailbox.uidNext || 1) - 1);
  if (begin) {
    await sent().catch(e => warn('sent folder:', e.message));
    // Old conversations start as handled, so the page opens on what still needs someone.
    const cut = Date.now() - OLD_DAYS * DAY, byT = new Map(); for (const m of await store.recentMails({ limit: 5000, owner: true })) if (!byT.has(m.thread_id)) byT.set(m.thread_id, m);
    for (const [id, m] of byT) if (Date.parse(m.at) < cut) await store.updateMailThread(id, { done_at: new Date().toISOString() });
    const now = await store.getSettings();
    Object.assign(state, now.mails_sync || {}, { uidv, last: state.last, since: new Date().toISOString() });
    // Numbers only: nothing about who wrote or what about ever reaches the log.
    const tally = {}; for (const m of await store.recentMails({ limit: 5000, owner: true })) { const k = `${m.dir === 'out' ? 'sent' : m.audience}${m.kind ? ' ' + m.kind : ''}${m.spam ? ' spam' : ''}`; tally[k] = (tally[k] || 0) + 1; }
    log(`first look at the mailbox: ${n} emails from the last ${FIRST_DAYS} days`, JSON.stringify(tally));
  } else if (n) log(`${n} new`);
  if (begin || back || n) { await store.setSetting('mails_sync', { ...state, seen: new Date().toISOString() }); await T.refresh(); changed(); }
}

// Answers written in another mail app: kept only when they belong to a conversation we already have. Nothing else in the Sent
// folder is looked at, because it can hold the portal's own sign-in links.
let sentAt = 0;
async function sent() {
  sentAt = Date.now();
  const c = MB.client();
  try {
    await within(c.connect(), 40e3);
    const all = await c.list(), box = all.find(f => f.specialUse === '\\Sent') || all.find(f => /(^|[./])sent( items| messages| mail)?$/i.test(f.path)); if (!box) return;
    const o = await c.mailboxOpen(box.path, { readOnly: true }), uidv = String(o.uidValidity), cfg = (await store.getSettings()).mails_sync || {}, s = cfg.sent && cfg.sent.uidv === uidv && cfg.sent.path === box.path ? cfg.sent : null;
    const uids = ((s ? await c.search({ uid: `${s.last + 1}:*` }, { uid: true }) : await c.search({ since: new Date(Date.now() - FIRST_DAYS * DAY) }, { uid: true })) || []).filter(u => !s || u > s.last).sort((a, b) => a - b).slice(-1500);
    let last = s ? s.last : 0;
    if (uids.length) {
      const light = []; for await (const m of c.fetch(uids.join(','), { uid: true, envelope: true, headers: ['in-reply-to', 'references'] }, { uid: true })) light.push({ uid: m.uid, id: (m.envelope || {}).messageId || '', refs: [...new Set(String(m.headers || '').match(/<[^<>\s]{3,250}>/g) || [])] });
      light.sort((a, b) => a.uid - b.uid);
      for (const l of light) {
        last = Math.max(last, l.uid);
        if (!l.refs.length) continue;
        const known = await store.mailsByMessageId(l.refs.concat(l.id || [])), parent = l.refs.slice().reverse().map(r => known.find(k => k.message_id === r)).find(Boolean);
        if (!parent || known.some(k => k.message_id === l.id)) continue;
        const m = await within(MB.read(c, l.uid), 60e3); if (!m || m.from.email !== MB.address()) continue;
        m.date = after(m.date, parent);
        const by = T.active().find(u => !SIG.isGeneric(u) && first(u.name).toLowerCase() === first(m.from.name).toLowerCase());
        await store.addMail({ thread_id: parent.thread_id, dir: 'out', folder: m.folder, uidv: m.uidv, uid: m.uid, message_id: m.messageId, in_reply_to: m.inReplyTo, refs: m.refs, from_name: m.from.name, from_email: m.from.email, to_list: m.to, cc_list: m.cc, subject: m.subject, body: TX.split(m.text).top, snippet: TX.snippet(m.text), atts: m.atts, audience: parent.audience, kind: parent.kind, by_email: by ? by.email : '', by_name: by ? by.name : '', at: m.date });
        const t = await store.getMailThread(parent.thread_id); if (t && t.last_at < m.date) await store.updateMailThread(t.id, { last_at: m.date });
        changed();
      }
    }
    if (!s || last !== s.last) await store.setSetting('mails_sync', { ...((await store.getSettings()).mails_sync || {}), sent: { path: box.path, uidv, last: last || Math.max(0, Number(o.uidNext || 1) - 1) } });
  } finally { c.logout().catch(() => { try { c.close(); } catch {} }); }
}

async function good() {
  if (!health.ok) log('connected, reading only');
  Object.assign(health, { ok: true, at: new Date().toISOString(), badSince: null, why: '' });
  if (health.told) { health.told = false; await tell([(T.owner() || {}).email], { kind: 'mail', link: '/admin/mails', tag: 'mails-health', title: 'info@ mail is coming in again', body: 'Nothing was lost. New emails are in Maple Journey Mails.' }); }
}
async function bad(e) {
  health.ok = false; health.why = reason(e); health.badSince = health.badSince || Date.now();
  warn(`not reading the mailbox (${health.why}): ${String(e.responseText || e.message).slice(0, 140)}`);
  if (!health.told && Date.now() - health.badSince > 10 * 60e3) { health.told = true; await tell([(T.owner() || {}).email], { kind: 'overdue', link: '/admin/mails', tag: 'mails-health', title: 'info@ mail isn’t reaching the portal', body: health.why === 'password' ? 'The mailbox password was refused. If it was changed, it needs changing in Railway too. No mail is lost.' : 'The mail server isn’t answering. The portal keeps trying, and no mail is lost.' }); }
}
async function run() {
  let wait = 5e3;
  while (!stopped) {
    let c = null;
    try {
      c = line = MB.client();
      await within(c.connect(), 45e3);
      await within(c.mailboxOpen('INBOX', { readOnly: true }), 45e3);
      let news = false; c.on('exists', () => { news = true; if (wake) wake(); }); c.on('close', () => { if (wake) wake(); });
      const since = Date.now();
      while (!stopped) {
        if (!c.usable) throw new Error('the line dropped');
        news = false; await inbox(c); await good(); wait = 5e3;
        if (Date.now() - sentAt > 5 * 60e3) await sent().catch(e => warn('sent folder:', e.message));
        if (Date.now() - since > 6 * 3600e3) break; // a fresh line a few times a day
        if (!news) await nap(Number(process.env.MAILS_EVERY || 60) * 1000);
      }
    } catch (e) { if (!stopped) await bad(e).catch(() => {}); }
    finally { if (c) c.logout().catch(() => { try { c.close(); } catch {} }); line = null; }
    if (stopped) return;
    if (!health.ok) { await nap(health.why === 'password' ? Math.max(wait, 60e3) : wait); wait = Math.min(wait * 2, 5 * 60e3); }
  }
}
function start(s, notify) {
  store = s; tell = notify;
  if (health.on || !MB.configured()) { if (!MB.configured()) log('off: no login for', MB.address()); return; }
  health.on = true; health.badSince = Date.now(); // until the first good look
  timer = setTimeout(() => run().catch(e => console.error('[mails] stopped', e)), Number(process.env.MAILS_START || 4) * 1000); timer.unref();
}
function stop() { stopped = true; clearTimeout(timer); if (wake) wake(); if (line) line.logout().catch(() => {}); }

// ---------- what the page shows ----------
const since = () => (T.settings().mails_sync || {}).since || '9999';
function summary(rows, reads, thread) {
  const ins = rows.filter(m => m.dir === 'in'), lastIn = ins.reduce((a, m) => !a || m.at > a.at ? m : a, null), lastOut = rows.filter(m => m.dir === 'out').reduce((a, m) => !a || m.at > a.at ? m : a, null);
  const ask = ins.filter(m => !m.quiet && (!m.auto || m.kind === 'bounce')).reduce((a, m) => !a || m.at > a.at ? m : a, null);
  const newest = rows.reduce((a, m) => !a || m.at > a.at ? m : a, null), oldest = rows.reduce((a, m) => !a || m.at < a.at ? m : a, null);
  // Done by nobody means the first look put it away for being old. A person's email still counts as waiting then; delivery notices and codes don't.
  const seen = (reads || {})[newest.thread_id] || '', from = since(), done = thread && thread.done_at && (thread.done_by || !ask || ['bounce', 'code', 'system'].includes(ask.kind)) ? thread.done_at : null;
  return {
    id: newest.thread_id, newest, who: lastIn || newest, subject: TX.baseSubject(oldest.subject) || 'No subject', count: rows.length,
    answered: lastOut && (!ask || lastOut.at >= ask.at) ? lastOut : null, done: !!done, doneBy: done ? thread.done_by : '',
    needs: !!ask && !(lastOut && lastOut.at >= ask.at) && !(done && done >= ask.created_at) && !ask.spam,
    unread: ins.some(m => m.created_at > from && m.created_at > seen && m.kind !== 'system'), spam: ins.length > 0 && ins.every(m => m.spam), files: rows.reduce((n, m) => n + (m.atts || []).filter(a => !a.inline).length, 0),
    onlyOwner: rows.every(m => m.audience === 'owner'), some: rows.some(m => m.audience === 'owner'), library: rows.some(m => m.kind === 'library'), passed: rows.some(m => m.fwd), kind: (rows.find(m => m.audience === 'owner') || {}).kind || ''
  };
}
// Messages from the website's own forms live with the leads. The ones nobody has answered yet are shown here too, so everyone
// who waits for an answer is in one list. Each person sees the leads they could already open, no more.
async function website(u, find = '') {
  const l = await store.listLeads(find ? { q: find } : { status: 'NEW' });
  return l.filter(x => !x.spam && !(x.status === 'NEW' && SPAM.check(x).spam) && T.canSee(u, x) && (find || !x.first_reply_at)).map(lead => ({ lead, at: lead.created_at, overdue: T.isOverdue(lead) }));
}
const whenOf = x => Date.parse(x.lead ? x.at : x.newest.at);
async function list(u, { filter = 'answer', find = '' } = {}) {
  const rows = (find ? await store.recentMails({ find, owner: isMain(u), limit: 400 }) : await recent()).filter(m => visible(u, m));
  const by = new Map(); for (const m of rows) { if (!by.has(m.thread_id)) by.set(m.thread_id, []); by.get(m.thread_id).push(m); }
  // A search finds single emails; the line in the list still describes the whole conversation.
  if (find) for (const m of await recent()) if (by.has(m.thread_id) && visible(u, m) && !by.get(m.thread_id).some(x => x.id === m.id)) by.get(m.thread_id).push(m);
  const [reads, threads] = await Promise.all([store.mailReads(u.email), store.mailThreadsById([...by.keys()])]), T1 = new Map(threads.map(t => [t.id, t]));
  const all = [...by].map(([id, r]) => summary(r, reads, T1.get(id))).sort((a, b) => a.newest.at < b.newest.at ? 1 : -1);
  const real = all.filter(x => !x.spam && x.kind !== 'system'), pick = { answer: real.filter(x => x.needs), all: real, me: all.filter(x => x.some), spam: all.filter(x => x.spam) };
  const web = await website(u, find).catch(e => { warn('leads:', e.message); return []; }), mix = l => [...l, ...web].sort((a, b) => whenOf(b) - whenOf(a));
  if (find) return { items: mix(all), web, counts: (await list(u)).counts };
  return { items: pick[filter] && filter !== 'answer' ? pick[filter] : mix(pick.answer), web, counts: { web: web.length, answer: pick.answer.length + web.length, all: pick.all.length, me: pick.me.filter(x => x.needs || x.unread).length, spam: pick.spam.length, unread: real.filter(x => x.unread).length } };
}
async function counts(u) { if (!store || !canOpen(u)) return null; try { return (await list(u)).counts; } catch { return null; } }

async function conversation(u, tid) {
  if (!canOpen(u)) return null;
  const [thread, all] = await Promise.all([store.getMailThread(tid), store.mailsInThread(tid)]); if (!thread) return null;
  const msgs = all.filter(m => visible(u, m)); if (!msgs.length) return null; // nothing here for this person: the same answer as a wrong address
  const reads = await store.mailReads(u.email);
  return { thread, msgs, hidden: all.length - msgs.length, sum: summary(msgs, reads, thread) };
}
async function message(u, mid) { const m = await store.getMail(mid); return visible(u, m) ? m : null; }
const seen = (u, c) => store.markMailRead(c.thread.id, u.email, c.msgs.reduce((a, m) => m.created_at > a ? m.created_at : a, ''));

// Who is writing an answer right now.
const typing = new Map();
function writing(u, tid, on = true) { const t = typing.get(tid) || new Map(); if (on) t.set(u.email, { name: first(u.name), at: Date.now() }); else t.delete(u.email); if (t.size) typing.set(tid, t); else typing.delete(tid); if (typing.size > 500) typing.delete(typing.keys().next().value); }
const writers = (u, tid) => [...(typing.get(tid) || new Map())].filter(([e, w]) => e !== u.email && Date.now() - w.at < 25e3).map(([, w]) => w.name);

// ---------- answering ----------
const LIB_FROM = 'Elvynix Library';
const ADDRESS = /^[^\s@<>,;"()]+@[^\s@<>,;"()]+\.[^\s@<>,;"().]{2,}$/;
function answering(c) {
  const ins = c.msgs.filter(m => m.dir === 'in' && !['system', 'bounce'].includes(m.kind) && !(m.kind === 'code' && m.auto));
  const last = ins[ins.length - 1]; if (!last) return null;
  const ours = MB.address(), robot = SORT.NOREPLY.test(last.from_email.split('@')[0] + '@');
  const choices = [...new Set([last.from_email, last.reply_to].filter(a => ADDRESS.test(a || '') && a !== ours))]; if (!choices.length) return null;
  // An address read from a forwarded email is only a claim until its owner has written here, or a director has checked it once.
  const proven = c.msgs.some(m => m.dir === 'out' ? m.to_list.some(p => p.email === last.from_email) : !m.fwd && m.from_email === last.from_email);
  const others = [...new Set([...last.to_list, ...last.cc_list].map(p => p.email).filter(a => ADDRESS.test(a || '') && a !== ours && !choices.includes(a)))].slice(0, 10);
  return { last, choices, to: robot && last.reply_to ? last.reply_to : last.from_email, others, check: !!last.fwd && !proven, as: last.kind === 'library' ? (last.fwd || /\bwe are maple journey\b/i.test(last.body) ? 'company' : 'library') : 'me', names: last.kind === 'library' ? ['library', 'company'] : last.audience === 'owner' ? ['me', 'company'] : ['me'], robot: robot && !last.reply_to };
}
const when = iso => new Date(iso).toLocaleString('en-GB', { day: 'numeric', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit', timeZone: 'UTC' }) + ' UTC';
const senderName = (u, as) => as === 'library' ? LIB_FROM : as === 'company' ? company.short || company.name : `${first(u.name)} at Maple Journey`;
function letter({ user, body, last, as }) {
  const sg = as === 'company' ? { text: `${company.name}\nmaplejourney.tech`, html: `<b>${esc(company.name)}</b><br><a href="https://maplejourney.tech" style="color:#5B6270">maplejourney.tech</a>` } : as === 'library' ? { text: `${LIB_FROM}\nmaplejourney.tech/library`, html: `<b>${LIB_FROM}</b><br><a href="https://maplejourney.tech/library" style="color:#5B6270">maplejourney.tech/library</a>` } : SIG.render(user);
  const old = TX.split(last.body).top.slice(0, 8000), head = `On ${(last.fwd && last.fwd.date) || when(last.at)}, ${last.from_name || last.from_email} wrote:`;
  const css = "font:400 15px/1.6 -apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,Helvetica,Arial,sans-serif;color:#1D1F26";
  const link = s => s.replace(/https?:\/\/[^\s<]+[^\s<.,;:!?)\]]/g, x => `<a href="${x}" style="color:#D62828">${x}</a>`);
  return {
    text: `${body}\n\n${sg.text}${old ? `\n\n${head}\n${old.split('\n').map(l => '> ' + l).join('\n')}` : ''}\n`,
    html: `<!doctype html><html><body style="margin:0;padding:0"><div style="${css}">${body.split(/\n{2,}/).map(p => `<p style="margin:0 0 14px">${link(esc(p)).replace(/\n/g, '<br>')}</p>`).join('')}<div style="margin:20px 0 0">${sg.html}</div>${old ? `<div style="margin:24px 0 0;color:#5B6270;font-size:14px">${esc(head)}<blockquote style="margin:8px 0 0;padding:0 0 0 12px;border-left:3px solid #E6E8EC">${esc(old).replace(/\n/g, '<br>')}</blockquote></div>` : ''}</div></body></html>`
  };
}
const busy = new Set();
// Returns { ok } or { ok:false, error } or { ok:false, newer } when a teammate answered after this page was opened.
async function reply(u, tid, { to, cc = [], body, nonce, seen: saw, docs = [], as, sure = false }) {
  const c = await conversation(u, tid), a = c && answering(c); if (!a) return { ok: false, error: 'This conversation can’t be answered from here.' };
  if (!/^[a-f0-9]{24}$/.test(nonce || '')) return { ok: false, error: 'Please open the conversation again and resend.' };
  const id = `<mj-${nonce}@${MB.address().split('@')[1]}>`;
  if (busy.has(nonce) || (await store.mailsByMessageId([id])).length) return { ok: true, again: true }; // the same press twice
  if (body.replace(/\s/g, '').length < 2) return { ok: false, error: 'The message is empty.' };
  if (!a.choices.includes(to)) return { ok: false, error: 'That address isn’t part of this conversation.' };
  if (a.check && !sure) return { ok: false, error: `Please check that ${to} is right, tick the box, and send again.` };
  const at = c.msgs.findIndex(m => m.id === saw), newer = c.msgs.slice(at + 1).filter(m => m.id !== saw);
  if (at >= 0 && newer.length) return { ok: false, newer: newer[newer.length - 1] };
  busy.add(nonce); let ok = false;
  try {
    const { last } = a, by = a.names.includes(as) ? as : a.as, library = by !== 'me', name = senderName(u, by), L = letter({ user: u, body, last, as: by }), copy = cc.filter(x => a.others.includes(x));
    const subject = /^\s*re\s*:/i.test(last.subject) ? last.subject : 'Re: ' + (last.subject || 'your email');
    // Their own copy never saw the forward, so the answer points at the email they wrote.
    const refs = [...new Set([...last.refs, last.in_reply_to, last.fwd ? '' : last.message_id].filter(Boolean))].slice(-20), answers = last.fwd ? last.in_reply_to || refs[refs.length - 1] : last.message_id, D = library ? [] : require('./docs').pick(docs);
    const r = await pool.sendOnly(MB.address(), name, { to: { name: '', address: to }, cc: copy.map(x => ({ name: '', address: x })), subject, text: L.text, html: L.html, messageId: id, inReplyTo: answers || undefined, references: refs.length ? refs : undefined, attachments: D.length ? require('./docs').attachments(D) : undefined });
    if (!r.sent) return { ok: false, error: r.why === 'refused' ? `The mail server says ${to} can’t receive email. Check the address.` : r.why === 'login' ? 'It wasn’t sent: info@ couldn’t sign in to the mail server.' : r.why === 'missing' ? 'It wasn’t sent: email isn’t set up yet.' : 'It wasn’t sent: the mail server didn’t answer. Your words are still here, so try again in a minute.' };
    ok = true; writing(u, tid, false);
    const now = new Date().toISOString();
    try {
      await store.addMail({ thread_id: tid, dir: 'out', message_id: id, in_reply_to: answers || '', refs, from_name: name, from_email: MB.address(), to_list: [{ name: '', email: to }], cc_list: copy.map(email => ({ name: '', email })), subject, body, snippet: TX.snippet(body), atts: D.map(d => ({ name: d.name, type: 'application/pdf', size: d.kb * 1024, doc: true })), audience: last.audience, kind: last.kind, by_email: u.email, by_name: u.name, at: now });
      await store.updateMailThread(tid, { last_at: now }); await store.markMailRead(tid, u.email, new Date(Date.now() + 1000).toISOString());
    } catch (e) { console.error('[mails] sent, but the copy was not saved:', e.message); changed(); return { ok: true, to, copyLost: true }; }
    changed(); log(`${u.email} answered a conversation`); require('./bookings').replied(to, u).catch(() => {});
    return { ok: true, to };
  } finally { if (!ok) busy.delete(nonce); else setTimeout(() => busy.delete(nonce), 10 * 60e3).unref(); }
}

// ---------- small actions ----------
async function done(u, tid, on) { const c = await conversation(u, tid); if (!c) return false; await store.updateMailThread(tid, { done_at: on ? new Date().toISOString() : null, done_by: on ? first(u.name) : '' }); changed(); return true; }
async function spam(u, tid, on) { const c = await conversation(u, tid); if (!c) return false; await store.updateMails(c.msgs.filter(m => m.dir === 'in').map(m => m.id), { spam: !!on }); changed(); return true; }
// Only the main owner moves mail between "only me" and "everyone".
async function share(u, { tid, mid, on, always }) {
  if (!isMain(u)) return 0;
  const m = mid ? await message(u, mid) : null, c = await conversation(u, tid || (m && m.thread_id)); if (!c) return 0;
  const set = (m ? [m] : c.msgs).filter(x => (x.audience === 'owner') === !!on && !(on && x.kind === 'system')); if (!set.length) return 0;
  if (on) for (const k of new Set(set.map(x => x.kind))) await store.updateMails(set.filter(x => x.kind === k).map(x => x.id), { audience: 'team', kind: k });
  else for (const k of new Set(set.map(x => x.kind))) await store.updateMails(set.filter(x => x.kind === k).map(x => x.id), { audience: 'owner', kind: k && k !== 'bounce' ? k : 'rule' });
  if (!on) await store.dropMailAlerts('/admin/mails/' + c.thread.id, u.email); // its name and first words leave the others' alerts too
  const from = (c.msgs.find(x => x.dir === 'in') || {}).from_email;
  if (!on && always && from) { const cur = T.settings().mails_private; await store.setSetting('mails_private', [...new Set([...(Array.isArray(cur) ? cur : []), from])]); await T.refresh(); }
  changed();
  if (on) await tell(people().map(p => p.email).filter(e => e !== u.email), { kind: 'mail', link: '/admin/mails/' + c.thread.id, tag: 'mail-' + c.thread.id, title: `${first(u.name)} shared an email with you`, body: `From ${c.sum.who.from_name || c.sum.who.from_email}` });
  return set.length;
}
async function settings(u, { who, senders, library, own }) {
  if (!isMain(u)) return false;
  const all = T.active().map(x => x.email); await store.setSetting('mails_people', [...new Set([u.email, ...who.filter(e => all.includes(e))])]);
  await store.setSetting('mails_private', [...new Set(senders.map(s => s.trim().toLowerCase().replace(/^@/, '')).filter(s => /^([^\s@]+@)?[^\s@]+\.[a-z]{2,}$/.test(s)))].slice(0, 300));
  await store.setSetting('mails_own', [...new Set((own || []).map(s => s.trim().toLowerCase()).filter(s => /^[^\s@]+@[^\s@]+\.[a-z]{2,}$/.test(s)))].slice(0, 50));
  await store.setSetting('mails_library_private', !!library); await T.refresh(); return true;
}

const status = () => ({ ...health, address: MB.address(), configured: MB.configured() });
module.exports = { senderName, start, stop, status, canOpen, isMain, people, ownerName, privateFrom, libraryPrivate, ownAddresses, list, counts, conversation, message, seen, writing, writers, answering, reply, done, spam, share, settings, take, live: MB.live, original: MB.original, file: MB.file, FILE_MAX: MB.FILE_MAX, LIB_FROM };

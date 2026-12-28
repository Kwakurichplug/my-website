'use strict';
// The 2027 promotion (/100): what its two forms send, the emails that go back, and what the directors do with it in Mails.
// Two promises on the page are kept here, in code:
//   1. Anyone can delete what they sent, from a link in every email. It's gone from the database at once.
//   2. Nothing stays longer than it's needed (KEEP in lib/store-starts.js).
const C = require('../content/starts'), sec = require('./security'), { esc } = require('./html');
const { KEEP, EACH } = require('./store-starts');
const { company, parent } = require('../content/site');

let store = null, D = null, timer = null, busy = false;
const MIN = 60e3, HOUR = 60 * MIN, DAY = 24 * HOUR;
const PER_TICK = 8, TICK = 30e3;                 // about 16 emails a minute, so the mailbox isn't mistaken for a spammer
const TRIES = [5, 30, 180, 720];                 // minutes before each new try
const now = (d = 0) => new Date(Date.now() + d).toISOString();

// ---------- the forms ----------
const line = (v, n) => String((Array.isArray(v) ? v[0] : v) ?? '').normalize('NFC').replace(/[\p{Cc}\p{Cf}\u2028\u2029]+/gu, ' ').replace(/\s+/g, ' ').trim().slice(0, n);
const text = (v, n) => String((Array.isArray(v) ? v[0] : v) ?? '').normalize('NFC').replace(/\r\n?/g, '\n').replace(/[^\S\n]+/g, ' ').replace(/[\p{Cf}\u0000-\u0009\u000b-\u001f]+/gu, '').replace(/\n{3,}/g, '\n\n').trim().slice(0, n);
const emailOk = v => /^[^\s@<>",;:()]+@[a-z0-9-]+(\.[a-z0-9-]+)*\.[a-z]{2,}$/i.test(v) && !v.includes('..');
const linkOk = v => { try { const u = new URL(v); return /^https?:$/.test(u.protocol) && !u.username && u.hostname.includes('.'); } catch { return false; } };
const TALENTS = C.TALENTS.map(t => t[3]), SO_FAR = Object.fromEntries(C.SO_FAR), LIKES = Object.fromEntries(C.LOOKS.map(l => [l.id, l.name]));

// Gives back a clean row, or what to fix.
function read(b = {}) {
  const e = {}, apply = b.starts_form === 'apply', yes = k => line(b[k], 5) === 'yes';
  const r = { kind: apply ? 'apply' : 'list', name: line(b.name, apply ? 80 : 60), email: line(b.email, 200).toLowerCase(), src: line(b.utm_source, 40).replace(/[^\w .-]/g, '') };
  if (r.name.length < 2) e.name = 'Your name, please.';
  if (!yes('fits')) e.fits = `This one is for people aged ${C.AGES} who live in ${C.COUNTRY}.`;
  if (!emailOk(r.email)) e.email = 'That email doesn’t look right.';
  if (apply) {
    Object.assign(r, { place: line(b.place, 90), talents: [...TALENTS.filter(t => [].concat(b.talent || []).map(String).includes(t)), line(b.work, 60)].filter(Boolean), idea: text(b.idea, 700), so_far: SO_FAR[line(b.sofar, 10)] ? line(b.sofar, 10) : '', likes: LIKES[line(b.likes, 12)] ? line(b.likes, 12) : '', links: [...new Set([].concat(b.link || []).slice(0, 9).map(v => line(v, 400)).filter(Boolean))], phone: line(b.phone, 30) });
    if (r.place.length < 3) e.place = 'Your town, please.';
    if (!r.talents.length) e.talent = 'Tap one, or type your own.';
    if (r.idea.length < 20) e.idea = 'Tell us a little more. Two lines is plenty.';
    if (!r.so_far) e.sofar = 'Please pick one.';
    if (r.links.length > C.POSTS) e.link = `No more than ${C.POSTS} links, please.`; else if (!r.links.every(linkOk)) e.link = 'Start each link with https://, or leave it empty.';
    if (r.phone && !/^\+?[\d ().-]{7,30}$/.test(r.phone)) e.phone = 'Check the number, or leave it empty.';
    if (!yes('terms')) e.terms = 'Please read the terms and tick this.';
  }
  return { r, errors: Object.keys(e).length ? e : null };
}

// The same person twice is one row, and gets no second email: nobody can use the form to fill a stranger's inbox.
async function add(r) {
  const old = await store.sameStart(r); if (old) return { row: old, again: true };
  const row = await store.addStart({ ...r, stage: 'read', queue: 'hello', next_at: now() });
  if (row.kind === 'apply') tell().catch(() => {});
  setTimeout(tick, 200).unref();
  return { row };
}

// ---------- the private link in every email ----------
const mark = r => require('crypto').createHash('sha256').update(r.email).digest('hex').slice(0, 10);
const token = r => sec.sign({ st: r.id, m: mark(r), exp: Date.now() + (KEEP.any + 30) * DAY });
const url = r => `${company.siteUrl}${C.PATH}/me?t=${token(r)}`;
async function byToken(t) { const p = sec.unsign(String(t || '')); if (!p || !p.st) return null; const r = await store.getStart(p.st); return r && mark(r) === p.m ? r : null; }
const remove = r => store.removeStart(r.id);

// ---------- real pictures of their work ----------
// The application is saved first. Then the page gets a pass that can do one thing for half an hour: add pictures to that application.
// So nobody can send us a picture without an application, and somebody who only knows a name and an email can't add to theirs.
const PHOTO_MAX = 900 * 1024, SIDE = 4000;
const pass = r => sec.sign({ sp: r.id, m: mark(r), exp: Date.now() + 30 * MIN });
async function byPass(t) { const p = sec.unsign(String(t || '')); if (!p || !p.sp) return null; const r = await store.getStart(p.sp); return r && mark(r) === p.m ? r : null; }
// A JPEG and nothing else: where it was taken and with which phone is cut out, and so is anything hidden behind the picture.
function picture(buf) {
  let d = require('./jobs').clean(buf); if (!d) return null; const end = d.lastIndexOf(Buffer.from([0xFF, 0xD9])); if (end < 0) return null; d = d.subarray(0, end + 2);
  for (let i = 2; i + 9 < d.length && d[i] === 0xFF;) { const m = d[i + 1]; if (m >= 0xC0 && m <= 0xCF && ![0xC4, 0xC8, 0xCC].includes(m)) { const h = d.readUInt16BE(i + 5), w = d.readUInt16BE(i + 7); return w > 0 && h > 0 && w <= SIDE && h <= SIDE ? d : null; } if (m === 0xDA) return null; i += 2 + d.readUInt16BE(i + 2); }
  return null;
}
const canAdd = r => !!r && r.kind === 'apply' && r.stage === 'read' && C.stage() === 'open';
async function addPhoto(r, buf) {
  if (!canAdd(r)) return { code: 423, message: 'Pictures can’t be added any more.' };
  const d = picture(buf); if (!d) return { code: 422, message: 'That picture can’t be read. Please try another one.' };
  const x = await store.addStartPhoto(r.id, d);
  return x.why ? { code: x.why === 'full' ? 409 : 507, message: x.why === 'full' ? `${EACH} pictures is the most we can take.` : 'We can’t take more pictures right now. Your application is safe.' } : { code: 200, n: x.n };
}

// ---------- the emails ----------
const first = n => String(n || '').trim().split(/\s+/)[0];
const NOT = 'It isn’t a yes yet. There are 100 places, and not everyone is approved.';
function letter(r, what = r.queue) {
  const M = require('./mail'), { p, button, steps } = M.bits, F = C.facts(), me = first(r.name), u = url(r), page = company.siteUrl + C.PATH;
  const small = (t, a) => p(`${t} <a href="${esc(u)}" style="color:#6B7280;text-decoration:underline">${a}</a>.`, 'font-size:14px;color:#6B7280');
  const out = (subject, title, all, o = {}, parts = all.filter(Boolean)) => ({
    subject, text: `Hi ${me},\n\n${parts.map(x => typeof x === 'string' ? x : x.text).filter(Boolean).join('\n\n')}\n\n${company.name}\n${page}`,
    htmlBody: M.layout({ preheader: o.pre || (typeof parts[0] === 'string' ? parts[0] : ''), eyebrow: `${C.NAME} ${C.YEAR}`, title, body: p(`Hi ${esc(me)},`) + parts.map(x => typeof x === 'string' ? p(esc(x)) : x.html).join(''), footerNote: o.foot || `You’re receiving this because this address was left on <a href="${esc(page)}" style="color:#6B7280;text-decoration:underline">${esc(page.replace(/^https?:\/\//, ''))}</a>.<br>© ${C.YEAR} ${esc(parent.name)}. All rights reserved.` })
  });
  const go = (label, href = page) => ({ html: `<div style="margin:4px 0 14px">${button(href, label)}</div>`, text: `${label}: ${href}` });
  const del = (t, a) => ({ html: small(t, a), text: `${t} ${a}: ${u}` });
  const list = l => ({ html: steps(l), text: l.map(([h, t], i) => `${i + 1}. ${h}${t ? ' ' + t : ''}`).join('\n') });

  if (what === 'hello' && r.kind === 'list') return out('You’ll hear it first', `You’re on the list, ${me}`, ['We’ll email you the day applications open.', 'This isn’t a place yet. So go and work on that idea.', go('See the page'), del('Changed your mind, or wasn’t it you?', 'Take me off the list')]);
  if (what === 'hello') return out(`We’ve got your application [${r.ref}]`, `We’ve got it, ${me}`, [NOT, list([['We read it.', 'A person reads every one.'], ['You get an answer.', `Yes, or not this time, in writing${F.answers ? `, by ${F.answers}` : ''}.`], ['Got a yes?', 'Then we get to work, together.']]), 'Nobody can buy a yes. If anyone offers you a place for money, it isn’t us.', del('Changed your mind, or wasn’t it you?', 'Delete this application')]);
  if (what === 'open') return out(`${C.NAME} is open`, 'It’s open. Your turn', ['Applications are open. Three short steps. Your own words beat perfect ones.', `${F.closes ? `It closes on ${F.closes}. ` : ''}${C.PLACES} places, and not everyone is approved.`, go('Apply now', page + '#in'), del(`This is the only email you’ll get from this list. We delete it in ${KEEP.told} days.`, 'Delete it now')]);
  if (what === 'yes') return out(`Yes. You’ve got a place [${r.ref}]`, `It’s a yes, ${me}`, [`You’re one of our ${C.PLACES} for ${C.YEAR}. Your box is ticked.`, 'We put in money to start, a website that’s free for the first year, training, and help to get your store.', 'Maple Journey takes a share of the profit, once your business is earning. You get the full terms in writing before anyone signs.', 'A contract comes first, and we both sign it. Reply to this email with a good day and time to talk.', del('Changed your mind?', 'Give the place back and delete my details')]);
  if (what === 'no') return out(`Your answer from ${C.NAME} [${r.ref}]`, 'Not this time', [`We read your application, and this time it isn’t a yes. There were only ${C.PLACES} places.`, 'It says nothing about your talent. Keep making it. Keep selling it. Ask again when you can.', del(`We delete your application in ${KEEP.no} days.`, 'Delete it now')]);
  return null;
}

// ---------- sending ----------
async function tick(at = Date.now()) {
  if (busy || !store) return; busy = true;
  try {
    for (const r of await store.dueStarts(new Date(at).toISOString(), PER_TICK)) {
      const what = r.queue, m = letter(r), M = require('./mail'); if (!m) { await store.setStart(r.id, { queue: '' }); continue; }
      const res = await M.send({ to: r.email, replyTo: company.email || undefined, ...m }).catch(() => ({ sent: false }));
      const live = await store.getStart(r.id); if (!live || live.queue !== what) continue; // deleted or changed while it was going out
      if (res.sent) await store.setStart(r.id, { queue: '', tries: 0, sent: { ...live.sent, [what]: now(), failed: undefined } });
      else { const next = TRIES[r.tries]; await store.setStart(r.id, next === undefined ? { queue: '', sent: { ...live.sent, failed: what } } : { tries: r.tries + 1, next_at: new Date(at + next * MIN).toISOString() }); }
    }
  } catch (e) { console.error('[starts]', e.message); } finally { busy = false; }
}

// One alert for whatever came in, at most once an hour, never one per person.
let told = 0, later = null;
async function tell() {
  const wait = told + HOUR - Date.now(); if (wait > 0) { if (!later) { later = setTimeout(() => { later = null; tell().catch(() => {}); }, wait); later.unref(); } return; }
  const c = await store.countStarts(); if (!c.read) return; told = Date.now();
  await D.tell(D.people(), { kind: 'starts', tag: 'starts', link: '/admin/mails?f=starts', title: c.read === 1 ? `One ${C.NAME} application to read` : `${c.read} ${C.NAME} applications to read`, body: 'Under Mails, 100 Starts.' });
}

// ---------- what the directors do ----------
async function decide(id, stage, by) {
  const r = await store.getStart(id); if (!r || r.kind !== 'apply') return { ok: false, why: 'gone' };
  if (r.sent.yes || r.sent.no || ['yes', 'no'].includes(r.queue)) return { ok: false, why: 'sent' };
  if (stage === 'yes' && r.stage !== 'yes' && (await store.countStarts()).yes >= C.PLACES) return { ok: false, why: 'full' };
  return { ok: true, row: await store.setStart(id, { stage, decided_at: stage === 'read' ? null : now(), decided_by: stage === 'read' ? '' : by }) };
}
// Sends to everyone at once, in the background: 'open' to the list, or 'answers' to everyone who has a yes or a no.
async function sendAll(what) {
  if (what === 'open' && C.stage() !== 'open') return { ok: false, why: 'notopen' };
  if (!require('./smtp-pool').configured()) return { ok: false, why: 'mail' };
  const n = await store.queueStarts(what === 'open' ? 'open' : 'answers', now()); setTimeout(tick, 200).unref(); return { ok: true, n };
}
const counts = async () => store ? store.countStarts().catch(() => null) : null;
const shown = c => C.live() || !!c && (c.list + c.read + c.yes + c.no > 0);

// deps: { tell(emails, note), people() → emails }
function start(s, deps) { store = s; D = deps; if (timer) return; const prune = () => store.pruneStarts().then(n => n && console.log(`[starts] ${n} old row(s) deleted`)).catch(e => console.error('[starts]', e.message)); timer = setInterval(() => tick(), TICK); timer.unref(); setInterval(prune, 6 * HOUR).unref(); setTimeout(prune, 20e3).unref(); }
module.exports = { start, read, add, token, byToken, remove, pass, byPass, picture, addPhoto, canAdd, PHOTO_MAX, letter, tick, decide, sendAll, counts, shown, SO_FAR, LIKES, store: () => store };

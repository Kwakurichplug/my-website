'use strict';
// The guide page: each director's role, their working day in order, and answers to questions.
// It guides and never acts: nothing here sends, signs, pays or gives anyone new rights.
//
// The words for each role live in the portal's own database (setting "guide_people"), written and changed by the owner.
// A first draft can arrive once through the private variable GUIDE_FIRST (packed JSON, never in this code). Without one,
// a role starts from the duties in the Library. A page shows to its person only after the owner has opened it to them, in the
// portal or through GUIDE_SHOW (first names, when the owner asks for it). What the owner does in the portal afterwards comes first.
const T = require('./team');
const { DOCS, dutyFor } = require('../content/library');

const HOURS = 8, WEEK = [1, 2, 3, 4, 5], FACETS = 24;
const FROM = { library: 'your Library', plan: 'your New Year plan', memo: 'your letters to the team', portal: 'the way the portal works', profile: 'the company profile' };
// The only places a button on this page may lead to.
const PLACES = {
  today: ['/admin', 'Open Today'], leads: ['/admin?q=', 'Open Leads'], everyone: ['/admin?view=all&status=NEW', 'See who is waiting'], mails: ['/admin/mails', 'Open Mails'],
  phone: ['/admin/phone', 'Open Phone'], money: ['/admin/quotes', 'Open Money'], apps: ['/admin/apps', 'Open Our apps'], library: ['/admin/library', 'Open the Library'],
  assistant: ['/admin/assistant', 'Open the Assistant'], alerts: ['/admin/notifications', 'Open Alerts'], team: ['/admin/guide/team', 'Open The team'], visitors: ['/admin/visitors', 'Open Visitors']
};
const OWNER_ONLY = ['everyone', 'visitors'];
const place = (key, u) => { if (!Object.hasOwn(PLACES, String(key)) || (OWNER_ONLY.includes(key) && !T.isOwner(u)) || (key === 'team' && !T.isMain(u))) return null; if (key === 'mails' && !require('./mails').canOpen(u)) return null; if (key === 'apps' && !require('./apps').canOpen(u)) return null; return { href: PLACES[key][0], text: PLACES[key][1] }; };
const guideDoc = slug => DOCS.find(d => d.slug === slug) || null;

// ---------- the words ----------
let first = null;
// The private first draft: { people: { firstname: role }, faq: [] }
function draft() {
  if (first !== null) return first;
  first = { people: {}, faq: [] };
  const v = String(process.env.GUIDE_FIRST || '').trim();
  if (v) try { const o = JSON.parse(v[0] === '{' ? v : require('zlib').gunzipSync(Buffer.from(v, 'base64')).toString('utf8')); if (o && o.people) { first = { people: o.people, faq: Array.isArray(o.faq) ? o.faq : [] }; console.log(`[guide] first texts: ${Object.keys(first.people).length} people, ${first.faq.length} answers, check ${require('crypto').createHash('sha256').update(JSON.stringify(o)).digest('hex').slice(0, 12)}`); } } catch (e) { console.warn('[guide] the first draft could not be read:', e.message); }
  return first;
}
const clone = o => JSON.parse(JSON.stringify(o));
const saved = () => T.settings().guide_people || {};
// Opened from outside the portal: only a page with a day in it, and never one the owner has taken back.
const named = u => String(process.env.GUIDE_SHOW || '').toLowerCase().split(/[\s,;]+/).includes(T.first(u));
const ready = (u, r) => !!r.ready || (!r.back && (r.day || []).length > 0 && named(u));
const lines = (l, s) => (l || []).map(t => ({ t, s }));
function fromLibrary(u) {
  const d = dutyFor(u.name); if (!d) return null;
  return { title: u.title || d.role, purpose: '', owns: lines(d.owns, 'library'), decides: [], passes: [], good: [], grows: { t: '', s: '' }, week: {}, day: d.daily.map((t, i) => ({ id: 'l' + (i + 1), name: t.split(':')[0].slice(0, 80), mins: 0, s: 'library', why: '', steps: t.includes(':') ? [t.split(':').slice(1).join(':').trim()] : [], open: i ? '' : 'today' })) };
}
const EMPTY = u => ({ title: u.title || '', purpose: '', owns: [], decides: [], passes: [], good: [], grows: { t: '', s: '' }, asks: [], week: {}, day: [] });
// A person's role as it stands: what the owner saved, else the first draft, else the Library.
function role(u) {
  if (!u) return null;
  const s = saved()[u.email]; if (s) return { ...clone(EMPTY(u)), ...clone(s), ready: ready(u, s) };
  const d = draft().people[T.first(u)]; if (d) return { ...clone(EMPTY(u)), ...clone(d), ready: ready(u, { day: d.day }) };
  const l = fromLibrary(u); return l ? { ...l, ready: false } : null;
}
const isBreak = b => b.kind === 'break';
const work = r => (r.day || []).filter(b => !isBreak(b)).reduce((n, b) => n + (+b.mins || 0), 0);
const rest = r => (r.day || []).filter(isBreak).reduce((n, b) => n + (+b.mins || 0), 0);
// What nobody but Claude has said so far. The owner settles these before anyone else reads them.
function open(r) {
  const l = [];
  for (const [k, name] of [['owns', 'Looks after'], ['decides', 'Decides'], ['passes', 'Goes to someone else'], ['good', 'A good day']]) for (const x of r[k] || []) if (x.s === 'me') l.push({ part: name, t: x.t });
  if (r.grows && r.grows.s === 'me' && r.grows.t) l.push({ part: 'How it helps us grow', t: r.grows.t });
  for (const [d, x] of Object.entries(r.week || {})) if (x && x.s === 'me') l.push({ part: DAYS[d], t: x.t });
  for (const b of r.day || []) if (b.s === 'me' && !isBreak(b)) l.push({ part: 'The day', t: b.name });
  return l;
}
const checks = r => (r.day || []).filter(b => b.check).map(b => ({ id: b.id, t: b.check, name: b.name }));
const DAYS = { 1: 'Monday', 2: 'Tuesday', 3: 'Wednesday', 4: 'Thursday', 5: 'Friday', 6: 'Saturday', 0: 'Sunday' };
const settle = r => { const o = clone(r); for (const k of ['owns', 'decides', 'passes', 'good']) for (const x of o[k] || []) if (x.s === 'me') x.s = ''; if (o.grows && o.grows.s === 'me') o.grows.s = ''; for (const x of Object.values(o.week || {})) if (x && x.s === 'me') x.s = ''; for (const b of o.day || []) { if (b.s === 'me') b.s = ''; delete b.check; } return o; };

const rules = () => { const g = T.settings().guide_rules || {}; return { hours: +g.hours >= 1 && +g.hours <= 12 ? +g.hours : HOURS, days: Array.isArray(g.days) && g.days.length ? g.days.map(Number) : WEEK }; };
const faq = () => (T.settings().guide_faq || draft().faq || []).filter(x => x && x.q && x.a);
// The main owner once the first texts are there; everyone else once the owner has opened their page to them. Without texts the portal looks as it did before.
const canOpen = u => !!u && (T.isMain(u) ? Object.keys(saved()).length > 0 || Object.keys(draft().people).length > 0 : !!(role(u) || {}).ready);
const people = () => T.active().filter(u => role(u));
// One line in the log after a start, without names: how many pages are open, and what is still only a suggestion on them.
const report = () => { if (Object.keys(draft().people).length) { const l = T.active().filter(canOpen); console.log(`[guide] open to ${l.length} of ${T.active().length} people, ${l.filter(u => !T.isMain(u)).reduce((n, u) => n + open(role(u)).length, 0)} suggestions marked, ${Object.keys(saved()).length} pages changed in the portal`); } };
// The owner's own words for the page: one for everybody, or one for each person. It stays until it's changed or taken off.
function noteFor(u) { const n = T.settings().guide_notes || {}, l = [n.all, n[u.email]].filter(x => x && x.text); return l.sort((a, b) => a.at < b.at ? 1 : -1); }

// ---------- time ----------
const zone = z => { try { new Intl.DateTimeFormat('en', { timeZone: z }); return z; } catch { return 'Africa/Accra'; } };
const dayIn = (z, at = Date.now()) => new Intl.DateTimeFormat('en-CA', { timeZone: z, year: 'numeric', month: '2-digit', day: '2-digit' }).format(at);
const clock = (iso, z) => new Intl.DateTimeFormat('en-US', { timeZone: z, hour: 'numeric', minute: '2-digit' }).format(new Date(iso));
const weekday = d => new Date(d + 'T12:00:00Z').getUTCDay();
const addDays = (d, n) => new Date(Date.parse(d + 'T12:00:00Z') + n * 864e5).toISOString().slice(0, 10);
const monday = d => addDays(d, -((weekday(d) + 6) % 7));
const hm = m => { m = Math.max(0, Math.round(m)); const h = Math.floor(m / 60), r = m % 60; return h ? `${h} h${r ? ` ${r} min` : ''}` : `${r} min`; };
// Minutes worked, breaks taken off.
function worked(d, now = Date.now()) {
  if (!d || !d.started_at) return 0;
  const end = d.ended_at ? Date.parse(d.ended_at) : now, from = Date.parse(d.started_at); let ms = Math.max(0, end - from);
  for (const b of d.breaks || []) { const s = Math.max(from, Date.parse(b.s)), e = Math.min(end, b.e ? Date.parse(b.e) : end); if (e > s) ms -= e - s; }
  return Math.max(0, ms / 60e3);
}
const onBreak = d => !!d && !d.ended_at && (d.breaks || []).find(b => !b.e) || null;
const LONG = 16 * 3600e3; // a day nobody finished stops counting after this, from Start or from the last time they came back
const since = d => Math.max(Date.parse(d.started_at), ...(d.breaks || []).filter(b => b.e).map(b => Date.parse(b.e)));
function state(d, now = Date.now()) {
  if (!d) return 'new'; if (d.state === 'off') return 'off'; if (!d.started_at) return 'new'; if (d.ended_at) return 'done';
  return now - since(d) > LONG ? 'forgot' : onBreak(d) ? 'break' : 'on';
}

// When the part a person is in began: the last thing they ticked, or the start of the day. A break in between moves it on.
function partFrom(d, now = Date.now()) {
  const marks = Object.values(d.parts || {}).map(v => Date.parse(String(v).split('@')[1])).filter(t => t > 0), from = Math.max(Date.parse(d.started_at), ...marks); let gone = 0;
  for (const b of d.breaks || []) { const s = Math.max(from, Date.parse(b.s)), e = b.e ? Date.parse(b.e) : now; if (e > s) gone += e - s; }
  return from + gone;
}

// ---------- what waits, for each part of the day ----------
const who = l => String(l.name || '').trim().split(/\s+/)[0] || 'Someone';
const age = iso => (Date.now() - Date.parse(iso)) / 864e5;
const n1 = (n, one, more) => `${n} ${n === 1 ? one : more}`;
async function live(store, u) {
  const own = T.isOwner(u), out = {}; if (!store) return out;
  const put = (k, n, text, rows = []) => { out[k] = { n, text: n ? text : '', rows: rows.slice(0, 3) }; };
  const row = (l, s) => ({ t: l.name, s, href: '/admin/leads/' + l.id });
  const waited = l => { const d = age(l.created_at); return d >= 2 ? `${Math.round(d)} days` : d * 24 >= 1 ? `${Math.floor(d * 24)} h` : `${Math.max(1, Math.round(d * 1440))} min`; };
  try {
    const mine = await store.listLeads({ assigned: u.email }), also = await require('./today').extras(store, u, mine);
    const wait = mine.filter(l => l.status === 'NEW' && !l.first_reply_at).sort((a, b) => a.created_at < b.created_at ? -1 : 1);
    put('waiting', wait.length, wait.length ? wait.length === 1 ? `${who(wait[0])} is waiting for you, ${waited(wait[0])} now.` : `${wait.length} people are waiting for you. ${who(wait[0])} has waited longest, ${waited(wait[0])}.` : '', wait.map(l => row(l, 'Waiting ' + waited(l))));
    const last = l => l.updated_at || l.created_at, by = s => mine.filter(l => l.status === s), old = (a, b) => last(a) < last(b) ? -1 : 1;
    const fol = by('CONTACTED').filter(l => age(last(l)) >= 3).sort(old); put('follow', fol.length, `${n1(fol.length, 'person', 'people')} heard from us 3 days ago or longer.`, fol.map(l => row(l, `Last contact ${Math.round(age(last(l)))} days ago`)));
    const book = by('CALL_BOOKED'); put('booked', book.length, `${n1(book.length, 'call is', 'calls are')} booked.`, book.map(l => row(l, l.company || 'Call booked')));
    const sent = by('PROPOSAL_SENT').sort(old), due = sent.filter(l => age(last(l)) >= 2); put('sent', due.length, `${n1(due.length, 'proposal has', 'proposals have')} had no answer for 2 days or longer.`, due.map(l => row(l, `Sent ${Math.round(age(last(l)))} days ago`)));
    const won = by('WON').filter(l => age(last(l)) < 90).sort((a, b) => old(b, a)); put('won', won.length, `${n1(won.length, 'project is', 'projects are')} with you.`, won.map(l => row(l, l.company || 'Won')));
    const fresh = won.filter(l => age(last(l)) < 7); put('won_new', fresh.length, `${n1(fresh.length, 'project was', 'projects were')} won in the last 7 days.`, fresh.map(l => row(l, 'Won ' + (age(last(l)) < 1 ? 'today' : `${Math.round(age(last(l)))} days ago`))));
    put('voice', also.voice.length, `${n1(also.voice.length, 'voice message', 'voice messages')} nobody has listened to.`, also.voice.map(v => ({ t: v.name, s: String(v.said || 'Voice message').slice(0, 70), href: '/admin/phone?f=voicemail&vm=' + v.id })));
    put('price', also.price, `${n1(also.price, 'client is', 'clients are')} waiting for a price.`);
    const paid = also.quotes.filter(q => q.kind === 'paid'), late = also.quotes.filter(q => q.kind === 'late');
    put('money', paid.length + late.length, [paid.length ? `${n1(paid.length, 'client says', 'clients say')} they paid` : '', late.length ? `${n1(late.length, 'payment is', 'payments are')} late` : ''].filter(Boolean).join(', ') + '.', [...paid.map(q => ({ t: q.name, s: `Says they paid ${q.sum}`, href: '/admin/quotes/' + q.id })), ...late.map(q => ({ t: q.name, s: `${q.sum} is late`, href: '/admin/quotes/' + q.id }))]);
    put('apps', u.apps || 0, `${n1(u.apps || 0, 'thing is', 'things are')} waiting in our apps.`); put('alerts', u.unread || 0, `${n1(u.unread || 0, 'new alert', 'new alerts')}.`);
    if (own) {
      const stuck = (await store.listLeads({ status: 'NEW' })).filter(l => T.isOverdue(l) && l.assigned_to !== u.email); put('overdue', stuck.length, `${n1(stuck.length, 'person has', 'people have')} waited longer than a working day.`, stuck.map(l => row(l, `With ${who({ name: (T.byEmail(l.assigned_to) || {}).name || 'nobody yet' })}`)));
      const asks = T.isMain(u) ? await store.listAsks({ open: true }) : []; put('asks', asks.length, `${n1(asks.length, 'question needs', 'questions need')} your decision.`, asks.map(a => ({ t: who({ name: (T.byEmail(a.email) || {}).name }), s: a.ask.slice(0, 80), href: '/admin/guide/team#asks' })));
    }
  } catch (e) { console.warn('[guide] live', e.message); }
  return out;
}

// ---------- answers without any outside help ----------
const STOP = new Set('a an and are as at be been but by can could did do does for from get got had has have he her him his how i if in into is it its just me my of on or our she should so some someone somebody something that the their them then there they this to up us was we what when where which who why will with would you your im ive dont does please tell say client customer person people want wants need needs ask asks asking cannot cant come comes coming going go now today right really very week'.split(' '));
const SAME = [['price', 'cost', 'costs', 'much', 'quote', 'pricing', 'charge'], ['discount', 'cheaper', 'reduce', 'less', 'lower', 'bargain'], ['refund', 'money back', 'moneyback', 'return'], ['angry', 'unhappy', 'complain', 'complaint', 'upset', 'annoyed', 'insult'], ['urgent', 'rush', 'asap', 'deadline', 'fast', 'quickly'], ['job', 'applicant', 'apply', 'cv', 'career', 'hire', 'vacancy'], ['leave', 'holiday', 'vacation', 'sick'], ['signin', 'login', 'password', 'sign in', 'log in'], ['notification', 'alert', 'alerts', 'notifications'], ['spam', 'scam', 'fake', 'fraud'], ['won', 'accepted', 'agreed', 'yes'], ['lost', 'refused', 'stopped', 'replying', 'silent', 'no answer'], ['whatsapp', 'phone', 'number'], ['late', 'delay', 'ready', 'finished'], ['nothing', 'bored', 'idle', 'free'], ['busy', 'overwhelmed', 'too much', 'too many'], ['sign', 'contract', 'agreement'], ['profile', 'brochure'], ['mistake', 'wrong', 'error'], ['post', 'posts', 'posting', 'social', 'instagram', 'facebook', 'tiktok'], ['colour', 'colours', 'color', 'logo', 'brand', 'font']];
const key = {}; SAME.forEach((g, i) => g.forEach(w => { key[w] = '~' + i; }));
const stem = w => w.length > 4 ? w.replace(/(ings?|ed|es|s)$/, '') : w;
function words(text) {
  let s = ' ' + String(text || '').toLowerCase().replace(/[’']/g, '').replace(/[^a-z0-9]+/g, ' ') + ' '; const out = [];
  for (const g of SAME) for (const w of g) if (w.includes(' ') && s.includes(` ${w} `)) { out.push(key[w]); s = s.replace(` ${w} `, ' '); }
  for (const w of s.split(' ')) if (w && !STOP.has(w) && w.length > 1) out.push(key[w] || key[stem(w)] || stem(w));
  return [...new Set(out)];
}
// Everything written down that can answer a question: the owner's own answers first, then the guide's, then the Library.
// all: the owner also sees the answers nobody has approved yet.
function shelf(kept = [], all = false) {
  const l = kept.filter(k => k.topic && k.answer).map(k => ({ kind: 'owner', q: k.topic, a: k.answer, at: k.answered_at, by: k.answered_by }));
  for (const f of faq()) if (all || f.s !== 'me') l.push({ kind: 'guide', q: f.q, a: f.a, s: f.s || '' });
  for (const d of DOCS) for (const b of d.blocks) if (b.q) l.push({ kind: 'library', q: b.q, a: b.a, doc: d.slug, title: d.title });
  for (const d of DOCS) { const text = d.blocks.map(b => [b.h, b.p, ...(b.ul || []), ...(b.ol || [])].filter(Boolean).join(' ')).join(' '); if (text.trim()) l.push({ kind: 'doc', q: d.title, a: d.summary, more: text, doc: d.slug, title: d.title }); }
  return l.map(x => ({ ...x, wq: words(x.q), wa: words(x.a + ' ' + (x.more || '')) }));
}
function find(question, kept, every) {
  const all = shelf(kept, every), ask = words(question); if (!ask.length) return { best: null, more: [] };
  const df = {}; for (const x of all) for (const w of new Set([...x.wq, ...x.wa])) df[w] = (df[w] || 0) + 1;
  const idf = w => Math.log(1 + all.length / (df[w] || all.length)), total = ask.reduce((n, w) => n + (df[w] ? idf(w) : Math.log(1 + all.length)), 0) || 1;
  const hit = all.map(x => { const inQ = ask.filter(w => x.wq.includes(w)), inA = ask.filter(w => !x.wq.includes(w) && x.wa.includes(w)); return { x, score: (inQ.reduce((n, w) => n + idf(w), 0) + .35 * inA.reduce((n, w) => n + idf(w), 0)) / total + ({ owner: .08, guide: .04, library: .02, doc: -.12 })[x.kind] * (inQ.length ? 1 : 0), inQ: inQ.length, inA: inA.length }; }).filter(h => h.inQ || (h.x.kind === 'doc' && h.inA >= 2)).sort((a, b) => b.score - a.score);
  const best = hit[0] && hit[0].score >= .42 ? hit[0].x : null, more = hit.slice(best ? 1 : 0).filter(h => h.score >= .25).slice(0, 3).map(h => h.x);
  return { best, more, sure: !!best && hit[0].score >= .6 };
}

// The questions to tap. A button whose answer the owner hasn't kept yet would only say "I don't have that", so it waits until then.
const CHIPS = ['Someone asks how much it costs', 'Someone is unhappy', 'They stopped replying', 'Someone needs it by a certain date'];
function chips(r, kept, all) {
  const own = r.asks || []; if (all) return own.length ? own : CHIPS;
  const known = q => { const f = find(q, kept); return !!f.best && f.sure; }, l = own.filter(known); for (const q of CHIPS) if (l.length < 4 && !l.includes(q) && known(q)) l.push(q); return l;
}

// The lines of a long guide that fit the question best, in the order they stand there.
function passage(slug, question) {
  const d = guideDoc(slug); if (!d) return ''; const ask = words(question);
  const all = d.blocks.flatMap(b => [b.p, b.tip, ...(b.ul || []), ...(b.ol || [])]).filter(Boolean).map((t, i) => { const w = words(t); return { t, i, n: ask.filter(x => w.includes(x)).length }; }), top = Math.max(0, ...all.map(x => x.n));
  return top ? all.filter(x => x.n === top).slice(0, 3).sort((a, b) => a.i - b.i).map(x => x.t).join('\n') : '';
}
// "Director, Operations Manager" is how papers say it; on the page the work itself comes first.
const short = t => { const s = String(t || '').replace(/^director,\s+/i, ''); return s ? s[0].toUpperCase() + s.slice(1) : ''; };

module.exports = { since, partFrom, passage, short, HOURS, FACETS, FROM, PLACES, place, guideDoc, DAYS, draft, role, open, checks, settle, work, rest, isBreak, rules, faq, canOpen, people, report, noteFor, zone, dayIn, clock, weekday, addDays, monday, hm, worked, onBreak, state, live, find, chips, words, EMPTY, clone, saved };

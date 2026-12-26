'use strict';
// Jobs: one piece of work with its papers, payments, receipts and what comes in later, done by one director, seen by all of them,
// and followed up by one person who may have no other way into the portal (role "helper" in lib/team.js).
//
// Rules this file keeps:
//  - It writes down what people did. It never moves money and never marks a payment as sent by itself.
//  - A payment opens only when every step before it is settled.
//  - No ID numbers and no account numbers: long numbers are refused, and a step can refuse photos.
//  - Photos of papers are for the directors. Amounts, receipts and their photos are for the directors and, only if the
//    main owner says so on that job, for the person who follows up.
//  - Nothing here is read by the assistant or by the guide page.
//
// Names, amounts and shares are typed in by a director and live in the database. The wording of a longer kind of job comes in
// through the private variable JOB_PATTERNS (packed JSON, never in this code); without it there is only the simple list.
const T = require('./team');
const SIG = require('./signature');

const ZONE = 'Africa/Accra', DAY = 864e5;
const today = (at = Date.now()) => new Intl.DateTimeFormat('en-CA', { timeZone: ZONE, year: 'numeric', month: '2-digit', day: '2-digit' }).format(at);
const isDay = d => /^20\d\d-\d\d-\d\d$/.test(String(d)) && !Number.isNaN(Date.parse(d + 'T12:00:00Z')) && new Date(d + 'T12:00:00Z').toISOString().slice(0, 10) === d;
const addDays = (d, n) => new Date(Date.parse(d + 'T12:00:00Z') + n * DAY).toISOString().slice(0, 10);
// Dates counted in months can be moved by a number of days (terms.shift). Two months after December 31 is the last day of February, not some day in March.
const addMonths = (d, n) => { const [y, m, x] = d.split('-').map(Number), last = new Date(Date.UTC(y, m - 1 + n + 1, 0)).getUTCDate(); return new Date(Date.UTC(y, m - 1 + n, Math.min(x, last), 12)).toISOString().slice(0, 10); };
const weekday = d => new Date(d + 'T12:00:00Z').getUTCDay();
const nextFriday = d => addDays(d, (5 - weekday(d) + 7) % 7 || 7); // the first Friday after that day
const round = n => Math.round((+n || 0) * 100) / 100;
const sum = l => round(l.reduce((n, x) => n + (+x || 0), 0));
const first = u => String((u || {}).name || '').trim().split(/\s+/)[0];

// ---------- who ----------
// Everyone with a sign-in of their own. The old shared "Admin" sign-in is left out, because nobody could tell who looked.
const people = () => T.active().filter(u => !SIG.isGeneric(u));
const isDirector = u => !!u && people().some(p => p.email === u.email);
const canOpen = u => isDirector(u) || T.isHelper(u);
const sees = (u, j) => !!u && !!j && (isDirector(u) || (j.follower === u.email && u.active !== false));
const money = (u, j) => isDirector(u) || (sees(u, j) && !!j.follower_money);
const papers = u => isDirector(u);
const works = (u, j) => isDirector(u) && j.state === 'on' && (j.doer === u.email || T.isMain(u));
const followers = () => T.all().filter(u => u.active && !SIG.isGeneric(u));

// ---------- kinds of job ----------
let kinds = null;
const LIST = { id: 'list', name: 'A simple list', line: 'Your own steps, one after the other.', fields: ['steps'], steps: [] };
function patterns() {
  if (kinds) return kinds;
  kinds = [];
  const v = String(process.env.JOB_PATTERNS || '').trim();
  if (v) try {
    const o = JSON.parse(v[0] === '{' ? v : require('zlib').gunzipSync(Buffer.from(v, 'base64')).toString('utf8'));
    kinds = (o.patterns || []).filter(p => p && p.id && p.name && Array.isArray(p.steps));
    console.log(`[jobs] ${kinds.length} kinds of job, check ${require('crypto').createHash('sha256').update(JSON.stringify(o)).digest('hex').slice(0, 12)}`);
  } catch (e) { console.warn('[jobs] the kinds of job could not be read:', e.message); }
  return (kinds = [...kinds, LIST]);
}
const pattern = id => patterns().find(p => p.id === id) || null;
const say = (t, j) => String(t || '').replace(/\{name\}/g, j.who || 'them').replace(/\{doer\}/g, first(T.byEmail(j.doer)) || 'you').replace(/\{owner\}/g, first(T.owner()) || 'the owner');

// ---------- the shares ----------
// What one week's sales bring: a share of what our own clients really paid, and for a partner's clients two shares of the full
// price before any discount, ours and the partner's. Nothing here ever comes off a loan.
function shares(terms, own = [], partner = []) {
  const paid = sum(own), full = sum(partner), part = (n, p) => round(n * (+p || 0) / 100);
  const ours = round(part(paid, terms.own) + part(full, terms.ours)), theirs = part(full, terms.partner);
  return { n: own.length + partner.length, paid, full, ours, theirs, due: round(ours + theirs) };
}
// Three Fridays after the free time, in round numbers, the last one taking what is left.
function plan(total, start) {
  const step = Math.ceil(total / 3 / 100) * 100, out = []; let d = start, left = total;
  for (let i = 0; i < 3; i++) { d = nextFriday(d); const a = i === 2 ? left : Math.min(step, left); left = round(left - a); out.push({ day: d, amount: a, so: round(total - left) }); }
  return out;
}

// ---------- a job as it stands ----------
const dayOf = (j, r) => { if (!r) return ''; const from = r.from === 'sign' ? j.sign_day : j.open_day; return isDay(from) ? addDays(r.months ? addMonths(from, r.months) : from, (r.days || 0) + (r.months ? +j.terms.shift || 0 : 0)) : ''; };
// Signed means signed by everyone the start hangs on, and it counts from the last of those days. A witness doesn't move it.
const signedOn = steps => { const l = steps.filter(s => (s.spec.ask || {}).sets === 'sign').map(s => s.state === 'done' ? s.note : ''); return l.length && l.every(isDay) ? l.sort().pop() : ''; };
const settled = s => s.state === 'done' || s.state === 'skip';
const amountOf = (j, spec) => spec.amount === 'all' ? round((+j.terms.a || 0) + (+j.terms.b || 0)) : round(j.terms[spec.amount]);

function look(j, now = today()) {
  const by = Object.fromEntries(j.steps.map(s => [s.key, s])), money = {};
  const steps = j.steps.map(s => {
    const p = s.spec, needs = (p.needs || []).flatMap(n => n.startsWith('part:') ? j.steps.filter(x => x.spec.part === n.slice(5)).map(x => x.key) : [n]).filter(k => by[k] && k !== s.key);
    const lines = j.lines.filter(l => l.step === s.key), photos = j.photos.filter(x => x.step === s.key && x.line_id !== '?');
    const o = { key: s.key, part: p.part || '', kind: p.kind || 'tick', name: say(p.name, j), how: say(p.how, j), spec: p, state: s.state, note: s.note, done_at: s.done_at, done_by: s.done_by, lines, photos, due: s.due || dayOf(j, p.due), moved: !!s.due, wait: needs.filter(k => !settled(by[k])).map(k => say(by[k].spec.name, j)), late: false };
    if (o.kind === 'pay') { o.amount = amountOf(j, p); o.sent = sum(lines.map(l => l.amount)); }
    if (o.kind === 'receipts') { const pay = by[p.of], out = j.lines.filter(l => pay && l.step === pay.key); o.target = out.length ? sum(out.map(l => l.amount)) : pay ? amountOf(j, pay.spec) : 0; o.got = sum(lines.map(l => l.amount)); o.short = round(Math.max(0, o.target - o.got)); }
    if (o.kind === 'week') {
      o.weeks = [];
      if (isDay(j.sign_day)) for (let d = nextFriday(j.sign_day), n = 0; n < 160; d = addDays(d, 7), n++) {
        const l = lines.find(x => x.day === d); if (d > now && !l && o.weeks.some(w => w.day > now)) break;
        o.weeks.push({ day: d, line: l || null, is: l ? (l.what.none ? 'none' : l.amount + .005 < l.what.due ? 'short' : 'paid') : d < now ? 'late' : d === now ? 'today' : 'next' });
        if (d > now) break;
      }
      o.open = o.weeks.find(w => !w.line) || null; o.late = o.weeks.some(w => w.is === 'late'); o.wait = isDay(j.sign_day) ? [] : o.wait.length ? o.wait : ['The day you both signed'];
      if (o.open) o.due = o.open.day;
    }
    if (o.kind === 'back') {
      // What was left over from the payments comes off the loan, so the three Fridays are worked out from the rest.
      o.over = sum(lines.filter(l => l.what.over).map(l => l.amount)); o.target = round(amountOf(j, p) - o.over); o.got = sum(lines.filter(l => !l.what.over).map(l => l.amount)); o.left = round(Math.max(0, o.target - o.got)); o.start = dayOf(j, p.starts);
      o.plan = o.start ? plan(o.target, o.start) : []; o.by = dayOf(j, p.due); o.goal = o.plan.find(x => x.so > o.got + .005) || null; if (o.goal) o.due = o.goal.day;
      if (!settled(s) && o.start && now < o.start) o.sleeps = o.start;
    }
    const open = !settled(s);
    o.locked = open && s.state === 'open' && o.wait.length > 0;
    o.late = open && !o.locked && !o.sleeps && (o.late || (!!o.due && o.due < now));
    return o;
  });
  const count = steps.filter(s => s.kind !== 'week'), kindSum = k => sum(j.lines.filter(l => l.kind === k).map(l => l.amount)), week = j.lines.filter(l => l.kind === 'week');
  // What to do next: the longest late, then whatever comes first. A Friday counts from the day itself.
  const ready = steps.map((s, i) => ({ s, i })).filter(({ s }) => !settled(s) && !s.locked && !s.sleeps && !(s.kind === 'week' && s.due > now));
  ready.sort((a, b) => (a.s.due || '9') === (b.s.due || '9') ? a.i - b.i : (a.s.due || '9') < (b.s.due || '9') ? -1 : 1);
  return { ...j, steps, done: count.filter(settled).length, all: count.length, next: j.state === 'on' && ready.length ? ready[0].s : null, late: j.state === 'on' ? steps.filter(s => s.late) : [], now,
    sums: { plan: sum(steps.filter(s => s.kind === 'pay').map(s => s.amount)), out: kindSum('out'), receipts: kindSum('receipt'), back: sum(j.lines.filter(l => l.kind === 'back' && !l.what.over).map(l => l.amount)), came: kindSum('week'), ours: sum(week.map(l => Math.max(0, l.amount - (+l.what.theirs || 0)))), theirs: sum(week.map(l => Math.min(l.amount, +l.what.theirs || 0))) } };
}

// ---------- changing it ----------
class Say extends Error {} // a sentence for the person, not for the log
const no = t => { throw new Say(t); };
const LONG = /\d(?:[\s.\-]?\d){8,}/;
const words = (v, max, what = 'This') => { const t = String(v ?? '').replace(/\s+/g, ' ').trim().slice(0, max); if (LONG.test(t)) no(`${what} holds a long number. Please leave out phone, account and ID numbers.`); return t; };
const cash = v => { const t = String(v ?? '').replace(/[\s,]/g, ''); if (!/^\d{1,9}(\.\d{1,2})?$/.test(t)) return 0; return round(t); };
const someDay = (v, what, { future = false } = {}) => { const d = String(v || ''); if (!isDay(d)) no(`Please put in ${what}.`); if (!future && d > addDays(today(), 1)) no('That day hasn’t come yet.'); return d; };
const list = v => [].concat(v ?? []);
const HOW = ['Mobile money', 'Bank', 'Cash'];

let store = null, tell = async () => {};
const log = (j, u, what, step = '', text = '') => store.addJobLog({ job_id: j.id, step, what, text, by_email: u ? u.email : '' });
const main = () => (T.owner() || {}).email;
const alert = (j, to, title, body) => { const l = [...new Set(to)].filter(Boolean); return l.length ? tell(l, { kind: 'job', link: '/admin/jobs/' + j.id, tag: 'job-' + j.id, title, body }) : null; };
const directors = () => people().map(u => u.email);

async function create(u, b) {
  if (!isDirector(u)) no('Only a director can start a job.');
  const p = pattern(String(b.kind || '')); if (!p) no('Please choose a kind of job.');
  const f = new Set(p.fields || []), title = words(b.title, 80, 'The name'), j = { title, who: f.has('who') ? words(b.who, 60, 'The name') : '', currency: require('./quotes').CURRENCIES.includes(b.currency) ? b.currency : 'GHS', terms: {}, created_by: u.email };
  if (title.length < 2) no('Please give the job a name.'); if (f.has('who') && !j.who) no('Please write who it’s for.');
  const doer = people().find(x => x.email === String(b.doer || '')); if (!doer) no('Please choose who does it.'); j.doer = doer.email;
  j.follower = follower(b.follower, j.doer); j.follower_money = !!j.follower && b.follower_money === '1' && T.isMain(u);
  for (const k of ['a', 'b']) if (f.has(k)) { j.terms[k] = cash(b[k]); if (!j.terms[k]) no(`Please put in the ${k === 'a' ? 'first' : 'second'} amount.`); }
  for (const k of ['own', 'partner', 'ours']) if (f.has(k)) { const n = Number(String(b[k] ?? '').replace('%', '').trim() || NaN); if (!(n >= 0 && n <= 100)) no('Each share is a number from 0 to 100.'); j.terms[k] = n; }
  if (f.has('open')) j.open_day = someDay(b.open, 'the day it should open', { future: true });
  let steps = p.steps.map(s => ({ key: s.key, spec: s }));
  if (p.id === 'list') { const l = String(b.steps || '').split('\n').map(x => words(x, 120, 'A step')).filter(Boolean).slice(0, 40); if (!l.length) no('Please write at least one step.'); steps = l.map((name, i) => ({ key: 's' + (i + 1), spec: { key: 's' + (i + 1), kind: 'tick', name, photo: 'may', skip: 'Not needed' } })); }
  const made = await store.createJob(j, steps); await log(made, u, 'made');
  if (j.doer !== u.email) await alert(made, [j.doer], `You have a new job: ${title}`, 'Open it to see the first step.');
  await alert(made, directors().filter(e => e !== j.doer && e !== u.email), `A new job: ${title}`, `${first(doer)} does it. You can see every step.`);
  if (j.follower && !directors().includes(j.follower)) await alert(made, [j.follower], `You follow up on ${title}`, `You see each step, and you can remind ${first(doer)}.`);
  return made;
}
function follower(v, doer) { v = String(v || '').toLowerCase(); if (!v) return ''; const f = followers().find(x => x.email === v); if (!f) no('Please choose who follows up.'); if (f.email === doer) no('The person who follows up has to be somebody else.'); return f.email; }

async function edit(u, j, b) {
  if (!T.isMain(u)) no('Only the owner changes who is on a job.');
  const f = { title: words(b.title, 80, 'The name') || j.title, follower: j.follower, follower_money: false }, doer = people().find(x => x.email === String(b.doer || j.doer)); if (!doer) no('Please choose who does it.');
  f.doer = doer.email; f.follower = follower(b.follower, f.doer); f.follower_money = !!f.follower && b.follower_money === '1';
  if (b.open) { const d = someDay(b.open, 'the opening day', { future: true }); if (d !== j.open_day) f.open_day = d; }
  await store.setJob(j.id, f); await log(j, u, 'edit');
  if (f.doer !== j.doer) await alert(j, [f.doer], `You have a new job: ${f.title}`, 'Open it to see the next step.');
  if (f.follower && f.follower !== j.follower && f.follower !== u.email) await alert(j, [f.follower], `You follow up on ${f.title}`, `You see each step, and you can remind ${first(doer)}.`);
  return 'Saved.';
}

// Everything somebody can tap on a job. Gives back the sentence to show.
async function act(u, raw, b) {
  if (!sees(u, raw)) return null;
  const j = look(raw), what = String(b.do || ''), s = j.steps.find(x => x.key === String(b.step || '')), doer = T.byEmail(j.doer), d = first(doer);
  if (what === 'note') {
    const t = words(b.text, 500, 'Your note'); if (!t) no('Please write something first.');
    await log(j, u, 'note', '', t); await alert(j, [j.doer, j.follower, main()].filter(e => e && e !== u.email), `${first(u)} wrote on ${j.title}`, 'Open the job to read it.'); return 'Everyone on this job can read it now.';
  }
  if (what === 'nudge') {
    if (j.doer === u.email) no('This job is yours.'); if (j.state !== 'on') no('This job is finished.');
    if (j.nudged_at && Date.now() - Date.parse(j.nudged_at) < 2 * 36e5) no(`${d} got a reminder less than two hours ago. A call may work better now.`);
    const on = s && !settled(s) ? s : j.next; await store.setJob(j.id, { nudged_at: new Date().toISOString() }); await log(j, u, 'nudge', on ? on.key : '');
    await alert(j, [j.doer], `${first(u)} asks about ${j.title}`, on ? on.name : 'Open the job to answer.'); return `I’ve sent ${d} an alert.`;
  }
  if (!works(u, j)) { if (what === 'again' && T.isMain(u) && j.state !== 'on') { await store.setJob(j.id, { state: 'on' }); await log(j, u, 'again'); return 'The job is open again.'; } no(j.state !== 'on' ? 'This job is finished. Open it again first.' : `Only ${d} and ${first(T.owner())} can change this.`); }
  if (what === 'finish') { await store.setJob(j.id, { state: 'done' }); await log(j, u, 'finish'); await alert(j, directors().filter(e => e !== u.email), `${j.title} is finished`, `${first(u)} closed the job.`); return 'The job is finished. It stays under Finished.'; }
  if (what === 'drop') {
    const l = j.lines.find(x => x.id === String(b.line || '')), at = l && j.steps.find(x => x.key === l.step); if (!l) no('That’s gone already.');
    if (at && settled(at) && at.kind !== 'week') no('That step is finished. Open it again first.');
    if (l.kind === 'out') { if (used(j, at)) no('A later step is done already, so this one stays.'); await store.setStep(j.id, at.key, { state: 'open' }); }
    await store.dropLine(j.id, l.id); await log(j, u, 'drop', l.step, l.kind === 'receipt' ? `receipt ${l.no}` : l.day); return 'Taken out, together with its photo.';
  }
  if (what === 'unphoto') {
    const p = j.photos.find(x => x.id === String(b.photo || '')); if (!p) no('That photo is gone already.');
    const at = j.steps.find(x => x.key === p.step); await store.dropPhoto(j.id, p.id); await log(j, u, 'unphoto', p.step);
    if (at && at.kind === 'pay' && at.state === 'done' && !j.photos.some(x => x.step === at.key && x.id !== p.id)) await store.setStep(j.id, at.key, { state: 'sent', done_at: null, done_by: '' });
    return 'The photo is deleted.';
  }
  if (!s) no('That step isn’t here any more.');
  const stamp = { done_at: new Date().toISOString(), done_by: u.email }, open = () => { if (settled(s)) no('That’s done already.'); if (s.locked) no(`First: ${s.wait[0]}.`); };
  const finish = async (f = {}, was = '') => { if (!await store.setStep(j.id, s.key, { state: 'done', ...stamp, ...f }, was)) no('Somebody changed that just now. Here is how it stands.'); };
  const partDone = async () => { if (s.part && !j.steps.some(x => x.part === s.part && x.key !== s.key && !settled(x)) && j.steps.some(x => (x.spec.needs || []).includes('part:' + s.part))) await alert(j, directors().filter(e => e !== u.email), `${j.title}: ${s.part.toLowerCase()} done`, 'The next part is open now.'); };
  if (what === 'due') { if (settled(s) || ['week', 'back'].includes(s.kind)) no('This day comes from the plan.'); const day = someDay(b.day, 'the new day', { future: true }); await store.setStep(j.id, s.key, { due: day }); await log(j, u, 'due', s.key, day); return 'Moved to the new day.'; }
  if (what === 'tick' && s.kind === 'tick') {
    open(); const ask = s.spec.ask, f = {};
    if (ask && ask.kind === 'pick') { const v = String(b.pick || ''); if (!ask.of.includes(v)) no(`Please choose: ${ask.label.toLowerCase()}.`); f.note = v; }
    if (ask && ask.kind === 'day') { f.note = someDay(b.day, ask.label.toLowerCase()); }
    await finish(f, 'open'); if (ask && ask.sets === 'open') await store.setJob(j.id, { open_day: f.note });
    if (ask && ask.sets === 'sign') { const now = await store.getJob(j.id); await store.setJob(j.id, { sign_day: signedOn(now.steps) }); } await log(j, u, 'tick', s.key);
    await partDone();
    return 'Done.';
  }
  if (what === 'skip') { if (!s.spec.skip) no('This step can’t be left out.'); open(); if (!await store.setStep(j.id, s.key, { state: 'skip', ...stamp }, 'open')) no('Somebody changed that just now.'); await log(j, u, 'skip', s.key); await partDone(); return 'Left out.'; }
  if (what === 'undo') {
    if (!settled(s)) no('That step is open.'); if (used(j, s)) no('A later step is done already, so this one stays.');
    if (s.spec.ask && s.spec.ask.sets === 'sign') await store.setJob(j.id, { sign_day: '' });
    await store.setStep(j.id, s.key, { state: s.kind === 'pay' && s.lines.length ? 'sent' : 'open', done_at: null, done_by: '', note: '' }); await log(j, u, 'undo', s.key); return 'The step is open again.';
  }
  if (what === 'sent' && s.kind === 'pay') {
    open(); if (s.state === 'sent' || s.lines.length) no('That payment is written down already.');
    const amount = cash(b.amount), day = someDay(b.day, 'the day you sent it'); if (!amount) no('Please put in the amount you sent.'); if (b.sure !== '1') no('Please tick that you sent it yourself.');
    if (!await store.setStep(j.id, s.key, { state: 'sent' }, 'open')) no('Somebody changed that just now. Here is how it stands.');
    const ref = String(b.ref || '').replace(/[^\w .\-/]/g, '').trim().slice(0, 40);
    await store.addLine({ job_id: j.id, step: s.key, kind: 'out', day, amount, what: { how: HOW.includes(b.how) ? b.how : '', ref }, by_email: u.email }); await log(j, u, 'sent', s.key);
    await alert(j, directors().filter(e => e !== u.email), `${j.title}: a payment is written down`, `${first(u)} sent it. The proof comes next.`); return 'Written down. Now add the proof.';
  }
  if (what === 'noproof' && s.kind === 'pay') { if (s.state !== 'sent') no('The payment comes first.'); const why = words(b.why, 160, 'The reason'); if (why.length < 3) no('Please write why there is no picture.'); await finish({ note: why }, 'sent'); await log(j, u, 'noproof', s.key); await alert(j, [main()].filter(e => e !== u.email), `${j.title}: a payment without proof`, 'Open the job to read why.'); return 'Saved without a picture.'; }
  if (what === 'receipt' && s.kind === 'receipts') {
    open(); const amount = cash(b.amount), day = someDay(b.day || today(), 'the day on the receipt'), item = words(b.item, 80, 'What was bought'), seller = words(b.seller, 80, 'The seller'); if (!amount) no('Please put in the price on the receipt.'); if (!item) no('Please write what was bought.'); if (!waits(j, s, b.photo)) no('Please add a photo of the receipt.');
    const l = await store.addLine({ job_id: j.id, step: s.key, kind: 'receipt', day, amount, what: { item, seller }, by_email: u.email }); await store.tiePhoto(j.id, String(b.photo), l.id); await log(j, u, 'receipt', s.key, String(l.no)); return `Receipt ${l.no} is saved. Write number ${l.no} on the paper too.`;
  }
  if (what === 'enough' && s.kind === 'receipts') {
    open(); if (!s.lines.length) no('Please add at least one receipt first.'); const why = words(b.why, 160, 'The reason'); if (s.short > 0 && why.length < 3) no('Please write where the rest of the money is.');
    await finish({ note: s.short > 0 ? why : '' }, 'open'); await log(j, u, s.short > 0 ? 'short' : 'enough', s.key); await alert(j, directors().filter(e => e !== u.email && (s.short > 0 ? true : e === main())), s.short > 0 ? `${j.title}: some money has no receipt yet` : `${j.title}: the receipts are in`, `Open the job to see them.`); return 'The receipts are in.';
  }
  if (what === 'week' && s.kind === 'week') {
    if (s.locked) no(`First: ${s.wait[0]}.`); const w = s.weeks.find(x => x.day === String(b.day || '')); if (!w) no('That Friday isn’t open yet.'); if (w.line) no('That Friday is written down already.');
    let f = { none: true }, amount = 0;
    if (b.none !== '1') {
      const own = list(b.own).map(cash).filter(Boolean).slice(0, 80), partner = list(b.partner).map(cash).filter(Boolean).slice(0, 80), c = shares(j.terms, own, partner); if (!c.n) no('Please put in what each client paid, or say there was nothing this week.');
      if (b.checked !== '1') no('Please compare the list with the bookings first, then tick the box.'); amount = cash(b.got); f = { own, partner, ...c }; delete f.n;
    }
    const l = await store.addLine({ job_id: j.id, step: s.key, kind: 'week', day: w.day, amount, what: f, by_email: u.email }); if (!l) no('That Friday is written down already.');
    if (waits(j, s, b.photo)) await store.tiePhoto(j.id, String(b.photo), l.id); const short = !f.none && amount + .005 < f.due; await log(j, u, f.none ? 'week0' : short ? 'weekshort' : 'week', s.key, w.day);
    if (short) await alert(j, directors().filter(e => e !== u.email), `${j.title}: Friday’s share is short`, 'Open the job to see how much is missing.'); return f.none ? 'Written down: nothing to pay that week.' : short ? 'Saved. Part of the share is still missing.' : 'Saved. That Friday is paid.';
  }
  if (what === 'back' && s.kind === 'back') {
    open(); const amount = cash(b.amount), day = someDay(b.day || today(), 'the day it came in'), over = b.as === 'over'; if (!amount) no('Please put in what came in.'); if (amount > s.left + .005) no('That’s more than what is still open.');
    const l = await store.addLine({ job_id: j.id, step: s.key, kind: 'back', day, amount, what: over ? { over } : {}, by_email: u.email }); if (waits(j, s, b.photo)) await store.tiePhoto(j.id, String(b.photo), l.id); await log(j, u, over ? 'over' : 'back', s.key);
    if (amount >= s.left - .005) { await finish(); await alert(j, directors().filter(e => e !== u.email), `${j.title}: everything is paid back`, 'Open the job to see it.'); return 'Everything is paid back.'; } return over ? 'Saved. It comes off the loan.' : 'Saved.';
  }
  if (what === 'shift' && s.kind === 'back') {
    if (settled(s)) no('That’s done already.'); const n = Number(String(b.days || '').trim() || NaN), why = words(b.why, 160, 'The reason'), all = (+j.terms.shift || 0) + n; if (!Number.isInteger(n) || !n || Math.abs(n) > 120 || all < 0) no('Please put in the number of days, up to 120.'); if (why.length < 3) no('Please write why the dates move.');
    await store.setJob(j.id, { terms: { ...raw.terms, shift: all } }); await log(j, u, 'shift', s.key, `${n} ${Math.abs(n) === 1 ? 'day' : 'days'}: ${why}`); await alert(j, [...directors(), j.follower].filter(e => e && e !== u.email), `${j.title}: the dates moved`, 'Open the job to see the new ones.'); return 'The dates have moved.';
  }
  return null;
}
// A step stays as it is once a payment that waited for it has gone out.
const used = (j, s) => j.steps.some(x => x.key !== s.key && (settled(x) || x.state === 'sent' || x.lines.length) && ((x.spec.needs || []).includes(s.key) || (x.spec.needs || []).includes('part:' + s.part)));
const waits = (j, s, id) => !!id && j.photos.some(p => p.id === String(id) && p.step === s.key && p.line_id === '?');

// ---------- photos ----------
const PHOTO_MAX = 2.5 * 1024 * 1024, PHOTOS = 400;
// Only the picture itself is kept: where and when it was taken, and with which phone, is cut out here as well as on the phone.
function clean(buf) {
  if (!Buffer.isBuffer(buf) || buf.length < 100 || buf[0] !== 0xFF || buf[1] !== 0xD8) return null;
  const out = [buf.subarray(0, 2)]; let i = 2;
  while (i + 4 <= buf.length) {
    if (buf[i] !== 0xFF) return null; const m = buf[i + 1]; if (m === 0xFF) { i++; continue; }
    if (m === 0xDA) { out.push(buf.subarray(i)); return Buffer.concat(out); }
    const n = buf.readUInt16BE(i + 2); if (n < 2 || i + 2 + n > buf.length) return null;
    if (!((m >= 0xE1 && m <= 0xEF && m !== 0xEE) || m === 0xFE)) out.push(buf.subarray(i, i + 2 + n)); i += 2 + n;
  }
  return null;
}
async function photo(u, raw, key, buf) {
  if (!sees(u, raw)) return null; const j = look(raw), s = j.steps.find(x => x.key === key);
  if (!works(u, j) || !s) no('You can’t add a photo here.'); if (s.spec.photo === 'no' || !s.spec.photo) no('No photo here, please. It isn’t needed, and it could show a private number.');
  if (j.photos.length >= PHOTOS) no('This job is full of photos. Please tell the owner.');
  if (s.kind === 'pay' && s.state === 'open') no('Write the payment down first.'); if (s.locked) no(`First: ${s.wait[0]}.`);
  const data = clean(buf); if (!data) no('That picture can’t be read. Please take it again.');
  const line = s.kind === 'pay' ? (s.lines[0] || {}).id || '' : s.kind === 'tick' ? '' : '?', p = await store.addPhoto({ job_id: j.id, step: key, line_id: line, mime: 'image/jpeg', data, by_email: u.email });
  if (s.kind === 'pay' && s.state === 'sent') { await store.setStep(j.id, key, { state: 'done', done_at: new Date().toISOString(), done_by: u.email }, 'sent'); await log(j, u, 'proof', key); await alert(j, directors().filter(e => e !== u.email), `${j.title}: the proof is in`, 'Open the job to see it.'); }
  else if (s.kind === 'tick') await log(j, u, 'photo', key);
  return { id: p.id, reload: line !== '?' };
}
// The picture, only for those who may see it. Everyone else gets the same answer as for a photo that isn't there.
async function open(u, pid) {
  const p = await store.getPhoto(pid), raw = p && await store.getJob(p.job_id); if (!raw || !sees(u, raw)) return null;
  const s = raw.steps.find(x => x.key === p.step); if (!s) return null;
  return (s.spec.kind === 'tick' || !s.spec.kind ? papers(u) : money(u, raw)) ? p : null;
}

// ---------- lists and reminders ----------
async function mine(u) { return store && canOpen(u) ? (await store.listJobs()).filter(j => sees(u, j)).map(j => look(j)) : []; }
// What shows on Today: your own open jobs, and for the owner the ones that are late.
async function strip(u) {
  if (!store || !isDirector(u)) return [];
  return (await mine(u)).filter(j => j.state === 'on' && (j.doer === u.email || (T.isMain(u) && j.late.length))).slice(0, 3).map(j => ({ id: j.id, title: j.title, mine: j.doer === u.email, late: j.late.length, doer: first(T.byEmail(j.doer)), next: j.next && { name: j.next.name, due: j.next.due } }));
}
async function count(u) { return (await strip(u).catch(() => [])).filter(j => j.mine && j.next && j.next.due && j.next.due <= today()).length; }
// Once a day, in the morning in Ghana: what is late and what is for today.
async function remind(at = Date.now()) {
  const h = Number(new Intl.DateTimeFormat('en-GB', { hour: '2-digit', hourCycle: 'h23', timeZone: ZONE }).format(at)), day = today(at); if (!store || h < 8 || h >= 19) return 0;
  let n = 0;
  for (const raw of await store.listJobs()) {
    if (raw.state !== 'on') continue; const j = look(raw, day), due = j.steps.filter(s => !settled(s) && !s.locked && !s.sleeps && s.due === day && !s.late); if (!j.late.length && !due.length) continue;
    if (!await store.claimJobDay(j.id, day)) continue; n++; const l = j.late, d = first(T.byEmail(j.doer)), long = l.some(s => s.due && s.due <= addDays(day, -2));
    await alert(j, [j.doer], l.length ? `Late: ${j.title}` : `Today: ${j.title}`, (l[0] || due[0]).name + (l.length > 1 ? `, and ${l.length - 1} more` : ''));
    if (l.length) await alert(j, [j.follower, long ? main() : ''].filter(e => e && e !== j.doer), `${j.title}: ${l.length === 1 ? 'one step is' : l.length + ' steps are'} late`, `Ask ${d} about: ${l[0].name}`);
  }
  return n;
}
let timer = null;
function start(s, opts) {
  store = s; tell = opts.tell; patterns(); if (timer) return;
  const run = () => remind().catch(e => console.error('[jobs]', e.message));
  timer = setInterval(run, 10 * 60e3); timer.unref(); setTimeout(run, 40e3).unref(); setInterval(() => store.pruneJobPhotos().catch(() => {}), 6 * 36e5).unref();
}
async function remove(u, j) { if (!T.isMain(u)) no('Only the owner can delete a job.'); return store.dropJob(j.id); }

module.exports = { Say, HOW, start, people, followers, isDirector, canOpen, sees, money, papers, works, patterns, pattern, look, shares, plan, create, edit, act, photo, open, remove, mine, strip, count, remind, clean, today, addDays, addMonths, nextFriday, weekday, isDay, first, say, PHOTO_MAX, get: id => store.getJob(id), ready: () => !!store, _reset: () => { kinds = null; store = null; } };

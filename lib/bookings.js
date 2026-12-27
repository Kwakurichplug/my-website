'use strict';
// A store booking from "This is a real shop" to the end of the year: which email goes when, with which papers, and what waits for a person.
//
// How it stays right:
//  - A booking has one state. It moves only from the state the page was showing, so two taps at once count as one.
//  - Which emails should exist is worked out from the state (wanted()). A crash between two lines never loses or repeats one.
//  - Each email is one row, unique for that booking and step. A server claims the row before it sends, so it goes once.
//  - Nothing goes while the main switch is off, while a booking is held, or while something it needs is missing. It waits and says why.
//  - A signature goes on a paper only in signAgreement() and signLetter(), from the signed-in director's own page.
const NY = require('../content/newyear'), STEPS = require('../content/booking-steps'), { company } = require('../content/site');
const Q = require('./quotes'), T = require('./team'), SG = require('./signing'), P = require('./papers'), C = require('./client-mails'), PAY = require('./pay-details'), WHO = require('./who'), sec = require('./security');

const MIN = 60e3, HOUR = 60 * MIN, DAY = 24 * HOUR;
const RETRY = [10, 40];              // minutes before the second and third try: three tries in an hour
const STUCK = 10 * MIN;              // claimed this long and nobody knows: a person looks, we never send it twice
const SIGN_DAYS = 14, REMIND_DAYS = 3, SNAP_REMIND_DAYS = 3, PICTURES = NY.PROMO.ownPictures;
let store = null, tell = async () => {}, send = null, timer = null, busy = false, ready0 = () => true, clock = () => Date.now();
const set = () => T.settings(), now = () => new Date(clock()).toISOString(), first = n => String(n || '').trim().split(/\s+/)[0];
const on = () => set().cm_on === true, paused = () => set().cm_paused === true;
const at = s => STEPS.ORDER.indexOf(s), past = (j, s) => at(j.state) >= at(s);
const url = j => `${company.siteUrl}/c/${j.token}`, page = j => `/admin/bookings/${j.id}`;
const uniq = l => [...new Set(l.filter(Boolean))], owner = () => (T.owner() || {}).email;
const signers = () => { const s = SG.signers(); return (s.length ? s : T.active().filter(T.isOwner)).map(u => u.email); };
// people('money') hears about that job: whoever the owner ticked under “Who does what”, else everyone who signs (the owner for the 15 pictures).
// people() is everyone who takes part: all who sign, and all who are ticked anywhere.
const usual = job => job === 'pics' ? uniq([owner()]) : signers();
const people = job => { if (!job) return uniq([...signers(), ...WHO.JOBS.flatMap(x => WHO.picked(x[0]))]); const p = WHO.picked(job); return p.length ? p : usual(job); };
const canOpen = u => !!u && (SG.canSign(u) || T.isOwner(u) || people().includes(u.email));
class No extends Error {} // a plain answer for the person who tapped; nothing changed

// ---------- the facts of one booking, for papers and emails ----------
const LABEL = ['To book', 'Before you open', 'When your web app is ready'], WHEN = ['to book', 'before you open', 'when your web app is ready'];
async function facts(j, lead) {
  const d = j.data, pack = NY.byId(d.pack), cc = d.cur === 'GHS' ? 'ghs' : 'cad', today = P.dayIn(clock(), d.cur);
  const parts = Q.totals({ kind: 'proposal', items: [{ qty: 1, price: d.total }], plan: d.plan }).parts.map((x, i) => ({ amount: x.amount, pct: x.pct, label: LABEL[i], when: WHEN[i] }));
  const list = (await store.listQuotes({ lead_id: j.lead_id })).filter(q => q.kind === 'invoice' && q.from_quote === d.quote_id && q.status !== 'void');
  const inv = parts.map((x, i) => { const q = list.find(y => (+y.part || 0) === i); return q ? { id: q.id, number: q.number, receipt: q.number.replace('INV-', 'R-'), amount: x.amount, due: q.due_date, link: `${company.siteUrl}/q/${q.token}`, status: q.status, paid: q.paid_amount, paid_on: q.paid_at ? P.dayIn(q.paid_at, d.cur) : null, pay: q.pay_info, how: (d.how || {})[i], ref: (d.refs || {})[i] || q.reported_ref } : null; });
  inv.forEach((v, i) => { if (v && v.paid_on) { v.sofar = inv.slice(0, i + 1).reduce((s, x) => s + (x && x.paid || 0), 0); v.left = parts.slice(i + 1).reduce((s, x) => s + x.amount, 0); } });
  const long = x => P.long(x), day = (x, short) => { const s = long(x); return short ? s.replace(/^\w+, /, '').replace(/, \d{4}$/, '') : s.replace(/, \d{4}$/, ''); };
  return { ...d, first: first(d.owner || lead.name), owner: d.owner || lead.name, email: lead.email, country: lead.country, pack, total: d.total, parts, inv, today, m: n => P.cash(n, d.cur), day, full: long,
    table: P.TABLE(cc, d.season), quote: d.quote_no, quoted: d.quoted, later: d.build && d.build > (d.things_on || d.build), smallChanges: NY.PROMO.smallChanges, posts: NY.PROMO.postsPerMonth, renew: pack.renew[cc], webapp: !!d.webapp_at, address: d.address, contact: 'Maple Journey Technologies', snap: d.snap && d.snap.email,
    missing: STEPS.THINGS.filter(t => !(d.things || {})[t[0]]).map(t => t[1].toLowerCase()).join(', '), show: d.show };
}
const load = async id => { const j = await store.getJourney(id); if (!j) return null; const d = await store.getLead(j.lead_id); return d ? { j, lead: d.lead } : null; };
const need = async id => { const x = await load(id); if (!x) throw new No('This booking isn’t here any more.'); return x; };
const log = (j, what, who, detail, from = {}) => store.addJourneyLog(j.id, what, { who: who && who.name ? who.name : who || '', detail, ip_hash: from.ip ? sec.ipHash(from.ip) : '', ua: from.ua || '' });
const both = (j, lead, text, who) => store.addNote(lead.id, text, who && who.name ? who.name : 'Bookings', 'status_change').catch(() => {});

// ---------- what should have gone by now ----------
const EXTRA = k => { const s = STEPS.step(k); return /[:]/.test(k) || ['in15', 'goodbye'].includes(k) || !!(s && s.opt); };
function wanted(j) {
  const d = j.data, w = ['quote'], pack = NY.byId(d.pack);
  if (past(j, 'agreement_sent')) w.push('agreement'); if (past(j, 'pay1')) w.push('signed'); if (past(j, 'letter')) w.push('receipt1'); if (past(j, 'things')) w.push('welcome', 'pictures15');
  if (past(j, 'building')) w.push('building'); if (past(j, 'look')) w.push('look'); for (let i = 2; i <= (d.looks || 0); i++) w.push('look:' + i);
  if (past(j, 'pay2')) w.push('pay2'); if (past(j, 'opening')) w.push('receipt2'); if (past(j, 'open')) w.push('live');
  if (d.pics_at && pack.pictures) w.push('pics'); if (d.webapp_at) w.push('webapp'); if (d.paid3_at) w.push('receipt3');
  if (d.snap && d.snap.in_at) w.push('in15'); (d.changes || []).forEach((_, i) => w.push('change:' + (i + 1))); if (d.year_asked) w.push('year'); if (d.closed_at) w.push('goodbye'); (d.reminders || []).forEach(s => w.push('remind:' + s));
  return w;
}
async function settle(j, by = '') { for (const step of wanted(j)) await store.queueJourneyMail(j.id, step, by, now()); return j; }
async function move(j, to, patch = {}, by) {
  const r = await store.moveJourney(j.id, j.state, to, { ...patch, at: { ...(j.data.at || {}), [to]: now() } });
  if (!r) throw new No('Someone was a moment before you. This page is up to date now.');
  await settle(r, by && by.email); return r;
}

// ---------- what an email still waits for ----------
const MONEY = ['signed', 'pay2', 'webapp'], CERT = ['agreement', 'signed', 'receipt1', 'welcome', 'pay2', 'receipt2', 'live', 'webapp', 'receipt3'], PAPER = ['quote', ...CERT];
const credits = () => Math.max(0, +set().snap_credits || 0);
function waitsFor(j, lead, step, sent) {
  const k = step.split(':')[0], why = [];
  if (!on()) why.push('Client emails are switched off'); else if (paused()) why.push('All client emails are paused');
  if (j.hold === 'stopped') why.push('This booking was stopped'); else if (j.hold === 'paused') why.push('This booking is paused');
  if (j.data.question && ['self'].includes((STEPS.step(k) || { kind: 'self' }).kind)) why.push(`${first(lead.name)} asked something. Answer first`);
  if (!lead.email) why.push('There’s no email address');
  if (j.data.cur === 'CAD' && !String(set().cm_address || '').trim()) why.push('Emails to Canada need our mailing address');
  if (CERT.includes(k) && !set().cm_cert) why.push('The company certificate isn’t here yet');
  if (MONEY.includes(k) && !PAY.agreed()) why.push(PAY.current() || PAY.waiting() ? 'A second director hasn’t agreed to the payment details' : 'There are no payment details yet');
  if (PAPER.includes(k) && !set().cm_papers) why.push('The papers aren’t in the portal yet');
  if (k === 'quote' && set().cm_papers && !!set().cm_papers.season !== !!j.data.season) why.push('The quote paper shows other prices than this booking');
  if (k === 'pictures15') { if (!set().snap_on) why.push('The 15 pictures are switched off'); else if (credits() < PICTURES) why.push('There aren’t 15 credits left'); }
  const before = !EXTRA(step) || k === 'pictures15' ? wanted(j).filter(x => !EXTRA(x)) : [], mine = k === 'pictures15' ? before.indexOf('welcome') + 1 : before.indexOf(step);
  if (before.slice(0, Math.max(0, mine)).some(x => !sent.has(x))) why.push('An earlier email goes first');
  return why;
}

// ---------- the papers and invoices an email carries. Each is made once and then only read ----------
async function paper(j, kind, name, make) {
  const have = await store.journeyDoc(j.id, kind); if (have) return have;
  const pack = await P.pack(); if (!pack) throw new Error('the papers aren’t in the portal yet');
  await store.addJourneyDoc(j.id, kind, name, await make(pack)); return store.journeyDoc(j.id, kind);
}
async function invoice(j, lead, n, by) { // n: 0, 1 or 2
  const same = async () => (await store.listQuotes({ lead_id: j.lead_id })).find(x => x.kind === 'invoice' && x.from_quote === j.data.quote_id && (+x.part || 0) === n && x.status !== 'void');
  const have = await same(); if (have) return have;
  const q = await store.getQuote(j.data.quote_id), today = P.dayIn(clock(), j.data.cur); let due = P.plus(today, 7);
  if (n === 0 && j.data.season && due > NY.PROMO.lastDay && today <= NY.PROMO.lastDay) due = NY.PROMO.lastDay; // the season price is for shops that pay the first part by then
  return store.createQuote({ kind: 'invoice', lead_id: j.lead_id, status: 'sent', title: q.title, intro: '', items: q.items, currency: q.currency, discount: 0, tax_pct: 0, ...Q.withPlan(q.plan, n), due_date: due, terms: '', pay_info: PAY.current(), pay_link: '', from_quote: q.id, created_by: by || q.created_by, sent_by: by || q.created_by, sent_at: now() });
}
const invPaper = async (j, lead, b, n) => { const v = b.inv[n]; return paper(j, 'invoice' + (n + 1), `Invoice ${v.number}`, k => P.invoice(k, b, { n: n + 1, number: v.number, date: b.today, due: v.due, what: n === 0 ? `first ${b.parts[0].pct}%` : n === b.parts.length - 1 ? `last ${b.parts[n].pct}%` : `next ${b.parts[n].pct}%`, amount: v.amount, pay: v.pay })); };
const recPaper = async (j, b, n) => { const v = b.inv[n]; return paper(j, 'receipt' + (n + 1), `Receipt ${v.receipt}`, k => P.receipt(k, b, { n: n + 1, receipt: v.receipt, number: v.number, date: v.paid_on, amount: v.paid, sofar: v.sofar, left: v.left, how: v.how, ref: v.ref })); };
async function carry(j, lead, step, by) {
  let b = await facts(j, lead); const fresh = async () => { b = await facts(j, lead); }, docs = [];
  if (step === 'quote') docs.push(await paper(j, 'quote', `Quote ${b.quote}`, k => P.quote(k, b)));
  if (step === 'agreement') docs.push(await paper(j, 'order', 'Order form', k => P.order(k, b)), await store.journeyDoc(j.id, 'agreement'));
  const n = { signed: 0, pay2: 1, webapp: 2 }[step], r = { receipt1: 0, receipt2: 1, receipt3: 2 }[step];
  if (n !== undefined) { await invoice(j, lead, n, by); await fresh(); if (step === 'signed') docs.push(await store.journeyDoc(j.id, 'signed')); docs.push(await invPaper(j, lead, b, n)); }
  if (r !== undefined) docs.push(await recPaper(j, b, r));
  if (step === 'welcome') docs.push(await store.journeyDoc(j.id, 'letter'), await paper(j, 'checklist', 'Store checklist', k => P.checklist(k)));
  if (step === 'live') docs.push(await paper(j, 'handover', 'Handover note', k => P.handover(k, b)));
  if (docs.some(d => !d)) throw new Error('a paper for this email is missing');
  return { b, docs };
}
// The finished email, as the client would get it. Used to send it, and to show it before a tap.
async function compose(j, lead, step, by) {
  const { b, docs } = await carry(j, lead, step, by), [k, n] = step.split(':');
  const signer = T.byEmail(k === 'signed' ? (j.data.us || {}).email : k === 'welcome' ? (j.data.letter || {}).email : ''), who = signer ? { name: signer.name, title: 'Director' } : null;
  const x = k === 'change' ? { n: +n, text: j.data.changes[n - 1].text } : k === 'remind' ? { on: n } : {}; if (k === 'look') b.again = !!n;
  const e = C.build(k, b, { url: url(j), docs, who, address: set().cm_address || '', x });
  return { ...e, who, docs, attachments: docs.map(d => ({ filename: `${d.name.replace(/[^A-Za-z0-9 -]/g, '')}.pdf`, content: Buffer.from(d.body), contentType: 'application/pdf' })) };
}
const NAMED = k => { const s = STEPS.step(k.split(':')[0]); return s ? s.name : { in15: 'Your 15 are in', change: 'A small change is done', goodbye: 'Goodbye', remind: 'A reminder' }[k.split(':')[0]] || k; };

// ---------- sending ----------
const perHour = () => Math.max(1, Math.min(400, +set().cm_per_hour || 18)); // the mailbox may allow only 20 an hour
async function deliver(m) {
  const x = await load(m.journey_id); if (!x) return 'gone'; const { j, lead } = x;
  const sent = new Set((await store.listJourneyMails(j.id)).filter(q => q.status === 'sent' || q.status === 'skipped').map(q => q.step));
  const why = waitsFor(j, lead, m.step, sent);
  if (why.length) { const w = why[0]; await store.setJourneyMail(m.id, { why: w, next_at: new Date(clock() + MIN).toISOString() }); return 'waits'; }
  if (!await store.claimJourneyMail(m.id)) return 'taken';
  let r, e;
  try { e = await compose(j, lead, m.step, m.by_email); r = await send({ to: lead.email, subject: e.subject, text: e.text, html: e.html, attachments: e.attachments, replyTo: company.email }, e.who ? `${first(e.who.name)} at Maple Journey` : 'Maple Journey Technologies'); }
  catch (err) { r = { sent: false, errors: [err.message] }; }
  if (r.sent) {
    await store.setJourneyMail(m.id, { status: 'sent', why: '', sent_at: now(), to_addr: lead.email, subject: e.subject, html: e.html });
    await log(j, 'email', T.byEmail(m.by_email) || 'By itself', `${e.subject} → ${lead.email}${e.docs.length ? ' · ' + e.docs.map(d => d.name).join(', ') : ''}`);
    if (m.step === 'quote' && ['NEW', 'CONTACTED', 'CALL_BOOKED'].includes(lead.status)) await store.updateStatus(lead.id, 'PROPOSAL_SENT', 'Bookings').catch(() => {});
    return 'sent';
  }
  const tries = m.tries + 1, note = String((r.errors || [])[0] || 'the mail server didn’t answer').slice(0, 200), wait = RETRY[tries - 1];
  if (r.unsure) { await store.setJourneyMail(m.id, { status: 'check', why: 'The line dropped while it was going out, so it may have arrived' }); await trouble(j, lead, m, 'may not have arrived', 'The line dropped while it was going out. Ask them if it’s there, then tap the right button.'); return 'check'; }
  if (wait !== undefined) { await store.setJourneyMail(m.id, { status: 'queued', why: `It didn’t go out: ${note}. Trying again`, next_at: new Date(clock() + wait * MIN).toISOString() }); return 'again'; }
  await store.setJourneyMail(m.id, { status: 'failed', why: `It didn’t go out after three tries: ${note}` }); await log(j, 'email_failed', '', `${NAMED(m.step)}: ${note}`); await trouble(j, lead, m, 'didn’t go out', 'We tried three times in an hour. Send it again, or message them on WhatsApp.'); return 'failed';
}
const trouble = (j, lead, m, what, body) => tell(people('follow'), { kind: 'email_failed', urgent: true, tag: 'mail-' + m.id, link: page(j), title: `“${NAMED(m.step)}” ${what}: ${j.data.shop}`, body });

// ---------- looking after what waits ----------
const old = (iso, days) => iso && clock() - Date.parse(iso) >= days * DAY;
const awake = () => { const h = +new Intl.DateTimeFormat('en-US', { timeZone: 'America/Toronto', hour: 'numeric', hourCycle: 'h23' }).format(new Date(clock())); return h >= 7 && h < 22; };
// What one of us has to do on this booking now, in one line. null when we wait for the client.
function todo(j) {
  if (j.hold === 'stopped') return null; const d = j.data, s = STEPS.STATES[j.state], shop = d.shop;
  if (d.question) return { step: '', text: `Answer ${first(d.owner)}, ${shop}` };
  if (d.snap && !d.snap.in_at) return { step: 'in15', text: `Add the 15 pictures for ${shop}` };
  if (d.paid_said && s.watch && j.state.startsWith('pay')) return { step: s.us, text: `${shop} says it paid. Look in the account` };
  if (d.webapp_at && !d.paid3_at && d.paid_said3) return { step: 'receipt3', text: `${shop} says it paid the last part. Look in the account` };
  if (d.year_ended && !d.closed_at) return { step: 'close', text: d.again === 'yes' ? `${shop} wants another year` : `Close ${shop}’s site` };
  if (s.us && !s.watch) { const k = STEPS.step(s.us); return { step: s.us, text: `${{ signed: 'Sign the agreement with', welcome: 'Sign the welcome letter for', look: 'Send the private link to', live: 'Open the shop for' }[s.us] || k.tap} ${shop}` }; }
  return null;
}
async function chores() {
  for (const j0 of await store.listJourneys()) {
    if (j0.hold === 'stopped') continue; let j = j0; const d = j.data, since = (d.at || {})[j.state], got = d.reminders || [], x = await store.getLead(j.lead_id); if (!x) continue; const lead = x.lead;
    // One friendly reminder for each thing the client has to do.
    if (!j.hold && !d.question && ['quote_sent', 'agreement_sent', 'things', 'look'].includes(j.state) && old(since, REMIND_DAYS) && !got.includes(j.state) && !(j.state === 'quote_sent' && d.good < P.dayIn(clock(), d.cur))) { j = await store.patchJourney(j.id, { reminders: [...got, j.state] }); await settle(j); }
    // The 15 pictures: one reminder for a client who hasn't sent the email; then a director messages them.
    if (d.pictures_at && !d.snap && !j.hold && old(d.pictures_at, SNAP_REMIND_DAYS)) {
      if (!(j.data.reminders || []).includes('pictures')) { j = await store.patchJourney(j.id, { reminders: [...(j.data.reminders || []), 'pictures'] }); await settle(j); }
      else if (old(d.pictures_at, 2 * SNAP_REMIND_DAYS) && !d.snap_nudged) { j = await store.patchJourney(j.id, { snap_nudged: now() }); await tell(people('follow'), { kind: 'waiting', link: page(j), title: `${d.shop} hasn’t joined SnapStudio yet`, body: 'One reminder went out. A message on WhatsApp may help.' }); }
    }
    // Joined and still at 0: the owner hears again after an hour, everyone after three.
    if (d.snap && !d.snap.in_at) { const h = (clock() - Date.parse(d.snap.at)) / HOUR, rung = d.snap.rung || 0, want = h >= 3 ? 2 : h >= 1 ? 1 : 0; if (want > rung && awake()) { j = await store.patchJourney(j.id, { snap: { ...d.snap, rung: want } }); await tell(want === 2 ? people() : people('pics'), { kind: 'waiting', urgent: true, tag: 'snap-' + j.id, link: page(j), title: `${d.shop} still has 0 pictures`, body: 'Add the 15, then tap “They’re in”.' }); } }
    // The year.
    if (d.ends) { const today = P.dayIn(clock(), d.cur);
      if (!d.year_asked && today >= P.plus(d.ends, -30) && today <= d.ends && !j.hold) { j = await store.patchJourney(j.id, { year_asked: now() }); await settle(j); }
      if (!d.year_ended && today > d.ends) { j = await store.patchJourney(j.id, { year_ended: now() }); await tell(people('follow'), { kind: 'waiting', urgent: true, link: page(j), title: d.again === 'yes' ? `${d.shop}: a new year starts` : `${d.shop}’s year has ended`, body: d.again === 'yes' ? 'They said yes to another year. Is the new invoice paid?' : 'They said no, or didn’t answer. Hand over what’s theirs, then close the site.' }); } }
  }
  // Every morning, one alert with everything that waits for us.
  const day = P.dayIn(clock(), 'CAD'); if (awake() && set().cm_morning !== day) {
    const list = (await store.listJourneys()).map(todo).filter(Boolean); await store.setSetting('cm_morning', day); await T.refresh();
    if (list.length) await tell(people(), { kind: 'waiting', tag: 'bookings', link: '/admin/bookings', title: list.length === 1 ? list[0].text : `${list.length} bookings wait for one of you`, body: list.slice(0, 3).map(t => t.text).join('. ') });
  }
}
async function tick() {
  if (busy || !store || !ready0() || !on()) return; busy = true;
  try {
    for (const m of await store.stuckJourneyMails(new Date(Date.now() - STUCK).toISOString())) { await store.setJourneyMail(m.id, { status: 'check', why: 'The server stopped while it was going out, so it may have arrived' }); const x = await load(m.journey_id); if (x) await trouble(x.j, x.lead, m, 'may not have arrived', 'Ask them if it’s there, then tap the right button.'); }
    if (!paused()) {
      let room = perHour() - await store.journeyMailsSince(new Date(clock() - HOUR).toISOString());
      for (const m of await store.dueJourneyMails(200, now())) { if (room <= 0) break; if (await deliver(m) === 'sent') { room--; if (m.step === 'pictures15') { const j = await store.markJourney(m.journey_id, 'pictures_at', now()); if (j) await store.setSetting('snap_credits', Math.max(0, credits() - PICTURES)).then(T.refresh); if (credits() < 150) await low(); } } }
    }
    await chores();
  } catch (e) { console.error('[bookings]', e.message); } finally { busy = false; }
}
async function low() { const day = P.dayIn(clock(), 'CAD'); if (set().snap_low === day) return; await store.setSetting('snap_low', day); await T.refresh(); await tell(uniq([...people('follow'), ...people('pics')]), { kind: 'waiting', link: '/admin/client-emails#pictures', title: `Picture credits left for ${Math.floor(credits() / PICTURES)} clients`, body: 'When there aren’t 15 left, that email waits.' }); }

// ---------- what a director does ----------
const design = s => { const d = NY.design(String(s || '')); return d ? d.name : ''; };
async function start(lead, user, { pack, cur, shop }) {
  if (!on()) throw new No('Client emails are switched off, so a booking can’t start yet.');
  const p = NY.byId(String(pack || '')); if (!p) throw new No('Please pick a package.');
  if (!['GHS', 'CAD'].includes(cur)) throw new No('Please pick the country.'); shop = String(shop || '').trim().slice(0, 120); if (shop.length < 2) throw new No('Please type the shop’s name.');
  if (!lead.email) throw new No('This request has no email address. Add one first.'); if (lead.spam) throw new No('This request is in Spam.');
  if (await store.journeyByLead(lead.id)) throw new No('This shop already has a booking.');
  const cc = cur === 'GHS' ? 'ghs' : 'cad', season = NY.inSeason(clock()), total = NY.priceOf(p, cc, clock()), plan = Q.planFor(p.id === 'full-house' ? 'three' : 'two'), today = P.dayIn(clock(), cur);
  const good = season ? NY.PROMO.lastDay : P.plus(today, 14), picked = (/^Design: ([^(\n]+?)(?: \(|\.$)/m.exec(lead.description || '') || [])[1] || '';
  const j0 = await store.createJourney({ lead_id: lead.id, state: 'quote_sent', data: { shop, owner: lead.name, whatsapp: lead.phone || '', pack: p.id, cur, total, plan, season, good, quoted: today, design: /^not picked/.test(picked) ? '' : picked, at: { quote_sent: now() }, started_by: user.email } });
  if (!j0) throw new No('This shop already has a booking.');
  const q = await store.createQuote({ kind: 'proposal', lead_id: lead.id, status: 'sent', title: `${p.name}, one year`, intro: '', items: [{ desc: `${p.name}: your store website for one full year`, qty: 1, price: total }], currency: cur, discount: 0, tax_pct: 0, ...Q.withPlan(plan), valid_until: good, terms: '', pay_info: '', created_by: user.email, sent_by: user.email, sent_at: now() });
  const j = await store.patchJourney(j0.id, { quote_id: q.id, quote_no: q.number });
  if (!lead.first_reply_at) await store.setLeadFields(lead.id, { first_reply_at: now() });
  await log(j, 'started', user, `${p.name}, ${P.cash(total, cur)}`); await both(j, lead, `Booking started: ${p.name}, ${P.cash(total, cur)}. The quote goes by itself.`, user); await settle(j, user.email); return j;
}
// The director's own signature, and only from a sign-in made with a password.
async function hand(user) {
  if (!SG.canSign(user)) throw new No('Only the directors sign for the company.'); if (user.by_link) throw new No('You came in from an emailed link. Open My signature and type your password first.');
  const s = await SG.mine(user); if (!s || s.broken || !s.shape) throw new No('You haven’t saved your signature yet. Open My signature, then come back.');
  return { shape: s.shape, how: s.kind === 'typed' ? 'Typed their name' : 'Drew their signature' };
}
const stamp = cur => `${P.short(P.dayIn(clock(), cur))}, ${new Date(clock()).toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit', timeZone: P.zone(cur) })} (${cur === 'CAD' ? 'Toronto' : 'Accra'})`;
const sealKey = j => ({ id: 'booking:' + j.id, email: 'client' });
const words = async j => { const d = await store.journeyDoc(j.id, 'words'); if (!d) throw new Error('the agreement’s words are missing'); return JSON.parse(Buffer.from(d.body).toString('utf8')); };
async function signAgreement(id, user, mark, from = {}) {
  const { j, lead } = await need(id); if (j.state !== 'client_signed') throw new No('This agreement isn’t waiting for a signature.');
  const w = await words(j); if (mark !== P.fingerprint(w)) throw new No('Please open the agreement and read it first.');
  const h = await hand(user), c = SG.open(sealKey(j), j.data.client.sealed); if (!c) throw new Error('the client’s signature can’t be opened');
  const us = { name: user.name, shape: h.shape, day: P.dayIn(clock(), j.data.cur), how: h.how, at: stamp(j.data.cur), via: 'Their own portal sign-in' };
  const pdf = await P.agreement(w, { client: { ...j.data.client, shape: c.shape, sealed: undefined }, us });
  // Whoever is first moves the booking. Only their signature is kept.
  const r = await store.moveJourney(j.id, 'client_signed', 'pay1', { us: { email: user.email, name: user.name, at: now() }, at: { ...(j.data.at || {}), pay1: now() } }); if (!r) throw new No('Another director signed it a moment ago.');
  const doc = await store.addJourneyDoc(j.id, 'signed', 'Signed agreement', pdf); await settle(r, user.email);
  await log(j, 'signed', user, `The one-year agreement. File mark ${doc.sha256.slice(0, 16)}`, from); await both(j, lead, `${first(user.name)} signed the agreement with ${j.data.shop}.`, user);
  await tell(people().filter(e => e !== user.email), { kind: 'signature', link: page(j), title: `${first(user.name)} signed with ${j.data.shop}`, body: 'The signed copy and the first invoice go to the shop.' }); return r;
}
async function signLetter(id, user, from = {}) {
  const { j, lead } = await need(id); if (j.state !== 'letter') throw new No('This letter isn’t waiting for a signature.');
  const h = await hand(user), b = await facts(j, lead), pack = await P.pack(); if (!pack) throw new No('The papers aren’t in the portal yet.');
  const pdf = await P.letter(pack, b, { name: user.name, title: 'Director', day: b.today, shape: h.shape });
  const r = await store.moveJourney(j.id, 'letter', 'things', { letter: { email: user.email, name: user.name, at: now() }, at: { ...(j.data.at || {}), things: now() } }); if (!r) throw new No('Another director signed it a moment ago.');
  await store.addJourneyDoc(j.id, 'letter', 'Welcome letter', pdf); await settle(r, user.email); await log(j, 'signed', user, 'The welcome letter', from); return r;
}
// n: which part. Only the exact amount goes on by itself; anything else is for a person to settle with the client.
async function money(id, user, { n, amount, how, ref }) {
  const { j, lead } = await need(id); n = +n; const okAt = { 0: 'pay1', 1: 'pay2' }[n]; if (n === 2 ? !j.data.webapp_at || j.data.paid3_at : j.state !== okAt) throw new No('This payment isn’t being waited for.');
  const b = await facts(j, lead), v = b.inv[n]; if (!v) throw new No('The invoice hasn’t gone out yet, so there’s nothing to match this money to.');
  amount = Math.round(+String(amount || '').replace(/,/g, '') * 100) / 100; if (Math.abs(amount - v.amount) > .004) throw new No(`The invoice is for ${b.m(v.amount)}. If another amount came in, message ${b.first} first. Nothing was sent.`);
  if (!P.HOW.includes(how)) throw new No('Please pick how it was paid.'); ref = String(ref || '').trim().slice(0, 60);
  const patch = { how: { ...(j.data.how || {}), [n]: how }, refs: { ...(j.data.refs || {}), [n]: ref }, paid_said: null };
  const pay = () => store.updateQuote(v.id, { status: 'paid', paid_at: now(), paid_amount: v.amount, paid_by: user.email });
  let r; if (n === 2) { r = await store.markJourney(j.id, 'paid3_at', now()); if (!r) throw new No('Someone tapped this a moment ago.'); await pay(); r = await store.patchJourney(j.id, { ...patch, paid_said3: null }); await settle(r, user.email); }
  else { r = await store.moveJourney(j.id, okAt, n ? 'opening' : 'letter', { ...patch, at: { ...(j.data.at || {}), [n ? 'opening' : 'letter']: now() } }); if (!r) throw new No('Someone tapped this a moment ago.'); await pay(); await settle(r, user.email); }
  if (n === 0 && lead.status !== 'WON') await store.updateStatus(lead.id, 'WON', user.name);
  await log(j, 'paid', user, `${b.m(v.amount)} for ${v.number}, ${how.toLowerCase()}${ref ? ', ref ' + ref : ''}`); await both(j, lead, `${b.m(v.amount)} received for ${v.number}.`, user);
  await tell(people().filter(e => e !== user.email), { kind: 'lead_new', link: page(j), title: `${b.shop} paid ${b.m(v.amount)}`, body: `${first(user.name)} saw it in the account.${n === 0 ? ' The welcome letter waits for a signature.' : n === 1 ? ' Next: open the shop.' : ' Everything is paid.'}` }); return r;
}
async function things(id, user, ticked) {
  const { j } = await need(id); if (j.state !== 'things') throw new No('The six things are already in.');
  const have = Object.fromEntries(STEPS.THINGS.map(t => [t[0], ticked.includes(t[0])])), all = STEPS.THINGS.every(t => have[t[0]]);
  if (!all) { const r = await store.patchJourney(j.id, { things: have }); await log(j, 'things', user, `${ticked.length} of 6 are in`); return r; }
  const today = P.dayIn(clock(), j.data.cur), build = today < NY.PROMO.buildStarts ? NY.PROMO.buildStarts : today;
  const r = await move(j, 'building', { things: have, things_on: today, build, lookOn: P.plus(build, NY.PROMO.openDays - 1), openBy: P.plus(build, NY.PROMO.openDays), picsBy: P.plus(build, NY.PROMO.picturesDays), webappBy: P.plus(build, NY.PROMO.webAppDays) }, user); await log(j, 'things', user, 'All six are in');
  await tell(WHO.picked('build').filter(e => e !== user.email), { kind: 'lead_new', link: page(r), title: `Build the website for ${j.data.shop}`, body: 'All six things are in. The three days have started.' }); return r;
}
const web = s => { s = String(s || '').trim(); if (s && !/^https?:\/\//i.test(s)) s = 'https://' + s; try { const u = new URL(s); return u.protocol === 'https:' && u.hostname.includes('.') && !u.username ? u.href : ''; } catch { return ''; } };
async function ready(id, user, link) {
  const { j } = await need(id); if (!['building', 'changes'].includes(j.state)) throw new No('This shop isn’t being built.'); const u = web(link); if (!u) throw new No('Please paste the full link. It starts with https://');
  const r = await move(j, 'look', { look_url: u, looks: (j.data.looks || 0) + 1 }, user); await log(j, 'look', user, 'The private link went to the shop'); return r;
}
async function live(id, user, address) {
  const { j, lead } = await need(id); if (j.state !== 'opening') throw new No('This shop isn’t ready to open yet.'); const u = web(address); if (!u) throw new No('Please type the web address, like myshop.com.');
  const opened = P.dayIn(clock(), j.data.cur), e = new Date(opened + 'T12:00:00Z'); e.setUTCFullYear(e.getUTCFullYear() + 1);
  const r = await move(j, 'open', { address: new URL(u).host + new URL(u).pathname.replace(/\/$/, ''), opened, ends: P.plus(e.toISOString().slice(0, 10), -1) }, user); await log(j, 'live', user, r.data.address); await both(j, lead, `${j.data.shop} is open: ${r.data.address}`, user);
  await tell(people().filter(x => x !== user.email), { kind: 'lead_new', link: page(j), title: `${j.data.shop} is open`, body: r.data.address }); return r;
}
async function pics(id, user, link) { const { j } = await need(id); if (!NY.byId(j.data.pack).pictures) throw new No('This package has no pictures from us.'); const u = web(link || (j.data.address ? 'https://' + j.data.address : '')); if (!u) throw new No('Please paste the link to the pictures.'); await store.patchJourney(j.id, { picsUrl: u }); const r = await store.markJourney(j.id, 'pics_at', now()); if (!r) throw new No('That’s already done.'); await settle(r, user.email); await log(j, 'pics', user, 'Our pictures are on the site'); return r; }
async function webapp(id, user) { const { j } = await need(id); if (j.data.pack !== 'full-house' || j.state !== 'open') throw new No('The web app comes after the shop is open, with Full House.'); const r = await store.markJourney(j.id, 'webapp_at', now()); if (!r) throw new No('That’s already done.'); await settle(r, user.email); await log(j, 'webapp', user, 'The web app is ready'); return r; }
async function change(id, user, text) { const { j } = await need(id); text = String(text || '').replace(/\s+/g, ' ').trim().slice(0, 200); if (j.state !== 'open') throw new No('Small changes start when the shop is open.'); if (text.length < 3) throw new No('Please type what you changed.'); const list = j.data.changes || []; if (list.length >= NY.PROMO.smallChanges) throw new No('All 12 small changes for this year are used. Talk to the shop first.'); const r = await store.patchJourney(j.id, { changes: [...list, { text, at: now(), by: user.email }] }); await settle(r, user.email); await log(j, 'change', user, text); return r; }
async function snapIn(id, user) { const { j } = await need(id); if (!j.data.snap || j.data.snap.in_at) throw new No('There’s nothing to add here.'); const r = await store.patchJourney(j.id, { snap: { ...j.data.snap, in_at: now(), by: user.email } }); await settle(r, user.email); await log(j, 'in15', user, 'The 15 pictures are in'); return r; }
async function answered(id, user) { const { j } = await need(id); const r = await store.patchJourney(j.id, { question: null }); await log(j, 'answered', user, 'Emails go on'); return r; }
async function hold(id, user, how) { const { j, lead } = await need(id); if (j.hold === 'stopped' && how !== 'stopped') throw new No('This booking was stopped. Start a new one if the shop comes back.'); const r = await store.holdJourney(j.id, how); await log(j, how || 'goes_on', user, how === 'stopped' ? 'No more emails for this shop' : how ? 'Emails wait' : 'Emails go on'); if (how === 'stopped') await both(j, lead, 'Booking stopped. No more emails go to them by themselves.', user); return r; }
async function close(id, user) { const { j } = await need(id); if (!j.data.year_ended) throw new No('Their year hasn’t ended.'); const r = await store.markJourney(j.id, 'closed_at', now()); if (!r) throw new No('That’s already done.'); await settle(r, user.email); await log(j, 'closed', user, 'The site is closed'); return r; }
async function mailAgain(mid, user, how) {
  const m = await store.journeyMail(mid); if (!m || !['failed', 'check'].includes(m.status)) throw new No('This email isn’t waiting for you.');
  await store.setJourneyMail(m.id, how === 'arrived' ? { status: 'sent', why: '', sent_at: m.claimed_at || now() } : { status: 'queued', tries: 0, why: '', next_at: now() }); await log({ id: m.journey_id }, 'email', user, how === 'arrived' ? `${NAMED(m.step)}: the client has it` : `${NAMED(m.step)}: send it again`); return m.journey_id;
}

// ---------- what the client does, on their own page ----------
const clean = (s, n) => String(s || '').replace(/[\u0000-\u001f]+/g, ' ').replace(/\s+/g, ' ').trim().slice(0, n);
async function yes(j, f, from) {
  if (j.state !== 'quote_sent') throw new No('You’ve already said yes. Your agreement comes by email.'); if (j.hold) throw new No('Please message us first. We’ll help you from there.');
  if (P.dayIn(clock(), j.data.cur) > j.data.good) throw new No(`This quote was good until ${P.long(j.data.good)}. Reply to our email and we’ll send a new one.`);
  const v = { shop: clean(f.shop, 120), owner: clean(f.owner, 80), whatsapp: clean(f.whatsapp, 30), town: clean(f.town, 120), sells: clean(f.sells, 160), web1: clean(f.web1, 60), web2: clean(f.web2, 60), show: f.show === 'yes' };
  if (v.shop.length < 2) throw new No('Please type your shop’s name.'); if (v.owner.split(' ').length < 2) throw new No('Please type your full name, first and last.'); if (v.whatsapp.replace(/\D/g, '').length < 8) throw new No('Please check your WhatsApp number.'); if (v.town.length < 2) throw new No('Please tell us where your shop is.'); if (!v.sells) throw new No('Please tell us what you sell.'); if (f.show !== 'yes' && f.show !== 'no') throw new No('Please answer the last question, yes or no.');
  const d = design(f.design) || j.data.design || ''; const { lead } = await store.getLead(j.lead_id), pack = await P.pack(); if (!pack) throw new No('We’re not ready for this yet. Please message us on WhatsApp.');
  const b = await facts({ ...j, data: { ...j.data, ...v, design: d } }, lead), w = P.agreementWords(pack, b), pdf = await P.agreement(w);
  const r = await store.moveJourney(j.id, 'quote_sent', 'agreement_sent', { ...v, design: d, ordered: P.dayIn(clock(), j.data.cur), sign_by: new Date(clock() + SIGN_DAYS * DAY).toISOString(), at: { ...(j.data.at || {}), agreement_sent: now() } }); if (!r) throw new No('You’ve already said yes. Your agreement comes by email.');
  // The words are kept as they are now, so a later change to the papers can't touch this agreement.
  await store.addJourneyDoc(j.id, 'words', 'Agreement words', Buffer.from(JSON.stringify(w)), 'application/json'); await store.addJourneyDoc(j.id, 'agreement', 'One-year store agreement', pdf); await settle(r);
  await store.updateQuote(j.data.quote_id, { status: 'accepted', accepted_at: now(), accepted_name: v.owner }); await log(r, 'yes', v.owner, 'Said yes to the quote', from); await both(r, lead, `${v.owner} said yes to the quote.`);
  const changed = v.shop.toLowerCase() !== j.data.shop.toLowerCase() || v.owner.toLowerCase() !== String(j.data.owner).toLowerCase();
  await tell(people('follow'), { kind: 'lead_new', link: page(r), title: `${v.shop} said yes`, body: changed ? 'They changed a name. Check it before you sign.' : 'The agreement goes to them by itself.' }); return r;
}
async function clientSign(j, { signature, read, agree, mark }, from) {
  if (j.state !== 'agreement_sent') throw new No('This agreement is already signed. Thank you.'); if (j.hold) throw new No('Please message us first. We’ll help you from there.');
  if (now() > j.data.sign_by) throw new No('This link has run out. Reply to our email and we’ll send a new one.'); if (!read || !agree) throw new No('Please read the agreement and tick both boxes.');
  const w = await words(j); if (mark !== P.fingerprint(w)) throw new No('Please open the agreement again and read it first.');
  const r0 = SG.read(signature, { name: j.data.owner }); if (r0.error) throw new No(r0.error.replace(', as it is in the portal', '')); const shape = SG.shape(r0.data);
  const client = { name: j.data.owner, day: P.dayIn(clock(), j.data.cur), how: r0.data.kind === 'typed' ? 'Typed their name' : 'Drew their signature', at: stamp(j.data.cur), via: 'The private link in their email', sealed: SG.seal(sealKey(j), { shape }) };
  const r = await store.moveJourney(j.id, 'agreement_sent', 'client_signed', { client, at: { ...(j.data.at || {}), client_signed: now() } }); if (!r) throw new No('This agreement is already signed. Thank you.');
  await log(r, 'client_signed', j.data.owner, `Words mark ${P.fingerprint(w).slice(0, 16)}`, from); const { lead } = await store.getLead(j.lead_id); await both(r, lead, `${j.data.owner} signed the agreement. A director signs next.`);
  await tell(signers(), { kind: 'signature', urgent: true, tag: 'sign-' + j.id, link: `${page(r)}/sign`, title: `Sign the agreement with ${j.data.shop}`, body: `${first(j.data.owner)} has signed. Read it, then sign with one tap.` }); return r;
}
async function asked(j, text, from) {
  if (j.state !== 'look') throw new No('Please send this on WhatsApp or by email.'); text = String(text || '').trim().slice(0, 3000); if (text.length < 4) throw new No('Please tell us what to change.');
  if ((j.data.looks || 1) > 1) throw new No('Your round of changes is used. Message us on WhatsApp and we’ll sort it out together.');
  const r = await store.moveJourney(j.id, 'look', 'changes', { asked: { text, at: now() }, at: { ...(j.data.at || {}), changes: now() } }); if (!r) throw new No('We already have your answer. Thank you.');
  await log(r, 'asked', j.data.owner, text, from); await tell(people('build'), { kind: 'lead_new', urgent: true, link: page(r), title: `${j.data.shop} asked for changes`, body: text.slice(0, 160) }); return r;
}
async function happy(j, from) { if (j.state !== 'look') throw new No('We already have your answer. Thank you.'); const r = await move(j, 'pay2'); await log(r, 'happy', j.data.owner, 'Is happy with the website', from); await tell(people('follow'), { kind: 'lead_new', link: page(r), title: `${j.data.shop} is happy with the website`, body: 'The next invoice goes by itself.' }); return r; }
async function joined(j, email, from) {
  email = clean(email, 160).toLowerCase(); if (!/^[^\s@]+@[^\s@]+\.[a-z]{2,}$/.test(email)) throw new No('Please check that email address.'); if (!j.data.pictures_at) throw new No('Your 15 pictures aren’t ready yet. We’ll email you.');
  if (j.data.snap && j.data.snap.in_at) throw new No('Your 15 are already in.'); const had = !!j.data.snap, r = await store.patchJourney(j.id, { snap: { email, at: now(), rung: 0 } }); await log(r, 'joined', from && from.by ? from.by : j.data.owner, `${had ? 'Changed their' : 'Sent their'} SnapStudio email`, from);
  await tell(people('pics'), { kind: 'lead_new', urgent: true, tag: 'snap-' + j.id, link: page(r), title: `Add 15 pictures for ${j.data.shop}`, body: 'They joined SnapStudio. Say yes and the 15 can go in, then tap “They’re in”.' });
  if (mailOwner) await mailOwner(r, email).catch(() => {}); return r;
}
async function another(j, say, from) { if (!j.data.year_asked || j.data.again || !['yes', 'no'].includes(say)) return j; const r = await store.markJourney(j.id, 'again', say); if (!r) return j; await log(r, 'year', j.data.owner, say === 'yes' ? 'Wants another year' : 'Doesn’t want another year', from); await tell(people('follow'), { kind: 'lead_new', urgent: true, link: page(r), title: say === 'yes' ? `${j.data.shop} wants another year` : `${j.data.shop} won’t stay for another year`, body: say === 'yes' ? 'Make the invoice for the new year under Money.' : 'Their site closes when the year ends.' }); return r; }
// The client said "I've paid" on the invoice page.
async function said(q) { const j = await ofQuote(q); if (!j) return null; await store.patchJourney(j.id, { [+q.part === 2 ? 'paid_said3' : 'paid_said']: now() }); return j; }

// ---------- meeting the rest of the portal ----------
async function ofQuote(q) { if (!q || !store) return null; const j = await store.journeyByLead(q.lead_id); return j && (j.data.quote_id === q.id || (q.from_quote && q.from_quote === j.data.quote_id)) ? j : null; }
// A client wrote to info@: their next automatic emails wait until one of us has answered.
async function wrote(email) { if (!store || !on()) return; email = String(email || '').toLowerCase(); for (const j of await store.listJourneys()) { if (j.hold === 'stopped' || j.data.question) continue; const d = await store.getLead(j.lead_id); if (d && String(d.lead.email).toLowerCase() === email) { await store.patchJourney(j.id, { question: now() }); await log(j, 'wrote', j.data.owner, 'Wrote to us. Automatic emails wait for an answer'); } } }
async function replied(email, user) { if (!store) return; email = String(email || '').toLowerCase(); for (const j of await store.listJourneys()) { if (!j.data.question) continue; const d = await store.getLead(j.lead_id); if (d && String(d.lead.email).toLowerCase() === email) { await store.patchJourney(j.id, { question: null }); await log(j, 'answered', user, 'Answered them. Emails go on'); } } }
async function view(id) { const x = await load(id); if (!x) return null; const [mails, docs, history] = await Promise.all([store.listJourneyMails(x.j.id), store.listJourneyDocs(x.j.id), store.listJourneyLog(x.j.id)]), sent = new Set(mails.filter(m => m.status === 'sent').map(m => m.step)); return { ...x, b: await facts(x.j, x.lead), mails: mails.map(m => ({ ...m, name: NAMED(m.step), waits: m.status === 'queued' ? waitsFor(x.j, x.lead, m.step, sent) : [] })), docs: docs.filter(d => d.kind !== 'words'), history, todo: todo(x.j) }; }
async function list() { const out = []; for (const j of await store.listJourneys()) out.push({ j, todo: todo(j) }); return out; }
const count = async () => store && (on() || (await store.listJourneys()).length) ? (await store.listJourneys()).filter(j => todo(j)).length : 0;
const isStore = lead => !!lead && lead.type === 'PROJECT' && lead.promo === NY.PROMO.name && /^Package: /m.test(lead.description || '');
// What's still missing before the switch can do its whole job.
const gates = () => [['cert', !!set().cm_cert, 'Your company certificate'], ['pay', PAY.agreed(), 'Payment details, agreed by two directors'], ['papers', !!set().cm_papers, 'The papers file'], ['address', !!String(set().cm_address || '').trim(), 'A mailing address, for shops in Canada'], ['pictures', !!set().snap_on && credits() >= PICTURES, 'Picture credits']];

// Every email with a made-up shop, to read before anything is on.
function sampleMail(step) {
  const f = P.SAMPLE(), full = /webapp|receipt3/.test(step), pack = NY.byId(full ? 'full-house' : f.pack.id), total = full ? 10500 : f.total, long = P.long, day = (x, s) => { const t = long(x); return s ? t.replace(/^\w+, /, '').replace(/, \d{4}$/, '') : t.replace(/, \d{4}$/, ''); };
  const parts = Q.totals({ kind: 'proposal', items: [{ qty: 1, price: total }], plan: Q.planFor(full ? 'three' : 'two') }).parts.map((x, i) => ({ amount: x.amount, pct: x.pct, label: LABEL[i], when: WHEN[i] })), dates = [['2027-01-13', '2027-01-07'], ['2027-01-20', '2027-01-14'], ['2027-02-19', '2027-02-15']]; let sofar = 0;
  const inv = parts.map((x, i) => ({ number: 'INV-' + (1042 + i), receipt: 'R-' + (1042 + i), amount: x.amount, due: dates[i][0], link: '#', paid: x.amount, paid_on: dates[i][1], sofar: (sofar += x.amount) }));
  const b = { ...f, pack, total, parts, inv, country: 'Ghana', picked: pack.name, m: n => P.cash(n, 'GHS'), day, full: long, smallChanges: NY.PROMO.smallChanges, posts: NY.PROMO.postsPerMonth, renew: pack.renew.ghs, build: '2027-01-11', lookOn: '2027-01-13', openBy: '2027-01-14', picsBy: '2027-01-18', webappBy: '2027-02-10', picsUrl: '#', snap: 'abena.pictures@example.com', missing: 'photos, prices' };
  const names = { quote: ['Quote Q-1042'], agreement: ['Order form', 'One-year store agreement'], signed: ['Signed agreement', 'Invoice INV-1042'], receipt1: ['Receipt R-1042'], welcome: ['Welcome letter', 'Store checklist'], pay2: ['Invoice INV-1043'], receipt2: ['Receipt R-1043'], live: ['Handover note'], webapp: ['Invoice INV-1044'], receipt3: ['Receipt R-1044'] }[step] || [];
  return C.build(step, b, { url: '#', docs: names.map(name => ({ name })), who: { name: 'The director who signs', title: 'Director' }, address: '' });
}

let mailOwner = null;
// deps: tell(emails, note) · send(message, from) → { sent, errors, unsure } · owner(booking, email) an email to the owner when a client joined SnapStudio
function init(s, deps = {}) { store = s; if (deps.tell) tell = deps.tell; if (deps.send) send = deps.send; if (deps.owner) mailOwner = deps.owner; if (deps.clock) clock = deps.clock; if (deps.ready) ready0 = deps.ready; P.init(s); PAY.init(s, tell); }
function run(s, deps) { init(s, deps); if (timer) return; timer = setInterval(tick, 30e3); timer.unref(); setTimeout(tick, 12e3).unref(); }
module.exports = { No, init, run, tick, on, paused, canOpen, usual, start, signAgreement, signLetter, money, things, ready, live, pics, webapp, change, snapIn, answered, hold, close, mailAgain, yes, clientSign, asked, happy, joined, another, said, ofQuote, wrote, replied, view, list, count, isStore, gates, todo, facts, words, compose, waitsFor, wanted, url, page, people, credits, PICTURES, NAMED, web, sampleMail, _clock: f => { clock = f; } };

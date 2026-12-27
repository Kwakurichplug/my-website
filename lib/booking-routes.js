'use strict';
// The addresses for bookings: /c/… for the client, /admin/bookings… and /admin/client-emails… for the directors.
// server.js hands over a request it knows is for here; everything it needs from the server comes in `h`.
const J = require('./bookings'), T = require('./team'), SG = require('./signing'), P = require('./papers'), PAY = require('./pay-details'), WHO = require('./who'), C = require('./client-mails'), sec = require('./security');
const STEPS = require('../content/booking-steps'), V = require('../views/bookings'), CV = require('../views/client');
const NC = { 'Cache-Control': 'no-store', 'X-Robots-Tag': 'noindex, nofollow', 'Referrer-Policy': 'same-origin' };
const ID = '([a-f0-9]{24})', one = v => (Array.isArray(v) ? v[0] : v ?? '').toString();
const enc = encodeURIComponent, PDF = name => ({ ...NC, 'Cache-Control': 'private, no-store', 'Content-Disposition': `inline; filename="${name.replace(/[^A-Za-z0-9 -]/g, '')}.pdf"` });
const MAILBOX = { ...NC, 'X-Frame-Options': 'SAMEORIGIN', 'Content-Security-Policy': "sandbox; default-src 'none'; style-src 'unsafe-inline'; img-src 'self' https://maplejourney.tech; frame-ancestors 'self'" };

// ---------- the client ----------
const CLIENT = /^\/c\/([A-Za-z0-9_-]{32})(?:\/(pictures|paper\/([a-z0-9]{3,12})))?$/, CLIENT_POST = /^\/c\/([A-Za-z0-9_-]{32})\/(yes|sign|happy|change|joined|year)$/;
async function draw(h, j, o = {}) {
  const { lead } = await h.store.getLead(j.lead_id), b = await J.facts(j, lead), sent = (await h.store.listJourneyMails(j.id)).filter(m => m.status === 'sent').map(m => m.step);
  // A paper shows here once the email that carries it has gone.
  const CARRIER = { quote: 'quote', order: 'agreement', agreement: 'agreement', signed: 'signed', invoice1: 'signed', receipt1: 'receipt1', letter: 'welcome', checklist: 'welcome', invoice2: 'pay2', receipt2: 'receipt2', handover: 'live', invoice3: 'webapp', receipt3: 'receipt3' };
  const docs = (await h.store.listJourneyDocs(j.id)).filter(d => CARRIER[d.kind] && sent.includes(CARRIER[d.kind]) && !(d.kind === 'agreement' && sent.includes('signed')));
  const w = j.state === 'agreement_sent' ? await J.words(j) : null;
  return CV.page({ j, b, t: j.token, docs, w, mark: w ? P.fingerprint(w) : '', asked: !!j.data.year_asked && !j.data.again && !j.data.year_ended, ...o });
}
async function clientGet(req, res, h, { p, q }) {
  const m = CLIENT.exec(p), j = m && h.ready() ? await h.store.journeyByToken(m[1]) : null; if (!j) return h.gone(req, res);
  if (!sec.rateLimit('cj:' + h.ip(req), 300, 3600e3)) return h.send(req, res, 429, 'Please try again in a little while.', 'text/plain; charset=utf-8');
  const team = !!h.user(req);
  if (m[3]) {
    const sent = (await h.store.listJourneyDocs(j.id)).some(d => d.kind === m[3] && d.kind !== 'words'), d = sent ? await h.store.journeyDoc(j.id, m[3]) : null;
    return d ? h.send(req, res, 200, Buffer.from(d.body), 'application/pdf', PDF(d.name)) : h.gone(req, res);
  }
  if (m[2] === 'pictures') { const { lead } = await h.store.getLead(j.lead_id); return h.send(req, res, 200, String(CV.pictures({ j, b: await J.facts(j, lead), t: j.token, done: !!q.done, team })), undefined, NC); }
  return h.send(req, res, 200, String(await draw(h, j, { team, note: q.ok === 'signed' ? 'You’ve signed. Thank you.' : q.ok === 'yes' ? 'Thank you. Your agreement is on its way by email, and it’s here too.' : '' })), undefined, NC);
}
async function clientPost(req, res, h, { p }) {
  const m = CLIENT_POST.exec(p), j = m && h.ready() ? await h.store.journeyByToken(m[1]) : null; if (!j) return h.gone(req, res);
  if (!h.same(req)) return h.send(req, res, 403, 'Forbidden', 'text/plain'); if (!sec.rateLimit('cjp:' + h.ip(req), 40, 3600e3)) return h.send(req, res, 429, 'Too many tries. Please wait an hour, or message us on WhatsApp.', 'text/plain; charset=utf-8');
  const f = await h.body(req, 300 * 1024), from = h.from(req), base = '/c/' + j.token;
  try {
    // Nobody on our side answers or signs for a client.
    if (h.user(req)) throw new J.No('You’re signed in to the portal, so you can look, but only the client can answer here.');
    if (m[2] === 'yes') { await J.yes(j, Object.fromEntries(Object.entries(f).map(([k, v]) => [k, one(v)])), from); return h.redirect(res, base + '?ok=yes'); }
    if (m[2] === 'sign') { let s = null; try { s = JSON.parse(one(f.signature)); } catch {} await J.clientSign(j, { signature: s, read: one(f.read) === '1', agree: one(f.agree) === '1', mark: one(f.mark) }, from); return h.redirect(res, base + '?ok=signed'); }
    if (m[2] === 'happy') { await J.happy(j, from); return h.redirect(res, base); }
    if (m[2] === 'change') { await J.asked(j, one(f.text), from); return h.redirect(res, base); }
    if (m[2] === 'joined') { await J.joined(j, one(f.email), from); return h.redirect(res, base + '/pictures?done=1'); }
    await J.another(j, one(f.say), from); return h.redirect(res, base);
  } catch (e) {
    if (!(e instanceof J.No)) { console.error('[bookings] client', e.message); e = { message: 'That didn’t go through. Please try again in a minute, or message us on WhatsApp.' }; }
    const now = await h.store.journeyByToken(m[1]);
    if (m[2] === 'joined') { const { lead } = await h.store.getLead(now.lead_id); return h.send(req, res, 422, String(CV.pictures({ j: now, b: await J.facts(now, lead), t: now.token, error: e.message })), undefined, NC); }
    return h.send(req, res, 422, String(await draw(h, now, { error: e.message, f: Object.fromEntries(Object.entries(f).map(([k, v]) => [k, one(v).slice(0, 3000)])) })), undefined, NC);
  }
}

// ---------- the directors ----------
const see = step => J.sampleMail(step);
async function adminGet(req, res, h, { p, q, user }) {
  if (!J.canOpen(user) || !h.ready()) return h.redirect(res, '/admin');
  const own = T.isOwner(user), flash = one(q.flash).slice(0, 300), error = one(q.error).slice(0, 300); user.signs = SG.canSign(user);
  if (p === '/admin/bookings') return h.html(req, res, V.list({ user, rows: await J.list(), on: J.on(), paused: J.paused(), flash, error, own }), 200, NC);
  if (p === '/admin/client-emails') return h.html(req, res, V.settings({ user, own, canSign: user.signs, s: T.settings(), gates: J.gates(), pack: await P.pack(), credits: J.credits(), flash, error, names: P.NAMES, who: J.people }), 200, NC);
  let m = /^\/admin\/client-emails\/see\/([a-z0-9]{3,12})(\/body)?$/.exec(p); if (m && STEPS.step(m[1])) { const e = see(m[1]); return m[2] ? h.send(req, res, 200, e.html, undefined, MAILBOX) : h.html(req, res, V.see({ user, step: STEPS.step(m[1]), subject: e.subject }), 200, NC); }
  m = /^\/admin\/client-emails\/paper\/([a-z]{3,12})$/.exec(p); if (m) { const f = await P.sample(m[1]); return f ? h.send(req, res, 200, f, 'application/pdf', PDF(m[1])) : h.redirect(res, '/admin/client-emails#papers'); }
  m = new RegExp(`^/admin/bookings/mail/${ID}(/body)?$`).exec(p); if (m) { const x = await h.store.journeyMail(m[1]); if (!x || !x.html) return h.redirect(res, '/admin/bookings'); return m[2] ? h.send(req, res, 200, x.html, undefined, MAILBOX) : h.html(req, res, V.mail({ user, m: x, j: await h.store.getJourney(x.journey_id) }), 200, NC); }
  m = new RegExp(`^/admin/bookings/${ID}(?:/(sign|letter\\.pdf|paper/([a-z0-9]{3,12})))?$`).exec(p); const x = m && await J.view(m[1]); if (!x) return h.redirect(res, '/admin/bookings');
  if (m[3]) { const d = m[3] !== 'words' && await h.store.journeyDoc(x.j.id, m[3]); return d ? h.send(req, res, 200, Buffer.from(d.body), 'application/pdf', PDF(d.name)) : h.redirect(res, '/admin/bookings/' + x.j.id); }
  if (m[2] === 'letter.pdf') { const pack = await P.pack(); return pack ? h.send(req, res, 200, await P.letter(pack, x.b, { name: user.name, title: 'Director', day: x.b.today, shape: null }), 'application/pdf', PDF('Welcome letter')) : h.redirect(res, '/admin/bookings/' + x.j.id); }
  if (m[2] === 'sign') {
    if (!['client_signed', 'letter'].includes(x.j.state)) return h.redirect(res, `/admin/bookings/${x.j.id}?flash=${enc('This one is signed already.')}`); if (!user.signs) return h.redirect(res, `/admin/bookings/${x.j.id}?error=${enc('Only the directors sign for the company.')}`);
    const letter = x.j.state === 'letter', w = letter ? null : await J.words(x.j), c = letter ? null : { ...x.j.data.client, ...SG.open({ id: 'booking:' + x.j.id, email: 'client' }, x.j.data.client.sealed) };
    return h.html(req, res, V.sign({ user, j: x.j, b: x.b, w, mark: w ? P.fingerprint(w) : 'letter', client: c, mine: user.by_link ? null : await SG.mine(user), error }), 200, NC);
  }
  return h.html(req, res, V.one({ user, x, on: J.on(), flash, error, copy: J.url(x.j) }), 200, NC);
}
async function adminPost(req, res, h, { p, user }) {
  if (!J.canOpen(user) || !h.ready()) return h.redirect(res, '/admin');
  const own = T.isOwner(user), go = (to, msg, bad) => h.redirect(res, `${to}${msg ? `${to.includes('?') ? '&' : '?'}${bad ? 'error' : 'flash'}=${enc(msg)}` : ''}`), from = h.from(req);
  if (p === '/admin/client-emails/papers') {
    const say = (c, o) => h.send(req, res, c, JSON.stringify(o), 'application/json; charset=utf-8', NC); if (!own) return say(403, { error: 'Only the owner puts the papers in.' });
    let raw; try { raw = await h.raw(req, 12 * 1024 * 1024); } catch { return say(413, { error: 'This file is too big. Please choose maple-journey-papers.json.' }); }
    const r = await P.savePack(raw.toString('utf8'), user.email); if (r.error) return say(422, r); const k = await P.pack(0); await h.store.setSetting('cm_papers', { sha: r.sha, at: new Date().toISOString(), season: !!k.season }); await T.refresh(); return say(200, { ok: true });
  }
  if (p === '/admin/client-emails') {
    const f = await h.body(req, 16 * 1024), d = one(f.do), put = (k, v) => h.store.setSetting(k, v), done = async (msg, at = '') => { await T.refresh(); return h.redirect(res, `/admin/client-emails?flash=${enc(msg)}${at}`); }, name = String(user.name).split(' ')[0];
    if (d === 'pause' || d === 'resume') { if (!J.on()) return go('/admin/client-emails'); await put('cm_paused', d === 'pause'); await h.notify(J.people().filter(e => e !== user.email), { kind: 'signature', tag: 'cm', urgent: true, link: '/admin/client-emails', title: d === 'pause' ? 'All client emails are paused' : 'Client emails go out again', body: `${name} did this.` }); return done(d === 'pause' ? 'Paused. Nothing goes out.' : 'They go out again.'); }
    if (d === 'pay') { const r = await PAY.answer(user, one(f.yes) === '1'); return r.error ? go('/admin/client-emails', r.error, true) : done(one(f.yes) === '1' ? 'Agreed. New invoices show these details.' : 'Noted. Nothing changed for clients.', '#pay'); }
    if (!own) return go('/admin/client-emails', 'Only the owner changes this.', true);
    if (d === 'on' || d === 'off') { await put('cm_on', d === 'on'); await put('cm_paused', false); await h.notify(J.people().filter(e => e !== user.email), { kind: 'signature', tag: 'cm', link: '/admin/bookings', title: `Client emails are ${d}`, body: `${name} turned them ${d}.` }); return done(d === 'on' ? 'Client emails are on. Open a store request to start a booking.' : 'Client emails are off. Nothing goes to any client.'); }
    if (d === 'cert') { await put('cm_cert', one(f.yes) === '1'); return done(one(f.yes) === '1' ? 'Good. Agreements, invoices and receipts can go now.' : 'Agreements, invoices and receipts wait again.', '#cert'); }
    if (d === 'pictures') { const n = Math.floor(+one(f.credits)); if (!(n >= 0 && n < 1e6)) return go('/admin/client-emails', 'Please type how many credits are left.', true); await put('snap_on', one(f.on) === '1'); await put('snap_credits', n); return done('Saved.', '#pictures'); }
    if (d === 'address') { await put('cm_address', one(f.address).replace(/\s+/g, ' ').trim().slice(0, 200)); return done('Saved.', '#address'); }
    if (d === 'who') {
      const r = await WHO.save(h.store, f, J.usual); // a change in who agrees payment details is never quiet
      if (r.agree) await h.notify([...new Set([...J.usual('agree'), ...J.people('agree')])].filter(e => e !== user.email), { kind: 'signature', tag: 'pay-who', urgent: true, link: '/admin/client-emails#who', title: 'Who agrees new payment details has changed', body: `${name} changed it on the Client emails page.` });
      return done('Saved. New alerts follow it from now on.', '#who');
    }
    if (d === 'speed') { const n = Math.floor(+one(f.n)); if (!(n >= 1 && n <= 400)) return go('/admin/client-emails', 'Please type a number from 1 to 400.', true); await put('cm_per_hour', n); return done('Saved.', '#speed'); }
    return go('/admin/client-emails');
  }
  const lead = new RegExp(`^/admin/leads/${ID}/booking$`).exec(p), mail = new RegExp(`^/admin/bookings/mail/${ID}$`).exec(p), m = new RegExp(`^/admin/bookings/${ID}/(sign|money|things|ready|live|pics|webapp|change|snap|answered|hold|close)$`).exec(p);
  const f = await h.body(req, 32 * 1024), here = lead ? `/admin/leads/${lead[1]}` : m ? `/admin/bookings/${m[1]}` : '/admin/bookings';
  try {
    if (lead) { const d = await h.store.getLead(lead[1]); if (!d) return h.gone(req, res); const j = await J.start(d.lead, user, { pack: one(f.pack), cur: one(f.cur), shop: one(f.shop) }); return go('/admin/bookings/' + j.id, 'Booking started. The quote goes out in a moment.'); }
    if (mail) { const id = await J.mailAgain(mail[1], user, one(f.do)); return go('/admin/bookings/' + id, one(f.do) === 'arrived' ? 'Good. The next steps go on.' : 'It goes out again in a moment.'); }
    if (!m) return h.gone(req, res); const [, id, act] = m; let say = 'Done. The email goes out in a moment.';
    if (act === 'sign') { const j = await h.store.getJourney(id); if (j && j.state === 'letter') { await J.signLetter(id, user, from); say = 'Signed. The welcome letter goes out in a moment.'; } else { if (one(f.read) !== '1') throw new J.No('Please read the agreement and tick the box.'); await J.signAgreement(id, user, one(f.mark), from); say = 'Signed. The signed copy and the first invoice go out in a moment.'; } }
    else if (act === 'money') await J.money(id, user, { n: one(f.n), amount: one(f.amount), how: one(f.how), ref: one(f.ref) }).then(() => { say = 'Done. The receipt goes out in a moment.'; });
    else if (act === 'things') { const j = await J.things(id, user, [].concat(f.t || []).map(String)); say = j.state === 'things' ? 'Saved.' : 'All six are in. They get their opening day in a moment.'; }
    else if (act === 'ready') await J.ready(id, user, one(f.link)); else if (act === 'live') { await J.live(id, user, one(f.address)); say = 'It’s open. Well done, all of you.'; } else if (act === 'pics') await J.pics(id, user, one(f.link)); else if (act === 'webapp') await J.webapp(id, user); else if (act === 'change') await J.change(id, user, one(f.text)); else if (act === 'snap') await J.snapIn(id, user); else if (act === 'close') await J.close(id, user);
    else if (act === 'answered') { await J.answered(id, user); say = 'Good. Their emails go on.'; } else { const how = one(f.how); if (!['', 'paused', 'stopped'].includes(how)) throw new J.No('Please try again.'); await J.hold(id, user, how); say = how === 'stopped' ? 'Stopped. No more emails go to them by themselves.' : how ? 'Paused. Their emails wait.' : 'Their emails go on.'; }
    return go(here, say);
  } catch (e) { if (!(e instanceof J.No)) { console.error('[bookings]', e.stack || e.message); e = { message: 'That didn’t go through. Nothing was sent. Please try again in a minute.' }; } return go(here + (m && m[2] === 'sign' && /read|signature|password|My signature/i.test(e.message) ? '/sign' : ''), e.message, true); }
}
const mine = p => p === '/admin/bookings' || p.startsWith('/admin/bookings/') || p === '/admin/client-emails' || p.startsWith('/admin/client-emails/') || new RegExp(`^/admin/leads/${ID}/booking$`).test(p);
module.exports = { clientGet, clientPost, adminGet, adminPost, mine, client: p => p.startsWith('/c/') };

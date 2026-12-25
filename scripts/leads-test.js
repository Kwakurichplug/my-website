'use strict';
// Checks that no website request is lost or forgotten (lib/lead-care.js) and that any promo reaches every director by name.
// Made-up people only, on a throwaway database. Nothing is sent: emails are written to a file.
//   DATABASE_URL=postgres://… node scripts/leads-test.js   (an empty test database; without it, a temporary file)
const { spawn } = require('child_process'); const os = require('os'), path = require('path'), fs = require('fs');
const { hashPassword } = require('../lib/security'); const PROMO = require('../content/promos');
const tmp = path.join(os.tmpdir(), `mj-leads-${process.pid}`), box = tmp + '-mail.jsonl', down = tmp + '-down', stub = tmp + '-stub.js', pw = 'made up words for a test';
fs.writeFileSync(box, '');
fs.writeFileSync(stub, `const n=require(${JSON.stringify(require.resolve('nodemailer'))}),fs=require('fs');n.createTransport=()=>({sendMail:async m=>{if(fs.existsSync(${JSON.stringify(down)}))throw Object.assign(new Error('refused'),{code:'EAUTH'});fs.appendFileSync(${JSON.stringify(box)},JSON.stringify({to:m.to,cc:m.cc,subject:m.subject,text:m.text})+'\\n');return {messageId:'x'}},verify:async()=>true,close(){}});`);
let fails = 0; const ok = (c, m) => { console.log((c ? 'PASS ' : 'FAIL ') + m); if (!c) fails++; };
const wait = ms => new Promise(r => setTimeout(r, ms)), mails = () => fs.readFileSync(box, 'utf8').trim().split('\n').filter(Boolean).map(l => JSON.parse(l));

async function care() {
  const CARE = require('../lib/lead-care'), T = require('../lib/team'); process.env.LEAD_SPOOL = tmp + '-spool';
  const rows = [], notes = [], told = [], sent = [], late = []; let dbUp = false, mailUp = false, retry = [], n = 0; const H = 3600e3, at0 = Date.UTC(2026, 11, 28, 15);
  T.settings().alert_hours = { from: 0, to: 24, tz: 'UTC' };
  const store = { createLead: async l => { if (!dbUp) throw new Error('database down'); const r = { id: 'id' + ++n, ref: 'MJ-' + n, status: 'NEW', created_at: new Date().toISOString(), ...l }; rows.push(r); return r; }, addNote: async (id, b) => notes.push([id, b]), setSetting: async (k, v) => { T.settings()[k] = v; },
    addMailRetry: async r => retry.push({ id: 'r' + retry.length, tries: 0, ...r }), dueMailRetries: async at => retry.filter(r => r.next_at <= at), bumpMailRetry: async (id, x) => { const r = retry.find(y => y.id === id); r.tries++; r.next_at = x; }, dropMailRetry: async id => { retry = retry.filter(r => r.id !== id); },
    getLead: async id => ({ lead: rows.find(r => r.id === id) }), overdueCandidates: async () => rows.filter(r => r.status === 'NEW' && !r.first_reply_at) };
  CARE.start(store, { tell: async (to, x) => told.push({ to, ...x }), people: () => ['a@x.co', 'b@x.co', 'c@x.co'], share: async () => {}, send: async (l, k) => { if (mailUp) sent.push([l.id, k]); return { sent: mailUp }; }, waitingEmail: async l => late.push(l.length) });
  const lead = (name, o = {}) => ({ type: 'CONTACT', name, email: name.toLowerCase() + '@example.com', ...o });

  for (let i = 0; i < 25; i++) CARE.keepAside(lead('Person' + i));
  ok(fs.readFileSync(tmp + '-spool', 'utf8').trim().split('\n').length === 25, '25 requests while the database is down are all kept');
  await CARE.saveAside(); ok(rows.length === 0 && fs.existsSync(tmp + '-spool'), 'still down: they stay kept');
  dbUp = true; await CARE.saveAside(); ok(rows.length === 25 && new Set(rows.map(r => r.name)).size === 25 && !fs.existsSync(tmp + '-spool'), 'back up: all 25 are saved, each once');
  ok(told.length === 25 && told[0].to.length === 3 && notes.length === 25, 'and all three directors are told about each');

  told.length = notes.length = 0; await CARE.mailAgain('id1', ['Team alert', 'Confirmation to visitor']);
  await CARE.retryMails(Date.now()); ok(sent.length === 0, 'an email that failed isn’t tried again at once'); let t = Date.now() + 6 * 60e3; await CARE.retryMails(t); ok(retry.length === 2 && retry[0].tries === 1, 'it is tried after five minutes, and again later if it still fails');
  mailUp = true; t += 20 * 60e3; await CARE.retryMails(t); ok(sent.length === 2 && retry.length === 0 && notes.length === 2, 'once it works each goes out once, and the request says so');
  mailUp = false; told.length = 0; await CARE.mailAgain('id2', ['Confirmation to visitor']); for (let i = 0; i < 10; i++) { t += 13 * H; await CARE.retryMails(t); } ok(retry.length === 0 && told.length === 1 && /never got our email/.test(told[0].title), 'after a day of trying, the directors are told to contact them');
  await CARE.mailAgain('id3', ['Confirmation to visitor']); rows[2].first_reply_at = 'x'; mailUp = true; sent.length = 0; await CARE.retryMails(t + H); ok(sent.length === 0 && retry.length === 0, 'someone answered meanwhile: no late confirmation');

  rows.length = told.length = 0; const add = (name, hours, o) => rows.push({ id: name, status: 'NEW', created_at: new Date(at0 - hours * H).toISOString(), ...lead(name, o) });
  add('Ama', 0.5); await CARE.remind(at0); ok(told.length === 0, 'no reminder in the first hour');
  add('Kojo', 5); add('Esi', 2, { promo: 'New Year store promo' }); add('Prof', 9, { type: 'PROFILE' }); add('Spam', 9, { spam: true }); add('Old', 24 * 20);
  await CARE.remind(at0); ok(told.length === 1 && told[0].to.length === 3 && told[0].title === '2 people are still waiting for a reply' && /Kojo, Esi/.test(told[0].body) && /5 hours/.test(told[0].body), 'then one reminder for everyone waiting, to all three');
  await CARE.remind(at0 + H); ok(told.length === 1, 'not again within three hours'); rows[1].first_reply_at = 'x'; await CARE.remind(at0 + 3.1 * H); ok(told.length === 2 && !/Kojo/.test(told[1].body), 'answered ones drop out');
  T.settings().alert_hours = { from: 0, to: 0, tz: 'UTC' }; await CARE.remind(at0 + 9 * H); ok(told.length === 2, 'quiet outside the hours the team chose'); T.settings().alert_hours = { from: 0, to: 24, tz: 'UTC' };
  rows.length = late.length = 0; const real = Date.now; rows.push({ id: 'z', status: 'NEW', ...lead('Late'), created_at: new Date(real() - 5 * 24 * H).toISOString() }); const day = real() + 100 * H; T.settings().lead_reminder = {}; await CARE.remind(day); await CARE.remind(day + 4 * H < Math.ceil(day / 864e5) * 864e5 ? day + 4 * H : day + 60e3); ok(late.length === 1 && late[0] === 1, 'over a business day: one email a day to everyone');
}

async function site() {
  const P = 3960 + Math.floor(Math.random() * 9), B = 'http://127.0.0.1:' + P, hash = hashPassword(pw), names = ['Elvis', 'Jeffery', 'Mishel'];
  const s = spawn(process.execPath, ['-r', stub, path.join(__dirname, '..', 'server.js')], { env: { ...process.env, PORT: String(P), NODE_ENV: 'development', DATA_FILE: tmp + '.json', LEAD_SPOOL: tmp + '-spool2', DATABASE_URL: process.env.DATABASE_URL || '', SESSION_SECRET: 'only-for-this-test', SMTP_HOST: 'mail.example.invalid', SMTP_USER: 'info@example.com', SMTP_PASS: 'x', MAILBOX_OFF: '1', ADMIN_OWNER: 'elvis@example.com', ADMIN_USERS: [...names, 'Admin'].map(n => `${n === 'Admin' ? n : n + ' Test'}|${n.toLowerCase()}@example.com|${hash}`).join(';') }, stdio: ['ignore', 'pipe', 'inherit'] });
  try {
    await new Promise(r => s.stdout.on('data', d => /\[apps\] listening/.test(d) && r()));
    const form = (o, h = {}) => ({ method: 'POST', redirect: 'manual', headers: { 'Content-Type': 'application/x-www-form-urlencoded', Origin: B, ...h }, body: new URLSearchParams(o) });
    const send = o => fetch(B + '/api/leads', form({ type: 'CONTACT', email: 'x@example.com', description: 'We would like to hear more about a website for our shop.', consent: 'yes', form_started: String(Date.now() - 60000), ...o }, { Accept: 'application/json' })).then(async r => r.status === 200 && (await r.json()).ok);
    const login = async n => ((await fetch(B + '/admin/login', form({ email: n.toLowerCase() + '@example.com', password: pw }))).headers.get('set-cookie') || '').split(';')[0];
    const id = PROMO.promos[0].id, name = PROMO.promos[0].name, page = await (await fetch(B + '/contact')).text();
    ok(/name="promo"/.test(page) && page.includes('data-promos'), 'every ordinary form can carry a promo');
    ok(/name="promo" value="abc"/.test(await (await fetch(B + '/start-a-project?promo=abc')).text()), 'a link with ?promo= fills it in, even without scripts');
    ok(await send({ name: 'Plain Person' }) && await send({ name: 'Promo Person', promo: id }) && await send({ name: 'Unknown Person', promo: 'no-such-promo' }), 'requests with, without and with an unknown promo are taken');
    await wait(1200); const m = mails();
    ok(['elvis', 'jeffery', 'mishel'].every(n => m.filter(x => /Plain Person/.test(x.subject)).some(x => (x.to + ',' + (x.cc || '')).includes(n + '@'))), 'the alert email for an ordinary request goes to all three directors');
    ok(m.filter(x => /Plain Person|Promo Person/.test(x.subject)).length === 2, 'one alert email for each');
    ok(m.some(x => /Promo Person/.test(x.subject) && x.text.includes(name)), 'the promo’s name is in the email');
    for (const n of names) {
      const cookie = await login(n), get = u => fetch(B + u, { headers: { cookie } }).then(r => r.text()), l = await get('/admin/mails?f=answer'), a = await get('/admin/notifications');
      ok(['Plain Person', 'Promo Person', 'Unknown Person'].every(x => l.includes(`<b>${x}</b>`)) && l.split(name + '</span>').length === 2, `${n}: sees all three under To answer, with the promo’s name on the right one`);
      ok(/Plain Person/.test(a) && a.includes(name + ': Promo Person'), `${n}: has an alert for each, and the promo’s says which promo`);
      const link = (l.match(/href="(\/admin\/leads\/[^"?]+)\?from=mails"[\s\S]{0,400}?<b>Plain Person<\/b>/) || [])[1]; ok(link && /Plain Person/.test(await get(link)), `${n}: can open and answer an ordinary request`);
    }
    fs.writeFileSync(down, ''); ok(await send({ name: 'Mail Down' }), 'with email down a request is still taken'); await wait(1200); fs.rmSync(down);
    const ck = await login('Mishel'), l2 = await fetch(B + '/admin/mails?f=answer', { headers: { cookie: ck } }).then(r => r.text()), li = (l2.match(/href="(\/admin\/leads\/[^"?]+)\?from=mails"[\s\S]{0,400}?<b>Mail Down<\/b>/) || [])[1];
    ok(li && /keep trying for a day/.test(await fetch(B + li, { headers: { cookie: ck } }).then(r => r.text())), 'and it says the emails will be tried again');
  } finally { s.kill(); }
}
care().then(site).then(() => done(), e => { console.error(e); fails++; done(); });
function done() { for (const x of ['.json', '-mail.jsonl', '-stub.js', '-down', '-spool', '-spool2']) fs.rmSync(tmp + x, { force: true }); console.log(fails ? `\n${fails} FAILED` : '\nRequests: ALL PASSED'); process.exit(fails ? 1 : 0); }

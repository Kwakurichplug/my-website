'use strict';
// Checks that promo requests reach the team: every request from both promo forms is saved once, carries the promo's
// name, the package and the design, and shows for each director under Mails, To answer, with an alert and an email.
// Made-up people only, on a throwaway database. Nothing is sent: emails are written to a file.
//   DATABASE_URL=postgres://postgres@127.0.0.1:5432/some_empty_test_database node scripts/promo-inbox-test.js
// Without DATABASE_URL it uses a temporary file.
const { spawn } = require('child_process'); const os = require('os'), path = require('path'), fs = require('fs');
const { hashPassword } = require('../lib/security'); const NY = require('../content/newyear'); const { DESIGNS } = require('../content/designs');
const tmp = path.join(os.tmpdir(), `mj-inbox-${process.pid}`), box = tmp + '-mail.jsonl', stub = tmp + '-stub.js', pw = 'made up words for a test';
fs.writeFileSync(box, '');
fs.writeFileSync(stub, `const n=require(${JSON.stringify(require.resolve('nodemailer'))});n.createTransport=()=>({sendMail:async m=>{require('fs').appendFileSync(${JSON.stringify(box)},JSON.stringify({to:m.to,cc:m.cc,subject:m.subject,text:m.text})+'\\n');return {messageId:'x'}},verify:async()=>true,close(){}});`);
const people = [['Elvis Test', 'elvis@example.com', 'owner'], ['Jeffery Test', 'jeffery@example.com', ''], ['Mishel Test', 'mishel@example.com', '']], hash = hashPassword(pw);
const PORT = 3970 + Math.floor(Math.random() * 9), B = 'http://127.0.0.1:' + PORT;
let fails = 0; const ok = (c, m) => { console.log((c ? 'PASS ' : 'FAIL ') + m); if (!c) fails++; };
const s = spawn(process.execPath, ['-r', stub, path.join(__dirname, '..', 'server.js')], { env: { ...process.env, PORT: String(PORT), NODE_ENV: 'development', DATA_FILE: tmp + '.json', DATABASE_URL: process.env.DATABASE_URL || '', SESSION_SECRET: 'only-for-this-test', SMTP_HOST: 'mail.invalid', SMTP_PORT: '587', SMTP_USER: 'info@example.com', SMTP_PASS: 'x', MAIL_FROM: 'info@example.com', LEAD_NOTIFY_TO: 'info@example.com', ADMIN_OWNER: 'elvis@example.com', ADMIN_USERS: people.map(p => `${p[0]}|${p[1]}|${hash}|Director|${p[2]}`).join(';') }, stdio: ['ignore', 'pipe', 'inherit'] });
const form = (o, h = {}) => ({ method: 'POST', redirect: 'manual', headers: { 'Content-Type': 'application/x-www-form-urlencoded', Origin: B, ...h }, body: new URLSearchParams(o) });
const wait = ms => new Promise(r => setTimeout(r, ms));

(async () => {
  await new Promise(r => s.stdout.on('data', d => /site on/.test(d) && r()));
  await wait(1500);
  const packs = [...NY.PROMO.packages.map(p => p.id), 'not-sure'], old = String(Date.now() - 60000), all = [];
  for (let i = 0; i < 40; i++) all.push({ promo: NY.PROMO.id, promo_form: 'book', package: packs[i % 4], design: i % 5 ? DESIGNS[i % DESIGNS.length].id : '', shop: `Test Shop ${i}`, name: `Booker Number${i}`, email: `booker${i}@example.com`, phone: '02400000' + String(i).padStart(2, '0'), country: i % 3 ? 'Ghana' : 'Canada', note: 'We sell cloth and bags', consent: 'yes', form_started: old });
  for (let i = 0; i < 15; i++) all.push({ promo: NY.PROMO.id, promo_form: NY.PARTNER, shop: `Test Riders ${i}`, name: `Partner Number${i}`, email: `partner${i}@example.com`, idea: 'We deliver around Tema every day and would like to work together.', consent: 'yes', form_started: old });
  const t0 = Date.now(), res = await Promise.all(all.map(o => fetch(B + '/api/leads', form(o, { Accept: 'application/json' })).then(async r => r.status === 200 && (await r.json()).ok)));
  ok(res.every(Boolean), `${all.length} requests sent at the same moment were all accepted (${Date.now() - t0} ms)`);
  await wait(2500);
  for (const p of people) {
    const r = await fetch(B + '/admin/login', form({ email: p[1], password: pw })), cookie = (r.headers.get('set-cookie') || '').split(';')[0], get = u => fetch(B + u, { headers: { cookie } }).then(x => x.text());
    const page = await get('/admin/mails?f=answer'), who = p[0].split(' ')[0];
    const seen = all.filter(o => page.split(`<b>${o.name}</b>`).length === 2).length;
    ok(seen === all.length, `${who}: Mails, To answer shows all ${all.length}, each once (${seen})`);
    ok(page.split(NY.PROMO.name + '</span>').length - 1 === all.length, `${who}: each one is marked “${NY.PROMO.name}”`);
    const link = (page.match(/href="(\/admin\/leads\/[^"?]+)\?from=mails"[\s\S]{0,400}?<b>Booker Number7<\/b>/) || [])[1];
    const d = link ? await get(link) : ''; const o = all[7], ds = DESIGNS.find(x => x.id === o.design), pk = NY.byId(o.package);
    ok(d.includes(NY.PROMO.name) && d.includes(pk ? pk.name : 'Not sure yet') && d.replace(/&amp;/g, '&').includes(ds.name), `${who}: a request opens with the promo, the package (${pk ? pk.name : 'not sure'}) and the design (${ds.name})`);
    const n = (await get('/admin/notifications')).match(/Booker Number|Partner Number/g) || [];
    ok(n.length === all.length, `${who}: one alert in the portal for each (${n.length})`);
  }
  const mail = fs.readFileSync(box, 'utf8').trim().split('\n').filter(Boolean).map(JSON.parse), alerts = mail.filter(m => /(New project|New message).*Number\d+/.test(m.subject));
  const got = o => alerts.filter(m => new RegExp(o.name + '\\b').test(m.subject)).length;
  ok(all.every(o => got(o) === 1), `one alert email for each request (${alerts.length})`);
  ok(alerts.every(m => m.text.includes(NY.PROMO.name)), 'every alert email carries the promo’s name');
  console.log('     alert emails go to: ' + [...new Set(alerts.map(m => [].concat(m.to, m.cc || []).join(' + ')))].join(' | '));
  const visitor = mail.filter(m => /booker\d+@|partner\d+@/.test([].concat(m.to).join()));
  ok(visitor.length === all.length, `each person gets one confirmation (${visitor.length})`);
  console.log(fails ? fails + ' failed' : 'promo inbox: all passed'); s.kill(); process.exit(fails ? 1 : 0);
})().catch(e => { console.error(e); s.kill(); process.exit(1); });

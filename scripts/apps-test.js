// Checks the alert line from our other apps (lib/apps.js): what is accepted, who hears, how often, and the page.
const crypto = require('crypto'); const fs = require('fs'); const os = require('os'); const path = require('path');
const { spawn } = require('child_process');
const KEY = 'k'.repeat(40); process.env.APP_ALERT_KEY_OPUSTACK = KEY; process.env.APP_ALERT_KEY_VISAHUB = 'v'.repeat(40); process.env.APP_ALERT_KEY_FLOCKER = 'short';
let fails = 0; const ok = (c, m) => { console.log((c ? 'PASS ' : 'FAIL ') + m); if (!c) fails++; };
const ref = x => crypto.createHash('sha256').update(String(x)).digest('hex').slice(0, 16);
const signed = (app, body, { key = KEY, at = Date.now(), raw = Buffer.from(JSON.stringify(body)) } = {}) => [{ 'x-mj-app': app, 'x-mj-time': String(at), 'x-mj-signature': crypto.createHmac('sha256', key).update(at + '.').update(raw).digest('hex') }, raw];

async function rules() {
  const AP = require('../lib/apps'), db = path.join(os.tmpdir(), `mj-apps-${process.pid}.json`);
  const { createStore } = require('../lib/store'); delete process.env.DATABASE_URL; process.env.DATA_FILE = db; const store = createStore(); await store.init();
  const told = [], mails = []; let mailUp = true;
  const team = [{ email: 'a@x.co', name: 'A One' }, { email: 'b@x.co', name: 'B Two' }, { email: 'c@x.co', name: 'C Three' }];
  const realTimeout = global.setTimeout; global.setTimeout = (f, ms, ...r) => ms === 3000 ? { unref() {} } : realTimeout(f, ms, ...r); // ticks are called by hand below
  AP.start(store, { tell: async (to, n) => told.push({ to, ...n }), people: () => team, mail: async (to, m) => { if (!mailUp) return { sent: false }; mails.push(m); return { sent: true }; } });
  const send = async (app, body, o) => (await AP.receive(...signed(app, body, o))).code;
  const w = (n, state = 'open') => ({ kind: 'withdrawal_request', ref: ref(n), state });

  ok(await send('opustack', w(1)) === 200, 'a signed alert is taken in');
  ok(await send('opustack', w(1), { key: 'z'.repeat(40) }) === 401, 'a wrong key is refused');
  ok(await send('opustack', w(1), { at: Date.now() - 6 * 60e3 }) === 401, 'an old message is refused');
  ok(await send('visahub', w(1)) === 401, 'one app can’t sign as another');
  ok(await send('flocker', { kind: 'new_booking', ref: ref(1), state: 'open' }, { key: 'short' }) === 401, 'a key that is too short counts as no key');
  ok(await send('constructor', w(1)) === 401 && await send('__proto__', w(1)) === 401, 'made-up app names are refused');
  const [h, raw] = signed('opustack', w(1)); ok((await AP.receive(h, Buffer.from(raw.toString().replace('open', 'done')))).code === 401, 'a changed message is refused');
  ok(await send('opustack', { ...w(1), name: 'Ama' }) === 400, 'anything extra, like a name, is refused');
  ok(await send('opustack', { ...w(1), kind: 'person_requested' }) === 400 && await send('opustack', { ...w(1), ref: 'MERCHANT-44' }) === 400, 'unknown kinds and readable references are refused');

  const T0 = Date.now(), at = m => T0 + m * 60e3, shift = async m => { const d = JSON.parse(fs.readFileSync(db)); for (const r of d.app_alerts) for (const k of ['opened_at', 'told_at', 'pinged_at', 'taken_at', 'mailed_at']) if (r[k]) r[k] = new Date(Date.parse(r[k]) - m * 60e3).toISOString(); fs.writeFileSync(db, JSON.stringify(d)); };
  require('../lib/team').settings().alert_hours = { from: 0, to: 24, tz: 'UTC' };
  await AP.tick(at(0));
  ok(told.length === 1 && told[0].to.length === 3 && told[0].title === 'OpusTack Pay: a business asked for a withdrawal' && told[0].urgent, 'all three directors hear about it at once');
  await send('opustack', w(1)); await AP.tick(at(0.5)); ok(told.length === 1, 'the same thing sent twice is told once');
  ok(mails.length === 0, 'the email waits a minute for others'); await shift(2); await AP.tick(at(1.5)); ok(mails.length === 1 && !/ref|[0-9a-f]{16}/.test(JSON.stringify(mails[0]).replace(/"subject"/, '')), 'then one email goes, with no reference in it');
  told.length = 0; for (let i = 100; i < 160; i++) await send('opustack', w(i)); for (let i = 0; i < 40; i++) await send('visahub', { kind: 'document_uploaded', ref: ref('d' + i), state: 'open' }, { key: 'v'.repeat(40) });
  await AP.tick(at(4)); ok(told.length === 2 && told.some(n => /60 withdrawals/.test(n.title)) && told.some(n => /40 clients’ documents/.test(n.title)), 'a hundred at once make one alert per app, not a hundred');
  await shift(2); await AP.tick(at(6)); ok(mails.length === 1, 'no second email within ten minutes'); await AP.tick(at(12)); ok(mails.length === 2 && /100 things/.test(mails[1].subject), 'the next email gathers all hundred');
  told.length = 0; const live = await store.liveAppAlerts(); await AP.act(team[1], live[0].id, 'take'); ok(await AP.act(team[2], live[0].id, 'take') === null, 'two people can’t both take the same one'); ok(await AP.act({ email: 'z@x.co' }, live[1].id, 'done') === null, 'someone who isn’t a director can’t act');
  for (const r of live.filter(r => r.kind === 'document_uploaded')) await AP.act(team[0], r.id, 'done');
  await shift(31); await AP.tick(); ok(told.length === 1 && /Still waiting: OpusTack Pay/.test(told[0].title) && /60 withdrawals/.test(told[0].body), 'the ones nobody took come back, without the one that was taken');
  await AP.tick(); ok(told.length === 1, 'a reminder isn’t repeated straight away');
  require('../lib/team').settings().alert_hours = { from: 0, to: 0, tz: 'UTC' }; await shift(500); told.length = 0; await AP.tick(); ok(told.length === 0, 'reminders keep to the hours the team chose');
  require('../lib/team').settings().alert_hours = { from: 0, to: 24, tz: 'UTC' };
  for (let i = 100; i < 160; i++) await send('opustack', w(i, 'done')); await AP.tick(); ok(told.length === 0 && (await store.liveAppAlerts()).length === 1, 'done in the app means no more reminders');
  await shift(25 * 60); await AP.tick(); ok(told.length === 1 && (await store.liveAppAlerts())[0].state === 'open', 'taken but not done after a day: everyone hears again');
  told.length = 0; mailUp = false; await send('opustack', w(7)); await AP.tick(Date.now() + 5 * 60e3); await shift(3); await AP.tick(Date.now() + 40 * 60e3); mailUp = true; const before = mails.length; await AP.tick(Date.now() + 60 * 60e3); ok(mails.length === before + 1, 'an email that didn’t go out is sent again later');
  await send('opustack', w(8)); await send('opustack', w(8, 'done')); told.length = 0; await AP.tick(Date.now() + 90 * 60e3); ok(!told.some(n => /asked for a withdrawal$/.test(n.title)), 'answered before the alert went out: nobody is bothered');
  ok(await send('opustack', w(1)) === 200, 'something done can be opened again');
  global.setTimeout = realTimeout; fs.unlinkSync(db);
}

async function site() {
  const { hashPassword } = require('../lib/security'); const PORT = 3998, BASE = `http://127.0.0.1:${PORT}`, db = path.join(os.tmpdir(), `mj-apps-site-${process.pid}.json`);
  const u = (n, e) => `${n}|${e}|${hashPassword('correct horse battery')}`;
  const srv = spawn(process.execPath, [path.join(__dirname, '..', 'server.js')], { env: { ...process.env, PORT: String(PORT), DATA_FILE: db, NODE_ENV: 'development', DATABASE_URL: '', SMTP_HOST: '', SESSION_SECRET: 's', ADMIN_OWNER: 'elvis@example.com', ADMIN_USERS: [u('Elvis Test', 'elvis@example.com'), u('Jeffery Test', 'jeffery@example.com'), u('Mishel Test', 'mishel@example.com'), u('Admin', 'admin@example.com')].join(';') }, stdio: ['ignore', 'pipe', 'inherit'] });
  await new Promise(r => srv.stdout.on('data', d => /\[apps\] listening/.test(d) && r()));
  try {
    const post = (app, body, o) => { const [h, raw] = signed(app, body, o); return fetch(BASE + '/api/apps/alert', { method: 'POST', headers: { 'Content-Type': 'application/json', ...h }, body: raw }); };
    const r = await post('opustack', { kind: 'id_check', ref: ref('s1'), state: 'open' }); ok(r.status === 200 && (await r.json()).ok === true, 'the live address answers ok');
    ok((await fetch(BASE + '/api/apps/alert', { method: 'POST', body: '{}' })).status === 401, 'an unsigned message gets 401');
    ok((await fetch(BASE + '/api/apps/alert', { method: 'POST', body: 'x'.repeat(5000) }).then(x => x.status, () => 413)) >= 400, 'a huge message is dropped');
    const login = async e => ((await fetch(BASE + '/admin/login', { method: 'POST', redirect: 'manual', headers: { 'Content-Type': 'application/x-www-form-urlencoded', Origin: BASE }, body: new URLSearchParams({ email: e, password: 'correct horse battery' }) })).headers.get('set-cookie') || '').split(';')[0];
    for (const n of ['elvis', 'jeffery', 'mishel']) { const t = await (await fetch(BASE + '/admin/apps', { headers: { Cookie: await login(n + '@example.com') } })).text(); ok(/ID papers to check/.test(t) && /OpusTack Pay/.test(t) && !/undefined|\[object/.test(t), `${n} sees it on the page`); }
    ok((await fetch(BASE + '/admin/apps', { headers: { Cookie: await login('admin@example.com') } })).status === 404, 'the shared admin sign-in doesn’t');
    ok((await fetch(BASE + '/admin/apps', { redirect: 'manual' })).status === 303, 'signed out goes to sign-in');
    await new Promise(r => setTimeout(r, 4500)); const d = JSON.parse(fs.readFileSync(db)), n = d.notifications.filter(x => x.kind === 'app'); ok(n.length === 3 && new Set(n.map(x => x.user_email)).size === 3, 'each director has one alert in the portal');
    const ck = await login('mishel@example.com'), id = d.app_alerts[0].id, act = what => fetch(`${BASE}/admin/apps/${id}`, { method: 'POST', redirect: 'manual', headers: { Cookie: ck, Origin: BASE, 'Content-Type': 'application/x-www-form-urlencoded' }, body: 'do=' + what });
    await act('take'); ok(/Mishel has this/.test(await (await fetch(BASE + '/admin/apps', { headers: { Cookie: await login('elvis@example.com') } })).text()), 'the others see who took it');
    for (let i = 0; i < 40; i++) await post('opustack', { kind: 'withdrawal_request', ref: ref('many' + i), state: 'open' }); const big = await (await fetch(BASE + '/admin/apps', { headers: { Cookie: ck } })).text(); ok(big.split('asked for a withdrawal</b>').length === 11 && /And 30 more like these/.test(big), 'a rush shows ten and says how many more'); for (let i = 0; i < 40; i++) await post('opustack', { kind: 'withdrawal_request', ref: ref('many' + i), state: 'done' });
    await act('done'); ok(/Nothing is waiting/.test(await (await fetch(BASE + '/admin/apps', { headers: { Cookie: ck } })).text()), 'done clears the page');
  } finally { srv.kill(); try { fs.unlinkSync(db); } catch { } }
}
rules().then(site).then(() => { console.log(fails ? `\n${fails} FAILED` : '\nApp alerts: ALL PASSED'); process.exit(fails ? 1 : 0); }).catch(e => { console.error(e); process.exit(1); });

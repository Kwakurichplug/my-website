// Checks that phone alerts are accepted by every phone service: each request is built by the real web-push package and then
// judged by the rules Apple, Google, Mozilla and Microsoft publish. Nothing leaves this computer.
const crypto = require('crypto'), fs = require('fs'), os = require('os'), path = require('path');
const { spawn } = require('child_process');
const webpush = require('web-push');
let fails = 0; const ok = (c, m) => { console.log((c ? 'PASS ' : 'FAIL ') + m); if (!c) fails++; };

// The rule all four share (RFC 8030): 32 characters at most, from the URL-safe base64 set. Apple also has to be able to read it as base64.
const readable = t => t.length % 4 !== 1 && Buffer.from(t, 'base64url').toString('base64url') === t;
function judge(endpoint, headers) {
  const host = new URL(endpoint).hostname, apple = host === 'web.push.apple.com', t = headers.Topic, no = reason => ({ statusCode: 400, body: JSON.stringify({ reason }) });
  if (t !== undefined && (!/^[A-Za-z0-9_-]{1,32}$/.test(t) || (apple && !readable(t)))) return no('BadWebPushTopic');
  if (!(Number(headers.TTL) > 0)) return no('BadTtl');
  if (!['very-low', 'low', 'normal', 'high'].includes(headers.Urgency)) return no('BadUrgency');
  if (!/^(vapid|WebPush) /.test(headers.Authorization || '') || headers['Content-Encoding'] !== 'aes128gcm') return no('BadWebPushRequest');
  return null;
}
const PHONES = { iphone: 'https://web.push.apple.com/', android: 'https://fcm.googleapis.com/fcm/send/', firefox: 'https://updates.push.services.mozilla.com/wpush/v2/', windows: 'https://wns2-by3p.notify.windows.com/w/?token=' };
const device = (kind, who = '') => { const e = crypto.createECDH('prime256v1'); e.generateKeys(); return { endpoint: PHONES[kind] + kind + '-' + who, keys: { p256dh: e.getPublicKey('base64url'), auth: crypto.randomBytes(16).toString('base64url') } }; };
// Stands in for the network: the real package still checks, encrypts and signs every request.
function standIn(record, strict = () => null) {
  webpush.sendNotification = async (sub, body, options) => {
    const r = webpush.generateRequestDetails(sub, body, options), bad = strict(r) || judge(r.endpoint, r.headers);
    record({ to: r.endpoint, topic: r.headers.Topic, urgency: r.headers.Urgency, payload: JSON.parse(body), refused: bad ? JSON.parse(bad.body).reason : '' });
    if (bad) throw Object.assign(new Error('Received unexpected response code'), bad);
    return { statusCode: 201 };
  };
}

// Loaded into the portal below, so a whole portal can be tried without a real phone.
if (process.env.PUSH_TEST_LOG) standIn(x => fs.appendFileSync(process.env.PUSH_TEST_LOG, JSON.stringify(x) + '\n'));
else (async () => {
  const keys = webpush.generateVAPIDKeys(); process.env.VAPID_PUBLIC_KEY = keys.publicKey; process.env.VAPID_PRIVATE_KEY = keys.privateKey;
  const P = require('../lib/push'), hex = n => crypto.randomBytes(n).toString('hex');
  let sent = []; standIn(x => sent.push(x));
  const all = Object.keys(PHONES).map(k => device(k)), store = { gone: [], listPushSubs: async () => all, removePushSub: async e => store.gone.push(e) };

  // Every tag the portal uses, with ids of the real length.
  const tags = ['test', 'call-test', 'call-' + hex(8), 'mail-' + hex(12), 'mails-health', 'waiting', 'app-opustack', 'app-visahub', 'signature-saved', 'signature-cleared', 'signature-password', 'signature-moved', 'signers-' + hex(12), 'ready-' + hex(12), 'book-sold-' + Date.now(), '-admin-leads-' + hex(12), '-admin-quotes-' + hex(12), '-admin-guide-ask', '-admin-team', '📞'];
  const old = t => String(t).replace(/[^A-Za-z0-9_-]/g, '').slice(0, 32);
  ok(['call-test', 'call-' + hex(8), 'mail-' + hex(12)].every(t => !readable(old(t))) && ['test', 'app-opustack', 'waiting'].every(t => readable(old(t))), 'the rule explains what was refused before: calls and new emails, not the plain test');
  let bad = []; for (const tag of tags) { sent = []; const r = await P.sendTo(store, 'x', { title: 'T', body: 'B', tag }); if (r.sent !== 4 || sent.length !== 4 || sent.some(s => s.refused || String(s.topic).length !== 32 || s.payload.tag !== tag)) bad.push(tag); }
  ok(!bad.length, `all ${tags.length} kinds of alert are accepted for iPhone, Android, Firefox and Windows, first time ${bad.join(' ')}`);
  bad = []; for (let n = 0; n <= 200; n++) { sent = []; const r = await P.sendTo(store, 'x', { title: 'T', tag: 'a'.repeat(n) }); if (r.sent !== 4 || sent.length !== 4) bad.push(n); }
  ok(!bad.length, 'a tag of any length, also none, is accepted');
  ok(P.topicOf('call-1') === P.topicOf('call-1') && new Set(tags.map(P.topicOf)).size === tags.length, 'the same call keeps one label, so a newer alert replaces the older one, and no two kinds share a label');

  sent = []; standIn(x => sent.push(x), r => r.headers.Topic && r.endpoint.includes('apple') ? { statusCode: 400, body: '{"reason":"BadWebPushTopic"}' } : null);
  let r = await P.sendTo(store, 'x', { title: 'T', tag: 'call-1' });
  ok(r.sent === 4 && sent.length === 5 && sent.filter(s => s.to.includes('apple')).map(s => s.topic === undefined).join() === 'false,true', 'if Apple ever refuses a label again, the alert still goes, without it');
  const warn = console.warn, said = []; console.warn = (...a) => said.push(a.join(' '));
  sent = []; standIn(x => sent.push(x), q => q.endpoint.includes('apple') ? { statusCode: 400, body: '{"reason":"BadJwtToken"}' } : q.endpoint.includes('fcm') ? { statusCode: 410, body: '{"reason":"gone"}' } : null);
  r = await P.sendTo(store, 'x', { title: 'T', tag: 'call-1' }); console.warn = warn;
  ok(r.sent === 2 && sent.length === 4 && store.gone.length === 1 && store.gone[0].includes('fcm'), 'any other refusal is not repeated, one phone never stops the others, and a phone that is gone is taken off');
  ok(said.length === 1 && /400 web\.push\.apple\.com .*BadJwtToken/.test(said[0]) && !said[0].includes('iphone-'), 'the log says which phone service refused and why, never the phone’s own address');

  await portal(keys);
  console.log(fails ? `${fails} FAILED` : 'Phone alerts: ALL PASSED'); process.exit(fails ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });

// A whole portal with three directors, each with an iPhone and one other device.
async function portal(keys) {
  const { hashPassword } = require('../lib/security'), PORT = 3963, B = 'http://127.0.0.1:' + PORT, KEY = 'k'.repeat(40), tmp = path.join(os.tmpdir(), `mj-push-${process.pid}`), db = tmp + '.json', log = tmp + '.log';
  const team = ['Ama', 'Kofi', 'Esi'], mail = n => n.toLowerCase() + '@example.com', other = ['android', 'firefox', 'windows'], wait = ms => new Promise(f => setTimeout(f, ms)); fs.writeFileSync(log, '');
  const s = spawn('node', ['-r', __filename, path.join(__dirname, '..', 'server.js')], { env: { ...process.env, PUSH_TEST_LOG: log, PORT, DATA_FILE: db, NODE_ENV: 'development', DATABASE_URL: '', SMTP_HOST: '', SESSION_SECRET: 'push-test', VAPID_PUBLIC_KEY: keys.publicKey, VAPID_PRIVATE_KEY: keys.privateKey, APP_ALERT_KEY_OPUSTACK: KEY, ADMIN_OWNER: mail(team[0]), ADMIN_USERS: team.map(n => `${n} Test|${mail(n)}|${hashPassword('correct horse battery')}`).join(';') } });
  let out = ''; s.stdout.on('data', d => out += d); s.stderr.on('data', d => out += d);
  try {
    for (let i = 0; i < 60 && !/on :/.test(out); i++) await wait(250); await wait(800);
    const post = (u, body, cookie, type = 'application/json') => fetch(B + u, { method: 'POST', redirect: 'manual', headers: { Origin: B, 'Content-Type': type, ...(cookie ? { Cookie: cookie } : {}) }, body });
    const seen = () => fs.readFileSync(log, 'utf8').trim().split('\n').filter(Boolean).map(l => JSON.parse(l)), clear = () => fs.writeFileSync(log, '');
    const both = l => team.every((n, i) => ['iphone', other[i]].every(k => l.some(x => x.to.endsWith(k + '-' + n) && !x.refused)));
    const cookies = []; for (const [i, n] of team.entries()) {
      const c = ((await post('/admin/login', new URLSearchParams({ email: mail(n), password: 'correct horse battery' }), '', 'application/x-www-form-urlencoded')).headers.get('set-cookie') || '').split(';')[0]; cookies.push(c);
      for (const k of ['iphone', other[i]]) await post('/admin/push/subscribe', JSON.stringify({ subscription: device(k, n) }), c);
    }
    let j = await (await post('/admin/push/test-call', '{}', cookies[0])).json(), l = seen();
    ok(j.sent === 2 && l.length === 2 && !l.some(x => x.refused) && l[0].payload.call, 'in a running portal: the test call that failed on Dec 25 now rings the iPhone and the other phone');
    clear(); j = await (await post('/admin/push/test', '{}', cookies[1])).json(); ok(j.sent === 2 && !seen().some(x => x.refused), 'the plain test still arrives');
    clear(); const raw = JSON.stringify({ kind: 'withdrawal_request', ref: 'a'.repeat(16), state: 'open' }), t = String(Date.now());
    const a = await fetch(B + '/api/apps/alert', { method: 'POST', body: raw, headers: { 'X-MJ-App': 'opustack', 'X-MJ-Time': t, 'X-MJ-Signature': crypto.createHmac('sha256', KEY).update(t + '.' + raw).digest('hex') } });
    for (let i = 0; i < 40 && !both(seen()); i++) await wait(250); l = seen();
    ok(a.status === 200 && both(l) && l.length === 6, 'an alert from another app reaches all three directors, on both their phones, once each');
    clear(); await post('/api/leads', new URLSearchParams({ type: 'CONTACT', name: 'Made Up', email: 'made.up@example.com', phone: '0240000000', description: 'We would like to hear more about a website for our shop.', consent: 'yes', form_started: String(Date.now() - 60e3) }), '', 'application/x-www-form-urlencoded');
    for (let i = 0; i < 40 && !both(seen()); i++) await wait(250); l = seen();
    ok(both(l) && !l.some(x => x.refused), 'a website request reaches all three directors, on both their phones');
    ok(!/\[push\] failed/.test(out), 'the portal’s log shows no refused alert');
  } finally { s.kill(); for (const f of [db, log]) fs.rmSync(f, { force: true }); }
}

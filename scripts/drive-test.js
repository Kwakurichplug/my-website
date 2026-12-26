'use strict';
// The drivers page: it stays shut until every fact is set, checks the form, and hands an application over signed. No outside site is touched.
const http = require('http'), crypto = require('crypto');
let n = 0, bad = 0; const ok = (c, m) => { n++; if (!c) { bad++; console.error('FAIL', m); } };
const SET = { DRIVE_LIVE: '1', DRIVE_COMPANY: 'Sample Company', DRIVE_PAY: 'Sample pay', DRIVE_SHIFTS: 'Sample shifts', DRIVE_KEEP_MONTHS: '12', DRIVE_CONTACT: 'team@example.com' };
(async () => {
  const got = []; let answer = 200;
  const other = http.createServer((q, r) => { let b = ''; q.on('data', d => { b += d; }); q.on('end', () => { got.push({ h: q.headers, b, m: q.method }); r.statusCode = answer; r.setHeader('content-type', 'application/json'); r.end(JSON.stringify(answer === 200 ? { ok: true, open: true } : { ok: false })); }); });
  await new Promise(r => other.listen(0, '127.0.0.1', r));
  Object.assign(process.env, SET, { DRIVE_SEND_TO: `http://127.0.0.1:${other.address().port}/in` });
  const D = require('../content/drive'), L = require('../lib/drive'), V = require('../views/drive');
  ok(D.live(), 'open when everything is set');
  for (const k of Object.keys(SET).concat('DRIVE_SEND_TO')) { const v = process.env[k]; process.env[k] = ''; ok(!D.live(), 'shut without ' + k); process.env[k] = v; }
  const h = String(V.drivePage({})); ok(h.includes('Sample Company') && h.includes('Sample pay') && !h.includes('To be confirmed') && !/undefined|\[object/.test(h), 'the page is drawn with the facts and no gap');
  ok(!/\bSIN\b|date of birth|licence number/i.test(h.replace(/<[^>]+>/g, ' ')), 'it never asks for private papers'); ok(String(V.drivePage({ open: false })).includes('Applications are closed right now'), 'and says when it is closed');
  const good = { nonce: crypto.randomUUID(), name: ' Ama  Test ', phone: '416 555 0100', email: 'ama@example.com', area: 'Toronto', exp: 'one', services: ['DoorDash', 'Hacked'], times: ['Mon Day', 'Nope'], consent: true, lic: 'Yes', car: 'Yes', adult: 'Yes', work: 'Yes', idok: 'Yes', note: 'Hi' };
  const r = L.read(good); ok(!r.errors && r.a.name === 'Ama Test' && r.a.services.join() === 'DoorDash' && r.a.times.join() === 'Mon Day' && r.a.adult === true, 'a good form is cleaned');
  for (const [k, v] of [['name', 'A'], ['phone', '12'], ['email', 'x@y'], ['area', 'Mars'], ['exp', 'lots'], ['times', []], ['consent', 'yes'], ['adult', 'No'], ['work', 'Maybe']]) ok(L.read({ ...good, [k]: v }).errors?.[k], 'a wrong ' + k + ' is caught');
  const c = await L.send(r.a); const x = got[0], pub = crypto.createPublicKey({ key: Buffer.from(L.key().key, 'base64'), format: 'der', type: 'spki' });
  const text = ['page', x.h['x-desk-time'], 'POST', '/in', '', '', crypto.createHash('sha256').update(x.b).digest('hex')].join('\n');
  ok(c.code === 200 && crypto.verify(null, Buffer.from(text), pub, Buffer.from(x.h['x-desk-sig'], 'base64')), 'it goes over once, with a signature that checks out');
  answer = 423; ok((await L.send(r.a)).code === 423, 'closed on the other side is passed on'); answer = 500; let told = 0; L.start(null, async () => { told++; });
  const f = await L.send(r.a); ok(f.code === 502 && !f.body.ok && told === 1, 'a failure is never a thank-you, and the team is told');
  other.close(); console.log(`drive: ${n} checks, ${bad} failed`); process.exit(bad ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });

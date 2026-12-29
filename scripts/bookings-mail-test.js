'use strict';
// Client emails never go twice: the real mail package against a stand-in mail server on this computer that hangs up, refuses or
// stays silent at different moments. No email leaves this test.
const net = require('net'), nodemailer = require('nodemailer'), make = nodemailer.createTransport;
for (const k of Object.keys(process.env)) if (/^SMTP_|^MAIL_FROM/.test(k)) delete process.env[k];
Object.assign(process.env, { SMTP_HOST: '127.0.0.1', SMTP_USER: 'one@example.com', SMTP_PASS: 'x', SMTP_USER_2: 'two@example.com', SMTP_PASS_2: 'x' });
nodemailer.createTransport = o => make({ ...o, secure: false, requireTLS: false, ignoreTLS: true, connectionTimeout: 1500, greetingTimeout: 700, socketTimeout: 1400 }); // no certificate here, and short waits
let mode = 'ok', letters = 0, n = 0, bad = 0; const ok = (v, t) => { n++; if (!v) { bad++; console.log('FAIL ' + t); } }, open = new Set();
const srv = net.createServer(s => {
  open.add(s); s.on('close', () => open.delete(s)); s.on('error', () => {}); if (mode === 'silent') return; if (mode === 'greeting') return s.destroy(); s.write('220 here\r\n'); let buf = '', inside = false;
  s.on('data', d => { buf += d; for (;;) {
    if (inside) { const e = buf.indexOf('\r\n.\r\n'); if (e < 0) { if (mode === 'middle' && buf.length) s.destroy(); return; } letters++; buf = buf.slice(e + 5); inside = false; if (mode === 'after') return s.destroy(); if (mode === 'hangs') return; s.write(mode === 'spam' ? '554 no thank you\r\n' : '250 got it\r\n'); continue; }
    const i = buf.indexOf('\r\n'); if (i < 0) return; const l = buf.slice(0, i); buf = buf.slice(i + 2);
    if (/^EHLO/i.test(l)) s.write('250-here\r\n250 AUTH PLAIN\r\n'); else if (/^AUTH/i.test(l)) s.write(mode === 'login' ? '535 wrong password\r\n' : '235 welcome\r\n'); else if (/^RCPT/i.test(l)) s.write(mode === 'nobody' ? '550 nobody here\r\n' : '250 ok\r\n'); else if (/^DATA/i.test(l)) { inside = true; s.write('354 go on\r\n'); } else if (/^QUIT/i.test(l)) { s.write('221 bye\r\n'); s.end(); return; } else s.write('250 ok\r\n');
  } });
});
srv.listen(0, '127.0.0.1', async () => {
  process.env.SMTP_PORT = String(srv.address().port); const warn = console.warn, err = console.error; console.warn = console.error = () => {}; const pool = require('../lib/smtp-pool');
  const go = async (m, once = true) => { mode = m; letters = 0; const r = await pool.sendWithFallback({ to: 'abena@abena.example', subject: 'Your quote', text: 'Hello', html: '<p>Hello</p>', attachments: [{ filename: 'Quote.pdf', content: Buffer.from('%PDF-1.4 made up'), contentType: 'application/pdf' }] }, 'Maple Journey', 'Maple Journey', { once }); return { ...r, letters }; };
  let r = await go('ok'); ok(r.sent && r.letters === 1, 'a normal email goes, once');
  for (const [m, t] of [['after', 'the line drops right after the letter'], ['hangs', 'the server never answers after the letter'], ['middle', 'the line drops in the middle of the letter']]) { r = await go(m); ok(!r.sent && r.unsure === true && r.letters <= 1, `${t}: a person looks, and no second mailbox tries (${JSON.stringify(r)})`); }
  for (const [m, t] of [['spam', 'the server says no to the letter'], ['nobody', 'the server says no to the address'], ['login', 'the password is wrong'], ['greeting', 'the line drops before anything is said'], ['silent', 'the server says nothing at all']]) { r = await go(m); ok(!r.sent && (m === 'greeting' ? r.letters === 0 : !r.unsure), `${t}: it surely didn’t arrive, or nothing left (${JSON.stringify(r)})`); }
  for (const s of open) s.destroy(); await new Promise(f => srv.close(f)); r = await go('ok'); ok(!r.sent && !r.unsure, 'no server at all: it’s simply tried again later ' + JSON.stringify(r));
  console.warn = warn; console.error = err; console.log(`bookings, never twice: ${n - bad} of ${n} checks passed`); process.exit(bad ? 1 : 0);
});

'use strict';
// SMTP accounts with automatic fallback.
// Primary: SMTP_USER / SMTP_PASS. Fallbacks: SMTP_USER_2 / SMTP_PASS_2 … SMTP_USER_9 / SMTP_PASS_9,
// tried in order. All share SMTP_HOST / SMTP_PORT. An account that fails is skipped for
// COOLDOWN_MS so one bad login doesn't slow every send down.
// Microsoft 365 only lets a mailbox send as itself, so each account sends From its own address
// (with the MAIL_FROM display name) and replies still go where replyTo says.

const COOLDOWN_MS = 10 * 60 * 1000;
const env = process.env;

function accounts() {
  const list = [];
  for (let i = 1; i <= 9; i++) {
    const sfx = i === 1 ? '' : '_' + i;
    const user = (env['SMTP_USER' + sfx] || '').trim();
    const pass = env['SMTP_PASS' + sfx] || '';
    if (user && pass) list.push({ user, pass, label: user.split('@')[0] });
  }
  return list;
}

const transports = new Map();
const downUntil = new Map();
function transportFor(acc) {
  if (!transports.has(acc.user)) {
    const nodemailer = require('nodemailer');
    const port = Number(env.SMTP_PORT || 587);
    transports.set(acc.user, nodemailer.createTransport({
      host: env.SMTP_HOST, port, secure: port === 465, requireTLS: port !== 465,
      auth: { user: acc.user, pass: acc.pass },
      connectionTimeout: 15000, greetingTimeout: 10000, socketTimeout: 20000
    }));
  }
  return transports.get(acc.user);
}

// "Name <x@y>" → "Name"; plain address → ''
const displayName = from => { const m = /^\s*"?([^"<]*?)"?\s*<[^>]+>\s*$/.exec(from || ''); return m ? m[1].trim() : ''; };

const configured = () => !!env.SMTP_HOST && accounts().length > 0;

async function sendWithFallback(msg, fallbackName) {
  const list = accounts();
  const now = Date.now();
  // Healthy accounts first, then ones in cooldown as a last resort.
  const ordered = [...list.filter(a => !(downUntil.get(a.user) > now)), ...list.filter(a => downUntil.get(a.user) > now)];
  const name = displayName(env.MAIL_FROM) || fallbackName;
  const errors = [];
  for (const acc of ordered) {
    try {
      await transportFor(acc).sendMail({ ...msg, from: name ? `${name} <${acc.user}>` : acc.user });
      downUntil.delete(acc.user);
      if (errors.length) console.warn(`[mail:fallback] sent via ${acc.label} after ${errors.length} failure(s)`);
      return { sent: true, via: acc.user };
    } catch (e) {
      downUntil.set(acc.user, Date.now() + COOLDOWN_MS);
      errors.push(`${acc.label}: ${e.code || ''} ${(e.response || e.message || '').toString().slice(0, 140)}`);
      console.warn(`[mail:fail] ${acc.label} ${e.code || ''} ${(e.response || e.message || '').toString().slice(0, 140)}`);
    }
  }
  console.error(`[mail:all-failed] to=${msg.to} subject=${JSON.stringify(msg.subject)} — ${errors.join(' | ')}`);
  return { sent: false, errors };
}

// Log which accounts can log in, once at start-up (visible in Railway deploy logs).
let lastVerify = null; // [[label, 'ok'|'fail', detail]] from the start-up check
const status = () => lastVerify;

async function verifyAll() {
  if (!configured()) { console.log('[mail:verify] SMTP not configured — emails are logged, not sent'); return []; }
  const out = [];
  for (const acc of accounts()) {
    try { await transportFor(acc).verify(); out.push([acc.label, 'ok', '']); console.log(`[mail:verify] ${acc.label} ok`); }
    catch (e) { downUntil.set(acc.user, Date.now() + COOLDOWN_MS); out.push([acc.label, 'fail', `${e.code || ''} ${(e.response || e.message || '').toString().slice(0, 60)}`]); console.warn(`[mail:verify] ${acc.label} FAILED ${e.code || ''} ${(e.response || e.message || '').toString().slice(0, 160)}`); }
  }
  lastVerify = out;
  return out;
}

module.exports = { accounts, configured, sendWithFallback, verifyAll, status };

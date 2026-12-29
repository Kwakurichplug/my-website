'use strict';
// SMTP accounts with automatic fallback.
// Primary: SMTP_USER / SMTP_PASS. Fallbacks: SMTP_USER_2 / SMTP_PASS_2 … SMTP_USER_9 / SMTP_PASS_9,
// tried in order. Each shares SMTP_HOST / SMTP_PORT unless it sets its own SMTP_HOST_n / SMTP_PORT_n
// (so a backup can live at a different provider). An account that fails is skipped for
// COOLDOWN_MS so one bad login doesn't slow every send down. If a port can't be reached
// (465 SSL ↔ 587 STARTTLS), the other one is tried automatically and remembered.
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
    const host = (env['SMTP_HOST' + sfx] || env.SMTP_HOST || '').trim();
    const port = Number(env['SMTP_PORT' + sfx] || env.SMTP_PORT || 587);
    if (user && pass && host) list.push({ user, pass, host, port, label: user.split('@')[0] });
  }
  return list;
}

// Personal mailboxes: SMTP_USER_<NAME> / SMTP_PASS_<NAME> (letters only, e.g. SMTP_USER_MISHEL).
// They are used only to send as that person; general mail uses the numbered pool above.
function personal() {
  const list = [];
  for (const k of Object.keys(env)) {
    const m = /^SMTP_USER_([A-Z]+)$/.exec(k); if (!m) continue;
    const user = (env[k] || '').trim().toLowerCase(); const pass = env['SMTP_PASS_' + m[1]] || '';
    const host = (env['SMTP_HOST_' + m[1]] || env.SMTP_HOST || '').trim();
    const port = Number(env['SMTP_PORT_' + m[1]] || env.SMTP_PORT || 587);
    if (user && pass && host) list.push({ user, pass, host, port, label: user.split('@')[0], personal: true });
  }
  return list;
}

const transports = new Map();
const downUntil = new Map();
const goodPort = new Map(); // user -> port that last worked
function transportFor(acc, port) {
  const key = acc.user + ':' + port;
  if (!transports.has(key)) {
    const nodemailer = require('nodemailer');
    transports.set(key, nodemailer.createTransport({
      host: acc.host, port, secure: port === 465, requireTLS: port !== 465,
      auth: { user: acc.user, pass: acc.pass },
      connectionTimeout: 15000, greetingTimeout: 10000, socketTimeout: 20000
    }));
  }
  return transports.get(key);
}
// Network-level failures (not a wrong password) are worth retrying on the other port.
const isConnErr = e => /ETIMEDOUT|ECONNECTION|ESOCKET|ECONNREFUSED|ECONNRESET|EDNS|ENOTFOUND|ETLS/.test(String(e && (e.code || e.message)));
const portsFor = acc => { const first = goodPort.get(acc.user) || acc.port; const alt = first === 465 ? 587 : first === 587 ? 465 : null; return alt ? [first, alt] : [first]; };
// Runs fn(transport) on the account's ports in turn; remembers the port that works.
async function withPorts(acc, fn, once = false) {
  let last;
  for (const port of portsFor(acc)) {
    try { const r = await fn(transportFor(acc, port)); if (port !== acc.port && goodPort.get(acc.user) !== port) console.warn(`[mail] ${acc.label}: port ${acc.port} unreachable, using ${port}`); goodPort.set(acc.user, port); return r; }
    catch (e) { last = e; if ((once && inFlight(e)) || !isConnErr(e)) throw e; }
  }
  throw last;
}
// For an email that must never go twice: did it surely not arrive? Yes when the server said no (it answers with a number), or when
// we never got as far as handing it over. The mail package reports a dropped line the same way before and after the letter itself,
// so anything else counts as "may have arrived", and a person looks before it goes again.
const refused = e => +e.responseCode >= 400, never = e => /ECONNREFUSED|EHOSTUNREACH|ENETUNREACH|EDNS|ENOTFOUND|EAI_AGAIN|ETLS|EAUTH|ENOAUTH|EOAUTH2|ECONFIG|EENVELOPE|ESTREAM|EMESSAGE|initiating TLS|Connection timeout|Greeting never received|Invalid greeting/i.test(`${e.code || ''} ${e.message || ''}`);
const inFlight = e => !!e && !refused(e) && !never(e);

// "Name <x@y>" → "Name"; plain address → ''
const displayName = from => { const m = /^\s*"?([^"<]*?)"?\s*<[^>]+>\s*$/.exec(from || ''); return m ? m[1].trim() : ''; };

const configured = () => accounts().length > 0 || personal().length > 0;

// once: for emails that must never go twice. An unsure ending is reported as unsure instead of being tried another way.
async function sendWithFallback(msg, fallbackName, forceName, { once = false } = {}) {
  const list = accounts();
  const now = Date.now();
  // Healthy accounts first, then ones in cooldown as a last resort.
  const ordered = [...list.filter(a => !(downUntil.get(a.user) > now)), ...list.filter(a => downUntil.get(a.user) > now)];
  const name = forceName || displayName(env.MAIL_FROM) || fallbackName;
  const errors = [];
  for (const acc of ordered) {
    try {
      await withPorts(acc, t => t.sendMail({ ...msg, from: name ? `${name} <${acc.user}>` : acc.user }), once);
      downUntil.delete(acc.user);
      if (errors.length) console.warn(`[mail:fallback] sent via ${acc.label} after ${errors.length} failure(s)`);
      return { sent: true, via: acc.user };
    } catch (e) {
      downUntil.set(acc.user, Date.now() + COOLDOWN_MS);
      errors.push(`${acc.label}: ${e.code || ''} ${(e.response || e.message || '').toString().slice(0, 140)}`);
      console.warn(`[mail:fail] ${acc.label} ${e.code || ''} ${(e.response || e.message || '').toString().slice(0, 140)}`);
      if (once && inFlight(e)) return { sent: false, unsure: true, errors };
    }
  }
  console.error(`[mail:all-failed] to=${msg.to} subject=${JSON.stringify(msg.subject)} — ${errors.join(' | ')}`);
  return { sent: false, errors };
}

// Send as a team member from their own mailbox. If that mailbox isn't set up or fails, send from
// the shared pool instead, under their name, with replies going to their mailbox.
async function sendAs(mailbox, msg, displayName) {
  const acc = personal().find(a => a.user === String(mailbox || '').toLowerCase());
  if (acc && !(downUntil.get(acc.user) > Date.now())) {
    try {
      await withPorts(acc, t => t.sendMail({ ...msg, from: displayName ? `${displayName} <${acc.user}>` : acc.user }));
      return { sent: true, via: acc.user, own: true };
    } catch (e) {
      downUntil.set(acc.user, Date.now() + COOLDOWN_MS);
      console.warn(`[mail:fail] ${acc.label} (personal) ${e.code || ''} ${(e.response || e.message || '').toString().slice(0, 140)} — falling back to shared mailbox`);
    }
  }
  if (!accounts().length) return { sent: false, errors: ['no shared mailbox configured'] };
  const r = await sendWithFallback({ ...msg, replyTo: msg.replyTo || mailbox || undefined }, null, displayName);
  return { ...r, own: false };
}

// Send from exactly this mailbox under this name, or not at all: no other mailbox ever steps in.
async function sendOnly(mailbox, name, msg) {
  const acc = accounts().find(a => a.user.toLowerCase() === String(mailbox || '').toLowerCase());
  if (!acc) return { sent: false, why: 'missing' };
  try {
    if (!msg) await withPorts(acc, t => t.verify());
    else await withPorts(acc, t => t.sendMail({ ...msg, from: { name, address: acc.user } }));
    return { sent: true };
  } catch (e) {
    console.warn(`[mail:only] ${acc.label} ${e.code || ''} ${(e.response || e.message || '').toString().slice(0, 140)}`);
    return { sent: false, why: e.code === 'EAUTH' ? 'login' : e.code === 'EENVELOPE' && /^5/.test(String(e.responseCode || '')) ? 'refused' : 'failed' };
  }
}

// Log which accounts can log in, once at start-up (visible in Railway deploy logs).
let lastVerify = null; // [[label, 'ok'|'fail', detail]] from the start-up check
const status = () => lastVerify;

// A one-way mark of the sending accounts, to notice when they change. Holds no password and can't be turned back into one.
const fingerprint = (extra = '') => require('crypto').createHmac('sha256', env.SESSION_SECRET || 'dev').update(JSON.stringify([extra, env.MAIL_FROM || '', accounts().map(a => [a.host, a.port, a.user, a.pass])])).digest('hex');
async function verifyAll() {
  if (!configured()) { console.log('[mail:verify] SMTP not configured — emails are logged, not sent'); return []; }
  const out = [];
  for (const acc of [...accounts(), ...personal()]) {
    try { await withPorts(acc, t => t.verify()); out.push([acc.label, 'ok', '']); console.log(`[mail:verify] ${acc.label} ok`); }
    catch (e) { downUntil.set(acc.user, Date.now() + COOLDOWN_MS); out.push([acc.label, 'fail', `${e.code || ''} ${(e.response || e.message || '').toString().slice(0, 60)}`]); console.warn(`[mail:verify] ${acc.label} FAILED ${e.code || ''} ${(e.response || e.message || '').toString().slice(0, 160)}`); }
  }
  lastVerify = out;
  return out;
}

const mailboxStatus = mb => { const a = [...accounts(), ...personal()].find(x => x.user === String(mb || '').toLowerCase()); if (!a) return 'missing'; const r = (lastVerify || []).find(x => x[0] === a.label); return r ? r[1] : 'unknown'; };

module.exports = { fingerprint, accounts, personal, configured, sendWithFallback, sendAs, sendOnly, verifyAll, status, mailboxStatus };

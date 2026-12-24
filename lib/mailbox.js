'use strict';
// Reads the shared mailbox (info@) for the portal's Mails page. It only ever reads: every folder is opened read-only, so
// nothing in the real mailbox is marked as read, moved or deleted, whatever happens in the portal.
//
// It signs in with the mailbox login the website already sends with (SMTP_USER / SMTP_PASS). MAILS=off in Railway switches
// the reading off. IMAP_HOST / IMAP_PORT are only needed if incoming mail ever lives on another server than outgoing mail.
const { ImapFlow } = require('imapflow');
const pool = require('./smtp-pool');
const TX = require('./mail-text');

const env = process.env;
const address = () => String(env.COMPANY_EMAIL || 'info@maplejourney.tech').trim().toLowerCase();
function account() {
  if (String(env.MAILS || 'on').toLowerCase() === 'off') return null;
  const a = pool.accounts().find(x => x.user.toLowerCase() === address());
  if (!a) return null;
  return { user: a.user, pass: a.pass, host: (env.IMAP_HOST || a.host).trim(), port: Number(env.IMAP_PORT || 993) };
}
const configured = () => !!account();

const TEXT_MAX = 400 * 1024, FILE_MAX = 30 * 1024 * 1024;
function client() {
  const a = account(); if (!a) throw Object.assign(new Error('no mailbox login'), { code: 'NOLOGIN' });
  const c = new ImapFlow({ host: a.host, port: a.port, secure: true, auth: { user: a.user, pass: a.pass }, logger: false, connectionTimeout: 20e3, greetingTimeout: 15e3, socketTimeout: 5 * 60e3, clientInfo: { name: 'Maple Journey Portal' } });
  c.on('error', () => {}); // a dropped line is handled where it is used; without a listener it would stop the whole site
  return c;
}

// ---- understanding one email ----
const HEADERS = ['in-reply-to', 'references', 'auto-submitted', 'precedence', 'list-id', 'list-unsubscribe', 'x-auto-response-suppress', 'feedback-id', 'x-autoreply', 'authentication-results', 'x-spam-flag', 'delivered-to', 'x-original-to'];
function headers(buf) {
  const out = {};
  for (const l of String(buf || '').replace(/\r?\n[ \t]+/g, ' ').split(/\r?\n/)) { const i = l.indexOf(':'); if (i > 0) { const k = l.slice(0, i).trim().toLowerCase(); (out[k] = out[k] || []).push(l.slice(i + 1).trim()); } }
  return out;
}
const ids = v => (String(v || '').match(/<[^<>\s]{3,250}>/g) || []);
const person = p => p ? { name: String(p.name || '').replace(/[\r\n\t"]+/g, ' ').trim().slice(0, 120), email: String(p.address || '').trim().toLowerCase().slice(0, 254) } : null;
const people = l => (l || []).map(person).filter(p => p && p.email).slice(0, 30);

function parts(node, out = { text: null, html: null, atts: [], sealed: false }) {
  if (!node) return out;
  const type = String(node.type || '').toLowerCase();
  if (/^multipart\//.test(type)) { if (/encrypted/.test(type)) out.sealed = true; for (const c of node.childNodes || []) parts(c, out); return out; }
  const name = (node.dispositionParameters && node.dispositionParameters.filename) || (node.parameters && node.parameters.name) || '';
  const attached = /attachment/i.test(node.disposition || '') || (!!name && !/^text\/(plain|html)$/.test(type));
  const p = node.part || '1';
  if (type === 'text/plain' && !attached && !out.text) out.text = p;
  else if (type === 'text/html' && !attached && !out.html) out.html = p;
  else if (type === 'text/plain' && !attached && !name) out.more = (out.more || []).concat(p);
  else if (/^application\/(pgp-signature|pkcs7-signature|x-pkcs7-signature)$|^message\/delivery-status$|^text\/rfc822-headers$/.test(type)) { /* nothing to open */ }
  else {
    const ext = { 'message/rfc822': '.eml', 'text/calendar': '.ics', 'application/pdf': '.pdf', 'image/jpeg': '.jpg', 'image/png': '.png' }[type] || '';
    out.atts.push({ part: p, name: String(name || (type === 'message/rfc822' ? 'forwarded email' : 'file') + ext).replace(/[\u0000-\u001f\u007f/\\\u202a-\u202e\u2066-\u2069]+/g, ' ').trim().slice(0, 160) || 'file', type, size: Math.round((node.size || 0) * (/base64/i.test(node.encoding || '') ? 0.73 : 1)), cid: String(node.id || '').replace(/[<>]/g, ''), inline: /inline/i.test(node.disposition || '') && /^image\//.test(type) && !!node.id });
  }
  return out;
}
async function bytes(stream, max) { const b = []; let n = 0; for await (const c of stream) { n += c.length; if (n > max) { b.push(c.subarray(0, Math.max(0, c.length - (n - max)))); stream.destroy(); break; } b.push(c); } return Buffer.concat(b); }
async function part(c, uid, p, max = TEXT_MAX) { const d = await c.download(String(uid), p, { uid: true, maxBytes: max }); return d && d.content ? bytes(d.content, max) : null; }

async function read(c, uid, { body = true } = {}) {
  const m = await c.fetchOne(String(uid), { uid: true, envelope: true, bodyStructure: true, internalDate: true, size: true, headers: HEADERS }, { uid: true });
  if (!m || !m.envelope) return null;
  const e = m.envelope, h = headers(m.headers), P = parts(m.bodyStructure), one = k => (h[k] || [])[0] || '';
  const from = person((e.from || [])[0]) || person((e.sender || [])[0]) || { name: '', email: '' };
  const auth = (h['authentication-results'] || []).slice(0, 2).join(' ; ').toLowerCase();
  const out = {
    uid: m.uid, uidv: String(c.mailbox.uidValidity), folder: c.mailbox.path, messageId: (ids(e.messageId)[0] || String(e.messageId || '')).slice(0, 255), inReplyTo: (ids(e.inReplyTo)[0] || ids(one('in-reply-to'))[0] || ''), refs: ids(one('references')).slice(-30),
    from, replyTo: people(e.replyTo).map(p => p.email).filter(x => x !== from.email)[0] || '', to: people(e.to), cc: people(e.cc), subject: String(e.subject || '').replace(/[\r\n\t]+/g, ' ').trim().slice(0, 300),
    date: when(e.date, m.internalDate), type: String((m.bodyStructure || {}).type || ''), sealed: P.sealed, atts: P.atts, html: P.html || '', plain: P.text || '',
    quiet: /^auto-(replied|notified)/i.test(one('auto-submitted')) || !!one('x-autoreply'), auto: /^auto-/i.test(one('auto-submitted')) || !!one('x-auto-response-suppress') || !!one('x-autoreply'), bulk: /\b(bulk|list|junk)\b/i.test(one('precedence')), list: !!(one('list-unsubscribe') || one('list-id')),
    unsure: /dmarc=fail/.test(auth) || (/spf=(fail|softfail)/.test(auth) && !/dkim=pass/.test(auth)), spamFlag: /^yes/i.test(one('x-spam-flag')), text: '', links: []
  };
  if (body) {
    let plain = P.text ? String(await part(c, uid, P.text) || '') : '';
    for (const p of (P.more || []).slice(0, 4)) plain += '\n\n' + String(await part(c, uid, p) || '');
    plain = TX.tidy(plain);
    const H = P.html ? TX.fromHtml(String(await part(c, uid, P.html) || '')) : { text: '', links: [] };
    // Some senders leave the plain version empty or put "view this in a browser" there.
    out.text = (plain.length >= 20 || plain.length >= H.text.length * 0.3) && plain ? plain : (H.text || plain);
    out.links = [...new Set([...TX.linksIn(plain), ...H.links])].slice(0, 300);
  }
  return out;
}
const when = (a, b) => { const t = Date.parse(a), r = Date.parse(b); const ok = x => Number.isFinite(x) && x > 9e11 && x < Date.now() + 864e5; return new Date(ok(r) ? r : ok(t) ? t : Date.now()).toISOString(); };

// ---- a short visit for one email or one file, on its own line so new mail never waits for it ----
let visits = 0;
async function visit(row, fn) {
  if (visits >= 4) throw Object.assign(new Error('busy'), { code: 'BUSY' });
  visits++;
  const c = client();
  try {
    await c.connect();
    const box = await c.mailboxOpen(row.folder || 'INBOX', { readOnly: true });
    let uid = row.uid;
    // The mailbox was renumbered since: find the same email by its own id.
    if (String(box.uidValidity) !== String(row.uidv) || !uid) { const f = row.message_id ? await c.search({ header: { 'message-id': row.message_id } }, { uid: true }) : []; uid = (f || [])[0]; }
    if (!uid) return null;
    return await fn(c, uid);
  } finally { visits--; c.logout().catch(() => { try { c.close(); } catch {} }); }
}
const live = row => visit(row, (c, uid) => read(c, uid));
const original = row => visit(row, async (c, uid) => {
  const m = await c.fetchOne(String(uid), { uid: true, bodyStructure: true }, { uid: true }); if (!m) return null;
  const P = parts(m.bodyStructure); if (!P.html) return null;
  let html = String(await part(c, uid, P.html, 2 * 1024 * 1024) || ''), room = 6 * 1024 * 1024;
  // Pictures sent inside the email itself are shown from the email, not from the internet.
  for (const a of P.atts.filter(x => x.cid && /^image\/(png|jpe?g|gif|webp)$/.test(x.type) && html.includes('cid:' + x.cid)).slice(0, 20)) {
    if (a.size > room) continue; const b = await part(c, uid, a.part, 5 * 1024 * 1024); if (!b) continue; room -= b.length;
    html = html.split('cid:' + a.cid).join(`data:${a.type};base64,${b.toString('base64')}`);
  }
  return html;
});
const file = (row, p) => visit(row, async (c, uid) => { const b = await part(c, uid, p, FILE_MAX + 1); return b && b.length > FILE_MAX ? Buffer.alloc(0) : b; });

module.exports = { account, address, configured, client, read, live, original, file, FILE_MAX };

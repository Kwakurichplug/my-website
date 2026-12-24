'use strict';
// maplejourney.tech/library: the Elvynix library runs on its own server; this passes readers through to it.
// Nothing of ours goes along: no team cookies are sent, and no cookies come back. The library knows a request
// came through this door by a key that both servers share (LIBRARY_KEY here, DOOR_KEY there).
const http = require('http');
const https = require('https');

const FROM = (process.env.LIBRARY_ORIGIN || 'https://library-production-4b5b63c6.up.railway.app').replace(/\/+$/, '');
const KEY = process.env.LIBRARY_KEY || '';
const BASE = '/library';
const target = new URL(FROM);
const agent = new (target.protocol === 'http:' ? http : https).Agent({ keepAlive: true, maxSockets: 200, keepAliveMsecs: 15e3 });

const SEND = ['accept', 'accept-encoding', 'accept-language', 'content-type', 'content-length', 'if-none-match', 'if-range', 'range', 'user-agent', 'x-copy'];
const KEEP = ['content-type', 'content-length', 'content-encoding', 'content-disposition', 'content-range', 'accept-ranges', 'etag', 'vary', 'location', 'x-robots-tag', 'content-security-policy', 'permissions-policy', 'referrer-policy'];

// The library's letters (a reader's own link, a receipt) go out through our info@ mailbox. Only the library's
// server can ask, with the shared key; the mailbox, the sender's name and the hourly limit are set here, not by the asker.
const POST_PATH = '/library-post';
const MAILBOX = process.env.LIBRARY_MAILBOX || 'info@maplejourney.tech';
const crypto = require('crypto');
const known = req => { const a = Buffer.from(String(req.headers['x-door-key'] || '')), b = Buffer.from(KEY); return !!KEY && a.length === b.length && crypto.timingSafeEqual(a, b); };
const one = (v, max) => typeof v === 'string' && v.length > 0 && v.length <= max;
// Its own Message-ID mark lets the portal's Mails page keep a reader's answer with the main owner.
async function letter(m, rateLimit) {
  const pool = require('./smtp-pool');
  if (m && m.check === true) return pool.sendOnly(MAILBOX);
  if (!m || !one(m.to, 254) || !/^[^\s@<>,;"]+@[^\s@<>,;"]+\.[a-z]{2,24}$/i.test(m.to) || !one(m.subject, 200) || /[\r\n]/.test(m.subject) || !one(m.text, 20000) || !one(m.html, 60000)) return { sent: false, why: 'bad' };
  if (!rateLimit('library-post', 320, 3600e3)) return { sent: false, why: 'busy' };
  const stop = one(m.stop, 300) && /^https:\/\/maplejourney\.tech\/library\/leave\/[a-f0-9]{32}$/.test(m.stop) ? { 'List-Unsubscribe': `<${m.stop}>`, 'List-Unsubscribe-Post': 'List-Unsubscribe=One-Click' } : {};
  return pool.sendOnly(MAILBOX, 'Elvynix Library', { to: { name: '', address: m.to }, subject: m.subject, text: m.text, html: m.html, messageId: `<lib-${crypto.randomBytes(12).toString('hex')}@maplejourney.tech>`, disableFileAccess: true, disableUrlAccess: true, headers: { 'Auto-Submitted': 'auto-generated', ...stop } });
}

// The owner's Books page: the library's numbers, its reader list, and taking a reader off it. A reader's request can never
// carry this ask, because pass() below sends on only the headers named in SEND.
async function ask(what, body) {
  const r = await fetch(FROM + '/', { method: body ? 'POST' : 'GET', redirect: 'manual', signal: AbortSignal.timeout(10e3), headers: { 'x-door-key': KEY, 'x-door-ask': what, ...(body ? { 'content-type': 'application/json' } : {}) }, ...(body ? { body: JSON.stringify(body) } : {}) });
  if (r.status !== 200 || !/json/.test(r.headers.get('content-type') || '')) throw new Error('the library answered ' + r.status);
  return r.json();
}
// A card sale, as a note for the owner's phone. Never who bought it.
function sale(m) {
  const s = m && m.sold; if (!s || !Array.isArray(s.books) || !s.books.length || s.books.length > 40 || !s.books.every(b => one(b, 120)) || !Number.isInteger(s.cents) || s.cents < 0) return null;
  const money = (s.currency === 'cad' ? 'CA$' : String(s.currency || '').replace(/[^a-z]/gi, '').slice(0, 3).toUpperCase() + ' ') + (s.cents / 100).toFixed(2);
  return { kind: 'book_sold', link: '/admin/books', tag: 'book-sold-' + Date.now(), title: `${s.books.length === 1 ? 'Book sold' : s.books.length + ' books sold'}: ${s.books.join(' and ')}`.slice(0, 160), body: money + (s.test ? ' · practice sale, no real money' : '') };
}

const configured = () => !!KEY;
// "/Library" typed on a phone keyboard still finds it.
const mine = p => /^\/library(\/|$)/i.test(p);

function sorry(res, base, status = 502) {
  if (res.headersSent) return res.destroy();
  res.writeHead(status, { ...base, 'Content-Type': 'text/html; charset=utf-8', 'Cache-Control': 'no-store', 'X-Robots-Tag': 'noindex', ...(status === 502 ? { 'Retry-After': '30' } : {}) });
  res.end('<!doctype html><html lang="en"><meta charset="utf-8"><meta name="viewport" content="width=device-width"><title>Elvynix library</title><body style="margin:0;min-height:100vh;display:grid;place-items:center;background:#231942;color:#fff;font:17px/1.5 system-ui;text-align:center"><p style="padding:24px;max-width:26em">The fire is being lit again. Please open the library in a minute.<br><br><a style="color:#f3a63b" href="/library">Try again</a></p></body></html>');
}

function pass(req, res, { ip, host, base }) {
  // Always the reader's own path as it was sent, never a rebuilt one.
  const raw = new URL(req.url, 'http://local'), rest = raw.pathname.slice(BASE.length) || '/';
  const post = req.method === 'POST';
  if (!['GET', 'HEAD', 'POST'].includes(req.method) || (post && !/^\/(api|leave)\//.test(rest))) { res.writeHead(405, { ...base, Allow: 'GET, HEAD', 'Content-Type': 'text/plain; charset=utf-8', 'Cache-Control': 'no-store' }); return res.end('Method not allowed'); }
  if (post && (req.headers['transfer-encoding'] || !(Number(req.headers['content-length'] || 0) <= 8192))) { res.writeHead(413, { ...base, 'Content-Type': 'text/plain; charset=utf-8', 'Cache-Control': 'no-store' }); return res.end('Request too large'); }
  const headers = { host: target.host, 'x-door-key': KEY, 'x-door-base': BASE, 'x-door-host': host, 'x-door-ip': ip };
  for (const h of SEND) if (req.headers[h]) headers[h] = req.headers[h];
  const up = (target.protocol === 'http:' ? http : https).request({ agent, protocol: target.protocol, hostname: target.hostname, port: target.port || undefined, method: req.method, path: rest + raw.search, headers }, r => {
    clearTimeout(slow);
    if (r.headers['x-railway-fallback'] || r.statusCode >= 502) { r.resume(); return sorry(res, base); }
    const out = { ...base };
    delete out['X-Frame-Options']; // the library sets its own rule
    for (const h of KEEP) if (r.headers[h] !== undefined) out[h] = r.headers[h];
    const type = String(r.headers['content-type'] || ''), cc = String(r.headers['cache-control'] || '');
    if (out['content-security-policy']) delete out['Content-Security-Policy'];
    if (out['permissions-policy']) delete out['Permissions-Policy'];
    if (out['referrer-policy']) delete out['Referrer-Policy'];
    // The shared cache in front of this site may keep pictures, fonts and scripts, and nothing a reader opened.
    const still = r.statusCode === 200 && /^public\b/.test(cc) && /^(image|font|video)\/|^text\/(javascript|css)/.test(type);
    out['Cache-Control'] = still ? cc : /^text\/html/.test(type) && /no-cache/.test(cc) ? 'private, no-cache' : 'private, no-store';
    res.writeHead(r.statusCode, out);
    r.on('error', () => res.destroy());
    r.pipe(res);
  });
  const slow = setTimeout(() => up.destroy(new Error('no answer in 20 seconds')), 20e3);
  up.on('error', e => { clearTimeout(slow); if (!res.destroyed) console.error('[library]', e.message); sorry(res, base); });
  res.on('close', () => { clearTimeout(slow); if (!res.writableFinished) up.destroy(); });
  req.pipe(up);
}

module.exports = { configured, mine, pass, BASE, POST_PATH, known, letter, ask, sale };

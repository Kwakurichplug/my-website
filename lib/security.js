'use strict';
const crypto = require('crypto');

// ---- Passwords (scrypt) ----
function hashPassword(pw) {
  const salt = crypto.randomBytes(16).toString('hex');
  const h = crypto.scryptSync(pw, salt, 64).toString('hex');
  return `scrypt$${salt}$${h}`;
}
function verifyPassword(pw, stored) {
  const [alg, salt, h] = String(stored || '').split('$');
  if (alg !== 'scrypt' || !salt || !h) return false;
  const got = crypto.scryptSync(String(pw), salt, 64);
  const want = Buffer.from(h, 'hex');
  return want.length === got.length && crypto.timingSafeEqual(got, want);
}

// ADMIN_USERS="Name|email@x.com|scrypt$salt$hash;Name 2|..."
function adminUsers(varName = 'ADMIN_USERS') {
  return (process.env[varName] || '').split(';').map(s => s.trim()).filter(Boolean).map(s => {
    const [name, email, hash, title, role] = s.split('|');
    return { name: (name || '').trim(), email: (email || '').trim().toLowerCase(), hash: (hash || '').trim(), title: (title || '').trim(), role: ['owner', 'helper'].includes((role || '').trim().toLowerCase()) ? role.trim().toLowerCase() : '' };
  }).filter(u => u.email && u.hash);
}

// ---- Signed session cookie ----
const SECRET = () => {
  if (!process.env.SESSION_SECRET && process.env.NODE_ENV === 'production') throw new Error('SESSION_SECRET is required in production');
  return process.env.SESSION_SECRET || 'dev-only-secret-change-me';
};
const b64 = s => Buffer.from(s).toString('base64url');
function sign(payload) {
  const body = b64(JSON.stringify(payload));
  const mac = crypto.createHmac('sha256', SECRET()).update(body).digest('base64url');
  return `${body}.${mac}`;
}
function unsign(token) {
  if (!token || !token.includes('.')) return null;
  const [body, mac] = token.split('.');
  const want = crypto.createHmac('sha256', SECRET()).update(body).digest('base64url');
  if (mac.length !== want.length || !crypto.timingSafeEqual(Buffer.from(mac), Buffer.from(want))) return null;
  try { const p = JSON.parse(Buffer.from(body, 'base64url').toString()); return p.exp > Date.now() ? p : null; } catch { return null; }
}

function parseCookies(header) {
  const out = {};
  String(header || '').split(';').forEach(p => { const i = p.indexOf('='); if (i > 0) try { out[p.slice(0, i).trim()] = decodeURIComponent(p.slice(i + 1).trim()); } catch { /* ignore malformed cookie */ } });
  return out;
}

// ---- Rate limiting (in memory, per key) ----
const buckets = new Map();
function rateLimit(key, max, windowMs) {
  const now = Date.now();
  const b = buckets.get(key) || { n: 0, reset: now + windowMs };
  if (now > b.reset) { b.n = 0; b.reset = now + windowMs; }
  b.n++; buckets.set(key, b);
  if (buckets.size > 10000) for (const [k, v] of buckets) if (now > v.reset) buckets.delete(k);
  return b.n <= max;
}

// True if this key has already used up its allowance (doesn't count as an attempt).
function isLimited(key, max) { const b = buckets.get(key); return !!b && Date.now() <= b.reset && b.n >= max; }

const ipHash = ip => crypto.createHash('sha256').update(String(ip) + (process.env.SESSION_SECRET || 'mj')).digest('hex').slice(0, 32);

module.exports = { hashPassword, verifyPassword, adminUsers, sign, unsign, parseCookies, rateLimit, isLimited, ipHash };

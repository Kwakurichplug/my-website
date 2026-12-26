'use strict';
// Driver applications (/drive). This site keeps no copy: it checks the form, signs it and hands it to the hiring company's own portal
// at once. What stays here is a count and the time of the last one.
// The signature needs no shared secret: a new key is made at every start, and the other side reads the public half at /api/drive/key.
const crypto = require('crypto');
const D = require('../content/drive');

const pair = crypto.generateKeyPairSync('ed25519');
const PUB = pair.publicKey.export({ type: 'spki', format: 'der' }).toString('base64');
const sha = b => crypto.createHash('sha256').update(b).digest('hex');
const KID = sha(PUB).slice(0, 16);
const key = () => ({ kid: KID, key: PUB });
function signed(method, path, body) {
  const time = String(Date.now());
  return { 'x-desk-from': 'page', 'x-desk-time': time, 'x-desk-kid': KID, 'x-desk-name': '', 'x-desk-role': '', 'x-desk-sig': crypto.sign(null, Buffer.from(['page', time, method, path, '', '', sha(body)].join('\n')), pair.privateKey).toString('base64') };
}
async function call(method, path, address, body = '') {
  const r = await fetch(address, { method, headers: { ...signed(method, path, body), ...(body ? { 'content-type': 'application/json' } : {}) }, body: body || undefined, redirect: 'error', signal: AbortSignal.timeout(9000) });
  let b = {}; try { b = await r.json(); } catch { /* not ours */ } return { code: r.status, body: b };
}

// ---------- the form ----------
const line = (v, n) => String(v ?? '').normalize('NFC').replace(/[\p{Cc}\p{Cf}\u2028\u2029]+/gu, ' ').replace(/\s+/g, ' ').trim().slice(0, n);
const TIMES = D.DAYS.flatMap(([d]) => D.PARTS.map(p => `${d} ${p}`));
function phoneOk(v) { const s = String(v ?? '').trim(), d = s.replace(/\D/g, ''); return s.startsWith('+') ? d.length >= 8 && d.length <= 15 : d.length === 10 || (d.length === 11 && d[0] === '1'); }
const emailOk = v => /^[a-z0-9._%+'-]+@[a-z0-9-]+(\.[a-z0-9-]+)*\.[a-z]{2,}$/i.test(v) && !v.includes('..') && v.length <= 200;
// Takes what the page sent and gives back a clean application, or what to fix.
function read(b = {}) {
  const e = {}, list = v => (Array.isArray(v) ? v : []).map(String);
  const a = { nonce: /^[A-Za-z0-9-]{16,64}$/.test(String(b.nonce || '')) ? String(b.nonce) : crypto.randomUUID(), name: line(b.name, 80), phone: line(b.phone, 30), email: line(b.email, 200), area: String(b.area || ''), exp: String(b.exp || ''),
    services: D.SERVICES.filter(s => list(b.services).includes(s)), times: TIMES.filter(t => list(b.times).includes(t)), note: String(b.note ?? '').slice(0, 600), src: line(b.src, 40), consent: b.consent === true };
  if (a.name.length < 2) e.name = 'Please add your name.';
  if (!phoneOk(a.phone)) e.phone = 'Please add a phone number with 10 digits.';
  if (!emailOk(a.email)) e.email = 'Please add an email address, like name@example.com.';
  if (!D.AREAS.includes(a.area)) e.area = 'Pick the closest one.';
  if (!D.EXP.some(([k]) => k === a.exp)) e.exp = 'Pick one.';
  for (const [k, , opts] of D.ASK) { if (!opts.includes(String(b[k] || ''))) e[k] = 'Pick one.'; else a[k] = String(b[k]); }
  if (a.adult === 'No') e.adult = 'This job is for people 18 and over.'; else if (a.adult) a.adult = true;
  if (a.exp === 'none') a.services = [];
  if (!a.times.length) e.times = 'Tap at least one time.';
  if (!a.consent) e.consent = 'Please tick this, so the hiring team can answer you.';
  return { a, errors: Object.keys(e).length ? e : null };
}

// ---------- handing it over ----------
let store = null, tell = async () => {}, state = { at: 0, open: true }, lastTold = 0;
const start = (s, t) => { store = s; tell = t || tell; };
let chain = Promise.resolve(); // one at a time, so two arrivals never write over each other's count
const count = ok => (chain = chain.then(async () => {
  if (!store) return; const c = (await store.getSettings()).drive_count || { sent: 0, failed: 0 };
  await store.setSetting('drive_count', ok ? { ...c, sent: c.sent + 1, last: new Date().toISOString() } : { ...c, failed: c.failed + 1, lastFailed: new Date().toISOString() });
}).catch(e => console.error('[drive] count not saved:', e.message)));
async function send(a) {
  const body = JSON.stringify(a), to = D.facts().sendTo;
  for (let i = 0; i < 3; i++) {
    try {
      const r = await call('POST', '/in', to, body);
      if (r.code === 200 && r.body.ok) { console.log('[drive] handed over'); if (!r.body.repeat) count(true); return { code: 200, body: { ok: true } }; }
      if (r.code === 423) { state = { at: Date.now(), open: false }; return { code: 423, body: { ok: false, closed: true } }; }
      if (r.code === 422) { console.error('[drive] refused, fields:', (r.body.fields || []).join()); break; }
      console.warn('[drive] try', i + 1, 'answered', r.code);
    } catch (e) { console.warn('[drive] try', i + 1, e.name); }
    if (i < 2) await new Promise(f => setTimeout(f, 900 * (i + 1)));
  }
  count(false);
  if (Date.now() - lastTold > 10 * 60e3) { lastTold = Date.now(); await Promise.resolve(tell()).catch(e => console.error('[drive]', e.message)); }
  return { code: 502, body: { ok: false } };
}
// Is the company taking applications right now? Asked at most once a minute; if it doesn't answer, the form stays open.
async function open() {
  if (Date.now() - state.at < 60e3) return state.open;
  state.at = Date.now();
  try { const r = await call('GET', '/open', D.facts().sendTo + '/open'); if (r.code === 200) state.open = r.body.open !== false; } catch { /* keep the last answer */ }
  return state.open;
}
const totals = async () => (store ? (await store.getSettings()).drive_count : null) || { sent: 0, failed: 0 };
module.exports = { key, read, send, open, start, totals, signed };

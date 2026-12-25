'use strict';
// Journey Visa Hub has a team portal of its own, one tap away from here. Clients' files stay there: this portal
// knows only the address and, when both servers share a key, three counts (never a name).
// Nothing shows until JOURNEY_PORTAL_URL is set.
const T = require('./team');

const https = v => { try { const u = new URL(String(v || '').trim()); return u.protocol === 'https:' ? u : null; } catch { return null; } };
const portal = () => https(process.env.JOURNEY_PORTAL_URL);
// Who sees the button: the sign-in emails in JOURNEY_PORTAL_PEOPLE, or the owners when that is empty.
const people = () => String(process.env.JOURNEY_PORTAL_PEOPLE || '').toLowerCase().split(/[\s,;]+/).filter(Boolean);
const canOpen = u => !!u && !!portal() && (people().length ? people().includes(String(u.email || '').toLowerCase()) : T.isOwner(u));

const FRESH = 60e3, KEEP = 15 * 60e3;
let last = null, asking = null;
const whole = n => Number.isInteger(n) && n >= 0 && n < 1e6 ? n : null;
async function ask() {
  const api = https(process.env.JOURNEY_API_URL), key = process.env.JOURNEY_SUMMARY_KEY || '';
  if (!api || !key) return;
  const r = await fetch(api.href.replace(/\/+$/, '') + '/team-summary', { redirect: 'error', signal: AbortSignal.timeout(5e3), headers: { 'x-journey-key': key } });
  if (!r.ok) throw new Error('Journey answered ' + r.status);
  const b = await r.json(), waiting = whole(b.waiting_on_team), late = whole(b.late), clients = whole(b.paid_clients);
  if (waiting === null || late === null || clients === null) throw new Error('Journey sent something else');
  last = { at: Date.now(), waiting, late, clients };
}
// The page never waits for Journey: it shows what we last heard, and asks again in the background.
function counts(u) {
  if (!canOpen(u)) return null;
  if (!asking && (!last || Date.now() - last.at > FRESH)) asking = ask().catch(e => console.warn('[journey]', e.message)).finally(() => { asking = null; });
  return last && Date.now() - last.at < KEEP ? { waiting: last.waiting, late: last.late, clients: last.clients } : null;
}

module.exports = { canOpen, counts, address: () => (portal() || {}).href || '', idle: () => asking || Promise.resolve() };

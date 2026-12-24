'use strict';
// Phone / desktop push notifications (Web Push). They arrive even when the portal is closed:
// Android and desktop browsers, and iPhone/iPad when the portal is added to the Home Screen.
// Keys: VAPID_PUBLIC_KEY / VAPID_PRIVATE_KEY in Railway. Without them push is simply off.
const webpush = require('web-push');
let ready = null;
function configured() {
  if (ready !== null) return ready;
  const pub = process.env.VAPID_PUBLIC_KEY, priv = process.env.VAPID_PRIVATE_KEY;
  if (!pub || !priv) return (ready = false);
  try { webpush.setVapidDetails('mailto:' + (process.env.COMPANY_EMAIL || 'info@maplejourney.tech'), pub, priv); ready = true; }
  catch (e) { console.error('[push] bad VAPID keys:', e.message); ready = false; }
  return ready;
}
const publicKey = () => process.env.VAPID_PUBLIC_KEY || '';

// Send one notification to every device a person has turned on. Dead subscriptions are removed.
async function sendTo(store, email, payload) {
  if (!configured()) return { sent: 0 };
  let sent = 0;
  for (const s of await store.listPushSubs(email)) {
    try {
      await webpush.sendNotification({ endpoint: s.endpoint, keys: typeof s.keys === 'string' ? JSON.parse(s.keys) : s.keys }, JSON.stringify(payload), { TTL: payload.ttl || 24 * 3600, urgency: payload.urgent || payload.soon ? 'high' : 'normal', topic: payload.tag ? String(payload.tag).replace(/[^A-Za-z0-9_-]/g, '').slice(0, 32) : undefined });
      sent++;
    } catch (e) {
      if (e.statusCode === 404 || e.statusCode === 410) await store.removePushSub(s.endpoint).catch(() => {});
      else console.warn('[push] failed', e.statusCode || '', String(e.body || e.message).slice(0, 120));
    }
  }
  return { sent };
}

module.exports = { configured, publicKey, sendTo };

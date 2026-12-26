'use strict';
// Phone / desktop push notifications (Web Push). They arrive even when the portal is closed:
// Android and desktop browsers, and iPhone/iPad when the portal is added to the Home Screen.
// Keys: VAPID_PUBLIC_KEY / VAPID_PRIVATE_KEY in Railway. Without them push is simply off.
const crypto = require('crypto');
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

// The label that lets a newer alert replace an older one that hasn't reached the phone yet. It has to be readable as base64,
// 32 characters at most: Apple refuses the whole alert otherwise (BadWebPushTopic), and "call-…" and "mail-…" were refused
// for their length. So it's always 32 characters made from the tag. The tag itself still goes to the phone unchanged.
const topicOf = tag => tag ? crypto.createHash('sha256').update(String(tag)).digest('base64url').slice(0, 32) : undefined;

// An alert matters more than its label: if a phone service still refuses the label, the alert goes without one.
async function deliver(sub, body, options) {
  try { return await webpush.sendNotification(sub, body, options); }
  catch (e) {
    if (e.statusCode !== 400 || !options.topic || !/topic/i.test(String(e.body || ''))) throw e;
    return webpush.sendNotification(sub, body, { ...options, topic: undefined });
  }
}
const service = endpoint => { try { return new URL(endpoint).hostname; } catch { return ''; } };

// Send one notification to every device a person has turned on. Dead subscriptions are removed.
async function sendTo(store, email, payload) {
  if (!configured()) return { sent: 0 };
  let sent = 0;
  for (const s of await store.listPushSubs(email)) {
    try {
      await deliver({ endpoint: s.endpoint, keys: typeof s.keys === 'string' ? JSON.parse(s.keys) : s.keys }, JSON.stringify(payload), { TTL: payload.ttl || 24 * 3600, urgency: payload.urgent || payload.soon ? 'high' : 'normal', topic: topicOf(payload.tag) });
      sent++;
    } catch (e) {
      if (e.statusCode === 404 || e.statusCode === 410) await store.removePushSub(s.endpoint).catch(() => {});
      else console.warn('[push] failed', e.statusCode || '', service(s.endpoint), String(e.body || e.message).slice(0, 120));
    }
  }
  return { sent };
}

module.exports = { configured, publicKey, sendTo, topicOf };

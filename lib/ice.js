'use strict';
// Network routes for calls (WebRTC ICE servers). STUN finds a direct path; a TURN relay carries
// the audio when a network blocks direct calls (some mobile carriers, office and hotel Wi-Fi).
//
// Switch on a relay with ONE of these in Railway (no code change):
//   Cloudflare (first 1,000 GB free):  CF_TURN_KEY_ID + CF_TURN_API_TOKEN
//   Metered.ca:                        METERED_DOMAIN (e.g. maplejourney.metered.live) + METERED_API_KEY
//   Any TURN server:                   TURN_URLS (comma separated) + TURN_USERNAME + TURN_CREDENTIAL
//   Full control:                      ICE_SERVERS = JSON array of RTCIceServer objects
const STUN = [{ urls: ['stun:stun.l.google.com:19302', 'stun:stun1.l.google.com:19302'] }];
let cache = null, cacheUntil = 0, warned = false;

function provider() {
  const e = process.env;
  if (e.ICE_SERVERS) return 'custom';
  if (e.CF_TURN_KEY_ID && e.CF_TURN_API_TOKEN) return 'cloudflare';
  if (e.METERED_DOMAIN && e.METERED_API_KEY) return 'metered';
  if (e.TURN_URLS && e.TURN_USERNAME && e.TURN_CREDENTIAL) return 'turn';
  return '';
}
const relayOn = () => !!provider();

async function fetchJson(url, opts) {
  const ctl = new AbortController(); const t = setTimeout(() => ctl.abort(), 6000);
  try { const r = await fetch(url, { ...opts, signal: ctl.signal }); if (!r.ok) throw new Error('HTTP ' + r.status); return await r.json(); }
  finally { clearTimeout(t); }
}

async function servers() {
  const e = process.env, p = provider();
  if (!p) return STUN;
  if (cache && Date.now() < cacheUntil) return cache;
  try {
    let list = null;
    if (p === 'custom') list = JSON.parse(e.ICE_SERVERS);
    else if (p === 'turn') list = [...STUN, { urls: e.TURN_URLS.split(',').map(s => s.trim()).filter(Boolean), username: e.TURN_USERNAME, credential: e.TURN_CREDENTIAL }];
    else if (p === 'cloudflare') {
      const base = `https://rtc.live.cloudflare.com/v1/turn/keys/${encodeURIComponent(e.CF_TURN_KEY_ID)}/credentials`;
      const head = { Authorization: 'Bearer ' + e.CF_TURN_API_TOKEN, 'Content-Type': 'application/json' };
      let j;
      try { j = await fetchJson(base + '/generate-ice-servers', { method: 'POST', headers: head, body: JSON.stringify({ ttl: 86400 }) }); }
      catch { j = await fetchJson(base + '/generate', { method: 'POST', headers: head, body: JSON.stringify({ ttl: 86400 }) }); }
      list = Array.isArray(j.iceServers) ? j.iceServers : j.iceServers ? [j.iceServers] : null;
    } else if (p === 'metered') {
      list = await fetchJson(`https://${e.METERED_DOMAIN}/api/v1/turn/credentials?apiKey=${encodeURIComponent(e.METERED_API_KEY)}`);
    }
    if (!Array.isArray(list) || !list.length) throw new Error('no servers returned');
    cache = list; cacheUntil = Date.now() + 6 * 3600e3; // credentials last a day; refresh well before
    if (!warned) { console.log(`[ice] relay on (${p}), ${list.length} server entr${list.length === 1 ? 'y' : 'ies'}`); warned = true; }
    return list;
  } catch (err) {
    console.warn(`[ice] relay (${p}) unavailable, using direct only:`, err.message);
    return cache || STUN;
  }
}

module.exports = { servers, relayOn, provider };

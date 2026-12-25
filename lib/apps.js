'use strict';
// "Our apps": SurePay, OpusTack Pay, Journey Visa Hub and the others tell the portal when something needs a person, and the
// portal tells every director: on the phone at once, by one gathered email, and again until someone takes it or it is done.
//
// The apps never send who or what it is about. A signed message carries a kind from a fixed list (content/apps.js), a one-way
// reference and open/done; the words come from here and the details stay in the app.
const crypto = require('crypto');
const APPS = require('../content/apps');
const sec = require('./security');
const T = require('./team');
const { company } = require('../content/site');

const MIN = 60e3, HOUR = 60 * MIN;
const CLOCK_SLACK = 5 * MIN;          // how far a sender's clock may be off
const GATHER = 3e3;                   // wait this long so things that arrive together make one alert
const APP_GAP = 2 * MIN;              // at most one phone alert per app in this time, unless someone is waiting right now
const MAIL_WAIT = 1 * MIN, MAIL_GAP = 10 * MIN; // one email for everything new, at most every ten minutes
const REMIND_URGENT = [10, 30, 60], REMIND_URGENT_THEN = 120, REMIND = [240], REMIND_THEN = 1440; // minutes between reminders
const TAKEN_FOR = 24 * HOUR;          // taken but still not done after a day: everyone hears again

let store = null, tell = async () => {}, people = () => [], mail = async () => ({ sent: false });
const kindOf = a => ((APPS[a.app] || {}).kinds || {})[a.kind] || { one: 'Something needs a person', many: n => `${n} things need a person` };
const appOf = a => APPS[a.app] || { name: a.app, open: '' };
const keyOf = app => { const k = (process.env['APP_ALERT_KEY_' + app.toUpperCase()] || '').trim(); return k.length >= 32 ? k : ''; };
const connected = () => Object.keys(APPS).filter(keyOf);
const canOpen = u => !!u && people().some(p => p.email === u.email);
const warn = (...a) => console.warn('[apps]', ...a);

// ---------- taking an alert in ----------
const same = (a, b) => { const x = Buffer.from(a, 'hex'), y = Buffer.from(b, 'hex'); return x.length === y.length && x.length > 0 && crypto.timingSafeEqual(x, y); };
const no = (code, error) => ({ code, body: { ok: false, error } });
async function receive(headers, raw, at = Date.now()) {
  const app = String(headers['x-mj-app'] || ''), time = String(headers['x-mj-time'] || ''), sig = String(headers['x-mj-signature'] || '');
  const key = Object.prototype.hasOwnProperty.call(APPS, app) ? keyOf(app) : '';
  // One answer for every way a signature can be wrong, so nobody can probe which apps are connected.
  if (!key || !/^\d{12,14}$/.test(time) || Math.abs(at - Number(time)) > CLOCK_SLACK || !/^[0-9a-f]{64}$/.test(sig)
    || !same(sig, crypto.createHmac('sha256', key).update(time + '.').update(raw).digest('hex'))) return no(401, 'Not signed by one of our apps.');
  if (!sec.rateLimit('app-alert:' + app, 1200, MIN)) return no(429, 'Too many at once. Try again in a minute.');
  let b; try { b = JSON.parse(raw.toString('utf8')); } catch { return no(400, 'Not readable.'); }
  if (!b || typeof b !== 'object' || Array.isArray(b) || Object.keys(b).sort().join() !== 'kind,ref,state') return no(400, 'Only kind, ref and state are accepted.');
  if (typeof b.kind !== 'string' || !Object.prototype.hasOwnProperty.call(APPS[app].kinds, b.kind) || !/^[0-9a-f]{16}$/.test(String(b.ref)) || !['open', 'done'].includes(b.state)) return no(400, 'Unknown kind, ref or state.');
  if (!store) return no(503, 'Starting up. Try again shortly.');
  try {
    const one = { app, kind: b.kind, ref: b.ref };
    if (b.state === 'open') { if (await store.openAppAlert(one)) soon(); } else await store.closeAppAlert(one);
    live = null;
    return { code: 200, body: { ok: true } };
  } catch (e) { console.error('[apps] not saved:', e.message); return no(503, 'Not saved. Try again shortly.'); }
}

// ---------- the words ----------
const group = (rows, key) => rows.reduce((m, r) => ((m[key(r)] = m[key(r)] || []).push(r), m), {});
const say = (k, n) => n === 1 ? k.one : k.many(n);
const lines = rows => Object.values(group(rows, r => r.kind)).sort((a, b) => (kindOf(b[0]).urgent ? 1 : 0) - (kindOf(a[0]).urgent ? 1 : 0)).map(l => say(kindOf(l[0]), l.length));
const lower = s => s.replace(/^(A|An|The|Something)\b/, x => x.toLowerCase());
function ago(iso, at = Date.now()) {
  const m = Math.max(1, Math.round((at - Date.parse(iso)) / MIN));
  return m < 60 ? `${m} minute${m === 1 ? '' : 's'}` : m < 48 * 60 ? `${Math.round(m / 60)} hour${Math.round(m / 60) === 1 ? '' : 's'}` : `${Math.round(m / 1440)} days`;
}
function words(rows, again) {
  const app = appOf(rows[0]).name, l = lines(rows), own = l[0].startsWith(app + ' ');
  const oldest = rows.reduce((a, r) => r.opened_at < a ? r.opened_at : a, rows[0].opened_at);
  if (again) return { title: `Still waiting: ${app}`, body: `${l.join(' · ')}. ${rows.length === 1 ? 'Waiting' : 'The longest has waited'} for ${ago(oldest)}.` };
  if (l.length === 1) return { title: own ? l[0] : `${app}: ${lower(l[0])}`, body: 'Tap to see it, and say “I’ve got this” so the others know.' };
  return { title: `${app}: ${rows.length} things need you`, body: l.join(' · ') };
}

// ---------- telling everyone ----------
const lastPush = new Map(); let lastMail = 0, timer = null, soonTimer = null, busy = false;
const urgent = r => !!kindOf(r).urgent;
function soon() { if (!soonTimer) { soonTimer = setTimeout(() => { soonTimer = null; tick(); }, GATHER); soonTimer.unref && soonTimer.unref(); } }
// Reminders keep to daytime for the team; the first alert always goes at once. Hours and time zone: portal setting alert_hours.
function awake(at) {
  const s = { from: 7, to: 22, tz: 'America/Toronto', ...(T.settings().alert_hours || {}) };
  let h; try { h = Number(new Intl.DateTimeFormat('en-GB', { hour: '2-digit', hourCycle: 'h23', timeZone: s.tz }).format(at)); } catch { h = new Date(at).getUTCHours(); }
  return s.from <= s.to ? h >= s.from && h < s.to : h >= s.from || h < s.to;
}
function reminderDue(r, at) {
  const l = urgent(r) ? REMIND_URGENT : REMIND, then = urgent(r) ? REMIND_URGENT_THEN : REMIND_THEN;
  return at - Date.parse(r.pinged_at || r.told_at) >= (r.pings < l.length ? l[r.pings] : then) * MIN;
}
async function push(rows, again) {
  const w = words(rows, again), app = rows[0].app;
  await tell(people().map(p => p.email), { kind: 'app', link: '/admin/apps', tag: 'app-' + app, urgent: rows.some(urgent), ...w });
}
async function tick(at = Date.now()) {
  if (!store || busy) return; busy = true;
  try {
    const rows = await store.liveAppAlerts();
    // 1. New ones, per app.
    for (const l of Object.values(group(rows.filter(r => r.state === 'open' && !r.told_at), r => r.app))) {
      const app = l[0].app, waiting = l.some(r => urgent(r) && at - (lastPush.get(app + ':' + r.kind) || 0) >= APP_GAP);
      if (!waiting && at - (lastPush.get(app) || 0) < APP_GAP) continue; // the next look picks them up
      const mine = await store.stampAppAlerts(l.map(r => r.id), 'told_at'); if (!mine.length) continue;
      lastPush.set(app, at); for (const r of mine) lastPush.set(app + ':' + r.kind, at);
      await push(mine, false);
    }
    // 2. Taken, but not done after a day: back to everyone.
    for (const r of rows.filter(r => r.state === 'taken' && at - Date.parse(r.taken_at) >= TAKEN_FOR)) { const f = await store.freeAppAlert(r.id); if (f) await push([f], true); }
    // 3. Reminders until someone takes it.
    if (awake(at)) for (const l of Object.values(group(rows.filter(r => r.state === 'open' && r.told_at && reminderDue(r, at)), r => r.app))) {
      const mine = await store.stampAppAlerts(l.map(r => r.id), 'pinged_at'); if (mine.length) await push(mine, true);
    }
    // 4. One email for everything new. If it doesn't go out, the same ones are in the next.
    const fresh = rows.filter(r => r.state === 'open' && !r.mailed_at && at - Date.parse(r.opened_at) >= MAIL_WAIT);
    if (fresh.length && at - lastMail >= MAIL_GAP) {
      const mine = await store.stampAppAlerts(fresh.map(r => r.id), 'mailed_at');
      if (mine.length) {
        lastMail = at;
        const ok = await mail(people(), email(mine)).then(r => !!(r && r.sent), e => { warn('email:', e.message); return false; });
        if (!ok) { await store.unstampAppAlerts(mine.map(r => r.id), 'mailed_at'); warn(`the alert email for ${mine.length} did not go out; trying again in ten minutes`); }
      }
    }
    live = null;
  } catch (e) { console.error('[apps]', e.message); }
  finally { busy = false; }
}
function email(rows) {
  const by = Object.values(group(rows, r => r.app)), url = company.siteUrl + '/admin/apps', n = rows.length;
  const subject = by.length === 1 ? (n === 1 ? words(rows).title : `${appOf(rows[0]).name}: ${n} things need you`) : `${n} things need you across ${by.length} apps`;
  return { subject, url, intro: n === 1 ? 'Nobody has taken this yet.' : 'Nobody has taken these yet.', apps: by.map(l => ({ name: appOf(l[0]).name, lines: lines(l) })) };
}

// ---------- the page ----------
let live = null; // a short cache for the count in the menu
async function count() { if (!store) return 0; if (!live || Date.now() - live.at > 15e3) live = { at: Date.now(), n: (await store.liveAppAlerts()).filter(r => r.state === 'open').length }; return live.n; }
async function page() { const [rows, past] = await Promise.all([store.liveAppAlerts(), store.recentAppAlerts(15)]); return { rows, past }; }
async function act(user, aid, what) {
  if (!canOpen(user)) return null;
  const r = what === 'take' ? await store.takeAppAlert(aid, user.email) : what === 'free' ? await store.freeAppAlert(aid) : what === 'done' ? await store.finishAppAlert(aid, user.email) : null;
  live = null; return r;
}

function start(s, opts) {
  store = s; ({ tell, people, mail } = opts);
  if (timer) return;
  timer = setInterval(tick, 30e3); timer.unref(); soon();
  setInterval(() => store.pruneAppAlerts().catch(() => {}), 24 * HOUR).unref();
  console.log(`[apps] listening for ${connected().map(k => APPS[k].name).join(', ') || 'no apps yet (no keys set)'}`);
}
module.exports = { awake, receive, start, tick, count, page, act, canOpen, connected, kindOf, appOf, say, ago, words, email, _reset: () => { lastPush.clear(); lastMail = 0; store = null; live = null; } };

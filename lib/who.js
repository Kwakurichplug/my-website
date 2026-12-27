'use strict';
// Who does what, and whose first name the pages show. Everything here comes from the team list and its settings,
// so the owner changes it in the portal and nothing has to be built again.
const T = require('./team'), SIG = require('./signature');

// ---------- store bookings: who hears what (the setting cm_who: { job: [login emails] }) ----------
// With nobody ticked, or when nobody ticked is active any more, a job goes back to its default, so an alert never gets lost.
const JOBS = [
  ['follow', 'Follows every booking', 'A shop says yes, is happy or wants another year, or an email didn’t arrive.'],
  ['money', 'Checks the money', 'A shop says it has paid.'],
  ['build', 'Builds the website', 'A shop has sent everything, or asks for changes.'],
  ['pics', 'Adds the 15 pictures', 'A shop has joined SnapStudio.'],
  ['agree', 'Agrees new payment details', 'Never the person who typed them.']
];
const picked = k => { const l = (T.settings().cm_who || {})[k], a = T.active().map(u => u.email); return Array.isArray(l) ? l.filter(e => a.includes(e)) : []; };

// ---------- first names on the pages: {owner}, {prices}, {won}, {jobs}, {messages} ----------
const first = u => String((u && u.name) || '').trim().split(/\s+/)[0];
const active = e => { const u = T.byEmail(e); return u && u.active ? u : null; };
const NAMES = {
  owner: () => T.owner(),                                                     // the main owner
  prices: () => T.pricer(),                                                   // "Who writes the prices" in Payment details
  won: () => active(T.settings().handover_won) || T.owner(),                  // who gets a project once it's Won
  jobs: () => active(T.routeFor('CAREERS')),                                  // who gets job applications
  messages: () => active(T.routeFor('CONTACT'))                               // who gets contact messages
};
const name = k => { const u = NAMES[k](); return SIG.isGeneric(u) ? 'the owner' : first(u); };
const fill = s => s.replace(/\{(owner|prices|won|jobs|messages)\}/g, (_, k, at) => { const n = name(k); return at ? n : n[0].toUpperCase() + n.slice(1); }).replace(/^(\S+) · \1$/, '$1');
// Ready-made texts keep their {marks}. Each one is filled in when it's read, so a change shows straight away.
function live(x) {
  if (!x || typeof x !== 'object') return x;
  for (const k of Object.keys(x)) { const v = x[k]; if (typeof v === 'string') { if (/\{(owner|prices|won|jobs|messages)\}/.test(v)) Object.defineProperty(x, k, { enumerable: true, configurable: true, get: () => fill(v) }); } else live(v); }
  return x;
}
// ---------- the owner's ticks ----------
// Ticks that are the same as the default aren't kept, so the default goes on following the Team page.
const same = (a, b) => a.length === b.length && a.every(x => b.includes(x));
async function save(store, form, usual) {
  const all = T.active().filter(u => !SIG.isGeneric(u)).map(u => u.email), who = {};
  for (const [k] of JOBS) { const l = all.filter(e => [].concat(form['who_' + k] || []).map(String).includes(e)); if (l.length && !same(l, usual(k))) who[k] = l; }
  const was = picked('agree'); await store.setSetting('cm_who', who); await T.refresh();
  return { agree: !same(was, picked('agree')) };
}
const team = () => T.active().filter(u => !SIG.isGeneric(u));
module.exports = { JOBS, picked, save, team, name, fill, live };

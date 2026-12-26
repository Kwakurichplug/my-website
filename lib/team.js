'use strict';
// Team, roles, routing and permissions for the admin portal.
//
// Users live in the database. ADMIN_USERS ("Name|email|scrypt$..;...") seeds them on first start
// and stays as an emergency login if the database is unreachable. The owner is whoever has role
// "owner"; on first seed that is ADMIN_OWNER (an email) or, failing that, the Team Lead (Elvis).
//
// Each person can have their own mailbox (e.g. mishel@maplejourney.tech). Its password lives in
// Railway as SMTP_USER_<FIRSTNAME> / SMTP_PASS_<FIRSTNAME>; it is never stored in the database.
const sec = require('./security');

const TYPES = ['PROJECT', 'AGENCY', 'CONTACT', 'PROFILE', 'EVENT', 'CAREERS', 'CALL'];
const TYPE_LABEL = { PROJECT: 'Start a project', AGENCY: 'Agency partnership', CONTACT: 'Contact', PROFILE: 'Company profile', EVENT: 'Event sign-up', CAREERS: 'Careers', CALL: 'Website call' };
// Default duty map by first name (from the plan). Changeable on the Team page.
const DEFAULT_DUTIES = { elvis: ['PROJECT', 'AGENCY'], mishel: ['CONTACT', 'PROFILE', 'EVENT', 'CALL'], jeffery: ['CAREERS'] };

let store = null;
let users = [];      // cached, refreshed on every change and every minute
let settings = {};
const first = u => String(u.name || '').trim().split(/\s+/)[0].toLowerCase();
const envMailbox = u => (process.env['SMTP_USER_' + first(u).toUpperCase()] || '').trim().toLowerCase();

async function refresh() {
  if (!store) return;
  try { users = await store.listUsers(); settings = await store.getSettings(); } catch (e) { console.warn('[team] refresh failed:', e.message); }
}

const invitePairs = () => [process.env.INVITE_SEND, process.env.INVITE_SEND_2].filter(Boolean).join(';').split(';');

async function init(s) {
  store = s;
  await refresh();
  // Seed from ADMIN_USERS: add anyone missing. Never overwrite a password changed in the portal.
  const env = sec.adminUsers();
  const ownerEmail = (process.env.ADMIN_OWNER || '').trim().toLowerCase();
  const hasOwner = () => users.some(u => u.role === 'owner' && u.active);
  // ADMIN_USERS_2 and ADMIN_USERS_3 add people with a temporary password they must change on first sign-in. The second one is
  // there to add somebody without touching what the first one holds, and can be emptied again once the account exists.
  const invited = [...sec.adminUsers('ADMIN_USERS_2'), ...sec.adminUsers('ADMIN_USERS_3')].map(e => ({ ...e, invite: true }));
  const added = [];
  for (const e of [...env, ...invited]) {
    if (users.some(u => u.email === e.email)) continue;
    const isOwner = e.role === 'owner' || (!e.invite && (ownerEmail ? e.email === ownerEmail : (!hasOwner() && /^elvis\b/i.test(e.name))));
    const created = await store.createUser({ email: e.email, name: e.name || e.email, hash: e.hash, role: isOwner ? 'owner' : e.role === 'helper' ? 'helper' : 'member', must_change: !!e.invite, title: e.title || process.env['ROLE_' + String(e.name).split(/\s+/)[0].toUpperCase()] || '' });
    if (created) { users.push(created); added.push(created); console.log(`[team] added ${created.name} (${created.email}) as ${created.role}`); }
  }
  if (!hasOwner() && users.length) { await store.updateUser(users[0].id, { role: 'owner' }); }
  // ADMIN_OWNER names the main owner: they get the owner copies and overdue alerts.
  const named = users.find(u => u.email === ownerEmail);
  if (named && named.role !== 'owner') await store.updateUser(named.id, { role: 'owner' });
  // INVITE_SEND="login→personal@email;…" (and INVITE_SEND_2 beside it) records where to reach someone before they have a company mailbox.
  for (const pair of invitePairs()) {
    const [login, to] = pair.split(/\s*(?:->|→|>)\s*/).map(x => String(x || '').trim().toLowerCase());
    const u = users.find(x => x.email === login);
    if (u && to && /@/.test(to) && u.contact_email !== to) await store.updateUser(u.id, { contact_email: to });
  }
  // Fill in each person's mailbox from Railway if they haven't set one.
  for (const u of users) { const mb = envMailbox(u); if (!u.mailbox && mb) await store.updateUser(u.id, { mailbox: mb }); }
  await refresh();
  // Default routing, set once; editable afterwards.
  if (!settings.routing) {
    const routing = {};
    for (const t of TYPES) { const who = users.find(u => u.active && (DEFAULT_DUTIES[first(u)] || []).includes(t)); routing[t] = (who || owner() || {}).email || ''; }
    await store.setSetting('routing', routing);
  }
  // Newer forms (e.g. website calls) get a default owner in an existing routing table.
  if (settings.routing && TYPES.some(t => !(t in settings.routing))) {
    const r = { ...settings.routing };
    for (const t of TYPES) if (!(t in r)) { const who = users.find(u => u.active && (DEFAULT_DUTIES[first(u)] || []).includes(t)); r[t] = (who || owner() || {}).email || ''; }
    await store.setSetting('routing', r); await refresh();
  }
  if (!('handover_won' in settings)) await store.setSetting('handover_won', (users.find(u => first(u) === 'jeffery' && u.active) || {}).email || '');
  if (!('cc_owner' in settings)) await store.setSetting('cc_owner', true);
  await refresh();
  // Give unassigned leads (from before the portal) an owner.
  for (const l of await store.unassignedLeads()) await store.setLeadFields(l.id, { assigned_to: routeFor(l.type) });
  // Someone new with a known duty (Mishel, Jeffery, Elvis) takes over those forms if they still
  // point at the owner, so adding a person is enough to start routing to them.
  if (added.length && settings.routing) {
    const routing = { ...settings.routing }; const o = owner(); let changed = false;
    const ownerEmails = active().filter(x => x.role === 'owner').map(x => x.email);
    for (const u of added) for (const t of DEFAULT_DUTIES[first(u)] || []) if (!routing[t] || (ownerEmails.includes(routing[t]) && routing[t] !== u.email)) { routing[t] = u.email; changed = true; }
    if (changed) await store.setSetting('routing', routing);
    const j = added.find(u => first(u) === 'jeffery');
    if (j && !settings.handover_won) await store.setSetting('handover_won', j.email);
    await refresh();
  }
  setInterval(refresh, 60e3).unref();
  console.log(`[team] ${users.filter(u => u.active).length} active users · owner: ${(owner() || {}).name || 'none'}`);
}

// A helper opens only the jobs they are on (lib/jobs.js), plus their own alerts and settings. Everything that means "the team"
// (who is rung, who gets a lead, who reads the mails, who signs) goes through active(), so a helper is never part of it.
const isHelper = u => !!u && u.role === 'helper';
const active = () => users.filter(u => u.active && !isHelper(u));
const owner = () => { const o = active().filter(u => u.role === 'owner'); const main = (process.env.ADMIN_OWNER || '').trim().toLowerCase(); return o.find(u => u.email === main) || o[0] || null; };
const byEmail = e => users.find(u => u.email === String(e || '').toLowerCase()) || null;
const isOwner = u => !!u && u.role === 'owner';
// The one main owner (ADMIN_OWNER, or the first owner): the only sign-in that sees the Books page.
const isMain = u => isOwner(u) && (owner() || {}).email === u.email;
function routeFor(type) {
  const e = (settings.routing || {})[type];
  const u = byEmail(e);
  return (u && u.active ? u : owner() || {}).email || null;
}
// The address a person is emailed at: their company mailbox if set, else their login email.
const inbox = u => (u && (u.mailbox || u.contact_email || u.email)) || '';
const canSee = (u, lead) => isOwner(u) || (!!lead && (lead.assigned_to === u.email || (lead.watchers || []).includes(u.email)));
// Who writes the prices on proposals: set in Payment details, else Jeffery, else the owner.
const pricer = () => byEmail(settings.pricer) && byEmail(settings.pricer).active ? byEmail(settings.pricer) : users.find(u => u.active && first(u) === 'jeffery') || owner();

// Login. Falls back to ADMIN_USERS if the database couldn't be read.
function authenticate(email, password) {
  email = String(email || '').toLowerCase();
  const u = users.length ? users.find(x => x.email === email && x.active) : sec.adminUsers().map(x => ({ ...x, role: x.role === 'helper' ? 'helper' : 'member', active: true })).find(x => x.email === email);
  if (!u || !sec.verifyPassword(password, u.hash)) return null;
  return u;
}
// Session tokens carry a short fingerprint of the password hash, so changing a password signs
// out every other session.
// Email sign-in links: valid 15 minutes, used once (the link page asks for a tap first, so mail
// scanners that pre-open links can't use them up).
const usedLinks = new Map();
const loginLinkToken = u => sec.sign({ ml: u.email, v: pwv(u), n: require('crypto').randomBytes(9).toString('hex'), exp: Date.now() + 15 * 60e3 });
function fromLoginLink(t) { const p = sec.unsign(t); if (!p || !p.ml || usedLinks.has(p.n)) return null; const u = users.find(x => x.email === p.ml && x.active); return u && p.v === pwv(u) ? u : null; }
function useLoginLink(t) { const u = fromLoginLink(t); if (!u) return null; const p = sec.unsign(t); usedLinks.set(p.n, p.exp); for (const [k, e] of usedLinks) if (e < Date.now()) usedLinks.delete(k); return u; }

// One-time "set your password" links: valid 3 days, and only until the password changes.
const inviteToken = u => sec.sign({ inv: u.email, v: pwv(u), exp: Date.now() + 3 * 864e5 });
function fromInvite(t) { const p = sec.unsign(t); if (!p || !p.inv) return null; const u = users.find(x => x.email === p.inv && x.active); return u && p.v === pwv(u) ? u : null; }
const pwv = u => require('crypto').createHash('sha256').update(u.hash || '').digest('hex').slice(0, 10);
function fromSession(p) {
  if (!p) return null;
  const u = users.length ? users.find(x => x.email === p.email && x.active) : sec.adminUsers().map(x => ({ ...x, role: x.role === 'helper' ? 'helper' : 'member', active: true, id: 'env' })).find(x => x.email === p.email);
  if (!u || (p.v && p.v !== pwv(u))) return null;
  return u;
}

// Business hours between two dates, skipping Saturday and Sunday (UTC = Accra time).
function businessHoursSince(iso, to = Date.now()) {
  let t = Date.parse(iso), h = 0;
  while (t < to) { const step = Math.min(3600e3, to - t); const d = new Date(t).getUTCDay(); if (d !== 0 && d !== 6) h += step / 3600e3; t += step; }
  return h;
}
// Spam is never overdue: a reminder about it reads like a customer is waiting.
const isOverdue = l => l && !l.spam && l.status === 'NEW' && !l.first_reply_at && businessHoursSince(l.created_at) >= 24;

module.exports = { invitePairs, pricer, loginLinkToken, fromLoginLink, useLoginLink, inviteToken, fromInvite, init, refresh, TYPES, TYPE_LABEL, active, isHelper, all: () => users.slice(), owner, byEmail, isOwner, isMain, routeFor, inbox, canSee, authenticate, fromSession, pwv, settings: () => settings, businessHoursSince, isOverdue, first };

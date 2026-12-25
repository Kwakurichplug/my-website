'use strict';
// Looks after every website request so none is lost or forgotten:
//   1. if the database can't take a request, it is kept aside and saved as soon as the database answers;
//   2. an email that didn't go out (the team's alert, or the visitor's confirmation) is tried again for a day;
//   3. until someone answers, every director is reminded, in one gathered alert, never one per customer.
const fs = require('fs'), os = require('os'), path = require('path');
const T = require('./team');
const { awake, ago } = require('./apps');

const MIN = 60e3, HOUR = 60 * MIN;
const MAIL_TRIES = [5, 15, 60, 180, 480, 720];         // minutes before each new try: about a day in all
const REMIND_AFTER = HOUR, REMIND_EVERY = 3 * HOUR;    // first reminder after an hour, then every three hours by day
const REMIND_DAYS = 14;                                // older ones stay on the page but stop ringing
const SOMEONE_WAITS = ['PROJECT', 'AGENCY', 'CONTACT', 'CALL']; // profile requests and sign-ups are answered by their own email

let store = null, D = null, timer = null, busy = false;
const first = n => String(n || '').trim().split(/\s+/)[0];

// ---------- 1. kept aside ----------
// In memory and in a file, so a restart of the server doesn't lose them. (The full request is also in the server log.)
const file = () => process.env.LEAD_SPOOL || path.join(os.tmpdir(), 'mj-unsaved-leads.jsonl');
let aside = null;
const load = () => { if (aside) return aside; try { aside = fs.readFileSync(file(), 'utf8').split('\n').filter(Boolean).map(l => JSON.parse(l)); } catch { aside = []; } return aside; };
const write = () => { try { aside.length ? fs.writeFileSync(file(), aside.map(x => JSON.stringify(x)).join('\n') + '\n', { mode: 0o600 }) : fs.rmSync(file(), { force: true }); } catch (e) { console.error('[lead-care] could not write the kept requests:', e.message); } };
function keepAside(lead) { load().push({ lead, at: new Date().toISOString() }); write(); console.warn(`[lead-care] ${aside.length} request(s) kept aside until the database answers`); }
async function saveAside() {
  while (load().length) {
    const { lead, at } = aside[0]; let saved;
    try { saved = await store.createLead(lead); } catch (e) { console.warn('[lead-care] database still not answering:', e.message); return; }
    aside.shift(); write();
    await D.share(saved).catch(() => {});
    await store.addNote(saved.id, `This came in ${ago(at)} before it could be saved, because the database wasn’t answering.`, 'Website', 'status_change').catch(() => {});
    await D.tell(D.people(), { kind: 'lead_new', link: `/admin/leads/${saved.id}`, title: `${saved.promo ? saved.promo + ': ' : 'New request: '}${saved.name}`, body: `${saved.ref ? saved.ref + ' · ' : ''}Saved late: it has been waiting ${ago(at)}.` });
    console.log(`[lead-care] saved ${saved.ref || saved.id}, kept aside for ${ago(at)}`);
  }
}

// ---------- 2. emails that didn't go out ----------
async function mailAgain(leadId, kinds) { for (const kind of kinds) await store.addMailRetry({ lead_id: leadId, kind, next_at: new Date(Date.now() + MAIL_TRIES[0] * MIN).toISOString() }); }
async function retryMails(at = Date.now()) {
  for (const r of await store.dueMailRetries(new Date(at).toISOString(), 25)) {
    const d = await store.getLead(r.lead_id);
    // Answered meanwhile, or gone: a late "we've got your message" would only confuse.
    if (!d || d.lead.spam || d.lead.first_reply_at || d.lead.status !== 'NEW') { await store.dropMailRetry(r.id); continue; }
    const res = await D.send(d.lead, r.kind).catch(e => ({ sent: false, errors: [e.message] }));
    if (res && res.sent) { await store.dropMailRetry(r.id); await store.addNote(d.lead.id, `${r.kind} sent on try ${r.tries + 2}.`, 'Website', 'status_change'); continue; }
    const next = MAIL_TRIES[r.tries + 1];
    if (next === undefined) { await store.dropMailRetry(r.id); await store.addNote(d.lead.id, `${r.kind} could not be sent after a day of trying. Please contact them yourself.`, 'Website', 'email_not_sent'); await D.tell(D.people(), { kind: 'email_failed', link: `/admin/leads/${d.lead.id}`, title: `${d.lead.name} never got our email`, body: `${d.lead.ref ? d.lead.ref + ' · ' : ''}We tried for a day. Please contact them yourself.` }); }
    else await store.bumpMailRetry(r.id, new Date(at + next * MIN).toISOString());
  }
}

// ---------- 3. still waiting ----------
const waits = (l, at) => !l.spam && l.status === 'NEW' && !l.first_reply_at && SOMEONE_WAITS.includes(l.type) && at - Date.parse(l.created_at) < REMIND_DAYS * 24 * HOUR;
async function remind(at = Date.now()) {
  const s = T.settings().lead_reminder || {};
  if (at - Date.parse(s.at || 0) < REMIND_EVERY || !awake(at)) return;
  const rows = (await store.overdueCandidates(0, { all: true })).filter(l => waits(l, at)).sort((a, b) => a.created_at < b.created_at ? -1 : 1);
  if (!rows.length || at - Date.parse(rows[0].created_at) < REMIND_AFTER) return;
  // Everyone who is reminded can also open it, whoever it was given to before.
  const all = D.people(); for (const l of rows) if (all.some(e => e !== l.assigned_to && !(l.watchers || []).includes(e))) await D.share(l).catch(() => {});
  const old = rows.filter(l => at - Date.parse(l.created_at) >= REMIND_AFTER), late = old.filter(T.isOverdue), today = new Date(at).toISOString().slice(0, 10);
  await store.setSetting('lead_reminder', { ...s, at: new Date(at).toISOString(), ...(late.length ? { mail_day: today } : {}) }); await T.refresh();
  const names = old.slice(0, 3).map(l => first(l.name)).join(', ') + (old.length > 3 ? ` and ${old.length - 3} more` : '');
  await D.tell(D.people(), { kind: 'waiting', tag: 'waiting', urgent: true, link: '/admin/mails?f=answer', title: old.length === 1 ? `${old[0].name} is still waiting for a reply` : `${old.length} people are still waiting for a reply`,
    body: `${old.length === 1 ? (old[0].promo || T.TYPE_LABEL[old[0].type] || 'Website') + '. Waiting' : names + '. The longest has waited'} ${ago(old[0].created_at, at)}.` });
  // Once a day, those past one business day also go to every director by email, until they are answered.
  if (late.length && s.mail_day !== today) await D.waitingEmail(late).catch(e => console.warn('[lead-care] email:', e.message));
}

async function tick() {
  if (busy || !store) return; busy = true;
  try { await saveAside(); await retryMails(); await remind(); } catch (e) { console.error('[lead-care]', e.message); } finally { busy = false; }
}
// deps: { tell(emails, note), people() → emails, share(lead), send(lead, kind), waitingEmail(leads) }
function start(s, deps) { store = s; D = deps; if (timer) return; timer = setInterval(tick, 30e3); timer.unref(); setTimeout(tick, 8e3).unref(); }
module.exports = { start, tick, keepAside, mailAgain, remind, retryMails, saveAside };

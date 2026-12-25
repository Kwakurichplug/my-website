'use strict';
// "Also today" on the portal's first page: what else waits besides the people who wrote. It only reads, and it only
// shows what that person can already open on the Phone, Mails and Money pages.
const T = require('./team');
const Q = require('./quotes');

async function extras(store, user, mine = []) {
  const out = { voice: [], quotes: [], price: 0 };
  try {
    out.voice = (await store.listVoicemails(60)).filter(v => !v.heard_at).map(v => ({ id: v.id, name: v.name || 'Website caller', at: v.created_at, said: v.summary || v.transcript || '' }));
    const pr = T.pricer(), wide = T.isOwner(user) || (pr && pr.email === user.email);
    const leads = wide ? await store.listLeads({}) : mine, byId = Object.fromEntries(leads.map(l => [l.id, l])), all = (await store.listQuotes({})).filter(q => byId[q.lead_id]);
    const day = new Date().toISOString().slice(0, 10);
    for (const q of all) {
      const kind = q.kind === 'invoice' && q.status === 'reported' ? 'paid' : q.kind === 'invoice' && ['sent', 'viewed'].includes(q.status) && q.due_date && q.due_date < day ? 'late' : q.kind !== 'invoice' && q.status === 'viewed' ? 'seen' : '';
      if (kind) out.quotes.push({ id: q.id, kind, name: byId[q.lead_id].name, sum: Q.money(Q.amountDue(q), q.currency), due: q.due_date, at: q.reported_at || q.viewed_at });
    }
    if (pr && pr.email === user.email) { const has = new Set(all.filter(q => q.status !== 'void').map(q => q.lead_id)); out.price = leads.filter(l => l.price_requested_at && !has.has(l.id) && !['WON', 'LOST'].includes(l.status)).length; }
  } catch (e) { console.warn('[today]', e.message); }
  return out;
}
module.exports = { extras };

'use strict';
// How clients pay us. A change counts only when a second director has agreed to it, because a changed account number
// is the oldest trick there is. Until then invoices keep showing the details everyone agreed to before.
const T = require('./team'), SG = require('./signing'), WHO = require('./who');
const who = u => String(u.name || '').trim().split(/\s+/)[0];
let store = null, tell = async () => {}; const init = (s, notify) => { store = s; tell = notify; };
const s = () => T.settings();
const current = () => String(s().pay_info || '').trim();
const waiting = () => s().pay_next && s().pay_next.text !== undefined ? s().pay_next : null;
const agreed = () => !!current() && !!s().pay_ok && s().pay_ok.text === current();
// Who may agree: the people the owner ticked under “Who does what”, else everyone who signs. Never whoever typed the details.
const others = email => { const not = l => l.filter(u => u && u.email !== email), p = not(WHO.picked('agree').map(T.byEmail)); return p.length ? p : not(SG.signers()); };
const canAgree = u => { if (!u) return false; const w = waiting(); return w ? others(w.by).some(x => x.email === u.email) : !!current() && !agreed() && !T.isOwner(u) && others((T.owner() || {}).email).some(x => x.email === u.email); };
async function put(k, v) { await store.setSetting(k, v); }

// Returns 'same', 'saved' (nobody else could agree) or 'waiting'.
async function save(user, text) {
  text = String(text || '').trim().slice(0, 2000); await T.refresh();
  const at = new Date().toISOString(), second = others(user.email);
  if (text === current() && (agreed() || !text || second.length)) { if (waiting()) { await put('pay_next', null); await T.refresh(); } return 'same'; }
  if (!second.length) { await put('pay_info', text); await put('pay_ok', { text, by: user.email, agreed: '', at }); await put('pay_next', null); await T.refresh(); return 'saved'; }
  await put('pay_next', { text, by: user.email, at }); await T.refresh();
  await tell(second.map(u => u.email), { kind: 'signature', tag: 'pay-details', urgent: true, link: '/admin/client-emails#pay', title: `${who(user)} changed how clients pay us`, body: 'Read it, check it with them by phone, then agree or say no. Clients see it only after you agree.' });
  await tell([user.email], { kind: 'signature', tag: 'pay-details', link: '/admin/client-emails#pay', title: 'Your payment details wait for a second director', body: 'Not you? Tell the other directors now.' });
  return 'waiting';
}
async function answer(user, yes) {
  await T.refresh(); if (!canAgree(user)) return { error: 'Someone else has to agree to this change.' };
  const w = waiting() || { text: current(), by: '' }, at = new Date().toISOString();
  if (yes) { await put('pay_info', w.text); await put('pay_ok', { text: w.text, by: w.by, agreed: user.email, at }); }
  else if (!waiting()) await put('pay_info', '');
  await put('pay_next', null); await T.refresh();
  await tell([...new Set([...SG.signers().map(u => u.email), w.by, user.email])].filter(Boolean), { kind: 'signature', tag: 'pay-details', link: '/admin/client-emails#pay', title: yes ? 'Payment details agreed' : 'Payment details not agreed', body: yes ? `${who(user)} agreed. New invoices show them.` : `${who(user)} said no, so nothing changed for clients.` });
  return { ok: true };
}
module.exports = { init, current, waiting, agreed, canAgree, save, answer, others };

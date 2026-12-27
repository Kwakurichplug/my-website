'use strict';
// How clients pay us. A change counts only when a second director has agreed to it, because a changed account number
// is the oldest trick there is. Until then invoices keep showing the details everyone agreed to before.
const T = require('./team'), SG = require('./signing');
const who = u => String(u.name || '').trim().split(/\s+/)[0];
let store = null, tell = async () => {}; const init = (s, notify) => { store = s; tell = notify; };
const s = () => T.settings();
const current = () => String(s().pay_info || '').trim();
const waiting = () => s().pay_next && s().pay_next.text !== undefined ? s().pay_next : null;
const agreed = () => !!current() && !!s().pay_ok && s().pay_ok.text === current();
const others = email => SG.signers().filter(u => u.email !== email);
const canAgree = u => { const w = waiting(); if (!SG.canSign(u)) return false; return w ? w.by !== u.email : !!current() && !agreed() && !T.isOwner(u); };
async function put(k, v) { await store.setSetting(k, v); }

// Returns 'same', 'saved' (nobody else could agree) or 'waiting'.
async function save(user, text) {
  text = String(text || '').trim().slice(0, 2000); await T.refresh();
  if (text === current()) { if (waiting()) { await put('pay_next', null); await T.refresh(); } return 'same'; }
  const at = new Date().toISOString(), second = others(user.email);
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
  await tell(SG.signers().map(u => u.email), { kind: 'signature', tag: 'pay-details', link: '/admin/client-emails#pay', title: yes ? 'Payment details agreed' : 'Payment details not agreed', body: yes ? `${who(user)} agreed. New invoices show them.` : `${who(user)} said no, so nothing changed for clients.` });
  return { ok: true };
}
module.exports = { init, current, waiting, agreed, canAgree, save, answer, others };

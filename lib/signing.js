'use strict';
// A director's own signature for letters and agreements.
//
// Rules this file keeps:
//  - Only the person who is signed in can save, change or remove their signature, with their own password.
//    No page, setting or function takes another person's name.
//  - It is stored sealed: locked with the site's secret AND tied to that one person, so a copy moved to
//    another person's row doesn't open.
//  - Nothing here puts a signature on anything. A signature goes on a document only when its owner opens
//    that document and signs it.
//  - Who may sign is a fixed list of accounts, not of names, so nobody becomes a director by renaming themselves.
//  - If someone else sets that person's password, the signature is removed first, or the password doesn't change.
const crypto = require('crypto');
const fs = require('fs');
const path = require('path');
const INK = require('../public/js/ink');
const T = require('./team');
const sec = require('./security');

let store = null;
async function init(s) {
  store = s;
  // First start only: note the three directors' accounts. A name that fits two people is left out, and so is one that's missing.
  if (Array.isArray(T.settings().signers) || !T.active().length) return;
  const found = DIRECTORS.map(n => T.active().filter(u => T.first(u) === n)).filter(x => x.length === 1).map(x => x[0].id);
  if (found.length) { await store.setSetting('signers', found); await T.refresh(); }
}
const HANDS = () => HANDS.data || (HANDS.data = JSON.parse(fs.readFileSync(path.join(__dirname, '..', 'public', 'js', 'hands.json'), 'utf8')));

// ---------- who can sign ----------
// The three directors' accounts, by id, kept in settings. After the first start only the owner changes the list, on the Team page.
const DIRECTORS = ['elvis', 'jeffery', 'mishel'];
function signers() {
  const set = T.settings().signers;
  return Array.isArray(set) ? T.active().filter(u => set.includes(u.id)) : [];
}
async function setSigner(person, on, from = {}) {
  const set = (Array.isArray(T.settings().signers) ? T.settings().signers : []).filter(x => x !== person.id);
  if (!on) await store.dropSignature(person.id, entry(person, 'removed', from));
  await store.setSetting('signers', on ? [...set, person.id] : set); await T.refresh();
}
const canSign = u => !!u && !!u.id && u.id !== 'env' && signers().some(x => x.id === u.id);

// ---------- sealing ----------
const key = () => crypto.hkdfSync('sha256', process.env.SESSION_SECRET || 'dev-only-secret-change-me', 'maple-journey', 'director-signature-v1', 32);
const tie = u => Buffer.from('signature:' + u.id + ':' + u.email);
function seal(u, data) {
  const iv = crypto.randomBytes(12), c = crypto.createCipheriv('aes-256-gcm', Buffer.from(key()), iv); c.setAAD(tie(u));
  const body = Buffer.concat([c.update(JSON.stringify(data), 'utf8'), c.final()]);
  return ['v1', iv.toString('base64url'), c.getAuthTag().toString('base64url'), body.toString('base64url')].join('.');
}
function open(u, sealed) {
  try {
    const [v, iv, tag, body] = String(sealed || '').split('.'); if (v !== 'v1') return null;
    const d = crypto.createDecipheriv('aes-256-gcm', Buffer.from(key()), Buffer.from(iv, 'base64url')); d.setAAD(tie(u)); d.setAuthTag(Buffer.from(tag, 'base64url'));
    return JSON.parse(Buffer.concat([d.update(Buffer.from(body, 'base64url')), d.final()]).toString('utf8'));
  } catch { return null; }
}

// ---------- what came from the page ----------
const letters = s => String(s).normalize('NFKD').replace(/[^a-z]/gi, '').toLowerCase();
function read(input, user) {
  const kind = input && input.kind;
  if (kind === 'drawn') {
    const s = INK.clean(input.strokes);
    if (!s) return { error: 'That drawing didn’t come through. Please clear it and sign again.' };
    if (!INK.enough(s)) return { error: 'That’s very short. Please sign the way you do on paper.' };
    return { data: { kind, strokes: s } };
  }
  if (kind === 'typed') {
    if (typeof input.text !== 'string' || typeof input.hand !== 'string') return { error: 'Please type your name and pick a style.' };
    const text = input.text.normalize('NFC').replace(/\s+/g, ' ').trim().slice(0, 60);
    if (!Object.prototype.hasOwnProperty.call(HANDS(), String(input.hand))) return { error: 'Please pick a style.' };
    const mine = String(user.name).split(/\s+/).map(letters).filter(x => x.length > 1), got = text.split(' ').map(letters);
    // Their first name, or its initial with a surname; and no name in it that isn't theirs.
    const own = got.includes(mine[0]) || (got.some(g => g.length <= 2 && mine[0] && g[0] === mine[0][0]) && mine.slice(1).some(n => got.includes(n)));
    if (!own || got.some(g => g.length > 2 && !mine.includes(g))) return { error: `Please type your own name, as it is in the portal: ${user.name}.` };
    if (!INK.typed(text, HANDS()[input.hand])) return { error: 'That name can’t be written in this style. Try another one, or draw it.' };
    return { data: { kind, text, hand: String(input.hand) } };
  }
  return { error: 'Please draw or type your signature first.' };
}
const shape = d => !d ? null : d.kind === 'drawn' ? INK.drawn(d.strokes) : INK.typed(d.text, HANDS()[d.hand]);

// The person's own password, with one count of wrong tries across every place that asks for it.
const WAIT = 'Too many tries. Please wait 15 minutes.';
function knows(user, password) {
  if (!user || !user.id) return false;
  if (sec.isLimited('ownpw:' + user.id, 8)) return 'wait';
  if (typeof password === 'string' && sec.verifyPassword(password.trim().slice(0, 200), user.hash)) return true;
  sec.rateLimit('ownpw:' + user.id, 8, 15 * 60e3); return false;
}

// ---------- saving, reading, removing: always the signed-in person ----------
async function mine(user) {
  if (!store || !canSign(user)) return null;
  const row = await store.getSignature(user.id); if (!row) return null;
  const data = open(user, row.sealed); if (!data) return { broken: true };
  return { kind: data.kind, text: data.text || '', hand: data.hand || '', strokes: data.strokes || null, shape: shape(data), saved_at: row.saved_at };
}
async function save(user, input, password, from = {}) {
  if (!canSign(user)) return { error: 'Only directors save a signature here.', code: 403 };
  const r = read(input, user); if (r.error) return { error: r.error, code: 422 };
  await T.refresh(); // the password may have been changed since this page was opened
  const now = T.all().find(u => u.id === user.id && u.active), pw = knows(now, password);
  if (pw === 'wait') return { error: WAIT, code: 429 };
  if (!canSign(now) || !pw) return { error: 'That password isn’t right. Your drawing is still here.', code: 401, field: 'password' };
  const had = !!(await store.getSignature(user.id));
  await store.setSignature(user.id, seal(now, r.data), entry(now, had ? 'changed' : 'saved', from));
  return { ok: true, had };
}
async function remove(user, from = {}) {
  return canSign(user) && store.dropSignature(user.id, entry(user, 'removed', from));
}
// Someone other than its owner is setting this person's password: take the signature out first, so it can't be used by them.
// Call it before the password changes. It throws if the signature can't be removed, and then the password must stay as it was.
// 'cleared' = a signature was removed; 'password' = there was none, but a director should still hear about it.
async function passwordSetByOther(person, from = {}) {
  if (!store || !person) return '';
  if (await store.dropSignature(person.id, entry(person, 'cleared', from))) return 'cleared';
  if (!canSign(person)) return '';
  await store.addSignatureLog(entry(person, 'password', from)); return 'password';
}
const entry = (user, what, { ip = '', ua = '' } = {}) => ({ user_id: user.id, user_email: user.email, what, ip_hash: ip ? sec.ipHash(ip) : '', ua: String(ua).slice(0, 200) });

// Who has saved one. A yes or no only: nobody sees another person's signature here.
async function ready() {
  const have = new Map(store ? (await store.listSignatures()).map(r => [r.user_id, r.sealed]) : []);
  return signers().map(u => ({ id: u.id, name: u.name, ready: have.has(u.id) && !!open(u, have.get(u.id)) }));
}
const history = user => store.listSignatureLog(user.id, 20);

module.exports = { init, knows, WAIT, signers, setSigner, canSign, mine, save, remove, passwordSetByOther, ready, history, shape, read, seal, open };

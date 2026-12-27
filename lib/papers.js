'use strict';
// The company's papers for a store booking, as PDFs: quote, order form, agreement, invoice, receipt, welcome letter, checklist, handover note.
// The forms and the agreement's words come from one private file that the owner uploads in the portal (table "papers").
// They are never part of this code, because this code is public.
const fs = require('fs'), path = require('path'), crypto = require('crypto');
const { PDFDocument, PDFName, PDFDict, PDFArray, PDFStream, PDFRef, rgb, pushGraphicsState, popGraphicsState, concatTransformationMatrix, drawObject } = require('pdf-lib');
const fontkit = require('@pdf-lib/fontkit');

const DIR = path.join(__dirname, '..', 'assets', 'papers'), files = {};
const asset = n => files[n] || (files[n] = fs.readFileSync(path.join(DIR, n)));
const INK = rgb(.078, .086, .102), SOFT = rgb(.357, .38, .42), RED = rgb(.839, .157, .157), LINE = rgb(.89, .898, .914), GOLD = rgb(.949, .718, .02), GREEN = rgb(.043, .42, .278);
const FORMS = ['quote', 'invoice', 'receipt', 'checklist', 'handover', 'letter'];
const NAMES = { quote: ['Quote', 'MJ-ART-076'], order: ['Order form', 'MJ-ART-076'], agreement: ['One-year store agreement', 'MJ-ART-074'], signed: ['Signed agreement', 'MJ-ART-074'], invoice: ['Invoice', 'MJ-ART-079'], receipt: ['Receipt', 'MJ-ART-080'], letter: ['Welcome letter', 'MJ-ART-078'], checklist: ['Store checklist', 'MJ-ART-077'], handover: ['Handover note', 'MJ-ART-081'] };

// ---------- money and dates, the way the papers write them ----------
const SIGN = { GHS: 'GH₵', CAD: 'CA$' }, UNIT = { GHS: ['Ghana cedi', 'Ghana cedis', 'pesewa', 'pesewas'], CAD: ['Canadian dollar', 'Canadian dollars', 'cent', 'cents'] };
const number = n => { n = Math.round((+n || 0) * 100) / 100; return n.toLocaleString('en-US', { minimumFractionDigits: n % 1 ? 2 : 0, maximumFractionDigits: 2 }); };
const cash = (n, cur) => (SIGN[cur] || cur + ' ') + number(n);
const ONES = 'zero one two three four five six seven eight nine ten eleven twelve thirteen fourteen fifteen sixteen seventeen eighteen nineteen'.split(' '), TENS = '  twenty thirty forty fifty sixty seventy eighty ninety'.split(' ');
function say(n) {
  if (n < 20) return ONES[n];
  if (n < 100) return TENS[Math.floor(n / 10)] + (n % 10 ? '-' + ONES[n % 10] : '');
  if (n < 1000) return ONES[Math.floor(n / 100)] + ' hundred' + (n % 100 ? ' and ' + say(n % 100) : '');
  const [d, w] = n < 1e6 ? [1000, 'thousand'] : [1e6, 'million'], r = n % d;
  return say(Math.floor(n / d)) + ' ' + w + (r ? (r < 100 ? ' and ' : ' ') + say(r) : '');
}
function inWords(n, cur) {
  const c = Math.round(n * 100), whole = Math.floor(c / 100), part = c % 100, u = UNIT[cur] || [cur, cur, 'cent', 'cents'];
  const t = say(whole) + ' ' + (whole === 1 ? u[0] : u[1]) + (part ? ' and ' + say(part) + ' ' + (part === 1 ? u[2] : u[3]) : '');
  return t[0].toUpperCase() + t.slice(1);
}
const zone = cur => cur === 'CAD' ? 'America/Toronto' : 'Africa/Accra';
const dayIn = (at, cur) => new Intl.DateTimeFormat('en-CA', { timeZone: zone(cur), year: 'numeric', month: '2-digit', day: '2-digit' }).format(new Date(at)); // 2027-01-05
const long = d => new Date(d + 'T12:00:00Z').toLocaleDateString('en-US', { weekday: 'long', month: 'long', day: 'numeric', year: 'numeric', timeZone: 'UTC' });
const short = d => new Date(d + 'T12:00:00Z').toLocaleDateString('en-US', { weekday: 'short', month: 'long', day: 'numeric', year: 'numeric', timeZone: 'UTC' });
const plus = (d, n) => new Date(Date.parse(d + 'T12:00:00Z') + n * 864e5).toISOString().slice(0, 10);

// ---------- the private file ----------
let store = null, held = null;
const init = s => { store = s; held = null; };
async function pack(maxAge = 60e3) {
  if (held && Date.now() - held.at < maxAge) return held.pack;
  const row = store && await store.getPapers('pack'); held = { at: Date.now(), pack: row ? { ...JSON.parse(row.body.toString('utf8')), sha: row.sha256, saved: row.at, by: row.by_email } : null };
  return held.pack;
}
const RUNS = x => Array.isArray(x) && x.length < 40 && x.every(r => r && typeof r.s === 'string' && r.s.length < 3000);
function check(p) {
  if (!p || p.kind !== 'maple-journey-papers' || !p.forms || !p.agreement || !Array.isArray(p.agreement.blocks)) return 'This isn’t the papers file. Please choose maple-journey-papers.json.';
  for (const f of FORMS) if (typeof p.forms[f] !== 'string' || Buffer.from(p.forms[f].slice(0, 12), 'base64').toString('latin1').slice(0, 5) !== '%PDF-') return `The ${NAMES[f][0].toLowerCase()} is missing from this file.`;
  const B = p.agreement.blocks; if (B.length < 10 || B.length > 200 || !B.every(b => b && ['h1', 'h2', 'p', 'li', 'show', 'packages'].includes(b.t) && (b.t === 'packages' || RUNS(b.x)))) return 'The agreement in this file can’t be read.';
  const all = JSON.stringify(B); if (!all.includes('{store}') || !all.includes('{owner}') || !B.some(b => b.t === 'packages')) return 'The agreement in this file has no place for the shop’s name.';
  return '';
}
// Saves the file only after every paper in it has been filled once for a made-up shop.
async function savePack(raw, by) {
  let p; try { p = JSON.parse(raw); } catch { return { error: 'This file can’t be read. Please choose maple-journey-papers.json.' }; }
  const bad = check(p); if (bad) return { error: bad };
  try { await samples(p); } catch (e) { return { error: 'One of the papers couldn’t be filled in: ' + e.message }; }
  const clean = JSON.stringify({ kind: p.kind, made: String(p.made || '').slice(0, 30), season: !!p.season, agreement: { title: String(p.agreement.title || '').slice(0, 80), ref: String(p.agreement.ref || '').slice(0, 20), blocks: p.agreement.blocks }, forms: Object.fromEntries(FORMS.map(f => [f, p.forms[f]])) });
  const sha = await store.setPapers('pack', Buffer.from(clean), by); held = null; return { ok: true, sha };
}

// ---------- filling a form ----------
const N = PDFName.of, nums = a => a.asArray().map(x => x.asNumber()), bare = n => n.replace(/_+\d+$/, '').replace(/_+/g, '_').replace(/_$/, '');
// Turns filled boxes into part of the page, so nobody can type over them afterwards.
function flat(pdf) {
  for (const page of pdf.getPages()) {
    const an = page.node.Annots(); if (!an) continue; const keep = [];
    for (let i = 0; i < an.size(); i++) {
      const d = an.lookup(i, PDFDict); if (String(d.get(N('Subtype'))) !== '/Widget') { keep.push(an.get(i)); continue; }
      const ap = d.lookup(N('AP')); if (!ap) continue; let ref = ap.get(N('N')), n = ap.lookup(N('N'));
      if (!(n instanceof PDFStream) && n instanceof PDFDict) { const st = d.get(N('AS')); ref = st && n.get(st); n = st && n.lookup(st); }
      if (!(n instanceof PDFStream)) continue; if (!(ref instanceof PDFRef)) ref = pdf.context.register(n);
      const r = nums(d.lookup(N('Rect'), PDFArray)), b = n.dict.lookup(N('BBox')) ? nums(n.dict.lookup(N('BBox'), PDFArray)) : [0, 0], key = page.node.newXObject('Box', ref);
      page.pushOperators(pushGraphicsState(), concatTransformationMatrix(1, 0, 0, 1, Math.min(r[0], r[2]) - b[0], Math.min(r[1], r[3]) - b[1]), drawObject(key), popGraphicsState());
    }
    page.node.set(N('Annots'), pdf.context.obj(keep));
  }
  pdf.catalog.delete(N('AcroForm'));
}
const fit = (font, s, chars) => [...String(s == null ? '' : s).normalize('NFC').replace(/[\u0000-\u0009\u000b-\u001f]/g, ' ')].filter(c => c === '\n' || chars.has(c.codePointAt(0))).join('');
// labels: { 'Invoice_number': 'INV-1', 'Quote_number#2': … }, boxes: { 0: 'first box without a label' }, ticks: [0, 3] in the order they stand on the paper
async function form(bytes, { labels = {}, boxes = {}, ticks = [], big = [], pages = null, stamp = null }) {
  const pdf = await PDFDocument.load(bytes); pdf.registerFontkit(fontkit);
  const inter = await pdf.embedFont(asset('emb-Inter-Regular.ttf'), { subset: false, features: { calt: false, case: false } }), chars = new Set(inter.getCharacterSet());
  const f = pdf.getForm(), all = f.getFields(), texts = all.filter(x => x.constructor.name !== 'PDFCheckBox'), checks = all.filter(x => x.constructor.name === 'PDFCheckBox');
  // The boxes were saved top to bottom; put their corners in the usual order first.
  for (const x of all) for (const w of x.acroField.getWidgets()) { const r = nums(w.dict.lookup(N('Rect'), PDFArray)); w.dict.set(N('Rect'), pdf.context.obj([Math.min(r[0], r[2]), Math.min(r[1], r[3]), Math.max(r[0], r[2]), Math.max(r[1], r[3])])); }
  const put = (t, v, large) => {
    if (!t) return; const w = t.acroField.getWidgets()[0].getRectangle(), many = bare(t.getName()) === 'howtopay', s = fit(inter, v, chars); let z = large ? 14 : many ? 8.6 : 9.6;
    while (!many && z > 5.5 && inter.widthOfTextAtSize(s, z) > w.width - 9) z -= .3;
    t.acroField.setDefaultAppearance(`0.08 0.09 0.1 rg /F ${z.toFixed(1)} Tf`); if (many) t.enableMultiline(); if (t.getMaxLength && t.getMaxLength() != null) t.removeMaxLength(); t.setText(s); t.updateAppearances(inter);
  };
  for (const [k, v] of Object.entries(labels)) { const [name, nth = 1] = k.split('#'), hit = texts.filter(x => bare(x.getName()) === name)[nth - 1]; if (!hit) throw new Error(`the box “${name.replace(/_/g, ' ')}” isn’t on it`); put(hit, v, false); }
  const plain = texts.filter(x => bare(x.getName()) === 'i');
  for (const [k, v] of Object.entries(boxes)) { if (!plain[k]) throw new Error(`box ${+k + 1} isn’t on it`); put(plain[k], v, big.includes(+k)); }
  for (const i of ticks) { if (!checks[i]) throw new Error(`tick box ${i + 1} isn’t on it`); checks[i].check(); }
  flat(pdf); if (stamp) await stamp(pdf);
  if (pages) for (let i = pdf.getPageCount() - 1; i >= 0; i--) if (!pages.includes(i)) pdf.removePage(i);
  return Buffer.from(await pdf.save());
}

// A signature's outline, sitting on a line. shape: { box: [x, y, w, h], d: 'M…' } from public/js/ink.js
function sign(page, shape, x, y, w, h) {
  const [bx, by, bw, bh] = shape.box, s = Math.min(w / bw, h / bh);
  page.drawSvgPath(shape.d, { x: x - bx * s, y: y + (by + bh) * s, scale: s, color: rgb(.07, .1, .28), borderWidth: 0 });
}

// ---------- each paper. b = the facts of one booking (see lib/journey.js, facts()) ----------
const pk = b => ({ 'open-door': 0, 'warm-welcome': 1, 'full-house': 2 }[b.pack.id]), cur = b => b.cur === 'GHS' ? 0 : 1, bytes = (p, f) => Buffer.from(p.forms[f], 'base64');
const partTick = (b, n) => n === 1 ? 0 : b.parts.length === 2 ? 1 : n; // the five ticks: to book · 40% · Full House 20% site · Full House 20% web app · something else
const quote = (p, b) => form(bytes(p, 'quote'), { pages: [0], ticks: [cur(b), 2 + pk(b)],
  labels: { 'Quote_number': b.quote, 'Date': short(b.quoted), 'Good_until': short(b.good), 'Prepared_for_store': b.shop, 'Prepared_by': 'Maple Journey Technologies', 'To_book': cash(b.parts[0].amount, b.cur), 'Before_you_open': cash(b.parts[1].amount, b.cur), 'Web_app_ready_Full_House': b.parts[2] ? cash(b.parts[2].amount, b.cur) : 'Not in this package' },
  boxes: { 0: cash(b.total, b.cur), 5: 'None', 6: cash(b.total, b.cur) } });
const order = (p, b) => form(bytes(p, 'quote'), { pages: [1], labels: { 'Quote_number#2': b.quote, 'Package_and_total_price': `${b.pack.name}, ${cash(b.total, b.cur)}`, 'Store_name_spelled_your_way': b.shop, 'Owner_s_full_name': b.owner, 'WhatsApp_number': b.whatsapp, 'Email': b.email, 'Town_area_and_nearest_landmark': b.town, 'What_you_sell': b.sells, 'Web_address_you_d_like_com': b.web1, 'Second_choice_com': b.web2, 'The_design_you_picked': b.design, 'Full_name': 'Signed on the agreement', 'Date#2': short(b.ordered), 'Full_name#2': 'Signed on the agreement' } });
const invoice = (p, b, v) => form(bytes(p, 'invoice'), { ticks: [cur(b), 2 + partTick(b, v.n)], big: [8],
  labels: { 'Invoice_number': v.number, 'Invoice_date': short(v.date), 'Pay_by': short(v.due), 'Bill_to_store': b.shop, 'Owner_s_full_name': b.owner, 'Town_or_address': b.town, 'WhatsApp_or_email': b.email, 'howtopay': v.pay },
  boxes: { 0: `${b.pack.name}, one year: ${v.what}`, 1: cash(v.amount, b.cur), 6: cash(v.amount, b.cur), 7: 'None', 8: cash(v.amount, b.cur) } });
const HOW = ['Mobile money', 'Bank transfer', 'Card', 'Cash'];
const receipt = (p, b, v) => form(bytes(p, 'receipt'), { ticks: [cur(b), 2 + partTick(b, v.n), ...(HOW.includes(v.how) ? [7 + HOW.indexOf(v.how)] : [])], big: [0],
  labels: { 'Receipt_number': v.receipt, 'Date_we_received_it': short(v.date), 'For_invoice_number': v.number, 'Received_from': b.owner, 'Store': b.shop, 'Amount_in_words': inWords(v.amount, b.cur), 'Payment_reference': v.ref || v.number, 'Paid_so_far_in_total': cash(v.sofar, b.cur), 'Still_to_pay': v.left ? cash(v.left, b.cur) : 'Nothing', 'Full_name': 'Sent by the company, no signature needed' },
  boxes: { 0: number(v.amount) } });
const handover = (p, b) => form(bytes(p, 'handover'), { ticks: [0, 1, 2, ...(b.pack.id === 'full-house' && b.webapp ? [3] : []), 4, ...(b.pack.id === 'open-door' ? [] : [5]), 6, ...(b.pack.pictures ? [7] : [])],
  labels: { 'Your_web_address': b.address, 'Your_package': b.pack.name, 'Opened_on_your_year_starts': short(b.opened), 'Your_year_ends_on': short(b.ends), 'Your_contact': b.contact } });
const checklist = p => bytes(p, 'checklist'); // stays a form, so a shop can type in it
const letter = (p, b, who) => form(bytes(p, 'letter'), { labels: { 'Date': long(who.day), 'Store': b.shop, 'Your_contact_at_Maple_Journey': who.name }, boxes: { 0: b.first },
  stamp: async pdf => {
    const page = pdf.getPage(0); pdf.registerFontkit(fontkit); const bold = await pdf.embedFont(asset('emb-Montserrat-Bold.ttf'), { subset: true }), reg = await pdf.embedFont(asset('emb-Inter-Regular.ttf'), { subset: false, features: { calt: false, case: false } });
    if (who.shape) sign(page, who.shape, 54, 100, 200, 30);
    page.drawRectangle({ x: 51, y: 61, width: 2.6, height: 28, color: RED }); page.drawText(who.name, { x: 65, y: 78, size: 11, font: bold, color: INK }); page.drawText(who.title + ', Maple Journey Technologies', { x: 65, y: 64.5, size: 8.8, font: reg, color: SOFT });
  } });

// ---------- the agreement: the same words on the phone page and on the PDF ----------
// Fills in the shop's own facts and leaves the season line out when the price isn't the season price.
function agreementWords(p, b) {
  const put = s => s.replace(/\{(store|owner|design|law)\}/g, (_, k) => ({ store: b.shop, owner: b.owner, design: b.design || 'the one you pick with us', law: b.cur === 'GHS' ? 'Ghana' : 'Ontario, Canada' })[k]);
  const blocks = p.agreement.blocks.filter(x => !x.season || b.season).map(x => x.t === 'packages' ? { t: 'packages', rows: b.table.map(r => [r.id === b.pack.id, r.name, r.price, ...r.parts]) } : x.t === 'show' ? { t: 'show', x: x.x, yes: !!b.show } : { t: x.t, x: x.x.map(r => ({ s: put(r.s), ...(r.b ? { b: 1 } : {}) })) });
  return { title: p.agreement.title, ref: p.agreement.ref, shop: b.shop, owner: b.owner, email: b.email, number: b.quote, blocks };
}
const HEADS = ['Package', 'For the year', 'To book', 'Just before your site opens', 'When your web app is ready'];
const fingerprint = words => crypto.createHash('sha256').update(JSON.stringify(words)).digest('hex');

async function agreement(words, { client = null, us = null } = {}) {
  const pdf = await PDFDocument.create(); pdf.registerFontkit(fontkit); pdf.setTitle(`${words.title}, ${words.shop}`); pdf.setAuthor('Maple Journey Technologies');
  const get = (n, subset = true) => pdf.embedFont(asset(n), { subset, features: { calt: false, case: false } });
  const R = await get('emb-Inter-Regular.ttf'), B = await get('emb-Inter-Bold.ttf'), M = await get('emb-Montserrat-Bold.ttf'), X = await get('emb-Montserrat-ExtraBold.ttf'), logo = await pdf.embedPng(asset('logo.png')), chars = new Set(R.getCharacterSet());
  const L = 51, W = 493, TOP = 731, END = 66; let page, y; const pages = [], c = s => fit(R, s, chars).replace(/\n/g, ' ');
  const right = (t, x, yy, size, font, color) => page.drawText(t, { x: x - font.widthOfTextAtSize(t, size), y: yy, size, font, color });
  const add = () => {
    page = pdf.addPage([595.28, 841.89]); pages.push(page); y = TOP;
    const h = 35, w = logo.width * h / logo.height; page.drawImage(logo, { x: L, y: 775, width: w, height: h });
    right('MAPLE JOURNEY INTERNATIONAL LTD', L + W, 801, 8.4, M, INK); [['maplejourney.tech  ·  info@maplejourney.tech', 789], ['WhatsApp +1 365 440 8163', 777.5], ['Ghana  ·  Canada', 766]].forEach(([t, yy]) => right(t, L + W, yy, 7.8, R, SOFT));
    [RED, GOLD, GREEN].forEach((color, i) => page.drawRectangle({ x: L + i * W / 3, y: 754, width: W / 3, height: 2.5, color }));
  };
  const room = h => { if (y - h < END) add(); };
  // Words with bold parts, broken into lines.
  const lines = (runs, size, width, F = R, FB = B) => {
    const out = [[]]; let x = 0;
    for (const r of runs) { const f = r.b ? FB : F; for (const w of c(r.s).split(/(\s+)/)) { if (!w) continue; const ww = f.widthOfTextAtSize(w, size); if (/^\s+$/.test(w)) { if (x) { out[out.length - 1].push([' ', f, f.widthOfTextAtSize(' ', size)]); x += f.widthOfTextAtSize(' ', size); } continue; } if (x && x + ww > width) { out.push([]); x = 0; } out[out.length - 1].push([w, f, ww]); x += ww; } }
    return out;
  };
  const text = (runs, { size = 10.2, lead = 15.2, x = L, width = W, after = 6, color = INK, F, FB, keep = 0 } = {}) => {
    const ls = lines(runs, size, width, F, FB); room(Math.min(2, ls.length) * lead + keep);
    for (const l of ls) { room(lead); let xx = x; for (const [w, f, ww] of l) { if (w !== ' ') page.drawText(w, { x: xx, y: y - size, size, font: f, color }); xx += ww; } y -= lead; }
    y -= after;
  };
  const box = (x, yy, on) => { page.drawRectangle({ x, y: yy, width: 9, height: 9, borderColor: INK, borderWidth: .9, color: rgb(1, 1, 1) }); if (on) page.drawSvgPath('M1.8 4.8 L4 7 L7.6 2.4', { x, y: yy + 9, borderColor: INK, borderWidth: 1.3 }); };
  const table = (heads, rows, cols, size = 9) => {
    const cells = (r, f) => r.map((t, i) => lines([{ s: String(t) }], size, cols[i] - 12, f, f)), draw = (ls, x, yy, color) => ls.forEach((l, k) => { let xx = x; for (const [w, f, ww] of l) { if (w !== ' ') page.drawText(w, { x: xx, y: yy - k * (size + 3.4), size, font: f, color }); xx += ww; } });
    const H = cells(heads, M), hh = Math.max(...H.map(l => l.length)) * (size + 3.4) + 10; room(hh + 40); page.drawRectangle({ x: L, y: y - hh, width: W, height: hh, color: INK }); let x = L; H.forEach((l, i) => { draw(l, x + 7, y - 7 - size * .8, rgb(1, 1, 1)); x += cols[i]; }); y -= hh;
    for (const { on, r } of rows) { const C = cells(r, on ? B : R), h = Math.max(...C.map(l => l.length)) * (size + 3.4) + 11; room(h); if (on) page.drawRectangle({ x: L, y: y - h, width: W, height: h, color: rgb(.992, .925, .925) }); x = L; C.forEach((l, i) => { if (!i && on !== undefined) box(x + 7, y - 7 - 8.4, on); draw(l, x + 7 + (!i && on !== undefined ? 15 : 0), y - 7 - size * .8, INK); x += cols[i]; }); page.drawRectangle({ x: L, y: y - h, width: W, height: .7, color: LINE }); y -= h; }
    y -= 9;
  };
  add(); page.drawText('AGREEMENT', { x: L, y: y - 8, size: 7.6, font: M, color: RED }); y -= 17;
  for (const b of words.blocks) {
    if (b.t === 'h1') { const t = c(b.x.map(r => r.s).join('')), i = t.lastIndexOf(' '), a = t.slice(0, i + 1); page.drawText(a, { x: L, y: y - 24, size: 25, font: X, color: INK }); page.drawText(t.slice(i + 1), { x: L + X.widthOfTextAtSize(a, 25), y: y - 24, size: 25, font: X, color: RED }); y -= 43; }
    else if (b.t === 'h2') { y -= 8; text(b.x, { size: 12.2, lead: 17, after: 3, F: M, FB: M, keep: 32 }); }
    else if (b.t === 'li') { room(30); page.drawCircle({ x: L + 5, y: y - 6.5, size: 1.6, color: INK }); text(b.x, { x: L + 14, width: W - 14, after: 3 }); }
    else if (b.t === 'packages') table(HEADS, b.rows.map(([on, ...r]) => ({ on, r: r.length === 4 ? [...r, 'Nothing'] : r })), [106, 82, 94, 106, 105]);
    else if (b.t === 'show') { text(b.x, { after: 2 }); room(16); box(L, y - 10, b.yes); page.drawText('Yes', { x: L + 14, y: y - 9.2, size: 10.2, font: R, color: INK }); box(L + 46, y - 10, !b.yes); page.drawText('No', { x: L + 60, y: y - 9.2, size: 10.2, font: R, color: INK }); y -= 20; }
    else text(b.x);
  }
  // Both signatures, side by side.
  room(196); y -= 8; text([{ s: 'Signed' }], { size: 12.2, lead: 17, after: 4, F: M, FB: M });
  const y0 = y; [['For the store', client, L, 'Owner'], ['For Maple Journey', us, L + 256, 'Director']].forEach(([t, s, x, role]) => {
    page.drawText(t, { x, y: y0 - 11, size: 11, font: M, color: INK }); if (s && s.shape) sign(page, s.shape, x + 4, y0 - 68, 190, 46); page.drawRectangle({ x, y: y0 - 72, width: 228, height: .9, color: INK });
    [['FULL NAME', s ? s.name : ''], ['ROLE', s ? role : ''], ['DATE', s ? long(s.day) : '']].forEach(([l, v], i) => { const yy = y0 - 86 - i * 32; page.drawText(l, { x, y: yy, size: 6.8, font: M, color: SOFT }); page.drawText(c(v), { x, y: yy - 14, size: 10, font: R, color: INK }); page.drawRectangle({ x, y: yy - 18, width: 228, height: .6, color: rgb(.68, .706, .741) }); });
  }); y = y0 - 180;
  // How it was signed: who, when, how, and a mark of the exact words.
  if (client) {
    add(); page.drawText('SIGNING RECORD', { x: L, y: y - 8, size: 7.6, font: M, color: RED }); y -= 17; page.drawText('How this was signed', { x: L, y: y - 19, size: 20, font: X, color: INK }); y -= 40;
    text([{ s: 'Both sides read this agreement on a screen and signed it there. Each signature was made by its owner, for this agreement only.' }], { after: 10 });
    const row = s => [s.name, s.how, s.at, s.via];
    table(['Who', 'How', 'When', 'Signed in through'], [client, us].filter(Boolean).map(s => ({ r: row(s) })), [128, 110, 130, 125]);
    text([{ s: 'Mark of the exact words both sides signed', b: 1 }], { size: 9.4, after: 0 }); text([{ s: fingerprint(words).match(/.{8}/g).join(' ') }], { size: 8.6, color: SOFT, after: 8 });
    text([{ s: 'If one letter of the agreement changes, this mark changes too. Maple Journey Technologies keeps this file and its record for at least six years.' }], { size: 9.4, lead: 14, color: SOFT });
  }
  pages.forEach((pg, i) => { page = pg; pg.drawRectangle({ x: L, y: 49, width: W, height: .7, color: LINE }); pg.drawText('Maple Journey', { x: L, y: 37, size: 7.4, font: B, color: RED }); pg.drawText(` Technologies  ·  ${words.title}  ·  ${words.ref}`, { x: L + B.widthOfTextAtSize('Maple Journey', 7.4), y: 37, size: 7.4, font: R, color: SOFT }); right(`Page ${i + 1} / ${pages.length}`, L + W, 37, 7.4, R, SOFT); });
  return Buffer.from(await pdf.save());
}

// ---------- one made-up shop, to try a new file and to show each paper in the portal ----------
const NY = require('../content/newyear');
const TABLE = (cc, season = true) => NY.PROMO.packages.map(k => { const price = season ? NY.seasonPrice(k.normal[cc]) : k.normal[cc], C = cc === 'ghs' ? 'GHS' : 'CAD'; return { id: k.id, name: k.name, price: cash(price, C), parts: require('./quotes').totals({ kind: 'proposal', items: [{ qty: 1, price }], plan: require('./quotes').planFor(k.id === 'full-house' ? 'three' : 'two') }).parts.map(x => `${x.pct}%: ${cash(x.amount, C)}`) }; });
const SAMPLE = () => ({ shop: 'Abena’s Kitchen', owner: 'Abena Owusu', first: 'Abena', email: 'abena@abenaskitchen.example', whatsapp: '+233 00 000 0000', town: 'Kumasi, Adum, by the post office', sells: 'Jollof, waakye and drinks', web1: 'abenaskitchen.example', web2: 'eatabenas.example', design: 'Warm kitchen', show: true, season: true, pack: NY.byId('warm-welcome'), cur: 'GHS', total: 5250, parts: [{ amount: 3150, pct: 60 }, { amount: 2100, pct: 40 }], table: TABLE('ghs'), quote: 'Q-1042', quoted: '2027-01-05', good: '2027-01-15', ordered: '2027-01-06', address: 'abenaskitchen.example', opened: '2027-01-14', ends: '2028-01-13', contact: 'Maple Journey Technologies' });
const TRY = {
  quote: (p, b) => quote(p, b), order: (p, b) => order(p, b), agreement: (p, b) => agreement(agreementWords(p, b)),
  invoice: (p, b) => invoice(p, b, { n: 1, number: 'INV-1042', date: '2027-01-06', due: '2027-01-13', what: 'first 60%', amount: 3150, pay: 'Your payment details show here,\nonce you fill them in.' }),
  receipt: (p, b) => receipt(p, b, { n: 1, receipt: 'R-1042', number: 'INV-1042', date: '2027-01-07', amount: 3150, sofar: 3150, left: 2100, how: 'Mobile money' }),
  letter: (p, b) => letter(p, b, { name: 'Director’s name', title: 'Director', day: '2027-01-07', shape: null }), checklist: p => checklist(p), handover: (p, b) => handover(p, b)
};
async function samples(p) { const b = SAMPLE(), out = {}; for (const [k, f] of Object.entries(TRY)) { try { out[k] = await f(p, b); } catch (e) { throw new Error(`${NAMES[k][0]}, ${e.message}`); } } return out; }
const sample = async k => { const p = await pack(); return p && TRY[k] ? TRY[k](p, SAMPLE()) : null; };

module.exports = { init, pack, savePack, samples, sample, SAMPLE, TABLE, NAMES, HOW, HEADS, quote, order, invoice, receipt, letter, checklist, handover, agreement, agreementWords, fingerprint, cash, number, inWords, zone, dayIn, long, short, plus };

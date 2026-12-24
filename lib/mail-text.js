'use strict';
// Turning email into plain, safe text for the portal. Nothing from an email is ever put on a page as HTML by this file:
// what comes out is text, and the page escapes it.

const NAMED = { amp: '&', lt: '<', gt: '>', quot: '"', apos: "'", nbsp: ' ', ndash: '–', mdash: '—', hellip: '…', rsquo: '’', lsquo: '‘', rdquo: '”', ldquo: '“', copy: '©', reg: '®', trade: '™', euro: '€', pound: '£', bull: '•', middot: '·', eacute: 'é', egrave: 'è', agrave: 'à', ccedil: 'ç', zwnj: '', zwj: '', shy: '', ensp: ' ', emsp: ' ', thinsp: ' ' };
const point = n => { try { return n > 0 && n <= 0x10ffff ? String.fromCodePoint(n) : ''; } catch { return ''; } };
const decode = s => s.replace(/&(#x[0-9a-f]{1,6}|#\d{1,7}|[a-z]{2,8});/gi, (m, e) => e[0] === '#' ? point(e[1].toLowerCase() === 'x' ? parseInt(e.slice(2), 16) : parseInt(e.slice(1), 10)) : e.toLowerCase() in NAMED ? NAMED[e.toLowerCase()] : m);
const attr = (tag, name) => { const m = new RegExp('\\s' + name + '\\s*=\\s*("([^"]*)"|\'([^\']*)\'|([^\\s>]+))', 'i').exec(tag); return m ? decode(m[2] ?? m[3] ?? m[4] ?? '') : ''; };
const SKIP = new Set(['script', 'style', 'head', 'title', 'noscript', 'template', 'svg', 'object', 'select', 'textarea']);
const VOID = new Set(['br', 'hr', 'img', 'input', 'meta', 'link', 'col', 'wbr', 'area', 'base', 'source', 'embed', 'param', 'track']);
const BLOCK = new Set(['p', 'div', 'tr', 'table', 'ul', 'ol', 'h1', 'h2', 'h3', 'h4', 'h5', 'h6', 'blockquote', 'section', 'article', 'header', 'footer', 'pre', 'center', 'hr']);

// One pass over the email's HTML: readable text, plus every web address behind a link.
function fromHtml(src) {
  const s = String(src || '').slice(0, 600 * 1024), links = [];
  let out = '', i = 0, skip = null, depth = 0, a = null;
  while (i < s.length) {
    const lt = s.indexOf('<', i);
    if (!skip) out += decode(s.slice(i, lt < 0 ? s.length : lt).replace(/\s+/g, ' '));
    if (lt < 0) break;
    if (s.startsWith('<!--', lt)) { const e = s.indexOf('-->', lt + 4); i = e < 0 ? s.length : e + 3; continue; }
    const gt = s.indexOf('>', lt);
    if (gt < 0) { if (!skip) out += decode(s.slice(lt, lt + 2000)); break; }
    const tag = s.slice(lt, gt + 1), m = /^<(\/?)([a-z][a-z0-9]*)/i.exec(tag);
    i = gt + 1;
    if (!m) { if (!/^<[!?/]/.test(tag)) { if (!skip) out += '<'; i = lt + 1; } continue; }
    const close = !!m[1], name = m[2].toLowerCase();
    if (skip) { if (name === skip && !/\/>$/.test(tag)) { depth += close ? -1 : 1; if (depth <= 0) skip = null; } continue; }
    if (!close && !VOID.has(name) && !/\/>$/.test(tag) && (SKIP.has(name) || (tag.length < 4000 && /display\s*:\s*none|mso-hide\s*:\s*all/i.test(attr(tag, 'style'))))) { skip = name; depth = 1; continue; }
    if (name === 'br') out += '\n';
    else if (name === 'li' && !close) out += '\n• ';
    else if ((name === 'td' || name === 'th') && close) out += ' ';
    else if (BLOCK.has(name)) out += close || name === 'hr' ? '\n' : (out && !out.endsWith('\n') ? '\n' : '');
    if ((name === 'p' || /^h[1-6]$/.test(name)) && close) out += '\n';
    if (name === 'a') {
      if (!close) { const h = attr(tag, 'href').trim(); a = /^https?:\/\//i.test(h) ? { h, at: out.length } : null; if (a) links.push(h); }
      else if (a) { const t = out.slice(a.at).trim(); if (t && !t.includes(a.h.replace(/^https?:\/\//i, '').replace(/\/$/, '')) && t.length < 200) out += ` (${a.h})`; a = null; }
    }
    if (out.length > 400 * 1024) break;
  }
  return { text: tidy(out), links };
}
const tidy = t => String(t || '').replace(/\r\n?/g, '\n').replace(/[\u200b\u200c\u200d\u2060\ufeff\u034f\u00ad]/g, '').replace(/[\u202a-\u202e\u2066-\u2069]/g, '').replace(/\u00a0/g, ' ').split('\n').map(l => l.replace(/[ \t]+/g, ' ').trim()).join('\n').replace(/\n{3,}/g, '\n\n').trim();
const linksIn = t => (String(t || '').match(/https?:\/\/[^\s<>"')\]]+/gi) || []).slice(0, 200);

// Splits a reply from the older messages quoted under it.
const QUOTE = [
  /^On .{6,220}\b(wrote|writes):\s*$/i, /^Le .{6,220} a écrit\s*:\s*$/i, /^El .{6,220} escribió:\s*$/i, /^Am .{6,220} schrieb .{2,160}:\s*$/i,
  /^-{2,}\s*(original message|forwarded message|message d.origine)\s*-{2,}\s*$/i, /^_{10,}\s*$/, /^From:\s.+$/i
];
function split(text) {
  const lines = String(text || '').split('\n');
  for (let i = 0; i < lines.length; i++) {
    const one = lines[i].trim(), two = (one + ' ' + (lines[i + 1] || '').trim()).trim();
    let hit = QUOTE.slice(0, 6).some(r => r.test(one)) || (/^(On|Le|El|Am) /.test(one) && QUOTE.slice(0, 4).some(r => r.test(two)));
    // "From:" starts a quote only when it heads a block of mail headers.
    if (!hit && QUOTE[6].test(one)) hit = /^(sent|date|to|subject):/im.test(lines.slice(i + 1, i + 5).join('\n'));
    if (!hit && /^>/.test(one)) hit = lines.slice(i).filter(l => l.trim()).every(l => /^\s*>/.test(l));
    if (hit && lines.slice(0, i).join('').trim()) return { top: lines.slice(0, i).join('\n').trim(), rest: lines.slice(i).join('\n').trim() };
  }
  return { top: String(text || '').trim(), rest: '' };
}
// An email that someone passed on: who first wrote it, when, and their words, read from the lines that mail apps put on top of
// a forward. Those lines are plain text that anyone can type, so what comes out is what the email says, not a proven sender.
const FWD = /^(>\s*)?(-{2,}\s*(forwarded message|message transféré|mensaje reenviado|weitergeleitete nachricht)\s*-{2,}|begin forwarded message:?|-{2,}\s*original message\s*-{2,})\s*$/i;
const FIELD = /^\*?(from|date|sent|subject|to|cc|reply-to|de|envoyé|objet|à)\s*:\s*\*?\s*(.*)$/i;
const FIELD_EN = { de: 'from', 'envoyé': 'date', sent: 'date', objet: 'subject', 'à': 'to' };
function forwarded(text, subject = '') {
  let lines = String(text || '').split('\n'), at = lines.findIndex(l => FWD.test(l.trim())), from = at + 1;
  if (at < 0 || at > 60) {
    if (!/^\s*(fwd?|tr|wg)\s*:/i.test(subject)) return null;
    at = from = lines.findIndex((l, i) => /^\*?(from|de)\s*:/i.test(l.trim()) && lines.slice(i + 1, i + 6).filter(x => FIELD.test(x.trim())).length >= 2);
    if (at < 0 || at > 60) return null;
  }
  const note = lines.slice(0, at).join('\n').replace(/^_{10,}\s*$/gm, '').trim();
  if (note.length > 3000 || split(note).rest) return null; // an answer with an old forward further down
  lines = lines.slice(from); if (/^>/.test((lines.find(l => l.trim()) || ''))) lines = lines.map(l => l.replace(/^>\s?/, ''));
  const h = {}; let i = 0, last = '';
  for (; i < lines.length && i < 40; i++) {
    const l = lines[i].trim(), f = FIELD.exec(l);
    if (f) { last = f[1].toLowerCase(); last = FIELD_EN[last] || last; if (!(last in h)) h[last] = f[2].trim(); }
    else if (!l) { if (h.from) break; }
    else if (last && h.from !== undefined && (last === 'to' || last === 'cc' || (last === 'from' && !/@/.test(h.from)))) h[last] += ' ' + l;
    else break;
  }
  const a = /([^\s<>()[\]"',;:]+@[^\s<>()[\]"',;:]+\.[a-z]{2,24})/i.exec(h.from || ''); if (!a) return null;
  const name = h.from.slice(0, h.from.indexOf(a[1])).replace(/[<("'*]+\s*$/, '').replace(/^["'*\s]+|["'*\s]+$/g, '').slice(0, 120);
  return { note, name, email: a[1].toLowerCase(), date: (h.date || '').replace(/\*/g, '').slice(0, 60), subject: (h.subject || '').replace(/\*/g, '').trim().slice(0, 300), body: lines.slice(i).join('\n').trim() };
}
const snippet = (t, n = 140) => { const s = split(t).top.replace(/\s*\(https?:\/\/[^)\s]+\)/g, '').replace(/https?:\/\/\S+/g, '').replace(/\s+/g, ' ').trim(); return s.length > n ? s.slice(0, n - 1).trimEnd() + '…' : s; };
const baseSubject = s => String(s || '').replace(/^\s*((re|fw|fwd|aw|sv|tr|wg)\s*(\[\d+\])?\s*:\s*)+/i, '').replace(/\s+/g, ' ').trim();

module.exports = { forwarded, fromHtml, tidy, split, snippet, baseSubject, linksIn, decode };

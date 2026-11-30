'use strict';
// Tiny safe templating: html`...` escapes every interpolated value unless it is
// already marked safe (the result of another html`` call or raw()).
class Safe { constructor(s) { this.s = s; } toString() { return this.s; } }

const ESC = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' };
function esc(v) { return String(v).replace(/[&<>"']/g, c => ESC[c]); }

function render(v) {
  if (v === null || v === undefined || v === false) return '';
  if (v instanceof Safe) return v.s;
  if (Array.isArray(v)) return v.map(render).join('');
  return esc(v);
}

function html(strings, ...vals) {
  let out = strings[0];
  for (let i = 0; i < vals.length; i++) out += render(vals[i]) + strings[i + 1];
  return new Safe(out);
}

const raw = s => new Safe(String(s));
// JSON for <script type="application/ld+json"> — prevent </script> breakout.
const jsonLd = obj => raw(JSON.stringify(obj).replace(/</g, '\\u003c'));

module.exports = { html, raw, esc, jsonLd, Safe };

'use strict';
// A photo background for any part of a page, taken from content/backgrounds.json.
//   bg('kitchen')                          a photo from the list
//   bg({ base: '/img/shops/ama/table' })   a shop's own photo, cut to size by scripts/make-background.py
// words: where the words sit (auto, low, top, left, bottom, all, none). wash: the shop's own colour behind the words, in place of the photo's.
// Backgrounds marked "clip" in the list also move: a short silent loop, id.mp4 (and id-tall.mp4 for phones on wide ones). clip: false keeps the photo still.
// Put it first inside an element with class="bg-on"; the words come after it. Look and movement: public/css/bg.css.
const { html, raw } = require('./html');
const LIST = require('../content/backgrounds.json');
// Each file carries its own fingerprint where the site has lib/assets.js, so a changed picture shows at once.
const stamp = f => { try { return require('./assets').asset(f.slice(1)); } catch { return f; } };
const byId = Object.fromEntries(LIST.map(b => [b.id, b]));

function bg(which, { sizes = '100vw', eager = false, alt = '', words = 'auto', wash = '', focus = '', clip = true } = {}) {
  const own = typeof which === 'object', b = own ? which : byId[which];
  if (!b) throw new Error(`No background called ${which}`);
  const base = b.base || `/img/bg/${b.id}`, load = raw(eager ? 'fetchpriority="high"' : 'loading="lazy"');
  const u = size => stamp(`${base}-${size}.webp`);
  const move = clip && b.clip ? ` data-clip="${stamp(`${base}.mp4`)}"${b.shape === 'tall' ? '' : ` data-clip-tall="${stamp(`${base}-tall.mp4`)}"`}` : '';
  const img = b.shape === 'tall'
    ? html`<img src="${u('800')}" srcset="${u('400')} 400w, ${u('800')} 800w" sizes="${sizes}" width="800" height="1096" alt="${alt}" ${load} decoding="async">`
    : html`<picture><source media="(max-width:719px)" srcset="${u('tall-576')}" width="576" height="768"><img src="${u('1344')}" srcset="${u('800')} 800w, ${u('1344')} 1344w" sizes="${sizes}" width="1344" height="768" alt="${alt}" ${load} decoding="async"></picture>`;
  return html`<span class="bg" data-words="${words}" style="--bg-wash:${wash || b.wash};--bg-focus:${focus || b.focus || '50% 70%'}"${raw(move)}>${img}</span>`;
}
// The colour words should have on a background: near black or near white.
const ink = which => ((typeof which === 'object' ? which : byId[which]).words === 'light' ? '#fffaf2' : '#1c1511');
module.exports = { bg, ink, stamp, LIST, byId };

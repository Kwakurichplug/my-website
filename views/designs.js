'use strict';
// The ready-made designs: the opening scene of each one (used small on the wall of designs and full size on its own page)
// and the parts under it. Words, products and prices come from content/designs.js; colours and type from public/css/designs.css.
const fs = require('fs'), path = require('path');
const { html, raw } = require('../lib/html');
const { asset } = require('../lib/assets');
const { waIcon } = require('./layout');
const { DESIGNS } = require('../content/designs');
const NY = require('../content/newyear');
const { bg, stamp } = require('../lib/bg');

const PUB = path.join(__dirname, '..', 'public'), I = '/img/designs/';
const has = f => fs.existsSync(path.join(PUB, f));
// A picture with a clear background, in the sizes that exist. "old:name" uses a product picture made for the promo page.
function dpic(name, { alt = '', sizes = '50vw', cls = '', eager = false } = {}) {
  const old = name.startsWith('old:'), n = old ? name.slice(4) : name, base = old ? '/img/newyear/' : I;
  const w = (old ? [320, 480, 640] : [240, 480, 800]).filter(x => has(`${base}${n}-${x}.webp`));
  return html`<img src="${base}${n}-${w[Math.min(1, w.length - 1)]}.webp" srcset="${w.map(x => `${base}${n}-${x}.webp ${x}w`).join(', ')}" sizes="${sizes}" alt="${alt}" width="${w[0]}" height="${w[0]}" ${raw(eager ? 'fetchpriority="high"' : 'loading="lazy"')} decoding="async"${raw(cls ? ` class="${cls}"` : '')}>`;
}
// One of the background photos used as a picture of its own (posts, film strip, sample albums).
const shot = (name, { alt = '', sizes = '50vw' } = {}) => html`<img src="${stamp(`/img/bg/${name}-400.webp`)}" srcset="${stamp(`/img/bg/${name}-400.webp`)} 400w, ${stamp(`/img/bg/${name}-800.webp`)} 800w" sizes="${sizes}" alt="${alt}" width="400" height="548" loading="lazy" decoding="async">`;
const cur = (g, c) => html`<span class="c-ghs">${NY.money('ghs', g)}</span><span class="c-sep"> or </span><span class="c-cad">${NY.money('cad', c)}</span>`;
const bag = raw('<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M5 8h14l1 12H4L5 8zM9 8a3 3 0 016 0"/></svg>');

// The photo that fills the opening scene, one for each colour, flavour, pot or stage. data-v says which one shows.
// The wash is the design's own colour, strong behind the words and gone before the product.
const photo = (d, o, more = '') => html`<div class="x-pic">${(d.vars || ['']).map((v, i) => bg(`${d.id}-${i}`, { sizes: o.sizes, eager: o.live && !i, words: 'none' }))}${more}</div><div class="x-wash"></div>`;
const dots = (d, live) => html`<div class="x-dots"${raw(live ? ' role="group" aria-label="Choose one"' : '')}>${d.vars.map((v, i) => live ? html`<button type="button" data-v="${i}" aria-pressed="${i ? 'false' : 'true'}"><i></i>${v}</button>` : html`<span data-v="${i}"><i></i></span>`)}</div>`;
const top = (d, live) => html`<div class="x-top"><b data-shop="${d.name}">${d.name}</b>${bag}</div>`;
const words = (d, tag, live) => html`<div class="x-say">${raw(`<${tag} class="x-h">`)}${d.h}${raw(`</${tag}>`)}<p class="x-s">${d.s}</p>${live ? html`<a class="x-b" href="#in">${d.b}</a>` : html`<span class="x-b">${d.b}</span>`}</div>`;

const SCENE = {
  sandal: (d, o) => html`${photo(d, o)}<p class="x-word" aria-hidden="true">Step</p>`,
  bowl: (d, o) => html`${photo(d, o, html`<div class="x-steam"><i></i><i></i><i></i></div>`)}<div class="x-tick"><p>${[...d.ticker, ...d.ticker].map(t => html`<span>${t}</span>`)}</p></div>`,
  phones: (d, o) => html`${photo(d, o)}<div class="x-eq">${Array.from({ length: 26 }, (_, i) => html`<i style="--i:${i}"></i>`)}</div>`,
  pole: (d, o) => html`${photo(d, o, html`<i class="x-pole"></i>`)}<ul class="x-times" aria-hidden="true"><li>10:00</li><li>10:40</li><li>11:20</li><li>12:00</li></ul>`,
  wheel: (d, o) => html`${photo(d, o)}<div class="x-tape"></div>`,
  camera: (d, o) => html`${photo(d, o)}<div class="x-film"><p>${[0, 1].map(() => ['bowl-0', 'cake-0', 'plant-0', 'sandal-2', 'cloth-0', 'chair-0'].map(n => html`<span>${shot(n, { sizes: '120px' })}</span>`))}</p></div><div class="x-flash"></div>`
};

// The opening scene. live = the full page (real heading, working dots); otherwise a small moving picture of it.
function scene(d, { live = false, sizes = '(min-width:1100px) 280px, (min-width:760px) 33vw, 50vw' } = {}) {
  const o = { live, sizes: live ? '(min-width:720px) 56vw, 100vw' : sizes };
  return html`<div class="dz t-${d.id}" data-v="0"${raw(d.vars ? ' data-swap' : '')}${raw(live ? '' : ' aria-hidden="true"')}><div class="dx">${(SCENE[d.id] || photo)(d, o)}${top(d, live)}${words(d, live ? 'h1' : 'p', live)}${d.vars ? dots(d, live) : ''}</div></div>`;
}

// A design is offered only when all its pictures are there.
const PICS = { pole: [], chair: ['chair-0-480', 'chair-turn'] };
const ready = () => DESIGNS.filter(d => (d.vars || ['']).every((_, i) => has(`/img/bg/${d.id}-${i}-800.webp`)) && (PICS[d.id] || (d.vars ? d.vars.map((_, i) => `${d.id}-${i}-480`) : [`${d.id}-0-480`])).every(f => has(`${I}${f}.webp`)));

// ---------- the parts under the opening scene ----------
const order = (what, label = 'Order') => html`<button type="button" class="d-btn" data-order="${what}">${label}</button>`;
const ALT = { 'sandal-0': 'Tan sandals', 'sandal-1': 'Black sandals', 'sandal-2': 'Red sandals', 'phones-0': 'Violet headphones', 'phones-1': 'Cream headphones', 'phones-2': 'Graphite headphones', 'plant-0': 'A plant in a clay pot', 'plant-1': 'A plant in a stone pot', 'plant-2': 'A plant in a blue pot', 'chair-0': 'An armchair', 'beauty-0': 'A jar of shea butter and a bottle of oil', 'old:soap': 'Three bars of soap', 'old:candle': 'A candle in a jar', 'old:basket': 'A woven basket', 'old:mug': 'Two clay mugs' };
const PART = {
  grid: s => html`<ul class="d-grid">${s.items.map(([p, n, g, c]) => html`<li><div class="d-shot full">${p.startsWith('old:') ? dpic(p, { alt: ALT[p] || n, sizes: '(min-width:900px) 30vw, 60vw' }) : shot(p, { alt: ALT[p] || n, sizes: '(min-width:900px) 30vw, 60vw' })}</div><div class="d-row"><p><b>${n}</b><span>${cur(g, c)}</span></p>${order(n)}</div></li>`)}</ul>`,
  swatches: s => html`<ul class="d-grid d-cloths">${s.items.map(([p, n, g, c]) => html`<li><div class="d-cloth ${p}" role="img" aria-label="${n}, a printed cloth"></div><div class="d-row"><p><b>${n}</b><span>${cur(g, c)} ${s.per}</span></p>${order(n)}</div></li>`)}</ul>`,
  menu: s => html`<ul class="d-menu">${s.items.map(([n, g, c]) => html`<li><b>${n}</b><i></i><span>${cur(g, c)}</span>${order(n, 'Add')}</li>`)}</ul>`,
  words: s => html`<p class="d-lead">${s.p}</p>`,
  steps: s => html`<ol class="d-steps">${s.items.map(([a, b]) => html`<li><b>${a}</b><p>${b}</p></li>`)}</ol>`,
  facts: s => html`<dl class="d-facts">${s.items.map(([a, b]) => html`<div><dt>${a}</dt><dd>${b}</dd></div>`)}</dl>`,
  list: s => html`<ul class="d-list">${s.items.map(([a, b]) => html`<li><b>${a}</b><span>${b}</span></li>`)}</ul><p>${order('a quote', 'Ask for a quote')}</p>`,
  sizes: s => html`<div class="d-sizes" role="group" aria-label="Sizes">${s.sizes.map(n => html`<button type="button" data-size="${n}" aria-pressed="false"${raw(s.out.includes(n) ? ' disabled' : '')}>${n}</button>`)}</div><div class="d-row"><p><b>${s.item}</b><span>${cur(s.ghs, s.cad)}</span></p>${order(s.item, 'Order this size')}</div>`,
  cake: () => html`<div class="d-cake"><div class="d-field"><label for="cake-say">Your words</label><input id="cake-say" type="text" maxlength="24" value="Happy birthday, Ama"></div><p class="d-ribbon"><span id="cake-out">Happy birthday, Ama</span></p>${order('a cake', 'Order this cake')}</div>`,
  book: s => html`<div class="d-book" data-book><div class="d-pick" role="group" aria-label="What would you like?">${s.items.map(([n, t, g, c], i) => html`<button type="button" data-pick="what" data-val="${n}" aria-pressed="${i ? 'false' : 'true'}"><b>${n}</b><span>${t}</span><span>${cur(g, c)}</span></button>`)}</div><div class="d-chips" role="group" aria-label="Which day?">${['Today', 'Tomorrow', 'Saturday'].map((x, i) => html`<button type="button" data-pick="day" data-val="${x}" aria-pressed="${i === 1 ? 'true' : 'false'}">${x}</button>`)}</div><div class="d-chips" role="group" aria-label="What time?">${['9:00', '10:40', '1:20', '3:00', '4:40'].map((x, i) => html`<button type="button" data-pick="time" data-val="${x}" aria-pressed="${i === 1 ? 'true' : 'false'}"${raw(i === 3 ? ' disabled' : '')}>${x}</button>`)}</div><button type="button" class="d-btn" data-booknow>Book it</button></div>`,
  build: () => html`<div class="d-build" style="--b:2"><div class="d-stage">${[0, 1, 2].map(i => dpic(`house-${i}`, { alt: ['The ground floor being laid', 'The walls going up', 'The finished house'][i], sizes: '(min-width:900px) 50vw, 100vw' }))}</div><input type="range" min="0" max="100" value="100" aria-label="How far the build has come"><p class="d-marks" aria-hidden="true"><span>Ground</span><span>Walls</span><span>Home</span></p></div>`,
  turn: s => html`<div class="d-turn"><div class="x-turn" data-turn role="img" aria-label="A wooden armchair you can turn"></div></div><p class="d-hint">${s.p}</p>`,
  reel: () => html`<ul class="d-reel" tabindex="0" aria-label="Sample pictures">${[['bowl-0', 'A bowl of jollof rice with chicken'], ['cake-0', 'A birthday cake'], ['plant-0', 'A plant in a clay pot'], ['sandal-2', 'Red sandals'], ['cloth-0', 'Rolls of printed cloth'], ['beauty-0', 'A jar and a bottle']].map(([p, a]) => html`<li>${shot(p, { alt: a, sizes: '(min-width:900px) 30vw, 70vw' })}</li>`)}</ul>`
};
const part = s => html`<section class="d-part p-${s.t}"><h2>${s.h}</h2>${PART[s.t](s)}</section>`;

const FITS = d => { const p = NY.byId(d.fits), fh = NY.byId('full-house'); return html`${d.fits === 'open-door' ? 'Works with every package.' : `Works with ${p.name} and ${fh.name}.`} ${fh.name} adds ${d.fullAdds}.`; };

// One design on a page of its own: the sample business, then what it is and how to choose it.
// youth = opened from the page for the 100 young people (/100): the way back goes there, and nothing on it sells a package.
function designPage(id, { youth = false } = {}) {
  const list = ready(), d = list.find(x => x.id === id); if (!d) return null;
  const Y = youth && require('../content/starts'), set = Y ? Y.looks().filter(l => !l.url).map(l => list.find(x => x.id === l.id)) : list, next = set[(set.indexOf(d) + 1) % set.length] || d;
  const book = !Y ? `${NY.PROMO.path}?design=${d.id}#book` : Y.stage() === 'open' ? `${Y.PATH}?like=${d.id}#in` : '', back = Y ? `${Y.PATH}#look` : `${NY.PROMO.path}#designs`, q = Y ? '?for=100' : '';
  return html`<!doctype html>
<html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1,viewport-fit=cover">
<script>document.documentElement.classList.add('js')</script>
<title>${d.name}, a sample design | Maple Journey</title><meta name="description" content="A ready design for ${d.suits.toLowerCase()}. We put your business in it."><meta name="robots" content="noindex">
<link rel="icon" href="/favicon.ico" sizes="any"><link rel="icon" href="/img/logo-mark.svg" type="image/svg+xml">
<link rel="stylesheet" href="${asset('css/bg.css')}"><link rel="stylesheet" href="${asset('css/designs.css')}"></head>
<body class="d-page">
<header class="mj"><a class="mj-back" href="${back}"><svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M15 5l-7 7 7 7"/></svg>${Y ? 'Back' : 'All designs'}</a><p>Sample</p>${book ? html`<a class="mj-like" href="${book}">I like this one</a>` : html`<a class="mj-like" href="${NY.PROMO.path}/designs/${next.id}${q}">Next one</a>`}</header>
<main>
<article class="d-site t-${d.id}" data-design="${d.id}">
${scene(d, { live: true })}
<div class="d-in" id="in">${d.sections.map(part)}
<section class="d-part d-foot"><h2 data-shop="${d.name}">${d.name}</h2><p>Open Monday to Saturday, 9 AM to 7 PM<br>12 Sample Street</p><p class="d-made">A sample business. The name, products and prices are made up.</p></section></div>
<div class="d-sheet" role="status" hidden><p class="d-wa">${waIcon(18)}<span>This is the message you’d get on WhatsApp</span></p><p class="d-msg"></p><button type="button" data-close>Close</button></div>
</article>
<aside class="mj-about"><div>
  <span class="mj-tri" aria-hidden="true"></span>
  <h2>${d.kind}</h2>
  <p>Good for ${d.suits.charAt(0).toLowerCase() + d.suits.slice(1)}.</p>
  <div class="mj-field"><label for="d-name">See it with your name on it</label><input id="d-name" type="text" maxlength="26" autocomplete="off" placeholder="Your business name"></div>
  <ul>${d.has.map(x => html`<li>${x}</li>`)}</ul>
  ${Y ? '' : html`<p>${FITS(d)}</p>
  <p>We change the name, colours, words and pictures to yours.</p>`}
  <p class="mj-btns">${book ? html`<a class="mj-go" href="${book}">I like this one</a>` : html`<a class="mj-go" href="${back}">Back to ${Y.NAME}</a>`}<a class="mj-next" href="${NY.PROMO.path}/designs/${next.id}${q}">Next: ${next.kind.toLowerCase()}</a></p>
</div></aside>
</main>
<script src="${asset('js/bg.js')}" defer></script><script src="${asset('js/designs.js')}" defer></script>
</body></html>`;
}

module.exports = { scene, designPage, dpic, shot, ready };

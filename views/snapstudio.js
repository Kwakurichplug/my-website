'use strict';
// Maple Journey with SnapStudio (/snapstudio). Words that repeat come from content/snapstudio.js.
const S = require('../content/snapstudio');
const NY = require('../content/newyear');
const { html, raw } = require('../lib/html');
const { asset } = require('../lib/assets');
const { icon } = require('../lib/icons');
const { page, waLink, waIcon } = require('./layout');
const { company } = require('../content/site');
const { designById } = require('../content/designs');
const { scene, ready } = require('./designs');
const fs = require('fs'), path = require('path');

const I = '/img/snapstudio/';
const src = (n, sizes) => sizes.map(w => `${I}${n}-${w}.webp ${w}w`).join(', ');
const tall = (n, alt, eager) => html`<img src="${I}${n}-800.webp" srcset="${src(n, [480, 800])}" sizes="(min-width:900px) 440px, 92vw" alt="${alt}" width="800" height="1067" ${raw(eager ? 'fetchpriority="high"' : 'loading="lazy"')} decoding="async">`;
const square = (n, alt) => html`<img src="${I}${n}-640.webp" srcset="${src(n, [360, 640])}" sizes="(min-width:900px) 270px, 45vw" alt="${alt}" width="640" height="640" loading="lazy" decoding="async">`;
const newTab = html`<span class="sr-only"> (opens in a new tab)</span>`;

function snapStudioPage() {
  const packages = NY.PROMO.live ? NY.PROMO.path + '#packages' : '/start-a-project';
  const wa = waLink('Hi Maple Journey, I’d like to know more about the pictures you do with SnapStudio.');
  const film = fs.existsSync(path.join(__dirname, '..', 'public', S.video));
  const shops = !NY.PROMO.live ? [] : S.shops.filter(id => ready().some(d => d.id === id)); // the sample shops open only while the store page is live
  const [k0, n0, w0] = S.styles[0];
  const faqs = [
    ['Is SnapStudio part of Maple Journey?', 'No. SnapStudio is its own company, with its own terms and privacy pages. We work with them on pictures for our clients.'],
    ['Will the picture show my real product?', 'It starts from your own photo. AI makes the picture, so small things can change. Compare each one with the real product, and only sell with one that’s true.'],
    ['Do I have to make the pictures myself?', html`You can, and every one-year store package has room for ${S.count} of your own. Warm Welcome and Full House also come with quality pictures that we make for you.`],
    ['Are the pictures on this page real?', 'The “after” pictures are real SnapStudio results. The “before” pictures are our own sample products, made on a computer for our shop designs.']
  ];
  const body = html`<div class="sn">
<section class="page-hero"><div class="wrap sn-top">
  <div class="stack">
    <p class="sn-names"><img src="/img/logo.svg" alt="${company.name}" width="178" height="48"><span aria-hidden="true">+</span><span class="sr-only">and</span><img src="${I}snapstudio.svg" alt="SnapStudio" width="238" height="48"></p>
    <h1>They make the picture.<br><span>We build the shop.</span></h1>
    <p class="lead">SnapStudio turns ordinary product photos into professional-looking images. We put yours to work on a website of your own.</p>
    <div class="btns"><a class="btn btn-primary" href="${packages}">See the packages</a>${film ? html`<a class="btn btn-outline" href="#watch">Watch the video</a>` : ''}</div>
  </div>
  <div class="sn-try">
    <div class="sn-cmp" data-cmp style="--x:50%">
      <div class="sn-after">${tall('sandals-' + k0, `After: the same sandals ${w0}`, true)}</div>
      <div class="sn-before">${tall('sandals-before', 'Before: tan sandals on a plain grey ground', true)}</div>
      <i class="sn-bar" aria-hidden="true"></i><b class="sn-tag l" aria-hidden="true">Before</b><b class="sn-tag r" aria-hidden="true">After</b>
      <input type="range" min="0" max="100" value="50" aria-label="Move to compare before and after">
    </div>
    <div class="sn-styles" role="group" aria-label="Choose a SnapStudio style">${S.styles.map(([k, n, w], i) => html`<button type="button" data-style="${k}" data-alt="After: the same sandals ${w}" aria-pressed="${i ? 'false' : 'true'}">${n}</button>`)}</div>
    <p class="sn-small">One picture, five SnapStudio styles. Slide to compare, or tap a style.</p>
  </div>
</div></section>

<section class="band soft" aria-labelledby="more-h"><div class="wrap">
  <div class="stack"><h2 id="more-h">Whatever you sell</h2><p class="lead">Same product, better place. These are real SnapStudio results from our own sample products.</p></div>
  <ul class="sn-pairs">${S.pairs.map(([k, t, alt, st]) => html`<li><div>${square(k + '-before', `Before: ${alt} on a plain ground`)}${square(k + '-after', `After: ${alt}, in SnapStudio’s ${st} style`)}</div><p><b>${t}</b><span>${st}</span></p></li>`)}</ul>
</div></section>

<section class="band" aria-labelledby="how-h"><div class="wrap">
  <div class="stack"><h2 id="how-h">From your photo to your shop</h2></div>
  <ol class="sn-steps">
    ${[['image', 'Take one clear picture', html`One product, good light, nothing else in view. <a href="/picture-guide">Our picture guide</a> shows you how.`], ['star', 'Pick a style on SnapStudio', 'Upload it, choose one of five styles, and save the result the same day.'], ['rocket', 'We put it on your website', `Send us the ones you like. They go on your shop, beside your prices and your WhatsApp button.`]].map(([ic, h, t], i) => html`<li><i aria-hidden="true">${i + 1}</i><div><h3>${h}</h3><p>${t}</p></div></li>`)}
  </ol>
</div></section>

${film ? html`<section class="band dark sn-film" id="watch" aria-labelledby="watch-h"><div class="wrap">
  <div class="stack"><h2 id="watch-h">Watch one picture become a shop</h2><p class="lead">27 seconds, with music.</p></div>
  <video controls playsinline preload="none" poster="${I}video-cover.jpg" width="720" height="1280" aria-label="A picture of sandals changes through five SnapStudio styles, then appears on a shop website"><source src="${S.video}" type="video/mp4"></video>
</div></section>` : ''}

${shops.length ? html`<section class="band" aria-labelledby="shops-h"><div class="wrap">
  <div class="stack"><h2 id="shops-h">See them on a shop</h2><p class="lead">Our sample shops already use SnapStudio backgrounds. Tap one to try it.</p></div>
  <ul class="sn-shops">${shops.map(id => { const d = designById(id); return html`<li><a href="${NY.PROMO.path}/designs/${id}">${scene(d, { sizes: '(min-width:900px) 340px, 62vw' })}<span><b>${d.kind}</b><small>${d.name}</small></span></a></li>`; })}</ul>
  <p class="sn-small">Sample businesses. The names, products and prices are made up.</p>
</div></section>` : ''}

<section class="band soft" id="yours" aria-labelledby="yours-h"><div class="wrap sn-two">
  <div class="sn-count"><b>${S.count}</b><div><h2 id="yours-h">pictures of your own</h2><p>In every one-year store package. You make them on SnapStudio, from your own photos.</p>
    <div class="btns"><a class="btn btn-white" href="${packages}">See the packages</a>${wa ? html`<a class="btn btn-ghost-white" href="${wa}" target="_blank" rel="noopener" data-ev="whatsapp_click">${waIcon(18, '#fff')}WhatsApp us${newTab}</a>` : ''}</div></div></div>
  <div class="card"><h3>Already a client?</h3>
    <ol class="sn-list"><li>Join with our link, using an email you haven’t used on SnapStudio before.</li><li>Tell us that email. We check your package and add your ${S.count}.</li><li>Follow the guide and make your first one.</li></ol>
    <div class="btns"><a class="btn btn-primary" href="${S.join}" target="_blank" rel="noopener" data-ev="snapstudio_join">Join SnapStudio${newTab}</a><a class="btn btn-outline" href="/picture-guide">Open the picture guide</a></div>
    <p class="sn-small">For people 18 and over. Please read SnapStudio’s terms and privacy pages before you join.</p></div>
</div></section>

<section class="band" aria-labelledby="faq-h"><div class="wrap sn-two"><h2 id="faq-h">Good to know</h2>
  <div class="faq">${faqs.map(([q, a]) => html`<details><summary>${q}</summary><p>${a}</p></details>`)}</div>
</div></section>
</div>`;
  return page({
    title: 'Maple Journey and SnapStudio: better pictures for your shop',
    description: 'SnapStudio turns ordinary product photos into professional-looking images. Maple Journey puts them on a website of your own. See before and after.',
    path: S.path, noindex: !S.live, ogImage: I + 'share.jpg',
    head: html`<link rel="preload" href="/fonts/montserrat-latin-700-normal.woff2" as="font" type="font/woff2" crossorigin><link rel="stylesheet" href="${asset('css/bg.css')}"><link rel="stylesheet" href="${asset('css/designs.css')}"><link rel="stylesheet" href="${asset('css/snapstudio.css')}"><script src="${asset('js/bg.js')}" defer></script><script src="${asset('js/designs.js')}" defer></script><script src="${asset('js/snapstudio.js')}" defer></script>`,
    body
  });
}
module.exports = { snapStudioPage };

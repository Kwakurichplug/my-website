'use strict';
// The picture guide for clients (/picture-guide). Words come from content/picture-guide.js.
const G = require('../content/picture-guide');
const NY = require('../content/newyear');
const { html, raw } = require('../lib/html');
const { asset } = require('../lib/assets');
const { page, waLink, waIcon } = require('./layout');
const { company } = require('../content/site');
const fs = require('fs'), path = require('path');

const I = '/img/picture-guide/', DIR = path.join(__dirname, '..', 'public', I);
function pic(name, alt, w, h, sizes, eager) {
  const set = [300, 340, 400, 480, 500, 620, 700, 800, 1240].filter(x => fs.existsSync(path.join(DIR, `${name}-${x}.webp`))).map(x => `${I}${name}-${x}.webp ${x}w`).join(', ');
  return html`<picture><source type="image/webp" srcset="${set}" sizes="${sizes}"><img src="${I}${name}.jpg" alt="${alt}" width="${w}" height="${h}" ${raw(eager ? 'fetchpriority="high"' : 'loading="lazy"')} decoding="async"></picture>`;
}
// Lucide icons (ISC), and three of our own: sun, table, frame.
const P = {
  camera: '<path d="M13.997 4a2 2 0 0 1 1.76 1.05l.486.9A2 2 0 0 0 18.003 7H20a2 2 0 0 1 2 2v9a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2V9a2 2 0 0 1 2-2h1.997a2 2 0 0 0 1.759-1.048l.489-.904A2 2 0 0 1 10.004 4z"/><circle cx="12" cy="13" r="3"/>',
  sun: '<circle cx="12" cy="12" r="4"/><path d="M12 2v2M12 20v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2 12h2M20 12h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4"/>',
  table: '<path d="M3 15h18M5 15v5M19 15v5M9 15V8.5A1.5 1.5 0 0 1 10.5 7h3A1.5 1.5 0 0 1 15 8.5V15"/>',
  frame: '<path d="M3 8V5a2 2 0 0 1 2-2h3M16 3h3a2 2 0 0 1 2 2v3M21 16v3a2 2 0 0 1-2 2h-3M8 21H5a2 2 0 0 1-2-2v-3"/><rect x="8" y="8" width="8" height="8" rx="1.5"/>',
  target: '<circle cx="12" cy="12" r="10"/><circle cx="12" cy="12" r="6"/><circle cx="12" cy="12" r="2"/>',
  hand: '<path d="M18 11V6a2 2 0 0 0-2-2 2 2 0 0 0-2 2"/><path d="M14 10V4a2 2 0 0 0-2-2 2 2 0 0 0-2 2v2"/><path d="M10 10.5V6a2 2 0 0 0-2-2 2 2 0 0 0-2 2v8"/><path d="M18 8a2 2 0 1 1 4 0v6a8 8 0 0 1-8 8h-2c-2.8 0-4.5-.86-5.99-2.34l-3.6-3.6a2 2 0 0 1 2.83-2.82L7 15"/>',
  store: '<path d="M15 21v-5a1 1 0 0 0-1-1h-4a1 1 0 0 0-1 1v5"/><path d="M17.774 10.31a1.12 1.12 0 0 0-1.549 0 2.5 2.5 0 0 1-3.451 0 1.12 1.12 0 0 0-1.548 0 2.5 2.5 0 0 1-3.452 0 1.12 1.12 0 0 0-1.549 0 2.5 2.5 0 0 1-3.77-3.248l2.889-4.184A2 2 0 0 1 7 2h10a2 2 0 0 1 1.653.873l2.895 4.192a2.5 2.5 0 0 1-3.774 3.244"/><path d="M4 10.95V19a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-8.05"/>',
  smartphone: '<rect x="6" y="2" width="12" height="20" rx="2"/><path d="M12 18h.01"/>',
  sparkles: '<path d="M11.017 2.814a1 1 0 0 1 1.966 0l1.051 5.558a2 2 0 0 0 1.594 1.594l5.558 1.051a1 1 0 0 1 0 1.966l-5.558 1.051a2 2 0 0 0-1.594 1.594l-1.051 5.558a1 1 0 0 1-1.966 0l-1.051-5.558a2 2 0 0 0-1.594-1.594l-5.558-1.051a1 1 0 0 1 0-1.966l5.558-1.051a2 2 0 0 0 1.594-1.594z"/><path d="M20 2v4M22 4h-4"/><circle cx="4" cy="20" r="2"/>',
  smile: '<path d="M15 10V9M16.472 15a6 6 0 0 1-8.943 0M9 10V9"/><circle cx="12" cy="12" r="10"/>',
  send: '<path d="M10.03 15.76a3 3 0 0 0-1.8-1.8l-5.71-2.08a1 1 0 0 1 .1-1.8l17-7a1 1 0 0 1 1.3 1.3l-7 17a1 1 0 0 1-1.86-.04z"/><path d="M20.7 3.3 9.34 14.66"/>',
  check: '<path d="M4 12.5l5.2 5.2L20 7"/>', cross: '<path d="M6 6l12 12M18 6L6 18"/>',
  down: '<path d="M12 3v12M7 10.5l5 5 5-5M5 21h14"/>'
};
const ic = (n, size = 20, w = 2) => raw(`<svg width="${size}" height="${size}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="${w}" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${P[n]}</svg>`);
const newTab = html`<span class="sr-only"> (opens in a new tab)</span>`;
const save = (cls, label) => html`<a class="btn ${cls}" href="${G.pdf}" download="${G.pdfName}" data-ev="picture_guide_pdf">${ic('down', 18)}${label}</a>`;
const wa = (text, cls, label) => company.whatsapp ? html`<a class="btn ${cls}" href="${waLink(text)}" target="_blank" rel="noopener" data-ev="whatsapp_click">${waIcon(18)}${label || `WhatsApp ${company.whatsappDisplay}`}${newTab}</a>` : '';
const step = (n, t, p, x = '') => html`<li><i aria-hidden="true">${n}</i><div><h3>${t}</h3><p>${p}</p>${x}</div></li>`;
const NAV = [['join', 'Join'], ['photo', 'Photo'], ['style', 'Style'], ['make', 'Make it'], ['keep', 'Keep it'], ['fix', 'Fix one']];
const head = (id, eyebrow, title, lead) => html`<div class="stack"><p class="pg-eb">${eyebrow}</p><h2 id="${id}-h">${title}</h2>${lead ? html`<p class="lead">${lead}</p>` : ''}</div>`;

function pictureGuide() {
  const packages = NY.PROMO.live ? NY.PROMO.path + '#packages' : '/start-a-project';
  const body = html`<div class="pg">
<section class="page-hero"><div class="wrap pg-top">
  <div class="stack">
    <p class="pg-eb">Picture guide</p>
    <h1>Shop pictures, <span>from your phone</span></h1>
    <p class="lead">Your package comes with ${G.count} pictures that you make yourself on SnapStudio. These five steps help you get each one right.</p>
    <div class="btns">${save('btn-primary', 'Save the guide (PDF)')}<a class="btn btn-outline" href="#join">Start with step 1</a></div>
    <p class="pg-who"><b>This guide is for Maple Journey clients.</b> The ${G.count} pictures are part of a one-year package. <a href="${packages}">See the packages</a></p>
  </div>
  <div class="pg-cover">${pic('cover', 'A phone taking a photo of a pair of sandals by a window', 1240, 1060, '(min-width:900px) 480px, 100vw', true)}</div>
  <ul class="pg-facts"><li><b>${G.count}</b>pictures in your package</li><li><b>1 try</b>uses 1 picture, good or bad</li><li><b>2 days</b>to save each picture you make</li></ul>
</div></section>

<nav class="pg-nav" aria-label="Steps in this guide"><ol class="wrap">${NAV.map(([id, t], i) => html`<li><a href="#${id}">${i < 5 ? html`<b>${i + 1}</b>` : ''}${t}</a></li>`)}</ol></nav>

<section class="band" id="join" aria-labelledby="join-h"><div class="wrap pg-two">
  <div>${head('join', 'Step 1', 'Join with our link')}
  <ol class="pg-steps">
    ${step(1, 'Open the link', 'On your phone or on a computer.', html`<a class="btn btn-primary" href="${G.join}" target="_blank" rel="noopener" data-ev="snapstudio_join">Open SnapStudio${newTab}</a><small>${G.join.replace('https://', '')}</small>`)}
    ${step(2, 'Create your account', 'Use an email you haven’t used on SnapStudio before. An account you already have can’t join by this link.')}
    ${step(3, 'Tell us that email', `You start at 0. We check your package, add your ${G.count} and tell you when they’re in.`, wa('Hi Maple Journey, I joined SnapStudio with your link. The email I used is: ', 'btn-outline'))}
  </ol></div>
  <div class="pg-side">
    <div class="pg-box"><p><b>You’re in the right place</b> when our logo is at the top of the page.</p><div class="pg-shot">${pic('upload', 'The top of the SnapStudio page, with the Maple Journey logo', 500, 500, '340px')}</div></div>
    <p class="pg-note"><b>Leave “Buy credits” alone.</b> Your ${G.count} are already part of your package.</p>
    <p class="pg-small">SnapStudio is its own company, for people 18 and over. Please read its terms and privacy pages before you join.</p>
  </div>
</div></section>

<section class="band soft" id="photo" aria-labelledby="photo-h"><div class="wrap">
  ${head('photo', 'Step 2', 'Start with a clear photo', 'Same sandals, five photos, and only one works.')}
  <div class="pg-photos">
    <figure class="ok">${pic('good', 'A clear photo of a pair of sandals on a plain surface', 700, 740, '(min-width:900px) 540px, 100vw')}<figcaption>${ic('check', 15, 3)}This works</figcaption></figure>
    ${G.bad.map(([k, t, alt]) => html`<figure>${pic(k, alt, 700, 740, '(min-width:900px) 280px, 46vw')}<figcaption>${ic('cross', 15, 3)}${t}</figcaption></figure>`)}
  </div>
  <p class="pg-small">We made these example photos for this guide.</p>
  <h3 class="pg-h">Six habits for every photo</h3>
  <ul class="pg-habits">${G.habits.map(([i, t, p]) => html`<li><i>${ic(i)}</i><div><h4>${t}</h4><p>${p}</p></div></li>`)}</ul>
  <p class="pg-box"><b>Take three, use one.</b> Photos are free, so pick your sharpest one before you upload.</p>
  <h3 class="pg-h">Tips for what you sell</h3>
  <ul class="pg-tips">${G.tips.map(([k, t, p]) => html`<li>${pic('tip-' + k, '', 620, 340, '(min-width:900px) 380px, 46vw')}<div><h4>${t}</h4><p>${p}</p></div></li>`)}</ul>
</div></section>

<section class="band" id="style" aria-labelledby="style-h"><div class="wrap pg-two">
  <div>${head('style', 'Step 3', 'Upload it and pick a style')}
    <div class="pg-up"><div>${pic('upload', 'The SnapStudio page where you add your photo', 500, 500, '150px')}</div><p>Tap <b>Create product image</b>, then tap the box and choose your photo.<small>JPG, PNG or WebP, up to 10 MB.</small></p></div>
    <p class="pg-note"><b>Keep one style</b> for your whole shop page, so everything looks like it belongs together.</p>
  </div>
  <ul class="pg-styles">${G.styles.map(([i, t, p]) => html`<li class="s-${i}"><i>${ic(i)}</i><div><h3>${t}</h3><p>${p}</p></div></li>`)}</ul>
</div></section>

<section class="band soft" id="make" aria-labelledby="make-h"><div class="wrap pg-two">
  <div>${head('make', 'Step 4', 'Check, then press', 'Go through this list before you press the button that makes your picture.')}
    <p class="pg-note warn"><b>Every try uses 1 of your ${G.count},</b> even when you don’t like how it looks.</p>
    <form class="pg-checks">${G.checks.map(t => html`<label class="check"><input type="checkbox"><span>${t}</span></label>`)}<button class="btn btn-outline" type="reset">Clear the ticks for my next picture</button></form>
  </div>
  <div class="pg-side">
    <div class="pg-plan"><h3>A simple plan for your ${G.count}</h3>
      <div class="pg-dots" aria-hidden="true">${G.plan.map(([n], i) => Array.from({ length: n }, () => html`<i class="c${i}"></i>`))}</div>
      <ul>${G.plan.map(([, t, p], i) => html`<li><b class="c${i}">${t}</b>${p}</li>`)}</ul></div>
    <p class="pg-box"><b>If it stops and no picture comes,</b> SnapStudio gives that one back by itself. Check your balance on the Dashboard, and message us if it’s still missing.</p>
  </div>
</div></section>

<section class="band" id="keep" aria-labelledby="keep-h"><div class="wrap pg-two">
  <div>${head('keep', 'Step 5', 'Save it the same day')}
  <ol class="pg-steps">
    ${step(1, 'Compare it with the real thing', 'Look at the shape, colour, label, writing and number of items. AI makes the picture, so small things can change.')}
    ${step(2, 'Download it', html`Then open your phone’s photos and make sure it’s there. Missed it? Open the menu, then <b>History</b>, within the 2 days.`)}
    ${step(3, 'Send us the ones for your website', 'Send them together on WhatsApp, as documents, so they stay sharp.', wa('Hi Maple Journey, here are the pictures for my website:', 'btn-outline', 'Send us your pictures'))}
  </ol></div>
  <div class="pg-side">
    <p class="pg-two-days"><b>2 days</b><span>After that, SnapStudio deletes the picture for good. Save it the day you make it.</span></p>
    <p class="pg-note warn"><b>Only sell with a true picture.</b> It has to show exactly what your customer will get.</p>
  </div>
</div></section>

<section class="band soft" id="fix" aria-labelledby="fix-h"><div class="wrap pg-two">
  <div>${head('fix', 'If one comes out wrong', 'Start with a better photo')}
  <div class="faq">${G.fixes.map(([q, a]) => html`<details><summary>${q}</summary><p>${a}</p></details>`)}</div></div>
  <div class="pg-end"><h3>Wrong twice? Stop there.</h3><p>Send us your photo before a third try, and we’ll tell you what to change.</p>
    <div class="btns">${wa('Hi Maple Journey, a picture came out wrong twice. This is the photo I used:', 'btn-white')}${save('btn-ghost-white', 'Save the guide (PDF)')}</div>
    ${company.email ? html`<p><a href="mailto:${company.email}">${company.email}</a></p>` : ''}</div>
</div></section>
</div>
<script>(function(){var a=[].slice.call(document.querySelectorAll('.pg-nav a'));if(!('IntersectionObserver' in window))return;
var o=new IntersectionObserver(function(es){es.forEach(function(e){if(!e.isIntersecting)return;a.forEach(function(l){var on=l.hash==='#'+e.target.id;if(on){l.setAttribute('aria-current','step');var n=l.closest('ol');n.scrollTo({left:l.offsetLeft-n.clientWidth/2+l.offsetWidth/2})}else l.removeAttribute('aria-current')})})},{rootMargin:'-35% 0px -60% 0px'});
a.forEach(function(l){var s=document.querySelector(l.hash);if(s)o.observe(s)})})()</script>`;
  return page({
    title: 'Picture guide for Maple Journey clients',
    description: `How to make the ${G.count} pictures in your Maple Journey package from your own phone photos, step by step.`,
    path: G.path, cta: false, noindex: true, ogImage: I + 'share.jpg',
    head: html`<link rel="preload" href="/fonts/montserrat-latin-700-normal.woff2" as="font" type="font/woff2" crossorigin><link rel="stylesheet" href="${asset('css/picture-guide.css')}">`,
    body
  });
}
module.exports = { pictureGuide };

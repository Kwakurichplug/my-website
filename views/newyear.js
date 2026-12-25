'use strict';
// The season promo page for stores. All prices, dates and lengths come from content/newyear.js.
const NY = require('../content/newyear');
const { html, raw } = require('../lib/html');
const { asset } = require('../lib/assets');
const { page, waLink, waIcon } = require('./layout');
const { COUNTRIES } = require('./forms');
const { company, work } = require('../content/site');
const fs = require('fs'), path = require('path');

const I = '/img/newyear/';
const PUB = path.join(__dirname, '..', 'public');
// <picture> with the WebP sizes that exist; the JPEG is the fallback.
function pic(name, { alt = '', sizes = '100vw', w, h, eager = false, cls = '' } = {}) {
  const set = [320, 480, 640, 960, 1280, 1600, 2000].filter(x => fs.existsSync(path.join(PUB, `${I}${name}-${x}.webp`))).map(x => `${I}${name}-${x}.webp ${x}w`).join(', ');
  return html`<picture><source type="image/webp" srcset="${set}" sizes="${sizes}"><img src="${I}${name}.jpg" alt="${alt}" width="${w}" height="${h}" ${raw(eager ? 'fetchpriority="high"' : 'loading="lazy"')} decoding="async"${raw(cls ? ` class="${cls}"` : '')}></picture>`;
}
// Both prices are in the page; the switch shows one of them. Without JavaScript both show.
const cur = (gh, ca) => html`<span class="c-ghs">${gh}</span><span class="c-sep"> or </span><span class="c-cad">${ca}</span>`;
const both = (o, f = x => x) => cur(NY.money('ghs', f(o.ghs)), NY.money('cad', f(o.cad)));
const tick = raw('<svg viewBox="0 0 20 20" width="20" height="20" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4.5 10.5l3.6 3.6 7.4-8"/></svg>');
const months = n => n === 1 ? '1 month' : `${n} months`;

const PRODUCTS = [
  { id: 'basket', name: 'Woven basket', ghs: 120, cad: 38, alt: 'A woven basket with rope handles' },
  { id: 'mug', name: 'Clay mugs, pair', ghs: 95, cad: 32, alt: 'Two speckled clay mugs' },
  { id: 'cloth', name: 'Table cloths', ghs: 180, cad: 54, alt: 'A stack of folded woven cloths' },
  { id: 'candle', name: 'Honey candle', ghs: 85, cad: 26, alt: 'A lit candle in a glass jar' },
  { id: 'soap', name: 'Shea soap, 3 bars', ghs: 60, cad: 18, alt: 'Three bars of soap with paper bands' },
  { id: 'jar', name: 'Forest honey', ghs: 70, cad: 21, alt: 'A jar of honey with a wooden lid' }
];

const gets = p => ({
  'open-door': ['Your own website: home, products, about, hours with a map, and contact', `Up to ${p.products} products, with an order button to your WhatsApp`, 'Opens like an app from the phone’s home screen, with your own icon', 'A QR code for your counter', 'Help getting your shop on Google Maps'],
  'warm-welcome': ['A private page where you change products and prices, and see your orders', `${p.pictures} quality pictures, covering ${p.picturedProducts} of your products`, `${months(p.marketingMonths)} of marketing: ${NY.PROMO.postsPerMonth} posts, written, designed and posted for you`],
  'full-house': ['Your own web app: customers sign in, pay by mobile money or card, and follow their order', 'Or bookings in place of orders, if people come to you by appointment', `Up to ${p.products} products, and sign-ins for your staff`, `${p.pictures} quality pictures, covering ${p.picturedProducts} products`, `${months(p.marketingMonths)} of marketing: ${NY.PROMO.postsPerMonth} posts a month, ${p.videosPerMonth} of them short videos`, 'One named person who looks after you, with a weekly call']
})[p.id];
const WHO = { 'open-door': 'For a shop that isn’t online yet.', 'warm-welcome': 'For a shop that wants more people to see it.', 'full-house': 'For a shop that’s ready to run online.' };
const LEAD = { 'warm-welcome': 'Everything in Open Door, and:', 'full-house': 'Everything in Warm Welcome, bigger:' };
const FRONT = { 'open-door': 'A small shop at dusk with its door just open and light coming through', 'warm-welcome': 'The same shop with the door wide open, a doormat out and the lantern lit', 'full-house': 'The same shop with every light on, goods in the window and baskets outside' };

function packageCard(p, now) {
  const season = NY.inSeason(now);
  return html`<article class="pk${p.pick ? ' pk-pick' : ''}" id="${p.id}">
  <div class="pk-pic">${pic('front-' + p.id, { alt: FRONT[p.id], w: 960, h: 720, sizes: '(min-width:1000px) 380px, (min-width:700px) 60vw, 100vw' })}${p.pick ? html`<p class="pk-tag">Our pick</p>` : ''}</div>
  <div class="pk-body">
    <h3>${p.name}</h3>
    <p class="pk-who">${WHO[p.id]}</p>
    <p class="pk-price"><b>${both({ ghs: NY.priceOf(p, 'ghs', now), cad: NY.priceOf(p, 'cad', now) })}</b> <span>for one full year</span></p>
    ${season ? html`<p class="pk-then">${NY.PROMO.percent}% off. From ${NY.day(NY.dayAfter(NY.PROMO.lastDay), { month: 'long', day: 'numeric' })} it’s ${both(p.normal)}.</p>` : ''}
    <a class="ny-btn${p.pick ? '' : ' ny-btn-line'}" href="#book" data-pick="${p.id}">Choose ${p.name}</a>
    ${LEAD[p.id] ? html`<p class="pk-lead">${LEAD[p.id]}</p>` : ''}
    <ul>${gets(p).map(g => html`<li>${tick}<span>${g}</span></li>`)}</ul>
    <p class="pk-days">Ready in ${p.readyDays} days</p>
  </div>
</article>`;
}

function demo() {
  return html`<section class="ny-demo" id="see-it" aria-labelledby="demo-h">
  <div class="ny-wrap demo-grid">
    <div class="demo-text">
      <h2 id="demo-h">See it with your shop’s name on it</h2>
      <div class="demo-name"><label for="shop-name">Your shop’s name</label><input id="shop-name" type="text" maxlength="26" autocomplete="off" placeholder="Type it here"></div>
      <div class="demo-tabs" role="tablist" aria-label="Choose a package to try">
        ${NY.PROMO.packages.map((p, i) => html`<button type="button" role="tab" id="tab-${p.id}" aria-controls="scr-${p.id}" aria-selected="${i === 0 ? 'true' : 'false'}" tabindex="${i === 0 ? '0' : '-1'}" data-tab="${p.id}">${p.name}</button>`)}
      </div>
      <div class="demo-say">
        <p data-say="open-door">This is what your customers see. Tap a product to order it.</p>
        <p data-say="warm-welcome" hidden>This page is only for you. Change a price here, then go back to Open Door and look at the shop.</p>
        <p data-say="full-house" hidden>Move the order along, the way you or your staff would. Your customer sees every step.</p>
      </div>
      <p class="demo-note">A sample shop. The products, prices and orders are made up.</p>
    </div>
    <div class="phone" role="group" aria-label="Sample shop on a phone">
      <div class="phone-scr">
        <section role="tabpanel" id="scr-open-door" aria-labelledby="tab-open-door" tabindex="0">
          <header class="ps-top"><b data-shop>Your Shop</b><span>Open until 7 PM</span></header>
          <div class="ps-hero">${pic('cloth', { alt: '', w: 640, h: 640, sizes: '340px' })}<p>New cloths are in</p></div>
          <ul class="ps-grid">${PRODUCTS.map(x => html`<li><button type="button" data-order="${x.id}" data-name="${x.name}">${pic(x.id, { alt: x.alt, w: 640, h: 640, sizes: '160px' })}<span>${x.name}</span><b data-price="${x.id}" data-ghs="${x.ghs}" data-cad="${x.cad}">${both(x)}</b></button></li>`)}</ul>
          <div class="ps-order" hidden aria-live="polite"><p class="ps-wa">${waIcon(18)}<span>Opens in WhatsApp</span></p><p class="ps-msg"></p><button type="button" data-close>Close</button></div>
        </section>
        <section role="tabpanel" id="scr-warm-welcome" aria-labelledby="tab-warm-welcome" tabindex="0" hidden>
          <header class="ps-top"><b data-shop>Your Shop</b><span>Your private page</span></header>
          <p class="ps-h">Today</p>
          <ul class="ps-orders"><li><span>2 baskets, 1 pair of mugs<small>Ama, by WhatsApp</small></span><i>New</i></li><li><span>Honey candle<small>Kojo, by WhatsApp</small></span><i class="ok">Sent</i></li></ul>
          <p class="ps-h">Your products</p>
          <ul class="ps-edit">${PRODUCTS.slice(0, 4).map(x => html`<li>${pic(x.id, { alt: '', w: 640, h: 640, sizes: '56px' })}<span>${x.name}<b data-price="${x.id}" data-ghs="${x.ghs}" data-cad="${x.cad}">${both(x)}</b></span><button type="button" data-step="-1" data-for="${x.id}" aria-label="Lower the price of ${x.name}">−</button><button type="button" data-step="1" data-for="${x.id}" aria-label="Raise the price of ${x.name}">+</button></li>`)}</ul>
          <p class="ps-saved" role="status"></p>
        </section>
        <section role="tabpanel" id="scr-full-house" aria-labelledby="tab-full-house" tabindex="0" hidden>
          <header class="ps-top"><b data-shop>Your Shop</b><span>Hello, Ama</span></header>
          <div class="ps-track">
            <div class="ps-item">${pic('basket', { alt: '', w: 640, h: 640, sizes: '84px' })}<p><b>Your order</b><span>2 woven baskets, 1 pair of mugs</span></p></div>
            <ol class="ps-steps" data-step-now="1"><li>Paid by mobile money</li><li>Packed</li><li>On the way</li><li>Delivered</li></ol>
            <p class="ps-now" role="status">Paid. We’re packing it now.</p>
            <button type="button" class="ps-next" data-next>Mark as packed</button>
          </div>
          <p class="ps-h">Sign-ins</p>
          <ul class="ps-orders"><li><span>You<small>Sees everything</small></span></li><li><span>Your counter staff<small>Orders only</small></span></li></ul>
        </section>
      </div>
    </div>
  </div>
</section>`;
}

const field = (id, label, input, errors, hint) => html`<div class="fl${errors && errors[id] ? ' err' : ''}"><label for="f-${id}">${label}</label>${input}${hint ? html`<p class="hint" id="f-${id}-hint">${hint}</p>` : ''}${errors && errors[id] ? html`<p class="error-msg" id="f-${id}-err">${errors[id]}</p>` : ''}</div>`;
function hidden(kind, v) {
  const started = /^\d{13}$/.test(String(v.form_started || '')) ? v.form_started : Date.now();
  return html`<input type="hidden" name="promo" value="${NY.PROMO.id}"><input type="hidden" name="promo_form" value="${kind}"><input type="hidden" name="form_started" value="${started}">
<div class="hp" aria-hidden="true"><label>Leave this empty<input type="text" name="website_url" tabindex="-1" autocomplete="off"></label></div>
${['utm_source', 'utm_medium', 'utm_campaign', 'landing_page', 'referrer'].map(k => html`<input type="hidden" name="${k}" value="${v[k] || ''}">`)}`;
}

function bookForm(now, v = {}, errors = null) {
  const country = v.country || '';
  return html`<form class="ny-form" id="book-form" method="post" action="/api/leads" novalidate>
  ${hidden('book', v)}
  ${errors ? html`<p class="form-bad" role="alert">Please check the marked fields.</p>` : ''}
  <fieldset class="pick"><legend>Which package?</legend>
    ${NY.PROMO.packages.map(p => html`<label><input type="radio" name="package" value="${p.id}"${raw(v.package === p.id ? ' checked' : '')}><span><b>${p.name}</b><small>${both({ ghs: NY.priceOf(p, 'ghs', now), cad: NY.priceOf(p, 'cad', now) })}</small></span></label>`)}
    <label><input type="radio" name="package" value="not-sure"${raw(!v.package || v.package === 'not-sure' ? ' checked' : '')}><span><b>Not sure yet</b><small>Help me choose</small></span></label>
  </fieldset>
  <div class="two">
    ${field('name', 'Your name', html`<input id="f-name" name="name" type="text" autocomplete="name" required value="${v.name || ''}">`, errors)}
    ${field('shop', 'Your shop’s name', html`<input id="f-shop" name="shop" type="text" autocomplete="organization" value="${v.shop || ''}">`, errors)}
    ${field('phone', 'WhatsApp number', html`<input id="f-phone" name="phone" type="tel" inputmode="tel" autocomplete="tel" value="${v.phone || ''}">`, errors)}
    ${field('email', 'Email', html`<input id="f-email" name="email" type="email" autocomplete="email" required value="${v.email || ''}">`, errors)}
    ${field('country', 'Country', html`<select id="f-country" name="country" required><option value="">Choose</option>${['Ghana', 'Canada', ...COUNTRIES.filter(c => c !== 'Ghana' && c !== 'Canada')].map(c => html`<option${raw(c === country ? ' selected' : '')}>${c}</option>`)}</select>`, errors)}
    ${field('note', 'What do you sell? (if you like)', html`<input id="f-note" name="note" type="text" maxlength="300" value="${v.note || ''}">`, errors)}
  </div>
  ${consent('f', v, errors)}
  <button class="ny-btn ny-btn-big" type="submit">Send my request</button>
  <p class="form-status" role="status"></p>
</form>`;
}
const consent = (pre, v, errors) => html`<div class="fl tickbox${errors && errors.consent ? ' err' : ''}"><label><input type="checkbox" name="consent" value="yes" required${raw(v.consent ? ' checked' : '')}><span>You can contact me about this. <a href="/privacy">Privacy</a></span></label>${errors && errors.consent ? html`<p class="error-msg" id="${pre}-consent-err">${errors.consent}</p>` : ''}</div>`;

function partnerForm(v = {}, errors = null) {
  const inp = (id, label, type, ac, req) => html`<div class="fl${errors && errors[id] ? ' err' : ''}"><label for="p-${id}">${label}</label><input id="p-${id}" name="${id}" type="${type}" autocomplete="${ac}"${raw(req ? ' required' : '')} value="${v[id] || ''}">${errors && errors[id] ? html`<p class="error-msg">${errors[id]}</p>` : ''}</div>`;
  return html`<form class="ny-form" id="partner-form" method="post" action="/api/leads" novalidate>
  ${hidden(NY.PARTNER, v)}
  <div class="two">${inp('name', 'Your name', 'text', 'name', true)}${inp('shop', 'Your business or group', 'text', 'organization', false)}${inp('email', 'Email', 'email', 'email', true)}${inp('phone', 'WhatsApp number', 'tel', 'tel', false)}</div>
  <div class="fl${errors && errors.description ? ' err' : ''}"><label for="p-idea">What do you have in mind?</label><textarea id="p-idea" name="idea" rows="4" required maxlength="2000">${v.idea || ''}</textarea>${errors && errors.description ? html`<p class="error-msg">Please tell us a little more.</p>` : ''}</div>
  ${consent('p', v, errors)}
  <button class="ny-btn" type="submit">Send my idea</button>
  <p class="form-status" role="status"></p>
</form>`;
}

function newYearPage({ now = Date.now(), values = {}, errors = null } = {}) {
  const P = NY.PROMO, season = NY.inSeason(now), last = NY.day(P.lastDay), [od, ww, fh] = P.packages;
  const isPartner = values.promo_form === NY.PARTNER;
  const wa = waLink('Hi Maple Journey, I have a shop and I’d like to know more about your one-year package.');
  const sites = ['flocker', 'phaseline-global'].map(s => work.find(w => w.slug === s)).filter(Boolean);
  const days = [...new Set(P.packages.map(p => p.readyDays))];
  const faqs = [
    ['When do I pay?', html`You pay ${P.depositPercent}% when you book and the other ${100 - P.depositPercent}% before your site goes live. We send you a short agreement and an invoice first, so you see everything in writing.${season ? ` You keep the ${P.percent}% off if you’ve agreed and paid the first part by ${last}.` : ''}`],
    ['What do you need from me?', html`Your logo if you have one, your opening hours, your prices, and photos of your products from your phone. We’ll tell you which photos to take.`],
    ['Can my customers pay online?', html`Yes, with Full House. The money goes straight to your own Paystack account in Ghana, or your own card account in Canada. We help you open it, and those companies take a small fee on each sale.`],
    ['What isn’t in the price?', html`Paid adverts, printing, delivery to your customers, and the fees that payment companies charge on each sale.`],
    ['What counts as a small change?', html`A new price, a new picture, a line of text, your opening hours. You get ${P.smallChanges} in the year, whenever you need them. With Warm Welcome and Full House you can also change your products and prices yourself, as often as you like.`],
    ['What if I don’t want a second year?', html`Then the site closes at the end of your year. The web address, the pictures and the words are yours, and we hand them over at no charge.`],
    ['Can you promise me more sales?', html`No, and be careful of anyone who does. We promise the work: the website, the pictures and the posts, on the days we agreed.`]
  ];
  const body = html`
<div class="ny" data-season="${season ? 'yes' : 'no'}">
<section class="ny-hero" aria-labelledby="ny-h">
  <div class="hero-pic" aria-hidden="true">
    <picture class="lit"><source media="(max-width:759px)" type="image/webp" srcset="${I}hero-tall-lit-640.webp 640w, ${I}hero-tall-lit-960.webp 960w" sizes="100vw"><source type="image/webp" srcset="${I}hero-wide-lit-960.webp 960w, ${I}hero-wide-lit-1280.webp 1280w, ${I}hero-wide-lit-2000.webp 2000w" sizes="100vw"><img src="${I}hero-wide-lit.jpg" alt="" width="2000" height="1200" fetchpriority="high"></picture>
    <picture class="dusk"><source media="(max-width:759px)" type="image/webp" srcset="${I}hero-tall-dusk-640.webp"><source type="image/webp" srcset="${I}hero-wide-dusk-960.webp"><img src="${I}hero-wide-dusk.jpg" alt="" width="1000" height="600"></picture>
  </div>
  <div class="ny-wrap hero-text">
    <h1 id="ny-h">Rest well.<br>Your shop has a team now.</h1>
    <p class="hero-sub">A website or web app, quality pictures and marketing for your store. One price, for one full year.</p>
    <div class="hero-btns"><a class="ny-btn ny-btn-big" href="#packages">See the packages</a>${wa ? html`<a class="ny-link" href="${wa}" data-ev="whatsapp_click">${waIcon(20)}<span>WhatsApp us</span></a>` : ''}</div>
    <p class="hero-price">${season ? html`<b>${P.percent}% off</b> until ${last}. ` : ''}From ${both({ ghs: NY.priceOf(od, 'ghs', now), cad: NY.priceOf(od, 'cad', now) })}.</p>
  </div>
</section>

${demo()}

<section class="ny-pk" id="packages" aria-labelledby="pk-h">
  <div class="ny-wrap">
    <div class="pk-head">
      <div><h2 id="pk-h">The warmest promo in town</h2>
      <p>${season ? html`${P.percent}% off all three until ${last}. After that they go back to the normal price.` : html`Three packages, each for one full year.`}</p></div>
      <div class="cur-switch" role="group" aria-label="Show prices for"><button type="button" data-cur="ghs" aria-pressed="true">Ghana, GH₵</button><button type="button" data-cur="cad" aria-pressed="false">Canada, CA$</button></div>
    </div>
    <div class="pk-list">${P.packages.map(p => packageCard(p, now))}</div>
    <p class="pk-all"><b>In every package, for the whole year:</b> your .com web address, hosting, security, fixes when something breaks, and ${P.smallChanges} small changes. There’s nothing to add for them.</p>
  </div>
</section>

<section class="ny-pics" aria-labelledby="pics-h">
  <div class="ny-wrap pics-grid">
    <div class="cmp" style="--at:50%">
      ${pic('basket-after', { alt: 'The basket after our work: soft light, clean background', w: 1200, h: 900, sizes: '(min-width:1000px) 660px, 100vw' })}
      <div class="cmp-before">${pic('basket-before', { alt: 'The same basket as taken on a phone: harsh light and a crowded table', w: 1200, h: 900, sizes: '(min-width:1000px) 660px, 100vw' })}</div>
      <span class="cmp-l">Your phone photo</span><span class="cmp-r">Your shop picture</span><i class="cmp-bar" aria-hidden="true"></i>
      <input type="range" min="0" max="100" value="50" aria-label="Slide to compare the phone photo with the finished picture">
    </div>
    <div><h2 id="pics-h">Same basket, better light</h2>
    <p>You take the photo on your phone. We clean it up, light it well and get it ready for your shop and your posts. The product stays exactly as it is.</p>
    <p class="small">Sample pictures, made for this page.</p></div>
  </div>
</section>

<section class="ny-posts" aria-labelledby="posts-h">
  <div class="ny-wrap">
    <h2 id="posts-h">Your posts, done for you</h2>
    <p class="sub">${P.postsPerMonth} a month in Warm Welcome and Full House. We write them, design them and post them on your pages. You just say yes.</p>
    <ul class="posts" tabindex="0" aria-label="Three sample posts">
      <li><figure>${pic('mug', { alt: 'Two clay mugs', w: 640, h: 640, sizes: '(min-width:900px) 360px, 75vw' })}<figcaption><b data-shop>Your Shop</b>Two mugs, one slow morning. New this week.</figcaption></figure><p>Monday</p></li>
      <li><figure>${pic('candle', { alt: 'A lit candle in a jar', w: 640, h: 640, sizes: '(min-width:900px) 360px, 75vw' })}<figcaption><b data-shop>Your Shop</b>Light one tonight. Order before 4 and we bring it today.</figcaption></figure><p>Wednesday</p></li>
      <li><figure>${pic('soap', { alt: 'Three bars of shea soap', w: 640, h: 640, sizes: '(min-width:900px) 360px, 75vw' })}<figcaption><b data-shop>Your Shop</b>Three bars for the house. Wrapped and ready to give.</figcaption></figure><p>Saturday</p></li>
    </ul>
  </div>
</section>

<section class="ny-year" id="the-year" aria-labelledby="year-h">
  <div class="ny-wrap">
    <h2 id="year-h">How your year works</h2>
    <p class="sub">It’s a one-year package. You agree to the year when you book, and your year starts the day your site goes live.</p>
    <ol class="year">
      <li><h3>You book</h3><p>You read a short agreement, say yes, and pay ${P.depositPercent}%. ${season || now < Date.parse(P.buildStarts) ? html`Building starts ${NY.day(P.buildStarts)}.` : ''}</p></li>
      <li><h3>We get ready</h3><p>You send phone photos and your prices. Your quality pictures come back within ${P.picturesDays} days.</p></li>
      <li><h3>You open</h3><p>In ${days.slice(0, -1).join(', ')} or ${days[days.length - 1]} days, depending on your package. You pay the last ${100 - P.depositPercent}%, and your year starts.</p></li>
      <li><h3>We look after it</h3><p>Web address, hosting, security, fixes and small changes, all year. Nothing to add.</p></li>
      <li><h3>You decide</h3><p>A month before the end, we ask if you want another year. It’s ${both(od.renew)}, or ${both(fh.renew)} for Full House. Nothing renews by itself.</p></li>
    </ol>
    <p class="year-stop"><b>If you stop early,</b> there’s nothing more to pay. We don’t give back money for work that’s done, and your web address, pictures and words go with you.</p>
  </div>
</section>

<section class="ny-grow" aria-labelledby="grow-h">
  <div class="ny-wrap grow-grid">
    <div><h2 id="grow-h">Grow with us</h2><p class="sub">Start small if you like. When your shop grows, your package can grow with it.</p></div>
    <ol class="grow">
      <li><h3>Move up any time</h3><p>Go from Open Door to Warm Welcome to Full House during your year. What you’ve paid counts, so you only pay the difference.</p></li>
      <li><h3>Add what you need</h3><p>More months of marketing, or more quality pictures, whenever you’re ready for them.</p></li>
      <li><h3>Build your own</h3><p>When you need something bigger, we make a web app just for your business, with its own quote.</p></li>
    </ol>
  </div>
</section>

<section class="ny-work" aria-labelledby="work-h">
  <div class="ny-wrap">
    <h2 id="work-h">Built by us, open right now</h2>
    <div class="works">${sites.map(w => html`<a href="${w.url}" target="_blank" rel="noopener"><img src="${w.shots.desktop}" alt="The ${w.name} website" width="1440" height="900" loading="lazy" decoding="async"><span><b>${w.name}</b>${w.slug === 'flocker' ? 'Tattoo artist. His work on show, and bookings in three steps.' : 'Mobile car detailing in Toronto. Prices up front, and online booking.'}</span><em>Visit the site</em></a>`)}</div>
  </div>
</section>

<section class="ny-faq" aria-labelledby="faq-h">
  <div class="ny-wrap faq-grid"><h2 id="faq-h">Good to know</h2>
  <div>${faqs.map(([q, a]) => html`<details><summary>${q}</summary><p>${a}</p></details>`)}</div></div>
</section>

<section class="ny-book" id="book" aria-labelledby="book-h">
  <div class="ny-wrap book-grid">
    <div class="book-side"><h2 id="book-h">The lamp is off. The shop is still open.</h2>
    <p>Tell us about yours. You don’t pay anything now. We answer on WhatsApp or by email, usually within one business day.</p>
    ${wa ? html`<a class="ny-link" href="${wa}" data-ev="whatsapp_click">${waIcon(20)}<span>${company.whatsappDisplay ? `WhatsApp ${company.whatsappDisplay}` : 'Ask us on WhatsApp'}</span></a>` : ''}</div>
    ${bookForm(now, isPartner ? {} : values, isPartner ? null : errors)}
  </div>
</section>

<section class="ny-partner" id="work-together" aria-labelledby="part-h">
  <div class="ny-wrap partner-grid">
    <div><h2 id="part-h">Have an idea? Work with us</h2>
    <p>We’re open to partnerships of every kind: delivery riders, photographers, printers, market associations, payment companies, radio. If it helps shops, we want to hear it.</p></div>
    ${partnerForm(isPartner ? values : {}, isPartner ? errors : null)}
  </div>
</section>
<div class="ny-bar" hidden><p>${season ? html`<b>${P.percent}% off</b> until ${NY.day(P.lastDay, { month: 'short', day: 'numeric' })}` : html`One full year, from ${both(od.normal)}`}</p><a class="ny-btn" href="#packages">See packages</a></div>
</div>`;
  return page({
    title: season ? `Website, pictures and marketing for your store, ${P.percent}% off | Maple Journey` : 'Website, pictures and marketing for your store | Maple Journey',
    description: `A website or web app, quality pictures and marketing for your store, in one package for one full year.${season ? ` ${P.percent}% off until ${NY.day(P.lastDay, { month: 'long', day: 'numeric' })}.` : ''} From ${NY.money('ghs', NY.priceOf(od, 'ghs', now))} or ${NY.money('cad', NY.priceOf(od, 'cad', now))}.`,
    path: P.path, bare: true, noindex: !P.live, ogImage: I + 'share.jpg',
    head: html`<link rel="preload" href="/fonts/montserrat-latin-700-normal.woff2" as="font" type="font/woff2" crossorigin><link rel="stylesheet" href="${asset('css/newyear.css')}"><script src="${asset('js/newyear.js')}" defer></script>`,
    headerHtml: html`<header class="ny-top"><div class="ny-wrap"><a href="/"><img src="/img/logo-white.svg" alt="${company.name}" width="166" height="45"></a><nav aria-label="On this page"><a href="#packages">Packages</a><a href="#the-year">Your year</a><a href="#work-together">Work with us</a></nav></div></header>`,
    body
  });
}
module.exports = { newYearPage };

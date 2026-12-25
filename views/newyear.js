'use strict';
// The season promo page for stores. All prices, dates and lengths come from content/newyear.js.
const NY = require('../content/newyear');
const { html, raw } = require('../lib/html');
const { asset } = require('../lib/assets');
const { icon } = require('../lib/icons');
const { page, waLink, waIcon } = require('./layout');
const { COUNTRIES } = require('./forms');
const { company, work } = require('../content/site');
const { GROUPS, designById } = require('../content/designs');
const { scene, dpic, ready } = require('./designs');
const fs = require('fs'), path = require('path');

const I = '/img/newyear/';
const PUB = path.join(__dirname, '..', 'public');
// <picture> with the WebP sizes that exist; the JPEG is the fallback.
function pic(name, { alt = '', sizes = '100vw', w, h, eager = false, cls = '' } = {}) {
  const set = [320, 480, 640, 864, 960, 1280, 1600, 2000].filter(x => fs.existsSync(path.join(PUB, `${I}${name}-${x}.webp`))).map(x => `${I}${name}-${x}.webp ${x}w`).join(', ');
  return html`<picture><source type="image/webp" srcset="${set}" sizes="${sizes}"><img src="${I}${name}.jpg" alt="${alt}" width="${w}" height="${h}" ${raw(eager ? 'fetchpriority="high"' : 'loading="lazy"')} decoding="async"${raw(cls ? ` class="${cls}"` : '')}></picture>`;
}
// Both prices are in the page; the switch shows one of them. Without JavaScript both show.
const cur = (gh, ca) => html`<span class="c-ghs">${gh}</span><span class="c-sep"> or </span><span class="c-cad">${ca}</span>`;
const both = (o, f = x => x) => cur(NY.money('ghs', f(o.ghs)), NY.money('cad', f(o.cad)));
const tick = raw('<svg viewBox="0 0 20 20" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4.5 10.5l3.6 3.6 7.4-8"/></svg>');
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
  'open-door': ['Your own website or business profile, from any of our designs: home, products or services, about, hours with a map, and contact', `Up to ${p.products} products or services, with an order button to your WhatsApp`, 'Opens like an app from the phone’s home screen, with your own icon', 'A QR code for your counter or your card', 'Help getting your business on Google Maps'],
  'warm-welcome': ['A private page where you change products and prices, and see your orders', `${p.pictures} quality pictures, covering ${p.picturedProducts} of your products`, `${months(p.marketingMonths)} of marketing: ${NY.PROMO.postsPerMonth} posts, written, designed and posted for you`],
  'full-house': ['Your own web app: customers sign in, pay by mobile money or card, and follow their order', 'Or bookings in place of orders, if people come to you by appointment', `Up to ${p.products} products, and sign-ins for your staff`, `${p.pictures} quality pictures, covering ${p.picturedProducts} products`, `${months(p.marketingMonths)} of marketing: ${NY.PROMO.postsPerMonth} posts a month, ${p.videosPerMonth} of them short videos`, 'One named person who looks after you, with a weekly call']
})[p.id];
const WHO = { 'open-door': 'For a business that isn’t online yet.', 'warm-welcome': 'For a business that wants more people to see it.', 'full-house': 'For a business that’s ready to run online.' };
const LEAD = { 'warm-welcome': 'Everything in Open Door, and:', 'full-house': 'Everything in Warm Welcome, bigger:' };
const FRONT = { 'open-door': 'A small shop at dusk with its door just open and light coming through', 'warm-welcome': 'The same shop with the door wide open, a doormat out and the lantern lit', 'full-house': 'The same shop with every light on, goods in the window and baskets outside' };

function packageCard(p, now) {
  const season = NY.inSeason(now);
  return html`<article class="card pk" id="${p.id}">
  <div class="pk-pic">${pic('front-' + p.id, { alt: FRONT[p.id], w: 960, h: 720, sizes: '(min-width:1000px) 380px, 100vw' })}${p.pick ? html`<p class="pk-tag">Our pick</p>` : ''}</div>
  <div class="pk-body">
    <h3>${p.name}</h3>
    <p class="pk-who">${WHO[p.id]}</p>
    <p class="pk-price"><b>${both({ ghs: NY.priceOf(p, 'ghs', now), cad: NY.priceOf(p, 'cad', now) })}</b> <span>for one full year</span></p>
    ${season ? html`<p class="pk-then">${NY.PROMO.percent}% off. From ${NY.day(NY.dayAfter(NY.PROMO.lastDay), { month: 'long', day: 'numeric' })} it’s ${both(p.normal)}.</p>` : ''}
    <a class="btn ${p.pick ? 'btn-primary' : 'btn-outline'}" href="#book" data-pick="${p.id}">Choose ${p.name}</a>
    ${LEAD[p.id] ? html`<p class="pk-lead">${LEAD[p.id]}</p>` : ''}
    <ul>${gets(p).map(g => html`<li>${tick}<span>${g}</span></li>`)}</ul>
    <p class="pk-days"><b>Website live in ${NY.PROMO.openDays} days.</b> ${p.id === 'full-house' ? `Pictures within ${NY.PROMO.picturesDays} days, the web app within ${NY.PROMO.webAppDays}.` : p.pictures ? `Pictures within ${NY.PROMO.picturesDays} days.` : ''}</p>
  </div>
</article>`;
}

function demo() {
  return html`<section class="band ny-demo" id="see-it" aria-labelledby="demo-h">
  <div class="wrap demo-grid">
    <div class="demo-text">
      <h2 id="demo-h">What each package feels like</h2>
      <p class="lead">Your customers see one side. You see the other. Try both.</p>
      <div class="demo-tabs" role="tablist" aria-label="Choose a package to try">
        ${NY.PROMO.packages.map((p, i) => html`<button type="button" role="tab" id="tab-${p.id}" aria-controls="scr-${p.id}" aria-selected="${i === 0 ? 'true' : 'false'}" tabindex="${i === 0 ? '0' : '-1'}" data-tab="${p.id}">${p.name}</button>`)}
      </div>
      <div class="demo-say">
        <p data-say="open-door">This is what your customers see. Tap a product to order it.</p>
        <p data-say="warm-welcome" hidden>Only you see this page. Change a price, then look at Open Door again.</p>
        <p data-say="full-house" hidden>Move the order along, the way you or your staff would. Your customer sees every step.</p>
      </div>
      <p class="demo-note">A sample shop. The products, prices and orders are made up.</p>
    </div>
    <div class="phone" role="group" aria-label="Sample shop on a phone">
      <div class="phone-scr">
        <section role="tabpanel" id="scr-open-door" aria-labelledby="tab-open-door" tabindex="0">
          <header class="ps-top"><b data-shop>Your Business</b><span>Open until 7 PM</span></header>
          <div class="ps-hero">${pic('cloth', { alt: '', w: 640, h: 640, sizes: '340px' })}<p>New cloths are in</p></div>
          <ul class="ps-grid">${PRODUCTS.map(x => html`<li><button type="button" data-order="${x.id}" data-name="${x.name}">${pic(x.id, { alt: x.alt, w: 640, h: 640, sizes: '160px' })}<span>${x.name}</span><b data-price="${x.id}" data-ghs="${x.ghs}" data-cad="${x.cad}">${both(x)}</b></button></li>`)}</ul>
          <div class="ps-order" hidden aria-live="polite"><p class="ps-wa">${waIcon(18)}<span>Opens in WhatsApp</span></p><p class="ps-msg"></p><button type="button" data-close>Close</button></div>
        </section>
        <section role="tabpanel" id="scr-warm-welcome" aria-labelledby="tab-warm-welcome" tabindex="0" hidden>
          <header class="ps-top"><b data-shop>Your Business</b><span>Your private page</span></header>
          <p class="ps-h">Today</p>
          <ul class="ps-orders"><li><span>2 baskets, 1 pair of mugs<small>Ama, by WhatsApp</small></span><i>New</i></li><li><span>Honey candle<small>Kojo, by WhatsApp</small></span><i class="ok">Sent</i></li></ul>
          <p class="ps-h">Your products</p>
          <ul class="ps-edit">${PRODUCTS.slice(0, 4).map(x => html`<li>${pic(x.id, { alt: '', w: 640, h: 640, sizes: '56px' })}<span>${x.name}<b data-price="${x.id}" data-ghs="${x.ghs}" data-cad="${x.cad}">${both(x)}</b></span><button type="button" data-step="-1" data-for="${x.id}" aria-label="Lower the price of ${x.name}">−</button><button type="button" data-step="1" data-for="${x.id}" aria-label="Raise the price of ${x.name}">+</button></li>`)}</ul>
          <p class="ps-saved" role="status"></p>
        </section>
        <section role="tabpanel" id="scr-full-house" aria-labelledby="tab-full-house" tabindex="0" hidden>
          <header class="ps-top"><b data-shop>Your Business</b><span>Hello, Ama</span></header>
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

const field = (id, label, input, errors, hint) => html`<div class="field fl${errors && errors[id] ? ' err' : ''}"><label for="f-${id}">${label}</label>${input}${hint ? html`<p class="hint" id="f-${id}-hint">${hint}</p>` : ''}${errors && errors[id] ? html`<p class="error-msg" id="f-${id}-err">${errors[id]}</p>` : ''}</div>`;
function hidden(kind, v) {
  const started = /^\d{13}$/.test(String(v.form_started || '')) ? v.form_started : Date.now();
  return html`<input type="hidden" name="promo" value="${NY.PROMO.id}"><input type="hidden" name="promo_form" value="${kind}"><input type="hidden" name="form_started" value="${started}">
<div class="hp" aria-hidden="true"><label>Leave this empty<input type="text" name="website_url" tabindex="-1" autocomplete="off"></label></div>
${['utm_source', 'utm_medium', 'utm_campaign', 'landing_page', 'referrer'].map(k => html`<input type="hidden" name="${k}" value="${v[k] || ''}">`)}`;
}

function bookForm(now, v = {}, errors = null) {
  const country = v.country || '';
  return html`<form class="form ny-form" id="book-form" method="post" action="/api/leads" novalidate>
  ${hidden('book', v)}
  ${errors ? html`<p class="notice bad form-bad" role="alert">Please check the marked fields.</p>` : ''}
  <fieldset class="pick"><legend>Which package?</legend>
    ${NY.PROMO.packages.map(p => html`<label><input type="radio" name="package" value="${p.id}"${raw(v.package === p.id ? ' checked' : '')}><span><b>${p.name}</b><small>${both({ ghs: NY.priceOf(p, 'ghs', now), cad: NY.priceOf(p, 'cad', now) })}</small></span></label>`)}
    <label><input type="radio" name="package" value="not-sure"${raw(!v.package || v.package === 'not-sure' ? ' checked' : '')}><span><b>Not sure yet</b><small>Help me choose</small></span></label>
  </fieldset>
  <div class="two">
    ${field('name', 'Your name', html`<input id="f-name" name="name" type="text" autocomplete="name" required value="${v.name || ''}">`, errors)}
    ${field('shop', 'Business name', html`<input id="f-shop" name="shop" type="text" autocomplete="organization" value="${v.shop || ''}">`, errors)}
    ${field('phone', 'WhatsApp number', html`<input id="f-phone" name="phone" type="tel" inputmode="tel" autocomplete="tel" value="${v.phone || ''}">`, errors)}
    ${field('email', 'Email', html`<input id="f-email" name="email" type="email" autocomplete="email" required value="${v.email || ''}">`, errors)}
    ${field('country', 'Country', html`<select id="f-country" name="country" required><option value="">Choose</option>${['Ghana', 'Canada', ...COUNTRIES.filter(c => c !== 'Ghana' && c !== 'Canada')].map(c => html`<option${raw(c === country ? ' selected' : '')}>${c}</option>`)}</select>`, errors)}
    ${field('note', 'What does your business do?', html`<input id="f-note" name="note" type="text" maxlength="300" value="${v.note || ''}">`, errors)}
    ${field('design', 'A design you like', html`<select id="f-design" name="design"><option value="">Help me choose</option>${ready().map(d => html`<option value="${d.id}"${raw(v.design === d.id ? ' selected' : '')}>${d.kind} (${d.name})</option>`)}</select>`, errors)}
  </div>
  ${consent('f', v, errors)}
  <button class="btn btn-primary btn-lg" type="submit">Send my request</button>
  <p class="form-status" role="status"></p>
</form>`;
}
const consent = (pre, v, errors) => html`<div class="fl tickbox${errors && errors.consent ? ' err' : ''}"><label class="check"><input type="checkbox" name="consent" value="yes" required${raw(v.consent ? ' checked' : '')}><span>You can contact me about this. <a href="/privacy">Privacy</a></span></label>${errors && errors.consent ? html`<p class="error-msg" id="${pre}-consent-err">${errors.consent}</p>` : ''}</div>`;

function partnerForm(v = {}, errors = null) {
  const inp = (id, label, type, ac, req) => html`<div class="field fl${errors && errors[id] ? ' err' : ''}"><label for="p-${id}">${label}</label><input id="p-${id}" name="${id}" type="${type}" autocomplete="${ac}"${raw(req ? ' required' : '')} value="${v[id] || ''}">${errors && errors[id] ? html`<p class="error-msg">${errors[id]}</p>` : ''}</div>`;
  return html`<form class="form ny-form" id="partner-form" method="post" action="/api/leads" novalidate>
  ${hidden(NY.PARTNER, v)}
  <div class="two">${inp('name', 'Your name', 'text', 'name', true)}${inp('shop', 'Your business or group', 'text', 'organization', false)}${inp('email', 'Email', 'email', 'email', true)}${inp('phone', 'WhatsApp number', 'tel', 'tel', false)}</div>
  <div class="field fl${errors && errors.description ? ' err' : ''}"><label for="p-idea">What do you have in mind?</label><textarea id="p-idea" name="idea" rows="4" required maxlength="2000">${v.idea || ''}</textarea>${errors && errors.description ? html`<p class="error-msg">Please tell us a little more.</p>` : ''}</div>
  ${consent('p', v, errors)}
  <button class="btn btn-primary btn-lg" type="submit">Send my idea</button>
  <p class="form-status" role="status"></p>
</form>`;
}

// ---------- the evening street ----------
const STREET = ['cloth', 'cake', 'sandal', 'bowl', 'phones', 'beauty', 'pole', 'chair', 'plant', 'wheel', 'house', 'camera'];
const D = '/img/designs/', there = f => fs.existsSync(path.join(PUB, D, f));
const shops = () => STREET.filter(id => there(`st-${id}-360.webp`) && there(`st-${id}-dark.webp`));
function street() {
  const ids = shops();
  const one = (id, i, copy) => {
    const d = designById(id), near = i < 3 && !copy;
    return html`<li${raw(copy ? ' aria-hidden="true"' : '')}><img class="off" src="${D}st-${id}-dark.webp" alt="" width="320" height="480" ${raw(near ? '' : 'loading="lazy"')} decoding="async"><img class="on" src="${D}st-${id}-360.webp" srcset="${D}st-${id}-360.webp 360w, ${D}st-${id}-640.webp 640w" sizes="(min-width:861px) 300px, 210px" alt="${copy ? '' : `${d.kind}, a small shop with its lights on`}" width="360" height="540" ${raw(near ? 'fetchpriority="high"' : 'loading="lazy"')} decoding="async"><b data-sign="${d.name}">${d.name}</b></li>`;
  };
  return html`<div class="street" data-street tabindex="0" role="region" aria-label="An evening street of sample shops"><ul>${ids.map((id, i) => one(id, i, false))}${ids.map((id, i) => one(id, i, true))}</ul></div>`;
}
const bulbs = raw(`<svg class="bulbs" viewBox="0 0 1200 90" preserveAspectRatio="none" aria-hidden="true"><path d="M0 8Q150 78 300 22T600 22T900 22T1200 8" fill="none" stroke="#0d1026" stroke-width="2" vector-effect="non-scaling-stroke"/></svg><span class="lamps" aria-hidden="true">${[[3, 22], [9, 37], [15, 40], [21, 31], [29, 24], [35, 13], [41, 8], [47, 16], [53, 33], [59, 38], [65, 31], [71, 24], [78, 11], [84, 9], [90, 17], [96, 18]].map(([x, y], i) => `<i style="left:${x}%;top:${y}px;--i:${i}"></i>`).join('')}</span>`);

// ---------- the wall of designs ----------
const ALSO = ['Pharmacies', 'Schools', 'Churches', 'Clinics', 'Law offices', 'Hotels', 'Farms', 'Event halls', 'Travel agents', 'Cleaners', 'Printers', 'Gyms', 'Tutors', 'Bakeries', 'Delivery riders', 'Accountants'];
function wall() {
  const list = ready(), groups = GROUPS.filter(([k]) => list.some(d => d.groups.includes(k)));
  return html`<section class="band ny-wall" id="designs" aria-labelledby="wall-h">
  <div class="wrap">
    <div class="stack"><h2 id="wall-h">Pick a design. We put your business in it.</h2>
    <p class="lead">${list.length} to start from, each with its own look. We change the name, colours, words and pictures to yours. Tap one to try it.</p></div>
    <div class="chips-x" role="group" aria-label="Show designs for"><button type="button" data-g="" aria-pressed="true">All ${list.length}</button>${groups.map(([k, t]) => html`<button type="button" data-g="${k}" aria-pressed="false">${t}</button>`)}</div>
    <ul class="wall">${list.map(d => html`<li data-groups="${d.groups.join(' ')}"><a href="${NY.PROMO.path}/designs/${d.id}">${scene(d)}<span class="wall-t"><b>${d.kind}</b><small>${d.name}</small></span></a></li>`)}</ul>
    <p class="meta wall-n">Sample businesses. The names, products and prices are made up.</p>
  </div>
  <div class="also" aria-hidden="true"><p>${[...ALSO, ...ALSO].map(x => html`<span>${x}</span>`)}</p></div>
  <div class="wrap"><p class="also-t">Don’t see yours? <a href="#book">Tell us what you do</a> and we shape one for you. We’ve also thought of ${ALSO.slice(0, 7).map(x => x.toLowerCase()).join(', ')} and more.</p></div>
</section>`;
}

const POSTS = [['cake-2', 'pc', 'Someone you love has a birthday this month.', 'Monday'], ['sandal-0', 'ps', 'New straps, three colours. Which one is you?', 'Wednesday'], ['bowl-0', 'pb', 'Hot at twelve. Send us your number of plates by nine.', 'Friday'], ['cloth-0', 'pt', 'Harvest blocks are back on the table.', 'Monday'], ['plant-0', 'pp', 'It only needs a window and one drink a week.', 'Wednesday'], ['phones-0', 'pv', 'Forty hours on one charge. Take the long bus.', 'Friday']];

function newYearPage({ now = Date.now(), values = {}, errors = null } = {}) {
  const P = NY.PROMO, season = NY.inSeason(now), last = NY.day(P.lastDay), [od, ww, fh] = P.packages;
  const lastShort = NY.day(P.lastDay, { month: 'long', day: 'numeric' }), early = now < Date.parse(P.buildStarts), starts = NY.day(P.buildStarts, { month: 'long', day: 'numeric' });
  const isPartner = values.promo_form === NY.PARTNER;
  const wa = waLink('Hi Maple Journey, I have a business and I’d like to know more about your one-year package.');
  const sites = ['flocker', 'phaseline-global'].map(s => work.find(w => w.slug === s)).filter(Boolean);
  const clock = html`The ${P.openDays} days start when we have your photos, your prices and your first payment.${early ? ` Building starts ${starts}.` : ''}`;
  const faqs = [
    [`How can it be ready in ${P.openDays} days?`, html`Because we start from a design that’s already built and tested, and put your business in it. What usually takes time is the photos and the prices, so the ${P.openDays} days start when we have those and your first payment.${early ? ` Book before ${starts} and your ${P.openDays} days start that day, once we have everything.` : ''} If many businesses book at once, we tell you your start day before you pay.`],
    ['Is it only for shops?', html`No. Builders, salons, schools, clinics, churches and consultants all need the same thing: one place that says who you are, what you do and how to reach you. If you have no products, your services, prices and past work go there instead.`],
    ['When do I pay?', html`You pay ${P.depositPercent}% when you book and the other ${100 - P.depositPercent}% before your site goes live. We send you a short agreement and an invoice first, so you see everything in writing.${season ? ` You keep the ${P.percent}% off if you’ve agreed and paid the first part by ${last}.` : ''}`],
    ['What do you need from me?', html`Your logo if you have one, your opening hours, your prices, and photos from your phone. We’ll tell you which photos to take.`],
    ['Can my customers pay online?', html`Yes, with Full House. The money goes straight to your own Paystack account in Ghana, or your own card account in Canada. We help you open it. Those companies approve each account themselves and take a small fee on each sale.`],
    ['What isn’t in the price?', html`Paid adverts, printing, delivery to your customers, and the fees that payment companies charge on each sale.`],
    ['What counts as a small change?', html`A new price, a new picture, a line of text, your opening hours. You get ${P.smallChanges} in the year, whenever you need them. With Warm Welcome and Full House you can also change your products and prices yourself, as often as you like.`],
    ['What if I don’t want a second year?', html`Then the site closes at the end of your year. The web address, the pictures and the words are yours, and we hand them over at no charge.`],
    ['Can you promise me more sales?', html`No, and be careful of anyone who does. We promise the work: the website, the pictures and the posts, on the days we agreed.`]
  ];
  const real = [['real-1', 'Forearm', 'A tattooed forearm'], ['real-2', 'Dice and script', 'A tattooed upper arm']];
  const body = html`
<div class="ny" data-season="${season ? 'yes' : 'no'}">
<section class="ny-hero" aria-labelledby="ny-h">
  <canvas class="lights" aria-hidden="true"></canvas>
  ${bulbs}
  <div class="wrap">
    <div class="hero-text">
      <h1 id="ny-h">Rest well.<br>Your business has<br>a <span>team</span> now.</h1>
      <span class="tricolour" aria-hidden="true"></span>
      <p class="lead">A website, quality pictures and marketing.<br>One price, for one full year.</p>
    </div>
    <div class="signs">
      <p class="sign"><span>Ready in </span><b>${P.openDays} days</b></p>
      ${season ? html`<p class="sign gold"><b>${P.percent}% off</b> <span>until ${lastShort}</span></p>` : html`<p class="sign gold"><b>1 year</b> <span>everything included</span></p>`}
    </div>
    <p class="clock">${clock}</p>
    <div class="btns"><a class="btn btn-primary btn-lg" href="#designs">See the designs</a>${wa ? html`<a class="btn btn-ghost-white btn-lg" href="${wa}" data-ev="whatsapp_click">${waIcon(18)}WhatsApp us</a>` : ''}</div>
  </div>
  ${street()}
  <div class="road"><div class="wrap name-row">
    <div class="field"><label for="shop-name">See your name on the street</label><input id="shop-name" type="text" maxlength="26" autocomplete="off" placeholder="Your business name"></div>
    <button type="button" class="hold" data-hold aria-pressed="false">Pause the street</button>
  </div></div>
</section>

${wall()}

<section class="band soft ny-three" id="three-days" aria-labelledby="three-h">
  <div class="wrap">
    <div class="stack"><h2 id="three-h">Ready in ${P.openDays} days</h2>
    <p class="lead">${clock}</p></div>
    <ol class="days">
      ${[['Start', 'The clock starts', 'You’ve picked a design. We have your photos, your prices and your first payment.'], ['Day 1', 'It becomes yours', 'Your name, your colours, your words, your products or services.'], ['Day 2', 'You look it over', 'On your own phone, before anyone else sees it. You tell us what to change.'], ['Day 3', 'You’re open', 'Live on your own .com address, with your WhatsApp button working.']].map(([a, b, c]) => html`<li><i aria-hidden="true"></i><small>${a}</small><h3>${b}</h3><p>${c}</p></li>`)}
    </ol>
    <div class="card after"><h3>What comes after you open</h3><ul>
      <li><b>Quality pictures:</b> within ${P.picturesDays} days of getting your photos, with Warm Welcome and Full House.</li>
      <li><b>Your posts:</b> they start once your pictures are back.</li>
      <li><b>The Full House web app:</b> sign-ins, order tracking and online payment, within ${P.webAppDays} days. Online payment also waits for the payment company to approve your own account.</li>
    </ul></div>
  </div>
</section>

<section class="band ny-pk" id="packages" aria-labelledby="pk-h">
  <div class="wrap">
    <div class="sec-head">
      <div class="stack"><h2 id="pk-h">The warmest promo in town</h2>
      <p class="lead">${season ? html`${P.percent}% off all three until ${last}. After that they go back to the normal price.` : html`Three packages, each for one full year.`}</p></div>
      <div class="cur-switch" role="group" aria-label="Show prices for"><button type="button" data-cur="ghs" aria-pressed="true">Ghana, GH₵</button><button type="button" data-cur="cad" aria-pressed="false">Canada, CA$</button></div>
    </div>
    <div class="pk-list">${P.packages.map(p => packageCard(p, now))}</div>
    <p class="notice pk-all"><b>In every package, for the whole year:</b> your .com web address, hosting, security, fixes when something breaks, and ${P.smallChanges} small changes. There’s nothing to add for them.</p>
  </div>
</section>

<section class="band soft ny-prof" id="profile" aria-labelledby="prof-h">
  <div class="wrap prof-grid">
    <div class="stack"><h2 id="prof-h">No shop? Your business profile, done properly</h2>
    <p class="lead">If you build, fix, teach, treat or advise, your site is your profile. One link to send when someone asks who you are.</p>
    <ul class="ticks">${['Who you are and what you do', 'Your services and prices', 'Past work, in pictures', 'Your hours, a map and one tap to call'].map(t => html`<li>${tick}<span>${t}</span></li>`)}</ul>
    <p>It’s in every package, and it’s ready in ${P.openDays} days too. With Warm Welcome and Full House we take care of the pictures and the posts as well.</p></div>
    <div class="fan">${['camera', 'house', 'pole', 'beauty'].filter(id => ready().some(d => d.id === id)).slice(0, 3).map(id => html`<a href="${P.path}/designs/${id}" >${scene(designById(id), { sizes: '240px' })}<span class="sr-only">See the design for ${designById(id).kind.toLowerCase()}</span></a>`)}</div>
  </div>
</section>

<section class="band ny-pics" aria-labelledby="pics-h">
  <div class="wrap pics-grid">
    <div>
      ${real.map(([k, , alt], i) => html`<div class="cmp" id="cmp-${k}" style="--at:50%"${raw(i ? ' hidden' : '')}>
        ${pic(`${k}-after`, { alt: `${alt} after our work: clean dark background, even light`, w: 864, h: 1080, sizes: '(min-width:1000px) 460px, 100vw' })}
        <div class="cmp-before">${pic(`${k}-before`, { alt: `${alt} as filmed on a phone, with the room behind it`, w: 864, h: 1080, sizes: '(min-width:1000px) 460px, 100vw' })}</div>
        <span class="cmp-l">From his phone</span><span class="cmp-r">On his website</span><i class="cmp-bar" aria-hidden="true"></i>
        <input type="range" min="0" max="100" value="50" aria-label="Slide to compare the phone picture with the finished one">
      </div>`)}
      <div class="cmp-tabs" role="group" aria-label="Which picture">${real.map(([k, t], i) => html`<button type="button" data-cmp="${k}" aria-pressed="${i ? 'false' : 'true'}">${t}</button>`)}</div>
    </div>
    <div class="stack"><h2 id="pics-h">Real phone, real client, better light</h2>
    <p class="lead">Flocker is a tattoo artist and our client. He sent us clips from his phone. We took the room out, set the light and left the tattoo exactly as he made it.</p>
    <p>For your business it’s the same. You take the photo, we make it ready for your site and your posts. The product stays as it is.</p>
    <p class="meta">Real work for Flocker.</p></div>
  </div>
</section>

<section class="band soft ny-posts" aria-labelledby="posts-h">
  <div class="wrap">
    <div class="stack"><h2 id="posts-h">Your posts, done for you</h2>
    <p class="lead">${P.postsPerMonth} a month in Warm Welcome and Full House. We write them, design them and post them on your pages. You just say yes.</p></div>
    <ul class="posts" tabindex="0" aria-label="Sample posts">${POSTS.filter(([k]) => there(`${k}-480.webp`)).map(([k, c, t, d]) => html`<li><figure><div class="post-pic ${c}">${dpic(k, { alt: '', sizes: '(min-width:900px) 360px, 62vw' })}</div><figcaption><b data-shop>Your Business</b>${t}</figcaption></figure><p>${d}</p></li>`)}</ul>
  </div>
</section>

${demo()}

<section class="band soft ny-year" id="the-year" aria-labelledby="year-h">
  <div class="wrap">
    <div class="stack"><h2 id="year-h">How your year works</h2>
    <p class="lead">It’s a one-year package. You agree to the year when you book, and your year starts the day your site goes live.</p></div>
    <ol class="route">
      ${[
    ['clipboard', 'You book', html`You pick a design, read a short agreement, say yes, and pay ${P.depositPercent}%.`],
    ['image', 'You send your photos', html`And your prices. That starts the ${P.openDays} days.${early ? ` Building starts ${starts}.` : ''}`],
    ['rocket', 'You open', html`Within ${P.openDays} days. You pay the last ${100 - P.depositPercent}% just before, and your year starts.`],
    ['shield', 'We look after it', html`Web address, hosting, security, fixes and small changes, all year. Nothing to add.`],
    ['repeat', 'You decide', html`A month before the end, we ask if you want another year. It’s ${both(od.renew)}, or ${both(fh.renew)} for Full House. Nothing renews by itself.`]
  ].map(([ic, h, t], i) => html`<li class="stop"><i class="crest" aria-hidden="true">${icon(ic, { badge: false, size: 22 })}<b>${i + 1}</b></i><div><h3>${h}</h3><p>${t}</p></div></li>`)}
    </ol>
    <p class="card year-stop"><span><b>If you stop early,</b> there’s nothing more to pay. We don’t give back money for work that’s done, and your web address, pictures and words go with you.</span></p>
    <p class="card year-stop"><span><b>If you want to grow,</b> move up any time. What you’ve paid counts, so you only pay the difference. You can also add more months of marketing or more pictures, or ask us for a web app made just for you, with its own quote.</span></p>
  </div>
</section>

<section class="band ny-work" aria-labelledby="work-h">
  <div class="wrap">
    <div class="stack"><h2 id="work-h">Why you can trust us with it</h2></div>
    <ul class="grid g4 trust">
      ${[['clipboard', 'In writing first', 'You read a short agreement and an invoice before you pay anything.'], ['key', 'It’s yours', 'Your web address, your pictures and your words belong to you, even if you leave.'], ['repeat', 'No surprise bills', 'One price for the year. Nothing renews by itself.'], ['chat', 'You reach a person', html`On WhatsApp${company.whatsappDisplay ? ` at ${company.whatsappDisplay}` : ''} or by email, usually within one business day.`]].map(([ic, h, t]) => html`<li class="card">${icon(ic, { badge: false, size: 24 })}<h3>${h}</h3><p>${t}</p></li>`)}
    </ul>
    <h3 class="work-t">Built by us, open right now</h3>
    <div class="grid g2">${sites.map(w => html`<article class="case"><div class="case-body"><h3>${w.name}</h3><p class="muted">${w.slug === 'flocker' ? 'Tattoo artist. His work on show, and bookings in three steps.' : 'Mobile car detailing in Toronto. Prices up front, and online booking.'}</p><a class="btn btn-outline" href="${w.url}" target="_blank" rel="noopener">Visit live site<span class="sr-only"> of ${w.name}</span></a></div><div class="case-shot"><img src="${w.shots.desktop}" alt="The ${w.name} website" width="1440" height="900" loading="lazy" decoding="async"></div></article>`)}</div>
  </div>
</section>

<section class="band soft ny-faq" aria-labelledby="faq-h">
  <div class="wrap faq-grid"><h2 id="faq-h">Good to know</h2>
  <div class="faq">${faqs.map(([q, a]) => html`<details><summary>${q}</summary><p>${a}</p></details>`)}</div></div>
</section>

<section class="band dark ny-book" id="book" aria-labelledby="book-h">
  <canvas class="lights" aria-hidden="true"></canvas>
  <div class="wrap book-grid">
    <div class="stack"><h2 id="book-h">The lamp is off. The shop is still open.</h2>
    <p class="lead">Tell us about yours. You don’t pay anything now. We answer on WhatsApp or by email, usually within one business day.</p>
    ${wa ? html`<div class="btns"><a class="btn btn-ghost-white" href="${wa}" data-ev="whatsapp_click">${waIcon(18)}${company.whatsappDisplay ? `WhatsApp ${company.whatsappDisplay}` : 'Ask us on WhatsApp'}</a></div>` : ''}</div>
    ${bookForm(now, isPartner ? {} : values, isPartner ? null : errors)}
  </div>
</section>

<section class="band ny-partner" id="work-together" aria-labelledby="part-h">
  <div class="wrap partner-grid">
    <div class="stack"><h2 id="part-h">Have an idea? Work with us</h2>
    <p class="lead">We’re open to partnerships of every kind: delivery riders, photographers, printers, market associations, payment companies, radio. If it helps businesses, we want to hear it.</p></div>
    ${partnerForm(isPartner ? values : {}, isPartner ? errors : null)}
  </div>
</section>
</div>`;
  return page({
    title: season ? `Your website ready in ${P.openDays} days, ${P.percent}% off | Maple Journey` : `Your website ready in ${P.openDays} days | Maple Journey`,
    description: `A website, quality pictures and marketing for your business, in one package for one full year.${season ? ` ${P.percent}% off until ${NY.day(P.lastDay, { month: 'long', day: 'numeric' })}.` : ''} From ${NY.money('ghs', NY.priceOf(od, 'ghs', now))} or ${NY.money('cad', NY.priceOf(od, 'cad', now))}.`,
    path: P.path, cta: false, noindex: !P.live, ogImage: I + 'share.jpg',
    head: html`<link rel="preload" href="/fonts/montserrat-latin-700-normal.woff2" as="font" type="font/woff2" crossorigin><link rel="stylesheet" href="${asset('css/designs.css')}"><link rel="stylesheet" href="${asset('css/newyear.css')}"><script src="${asset('js/designs.js')}" defer></script><script src="${asset('js/newyear.js')}" defer></script>`,
    body
  });
}
module.exports = { newYearPage };

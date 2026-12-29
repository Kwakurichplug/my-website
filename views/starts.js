'use strict';
// The page for the 100 young people of 2027 (/100). Facts and names come from content/starts.js.
const S = require('../content/starts');
const { html, raw } = require('../lib/html');
const { asset } = require('../lib/assets');
const { page } = require('./layout');
const { parent, company } = require('../content/site');
const { EACH, KEEP } = require('../lib/store-starts');

const I = '/img/starts/';
const tickSvg = raw('<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4.6 12.9l5 5L19.6 6.2" fill="none" stroke="currentColor" stroke-width="4.4"/></svg>');
const chips = (name, list, type = 'radio', on = '') => html`<div class="choice-grid">${list.map(([v, t], i) => html`<label class="choice"><input type="${type}" name="${name}" id="st-${name}-${i}" value="${v}" ${v === on ? raw('checked') : ''}><span>${t}</span></label>`)}</div>`;
const field = (k, label, input, hint = '') => html`<div class="field" data-f="${k}"><label for="st-${k}">${label}</label>${hint ? html`<p class="hint" id="st-${k}-h">${hint}</p>` : ''}${input}</div>`;
const hidden = (kind, src) => html`<input type="hidden" name="starts_form" value="${kind}"><input type="hidden" name="form_started" value="${Date.now()}"><input type="hidden" name="utm_source" value="${src}">
  <div class="hp" aria-hidden="true"><label>Leave this empty<input type="text" name="website_url" tabindex="-1" autocomplete="off"></label></div>`;
const noJs = html`<noscript><p class="notice bad">This form needs JavaScript. Please open the page in your phone’s own browser.</p></noscript>`;
const YOUTH = `Young people in ${S.COUNTRY}, aged ${S.AGES}`;
// The one thing we ask instead of an ID or a birthday: they say it themselves.
const fits = html`<div class="field" data-f="fits"><label class="check"><input type="checkbox" id="st-fits" name="fits" value="yes"><span>I’m ${S.AGES} and I live in ${S.COUNTRY}.</span></label></div>`;

// "Tell me when it opens": a first name and one email.
const listForm = src => html`<form class="form st-form" id="st-form" method="post" action="/api/starts" novalidate>${hidden('list', src)}${noJs}
  ${field('name', 'First name', html`<input type="text" id="st-name" name="name" autocomplete="given-name" maxlength="60">`)}
  ${field('email', 'Your email', html`<input type="email" id="st-email" name="email" autocomplete="email" inputmode="email" maxlength="200">`)}
  ${fits}
  <p class="form-status" role="status"></p>
  <button type="submit" class="btn st-go">Tell me when</button>
  <p class="st-small">We use this only to tell you when it opens. The list deletes itself ${KEEP.told} days later, and every email has a link to take you off. <a href="/privacy">Privacy</a></p>
</form>`;

// The page to tag. Nobody has to, and it changes nothing about the answer.
const handle = () => { try { const u = new URL(company.socials.instagram), h = u.pathname.replace(/^\/|\/$/g, ''); return /^[\w.]{2,30}$/.test(h) ? { at: '@' + h, url: u.href } : null; } catch { return null; } };
// Real pictures: they are made small on the phone and sent after the application itself is saved.
const picker = (n, id = 'st-pics') => html`<div class="st-pick" id="${id}" data-left="${n}"><ul class="st-thumbs" aria-label="Your pictures"></ul><label class="btn btn-outline st-add"><input type="file" accept="image/*" multiple><span>Add pictures</span></label><p class="hint st-pickmsg" role="status"></p></div>`;
// The application. It asks only what's needed to choose: no birthday, no ID, no picture of their face, no school.
const applyForm = (src, looks, like) => html`<form class="form st-form" id="st-form" method="post" action="/api/starts" novalidate data-steps="3">${hidden('apply', src)}${noJs}
  <div class="st-bar" aria-hidden="true"><i class="on"></i><i></i><i></i></div>
  <p class="st-where" id="st-where" tabindex="-1">Step 1 of 3: you</p>
  <div class="st-step" data-step="1">
    ${field('name', 'Your name', html`<input type="text" id="st-name" name="name" autocomplete="name" maxlength="80">`)}
    ${field('place', `Your town in ${S.COUNTRY}`, html`<input type="text" id="st-place" name="place" maxlength="90">`)}
    ${fits}
  </div>
  <div class="st-step" data-step="2" hidden>
    <fieldset class="field" data-f="talent"><legend>What do you do?</legend><p class="hint">Tap all that fit, or type your own. You don’t have to leave your job.</p>${chips('talent', S.TALENTS.map(t => [t, t]), 'checkbox')}<label class="sr-only" for="st-work">Something else: type your kind of work</label><input type="text" id="st-work" name="work" maxlength="60" placeholder="Something else? Type it here"><p class="hint">It has to be legal. No tobacco, alcohol or betting.</p></fieldset>
    ${field('idea', 'What do you want to start?', html`<textarea id="st-idea" name="idea" rows="4" maxlength="700" aria-describedby="st-idea-h"></textarea>`, 'Two or three lines is plenty. Your own words.')}
    <fieldset class="field" data-f="sofar"><legend>How far are you?</legend>${chips('sofar', S.SO_FAR)}</fieldset>
    <fieldset class="field" data-f="photos"><legend>Be real. Show us your work <span class="muted">(optional)</span></legend><p class="hint">Up to ${EACH} pictures of what you make or do. Your own work, not something you found. If someone else is in the picture, ask them first.</p>${picker(EACH)}<p class="hint">Only our directors see them. We never show them in public unless you say yes.</p></fieldset>
    <fieldset class="field" data-f="link"><legend>Your posts <span class="muted">(optional)</span></legend><p class="hint" id="st-link-h">Links to posts of your work, from any page you use.${handle() ? html` You can tag us too: <a href="${handle().url}" target="_blank" rel="noopener">${handle().at}</a>. It doesn’t change your chances.` : ''}</p>${Array.from({ length: S.POSTS }, (_, i) => html`<label class="sr-only" for="st-link${i || ''}">Link ${i + 1}</label><input type="url" id="st-link${i || ''}" name="link" inputmode="url" placeholder="https://" aria-describedby="st-link-h" maxlength="400" ${i ? 'hidden' : ''}>`)}</fieldset>
    ${looks.length ? html`<fieldset class="field" data-f="likes"><legend>Which website do you like? <span class="muted">(optional)</span></legend><p class="hint">Under “Can I study your websites?” on this page. It just tells us your taste.</p>${chips('likes', [...looks.map(l => [l.id, l.name]), ['none', 'None of them']], 'radio', like)}</fieldset>` : ''}
  </div>
  <div class="st-step" data-step="3" hidden>
    ${field('email', 'Your email', html`<input type="email" id="st-email" name="email" autocomplete="email" inputmode="email" maxlength="200" aria-describedby="st-email-h">`, 'Your answer comes here.')}
    ${field('phone', html`WhatsApp <span class="muted">(optional)</span>`, html`<input type="tel" id="st-phone" name="phone" autocomplete="tel" inputmode="tel" maxlength="30">`)}
    <div class="field" data-f="terms"><label class="check"><input type="checkbox" id="st-terms" name="terms" value="yes"><span>I’ve read the <a href="${S.PATH}/terms" target="_blank" rel="noopener">terms</a>. Applying doesn’t give me a place.</span></label></div>
    <p class="st-small">We use what you send only to choose and to help you. We delete it ${KEEP.no} days after a “not this time”. Every email has a link to delete it sooner. <a href="/privacy">Privacy</a></p>
  </div>
  <p class="form-status" role="status"></p>
  <div class="btns st-nav"><button type="button" class="btn btn-outline" id="st-back" hidden>Back</button><button type="submit" class="btn st-go" id="st-go">Next</button></div>
</form>`;

// A small country label, drawn here. Never a layout or a pattern.
const flag = raw('<svg class="st-flag" viewBox="0 0 30 20" aria-hidden="true"><path fill="#CE1126" d="M0 0h30v6.7H0z"/><path fill="#FCD116" d="M0 6.7h30v6.6H0z"/><path fill="#006B3F" d="M0 13.3h30V20H0z"/><path d="M15 6.7l.8 2.4h2.5l-2 1.5.7 2.4-2-1.5-2 1.5.7-2.4-2-1.5h2.5z"/></svg>');

function startsPage({ stage = S.stage(), src = '', preview = false, like = '' } = {}) {
  const f = S.facts(), open = stage === 'open', closed = stage === 'closed', to = closed ? '#more' : '#in';
  const go = open ? 'Apply now' : closed ? 'See how it works' : 'Tell me when';
  const names = S.built(), looks = S.looks(), real = looks.filter(l => l.url);
  const gap = html`<span class="st-gap">You decide</span>`; // only a private preview of the open form can show one: the live form doesn't open while a fact is empty
  const fact = v => v || (preview && open ? gap : '');
  const known = !open ? [] : [['Who can apply', YOUTH], ['Free website', 'For the first year'], ['What we take', 'A share of the profit. Full terms in writing before you sign'], ['Website after year one', f.after], ['Anything else', f.cost], ['Opens', f.opens], ['Closes', f.closes], ['Answers by', f.answers]].map(([k, v]) => [k, fact(v)]).filter(x => x[1]);
  const p = (...x) => x.map(t => html`<p>${t}</p>`);
  // Longer answers, closed until someone taps. What nobody may miss stands open above: Ghana, the ages, the free year, our share and that not everyone is approved.
  const faqs = [
    ['Who can apply?', p(`${YOUTH}. We count your age on the day you apply.`)],
    ['What kind of work?', p('Any kind, as long as it’s legal. No tobacco, alcohol or betting. You don’t have to leave your job.')],
    ['What’s your share?', p('A share of the profit, once your business is earning. Profit is what’s left after you pay the costs, like materials, rent and wages.', 'You get the full terms in writing before anyone signs: how much, for how long and how we count it. If you don’t like them, don’t sign.')],
    ['Is the website really free?', p(html`Yes, for the first year. ${f.after ? html`After that: ${f.after}.` : open ? html`After that: ${gap}.` : 'What it costs after that is shown here in full before anyone applies.'} Extras cost money, and you see the price before you say yes.`)],
    ['How does it go?', html`<ol class="st-steps">${[['Tell us', 'what you do and what you want to start.'], ['We read it.', 'A person reads every one.'], ['You get an answer:', 'yes, or not this time. In writing.'], ['We both sign.', 'The contract comes first. Show it to someone you trust.'], ['You start.', 'We get to work, together.']].map(([h, t]) => html`<li><b>${h}</b> ${t}</li>`)}</ol>`],
    ['What don’t you promise?', p('We don’t promise sales, profit, a job or a visa. Applying doesn’t give you a place.', 'Nobody can buy a yes. If anyone offers you a place for money, it isn’t us. Your name and your face are yours, and we ask before we show them.')],
    ...(looks.length ? [['Can I study your websites?', html`<p>Open one. Scroll it. What would yours do?</p><ul class="st-looks" tabindex="0" aria-label="Websites to look at">${looks.map(l => html`<li><a href="${l.url || `/new-year/designs/${l.id}?for=100`}" ${l.url ? raw('target="_blank" rel="noopener"') : ''}><img src="${I}look-${l.id}.webp" alt="" width="485" height="647" loading="lazy" decoding="async"><b>${l.name}</b><span>${l.url ? 'Real website' : 'Sample'}. ${l.see}</span></a></li>`)}</ul><p class="st-small">We designed all of these. Samples show made-up businesses and prices.${real.map(l => ` ${l.name} is real, and not part of ${S.NAME}.`)}</p>`, 'look']] : []),
    ['Who’s behind it?', p(html`${parent.name}. Our tech company, Maple Journey Technologies, builds websites, apps, payments and marketing for businesses. <a href="/about">More about us.</a>`)]
  ];
  const say = html`<div class="st-say"><p class="st-for">${flag}For ${S.COUNTRY}, ages ${S.AGES}</p>
    <h1>Your idea won’t start itself.</h1>
    <p class="lead">Money, a website and training for ${S.PLACES} talented young people. <b>Maple Journey takes a share of the profit.</b></p>
    <a class="btn st-go" href="${to}" data-ev="starts_top">${go}</a>
    <p class="st-note">${open || closed ? '' : 'Not open yet. '}Not everyone is approved. <a href="#deal">See the deal</a></p></div>`;
  const body = html`<div class="st">
<section class="st-top"><div class="st-face"><img src="${I}hero.webp" alt="A young man in a cream shirt smiles." width="1040" height="1560" fetchpriority="high"><img class="st-mark" src="${I}mark.svg" alt="${S.NAME} ${S.YEAR}" width="332" height="200"></div><div class="wrap">${say}</div></section>

<section class="st-part st-any" aria-labelledby="any-h"><div class="wrap"><h2 id="any-h">Bring anything. Keep doing what you do.</h2></div>
  <ul class="st-strip" tabindex="0" aria-label="Kinds of work">${S.WORK.map(([img, t]) => html`<li><img src="${I}p-${img}.webp" alt="" width="480" height="600" loading="lazy" decoding="async"><b>${t}</b></li>`)}</ul>
  <div class="wrap"><p class="st-small">The people in our pictures aren’t part of the ${S.PLACES}.</p></div>
</section>

<section class="st-part st-deal" id="deal" aria-labelledby="deal-h"><div class="wrap st-two">
  <div><h2 id="deal-h">All in one. Here’s the deal.</h2>
  <ul class="st-get">${S.PACK.map(([h, t]) => html`<li><i>${tickSvg}</i><div><b>${h}</b><span>${t}</span></div></li>`)}</ul></div>
  <div class="st-take"><h3>We take a share of the profit, once you earn.</h3><p>It isn’t a gift. You get the full terms in writing before anyone signs.</p></div>
</div></section>

<section class="st-part st-hungry" id="in" aria-labelledby="in-h"><div class="wrap st-two">
  <div><h2 id="in-h">Be hungry for what you want.</h2>
    <p class="lead">${open ? 'Your turn. Your own words beat perfect ones.' : closed ? 'Applications for 2027 are closed. Thank you to everyone who applied.' : 'Not open yet. Leave your email, and we’ll tell you the day it opens.'}</p>${S.slang() ? html`<p class="st-slang">Bombele no dey fall from sky.<small>Big money doesn’t fall from the sky. You build it.</small></p>` : ''}
    ${known.length ? html`<dl class="st-facts">${known.map(([k, v]) => html`<div><dt>${k}</dt><dd>${v}</dd></div>`)}</dl>` : ''}</div>
  ${closed ? '' : html`<div class="st-card">${open ? applyForm(src, looks, like) : listForm(src)}
    <div id="st-done" class="st-done" hidden><i class="st-ok">${tickSvg}</i>${open ? html`<h3 tabindex="-1">We’ve got it.</h3><p>This isn’t a yes yet. A person reads it, and you hear back either way.</p><p id="st-missed" hidden></p>` : html`<h3 tabindex="-1">You’re on the list.</h3><p>You’ll hear the day it opens. It isn’t a place yet, so go and work on that idea.</p>`}${preview ? html`<p class="st-small">This is a preview, so nothing was sent.</p>` : ''}</div></div>`}
</div></section>

<section class="st-part st-more-on" id="more" aria-labelledby="built-h"><div class="wrap st-two">
  <div><h2 id="built-h">Built with us.</h2>
  <ul class="st-built">${names.map(b => html`<li><i>${tickSvg}</i>${b.name}${b.soon ? html`<em>${b.soon}</em>` : ''}</li>`)}<li class="yours"><a href="${to}">Yours next?</a></li></ul></div>
  <div class="faq">${faqs.map(([q, a, id]) => html`<details${id ? raw(` id="${id}"`) : ''}><summary>${q}</summary><div>${a}</div></details>`)}</div>
</div></section>
</div>`;
  return page({
    title: `${S.NAME} ${S.YEAR}: helping ${S.PLACES} young people in ${S.COUNTRY} start up | Maple Journey`,
    description: `Your idea won’t start itself. In ${S.YEAR} Maple Journey is helping ${S.PLACES} talented young people in ${S.COUNTRY} start up: money to start, a website, training. Maple Journey takes a share of the profit. Not everyone is approved.`,
    path: S.PATH, noindex: preview || !S.listed(), ogImage: I + 'share.jpg', cta: false, offer: false, count: false, body, foot: foot(),
    head: html`<link rel="preload" href="/fonts/asap-condensed-latin-900-normal.woff2" as="font" type="font/woff2" crossorigin><link rel="stylesheet" href="${asset('css/starts.css')}"><script src="${asset('js/starts.js')}" defer></script>`
  });
}
// A short foot for this page: the long one is a phone screen and a half.
const foot = () => html`<footer class="st-foot"><div class="wrap"><nav aria-label="More"><a href="/">Home</a><a href="/about">About</a><a href="/contact">Contact</a><a href="/privacy">Privacy</a><a href="/terms">Terms</a></nav><p>© ${S.YEAR} ${parent.name}. All rights reserved.</p></div></footer>`;

// ---------- the terms ----------
// Every fact still to be decided shows as a gap on a private copy. The live form can't open while one is empty.
function termsPage({ preview = false } = {}) {
  const f = S.facts(), K = require('../lib/store-starts').KEEP, v = x => x || html`<span class="st-gap">You decide</span>`, mail = company.email;
  const T = [
    ['Who can apply', html`<p>Talented young people who live in ${S.COUNTRY}, aged ${S.AGES}, with a skill or a business idea. We count your age on the day you apply.</p><p>Any kind of work is welcome, as long as it’s legal. We can’t help with tobacco, alcohol or betting. You don’t have to leave your job.</p>`],
    ['What we put in', html`<p>For each of the ${S.PLACES}:</p><ul><li>Money to start. The amount is in your contract.</li><li>A website. We build it with you, and it’s free for the first year. After that: ${v(f.after)}.</li><li>Training and advice.</li><li>Help to get your store.</li><li>A lower price than our normal one on anything extra. You see the price before you say yes, and you don’t have to buy anything.</li></ul><p>Anything else you pay: ${v(f.cost)}.</p>`],
    ['What we take', html`<p><b>A share of the profit, once your business is earning.</b> How much, for how long and how we count it is in the full terms. You get them in writing before anyone signs.</p><p>Profit is what’s left from your sales after you pay the costs.</p>`],
    ['A contract comes first', html`<p>We both sign a contract before anything starts. Read it, ask questions, and show it to someone you trust. Applying doesn’t bind you to it.</p>`],
    [`${S.PLACES} places, and not everyone is approved`, html`<p>There are ${S.PLACES} places. Applying doesn’t give you one. You have a place only when we tell you yes in writing.</p>`],
    ['How people are chosen', html`<p>We read every application. We look at your talent, how ready you are to work, and whether we’re the right people to help you. We may ask to see your work or talk with you. Pictures, posts and tagging us are your choice. They help us see your work, but nobody is turned down for leaving them out.</p><p>Nobody can buy a yes.</p>`],
    ['What we don’t promise', html`<p>We don’t promise sales, profit, a job or a visa. Our help can stop if what you told us isn’t true, if the business breaks the law, or if you stop answering us.</p>`],
    ['Your details', html`<p>We use what you send only to choose and to help you. We don’t sell it, and we don’t use it for adverts. We ask you before we show your name, your pictures or your logo in public.</p><p>Only our directors see your pictures and links. Send pictures of your own work, and ask anyone who’s in them first.</p><p>We delete an application ${K.no} days after a “not this time”. Every email we send has a link to delete what we have about you.${mail ? html` You can also write to <a href="mailto:${mail}">${mail}</a>.` : ''}</p>`],
    ['Your idea stays yours', html`<p>Sending it to us doesn’t give it to us.</p>`],
    ['Dates', html`<p>Opens: ${v(f.opens)}. Closes: ${v(f.closes)}. Answers by: ${v(f.answers)}.</p>`]
  ];
  return page({ title: `${S.NAME} ${S.YEAR}: terms for applying | Maple Journey`, description: `The terms for applying to ${S.NAME} ${S.YEAR}: who can apply, how people are chosen, what we don’t promise and what happens to your details.`, path: S.PATH + '/terms', noindex: preview || !S.listed(), cta: false, offer: false, count: false, foot: foot(),
    head: html`<link rel="stylesheet" href="${asset('css/starts.css')}">`,
    body: html`<div class="st st-doc"><section class="band"><div class="wrap prose"><h1>Terms for applying</h1><p class="muted">${S.NAME} ${S.YEAR}. ${parent.name}.</p>${preview ? html`<p class="notice">Draft. The yellow marks are still to be decided.</p>` : ''}<ol class="st-terms">${T.map(([h, b]) => html`<li><h2>${h}</h2>${b}</li>`)}</ol><p><a href="${S.PATH}">Back to the page</a></p></div></section></div>` });
}

// ---------- the private page behind the link in every email ----------
const shell = (title, inner) => page({ title: `${title} | ${S.NAME}`, description: 'Your private page.', path: S.PATH + '/me', noindex: true, bare: true, count: false, foot: foot(), head: html`<link rel="stylesheet" href="${asset('css/starts.css')}"><script src="${asset('js/starts.js')}" defer></script>`, body: html`<div class="st st-doc"><section class="band soft"><div class="wrap"><div class="card st-card st-me">${inner}</div></div></section></div>` });
function mePage(r, { done = '', photos = [], add = false } = {}) {
  const act = (a, label, cls) => html`<form method="post" action="${S.PATH}/me"><input type="hidden" name="act" value="${a}"><button class="btn ${cls}">${label}</button></form>`;
  if (done === 'removed') return shell('Deleted', html`<h1>Deleted.</h1><p>We’ve deleted it, and we won’t write to this address about it again.</p>`);
  if (!r) return shell('Nothing here', html`<h1>There’s nothing here.</h1><p>This link has run out, or what it opened has been deleted.${company.email ? html` Something wrong? Write to <a href="mailto:${company.email}">${company.email}</a>.` : ''}</p><p><a href="${S.PATH}">See the page</a></p>`);
  const apply = r.kind === 'apply';
  const what = apply ? html`<dl class="st-facts"><div><dt>Name</dt><dd>${r.name}</dd></div><div><dt>From</dt><dd>${r.place}</dd></div><div><dt>Good at</dt><dd>${r.talents.join(', ')}</dd></div><div><dt>Wants to start</dt><dd class="st-own">${r.idea}</dd></div>${r.links.length ? html`<div><dt>Posts</dt><dd class="st-own">${r.links.join('\n')}</dd></div>` : ''}</dl>${photos.length ? html`<ul class="st-thumbs" aria-label="Your pictures">${photos.map((p, i) => html`<li><img src="${S.PATH}/me/photo/${p}" alt="Your picture ${i + 1}" loading="lazy"><form method="post" action="${S.PATH}/me"><input type="hidden" name="act" value="unphoto"><input type="hidden" name="photo" value="${p}"><button aria-label="Remove picture ${i + 1}">×</button></form></li>`)}</ul>` : ''}${add && photos.length < EACH ? html`<div class="st-more" id="st-more"><p><b>Add real pictures of your work.</b> Up to ${EACH} in all. Only our directors see them.</p>${picker(EACH - photos.length)}<button type="button" class="btn st-go" id="st-send" hidden>Send them</button></div>` : ''}` : '';
  const status = !apply ? 'You’re on the list. We use your email once, to tell you when applications open.'
    : r.sent.yes ? 'You have a place.' : r.sent.no ? 'We’ve sent you our answer.' : 'We have it, and a person will read it. It isn’t a yes yet.'; // a decision shows here only after its email went out
  return shell(apply ? 'Your application' : 'The list', html`<h1>${apply ? 'Your application.' : 'You’re on the list.'}</h1><p>${status}</p>${what}${act('remove', apply ? 'Delete it' : 'Take me off the list', 'btn-outline')}<p class="st-small">Deleting is for good. We can’t bring it back.</p>`);
}
module.exports = { startsPage, termsPage, mePage };

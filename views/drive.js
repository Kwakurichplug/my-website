'use strict';
// The hiring page for delivery drivers (/drive). Words here, terms of the job from content/drive.js.
const D = require('../content/drive');
const { html, raw } = require('../lib/html');
const { asset } = require('../lib/assets');
const { page } = require('./layout');
const { company } = require('../content/site');

const I = '/img/drive/';
// Only a private preview shows a gap; the live page doesn't open while one is empty.
const gap = (v, words) => v || html`<span class="dr-gap">${words || 'To be confirmed'}</span>`;
const need = (t, p) => html`<li><h3>${t}</h3><p>${p}</p></li>`;
const pick = (name, list, type = 'radio') => html`<div class="choice-grid">${list.map((o, i) => { const [v, t] = Array.isArray(o) ? o : [o, o]; return html`<label class="choice"><input type="${type}" name="${name}" id="dr-${name}-${i}" value="${v}"><span>${t}</span></label>`; })}</div>`;
const ask = ([k, q, opts]) => html`<fieldset class="field" data-f="${k}"><legend>${q}</legend>${pick(k, opts)}</fieldset>`;

function drivePage({ open = true, src = '', preview = false, facts = D.facts() } = {}) {
  const who = gap(facts.company, 'The hiring company’s legal name');
  const mailto = facts.contact ? html`<a href="mailto:${facts.contact}">${facts.contact}</a>` : gap('', 'the hiring team’s address');
  const body = html`<div class="dr">
<section class="dr-top"><div class="wrap">
  <div class="dr-pic"><div class="dr-cab" role="img" aria-label="Two men in a car at sunset, with the city going by outside the window"><div class="dr-win"><i class="far"></i><i class="mid"></i><i class="near"></i></div><img src="${I}car-1440.webp" srcset="${I}car-960.webp 960w, ${I}car-1440.webp 1440w" sizes="(min-width:900px) 620px, 116vw" alt="" width="1440" height="1280" fetchpriority="high"></div><button type="button" class="dr-pause" id="dr-pause" hidden>Pause</button></div>
  <div class="dr-say">
    <h1>Delivery drivers wanted in Toronto and the GTA</h1>
    <p class="lead">Several openings for drivers with more than a year of delivery experience. You bring a car, you’re good with customers, and you check ID at every door.</p>
    ${open ? html`<div class="btns"><a class="btn btn-primary btn-lg" href="#apply">Apply now</a><a class="btn btn-outline btn-lg" href="#need">What you need</a></div>` : html`<p class="notice dr-shut">Applications are closed right now. Please come back another day.</p>`}
  </div>
</div></section>

<section class="dr-facts" aria-label="The job in short"><div class="wrap"><dl>
  <div><dt>Pay</dt><dd>${gap(facts.pay)}</dd></div>
  <div><dt>Shifts</dt><dd>${gap(facts.shifts)}</dd></div>
  <div><dt>Experience</dt><dd>More than a year</dd></div>
  <div><dt>You deliver</dt><dd>Vapes and tobacco, to adults</dd></div>
</dl></div></section>

<section class="band" id="need" aria-labelledby="need-h"><div class="wrap">
  <h2 id="need-h">What you need</h2>
  <ul class="dr-need">
    ${need('More than a year of delivery driving', 'For any app, store or courier, in any country. You show it on a call before anyone is hired.')}
    ${need('Good with customers', 'You’re polite, you explain a delay, and you stay calm when someone is upset.')}
    ${need('A licence to drive alone', 'In Ontario, that’s a G2 or a G. You show it in person, never on this page.')}
    ${need('A car and a phone you can use', 'The phone runs the driver app. Ask the car’s insurer if it’s covered for deliveries.')}
    ${need('Comfortable asking for ID', 'At every door, and saying no when it isn’t right.')}
    ${need('18 or older', 'And legally entitled to work in Canada.')}
  </ul>
</div></section>

<section class="band soft" id="job" aria-labelledby="job-h"><div class="wrap dr-two">
  <div><h2 id="job-h">One delivery, start to finish</h2>
  <ol class="dr-steps">
    <li><h3>Pick up</h3><p>Collect the sealed bag from the store.</p></li>
    <li><h3>Drive</h3><p>The driver app gives you the order and the address.</p></li>
    <li><h3>Check ID</h3><p>Government ID with a photo and a birth date, every time.</p></li>
    <li><h3>Hand it over</h3><p>Or bring it back to the store, if anything isn’t right.</p></li>
  </ol></div>
  <div class="dr-door"><h2>At the door</h2>
  <p>The bags hold vaping and tobacco products for adults. You never leave one at a door.</p>
  <table><thead><tr><th scope="col">What you see</th><th scope="col">What you do</th></tr></thead><tbody>
    <tr><td>Government ID, the photo matches, and they’re 19 or older</td><td class="yes">Hand it over</td></tr>
    <tr><td>No ID, ID that looks fake, or “just leave it on the step”</td><td>Back to the store</td></tr>
    <tr><td>Under 19, even by a day</td><td>Back to the store</td></tr>
  </tbody></table></div>
</div></section>

<section class="band" id="next" aria-labelledby="next-h"><div class="wrap dr-two">
  <div><h2 id="next-h">After you apply</h2>
  <ol class="dr-steps">
    <li><h3>You get an email right away</h3><p>It confirms your application and brings a short guide.</p></li>
    <li><h3>A person reads it</h3><p>If it fits, the hiring team asks you for a call.</p></li>
    <li><h3>You show your experience on the call</h3><p>Any one proof is enough: your driver app, so you can read out your start date and number of deliveries, a work letter or pay slip, or a past manager to call.</p></li>
    <li><h3>If the team picks you, you meet</h3><p>Bring your proof, your licence, your insurance, and a paper that shows you may work in Canada. The job is yours once they’ve seen them.</p></li>
    <li><h3>You start</h3><p>You practise the ID check together, then get your login for the driver app and your first shift.</p></li>
  </ol>
  <p class="dr-small">There are several openings, but not everyone who applies gets a call or a job.</p>
  <p class="dr-small">If a disability makes the form, the call or the meeting harder, write to ${mailto} and the team will arrange it another way.</p>
  <p class="dr-guide"><a href="${D.GUIDE}" target="_blank" rel="noopener">Read the guide: after you apply (PDF)</a></p></div>
  <aside class="dr-who" aria-labelledby="who-h"><h2 id="who-h">Who hires you</h2>
    <p><b>${who}</b> is the employer. Its team reads the applications, makes the calls, hires you and pays you.</p>
    <p>A person decides who gets a call and who is hired. Everyone who fits the job is welcome to apply.</p>
    <p>Applying is free. Nobody should ever ask you to pay for this job, or for a password or a card number.</p>
    <p>Maple Journey Technologies runs this page for ${who}. Emails about your application come only from ${facts.contact ? html`an address that ends in <b>@${facts.contact.split('@')[1]}</b>` : gap('', 'its own address')}.</p>
  </aside>
</div></section>

<section class="band soft" id="apply" aria-labelledby="apply-h"><div class="wrap dr-apply">
  <div class="dr-lead"><h2 id="apply-h">Apply</h2>${open ? html`<p class="lead">Three short steps from your phone. You don’t need a résumé.</p>` : ''}</div>
  ${open ? html`<form class="dr-form" id="dr-form" action="/api/drive" method="post" novalidate data-started="${Date.now()}" data-src="${src}" ${preview ? raw('data-preview') : ''}>
    <noscript><p class="notice bad">This form needs JavaScript. Please open the page in your phone’s own browser, or write to ${mailto}.</p></noscript>
    <div id="dr-steps">
      <div class="progress" aria-hidden="true"><span class="on"></span><span></span><span></span></div>
      <p class="dr-small" id="dr-where" tabindex="-1">Step 1 of 3: about you</p>
      <div class="hp" aria-hidden="true"><label>Leave this empty<input type="text" name="dr_leave" tabindex="-1" autocomplete="off"></label></div>
      <div class="dr-step" data-step="1">
        <div class="field" data-f="name"><label for="dr-name">Your name</label><input type="text" id="dr-name" autocomplete="name" maxlength="80"></div>
        <div class="field" data-f="phone"><label for="dr-phone">Phone number</label><input type="tel" id="dr-phone" autocomplete="tel" inputmode="tel" maxlength="30"></div>
        <div class="field" data-f="email"><label for="dr-email">Email</label><p class="hint" id="dr-email-h">Your confirmation and the guide go here. If you’re hired, so does your driver app login.</p><input type="email" id="dr-email" aria-describedby="dr-email-h" autocomplete="email" inputmode="email" maxlength="200"></div>
        <fieldset class="field" data-f="area"><legend>Where would you start from?</legend>${pick('area', D.AREAS)}</fieldset>
      </div>
      <div class="dr-step" data-step="2" hidden>
        <fieldset class="field" data-f="exp" aria-describedby="dr-exp-h"><legend>How long have you done delivery driving?</legend><p class="hint" id="dr-exp-h">Add it all up. Any app, store or courier counts, in any country.</p>${pick('exp', D.EXP)}</fieldset>
        <fieldset class="field" data-f="services" aria-describedby="dr-services-h" hidden><legend>Who did you drive for?</legend><p class="hint" id="dr-services-h">Tap all that apply.</p>${pick('services', D.SERVICES, 'checkbox')}</fieldset>
        ${D.ASK.map(ask)}
      </div>
      <div class="dr-step" data-step="3" hidden>
        <fieldset class="field" data-f="times" aria-describedby="dr-times-h"><legend>When can you drive?</legend><p class="hint" id="dr-times-h">Tap the times that work for you. You don’t need to say why others don’t.</p>
          <div class="dr-grid"><span></span>${D.PARTS.map(p => html`<span aria-hidden="true">${p}</span>`)}${D.DAYS.map(([d, full]) => html`<span class="d" aria-hidden="true">${d}</span>${D.PARTS.map(p => html`<label><input type="checkbox" name="times" id="dr-t-${d}-${p}" value="${d} ${p}"><span><i class="sr-only">${full} ${p.toLowerCase()}</i></span></label>`)}`)}</div></fieldset>
        <div class="field" data-f="note"><label for="dr-more">Anything the team should know? <span class="muted">(optional)</span></label><p class="hint" id="dr-more-h">Only about the job. Please leave out health and family matters.</p><textarea id="dr-more" aria-describedby="dr-more-h" maxlength="600" rows="3"></textarea></div>
        <div class="field" data-f="consent"><label class="check"><input type="checkbox" id="dr-consent"><span>${who} may use these details to read my application, contact me and decide about hiring me. Its managers get them by email too. If I’m not hired, the team deletes them ${facts.keep ? `${facts.keep} month${facts.keep === 1 ? '' : 's'}` : gap('', 'how long?')} after the last step, or sooner if I ask. This site passes them on and keeps no copy.</span></label></div>
      </div>
      <div role="status"><p class="notice" id="dr-note" hidden></p></div>
      <div class="btns dr-nav"><button type="button" class="btn btn-outline" id="dr-back" hidden>Back</button><button type="submit" class="btn btn-primary" id="dr-go">Next</button></div>
    </div>
    <div id="dr-done" class="dr-done" hidden><h2 id="dr-thanks" tabindex="-1">Your application is in</h2><p>Check your email for the confirmation and the guide. If it isn’t there in a few minutes, look in your spam folder.</p><p>If your application fits, the hiring team asks you for a call. Have your proof ready: your driver app, a work letter or pay slip, or a past manager to call.</p><a class="btn btn-outline" href="${D.GUIDE}" target="_blank" rel="noopener">Read the guide (PDF)</a>${preview ? html`<p class="dr-small">This is a preview, so nothing was sent.</p>` : ''}</div>
  </form>` : html`<div class="dr-form"><h3>Applications are closed right now</h3><p style="margin-top:8px">The team isn’t taking new drivers this minute. Please come back another day.</p></div>`}
</div></section>
</div>`;
  return page({ title: 'Delivery drivers wanted in Toronto and the GTA', description: 'Several openings for delivery drivers with more than a year of experience. Your own car, ID checks at every door. Apply from your phone in three short steps.', path: D.PATH, body, bare: true, cta: false, noindex: preview || !D.live(),
    head: html`<link rel="stylesheet" href="${asset('css/drive.css')}"><script src="${asset('js/drive.js')}" defer></script>` });
}
module.exports = { drivePage };

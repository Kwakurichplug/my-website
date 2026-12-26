'use strict';
const SOC = require('../lib/social');
const { html } = require('../lib/html');
const { page, waLink } = require('./layout');
const { bg, ink } = require('../lib/bg'), { asset } = require('../lib/assets');
const PROMO = require('../content/promos');
const { company, services } = require('../content/site');

const NEEDS = ['Website', 'Web app / custom software', 'Mobile app', 'E-commerce store', 'Payments / fintech', 'Telegram or WhatsApp bot', 'AI / automation', 'UI/UX design', 'Branding / logo', 'SEO', 'Social media', 'Paid ads (PPC)', 'Hosting / support', 'Dedicated developer', 'Something else'];
const SERVICE_TO_NEED = {
  'web-development': 'Website', 'custom-software-development': 'Web app / custom software', 'mobile-app-development': 'Mobile app',
  'ecommerce-development': 'E-commerce store', 'fintech-payment-integration': 'Payments / fintech', 'api-integration': 'Web app / custom software',
  'chatbots-telegram-whatsapp': 'Telegram or WhatsApp bot', 'ui-ux-design': 'UI/UX design', 'branding-logo-design': 'Branding / logo',
  'product-prototyping': 'Web app / custom software', 'ai-chatbots-assistants': 'AI / automation', 'ai-automation': 'AI / automation',
  'ai-content-product-photos': 'AI / automation', 'seo': 'SEO', 'social-media-marketing': 'Social media', 'ppc-advertising': 'Paid ads (PPC)',
  'content-video-ads': 'Social media', 'cloud-hosting-devops': 'Hosting / support', 'maintenance-support': 'Hosting / support', 'dedicated-developers': 'Dedicated developer'
};
const BUDGETS = (process.env.BUDGET_RANGES || 'Under $1,000|$1,000–5,000|$5,000–15,000|$15,000–50,000|$50,000+|Not sure yet').split('|');
const CURRENCIES = ['USD', 'CAD', 'GHS', 'GBP', 'EUR', 'NGN'];
const TIMELINES = ['As soon as possible', '1–3 months', '3–6 months', 'Flexible'];
const HEARD = ['Google', 'LinkedIn', 'Referral', 'Social media', 'Other'];
const ROLES = ['Development', 'Design', 'Marketing & SEO', 'Sales & partnerships', 'Something else'];
const COUNTRIES = ['Canada', 'Ghana', 'United States', 'United Kingdom', 'Nigeria', 'Kenya', 'South Africa', 'Côte d\'Ivoire', 'Togo', 'Germany', 'France', 'Netherlands', 'Ireland', 'United Arab Emirates', 'India', 'Australia', 'Other'];

const errFor = (errors, k) => errors && errors[k] ? html`<p class="error-msg" id="${k}-err">${errors[k]}</p>` : '';
const fcls = (errors, k) => 'field' + (errors && errors[k] ? ' err' : '');
const desc = (errors, k) => errors && errors[k] ? `${k}-err` : null;

function hidden(v) {
  // Keep the original start time when a form is re-shown with errors, so a person who
  // fixes a mistake quickly is never mistaken for a bot by the too-fast check.
  const started = /^\d{13}$/.test(String(v.form_started || '')) ? v.form_started : Date.now();
  return html`<input type="hidden" name="form_started" value="${started}">
<div class="hp" aria-hidden="true"><label>Leave this empty<input type="text" name="website_url" tabindex="-1" autocomplete="off"></label></div>
<input type="hidden" name="utm_source" value="${v.utm_source || ''}"><input type="hidden" name="utm_medium" value="${v.utm_medium || ''}"><input type="hidden" name="utm_campaign" value="${v.utm_campaign || ''}">
<input type="hidden" name="promo" value="${v.promo || ''}"><input type="hidden" name="landing_page" value="${v.landing_page || ''}"><input type="hidden" name="referrer" value="${v.referrer || ''}">`;
}

function select(name, label, opts, val, errors, required) {
  return html`<div class="${fcls(errors, name)}"><label for="${name}">${label}${required ? ' *' : ''}</label>
<select id="${name}" name="${name}" ${required ? html`required` : ''} aria-describedby="${desc(errors, name)}"><option value="">Choose…</option>${opts.map(o => html`<option ${o === val ? html`selected` : ''}>${o}</option>`)}</select>${errFor(errors, name)}</div>`;
}

function startProject({ values = {}, errors = null, query = {} } = {}) {
  const v = values;
  const isAgency = (v.type || query.type) === 'agency';
  const pre = new Set([].concat(v.needs || []));
  if (!pre.size && query.service && SERVICE_TO_NEED[query.service]) pre.add(SERVICE_TO_NEED[query.service]);
  const body = html`
<section class="band" style="padding-top:56px">
  <div class="wrap form-layout">
    <div>
      <h1>${isAgency ? 'Work with us white-label' : 'Start a project'}</h1>
      <p class="lead" style="margin:14px 0 32px">Tell us what you need. The more you share, the better our first reply.</p>
      ${errors ? html`<p class="notice bad" role="alert" style="margin-bottom:24px">Please check the highlighted fields.</p>` : ''}
      <form class="form" id="lead-form" method="post" action="/api/leads" novalidate>
        <input type="hidden" name="type" value="${isAgency ? 'AGENCY' : 'PROJECT'}">
        ${hidden(v)}
        <div class="progress" aria-hidden="true"><span class="on"></span><span></span><span></span><span></span></div>

        <div class="step" data-step="1">
          <p class="step-title">Step 1 of 4</p>
          <fieldset class="${fcls(errors, 'needs')}"><legend style="font-size:18px;font-family:var(--head);font-weight:700">What do you need?</legend><p class="hint">Pick everything that applies.</p>
            <div class="choice-grid">${NEEDS.map((n, i) => html`<label class="choice"><input type="checkbox" name="needs" value="${n}" id="need-${i}" ${pre.has(n) ? html`checked` : ''}><span>${n}</span></label>`)}</div>${errFor(errors, 'needs')}
          </fieldset>
        </div>

        <div class="step" data-step="2">
          <p class="step-title">Step 2 of 4</p>
          ${isAgency ? html`<div class="${fcls(errors, 'agency_name')}"><label for="agency_name">Agency name *</label><input type="text" id="agency_name" name="agency_name" value="${v.agency_name || ''}" required autocomplete="organization">${errFor(errors, 'agency_name')}</div>` : ''}
          <div class="${fcls(errors, 'description')}"><label for="description">Tell us about your project *</label>
            <textarea id="description" name="description" required minlength="20" maxlength="5000" placeholder="What are you building, who is it for, and what does success look like?" aria-describedby="${desc(errors, 'description')}">${v.description || ''}</textarea>${errFor(errors, 'description')}</div>
          <div class="${fcls(errors, 'existing_url')}"><label for="existing_url">Existing website or app <span class="muted">(optional)</span></label><input type="url" id="existing_url" name="existing_url" value="${v.existing_url || ''}" placeholder="https://">${errFor(errors, 'existing_url')}</div>
          <div class="${fcls(errors, 'files_link')}"><label for="files_link">Link to files <span class="muted">(optional)</span></label><input type="url" id="files_link" name="files_link" value="${v.files_link || ''}" placeholder="Google Drive, Dropbox or Figma link"><p class="hint">Briefs, designs or documents. Make sure the link can be opened.</p>${errFor(errors, 'files_link')}</div>
        </div>

        <div class="step" data-step="3">
          <p class="step-title">Step 3 of 4</p>
          <div class="grid g2" style="gap:20px">
            ${select('currency', 'Currency', CURRENCIES, v.currency, errors, false)}
            ${select('budget', 'Budget (approx. in USD)', BUDGETS, v.budget, errors, false)}
          </div>
          ${select('timeline', 'Timeline', TIMELINES, v.timeline, errors, false)}
        </div>

        <div class="step" data-step="4">
          <p class="step-title">Step 4 of 4</p>
          <div class="grid g2" style="gap:20px">
            <div class="${fcls(errors, 'name')}"><label for="name">Full name *</label><input type="text" id="name" name="name" value="${v.name || ''}" required autocomplete="name" aria-describedby="${desc(errors, 'name')}">${errFor(errors, 'name')}</div>
            <div class="${fcls(errors, 'email')}"><label for="email">Email *</label><input type="email" id="email" name="email" value="${v.email || ''}" required autocomplete="email" aria-describedby="${desc(errors, 'email')}">${errFor(errors, 'email')}</div>
            <div class="${fcls(errors, 'phone')}"><label for="phone">Phone / WhatsApp</label><input type="tel" id="phone" name="phone" value="${v.phone || ''}" autocomplete="tel" placeholder="+1 or +233 …">${errFor(errors, 'phone')}</div>
            <div class="${fcls(errors, 'company')}"><label for="company">Company</label><input type="text" id="company" name="company" value="${v.company || ''}" autocomplete="organization"></div>
            ${select('country', 'Country', COUNTRIES, v.country, errors, true)}
            ${select('heard_from', 'How did you hear about us?', HEARD, v.heard_from, errors, false)}
          </div>
          <div class="${fcls(errors, 'consent')}"><label class="check"><input type="checkbox" name="consent" value="yes" required ${v.consent ? html`checked` : ''}><span>I agree to ${company.name} contacting me about this enquiry. See our <a href="/privacy">Privacy Policy</a>. *</span></label>${errFor(errors, 'consent')}</div>
        </div>

        <div class="step-nav">
          <button type="button" class="btn btn-outline" data-prev hidden>Back</button>
          <button type="button" class="btn btn-primary btn-lg" data-next hidden>Next</button>
          <button type="submit" class="btn btn-primary btn-lg" data-submit>Send my brief</button>
        </div>
        <p class="error-msg" id="form-status" role="status" aria-live="polite"></p>
      </form>
    </div>
    <aside class="side">
      <h2 style="font-size:18px">What happens next</h2>
      <ol><li>We read your brief and reply with any questions.</li><li>We book a short call to agree scope.</li><li>You get a written proposal with price and timeline.</li></ol>
      ${waLink() || company.bookingUrl ? html`<p class="label">Prefer to chat?</p><div class="btns">${waLink() ? html`<a class="btn btn-outline" href="${waLink()}" data-ev="whatsapp_click">WhatsApp us</a>` : ''}${company.bookingUrl ? html`<a class="btn btn-outline" href="${company.bookingUrl}" data-ev="book_call_click">Book a call</a>` : ''}</div>` : ''}
      
    </aside>
  </div>
</section>`;
  return page({ title: 'Start a Project | Maple Journey Technologies', description: "Tell us what you need built or grown. Send your brief and we'll reply with clear next steps.", path: '/start-a-project', body, bare: true });
}

function contact({ values = {}, errors = null, sent = false } = {}) {
  const v = values;
  const body = html`
<section class="page-hero bg-on bg-top" style="color:${ink('table-window')}">${bg('table-window', { words: 'low', focus: '60% 36%', eager: true })}<div class="wrap"><h1>Contact us</h1><p class="lead">Questions, partnerships or a quick hello. We read every message.</p></div></section>
<section class="band"><div class="wrap form-layout">
  <div>
    ${sent ? html`<p class="notice" role="status">Thanks, your message is in. We'll reply soon.</p>` : html`
    ${errors ? html`<p class="notice bad" role="alert" style="margin-bottom:20px">Please check the highlighted fields.</p>` : ''}
    <form class="form" method="post" action="/api/leads" novalidate>
      <input type="hidden" name="type" value="CONTACT">${hidden(v)}
      <div class="grid g2" style="gap:20px">
        <div class="${fcls(errors, 'name')}"><label for="c-name">Name *</label><input type="text" id="c-name" name="name" value="${v.name || ''}" required autocomplete="name">${errFor(errors, 'name')}</div>
        <div class="${fcls(errors, 'email')}"><label for="c-email">Email *</label><input type="email" id="c-email" name="email" value="${v.email || ''}" required autocomplete="email">${errFor(errors, 'email')}</div>
      </div>
      <div class="${fcls(errors, 'description')}"><label for="c-msg">Message *</label><textarea id="c-msg" name="description" required minlength="20">${v.description || ''}</textarea>${errFor(errors, 'description')}</div>
      <div class="${fcls(errors, 'consent')}"><label class="check"><input type="checkbox" name="consent" value="yes" required ${v.consent ? html`checked` : ''}><span>I agree to being contacted about my message. See our <a href="/privacy">Privacy Policy</a>. *</span></label>${errFor(errors, 'consent')}</div>
      <div><button class="btn btn-primary btn-lg" type="submit">Send message</button></div>
    </form>`}
  </div>
  <aside class="side">
    <div class="call-card"><span class="call-card-ic" aria-hidden="true">📞</span><div><b>Talk to us now</b><p>Call from your browser. Free, no phone needed. If we’re busy, you can leave a voice message and we’ll call you back.</p></div><button type="button" class="btn btn-primary" data-call data-ev="call_click">Call us</button></div>
    ${(company.email || company.whatsapp || company.hours || SOC.list(company.socials).length) ? html`<h2 style="font-size:18px">Reach us directly</h2>` : ''}
    ${company.email ? html`<p><span class="label">Email</span><br><a href="mailto:${company.email}">${company.email}</a></p>` : ''}
    ${company.whatsapp ? html`<p><span class="label">WhatsApp</span><br><a href="${waLink()}">${company.whatsappDisplay}</a></p>` : ''}
    ${company.hours ? html`<p><span class="label">Hours</span><br>${company.hours}</p>` : ''}
    ${SOC.list(company.socials).length ? html`<div><span class="label">Follow us</span>${SOC.badges(company.socials)}</div>` : ''}
    <a class="btn btn-primary" href="/start-a-project">Have a project? Start here</a>
  </aside>
</div></section>`;
  return page({ title: 'Contact Maple Journey Technologies', description: 'Get in touch with Maple Journey Technologies. Send us a message or start a project.', path: '/contact', body, head: html`<link rel="stylesheet" href="${asset('css/bg.css')}"><script src="${asset('js/bg.js')}" defer></script>`, schema: [{ '@context': 'https://schema.org', '@type': 'ContactPage', name: 'Contact Maple Journey Technologies', url: require('../content/site').company.siteUrl + '/contact' }] });
}

const fs = require('fs');
const path = require('path');
const brochureUrl = () => process.env.BROCHURE_URL || (fs.existsSync(path.join(__dirname, '..', 'public', 'company-profile.pdf')) ? '/company-profile.pdf' : '');

function careers({ values = {}, errors = null, sent = false } = {}) {
  const v = values;
  const roles = (process.env.OPEN_ROLES || '').split('|').map(s => s.trim()).filter(Boolean);
  const body = html`
<section class="page-hero"><div class="wrap"><h1>Careers</h1><p class="lead">We are a small team that builds real products for clients around the world. If you do great work and want to grow with us, we'd like to hear from you.</p></div></section>
<section class="band"><div class="wrap">
  <h2 style="margin-bottom:22px">Working with us</h2>
  <div class="grid g3">
    <div class="card"><h3>Real products</h3><p class="muted">You work on real products, including our own, like <a href="/work/ultra-blaze">Ultra Blaze</a>.</p></div>
    <div class="card"><h3>Every kind of work</h3><p class="muted">Software, apps, payments, bots, AI, design and marketing, for clients in many industries and countries.</p></div>
    <div class="card"><h3>Remote team</h3><p class="muted">We work remotely across time zones, with clear tasks, weekly demos and written updates.</p></div>
  </div>
</div></section>
<section class="band soft"><div class="wrap">
  <h2 style="margin-bottom:16px">Open roles</h2>
  ${roles.length ? html`<ul class="checklist">${roles.map(r => html`<li>${r}</li>`)}</ul>` : html`<p class="muted">We have no open roles right now. You can still send a general application below and we will keep it on file.</p>`}
</div></section>
<section class="band"><div class="wrap form-layout">
  <div>
    <h2 style="margin-bottom:24px">Apply</h2>
    ${sent ? html`<p class="notice" role="status">Thanks, your application is in. We'll be in touch if there's a fit.</p>` : html`
    ${errors ? html`<p class="notice bad" role="alert" style="margin-bottom:20px">Please check the highlighted fields.</p>` : ''}
    <form class="form" method="post" action="/api/leads" novalidate>
      <input type="hidden" name="type" value="CAREERS">${hidden(v)}
      <div class="grid g2" style="gap:20px">
        <div class="${fcls(errors, 'name')}"><label for="j-name">Name *</label><input type="text" id="j-name" name="name" value="${v.name || ''}" required autocomplete="name">${errFor(errors, 'name')}</div>
        <div class="${fcls(errors, 'email')}"><label for="j-email">Email *</label><input type="email" id="j-email" name="email" value="${v.email || ''}" required autocomplete="email">${errFor(errors, 'email')}</div>
      </div>
      <div class="grid g2" style="gap:20px">
        ${select('role', 'Area', ROLES, v.role, errors, true)}
        ${select('country', 'Country', COUNTRIES, v.country, errors, false)}
      </div>
      <div class="${fcls(errors, 'existing_url')}"><label for="j-link">Portfolio, GitHub or LinkedIn</label><input type="url" id="j-link" name="existing_url" value="${v.existing_url || ''}" placeholder="https://">${errFor(errors, 'existing_url')}</div>
      <div class="${fcls(errors, 'description')}"><label for="j-msg">Tell us about yourself and your best work *</label><textarea id="j-msg" name="description" required minlength="20">${v.description || ''}</textarea>${errFor(errors, 'description')}</div>
      <div class="${fcls(errors, 'consent')}"><label class="check"><input type="checkbox" name="consent" value="yes" required ${v.consent ? html`checked` : ''}><span>I agree to Maple Journey Technologies keeping my application to contact me about roles. See our <a href="/privacy">Privacy Policy</a>. *</span></label>${errFor(errors, 'consent')}</div>
      <div><button class="btn btn-primary btn-lg" type="submit">Send application</button></div>
    </form>`}
  </div>
  <aside class="side"><h2 style="font-size:18px">What we look for</h2><ul class="checklist" style="margin-top:12px"><li>Work you can show</li><li>Clear, honest communication</li><li>Care for the people who use what you build</li></ul></aside>
</div></section>`;
  return page({ title: 'Careers | Maple Journey Technologies', description: 'Work with Maple Journey Technologies: a remote team building software, apps, payments, AI and marketing for clients worldwide.', path: '/careers', body, noindex: sent });
}

function profile({ values = {}, errors = null, sent = false } = {}) {
  const v = values;
  const url = brochureUrl();
  const body = html`
<section class="page-hero"><div class="wrap"><h1>Company profile</h1><p class="lead">${url ? 'A short PDF with everything about Maple Journey Technologies, useful for sharing with your team or procurement.' : 'We’re updating our company profile. Leave your details and we’ll email you the new one as soon as it’s ready.'}</p></div></section>
<section class="band"><div class="wrap form-layout">
  <div class="stack" style="gap:16px">
    <h2 style="font-size:20px">${url ? "What's inside" : "What the new profile covers"}</h2>
    <ul class="checklist" style="grid-template-columns:1fr"><li>Who we are and how we work</li><li>Everything we build, grow and run</li><li>Our work</li><li>Our six-step delivery process</li><li>Industries we serve</li></ul>
  </div>
  <div>
    ${sent ? html`<div class="notice" role="status"><p style="margin:0 0 12px">Thanks, ${url ? 'your copy is ready.' : "we're updating our company profile, and we'll email you the new one as soon as it's ready."}</p>${url ? html`<a class="btn btn-primary" href="${url}" target="_blank" rel="noopener" data-ev="profile_download">Download the company profile</a>` : ''}</div>` : html`
    ${errors ? html`<p class="notice bad" role="alert" style="margin-bottom:20px">Please check the highlighted fields.</p>` : ''}
    <form class="form" method="post" action="/api/leads" novalidate>
      <input type="hidden" name="type" value="PROFILE">${hidden(v)}
      <div class="${fcls(errors, 'name')}"><label for="p-name">Name *</label><input type="text" id="p-name" name="name" value="${v.name || ''}" required autocomplete="name">${errFor(errors, 'name')}</div>
      <div class="${fcls(errors, 'email')}"><label for="p-email">Work email *</label><input type="email" id="p-email" name="email" value="${v.email || ''}" required autocomplete="email">${errFor(errors, 'email')}</div>
      <div class="field"><label for="p-co">Company</label><input type="text" id="p-co" name="company" value="${v.company || ''}" autocomplete="organization"></div>
      <div class="${fcls(errors, 'consent')}"><label class="check"><input type="checkbox" name="consent" value="yes" required ${v.consent ? html`checked` : ''}><span>Send me the company profile${url ? '' : ' when it’s ready'}, and I agree to being contacted about it. See our <a href="/privacy">Privacy Policy</a>. *</span></label>${errFor(errors, 'consent')}</div>
      <div><button class="btn btn-primary btn-lg" type="submit">${url ? 'Get the company profile' : 'Email me the new profile'}</button></div>
    </form>`}
  </div>
</div></section>`;
  return page({ title: 'Company Profile | Maple Journey Technologies', description: url ? 'Download the Maple Journey Technologies company profile: services, products, process and industries.' : 'Ask for the Maple Journey Technologies company profile: services, products, process and industries. We’ll email the new edition when it’s ready.', path: '/company-profile', body, noindex: sent });
}

function eventsIndex() {
  const list = PROMO.upcomingEvents();
  const body = html`
<section class="page-hero"><div class="wrap"><h1>Events</h1><p class="lead">Free workshops and sessions to help you grow your business online.</p></div></section>
<section class="band"><div class="wrap"><div class="grid g3">${list.map(e => html`<a class="card event-card" href="/events/${e.slug}"><p class="label">${e.timeLabel}</p><h3>${e.title}</h3><p class="muted">${e.summary}</p><span class="more">Save your seat →</span></a>`)}</div></div></section>`;
  return page({ title: 'Events | Maple Journey Technologies', description: 'Free workshops and sessions from Maple Journey Technologies on websites, payments, apps and online growth.', path: '/events', body });
}

function eventPage(ev, { values = {}, errors = null, sent = false } = {}) {
  const v = values;
  const body = html`
<section class="page-hero"><div class="wrap"><p class="label">${ev.timeLabel}${ev.where ? ' · ' + ev.where : ''}</p><h1>${ev.title}</h1><p class="lead">${ev.summary}</p></div></section>
<section class="band"><div class="wrap form-layout">
  <div class="stack" style="gap:16px">
    ${ev.agenda && ev.agenda.length ? html`<h2 style="font-size:20px">What we'll cover</h2><ul class="checklist" style="grid-template-columns:1fr">${ev.agenda.map(a => html`<li>${a}</li>`)}</ul>` : ''}
  </div>
  <div>
    ${sent ? html`<p class="notice" role="status">You're registered. We'll email you the details before the event.</p>` : html`
    ${errors ? html`<p class="notice bad" role="alert" style="margin-bottom:20px">Please check the highlighted fields.</p>` : ''}
    <form class="form" method="post" action="/api/leads" novalidate>
      <input type="hidden" name="type" value="EVENT"><input type="hidden" name="event" value="${ev.slug}">${hidden(v)}
      <div class="${fcls(errors, 'name')}"><label for="e-name">Name *</label><input type="text" id="e-name" name="name" value="${v.name || ''}" required autocomplete="name">${errFor(errors, 'name')}</div>
      <div class="${fcls(errors, 'email')}"><label for="e-email">Email *</label><input type="email" id="e-email" name="email" value="${v.email || ''}" required autocomplete="email">${errFor(errors, 'email')}</div>
      <div class="field"><label for="e-co">Business name</label><input type="text" id="e-co" name="company" value="${v.company || ''}" autocomplete="organization"></div>
      <div class="${fcls(errors, 'consent')}"><label class="check"><input type="checkbox" name="consent" value="yes" required ${v.consent ? html`checked` : ''}><span>Register me and send me the event details. See our <a href="/privacy">Privacy Policy</a>. *</span></label>${errFor(errors, 'consent')}</div>
      <div><button class="btn btn-primary btn-lg" type="submit">Save my seat</button></div>
    </form>`}
  </div>
</div></section>`;
  const schema = { '@context': 'https://schema.org', '@type': 'Event', name: ev.title, description: ev.summary, startDate: ev.start, eventAttendanceMode: 'https://schema.org/OnlineEventAttendanceMode', organizer: { '@type': 'Organization', name: 'Maple Journey Technologies' } };
  return page({ title: `${ev.title} | Maple Journey Technologies`, description: ev.summary, path: '/events/' + ev.slug, body, schema: [schema], noindex: sent });
}

function tooMany() {
  const wa = waLink();
  const body = html`<section class="band"><div class="wrap stack" style="max-width:720px;gap:18px"><h1>We've had a lot of messages from your connection</h1><p class="lead">To protect against spam we limit how many forms can be sent from one network each hour. Please try again a little later${wa ? ', or message us on WhatsApp right now' : ''}.</p><div class="btns">${wa ? html`<a class="btn btn-primary btn-lg" href="${wa}" data-ev="whatsapp_click">Chat on WhatsApp</a>` : ''}<a class="btn btn-outline btn-lg" href="/">Back to the home page</a></div></div></section>`;
  return page({ title: 'Please try again shortly | Maple Journey Technologies', description: 'Too many form submissions from one connection.', path: '/api/leads', body, noindex: true });
}

function thankYou() {
  const body = html`<section class="band"><div class="wrap stack" style="max-width:760px;gap:20px"><h1>Thanks, we've got your brief.</h1><p class="lead">We're reading it now. You'll hear from us with questions or next steps, usually within one business day.</p><div class="btns">${waLink() ? html`<a class="btn btn-primary" href="${waLink('Hi, I just sent a brief on your website.')}">Chat on WhatsApp</a>` : ''}<a class="btn btn-outline" href="/work">See our work</a></div></div></section>`;
  return page({ title: 'Thank you | Maple Journey Technologies', description: 'Your brief was received.', path: '/thank-you', body, noindex: true });
}

module.exports = { tooMany, eventsIndex, eventPage, startProject, contact, careers, profile, brochureUrl, ROLES, thankYou, NEEDS, BUDGETS, CURRENCIES, TIMELINES, HEARD, COUNTRIES };

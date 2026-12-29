'use strict';
const SOC = require('../lib/social');
const { asset } = require('../lib/assets');
const PROMO = require('../content/promos');
const { icon } = require('../lib/icons');
const { html, raw, jsonLd } = require('../lib/html');
const { company, parent, groups, services } = require('../content/site');
const { locations: locs } = require('../content/locations');

const waLink = (text) => company.whatsapp
  ? `https://wa.me/${company.whatsapp}?text=${encodeURIComponent(text || 'Hi Maple Journey, I have a project in mind.')}`
  : '';

// Official WhatsApp mark (Simple Icons, CC0)
const waIcon = (size = 20, color = '#25D366') => raw(SOC.svg('whatsapp', size, color));

function orgSchema() {
  const sameAs = Object.values(company.socials).filter(Boolean);
  const o = { '@context': 'https://schema.org', '@type': 'Organization', '@id': company.siteUrl + '/#org', name: company.name, alternateName: company.short, url: company.siteUrl, logo: { '@type': 'ImageObject', url: company.siteUrl + '/img/logo-square.png', width: 512, height: 512, caption: company.name }, image: company.siteUrl + '/img/logo-square.png',
    description: 'Full-service digital studio: custom software, websites, mobile apps, payments, AI and marketing for clients worldwide.',
    areaServed: [{ '@type': 'Place', name: 'Worldwide' }, ...['Ghana', 'Nigeria', 'Kenya', 'South Africa', 'Canada', 'United States', 'United Kingdom'].map(n => ({ '@type': 'Country', name: n })), { '@type': 'Place', name: 'Europe' }],
    knowsAbout: services.map(x => x.short),
    parentOrganization: { '@type': 'Organization', '@id': company.siteUrl + '/group#org', name: parent.name, url: company.siteUrl + '/group' },
    founder: (require('../content/site').team || []).map(t => ({ '@type': 'Person', name: t.name, ...(t.role ? { jobTitle: t.role } : {}) })) };
  if (company.email) o.email = company.email;
  if (company.whatsappDisplay) {
    o.telephone = company.whatsappDisplay;
    o.contactPoint = [{ '@type': 'ContactPoint', contactType: 'customer service', telephone: company.whatsappDisplay, ...(company.email ? { email: company.email } : {}), availableLanguage: ['English'], areaServed: 'Worldwide' }];
  }
  if (sameAs.length) o.sameAs = sameAs;
  return o;
}

function header(path) {
  const cur = p => (path === p || path.startsWith(p + '/')) ? 'page' : 'false';
  const wa = waLink();
  return html`
<header class="site-header" id="top">
  <div class="wrap hdr">
    <a class="brand" href="/"><img src="/img/logo.svg" alt="${company.name}" width="178" height="48"></a>
    <nav class="nav" id="nav" aria-label="Main">
      <details>
        <summary>Services</summary>
        <div class="mega">
          ${groups.map(g => html`<div><p class="mega-h">${g.name}</p>${services.filter(s => s.group === g.id).map(s => html`<a href="/services/${s.slug}">${s.short}</a>`)}</div>`)}
          <div class="mega-foot"><a href="/services">All services →</a><a href="/agencies">Agency? Work with us white-label →</a></div>
        </div>
      </details>
      <a href="/work" aria-current="${cur('/work')}">Work</a>
      <a href="/industries" aria-current="${cur('/industries')}">Industries</a>
      <a href="/process" aria-current="${cur('/process')}">Process</a>
      <a href="/about" aria-current="${cur('/about')}">About</a>
      <a href="/blog" aria-current="${cur('/blog')}">Blog</a>
      ${PROMO.upcomingEvents().length ? html`<a href="/events" aria-current="${cur('/events')}">Events</a>` : ''}
      <a href="/contact" aria-current="${cur('/contact')}">Contact</a>
      <div class="mobile-cta btns"><a class="btn btn-primary btn-lg" href="/start-a-project">Start a project</a></div>
    </nav>
    <div class="hdr-cta">
      <button type="button" class="icon-btn" data-call aria-label="Call us from your browser" data-ev="call_click"><svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="#14161A" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M22 16.92v3a2 2 0 0 1-2.18 2 19.79 19.79 0 0 1-8.63-3.07 19.5 19.5 0 0 1-6-6 19.79 19.79 0 0 1-3.07-8.67A2 2 0 0 1 4.11 2h3a2 2 0 0 1 2 1.72c.13.96.36 1.9.7 2.81a2 2 0 0 1-.45 2.11L8.09 9.91a16 16 0 0 0 6 6l1.27-1.27a2 2 0 0 1 2.11-.45c.91.34 1.85.57 2.81.7A2 2 0 0 1 22 16.92z"/></svg></button>
      ${wa ? html`<a class="icon-btn" href="${wa}" aria-label="Chat on WhatsApp" data-ev="whatsapp_click">${waIcon()}</a>` : ''}
      <a class="btn btn-primary" href="/start-a-project">Start a project</a>
      <button class="icon-btn menu-toggle" type="button" aria-controls="nav" aria-expanded="false" aria-label="Open menu"><svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="#14161A" stroke-width="2" stroke-linecap="round" aria-hidden="true"><path class="i-open" d="M4 7h16M4 12h16M4 17h16"/><path class="i-close" d="M6 6l12 12M18 6L6 18"/></svg></button>
    </div>
  </div>
</header>`;
}

function ctaBand() {
  return html`
<section class="red band-sm" aria-labelledby="cta-h">
  <div class="wrap cta">
    <div><h2 id="cta-h">Tell us what you need.</h2><p>${company.replyPromise}</p></div>
    <div class="btns">
      <a class="btn btn-white btn-lg" href="/start-a-project">Start a project</a>
      ${company.bookingUrl ? html`<a class="btn btn-ghost-white btn-lg" href="${company.bookingUrl}" data-ev="book_call_click">Book a call</a>` : (waLink() ? html`<a class="btn btn-ghost-white btn-lg" href="${waLink()}" data-ev="whatsapp_click">Chat on WhatsApp</a>` : '')}
    </div>
  </div>
</section>`;
}

function footer() {
  const year = new Date().getFullYear();
  return html`
<footer class="site-footer">
  <div class="wrap">
    <div class="foot">
      <div>
        <a class="brand" href="/"><img src="/img/logo-white.svg" alt="${company.name}" width="185" height="50"></a>
        <p>Full-service digital studio. Software, apps, AI and marketing for clients worldwide.</p>
        ${SOC.badges(company.socials, 'social-badges on-dark')}
      </div>
      <div><h2 class="foot-h">Services</h2><ul>${groups.map(g => html`<li><a href="/services#${g.id}">${g.name}</a></li>`)}<li><a href="/agencies">For agencies</a></li></ul></div>
      <div><h2 class="foot-h">Company</h2><ul><li><a href="/about">About</a></li><li><a href="/group">Our group</a></li><li><a href="/work">Work</a></li><li><a href="/process">Process</a></li><li><a href="/industries">Industries</a></li><li><a href="/blog">Blog</a></li><li><a href="/careers">Careers</a></li><li><a href="/company-profile">Company profile</a></li><li><a href="/contact">Contact</a></li></ul></div>
      <div><h2 class="foot-h">Where we work</h2><ul>${locs.map(l => html`<li><a href="/locations/${l.slug}">${l.name}</a></li>`)}<li><a href="/locations">Worldwide →</a></li></ul></div>
      <div><h2 class="foot-h">Contact</h2><ul>
        ${company.email ? html`<li><a class="ci" href="mailto:${company.email}">${icon('send', { badge: false, size: 15 })}${company.email}</a></li>` : ''}
        ${company.whatsapp ? html`<li><a class="ci" href="${waLink()}">${raw(SOC.svg('whatsapp', 15))}${company.whatsappDisplay}</a></li>` : ''}
        <li><a href="/start-a-project">Start a project →</a></li>
      </ul></div>
    </div>
    <div class="foot-bottom">
      <span>© ${year} ${company.name}. All rights reserved. A <a href="/group">${parent.name}</a> company.</span>
      <span class="btns" style="gap:20px"><a href="/privacy">Privacy</a><a href="/terms">Terms</a><a href="/cookies">Cookies</a></span>
    </div>
  </div>
</footer>`;
}

// Per-page share images (made by scripts/build-og-images.js): /img/og/<page>.jpg
const fs = require('fs');
const pathMod = require('path');
const ogFor = p => { const f = '/img/og/' + (p === '/' ? 'home' : p.replace(/^\//, '').replace(/\//g, '-')) + '.jpg'; return fs.existsSync(pathMod.join(__dirname, '..', 'public', f)) ? f : null; };
const websiteSchema = () => ({ '@context': 'https://schema.org', '@type': 'WebSite', '@id': company.siteUrl + '/#website', name: company.name, alternateName: [company.short, 'Maple Journey Tech'], url: company.siteUrl + '/', publisher: { '@id': company.siteUrl + '/#org' }, inLanguage: 'en' });

function page({ title, description, path, body, schema = [], noindex = false, bare = false, ogImage, head = '', cta = true, offer = true, count = true, foot = '' }) {
  const url = company.siteUrl + (path === '/' ? '' : path);
  const og = company.siteUrl + (ogImage || ogFor(path) || '/img/og-image.png');
  if (path === '/') schema = [websiteSchema(), ...schema];
  const ga = count && company.gaId; // count: false keeps Google Analytics off a page for young people
  const wa = waLink();
  return html`<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
${process.env.GOOGLE_SITE_VERIFICATION ? html`<meta name="google-site-verification" content="${process.env.GOOGLE_SITE_VERIFICATION}">` : ''}${process.env.BING_SITE_VERIFICATION ? html`<meta name="msvalidate.01" content="${process.env.BING_SITE_VERIFICATION}">` : ''}
<title>${title}</title>
<meta name="description" content="${description}">
<link rel="canonical" href="${url}">
<link rel="alternate" hreflang="en" href="${url}"><link rel="alternate" hreflang="x-default" href="${url}">
${noindex ? raw('<meta name="robots" content="noindex, nofollow">') : ''}
<meta name="theme-color" content="#FFFFFF">
<meta property="og:type" content="website">
<meta property="og:site_name" content="${company.name}">
<meta property="og:locale" content="en_GB"><meta property="og:locale:alternate" content="en_US"><meta property="og:locale:alternate" content="en_CA">
<meta property="og:title" content="${title}">
<meta property="og:description" content="${description}">
<meta property="og:url" content="${url}">
<meta property="og:image" content="${og}">
<meta property="og:image:width" content="1200"><meta property="og:image:height" content="630">
<meta name="twitter:card" content="summary_large_image">
<link rel="icon" href="/favicon.ico" sizes="any">
<link rel="icon" type="image/png" sizes="48x48" href="/favicon-48.png"><link rel="icon" type="image/png" sizes="96x96" href="/favicon-96.png"><link rel="icon" type="image/png" sizes="144x144" href="/favicon-144.png"><link rel="icon" type="image/png" sizes="192x192" href="/android-chrome-192.png">
<link rel="icon" href="/favicon.svg" type="image/svg+xml">
<link rel="apple-touch-icon" href="/apple-touch-icon.png">
<link rel="manifest" href="/site.webmanifest">
<link rel="preload" href="/fonts/inter-latin-400-normal.woff2" as="font" type="font/woff2" crossorigin>
<link rel="preload" href="/fonts/montserrat-latin-800-normal.woff2" as="font" type="font/woff2" crossorigin>
<link rel="stylesheet" href="${asset('css/site.css')}">
${head}<script type="application/ld+json">${jsonLd(orgSchema())}</script>
${schema.map(s => html`<script type="application/ld+json">${jsonLd(s)}</script>`)}
${ga ? html`<script>window.MJ_GA=${jsonLd(ga)}</script>` : ''}
<script src="${asset('js/site.js')}" data-promos="${JSON.stringify(PROMO.promoPaths())}" defer></script>
<script src="${asset('js/call-quality.js')}" defer></script><script src="${asset('js/call-widget.js')}" defer></script>
</head>
<body>
<a class="skip" href="#main">Skip to content</a>
${bare ? html`<header class="site-header"><div class="wrap hdr"><a class="brand" href="/"><img src="/img/logo.svg" alt="${company.name}" width="178" height="48"></a><a href="/" style="margin-left:auto;font-weight:600">← Back to site</a></div></header>` : header(path)}
${(() => { const o = PROMO.activeOffer(); return o && offer && !bare && o.href !== path ? html`<div class="offer-bar" role="region" aria-label="Current offer"><div class="wrap"><span class="offer-tag">Offer</span><span class="offer-text">${o.text}</span>${o.href ? html`<a class="offer-cta" href="${o.href}" data-ev="offer_click">${o.cta || 'Find out more'} →</a>` : ''}</div></div>` : ''; })()}
<main id="main">
${body}
</main>
${bare || !cta ? '' : ctaBand()}
${foot || footer()}
${wa && !bare ? html`<a class="wa-float" href="${wa}" aria-label="Chat on WhatsApp" data-ev="whatsapp_click">${waIcon(28, '#fff')}</a>` : ''}
</body>
</html>`;
}

module.exports = { page, waLink, waIcon };

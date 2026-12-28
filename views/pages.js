'use strict';
const { html, raw } = require('../lib/html');
const { picture } = require('../lib/img');
const { page, waLink } = require('./layout');
const S = require('../content/site');
const { company, parent, groups, stops, industries, whys, models, tech, techStack, team, work, services } = S;
const { techChip } = require('../lib/tech');
const { icon, SERVICE, GROUP, INDUSTRY, STOP } = require('../lib/icons');

const svc = slug => services.find(s => s.slug === slug);
const indId = n => n.toLowerCase().replace(/&/g, 'and').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
const tick = html`<span class="tick" aria-hidden="true"><svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="#D62828" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M5 12.5l4.5 4.5L19 7.5"/></svg></span>`;
const crumbs = items => html`<nav class="crumbs" aria-label="Breadcrumb">${items.map((it, i) => i < items.length - 1 ? html`<a href="${it[1]}">${it[0]}</a><span aria-hidden="true">›</span>` : html`<span aria-current="page">${it[0]}</span>`)}</nav>`;
const crumbSchema = items => ({ '@context': 'https://schema.org', '@type': 'BreadcrumbList', itemListElement: items.map((it, i) => ({ '@type': 'ListItem', position: i + 1, name: it[0], item: company.siteUrl + it[1] })) });
const faqSchema = faq => ({ '@context': 'https://schema.org', '@type': 'FAQPage', mainEntity: faq.map(f => ({ '@type': 'Question', name: f.q, acceptedAnswer: { '@type': 'Answer', text: f.a } })) });
const faqBlock = faq => html`<div class="faq">${faq.map(f => html`<details><summary>${f.q}</summary><p>${f.a}</p></details>`)}</div>`;

// Real screenshot of a live product in a browser frame (plus phone when large).
const host = u => u.replace(/^https?:\/\//, '');
function deviceMock(w, { phone = true, eager = false } = {}) {
  const ld = eager ? '' : ' loading="lazy"';
  const cur = w.cursor ? html`<span class="dm-cursor" style="left:${w.cursor.x}%;top:${w.cursor.y}%" aria-hidden="true"><i class="dm-click"></i><svg viewBox="0 0 24 24" width="22" height="22"><path d="M5 3l14 8-6 1.6L10 19z" fill="#14161A" stroke="#fff" stroke-width="1.6" stroke-linejoin="round"/></svg></span>` : '';
  return html`<div class="dmock live${phone ? ' with-phone' : ''}">
  <div class="dm-browser"><div class="dm-bar" aria-hidden="true"><i></i><i></i><i></i><span>${w.domain || host(w.url)}</span></div><div class="dm-screen"><div class="dm-layer">${raw(picture(w.shots.desktop, { alt: w.name + ' website on desktop', width: 1200, height: 750, sizes: phone ? '(max-width: 860px) calc(100vw - 64px), 640px' : '(max-width: 860px) calc(100vw - 72px), 520px', attrs: eager ? '' : 'loading="lazy" decoding="async"' }))}${cur}</div></div></div>
  ${phone ? html`<div class="dm-phone ip" style="--sb:${(w.status || {}).bg || '#fff'};--si:${(w.status || {}).ink || '#14161A'}"><i class="ip-btn ip-a"></i><i class="ip-btn ip-b"></i><i class="ip-btn ip-c"></i><i class="ip-btn ip-d"></i><div class="ip-screen"><div class="ip-status" aria-hidden="true"><b>9:41</b><i class="ip-island"></i><span class="ip-ic"><svg viewBox="0 0 18 12"><rect x="0" y="8" width="3" height="4" rx="1"/><rect x="5" y="5.5" width="3" height="6.5" rx="1"/><rect x="10" y="3" width="3" height="9" rx="1"/><rect x="15" y="0" width="3" height="12" rx="1"/></svg><svg viewBox="0 0 16 12"><path d="M8 11.5l2.6-3a3.6 3.6 0 0 0-5.2 0zM3.1 6.2a7 7 0 0 1 9.8 0l1.6-1.8a9.4 9.4 0 0 0-13 0zM0 3.1a11.6 11.6 0 0 1 16 0" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round"/></svg><svg viewBox="0 0 26 12"><rect x=".6" y=".6" width="22" height="10.8" rx="3.2" fill="none" stroke="currentColor" stroke-opacity=".45" stroke-width="1.2"/><rect x="2.4" y="2.4" width="17" height="7.2" rx="1.8"/><rect x="23.8" y="4" width="1.8" height="4" rx=".9" opacity=".45"/></svg></span></div><div class="dm-pscreen">${raw(picture(w.shots.mobile, { alt: w.name + ' website on mobile', width: 390, height: 664, sizes: '160px', attrs: eager ? '' : 'loading="lazy" decoding="async"' }))}</div><i class="ip-home" aria-hidden="true"></i></div></div>` : ''}
</div>`;
}

function caseCard(w) {
  const badge = w.pilot ? html`<p class="pilot-badge${w.soon ? ' soon-badge' : ''}"><span aria-hidden="true"></span>${w.pilot}</p>` : '';
  return html`<article class="case${w.soon ? ' case-soon' : ''}">
  <a class="case-shot" href="/work/${w.slug}" tabindex="-1" aria-hidden="true">${deviceMock(w)}</a>
  <div class="case-body">
    <h3><a href="/work/${w.slug}" style="color:inherit">${w.name}</a></h3>
    ${badge}
    <p class="muted">${w.summary}</p>
    <div class="chips">${w.tags.map(t => html`<span class="chip">${t}</span>`)}</div>
    <div class="case-links"><a class="btn btn-primary btn-sm" href="/work/${w.slug}">Case study</a><a class="btn btn-outline btn-sm ext" href="${w.url}" rel="noopener" target="_blank" data-ev="outbound_live_site_click">${w.linkLabel || 'Visit live site'} ↗</a></div>
  </div>
</article>`;
}

// Every project, as a grid on wide screens and a swipeable row on phones.
function showcase(id) {
  return html`<div class="showcase" id="${id}">${work.map(w => caseCard(w))}</div>
<div class="show-nav" data-for="${id}"><button type="button" class="icon-btn" data-dir="-1" aria-label="Previous project">←</button><span class="show-count" aria-live="polite">1 / ${work.length}</span><button type="button" class="icon-btn" data-dir="1" aria-label="Next project">→</button></div>`;
}

// One company of the group.
function coCard(c) {
  return html`<div class="co${c.soon ? ' co-soon' : ''}"><span class="co-ic" aria-hidden="true">${c.name.split(' ').filter(Boolean).map(p => p[0]).slice(0, 2).join('')}</span><div class="stack" style="gap:6px"><h3>${c.name}</h3><p class="co-role">${c.role}</p><p class="co-text">${c.text}</p>${c.soon ? html`<p class="pilot-badge soon-badge"><span aria-hidden="true"></span>Coming soon</p>` : (c.label ? html`<p class="co-here">${c.label}</p>` : '')}</div></div>`;
}

function groupBand() {
  return html`
<section class="band group-band" aria-labelledby="grp-h">
  <div class="wrap group-grid">
    <div class="stack" style="gap:18px">
      <p class="group-kicker">Our parent company</p>
      <h2 id="grp-h">${parent.name}</h2>
      <p class="lead">${parent.line}</p>
      <div class="btns"><a class="btn btn-white" href="/group">About the group</a></div>
    </div>
    <div class="group-cos">${parent.companies.map(coCard)}</div>
  </div>
</section>`;
}

function route() {
  return html`<ol class="route">${stops.map(s => html`<li class="stop"><i class="crest" aria-hidden="true">${icon(STOP[s.name], { badge: false, size: 22 })}<b>${String(stops.indexOf(s) + 1).padStart(2, '0')}</b></i><div><h3>${s.name}</h3><p>${s.line}</p></div></li>`)}</ol>`;
}

// ---------- Home ----------
const FEATURED = ['custom-software-development', 'web-development', 'mobile-app-development', 'fintech-payment-integration', 'ecommerce-development', 'chatbots-telegram-whatsapp', 'ai-automation', 'ui-ux-design', 'seo', 'cloud-hosting-devops'];
const WHY_ICON = ['wallet', 'handshake', 'clock', 'key'];
const MODEL_ICON = ['clipboard', 'repeat', 'user', 'layers'];
function home() {
  const feat = FEATURED.map(svc).filter(Boolean);
  const body = html`
<section class="hero">
  <div class="code-bg" aria-hidden="true"><pre class="code-stream"></pre></div>
  <div class="wrap hero-grid">
    <div class="fade">
      <h1>We build <span class="hl-red">anything</span> digital. For <span class="hl-green">anyone</span>, anywhere.</h1>
      <span class="tricolour" aria-hidden="true"></span>
      <p class="lead">Software, apps, AI and marketing. One team, from idea to launch.</p>
      <div class="btns"><a class="btn btn-primary btn-lg" href="/start-a-project">Start a project</a><a class="btn btn-outline btn-lg" href="/work">See our work</a></div>
      <ul class="hero-points">
        <li>${icon('check', { tone: 'green', size: 14 })}Live products we run</li>
        <li>${icon('check', { tone: 'green', size: 14 })}One team, start to finish</li>
        <li>${icon('check', { tone: 'green', size: 14 })}You own the code</li>
      </ul>
    </div>
    <img class="hero-art" src="/img/hero-devices.svg" alt="A payments dashboard on a laptop and an ordering chat on a phone" width="640" height="520" fetchpriority="high">
  </div>
</section>
<div class="group-strip"><div class="wrap"><a href="/group"><span class="gs-dot" aria-hidden="true"></span>A ${parent.name} company<span aria-hidden="true">→</span></a></div></div>

<section class="band" aria-labelledby="svc-h">
  <div class="wrap">
    <div class="sec-head"><div class="stack"><h2 id="svc-h">What we do</h2><p class="lead">If it's digital, we take it on.</p></div><a class="more" href="/services">All ${services.length} services →</a></div>
    <div class="tiles">${feat.map(s => html`<a class="tile" href="/services/${s.slug}">${icon(SERVICE[s.slug])}<span>${s.short}</span></a>`)}</div>
  </div>
</section>

<section class="band soft" aria-labelledby="work-h">
  <div class="wrap">
    <div class="sec-head"><div class="stack"><h2 id="work-h">Our work</h2><p class="lead">Products we run and websites we've built for clients. Click through and try them.</p></div><a class="more" href="/work">All work →</a></div>
    ${showcase('home-work')}
  </div>
</section>
${groupBand()}

<section class="band" aria-labelledby="proc-h">
  <div class="wrap">
    <div class="sec-head"><div class="stack"><h2 id="proc-h">Your route from idea to launch</h2><p class="lead">You always know what's happening and what's next.</p></div><a class="more" href="/process">Our process →</a></div>
    ${route()}
  </div>
</section>

<section class="band soft" aria-labelledby="ind-h">
  <div class="wrap">
    <div class="sec-head"><div class="stack"><h2 id="ind-h">Industries we build for</h2><p class="lead">We learn your rules before we build.</p></div><a class="more" href="/industries">Explore industries →</a></div>
    <div class="tiles tiles-sm">${industries.map(i => html`<a class="tile" href="/industries#${indId(i.name)}">${icon(INDUSTRY[i.name] || 'briefcase', { tone: 'green' })}<span>${i.name}</span></a>`)}<a class="tile tile-gold" href="/start-a-project">${icon('rocket', { tone: 'ink' })}<span>Don't see yours? We take on any industry</span></a></div>
  </div>
</section>

<section class="band" aria-labelledby="why-h">
  <div class="wrap">
    <h2 id="why-h" style="margin-bottom:24px">Why teams choose Maple Journey</h2>
    <div class="grid g4">${whys.map((w, i) => html`<div class="card card-ico">${icon(WHY_ICON[i])}<h3>${w.t.replace(/\.$/, '')}</h3><p class="muted">${w.d}</p></div>`)}</div>
  </div>
</section>

<section class="band soft" aria-labelledby="mod-h">
  <div class="wrap">
    <h2 id="mod-h" style="margin-bottom:24px">Work with us your way</h2>
    <div class="grid g4">${models.map((m, i) => html`<div class="card card-ico">${icon(MODEL_ICON[i], { tone: i % 2 ? 'green' : 'red' })}<h3>${m.t}</h3><p class="muted">${m.d}</p>${m.href ? html`<a class="more" href="${m.href}">Learn more →</a>` : ''}</div>`)}</div>
  </div>
</section>

<section class="band-sm" aria-labelledby="tech-h">
  <div class="wrap stack" style="gap:18px">
    <div><h2 id="tech-h">Our tech stack</h2><p class="lead" style="margin-top:8px">The languages, platforms and tools we build with.</p></div>
    <div class="marquee" aria-hidden="true"><div class="mq-track">${[0, 1].map(() => html`<div class="mq-set">${["AWS", "Google Cloud", "Node.js", "Python", "TypeScript", "React", "Next.js", "Flutter", "PostgreSQL", "MongoDB", "Docker", "Stripe", "OpenAI", "Anthropic Claude", "Telegram Bot API", "WhatsApp Cloud API", "Figma", "Firebase", "Cloudflare", "Swift", "Kotlin", "Tailwind CSS"].map(t => techChip(t))}</div>`)}</div></div>
    <div class="stack-grid">${techStack.map(g => html`<div class="stack-group"><h3>${g.name}</h3><div class="chips">${g.items.map(t => techChip(t))}</div></div>`)}</div>
  </div>
</section>`;
  return page({
    title: 'Maple Journey Technologies | Software, Apps & Marketing',
    description: 'Full-service digital studio. Custom software, websites, mobile apps, fintech, AI and marketing for clients worldwide.',
    path: '/', body
  });
}

// ---------- Services hub ----------
function servicesHub() {
  const body = html`
<section class="page-hero">
  <div class="wrap">
    ${crumbs([['Home', '/'], ['Services', '/services']])}
    <h1>Everything digital, under one roof</h1>
    <p class="lead">Big build or small fix, new idea or old system: if it's digital, we take it on. Pick a service below, or tell us the problem and we'll suggest the solution.</p>
    <div class="btns"><a class="btn btn-primary btn-lg" href="/start-a-project">Start a project</a></div>
  </div>
</section>
${groups.map((g, i) => html`
<section class="band${i % 2 ? ' soft' : ''}" id="${g.id}" aria-labelledby="g-${g.id}">
  <div class="wrap">
    <div class="stack" style="margin-bottom:22px;max-width:680px"><h2 id="g-${g.id}" class="h-ico">${icon(GROUP[g.id])}${g.name}</h2><p class="lead">${g.line}</p></div>
    <div class="grid g3">${services.filter(s => s.group === g.id).map(s => html`<a class="svc-card" href="/services/${s.slug}">${icon(SERVICE[s.slug])}<h3>${s.short}</h3><p>${s.intro}</p><span>Learn more →</span></a>`)}</div>
  </div>
</section>`)}
<section class="band-sm">
  <div class="wrap card" style="align-items:flex-start">
    <h2 style="font-size:30px">Not sure what you need?</h2>
    <p class="muted">Describe the problem in your own words. We'll come back with options and a recommendation.</p>
    <div class="btns"><a class="btn btn-primary" href="/start-a-project">Start a project</a>${waLink() ? html`<a class="btn btn-outline" href="${waLink()}">Chat on WhatsApp</a>` : ''}</div>
  </div>
</section>`;
  return page({ title: 'Services | Software, Design, AI & Marketing | Maple Journey', description: 'Custom software, websites, mobile apps, payments, AI, design, SEO and ads. See every service Maple Journey Technologies offers.', path: '/services', body, schema: [crumbSchema([['Home', '/'], ['Services', '/services']])] });
}

// ---------- Service page ----------
function servicePage(s) {
  const group = groups.find(g => g.id === s.group);
  const related = s.related.map(r => r.startsWith('/') ? { short: 'For agencies', slug: null, href: r, intro: 'White-label development under your brand.' } : svc(r)).filter(Boolean);
  const relWork = work.filter(w => w.services.includes(s.slug));
  const path = '/services/' + s.slug;
  const bc = [['Home', '/'], ['Services', '/services'], [s.short, path]];
  const body = html`
<section class="page-hero">
  <div class="wrap">
    ${crumbs(bc)}
    <div class="svc-hero-ico">${icon(SERVICE[s.slug], { size: 26 })}<p class="label">${group.name}</p></div>
    <h1>${s.h1}</h1>
    <p class="lead">${s.intro}</p>
    <div class="btns"><a class="btn btn-primary btn-lg" href="/start-a-project?service=${s.slug}">Start a project</a>${relWork.length ? html`<a class="btn btn-outline btn-lg" href="#work">See related work</a>` : ''}</div>
  </div>
</section>
<section class="band">
  <div class="wrap grid g2" style="gap:48px">
    <div class="stack"><h2 style="font-size:21px">Who it's for</h2><p>${s.who}</p></div>
    <div class="stack"><h2 style="font-size:21px">What you get</h2><p>${s.get}</p></div>
  </div>
</section>
<section class="band soft">
  <div class="wrap">
    <h2 style="margin-bottom:22px">What's included</h2>
    <ul class="checklist">${s.included.map(i => html`<li>${i}</li>`)}</ul>
    <div class="stack" style="margin-top:32px;gap:16px"><h3>${s.techLabel === 'Tech' ? 'What we build with' : s.techLabel}</h3><div class="chips">${s.tech.map(t => techChip(t))}</div></div>
  </div>
</section>
<section class="band">
  <div class="wrap">
    <div class="sec-head"><h2>How we deliver</h2><a class="more" href="/process">Our process →</a></div>
    ${route()}
  </div>
</section>
${relWork.length ? html`<section class="band soft" id="work"><div class="wrap"><h2 style="margin-bottom:22px">Related work</h2><div class="grid g2">${relWork.map(caseCard)}</div></div></section>` : ''}
<section class="band">
  <div class="wrap" style="max-width:880px">
    <h2 style="margin-bottom:24px">Questions</h2>
    ${faqBlock(s.faq)}
  </div>
</section>
${(() => { const reads = require('../content/blog').posts.filter(b => b.body.includes('/services/' + s.slug)).slice(0, 3); return reads.length ? html`<section class="band-sm"><div class="wrap"><h2 style="margin-bottom:18px;font-size:clamp(24px,2.4vw,32px)">Related reading</h2><ul class="read-list">${reads.map(b => html`<li><a href="/blog/${b.slug}"><span class="label">${b.category}</span><span class="rt">${b.title}</span><span class="arr" aria-hidden="true">→</span></a></li>`)}</ul></div></section>` : ''; })()}
<section class="band soft">
  <div class="wrap">
    <h2 style="margin-bottom:22px">Related services</h2>
    <div class="grid g3">${related.map(r => html`<a class="svc-card" href="${r.href || '/services/' + r.slug}">${icon(r.slug ? SERVICE[r.slug] : 'handshake')}<h3>${r.short}</h3><p>${r.intro}</p><span>Learn more →</span></a>`)}</div>
  </div>
</section>`;
  const serviceSchema = { '@context': 'https://schema.org', '@type': 'Service', name: s.short, description: s.metaDesc, provider: { '@type': 'Organization', name: company.name, url: company.siteUrl }, areaServed: [{ '@type': 'Place', name: 'Worldwide' }, ...['Ghana', 'Nigeria', 'Kenya', 'South Africa', 'Canada', 'United States', 'United Kingdom'].map(n => ({ '@type': 'Country', name: n }))], availableChannel: { '@type': 'ServiceChannel', serviceUrl: company.siteUrl + '/start-a-project' }, url: company.siteUrl + path };
  return page({ title: s.metaTitle, description: s.metaDesc, path, body, schema: [serviceSchema, faqSchema(s.faq), crumbSchema(bc)] });
}

// ---------- Work ----------
function workIndex() {
  const body = html`
<section class="page-hero"><div class="wrap">${crumbs([['Home', '/'], ['Work', '/work']])}<h1>Work we've built</h1><p class="lead">Our own products and the websites we've built for clients, from across ${parent.name}.</p></div></section>
<section class="band" aria-labelledby="work-h"><h2 id="work-h" class="sr-only">Case studies</h2><div class="wrap grid g2">${work.map(caseCard)}</div></section>`;
  return page({ title: 'Our Work | Case Studies | Maple Journey Technologies', description: 'Products and websites built by Maple Journey Technologies: Ultra Blaze, Phaseline Global, Flocker, and Journey Visa Hub coming soon.', path: '/work', body });
}

function caseStudy(w) {
  const path = '/work/' + w.slug;
  const bc = [['Home', '/'], ['Work', '/work'], [w.name, path]];
  const next = work[(work.indexOf(w) + 1) % work.length];
  const body = html`
<section class="page-hero soft">
  <div class="wrap">
    ${crumbs(bc)}
    <h1>${w.name}</h1>
    ${w.pilot ? html`<p class="pilot-badge lg${w.soon ? ' soon-badge' : ''}"><span aria-hidden="true"></span>${w.pilot}</p>` : ''}
    <p class="lead">${w.summary}</p>
    <div class="chips" style="margin-top:18px">${w.tags.map(t => html`<span class="chip" style="background:#fff">${t}</span>`)}</div>
    <div class="btns"><a class="btn btn-primary btn-lg" href="${w.url}" rel="noopener" target="_blank" data-ev="outbound_live_site_click">${w.linkLabel || 'Visit live site'} ↗</a></div>
  </div>
</section>
<section class="band-sm case-hero-shot"><div class="wrap">${deviceMock(w, { eager: true })}</div></section>
<section class="band-sm"><div class="wrap"><dl class="grid g4" style="margin:0">
  <div class="card"><dt class="label">Industry</dt><dd style="margin:0;font-weight:600">${w.industry}</dd></div>
  <div class="card"><dt class="label">Platform</dt><dd style="margin:0;font-weight:600">${w.platform}</dd></div>
  ${w.country ? html`<div class="card"><dt class="label">Country</dt><dd style="margin:0;font-weight:600">${w.country}</dd></div>` : html`<div class="card"><dt class="label">Type</dt><dd style="margin:0;font-weight:600">${w.kind}</dd></div>`}
  <div class="card"><dt class="label">Services</dt><dd style="margin:0;font-weight:600">${w.services.map(s => svc(s).short).join(', ')}</dd></div>
</dl></div></section>
<section class="band"><div class="wrap grid g2" style="gap:56px">
  <div class="stack"><h2>The challenge</h2><p>${w.challenge}</p></div>
  <div class="stack"><h2>What we built</h2><p>${w.built}</p><ul class="checklist" style="grid-template-columns:1fr;margin-top:8px">${w.features.map(f => html`<li>${f}</li>`)}</ul></div>
</div></section>
${w.stack.length ? html`<section class="band-sm soft"><div class="wrap stack" style="gap:16px"><h2 style="font-size:21px">Tech stack</h2><div class="chips">${w.stack.map(t => techChip(t))}</div></div></section>` : ''}
<section class="band"><div class="wrap"><h2 style="margin-bottom:22px">Next project</h2><div class="grid g2">${caseCard(next)}</div></div></section>`;
  const cw = { '@context': 'https://schema.org', '@type': 'CreativeWork', name: w.name, description: w.summary, url: company.siteUrl + path, creator: { '@id': company.siteUrl + '/#org', '@type': 'Organization', name: company.name, url: company.siteUrl + '/' }, ...(w.soon ? {} : { about: { '@type': 'WebSite', name: w.name, url: w.url } }) };
  return page({ title: w.metaTitle, description: w.metaDesc, path, body, schema: [cw, crumbSchema(bc)], ogImage: w.cover });
}

// ---------- Industries ----------
function industriesPage() {
  const body = html`
<section class="page-hero"><div class="wrap">${crumbs([['Home', '/'], ['Industries', '/industries']])}<h1>Industries we serve</h1><p class="lead">Every industry has its own customers, rules and risks. We learn yours first, then build.</p></div></section>
<section class="band" aria-labelledby="ind-h"><h2 id="ind-h" class="sr-only">Industries</h2><div class="wrap grid g3">
${industries.map(i => { const w = i.work && work.find(x => x.slug === i.work); return html`<div class="card card-ico" id="${indId(i.name)}">${icon(INDUSTRY[i.name] || 'briefcase', { tone: 'green' })}<h3>${i.name}</h3><ul class="checklist" style="grid-template-columns:1fr;font-size:16px">${i.items.map(x => html`<li>${x}</li>`)}</ul>${w ? html`<a class="more" href="/work/${w.slug}">See ${w.name} →</a>` : ''}</div>`; })}
<div class="card" style="background:var(--gold);border-color:var(--gold)"><h3>Don't see yours?</h3><p>We take on any industry. Tell us about your business.</p><a class="btn btn-outline" href="/start-a-project" style="align-self:flex-start">Start a project</a></div>
</div></section>`;
  return page({ title: 'Industries We Serve | Maple Journey Technologies', description: 'Software, apps and marketing for fintech, e-commerce, recruitment, legal, travel, education, health, real estate, media, government and startups.', path: '/industries', body });
}

// ---------- Process ----------
const processFaq = [
  { q: 'How long does a project take?', a: "It depends on scope. A business website often takes a few weeks; a custom platform or app takes longer. You'll get a timeline with milestones in your proposal." },
  { q: 'How much does it cost?', a: "Every project is quoted after a short discovery call so you only pay for what you need. Tell us your budget range in the project form and we'll suggest what fits." },
  { q: 'Do I own the code?', a: 'Yes. On final payment, the code, designs and accounts are yours.' },
  { q: 'Do you sign NDAs?', a: 'Yes, before we see anything confidential.' },
  { q: 'Can you work with my existing team or code?', a: 'Yes. We can join an existing project, audit your code, or take it over.' },
  { q: 'What time zone do you work in?', a: 'We agree overlap hours with you at the start of the project, wherever you are.' },
  { q: 'What happens after launch?', a: 'You can take it from there, or keep us on a care plan for hosting, updates and fixes.' }
];
function processPage() {
  const body = html`
<section class="page-hero"><div class="wrap">${crumbs([['Home', '/'], ['Process', '/process']])}<h1>How we work</h1><p class="lead">Six clear stops from idea to launch. You know what's happening, what's next, and what you'll get at every step.</p></div></section>
<section class="band"><div class="wrap" style="max-width:960px"><ol class="route-v">${stops.map(s => html`<li class="step"><i class="crest" aria-hidden="true">${icon(STOP[s.name], { badge: false, size: 22 })}<b>${String(stops.indexOf(s) + 1).padStart(2, '0')}</b></i><div><h2 style="font-size:21px">${s.name}</h2><div class="cols"><div><p class="label">What happens</p><p>${s.what}</p></div><div><p class="label">You get</p><p>${s.get}</p></div></div></div></li>`)}</ol></div></section>
<section class="band soft"><div class="wrap"><h2 style="margin-bottom:22px">Work with us your way</h2><div class="grid g4">${models.map(m => html`<div class="card"><h3>${m.t}</h3><p class="muted">${m.d}</p></div>`)}</div></div></section>
<section class="band"><div class="wrap grid g2" style="gap:56px">
  <div class="stack"><h2>How we communicate</h2><ul class="checklist" style="grid-template-columns:1fr"><li>One point of contact for your project</li><li>Weekly demo and written update</li><li>Shared chat (WhatsApp or Slack) for quick questions</li><li>Shared project board so you can see every task</li></ul></div>
  <div class="stack"><h2>Questions</h2>${faqBlock(processFaq)}</div>
</div></section>`;
  return page({ title: 'How We Work | Our Process | Maple Journey Technologies', description: 'From discovery to launch and support: see how Maple Journey plans, designs, builds and delivers your project, with weekly updates.', path: '/process', body, schema: [faqSchema(processFaq)] });
}

// ---------- Agencies ----------
const agencyFaq = [
  { q: 'Will you contact our client directly?', a: 'No. We only speak to your client if you ask us to, and then under your brand.' },
  { q: 'Can you join calls as part of our team?', a: 'Yes. We join as part of your team, under your brand and, if you prefer, your email.' },
  { q: 'Who owns the work?', a: 'Your agency and your client, once the work is paid for. We keep no rights to reuse it.' }
];
function agenciesPage() {
  const body = html`
<section class="dark band"><div class="wrap">${crumbs([['Home', '/'], ['For agencies', '/agencies']])}<h1 style="color:#fff">Your extra development team</h1><p class="lead" style="margin-top:18px">Win more work without hiring. We build under your brand, to your standards, and your client never needs to know we exist.</p><div class="btns" style="margin-top:28px"><a class="btn btn-white btn-lg" href="/start-a-project?type=agency">Talk to us about white-label</a></div></div></section>
<section class="band"><div class="wrap"><h2 style="margin-bottom:22px">What we take on</h2><div class="grid g4">
<div class="card card-ico">${icon('layers')}<h3>Overflow projects</h3><p class="muted">When your team is full, we deliver.</p></div>
<div class="card card-ico">${icon('hammer')}<h3>Full builds</h3><p class="muted">Websites, web apps, mobile apps and platforms from scratch.</p></div>
<div class="card card-ico">${icon('wallet')}<h3>Specialist work</h3><p class="muted">Payments, mobile money, bots, AI and integrations.</p></div>
<div class="card card-ico">${icon('wrench')}<h3>Maintenance</h3><p class="muted">Ongoing updates and fixes for your client sites.</p></div>
</div></div></section>
<section class="band soft"><div class="wrap grid g2" style="gap:56px">
<div class="stack"><h2>How it works</h2><ol style="padding-left:22px;display:flex;flex-direction:column;gap:10px"><li>You send the brief, or bring us into a call under your brand.</li><li>We send a quote and timeline.</li><li>We both sign an NDA and a short agreement.</li><li>We build; you present to your client.</li><li>We hand over cleanly and support as needed.</li></ol></div>
<div class="stack"><h2>Our promises</h2><ul class="checklist" style="grid-template-columns:1fr"><li>NDA by default</li><li>Your brand only</li><li>No contact with your client unless you ask</li><li>Clean code and documentation</li><li>Clear pricing that protects your margin</li></ul></div>
</div></section>
<section class="band"><div class="wrap" style="max-width:880px"><h2 style="margin-bottom:24px">Questions</h2>${faqBlock(agencyFaq)}</div></section>`;
  return page({ title: 'White-Label Development for Agencies | Maple Journey', description: 'Your extra development team. White-label web, mobile, fintech and AI development under your brand, with NDA by default.', path: '/agencies', body, schema: [faqSchema(agencyFaq)] });
}

// ---------- About ----------
function aboutPage() {
  const initials = n => n.split(' ').filter(Boolean).map(p => p[0]).slice(0, 2).join('');
  const body = html`
<section class="page-hero"><div class="wrap">${crumbs([['Home', '/'], ['About', '/about']])}<h1>About Maple Journey Technologies</h1><p class="lead">We design, build and run software for businesses anywhere, and we run our own live products too. We are the tech company of <a href="/group">${parent.name}</a>.</p></div></section>
<section class="band"><div class="wrap grid g2" style="gap:56px;align-items:center">
<div class="stack"><h2>Our story</h2><p>Maple Journey started with a simple idea: the best way to prove you can build is to build. Our team built our own product, <a href="/work/ultra-blaze">Ultra Blaze</a>, a live delivery store with its own Telegram ordering bot. Today we bring that same hands-on experience to businesses around the world, from first sketch to live product and beyond.</p></div>
<img src="/img/hero-leaf.svg" alt="" width="600" height="560" loading="lazy">
</div></section>
<section class="band soft"><div class="wrap"><h2 style="margin-bottom:22px">What we stand for</h2><div class="grid g4">
<div class="card card-ico">${icon('handshake')}<h3>Honest pricing</h3><p class="muted">A written quote before work starts. If the scope changes, you see the new price before we build it.</p></div>
<div class="card card-ico">${icon('zap')}<h3>Weekly progress</h3><p class="muted">A working demo every week and a short written update you can forward.</p></div>
<div class="card card-ico">${icon('key')}<h3>Owner-minded</h3><p class="muted">We run our own products, like Ultra Blaze, so we build what we'd want to maintain.</p></div>
<div class="card card-ico">${icon('shield')}<h3>Built to hand over</h3><p class="muted">Clean, documented code, and a full handover of code, accounts and logins at the end.</p></div>
</div></div></section>
<section class="band"><div class="wrap"><h2 style="margin-bottom:22px">The team</h2><div class="grid g3">${team.map(t => html`<div class="card" style="flex-direction:row;align-items:center;gap:18px"><span class="avatar" aria-hidden="true">${initials(t.name)}</span><div><h3>${t.name}</h3>${t.role ? html`<p class="muted">${t.role}</p>` : ''}</div></div>`)}</div></div></section>
`;
  return page({ title: 'About Maple Journey Technologies', description: 'Maple Journey Technologies is a full-service digital studio building software, apps and marketing for clients worldwide.', path: '/about', body , schema: [{ '@context': 'https://schema.org', '@type': 'AboutPage', name: 'About Maple Journey Technologies', url: company.siteUrl + '/about', about: { '@id': company.siteUrl + '/#org' } }] });
}

// ---------- Group (parent company) ----------
function groupPage() {
  const initials = n => n.split(' ').filter(Boolean).map(p => p[0]).slice(0, 2).join('');
  const bc = [['Home', '/'], ['Group', '/group']];
  const body = html`
<section class="band group-hero"><div class="wrap">${crumbs(bc)}<h1>${parent.name}</h1><p class="lead">${parent.line}</p></div></section>
<section class="band" aria-labelledby="cos-h"><div class="wrap"><h2 id="cos-h" style="margin-bottom:22px">Our companies</h2><div class="grid g2">${parent.companies.map(coCard)}</div></div></section>
<section class="band soft" aria-labelledby="gw-h"><div class="wrap"><div class="sec-head"><div class="stack"><h2 id="gw-h">Our work</h2><p class="lead">Every product and website built across the group.</p></div><a class="more" href="/work">All work →</a></div>${showcase('group-work')}</div></section>
<section class="band" aria-labelledby="lead-h"><div class="wrap"><h2 id="lead-h" style="margin-bottom:22px">Leadership</h2><div class="grid g3">${team.map(t => html`<div class="card" style="flex-direction:row;align-items:center;gap:18px"><span class="avatar" aria-hidden="true">${initials(t.name)}</span><div><h3>${t.name}</h3>${t.role ? html`<p class="muted">${t.role}</p>` : ''}</div></div>`)}</div></div></section>`;
  const org = { '@context': 'https://schema.org', '@type': 'Organization', '@id': company.siteUrl + '/group#org', name: parent.name, alternateName: parent.short, description: parent.line, url: company.siteUrl + '/group', subOrganization: [{ '@type': 'Organization', '@id': company.siteUrl + '/#org', name: company.name, url: company.siteUrl }] };
  return page({ title: parent.name + ' | Maple Journey', description: `${parent.name} is the parent company behind Maple Journey Technologies. See our companies, our work and our leadership.`, path: '/group', body, schema: [org, crumbSchema(bc)] });
}

// ---------- Legal ----------
function legal(kind) {
  const updated = '30 November 2026';
  const who = html`<p>${company.name} ("we", "us") is a full-service digital studio.${company.email ? html` Contact us at <a href="mailto:${company.email}">${company.email}</a>.` : ''}</p>`;
  const docs = {
    privacy: { title: 'Privacy Policy', body: html`${who}
<h2>What we collect</h2><ul><li>What you send us through our forms: your name, email, phone or WhatsApp number, company, country and project details.</li><li>Basic technical data needed to run and protect the site, such as a one-way hashed IP address used to stop spam.</li><li>Analytics data, only if you accept analytics cookies.</li></ul>
<h2>Why we use it</h2><p>To reply to your enquiry, prepare proposals, deliver work you ask for, and keep the site secure. We do not sell your information.</p>
<h2>Visit counting</h2><p>To see how many people visit and which pages are useful, our own server counts page visits anonymously. It uses no cookies and stores no IP addresses: each visitor gets a random code that changes every day, and we record only the page, the website or campaign that sent you, your device type (phone or computer) and the region set in your browser’s language. This data is never shared or sold and is deleted after about a year.</p><h2>Who we share it with</h2><p>Only service providers that help us run the site and reply to you (for example hosting, email and analytics providers), under their own security commitments.</p>
<h2>Where it is stored</h2><p>Our providers may store data in other countries. We choose reputable providers and limit what we share.</p>
<h2>How long we keep it</h2><p>Enquiries are kept for up to 24 months unless you become a client, then for as long as needed for the work and our legal obligations.</p>${require('../content/drive').live() ? raw('<p>Driver applications sent on the <a href="/drive">drivers page</a> are different: we pass them straight to the company named there and keep no copy.</p>') : ''}${require('../content/starts').listed() ? (K => html`<p>${require('../content/starts').NAME} (<a href="/100">maplejourney.tech/100</a>) has shorter times. The list deletes itself ${K.told} days after we’ve told you it’s open. An application is deleted ${K.no} days after a “not this time”. Every email we send about it has a link to delete what we have.</p>`)(require('../lib/store-starts').KEEP) : ''}
<h2>Your rights</h2><p>You can ask to see, correct or delete the information we hold about you by contacting us. We handle personal information in line with applicable data-protection laws.</p>
<h2>Cookies</h2><p>See our <a href="/cookies">Cookie Policy</a>.</p>` },
    terms: { title: 'Terms of Use', body: html`${who}
<h2>Using this website</h2><p>You may use this site to learn about our services and contact us. Please don't misuse it, attempt to break its security, or send spam through its forms.</p>
<h2>No contract from the website</h2><p>Information on this site is not an offer. Project terms, prices and timelines are set out in a written proposal or agreement for each project.</p>
<h2>Our content</h2><p>Text, designs and graphics on this site belong to ${company.name} unless stated otherwise. Product names and live sites shown in our work belong to their owners.</p>
<h2>Links to other sites</h2><p>We are not responsible for the content of websites we link to.</p>
<h2>Liability</h2><p>The site is provided as is. To the extent the law allows, we are not liable for losses arising from use of this website.</p>
<h2>Changes</h2><p>We may update these terms; the date below shows the latest version.</p>` },
    cookies: { title: 'Cookie Policy', body: html`${who}
<h2>Essential cookies</h2><p>The admin area uses a secure session cookie so team members stay signed in. We store your cookie choice so we don't ask again.</p>
<h2>Visit counting</h2><p>Our own anonymous visit counter (see the privacy policy) uses no cookies at all.</p><h2>Analytics cookies</h2><p>If enabled, we use Google Analytics to understand which pages are useful. These only load after you click Accept on the cookie notice.</p>
<h2>Changing your choice</h2><p>Clear this site's cookies in your browser to see the notice again.</p>` }
  };
  const d = docs[kind];
  const body = html`<section class="page-hero"><div class="wrap"><h1>${d.title}</h1><p class="muted" style="margin-top:12px">Last updated ${updated}</p></div></section><section class="band"><div class="wrap prose">${d.body}</div></section>`;
  return page({ title: `${d.title} | Maple Journey Technologies`, description: ({ privacy: 'How Maple Journey Technologies collects, uses and protects the personal information you share through our website and forms.', terms: 'The terms that apply when you use the Maple Journey Technologies website, including content, links and intellectual property.', cookies: 'Which cookies the Maple Journey Technologies website uses, why we use them, and how to control them in your browser.' })[kind], path: '/' + kind, body });
}

function notFound() {
  const body = html`<section class="band"><div class="wrap stack" style="align-items:flex-start;gap:20px"><h1>We couldn't find that page.</h1><p class="lead">It may have moved. Try one of these:</p><div class="btns"><a class="btn btn-primary" href="/">Home</a><a class="btn btn-outline" href="/services">Services</a><a class="btn btn-outline" href="/work">Our work</a><a class="btn btn-outline" href="/start-a-project">Start a project</a></div></div></section>`;
  return page({ title: 'Page not found | Maple Journey Technologies', description: 'Page not found.', path: '/404', body, noindex: true });
}

module.exports = { home, servicesHub, servicePage, workIndex, caseStudy, industriesPage, processPage, agenciesPage, aboutPage, groupPage, legal, notFound, crumbs, svc };

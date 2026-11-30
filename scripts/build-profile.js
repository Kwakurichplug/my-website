'use strict';
// Builds public/company-profile.pdf from the same content the website uses.
// Facts (email, WhatsApp, team roles, stacks) come from env vars, exactly like the
// site: anything not set is left out. Re-run after changing content or env:
//   SITE_URL=https://yourdomain.com COMPANY_EMAIL=... node scripts/build-profile.js
// Needs Playwright + Chromium (dev only, not a runtime dependency).
const fs = require('fs');
const path = require('path');
const S = require('../content/site');
const { esc } = require('../lib/html');
const { logo } = require('../lib/tech');

const ROOT = path.join(__dirname, '..');
const img = f => 'data:' + (f.endsWith('.svg') ? 'image/svg+xml' : 'image/png') + ';base64,' + fs.readFileSync(path.join(ROOT, 'public', f)).toString('base64');
const e = v => esc(String(v ?? ''));
const C = S.company;
const site = C.siteUrl.replace(/^https?:\/\//, '');
const year = new Date().getFullYear();
const svc = slug => S.services.find(s => s.slug === slug);
const groupOf = id => ({ ...S.groups.find(g => g.id === id), items: S.services.filter(s => s.group === id) });
const LOGO = img('img/logo.svg');
// Lucide icons (ISC licence), inlined as SVG. Thin, even strokes for a clean look.
const LUCIDE = path.join(ROOT, 'node_modules', 'lucide-static', 'icons');
const ico = (name, cls = '') => {
  const svg = fs.readFileSync(path.join(LUCIDE, name + '.svg'), 'utf8').replace(/<!--.*?-->/s, '')
    .replace(/class="[^"]*"/, '').replace(/width="24"/, '').replace(/height="24"/, '').replace(/stroke-width="2"/, 'stroke-width="1.6"');
  return `<span class="ic ${cls}">${svg.trim()}</span>`;
};
const I = {
  svc: { 'custom-software-development': 'code-xml', 'web-development': 'globe', 'mobile-app-development': 'smartphone', 'ecommerce-development': 'shopping-cart', 'fintech-payment-integration': 'wallet', 'api-integration': 'plug', 'chatbots-telegram-whatsapp': 'message-circle', 'ui-ux-design': 'pen-tool', 'branding-logo-design': 'palette', 'product-prototyping': 'layers', 'ai-chatbots-assistants': 'bot', 'ai-automation': 'zap', 'ai-content-product-photos': 'image', seo: 'search', 'social-media-marketing': 'megaphone', 'ppc-advertising': 'target', 'content-video-ads': 'video', 'cloud-hosting-devops': 'cloud', 'maintenance-support': 'wrench', 'dedicated-developers': 'users' },
  group: { build: 'code-xml', design: 'pen-tool', ai: 'sparkles', grow: 'trending-up', run: 'server' },
  ind: { 'Fintech & payments': 'wallet', 'E-commerce & delivery': 'truck', 'HR & recruitment': 'briefcase', 'Legal & immigration': 'scale', 'Travel & logistics': 'plane', 'Education & e-learning': 'graduation-cap', 'Health & wellness': 'heart-pulse', 'Real estate': 'house', 'Media & entertainment': 'clapperboard', 'Government & NGOs': 'landmark', Startups: 'rocket' },
  stop: { Discover: 'compass', Plan: 'clipboard-list', Design: 'pen-tool', Build: 'hammer', Launch: 'rocket', Support: 'life-buoy' },
  values: ['handshake', 'zap', 'key-round', 'shield-check'],
  whys: ['wallet', 'users', 'earth', 'key-round'],
  models: ['file-check', 'repeat', 'user-round', 'briefcase'],
  contact: { Website: 'globe', 'Start a project': 'send', Email: 'mail', WhatsApp: 'whatsapp', 'Book a call': 'calendar', Hours: 'clock', LinkedIn: 'linkedin' }
};
// Real screenshots of the live sites (captured into assets/profile/).
const SHOT = n => 'data:image/jpeg;base64,' + fs.readFileSync(path.join(ROOT, 'assets', 'profile', n + '.jpg')).toString('base64');
const SHOT_KEY = { surepay: 'surepay', 'ultra-blaze': 'ultrablaze' };
const mockup = (key, host, cls = '') => `<div class="mock ${cls}">
  <div class="browser"><div class="bar"><i></i><i></i><i></i><span>${e(host)}</span></div><img src="${SHOT(key + '-desktop')}" alt=""></div>
  <div class="phone"><img src="${SHOT(key + '-mobile')}" alt=""></div>
</div>`;
const LOGO_W = img('img/logo-white.svg');

// Copy below is taken from the live site (About, Agencies pages) — no new claims.
const values = [
  ['Honest pricing', 'A written quote before work starts. If the scope changes, you see the new price before we build it.'],
  ['Weekly progress', 'A working demo every week and a short written update you can forward.'],
  ['Owner-minded', "We run SurePay and Ultra Blaze ourselves, so we build what we'd want to maintain."],
  ['Built to hand over', 'Clean, documented code, and a full handover of code, accounts and logins at the end.']
];
const agency = {
  take: [['Overflow projects', 'When your team is full, we deliver.'], ['Full builds', 'Websites, web apps, mobile apps and platforms from scratch.'], ['Specialist work', 'Payments, mobile money, bots, AI and integrations.'], ['Maintenance', 'Ongoing updates and fixes for your client sites.']],
  how: ['You send the brief, or bring us into a call under your brand.', 'We send a quote and timeline.', 'We both sign an NDA and a short agreement.', 'We build; you present to your client.', 'We hand over cleanly and support as needed.'],
  promises: ['NDA by default', 'Your brand only', 'No contact with your client unless you ask', 'Clean code and documentation', 'Clear pricing that protects your margin']
};

const contactRows = [
  ['Website', `<a href="${e(C.siteUrl)}">${e(site)}</a>`],
  ['Start a project', `<a href="${e(C.siteUrl)}/start-a-project">${e(site)}/start-a-project</a>`],
  C.email && ['Email', `<a href="mailto:${e(C.email)}">${e(C.email)}</a>`],
  C.whatsapp && ['WhatsApp', `<a href="https://wa.me/${e(C.whatsapp)}">${e(C.whatsappDisplay)}</a>`],
  C.bookingUrl && ['Book a call', `<a href="${e(C.bookingUrl)}">${e(C.bookingUrl.replace(/^https?:\/\//, ''))}</a>`],
  C.hours && ['Hours', e(C.hours)],
].filter(Boolean);
// Social profiles with official brand marks (only those set in env)
const SOC = require('../lib/social');
const socialRow = SOC.list(C.socials).length ? `<div class="psoc">${SOC.list(C.socials).map(x => `<a href="${e(x.url)}" style="--brand:${x.hex}">${SOC.svg(x.key, 15, '#fff')}<span>${e(x.url.replace(/^https?:\/\/(www\.)?/, ''))}</span></a>`).join('')}</div>` : '';

// ---------- page builders ----------
// Each interior page: running header, big faint section number, footer with page no.
const pages = [];
const sections = [];
function interior(sec, kicker, body, { secno = true } = {}) {
  const n = pages.length + 1;
  if (sec && !sections.find(s => s.no === sec.no)) sections.push({ ...sec, page: n });
  pages.push(`<section class="page">
  <header class="run"><img src="${LOGO}" alt=""><span>${sec ? `${sec.no} · ${e(sec.name)}` : ''}</span></header>
  ${sec && secno ? `<div class="secno">${sec.no}</div>` : ''}
  <div class="kicker">${e(kicker)}</div>
  ${body}
  <footer class="foot"><span>Maple Journey Technologies · Company profile ${year}</span><span>${e(site)}</span><span class="pn">${String(n).padStart(2, '0')}</span></footer>
</section>`);
}
const raw = h => pages.push(h);

const SEC = {
  about: { no: '01', name: 'About us' },
  why: { no: '02', name: 'Why Maple Journey' },
  services: { no: '03', name: 'Services' },
  work: { no: '04', name: 'Our work' },
  process: { no: '05', name: 'How we work' },
  engage: { no: '06', name: 'Working together' },
  industries: { no: '07', name: 'Industries & team' },
  tech: { no: '08', name: 'Tech stack' }
};

// Cover
raw(`<section class="page cover-page">
  <img class="leaf" src="${img('img/leaf.svg')}" alt="">
  <img class="logo" src="${LOGO_W}" alt="Maple Journey Technologies">
  ${mockup('maple', site, 'on-red')}
  <div class="mid">
    <span class="tag">Company profile · ${year}</span>
    <h1>We build anything digital. For anyone, anywhere.</h1>
    <p class="sub">Software, apps, websites, AI and marketing — for clients worldwide.</p>
  </div>
  <div class="bottom"><span>Software · Apps · AI · Marketing</span><span>${e(site)}</span></div>
</section>`);

// Contents placeholder (filled once page numbers are known)
const TOC_INDEX = pages.length;
raw('');

// About
interior(SEC.about, 'About us', `
  <h2>The best way to prove you can build is to build.</h2>
  <p class="lead">Maple Journey Technologies designs, builds and runs software for businesses anywhere — and we run our own live products too.</p>
  <div class="cols c-62">
    <div>
      <h3>Our story</h3>
      <p>Maple Journey started with a simple idea: the best way to prove you can build is to build. Our team built and launched our own products — SurePay, a mobile-money escrow platform, and Ultra Blaze, a delivery store with its own Telegram ordering bot.</p>
      <p>Today we bring that same hands-on experience to businesses around the world, from first sketch to live product and beyond. We take on any digital job, of any size, from any country: custom software, websites, mobile apps, e-commerce, payments and fintech, bots, AI and automation, UI/UX and branding, SEO, social media, paid ads, hosting and ongoing support.</p>
    </div>
    <img class="illus" src="${img('img/hero-leaf.svg')}" alt="">
  </div>
  <div class="quote">Unlike agencies that only show promises, we show products we've built and run ourselves.</div>
  <h3>What we stand for</h3>
  <div class="grid4">${values.map(([t, d], i) => `<div class="vcard">${ico(I.values[i])}<h4>${t}</h4><p>${d}</p></div>`).join('')}</div>
`);

// Why us
interior(SEC.why, 'Why Maple Journey', `
  <h2>Proof, not promises.</h2>
  <p class="lead">Four reasons clients choose to build and grow with us.</p>
  <div class="stat">
    <div><b>${S.services.length}</b><span>services across build, design, AI, growth and support</span></div>
    <div><b>${S.work.length}</b><span>live products we built and run ourselves</span></div>
    <div><b>${S.industries.length}</b><span>industries we design and build for</span></div>
    <div><b>${S.stops.length}</b><span>clear delivery steps, from first call to growth</span></div>
  </div>
  <div class="whys">${S.whys.map((w, i) => `<div class="why">${ico(I.whys[i], 'lg')}<div><h3>${e(w.t)}</h3><p>${e(w.d)}</p></div></div>`).join('')}</div>
  <div class="band-dark"><div><b>Your hours, agreed upfront.</b><br>We agree overlap hours at the start, so you get answers during your working day.</div><img src="${img('img/hero-devices.svg')}" alt=""></div>
`);

// Services
const svcBlock = g => `<div class="sg"><div class="sg-head">${ico(I.group[g.id], 'solid')}<h3>${e(g.name)}</h3><p>${e(g.line)}</p></div>
  <div class="sg-list">${g.items.map(s => `<div class="si">${ico(I.svc[s.slug])}<div><h4>${e(s.name)}</h4><p>${e(s.intro)}</p></div></div>`).join('')}</div></div>`;
interior(SEC.services, 'Services', `
  <h2>One team for everything digital.</h2>
  <p class="lead">Strategy, design, development, launch and marketing under one roof — with one point of contact.</p>
  <div class="overview">${S.groups.map(g => `<div>${ico(I.group[g.id])}<b>${e(g.name)}</b><span>${e(g.card)}</span></div>`).join('')}</div>
  ${svcBlock(groupOf('build'))}
`);
interior(SEC.services, 'Services, continued', `<div class="tight">${['design', 'ai', 'grow', 'run'].map(id => svcBlock(groupOf(id))).join('')}</div>`, { secno: false });

// Spotlight: payments & fintech
const fx = svc('fintech-payment-integration');
interior(SEC.services, 'Spotlight · Payments & fintech', `
  <h2 class="with-ic">${ico('wallet', 'solid xl')}${e(fx.name)}</h2>
  <p class="lead">${e(fx.intro)}</p>
  <div class="cols">
    <div><h3>Who it's for</h3><p>${e(fx.who)}</p><h3>What you get</h3><p>${e(fx.get)}</p>
      <div class="note"><b>Built by a team that runs payments.</b> SurePay, our mobile-money escrow platform, is live at surepayghana.com.</div></div>
    <div class="panel"><h3>What's included</h3><ul class="ticks">${fx.included.map(x => `<li>${e(x)}</li>`).join('')}</ul></div>
  </div>
  ${fx.faq && fx.faq.length ? `<h3 style="margin-top:9mm">Common questions</h3><div class="faq">${fx.faq.slice(0, 3).map(f => `<div><b>${e(f.q)}</b><p>${e(f.a)}</p></div>`).join('')}</div>` : ''}
`);

// Services in detail: every service with its "what's included" list (from services.json)
const detailCard = sv => `<div class="dcard">
  <div class="dhead">${ico(I.svc[sv.slug])}<h4>${e(sv.name)}</h4></div>
  <p class="dintro">${e(sv.intro)}</p>
  <ul class="ticks dl">${sv.included.map(x => `<li>${e(x)}</li>`).join('')}</ul>
</div>`;
const groupHead = id => { const g = S.groups.find(x => x.id === id); return `<div class="dgroup">${ico(I.group[id], 'solid sm')}<b>${e(g.name)}</b><span>${e(g.line)}</span></div>`; };
const detailPage = (kicker, title, ids, skip = []) => interior(SEC.services, kicker, `
  <h2 class="dtitle">${title}</h2>
  ${ids.map(id => `${groupHead(id)}<div class="dgrid">${S.services.filter(x => x.group === id && !skip.includes(x.slug)).map(detailCard).join('')}</div>`).join('')}
`, { secno: false });
detailPage('Services in detail · Build', 'Build: what\'s included.', ['build'], ['fintech-payment-integration']);
detailPage('Services in detail · Design', 'Design: what\'s included.', ['design']);
detailPage('Services in detail · AI & Automation', 'AI and automation: what\'s included.', ['ai']);
detailPage('Services in detail · Grow', 'Grow: what\'s included.', ['grow']);
detailPage('Services in detail · Run', 'Run: what\'s included.', ['run']);

// Case studies
S.work.forEach(w => interior(SEC.work, `Our work · ${w.industry}`, `
  <h2>${e(w.name)}</h2>
  <p class="lead">${e(w.summary)}</p>
  ${mockup(SHOT_KEY[w.slug], w.url.replace(/^https?:\/\//, ''), 'short')}
  <div class="cols">
    <div><h3>The challenge</h3><p>${e(w.challenge)}</p><h3>What we built</h3><p>${e(w.built)}</p>
      <h3>Services delivered</h3><div class="chips">${w.services.map(svc).filter(Boolean).map(s => `<span>${e(s.name)}</span>`).join('')}</div>
      ${w.parts && w.parts.length ? `<h3>Live architecture</h3><div class="chips arch">${w.parts.map(x => `<span>${ico(x.startsWith('Hosted') ? 'cloud' : /bot/i.test(x) ? 'bot' : /database|redis/i.test(x) ? 'database' : /api|service/i.test(x) ? 'server' : 'monitor', 'xs')}${e(x)}</span>`).join('')}</div>` : ''}</div>
    <div class="panel"><h3>Key features</h3><ul class="ticks">${w.features.map(f => `<li>${e(f)}</li>`).join('')}</ul>
      <div class="meta"><div><b>Platform</b>${e(w.platform)}</div><div><b>Market</b>${e(w.country)}</div>${w.stack.length ? `<div><b>Stack</b>${e(w.stack.join(', '))}</div>` : ''}</div>
      <p class="live">Live at <a href="${e(w.url)}">${e(w.url.replace(/^https?:\/\//, ''))}</a></p></div>
  </div>
`));

// Process
interior(SEC.process, 'How we work', `
  <h2>Six clear steps, from first call to growth.</h2>
  <p class="lead">You always know what's happening, what's next and what you'll get.</p>
  <div class="steps">${S.stops.map((s, i) => `<div class="step"><div class="n">${ico(I.stop[s.name], 'lg solid')}<span>${String(i + 1).padStart(2, '0')}</span></div><div><h3>${e(s.name)} — ${e(s.line)}</h3><p>${e(s.what)}</p></div><div class="get"><small>You get</small>${e(s.get)}</div></div>`).join('')}</div>
`);

// Engagement + agencies
interior(SEC.engage, 'Working together', `
  <h2>Flexible ways to work with us.</h2>
  <p class="lead">Pick the model that fits your project, budget and team. You own everything — your code, your accounts, your data.</p>
  <div class="grid2">${S.models.map((m, i) => `<div class="card">${ico(I.models[i])}<h3>${e(m.t)}</h3><p>${e(m.d)}</p></div>`).join('')}</div>
  <div class="agency">
    <div class="ag-head"><span class="kicker" style="color:var(--gold)">For agencies</span><h3>Your extra development team</h3><p>Win more work without hiring. We build under your brand, to your standards, and your client never needs to know we exist.</p></div>
    <div class="ag-cols">
      <div><h4>What we take on</h4><ul>${agency.take.map(([t, d]) => `<li><b>${t}.</b> ${d}</li>`).join('')}</ul></div>
      <div><h4>How it works</h4><ol>${agency.how.map(x => `<li>${x}</li>`).join('')}</ol></div>
      <div><h4>Our promises</h4><ul class="ticks">${agency.promises.map(x => `<li>${x}</li>`).join('')}</ul></div>
    </div>
  </div>
`);

// Industries, tech, team
interior(SEC.industries, 'Who we work with', `
  <h2>Industries we serve.</h2>
  <div class="ind">${S.industries.map(x => `<div${x.work ? ' class="proof"' : ''}><h3>${ico(I.ind[x.name], 'sm')}${e(x.name)}</h3><p>${e(x.items.join(' · '))}</p>${x.work ? `<span class="pf">Proof: ${e(S.work.find(w => w.slug === x.work).name)}</span>` : ''}</div>`).join('')}</div>
  <h3 style="margin-top:10mm">The team</h3>
  <div class="team">${S.team.map(t => `<div><span class="av">${t.name.split(' ').map(p => p[0]).slice(0, 2).join('')}</span><div><b>${e(t.name)}</b>${t.role ? `<span>${e(t.role)}</span>` : ''}</div></div>`).join('')}</div>
`);

// Tech stack with brand logos
interior(SEC.tech, 'Technology', `
  <h2>Our tech stack.</h2>
  <p class="lead">The languages, platforms and tools we build with.</p>
  <div class="tstack">${S.techStack.map(g => `<div class="tg"><h4>${e(g.name)}</h4><div class="tchips">${g.items.map(t => `<span>${logo(t, 13, { inline: true })}${e(t)}</span>`).join('')}</div></div>`).join('')}</div>
`);

// Back cover
raw(`<section class="page back">
  <img class="leaf" src="${img('img/leaf.svg')}" alt="">
  <div class="kicker" style="color:var(--gold)">Let's talk</div>
  <h2>Have something to build or grow? Tell us about it.</h2>
  <p class="lead">${e(C.replyPromise)}</p>
  <table>${contactRows.map(([k, v]) => `<tr><td>${k === 'WhatsApp' ? `<span class="ic sm">${SOC.svg('whatsapp', 13, '#fff')}</span>` : ico(I.contact[k] || 'globe', 'sm')}${k}</td><td>${v}</td></tr>`).join('')}</table>
  ${socialRow}
  <a class="cta" href="${e(C.siteUrl)}/start-a-project">Start a project →</a>
  <div class="end"><img src="${LOGO_W}" alt="Maple Journey Technologies"><span>© ${year} Maple Journey Technologies</span></div>
</section>`);

// Contents
pages[TOC_INDEX] = `<section class="page">
  <header class="run"><img src="${LOGO}" alt=""><span>Contents</span></header>
  <div class="kicker">Inside</div>
  <h2>Contents</h2>
  <ol class="toc">${sections.map(s => `<li><span class="tn">${s.no}</span><span class="tt">${e(s.name)}</span><span class="dots"></span><span class="tp">${String(s.page).padStart(2, '0')}</span></li>`).join('')}</ol>
  <div class="glance">
    <h3>At a glance</h3>
    <div class="gl">
      <div><small>What we are</small>A full-service digital studio</div>
      <div><small>What we do</small>Software, apps, websites, payments, AI and marketing</div>
      <div><small>Who we serve</small>Businesses and agencies, anywhere in the world</div>
      <div><small>Our proof</small>${S.work.map(w => e(w.name)).join(' and ')} — products we built and run</div>
    </div>
  </div>
  <footer class="foot"><span>Maple Journey Technologies · Company profile ${year}</span><span>${e(site)}</span><span class="pn">02</span></footer>
</section>`;

const css = `
@page{size:A4;margin:0}
:root{--red:#D62828;--red-dark:#B21F1F;--red-50:#FDECEC;--green:#006B3F;--green-50:#E6F2EC;--gold:#F2B705;--ink:#14161A;--ink-2:#5B6270;--line:#E6E8EC;--bg-2:#F6F7F9}
*{box-sizing:border-box}
body{margin:0;font:400 10.2pt/1.55 Inter,system-ui,sans-serif;color:var(--ink);-webkit-print-color-adjust:exact;print-color-adjust:exact}
h1,h2,h3,h4{font-family:Montserrat,Inter,sans-serif;margin:0;letter-spacing:-.015em;line-height:1.15}
h2{font-size:24pt;font-weight:800;margin:3mm 0;max-width:150mm}
h3{font-size:11pt;font-weight:700;margin:5mm 0 2mm}
h4{font-size:9.8pt;font-weight:700;margin:0 0 1mm}
p{margin:0 0 2.4mm}
a{color:var(--red);text-decoration:none}
.page{width:210mm;height:297mm;padding:24mm 18mm 20mm;position:relative;overflow:hidden;page-break-after:always}
.page:last-child{page-break-after:auto}
.page>*{position:relative;z-index:1}
.page>.run,.page>.foot,.page>.secno,.page>.leaf{position:absolute}
.run{top:9mm;left:18mm;right:18mm;display:flex;justify-content:space-between;align-items:center;font:600 7.5pt/1 Inter;letter-spacing:.12em;text-transform:uppercase;color:var(--ink-2)}
.run img{height:7mm}
.secno{right:16mm;top:19mm;font:800 64pt/1 Montserrat;color:var(--red-50);z-index:0}
.kicker{font:600 8pt/1 Inter;letter-spacing:.14em;text-transform:uppercase;color:var(--red)}
.lead{font-size:12pt;color:var(--ink-2);max-width:155mm;margin-bottom:5mm}
.foot{left:18mm;right:18mm;bottom:9mm;display:flex;justify-content:space-between;font-size:7.5pt;color:var(--ink-2);border-top:1px solid var(--line);padding-top:2.5mm}
.foot .pn{font-weight:700;color:var(--ink)}
.cover-page{background:var(--red);color:#fff;padding:22mm 20mm;display:flex;flex-direction:column}
.cover-page .logo{width:92mm;filter:brightness(0) invert(1)}
.cover-page .mid{margin-top:auto}
.cover-page h1{font-size:36pt;font-weight:800;line-height:1.03;max-width:165mm;margin-top:7mm}
.cover-page .sub{font-size:14pt;opacity:.92;margin-top:5mm;max-width:140mm}
.cover-page .tag{display:inline-block;font:600 8.5pt/1 Inter;letter-spacing:.16em;text-transform:uppercase;border:1px solid rgba(255,255,255,.5);padding:2.5mm 4mm;border-radius:999px}
.cover-page .bottom{margin-top:14mm;padding-top:5mm;border-top:1px solid rgba(255,255,255,.3);display:flex;justify-content:space-between;font-size:9.5pt}
.leaf{right:-32mm;top:52mm;width:155mm;opacity:.12;z-index:0}
.back .leaf{opacity:.06;top:auto;bottom:-30mm}
.toc{list-style:none;padding:0;margin:8mm 0 0}
.toc li{display:flex;align-items:baseline;gap:5mm;padding:4.2mm 0;border-bottom:1px solid var(--line);font:600 14pt/1.2 Montserrat}
.toc .tn{color:var(--red);width:12mm;font-size:12pt}
.toc .dots{flex:1}
.toc .tp{font:500 11pt Inter;color:var(--ink-2)}
.glance{margin-top:12mm;background:var(--bg-2);border-radius:12px;padding:7mm}
.glance h3{margin-top:0}
.gl{display:grid;grid-template-columns:1fr 1fr;gap:5mm 8mm;font-weight:500}
.gl small,.get small{display:block;font:600 7.5pt/1 Inter;letter-spacing:.12em;text-transform:uppercase;color:var(--ink-2);margin-bottom:1.5mm}
.cols{display:grid;grid-template-columns:1fr 1fr;gap:9mm}
.c-62{grid-template-columns:1.6fr 1fr;align-items:center}
.illus{width:100%}
.grid2{display:grid;grid-template-columns:1fr 1fr;gap:4mm}
.grid4{display:grid;grid-template-columns:repeat(4,1fr);gap:3.5mm}
.card{border:1px solid var(--line);border-radius:10px;padding:4.5mm 5mm}
.card h3{margin-top:0}
.card p{color:var(--ink-2);margin:0;font-size:9.4pt}
.vcard{background:var(--bg-2);border-radius:10px;padding:4.5mm}
.vcard .vn{font:800 10pt Montserrat;color:var(--red)}
.vcard h4{margin-top:2mm;font-size:11pt}
.vcard p{font-size:8.8pt;color:var(--ink-2);margin:0}
.panel{background:var(--bg-2);border-radius:12px;padding:6mm}
.panel h3:first-child{margin-top:0}
.ticks{list-style:none;padding:0;margin:0}
.ticks li{padding-left:5mm;position:relative;margin:1.6mm 0}
.ticks li:before{content:"";position:absolute;left:0;top:.5em;width:2.2mm;height:2.2mm;border-radius:.6mm;background:var(--green)}
.quote{border-left:1.2mm solid var(--red);padding:2mm 0 2mm 6mm;margin:7mm 0 2mm;font:700 13.5pt/1.35 Montserrat;max-width:160mm}
.stat{display:grid;grid-template-columns:repeat(4,1fr);gap:4mm;margin:2mm 0 8mm}
.stat div{background:var(--red-50);border-radius:10px;padding:5mm}
.stat b{display:block;font:800 24pt/1 Montserrat;color:var(--red-dark);margin-bottom:2mm}
.stat span{font-size:8.6pt;color:var(--ink-2);line-height:1.35;display:block}
.why{display:grid;grid-template-columns:16mm 1fr;gap:4mm;padding:5mm 0;border-top:1px solid var(--line)}
.why .wn{font:800 20pt/1 Montserrat;color:var(--red)}
.why h3{margin:0 0 1.5mm;font-size:12.5pt}
.why p{color:var(--ink-2);margin:0}
.band-dark{margin-top:6mm;background:var(--ink);color:#fff;border-radius:14px;padding:6mm 7mm;display:grid;grid-template-columns:1fr 62mm;gap:6mm;align-items:center;font-size:10.5pt;line-height:1.5}
.band-dark img{width:100%;border-radius:8px;background:#fff}
.overview{display:grid;grid-template-columns:repeat(5,1fr);gap:3mm;margin-bottom:7mm}
.overview div{border-top:1mm solid var(--red);padding-top:2.5mm;font-size:8.4pt;color:var(--ink-2);line-height:1.4}
.overview b{display:block;font:700 10pt Montserrat;color:var(--ink);margin-bottom:1mm}
.sg{margin-bottom:9mm}
.sg-head{display:flex;align-items:baseline;gap:5mm;border-bottom:2px solid var(--ink);padding-bottom:2.5mm;margin-bottom:4mm}
.sg-head h3{margin:0;font-size:16pt;color:var(--red-dark);white-space:nowrap}
.sg-head p{margin:0;color:var(--ink-2);font-size:9.4pt}
.sg-list{display:grid;grid-template-columns:1fr 1fr;gap:4.5mm 7mm}
.tight{margin-top:4mm}.tight .sg{margin-bottom:6.5mm}
.si{padding-left:4mm;border-left:2px solid var(--red-50)}
.si p{margin:0;font-size:9pt;color:var(--ink-2);line-height:1.45}
.note{margin-top:5mm;background:var(--green-50);color:var(--green);border-radius:10px;padding:4.5mm;font-size:9.4pt}
.faq{display:grid;gap:3mm}
.faq div{border:1px solid var(--line);border-radius:10px;padding:4mm 5mm}
.faq p{margin:1mm 0 0;color:var(--ink-2)}

.meta{margin-top:5mm;font-size:9pt;display:grid;gap:1.5mm;border-top:1px solid var(--line);padding-top:4mm}
.meta b{display:inline-block;width:20mm;color:var(--ink-2);font-weight:600}
.live{margin-top:4mm;font-weight:600}
.chips{display:flex;flex-wrap:wrap;gap:1.6mm;margin-top:2mm}
.chips span{font-size:8.4pt;border:1px solid var(--line);border-radius:999px;padding:1mm 3mm;background:#fff}
.step{display:grid;grid-template-columns:15mm 1fr 50mm;gap:5mm;align-items:start;border-top:1px solid var(--line);padding:5mm 0}
.step .n{font:800 22pt/1 Montserrat;color:var(--red)}
.step h3{margin:0 0 1.5mm}
.step p{margin:0;color:var(--ink-2);font-size:9.4pt}
.step .get{background:var(--green-50);color:var(--green);border-radius:8px;padding:3mm 3.5mm;font-size:8.8pt;font-weight:500}
.step .get small{color:var(--green);opacity:.8}
.agency{margin-top:8mm;background:var(--ink);color:#fff;border-radius:14px;padding:7mm}
.ag-head h3{margin:2mm 0 1.5mm;font-size:15pt}
.ag-head p{color:#C9CDD4;margin-bottom:5mm;max-width:150mm}
.ag-cols{display:grid;grid-template-columns:1.2fr 1.2fr 1fr;gap:6mm;font-size:8.8pt;line-height:1.45}
.ag-cols h4{color:var(--gold);font-size:9pt;margin-bottom:2mm}
.ag-cols ul,.ag-cols ol{margin:0;padding-left:4mm;color:#E6E8EC}
.ag-cols li{margin:1.2mm 0}
.ag-cols .ticks{padding:0}
.ag-cols .ticks li:before{background:var(--gold)}
.ind{display:grid;grid-template-columns:repeat(3,1fr);gap:3mm;margin-top:3mm}
.ind div{border:1px solid var(--line);border-radius:8px;padding:3.2mm 4mm}
.ind .proof{border-color:var(--red);background:var(--red-50)}
.ind h3{margin:0 0 1mm;font-size:9.8pt}
.ind p{margin:0;font-size:8.3pt;color:var(--ink-2);line-height:1.4}
.ind .pf{display:inline-block;margin-top:1.5mm;font:600 7.5pt Inter;color:var(--red-dark);letter-spacing:.06em;text-transform:uppercase}
.team{display:grid;grid-template-columns:repeat(3,1fr);gap:3.5mm;margin-top:2mm}
.team>div{background:var(--bg-2);border-radius:10px;padding:4mm;display:flex;gap:3.5mm;align-items:center}
.team .av{flex:none;width:11mm;height:11mm;border-radius:50%;background:var(--red);color:#fff;display:grid;place-items:center;font:700 9pt Montserrat}
.team b{display:block;font-family:Montserrat;font-size:9.6pt;line-height:1.25}
.team span{font-size:8.6pt;color:var(--ink-2)}
.back{background:var(--ink);color:#fff;display:flex;flex-direction:column;padding-top:28mm}
.back h2{font-size:30pt;max-width:150mm;color:#fff}
.back .lead{color:#C9CDD4}
.back table{margin-top:8mm;border-collapse:collapse;font-size:11pt}
.back td{padding:3.2mm 8mm 3.2mm 0;border-bottom:1px solid rgba(255,255,255,.12)}
.back td:first-child{color:#C9CDD4;width:38mm}
.back a{color:#fff}
.back .cta{align-self:flex-start;margin-top:10mm;background:var(--red);color:#fff;font:600 12pt/1 Inter;padding:5mm 8mm;border-radius:8px}
.back .end{margin-top:auto;display:flex;justify-content:space-between;align-items:flex-end;font-size:8.5pt;color:#C9CDD4}
.back .end img{width:62mm}
.tstack{display:grid;grid-template-columns:repeat(3,1fr);gap:3.5mm;margin-top:3mm}
.tg{background:var(--bg-2);border-radius:10px;padding:4mm}
.tg h4{font:600 7.5pt/1 Inter;letter-spacing:.12em;text-transform:uppercase;color:var(--ink-2);margin-bottom:3mm}
.tchips{display:flex;flex-wrap:wrap;gap:1.8mm}
.tchips span{display:inline-flex;align-items:center;gap:1.6mm;background:#fff;border:1px solid var(--line);border-radius:999px;padding:1.1mm 2.6mm 1.1mm 2.2mm;font-size:8pt;font-weight:500}
.tchips svg{flex:none}
.chips.arch span{display:inline-flex;align-items:center;gap:1.4mm;padding-left:1.4mm}
.ic.xs{width:4.6mm;height:4.6mm;border-radius:1.2mm}.ic.xs svg{width:3mm;height:3mm}
.mock.short .browser img{aspect-ratio:16/6.4}
.mock.short .phone{width:28mm}
.mock.short{margin-bottom:3mm}
.psoc{display:flex;flex-wrap:wrap;gap:2.5mm;margin-top:7mm}
.psoc a{display:inline-flex;align-items:center;gap:2mm;padding:2mm 3.5mm 2mm 2.5mm;border-radius:999px;background:rgba(255,255,255,.07);border:1px solid rgba(255,255,255,.14);font-size:8.6pt;color:#fff}
.psoc svg{flex:none;width:6mm;height:6mm;padding:1.3mm;border-radius:50%;background:var(--brand)}
.dtitle{font-size:20pt;margin-bottom:4mm}
.dgroup{display:flex;align-items:center;gap:3mm;margin:3mm 0 3mm;padding-bottom:2mm;border-bottom:2px solid var(--ink)}
.dgroup b{font:700 12pt Montserrat;color:var(--red-dark)}
.dgroup span{font-size:8.6pt;color:var(--ink-2)}
.dgrid{display:grid;grid-template-columns:1fr 1fr;gap:3.5mm;margin-bottom:4mm}
.dcard{border:1px solid var(--line);border-radius:10px;padding:3.6mm 4mm;break-inside:avoid}
.dhead{display:flex;align-items:center;gap:2.6mm;margin-bottom:1.6mm}
.dhead h4{font-size:10.4pt;margin:0}
.dintro{font-size:8.6pt;color:var(--ink-2);line-height:1.42;margin-bottom:1.8mm}
.dl li{font-size:8.4pt;margin:.9mm 0;line-height:1.35}
/* icons */
.ic{display:inline-grid;place-items:center;flex:none;width:8.5mm;height:8.5mm;border-radius:2.4mm;background:var(--red-50);color:var(--red-dark)}
.ic svg{width:4.6mm;height:4.6mm}
.ic.sm{width:6mm;height:6mm;border-radius:1.8mm}.ic.sm svg{width:3.4mm;height:3.4mm}
.ic.lg{width:11mm;height:11mm;border-radius:3mm}.ic.lg svg{width:5.8mm;height:5.8mm}
.ic.xl{width:13mm;height:13mm;border-radius:3.4mm}.ic.xl svg{width:7mm;height:7mm}
.ic.solid{background:var(--red);color:#fff}
.sg-head{align-items:center}
.sg-head .ic{margin-right:-1mm}
.si{display:flex;gap:3.5mm;align-items:flex-start;padding-left:0;border-left:0}
.overview .ic{margin-bottom:2mm}
.overview div{border-top:0;padding-top:0}
.vcard .ic{margin-bottom:2.5mm;background:#fff}
.why{grid-template-columns:15mm 1fr;align-items:start}
.card .ic{margin-bottom:2.5mm}
.step .n{display:flex;flex-direction:column;gap:1.5mm;align-items:flex-start}
.step .n span{font:800 9pt/1 Montserrat;color:var(--red);letter-spacing:.06em}
.step{grid-template-columns:15mm 1fr 50mm}
.ind h3{display:flex;align-items:center;gap:2.2mm}
.ind .proof .ic{background:#fff}
.with-ic{display:flex;align-items:center;gap:4mm}
.back td:first-child{width:46mm}
.back td .ic{background:rgba(255,255,255,.08);color:#fff;margin-right:3mm;vertical-align:middle}
/* device mockups (real screenshots) */
.mock{position:relative;margin:0 0 5mm;padding-right:16mm}
.browser{border-radius:3mm;overflow:hidden;background:#fff;box-shadow:0 6mm 14mm rgba(20,22,26,.16),0 0 0 .3mm rgba(20,22,26,.08)}
.browser .bar{display:flex;align-items:center;gap:1.4mm;padding:1.8mm 3mm;background:#F1F2F4;border-bottom:.3mm solid var(--line)}
.browser .bar i{width:2mm;height:2mm;border-radius:50%;background:#D5D8DD}
.browser .bar i:nth-child(1){background:#FF5F57}.browser .bar i:nth-child(2){background:#FEBC2E}.browser .bar i:nth-child(3){background:#28C840}
.browser .bar span{margin:0 auto;font-size:6.5pt;color:var(--ink-2);background:#fff;border-radius:1.2mm;padding:.6mm 6mm}
.browser img{display:block;width:100%;aspect-ratio:16/9.2;object-fit:cover;object-position:top}
.phone{position:absolute;right:0;bottom:-5mm;width:34mm;padding:1.6mm;background:#14161A;border-radius:6mm;box-shadow:0 5mm 12mm rgba(20,22,26,.28)}
.phone img{display:block;width:100%;height:auto;border-radius:4.6mm}
.mock.on-red{margin:12mm 0 0;padding-right:20mm}
.mock.on-red .browser{box-shadow:0 8mm 20mm rgba(80,0,0,.35)}
.mock.on-red .phone{width:38mm;bottom:-8mm}
`;

const htmlDoc = `<!doctype html><html lang="en"><head><meta charset="utf-8">
<title>Maple Journey Technologies — Company Profile</title>
<link rel="preconnect" href="https://fonts.googleapis.com"><link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
<link href="https://fonts.googleapis.com/css2?family=Inter:wght@400;500;600;700&family=Montserrat:wght@600;700;800&display=swap" rel="stylesheet">
<style>${css}</style></head><body>${pages.join('\n')}</body></html>`;

(async () => {
  const out = process.argv[2] || path.join(ROOT, 'public', 'company-profile.pdf');
  if (process.env.PROFILE_HTML) fs.writeFileSync(process.env.PROFILE_HTML, htmlDoc);
  const { chromium } = require('playwright');
  const browser = await chromium.launch();
  const page = await browser.newPage();
  await page.setContent(htmlDoc, { waitUntil: 'networkidle' });
  await page.evaluate(() => document.fonts.ready);
  // Warn if any page's content runs into its footer.
  const over = await page.evaluate(() => [...document.querySelectorAll('.page')].map((p, i) => {
    const foot = p.querySelector('.foot');
    const limit = foot ? foot.getBoundingClientRect().top : p.getBoundingClientRect().bottom;
    const kids = [...p.children].filter(c => !c.matches('.run,.foot,.secno,.leaf'));
    const bottom = Math.max(...kids.map(c => c.getBoundingClientRect().bottom));
    return bottom > limit + 1 ? `page ${i + 1} overflows by ${Math.round(bottom - limit)}px` : null;
  }).filter(Boolean));
  if (over.length) console.warn('LAYOUT WARNING:', over.join('; '));
  await page.pdf({ path: out, format: 'A4', printBackground: true, preferCSSPageSize: true });
  await browser.close();
  console.log(`Wrote ${out} (${pages.length} pages)`);
})().catch(err => { console.error(err); process.exit(1); });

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

const ROOT = path.join(__dirname, '..');
const img = f => 'data:' + (f.endsWith('.svg') ? 'image/svg+xml' : 'image/png') + ';base64,' + fs.readFileSync(path.join(ROOT, 'public', f)).toString('base64');
const e = v => esc(String(v ?? ''));
const C = S.company;
const site = C.siteUrl.replace(/^https?:\/\//, '');
const year = new Date().getFullYear();

const byGroup = S.groups.map(g => ({ ...g, items: S.services.filter(s => s.group === g.id) }));
const contactRows = [
  ['Website', `<a href="${e(C.siteUrl)}">${e(site)}</a>`],
  ['Start a project', `<a href="${e(C.siteUrl)}/start-a-project">${e(site)}/start-a-project</a>`],
  C.email && ['Email', `<a href="mailto:${e(C.email)}">${e(C.email)}</a>`],
  C.whatsapp && ['WhatsApp', `<a href="https://wa.me/${e(C.whatsapp)}">${e(C.whatsappDisplay)}</a>`],
  C.bookingUrl && ['Book a call', `<a href="${e(C.bookingUrl)}">${e(C.bookingUrl.replace(/^https?:\/\//, ''))}</a>`],
  C.hours && ['Hours', e(C.hours)],
  C.socials.linkedin && ['LinkedIn', `<a href="${e(C.socials.linkedin)}">${e(C.socials.linkedin.replace(/^https?:\/\/(www\.)?/, ''))}</a>`]
].filter(Boolean);

const footer = n => `<div class="foot"><span>Maple Journey Technologies</span><span>${e(site)}</span><span>${n}</span></div>`;

const caseStudy = (w, n) => `
<section class="page">
  <div class="kicker">Our work · ${e(w.industry)}</div>
  <h2>${e(w.name)}</h2>
  <p class="lead">${e(w.summary)}</p>
  <img class="cover" src="${img(w.cover.slice(1))}" alt="${e(w.name)}">
  <div class="cols">
    <div><h3>The challenge</h3><p>${e(w.challenge)}</p><h3>What we built</h3><p>${e(w.built)}</p></div>
    <div class="panel"><h3>Key features</h3><ul class="ticks">${w.features.map(f => `<li>${e(f)}</li>`).join('')}</ul>
      <div class="meta"><div><b>Platform</b>${e(w.platform)}</div><div><b>Market</b>${e(w.country)}</div>${w.stack.length ? `<div><b>Stack</b>${e(w.stack.join(', '))}</div>` : ''}</div>
      <p class="live">Live at <a href="${e(w.url)}">${e(w.url.replace(/^https?:\/\//, ''))}</a></p></div>
  </div>
  ${footer(n)}
</section>`;

const htmlDoc = `<!doctype html><html lang="en"><head><meta charset="utf-8">
<title>Maple Journey Technologies — Company Profile</title>
<link rel="preconnect" href="https://fonts.googleapis.com"><link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
<link href="https://fonts.googleapis.com/css2?family=Inter:wght@400;500;600&family=Montserrat:wght@600;700;800&display=swap" rel="stylesheet">
<style>
@page{size:A4;margin:0}
:root{--red:#D62828;--red-dark:#B21F1F;--red-50:#FDECEC;--green:#006B3F;--green-50:#E6F2EC;--gold:#F2B705;--ink:#14161A;--ink-2:#5B6270;--line:#E6E8EC;--bg-2:#F6F7F9}
*{box-sizing:border-box}
body{margin:0;font:400 10.5pt/1.55 Inter,system-ui,sans-serif;color:var(--ink);-webkit-print-color-adjust:exact;print-color-adjust:exact}
h1,h2,h3{font-family:Montserrat,Inter,sans-serif;margin:0;letter-spacing:-.015em;line-height:1.12}
h2{font-size:26pt;font-weight:800;margin:4px 0 12px}
h3{font-size:11.5pt;font-weight:700;margin:16px 0 6px}
p{margin:0 0 8px}
a{color:var(--red);text-decoration:none}
.page{width:210mm;height:297mm;padding:20mm 18mm 22mm;position:relative;overflow:hidden;page-break-after:always}
.page:last-child{page-break-after:auto}
.kicker{font:600 8.5pt/1 Inter;letter-spacing:.12em;text-transform:uppercase;color:var(--red)}
.lead{font-size:12.5pt;color:var(--ink-2);max-width:150mm}
.foot{position:absolute;left:18mm;right:18mm;bottom:10mm;display:flex;justify-content:space-between;font-size:8pt;color:var(--ink-2);border-top:1px solid var(--line);padding-top:6px}
/* cover */
.cover-page{background:var(--red);color:#fff;padding:22mm 20mm;display:flex;flex-direction:column}
.cover-page .logo{width:95mm;filter:brightness(0) invert(1)}
.cover-page .mid{margin-top:auto}
.cover-page h1{font-size:40pt;font-weight:800;line-height:1.04;max-width:160mm}
.cover-page .sub{font-size:14pt;opacity:.92;margin-top:14px;max-width:140mm}
.cover-page .tag{display:inline-block;margin-top:28px;font:600 9pt/1 Inter;letter-spacing:.14em;text-transform:uppercase;background:rgba(255,255,255,.14);padding:9px 14px;border-radius:999px}
.cover-page .bottom{margin-top:40mm;display:flex;justify-content:space-between;align-items:flex-end;font-size:10pt;opacity:.95}
.cover-page>*:not(.leaf){position:relative;z-index:1}
.cover-page .leaf{z-index:0;position:absolute;right:-30mm;top:60mm;width:150mm;opacity:.13}
/* blocks */
.cols{display:grid;grid-template-columns:1fr 1fr;gap:10mm;margin-top:4mm}
.grid2{display:grid;grid-template-columns:1fr 1fr;gap:5mm}
.grid3{display:grid;grid-template-columns:repeat(3,1fr);gap:4mm}
.card{border:1px solid var(--line);border-radius:10px;padding:5mm}
.card h3{margin-top:0}
.card p{color:var(--ink-2);margin:0;font-size:9.8pt}
.panel{background:var(--bg-2);border-radius:12px;padding:6mm}
.panel h3:first-child{margin-top:0}
.ticks{list-style:none;padding:0;margin:0}
.ticks li{padding-left:16px;position:relative;margin:4px 0}
.ticks li:before{content:"";position:absolute;left:0;top:.52em;width:7px;height:7px;border-radius:2px;background:var(--green)}
.quote{border-left:4px solid var(--red);padding:3mm 0 3mm 6mm;margin:8mm 0;font:600 13pt/1.4 Montserrat;color:var(--ink)}
.stat{display:flex;gap:5mm;margin-top:6mm}
.stat div{flex:1;background:var(--red-50);border-radius:10px;padding:5mm}
.stat b{display:block;font:800 18pt/1 Montserrat;color:var(--red-dark);margin-bottom:4px}
.stat span{font-size:9pt;color:var(--ink-2)}
.svc{display:grid;grid-template-columns:1fr 1fr;gap:4.5mm;margin-top:6mm}
.svc .g{border:1px solid var(--line);border-radius:10px;padding:4.5mm 5mm;break-inside:avoid}
.svc .g h3{margin:0 0 3px;color:var(--red-dark)}
.svc .g p{font-size:9pt;color:var(--ink-2);margin-bottom:6px}
.svc .g ul{margin:0;padding:0;list-style:none;display:flex;flex-wrap:wrap;gap:4px}
.svc .g li{font-size:8.6pt;background:var(--bg-2);border-radius:6px;padding:3px 7px}
.svc .g.wide{grid-column:span 2}
.cover{width:100%;height:76mm;object-fit:cover;border-radius:12px;margin:3mm 0 2mm;border:1px solid var(--line)}
.meta{margin-top:5mm;font-size:9pt;display:grid;gap:4px}
.meta b{display:inline-block;width:20mm;color:var(--ink-2);font-weight:600}
.live{margin-top:5mm;font-weight:600}
.steps{counter-reset:s;display:grid;gap:3.6mm;margin-top:6mm}
.step{display:grid;grid-template-columns:12mm 1fr 52mm;gap:5mm;align-items:start;border-bottom:1px solid var(--line);padding-bottom:3.6mm}
.step .n{font:800 20pt/1 Montserrat;color:var(--red)}
.step h3{margin:0 0 2px}
.step p{margin:0;color:var(--ink-2);font-size:9.6pt}
.step .get{background:var(--green-50);color:var(--green);border-radius:8px;padding:3mm;font-size:8.8pt;font-weight:500}
.ind{display:grid;grid-template-columns:repeat(3,1fr);gap:3.5mm;margin-top:5mm}
.ind div{border:1px solid var(--line);border-radius:8px;padding:3.2mm 4mm}
.ind h3{margin:0 0 3px;font-size:10pt}
.ind p{margin:0;font-size:8.6pt;color:var(--ink-2)}
.chips{display:flex;flex-wrap:wrap;gap:5px;margin-top:3mm}
.chips span{font-size:8.6pt;border:1px solid var(--line);border-radius:999px;padding:3px 9px}
.team{display:grid;grid-template-columns:repeat(3,1fr);gap:4mm;margin-top:4mm}
.team div{background:var(--bg-2);border-radius:10px;padding:4.5mm}
.team b{display:block;font-family:Montserrat;font-size:10.5pt}
.team span{font-size:9pt;color:var(--ink-2)}
.back{background:var(--ink);color:#fff;display:flex;flex-direction:column}
.back h2{font-size:30pt;max-width:150mm}
.back .lead{color:#C9CDD4}
.back table{margin-top:10mm;border-collapse:collapse;font-size:11pt}
.back td{padding:3mm 8mm 3mm 0;border-bottom:1px solid rgba(255,255,255,.12)}
.back td:first-child{color:#C9CDD4;width:38mm}
.back a{color:#fff}
.back .cta{display:inline-block;margin-top:10mm;background:var(--red);color:#fff;font:600 12pt/1 Inter;padding:5mm 8mm;border-radius:8px}
.back .end{margin-top:auto;display:flex;justify-content:space-between;align-items:flex-end;font-size:8.5pt;color:#C9CDD4}
.back .end img{width:62mm}
</style></head><body>

<section class="page cover-page">
  <img class="leaf" src="${img('img/leaf.svg')}" alt="">
  <img class="logo" src="${img('img/logo-white.svg')}" alt="Maple Journey Technologies">
  <div class="mid">
    <h1>We build anything digital. For anyone, anywhere.</h1>
    <p class="sub">Software, apps, websites, AI and marketing — for clients worldwide.</p>
    <span class="tag">Company profile · ${year}</span>
  </div>
  <div class="bottom"><span>Software · Apps · AI · Marketing</span><span>${e(site)}</span></div>
</section>

<section class="page">
  <div class="kicker">Who we are</div>
  <h2>A full-service digital studio that ships real products.</h2>
  <p class="lead">Maple Journey Technologies takes on any digital job, of any size, from any country: custom software, websites, mobile apps, e-commerce, payments and fintech, bots, AI and automation, UI/UX and branding, SEO, social media, paid ads, hosting and ongoing support.</p>
  <div class="quote">Unlike agencies that only show promises, we show products we've built and run ourselves.</div>
  <p>We also build and run our own products — including <b>SurePay</b>, a mobile-money escrow platform, and <b>Ultra Blaze</b>, an online delivery store with a Telegram ordering bot. That is our strongest proof: the same team that builds for you runs live platforms every day.</p>
  <div class="stat">
    <div><b>${S.services.length}</b><span>services across build, design, AI, growth and support</span></div>
    <div><b>${S.work.length}</b><span>live products we built and run ourselves</span></div>
    <div><b>${S.industries.length}</b><span>industries we design and build for</span></div>
  </div>
  <h3 style="margin-top:9mm">Why clients choose us</h3>
  <div class="grid2">${S.whys.map(w => `<div class="card"><h3>${e(w.t)}</h3><p>${e(w.d)}</p></div>`).join('')}</div>
  ${footer(2)}
</section>

<section class="page">
  <div class="kicker">What we do</div>
  <h2>One team for everything digital.</h2>
  <p class="lead">Strategy, design, development, launch and marketing under one roof — with one point of contact.</p>
  <div class="svc">${byGroup.map((g, i) => `<div class="g${i === byGroup.length - 1 && byGroup.length % 2 ? ' wide' : ''}"><h3>${e(g.name)}</h3><p>${e(g.line)}</p><ul>${g.items.map(s => `<li>${e(s.name)}</li>`).join('')}</ul></div>`).join('')}</div>
  <h3 style="margin-top:8mm">Ways to work with us</h3>
  <div class="grid2">${S.models.map(m => `<div class="card"><h3>${e(m.t)}</h3><p>${e(m.d)}</p></div>`).join('')}</div>
  ${footer(3)}
</section>

${S.work.map((w, i) => caseStudy(w, 4 + i)).join('')}

<section class="page">
  <div class="kicker">How we work</div>
  <h2>Six clear steps, from first call to growth.</h2>
  <p class="lead">You always know what's happening, what's next and what you'll get.</p>
  <div class="steps">${S.stops.map((s, i) => `<div class="step"><div class="n">${String(i + 1).padStart(2, '0')}</div><div><h3>${e(s.name)} — ${e(s.line)}</h3><p>${e(s.what)}</p></div><div class="get">You get: ${e(s.get)}</div></div>`).join('')}</div>
  ${footer(4 + S.work.length)}
</section>

<section class="page">
  <div class="kicker">Who we work with</div>
  <h2>Industries we serve.</h2>
  <div class="ind">${S.industries.map(x => `<div><h3>${e(x.name)}</h3><p>${e(x.items.join(' · '))}</p></div>`).join('')}</div>
  <h3 style="margin-top:8mm">Technology we use</h3>
  <div class="chips">${S.tech.map(t => `<span>${e(t)}</span>`).join('')}</div>
  <h3 style="margin-top:8mm">The team</h3>
  <div class="team">${S.team.map(t => `<div><b>${e(t.name)}</b>${t.role ? `<span>${e(t.role)}</span>` : ''}</div>`).join('')}</div>
  ${footer(5 + S.work.length)}
</section>

<section class="page back">
  <div class="kicker" style="color:#F2B705">Let's talk</div>
  <h2>Have something to build or grow? Tell us about it.</h2>
  <p class="lead">${e(C.replyPromise)}</p>
  <table>${contactRows.map(([k, v]) => `<tr><td>${k}</td><td>${v}</td></tr>`).join('')}</table>
  <a class="cta" href="${e(C.siteUrl)}/start-a-project">Start a project →</a>
  <div class="end"><img src="${img('img/logo-white.svg')}" alt="Maple Journey Technologies"><span>© ${year} Maple Journey Technologies${C.regNo ? ' · Reg. ' + e(C.regNo) : ''}</span></div>
</section>
</body></html>`;

(async () => {
  const out = process.argv[2] || path.join(ROOT, 'public', 'company-profile.pdf');
  if (process.env.PROFILE_HTML) fs.writeFileSync(process.env.PROFILE_HTML, htmlDoc);
  const { chromium } = require('playwright');
  const browser = await chromium.launch();
  const page = await browser.newPage();
  await page.setContent(htmlDoc, { waitUntil: 'networkidle' });
  await page.evaluate(() => document.fonts.ready);
  await page.pdf({ path: out, format: 'A4', printBackground: true, preferCSSPageSize: true });
  await browser.close();
  console.log('Wrote', out);
})().catch(err => { console.error(err); process.exit(1); });

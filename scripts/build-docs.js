'use strict';
// Builds the ready-to-send PDFs in public/docs/ from the website's own content, so they never
// drift from what we publish. Same brand system as the company profile.
//   SITE_URL=https://maplejourney.tech COMPANY_EMAIL=info@maplejourney.tech \
//   COMPANY_WHATSAPP_DISPLAY="+1 365 440 6138" node scripts/build-docs.js
// Needs Playwright + Chromium (dev only). No prices, dates or internal details.
const fs = require('fs');
const path = require('path');
const S = require('../content/site');
const { esc } = require('../lib/html');

const ROOT = path.join(__dirname, '..');
const OUT = path.join(ROOT, 'public', 'docs');
const C = S.company;
const site = C.siteUrl.replace(/^https?:\/\//, '');
const e = v => esc(String(v ?? ''));
const b64 = (f, t) => `data:${t};base64,` + fs.readFileSync(f).toString('base64');
const font = n => b64(path.join(ROOT, 'public', 'fonts', n), 'font/woff2');
const LOGO = b64(path.join(ROOT, 'public', 'img', 'logo.svg'), 'image/svg+xml');
const LOGOW = b64(path.join(ROOT, 'public', 'img', 'logo-white.svg'), 'image/svg+xml');
const LUCIDE = path.join(ROOT, 'node_modules', 'lucide-static', 'icons');
const ico = (name, cls = '') => {
  let f = path.join(LUCIDE, name + '.svg'); if (!fs.existsSync(f)) f = path.join(LUCIDE, 'circle.svg');
  return `<span class="ic ${cls}">${fs.readFileSync(f, 'utf8').replace(/<!--.*?-->/s, '').replace(/class="[^"]*"/, '').replace(/width="24"/, '').replace(/height="24"/, '').replace(/stroke-width="2"/, 'stroke-width="1.7"').trim()}</span>`;
};
const GI = { build: 'code-xml', design: 'pen-tool', ai: 'sparkles', grow: 'trending-up', run: 'server' };
const SI = { Discover: 'compass', Plan: 'clipboard-list', Design: 'pen-tool', Build: 'hammer', Launch: 'rocket', Support: 'life-buoy' };
const contacts = [['globe', site], C.email && ['mail', C.email], C.whatsappDisplay && ['phone', C.whatsappDisplay]].filter(Boolean);

const CSS = `
@font-face{font-family:M;font-weight:700;src:url(${font('montserrat-latin-700-normal.woff2')})}
@font-face{font-family:M;font-weight:800;src:url(${font('montserrat-latin-800-normal.woff2')})}
@font-face{font-family:I;font-weight:400;src:url(${font('inter-latin-400-normal.woff2')})}
@font-face{font-family:I;font-weight:500;src:url(${font('inter-latin-500-normal.woff2')})}
@font-face{font-family:I;font-weight:600;src:url(${font('inter-latin-600-normal.woff2')})}
@page{size:A4;margin:0}
*{box-sizing:border-box}html,body{margin:0}
body{font:400 9.6pt/1.55 I;color:#2B2E36;-webkit-print-color-adjust:exact;print-color-adjust:exact}
.pg{width:210mm;height:297mm;position:relative;overflow:hidden;page-break-after:always;padding:18mm 18mm 22mm}
.pg:last-child{page-break-after:auto}
.top{display:flex;justify-content:space-between;align-items:center;margin-bottom:10mm}
.top img{height:11mm}.top .lbl{font:600 7.5pt I;letter-spacing:.16em;text-transform:uppercase;color:#8A909C}
.tri{display:flex;height:1.6mm;width:34mm;border-radius:1mm;overflow:hidden;margin:0 0 6mm}.tri i{flex:1}.tri i:nth-child(1){flex:3;background:#D62828}.tri i:nth-child(2){background:#F2B705}.tri i:nth-child(3){background:#006B3F}
h1{font:800 27pt/1.05 M;letter-spacing:-.025em;color:#1D1F26;margin:0 0 4mm}
.lead{font-size:11pt;line-height:1.5;color:#4B5160;margin:0 0 7mm;max-width:150mm}
.k{font:600 7.5pt I;letter-spacing:.16em;text-transform:uppercase;color:#D62828;margin:0 0 2.5mm}
h2{font:800 14pt/1.2 M;letter-spacing:-.015em;color:#1D1F26;margin:0 0 3.5mm}
h3{font:700 10.6pt/1.3 M;color:#1D1F26;margin:0 0 1.2mm}
p{margin:0 0 2.5mm}
.ic{display:inline-grid;place-items:center;width:9mm;height:9mm;border-radius:2.6mm;background:#FDECEC;color:#D62828;flex:0 0 auto}
.ic svg{width:4.8mm;height:4.8mm}
.ic.g{background:#E7F4EE;color:#006B3F}.ic.y{background:#FFF4D6;color:#8A5A00}.ic.d{background:#1D1F26;color:#fff}
.grid2{display:grid;grid-template-columns:1fr 1fr;gap:5mm 7mm}
.grid3{display:grid;grid-template-columns:repeat(3,1fr);gap:5mm}
.card{border:1px solid #E6E8EC;border-radius:4mm;padding:4.2mm 4.6mm;break-inside:avoid}
.row{display:flex;gap:4mm;align-items:flex-start}
.muted{color:#6B7280}
.svc{display:grid;grid-template-columns:1fr 1fr;gap:1.6mm 6mm;margin-top:3mm}
.svc div{font-size:8.6pt;line-height:1.4;padding:1.3mm 0;border-top:1px solid #F0F1F3}
.svc b{display:block;font:600 9pt I;color:#1D1F26}
.step{display:grid;grid-template-columns:12mm 1fr;gap:4mm;padding:3.1mm 0;border-top:1px solid #EEF0F2;break-inside:avoid}
.step .n{font:800 15pt M;color:#D62828;line-height:1}
.get{display:inline-block;margin-top:1.5mm;font-size:8.4pt;font-weight:600;color:#006B3F;background:#E7F4EE;border-radius:10mm;padding:.8mm 3mm}
.check{display:grid;grid-template-columns:5mm 1fr;gap:3mm;padding:1.8mm 0;border-top:1px solid #EEF0F2;break-inside:avoid}
.box{width:4.2mm;height:4.2mm;border:1.4px solid #9AA0AA;border-radius:1mm;margin-top:.6mm}
.lines{margin-top:1.5mm;height:6.8mm;background:repeating-linear-gradient(#fff 0 4.2mm,#D8DBE0 4.2mm 4.5mm)}
.cta{background:#1D1F26;color:#fff;border-radius:5mm;padding:7mm 8mm;display:flex;justify-content:space-between;align-items:center;gap:8mm;break-inside:avoid}
.cta h2{color:#fff;margin:0 0 1.5mm}.cta p{color:#C9CDD4;margin:0}
.cta .btn{flex:0 0 auto;background:#D62828;color:#fff;font:700 9.5pt I;border-radius:20mm;padding:3mm 6mm}
.foot{position:absolute;left:18mm;right:18mm;bottom:9mm;display:flex;justify-content:space-between;align-items:center;font-size:7.6pt;color:#8A909C;border-top:1px solid #E6E8EC;padding-top:3mm}
.foot span{display:inline-flex;align-items:center;gap:1.4mm;margin-right:4mm}.foot svg{width:3mm;height:3mm}
.cover{background:radial-gradient(130% 90% at 15% 0%,#2C2F38 0%,#1D1F26 55%,#121419 100%);color:#fff;padding:22mm 20mm}
.cover h1{color:#fff;font-size:40pt;margin-top:auto}.cover .lead{color:#C9CDD4}
.cover .top .lbl{color:#A9AEB8}
.spacer{height:5mm}
`;
const foot = n => `<div class="foot"><div>${contacts.map(([i, t]) => `<span>${ico(i).replace(/class="ic "/, 'class=""')}${e(t)}</span>`).join('')}</div><div>${e(C.name)} · ${n}</div></div>`;
const top = label => `<div class="top"><img src="${LOGO}" alt=""><span class="lbl">${e(label)}</span></div>`;
const cta = (title, text, btn) => `<div class="cta"><div><h2>${e(title)}</h2><p>${e(text)}</p></div><span class="btn">${e(btn)}</span></div>`;
const wrap = (title, pages) => `<!doctype html><html lang="en"><head><meta charset="utf-8"><title>${e(title)}</title><style>${CSS}</style></head><body>${pages.join('')}</body></html>`;

// ---------- 1. Our services ----------
function services() {
  const groups = S.groups.map(g => ({ ...g, items: S.services.filter(s => s.group === g.id) }));
  const block = g => `<div class="card"><div class="row" style="margin-bottom:2mm">${ico(GI[g.id] || 'circle')}<div><h3>${e(g.name)}</h3><p class="muted" style="margin:0;font-size:8.8pt">${e(g.line)}</p></div></div>
<div class="svc">${g.items.map(s => `<div><b>${e(s.name)}</b>${e(String(s.intro || s.metaDesc || '').split(/(?<=\.)\s/)[0])}</div>`).join('')}</div></div>`;
  return wrap('Our services · Maple Journey Technologies', [
    `<section class="pg">${top('Our services')}<div class="tri"><i></i><i></i><i></i></div><h1>Everything digital,<br>under one roof.</h1>
<p class="lead">We design, build, launch and grow software for businesses anywhere: websites, apps, payments, AI and marketing. One team and one point of contact, from idea to launch and beyond.</p>
<div style="display:grid;gap:5mm">${groups.slice(0, 2).map(block).join('')}</div>${foot('Page 1 of 2')}</section>`,
    `<section class="pg">${top('Our services')}<div style="display:grid;gap:5mm">${groups.slice(2).map(block).join('')}</div>
<div class="spacer"></div>${cta('Tell us what you’re building', `A short brief at ${site}/start-a-project, or a message on WhatsApp. ${C.replyPromise}`, 'Start a project')}${foot('Page 2 of 2')}</section>`
  ]);
}

// ---------- 2. How we work ----------
function howWeWork() {
  return wrap('How we work · Maple Journey Technologies', [
    `<section class="pg">${top('How we work')}<div class="tri"><i></i><i></i><i></i></div><h1>Clear steps.<br>No surprises.</h1>
<p class="lead">Every project follows the same six steps, so you always know where things stand, what comes next and what you get at each stage.</p>
${S.stops.map((s, i) => `<div class="step"><div class="n">${String(i + 1).padStart(2, '0')}</div><div><div class="row" style="align-items:center;gap:3mm;margin-bottom:1mm">${ico(SI[s.name] || 'circle')}<h3 style="margin:0">${e(s.name)}: ${e(s.line)}</h3></div><p style="margin:1mm 0 0">${e(s.what)}</p><span class="get">You get: ${e(s.get)}</span></div></div>`).join('')}
${foot('Page 1 of 2')}</section>`,
    `<section class="pg">${top('How we work')}<p class="k">Ways to work with us</p><h2>Pick what fits your project.</h2>
<div class="grid2">${S.models.map((m, i) => `<div class="card"><div class="row">${ico(['file-check', 'repeat', 'user-round', 'briefcase'][i] || 'circle', 'g')}<div><h3>${e(m.t)}</h3><p class="muted" style="margin:0">${e(m.d)}</p></div></div></div>`).join('')}</div>
<div class="spacer"></div><p class="k">Our promises</p><h2>What you can count on.</h2>
<div class="grid2">${S.whys.map((w, i) => `<div class="row">${ico(['wallet', 'users', 'clock', 'key-round'][i] || 'circle', 'y')}<div><h3>${e(w.t)}</h3><p class="muted" style="margin:0">${e(w.d)}</p></div></div>`).join('')}</div>
<div class="spacer"></div><div class="card" style="background:#F7F8FA;border:0"><div class="row">${ico('message-circle', 'd')}<div><h3>Talking to us</h3><p style="margin:0">${e(C.replyPromise)} You’ll have one point of contact, a weekly update during the build, and a working preview link you can open any time.</p></div></div></div>
<div class="spacer"></div>${cta('Ready when you are', `Book a short call or send your brief at ${site}/start-a-project.`, 'Start a project')}${foot('Page 2 of 2')}</section>`
  ]);
}

// ---------- 3. Project brief checklist ----------
function briefChecklist() {
  const sections = [
    ['building-2', 'About your business', ['What does your business do, and who are your customers?', 'Where are you based, and where are your customers?']],
    ['target', 'Your goal', ['What should this project achieve? (more sales, bookings, saving time…)', 'How will you know it worked six months after launch?']],
    ['users', 'The people who will use it', ['Who will use it most, and on which devices?', 'What do they need to do in the first minute?']],
    ['list-checks', 'Must-haves and nice-to-haves', ['The features you can’t launch without.', 'The features that can come later.']],
    ['image', 'Content and brand', ['Do you have a logo, colours, photos and text ready?', 'Any websites or apps you like the look of?']],
    ['key-round', 'Accounts you already have', ['Domain name, hosting, email, payment provider, social media.', 'Who has the logins today?']],
    ['wallet', 'Budget and timing', ['A budget range you are comfortable with.', 'Any date that really matters, and why.']],
    ['user-check', 'Decisions', ['Who decides, and who else should be on the call?']]
  ];
  const sec = ([icon, title, qs]) => `<div style="break-inside:avoid;margin-bottom:2.6mm"><div class="row" style="align-items:center;gap:3mm;margin-bottom:1mm">${ico(icon)}<h3 style="margin:0">${e(title)}</h3></div>${qs.map(q => `<div class="check"><div class="box"></div><div>${e(q)}<div class="lines"></div></div></div>`).join('')}</div>`;
  return wrap('Project brief checklist · Maple Journey Technologies', [
    `<section class="pg">${top('Project brief checklist')}<div class="tri"><i></i><i></i><i></i></div><h1>Before we talk.</h1>
<p class="lead">A few minutes with these questions makes our first call faster and our proposal more accurate. Rough answers are fine. Skip anything you’re unsure about; we’ll work it out together.</p>
${sections.slice(0, 4).map(sec).join('')}${foot('Page 1 of 2')}</section>`,
    `<section class="pg">${top('Project brief checklist')}${sections.slice(4).map(sec).join('')}
<div class="spacer"></div>${cta('Send it back, or bring it to the call', `Reply to our email with your answers, or fill in the brief online at ${site}/start-a-project.`, 'Start a project')}${foot('Page 2 of 2')}</section>`
  ]);
}

// ---------- 4. Welcome pack (for new clients) ----------
function welcomePack() {
  const blocks = [
    ['rocket', 'Your first week', ['A kickoff call to meet the team and confirm the plan.', 'A shared folder and a project board you can see any time.', 'Your timeline in writing, with each milestone and what it delivers.']],
    ['message-circle', 'How we’ll keep in touch', ['One point of contact for everything.', 'A weekly update and demo while we build.', 'Agreed overlap hours, so calls and fixes happen in your working day.']],
    ['clipboard-list', 'What we’ll need from you', ['Access to your domain, hosting and other accounts, shared securely (never by plain email).', 'Your logo, photos and text, or a note that we should create them.', 'Quick feedback at each review, so we stay on schedule.']],
    ['receipt', 'Payments', ['As set out in your proposal. Invoices are sent by email with clear due dates.']],
    ['key-round', 'Launch and handover', ['We test on real devices and run security checks before launch.', 'You own everything: code, accounts, designs and data.', 'We hand over clean documentation and walk you through it.']],
    ['life-buoy', 'After launch', ['Optional care plan for hosting, updates and fixes.', 'Marketing support to grow your users, if you want it.']]
  ];
  const card = ([icon, title, items]) => `<div class="card"><div class="row" style="align-items:center;gap:3mm;margin-bottom:2mm">${ico(icon, 'g')}<h3 style="margin:0">${e(title)}</h3></div>${items.map(t => `<p style="margin:0 0 1.1mm;padding-left:4mm;position:relative"><span style="position:absolute;left:0;color:#D62828">•</span>${e(t)}</p>`).join('')}</div>`;
  return wrap('Welcome pack · Maple Journey Technologies', [
    `<section class="pg cover" style="display:flex;flex-direction:column"><div class="top"><img src="${LOGOW}" alt=""><span class="lbl">Welcome pack</span></div>
<h1>Welcome aboard.</h1><p class="lead" style="font-size:13pt;max-width:140mm">Thank you for choosing Maple Journey. This short guide explains what happens next, how we’ll work together, and what you can expect from us at every step.</p>
<div class="tri" style="margin-top:4mm"><i></i><i></i><i></i></div>
<p style="margin-top:auto;color:#A9AEB8;font-size:9pt">${contacts.map(([, t]) => e(t)).join('  ·  ')}</p></section>`,
    `<section class="pg">${top('Welcome pack')}<p class="k">What happens next</p><h2>Your project, step by step.</h2><div class="grid2">${blocks.map(card).join('')}</div>
<div class="spacer"></div>${cta('Questions at any time?', `Reply to any of our emails${C.whatsappDisplay ? ' or message us on WhatsApp at ' + C.whatsappDisplay : ''}. We’re glad to have you with us.`, site)}${foot('Page 2 of 2')}</section>`
  ]);
}

const DOCS = [['our-services.pdf', services], ['how-we-work.pdf', howWeWork], ['project-brief-checklist.pdf', briefChecklist], ['welcome-pack.pdf', welcomePack]];

(async () => {
  fs.mkdirSync(OUT, { recursive: true });
  const { chromium } = require('playwright');
  const b = await chromium.launch();
  for (const [file, fn] of DOCS) {
    const p = await b.newPage();
    await p.setContent(fn(), { waitUntil: 'load' });
    await p.evaluate(() => document.fonts.ready);
    const over = await p.evaluate(() => [...document.querySelectorAll('.pg')].map((pg, i) => { const f = pg.querySelector('.foot'); if (!f) return null; const lim = f.getBoundingClientRect().top; const kids = [...pg.children].filter(c => !c.classList.contains('foot')); const bottom = Math.max(...kids.map(c => c.getBoundingClientRect().bottom)); return bottom > lim - 2 ? `page ${i + 1} overflows by ${Math.round(bottom - lim)}px` : null; }).filter(Boolean));
    await p.pdf({ path: path.join(OUT, file), format: 'A4', printBackground: true, preferCSSPageSize: true });
    console.log(file, over.length ? 'OVERFLOW ' + over.join('; ') : 'ok', Math.round(fs.statSync(path.join(OUT, file)).size / 1024) + ' KB');
    await p.close();
  }
  await b.close();
})();

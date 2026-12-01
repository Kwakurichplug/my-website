'use strict';
// Builds branded 1200x630 share images for every page that doesn't have its own
// (blog posts and case studies already do). Output: public/img/og/<page>.jpg,
// picked up automatically by views/layout.js. Run after adding pages:
//   node scripts/build-og-images.js
// Needs Playwright + Chromium (dev only).
const fs = require('fs');
const path = require('path');
const { spawn } = require('child_process');
const ROOT = path.join(__dirname, '..');
const OUT = path.join(ROOT, 'public', 'img', 'og');
const PORT = 3999;
const b64 = f => 'data:image/svg+xml;base64,' + fs.readFileSync(path.join(ROOT, 'public', f)).toString('base64');
const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const theme = p => p.startsWith('/locations') ? ['#006B3F', 'Where we work'] : p.startsWith('/services/') ? ['#D62828', 'Service'] : p === '/' ? ['#D62828', ''] : ['#14161A', ''];
const fileFor = p => p === '/' ? 'home' : p.replace(/^\//, '').replace(/\//g, '-');
const font = n => 'data:font/woff2;base64,' + fs.readFileSync(path.join(ROOT, 'public', 'fonts', n)).toString('base64');
const card = (title, kicker, bg) => `<!doctype html><html><head><meta charset="utf-8"><style>
@font-face{font-family:M;font-weight:800;src:url(${font('montserrat-latin-800-normal.woff2')})}
@font-face{font-family:I;font-weight:600;src:url(${font('inter-latin-600-normal.woff2')})}
*{margin:0;box-sizing:border-box}body{width:1200px;height:630px;background:${bg};color:#fff;position:relative;overflow:hidden;font-family:I}
.leaf{position:absolute;right:-110px;bottom:-150px;width:600px;opacity:.08;filter:brightness(0) invert(1)}
.k{position:absolute;left:84px;top:84px;font:600 20px/1 I;letter-spacing:.16em;text-transform:uppercase;color:#F2B705}
.k:after{content:'';display:block;width:52px;height:4px;background:#F2B705;margin-top:18px;border-radius:2px}
h1{position:absolute;left:84px;top:${kicker ? 160 : 120}px;width:960px;font:800 64px/1.08 M;letter-spacing:-.02em}
.logo{position:absolute;left:84px;bottom:72px;height:48px;filter:brightness(0) invert(1)}
.dom{position:absolute;right:84px;bottom:84px;font:600 22px/1 I;opacity:.85}</style></head>
<body><img class="leaf" src="${b64('img/leaf.svg')}">${kicker ? `<div class="k">${esc(kicker)}</div>` : ''}<h1>${esc(title)}</h1><img class="logo" src="${b64('img/logo-white.svg')}"><div class="dom">maplejourney.tech</div></body></html>`;

(async () => {
  fs.mkdirSync(OUT, { recursive: true });
  const srv = spawn(process.execPath, [path.join(ROOT, 'server.js')], { cwd: ROOT, env: { ...process.env, PORT, NODE_ENV: 'development', SITE_URL: 'https://maplejourney.tech' }, stdio: 'ignore' });
  await new Promise(r => setTimeout(r, 1500));
  try {
    const sm = await (await fetch(`http://localhost:${PORT}/sitemap.xml`)).text();
    const pages = [...sm.matchAll(/<loc>https?:\/\/[^/]+([^<]*)<\/loc>/g)].map(m => m[1] || '/')
      .filter(p => !/^\/(blog\/|work\/)/.test(p) && !['/privacy', '/terms', '/cookies'].includes(p));
    const { chromium } = require('playwright');
    const b = await chromium.launch(); const pg = await b.newPage({ viewport: { width: 1200, height: 630 } });
    for (const p of pages) {
      const h = await (await fetch(`http://localhost:${PORT}${p}`)).text();
      const h1 = (h.match(/<h1[^>]*>([\s\S]*?)<\/h1>/) || [])[1] || '';
      const title = h1.replace(/<[^>]+>/g, '').replace(/&amp;/g, '&').replace(/&#39;|&rsquo;/g, "'").replace(/\s+/g, ' ').trim();
      const [bg, kicker] = theme(p);
      await pg.setContent(card(title, kicker, bg)); await pg.evaluate(() => document.fonts.ready);
      await pg.screenshot({ path: path.join(OUT, fileFor(p) + '.jpg'), type: 'jpeg', quality: 84 });
      console.log('og', fileFor(p), '|', title);
    }
    await b.close();
  } finally { srv.kill(); }
})().catch(e => { console.error(e); process.exit(1); });

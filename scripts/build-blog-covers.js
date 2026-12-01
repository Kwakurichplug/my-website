'use strict';
// Renders typographic blog covers (1680x945 JPEG) in the brand colours.
// Usage: node scripts/build-blog-covers.js [slug ...]   (no args = every post)
// Needs Playwright + Chromium (dev only).
const fs = require('fs');
const path = require('path');
const { posts } = require('../content/blog');
const ROOT = path.join(__dirname, '..');
const b64 = f => 'data:image/svg+xml;base64,' + fs.readFileSync(path.join(ROOT, 'public', f)).toString('base64');
const LEAF = b64('img/leaf.svg'), LOGO_W = b64('img/logo-white.svg');
const THEMES = { red: ['#D62828', '#F2B705'], green: ['#006B3F', '#F2B705'], dark: ['#14161A', '#F2B705'], blue: ['#1557C0', '#F2B705'] };
const pick = p => p.coverTheme || ({ 'Fintech & payments': 'green', 'AI & automation': 'dark', 'Marketing & SEO': 'blue' }[p.category] || 'red');
const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const html = p => { const [bg, acc] = THEMES[pick(p)]; return `<!doctype html><html><head><meta charset="utf-8">
<link href="https://fonts.googleapis.com/css2?family=Inter:wght@600&family=Montserrat:wght@800&display=swap" rel="stylesheet">
<style>*{margin:0;box-sizing:border-box}body{width:1680px;height:945px;background:${bg};color:#fff;position:relative;overflow:hidden;font-family:Inter,sans-serif}
.leaf{position:absolute;right:-170px;bottom:-200px;width:860px;opacity:.07;filter:brightness(0) invert(1)}
.k{position:absolute;left:120px;top:120px;font:600 26px/1 Inter;letter-spacing:.16em;text-transform:uppercase;color:${acc}}
.k:after{content:'';display:block;width:64px;height:5px;background:${acc};margin-top:22px;border-radius:3px}
h1{position:absolute;left:120px;top:215px;width:1180px;font:800 84px/1.08 Montserrat,sans-serif;letter-spacing:-.02em}
.logo{position:absolute;left:120px;bottom:100px;height:62px;filter:brightness(0) invert(1)}</style></head>
<body><img class="leaf" src="${LEAF}"><div class="k">${esc(p.category)}</div><h1>${esc(p.coverTitle || p.title)}</h1><img class="logo" src="${LOGO_W}"></body></html>`; };
(async () => {
  const want = process.argv.slice(2);
  const { chromium } = require('playwright');
  const b = await chromium.launch(); const pg = await b.newPage({ viewport: { width: 1680, height: 945 } });
  for (const p of posts.filter(p => !want.length || want.includes(p.slug))) {
    await pg.setContent(html(p), { waitUntil: 'networkidle' }); await pg.evaluate(() => document.fonts.ready);
    const out = path.join(ROOT, 'public', p.cover);
    await pg.screenshot({ path: out, type: 'jpeg', quality: 86 }); console.log('cover', p.cover);
  }
  await b.close();
})().catch(e => { console.error(e); process.exit(1); });

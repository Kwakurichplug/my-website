'use strict';
// Captures desktop + phone screenshots of the live sites for the company profile.
// Usage: node scripts/capture-profile-shots.js   (then: node scripts/build-profile.js)
// Needs Playwright + Chromium and Python Pillow (for JPEG compression).
const { chromium, devices } = require('playwright');
const { execFileSync } = require('child_process');
const path = require('path');
const OUT = path.join(__dirname, '..', 'assets', 'profile');
const clickIf = async (p, re, wait = 0) => { const b = p.getByRole('button', { name: re }); try { if (wait) await b.first().waitFor({ timeout: wait }); if (await b.count()) await b.first().click(); } catch {} };
const SITES = [
  ['surepay', 'https://surepayghana.com', async p => { await clickIf(p, /close/i); await p.keyboard.press('Escape'); await p.waitForTimeout(2500); await clickIf(p, /reject non-essential/i, 6000); }],
  ['ultrablaze', 'https://ultra-blaze-production.up.railway.app', async p => clickIf(p, /let me in/i)],
  ['maple', process.env.SITE_URL || 'https://website-production-00ce9316.up.railway.app', async p => clickIf(p, /^(accept|decline|reject)/i)]
];
(async () => {
  const b = await chromium.launch();
  for (const [name, url, dismiss] of SITES) for (const [kind, opts] of [['desktop', { viewport: { width: 1440, height: 900 }, deviceScaleFactor: 2 }], ['mobile', devices['iPhone 13']]]) {
    const ctx = await b.newContext(opts); const p = await ctx.newPage();
    await p.goto(url, { waitUntil: 'networkidle', timeout: 45000 }); await p.waitForTimeout(2000);
    await dismiss(p); await p.waitForTimeout(1500);
    const png = path.join(OUT, `${name}-${kind}.png`); await p.screenshot({ path: png }); await ctx.close();
    execFileSync('python3', ['-c', `from PIL import Image;import os;im=Image.open('${png}').convert('RGB');w=${kind === 'desktop' ? 1800 : 780};im=im.resize((w,int(im.height*w/im.width)),Image.LANCZOS);im.save('${png.replace('.png', '.jpg')}',quality=86,optimize=True);os.remove('${png}')`]);
    console.log('captured', name, kind);
  }
  await b.close();
})().catch(e => { console.error(e); process.exit(1); });

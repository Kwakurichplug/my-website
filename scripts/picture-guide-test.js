'use strict';
// Run: node scripts/picture-guide-test.js   (the guide for the pictures clients make themselves)
const { spawn } = require('child_process');
const fs = require('fs'), path = require('path'), os = require('os');
const G = require('../content/picture-guide');
const PORT = 4391, B = `http://127.0.0.1:${PORT}`;
let bad = 0; const ok = (c, m) => { console.log((c ? 'PASS ' : 'FAIL ') + m); if (!c) bad++; };
(async () => {
  const srv = spawn(process.execPath, [path.join(__dirname, '..', 'server.js')], { env: { ...process.env, PORT, NODE_ENV: 'test', DATA_FILE: path.join(os.tmpdir(), `pg-${process.pid}.json`), WHATSAPP_NUMBER: '13654408163', DATABASE_URL: '' }, stdio: 'ignore' });
  try {
    for (let i = 0; i < 60; i++) { try { if ((await fetch(B + '/healthz')).status) break; } catch { await new Promise(r => setTimeout(r, 150)); } }
    const r = await fetch(B + G.path), t = await r.text();
    ok(r.status === 200 && r.headers.get('x-robots-tag') === 'noindex' && /name="robots" content="noindex/.test(t), 'the page opens, and search engines leave it out');
    ok(t.includes('This guide is for Maple Journey clients.') && t.includes('part of a one-year package') && !/free pictures|\bfree\b(?!, so pick)/i.test(t.split('<main')[1].split('</main>')[0]), 'it says the pictures belong to a package, and never says they are free');
    ok([...G.habits, ...G.tips, ...G.styles].every(x => t.includes(x[1]) && t.includes(x[2])) && G.checks.every(x => t.includes(x)) && G.fixes.every(([q, a]) => t.includes(q) && t.includes(a)) && G.bad.every(x => t.includes(x[1])), 'every habit, tip, style, check and fix is on it');
    ok(G.plan.reduce((n, x) => n + x[0], 0) === G.count, 'the simple plan adds up to all the pictures');
    const ids = ['join', 'photo', 'style', 'make', 'keep', 'fix'];
    ok(ids.every(id => t.includes(`id="${id}"`) && t.includes(`href="#${id}"`)), 'every step has its place in the row of steps');
    const pdf = await fetch(B + G.pdf), buf = Buffer.from(await pdf.arrayBuffer());
    ok(pdf.status === 200 && pdf.headers.get('content-type') === 'application/pdf' && pdf.headers.get('x-robots-tag') === 'noindex' && buf.subarray(0, 5).toString() === '%PDF-' && buf.equals(fs.readFileSync(path.join(__dirname, '..', 'public', G.pdf))), 'the PDF downloads whole');
    const imgs = [...new Set([...t.matchAll(/\/img\/picture-guide\/[\w-]+\.(?:webp|jpg)/g)].map(m => m[0]))];
    const st = await Promise.all(imgs.map(async u => (await fetch(B + u)).status));
    ok(imgs.length > 30 && st.every(s => s === 200), `all ${imgs.length} pictures open`);
    const ny = await (await fetch(B + '/new-year')).text();
    ok(ny.split('href="/picture-guide"').length === 4, 'each package links to it from its own pictures line');
    ok(!(await (await fetch(B + '/sitemap.xml')).text()).includes('picture-guide'), 'it stays out of the site map');
  } finally { srv.kill(); }
  console.log(bad ? `${bad} FAILED` : 'picture guide: all passed'); process.exit(bad ? 1 : 0);
})();

'use strict';
// Run: node scripts/snapstudio-test.js   (the page about working with SnapStudio)
const { spawn } = require('child_process');
const path = require('path'), os = require('os');
const S = require('../content/snapstudio'), G = require('../content/picture-guide');
let bad = 0; const ok = (c, m) => { console.log((c ? 'PASS ' : 'FAIL ') + m); if (!c) bad++; };
const start = (port, env) => spawn(process.execPath, [path.join(__dirname, '..', 'server.js')], { env: { ...process.env, PORT: port, NODE_ENV: env, DATA_FILE: path.join(os.tmpdir(), `sn-${process.pid}-${port}.json`), COMPANY_WHATSAPP: '+1 365 440 8163', DATABASE_URL: '', SESSION_SECRET: 'test-only-not-a-real-secret-0123456789', ADMIN_EMAIL: '', SITE_URL: `http://127.0.0.1:${port}` }, stdio: 'ignore' });
const up = async B => { for (let i = 0; i < 80; i++) { try { if ((await fetch(B + '/healthz')).status) return true; } catch { await new Promise(r => setTimeout(r, 150)); } } return false; };
(async () => {
  const a = start(4393, 'test'), b = start(4394, 'production');
  try {
    const B = 'http://127.0.0.1:4393', L = 'http://127.0.0.1:4394';
    ok(await up(B), 'the private copy starts');
    const r = await fetch(B + S.path), t = await r.text(), main = t.split('<main')[1].split('</main>')[0];
    ok(r.status === 200, 'the page opens on a private copy');
    ok(S.live === !/name="robots" content="noindex/.test(t), 'search engines leave it out until it is live');
    const files = [...new Set([...t.matchAll(/\/img\/[\w\/.-]+\.(?:webp|jpg|svg|mp4|png)/g)].map(m => m[0]))];
    const st = await Promise.all(files.map(async u => [u, (await fetch(B + u)).status]));
    ok(files.length > 40 && st.every(x => x[1] === 200), `all ${files.length} pictures open` + st.filter(x => x[1] !== 200).map(x => ' ' + x[0]).join(''));
    ok(S.styles.every(([k, n]) => t.includes(`data-style="${k}"`) && t.includes('>' + n + '<')) && (await Promise.all(S.styles.flatMap(([k]) => [480, 800].map(async w => (await fetch(`${B}/img/snapstudio/sandals-${k}-${w}.webp`)).status)))).every(s => s === 200), 'every style has its button and its picture');
    const links = [...new Set([...main.matchAll(/href="(\/[^"#]*)/g)].map(m => m[1]))];
    const ls = await Promise.all(links.map(async u => [u, (await fetch(B + u)).status]));
    ok(ls.every(x => x[1] === 200), `all ${links.length} links on the page open` + ls.filter(x => x[1] !== 200).map(x => ' ' + x[0]).join(''));
    ok([...main.matchAll(/href="#([\w-]+)"/g)].every(m => main.includes(`id="${m[1]}"`)), 'links inside the page land somewhere');
    ok(S.join === G.join && main.includes(`href="${G.join}"`), 'the join link is the one in the picture guide');
    ok(main.includes('SnapStudio is its own company') && main.includes('18 and over') && !/\bAPI\b|GH₵1\.|per credit|exclusive|official partner|guarantee/i.test(main), 'it says who SnapStudio is, and promises nothing that is not agreed');
    ok(!/phone photo|taken with a phone/i.test(main), 'our computer-made samples are never called phone photos');
    ok(/style="--x:50%"/.test(main) && /type="range"[^>]*aria-label=/.test(main), 'the before and after can be moved with a keyboard too');
    ok((await fetch(B + '/sitemap.xml').then(x => x.text())).includes(S.path + '<') === S.live, 'the site map lists it only when it is live');
    ok(await up(L) && (await fetch(L + S.path)).status === (S.live ? 200 : 404), S.live ? 'it opens on the live site' : 'the live site answers "not found" until the owner says go');
  } finally { a.kill(); b.kill(); }
  console.log(bad ? `${bad} FAILED` : 'snapstudio: all passed'); process.exit(bad ? 1 : 0);
})();

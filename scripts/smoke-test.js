// Starts the server on a spare port with a temp data file, then checks pages, forms and admin.
const { spawn } = require('child_process');
const os = require('os'); const path = require('path'); const fs = require('fs');
const { hashPassword } = require('../lib/security');

const PORT = 3999; const BASE = `http://127.0.0.1:${PORT}`;
const dataFile = path.join(os.tmpdir(), `mj-test-${Date.now()}.json`);
const env = { ...process.env, PORT: String(PORT), DATA_FILE: dataFile, NODE_ENV: 'development', DATABASE_URL: '', SMTP_HOST: '', SESSION_SECRET: 'test-secret', ADMIN_USERS: `Test|admin@example.com|${hashPassword('correct horse battery')}` };
let fails = 0; const ok = (c, m) => { console.log((c ? 'PASS ' : 'FAIL ') + m); if (!c) fails++; };

(async () => {
  const srv = spawn(process.execPath, [path.join(__dirname, '..', 'server.js')], { env, stdio: ['ignore', 'pipe', 'inherit'] });
  await new Promise(r => srv.stdout.on('data', d => /site on/.test(d) && r()));
  const S = require('../content/site');
  try {
    const pages = ['/', '/services', ...S.services.map(s => '/services/' + s.slug), '/work', '/work/surepay', '/work/ultra-blaze', '/industries', '/process', '/agencies', '/about', '/contact', '/start-a-project', '/start-a-project?type=agency', '/thank-you', '/privacy', '/terms', '/cookies'];
    for (const p of pages) {
      const r = await fetch(BASE + p); const t = await r.text();
      const h1 = (t.match(/<h1[\s>]/g) || []).length;
      ok(r.status === 200 && h1 === 1 && /<title>[^<]+<\/title>/.test(t) && /rel="canonical"/.test(t) && !/undefined|\[object/.test(t), `${p} 200, one h1, title, canonical`);
    }
    ok((await fetch(BASE + '/nope')).status === 404, '404 page');
    const sm = await (await fetch(BASE + '/sitemap.xml')).text();
    ok(sm.includes('/services/seo') && !sm.includes('/admin') && !sm.includes('thank-you'), 'sitemap ok');
    ok((await (await fetch(BASE + '/robots.txt')).text()).includes('Disallow: /admin'), 'robots ok');
    for (const a of ['/favicon.ico', '/img/logo.svg', '/favicon.svg', '/img/hero-leaf.svg', '/css/site.css', '/js/site.js', '/site.webmanifest', '/img/og-image.png']) ok((await fetch(BASE + a)).status === 200, 'asset ' + a);
    ok((await fetch(BASE + '/../server.js')).status === 404, 'no path traversal');

    // Lead: invalid
    const post = (body, json = true) => fetch(BASE + '/api/leads', { method: 'POST', headers: { 'Content-Type': 'application/x-www-form-urlencoded', ...(json ? { Accept: 'application/json' } : {}) }, body: new URLSearchParams(body), redirect: 'manual' });
    let r = await post({ type: 'PROJECT', name: '', email: 'bad' });
    let j = await r.json(); ok(r.status === 422 && j.errors.email && j.errors.needs && j.errors.consent, 'invalid lead rejected with errors');
    // Honeypot
    r = await post({ type: 'PROJECT', website_url: 'spam', name: 'Bot' }); ok((await r.json()).ok === true, 'honeypot pretends success');
    // Valid
    const good = new URLSearchParams({ type: 'PROJECT', name: 'Ama Mensah', email: 'ama@example.com', country: 'Ghana', description: 'We need a mobile app with MoMo payments for our shop.', budget: '$5,000–15,000', currency: 'USD', timeline: '1–3 months', consent: 'yes', form_started: String(Date.now() - 60000), utm_source: 'google' });
    good.append('needs', 'Mobile app'); good.append('needs', 'Payments / fintech');
    r = await fetch(BASE + '/api/leads', { method: 'POST', headers: { 'Content-Type': 'application/x-www-form-urlencoded', Accept: 'application/json' }, body: good });
    j = await r.json(); ok(r.status === 200 && j.redirect === '/thank-you', 'valid lead accepted');
    // No-JS form post re-renders with errors
    r = await post({ type: 'CONTACT', name: 'X' }, false); const t = await r.text();
    ok(r.status === 422 && t.includes('Please check the highlighted fields'), 'no-JS contact form shows errors');
    // XSS check: stored then rendered escaped in admin
    const x = new URLSearchParams({ type: 'CONTACT', name: '<script>alert(1)</script>', email: 'x@example.com', description: 'Hello there this is a long enough message', consent: 'yes' });
    await fetch(BASE + '/api/leads', { method: 'POST', headers: { 'Content-Type': 'application/x-www-form-urlencoded', Accept: 'application/json' }, body: x });
    const db = JSON.parse(fs.readFileSync(dataFile, 'utf8'));
    ok(db.leads.length === 2 && db.leads[0].needs.length === 2 && db.leads[0].utm_source === 'google', 'leads stored with needs and UTM');

    // Admin
    ok((await fetch(BASE + '/admin', { redirect: 'manual' })).status === 303, 'admin requires login');
    const login = (pw) => fetch(BASE + '/admin/login', { method: 'POST', headers: { 'Content-Type': 'application/x-www-form-urlencoded', Origin: BASE }, body: new URLSearchParams({ email: 'admin@example.com', password: pw }), redirect: 'manual' });
    r = await login('wrong'); ok(r.status === 401, 'wrong password rejected');
    r = await login('correct horse battery'); const cookie = (r.headers.get('set-cookie') || '').split(';')[0];
    ok(r.status === 303 && cookie.startsWith('mj_admin='), 'login sets session cookie');
    const page = await (await fetch(BASE + '/admin', { headers: { Cookie: cookie } })).text();
    ok(page.includes('Ama Mensah') && page.includes('&lt;script&gt;') && !page.includes('<script>alert'), 'admin lists leads, escapes HTML');
    const lid = db.leads[0].id;
    r = await fetch(BASE + `/admin/leads/${lid}/status`, { method: 'POST', headers: { Cookie: cookie, Origin: BASE, 'Content-Type': 'application/x-www-form-urlencoded' }, body: 'status=CONTACTED', redirect: 'manual' });
    ok(r.status === 303, 'status update');
    r = await fetch(BASE + `/admin/leads/${lid}/status`, { method: 'POST', headers: { Cookie: cookie, Origin: 'https://evil.example', 'Content-Type': 'application/x-www-form-urlencoded' }, body: 'status=LOST', redirect: 'manual' });
    ok(r.status === 403, 'cross-site admin post blocked');
    await fetch(BASE + `/admin/leads/${lid}/reply`, { method: 'POST', headers: { Cookie: cookie, Origin: BASE, 'Content-Type': 'application/x-www-form-urlencoded' }, body: 'subject=Hi&body=Thanks for your brief', redirect: 'manual' });
    const detail = await (await fetch(BASE + `/admin/leads/${lid}`, { headers: { Cookie: cookie } })).text();
    ok(detail.includes('Contacted') && detail.includes('Thanks for your brief'), 'detail shows status change and reply on timeline');
    const csv = await (await fetch(BASE + '/admin/leads.csv', { headers: { Cookie: cookie } })).text();
    ok(csv.includes('Ama Mensah'), 'CSV export');
    for (let i = 0; i < 6; i++) await login('nope');
    ok((await login('correct horse battery')).status === 429, 'login rate limit');
  } finally { srv.kill(); try { fs.unlinkSync(dataFile); } catch { } }
  console.log(fails ? `\n${fails} FAILED` : '\nALL PASSED'); process.exit(fails ? 1 : 0);
})();

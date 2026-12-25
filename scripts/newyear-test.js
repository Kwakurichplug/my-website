'use strict';
// Checks the store promo: prices, the day it ends, the off switch, and where its forms land.
const { spawn } = require('child_process'); const os = require('os'), path = require('path'), fs = require('fs');
let fails = 0; const ok = (c, m) => { console.log((c ? 'PASS ' : 'FAIL ') + m); if (!c) fails++; };
const NY = require('../content/newyear'), V = require('../views/newyear'), ART = require('../content/newyear-article'), P = NY.PROMO;
const t = iso => Date.parse(iso), text = h => String(h).replace(/<(script|style)[\s\S]*?<\/\1>/g, ' ').replace(/<[^>]+>/g, '').replace(/\s+/g, ' ');
const before = t(P.lastDay + 'T23:59:00Z'), after = t(NY.dayAfter(P.lastDay) + 'T00:00:30Z');

ok(NY.inSeason(before) && !NY.inSeason(after), 'the season price ends at midnight in Ghana after ' + P.lastDay);
for (const p of P.packages) for (const c of ['ghs', 'cad']) {
  ok(NY.priceOf(p, c, before) === Math.floor(p.normal[c] * (100 - P.percent) / 100), `${p.name} ${NY.money(c, NY.priceOf(p, c, before))} is ${P.percent}% off ${NY.money(c, p.normal[c])}`);
  ok(NY.priceOf(p, c, after) === p.normal[c], `${p.name} is ${NY.money(c, p.normal[c])} the day after`);
}
const inS = text(V.newYearPage({ now: before })), out = text(V.newYearPage({ now: after }));
ok(inS.includes(`${P.percent}% off`) && P.packages.every(p => inS.includes(NY.money('ghs', NY.priceOf(p, 'ghs', before)))), 'the page shows the season prices in season');
ok(!/% off|January 15|January 16/.test(out) && P.packages.every(p => out.includes(NY.money('ghs', p.normal.ghs))), 'the day after, the page shows normal prices and no discount words');
ok(!/undefined|NaN|\[object/.test(inS + out), 'no holes in the page');
ok(!/registered company|guarantee|most popular|places left|only \d+ left/i.test(inS), 'no claims we can’t stand behind');
const a1 = text(ART.bodyAt(before)), a2 = text(ART.bodyAt(after));
ok(a1.includes(`${P.percent}% off`) && !/% off/.test(a2) && a2.includes(NY.money('ghs', P.packages[0].normal.ghs)), 'the article follows the same prices and date');
const L = NY.toLead({ promo: P.id, package: 'full-house', country: 'Canada', shop: 'A Shop', price: '1' }, before);
ok(L.company === 'A Shop' && L.description.includes(NY.money('cad', NY.priceOf(P.packages[2], 'cad', before))) && L.needs.length > 0, 'a request carries our price, not one from the browser');
ok(inS.includes(`Ready in ${P.openDays} days`) && inS.includes(`The ${P.openDays} days start when we have your photos, your prices and your first payment.`), 'the page says how fast, and what starts the clock');
ok(!/\b(14|21) days|in 30 days, dep/.test(inS + a1), 'no older dates are left');
const { DESIGNS } = require('../content/designs'), DV = require('../views/designs');
const SHOW = DV.ready();
ok(SHOW.length >= 10 && SHOW.every(d => { const h = String(DV.designPage(d.id)); return h.includes(d.h) && !/undefined|\[object/.test(h); }) && DV.designPage('nope') === null, `all ${SHOW.length} finished designs open on their own page`);
ok(DESIGNS.every(d => NY.byId(d.fits) && d.has.length && d.suits && d.groups.length), 'every design says what it suits, what is in it and which package it fits');
ok(/Design: Sugar Lane Cakes/.test(NY.toLead({ promo: P.id, package: 'open-door', country: 'Ghana', design: 'cake' }, before).description), 'a request carries the design they liked');
ok(NY.toLead({ type: 'CONTACT', description: 'x' }).description === 'x', 'other forms are left alone');
if (!P.live) ok(NY.barOffers().length === 0, 'no offer bar while it is off');

(async () => {
  const run = async (extra, fn) => {
    const PORT = 3990 + Math.floor(Math.random() * 9), data = path.join(os.tmpdir(), `mj-ny-${process.pid}-${Date.now()}.json`);
    const s = spawn(process.execPath, [path.join(__dirname, '..', 'server.js')], { env: { ...process.env, PORT: String(PORT), DATA_FILE: data, DATABASE_URL: '', SMTP_HOST: '', SESSION_SECRET: 'test-secret-for-the-promo-checks', ...extra }, stdio: ['ignore', 'pipe', 'inherit'] });
    await new Promise(r => s.stdout.on('data', d => /site on/.test(d) && r()));
    try { await fn('http://127.0.0.1:' + PORT, data); } finally { s.kill(); }
  };
  await run({ NODE_ENV: 'development' }, async (B, data) => {
    ok((await fetch(B + P.path)).status === 200, 'the page opens for the team');
    const own = 'Make 15 pictures of your own, from your phone photos.', ownPage = await (await fetch(B + P.path)).text();
    ok(NY.ownLine() === own && ownPage.split(own).length === 4 && ART.bodyAt(Date.now()).includes('<strong>In all three:</strong> m' + own.slice(1)), 'the 15 pictures of their own are in all three packages and in the article');
    const pay = (await (await fetch(B + P.path)).text()).replace(/<[^>]+>/g, '');
    ok(P.depositPercent + P.webAppPercent < 100 && /60% when you book and the other 40% just before/.test(pay) && /60% when you book, 20% just before your site goes live, and the last 20% when your web app is ready/.test(pay) && /With Full House you pay 20% then, and the last 20% when your web app is ready/.test(pay), 'the page says how each package is paid, 60/40 and 60/20/20');
    const post = (o, json) => fetch(B + '/api/leads', { method: 'POST', redirect: 'manual', headers: { 'Content-Type': 'application/x-www-form-urlencoded', ...(json ? { Accept: 'application/json' } : {}) }, body: new URLSearchParams(o) });
    const r = await post({ promo: P.id, promo_form: 'book', package: 'warm-welcome', shop: 'Efua Fabrics', name: '', email: 'bad', country: 'Ghana' }), h = await r.text();
    ok(r.status === 422 && h.includes('Please check the marked fields') && h.includes('Efua Fabrics') && /value="warm-welcome" checked/.test(h), 'without JavaScript, mistakes come back on the same page with the answers kept');
    const g = await post({ promo: P.id, promo_form: 'book', package: 'warm-welcome', shop: 'Efua Fabrics', name: 'Efua Mensah', email: 'efua@example.com', phone: '0240000000', country: 'Ghana', consent: 'yes', form_started: String(Date.now() - 60000) }, true);
    ok(g.status === 200 && (await g.json()).ok, 'a good request is accepted');
    const lead = JSON.parse(fs.readFileSync(data, 'utf8')).leads[0];
    ok(lead.type === 'PROJECT' && !lead.spam && lead.company === 'Efua Fabrics' && /Warm Welcome, GH₵/.test(lead.description), 'it lands in Leads with the package and price');
    const w = await post({ promo: P.id, promo_form: 'partner', name: 'Kofi', email: 'kofi@example.com', idea: 'We deliver around Tema every day.', consent: 'yes', form_started: String(Date.now() - 60000) }, true);
    ok(w.status === 200, 'a partnership idea is accepted');
    ok(JSON.parse(fs.readFileSync(data, 'utf8')).leads.every(l => l.promo === P.name), 'both carry the promo’s name');
    ok((await fetch(B + P.path + '/designs/cake')).status === 200 && (await fetch(B + P.path + '/designs/nope')).status === 404, 'design pages open, and only real ones');
  });
  if (!P.live) await run({ NODE_ENV: 'production', SITE_URL: 'https://example.com' }, async B => {
    const get = u => new Promise((r, j) => require('http').get(B + u, { headers: { Host: 'example.com', 'X-Forwarded-Proto': 'https' } }, x => { let d = ''; x.on('data', c => d += c); x.on('end', () => r({ status: x.statusCode, body: d })); }).on('error', j));
    ok((await get('/')).status === 200, 'the live home page still opens');
    ok((await get(P.path)).status === 404 && (await get(P.path + '/designs/cake')).status === 404, 'on the live site the page and the designs are not there until it is switched on');
    ok(!(await get('/sitemap.xml')).body.includes(P.path), 'and it is not in the sitemap');
    if (!P.blog) ok((await get('/blog/' + ART.slug)).status === 404, 'and the article is not on the blog');
  });
  console.log(fails ? fails + ' failed' : 'store promo: all passed'); process.exit(fails ? 1 : 0);
})();

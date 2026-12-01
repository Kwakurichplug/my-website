'use strict';
// Maple Journey Technologies website — zero-build Node server.
const http = require('http');
const fs = require('fs');
const path = require('path');
const zlib = require('zlib');
const { URL } = require('url');

const S = require('./content/site');
const PROMO = require('./content/promos');
const P = require('./views/pages');
const F = require('./views/forms');
const A = require('./views/admin');
const X = require('./views/extra');
const { createStore, STATUSES } = require('./lib/store');
const { leadEmails, replyEmail } = require('./lib/mail');
const sec = require('./lib/security');

const PORT = Number(process.env.PORT || 3000);
const PROD = process.env.NODE_ENV === 'production';
const PUBLIC = path.join(__dirname, 'public');
const store = createStore();

// ---------- helpers ----------
const MIME = { '.css': 'text/css; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.svg': 'image/svg+xml', '.png': 'image/png', '.jpg': 'image/jpeg', '.ico': 'image/x-icon', '.webmanifest': 'application/manifest+json', '.txt': 'text/plain; charset=utf-8', '.xml': 'application/xml; charset=utf-8', '.pdf': 'application/pdf', '.woff2': 'font/woff2', '.webp': 'image/webp' };

const CSP = ["default-src 'self'", "script-src 'self' 'unsafe-inline' https://www.googletagmanager.com", "style-src 'self' 'unsafe-inline'", "font-src 'self'", "img-src 'self' data: https://www.google-analytics.com https://www.googletagmanager.com", "connect-src 'self' https://www.google-analytics.com https://*.google-analytics.com", "frame-ancestors 'none'", "base-uri 'self'", "form-action 'self'"].join('; ');

function baseHeaders(extra = {}) {
  return {
    'X-Content-Type-Options': 'nosniff', 'X-Frame-Options': 'DENY', 'Referrer-Policy': 'strict-origin-when-cross-origin',
    'Permissions-Policy': 'camera=(), microphone=(), geolocation=()', 'Content-Security-Policy': CSP,
    ...(PROD ? { 'Strict-Transport-Security': 'max-age=31536000; includeSubDomains' } : {}), ...extra
  };
}

// Small cache of compressed responses: pages rarely change between requests, and
// hashing is far cheaper than gzip. Bounded so memory stays flat.
const crypto = require('crypto');
const gzCache = new Map();
function gzipCached(buf) {
  const key = crypto.createHash('sha1').update(buf).digest('base64');
  let out = gzCache.get(key);
  if (out) { gzCache.delete(key); gzCache.set(key, out); return out; }
  out = zlib.gzipSync(buf);
  gzCache.set(key, out);
  if (gzCache.size > 300) gzCache.delete(gzCache.keys().next().value);
  return out;
}

function send(req, res, status, body, type = 'text/html; charset=utf-8', extra = {}) {
  let buf = Buffer.isBuffer(body) ? body : Buffer.from(String(body));
  const headers = baseHeaders({ 'Content-Type': type, ...extra });
  if (buf.length > 1024 && /gzip/.test(req.headers['accept-encoding'] || '') && /text|json|xml|svg|javascript|manifest/.test(type)) {
    buf = gzipCached(buf); headers['Content-Encoding'] = 'gzip'; headers['Vary'] = 'Accept-Encoding';
  }
  headers['Content-Length'] = buf.length;
  res.writeHead(status, headers);
  res.end(req.method === 'HEAD' ? undefined : buf);
}
const sendHtml = (req, res, s, status = 200, extra) => send(req, res, status, s.toString(), 'text/html; charset=utf-8', extra);
const redirect = (res, to, code = 303, extra = {}) => { res.writeHead(code, baseHeaders({ Location: to, ...extra })); res.end(); };
// Railway's edge sets X-Real-IP to the visitor's address (docs: Networking > Specs & Limits).
// The first X-Forwarded-For entry is client-controlled, so it is only a last resort.
const clientIp = req => (PROD ? String(req.headers['x-real-ip'] || '').trim() || String(req.headers['x-forwarded-for'] || '').split(',').pop().trim() : '') || req.socket.remoteAddress || '';

function serveStatic(req, res, pathname) {
  const file = path.normalize(path.join(PUBLIC, pathname));
  if (!file.startsWith(PUBLIC + path.sep)) return false;
  let st; try { st = fs.statSync(file); } catch { return false; }
  if (!st.isFile()) return false;
  const ext = path.extname(file).toLowerCase();
  // css/js are fingerprinted (?v=hash) and fonts never change: cache for a year.
  // Images keep their names when replaced, so cache them for 30 days.
  const cc = /^\/(css|js|fonts)\//.test(pathname) ? 'public, max-age=31536000, immutable' : /^\/img\//.test(pathname) ? 'public, max-age=2592000' : 'public, max-age=3600';
  send(req, res, 200, fs.readFileSync(file), MIME[ext] || 'application/octet-stream', { 'Cache-Control': cc });
  return true;
}

function readBody(req, limit = 64 * 1024) {
  return new Promise((resolve, reject) => {
    let size = 0; const chunks = [];
    req.on('data', c => { size += c.length; if (size > limit) { reject(Object.assign(new Error('too large'), { status: 413 })); req.destroy(); } else chunks.push(c); });
    req.on('end', () => {
      const raw = Buffer.concat(chunks).toString('utf8');
      const type = req.headers['content-type'] || '';
      if (type.includes('application/json')) { try { return resolve(JSON.parse(raw || '{}')); } catch { return reject(Object.assign(new Error('bad json'), { status: 400 })); } }
      const out = {};
      for (const [k, v] of new URLSearchParams(raw)) { if (k in out) out[k] = [].concat(out[k], v); else out[k] = v; }
      resolve(out);
    });
    req.on('error', reject);
  });
}

// Admin forms must come from this site (CSRF guard alongside SameSite=Strict cookies).
function sameOrigin(req) {
  const o = req.headers.origin || req.headers.referer || '';
  if (!o) return !PROD;
  try { return new URL(o).host === req.headers.host; } catch { return false; }
}

// ---------- validation ----------
const str = (v, max = 300) => (Array.isArray(v) ? v[0] : (v ?? '')).toString().trim().slice(0, max);
const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;
const urlOk = v => { if (!v) return true; try { const u = new URL(v); return u.protocol === 'https:' || u.protocol === 'http:'; } catch { return false; } };
const pick = (v, list) => list.includes(v) ? v : '';

function validateLead(b) {
  const type = ['PROJECT', 'AGENCY', 'CONTACT', 'CAREERS', 'PROFILE', 'EVENT'].includes(str(b.type)) ? str(b.type) : 'PROJECT';
  const lead = {
    type, name: str(b.name, 120), email: str(b.email, 200).toLowerCase(), phone: str(b.phone, 40), company: str(b.company, 160),
    agency_name: str(b.agency_name, 160), country: pick(str(b.country), F.COUNTRIES), description: str(b.description, 5000),
    needs: [].concat(b.needs || []).map(x => str(x, 60)).filter(x => F.NEEDS.includes(x)),
    existing_url: str(b.existing_url, 500), files_link: str(b.files_link, 500),
    budget: pick(str(b.budget), F.BUDGETS), currency: pick(str(b.currency), F.CURRENCIES), timeline: pick(str(b.timeline), F.TIMELINES),
    heard_from: pick(str(b.heard_from), F.HEARD), consent: str(b.consent) === 'yes', role: pick(str(b.role), F.ROLES),
    utm_source: str(b.utm_source, 100), utm_medium: str(b.utm_medium, 100), utm_campaign: str(b.utm_campaign, 100),
    landing_page: str(b.landing_page, 500), referrer: str(b.referrer, 500)
  };
  const e = {};
  if (lead.name.length < 2) e.name = 'Please fill this in.';
  if (!EMAIL.test(lead.email)) e.email = 'Please enter a valid email address.';
  if (type === 'EVENT') {
    const ev = PROMO.upcomingEvents().find(x => x.slug === str(b.event, 120));
    if (!ev) e.event = 'This event is no longer open for sign-up.';
    else { lead.description = `Event registration: ${ev.title} (${ev.timeLabel})`; lead.needs = []; lead.event_slug = ev.slug; }
  }
  if (type !== 'PROFILE' && type !== 'EVENT' && lead.description.length < 20) e.description = 'Please tell us a bit more (at least 20 characters).';
  if (type === 'CAREERS' && !lead.role) e.role = 'Please choose an area.';
  if (type === 'CAREERS' && lead.role) lead.needs = [lead.role];
  if (!lead.consent) e.consent = 'Please tick this box so we can reply to you.';
  if (type === 'PROJECT' || type === 'AGENCY') {
    if (!lead.needs.length) e.needs = 'Pick at least one option.';
    if (!lead.country) e.country = 'Please choose your country.';
    if (type === 'AGENCY' && lead.agency_name.length < 2) e.agency_name = 'Please fill this in.';
  }
  if (!urlOk(lead.existing_url)) e.existing_url = 'Please enter a full link starting with https://';
  if (!urlOk(lead.files_link)) e.files_link = 'Please enter a full link starting with https://';
  return { lead, errors: Object.keys(e).length ? e : null };
}

// ---------- admin session ----------
const COOKIE = 'mj_admin';
function currentUser(req) {
  const p = sec.unsign(sec.parseCookies(req.headers.cookie)[COOKIE]);
  if (!p) return null;
  const u = sec.adminUsers().find(x => x.email === p.email);
  return u ? { name: u.name, email: u.email } : null;
}
const cookieAttrs = `Path=/admin; HttpOnly; SameSite=Strict${PROD ? '; Secure' : ''}`;

// ---------- SEO files ----------
const DEPLOYED_ON = new Date().toISOString().slice(0, 10);
function sitemap() {
  const base = S.company.siteUrl;
  const urls = ['/', '/services', ...S.services.map(s => '/services/' + s.slug), '/work', ...S.work.map(w => '/work/' + w.slug), '/industries', '/process', '/agencies', '/about', '/contact', '/start-a-project', '/careers', '/company-profile', '/locations', ...X.locations.map(l => '/locations/' + l.slug), '/blog', ...X.posts.map(b => '/blog/' + b.slug), ...(PROMO.upcomingEvents().length ? ['/events', ...PROMO.upcomingEvents().map(e => '/events/' + e.slug)] : []), '/privacy', '/terms', '/cookies'];
  // Real change dates, not today's date on every request.
  // Pages change when we deploy, so use this release's start date (blog posts use their own dates).
  const SITE_UPDATED = DEPLOYED_ON;
  const postDate = Object.fromEntries(X.posts.map(b => ['/blog/' + b.slug, b.date]));
  return `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${urls.map(u => `<url><loc>${base}${u === '/' ? '/' : u}</loc><lastmod>${postDate[u] || SITE_UPDATED}</lastmod></url>`).join('\n')}\n</urlset>\n`;
}
// llms.txt: a plain summary for AI search tools (llmstxt.org). Public, marketing-level facts only.
const llms = () => {
  const b = S.company.siteUrl;
  const grp = S.groups.map(g => `## ${g.name}\n${g.line}\n` + S.services.filter(x => x.group === g.id).map(x => `- [${x.short}](${b}/services/${x.slug}): ${x.intro}`).join('\n')).join('\n\n');
  return `# ${S.company.name}\n\n> Full-service digital studio building custom software, websites, mobile apps, payments and fintech, Telegram and WhatsApp bots, AI and marketing for clients in Ghana, Canada and worldwide. We also build and run our own live products.\n\n${grp}\n\n## Our work\n` +
    S.work.map(w => `- [${w.name}](${b}/work/${w.slug}): ${w.summary}`).join('\n') +
    `\n\n## Company\n- [About](${b}/about)\n- [How we work](${b}/process)\n- [Industries](${b}/industries)\n- [For agencies](${b}/agencies)\n- [Blog](${b}/blog)\n- [Start a project](${b}/start-a-project)\n- [Contact](${b}/contact)\n`;
};

// IndexNow (Bing, Yandex, Seznam, Naver): tell search engines about our URLs after each deploy.
// The key is derived from SESSION_SECRET so it stays stable without another setting.
const INDEXNOW_KEY = process.env.INDEXNOW_KEY || require('crypto').createHash('sha256').update('indexnow:' + (process.env.SESSION_SECRET || 'dev')).digest('hex').slice(0, 32);
function pingIndexNow() {
  const base = S.company.siteUrl;
  if (!PROD || !/^https:\/\//.test(base) || /railway\.app|localhost/.test(base)) return;
  const urlList = [...sitemap().matchAll(/<loc>([^<]+)<\/loc>/g)].map(m => m[1]);
  fetch('https://api.indexnow.org/indexnow', { method: 'POST', headers: { 'Content-Type': 'application/json; charset=utf-8' }, body: JSON.stringify({ host: new URL(base).host, key: INDEXNOW_KEY, keyLocation: `${base}/${INDEXNOW_KEY}.txt`, urlList }) })
    .then(r => console.log(`[indexnow] submitted ${urlList.length} URLs: HTTP ${r.status}`)).catch(e => console.warn('[indexnow] failed', e.message));
}

const robots = () => `User-agent: *\nAllow: /\nDisallow: /admin\nDisallow: /api\nDisallow: /thank-you\n\nSitemap: ${S.company.siteUrl}/sitemap.xml\n`;

// ---------- router ----------
async function handle(req, res) {
  const url = new URL(req.url, 'http://local');
  let p;
  try { p = decodeURIComponent(url.pathname); } catch { return send(req, res, 400, 'Bad request', 'text/plain; charset=utf-8'); }
  // Strip trailing slash; collapse leading slashes so "//evil.com/" can never become an off-site redirect.
  if (p.length > 1 && p.endsWith('/')) return redirect(res, '/' + p.slice(0, -1).replace(/^[\/\\]+/, '') + url.search, 301);
  const q = Object.fromEntries(url.searchParams);
  const method = req.method;

  // Canonical host redirect (e.g. www → apex) when SITE_URL is set in production.
  if (PROD && process.env.SITE_URL && req.headers.host && p !== '/healthz') {
    const want = new URL(S.company.siteUrl).host;
    if (req.headers.host !== want) return redirect(res, S.company.siteUrl + req.url, 301);
  }

  if (method === 'GET' || method === 'HEAD') {
    if (p === '/healthz') return send(req, res, 200, 'ok', 'text/plain; charset=utf-8', { 'Cache-Control': 'no-store' });
    if (p === '/llms.txt') return send(req, res, 200, llms(), 'text/plain; charset=utf-8', { 'Cache-Control': 'public, max-age=3600' });
    if (p === '/' + INDEXNOW_KEY + '.txt') return send(req, res, 200, INDEXNOW_KEY, 'text/plain; charset=utf-8');
    if (p === '/robots.txt') return send(req, res, 200, robots(), 'text/plain; charset=utf-8');
    if (p === '/sitemap.xml') return send(req, res, 200, sitemap(), 'application/xml; charset=utf-8');
    if (p === '/') return sendHtml(req, res, P.home());
    if (p === '/services') return sendHtml(req, res, P.servicesHub());
    if (p.startsWith('/services/')) { const s = S.services.find(x => x.slug === p.slice(10)); if (s) return sendHtml(req, res, P.servicePage(s)); }
    if (p === '/work') return sendHtml(req, res, P.workIndex());
    if (p.startsWith('/work/')) { const w = S.work.find(x => x.slug === p.slice(6)); if (w) return sendHtml(req, res, P.caseStudy(w)); }
    if (p === '/locations') return sendHtml(req, res, X.locationsIndex());
    if (p.startsWith('/locations/')) { const l = X.locations.find(x => x.slug === p.slice(11)); if (l) return sendHtml(req, res, X.locationPage(l)); }
    if (p === '/blog') return sendHtml(req, res, X.blogIndex(typeof q.category === 'string' ? q.category : ''));
    // Retired posts point to their replacements so old links keep working
    const MOVED = { '/blog/what-is-an-escrow-payment-app': '/blog/accept-mobile-money-and-card-payments-online', '/blog/accept-mobile-money-on-your-website-ghana': '/blog/accept-mobile-money-and-card-payments-online', '/blog/telegram-whatsapp-bots-for-small-business': '/blog/sell-on-whatsapp-and-telegram' };
    if (MOVED[p]) return redirect(res, MOVED[p], 301);
    if (p.startsWith('/blog/')) { const b = X.posts.find(x => x.slug === p.slice(6)); if (b) return sendHtml(req, res, X.blogPost(b)); }
    if (p === '/industries') return sendHtml(req, res, P.industriesPage());
    if (p === '/process') return sendHtml(req, res, P.processPage());
    if (p === '/agencies') return sendHtml(req, res, P.agenciesPage());
    if (p === '/about') return sendHtml(req, res, P.aboutPage());
    if (['/privacy', '/terms', '/cookies'].includes(p)) return sendHtml(req, res, P.legal(p.slice(1)));
    if (p === '/events' && PROMO.upcomingEvents().length) return sendHtml(req, res, F.eventsIndex());
    if (p.startsWith('/events/')) { const ev = PROMO.upcomingEvents().find(x => x.slug === p.slice(8)); if (ev) return sendHtml(req, res, F.eventPage(ev, { sent: q.sent === '1' })); }
    if (p === '/careers') return sendHtml(req, res, F.careers({ sent: q.sent === '1' }));
    if (p === '/company-profile') return sendHtml(req, res, F.profile({ sent: q.sent === '1' }), 200, q.sent === '1' ? { 'X-Robots-Tag': 'noindex' } : {});
    if (p === '/contact') return sendHtml(req, res, F.contact({ sent: q.sent === '1' }));
    if (p === '/start-a-project') return sendHtml(req, res, F.startProject({ query: q, values: { utm_source: q.utm_source, utm_medium: q.utm_medium, utm_campaign: q.utm_campaign } }));
    if (p === '/thank-you') return sendHtml(req, res, F.thankYou(), 200, { 'X-Robots-Tag': 'noindex' });

    // Admin
    if (p === '/admin/login') return sendHtml(req, res, A.login(), 200, { 'Cache-Control': 'no-store' });
    if (p === '/admin' || p.startsWith('/admin/')) {
      const user = currentUser(req);
      if (!user) return redirect(res, '/admin/login');
      const nc = { 'Cache-Control': 'no-store', 'X-Robots-Tag': 'noindex' };
      if (p === '/admin') {
        const status = STATUSES.includes(q.status) ? q.status : '';
        const [rows, stats] = await Promise.all([store.listLeads({ status, q: str(q.q, 100) }), store.stats()]);
        return sendHtml(req, res, A.leads({ rows, stats, status, q: q.q, user, storeKind: store.kind, flash: str(q.flash, 300) }), 200, nc);
      }
      if (p === '/admin/leads.csv') {
        const rows = await store.listLeads({});
        const cols = ['created_at', 'status', 'type', 'name', 'email', 'phone', 'company', 'agency_name', 'country', 'needs', 'budget', 'currency', 'timeline', 'heard_from', 'existing_url', 'files_link', 'utm_source', 'utm_medium', 'utm_campaign', 'description'];
        const cell = v => { let s = Array.isArray(v) ? v.join('; ') : String(v ?? ''); if (/^[=+\-@]/.test(s)) s = "'" + s; return '"' + s.replace(/"/g, '""') + '"'; };
        const csv = [cols.join(','), ...rows.map(r => cols.map(c => cell(r[c])).join(','))].join('\r\n');
        return send(req, res, 200, '﻿' + csv, 'text/csv; charset=utf-8', { ...nc, 'Content-Disposition': 'attachment; filename="leads.csv"' });
      }
      const m = p.match(/^\/admin\/leads\/([a-f0-9]{24})$/);
      if (m) { const d = await store.getLead(m[1]); if (d) return sendHtml(req, res, A.leadDetail({ ...d, user, flash: q.flash }), 200, nc); }
    }

    if (serveStatic(req, res, p)) return;
    return sendHtml(req, res, P.notFound(), 404);
  }

  if (method === 'POST') {
    // Public lead endpoint
    if (p === '/api/leads') {
      const ip = clientIp(req);
      const wantsJson = (req.headers.accept || '').includes('application/json');
      const b = await readBody(req);
      // Honeypot or too-fast submission: pretend success, save nothing.
      const started = Number(str(b.form_started));
      if (str(b.website_url) || (started && Date.now() - started < 2500)) {
        return wantsJson ? send(req, res, 200, JSON.stringify({ ok: true, redirect: '/thank-you' }), 'application/json') : redirect(res, '/thank-you');
      }
      const { lead, errors } = validateLead(b);
      if (errors) {
        if (wantsJson) return send(req, res, 422, JSON.stringify({ ok: false, errors }), 'application/json');
        const view = lead.type === 'CAREERS' ? F.careers({ values: { ...b, consent: lead.consent }, errors }) : lead.type === 'PROFILE' ? F.profile({ values: { ...b, consent: lead.consent }, errors }) : lead.type === 'EVENT' && lead.event_slug ? F.eventPage(PROMO.upcomingEvents().find(x => x.slug === lead.event_slug), { values: { ...b, consent: lead.consent }, errors }) : lead.type === 'CONTACT' ? F.contact({ values: { ...b, consent: lead.consent }, errors }) : F.startProject({ values: { ...b, needs: lead.needs, consent: lead.consent, type: lead.type === 'AGENCY' ? 'agency' : '' }, errors });
        return sendHtml(req, res, view, 422);
      }
      // Rate limit counts only submissions that would be saved (validation errors don't use
      // up the allowance). 10/hour per IP leaves room for offices and mobile carriers that
      // share one public address.
      if (!sec.rateLimit('lead:' + ip, 10, 3600e3)) {
        const msg = 'Too many submissions from your connection. Please try again later, or WhatsApp us.';
        return wantsJson ? send(req, res, 429, JSON.stringify({ ok: false, message: msg }), 'application/json') : sendHtml(req, res, F.tooMany(), 429);
      }
      lead.ip_hash = sec.ipHash(ip); lead.user_agent = str(req.headers['user-agent'], 300);
      // Never lose an enquiry: if the database can't take it, log the full lead (Railway
      // keeps deploy logs) and still try the email alert. The visitor sees normal success.
      let saved;
      try { saved = await store.createLead(lead); }
      catch (e) {
        saved = { ...lead, id: 'unsaved-' + Date.now().toString(36), status: 'NEW', created_at: new Date().toISOString() };
        console.error(`[lead:UNSAVED] database error: ${e.message} :: ${JSON.stringify(saved)}`);
      }
      // Any email that doesn't go out is written on the lead's timeline so the team sees it in admin.
      leadEmails(saved).then(async r => {
        const failed = r.map(x => x.status === 'fulfilled' ? x.value : { sent: false, kind: 'Email', errors: [x.reason && x.reason.message] }).filter(v => v && !v.sent);
        if (!failed.length || String(saved.id).startsWith('unsaved-') || !storeReady) return;
        const why = require('./lib/smtp-pool').configured() ? 'the mail server refused or could not be reached' : 'email (SMTP) is not set up';
        await store.addNote(saved.id, failed.map(f => `${f.kind || 'Email'} not sent: ${why}.`).join('\n'), 'Website', 'email_not_sent');
      }).catch(e => console.error('[mail]', e.message));
      const to = lead.type === 'EVENT' ? `/events/${lead.event_slug}?sent=1` : ({ CONTACT: '/contact?sent=1', CAREERS: '/careers?sent=1', PROFILE: '/company-profile?sent=1' }[lead.type] || '/thank-you');
      return wantsJson ? send(req, res, 200, JSON.stringify({ ok: true, redirect: to }), 'application/json') : redirect(res, to);
    }

    if (p === '/admin/login') {
      const ip = clientIp(req);
      if (!sameOrigin(req)) return send(req, res, 403, 'Forbidden', 'text/plain');
      if (!sec.rateLimit('login:' + ip, 5, 15 * 60e3)) return sendHtml(req, res, A.login({ error: 'Too many attempts. Try again in 15 minutes.' }), 429);
      const b = await readBody(req, 8 * 1024);
      const email = str(b.email, 200).toLowerCase();
      const u = sec.adminUsers().find(x => x.email === email);
      if (!u || !sec.verifyPassword(str(b.password, 200), u.hash)) return sendHtml(req, res, A.login({ error: 'Email or password is not right.' }), 401);
      const token = sec.sign({ email: u.email, exp: Date.now() + 12 * 3600e3 });
      return redirect(res, '/admin', 303, { 'Set-Cookie': `${COOKIE}=${token}; ${cookieAttrs}; Max-Age=43200` });
    }

    if (p.startsWith('/admin/')) {
      const user = currentUser(req);
      if (!user) return redirect(res, '/admin/login');
      if (!sameOrigin(req)) return send(req, res, 403, 'Forbidden', 'text/plain');
      if (p === '/admin/logout') return redirect(res, '/admin/login', 303, { 'Set-Cookie': `${COOKIE}=; ${cookieAttrs}; Max-Age=0` });
      if (p === '/admin/email-test') {
        if (!sec.rateLimit('mailtest:' + user.email, 5, 60 * 60e3)) return redirect(res, '/admin?flash=' + encodeURIComponent('Too many test emails. Try again in an hour.'));
        const pool = require('./lib/smtp-pool');
        let flash;
        if (!pool.configured()) flash = 'Email is not set up yet: add SMTP_HOST, SMTP_PORT, SMTP_USER and SMTP_PASS in Railway.';
        else {
          const r = await pool.sendWithFallback({ to: user.email, subject: 'Maple Journey website: test email', text: `Hi ${user.name || ''},\n\nThis test was sent from the website admin at ${new Date().toISOString()}. If you can read it, lead emails are working.\n\nMaple Journey Technologies` }, 'Maple Journey Technologies');
          flash = r.sent ? `Test email sent to ${user.email} via ${r.via}. Check the inbox (and spam).` : `Test email failed: ${(r.errors || []).join(' | ').slice(0, 220)}`;
          await pool.verifyAll().catch(() => {});
        }
        return redirect(res, '/admin?flash=' + encodeURIComponent(flash));
      }
      const m = p.match(/^\/admin\/leads\/([a-f0-9]{24})\/(status|notes|reply)$/);
      if (m) {
        const [, lid, action] = m; const b = await readBody(req, 32 * 1024);
        const d = await store.getLead(lid); if (!d) return sendHtml(req, res, P.notFound(), 404);
        const who = user.name || user.email;
        let flash = '';
        if (action === 'status' && STATUSES.includes(str(b.status))) { await store.updateStatus(lid, str(b.status), who); flash = 'Status updated.'; }
        if (action === 'notes' && str(b.note, 5000)) { await store.addNote(lid, str(b.note, 5000), who); flash = 'Note saved.'; }
        if (action === 'reply' && str(b.body, 10000)) {
          const r = await replyEmail({ to: d.lead.email, subject: str(b.subject, 200) || 'Your project', body: str(b.body, 10000), sender: who }).catch(e => ({ sent: false, error: e.message }));
          await store.addNote(lid, `Subject: ${str(b.subject, 200)}\n\n${str(b.body, 10000)}`, who, r.sent ? 'email_sent' : 'email_not_sent');
          flash = r.sent ? 'Reply sent.' : 'Email is not set up yet (SMTP), so the reply was saved on the timeline but not sent.';
          if (r.sent && d.lead.status === 'NEW') await store.updateStatus(lid, 'CONTACTED', who);
        }
        return redirect(res, `/admin/leads/${lid}?flash=${encodeURIComponent(flash)}`);
      }
    }
  }

  return send(req, res, 405, 'Method not allowed', 'text/plain; charset=utf-8', { Allow: 'GET, HEAD, POST' });
}

const server = http.createServer((req, res) => {
  handle(req, res).catch(err => {
    console.error(err);
    if (!res.headersSent) send(req, res, err.status || 500, err.status === 413 ? 'Request too large' : 'Something went wrong', 'text/plain; charset=utf-8');
  });
});

// Start serving straight away; the database connects in the background and keeps
// retrying, so a database blip at deploy time can't take the whole site offline.
let storeReady = false;
function initStore(attempt = 1) {
  store.init().then(() => { storeReady = true; console.log(`[store] ready (${store.kind})${attempt > 1 ? ' after ' + attempt + ' attempts' : ''}`); })
    .catch(err => { console.error(`[store] not ready (attempt ${attempt}): ${err.message}`); setTimeout(() => initStore(attempt + 1), Math.min(30000, 2000 * attempt)); });
}
initStore();
{
  server.listen(PORT, () => {
    setTimeout(pingIndexNow, 20000);
    console.log(`Maple Journey site on :${PORT} (store: ${store.kind}${PROD ? ', production' : ''})`);
    const pool = require('./lib/smtp-pool');
    pool.verifyAll().then(async () => {
      // Optional: MAIL_TEST_TO=someone@example.com sends one test email after each start-up.
      const to = (process.env.MAIL_TEST_TO || '').trim();
      if (!to || !pool.configured()) return;
      const r = await pool.sendWithFallback({ to, subject: 'Maple Journey website — email test', text: `This is a test from the Maple Journey website (${new Date().toISOString()}). If you got this, lead emails work.` }, 'Maple Journey Technologies');
      console.log(`[mail:test] to=${to} ${r.sent ? 'SENT via ' + r.via : 'FAILED'}`);
    }).catch(e => console.warn('[mail:verify] error', e.message));
  });
}

module.exports = { validateLead };

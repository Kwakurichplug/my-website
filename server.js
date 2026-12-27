'use strict';
// Maple Journey Technologies website — zero-build Node server.
const http = require('http');
const fs = require('fs');
const path = require('path');
const zlib = require('zlib');
const { URL } = require('url');

const S = require('./content/site');
const STARTS = require('./content/starts'), ST = require('./lib/starts'), STV = require('./views/starts');
const PROMO = require('./content/promos');
const NY = require('./content/newyear'); const NYV = require('./views/newyear'); const DV = require('./views/designs');
const P = require('./views/pages');
const F = require('./views/forms');
const A = require('./views/admin');
const X = require('./views/extra');
const { createStore, STATUSES } = require('./lib/store');
const { leadEmails, replyEmail } = require('./lib/mail');
const sec = require('./lib/security');
const T = require('./lib/team');
const LIBRARY = require('./lib/library');
const JOURNEY = require('./lib/journey');
const MAILS = require('./lib/mails');
const APPS = require('./lib/apps');
const CARE = require('./lib/lead-care');
const JOBS = require('./lib/jobs');
const DRIVE = require('./lib/drive'); const DRV = require('./content/drive');
const BOOK = require('./lib/bookings'), BR = require('./lib/booking-routes'); // store bookings and their client emails

const PORT = Number(process.env.PORT || 3000);
const PROD = process.env.NODE_ENV === 'production';
const PUBLIC = path.join(__dirname, 'public');
const store = createStore();

// ---------- helpers ----------
const MIME = { '.css': 'text/css; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.svg': 'image/svg+xml', '.png': 'image/png', '.jpg': 'image/jpeg', '.ico': 'image/x-icon', '.webmanifest': 'application/manifest+json', '.txt': 'text/plain; charset=utf-8', '.xml': 'application/xml; charset=utf-8', '.pdf': 'application/pdf', '.woff2': 'font/woff2', '.webp': 'image/webp', '.wav': 'audio/wav', '.mp3': 'audio/mpeg', '.mp4': 'video/mp4' };

const CSP = ["default-src 'self'", "script-src 'self' 'unsafe-inline' https://www.googletagmanager.com", "style-src 'self' 'unsafe-inline'", "font-src 'self'", "img-src 'self' data: https://www.google-analytics.com https://www.googletagmanager.com", "connect-src 'self' https://www.google-analytics.com https://*.google-analytics.com", "frame-ancestors 'none'", "base-uri 'self'", "form-action 'self'"].join('; ');

function baseHeaders(extra = {}) {
  return {
    'X-Content-Type-Options': 'nosniff', 'X-Frame-Options': 'DENY', 'Referrer-Policy': 'strict-origin-when-cross-origin',
    'Permissions-Policy': 'camera=(), microphone=(self), geolocation=()', 'Content-Security-Policy': CSP,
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

// ---------- built for heavy traffic ----------
// Public pages are the same for every visitor, so each is built once and kept ready-compressed
// (brotli + gzip) for a couple of minutes. Pages with forms are always built fresh.
const PAGE_TTL = 120e3;
const pageCache = new Map();
function packBody(buf, type) {
  const etag = '"' + crypto.createHash('sha1').update(buf).digest('base64').slice(0, 22) + '"';
  const zipOk = buf.length > 1024 && /text|json|xml|svg|javascript|manifest/.test(type);
  return { buf, type, etag, br: zipOk ? zlib.brotliCompressSync(buf, { params: { [zlib.constants.BROTLI_PARAM_QUALITY]: 9 } }) : null, gz: zipOk ? zlib.gzipSync(buf, { level: 9 }) : null };
}
function sendPacked(req, res, e, extra = {}) {
  const headers = baseHeaders({ 'Content-Type': e.type, ETag: e.etag, ...extra });
  if (req.headers['if-none-match'] === e.etag) { res.writeHead(304, headers); return res.end(); }
  const ae = req.headers['accept-encoding'] || '';
  let body = e.buf;
  if (e.br && /\bbr\b/.test(ae)) { body = e.br; headers['Content-Encoding'] = 'br'; }
  else if (e.gz && /gzip/.test(ae)) { body = e.gz; headers['Content-Encoding'] = 'gzip'; }
  if (e.br || e.gz) headers.Vary = 'Accept-Encoding';
  headers['Content-Length'] = body.length;
  res.writeHead(200, headers);
  res.end(req.method === 'HEAD' ? undefined : body);
}
function pageHtml(req, res, key, render) {
  let e = pageCache.get(key);
  if (!e || e.at < Date.now() - PAGE_TTL) {
    e = { ...packBody(Buffer.from(render().toString()), 'text/html; charset=utf-8'), at: Date.now() };
    pageCache.set(key, e);
    if (pageCache.size > 400) pageCache.delete(pageCache.keys().next().value);
  }
  return sendPacked(req, res, e, { 'Cache-Control': 'public, max-age=60' });
}
// Static files live in memory after the first request (they only change with a deploy).
const fileCache = new Map(); let fileCacheBytes = 0; const FILE_CACHE_MAX = 160 * 1024 * 1024;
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
  const cc = /^\/(css|js|fonts)\//.test(pathname) ? 'public, max-age=31536000, immutable' : /^\/(img|sounds)\//.test(pathname) ? 'public, max-age=2592000' : 'public, max-age=3600';
  const type = MIME[ext] || 'application/octet-stream';
  let e = fileCache.get(file);
  if (e && e.mtime !== st.mtimeMs) { fileCacheBytes -= e.size; fileCache.delete(file); e = null; }
  if (!e && st.size <= 8 * 1024 * 1024 && fileCacheBytes + st.size < FILE_CACHE_MAX) {
    e = { ...packBody(fs.readFileSync(file), type), mtime: st.mtimeMs }; e.size = e.buf.length + (e.br ? e.br.length : 0) + (e.gz ? e.gz.length : 0);
    fileCache.set(file, e); fileCacheBytes += e.size;
  }
  // iPhones ask for a video in pieces and won't play it without them.
  if (e && ext === '.mp4') {
    const m = /^bytes=(\d*)-(\d*)$/.exec(req.headers.range || ''), n = e.buf.length, h = { 'Content-Type': type, 'Cache-Control': cc, 'Accept-Ranges': 'bytes', ETag: e.etag };
    if (m && (m[1] || m[2])) {
      const a = m[1] ? Number(m[1]) : Math.max(0, n - Number(m[2])), b = m[1] && m[2] ? Math.min(Number(m[2]), n - 1) : n - 1;
      if (a > b || a >= n) { res.writeHead(416, baseHeaders({ ...h, 'Content-Range': `bytes */${n}` })); res.end(); return true; }
      res.writeHead(206, baseHeaders({ ...h, 'Content-Range': `bytes ${a}-${b}/${n}`, 'Content-Length': b - a + 1 })); res.end(req.method === 'HEAD' ? undefined : e.buf.subarray(a, b + 1)); return true;
    }
    sendPacked(req, res, e, { 'Cache-Control': cc, 'Accept-Ranges': 'bytes' }); return true;
  }
  if (e) { sendPacked(req, res, e, { 'Cache-Control': cc, ...(pathname === '/docs/picture-guide.pdf' ? { 'X-Robots-Tag': 'noindex' } : {}) }); return true; }
  // Big files (PDFs, videos) stream from disk instead of filling memory.
  const etag = '"' + st.size.toString(36) + '-' + Math.round(st.mtimeMs).toString(36) + '"';
  const headers = baseHeaders({ 'Content-Type': type, 'Cache-Control': cc, ETag: etag, 'Content-Length': st.size });
  if (req.headers['if-none-match'] === etag) { res.writeHead(304, headers); res.end(); return true; }
  res.writeHead(200, headers);
  if (req.method === 'HEAD') { res.end(); return true; }
  fs.createReadStream(file).on('error', () => res.destroy()).pipe(res);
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

function readRaw(req, limit) {
  return new Promise((resolve, reject) => {
    let size = 0; const chunks = [];
    req.on('data', c => { size += c.length; if (size > limit) { reject(Object.assign(new Error('too large'), { status: 413 })); req.destroy(); } else chunks.push(c); });
    req.on('end', () => resolve(Buffer.concat(chunks)));
    req.on('error', reject);
  });
}

// Admin forms must come from this site (CSRF guard alongside SameSite=Strict cookies).
function sameOrigin(req) {
  // Browsers set Sec-Fetch-Site themselves and pages can't fake it: trust it when present.
  const site = req.headers['sec-fetch-site'];
  if (site) return site === 'same-origin' || site === 'none';
  const origin = req.headers.origin && req.headers.origin !== 'null' ? req.headers.origin : '';
  const o = origin || req.headers.referer || '';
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
const SESSION_MS = 30 * 864e5; // stay signed in for 30 days (changing a password signs out everywhere)
function currentUser(req) {
  const pass = sec.unsign(sec.parseCookies(req.headers.cookie)[COOKIE]), u = T.fromSession(pass);
  return u ? { ...u, by_link: !!pass.l } : null; // a copy: per-request flags must not leak into the shared cache
}
// A helper's sign-in opens these addresses and no others; everything else in the portal answers with their jobs.
const HELPER_GET = /^\/admin\/(jobs(\/.*)?|notifications(\.json)?|n\/[a-f0-9]{24}|settings)$/;
const HELPER_POST = /^\/admin\/(logout|jobs\/.*|push\/(subscribe|unsubscribe|test)|notifications\/read-all|settings\/password)$/;
// A picture somebody sent with an application: only a picture, never kept by a browser, never a page.
const startsPic = (req, res, d) => send(req, res, 200, d, 'image/jpeg', { 'Cache-Control': 'private, no-store', 'X-Robots-Tag': 'noindex', 'Content-Disposition': 'inline; filename="picture.jpg"', 'Cross-Origin-Resource-Policy': 'same-origin', 'Content-Security-Policy': "default-src 'none'; sandbox" });
const quiet = () => STARTS.listed() ? {} : { 'X-Robots-Tag': 'noindex, nofollow, noarchive' };
const ME_COOKIE = 'mj_starts', meAttrs = `Path=${STARTS.PATH}/me; HttpOnly; SameSite=Lax${PROD ? '; Secure' : ''}`;
const cookieAttrs = `Path=/admin; HttpOnly; SameSite=Strict${PROD ? '; Secure' : ''}`;

// ---------- SEO files ----------
const DEPLOYED_ON = new Date().toISOString().slice(0, 10);
function sitemap() {
  const base = S.company.siteUrl;
  const urls = ['/', '/services', ...S.services.map(s => '/services/' + s.slug), '/work', ...S.work.map(w => '/work/' + w.slug), '/industries', '/process', '/agencies', '/about', '/group', '/contact', ...(NY.PROMO.live ? [NY.PROMO.path] : []), ...(STARTS.listed() ? [STARTS.PATH] : []), ...(require('./content/snapstudio').live ? ['/snapstudio'] : []), '/start-a-project', '/careers', '/company-profile', ...(LIBRARY.configured() ? ['/library'] : []), '/locations', ...X.locations.map(l => '/locations/' + l.slug), '/blog', ...X.posts.map(b => '/blog/' + b.slug), ...(PROMO.upcomingEvents().length ? ['/events', ...PROMO.upcomingEvents().map(e => '/events/' + e.slug)] : []), '/privacy', '/terms', '/cookies'];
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
    S.work.map(w => `- [${w.name}](${b}/work/${w.slug}): ${w.summary}${w.soon ? '' : ` Live site: ${w.url}`}`).join('\n') +
    `\n\n## Company\n${S.company.name} is part of ${S.parent.name}.\n- [Our group](${b}/group)\n- [About](${b}/about)\n- [How we work](${b}/process)\n- [Industries](${b}/industries)\n- [For agencies](${b}/agencies)\n- [Blog](${b}/blog)\n- [Start a project](${b}/start-a-project)\n- [Contact](${b}/contact)\n`;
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

// Everyone may read the public site. Search engines and AI assistants are named explicitly so
// they can find and cite us (ChatGPT, Claude, Perplexity, Gemini, Copilot, Apple, Meta, etc.).
const ROBOT_AGENTS = ['Googlebot', 'Google-Extended', 'Bingbot', 'Applebot', 'Applebot-Extended', 'DuckDuckBot', 'GPTBot', 'OAI-SearchBot', 'ChatGPT-User', 'ClaudeBot', 'Claude-SearchBot', 'Claude-User', 'anthropic-ai', 'PerplexityBot', 'Perplexity-User', 'CCBot', 'meta-externalagent', 'cohere-ai', 'YandexBot'];
const ROBOT_RULES = 'Allow: /\nDisallow: /admin\nDisallow: /portal\nDisallow: /api\nDisallow: /thank-you\n' + (LIBRARY.configured() ? 'Disallow: /library/my/\nDisallow: /library/get/\nDisallow: /library/o/\nDisallow: /library/in/\nDisallow: /library/leave/\n' : '');
const robots = () => `${ROBOT_AGENTS.map(a => `User-agent: ${a}`).join('\n')}\n${ROBOT_RULES}\nUser-agent: *\n${ROBOT_RULES}\nSitemap: ${S.company.siteUrl}/sitemap.xml\n# Summary for AI assistants: ${S.company.siteUrl}/llms.txt\n`;

// ---------- Maple Journey Mails (the shared info@ mailbox) ----------
// lib/mails.js decides what each person may see; a private email answers exactly like one that doesn't exist.
const mailNone = (req, res) => sendHtml(req, res, P.notFound(), 404, { 'Cache-Control': 'no-store', 'X-Robots-Tag': 'noindex' });
const mailList = v => [].concat(v || []).map(x => str(x, 300)).filter(Boolean);
async function mailShow(req, res, user, tid, extra = {}, status = 200) {
  const c = await MAILS.conversation(user, tid); if (!c) return mailNone(req, res);
  // Codes and sign-in links aren't kept here: they are read from the mailbox while the page opens.
  for (const m of c.msgs.filter(m => m.dir === 'in' && !m.body && ['code', 'system'].includes(m.kind)).slice(-3)) {
    try { const l = await MAILS.live(m); if (l) { m.live = l.text; m.subject = l.subject; m.atts = l.atts; if (c.msgs.length === 1) c.sum.subject = l.subject || c.sum.subject; } else m.sealed = 'This email isn’t in the mailbox any more.'; }
    catch (e) { console.warn('[mails] live read:', e.message); m.sealed = 'The mailbox didn’t answer just now. Open this page again in a minute.'; }
  }
  for (const m of c.msgs) if (m.dir === 'in' && !m.body && m.live === undefined && !m.sealed && ['code', 'system'].includes(m.kind)) m.sealed = 'An older account email. It’s still in the mailbox.';
  await MAILS.seen(user, c); user.mails = await MAILS.counts(user);
  await store.clearMailAlerts(user.email, '/admin/mails/' + tid).catch(() => {}); user.unread = await store.unreadCount(user.email).catch(() => user.unread);
  const d = c.thread.lead_id ? await store.getLead(c.thread.lead_id).catch(() => null) : null;
  return sendHtml(req, res, require('./views/mails').show({ user, c, a: MAILS.answering(c), nonce: crypto.randomBytes(12).toString('hex'), writers: MAILS.writers(user, tid), lead: d && T.canSee(user, d.lead) ? d.lead : null, ...extra }), status, { 'Cache-Control': 'no-store', 'X-Robots-Tag': 'noindex' });
}
async function mailsGet(req, res, { p, q, user, nc }) {
  if (!MAILS.canOpen(user)) return mailNone(req, res);
  if (!storeReady) return send(req, res, 503, 'The portal is starting. Please try again in a minute.', 'text/plain; charset=utf-8', nc);
  const V = require('./views/mails'), json = o => send(req, res, 200, JSON.stringify(o), 'application/json', nc);
  if (p === '/admin/mails.json') { const l = await MAILS.list(user, { filter: 'all' }); return json({ ...l.counts, stamp: crypto.createHash('sha1').update([...l.items.slice(0, 60).map(x => [x.newest.id, x.unread, x.needs, x.done, x.some].join()), ...l.web.map(x => x.lead.id)].join('|')).digest('hex').slice(0, 16) }); }
  if ((p === '/admin/mails' && q.f === 'starts') || p.startsWith('/admin/mails/starts/')) {
    const PS = require('./views/portal-starts'), c = await ST.counts(); if (!c || !ST.shown(c)) return mailNone(req, res);
    const msg = { flash: str(q.flash, 300), error: str(q.error, 300) }, main = MAILS.isMain(user);
    if (p === '/admin/mails') { const tab = pick(q.t, PS.TABS.map(t => t[0])) || 'read'; return sendHtml(req, res, PS.list({ user, tab, c, main, ...msg, items: await store.listStarts(tab === 'list' ? { kind: 'list', stage: 'read' } : { stage: tab }) }), 200, nc); }
    const pic = p.match(/^\/admin\/mails\/starts\/([a-f0-9]{24})\/photo\/([a-f0-9]{24})$/); if (pic) { const d = await store.startPhoto(pic[1], pic[2]); return d ? startsPic(req, res, d) : mailNone(req, res); }
    const sid = p.match(/^\/admin\/mails\/starts\/([a-f0-9]{24})$/), r = sid && await store.getStart(sid[1]); if (!r) return mailNone(req, res);
    return sendHtml(req, res, PS.one({ user, r, c, photos: await store.startPhotos(r.id), ...msg }), 200, nc);
  }
  if (p === '/admin/mails') {
    const filter = ['answer', 'all', 'me', 'spam'].includes(q.f) && (q.f !== 'me' || MAILS.isMain(user)) ? q.f : 'answer', find = str(q.q, 80), l = await MAILS.list(user, { filter, find }), items = l.items.slice(0, 200);
    if (q.part === '1') return sendHtml(req, res, V.rows({ user, items, filter, find }), 200, nc);
    return sendHtml(req, res, V.list({ user, items, counts: l.counts, filter, find, starts: await ST.counts(), flash: str(q.flash, 300), error: str(q.error, 300) }), 200, nc);
  }
  if (p === '/admin/mails/settings') return MAILS.isMain(user) ? sendHtml(req, res, V.settings({ user, flash: str(q.flash, 300), error: str(q.error, 300) }), 200, nc) : mailNone(req, res);
  const one = p.match(/^\/admin\/mails\/([a-f0-9]{24})(\.json)?$/);
  if (one && one[2]) { const c = await MAILS.conversation(user, one[1]); return c ? json({ last: c.msgs[c.msgs.length - 1].id, writing: MAILS.writers(user, one[1]) }) : mailNone(req, res); }
  if (one) return mailShow(req, res, user, one[1], { flash: q.sent === '1' ? 'Sent. It’s below, and the other directors can see it was answered.' : str(q.flash, 300), error: str(q.error, 300) });
  const part = p.match(/^\/admin\/mails\/m\/([a-f0-9]{24})\/(original|file\/([0-9A-Z.]{1,30}))$/), m = part && await MAILS.message(user, part[1]);
  if (!m || m.dir !== 'in') return mailNone(req, res);
  const plain = (code, t) => send(req, res, code, t, 'text/plain; charset=utf-8', { ...nc, 'X-Frame-Options': 'SAMEORIGIN', 'Content-Security-Policy': "default-src 'none'; frame-ancestors 'self'" });
  if (!sec.rateLimit('mailopen:' + user.email, 400, 3600e3)) return plain(429, 'That’s a lot of files in one hour. Please try again a little later.');
  try {
    if (part[2] === 'original') {
      const h = await MAILS.original(m); if (h === null) return plain(404, 'This email isn’t in the mailbox any more.');
      // Sealed: no scripts, no forms, no links out, and nothing from the internet unless the reader asked for pictures.
      const safe = h.replace(/<(\/?)\s*(link|base|meta|script|iframe|frame|frameset|object|embed|applet|form|portal|audio|video|source|track)\b/gi, '<$1x-$2');
      const doc = Buffer.from(`<!doctype html><html><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><style>body{margin:12px;font:15px/1.5 system-ui,sans-serif;overflow-wrap:anywhere}img{max-width:100%;height:auto}</style></head><body>${safe}</body></html>`); // sent straight out: an email's pictures don't belong in the page cache
      res.writeHead(200, baseHeaders({ ...nc, 'Content-Type': 'text/html; charset=utf-8', 'Content-Length': doc.length, 'X-Frame-Options': 'SAMEORIGIN', 'Referrer-Policy': 'no-referrer', 'X-DNS-Prefetch-Control': 'off', 'Content-Security-Policy': `sandbox; default-src 'none'; style-src 'unsafe-inline'; img-src data:${q.pics === '1' ? ' https:' : ''}; frame-ancestors 'self'; base-uri 'none'; form-action 'none'` })); return res.end(doc);
    }
    let a = m.atts.find(x => x.part === part[3]);
    if (!a && ['code', 'system'].includes(m.kind)) a = ((await MAILS.live(m)) || { atts: [] }).atts.find(x => x.part === part[3]);
    if (!a || a.doc || V.risky(a)) return plain(404, 'This file doesn’t open here.');
    const buf = await MAILS.file(m, a.part); if (!buf) return plain(404, 'This email isn’t in the mailbox any more.');
    if (!buf.length) return plain(413, a.size ? 'This file is too big to open here. It’s still in the mailbox.' : 'This file is empty.');
    const pic = /^image\/(png|jpeg|gif|webp)$/.test(a.type), name = a.name.replace(/["\\\r\n]/g, '').replace(/[^\x20-\x7e]/g, '_') || 'file';
    return send(req, res, 200, buf, pic || a.type === 'application/pdf' ? a.type : 'application/octet-stream', { ...nc, 'Cache-Control': 'private, no-store', 'Content-Security-Policy': "default-src 'none'; img-src 'self'; sandbox", 'Content-Disposition': `${pic ? 'inline' : 'attachment'}; filename="${name}"; filename*=UTF-8''${encodeURIComponent(a.name.toWellFormed()).replace(/['()*]/g, c => '%' + c.charCodeAt(0).toString(16).toUpperCase())}` });
  } catch (e) { console.warn('[mails] open:', e.message); return plain(503, e.code === 'BUSY' ? 'A few files are opening at once. Please try again in a moment.' : 'The mailbox didn’t answer just now. Please try again in a minute.'); }
}
async function mailsPost(req, res, { p, user }) {
  if (!MAILS.canOpen(user) || !storeReady) return mailNone(req, res);
  const b = await readBody(req, 128 * 1024), go = (path, msg, bad) => redirect(res, `${path}${msg ? `?${bad ? 'error' : 'flash'}=${encodeURIComponent(msg)}` : ''}`);
  if (p === '/admin/mails/settings') return await MAILS.settings(user, { who: mailList(b.who), senders: String(b.senders || '').slice(0, 20000).split(/[\s,;]+/), library: b.library === '1', own: String(b.own || '').slice(0, 5000).split(/[\s,;]+/) }) ? go('/admin/mails/settings', 'Saved.') : mailNone(req, res);
  if (p.startsWith('/admin/mails/starts/')) {
    const HOME = '/admin/mails', to = (t, msg, bad) => redirect(res, `${HOME}?f=starts${t ? '&t=' + t : ''}${msg ? `&${bad ? 'error' : 'flash'}=${encodeURIComponent(msg)}` : ''}`);
    if (p === '/admin/mails/starts/send') {
      if (!MAILS.isMain(user)) return mailNone(req, res);
      const what = pick(str(b.what), ['open', 'answers']); if (!what) return mailNone(req, res);
      const x = await ST.sendAll(what); return to(what === 'open' ? 'list' : 'yes', x.ok ? x.n ? `On the way: ${x.n} ${x.n === 1 ? 'email' : 'emails'}, about 16 a minute.` : 'Everyone has been told already.' : x.why === 'mail' ? 'Email isn’t set up on this site, so nothing was sent.' : 'Applications aren’t open yet, so nothing was sent.', !x.ok);
    }
    const m = p.match(/^\/admin\/mails\/starts\/([a-f0-9]{24})\/(yes|no|read|remove)$/); if (!m) return mailNone(req, res);
    const old = await store.getStart(m[1]); if (!old) return mailNone(req, res);
    if (m[2] === 'remove') { await store.removeStart(m[1]); return to(old.kind === 'list' ? 'list' : '', 'Deleted for good.'); }
    const x = await ST.decide(m[1], m[2], user.name || user.email), here = HOME + '/starts/' + m[1];
    if (!x.ok) return go(here, { full: `All ${STARTS.PLACES} places are given. Take one back first.`, sent: 'They already got their answer, so it can’t be changed here.' }[x.why] || 'That one isn’t here any more.', true);
    const next = m[2] === 'read' ? null : await store.nextStart(old.created_at), did = m[2] === 'yes' ? `${firstName(old.name)} gets a place.` : m[2] === 'no' ? `Not this time for ${firstName(old.name)}.` : '';
    return next ? go(HOME + '/starts/' + next.id, did + ' Here’s the next one.') : m[2] === 'read' ? go(here, 'It’s back in To read.') : to('', did + ' All read.');
  }
  const each = p.match(/^\/admin\/mails\/m\/([a-f0-9]{24})\/(share|private)$/);
  if (each) {
    const m = MAILS.isMain(user) && await MAILS.message(user, each[1]); if (!m) return mailNone(req, res);
    const n = await MAILS.share(user, { mid: m.id, on: each[2] === 'share' }); return go('/admin/mails/' + m.thread_id, n ? each[2] === 'share' ? 'Shared. The other directors can see that email now.' : 'Only you can see that email now.' : '');
  }
  const x = p.match(/^\/admin\/mails\/([a-f0-9]{24})\/(reply|writing|done|open|spam|notspam|share|private)$/); if (!x) return mailNone(req, res);
  const [, tid, act] = x, here = '/admin/mails/' + tid;
  if (!await MAILS.conversation(user, tid)) return mailNone(req, res);
  if (act === 'writing') { MAILS.writing(user, tid); res.writeHead(204, baseHeaders({ 'Cache-Control': 'no-store' })); return res.end(); }
  if (act === 'done' || act === 'open') { await MAILS.done(user, tid, act === 'done'); return act === 'done' ? go('/admin/mails', 'Marked as done. You’ll find it under All.') : go(here, 'It’s back in To answer.'); }
  if (act === 'spam' || act === 'notspam') { await MAILS.spam(user, tid, act === 'spam'); return act === 'spam' ? go('/admin/mails', 'Moved to Spam in the portal. The mailbox itself isn’t changed.') : go(here, 'It’s back with the other emails.'); }
  if (act === 'share' || act === 'private') {
    if (!MAILS.isMain(user)) return mailNone(req, res);
    const on = act === 'share', n = await MAILS.share(user, { tid, on, always: b.always === '1' });
    return go(here, n ? on ? 'Shared. The other directors can read and answer it now.' : `Only you can see this now.${b.always === '1' ? ' New mail from this sender comes to you alone.' : ''}` : '');
  }
  const draft = { body: String(b.body || '').replace(/\r\n?/g, '\n').trim().slice(0, 20000), to: str(b.to, 254).toLowerCase(), cc: mailList(b.cc).map(v => v.toLowerCase()), docs: mailList(b.docs), as: str(b.as, 10), sure: b.sure === '1' };
  if (!sec.rateLimit('mailreply:' + user.email, 60, 3600e3)) return mailShow(req, res, user, tid, { draft, error: 'That’s a lot of answers in one hour. Please try again a little later.' }, 429);
  const r = await MAILS.reply(user, tid, { ...draft, nonce: str(b.nonce, 40), seen: str(b.seen, 40) });
  if (r.ok) return redirect(res, here + (r.copyLost ? '?flash=' + encodeURIComponent('Sent, but its copy could not be saved here.') : '?sent=1') + '#latest');
  return mailShow(req, res, user, tid, { draft, newer: r.newer, error: r.newer ? '' : r.error }, r.newer ? 409 : 422);
}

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

  // The Elvynix library lives on its own server, under /library.
  if (LIBRARY.configured() && LIBRARY.mine(url.pathname)) {
    if (!url.pathname.startsWith(LIBRARY.BASE)) return redirect(res, LIBRARY.BASE + url.pathname.slice(LIBRARY.BASE.length) + url.search, 302, { 'Cache-Control': 'no-store' });
    return LIBRARY.pass(req, res, { ip: clientIp(req), host: req.headers.host || '', base: baseHeaders() });
  }

  if (p === LIBRARY.POST_PATH && method === 'POST' && LIBRARY.known(req)) {
    const b = await readBody(req, 96 * 1024), sold = LIBRARY.sale(b);
    if (sold) await notify([(T.owner() || {}).email], sold);
    const r = sold ? { sent: true } : await LIBRARY.letter(b, sec.rateLimit);
    return send(req, res, 200, JSON.stringify(r), 'application/json', { 'Cache-Control': 'no-store' });
  }

  if (method === 'GET' || method === 'HEAD') {
    if (p === '/healthz') return send(req, res, 200, 'ok', 'text/plain; charset=utf-8', { 'Cache-Control': 'no-store' });
    if (p === '/llms.txt') return send(req, res, 200, llms(), 'text/plain; charset=utf-8', { 'Cache-Control': 'public, max-age=3600' });
    if (p === '/' + INDEXNOW_KEY + '.txt') return send(req, res, 200, INDEXNOW_KEY, 'text/plain; charset=utf-8');
    if (p === '/robots.txt') return send(req, res, 200, robots(), 'text/plain; charset=utf-8', { 'Cache-Control': 'public, max-age=3600' });
    if (p === '/sitemap.xml') return send(req, res, 200, sitemap(), 'application/xml; charset=utf-8');
    if (p === '/') return pageHtml(req, res, p, () => P.home());
    if (p === '/services') return pageHtml(req, res, p, () => P.servicesHub());
    if (p.startsWith('/services/')) { const s = S.services.find(x => x.slug === p.slice(10)); if (s) return pageHtml(req, res, p, () => P.servicePage(s)); }
    if (p === '/work') return pageHtml(req, res, p, () => P.workIndex());
    if (p.startsWith('/work/')) { const w = S.work.find(x => x.slug === p.slice(6)); if (w) return pageHtml(req, res, p, () => P.caseStudy(w)); }
    if (p === '/group') return pageHtml(req, res, p, () => P.groupPage());
    if (p === '/locations') return pageHtml(req, res, p, () => X.locationsIndex());
    if (p.startsWith('/locations/')) { const l = X.locations.find(x => x.slug === p.slice(11)); if (l) return pageHtml(req, res, p, () => X.locationPage(l)); }
    if (p === '/blog') { const cat = typeof q.category === 'string' ? q.category.slice(0, 60) : ''; return pageHtml(req, res, p + '?' + cat, () => X.blogIndex(cat)); }
    // Retired posts point to their replacements so old links keep working
    const MOVED = { '/work/surepay': '/work', '/blog/what-is-an-escrow-payment-app': '/blog/accept-mobile-money-and-card-payments-online', '/blog/accept-mobile-money-on-your-website-ghana': '/blog/accept-mobile-money-and-card-payments-online', '/blog/telegram-whatsapp-bots-for-small-business': '/blog/sell-on-whatsapp-and-telegram' };
    if (MOVED[p]) return redirect(res, MOVED[p], 301);
    if (p.startsWith('/blog/')) { const b = X.posts.find(x => x.slug === p.slice(6)); if (b) return pageHtml(req, res, p, () => X.blogPost(b)); }
    if (p === '/industries') return pageHtml(req, res, p, () => P.industriesPage());
    if (p === '/process') return pageHtml(req, res, p, () => P.processPage());
    if (p === '/agencies') return pageHtml(req, res, p, () => P.agenciesPage());
    // Season promo for stores. Answers only when content/newyear.js says live (or on a developer's machine).
    if (p === NY.PROMO.path && (NY.PROMO.live || !PROD)) return sendHtml(req, res, NYV.newYearPage({ values: { utm_source: q.utm_source, utm_medium: q.utm_medium, utm_campaign: q.utm_campaign, package: NY.byId(q.package) ? q.package : '', design: NY.design(q.design) ? q.design : '' } }));
    // The 2027 promotion for 100 young people. Answers only when STARTS_LIVE=1 (or on a developer's machine, where ?stage=open shows the apply form).
    if (p === STARTS.PATH && (STARTS.live() || !PROD)) return sendHtml(req, res, STV.startsPage({ src: str(q.utm_source || q.from, 40).replace(/[^\w .-]/g, ''), ...(PROD ? {} : { stage: pick(q.stage, ['soon', 'open', 'closed']) || STARTS.stage(), preview: q.stage === 'open' && STARTS.stage() !== 'open' }), like: str(q.like, 12) }), 200, quiet());
    if (p === STARTS.PATH + '/terms' && (STARTS.live() && STARTS.stage() !== 'soon' || !PROD)) return sendHtml(req, res, STV.termsPage({ preview: STARTS.missing().length > 0 }), 200, quiet());
    // The link in each of its emails. The address is swapped for a short-lived cookie at once, so it never sits in the address bar or a visit count.
    if (p === STARTS.PATH + '/me') {
      const priv = { 'Cache-Control': 'no-store', 'X-Robots-Tag': 'noindex', 'Referrer-Policy': 'no-referrer' };
      if (q.t) return redirect(res, STARTS.PATH + '/me', 303, { ...priv, 'Set-Cookie': `${ME_COOKIE}=${encodeURIComponent(str(q.t, 600))}; ${meAttrs}; Max-Age=3600` });
      const r = storeReady ? await ST.byToken(sec.parseCookies(req.headers.cookie)[ME_COOKIE]) : null;
      return sendHtml(req, res, STV.mePage(r, { done: pick(q.done, ['removed']), photos: r ? await store.startPhotos(r.id) : [], add: ST.canAdd(r) }), 200, priv);
    }
    if (p.startsWith(STARTS.PATH + '/me/photo/')) {
      const r = storeReady ? await ST.byToken(sec.parseCookies(req.headers.cookie)[ME_COOKIE]) : null, m = p.match(/\/photo\/([a-f0-9]{24})$/), d = r && m && await store.startPhoto(r.id, m[1]);
      return d ? startsPic(req, res, d) : send(req, res, 404, 'Nothing here.', 'text/plain; charset=utf-8', { 'Cache-Control': 'no-store' });
    }
    // The guide for the pictures clients make themselves. Clients get the link; search engines leave it out.
    if (p === '/picture-guide') return sendHtml(req, res, require('./views/picture-guide').pictureGuide(), 200, { 'X-Robots-Tag': 'noindex' });
    // Working with SnapStudio. Answers only when content/snapstudio.js says live (or on a developer's machine).
    if (p === '/snapstudio' && (require('./content/snapstudio').live || !PROD)) return sendHtml(req, res, require('./views/snapstudio').snapStudioPage());
    // Hiring page for delivery drivers. It exists only when the hiring company's facts are all set and it has been opened (content/drive.js).
    if (p === DRV.PATH && DRV.live()) return sendHtml(req, res, require('./views/drive').drivePage({ open: await DRIVE.open(), src: str(q.utm_campaign || q.utm_source || q.from, 40).replace(/[^\w .-]/g, '') }));
    if (p === '/api/drive/key') return send(req, res, 200, JSON.stringify(DRIVE.key()), 'application/json', { 'Cache-Control': 'no-store' });
    // The ready-made designs, each on a page of its own (content/designs.js).
    if (p.startsWith(NY.PROMO.path + '/designs/') && (NY.PROMO.live || !PROD || STARTS.live())) { const d = DV.designPage(p.slice((NY.PROMO.path + '/designs/').length), { youth: q.for === '100' && (STARTS.live() || !PROD) }); if (d) return sendHtml(req, res, d); }
    if (p === '/about') return pageHtml(req, res, p, () => P.aboutPage());
    if (['/privacy', '/terms', '/cookies'].includes(p)) return pageHtml(req, res, p, () => P.legal(p.slice(1)));
    if (p === '/events' && PROMO.upcomingEvents().length) return sendHtml(req, res, F.eventsIndex());
    if (p.startsWith('/events/')) { const ev = PROMO.upcomingEvents().find(x => x.slug === p.slice(8)); if (ev) return sendHtml(req, res, F.eventPage(ev, { sent: q.sent === '1' })); }
    if (p === '/careers') return sendHtml(req, res, F.careers({ sent: q.sent === '1' }));
    if (p === '/company-profile') return sendHtml(req, res, F.profile({ sent: q.sent === '1' }), 200, q.sent === '1' ? { 'X-Robots-Tag': 'noindex' } : {});
    if (p === '/contact') return sendHtml(req, res, F.contact({ sent: q.sent === '1' }));
    if (p === '/start-a-project') return sendHtml(req, res, F.startProject({ query: q, values: { utm_source: q.utm_source, utm_medium: q.utm_medium, utm_campaign: q.utm_campaign, promo: q.promo } }));
    if (p === '/thank-you') return sendHtml(req, res, F.thankYou(), 200, { 'X-Robots-Tag': 'noindex' });

    // Admin
    if (p === '/portal' || p === '/team' || p === '/login') return redirect(res, '/admin', 302);
    if (p === '/admin/login') return sendHtml(req, res, A.login({ sent: q.sent === '1' }), 200, { 'Cache-Control': 'no-store' });
    if (p === '/admin/link') {
      const person = T.fromLoginLink(str(q.t, 2000));
      return sendHtml(req, res, person ? A.magic({ person, token: str(q.t, 2000) }) : A.welcome({ expired: true }), person ? 200 : 410, { 'Cache-Control': 'no-store', 'X-Robots-Tag': 'noindex', 'Referrer-Policy': 'same-origin' });
    }
    if (p === '/admin/sw.js') return send(req, res, 200, fs.readFileSync(path.join(PUBLIC, 'js', 'portal-sw.js')), 'text/javascript; charset=utf-8', { 'Service-Worker-Allowed': '/', 'Cache-Control': 'no-cache' });
    const qm = p.match(/^\/q\/([A-Za-z0-9_-]{20,40})$/);
    if (qm) {
      if (!storeReady) return send(req, res, 503, 'Please try again in a minute.', 'text/plain; charset=utf-8');
      const qt = await store.getQuoteByToken(qm[1]);
      const d = qt && await store.getLead(qt.lead_id);
      if (!qt || !d || (qt.status === 'draft' && !q.preview)) return sendHtml(req, res, P.notFound(), 404);
      if (qt.kind === 'proposal') { const jb = await BOOK.ofQuote(qt); if (jb) return redirect(res, '/c/' + jb.token); } // a store booking has a page of its own
      const team = (u => !!u && !T.isHelper(u))(currentUser(req));
      if (qt.status === 'draft' && !team) return sendHtml(req, res, P.notFound(), 404);
      // First time the client opens it: tell the person who sent it.
      if (!team && !q.preview && !qt.viewed_at && qt.status !== 'draft') {
        await store.updateQuote(qt.id, { viewed_at: new Date().toISOString(), ...(qt.status === 'sent' ? { status: 'viewed' } : {}) });
        await store.addNote(d.lead.id, `👀 ${d.lead.name} opened ${qt.kind} ${qt.number}`, 'Website', 'status_change');
        await notify(quoteTeam(d.lead, qt), { kind: 'lead_new', link: '/admin/quotes/' + qt.id, title: `👀 ${firstName(d.lead.name)} opened your ${qt.kind}`, body: `${qt.number} · ${require('./lib/quotes').money(require('./lib/quotes').amountDue(qt), qt.currency)}` });
      }
      const fresh = await store.getQuoteByToken(qm[1]);
      const next = fresh.kind === 'proposal' ? (await store.listQuotes({ lead_id: fresh.lead_id })).find(x => x.from_quote === fresh.id && x.kind === 'invoice' && !['void', 'draft'].includes(x.status)) : (q.accepted ? fresh : null);
      return send(req, res, 200, require('./views/quotes').client({ q: fresh, lead: d.lead, preview: !!q.preview && team, justAccepted: !!q.accepted, reported: !!q.reported, error: str(q.error, 200), next }), 'text/html; charset=utf-8', { 'Cache-Control': 'no-store', 'X-Robots-Tag': 'noindex, nofollow', 'Referrer-Policy': 'same-origin' });
    }
    if (BR.client(p)) return await BR.clientGet(req, res, bookingTools, { p, q });
    if (p === '/admin/manifest.webmanifest') return send(req, res, 200, JSON.stringify({ name: 'Maple Journey Portal', short_name: 'MJ Portal', description: 'Website calls, voice messages, leads and replies for the Maple Journey team.', id: '/admin', start_url: '/admin', scope: '/admin', shortcuts: [{ name: 'Phone', url: '/admin/phone', icons: [{ src: '/android-chrome-192.png', sizes: '192x192' }] }, { name: 'My queue', url: '/admin' }], display: 'standalone', orientation: 'portrait', background_color: '#1D1F26', theme_color: '#1D1F26', icons: [{ src: '/android-chrome-192.png', sizes: '192x192', type: 'image/png' }, { src: '/android-chrome-512.png', sizes: '512x512', type: 'image/png' }, { src: '/android-chrome-512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' }] }), 'application/manifest+json', { 'Cache-Control': 'public, max-age=3600' });
    if (p === '/admin/welcome') {
      const person = T.fromInvite(str(q.t, 2000));
      return sendHtml(req, res, person ? A.welcome({ person, token: str(q.t, 2000) }) : A.welcome({ expired: true }), person ? 200 : 410, { 'Cache-Control': 'no-store', 'X-Robots-Tag': 'noindex', 'Referrer-Policy': 'same-origin' });
    }
    if (p === '/admin' || p.startsWith('/admin/')) {
      const user = currentUser(req);
      if (!user) return redirect(res, '/admin/login');
      const nc = { 'Cache-Control': 'no-store', 'X-Robots-Tag': 'noindex' };
      const own = T.isOwner(user);
      if (T.isHelper(user) && !HELPER_GET.test(p)) return redirect(res, '/admin/jobs' + (q.hello === '1' ? '?hello=1' : ''));
      if (p === '/admin/notifications.json') {
        const [unread, latest] = storeReady ? await Promise.all([store.unreadCount(user.email), store.listNotifications(user.email, 5)]) : [0, []];
        return send(req, res, 200, JSON.stringify({ unread, latest: latest.filter(n => !n.read_at).map(n => ({ id: n.id, title: n.title, body: n.body, created_at: n.created_at })) }), 'application/json', nc);
      }
      // A temporary password must be replaced before anything else.
      if (user.must_change && p !== '/admin/settings') return redirect(res, '/admin/settings?error=' + encodeURIComponent('Welcome! Please set your own password to continue.'));
      if (storeReady) user.unread = await store.unreadCount(user.email).catch(() => 0);
      if (storeReady) user.mails = await MAILS.counts(user);
      user.journey = JOURNEY.counts(user);
      if (storeReady && APPS.canOpen(user)) user.apps = await APPS.count().catch(() => 0);
      if (storeReady && BOOK.canOpen(user)) user.bookings = await BOOK.count().catch(() => 0);
      user.hello = q.hello === '1';
      if (BR.mine(p)) return await BR.adminGet(req, res, bookingTools, { p, q, user });
      if (storeReady) user.jobs = await JOBS.count(user);
      if (p === '/admin/jobs' || p.startsWith('/admin/jobs/')) return require('./lib/job-routes').get({ req, res, p, q, user, nc, sendHtml, send, redirect });
      if (p === '/admin/mails' || p === '/admin/mails.json' || p.startsWith('/admin/mails/')) return mailsGet(req, res, { p, q, user, nc });
      const va = p.match(/^\/admin\/voicemail\/([a-f0-9]{24})\.wav$/);
      if (va && storeReady) {
        const v = await store.getVoicemail(va[1], true);
        if (!v || !v.audio) return send(req, res, 404, 'Not found', 'text/plain');
        const buf = Buffer.isBuffer(v.audio) ? v.audio : Buffer.from(v.audio);
        const name = `voice-message-${String(v.name || 'caller').replace(/[^a-z0-9]+/gi, '-').toLowerCase()}-${String(v.created_at).slice(0, 10)}.wav`;
        const head = { 'Content-Type': 'audio/wav', 'Accept-Ranges': 'bytes', 'Cache-Control': 'private, no-store', 'X-Robots-Tag': 'noindex', 'Content-Disposition': `${q.download ? 'attachment' : 'inline'}; filename="${name}"` };
        // Safari plays audio only with byte-range support.
        const rg = /^bytes=(\d*)-(\d*)$/.exec(req.headers.range || '');
        if (rg) {
          let a = rg[1] === '' ? buf.length - Number(rg[2]) : Number(rg[1]); let b = rg[1] !== '' && rg[2] !== '' ? Number(rg[2]) : buf.length - 1;
          a = Math.max(0, a); b = Math.min(buf.length - 1, b);
          if (a > b) { res.writeHead(416, { 'Content-Range': `bytes */${buf.length}` }); return res.end(); }
          res.writeHead(206, { ...head, 'Content-Range': `bytes ${a}-${b}/${buf.length}`, 'Content-Length': b - a + 1 }); return res.end(buf.subarray(a, b + 1));
        }
        res.writeHead(200, { ...head, 'Content-Length': buf.length }); return res.end(buf);
      }
      if (p === '/admin/phone') {
        const filter = ['answered', 'assistant', 'missed', 'voicemail'].includes(q.f) ? q.f : '';
        const [all, vms] = storeReady ? await Promise.all([store.listCalls({ limit: 500 }), store.listVoicemails(300)]) : [[], []];
        return sendHtml(req, res, A.phone({ user, online: CALLS.online(), calls: filter ? all.filter(c => c.outcome === filter) : all, all, filter, vms, open: str(q.vm, 30) }), 200, nc);
      }
      if (p === '/admin/library') return sendHtml(req, res, A.library({ user }), 200, nc);
      if (p === '/admin/apps' && storeReady && APPS.canOpen(user)) return sendHtml(req, res, require('./views/apps').page({ user, ...await APPS.page(), drive: DRV.live() ? await DRIVE.totals() : null, flash: str(q.flash, 300) }), 200, nc);
      if (p === '/admin/guide' || p.startsWith('/admin/guide/')) return require('./lib/guide-routes').get({ req, res, p, q, user, store: storeReady && store, sendHtml, redirect, nc });
      if (p === '/admin/setup') return sendHtml(req, res, A.setup({ user }), 200, nc);
      const lib = p.match(/^\/admin\/library\/([a-z0-9-]{2,40})$/);
      if (lib) { const page = A.libraryDoc({ user, slug: lib[1] }); if (page) return sendHtml(req, res, page, 200, nc); }
      if (p === '/admin/assistant') return sendHtml(req, res, A.assistantPage({ user, on: require('./lib/assistant').configured(), flash: str(q.flash, 300), error: str(q.error, 300) }), 200, nc);
      if (p === '/admin/notifications') return sendHtml(req, res, A.notifications({ user, items: storeReady ? await store.listNotifications(user.email, 100) : [] }), 200, nc);
      const nm = p.match(/^\/admin\/n\/([a-f0-9]{24})$/);
      if (nm && storeReady) { const n = await store.getNotification(user.email, nm[1]); if (n) { await store.markRead(user.email, n.id); return redirect(res, /^\/admin\//.test(n.link) ? n.link : '/admin/notifications'); } }
      if (p === '/admin') {
        const status = STATUSES.includes(q.status) ? q.status : '';
        const view = own && q.view === 'spam' ? 'spam' : own && q.view === 'all' ? 'all' : 'mine';
        const who = view === 'all' ? str(q.who, 200) : view === 'spam' ? '' : user.email;
        const [rows, stats, spamN] = await Promise.all([store.listLeads({ status, q: str(q.q, 100), assigned: who, spam: view === 'spam' }), store.stats({ assigned: view === 'mine' ? user.email : '' }), own ? store.spamCount() : 0]);
        const also = view === 'mine' && !status && q.q === undefined && storeReady ? await require('./lib/today').extras(store, user, rows) : null;
        const guide = also ? require('./views/guide').strip(user, await require('./lib/guide-routes').strip(store, user, require('./lib/guide-routes').zoneOf(req)).catch(() => null)) : '';
        const jobs = also ? require('./views/jobs').strip(await JOBS.strip(user).catch(() => [])) : '';
        return sendHtml(req, res, A.leads({ rows, stats, view, status, q: q.q, who, user, storeKind: store.kind, flash: str(q.flash, 300), spamN, also, guide: [jobs, guide] }), 200, nc);
      }
      if (p === '/admin/signature' && SG.canSign(user) && user.by_link) return sendHtml(req, res, require('./views/signature').locked({ user, error: str(q.error, 200) }), 200, nc);
      if (p === '/admin/signature') return SG.canSign(user) && storeReady ? sendHtml(req, res, require('./views/signature').page({ user, sig: await SG.mine(user), ready: await SG.ready(), history: await SG.history(user) }), 200, nc) : redirect(res, '/admin/settings');
      if (p === '/admin/settings/signature') return send(req, res, 200, A.signaturePage({ user }), 'text/html; charset=utf-8', nc);
      if (p === '/admin/settings') return sendHtml(req, res, A.settings({ user, flash: str(q.flash, 300), error: str(q.error, 300) }), 200, nc);
      if (p === '/admin/team' && own) return sendHtml(req, res, A.team({ user, flash: str(q.flash, 300), error: str(q.error, 300) }), 200, nc);
      const tm = p.match(/^\/admin\/team\/([a-f0-9]{24})$/);
      if (tm && own) { const person = T.all().find(u => u.id === tm[1]); if (person) return sendHtml(req, res, A.teamEdit({ user, person, flash: str(q.flash, 300), error: str(q.error, 300) }), 200, nc); }
      if (p === '/admin/leads.csv' && own) {
        const rows = await store.listLeads({});
        const cols = ['created_at', 'status', 'type', 'promo', 'name', 'email', 'phone', 'company', 'agency_name', 'country', 'needs', 'budget', 'currency', 'timeline', 'heard_from', 'existing_url', 'files_link', 'utm_source', 'utm_medium', 'utm_campaign', 'description'];
        const cell = v => { let s = Array.isArray(v) ? v.join('; ') : String(v ?? ''); if (/^[=+\-@]/.test(s)) s = "'" + s; return '"' + s.replace(/"/g, '""') + '"'; };
        const csv = [cols.join(','), ...rows.map(r => cols.map(c => cell(r[c])).join(','))].join('\r\n');
        return send(req, res, 200, '﻿' + csv, 'text/csv; charset=utf-8', { ...nc, 'Content-Disposition': 'attachment; filename="leads.csv"' });
      }
      const m = p.match(/^\/admin\/leads\/([a-f0-9]{24})$/);
      if (m) { const d = await store.getLead(m[1]); if (d && T.canSee(user, d.lead)) return sendHtml(req, res, A.leadDetail({ ...d, booking: BOOK.canOpen(user) ? { booking: await store.journeyByLead(d.lead.id), on: BOOK.on(), isStore: BOOK.isStore(d.lead) } : null, user, fromMails: q.from === 'mails' && MAILS.canOpen(user), flash: str(q.flash, 300), quotes: await store.listQuotes({ lead_id: d.lead.id }), pricer: T.pricer() }), 200, nc); }
      if (p === '/admin/journey' && JOURNEY.canOpen(user)) return redirect(res, JOURNEY.address(), 303, { 'Cache-Control': 'no-store', 'Referrer-Policy': 'no-referrer' });
      if (p === '/admin/more') return sendHtml(req, res, A.more({ user }), 200, nc);
      if ((p === '/admin/visitors' || p === '/admin/visitors.json') && own) {
        const st = storeReady ? await store.visitStats() : null;
        if (p === '/admin/visitors.json') return send(req, res, 200, JSON.stringify({ live: st ? st.live : 0, recent: st ? st.recent.slice(0, 12) : [] }), 'application/json', nc);
        const since = Date.now() - 30 * 864e5;
        const leads = (await store.listLeads({})).filter(l => Date.parse(l.created_at) > since);
        const calls = (await store.listCalls({ limit: 3000 })).filter(c => Date.parse(c.started_at) > since);
        return sendHtml(req, res, require('./views/visitors').page({ user, st, leads, calls }), 200, nc);
      }
      if ((p === '/admin/books' || p === '/admin/books/readers.csv') && T.isMain(user) && LIBRARY.configured()) {
        const B = require('./views/books'); let n = null, list = null;
        try { [n, list] = await Promise.all([LIBRARY.ask('numbers'), LIBRARY.ask('readers')]); } catch (e) { console.error('[books]', e.message); }
        if (p === '/admin/books') return sendHtml(req, res, B.page({ user, n, readers: list && list.readers, find: str(q.q, 80), flash: str(q.flash, 200), error: str(q.error, 200) }), 200, nc);
        if (!list) return redirect(res, '/admin/books?error=' + encodeURIComponent('The list did not download. Please try again in a minute.'));
        return send(req, res, 200, B.csv(list.readers, n), 'text/csv; charset=utf-8', { ...nc, 'Content-Disposition': `attachment; filename="elvynix-readers-${n.today}.csv"` });
      }
      if (p === '/admin/billing' && own) return sendHtml(req, res, QV.billing({ user, settings: T.settings(), waiting: require('./lib/pay-details').waiting(), flash: str(q.flash, 300) }), 200, nc);
      if (p === '/admin/quotes') {
        const all = await store.listLeads({}); const byId = Object.fromEntries(all.map(l => [l.id, l]));
        const pr = T.pricer(), wide = own || (pr && pr.email === user.email);
        const quotes = (await store.listQuotes({})).filter(x => byId[x.lead_id] && (wide || T.canSee(user, byId[x.lead_id])));
        const open = new Set(quotes.filter(x => x.status !== 'void').map(x => x.lead_id));
        const needs = [];
        for (const l of all.filter(l => l.price_requested_at && !open.has(l.id) && !['WON', 'LOST'].includes(l.status) && (wide || T.canSee(user, l)))) {
          const d = await store.getLead(l.id); const n = d.notes.find(x => /^💰 Price request/.test(x.body)) || {};
          needs.push({ lead: l, note: String(n.body || '').replace(/^💰 Price request[^:]*:\s*/, '').slice(0, 220), by: n.author || '', at: l.price_requested_at });
        }
        return sendHtml(req, res, QV.home({ user, needs, quotes, leads: byId, flash: str(q.flash, 300) }), 200, nc);
      }
      const qe = p.match(/^\/admin\/quotes\/([a-f0-9]{24})$/);
      if (qe) {
        const qt = await store.getQuote(qe[1]); const d = qt && await store.getLead(qt.lead_id);
        if (qt && d && T.canSee(user, d.lead)) {
          const related = (await store.listQuotes({ lead_id: qt.lead_id })).filter(x => x.id !== qt.id && (x.from_quote === qt.id || x.id === qt.from_quote || (qt.from_quote && x.from_quote === qt.from_quote)));
          if (qt.status === 'draft' || (q.edit && !['paid', 'void', 'accepted'].includes(qt.status))) return sendHtml(req, res, QV.edit({ user, q: qt, lead: d.lead, settings: T.settings(), flash: str(q.flash, 300), error: str(q.error, 300) }), 200, nc);
          return sendHtml(req, res, QV.view({ user, q: qt, lead: d.lead, related, flash: str(q.flash, 300), error: str(q.error, 300) }), 200, nc);
        }
      }
    }

    if (serveStatic(req, res, p)) return;
    return sendHtml(req, res, P.notFound(), 404);
  }

  if (method === 'POST') {
    // Anonymous visit counter (see lib/visits.js). Always answers 204 quickly; never blocks a page.
    if (p === '/api/v') {
      const V = require('./lib/visits'); const ua = String(req.headers['user-agent'] || '').slice(0, 300); const ip = clientIp(req);
      let b = {}; try { b = await readBody(req, 2048); } catch { }
      res.writeHead(204, { 'Cache-Control': 'no-store' }); res.end();
      if (!storeReady || V.isBot(ua) || !sameOrigin(req) || !sec.rateLimit('v:' + ip, 240, 10 * 60e3)) return;
      const str2 = (v, n) => String(v || '').slice(0, n);
      store.addVisit({ vid: V.visitorCode(ip, ua), hb: !!b.hb, path: V.cleanPath(b.p), ref: b.hb ? '' : str2(b.r, 300),
        utm_source: str2(b.us, 60), utm_medium: str2(b.um, 60), utm_campaign: str2(b.uc, 80), device: V.device(ua), browser: V.browser(ua), region: V.region(req.headers['accept-language']),
        src: b.hb ? '' : V.source({ ref: b.r, utm_source: b.f ? b.us : '', utm_medium: b.um, first: !!b.f, host: req.headers.host })
      }).catch(e => console.warn('[visits]', e.message));
      return;
    }
    if (BR.client(p)) return await BR.clientPost(req, res, bookingTools, { p });
    // A client accepts a proposal, or says they've paid an invoice.
    const qa = p.match(/^\/q\/([A-Za-z0-9_-]{20,40})\/(accept|paid)$/);
    if (qa) {
      if (!storeReady) return send(req, res, 503, 'Please try again in a minute.', 'text/plain; charset=utf-8');
      if (!sameOrigin(req)) return send(req, res, 403, 'Forbidden', 'text/plain');
      if (!sec.rateLimit('quote:' + clientIp(req), 20, 3600e3)) return send(req, res, 429, 'Too many requests. Please try again later.', 'text/plain; charset=utf-8');
      const b = await readBody(req, 4096);
      const qt = await store.getQuoteByToken(qa[1]); const d = qt && await store.getLead(qt.lead_id);
      if (!qt || !d || qt.status === 'draft' || qt.status === 'void') return sendHtml(req, res, P.notFound(), 404);
      const QQ = require('./lib/quotes'); const M = require('./lib/mail');
      if (qa[2] === 'accept') {
        const jb = await BOOK.ofQuote(qt); if (jb) return redirect(res, '/c/' + jb.token);
        if (qt.kind !== 'proposal') return redirect(res, '/q/' + qt.token);
        if (['accepted', 'paid'].includes(qt.status)) return redirect(res, '/q/' + qt.token);
        const name = str(b.name, 120);
        if (!name || b.agree !== '1') return redirect(res, `/q/${qt.token}?error=${encodeURIComponent('Please type your name and tick the box to accept.')}`);
        await store.updateQuote(qt.id, { status: 'accepted', accepted_at: new Date().toISOString(), accepted_name: name });
        await store.addNote(d.lead.id, `✅ ${name} accepted proposal ${qt.number} (${QQ.money(QQ.totals(qt).total, qt.currency)})`, 'Website', 'status_change');
        // The first invoice straight away: the first part of the plan (or the full amount). It goes to the client only when it
        // can say how to pay. Without payment details it waits as a draft, and the team is told what's missing.
        const st = T.settings(); const due = new Date(Date.now() + 7 * 864e5).toISOString().slice(0, 10); const can = !!String(st.pay_info || '').trim();
        const inv = await store.createQuote({ kind: 'invoice', lead_id: d.lead.id, status: can ? 'sent' : 'draft', title: qt.title || 'Your project', intro: '', items: qt.items, currency: qt.currency, discount: qt.discount, tax_pct: qt.tax_pct, deposit_pct: qt.deposit_pct, ...(qt.plan ? QQ.withPlan(qt.plan, 0) : {}), due_date: due, terms: qt.terms, pay_info: st.pay_info || '', pay_link: '', from_quote: qt.id, created_by: qt.created_by, sent_by: can ? qt.sent_by || qt.created_by : '', ...(can ? { sent_at: new Date().toISOString() } : {}) });
        const much = QQ.money(QQ.amountDue(inv), inv.currency);
        if (!can) {
          await store.addNote(d.lead.id, `🧾 Invoice ${inv.number} (${much}) is ready but NOT sent: the portal has no payment details yet.`, 'Website', 'email_not_sent');
          await notify(quoteTeam(d.lead, qt), { kind: 'email_failed', link: '/admin/quotes/' + inv.id, title: `🎉 ${name} accepted. Their invoice is waiting`, body: `${inv.number} for ${much} wasn’t sent, because the portal has no payment details. Add them, then open the invoice and send it.` });
          return redirect(res, `/q/${qt.token}?accepted=1`, 303);
        }
        const sender = T.byEmail(inv.sent_by);
        const e = M.quoteEmail({ q: inv, lead: d.lead, sender, link: `${S.company.siteUrl}/q/${inv.token}` });
        if (d.lead.email) M.sendAsPerson(sender, { to: d.lead.email, ...e }).then(async m => { if (m && m.sent) return; await store.addNote(d.lead.id, `Invoice ${inv.number} was NOT emailed. Open it and send it again.`, 'Website', 'email_not_sent'); await notify(quoteTeam(d.lead, qt), { kind: 'email_failed', link: '/admin/quotes/' + inv.id, title: `Invoice ${inv.number} didn’t reach ${d.lead.name}`, body: 'The email didn’t go out. Open the invoice to send it again, or send the link on WhatsApp.' }); }).catch(x => console.error('[quotes]', x.message));
        await store.addNote(d.lead.id, `🧾 Invoice ${inv.number} sent automatically (${much})`, 'Website', 'email');
        await notify(quoteTeam(d.lead, qt), { kind: 'lead_new', link: '/admin/quotes/' + qt.id, title: `🎉 ${name} accepted the proposal`, body: `${qt.number} · invoice ${inv.number} for ${much} sent. Waiting for payment.` });
        return redirect(res, `/q/${inv.token}?accepted=1`, 303);
      }
      // paid
      if (qt.kind !== 'invoice' || qt.status === 'paid') return redirect(res, '/q/' + qt.token);
      const ref = str(b.ref, 120);
      await store.updateQuote(qt.id, { status: 'reported', reported_at: new Date().toISOString(), reported_ref: ref });
      await store.addNote(d.lead.id, `💬 ${d.lead.name} says they paid invoice ${qt.number}${ref ? ' (ref ' + ref + ')' : ''}. Check and confirm.`, 'Website', 'status_change');
      const jb = await BOOK.said(qt);
      await notify(jb ? BOOK.people('money') : quoteTeam(d.lead, qt), { kind: 'lead_new', link: jb ? BOOK.page(jb) : '/admin/quotes/' + qt.id, title: `💬 ${firstName(d.lead.name)} says they paid ${qt.number}`, body: `${QQ.money(QQ.amountDue(qt), qt.currency)}${ref ? ' · ref ' + ref : ''}. Check your account, then tap ${jb ? '“The money is in”' : 'Mark as paid'}.` });
      return redirect(res, `/q/${qt.token}?reported=1`, 303);
    }
    // Voice message recording from the website caller (the call's one-time token is required)
    if (p === '/rt/voicemail') {
      if (!sameOrigin(req)) return send(req, res, 403, '{"error":"Forbidden"}', 'application/json');
      return CALLS.voicemailUpload(req, res, q, readRaw);
    }
    // Our other apps say that something needs a person (lib/apps.js). Signed, and never with a customer's details.
    if (p === '/api/apps/alert') {
      if (!sec.rateLimit('app-ip:' + clientIp(req), 3000, 60e3)) return send(req, res, 429, '{"ok":false}', 'application/json');
      const r = await APPS.receive(req.headers, await readRaw(req, 1024));
      return send(req, res, r.code, JSON.stringify(r.body), 'application/json', { 'Cache-Control': 'no-store' });
    }
    // A driver application: checked here, handed straight to the hiring company's own portal, and not kept (lib/drive.js).
    if (p === '/api/drive') {
      const out = (code, b) => send(req, res, code, JSON.stringify(b), 'application/json', { 'Cache-Control': 'no-store' });
      if (!DRV.live()) return out(404, { ok: false });
      if (!sameOrigin(req)) return out(403, { ok: false });
      const ip = clientIp(req), b = (await readBody(req, 16384)) || {}, started = Number(str(b.form_started));
      // Robots fill the hidden box or finish three steps in seconds. It says that nothing was sent, because now and then a browser
      // fills that box for a real driver: the page empties it, and the next press goes through.
      if (str(b.dr_leave) || !started || Date.now() - started < 5000) { console.log('[drive] robot'); return out(409, { ok: false }); }
      const { a, errors } = DRIVE.read(b); if (errors) return out(422, { ok: false, errors });
      if (!sec.rateLimit('drive:' + ip, Number(process.env.DRIVE_PER_HOUR) || 40, 3600e3) || !sec.rateLimit('drive-day:' + ip, Number(process.env.DRIVE_PER_DAY) || 120, 86400e3) || !sec.rateLimit('drive-all', 300, 3600e3)) return out(429, { ok: false });
      const r = await DRIVE.send(a); return out(r.code, r.body);
    }
    // The 2027 promotion: "tell me when it opens" and the application (lib/starts.js). It never becomes a customer's request.
    if (p === '/api/starts') {
      const out = (code, b) => send(req, res, code, JSON.stringify(b), 'application/json', { 'Cache-Control': 'no-store' });
      if (!STARTS.live() && PROD) return out(404, { ok: false });
      if (!sameOrigin(req)) return out(403, { ok: false });
      const ip = clientIp(req), b = (await readBody(req, 16384)) || {}, started = Number(str(b.form_started)), stage = STARTS.stage();
      if (str(b.website_url) || !started || Date.now() - started < 2500) { console.log('[starts] robot'); return out(409, { ok: false }); } // says that nothing was sent; a real person's next press goes through
      if (b.starts_form === 'apply' ? stage !== 'open' && PROD : stage === 'closed') return out(423, { ok: false, message: b.starts_form === 'apply' ? 'Applications aren’t open right now. Nothing was sent.' : 'Applications for this year are closed.' });
      const { r, errors } = ST.read(b); if (errors) return out(422, { ok: false, errors });
      if (!storeReady) return out(503, { ok: false, message: 'We couldn’t save it just now. Please try again in a minute.' });
      if (!sec.rateLimit('starts:' + ip, 40, 3600e3) || !sec.rateLimit('starts-all', 1500, 3600e3)) return out(429, { ok: false, message: 'Too many people are sending from your network. Please try again in an hour.' });
      let x; try { x = await ST.add(r); } catch (e) { console.error('[starts] not saved:', e.message); return out(503, { ok: false, message: 'We couldn’t save it just now. Please try again in a minute.' }); }
      return out(200, { ok: true, ...(!x.again && ST.canAdd(x.row) ? { pass: ST.pass(x.row) } : {}) }); // the same answer to someone who only knows a name and an email, minus the pass
    }
    // Pictures of their work, one at a time, already made small on the phone: right after applying (with the pass), or later from the private link (with its cookie).
    if (p === STARTS.PATH + '/me/photo') {
      const out = (code, b) => send(req, res, code, JSON.stringify(b), 'application/json', { 'Cache-Control': 'no-store' }), ip = clientIp(req);
      if (!STARTS.live() && PROD) return out(404, { ok: false });
      if (!sameOrigin(req)) return out(403, { ok: false });
      if (String(req.headers['content-type'] || '') !== 'image/jpeg') return out(415, { ok: false, message: 'That picture can’t be read. Please try another one.' });
      if (!storeReady) return out(503, { ok: false, message: 'We couldn’t save it just now. Please try again in a minute.' });
      const r = req.headers['x-pass'] ? await ST.byPass(str(req.headers['x-pass'], 600)) : await ST.byToken(sec.parseCookies(req.headers.cookie)[ME_COOKIE]);
      if (!r) return out(403, { ok: false, message: 'Please open the link in your email and add it there.' });
      if (!sec.rateLimit('starts-pic:' + ip, 120, 3600e3) || !sec.rateLimit('starts-pic-one:' + r.id, 12, 3600e3) || !sec.rateLimit('starts-pic-all', 4000, 3600e3)) return out(429, { ok: false, message: 'Too many pictures at once. Please try again in an hour.' });
      let buf; try { buf = await readRaw(req, ST.PHOTO_MAX); } catch { return out(413, { ok: false, message: 'That picture is too big.' }); }
      try { const { code, ...b } = await ST.addPhoto(r, buf); return out(code, { ok: code === 200, ...b }); } catch (e) { console.error('[starts] picture not saved:', e.message); return out(503, { ok: false, message: 'We couldn’t save it just now. Please try again in a minute.' }); }
    }
    if (p === STARTS.PATH + '/me') {
      const back = done => redirect(res, `${STARTS.PATH}/me?done=${done}`, 303, { 'Cache-Control': 'no-store', ...(done === 'removed' ? { 'Set-Cookie': `${ME_COOKIE}=; ${meAttrs}; Max-Age=0` } : {}) });
      if (!sameOrigin(req) || !storeReady) return send(req, res, 403, 'Please open the link in the email again.', 'text/plain; charset=utf-8');
      const b = await readBody(req, 4096), r = await ST.byToken(sec.parseCookies(req.headers.cookie)[ME_COOKIE]);
      if (!r) return redirect(res, STARTS.PATH + '/me');
      if (b.act === 'remove') { await ST.remove(r); return back('removed'); }
      if (b.act === 'unphoto' && ST.canAdd(r)) await store.dropStartPhoto(r.id, str(b.photo, 24));
      return redirect(res, STARTS.PATH + '/me');
    }
    // Public lead endpoint
    if (p === '/api/leads') {
      const ip = clientIp(req);
      const wantsJson = (req.headers.accept || '').includes('application/json');
      const b = await readBody(req);
      // Honeypot or too-fast submission: most likely a robot, so it goes to Spam. It is kept, because now and then a browser
      // fills the hidden box for a real customer.
      const started = Number(str(b.form_started));
      const robot = str(b.website_url) ? 'filled in the hidden box' : started && Date.now() - started < 2500 ? 'sent within three seconds' : '';
      const thanks = () => wantsJson ? send(req, res, 200, JSON.stringify({ ok: true, redirect: '/thank-you' }), 'application/json') : redirect(res, '/thank-you');
      // Which promo brought them (content/promos.js). The New Year page has two forms of its own; every other form just carries the name.
      const from = PROMO.promoOf(str(b.promo, 60)), promo = !!from && from.id === NY.PROMO.id && !!str(b.promo_form);
      const { lead, errors } = validateLead(promo ? NY.toLead(b) : b);
      if (from) lead.promo = from.name; // as the team reads it in Mails and Leads
      if (robot && (errors || !storeReady || !sec.rateLimit('robot:' + ip, 5, 3600e3))) return thanks();
      if (errors) {
        if (wantsJson) return send(req, res, 422, JSON.stringify({ ok: false, errors }), 'application/json');
        const view = promo ? NYV.newYearPage({ values: { ...b, consent: lead.consent }, errors }) : lead.type === 'CAREERS' ? F.careers({ values: { ...b, consent: lead.consent }, errors }) : lead.type === 'PROFILE' ? F.profile({ values: { ...b, consent: lead.consent }, errors }) : lead.type === 'EVENT' && lead.event_slug ? F.eventPage(PROMO.upcomingEvents().find(x => x.slug === lead.event_slug), { values: { ...b, consent: lead.consent }, errors }) : lead.type === 'CONTACT' ? F.contact({ values: { ...b, consent: lead.consent }, errors }) : F.startProject({ values: { ...b, needs: lead.needs, consent: lead.consent, type: lead.type === 'AGENCY' ? 'agency' : '' }, errors });
        return sendHtml(req, res, view, 422);
      }
      // Rate limit counts only submissions that would be saved (validation errors don't use
      // up the allowance). 10/hour per IP leaves room for offices and mobile carriers that
      // share one public address.
      if (!sec.rateLimit('lead:' + ip, from ? 60 : 10, 3600e3)) { // a promo brings many phones behind one mobile network address
        const msg = 'Too many submissions from your connection. Please try again later, or WhatsApp us.';
        return wantsJson ? send(req, res, 429, JSON.stringify({ ok: false, message: msg }), 'application/json') : sendHtml(req, res, F.tooMany(), 429);
      }
      lead.ip_hash = sec.ipHash(ip); lead.user_agent = str(req.headers['user-agent'], 300);
      // Never lose an enquiry: if the database can't take it, log the full lead (Railway
      // keeps deploy logs) and still try the email alert. The visitor sees normal success.
      if (storeReady) lead.assigned_to = T.routeFor(lead.type) || undefined;
      // Spam (fake "Google index" offers, SEO pitches, lookalike senders): kept for the owner to
      // check in Spam, but no alerts, no team email and no auto-reply that confirms our address.
      const sp = robot ? { spam: true, reasons: [robot] } : require('./lib/spam').check(lead);
      if (sp.spam && storeReady) {
        lead.spam = true; lead.assigned_to = (T.owner() || {}).email || lead.assigned_to;
        try { const s1 = await store.createLead(lead); await store.addNote(s1.id, 'Caught by the spam filter: ' + sp.reasons.join('; ') + '. No alerts or emails were sent.', 'Website', 'status_change'); }
        catch (e) { console.error('[spam] save failed', e.message); }
        console.log(`[spam] ${lead.type} from ${lead.email}: ${sp.reasons.join('; ')}`);
        const to0 = lead.type === 'EVENT' ? `/events/${lead.event_slug}?sent=1` : ({ CONTACT: '/contact?sent=1', CAREERS: '/careers?sent=1', PROFILE: '/company-profile?sent=1' }[lead.type] || '/thank-you');
        return wantsJson ? send(req, res, 200, JSON.stringify({ ok: true, redirect: to0 }), 'application/json') : redirect(res, to0);
      }
      let saved;
      // Every request is for every director: each one sees it under Mails, To answer, and gets the alert.
      const all = MAILS.people().map(p => p.email);
      try {
        saved = await store.createLead(lead);
        await shareLead(saved).catch(e => console.error('[lead] could not share the request with every director:', e.message));
      }
      catch (e) {
        saved = { ...lead, id: 'unsaved-' + Date.now().toString(36), status: 'NEW', created_at: new Date().toISOString() };
        console.error(`[lead:UNSAVED] database error: ${e.message} :: ${JSON.stringify(saved)}`);
        CARE.keepAside({ ...lead, created_at: undefined }); // saved for real as soon as the database answers
      }
      // Any email that doesn't go out is written on the lead's timeline so the team sees it in admin.
      const assignee = T.byEmail(saved.assigned_to);
      leadEmails(saved, leadMailTo(saved)).then(async r => {
        const failed = r.map(x => x.status === 'fulfilled' ? x.value : { sent: false, kind: 'Email', errors: [x.reason && x.reason.message] }).filter(v => v && !v.sent);
        const conf = r.map(x => x.status === 'fulfilled' && x.value).find(v => v && v.kind === 'Confirmation to visitor');
        const label = ({ PROJECT: 'New project', AGENCY: 'Agency enquiry', CONTACT: 'New message', CAREERS: 'Job application', PROFILE: 'Profile request', EVENT: 'Event sign-up' })[saved.type] || 'New enquiry';
        if (!String(saved.id).startsWith('unsaved-')) await notify([saved.assigned_to, ...all], {
          kind: failed.length ? 'email_failed' : 'lead_new', link: `/admin/leads/${saved.id}`,
          title: `${saved.promo ? saved.promo + ': ' : label + ': '}${saved.name}${saved.company ? ' (' + saved.company + ')' : ''}`,
          body: `${saved.ref ? saved.ref + ' · ' : ''}${assignee ? 'Assigned to ' + assignee.name.split(' ')[0] + '. ' : ''}${conf && conf.sent ? 'Confirmation emailed to ' + saved.email + '.' : 'The confirmation email to ' + saved.email + ' was NOT sent.'}${failed.some(f => f.kind === 'Team alert') ? ' The team alert email failed.' : ''}` });
        if (!failed.length || String(saved.id).startsWith('unsaved-') || !storeReady) return;
        const why = require('./lib/smtp-pool').configured() ? 'the mail server refused or could not be reached' : 'email (SMTP) is not set up';
        const again = require('./lib/smtp-pool').configured() ? failed.map(f => f.kind).filter(k => MAIL_KINDS.includes(k)) : [];
        await store.addNote(saved.id, failed.map(f => `${f.kind || 'Email'} not sent: ${why}.`).join('\n') + (again.length ? '\nWe’ll keep trying for a day.' : ''), 'Website', 'email_not_sent');
        if (again.length) await CARE.mailAgain(saved.id, again);
      }).catch(e => console.error('[mail]', e.message));
      const to = lead.type === 'EVENT' ? `/events/${lead.event_slug}?sent=1` : ({ CONTACT: '/contact?sent=1', CAREERS: '/careers?sent=1', PROFILE: '/company-profile?sent=1' }[lead.type] || '/thank-you');
      return wantsJson ? send(req, res, 200, JSON.stringify({ ok: true, redirect: to }), 'application/json') : redirect(res, to);
    }

    if (p === '/admin/login') {
      const ip = clientIp(req);
      if (!sameOrigin(req)) return sendHtml(req, res, A.blocked(), 403);
      // Only failed attempts count, so a shared office connection doesn't lock the team out.
      if (sec.isLimited('login:' + ip, 8)) return sendHtml(req, res, A.login({ error: 'Too many failed attempts. Try again in 15 minutes.' }), 429);
      const b = await readBody(req, 8 * 1024);
      const email = str(b.email, 200).toLowerCase();
      const u = T.authenticate(email, str(b.password, 200));
      if (!u) { sec.rateLimit('login:' + ip, 8, 15 * 60e3); return sendHtml(req, res, A.login({ error: 'Email or password is not right.' }), 401); }
      if (u.id && u.id !== 'env' && storeReady) store.updateUser(u.id, { last_login_at: new Date().toISOString() }).then(T.refresh).catch(() => {});
      const token = sec.sign({ email: u.email, v: T.pwv(u), exp: Date.now() + SESSION_MS });
      return redirect(res, '/admin?hello=1', 303, { 'Set-Cookie': `${COOKIE}=${token}; ${cookieAttrs}; Max-Age=${SESSION_MS / 1000}` });
    }

    if (p === '/admin/login-link') {
      if (!sameOrigin(req)) return sendHtml(req, res, A.blocked(), 403);
      const b = await readBody(req, 4 * 1024); const email = str(b.email, 200).toLowerCase();
      if (sec.rateLimit('link:' + clientIp(req), 6, 15 * 60e3) && sec.rateLimit('link:' + email, 3, 15 * 60e3)) {
        const u = T.byEmail(email);
        if (u && u.active && !u.must_change) {
          const M = require('./lib/mail');
          const link = `${S.company.siteUrl}/admin/link?t=${encodeURIComponent(T.loginLinkToken(u))}`;
          M.send({ to: T.inbox(u), ...M.loginLinkEmail(u, link) }).then(r => console.log(`[login-link] ${u.email}: ${r.sent ? 'sent' : 'NOT sent'}`)).catch(() => {});
        }
      }
      return redirect(res, '/admin/login?sent=1'); // same answer either way, so nobody can probe which emails exist
    }
    if (p === '/admin/link') {
      if (!sameOrigin(req)) return sendHtml(req, res, A.blocked(), 403);
      const b = await readBody(req, 4 * 1024);
      const person = T.useLoginLink(str(b.t, 2000));
      if (!person) return sendHtml(req, res, A.welcome({ expired: true }), 410);
      if (storeReady) store.updateUser(person.id, { last_login_at: new Date().toISOString() }).then(T.refresh).catch(() => {});
      const token = sec.sign({ email: person.email, v: T.pwv(person), l: 1, exp: Date.now() + SESSION_MS }); // l: came in by an emailed link, not a password
      return redirect(res, '/admin?hello=1', 303, { 'Set-Cookie': `${COOKIE}=${token}; ${cookieAttrs}; Max-Age=${SESSION_MS / 1000}` });
    }
    if (p === '/admin/welcome') {
      if (!sameOrigin(req)) return sendHtml(req, res, A.blocked(), 403);
      const b = await readBody(req, 8 * 1024); const t = str(b.t, 2000);
      const person = T.fromInvite(t);
      if (!person || !storeReady) return sendHtml(req, res, A.welcome({ expired: true }), 410);
      const pw = str(b.password, 200);
      const err = pw.length < 10 ? 'Use at least 10 characters.' : pw !== str(b.password2, 200) ? 'The two passwords don’t match.' : '';
      if (err) return sendHtml(req, res, A.welcome({ person, token: t, error: err }), 422);
      const hash = sec.hashPassword(pw);
      const gone = await SG.passwordSetByOther(person, from(req)); // a reset link can go to any address, so a saved signature doesn't survive one
      await store.updateUser(person.id, { hash, must_change: false, last_login_at: new Date().toISOString() }); await T.refresh();
      if (gone === 'cleared' || (gone && !person.must_change)) await signatureNews(person, gone);
      await notify(ownerAnd().filter(e => e !== person.email), { kind: 'joined', link: '/admin/team', title: `${person.name} joined the portal`, body: 'Their password is set and they’re signed in.' });
      const token = sec.sign({ email: person.email, v: T.pwv({ hash }), exp: Date.now() + SESSION_MS });
      return redirect(res, T.isHelper(person) ? '/admin/jobs?hello=1' : '/admin/settings?hello=1&flash=' + encodeURIComponent('Password set. Welcome aboard! Check your name, title and signature here.'), 303, { 'Set-Cookie': `${COOKIE}=${token}; ${cookieAttrs}; Max-Age=${SESSION_MS / 1000}` });
    }

    if (p.startsWith('/admin/')) {
      const user = currentUser(req);
      if (!user) return redirect(res, '/admin/login');
      if (!sameOrigin(req)) return sendHtml(req, res, A.blocked(), 403);
      if (p === '/admin/logout') return redirect(res, '/admin/login', 303, { 'Set-Cookie': `${COOKIE}=; ${cookieAttrs}; Max-Age=0` });
      if (T.isHelper(user) && !HELPER_POST.test(p)) return sendHtml(req, res, P.notFound(), 404);
      if (user.must_change && p !== '/admin/settings/password') return redirect(res, '/admin/settings?error=' + encodeURIComponent('Please set your own password first.'));
      if (BR.mine(p)) return await BR.adminPost(req, res, bookingTools, { p, user });
      if (p.startsWith('/admin/mails/')) return mailsPost(req, res, { p, user });
      if (p.startsWith('/admin/jobs/')) return require('./lib/job-routes').post({ req, res, p, q, user, nc: { 'Cache-Control': 'no-store', 'X-Robots-Tag': 'noindex' }, sendHtml, send, redirect, readBody, readRaw });
      if (p.startsWith('/admin/guide/')) return require('./lib/guide-routes').post({ req, res, p, user, store: storeReady && store, send, redirect, readBody, notify });
      if (p === '/admin/books/remove') {
        if (!T.isMain(user) || !LIBRARY.configured()) return redirect(res, '/admin');
        const id = Number(str((await readBody(req, 8 * 1024)).id, 20)); let r = null;
        try { r = Number.isInteger(id) && id > 0 ? await LIBRARY.ask('forget', { id }) : { ok: false }; } catch (e) { console.error('[books]', e.message); }
        return redirect(res, '/admin/books?' + (r && r.ok ? 'flash=' + encodeURIComponent('Done. Their name and email are deleted, and their books stay open.') : 'error=' + encodeURIComponent(r ? 'That reader is not on the list any more.' : 'That did not go through. Please try again in a minute.')) + '#readers', 303);
      }
      if (p.startsWith('/admin/push/')) {
        const PUSH = require('./lib/push');
        const json = (code, obj) => send(req, res, code, JSON.stringify(obj), 'application/json', { 'Cache-Control': 'no-store' });
        if (!PUSH.configured() || !storeReady) return json(503, { error: 'Phone notifications aren’t switched on yet.' });
        let b; try { b = await readBody(req, 8 * 1024); } catch { return json(400, { error: 'Bad request.' }); }
        if (p === '/admin/push/subscribe') {
          const sub = b.subscription || {};
          if (!/^https:\/\//.test(String(sub.endpoint || '')) || !sub.keys || !sub.keys.p256dh || !sub.keys.auth) return json(400, { error: 'That device couldn’t be registered.' });
          await store.addPushSub(user.email, { endpoint: String(sub.endpoint).slice(0, 1000), keys: { p256dh: String(sub.keys.p256dh).slice(0, 200), auth: String(sub.keys.auth).slice(0, 100) } }, req.headers['user-agent']);
          return json(200, { ok: true });
        }
        if (p === '/admin/push/unsubscribe') { if (b.endpoint) await store.removePushSub(String(b.endpoint)); return json(200, { ok: true }); }
        if (p === '/admin/push/test') {
          if (!sec.rateLimit('pushtest:' + user.email, 10, 3600e3)) return json(429, { error: 'Too many tests. Try again later.' });
          const r = await PUSH.sendTo(store, user.email, { title: 'Notifications are on ✅', body: `You’ll get new leads, hand-overs and overdue alerts here, ${firstName(user.name)}.`, url: '/admin/notifications', tag: 'test' });
          return json(200, { sent: r.sent });
        }
        if (p === '/admin/push/test-call') {
          if (!sec.rateLimit('pushtest:' + user.email, 10, 3600e3)) return json(429, { error: 'Too many tests. Try again later.' });
          const r = await PUSH.sendTo(store, user.email, { title: '📞 Test caller is calling', body: 'This is how website calls ring on this phone · Tap Answer', url: '/admin/phone?call=test', tag: 'call-test', urgent: true, ttl: 60, call: { id: 'test', name: 'Test caller', topic: 'project', ring: 1 } });
          return json(200, { sent: r.sent });
        }
        return json(404, { error: 'Not found.' });
      }
      if (p === '/admin/assistant/key' && T.isOwner(user)) {
        const b = await readBody(req, 4096); const AI = require('./lib/assistant');
        if (b.off) { await store.setSetting('ai_key', ''); await T.refresh(); return redirect(res, '/admin/assistant?flash=' + encodeURIComponent('Assistant switched off.'), 303); }
        const k = String(b.key || '').trim();
        if (!/^sk-ant-[A-Za-z0-9_-]{20,}$/.test(k)) return redirect(res, '/admin/assistant?error=' + encodeURIComponent('That doesn’t look like an Anthropic API key. It starts with sk-ant-'), 303);
        if (!sec.rateLimit('aikey:' + user.email, 10, 3600e3)) return redirect(res, '/admin/assistant?error=' + encodeURIComponent('Too many tries. Wait a bit and try again.'), 303);
        const t = await AI.testKey(k);
        if (!t.ok) return redirect(res, '/admin/assistant?error=' + encodeURIComponent(t.error), 303);
        await store.setSetting('ai_key', k); await T.refresh();
        console.log(`[assistant] switched on by ${user.email}`);
        await notify(T.active().map(u => u.email).filter(e => e !== user.email), { kind: 'invite', link: '/admin/assistant', title: '✨ The AI assistant is on', body: 'Tap “Write it for me” on any lead, or ask it anything on the Assistant page.' });
        return redirect(res, '/admin/assistant?flash=' + encodeURIComponent('✨ The assistant is on for the whole team. Try it below.'), 303);
      }
      if (p === '/admin/assistant/draft' || p === '/admin/assistant/chat') {
        const AI = require('./lib/assistant');
        const json = (code, obj) => send(req, res, code, JSON.stringify(obj), 'application/json', { 'Cache-Control': 'no-store' });
        if (!sec.rateLimit('ai:' + user.email, 80, 60 * 60e3)) return json(429, { error: 'That’s a lot of drafts this hour. Try again shortly.' });
        let b; try { b = await readBody(req, 128 * 1024); } catch { return json(400, { error: 'Request too large.' }); }
        try {
          if (p.endsWith('draft')) {
            const d = await store.getLead(str(b.lead, 40)); if (!d || !T.canSee(user, d.lead)) return json(404, { error: 'Lead not found.' });
            return json(200, { text: await AI.draftReply({ lead: d.lead, notes: d.notes, user, instruction: str(b.instruction, 1000), current: str(b.current, 10000) }) });
          }
          const history = Array.isArray(b.history) ? b.history : [];
          return json(200, { text: await AI.chat({ history, user }) });
        } catch (e) { return json(e.code === 'NOT_CONFIGURED' ? 503 : e.code === 'EMPTY' ? 400 : 502, { error: e.message }); }
      }
      const ap = p.match(/^\/admin\/apps\/([a-f0-9]{24})$/);
      if (ap) {
        if (!storeReady || !APPS.canOpen(user)) return sendHtml(req, res, P.notFound(), 404);
        const what = str((await readBody(req, 1024)).do, 10), r = await APPS.act(user, ap[1], what);
        return redirect(res, '/admin/apps?flash=' + encodeURIComponent(!r ? 'Someone got there first. Here is where it stands now.' : what === 'take' ? 'It’s yours. The others won’t be reminded about it.' : what === 'free' ? 'It’s back for the others to take.' : 'Done.'));
      }
      if (p === '/admin/notifications/read-all') { if (storeReady) await store.markRead(user.email, 'all'); return redirect(res, '/admin/notifications'); }
      if (p === '/admin/email-test') {
        if (!sec.rateLimit('mailtest:' + user.email, 5, 60 * 60e3)) return redirect(res, '/admin?flash=' + encodeURIComponent('Too many test emails. Try again in an hour.'));
        const pool = require('./lib/smtp-pool');
        let flash;
        if (!pool.configured()) flash = 'Email is not set up yet: add SMTP_HOST, SMTP_PORT, SMTP_USER and SMTP_PASS in Railway.';
        else {
          const t = require('./lib/mail').testEmail(user.name);
          const r = await require('./lib/mail').sendAsPerson(user, { to: T.inbox(user), subject: t.subject, text: t.text, htmlBody: t.htmlBody });
          flash = r.sent ? `Test email sent to ${T.inbox(user)} from ${r.via}. Check the inbox (and spam).` : `Test email failed: ${(r.errors || []).join(' | ').slice(0, 220)}`;
          await pool.verifyAll().catch(() => {});
        }
        return redirect(res, '/admin?flash=' + encodeURIComponent(flash));
      }
      const own = T.isOwner(user);
      const back = (path, msg, bad) => redirect(res, `${path}?${bad ? 'error' : 'flash'}=${encodeURIComponent(msg)}`);
      // Ask the pricer (Jeffery) to price a lead.
      const pr = p.match(/^\/admin\/leads\/([a-f0-9]{24})\/price$/);
      if (pr) {
        const b = await readBody(req, 8 * 1024); const d = await store.getLead(pr[1]);
        if (!d || !T.canSee(user, d.lead)) return sendHtml(req, res, P.notFound(), 404);
        const note = str(b.note, 3000); const P2 = T.pricer();
        if (!note) return back('/admin/leads/' + pr[1], 'Write what the client needs first.', true);
        if (!P2) return back('/admin/leads/' + pr[1], 'Nobody is set to write prices yet.', true);
        const watchers = [...new Set([...(d.lead.watchers || []), user.email, d.lead.assigned_to].filter(e => e && e !== P2.email))];
        await store.setLeadFields(d.lead.id, { assigned_to: P2.email, watchers, price_requested_at: new Date().toISOString() });
        await store.addNote(d.lead.id, `💰 Price request for ${firstName(P2.name)}: ${note}`, user.name, 'handover');
        await notify([P2.email], { kind: 'handover', link: `/admin/leads/${d.lead.id}#money`, title: `💰 Price needed: ${d.lead.name}`, body: `${firstName(user.name)}: ${note.slice(0, 140)}` });
        return redirect(res, `/admin/leads/${d.lead.id}?flash=${encodeURIComponent(`Sent to ${firstName(P2.name)} for pricing. You’ll get an alert when the proposal goes out.`)}#money`);
      }
      // New proposal for a lead.
      const nq = p.match(/^\/admin\/leads\/([a-f0-9]{24})\/quotes$/);
      if (nq) {
        await readBody(req, 1024).catch(() => ({})); const d = await store.getLead(nq[1]);
        if (!d || !T.canSee(user, d.lead)) return sendHtml(req, res, P.notFound(), 404);
        const st = T.settings(), QQ = require('./lib/quotes');
        const cur = QQ.CURRENCIES.includes(String(d.lead.currency || '').toUpperCase()) ? String(d.lead.currency).toUpperCase() : (st.currency || 'GHS');
        const qt = await store.createQuote({ kind: 'proposal', lead_id: d.lead.id, status: 'draft', title: (d.lead.needs || []).slice(0, 2).join(' + '), intro: '', items: [], currency: cur, discount: 0, tax_pct: 0, ...QQ.withPlan(QQ.defaultPlan(st)), valid_until: new Date(Date.now() + (+st.valid_days || 14) * 864e5).toISOString().slice(0, 10), terms: st.terms || '', pay_info: st.pay_info || '', created_by: user.email });
        return redirect(res, '/admin/quotes/' + qt.id);
      }
      if (p === '/admin/billing' && own) {
        const b = await readBody(req, 16 * 1024); const QQ = require('./lib/quotes');
        const how = await require('./lib/pay-details').save(user, str(b.pay_info, 2000)); await store.setSetting('terms', str(b.terms, 3000));
        if (QQ.CURRENCIES.includes(b.currency)) await store.setSetting('currency', b.currency);
        await store.setSetting('deposit_pct', Math.round(Math.max(0, Math.min(100, +b.deposit_pct || 0))));
        await store.setSetting('valid_days', Math.max(1, Math.min(365, +b.valid_days || 14)));
        if (T.byEmail(b.pricer)) await store.setSetting('pricer', String(b.pricer).toLowerCase());
        await T.refresh();
        return redirect(res, '/admin/billing?flash=' + encodeURIComponent(how === 'waiting' ? 'Saved. Clients see the new details when a second director has agreed. They have an alert.' : 'Saved. New invoices show these details.'));
      }
      const qp = p.match(/^\/admin\/quotes\/([a-f0-9]{24})$/);
      if (qp) {
        const b = await readBody(req, 64 * 1024);
        const qt = await store.getQuote(qp[1]); const d = qt && await store.getLead(qt.lead_id);
        if (!qt || !d || !T.canSee(user, d.lead)) return sendHtml(req, res, P.notFound(), 404);
        return quoteAction({ req, res, user, qt, lead: d.lead, b });
      }
      const vh = p.match(/^\/admin\/voicemail\/([a-f0-9]{24})\/(heard|unheard)$/);
      if (vh && storeReady) {
        await readBody(req, 2048).catch(() => ({}));
        await store.updateVoicemail(vh[1], vh[2] === 'heard' ? { heard_at: new Date().toISOString(), heard_by: user.name } : { heard_at: null, heard_by: '' });
        if ((req.headers.accept || '').includes('application/json')) return send(req, res, 200, '{"ok":true}', 'application/json', { 'Cache-Control': 'no-store' });
        return redirect(res, '/admin/phone?f=voicemail', 303);
      }
      const M = require('./lib/mail');
      const sm = p.match(/^\/admin\/leads\/([a-f0-9]{24})\/(spam|notspam)$/);
      if (sm) {
        await readBody(req, 1024).catch(() => ({})); const d = await store.getLead(sm[1]);
        if (!d || !T.canSee(user, d.lead)) return sendHtml(req, res, P.notFound(), 404);
        if (sm[2] === 'spam') {
          await store.setLeadFields(d.lead.id, { spam: true, assigned_to: (T.owner() || {}).email || d.lead.assigned_to });
          await store.addNote(d.lead.id, `Marked as spam by ${user.name}.`, user.name, 'status_change');
          return redirect(res, '/admin?flash=' + encodeURIComponent(`Moved ${d.lead.name} to Spam. Nobody will be alerted about it again.`), 303);
        }
        if (!own) return sendHtml(req, res, P.notFound(), 404);
        const to = T.routeFor(d.lead.type) || user.email;
        await store.setLeadFields(d.lead.id, { spam: false, assigned_to: to });
        await store.addNote(d.lead.id, `Not spam: moved back to the queue by ${user.name}.`, user.name, 'status_change');
        await shareLead({ ...d.lead, assigned_to: to }).catch(() => {});
        await notify([to, ...MAILS.people().map(u => u.email)].filter(e => e !== user.email), { kind: 'lead_new', link: `/admin/leads/${d.lead.id}`, title: `New enquiry: ${d.lead.name}`, body: `${d.lead.ref ? d.lead.ref + ' · ' : ''}Released from the spam filter by ${firstName(user.name)}.` });
        return redirect(res, `/admin/leads/${d.lead.id}?flash=` + encodeURIComponent('Back in the queue. ' + 'The other directors have been alerted.'), 303);
      }
      const m = p.match(/^\/admin\/leads\/([a-f0-9]{24})\/(status|notes|reply|assign)$/);
      if (m) {
        const [, lid, action] = m; const b = await readBody(req, 32 * 1024);
        const d = await store.getLead(lid); if (!d || !T.canSee(user, d.lead)) return sendHtml(req, res, P.notFound(), 404);
        const who = user.name || user.email; const L = d.lead;
        let flash = '';
        if (action === 'status' && STATUSES.includes(str(b.status)) && str(b.status) !== L.status) {
          const st = str(b.status);
          await store.updateStatus(lid, st, who); flash = 'Status updated.';
          if (L.status === 'NEW' && !L.first_reply_at) await store.setLeadFields(lid, { first_reply_at: new Date().toISOString() });
          const h = T.byEmail(T.settings().handover_won);
          if (st === 'WON' && h && h.active && h.email !== L.assigned_to) {
            await store.setLeadFields(lid, { assigned_to: h.email });
            await store.addNote(lid, `Won. Handed over to ${h.name} for delivery.`, who, 'assigned');
            M.send({ ...M.assignedEmail({ ...L, status: 'WON' }, h, user, 'Won. Over to you for delivery.') }).catch(() => {});
            await notify(ownerAnd(h.email), { kind: 'won', link: `/admin/leads/${lid}`, title: `Won: ${L.name}${L.company ? ' (' + L.company + ')' : ''}`, body: `${L.ref ? L.ref + ' · ' : ''}Handed to ${h.name} for delivery.` });
            flash = `Marked Won and handed over to ${h.name}.`;
            if (!own) return redirect(res, '/admin?flash=' + encodeURIComponent(flash));
          }
        }
        if (action === 'notes' && str(b.note, 5000)) { await store.addNote(lid, str(b.note, 5000), who); flash = 'Note saved.'; }
        if (action === 'assign') {
          const to = T.byEmail(str(b.to, 200)); const note = str(b.note, 2000);
          if (!to || !to.active || to.email === L.assigned_to) flash = 'Choose someone to assign it to.';
          else if (!own && !note) flash = 'Add a note so they know what’s needed.';
          else {
            await store.setLeadFields(lid, { assigned_to: to.email });
            await store.addNote(lid, `Assigned to ${to.name}${note ? ':\n' + note : '.'}`, who, 'assigned');
            const r = await M.send(M.assignedEmail(L, to, user, note));
            await notify(to.email, { kind: 'assigned', link: `/admin/leads/${lid}`, title: `${firstName(who)} passed you ${L.name}`, body: `${L.ref ? L.ref + ' · ' : ''}${note || 'No note.'}${r.sent ? '' : ' (The email about this could not be sent.)'}` });
            flash = `Assigned to ${to.name}.${r.sent ? ' They’ve been emailed.' : ''}`;
            if (!own) return redirect(res, '/admin?flash=' + encodeURIComponent(`Handed ${L.name} to ${to.name}.`));
          }
        }
        if (action === 'reply' && str(b.body, 10000)) {
          const D = require('./lib/docs'); const docs = D.pick(b.docs).slice(0, 5);
          const r = await M.replyEmail({ to: L.email, subject: str(b.subject, 200) || 'Your project', body: str(b.body, 10000), user, attachments: D.attachments(docs) }).catch(e => ({ sent: false, error: e.message }));
          await store.addNote(lid, `To: ${L.email}${r.via ? ' · from ' + r.via : ''}\nSubject: ${str(b.subject, 200)}${docs.length ? '\nAttached: ' + docs.map(d => d.title).join(', ') : ''}\n\n${str(b.body, 10000)}`, who, r.sent ? 'email_sent' : 'email_not_sent');
          flash = r.sent ? `Reply sent${r.own ? ' from ' + r.via : ''}${docs.length ? ' with ' + docs.map(d => d.title).join(', ') : ''}.` : 'The reply could not be sent, so it was saved on the timeline. Check the email settings.';
          if (r.sent && !L.first_reply_at) await store.setLeadFields(lid, { first_reply_at: new Date().toISOString() });
          await notify(r.sent ? ownerAnd().filter(e => e !== user.email) : ownerAnd(user.email), { kind: r.sent ? 'reply_sent' : 'email_failed', link: `/admin/leads/${lid}`, title: r.sent ? `${firstName(who)} replied to ${L.name}` : `Reply to ${L.name} was not sent`, body: `${L.ref ? L.ref + ' · ' : ''}${str(b.subject, 200)}` });
          if (r.sent && L.status === 'NEW') await store.updateStatus(lid, 'CONTACTED', who);
        }
        return redirect(res, `/admin/leads/${lid}?flash=${encodeURIComponent(flash)}`);
      }

      // My signature: only ever the signed-in person's own.
      if (p === '/admin/signature') return signaturePost({ req, res, user });
      if (p === '/admin/signature/open') { // signed in by an emailed link: the password opens this page
        const pw = str((await readBody(req, 8 * 1024)).password, 200);
        if (!SG.canSign(user)) return redirect(res, '/admin/settings');
        const knows = SG.knows(user, pw); if (knows === 'wait') return back(p.slice(0, -5), SG.WAIT, true);
        if (!knows) return back(p.slice(0, -5), 'That password isn’t right.', true);
        return redirect(res, '/admin/signature', 303, { 'Set-Cookie': `${COOKIE}=${sec.sign({ email: user.email, v: T.pwv(user), exp: Date.now() + SESSION_MS })}; ${cookieAttrs}; Max-Age=${SESSION_MS / 1000}` });
      }

      // My settings
      if (p === '/admin/settings/profile' || p === '/admin/settings/password') {
        const b = await readBody(req, 16 * 1024);
        if (!user.id || user.id === 'env' || !storeReady) return back('/admin/settings', 'Settings are unavailable while the database is offline.', true);
        if (p.endsWith('profile')) {
          const name = str(b.name, 120); if (name.length < 2) return back('/admin/settings', 'Please enter your name.', true);
          const style = ['full', 'compact', 'plain', 'custom'].includes(str(b.sig_style)) ? str(b.sig_style) : 'full';
          if (style === 'custom' && !str(b.signature, 600)) return back('/admin/settings', 'Write your own signature text, or pick another style.', true);
          await store.updateUser(user.id, { name, title: str(b.title, 120), phone: str(b.phone, 40), sig_style: style, signature: str(b.signature, 600) }); await T.refresh();
          return back('/admin/settings', 'Profile saved.');
        }
        const knows = SG.knows(user, str(b.current, 200)); if (knows === 'wait') return back('/admin/settings', SG.WAIT, true);
        if (!knows) return back('/admin/settings', 'Your current password is not right.', true);
        const pw = str(b.password, 200);
        if (pw.length < 10) return back('/admin/settings', 'Use at least 10 characters.', true);
        if (pw !== str(b.password2, 200)) return back('/admin/settings', 'The new passwords don’t match.', true);
        const hash = sec.hashPassword(pw);
        await store.updateUser(user.id, { hash, must_change: false }); await T.refresh();
        const token = sec.sign({ email: user.email, v: T.pwv({ hash }), exp: Date.now() + SESSION_MS });
        return redirect(res, '/admin/settings?flash=' + encodeURIComponent('Password changed. Other devices are signed out.'), 303, { 'Set-Cookie': `${COOKIE}=${token}; ${cookieAttrs}; Max-Age=${SESSION_MS / 1000}` });
      }

      // Team & routing (owner only)
      if (p.startsWith('/admin/team')) {
        if (!own) return send(req, res, 403, 'Only the owner can change the team.', 'text/plain');
        if (!storeReady) return back('/admin/team', 'The database is offline. Try again shortly.', true);
        const b = await readBody(req, 16 * 1024);
        const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;
        const inv = p.match(/^\/admin\/team\/([a-f0-9]{24})\/invite$/);
        if (inv) {
          const person = T.all().find(u => u.id === inv[1]); const to = str(b.to, 200).toLowerCase();
          if (!person || !EMAIL_RE.test(to)) return back('/admin/team', 'Enter a valid email to send the link to.', true);
          const r = await sendInvite(person, to, { reset: !person.must_change });
          return back('/admin/team/' + person.id, r.sent ? `Link sent to ${to}. It works once and expires in 3 days.` : 'The link could not be sent. Check the email settings.', !r.sent);
        }
        if (p === '/admin/team/routing') {
          const routing = {}; for (const t of T.TYPES) { const u = T.byEmail(str(b['r_' + t], 200)); routing[t] = u && u.active ? u.email : (T.owner() || {}).email || ''; }
          await store.setSetting('routing', routing);
          const h = T.byEmail(str(b.handover_won, 200)); await store.setSetting('handover_won', h && h.active ? h.email : '');
          await store.setSetting('cc_owner', str(b.cc_owner) === 'yes'); await T.refresh();
          return back('/admin/team', 'Routing saved. New leads follow it from now on.');
        }
        const fields = { name: str(b.name, 120), title: str(b.title, 120), mailbox: str(b.mailbox, 200).toLowerCase(), role: ['owner', 'helper'].includes(str(b.role)) ? str(b.role) : 'member' };
        if ('contact_email' in b) { fields.contact_email = str(b.contact_email, 200).toLowerCase(); if (fields.contact_email && !EMAIL_RE.test(fields.contact_email)) return back(p, 'The personal email doesn’t look right.', true); }
        if (fields.name.length < 2) return back(p, 'Please enter a name.', true);
        if (fields.mailbox && !EMAIL_RE.test(fields.mailbox)) return back(p, 'The mailbox must be an email address.', true);
        const pw = str(b.password, 200);
        if (p === '/admin/team/new') {
          const email = str(b.email, 200).toLowerCase();
          if (!EMAIL_RE.test(email)) return back('/admin/team', 'Enter a valid login email.', true);
          if (T.byEmail(email)) return back('/admin/team', 'Someone already uses that login email.', true);
          if (pw.length < 10) return back('/admin/team', 'The temporary password needs at least 10 characters.', true);
          await store.createUser({ ...fields, email, hash: sec.hashPassword(pw), must_change: true }); await T.refresh();
          return back('/admin/team', `${fields.name} added. Give them their temporary password in person.`);
        }
        const tm = p.match(/^\/admin\/team\/([a-f0-9]{24})$/);
        const person = tm && T.all().find(u => u.id === tm[1]);
        if (person) {
          fields.active = str(b.active) === 'yes';
          if (person.email === user.email && (fields.role !== 'owner' || !fields.active)) return back(p, 'You can’t remove your own owner access. Make someone else owner first.', true);
          if (pw) { if (pw.length < 10) return back(p, 'Passwords need at least 10 characters.', true); fields.hash = sec.hashPassword(pw); fields.must_change = true; }
          if (pw && person.id === user.id) return back(p, 'Please change your own password in My settings. It asks for your current one first.', true);
          let gone = ''; const was = T.inbox(person), signs = SG.canSign(person), sign = fields.role !== 'helper' && ('signs_shown' in b ? str(b.signs) === 'yes' : signs);
          if (pw) { try { gone = await SG.passwordSetByOther(person, from(req)); } catch (e) { console.error('[signature]', e.message); return back(p, 'Nothing was changed. Please try again in a minute.', true); } }
          await store.updateUser(person.id, fields); await T.refresh();
          if (gone) await signatureNews(person, gone, firstName(user.name));
          if (sign !== signs) {
            await SG.setSigner(person, sign, from(req));
            await notify([...SG.signers().map(u => u.email), person.email], { kind: 'signature', tag: 'signers-' + person.id, link: '/admin/signature', title: sign ? `${firstName(fields.name)} can now sign for the company` : `${firstName(fields.name)} no longer signs for the company`, body: `${firstName(user.name)} changed this on the Team page.` });
          }
          // A director's alerts are about to go somewhere else: tell the old address too.
          if (signs && person.id !== user.id && T.inbox(T.byEmail(person.email)) !== was) { await signatureNews(person, 'moved', firstName(user.name)); }
          return back('/admin/team', `${fields.name} saved.${pw ? ' Their new password is set and they’ve been signed out.' : ''}`);
        }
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

// ---------- web calls (website "Call us" + portal phone + AI receptionist) ----------
const QV = require('./views/quotes');
const CALL_TOPIC = { project: 'New project', support: 'Existing project / support', careers: 'Careers', other: 'Something else' };
const CALLS_TARGETS = topic => { const r = T.settings(); return [...new Set([topic === 'project' ? T.routeFor('PROJECT') : topic === 'support' ? ((T.byEmail(r.handover_won) || {}).active ? r.handover_won : T.routeFor('CALL')) : topic === 'careers' ? T.routeFor('CAREERS') : T.routeFor('CALL')].filter(Boolean))]; };

const CALLS = require('./lib/calls').attach(server, {
  // The portal page hands its phone connection a short-lived signed pass (?k=), because the
  // session cookie isn't always passed along on WebSocket upgrades through the edge network.
  userFromReq: req => {
    let u = null;
    try { const k = new URL(req.url, 'http://x').searchParams.get('k'); const p = k && sec.unsign(k); if (p && p.rt) u = T.fromSession({ email: p.rt, v: p.v }); } catch {}
    if (!u) u = currentUser(req);
    if (!u) console.warn('[calls] team connection refused: not signed in', req.headers.cookie ? '(cookie present)' : '(no cookie)');
    else if (T.isHelper(u)) return null; // calls are for the team
    else if (u.must_change) { console.warn('[calls] team connection refused: ' + u.email + ' must set a password first'); return null; }
    return u ? { ...u } : null;
  },
  sameOrigin: req => {
    const o = req.headers.origin || ''; let ok = false;
    try { const h = new URL(o).host; ok = !!o && (h === req.headers.host || h === req.headers['x-forwarded-host'] || h === new URL(S.company.siteUrl).host); } catch {}
    if (!ok) console.warn('[calls] connection refused: origin', o || '(none)', 'host', req.headers.host);
    return ok;
  },
  // Who is rung first for each kind of call. A returning caller's own contact comes first.
  targetsFor: topic => CALLS_TARGETS(topic),
  // Recognise a returning caller from the private id their browser keeps.
  history: async c => {
    if (!storeReady || !c.callerKey) return null;
    const past = await store.callsByCaller(c.callerKey, 20); if (!past.length) return null;
    const withLead = past.find(x => x.lead_id); const d = withLead ? await store.getLead(withLead.lead_id) : null;
    const h = { count: past.length, name: (past.find(x => x.name) || {}).name || '', lastAt: past[0].started_at, lastNeed: (past.find(x => x.note) || {}).note || '', lastRef: d ? d.lead.ref : '', lastStatus: d ? d.lead.status : '', leadId: d ? d.lead.id : '', owner: d ? d.lead.assigned_to : '', phone: (past.find(x => x.phone) || {}).phone || '', email: (past.find(x => x.email) || {}).email || '' };
    return h;
  },
  ice: () => require('./lib/ice').servers(),
  rateLimit: sec.rateLimit, ipOf: clientIp, assistant: require('./lib/assistant'), firstName: n => String(n || '').trim().split(/\s+/)[0],
  // Ring every free team member's phone like a call: a call alert that rings again every few
  // seconds (with Answer / Decline) until someone picks up or the caller leaves a message.
  onRing: async (c) => {
    if (!storeReady) return;
    const back = c.returning && c.returning.count ? ' · returning caller' : '';
    const to = T.active().map(u => u.email);
    // The bell list in the portal (no extra push: the call alert below is the push).
    await store.addNotifications(to.map(user_email => ({ user_email, kind: 'call', link: '/admin/phone?call=' + c.id, title: `📞 Incoming call${c.name ? ' from ' + c.name : ''}`, body: `${CALL_TOPIC[c.topic] || 'Website call'}${back}.` }))).catch(() => {});
    ringPhones(c, back);
  },
  onCallState: (c, what, extra = {}) => {
    stopRinging(c.id);
    const who = c.name || 'A website caller';
    if (what === 'answered') pushCallUpdate(c, { title: `✅ ${firstName(extra.by.name)} answered`, body: `${who}’s call was picked up.` });
    else if (what === 'voicemail') pushCallUpdate(c, { title: `🎙️ ${who} is leaving a voice message`, body: 'Nobody picked up. You’ll get the message in a moment.' });
    // 'hungup' is replaced by the "Missed call" alert when the call is saved.
  },
  onCallEnded: async (c) => {
    if (!storeReady) return;
    const f = c.ai.fields || {};
    const end = c.endedAt || Date.now(), ringStart = c.ringAt || c.started;
    const pickedAt = c.answeredAt || c.aiAt || c.vmAt || end;
    const talk = Math.max(0, Math.round((end - (c.answeredAt || c.aiAt || end)) / 1000));
    const ring = Math.max(0, Math.round((pickedAt - ringStart) / 1000));
    const dur = s => s >= 60 ? `${Math.floor(s / 60)} min ${s % 60} s` : `${s} s`;
    const spoke = c.log.some(l => l.who === 'caller');
    const outcome = c.was === 'live' ? 'answered' : c.was === 'ai' && spoke ? 'assistant' : 'missed';
    const back = c.returning && c.returning.count ? c.returning : null;
    const quality = callQuality(c);
    const logRow = { quality, caller_key: c.callerKey || '', topic: c.topic || '', is_return: !!back, started_at: new Date(ringStart).toISOString(), ended_at: new Date(end).toISOString(), outcome, name: c.name || '', phone: f.phone || '', email: f.email || '', page: c.page || '', agent_email: c.was === 'live' ? c.agent.email : '', talk_s: outcome === 'missed' ? 0 : talk, ring_s: ring, note: outcome === 'missed' ? (c.was === 'ai' ? 'Hung up while the assistant was greeting them' : 'Hung up before anyone answered') : '' };
    if (c.was === 'vm') return saveVoicemail(c, logRow, back);
    // No way to reach the caller (no phone or email, and not a known customer)? Nothing to follow up,
    // so it doesn't come in: no alert, no lead, not in the missed list.
    const known = !!(back && (back.phone || back.email));
    const gave = spokenContact([f.phone, f.email].filter(Boolean).join(' '));
    if (outcome !== 'answered' && !known && !gave.phone && !gave.email) {
      console.log(`[calls] ${outcome} call ${c.id} dropped: no phone or email to reach the caller`);
      await store.removeNotifications('/admin/phone?call=' + c.id).catch(() => {});
      return;
    }
    if (outcome === 'missed') {
      await store.addCall(logRow);
      await notify(T.active().map(u => u.email), { kind: 'call', tag: 'call-' + c.id, link: '/admin/phone?f=missed', title: `Missed call${c.name ? ' from ' + c.name : ''}`, body: logRow.note + '.' });
      return;
    }
    const transcript = c.log.map(l => `${l.who === 'caller' ? (c.name || 'Caller') : l.who === 'assistant' ? 'Assistant' : '•'}: ${l.text}`).join('\n');
    let summary = '';
    const AI = require('./lib/assistant');
    if (outcome === 'assistant' && AI.configured()) summary = await AI.summarizeCall(transcript).catch(() => '');
    const line = outcome === 'answered' ? `Answered by ${c.agent.name} · ${dur(talk)}` : `Answered by the assistant · ${dur(talk)}`;
    const topicLine = 'About: ' + (CALL_TOPIC[c.topic] || 'Website call');
    const details = [line, topicLine, summary && 'Summary: ' + summary, f.need && 'What they need: ' + f.need, (f.phone || f.email) && 'Contact: ' + [f.phone, f.email].filter(Boolean).join(', '), outcome === 'assistant' && transcript && '— Transcript —\n' + transcript].filter(Boolean).join('\n\n');
    // A returning customer's call is added to their existing lead, so their whole story stays in one place.
    let saved = null;
    if (back && back.leadId) { const d = await store.getLead(back.leadId); if (d && d.lead.status !== 'LOST') saved = d.lead; }
    if (saved) {
      await store.addNote(saved.id, `Called again (${back.count + 1}${back.count === 1 ? 'nd' : back.count === 2 ? 'rd' : 'th'} call).\n${details}`.slice(0, 5000), outcome === 'answered' ? c.agent.name : 'Assistant', 'call');
      if (outcome === 'answered' && saved.assigned_to !== c.agent.email) await store.setLeadFields(saved.id, { assigned_to: c.agent.email });
    } else {
      const firstOwner = (back && back.owner) || (CALLS_TARGETS(c.topic)[0]) || T.routeFor('CALL');
      saved = await store.createLead({
        type: 'CALL', name: c.name || 'Website caller', email: f.email || (back && back.email) || '', phone: f.phone || (back && back.phone) || '', consent: true,
        description: [details, c.page && 'Called from: ' + c.page].filter(Boolean).join('\n\n').slice(0, 5000),
        ...(c.attr || {}), landing_page: (c.attr && c.attr.landing_page) || c.page || '', user_agent: c.ua, ip_hash: sec.ipHash(c.ip),
        assigned_to: outcome === 'answered' ? c.agent.email : (firstOwner || undefined)
      });
      await store.addNote(saved.id, line + (c.why === 'time-limit' ? ' (stopped at the 20-minute limit)' : ''), outcome === 'answered' ? c.agent.name : 'Assistant', 'call');
    }
    await store.addCall({ ...logRow, lead_id: saved.id, note: summary || f.need || '' });
    const a = T.byEmail(saved.assigned_to);
    if (outcome === 'answered' && saved.assigned_to !== c.agent.email) saved.assigned_to = c.agent.email;
    await shareLead(saved).catch(() => {});
    await notify([saved.assigned_to, ...MAILS.people().map(p => p.email)], { kind: 'lead_new', link: `/admin/leads/${saved.id}`, title: `${saved.promo ? saved.promo + ', ' : ''}${back ? 'Returning caller' : 'Website call'}: ${saved.name}`, body: `${saved.ref ? saved.ref + ' · ' : ''}${line}.${f.phone || f.email ? ' Contact: ' + [f.phone, f.email].filter(Boolean).join(', ') : ''}` });
    if (outcome === 'assistant' && a) { const M = require('./lib/mail'); M.send({ to: T.inbox(a), ...M.teamAlert(saved, a) }).catch(() => {}); }
  }
});

// One quality summary per call, from what both browsers measured.
function callQuality(c) {
  const q = c.q || {}; const a = q.caller || {}, b = q.agent || {};
  if (!q.caller && !q.agent && !c.mediaFail) return null;
  const worst = (x, y) => (x == null ? y : y == null ? x : Math.max(x, y));
  return {
    audio_ok: !c.mediaFail && (a.audio_ok || b.audio_ok) ? true : false,
    failed: c.mediaFail ? c.mediaFail.reason : (a.failed || b.failed || null),
    connect_ms: worst(a.connect_ms, b.connect_ms), path: a.path === 'relay' || b.path === 'relay' ? 'relay' : (a.path || b.path || ''),
    rtt_ms: worst(a.rtt_ms, b.rtt_ms), loss_pct: worst(a.loss_pct, b.loss_pct), jitter_ms: worst(a.jitter_ms, b.jitter_ms),
    relay_on: require('./lib/ice').relayOn()
  };
}

// ---------- proposals & invoices ----------
// Everyone who should hear about a quote: who sent it, who owns the lead, watchers, and the owner.
function quoteTeam(lead, qt) { return [qt.sent_by, qt.created_by, lead.assigned_to, ...(lead.watchers || []), T.settings().cc_owner ? (T.owner() || {}).email : null].filter(Boolean); }
const arr = v => v == null ? [] : [].concat(v);
async function quoteAction({ req, res, user, qt, lead, b }) {
  const QQ = require('./lib/quotes'), M = require('./lib/mail');
  const go = (msg, bad, edit) => redirect(res, `/admin/quotes/${qt.id}?${edit ? 'edit=1&' : ''}${bad ? 'error' : 'flash'}=${encodeURIComponent(msg)}`, 303);
  const act = String(b.do || 'save');
  const link = `${S.company.siteUrl}/q/${qt.token}`;
  const jb = await BOOK.ofQuote(qt); if (jb) return redirect(res, `${BOOK.page(jb)}?flash=${encodeURIComponent('This belongs to a store booking, so it’s done from here.')}`, 303);
  if (act === 'save' || act === 'send') {
    if (['paid', 'void'].includes(qt.status)) return go('This one is closed and can’t be changed.', true);
    const descs = arr(b.desc), qtys = arr(b.qty), prices = arr(b.price);
    const items = QQ.cleanItems(descs.map((desc, i) => ({ desc, qty: qtys[i], price: prices[i] })));
    const dep = b.deposit_pct === 'own' ? +b.deposit_own : +b.deposit_pct;
    const pay = 'plan' in b && qt.kind === 'proposal' ? QQ.withPlan(QQ.planFor(String(b.plan), b.plan_own)) : qt.plan ? {} : { deposit_pct: Math.max(0, Math.min(100, dep || 0)) }; // an invoice keeps the plan its client accepted
    const okDate = v => /^\d{4}-\d{2}-\d{2}$/.test(String(v || '')) ? v : null;
    const f = { title: str(b.title, 140), intro: str(b.intro, 2000), items, currency: QQ.CURRENCIES.includes(b.currency) ? b.currency : qt.currency, discount: Math.max(0, +b.discount || 0), tax_pct: Math.max(0, Math.min(100, +b.tax_pct || 0)), ...pay, terms: str(b.terms, 3000) };
    if (qt.kind === 'invoice') { f.pay_info = str(b.pay_info, 2000); f.pay_link = /^https:\/\/\S+$/.test(String(b.pay_link || '').trim()) ? String(b.pay_link).trim().slice(0, 500) : ''; f.due_date = okDate(b.due_date); }
    else f.valid_until = okDate(b.valid_until);
    let cur = await store.updateQuote(qt.id, f);
    if (act === 'save') return go('Saved.', false, cur.status !== 'draft');
    if (!lead.email) return go('This lead has no email address. Add one, or copy the link and send it on WhatsApp.', true, true);
    if (!QQ.totals(cur).total) return go('Add at least one line with a price before sending.', true, true);
    if (cur.kind === 'invoice' && !cur.pay_info && !cur.pay_link) return go('Add payment details (bank or Mobile Money) or a payment link so the client knows how to pay.', true, true);
    const e = M.quoteEmail({ q: cur, lead, sender: user, link });
    const r = await M.sendAsPerson(user, { to: lead.email, ...e });
    if (!r.sent) return go('The email didn’t go out. Check the mailbox in My settings, or copy the link and send it on WhatsApp.', true, true);
    cur = await store.updateQuote(qt.id, { status: ['draft', 'sent'].includes(cur.status) ? 'sent' : cur.status, sent_at: new Date().toISOString(), sent_by: user.email });
    await store.addNote(lead.id, `${cur.kind === 'invoice' ? '🧾 Invoice' : '📄 Proposal'} ${cur.number} sent to ${lead.email} · ${QQ.money(cur.kind === 'invoice' ? QQ.amountDue(cur) : QQ.totals(cur).total, cur.currency)}`, user.name, 'email');
    if (cur.kind === 'proposal' && ['NEW', 'CONTACTED', 'CALL_BOOKED'].includes(lead.status)) await store.updateStatus(lead.id, 'PROPOSAL_SENT', user.name);
    if (!lead.first_reply_at) await store.setLeadFields(lead.id, { first_reply_at: new Date().toISOString() });
    await notify(quoteTeam(lead, cur).filter(e => e !== user.email), { kind: 'reply_sent', link: '/admin/quotes/' + cur.id, title: `${cur.kind === 'invoice' ? '🧾 Invoice' : '📄 Proposal'} sent to ${lead.name}`, body: `${firstName(user.name)} sent ${cur.number} · ${QQ.money(QQ.totals(cur).total, cur.currency)}` });
    return go(`Sent to ${lead.email}. You’ll get an alert when ${firstName(lead.name)} opens it.`);
  }
  if (act === 'remind') {
    if (!lead.email || !['sent', 'viewed'].includes(qt.status)) return go('Nothing to remind about.', true);
    const r = await M.sendAsPerson(user, { to: lead.email, ...M.quoteEmail({ q: qt, lead, sender: user, link, reminder: true }) });
    if (r.sent) await store.addNote(lead.id, `🔔 Reminder sent for ${qt.number}`, user.name, 'email');
    return go(r.sent ? 'Reminder sent.' : 'The reminder didn’t go out. Try again, or send the link on WhatsApp.', !r.sent);
  }
  if (act === 'void') {
    if (['paid', 'void'].includes(qt.status)) return go('Already closed.', true);
    await store.updateQuote(qt.id, { status: 'void' });
    await store.addNote(lead.id, `✕ ${qt.kind === 'invoice' ? 'Invoice' : 'Proposal'} ${qt.number} cancelled`, user.name, 'status_change');
    return go('Cancelled. The client’s link now shows it as cancelled.');
  }
  if (act === 'invoice' || act === 'next') {
    // 'invoice': the first one for an accepted proposal. 'next': the following part of the plan, once this part is paid.
    const st = T.settings(), root = act === 'next' ? qt.from_quote : qt.id, part = act === 'next' ? (+qt.part || 0) + 1 : 0;
    if (act === 'next' && (qt.kind !== 'invoice' || qt.status !== 'paid' || !QQ.nextPart(QQ.totals(qt)))) return go('The next invoice is made after this one is paid.', true);
    if (act === 'invoice' && qt.kind !== 'proposal') return go('That’s already an invoice.', true);
    const same = root && (await store.listQuotes({ lead_id: lead.id })).find(x => x.kind === 'invoice' && x.from_quote === root && (+x.part || 0) === part && x.status !== 'void');
    if (same) return redirect(res, '/admin/quotes/' + same.id, 303); // never two invoices for the same part
    const inv = await store.createQuote({ kind: 'invoice', lead_id: lead.id, status: 'draft', title: qt.title, intro: '', items: qt.items, currency: qt.currency, discount: qt.discount, tax_pct: qt.tax_pct, deposit_pct: qt.deposit_pct, ...(qt.plan ? QQ.withPlan(qt.plan, part) : {}), due_date: new Date(Date.now() + 7 * 864e5).toISOString().slice(0, 10), terms: qt.terms, pay_info: st.pay_info || '', from_quote: root || null, created_by: user.email });
    return redirect(res, '/admin/quotes/' + inv.id, 303);
  }
  if (act === 'paid') {
    if (qt.kind !== 'invoice' || ['paid', 'void'].includes(qt.status)) return go('This invoice can’t be marked as paid.', true);
    const amount = Math.max(0, +b.paid_amount || QQ.amountDue(qt));
    const cur = await store.updateQuote(qt.id, { status: 'paid', paid_at: new Date().toISOString(), paid_amount: amount, paid_by: user.email });
    if (lead.status !== 'WON') await store.updateStatus(lead.id, 'WON', user.name);
    const t = QQ.totals(qt), later = t.part && t.part.n > 1, nx = QQ.nextPart(t);
    const then = !later ? 'The project starts.' : nx ? `Still to come: ${QQ.money(nx.amount, qt.currency)} ${nx.when}.` : 'Paid in full.';
    await store.addNote(lead.id, `🎉 Payment received for ${qt.number}${t.part ? ` (${t.part.n} of ${t.parts.length})` : ''}: ${QQ.money(amount, qt.currency)}. ${then}`, user.name, 'status_change');
    if (lead.email) M.sendAsPerson(user, { to: lead.email, ...M.receiptEmail({ q: cur, lead, link, sender: user }) }).then(r => r.sent && store.addNote(lead.id, `🧾 Receipt emailed to ${lead.email}`, user.name, 'email')).catch(() => {});
    await notify(T.active().map(u => u.email).filter(e => e !== user.email), { kind: 'lead_new', link: '/admin/leads/' + lead.id, title: `🎉 Paid: ${lead.name}`, body: `${qt.number} · ${QQ.money(amount, qt.currency)} received${t.part ? `, payment ${t.part.n} of ${t.parts.length}` : ''}. ${then}` });
    return go(`Marked as paid. ${lead.email ? 'A receipt is on its way to ' + firstName(lead.name) + '. ' : ''}The lead is now Won.`);
  }
  return go('Unknown action.', true);
}

// ---------- call alerts on the team's phones ----------
const RINGERS = new Map(); // call id -> { timer, stopAt, rung: Set(emails) }
const RING_EVERY_MS = 6000;
function ringPhones(c, back = '') {
  const PUSH = require('./lib/push');
  if (!PUSH.configured() || RINGERS.has(c.id)) return;
  const r = { rung: new Set(), n: 0 };
  RINGERS.set(c.id, r);
  const tick = async () => {
    if (!CALLS.isRinging(c.id)) return stopRinging(c.id);
    r.n++;
    const busy = new Set(CALLS.busy());
    const to = T.active().map(u => u.email).filter(e => !busy.has(e));
    const payload = { title: `📞 ${c.name || 'Website caller'} is calling`, body: `${CALL_TOPIC[c.topic] || 'Website call'}${back} · Tap Answer to pick up`, url: `/admin/phone?call=${c.id}`, tag: 'call-' + c.id, urgent: true, ttl: 30, call: { id: c.id, name: c.name || '', topic: c.topic || '', ring: r.n } };
    await Promise.all(to.map(e => { r.rung.add(e); return PUSH.sendTo(store, e, payload).catch(() => {}); }));
  };
  tick();
  r.timer = setInterval(tick, RING_EVERY_MS);
  r.stop = setTimeout(() => stopRinging(c.id), 60e3);
}
function stopRinging(id) { const r = RINGERS.get(id); if (!r) return null; clearInterval(r.timer); clearTimeout(r.stop); RINGERS.delete(id); return r; }
// Replace the ringing alert on everyone's phone (same tag), quietly.
function pushCallUpdate(c, { title, body }) {
  const PUSH = require('./lib/push'); if (!PUSH.configured() || !storeReady) return;
  for (const u of T.active()) PUSH.sendTo(store, u.email, { title, body, url: '/admin/phone', tag: 'call-' + c.id, silent: true, ttl: 120, endCall: c.id }).catch(() => {});
}

// A voice message: keep the recording, write down what they said, pull out their contact details,
// file it on their lead (or a new one) and alert the whole team.
const spokenContact = text => {
  const t = String(text || '');
  const em = t.replace(/\s+at\s+/gi, '@').replace(/\s+dot\s+/gi, '.').replace(/\s*@\s*/g, '@').match(/[^\s@,;:]+@[^\s@,;:]+\.[a-z]{2,}/i);
  // Numbers said as words ("zero five five…") are written as digits by speech recognition.
  const ph = t.replace(/\b(oh)\b/gi, '0').match(/(\+?\d[\d\s().-]{6,}\d)/);
  return { email: em ? em[0].toLowerCase().replace(/[.]+$/, '') : '', phone: ph && ph[1].replace(/\D/g, '').length >= 7 ? ph[1].replace(/\s+/g, ' ').trim() : '' };
};
async function saveVoicemail(c, logRow, back) {
  const vm = c.vm || {};
  const hasAudio = !!(vm.audio && vm.audio.length > 44 + 16000); // at least half a second
  let transcript = String(vm.text || '').trim(), src = transcript ? (vm.typed ? 'typed' : 'browser') : '';
  const STT = require('./lib/transcribe');
  if (hasAudio && STT.configured()) { const t = await STT.transcribe(vm.audio, 'audio/wav'); if (t) { transcript = t; src = 'exact'; } }
  if (!hasAudio && !transcript) {
    if (!(back && (back.phone || back.email))) { console.log(`[calls] ${c.id} dropped: hung up at the greeting, no way to reach them`); await store.removeNotifications('/admin/phone?call=' + c.id).catch(() => {}); return; }
    await store.addCall({ ...logRow, outcome: 'missed', note: 'Hung up at the voice message greeting' });
    await notify(T.active().map(u => u.email), { kind: 'call', tag: 'call-' + c.id, link: '/admin/phone?f=missed', title: `Missed call${c.name ? ' from ' + c.name : ''}`, body: 'They hung up without leaving a message.' });
    return;
  }
  const got = spokenContact(transcript + ' ' + (vm.contact || ''));
  const phone = got.phone || (back && back.phone) || '', email = got.email || (back && back.email) || '';
  if (!phone && !email) { console.log(`[voicemail] ${c.id} dropped: no phone or email to reach the caller`); await store.removeNotifications('/admin/phone?call=' + c.id).catch(() => {}); return; }
  const seconds = hasAudio ? vm.seconds || 0 : 0;
  const mmss = s => `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
  let summary = '';
  const AI = require('./lib/assistant');
  if (transcript && AI.configured()) summary = await AI.summarizeCall(`Voice message left by ${c.name || 'a caller'} about ${CALL_TOPIC[c.topic] || 'something'}:\n${transcript}`).catch(() => '');
  const topicLabel = CALL_TOPIC[c.topic] || 'Website call';
  const details = [`Voice message${seconds ? ' · ' + mmss(seconds) : ''}${vm.typed ? ' (typed, no microphone)' : ''}`, 'About: ' + topicLabel, summary && 'In short: ' + summary, transcript ? 'What they said: “' + transcript + '”' : 'No transcript: play the recording in Phone → Voice messages.', (phone || email) && 'Contact: ' + [phone, email].filter(Boolean).join(', ')].filter(Boolean).join('\n\n');
  let lead = null;
  if (back && back.leadId) { const d = await store.getLead(back.leadId); if (d && d.lead.status !== 'LOST') lead = d.lead; }
  if (lead) await store.addNote(lead.id, `Left a voice message.\n${details}`.slice(0, 5000), 'Phone', 'call');
  else {
    lead = await store.createLead({ type: 'CALL', name: c.name || 'Website caller', email, phone, consent: true, description: [details, c.page && 'Called from: ' + c.page].filter(Boolean).join('\n\n').slice(0, 5000), ...(c.attr || {}), landing_page: (c.attr && c.attr.landing_page) || c.page || '', user_agent: c.ua, ip_hash: sec.ipHash(c.ip), assigned_to: (back && back.owner) || T.routeFor('CALL') || undefined });
    await shareLead(lead).catch(() => {});
    await store.addNote(lead.id, `Left a voice message${seconds ? ' (' + mmss(seconds) + ')' : ''}`, 'Phone', 'call');
  }
  const saved = await store.addVoicemail({ call_id: c.id, lead_id: lead.id, name: c.name || '', phone, email, topic: c.topic || '', duration_s: seconds, audio: hasAudio ? vm.audio : null, transcript, transcript_src: src, summary });
  await store.addCall({ ...logRow, outcome: 'voicemail', phone, email, talk_s: seconds, lead_id: lead.id, vm_id: saved.id, agent_email: c.mediaFail && c.mediaFail.agent ? c.mediaFail.agent.email : '', note: (c.mediaFail ? 'Answered, but the audio couldn’t connect on the caller’s network. ' : '') + (summary || transcript.slice(0, 200)) });
  const link = `/admin/phone?f=voicemail&vm=${saved.id}`;
  await notify(T.active().map(u => u.email), { kind: 'call', tag: 'call-' + c.id, link, title: `🎙️ Voice message from ${c.name || 'a website caller'}`, body: (transcript ? '“' + transcript.slice(0, 120) + (transcript.length > 120 ? '…' : '') + '”' : 'Tap to listen.') + (phone ? ' · ' + phone : '') });
  // Email the team, with the recording attached (kept under typical mailbox limits).
  const M = require('./lib/mail');
  const e = M.voicemailEmail({ vm: { ...saved, topicLabel, has_audio: hasAudio }, lead, listenUrl: S.company.siteUrl + link });
  const to = [...new Set(T.active().map(u => T.inbox(u)).filter(Boolean))];
  if (to.length) M.send({ to: to.join(', '), ...e, replyTo: email || undefined, attachments: hasAudio && vm.audio.length < 8 * 1024 * 1024 ? [{ filename: `voice-message-${String(c.name || 'caller').replace(/[^a-z0-9]+/gi, '-').toLowerCase()}.wav`, content: vm.audio, contentType: 'audio/wav' }] : [] }).then(r => { if (!r.sent) console.warn('[voicemail] email not sent'); }).catch(() => {});
  console.log(`[voicemail] saved ${saved.id} · ${seconds}s · transcript ${src || 'none'} · lead ${lead.ref || lead.id}`);
}

// Start serving straight away; the database connects in the background and keeps
// retrying, so a database blip at deploy time can't take the whole site offline.
let storeReady = false;
function initStore(attempt = 1) {
  store.init().then(async () => { await T.init(store); await SG.init(store); storeReady = true; require('./lib/guide').draft(); require('./lib/guide').report(); console.log(`[store] ready (${store.kind})${attempt > 1 ? ' after ' + attempt + ' attempts' : ''}`); startOverdueChecks(); MAILS.start(store, notify); CARE.start(store, { tell: notify, people: () => MAILS.people().map(p => p.email), share: shareLead, send: (l, kind) => leadEmails(l, { ...leadMailTo(l), only: kind }).then(r => (r[0] && r[0].value) || { sent: false }),
      waitingEmail: list => { const M = require('./lib/mail'), to = MAILS.people().map(T.inbox).filter(Boolean); return to.length ? M.send({ to: to.join(','), ...M.waitingEmail(list) }) : null; } }); JOBS.start(store, { tell: notify }); ST.start(store, { tell: notify, people: () => MAILS.people().map(p => p.email) }); DRIVE.start(store, () => notify(MAILS.people().map(p => p.email), { kind: 'app', link: '/admin/apps', tag: 'drive', urgent: true, title: 'A driver application didn’t get through', body: 'The hiring company’s portal didn’t answer. The driver was asked to try again in a minute.' })); APPS.start(store, { tell: notify, people: MAILS.people, mail: (to, m) => require('./lib/mail').appsEmail(to.map(T.inbox).filter(Boolean), m) }); setTimeout(() => sendStartupInvites().catch(e => console.error('[invite]', e.message)), 5000); })
    .catch(err => { console.error(`[store] not ready (attempt ${attempt}): ${err.message}`); setTimeout(() => initStore(attempt + 1), Math.min(30000, 2000 * attempt)); });
}
initStore();

const firstName = n => String(n || '').trim().split(/\s+/)[0];

// ---------- store bookings ----------
const bookingTools = { store, ready: () => storeReady, send, html: sendHtml, redirect, body: readBody, raw: readRaw, same: sameOrigin, ip: clientIp, user: currentUser, from: r => from(r), notify: (to, n) => notify(to, n), gone: (req, res) => sendHtml(req, res, P.notFound(), 404) };
const bookingDeps = () => ({ tell: notify, ready: () => storeReady,
  // Every client email goes from info@ and is never tried a second way when its ending is unsure.
  send: (m, name) => { const pool = require('./lib/smtp-pool'); if (!pool.configured()) return { sent: false, errors: ['email isn’t set up'] }; return pool.sendWithFallback(m, S.company.name, name, { once: true }); },
  // The owner also gets an email when a client joined SnapStudio, so the 15 can be added.
  owner: (j, email) => { const M = require('./lib/mail'), o = T.owner(); return o && M.send({ to: T.inbox(o), subject: `Add 15 pictures for ${j.data.shop}`, text: `${j.data.owner} joined SnapStudio with ${email} and starts at 0.\n\nAdd 15 to that address, then tap “They’re in”: ${S.company.siteUrl}${BOOK.page(j)}`, htmlBody: M.layout({ signoff: false, eyebrow: 'The 15 pictures', title: `Add 15 pictures for ${j.data.shop}`, preheader: 'They start at 0 until you add them.', body: `<p style="font:400 16px/1.6 Arial,sans-serif;color:#23262F">${require('./lib/html').esc(j.data.owner)} joined SnapStudio with <b>${require('./lib/html').esc(email)}</b> and starts at 0.</p><p style="font:400 16px/1.6 Arial,sans-serif;color:#23262F">Add 15 to that address, then tap “They’re in” on <a href="${S.company.siteUrl}${BOOK.page(j)}">the booking</a>.</p>`, footerNote: 'Internal message from the Maple Journey portal.' }) }); } });

BOOK.run(store, bookingDeps()); // waits by itself until the storage is ready

// In-app notifications (the bell in the portal). One per person, never throws.
// ---------- a director's own signature ----------
const SG = require('./lib/signing');
async function signaturePost({ req, res, user }) {
  const out = (code, o) => send(req, res, code, JSON.stringify(o), 'application/json; charset=utf-8', { 'Cache-Control': 'no-store' });
  if (!storeReady) return out(503, { error: 'The portal is catching up. Please try again in a minute.' });
  if (!SG.canSign(user)) return out(403, { error: 'Only directors save a signature here.' });
  if (user.by_link) return out(403, { error: 'Please open this page again and type your password first.' });
  let b; try { b = JSON.parse(await readRaw(req, 256 * 1024)); } catch { return out(400, { error: 'That didn’t come through. Please try again.' }); }
  if (b && b.do === 'remove') { const done = await SG.remove(user, from(req)); if (done) await signatureNews(user, 'removed'); return out(200, { ok: true }); }
  if (!b || b.do !== 'save') return out(400, { error: 'Nothing to save.' });
  const r = await SG.save(user, b.signature, b.password, from(req));
  if (!r.ok) return out(r.code || 422, { error: r.error, field: r.field || '' });
  await signatureNews(user, r.had ? 'changed' : 'saved');
  return out(200, { ok: true });
}
const from = req => ({ ip: clientIp(req), ua: req.headers['user-agent'] || '' });
// The person always hears about their own signature, by alert and by email, so a stranger can't do it quietly.
async function signatureNews(person, what, by = '') {
  const M = require('./lib/mail'), f = firstName(person.name);
  const mine = { saved: 'Your signature is saved', changed: 'Your signature was changed', removed: 'Your signature was removed', cleared: 'Your signature was removed', password: 'Someone set your portal password', moved: 'Your portal emails now go somewhere else' }[what];
  const who = by ? by + ' set your password' : 'Your password was set from an emailed link';
  await notify([person.email], { kind: 'signature', tag: 'signature-' + what, link: '/admin/signature', title: mine, body: what === 'cleared' ? `${who}, so please add your signature again.` : what === 'password' ? `${who}. Not expected? Tell the other directors.` : what === 'moved' ? `${by} changed the address. Not expected? Tell the other directors.` : 'Not you? Change your password now and tell the other directors.' });
  if (what === 'saved') await notify(SG.signers().map(u => u.email).filter(e => e !== person.email), { kind: 'signature', tag: 'ready-' + person.id, link: '/admin/signature', title: `${f} is ready to sign`, body: 'Their signature is saved in the portal.' });
  M.send({ to: T.inbox(person), ...M.signatureEmail(person, what, by) }).catch(() => {});
}

async function notify(emails, n) {
  try {
    if (!storeReady) return;
    const { tag: _tag, urgent: _urgent, ...row } = n;
    const to = [...new Set([].concat(emails).filter(Boolean).map(e => String(e).toLowerCase()))].filter(e => { const u = T.byEmail(e); return u && u.active; });
    if (to.length) await store.addNotifications(to.map(user_email => ({ user_email, ...row })));
    // …and to their phones, even when the portal is closed.
    const PUSH = require('./lib/push');
    if (to.length && PUSH.configured()) for (const e of to) {
      const unread = await store.unreadCount(e).catch(() => undefined);
      PUSH.sendTo(store, e, { title: n.title, body: n.body, url: n.link || '/admin/notifications', tag: n.tag || (n.link || n.kind).replace(/\W+/g, '-'), urgent: n.urgent || n.kind === 'overdue' || n.kind === 'email_failed' || n.kind === 'lead_new' || n.kind === 'call', soon: n.kind === 'mail', unread }).catch(err => console.warn('[push]', err.message));
    }
  } catch (e) { console.error('[notify]', e.message); }
}
// Every website request goes to every director: they all see it and all get the alert and the email.
async function shareLead(l) {
  const to = l.assigned_to || T.routeFor(l.type), others = MAILS.people().map(p => p.email).filter(e => e !== to);
  await store.setLeadFields(l.id, { ...(to && to !== l.assigned_to ? { assigned_to: to } : {}), watchers: [...new Set([...(l.watchers || []), ...others])] });
}
const MAIL_KINDS = ['Team alert', 'Confirmation to visitor'];
function leadMailTo(l) {
  const assignee = T.byEmail(l.assigned_to), main = assignee ? T.inbox(assignee) : '';
  return { assignee, to: main ? [main] : [], cc: [...new Set(MAILS.people().map(T.inbox).filter(e => e && e !== main))] };
}
const ownerAnd = (...emails) => [(T.owner() || {}).email, ...emails];

// One-time set-password link by email.
async function sendInvite(person, to, opts = {}) {
  const M = require('./lib/mail');
  const link = `${S.company.siteUrl}/admin/welcome?t=${encodeURIComponent(T.inviteToken(person))}`;
  const e = M.inviteEmail(person, link, opts);
  const r = await M.send({ to, ...e });
  console.log(`[invite] ${person.email} → ${to}: ${r.sent ? 'sent' : 'NOT sent'}`);
  await notify(ownerAnd().filter(e => e !== person.email), { kind: r.sent ? 'invite' : 'email_failed', link: '/admin/team/' + person.id, title: r.sent ? `Set-password link sent to ${person.name}` : `Set-password email to ${person.name} failed`, body: `Sent to ${to}. It works once and expires in 3 days.` });
  return r;
}
// INVITE_SEND="login→personal@email;…": send each person their link once (remembered in settings).
async function sendStartupInvites() {
  const sent = { ...(T.settings().invites_sent || {}) }; let changed = false;
  for (const pair of T.invitePairs()) {
    const [login, to] = pair.split(/\s*(?:->|→|>)\s*/).map(x => String(x || '').trim().toLowerCase());
    const person = T.byEmail(login);
    if (!person || !to || sent[login + '>' + to]) continue;
    const r = await sendInvite(person, to, { reset: !person.must_change && person.role !== 'owner' });
    if (r.sent) { sent[login + '>' + to] = new Date().toISOString(); changed = true; }
  }
  if (changed) { await store.setSetting('invites_sent', sent); await T.refresh(); }
}

// Every 15 minutes: leads with no reply after one business day are flagged to the owner, once.
let overdueTimer = null;
function startOverdueChecks() {
  if (overdueTimer) return;
  const run = async () => {
    try {
      const M = require('./lib/mail');
      for (const l of (await store.overdueCandidates(24)).filter(T.isOverdue)) {
        const o = T.owner(); const a = T.byEmail(l.assigned_to);
        await store.setLeadFields(l.id, { overdue_notified_at: new Date().toISOString() });
        await store.addNote(l.id, `Flagged overdue: no reply after one business day.${o ? ' The directors were emailed.' : ''}`, 'Website', 'overdue');
        const to = [...new Set([o, a, ...MAILS.people()].filter(Boolean).map(T.inbox).filter(Boolean))]; if (to.length) await M.send({ to: to.join(','), ...M.overdueEmail(l, a) });
        await notify([o && o.email, a && a.email, ...MAILS.people().map(p => p.email)], { kind: 'overdue', link: `/admin/leads/${l.id}`, title: `Overdue: ${l.name} is waiting for a reply`, body: `${l.ref ? l.ref + ' · ' : ''}No reply after one business day${a ? '. Assigned to ' + a.name.split(' ')[0] : ''}.` });
      }
    } catch (e) { console.error('[overdue]', e.message); }
  };
  overdueTimer = setInterval(run, 15 * 60e3); overdueTimer.unref(); setTimeout(run, 30e3).unref();
  setInterval(() => store.pruneVisits && store.pruneVisits().catch(() => {}), 24 * 3600e3).unref();
}
// One stray promise error must never take the whole site down for everyone.
process.on('unhandledRejection', e => console.error('[unhandled]', e && e.stack || e));
// Deploys: stop taking new connections, let requests in flight finish, then exit.
let stopping = false;
for (const sig of ['SIGTERM', 'SIGINT']) process.on(sig, () => {
  if (stopping) return; stopping = true;
  console.log(`[server] ${sig}: finishing requests and shutting down`);
  MAILS.stop();
  server.close(() => process.exit(0));
  setTimeout(() => process.exit(0), 10e3).unref();
});
// Connection limits for heavy traffic: slow or idle connections can't pile up and starve others.
server.keepAliveTimeout = 65e3;       // longer than the edge proxy's idle timeout
server.headersTimeout = 66e3;
server.requestTimeout = 120e3;        // voice-message uploads on slow mobile networks
server.maxHeadersCount = 100;
{
  server.listen(PORT, () => {
    setTimeout(pingIndexNow, 20000);
    console.log(`Maple Journey site on :${PORT} (store: ${store.kind}${PROD ? ', production' : ''})`);
    const pool = require('./lib/smtp-pool');
    pool.verifyAll().then(async () => {
      // Optional: MAIL_TEST_TO=someone@example.com sends one test email when the email settings have changed, not at every release.
      const to = (process.env.MAIL_TEST_TO || '').trim();
      if (!to || !pool.configured()) return;
      for (let i = 0; !storeReady && i < 60; i++) await new Promise(r => setTimeout(r, 1000).unref());
      if (storeReady) await require('./lib/mail-check').check({ store, pool, to });
    }).catch(e => console.warn('[mail:verify] error', e.message));
  });
}

module.exports = { validateLead };

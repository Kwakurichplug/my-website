'use strict';
const { asset } = require('../lib/assets');
const { html, raw } = require('../lib/html');
const { STATUSES } = require('../lib/store');
const { company } = require('../content/site');
const T = require('../lib/team');

const label = s => String(s || '').replace(/_/g, ' ').toLowerCase().replace(/^./, c => c.toUpperCase());
const fmt = iso => { try { return new Date(iso).toLocaleString('en-GB', { dateStyle: 'medium', timeStyle: 'short', timeZone: 'Africa/Accra' }); } catch { return iso; } };
const ago = iso => { const m = Math.round((Date.now() - Date.parse(iso)) / 60e3); if (!(m >= 0)) return ''; if (m < 60) return m + ' min ago'; const h = Math.round(m / 60); if (h < 48) return h + ' h ago'; return Math.round(h / 24) + ' days ago'; };
const firstName = n => String(n || '').trim().split(/\s+/)[0];
const nameOf = email => { const u = T.byEmail(email); return u ? u.name : (email || 'Unassigned'); };
const flashBox = f => f ? html`<p class="notice" role="status" style="margin-bottom:20px">${f}</p>` : '';
const errBox = e => e ? html`<p class="notice bad" role="alert" style="margin-bottom:20px">${e}</p>` : '';

const LEAF = require('fs').readFileSync(require('path').join(__dirname, '..', 'public', 'img', 'leaf.svg'), 'utf8').replace(/<\?xml[^>]*>/, '').replace('role="img"', 'aria-hidden="true" focusable="false"').replace(/ aria-label="[^"]*"/, '');
const leaf = (cls = '') => raw(LEAF.replace('<svg ', `<svg class="${cls}" `));
const HEAD = (title) => html`<meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">
<title>${title} · Maple Journey Portal</title><meta name="robots" content="noindex, nofollow">
<meta name="theme-color" content="#1D1F26"><link rel="manifest" href="/admin/manifest.webmanifest">
<script>try{localStorage.setItem('mj-team','1')}catch(e){}</script><script>addEventListener('beforeinstallprompt',function(e){e.preventDefault();window.__mjInstall=e;try{document.dispatchEvent(new Event('mjinstall'))}catch(x){}})</script><meta name="apple-mobile-web-app-capable" content="yes"><meta name="mobile-web-app-capable" content="yes"><meta name="apple-mobile-web-app-status-bar-style" content="black-translucent"><meta name="apple-mobile-web-app-title" content="MJ Portal">
<link rel="icon" href="/favicon.ico"><link rel="apple-touch-icon" href="/apple-touch-icon.png">
<link rel="preload" href="/fonts/montserrat-latin-800-normal.woff2" as="font" type="font/woff2" crossorigin><link rel="preload" href="/fonts/inter-latin-400-normal.woff2" as="font" type="font/woff2" crossorigin><link rel="preload" href="/fonts/inter-latin-600-normal.woff2" as="font" type="font/woff2" crossorigin>
<meta name="mj-vapid" content="${process.env.VAPID_PUBLIC_KEY || ''}">
<link rel="stylesheet" href="${asset('css/site.css')}">`;

// Splash after sign-in: leaf, a greeting for the time of day, and the tricolour bar. Skippable.
function splash(user) {
  return html`<div class="mj-splash" id="mj-splash" role="status" aria-label="Welcome">
<div class="mj-splash-in">${leaf('mj-splash-leaf')}<p class="mj-splash-hi"><span id="mj-greet">Welcome</span>, ${firstName(user.name)}</p><p class="mj-splash-sub">Maple Journey Portal</p><div class="mj-splash-bar"><i></i><i></i><i></i></div></div></div>
<script>(function(){var s=document.getElementById('mj-splash'),h=new Date().getHours();document.getElementById('mj-greet').textContent=h<5?'Good evening':h<12?'Good morning':h<17?'Good afternoon':'Good evening';
try{history.replaceState(null,'',location.pathname+location.search.replace(/([?&])hello=1(&|$)/,'$1').replace(/[?&]$/,'')+location.hash)}catch(e){}
var rm=matchMedia('(prefers-reduced-motion: reduce)').matches,done=false;function out(){if(done)return;done=true;s.classList.add('out');setTimeout(function(){s.remove()},500)}
setTimeout(out,rm?400:1000);s.addEventListener('click',out);addEventListener('keydown',function(e){if(e.key==='Escape')out()});})();</script>`;
}

// The Elvynix library's Books page belongs to the main owner's sign-in alone.
const books = u => T.isMain(u) && require('../lib/library').configured();
// The shared info@ mailbox: for everyone the owner lets in (lib/mails.js).
const mails = u => !!u && require('../lib/mails').canOpen(u);

function shell({ title, body, user, active = '', hello = false, page = '' }) {
  const own = T.isOwner(user);
  const link = (href, text, key) => html`<a href="${href}" class="${active === key ? 'on' : ''}" ${active === key ? raw('aria-current="page"') : ''}>${text}</a>`;
  return html`<!doctype html><html lang="en"><head>${HEAD(title)}</head>
<body class="admin" data-page="${page || active}">${user && (hello || user.hello) ? splash(user) : ''}
<div class="adm-bar"><div class="wrap"><a class="brand" href="/admin" style="color:#fff;gap:14px"><img src="/img/logo-white.svg" alt="${company.name}" width="140" height="38"><span class="adm-tag">Portal</span></a>
${user ? html`<form method="post" action="/admin/logout" class="adm-user"><span><b>${user.name}</b>${user.title ? html`<small>${user.title}</small>` : ''}</span><button class="btn btn-ghost-white" style="min-height:38px">Sign out</button></form>` : ''}</div>
${user ? html`<nav class="adm-nav" aria-label="Portal"><div class="wrap">${link('/admin', 'My queue', 'mine')}${own ? html`${link('/admin?view=all', 'All leads', 'all')}${link('/admin/visitors', 'Visitors', 'visitors')}${link('/admin/team', 'Team & routing', 'team')}` : ''}${mails(user) ? link('/admin/mails', html`Maple Journey Mails${user.mails && user.mails.unread + user.mails.web ? html` <span class="adm-count">${user.mails.unread + user.mails.web > 99 ? '99+' : String(user.mails.unread + user.mails.web)}</span>` : ''}`, 'mails') : ''}${books(user) ? link('/admin/books', 'Books', 'books') : ''}${link('/admin/phone', 'Phone', 'phone')}${link('/admin/quotes', 'Proposals & invoices', 'quotes')}${link('/admin/assistant', 'Assistant', 'assistant')}${raw(String(link('/admin/library', 'Library', 'library')).replace('<a ', '<a data-tour="library" '))}${link('/admin/settings', 'My settings', 'settings')}<a href="/admin/notifications" data-tour="alerts" class="adm-bell ${active === 'notes' ? 'on' : ''}" aria-label="Notifications${user.unread ? ', ' + user.unread + ' unread' : ''}"><svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M6 8a6 6 0 0 1 12 0c0 7 3 9 3 9H3s3-2 3-9"/><path d="M10.3 21a1.94 1.94 0 0 0 3.4 0"/></svg><span class="adm-count" id="adm-count" ${user.unread ? '' : raw('hidden')}>${user.unread > 99 ? '99+' : String(user.unread || 0)}</span></a></div></nav>
<script>(function(){var c=document.getElementById('adm-count'),base=document.title,seen;try{seen=JSON.parse(localStorage.getItem('mj-seen')||'[]')}catch(e){seen=[]}
function show(n){c.textContent=n>99?'99+':n;c.hidden=!n;document.title=(n?'('+n+') ':'')+base;}show(${raw(String(+user.unread || 0))});
var since=Date.now()-5000;function tick(){fetch('/admin/notifications.json',{credentials:'same-origin'}).then(function(r){return r.ok?r.json():null}).then(function(d){if(!d)return;show(d.unread);
if(window.Notification&&Notification.permission==='granted'&&!(function(){try{return localStorage.getItem('mj-push-on')}catch(e){}})()){d.latest.forEach(function(n){if(seen.indexOf(n.id)>-1)return;seen.push(n.id);if(Date.parse(n.created_at)<since)return;var x=new Notification(n.title,{body:n.body,tag:n.id,icon:'/favicon-96.png'});x.onclick=function(){window.focus();location.href='/admin/n/'+n.id;};});seen=seen.slice(-200);try{localStorage.setItem('mj-seen',JSON.stringify(seen))}catch(e){}}}).catch(function(){});}
if(window.Notification&&Notification.permission==='granted'){fetch('/admin/notifications.json').then(function(r){return r.json()}).then(function(d){d.latest.forEach(function(n){if(seen.indexOf(n.id)<0)seen.push(n.id)});}).catch(function(){});}
setInterval(tick,30000);document.addEventListener('visibilitychange',function(){if(!document.hidden)tick();});})();</script>` : ''}</div>
<main id="main" class="wrap" style="padding-top:28px;padding-bottom:64px">${user && page !== 'setup' ? html`<a class="su-banner" id="su-banner" href="/admin/setup" hidden><span class="su-banner-ic" aria-hidden="true">📲</span><span><b>Get calls on your phone</b><small>It rings like a normal call, even when the portal is closed</small></span><span class="su-banner-go">Set up</span></a>` : ''}${body}</main>
${user ? html`<meta name="mj-rt" content="${require('../lib/security').sign({ rt: user.email, v: T.pwv(user), exp: Date.now() + 12 * 3600e3 })}">` : ''}
${user ? html`<script src="/js/portal-push.js" defer></script><script src="/js/portal-tour.js" defer></script><script src="${asset('js/call-quality.js')}" defer></script><script src="${asset('js/portal-phone.js')}" defer></script>` : ''}
${user ? html`<nav class="tabbar" aria-label="Portal shortcuts">
<a href="/admin" class="${active === 'mine' || active === 'all' ? 'on' : ''}"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 6h16M4 12h16M4 18h10"/></svg><span>Queue</span></a>
<a href="/admin/phone" class="${active === 'phone' ? 'on' : ''}"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6.6 10.8a15.1 15.1 0 0 0 6.6 6.6l2.2-2.2a1 1 0 0 1 1-.25 11.4 11.4 0 0 0 3.6.57 1 1 0 0 1 1 1V20a1 1 0 0 1-1 1A17 17 0 0 1 3 4a1 1 0 0 1 1-1h3.5a1 1 0 0 1 1 1c0 1.25.2 2.45.57 3.57a1 1 0 0 1-.25 1z"/></svg><span>Phone</span></a>
${mails(user) ? html`<a href="/admin/mails" class="${active === 'mails' ? 'on' : ''}"><svg viewBox="0 0 24 24" aria-hidden="true"><rect x="3" y="5" width="18" height="14" rx="2.5"/><path d="M3.8 7.2l8.2 6 8.2-6"/></svg><span>Mails</span>${user.mails && user.mails.unread + user.mails.web ? html`<b class="tb-dot">${user.mails.unread + user.mails.web > 9 ? '9+' : String(user.mails.unread + user.mails.web)}</b>` : ''}</a>` : ''}
<a href="/admin/quotes" class="${active === 'quotes' ? 'on' : ''}"><svg viewBox="0 0 24 24" aria-hidden="true"><rect x="3" y="6" width="18" height="13" rx="2"/><path d="M3 10h18M7 15h3"/></svg><span>Money</span></a>
<a href="/admin/notifications" data-tour="alerts" class="${active === 'notes' ? 'on' : ''}"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 8a6 6 0 0 1 12 0c0 7 3 9 3 9H3s3-2 3-9"/><path d="M10.3 21a1.94 1.94 0 0 0 3.4 0"/></svg><span>Alerts</span>${user.unread ? html`<b class="tb-dot">${user.unread > 9 ? '9+' : String(user.unread)}</b>` : ''}</a>
<a href="/admin/more" class="${['more', 'assistant', 'library', 'settings', 'team', 'visitors', 'books'].includes(active) ? 'on' : ''}"><svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="5" cy="12" r="1.6"/><circle cx="12" cy="12" r="1.6"/><circle cx="19" cy="12" r="1.6"/></svg><span>More</span></a></nav>` : ''}
</body></html>`;
}

// Full-screen layout for signing in and setting a password: brand panel + form.
function authShell({ title, body }) {
  return html`<!doctype html><html lang="en"><head>${HEAD(title)}</head>
<body class="admin auth"><main class="auth-wrap" id="main">
<section class="auth-brand" aria-hidden="true"><div class="auth-brand-in">${leaf('auth-leaf')}
<p class="auth-kicker">Maple Journey Technologies</p><h2 class="auth-big">Every enquiry.<br>One place.</h2><p class="auth-tag">We build anything digital. <span>For anyone, anywhere.</span></p>
<div class="auth-tri"><i></i><i></i><i></i></div></div></section>
<section class="auth-form"><div class="auth-card"><a href="/" class="auth-logo"><img src="/img/logo.svg" alt="Maple Journey Technologies" width="168" height="46"></a>${body}</div>
<p class="auth-foot">Team portal · <a href="/">maplejourney.tech</a></p></section></main>
<script>document.querySelectorAll('[data-reveal]').forEach(function(b){var i=document.getElementById(b.dataset.reveal);b.addEventListener('click',function(){var show=i.type==='password';i.type=show?'text':'password';b.textContent=show?'Hide':'Show';b.setAttribute('aria-pressed',show);i.focus();});});</script>
</body></html>`;
}
const pwField = (id, name, label, auto, hint = '') => html`<div class="field"><label for="${id}">${label}</label><div class="pw-wrap"><input type="password" id="${id}" name="${name}" required ${name === 'password' && auto === 'current-password' ? '' : raw('minlength="10"')} autocomplete="${auto}"><button type="button" class="pw-toggle" data-reveal="${id}" aria-pressed="false" aria-label="Show password">Show</button></div>${hint ? html`<p class="hint">${hint}</p>` : ''}</div>`;

function login({ error, sent } = {}) {
  return authShell({ title: 'Sign in', body: html`<h1 class="auth-h1">Welcome back</h1><p class="auth-sub">Sign in to the Maple Journey portal.</p>
${error ? html`<p class="notice bad" role="alert">${error}</p>` : ''}${sent ? html`<p class="notice" role="status">Check your email. If that address has a portal account, a sign-in link is on its way (it expires in 15 minutes).</p>` : ''}
<form class="form" method="post" action="/admin/login">
<div class="field"><label for="email">Email</label><input type="email" id="email" name="email" required autocomplete="username" inputmode="email" placeholder="you@maplejourney.tech"></div>
${pwField('password', 'password', 'Password', 'current-password')}
<button class="btn btn-primary btn-lg auth-btn" type="submit">Sign in</button></form>
<div class="auth-or"><span>or</span></div>
<form method="post" action="/admin/login-link" class="auth-link"><input type="hidden" name="email" id="link-email"><button class="btn btn-outline btn-lg auth-btn" type="submit" id="link-btn">Email me a sign-in link</button></form>
<p class="auth-help">No password needed: enter your email above and tap the button. You’ll stay signed in for 30 days on this device.</p>
<script>document.getElementById('link-btn').addEventListener('click',function(e){var v=document.getElementById('email').value.trim();if(!v){e.preventDefault();var i=document.getElementById('email');i.focus();i.reportValidity&&i.reportValidity();return;}document.getElementById('link-email').value=v;});</script>` });
}

function mailBanner(user) {
  if (require('../lib/mail').sharedMode()) return '';
  const P = require('../lib/smtp-pool'); const st = P.status();
  if (!P.configured()) return html`<p class="notice bad" style="margin-bottom:20px">Email is not set up, so nobody is notified about new leads.</p>`;
  if (st && st.length && st.every(x => x[1] === 'fail')) return html`<p class="notice bad" style="margin-bottom:20px">Email is not working: every mailbox failed to log in (${st.map(x => x[0]).join(', ')}). New leads are saved here but nobody is emailed.</p>`;
  if (user.mailbox && P.mailboxStatus(user.mailbox) === 'missing') return html`<p class="notice" style="margin-bottom:20px">Your mailbox ${user.mailbox} isn’t connected yet, so your replies go out from ${(P.accounts()[0] || {}).user || 'the shared address'} under your name. Customers’ replies still come to you.</p>`;
  if (user.mailbox && P.mailboxStatus(user.mailbox) === 'fail') return html`<p class="notice bad" style="margin-bottom:20px">Your mailbox ${user.mailbox} can’t log in. Check its password in Railway (SMTP_PASS_${firstName(user.name).toUpperCase()}). Replies go out from the shared address until it’s fixed.</p>`;
  return '';
}

function leads({ rows, stats, view, status, q, who, user, storeKind, flash, spamN = 0 }) {
  const own = T.isOwner(user);
  const sCount = k => (stats.byStatus[k] || 0);
  const overdue = rows.filter(T.isOverdue).length;
  const people = T.active();
  const title = view === 'spam' ? 'Spam' : view === 'all' ? 'All leads' : 'My queue';
  return shell({ title, user, active: view === 'all' ? 'all' : 'mine', body: html`
<div class="sec-head" style="margin-bottom:20px"><div class="stack" style="gap:4px">${view === 'spam' ? html`<h1 class="adm-h1">Spam</h1><p class="muted" style="margin:0">Caught by the spam filter: fake “Google index” offers, SEO pitches and lookalike senders. Nobody was alerted and no reply was sent. Open one and tap <b>Not spam</b> if it’s real.</p>` : view === 'all' ? html`<h1 class="adm-h1">All leads</h1><p class="muted" style="margin:0">Every lead, from every form.</p>` : html`<p class="adm-date" id="adm-date"></p><h1 class="adm-h1" data-tour="greet"><span id="adm-greet">Welcome back</span>, ${firstName(user.name)}</h1><p class="muted" style="margin:0">${overdue ? html`<b class="txt-red">${overdue} overdue</b> · ` : ''}${sCount('NEW')} new · ${rows.length} in your queue</p>
<script>(function(){var d=new Date(),h=d.getHours();document.getElementById('adm-greet').textContent=h<5?'Good evening':h<12?'Good morning':h<17?'Good afternoon':'Good evening';document.getElementById('adm-date').textContent=d.toLocaleDateString(undefined,{weekday:'long',day:'numeric',month:'long'});})();</script>`}</div>
<div style="display:flex;gap:12px;flex-wrap:wrap">${own && view !== 'spam' ? html`<a class="btn btn-outline" href="/admin?view=spam">Spam${spamN ? html` <span class="spam-n">${spamN}</span>` : ''}</a>` : own && view === 'spam' ? html`<a class="btn btn-outline" href="/admin?view=all">← All leads</a>` : ''}${own ? html`<a class="btn btn-outline only-phone" href="${view === 'all' ? '/admin' : '/admin?view=all'}">${view === 'all' ? 'My queue' : 'All leads'}</a>` : ''}<form method="post" action="/admin/email-test"><button class="btn btn-outline" type="submit">Send test email</button></form>${own ? html`<a class="btn btn-outline" href="/admin/leads.csv">Export CSV</a>` : ''}</div></div>
${flashBox(flash)}<div class="push-nudge" id="push-nudge" hidden><span aria-hidden="true">🔔</span><p data-nudge-text></p><a class="btn btn-primary btn-sm" href="/admin/notifications">Turn on</a><button type="button" class="linkish" data-nudge-close aria-label="Dismiss">Not now</button></div>${mailBanner(user)}
${storeKind === 'file' ? html`<p class="notice bad" style="margin-bottom:20px">Development mode: data is saved to a local file.</p>` : ''}
<div class="stats" style="margin-bottom:24px">
<div class="stat ${overdue ? 'warn' : ''}"><span class="label">Overdue</span><b>${overdue}</b></div>
<div class="stat"><span class="label">New</span><b>${sCount('NEW')}</b></div>
<div class="stat"><span class="label">Last 7 days</span><b>${stats.week}</b></div>
<div class="stat"><span class="label">Proposal sent</span><b>${sCount('PROPOSAL_SENT')}</b></div>
<div class="stat"><span class="label">Won</span><b>${sCount('WON')}</b></div>
</div>
<nav class="chips" aria-label="Filter by status" data-tour="chips">${[['', 'All', stats.total], ...['NEW', 'CONTACTED', 'CALL_BOOKED', 'PROPOSAL_SENT', 'WON', 'LOST'].map(k => [k, label(k), sCount(k)])].map(([k, t, n]) => html`<a class="chip-f ${k === (status || '') ? 'on' : ''}" href="/admin?${view === 'all' ? 'view=all&' : ''}${k ? 'status=' + k : ''}${who && view === 'all' ? '&who=' + encodeURIComponent(who) : ''}">${t}<span>${n || 0}</span></a>`)}</nav>
<form method="get" action="/admin" class="btns" style="margin-bottom:20px;align-items:flex-end">
${view === 'all' ? html`<input type="hidden" name="view" value="all">` : ''}
<div class="field" style="flex:1 1 220px"><label for="q">Search</label><input type="text" id="q" name="q" value="${q || ''}" placeholder="Name, email, company, country or MJ-number"></div>
<div class="field" style="flex:0 1 190px"><label for="status">Status</label><select id="status" name="status"><option value="">All</option>${STATUSES.map(s => html`<option value="${s}" ${s === status ? raw('selected') : ''}>${label(s)}</option>`)}</select></div>
${view === 'all' ? html`<div class="field" style="flex:0 1 210px"><label for="who">Assigned to</label><select id="who" name="who"><option value="">Everyone</option>${people.map(u => html`<option value="${u.email}" ${u.email === who ? raw('selected') : ''}>${u.name}</option>`)}<option value="none" ${who === 'none' ? raw('selected') : ''}>Unassigned</option></select></div>` : ''}
<button class="btn btn-primary" type="submit">Filter</button></form>
<div class="table-wrap" data-tour="list"><table>
<thead><tr><th>Ref</th><th>Received</th><th>Name</th><th>Type</th><th>Country</th>${view === 'all' ? html`<th>Assigned to</th>` : ''}<th>Status</th></tr></thead>
<tbody>${rows.length ? rows.map(r => html`<tr class="${T.isOverdue(r) ? 'overdue' : ''}">
<td style="white-space:nowrap;font-weight:600">${r.ref || '—'}</td>
<td style="white-space:nowrap">${fmt(r.created_at)}<br><span class="muted" style="font-size:13px">${ago(r.created_at)}</span></td>
<td><a href="/admin/leads/${r.id}" style="font-weight:600">${r.name}</a>${r.company || r.agency_name ? html`<br><span class="muted" style="font-size:14px">${r.company || r.agency_name}</span>` : ''}</td>
<td>${T.TYPE_LABEL[r.type] || label(r.type)}</td><td>${r.country || '—'}</td>
${view === 'all' ? html`<td>${r.assigned_to ? firstName(nameOf(r.assigned_to)) : html`<span class="muted">Unassigned</span>`}</td>` : ''}
<td><span class="status ${r.status}">${label(r.status)}</span>${T.isOverdue(r) ? html` <span class="status OVERDUE">Overdue</span>` : ''}</td></tr>`) : html`<tr><td colspan="7" class="muted" style="padding:28px">${view === 'all' ? 'No leads match.' : 'Nothing assigned to you right now.'}</td></tr>`}</tbody>
</table></div>
<ul class="lead-cards" data-tour="list">${rows.length ? rows.map(r => html`<li class="${T.isOverdue(r) ? 'overdue' : ''}"><a href="/admin/leads/${r.id}">
<div class="lc-top"><b>${r.name}</b><span class="lc-ago">${ago(r.created_at)}</span></div>
${r.company || r.agency_name ? html`<div class="lc-co">${r.company || r.agency_name}</div>` : ''}
<div class="lc-meta"><span class="status ${r.status}">${label(r.status)}</span>${T.isOverdue(r) ? html`<span class="status OVERDUE">Overdue</span>` : ''}<span class="muted">${r.ref || ''} · ${T.TYPE_LABEL[r.type] || label(r.type)}${r.country ? ' · ' + r.country : ''}${view === 'all' && r.assigned_to ? ' · ' + firstName(nameOf(r.assigned_to)) : ''}</span></div></a></li>`) : html`<li class="lc-empty">${view === 'all' ? 'No leads match.' : 'Nothing assigned to you right now. New leads will appear here.'}</li>`}</ul>` });
}

// Reply templates. The sender's signature is added automatically.
function templates(L) {
  const f = firstName(L.name);
  const base = [
    ['Book a call', `Hi ${f},\n\nThanks for getting in touch with Maple Journey. I’d love to hear more about what you need. Are you free for a 20-minute call this week? Send me a couple of times that suit you, or reply with your WhatsApp number and I’ll message you there.\n\n`],
    ['Ask for details', `Hi ${f},\n\nThanks for the details so far. So we can give you an accurate proposal, could you tell us a little more about:\n\n- \n- \n\n`],
    ['Proposal ready', `Hi ${f},\n\nAs promised, here is our proposal: [link]\n\nIt sets out the scope, timeline and price. I’m happy to walk you through it on a call.\n\n`],
    ['Follow up', `Hi ${f},\n\nJust checking in on my last message. Is this still something you’d like to go ahead with? Happy to answer any questions.\n\n`],
    ['Not a fit', `Hi ${f},\n\nThank you for thinking of us. Having looked at your request, we don’t think we’re the right team for this one, and we’d rather tell you now than waste your time. We wish you every success with it.\n\n`]
  ];
  if (L.type === 'CAREERS') return [['Invite to call', `Hi ${f},\n\nThanks for applying to Maple Journey. We’d like to get to know you on a short call. Which days and times work for you this week?\n\n`], ['Not this time', `Hi ${f},\n\nThank you for applying to Maple Journey. We won’t be moving forward with your application this time, but we’ll keep your details on file and get in touch if a better match comes up.\n\n`]];
  if (L.type === 'PROFILE') return [['Follow up on profile', `Hi ${f},\n\nThanks for asking for our company profile. We’re updating it, and I’ll send you the new one as soon as it’s ready. If you have a project in mind, I’d be glad to talk it through. What are you working on?\n\n`], base[0]];
  return base;
}

function leadDetail({ lead, notes, user, flash, quotes = [], pricer = null, fromMails = false }) {
  const L = lead; const own = T.isOwner(user);
  const fields = [['Reference', L.ref], ['Promo', L.promo], ['Email', L.email], ['Phone / WhatsApp', L.phone], ['Company', L.company], ['Agency', L.agency_name], ['Country', L.country], ['Needs', (L.needs || []).join(', ')], ['Budget', L.budget ? `${L.budget}${L.currency ? ' ' + L.currency : ''}` : ''], ['Timeline', L.timeline], ['Existing site', L.existing_url], ['Files', L.files_link], ['Heard from', L.heard_from], ['Source', [L.utm_source, L.utm_medium, L.utm_campaign].filter(Boolean).join(' / ')], ['Landing page', L.landing_page], ['Referrer', L.referrer], ['Received', fmt(L.created_at)], ['First reply', L.first_reply_at ? fmt(L.first_reply_at) : '']].filter(f => f[1]);
  const wa = (L.phone || '').replace(/[^0-9]/g, '');
  const tpls = templates(L);
  const aiOn = require('../lib/assistant').configured();
  const T2 = Object.fromEntries(tpls);
  const sendDocs = require('../lib/docs').available();
  const choices = L.type === 'CAREERS' ? [
    { icon: '📞', label: 'Invite to a call', text: T2['Invite to call'], ai: 'Invite them to a short get-to-know-you call this week and ask which days and times suit them.' },
    { icon: '📂', label: 'Ask for their work', text: `Hi ${firstName(L.name)},\n\nThanks for applying to Maple Journey. Could you send us a few examples of your work, or a link to your portfolio or GitHub?`, ai: 'Thank them and ask for a few examples of their work or a portfolio link.' },
    { icon: '🙏', label: 'Say no kindly', text: T2['Not this time'], ai: 'Kindly say we will not move forward this time and we will keep their details on file.' }
  ] : [
    { icon: '👋', doc: L.type === 'PROFILE' ? '' : 'profile', label: 'Say thanks & book a call', text: T2['Book a call'] || tpls[0][1], ai: 'Thank them warmly for getting in touch, show you understood what they need in one sentence, and offer a short call this week: ask for two times that suit them, or their WhatsApp number.' },
    { icon: '❓', doc: 'brief', label: 'Ask for more details', text: T2['Ask for details'] || tpls[0][1], ai: 'Ask two or three short, friendly questions we still need before we can quote (only things they have not already told us).' },
    { icon: '📄', doc: 'how', label: 'Send the proposal', text: T2['Proposal ready'] || tpls[0][1], ai: 'Tell them the proposal is ready at [link to proposal], say in one sentence what it covers (scope, timeline, price), and offer to walk them through it on a call.' },
    { icon: '🔁', label: 'Follow up', text: T2['Follow up'] || T2['Follow up on profile'] || tpls[0][1], ai: 'Write a short, friendly follow-up to our last message asking if they would still like to go ahead, and offer to answer questions.' },
    { icon: '🙅', label: 'Say no politely', text: T2['Not a fit'] || tpls[0][1], ai: 'Politely say this request is not the right fit for us, thank them, and wish them well.' },
    ...(aiOn ? [{ icon: '✨', label: 'Write it for me', text: null, ai: '' }] : [])
  ];
  const others = T.active().filter(u => u.email !== L.assigned_to);
  const P = require('../lib/smtp-pool');
  const sendsFrom = require('../lib/mail').sharedMode() ? `${company.email} as “${firstName(user.name)} at Maple Journey”` : user.mailbox && P.mailboxStatus(user.mailbox) === 'ok' ? user.mailbox : `${(P.accounts()[0] || {}).user || 'the shared address'} (replies come to ${user.mailbox || user.email})`;
  return shell({ title: `${L.ref ? L.ref + ' · ' : ''}${L.name}`, user, page: 'lead', active: own && L.assigned_to !== user.email ? 'all' : 'mine', body: html`
<p style="margin-bottom:12px"><a href="${fromMails ? '/admin/mails' : L.spam ? '/admin?view=spam' : own && L.assigned_to !== user.email ? '/admin?view=all' : '/admin'}">← Back</a></p>
${flashBox(flash)}
${L.spam ? html`<div class="spam-bar"><div><b>🚫 Marked as spam</b><span>Nobody was alerted and no reply was sent. Don’t click links in it or reply.</span></div>${own ? html`<form method="post" action="/admin/leads/${L.id}/notspam"><button class="btn btn-outline btn-sm">Not spam: move to the queue</button></form>` : ''}</div>` : ''}
<div class="sec-head" style="margin-bottom:24px"><div class="stack" style="gap:6px"><p class="muted" style="margin:0;font-weight:600">${L.ref || ''} · ${T.TYPE_LABEL[L.type] || label(L.type)}</p><h1 style="font-size:26px">${L.name}${L.company ? html`<span class="muted" style="font-weight:600">, ${L.company}</span>` : ''}</h1>
<p style="margin:0"><span class="status ${L.status}">${label(L.status)}</span>${T.isOverdue(L) ? html` <span class="status OVERDUE">Overdue</span>` : ''} <span class="muted">· Assigned to <b>${L.assigned_to ? nameOf(L.assigned_to) : 'nobody'}</b></span></p></div>
<div class="btns">${!L.spam ? html`<form method="post" action="/admin/leads/${L.id}/spam" onsubmit="return confirm('Move this to Spam? Nobody will be alerted about it again.')"><button class="btn btn-outline">🚫 Spam</button></form>` : ''}<a class="btn btn-outline" href="mailto:${L.email}">Email</a>${wa ? html`<a class="btn btn-outline" href="https://wa.me/${wa}" rel="noopener">WhatsApp</a><a class="btn btn-outline" href="tel:+${wa}">Call</a>` : ''}</div></div>
<div class="grid lead-grid" style="grid-template-columns:repeat(auto-fit,minmax(min(100%,420px),1fr));gap:24px;align-items:start">
<div class="stack" style="gap:24px">
<div class="card o-msg" data-tour="msg"><h2 style="font-size:20px">${L.type === 'CONTACT' ? 'Message' : L.type === 'CAREERS' ? 'Application' : 'Brief'}</h2><p style="white-space:pre-wrap">${L.description || '—'}</p></div>
${!L.email ? html`<div class="card o-reply"><h2>No email address</h2><p>${L.type === 'CALL' ? 'This caller didn’t leave an email.' : 'There’s no email for this person.'} ${L.phone ? html`Call or WhatsApp them on <b>${L.phone}</b> using the buttons at the top, then add a note.` : 'Read the transcript below for any contact details they gave.'}</p></div>` : ''}
<form class="card o-reply" ${!L.email ? raw('hidden') : ''} method="post" action="/admin/leads/${L.id}/reply" id="reply" data-tour="reply">
<h2 class="r-title">Reply to ${firstName(L.name)}</h2>
<p class="r-step"><b>1</b>What do you want to say? <span>Tap one.</span></p>
<div class="r-tiles" data-tour="tiles">${choices.map((c, i) => html`<button type="button" class="r-tile" data-i="${i}"><span class="r-emo" aria-hidden="true">${c.icon}</span><span class="r-lbl">${c.label}</span></button>`)}</div>
<p class="r-status" id="ai-msg" role="status" aria-live="polite"></p>
<p class="r-step"><b>2</b>Check the message. <span>Change anything in [brackets].</span></p>
<label for="body" class="sr-only">Message</label><textarea id="body" name="body" required class="r-body" data-tour="message">Hi ${firstName(L.name)},\n\n</textarea>
<details class="r-more"><summary>More options</summary>
<div class="field" style="margin-top:12px"><label for="subject">Subject</label><input type="text" id="subject" name="subject" value="Re: your ${L.type === 'CAREERS' ? 'application' : L.type === 'CONTACT' ? 'message' : 'project'} with ${company.short}${L.ref ? ` [${L.ref}]` : ''}" required maxlength="200"></div>
${aiOn ? html`<div class="field"><label for="ai-ins">Tell the assistant what to say</label><input type="text" id="ai-ins" maxlength="1000" placeholder="e.g. offer a call on Thursday at 3pm"></div>
<div class="btns"><button type="button" class="btn btn-outline btn-sm" id="ai-custom">Write it</button><button type="button" class="btn btn-outline btn-sm" id="ai-improve">Make my text better</button></div>` : ''}
</details>
${sendDocs.length ? html`<p class="r-step"><b>📎</b>Add a document <span>Optional. Tap to attach or remove.</span></p>
<div class="r-docs" data-tour="docs">${sendDocs.map(d => html`<label class="r-doc"><input type="checkbox" name="docs" value="${d.slug}"><span class="r-doc-in"><span class="r-emo" aria-hidden="true">${d.icon}</span><span><b>${d.title}</b><small>PDF · ${d.kb > 1024 ? (d.kb / 1024).toFixed(1) + ' MB' : d.kb + ' KB'}</small></span></span></label>`)}</div>` : ''}
<p class="r-step"><b>3</b>Send it.</p>
<button class="btn btn-primary btn-lg r-send" type="submit" data-tour="send">Send to ${firstName(L.name)}</button>
<p class="hint" style="text-align:center;margin-top:8px">It goes from ${sendsFrom} with your signature. A copy is saved below.</p>
<script>(function(){var C=${raw(JSON.stringify(choices.map(c => ({ t: c.text, ai: c.ai, d: c.doc || '' }))).replace(/</g, '\\u003c'))},AI=${raw(aiOn ? 'true' : 'false')},LEAD=${raw(JSON.stringify(L.id))};
var body=document.getElementById('body'),msg=document.getElementById('ai-msg'),tiles=document.querySelectorAll('.r-tile');
function say(t,cls){msg.textContent=t;msg.className='r-status '+(cls||'');}
function lock(on){tiles.forEach(function(b){b.disabled=on});['ai-custom','ai-improve'].forEach(function(id){var e=document.getElementById(id);if(e)e.disabled=on});}
function attachedNote(){var n=[].slice.call(document.querySelectorAll('.r-doc input:checked')).map(function(x){return x.closest('.r-doc').querySelector('b').textContent});return n.length?' We also attached the '+n.join(' and ')+'. Untick it if you don’t want it.':'';}
function put(t){body.value=t.replace(/\\s+$/,'')+'\\n\\n';body.focus();body.setSelectionRange(0,0);body.scrollIntoView({block:'center',behavior:'smooth'});var i=body.value.indexOf('[');if(i>-1){body.setSelectionRange(i,body.value.indexOf(']',i)+1);}}
function draft(instruction,fallback,current){if(!AI){if(fallback!=null){put(fallback);say('Done. Read it, change anything in [brackets], then tap Send.'+attachedNote(),'ok');}return;}
lock(true);say('Writing your email… (a few seconds)','busy');
fetch('/admin/assistant/draft',{method:'POST',headers:{'Content-Type':'application/json'},credentials:'same-origin',body:JSON.stringify({lead:LEAD,instruction:instruction,current:current||''})})
.then(function(r){return r.json().then(function(j){if(!r.ok)throw new Error(j.error||'');return j.text})})
.then(function(t){put(t);say('Done. Read it, change anything in [brackets], then tap Send.'+attachedNote(),'ok');})
.catch(function(){if(fallback!=null){put(fallback);say('Here’s a ready-made version. Read it, change anything in [brackets], then tap Send.','ok');}else say('The assistant is busy. Pick another button or type your message.','bad');})
.then(function(){lock(false);});}
tiles.forEach(function(b){b.addEventListener('click',function(){tiles.forEach(function(x){x.classList.remove('on')});b.classList.add('on');var c=C[+b.dataset.i];document.querySelectorAll('.r-doc input').forEach(function(x){x.checked=!!c.d&&x.value===c.d});draft(c.ai,c.t);});});
var cu=document.getElementById('ai-custom'),im=document.getElementById('ai-improve'),ins=document.getElementById('ai-ins');
if(cu)cu.onclick=function(){if(!ins.value.trim()){ins.focus();return;}draft(ins.value,null);};
if(im)im.onclick=function(){var cur=body.value.trim();if(cur.replace(/^Hi [^,]*,?/,'').trim().length<5){say('Type a few words first, then tap “Make my text better”.','bad');return;}draft(ins?ins.value:'',null,cur);};
document.getElementById('reply').addEventListener('submit',function(e){var v=body.value;if(v.replace(/^Hi [^,]*,?/,'').trim().length<5){e.preventDefault();say('The message is empty. Tap one of the buttons above, or type your message.','bad');body.focus();return;}
var m=v.match(/\\[[^\\]]{1,60}\\]/);if(m&&!confirm('There is still '+m[0]+' in your message. Send anyway?')){e.preventDefault();var i=v.indexOf(m[0]);body.focus();body.setSelectionRange(i,i+m[0].length);return;}
document.querySelector('.r-send').textContent='Sending…';});
if(location.hash==='#reply'){var f=function(){document.getElementById('reply').scrollIntoView({block:'start'});};if(document.readyState==='complete')f();else addEventListener('load',f);}})();</script></form>
<div class="card o-details"><h2 style="font-size:20px">Details</h2><dl class="kv">${fields.map(([k, v]) => html`<dt>${k}</dt><dd>${/^https?:\/\//.test(v) ? html`<a href="${v}" rel="noopener noreferrer" target="_blank">${v}</a>` : v}</dd>`)}</dl></div>
</div>
<div class="stack" style="gap:24px">
${L.type !== 'CAREERS' ? require('./quotes').leadCard({ user, lead: L, quotes, pricer }) : ''}
<form class="card o-status" method="post" action="/admin/leads/${L.id}/status"><h2 style="font-size:20px">Status</h2>
${(() => { const flow = ['NEW', 'CONTACTED', 'CALL_BOOKED', 'PROPOSAL_SENT', 'WON']; const at = flow.indexOf(L.status);
  return html`<div class="stepper" data-tour="steps" role="group" aria-label="Move this lead along">${flow.map((k, i) => html`<button type="submit" name="status" value="${k}" class="step ${L.status === 'LOST' ? '' : i < at ? 'done' : i === at ? 'now' : ''}" ${i === at ? raw('aria-current="step"') : ''}><i>${i < at && L.status !== 'LOST' ? '✓' : i + 1}</i><span>${label(k)}</span></button>`)}</div>
<div class="step-foot">${L.status === 'LOST' ? html`<span class="status LOST">Lost</span> <button type="submit" name="status" value="NEW" class="linkish">Reopen</button>` : html`<button type="submit" name="status" value="LOST" class="linkish">Mark as lost</button>`}</div>`; })()}
${(T.settings().handover_won && T.settings().handover_won !== L.assigned_to && L.status !== 'WON') ? html`<p class="hint">Marking it Won hands it to ${nameOf(T.settings().handover_won)} for delivery.</p>` : ''}</form>
${others.length ? html`<form class="card o-assign" method="post" action="/admin/leads/${L.id}/assign"><h2 style="font-size:20px">${own ? 'Assign' : 'Hand over'}</h2>
<div class="field"><label for="to">To</label><select id="to" name="to">${others.map(u => html`<option value="${u.email}">${u.name}${u.title ? ' · ' + u.title : ''}</option>`)}</select></div>
<div class="field"><label for="anote">Note for them ${own ? html`<span class="muted">(optional)</span>` : ''}</label><textarea id="anote" name="note" style="min-height:70px" ${own ? '' : raw('required')} placeholder="What they need to know"></textarea></div>
<button class="btn btn-outline" type="submit">${own ? 'Assign' : 'Hand over'}</button><p class="hint">They get an email. ${own ? '' : 'You won’t see this lead afterwards.'}</p></form>` : ''}
<form class="card o-note" method="post" action="/admin/leads/${L.id}/notes"><h2 style="font-size:20px">Add a note</h2>
<div class="field"><label for="note">Note <span class="muted">(only the team sees this)</span></label><textarea id="note" name="note" required style="min-height:90px"></textarea></div><button class="btn btn-outline" type="submit">Save note</button></form>
<div class="card o-convo"><h2 style="font-size:20px">Conversation &amp; history</h2>${notes.length ? html`<ul class="convo">${notes.map(n => { const k = n.kind === 'email_sent' ? 'out' : n.kind === 'note' ? 'note' : n.kind === 'email_not_sent' || n.kind === 'overdue' ? 'warn' : 'sys';
  const body = k === 'out' ? String(n.body).replace(/^To:[^\n]*\n/, '') : n.body;
  return k === 'sys' ? html`<li class="cv-sys"><span>${n.body.split('\n')[0]}</span><time>${n.author ? n.author.split(' ')[0] + ' · ' : ''}${ago(n.created_at)}</time></li>`
    : html`<li class="cv-${k}"><div class="cv-meta">${k === 'out' ? 'Email sent' : k === 'note' ? 'Note' : label(n.kind)} · ${n.author || 'system'} · <time title="${fmt(n.created_at)}">${ago(n.created_at)}</time></div><div class="cv-body">${body}</div></li>`; })}</ul>` : html`<p class="muted">Nothing yet. Replies, notes and status changes will show here.</p>`}</div>
</div></div>` });
}

function team({ user, flash, error }) {
  const P = require('../lib/smtp-pool');
  const S = T.settings(); const routing = S.routing || {}; const people = T.active();
  const mbx = u => { if (!u.mailbox) return html`<span class="muted">Not set</span>`; const s = P.mailboxStatus(u.mailbox); return html`${u.mailbox}<br><span class="status ${s === 'ok' ? 'WON' : s === 'fail' ? 'LOST' : 'NEW'}">${s === 'ok' ? 'Connected' : s === 'fail' ? 'Login failing' : s === 'missing' ? 'Password not in Railway' : 'Checking'}</span>`; };
  const opt = (sel, list) => list.map(u => html`<option value="${u.email}" ${u.email === sel ? raw('selected') : ''}>${u.name}</option>`);
  return shell({ title: 'Team & routing', user, active: 'team', body: html`
<h1 style="font-size:24px;margin-bottom:20px">Team &amp; routing</h1>${flashBox(flash)}${errBox(error)}
<div class="card" style="margin-bottom:24px"><h2 style="font-size:20px">Who gets each lead</h2>
<form method="post" action="/admin/team/routing" class="form">
<div class="table-wrap"><table><thead><tr><th>Website form</th><th>Goes to</th></tr></thead><tbody>
${T.TYPES.map(t => html`<tr><td>${T.TYPE_LABEL[t]}</td><td><select name="r_${t}" aria-label="${T.TYPE_LABEL[t]} goes to">${opt(routing[t], people)}</select></td></tr>`)}
</tbody></table></div>
<div class="field"><label for="handover">When a lead is marked Won, hand it to</label><select id="handover" name="handover_won"><option value="">Nobody (keep it where it is)</option>${opt(S.handover_won, people)}</select></div>
<label class="check"><input type="checkbox" name="cc_owner" value="yes" ${S.cc_owner ? raw('checked') : ''}><span>Copy the owner on every new-lead alert</span></label>
<button class="btn btn-primary" type="submit">Save routing</button></form></div>
<div class="card" style="margin-bottom:24px"><h2 style="font-size:20px">People</h2><div class="table-wrap"><table>
<thead><tr><th>Name</th><th>Login</th><th>Role</th><th>Mailbox</th><th>Last sign-in</th><th></th></tr></thead><tbody>
${T.all().map(u => html`<tr class="${u.active ? '' : 'muted'}"><td><b>${u.name}</b>${u.title ? html`<br><span class="muted" style="font-size:14px">${u.title}</span>` : ''}</td><td>${u.email}</td><td>${u.role === 'owner' ? 'Owner' : 'Member'}${u.active ? '' : ' · inactive'}</td><td>${mbx(u)}</td><td style="font-size:14px">${u.last_login_at ? fmt(u.last_login_at) : '—'}</td><td><a href="/admin/team/${u.id}">Edit</a></td></tr>`)}
</tbody></table></div>
<p class="hint">A mailbox connects when its password is in Railway as <code>SMTP_USER_FIRSTNAME</code> and <code>SMTP_PASS_FIRSTNAME</code>, for example <code>SMTP_PASS_MISHEL</code>. Passwords are never stored here.</p></div>
<form class="card" method="post" action="/admin/team/new"><h2 style="font-size:20px">Add a person</h2><div class="grid" style="grid-template-columns:repeat(auto-fit,minmax(min(100%,240px),1fr));gap:0 20px">
<div class="field"><label for="n-name">Full name</label><input type="text" id="n-name" name="name" required maxlength="120"></div>
<div class="field"><label for="n-email">Login email</label><input id="n-email" name="email" type="email" required maxlength="200"></div>
<div class="field"><label for="n-title">Job title</label><input type="text" id="n-title" name="title" maxlength="120"></div>
<div class="field"><label for="n-mailbox">Company mailbox</label><input id="n-mailbox" name="mailbox" type="email" placeholder="name@maplejourney.tech" maxlength="200"></div>
<div class="field"><label for="n-role">Role</label><select id="n-role" name="role"><option value="member">Member</option><option value="owner">Owner</option></select></div>
<div class="field"><label for="n-pw">Temporary password</label><input id="n-pw" name="password" type="text" required minlength="10" autocomplete="off"><p class="hint">At least 10 characters. Give it to them in person; they change it in My settings.</p></div>
</div><button class="btn btn-primary" type="submit">Add person</button></form>` });
}

function teamEdit({ user, person, flash, error }) {
  const u = person;
  return shell({ title: `Edit ${u.name}`, user, active: 'team', body: html`
<p style="margin-bottom:12px"><a href="/admin/team">← Team</a></p><h1 style="font-size:24px;margin-bottom:20px">${u.name}</h1>${flashBox(flash)}${errBox(error)}
<form class="card form" method="post" action="/admin/team/${u.id}" style="max-width:640px">
<div class="field"><label for="e-name">Full name</label><input type="text" id="e-name" name="name" value="${u.name}" required maxlength="120"></div>
<div class="field"><label for="e-title">Job title</label><input type="text" id="e-title" name="title" value="${u.title || ''}" maxlength="120"></div>
<div class="field"><label for="e-mailbox">Company mailbox</label><input id="e-mailbox" name="mailbox" type="email" value="${u.mailbox || ''}" maxlength="200"></div>
<div class="field"><label for="e-contact">Personal email <span class="muted">(alerts go here until their company mailbox is set)</span></label><input type="email" id="e-contact" name="contact_email" value="${u.contact_email || ''}" maxlength="200"></div>
<div class="field"><label for="e-role">Role</label><select id="e-role" name="role"><option value="member" ${u.role !== 'owner' ? raw('selected') : ''}>Member</option><option value="owner" ${u.role === 'owner' ? raw('selected') : ''}>Owner</option></select></div>
<label class="check"><input type="checkbox" name="active" value="yes" ${u.active ? raw('checked') : ''}><span>Active (can sign in and receive leads)</span></label>
<div class="field"><label for="e-pw">New password <span class="muted">(leave blank to keep)</span></label><input id="e-pw" name="password" type="text" minlength="10" autocomplete="off"><p class="hint">Setting a password signs them out everywhere.</p></div>
<button class="btn btn-primary" type="submit">Save</button></form>
<form class="card form" method="post" action="/admin/team/${u.id}/invite" style="max-width:640px;margin-top:24px"><h2 style="font-size:20px">Send a set-password link</h2>
<p class="hint" style="margin-top:-6px">Emails ${firstName(u.name)} a one-time link (valid 3 days) to set their own password. Use it for new people or forgotten passwords.</p>
<div class="field"><label for="i-to">Send to</label><input type="email" id="i-to" name="to" value="${u.mailbox || u.contact_email || u.email}" required maxlength="200"></div>
<button class="btn btn-outline" type="submit">Send link</button></form>` });
}

function sigBlock(user) {
  const SIG = require('../lib/signature');
  const cur = SIG.render(user);
  return html`<div class="card"><h2 style="font-size:20px">Your email signature</h2>
<p class="hint" style="margin-top:-6px">This is added to every reply you send from the portal. Copy it into your mailbox too, so emails from your phone or Spacemail match.</p>
<div class="sig-preview" id="sig-preview" data-tour="sig">${raw(cur.html)}</div>
<div class="btns" style="margin-top:14px"><button type="button" class="btn btn-primary" id="sig-copy">Copy signature</button><a class="btn btn-outline" href="/admin/settings/signature" target="_blank" rel="noopener">Open on its own</a></div>
<p class="hint" id="sig-msg" role="status"></p>
<details class="sig-help"><summary>How to add it to your mail apps</summary>
<ol>
<li><b>Spacemail (webmail):</b> click <b>Copy signature</b>, open Spacemail → <b>Settings</b> → <b>Signatures</b> → new signature, paste, save, and set it as default for ${user.mailbox || 'your address'}.</li>
<li><b>Gmail:</b> Settings → See all settings → General → Signature → Create new → paste → Save changes at the bottom.</li>
<li><b>iPhone Mail:</b> open <b>Open on its own</b> in Safari on your phone, select the whole signature and copy. Then Settings → Apps → Mail → Signature → paste. Shake the phone and tap Undo once if iOS removes the formatting.</li>
<li><b>Android (Gmail app):</b> the app only takes plain text: Gmail → Settings → your account → Mobile signature → paste the <b>Plain text</b> version.</li>
<li><b>Outlook:</b> Settings → Mail → Compose and reply → Email signature → paste → Save.</li>
</ol></details>
<script>(function(){var b=document.getElementById('sig-copy'),m=document.getElementById('sig-msg'),el=document.getElementById('sig-preview');b.addEventListener('click',function(){var h=el.innerHTML,t=${raw(JSON.stringify(cur.text).replace(/</g, '\\u003c'))};function done(){m.textContent='Copied. Paste it into your mail app’s signature settings.';}
try{if(window.ClipboardItem&&navigator.clipboard&&navigator.clipboard.write){navigator.clipboard.write([new ClipboardItem({'text/html':new Blob([h],{type:'text/html'}),'text/plain':new Blob([t],{type:'text/plain'})})]).then(done,fallback);}else fallback();}catch(e){fallback();}
function fallback(){var r=document.createRange();r.selectNodeContents(el);var s=getSelection();s.removeAllRanges();s.addRange(r);try{document.execCommand('copy');done();}catch(e){m.textContent='Press Ctrl+C (or ⌘C) to copy the selected signature.';}}});})();</script></div>`;
}

function settings({ user, flash, error }) {
  const SIG = require('../lib/signature');
  const style = SIG.styleOf(user);
  return shell({ title: 'My settings', user, active: 'settings', body: html`
<div class="sec-head" style="margin-bottom:20px"><h1 style="font-size:24px;margin:0">My settings</h1>${T.isOwner(user) ? html`<a class="btn btn-outline btn-sm only-phone" href="/admin/team">Team &amp; routing</a>` : ''}</div>${user.must_change ? html`<p class="notice bad" role="alert" style="margin-bottom:20px"><b>Welcome to the portal, ${firstName(user.name)}.</b> Please set your own password to continue. You signed in with a temporary one.</p>` : html`${flashBox(flash)}${errBox(error)}`}
<div class="grid" style="grid-template-columns:repeat(auto-fit,minmax(min(100%,420px),1fr));gap:24px;align-items:start">
<div class="stack" style="gap:24px">
${pushCard()}
<form class="card form" method="post" action="/admin/settings/profile"><h2 style="font-size:20px">Profile &amp; signature</h2>
<div class="field"><label for="s-name">Full name</label><input type="text" id="s-name" name="name" value="${user.name}" required maxlength="120"></div>
<div class="field"><label for="s-title">Job title</label><input type="text" id="s-title" name="title" value="${user.title || ''}" maxlength="120" placeholder="e.g. Operations Manager"></div>
<div class="field"><label for="s-phone">Phone / WhatsApp <span class="muted">(optional, shown in your signature)</span></label><input type="tel" id="s-phone" name="phone" value="${user.phone || ''}" maxlength="40" placeholder="+233 …"></div>
<fieldset class="field" style="border:0;padding:0;margin:0 0 18px"><legend style="font-weight:600;margin-bottom:8px">Signature style</legend>
${Object.entries(SIG.STYLES).map(([k, v]) => html`<label class="check" style="margin-bottom:6px"><input type="radio" name="sig_style" value="${k}" ${k === style ? raw('checked') : ''}><span>${v}</span></label>`)}</fieldset>
<div class="field"><label for="s-sig">My own text <span class="muted">(only used with “My own text”)</span></label><textarea id="s-sig" name="signature" style="min-height:100px" maxlength="600" placeholder="${user.name}\n${user.title || 'Your title'}\n${company.name}">${user.signature || ''}</textarea></div>
<p class="hint">Login: ${user.email}${user.mailbox ? html` · Mailbox: ${user.mailbox}` : ''}</p>
<button class="btn btn-primary" type="submit">Save profile</button></form>
${sigBlock(user)}
</div>
<form class="card form" method="post" action="/admin/settings/password"><h2 style="font-size:20px">Change password</h2>
<div class="field"><label for="p-cur">Current password</label><input id="p-cur" name="current" type="password" required autocomplete="current-password"></div>
<div class="field"><label for="p-new">New password</label><input id="p-new" name="password" type="password" required minlength="10" autocomplete="new-password"><p class="hint">At least 10 characters. Signs you out on other devices.</p></div>
<div class="field"><label for="p-new2">New password again</label><input id="p-new2" name="password2" type="password" required minlength="10" autocomplete="new-password"></div>
<button class="btn btn-primary" type="submit">Change password</button></form></div>` });
}

// A bare page with only the signature, for copying on a phone.
function signaturePage({ user }) {
  const SIG = require('../lib/signature'); const s = SIG.render(user);
  return `<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="robots" content="noindex"><title>Signature · ${require('../lib/html').esc(user.name)}</title></head><body style="margin:0;padding:28px 20px;background:#fff">${s.html}<p style="margin-top:36px;font:13px/1.5 -apple-system,Segoe UI,Arial,sans-serif;color:#6B7280;max-width:520px">Select the signature above (press and hold, then drag across it), copy, and paste it into your mail app’s signature settings.</p><pre style="margin-top:20px;font:13px/1.5 ui-monospace,Menlo,monospace;color:#1D1F26;background:#F5F6F8;padding:14px;border-radius:10px;white-space:pre-wrap">${require('../lib/html').esc(SIG.render(user, 'plain').text)}</pre></body></html>`;
}

function welcome({ person, token, error, expired }) {
  if (expired) return authShell({ title: 'Link expired', body: html`<h1 class="auth-h1">This link has expired</h1><p class="auth-sub">Set-password links work once and last 3 days.</p><p>Ask the owner to send you a new one from <b>Team &amp; routing</b>, or sign in if you already set your password.</p><a class="btn btn-primary btn-lg auth-btn" href="/admin/login">Go to sign in</a>` });
  return authShell({ title: 'Set your password', body: html`<h1 class="auth-h1">Welcome, ${firstName(person.name)}</h1><p class="auth-sub">Choose a password for your Maple Journey portal account.</p>
${error ? html`<p class="notice bad" role="alert">${error}</p>` : ''}
<form class="form" method="post" action="/admin/welcome">
<input type="hidden" name="t" value="${token}">
<div class="field"><label for="w-login">Your login</label><input type="email" id="w-login" value="${person.email}" readonly autocomplete="username"></div>
${pwField('w-pw', 'password', 'New password', 'new-password', 'At least 10 characters. A short sentence works well.')}
${pwField('w-pw2', 'password2', 'New password again', 'new-password')}
<button class="btn btn-primary btn-lg auth-btn" type="submit">Set password and sign in</button></form>` });
}

const NKIND = { call: ['Call', 'CALL_BOOKED'], lead_new: ['New lead', 'NEW'], assigned: ['Assigned to you', 'CALL_BOOKED'], overdue: ['Overdue', 'OVERDUE'], email_failed: ['Email problem', 'OVERDUE'], won: ['Won', 'WON'], reply_sent: ['Reply sent', 'CONTACTED'], invite: ['Team', 'CONTACTED'], joined: ['Team', 'WON'], book_sold: ['Book sold', 'WON'], mail: ['Email', 'CONTACTED'] };
const pushCard = () => html`<div class="card push-card" id="push-card" data-tour="push"><div class="push-row"><div class="push-ic" aria-hidden="true"><svg viewBox="0 0 24 24"><path d="M6 8a6 6 0 0 1 12 0c0 7 3 9 3 9H3s3-2 3-9"/><path d="M10.3 21a1.94 1.94 0 0 0 3.4 0"/></svg></div>
<div class="push-txt"><h2>Phone notifications <span class="push-pill" data-push-state>Checking…</span></h2><p data-push-help>Checking this device…</p></div></div>
<div class="btns"><button type="button" class="btn btn-primary" data-push-on hidden>Turn on notifications</button><button type="button" class="btn btn-outline btn-sm" data-push-test hidden>Send a test</button><button type="button" class="btn btn-outline btn-sm" data-push-off hidden>Turn off on this device</button></div></div>`;

function notifications({ user, items }) {
  const unread = items.filter(n => !n.read_at).length;
  return shell({ title: 'Notifications', user, active: 'notes', body: html`
<div class="sec-head" style="margin-bottom:20px"><div class="stack" style="gap:4px"><h1 style="font-size:24px">Notifications</h1><p class="muted" style="margin:0">Every email the portal sends or receives about your leads shows up here.</p></div>
<div class="btns">${unread ? html`<form method="post" action="/admin/notifications/read-all"><button class="btn btn-outline" type="submit">Mark all as read</button></form>` : ''}</div></div>
${pushCard()}
<div class="card" style="padding:0">${items.length ? html`<ul class="nlist">${items.map(n => html`<li class="${n.read_at ? '' : 'unread'}"><a href="/admin/n/${n.id}"><span class="status ${(NKIND[n.kind] || ['', 'NEW'])[1]}">${(NKIND[n.kind] || ['Update'])[0]}</span><b>${n.title}</b><span class="muted">${n.body}</span><time datetime="${n.created_at}">${ago(n.created_at)}</time></a></li>`)}</ul>` : html`<p class="muted" style="padding:28px;margin:0">No notifications yet. New leads, hand-overs and email problems will appear here.</p>`}</div>
` });
}

function assistantPage({ user, on, flash = '', error = '' }) {
  const SIG = require('../lib/signature');
  const sig = SIG.render(user, 'plain').text;
  const starters = [['Follow-up', 'Write a friendly follow-up to a client who hasn’t replied to our proposal for a week.'], ['Proposal intro', 'Write the opening paragraph of a proposal for a restaurant that wants a website with online ordering and mobile money payments.'], ['Social post', 'Write an Instagram caption promoting our website design service for small businesses in Ghana, with 5 hashtags.'], ['Translate', 'Translate my next message into French, keeping the tone friendly and professional.'], ['Say no nicely', 'Help me politely decline a project that is outside what we do, and suggest what they could look for instead.']];
  return shell({ title: 'Assistant', user, active: 'assistant', body: html`
<div class="sec-head" style="margin-bottom:16px"><div class="stack" style="gap:4px"><h1 style="font-size:24px">Assistant</h1><p class="muted" style="margin:0">Knows Maple Journey’s services, process and voice, and keeps internal details private. Ask it to draft emails, posts, proposals or anything else.</p></div>
<button type="button" class="btn btn-outline" id="as-new">New chat</button></div>
${flashBox(flash)}${errBox(error)}
${on ? '' : T.isOwner(user) ? html`<form class="card ai-on" method="post" action="/admin/assistant/key" style="margin-bottom:16px"><h2 style="font-size:18px;margin:0 0 6px">✨ Switch on the AI assistant for the whole team</h2>
<ol class="ai-steps"><li>Go to <a href="https://console.anthropic.com/settings/keys" target="_blank" rel="noopener"><b>console.anthropic.com</b></a> and sign in (or create the company account).</li><li>Add a payment method or credit under <b>Billing</b>.</li><li>Under <b>API keys</b>, tap <b>Create key</b>, name it “Maple Journey portal”, and copy it.</li><li>Paste it below and tap <b>Switch on</b>. We test it first, then it works for everyone.</li></ol>
<label class="q-l" for="ai-key">API key</label><input id="ai-key" name="key" class="q-in" type="password" autocomplete="off" spellcheck="false" placeholder="sk-ant-…" required minlength="20" maxlength="300">
<button class="btn btn-primary" style="margin-top:10px;width:100%">Switch on</button><p class="hint" style="margin:8px 0 0">The key is kept on the server and never shown again. Usage is billed to that Anthropic account.</p></form>` : html`<p class="notice bad" style="margin-bottom:16px">The assistant isn’t switched on yet. Elvis can switch it on from this page.</p>`}
${on && T.isOwner(user) && !process.env.ANTHROPIC_API_KEY ? html`<form method="post" action="/admin/assistant/key" onsubmit="return confirm('Switch the assistant off for everyone?')" style="margin:0 0 12px;text-align:right"><input type="hidden" name="off" value="1"><button class="linkish" style="background:none;border:0;color:var(--muted);text-decoration:underline;cursor:pointer">Switch the assistant off</button></form>` : ''}
<div class="card as-card"><div id="as-log" class="as-log" aria-live="polite"><div class="as-empty" id="as-empty"><p><b>What do you need, ${firstName(user.name)}?</b></p><div class="as-starters">${starters.map(([t, q]) => html`<button type="button" class="chip" data-q="${q}">${t}</button>`)}</div></div></div>
<form id="as-form" class="as-form"><label for="as-in" class="sr-only">Message</label><textarea data-tour="asinput" id="as-in" rows="3" placeholder="e.g. Draft a reply to a customer asking how much an e-commerce site costs" required maxlength="8000"></textarea><button class="btn btn-primary" type="submit" id="as-send">Send</button></form>
<p class="hint" style="padding:0 20px 16px;margin:0">Press Enter to send, Shift+Enter for a new line. Check facts and fill anything in [brackets] before you use a draft.</p></div>
<script>(function(){var log=document.getElementById('as-log'),form=document.getElementById('as-form'),inp=document.getElementById('as-in'),btn=document.getElementById('as-send'),empty=document.getElementById('as-empty'),sig=${raw(JSON.stringify(sig).replace(/</g, '\\u003c'))},hist=[];
try{hist=JSON.parse(sessionStorage.getItem('mj-chat')||'[]')}catch(e){hist=[]}
function save(){try{sessionStorage.setItem('mj-chat',JSON.stringify(hist.slice(-30)))}catch(e){}}
function copy(t,b){(navigator.clipboard?navigator.clipboard.writeText(t):Promise.reject()).then(function(){b.textContent='Copied';setTimeout(function(){b.textContent=b.dataset.l},1500)},function(){b.textContent='Select and copy'});}
function add(role,text){if(empty)empty.remove(),empty=null;var d=document.createElement('div');d.className='as-msg '+role;var p=document.createElement('div');p.className='as-text';p.textContent=text;d.appendChild(p);
if(role==='assistant'){var r=document.createElement('div');r.className='as-actions';[['Copy',function(){return text}],['Copy with my signature',function(){return text.replace(/\\s+$/,'')+'\\n\\n'+sig}]].forEach(function(a){var b=document.createElement('button');b.type='button';b.className='chip';b.textContent=b.dataset.l=a[0];b.onclick=function(){copy(a[1](),b)};r.appendChild(b)});d.appendChild(r);}
log.appendChild(d);log.scrollTop=log.scrollHeight;return d;}
hist.forEach(function(m){add(m.role,m.content)});
document.querySelectorAll('[data-q]').forEach(function(b){b.onclick=function(){inp.value=b.dataset.q;inp.focus();}});
document.getElementById('as-new').onclick=function(){hist=[];save();location.reload();};
inp.addEventListener('keydown',function(e){if(e.key==='Enter'&&!e.shiftKey){e.preventDefault();form.requestSubmit();}});
form.addEventListener('submit',function(e){e.preventDefault();var q=inp.value.trim();if(!q)return;hist.push({role:'user',content:q});save();add('user',q);inp.value='';btn.disabled=true;var w=add('thinking','Writing…');
fetch('/admin/assistant/chat',{method:'POST',headers:{'Content-Type':'application/json'},credentials:'same-origin',body:JSON.stringify({history:hist})}).then(function(r){return r.json().then(function(j){return{ok:r.ok,j:j}})})
.then(function(x){w.remove();if(!x.ok)throw new Error(x.j.error||'Something went wrong.');hist.push({role:'assistant',content:x.j.text});save();add('assistant',x.j.text);})
.catch(function(err){w.remove();hist.pop();save();add('error',err.message);}).then(function(){btn.disabled=false;inp.focus();});});})();</script>` });
}

function blocked() {
  return shell({ title: 'Please try again', body: html`<div class="card" style="max-width:480px;margin:40px auto"><h1 style="font-size:21px">That didn’t go through</h1><p>For your security, the portal only accepts forms sent from maplejourney.tech itself. Go back, reload the page and try again. If you opened a link from an email, open it in your normal browser (Safari or Chrome) instead of inside the mail app.</p><p><a class="btn btn-primary" href="/admin">Go to the portal</a></p></div>` });
}

function magic({ person, token }) {
  return authShell({ title: 'Sign in', body: html`<h1 class="auth-h1">Hi ${firstName(person.name)}</h1><p class="auth-sub">Tap below to open the portal.</p>
<form method="post" action="/admin/link"><input type="hidden" name="t" value="${token}"><button class="btn btn-primary btn-lg auth-btn" type="submit" autofocus>Open the portal</button></form>
<p class="auth-help">Signing in as ${person.email}. You’ll stay signed in for 30 days on this device.</p>` });
}

// ---------- Library ----------
const LIB = () => require('../content/library');
function block(b) {
  if (b.h) return html`<h2 class="doc-h">${b.h}</h2>`;
  if (b.p) return html`<p>${b.p}</p>`;
  if (b.ul) return html`<ul class="doc-list">${b.ul.map(x => html`<li>${x}</li>`)}</ul>`;
  if (b.ol) return html`<ol class="doc-list">${b.ol.map(x => html`<li>${x}</li>`)}</ol>`;
  if (b.tip) return html`<p class="doc-tip">${b.tip}</p>`;
  if (b.img) return html`<figure class="doc-fig"><img src="${b.img}" alt="${b.caption || ''}" loading="lazy" width="390" height="760"><figcaption>${b.caption || ''}</figcaption></figure>`;
  if (b.file) { const d = require('../lib/docs').available().find(x => x.slug === b.file); return d ? html`<div class="doc-file"><span class="r-emo" aria-hidden="true">${d.icon}</span><div><b>${d.title}</b><small>${d.when} · PDF ${d.kb > 1024 ? (d.kb / 1024).toFixed(1) + ' MB' : d.kb + ' KB'}</small></div><a class="btn btn-outline btn-sm no-print" href="${d.url}" target="_blank" rel="noopener">Open</a></div>` : ''; }
  if (b.q) return html`<div class="doc-qa"><p class="doc-q">${b.q}</p><p class="doc-a">${b.a}</p></div>`;
  if (b.copy) return html`<div class="doc-copy"><div class="doc-copy-bar"><span>${b.label || 'Text'}</span><button type="button" class="chip" data-copy>Copy</button></div><pre>${b.copy}</pre></div>`;
  return '';
}
const copyJs = raw(`<script>document.querySelectorAll('[data-copy]').forEach(function(b){b.addEventListener('click',function(){var t=b.closest('.doc-copy').querySelector('pre').innerText;(navigator.clipboard?navigator.clipboard.writeText(t):Promise.reject()).then(function(){b.textContent='Copied';setTimeout(function(){b.textContent='Copy'},1500)},function(){var r=document.createRange();r.selectNodeContents(b.closest('.doc-copy').querySelector('pre'));var s=getSelection();s.removeAllRanges();s.addRange(r);b.textContent='Selected';});});});</script>`);
function docPage({ user, title, kicker, intro, blocks, slug }) {
  return shell({ title, user, active: 'library', body: html`
<p class="no-print" style="margin-bottom:12px"><a href="/admin/library">← Library</a></p>
<article class="doc card">
<header class="doc-head"><img src="/img/logo.svg" alt="Maple Journey Technologies" width="140" height="38" class="print-only"><p class="adm-date">${kicker}</p><h1 class="doc-title">${title}</h1>${intro ? html`<p class="doc-intro">${intro}</p>` : ''}
<div class="btns no-print"><button type="button" class="btn btn-outline btn-sm" onclick="window.print()">Print / save as PDF</button></div></header>
${blocks.map(block)}
<footer class="doc-foot">Maple Journey Technologies · Internal · maplejourney.tech/portal</footer></article>${copyJs}` });
}
function library({ user }) {
  const D = LIB(); const mine = D.dutyFor(user.name);
  const card = (href, icon, title, who, summary, featured) => html`<a class="lib-card ${featured ? 'feat' : ''}" href="${href}"><span class="lib-ic" aria-hidden="true">${icon}</span><b>${title}</b><span class="lib-who">${who}</span><span class="lib-sum">${summary}</span></a>`;
  return shell({ title: 'Library', user, active: 'library', body: html`
<div class="sec-head" style="margin-bottom:18px"><div class="stack" style="gap:4px"><h1 class="adm-h1">Library</h1><p class="muted" style="margin:0">Ready-made guides, checklists and templates. Open, copy, or print to PDF.</p></div></div>
<div class="lib-grid" data-tour="libgrid">${card('/admin/library/my-guide', '⭐', 'Your quick-start guide', mine ? mine.role : 'For you', 'Your duties, your daily routine and how to use the portal, in one page.', true)}
${D.DOCS.map(d => card('/admin/library/' + d.slug, d.icon, d.title, d.who, d.summary))}</div>` });
}
function myGuide({ user }) {
  const D = LIB(); const mine = D.dutyFor(user.name);
  const routing = T.settings().routing || {};
  const forms = T.TYPES.filter(t => routing[t] === user.email).map(t => T.TYPE_LABEL[t]);
  const guide = D.DOCS.find(d => d.slug === 'portal-guide');
  const blocks = [
    { h: 'Your role' }, { p: `${user.name}${user.title ? ', ' + user.title : mine ? ', ' + mine.role : ''}.${T.isOwner(user) ? ' You are an owner: you can see every lead and manage the team.' : ''}` },
    ...(forms.length ? [{ p: `Website forms that come to you automatically: ${forms.join(', ')}.` }] : []),
    { h: 'Your first day (15 minutes)' }, { ol: ['Open maplejourney.tech/portal and sign in (tap “Email me a sign-in link”).', 'Add the portal to your phone’s Home Screen (iPhone: Safari → Share → Add to Home Screen).', 'Turn on notifications: tap Alerts → “Turn on notifications” → Allow.', 'Tap “Me”: check your name and title, add your phone number, look at your signature.', 'Open Library → “Step by step, with pictures” and read it once.', 'Reply to your first person using the 3 taps. Done!'] },
    ...(mine ? [{ h: 'What you own' }, { ul: mine.owns }, { h: 'Your daily routine' }, { ol: mine.daily }] : []),
    { h: 'Signing in' }, { ul: [`Your login: ${user.email}`, 'Go to maplejourney.tech/portal and use “Email me a sign-in link” or your password.', 'You stay signed in for 30 days on each device.'] },
    ...guide.blocks.slice(3),
    { h: 'Golden rules' }, { ul: ['Reply to every lead within one business day.', 'Never promise prices, discounts or dates that Elvis hasn’t approved.', 'Never share how our products or clients’ systems work inside.', 'Add a note after every call so the whole team can see the latest.'] }
  ];
  return docPage({ user, title: `Quick-start guide: ${firstName(user.name)}`, kicker: 'Your guide', intro: 'Everything you need for your role in the Maple Journey portal, on one page.', blocks });
}
function libraryDoc({ user, slug }) {
  if (slug === 'my-guide') return myGuide({ user });
  const d = LIB().DOCS.find(x => x.slug === slug); if (!d) return null;
  return docPage({ user, title: d.title, kicker: d.who, intro: d.summary, blocks: d.blocks, slug });
}

function phone({ user, online, calls, all, filter, vms = [], open = '' }) {
  const others = online.filter(e => e !== user.email).map(e => firstName(nameOf(e)));
  const dayKey = iso => new Date(iso).toLocaleDateString('en-CA', { timeZone: 'Africa/Accra' });
  const today = dayKey(new Date().toISOString()), yesterday = dayKey(new Date(Date.now() - 864e5).toISOString());
  const dayLabel = k => k === today ? 'Today' : k === yesterday ? 'Yesterday' : new Date(k + 'T12:00:00Z').toLocaleDateString('en-GB', { weekday: 'long', day: 'numeric', month: 'long' });
  const time = iso => new Date(iso).toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit', timeZone: 'Africa/Accra' });
  const mmss = s => `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
  const week = Date.now() - 7 * 864e5;
  const count = (o, since) => all.filter(c => (!o || c.outcome === o) && (!since || Date.parse(c.started_at) > since)).length;
  const groups = [];
  for (const c of calls) { const k = dayKey(c.started_at); const g = groups[groups.length - 1]; if (g && g.k === k) g.items.push(c); else groups.push({ k, items: [c] }); }
  const META = {
    answered: { ic: '↙', cls: 'ans', what: c => `Answered by ${firstName(nameOf(c.agent_email))} · ${mmss(c.talk_s)}` },
    assistant: { ic: '✦', cls: 'ai', what: c => `Assistant took a message · ${mmss(c.talk_s)}` },
    missed: { ic: '↙', cls: 'miss', what: c => `Missed · rang ${c.ring_s} s` },
    voicemail: { ic: '🎙', cls: 'vm', what: c => `Voice message${c.talk_s ? ' · ' + mmss(c.talk_s) : ''}` }
  };
  const unheard = vms.filter(v => !v.heard_at);
  // ---------- call quality (last 30 days) ----------
  const Qof = c => { let q = c.quality; if (typeof q === 'string') { try { q = JSON.parse(q); } catch { q = null; } } return q || null; };
  const qLabel = q => { if (!q) return null; if (q.failed || q.audio_ok === false) return { cls: 'bad', t: 'Audio failed' + (q.failed === 'network' ? ' · network blocked' : '') };
    const r = q.rtt_ms, l = q.loss_pct || 0; const good = (r == null || r < 250) && l < 2, ok = (r == null || r < 500) && l < 5;
    return { cls: good ? 'good' : ok ? 'ok' : 'poor', t: (good ? 'Clear audio' : ok ? 'Good audio' : 'Weak audio') + (r != null ? ' · ' + r + ' ms' : '') + (q.path === 'relay' ? ' · relayed' : '') }; };
  const since30 = Date.now() - 30 * 864e5, recent = all.filter(c => Date.parse(c.started_at) > since30);
  const answered = recent.filter(c => c.outcome === 'answered'), measured = recent.filter(c => Qof(c));
  const audioOk = measured.filter(c => { const q = Qof(c); return q.audio_ok && !q.failed; }).length;
  const rtts = measured.map(c => Qof(c).rtt_ms).filter(v => v != null).sort((a, b) => a - b);
  const median = rtts.length ? rtts[Math.floor(rtts.length / 2)] : null;
  const pct = (a, b) => b ? Math.round(a / b * 100) + '%' : '–';
  const avgAnswer = answered.length ? Math.round(answered.reduce((x, c) => x + (+c.ring_s || 0), 0) / answered.length) + ' s' : '–';
  const relay = require('../lib/ice').relayOn();
  const SRC = { exact: 'Exact transcript', browser: 'Transcript written while they spoke', typed: 'Typed by the caller (no microphone)' };
  const TOPIC = { project: 'New project', support: 'Support', careers: 'Careers', other: 'Something else' };
  const when = iso => { const k = dayKey(iso); return `${k === today ? 'Today' : k === yesterday ? 'Yesterday' : new Date(iso).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', timeZone: 'Africa/Accra' })}, ${time(iso)}`; };
  const vmCard = v => { const tel = String(v.phone || '').replace(/[^0-9+]/g, ''), wa = tel.replace(/\D/g, '');
    return html`<article class="vm-card ${v.heard_at ? 'heard' : 'new'} ${open === v.id ? 'focus' : ''}" id="vm-${v.id}">
<header class="vm-top"><span class="vm-av" aria-hidden="true">${(v.name || '?').trim().charAt(0).toUpperCase()}</span><div class="vm-who"><b>${v.name || 'Website caller'}${v.heard_at ? '' : html`<span class="vm-new">New</span>`}</b><span>${when(v.created_at)}${v.topic ? ' · ' + (TOPIC[v.topic] || v.topic) : ''}${v.duration_s ? ' · ' + mmss(v.duration_s) : ''}</span></div></header>
${v.has_audio ? html`<audio class="vm-audio" controls preload="none" src="/admin/voicemail/${v.id}.wav"></audio>` : ''}
${v.summary ? html`<p class="vm-sum"><b>In short:</b> ${v.summary}</p>` : ''}
${v.transcript ? html`<div class="vm-tr"><p class="vm-trl">What they said</p><blockquote>${v.transcript}</blockquote><p class="vm-src">${SRC[v.transcript_src] || 'Transcript'}${v.has_audio && v.transcript_src !== 'exact' ? ' · play the recording for the exact words' : ''}</p></div>` : html`<p class="vm-src">No transcript for this one. Play the recording above.</p>`}
${v.phone || v.email ? html`<p class="vm-contact">${v.phone ? html`<a href="tel:${tel}">📞 ${v.phone}</a>` : ''}${v.email ? html`<a href="mailto:${v.email}">✉️ ${v.email}</a>` : ''}</p>` : ''}
<div class="vm-acts">${tel.length >= 8 ? html`<a class="btn btn-sm vm-call" href="tel:${tel}">Call back</a>` : ''}${wa.length >= 8 ? html`<a class="btn btn-outline btn-sm" href="https://wa.me/${wa}" rel="noopener">WhatsApp</a>` : ''}${v.lead_id ? html`<a class="btn btn-outline btn-sm" href="/admin/leads/${v.lead_id}">Open lead</a>` : ''}${v.has_audio ? html`<a class="btn btn-outline btn-sm" href="/admin/voicemail/${v.id}.wav?download=1">Download</a>` : ''}
<form method="post" action="/admin/voicemail/${v.id}/${v.heard_at ? 'unheard' : 'heard'}" class="vm-heard">${v.heard_at ? html`<span class="muted">✓ Heard by ${firstName(v.heard_by || '')}</span><button class="linkish" type="submit">Mark as new</button>` : html`<button class="btn btn-sm btn-dark" type="submit">✓ Mark as heard</button>`}</form></div>
</article>`; };
  const chip = (f, t, n) => html`<a class="chip-f ${filter === f ? 'on' : ''}" href="/admin/phone${f ? '?f=' + f : ''}">${t}<span>${n}</span></a>`;
  return shell({ title: 'Phone', user, active: 'phone', body: html`
<div class="sec-head" style="margin-bottom:16px"><div class="stack" style="gap:4px"><h1 class="adm-h1">Phone</h1><p class="muted" style="margin:0">Website calls ring for everyone at once. First to tap Answer gets the call. If nobody can, the caller leaves a voice message.</p></div>
<span class="row" style="gap:8px;flex-wrap:wrap"><a class="btn btn-primary btn-sm" href="/admin/setup">📲 Ring on my phone</a><a class="btn btn-outline btn-sm" href="/contact" target="_blank" rel="noopener">Make a test call</a></span></div>
<button type="button" class="ph-stay" id="ph-stay" aria-pressed="false"><i aria-hidden="true"></i><span>Stay ready: keep the screen on</span></button>
<button type="button" class="ph-sound" id="ph-sound" hidden>🔊 Tap here once to turn on the ringtone</button>
<div class="ph-card card" data-tour="phstatus"><span class="ph-live-dot" aria-hidden="true"></span><div style="flex:1"><p class="ph-status" id="ph-status">Connecting…</p><p class="muted" style="margin:2px 0 0">${others.length ? html`Also online: ${others.join(', ')}` : 'You’re the only one online right now.'}</p></div></div>
<div class="ph-stats">
<div><b>${count('', Date.parse(today + 'T00:00:00Z'))}</b><span>Today</span></div>
<div><b class="t-ans">${count('answered', week)}</b><span>Answered</span></div>
<div><b class="t-vm">${count('voicemail', week)}</b><span>Messages</span></div>
<div><b class="t-miss">${count('missed', week)}</b><span>Missed</span></div>
</div>
<p class="muted" style="margin:-6px 0 14px;font-size:12px">Last 7 days</p>
<section class="card ph-q" aria-label="Call quality"><div class="ph-q-head"><h2>Call quality</h2><span class="muted">Last 30 days · measured on every call</span></div>
<div class="ph-q-grid"><div><b>${pct(answered.length, recent.length)}</b><span>Answered live</span></div><div><b>${avgAnswer}</b><span>Average time to answer</span></div>
<div><b class="${measured.length && audioOk < measured.length ? 't-miss' : 't-ans'}">${pct(audioOk, measured.length)}</b><span>Calls with clear audio</span></div><div><b>${median != null ? median + ' ms' : '–'}</b><span>Typical delay</span></div></div>
<p class="ph-q-relay ${relay ? 'on' : 'off'}">${relay ? '✓ Relay on: calls connect even on networks that block direct calls.' : html`Relay off: a few networks (some mobile data, office Wi-Fi) block direct calls. Those callers are moved to a voice message automatically.${T.isOwner(user) ? html` <a href="/admin/library/my-guide">Switching the relay on</a> needs one setting in Railway.` : ''}`}</p></section>
${unheard.length && filter !== 'voicemail' ? html`<a class="vm-alert" href="/admin/phone?f=voicemail"><span aria-hidden="true">🎙️</span><b>${unheard.length} new voice message${unheard.length > 1 ? 's' : ''}</b><span>Listen →</span></a>` : ''}
<nav class="chips" aria-label="Filter calls">${chip('', 'All', all.length)}${chip('voicemail', 'Voice messages', vms.length)}${chip('answered', 'Answered', count('answered'))}${count('assistant') ? chip('assistant', 'Assistant', count('assistant')) : ''}${chip('missed', 'Missed', count('missed'))}</nav>
${filter === 'voicemail' ? html`<section class="vm-list" aria-label="Voice messages">${vms.length ? vms.map(vmCard) : html`<div class="card ph-empty"><span aria-hidden="true">🎙️</span><b>No voice messages yet</b><p>When nobody can pick up, callers hear a greeting and leave a message. Each one shows up here with the recording, what they said and their number.</p></div>`}</section>
<script>(function(){var f=document.querySelector('.vm-card.focus');if(f)f.scrollIntoView({block:'center'});document.querySelectorAll('.vm-audio').forEach(function(a){a.addEventListener('play',function(){document.querySelectorAll('.vm-audio').forEach(function(b){if(b!==a)b.pause()})})})})()</script>` : html`
<div class="card ph-log" data-tour="phlog">${groups.length ? groups.map(g => html`<h2 class="ph-day">${dayLabel(g.k)}</h2><ul>${g.items.map(c => { const m = META[c.outcome] || META.missed; const wa = String(c.phone || '').replace(/[^0-9]/g, '');
  return html`<li class="ph-row ${m.cls}"><span class="ph-ic" aria-hidden="true">${m.ic}</span>
<div class="ph-main"><b>${c.name || 'Website caller'}${c.is_return ? html`<span class="ph-tag">Returning</span>` : ''}</b><span>${({ project: 'New project · ', support: 'Support · ', careers: 'Careers · ' })[c.topic] || ''}${m.what(c)}${c.phone ? ' · ' + c.phone : ''}${c.email ? ' · ' + c.email : ''}</span>${c.note ? html`<em>${String(c.note).slice(0, 140)}</em>` : ''}${(() => { const L = qLabel(Qof(c)); return L ? html`<i class="ph-ql ${L.cls}">${L.t}</i>` : ''; })()}</div>
<div class="ph-side"><time>${time(c.started_at)}</time><span class="ph-acts">${c.vm_id ? html`<a href="/admin/phone?f=voicemail&vm=${c.vm_id}" class="ph-act">Listen</a>` : ''}${c.lead_id ? html`<a href="/admin/leads/${c.lead_id}" class="ph-act">Open</a>` : ''}${wa.length >= 8 ? html`<a href="https://wa.me/${wa}" class="ph-act wa" rel="noopener">WhatsApp</a>` : ''}</span></div></li>`; })}</ul>`) : html`<div class="ph-empty"><span aria-hidden="true">📞</span><b>${filter ? 'No calls here yet' : 'No calls yet'}</b><p>When customers tap “Call us” on the website, every call appears here: answered, voice messages, or missed.</p></div>`}</div>`}` });
}

// "Get calls on your phone": add the portal to the Home Screen, allow call alerts, test ring.
function setup({ user }) {
  const share = raw('<svg class="su-ic" viewBox="0 0 24 24" aria-hidden="true"><path d="M12 3v12M8 7l4-4 4 4"/><path d="M6 11H5a1 1 0 0 0-1 1v8a1 1 0 0 0 1 1h14a1 1 0 0 0 1-1v-8a1 1 0 0 0-1-1h-1"/></svg>');
  const plus = raw('<svg class="su-ic" viewBox="0 0 24 24" aria-hidden="true"><rect x="4" y="4" width="16" height="16" rx="4"/><path d="M12 8v8M8 12h8"/></svg>');
  return shell({ title: 'Get calls on your phone', user, active: 'phone', page: 'setup', body: html`
<div class="su">
<header class="su-head"><p class="su-kicker">2-minute setup</p><h1 class="adm-h1">Get website calls on your phone</h1>
<p class="muted">When a customer taps “Call us” on the website, your phone rings with their name and a big <b>Answer</b> button, even when the portal is closed. Do these three steps once on each phone.</p></header>

<ol class="su-steps">
<li class="su-step" id="su-1"><div class="su-num"><span>1</span></div><div class="su-body">
<h2>Put MJ Portal on your home screen</h2>
<div data-os="done" hidden><p class="su-ok">✓ Done. You’re using MJ Portal from your home screen.</p></div>
<div data-os="android" hidden><p>One tap and MJ Portal sits on your home screen like any other app.</p><button type="button" class="btn btn-primary su-btn" id="su-install">📲 Add MJ Portal to my home screen</button>
<p class="su-small" id="su-install-help" hidden>If nothing happens: tap the <b>⋮</b> menu at the top right of Chrome, then <b>Add to Home screen</b> (or <b>Install app</b>), then <b>Install</b>.</p></div>
<div data-os="ios" hidden>
<p>On iPhone this must be done in <b>Safari</b>.</p>
<div class="su-ios">
<div class="su-shot"><div class="su-bar"><span class="su-url">maplejourney.tech</span></div><div class="su-tools"><span>‹</span><span>›</span><span class="su-hl">${share}</span><span>▢</span><span>⧉</span></div><p><b>1.</b> Tap the <b>Share</b> button at the bottom of Safari</p></div>
<div class="su-shot"><div class="su-sheet"><span>Copy</span><span>Add to Reading List</span><span class="su-hl-row">${plus} Add to Home Screen</span><span>Find on Page</span></div><p><b>2.</b> Scroll down and tap <b>Add to Home Screen</b></p></div>
<div class="su-shot"><div class="su-home"><span class="su-app"><img src="/apple-touch-icon.png" alt="" width="52" height="52"><small>MJ Portal</small></span></div><p><b>3.</b> Tap <b>Add</b>, then open <b>MJ Portal</b> from your home screen and come back to this page</p></div>
</div></div>
<div data-os="desktop" hidden><p>On a computer, keep the portal open in a browser tab, or install it: click the <b>install</b> icon at the right of the address bar (Chrome or Edge).</p><button type="button" class="btn btn-outline su-btn" id="su-install-d" hidden>Install MJ Portal</button></div>
</div></li>

<li class="su-step" id="su-2"><div class="su-num"><span>2</span></div><div class="su-body">
<h2>Turn on call alerts</h2>
<p data-push-msg>Allow notifications so calls can ring this phone.</p>
<button type="button" class="btn btn-primary su-btn" id="su-push" hidden>🔔 Turn on call alerts</button>
<p class="su-ok" id="su-push-ok" hidden>✓ Call alerts are on for this phone.</p>
<p class="su-small" id="su-push-wait" hidden>Do step 1 first, then open MJ Portal from your home screen.</p>
</div></li>

<li class="su-step" id="su-3"><div class="su-num"><span>3</span></div><div class="su-body">
<h2>Ring my phone to test</h2>
<p>Lock your phone or go to your home screen after tapping. In a few seconds it rings like a real call. Tap <b>Answer</b>.</p>
<button type="button" class="btn btn-dark su-btn" id="su-test" disabled>📞 Ring my phone</button>
<p class="su-small" id="su-test-msg"></p>
</div></li>
</ol>

<section class="card su-tips"><h2>Make sure you hear it</h2><ul>
<li><b>Ring and vibrate on:</b> turn the silent switch off (iPhone) and keep the volume up.</li>
<li><b>iPhone Focus / Do Not Disturb:</b> Settings → Focus → allow <b>MJ Portal</b>, or calls will be silent.</li>
<li><b>Android:</b> Settings → Apps → MJ Portal (or Chrome) → Notifications → set to <b>Alerting</b> and <b>Pop on screen</b>.</li>
<li><b>Battery saver</b> can delay alerts. Allow MJ Portal (or Chrome) to run in the background.</li>
<li>With the portal open on screen, calls ring full screen with a loud ringtone.</li>
</ul></section>
</div>
<script src="/js/portal-setup.js" defer></script>` });
}

// "More" on phones: everything that isn't in the tab bar, as big tiles.
function more({ user }) {
  const own = T.isOwner(user);
  const tile = (href, icon, t, d) => html`<a class="more-tile" href="${href}"><span aria-hidden="true">${icon}</span><b>${t}</b><small>${d}</small></a>`;
  return shell({ title: 'More', user, active: 'more', body: html`<h1 class="adm-h1" style="margin-bottom:14px">More</h1>
<div class="more-grid">
${mails(user) ? tile('/admin/mails', '✉️', 'Maple Journey Mails', 'Answer email and website customers') : ''}${tile('/admin/assistant', '✨', 'Assistant', 'Write emails, posts and replies')}
${tile('/admin/library', '📚', 'Library', 'Guides, documents and your duties')}
${tile('/admin/setup', '📲', 'Get calls on my phone', 'Ring like a normal call')}
${tile('/admin/settings', '👤', 'My settings', 'Password, signature, alerts')}
${own ? html`${tile('/admin?view=all', '🗂️', 'All leads', 'Every lead from every form')}${tile('/admin/team', '👥', 'Team & routing', 'People and who gets what')}${tile('/admin/visitors', '📈', 'Site visitors', 'Who’s on the website, live')}${tile('/admin/billing', '🏦', 'Payment details', 'Shown on every invoice')}` : ''}${books(user) ? tile('/admin/books', '📖', 'Books', 'Your Elvynix library: readers, links and sales') : ''}
</div>
<form method="post" action="/admin/logout" style="margin-top:20px"><button class="btn btn-outline" style="width:100%">Sign out</button></form>` });
}

module.exports = { shell, more, setup, phone, library, libraryDoc, magic, blocked, assistantPage, notifications, welcome, login, leads, leadDetail, team, teamEdit, settings, signaturePage };

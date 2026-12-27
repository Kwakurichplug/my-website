'use strict';
// The frame around every portal page: the menu on the left of a computer, the bar at the bottom of a phone,
// the bell, the greeting after signing in, and the sign-in page itself.
const { asset } = require('../lib/assets');
const { html, raw } = require('../lib/html');
const { company } = require('../content/site');
const T = require('../lib/team');
const { ic, first, initials, badge } = require('./portal-kit');

const LEAF = require('fs').readFileSync(require('path').join(__dirname, '..', 'public', 'img', 'leaf.svg'), 'utf8').replace(/<\?xml[^>]*>/, '').replace('role="img"', 'aria-hidden="true" focusable="false"').replace(/ aria-label="[^"]*"/, '');
const leaf = (cls = '') => raw(LEAF.replace('<svg ', `<svg class="${cls}" `));
const HEAD = (title) => html`<meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">
<title>${title} · Maple Journey Portal</title><meta name="robots" content="noindex, nofollow">
<meta name="theme-color" content="#121317"><link rel="manifest" href="/admin/manifest.webmanifest">
<script>try{localStorage.setItem('mj-team','1')}catch(e){}</script><script>addEventListener('beforeinstallprompt',function(e){e.preventDefault();window.__mjInstall=e;try{document.dispatchEvent(new Event('mjinstall'))}catch(x){}})</script><meta name="apple-mobile-web-app-capable" content="yes"><meta name="mobile-web-app-capable" content="yes"><meta name="apple-mobile-web-app-status-bar-style" content="black-translucent"><meta name="apple-mobile-web-app-title" content="MJ Portal">
<link rel="icon" href="/favicon.ico"><link rel="apple-touch-icon" href="/apple-touch-icon.png">
<link rel="preload" href="/fonts/montserrat-latin-600-normal.woff2" as="font" type="font/woff2" crossorigin><link rel="preload" href="/fonts/inter-latin-400-normal.woff2" as="font" type="font/woff2" crossorigin><link rel="preload" href="/fonts/inter-latin-600-normal.woff2" as="font" type="font/woff2" crossorigin>
<meta name="mj-vapid" content="${process.env.VAPID_PUBLIC_KEY || ''}">
<link rel="stylesheet" href="${asset('css/site.css')}"><link rel="stylesheet" href="${asset('css/portal.css')}">
<script>if(!matchMedia('(prefers-reduced-motion: reduce)').matches)document.documentElement.classList.add('p-move')</script>`;

// Splash after sign-in: leaf, a greeting for the time of day, and the tricolour bar. Skippable.
function splash(user) {
  return html`<div class="mj-splash" id="mj-splash" role="status" aria-label="Welcome">
<div class="mj-splash-in"><img class="mj-splash-leaf" src="/img/portal/leaf-lit.webp" alt="" width="150" height="150"><p class="mj-splash-hi"><span id="mj-greet">Welcome</span>, ${first(user.name)}</p><p class="mj-splash-sub">Maple Journey Portal</p><div class="mj-splash-bar"><i></i><i></i><i></i></div></div></div>
<script>(function(){var s=document.getElementById('mj-splash'),h=new Date().getHours();document.getElementById('mj-greet').textContent=h<5?'Good evening':h<12?'Good morning':h<17?'Good afternoon':'Good evening';
try{history.replaceState(null,'',location.pathname+location.search.replace(/([?&])hello=1(&|$)/,'$1').replace(/[?&]$/,'')+location.hash)}catch(e){}
var rm=matchMedia('(prefers-reduced-motion: reduce)').matches,done=false;function out(){if(done)return;done=true;s.classList.add('out');setTimeout(function(){s.remove()},500)}
setTimeout(out,rm?400:1000);s.addEventListener('click',out);addEventListener('keydown',function(e){if(e.key==='Escape')out()});})();</script>`;
}

// The Elvynix library's Books page belongs to the main owner's sign-in alone.
const books = u => T.isMain(u) && require('../lib/library').configured();
// The shared info@ mailbox: for everyone the owner lets in (lib/mails.js).
const mails = u => !!u && require('../lib/mails').canOpen(u);
const mailN = u => u && u.mails ? u.mails.unread + u.mails.web : 0;
// Two pages that come in releases of their own. Their menu lines show as soon as their files are there.
const part = name => { try { return require('../lib/' + name); } catch (e) { if (e.code === 'MODULE_NOT_FOUND') return null; throw e; } };
const apps = u => { const m = part('apps'); return !!(u && m && m.canOpen && m.canOpen(u)); };
const guides = u => { const m = part('guide'); return !!(u && m && m.canOpen(u)); };
const bookings = u => { const m = part('bookings'); return !!(u && m && m.canOpen(u)); };
const signs = u => { const m = part('signing'); return !!(u && m && m.canSign && m.canSign(u)); };

// Journey Visa Hub's own team portal (lib/journey.js). It opens there; its clients' files never come here.
const journey = u => require('../lib/journey').canOpen(u);
const journeyN = u => (u && u.journey && u.journey.late) || 0;

// Work with papers, payments and receipts (lib/jobs.js). A helper has these pages and nothing else.
const jobs = u => require('../lib/jobs').canOpen(u);
const JOBS = u => ['jobs', '/admin/jobs', 'job', 'Jobs', 'Papers, payments and receipts, step by step', (u && u.jobs) || 0];

// Everything a person can open. Each line: key, address, icon, name, what it's for, how many wait.
const daily = u => T.isHelper(u) ? [JOBS(u)] : [
  ['mine', '/admin', 'today', 'Today'],
  ...(jobs(u) ? [JOBS(u)] : []),
  ...(guides(u) ? [['guide', '/admin/guide', 'guide', 'Claude', 'Your role, your day and answers']] : []),
  ['all', T.isOwner(u) ? '/admin?view=all' : '/admin?q=', 'leads', 'Leads', 'Everyone who wrote or called'],
  ...(mails(u) ? [['mails', '/admin/mails', 'mails', 'Mails', 'Email and website messages', mailN(u)]] : []),
  ...(apps(u) ? [['apps', '/admin/apps', 'grid', 'Our apps', u.apps ? 'Waiting for a person' : 'What our other sites and apps need', u.apps || 0]] : []),
  ...(journey(u) ? [['journey', '/admin/journey', 'plane', 'Journey', 'Visa clients, in their own portal', journeyN(u)]] : []),
  ['phone', '/admin/phone', 'phone', 'Phone', 'Calls and voice messages'],
  ['quotes', '/admin/quotes', 'money', 'Money', 'Proposals and invoices'],
  ...(bookings(u) ? [['bookings', '/admin/bookings', 'clip', 'Bookings', u.bookings ? 'Waiting for one of you' : 'Every shop, step by step', u.bookings || 0]] : [])
];
const rest = u => T.isHelper(u) ? [['settings', '/admin/settings', 'gear', 'My settings', 'Alerts and password']] : [
  ...(T.isOwner(u) ? [['visitors', '/admin/visitors', 'eye', 'Visitors', 'Who looks at the site, and which pages']] : []),
  ...(books(u) ? [['books', '/admin/books', 'book', 'Books', 'Your Elvynix library: readers, links and sales']] : []),
  ['library', '/admin/library', 'folder', 'Library', 'Guides, documents and your duties'],
  ['assistant', '/admin/assistant', 'spark', 'Assistant', 'Writes emails, posts and replies'],
  ...(T.isOwner(u) ? [['team', '/admin/team', 'team', 'Team & routing', 'People, and who gets what']] : []),
  ...(signs(u) ? [['signature', '/admin/signature', 'sign', 'My signature', 'For letters and agreements you sign']] : []),
  ['settings', '/admin/settings', 'gear', 'My settings', 'Name, signature, alerts, password']
];

const brand = html`<a class="p-brand" href="/admin"><img src="/img/leaf.svg" alt="" width="26" height="26">Maple Journey</a>`;
const bell = (u, on) => html`<a href="/admin/notifications" data-tour="alerts" class="p-bell ${on ? 'on' : ''}" aria-label="Alerts${u.unread ? ', ' + u.unread + ' unread' : ''}">${ic('bell')}<span class="p-n" data-unread ${u.unread ? '' : raw('hidden')}>${badge(u.unread)}</span></a>`;
const topbar = (u, active = '') => html`<div class="p-top">${brand}${bell(u, active === 'notes')}</div>`;
const callBanner = html`<a class="su-banner" id="su-banner" href="/admin/setup" hidden><span class="p-ic" aria-hidden="true">${ic('ring')}</span><span><b>Get calls on your phone</b><small>It rings like a normal call, even when the portal is closed</small></span><span class="su-banner-go">Set up</span></a>`;

// full: the page draws its own top (Today). Every other page gets the small bar with the bell, and a margin around it.
function shell({ title, body, user, active = '', hello = false, page = '', full = false }) {
  const item = ([key, href, icon, name, , n]) => html`<a href="${href}" ${key === 'library' ? raw('data-tour="library"') : ''} ${active === key ? raw('aria-current="page"') : ''}>${ic(icon)}<span>${name}</span>${n ? html`<em class="p-n">${badge(n)}</em>` : ''}</a>`;
  const tab = (key, href, icon, name, n, on) => html`<a href="${href}" ${on ? raw('aria-current="page"') : ''}>${ic(icon)}<span>${name}</span>${n ? html`<em class="p-n">${n > 9 ? '9+' : String(n)}</em>` : ''}</a>`;
  return html`<!doctype html><html lang="en"><head>${HEAD(title)}</head>
<body class="admin mjp ${user ? 'p-in' : ''}" data-page="${page || active}">${user && (hello || user.hello) ? splash(user) : ''}
${user ? html`<aside class="p-rail">${brand}<nav aria-label="Portal">${daily(user).map(item)}<a href="/admin/notifications" data-tour="alerts" ${active === 'notes' ? raw('aria-current="page"') : ''}>${ic('bell')}<span>Alerts</span><em class="p-n" data-unread ${user.unread ? '' : raw('hidden')}>${badge(user.unread)}</em></a><hr>${rest(user).map(item)}</nav>
<div class="p-me"><i aria-hidden="true">${initials(user.name)}</i><span><b>${user.name}</b>${user.title ? html`<small>${user.title}</small>` : ''}</span><form method="post" action="/admin/logout"><button aria-label="Sign out" title="Sign out">${ic('out')}</button></form></div></aside>` : ''}
<div class="p-col">${full ? '' : user ? topbar(user, active) : html`<div class="p-top">${brand}</div>`}
<main id="main" class="${full ? 'p-full' : 'p-page'}">${user && page !== 'setup' && !full && !T.isHelper(user) ? callBanner : ''}${body}</main></div>
${user ? html`<script>(function(){var c=[].slice.call(document.querySelectorAll('[data-unread]')),base=document.title,seen;try{seen=JSON.parse(localStorage.getItem('mj-seen')||'[]')}catch(e){seen=[]}
function show(n){c.forEach(function(x){x.textContent=n>99?'99+':n;x.hidden=!n});document.title=(n?'('+n+') ':'')+base;}show(${raw(String(+user.unread || 0))});
var since=Date.now()-5000;function tick(){fetch('/admin/notifications.json',{credentials:'same-origin'}).then(function(r){return r.ok?r.json():null}).then(function(d){if(!d)return;show(d.unread);
if(window.Notification&&Notification.permission==='granted'&&!(function(){try{return localStorage.getItem('mj-push-on')}catch(e){}})()){d.latest.forEach(function(n){if(seen.indexOf(n.id)>-1)return;seen.push(n.id);if(Date.parse(n.created_at)<since)return;var x=new Notification(n.title,{body:n.body,tag:n.id,icon:'/favicon-96.png'});x.onclick=function(){window.focus();location.href='/admin/n/'+n.id;};});seen=seen.slice(-200);try{localStorage.setItem('mj-seen',JSON.stringify(seen))}catch(e){}}}).catch(function(){});}
if(window.Notification&&Notification.permission==='granted'){fetch('/admin/notifications.json').then(function(r){return r.json()}).then(function(d){d.latest.forEach(function(n){if(seen.indexOf(n.id)<0)seen.push(n.id)});}).catch(function(){});}
setInterval(tick,30000);document.addEventListener('visibilitychange',function(){if(!document.hidden)tick();});})();</script>
${T.isHelper(user) ? html`<script src="${asset('js/portal-look.js')}" defer></script><script src="${asset('js/portal-push.js')}" defer></script>
<nav class="p-tabs three" aria-label="Portal shortcuts">${tab('jobs', '/admin/jobs', 'job', 'Jobs', 0, active === 'jobs')}${tab('notes', '/admin/notifications', 'bell', 'Alerts', user.unread, active === 'notes')}${tab('settings', '/admin/settings', 'gear', 'Settings', 0, active === 'settings')}</nav>` : html`<meta name="mj-rt" content="${require('../lib/security').sign({ rt: user.email, v: T.pwv(user), exp: Date.now() + 12 * 3600e3 })}">
<script src="${asset('js/portal-look.js')}" defer></script><script src="${asset('js/portal-push.js')}" defer></script><script src="${asset('js/portal-tour.js')}" defer></script><script src="${asset('js/call-quality.js')}" defer></script><script src="${asset('js/portal-phone.js')}" defer></script>
<nav class="p-tabs ${guides(user) ? 'six' : ''}" aria-label="Portal shortcuts">${tab('mine', '/admin', 'today', 'Today', 0, active === 'mine' || active === 'notes')}${guides(user) ? tab('guide', '/admin/guide', 'guide', 'Claude', 0, active === 'guide') : ''}${mails(user) ? tab('mails', '/admin/mails', 'mails', 'Mails', mailN(user), active === 'mails') : tab('all', '/admin?q=', 'leads', 'Leads', 0, active === 'all')}${tab('phone', '/admin/phone', 'phone', 'Phone', 0, active === 'phone')}${tab('quotes', '/admin/quotes', 'money', 'Money', 0, active === 'quotes')}${tab('more', '/admin/more', 'more', 'More', (apps(user) ? +user.apps || 0 : 0) + (+user.jobs || 0) + (+user.bookings || 0), !['mine', 'notes', 'phone', 'quotes', 'mails', 'guide', ...(mails(user) ? [] : ['all'])].includes(active))}</nav>`}` : ''}
</body></html>`;
}

// Signing in and setting a password: the leaf turning slowly in the dark, and the form.
function authShell({ title, body }) {
  return html`<!doctype html><html lang="en"><head>${HEAD(title)}</head>
<body class="admin mjp p-sign"><main class="p-signin" id="main">
<section class="p-art" aria-hidden="true"><canvas id="p-turn" width="720" height="720"></canvas><img src="/img/portal/turn-05.webp" alt="" width="720" height="720"></section>
<section class="p-panel"><a href="/" class="p-brand" aria-label="Maple Journey Technologies, home"><img src="/img/leaf.svg" alt="" width="26" height="26">Maple Journey</a>${body}
<p class="p-foot">Team portal · <a href="/">maplejourney.tech</a></p></section></main>
<script>document.querySelectorAll('[data-reveal]').forEach(function(b){var i=document.getElementById(b.dataset.reveal);b.addEventListener('click',function(){var show=i.type==='password';i.type=show?'text':'password';b.textContent=show?'Hide':'Show';b.setAttribute('aria-pressed',show);i.focus();});});</script>
<script src="${asset('js/portal-look.js')}" defer></script>
</body></html>`;
}

module.exports = { shell, authShell, topbar, callBanner, daily, rest, books, mails, leaf, company };

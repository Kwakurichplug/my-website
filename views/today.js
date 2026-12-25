'use strict';
// The portal's first page: who waits, longest first, with the one to answer now on top. And the list of everyone.
const { html, raw } = require('../lib/html');
const { STATUSES } = require('../lib/store');
const T = require('../lib/team');
const S = require('./portal-shell');
const { ic, label, first, av, mins, span, many, st, waiting, from, digits, none, leaf } = require('./portal-kit');

const nameOf = e => { const u = T.byEmail(e); return u ? u.name : (e || 'Unassigned'); };
const said = l => String(l.description || (l.needs || []).join(', ') || '').replace(/\s+/g, ' ').trim();
const notice = (f, bad) => f ? html`<p class="notice ${bad ? 'bad' : ''}" role="${bad ? 'alert' : 'status'}">${f}</p>` : '';
const wait = l => html`<span class="p-late ${T.isOverdue(l) ? '' : 'ok'}">Waiting ${span(mins(l.created_at), true)}</span>`;

function mailBanner(user) {
  if (require('../lib/mail').sharedMode()) return '';
  const P = require('../lib/smtp-pool'), s = P.status();
  if (!P.configured()) return notice('Email is not set up, so nobody is notified about new leads.', true);
  if (s && s.length && s.every(x => x[1] === 'fail')) return notice(`Email is not working: every mailbox failed to log in (${s.map(x => x[0]).join(', ')}). New leads are saved here but nobody is emailed.`, true);
  if (user.mailbox && P.mailboxStatus(user.mailbox) === 'missing') return notice(`Your mailbox ${user.mailbox} isn’t connected yet, so your replies go out from ${(P.accounts()[0] || {}).user || 'the shared address'} under your name. Customers’ replies still come to you.`);
  if (user.mailbox && P.mailboxStatus(user.mailbox) === 'fail') return notice(`Your mailbox ${user.mailbox} can’t log in. Check its password in Railway (SMTP_PASS_${first(user.name).toUpperCase()}). Replies go out from the shared address until it’s fixed.`, true);
  return '';
}
const nudge = html`<div class="push-nudge" id="push-nudge" hidden><span class="p-ic" aria-hidden="true">${ic('bell')}</span><p data-nudge-text></p><a class="btn btn-sm" href="/admin/notifications">Turn on</a><button type="button" class="linkish" data-nudge-close aria-label="Dismiss">Not now</button></div>`;
const dev = kind => kind === 'file' ? notice('Development mode: data is saved to a local file.', true) : '';

// One person in a list. On a phone: who, what they said, how long. A wide screen shows the rest in columns.
const row = (l, { all = false } = {}) => { const w = waiting(l), who = l.assigned_to ? first(nameOf(l.assigned_to)) : 'Nobody yet';
  return html`<li class="${T.isOverdue(l) ? 'overdue' : ''}"><a href="/admin/leads/${l.id}">${av(l.name)}<b>${l.name}${l.company || l.agency_name ? html`<small>, ${l.company || l.agency_name}</small>` : ''}</b><span class="t">${span(mins(l.created_at))}</span><span class="s">${said(l) || from(l)}</span><span class="k">${from(l)}${l.country ? html`<small>${l.country}</small>` : ''}</span><span class="r">${l.ref || ''}</span>${all ? html`<span class="who">${who}</span>` : ''}${T.isOverdue(l) ? html`<span class="p-st OVERDUE">Overdue</span>` : w && !all ? html`<span class="p-st NEW">New</span>` : st(l.status)}</a></li>`; };
const sec = (h, inner, link = '', tour = '') => html`<section class="p-sec" ${tour ? raw(`data-tour="${tour}"`) : ''}><h2>${h}${link}</h2><ul class="p-rows">${inner}</ul></section>`;

// ---------- today ----------
const words = ['No one', 'One person', 'Two people', 'Three people', 'Four people', 'Five people', 'Six people', 'Seven people', 'Eight people', 'Nine people'];
const head = n => `${n < 10 ? words[n] : n + ' people'} ${n === 1 ? 'is' : 'are'} waiting`;

// The person to answer now. WhatsApp opens with the words filled in; nothing goes out until they press send there.
function focus(l, user) {
  const wa = digits(l.phone), hi = l.type === 'CALL' ? `Hi ${first(l.name)}, this is ${first(user.name)} from Maple Journey. Sorry we missed your call. When is a good time to talk?` : `Hi ${first(l.name)}, this is ${first(user.name)} from Maple Journey. Thank you for writing to us. When is a good time to talk?`;
  const answer = html`<a class="btn p-main" href="/admin/leads/${l.id}#reply">${ic('mails')}Answer by email</a>`, call = wa ? html`<a class="btn p-line" href="tel:+${wa}" data-reach>${ic('phone')}Call</a>` : '';
  const write = wa ? html`<a class="btn ${l.email ? 'p-line' : 'p-main'}" href="https://wa.me/${wa}?text=${encodeURIComponent(hi)}" rel="noopener" data-reach>${ic('chat')}WhatsApp</a>` : '';
  return html`<article class="p-focus" id="p-focus" data-tour="next"><header><div><h2><a href="/admin/leads/${l.id}">${l.name}</a></h2><p class="src">${[from(l), l.company || l.agency_name, l.country].filter(Boolean).join(', ')}</p></div>${wait(l)}</header>
<p class="said">${said(l) || 'They left no message.'}</p>
<div class="p-acts ${wa && l.email ? 'three' : ''}">${l.email ? html`${answer}${write}${call}` : wa ? html`${write}${call}` : html`<a class="btn p-main" href="/admin/leads/${l.id}">Open</a>`}</div>
<div class="p-rang" hidden><p>Did you reach ${first(l.name)}?</p><button type="button" class="btn p-main btn-sm" data-yes>Yes</button><button type="button" class="btn p-line btn-sm" data-no>Not yet</button></div>
<div class="p-more"><form method="post" action="/admin/leads/${l.id}/status" data-done="${l.name} has an answer."><button name="status" value="CONTACTED">I’ve answered them</button></form><a href="/admin/leads/${l.id}#give">Give to someone</a><form method="post" action="/admin/leads/${l.id}/spam" onsubmit="return confirm('Move this to Spam? Nobody will be alerted about it again.')"><button>Spam</button></form><a class="open" href="/admin/leads/${l.id}">Open</a></div></article>`;
}

function alsoToday(user, a) {
  const l = [], add = (cls, href, i, b, s, t = '') => l.push(html`<li><a class="${cls}" href="${href}"><span class="p-ic">${ic(i)}</span><b>${b}</b><span class="t">${t}</span><span class="s">${s}</span></a></li>`);
  const by = k => a.quotes.filter(q => q.kind === k), days = d => span(mins(d + 'T12:00:00Z'));
  for (const v of a.voice.slice(0, 2)) add('hot', '/admin/phone?f=voicemail&vm=' + v.id, 'mic', `${v.name} left a voice message`, v.said || 'Listen, then call them back.', span(mins(v.at)));
  if (a.voice.length > 2) add('hot', '/admin/phone?f=voicemail', 'mic', `${a.voice.length - 2} more voice ${a.voice.length === 3 ? 'message' : 'messages'}`, 'Nobody has listened yet.');
  for (const q of by('paid').slice(0, 2)) add('ok', '/admin/quotes/' + q.id, 'money', `${q.name} says they paid`, `${q.sum}. Check your account, then mark it paid.`, q.at ? span(mins(q.at)) : '');
  for (const q of by('late').slice(0, 2)) add('hot', '/admin/quotes/' + q.id, 'money', `${q.name}’s payment is late`, `${q.sum}, due ${days(q.due)} ago.`);
  if (a.price) add('hot', '/admin/quotes', 'pen', many(a.price, 'price to write', 'prices to write'), 'A client waits for a proposal.');
  const m = user.mails, n = m ? m.unread + m.web : 0; if (n) add('', '/admin/mails', 'mails', many(n, 'new message in Mails', 'new messages in Mails'), 'Email to info@ and from the website.');
  const j = user.journey; if (j && j.waiting) add(j.late ? 'hot' : '', '/admin/journey', 'plane', j.late ? many(j.late, 'Journey client is late', 'Journey clients are late') : `${many(j.waiting, 'Journey client waits', 'Journey clients wait')} for the team`, j.late ? `${j.waiting} waiting for the team in all. Opens the Journey portal.` : 'Opens the Journey portal.');
  for (const q of by('seen').slice(0, 2)) add('', '/admin/quotes/' + q.id, 'eye', `${q.name} opened the proposal`, `${q.sum}. A short follow-up helps.`, q.at ? span(mins(q.at)) : '');
  return l.length ? sec('Also today', l.slice(0, 7)) : '';
}

function today({ rows, stats, user, storeKind, flash, spamN, also, guide }) {
  const own = T.isOwner(user), day = new Date().toISOString().slice(0, 10), w = rows.filter(waiting).sort((a, b) => a.created_at < b.created_at ? -1 : 1), n = w.length;
  const done = rows.filter(l => String(l.first_reply_at || '').slice(0, 10) === day).length, moving = rows.filter(l => ['CONTACTED', 'CALL_BOOKED', 'PROPOSAL_SENT'].includes(l.status)), extra = alsoToday(user, also || { voice: [], quotes: [], price: 0 });
  const mineAll = html`<a href="/admin?q=">All ${rows.length ? 'of mine' : ''}</a>`, seg = own ? html`<div class="p-seg" role="group" aria-label="Whose messages"><span aria-current="true">Mine ${String(n)}</span><a href="/admin?view=all&status=NEW">Everyone’s</a></div>` : '';
  const notes = html`<div class="p-notes">${S.callBanner}${guide || ''}${notice(flash)}${nudge}${mailBanner(user)}${dev(storeKind)}</div>`;
  const next = w.slice(1, 5), more = n - 1 - next.length, inProgress = moving.length ? sec('In progress', html`${moving.slice(0, 5).map(l => row(l))}${moving.length > 5 ? html`<li><a class="p-extra" href="/admin?q=">${String(moving.length - 5)} more ${ic('go')}</a></li>` : ''}`, next.length ? '' : mineAll) : '';
  const month = new Date(Date.now() - 30 * 864e5).toISOString(), wonL = rows.filter(l => l.status === 'WON' && String(l.updated_at || l.created_at) > month).sort((x, y) => String(y.updated_at || y.created_at) < String(x.updated_at || x.created_at) ? -1 : 1), won = wonL.length ? sec('Won this month', wonL.slice(0, 3).map(l => row(l))) : '';
  const hello = html`<span id="adm-greet">Hello</span>, ${first(user.name)}`;
  const greet = raw(`<script>(function(){var h=new Date().getHours();document.getElementById('adm-greet').textContent=h<5?'Good evening':h<12?'Good morning':h<17?'Good afternoon':'Good evening'})()</script>`);
  const sky = n ? html`<header class="p-sky">${S.topbar(user)}${leaf(n)}<div class="p-say" data-tour="greet"><p class="hi">${hello}</p><h1>${head(n)}</h1><p class="did">${done ? many(done, 'person', 'people') + ' answered today' : 'The longest wait comes first'}</p></div>${seg}${greet}</header>`
    : html`<header class="p-sky done">${S.topbar(user)}<div class="p-clear"><img src="/img/portal/leaf-lit.webp" alt="" width="300" height="300"><div class="p-say" data-tour="greet"><p class="hi">${hello}</p><h1>${rows.length ? 'Everyone has an answer.' : 'Nobody has written yet.'}</h1><p class="did">${stats.week ? `${many(stats.week, 'person', 'people')} wrote in the last 7 days. ` : ''}New messages show up here by themselves.</p>${seg}</div></div>${greet}</header>`;
  return S.shell({ title: 'Today', user, active: 'mine', full: true, body: html`${sky}<div class="p-split"><div class="p-one">${n ? html`<div class="p-deck ${n === 1 ? 'last' : ''}">${focus(w[0], user)}</div>` : ''}${notes}
${next.length ? sec('Next', html`${next.map(l => row(l))}${more ? html`<li><a class="p-extra" href="/admin?status=NEW">${String(more)} more waiting ${ic('go')}</a></li>` : ''}`, mineAll, 'list') : ''}
<div class="p-side1">${extra}</div>${inProgress}${won}${own && spamN ? html`<p class="p-quiet"><a href="/admin?view=spam">Spam, ${String(spamN)} held back</a></p>` : ''}</div>${extra ? html`<aside class="p-two">${extra}</aside>` : ''}</div>` });
}

// ---------- everyone ----------
function list({ rows, stats, view, status, q, who, user, storeKind, flash, spamN = 0 }) {
  const own = T.isOwner(user), all = view === 'all', people = T.active(), n = k => stats.byStatus[k] || 0;
  const to = k => '/admin?' + [all ? 'view=all' : '', k ? 'status=' + k : all ? '' : 'q=', who && all ? 'who=' + encodeURIComponent(who) : ''].filter(Boolean).join('&');
  if (view === 'spam') return S.shell({ title: 'Spam', user, active: 'all', body: html`<p class="p-back"><a href="/admin?view=all">${ic('back')}Leads</a></p><h1 class="p-h">Spam</h1><p class="p-sub">Caught by the spam filter: fake “Google index” offers, SEO pitches and lookalike senders. Nobody was alerted and no reply was sent. Open one and tap <b>Not spam</b> if it’s real.</p>${notice(flash)}${rows.length ? html`<ul class="p-rows wide" data-tour="list">${rows.map(l => row(l))}</ul>` : none('tick', 'No spam.', 'Anything that looks wrong waits here.')}` });
  const seg = (k, t, c) => html`<a href="${to(k)}" ${k === (status || '') ? raw('aria-current="true"') : ''}>${t} <i>${String(c || 0)}</i></a>`;
  return S.shell({ title: 'Leads', user, active: 'all', body: html`<div class="p-ph"><div><h1 class="p-h" data-tour="greet">${all ? 'Leads' : 'My people'}</h1><p class="p-sub">${all ? 'Everyone who wrote or called, from every form.' : 'Everyone who is yours to look after.'}</p></div>${own ? html`<div class="p-seg light" role="group" aria-label="Whose leads">${all ? html`<a href="/admin?q=">Mine</a><span aria-current="true">Everyone’s</span>` : html`<span aria-current="true">Mine</span><a href="/admin?view=all">Everyone’s</a>`}</div>` : ''}</div>
${notice(flash)}${dev(storeKind)}
<form method="get" action="/admin" class="p-find" role="search">${all ? html`<input type="hidden" name="view" value="all">` : ''}<div class="p-q"><label class="sr-only" for="q">Search</label>${ic('search')}<input type="search" id="q" name="q" value="${q || ''}" placeholder="Name, email, company, country or MJ number" enterkeyhint="search"></div><select id="status" name="status" aria-label="How far along"><option value="">Any step</option>${STATUSES.map(s => html`<option value="${s}" ${s === status ? raw('selected') : ''}>${label(s)}</option>`)}</select>${all ? html`<select id="who" name="who" aria-label="Looked after by"><option value="">Everyone</option>${people.map(u => html`<option value="${u.email}" ${u.email === who ? raw('selected') : ''}>${u.name}</option>`)}<option value="none" ${who === 'none' ? raw('selected') : ''}>Nobody yet</option></select>` : ''}<button class="btn p-main" type="submit">Search</button></form>
<nav class="p-segs" aria-label="How far along" data-tour="chips">${seg('', 'All', stats.total)}${['NEW', 'CONTACTED', 'CALL_BOOKED', 'PROPOSAL_SENT', 'WON', 'LOST'].map(k => seg(k, label(k), n(k)))}${own && spamN ? html`<a href="/admin?view=spam">Spam <i>${String(spamN)}</i></a>` : ''}</nav>
${rows.length ? html`<ul class="p-rows wide ${all ? 'team' : ''}" data-tour="list">${rows.map(l => row(l, { all }))}</ul>` : q ? none('search', 'No one by that name.', 'Try a shorter word, a country or an email.', html`<a class="btn p-line" href="${to('')}">Show everyone</a>`) : none('tick', status ? 'No one at this step.' : 'No one here yet.', 'New people show up here by themselves.')}
${own ? html`<p class="p-quiet"><a href="/admin/leads.csv">${ic('down')}Export CSV</a></p>` : ''}` });
}

module.exports = a => a.view === 'mine' && !a.status && a.q === undefined ? today(a) : list(a);

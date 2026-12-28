'use strict';
// The 2027 promotion inside Maple Journey Mails: applications to read, the answers, and the people who want to hear when it opens.
const { html, raw } = require('../lib/html');
const { asset } = require('../lib/assets');
const C = require('../content/starts');
const L = require('../lib/starts');
const T = require('../lib/team');
const { KEEP } = require('../lib/store-starts');
const { ic, first, av, mins, span, digits, none, back, many } = require('./portal-kit');
const A = () => require('./admin');

const HOME = '/admin/mails?f=starts';
const TABS = [['read', 'To read'], ['yes', 'Yes'], ['no', 'Not this time'], ['list', 'Want to hear']];
const day = iso => new Date(iso).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', timeZone: 'Africa/Accra' });
const page = o => A().shell({ active: 'mails', page: 'mails', ...o, body: html`<link rel="stylesheet" href="${asset('css/mails.css')}"><div class="mm">${o.body}</div><script src="${asset('js/mails.js')}" defer></script>` });
const notice = (f, e) => html`${f ? html`<p class="notice" role="status">${f}</p>` : ''}${e ? html`<p class="notice bad" role="alert">${e}</p>` : ''}`;
const answer = r => r.sent.yes || r.sent.no ? `Answer sent ${day(r.sent.yes || r.sent.no)}` : r.queue === r.stage ? 'Answer is going out' : r.sent.failed ? 'The email didn’t go out' : 'Not told yet';

// One line above the emails to answer, however many applications there are.
const gathered = c => c && c.read ? html`<ul class="mm-list ms-all"><li class="new"><a href="${HOME}"><span class="mm-av mm-t2" aria-hidden="true">100</span><span class="mm-in"><span class="mm-top"><b>${C.NAME}</b><time datetime="${c.oldest}" data-t="${c.oldest}">${day(c.oldest)}</time></span><span class="mm-sub">${many(c.read, 'application to read', 'applications to read')}</span><span class="mm-snip">The oldest came in ${span(mins(c.oldest))} ago.</span></span></a></li></ul>` : '';

const send = (what, label, sure, why) => html`<form method="post" action="/admin/mails/starts/send" class="ms-send" data-sure="${sure}"><input type="hidden" name="what" value="${what}"><button class="btn btn-primary btn-sm">${label}</button><p class="hint">${why}</p></form>`;
function bar(tab, c, main) {
  const going = c.going ? html`<p class="hint" role="status">${many(c.going, 'email is', 'emails are')} on the way, about 16 a minute.</p>` : '';
  if (tab === 'yes' || tab === 'no') return html`<p class="ms-sum"><b>${c.yes} of ${C.PLACES}</b> places given.</p>${c.to_answer ? main ? send('answers', `Send ${many(c.to_answer, 'answer')}`, `Send the answer to ${many(c.to_answer, 'person', 'people')} now? You can’t take it back.`, 'Everyone under Yes and Not this time who hasn’t been told yet gets their answer by email.') : html`<p class="hint">${many(c.to_answer, 'person hasn’t', 'people haven’t')} been told yet. ${first((T.owner() || {}).name || 'The Team Lead')} sends the answers.</p>` : ''}${going}`;
  if (tab === 'list') return html`<p class="ms-sum"><b>${c.list}</b> ${c.list === 1 ? 'person wants' : 'people want'} to hear when it opens.</p>${c.to_tell ? C.stage() !== 'open' ? html`<p class="hint">Once applications are open, you can tell them all from here.</p>` : main ? send('open', `Tell ${many(c.to_tell, 'person', 'people')} it’s open`, `Email ${many(c.to_tell, 'person', 'people')} that applications are open?`, `One short email each. The list then deletes itself after ${KEEP.told} days.`) : '' : ''}${going}`;
  return html`<p class="hint">Oldest first. Nobody is told anything until the answers are sent.</p>`;
}
function list({ user, tab, items, c, main, flash, error }) {
  const none1 = { read: ['tick', 'All read', 'New applications show up here by themselves.'], yes: ['tick', 'No yes yet', 'Open an application and tap Give a place.'], no: ['tick', 'Nobody here', 'Applications you say no to show here.'], list: ['tick', 'Nobody yet', 'People who leave an email on the page show here.'] }[tab];
  const row = r => html`<li><a href="/admin/mails/starts/${r.id}">${av(r.name)}<b>${r.name}${r.place ? html`<small>, ${r.place}</small>` : ''}</b><span class="t">${tab === 'yes' || tab === 'no' ? answer(r) : span(mins(r.created_at))}</span><span class="s">${r.kind === 'list' ? r.email : html`${r.talents[0]}${r.talents.length > 1 ? ' +' + (r.talents.length - 1) : ''}. ${r.idea.replace(/\s+/g, ' ')}`}</span></a></li>`;
  return page({ title: C.NAME, user, body: html`${back('/admin/mails', 'Mails')}<h1 class="adm-h1">${C.NAME}</h1><p class="muted">Applications from maplejourney.tech${C.PATH}</p>${notice(flash, error)}
<nav class="p-segs" aria-label="Which people">${TABS.map(([k, t]) => html`<a href="${HOME}${k === 'read' ? '' : '&t=' + k}" ${k === tab ? raw('aria-current="page"') : ''}>${t}<i>${String(c[k])}</i></a>`)}</nav>
<div class="ms-bar">${bar(tab, c, main)}${c.failed && main ? html`<p class="notice bad">${many(c.failed, 'email', 'emails')} couldn’t be sent. The address may be wrong.</p>` : ''}</div>
${items.length ? html`<ul class="p-rows">${items.map(row)}</ul>${items.length >= 200 ? html`<p class="hint">The first 200 are shown.</p>` : ''}` : none(...none1)}` });
}

const short = l => { try { const u = new URL(l), s = u.host + (u.pathname + u.search).replace(/\/$/, ''); return s.length > 60 ? s.slice(0, 58) + '…' : s; } catch { return l; } };
function one({ user, r, c, photos = [], flash, error }) {
  const wa = digits(r.phone), told = r.sent.yes || r.sent.no || ['yes', 'no'].includes(r.queue), at = { yes: 'yes', no: 'no' }[r.stage], tab = r.kind === 'list' ? '&t=list' : at ? '&t=' + at : '';
  const act = (a, label, cls, extra = '') => html`<form method="post" action="/admin/mails/starts/${r.id}/${a}" ${raw(extra)}><button class="btn ${cls}">${label}</button></form>`;
  return page({ title: r.name, user, body: html`${back(HOME + tab, C.NAME)}${notice(flash, error)}
<header class="p-nm">${av(r.name, true)}<div><h1>${r.name}</h1><p>${[r.place, r.ref].filter(Boolean).join(' · ')}</p></div></header>
${r.kind === 'list' ? html`<p><b>${r.email}</b></p><p class="muted">${r.sent.open ? `Told it’s open ${day(r.sent.open)}.` : 'Wants to hear when it opens.'}</p>` : html`
<div class="ms-tags">${r.talents.map(t => html`<span class="mm-tag">${t}</span>`)}<span class="mm-tag">${L.SO_FAR[r.so_far] || ''}</span></div>
<div class="card ms-idea"><h2>Wants to start</h2><p>${r.idea}</p>${r.links.length ? html`<h2>Their posts</h2>${r.links.map(l => html`<p><a href="${l}" target="_blank" rel="noopener noreferrer nofollow">${short(l)}</a></p>`)}<p><small>They open other websites. Don’t type a password there.</small></p>` : ''}</div>
${photos.length ? html`<div class="ms-pics"><h2>${many(photos.length, 'picture')} of their work</h2><ul>${photos.map((p, i) => html`<li><a href="/admin/mails/starts/${r.id}/photo/${p}" target="_blank" rel="noopener"><img src="/admin/mails/starts/${r.id}/photo/${p}" alt="Picture ${i + 1} from ${r.name}" loading="lazy"></a></li>`)}</ul><p class="hint">For choosing only. Ask them before you show one to anyone else.</p></div>` : ''}
<p class="ms-who">Write to: <a href="mailto:${r.email}?subject=${encodeURIComponent(`${C.NAME} [${r.ref}]`)}">${r.email}</a>${wa ? html`, <a href="https://wa.me/${wa}" rel="noopener">WhatsApp ${r.phone}</a>` : ''}</p>${L.LIKES[r.likes] ? html`<p class="ms-who">Likes the look of: <b>${L.LIKES[r.likes]}</b></p>` : ''}
${told ? html`<p class="ms-sum"><b>${r.stage === 'yes' ? 'Got a place.' : 'Not this time.'}</b> ${answer(r)}.</p>` : html`<div class="ms-acts">${act('yes', 'Give a place', r.stage === 'yes' ? 'btn-primary' : 'btn-outline')}${act('no', 'Not this time', r.stage === 'no' ? 'btn-primary' : 'btn-outline')}${r.stage === 'read' ? '' : act('read', 'Back to To read', 'btn-outline')}</div>
<p class="hint">${r.stage === 'read' ? `${c.yes} of ${C.PLACES} places given so far.` : `${first(r.decided_by || 'Someone')} chose “${r.stage === 'yes' ? 'Give a place' : 'Not this time'}”.`} They hear nothing until the answers are sent.</p>`}`}
<div class="ms-del">${act('remove', 'Delete for good', 'btn-outline btn-sm', 'data-sure="Delete this person’s details for good? It can’t be undone."')}</div>` });
}
module.exports = { list, one, gathered, HOME, TABS };

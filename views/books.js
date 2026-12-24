'use strict';
// "Books": the main owner's page for the Elvynix library at /library. Its numbers, readers and links come from the library's
// own server each time the page opens; nothing about a reader is kept or logged here.
const { html, raw } = require('../lib/html');
const { chart, dayLabel, fmtN } = require('./visitors');
const A = () => require('./admin');

const date = (iso, time) => { try { return new Date(iso).toLocaleString('en-US', { month: 'short', day: 'numeric', ...(new Date(iso).getFullYear() === new Date().getFullYear() && !time ? {} : { year: 'numeric' }), ...(time ? { hour: 'numeric', minute: '2-digit' } : {}), timeZone: 'America/Toronto' }); } catch { return ''; } };
const money = c => 'CA$' + (c / 100).toFixed(2);
const s = (n, one, many = one + 's') => `${fmtN(n)} ${n === 1 ? one : many}`;
const cameBy = (via, n) => { const l = ((n && n.links) || []).find(x => x.url.toLowerCase().endsWith('/' + via)); return l ? l.name : 'The library'; };

function page({ user, n, readers, find = '', flash, error }) {
  const top = html`<div class="sec-head" style="margin-bottom:16px"><div class="stack" style="gap:4px"><h1 class="adm-h1">Books</h1><p class="muted" style="margin:0">Your Elvynix library. Only your own sign-in can see this page.</p></div>
${n && n.code ? html`<p class="vz-live"><span></span><b style="font-size:15px">${n.code.code}</b>&nbsp;opens the books free${n.code.ends ? ' until ' + date(Date.parse(n.code.ends) - 1000) : ''}</p>` : ''}</div>
${flash ? html`<p class="notice" role="status" style="margin-bottom:16px">${flash}</p>` : ''}${error ? html`<p class="notice bad" role="alert" style="margin-bottom:16px">${error}</p>` : ''}`;
  if (!n || !readers) return A().shell({ title: 'Books', user, active: 'books', page: 'books', body: html`${top}<section class="card vz-card"><h2>The library isn’t answering right now</h2><p style="margin:0 0 14px">Its numbers and readers are safe on its own disk. Please open this page again in a minute.</p><a class="btn btn-outline btn-sm" href="/admin/books">Try again</a></section>` });
  const sum = k => n.days.reduce((a, d) => a + (d[k] || 0), 0), now = n.days.find(d => d.day === n.today) || {}, today = k => fmtN(now[k] || 0) + ' today';
  const C = chart(n.days.map(d => ({ d: d.day, u: d.visits, v: d.gifts })), ['visit', 'gift opened'], Date.parse(n.today + 'T12:00:00Z')); C.svg = C.svg.replace(/gift openeds/g, 'gifts opened');
  const all = Object.fromEntries(n.days.map(d => [d.day, d])), word = find.trim().toLowerCase(), hits = word ? readers.filter(r => (r.name + ' ' + r.email).toLowerCase().includes(word)) : readers, shown = hits.slice(0, 200);
  const sales = n.sales === 'open' ? 'Card sales are open.' : n.sales === 'practice' ? 'Card sales are in practice mode, so no real money moves.' : 'Card sales aren’t open yet.';
  const reader = r => html`<li><div class="bk-who"><b>${r.name}</b><a href="mailto:${r.email}">${r.email}</a></div>
<dl><div><dt>Joined</dt><dd>${date(r.joined)}</dd></div><div><dt>Books</dt><dd>${r.books.join(', ')}</dd></div><div><dt>Came by</dt><dd>${cameBy(r.via, n)}</dd></div><div><dt>New-book emails</dt><dd>${r.news ? 'Yes, since ' + date(r.news) : 'No'}</dd></div><div><dt>Opened our email</dt><dd>${r.seen ? date(r.seen) : 'Not yet'}</dd></div></dl>
<form method="post" action="/admin/books/remove" onsubmit="return confirm('Delete this reader’s name and email? Their books stay open, and this can’t be undone.')"><input type="hidden" name="id" value="${String(r.id)}"><button class="bk-x">Remove</button></form></li>`;
  return A().shell({ title: 'Books', user, active: 'books', page: 'books', body: html`${top}
<div class="vz-kpis">
<div><span>Readers</span><b>${fmtN(n.readers)}</b><small>${today('joined')}</small></div>
<div><span>Gifts opened</span><b>${fmtN(sum('gifts'))}</b><small>${today('gifts')}</small></div>
<div><span>Visits</span><b>${fmtN(sum('visits'))}</b><small>${today('visits')}</small></div>
<div><span>Downloads</span><b>${fmtN(sum('files'))}</b><small>${today('files')}</small></div>
</div>

<section class="card vz-card"><h2>Links to share</h2><ul class="bk-links">${n.links.map(l => html`<li><div><b>${l.name}</b><a href="${l.url}" target="_blank" rel="noopener">${l.url.replace(/^https:\/\//, '')}</a><small>Opened ${s(l.opens, 'time')} · ${s(l.joined, 'reader')} joined</small></div><button type="button" class="btn btn-outline btn-sm" data-copy="${l.url}">Copy</button></li>`)}</ul></section>

<section class="card vz-card"><h2>Visits per day <span class="muted">· last 30 days</span></h2>
<div class="vz-wrap">${raw(C.svg)}<div class="vz-tip" id="vz-tip" hidden></div></div>
<details class="vz-table"><summary>Show as a table</summary><div class="bk-scroll"><table><thead><tr><th>Day</th><th>Visits</th><th>Gifts</th><th>Joined</th><th>Sold</th><th>Downloads</th></tr></thead><tbody>${C.days.slice().reverse().map(({ d }) => { const x = all[d] || {}; return html`<tr><td>${dayLabel(d)}</td><td>${fmtN(x.visits)}</td><td>${fmtN(x.gifts)}</td><td>${fmtN(x.joined)}</td><td>${fmtN(x.sold)}</td><td>${fmtN(x.files)}</td></tr>`; })}</tbody></table></div></details></section>

<section class="card vz-card"><h2>Each book</h2><div class="bk-scroll"><table class="vz-pages"><thead><tr><th>Book</th><th>PDF</th><th>E-book</th><th>Sold</th></tr></thead><tbody>${n.books.map(b => html`<tr><td><b>${b.title}</b></td><td>${fmtN(b.pdf)}</td><td>${fmtN(b.epub)}</td><td>${fmtN(b.sold)}</td></tr>`)}</tbody></table></div>
<p class="muted" style="margin:12px 0 0;font-size:14px">PDF and e-book show how many times each was downloaded. ${sales}${n.earned ? ` ${money(n.earned)} in sales so far, before Stripe’s fees.` : ''}</p></section>

<section class="card vz-card" id="readers"><div class="bk-head"><h2>Readers <span class="muted">· ${fmtN(n.readers)} on the list, ${fmtN(n.news)} want new-book emails</span></h2>${readers.length ? html`<a class="btn btn-outline btn-sm" href="/admin/books/readers.csv" download>Download the list</a>` : ''}</div>
${readers.length > 8 || word ? html`<form method="get" action="/admin/books#readers" class="bk-find"><label class="sr-only" for="bk-q">Find a reader</label><input id="bk-q" type="search" name="q" value="${find}" placeholder="Find a name or email" maxlength="80"><button class="btn btn-outline btn-sm">Find</button></form>` : ''}
${shown.length ? html`<ul class="bk-readers">${shown.map(reader)}</ul>` : html`<p class="muted vz-empty">${word ? 'Nobody on the list matches that.' : 'Nobody has joined yet. Readers appear here as soon as they open the books with their first name and email.'}</p>`}
${hits.length > shown.length ? html`<p class="muted" style="margin:12px 0 0;font-size:14px">Showing the newest ${fmtN(shown.length)}. The download has everyone.</p>` : ''}
<p class="muted" style="margin:14px 0 0;font-size:14px">Readers who opened the books before December 24 aren’t listed, because we didn’t ask for their details then. Each reader said yes to being on this list. Email them about new books only if theirs says yes.</p></section>

<section class="card vz-card"><h2>Emails to readers</h2><p style="margin:0">${n.mail === 'on' ? `On. Each new reader gets their own link from info@maplejourney.tech.${n.waiting ? ` ${s(n.waiting, 'email')} waiting to go.` : ''}` : n.mail === 'paused' ? 'Paused, because the info@maplejourney.tech mailbox didn’t let us in. The library tries again by itself every 10 minutes, and no email is lost.' : 'Off for now. Readers still get their books right away and can copy their own link.'}</p></section>
<script>(function(){var tip=document.getElementById('vz-tip'),wrap=document.querySelector('.vz-wrap');
document.querySelectorAll('.vz-bar').forEach(function(g){function show(e){var r=wrap.getBoundingClientRect();tip.textContent=g.getAttribute('data-tip');tip.hidden=false;tip.style.left=Math.min(r.width-210,Math.max(0,e.clientX-r.left-60))+'px';tip.style.top=(e.clientY-r.top-44)+'px'}
g.addEventListener('mousemove',show);g.addEventListener('click',show);g.addEventListener('mouseenter',function(){g.classList.add('on')});g.addEventListener('mouseleave',function(){tip.hidden=true;g.classList.remove('on')})});
document.querySelectorAll('[data-copy]').forEach(function(b){b.addEventListener('click',function(){var t=b.getAttribute('data-copy'),ok=function(){b.textContent='Copied';setTimeout(function(){b.textContent='Copy'},1800)};
(navigator.clipboard?navigator.clipboard.writeText(t):Promise.reject()).then(ok).catch(function(){window.prompt('Copy this link',t)})})});})();</script>` });
}

// The list as a spreadsheet. A cell that a spreadsheet would run as a formula is kept as plain text.
const cell = v => { let t = String(v ?? '').replace(/[\r\n\t]+/g, ' '); if (/^\s*[=+\-@＝＋－＠]/.test(t)) t = "'" + t; return '"' + t.replace(/"/g, '""') + '"'; };
const csv = (readers, n) => '\ufeff' + [['First name', 'Email', 'Joined', 'Books opened', 'Came by', 'Wants new-book emails', 'Said yes to them on', 'Opened our email on'], ...readers.map(r => [r.name, r.email, date(r.joined, true), r.books.join('; '), cameBy(r.via, n), r.news ? 'Yes' : 'No', r.news ? date(r.news, true) : '', r.seen ? date(r.seen, true) : ''])].map(r => r.map(cell).join(',')).join('\r\n') + '\r\n';

module.exports = { page, csv };

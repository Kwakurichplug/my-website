'use strict';
// "Our apps": what SurePay, OpusTack Pay, Journey Visa Hub and the others are waiting on a person for (lib/apps.js).
const { html, raw } = require('../lib/html');
const AP = require('../lib/apps');
const T = require('../lib/team');
const A = () => require('./admin');
const first = e => { const u = T.byEmail(e); return u ? String(u.name).split(/\s+/)[0] : ''; };
const btn = (id, what, text, cls) => html`<form method="post" action="/admin/apps/${id}"><input type="hidden" name="do" value="${what}"><button class="btn btn-sm ${cls}" type="submit">${text}</button></form>`;

// On a rush, the ten oldest of each kind: the app itself has the whole list.
const short = l => { const n = {}; return l.filter(r => (n[r.kind] = (n[r.kind] || 0) + 1) <= 10); };

function page({ user, rows, past, flash, drive }) {
  const by = Object.values(rows.reduce((m, r) => ((m[r.app] = m[r.app] || []).push(r), m), {}));
  const open = rows.filter(r => r.state === 'open').length;
  const item = r => html`<li class="ap-item${r.state === 'open' ? '' : ' taken'}"><div class="ap-what"><b>${AP.say(AP.kindOf(r), 1)}</b><small>Waiting ${AP.ago(r.opened_at)}${r.state === 'taken' ? ` · ${r.taken_by === user.email ? 'you have' : (first(r.taken_by) || 'someone') + ' has'} this` : ''}</small></div>
<div class="ap-do">${r.state === 'open' ? btn(r.id, 'take', 'I’ve got this', 'btn-primary') : r.taken_by === user.email ? btn(r.id, 'free', 'Give it back', 'btn-outline') : ''}${btn(r.id, 'done', 'Done', 'btn-outline')}</div></li>`;
  return A().shell({ title: 'Our apps', user, active: 'apps', page: 'apps', body: html`
<style>.ap-list{list-style:none;margin:0;padding:0}.ap-item{display:flex;gap:12px;align-items:center;justify-content:space-between;flex-wrap:wrap;padding:14px 0;border-top:1px solid var(--line,#e6e2dc)}.ap-item:first-child{border-top:0}.ap-what{flex:1 1 220px;min-width:0}.ap-what b,.ap-what small{display:block}.ap-do{display:flex;gap:8px;flex-wrap:wrap}.ap-item.taken .ap-what b{font-weight:500}.ap-head{display:flex;gap:12px;align-items:center;justify-content:space-between;flex-wrap:wrap}</style>
<div class="sec-head" style="margin-bottom:20px"><div class="stack" style="gap:4px"><h1 class="adm-h1">Our apps</h1><p class="muted" style="margin:0">${open ? html`<b class="txt-red">${open}</b> waiting for someone to take ${open === 1 ? 'it' : 'them'}.` : 'Nothing is waiting for a person.'} Customers’ details stay in each app.</p></div></div>
${flash ? html`<p class="notice" role="status" style="margin-bottom:20px">${flash}</p>` : ''}
${by.map(l => { const app = AP.appOf(l[0]); return html`<section class="card" style="margin-bottom:16px"><div class="ap-head"><h2 style="margin:0">${app.name}</h2>${app.open ? html`<a class="btn btn-sm btn-outline" href="${app.open}" target="_blank" rel="noopener">Open ${app.name}</a>` : ''}</div><ul class="ap-list" role="list">${short(l).map(item)}</ul>${l.length > short(l).length ? html`<p class="muted" style="margin:12px 0 0">And ${l.length - short(l).length} more like these, waiting in ${app.name}.</p>` : ''}</section>`; })}
${drive ? html`<section class="card" style="margin-bottom:16px"><div class="ap-head"><h2 style="margin:0">Drivers page</h2><a class="btn btn-sm btn-outline" href="/drive" target="_blank" rel="noopener">Open the page</a></div><p style="margin:0">${drive.sent ? `${drive.sent} application${drive.sent === 1 ? '' : 's'} handed over, the last one ${AP.ago(drive.last)} ago.` : 'No applications yet.'}${drive.failed ? ` ${drive.failed} didn’t get through on the first try.` : ''}</p><p class="muted" style="margin:0">Names and numbers go straight to the hiring team’s portal and aren’t kept here.</p></section>` : ''}
${past.length ? html`<details class="card"><summary><b>Done lately</b></summary><ul class="ap-list" role="list">${past.map(r => html`<li class="ap-item taken"><div class="ap-what"><b>${AP.appOf(r).name}: ${AP.say(AP.kindOf(r), 1)}</b><small>Done ${AP.ago(r.done_at)} ago${r.done_by ? ' by ' + (first(r.done_by) || 'someone') : ' in the app'}</small></div></li>`)}</ul></details>` : ''}` });
}
module.exports = { page };

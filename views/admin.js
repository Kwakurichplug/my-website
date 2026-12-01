'use strict';
const { asset } = require('../lib/assets');
const { html, raw } = require('../lib/html');
const { STATUSES } = require('../lib/store');
const { company } = require('../content/site');

const label = s => s.replace(/_/g, ' ').toLowerCase().replace(/^./, c => c.toUpperCase());
const fmt = iso => { try { return new Date(iso).toLocaleString('en-CA', { dateStyle: 'medium', timeStyle: 'short', timeZone: 'America/Toronto' }); } catch { return iso; } };

function shell({ title, body, user }) {
  return html`<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">
<title>${title} · Admin</title><meta name="robots" content="noindex, nofollow"><link rel="icon" href="/favicon.ico">

<link rel="stylesheet" href="${asset('css/site.css')}"></head>
<body class="admin">
<div class="adm-bar"><div class="wrap"><a class="brand" href="/admin" style="color:#fff;gap:14px"><img src="/img/logo-white.svg" alt="${company.name}" width="140" height="38"><span style="font-size:15px;font-weight:600;color:#C9CDD4">Admin</span></a>
${user ? html`<form method="post" action="/admin/logout" style="display:flex;gap:16px;align-items:center"><span style="font-size:14px;color:#C9CDD4">${user.name || user.email}</span><button class="btn btn-ghost-white" style="min-height:38px">Sign out</button></form>` : ''}</div></div>
<main id="main" class="wrap" style="padding-top:32px;padding-bottom:64px">${body}</main></body></html>`;
}

function login({ error } = {}) {
  return shell({ title: 'Sign in', body: html`<div class="card" style="max-width:440px;margin:40px auto">
<h1 style="font-size:21px">Sign in</h1>
${error ? html`<p class="notice bad" role="alert">${error}</p>` : ''}
<form class="form" method="post" action="/admin/login">
<div class="field"><label for="email">Email</label><input type="email" id="email" name="email" required autocomplete="username"></div>
<div class="field"><label for="password">Password</label><input type="password" id="password" name="password" required autocomplete="current-password"></div>
<button class="btn btn-primary btn-lg" type="submit">Sign in</button></form></div>` });
}

function leads({ rows, stats, status, q, user, storeKind, flash }) {
  const sCount = k => (stats.byStatus[k] || 0);
  return shell({ title: 'Leads', user, body: html`
<div class="sec-head" style="margin-bottom:24px"><h1 style="font-size:24px">Leads</h1><div style="display:flex;gap:12px;flex-wrap:wrap"><form method="post" action="/admin/email-test"><button class="btn btn-outline" type="submit">Send test email</button></form><a class="btn btn-outline" href="/admin/leads.csv">Export CSV</a></div></div>
${flash ? html`<p class="notice" role="status" style="margin-bottom:20px">${flash}</p>` : ''}
${(() => { const P = require('../lib/smtp-pool'); const st = P.status();
  if (!P.configured()) return html`<p class="notice bad" style="margin-bottom:20px">Email is not set up, so nobody is notified about new leads. Add SMTP_HOST, SMTP_PORT, SMTP_USER, SMTP_PASS, MAIL_FROM and LEAD_NOTIFY_TO in Railway.</p>`;
  if (st && st.length && st.every(x => x[1] === 'fail')) return html`<p class="notice bad" style="margin-bottom:20px">Email is not working: every SMTP account failed to log in at start-up (${st.map(x => x[0] + ': ' + x[2]).join('; ')}). New leads are saved here but nobody is emailed.</p>`;
  if (st && st.some(x => x[1] === 'fail')) return html`<p class="notice" style="margin-bottom:20px">Email is working. Some fallback accounts failed to log in: ${st.filter(x => x[1] === 'fail').map(x => x[0]).join(', ')}.</p>`;
  return ''; })()}
${storeKind === 'file' ? html`<p class="notice bad" style="margin-bottom:20px">Development mode: leads are saved to a local file. Set DATABASE_URL to use PostgreSQL.</p>` : ''}
<div class="stats" style="margin-bottom:24px">
<div class="stat"><span class="label">Total</span><b>${stats.total}</b></div>
<div class="stat"><span class="label">Last 7 days</span><b>${stats.week}</b></div>
<div class="stat"><span class="label">New</span><b>${sCount('NEW')}</b></div>
<div class="stat"><span class="label">Proposal sent</span><b>${sCount('PROPOSAL_SENT')}</b></div>
<div class="stat"><span class="label">Won</span><b>${sCount('WON')}</b></div>
</div>
<form method="get" action="/admin" class="btns" style="margin-bottom:20px;align-items:flex-end">
<div class="field" style="flex:1 1 240px"><label for="q">Search</label><input type="text" id="q" name="q" value="${q || ''}" placeholder="Name, email, company or country"></div>
<div class="field" style="flex:0 1 220px"><label for="status">Status</label><select id="status" name="status"><option value="">All</option>${STATUSES.map(s => html`<option value="${s}" ${s === status ? raw('selected') : ''}>${label(s)}</option>`)}</select></div>
<button class="btn btn-primary" type="submit">Filter</button></form>
<div class="table-wrap"><table>
<thead><tr><th>Received</th><th>Name</th><th>Company</th><th>Country</th><th>Type</th><th>Needs</th><th>Budget</th><th>Status</th></tr></thead>
<tbody>${rows.length ? rows.map(r => html`<tr>
<td style="white-space:nowrap">${fmt(r.created_at)}</td>
<td><a href="/admin/leads/${r.id}" style="font-weight:600">${r.name}</a><br><span class="muted" style="font-size:14px">${r.email}</span></td>
<td>${r.company || r.agency_name || '—'}</td><td>${r.country || '—'}</td><td>${label(r.type)}</td>
<td style="font-size:14px">${(r.needs || []).join(', ') || '—'}</td><td style="white-space:nowrap">${r.budget ? html`${r.budget}${r.currency ? ' ' + r.currency : ''}` : '—'}</td>
<td><span class="status ${r.status}">${label(r.status)}</span></td></tr>`) : html`<tr><td colspan="8" class="muted" style="padding:28px">No leads yet.</td></tr>`}</tbody>
</table></div>` });
}

function leadDetail({ lead, notes, user, flash }) {
  const L = lead;
  const fields = [['Email', L.email], ['Phone / WhatsApp', L.phone], ['Company', L.company], ['Agency', L.agency_name], ['Country', L.country], ['Needs', (L.needs || []).join(', ')], ['Budget', L.budget ? `${L.budget}${L.currency ? ' ' + L.currency : ''}` : ''], ['Timeline', L.timeline], ['Existing site', L.existing_url], ['Files', L.files_link], ['Heard from', L.heard_from], ['Source', [L.utm_source, L.utm_medium, L.utm_campaign].filter(Boolean).join(' / ')], ['Landing page', L.landing_page], ['Referrer', L.referrer], ['Received', fmt(L.created_at)]].filter(f => f[1]);
  const wa = (L.phone || '').replace(/[^0-9]/g, '');
  return shell({ title: L.name, user, body: html`
<p style="margin-bottom:12px"><a href="/admin">← All leads</a></p>
${flash ? html`<p class="notice" role="status" style="margin-bottom:20px">${flash}</p>` : ''}
<div class="sec-head" style="margin-bottom:24px"><div class="stack" style="gap:6px"><h1 style="font-size:24px">${L.name}</h1><p class="muted">${label(L.type)} enquiry · <span class="status ${L.status}">${label(L.status)}</span></p></div>
<div class="btns"><a class="btn btn-outline" href="mailto:${L.email}">Email</a>${wa ? html`<a class="btn btn-outline" href="https://wa.me/${wa}">WhatsApp</a>` : ''}</div></div>
<div class="grid" style="grid-template-columns:repeat(auto-fit,minmax(min(100%,420px),1fr));gap:24px;align-items:start">
<div class="stack" style="gap:24px">
<div class="card"><h2 style="font-size:20px">Project</h2><p style="white-space:pre-wrap">${L.description || '—'}</p></div>
<div class="card"><h2 style="font-size:20px">Details</h2><dl class="kv">${fields.map(([k, v]) => html`<dt>${k}</dt><dd>${/^https?:\/\//.test(v) ? html`<a href="${v}" rel="noopener noreferrer" target="_blank">${v}</a>` : v}</dd>`)}</dl></div>
</div>
<div class="stack" style="gap:24px">
<form class="card" method="post" action="/admin/leads/${L.id}/status"><h2 style="font-size:20px">Status</h2>
<div class="btns"><select name="status" aria-label="Status" style="flex:1">${STATUSES.map(s => html`<option value="${s}" ${s === L.status ? raw('selected') : ''}>${label(s)}</option>`)}</select><button class="btn btn-primary" type="submit">Update</button></div></form>
<form class="card" method="post" action="/admin/leads/${L.id}/reply"><h2 style="font-size:20px">Reply by email</h2>
<div class="field"><label for="subject">Subject</label><input type="text" id="subject" name="subject" value="Re: your project with ${company.short}" required></div>
<div class="field"><label for="body">Message</label><textarea id="body" name="body" required>Hi ${String(L.name).split(' ')[0]},\n\n</textarea></div>
<button class="btn btn-primary" type="submit">Send reply</button><p class="hint">Sent from the company address and saved on the timeline.</p></form>
<form class="card" method="post" action="/admin/leads/${L.id}/notes"><h2 style="font-size:20px">Add a note</h2>
<div class="field"><label for="note">Note</label><textarea id="note" name="note" required style="min-height:90px"></textarea></div><button class="btn btn-outline" type="submit">Save note</button></form>
<div class="card"><h2 style="font-size:20px">Timeline</h2>${notes.length ? html`<ul class="timeline">${notes.map(n => html`<li><span class="label">${fmt(n.created_at)} · ${n.author || 'system'} · ${label(n.kind)}</span><div style="white-space:pre-wrap">${n.body}</div></li>`)}</ul>` : html`<p class="muted">Nothing yet.</p>`}</div>
</div></div>` });
}

module.exports = { login, leads, leadDetail };

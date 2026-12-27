'use strict';
const { html, raw } = require('../lib/html');
const { company } = require('../content/site');
const T = require('../lib/team');
const S = require('./portal-shell');
const { av, back, ic, mins, span, none, plain } = require('./portal-kit');
const { shell, authShell } = S;

const label = s => String(s || '').replace(/_/g, ' ').toLowerCase().replace(/^./, c => c.toUpperCase());
const fmt = iso => { try { return new Date(iso).toLocaleString('en-GB', { dateStyle: 'medium', timeStyle: 'short', timeZone: 'Africa/Accra' }); } catch { return iso; } };
const firstName = n => String(n || '').trim().split(/\s+/)[0];
const nameOf = email => { const u = T.byEmail(email); return u ? u.name : (email || 'Unassigned'); };
const flashBox = f => f ? html`<p class="notice" role="status" style="margin-bottom:20px">${f}</p>` : '';
const errBox = e => e ? html`<p class="notice bad" role="alert" style="margin-bottom:20px">${e}</p>` : '';

const pwField = (id, name, label, auto, hint = '') => html`<div class="field"><label for="${id}">${label}</label><div class="pw-wrap"><input type="password" id="${id}" name="${name}" required ${name === 'password' && auto === 'current-password' ? '' : raw('minlength="10"')} autocomplete="${auto}"><button type="button" class="pw-toggle" data-reveal="${id}" aria-pressed="false" aria-label="Show password">Show</button></div>${hint ? html`<p class="hint">${hint}</p>` : ''}</div>`;

function login({ error, sent } = {}) {
  return authShell({ title: 'Sign in', body: html`<h1>Every enquiry.<br>One place.</h1>
${error ? html`<p class="notice bad" role="alert">${error}</p>` : ''}${sent ? html`<p class="notice" role="status">Check your email. If that address has a portal account, a sign-in link is on its way (it expires in 15 minutes).</p>` : ''}
<form class="form" method="post" action="/admin/login">
<div class="field"><label for="email">Email</label><input type="email" id="email" name="email" required autocomplete="username" inputmode="email" placeholder="you@maplejourney.tech"></div>
${pwField('password', 'password', 'Password', 'current-password')}
<button class="p-go" type="submit">Sign in</button></form>
<form method="post" action="/admin/login-link" class="auth-link"><input type="hidden" name="email" id="link-email"><button class="p-soft" type="submit" id="link-btn">Email me a sign-in link</button></form>
<p class="auth-help">No password needed for the link: type your email first. You stay signed in for 30 days on this device.</p>
<script>document.getElementById('link-btn').addEventListener('click',function(e){var v=document.getElementById('email').value.trim();if(!v){e.preventDefault();var i=document.getElementById('email');i.focus();i.reportValidity&&i.reportValidity();return;}document.getElementById('link-email').value=v;});</script>` });
}

function team({ user, flash, error }) {
  const P = require('../lib/smtp-pool');
  const S = T.settings(); const routing = S.routing || {}; const people = T.active();
  const mbx = u => { if (!u.mailbox) return html`<span class="muted">Not set</span>`; const s = P.mailboxStatus(u.mailbox); return html`${u.mailbox}<br><span class="status ${s === 'ok' ? 'WON' : s === 'fail' ? 'LOST' : 'NEW'}">${s === 'ok' ? 'Connected' : s === 'fail' ? 'Login failing' : s === 'missing' ? 'Password not in Railway' : 'Checking'}</span>`; };
  const opt = (sel, list) => list.map(u => html`<option value="${u.email}" ${u.email === sel ? raw('selected') : ''}>${u.name}</option>`);
  return shell({ title: 'Team & routing', user, active: 'team', body: html`
<h1 class="p-h">Team &amp; routing</h1>${flashBox(flash)}${errBox(error)}
<div class="card"><h2>Who gets each lead</h2>
<form method="post" action="/admin/team/routing" class="form">
<div class="table-wrap"><table><thead><tr><th>Website form</th><th>Goes to</th></tr></thead><tbody>
${T.TYPES.map(t => html`<tr><td>${T.TYPE_LABEL[t]}</td><td><select name="r_${t}" aria-label="${T.TYPE_LABEL[t]} goes to">${opt(routing[t], people)}</select></td></tr>`)}
</tbody></table></div>
<div class="field"><label for="handover">When a lead is marked Won, hand it to</label><select id="handover" name="handover_won"><option value="">Nobody (keep it where it is)</option>${opt(S.handover_won, people)}</select></div>
<label class="check"><input type="checkbox" name="cc_owner" value="yes" ${S.cc_owner ? raw('checked') : ''}><span>Copy the owner on every new-lead alert</span></label>
<button class="btn btn-primary" type="submit">Save routing</button></form></div>
<div class="card"><h2>People</h2><ul class="p-rows bare people">
${T.all().map(u => html`<li class="${u.active ? '' : 'off'}"><a href="/admin/team/${u.id}">${av(u.name)}<b>${u.name}${u.title ? html`<small>, ${u.title}</small>` : ''}</b><span class="s">${u.role === 'owner' ? 'Owner' : u.role === 'helper' ? 'Helper, sees only their jobs' : 'Member'}${u.active ? '' : ', inactive'}, ${u.email}</span><span class="s two">Mailbox: ${mbx(u)}. ${u.last_login_at ? 'Last sign-in ' + fmt(u.last_login_at) : 'Not signed in yet'}</span><span class="t">Edit</span></a></li>`)}
</ul>
<p class="hint">A mailbox connects when its password is in Railway as <code>SMTP_USER_FIRSTNAME</code> and <code>SMTP_PASS_FIRSTNAME</code>, for example <code>SMTP_PASS_AMA</code>. Passwords are never stored here.</p></div>
<form class="card" method="post" action="/admin/team/new"><h2>Add a person</h2><div class="grid" style="grid-template-columns:repeat(auto-fit,minmax(min(100%,240px),1fr));gap:0 20px">
<div class="field"><label for="n-name">Full name</label><input type="text" id="n-name" name="name" required maxlength="120"></div>
<div class="field"><label for="n-email">Login email</label><input id="n-email" name="email" type="email" required maxlength="200"></div>
<div class="field"><label for="n-title">Job title</label><input type="text" id="n-title" name="title" maxlength="120"></div>
<div class="field"><label for="n-mailbox">Company mailbox</label><input id="n-mailbox" name="mailbox" type="email" placeholder="name@maplejourney.tech" maxlength="200"></div>
<div class="field"><label for="n-role">Role</label><select id="n-role" name="role"><option value="member">Member</option><option value="helper">Helper: only their jobs</option><option value="owner">Owner</option></select></div>
<div class="field"><label for="n-pw">Temporary password</label><input id="n-pw" name="password" type="text" required minlength="10" autocomplete="off"><p class="hint">At least 10 characters. Give it to them in person; they change it in My settings.</p></div>
</div><button class="btn btn-primary" type="submit">Add person</button></form>` });
}

function teamEdit({ user, person, flash, error }) {
  const u = person;
  return shell({ title: `Edit ${u.name}`, user, active: 'team', body: html`
${back('/admin/team', 'Team')}<h1 class="p-h">${u.name}</h1>${flashBox(flash)}${errBox(error)}
<form class="card form" method="post" action="/admin/team/${u.id}" style="max-width:640px">
<div class="field"><label for="e-name">Full name</label><input type="text" id="e-name" name="name" value="${u.name}" required maxlength="120"></div>
<div class="field"><label for="e-title">Job title</label><input type="text" id="e-title" name="title" value="${u.title || ''}" maxlength="120"></div>
<div class="field"><label for="e-mailbox">Company mailbox</label><input id="e-mailbox" name="mailbox" type="email" value="${u.mailbox || ''}" maxlength="200"></div>
<div class="field"><label for="e-contact">Personal email <span class="muted">(alerts go here until their company mailbox is set)</span></label><input type="email" id="e-contact" name="contact_email" value="${u.contact_email || ''}" maxlength="200"></div>
<div class="field"><label for="e-role">Role</label><select id="e-role" name="role"><option value="member" ${u.role === 'member' ? raw('selected') : ''}>Member</option><option value="helper" ${u.role === 'helper' ? raw('selected') : ''}>Helper: only their jobs</option><option value="owner" ${u.role === 'owner' ? raw('selected') : ''}>Owner</option></select></div>
<label class="check"><input type="checkbox" name="active" value="yes" ${u.active ? raw('checked') : ''}><span>Active (can sign in and receive leads)</span></label>
<input type="hidden" name="signs_shown" value="1"><label class="check"><input type="checkbox" name="signs" value="yes" ${require('../lib/signing').canSign(u) ? raw('checked') : ''}><span>Signs letters and agreements for the company (directors only)</span></label>
<div class="field"><label for="e-pw">New password <span class="muted">(leave blank to keep)</span></label><input id="e-pw" name="password" type="text" minlength="10" autocomplete="off"><p class="hint">Setting a password signs them out everywhere.</p></div>
<button class="btn btn-primary" type="submit">Save</button></form>
<form class="card form" method="post" action="/admin/team/${u.id}/invite" style="max-width:640px;margin-top:24px"><h2>Send a set-password link</h2>
<p class="hint" style="margin-top:-6px">Emails ${firstName(u.name)} a one-time link (valid 3 days) to set their own password. Use it for new people or forgotten passwords.</p>
<div class="field"><label for="i-to">Send to</label><input type="email" id="i-to" name="to" value="${u.mailbox || u.contact_email || u.email}" required maxlength="200"></div>
<button class="btn btn-outline" type="submit">Send link</button></form>` });
}

function sigBlock(user) {
  const SIG = require('../lib/signature');
  const cur = SIG.render(user);
  return html`<div class="card"><h2>Your email signature</h2>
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
  const change = html`<form class="card form" method="post" action="/admin/settings/password"><h2>Change password</h2>
<div class="field"><label for="p-cur">Current password</label><input id="p-cur" name="current" type="password" required autocomplete="current-password"></div>
<div class="field"><label for="p-new">New password</label><input id="p-new" name="password" type="password" required minlength="10" autocomplete="new-password"><p class="hint">At least 10 characters. Signs you out on other devices.</p></div>
<div class="field"><label for="p-new2">New password again</label><input id="p-new2" name="password2" type="password" required minlength="10" autocomplete="new-password"></div>
<button class="btn btn-primary" type="submit">Change password</button></form>`;
  if (T.isHelper(user)) return shell({ title: 'My settings', user, active: 'settings', body: html`<h1 class="p-h">My settings</h1>${user.must_change ? html`<p class="notice bad" role="alert">Welcome, ${firstName(user.name)}. Please set your own password to continue. You signed in with a temporary one.</p>` : html`${flashBox(flash)}${errBox(error)}`}
${pushCard()}${change}<div class="p-end"><form method="post" action="/admin/logout"><button class="btn p-line">${ic('out')}Sign out</button></form></div>` });
  return shell({ title: 'My settings', user, active: 'settings', body: html`
<div class="sec-head" style="margin-bottom:20px"><h1 style="font-size:24px;margin:0">My settings</h1>${T.isOwner(user) ? html`<a class="btn btn-outline btn-sm only-phone" href="/admin/team">Team &amp; routing</a>` : ''}</div>${user.must_change ? html`<p class="notice bad" role="alert" style="margin-bottom:20px"><b>Welcome to the portal, ${firstName(user.name)}.</b> Please set your own password to continue. You signed in with a temporary one.</p>` : html`${flashBox(flash)}${errBox(error)}`}
<div class="grid" style="grid-template-columns:repeat(auto-fit,minmax(min(100%,420px),1fr));gap:24px;align-items:start">
<div class="stack" style="gap:24px">
${pushCard()}
<form class="card p-inline" method="post" action="/admin/email-test"><div><h2>Email check</h2><p class="hint">Sends you one email, so you can see that it arrives.</p></div><button class="btn btn-outline btn-sm" type="submit">Send test email</button></form>
<form class="card form" method="post" action="/admin/settings/profile"><h2>Profile &amp; signature</h2>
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
${change}</div>` });
}

// A bare page with only the signature, for copying on a phone.
function signaturePage({ user }) {
  const SIG = require('../lib/signature'); const s = SIG.render(user);
  return `<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="robots" content="noindex"><title>Signature · ${require('../lib/html').esc(user.name)}</title></head><body style="margin:0;padding:28px 20px;background:#fff">${s.html}<p style="margin-top:36px;font:13px/1.5 -apple-system,Segoe UI,Arial,sans-serif;color:#6B7280;max-width:520px">Select the signature above (press and hold, then drag across it), copy, and paste it into your mail app’s signature settings.</p><pre style="margin-top:20px;font:13px/1.5 ui-monospace,Menlo,monospace;color:#1D1F26;background:#F5F6F8;padding:14px;border-radius:10px;white-space:pre-wrap">${require('../lib/html').esc(SIG.render(user, 'plain').text)}</pre></body></html>`;
}

function welcome({ person, token, error, expired }) {
  if (expired) return authShell({ title: 'Link expired', body: html`<h1>This link has expired</h1><p class="auth-sub">Set-password links work once and last 3 days.</p><p>Ask the owner to send you a new one from <b>Team &amp; routing</b>, or sign in if you already set your password.</p><a class="p-go" href="/admin/login">Go to sign in</a>` });
  return authShell({ title: 'Set your password', body: html`<h1>Welcome, ${firstName(person.name)}</h1><p class="auth-sub">Choose a password for your Maple Journey portal account.</p>
${error ? html`<p class="notice bad" role="alert">${error}</p>` : ''}
<form class="form" method="post" action="/admin/welcome">
<input type="hidden" name="t" value="${token}">
<div class="field"><label for="w-login">Your login</label><input type="email" id="w-login" value="${person.email}" readonly autocomplete="username"></div>
${pwField('w-pw', 'password', 'New password', 'new-password', 'At least 10 characters. A short sentence works well.')}
${pwField('w-pw2', 'password2', 'New password again', 'new-password')}
<button class="p-go" type="submit">Set password and sign in</button></form>` });
}

// Each kind of alert: its icon, and whether it is good news or needs someone.
const NKIND = { call: ['phone', 'hot'], lead_new: ['leads', ''], assigned: ['hand', ''], handover: ['pen', 'hot'], overdue: ['warn', 'hot'], email_failed: ['warn', 'hot'], won: ['tick', 'ok'], reply_sent: ['mails', ''], invite: ['team', ''], joined: ['team', 'ok'], book_sold: ['book', 'ok'], mail: ['mails', ''], guide: ['guide', ''], job: ['job', ''] };
const pushCard = () => html`<div class="card push-card" id="push-card" data-tour="push"><div class="push-row"><span class="p-ic" aria-hidden="true">${ic('bell')}</span>
<div class="push-txt"><h2>Phone notifications <span class="push-pill" data-push-state>Checking…</span></h2><p data-push-help>Checking this device…</p></div></div>
<div class="btns"><button type="button" class="btn btn-primary" data-push-on hidden>Turn on notifications</button><button type="button" class="btn btn-outline btn-sm" data-push-test hidden>Send a test</button><button type="button" class="btn btn-outline btn-sm" data-push-off hidden>Turn off on this device</button></div></div>`;

function notifications({ user, items }) {
  const unread = items.filter(n => !n.read_at).length, day = iso => new Date(iso).toLocaleDateString('en-CA', { timeZone: 'Africa/Accra' }), today = day(new Date());
  const row = n => { const [i, tone] = NKIND[n.kind] || ['bell', '']; return html`<li class="${n.read_at ? '' : 'unread'}"><a class="${tone}" href="/admin/n/${n.id}"><span class="p-ic">${ic(i)}</span><b>${plain(n.title)}</b><time class="t" datetime="${n.created_at}">${span(mins(n.created_at))}</time><span class="s">${n.body}</span></a></li>`; };
  const part = (h, l) => l.length ? html`<h2 class="p-day">${h}</h2><ul class="p-rows notes">${l.map(row)}</ul>` : '';
  return shell({ title: 'Alerts', user, active: 'notes', body: html`
<div class="p-ph"><div><h1 class="p-h">Alerts</h1><p class="p-sub">${T.isHelper(user) ? 'News about the jobs you follow.' : 'New people, hand-overs, payments and email problems.'}</p></div>${unread ? html`<form method="post" action="/admin/notifications/read-all"><button class="btn p-line" type="submit">Mark all as read</button></form>` : ''}</div>
${pushCard()}${items.length ? html`${part('Today', items.filter(n => day(n.created_at) === today))}${part('Earlier', items.filter(n => day(n.created_at) !== today))}` : none('bell', 'No alerts yet.', T.isHelper(user) ? 'News about your jobs shows up here.' : 'New leads, hand-overs and email problems show up here.')}` });
}

function assistantPage({ user, on, flash = '', error = '' }) {
  const SIG = require('../lib/signature');
  const sig = SIG.render(user, 'plain').text;
  const starters = [['Follow-up', 'Write a friendly follow-up to a client who hasn’t replied to our proposal for a week.'], ['Proposal intro', 'Write the opening paragraph of a proposal for a restaurant that wants a website with online ordering and mobile money payments.'], ['Social post', 'Write an Instagram caption promoting our website design service for small businesses in Ghana, with 5 hashtags.'], ['Translate', 'Translate my next message into French, keeping the tone friendly and professional.'], ['Say no nicely', 'Help me politely decline a project that is outside what we do, and suggest what they could look for instead.']];
  return shell({ title: 'Assistant', user, active: 'assistant', body: html`
<div class="sec-head" style="margin-bottom:16px"><div class="stack" style="gap:4px"><h1 style="font-size:24px">Assistant</h1><p class="muted" style="margin:0">Knows Maple Journey’s services, process and voice, and keeps internal details private. Ask it to draft emails, posts, proposals or anything else.</p></div>
<button type="button" class="btn btn-outline" id="as-new">New chat</button></div>
${flashBox(flash)}${errBox(error)}
${on ? '' : T.isOwner(user) ? html`<form class="card ai-on" method="post" action="/admin/assistant/key" style="margin-bottom:16px"><h2 style="font-size:18px;margin:0 0 6px">Switch on the AI assistant for the whole team</h2>
<ol class="ai-steps"><li>Go to <a href="https://console.anthropic.com/settings/keys" target="_blank" rel="noopener"><b>console.anthropic.com</b></a> and sign in (or create the company account).</li><li>Add a payment method or credit under <b>Billing</b>.</li><li>Under <b>API keys</b>, tap <b>Create key</b>, name it “Maple Journey portal”, and copy it.</li><li>Paste it below and tap <b>Switch on</b>. We test it first, then it works for everyone.</li></ol>
<label class="q-l" for="ai-key">API key</label><input id="ai-key" name="key" class="q-in" type="password" autocomplete="off" spellcheck="false" placeholder="sk-ant-…" required minlength="20" maxlength="300">
<button class="btn btn-primary" style="margin-top:10px;width:100%">Switch on</button><p class="hint" style="margin:8px 0 0">The key is kept on the server and never shown again. Usage is billed to that Anthropic account.</p></form>` : html`<p class="notice bad" style="margin-bottom:16px">The assistant isn’t switched on yet. ${require('../lib/who').fill('{owner}')} can switch it on from this page.</p>`}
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
  return authShell({ title: 'Sign in', body: html`<h1>Hi ${firstName(person.name)}</h1><p class="auth-sub">Tap below to open the portal.</p>
<form method="post" action="/admin/link"><input type="hidden" name="t" value="${token}"><button class="p-go" type="submit" autofocus>Open the portal</button></form>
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
  if (b.file) { const d = require('../lib/docs').available().find(x => x.slug === b.file); return d ? html`<div class="doc-file"><span class="p-ic" aria-hidden="true">${ic('clip')}</span><div><b>${d.title}</b><small>${d.when} · PDF ${d.kb > 1024 ? (d.kb / 1024).toFixed(1) + ' MB' : d.kb + ' KB'}</small></div><a class="btn btn-outline btn-sm no-print" href="${d.url}" target="_blank" rel="noopener">Open</a></div>` : ''; }
  if (b.q) return html`<div class="doc-qa"><p class="doc-q">${b.q}</p><p class="doc-a">${b.a}</p></div>`;
  if (b.copy) return html`<div class="doc-copy"><div class="doc-copy-bar"><span>${b.label || 'Text'}</span><button type="button" class="chip" data-copy>Copy</button></div><pre>${b.copy}</pre></div>`;
  return '';
}
const copyJs = raw(`<script>document.querySelectorAll('[data-copy]').forEach(function(b){b.addEventListener('click',function(){var t=b.closest('.doc-copy').querySelector('pre').innerText;(navigator.clipboard?navigator.clipboard.writeText(t):Promise.reject()).then(function(){b.textContent='Copied';setTimeout(function(){b.textContent='Copy'},1500)},function(){var r=document.createRange();r.selectNodeContents(b.closest('.doc-copy').querySelector('pre'));var s=getSelection();s.removeAllRanges();s.addRange(r);b.textContent='Selected';});});});</script>`);
function docPage({ user, title, kicker, intro, blocks, slug }) {
  return shell({ title, user, active: 'library', body: html`
${back('/admin/library', 'Library')}
<article class="doc card">
<header class="doc-head"><img src="/img/logo.svg" alt="Maple Journey Technologies" width="140" height="38" class="print-only"><p class="adm-date">${kicker}</p><h1 class="doc-title">${title}</h1>${intro ? html`<p class="doc-intro">${intro}</p>` : ''}
<div class="btns no-print"><button type="button" class="btn btn-outline btn-sm" onclick="window.print()">Print / save as PDF</button></div></header>
${blocks.map(block)}
<footer class="doc-foot">Maple Journey Technologies · Internal · maplejourney.tech/portal</footer></article>${copyJs}` });
}
function library({ user }) {
  const D = LIB(); const mine = D.dutyFor(user.name);
  const card = (href, icon, title, who, summary, featured) => html`<a class="lib-card ${featured ? 'feat' : ''}" href="${href}"><span class="p-ic" aria-hidden="true">${ic(icon)}</span><b>${title}</b><span class="lib-who">${who}</span><span class="lib-sum">${summary}</span></a>`;
  return shell({ title: 'Library', user, active: 'library', body: html`
<div class="sec-head" style="margin-bottom:18px"><div class="stack" style="gap:4px"><h1 class="adm-h1">Library</h1><p class="muted" style="margin:0">Ready-made guides, checklists and templates. Open, copy, or print to PDF.</p></div></div>
<div class="lib-grid" data-tour="libgrid">${card('/admin/library/my-guide', 'team', 'Your quick-start guide', mine ? mine.role : 'For you', 'Your duties, your daily routine and how to use the portal, in one page.', true)}
${D.DOCS.map(d => card('/admin/library/' + d.slug, 'folder', d.title, d.who, d.summary))}</div>` });
}
function myGuide({ user }) {
  const D = LIB(); const mine = D.dutyFor(user.name);
  const routing = T.settings().routing || {};
  const forms = T.TYPES.filter(t => routing[t] === user.email).map(t => T.TYPE_LABEL[t]);
  const guide = D.DOCS.find(d => d.slug === 'portal-guide');
  const blocks = [
    { h: 'Your role' }, { p: `${user.name}${user.title ? ', ' + user.title : mine ? ', ' + mine.role : ''}.${T.isOwner(user) ? ' You are an owner: you can see every lead and manage the team.' : ''}` },
    ...(forms.length ? [{ p: `Website forms that come to you automatically: ${forms.join(', ')}.` }] : []),
    { h: 'Your first day (15 minutes)' }, { ol: ['Open maplejourney.tech/portal and sign in (tap “Email me a sign-in link”).', 'Add the portal to your phone’s Home Screen (iPhone: Safari → Share → Add to Home Screen).', 'Turn on notifications: tap Alerts → “Turn on notifications” → Allow.', 'Tap More → “My settings”: check your name and title, add your phone number, look at your signature.', 'Open Library → “Step by step, with pictures” and read it once.', 'Reply to your first person using the 3 taps. Done!'] },
    ...(mine ? [{ h: 'What you own' }, { ul: mine.owns }, { h: 'Your daily routine' }, { ol: mine.daily }] : []),
    { h: 'Signing in' }, { ul: [`Your login: ${user.email}`, 'Go to maplejourney.tech/portal and use “Email me a sign-in link” or your password.', 'You stay signed in for 30 days on each device.'] },
    ...guide.blocks.slice(3),
    { h: 'Golden rules' }, { ul: ['Reply to every lead within one business day.', `Never promise prices, discounts or dates that ${require('../lib/who').name('owner')} hasn’t approved.`, 'Never share how our products or clients’ systems work inside.', 'Add a note after every call so the whole team can see the latest.'] }
  ];
  return docPage({ user, title: `Quick-start guide: ${firstName(user.name)}`, kicker: 'Your guide', intro: 'Everything you need for your role in the Maple Journey portal, on one page.', blocks });
}
function libraryDoc({ user, slug }) {
  if (slug === 'my-guide') return myGuide({ user });
  const d = LIB().DOCS.find(x => x.slug === slug); if (!d) return null;
  return docPage({ user, title: d.title, kicker: d.who, intro: d.summary, blocks: d.blocks, slug });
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
<div data-os="android" hidden><p>One tap and MJ Portal sits on your home screen like any other app.</p><button type="button" class="btn btn-primary su-btn" id="su-install">Add MJ Portal to my home screen</button>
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
<button type="button" class="btn btn-primary su-btn" id="su-push" hidden>Turn on call alerts</button>
<p class="su-ok" id="su-push-ok" hidden>✓ Call alerts are on for this phone.</p>
<p class="su-small" id="su-push-wait" hidden>Do step 1 first, then open MJ Portal from your home screen.</p>
</div></li>

<li class="su-step" id="su-3"><div class="su-num"><span>3</span></div><div class="su-body">
<h2>Ring my phone to test</h2>
<p>Lock your phone or go to your home screen after tapping. In a few seconds it rings like a real call. Tap <b>Answer</b>.</p>
<button type="button" class="btn btn-dark su-btn" id="su-test" disabled>Ring my phone</button>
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
<script src="/js/portal-setup.js" defer data-ask="${require('../lib/who').name('owner')}"></script>` });
}

// "More" on phones: everything that isn't in the bar at the bottom.
function more({ user }) {
  const own = T.isOwner(user), line = (href, i, t, d, n) => html`<li><a href="${href}"><span class="p-ic">${ic(i)}</span><span><b>${t}</b><small>${d}</small></span>${n ? html`<em class="p-n">${n > 99 ? '99+' : String(n)}</em>` : ''}</a></li>`;
  return shell({ title: 'More', user, active: 'more', body: html`<h1 class="p-h">More</h1>
<ul class="p-menu">${line(own ? '/admin?view=all' : '/admin?q=', 'leads', 'Leads', own ? 'Everyone who wrote or called, from every form' : 'Everyone who is yours to look after')}${S.daily(user).filter(x => ['jobs', 'bookings', 'apps'].includes(x[0])).concat(S.rest(user)).map(([, href, i, t, d, n]) => line(href, i, t, d, n))}
${line('/admin/setup', 'ring', 'Get calls on my phone', 'It rings like a normal call')}${own ? line('/admin/billing', 'bank', 'Payment details', 'Shown on every invoice') : ''}</ul>
<div class="p-end"><form method="post" action="/admin/logout"><button class="btn p-line">${ic('out')}Sign out</button></form></div>` });
}

module.exports = { shell, more, setup, phone: require('./phone'), library, libraryDoc, magic, blocked, assistantPage, notifications, welcome, login, leads: require('./today'), leadDetail: require('./lead'), team, teamEdit, settings, signaturePage };

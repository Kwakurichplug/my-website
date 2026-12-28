'use strict';
// "Maple Journey Mails": the shared info@ mailbox, for everyone who works in the portal. Email arrives here as plain text;
// the way it originally looked is shown only on a tap, in a sealed frame (server.js: original email).
const { html, raw } = require('../lib/html');
const { asset } = require('../lib/assets');
const TX = require('../lib/mail-text');
const { LABEL } = require('../lib/mail-sort');
const M = require('../lib/mails');
const T = require('../lib/team');
const { back } = require('./portal-kit');
const A = () => require('./admin');

const first = n => String(n || '').trim().split(/\s+/)[0];
const svg = d => raw(`<svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${d}</svg>`);
const I = {
  clip: svg('<path d="M21 11.5l-8.6 8.6a5.5 5.5 0 0 1-7.8-7.8l8.6-8.6a3.7 3.7 0 0 1 5.2 5.2l-8.6 8.6a1.8 1.8 0 0 1-2.6-2.6l7.9-7.9"/>'),
  lock: svg('<rect x="5" y="11" width="14" height="10" rx="2.5"/><path d="M8 11V7.5a4 4 0 0 1 8 0V11"/>'),
  reply: svg('<path d="M9 14L4 9l5-5"/><path d="M4 9h10a6 6 0 0 1 6 6v5"/>'),
  fwd: svg('<path d="M15 14l5-5-5-5"/><path d="M20 9H10a6 6 0 0 0-6 6v5"/>'),
  check: svg('<path d="M4.5 12.5l5 5 10-11"/>'),
  find: svg('<circle cx="11" cy="11" r="7"/><path d="M20.5 20.5L16 16"/>'),
  gear: svg('<path d="M4 7h9M19 7h1M4 17h1M11 17h9"/><circle cx="16" cy="7" r="2.6"/><circle cx="8" cy="17" r="2.6"/>'),
  file: svg('<path d="M14 2.8H7A2 2 0 0 0 5 4.8v14.4a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2V7.8z"/><path d="M14 2.8v5h5"/>'),
  image: svg('<rect x="3.5" y="4.5" width="17" height="15" rx="2.5"/><circle cx="9" cy="10" r="1.6"/><path d="M20 16l-4.6-4.6L7 19.5"/>'),
  web: svg('<circle cx="12" cy="12" r="9"/><path d="M3 12h18M12 3c2.6 2.7 3.8 5.7 3.8 9s-1.2 6.3-3.8 9c-2.6-2.7-3.8-5.7-3.8-9S9.4 5.7 12 3z"/>'),
  warn: svg('<path d="M12 3.6L2.8 19.4h18.4z"/><path d="M12 10v4M12 17v.1"/>')
};
const time = iso => html`<time datetime="${iso}" data-t="${iso}">${new Date(iso).toLocaleString('en-GB', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit', timeZone: 'Africa/Accra' })}</time>`;
const size = n => n > 1048576 ? (n / 1048576).toFixed(1) + ' MB' : n > 0 ? Math.max(1, Math.round(n / 1024)) + ' KB' : '';
const initials = m => { const w = String(m.from_name || m.from_email || '?').replace(/["'()<>\[\]]/g, '').split(/[\s@._-]+/).filter(Boolean); return ((w[0] || '?')[0] + (m.from_name && w[1] ? w[1][0] : '')).toUpperCase(); };
const tint = m => 'mm-t' + ([...String(m.from_email)].reduce((a, c) => (a * 31 + c.charCodeAt(0)) >>> 0, 7) % 5);
const notice = (f, e) => html`${f ? html`<p class="notice" role="status">${f}</p>` : ''}${e ? html`<p class="notice bad" role="alert">${e}</p>` : ''}`;
const only = kind => html`<span class="mm-tag mm-only">${I.lock}${LABEL[kind] || 'Private'}</span>`;
const page = o => A().shell({ active: 'mails', page: 'mails', ...o, body: html`<link rel="stylesheet" href="${asset('css/mails.css')}"><div class="mm" ${raw(o.data || '')}>${o.body}</div><script src="${asset('js/mails.js')}" defer></script>` });

// ---------- the list ----------
function health(user) {
  const h = M.status();
  if (!h.configured) return html`<p class="notice bad">The mailbox isn’t connected to the portal yet, so new emails don’t show here.</p>`;
  if (h.ok || !h.badSince || Date.now() - h.badSince < 3 * 60e3) return '';
  return html`<p class="notice bad" role="alert"><b>New mail isn’t coming in right now.</b> ${h.why === 'password' ? html`The mailbox password was refused.${M.isMain(user) ? ' If it was changed, it needs changing in Railway too.' : ` ${M.ownerName()} has been told.`}` : 'The mail server isn’t answering. The portal keeps trying.'} No mail is lost: it waits in the mailbox.</p>`;
}
// Someone who wrote through a form on the website. A tap opens their message with the reply box under it.
function webRow({ lead: l, at, overdue }) {
  const who = { from_name: l.name, from_email: l.email || l.phone || l.name }, said = String(l.description || (l.needs || []).join(', ') || '').replace(/\s+/g, ' ').trim(), wait = l.status === 'NEW' && !l.first_reply_at;
  return html`<li class="${wait ? 'new' : ''}"><a href="/admin/leads/${l.id}?from=mails"><span class="mm-av ${tint(who)}" aria-hidden="true">${initials(who)}</span><span class="mm-in">
<span class="mm-top"><b>${l.name}</b>${time(at)}</span>
<span class="mm-sub">${T.TYPE_LABEL[l.type] || 'Message'}${l.company || l.agency_name ? ' · ' + (l.company || l.agency_name) : ''}</span>
${said ? html`<span class="mm-snip">${said.slice(0, 180)}</span>` : ''}
<span class="mm-tags"><span class="mm-tag">${I.web}${l.promo || 'From the website'}</span>${overdue ? html`<span class="mm-tag mm-bad">${I.warn}Overdue</span>` : ''}${wait && !l.email ? html`<span class="mm-tag">No email, call them</span>` : ''}${wait ? '' : html`<span class="mm-tag mm-ok">${I.check}Answered</span>`}</span>
</span></a></li>`;
}
function rows({ user, items, filter, find }) {
  if (!items.length) return html`<div class="mm-empty">${find ? html`<b>Nothing matches “${find}”</b><span>Try a name, an email address or a word from the email.</span>` : filter === 'answer' ? html`<b>All answered</b><span>New emails and website messages show up here by themselves.</span>` : filter === 'spam' ? html`<b>No spam</b><span>Junk that slips into the mailbox is kept here, out of the way.</span>` : filter === 'me' ? html`<b>Nothing private</b><span>Codes, password mail and ID papers come here first.</span>` : html`<b>No emails yet</b><span>New emails show up here by themselves.</span>`}</div>`;
  return html`<ul class="mm-list">${items.map(x => {
    if (x.lead) return webRow(x);
    const w = x.who, n = x.newest, by = n.dir === 'out' ? (n.by_name ? first(n.by_name) : 'We') + ': ' : '';
    return html`<li class="${x.unread ? 'new' : ''}"><a href="/admin/mails/${x.id}"><span class="mm-av ${tint(w)}" aria-hidden="true">${initials(w)}</span><span class="mm-in">
<span class="mm-top"><b>${w.from_name || w.from_email}</b>${x.count > 1 ? html`<i>${String(x.count)}</i>` : ''}${time(n.at)}</span>
<span class="mm-sub">${x.unread ? html`<em class="sr-only">New. </em>` : ''}${x.subject}</span>
<span class="mm-snip">${by}${n.snippet}</span>
${x.some || x.library || x.passed || x.files || x.answered || x.done || x.spam || n.kind === 'bounce' ? html`<span class="mm-tags">${x.some ? only(x.kind) : ''}${x.library && !x.some ? html`<span class="mm-tag">Library mail</span>` : ''}${x.passed ? html`<span class="mm-tag">${I.fwd}Passed on</span>` : ''}${x.spam ? html`<span class="mm-tag">Spam</span>` : ''}${n.kind === 'bounce' ? html`<span class="mm-tag mm-bad">${I.warn}Not delivered</span>` : ''}${x.answered ? html`<span class="mm-tag mm-ok">${I.reply}${x.answered.by_name ? first(x.answered.by_name) + ' replied' : 'Replied'}</span>` : x.done ? html`<span class="mm-tag mm-ok">${I.check}Done${x.doneBy ? ' · ' + x.doneBy : ''}</span>` : ''}${x.files ? html`<span class="mm-tag">${I.clip}${String(x.files)} ${x.files === 1 ? 'file' : 'files'}</span>` : ''}</span>` : ''}
</span></a></li>`; })}</ul>`;
}
function list({ user, items, counts, filter, find = '', starts = null, flash, error }) {
  const main = M.isMain(user), chip = (k, t, n, hot) => html`<a class="chip-f ${!find && filter === k ? 'on' : ''}" href="/admin/mails${k === 'answer' ? '' : '?f=' + k}" ${!find && filter === k ? raw('aria-current="page"') : ''}>${t}${n || hot ? html`<span>${String(n)}</span>` : ''}</a>`;
  return page({ title: 'Maple Journey Mails', user, data: 'data-list="1"', body: html`
<div class="mm-head"><div><h1 class="adm-h1">Maple Journey Mails</h1><p class="muted">Email to info@maplejourney.tech and messages from your website</p></div>${main ? html`<a class="mm-gear" href="/admin/mails/settings" aria-label="Mail settings">${I.gear}</a>` : ''}</div>
${notice(flash, error)}${health(user)}
<form class="mm-find" method="get" action="/admin/mails" role="search"><label class="sr-only" for="mm-q">Search the emails</label>${I.find}<input id="mm-q" type="search" name="q" value="${find}" placeholder="Search name or word" maxlength="80" enterkeyhint="search">${find ? html`<a href="/admin/mails">Clear</a>` : ''}</form>
<nav class="chips" aria-label="Which emails">${chip('answer', 'To answer', counts.answer, true)}${chip('all', 'All', 0)}${main ? chip('me', 'Only you', counts.me) : ''}${require('../lib/starts').shown(starts) ? html`<a class="chip-f" href="/admin/mails?f=starts">${require('../content/starts').NAME}${starts && starts.read ? html`<span>${String(starts.read)}</span>` : ''}</a>` : ''}${counts.spam || filter === 'spam' ? chip('spam', 'Spam', counts.spam) : ''}</nav>
${filter === 'answer' && !find ? require('./portal-starts').gathered(starts) : ''}
<div id="mm-rows">${rows({ user, items, filter, find })}</div>` });
}

// ---------- one conversation ----------
// Plain words with their web addresses made tappable. The address itself stays in view, so nobody taps blind.
function words(text, links) {
  const t = String(text || ''); if (!links) return t;
  return t.split(/(https?:\/\/[^\s<>"]+)/i).map((p, i) => {
    if (i % 2 === 0) return p;
    const end = (/[.,;:!?)\]]+$/.exec(p) || [''])[0], u = p.slice(0, p.length - end.length); let show = u;
    try { const x = new URL(u); show = x.host + (x.pathname + x.search).replace(/\/$/, ''); if (show.length > 46) show = show.slice(0, Math.max(x.host.length + 1, 44)) + '…'; } catch { return p; }
    return html`<a href="${u}" target="_blank" rel="noopener noreferrer nofollow">${show}</a>${end}`;
  });
}
const RISKY = /\.(exe|msi|bat|cmd|com|scr|pif|js|jse|vbs|vbe|wsf|hta|ps1|jar|apk|dmg|pkg|app|lnk|reg|dll|iso|img|html?|xhtml|svg|xll|docm|xlsm|pptm)$/i;
const risky = a => RISKY.test(a.name || '') || /^(text\/html|image\/svg|application\/(x-msdownload|x-msdos|javascript|java-archive|vnd\.android))/i.test(a.type || '');
function files(m) {
  const list = m.atts.filter(a => !a.inline || !m.has_html); if (!list.length) return '';
  return html`<ul class="mm-files">${list.map(a => a.doc ? html`<li><span class="mm-file">${I.file}<span><b>${a.name}</b><small>PDF · ${size(a.size)}</small></span></span></li>` : risky(a) ? html`<li><span class="mm-file off">${I.warn}<span><b>${a.name}</b><small>This kind of file can harm a phone or computer, so it doesn’t open here</small></span></span></li>`
    : html`<li><a class="mm-file" href="/admin/mails/m/${m.id}/file/${a.part}" target="_blank" rel="noopener">${/^image\//.test(a.type) ? I.image : I.file}<span><b>${a.name}</b><small>${[size(a.size), 'Tap to open'].filter(Boolean).join(' · ')}</small></span></a></li>`)}</ul>`;
}
function bubble(m, { user, main, last }) {
  const out = m.dir === 'out', { top, rest } = TX.split(m.live !== undefined ? m.live : m.body), cut = top.length > 40000;
  const text = cut ? top.slice(0, 40000) + '…' : top, link = !m.spam;
  return html`<li class="mm-m ${out ? 'out' : ''}" ${last ? raw('id="latest"') : ''}>
<div class="mm-meta">${out ? html`<b>${m.by_name ? first(m.by_name) : 'Sent from the mailbox'}</b><span>to ${m.to_list.map(p => p.email).join(', ')}${m.cc_list.length ? ', copy to ' + m.cc_list.map(p => p.email).join(', ') : ''}</span>` : html`<b>${m.from_name || m.from_email}</b>${m.from_name ? html`<span>${m.from_email}</span>` : ''}`}${time(m.at)}</div>
${main && m.audience === 'owner' && !out ? html`<div class="mm-tags">${only(m.kind)}</div>` : ''}
${m.fwd ? html`<div class="mm-fwd">${I.fwd}<span><b>${m.fwd.by} passed this on.</b> The email itself gives the name and address above${m.fwd.date ? html`, and says it was written on ${m.fwd.date}` : ''}.${m.fwd.note ? html`<br>${m.fwd.by} added: “${m.fwd.note.slice(0, 1500)}”` : ''}</span></div>` : ''}
${m.warn ? html`<p class="mm-warn">${I.warn}<span>${m.warn}</span></p>` : ''}
${m.sealed ? html`<p class="mm-none">${m.sealed}</p>` : text ? html`<div class="mm-text">${words(text, link)}</div>` : html`<p class="mm-none">${m.atts.length ? 'No words, only files.' : m.has_html ? 'This email is a picture or a design. Open it below to see it.' : 'This email is empty.'}</p>`}
${rest ? html`<details class="mm-old"><summary>Earlier messages</summary><div class="mm-text">${words(rest.slice(0, 40000), link)}</div></details>` : ''}
${files(m)}
${!out && m.has_html && !m.spam ? html`<details class="mm-orig" data-src="/admin/mails/m/${m.id}/original"><summary>See it as it was sent</summary><div class="mm-frame"></div><p class="hint">Pictures from the internet are off, because loading them can tell the sender you opened it. <button type="button" class="linkish" data-pics>Show pictures</button></p></details>` : ''}
${main && !out && m.kind !== 'system' && m.askEach ? html`<form method="post" action="/admin/mails/m/${m.id}/${m.audience === 'owner' ? 'share' : 'private'}" class="mm-each"><button class="linkish">${m.audience === 'owner' ? 'Share this email with the directors' : 'Keep this email to me'}</button></form>` : ''}</li>`;
}
function show({ user, c, a, nonce, draft = {}, writers = [], flash, error, newer, lead }) {
  const main = M.isMain(user), s = c.sum, ms = c.msgs, owners = ms.filter(m => m.audience === 'owner'), mixed = owners.length > 0 && owners.length < ms.length, D = a && a.as === 'me' ? require('../lib/docs').available() : [];
  const inc = ms.filter(m => m.dir === 'in'), who = s.who, name = (who.from_name || who.from_email).slice(0, 60), id = c.thread.id, spam = s.spam;
  const post = (act, label, cls = 'btn btn-outline btn-sm', extra = '') => html`<form method="post" action="/admin/mails/${id}/${act}" ${raw(extra)}><button class="${cls}">${label}</button></form>`;
  const NAME = { me: `${M.senderName(user, 'me')}, with your signature`, company: 'Maple Journey, without your name', library: `${M.LIB_FROM}, without your name` };
  const as = a && (a.names.includes(draft.as) ? draft.as : a.as);
  return page({ title: s.subject, user, data: `data-thread="${id}" data-last="${ms[ms.length - 1].id}"`, body: html`
${back('/admin/mails', 'Mails')}
${notice(flash, error)}
<div class="mm-title"><h1>${s.subject}</h1><p class="muted">${s.answered ? html`<span class="mm-tag mm-ok">${I.reply}${s.answered.by_name ? first(s.answered.by_name) + ' replied' : 'Replied'}</span>` : s.done ? html`<span class="mm-tag mm-ok">${I.check}Done${s.doneBy ? ' · ' + s.doneBy : ''}</span>` : s.needs ? html`<span class="mm-tag mm-hot">To answer</span>` : ''}${lead ? html` <a href="/admin/leads/${lead.id}">See their enquiry ${lead.ref}</a>` : ''}</p></div>
${spam ? html`<div class="mm-bar bad"><div>${I.warn}<span><b>This looks like spam</b>Nobody was alerted. Don’t answer it, and don’t type its links anywhere.</span></div>${post('notspam', 'Not spam')}</div>` : ''}
${owners.length === ms.length ? html`<div class="mm-bar"><div>${I.lock}<span><b>Only you can see this${s.kind && LABEL[s.kind] ? ': ' + (s.kind === 'id' ? LABEL.id : LABEL[s.kind].toLowerCase()) : ''}</b>${{ code: 'Codes and password mail stay with you. They aren’t copied into the portal.', id: 'Passports and ID cards stay with you until you share them.', library: 'Library mail comes to you alone while that is switched on in Mail settings.', unsure: 'The portal couldn’t tell what this is, so you see it first.', rule: 'You chose to keep this to yourself.', system: 'A message from the portal itself.' }[s.kind] || ''}</span></div>${s.kind !== 'system' ? post('share', 'Share with the directors', 'btn btn-outline btn-sm', `data-sure="Share this whole conversation with ${M.people().filter(p => p.email !== user.email).map(p => first(p.name)).join(' and ').replace(/["<>&]/g, '') || 'the team'}? They will be able to read and answer it."`) : ''}</div>` : ''}
${c.hidden ? html`<p class="mm-hid">${I.lock}${c.hidden === 1 ? 'One email here is private.' : `${c.hidden} emails here are private.`} Ask ${M.ownerName()} if you need ${c.hidden === 1 ? 'it' : 'them'}.</p>` : ''}
<ul class="mm-convo">${ms.map((m, i) => bubble({ ...m, askEach: mixed }, { user, main, last: i === ms.length - 1 }))}</ul>
<p class="mm-live" id="mm-live" role="status" aria-live="polite">${writers.length ? `${writers.join(' and ')} ${writers.length > 1 ? 'are' : 'is'} writing an answer…` : ''}</p>
${a && !spam ? html`<form class="card mm-reply" id="reply" method="post" action="/admin/mails/${id}/reply">
${newer ? html`<p class="mm-warn">${I.warn}<span><b>${newer.dir === 'out' ? `${first(newer.by_name) || 'Someone'} answered while you were writing.` : 'A new email came in while you were writing.'}</b> It’s shown above. Your words are still here, so read it first and then send if you still want to.</span></p>` : ''}
<input type="hidden" name="nonce" value="${nonce}"><input type="hidden" name="seen" value="${ms[ms.length - 1].id}">
<label class="mm-lab" for="mm-body">Reply to ${name}</label>
<textarea id="mm-body" name="body" required maxlength="20000" placeholder="Write your answer here">${draft.body || ''}</textarea>
${a.choices.length > 1 ? html`<div class="mm-warn">${I.warn}<span><b>This email asks for answers at a different address.</b> Choose where yours goes:<span class="mm-pick">${a.choices.map(x => html`<label><input type="radio" name="to" value="${x}" ${x === (draft.to || a.to) ? raw('checked') : ''}> ${x}${x === a.last.from_email ? ' (who wrote it)' : ''}</label>`)}</span></span></div>` : html`<input type="hidden" name="to" value="${a.choices[0]}">`}
${a.robot ? html`<p class="hint">This address may not read answers: it looks automatic.</p>` : ''}
${a.names.length > 1 ? html`<div class="field"><label for="mm-as">Send it as</label><select id="mm-as" name="as">${a.names.map(k => html`<option value="${k}" ${k === as ? raw('selected') : ''}>${NAME[k]}</option>`)}</select></div>` : ''}
${D.length || a.others.length ? html`<details class="mm-more" ${(draft.docs || []).length || (draft.cc || []).length ? raw('open') : ''}><summary>${I.clip}${a.others.length ? 'Add a document or a copy' : 'Add a document'}</summary>
${a.others.length ? html`<fieldset><legend>Also send a copy to</legend>${a.others.map(x => html`<label><input type="checkbox" name="cc" value="${x}" ${(draft.cc || []).includes(x) ? raw('checked') : ''}> ${x}</label>`)}</fieldset>` : ''}
${D.length ? html`<fieldset><legend>Documents</legend>${D.map(d => html`<label><input type="checkbox" name="docs" value="${d.slug}" ${(draft.docs || []).includes(d.slug) ? raw('checked') : ''}> ${d.title} <small>PDF · ${size(d.kb * 1024)}</small></label>`)}</fieldset>` : ''}</details>` : ''}
${a.check ? html`<label class="mm-sure"><input type="checkbox" name="sure" value="1" required ${draft.sure ? raw('checked') : ''}><span>I checked this address: <b>${a.to}</b><small>It was read from the email ${a.last.fwd.by} passed on. Compare it with the address you wrote to, or their website.</small></span></label>` : ''}
<button class="btn btn-primary mm-send" type="submit">Send</button>
<p class="hint">Goes to ${a.choices.length > 1 ? 'the address you choose' : a.to} from info@maplejourney.tech${a.names.length > 1 ? '' : ` as “${M.senderName(user, 'me')}”, with your signature`}. Everyone who can see this conversation sees your answer.</p></form>`
  : !spam && !a ? html`<p class="mm-none">There’s nobody to answer here.</p>` : ''}
<div class="mm-acts">${s.needs ? post('done', 'No answer needed') : s.done && !s.answered ? post('open', 'Put back in To answer') : ''}${!spam && owners.length < ms.length ? post('spam', 'Mark as spam') : ''}${main && owners.length < ms.length ? html`<form method="post" action="/admin/mails/${id}/private" data-sure="Keep this whole conversation to yourself? The others won’t see it any more."><button class="btn btn-outline btn-sm">Keep it to me</button><label><input type="checkbox" name="always" value="1"> Also keep new mail from ${inc.length ? inc[0].from_email : 'this sender'} to me</label></form>` : ''}</div>` });
}

// ---------- the owner's settings ----------
function settings({ user, flash, error }) {
  const T = require('../lib/team'), SIG = require('../lib/signature'), h = M.status(), can = new Set(M.people().map(p => p.email));
  return page({ title: 'Mail settings', user, body: html`${back('/admin/mails', 'Mails')}<h1 class="adm-h1" style="margin-bottom:14px">Mail settings</h1>${notice(flash, error)}
<form method="post" action="/admin/mails/settings" class="card mm-set"><h2>Who can open Maple Journey Mails</h2><div class="mm-people">${T.active().map(u => html`<label><input type="checkbox" name="who" value="${u.email}" ${can.has(u.email) ? raw('checked') : ''} ${u.email === user.email ? raw('checked disabled') : ''}><span><b>${u.name}${u.email === user.email ? ' (you)' : ''}</b><small>${SIG.isGeneric(u) ? 'A shared sign-in: nobody could tell who read or answered' : u.title || u.email}</small></span></label>`)}</div>
<h2>Senders only you see</h2><label class="sr-only" for="mm-s">Senders kept private</label><textarea id="mm-s" name="senders" placeholder="name@example.com&#10;example.org">${(T.settings().mails_private || []).join('\n')}</textarea><p class="hint">One email address or website per line. Codes, password mail and ID papers already come to you only, so they don’t need adding.</p>
<div class="mm-people"><label><input type="checkbox" name="library" value="1" ${M.libraryPrivate() ? raw('checked') : ''}><span><b>Keep new library mail to me</b><small>Off: every director sees letters about the books</small></span></label></div>
<h2>Mail you pass on</h2><label for="mm-o" class="sr-only">Your other email addresses</label><textarea id="mm-o" name="own" placeholder="you@example.com">${(T.settings().mails_own || []).join('\n')}</textarea><p class="hint">When you forward an email to info@ from one of your own addresses, the page shows who first wrote it, so anyone here can answer them. Add yours above, one per line. ${[...M.ownAddresses().keys()].length ? html`It already knows ${[...M.ownAddresses().keys()].join(', ')}.` : ''}</p>
<button class="btn btn-primary">Save</button></form>
<div class="card mm-set"><h2>The mailbox</h2><p>${!h.configured ? 'Not connected yet.' : h.ok ? html`${h.address} is connected. Last checked ${time(h.at)}.` : h.why === 'password' ? `${h.address} refused the password.` : `Connecting to ${h.address}…`}</p><p class="hint">The portal only reads the mailbox. It never deletes, moves or marks anything as read there, so other mail apps keep working as before.</p></div>` });
}
module.exports = { list, rows, show, settings, risky };

'use strict';
// One person: what they said, how far along they are, and the answer. Every form here posts to the same place as before.
const { html, raw } = require('../lib/html');
const { company } = require('../content/site');
const T = require('../lib/team');
const S = require('./portal-shell');
const { ic, label, first: firstName, av, mins, span, digits, from } = require('./portal-kit');

const nameOf = e => { const u = T.byEmail(e); return u ? u.name : (e || 'Unassigned'); };
const fmt = iso => { try { return new Date(iso).toLocaleString('en-GB', { dateStyle: 'medium', timeStyle: 'short', timeZone: 'Africa/Accra' }); } catch { return iso; } };
const ago = iso => { const t = span(mins(iso)); return t === 'just now' ? t : t + ' ago'; };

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

function leadDetail({ lead, notes, user, flash, quotes = [], pricer = null, fromMails = false, booking = null }) {
  const L = lead, own = T.isOwner(user);
  const fields = [['Reference', L.ref], ['Promo', L.promo], ['Email', L.email], ['Phone / WhatsApp', L.phone], ['Company', L.company], ['Agency', L.agency_name], ['Country', L.country], ['Needs', (L.needs || []).join(', ')], ['Budget', L.budget ? `${L.budget}${L.currency ? ' ' + L.currency : ''}` : ''], ['Timeline', L.timeline], ['Existing site', L.existing_url], ['Files', L.files_link], ['Heard from', L.heard_from], ['Source', [L.utm_source, L.utm_medium, L.utm_campaign].filter(Boolean).join(' / ')], ['Landing page', L.landing_page], ['Referrer', L.referrer], ['Received', fmt(L.created_at)], ['First reply', L.first_reply_at ? fmt(L.first_reply_at) : '']].filter(f => f[1]);
  const wa = digits(L.phone);
  const tpls = templates(L);
  const aiOn = require('../lib/assistant').configured();
  const T2 = Object.fromEntries(tpls);
  const sendDocs = require('../lib/docs').available();
  const choices = L.type === 'CAREERS' ? [
    { label: 'Invite to a call', text: T2['Invite to call'], ai: 'Invite them to a short get-to-know-you call this week and ask which days and times suit them.' },
    { label: 'Ask for their work', text: `Hi ${firstName(L.name)},\n\nThanks for applying to Maple Journey. Could you send us a few examples of your work, or a link to your portfolio or GitHub?`, ai: 'Thank them and ask for a few examples of their work or a portfolio link.' },
    { label: 'Say no kindly', text: T2['Not this time'], ai: 'Kindly say we will not move forward this time and we will keep their details on file.' }
  ] : [
    { doc: L.type === 'PROFILE' ? '' : 'profile', label: 'Say thanks & book a call', text: T2['Book a call'] || tpls[0][1], ai: 'Thank them warmly for getting in touch, show you understood what they need in one sentence, and offer a short call this week: ask for two times that suit them, or their WhatsApp number.' },
    { doc: 'brief', label: 'Ask for more details', text: T2['Ask for details'] || tpls[0][1], ai: 'Ask two or three short, friendly questions we still need before we can quote (only things they have not already told us).' },
    { doc: 'how', label: 'Send the proposal', text: T2['Proposal ready'] || tpls[0][1], ai: 'Tell them the proposal is ready at [link to proposal], say in one sentence what it covers (scope, timeline, price), and offer to walk them through it on a call.' },
    { label: 'Follow up', text: T2['Follow up'] || T2['Follow up on profile'] || tpls[0][1], ai: 'Write a short, friendly follow-up to our last message asking if they would still like to go ahead, and offer to answer questions.' },
    { label: 'Say no politely', text: T2['Not a fit'] || tpls[0][1], ai: 'Politely say this request is not the right fit for us, thank them, and wish them well.' },
    ...(aiOn ? [{ label: 'Write it for me', text: null, ai: '' }] : [])
  ];
  const others = T.active().filter(u => u.email !== L.assigned_to);
  const P = require('../lib/smtp-pool');
  const sendsFrom = require('../lib/mail').sharedMode() ? `${company.email} as “${firstName(user.name)} at Maple Journey”` : user.mailbox && P.mailboxStatus(user.mailbox) === 'ok' ? user.mailbox : `${(P.accounts()[0] || {}).user || 'the shared address'} (replies come to ${user.mailbox || user.email})`;
  const back = fromMails ? ['/admin/mails', 'Mails'] : L.spam ? ['/admin?view=spam', 'Spam'] : own && L.assigned_to !== user.email ? ['/admin?view=all', 'Leads'] : ['/admin', 'Today'];
  const flow = ['NEW', 'CONTACTED', 'CALL_BOOKED', 'PROPOSAL_SENT', 'WON'], at = flow.indexOf(L.status), lost = L.status === 'LOST';
  const log = notes.slice().reverse().map(n => {
    const k = n.kind === 'email_sent' ? 'out' : n.kind === 'note' ? 'note' : n.kind === 'email_not_sent' || n.kind === 'overdue' ? 'warn' : 'sys', by = n.author || 'System', when = html`<time title="${fmt(n.created_at)}">${ago(n.created_at)}</time>`;
    if (k === 'sys') { const line = n.body.split('\n')[0], to = (line.match(/^[A-Z_]+ → ([A-Z_]+)$/) || [])[1]; return html`<li class="p-log">${n.author ? firstName(n.author) + (to ? ' ' : ': ') : ''}${to ? 'moved this to ' + label(to) : line} · ${when}</li>`; };
    return html`<li class="p-bub ${k}"><p>${k === 'out' ? String(n.body).replace(/^To:[^\n]*\n/, '') : n.body}</p><small>${k === 'out' ? 'Email from ' + by : k === 'note' ? 'Note by ' + by + ', only the team sees it' : label(n.kind)} · ${when}</small></li>`;
  });
  return S.shell({ title: `${L.ref ? L.ref + ' · ' : ''}${L.name}`, user, page: 'lead', active: fromMails ? 'mails' : own && L.assigned_to !== user.email ? 'all' : 'mine', body: html`<div class="p-lead"><p class="p-back"><a href="${back[0]}">${ic('back')}${back[1]}</a></p>
${flash ? html`<p class="notice" role="status">${flash}</p>` : ''}
${L.spam ? html`<div class="p-spam"><div><b>Marked as spam</b><span>Nobody was alerted and no reply was sent. Don’t click links in it or reply.</span></div>${own ? html`<form method="post" action="/admin/leads/${L.id}/notspam"><button class="btn p-line btn-sm">Not spam: move to the queue</button></form>` : ''}</div>` : ''}
<div class="p-cols"><div class="p-a">
<header class="p-nm">${av(L.name, true)}<div><h1>${L.name}</h1><p>${[from(L), L.company, L.country].filter(Boolean).join(', ')}${L.ref ? html` <span class="ref">${L.ref}</span>` : ''}</p></div>${!L.spam && L.status === 'NEW' && !L.first_reply_at ? html`<span class="p-late ${T.isOverdue(L) ? '' : 'ok'}">Waiting ${span(mins(L.created_at), true)}</span>` : ''}</header>
<div class="p-reach">${wa ? html`<a class="btn p-line" href="https://wa.me/${wa}" rel="noopener">${ic('chat')}WhatsApp</a><a class="btn p-line" href="tel:+${wa}">${ic('phone')}Call</a>` : ''}${L.email ? html`<a class="btn p-line" href="mailto:${L.email}">${ic('mails')}Email</a>` : ''}</div>
<form class="p-steps" method="post" action="/admin/leads/${L.id}/status"><div data-tour="steps" role="group" aria-label="How far along. Tap a step to move them.">${flow.map((k, i) => html`<button type="submit" name="status" value="${k}" class="${lost ? '' : i < at ? 'on' : i === at ? 'on now' : ''} ${k}" ${i === at ? raw('aria-current="step"') : ''}>${label(k)}</button>`)}</div>
<p>${lost ? html`<span class="p-st LOST">Lost</span><button type="submit" name="status" value="NEW" class="linkish">Open again</button>` : html`<button type="submit" name="status" value="LOST" class="linkish">Mark as lost</button>`}${(T.settings().handover_won && T.settings().handover_won !== L.assigned_to && L.status !== 'WON') ? html`<span class="hint">Marking it Won hands it to ${nameOf(T.settings().handover_won)} for delivery.</span>` : ''}</p></form>
<ul class="p-conv" aria-label="Conversation and history"><li class="p-bub" data-tour="msg"><p>${L.description || (L.needs || []).join(', ') || 'They left no message.'}</p><small>${firstName(L.name)} · <time title="${fmt(L.created_at)}">${ago(L.created_at)}</time></small></li>${log}</ul>
${!L.email ? html`<div class="p-noemail"><b>No email address</b><p>${L.type === 'CALL' ? 'This caller didn’t leave an email.' : 'There’s no email for this person.'} ${L.phone ? html`Call or WhatsApp them on <b>${L.phone}</b>, then add a note.` : 'Look in the message above for any contact details they gave.'}</p></div>` : ''}
${booking ? require('./bookings').leadCard({ lead: L, ...booking }) : ''}
<form class="p-write" ${!L.email ? raw('hidden') : ''} method="post" action="/admin/leads/${L.id}/reply" id="reply" data-tour="reply"><h2>Reply to ${firstName(L.name)}</h2>
<div class="r-tiles" data-tour="tiles" role="group" aria-label="What do you want to say?">${choices.map((c, i) => html`<button type="button" class="r-tile" data-i="${String(i)}">${c.label}</button>`)}</div>
<p class="r-status" id="ai-msg" role="status" aria-live="polite"></p>
<label for="body" class="sr-only">Message</label><textarea id="body" name="body" required class="r-body" data-tour="message">Hi ${firstName(L.name)},\n\n</textarea>
${sendDocs.length ? html`<details class="r-more" id="r-docs" data-tour="docs"><summary>${ic('clip')}Add a document</summary><div class="r-docs">${sendDocs.map(d => html`<label class="r-doc"><input type="checkbox" name="docs" value="${d.slug}"><span><b>${d.title}</b><small>PDF · ${d.kb > 1024 ? (d.kb / 1024).toFixed(1) + ' MB' : d.kb + ' KB'}</small></span></label>`)}</div></details>` : ''}
<details class="r-more"><summary>${ic('gear')}Subject${aiOn ? ' and assistant' : ''}</summary>
<div class="field"><label for="subject">Subject</label><input type="text" id="subject" name="subject" value="Re: your ${L.type === 'CAREERS' ? 'application' : L.type === 'CONTACT' ? 'message' : 'project'} with ${company.short}${L.ref ? ` [${L.ref}]` : ''}" required maxlength="200"></div>
${aiOn ? html`<div class="field"><label for="ai-ins">Tell the assistant what to say</label><input type="text" id="ai-ins" maxlength="1000" placeholder="e.g. offer a call on Thursday at 3pm"></div>
<div class="btns"><button type="button" class="btn p-line btn-sm" id="ai-custom">Write it</button><button type="button" class="btn p-line btn-sm" id="ai-improve">Make my text better</button></div>` : ''}</details>
<button class="btn p-main r-send" type="submit" data-tour="send">Send to ${firstName(L.name)}</button>
<p class="hint">Goes from ${sendsFrom} with your signature. A copy is kept above.</p>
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
tiles.forEach(function(b){b.addEventListener('click',function(){tiles.forEach(function(x){x.classList.remove('on')});b.classList.add('on');var c=C[+b.dataset.i];document.querySelectorAll('.r-doc input').forEach(function(x){x.checked=!!c.d&&x.value===c.d});var dd=document.getElementById('r-docs');if(dd&&c.d)dd.open=true;draft(c.ai,c.t);});});
var cu=document.getElementById('ai-custom'),im=document.getElementById('ai-improve'),ins=document.getElementById('ai-ins');
if(cu)cu.onclick=function(){if(!ins.value.trim()){ins.focus();return;}draft(ins.value,null);};
if(im)im.onclick=function(){var cur=body.value.trim();if(cur.replace(/^Hi [^,]*,?/,'').trim().length<5){say('Type a few words first, then tap “Make my text better”.','bad');return;}draft(ins?ins.value:'',null,cur);};
document.getElementById('reply').addEventListener('submit',function(e){var v=body.value;if(v.replace(/^Hi [^,]*,?/,'').trim().length<5){e.preventDefault();say('The message is empty. Tap one of the buttons above, or type your message.','bad');body.focus();return;}
var m=v.match(/\\[[^\\]]{1,60}\\]/);if(m&&!confirm('There is still '+m[0]+' in your message. Send anyway?')){e.preventDefault();var i=v.indexOf(m[0]);body.focus();body.setSelectionRange(i,i+m[0].length);return;}
document.querySelector('.r-send').textContent='Sending…';});
if(location.hash==='#reply'){var f=function(){document.getElementById('reply').scrollIntoView({block:'start'});};if(document.readyState==='complete')f();else addEventListener('load',f);}})();</script></form></div>
<aside class="p-b">${L.type !== 'CAREERS' ? require('./quotes').leadCard({ user, lead: L, quotes, pricer }) : ''}
<section class="p-facts"><h2>About them</h2><dl><div><dt>Looked after by</dt><dd>${L.assigned_to ? nameOf(L.assigned_to) : 'Nobody yet'}</dd></div>${fields.map(([k, v]) => html`<div><dt>${k}</dt><dd>${/^https?:\/\//.test(v) ? html`<a href="${v}" rel="noopener noreferrer" target="_blank">${v}</a>` : v}</dd></div>`)}</dl></section>
${others.length ? html`<form class="p-give" id="give" method="post" action="/admin/leads/${L.id}/assign"><h2>Give to someone</h2>
<div class="field"><label for="to">To</label><select id="to" name="to">${others.map(u => html`<option value="${u.email}">${u.name}${u.title ? ' · ' + u.title : ''}</option>`)}</select></div>
<div class="field"><label for="anote">Note for them ${own ? html`<span class="muted">(optional)</span>` : ''}</label><textarea id="anote" name="note" ${own ? '' : raw('required')} placeholder="What they need to know"></textarea></div>
<button class="btn p-line" type="submit">Give it to them</button><p class="hint">They get an email. ${own ? '' : 'You won’t see this lead afterwards.'}</p></form>` : ''}
<form class="p-give" method="post" action="/admin/leads/${L.id}/notes"><h2>Add a note</h2>
<div class="field"><label for="note">Only the team sees this</label><textarea id="note" name="note" required></textarea></div><button class="btn p-line" type="submit">Save note</button></form>
${!L.spam ? html`<form class="p-last" method="post" action="/admin/leads/${L.id}/spam" onsubmit="return confirm('Move this to Spam? Nobody will be alerted about it again.')"><button class="linkish">Move to spam</button></form>` : ''}</aside></div></div>` });
}

module.exports = leadDetail;

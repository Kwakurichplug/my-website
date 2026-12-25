'use strict';
// "My signature": each director draws or types their own signature here, once.
const { html, raw } = require('../lib/html');
const { company } = require('../content/site');
const { asset } = require('../lib/assets');

const firstName = n => String(n || '').trim().split(/\s+/)[0];
const when = iso => { try { return new Date(iso).toLocaleString('en-GB', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit', timeZone: 'Africa/Accra' }) + ' (Accra)'; } catch { return ''; } };
const I = {
  draw: '<path d="M4 20l1-4.500L16.500 4a2.100 2.100 0 0 1 3 3L8 18.500z"/><path d="M14.500 6l3 3"/>', type: '<path d="M5 7V5h14v2M12 5v14M9 19h6"/>',
  undo: '<path d="M9 7L4.500 11.500 9 16"/><path d="M5 11.500h9a5 5 0 0 1 0 10h-2"/>', clear: '<path d="M5 7h14M10 4h4M7 7l1 13h8l1-13"/>',
  you: '<circle cx="12" cy="8" r="3.500"/><path d="M5 20c.6-4 3.300-6 7-6s6.400 2 7 6"/>', tap: '<path d="M6 3h9l4 4v14H6z"/><path d="M9.500 14l2 2 4-4.500"/>', bell: '<path d="M6 9a6 6 0 0 1 12 0c0 6 2.500 7.500 2.500 7.500h-17S6 15 6 9M10 20a2.200 2.200 0 0 0 4 0"/>', check: '<path d="M5 12.500l4.500 4.500L19 7.500"/>'
};
const svg = (n, s = 20) => raw(`<svg viewBox="0 0 24 24" width="${s}" height="${s}" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${I[n]}</svg>`);
const WHAT = { saved: 'You saved your signature', changed: 'You changed your signature', removed: 'You removed your signature', cleared: 'Removed, because your password was set by someone else or from a link', password: 'Your password was set by someone else or from a link' };
const ROLE = 'Director'; // how a signer is named under a signature, whatever their job title in the portal

const sigSvg = shape => shape ? raw(`<svg class="sg-ink" viewBox="${shape.box.join(' ')}" preserveAspectRatio="xMidYMax meet" aria-hidden="true"><path d="${shape.d}"/></svg>`) : '';
const paper = (user, shape) => html`<figure class="sg-paper" id="sg-paper"><img src="/img/sample-letter.webp" width="1075" height="1520" alt="Sample welcome letter to a made-up store" loading="lazy"><div class="sg-paper-sig" id="sg-on-letter">${sigSvg(shape)}</div><div class="sg-paper-name"><b>${user.name}</b><span>${ROLE}, ${company.name}</span></div><figcaption>Sample letter. The store is made up.</figcaption></figure>`;

// The working part, also used by the private preview.
function body({ user, sig, ready = [], history = [] }) {
  const has = !!(sig && sig.shape), first = firstName(user.name);
  return html`<div class="sg" id="sg" data-has="${has ? '1' : ''}" data-hands="${asset('js/hands.json')}">
<header class="sg-head"><h1 class="adm-h1">My signature</h1><p>${has ? 'It’s saved. Each letter or agreement now needs one tap from you.' : 'Save it once. After that, each letter or agreement needs one tap from you.'}</p></header>
${sig && sig.broken ? html`<p class="notice bad" role="alert">Your saved signature can’t be opened any more. Please add it again.</p>` : ''}
<div class="sg-cols"><div class="sg-main">
<section class="sg-saved" id="sg-saved" ${has ? '' : raw('hidden')} aria-label="Your saved signature">
<div class="sg-foot"><span class="sg-regards">Warm regards,</span><div class="sg-show" id="sg-show">${has ? sigSvg(sig.shape) : ''}</div><i class="sg-line"></i><b>${user.name}</b><span>${ROLE}, ${company.name}</span></div>
<div class="sg-saved-row"><span class="sg-ok">${svg('check', 16)}<span id="sg-when">${has ? 'Saved ' + when(sig.saved_at) : 'Saved just now'}</span></span><button type="button" class="sg-link" id="sg-change">Change</button><button type="button" class="sg-link bad" id="sg-remove">Remove</button></div></section>

<form class="sg-edit" id="sg-form" method="post" action="/admin/signature" ${has ? raw('hidden') : ''}>
<div class="sg-tabs" role="tablist" aria-label="How to sign"><button type="button" role="tab" id="sg-t-draw" aria-controls="sg-p-draw" aria-selected="true">${svg('draw', 18)}Draw it</button><button type="button" role="tab" id="sg-t-type" aria-controls="sg-p-type" aria-selected="false" tabindex="-1">${svg('type', 18)}Type it</button><i aria-hidden="true"></i></div>
<div class="sg-foot sg-pad-card"><span class="sg-regards">Warm regards,</span>
<div id="sg-p-draw" role="tabpanel" aria-labelledby="sg-t-draw" class="sg-pad" tabindex="0" aria-label="Sign here with your finger or mouse"><svg id="sg-pad" aria-hidden="true"><path id="sg-live"/></svg><span class="sg-hint" id="sg-hint">Sign here with your finger</span><div class="sg-tools"><button type="button" id="sg-undo" disabled>${svg('undo', 18)}Undo</button><button type="button" id="sg-clear" disabled>${svg('clear', 18)}Clear</button></div></div>
<div id="sg-p-type" role="tabpanel" aria-labelledby="sg-t-type" class="sg-type" hidden><label for="sg-text">Your name</label><input type="text" id="sg-text" maxlength="60" autocomplete="name" value="${user.name}" spellcheck="false"><div class="sg-hands" id="sg-hands" role="radiogroup" aria-label="Pick a style"></div></div>
<i class="sg-line"></i><b>${user.name}</b><span>${ROLE}, ${company.name}</span></div>
<p class="sg-turn" id="sg-turn">Turn your phone sideways for more room.</p>
<div class="sg-save"><label for="sg-pw">Your portal password <span>so nobody else can save one for you</span></label><div class="pw-wrap"><input type="password" id="sg-pw" name="password" autocomplete="current-password" required><button type="button" class="pw-toggle" id="sg-eye" aria-pressed="false">Show</button></div>
<p class="sg-err" id="sg-err" role="alert" hidden></p>
<div class="sg-btns"><button class="btn btn-primary" id="sg-go">Save my signature</button><button type="button" class="btn btn-outline" id="sg-cancel" ${has ? '' : raw('hidden')}>Keep the old one</button></div></div></form>

<ul class="sg-facts">
<li>${svg('you')}<div><b>Only you can add it</b><span>Nobody else can save, change or see it here. It shows only on what you sign.</span></div></li>
<li>${svg('tap')}<div><b>One tap for each document</b><span>It goes on a letter or agreement only when you open that one and tap Sign.</span></div></li>
<li>${svg('bell')}<div><b>You always hear about it</b><span>You get an alert and an email whenever it’s saved, changed or removed.</span></div></li></ul>
${ready.length ? html`<section class="sg-team" aria-label="Who is ready to sign"><h2>Ready to sign</h2><ul id="sg-ready">${ready.map(r => html`<li class="${r.ready ? 'on' : ''}" ${r.id === user.id ? raw('data-me') : ''}><i>${svg('check', 14)}</i><b>${firstName(r.name)}</b><span>${r.ready ? 'Ready' : 'Not yet'}</span></li>`)}</ul></section>` : ''}
${history.length ? html`<details class="sg-log"><summary>What happened with my signature</summary><ul>${history.map(h => html`<li><span>${WHAT[h.what] || h.what}</span><time>${when(h.at)}</time></li>`)}</ul></details>` : ''}
</div>
<aside class="sg-side" aria-label="How it looks on a letter"><h2>On a letter</h2>${paper(user, has ? sig.shape : null)}</aside></div>
<p class="sg-live" id="sg-say" role="status"></p></div>
${has ? html`<script type="application/json" id="sg-data">${raw(JSON.stringify({ kind: sig.kind, strokes: sig.strokes }).replace(/</g, '\\u003c'))}</script>` : ''}
<link rel="stylesheet" href="${asset('css/signature.css')}"><script src="${asset('js/ink.js')}" defer></script><script src="${asset('js/signature.js')}" defer></script>`;
}
const page = o => require('./admin').shell({ title: 'My signature', user: o.user, active: 'signature', page: 'signature', body: body(o) });

// Signed in by an emailed link: that proves they can read the mailbox, not that they know the password.
const locked = ({ user, error }) => require('./admin').shell({ title: 'My signature', user, active: 'signature', page: 'signature', body: html`<div class="sg" style="max-width:460px"><header class="sg-head"><h1 class="adm-h1">My signature</h1><p>You came in from an emailed link, so please type your password to open this page.</p></header>
${error ? html`<p class="notice bad" role="alert" style="margin-bottom:16px">${error}</p>` : ''}<form class="sg-save" method="post" action="/admin/signature/open"><label for="sg-pw">Your portal password</label><input type="password" id="sg-pw" name="password" autocomplete="current-password" required style="width:100%"><div class="sg-btns"><button class="btn btn-primary">Open my signature</button></div></form>
<p style="color:var(--sg-soft);font-size:14px;margin-top:14px">Forgotten it? Ask another director to send you a new password link.</p></div><link rel="stylesheet" href="${asset('css/signature.css')}">` });

module.exports = { page, body, locked };

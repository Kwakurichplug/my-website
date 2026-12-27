'use strict';
// Proposals & invoices: the team's pages (list, editor, status) and the client's page.
const { html, raw } = require('../lib/html');
const { company } = require('../content/site');
const T = require('../lib/team');
const Q = require('../lib/quotes');
const { back } = require('./portal-kit');

const A = () => require('./admin');
const firstName = n => String(n || '').trim().split(/\s+/)[0], cap = s => s[0].toUpperCase() + s.slice(1);
const nameOf = e => { const u = T.byEmail(e); return u ? u.name : (e || ''); };
const date = d => { if (!d) return ''; try { return new Date(String(d).length === 10 ? d + 'T12:00:00Z' : d).toLocaleDateString('en-GB', { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'Africa/Accra' }); } catch { return d; } };
const when = iso => { try { return new Date(iso).toLocaleString('en-GB', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit', timeZone: 'Africa/Accra' }); } catch { return iso; } };
const theirs = s => String(s).replace(/\byour\b/g, 'their'); // the plan's words are written to the client
const KIND = q => q.kind === 'invoice' ? 'Invoice' : 'Proposal';
const pill = s => { const m = Q.STATUS[s] || Q.STATUS.draft; return html`<span class="qs-pill ${m.tone}">${m.label}</span>`; };
const flash = f => f ? html`<p class="notice" role="status" style="margin-bottom:16px">${f}</p>` : '';
const err = e => e ? html`<p class="notice bad" role="alert" style="margin-bottom:16px">${e}</p>` : '';

// ---------- the money page ----------
// What clients owe on open invoices, one sum for each currency, the biggest pile first.
function owing(quotes, day) {
  const by = {};
  for (const q of quotes) { if (q.kind !== 'invoice' || !['sent', 'viewed', 'reported', 'accepted'].includes(q.status)) continue; const c = by[q.currency] = by[q.currency] || { cur: q.currency, sum: 0, late: 0, n: 0 }, a = Q.amountDue(q); c.sum += a; c.n++; if (q.due_date && q.due_date < day && q.status !== 'reported') c.late += a; }
  return Object.values(by).sort((a, b) => b.n - a.n || b.sum - a.sum);
}
function home({ user, needs, quotes, leads, flash: f }) {
  const K = require('./portal-kit'), lead = id => leads[id] || {}, own = T.isOwner(user), day = new Date().toISOString().slice(0, 10), late = q => q.kind === 'invoice' && ['sent', 'viewed'].includes(q.status) && q.due_date && q.due_date < day;
  const row = q => { const L = lead(q.lead_id), note = late(q) ? `Was due ${date(q.due_date)}` : q.status === 'paid' ? `Paid ${date(q.paid_at)}` : q.kind === 'invoice' && q.due_date ? `Due ${date(q.due_date)}` : q.status === 'viewed' ? `Opened ${when(q.viewed_at)}` : q.sent_at ? `Sent ${when(q.sent_at)}` : 'Not sent yet';
    return html`<li><a class="p-doc" href="/admin/quotes/${q.id}"><b>${L.name || 'Client'}${L.company ? html`<small>, ${L.company}</small>` : ''}</b><span class="am">${Q.money(Q.amountDue(q), q.currency)}</span><span class="s">${KIND(q)} ${q.number}${q.title ? ', ' + q.title : ''}. ${note}</span>${late(q) ? html`<span class="p-st OVERDUE">Late</span>` : pill(q.status)}</a></li>`; };
  const group = (title, list, more = '') => list.length || more ? html`<section class="p-group"><h2 class="p-day">${title}</h2>${more}${list.length ? html`<ul class="p-docs">${list.map(row)}</ul>` : ''}</section>` : '';
  const by = st => quotes.filter(q => [].concat(st).includes(q.status)), owe = owing(quotes, day), top = owe[0], ask = quotes.filter(q => q.kind !== 'invoice' && ['sent', 'viewed'].includes(q.status)), askSum = {};
  for (const q of ask) askSum[q.currency] = (askSum[q.currency] || 0) + Q.amountDue(q);
  const write = needs.length ? html`<ul class="p-docs">${needs.map(n => html`<li class="p-price"><b>${n.lead.name}${n.lead.company ? html`<small>, ${n.lead.company}</small>` : ''}</b><p>${n.note || 'See the lead for details'}</p><small>Asked by ${firstName(n.by)} · ${when(n.at)}</small><div><form method="post" action="/admin/leads/${n.lead.id}/quotes"><button class="btn p-main btn-sm">Write proposal</button></form><a class="btn p-line btn-sm" href="/admin/leads/${n.lead.id}">Open lead</a></div></li>`)}</ul>` : '';
  const urgent = [...by('reported'), ...quotes.filter(late)];
  return A().shell({ title: 'Money', user, active: 'quotes', page: 'quotes', body: html`
<div class="p-ph"><div><h1 class="p-h">Money</h1><p class="p-sub">Proposals and invoices. Every step shows here and on the lead.</p></div>${own ? html`<a class="btn p-line" href="/admin/billing">${K.ic('bank')}Payment details</a>` : ''}</div>
${flash(f)}
${!T.settings().pay_info ? html`<p class="p-warn">${K.ic('warn')}<span>Invoices don’t show how to pay yet. ${own ? html`<a href="/admin/billing">Add your bank or Mobile Money details</a> once and every invoice shows them.` : `Ask ${require('../lib/who').name('owner')} to add the bank or Mobile Money details in Payment details.`}</span></p>` : ''}
${top ? html`<section class="p-owed"><small>Clients owe you</small><strong>${Q.money(top.sum, top.cur)}</strong><div class="bar" aria-hidden="true">${top.late ? html`<i style="flex:${String(Math.round(top.late))};background:#F2B705"></i>` : ''}${top.sum - top.late > 0 ? html`<i style="flex:${String(Math.round(top.sum - top.late))};background:#fff"></i>` : ''}</div>
<ul>${top.late ? html`<li style="--c:#F2B705">Late ${Q.money(top.late, top.cur)}</li>` : ''}${top.sum - top.late > 0 ? html`<li style="--c:#fff">Not late ${Q.money(top.sum - top.late, top.cur)}</li>` : ''}</ul>${owe.length > 1 ? html`<p>And ${owe.slice(1).map(c => Q.money(c.sum, c.cur)).join(', ')} in other currencies.</p>` : ''}${ask.length ? html`<p>${Object.entries(askSum).map(([c, n]) => Q.money(n, c)).join(' and ')} more is waiting for a client to say yes.</p>` : ''}</section>`
    : quotes.length || needs.length ? html`<section class="p-owed none"><small>Clients owe you</small><strong>Nothing right now</strong>${ask.length ? html`<p>${Object.entries(askSum).map(([c, n]) => Q.money(n, c)).join(' and ')} is waiting for a client to say yes.</p>` : ''}</section>` : ''}
${group('Needs you', urgent, write)}
${group('Waiting for the client', by(['sent', 'viewed', 'accepted']).filter(q => !late(q)))}
${group('Drafts, not sent yet', by('draft'))}
${group('Paid', by('paid').slice(0, 20))}
${!quotes.length && !needs.length ? K.none('money', 'Nothing here yet.', html`Open a lead and tap <b>New proposal</b>, or <b>Ask ${require('../lib/who').name('prices')} to price this</b>. Everything you send shows up here.`) : ''}
<details class="p-fold"><summary>How it works</summary><ol class="p-how"><li>${cap(require('../lib/who').name('messages'))} asks for a price</li><li>${cap(require('../lib/who').name('prices'))} sends the proposal</li><li>The client accepts and pays</li><li>Mark it paid, and the project starts</li></ol></details>` });
}

// ---------- editor ----------
function edit({ user, q, lead, settings, error, flash: f }) {
  const inv = q.kind === 'invoice';
  const items = q.items && q.items.length ? q.items : [{ desc: '', qty: 1, price: '' }];
  const t = Q.totals(q), plan = inv && t.parts ? t.parts : null;
  const choice = q.plan ? Q.choiceOf(q.plan) : +q.deposit_pct ? 'own' : 'one', ownPct = choice === 'own' ? (q.plan ? q.plan[0].pct : +q.deposit_pct) : '';
  const itemRow = i => html`<div class="qi"><textarea name="desc" rows="1" placeholder="What you’ll deliver, e.g. Website design and build (5 pages)" aria-label="Description">${i.desc}</textarea>
<label class="qi-n"><span>Qty</span><input name="qty" type="number" inputmode="decimal" min="0" step="any" value="${i.qty}" aria-label="Quantity"></label>
<label class="qi-n"><span>Price</span><input name="price" type="number" inputmode="decimal" min="0" step="any" value="${i.price}" placeholder="0.00" aria-label="Price"></label>
<span class="qi-amt" aria-live="polite"></span><button type="button" class="qi-x" aria-label="Remove line">✕</button></div>`;
  return A().shell({ title: `${KIND(q)} ${q.number}`, user, active: 'quotes', page: 'quote-edit', body: html`
${back('/admin/leads/' + lead.id, lead.name)}
${err(error)}${flash(f)}
<div class="sec-head" style="margin-bottom:16px"><div class="stack" style="gap:4px"><p class="muted" style="margin:0;font-weight:600">${KIND(q)} ${q.number} · ${pill(q.status)}</p><h1 class="adm-h1">${inv ? 'Invoice' : 'Proposal'} for ${lead.name}</h1><p class="muted" style="margin:0">Goes to <b>${lead.email || 'no email on this lead'}</b>${lead.company ? ' · ' + lead.company : ''}</p></div></div>
<form method="post" action="/admin/quotes/${q.id}" class="q-form" id="q-form">
<div class="card q-card"><label class="q-l" for="q-title">Title</label><input id="q-title" name="title" class="q-in" maxlength="140" value="${q.title}" placeholder="${inv ? 'e.g. Deposit for website project' : 'e.g. New website for Ama’s Salon'}">
<label class="q-l" for="q-intro">Message at the top <span>(optional)</span></label><textarea id="q-intro" name="intro" class="q-in" rows="3" maxlength="2000" placeholder="e.g. Thanks for the call today. Here’s what we agreed…">${q.intro}</textarea></div>

<div class="card q-card"><h2 class="q-h">What’s included</h2>
<div class="qi-list" id="qi-list">${items.map(itemRow)}</div>
<button type="button" class="btn btn-outline btn-sm" id="qi-add">＋ Add a line</button>
<details class="q-presets"><summary>Quick add a common item</summary><div>${Q.PRESETS.map(p => html`<button type="button" class="q-chip" data-preset="${p}">${p}</button>`)}</div></details>
<template id="qi-tpl">${itemRow({ desc: '', qty: 1, price: '' })}</template></div>

<div class="card q-card q-money"><h2 class="q-h">Price</h2>
<div class="q-grid"><label><span class="q-l">Currency</span><select name="currency" class="q-in">${Q.CURRENCIES.map(c => html`<option ${c === q.currency ? raw('selected') : ''}>${c}</option>`)}</select></label>
<label><span class="q-l">Discount (amount)</span><input name="discount" type="number" inputmode="decimal" min="0" step="any" class="q-in" value="${q.discount || ''}" placeholder="0"></label>
<label><span class="q-l">Tax / VAT %</span><input name="tax_pct" type="number" inputmode="decimal" min="0" max="100" step="any" class="q-in" value="${q.tax_pct || ''}" placeholder="0"></label></div>
${plan ? html`<p class="q-l" style="margin-top:12px">This invoice asks for</p><p class="q-part"><b>${Q.partName(t)}</b><span>${plan.map(x => `${x.pct}% ${x.when}`).join(' · ')}. The client accepted these parts.</span></p>` : !inv ? html`<p class="q-l" style="margin-top:12px">How they pay</p>
<div class="q-dep q-plans">${[['two', Q.PLANS.two.label, Q.PLANS.two.hint], ['three', Q.PLANS.three.label, Q.PLANS.three.hint], ['one', 'All at once', '']].map(([v, l, h]) => html`<label class="q-depo"><input type="radio" name="plan" value="${v}" ${choice === v ? raw('checked') : ''}><span>${l}${h ? html`<small>${h}</small>` : ''}</span></label>`)}
<label class="q-depo q-depo-own"><input type="radio" name="plan" value="own" ${choice === 'own' ? raw('checked') : ''}><span>Other: <input name="plan_own" type="number" min="1" max="99" value="${ownPct}" aria-label="Percent to start">% to start</span></label></div>` : html`<p class="q-l" style="margin-top:12px">This invoice asks for</p>
<div class="q-dep">${[[0, 'Full amount'], [30, '30%'], [50, '50%'], [70, '70%']].map(([v, l]) => html`<label class="q-depo"><input type="radio" name="deposit_pct" value="${v}" ${+q.deposit_pct === v ? raw('checked') : ''}><span>${l}</span></label>`)}
<label class="q-depo q-depo-own"><input type="radio" name="deposit_pct" value="own" ${[0, 30, 50, 70].includes(+q.deposit_pct) ? '' : raw('checked')}><span>Other <input name="deposit_own" type="number" min="1" max="100" value="${[0, 30, 50, 70].includes(+q.deposit_pct) ? '' : q.deposit_pct}" aria-label="Deposit percent">%</span></label></div>`}
<div class="q-tot" id="q-tot" aria-live="polite"></div>
<div class="q-grid"><label><span class="q-l">${inv ? 'Pay by' : 'Valid until'}</span><input name="${inv ? 'due_date' : 'valid_until'}" type="date" class="q-in" value="${(inv ? q.due_date : q.valid_until) || ''}"></label></div></div>

${inv ? html`<div class="card q-card"><h2 class="q-h">How to pay</h2>
<label class="q-l" for="q-pay">Payment details the client sees</label><textarea id="q-pay" name="pay_info" class="q-in" rows="4" maxlength="2000" placeholder="Bank name, account name and number, or Mobile Money number">${q.pay_info || settings.pay_info || ''}</textarea>
${settings.pay_info ? '' : html`<p class="q-warn">Add your bank or Mobile Money details here${T.isOwner(user) ? html` (or once for all invoices in <a href="/admin/billing">Payment details</a>)` : ''} so the client knows how to pay.</p>`}
<label class="q-l" for="q-link">Online payment link <span>(optional: Paystack, Flutterwave, Stripe…)</span></label><input id="q-link" name="pay_link" type="url" class="q-in" maxlength="500" value="${q.pay_link || ''}" placeholder="https://"></div>` : ''}

<div class="card q-card"><label class="q-l" for="q-terms">Terms <span>(shown at the bottom)</span></label><textarea id="q-terms" name="terms" class="q-in" rows="3" maxlength="3000">${q.terms || settings.terms || ''}</textarea></div>

<div class="q-actions"><button class="btn btn-outline" name="do" value="save">Save draft</button><a class="btn btn-outline" href="/q/${q.token}?preview=1" target="_blank" rel="noopener" id="q-prev">Preview</a>
<button class="btn btn-primary btn-lg" name="do" value="send" ${lead.email ? '' : raw('disabled')}>Send to ${firstName(lead.name) || 'client'} →</button></div>
${q.status !== 'draft' ? html`<p class="hint" style="text-align:center">Already sent. Saving updates the same link; Send emails it again.</p>` : ''}
</form>
<script>(function(){var f=document.getElementById('q-form'),list=document.getElementById('qi-list'),tpl=document.getElementById('qi-tpl'),tot=document.getElementById('q-tot'),cur=f.currency;
function fmt(n){try{return new Intl.NumberFormat('en-GB',{style:'currency',currency:cur.value,currencyDisplay:cur.value==='GHS'?'code':'symbol'}).format(n).replace(/^GHS\\s?/,'GH₵')}catch(e){return cur.value+' '+n.toFixed(2)}}
var PLANS=${raw(JSON.stringify(Object.fromEntries(Object.entries(Q.PLANS).map(([k, v]) => [k, v.parts]))))},PART=${raw(JSON.stringify(plan ? { parts: plan.map(x => ({ pct: x.pct, when: x.when })), at: t.part.n - 1 } : null).replace(/</g, '\\u003c'))};
function own(n){n=Math.round(n);return n>0&&n<100?[{pct:n,when:'to start'},{pct:100-n,when:'later'}]:null}
function grow(t){t.style.height='auto';t.style.height=t.scrollHeight+'px'}
function calc(){var sub=0;list.querySelectorAll('.qi').forEach(function(r){var a=(+r.querySelector('[name=qty]').value||0)*(+r.querySelector('[name=price]').value||0);sub+=a;r.querySelector('.qi-amt').textContent=a?fmt(a):''});
var d=Math.min(sub,+f.discount.value||0),tax=(sub-d)*(+f.tax_pct.value||0)/100,total=sub-d+tax,dp=f.querySelector('[name=deposit_pct]:checked');dp=dp?(dp.value==='own'?+f.deposit_own.value||0:+dp.value):0;
var pc=f.querySelector('[name=plan]:checked'),list2=PART?PART.parts:pc?(pc.value==='own'?own(+f.plan_own.value):PLANS[pc.value]||null):null,left=Math.round(total*100)/100,rows='';
if(list2)list2.forEach(function(x,i){var a=i===list2.length-1?left:Math.round(total*x.pct)/100;left=Math.round((left-a)*100)/100;if(!PART||PART.at===i)rows+='<div class="dep"><span>'+(PART?'Due now, ':'')+x.pct+'% '+x.when+'</span><b>'+fmt(a)+'</b></div>'});
var h='<div><span>Subtotal</span><b>'+fmt(sub)+'</b></div>'+(d?'<div><span>Discount</span><b>−'+fmt(d)+'</b></div>':'')+(tax?'<div><span>Tax</span><b>'+fmt(tax)+'</b></div>':'')+'<div class="big"><span>Total</span><b>'+fmt(total)+'</b></div>'+(dp?'<div class="dep"><span>${inv ? 'Due now' : 'Deposit to start'} ('+dp+'%)</span><b>'+fmt(total*dp/100)+'</b></div>':'')+rows;tot.innerHTML=h;}
function wire(r){r.querySelectorAll('input,textarea').forEach(function(i){i.addEventListener('input',function(){if(i.tagName==='TEXTAREA')grow(i);calc()})});r.querySelector('.qi-x').onclick=function(){if(list.children.length>1)r.remove();else r.querySelectorAll('input,textarea').forEach(function(i){i.value=i.name==='qty'?1:''});calc()};var t=r.querySelector('textarea');grow(t);}
function add(desc){var n=tpl.content.firstElementChild.cloneNode(true);list.appendChild(n);wire(n);if(desc){n.querySelector('textarea').value=desc;grow(n.querySelector('textarea'));n.querySelector('[name=price]').focus()}else n.querySelector('textarea').focus();calc()}
list.querySelectorAll('.qi').forEach(wire);document.getElementById('qi-add').onclick=function(){add('')};
document.querySelectorAll('[data-preset]').forEach(function(b){b.onclick=function(){var empty=[].slice.call(list.querySelectorAll('.qi')).find(function(r){return !r.querySelector('textarea').value.trim()});if(empty){empty.querySelector('textarea').value=b.dataset.preset;grow(empty.querySelector('textarea'));empty.querySelector('[name=price]').focus();calc()}else add(b.dataset.preset)}});
f.addEventListener('input',calc);f.addEventListener('change',calc);calc();
document.getElementById('q-prev').addEventListener('click',function(e){e.preventDefault();var w=window.open('about:blank','_blank');var d=new FormData(f);d.append('do','save');fetch(f.action,{method:'POST',body:new URLSearchParams(d),credentials:'same-origin'}).then(function(){if(w)w.location='/q/${raw(q.token)}?preview=1';else location='/q/${raw(q.token)}?preview=1'})});
f.addEventListener('submit',function(e){var b=e.submitter;if(b&&b.value==='send'){var any=[].slice.call(list.querySelectorAll('[name=price]')).some(function(i){return +i.value>0});if(!any){e.preventDefault();alert('Add at least one line with a price before sending.');return}if(!confirm('Send this ${inv ? 'invoice' : 'proposal'} to ${raw(JSON.stringify(lead.email || '').slice(1, -1))} now?'))e.preventDefault();else b.textContent='Sending…'}});})();</script>` });
}

// ---------- status page (after sending) ----------
function view({ user, q, lead, related, flash: f, error }) {
  const inv = q.kind === 'invoice', t = Q.totals(q), due = Q.amountDue(q);
  const link = `${company.siteUrl}/q/${q.token}`;
  const steps = inv
    ? [['Sent', q.sent_at], ['Opened', q.viewed_at], ['Client says paid', q.reported_at], ['Paid', q.paid_at]]
    : [['Sent', q.sent_at], ['Opened', q.viewed_at], ['Accepted', q.accepted_at]];
  const meta = Q.STATUS[q.status] || Q.STATUS.draft;
  const nx = inv && q.status === 'paid' ? Q.nextPart(t) : null, nextOne = nx && !related.some(r => r.kind === 'invoice' && r.status !== 'void' && (+r.part || 0) === nx.n - 1) ? nx : null;
  const wa = String(lead.phone || '').replace(/\D/g, '');
  const waText = encodeURIComponent(`Hi ${firstName(lead.name)}, here’s your ${inv ? 'invoice' : 'proposal'} from Maple Journey: ${link}`);
  return A().shell({ title: `${KIND(q)} ${q.number}`, user, active: 'quotes', page: 'quote-view', body: html`
${back('/admin/quotes', 'Money', html`<a href="/admin/leads/${lead.id}">${lead.name}</a>`)}
${err(error)}${flash(f)}
<div class="card q-hero"><p class="muted" style="margin:0 0 6px;font-weight:600">${KIND(q)} ${q.number}${q.title ? ' · ' + q.title : ''}</p>
<h1 class="adm-h1" style="margin:0 0 6px">${Q.money(due, q.currency)}${inv && t.part ? html`<small> of ${Q.money(t.total, q.currency)}</small>` : inv && t.depositPct ? html`<small> deposit (${t.depositPct}% of ${Q.money(t.total, q.currency)})</small>` : ''}</h1>
${t.parts ? html`<p class="muted" style="margin:0 0 10px">${inv ? Q.partName(t) : 'Paid in parts: ' + t.parts.map(x => `${Q.money(x.amount, q.currency)} ${x.when}`).join(', ')}</p>` : ''}
<p style="margin:0 0 14px">${pill(q.status)} <span class="muted">· ${nx ? `Next: ${Q.money(nx.amount, q.currency)} ${theirs(nx.when)}` : inv && q.status === 'paid' && t.part && t.part.n > 1 ? 'Paid in full' : meta.next}</span></p>
<ol class="q-track">${steps.map(([s, at]) => html`<li class="${at ? 'done' : ''}"><span></span><b>${s}</b><em>${at ? when(at) : '—'}</em></li>`)}</ol>
${q.status === 'reported' ? html`<p class="q-alert">${lead.name} says they paid${q.reported_ref ? html` (reference: <b>${q.reported_ref}</b>)` : ''}. Check your account, then confirm below.</p>` : ''}
${q.accepted_name ? html`<p class="muted" style="margin:10px 0 0">Accepted by <b>${q.accepted_name}</b> on ${when(q.accepted_at)}</p>` : ''}
</div>

<div class="q-btns">
${inv && ['sent', 'viewed', 'reported', 'accepted'].includes(q.status) ? html`<form method="post" action="/admin/quotes/${q.id}" class="q-paid"><input type="hidden" name="do" value="paid"><label class="q-l" for="paid-amt">Amount received (${q.currency})</label><input id="paid-amt" name="paid_amount" type="number" step="any" min="0" class="q-in" value="${due}"><button class="btn btn-primary btn-lg">Mark as paid${t.part && t.part.n > 1 ? '' : ' & start the project'}</button></form>` : ''}
${nextOne ? html`<form method="post" action="/admin/quotes/${q.id}"><button class="btn btn-primary btn-lg" name="do" value="next">Next invoice: ${Q.money(nextOne.amount, q.currency)}</button><p class="hint">Due ${theirs(nextOne.when)}. You check it before it’s sent.</p></form>` : ''}
${!inv && q.status === 'accepted' && !related.some(r => r.kind === 'invoice' && r.status !== 'void') ? html`<form method="post" action="/admin/quotes/${q.id}"><button class="btn btn-primary btn-lg" name="do" value="invoice">Create the invoice</button></form>` : ''}
<a class="btn btn-outline" href="${link}" target="_blank" rel="noopener">View as client</a>
<button type="button" class="btn btn-outline" data-copy="${link}">Copy link</button>
${wa.length >= 8 ? html`<a class="btn btn-outline" href="https://wa.me/${wa}?text=${waText}" rel="noopener">Send on WhatsApp</a>` : ''}
${['sent', 'viewed'].includes(q.status) ? html`<form method="post" action="/admin/quotes/${q.id}"><button class="btn btn-outline" name="do" value="remind">Send a reminder email</button></form>` : ''}
${!['paid', 'void', 'accepted'].includes(q.status) ? html`<a class="btn btn-outline" href="/admin/quotes/${q.id}?edit=1">Edit</a>` : ''}
${!['paid', 'void'].includes(q.status) ? html`<form method="post" action="/admin/quotes/${q.id}" onsubmit="return confirm('Cancel this ${inv ? 'invoice' : 'proposal'}? The client’s link will show it as cancelled.')"><button class="btn btn-ghost" name="do" value="void">Cancel it</button></form>` : ''}
</div>
${related.length ? html`<div class="card"><h2 class="q-h">Linked</h2><ul class="qlist">${related.map(r => html`<li><a class="qrow" href="/admin/quotes/${r.id}"><span class="qrow-main"><b>${KIND(r)} ${r.number}</b><span>${r.title || ''}</span></span><span class="qrow-side"><b>${Q.money(Q.amountDue(r), r.currency)}</b>${pill(r.status)}</span></a></li>`)}</ul></div>` : ''}
<script>document.querySelectorAll('[data-copy]').forEach(function(b){b.onclick=function(){(navigator.clipboard?navigator.clipboard.writeText(b.dataset.copy):Promise.reject()).then(function(){b.textContent='Copied'},function(){prompt('Copy this link',b.dataset.copy)})}})</script>` });
}

// ---------- card on the lead page ----------
function leadCard({ user, lead, quotes, pricer }) {
  const isPricer = pricer && pricer.email === user.email;
  const asked = lead.price_requested_at && !quotes.some(q => q.status !== 'void');
  return html`<div class="card q-leadcard" id="money"><h2>Proposals and invoices</h2>
${quotes.length ? html`<ul class="qlist">${quotes.map(q => html`<li><a class="qrow" href="/admin/quotes/${q.id}"><span class="qrow-main"><b>${KIND(q)} ${q.number}</b><span>${q.title || ''}</span></span><span class="qrow-side"><b>${Q.money(Q.amountDue(q), q.currency)}</b>${pill(q.status)}</span></a></li>`)}</ul>` : html`<p class="muted" style="margin:0 0 12px">${asked ? `Waiting for ${pricer ? firstName(pricer.name) : 'a price'} to write the proposal.` : 'No proposal yet.'}</p>`}
<form method="post" action="/admin/leads/${lead.id}/quotes" style="margin:0 0 10px"><button class="btn ${isPricer || !pricer || pricer.email === user.email ? 'btn-primary' : 'btn-outline'} q-wide">New proposal</button></form>
${pricer && !isPricer && !asked ? html`<details class="q-ask" ${quotes.length ? '' : raw('open')}><summary>Ask ${firstName(pricer.name)} to price this</summary>
<form method="post" action="/admin/leads/${lead.id}/price"><label class="q-l" for="ask-note">What did you agree with ${firstName(lead.name)}? What do they need?</label>
<textarea id="ask-note" name="note" class="q-in" rows="4" required maxlength="3000" placeholder="e.g. 5-page website with booking and Mobile Money payments. Budget about 8,000 GHS. Wants it live by March."></textarea>
<button class="btn btn-primary q-wide">Send to ${firstName(pricer.name)} for pricing</button><p class="hint">${firstName(pricer.name)} gets an alert. You still see this lead and get told when it’s sent and paid.</p></form></details>` : ''}
${asked && !isPricer ? html`<p class="hint" style="margin:0">Asked ${firstName(pricer.name)} for a price ${lead.price_requested_at ? '· ' + when(lead.price_requested_at) : ''}</p>` : ''}
</div>`;
}

// ---------- billing settings (owner) ----------
function billing({ user, settings, waiting = null, flash: f }) {
  return A().shell({ title: 'Payment details', user, active: 'quotes', body: html`
${back('/admin/quotes', 'Money')}${flash(f)}
<h1 class="adm-h1">Payment details</h1><p class="muted">Shown on every invoice, so clients know exactly how to pay. Set it once. A change counts when a second director has agreed to it.</p>
${waiting ? html`<p class="notice bad">These details wait for a second director. Clients don’t see them yet.</p>` : ''}
<form method="post" action="/admin/billing" class="card q-card" style="max-width:640px">
<label class="q-l" for="b-pay">How clients pay you</label><textarea id="b-pay" name="pay_info" class="q-in" rows="6" maxlength="2000" placeholder="Bank: …&#10;Account name: Maple Journey Technologies&#10;Account number: …&#10;Mobile Money (MTN): …">${waiting ? waiting.text : settings.pay_info || ''}</textarea>
<label class="q-l" for="b-terms">Standard terms</label><textarea id="b-terms" name="terms" class="q-in" rows="5" maxlength="3000">${settings.terms || ''}</textarea>
<div class="q-grid"><label><span class="q-l">Default currency</span><select name="currency" class="q-in">${Q.CURRENCIES.map(c => html`<option ${c === (settings.currency || 'GHS') ? raw('selected') : ''}>${c}</option>`)}</select></label>
<label><span class="q-l">First payment on a new proposal, %</span><input name="deposit_pct" type="number" min="0" max="100" class="q-in" value="${settings.deposit_pct ?? Q.PLANS.two.parts[0].pct}"></label>
<label><span class="q-l">Proposals valid for (days)</span><input name="valid_days" type="number" min="1" max="365" class="q-in" value="${settings.valid_days || 14}"></label></div>
<label class="q-l" for="b-pricer">Who writes the prices</label><select id="b-pricer" name="pricer" class="q-in">${T.active().map(u => html`<option value="${u.email}" ${u.email === settings.pricer ? raw('selected') : ''}>${u.name}${u.title ? ' · ' + u.title : ''}</option>`)}</select>
<button class="btn btn-primary" style="margin-top:12px">Save</button></form>` });
}

// ---------- the client's page ----------
function client({ q, lead, preview = false, justAccepted = false, reported = false, error = '', next = null }) {
  const inv = q.kind === 'invoice', t = Q.totals(q), due = Q.amountDue(q), m = n => Q.money(n, q.currency);
  const sender = T.byEmail(q.sent_by || q.created_by);
  const done = q.status === 'paid', voided = q.status === 'void';
  const expired = !inv && q.valid_until && q.valid_until < new Date().toISOString().slice(0, 10) && !['accepted', 'paid'].includes(q.status);
  const canAccept = !inv && !voided && !expired && !['accepted', 'paid'].includes(q.status);
  const canPay = inv && !voided && !done;
  return `<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1,viewport-fit=cover">
<title>${esc(KIND(q))} ${esc(q.number)} · ${esc(company.name)}</title><meta name="robots" content="noindex,nofollow"><meta name="referrer" content="same-origin">
<link rel="icon" href="/favicon.ico"><link rel="stylesheet" href="${require('../lib/assets').asset('css/site.css')}"><link rel="stylesheet" href="/css/quote.css"></head>
<body class="qd-body">${preview ? '<p class="qd-preview">Preview: this is exactly what the client sees. Nothing has been sent.</p>' : ''}
<main class="qd">
${justAccepted ? `<div class="qd-banner ok"><b>Thank you, ${esc(firstName(q.accepted_name || lead.name))}! 🎉</b><span>${next ? `Your invoice is below. Pay ${Q.totals(next).depositPct ? 'the first part' : 'it'} to get started.` : 'We’ll be in touch shortly with the next step.'}</span></div>` : ''}
${reported ? `<div class="qd-banner ok"><b>Thanks! We’ll confirm your payment shortly.</b><span>You’ll get a receipt by email once it’s confirmed.</span></div>` : ''}
${error ? `<div class="qd-banner bad"><b>${esc(error)}</b></div>` : ''}
${voided ? '<div class="qd-banner bad"><b>This ' + (inv ? 'invoice' : 'proposal') + ' has been cancelled.</b><span>Please contact us if you have questions.</span></div>' : ''}
${expired ? '<div class="qd-banner bad"><b>This proposal has expired.</b><span>Reply to our email and we’ll send an updated one.</span></div>' : ''}
<article class="qd-doc">
<header class="qd-head"><img src="/img/logo.svg" alt="${esc(company.name)}" width="190" height="52"><div class="qd-kind"><b>${inv ? 'INVOICE' : 'PROPOSAL'}</b><span>${esc(q.number)}</span>${done ? '<em class="qd-paid">PAID</em>' : ''}</div></header>
<div class="qd-meta"><div><span>For</span><b>${esc(lead.name)}</b>${lead.company ? `<i>${esc(lead.company)}</i>` : ''}${lead.email ? `<i>${esc(lead.email)}</i>` : ''}</div>
<div><span>Date</span><b>${esc(date(q.sent_at || q.created_at))}</b>${inv && q.due_date ? `<span>Pay by</span><b>${esc(date(q.due_date))}</b>` : ''}${!inv && q.valid_until ? `<span>Valid until</span><b>${esc(date(q.valid_until))}</b>` : ''}</div>
<div><span>From</span><b>${esc(company.name)}</b>${sender ? `<i>${esc(sender.name)}${sender.title ? ', ' + esc(sender.title) : ''}</i>` : ''}<i>${esc(company.email || '')}</i></div></div>
${q.title ? `<h1 class="qd-title">${esc(q.title)}</h1>` : ''}
${q.intro ? `<p class="qd-intro">${esc(q.intro)}</p>` : ''}
<table class="qd-table"><thead><tr><th>Description</th><th>Qty</th><th>Price</th><th>Amount</th></tr></thead><tbody>
${t.lines.map(l => `<tr><td data-l="Item">${esc(l.desc)}</td><td data-l="Qty">${esc(String(l.qty))}</td><td data-l="Price">${esc(m(l.price))}</td><td data-l="Amount">${esc(m(l.amount))}</td></tr>`).join('')}
</tbody></table>
<div class="qd-sum"><div><span>Subtotal</span><b>${esc(m(t.subtotal))}</b></div>${t.discount ? `<div><span>Discount</span><b>−${esc(m(t.discount))}</b></div>` : ''}${t.tax ? `<div><span>Tax (${esc(String(q.tax_pct))}%)</span><b>${esc(m(t.tax))}</b></div>` : ''}
<div class="big"><span>Total</span><b>${esc(m(t.total))}</b></div>
${t.parts && !inv ? t.parts.map(x => `<div class="${x.n === 1 ? 'dep' : 'qd-left'}"><span>${x.pct}% ${esc(x.when)}</span><b>${esc(m(x.amount))}</b></div>`).join('') : t.parts ? `<div class="dep"><span>${esc(Q.partName(t))}</span><b>${esc(m(t.deposit))}</b></div>${Q.leftAfter(t) ? `<div class="qd-left"><span>Still to pay after this</span><b>${esc(m(Q.leftAfter(t)))}</b></div>` : ''}` : t.depositPct ? `<div class="dep"><span>${inv ? 'Amount due now' : 'Deposit to start'} (${t.depositPct}%)</span><b>${esc(m(t.deposit))}</b></div>` : ''}
${inv && done ? `<div class="dep paid"><span>Paid on ${esc(date(q.paid_at))}</span><b>${esc(m(q.paid_amount ?? due))}</b></div>` : ''}</div>
${q.terms ? `<section class="qd-terms"><h2>Terms</h2><p>${esc(q.terms)}</p></section>` : ''}
</article>

${canAccept && !preview ? `<form class="qd-act" method="post" action="/q/${esc(q.token)}/accept"><h2>Ready to go ahead?</h2><p>Type your name to accept this proposal. ${t.parts ? `Your first invoice, ${esc(m(t.deposit))} ${esc(t.part.when)}, comes next.` : t.depositPct ? `The invoice for the ${t.depositPct}% deposit (${esc(m(t.deposit))}) comes next.` : 'Your invoice comes next.'}</p>
<label for="qd-name">Your full name</label><input id="qd-name" name="name" required maxlength="120" autocomplete="name" value="${esc(lead.name || '')}">
<label class="qd-check"><input type="checkbox" name="agree" value="1" required> I accept this proposal and its terms</label>
<button class="qd-btn">Accept proposal</button><p class="qd-small">Questions first? Just reply to our email${company.whatsappDisplay ? ` or WhatsApp us on ${esc(company.whatsappDisplay)}` : ''}.</p></form>` : ''}
${canAccept && preview ? '<div class="qd-act"><h2>Ready to go ahead?</h2><p>The client sees an Accept button here.</p></div>' : ''}
${!inv && q.status === 'accepted' && !justAccepted ? `<div class="qd-act"><h2>✓ Accepted${q.accepted_name ? ' by ' + esc(q.accepted_name) : ''}</h2><p>${next ? `<a class="qd-btn" href="/q/${esc(next.token)}">View your invoice</a>` : 'We’ll be in touch with the next step.'}</p></div>` : ''}
${canPay ? `<section class="qd-act qd-pay"><h2>How to pay ${esc(m(due))}</h2>
${q.pay_link ? `<a class="qd-btn" href="${esc(q.pay_link)}" rel="noopener" target="_blank">Pay ${esc(m(due))} online</a><p class="qd-or">or pay by transfer</p>` : ''}
${q.pay_info ? `<pre class="qd-payinfo">${esc(q.pay_info)}</pre><p class="qd-small">Please use <b>${esc(q.number)}</b> as the payment reference.</p>` : (q.pay_link ? '' : '<p>We’ll send you payment details shortly.</p>')}
${q.status === 'reported' ? `<p class="qd-small">✓ You told us you’ve paid${q.reported_ref ? ' (reference ' + esc(q.reported_ref) + ')' : ''}. We’ll confirm soon.</p>` : (preview ? '' : `<form method="post" action="/q/${esc(q.token)}/paid" class="qd-paid-form"><h3>Already paid?</h3><label for="qd-ref">Payment reference or transaction ID <span>(optional)</span></label><input id="qd-ref" name="ref" maxlength="120"><button class="qd-btn ghost">I’ve made the payment</button></form>`)}
</section>` : ''}
${done ? `<div class="qd-act"><h2>✓ Paid. Thank you!</h2><p>${!t.part || t.part.n === 1 ? 'Your project is under way. We’ll keep you updated at every step.' : Q.nextPart(t) ? `The last part, ${esc(m(Q.nextPart(t).amount))}, is due ${esc(Q.nextPart(t).when)}.` : 'You’ve now paid for everything. Thank you.'}</p></div>` : ''}
<p class="qd-foot"><button type="button" onclick="print()" class="qd-print">Download / print as PDF</button> · ${esc(company.name)} · <a href="${esc(company.siteUrl)}">${esc(company.siteUrl.replace(/^https?:\/\//, ''))}</a></p>
</main></body></html>`;
}
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

module.exports = { home, edit, view, leadCard, billing, client };

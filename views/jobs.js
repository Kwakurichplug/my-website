'use strict';
// The Jobs pages: the next step on top, then every step in order, the money, and what happened (lib/jobs.js).
const { asset } = require('../lib/assets');
const { html, raw } = require('../lib/html');
const T = require('../lib/team');
const J = require('../lib/jobs');
const Q = require('../lib/quotes');
const S = require('./portal-shell');
const { ic, leaf, none, back, many, av } = require('./portal-kit');

const css = () => html`<link rel="stylesheet" href="${asset('css/jobs.css')}">`;
const js = () => html`<script src="${asset('js/portal-jobs.js')}" defer></script>`;
const nameOf = e => J.first(T.byEmail(e)) || 'Someone';
const cash = (n, c) => Q.money(n, c).replace(/\.00$/, '');
const flashes = (f, bad) => html`${f ? html`<p class="notice" role="status">${f}</p>` : ''}${bad ? html`<p class="notice bad" role="alert">${bad}</p>` : ''}`;
const low = s => s ? s[0].toLowerCase() + s.slice(1) : '';

// ---------- days in words ----------
const WD = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'], MO = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
const long = d => `${WD[J.weekday(d)]}, ${MO[+d.slice(5, 7) - 1]} ${+d.slice(8)}`;
const short = d => `${WD[J.weekday(d)].slice(0, 3)}, ${MO[+d.slice(5, 7) - 1].slice(0, 3)} ${+d.slice(8)}`;
const near = (d, now) => d === now ? 'today' : d === J.addDays(now, 1) ? 'tomorrow' : d === J.addDays(now, -1) ? 'yesterday' : '';
const when = (d, now) => { const n = near(d, now); return n || (d > now && d <= J.addDays(now, 6) ? `on ${WD[J.weekday(d)]}` : `on ${short(d)}`); };
const dueText = (s, now) => !s.due ? '' : s.late ? `Was due ${when(s.due, now)}` : `Due ${when(s.due, now)}`;
const stamp = iso => { const d = J.today(Date.parse(iso)); return near(d, J.today()) || short(d); };

// ---------- photos ----------
const pic = (id, alt, can) => html`<a class="j-ph" href="/admin/jobs/photo/${id}" data-see="${id}" ${can ? raw('data-can') : ''}><img src="/admin/jobs/photo/${id}" alt="${alt}" width="84" height="84" loading="lazy"></a>`;
const pics = (l, alt, can) => l.length ? html`<div class="j-pics">${l.map(p => pic(p.id, alt, can))}</div>` : '';
// Two ways: "now" saves the picture on the step at once; otherwise it waits here until the form is saved.
const picker = (j, s, text, { now = false, must = false, cls = 'p-line' } = {}) => html`<div class="j-pick" data-pick="/admin/jobs/${j.id}/photo?step=${s.key}" ${now ? raw('data-now') : ''}><label class="btn ${cls}">${ic('camera')}<span>${text}</span><input type="file" accept="image/*" ${must ? raw('data-must') : ''}></label>${now ? '' : html`<input type="hidden" name="photo">`}<p class="j-pickmsg" role="status" hidden></p></div>`;

// ---------- the forms ----------
const form = (j, s, what, inner, cls = '') => html`<form method="post" action="/admin/jobs/${j.id}" class="${cls}"><input type="hidden" name="do" value="${what}"><input type="hidden" name="step" value="${s ? s.key : ''}">${inner}</form>`;
const go = (t, cls = 'p-main') => html`<button class="btn ${cls}" type="submit">${t}</button>`;
const day = (id, label, value) => html`<div class="field"><label for="${id}">${label}</label><input type="date" id="${id}" name="day" value="${value}" required></div>`;
const num = (id, name, label, value = '', cur = '') => html`<div class="field"><label for="${id}">${label}${cur ? `, ${cur}` : ''}</label><input type="text" inputmode="decimal" id="${id}" name="${name}" value="${value === 0 ? '' : value}" autocomplete="off"></div>`;
const sign = c => c === 'GHS' ? 'GH₵' : c;

function tickForm(j, s, main) {
  const a = s.spec.ask, id = 'f-' + s.key;
  return html`${form(j, s, 'tick', html`${a && a.kind === 'day' ? day(id, a.label, '') : ''}${a && a.kind === 'pick' ? html`<div class="field"><label for="${id}">${a.label}</label><select id="${id}" name="pick" required><option value="">Choose</option>${a.of.map(x => html`<option>${x}</option>`)}</select></div>` : ''}${go(J.say(s.spec.yes, j) || 'Yes, that’s done', main)}`)}
${s.spec.skip ? form(j, s, 'skip', html`<button class="btn p-line" type="submit">${s.spec.skip}</button>`) : ''}
${s.spec.photo && s.spec.photo !== 'no' ? html`${picker(j, s, 'Add a photo', { now: true })}<p class="hint">Only the directors can open photos of papers.</p>` : ''}`;
}
function payForm(j, s, main) {
  const c = sign(j.currency), id = 'f-' + s.key;
  if (s.state === 'sent') return html`<p class="j-sum">${cash(s.sent, j.currency)}, written down for ${short(s.lines[0].day)}</p>${picker(j, s, 'Add the screenshot', { now: true, cls: main })}
<details class="j-more"><summary>I don’t have a picture</summary>${form(j, s, 'noproof', html`<div class="field"><label for="${id}-why">Why not?</label><input type="text" id="${id}-why" name="why" maxlength="160" required></div>${go('Save without a picture', 'p-line')}`)}</details>`;
  return form(j, s, 'sent', html`<div class="j-two">${num(id, 'amount', 'Amount', String(s.amount), c)}${day(id + '-d', 'Day you sent it', j.now)}</div>
<div class="j-two"><div class="field"><label for="${id}-h">How</label><select id="${id}-h" name="how">${J.HOW.map(x => html`<option>${x}</option>`)}</select></div><div class="field"><label for="${id}-r">Payment reference</label><input type="text" id="${id}-r" name="ref" maxlength="40" autocomplete="off"></div></div>
<label class="check"><input type="checkbox" name="sure" value="1" required><span>I sent it myself. The portal doesn’t move money.</span></label>${go('Write it down', main)}`);
}
function receiptForm(j, s, main) {
  const c = sign(j.currency), id = 'f-' + s.key, n = s.lines.length;
  return html`${n ? html`<p class="j-sum">${cash(s.got, j.currency)} of ${cash(s.target, j.currency)} has a receipt</p><div class="j-bar" aria-hidden="true"><i style="width:${String(Math.min(100, Math.round(s.got / (s.target || 1) * 100)))}%"></i></div>` : ''}
${form(j, s, 'receipt', html`${picker(j, s, n ? 'Photo of the next receipt' : 'Photo of the first receipt', { must: true })}
<div class="j-two">${num(id, 'amount', 'Price', '', c)}${day(id + '-d', 'Day on it', j.now)}</div>
<div class="j-two"><div class="field"><label for="${id}-i">What was bought</label><input type="text" id="${id}-i" name="item" maxlength="80" required></div><div class="field"><label for="${id}-s">Seller</label><input type="text" id="${id}-s" name="seller" maxlength="80"></div></div>${go('Save this receipt', s.short > 0 || !n ? main : 'p-line')}`)}
${n ? form(j, s, 'enough', html`${s.short > 0 ? html`<div class="field"><label for="${id}-w">${cash(s.short, j.currency)} has no receipt yet. Where is it?</label><input type="text" id="${id}-w" name="why" maxlength="160" required></div>` : ''}${go('That’s all of them', s.short > 0 ? 'p-line' : main)}`, 'j-rule') : ''}`;
}
function weekForm(j, s, main) {
  const w = s.open; if (!w) return ''; const c = sign(j.currency), id = 'f-' + s.key, t = j.terms;
  const boxes = (name, n, label) => html`<div class="j-boxes" data-boxes="${name}">${Array.from({ length: n }, (_, i) => html`<input type="text" inputmode="decimal" name="${name}" aria-label="${label} ${String(i + 1)}, ${c}" placeholder="${c}" autocomplete="off">`)}<button type="button" class="j-add" data-add hidden>Add another</button></div>`;
  return html`<p class="j-sum">${long(w.day)}${w.is === 'late' ? ', still open' : ''}</p>
${form(j, s, 'week', html`<input type="hidden" name="day" value="${w.day}"><fieldset class="field"><legend>What each client really paid</legend>${boxes('own', 3, 'Client')}</fieldset>
<details class="j-more"><summary>A partner sent a client</summary><fieldset class="field"><legend>The full price, before any discount</legend>${boxes('partner', 1, 'Partner’s client')}</fieldset></details>
<dl class="j-calc" data-calc="${JSON.stringify({ own: t.own, partner: t.partner, ours: t.ours, c })}"><div><dt>Our share</dt><dd data-ours>${c}0</dd></div><div data-row hidden><dt>For the partner, the same day</dt><dd data-theirs>${c}0</dd></div><div class="all"><dt>Has to come in</dt><dd data-due>${c}0</dd></div></dl>
<div class="field"><label for="${id}-g">What came in, ${c}</label><input type="text" inputmode="decimal" id="${id}-g" name="got" autocomplete="off"></div>
${picker(j, s, 'Photo of the payment')}
<label class="check"><input type="checkbox" name="checked" value="1" required><span>I compared the list with ${J.say('{name}', j)}’s bookings for the week.</span></label>${go('Save this Friday', main)}`)}
${form(j, s, 'week', html`<input type="hidden" name="day" value="${w.day}"><input type="hidden" name="none" value="1">${go('Nothing to pay this week', 'p-line')}`)}`;
}
function backForm(j, s, main) {
  const c = sign(j.currency), id = 'f-' + s.key;
  return html`<p class="j-sum">${cash(s.got, j.currency)} of ${cash(s.target, j.currency)} is back${s.over ? `. ${cash(s.over, j.currency)} was left over and came off` : ''}</p>${form(j, s, 'back', html`<div class="j-two">${num(id, 'amount', 'What came in', '', c)}${day(id + '-d', 'Day', j.now)}</div><div class="field"><label for="${id}-as">What it is</label><select id="${id}-as" name="as"><option value="">Paid back</option><option value="over">Left over from the payments</option></select></div>${picker(j, s, 'Photo of the payment')}${go('Save', main)}`)}`;
}
const FORM = { tick: tickForm, pay: payForm, receipts: receiptForm, week: weekForm, back: backForm };
const doIt = (j, s, main = 'p-main') => html`<div class="j-do">${FORM[s.kind](j, s, main)}</div>`;

// ---------- the top ----------
const opensText = j => { const o = j.steps.find(s => s.spec.ask && s.spec.ask.sets === 'open'); return j.open_day && o ? (o.state === 'done' ? `Open since ${long(j.open_day)}` : `Opens ${long(j.open_day)}`) : ''; };
function top({ user, j }) {
  const lit = j.all ? Math.floor(j.done / j.all * 24) : 0, mine = j.doer === user.email;
  return html`<header class="p-sky j-sky">${S.topbar(user)}${leaf(24 - lit)}<div class="p-say"><p class="hi">${mine ? 'Your job' : `${nameOf(j.doer)}’s job`}</p><h1>${j.title}</h1><p class="did">${j.state !== 'on' ? 'Finished' : html`<b>${j.done} of ${j.all}</b> steps done`}${opensText(j) ? html`<br>${opensText(j)}` : ''}</p></div></header>`;
}
function deck({ user, j, can, mine }) {
  const s = j.next, d = nameOf(j.doer), sleep = j.steps.find(x => x.sleeps), wk = j.steps.find(x => x.kind === 'week' && !x.locked && x.open);
  if (j.state !== 'on') return html`<article class="p-focus j-now"><p class="j-eye">Finished</p><h2>This job is done.</h2><p class="j-how">Everything stays here to look up.</p>${T.isMain(user) ? form(j, null, 'again', go('Open it again', 'p-line')) : ''}</article>`;
  if (!s) { const all = j.done === j.all; return html`<article class="p-focus j-now"><p class="j-eye">${all ? 'All steps done' : 'Nothing to do now'}</p><h2>${all ? 'That was the last step.' : wk && wk.due ? `Next: ${long(wk.due)}` : sleep ? `Next: ${long(sleep.sleeps)}` : 'It waits for a later day.'}</h2><p class="j-how">${all ? 'You can finish the job now.' : wk && wk.due ? wk.name : sleep ? sleep.name : ''}</p>${all && can ? form(j, null, 'finish', go('Finish the job')) : ''}</article>`; }
  const due = html`<p class="p-late ${s.late ? '' : 'ok'}">${dueText(s, j.now)}</p>`;
  if (mine) return html`<article class="p-focus j-now" id="now"><header><p class="j-eye">Do this next</p>${due}</header><h2>${s.name}</h2>${s.how ? html`<p class="j-how">${s.how}</p>` : ''}${s.spec.tag ? html`<p class="j-by">${J.say(s.spec.tag, j)}</p>` : ''}${doIt(j, s)}</article>`;
  return html`<article class="p-focus j-now" id="now"><header><p class="j-eye">${d}’s next step</p>${due}</header><h2>${s.name}</h2><p class="j-how">${j.late.length > 1 ? `${j.late.length} steps are late.` : s.late ? `This one is late.` : `${d} is on it.`}</p><div class="j-do">${form(j, s, 'nudge', go(`Remind ${d}`))}<p class="hint">${d} gets an alert in the portal, and on the phone where alerts are on.</p></div></article>`;
}

// ---------- the money ----------
function moneyCard(j) {
  const m = j.sums, c = j.currency; if (!m.plan) return ''; const open = Math.max(0, m.out - m.receipts), w = n => String(Math.round(n / m.plan * 1000) / 10) + '%';
  const back = j.steps.find(s => s.kind === 'back'), week = j.steps.find(s => s.kind === 'week');
  return html`<section class="j-money"><small>Sent so far</small><strong>${cash(m.out, c)}</strong><div class="bar" aria-hidden="true"><i style="width:${w(Math.min(m.receipts, m.out))};background:#fff"></i><i style="width:${w(open)};background:#F2B705"></i><i class="rest"></i></div>
<ul><li style="--c:#fff">${cash(Math.min(m.receipts, m.out), c)} with receipts</li>${open ? html`<li style="--c:#F2B705">${cash(open, c)} without</li>` : ''}<li style="--c:rgba(255,255,255,.3)">${cash(Math.max(0, m.plan - m.out), c)} to send</li></ul>
${back || week ? html`<dl>${back ? html`<div><dt>Loan paid back</dt><dd>${cash(m.back, c)} <small>of ${cash(back.target, c)}</small></dd></div>${back.over ? html`<div><dt>Left over, off the loan</dt><dd>${cash(back.over, c)}</dd></div>` : ''}` : ''}${week ? html`<div><dt>Our shares so far</dt><dd>${cash(m.ours, c)}</dd></div>` : ''}</dl>${back && week ? html`<p>Shares never come off the loan.</p>` : ''}` : ''}</section>`;
}

// ---------- every step ----------
const WEEK = { paid: ['Paid', 'ok'], none: ['Nothing to pay', 'ok'], short: ['Part is missing', 'hot'], late: ['Late', 'hot'], today: ['Today', 'now'], next: ['Coming', ''] };
const undo = (j, s) => form(j, s, 'undo', html`<button class="linkish" type="submit">Open it again</button>`);
const drop = (j, l) => html`<form method="post" action="/admin/jobs/${j.id}" data-sure="Take this out, together with its photo?"><input type="hidden" name="do" value="drop"><input type="hidden" name="line" value="${l.id}"><button class="linkish" type="submit">Take it out</button></form>`;
function inside(j, s, { can, seeMoney, seePapers, onTop }) {
  const c = j.currency, fin = s.state === 'done' || s.state === 'skip', ph = id => s.photos.filter(p => p.line_id === id), out = [];
  if (s.kind === 'pay' && s.state === 'open' && seeMoney) out.push(html`<p class="j-fact">Planned: <b>${cash(s.amount, c)}</b></p>`);
  if (s.locked) return html`${out}<p class="j-wait">${ic('lock')}Opens after: ${low(s.wait[0])}${s.wait.length > 1 ? ` and ${s.wait.length - 1} more` : ''}</p>`;
  // A finished step keeps what was done, not how to do it.
  if (s.how && !onTop && !fin) out.push(html`<p class="j-how">${s.how}</p>`);
  if (s.spec.tag && !onTop && !fin) out.push(html`<p class="j-by">${J.say(s.spec.tag, j)}</p>`);
  if (s.sleeps) out.push(html`<p class="j-wait">Starts on ${long(s.sleeps)}</p>`);
  if (s.kind === 'tick') { if (s.note) out.push(html`<p class="j-fact">${s.spec.ask ? s.spec.ask.label : 'Note'}: <b>${J.isDay(s.note) ? long(s.note) : s.note}</b></p>`); if (seePapers) out.push(pics(s.photos, s.name, can)); }
  if (s.kind === 'pay' && s.lines[0]) { const l = s.lines[0]; out.push(seeMoney ? html`<dl class="j-facts"><div><dt>Sent</dt><dd>${cash(l.amount, c)}</dd></div><div><dt>Day</dt><dd>${long(l.day)}</dd></div>${l.what.how ? html`<div><dt>How</dt><dd>${l.what.how}</dd></div>` : ''}${l.what.ref ? html`<div><dt>Reference</dt><dd>${l.what.ref}</dd></div>` : ''}</dl>${pics(s.photos, 'Proof of the payment', can)}${s.note ? html`<p class="j-fact">No picture: <b>${s.note}</b></p>` : ''}` : html`<p class="j-fact">Written down for <b>${long(l.day)}</b>${s.state === 'sent' ? '. The proof is still missing.' : '. The proof is in.'}</p>`); }
  if (s.kind === 'receipts' && s.lines.length) out.push(seeMoney ? html`<ul class="j-lines">${s.lines.map(l => html`<li>${ph(l.id)[0] ? pic(ph(l.id)[0].id, `Receipt ${l.no}`, false) : html`<span class="j-ph none">${ic('camera')}</span>`}<div><b>${l.what.item}</b><small>No. ${l.no}${l.what.seller ? `, ${l.what.seller}` : ''}, ${short(l.day)}</small>${can && !fin ? drop(j, l) : ''}</div><span>${cash(l.amount, c)}</span></li>`)}</ul>${s.note ? html`<p class="j-fact">Without a receipt: <b>${s.note}</b></p>` : ''}` : html`<p class="j-fact">${many(s.lines.length, 'receipt', 'receipts')} in.</p>`);
  if (s.kind === 'week') { const l = s.weeks.slice().reverse(); const row = w => html`<li><b>${short(w.day)}</b>${w.line && seeMoney && !w.line.what.none ? html`<small>${cash(w.line.amount, c)} of ${cash(w.line.what.due, c)}${w.line.what.theirs ? `, ${cash(w.line.what.theirs, c)} for the partner` : ''}</small>` : html`<small></small>`}<span class="j-tag ${WEEK[w.is][1]}">${WEEK[w.is][0]}</span>${w.line && seeMoney ? pics(ph(w.line.id), 'Payment', can) : ''}${w.line && can ? drop(j, w.line) : ''}</li>`; if (l.length) out.push(html`<ul class="j-weeks">${l.slice(0, 5).map(row)}</ul>${l.length > 5 ? html`<details class="j-more"><summary>${String(l.length - 5)} earlier Fridays</summary><ul class="j-weeks">${l.slice(5).map(row)}</ul></details>` : ''}`); }
  if (s.kind === 'back') { if (s.plan.length) out.push(html`<ul class="j-weeks">${s.plan.map(x => html`<li><b>${short(x.day)}</b><small>${seeMoney ? `${cash(x.amount, c)}, so ${cash(x.so, c)} in all` : ''}</small><span class="j-tag ${s.got >= x.so - .005 ? 'ok' : x.day < j.now ? 'hot' : ''}">${s.got >= x.so - .005 ? 'Paid' : x.day < j.now ? 'Late' : 'Coming'}</span></li>`)}</ul>${s.by ? html`<p class="j-fact">Everything is back by <b>${long(s.by)}</b>.</p>` : ''}`); if (s.lines.length && seeMoney) out.push(html`<ul class="j-lines plain">${s.lines.map(l => html`<li><div><b>${short(l.day)}</b>${l.what.over ? html`<small>Left over from the payments</small>` : ''}${can && !fin ? drop(j, l) : ''}</div><span>${cash(l.amount, c)}</span>${pics(ph(l.id), 'Payment', can)}</li>`)}</ul>`); }
  if (fin) out.push(html`<p class="j-by">${s.state === 'skip' ? `${s.spec.skip || 'Not needed'}. ` : ''}${nameOf(s.done_by)}, ${stamp(s.done_at)}</p>${can ? undo(j, s) : ''}`);
  else if (can && onTop) out.push(html`<p class="j-fact"><a href="#now">This is the step on top</a></p>`);
  else if (can && !(s.kind === 'week' && (!s.open || s.open.day > j.now))) out.push(html`<details class="j-more" ${s.kind === 'tick' ? raw('open') : ''}><summary>${s.kind === 'back' ? 'Money came in' : 'Do this step'}</summary>${doIt(j, s, 'p-line')}</details>`);
  if (can && !fin && s.kind === 'back') out.push(html`<details class="j-more"><summary>Move the dates</summary>${form(j, s, 'shift', html`<div class="field"><label for="m-${s.key}">By how many days</label><input type="text" inputmode="numeric" id="m-${s.key}" name="days" maxlength="4" required></div><div class="field"><label for="m-${s.key}-w">Why</label><input type="text" id="m-${s.key}-w" name="why" maxlength="160" required></div>${go('Move the dates', 'p-line')}`)}</details>`);
  if (can && !fin && s.due && !['week', 'back'].includes(s.kind)) out.push(html`<details class="j-more"><summary>Move it to another day</summary>${form(j, s, 'due', html`${day('d-' + s.key, 'New day', s.due)}${go('Move it', 'p-line')}`)}</details>`);
  return out;
}
function stepLine(j, s, o) {
  const fin = s.state === 'done' || s.state === 'skip', on = j.next && j.next.key === s.key, cls = [s.state === 'done' ? 'did' : s.state === 'skip' ? 'skip' : '', on ? 'on' : '', s.locked || s.sleeps ? 'shut' : '', s.late ? 'late' : ''].filter(Boolean).join(' ');
  const t = s.state === 'skip' ? 'Left out' : fin ? stamp(s.done_at) : s.state === 'sent' ? 'Proof missing' : s.kind === 'week' ? (s.locked ? '' : s.late ? 'Late' : s.open ? short(s.open.day) : '') : s.sleeps ? `From ${short(s.sleeps).split(', ')[1]}` : s.late ? `Late, ${short(s.due)}` : s.due ? (near(s.due, j.now) || short(s.due)).replace(/^./, x => x.toUpperCase()) : '';
  return html`<li class="${cls}" ${on ? raw('aria-current="step"') : ''} id="s-${s.key}"><details ${on && !o.mine ? raw('open') : ''}><summary><i aria-hidden="true">${s.state === 'done' ? ic('tick') : s.locked ? ic('lock') : ''}</i><b>${s.name}</b><span class="t">${t}</span></summary><div>${inside(j, s, { ...o, onTop: on && o.mine })}</div></details></li>`;
}
function stepList(j, o) {
  const parts = [...new Set(j.steps.map(s => s.part))];
  return html`${parts.map(p => { const l = j.steps.filter(s => s.part === p), n = l.filter(s => s.state === 'done' || s.state === 'skip').length; return html`<section class="p-sec j-part"><h2>${p || 'The steps'}<small>${l.every(s => s.kind === 'week') ? '' : `${n} of ${l.length}`}</small></h2><ol class="j-steps">${l.map(s => stepLine(j, s, o))}</ol></section>`; })}`;
}

// ---------- what happened ----------
function happened(j, l, seeMoney, seePapers) {
  const s = j.steps.find(x => x.key === l.step), n = s ? `“${s.name}”` : 'a step', d = nameOf(j.doer), fri = J.isDay(l.text) ? short(l.text) : '';
  return ({ made: 'started this job', tick: `ticked ${n}`, skip: `left out ${n}`, undo: `opened ${n} again`, sent: `wrote down ${n}`, proof: `added the proof for ${n}`, noproof: `saved ${n} without a picture`, receipt: seeMoney ? `added receipt ${l.text}` : 'added a receipt', enough: 'said the receipts are complete', short: seeMoney ? 'closed the receipts, with some money still open' : 'closed the receipts', week: `wrote down the share for ${fri}`, week0: `wrote down nothing to pay for ${fri}`, weekshort: seeMoney ? `wrote down the share for ${fri}, with a part missing` : `wrote down the share for ${fri}`, back: 'wrote down money that came back', over: 'wrote down what was left over', shift: `moved the later dates by ${seePapers ? l.text : l.text.split(':')[0]}`, drop: 'took a line out', photo: `added a photo to ${n}`, unphoto: 'deleted a photo', due: `moved ${n} to ${fri}`, nudge: `reminded ${d}`, edit: 'changed who is on this job', finish: 'finished the job', again: 'opened the job again' })[l.what] || 'changed something';
}
function talk(j, seeMoney, seePapers) {
  const notes = j.log.filter(l => l.what === 'note'), rest = j.log.filter(l => l.what !== 'note'), line = l => html`<li><span>${nameOf(l.by_email)} ${happened(j, l, seeMoney, seePapers)}</span><time datetime="${l.at}">${stamp(l.at)}</time></li>`;
  return html`<section class="p-sec j-talk" id="notes"><h2>Notes</h2>${notes.length ? html`<ul class="j-notes">${notes.slice(0, 20).map(l => html`<li>${av(nameOf(l.by_email))}<div><p>${l.text}</p><small>${nameOf(l.by_email)}, ${stamp(l.at)}</small></div></li>`)}</ul>` : ''}
${j.state === 'on' ? form(j, null, 'note', html`<label class="sr-only" for="j-note">Write a note</label><textarea id="j-note" name="text" rows="2" maxlength="500" placeholder="What you agreed, or what the others should know" required></textarea>${go('Add note', 'p-line')}<p class="hint">Everyone on this job reads it. No phone, account or ID numbers, please.</p>`, 'j-note') : ''}</section>
<details class="p-fold j-log"><summary>What happened</summary><ul>${rest.map(line)}</ul></details>`;
}
const canSee = (j, user) => { const f = j.follower && T.byEmail(j.follower), n = f && J.first(f), helper = f && !J.isDirector(f);
  return html`<section class="j-who"><h2>Who can open this${T.isMain(user) ? html`<a href="/admin/jobs/${j.id}/edit">Change</a>` : ''}</h2><p><b>${J.people().map(u => J.first(u)).join(', ').replace(/, ([^,]*)$/, ' and $1')}</b> see everything.</p>${helper ? html`<p><b>${n}</b> follows up, and sees the steps, the days and who ticked them. ${j.follower_money ? `${n} also sees the amounts, the receipts and their photos.` : `${n} doesn’t see amounts, receipts or their photos.`} Photos of papers stay with the directors.</p>` : n ? html`<p><b>${n}</b> follows up.</p>` : ''}<p>Photos open only for someone signed in here. Nothing on this page goes to an assistant.</p></section>`; };

function show({ user, j, flash, error }) {
  const can = J.works(user, j), mine = j.doer === user.email && can, seeMoney = J.money(user, j), seePapers = J.papers(user), helper = T.isHelper(user), o = { can, mine, seeMoney, seePapers };
  return S.shell({ title: j.title, user, active: 'jobs', page: 'job', full: true, body: html`${css()}${top({ user, j })}
<div class="j-split"><div class="j-a"><div class="p-deck last">${deck({ user, j, can, mine })}</div><div class="j-say">${flashes(flash, error)}</div>
${stepList(j, o)}</div>
<div class="j-b">${seeMoney ? moneyCard(j) : ''}${talk(j, seeMoney, seePapers)}${helper ? html`<section class="j-who"><h2>What you see here</h2><p>You see every step, its day and who ticked it. ${seeMoney ? 'You also see the amounts and the receipts.' : 'Amounts, receipts and their photos stay with the directors.'}</p></section>` : canSee(j, user)}
${can && j.done === j.all && j.next ? form(j, null, 'finish', go('Finish the job', 'p-line')) : ''}</div></div>
<dialog class="j-see" id="j-see"><img alt="">${can ? html`<form method="post" action="/admin/jobs/${j.id}" data-sure="Delete this photo for good?"><input type="hidden" name="do" value="unphoto"><input type="hidden" name="photo"><button class="btn g-glass" type="submit">Delete photo</button></form>` : ''}<button type="button" class="btn p-red" data-close>Close</button></dialog>${js()}` });
}

// ---------- all jobs ----------
function list({ user, jobs, flash, error }) {
  const on = jobs.filter(j => j.state === 'on'), off = jobs.filter(j => j.state !== 'on'), helper = T.isHelper(user);
  const row = j => html`<li class="${j.late.length ? 'overdue' : ''}"><a href="/admin/jobs/${j.id}"><span class="p-ic">${ic('job')}</span><b>${j.title}</b><span class="t">${j.done} of ${j.all}</span><span class="s">${j.state !== 'on' ? 'Finished' : j.next ? `${j.doer === user.email ? 'You' : nameOf(j.doer)}: ${low(j.next.name)}` : 'Nothing to do today'}</span>${j.late.length ? html`<span class="p-st OVERDUE">Late</span>` : ''}</a></li>`;
  return S.shell({ title: 'Jobs', user, active: 'jobs', body: html`${css()}<div class="p-ph"><div><h1 class="p-h">Jobs</h1><p class="p-sub">${helper ? 'The jobs you follow up on.' : 'Papers, payments and receipts, step by step. Every director sees them.'}</p></div>${helper || !jobs.length ? '' : html`<a class="btn p-main" href="/admin/jobs/new">New job</a>`}</div>${flashes(flash, error)}
${on.length ? html`<ul class="p-rows">${on.map(row)}</ul>` : none('job', 'No jobs yet.', helper ? 'When a director puts you on a job, it shows up here.' : 'Start one, choose who does it, and everybody can follow it.', helper ? '' : html`<a class="btn p-main" href="/admin/jobs/new">New job</a>`)}
${off.length ? html`<details class="p-fold"><summary>Finished, ${String(off.length)}</summary><ul class="p-rows">${off.map(row)}</ul></details>` : ''}` });
}

// ---------- starting and changing one ----------
const pick = (id, name, label, opts, sel, empty) => html`<div class="field"><label for="${id}">${label}</label><select id="${id}" name="${name}">${empty !== undefined ? html`<option value="">${empty}</option>` : ''}${opts.map(u => html`<option value="${u.email}" ${u.email === sel ? raw('selected') : ''}>${u.name}</option>`)}</select></div>`;
const who = (user, v, doer, follower) => html`${pick('j-doer', 'doer', 'Who does it', J.people(), v.doer || doer)}${pick('j-fol', 'follower', 'Who follows up', J.followers(), v.follower ?? follower, 'Nobody')}
${T.isMain(user) ? html`<label class="check"><input type="checkbox" name="follower_money" value="1" ${v.follower_money === '1' || v.follower_money === true ? raw('checked') : ''}><span>The person who follows up also sees amounts and receipts</span></label>` : ''}`;
function make({ user, kind, values: v, error }) {
  const all = J.patterns(), p = J.pattern(kind) || (all.length === 1 ? all[0] : null), f = new Set((p && p.fields) || []), L = (p && p.labels) || {}, txt = (id, name, label, max = 80, hint = '') => html`<div class="field"><label for="${id}">${label}</label><input type="text" id="${id}" name="${name}" value="${v[name] || ''}" maxlength="${String(max)}" required>${hint ? html`<p class="hint">${hint}</p>` : ''}</div>`;
  if (!p) return S.shell({ title: 'New job', user, active: 'jobs', body: html`${css()}${back('/admin/jobs', 'Jobs')}<h1 class="p-h">What kind of job?</h1><ul class="p-menu j-kinds">${all.map(x => html`<li><a href="/admin/jobs/new?kind=${x.id}"><span class="p-ic">${ic('job')}</span><span><b>${x.name}</b><small>${x.line || ''}</small></span></a></li>`)}</ul>` });
  const doer = (J.people().find(u => p.doer && J.first(u).toLowerCase() === String(p.doer).toLowerCase()) || user).email, helpers = T.all().filter(u => u.active && T.isHelper(u)), shares = ['own', 'partner', 'ours'].filter(k => f.has(k));
  return S.shell({ title: 'New job', user, active: 'jobs', body: html`${css()}${back(all.length > 1 ? '/admin/jobs/new' : '/admin/jobs', all.length > 1 ? 'Kinds of job' : 'Jobs')}<h1 class="p-h">${p.name}</h1>${flashes('', error)}
<form class="card form j-form" method="post" action="/admin/jobs/new"><input type="hidden" name="kind" value="${p.id}">${txt('j-title', 'title', 'Name of the job')}${f.has('who') ? txt('j-who', 'who', L.who || 'Who it’s for', 60) : ''}
${f.has('a') ? html`<div class="j-two">${num('j-a', 'a', L.a || 'First payment', v.a || '')}${f.has('b') ? num('j-b', 'b', L.b || 'Second payment', v.b || '') : ''}</div><div class="field"><label for="j-cur">Currency</label><select id="j-cur" name="currency">${Q.CURRENCIES.map(c => html`<option ${c === (v.currency || 'GHS') ? raw('selected') : ''}>${c}</option>`)}</select></div>` : ''}
${shares.length ? html`<div class="j-two three">${shares.map(k => num('j-' + k, k, L[k] || { own: 'Our share, %', partner: 'Partner’s share, %', ours: 'Ours with a partner, %' }[k], v[k] || ''))}</div>` : ''}
${f.has('open') ? html`<div class="field"><label for="j-open">${L.open || 'Opening day'}</label><input type="date" id="j-open" name="open" value="${v.open || ''}" required></div>` : ''}
${f.has('steps') ? html`<div class="field"><label for="j-steps">The steps, one on each line</label><textarea id="j-steps" name="steps" rows="6" required>${v.steps || ''}</textarea></div>` : ''}
${who(user, v, doer, helpers.length === 1 ? helpers[0].email : '')}<p class="hint">Only names and amounts. No phone, account or ID numbers.</p>${go('Start the job')}</form>` });
}
function edit({ user, j, flash, error }) {
  return S.shell({ title: 'Change the job', user, active: 'jobs', body: html`${css()}${back('/admin/jobs/' + j.id, 'The job')}<h1 class="p-h">Change the job</h1>${flashes(flash, error)}
<form class="card form j-form" method="post" action="/admin/jobs/${j.id}/edit"><div class="field"><label for="j-title">Name of the job</label><input type="text" id="j-title" name="title" value="${j.title}" maxlength="80" required></div>${who(user, j, j.doer, j.follower)}
${j.open_day ? html`<div class="field"><label for="j-open">Opening day</label><input type="date" id="j-open" name="open" value="${j.open_day}"><p class="hint">Another day moves the later dates with it.</p></div>` : ''}${go('Save')}</form>
<form class="card form j-form" method="post" action="/admin/jobs/${j.id}/delete"><h2>Delete this job</h2><p class="hint">Every step, note and photo goes with it. It can’t be brought back.</p><label class="check"><input type="checkbox" name="sure" value="1" required><span>Yes, the job and its photos can go</span></label>${go('Delete the job', 'p-line')}</form>` });
}
const gone = user => S.shell({ title: 'Not here', user, active: 'jobs', body: none('job', 'That isn’t here.', 'It may be deleted, or you’re not on that job.', html`<a class="btn p-main" href="/admin/jobs">Back to Jobs</a>`) });

// The line on Today that leads here.
const strip = l => l && l.length ? html`${css()}${l.map(j => html`<a class="j-strip ${j.late ? 'late' : ''}" href="/admin/jobs/${j.id}"><span class="p-ic" aria-hidden="true">${ic('job')}</span><span><b>${j.title}</b><small>${j.mine ? (j.next ? j.next.name : 'Nothing to do today') : `${j.late === 1 ? 'One step is' : `${j.late} steps are`} late with ${j.doer}`}</small></span>${j.mine && j.next && j.next.due ? html`<em>${j.late ? 'Late' : (near(j.next.due, J.today()) || short(j.next.due)).replace(/^./, x => x.toUpperCase())}</em>` : ic('go')}</a>`)}` : '';
module.exports = { show, list, make, edit, gone, strip, near, short, long, when };

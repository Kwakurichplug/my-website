'use strict';
// The guide page as each person sees it: their role first, then the working day in order, and a box for questions.
const { asset } = require('../lib/assets');
const { html, raw } = require('../lib/html');
const T = require('../lib/team');
const G = require('../lib/guide');
const S = require('./portal-shell');
const { ic, first, leaf, av, back } = require('./portal-kit');

const css = () => html`<link rel="stylesheet" href="${asset('css/guide.css')}">`;
const js = () => html`<script src="${asset('js/portal-guide.js')}" defer></script>`;
const flashes = (f, bad) => html`${f ? html`<p class="notice" role="status">${f}</p>` : ''}${bad ? html`<p class="notice bad" role="alert">${bad}</p>` : ''}`;
const bossName = () => first((T.owner() || {}).name || 'the owner');
const cap = s => s ? s[0].toUpperCase() + s.slice(1) : '';
const personOf = k => T.active().find(u => T.first(u) === String(k || '').toLowerCase());
const MON = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
const ago = (iso, z) => { const d = G.dayIn(z, Date.parse(iso)), t = G.dayIn(z); return d === t ? 'today' : d === G.addDays(t, -1) ? 'yesterday' : `on ${G.DAYS[G.weekday(d)].slice(0, 3)} ${+d.slice(8)} ${MON[+d.slice(5, 7) - 1]}`; };
const mini = (pct, label) => html`<span class="g-mini" style="--p:${String(Math.max(0, Math.min(100, Math.round(pct))))}" role="img" aria-label="${label}"><img src="/img/portal/leaf-dark.webp" alt="" width="46" height="46"><img src="/img/portal/leaf-lit.webp" alt="" width="46" height="46"></span>`;
// What the owner sees of a person's day. The same sentence stands on both sides, so nobody is watched without knowing.
const SEEN = boss => `${boss} sees when you start and finish, your total without breaks, and the days you mark as off. ${boss} doesn’t see which parts you tick, or what you ask me, unless you send the question to ${boss}.`;

// A line nobody but Claude has said so far carries this mark until the owner keeps or changes it.
const idea = x => x && x.s === 'me' ? html` <small class="g-idea">Suggestion</small>` : '';
const legend = (r, boss) => G.open(r).length ? html`<p class="hint g-legend">“Suggestion” marks an idea of mine. ${boss} hasn’t confirmed it yet.</p>` : '';

// ---------- the role ----------
const focusOf = (r, wd) => r.week && r.week[wd] && r.week[wd].t;
function roleBody(r, edit = '') {
  const ch = k => edit ? html`<a class="g-ch" href="${edit}#${k}">Change</a>` : '';
  const sec = (k, h, l, cls = '') => l && l.length ? html`<section class="${cls}"><h3>${h}${ch(k)}</h3><ul>${l.map(x => html`<li>${x.t}${idea(x)}</li>`)}</ul></section>` : '';
  return html`<div class="g-role-in">${sec('owns', 'You look after', r.owns)}${sec('decides', 'You decide', r.decides)}
${r.passes && r.passes.length ? html`<section class="g-pass"><h3>Hand it over${ch('passes')}</h3><ul>${r.passes.map(x => { const p = personOf(x.to); return html`<li><span>${x.t}${idea(x)}</span>${x.to ? html`<b>to ${p ? first(p.name) : cap(x.to)}</b>` : ''}</li>`; })}</ul></section>` : ''}
${sec('good', 'A good day looks like this', r.good, 'g-good')}
${r.grows && r.grows.t ? html`<section class="g-grow"><h3>How you help Maple Journey grow${ch('grows')}</h3><p>${r.grows.t}${idea(r.grows)}</p></section>` : ''}</div>`;
}
const noteCard = (notes, z) => notes.length ? html`<section class="g-note">${notes.map(n => html`<blockquote><p>${n.text}</p><footer>${av((T.owner() || {}).name || '')}<span><b>${bossName()}</b>wrote this ${ago(n.at, z)}</span></footer></blockquote>`)}</section>` : '';
const focusLine = (r, wd) => { const f = focusOf(r, wd); return f ? html`<p class="g-today"><b>${G.DAYS[wd]}</b><span>${f}${idea(r.week[wd])}</span></p>` : ''; };
// main: before the day starts it is the big card. Afterwards it stands folded above the day.
function roleCard(r, { open, main, wd, hello, note, edit }) {
  return html`<article class="${main ? 'p-focus g-role' : 'g-role g-side'}" id="role">${hello ? html`<p class="g-hello">${ic('guide')}<span>${hello}</span></p>` : ''}<p class="g-eye">${main ? 'What you’re here for' : r.title}${edit ? html`<a class="g-ch" href="${edit}#purpose">Change</a>` : ''}</p><h2>${r.purpose || r.title}</h2>
${main ? html`${note || ''}${focusLine(r, wd)}` : ''}${open ? html`${legend(r, bossName())}${roleBody(r, edit)}` : html`<details class="g-more"><summary><span class="a">See your whole role</span><span class="b">Your whole role</span></summary>${roleBody(r)}</details>`}</article>`;
}

// ---------- the top ----------
const act = (v, text, cls, icon) => html`<button class="btn ${cls}" name="do" value="${v}">${icon ? ic(icon) : ''}${text}</button>`;
const startForm = (own, boss, cls = '') => html`<form method="post" action="/admin/guide/clock" class="g-btns ${cls}">${act('start', 'Start my day', 'p-red')}${own ? '' : html`<span class="g-sees">${boss} sees when you start and finish.</span>`}</form>`;
function top({ user, person, r, d, st, z, rules, pre, wd, boss, once }) {
  const me = first(person.name), own = T.isMain(person), min = G.worked(d), all = rules.hours * 60, lit = d && d.started_at ? Math.min(G.FACETS, Math.floor(min / all * G.FACETS)) : 0, left = all - min, role = G.short(r.title) || 'Your day', rest = G.rest(r);
  const form = inner => pre ? '' : html`<form method="post" action="/admin/guide/clock" class="g-btns">${inner}</form>`, done = once ? '' : html`<a class="btn g-glass" href="/admin/guide?close=1#close">Finish my day</a>`;
  const say = {
    new: () => [`Hello, ${me}`, role, rules.days.includes(wd) ? `${rules.hours} hours of work${rest ? `, plus ${G.hm(rest)} of breaks` : ''}` : 'Not one of our working days. You can still start.', pre ? '' : html`${startForm(own, boss)}<form method="post" action="/admin/guide/clock" class="g-btns g-low"><button class="g-quiet" name="do" value="off">I’m not working today</button></form>`],
    forgot: () => [`Hello, ${me}`, role, 'One thing before you start', ''],
    on: () => [me, role, left > 0 ? html`<b data-worked="${String(Math.round(min))}">${G.hm(min)}</b> worked, <span data-left="${String(all)}">${G.hm(left)} to go</span>` : html`<b data-worked="${String(Math.round(min))}">${G.hm(min)}</b> worked. Your day is full`, form(html`${act('break', 'Take a break', 'g-glass')}${done}`)],
    break: () => [me, role, html`On your break. <b>${G.hm(min)}</b> worked`, done ? form(done) : ''],
    done: () => [me, role, html`<b>${G.hm(min)}</b>, ${G.clock(d.started_at, z)} to ${G.clock(d.ended_at, z)}`, (h => h < 12 ? form(html`<button class="g-quiet" name="do" value="again">I’m working again</button>${h < 3 ? html`<button class="g-quiet" name="do" value="never">I never stopped</button>` : ''}`) : '')((Date.now() - Date.parse(d.ended_at)) / 36e5)],
    off: () => [me, 'Enjoy your day off', 'I’ll be here when you’re back.', form(html`<button class="g-quiet" name="do" value="on">I’m working after all</button>`)]
  }[st]();
  return html`<header class="p-sky g-sky g-${st}">${S.topbar(user)}${leaf(G.FACETS - (st === 'done' && lit > 22 ? 24 : lit))}<div class="p-say"><p class="hi" ${st === 'new' ? raw('data-greet') : ''}>${say[0]}</p><h1>${say[1]}</h1><p class="did">${say[2]}</p></div>${say[3]}</header>`;
}

// ---------- now ----------
const goBtn = (b, user) => { const p = G.place(b.open, user); return p ? html`<a class="btn p-main" href="${p.href}">${p.text}${ic('go')}</a>` : ''; };
const rowsOf = l => l && l.rows && l.rows.length ? html`<ul class="g-wait">${l.rows.map(x => html`<li><a href="${x.href}"><b>${x.t}</b><span>${x.s}</span></a></li>`)}</ul>` : '';
const guideLink = b => { const g = b.guide && G.guideDoc(b.guide); return g ? html`<a class="g-doc" href="/admin/library/${g.slug}">${ic('folder')}${g.title}</a>` : ''; };
const steps = b => b.steps && b.steps.length ? html`<ol class="g-steps">${b.steps.map(x => html`<li>${x}</li>`)}</ol>` : '';
function now({ b, live, user, until, all, no }) {
  const l = b.live && live[b.live], n = l ? l.n : 0;
  const line = n ? html`<p class="g-live hot">${l.text}</p>` : b.quiet ? html`<p class="g-live">${b.quiet}</p>` : '';
  const f = (v, t, cls) => html`<form method="post" action="/admin/guide/part"><input type="hidden" name="id" value="${b.id}"><button class="${cls}" name="do" value="${v}">${t}</button></form>`;
  return html`<article class="p-focus g-now" id="now"><header><p class="g-eye">Now, part ${String(no)} of ${String(all)}${idea(b)}</p>${until ? html`<p class="g-until">Until about ${until}</p>` : ''}</header>
<h2>${b.name}</h2>${b.why ? html`<p class="g-why">${b.why}</p>` : ''}${line}${rowsOf(l)}
${b.steps && b.steps.length ? html`<details class="g-how" ${n ? '' : raw('open')}><summary>Show me how</summary>${steps(b)}${guideLink(b)}</details>` : ''}
<div class="g-acts">${goBtn(b, user)}${b.last ? html`<a class="btn ${b.open && G.place(b.open, user) ? 'p-line' : 'p-main'}" href="/admin/guide?close=1#close">Finish my day</a>` : f('done', 'Done, what’s next?', 'btn p-line')}</div>
${b.last ? '' : html`<div class="p-more">${f('skip', 'Move to tomorrow', '')}<a href="#ask" data-about="${b.name}">Ask me about this</a></div>`}</article>`;
}
function pause({ b, on, z }) {
  const back = on && b && Date.parse(on.s) + b.mins * 60e3, long = b && b.mins > 30;
  return html`<article class="p-focus g-now g-pause" id="now"><p class="g-eye">${on ? `Since ${G.clock(on.s, z)}` : 'Now'}</p><h2>${on ? 'Enjoy your break.' : long ? 'Time for your long break' : 'Time for a short break'}</h2>
<p class="g-why">${on ? html`I’ve stopped the clock. ${back > Date.now() ? `Back at about ${G.clock(new Date(back).toISOString(), z)}.` : 'Come back when you’re ready.'}` : long ? `${b.mins} minutes. Eat something, and leave the messages for later.` : `${b.mins} minutes. Stand up, drink some water.`}</p>
<form method="post" action="/admin/guide/clock" class="g-acts">${on ? act('back', 'I’m back', 'p-main') : act('break', 'Start my break', 'p-main')}${on ? '' : html`<button class="btn p-line" formaction="/admin/guide/part" name="skipbreak" value="${b.id}">Not now</button>`}</form></article>`;
}
const card = (eye, h, p, acts = '') => html`<article class="p-focus g-now" id="now"><p class="g-eye">${eye}</p><h2>${h}</h2><p class="g-why">${p}</p>${acts}</article>`;

// ---------- the day ----------
function plan({ r, told, parts, nowId, times, live, user, st, isPre, wd, main, over, full, edit, own, boss }) {
  const l = r.day || [], w = l.filter(b => !G.isBreak(b)), done = w.filter(b => String(parts[b.id] || '').startsWith('done')).length, total = G.work(r), brk = G.rest(r), run = st === 'on' || st === 'break';
  const count = st === 'done' || st === 'off' ? '' : run ? `${done} of ${w.length} done` : total ? `${G.hm(total)}${brk ? `, plus ${G.hm(brk)} of breaks` : ''}` : '';
  return html`<section class="p-sec g-plan" id="day"><h2>Your day${edit ? html`<a href="${edit}#dayparts">Change</a>` : count ? html`<small>${count}</small>` : ''}</h2>${told ? '' : legend(r, boss)}${main && run ? focusLine(r, wd) : ''}
${over ? html`<form method="post" action="/admin/guide/part" class="g-over"><p>That’s about ${G.hm(over.min)} more than today has room for.${over.b ? '' : ' Someone is waiting in every part, so choose what can wait.'}</p>${over.b ? html`<input type="hidden" name="id" value="${over.b.id}"><button name="do" value="skip">Move “${over.b.name}” to tomorrow</button>` : ''}</form>` : ''}
<ol class="g-day">${l.map((b, i) => { const s = String(parts[b.id] || ''), did = s.startsWith('done'), skip = s.startsWith('skip'), on = b.id === nowId, x = b.live && live[b.live], third = i / Math.max(1, l.length), wait = !did && !skip && !on && (full || st === 'done');
    const cls = [G.isBreak(b) ? 'brk' : '', did ? 'did' : '', skip ? 'skip' : '', on ? 'on' : '', third < .334 ? 'c1' : third < .667 ? 'c2' : 'c3'].filter(Boolean).join(' '), time = times[b.id] || (b.mins && !run && st !== 'done' ? G.hm(b.mins) : '');
    if (G.isBreak(b)) return html`<li class="${cls}"><p><i aria-hidden="true"></i><b>${b.name}</b><span class="t">${did ? 'Done' : skip || wait ? '' : time}</span></p></li>`;
    return html`<li class="${cls}" ${on ? raw('aria-current="step"') : ''}><details><summary><i aria-hidden="true">${did ? ic('tick') : ''}</i><b>${b.name}${idea(b)}</b><span class="t">${did ? 'Done' : skip ? 'Tomorrow' : wait ? 'Can wait' : time}</span>${x && x.n && !did && !skip && !wait ? html`<em class="p-n"><span aria-hidden="true">${x.n > 99 ? '99+' : String(x.n)}</span><span class="sr-only">${x.text}</span></em>` : ''}</summary><div>${b.why ? html`<p>${b.why}</p>` : ''}${steps(b)}<p class="g-foot">${b.mins ? html`<span>About ${G.hm(b.mins)}</span>` : ''}${(p => p ? html`<a href="${p.href}">${p.text}</a>` : '')(G.place(b.open, user))}${b.guide && G.guideDoc(b.guide) ? html`<a href="/admin/library/${b.guide}">${G.guideDoc(b.guide).title}</a>` : ''}</p>
${isPre || !run || on ? '' : b.last ? html`<p class="g-foot"><a href="/admin/guide?close=1#close">Finish my day</a></p>` : html`<form method="post" action="/admin/guide/part"><input type="hidden" name="id" value="${b.id}">${did || skip ? html`<button name="do" value="undo">Put it back</button>` : html`<button name="do" value="done">Mark it done</button><button name="do" value="skip">Move to tomorrow</button>`}</form>`}</div></details></li>`; })}</ol>${st === 'new' && !isPre ? startForm(own, boss, 'g-again') : ''}</section>`;
}

// ---------- questions ----------
function askBox({ asks = [], live, boss, isPre, waiting, own }) {
  return html`<section class="g-ask" id="ask"><h2>Ask Claude</h2><p class="hint">${live ? html`I’m an AI helper, so check anything that matters. Write “a customer” instead of a name. I take out the names I know before your question leaves the portal.` : html`I answer from the Library and from what ${own ? 'you’ve' : boss + ' has'} already answered.`}</p>
<div class="g-talk" aria-live="polite"></div>
<form class="g-q" data-ask data-boss="${own ? '' : boss}" ${isPre ? raw('data-off') : ''}><label class="sr-only" for="g-q">Your question</label><textarea id="g-q" name="q" rows="2" maxlength="600" placeholder="What do I do when a client wants it faster?" ${isPre ? raw('disabled') : ''}></textarea><button class="btn p-main" aria-label="Ask" ${isPre ? raw('disabled') : ''}>${ic('go')}</button></form>
<div class="g-chips">${asks.map(c => html`<button type="button" class="chip-f" data-q="${c}" ${isPre ? raw('disabled') : ''}>${c}</button>`)}</div>
${waiting && waiting.length ? html`<div class="g-sent"><h3>With ${boss}</h3><ul>${waiting.map(a => html`<li>${a.ask}<small>No answer yet</small></li>`)}</ul></div>` : ''}</section>`;
}
const gotAnswers = (answers, boss) => answers && answers.length ? html`<form method="post" action="/admin/guide/seen" class="g-got">${answers.map(a => html`<article><input type="hidden" name="id" value="${a.id}"><p class="g-eye">You asked ${boss}: ${a.ask}</p><p class="a">${a.answer || `${boss} closed this without an answer. If it still matters, talk to ${boss} directly.`}</p></article>`)}<button class="linkish">Got it</button></form>` : '';
function week({ days, today, rules, boss, own }) {
  const mon = G.monday(today), by = Object.fromEntries(days.map(d => [d.day, d])), at = d => G.addDays(mon, (d + 6) % 7), lost = x => G.state(x) === 'forgot';
  if (!days.some(d => d.started_at && G.worked(d) >= 1)) return own ? '' : html`<p class="g-seen">${SEEN(boss)}</p>`;
  const show = [1, 2, 3, 4, 5, 6, 0].filter(d => rules.days.includes(d) || (by[at(d)] || {}).started_at), sum = days.filter(d => !lost(d)).reduce((n, d) => n + G.worked(d), 0);
  return html`<section class="g-hours" id="hours"><h2>Your week<small>${sum ? G.hm(sum) : ''}</small></h2><ul>${show.map(d => { const k = at(d), x = by[k], open = lost(x), m = open ? 0 : G.worked(x), off = x && x.state === 'off'; return html`<li class="${k === today ? 'now' : ''}">${mini(m / (rules.hours * 60) * 100, `${G.DAYS[d]}: ${off ? 'day off' : open ? 'still open' : m ? G.hm(m) : 'nothing yet'}`)}<b>${G.DAYS[d].slice(0, 3)}</b><span aria-hidden="true">${off ? 'Off' : open ? '?' : m ? `${Math.floor(m / 60)}:${String(Math.floor(m % 60)).padStart(2, '0')}` : ''}</span></li>`; })}</ul>
<p class="hint">${own ? 'Only you see your hours.' : SEEN(boss)}</p></section>`;
}

// ---------- the page ----------
function page(o) {
  // The owner checks suggestions on the editing page. Everyone else sees them marked where they stand.
  const own = T.isMain(o.person), r = own ? G.settle(o.r) : o.r;
  const { user, person, d, z, live, rules, pre, today, days, first: firstTime, close, forgot, notes, later, moved, flash, error, answers, waiting, on } = o, st = forgot && o.st === 'new' ? 'forgot' : o.st;
  const run = st === 'on' || st === 'break', wd = G.weekday(d && d.day && run ? d.day : today), parts = (d && d.parts) || {}, l = r.day || [], w = l.filter(b => !G.isBreak(b)), boss = bossName(), edit = pre ? '/admin/guide/role?who=' + person.id : '';
  const left = l.filter(b => !parts[b.id]), brk = G.onBreak(d), min = G.worked(d), all = rules.hours * 60, full = run && min >= all, cur = run ? left[0] || null : null, stop = full && cur && !cur.last;
  // A guess at the clock for what is still to come. It moves with the person, so nobody is ever "late".
  const times = {}, tm = t => G.clock(new Date(Math.round(t / 3e5) * 3e5).toISOString(), z), t0 = Date.now(); let at = t0, until = '', over = null;
  if (run && !stop) for (const b of left) { times[b.id] = b === cur ? 'Now' : tm(at); const end = b === cur && !brk ? Math.max(at, G.partFrom(d) + (+b.mins || 0) * 60e3) : at + (+b.mins || 0) * 60e3; if (b === cur && end > t0 + 3e5) until = tm(end); at = end; }
  if (run && !stop && !close) { const need = left.filter(b => !G.isBreak(b)).reduce((n, b) => n + (b === cur && !brk ? Math.max(0, (G.partFrom(d) + (+b.mins || 0) * 60e3 - t0) / 6e4) : +b.mins || 0), 0) - (all - min), rest = left.filter(x => !G.isBreak(x) && !x.last && x !== cur), b = rest.filter(x => !(x.live && live[x.live] && live[x.live].n)).pop(); if (need > 14 && rest.length) over = { min: Math.round(need / 5) * 5, b }; }
  const fin = (t, cls = 'p-main') => html`<a class="btn ${cls}" href="/admin/guide?close=1#close">${t || 'Finish my day'}</a>`, note = noteCard(notes, z), n = left.filter(b => !G.isBreak(b)).length;
  const deck = st === 'forgot' ? forgotten(forgot, z, own) : close && run ? closing({ min, d })
    : st === 'new' ? roleCard(r, { open: firstTime || pre, main: true, wd, note, edit, hello: firstTime && !pre ? `I’m Claude, an AI helper. This is your role and your day. ${own ? 'You decide' : boss + ' decides'} what’s in it.` : '' })
    : st === 'off' ? card('Today', 'Nothing to do here.', 'Your people still show on Today. If somebody can’t wait, give them to a teammate.', html`<div class="g-acts"><a class="btn p-line" href="/admin">Look at Today</a></div>`)
    : st === 'done' ? card('Until tomorrow', d.later ? 'First thing tomorrow' : 'Rest well.', d.later || 'I’ll have your day ready when you come back.')
    : brk ? pause({ b: cur && G.isBreak(cur) ? cur : null, on: brk, z })
    : stop ? card('Your day is full', `You’ve done your ${rules.hours} hours.`, `${n === 1 ? 'One part is' : `${n} parts are`} still open. They can wait for tomorrow.`, html`<div class="g-acts">${fin()}<a class="btn p-line" href="#day">See what’s open</a></div>`)
    : cur ? (G.isBreak(cur) ? pause({ b: cur, z }) : now({ b: cur, live, user: person, until, all: w.length, no: w.indexOf(cur) + 1 }))
    : card('All parts done', full ? 'That was a full day.' : `You’re through, with ${G.hm(all - min)} left.`, full ? 'Finish it, and write down what comes first tomorrow.' : 'Check the Today page again, or write to one client we haven’t spoken to this month.', html`<div class="g-acts">${full ? '' : html`<a class="btn p-main" href="/admin">Open Today${ic('go')}</a>`}${fin('', full ? 'p-main' : 'p-line')}</div>`);
  const carry = (later || (moved && moved.length)) && !['done', 'off', 'forgot'].includes(st) ? html`<section class="g-carry"><h2>From last time</h2>${later ? html`<p>You wrote: “${later}”</p>` : ''}${moved && moved.length ? html`<p>Moved to today: ${moved.join(', ')}</p>` : ''}</section>` : '';
  return S.shell({ title: pre ? `${first(person.name)}’s page` : 'Claude', user, active: 'guide', full: true, body: html`${css()}
${pre ? html`<div class="g-pre"><p>This is ${first(person.name)}’s page. ${r.ready ? `${first(person.name)} can see it.` : 'Only you can see it.'}</p><a href="${edit}">Back to editing</a></div>` : ''}
${top({ user, person, r, d, st, z, rules, pre, wd, boss, once: run && !brk && (close || stop || !cur || cur.last) })}
<div class="g-split"><div class="g-a"><div class="p-deck last">${deck}</div>
<div class="g-notices">${flashes(flash, error)}${gotAnswers(answers, boss)}</div>${st === 'new' ? '' : note}${carry}${st === 'new' ? '' : roleCard(r, { open: false, main: false, wd })}
${l.length ? plan({ r, told: st === 'new' && !(close && run) && (firstTime || pre), parts, nowId: stop ? '' : cur && cur.id, times, live, user: person, st, isPre: pre, wd, main: true, over, full: stop, edit, own, boss }) : html`<section class="p-sec"><h2>Your day</h2><p class="hint">${own ? html`It isn’t written yet. <a href="/admin/guide/role?who=${person.id}">Write it now</a>` : `${boss} hasn’t written it yet.`}</p></section>`}</div>
<div class="g-b">${own && !pre ? html`<a class="g-team" href="/admin/guide/team"><span class="p-ic">${ic('team')}</span><span><b>The team</b><small>${live.asks && live.asks.n ? live.asks.text : 'Your note, their hours, and every role'}</small></span>${live.asks && live.asks.n ? html`<em class="p-n">${String(live.asks.n)}</em>` : ic('go')}</a>` : ''}
${askBox({ asks: o.asks, live: on, boss, isPre: pre, waiting, own })}${week({ days, today, rules, boss, own })}
<p class="g-who">${ic('guide')}<span>I’m Claude, an AI helper. I guide, and ${own ? 'you decide' : boss + ' decides'}. I send nothing, sign nothing and mark nothing as paid.</span></p></div></div>${pre ? '' : js()}` });
}
function forgotten(f, z, own) {
  const day = G.DAYS[G.weekday(f.day)];
  return html`<form method="post" action="/admin/guide/clock" class="p-focus g-now" id="now"><p class="g-eye">${day} is still open</p><h2>When did you stop on ${day}?</h2><p class="g-why">You started at ${G.clock(f.started_at, G.zone(f.tz))}. I don’t guess, so it’s up to you.</p><input type="hidden" name="day" value="${f.day}"><div class="field g-stop"><label for="g-stop">The time you stopped</label><input type="time" id="g-stop" name="at" required></div><div class="g-acts"><button class="btn p-main" name="do" value="forgotstart">Save and start today</button><button class="btn p-line" name="do" value="forgot">Only save</button></div></form>`;
}
function closing({ min, d }) {
  return html`<article class="p-focus g-now" id="close"><p class="g-eye">${G.hm(min)} worked</p><h2>Finish for today?</h2>
<form method="post" action="/admin/guide/clock"><div class="field"><label for="g-later">What comes first tomorrow?</label><textarea id="g-later" name="later" rows="2" maxlength="300">${d.later || ''}</textarea><p class="hint">Only you see this. I’ll show it when you start.</p></div>
<div class="g-acts"><button class="btn p-main" name="do" value="finish">Finish my day</button><a class="btn p-line" href="/admin/guide">Keep going</a></div></form></article>`;
}

// The line on Today that leads here.
const strip = (user, g) => g ? html`${css()}<a class="g-strip" href="/admin/guide"><span class="p-ic" aria-hidden="true">${ic('guide')}</span><span><b>${g.title}</b><small>${g.text}</small></span>${ic('go')}</a>` : '';
module.exports = { page, strip, css, js, flashes, mini, bossName, personOf, cap, ago, back, SEEN };

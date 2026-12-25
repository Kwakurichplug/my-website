'use strict';
// Calls and voice messages: who to call back first, then everything that came in.
const { html, raw } = require('../lib/html');
const T = require('../lib/team');
const S = require('./portal-shell');
const { ic, first: firstName, av, mins, span, none } = require('./portal-kit');
const nameOf = e => { const u = T.byEmail(e); return u ? u.name : (e || 'Unassigned'); };

module.exports = function phone({ user, online, calls, all, filter, vms = [], open = '' }) {
  const others = online.filter(e => e !== user.email).map(e => firstName(nameOf(e)));
  const dayKey = iso => new Date(iso).toLocaleDateString('en-CA', { timeZone: 'Africa/Accra' });
  const today = dayKey(new Date().toISOString()), yesterday = dayKey(new Date(Date.now() - 864e5).toISOString());
  const dayLabel = k => k === today ? 'Today' : k === yesterday ? 'Yesterday' : new Date(k + 'T12:00:00Z').toLocaleDateString('en-GB', { weekday: 'long', day: 'numeric', month: 'long' });
  const time = iso => new Date(iso).toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit', timeZone: 'Africa/Accra' });
  const mmss = s => `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
  const week = Date.now() - 7 * 864e5;
  const count = (o, since) => all.filter(c => (!o || c.outcome === o) && (!since || Date.parse(c.started_at) > since)).length;
  const groups = [];
  for (const c of calls) { const k = dayKey(c.started_at); const g = groups[groups.length - 1]; if (g && g.k === k) g.items.push(c); else groups.push({ k, items: [c] }); }
  const META = {
    answered: { cls: 'ans', what: c => `Answered by ${firstName(nameOf(c.agent_email))} · ${mmss(c.talk_s)}` },
    assistant: { cls: 'ai', what: c => `Assistant took a message · ${mmss(c.talk_s)}` },
    missed: { cls: 'miss', what: c => `Missed · rang ${c.ring_s} s` },
    voicemail: { cls: 'vm', what: c => `Voice message${c.talk_s ? ' · ' + mmss(c.talk_s) : ''}` }
  };
  const unheard = vms.filter(v => !v.heard_at);
  // ---------- call quality (last 30 days) ----------
  const Qof = c => { let q = c.quality; if (typeof q === 'string') { try { q = JSON.parse(q); } catch { q = null; } } return q || null; };
  const qLabel = q => { if (!q) return null; if (q.failed || q.audio_ok === false) return { cls: 'bad', t: 'Audio failed' + (q.failed === 'network' ? ' · network blocked' : '') };
    const r = q.rtt_ms, l = q.loss_pct || 0; const good = (r == null || r < 250) && l < 2, ok = (r == null || r < 500) && l < 5;
    return { cls: good ? 'good' : ok ? 'ok' : 'poor', t: (good ? 'Clear audio' : ok ? 'Good audio' : 'Weak audio') + (r != null ? ' · ' + r + ' ms' : '') + (q.path === 'relay' ? ' · relayed' : '') }; };
  const since30 = Date.now() - 30 * 864e5, recent = all.filter(c => Date.parse(c.started_at) > since30);
  const answered = recent.filter(c => c.outcome === 'answered'), measured = recent.filter(c => Qof(c));
  const audioOk = measured.filter(c => { const q = Qof(c); return q.audio_ok && !q.failed; }).length;
  const rtts = measured.map(c => Qof(c).rtt_ms).filter(v => v != null).sort((a, b) => a - b);
  const median = rtts.length ? rtts[Math.floor(rtts.length / 2)] : null;
  const pct = (a, b) => b ? Math.round(a / b * 100) + '%' : '–';
  const avgAnswer = answered.length ? Math.round(answered.reduce((x, c) => x + (+c.ring_s || 0), 0) / answered.length) + ' s' : '–';
  const relay = require('../lib/ice').relayOn();
  const SRC = { exact: 'Exact transcript', browser: 'Transcript written while they spoke', typed: 'Typed by the caller (no microphone)' };
  const TOPIC = { project: 'New project', support: 'Support', careers: 'Careers', other: 'Something else' };
  const when = iso => { const k = dayKey(iso); return `${k === today ? 'Today' : k === yesterday ? 'Yesterday' : new Date(iso).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', timeZone: 'Africa/Accra' })}, ${time(iso)}`; };
  const vmCard = v => { const tel = String(v.phone || '').replace(/[^0-9+]/g, ''), wa = tel.replace(/\D/g, '');
    return html`<article class="p-vm ${v.heard_at ? 'heard' : 'new'} ${open === v.id ? 'focus' : ''}" id="vm-${v.id}">
<header>${av(v.name || '?')}<div><b>${v.name || 'Website caller'}</b><span class="${v.heard_at ? '' : 'miss'}">${when(v.created_at)}${v.topic ? ' · ' + (TOPIC[v.topic] || v.topic) : ''}</span></div>${tel.length >= 8 ? html`<a class="btn p-main btn-sm" href="tel:${tel}">Call back</a>` : ''}</header>
${v.has_audio ? html`<div class="p-play" data-s="${String(v.duration_s || 0)}"><audio class="vm-audio" controls preload="none" src="/admin/voicemail/${v.id}.wav"></audio></div>` : ''}
${v.summary ? html`<p class="sum"><b>In short:</b> ${v.summary}</p>` : ''}
${v.transcript ? html`<blockquote>${v.transcript}</blockquote><p class="src">${SRC[v.transcript_src] || 'Transcript'}${v.has_audio && v.transcript_src !== 'exact' ? '. Play the recording for the exact words.' : ''}</p>` : html`<p class="src">No transcript for this one. Play the recording above.</p>`}
${v.phone || v.email ? html`<p class="reach">${v.phone ? html`<a href="tel:${tel}">${v.phone}</a>` : ''}${v.email ? html`<a href="mailto:${v.email}">${v.email}</a>` : ''}</p>` : ''}
<div class="acts">${wa.length >= 8 ? html`<a href="https://wa.me/${wa}" rel="noopener">WhatsApp</a>` : ''}${v.lead_id ? html`<a href="/admin/leads/${v.lead_id}">Open lead</a>` : ''}${v.has_audio ? html`<a href="/admin/voicemail/${v.id}.wav?download=1">Download</a>` : ''}
<form method="post" action="/admin/voicemail/${v.id}/${v.heard_at ? 'unheard' : 'heard'}">${v.heard_at ? html`<span>Heard by ${firstName(v.heard_by || '')}</span><button type="submit">Mark as new</button>` : html`<button class="btn p-line btn-sm" type="submit">${ic('tick')}Mark as heard</button>`}</form></div></article>`; };
  const seg = (f, t, n) => html`<a href="/admin/phone${f ? '?f=' + f : ''}" ${filter === f ? raw('aria-current="true"') : ''}>${t} <i>${String(n)}</i></a>`;
  const callRow = c => { const m = META[c.outcome] || META.missed, wa = String(c.phone || '').replace(/[^0-9]/g, ''), L = qLabel(Qof(c));
    return html`<li class="p-call ${m.cls}">${av(c.name || '?')}<div><b>${c.name || 'Website caller'}${c.is_return ? html`<small> Returning</small>` : ''}</b><span class="what">${m.what(c)}</span><span>${[({ project: 'New project', support: 'Support', careers: 'Careers' })[c.topic], c.phone, c.email].filter(Boolean).join(' · ')}</span>${c.note ? html`<em>${String(c.note).slice(0, 140)}</em>` : ''}${L ? html`<i class="ph-ql ${L.cls}">${L.t}</i>` : ''}</div><time>${time(c.started_at)}</time>
<p class="acts">${c.vm_id ? html`<a href="/admin/phone?f=voicemail&vm=${c.vm_id}">Listen</a>` : ''}${c.lead_id ? html`<a href="/admin/leads/${c.lead_id}">Open</a>` : ''}${wa.length >= 8 ? html`<a href="https://wa.me/${wa}" rel="noopener">WhatsApp</a>` : ''}</p></li>`; };
  return S.shell({ title: 'Phone', user, active: 'phone', body: html`
<div class="p-ph"><div><h1 class="p-h">Phone</h1><p class="p-sub">Website calls ring for everyone at once. The first to answer gets the call.</p></div><a class="btn p-red" href="/admin/setup">${ic('ring')}Ring on my phone</a></div>
<div class="p-ring" data-tour="phstatus"><span class="dot" aria-hidden="true"></span><div><p class="ph-status" id="ph-status">Connecting…</p><p>${others.length ? html`Also online: ${others.join(', ')}` : 'You’re the only one online right now.'}</p></div><button type="button" class="ph-stay" id="ph-stay" aria-pressed="false"><i aria-hidden="true"></i><span>Stay ready: keep the screen on</span></button></div>
<button type="button" class="ph-sound" id="ph-sound" hidden>Tap here once to turn on the ringtone</button>
${unheard.length && filter !== 'voicemail' ? html`<section class="p-back1"><h2 class="p-day">Call back</h2>${unheard.slice(0, 3).map(vmCard)}${unheard.length > 3 ? html`<p class="p-quiet"><a href="/admin/phone?f=voicemail">${String(unheard.length - 3)} more voice messages ${ic('go')}</a></p>` : ''}</section>` : ''}
<nav class="p-segs" aria-label="Which calls">${seg('', 'All', all.length)}${seg('voicemail', 'Voice messages', vms.length)}${seg('missed', 'Missed', count('missed'))}${seg('answered', 'Answered', count('answered'))}${count('assistant') ? seg('assistant', 'Assistant', count('assistant')) : ''}</nav>
${filter === 'voicemail' ? html`<section aria-label="Voice messages">${vms.length ? vms.map(vmCard) : none('mic', 'No voice messages yet.', 'When nobody can pick up, callers leave a message. Each one shows up here with the recording, what they said and their number.')}</section>
<script>(function(){var f=document.querySelector('.p-vm.focus');if(f)f.scrollIntoView({block:'center'})})()</script>` : html`<div data-tour="phlog">${groups.length ? groups.map(g => html`<h2 class="p-day">${dayLabel(g.k)}</h2><ul class="p-calls">${g.items.map(callRow)}</ul>`) : none('phone', filter ? 'No calls here yet.' : 'No calls yet.', 'When customers tap “Call us” on the website, every call shows up here: answered, voice message or missed.')}</div>`}
<details class="p-fold"><summary>How calls are going</summary>
<dl class="p-nums"><div><dt>Today</dt><dd>${String(count('', Date.parse(today + 'T00:00:00Z')))}</dd></div><div><dt>Answered, 7 days</dt><dd>${String(count('answered', week))}</dd></div><div><dt>Messages, 7 days</dt><dd>${String(count('voicemail', week))}</dd></div><div><dt>Missed, 7 days</dt><dd>${String(count('missed', week))}</dd></div>
<div><dt>Answered live, 30 days</dt><dd>${pct(answered.length, recent.length)}</dd></div><div><dt>Average time to answer</dt><dd>${avgAnswer}</dd></div><div><dt>Calls with clear audio</dt><dd>${pct(audioOk, measured.length)}</dd></div><div><dt>Typical delay</dt><dd>${median != null ? median + ' ms' : '–'}</dd></div></dl>
<p class="hint">${relay ? 'Relay on: calls connect even on networks that block direct calls.' : html`Relay off: a few networks (some mobile data, office Wi-Fi) block direct calls. Those callers are moved to a voice message automatically.${T.isOwner(user) ? html` <a href="/admin/library/my-guide">Switching the relay on</a> needs one setting in Railway.` : ''}`}</p>
<p><a class="btn p-line btn-sm" href="/contact" target="_blank" rel="noopener">Make a test call</a></p></details>` });
};

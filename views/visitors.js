'use strict';
// "Site visitors": Elvis's view of who is on the website (privacy-friendly, see lib/visits.js).
const { html, raw } = require('../lib/html');
const A = () => require('./admin');

const fmtN = n => Number(n || 0).toLocaleString('en-GB');
const pct = (a, b) => (b ? Math.round((a / b) * 1000) / 10 : 0);
const dayLabel = d => new Date(d + 'T12:00:00Z').toLocaleDateString('en-GB', { day: 'numeric', month: 'short' });
const when = iso => { const m = Math.round((Date.now() - Date.parse(iso)) / 60e3); return m < 1 ? 'just now' : m < 60 ? m + ' min ago' : new Date(iso).toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit', timeZone: 'Africa/Accra' }); };
const PAGE = { '/': 'Home', '/services': 'Services', '/work': 'Our work', '/about': 'About', '/contact': 'Contact', '/start-a-project': 'Start a project', '/blog': 'Blog', '/careers': 'Careers', '/company-profile': 'Company profile', '/process': 'Process', '/industries': 'Industries', '/agencies': 'Agencies', '/locations': 'Locations' };
const pageName = p => PAGE[p] || (p.match(/^\/(work|services|blog|locations|events)\/(.+)$/) ? ({ work: 'Work', services: 'Service', blog: 'Blog', locations: 'Location', events: 'Event' })[RegExp.$1] + ' · ' + RegExp.$2.replace(/-/g, ' ').replace(/^./, c => c.toUpperCase()).slice(0, 48) : p);

// Daily visitors, last 30 days: one series, one hue, rounded bar tops, 2px gaps, hover tooltips.
function chart(daily, say = ['visitor', 'page view'], today = Date.now()) {
  const days = []; const map = Object.fromEntries((daily || []).map(d => [d.d, d]));
  for (let i = 29; i >= 0; i--) { const d = new Date(today - i * 864e5).toISOString().slice(0, 10); days.push({ d, u: (map[d] || {}).u || 0, v: (map[d] || {}).v || 0 }); }
  const max = Math.max(4, ...days.map(d => d.u)); const top = Math.ceil(max / 4) * 4;
  const W = 900, H = 220, L = 34, B = 24, T = 8, cw = (W - L) / days.length, bw = Math.max(4, cw - 4);
  const y = v => T + (H - T - B) * (1 - v / top);
  const grid = [0, top / 2, top].map(g => `<line x1="${L}" x2="${W}" y1="${y(g)}" y2="${y(g)}" class="vz-grid"/><text x="${L - 8}" y="${y(g) + 4}" class="vz-ax" text-anchor="end">${fmtN(g)}</text>`).join('');
  const bars = days.map((d, i) => {
    const x = L + i * cw + (cw - bw) / 2, h = Math.max(0, (H - B) - y(d.u)), r = Math.min(4, bw / 2, h);
    const path = h > 0 ? `M${x},${H - B} V${H - B - h + r} Q${x},${H - B - h} ${x + r},${H - B - h} H${x + bw - r} Q${x + bw},${H - B - h} ${x + bw},${H - B - h + r} V${H - B} Z` : '';
    return `<g class="vz-bar" data-tip="${dayLabel(d.d)}: ${fmtN(d.u)} ${say[0]}${d.u === 1 ? '' : 's'} · ${fmtN(d.v)} ${say[1]}${d.v === 1 ? '' : 's'}"><rect x="${L + i * cw}" y="${T}" width="${cw}" height="${H - B - T}" fill="transparent"/>${path ? `<path d="${path}"/>` : ''}</g>`;
  }).join('');
  const lab = [0, 10, 20, 29].map(i => `<text x="${L + i * cw + cw / 2}" y="${H - 6}" class="vz-ax" text-anchor="middle">${dayLabel(days[i].d)}</text>`).join('');
  return { svg: `<svg viewBox="0 0 ${W} ${H}" class="vz-chart" role="img" aria-label="${say[0].replace(/^./, c => c.toUpperCase())}s per day, last 30 days">${grid}${bars}<line x1="${L}" x2="${W}" y1="${H - B}" y2="${H - B}" class="vz-base"/>${lab}</svg>`, days };
}
const bars = (rows, label, total) => rows.length ? html`<ul class="vz-list">${rows.map(r => html`<li><span class="vz-k">${label(r)}</span><span class="vz-track"><i style="width:${Math.max(2, pct(r.u, total))}%"></i></span><b>${fmtN(r.u)}</b><small>${pct(r.u, total)}%</small></li>`)}</ul>` : html`<p class="muted vz-empty">Nothing yet.</p>`;

function page({ user, st, leads, calls }) {
  st = st || { live: 0, tot: {}, daily: [], pages: [], srcs: [], camps: [], devs: [], regs: [], recent: [] };
  const T = st.tot || {}, C = chart(st.daily);
  const visitors30 = T.u_30 || 0, callsN = calls.length, leadsN = leads.length;
  const devTotal = st.devs.reduce((a, r) => a + r.u, 0), srcTotal = st.srcs.reduce((a, r) => a + r.u, 0), regTotal = st.regs.reduce((a, r) => a + r.u, 0);
  const recentRow = r => html`<li><time>${when(r.at)}</time><b>${pageName(r.path)}</b><span>${[r.src, r.device, r.region].filter(Boolean).join(' · ')}</span></li>`;
  return A().shell({ title: 'Site visitors', user, active: 'visitors', page: 'visitors', body: html`
<div class="sec-head" style="margin-bottom:16px"><div class="stack" style="gap:4px"><h1 class="adm-h1">Site visitors</h1><p class="muted" style="margin:0">Who's on maplejourney.tech. No cookies or personal data: visitors are counted anonymously, and the team's own visits aren't counted.</p></div>
<p class="vz-live" id="vz-live"><span></span><b id="vz-live-n">${fmtN(st.live)}</b>&nbsp;on the site now</p></div>

<div class="vz-kpis">
<div><span>Today</span><b>${fmtN(T.u_today)}</b><small>${fmtN(T.v_today)} page views</small></div>
<div><span>Last 7 days</span><b>${fmtN(T.u_7)}</b><small>${fmtN(T.v_7)} page views</small></div>
<div><span>Last 30 days</span><b>${fmtN(T.u_30)}</b><small>${fmtN(T.v_30)} page views</small></div>
<div><span>Pages per visit</span><b>${T.u_30 ? (T.v_30 / T.u_30).toFixed(1) : '–'}</b><small>last 30 days</small></div>
</div>

<section class="card vz-card"><h2>Visitors per day <span class="muted">· last 30 days</span></h2>
<div class="vz-wrap">${raw(C.svg)}<div class="vz-tip" id="vz-tip" hidden></div></div>
<details class="vz-table"><summary>Show as a table</summary><table><thead><tr><th>Day</th><th>Visitors</th><th>Page views</th></tr></thead><tbody>${C.days.slice().reverse().map(d => html`<tr><td>${dayLabel(d.d)}</td><td>${fmtN(d.u)}</td><td>${fmtN(d.v)}</td></tr>`)}</tbody></table></details></section>

<section class="card vz-card"><h2>From visit to customer <span class="muted">· last 30 days</span></h2>
<div class="vz-funnel"><div><b>${fmtN(visitors30)}</b><span>Visitors</span></div><i aria-hidden="true">→</i><div><b>${fmtN(callsN)}</b><span>Website calls</span><small>${visitors30 ? pct(callsN, visitors30) + '% of visitors' : ''}</small></div><i aria-hidden="true">→</i><div><b>${fmtN(leadsN)}</b><span>Leads (forms + calls)</span><small>${visitors30 ? pct(leadsN, visitors30) + '% of visitors' : ''}</small></div></div></section>

<div class="vz-grid2">
<section class="card vz-card"><h2>Top pages</h2>${st.pages.length ? html`<table class="vz-pages"><thead><tr><th>Page</th><th>Visitors</th><th>Views</th></tr></thead><tbody>${st.pages.map(r => html`<tr><td><a href="${r.path}" target="_blank" rel="noopener">${pageName(r.path)}</a></td><td>${fmtN(r.u)}</td><td>${fmtN(r.v)}</td></tr>`)}</tbody></table>` : html`<p class="muted vz-empty">Nothing yet.</p>`}</section>
<section class="card vz-card"><h2>Where they come from</h2>${bars(st.srcs, r => r.src, srcTotal)}
${st.camps.length ? html`<h3 class="vz-h3">Ad campaigns</h3>${bars(st.camps, r => r.c + (r.s ? ' · ' + r.s : ''), srcTotal)}` : ''}</section>
<section class="card vz-card"><h2>Devices</h2>${bars(st.devs, r => r.k || 'Other', devTotal)}</section>
<section class="card vz-card"><h2>Regions <span class="muted">· from browser language</span></h2>${bars(st.regs, r => r.k, regTotal)}</section>
</div>

<section class="card vz-card"><h2>Recent visits <span class="muted">· updates live</span></h2><ul class="vz-recent" id="vz-recent">${st.recent.length ? st.recent.slice(0, 12).map(recentRow) : html`<li class="muted">No visits yet. They appear here as people browse the site.</li>`}</ul></section>
<script>(function(){var tip=document.getElementById('vz-tip'),wrap=document.querySelector('.vz-wrap');
document.querySelectorAll('.vz-bar').forEach(function(g){g.addEventListener('mouseenter',function(){tip.textContent=g.getAttribute('data-tip');tip.hidden=false;g.classList.add('on')});g.addEventListener('mouseleave',function(){tip.hidden=true;g.classList.remove('on')});
g.addEventListener('mousemove',function(e){var r=wrap.getBoundingClientRect();tip.style.left=Math.min(r.width-180,Math.max(0,e.clientX-r.left+12))+'px';tip.style.top=(e.clientY-r.top-40)+'px'});
g.addEventListener('click',function(e){var r=wrap.getBoundingClientRect();tip.textContent=g.getAttribute('data-tip');tip.hidden=false;tip.style.left=Math.min(r.width-180,Math.max(0,e.clientX-r.left-60))+'px';tip.style.top=(e.clientY-r.top-44)+'px'})});
var names=${raw(JSON.stringify(PAGE))},esc=function(t){return String(t||'').replace(/[&<>"]/g,function(c){return{'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]})};
function nice(p){var a=String(p).split('/'),k={work:'Work',services:'Service',blog:'Blog',locations:'Location',events:'Event'}[a[1]];if(a.length<3||!k||!a[2])return p;var t=a.slice(2).join(' ').split('-').join(' ');return k+' · '+t.charAt(0).toUpperCase()+t.slice(1,48)}
function ago(iso){var m=Math.round((Date.now()-Date.parse(iso))/60000);return m<1?'just now':m<60?m+' min ago':new Date(iso).toLocaleTimeString('en-GB',{hour:'2-digit',minute:'2-digit'})}
function tick(){fetch('/admin/visitors.json',{credentials:'same-origin'}).then(function(r){return r.ok?r.json():null}).then(function(d){if(!d)return;document.getElementById('vz-live-n').textContent=d.live;
if(d.recent&&d.recent.length)document.getElementById('vz-recent').innerHTML=d.recent.map(function(r){return '<li><time>'+ago(r.at)+'</time><b>'+esc(names[r.path]||nice(r.path))+'</b><span>'+esc([r.src,r.device,r.region].filter(Boolean).join(' · '))+'</span></li>'}).join('')}).catch(function(){})}
setInterval(function(){if(!document.hidden)tick()},20000);})();</script>` });
}

module.exports = { page, chart, dayLabel, fmtN };

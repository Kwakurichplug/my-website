'use strict';
// Small pieces the portal's pages share: line icons, people's initials, waiting times, the leaf that lights up.
const { html, raw } = require('../lib/html');
const T = require('../lib/team');

const P = {
  today: 'M12 3v3M12 18v3M3 12h3M18 12h3M5.6 5.6l2.1 2.1M16.3 16.3l2.1 2.1M5.6 18.4l2.1-2.1M16.3 7.7l2.1-2.1',
  leads: 'M16 19v-1.5a3.5 3.5 0 0 0-3.5-3.5h-5A3.5 3.5 0 0 0 4 17.5V19M10 10.5a3.25 3.25 0 1 0 0-6.5 3.25 3.25 0 0 0 0 6.5M20 19v-1.5a3.5 3.5 0 0 0-2.6-3.38M15.5 4.2a3.25 3.25 0 0 1 0 6.1',
  mails: 'M4 6h16v12H4zM4 7l8 6 8-6',
  phone: 'M6.5 3.5h3l1.5 4-2 1.5a11 11 0 0 0 5 5l1.5-2 4 1.5v3a2 2 0 0 1-2.2 2A16.5 16.5 0 0 1 4.5 5.7a2 2 0 0 1 2-2.2',
  money: 'M3.5 7h17v11h-17zM3.5 10.5h17M7 14.5h3', more: 'M5 7h14M5 12h14M5 17h14',
  bell: 'M6 16v-5a6 6 0 0 1 12 0v5l1.5 2h-15zM10 20.5a2.2 2.2 0 0 0 4 0',
  chat: 'M4 19.5l1.3-4A7.5 7.5 0 1 1 8.5 18.3z', back: 'M14.5 6l-6 6 6 6', go: 'M9.5 6l6 6-6 6',
  search: 'M11 17.5a6.5 6.5 0 1 0 0-13 6.5 6.5 0 0 0 0 13M20 20l-4.2-4.2',
  clip: 'M19 11.5l-7.3 7.3a4.5 4.5 0 0 1-6.4-6.4l7.7-7.7a3 3 0 0 1 4.3 4.3l-7.6 7.6a1.5 1.5 0 0 1-2.2-2.1l6.9-6.9',
  spark: 'M12 4l1.8 5.2L19 11l-5.2 1.8L12 18l-1.8-5.2L5 11l5.2-1.8z',
  eye: 'M2.5 12S6 5.5 12 5.5 21.5 12 21.5 12 18 18.5 12 18.5 2.5 12 2.5 12M12 14.7a2.7 2.7 0 1 0 0-5.4 2.7 2.7 0 0 0 0 5.4',
  book: 'M5 4.5h10.5a3 3 0 0 1 3 3v12H8a3 3 0 0 1-3-3zM5 16.5a3 3 0 0 1 3-3h10.5',
  team: 'M12 11a3.5 3.5 0 1 0 0-7 3.5 3.5 0 0 0 0 7M5 20a7 7 0 0 1 14 0', folder: 'M3.5 6h6l2 2.5h9V18.5h-17z',
  guide: 'M12 20.5a8.5 8.5 0 1 0 0-17 8.5 8.5 0 0 0 0 17M15.6 8.4l-2.1 5.1-5.1 2.1 2.1-5.1z',
  gear: 'M4 8h9M17 8h3M4 16h3M11 16h9M15 10a2 2 0 1 0 0-4 2 2 0 0 0 0 4M9 18a2 2 0 1 0 0-4 2 2 0 0 0 0 4',
  out: 'M14 4.5h5v15h-5M10.5 8.5L7 12l3.5 3.5M7 12h9', tick: 'M5 12.5l4.5 4.5L19 7.5', mic: 'M12 14.5a3 3 0 0 0 3-3v-5a3 3 0 1 0-6 0v5a3 3 0 0 0 3 3M5.5 11.5a6.5 6.5 0 0 0 13 0M12 18v3',
  ring: 'M8 3.5h8a1.5 1.5 0 0 1 1.5 1.5v14a1.5 1.5 0 0 1-1.5 1.5H8A1.5 1.5 0 0 1 6.5 19V5A1.5 1.5 0 0 1 8 3.5M10.5 17.8h3M3.2 9v6M20.8 9v6', bank: 'M4 9.5L12 5l8 4.5zM5.5 10v7M10 10v7M14 10v7M18.5 10v7M4 19.5h16',
  job: 'M4 8h16v11H4zM9 8V5.5h6V8M4 13h6M14 13h6M10 11.5h4v3h-4z', camera: 'M4 8h3.5L9 5.5h6L16.5 8H20v11H4zM12 16.5a3.2 3.2 0 1 0 0-6.4 3.2 3.2 0 0 0 0 6.4', lock: 'M6.5 11h11v8.5h-11zM8.5 11V8a3.5 3.5 0 0 1 7 0v3',
  plane: 'M20.5 4L3.5 11.2l6.3 2.6 2.6 6.4zM20.5 4L9.8 13.8',
  grid: 'M4.5 4.5h5.5v5.5H4.5zM14 4.5h5.5v5.5H14zM4.5 14h5.5v5.5H4.5zM14 14h5.5v5.5H14z', sign: 'M4 16.5c3-7 6-10.5 7.5-9.5S9 15 8 17c2.5-3 4-4.5 5-4s0 3 1.2 3.2S17 14.5 19 14.5M4 20.5h16',
  pen: 'M4 20l1-4.5L16.5 4a1.7 1.7 0 0 1 2.5 0l1 1a1.7 1.7 0 0 1 0 2.5L8.5 19zM14.5 6l3.5 3.5', warn: 'M12 4.5L3 19.5h18zM12 10v4.5M12 17v.1', hand: 'M4 12h12M11.5 7.5L16 12l-4.5 4.5M20 5v14', down: 'M12 4v11M7.5 11L12 15.5 16.5 11M5 19.5h14'
};
const ic = n => raw(`<svg class="pi" viewBox="0 0 24 24" width="21" height="21" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="${P[n] || P.today}"/></svg>`);

const label = s => String(s || '').replace(/_/g, ' ').toLowerCase().replace(/^./, c => c.toUpperCase());
const first = n => String(n || '').trim().split(/\s+/)[0];
const initials = n => { const w = String(n || '').replace(/["'()<>\[\]]/g, '').split(/[\s@._-]+/).filter(Boolean); return ((w[0] || '?')[0] + (w[1] ? w[1][0] : '')).toUpperCase(); };
const av = (n, big) => html`<span class="p-av ${big ? 'big' : ''}" aria-hidden="true">${initials(n)}</span>`;
const mins = iso => Math.max(0, Math.round((Date.now() - Date.parse(iso)) / 60e3)) || 0;
// "35 min", "2 h", "2 h 5 min", "3 days"
const span = (m, long) => m < 1 ? 'just now' : m < 60 ? `${m} min` : m < 2880 ? `${Math.floor(m / 60)} h${long && m < 1440 && m % 60 ? ` ${m % 60} min` : ''}` : `${Math.round(m / 1440)} days`;
const many = (n, one, more) => n === 1 ? `1 ${one}` : `${n} ${more || one + 's'}`;
const st = s => html`<span class="p-st ${s}">${label(s)}</span>`;
const waiting = l => !!l && !l.spam && l.status === 'NEW' && !l.first_reply_at;
const from = l => l.promo || T.TYPE_LABEL[l.type] || label(l.type);
const digits = s => String(s || '').replace(/[^0-9]/g, '');
const badge = n => n > 99 ? '99+' : String(n || 0);
const none = (i, h, p, b = '') => html`<div class="p-none"><span class="p-ic">${ic(i)}</span><h2>${h}</h2><p>${p}</p>${b}</div>`;
// An alert's title without the picture in front of it: the icon beside it says the same.
const plain = s => String(s || '').replace(/^[\p{Extended_Pictographic}\u{FE0F}\u{200D}\u{1F3FB}-\u{1F3FF}]+\s*/u, '');

// The company's leaf, cut into its own 24 facets. One stays dark for each person who still waits.
const FACETS = ['46.35% 53.55%,51.56% 10.2%,57.01% 22.33%', '46.35% 53.55%,57.01% 22.33%,64.76% 17.41%', '46.35% 53.55%,64.76% 17.41%,61.43% 34.06%', '46.35% 53.55%,61.43% 34.06%,79.32% 24.08%', '46.35% 53.55%,79.32% 24.08%,74.86% 39.51%', '46.35% 53.55%,74.86% 39.51%,89.23% 41.83%', '46.35% 53.55%,89.23% 41.83%,77.99% 51.88%', '46.35% 53.55%,77.99% 51.88%,82.17% 56.92%', '46.35% 53.55%,82.17% 56.92%,65.92% 63.54%', '46.35% 53.55%,65.92% 63.54%,68.2% 72.9%', '46.35% 53.55%,68.2% 72.9%,52.59% 66.3%', '46.35% 53.55%,52.59% 66.3%,51.35% 77.63%', '46.35% 53.55%,46.43% 77.5%,46.09% 66.21%', '46.35% 53.55%,46.09% 66.21%,30.65% 72.15%', '46.35% 53.55%,30.65% 72.15%,33.49% 63.18%', '46.35% 53.55%,33.49% 63.18%,19.18% 56.64%', '46.35% 53.55%,19.18% 56.64%,23.28% 51.89%', '46.35% 53.55%,23.28% 51.89%,14.1% 42.56%', '46.35% 53.55%,14.1% 42.56%,27.02% 40.09%', '46.35% 53.55%,27.02% 40.09%,24.12% 25.55%', '46.35% 53.55%,24.12% 25.55%,40.0% 34.44%', '46.35% 53.55%,40.0% 34.44%,38.1% 18.3%', '46.35% 53.55%,38.1% 18.3%,45.2% 22.67%', '46.35% 53.55%,45.2% 22.67%,51.56% 10.2%'];
const leaf = n => html`<div class="p-leaf" aria-hidden="true"><img src="/img/portal/leaf-dark.webp" alt="" width="212" height="212">${FACETS.map((f, i) => i >= Math.min(24, n) ? html`<i style="clip-path:polygon(${f});--i:${String(i)}"></i>` : '')}</div>`;

// the way back, at the top of a page; the second link is optional
const back = (href, text, side) => html`<p class="p-back no-print"><a href="${href}">${ic('back')}${text}</a>${side || ''}</p>`;
module.exports = { back, ic, label, first, initials, av, mins, span, many, st, waiting, from, digits, badge, none, plain, leaf };

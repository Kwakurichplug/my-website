'use strict';
const { designById } = require('./designs');
// The season promo for stores (page: /new-year). EVERY price, date, percentage and length lives here.
// Change a line here and the page, the form, the email to the team and the offer bar all follow.
//
//   live:    false = the page answers "not found" on the live site. Set true only when the owner says go.
//   bar:     false = no offer bar on the other pages. Set true only when the owner says go.
//   blog:    false = the article for shop owners is not on the blog. It has its own switch, and follows the same prices.
//   percent: the season discount, taken off the normal prices below.
//   name:    what the team sees on each request in Maple Journey Mails, Leads and the alert email. A later promo sets its own.
//   openDays: days until the website is live, counted from the day we have the photos, the prices and the first payment.
//   lastDay: last day of the season price, midnight in Ghana (GMT). The next day the page shows normal prices by itself.

const PROMO = {
  id: 'new-year-2027',
  name: 'New Year store promo',
  path: '/new-year',
  live: true,
  bar: true,
  blog: true,
  percent: 30,
  lastDay: '2027-01-15',
  buildStarts: '2027-01-04',
  depositPercent: 60,      // to book, in every package. The rest is paid just before the site opens,
  webAppPercent: 20,       // except in Full House, where this much waits until the web app is ready
  openDays: 3,
  picturesDays: 7,
  webAppDays: 30,          // Full House: sign-ins, order tracking and online payment
  ownPictures: 15,         // in every package: pictures the client makes, on top of the ones we make for them
  smallChanges: 12,        // small changes included in the year
  postsPerMonth: 12,
  packages: [
    { id: 'open-door', name: 'Open Door', normal: { ghs: 4000, cad: 799 }, renew: { ghs: 900, cad: 149 }, products: 20, pictures: 0, marketingMonths: 0 },
    { id: 'warm-welcome', name: 'Warm Welcome', normal: { ghs: 7500, cad: 1799 }, renew: { ghs: 900, cad: 149 }, products: 20, pictures: 40, picturedProducts: 10, marketingMonths: 1, pick: true },
    { id: 'full-house', name: 'Full House', normal: { ghs: 15000, cad: 3999 }, renew: { ghs: 1800, cad: 299 }, products: 50, pictures: 80, picturedProducts: 20, marketingMonths: 3, videosPerMonth: 4 }
  ]
};

const CUR = { ghs: 'GH₵', cad: 'CA$' };
const money = (cur, n) => CUR[cur] + Number(n).toLocaleString('en-US');
// Ghana keeps GMT all year, so the season ends at the end of lastDay in UTC.
const endsAt = () => Date.parse(PROMO.lastDay + 'T23:59:59.999Z');
const inSeason = (now = Date.now()) => now <= endsAt();
const seasonPrice = n => Math.floor(n * (100 - PROMO.percent) / 100);
const priceOf = (pkg, cur, now = Date.now()) => inSeason(now) ? seasonPrice(pkg.normal[cur]) : pkg.normal[cur];
const day = (iso, o = { weekday: 'long', month: 'long', day: 'numeric' }) => new Date(iso + 'T12:00:00Z').toLocaleDateString('en-US', { ...o, timeZone: 'UTC' });
const dayAfter = iso => new Date(Date.parse(iso + 'T12:00:00Z') + 864e5).toISOString().slice(0, 10);
const byId = id => PROMO.packages.find(p => p.id === id) || null;
const PARTNER = 'partner';
const design = id => designById(String(id || '')) || null;

// Turns the short promo form into a normal website lead, so it lands in Leads with the rest.
// Prices in the note come from here, never from the visitor's browser.
function toLead(b, now = Date.now()) {
  const s = (v, n) => String(v == null ? '' : v).trim().slice(0, n);
  if (s(b.promo, 40) !== PROMO.id) return b;
  if (s(b.promo_form, 20) === PARTNER) {
    const idea = s(b.idea, 2000);
    return { ...b, type: 'CONTACT', company: s(b.shop, 160), description: idea ? `${PROMO.name}: wants to work together.\n${idea}` : '' };
  }
  const p = byId(s(b.package, 40)), cur = s(b.country, 40) === 'Ghana' ? 'ghs' : 'cad';
  const choice = p ? `${p.name}, ${money(cur, priceOf(p, cur, now))} for one full year${inSeason(now) ? ` (${PROMO.percent}% off, season price until ${day(PROMO.lastDay)})` : ''}` : 'Not sure yet, wants help choosing a package';
  const needs = p && p.id === 'full-house' ? ['Web app / custom software', 'Social media'] : p && p.marketingMonths ? ['Website', 'Social media'] : ['Website'];
  const note = s(b.note, 1500), d = design(s(b.design, 40));
  return { ...b, type: 'PROJECT', company: s(b.shop, 160), needs, description: `${PROMO.name} request.\nPackage: ${choice}.\nDesign: ${d ? `${d.name} (${d.kind.toLowerCase()})` : 'not picked yet'}.${note ? `\nWhat they do: ${note}` : ''}` };
}

// The offer bar for the other pages. Empty until live and bar are both true.
const barOffers = () => PROMO.live && PROMO.bar ? [{ id: PROMO.id, text: `${PROMO.percent}% off store websites until ${day(PROMO.lastDay, { month: 'long', day: 'numeric' })}`, cta: 'See the packages', href: PROMO.path, ends: PROMO.lastDay }] : [];

// The same line on the page, in the article and in the agreement.
const ownLine = () => `Make ${PROMO.ownPictures} pictures of your own, from your phone photos.`;

module.exports = { ownLine, PROMO, PARTNER, design, CUR, money, inSeason, seasonPrice, priceOf, endsAt, day, dayAfter, byId, toLead, barOffers };

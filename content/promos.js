'use strict';
// Offers and events, managed by the team. NOTHING here is shown until an entry is added,
// and each entry only shows between its dates. Only publish real, approved offers:
// no invented prices, discounts or dates.
//
// Offer example (shows as a bar at the top of every page and on /start-a-project):
//   { id: 'website-dec', text: 'New websites: 20% off projects booked before 31 January.',
//     cta: 'Claim the offer', href: '/start-a-project?service=web-development&offer=website-dec',
//     starts: '2026-12-01', ends: '2027-01-31' }
//
// Event example (listed on /events with a sign-up form; sign-ups appear in /admin as EVENT leads):
//   { slug: 'get-your-business-online', title: 'Get your business online: free workshop',
//     start: '2027-01-20T18:00:00Z', timeLabel: 'Tue 20 Jan, 6pm GMT · 1 hour',
//     where: 'Online (link sent after sign-up)', summary: 'One sentence about the event.',
//     agenda: ['What a business website needs', 'Taking payments online', 'Live Q&A'] }

// The store promo (content/newyear.js) adds its own bar here, only while it is live and in season.
const offers = [...require('./newyear').barOffers()];
const events = [];

const today = () => new Date().toISOString().slice(0, 10);
const activeOffer = () => offers.find(o => (!o.starts || o.starts <= today()) && (!o.ends || o.ends >= today())) || null;
const upcomingEvents = () => events.filter(e => Date.parse(e.start) > Date.now() - 3 * 3600e3).sort((a, b) => a.start.localeCompare(b.start));

module.exports = { offers, events, activeOffer, upcomingEvents };

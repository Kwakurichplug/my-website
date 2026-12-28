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

// Every promo we run, so a request shows which one brought the customer, whatever form or call it came through.
// A NEW PROMO NEEDS ONLY A LINE HERE. Then share any page of the site with ?promo=<id> at the end, for example
// maplejourney.tech/start-a-project?promo=easter-2027, or give the promo its own page and put that in path.
// Every request goes to all the directors with the promo's name on it: the alert, the email, Mails and Leads.
//   { id: 'easter-2027', name: 'Easter store promo', path: '/easter', ends: '2027-04-05' }
//   id: small letters, numbers and dashes · name: what the team reads · path and ends: only if it has them
const NY = require('./newyear').PROMO;
const ST = require('./starts'); // the 2027 promotion for 100 young people: its own forms don't make website leads (lib/starts.js)
const promos = [{ id: NY.id, name: NY.name, path: NY.path, ends: NY.lastDay }, ...(ST.live() ? [{ id: ST.ID, name: ST.NAME + ' page', path: ST.listed() ? ST.PATH : '', ends: `${ST.YEAR}-12-31` }] : [])];
const KEEP = 60; // days after the end in which an old link still shows the promo's name
const promoOf = id => { const p = promos.find(x => x.id === String(id || '').trim().toLowerCase()); return p && (!p.ends || Date.now() < Date.parse(p.ends) + KEEP * 864e5) ? p : null; };
// For the browser: which pages belong to which promo.
const promoPaths = () => Object.fromEntries(promos.filter(p => p.path && promoOf(p.id)).map(p => [p.path, p.id]));

const today = () => new Date().toISOString().slice(0, 10);
const activeOffer = () => offers.find(o => (!o.starts || o.starts <= today()) && (!o.ends || o.ends >= today())) || null;
const upcomingEvents = () => events.filter(e => Date.parse(e.start) > Date.now() - 3 * 3600e3).sort((a, b) => a.start.localeCompare(b.start));

module.exports = { promos, promoOf, promoPaths, offers, events, activeOffer, upcomingEvents };

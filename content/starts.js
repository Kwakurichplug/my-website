'use strict';
// The 2027 promotion that helps 100 talented young people start up (/100).
// An empty fact is never guessed: the page simply says that it's still to come.
//   STARTS_LIVE=1        the page answers on the live site, for people who have the link
//   STARTS_LISTED=1      and it's on the site map, open to search and named on the privacy page
//   stage                'soon' = "tell me when it opens" · 'open' = the apply form · 'closed'
// The form can't open while a fact below is empty.
const env = k => String(process.env[k] || '').trim();
const PATH = '/100', ID = 'starts-2027', NAME = '100 Starts', YEAR = 2027, PLACES = 100;

const COUNTRY = 'Ghana', AGES = '18 to 25';
const FREE = 'one year'; // the website is free for the first year; what it costs after that is a fact below
// What each of the 100 gets, all in one. No discount, number of hours or value is promised.
const PACK = [
  ['Money to start.', 'Our own money goes into your business.'],
  ['A website, free for the first year.', 'We build it with you. What it costs after that goes up here before anyone applies.'],
  ['Training and advice.', 'We show you how. You ask, we answer.'],
  ['Help to get your store.', 'We stay with you till you have one.'],
  ['Lower prices on extras.', 'Pictures, marketing, an app, for less than our normal price.']
];
// What Maple Journey takes: a share of the profit. The page says so openly beside what we put in; how much is only in the written terms.
const TAKE = 'A share of the profit';
const facts = () => ({
  after: env('STARTS_AFTER'),   // what the website costs after the free year, in full, or "nothing more"
  cost: env('STARTS_COST'),     // anything else they pay, or "nothing else"
  opens: env('STARTS_OPENS'),   // for example "February 1, 2027"
  closes: env('STARTS_CLOSES'),
  answers: env('STARTS_ANSWERS')
});
const slang = () => env('STARTS_SLANG') === '1'; // one line of slang, off until it has been checked by someone who speaks it
const missing = () => Object.entries(facts()).filter(([, v]) => !v).map(([k]) => k);
const live = () => env('STARTS_LIVE') === '1';
const listed = () => live() && env('STARTS_LISTED') === '1'; // until then only people with the link find it: no page of ours names it, and search engines are asked to leave it out
const stage = () => { const s = env('STARTS_STAGE'); return s === 'closed' ? 'closed' : s === 'open' && !missing().length ? 'open' : 'soon'; };

// What people already do: a street of kiosks we drew ourselves. [key, words, picture, name in the form]
const TALENTS = [
  ['sew', 'You sew.', 'cloth', 'Sewing and fashion'], ['cook', 'You cook.', 'food', 'Food'], ['hair', 'You cut hair.', 'barber', 'Hair and beauty'],
  ['music', 'You make beats.', 'music', 'Music'], ['phones', 'You fix phones.', 'phone', 'Phones and apps'], ['bake', 'You bake.', 'bread', 'Baking'],
  ['film', 'You take photos.', 'photo', 'Photo and film'], ['fix', 'You fix cars.', 'tyres', 'Repairs'], ['design', 'You paint signs.', 'paint', 'Design'], ['grow', 'You grow things.', 'plants', 'Farming and plants']
];

// Built with us, or being built right now. A client's name goes up only after that client says yes in writing.
// SurePay isn't out yet: it says "Coming soon" and has no link.
const BUILT = [
  { id: 'journey', name: 'Journey Visa Hub', line: 'Visa app', soon: 'Coming soon', img: 'journey.svg', w: 444 },
  { id: 'delivery', name: 'Delivery app', line: 'Orders and drivers', img: 'parcel.svg', w: 203, words: 'Delivery app' },
  { id: 'surepay', name: 'SurePay', line: 'Payments', soon: 'Coming soon', img: 'surepay.svg', w: 718 }
];
const built = () => BUILT;

// Websites to look through and learn from: what we've built and designed, and what to notice in each. A real one opens its own site.
// The others are sample businesses from the store designs (content/designs.js).
const LOOKS = [
  { id: 'camera', name: 'Golden Hour Studio', kind: 'Photos', see: 'Two words, one picture. The work does the talking.' },
  { id: 'cloth', name: 'Adwoa Cloth House', kind: 'Cloth', see: 'Every cloth up close. The price is right beside it.' },
  { id: 'pole', name: 'Fade Room', kind: 'Barber', see: 'Pick a cut, a day and a time. Nobody has to call.' },
  { id: 'cake', name: 'Sugar Lane Cakes', kind: 'Cakes', see: 'You type the words for the cake and see them straight away.' },
  { id: 'bowl', name: 'Auntie Esi’s Kitchen', kind: 'Food', see: 'It’s all about today: what’s cooked, and what it costs.' },
  { id: 'journey', name: 'Journey Visa Hub', kind: 'App', url: 'https://www.journeyvisahub.com', see: 'It says what it does in one line. Then one red button.' }
];
const looks = () => { const have = new Set(require('../views/designs').ready().map(d => d.id)); return LOOKS.filter(l => l.url || have.has(l.id)); };

const POSTS = 3; // how many links to their own posts they can add
const SO_FAR = [['idea', 'Just the idea'], ['made', 'I’ve made some'], ['sold', 'I’m already selling']];

module.exports = { PATH, ID, NAME, YEAR, PLACES, facts, missing, live, listed, stage, COUNTRY, AGES, FREE, TAKE, slang, PACK, TALENTS, BUILT, built, LOOKS, looks, POSTS, SO_FAR };

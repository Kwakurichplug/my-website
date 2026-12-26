'use strict';
// The hiring page for delivery drivers (/drive). Everything about the job itself comes from the hiring company, through settings,
// so no company's name or terms are in the code: DRIVE_COMPANY (its legal name), DRIVE_PAY, DRIVE_SHIFTS, DRIVE_KEEP_MONTHS (how long
// it keeps an application), DRIVE_SEND_TO (its own address for applications), DRIVE_CONTACT (its email address for questions). While one is empty, the page doesn't exist.
// DRIVE_LIVE=1 opens it.
const env = k => String(process.env[k] || '').trim();
const facts = () => ({ company: env('DRIVE_COMPANY'), pay: env('DRIVE_PAY'), shifts: env('DRIVE_SHIFTS'), keep: Math.round(Number(env('DRIVE_KEEP_MONTHS'))) || 0, contact: /^[^\s@<>"]+@[^\s@<>"]+\.[a-z]{2,}$/i.test(env('DRIVE_CONTACT')) ? env('DRIVE_CONTACT') : '', sendTo: /^https:\/\//.test(env('DRIVE_SEND_TO')) || process.env.NODE_ENV !== 'production' ? env('DRIVE_SEND_TO').replace(/\/+$/, '') : '' });
const missing = () => Object.entries(facts()).filter(([, v]) => !v).map(([k]) => k);
const live = () => env('DRIVE_LIVE') === '1' && !missing().length;

const PATH = '/drive', GUIDE = '/docs/after-you-apply.pdf';
const AREAS = ['Toronto', 'North York', 'Scarborough', 'Etobicoke', 'Mississauga', 'Brampton', 'Vaughan', 'Markham', 'Durham', 'Somewhere else'];
const EXP = [['two', 'Over 2 years'], ['one', '1 to 2 years'], ['under', 'Under a year'], ['none', 'I’m new to it']];
const SERVICES = ['Uber Eats', 'DoorDash', 'SkipTheDishes', 'Instacart', 'A store or restaurant', 'Parcels', 'Something else'];
const DAYS = [['Mon', 'Monday'], ['Tue', 'Tuesday'], ['Wed', 'Wednesday'], ['Thu', 'Thursday'], ['Fri', 'Friday'], ['Sat', 'Saturday'], ['Sun', 'Sunday']];
const PARTS = ['Day', 'Evening', 'Night'];
// Plain yes or no, and only what the job itself needs. Never a licence number, a birth date, a photo or anything about health.
const ASK = [
  ['lic', 'Do you have a driver’s licence that lets you drive alone? In Ontario, that’s a G2 or a G.', ['Yes', 'No']],
  ['car', 'Do you have a car you can use for deliveries?', ['Yes', 'Not yet']],
  ['adult', 'Are you 18 or older?', ['Yes', 'No']],
  ['work', 'Are you legally entitled to work in Canada?', ['Yes', 'No']],
  ['idok', 'You ask for ID at every door, and sometimes you have to say no. Are you okay with that?', ['Yes', 'No']]
];
module.exports = { facts, missing, live, PATH, GUIDE, AREAS, EXP, SERVICES, DAYS, PARTS, ASK };

'use strict';
// The one list of steps in a store booking: what the client gets, what starts it, and what a director does.
// lib/journey.js runs it, the Bookings pages show it, and any other page that explains the work should read it from here.
//
//   kind   'self' goes by itself · 'tap' goes after one of us taps `tap` · 'sign' goes after a director signs
//   who    who usually does it: 'any' director, or 'builder' (whoever builds the site)
//   opt    true = extra, never holds up the next step
const STEPS = [
  { key: 'request', kind: 'self', name: 'We’ve got your request', starts: 'A shop sends the store form', does: '', then: 'You see it in Mails' },
  { key: 'quote', kind: 'tap', tap: 'This is a real shop', name: 'Their quote', starts: 'You check the request and say it’s a real shop', does: 'Read what they wrote. Real shop, real name, a number that works? Pick the package and tap.', who: 'any', then: 'The shop reads the price and says yes on its phone' },
  { key: 'agreement', kind: 'self', name: 'The agreement, ready to sign', starts: 'The shop says yes and checks its details', does: '', then: 'The shop signs on its phone' },
  { key: 'signed', kind: 'sign', tap: 'Sign the agreement', name: 'Signed by both, with the first invoice', starts: 'You read the agreement and sign it', does: 'Check the shop’s name, the owner’s name and the price. Then sign with your own signature.', who: 'any', then: 'The shop pays the first part' },
  { key: 'receipt1', kind: 'tap', tap: 'The money is in', name: 'The first receipt', starts: 'You see the money in the account', does: 'Open the bank or mobile money account yourself. Tap only when the money is really there.', who: 'any', then: 'The welcome letter waits for a signature' },
  { key: 'welcome', kind: 'sign', tap: 'Sign the welcome letter', name: 'The welcome letter and the checklist', starts: 'You read the welcome letter and sign it', does: 'Check the name, then sign.', who: 'any', then: 'The shop sends six things' },
  { key: 'pictures15', kind: 'self', opt: true, name: 'Make 15 pictures of your own', starts: 'The welcome letter has gone, and there are 15 credits', does: '', then: 'The shop joins SnapStudio and sends the email it used' },
  { key: 'building', kind: 'tap', tap: 'We have all six things', name: 'We have everything, and the opening day', starts: 'You tick the last of the six things', does: 'Tick each thing as it comes in. The three days start with the sixth.', who: 'any', then: 'Whoever builds it starts today' },
  { key: 'look', kind: 'tap', tap: 'Ready for the shop to see', name: 'Come and see your website', starts: 'The private link is ready', does: 'Open the link on a phone first. Prices, pictures and phone number right? Then send it.', who: 'builder', then: 'The shop looks, and asks for changes or says it’s happy' },
  { key: 'pay2', kind: 'self', name: 'The next invoice, before opening', starts: 'The shop says it’s happy', does: '', then: 'The shop pays' },
  { key: 'receipt2', kind: 'tap', tap: 'The money is in', name: 'The next receipt', starts: 'You see the money in the account', does: 'Look in the account first, then tap.', who: 'any', then: 'You open the shop' },
  { key: 'live', kind: 'tap', tap: 'It’s live', name: 'Your shop is open', starts: 'You open the live site and it works', does: 'Open the real address on a phone, order something, then tap. Their year starts today.', who: 'builder', then: 'Their year starts' },
  { key: 'pics', kind: 'tap', opt: true, tap: 'Pictures added', name: 'The pictures we made', starts: 'Our pictures are on the site', does: 'Add them to the site first, then tap.', who: 'builder', then: 'Marketing starts' },
  { key: 'webapp', kind: 'tap', opt: true, only: 'full-house', tap: 'The web app is ready', name: 'The web app, with the last invoice', starts: 'The Full House web app works', does: 'Try signing in, paying and following an order. Then tap.', who: 'builder', then: 'The shop pays the last 20%' },
  { key: 'receipt3', kind: 'tap', opt: true, only: 'full-house', tap: 'The money is in', name: 'The last receipt', starts: 'You see the money in the account', does: 'Look in the account first, then tap.', who: 'any', then: 'Everything is paid' },
  { key: 'year', kind: 'self', opt: true, name: 'Would you like another year?', starts: 'It’s one month before their year ends', does: '', then: 'The shop says yes or no' }
];

// The six things we need before the three days start.
const THINGS = [
  ['logo', 'Shop’s name and logo', 'Your shop’s name and logo', ''], ['where', 'Where they are and when they’re open', 'Where you are and when you’re open', ''], ['prices', 'Products and prices', 'Your products and prices', 'Up to {products} products'],
  ['photos', 'One photo of each product', 'One photo of each product', 'Your phone is good enough'], ['words', 'A few lines about the shop', 'A few lines about your shop', ''], ['orders', 'How customers get and pay for their order', 'How customers get and pay for their order', '']
];

// Where a booking can be. `us` = what one of us does next, `them` = what we wait for.
const STATES = {
  quote_sent: { name: 'Quote sent', them: 'to say yes to the quote' },
  agreement_sent: { name: 'Agreement sent', them: 'to sign the agreement' },
  client_signed: { name: 'Your turn to sign', us: 'signed' },
  pay1: { name: 'First payment', them: 'to pay the first part', us: 'receipt1', watch: true },
  letter: { name: 'Welcome letter', us: 'welcome' },
  things: { name: 'Six things', them: 'to send the six things', us: 'building', watch: true },
  building: { name: 'Building', us: 'look' },
  look: { name: 'Their first look', them: 'to look at the website' },
  changes: { name: 'Changes they asked for', us: 'look' },
  pay2: { name: 'Payment before opening', them: 'to pay the next part', us: 'receipt2', watch: true },
  opening: { name: 'Ready to open', us: 'live' },
  open: { name: 'Open', them: '' }
};
const ORDER = Object.keys(STATES);
const step = key => STEPS.find(s => s.key === key) || null;
module.exports = { STEPS, THINGS, STATES, ORDER, step };

'use strict';
// Every app that tells the portal "something needs a person", and the words the portal uses for each kind.
// The apps send only a kind, a one-way reference and open/done, never a name, message or amount, so all wording lives here
// and the details stay in the app they belong to.
//
// To connect another app: add it here, set APP_ALERT_KEY_<ID IN CAPITALS> in Railway (32 characters or more) and give the
// app the same key as MJ_ALERT_KEY, with MJ_ALERT_URL = https://maplejourney.tech/api/apps/alert.
//
// one: a single one waiting · many: several · urgent: someone is waiting right now, so reminders come sooner
const support = { one: 'A customer is waiting in support chat', many: n => `${n} customers are waiting in support chat`, urgent: true };
const booking = { one: 'A new booking came in', many: n => `${n} new bookings came in` };
const withdrawal = { one: 'A business asked for a withdrawal', many: n => `${n} withdrawals were asked for`, urgent: true };
const idCheck = { one: 'A business sent its ID papers to check', many: n => `${n} businesses sent ID papers to check` };

module.exports = {
  surepay: { name: 'SurePay', open: 'https://www.surepayghana.com/team', kinds: {
    support_waiting: support,
    email_down: { one: 'SurePay can’t send email', many: () => 'SurePay can’t send email', urgent: true },
    withdrawal_check: { one: 'A withdrawal needs checking', many: n => `${n} withdrawals need checking`, urgent: true },
    refund_check: { one: 'A refund needs checking', many: n => `${n} refunds need checking`, urgent: true },
    payout_check: { one: 'A seller payout needs a person', many: n => `${n} seller payouts need a person`, urgent: true },
    dispute: { one: 'A dispute needs a decision', many: n => `${n} disputes need a decision` },
    seller_id_check: { one: 'A seller’s ID is waiting to be checked', many: n => `${n} sellers’ IDs are waiting to be checked` },
    listing_reported: { one: 'A listing was reported', many: n => `${n} listings were reported` },
    safety_signal: { one: 'A safety warning needs a look', many: n => `${n} safety warnings need a look` },
    money_check: { one: 'The daily money check found something', many: n => `${n} money checks found something` },
    app_error: { one: 'Something on the app failed', many: n => `${n} parts of the app failed` } } },
  opustack: { name: 'OpusTack Pay', open: 'https://opustack-pay-production.up.railway.app/dashboard', kinds: { withdrawal_request: withdrawal, id_check: idCheck } },
  smartpay: { name: 'Smart Payment', open: '', kinds: { withdrawal_request: withdrawal, id_check: idCheck } },
  visahub: { name: 'Journey Visa Hub', open: 'https://team.journeyvisahub.com/today', kinds: {
    person_requested: { one: 'A client asked for a person', many: n => `${n} clients’ questions need a person`, urgent: true },
    payment_received: { one: 'A payment needs checking', many: n => `${n} payments need checking`, urgent: true },
    document_uploaded: { one: 'A client’s documents are waiting for review', many: n => `${n} clients’ documents are waiting for review` },
    letter_review: { one: 'A letter is waiting for review', many: n => `${n} letters are waiting for review` } } },
  flocker: { name: 'Flocker', open: 'https://www.ogflocker.art/portal', kinds: { new_booking: booking } },
  phaseline: { name: 'Phaseline Global', open: '', kinds: { new_booking: booking } },
  ultrablaze: { name: 'Ultra Blaze', open: 'https://ultrablaze.store', kinds: { new_order: { one: 'A new order came in', many: n => `${n} new orders came in`, urgent: true }, support_waiting: support } }
};

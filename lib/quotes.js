'use strict';
// Proposals and invoices: totals, money formatting and the status flow.
//
//   Mishel (or anyone) asks Jeffery to price a lead → Jeffery writes a proposal → Send →
//   the client opens it, taps Accept → an invoice for the deposit (or full amount) is created
//   and sent → the client pays (bank / mobile money / payment link) and taps "I've paid" →
//   Jeffery confirms "Mark as paid" → lead is Won, receipt goes out, the project starts.
//
// Paying in parts: a proposal can carry a plan, [{ pct, when }, …] adding up to 100. Each part gets its own
// invoice, with the same plan and `part` (0, 1, 2) saying which one it is. Without a plan the older single
// deposit_pct still works, so everything sent before plans existed reads the same.
const PROMO = require('../content/newyear').PROMO;

const CURRENCIES = ['GHS', 'USD', 'CAD', 'GBP', 'EUR', 'NGN', 'KES', 'ZAR'];
const round = n => Math.round((+n || 0) * 100) / 100;

function cleanItems(list) {
  return (Array.isArray(list) ? list : []).map(i => ({ desc: String(i.desc || '').trim().slice(0, 300), qty: Math.max(0, Math.min(100000, round(i.qty === '' || i.qty == null ? 1 : i.qty))), price: Math.max(0, Math.min(1e9, round(i.price))) }))
    .filter(i => i.desc || i.price).slice(0, 60);
}

// The store packages' two ways to pay, from the promo's own numbers, and a free one.
const first = PROMO.depositPercent, last = PROMO.webAppPercent;
const PLANS = {
  two: { label: `${first}% and ${100 - first}%`, hint: 'Open Door, Warm Welcome', parts: [{ pct: first, when: 'to book' }, { pct: 100 - first, when: 'just before your site opens' }] },
  three: { label: `${first}%, ${100 - first - last}% and ${last}%`, hint: 'Full House', parts: [{ pct: first, when: 'to book' }, { pct: 100 - first - last, when: 'just before your site opens' }, { pct: last, when: 'when your web app is ready' }] }
};
const ownPlan = pct => { pct = Math.round(Math.max(0, Math.min(100, +pct || 0))); return pct > 0 && pct < 100 ? [{ pct, when: 'to start' }, { pct: 100 - pct, when: 'later' }] : null; };
// From the editor's choice to a plan. null = everything in one payment.
const planFor = (choice, own) => Object.prototype.hasOwnProperty.call(PLANS, choice) ? PLANS[choice].parts.map(x => ({ ...x })) : choice === 'own' ? ownPlan(own) : null;
const defaultPlan = settings => { const d = settings && settings.deposit_pct; return d == null || +d === first ? planFor('two') : ownPlan(d); };
// Which choice the editor shows for a saved plan.
const choiceOf = plan => !plan ? 'one' : Object.keys(PLANS).find(k => PLANS[k].parts.map(x => x.pct).join() === plan.map(x => x.pct).join() && PLANS[k].parts[0].when === plan[0].when) || 'own';
const goodPlan = p => Array.isArray(p) && p.length > 1 && p.length < 7 && p.every(x => x && x.pct > 0) && p.reduce((s, x) => s + x.pct, 0) === 100 ? p : null;
// What to store. deposit_pct is kept in step, so an older version of the site still reads the right first payment.
const withPlan = (plan, part = 0) => ({ plan: plan || null, part, deposit_pct: plan ? plan[part].pct : 0 });
// Amounts for each part. The last one takes the rounding, so the parts always add up to the total.
function split(total, plan) {
  let left = round(total);
  return plan.map((x, i) => { const amount = i === plan.length - 1 ? left : round(total * x.pct / 100); left = round(left - amount); return { n: i + 1, pct: x.pct, when: String(x.when || ''), amount }; });
}

function totals(q) {
  const lines = (q.items || []).map(i => ({ ...i, amount: round((+i.qty || 0) * (+i.price || 0)) }));
  const subtotal = round(lines.reduce((s, l) => s + l.amount, 0));
  const discount = Math.min(subtotal, round(q.discount));
  const taxable = subtotal - discount;
  const tax = round(taxable * (+q.tax_pct || 0) / 100);
  const total = round(taxable + tax);
  const plan = goodPlan(q.plan), parts = plan ? split(total, plan) : null;
  const part = parts ? parts[q.kind === 'invoice' ? Math.min(parts.length - 1, Math.max(0, +q.part || 0)) : 0] : null;
  const depositPct = part ? part.pct : Math.max(0, Math.min(100, +q.deposit_pct || 0));
  const deposit = part ? part.amount : depositPct ? round(total * depositPct / 100) : 0;
  return { lines, subtotal, discount, tax, total, depositPct, deposit, parts, part };
}

function money(n, cur = 'GHS') {
  try { return new Intl.NumberFormat('en-GB', { style: 'currency', currency: cur, currencyDisplay: cur === 'GHS' ? 'code' : 'symbol', minimumFractionDigits: 2 }).format(+n || 0).replace(/^GHS\s?/, 'GH₵'); }
  catch { return `${cur} ${(+n || 0).toFixed(2)}`; }
}

// What the client owes on an invoice.
const amountDue = q => { const t = totals(q); return q.kind === 'invoice' && t.depositPct ? t.deposit : t.total; };

// "Payment 2 of 3 (20%), just before your site opens"
const partName = t => t.part ? `Payment ${t.part.n} of ${t.parts.length} (${t.part.pct}%)${t.part.when ? ', ' + t.part.when : ''}` : '';
const leftAfter = t => t.part ? round(t.parts.slice(t.part.n).reduce((s, x) => s + x.amount, 0)) : 0;
const nextPart = t => t.part && t.parts[t.part.n] || null;

const STATUS = {
  draft: { label: 'Draft', tone: 'muted', next: 'Finish it and tap Send' },
  sent: { label: 'Sent', tone: 'blue', next: 'Waiting for the client to open it' },
  viewed: { label: 'Opened by client', tone: 'gold', next: 'They’ve seen it. A friendly follow-up helps' },
  accepted: { label: 'Accepted', tone: 'green', next: 'Invoice sent. Waiting for payment' },
  reported: { label: 'Client says paid', tone: 'gold', next: 'Check your account, then tap Mark as paid' },
  paid: { label: 'Paid', tone: 'green', next: 'Done. The project starts' },
  void: { label: 'Cancelled', tone: 'muted', next: '' }
};

// Ready-made line items (descriptions only: prices are always typed in by the team).
const PRESETS = [
  'Website design and build', 'Online store (e-commerce) setup', 'Mobile app (iOS and Android)', 'Custom web application',
  'Branding and logo design', 'Domain and hosting (12 months)', 'Business email setup', 'SEO setup (Google Business, Search Console)',
  'Content writing', 'Product photography / images', 'Payment integration (cards / mobile money)', 'Monthly maintenance and support',
  'Social media setup and design', 'Training session for your team'
];

module.exports = { PLANS, planFor, withPlan, defaultPlan, choiceOf, partName, leftAfter, nextPart, CURRENCIES, cleanItems, totals, money, amountDue, STATUS, PRESETS, round };

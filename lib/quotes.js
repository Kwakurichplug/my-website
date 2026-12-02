'use strict';
// Proposals and invoices: totals, money formatting and the status flow.
//
//   Mishel (or anyone) asks Jeffery to price a lead → Jeffery writes a proposal → Send →
//   the client opens it, taps Accept → an invoice for the deposit (or full amount) is created
//   and sent → the client pays (bank / mobile money / payment link) and taps "I've paid" →
//   Jeffery confirms "Mark as paid" → lead is Won, receipt goes out, the project starts.

const CURRENCIES = ['GHS', 'USD', 'CAD', 'GBP', 'EUR', 'NGN', 'KES', 'ZAR'];
const round = n => Math.round((+n || 0) * 100) / 100;

function cleanItems(list) {
  return (Array.isArray(list) ? list : []).map(i => ({ desc: String(i.desc || '').trim().slice(0, 300), qty: Math.max(0, Math.min(100000, round(i.qty === '' || i.qty == null ? 1 : i.qty))), price: Math.max(0, Math.min(1e9, round(i.price))) }))
    .filter(i => i.desc || i.price).slice(0, 60);
}

function totals(q) {
  const lines = (q.items || []).map(i => ({ ...i, amount: round((+i.qty || 0) * (+i.price || 0)) }));
  const subtotal = round(lines.reduce((s, l) => s + l.amount, 0));
  const discount = Math.min(subtotal, round(q.discount));
  const taxable = subtotal - discount;
  const tax = round(taxable * (+q.tax_pct || 0) / 100);
  const total = round(taxable + tax);
  const depositPct = Math.max(0, Math.min(100, +q.deposit_pct || 0));
  const deposit = depositPct ? round(total * depositPct / 100) : 0;
  return { lines, subtotal, discount, tax, total, depositPct, deposit };
}

function money(n, cur = 'GHS') {
  try { return new Intl.NumberFormat('en-GB', { style: 'currency', currency: cur, currencyDisplay: cur === 'GHS' ? 'code' : 'symbol', minimumFractionDigits: 2 }).format(+n || 0).replace(/^GHS\s?/, 'GH₵'); }
  catch { return `${cur} ${(+n || 0).toFixed(2)}`; }
}

// What the client owes on an invoice.
const amountDue = q => { const t = totals(q); return q.kind === 'invoice' && t.depositPct ? t.deposit : t.total; };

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

module.exports = { CURRENCIES, cleanItems, totals, money, amountDue, STATUS, PRESETS, round };

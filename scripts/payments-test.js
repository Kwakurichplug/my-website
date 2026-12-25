// Paying in parts, end to end with made-up clients: 60/40, 60/20/20, own split, all at once, and proposals from before plans.
// Uses a local file. With TEST_DATABASE_URL set to an EMPTY PostgreSQL database it runs the same checks there. Sends no email.
process.env.SESSION_SECRET = 'test-secret';
const { spawn } = require('child_process'); const os = require('os'), path = require('path'), fs = require('fs');
const { hashPassword } = require('../lib/security'); const Q = require('../lib/quotes'), M = require('../lib/mail');
const PG = process.env.TEST_DATABASE_URL || '', PORT = PG ? 3995 : 3996, BASE = `http://127.0.0.1:${PORT}`, file = path.join(os.tmpdir(), `mj-pay-${Date.now()}.json`);
if (PG) process.env.DATABASE_URL = PG; else { process.env.DATA_FILE = file; delete process.env.DATABASE_URL; }
const env = { ...process.env, PORT: String(PORT), NODE_ENV: 'development', SMTP_HOST: '', SMTP_USER: '', DATABASE_URL: PG, ADMIN_OWNER: 'elvis@example.com', ADMIN_USERS: `Elvis Test|elvis@example.com|${hashPassword('elvis long password')}` };
let fails = 0, n = 0; const ok = (c, m) => { n++; if (!c) { fails++; console.log('FAIL ' + m); } };

// ---------- the sums ----------
const items = p => [{ desc: 'Package', qty: 1, price: p }], T = (p, plan, part = 0, kind = 'invoice') => Q.totals({ kind, items: items(p), plan, part });
const sums = (p, plan) => T(p, plan).parts.map(x => x.amount).join('/');
const two = Q.planFor('two'), three = Q.planFor('three');
ok(sums(2800, two) === '1680/1120' && sums(5250, two) === '3150/2100', 'Open Door and Warm Welcome, 60 and 40'); ok(sums(10500, three) === '6300/2100/2100' && sums(2799, three) === '1679.4/559.8/559.8', 'Full House, 60, 20 and 20');
for (const p of [0.01, 1, 99.99, 1333.33, 4999.95, 123456.78]) for (const plan of [two, three, Q.planFor('own', 33)]) { const t = T(p, plan); ok(Q.round(t.parts.reduce((s, x) => s + x.amount, 0)) === t.total && t.parts.every(x => x.amount >= 0), `parts add up to ${p}`); }
ok(Q.planFor('own', 0) === null && Q.planFor('own', 100) === null && Q.planFor('own', 'x') === null && Q.planFor('__proto__') === null && Q.planFor('one') === null, 'all at once, and odd values'); ok(Q.planFor('own', 30).map(x => x.pct).join() === '30,70', 'own split');
ok(Q.defaultPlan({}).map(x => x.pct).join() === '60,40' && Q.defaultPlan({ deposit_pct: 50 }).map(x => x.pct).join() === '50,50' && Q.defaultPlan({ deposit_pct: 0 }) === null, 'a new proposal starts at 60 and 40, or what the owner typed');
ok(Q.totals({ kind: 'invoice', items: items(1000), deposit_pct: 50 }).deposit === 500 && Q.amountDue({ kind: 'invoice', items: items(1000), deposit_pct: 0 }) === 1000 && Q.amountDue({ kind: 'invoice', items: items(1000), plan: [{ pct: 60 }], deposit_pct: 50 }) === 500, 'invoices from before plans read the same, and a broken plan is ignored');
// ---------- the emails ----------
const lead = { name: 'Abena Owusu', email: 'abena@example.com' }, mk = (o) => ({ number: 'INV-1', title: 'Full House', items: items(10500), currency: 'GHS', plan: three, ...o });
let e = M.quoteEmail({ q: mk({ kind: 'proposal' }), lead, link: 'x' }); ok(/60% to book: GH₵6,300\.00\n20% just before your site opens: GH₵2,100\.00\n20% when your web app is ready: GH₵2,100\.00/.test(e.text), 'the proposal email names all three payments');
e = M.quoteEmail({ q: mk({ kind: 'invoice', part: 1 }), lead, link: 'x' }); ok(/Payment 2 of 3 \(20%\), just before your site opens: GH₵2,100\.00/.test(e.text) && /payment 2 of 3/.test(e.htmlBody) && !/deposit/i.test(e.text + e.htmlBody), 'the second invoice says which one it is');
e = M.receiptEmail({ q: mk({ kind: 'invoice', part: 0 }), lead, link: 'x' }); ok(/project is now under way/.test(e.text), 'first receipt: the project starts'); e = M.receiptEmail({ q: mk({ kind: 'invoice', part: 1 }), lead, link: 'x' }); ok(/last part, GH₵2,100\.00, is due when your web app is ready/.test(e.text) && !/under way/.test(e.text), 'second receipt: what’s left'); e = M.receiptEmail({ q: mk({ kind: 'invoice', part: 2 }), lead, link: 'x' }); ok(/^Paid in full/.test(e.subject), 'last receipt: paid in full');
// ---------- the test email after a release ----------
const mailCheck = async () => { const { check } = require('../lib/mail-check'); let set = {}, sent = 0, mark = 'a', works = true; const store = { getSettings: async () => set, setSetting: async (k, v) => { set[k] = v; } }, pool = { fingerprint: to => mark + to, sendWithFallback: async () => { sent++; return { sent: works }; } }, go = () => check({ store, pool, to: 't' });
  ok(await go() === 'noted' && await go() === 'same' && await go() === 'same' && sent === 0, 'releases send no test email'); mark = 'b'; ok(await go() === 'sent' && await go() === 'same' && sent === 1, 'changed settings send one'); mark = 'c'; works = false; ok(await go() === 'failed' && set.mail_checked === 'bt', 'a failed one is tried again next time');
  const pool2 = require('../lib/smtp-pool'), f0 = pool2.fingerprint('t'); process.env.SMTP_USER = 'a@example.com'; process.env.SMTP_PASS = 'secret words'; process.env.SMTP_HOST = 'mail.example.com'; const f1 = pool2.fingerprint('t'); process.env.SMTP_PASS = 'other words'; const f2 = pool2.fingerprint('t'); ok(f0 !== f1 && f1 !== f2 && f2 === pool2.fingerprint('t') && /^[a-f0-9]{64}$/.test(f2), 'the mark changes with the settings and shows nothing'); };

(async () => {
  await mailCheck();
  const srv = spawn(process.execPath, [path.join(__dirname, '..', 'server.js')], { env, stdio: ['ignore', 'pipe', 'inherit'] }); let out = ''; await new Promise(r => srv.stdout.on('data', d => { out += d; if (/\[store\] ready/.test(out)) r(); }));
  const store = require('../lib/store').createStore(); await store.init();
  let C = ''; const form = (p, o, c = C) => fetch(BASE + p, { method: 'POST', redirect: 'manual', headers: { Cookie: c, Origin: BASE, 'Content-Type': 'application/x-www-form-urlencoded' }, body: new URLSearchParams(o) }), loc = r => decodeURIComponent(r.headers.get('location') || ''), page = async (p, c = C) => (await fetch(BASE + p, { headers: { Cookie: c }, redirect: 'manual' })).text();
  try {
    C = ((await form('/admin/login', { email: 'elvis@example.com', password: 'elvis long password' })).headers.get('set-cookie') || '').split(';')[0]; ok(C, 'signed in');
    const client = async name => (await store.createLead({ type: 'PROJECT', name, email: name.split(' ')[0].toLowerCase() + '@example.com', needs: ['Website'], consent: true, description: 'A shop' })).id;
    const quotes = lead_id => store.listQuotes({ lead_id }), inv = async l => (await quotes(l)).filter(q => q.kind === 'invoice').sort((a, b) => a.part - b.part);
    const propose = async (l, choice, price, extra = {}) => { const id = loc(await form(`/admin/leads/${l}/quotes`, {})).split('/').pop(); const fresh = await store.getQuote(id); const r = await form('/admin/quotes/' + id, { do: 'save', title: 'Test', desc: 'Package', qty: '1', price: String(price), currency: 'GHS', plan: choice, ...extra }); await store.updateQuote(id, { status: 'sent', sent_at: new Date().toISOString(), sent_by: 'elvis@example.com' }); return { id, fresh, q: await store.getQuote(id), said: loc(r) }; };
    const accept = q => form(`/q/${q.token}/accept`, { name: 'Abena Owusu', agree: '1' }, '');

    // No payment details yet: nothing reaches the client
    const a = await client('Abena Owusu'); let P = await propose(a, 'three', 10500); ok(P.fresh.plan && P.fresh.plan.map(x => x.pct).join() === '60,40', 'a new proposal starts at 60 and 40'); ok(P.q.plan.length === 3 && P.said.includes('Saved'), 'Full House is saved in three parts');
    let t = await page('/admin/quotes/' + P.id + '?edit=1'); ok(/value="three" checked/.test(t.replace(/\s+/g, ' ')) && !/undefined|\[object/.test(t), 'the editor shows the choice'); for (const s of t.match(/<script>[\s\S]*?<\/script>/g) || []) { try { new Function(s.slice(8, -9)); } catch (x) { ok(false, 'the page’s own script reads: ' + x.message); } }
    t = await page('/q/' + P.q.token, ''); ok(t.includes('60% to book') && t.includes('20% just before your site opens') && t.includes('20% when your web app is ready') && t.includes('GH₵6,300.00') && !/undefined|deposit/i.test(t), 'the client sees all three before accepting');
    let r = await accept(P.q); let I = await inv(a); ok(loc(r).startsWith('/q/' + P.q.token) && I.length === 1 && I[0].status === 'draft' && !I[0].sent_at, 'without payment details the invoice waits as a draft');
    t = await page(loc(r), ''); ok(t.includes('Thank you, Abena') && !t.includes('View your invoice'), 'and the client gets a thank you, not a blank invoice'); ok((await fetch(BASE + '/q/' + I[0].token)).status === 404, 'and can’t open the draft'); ok((await page('/admin/notifications')).includes('Their invoice is waiting'), 'and the team is told');
    ok(!/mail:not-sent\].*INV-/.test(out), 'and no invoice email was made');

    // With payment details: first invoice by itself, the others one at a time
    await form('/admin/billing', { pay_info: 'Made-up bank, 000', terms: '', currency: 'GHS', deposit_pct: '60', valid_days: '14' });
    const b = await client('Kofi Mensah'); P = await propose(b, 'three', 10500); r = await accept(P.q); I = await inv(b); ok(I.length === 1 && I[0].status === 'sent' && Q.amountDue(I[0]) === 6300, 'the first invoice asks for 60%');
    t = await page(loc(r), ''); ok(t.includes('Payment 1 of 3 (60%), to book') && t.includes('GH₵6,300.00') && t.includes('Still to pay after this') && t.includes('GH₵4,200.00') && t.includes('Made-up bank'), 'the client’s invoice says so'); await accept(P.q); ok((await inv(b)).length === 1, 'accepting twice makes one invoice');
    ok(/error=The next invoice/.test(loc(await form('/admin/quotes/' + I[0].id, { do: 'next' }))), 'no next invoice before this one is paid');
    const pay = async q => form('/admin/quotes/' + q.id, { do: 'paid', paid_amount: String(Q.amountDue(q)) }); await pay(I[0]); t = await page('/admin/quotes/' + I[0].id); ok(t.includes('Next invoice: GH₵2,100.00') && t.includes('Due just before their site opens'), 'then the next one is one tap');
    await form('/admin/quotes/' + I[0].id, { do: 'next' }); await form('/admin/quotes/' + I[0].id, { do: 'next' }); I = await inv(b); ok(I.length === 2 && I[1].part === 1 && I[1].status === 'draft' && Q.amountDue(I[1]) === 2100, 'tapping twice makes one draft for 20%');
    t = await page('/admin/quotes/' + I[1].id + '?edit=1'); ok(t.includes('Payment 2 of 3 (20%), just before your site opens') && !t.includes('name="deposit_pct"'), 'its part can’t be changed by mistake'); await form('/admin/quotes/' + I[1].id, { do: 'save', title: 'Test', desc: 'Package', qty: '1', price: '10500', currency: 'GHS', plan: 'one', deposit_pct: '70', pay_info: 'Made-up bank, 000' }); ok(Q.amountDue(await store.getQuote(I[1].id)) === 2100, 'whatever the form says');
    ok(!(await page('/admin/quotes/' + I[0].id)).includes('Next invoice:'), 'the button goes once it’s made'); await store.updateQuote(I[1].id, { status: 'sent' }); await pay(I[1]); ok((await page('/admin/leads/' + b)).includes('(2 of 3): GH₵2,100.00. Still to come: GH₵2,100.00 when your web app is ready.'), 'the record says what’s left');
    await form('/admin/quotes/' + I[1].id, { do: 'next' }); I = await inv(b); await store.updateQuote(I[2].id, { status: 'sent' }); await pay(I[2]); ok(I.length === 3 && I.reduce((s, x) => s + Q.amountDue(x), 0) === 10500 && (await page('/admin/leads/' + b)).includes('(3 of 3): GH₵2,100.00. Paid in full.'), 'three invoices, GH₵10,500 in all'); ok(/error=/.test(loc(await form('/admin/quotes/' + I[2].id, { do: 'next' }))), 'and no fourth');

    // Cancelled part, two parts, all at once, own split, older proposals
    const c = await client('Ama Boateng'); P = await propose(c, 'two', 5250); await accept(P.q); I = await inv(c); await pay(I[0]); await form('/admin/quotes/' + I[0].id, { do: 'next' }); I = await inv(c); ok(Q.amountDue(I[1]) === 2100, 'Warm Welcome: 40% left'); await form('/admin/quotes/' + I[1].id, { do: 'void' }); ok((await page('/admin/quotes/' + I[0].id)).includes('Next invoice:'), 'a cancelled one can be made again');
    const d = await client('Yaa Asante'); P = await propose(d, 'one', 900); ok(!P.q.plan && !P.q.deposit_pct, 'all at once'); await accept(P.q); I = await inv(d); ok(Q.amountDue(I[0]) === 900, 'asks for all of it'); await pay(I[0]); ok(!(await page('/admin/quotes/' + I[0].id)).includes('Next invoice:'), 'and nothing after');
    const o = await client('Esi Addo'); P = await propose(o, 'own', 1000, { plan_own: '30' }); await accept(P.q); I = await inv(o); ok(Q.amountDue(I[0]) === 300, 'own split: 30%');
    const old = await client('Old Client'), q0 = await store.createQuote({ kind: 'proposal', lead_id: old, status: 'sent', title: 'Before plans', items: items(1000), currency: 'GHS', deposit_pct: 50, created_by: 'elvis@example.com', sent_by: 'elvis@example.com' }); t = await page('/q/' + q0.token, ''); ok(t.includes('Deposit to start (50%)'), 'a proposal from before plans reads as it did'); await accept(q0); I = await inv(old); ok(Q.amountDue(I[0]) === 500 && !I[0].plan, 'and its invoice asks for the 50% it promised');
    t = await page('/admin/billing') + await page('/admin/quotes'); ok(!/undefined|\[object/.test(t), 'the money pages read well');
  } finally { srv.kill(); try { fs.unlinkSync(file); } catch {} }
  console.log(fails ? `\n${fails} of ${n} FAILED` : `Payments${PG ? ' (PostgreSQL)' : ''}: ALL ${n} PASSED`); process.exit(fails ? 1 : 0);
})();

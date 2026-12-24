// Who sees which email: the rules in lib/mail-sort.js and lib/mail-text.js, on made-up mail. Runs in a second, no network.
const { sort } = require('../lib/mail-sort'); const TX = require('../lib/mail-text');
let fails = 0; const ok = (c, m) => { if (!c) { fails++; console.log('FAIL ' + m); } };
const ctx = { ours: 'info@maplejourney.tech', readers: new Set(['reader@example.com']), teamEmails: new Set(['team@example.com']), privateFrom: ['office.example', 'one@person.example'] };
const base = { from: { name: 'Ama', email: 'ama@shop.example' }, to: ['info@maplejourney.tech'], subject: '', text: '', links: [], atts: [], refs: [], inReplyTo: '' };
const is = (want, m, c = {}) => { const text = m.text || '', r = sort({ ...base, ...m, links: m.links || TX.linksIn(text) }, { ...ctx, ...c }), got = r.audience === 'team' ? 'team' + (r.kind ? ':' + r.kind : '') : r.kind; ok(got === want, `${want} expected, got ${got}: ${m.subject || text.slice(0, 60)}`); };
const from = (email, name = '') => ({ name, email }), file = (name, type = 'application/pdf') => ({ name, type, part: '2' });

// Everyday work goes to everyone.
for (const [subject, text] of [
  ['Website for my shop', 'Hello, how much is a website for a shop in Kumasi?'], ['Re: your project with Maple Journey [MJ-1012]', 'Yes, Thursday at 3pm works for me. My number is 0244 123 456.'],
  ['Booking system', 'We want a booking system for our clinic with a login page for staff. Can you help?'], ['Bookkeeping app', 'We need bookkeeping software for our office.'],
  ['Invoice 20418', 'Please find our invoice attached. Total GHS 1,200 due on 30 January.'], ['Visa app question', 'Does your visa app cover student visas for Canada?'],
  ['Password problem on our site', 'Our customers say the reset page on our website is slow. Can your team look?'], ['Partnership', 'We run an agency in Accra and look for a tech partner. Can we call you on Monday?'],
  ['Please confirm your price', 'Please confirm your price for 1200 printed cards, and call me on 0244 556 677.'], ['Re: Login page', 'The login page looks good. Please sign off the design by 1700 today.'],
  ['Payment', 'I paid by mobile money this morning, reference 88213. Please confirm.'], ['Job application', 'I am a designer with five years of work behind me. My portfolio is at https://me.example/work']
]) is('team', { subject, text });
is('team', { subject: 'Our logo files', text: 'Here are the logo files for the website, as you asked on the phone yesterday. Use the blue one please.', atts: [file('logo.png', 'image/png')] });
is('team', { subject: 'Re: Homepage', text: 'This one', atts: [file('photo.jpg', 'image/jpeg')] }, { parent: { audience: 'team', kind: '' } });
is('team', { subject: 'Tax invoice', from: from('billing@host.example'), text: 'Your invoice for December is ready. Total 20 USD.', links: ['https://host.example/invoices'] });
is('team', { subject: 'Documents for the shop', from: from('accounts@client.example'), text: 'The folder with our prices is here.', links: ['https://drive.example/drive/folders/1a2b3c4d5e6f7g8h9i0j1k2l3m4n5o'] });
is('team:bounce', { from: from('mailer-daemon@spacemail.com'), subject: 'Undelivered Mail Returned to Sender', text: 'The address does not exist.' });
is('team', { from: from('team@example.com'), subject: 'Tomorrow', text: 'I will be in at nine.' }, { readers: new Set(['team@example.com']) });

// Codes, passwords, sign-in links: the main owner only.
for (const [email, subject, text] of [
  ['no-reply@accounts.google.com', '482913 is your Google verification code', 'Use 482913 to verify.'], ['noreply@github.com', '[GitHub] Please reset your password', 'We heard that you lost your password. https://github.com/password_reset/abc'],
  ['security@facebookmail.com', 'Your security code', 'Your code is 88121203'], ['hello@tool.example', 'Your magic link', 'Click to continue https://tool.example/auth/magic?token=1'],
  ['account-security-noreply@accountprotection.microsoft.com', 'Microsoft account security info was added', 'Security info was added. If this wasn’t you, secure your account.'], ['team@slack.example', 'Kwame invited you to join a workspace', 'Join now https://slack.example/invite/xyz'],
  ['noreply@railway.example', 'New login to your account', 'A new sign-in from Toronto.'], ['support@registrar.example', 'Confirm your email address', 'Please confirm https://registrar.example/confirm?t=99'],
  ['notifications@service.example', 'Welcome aboard', 'Open your account https://service.example/welcome/9f8e7d6c5b4a39281706f5e4d3c2b1a0'], ['no-reply@service.example', 'Votre code', 'Votre code de vérification est 773 201'], ['x@bank.example', 'Alert', 'Your one-time password is 4410']
]) is('code', { from: from(email), subject, text });
is('code', { from: from('no-reply@x.example'), subject: 'Your code', text: 'Your verification code is 551200' }, { parent: { audience: 'team', kind: '' } });
is('system', { from: from('info@maplejourney.tech'), subject: 'Your Maple Journey portal sign-in link', text: 'x' });

// Identity papers.
is('id', { subject: 'Passport', text: 'See attached', atts: [file('scan001.pdf')] }); is('id', { subject: 'Ambassador onboarding', text: 'Here they are', atts: [file('IMG_2201.jpg', 'image/jpeg')] });
is('id', { subject: 'Hello', text: 'My card number is GHA-123456789-0' }); is('id', { subject: 'Documents', text: 'Hi, please find my documents.', atts: [file('Ghana_Card_front.jpg', 'image/jpeg')] });
is('id', { subject: 'Re: Contract', text: 'As asked', atts: [file('drivers-licence.png', 'image/png')] }, { parent: { audience: 'team', kind: '' } });
is('team', { subject: 'Passport app idea', text: 'We want an app that reminds people to renew their passport.' });

// Library mail: everyone sees it, marked so that answers go out in the library's name. The owner can switch it to private.
const L = [{ from: from('reader@example.com'), subject: 'Hello', text: 'Just saying hello to you all.' }, { subject: 'Re: Your link', text: 'Thanks', inReplyTo: '<lib-0a1b2c@maplejourney.tech>' }, { subject: 'Your book', text: 'I loved your book and I read it twice.' }, { subject: 'Elvynix', text: 'Who are you?' },
  { subject: 'A thank you', text: 'Thank you for the wonderful New Year gift. We enjoyed it.' }, { subject: 'Re: A New Year gift for you', text: 'See attached.\n\nOn Thu, 24 Dec 2026 at 10:00, Maple Journey wrote:\n> the two Elvynix books', atts: [file('letter.pdf')] }];
for (const m of L) { is('team:library', m); is('library', m, { libraryPrivate: true }); }
is('id', { subject: 'Your book', text: 'I loved your book. Here is my passport.', atts: [file('passport.jpg', 'image/jpeg')] }); is('code', { from: from('no-reply@books.example'), subject: 'Your code', text: 'Your verification code for your book account is 551200' });
is('team', { from: from('reader@example.com'), subject: 'Re: your project [MJ-1001]', text: 'Yes go ahead with the shop design please.' }, { customer: true });
is('team', { from: from('reader@example.com'), subject: 'Re: Shop', text: 'Yes go ahead with the design please.' }, { parent: { audience: 'team', kind: '' } });
is('library', { subject: 'Re: hello', text: 'ok' }, { parent: { audience: 'owner', kind: 'library' } }); is('team:library', { subject: 'Re: your book', text: 'I loved your book, more please.' }, { parent: { audience: 'team', kind: 'library' }, libraryPrivate: true });

// Senders the owner keeps private, and what can't be judged.
is('rule', { from: from('desk@office.example'), subject: 'Your letter', text: 'We received your letter and will answer soon.' }); is('rule', { from: from('desk@mail.office.example'), subject: 'Hi', text: 'We received your letter and will answer soon.' });
is('rule', { from: from('one@person.example'), subject: 'Hi', text: 'Good to hear from you, thank you.' }); is('team', { from: from('two@person.example'), subject: 'Hi', text: 'Good to hear from you, thank you.' }); is('team', { from: from('desk@notoffice.example'), subject: 'Hi', text: 'Good to hear from you, thank you.' });
is('unsure', { subject: '', text: '', atts: [file('IMG_1.jpg', 'image/jpeg')] }); is('unsure', { subject: '', text: '' });

// Text.
const H = s => TX.fromHtml(s).text;
ok(H('<style>p{x}</style><p>Hi &amp; bye</p><script>bad()</script><p>3 < 4 and 5 > 2') === 'Hi & bye\n\n3 < 4 and 5 > 2', 'html to text: ' + JSON.stringify(H('<style>p{x}</style><p>Hi &amp; bye</p><script>bad()</script><p>3 < 4 and 5 > 2')));
ok(H('<a href="https://evil.example/x">www.bank.example</a>').includes('https://evil.example/x'), 'a link shows where it really goes'); ok(H('<div style="display:none">hidden 1234</div>seen') === 'seen', 'hidden words stay hidden'); ok(H('<!-- a <b> --><p>x') === 'x', 'comments');
{ const t0 = Date.now(); H('<'.repeat(300000)); H('<a '.repeat(100000)); H('<div style="display:none">'.repeat(20000)); TX.split('On '.repeat(50000)); TX.split('>\n'.repeat(20000)); sort({ ...base, subject: 'a'.repeat(300), text: 'code '.repeat(30000) + '1 '.repeat(30000) }, ctx); ok(Date.now() - t0 < 4000, 'nasty input is quick: ' + (Date.now() - t0) + ' ms'); }
let s = TX.split('Yes please.\n\nOn Thu, 24 Dec 2026 at 10:00, Esi <info@maplejourney.tech> wrote:\n> Shall we?'); ok(s.top === 'Yes please.' && s.rest.startsWith('On Thu'), 'quoted text is split off');
s = TX.split('Ok\n\nFrom: Esi\nSent: Thursday\nTo: Ama\nSubject: Shop\n\nHello'); ok(s.top === 'Ok', 'Outlook quoting'); s = TX.split('From: the team\nWe say hello'); ok(!s.rest, '"From:" alone is not a quote'); ok(TX.baseSubject('Re: RE: Fwd: Shop') === 'Shop', 'subject');
// Mail that a director passed on.
const G = `See this one\n\n---------- Forwarded message ---------\nFrom: Rev. Kojo Mensah <office@church.example>\nDate: Thu, Dec 24, 2026 at 3:04 PM\nSubject: Re: A New Year gift for you\nTo: <me@mail.example>\n\n\nThank you for the books.\n\nOn Wed, Dec 23, 2026 at 9:00 AM Me <me@mail.example> wrote:\n> We are Maple Journey`;
let f = TX.forwarded(G, 'Fwd: Re: A New Year gift for you'); ok(f && f.name === 'Rev. Kojo Mensah' && f.email === 'office@church.example' && f.note === 'See this one' && f.subject === 'Re: A New Year gift for you' && f.body.startsWith('Thank you') && TX.split(f.body).top === 'Thank you for the books.' && /3:04 PM/.test(f.date), 'Gmail forward: ' + JSON.stringify(f));
f = TX.forwarded('\n\n> Begin forwarded message:\n> \n> From: "Ama B." <ama@x.example>\n> Subject: Thanks\n> Date: December 24, 2026 at 3:04:00 PM EST\n> To: me@mail.example\n> \n> Lovely books.\n> \n> Ama'); ok(f && f.name === 'Ama B.' && f.email === 'ama@x.example' && f.body === 'Lovely books.\n\nAma', 'iPhone forward: ' + JSON.stringify(f));
f = TX.forwarded('________________________________\nFrom: Kofi <kofi@y.example>\nSent: Thursday, December 24, 2026 3:04 PM\nTo: Me <me@mail.example>\nSubject: Thanks\n\nGood read.', 'Fw: Thanks'); ok(f && f.email === 'kofi@y.example' && f.body === 'Good read.' && !f.note, 'Outlook forward: ' + JSON.stringify(f));
f = TX.forwarded(TX.fromHtml('<div dir="ltr"><br><div class="gmail_quote"><div class="gmail_attr">---------- Forwarded message ---------<br>From: <strong>Esi</strong> <span>&lt;<a href="mailto:esi@z.example">esi@z.example</a>&gt;</span><br>Date: Thu, 24 Dec 2026<br>Subject: Hi<br>To:  &lt;<a href="mailto:me@mail.example">me@mail.example</a>&gt;<br></div><br><br><p>Hello</p></div></div>').text); ok(f && f.name === 'Esi' && f.email === 'esi@z.example' && f.body === 'Hello', 'forward written as a web page: ' + JSON.stringify(f));
ok(!TX.forwarded('Yes, go ahead.\n\nOn Thu, 24 Dec 2026 at 10:00, X <x@x.example> wrote:\n> ---------- Forwarded message ---------\n> From: A <a@a.example>', 'Re: Fwd: x'), 'an answer above an old forward is not a forward'); ok(!TX.forwarded('Hello, we want a website.') && !TX.forwarded('---------- Forwarded message ---------\nFrom: nobody\n\nx'), 'no forward, no address');
is('team', { from: from('office@church.example'), subject: '', text: '', atts: [file('letter.pdf')] }, { passedOn: true }); is('id', { subject: 'Hi', text: 'My passport', atts: [file('passport.jpg', 'image/jpeg')] }, { passedOn: true }); is('code', { from: from('no-reply@accounts.google.com'), subject: 'Your code', text: 'Your verification code is 551200' }, { passedOn: true });
{ const t0 = Date.now(); TX.forwarded('---------- Forwarded message ---------\nFrom: ' + '<'.repeat(200000)); TX.forwarded('From: a\n'.repeat(50000), 'Fwd: x'); ok(Date.now() - t0 < 3000, 'nasty forwards are quick'); }
console.log(fails ? `\n${fails} FAILED` : 'Mail rules: ALL PASSED'); process.exit(fails ? 1 : 0);

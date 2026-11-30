'use strict';
// Blog posts. Bodies are trusted HTML written by the team (rendered with raw()).
// Rules: original writing, no invented statistics, every post links to 2+ services,
// facts about third parties (fees, rules, limits) are checked against their own docs.

const categories = ['Development', 'Fintech & payments', 'AI & automation', 'Marketing & SEO', 'Company news'];

const posts = [
  {
    slug: 'what-is-an-escrow-payment-app',
    title: 'What is an escrow payment app, and what does it take to build one?',
    metaTitle: 'Escrow Payment Apps: How They Work and How to Build One',
    metaDesc: 'How escrow payment apps hold money until delivery, how disputes should work, the parts you need to build, the fraud to plan for, and the licensing questions in Ghana.',
    category: 'Fintech & payments',
    date: '2026-10-06',
    author: 'Maple Journey Technologies',
    excerpt: 'Escrow looks like a simple "hold the money" button. Underneath it is a ledger, a state machine, a dispute process and a regulator. Here is how it fits together.',
    cover: '/img/blog/escrow.jpg',
    body: `
<div class="tldr"><p class="tldr-h">Short answer</p><p>An escrow app takes the buyer's payment, holds it, and only pays the seller once the buyer confirms they got what they paid for. The payment part is the easy bit. The work is in the ledger, the rules for every state a deal can be in, the dispute process, and making sure you are allowed to hold other people's money.</p></div>

<p>Anyone who has bought from a stranger on Instagram or a WhatsApp group knows the standoff. The buyer won't pay until the item arrives. The seller won't send until the money arrives. Somebody has to go first, and that person carries all the risk.</p>
<p>Escrow ends the standoff by putting a neutral party in the middle. We built and run <a href="/work/surepay">SurePay</a>, a mobile-money escrow platform for Ghana, so this guide is the one we wish we'd had before we started.</p>

<h2>How one escrow deal moves</h2>
<p>The cleanest way to think about escrow is as a deal that is always in exactly one state. Each state has one person who can move it forward, and the money is always somewhere you can point to.</p>
<div class="tbl-wrap"><table class="tbl">
<thead><tr><th>State</th><th>Who acts next</th><th>Where the money is</th></tr></thead>
<tbody>
<tr><td>Created</td><td>The other party accepts the terms</td><td>With the buyer</td></tr>
<tr><td>Awaiting payment</td><td>Buyer pays</td><td>With the buyer</td></tr>
<tr><td>Funds held</td><td>Seller ships or delivers</td><td>Held by the platform</td></tr>
<tr><td>Delivered</td><td>Buyer confirms or raises a problem</td><td>Held by the platform</td></tr>
<tr><td>Released</td><td>Nobody. Deal closed</td><td>With the seller (minus any agreed fee)</td></tr>
<tr><td>Disputed</td><td>Your team reviews</td><td>Held until a decision</td></tr>
<tr><td>Refunded</td><td>Nobody. Deal closed</td><td>Back with the buyer</td></tr>
</tbody></table></div>
<p>Write these states down before anyone writes code, along with which moves are allowed. "Released" should never go back to "Funds held". A deal in "Disputed" should never release on a timer. In our experience, most escrow bugs come from a state change nobody planned for.</p>

<h2>Disputes are the product</h2>
<p>When nothing goes wrong, escrow is invisible. People judge you on the day something goes wrong, so design that day first.</p>
<ul>
<li><strong>Say the rules before payment.</strong> How long the buyer has to inspect, what counts as evidence, and how long a decision takes. Show this on the deal page, not buried in the terms.</li>
<li><strong>Freeze the money the moment a dispute opens.</strong> Neither side can touch it until the case is closed.</li>
<li><strong>Collect evidence from both sides.</strong> Photos, delivery receipts, tracking numbers, chat screenshots. Give each side the same deadline.</li>
<li><strong>Let a person decide.</strong> Release to the seller, refund the buyer, or split it. Log who decided and why.</li>
<li><strong>Decide what happens when the buyer goes quiet.</strong> If a buyer never confirms and never complains, the seller shouldn't wait forever. A clear auto-release after a stated period, with reminders before it, is fairer than an open-ended hold.</li>
</ul>

<h2>The parts you actually build</h2>
<h3>1. Collections and payouts</h3>
<p>You need a provider that can take money in and send it out. In Ghana that usually means mobile money (MTN MoMo, Telecel Cash and AirtelTigo Money) through a licensed payment provider. Elsewhere it is cards and bank transfers. Pay-outs matter as much as pay-ins: check early that your provider lets you send money to sellers' wallets, how fast, and at what cost.</p>
<h3>2. A ledger that never forgets</h3>
<p>Every movement of money (paid in, held, released, refunded, fee taken) becomes a ledger entry that is never edited or deleted. Balances are calculated from the entries, never typed in. When your numbers and the provider's numbers disagree, and one day they will, the ledger is how you find out why in minutes instead of days.</p>
<h3>3. Webhooks you don't trust blindly</h3>
<p>Providers tell you a payment succeeded by calling your server (a webhook). Those calls can arrive late, arrive twice, or not arrive. Your system has to accept the same notification twice without paying anyone twice, and check the payment's real status with the provider before money moves on. We cover this in detail in our <a href="/blog/accept-mobile-money-on-your-website-ghana">mobile money guide</a>.</p>
<h3>4. Proving the payout goes to the right person</h3>
<p>The worst escrow failure is paying the wrong wallet. On SurePay, a seller confirms their withdrawal number by approving a GH₵1 mobile-money charge on that exact number. The cedi is credited straight back to their balance as a ledger entry. If the name the network returns doesn't match the account, the number goes to a person for review instead of being trusted.</p>
<h3>5. Knowing who your users are</h3>
<p>For anything beyond small amounts you will need identity checks. Ours start simple: a staff member checks the seller's Ghana Card before they can withdraw. Automate later, once you know what your real cases look like.</p>
<h3>6. Status and notifications</h3>
<p>Both sides should always see where the deal stands and get a message (SMS, email or chat) at every change. Most "where is my money?" support tickets are really "nobody told me what happens next" tickets.</p>
<h3>7. A back office</h3>
<p>Your team needs to search deals, read evidence, decide disputes, trigger refunds and see daily totals. It's always underestimated and it's needed from the first real transaction.</p>

<h2>The licensing question (Ghana)</h2>
<p>Holding money on behalf of other people is regulated. In Ghana, payment services fall under the Payment Systems and Services Act, 2019 (Act 987), and the Bank of Ghana licenses payment service providers under it. In 2026 the Bank also issued a notice requiring funds collected for merchants to be kept in designated, segregated settlement accounts.</p>
<p>In practice, most new escrow products start by working through a licensed provider and talking to a lawyer before launch, then decide whether to apply for their own licence. We build the software to support whichever route you take, but the licensing decision is yours and your adviser's. This section is a pointer, not legal advice.</p>

<h2>Fraud you should plan for on day one</h2>
<ul>
<li><strong>"Pay me outside the app."</strong> Scammers try to move the deal off-platform where there's no protection. Warn users inside the deal page, not just in an FAQ.</li>
<li><strong>Fake delivery claims.</strong> Ask for tracking details or a photo at the point of marking "delivered".</li>
<li><strong>Account takeover.</strong> Re-confirm (PIN, OTP or similar) before changing a payout number.</li>
<li><strong>Self-dealing.</strong> One person playing both buyer and seller to wash money or game promotions. Watch for the same phone, device or payout wallet on both sides.</li>
</ul>

<h2>Mistakes we see again and again</h2>
<ul>
<li>Releasing money on the first webhook instead of verifying it.</li>
<li>Storing a balance column that people can edit.</li>
<li>Dispute rules that only exist in someone's head.</li>
<li>No daily reconciliation, so small differences pile up into a crisis.</li>
<li>Building the buyer screens beautifully and leaving the admin tools for "later".</li>
</ul>

<h2>Do you need a custom escrow app?</h2>
<p>If you run a marketplace, a classifieds site, a freelance platform, or any business where strangers pay each other, escrow can decide whether people trust you. Some payment providers offer split payments or delayed payouts that cover simple cases. You need a custom build when your market has its own payment habits, your dispute rules are specific, or escrow is the product itself.</p>

<div class="callout"><p><strong>Before you launch, check you can answer yes to all of these:</strong></p><ul class="checks"><li>Every deal state and allowed move is written down</li><li>Every money movement is a ledger entry, and balances are calculated</li><li>Duplicate and late webhooks are handled safely</li><li>Payout numbers are verified before first withdrawal</li><li>Dispute rules are shown before payment</li><li>Someone reconciles with the provider every day</li><li>You know your licensing position</li></ul></div>

<h2>Questions people ask us</h2>
<h3>How long does it take to build an escrow MVP?</h3>
<p>It depends on your payment provider, your dispute rules and how much of the admin work you automate. The scope is usually decided in the first week, and we put a timeline with milestones in the proposal.</p>
<h3>Can escrow work with mobile money only?</h3>
<p>Yes. SurePay runs on mobile money. You need a provider that supports both collections and payouts to wallets.</p>
<h3>Who pays the fee, buyer or seller?</h3>
<p>Either, or split. Whatever you choose, show it before payment so nobody is surprised at release.</p>

<p>We build <a href="/services/fintech-payment-integration">payment and fintech products</a> and <a href="/services/custom-software-development">custom platforms</a>. If escrow is part of your idea, <a href="/start-a-project?service=fintech-payment-integration">tell us about it</a> and we'll tell you honestly what it would take.</p>
`
  },
  {
    slug: 'accept-mobile-money-on-your-website-ghana',
    title: 'How to accept mobile money on your website in Ghana',
    metaTitle: 'Accept Mobile Money on Your Website in Ghana (2026 Guide)',
    metaDesc: 'A practical guide to taking MTN MoMo, Telecel Cash and AirtelTigo Money on your website or app: providers, the payment prompt, webhooks, verification and reconciliation.',
    category: 'Fintech & payments',
    date: '2026-10-20',
    author: 'Maple Journey Technologies',
    excerpt: 'Most mobile money integrations work in testing and then lose orders in real life. The difference is how you handle the prompt, the wait and the webhook.',
    cover: '/img/blog/mobile-money.jpg',
    body: `
<div class="tldr"><p class="tldr-h">Short answer</p><p>Use a licensed payment provider (you don't connect to MTN, Telecel or AirtelTigo directly). Send the customer a payment prompt, show a calm "check your phone" screen while they approve it, and only mark the order paid once your server has confirmed the payment with the provider. Then reconcile every day.</p></div>

<p>In Ghana, a checkout without mobile money loses a lot of people at the last step. The good news is that adding it is very doable. The bad news is that most integrations are tested on a fast connection by a developer who approves the prompt instantly, and real customers don't behave like that.</p>
<p>This guide is for business owners deciding how to do it and for developers doing the work. We learned most of it building <a href="/work/surepay">SurePay</a>, where every payment is mobile money.</p>

<h2>The three networks</h2>
<div class="tbl-wrap"><table class="tbl">
<thead><tr><th>Wallet</th><th>Network</th><th>Paystack provider code</th></tr></thead>
<tbody>
<tr><td>MTN Mobile Money (MoMo)</td><td>MTN Ghana</td><td><code>mtn</code></td></tr>
<tr><td>Telecel Cash (formerly Vodafone Cash)</td><td>Telecel Ghana</td><td><code>vod</code></td></tr>
<tr><td>AirtelTigo Money</td><td>AirtelTigo</td><td><code>atl</code></td></tr>
</tbody></table></div>
<p>Mobile money charges in Ghana are made in cedis (GHS). One detail that trips people up: don't guess the network from the first digits of the phone number. People keep their numbers when they switch networks, so let the customer pick their network.</p>

<h2>Step 1: Pick a provider</h2>
<p>Paystack, Hubtel and Flutterwave all support Ghanaian mobile money. Compare them on what matters to your business rather than on the logo:</p>
<ul>
<li><strong>Networks and methods.</strong> All three wallets, plus cards if you sell abroad.</li>
<li><strong>Fees and who pays them.</strong> Fees change, so read each provider's current pricing page on the day you decide.</li>
<li><strong>Settlement.</strong> How fast money reaches your bank or wallet.</li>
<li><strong>Payouts and refunds.</strong> Essential if you pay vendors, riders or sellers, or ever need to refund.</li>
<li><strong>Support when something breaks.</strong> Ask other businesses, not the sales team.</li>
</ul>

<h2>Step 2: Get verified early</h2>
<p>Providers ask for business registration documents, ID for the owners and bank details before you can take live payments. Start this the same week you start building. Verification regularly takes longer than the code.</p>

<h2>Step 3: Hosted checkout or your own screen</h2>
<ul>
<li><strong>Hosted checkout.</strong> The customer goes to the provider's payment page and comes back. Fastest to launch, and the provider handles most edge cases. The right choice for most small shops.</li>
<li><strong>Your own screen (a charge API).</strong> The customer enters their number on your site and approves a prompt on their phone. It feels smoother and keeps people on your page, but you own every edge case.</li>
</ul>

<h2>Step 4: Design for the wait</h2>
<p>A mobile money payment is a conversation with the customer's phone, not a single click. They get a prompt, unlock their phone, enter their PIN, and the result travels back through the network and the provider to you. With Paystack's mobile money flow, the customer has 180 seconds to approve the prompt.</p>
<p>Your screen needs to handle each of these calmly:</p>
<div class="tbl-wrap"><table class="tbl">
<thead><tr><th>What happens</th><th>What your screen should do</th></tr></thead>
<tbody>
<tr><td>Prompt sent</td><td>"Check your phone and enter your MoMo PIN to approve GH₵120.00." Show the amount and a countdown.</td></tr>
<tr><td>No prompt appeared</td><td>Offer "Send the prompt again" and, for MTN, the option to approve from the pending approvals menu.</td></tr>
<tr><td>Customer closed the page</td><td>Nothing is lost. Update the order when your server hears back, and email or text the confirmation.</td></tr>
<tr><td>Approval is slow</td><td>Keep showing "Waiting for confirmation". Never show a red error just because it's taking time.</td></tr>
<tr><td>Declined or timed out</td><td>Say so plainly and let them try again or pick another method. Keep the cart.</td></tr>
</tbody></table></div>

<h2>Step 5: Let your server, not the browser, decide</h2>
<p>A page that says "payment successful" proves nothing. Before you release goods, your server should confirm the payment with the provider. Paystack's own guidance is to wait for the <code>charge.success</code> webhook or call its Verify Transaction endpoint, and never fulfil an order from the first API response.</p>
<p>Check that each webhook really came from the provider. Paystack signs its webhooks: older integrations check the <code>x-paystack-signature</code> header, an HMAC-SHA512 of the raw request body made with your secret key, and Paystack is moving to a newer <code>Paystack-Signature</code> header with its own signing secret. Whichever you use, check the signature against the raw body before you parse it:</p>
<pre class="code"><code>const crypto = require('crypto');

// rawBody must be the exact bytes Paystack sent, before JSON.parse
function isFromPaystack(rawBody, signature, secretKey) {
  const expected = crypto.createHmac('sha512', secretKey).update(rawBody).digest('hex');
  return signature &amp;&amp; signature.length === expected.length &amp;&amp;
    crypto.timingSafeEqual(Buffer.from(signature), Buffer.from(expected));
}</code></pre>
<p>Then make the handler safe to run twice. Use the transaction reference as a unique key: if you've already marked that order paid, reply "OK" and do nothing else. Duplicate notifications are normal, not rare.</p>

<h2>Step 6: Reconcile every day</h2>
<p>Each morning, compare yesterday's payments in your system with the provider's report. Look for three things: payments the provider has that you don't (usually a missed webhook), payments you have that the provider doesn't (a bug, or fraud), and amounts that don't match. Found the same day, these take minutes to fix. Found at month end, they take a week.</p>

<h2>Step 7: Plan refunds and payouts</h2>
<p>Sooner or later you'll refund someone or pay a vendor. Check how your provider handles refunds to wallets, how long they take, and whether payouts need approval from a second person on your team. Write the answers down for whoever handles customer support.</p>

<h2>WordPress, WooCommerce and Shopify</h2>
<p>Plugins exist for the major providers and can be a quick start. Before installing one, check it's maintained, supports all three networks, and verifies payments on the server rather than trusting the browser. If your checkout involves deposits, subscriptions, split payments or escrow, a custom integration is usually more reliable.</p>

<div class="callout"><p><strong>Test these before you go live:</strong></p><ul class="checks"><li>A payment on each of the three networks</li><li>The customer ignores the prompt until it expires</li><li>The customer closes the page mid-payment</li><li>The same webhook arrives twice</li><li>The webhook never arrives and you verify by reference instead</li><li>A refund to a wallet</li><li>The checkout on a cheap Android phone on mobile data</li></ul></div>

<h2>Questions people ask us</h2>
<h3>Can I accept mobile money without a registered business?</h3>
<p>Providers generally require a registered business and owner ID for live payments. Check the current requirements with the provider you choose.</p>
<h3>Can foreign customers pay me with mobile money?</h3>
<p>Ghanaian wallets are for cedi payments. For customers abroad, offer cards alongside mobile money.</p>
<h3>How long does integration take?</h3>
<p>A hosted checkout on an existing site can be quick. A custom flow with payouts, refunds and reconciliation takes longer. Most of the time goes into testing the edge cases above, and that's time well spent.</p>

<p>We add mobile money to existing sites and build <a href="/services/ecommerce-development">online stores</a> and <a href="/services/fintech-payment-integration">payment systems</a> with it built in. <a href="/start-a-project?service=fintech-payment-integration">Tell us what you sell</a> and how you want to be paid.</p>
`
  },
  {
    slug: 'website-vs-web-app',
    title: 'Website or web app? How to decide before you spend money',
    metaTitle: 'Website vs Web App: How to Decide What Your Business Needs',
    metaDesc: 'The real difference between a website and a web app, a five-question test, what drives the cost of each, and how most businesses end up with both.',
    category: 'Development',
    date: '2026-11-03',
    author: 'Maple Journey Technologies',
    excerpt: 'Asking for "a website" when you need a web app is the most expensive misunderstanding in software. A five-question test settles it.',
    cover: '/img/blog/website-vs-web-app.jpg',
    body: `
<div class="tldr"><p class="tldr-h">Short answer</p><p>A website tells people about you. A web app lets them do something: log in, order, book, pay, track. If people need accounts, or each person sees something different, you're building a web app, and it will cost more and need more care than a website of the same size.</p></div>

<p>"We need a website" is one of the most common things we hear, and about half the time it isn't quite true. The person actually wants customers to book, pay, upload documents or track an order. That's a web app, and confusing the two leads to quotes that are wildly apart and projects that grow halfway through.</p>

<h2>The five-question test</h2>
<ol>
<li>Will people log in?</li>
<li>Will they save, change or submit anything beyond a contact form?</li>
<li>Does each person need to see something different?</li>
<li>Does money move beyond a simple checkout (deposits, wallets, payouts, subscriptions)?</li>
<li>Does it need to talk to another system, like accounting, a CRM or a delivery service?</li>
</ol>
<p>No to all five: you need a website. Yes to two or more: you're building a web app, even if it also has normal pages.</p>

<h2>It's a scale, not two boxes</h2>
<div class="tbl-wrap"><table class="tbl">
<thead><tr><th>What it is</th><th>Example</th><th>Closer to</th></tr></thead>
<tbody>
<tr><td>Company site</td><td>Service pages, about, contact form</td><td>Website</td></tr>
<tr><td>Site with booking</td><td>A clinic or detailer taking appointments and deposits</td><td>In between</td></tr>
<tr><td>Online store</td><td>Catalogue, cart, checkout, order tracking</td><td>In between</td></tr>
<tr><td>Client portal</td><td>A law firm's clients uploading documents and seeing case status</td><td>Web app</td></tr>
<tr><td>Platform</td><td>A marketplace or payments product</td><td>Web app</td></tr>
</tbody></table></div>
<p>Our own products sit at different points. <a href="/work/ultra-blaze">Ultra Blaze</a> is an online store with a Telegram ordering bot. <a href="/work/surepay">SurePay</a> is a public website for marketing plus a full web app behind the login, where the money actually moves.</p>

<h2>Where the cost really comes from</h2>
<p>A web app costs more because of what you can't see on the screen:</p>
<ul>
<li><strong>Accounts and permissions.</strong> Sign-up, log-in, password resets, and rules about who can see and change what.</li>
<li><strong>Data.</strong> A database designed so the information stays correct as the business grows.</li>
<li><strong>Business rules.</strong> Every "if this, then that" your team does by hand today becomes code that must handle the odd cases too.</li>
<li><strong>Admin tools.</strong> Your staff need their own screens, and these are often half the work.</li>
<li><strong>Security.</strong> Once people log in or pay, protecting their data is a core requirement, not a feature.</li>
<li><strong>Testing.</strong> More paths through the product means more to test on more devices.</li>
</ul>

<h2>What changes after launch</h2>
<p>A website needs hosting, updates and the occasional new page. A web app also needs monitoring, backups you've actually tested restoring, bug fixes, and new features as users ask for them. Budget for that from the start. A web app with nobody looking after it gets worse every month.</p>

<h2>Signs your "website" is secretly a web app</h2>
<ul>
<li>"Customers should be able to see their past orders."</li>
<li>"Our staff need to update the status."</li>
<li>"It should send a reminder the day before."</li>
<li>"Different prices for different customers."</li>
<li>"It should connect to our accounting software."</li>
</ul>
<p>None of these are bad ideas. They just belong in the brief from day one, not in week six.</p>

<h2>The setup most businesses end up with</h2>
<p>Usually the answer is both: a fast public website that ranks on Google and explains what you do, plus a web app behind a login (often on a subdomain like <code>app.yourcompany.com</code>) for customers or staff. One thing to know for SEO: pages behind a login don't appear in Google. Anything you want people to find by searching has to live on the public site.</p>
<p>A sensible order is to launch the website first so you start getting found and collecting leads, then build the app in stages, starting with the one job that matters most.</p>

<h2>Start smaller than you think</h2>
<p>If you're unsure, build the smallest version that proves the idea: one user type, one main task, done well. That's what a <a href="/services/product-prototyping">prototype or MVP</a> is for. Real users will tell you what the second feature should be, and it's rarely the one you'd have guessed.</p>

<div class="callout"><p><strong>Bring these to your first call and you'll get an accurate quote:</strong></p><ul class="checks"><li>Your answers to the five questions</li><li>Who the users are (customers, staff, admins)</li><li>The one task that matters most</li><li>Any systems it must connect to</li><li>Your budget range and any real deadline</li></ul></div>

<h2>Questions people ask us</h2>
<h3>Can a website become a web app later?</h3>
<p>Yes, and it's common. Say so at the start so the website is built in a way that makes adding the app easy.</p>
<h3>Should I build a mobile app instead?</h3>
<p>Often not at first. A well-built web app works on every phone without an app store. Go native when you need things like offline use, background location or frequent push notifications.</p>
<h3>Is WordPress enough?</h3>
<p>For a content website, often yes. For accounts, payments and business rules, a custom web app is usually cheaper to run properly than a pile of plugins.</p>

<p>We build both <a href="/services/web-development">websites</a> and <a href="/services/custom-software-development">custom web apps</a>, and we'll tell you honestly which one you need. <a href="/start-a-project">Tell us about your project</a>.</p>
`
  },
  {
    slug: 'telegram-whatsapp-bots-for-small-business',
    title: 'Telegram and WhatsApp bots for business: what they do, what they cost, and how to build one people like',
    metaTitle: 'Telegram & WhatsApp Bots for Business: Costs, Rules, How to Build',
    metaDesc: 'What a business bot can do, how WhatsApp and Telegram differ on cost and rules, how ordering and payments work, and lessons from running a live ordering bot.',
    category: 'AI & automation',
    date: '2026-11-17',
    author: 'Maple Journey Technologies',
    excerpt: 'A good ordering bot feels like texting a helpful shop assistant. A bad one feels like a phone menu. Here is the difference, and what each platform really costs.',
    cover: '/img/blog/bots.jpg',
    body: `
<div class="tldr"><p class="tldr-h">Short answer</p><p>A bot lets customers browse, order, pay and get updates inside the chat app they already use. Telegram bots are free to run and flexible. WhatsApp reaches more people but has stricter rules and charges for some messages you send first. Either way, buttons beat free text, and there must always be a way to reach a person.</p></div>

<p>Plenty of customers would rather send a message than fill in a form or download yet another app. A bot meets them there. We built and run the Telegram ordering bot for <a href="/work/ultra-blaze">Ultra Blaze</a>, a delivery store in the GTA, and this guide comes from what we've learned watching real customers use it.</p>

<h2>What a business bot is good at</h2>
<ul>
<li><strong>Answering the same questions all day:</strong> hours, prices, delivery areas, order status.</li>
<li><strong>Showing products</strong> with photos, prices and stock.</li>
<li><strong>Taking orders:</strong> cart, address, delivery slot, summary, confirmation.</li>
<li><strong>Taking payment</strong> through a secure link or the platform's own payment features.</li>
<li><strong>Sending updates:</strong> confirmed, out for delivery, delivered.</li>
<li><strong>Telling your team instantly</strong> when an order comes in.</li>
<li><strong>Handing over to a person</strong> when a question is unusual or someone is unhappy.</li>
</ul>

<h2>Telegram vs WhatsApp, honestly</h2>
<div class="tbl-wrap"><table class="tbl">
<thead><tr><th></th><th>Telegram</th><th>WhatsApp</th></tr></thead>
<tbody>
<tr><td>Cost to run</td><td>Free. No fee for messages</td><td>Charged per message for some message types (see below)</td></tr>
<tr><td>Getting started</td><td>Create a bot with BotFather in minutes</td><td>WhatsApp Business Platform, with business verification</td></tr>
<tr><td>Messaging first</td><td>Fairly open, within Telegram's rules</td><td>Only approved templates outside the 24-hour customer service window</td></tr>
<tr><td>Rich features</td><td>Buttons, menus, mini apps, channels</td><td>Buttons, lists, catalogues, flows</td></tr>
<tr><td>Payments</td><td>Physical goods through supported payment providers. Digital goods must be sold in Telegram Stars</td><td>Usually a payment link to your checkout</td></tr>
<tr><td>Who uses it</td><td>Varies a lot by country and audience</td><td>Very widely used in many countries</td></tr>
</tbody></table></div>
<p>The best platform is the one your customers already open every day. Ask them before you build.</p>

<h2>What WhatsApp actually charges for</h2>
<p>Since July 2025, WhatsApp charges per delivered message rather than per conversation. Roughly:</p>
<ul>
<li><strong>Replies to customers</strong> (normal messages inside the 24-hour window after they message you) are free.</li>
<li><strong>Utility templates</strong>, like order updates, are free when sent inside that open window, and charged outside it.</li>
<li><strong>Marketing templates</strong>, like promotions, are always charged.</li>
<li>Rates depend on the customer's country and the message type, and Meta updates them on a published schedule.</li>
</ul>
<p>What this means in practice: a bot that mostly answers customers costs very little. A bot that sends lots of promotions costs real money. Check Meta's current rate card for your customers' countries before you plan a campaign.</p>

<h2>How a good ordering flow goes</h2>
<ol>
<li>The customer taps a link from your site, Instagram bio or a QR code on the packaging.</li>
<li>The bot offers three or four clear choices: order, track an order, prices, talk to us.</li>
<li>They build a cart by tapping buttons, not typing.</li>
<li>The bot asks for delivery details and shows a summary with the total, fees included.</li>
<li>They pay through a secure link (or choose cash or e-Transfer on delivery if you offer it).</li>
<li>Your team gets the order in a staff chat or dashboard, and the customer gets a confirmation.</li>
<li>Updates follow at each step until delivery.</li>
</ol>

<h2>What we learned running a live ordering bot</h2>
<ul>
<li><strong>Make the second order faster than the first.</strong> Returning customers shouldn't have to browse again. Remember their address and make reordering one tap.</li>
<li><strong>The bot and the website must share one catalogue.</strong> On Ultra Blaze, the web store and the Telegram bot feed the same order dashboard and read the same products. Two separate lists drift apart within a week.</li>
<li><strong>Announcements belong in a channel.</strong> New drops are posted automatically to the store's Telegram channel, and the bot handles the orders that follow. Keep the two jobs separate.</li>
<li><strong>Staff alerts must be impossible to miss.</strong> New orders go to a staff group the moment they're placed. An order nobody sees for twenty minutes is worse than no bot.</li>
<li><strong>Some products need checks offline.</strong> For age-restricted items, the bot can take the order, but ID is checked in person at the door. Don't pretend a chat can do everything.</li>
</ul>

<h2>How to avoid a bot customers hate</h2>
<ul>
<li><strong>Buttons, not guesswork.</strong> Let people tap instead of hoping the bot understands what they typed.</li>
<li><strong>Always offer a person.</strong> "Talk to us" should be on every menu.</li>
<li><strong>Short messages.</strong> One idea per message. People read these on small screens while doing something else.</li>
<li><strong>Confirm everything.</strong> Show the order and total before payment, and confirm after.</li>
<li><strong>Real data only.</strong> A bot that sells out-of-stock items or shows old prices does more harm than having no bot.</li>
</ul>

<h2>Where AI fits</h2>
<p>AI can let a bot understand questions in everyday language and answer from your own information, like your menu, policies or delivery areas. It works best alongside buttons and clear flows, not instead of them, and it needs limits so it never invents prices or promises. For most small businesses, a well-designed button bot comes first, with <a href="/services/ai-chatbots-assistants">AI answers</a> added where they clearly save time.</p>

<div class="callout"><p><strong>Before you launch a bot:</strong></p><ul class="checks"><li>Catalogue and prices come from the same source as your website</li><li>"Talk to us" works and someone actually answers</li><li>Staff get new orders instantly</li><li>Payment is confirmed on your server before you dispatch</li><li>You've tested it on an older phone on mobile data</li><li>On WhatsApp: templates approved and costs estimated</li></ul></div>

<h2>Questions people ask us</h2>
<h3>Do I need a WhatsApp Business account?</h3>
<p>For a proper bot, yes: the WhatsApp Business Platform, with your business verified. We help with the set-up.</p>
<h3>Can a bot take payments?</h3>
<p>Yes. On WhatsApp this is usually a link to your checkout. On Telegram, physical goods can use Telegram's supported payment providers, and digital goods have to be sold in Telegram Stars.</p>
<h3>Can one bot work on both Telegram and WhatsApp?</h3>
<p>The ordering logic can be shared, with a separate connection for each platform. You'll still want to design the messages for each one.</p>

<p>We design and build <a href="/services/chatbots-telegram-whatsapp">Telegram and WhatsApp bots</a> connected to your store, payments and team, and we can build the <a href="/services/ecommerce-development">online store</a> behind them too. <a href="/start-a-project?service=chatbots-telegram-whatsapp">Tell us what your bot should do</a>.</p>
`
  },
  {
    slug: 'how-to-brief-a-development-agency',
    title: 'How to brief a development agency (with a free template)',
    metaTitle: 'How to Brief a Development Agency: Free Template and Examples',
    metaDesc: 'What to put in a software or website brief so you get accurate quotes: good and bad examples for each section, the questions to ask agencies, red flags in quotes, and a template.',
    category: 'Development',
    date: '2026-11-27',
    author: 'Maple Journey Technologies',
    excerpt: 'Send three agencies a vague brief and you get three quotes you can\'t compare. Here is what to write instead, with examples, red flags and a template.',
    cover: '/img/blog/brief.jpg',
    body: `
<div class="tldr"><p class="tldr-h">Short answer</p><p>Describe the problem, the people who'll use the thing, what must exist at launch, and your budget range. Skip the technical wish list. A one-page brief that answers those clearly gets better quotes than a ten-page one that doesn't.</p></div>

<p>We read a lot of briefs. The quality of the quotes you get back depends almost entirely on the quality of what you send. A vague brief gets padded, defensive quotes, because every agency is pricing in the unknowns. A clear brief gets sharper prices, honest timelines and better questions.</p>
<p>You don't need technical knowledge to write a good one. Here's what to include, with examples.</p>

<h2>1. Who you are</h2>
<p>Two or three sentences: what you do, who your customers are, where they are.</p>
<p class="ex bad"><span>Vague</span>We're a growing company looking to digitise.</p>
<p class="ex good"><span>Clear</span>We run a home cleaning company with four crews. Most customers book by phone or Instagram DM.</p>

<h2>2. The problem, not the solution</h2>
<p>Say what's going wrong today. An agency may suggest something simpler or cheaper than what you had in mind.</p>
<p class="ex bad"><span>Vague</span>We need an app.</p>
<p class="ex good"><span>Clear</span>We miss bookings because DMs come in at night, and customers keep calling to ask when the crew will arrive.</p>

<h2>3. Who will use it</h2>
<p>List each type of user and what they need to do.</p>
<p class="ex good"><span>Clear</span>Customers book and pay a deposit. Crews see today's jobs and mark them done. The owner sees bookings and revenue for the week.</p>

<h2>4. Must-haves and nice-to-haves</h2>
<p>Two lists. Must-haves are what you need to launch. Nice-to-haves can wait. This is the single most useful thing you can do to control cost, because it tells the agency where they can save you money.</p>

<h2>5. What "done" looks like</h2>
<p>For each must-have, one sentence describing how you'd check it works.</p>
<p class="ex good"><span>Clear</span>A customer can book a slot for tomorrow on their phone in under two minutes, pay a deposit, and get a confirmation text.</p>
<p>This prevents the most common argument in software: "that's not what I meant."</p>

<h2>6. Examples you like and dislike</h2>
<p>Share links and say what you like about each, and do the same for ones you don't like. "Clean like this one, but our colours" saves hours of design back and forth.</p>

<h2>7. What exists already</h2>
<p>Logo, brand colours, photos, written content, a domain, an existing site or system, accounts with payment providers. Anything that already exists changes the scope. Missing content is the most common reason launches slip, so say honestly who'll write the words.</p>

<h2>8. Systems it must connect to</h2>
<p>Payment providers, accounting software, a CRM, delivery services, email or SMS tools. Integrations are where hidden work lives, so list them even if you think they're small.</p>

<h2>9. The things people forget</h2>
<ul>
<li><strong>Languages.</strong> English only, or French too?</li>
<li><strong>Devices.</strong> Will most people use phones? Older Android phones on mobile data?</li>
<li><strong>Rules.</strong> Personal data, health information, payments or anything regulated in your industry.</li>
<li><strong>Who looks after it.</strong> Will you need hosting and updates after launch, or will your team take over?</li>
<li><strong>Ownership.</strong> You should own the code, designs and accounts at the end. Say so.</li>
</ul>

<h2>10. Budget range and timeline</h2>
<p>Many people hide their budget, hoping for a lower quote. It usually backfires: without a range, agencies guess, and you get proposals for wildly different projects. Share a range and let them propose the best solution for it. Do the same with timing: is there a real deadline, like a launch event or a season, or is it flexible?</p>

<h2>11. Who decides</h2>
<p>Name the person who'll answer questions and approve work. Projects slow down most when nobody can make a decision.</p>

<h2>Questions to ask the agencies you talk to</h2>
<ul>
<li>Can I see something live you've built that's similar, and try it?</li>
<li>Who will actually do the work, and who's my point of contact?</li>
<li>How often will I see working software? (Weekly is a good answer.)</li>
<li>What happens if we need to change something halfway?</li>
<li>Who owns the code, and how is it handed over?</li>
<li>What does looking after it cost after launch?</li>
</ul>

<h2>Red flags in a quote</h2>
<ul>
<li>A price with no breakdown of what's included.</li>
<li>No questions about your brief before quoting.</li>
<li>Vague milestones like "development phase" with no deliverable.</li>
<li>Code, hosting or domain held in the agency's name with no handover plan.</li>
<li>A price that's dramatically lower than everyone else's with the same scope. Ask what's missing.</li>
</ul>

<h2>Copy-and-paste brief template</h2>
<pre class="brief">PROJECT BRIEF

About us:
[What your business does, who your customers are, where they are]

The problem:
[What isn't working today, in plain words]

Users and what they need to do:
- [User type]: [what they need to do]
- [User type]: [what they need to do]

Must-haves for launch (and how we'll know each works):
- [Feature] — done when [how you'd check it]
- [Feature] — done when [how you'd check it]

Nice-to-haves for later:
-
-

Examples we like (and why):
- [link] – [what we like]

Examples we don't like (and why):
- [link] – [what we don't like]

What we already have:
[Logo, brand, content, photos, domain, existing site/system, accounts]

Systems it must connect to:
[Payments, accounting, CRM, delivery, email/SMS...]

Also important:
[Languages, devices, data rules, who looks after it after launch]

Budget range:
[Range]

Timeline:
[Ideal launch date, and whether it's fixed or flexible]

Success looks like:
[What should be different 3 months after launch]

Decision maker:
[Name, role, best way to reach them]</pre>

<h2>What happens next</h2>
<p>Send your brief to two or three teams. Good agencies come back with questions before they quote, which is a sign they're taking it seriously. Compare more than the price: compare how well each one understood your problem.</p>
<p>You can send your brief straight to us through our <a href="/start-a-project">start a project form</a>. We'll read it properly, ask the questions that matter, and reply with a clear scope, timeline and price for <a href="/services/custom-software-development">custom software</a>, <a href="/services/web-development">websites</a> or <a href="/services/mobile-app-development">apps</a>.</p>
`
  }
];

posts.sort((a, b) => b.date.localeCompare(a.date));
const readingTime = body => Math.max(1, Math.round(body.replace(/<[^>]+>/g, ' ').split(/\s+/).filter(Boolean).length / 220));
posts.forEach(p => { p.minutes = readingTime(p.body); });

module.exports = { posts, categories };

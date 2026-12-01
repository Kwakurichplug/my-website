'use strict';
// Blog posts. Bodies are trusted HTML written by the team (rendered with raw()).
// Rules: original writing, no invented statistics, every post links to 2+ services,
// facts about third parties (fees, rules, limits) are checked against their own docs.

const categories = ['Development', 'Fintech & payments', 'AI & automation', 'Marketing & SEO', 'Company news'];

const posts = [
  {
    slug: 'what-is-an-escrow-payment-app',
    title: 'What is an escrow payment app, and does your business need one?',
    metaTitle: 'Escrow Payment Apps Explained: How They Protect Buyers and Sellers',
    metaDesc: 'A plain-English guide to escrow payment apps: how money is held until delivery, how disputes are handled, who escrow is for, and what to ask before you build one.',
    category: 'Fintech & payments',
    date: '2026-10-06',
    author: 'Maple Journey Technologies',
    excerpt: 'Escrow holds the buyer’s money until the seller delivers, so strangers can trade with confidence. Here is how it works for your customers and when your business needs it.',
    cover: '/img/blog/escrow.jpg',
    body: `
<div class="tldr"><p class="tldr-h">Short answer</p><p>An escrow app takes the buyer's payment, holds it safely, and only pays the seller once the buyer confirms they got what they paid for. It turns "I don't trust you" into "I trust the process", which is why marketplaces, classifieds and freelance platforms use it.</p></div>

<p>Buying from a stranger online always carries a risk. The buyer worries about paying and receiving nothing. The seller worries about sending the goods and never being paid. Escrow ends that standoff by putting a neutral party in the middle. We built and run <a href="/work/surepay">SurePay</a>, a mobile-money escrow platform for Ghana, so this is a subject we know well.</p>

<h2>How it works for your customers</h2>
<ol>
<li><strong>The deal is agreed.</strong> Buyer and seller agree the item, the price and how it will be delivered.</li>
<li><strong>The buyer pays into escrow.</strong> The money goes to the escrow service, not straight to the seller.</li>
<li><strong>Both sides can see the money is held.</strong> The seller knows payment is secured, so they can send the goods with confidence.</li>
<li><strong>The seller delivers.</strong></li>
<li><strong>The buyer confirms.</strong> They check what arrived and confirm.</li>
<li><strong>The seller is paid.</strong></li>
</ol>
<p>If something goes wrong before the money is released, the deal moves into a dispute instead.</p>

<h2>Why disputes matter most</h2>
<p>Disputes are where an escrow service earns its trust. Customers need to know, before they pay, that the money stays held while a problem is looked at, that both sides get a fair hearing, and roughly how long it will take. Clear, published rules matter more than clever technology.</p>

<h2>Who escrow is for</h2>
<ul>
<li>Marketplaces and classifieds sites where strangers buy from each other</li>
<li>Freelance and service platforms paying out on delivery</li>
<li>Social-media sellers whose buyers are nervous about paying first</li>
<li>Any business that loses sales because customers don't trust paying upfront</li>
</ul>

<h2>Questions to ask before you build one</h2>
<ul>
<li>Which payment methods do your customers actually use? In Ghana that usually means mobile money first.</li>
<li>What will you charge, and who pays the fee: buyer, seller or both?</li>
<li>How will disputes be decided, and by whom?</li>
<li>What do the regulator and your payment provider allow when holding money for others? Get this checked early.</li>
<li>Do you need a full platform, or can escrow be added to the product you already have?</li>
</ul>

<p>Escrow done well is one of the most demanding things you can build in payments. It needs to be secure, reliable and trusted from the first transaction, which is why it's worth working with a team that already runs one.</p>

<p>We build <a href="/services/fintech-payment-integration">payment and fintech products</a> and <a href="/services/custom-software-development">custom platforms</a>. If escrow is part of your idea, <a href="/start-a-project?service=fintech-payment-integration">tell us about it</a> and we'll tell you honestly what it would take.</p>
`
  },
  {
    slug: 'accept-mobile-money-on-your-website-ghana',
    title: 'How to accept mobile money on your website in Ghana',
    metaTitle: 'Accept Mobile Money on Your Website in Ghana: A Business Guide',
    metaDesc: 'What business owners need to know about taking MTN MoMo, Telecel Cash and AirtelTigo Money online: choosing a provider, getting verified, checkout options and what to ask your developer.',
    category: 'Fintech & payments',
    date: '2026-10-20',
    author: 'Maple Journey Technologies',
    excerpt: 'Your customers want to pay with MoMo. Here is what to decide, what to prepare, and what to ask so mobile money works smoothly on your site.',
    cover: '/img/blog/mobile-money.jpg',
    body: `
<div class="tldr"><p class="tldr-h">Short answer</p><p>You don't connect to MTN, Telecel or AirtelTigo directly. You sign up with a licensed payment provider, get your business verified, and add their checkout to your website or app. The quality of the set-up decides whether customers pay smoothly or drop off at checkout.</p></div>

<p>In Ghana, mobile money is how most people pay online. If your site only takes cards, many customers will reach checkout and leave. Adding mobile money is very doable. Here is what you need to decide and prepare.</p>

<h2>Step 1: Choose a payment provider</h2>
<p>A provider connects you to all the mobile money networks at once, usually alongside cards. Providers used in Ghana include Paystack and Hubtel, and there are others. When comparing them, ask:</p>
<ul>
<li>Which networks and payment methods do they support?</li>
<li>What are the fees per transaction, and who pays them?</li>
<li>How quickly is money settled to your bank or wallet?</li>
<li>Do they support refunds and payouts if you need them?</li>
<li>How good is their support when something goes wrong?</li>
</ul>
<p>Fees and features change, so check each provider's current pricing page before you decide.</p>

<h2>Step 2: Get your business verified early</h2>
<p>Providers ask for business registration documents, ID for the owners and bank details before you can take live payments. Start this first: verification often takes longer than the technical work.</p>

<h2>Step 3: Choose how customers will pay</h2>
<ul>
<li><strong>Hosted checkout.</strong> The customer pays on the provider's page and comes back. The quickest way to start.</li>
<li><strong>Checkout on your own site.</strong> The customer enters their number on your page and approves the prompt on their phone. Smoother, with more work involved.</li>
</ul>
<p>For most small businesses, hosted checkout is the right first step.</p>

<h2>Step 4: Make the payment moment clear</h2>
<p>Mobile money asks the customer to approve a prompt on their phone, which can take a moment. A good checkout tells them exactly what to do, shows that it's waiting for their approval, and lets them try again easily. Small details here make a big difference to how many orders complete.</p>

<h2>What to ask your developer</h2>
<ul>
<li>Will orders be confirmed only once the provider confirms the payment?</li>
<li>What happens if the customer closes the page before payment completes?</li>
<li>How will refunds be handled?</li>
<li>Will I get a daily view of payments that matches my provider's report?</li>
<li>Has this been tested on every network my customers use?</li>
</ul>
<p>If the answers are vague, keep asking. Payments are the one part of a website where "it mostly works" isn't good enough.</p>

<h2>Need help?</h2>
<p>We built <a href="/work/surepay">SurePay</a>, a mobile-money escrow platform, so payments are a core part of what we do. We can add mobile money to your existing site, or build <a href="/services/ecommerce-development">a new online store</a> or <a href="/services/fintech-payment-integration">payment system</a> with it built in. <a href="/start-a-project?service=fintech-payment-integration">Start a project</a> and tell us what you sell and how you want to be paid.</p>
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
<p>Our own products sit at different points. <a href="/work/ultra-blaze">Ultra Blaze</a> is an online store with a Telegram ordering bot. <a href="/work/surepay">SurePay</a> is a full payments platform.</p>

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
    metaDesc: 'What a business bot can do, how WhatsApp and Telegram differ on cost and rules, how ordering and payments work, and how to make a bot people actually like.',
    category: 'AI & automation',
    date: '2026-11-17',
    author: 'Maple Journey Technologies',
    excerpt: 'A good ordering bot feels like texting a helpful shop assistant. A bad one feels like a phone menu. Here is the difference, and what each platform really costs.',
    cover: '/img/blog/bots.jpg',
    body: `
<div class="tldr"><p class="tldr-h">Short answer</p><p>A bot lets customers browse, order, pay and get updates inside the chat app they already use. Telegram bots are free to run and flexible. WhatsApp reaches more people but has stricter rules and charges for some messages you send first. Either way, buttons beat free text, and there must always be a way to reach a person.</p></div>

<p>Plenty of customers would rather send a message than fill in a form or download yet another app. A bot meets them there. We built and run the Telegram ordering bot for <a href="/work/ultra-blaze">Ultra Blaze</a>, so this guide comes from experience.</p>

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

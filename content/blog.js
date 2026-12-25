'use strict';
// Blog posts. Bodies are trusted HTML written by the team (rendered with raw()).
// Rules: posts sell and solve customer problems; never describe how our own products
// work inside (no architecture, security, fraud or operations detail); no invented
// statistics, prices or offers; every post links to 2+ services;
// facts about third parties (fees, rules, limits) are checked against their own docs.

const categories = ['Development', 'Fintech & payments', 'AI & automation', 'Marketing & SEO', 'Company news'];

const posts = [
  {
    slug: 'signs-your-website-is-costing-you-customers',
    title: '7 signs your website is quietly costing you customers',
    metaTitle: '7 Signs Your Website Is Costing You Customers',
    metaDesc: 'Slow pages, no clear call to action, broken on phones, invisible on Google. Seven common website problems that lose customers, and what to do about each one.',
    category: 'Development',
    date: '2026-12-01',
    author: 'Maple Journey Technologies',
    excerpt: 'Most websites don’t fail loudly. They just let customers slip away. Here are seven signs yours is doing it, and how we fix each one.',
    cover: '/img/blog/website-signs.jpg',
    body: `
<div class="tldr"><p class="tldr-h">Short answer</p><p>If your site is slow, hard to use on a phone, unclear about what you do, or invisible on Google, customers are leaving before they ever contact you. The good news: every one of these is fixable.</p></div>

<p>Your website works around the clock. The question is whether it's working for you or against you. These are the problems we see most often when businesses ask us why their site isn't bringing in enquiries.</p>

<h2>1. It's slow on a phone</h2>
<p>Most people will see your site on a phone, often on mobile data. If it takes too long to load, they hit back and choose someone else. They never tell you why.</p>
<p><strong>The fix:</strong> light pages, compressed images and a fast host. We build every site to load quickly on an ordinary phone.</p>

<h2>2. Visitors can't tell what you do in five seconds</h2>
<p>A clever slogan is not a description. If someone can't tell straight away what you offer and who it's for, they leave.</p>
<p><strong>The fix:</strong> a clear headline, plain words and one obvious next step.</p>

<h2>3. There's no clear way to contact you</h2>
<p>Hidden phone numbers, long forms and no WhatsApp button all cost you enquiries.</p>
<p><strong>The fix:</strong> a short form, a click-to-chat button and contact details on every page.</p>

<h2>4. It looks broken on mobile</h2>
<p>Text too small to read, buttons too close together, pages that scroll sideways. Customers take it as a sign the business isn't serious.</p>
<p><strong>The fix:</strong> a design built for small screens first.</p>

<h2>5. Nobody can find it on Google</h2>
<p>A beautiful site nobody visits doesn't sell anything.</p>
<p><strong>The fix:</strong> proper <a href="/services/seo">SEO foundations</a> from day one: page titles, speed, structure and a Google Business Profile.</p>

<h2>6. It looks out of date</h2>
<p>Old photos, last year's prices and a 2019 copyright line make people wonder whether you're still open.</p>
<p><strong>The fix:</strong> a site you can update yourself in minutes.</p>

<h2>7. You can't take payments or bookings</h2>
<p>If customers have to call or message to book or pay, many simply won't.</p>
<p><strong>The fix:</strong> online booking, and payments by card and mobile money, built into the site.</p>

<div class="callout"><p><strong>Recognise two or more of these?</strong> Tell us your website address and what you want it to do. We'll come back with a clear plan and a fixed quote.</p></div>

<p>We design and build <a href="/services/web-development">fast, modern websites</a> and <a href="/services/ecommerce-development">online stores</a> that turn visitors into enquiries. <a href="/start-a-project?service=web-development">Start your website project</a>.</p>
`
  },
  {
    slug: 'get-your-business-online-website',
    title: 'Get your business online with a website that brings in customers',
    metaTitle: 'Website Design and Development for Your Business | Maple Journey',
    metaDesc: 'A professional website designed for your customers, built to load fast, show up on Google and get people to contact you. See what’s included and how we work.',
    category: 'Development',
    date: '2026-12-01',
    author: 'Maple Journey Technologies',
    excerpt: 'A website that looks professional, loads fast and gets people to contact you. Here’s everything that’s included, and how to get started.',
    cover: '/img/blog/website-launch.jpg',
    coverTheme: 'green',
    coverTitle: 'Get your business online with a website that brings in customers',
    body: `
<div class="tldr"><p class="tldr-h">In short</p><p>We design and build websites that make your business look as good as it is, work beautifully on every phone, and turn visitors into calls, messages and orders. You own it, and you can update it yourself.</p></div>

<p>Whether you're starting out, still relying on a social media page, or stuck with a site that no longer represents you, a proper website is the one place online that's fully yours. Here's what you get when you build it with us.</p>

<h2>What's included</h2>
<ul class="checks">
<li>Strategy and sitemap, so every page has a job</li>
<li>Custom design for your brand, with no templates</li>
<li>Built for every screen, phone first</li>
<li>Edit your own content without calling a developer</li>
<li>Contact, booking and enquiry forms</li>
<li>SEO foundations and analytics, so you're found and can see what's working</li>
<li>Speed and security set-up</li>
<li>Domain, hosting and launch handled for you</li>
</ul>

<h2>Add what your business needs</h2>
<ul>
<li><strong>An online store</strong> with card and mobile-money checkout.</li>
<li><strong>Online booking</strong> for appointments and services.</li>
<li><strong>WhatsApp or Telegram ordering</strong> so customers can buy in chat.</li>
<li><strong>Branding</strong>: a logo and identity if you're starting from scratch.</li>
<li><strong>Marketing</strong>: SEO, social media and ads to bring visitors in after launch.</li>
</ul>

<h2>How it works</h2>
<ol>
<li><strong>Tell us about your business.</strong> A short call or WhatsApp chat.</li>
<li><strong>Get a clear plan and fixed quote.</strong> No surprises.</li>
<li><strong>See your design first.</strong> We revise until you're happy.</li>
<li><strong>We build it</strong>, with progress you can check as we go.</li>
<li><strong>Launch.</strong> We test on real phones, connect your domain and go live with you.</li>
<li><strong>Support.</strong> Keep us on for updates, or take it from there. It's yours.</li>
</ol>

<h2>Why businesses choose us</h2>
<p>We don't just build for clients. We build our own products too: <a href="/work/ultra-blaze">Ultra Blaze</a> and <a href="/work/surepay">SurePay</a> are both live, so we know what it takes for a website to actually bring in business. And you own everything: the code, the domain and the accounts.</p>

<div class="callout"><p><strong>Ready to get online?</strong> Tell us what your business does and what you want the website to achieve. We'll reply with a plan and a fixed quote.</p></div>

<p><a href="/start-a-project?service=web-development">Start your website</a> or see our <a href="/services/web-development">website service</a>.</p>
`
  },
  {
    slug: 'accept-mobile-money-and-card-payments-online',
    title: 'Let customers pay you online with mobile money and cards',
    metaTitle: 'Accept Mobile Money and Card Payments Online',
    metaDesc: 'Stop losing sales at checkout. We add MTN MoMo, Telecel Cash, AirtelTigo Money and card payments to your website, store or app, set up properly and tested.',
    category: 'Fintech & payments',
    date: '2026-11-28',
    author: 'Maple Journey Technologies',
    excerpt: 'If customers can’t pay the way they want, they leave. We add mobile money and card payments to your site so you get paid, day or night.',
    cover: '/img/blog/payments.jpg',
    body: `
<div class="tldr"><p class="tldr-h">In short</p><p>Customers want to pay with what they already use: mobile money, cards, or both. We add secure payments to your website, online store or app, through a licensed payment provider, so orders and money come in without the back-and-forth.</p></div>

<p>"Send me your number and I'll MoMo you" works until you're busy. Then messages get missed, payments get mixed up and customers give up. Online payments fix that.</p>

<h2>The problems we solve</h2>
<ul>
<li><strong>Sales lost at checkout</strong> because customers can't pay the way they want.</li>
<li><strong>Hours spent matching payments</strong> to orders by hand.</li>
<li><strong>Customers unsure whether they've paid</strong>, and calling to check.</li>
<li><strong>Selling abroad</strong> when you only accept local payments, or the other way round.</li>
</ul>

<h2>What we set up for you</h2>
<ul class="checks">
<li>Mobile money: MTN MoMo, Telecel Cash and AirtelTigo Money</li>
<li>Card payments, and subscriptions if you need them</li>
<li>Clear payment screens that tell customers exactly what to do</li>
<li>Instant confirmation for the customer and your team</li>
<li>Refunds and payouts where your provider supports them</li>
<li>A dashboard to see every payment and order</li>
</ul>

<h2>Built by a team that runs a payments product</h2>
<p>We built <a href="/work/surepay">SurePay</a>, our mobile-money escrow platform, so payments are a core part of what we do. We integrate licensed providers such as Paystack and Hubtel, and help you through the business verification they require.</p>

<div class="callout"><p><strong>Want to start taking payments online?</strong> Tell us what you sell and how your customers like to pay. We'll recommend the right set-up and give you a fixed quote.</p></div>

<p>See our <a href="/services/fintech-payment-integration">payments service</a> or <a href="/services/ecommerce-development">online stores</a>, or <a href="/start-a-project?service=fintech-payment-integration">start a project</a>.</p>
`
  },
  {
    slug: 'sell-on-whatsapp-and-telegram',
    title: 'Sell on WhatsApp and Telegram: let customers order in the chat',
    metaTitle: 'WhatsApp and Telegram Ordering Bots for Business',
    metaDesc: 'Let customers browse, order and pay inside WhatsApp or Telegram, with instant alerts for your team. Custom chat ordering bots built and set up for you.',
    category: 'AI & automation',
    date: '2026-11-24',
    author: 'Maple Journey Technologies',
    excerpt: 'Your customers are already in WhatsApp and Telegram. An ordering bot lets them browse, order and pay there, while you get every order in one place.',
    cover: '/img/blog/chat-ordering.jpg',
    coverTitle: 'Sell on WhatsApp and Telegram',
    body: `
<div class="tldr"><p class="tldr-h">In short</p><p>A chat ordering bot lets customers see your products, order and pay right inside WhatsApp or Telegram, any time of day, while your team gets every order in one place instead of scattered DMs.</p></div>

<p>If your business takes orders by direct message, you know the problem: questions at midnight, orders buried under chats, prices typed out a hundred times. A bot handles the routine so you can focus on serving customers.</p>

<h2>What your customers get</h2>
<ul class="checks">
<li>Browse products with photos and prices, right in the chat</li>
<li>Tap to order, with no typing and no confusion</li>
<li>Pay securely through a payment link</li>
<li>Order updates sent straight to their chat</li>
<li>A real person whenever they need one</li>
</ul>

<h2>What your business gets</h2>
<ul class="checks">
<li>Orders 24/7, even while you sleep</li>
<li>Every order in one place, with instant alerts for your team</li>
<li>Fewer repeat questions about prices, hours and delivery</li>
<li>Easy reordering for regular customers</li>
<li>Works alongside your website or online store</li>
</ul>

<h2>Proven on a live store</h2>
<p>We built and run the Telegram ordering bot for <a href="/work/ultra-blaze">Ultra Blaze</a>, a delivery store where customers can order on the website or in chat. Now we build the same kind of ordering experience for other businesses.</p>

<h2>Which app is right for you?</h2>
<p>The one your customers already use. WhatsApp reaches the widest audience; Telegram is quick to launch and very flexible. We'll help you choose, and handle the WhatsApp Business set-up if you go that way.</p>

<div class="callout"><p><strong>Want customers ordering in chat?</strong> Tell us what you sell and which app your customers use. We'll show you what your bot could do and give you a fixed quote.</p></div>

<p>See our <a href="/services/chatbots-telegram-whatsapp">chat bot service</a> and <a href="/services/ai-chatbots-assistants">AI assistants</a>, or <a href="/start-a-project?service=chatbots-telegram-whatsapp">start a project</a>.</p>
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
<p>Our own products sit at different points. <a href="/work/ultra-blaze">Ultra Blaze</a> is an online store with a Telegram ordering bot. <a href="/work/surepay">SurePay</a> is a full payments platform, now live.</p>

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
    slug: 'how-to-brief-a-development-agency',
    title: 'How to brief a development agency (with a free template)',
    metaTitle: 'How to Brief a Development Agency: Free Template and Examples',
    metaDesc: 'How to write a clear brief for a development agency: what to include, what to leave out, and a free template to copy for your website or app project.',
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

// The article for shop owners is kept beside the store promo, so its prices always match the promo page.
const NY = require('./newyear');
if (NY.PROMO.blog || process.env.PREVIEW_SHOP_ARTICLE) posts.push(require('./newyear-article'));

posts.sort((a, b) => b.date.localeCompare(a.date));
const readingTime = body => Math.max(1, Math.round(body.replace(/<[^>]+>/g, ' ').split(/\s+/).filter(Boolean).length / 220));
posts.forEach(p => { p.minutes = readingTime(p.body); });

module.exports = { posts, categories };

'use strict';
// Blog posts. Bodies are trusted HTML written by the team (rendered with raw()).
// Rules: original writing, no invented statistics, every post links to 2+ services.

const categories = ['Development', 'Fintech & payments', 'AI & automation', 'Marketing & SEO', 'Company news'];

const posts = [
  {
    slug: 'what-is-an-escrow-payment-app',
    title: 'What is an escrow payment app, and how does it work?',
    metaTitle: 'What Is an Escrow Payment App and How Does It Work?',
    metaDesc: 'A plain-English guide to escrow payment apps: how money is held, when it is released, how disputes work, and what it takes to build one.',
    category: 'Fintech & payments',
    date: '2026-10-06',
    author: 'Maple Journey Technologies',
    excerpt: 'Escrow apps hold a buyer’s money until the seller delivers. Here is how they work, step by step, and what goes into building one.',
    cover: '/img/cover-surepay.png',
    body: `
<p>Buying from a stranger online always carries a risk. The buyer worries about paying and receiving nothing. The seller worries about sending the goods and never being paid. An escrow payment app removes that standoff by putting a trusted third party in the middle.</p>
<p>We built and run <a href="/work/surepay">SurePay</a>, a mobile-money escrow platform, so this guide comes from experience rather than theory.</p>

<h2>Escrow in one sentence</h2>
<p>The buyer pays the escrow service, the escrow service holds the money, and it only releases the money to the seller once the buyer confirms they received what they paid for.</p>

<h2>How a typical escrow transaction works</h2>
<ol>
<li><strong>The deal is created.</strong> The buyer or seller opens a transaction describing the item, the price and the delivery terms. The other side receives a link to review and accept it.</li>
<li><strong>The buyer pays into escrow.</strong> Payment goes to the escrow service, not to the seller. With mobile money, that usually means a payment prompt on the buyer’s phone.</li>
<li><strong>Both sides see the money is held.</strong> The seller gets a notification that funds are secured, which gives them the confidence to send the goods.</li>
<li><strong>The seller delivers.</strong> The seller ships the item or provides the service and marks it as delivered.</li>
<li><strong>The buyer confirms.</strong> The buyer checks what arrived and confirms delivery in the app.</li>
<li><strong>The money is released.</strong> The escrow service pays out to the seller, minus any fee agreed at the start.</li>
</ol>
<p>If something goes wrong between steps 4 and 6, the transaction moves into a dispute instead of a release.</p>

<h2>What happens in a dispute</h2>
<p>Disputes are where an escrow service earns its trust. A good process is simple and predictable:</p>
<ul>
<li>Either side can raise a dispute before the money is released.</li>
<li>The money stays held while the dispute is open, so neither side can walk away with it.</li>
<li>Both sides submit their evidence: photos, delivery receipts, chat history.</li>
<li>A person reviews the case and decides whether to release the money to the seller, refund the buyer, or split it.</li>
</ul>
<p>Clear rules matter more than clever technology here. Users need to know, before they pay, exactly how a dispute will be handled and how long it will take.</p>

<h2>The parts you need to build</h2>
<p>An escrow app looks simple from the outside. Underneath, it has a few moving parts that all need to be reliable.</p>
<h3>Payment collection and payouts</h3>
<p>You need a payment provider that can collect money from buyers and send money to sellers. In Ghana and much of West Africa that means mobile money through providers such as Paystack or Hubtel. Elsewhere it may mean cards and bank transfers through a provider like Stripe. You also need to check what the provider and local regulations allow when it comes to holding funds on behalf of others.</p>
<h3>A ledger you can trust</h3>
<p>Every movement of money — paid in, held, released, refunded, fee taken — should be recorded as an entry that is never edited or deleted. If your numbers ever disagree with your provider’s, the ledger is how you find out why.</p>
<h3>Webhooks and confirmation handling</h3>
<p>Payment providers tell your app that a payment succeeded by sending a notification, called a webhook. These can arrive late, arrive twice, or occasionally not arrive at all. Your app must handle each of those cases without double-crediting anyone, and must be able to check a payment’s status directly with the provider.</p>
<h3>Status and notifications</h3>
<p>Both sides should always be able to see where a transaction stands: awaiting payment, funds held, delivered, released, refunded or disputed. Notifications by SMS, email or chat at each step keep everyone calm.</p>
<h3>An admin dashboard</h3>
<p>Your team needs a back office to search transactions, review disputes, trigger refunds and see daily totals. This is often underestimated and is essential from day one.</p>

<h2>Common mistakes</h2>
<ul>
<li><strong>Trusting the first webhook.</strong> Always verify payment status with the provider before releasing anything.</li>
<li><strong>Letting balances be edited.</strong> Balances should be calculated from the ledger, never typed in.</li>
<li><strong>Vague dispute rules.</strong> If users do not understand the rules, every dispute becomes an argument.</li>
<li><strong>No reconciliation.</strong> Compare your records with your provider’s daily. Small differences become big problems.</li>
</ul>

<h2>Do you need a custom escrow app?</h2>
<p>If you run a marketplace, a classifieds site, a freelance platform or any business where strangers pay each other, escrow can be the difference between people trusting your platform and avoiding it. Sometimes a provider’s built-in features are enough; sometimes you need a custom flow designed around your market and payment methods.</p>
<p>We build <a href="/services/fintech-payment-integration">payments and fintech products</a> and <a href="/services/custom-software-development">custom platforms</a> like this. If you are thinking about escrow for your business, <a href="/start-a-project?service=fintech-payment-integration">tell us what you need</a> and we will tell you honestly what it would take.</p>
`
  },
  {
    slug: 'accept-mobile-money-on-your-website-ghana',
    title: 'How to accept mobile money payments on your website in Ghana',
    metaTitle: 'How to Accept Mobile Money on Your Website in Ghana',
    metaDesc: 'A practical guide to accepting MTN MoMo, Telecel Cash and AT Money on your website or app in Ghana: providers, steps and common pitfalls.',
    category: 'Fintech & payments',
    date: '2026-10-20',
    author: 'Maple Journey Technologies',
    excerpt: 'Your customers want to pay with MoMo. Here is how to add mobile money to your website, which providers to look at, and what to watch out for.',
    cover: '/img/blog-momo.png',
    body: `
<p>In Ghana, mobile money is how most people pay for things online. If your website or app only takes cards, many customers will reach checkout and leave. The good news: adding mobile money is very doable, as long as you plan for how it behaves.</p>

<h2>Step 1: Choose a payment provider</h2>
<p>You do not connect to MTN, Telecel or AT directly. You use a payment provider that connects to the mobile money networks for you and gives you one way to accept them all, usually alongside cards. Providers commonly used in Ghana include Paystack and Hubtel; others exist too.</p>
<p>When comparing providers, ask:</p>
<ul>
<li>Which networks and payment methods do they support?</li>
<li>What are the fees per transaction, and who pays them?</li>
<li>How quickly is money settled to your bank or wallet?</li>
<li>Do they support refunds and payouts if you need them?</li>
<li>How good is their documentation and support when something goes wrong?</li>
</ul>
<p>Fees and features change, so check each provider’s current pricing page before you decide.</p>

<h2>Step 2: Get your business verified</h2>
<p>Providers will ask for business registration documents, ID for the owners and bank details before you can take live payments. Start this early. Verification can take longer than the technical work.</p>

<h2>Step 3: Choose how customers will pay</h2>
<p>There are two common approaches:</p>
<ul>
<li><strong>Hosted checkout.</strong> The customer is sent to the provider’s payment page, pays, and comes back. Fastest to set up and the provider handles most of the complexity.</li>
<li><strong>Embedded checkout.</strong> The customer enters their mobile money number on your site and approves a prompt on their phone. A smoother experience, with more work on your side.</li>
</ul>
<p>For most small businesses, hosted checkout is the right place to start.</p>

<h2>Step 4: Design for how mobile money actually behaves</h2>
<p>Mobile money is not instant in the way a card payment feels. The customer gets a prompt on their phone, has to enter their PIN, and the confirmation travels back through the network and the provider to your site. That creates situations your website must handle:</p>
<ul>
<li><strong>The customer does not see the prompt.</strong> Show clear instructions and a way to try again.</li>
<li><strong>The confirmation is slow.</strong> Show a “waiting for confirmation” state rather than an error, and keep checking.</li>
<li><strong>The customer closes the page.</strong> The order must still be updated when the confirmation arrives, using the provider’s webhook.</li>
<li><strong>The notification arrives twice.</strong> Your system must not mark the order paid twice or send two deliveries.</li>
</ul>

<h2>Step 5: Never trust the browser alone</h2>
<p>A page saying “payment successful” is not proof of payment. Before you release goods or services, your server should confirm the payment with the provider directly, using the transaction reference. This one rule closes the most common way small sites get tricked into releasing unpaid orders.</p>

<h2>Step 6: Reconcile every day</h2>
<p>Each day, compare the payments your system recorded with the provider’s report. When they disagree, you want to find out the same day, not at the end of the month.</p>

<h2>What about WordPress, Shopify and other platforms?</h2>
<p>Many website platforms have plugins for providers like Paystack, which can be a quick way to start. Check that the plugin is maintained, supports the payment methods you need, and verifies payments on the server. If your checkout is more complex — deposits, subscriptions, split payments or escrow — a custom integration is usually more reliable.</p>

<h2>Need help?</h2>
<p>We built <a href="/work/surepay">SurePay</a>, a mobile-money escrow platform, so we have handled the edge cases above in production. We can add mobile money to your existing site, or build <a href="/services/ecommerce-development">a new online store</a> or <a href="/services/fintech-payment-integration">payment system</a> with it built in. <a href="/start-a-project?service=fintech-payment-integration">Start a project</a> and tell us what you sell and how you want to be paid.</p>
`
  },
  {
    slug: 'website-vs-web-app',
    title: 'Website vs web app: which does your business need?',
    metaTitle: 'Website vs Web App: Which Does Your Business Need?',
    metaDesc: 'The difference between a website and a web app, explained simply, with examples and questions to help you decide what to build.',
    category: 'Development',
    date: '2026-11-03',
    author: 'Maple Journey Technologies',
    excerpt: 'A website tells people about you. A web app lets them do something. Here is how to tell which one you need — and when you need both.',
    cover: '/img/blog-web-vs-app.png',
    body: `
<p>“We need a website” and “we need an app” are often used to mean the same thing. They are not, and the difference affects your budget, timeline and what you get at the end. Here is a simple way to think about it.</p>

<h2>The short version</h2>
<p>A <strong>website</strong> mostly gives people information: who you are, what you offer, how to contact you. A <strong>web app</strong> lets people do something: log in, place an order, manage bookings, track a payment, run part of their business.</p>
<p>Most real projects sit somewhere on a line between the two.</p>

<h2>What counts as a website</h2>
<ul>
<li>A company site with service pages, an about page and a contact form</li>
<li>A portfolio or menu</li>
<li>A blog or news section</li>
<li>Landing pages for ad campaigns</li>
</ul>
<p>The content is the same for everyone. The main jobs are to look trustworthy, load fast, show up on Google and turn visitors into enquiries.</p>

<h2>What counts as a web app</h2>
<ul>
<li>A customer portal where clients log in to see their orders or documents</li>
<li>A booking system with availability, payments and reminders</li>
<li>An internal dashboard your team uses to manage work</li>
<li>A marketplace, payment platform or SaaS product</li>
</ul>
<p>Each user sees something different, data is saved and changed, and the app often connects to other systems such as payment providers or accounting tools.</p>

<h2>Why the difference matters</h2>
<h3>Cost and time</h3>
<p>A web app has more moving parts: user accounts, permissions, a database, business rules, integrations and an admin area. That means more design, more building and more testing than a website of a similar size.</p>
<h3>Security</h3>
<p>Once people log in or pay, security becomes a core requirement: passwords, sessions, access rules, protection against common attacks, and careful handling of personal data.</p>
<h3>Ongoing care</h3>
<p>Websites need updates and hosting. Web apps also need monitoring, backups, bug fixes and new features as your users ask for them. Plan for that from the start.</p>

<h2>Questions that tell you which you need</h2>
<ol>
<li>Will people need to log in?</li>
<li>Will they save, change or submit information beyond a simple contact form?</li>
<li>Does each user need to see something different?</li>
<li>Does it need to take payments with more than a simple checkout?</li>
<li>Does it need to connect to another system?</li>
</ol>
<p>If you answered “no” to all five, you need a website. If you answered “yes” to two or more, you are building a web app — even if it also has website pages.</p>

<h2>When you need both</h2>
<p>Many businesses need a public website for marketing and a web app behind a login for customers or staff. They can be built together, or the website can come first while the app is planned. A common approach is to launch the website quickly to start getting found, then build the app in stages.</p>

<h2>Start small</h2>
<p>If you are unsure, start with the smallest version that proves the idea. For apps, that is often a <a href="/services/product-prototyping">prototype or MVP</a> that does one job well. You learn from real users before spending on the full build.</p>

<h2>Talk it through</h2>
<p>We build both <a href="/services/web-development">websites</a> and <a href="/services/custom-software-development">custom web apps</a>, and we will tell you honestly which one you need. <a href="/start-a-project">Tell us about your project</a> and we will reply with a recommendation.</p>
`
  },
  {
    slug: 'telegram-whatsapp-bots-for-small-business',
    title: 'Telegram and WhatsApp bots for small businesses: a practical guide',
    metaTitle: 'Telegram & WhatsApp Bots for Small Business: A Guide',
    metaDesc: 'What a chat bot can do for a small business, Telegram vs WhatsApp, how ordering and payments work, and how to avoid a bot customers hate.',
    category: 'AI & automation',
    date: '2026-11-17',
    author: 'Maple Journey Technologies',
    excerpt: 'Your customers already live in their chat apps. A bot can answer questions, take orders and accept payments right there. Here is how to do it well.',
    cover: '/img/cover-ultrablaze.png',
    body: `
<p>Many customers would rather send a message than fill in a form or download another app. A chat bot on Telegram or WhatsApp meets them where they already are, and can handle routine questions and orders while your team focuses on everything else.</p>
<p>We built the Telegram ordering bot for <a href="/work/ultra-blaze">Ultra Blaze</a>, a local delivery store, so the advice below comes from a live project.</p>

<h2>What a business bot can do</h2>
<ul>
<li><strong>Answer common questions</strong> — hours, prices, delivery areas, order status.</li>
<li><strong>Show products</strong> — browse categories and items with photos and prices.</li>
<li><strong>Take orders</strong> — build a cart, collect address and delivery details, and confirm.</li>
<li><strong>Take payments</strong> — send a secure payment link or use the platform’s payment features where available.</li>
<li><strong>Send updates</strong> — order confirmed, out for delivery, delivered.</li>
<li><strong>Notify your team</strong> — new orders arrive in a staff chat or dashboard instantly.</li>
<li><strong>Hand over to a human</strong> — when a question is unusual or a customer is unhappy.</li>
</ul>

<h2>Telegram or WhatsApp?</h2>
<p>The best platform is the one your customers already use. Beyond that, the two differ in important ways.</p>
<h3>Telegram</h3>
<ul>
<li>Bots are free to create and quick to launch.</li>
<li>Rich features: buttons, menus, mini apps inside the chat.</li>
<li>Fewer restrictions on what the bot can send.</li>
<li>Usage varies a lot by country and audience.</li>
</ul>
<h3>WhatsApp</h3>
<ul>
<li>Used by a very wide audience in many countries.</li>
<li>Bots run on the WhatsApp Business Platform through Meta or an approved provider, which requires business verification.</li>
<li>Meta charges for some types of conversations, and messages you start (rather than replies) must use pre-approved templates.</li>
<li>Stricter rules on what you can send and when.</li>
</ul>
<p>Pricing and rules change, so check Meta’s current WhatsApp Business Platform pricing before you plan your budget.</p>

<h2>How ordering through a bot works</h2>
<ol>
<li>The customer messages the bot or taps a link from your website or social media.</li>
<li>The bot shows a menu: browse products, track an order, talk to a person.</li>
<li>The customer adds items to a cart using buttons rather than typing.</li>
<li>The bot asks for delivery details and shows a summary with the total.</li>
<li>The customer pays through a secure link or chooses another agreed payment method.</li>
<li>Your team is notified instantly and the customer gets a confirmation.</li>
</ol>

<h2>How to avoid a bot customers hate</h2>
<ul>
<li><strong>Use buttons, not guesswork.</strong> Let people tap options instead of hoping the bot understands free text.</li>
<li><strong>Always offer a person.</strong> A clear “talk to a person” option prevents frustration.</li>
<li><strong>Keep messages short.</strong> One idea per message, especially on small screens.</li>
<li><strong>Confirm everything.</strong> Show the order and total before payment, and confirm after.</li>
<li><strong>Connect it to your real data.</strong> A bot that shows out-of-stock items or wrong prices does more harm than good.</li>
</ul>

<h2>Where AI fits in</h2>
<p>AI can let a bot understand questions written in normal language and answer from your own information, such as your menu or policies. It works best alongside buttons and clear flows, not instead of them, and it needs guardrails so it does not make things up. For many small businesses, a well-designed button-based bot is the right first step, with <a href="/services/ai-chatbots-assistants">AI features</a> added where they clearly help.</p>

<h2>Getting started</h2>
<p>We design and build <a href="/services/chatbots-telegram-whatsapp">Telegram and WhatsApp bots</a> connected to your store, payments and team, and we can build the <a href="/services/ecommerce-development">online store</a> behind them too. <a href="/start-a-project?service=chatbots-telegram-whatsapp">Tell us what you want your bot to do</a>.</p>
`
  },
  {
    slug: 'how-to-brief-a-development-agency',
    title: 'How to brief a development agency (with a free template)',
    metaTitle: 'How to Brief a Development Agency (Free Template)',
    metaDesc: 'What to include in a software or website brief so you get accurate quotes and a better result — with a copy-and-paste template.',
    category: 'Development',
    date: '2026-11-27',
    author: 'Maple Journey Technologies',
    excerpt: 'A clear brief gets you better quotes, fewer surprises and a better product. Here is what to include, plus a template you can copy.',
    cover: '/img/blog-brief.png',
    body: `
<p>The quality of the quotes you receive depends a lot on the quality of your brief. A vague brief gets vague, padded quotes. A clear brief gets accurate prices, sensible timelines and better questions from the teams you talk to.</p>
<p>You do not need technical knowledge to write a good brief. You need to describe your business, your users and what success looks like.</p>

<h2>1. Who you are</h2>
<p>A few sentences about your business: what you do, who your customers are, and where they are. This helps the agency understand the context behind every other decision.</p>

<h2>2. The problem you are solving</h2>
<p>Describe the problem before the solution. “Customers keep calling to ask where their order is” is more useful than “we need an app”. The agency may suggest a simpler or cheaper solution than the one you had in mind.</p>

<h2>3. Who will use it</h2>
<p>List the types of users — customers, staff, admins, partners — and what each needs to do. For example: “Customers browse and order. Staff update order status. The owner sees daily sales.”</p>

<h2>4. Must-haves and nice-to-haves</h2>
<p>Split your features into two lists. Must-haves are what you need to launch. Nice-to-haves can come later. This is the single most useful thing you can do to control cost.</p>

<h2>5. Examples you like (and do not like)</h2>
<p>Share links to sites or apps you like and say what you like about them. Do the same for ones you dislike. This saves hours of back and forth on design.</p>

<h2>6. What exists already</h2>
<p>Do you have a logo, brand colours, content, photos, a domain, an existing site or system, or accounts with payment providers? Anything that already exists affects the scope.</p>

<h2>7. Integrations</h2>
<p>List any systems it must connect to: payment providers, accounting software, a CRM, delivery services, email tools. Integrations are often where hidden complexity lives.</p>

<h2>8. Budget range and timeline</h2>
<p>Many people hide their budget, hoping for a lower quote. In practice, sharing a range lets the agency propose the best solution for what you can spend, rather than guessing. Do the same with timing: is there a real deadline, like a launch event, or is it flexible?</p>

<h2>9. How you will measure success</h2>
<p>What should be different three months after launch? More enquiries, fewer support calls, faster order processing? This helps everyone prioritise.</p>

<h2>10. Who decides</h2>
<p>Name the person who will answer questions and approve work. Projects slow down most when nobody can make a decision.</p>

<h2>Copy-and-paste brief template</h2>
<pre class="brief">PROJECT BRIEF

About us:
[What your business does, who your customers are, where they are]

The problem:
[What is not working today, in plain words]

Users and what they need to do:
- [User type]: [what they need to do]
- [User type]: [what they need to do]

Must-haves for launch:
-
-

Nice-to-haves for later:
-
-

Examples we like (and why):
- [link] – [what we like]

Examples we don't like (and why):
- [link] – [what we don't like]

What we already have:
[Logo, brand, content, domain, existing site/system, accounts]

Systems it must connect to:
[Payments, accounting, CRM, delivery, email...]

Budget range:
[Range]

Timeline:
[Ideal launch date, and whether it is fixed or flexible]

Success looks like:
[What should be different 3 months after launch]

Decision maker:
[Name, role, best way to reach them]</pre>

<h2>What happens next</h2>
<p>Send your brief to two or three teams. Good agencies will come back with questions before they quote — that is a sign they are taking it seriously. Compare not just the price, but how well each team understood your problem.</p>
<p>You can send your brief straight to us through our <a href="/start-a-project">start a project form</a>. We will read it properly, ask the questions that matter, and reply with a clear scope, timeline and price for <a href="/services/custom-software-development">custom software</a>, <a href="/services/web-development">websites</a> or <a href="/services/mobile-app-development">apps</a>.</p>
`
  }
];

posts.sort((a, b) => b.date.localeCompare(a.date));
const readingTime = body => Math.max(1, Math.round(body.replace(/<[^>]+>/g, ' ').split(/\s+/).filter(Boolean).length / 220));
posts.forEach(p => { p.minutes = readingTime(p.body); });

module.exports = { posts, categories };

'use strict';
// Location (market) pages. Each one is written for its own market: no copy is
// shared with the city swapped. These pages describe who we build for, never
// where the company is registered or based.

const locations = [
  {
    slug: 'toronto',
    name: 'Toronto',
    metaTitle: 'Software & Web Development in Toronto | Maple Journey',
    metaDesc: 'Websites, apps, custom software and local SEO for Toronto and GTA businesses. Hours that overlap yours, clear quotes, products we run ourselves.',
    h1: 'Software, web and app development for Toronto businesses',
    intro: 'From a single-location shop in Scarborough to a growing team downtown, Toronto businesses need software that works the way they do. We design, build and run websites, apps and tools for GTA companies, and we help customers find them on Google.',
    context: [
      'Toronto is a crowded market. Whatever you sell, there are a dozen businesses within a few kilometres selling something similar, and customers decide in seconds which one looks trustworthy. A slow site, a clunky booking form or a missing Google Business Profile quietly sends them to someone else.',
      'We focus on the things that move that decision: fast pages, clear service and price information, booking or ordering that works on a phone, and local search done properly, so you show up for “near me” searches in your part of the city, not just your business name.',
      'If you already have a site or app, we can take it over, fix what is broken and keep it running. If you are starting from nothing, we can take you from idea to launch and stay on for support and growth afterwards.'
    ],
    why: [
      ['Your working hours', "We agree working hours that overlap your business day in Eastern Time, so calls and fixes happen while you're at work."],
      ['Local search that counts', 'Google Business Profile, local landing pages, a review-request flow and technical SEO for GTA neighbourhoods and nearby cities.'],
      ['Built for ordering and booking', 'We built and run Ultra Blaze, a delivery store with a Telegram ordering bot, so we know what makes local ordering fast.']
    ],
    services: ['web-development', 'ecommerce-development', 'seo', 'mobile-app-development', 'chatbots-telegram-whatsapp', 'maintenance-support'],
    payments: ['Stripe', 'Square', 'Moneris', 'Apple Pay & Google Pay', 'Interac e-Transfer order flows', 'PayPal'],
    work: ['ultra-blaze'],
    faq: [
      { q: 'Can you help my business rank on Google in Toronto?', a: 'Yes. We set up and optimise your Google Business Profile, build pages for the services and areas you cover, fix technical SEO issues and put a simple review-request flow in place. We report on real numbers from Google Search Console and your profile, not vanity metrics.' },
      { q: 'Do you build booking and ordering for local businesses?', a: 'Yes. We build online booking, ordering with pickup or delivery, and order bots on Telegram or WhatsApp, connected to the payment provider you use.' },
      { q: 'What currency do you quote in?', a: 'Tell us your preferred currency when you start a project and we will confirm it in your quote.' },
      { q: 'Can you take over a site another developer built?', a: 'Usually, yes. We start with a short audit of the code, hosting and access, tell you plainly what we find, and then quote for fixes and ongoing support.' }
    ]
  },
  {
    slug: 'canada',
    name: 'Canada',
    metaTitle: 'Software Development for Canadian Businesses | Maple Journey',
    metaDesc: 'Custom software, web apps, mobile apps and marketing for businesses across Canada. Fixed-price or dedicated-team models, Canadian time zones.',
    h1: 'Software development for Canadian businesses',
    intro: 'We build custom software, web apps and mobile apps for businesses across Canada, from Vancouver to Halifax, and we stay on to host, support and grow what we build.',
    context: [
      'Many Canadian businesses run on a patchwork of spreadsheets, off-the-shelf tools that almost fit, and manual steps that eat hours every week. Custom software is not always the answer, but when the same workaround is costing you time every day, a tool built around your process usually pays for itself.',
      'We start by understanding how your business actually works, then recommend the smallest thing that solves the problem: sometimes an integration between tools you already pay for, sometimes a client portal or internal dashboard, sometimes a full platform.',
      'Canadian customers expect privacy to be handled with care. We build privacy-first: we collect only the data a feature needs, restrict who can see it, and document where it is stored so you can answer your customers’ questions with confidence.'
    ],
    why: [
      ['Canadian time zones', 'We agree overlap hours with your team across Eastern, Central and Pacific time for calls and releases.'],
      ['Two ways to work', 'A fixed-price project with a clear scope, or dedicated developers who work as part of your team month to month.'],
      ['We run what we build', 'Hosting, monitoring, backups and updates are part of the offer, not an afterthought.']
    ],
    services: ['custom-software-development', 'web-development', 'mobile-app-development', 'api-integration', 'ai-automation', 'dedicated-developers'],
    payments: ['Stripe', 'Square', 'Moneris', 'Apple Pay & Google Pay', 'PayPal', 'Subscription billing'],
    work: ['ultra-blaze'],
    faq: [
      { q: 'Do you work with businesses across Canada?', a: 'Yes. We work with clients anywhere in Canada. Most work happens over video calls, shared boards and a weekly demo, so distance makes no difference to the project.' },
      { q: 'Should I hire you for a fixed project or as a dedicated team?', a: 'If you can describe what you need and it has a clear finish line, a fixed-price project is usually best. If your needs change week to week or you have a long roadmap, dedicated developers give you more flexibility.' },
      { q: 'Who owns the code?', a: 'You do. On full payment, the code, designs and content we create for you belong to you, and we hand over access to repositories and hosting accounts.' },
      { q: 'Can you build in French as well as English?', a: 'We can build sites and apps that support more than one language. Tell us which languages you need at the start so we plan for them from the first design.' }
    ]
  },
  {
    slug: 'ghana',
    name: 'Ghana',
    metaTitle: 'Software & Web Development in Ghana | Maple Journey',
    metaDesc: 'Websites, apps and payment systems for Ghanaian businesses, with MTN MoMo, Telecel Cash, AT Money, Paystack and Hubtel built in.',
    h1: 'Software, web and payment development for Ghanaian businesses',
    intro: 'We build websites, apps and payment systems for businesses across Ghana, with mobile money built in from day one, because that is how your customers pay.',
    context: [
      'In Ghana, a website or app that cannot take mobile money loses a large share of its customers at checkout. Card-first platforms built for other markets often treat MoMo as an afterthought, if they support it at all.',
      'We build mobile money in from the start, through providers such as Paystack and Hubtel, and we design for the way people really pay: prompts on the phone, payment confirmations that sometimes arrive late, and customers who want proof that their money went through.',
      'We know this from building our own product. SurePay, our mobile-money escrow platform (in pilot, launching December 2026), holds a buyer’s payment until delivery is confirmed, so we have dealt first-hand with payment callbacks, refunds, disputes and the trust problems of buying from strangers online.'
    ],
    why: [
      ['Mobile money, done properly', 'MTN MoMo, Telecel Cash and AT Money through Paystack or Hubtel, with clear confirmations and reconciliation.'],
      ['Proof we can do it', 'SurePay is our own fintech product, in pilot now and launching in December 2026. Preview it at www.surepayghana.com.'],
      ['For every size of organisation', 'Shops, schools, churches, SMEs, startups and larger companies. The same care for each.']
    ],
    services: ['fintech-payment-integration', 'web-development', 'ecommerce-development', 'mobile-app-development', 'chatbots-telegram-whatsapp', 'seo'],
    payments: ['MTN MoMo', 'Telecel Cash', 'AT Money', 'Paystack', 'Hubtel', 'Visa & Mastercard'],
    work: ['surepay'],
    faq: [
      { q: 'Can my website accept mobile money?', a: 'Yes. We connect your site or app to a payment provider such as Paystack or Hubtel so customers can pay with MTN MoMo, Telecel Cash, AT Money or card, and we set up the confirmations and records you need.' },
      { q: 'Do you work with schools, churches and small businesses?', a: 'Yes. We build fee and donation payments, registration forms, simple management tools and websites for organisations of every size.' },
      { q: 'What currency do you quote in?', a: 'Tell us your preferred currency when you start a project and we will confirm it in your quote.' },
      { q: 'Can you build a WhatsApp bot for my business?', a: 'Yes. We build WhatsApp and Telegram bots that answer common questions, take orders and payments, and hand over to a person when needed.' }
    ]
  },
  {
    slug: 'nigeria',
    name: 'Nigeria',
    metaTitle: 'Software & Fintech Development in Nigeria | Maple Journey',
    metaDesc: 'Web apps, mobile apps and fintech for Nigerian businesses: Paystack, Flutterwave, bank transfer and USSD flows, built for real-world networks.',
    h1: 'Software and fintech development for Nigerian businesses',
    intro: 'We build web apps, mobile apps and payment products for Nigerian businesses, designed for local payment methods and for customers on patchy mobile networks.',
    context: [
      'Nigeria has one of the most active fintech scenes in the world, and customers have high expectations. They compare your checkout with the best apps on their phone, and they leave if a payment hangs or a page takes too long to load on a slow connection.',
      'We build with that in mind: lightweight pages, flows that recover when a connection drops, and payment journeys that confirm clearly whether money moved. We integrate the providers your customers already trust, such as Paystack and Flutterwave, and support bank transfer and USSD flows where they make sense.',
      'Our own escrow product, SurePay, taught us how to handle the hard parts of payments, and we bring that experience to every payment project.'
    ],
    why: [
      ['West African payments experience', 'We have built and run a live mobile-money escrow product, not just read the documentation.'],
      ['Built for real networks', 'Fast, light pages and payment flows that recover when the connection drops.'],
      ['Ready to scale', 'Clean architecture, monitoring and dedicated developers when your volume grows.']
    ],
    services: ['fintech-payment-integration', 'custom-software-development', 'mobile-app-development', 'api-integration', 'cloud-hosting-devops', 'dedicated-developers'],
    payments: ['Paystack', 'Flutterwave', 'Bank transfer', 'USSD flows', 'Visa, Mastercard & Verve', 'Virtual accounts'],
    work: ['surepay'],
    faq: [
      { q: 'Can you build on Paystack or Flutterwave?', a: 'Yes. We integrate payments, transfers, subscriptions and webhooks with Paystack and Flutterwave, including the reconciliation and admin tools your team needs.' },
      { q: 'Do you build for users on slow networks?', a: 'Yes. We keep pages light, cache what we can, and design payment and form flows that recover cleanly if a connection drops halfway.' },
      { q: 'Can you help us scale an existing fintech product?', a: 'Yes. We start with a review of your code, infrastructure and payment flows, then propose fixes and improvements in order of risk and value.' },
      { q: 'What currency do you quote in?', a: 'Tell us your preferred currency when you start a project and we will confirm it in your quote.' }
    ]
  },
  {
    slug: 'usa',
    name: 'United States',
    metaTitle: 'Software Development for US Businesses | Maple Journey',
    metaDesc: 'A development partner for US companies: custom software, web and mobile apps, AI automation and dedicated developers, with hours that overlap yours.',
    h1: 'Your software development partner for US businesses',
    intro: 'We build custom software, web and mobile apps and AI automation for US companies, as a fixed-price project or as dedicated developers who join your team.',
    context: [
      'US companies usually need one of two things: they need something built and want a partner who will own it end to end, or they need more development capacity without the cost and delay of hiring.',
      'For projects, we agree a clear scope, timeline and price before any build starts, then show working software every week so there are no surprises at the end. For capacity, our dedicated developers join your stand-ups, work in your tools and follow your process.',
      'Either way, you get one point of contact, written updates you can forward to your stakeholders, and code that belongs to you.'
    ],
    why: [
      ['Overlapping hours', "We agree overlap hours with your team, whether you're on Eastern, Central or Pacific time."],
      ['Clear contracts', 'Written scope, NDAs on request, and IP that transfers to you on payment.'],
      ['Flexible models', 'Fixed-price projects, monthly retainers or dedicated developers.']
    ],
    services: ['custom-software-development', 'web-development', 'mobile-app-development', 'ai-automation', 'ai-chatbots-assistants', 'dedicated-developers'],
    payments: ['Stripe', 'Square', 'PayPal', 'Apple Pay & Google Pay', 'ACH via Stripe', 'Subscription billing'],
    work: ['surepay', 'ultra-blaze'],
    faq: [
      { q: 'Will you sign an NDA?', a: 'Yes. We are happy to sign a mutual NDA before you share details of your project.' },
      { q: 'How do we communicate during a project?', a: 'You get a single point of contact, a shared board showing what is in progress, a weekly demo of working software and a written update you can share with your team.' },
      { q: 'Who owns the IP?', a: 'You do. On full payment, all code, designs and content created for you transfer to you, and we hand over every account and repository.' },
      { q: 'What currency do you quote in?', a: 'Tell us your preferred currency when you start a project and we will confirm it in your quote.' }
    ]
  },
  {
    slug: 'uk',
    name: 'United Kingdom',
    metaTitle: 'Software Development for UK Businesses | Maple Journey',
    metaDesc: 'Custom software, web apps, e-commerce and dedicated developers for UK businesses, with UK working-hours overlap and privacy-first builds.',
    h1: 'Software development for UK businesses',
    intro: 'We build custom software, web apps and e-commerce for UK businesses, and we take over existing projects that need a reliable team to keep them moving.',
    context: [
      'Many UK projects start with an existing product: a platform built by a freelancer who moved on, an agency that became too expensive, or an in-house project that stalled. We are comfortable picking these up.',
      'We begin with a short audit of the code, hosting and access. You get a plain-English report of what is working, what is risky and what we would fix first, so you can decide what to do next with full information.',
      'For new builds, we follow the same route as every project: discover, plan, design, build in short sprints with weekly demos, launch, and support. We build privacy-first, collecting only the data a feature needs and documenting where it lives.'
    ],
    why: [
      ['UK hours overlap', 'We agree overlap hours with UK business hours at the start, so calls, updates and releases happen during your day.'],
      ['Takeovers welcome', 'A short audit, an honest report, then a plan. No lock-in.'],
      ['Privacy-first builds', 'Minimal data collection, access controls and clear records of where data is stored.']
    ],
    services: ['custom-software-development', 'web-development', 'ecommerce-development', 'maintenance-support', 'ui-ux-design', 'dedicated-developers'],
    payments: ['Stripe', 'PayPal', 'Apple Pay & Google Pay', 'Direct Debit via GoCardless', 'Open Banking via providers', 'Subscription billing'],
    work: ['ultra-blaze', 'surepay'],
    faq: [
      { q: 'Can you take over a project another team built?', a: 'Yes. We start with a short audit, give you an honest written report and a prioritised plan, and then quote for the work.' },
      { q: 'Do you work UK hours?', a: 'We agree overlap hours with UK business hours at the start, so calls, updates and releases happen during your day.' },
      { q: 'How do you handle personal data?', a: 'We build privacy-first: we collect only what each feature needs, restrict access, and document where data is stored. If you have specific compliance requirements, tell us at the start and we will plan for them.' },
      { q: 'What currency do you quote in?', a: 'Tell us your preferred currency when you start a project and we will confirm it in your quote.' }
    ]
  },
  {
    slug: 'kenya',
    name: 'Kenya',
    metaTitle: 'Software, App & M-Pesa Development in Kenya | Maple Journey',
    metaDesc: 'Web apps, mobile apps and M-Pesa payment integrations for Kenyan businesses, built for mobile-first customers and Kenya’s data protection rules.',
    h1: 'Software, app and M-Pesa development for Kenyan businesses',
    intro: 'We build websites, web apps, mobile apps and payment flows for Kenyan businesses, with M-Pesa at the centre of checkout because that is how your customers pay.',
    context: [
      'In Kenya, a checkout without M-Pesa is a checkout most customers will leave. We build payment journeys around it: the customer confirms an STK push prompt on their phone, your system waits for the confirmation, and both sides see clearly whether the money arrived.',
      'We can integrate directly with Safaricom’s Daraja API, or through a payment provider such as Paystack or Flutterwave when you also want cards and other wallets in one place. Paybill and Till numbers, payouts to customers and suppliers, and clear receipts are all part of the build.',
      'Kenya’s Data Protection Act, 2019 sets rules for how you collect and keep customer data, overseen by the Office of the Data Protection Commissioner. We design forms, storage and consent with it in mind, and we work in hours that overlap with East Africa Time.'
    ],
    why: [
      ['Mobile money experience', 'We built and run a live mobile-money product, so we know what customers expect when they pay from their phone.'],
      ['Mobile-first by default', 'Light pages and apps that work well on everyday Android phones and mobile data.'],
      ['Privacy built in', 'Consent, data storage and access designed with Kenya’s Data Protection Act in mind.']
    ],
    services: ['fintech-payment-integration', 'web-development', 'mobile-app-development', 'ecommerce-development', 'chatbots-telegram-whatsapp', 'seo'],
    payments: ['M-Pesa (STK push)', 'Paybill & Till numbers', 'Airtel Money', 'Paystack', 'Flutterwave', 'Visa & Mastercard'],
    work: ['surepay'],
    faq: [
      { q: 'Can you integrate M-Pesa into our website or app?', a: 'Yes. We set up M-Pesa payments with STK push so customers approve on their phone, plus confirmations and receipts. We can connect directly through Safaricom’s Daraja API or through a payment provider.' },
      { q: 'Do you build WhatsApp ordering for Kenyan businesses?', a: 'Yes. Many Kenyan customers prefer to order by chat. We build WhatsApp and Telegram ordering bots that connect to your store and payments.' },
      { q: 'How do you handle customer data?', a: 'We collect only what you need, store it securely and design consent into your forms, with Kenya’s Data Protection Act, 2019 in mind. We recommend you confirm your own obligations with a local adviser.' },
      { q: 'Which time zone do you work in?', a: 'We agree working hours that overlap with East Africa Time at the start of the project, so calls and updates happen during your day.' }
    ]
  },
  {
    slug: 'south-africa',
    name: 'South Africa',
    metaTitle: 'Web & E-commerce Development in South Africa | Maple Journey',
    metaDesc: 'Websites, web apps and online stores for South African businesses, with instant EFT, card and QR payments, built with POPIA in mind.',
    h1: 'Web, app and e-commerce development for South African businesses',
    intro: 'We build websites, online stores, web apps and mobile apps for South African businesses, with the payment methods your customers already use and privacy designed in from day one.',
    context: [
      'South African shoppers pay in more ways than most markets: cards, instant EFT straight from their bank, QR codes and mobile wallets. We build checkouts that offer the right mix for your customers, through providers such as Paystack, PayFast, Yoco or Ozow.',
      'The Protection of Personal Information Act (POPIA) governs how you collect, use and keep customer data, enforced by the Information Regulator. We design forms, consent, storage and access with POPIA in mind, so your site does not create problems you have to fix later.',
      'Load-shedding and data costs make speed matter. We keep pages light and fast, and build apps that save progress and recover cleanly if a connection drops. We work in hours that overlap with South African time.'
    ],
    why: [
      ['Payments that convert', 'Cards, instant EFT and QR payments in one checkout, so fewer customers leave at the last step.'],
      ['Privacy by design', 'Consent and data handling planned around POPIA from the first wireframe.'],
      ['Fast on any connection', 'Light pages and resilient apps for customers on mobile data.']
    ],
    services: ['ecommerce-development', 'web-development', 'mobile-app-development', 'fintech-payment-integration', 'seo', 'ppc-advertising'],
    payments: ['Card payments', 'Instant EFT', 'QR code payments', 'Paystack', 'PayFast', 'Yoco', 'Ozow'],
    work: ['ultra-blaze', 'surepay'],
    faq: [
      { q: 'Can you add instant EFT to our online store?', a: 'Yes. We can offer instant EFT alongside cards and QR payments through providers such as Ozow, PayFast or Paystack, depending on what suits your business and fees.' },
      { q: 'Is our website POPIA compliant?', a: 'We design forms, consent, storage and access with POPIA in mind and can review an existing site for common gaps. Final compliance is your responsibility, so we recommend confirming it with a legal adviser.' },
      { q: 'Can you move our store from another platform?', a: 'Yes. We migrate products, customers and orders from platforms like WooCommerce or Shopify, and set up redirects so you keep your Google rankings.' },
      { q: 'What currency do you quote in?', a: 'Tell us your preferred currency when you start a project and we will confirm it in your quote.' }
    ]
  },
  {
    slug: 'europe',
    name: 'Europe',
    metaTitle: 'Software & Web Development for Europe | Maple Journey',
    metaDesc: 'Websites, web apps and online stores for European businesses: local payment methods, GDPR-minded data handling and accessible design.',
    h1: 'Software and web development for European businesses',
    intro: 'We design and build websites, web apps, online stores and mobile apps for businesses across Europe, with the local payment methods, privacy standards and accessibility your customers expect.',
    context: [
      'European customers expect to pay the way they do at home: cards and Apple Pay or Google Pay, SEPA bank payments, and local methods such as iDEAL in the Netherlands or Bancontact in Belgium. We build checkouts with providers such as Stripe or Mollie that show each customer the right options.',
      'GDPR shapes how you collect consent, store data and respond to requests. We build privacy into your forms, analytics and admin tools, including cookie consent that loads tracking only after a visitor agrees.',
      'Since 28 June 2025 the European Accessibility Act has applied to many online shops and services, including checkout and payment steps. We design and test for accessibility from the start, using the WCAG guidelines the standard is based on, so your site works for every customer.'
    ],
    why: [
      ['Local payment methods', 'Cards, wallets, SEPA and country favourites like iDEAL and Bancontact in one checkout.'],
      ['Privacy and consent', 'GDPR-minded forms, analytics and cookie consent built in, not bolted on.'],
      ['Accessible by design', 'Built and tested against WCAG guidelines, the basis of the European Accessibility Act.']
    ],
    services: ['web-development', 'ecommerce-development', 'custom-software-development', 'ui-ux-design', 'dedicated-developers', 'seo'],
    payments: ['Visa & Mastercard', 'Apple Pay & Google Pay', 'SEPA payments', 'iDEAL', 'Bancontact', 'Stripe', 'Mollie'],
    work: ['ultra-blaze', 'surepay'],
    faq: [
      { q: 'Can you add local European payment methods?', a: 'Yes. Through providers such as Stripe or Mollie we can offer cards, wallets, SEPA payments and local methods like iDEAL and Bancontact, shown to each customer based on their country.' },
      { q: 'Do you build GDPR-friendly websites?', a: 'Yes. We build consent, data minimisation and secure storage into your site and admin tools, and we only load analytics after visitors agree. Confirm your legal obligations with your own adviser.' },
      { q: 'Does our site need to meet the European Accessibility Act?', a: 'Many online shops and services in the EU are in scope. We design and test against WCAG guidelines and can audit your current site for accessibility issues.' },
      { q: 'Which time zone do you work in?', a: 'We agree working hours that overlap with your time zone at the start of the project, so calls and updates happen during your day.' }
    ]
  }
];

module.exports = { locations };

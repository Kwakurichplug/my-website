'use strict';
// Company facts come from environment variables so nothing is invented.
// Anything not set is simply hidden on the site.
const env = process.env;

const company = {
  name: 'Maple Journey Technologies',
  short: 'Maple Journey',
  siteUrl: (env.SITE_URL || 'http://localhost:3000').replace(/\/$/, ''),
  email: env.COMPANY_EMAIL || '',
  whatsapp: (env.COMPANY_WHATSAPP || '').replace(/[^0-9]/g, ''), // digits with country code
  whatsappDisplay: env.COMPANY_WHATSAPP_DISPLAY || env.COMPANY_WHATSAPP || '',
  hours: env.BUSINESS_HOURS || '',
  bookingUrl: env.BOOKING_URL || '',
  replyPromise: env.REPLY_PROMISE || "We reply with clear next steps, usually within one business day.",
  socials: {
    linkedin: env.SOCIAL_LINKEDIN || '',
    instagram: env.SOCIAL_INSTAGRAM || '',
    tiktok: env.SOCIAL_TIKTOK || '',
    x: env.SOCIAL_X || '',
    facebook: env.SOCIAL_FACEBOOK || '',
    youtube: env.SOCIAL_YOUTUBE || '',
    telegram: env.SOCIAL_TELEGRAM || ''
  },
  gaId: env.GA_ID || ''
};

// The parent company. Maple Journey Technologies is its tech side.
const parent = {
  name: 'MAPLE JOURNEY INTERNATIONAL LTD',
  short: 'Maple Journey International',
  line: 'The parent company behind Maple Journey Technologies and every product we build and run.',
  companies: [
    { name: 'Maple Journey Technologies', role: 'Software, apps, AI and marketing', text: 'Our tech company. It builds websites, apps, payments and AI for businesses worldwide, and runs the group\'s own products.', href: '/', label: 'maplejourney.tech' },
    { name: 'Journey Visa Hub', role: 'Immigration help', text: 'Our immigration assistant app, starting with Canadian visitor visas for Ghanaians.', soon: true }
  ]
};

const groups = [
  { id: 'build', name: 'Build', line: 'Software, apps and platforms that work on day one and keep working as you grow.', card: 'Custom software, websites, mobile apps, e-commerce, payments, APIs and bots.' },
  { id: 'design', name: 'Design', line: 'Clear interfaces and strong brands, agreed with you before we write code.', card: 'UI/UX, branding and prototypes people understand at first glance.' },
  { id: 'ai', name: 'AI & Automation', line: 'Practical AI that answers customers, handles routine work and creates content.', card: 'Chatbots, assistants and automations that save your team hours.' },
  { id: 'grow', name: 'Grow', line: 'Marketing that brings in customers you can measure, not just likes.', card: 'SEO, social media, paid ads and content that bring in customers.' },
  { id: 'run', name: 'Run', line: 'Hosting, updates and people to keep your product fast, safe and moving.', card: 'Hosting, maintenance and dedicated developers to keep you moving.' }
];

const stops = [
  { name: 'Discover', line: 'We learn your goals, your users, your budget and your deadline.', what: 'A call (or WhatsApp chat) about your business, your users, budget and deadline. We ask the hard questions early.', get: 'A short written summary of what we heard' },
  { name: 'Plan', line: 'We turn ideas into a clear scope and price.', what: 'We define features, choose the right technology, and split the work into milestones.', get: 'A proposal with scope, timeline and a fixed quote (or monthly rate)' },
  { name: 'Design', line: 'You see it before we build it.', what: "Wireframes, then full designs. You review and we revise until it's right.", get: 'Approved designs you can click through' },
  { name: 'Build', line: 'Short sprints with weekly demos.', what: 'Development in 1–2 week sprints, with a working staging link you can test any time.', get: 'A weekly demo and progress update' },
  { name: 'Launch', line: 'We test, deploy and go live with you.', what: 'Testing on real devices, security checks, deployment, domain and analytics set-up.', get: 'Your live product and handover: code, accounts, docs' },
  { name: 'Support', line: 'We keep it fast, safe and growing.', what: 'Fixes, updates, hosting, and marketing to grow your users.', get: 'An optional care plan or retainer' }
];

const industries = [
  { name: 'Fintech & payments', items: ['Mobile-money and card payments', 'Escrow and wallets', 'Payment APIs and dashboards', 'KYC-ready onboarding flows'], work: 'surepay' },
  { name: 'E-commerce & delivery', items: ['Online stores', 'Ordering bots on Telegram and WhatsApp', 'Delivery tracking', 'Inventory and order dashboards'], work: 'ultra-blaze' },
  { name: 'HR & recruitment', items: ['Job boards and hiring platforms', 'Applicant tracking', 'Candidate portals'] },
  { name: 'Legal & immigration', items: ['Firm websites', 'Secure client portals', 'Document upload and case tracking'] },
  { name: 'Travel & logistics', items: ['Booking sites', 'Document and request bots', 'Fleet and dispatch tools'] },
  { name: 'Education & e-learning', items: ['School websites', 'Learning platforms', 'Fee payments', 'Student portals'] },
  { name: 'Health & wellness', items: ['Clinic websites', 'Appointment booking', 'Patient portals, privacy first'] },
  { name: 'Real estate', items: ['Listing sites', 'Lead capture', 'Agent dashboards'] },
  { name: 'Media & entertainment', items: ['Streaming and content platforms', 'Creator tools', 'Fan apps'] },
  { name: 'Government & NGOs', items: ['Public portals', 'Application and registration portals', 'Reporting dashboards'] },
  { name: 'Startups', items: ['MVPs', 'Pitch-ready prototypes', 'Scaling from first users to growth'] }
];

const whys = [
  { t: 'We build fintech ourselves.', d: "Mobile money, escrow and payment APIs aren't theory to us. Our own product runs on them." },
  { t: 'One team, start to finish.', d: 'Strategy, design, development, launch and marketing under one roof. One point of contact.' },
  { t: 'Your hours, agreed upfront.', d: 'We agree overlap hours with you at the start, so calls, updates and fixes happen during your working day.' },
  { t: 'You own everything.', d: 'Your code, your accounts, your data. We hand over cleanly, every time.' }
];

const models = [
  { t: 'Fixed-price project', d: 'Clear scope, fixed quote, agreed milestones. Best for defined builds.' },
  { t: 'Monthly retainer', d: 'Ongoing design, development or marketing for a set monthly fee.' },
  { t: 'Dedicated developer', d: 'A developer from our team who works in your tools, on your product, month to month.' },
  { t: 'White-label for agencies', d: 'We build under your brand. Your client never needs to know.', href: '/agencies' }
];

// Tech stack, grouped. Drawn from the service pages (services.json); JavaScript, Dart and
// PHP are the languages behind React/Node, Flutter and Laravel/WordPress.
const techStack = [
  { name: 'Languages', items: ['TypeScript', 'JavaScript', 'Python', 'Dart', 'PHP'] },
  { name: 'Web & front-end', items: ['React', 'Next.js', 'Tailwind CSS', 'WordPress', 'Shopify', 'WooCommerce'] },
  { name: 'Mobile', items: ['Flutter', 'React Native', 'Swift', 'Kotlin', 'Firebase'] },
  { name: 'Back-end & data', items: ['Node.js', 'Laravel', 'PostgreSQL', 'MongoDB', 'Redis', 'Supabase', 'GraphQL'] },
  { name: 'Cloud & DevOps', items: ['AWS', 'Google Cloud', 'Railway', 'Vercel', 'Cloudflare', 'Docker', 'GitHub Actions'] },
  { name: 'Payments', items: ['Stripe', 'Paystack', 'Flutterwave', 'MTN MoMo', 'Telecel Cash', 'Hubtel'] },
  { name: 'AI, bots & automation', items: ['OpenAI', 'Anthropic Claude', 'LangChain', 'Telegram Bot API', 'WhatsApp Cloud API', 'n8n', 'Make', 'Zapier'] },
  { name: 'Design', items: ['Figma', 'Adobe Photoshop', 'Adobe Illustrator', 'Canva'] },
  { name: 'Marketing & analytics', items: ['Google Ads', 'Meta Ads', 'TikTok Ads', 'Google Analytics 4', 'Google Search Console', 'Semrush'] }
];
const tech = [...new Set(techStack.flatMap(g => g.items))];

const team = [
  { name: 'Elvis Asamoah Edusei', role: env.ROLE_ELVIS || '' },
  { name: 'Jeffery Nana Poku', role: env.ROLE_JEFFERY || '' },
  { name: 'Mishel Okrah Nketia', role: env.ROLE_MISHEL || '' }
];

const work = [
  {
    slug: 'surepay', name: 'SurePay', kind: 'Our product', url: 'https://surepayghana.com', cover: '/img/work/surepay-og.jpg', shots: { desktop: '/img/work/surepay-desktop.jpg', mobile: '/img/work/surepay-mobile.jpg' }, cursor: { x: 19, y: 57 }, status: { bg: '#FFFFFF', ink: '#14161A' },
    pilot: 'Pilot · Launching December 2026', linkLabel: 'Preview the pilot',
    summary: 'Our mobile-money escrow platform, now in its pilot phase and launching in December 2026. It holds the buyer\'s payment until delivery is confirmed, so buyers and sellers can trade with confidence.',
    tags: ['Pilot project', 'Fintech & payments', 'Payments integration', 'Ghana'],
    industry: 'Fintech & payments', platform: 'Web app', country: 'Ghana',
    services: ['fintech-payment-integration', 'custom-software-development', 'web-development'],
    metaTitle: 'SurePay Pilot | Mobile Money Escrow, Launching December 2026 | Maple Journey',
    metaDesc: "SurePay is our mobile-money escrow platform, in pilot now and launching in December 2026. It holds a buyer's payment until delivery is confirmed.",
    challenge: 'Online buying and selling between strangers is risky. Buyers fear paying and receiving nothing; sellers fear sending goods and not being paid. Mobile money is the most common way to pay, but it offers no protection on its own.',
    built: 'A trusted middle step. The buyer pays into SurePay with mobile money, the money is held safely, and it is released to the seller only when the buyer confirms delivery. SurePay is running as a pilot now, and the public launch is planned for December 2026.',
    features: ['Transaction creation and sharing', 'Mobile-money payments in and out', 'Held-funds status for both sides', 'Delivery confirmation and release', 'Dispute handling', 'Notifications', 'Admin dashboard'],
    stack: (env.STACK_SUREPAY || '').split(',').map(s => s.trim()).filter(Boolean)
  },
  {
    slug: 'ultra-blaze', name: 'Ultra Blaze', kind: 'Our product', url: 'https://ultrablaze.store', cover: '/img/work/ultrablaze-og.jpg', shots: { desktop: '/img/work/ultrablaze-desktop.jpg', mobile: '/img/work/ultrablaze-mobile.jpg' }, cursor: { x: 16, y: 74 }, status: { bg: '#D74F03', ink: '#FFFFFF' },
    summary: 'A GTA delivery store with its own Telegram ordering bot. Customers order on the site or in chat, and it comes to their door.',
    tags: ['E-commerce & delivery', 'Online store', 'Telegram bot', 'Canada'],
    industry: 'E-commerce & delivery', platform: 'Online store + Telegram bot', country: 'Canada',
    services: ['ecommerce-development', 'chatbots-telegram-whatsapp', 'branding-logo-design'],
    metaTitle: 'Ultra Blaze | Delivery Store & Telegram Bot | Maple Journey',
    metaDesc: 'How we built Ultra Blaze, a GTA door-to-door delivery store with checkout, order tracking and a Telegram ordering bot.',
    challenge: 'Delivery customers want to order in under a minute, from the app they already use, pay without friction and know exactly when their order will arrive. The store team needs every order in one place, not spread across DMs.',
    built: 'One store with two ways in: a fast website with checkout, and a Telegram bot that lets regulars reorder without leaving the chat. Both feed the same order dashboard, so nothing gets missed.',
    features: ['Online store with product catalogue and checkout', 'Telegram bot for browsing and ordering in chat', 'Order notifications for the store team', 'Admin dashboard for products and orders', 'Order tracking for customers', 'Brand identity and logo'],
    stack: (env.STACK_ULTRABLAZE || '').split(',').map(s => s.trim()).filter(Boolean)
  },
  {
    slug: 'opustack-pay', name: 'OpusTack Pay', url: 'https://opustack-pay-production.up.railway.app', kind: 'Our product', cover: '/img/work/opustack-desktop.jpg', shots: { desktop: '/img/work/opustack-desktop.jpg', mobile: '/img/work/opustack-mobile.jpg' }, cursor: { x: 9, y: 79 }, status: { bg: '#FFFFFF', ink: '#14161A' },
    summary: 'Our mobile-money payments service for Ghana. A business sends a payment link, the customer approves the MoMo prompt on their phone, and the money lands in the business\'s balance.',
    tags: ['Our product', 'Fintech & payments', 'Payment links & API', 'Ghana'],
    industry: 'Fintech & payments', platform: 'Web app + payments API', country: 'Ghana',
    services: ['fintech-payment-integration', 'api-integration', 'web-development'],
    metaTitle: 'OpusTack Pay | Mobile Money Payment Links & API | Maple Journey',
    metaDesc: 'OpusTack Pay lets businesses in Ghana take MTN MoMo, Telecel Cash and AirtelTigo Money through payment links or an API, with daily payouts.',
    challenge: 'Small businesses in Ghana sell on WhatsApp and Instagram, and developers build apps that need to take mobile money. Both need a simple way to get paid on the customer\'s phone, without a website or months of paperwork.',
    built: 'A payments service with two ways in. Shops create a payment link from their phone and share it anywhere. Developers call one API and the customer gets the MoMo prompt. Payments only show as paid once the network confirms them.',
    features: ['Payment links with a fixed or open amount', 'MTN MoMo, Telecel Cash and AirtelTigo Money', 'Payments API with free test mode', 'Signed webhooks when a payment succeeds', 'Daily payouts to MoMo or bank', 'Dashboard showing who paid and when'],
    stack: []
  },
  {
    slug: 'phaseline-global', name: 'Phaseline Global', url: 'https://phaseline-site-production.up.railway.app', domain: 'phaselineglobalcom.com', kind: 'Client project', cover: '/img/work/phaseline-desktop.jpg', shots: { desktop: '/img/work/phaseline-desktop.jpg', mobile: '/img/work/phaseline-mobile.jpg' }, cursor: { x: 10, y: 79 }, status: { bg: '#0B0D12', ink: '#FFFFFF' },
    summary: 'A booking website for a Toronto mobile car detailing business, with clear package prices, an instant price calculator and day-and-time booking.',
    tags: ['Client project', 'Local services', 'Website & booking', 'Canada'],
    industry: 'Automotive services', platform: 'Website with booking', country: 'Canada',
    services: ['web-development', 'seo', 'ui-ux-design'],
    metaTitle: 'Phaseline Global | Mobile Car Detailing Website | Maple Journey',
    metaDesc: 'How we built the Phaseline Global website: package prices, an instant price calculator and booking for a Toronto mobile car detailer.',
    challenge: 'A mobile detailer wins work when people can see a fair price and book a time in under a minute, from their phone, without calling around.',
    built: 'A fast site that shows every package and price up front, works out a starting price in seconds, and lets customers pick a day and arrival time. Area pages help it get found across Toronto.',
    features: ['Package and price cards for every vehicle size', 'Instant price calculator with add-ons', 'Day and arrival-time booking form', 'Call and Book buttons fixed on phones', 'Service and area pages for search'],
    stack: []
  },
  {
    slug: 'flocker', name: 'Flocker', url: 'https://web-production-74543cf0.up.railway.app', kind: 'Client project', cover: '/img/work/flocker-desktop.jpg', shots: { desktop: '/img/work/flocker-desktop.jpg', mobile: '/img/work/flocker-mobile.jpg' }, cursor: { x: 41, y: 59 }, status: { bg: '#0E0D0D', ink: '#FFFFFF' },
    summary: 'A portfolio and booking site for black-and-grey tattoo artist Flocker, with a turning wall of his work, short tattoo clips and a three-step booking form.',
    tags: ['Client project', 'Creative & portfolio', 'Website & booking'],
    industry: 'Tattoo art', platform: 'Portfolio website with booking',
    services: ['web-development', 'ui-ux-design', 'content-video-ads'],
    metaTitle: 'Flocker | Tattoo Artist Website | Maple Journey',
    metaDesc: 'How we built a motion website for tattoo artist Flocker: a turning wall of work, tattoo clips and three-step booking.',
    challenge: 'A tattoo artist is chosen on the strength of his work. Flocker needed a page that shows his pieces the way they look in person and turns that interest into bookings.',
    built: 'A dark, motion-led site. His name draws itself in, his work turns around a phone playing the making-of clip, and a three-step form takes bookings for his studio, home visits or online designs.',
    features: ['Animated opening with his signature', 'Turning wall of finished work', 'Swipeable tattoo clips', 'Stencil-to-skin process section', 'Three-step booking form', 'Built to run smoothly on phones'],
    stack: []
  },
  {
    slug: 'journey-visa-hub', name: 'Journey Visa Hub', url: 'https://web-app-production-cb4ca62d.up.railway.app', domain: 'journeyvisahub.com', kind: 'Our product', soon: true, pilot: 'Coming soon · Early access open', linkLabel: 'Preview the app', cover: '/img/work/jvh-desktop.jpg', shots: { desktop: '/img/work/jvh-desktop.jpg', mobile: '/img/work/jvh-mobile.jpg' }, cursor: { x: 9, y: 78 }, status: { bg: '#FFFFFF', ink: '#14161A' },
    summary: 'Our visa and study-abroad app for people applying from Ghana, starting with Canadian visitor visas. One profile from your phone becomes a complete, honest file, with every document checked by a person.',
    tags: ['Coming soon', 'Legal & immigration', 'Web app', 'Ghana'],
    industry: 'Legal & immigration', platform: 'Web app', country: 'Ghana',
    services: ['custom-software-development', 'web-development', 'ai-chatbots-assistants'],
    metaTitle: 'Journey Visa Hub | Visa Applications from Ghana, Coming Soon | Maple Journey',
    metaDesc: 'Journey Visa Hub is our visa and study-abroad app for people applying from Ghana, starting with Canadian visitor visas. Coming soon.',
    challenge: 'Visa applicants from Ghana are most often refused for weak ties to home, unclear money and an unclear purpose. Most people build their file from forum lists and guesswork, and many are misled by people who promise a visa.',
    built: 'An app that turns one profile into a complete file: a checklist made for the trip, letters drafted from the applicant\'s own answers, documents checked by a person, and a screen-by-screen guide to the official website. Canada comes first, then the UK, USA and Australia.',
    features: ['A document checklist made for each trip', 'Every document checked by a person', 'Purpose letter and travel plan from your own answers', 'Phone photos turned into clean PDFs', 'Questions answered with links to official pages', 'Mobile money payments'],
    stack: []
  }
];

const services = require('./services.json');

module.exports = { company, parent, groups, stops, industries, whys, models, tech, techStack, team, work, services };

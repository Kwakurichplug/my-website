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
  addressGhana: env.ADDRESS_GHANA || '',
  addressCanada: env.ADDRESS_CANADA || '',
  regNo: env.REGISTRATION_NUMBER || '',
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

const groups = [
  { id: 'build', name: 'Build', line: 'Software, apps and platforms that work on day one and keep working as you grow.', card: 'Custom software, websites, mobile apps, e-commerce, payments, APIs and bots.' },
  { id: 'design', name: 'Design', line: 'Clear interfaces and strong brands, tested with real users before we write code.', card: 'UI/UX, branding and prototypes people understand at first glance.' },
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
  { name: 'Government & NGOs', items: ['Public portals', 'Records and ID systems', 'Reporting dashboards'] },
  { name: 'Startups', items: ['MVPs', 'Pitch-ready prototypes', 'Scaling from first users to growth'] }
];

const whys = [
  { t: 'We build fintech ourselves.', d: "Mobile money, escrow and payment APIs aren't theory to us — our own products run on them." },
  { t: 'One team, start to finish.', d: 'Strategy, design, development, launch and marketing under one roof. One point of contact.' },
  { t: 'Global team, your hours.', d: 'We work across time zones, so we overlap with clients in Africa, Europe and North America.' },
  { t: 'You own everything.', d: 'Your code, your accounts, your data. We hand over cleanly, every time.' }
];

const models = [
  { t: 'Fixed-price project', d: 'Clear scope, fixed quote, agreed milestones. Best for defined builds.' },
  { t: 'Monthly retainer', d: 'Ongoing design, development or marketing for a set monthly fee.' },
  { t: 'Dedicated developer', d: 'A full-time developer from our team, working as part of yours.' },
  { t: 'White-label for agencies', d: 'We build under your brand. Your client never needs to know.', href: '/agencies' }
];

// Tech stack, grouped. Drawn from the service pages (services.json); JavaScript, Dart and
// PHP are the languages behind React/Node, Flutter and Laravel/WordPress; Redis runs SurePay.
const techStack = [
  { name: 'Languages', items: ['TypeScript', 'JavaScript', 'Python', 'Swift', 'Kotlin', 'Dart', 'PHP'] },
  { name: 'Web & front-end', items: ['React', 'Next.js', 'Tailwind CSS', 'WordPress', 'Shopify', 'WooCommerce'] },
  { name: 'Mobile', items: ['Flutter', 'React Native', 'Swift', 'Kotlin', 'Firebase'] },
  { name: 'Back-end & data', items: ['Node.js', 'Python', 'Laravel', 'PostgreSQL', 'MongoDB', 'Redis', 'Supabase', 'GraphQL'] },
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
    slug: 'surepay', name: 'SurePay', url: 'https://surepayghana.com', cover: '/img/work/surepay-og.jpg', shots: { desktop: '/img/work/surepay-desktop.jpg', mobile: '/img/work/surepay-mobile.jpg' },
    summary: 'A mobile-money escrow platform that holds the buyer\'s payment until delivery is confirmed — so buyers and sellers can trade with confidence.',
    tags: ['Fintech & payments', 'Web app', 'Payments integration', 'Ghana'],
    industry: 'Fintech & payments', platform: 'Web app', country: 'Ghana',
    services: ['fintech-payment-integration', 'custom-software-development', 'web-development'],
    metaTitle: 'SurePay Case Study | Mobile Money Escrow App | Maple Journey',
    metaDesc: "How we built SurePay, a mobile-money escrow platform that holds a buyer's payment until delivery is confirmed.",
    challenge: 'Online buying and selling between strangers is risky. Buyers fear paying and receiving nothing; sellers fear sending goods and not being paid. Mobile money is the most common way to pay, but it offers no protection on its own.',
    built: 'A trusted middle step. The buyer pays into SurePay with mobile money, the money is held safely, and it is released to the seller only when the buyer confirms delivery.',
    features: ['Transaction creation and sharing', 'Mobile-money payments in and out', 'Held-funds status for both sides', 'Delivery confirmation and release', 'Dispute handling', 'Notifications', 'Admin dashboard'],
    stack: (env.STACK_SUREPAY || '').split(',').map(s => s.trim()).filter(Boolean),
    // Components as deployed on Railway (from the live project).
    parts: ['Web app', 'API service', 'MongoDB database', 'Redis', 'Hosted on Railway']
  },
  {
    slug: 'ultra-blaze', name: 'Ultra Blaze', url: 'https://ultrablaze.store', cover: '/img/work/ultrablaze-og.jpg', shots: { desktop: '/img/work/ultrablaze-desktop.jpg', mobile: '/img/work/ultrablaze-mobile.jpg' },
    summary: 'A GTA delivery store with its own Telegram ordering bot — customers order on the site or in chat, and it comes to their door.',
    tags: ['E-commerce & delivery', 'Online store', 'Telegram bot', 'Canada'],
    industry: 'E-commerce & delivery', platform: 'Online store + Telegram bot', country: 'Canada',
    services: ['ecommerce-development', 'chatbots-telegram-whatsapp', 'branding-logo-design'],
    metaTitle: 'Ultra Blaze | Delivery Store & Telegram Bot | Maple Journey',
    metaDesc: 'How we built Ultra Blaze, a GTA door-to-door delivery store with checkout, order tracking and a Telegram ordering bot.',
    challenge: 'A local delivery business lives or dies on speed. Customers want to order in under a minute, from the app they already use, pay without friction and know exactly when their order will arrive. The store team needs every order in one place, not spread across DMs.',
    built: 'One store with two ways in: a fast website with checkout, and a Telegram bot that lets regulars reorder without leaving the chat. Both feed the same order dashboard, so nothing gets missed.',
    features: ['Online store with product catalogue and checkout', 'Telegram bot for browsing and ordering in chat', 'Order notifications for the store team', 'Admin dashboard for products and orders', 'Order tracking for customers', 'Brand identity and logo'],
    stack: (env.STACK_ULTRABLAZE || '').split(',').map(s => s.trim()).filter(Boolean),
    parts: ['Online store', 'Telegram ordering bot', 'Shipping API', 'Stripe checkout service', 'Channel posting service', 'Hosted on Railway']
  }
];

const services = require('./services.json');

module.exports = { company, groups, stops, industries, whys, models, tech, techStack, team, work, services };

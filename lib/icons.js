'use strict';
// Line icons (24px grid, 1.8 stroke), drawn for this site in a Lucide-like style.
const { raw } = require('./html');

const P = {
  code: '<path d="M8 8l-4 4 4 4M16 8l4 4-4 4M13.5 5l-3 14"/>',
  globe: '<circle cx="12" cy="12" r="9"/><path d="M3 12h18M12 3c2.5 2.6 3.8 5.6 3.8 9s-1.3 6.4-3.8 9c-2.5-2.6-3.8-5.6-3.8-9S9.5 5.6 12 3z"/>',
  phone: '<rect x="6.5" y="2.5" width="11" height="19" rx="2.5"/><path d="M10.5 18.5h3"/>',
  cart: '<path d="M3 4h2.2l2.2 11h10.4l2-8H6.3"/><circle cx="9.5" cy="19.5" r="1.4"/><circle cx="17" cy="19.5" r="1.4"/>',
  wallet: '<path d="M4 7.5A2.5 2.5 0 0 1 6.5 5H18v3"/><rect x="3.5" y="7.5" width="17" height="12" rx="2.5"/><path d="M16 13.5h2"/>',
  plug: '<path d="M9 3v5M15 3v5M6.5 8h11v3.5a5.5 5.5 0 0 1-11 0V8zM12 17v4"/>',
  chat: '<path d="M4 5.5h16v10H9.5L5 19.5v-4H4z"/><path d="M8.5 10.5h.01M12 10.5h.01M15.5 10.5h.01"/>',
  pen: '<path d="M4 20l1-4.5L15.5 5a2.1 2.1 0 0 1 3 3L8 18.5 4 20z"/><path d="M13.5 7l3 3"/>',
  palette: '<path d="M12 3a9 9 0 1 0 0 18c1.2 0 1.8-.9 1.4-2-.5-1.2.3-2.5 1.6-2.5H17a4 4 0 0 0 4-4C21 7 17 3 12 3z"/><circle cx="7.5" cy="11" r="1"/><circle cx="10.5" cy="7.5" r="1"/><circle cx="15" cy="8" r="1"/>',
  layers: '<path d="M12 3l9 5-9 5-9-5 9-5z"/><path d="M3 13l9 5 9-5"/>',
  bot: '<rect x="4" y="8" width="16" height="11" rx="3"/><path d="M12 4v4M9 13h.01M15 13h.01M9.5 16.5h5"/>',
  zap: '<path d="M13 3L5 13.5h6L10.5 21 19 10.5h-6L13 3z"/>',
  image: '<rect x="3.5" y="4.5" width="17" height="15" rx="2.5"/><circle cx="9" cy="10" r="1.8"/><path d="M20.5 16l-5-5-8.5 8.5"/>',
  search: '<circle cx="11" cy="11" r="6.5"/><path d="M20 20l-4.3-4.3"/>',
  megaphone: '<path d="M4 10v4h3l7 4.5V5.5L7 10H4z"/><path d="M17.5 9a4 4 0 0 1 0 6"/>',
  target: '<circle cx="12" cy="12" r="8.5"/><circle cx="12" cy="12" r="5"/><circle cx="12" cy="12" r="1.5"/>',
  video: '<rect x="3" y="6" width="13" height="12" rx="2.5"/><path d="M16 10.5l5-3v9l-5-3"/>',
  cloud: '<path d="M7 18.5a4.5 4.5 0 0 1-.6-9 6 6 0 0 1 11.6 1.5 3.8 3.8 0 0 1-.5 7.5H7z"/>',
  wrench: '<path d="M14.5 6.5a4 4 0 0 0 5 5L12 19a2.1 2.1 0 0 1-3-3l7.5-7.5a4 4 0 0 1-2-2z"/>',
  users: '<circle cx="9" cy="8.5" r="3.5"/><path d="M2.5 20a6.5 6.5 0 0 1 13 0"/><path d="M16 5.2a3.3 3.3 0 0 1 0 6.6M18 14.2a6 6 0 0 1 3.5 5.8"/>',
  shield: '<path d="M12 3l7.5 3v5.5c0 4.5-3.2 8-7.5 9.5-4.3-1.5-7.5-5-7.5-9.5V6L12 3z"/><path d="M8.8 12l2.2 2.2 4.2-4.4"/>',
  truck: '<path d="M2.5 6.5h11v9h-11zM13.5 9.5h4l3 3v3h-7"/><circle cx="7" cy="17.5" r="1.8"/><circle cx="17" cy="17.5" r="1.8"/>',
  briefcase: '<rect x="3" y="7" width="18" height="12.5" rx="2.5"/><path d="M8.5 7V5.5A1.5 1.5 0 0 1 10 4h4a1.5 1.5 0 0 1 1.5 1.5V7M3 12.5h18"/>',
  scale: '<path d="M12 4v16M7 20h10M5 7h14M5 7l-3 6a3 3 0 0 0 6 0L5 7zM19 7l-3 6a3 3 0 0 0 6 0l-3-6z"/>',
  plane: '<path d="M10.5 13.5L3 11l1.5-1.5 8 .5 4.5-5a2 2 0 0 1 3 3l-5 4.5.5 8L14 22l-2.5-7.5-3 3V20L7 18.5 5.5 17H4l3-3"/>',
  book: '<path d="M4 5.5A2.5 2.5 0 0 1 6.5 3H20v15H6.5A2.5 2.5 0 0 0 4 20.5v-15z"/><path d="M4 20.5A2.5 2.5 0 0 0 6.5 21H20"/>',
  heart: '<path d="M12 20s-7.5-4.5-7.5-10A4.3 4.3 0 0 1 12 7.5 4.3 4.3 0 0 1 19.5 10c0 5.5-7.5 10-7.5 10z"/><path d="M8 12h2l1-2 2 4 1-2h2"/>',
  home: '<path d="M3.5 11L12 4l8.5 7"/><path d="M5.5 9.5V20h13V9.5M10 20v-5.5h4V20"/>',
  play: '<rect x="3" y="4.5" width="18" height="15" rx="3"/><path d="M10 9l5 3-5 3V9z"/>',
  landmark: '<path d="M3 9.5L12 4l9 5.5M4.5 20h15M6 10v7.5M10 10v7.5M14 10v7.5M18 10v7.5"/>',
  rocket: '<path d="M12 15l-3-3c1.5-5 4.5-8 10-9-1 5.5-4 8.5-9 10"/><path d="M9 12l-4 .5L3 15l4.5.5M12 15l-.5 4 2.5 2 .5-4.5M14.5 8.5h.01M5.5 18.5L4 20"/>',
  check: '<path d="M5 12.5l4.5 4.5L19 7.5"/>',
  clock: '<circle cx="12" cy="12" r="8.5"/><path d="M12 7.5V12l3 2"/>',
  key: '<circle cx="8" cy="15" r="4"/><path d="M11 12l8.5-8.5M16 7l2.5 2.5M14 9l2 2"/>',
  repeat: '<path d="M4 11V9.5A3.5 3.5 0 0 1 7.5 6H19l-3-3M20 13v1.5a3.5 3.5 0 0 1-3.5 3.5H5l3 3"/>',
  user: '<circle cx="12" cy="8.5" r="4"/><path d="M4.5 20.5a7.5 7.5 0 0 1 15 0"/>',
  handshake: '<path d="M2.5 11l4-4 4 1.5 3-1.5 4 1 4 4M6.5 7v7.5L11 18.5a1.4 1.4 0 0 0 2-2l1 1a1.4 1.4 0 0 0 2-2l.5.5a1.4 1.4 0 0 0 2-2l-4-4"/>',
  compass: '<circle cx="12" cy="12" r="8.5"/><path d="M15.5 8.5l-2 5-5 2 2-5 5-2z"/>',
  clipboard: '<rect x="5" y="4.5" width="14" height="16.5" rx="2.5"/><path d="M9 4.5V3h6v1.5M8.5 11h7M8.5 15h5"/>',
  monitor: '<rect x="2.5" y="4" width="19" height="13" rx="2.5"/><path d="M8.5 21h7M12 17v4"/>',
  hammer: '<path d="M14 7.5L4.5 17a2 2 0 0 0 2.5 2.5L16.5 10"/><path d="M12 5.5l2-2 6.5 6.5-2 2-1.5-1.5-2 2-3-3 2-2L12 5.5z"/>',
  send: '<path d="M21 3L10 14M21 3l-6.5 18-4.5-7-7-4.5L21 3z"/>',
  lifebuoy: '<circle cx="12" cy="12" r="8.5"/><circle cx="12" cy="12" r="3.5"/><path d="M6 6l3.5 3.5M14.5 14.5L18 18M18 6l-3.5 3.5M9.5 14.5L6 18"/>',
  map: '<path d="M12 21s-6.5-6-6.5-11a6.5 6.5 0 0 1 13 0c0 5-6.5 11-6.5 11z"/><circle cx="12" cy="10" r="2.3"/>'
};

const SERVICE = {
  'custom-software-development': 'code', 'web-development': 'globe', 'mobile-app-development': 'phone', 'ecommerce-development': 'cart',
  'fintech-payment-integration': 'wallet', 'api-integration': 'plug', 'chatbots-telegram-whatsapp': 'chat', 'ui-ux-design': 'pen',
  'branding-logo-design': 'palette', 'product-prototyping': 'layers', 'ai-chatbots-assistants': 'bot', 'ai-automation': 'zap',
  'ai-content-product-photos': 'image', 'seo': 'search', 'social-media-marketing': 'megaphone', 'ppc-advertising': 'target',
  'content-video-ads': 'video', 'cloud-hosting-devops': 'cloud', 'maintenance-support': 'wrench', 'dedicated-developers': 'users'
};
const GROUP = { build: 'code', design: 'pen', ai: 'bot', grow: 'megaphone', run: 'cloud' };
const INDUSTRY = {
  'Fintech & payments': 'wallet', 'E-commerce & delivery': 'truck', 'HR & recruitment': 'briefcase', 'Legal & immigration': 'scale',
  'Travel & logistics': 'plane', 'Education & e-learning': 'book', 'Health & wellness': 'heart', 'Real estate': 'home',
  'Media & entertainment': 'play', 'Government & NGOs': 'landmark', 'Startups': 'rocket'
};
const STOP = { Discover: 'compass', Plan: 'clipboard', Design: 'pen', Build: 'hammer', Launch: 'rocket', Support: 'lifebuoy' };

// tone: red | green | gold | ink
function icon(name, { tone = 'red', size = 22, badge = true } = {}) {
  const svg = `<svg width="${size}" height="${size}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${P[name] || P.check}</svg>`;
  return raw(badge ? `<span class="ico ico-${tone}">${svg}</span>` : svg);
}

module.exports = { icon, SERVICE, GROUP, INDUSTRY, STOP };

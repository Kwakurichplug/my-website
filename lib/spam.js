'use strict';
// Spam filter for website forms. Catches the common scams sent to every small business:
// "submit your site to Google", SEO and backlink offers, domain-expiry scares, and senders
// pretending to be us from lookalike domains. Caught enquiries are kept (in Spam, for the
// owner to check) but never alert the team or get an automatic reply.
const OUR = 'maplejourney';

const PHRASES = [
  [/google'?s? (search )?index|search index(ing)?|index(ed)? (on|by|in) google/i, 'search-index offer'],
  [/(submit|add|register|list|include)\s+(your\s+)?(web)?site\b.*(search|google|engines?|directory|director(y|ies))/i, 'site-submission offer'],
  [/search engine (registration|submission)|submit to search engines/i, 'search-engine registration offer'],
  [/\bback-?links?\b|guest post|link building|domain authority|\bDA\s?\d{2}\b/i, 'SEO / backlink offer'],
  [/(first|1st|top) page of google|rank (#|number )?1|page one (of|on) google|boost your (seo|ranking)/i, 'ranking promise'],
  [/domain\b[^\n]{0,50}\b(will expire|has expired|is expiring|expires (soon|today|on)|expiration notice)|domain (registration|renewal) notice/i, 'domain-expiry scare'],
  [/\b(crypto|bitcoin|forex|casino|viagra|cialis|loan offer|investment opportunity)\b/i, 'unrelated promotion'],
  [/\b(whatsapp|telegram) me at\b|\bunsubscribe\b.*\breply\b/i, 'bulk-mail wording'],
];
const SPAM_LINKS = /(addwebsite\.pro|searchregister|submitsite|seo-?services?\.|webrank|domainregistr|siteindexer|google-?index)/i;

function check(lead) {
  const reasons = [];
  const email = String(lead.email || '').toLowerCase();
  const domain = email.split('@')[1] || '';
  const text = [lead.name, lead.company, lead.description, lead.existing_url, lead.files_link].filter(Boolean).join('\n');
  // Pretending to be us: an address on a lookalike of our domain.
  if (domain.includes(OUR) && !/^(www\.)?maplejourney\.tech$/.test(domain)) reasons.push(`sent from a lookalike address (${domain})`);
  for (const [re, why] of PHRASES) if (re.test(text)) reasons.push(why);
  if (SPAM_LINKS.test(text)) reasons.push('links to a known spam site');
  // Our own website address written in their message alongside a link elsewhere: classic pitch.
  const links = (text.match(/https?:\/\/[^\s]+|\b[a-z0-9-]+\.(pro|xyz|top|click|link|online|site|info|biz)\b/gi) || []).filter(u => !u.includes(OUR));
  if (/maplejourney\.tech/i.test(text) && links.length) reasons.push('pitches our own site with an outside link');
  if (links.length >= 3) reasons.push('many links');
  const strong = reasons.some(r => /lookalike|known spam site/.test(r));
  return { spam: strong || reasons.length >= 2, reasons };
}

module.exports = { check };

'use strict';
// Privacy-friendly site analytics: no cookies, no IP addresses stored, no third parties.
// Each visitor gets an anonymous code that changes every day (a hash of a secret, the date,
// their network address and browser), which is enough to count unique visitors per day and
// nothing more. Team members signed in to the portal and known bots are never counted.
const crypto = require('crypto');

const BOTS = /bot|crawl|spider|slurp|headless|lighthouse|pagespeed|preview|facebookexternalhit|embedly|monitor|uptime|python|curl|wget|httpclient|axios|node-fetch/i;
const isBot = ua => !ua || BOTS.test(ua);

function visitorCode(ip, ua) {
  const day = new Date().toISOString().slice(0, 10);
  return crypto.createHash('sha256').update(`${process.env.SESSION_SECRET || 'mj'}|${day}|${ip}|${ua}`).digest('hex').slice(0, 16);
}
function device(ua) { return /iPad|Tablet|PlayBook|Silk|(Android(?!.*Mobile))/i.test(ua) ? 'Tablet' : /Mobi|iPhone|iPod|Android/i.test(ua) ? 'Phone' : 'Computer'; }
function browser(ua) {
  return /Edg\//.test(ua) ? 'Edge' : /SamsungBrowser/.test(ua) ? 'Samsung' : /OPR\/|Opera/.test(ua) ? 'Opera' : /Firefox\//.test(ua) ? 'Firefox'
    : /CriOS|Chrome\//.test(ua) ? 'Chrome' : /Safari\//.test(ua) ? 'Safari' : 'Other';
}
// Region from the browser's language setting (e.g. en-GH → Ghana). An approximation, labelled as such.
let names = null;
function region(acceptLanguage) {
  const m = String(acceptLanguage || '').match(/^[a-z]{2,3}-([A-Z]{2})\b/i);
  if (!m) return '';
  try { names = names || new Intl.DisplayNames(['en'], { type: 'region' }); return names.of(m[1].toUpperCase()) || ''; } catch { return m[1].toUpperCase(); }
}
// Where the visit came from: an ad campaign, a known site, or typed in / bookmarked.
function source({ ref, utm_source, utm_medium, first, host }) {
  const u = String(utm_source || '').toLowerCase(), med = String(utm_medium || '').toLowerCase();
  const paid = /paid|cpc|ads?$|social_paid|ppc/.test(med);
  const named = s => /google/.test(s) ? 'Google' : /bing/.test(s) ? 'Bing' : /instagram|^ig$/.test(s) ? 'Instagram' : /facebook|^fb$|^meta$/.test(s) ? (s === 'meta' ? 'Meta (Facebook / Instagram)' : 'Facebook')
    : /tiktok/.test(s) ? 'TikTok' : /linkedin|lnkd/.test(s) ? 'LinkedIn' : /^t\.co$|twitter|^x\.com$|^x$/.test(s) ? 'X (Twitter)' : /whatsapp|wa\.me/.test(s) ? 'WhatsApp'
    : /chatgpt|openai|perplexity|claude|gemini|copilot/.test(s) ? 'AI assistants' : /youtube|youtu\.be/.test(s) ? 'YouTube' : /duckduckgo/.test(s) ? 'DuckDuckGo' : '';
  if (u) return (named(u) || u.slice(0, 40)) + (paid ? ' · ad' : '');
  if (!first) return '';
  let h = ''; try { h = new URL(ref).hostname.replace(/^www\./, '').toLowerCase(); } catch { }
  if (!h) return 'Direct (typed or bookmarked)';
  if (host && (h === host.replace(/^www\./, '') || h.endsWith('railway.app'))) return '';
  return named(h) || h.slice(0, 60);
}
const cleanPath = p => { const s = String(p || '/').split(/[?#]/)[0].replace(/[^\w\-/.~%]/g, '').slice(0, 160); return s.startsWith('/') ? s : '/' + s; };

module.exports = { isBot, visitorCode, device, browser, region, source, cleanPath };

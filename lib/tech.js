'use strict';
// Maps a technology label (as written in content) to a brand logo or a fallback line icon.
const ICONS = require('./tech-icons');
const { raw, esc } = require('./html');

// First match wins. Patterns are tested against the lower-cased label.
const RULES = [
  [/momo|mtn|telecel|at money|hubtel|paystack|flutterwave|m-pesa|airtel money|paybill|instant eft|^eft|qr code|ideal|bancontact|sepa|mollie|yoco|payfast|ozow|card payments|visa|mastercard|apple pay|bank transfer|ussd|virtual accounts/, 'l-wallet'], 
  [/react native/, 'react'], [/next\.?js/, 'nextdotjs'], [/^react/, 'react'], [/typescript/, 'typescript'], [/javascript/, 'javascript'],
  [/node/, 'nodedotjs'], [/python/, 'python'], [/swift/, 'swift'], [/kotlin/, 'kotlin'], [/dart/, 'dart'], [/php/, 'php'], [/laravel/, 'laravel'],
  [/supabase/, 'supabase'], [/postgres/, 'postgresql'], [/mongo/, 'mongodb'], [/redis/, 'redis'], [/firebase/, 'firebase'], [/graphql/, 'graphql'],
  [/aws|amazon/, 'amazonwebservices'], [/google cloud/, 'googlecloud'], [/railway/, 'railway'], [/vercel/, 'vercel'], [/cloudflare/, 'cloudflare'],
  [/docker/, 'docker'], [/github/, 'githubactions'], [/tailwind/, 'tailwindcss'], [/woocommerce/, 'woocommerce'], [/wordpress/, 'wordpress'],
  [/shopify/, 'shopify'], [/medusa/, 'medusa'], [/flutter/, 'flutter'], [/stripe/, 'stripe'], [/telegram/, 'telegram'], [/whatsapp/, 'whatsapp'],
  [/openai/, 'openai'], [/anthropic|claude/, 'claude'], [/langchain/, 'langchain'], [/n8n/, 'n8n'], [/^make$/, 'make'], [/zapier/, 'zapier'],
  [/figma|figjam/, 'figma'], [/canva/, 'canva'], [/photoshop/, 'adobephotoshop'], [/illustrator/, 'adobeillustrator'], [/premiere/, 'adobepremierepro'],
  [/after effects/, 'adobeaftereffects'], [/maze/, 'maze'], [/google ads/, 'googleads'], [/meta|facebook ads/, 'meta'], [/tiktok/, 'tiktok'],
  [/linkedin/, 'linkedin'], [/analytics|ga4/, 'googleanalytics'], [/tag manager/, 'googletagmanager'], [/search console/, 'googlesearchconsole'],
  [/semrush|ahrefs/, 'semrush'], [/pagespeed/, 'pagespeedinsights'], [/instagram/, 'instagram'], [/facebook/, 'facebook'], [/youtube shorts/, 'youtubeshorts'],
  [/youtube/, 'youtube'], [/^x$/, 'x'], [/openapi/, 'openapiinitiative'], [/google workspace/, 'google'],
  // no official logo available: neutral line icons
  [/webhook/, 'l-webhook'], [/queue/, 'l-list-ordered'], [/^rest/, 'l-braces'],
  [/oauth/, 'l-key-round'], [/headless cms/, 'l-layout-template'], [/rag|vector/, 'l-database'], [/image generation/, 'l-image'], [/photo app/, 'l-camera'],
  [/voice/, 'l-mic'], [/capcut/, 'l-scissors'], [/idempotent/, 'l-repeat'], [/front-end/, 'l-monitor'], [/back-end/, 'l-server'], [/full-stack/, 'l-layers'],
  [/mobile dev/, 'l-smartphone'], [/designer/, 'l-pen-tool'], [/qa/, 'l-bug'], [/devops/, 'l-infinity'], [/marketer/, 'l-megaphone'], [/screaming frog/, 'l-search'],
  [/lottie/, 'l-sparkles'], [/custom pipelines/, 'l-workflow']
];

const keyFor = label => { const l = String(label).toLowerCase(); const r = RULES.find(([re]) => re.test(l)); return r ? r[1] : 'l-code-xml'; };

const fs = require('fs');
const path = require('path');
const dataUri = src => 'data:image/svg+xml;base64,' + fs.readFileSync(path.join(__dirname, '..', 'public', src)).toString('base64');

// inline: embed colour logos as data URIs (for the PDF, which has no web server).
function logo(label, size = 16, { inline = false } = {}) {
  const ic = ICONS[keyFor(label)];
  if (!ic) return '';
  if (ic.k === 'img') return `<img class="tlogo" src="${inline ? dataUri(ic.src) : ic.src}" width="${size}" height="${size}" alt="" loading="lazy" decoding="async">`;
  return ic.k === 'f'
    ? `<svg class="tlogo" width="${size}" height="${size}" viewBox="0 0 24 24" fill="${ic.c}" aria-hidden="true"><path d="${ic.d}"/></svg>`
    : `<svg class="tlogo" width="${size}" height="${size}" viewBox="0 0 24 24" fill="none" stroke="${ic.c}" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${ic.d}</svg>`;
}
const techChip = (label, extra = '') => raw(`<span class="chip tchip"${extra}>${logo(label)}<span>${esc(label)}</span></span>`);

module.exports = { techChip, logo, keyFor };

'use strict';
// Social profile badges with official brand marks (Simple Icons, CC0).
const ICONS = require('./social-icons');
const { raw, esc } = require('./html');
const ORDER = ['linkedin', 'instagram', 'tiktok', 'x', 'facebook', 'youtube', 'telegram'];
const svg = (k, size = 18, fill = 'currentColor') => `<svg width="${size}" height="${size}" viewBox="0 0 24 24" fill="${fill}" aria-hidden="true"><path d="${ICONS[k].d}"/></svg>`;
// [{key, name, url, hex}] for every social link that is set
const list = socials => ORDER.filter(k => socials[k]).map(k => ({ key: k, name: ICONS[k].name, url: socials[k], hex: ICONS[k].hex }));
const badges = (socials, cls = 'social-badges') => {
  const l = list(socials);
  return l.length ? raw(`<div class="${cls}">${l.map(s => `<a class="sbadge" href="${esc(s.url)}" rel="noopener" target="_blank" aria-label="${esc(s.name)}" style="--brand:${s.hex}">${svg(s.key)}</a>`).join('')}</div>`) : '';
};
module.exports = { svg, list, badges, ICONS };

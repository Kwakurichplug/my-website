'use strict';
// <picture> with responsive WebP sources (made by scripts/build-images.py) and the
// original JPEG as fallback. Falls back to a plain <img> if no WebP copies exist.
const fs = require('fs');
const path = require('path');
const { esc } = require('./html');
const PUB = path.join(__dirname, '..', 'public');
const variants = src => [390, 640, 800, 1200].map(w => ({ w, url: src.replace(/\.jpg$/, `-${w}.webp`) })).filter(v => fs.existsSync(path.join(PUB, v.url)));
const memo = {};
function picture(src, { alt = '', width, height, sizes = '100vw', attrs = '' } = {}) {
  const vs = memo[src] || (memo[src] = variants(src));
  const img = `<img src="${src}" alt="${esc(alt)}" width="${width}" height="${height}"${attrs ? ' ' + attrs : ''}>`;
  if (!vs.length) return img;
  return `<picture><source type="image/webp" srcset="${vs.map(v => `${v.url} ${v.w}w`).join(', ')}" sizes="${sizes}">${img}</picture>`;
}
module.exports = { picture };

'use strict';
// Rewrites the icon shapes in lib/icons.js from lucide-static (dev dependency).
// Run after adding an icon key here:  node scripts/sync-icons.js
const fs = require('fs');
const path = require('path');
const ROOT = path.join(__dirname, '..');
const M = { code:'code-xml', globe:'globe', phone:'smartphone', cart:'shopping-cart', wallet:'wallet', plug:'plug', chat:'message-circle', pen:'pen-tool', palette:'palette', layers:'layers', bot:'bot', zap:'zap', image:'image', search:'search', megaphone:'megaphone', target:'target', video:'video', cloud:'cloud', wrench:'wrench', users:'users', shield:'shield-check', truck:'truck', briefcase:'briefcase', scale:'scale', plane:'plane', book:'graduation-cap', heart:'heart-pulse', home:'house', play:'clapperboard', landmark:'landmark', rocket:'rocket', check:'check', clock:'clock', key:'key-round', repeat:'repeat', user:'user-round', handshake:'handshake', compass:'compass', clipboard:'clipboard-list', monitor:'monitor', hammer:'hammer', send:'send', lifebuoy:'life-buoy', map:'map-pin' };
const inner = n => fs.readFileSync(path.join(ROOT, 'node_modules/lucide-static/icons', n + '.svg'), 'utf8').replace(/<!--[\s\S]*?-->/, '').replace(/^[\s\S]*?<svg[^>]*>/, '').replace(/<\/svg>[\s\S]*$/, '').split('\n').map(s => s.trim()).filter(Boolean).join('').replace(/ \/>/g, '/>');
const file = path.join(ROOT, 'lib/icons.js');
const src = fs.readFileSync(file, 'utf8');
const body = Object.entries(M).map(([k, n]) => `  ${k}: '${inner(n)}'`).join(',\n');
fs.writeFileSync(file, src.replace(/const P = \{[\s\S]*?\n\};/, `const P = {\n${body}\n};`));
console.log('synced', Object.keys(M).length, 'icons');

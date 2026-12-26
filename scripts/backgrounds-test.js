'use strict';
// The photo backgrounds: every one in the list has its pictures, is light enough for a phone, and gives safe markup.
const fs = require('fs'), path = require('path'), { bg, LIST } = require('../lib/bg');
let bad = 0; const ok = (c, m) => { if (!c) { bad++; console.log('FAIL', m); } };
for (const b of LIST) {
  for (const s of b.shape === 'tall' ? ['400', '800'] : ['800', '1344', 'tall-576']) {
    const f = path.join(__dirname, '../public/img/bg', `${b.id}-${s}.webp`), there = fs.existsSync(f);
    ok(there, `${b.id}-${s}.webp is there`); if (there) ok(fs.statSync(f).size < (s === '1344' ? 160e3 : 100e3), `${b.id}-${s}.webp is light`);
  }
  ok(/^#[0-9a-f]{6}$/.test(b.wash) && /^(light|dark)$/.test(b.words) && b.what && b.suits, `${b.id} has its colours and words`);
  ok(!/undefined|\[object/.test(String(bg(b.id))), `${b.id} gives clean markup`);
}
ok(new Set(LIST.map(b => b.id)).size === LIST.length, 'no name twice');
console.log(bad ? `${bad} problems` : `all ${LIST.length} backgrounds are fine`); process.exit(bad ? 1 : 0);

'use strict';
// The page about working with SnapStudio (/snapstudio). SnapStudio is its own company.
//   live: false = the page answers "not found" on the live site. Set true only when the owner says go,
//         and after SnapStudio's admin has okayed its name, its mark and these words.
// What the page says about SnapStudio is only what SnapStudio's own public pages say.
const NY = require('./newyear');
module.exports = {
  path: '/snapstudio',
  live: true, // the owner said go on Dec 26, 2026
  join: require('./picture-guide').join,
  count: NY.PROMO.ownPictures,
  video: '/img/snapstudio/collab.mp4',
  styles: [['lifestyle', 'Lifestyle', 'by a pool, on a wooden deck'], ['luxury', 'Luxury', 'on black marble, with a dark curtain'], ['minimal', 'Minimal', 'on plain sage green'], ['social-ad', 'Social Ad', 'on glowing orange and blue'], ['clean-studio', 'Clean Studio', 'on a clean, light grey ground']],
  pairs: [['bowl', 'Food', 'a bowl of jollof with chicken', 'Lifestyle'], ['phones', 'Gadgets', 'a pair of violet headphones', 'Luxury'], ['cake', 'Cakes', 'a two-layer cake with strawberries', 'Lifestyle'], ['beauty', 'Skincare', 'a jar of cream and a bottle of oil', 'Lifestyle']],
  shops: ['sandal', 'phones', 'cake']
};

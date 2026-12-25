'use strict';
// The guide for the pictures that clients make themselves. The page at /picture-guide and the
// PDF beside it (public/docs/picture-guide.pdf, MJ-ART-084) say the same thing: change both together.
const NY = require('./newyear');
const N = NY.PROMO.ownPictures;

module.exports = {
  path: '/picture-guide',
  pdf: '/docs/picture-guide.pdf',
  pdfName: 'Maple Journey - Picture Guide.pdf',
  join: 'https://www.snap-studio.app/p/maple-journey',
  count: N,
  plan: [[1, '1 first', 'to see how it looks'], [N - 6, `${N - 6} next`, 'for your best sellers'], [5, '5 kept', 'for second tries']],
  bad: [['dark', 'Too dark', 'The same sandals in a dark room'], ['clutter', 'Too much around it', 'The same sandals with boxes, cups and cloth around them'], ['cut', 'Cut off', 'Only half of one sandal is in the photo'], ['blur', 'Shaky', 'The same sandals, blurred because the phone moved']],
  habits: [
    ['camera', 'Wipe the lens', 'A soft, dry cloth takes off the fingerprints that make photos misty.'],
    ['sun', 'Use daylight', 'Stand by a window, or outside in the shade. Turn the flash off.'],
    ['table', 'Clear the table', 'One product on a plain, clean surface, with nothing else in view.'],
    ['frame', 'Show all of it', 'Fit the whole product in, with a little space on every side.'],
    ['target', 'Tap to focus', 'Hold the phone with both hands, tap the product on your screen, then take the photo.'],
    ['hand', 'Leave it as it is', 'No filter, no writing and no screenshot of a photo.']
  ],
  tips: [
    ['bowl', 'Food', 'Freshly plated, on a clean plate, from a little above.'],
    ['cloth', 'Clothes and cloth', 'Iron it first. Hang it up or lay it flat, with the colours showing.'],
    ['sandal', 'Shoes and bags', 'Show the pair, turned a little to the side.'],
    ['beauty', 'Creams and bottles', 'Wipe them clean and turn the label to the front.'],
    ['phones', 'Gadgets', 'Wipe off fingerprints. Move a little until nothing shines.'],
    ['chair', 'Big things', 'Clear the space around it, then step back until it all fits.']
  ],
  styles: [
    ['store', 'Clean Studio', 'Your shop page and price list. A good first choice.'],
    ['smartphone', 'Minimal', 'One product with lots of space around it.'],
    ['sparkles', 'Luxury', 'Perfume, jewellery, gifts and special orders.'],
    ['smile', 'Lifestyle', 'Your product as people use it every day.'],
    ['send', 'Social Ad', 'WhatsApp status, Instagram and flyers.']
  ],
  checks: ['Zoom in. Is the photo sharp?', 'Can you see the whole product?', 'Is it the right product, colour and size?', 'Is it your own photo? If people are in it, did they agree?', 'Have you picked the style you want?'],
  fixes: [
    ['The colour or label is wrong', 'Take a new photo closer up, straight from the front, in daylight.'],
    ['A part is missing', 'Your photo was probably cut off. Step back and show all of it.'],
    ['The background looks strange', 'Clear the table and try Clean Studio or Minimal.'],
    ['It looks soft or misty', 'Wipe the lens, hold still and use a sharper photo.'],
    ['It says you’re already signed in', 'If you’ve joined by our link, go to your Dashboard. If it’s an older account, log out, then join by our link with another email.'],
    ['Your iPhone photo won’t upload', 'In Settings, open Camera, then Formats, and choose Most Compatible. Take the photo again.']
  ]
};

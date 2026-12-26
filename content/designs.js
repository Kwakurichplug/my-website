'use strict';
// Our own ready-made designs. Each one has its own look and can be filled with a real business:
// change the name, words, products, prices and pictures here, the colours and type in public/css/designs.css
// (each design has its own block there), and the opening scene in views/designs.js.
//
//   groups:  which filter buttons show it          suits:    the kinds of business it was made for
//   has:     what is in it, in plain words          sections: the page under the opening scene, in order
//   fits:    the smallest package it works with     fullAdds: what Full House adds to it
//
// Every name, product and price below is a sample.

const GROUPS = [['fashion', 'Fashion'], ['food', 'Food'], ['beauty', 'Beauty'], ['home', 'Home'], ['tech', 'Tech'], ['services', 'Services'], ['profile', 'Business profile']];

const DESIGNS = [
  { id: 'cloth', name: 'Adwoa Cloth House', kind: 'Cloth and fabric', groups: ['fashion'],
    suits: 'Cloth sellers, tailors, seamstresses, school uniforms',
    has: ['Every cloth shown up close', 'Prices by the yard', 'An order button to WhatsApp'],
    fits: 'open-door', fullAdds: 'online payment and an account for each customer',
    h: 'Six yards of something good', s: 'Wax prints, plain cotton and kente, cut while you wait.', b: 'See the cloths',
    sections: [
      { t: 'swatches', h: 'On the table this week', items: [['p0', 'Harvest blocks', 95, 28], ['p1', 'Night circles', 85, 25], ['p2', 'Yellow leaf', 80, 24]], per: 'a yard' },
      { t: 'words', h: 'Not sure how much you need?', p: 'Two yards make a blouse. Four make a dress. Six will do the whole outfit, with a headwrap to match.' }] },

  { id: 'sandal', name: 'Sole & Strap', kind: 'Shoes and sandals', groups: ['fashion'],
    suits: 'Shoes, bags, clothes, watches, caps',
    has: ['The whole page changes with the colour', 'Sizes and stock', 'An order button to WhatsApp'],
    fits: 'open-door', fullAdds: 'online payment and order tracking',
    h: 'Step', s: 'The cross strap', b: 'Pick your size', vars: ['Tan', 'Black', 'Red'],
    sections: [
      { t: 'sizes', h: 'Pick your size', sizes: [37, 38, 39, 40, 41, 42, 43, 44], out: [37, 43], item: 'The cross strap', ghs: 320, cad: 89 },
      { t: 'grid', h: 'All three colours', items: [['sandal-0', 'Cross strap, tan', 320, 89], ['sandal-1', 'Cross strap, black', 320, 89], ['sandal-2', 'Cross strap, red', 340, 95]] }] },

  { id: 'beauty', name: 'Nkuto Skin', kind: 'Skin and hair care', groups: ['beauty'],
    suits: 'Skin care, hair care, perfume, spas',
    has: ['A calm page that lets the product breathe', 'What’s inside each jar', 'A simple routine to follow'],
    fits: 'open-door', fullAdds: 'online payment and repeat orders',
    h: 'Soft, all day', s: 'Shea butter from the north, whipped by hand.', b: 'Shop the set',
    sections: [
      { t: 'steps', h: 'A quiet routine', items: [['Wash', 'Warm water, a soft cloth.'], ['Oil', 'Three drops while your skin is still damp.'], ['Butter', 'A little on your palms, then press it in.']] },
      { t: 'grid', h: 'The set', items: [['beauty-0', 'Butter and oil, together', 210, 64], ['old:soap', 'Shea soap, 3 bars', 60, 18], ['old:candle', 'Honey candle', 85, 26]] }] },

  { id: 'cake', name: 'Sugar Lane Cakes', kind: 'Cakes and pastries', groups: ['food'],
    suits: 'Cakes, pastries, sweets, party trays',
    has: ['A flavour picker', 'Order for a date', 'Your words on the cake'],
    fits: 'open-door', fullAdds: 'deposits paid online',
    h: 'Someone’s birthday is Saturday', s: 'Tell us by Wednesday.', b: 'Choose a flavour', vars: ['Strawberry', 'Vanilla', 'Chocolate'],
    sections: [
      { t: 'cake', h: 'What should it say?' },
      { t: 'menu', h: 'Sizes', items: [['Small, 8 slices', 240, 48], ['Two layers, 20 slices', 480, 96], ['Three layers, 40 slices', 890, 178]] }] },

  { id: 'bowl', name: 'Auntie Esi’s Kitchen', kind: 'Food and catering', groups: ['food'],
    suits: 'Restaurants, chop bars, caterers, juice bars',
    has: ['A menu you can change each morning', 'Pick up or delivery', 'Order for the whole office'],
    fits: 'open-door', fullAdds: 'online payment and a kitchen screen for your staff',
    h: 'Hot by noon', s: 'Cooked this morning. Not yesterday.', b: 'See today’s menu',
    ticker: ['Waakye', 'Jollof', 'Red red', 'Banku and tilapia', 'Fried rice', 'Light soup'],
    sections: [
      { t: 'menu', h: 'Today', items: [['Jollof with chicken', 55, 17], ['Waakye, with everything', 50, 16], ['Red red and plantain', 45, 15], ['Banku and tilapia', 90, 26], ['Light soup, goat', 70, 22]] },
      { t: 'words', h: 'Feeding an office?', p: 'Send us the number of people by nine, and we bring it hot at twelve.' }] },

  { id: 'phones', name: 'Volt Corner', kind: 'Phones and gadgets', groups: ['tech'],
    suits: 'Phones, computers, sound, repairs, solar',
    has: ['A dark stage for one great product', 'Side by side facts', 'Colours you can switch'],
    fits: 'open-door', fullAdds: 'online payment and order tracking',
    h: 'Hear the room go quiet', s: 'Over-ear, 40 hours on one charge.', b: 'Choose a colour', vars: ['Violet', 'Cream', 'Graphite'],
    sections: [
      { t: 'facts', h: 'The short version', items: [['40 h', 'on one charge'], ['10 min', 'for four more hours'], ['250 g', 'light on your head']] },
      { t: 'grid', h: 'Three colours', items: [['phones-0', 'Violet', 820, 209], ['phones-1', 'Cream', 780, 199], ['phones-2', 'Graphite', 780, 199]] }] },

  { id: 'pole', name: 'Fade Room', kind: 'Barbers and salons', groups: ['beauty', 'services'],
    suits: 'Barbers, hair salons, nail shops, lash artists',
    has: ['Pick a cut, a day and a time', 'Prices up front', 'Your hours and a map'],
    fits: 'open-door', fullAdds: 'bookings that fill your calendar by themselves',
    h: 'Next chair is yours', s: 'No waiting on the bench.', b: 'Book a chair',
    sections: [
      { t: 'book', h: 'Book a chair', items: [['Fade', '40 min', 60, 35], ['Cut and beard', '55 min', 90, 50], ['Line up', '15 min', 30, 18], ['Kids’ cut', '30 min', 45, 25]] },
      { t: 'words', h: 'Come as you are', p: 'Bring a picture if you have one. We’ll tell you if it suits you.' }] },

  { id: 'chair', name: 'Oak & Ember', kind: 'Furniture and home', groups: ['home'],
    suits: 'Furniture, interiors, curtains, kitchens, art',
    has: ['A product you can turn with your finger', 'Sizes and materials', 'Ask for a quote'],
    fits: 'warm-welcome', fullAdds: 'made-to-measure orders and deposits online',
    h: 'Sit down. Stay a while.', s: 'Solid wood, made to order.', b: 'See the chair',
    sections: [
      { t: 'turn', h: 'Walk around it', p: 'Drag the chair to turn it.' },
      { t: 'facts', h: 'Made to last', items: [['Wood', 'solid, oiled by hand'], ['Seat', 'deep, with wool cloth'], ['Time', 'made in three weeks']] },
      { t: 'grid', h: 'In the workshop', items: [['chair-0', 'The Ember chair', 2400, 640], ['old:basket', 'Rope basket', 120, 38], ['old:mug', 'Clay mugs, pair', 95, 32]] }] },

  { id: 'plant', name: 'Green Room Plants', kind: 'Plants and flowers', groups: ['home'],
    suits: 'Plants, flowers, farm produce, gifts',
    has: ['Pick the pot', 'How much light and water', 'Delivery by area'],
    fits: 'open-door', fullAdds: 'online payment and delivery slots',
    h: 'Something green for the corner', s: 'Hard to kill. We checked.', b: 'Pick a pot', vars: ['Clay', 'Stone', 'Blue'],
    sections: [
      { t: 'facts', h: 'Easy to keep', items: [['Light', 'near a window'], ['Water', 'once a week'], ['Pets', 'keep it up high']] },
      { t: 'grid', h: 'Choose the pot', items: [['plant-0', 'In clay', 150, 42], ['plant-1', 'In stone', 170, 46], ['plant-2', 'In blue', 170, 46]] }] },

  { id: 'wheel', name: 'Torque Garage', kind: 'Cars and repairs', groups: ['services'],
    suits: 'Mechanics, car wash, tyres, driving schools',
    has: ['Book a service', 'Prices for common jobs', 'A call button that works at the roadside'],
    fits: 'open-door', fullAdds: 'bookings that fill your calendar by themselves',
    h: 'Drop it at eight', s: 'Drive it home at five.', b: 'Book a service',
    sections: [
      { t: 'book', h: 'What does it need?', items: [['Oil and filter', '1 hour', 250, 79], ['Brakes', '3 hours', 600, 240], ['Four tyres fitted', '1 hour', 160, 90], ['Something’s wrong', 'we look first', 100, 60]] },
      { t: 'words', h: 'We ring before we spend', p: 'If we find something else, we call you with the price first. You say yes or no.' }] },

  { id: 'house', name: 'Firm Ground Builders', kind: 'Builders and trades', groups: ['services', 'profile'],
    suits: 'Builders, plumbers, electricians, architects, estate agents',
    has: ['Your services and past jobs', 'A slider that shows the build', 'Ask for a quote'],
    fits: 'open-door', fullAdds: 'a private page where each client follows the job',
    h: 'From bare land to keys', s: 'Homes and small offices, built properly.', b: 'See how we build', vars: ['Ground', 'Walls', 'Home'],
    sections: [
      { t: 'build', h: 'Slide through the build' },
      { t: 'list', h: 'What we do', items: [['New homes', 'From drawing to handover'], ['Extensions', 'A room, a floor, a shopfront'], ['Repairs', 'Roofs, cracks, damp, tiles'], ['Site survey', 'We visit, measure and write it down']] }] },

  { id: 'camera', name: 'Golden Hour Studio', kind: 'Photo, events and creative', groups: ['services', 'profile'],
    suits: 'Photographers, event planners, musicians, artists, coaches',
    has: ['Your work first, big and quiet', 'Packages and prices', 'Ask about a date'],
    fits: 'open-door', fullAdds: 'private galleries your clients sign in to',
    h: 'Hold still', s: 'Weddings, portraits, products.', b: 'Ask about a date',
    sections: [
      { t: 'reel', h: 'Lately' },
      { t: 'menu', h: 'Packages', items: [['Portrait, one hour', 600, 180], ['Products, ten pictures', 900, 260], ['Wedding, full day', 4500, 1400]] }] }
];

const designById = id => DESIGNS.find(d => d.id === id) || null;
module.exports = { DESIGNS, GROUPS, designById };

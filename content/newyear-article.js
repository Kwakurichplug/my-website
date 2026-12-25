'use strict';
// Blog article for shop owners. Prices and dates come from content/newyear.js, so the article
// still reads right the day after the season ends, without anyone touching it.
const NY = require('./newyear');
const m = (o, f) => `${NY.money('ghs', f(o, 'ghs'))} in Ghana or ${NY.money('cad', f(o, 'cad'))} in Canada`;

function offer(now) {
  const P = NY.PROMO, season = NY.inSeason(now), pr = (p, c) => NY.priceOf(p, c, now);
  const [od, ww, fh] = P.packages;
  return `
<h2>How we do it for shops</h2>
<p>We put all of this into one-year packages, so you see one price and nothing is added later for the web address, hosting or care.</p>
<ul>
<li><strong>Open Door, ${m(od, pr)}:</strong> your own website with up to ${od.products} products, a WhatsApp order button, an icon on your customers' phones and a QR code for your counter.</li>
<li><strong>Warm Welcome, ${m(ww, pr)}:</strong> all of that, plus a private page to change your prices, ${ww.pictures} quality pictures and a month of marketing.</li>
<li><strong>Full House, ${m(fh, pr)}:</strong> your own web app, where customers sign in, pay and follow their order, with ${fh.pictures} pictures and ${fh.marketingMonths} months of marketing.</li>
<li><strong>In all three:</strong> ${NY.ownLine()[0].toLowerCase() + NY.ownLine().slice(1)}</li>
</ul>
<div class="callout"><p>${season ? `<strong>These prices are ${P.percent}% off until ${NY.day(P.lastDay)}.</strong> From ${NY.day(NY.dayAfter(P.lastDay), { month: 'long', day: 'numeric' })} they go back to the normal price.` : '<strong>One price, one full year.</strong> Nothing renews by itself.'} You can type your shop's name on <a href="${P.path}">the packages page</a> and see how it would look on a phone.</p></div>
<p>Not sure which one fits? <a href="${P.path}#book">Tell us about your shop</a> and we'll say honestly, even if the answer is that you don't need one yet.</p>
`;
}

const body = now => `
<div class="tldr"><p class="tldr-h">Short answer</p><p>A small shop website usually costs a few thousand cedis in Ghana, or a few hundred to around fifteen hundred dollars in Toronto. The price matters less than what's inside it: who takes the pictures, who looks after the site, and what you pay in year two. Have your prices, hours, photos and logo ready, and you'll get it faster and cheaper.</p></div>

<p>Most shop owners who ask us about a website have two questions: how much, and what do I have to do? Here are straight answers to both.</p>

<h2>Why your shop needs one now</h2>
<p>People check before they come. They want to know if you're open, where you are, what you have and what it costs. If they can't find that, they go to the shop that shows it.</p>
<ul>
<li><strong>It answers while you sleep.</strong> Your hours, prices and directions are there at midnight, without you typing them again.</li>
<li><strong>It's yours.</strong> A social media page can be locked or lose its reach overnight. Your own web address stays with you.</li>
<li><strong>It makes the order easy.</strong> A button that opens WhatsApp with the product already written in saves everyone five messages.</li>
</ul>

<h2>What it costs</h2>
<p>We looked at prices that web companies publish themselves, in December 2026. They change, so treat them as a guide:</p>
<ul>
<li><strong>A small website in Ghana:</strong> about GH₵1,000 to GH₵5,000.</li>
<li><strong>An online shop in Ghana:</strong> about GH₵6,000 to GH₵8,000.</li>
<li><strong>A small website in Toronto:</strong> about CA$300 to CA$1,500.</li>
</ul>
<p>Two prices can look far apart and still buy the same thing, because one leaves things out. That's the part to check.</p>

<h2>The costs people forget</h2>
<ul>
<li><strong>The web address and hosting.</strong> Both are paid every year. Ask if the first year is in the price, and what the second one costs.</li>
<li><strong>Pictures.</strong> Dark photos make good products look cheap. If nobody is doing the pictures, that job is yours.</li>
<li><strong>Changes.</strong> Prices move. Find out if you can change them yourself, or if you pay each time.</li>
<li><strong>Payment fees.</strong> If customers pay online, the payment company takes a small share of each sale.</li>
<li><strong>Telling people.</strong> A website doesn't bring customers on its own. Someone has to post, answer and share it.</li>
</ul>

<h2>What to have ready</h2>
<p>With these in one folder on your phone, most of the waiting disappears:</p>
<ol>
<li>Your shop's name exactly as you write it, and your logo if you have one.</li>
<li>Your address, opening hours, phone number and WhatsApp number.</li>
<li>A list of your products with prices. Twenty good ones beat two hundred rough ones.</li>
<li>Photos of each product, taken by a window in the day, with nothing else in the picture.</li>
<li>Two or three lines about you: how the shop started and what people come back for.</li>
<li>How you deliver, how far, and what it costs.</li>
</ol>

<h2>Five questions to ask before you pay anyone</h2>
<ol>
<li>Will the web address be in my name?</li>
<li>What exactly is in the price, and what isn't?</li>
<li>What do I pay after the first year?</li>
<li>What happens to my site if I stop?</li>
<li>Can I see two sites you built that are open right now?</li>
</ol>
<p>Anyone good will answer all five without blinking. Be careful of anyone who promises sales, or first place on Google. Nobody can promise those.</p>
${offer(now)}`;

module.exports = {
  slug: 'what-a-shop-website-costs-and-what-to-have-ready',
  title: 'What a website for your shop costs, and what to have ready',
  metaTitle: 'What a Shop Website Costs, and What to Have Ready',
  metaDesc: 'What shop owners in Ghana and Canada pay for a website, the costs people forget, a checklist to have ready, and five questions to ask before you pay anyone.',
  category: 'Marketing & SEO',
  date: '2026-12-25',
  author: 'Maple Journey Technologies',
  excerpt: 'How much, and what do I have to do? Straight answers for shop owners, with the costs people forget and a checklist to have ready.',
  cover: '/img/blog/shop-evening.jpg',
  compact: true, // smaller reading size, this article only
  get body() { return body(Date.now()); },
  bodyAt: body
};

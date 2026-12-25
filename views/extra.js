'use strict';
const { techChip } = require('../lib/tech');
const { html, raw } = require('../lib/html');
const { picture } = require('../lib/img');
const { page } = require('./layout');
const S = require('../content/site');
const { locations } = require('../content/locations');
const { posts, categories } = require('../content/blog');
const P = require('./pages');
const { icon, SERVICE } = require('../lib/icons');
const { company, work, services } = S;

const svc = slug => services.find(s => s.slug === slug);
const crumbSchema = items => ({ '@context': 'https://schema.org', '@type': 'BreadcrumbList', itemListElement: items.map((it, i) => ({ '@type': 'ListItem', position: i + 1, name: it[0], item: company.siteUrl + it[1] })) });
const faqSchema = faq => ({ '@context': 'https://schema.org', '@type': 'FAQPage', mainEntity: faq.map(f => ({ '@type': 'Question', name: f.q, acceptedAnswer: { '@type': 'Answer', text: f.a } })) });
const faqBlock = faq => html`<div class="faq">${faq.map(f => html`<details><summary>${f.q}</summary><p>${f.a}</p></details>`)}</div>`;
const fmtDate = d => new Date(d + 'T12:00:00Z').toLocaleDateString('en-GB', { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'UTC' });
const catSlug = c => c.toLowerCase().replace(/&/g, 'and').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');

function miniCase(w) {
  return html`<a class="svc-card" href="/work/${w.slug}"><h3>${w.name}</h3><p>${w.summary}</p><span>Read the case study →</span></a>`;
}

// ---------- Locations ----------
function locationsIndex() {
  const bc = [['Home', '/'], ['Where we work', '/locations']];
  const body = html`
<section class="page-hero"><div class="wrap">
  ${P.crumbs(bc)}
  <h1>We work with clients everywhere</h1>
  <p class="lead">Our team works across time zones and takes on projects from any country. These pages explain how we work with businesses in some of the markets we serve most.</p>
</div></section>
<section class="band"><div class="wrap">
  <div class="grid g3">${locations.map(l => html`<a class="svc-card" href="/locations/${l.slug}">${icon('map', { tone: 'green' })}<h3>${l.name}</h3><p>${l.intro}</p><span>Learn more →</span></a>`)}</div>
  <p class="muted" style="margin-top:32px">Not on the list? We work with clients in any country. <a href="/start-a-project">Tell us about your project</a>.</p>
</div></section>`;
  return page({ title: 'Where We Work | Clients Worldwide | Maple Journey', description: 'Maple Journey Technologies builds software, apps and marketing for clients in Canada, the US, the UK, Ghana, Nigeria and worldwide.', path: '/locations', body, schema: [crumbSchema(bc)] });
}

function locationPage(l) {
  const path = '/locations/' + l.slug;
  const bc = [['Home', '/'], ['Where we work', '/locations'], [l.name, path]];
  const svcs = l.services.map(svc).filter(Boolean);
  const rel = l.work.map(s => work.find(w => w.slug === s)).filter(Boolean);
  const body = html`
<section class="page-hero"><div class="wrap">
  ${P.crumbs(bc)}
  <h1>${l.h1}</h1>
  <p class="lead">${l.intro}</p>
  <div class="btns"><a class="btn btn-primary btn-lg" href="/start-a-project">Start a project</a><a class="btn btn-outline btn-lg" href="/work">See our work</a></div>
</div></section>
<section class="band"><div class="wrap prose">${l.context.map(p => html`<p>${p}</p>`)}</div></section>
<section class="band soft"><div class="wrap">
  <h2 style="margin-bottom:32px">Why businesses in ${l.name} work with us</h2>
  <div class="grid g3">${l.why.map(([t, d], i) => html`<div class="card card-ico">${icon(['map', 'shield', 'rocket'][i], { tone: i === 1 ? 'green' : 'red' })}<h3>${t}</h3><p class="muted">${d}</p></div>`)}</div>
</div></section>
<section class="band"><div class="wrap">
  <div class="sec-head"><h2>Services for ${l.name} businesses</h2><a class="more" href="/services">All services →</a></div>
  <div class="grid g3">${svcs.map(s => html`<a class="svc-card" href="/services/${s.slug}">${icon(SERVICE[s.slug])}<h3>${s.short}</h3><p>${s.intro}</p><span>Learn more →</span></a>`)}</div>
</div></section>
<section class="band soft"><div class="wrap">
  <h2 style="margin-bottom:12px">Payments we can connect</h2>
  <p class="muted" style="margin-bottom:24px">We connect your site or app to the payment methods your customers already use.</p>
  <div class="chips">${l.payments.map(p => techChip(p))}</div>
</div></section>
${rel.length ? html`<section class="band"><div class="wrap"><h2 style="margin-bottom:32px">Related work</h2><div class="grid g2">${rel.map(miniCase)}</div></div></section>` : ''}
<section class="band soft"><div class="wrap" style="max-width:880px">
  <h2 style="margin-bottom:24px">Questions from ${l.name} businesses</h2>
  ${faqBlock(l.faq)}
</div></section>`;
  const svcSchema = { '@context': 'https://schema.org', '@type': 'ProfessionalService', name: company.name, url: company.siteUrl + path, areaServed: l.name, description: l.metaDesc };
  return page({ title: l.metaTitle, description: l.metaDesc, path, body, schema: [svcSchema, faqSchema(l.faq), crumbSchema(bc)] });
}

// ---------- Blog ----------
function postCard(p) {
  return html`<article class="post-card">
  <a href="/blog/${p.slug}" tabindex="-1" aria-hidden="true">${raw(picture(p.cover, { alt: p.title, width: 1200, height: 675, sizes: '(max-width: 860px) calc(100vw - 32px), 380px', attrs: 'loading="lazy" decoding="async"' }))}</a>
  <div class="post-card-body">
    <p class="label">${p.category}</p>
    <h3><a href="/blog/${p.slug}">${p.title}</a></h3>
    <p class="muted">${p.excerpt}</p>
    <p class="meta">${fmtDate(p.date)} · ${p.minutes} min read</p>
  </div>
</article>`;
}

function blogIndex(cat) {
  const active = cat ? categories.find(c => catSlug(c) === cat) : null;
  const list = active ? posts.filter(p => p.category === active) : posts;
  const bc = [['Home', '/'], ['Blog', '/blog']];
  const used = categories.filter(c => posts.some(p => p.category === c));
  const body = html`
<section class="page-hero"><div class="wrap">
  ${P.crumbs(bc)}
  <h1>Insights</h1>
  <p class="lead">Practical guides on building software, taking payments, automating work and getting found online.</p>
  <div class="chips" style="margin-top:24px">
    <a class="chip${active ? '' : ' chip-on'}" href="/blog">All</a>
    ${used.map(c => html`<a class="chip${active === c ? ' chip-on' : ''}" href="/blog?category=${catSlug(c)}">${c}</a>`)}
  </div>
</div></section>
<section class="band"><div class="wrap">
  <h2 class="sr-only">${active ? active + ' posts' : 'Latest posts'}</h2>${list.length ? html`<div class="grid g3">${list.map(postCard)}</div>` : html`<p class="muted">No posts in this category yet.</p>`}
</div></section>`;
  return page({ title: active ? `${active} Articles | Maple Journey Blog` : 'Blog | Software, Payments & Marketing | Maple Journey', description: 'Practical guides from Maple Journey Technologies on software, apps, payments, AI automation and marketing.', path: '/blog', body, schema: [crumbSchema(bc)], noindex: !!active });
}

function blogPost(p) {
  const path = '/blog/' + p.slug;
  const bc = [['Home', '/'], ['Blog', '/blog'], [p.title, path]];
  const related = posts.filter(x => x.slug !== p.slug).sort((a, b) => (b.category === p.category) - (a.category === p.category)).slice(0, 3);
  const body = html`
<article${raw(p.compact ? ' class="post-sm"' : '')}>
<section class="page-hero"><div class="wrap" style="max-width:860px">
  ${P.crumbs(bc)}
  <p class="label" style="margin-bottom:10px">${p.category}</p>
  <h1>${p.title}</h1>
  <p class="meta" style="margin-top:16px">By ${p.author} · ${fmtDate(p.date)} · ${p.minutes} min read</p>
  ${raw(picture(p.cover, { alt: '', width: 1200, height: 675, sizes: '(max-width: 860px) 100vw, 860px', attrs: 'class="post-cover" fetchpriority="high"' }))}
</div></section>
<section class="band" style="padding-top:24px"><div class="wrap" style="max-width:860px">
  <div class="prose post-body">${raw(p.body)}</div>
</div></section>
</article>
<section class="band soft"><div class="wrap">
  <div class="sec-head"><h2>Keep reading</h2><a class="more" href="/blog">All articles →</a></div>
  <div class="grid g3">${related.map(postCard)}</div>
</div></section>`;
  const schema = { '@context': 'https://schema.org', '@type': 'BlogPosting', headline: p.title, description: p.metaDesc, datePublished: p.date, dateModified: p.date, author: { '@type': 'Organization', name: p.author }, publisher: { '@type': 'Organization', name: company.name, logo: { '@type': 'ImageObject', url: company.siteUrl + '/img/logo-square.png', width: 512, height: 512 } }, image: company.siteUrl + p.cover, mainEntityOfPage: company.siteUrl + path };
  return page({ title: p.metaTitle, description: p.metaDesc, path, body, schema: [schema, crumbSchema(bc)], ogImage: p.cover });
}

module.exports = { locationsIndex, locationPage, blogIndex, blogPost, locations, posts, catSlug };

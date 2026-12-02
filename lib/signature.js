'use strict';
// Branded email signatures for each team member. Email-safe HTML (tables, inline styles,
// PNG image on an absolute URL) plus a plain-text version.
//   full    – leaf mark, name, title, contacts and the tricolour line
//   compact – two lines, no image (good for replies and phones)
//   plain   – text only
//   custom  – the person's own text from My settings
const { esc } = require('./html');
const { company } = require('../content/site');

const STYLES = { full: 'Full (with logo)', compact: 'Compact', plain: 'Plain text', custom: 'My own text' };
const FONT = "-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,Helvetica,Arial,sans-serif";
const C = { red: '#D62828', green: '#006B3F', gold: '#F2B705', ink: '#1D1F26', muted: '#6B7280' };
const host = () => company.siteUrl.replace(/^https?:\/\//, '');
const isGeneric = u => !u || /^(admin|administrator|team)$/i.test(String(u.name || '').trim());

function details(u) {
  const generic = isGeneric(u);
  return {
    name: generic ? 'The Maple Journey team' : u.name,
    title: generic ? '' : (u.title || ''),
    email: (String(process.env.MAIL_SHARED || 'on').toLowerCase() !== 'off' ? company.email : (u && u.mailbox) || company.email) || '',
    // Their own number if set, otherwise the company number shown on the website.
    phone: (u && u.phone) || company.whatsappDisplay || '',
    site: company.siteUrl, siteLabel: host(),
    wa: company.whatsapp ? `https://wa.me/${company.whatsapp}` : ''
  };
}
const telHref = p => 'tel:' + String(p).replace(/[^0-9+]/g, '');

function text(u, style) {
  if (style === 'custom' && u && u.signature) return u.signature;
  const d = details(u);
  if (style === 'compact') return [`${d.name}${d.title ? ' · ' + d.title : ''}`, `${company.name} · ${d.siteLabel}`].join('\n');
  return [d.name, d.title, company.name, [d.phone, d.email].filter(Boolean).join(' · '), d.siteLabel].filter(Boolean).join('\n');
}

function htmlSig(u, style) {
  const d = details(u);
  if (style === 'custom' && u && u.signature) return esc(u.signature).split('\n').map((l, i) => i === 0 ? `<b style="color:${C.ink}">${l}</b>` : l).join('<br>');
  if (style === 'plain') return esc(text(u, 'plain')).split('\n').join('<br>');
  const link = (href, label) => `<a href="${esc(href)}" style="color:${C.ink};text-decoration:none">${esc(label)}</a>`;
  const contacts = [d.phone && link(telHref(d.phone), d.phone), d.email && link('mailto:' + d.email, d.email), link(d.site, d.siteLabel)].filter(Boolean).join(`<span style="color:#C9CDD4">&nbsp;&nbsp;|&nbsp;&nbsp;</span>`);
  if (style === 'compact') {
    return `<table role="presentation" cellpadding="0" cellspacing="0" border="0" style="font:400 13px/1.5 ${FONT};color:${C.muted}"><tr><td style="border-left:3px solid ${C.red};padding:0 0 0 10px">`
      + `<span style="font:700 14px/1.4 ${FONT};color:${C.ink}">${esc(d.name)}</span>${d.title ? `<span style="color:${C.muted}">&nbsp;·&nbsp;${esc(d.title)}</span>` : ''}<br>`
      + `<span style="color:${C.red};font-weight:600">${esc(company.name)}</span>&nbsp;·&nbsp;${link(d.site, d.siteLabel)}</td></tr></table>`;
  }
  // full
  return `<table role="presentation" cellpadding="0" cellspacing="0" border="0" style="font:400 13px/1.5 ${FONT};color:${C.muted};border-collapse:collapse"><tr>`
    + `<td valign="top" style="vertical-align:top;padding:2px 14px 0 0"><a href="${esc(d.site)}"><img src="${esc(company.siteUrl)}/img/email/sig-leaf.png" width="48" height="48" alt="Maple Journey" style="display:block;border:0;width:48px;height:48px"></a></td>`
    + `<td valign="top" style="vertical-align:top;border-left:1px solid #E6E8EC;padding:0 0 0 14px">`
    + `<div style="font:700 15px/1.35 ${FONT};color:${C.ink}">${esc(d.name)}</div>`
    + (d.title ? `<div style="font:400 13px/1.45 ${FONT};color:${C.muted}">${esc(d.title)}</div>` : '')
    + `<div style="font:700 13px/1.6 ${FONT};color:${C.red}">${esc(company.name)}</div>`
    + `<div style="font:400 13px/1.6 ${FONT};color:${C.ink}">${contacts}</div>`
    + `<table role="presentation" cellpadding="0" cellspacing="0" border="0" width="150" style="width:150px;border-collapse:collapse;margin:8px 0 6px"><tr><td height="3" width="90" style="width:90px;height:3px;background:${C.red};font-size:0;line-height:0">&nbsp;</td><td height="3" width="30" style="width:30px;height:3px;background:${C.gold};font-size:0;line-height:0">&nbsp;</td><td height="3" width="30" style="width:30px;height:3px;background:${C.green};font-size:0;line-height:0">&nbsp;</td></tr></table>`
    + `<div style="font:600 12px/1.4 ${FONT};color:${C.ink}">We build anything digital. <span style="color:${C.muted};font-weight:400">For anyone, anywhere.</span></div>`
    + `</td></tr></table>`;
}

const styleOf = u => (u && STYLES[u.sig_style]) ? u.sig_style : (u && u.signature ? 'custom' : 'full');
const render = (u, style = styleOf(u)) => ({ style, html: htmlSig(u, style), text: text(u, style) });

module.exports = { STYLES, render, styleOf, isGeneric };

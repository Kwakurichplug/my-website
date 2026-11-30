'use strict';
// Email via SMTP (nodemailer). If SMTP isn't configured, emails are logged
// instead of sent, so the site still works in development.
const { esc } = require('./html');
const { company } = require('../content/site');

let transport = null;
function getTransport() {
  if (transport !== null) return transport;
  if (!process.env.SMTP_HOST) { transport = false; return transport; }
  const nodemailer = require('nodemailer');
  transport = nodemailer.createTransport({
    host: process.env.SMTP_HOST,
    port: Number(process.env.SMTP_PORT || 587),
    secure: Number(process.env.SMTP_PORT) === 465,
    auth: process.env.SMTP_USER ? { user: process.env.SMTP_USER, pass: process.env.SMTP_PASS } : undefined
  });
  return transport;
}

const FROM = () => process.env.MAIL_FROM || (company.email ? `${company.name} <${company.email}>` : '');

async function send({ to, subject, text, htmlBody, replyTo }) {
  const t = getTransport();
  if (!t || !FROM()) { console.log(`[mail:not-sent] to=${to} subject=${JSON.stringify(subject)}`); return { sent: false }; }
  await t.sendMail({ from: FROM(), to, subject, text, html: htmlBody, replyTo });
  return { sent: true };
}

function wrap(inner) {
  return `<!doctype html><html><body style="margin:0;background:#F6F7F9;font-family:Inter,Arial,sans-serif;color:#14161A">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0"><tr><td align="center" style="padding:24px">
<table role="presentation" width="600" cellpadding="0" cellspacing="0" style="max-width:600px;background:#fff;border-radius:12px">
<tr><td style="padding:24px 28px;border-bottom:4px solid #D62828;font-weight:800;font-size:20px">${esc(company.name)}</td></tr>
<tr><td style="padding:28px;font-size:16px;line-height:1.6">${inner}</td></tr>
<tr><td style="padding:20px 28px;font-size:13px;color:#5B6270;border-top:1px solid #E6E8EC">${esc(company.name)}${company.siteUrl ? ` · <a href="${esc(company.siteUrl)}" style="color:#D62828">${esc(company.siteUrl.replace(/^https?:\/\//, ''))}</a>` : ''}</td></tr>
</table></td></tr></table></body></html>`;
}

const LABELS = { type: 'Type', name: 'Name', email: 'Email', phone: 'Phone / WhatsApp', company: 'Company', agency_name: 'Agency', country: 'Country', needs: 'Needs', description: 'Project', existing_url: 'Existing site', files_link: 'Files', budget: 'Budget', currency: 'Currency', timeline: 'Timeline', heard_from: 'Heard from', utm_source: 'UTM source', utm_medium: 'UTM medium', utm_campaign: 'UTM campaign', landing_page: 'Landing page', referrer: 'Referrer' };

async function leadEmails(lead) {
  const notify = (process.env.LEAD_NOTIFY_TO || company.email || '').split(',').map(s => s.trim()).filter(Boolean);
  const rows = Object.entries(LABELS).filter(([k]) => lead[k] && (!Array.isArray(lead[k]) || lead[k].length)).map(([k, l]) => `<tr><td style="padding:6px 12px 6px 0;color:#5B6270;vertical-align:top;white-space:nowrap">${l}</td><td style="padding:6px 0;white-space:pre-wrap">${esc(Array.isArray(lead[k]) ? lead[k].join(', ') : lead[k])}</td></tr>`).join('');
  const adminUrl = `${company.siteUrl}/admin/leads/${lead.id}`;
  const textRows = Object.entries(LABELS).filter(([k]) => lead[k]).map(([k, l]) => `${l}: ${Array.isArray(lead[k]) ? lead[k].join(', ') : lead[k]}`).join('\n');
  const results = [];
  if (notify.length) {
    results.push(send({
      to: notify.join(','), replyTo: lead.email,
      subject: `New ${({ CAREERS: 'job application', PROFILE: 'company profile request' })[lead.type] || lead.type.toLowerCase() + ' enquiry'}: ${lead.name}${lead.company ? ` (${lead.company})` : ''}${lead.country ? ` · ${lead.country}` : ''}`,
      text: `${textRows}\n\nOpen in admin: ${adminUrl}`,
      htmlBody: wrap(`<p style="margin:0 0 16px;font-weight:700;font-size:18px">New ${esc(lead.type.toLowerCase())} enquiry</p><table role="presentation" style="font-size:15px">${rows}</table><p style="margin:24px 0 0"><a href="${esc(adminUrl)}" style="background:#D62828;color:#fff;padding:12px 20px;border-radius:8px;text-decoration:none;font-weight:600">Open in admin</a></p>`)
    }));
  }
  const first = String(lead.name).split(' ')[0];
  const wa = company.whatsapp ? `https://wa.me/${company.whatsapp}` : '';
  if (lead.type === 'PROFILE') {
    const u = process.env.BROCHURE_URL || (require('fs').existsSync(require('path').join(__dirname, '..', 'public', 'company-profile.pdf')) ? company.siteUrl + '/company-profile.pdf' : '');
    results.push(send({ to: lead.email, subject: 'Your Maple Journey company profile', text: `Hi ${first},\n\nThanks for your interest.${u ? ` Here is our company profile: ${u}` : ' We will send our company profile shortly.'}\n\nWhen you're ready to talk about a project: ${company.siteUrl}/start-a-project\n\n— The Maple Journey team`, htmlBody: wrap(`<p>Hi ${esc(first)},</p><p>Thanks for your interest in Maple Journey Technologies.</p>${u ? `<p><a href="${esc(u)}" style="background:#D62828;color:#fff;padding:12px 20px;border-radius:8px;text-decoration:none;font-weight:600">Download the company profile</a></p>` : '<p>We will send our company profile shortly.</p>'}<p>When you're ready to talk about a project, <a href="${company.siteUrl}/start-a-project" style="color:#D62828">tell us what you need</a>.</p><p>— The Maple Journey team</p>`) }));
  } else if (lead.type === 'CAREERS') {
    results.push(send({ to: lead.email, subject: 'We received your application', text: `Hi ${first},\n\nThanks for applying to Maple Journey Technologies. We read every application and will be in touch if there's a fit.\n\n— The Maple Journey team`, htmlBody: wrap(`<p>Hi ${esc(first)},</p><p>Thanks for applying to Maple Journey Technologies. We read every application and will be in touch if there's a fit.</p><p>— The Maple Journey team</p>`) }));
  } else if (lead.type === 'CONTACT') {
    results.push(send({ to: lead.email, subject: 'Thanks for getting in touch', text: `Hi ${first},\n\nThanks for your message. We'll reply soon.\n\n— The Maple Journey team`, htmlBody: wrap(`<p>Hi ${esc(first)},</p><p>Thanks for your message. We'll reply soon.</p>${wa ? `<p>Need us sooner? <a href="${wa}" style="color:#D62828">Chat with us on WhatsApp</a>.</p>` : ''}<p>— The Maple Journey team</p>`) }));
  } else {
    results.push(send({
      to: lead.email, subject: `We've got your brief, ${first}`,
      text: `Hi ${first},\n\nThanks for telling us about your project. We've received your brief and a member of our team is reading it now.\n\nWhat happens next\n1. We review your brief.\n2. ${company.replyPromise}\n3. We send you a clear proposal.\n${wa ? `\nNeed us sooner? WhatsApp: ${wa}\n` : ''}\n— The Maple Journey team`,
      htmlBody: wrap(`<p>Hi ${esc(first)},</p><p>Thanks for telling us about your project. We've received your brief and a member of our team is reading it now.</p><p style="font-weight:700;margin-bottom:4px">What happens next</p><ol style="margin-top:0"><li>We review your brief.</li><li>${esc(company.replyPromise)}</li><li>We send you a clear proposal.</li></ol>${wa ? `<p>Need us sooner? <a href="${wa}" style="color:#D62828">Chat with us on WhatsApp</a>.</p>` : ''}<p>— The Maple Journey team</p>`)
    }));
  }
  return Promise.allSettled(results);
}

async function replyEmail({ to, subject, body, sender }) {
  return send({ to, subject, text: `${body}\n\n— ${sender}\n${company.name}`, htmlBody: wrap(`<div style="white-space:pre-wrap">${esc(body)}</div><p>— ${esc(sender)}<br>${esc(company.name)}</p>`), replyTo: company.email || undefined });
}

module.exports = { leadEmails, replyEmail, send };

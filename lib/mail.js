'use strict';
// Branded transactional email. Sent through the SMTP pool (lib/smtp-pool.js); if SMTP isn't
// configured, emails are logged instead so the site still works in development.
//
// Email HTML rules followed here: tables for layout, inline styles, web-safe font stacks,
// PNG logo on an absolute URL (Gmail strips SVG), bulletproof buttons, a hidden preheader,
// and every email also has a plain-text part.
const { esc } = require('./html');
const { company } = require('../content/site');
const pool = require('./smtp-pool');
const T0 = require('./team');

const C = { red: '#D62828', green: '#006B3F', gold: '#F2B705', ink: '#1D1F26', body: '#3D4250', muted: '#6B7280', line: '#E6E8EC', bg: '#F5F6F8', tint: '#FBF3F3' };
const FONT = "-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,Helvetica,Arial,sans-serif";
const HEAD = "Montserrat,-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,Helvetica,Arial,sans-serif";
const site = () => company.siteUrl;
const host = () => site().replace(/^https?:\/\//, '');
const wa = () => company.whatsapp ? `https://wa.me/${company.whatsapp}` : '';

// Never throws: a mail failure must not lose the lead, which is already saved.
async function send({ to, cc, subject, text, htmlBody, replyTo, attachments }) {
  if (!pool.configured()) { console.log(`[mail:not-sent] to=${to} subject=${JSON.stringify(subject)}`); return { sent: false }; }
  return pool.sendWithFallback({ to, cc, subject, text, html: htmlBody, replyTo, attachments: attachments && attachments.length ? attachments : undefined }, company.name);
}

// ---------- building blocks ----------
const button = (href, label, { color = C.red, outline = false } = {}) => `<table role="presentation" cellpadding="0" cellspacing="0" border="0" style="display:inline-table;margin:0 8px 10px 0"><tr><td style="border-radius:980px;${outline ? `border:1.5px solid ${color};` : `background:${color};`}"><a href="${esc(href)}" style="display:inline-block;padding:13px 26px;font:600 15px/1 ${FONT};color:${outline ? color : '#ffffff'};text-decoration:none;border-radius:980px">${esc(label)}</a></td></tr></table>`;
const p = (t, extra = '') => `<p style="margin:0 0 18px;font:400 17px/1.6 ${FONT};color:#23262F;${extra}">${t}</p>`;
const steps = list => `<table role="presentation" cellpadding="0" cellspacing="0" border="0" width="100%" style="margin:4px 0 20px">${list.map((s, i) => `<tr><td width="40" valign="top" style="padding:0 0 14px"><div style="width:28px;height:28px;border-radius:50%;background:${i === 0 ? C.red : C.bg};color:${i === 0 ? '#fff' : C.ink};font:700 13px/28px ${FONT};text-align:center">${i + 1}</div></td><td valign="top" style="padding:4px 0 14px;font:400 15px/1.5 ${FONT};color:${C.body}"><b style="color:${C.ink}">${esc(s[0])}</b>${s[1] ? `<br>${esc(s[1])}` : ''}</td></tr>`).join('')}</table>`;
const panel = inner => `<table role="presentation" cellpadding="0" cellspacing="0" border="0" width="100%" style="margin:4px 0 22px;background:${C.bg};border-radius:14px"><tr><td style="padding:18px 20px">${inner}</td></tr></table>`;

function layout({ preheader = '', eyebrow = '', title, body, footerNote = '', signoff = true }) {
  const s = site();
  const link = (href, t) => `<a href="${esc(href)}" style="color:${C.muted};text-decoration:underline">${t}</a>`;
  // Brand banner: red band, white logo centred, deeper-red rounded shapes in the corners.
  const deep = '#9E1519', band = '#C81E25';
  const banner = `<table role="presentation" cellpadding="0" cellspacing="0" border="0" width="100%" style="border-radius:18px;overflow:hidden;background:${band}"><tr>
<td width="64" class="bn-side" style="width:64px;background:${deep};border-top-right-radius:34px;font-size:0;line-height:0">&nbsp;</td>
<td align="center" style="background:${band};padding:30px 12px"><a href="${esc(s)}" style="display:inline-block"><img src="${esc(s)}/img/email/logo-white.png" width="200" height="47" alt="${esc(company.name)}" style="display:block;border:0;width:200px;height:auto;max-width:100%"></a></td>
<td width="64" class="bn-side" style="width:64px;background:${deep};border-bottom-left-radius:34px;font-size:0;line-height:0">&nbsp;</td></tr></table>`;
  return `<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="color-scheme" content="light"><meta name="supported-color-schemes" content="light"><title>${esc(title)}</title>
<style>@media (max-width:620px){.px{padding-left:22px!important;padding-right:22px!important}.wrap{padding:12px 10px!important}.bn-side{width:34px!important}h1{font-size:23px!important}}a{text-decoration:none}</style></head>
<body style="margin:0;padding:0;background:#ffffff;-webkit-text-size-adjust:100%">
<div style="display:none;max-height:0;overflow:hidden;opacity:0;color:transparent">${esc(preheader)}${'&#8204;&nbsp;'.repeat(40)}</div>
<table role="presentation" cellpadding="0" cellspacing="0" border="0" width="100%" style="background:#ffffff"><tr><td align="center" class="wrap" style="padding:20px 12px">
<table role="presentation" cellpadding="0" cellspacing="0" border="0" width="600" style="width:100%;max-width:600px">
<tr><td>${banner}</td></tr>
<tr><td class="px" style="padding:34px 44px 6px">
${eyebrow ? `<p style="margin:0 0 10px;font:700 12px/1 ${FONT};letter-spacing:.12em;text-transform:uppercase;color:${C.red}">${esc(eyebrow)}</p>` : ''}
<h1 style="margin:0 0 20px;font:700 25px/1.3 ${HEAD};letter-spacing:-.01em;color:${C.ink}">${esc(title)}</h1>
${body}
</td></tr>
${signoff ? `<tr><td class="px" style="padding:6px 44px 30px">${signoff === true ? `<p style="margin:0;font:400 17px/1.6 ${FONT};color:#23262F">The Maple Journey team</p>` : signoff}</td></tr>` : '<tr><td style="padding:0 0 14px"></td></tr>'}
<tr><td style="padding:0 0 0"><table role="presentation" cellpadding="0" cellspacing="0" border="0" width="100%" style="border-radius:18px;background:#F5F6F8"><tr><td class="px" style="padding:24px 44px">
<p style="margin:0 0 6px;font:700 15px/1.4 ${HEAD};color:${C.ink}">We build anything digital. <span style="color:${C.red}">For anyone, anywhere.</span></p>
<p style="margin:0;font:400 13px/1.6 ${FONT};color:${C.muted}">Software · Apps · Websites · Payments · AI · Marketing</p>
<p style="margin:12px 0 0;font:600 13px/1.6 ${FONT}"><a href="${esc(s)}" style="color:${C.ink}">${esc(host())}</a>${wa() ? ` <span style="color:#B0B5BE">&nbsp;·&nbsp;</span> <a href="${esc(wa())}" style="color:${C.ink}">WhatsApp</a>` : ''}${company.email ? ` <span style="color:#B0B5BE">&nbsp;·&nbsp;</span> <a href="mailto:${esc(company.email)}" style="color:${C.ink}">${esc(company.email)}</a>` : ''}</p>
</td></tr></table></td></tr>
<tr><td class="px" style="padding:16px 44px 0"><p style="margin:0;font:400 12px/1.6 ${FONT};color:${C.muted}">${footerNote || `You’re receiving this because you contacted ${esc(company.name)} through ${link(s, esc(host()))}.`}</p></td></tr>
</table>
</td></tr></table></body></html>`;
}

const sig = `\n\nThe Maple Journey team\n${company.name} · We build anything digital. For anyone, anywhere.\n`;
const textFoot = () => `${site()}${wa() ? `\nWhatsApp: ${wa()}` : ''}`;

// ---------- lead emails ----------
const LABELS = { type: 'Type', promo: 'Promo', name: 'Name', email: 'Email', phone: 'Phone / WhatsApp', company: 'Company', agency_name: 'Agency', country: 'Country', needs: 'Needs', description: 'Project', existing_url: 'Existing site', files_link: 'Files', budget: 'Budget', currency: 'Currency', timeline: 'Timeline', heard_from: 'Heard from', utm_source: 'UTM source', utm_medium: 'UTM medium', utm_campaign: 'UTM campaign', landing_page: 'Landing page', referrer: 'Referrer' };
const KIND = { PROJECT: 'project enquiry', AGENCY: 'agency enquiry', CONTACT: 'message', CAREERS: 'job application', PROFILE: 'company profile request', EVENT: 'event registration', CALL: 'website call' };
const val = v => Array.isArray(v) ? v.join(', ') : String(v);

const HIDE_IN_ALERT = ['type', 'name', 'description', 'currency', 'landing_page', 'referrer', 'utm_source', 'utm_medium', 'utm_campaign'];
const SHORT = { PROJECT: 'New project', AGENCY: 'Agency enquiry', CONTACT: 'New message', CAREERS: 'Job application', PROFILE: 'Profile request', EVENT: 'Event sign-up', CALL: 'Website call' };
const tidy = v => String(v || '').trim().replace(/(^|[\s(-])(\p{L})/gu, (m, a, c) => a + c.toUpperCase());

function teamAlert(lead, assignee) {
  const adminUrl = `${site()}/admin/leads/${lead.id}`;
  const kind = KIND[lead.type] || 'enquiry';
  const keys = Object.keys(LABELS).filter(k => !HIDE_IN_ALERT.includes(k) && lead[k] && (!Array.isArray(lead[k]) || lead[k].length));
  lead = { ...lead, budget: lead.budget ? `${lead.budget}${lead.currency ? ' ' + lead.currency : ''}` : lead.budget };
  const rows = keys.map(k => `<tr><td style="padding:11px 0;border-bottom:1px solid ${C.line}"><div style="font:600 12px/1.3 ${FONT};letter-spacing:.06em;text-transform:uppercase;color:${C.muted};margin:0 0 3px">${LABELS[k]}</div><div style="font:400 16px/1.45 ${FONT};color:${C.ink}">${k === 'email' ? `<a href="mailto:${esc(lead.email)}" style="color:${C.red};text-decoration:none">${esc(lead.email)}</a>` : /^https?:\/\//.test(String(lead[k])) ? `<a href="${esc(lead[k])}" style="color:${C.red};text-decoration:none;word-break:break-all">${esc(String(lead[k]).replace(/^https?:\/\//, ''))}</a>` : esc(val(lead[k]))}</div></td></tr>`).join('');
  const phone = String(lead.phone || '').replace(/[^0-9]/g, '');
  const body = (lead.description ? panel(`<p style="margin:0 0 6px;font:700 12px/1 ${FONT};letter-spacing:.1em;text-transform:uppercase;color:${C.muted}">${lead.type === 'CONTACT' ? 'Message' : 'Their brief'}</p><p style="margin:0;font:400 15px/1.6 ${FONT};color:${C.ink};white-space:pre-wrap">${esc(lead.description)}</p>`) : '')
    + `<table role="presentation" cellpadding="0" cellspacing="0" border="0" width="100%" style="margin:0 0 24px">${rows}</table>`
    + `<div>${button(adminUrl + '#reply', 'Reply in the portal')}${button(`mailto:${lead.email}?subject=${encodeURIComponent('Re: your ' + kind + (lead.ref ? ' [' + lead.ref + ']' : ''))}&body=${encodeURIComponent(`Hi ${tidy(String(lead.name).split(/\s+/)[0])},\n\n\n\n${assignee ? SIG.render(assignee, 'plain').text : 'The Maple Journey team\n' + company.name}`)}`, 'Reply by email', { outline: true, color: C.ink })}${phone.length >= 8 ? button(`https://wa.me/${phone}`, 'WhatsApp them', { outline: true, color: C.green }) : ''}</div>`
    + p(`${assignee ? `Assigned to ${esc(assignee.name)}. ` : ''}Aim to reply within one business day. <b>Reply in the portal</b> writes a draft for you with the assistant and adds your signature; <b>Reply by email</b> opens your mail app with your signature already in.`, `font-size:14px;color:${C.muted};margin-top:8px`);
  const subject = `${lead.ref ? '[' + lead.ref + '] ' : ''}${SHORT[lead.type] || 'New enquiry'}: ${tidy(lead.name)}${lead.company ? ` (${tidy(lead.company)})` : ''}${lead.country ? ` · ${lead.country}` : ''}`;
  return {
    subject,
    text: `New ${kind}${lead.ref ? ' ' + lead.ref : ''}\n\n${Object.entries(LABELS).filter(([k]) => lead[k] && !['landing_page', 'referrer', 'utm_medium', 'utm_campaign'].includes(k)).map(([k, l]) => `${l}: ${val(lead[k])}`).join('\n')}\n\nOpen in admin: ${adminUrl}`,
    htmlBody: layout({ preheader: `${lead.name}${lead.country ? ' from ' + lead.country : ''}${lead.needs && lead.needs.length ? ' · ' + val(lead.needs) : ''}`, eyebrow: `${SHORT[lead.type] || 'New enquiry'}${lead.ref ? ' · ' + lead.ref : ''}`, title: `${tidy(lead.name)}${lead.company ? ', ' + tidy(lead.company) : ''}`, body, signoff: false, footerNote: `Internal alert from the ${esc(company.name)} website. Reply directly to this email to answer ${esc(tidy(lead.name))}.` })
  };
}

function visitorEmail(lead, person) {
  // A store request gets the first of the store emails, once those are switched on.
  const J = require('./bookings'); if (J.on() && !J.paused() && J.isStore(lead) && (lead.country === 'Ghana' || T0.settings().cm_address)) { const e = require('./client-mails').request(lead, T0.settings().cm_address || ''); return { subject: e.subject, text: e.text, htmlBody: e.html }; }
  const firstT = tidy(String(lead.name).trim().split(/\s+/)[0]);
  const first = esc(firstT);
  const s = site();
  const waBtn = wa() ? button(wa(), 'Chat on WhatsApp', { outline: true, color: C.green }) : '';
  if (lead.type === 'PROFILE') {
    const u = process.env.BROCHURE_URL || (require('fs').existsSync(require('path').join(__dirname, '..', 'public', 'company-profile.pdf')) ? s + '/company-profile.pdf' : '');
    return { subject: u ? 'Your Maple Journey company profile' : 'Thanks for asking for our company profile', text: `Hi ${firstT},\n\nThanks for your interest in Maple Journey Technologies.${u ? `\n\nDownload our company profile: ${u}` : '\n\nWe are updating our company profile, and we will email you the new one as soon as it is ready. In the meantime you can see our work at ' + s + '/work.'}\n\nReady to talk about a project? ${s}/start-a-project${sig}${textFoot()}`,
      htmlBody: layout({ signoff: personSign(person), footerNote: refNote(lead), preheader: u ? 'Who we are, what we build and how we work, in one PDF.' : 'Our new company profile is on its way.', eyebrow: 'Company profile', title: u ? `Here’s our profile, ${firstT}.` : `Thanks for asking, ${firstT}.`, body: p(u ? `Hi ${first}, thanks for your interest in ${esc(company.name)}. Inside you’ll find who we are, what we build and how we take a project from idea to launch.` : `Hi ${first}, thanks for your interest in ${esc(company.name)}. We’re updating our company profile, and we’ll email you the new one as soon as it’s ready. In the meantime, you can see what we’ve built.`) + `<div style="margin:6px 0 18px">${u ? button(u, 'Download the profile (PDF)') : ''}${button(s + '/work', 'See our work', { outline: true, color: C.ink })}</div>` + p(`When you’re ready, <a href="${s}/start-a-project" style="color:${C.red};font-weight:600">tell us about your project</a>. It takes about two minutes.`) }) };
  }
  if (lead.type === 'CAREERS') {
    return { subject: 'We received your application', text: `Hi ${firstT},\n\nThanks for applying to Maple Journey Technologies. We read every application and will be in touch if there’s a fit.${sig}${textFoot()}`,
      htmlBody: layout({ signoff: personSign(person), footerNote: refNote(lead), preheader: 'Thanks for applying. Here’s what happens next.', eyebrow: 'Application received', title: `Thanks for applying, ${firstT}.`, body: p(`Hi ${first}, your application has reached our team. We read every one carefully.`) + steps([['We review your application', 'Your experience and links, against the roles we’re hiring for.'], ['We get in touch if there’s a fit', 'Usually for a short call first.'], ['You meet the team', 'A practical conversation, no trick questions.']]) + `<div style="margin:0 0 8px">${button(s + '/about', 'Get to know us', { outline: true, color: C.ink })}</div>` }) };
  }
  if (lead.type === 'EVENT') {
    const ev = (require('../content/promos').events || []).find(e => e.slug === lead.event_slug) || {};
    return { subject: `You’re registered${ev.title ? ': ' + ev.title : ''}`, text: `Hi ${firstT},\n\nYou’re registered${ev.title ? ` for ${ev.title}` : ''}.${ev.timeLabel ? `\nWhen: ${ev.timeLabel}` : ''}${ev.where ? `\nWhere: ${ev.where}` : ''}\n\nWe’ll send a reminder before it starts.${sig}${textFoot()}`,
      htmlBody: layout({ signoff: personSign(person), footerNote: refNote(lead), preheader: ev.timeLabel ? `See you ${ev.timeLabel}.` : 'Your place is saved.', eyebrow: 'You’re registered', title: ev.title || 'See you there.', body: p(`Hi ${first}, your place is saved.`) + panel(`${ev.timeLabel ? `<p style="margin:0 0 6px;font:400 15px/1.5 ${FONT};color:${C.ink}"><b>When</b>&nbsp; ${esc(ev.timeLabel)}</p>` : ''}${ev.where ? `<p style="margin:0;font:400 15px/1.5 ${FONT};color:${C.ink}"><b>Where</b>&nbsp; ${esc(ev.where)}</p>` : ''}`) + p('We’ll send a reminder before it starts. Questions before then? Just reply to this email.') + `<div>${ev.slug ? button(`${s}/events/${ev.slug}`, 'Event details', { outline: true, color: C.ink }) : ''}${waBtn}</div>` }) };
  }
  if (lead.type === 'CONTACT') {
    return { subject: 'Thanks for getting in touch', text: `Hi ${firstT},\n\nThanks for your message. A real person on our team will reply soon.${wa() ? `\n\nNeed us sooner? WhatsApp: ${wa()}` : ''}${sig}${textFoot()}`,
      htmlBody: layout({ signoff: personSign(person), footerNote: refNote(lead), preheader: 'We’ve got your message and will reply soon.', eyebrow: 'Message received', title: `Thanks, ${firstT}. We’ve got it.`, body: p(`Hi ${first}, thanks for your message. A real person on our team will read it and reply soon, usually within one business day.`) + (wa() ? p('Need us sooner? We’re on WhatsApp too.') : '') + `<div style="margin:0 0 8px">${waBtn}${button(s + '/work', 'See our work', { outline: true, color: C.ink })}</div>` }) };
  }
  return { subject: `We’ve got your brief, ${firstT}`, text: `Hi ${firstT},\n\nThanks for telling us about your project. We’ve received your brief and someone on our team is reading it now.\n\nWhat happens next\n1. We review your brief.\n2. ${company.replyPromise}\n3. We send you a clear proposal.${wa() ? `\n\nNeed us sooner? WhatsApp: ${wa()}` : ''}${sig}${textFoot()}`,
    htmlBody: layout({ signoff: personSign(person), footerNote: refNote(lead), preheader: 'Your project is in good hands. Here’s what happens next.', eyebrow: 'Brief received', title: `Your project is in good hands, ${firstT}.`, body: p(`Hi ${first}, thanks for telling us about your project. Your brief has reached our team and we’re reading it now.`) + (lead.needs && lead.needs.length ? panel(`<p style="margin:0 0 6px;font:700 12px/1 ${FONT};letter-spacing:.1em;text-transform:uppercase;color:${C.muted}">You asked about</p><p style="margin:0;font:600 15px/1.5 ${FONT};color:${C.ink}">${esc(val(lead.needs))}</p>`) : '') + `<p style="margin:6px 0 12px;font:700 16px/1.4 ${HEAD};color:${C.ink}">What happens next</p>` + steps([['We review your brief', 'Goals, features, budget and timeline.'], ['We get back to you', company.replyPromise], ['You get a clear proposal', 'Scope, timeline and price in writing, before any work starts.']]) + `<div style="margin:0 0 8px">${waBtn}${button(s + '/work', 'See our work', { outline: true, color: C.ink })}</div>` }) };
}

const refNote = l => l.ref ? `Your reference: <b>${esc(l.ref)}</b>. You’re receiving this because you contacted ${esc(company.name)} through <a href="${esc(site())}" style="color:${C.muted};text-decoration:underline">${esc(host())}</a>.` : '';

// Who signs a customer email: the assigned person (name, title) or the team.
const SIG = require('./signature');
const personSign = u => u ? SIG.render(u).html : true;
const personText = u => u ? `\n\n${SIG.render(u).text}\n` : sig;
const fromName = u => u ? `${String(u.name).split(/\s+/)[0]} at Maple Journey` : company.name;

// Everyone sends from the shared info@ mailbox under their own name ("Jeffery at Maple Journey")
// with their own signature; replies come back to info@ for the whole team. Set MAIL_SHARED=off
// in Railway to send from personal mailboxes instead.
const sharedMode = () => String(process.env.MAIL_SHARED || 'on').toLowerCase() !== 'off';
async function sendAsPerson(u, msg) {
  if (!pool.configured()) { console.log(`[mail:not-sent] to=${msg.to} subject=${JSON.stringify(msg.subject)}`); return { sent: false }; }
  if (sharedMode()) return pool.sendWithFallback({ ...msg, html: msg.htmlBody, replyTo: msg.replyTo || company.email || undefined }, company.name, u ? fromName(u) : undefined);
  if (!u || !u.mailbox) return pool.sendWithFallback({ ...msg, html: msg.htmlBody, replyTo: msg.replyTo || company.email || undefined }, company.name);
  return pool.sendAs(u.mailbox, { ...msg, html: msg.htmlBody, replyTo: msg.replyTo || u.mailbox || u.email }, fromName(u));
}

// opts: { assignee: user|null, cc: [emails], to: [emails] } — set by the portal's routing.
// opts.only sends just one of the two again ('Team alert' or 'Confirmation to visitor'), when it didn't go out the first time.
async function leadEmails(lead, opts = {}) {
  // Customer emails go out under a person's name only once they have a company mailbox.
  const a = opts.assignee && opts.assignee.mailbox ? opts.assignee : null;
  const fallback = (process.env.LEAD_NOTIFY_TO || company.email || '').split(',').map(s => s.trim()).filter(Boolean);
  // Until the assignee has a company mailbox, keep the existing alert address in the loop too.
  const to = [...new Set([...(opts.to || []), ...(opts.assignee && opts.assignee.mailbox ? [] : fallback)])];
  const tag = (kind, pr) => pr.then(r => ({ ...r, kind }));
  const results = [];
  if (to.length && opts.only !== 'Confirmation to visitor') {
    const t = teamAlert(lead, opts.assignee || null);
    results.push(tag('Team alert', send({ to: to.join(','), replyTo: lead.email, ...t, cc: (opts.cc || []).filter(x => !to.includes(x)).join(',') || undefined })));
  }
  const v = opts.only === 'Team alert' || !lead.email ? null : visitorEmail(lead, a);
  if (v) results.push(tag('Confirmation to visitor', sendAsPerson(a, { to: lead.email, subject: v.subject, text: v.text.replace(sig, personText(a)), htmlBody: v.htmlBody })));
  return Promise.allSettled(results);
}

// A reply typed in the portal, sent from the person's own mailbox with their signature.
async function replyEmail({ to, subject, body, user, attachments }) {
  const sg = SIG.render(user);
  const signText = sg.text;
  const paras = esc(body).split(/\n{2,}/).map(x => p(x.replace(/\n/g, '<br>'))).join('');
  return sendAsPerson(user, { to, subject, attachments: attachments && attachments.length ? attachments : undefined, text: `${body}\n\n${signText}\n${textFoot()}`,
    htmlBody: layout({ preheader: String(body).slice(0, 110), title: subject.replace(/^(re:\s*)+/i, '').replace(/\s*\[MJ-\d+\]$/, ''), body: paras + `<div style="margin:20px 0 8px">${sg.html}</div>`, footerNote: `Reply to this email to continue the conversation with ${esc(company.name)}.`, signoff: false }) });
}

// Sign-in link (no password needed). Valid 15 minutes, once.
function loginLinkEmail(u, link) {
  const f = tidy(String(u.name).split(/\s+/)[0]);
  return { subject: 'Your Maple Journey portal sign-in link',
    text: `Hi ${f},\n\nTap to sign in to the Maple Journey portal: ${link}\n\nThe link works once and expires in 15 minutes. If you didn’t ask for it, ignore this email.\n\nMaple Journey Technologies`,
    htmlBody: layout({ signoff: false, preheader: 'One tap to sign in. Expires in 15 minutes.', eyebrow: 'Sign in', title: `Sign in, ${f}`,
      body: p('Tap the button to open the portal. No password needed.') + `<div style="margin:4px 0 14px">${button(link, 'Sign in to the portal')}</div>` + p('The link works once and expires in 15 minutes. If you didn’t ask for it, you can ignore this email.', `font-size:14px;color:${C.muted}`),
      footerNote: `Internal message from the ${esc(company.name)} portal. Never share this link.` }) };
}

// Welcome / reset: a one-time link to set a password. Never contains a password.
function inviteEmail(u, link, { reset = false } = {}) {
  const f = tidy(String(u.name).split(/\s+/)[0]);
  const title = reset ? `Set a new password, ${f}` : `Welcome to the team portal, ${f}`;
  const what = reset ? 'Use the button below to set a new password for the Maple Journey portal.' : u.role === 'helper' ? 'You now have your own login for the Maple Journey portal. It opens the jobs you follow up on, and nothing else. Set your password to get started.' : 'You now have your own login for the Maple Journey team portal, where we handle every enquiry from the website. Set your password to get started.';
  return {
    subject: reset ? 'Set your new Maple Journey portal password' : 'Your Maple Journey portal login',
    text: `Hi ${f},\n\n${what}\n\nYour login: ${u.email}\nSet your password: ${link}\n\nThe link works once and expires in 3 days. If you weren’t expecting this, you can ignore it.\n\nMaple Journey Technologies`,
    htmlBody: layout({ signoff: false, preheader: reset ? 'Your one-time link inside.' : 'Set your password to get started.', eyebrow: reset ? 'Password' : 'Team portal', title,
      body: p(`Hi ${esc(f)}, ${esc(what.charAt(0).toLowerCase() + what.slice(1))}`)
        + panel(`<p style="margin:0 0 4px;font:700 12px/1 ${FONT};letter-spacing:.1em;text-transform:uppercase;color:${C.muted}">Your login</p><p style="margin:0;font:600 17px/1.4 ${FONT};color:${C.ink}">${esc(u.email)}</p>${u.title ? `<p style="margin:10px 0 0;font:400 14px/1.4 ${FONT};color:${C.muted}">${esc(u.title)}${u.role === 'owner' ? ' · Owner' : ''}</p>` : ''}`)
        + `<div style="margin:4px 0 14px">${button(link, reset ? 'Set my new password' : 'Set my password')}</div>`
        + p('The link works once and expires in 3 days. After that, sign in any time at <a href="' + esc(site()) + '/admin" style="color:' + C.red + ';font-weight:600">' + esc(host()) + '/admin</a>.', `font-size:14px;color:${C.muted}`)
        + p('If you weren’t expecting this email, you can safely ignore it.', `font-size:13px;color:${C.muted}`),
      footerNote: `Internal message from the ${esc(company.name)} portal. Never share this link.` })
  };
}

// To a director about their own signature. Never contains the signature.
function signatureEmail(u, what, by = '') {
  const f = tidy(String(u.name).split(/\s+/)[0]), url = `${site()}/admin/signature`;
  const at = new Date().toLocaleString('en-GB', { weekday: 'long', day: 'numeric', month: 'long', hour: '2-digit', minute: '2-digit', timeZone: 'Africa/Accra' }) + ' (Accra)';
  const T1 = { saved: 'Your signature is saved', changed: 'Your signature was changed', removed: 'Your signature was removed', cleared: 'Your signature was removed', password: 'Someone set your portal password', moved: 'Your portal emails now go somewhere else' }[what];
  const who = by ? by + ' set your portal password' : 'Your portal password was set from an emailed link';
  const say = { saved: `Your signature was saved in the portal on ${at}. It goes on a letter or agreement only when you open that one and tap Sign.`, changed: `Your signature was changed in the portal on ${at}. Documents you already signed stay as they were.`, removed: `Your signature was removed from the portal on ${at}. Documents you already signed stay as they were.`,
    password: `${who} on ${at}. You haven’t saved a signature, so nothing was removed. Please set your own password.`, moved: `${by} changed the address your portal emails go to on ${at}. This is the last one to the old address.`,
    cleared: `${who} on ${at}, so the portal removed your signature to keep it safe. Please set your own password, then add your signature again.` }[what];
  const not = ['cleared', 'password', 'moved'].includes(what) ? 'If you didn’t expect this, tell the other directors straight away.' : 'Not you? Change your password in My settings now, and tell the other directors.';
  return { subject: T1, text: `Hi ${f},\n\n${say}\n\n${not}\n\nOpen My signature: ${url}\n\nMaple Journey Technologies`,
    htmlBody: layout({ signoff: false, preheader: say, eyebrow: 'My signature', title: T1, body: p(esc(say)) + panel(`<p style="margin:0;font:600 15px/1.5 ${FONT};color:${C.ink}">${esc(not)}</p>`) + `<div>${button(url, 'Open My signature')}</div>`, footerNote: `Internal message from the ${esc(company.name)} portal.` }) };
}

// Internal: a lead was handed to someone.
function assignedEmail(lead, toUser, byUser, note) {
  const url = `${site()}/admin/leads/${lead.id}`;
  return { to: toUser.mailbox || toUser.email, subject: `${lead.ref ? '[' + lead.ref + '] ' : ''}${byUser ? byUser.name.split(' ')[0] + ' passed you' : 'New for you'}: ${lead.name}`,
    text: `${byUser ? byUser.name + ' assigned you' : 'You have'} a lead: ${lead.name}${lead.company ? ' (' + lead.company + ')' : ''}.${note ? '\n\nNote: ' + note : ''}\n\nOpen: ${url}`,
    htmlBody: layout({ preheader: note || `${lead.name} is now yours.`, eyebrow: 'Assigned to you', title: `${lead.name}${lead.company ? ', ' + lead.company : ''}`, body: p(`${byUser ? `${esc(byUser.name)} handed this lead to you.` : 'This lead is now yours.'}`) + (note ? panel(`<p style="margin:0;font:400 15px/1.6 ${FONT};color:${C.ink};white-space:pre-wrap">${esc(note)}</p>`) : '') + `<div>${button(url, 'Open the lead')}</div>`, signoff: false, footerNote: `Internal message from the ${esc(company.name)} portal.` }) };
}

// Internal: nobody has replied within one business day.
function overdueEmail(lead, assignee) {
  const url = `${site()}/admin/leads/${lead.id}`;
  return { subject: `Overdue: ${lead.name} has waited over a business day${lead.ref ? ' [' + lead.ref + ']' : ''}`,
    text: `${lead.name} (${KIND[lead.type] || 'enquiry'}) has had no reply for over one business day.${assignee ? '\nAssigned to: ' + assignee.name : ''}\n\nOpen: ${url}`,
    htmlBody: layout({ preheader: `No reply yet${assignee ? ' from ' + assignee.name : ''}.`, eyebrow: 'Overdue', title: `${lead.name} is waiting for a reply`, body: p(`This ${esc(KIND[lead.type] || 'enquiry')} came in over one business day ago and nobody has replied yet.${assignee ? ` It’s assigned to <b>${esc(assignee.name)}</b>.` : ''}`) + `<div>${button(url, 'Open the lead')}</div>`, signoff: false, footerNote: `Internal alert from the ${esc(company.name)} portal.` }) };
}

// Internal, once a day: everyone who has waited over a business day, until each one is answered.
function waitingEmail(leads) {
  const one = leads.length === 1, url = `${site()}/admin/mails?f=answer`, row = l => `${l.name}${l.company ? ', ' + l.company : ''}${l.ref ? ' [' + l.ref + ']' : ''}: ${l.promo || SHORT[l.type] || 'Enquiry'}`;
  const subject = one ? `${leads[0].name} is still waiting for a reply` : `${leads.length} people are still waiting for a reply`;
  return { subject, text: `Each of them wrote over one business day ago.\n\n${leads.map(l => '• ' + row(l)).join('\n')}\n\nAnswer them: ${url}`,
    htmlBody: layout({ preheader: leads.slice(0, 3).map(l => l.name).join(', '), eyebrow: 'Still waiting', title: subject, body: p(`${one ? 'They' : 'Each of them'} wrote over one business day ago.`) + panel(leads.slice(0, 40).map(l => `<p style="margin:0 0 6px;font:400 15px/1.6 ${FONT};color:${C.ink}">${esc(row(l))}</p>`).join('') + (leads.length > 40 ? `<p style="margin:0;font:400 15px/1.6 ${FONT};color:${C.muted}">and ${leads.length - 40} more</p>` : '')) + `<div>${button(url, 'Answer them')}</div>`, signoff: false, footerNote: `Internal alert from the ${esc(company.name)} portal.` }) };
}

function testEmail(name) {
  return { subject: 'Maple Journey website: email is working', text: `Hi ${name || 'there'},\n\nThis test was sent from the Maple Journey website at ${new Date().toISOString()}. If you can read it, lead alerts and customer confirmations are working.${sig}${textFoot()}`,
    htmlBody: layout({ preheader: 'Lead alerts and customer confirmations are working.', eyebrow: 'Email test', title: 'Email is working.', body: p(`Hi ${esc(name || 'there')}, this test was sent from the website at ${esc(new Date().toUTCString())}. If you can read it, lead alerts and customer confirmations will reach their inboxes.`) + `<div style="margin:0 0 8px">${button(site() + '/admin', 'Open admin')}</div>`, signoff: false, footerNote: `Internal test from the ${esc(company.name)} website.` }) };
}

// A voice message left on the website call line, for the team. The recording is attached.
function voicemailEmail({ vm, lead, listenUrl }) {
  const mmss = s => `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
  const who = tidy(vm.name || 'A website caller');
  const phone = String(vm.phone || '').replace(/[^0-9]/g, '');
  const facts = [['Name', vm.name], ['Phone', vm.phone], ['Email', vm.email], ['About', vm.topicLabel], ['Length', vm.duration_s ? mmss(vm.duration_s) : ''], ['Reference', lead && lead.ref]].filter(f => f[1]);
  const rows = facts.map(([k, v]) => `<tr><td style="padding:10px 0;border-bottom:1px solid ${C.line}"><div style="font:600 12px/1.3 ${FONT};letter-spacing:.06em;text-transform:uppercase;color:${C.muted};margin:0 0 3px">${k}</div><div style="font:400 16px/1.45 ${FONT};color:${C.ink}">${k === 'Email' ? `<a href="mailto:${esc(v)}" style="color:${C.red}">${esc(v)}</a>` : k === 'Phone' ? `<a href="tel:${esc(String(v).replace(/[^0-9+]/g, ''))}" style="color:${C.red}">${esc(v)}</a>` : esc(String(v))}</div></td></tr>`).join('');
  const said = vm.transcript ? panel(`<p style="margin:0 0 8px;font:700 12px/1 ${FONT};letter-spacing:.1em;text-transform:uppercase;color:${C.muted}">What they said</p><p style="margin:0;font:400 16px/1.65 ${FONT};color:${C.ink};white-space:pre-wrap">“${esc(vm.transcript)}”</p>`) : panel(p('No transcript for this message. Play the recording to hear it.', 'margin:0'));
  const summary = vm.summary ? p(`<b style="color:${C.ink}">In short:</b> ${esc(vm.summary)}`) : '';
  const body = summary + said + `<table role="presentation" cellpadding="0" cellspacing="0" border="0" width="100%" style="margin:0 0 24px">${rows}</table>`
    + `<div>${button(listenUrl, 'Listen in the portal')}${vm.phone ? button(`tel:${String(vm.phone).replace(/[^0-9+]/g, '')}`, 'Call back', { outline: true, color: C.ink }) : ''}${phone.length >= 8 ? button(`https://wa.me/${phone}`, 'WhatsApp them', { outline: true, color: C.green }) : ''}</div>`
    + p(`The recording is attached to this email${vm.has_audio ? '' : ' when one was made'}. Mark it as heard in the portal once someone has called back, so nobody calls twice.`, `font-size:14px;color:${C.muted};margin-top:8px`);
  return {
    subject: `🎙️ Voice message from ${who}${vm.phone ? ' · ' + vm.phone : ''}`,
    text: `New voice message from ${who}\n\n${facts.map(([k, v]) => `${k}: ${v}`).join('\n')}\n\nWhat they said:\n${vm.transcript || '(no transcript, play the recording)'}\n\nListen: ${listenUrl}`,
    htmlBody: layout({ preheader: vm.transcript ? String(vm.transcript).slice(0, 120) : 'Play the recording in the portal', eyebrow: 'Voice message', title: who, body, signoff: false, footerNote: `Internal alert from the ${esc(company.name)} website call line.` })
  };
}

// ---------- proposals, invoices, receipts (to the client) ----------
function quoteEmail({ q, lead, sender, link, reminder = false }) {
  const Q = require('./quotes');
  const inv = q.kind === 'invoice', t = Q.totals(q), due = Q.amountDue(q), m = n => Q.money(n, q.currency);
  const first = tidy(String(lead.name || '').split(/\s+/)[0]) || 'there';
  const what = inv ? 'invoice' : 'proposal';
  // What to pay, and when: every part on a proposal, this part on an invoice.
  const dues = t.parts ? (inv ? [[Q.partName(t), t.deposit]] : t.parts.map(x => [`${x.pct}% ${x.when}`, x.amount])) : t.depositPct ? [[`${inv ? 'Due now' : 'Deposit to start'} (${t.depositPct}%)`, t.deposit]] : [];
  const rows = t.lines.map(l => `<tr><td style="padding:9px 0;border-bottom:1px solid ${C.line};font:400 15px/1.45 ${FONT};color:${C.ink}">${esc(l.desc)}${l.qty !== 1 ? ` <span style="color:${C.muted}">× ${esc(String(l.qty))}</span>` : ''}</td><td align="right" style="padding:9px 0 9px 12px;border-bottom:1px solid ${C.line};font:600 15px/1.45 ${FONT};color:${C.ink};white-space:nowrap">${esc(m(l.amount))}</td></tr>`).join('');
  const sum = `<table role="presentation" cellpadding="0" cellspacing="0" border="0" width="100%" style="margin:0 0 8px">${rows}<tr><td style="padding:12px 0 0;font:700 16px ${FONT};color:${C.ink}">Total</td><td align="right" style="padding:12px 0 0;font:800 18px ${HEAD};color:${C.ink};white-space:nowrap">${esc(m(t.total))}</td></tr>${dues.map(([l, a]) => `<tr><td style="padding:6px 0 0;font:600 15px ${FONT};color:${C.red}">${esc(l)}</td><td align="right" style="padding:6px 0 0 12px;font:800 16px ${HEAD};color:${C.red};white-space:nowrap">${esc(m(a))}</td></tr>`).join('')}</table>`;
  const lead1 = reminder
    ? (inv ? `Just a friendly reminder about invoice <b>${esc(q.number)}</b> for <b>${esc(m(due))}</b>. If you’ve already paid, thank you, and you can ignore this email.` : `Just checking in on the proposal we sent. Happy to answer any questions or adjust anything before you decide.`)
    : (inv ? `Here’s your invoice <b>${esc(q.number)}</b>. ${t.part && t.part.n > 1 ? `It’s payment ${t.part.n} of ${t.parts.length}, due ${esc(t.part.when)}.` : t.depositPct ? `It’s the first ${t.depositPct}%, so we can get started.` : ''} Everything you need to pay is on the page below.` : `Thanks for talking with us. Here’s your proposal${q.title ? ` for <b>${esc(q.title)}</b>` : ''}: what we’ll deliver and what it costs. You can accept it online in one tap.`);
  const body = p(`Hi ${esc(first)},`) + p(lead1) + (q.intro && !reminder ? p(esc(q.intro).replace(/\n/g, '<br>')) : '') + panel(sum)
    + `<div style="margin:6px 0 18px">${button(link, inv ? `View & pay ${m(due)}` : 'View & accept proposal')}</div>`
    + p(inv ? 'Please use the invoice number as your payment reference. Once you’ve paid, tap “I’ve made the payment” on the page so we can confirm it quickly.' : `${q.valid_until ? `This proposal is valid until ${esc(new Date(q.valid_until + 'T12:00:00Z').toLocaleDateString('en-GB', { day: 'numeric', month: 'long', year: 'numeric' }))}. ` : ''}Any questions? Just reply to this email.`, `font-size:14px;color:${C.muted}`);
  const subject = reminder ? `Reminder: ${what} ${q.number} from Maple Journey` : `Your ${what} ${q.number} from Maple Journey${q.title ? ': ' + q.title : ''}`;
  return {
    subject,
    text: `Hi ${first},\n\n${reminder ? 'A friendly reminder about your ' + what + '.' : 'Here is your ' + what + ' ' + q.number + '.'}\nTotal: ${m(t.total)}${dues.map(([l, a]) => `\n${l}: ${m(a)}`).join('')}\n\nView it here: ${link}\n\n${sender ? SIG.render(sender, 'plain').text : company.name}`,
    htmlBody: layout({ preheader: `${inv ? 'Invoice' : 'Proposal'} ${q.number} · ${m(inv ? due : t.total)}`, eyebrow: `${inv ? 'Invoice' : 'Proposal'} · ${q.number}`, title: inv ? `Invoice for ${m(due)}` : (q.title || 'Your proposal'), body, signoff: sender ? personSign(sender) : true })
  };
}
function receiptEmail({ q, lead, link, sender }) {
  const Q = require('./quotes');
  const paid = q.paid_amount != null ? q.paid_amount : Q.amountDue(q);
  const first = tidy(String(lead.name || '').split(/\s+/)[0]) || 'there';
  const t = Q.totals(q), nx = Q.nextPart(t);
  if (t.part && t.part.n > 1) { // a later part: the project is already running
    const say = nx ? `The last part, ${Q.money(nx.amount, q.currency)}, is due ${nx.when}.` : 'You’ve now paid for everything.';
    return {
      subject: nx ? `Payment received: ${q.number}` : `Paid in full: ${q.number}`,
      text: `Hi ${first},\n\nWe’ve received your payment of ${Q.money(paid, q.currency)} for invoice ${q.number}. Thank you! ${say}\n\nReceipt: ${link}`,
      htmlBody: layout({ preheader: say, eyebrow: nx ? 'Payment received' : 'Paid in full', title: 'Thank you, your payment is in.', body: p(`Hi ${esc(first)},`) + p(`We’ve received your payment of <b>${esc(Q.money(paid, q.currency))}</b> for invoice <b>${esc(q.number)}</b>, payment ${t.part.n} of ${t.parts.length}.`) + p(esc(say)) + `<div>${button(link, 'View your receipt')}</div>`, signoff: sender ? personSign(sender) : true })
    };
  }
  const body = p(`Hi ${esc(first)},`) + p(`We’ve received your payment of <b>${esc(Q.money(paid, q.currency))}</b> for invoice <b>${esc(q.number)}</b>. Thank you!`)
    + p('Your project is now under way. Here’s what happens next:') + steps([['Kick-off', 'We’ll be in touch within one business day to confirm the plan and timeline.'], ['We build', 'You get regular updates and can give feedback at every stage.'], ['Launch', 'We go live together and make sure everything works.']])
    + `<div>${button(link, 'View your receipt')}</div>`;
  return {
    subject: `Payment received: ${q.number} · your project starts`,
    text: `Hi ${first},\n\nWe’ve received your payment of ${Q.money(paid, q.currency)} for invoice ${q.number}. Thank you! Your project is now under way and we’ll be in touch within one business day.\n\nReceipt: ${link}`,
    htmlBody: layout({ preheader: `Payment received for ${q.number}. Your project starts now.`, eyebrow: 'Payment received', title: 'Thank you, we’re starting! 🎉', body, signoff: sender ? personSign(sender) : true })
  };
}

// One gathered email about what our other apps are waiting for (lib/apps.js). It names the app and the kind, never a customer.
function appsEmail(to, m) {
  if (!to.length) return Promise.resolve({ sent: false });
  return send({ to: to.join(','), subject: m.subject, text: `${m.intro}\n\n${m.apps.map(a => `${a.name}\n${a.lines.map(l => '• ' + l).join('\n')}`).join('\n\n')}\n\nOpen the portal: ${m.url}`,
    htmlBody: layout({ preheader: m.apps.map(a => a.name).join(', '), eyebrow: 'Our apps', title: m.subject, signoff: false,
      body: p(esc(m.intro)) + m.apps.map(a => panel(`<p style="margin:0 0 6px;font:700 15px/1.4 ${FONT};color:${C.ink}">${esc(a.name)}</p>${a.lines.map(l => `<p style="margin:0;font:400 15px/1.6 ${FONT};color:${C.ink}">${esc(l)}</p>`).join('')}`)).join('') + `<div style="margin:6px 0 14px">${button(m.url, 'Open the portal')}</div>`,
      footerNote: `Internal alert from the ${esc(company.name)} portal. Customers’ details stay in each app.` }) });
}

module.exports = { bits: { button, p, steps, panel }, appsEmail, waitingEmail, sharedMode, quoteEmail, receiptEmail, voicemailEmail, loginLinkEmail, inviteEmail, leadEmails, replyEmail, send, testEmail, layout, teamAlert, visitorEmail, assignedEmail, overdueEmail, sendAsPerson, signatureEmail };

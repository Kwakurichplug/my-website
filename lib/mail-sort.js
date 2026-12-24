'use strict';
// Who may see an email that arrives at the shared address, decided before anyone on the team can open it.
// Mail for the team goes to everyone who uses the page, letters to the library included. Two kinds go to the main owner's
// sign-in only: account mail (codes, password resets, sign-in links) and identity papers. When it isn't clear, the owner gets
// it first and can share it with one tap, because a private email shown by mistake can't be taken back. Library letters are
// recognised too, so that an answer to one goes out in the library's name.

const LABEL = { code: 'Account mail', id: 'ID papers', library: 'Library mail', unsure: 'Check first', rule: 'Kept private', system: 'From the portal' };

// ---- account mail ----
const CODE_SUBJECT = /\b(verif(y|ication|ied)|confirm(ation)? (your|code)|security (code|alert|key|notice)|(log|sign)[- ]?in\b|log ?on\b|one[- ]time|passcode|pass ?word|otp\b|2fa|two[- ](step|factor)|multi[- ]factor|authenticat(e|ion|or)|magic link|(access|login|sign[- ]?in|activation) (code|link)|activate your|recover(y)?\b|unlock|new (device|login|sign[- ]?in)|unusual|suspicious|invited you|invitation to (join|collaborate)|code de (vérification|sécurité)|mot de passe|código|contraseña|bestätig)/i;
const CODE_BODY = /\b(verification code|security code|(your|the|this) (\w+ ){0,3}code (is|below|to)|enter (the|this) (\w+ )?code|one[- ]time (code|password|pin|link)|passcode|\botp\b|(reset|change|set|create|choose) (your |a |my |the )?(new )?password|password (reset|was changed|has been changed)|(sign|log)[- ]?in (link|code|attempt|request)|magic link|(sign|log) in to your|verify (your|this) (email|account|identity|address|device|phone)|confirm (your|this) (email|account|address|identity|device)|activate your account|two[- ](factor|step)|recovery (code|phrase|key|email)|new (sign[- ]?in|login|device)|didn.t (request|make) this|if (this wasn.t|it wasn.t|you didn.t|you did not) (you|request|make|ask)|do not share (this|it|your)|never share (this|your)|mot de passe|code de vérification)/i;
const LOOSE_CODE = /(^|[\s:>])((\d[ -]?){4,8}|[A-Z0-9]{3,4}-[A-Z0-9]{3,4}|[A-Z0-9]*\d[A-Z0-9]*[A-Z][A-Z0-9]{2,6})(?=[\s.<]|$)/m;
const AUTH_LINK = /[/?&=._-](verify|verification|confirm|confirmation|activate|activation|reset|recover|unlock|magic|otp|passwordless|password|passwd|signin|sign-in|sign_in|login|log-in|logon|auth|oauth|sso|token|ticket|invite|invitation|invitations|accept|set-password|welcome|session|code)([/?&=._-]|$)/i;
const ROBOT = /^(no|do|don.?t)[-_.]?(not[-_.]?)?reply|^(donotreply|noreply|notifications?|notify|alerts?|security|accounts?(-[a-z]+)?|account-security|mailer-daemon|postmaster|bounces?|auto(mated|matic)?|system|service|verify|verification|auth|login|signin|billing|receipts?|invoices?|statements?|updates?|news(letter)?|info-?mail(er)?)([-_.+@]|$)/i;

// Addresses nobody answers from.
const NOREPLY = /^(no|do|don.?t)[-_.]?(not[-_.]?)?reply|^(donotreply|noreply|notifications?|notify|alerts?|mailer-daemon|postmaster|bounces?|auto(mated)?)([-_.+@]|$)/i;

// ---- identity papers ----
const ID_WORDS = /\b(passports?|ghana ?card|national id(entity)?( card)?|identity (card|document|papers?)|id cards?|i\.d\. cards?|student id|staff id|voter'?s? (id|card)|driv(er|ing)('?s)? licen[cs]e|birth certificate|residen(ce|t) (permit|card)|study permit|work permit|visa (copy|page|sticker)|ssnit|tin (number|certificate)|social (insurance|security) number|\bsin (card|number)|\bnin\b|bank statement|payslips?|medical report|police (report|clearance)|passport[- ]?(size)? (photo|picture)s?)\b/i;
const ID_NUMBER = /\bGHA-?\d{9}-?\d\b/i;
const ONBOARD = /\b(ambassadors?|onboarding|my (documents?|details|papers|photo|picture))\b/i;

// ---- the library ----
const LIB_STRONG = /\belvynix\b|kind on purpose|maplejourney\.tech\/library|\bnew year('?s)? gift\b|\byour (free )?library\b/i;
const LIB_WORDS = /\b(the forest)\b[^.\n]{0,60}\b(book|chapter|read|page|parable)|\b(book|chapter|read|reading|finished|parable)\b[^.\n]{0,60}\bthe forest\b|\b(your|the|this|these|both|those|two|free|gift|new) (\w+ )?(e-?)?books?\b(?! ?-?keep)|\be-?books?\b|\bchapter (one|two|three|four|five|six|seven|eight|nine|ten|\d+)\b|\bthank(s| you)\b[^.\n]{0,40} gift\b|\b(parables?|the author|author of|paperbacks?)\b/i;
const LIB_REPLY = /<lib-[a-z0-9-]+@/i;

const PICTURE = /^image\//i, PAPER = /^(image\/|application\/pdf)/i;
const files = m => (m.atts || []).filter(a => !a.inline);

// m: { from:{name,email}, to[], subject, text, links[], atts[], refs[], inReplyTo, auto, bulk, list }
// ctx: { ours, readers:Set, teamEmails:Set, customer:bool, passedOn:bool, libraryPrivate:bool, privateFrom:[...], parent:{audience,kind}|null }
function sort(m, ctx = {}) {
  const email = String(m.from.email || '').toLowerCase(), domain = email.split('@')[1] || '', local = email.split('@')[0];
  const subject = String(m.subject || ''), text = String(m.text || '').slice(0, 60000), head = text.slice(0, 6000), all = subject + '\n' + text;
  const mine = email === ctx.ours, robot = !!m.auto || !!m.bulk || !!m.list || ROBOT.test(local + '@');
  const own = kind => ({ audience: 'owner', kind }), team = (kind = '') => ({ audience: 'team', kind });
  const bounce = /^(mailer-daemon|postmaster)$/i.test(local) || /multipart\/report/i.test(m.type || '');

  // The portal's own letters (alerts, sign-in links) that come back to the same address.
  if (mine) return own('system');
  // Account mail comes first, so nothing below can hand it to the team.
  const links = (m.links || []).filter(l => !/unsubscribe|preferences|optout|opt-out/i.test(l));
  const authLink = links.some(l => AUTH_LINK.test(l)), code = LOOSE_CODE.test(head.replace(/\b(19|20)\d\d\b/g, ''));
  if (CODE_SUBJECT.test(subject) && (robot || authLink || (code && CODE_BODY.test(text)))) return own('code');
  if (CODE_BODY.test(text) && (robot || authLink || code)) return own('code');
  if ((m.auto || NOREPLY.test(local + '@')) && !bounce && !m.list && !m.bulk && links.some(l => AUTH_LINK.test(l) || /[?&/=][A-Za-z0-9_-]{24,}/.test(l))) return own('code');

  // An answer in a private conversation stays private. Bounces follow the message they are about.
  if (ctx.parent && ctx.parent.audience === 'owner') return own(ctx.parent.kind || 'unsure');
  // The owner already shared this conversation, so its next library letter goes to everyone too. Papers are checked each time.
  const inTeam = !!ctx.parent && ctx.parent.audience === 'team', shared = inTeam && ['library', 'rule', 'unsure'].includes(ctx.parent.kind);
  const lib = () => ctx.libraryPrivate && !shared ? own('library') : team('library');

  const att = files(m), papers = att.filter(a => PAPER.test(a.type) || /\.(pdf|jpe?g|png|heic|heif|webp|docx?)$/i.test(a.name || ''));
  const names = att.map(a => String(a.name || '').replace(/[-_.]+/g, ' ')).join('\n');
  if (ID_NUMBER.test(all) || ID_NUMBER.test(names)) return own('id');
  if (papers.length && (ID_WORDS.test(names) || ID_WORDS.test(subject) || ID_WORDS.test(head) || ONBOARD.test(subject) || ONBOARD.test(head))) return own('id');

  const refs = [m.inReplyTo, ...(m.refs || [])].join(' ');
  const toLibrary = (m.to || []).some(t => /^library@/i.test(t));
  if (toLibrary || LIB_REPLY.test(refs) || LIB_STRONG.test(all) || LIB_STRONG.test(names)) return lib();
  if (!inTeam && ctx.readers && ctx.readers.has(email) && !(ctx.teamEmails && ctx.teamEmails.has(email)) && !ctx.customer) return lib();
  if (!robot && LIB_WORDS.test(subject + '\n' + head)) return lib();

  // A sender the owner asked to keep private.
  if (!shared && (ctx.privateFrom || []).some(r => r.includes('@') ? email === r : domain === r || domain.endsWith('.' + r))) return own('rule');

  // Someone on the team read it and passed it on themselves, so it is meant for everyone.
  if (ctx.passedOn) return team();

  // Pictures with next to no words could be anyone's papers.
  if (!robot && !inTeam && att.some(a => PICTURE.test(a.type) || /^application\/pdf/i.test(a.type)) && require('./mail-text').split(text).top.replace(/\s+/g, ' ').length < 60) return own('unsure');
  // An empty or encrypted email can't be checked.
  if (!text.trim() && (!subject.trim() || m.sealed)) return own('unsure');
  return team(bounce ? 'bounce' : '');
}

module.exports = { sort, LABEL, ROBOT, NOREPLY };

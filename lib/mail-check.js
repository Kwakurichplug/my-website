'use strict';
// One "email is working" message when the email settings change, and none for an ordinary release.
// MAIL_TEST_TO=someone@example.com switches it on.
async function check({ store, pool, to }) {
  const now = pool.fingerprint(to), before = (await store.getSettings()).mail_checked;
  if (before === now) return 'same';
  if (!before) { await store.setSetting('mail_checked', now); return 'noted'; } // first time: nothing to compare with, so no email
  const t = require('./mail').testEmail('');
  const r = await pool.sendWithFallback({ to, subject: t.subject, text: t.text, html: t.htmlBody }, 'Maple Journey Technologies');
  console.log(`[mail:test] email settings changed: test email ${r.sent ? 'SENT via ' + r.via : 'FAILED'}`);
  if (r.sent) await store.setSetting('mail_checked', now); // if it failed, the next start tries again
  return r.sent ? 'sent' : 'failed';
}
module.exports = { check };

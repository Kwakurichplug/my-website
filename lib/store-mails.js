'use strict';
// Storage for the Mails page: conversations, messages (as plain text) and who has read what in the portal.
// The same functions exist for PostgreSQL (Railway) and for the local JSON file used in development.
const M = ['thread_id', 'dir', 'folder', 'uidv', 'uid', 'message_id', 'in_reply_to', 'refs', 'from_name', 'from_email', 'reply_to', 'to_list', 'cc_list', 'subject', 'body', 'snippet', 'has_html', 'atts', 'audience', 'kind', 'auto', 'quiet', 'spam', 'warn', 'by_email', 'by_name', 'fwd', 'at'];
const JSONB = new Set(['refs', 'to_list', 'cc_list', 'atts', 'fwd']);
const M_SET = ['uidv', 'uid', 'folder', 'audience', 'kind', 'spam', 'warn', 'thread_id'];
const T_SET = ['subject', 'who_name', 'who_email', 'lead_id', 'done_at', 'done_by', 'last_at'];
const LIGHT = ['id', ...M.filter(k => k !== 'body' && k !== 'refs'), 'created_at'];

const SQL = `
        CREATE TABLE IF NOT EXISTS mail_threads (id text PRIMARY KEY, subject text NOT NULL DEFAULT '', who_name text NOT NULL DEFAULT '', who_email text NOT NULL DEFAULT '',
          lead_id text, done_at timestamptz, done_by text NOT NULL DEFAULT '', last_at timestamptz NOT NULL DEFAULT now(), created_at timestamptz NOT NULL DEFAULT now());
        CREATE INDEX IF NOT EXISTS mail_threads_last_idx ON mail_threads (last_at DESC);
        CREATE INDEX IF NOT EXISTS mail_threads_who_idx ON mail_threads (who_email, last_at DESC);
        CREATE TABLE IF NOT EXISTS mail_messages (id text PRIMARY KEY, thread_id text NOT NULL REFERENCES mail_threads(id) ON DELETE CASCADE, dir text NOT NULL, folder text NOT NULL DEFAULT '', uidv text NOT NULL DEFAULT '', uid bigint,
          message_id text NOT NULL DEFAULT '', in_reply_to text NOT NULL DEFAULT '', refs jsonb NOT NULL DEFAULT '[]', from_name text NOT NULL DEFAULT '', from_email text NOT NULL DEFAULT '', reply_to text NOT NULL DEFAULT '',
          to_list jsonb NOT NULL DEFAULT '[]', cc_list jsonb NOT NULL DEFAULT '[]', subject text NOT NULL DEFAULT '', body text NOT NULL DEFAULT '', snippet text NOT NULL DEFAULT '', has_html boolean NOT NULL DEFAULT false, atts jsonb NOT NULL DEFAULT '[]',
          audience text NOT NULL DEFAULT 'owner', kind text NOT NULL DEFAULT '', auto boolean NOT NULL DEFAULT false, quiet boolean NOT NULL DEFAULT false, spam boolean NOT NULL DEFAULT false, warn text NOT NULL DEFAULT '', by_email text NOT NULL DEFAULT '', by_name text NOT NULL DEFAULT '', fwd jsonb,
          at timestamptz NOT NULL DEFAULT now(), created_at timestamptz NOT NULL DEFAULT now());
        ALTER TABLE mail_messages ADD COLUMN IF NOT EXISTS fwd jsonb;
        CREATE UNIQUE INDEX IF NOT EXISTS mail_messages_uid_idx ON mail_messages (folder, uidv, uid) WHERE uid IS NOT NULL;
        CREATE INDEX IF NOT EXISTS mail_messages_thread_idx ON mail_messages (thread_id, at);
        CREATE INDEX IF NOT EXISTS mail_messages_mid_idx ON mail_messages (message_id) WHERE message_id <> '';
        CREATE INDEX IF NOT EXISTS mail_messages_at_idx ON mail_messages (at DESC);
        CREATE TABLE IF NOT EXISTS mail_reads (thread_id text NOT NULL REFERENCES mail_threads(id) ON DELETE CASCADE, user_email text NOT NULL, at timestamptz NOT NULL DEFAULT now(), PRIMARY KEY (thread_id, user_email));`;

function pg({ pool, id, iso }) {
  const out = r => r && ({ ...r, uid: r.uid == null ? null : Number(r.uid), at: iso(r.at), last_at: iso(r.last_at), done_at: r.done_at ? iso(r.done_at) : null, created_at: iso(r.created_at) });
  const q = async (sql, p) => (await pool.query(sql, p)).rows;
  const set = (allowed, f) => Object.keys(f).filter(k => allowed.includes(k));
  return {
    async addMailThread(t) { const k = ['id', 'subject', 'who_name', 'who_email', 'lead_id', 'last_at'], r = { id: id(), subject: '', who_name: '', who_email: '', lead_id: null, last_at: new Date().toISOString(), ...t }; return out((await q(`INSERT INTO mail_threads (${k.join(',')}) VALUES (${k.map((_, i) => '$' + (i + 1)).join(',')}) RETURNING *`, k.map(x => r[x])))[0]); },
    // Returns null when this email is already stored, so two copies of the site can never store or announce it twice.
    async addMail(m) { const k = ['id', ...M.filter(x => m[x] !== undefined)], r = { ...m, id: id() }; return out((await q(`INSERT INTO mail_messages (${k.join(',')}) VALUES (${k.map((_, i) => '$' + (i + 1)).join(',')}) ON CONFLICT DO NOTHING RETURNING *`, k.map(x => JSONB.has(x) ? JSON.stringify(r[x]) : r[x])))[0]) || null; },
    async getMail(mid) { return out((await q('SELECT * FROM mail_messages WHERE id = $1', [mid]))[0]) || null; },
    async mailsByMessageId(list) { return list.length ? (await q('SELECT * FROM mail_messages WHERE message_id = ANY($1) ORDER BY at DESC', [list])).map(out) : []; },
    async getMailThread(tid) { return out((await q('SELECT * FROM mail_threads WHERE id = $1', [tid]))[0]) || null; },
    async mailThreadsById(list) { return list.length ? (await q('SELECT * FROM mail_threads WHERE id = ANY($1)', [list])).map(out) : []; },
    async mailsInThread(tid) { return (await q('SELECT * FROM mail_messages WHERE thread_id = $1 ORDER BY at, created_at', [tid])).map(out); },
    async mailThreadsFrom(email, limit = 20) { return (await q('SELECT * FROM mail_threads WHERE who_email = $1 ORDER BY last_at DESC LIMIT $2', [email, limit])).map(out); },
    async recentMails({ limit = 800, find = '', owner = false } = {}) {
      const p = [limit], w = []; if (!owner) w.push("audience = 'team'");
      if (find) { p.push('%' + find.replace(/[\\%_]/g, c => '\\' + c) + '%'); w.push('(subject ILIKE $2 OR from_name ILIKE $2 OR from_email ILIKE $2 OR body ILIKE $2 OR to_list::text ILIKE $2)'); }
      return (await q(`SELECT ${LIGHT.join(',')} FROM mail_messages ${w.length ? 'WHERE ' + w.join(' AND ') : ''} ORDER BY at DESC LIMIT $1`, p)).map(out);
    },
    async updateMails(list, f) { const k = set(M_SET, f); if (k.length && list.length) await q(`UPDATE mail_messages SET ${k.map((x, i) => `${x} = $${i + 2}`).join(', ')} WHERE id = ANY($1)`, [list, ...k.map(x => f[x])]); },
    async updateMailThread(tid, f) { const k = set(T_SET, f); if (k.length) await q(`UPDATE mail_threads SET ${k.map((x, i) => `${x} = $${i + 2}`).join(', ')} WHERE id = $1`, [tid, ...k.map(x => f[x])]); },
    async markMailRead(tid, email, at) { await q('INSERT INTO mail_reads (thread_id, user_email, at) VALUES ($1,$2,$3) ON CONFLICT (thread_id, user_email) DO UPDATE SET at = GREATEST(mail_reads.at, EXCLUDED.at)', [tid, email, at]); },
    async clearMailAlerts(email, link) { await q('UPDATE notifications SET read_at = now() WHERE user_email = $1 AND link = $2 AND read_at IS NULL', [email, link]); },
    async dropMailAlerts(link, keep) { await q('DELETE FROM notifications WHERE link = $1 AND user_email <> $2', [link, keep]); },
    async mailReads(email) { return Object.fromEntries((await q('SELECT thread_id, at FROM mail_reads WHERE user_email = $1', [email])).map(r => [r.thread_id, iso(r.at)])); }
  };
}

function file({ load, save, id }) {
  const db = () => { const d = load(); d.mail_threads = d.mail_threads || []; d.mail_messages = d.mail_messages || []; d.mail_reads = d.mail_reads || {}; return d; };
  const late = (a, b) => a.at < b.at ? 1 : a.at > b.at ? -1 : 0;
  const light = m => Object.fromEntries(LIGHT.map(k => [k, m[k]]));
  const blank = { folder: '', uidv: '', uid: null, message_id: '', in_reply_to: '', refs: [], from_name: '', from_email: '', reply_to: '', to_list: [], cc_list: [], subject: '', body: '', snippet: '', has_html: false, atts: [], audience: 'owner', kind: '', auto: false, quiet: false, spam: false, warn: '', by_email: '', by_name: '', fwd: null };
  return {
    async addMailThread(t) { const d = db(), r = { id: id(), subject: '', who_name: '', who_email: '', lead_id: null, done_at: null, done_by: '', last_at: new Date().toISOString(), created_at: new Date().toISOString(), ...t }; d.mail_threads.push(r); save(d); return { ...r }; },
    async addMail(m) { const d = db(); if (m.uid != null && d.mail_messages.some(x => x.uid === m.uid && x.uidv === m.uidv && x.folder === m.folder)) return null; const r = { ...blank, ...m, id: id(), at: m.at || new Date().toISOString(), created_at: new Date().toISOString() }; d.mail_messages.push(r); save(d); return { ...r }; },
    async getMail(mid) { return db().mail_messages.find(m => m.id === mid) || null; },
    async mailsByMessageId(list) { return db().mail_messages.filter(m => m.message_id && list.includes(m.message_id)).sort(late); },
    async getMailThread(tid) { return db().mail_threads.find(t => t.id === tid) || null; },
    async mailThreadsById(list) { return db().mail_threads.filter(t => list.includes(t.id)); },
    async mailsInThread(tid) { return db().mail_messages.filter(m => m.thread_id === tid).sort((a, b) => -late(a, b)); },
    async mailThreadsFrom(email, limit = 20) { return db().mail_threads.filter(t => t.who_email === email).sort((a, b) => a.last_at < b.last_at ? 1 : -1).slice(0, limit); },
    async recentMails({ limit = 800, find = '', owner = false } = {}) { const f = find.toLowerCase(); return db().mail_messages.filter(m => (owner || m.audience === 'team') && (!f || [m.subject, m.from_name, m.from_email, m.body, JSON.stringify(m.to_list)].some(x => String(x).toLowerCase().includes(f)))).sort(late).slice(0, limit).map(light); },
    async updateMails(list, f) { const d = db(); for (const m of d.mail_messages) if (list.includes(m.id)) for (const k of M_SET) if (k in f) m[k] = f[k]; save(d); },
    async updateMailThread(tid, f) { const d = db(), t = d.mail_threads.find(x => x.id === tid); if (t) { for (const k of T_SET) if (k in f) t[k] = f[k]; save(d); } },
    async markMailRead(tid, email, at) { const d = db(), r = d.mail_reads[email] = d.mail_reads[email] || {}; if (!r[tid] || r[tid] < at) { r[tid] = at; save(d); } },
    async clearMailAlerts(email, link) { const d = db(); let n = 0; for (const x of d.notifications || []) if (x.user_email === email && x.link === link && !x.read_at) { x.read_at = new Date().toISOString(); n++; } if (n) save(d); },
    async dropMailAlerts(link, keep) { const d = db(); d.notifications = (d.notifications || []).filter(n => n.link !== link || n.user_email === keep); save(d); },
    async mailReads(email) { return { ...(db().mail_reads[email] || {}) }; }
  };
}

module.exports = { SQL, pg, file };

'use strict';
// Storage for leads, notes, team users and portal settings. Uses PostgreSQL when DATABASE_URL
// is set (Railway), otherwise a local JSON file (handy for development). Same API either way.
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');
const MAILS = require('./store-mails');
const SIGN = require('./store-signing');
const APPS = require('./store-apps');
const DAYS = require('./store-days');
const JOBS = require('./store-jobs');
const STARTS = require('./store-starts');
const JOURNEY = require('./store-journey');

const STATUSES = ['NEW', 'CONTACTED', 'CALL_BOOKED', 'PROPOSAL_SENT', 'WON', 'LOST'];
const ROLES = ['owner', 'member', 'helper'];
const id = () => crypto.randomBytes(12).toString('hex');
const now = () => new Date().toISOString();
const USER_FIELDS = ['name', 'role', 'title', 'signature', 'mailbox', 'hash', 'active', 'last_login_at', 'phone', 'sig_style', 'must_change', 'contact_email'];

// Shared filtering for both stores. scope: { assigned: email | 'none' | '' }
const matchQ = (r, q) => { const s = q.toLowerCase(); return [r.name, r.email, r.company, r.country, r.ref].some(x => (x || '').toString().toLowerCase().includes(s)); };

function fileStore(file) {
  fs.mkdirSync(path.dirname(file), { recursive: true });
  const blank = () => ({ leads: [], notes: [], users: [], settings: {}, notifications: [], push: [], calls: [], seq: 1000 });
  const load = () => { try { return { ...blank(), ...JSON.parse(fs.readFileSync(file, 'utf8')) }; } catch { return blank(); } };
  const save = db => { const tmp = file + '.tmp'; fs.writeFileSync(tmp, JSON.stringify(db, null, 1)); fs.renameSync(tmp, file); };
  const ref = l => l.ref || (l.ref_no ? 'MJ-' + l.ref_no : '');
  const out = l => l && ({ ...l, ref: ref(l) });
  return {
    kind: 'file',
    ...MAILS.file({ load, save, id }),
    ...SIGN.file({ load, save, id }),
    ...APPS.file({ load, save, id }),
    ...DAYS.file({ load, save, id }),
    ...JOBS.file({ load, save, id }),
    ...STARTS.file({ load, save, id }),
    ...JOURNEY.file({ load, save, id }),
    async init() { const db = load(); db.leads.forEach(l => { if (!l.ref_no) l.ref_no = ++db.seq; }); save(db); },
    async createLead(lead) { const db = load(); const row = { id: id(), status: 'NEW', created_at: now(), updated_at: now(), ref_no: ++db.seq, ...lead }; db.leads.push(row); save(db); return out(row); },
    async listLeads({ status, q, assigned, spam = false } = {}) {
      let rows = load().leads.slice().reverse().map(out).filter(r => !!r.spam === !!spam);
      if (status) rows = rows.filter(r => r.status === status);
      if (assigned === 'none') rows = rows.filter(r => !r.assigned_to); else if (assigned) rows = rows.filter(r => r.assigned_to === assigned || (r.watchers || []).includes(assigned));
      if (q) rows = rows.filter(r => matchQ(r, q));
      return rows;
    },
    async getLead(lid) { const db = load(); const lead = db.leads.find(l => l.id === lid); if (!lead) return null; return { lead: out(lead), notes: db.notes.filter(n => n.lead_id === lid).sort((a, b) => a.created_at < b.created_at ? 1 : -1) }; },
    async updateStatus(lid, status, author) { const db = load(); const l = db.leads.find(x => x.id === lid); if (!l) return; const old = l.status; l.status = status; l.updated_at = now(); db.notes.push({ id: id(), lead_id: lid, kind: 'status_change', body: `${old} → ${status}`, author, created_at: now() }); save(db); },
    async addNote(lid, body, author, kind = 'note') { const db = load(); db.notes.push({ id: id(), lead_id: lid, kind, body, author, created_at: now() }); const l = db.leads.find(x => x.id === lid); if (l) l.updated_at = now(); save(db); },
    async setLeadFields(lid, fields) { const db = load(); const l = db.leads.find(x => x.id === lid); if (!l) return; Object.assign(l, fields, { updated_at: now() }); save(db); },
    async unassignedLeads() { return load().leads.filter(l => !l.assigned_to).map(out); },
    async spamCount() { return load().leads.filter(l => l.spam).length; },
    async overdueCandidates(hours, { all = false } = {}) { const cut = Date.now() - hours * 3600e3; return load().leads.filter(l => l.status === 'NEW' && !l.first_reply_at && (all || !l.overdue_notified_at) && Date.parse(l.created_at) < cut).map(out); },
    async stats({ assigned } = {}) {
      let rows = load().leads.filter(r => !r.spam); if (assigned) rows = rows.filter(r => r.assigned_to === assigned);
      const by = k => rows.reduce((m, r) => (m[r[k] || '—'] = (m[r[k] || '—'] || 0) + 1, m), {}); const week = Date.now() - 7 * 864e5;
      return { total: rows.length, week: rows.filter(r => Date.parse(r.created_at) > week).length, byStatus: by('status'), byType: by('type'), byCountry: by('country'), byAssignee: by('assigned_to') };
    },
    // users
    async listUsers() { return load().users.slice(); },
    async createUser(u) { const db = load(); const row = { id: id(), role: 'member', title: '', signature: '', mailbox: '', active: true, created_at: now(), updated_at: now(), ...u, email: u.email.toLowerCase() }; db.users.push(row); save(db); return row; },
    async updateUser(uid, fields) { const db = load(); const u = db.users.find(x => x.id === uid); if (!u) return null; for (const k of USER_FIELDS) if (k in fields) u[k] = fields[k]; u.updated_at = now(); save(db); return u; },
    // settings
    async getSettings() { return load().settings || {}; },
    async setSetting(key, value) { const db = load(); db.settings[key] = value; save(db); },
    // notifications
    async removeNotifications(link) { const db = load(); db.notifications = db.notifications.filter(n => n.link !== link); save(db); },
    async addNotifications(list) { const db = load(); for (const n of list) db.notifications.push({ id: id(), created_at: now(), read_at: null, ...n }); if (db.notifications.length > 5000) db.notifications = db.notifications.slice(-5000); save(db); },
    async listNotifications(email, limit = 50) { return load().notifications.filter(n => n.user_email === email).reverse().slice(0, limit); },
    async unreadCount(email) { return load().notifications.filter(n => n.user_email === email && !n.read_at).length; },
    async markRead(email, nid) { const db = load(); for (const n of db.notifications) if (n.user_email === email && !n.read_at && (nid === 'all' || n.id === nid)) n.read_at = now(); save(db); },
    async getNotification(email, nid) { return load().notifications.find(n => n.user_email === email && n.id === nid) || null; },
    // phone / browser push subscriptions
    async addPushSub(email, sub, ua) { const db = load(); db.push = (db.push || []).filter(x => x.endpoint !== sub.endpoint); db.push.push({ id: id(), user_email: email, endpoint: sub.endpoint, keys: sub.keys, ua: ua || '', created_at: now() }); save(db); },
    async listPushSubs(email) { return (load().push || []).filter(x => x.user_email === email); },
    async removePushSub(endpoint) { const db = load(); db.push = (db.push || []).filter(x => x.endpoint !== endpoint); save(db); },
    // phone log
    async addCall(c) { const db = load(); db.calls = db.calls || []; const row = { id: id(), created_at: now(), ...c }; db.calls.push(row); if (db.calls.length > 5000) db.calls = db.calls.slice(-5000); save(db); return row; },
    async listCalls({ outcome, limit = 300 } = {}) { let r = (load().calls || []).slice().reverse(); if (outcome) r = r.filter(c => c.outcome === outcome); return r.slice(0, limit); },
    async callsByCaller(key, limit = 20) { return (load().calls || []).filter(c => c.caller_key === key).reverse().slice(0, limit); },
    // voicemail: audio files next to the data file, details in the JSON
    async addVoicemail(v) { const db = load(); db.voicemails = db.voicemails || []; const row = { id: id(), created_at: now(), heard_at: null, heard_by: '', transcript: '', transcript_src: '', summary: '', duration_s: 0, ...v }; const audio = row.audio; delete row.audio; row.has_audio = !!(audio && audio.length); if (row.has_audio) { const dir = path.join(path.dirname(file), 'voicemail'); fs.mkdirSync(dir, { recursive: true }); fs.writeFileSync(path.join(dir, row.id + '.wav'), audio); } db.voicemails.push(row); save(db); return row; },
    async getVoicemail(vid, withAudio) { const v = (load().voicemails || []).find(x => x.id === vid); if (!v) return null; if (!withAudio) return v; let audio = null; try { audio = fs.readFileSync(path.join(path.dirname(file), 'voicemail', vid + '.wav')); } catch {} return { ...v, audio }; },
    async listVoicemails(limit = 300) { return (load().voicemails || []).slice().reverse().slice(0, limit); },
    async updateVoicemail(vid, f) { const db = load(); const v = (db.voicemails || []).find(x => x.id === vid); if (v) { Object.assign(v, f); save(db); } return v || null; },
    async voicemailsUnheard() { return (load().voicemails || []).filter(v => !v.heard_at).length; },
    // proposals & invoices
    async createQuote(q) { const db = load(); db.quotes = db.quotes || []; db.qseq = db.qseq || {}; const k = q.kind === 'invoice' ? 'invoice' : 'proposal'; db.qseq[k] = (db.qseq[k] || 1000) + 1; const row = { id: id(), token: crypto.randomBytes(18).toString('base64url'), status: 'draft', items: [], created_at: now(), updated_at: now(), discount: 0, tax_pct: 0, deposit_pct: 0, ...q, kind: k, number: (k === 'invoice' ? 'INV-' : 'Q-') + db.qseq[k] }; db.quotes.push(row); save(db); return row; },
    async getQuote(qid) { return (load().quotes || []).find(q => q.id === qid) || null; },
    async getQuoteByToken(t) { return (load().quotes || []).find(q => q.token === t) || null; },
    async listQuotes({ lead_id, status } = {}) { let r = (load().quotes || []).slice().reverse(); if (lead_id) r = r.filter(q => q.lead_id === lead_id); if (status) r = r.filter(q => [].concat(status).includes(q.status)); return r; },
    async updateQuote(qid, f) { const db = load(); const q = (db.quotes || []).find(x => x.id === qid); if (!q) return null; Object.assign(q, f, { updated_at: now() }); save(db); return q; },
    // site visits (privacy-friendly: anonymous daily visitor code, no IPs stored)
    async addVisit(v) { const db = load(); db.visits = db.visits || []; db.visits.push({ at: now(), ...v }); if (db.visits.length > 50000) db.visits = db.visits.slice(-50000); save(db); },
    async visitStats() {
      const all = load().visits || [], now = Date.now(), day = 864e5, today = new Date(new Date().toISOString().slice(0, 10)).getTime();
      const rows = all.filter(v => !v.hb && Date.parse(v.at) > now - 30 * day);
      const uniq = (list, key = v => v.vid) => new Set(list.map(key)).size, dk = v => v.vid + v.at.slice(0, 10);
      const group = (list, key, lim) => Object.values(list.reduce((m, v) => { const k = key(v); if (!k && k !== '') return m; (m[k] = m[k] || { k, l: [] }).l.push(v); return m; }, {})).map(g => ({ k: g.k, v: g.l.length, u: uniq(g.l) })).sort((a, b) => b.u - a.u || b.v - a.v).slice(0, lim);
      const t7 = rows.filter(v => Date.parse(v.at) > now - 7 * day), t0 = rows.filter(v => Date.parse(v.at) >= today);
      return {
        live: uniq(all.filter(v => Date.parse(v.at) > now - 5 * 60e3)),
        tot: { v_today: t0.length, u_today: uniq(t0), v_7: t7.length, u_7: uniq(t7, dk), v_30: rows.length, u_30: uniq(rows, dk) },
        daily: group(rows, v => v.at.slice(0, 10), 40).map(g => ({ d: g.k, v: g.v, u: g.u })).sort((a, b) => a.d < b.d ? -1 : 1),
        pages: group(rows, v => v.path, 12).sort((a, b) => b.v - a.v).map(g => ({ path: g.k, v: g.v, u: g.u })),
        srcs: group(rows.filter(v => v.src), v => v.src, 10).map(g => ({ src: g.k, u: g.u })),
        camps: group(rows.filter(v => v.utm_campaign), v => v.utm_campaign, 8).map(g => ({ c: g.k, s: (rows.find(v => v.utm_campaign === g.k) || {}).utm_source, u: g.u })),
        devs: group(rows, v => v.device, 5).map(g => ({ k: g.k, u: g.u })),
        regs: group(rows.filter(v => v.region), v => v.region, 8).map(g => ({ k: g.k, u: g.u })),
        recent: all.filter(v => !v.hb).slice(-25).reverse()
      };
    },
    async pruneVisits() { const db = load(); const cut = new Date(Date.now() - 400 * 864e5).toISOString(); db.visits = (db.visits || []).filter(v => v.at >= cut); save(db); }
  };
}

function pgStore(url) {
  const { Pool } = require('pg');
  const pool = new Pool({ max: Number(process.env.PG_POOL || 20), idleTimeoutMillis: 30e3, connectionTimeoutMillis: 10e3, statement_timeout: 15e3, connectionString: url, ssl: /sslmode=require|railway\.app|rlwy\.net/.test(url) && !/railway\.internal/.test(url) ? { rejectUnauthorized: false } : undefined });
  const cols = ['type', 'name', 'email', 'phone', 'company', 'country', 'needs', 'description', 'existing_url', 'files_link', 'budget', 'currency', 'timeline', 'heard_from', 'agency_name', 'consent', 'utm_source', 'utm_medium', 'utm_campaign', 'referrer', 'landing_page', 'ip_hash', 'user_agent', 'event_slug', 'assigned_to', 'spam', 'promo'];
  const iso = v => v instanceof Date ? v.toISOString() : v;
  const VM_COLS = 'id, call_id, lead_id, name, phone, email, topic, duration_s, mime, transcript, transcript_src, summary, heard_at, heard_by, created_at, (audio IS NOT NULL) AS has_audio';
  const vmOut = r => ({ ...r, created_at: iso(r.created_at), heard_at: iso(r.heard_at) });
  const Q_COLS = ['lead_id', 'status', 'title', 'intro', 'items', 'currency', 'discount', 'tax_pct', 'deposit_pct', 'valid_until', 'due_date', 'terms', 'pay_info', 'pay_link', 'plan', 'part', 'from_quote', 'created_by', 'sent_by', 'sent_at', 'viewed_at', 'accepted_at', 'accepted_name', 'reported_at', 'reported_ref', 'paid_at', 'paid_amount', 'paid_by'];
  const Q_JSON = (k, v) => k === 'items' ? JSON.stringify(v || []) : k === 'plan' ? (v ? JSON.stringify(v) : null) : v;
  const day = v => v instanceof Date ? v.toISOString().slice(0, 10) : v;
  const qOut = r => ({ ...r, items: typeof r.items === 'string' ? JSON.parse(r.items) : r.items || [], discount: +r.discount || 0, tax_pct: +r.tax_pct || 0, deposit_pct: +r.deposit_pct || 0, plan: typeof r.plan === 'string' ? JSON.parse(r.plan) : r.plan || null, part: +r.part || 0, paid_amount: r.paid_amount == null ? null : +r.paid_amount,
    valid_until: day(r.valid_until), due_date: day(r.due_date), ...Object.fromEntries(['sent_at', 'viewed_at', 'accepted_at', 'reported_at', 'paid_at', 'created_at', 'updated_at'].map(x => [x, iso(r[x])])) });
  const row = r => r && ({ ...r, created_at: iso(r.created_at), updated_at: iso(r.updated_at), first_reply_at: iso(r.first_reply_at), overdue_notified_at: iso(r.overdue_notified_at), last_login_at: iso(r.last_login_at), ref: r.ref_no ? 'MJ-' + r.ref_no : '' });
  const LEAD_SET = ['assigned_to', 'first_reply_at', 'overdue_notified_at', 'watchers', 'currency', 'price_requested_at', 'spam'];
  return {
    kind: 'postgres',
    ...MAILS.pg({ pool, id, iso }),
    ...SIGN.pg({ pool, id, iso }),
    ...APPS.pg({ pool, id, iso }),
    ...DAYS.pg({ pool, id, iso }),
    ...JOBS.pg({ pool, id, iso }),
    ...STARTS.pg({ pool, id, iso }),
    ...JOURNEY.pg({ pool, id, iso }),
    async init() {
      await pool.query(`CREATE TABLE IF NOT EXISTS leads (
        id text PRIMARY KEY, status text NOT NULL DEFAULT 'NEW', type text NOT NULL, name text NOT NULL, email text NOT NULL,
        phone text, company text, country text, needs text[], description text, existing_url text, files_link text,
        budget text, currency text, timeline text, heard_from text, agency_name text, consent boolean NOT NULL DEFAULT false,
        utm_source text, utm_medium text, utm_campaign text, referrer text, landing_page text, ip_hash text, user_agent text,
        created_at timestamptz NOT NULL DEFAULT now(), updated_at timestamptz NOT NULL DEFAULT now());
        CREATE TABLE IF NOT EXISTS lead_notes (id text PRIMARY KEY, lead_id text NOT NULL REFERENCES leads(id) ON DELETE CASCADE,
        kind text NOT NULL DEFAULT 'note', body text NOT NULL, author text, created_at timestamptz NOT NULL DEFAULT now());
        CREATE INDEX IF NOT EXISTS leads_created_idx ON leads (created_at DESC);
        CREATE SEQUENCE IF NOT EXISTS lead_ref_seq START 1001;
        ALTER TABLE leads ADD COLUMN IF NOT EXISTS event_slug text;
        ALTER TABLE leads ADD COLUMN IF NOT EXISTS assigned_to text;
        ALTER TABLE leads ADD COLUMN IF NOT EXISTS first_reply_at timestamptz;
        ALTER TABLE leads ADD COLUMN IF NOT EXISTS overdue_notified_at timestamptz;
        ALTER TABLE leads ADD COLUMN IF NOT EXISTS ref_no bigint;
        ALTER TABLE leads ADD COLUMN IF NOT EXISTS watchers text[] NOT NULL DEFAULT '{}';
        ALTER TABLE leads ADD COLUMN IF NOT EXISTS price_requested_at timestamptz;
        ALTER TABLE leads ADD COLUMN IF NOT EXISTS spam boolean NOT NULL DEFAULT false;
        ALTER TABLE leads ADD COLUMN IF NOT EXISTS promo text;
        ALTER TABLE leads ALTER COLUMN ref_no SET DEFAULT nextval('lead_ref_seq');
        CREATE INDEX IF NOT EXISTS leads_assigned_idx ON leads (assigned_to, created_at DESC);
        CREATE TABLE IF NOT EXISTS users (id text PRIMARY KEY, email text NOT NULL UNIQUE, name text NOT NULL, role text NOT NULL DEFAULT 'member',
          title text NOT NULL DEFAULT '', signature text NOT NULL DEFAULT '', mailbox text NOT NULL DEFAULT '', hash text NOT NULL,
          active boolean NOT NULL DEFAULT true, last_login_at timestamptz, created_at timestamptz NOT NULL DEFAULT now(), updated_at timestamptz NOT NULL DEFAULT now());
        ALTER TABLE users ADD COLUMN IF NOT EXISTS phone text NOT NULL DEFAULT '';
        ALTER TABLE users ADD COLUMN IF NOT EXISTS sig_style text NOT NULL DEFAULT '';
        ALTER TABLE users ADD COLUMN IF NOT EXISTS must_change boolean NOT NULL DEFAULT false;
        ALTER TABLE users ADD COLUMN IF NOT EXISTS contact_email text NOT NULL DEFAULT '';
        CREATE TABLE IF NOT EXISTS settings (key text PRIMARY KEY, value jsonb NOT NULL, updated_at timestamptz NOT NULL DEFAULT now());
        CREATE TABLE IF NOT EXISTS notifications (id text PRIMARY KEY, user_email text NOT NULL, kind text NOT NULL, title text NOT NULL, body text NOT NULL DEFAULT '',
          link text NOT NULL DEFAULT '', created_at timestamptz NOT NULL DEFAULT now(), read_at timestamptz);
        CREATE INDEX IF NOT EXISTS notifications_user_idx ON notifications (user_email, created_at DESC);
        CREATE TABLE IF NOT EXISTS push_subs (endpoint text PRIMARY KEY, user_email text NOT NULL, keys jsonb NOT NULL, ua text NOT NULL DEFAULT '', created_at timestamptz NOT NULL DEFAULT now());
        CREATE INDEX IF NOT EXISTS push_subs_user_idx ON push_subs (user_email);
        CREATE TABLE IF NOT EXISTS calls (id text PRIMARY KEY, started_at timestamptz NOT NULL, ended_at timestamptz, outcome text NOT NULL,
          name text NOT NULL DEFAULT '', phone text NOT NULL DEFAULT '', email text NOT NULL DEFAULT '', page text NOT NULL DEFAULT '',
          agent_email text NOT NULL DEFAULT '', talk_s integer NOT NULL DEFAULT 0, ring_s integer NOT NULL DEFAULT 0, lead_id text, note text NOT NULL DEFAULT '',
          created_at timestamptz NOT NULL DEFAULT now());
        ALTER TABLE calls ADD COLUMN IF NOT EXISTS caller_key text NOT NULL DEFAULT '';
        ALTER TABLE calls ADD COLUMN IF NOT EXISTS topic text NOT NULL DEFAULT '';
        ALTER TABLE calls ADD COLUMN IF NOT EXISTS is_return boolean NOT NULL DEFAULT false;
        CREATE INDEX IF NOT EXISTS calls_caller_idx ON calls (caller_key, started_at DESC);
        CREATE INDEX IF NOT EXISTS calls_started_idx ON calls (started_at DESC);
        ALTER TABLE calls ADD COLUMN IF NOT EXISTS vm_id text;
        ALTER TABLE calls ADD COLUMN IF NOT EXISTS quality jsonb;
        CREATE TABLE IF NOT EXISTS voicemails (id text PRIMARY KEY, call_id text, lead_id text, name text NOT NULL DEFAULT '', phone text NOT NULL DEFAULT '', email text NOT NULL DEFAULT '',
          topic text NOT NULL DEFAULT '', duration_s integer NOT NULL DEFAULT 0, mime text NOT NULL DEFAULT 'audio/wav', audio bytea, transcript text NOT NULL DEFAULT '',
          transcript_src text NOT NULL DEFAULT '', summary text NOT NULL DEFAULT '', heard_at timestamptz, heard_by text NOT NULL DEFAULT '', created_at timestamptz NOT NULL DEFAULT now());
        CREATE INDEX IF NOT EXISTS voicemails_created_idx ON voicemails (created_at DESC);
        CREATE SEQUENCE IF NOT EXISTS quote_seq START 1001;
        CREATE SEQUENCE IF NOT EXISTS invoice_seq START 1001;
        CREATE TABLE IF NOT EXISTS quotes (id text PRIMARY KEY, token text UNIQUE NOT NULL, lead_id text NOT NULL, kind text NOT NULL, number text NOT NULL, status text NOT NULL DEFAULT 'draft',
          title text NOT NULL DEFAULT '', intro text NOT NULL DEFAULT '', items jsonb NOT NULL DEFAULT '[]', currency text NOT NULL DEFAULT 'GHS', discount numeric NOT NULL DEFAULT 0, tax_pct numeric NOT NULL DEFAULT 0,
          deposit_pct numeric NOT NULL DEFAULT 0, valid_until date, due_date date, terms text NOT NULL DEFAULT '', pay_info text NOT NULL DEFAULT '', pay_link text NOT NULL DEFAULT '',
          from_quote text, created_by text NOT NULL DEFAULT '', sent_by text NOT NULL DEFAULT '', sent_at timestamptz, viewed_at timestamptz, accepted_at timestamptz, accepted_name text NOT NULL DEFAULT '',
          reported_at timestamptz, reported_ref text NOT NULL DEFAULT '', paid_at timestamptz, paid_amount numeric, paid_by text NOT NULL DEFAULT '', created_at timestamptz NOT NULL DEFAULT now(), updated_at timestamptz NOT NULL DEFAULT now());
        ALTER TABLE quotes ADD COLUMN IF NOT EXISTS plan jsonb;
        ALTER TABLE quotes ADD COLUMN IF NOT EXISTS part integer NOT NULL DEFAULT 0;
        CREATE INDEX IF NOT EXISTS quotes_lead_idx ON quotes (lead_id, created_at DESC);
        CREATE TABLE IF NOT EXISTS visits (id bigserial PRIMARY KEY, at timestamptz NOT NULL DEFAULT now(), vid text NOT NULL, hb boolean NOT NULL DEFAULT false,
          path text NOT NULL DEFAULT '', ref text NOT NULL DEFAULT '', utm_source text NOT NULL DEFAULT '', utm_medium text NOT NULL DEFAULT '', utm_campaign text NOT NULL DEFAULT '',
          device text NOT NULL DEFAULT '', browser text NOT NULL DEFAULT '', region text NOT NULL DEFAULT '', src text NOT NULL DEFAULT '');
        ALTER TABLE visits ADD COLUMN IF NOT EXISTS src text NOT NULL DEFAULT '';
        CREATE INDEX IF NOT EXISTS visits_at_idx ON visits (at DESC);${MAILS.SQL}${SIGN.SQL}${APPS.SQL}${DAYS.SQL}${JOBS.SQL}${STARTS.SQL}${JOURNEY.SQL}`);
      // Give older leads a reference number, oldest first.
      await pool.query(`UPDATE leads l SET ref_no = s.n FROM (SELECT id, nextval('lead_ref_seq') n FROM (SELECT id FROM leads WHERE ref_no IS NULL ORDER BY created_at) o) s WHERE l.id = s.id`);
    },
    async createLead(lead) {
      const lid = id(); const vals = cols.map(c => c === 'spam' ? !!lead.spam : lead[c] === undefined ? null : lead[c]);
      const { rows } = await pool.query(`INSERT INTO leads (id, ${cols.join(',')}) VALUES ($1, ${cols.map((_, i) => '$' + (i + 2)).join(',')}) RETURNING *`, [lid, ...vals]);
      return row(rows[0]);
    },
    async listLeads({ status, q, assigned, spam = false } = {}) {
      const where = [spam ? 'spam' : 'NOT spam']; const p = [];
      if (status) { p.push(status); where.push(`status = $${p.length}`); }
      if (assigned === 'none') where.push('assigned_to IS NULL'); else if (assigned) { p.push(assigned); where.push(`(assigned_to = $${p.length} OR $${p.length} = ANY(watchers))`); }
      if (q) { p.push('%' + q + '%'); const n = p.length; where.push(`(name ILIKE $${n} OR email ILIKE $${n} OR company ILIKE $${n} OR country ILIKE $${n} OR ('MJ-' || ref_no) ILIKE $${n})`); }
      const { rows } = await pool.query(`SELECT * FROM leads ${where.length ? 'WHERE ' + where.join(' AND ') : ''} ORDER BY created_at DESC LIMIT 500`, p);
      return rows.map(row);
    },
    async getLead(lid) {
      const { rows } = await pool.query('SELECT * FROM leads WHERE id = $1', [lid]); if (!rows[0]) return null;
      const n = await pool.query('SELECT * FROM lead_notes WHERE lead_id = $1 ORDER BY created_at DESC', [lid]);
      return { lead: row(rows[0]), notes: n.rows.map(row) };
    },
    async updateStatus(lid, status, author) {
      const { rows } = await pool.query('SELECT status FROM leads WHERE id = $1', [lid]); if (!rows[0]) return;
      await pool.query('UPDATE leads SET status = $2, updated_at = now() WHERE id = $1', [lid, status]);
      await pool.query('INSERT INTO lead_notes (id, lead_id, kind, body, author) VALUES ($1,$2,$3,$4,$5)', [id(), lid, 'status_change', `${rows[0].status} → ${status}`, author]);
    },
    async addNote(lid, body, author, kind = 'note') {
      await pool.query('INSERT INTO lead_notes (id, lead_id, kind, body, author) VALUES ($1,$2,$3,$4,$5)', [id(), lid, kind, body, author]);
      await pool.query('UPDATE leads SET updated_at = now() WHERE id = $1', [lid]);
    },
    async setLeadFields(lid, fields) {
      const keys = Object.keys(fields).filter(k => LEAD_SET.includes(k)); if (!keys.length) return;
      await pool.query(`UPDATE leads SET ${keys.map((k, i) => `${k} = $${i + 2}`).join(', ')}, updated_at = now() WHERE id = $1`, [lid, ...keys.map(k => fields[k])]);
    },
    async unassignedLeads() { return (await pool.query('SELECT * FROM leads WHERE assigned_to IS NULL')).rows.map(row); },
    async spamCount() { return (await pool.query('SELECT count(*)::int n FROM leads WHERE spam')).rows[0].n; },
    async overdueCandidates(hours, { all = false } = {}) {
      return (await pool.query(`SELECT * FROM leads WHERE status = 'NEW' AND first_reply_at IS NULL AND ($2 OR overdue_notified_at IS NULL) AND created_at < now() - make_interval(hours => $1)`, [hours, all])).rows.map(row);
    },
    async stats({ assigned } = {}) {
      const p = assigned ? [assigned] : []; const w = assigned ? 'WHERE assigned_to = $1 AND NOT spam' : 'WHERE NOT spam';
      const q = async sql => (await pool.query(sql, p)).rows;
      const toMap = (rows, k) => Object.fromEntries(rows.map(r => [r[k] || '—', Number(r.n)]));
      const [t] = await q(`SELECT count(*)::int AS total, count(*) FILTER (WHERE created_at > now() - interval '7 days')::int AS week FROM leads ${w}`);
      return { total: t.total, week: t.week, byStatus: toMap(await q(`SELECT status, count(*) n FROM leads ${w} GROUP BY 1`), 'status'), byType: toMap(await q(`SELECT type, count(*) n FROM leads ${w} GROUP BY 1`), 'type'), byCountry: toMap(await q(`SELECT country, count(*) n FROM leads ${w} GROUP BY 1 ORDER BY 2 DESC LIMIT 10`), 'country'), byAssignee: toMap(await q(`SELECT assigned_to, count(*) n FROM leads ${w} GROUP BY 1`), 'assigned_to') };
    },
    async listUsers() { return (await pool.query('SELECT * FROM users ORDER BY created_at')).rows.map(row); },
    async createUser(u) {
      const f = { id: id(), role: 'member', title: '', signature: '', mailbox: '', active: true, must_change: false, contact_email: '', ...u, email: u.email.toLowerCase() };
      const keys = ['id', 'email', 'name', 'role', 'title', 'signature', 'mailbox', 'hash', 'active', 'must_change', 'contact_email'];
      const { rows } = await pool.query(`INSERT INTO users (${keys.join(',')}) VALUES (${keys.map((_, i) => '$' + (i + 1)).join(',')}) ON CONFLICT (email) DO NOTHING RETURNING *`, keys.map(k => f[k]));
      return row(rows[0]);
    },
    async updateUser(uid, fields) {
      const keys = Object.keys(fields).filter(k => USER_FIELDS.includes(k)); if (!keys.length) return null;
      const { rows } = await pool.query(`UPDATE users SET ${keys.map((k, i) => `${k} = $${i + 2}`).join(', ')}, updated_at = now() WHERE id = $1 RETURNING *`, [uid, ...keys.map(k => fields[k])]);
      return row(rows[0]);
    },
    async getSettings() { return Object.fromEntries((await pool.query('SELECT key, value FROM settings')).rows.map(r => [r.key, r.value])); },
    async setSetting(key, value) { await pool.query('INSERT INTO settings (key, value, updated_at) VALUES ($1, $2, now()) ON CONFLICT (key) DO UPDATE SET value = EXCLUDED.value, updated_at = now()', [key, JSON.stringify(value)]); },
    async removeNotifications(link) { await pool.query('DELETE FROM notifications WHERE link = $1', [link]); },
    async addNotifications(list) { for (const n of list) await pool.query('INSERT INTO notifications (id, user_email, kind, title, body, link) VALUES ($1,$2,$3,$4,$5,$6)', [id(), n.user_email, n.kind, n.title, n.body || '', n.link || '']); },
    async listNotifications(email, limit = 50) { return (await pool.query('SELECT * FROM notifications WHERE user_email = $1 ORDER BY created_at DESC LIMIT $2', [email, limit])).rows.map(r => ({ ...r, created_at: iso(r.created_at), read_at: iso(r.read_at) })); },
    async unreadCount(email) { return (await pool.query('SELECT count(*)::int n FROM notifications WHERE user_email = $1 AND read_at IS NULL', [email])).rows[0].n; },
    async markRead(email, nid) { if (nid === 'all') await pool.query('UPDATE notifications SET read_at = now() WHERE user_email = $1 AND read_at IS NULL', [email]); else await pool.query('UPDATE notifications SET read_at = now() WHERE user_email = $1 AND id = $2 AND read_at IS NULL', [email, nid]); },
    async getNotification(email, nid) { const r = (await pool.query('SELECT * FROM notifications WHERE user_email = $1 AND id = $2', [email, nid])).rows[0]; return r ? { ...r, created_at: iso(r.created_at) } : null; },
    async addPushSub(email, sub, ua) { await pool.query('INSERT INTO push_subs (endpoint, user_email, keys, ua) VALUES ($1,$2,$3,$4) ON CONFLICT (endpoint) DO UPDATE SET user_email = EXCLUDED.user_email, keys = EXCLUDED.keys, ua = EXCLUDED.ua', [sub.endpoint, email, JSON.stringify(sub.keys), String(ua || '').slice(0, 300)]); },
    async listPushSubs(email) { return (await pool.query('SELECT * FROM push_subs WHERE user_email = $1', [email])).rows; },
    async removePushSub(endpoint) { await pool.query('DELETE FROM push_subs WHERE endpoint = $1', [endpoint]); },
    async addCall(c) {
      const k = ['id', 'started_at', 'ended_at', 'outcome', 'name', 'phone', 'email', 'page', 'agent_email', 'talk_s', 'ring_s', 'lead_id', 'note', 'caller_key', 'topic', 'is_return', 'vm_id', 'quality'];
      const r = { id: id(), name: '', phone: '', email: '', page: '', agent_email: '', talk_s: 0, ring_s: 0, lead_id: null, note: '', caller_key: '', topic: '', is_return: false, vm_id: null, ...c, quality: c.quality ? JSON.stringify(c.quality) : null };
      const { rows } = await pool.query(`INSERT INTO calls (${k.join(',')}) VALUES (${k.map((_, i) => '$' + (i + 1)).join(',')}) RETURNING *`, k.map(x => r[x]));
      return rows[0];
    },
    async listCalls({ outcome, limit = 300 } = {}) {
      const { rows } = await pool.query(`SELECT * FROM calls ${outcome ? 'WHERE outcome = $2' : ''} ORDER BY started_at DESC LIMIT $1`, outcome ? [limit, outcome] : [limit]);
      return rows.map(r => ({ ...r, started_at: iso(r.started_at), ended_at: iso(r.ended_at), created_at: iso(r.created_at) }));
    },
    async callsByCaller(key, limit = 20) { return (await pool.query('SELECT * FROM calls WHERE caller_key = $1 ORDER BY started_at DESC LIMIT $2', [key, limit])).rows.map(r => ({ ...r, started_at: iso(r.started_at) })); },
    async addVoicemail(v) {
      const k = ['id', 'call_id', 'lead_id', 'name', 'phone', 'email', 'topic', 'duration_s', 'mime', 'audio', 'transcript', 'transcript_src', 'summary'];
      const r = { id: id(), call_id: null, lead_id: null, name: '', phone: '', email: '', topic: '', duration_s: 0, mime: 'audio/wav', audio: null, transcript: '', transcript_src: '', summary: '', ...v };
      const { rows } = await pool.query(`INSERT INTO voicemails (${k.join(',')}) VALUES (${k.map((_, i) => '$' + (i + 1)).join(',')}) RETURNING ${VM_COLS}`, k.map(x => r[x]));
      return vmOut(rows[0]);
    },
    async getVoicemail(vid, withAudio) { const r = (await pool.query(`SELECT ${VM_COLS}${withAudio ? ', audio' : ''} FROM voicemails WHERE id = $1`, [vid])).rows[0]; return r ? vmOut(r) : null; },
    async listVoicemails(limit = 300) { return (await pool.query(`SELECT ${VM_COLS} FROM voicemails ORDER BY created_at DESC LIMIT $1`, [limit])).rows.map(vmOut); },
    async updateVoicemail(vid, f) {
      const k = Object.keys(f).filter(x => ['lead_id', 'name', 'phone', 'email', 'transcript', 'transcript_src', 'summary', 'heard_at', 'heard_by'].includes(x)); if (!k.length) return null;
      const r = (await pool.query(`UPDATE voicemails SET ${k.map((x, i) => x + ' = $' + (i + 2)).join(', ')} WHERE id = $1 RETURNING ${VM_COLS}`, [vid, ...k.map(x => f[x])])).rows[0]; return r ? vmOut(r) : null;
    },
    async voicemailsUnheard() { return (await pool.query('SELECT count(*)::int n FROM voicemails WHERE heard_at IS NULL')).rows[0].n; },
    async createQuote(q) {
      const kind = q.kind === 'invoice' ? 'invoice' : 'proposal';
      const n = (await pool.query(`SELECT nextval('${kind === 'invoice' ? 'invoice_seq' : 'quote_seq'}') n`)).rows[0].n;
      const r = { id: id(), token: crypto.randomBytes(18).toString('base64url'), ...q, kind, number: (kind === 'invoice' ? 'INV-' : 'Q-') + n };
      const k = Object.keys(r).filter(x => Q_COLS.includes(x) || ['id', 'token', 'kind', 'number'].includes(x));
      const { rows } = await pool.query(`INSERT INTO quotes (${k.join(',')}) VALUES (${k.map((_, i) => '$' + (i + 1)).join(',')}) RETURNING *`, k.map(x => Q_JSON(x, r[x])));
      return qOut(rows[0]);
    },
    async getQuote(qid) { const r = (await pool.query('SELECT * FROM quotes WHERE id = $1', [qid])).rows[0]; return r ? qOut(r) : null; },
    async getQuoteByToken(t) { const r = (await pool.query('SELECT * FROM quotes WHERE token = $1', [t])).rows[0]; return r ? qOut(r) : null; },
    async listQuotes({ lead_id, status } = {}) {
      const w = [], p = []; if (lead_id) { p.push(lead_id); w.push('lead_id = $' + p.length); } if (status) { p.push([].concat(status)); w.push('status = ANY($' + p.length + ')'); }
      return (await pool.query(`SELECT * FROM quotes ${w.length ? 'WHERE ' + w.join(' AND ') : ''} ORDER BY created_at DESC LIMIT 500`, p)).rows.map(qOut);
    },
    async addVisit(v) {
      await pool.query('INSERT INTO visits (vid, hb, path, ref, utm_source, utm_medium, utm_campaign, device, browser, region, src) VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11)',
        [v.vid, !!v.hb, v.path || '', v.ref || '', v.utm_source || '', v.utm_medium || '', v.utm_campaign || '', v.device || '', v.browser || '', v.region || '', v.src || '']);
    },
    // Everything the Visitors page needs, summarised by the database (fast at any traffic level).
    async visitStats() {
      const q = (sql, p = []) => pool.query(sql, p).then(r => r.rows);
      const win = "at > now() - interval '30 days' AND NOT hb";
      const [[live], [tot], daily, pages, srcs, camps, devs, regs, recent] = await Promise.all([
        q("SELECT count(DISTINCT vid)::int n FROM visits WHERE at > now() - interval '5 minutes'"),
        q(`SELECT count(*) FILTER (WHERE at >= date_trunc('day', now()))::int v_today, count(DISTINCT vid) FILTER (WHERE at >= date_trunc('day', now()))::int u_today,
                  count(*) FILTER (WHERE at > now() - interval '7 days')::int v_7, count(DISTINCT (vid, date_trunc('day', at))) FILTER (WHERE at > now() - interval '7 days')::int u_7,
                  count(*)::int v_30, count(DISTINCT (vid, date_trunc('day', at)))::int u_30 FROM visits WHERE ${win}`),
        q(`SELECT to_char(date_trunc('day', at), 'YYYY-MM-DD') d, count(*)::int v, count(DISTINCT vid)::int u FROM visits WHERE ${win} GROUP BY 1 ORDER BY 1`),
        q(`SELECT path, count(*)::int v, count(DISTINCT vid)::int u FROM visits WHERE ${win} GROUP BY path ORDER BY v DESC LIMIT 12`),
        q(`SELECT src, count(DISTINCT vid)::int u FROM visits WHERE ${win} AND src <> '' GROUP BY src ORDER BY u DESC LIMIT 10`),
        q(`SELECT utm_campaign c, max(utm_source) s, count(DISTINCT vid)::int u FROM visits WHERE ${win} AND utm_campaign <> '' GROUP BY utm_campaign ORDER BY u DESC LIMIT 8`),
        q(`SELECT device k, count(DISTINCT vid)::int u FROM visits WHERE ${win} GROUP BY device ORDER BY u DESC`),
        q(`SELECT region k, count(DISTINCT vid)::int u FROM visits WHERE ${win} AND region <> '' GROUP BY region ORDER BY u DESC LIMIT 8`),
        q("SELECT at, path, src, device, region FROM visits WHERE NOT hb ORDER BY at DESC LIMIT 25")
      ]);
      return { live: live.n, tot, daily, pages, srcs, camps, devs, regs, recent: recent.map(r => ({ ...r, at: iso(r.at) })) };
    },
    async pruneVisits() { await pool.query("DELETE FROM visits WHERE at < now() - interval '400 days'"); },
    async updateQuote(qid, f) {
      const k = Object.keys(f).filter(x => Q_COLS.includes(x)); if (!k.length) return this.getQuote(qid);
      const r = (await pool.query(`UPDATE quotes SET ${k.map((x, i) => x + ' = $' + (i + 2)).join(', ')}, updated_at = now() WHERE id = $1 RETURNING *`, [qid, ...k.map(x => Q_JSON(x, f[x]))])).rows[0];
      return r ? qOut(r) : null;
    }
  };
}

function createStore() {
  if (process.env.DATABASE_URL) return pgStore(process.env.DATABASE_URL);
  return fileStore(process.env.DATA_FILE || path.join(__dirname, '..', 'data', 'leads.json'));
}

module.exports = { createStore, STATUSES, ROLES };

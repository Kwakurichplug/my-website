'use strict';
// Lead storage. Uses PostgreSQL when DATABASE_URL is set (Railway), otherwise a
// local JSON file (handy for development). Same API either way.
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');

const STATUSES = ['NEW', 'CONTACTED', 'CALL_BOOKED', 'PROPOSAL_SENT', 'WON', 'LOST'];
const id = () => crypto.randomBytes(12).toString('hex');

function fileStore(file) {
  fs.mkdirSync(path.dirname(file), { recursive: true });
  const load = () => { try { return JSON.parse(fs.readFileSync(file, 'utf8')); } catch { return { leads: [], notes: [] }; } };
  const save = db => { const tmp = file + '.tmp'; fs.writeFileSync(tmp, JSON.stringify(db, null, 1)); fs.renameSync(tmp, file); };
  return {
    kind: 'file',
    async init() { if (!fs.existsSync(file)) save({ leads: [], notes: [] }); },
    async createLead(lead) { const db = load(); const row = { id: id(), status: 'NEW', created_at: new Date().toISOString(), updated_at: new Date().toISOString(), ...lead }; db.leads.push(row); save(db); return row; },
    async listLeads({ status, q } = {}) {
      let rows = load().leads.slice().reverse();
      if (status) rows = rows.filter(r => r.status === status);
      if (q) { const s = q.toLowerCase(); rows = rows.filter(r => [r.name, r.email, r.company, r.country].some(x => (x || '').toLowerCase().includes(s))); }
      return rows;
    },
    async getLead(lid) { const db = load(); const lead = db.leads.find(l => l.id === lid); if (!lead) return null; return { lead, notes: db.notes.filter(n => n.lead_id === lid).sort((a, b) => a.created_at < b.created_at ? 1 : -1) }; },
    async updateStatus(lid, status, author) { const db = load(); const l = db.leads.find(x => x.id === lid); if (!l) return; const old = l.status; l.status = status; l.updated_at = new Date().toISOString(); db.notes.push({ id: id(), lead_id: lid, kind: 'status_change', body: `${old} → ${status}`, author, created_at: new Date().toISOString() }); save(db); },
    async addNote(lid, body, author, kind = 'note') { const db = load(); db.notes.push({ id: id(), lead_id: lid, kind, body, author, created_at: new Date().toISOString() }); const l = db.leads.find(x => x.id === lid); if (l) l.updated_at = new Date().toISOString(); save(db); },
    async stats() { const rows = load().leads; const by = k => rows.reduce((m, r) => (m[r[k] || '—'] = (m[r[k] || '—'] || 0) + 1, m), {}); const week = Date.now() - 7 * 864e5; return { total: rows.length, week: rows.filter(r => Date.parse(r.created_at) > week).length, byStatus: by('status'), byType: by('type'), byCountry: by('country') }; }
  };
}

function pgStore(url) {
  const { Pool } = require('pg');
  const pool = new Pool({ connectionString: url, ssl: /sslmode=require|railway\.app|rlwy\.net/.test(url) && !/railway\.internal/.test(url) ? { rejectUnauthorized: false } : undefined });
  const cols = ['type', 'name', 'email', 'phone', 'company', 'country', 'needs', 'description', 'existing_url', 'files_link', 'budget', 'currency', 'timeline', 'heard_from', 'agency_name', 'consent', 'utm_source', 'utm_medium', 'utm_campaign', 'referrer', 'landing_page', 'ip_hash', 'user_agent'];
  const row = r => r && ({ ...r, created_at: r.created_at instanceof Date ? r.created_at.toISOString() : r.created_at, updated_at: r.updated_at instanceof Date ? r.updated_at.toISOString() : r.updated_at });
  return {
    kind: 'postgres',
    async init() {
      await pool.query(`CREATE TABLE IF NOT EXISTS leads (
        id text PRIMARY KEY, status text NOT NULL DEFAULT 'NEW', type text NOT NULL, name text NOT NULL, email text NOT NULL,
        phone text, company text, country text, needs text[], description text, existing_url text, files_link text,
        budget text, currency text, timeline text, heard_from text, agency_name text, consent boolean NOT NULL DEFAULT false,
        utm_source text, utm_medium text, utm_campaign text, referrer text, landing_page text, ip_hash text, user_agent text,
        created_at timestamptz NOT NULL DEFAULT now(), updated_at timestamptz NOT NULL DEFAULT now());
        CREATE TABLE IF NOT EXISTS lead_notes (id text PRIMARY KEY, lead_id text NOT NULL REFERENCES leads(id) ON DELETE CASCADE,
        kind text NOT NULL DEFAULT 'note', body text NOT NULL, author text, created_at timestamptz NOT NULL DEFAULT now());
        CREATE INDEX IF NOT EXISTS leads_created_idx ON leads (created_at DESC);`);
    },
    async createLead(lead) {
      const lid = id(); const vals = cols.map(c => lead[c] === undefined ? null : lead[c]);
      const { rows } = await pool.query(`INSERT INTO leads (id, ${cols.join(',')}) VALUES ($1, ${cols.map((_, i) => '$' + (i + 2)).join(',')}) RETURNING *`, [lid, ...vals]);
      return row(rows[0]);
    },
    async listLeads({ status, q } = {}) {
      const where = []; const p = [];
      if (status) { p.push(status); where.push(`status = $${p.length}`); }
      if (q) { p.push('%' + q + '%'); where.push(`(name ILIKE $${p.length} OR email ILIKE $${p.length} OR company ILIKE $${p.length} OR country ILIKE $${p.length})`); }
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
    async stats() {
      const q = async sql => (await pool.query(sql)).rows;
      const toMap = (rows, k) => Object.fromEntries(rows.map(r => [r[k] || '—', Number(r.n)]));
      const [t] = await q('SELECT count(*)::int AS total, count(*) FILTER (WHERE created_at > now() - interval \'7 days\')::int AS week FROM leads');
      return { total: t.total, week: t.week, byStatus: toMap(await q('SELECT status, count(*) n FROM leads GROUP BY 1'), 'status'), byType: toMap(await q('SELECT type, count(*) n FROM leads GROUP BY 1'), 'type'), byCountry: toMap(await q('SELECT country, count(*) n FROM leads GROUP BY 1 ORDER BY 2 DESC LIMIT 10'), 'country') };
    }
  };
}

function createStore() {
  if (process.env.DATABASE_URL) return pgStore(process.env.DATABASE_URL);
  return fileStore(process.env.DATA_FILE || path.join(__dirname, '..', 'data', 'leads.json'));
}

module.exports = { createStore, STATUSES };

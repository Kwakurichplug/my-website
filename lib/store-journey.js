'use strict';
// Storage for store bookings and their emails (lib/journey.js).
//   journeys       one row per booking: where it stands (state) and its facts (data)
//   journey_mails  one row per booking and email. The pair is unique, so an email can never be made twice
//   journey_docs   the papers exactly as they were made: they are never changed afterwards
//   journey_log    what happened, when, and who did it. Rows are only ever added
//   papers         the company's own paper forms and agreement words, put there by the owner (never in the public code)
const crypto = require('crypto');
const SQL = `
        CREATE TABLE IF NOT EXISTS journeys (id text PRIMARY KEY, lead_id text NOT NULL UNIQUE, token text NOT NULL UNIQUE, state text NOT NULL, hold text NOT NULL DEFAULT '', data jsonb NOT NULL DEFAULT '{}',
          state_at timestamptz NOT NULL DEFAULT now(), created_at timestamptz NOT NULL DEFAULT now(), updated_at timestamptz NOT NULL DEFAULT now());
        CREATE TABLE IF NOT EXISTS journey_mails (id text PRIMARY KEY, journey_id text NOT NULL REFERENCES journeys(id), step text NOT NULL, status text NOT NULL DEFAULT 'queued', why text NOT NULL DEFAULT '', tries integer NOT NULL DEFAULT 0,
          next_at timestamptz NOT NULL DEFAULT now(), claimed_at timestamptz, sent_at timestamptz, to_addr text NOT NULL DEFAULT '', subject text NOT NULL DEFAULT '', html text NOT NULL DEFAULT '', by_email text NOT NULL DEFAULT '', created_at timestamptz NOT NULL DEFAULT now(), UNIQUE (journey_id, step));
        CREATE INDEX IF NOT EXISTS journey_mails_due_idx ON journey_mails (status, next_at);
        CREATE TABLE IF NOT EXISTS journey_docs (id text PRIMARY KEY, journey_id text NOT NULL REFERENCES journeys(id), kind text NOT NULL, name text NOT NULL, mime text NOT NULL DEFAULT 'application/pdf', body bytea NOT NULL, sha256 text NOT NULL, created_at timestamptz NOT NULL DEFAULT now(), UNIQUE (journey_id, kind));
        CREATE TABLE IF NOT EXISTS journey_log (id text PRIMARY KEY, journey_id text NOT NULL REFERENCES journeys(id), at timestamptz NOT NULL DEFAULT now(), what text NOT NULL, who text NOT NULL DEFAULT '', detail text NOT NULL DEFAULT '', ip_hash text NOT NULL DEFAULT '', ua text NOT NULL DEFAULT '');
        CREATE INDEX IF NOT EXISTS journey_log_idx ON journey_log (journey_id, at);
        CREATE TABLE IF NOT EXISTS papers (key text PRIMARY KEY, body bytea NOT NULL, sha256 text NOT NULL, by_email text NOT NULL DEFAULT '', at timestamptz NOT NULL DEFAULT now());`;
const sha = b => crypto.createHash('sha256').update(b).digest('hex');
const newToken = () => crypto.randomBytes(24).toString('base64url');
const DOC = 'id, journey_id, kind, name, mime, sha256, created_at', MAIL = 'id, journey_id, step, status, why, tries, next_at, claimed_at, sent_at, to_addr, subject, by_email, created_at';

const pg = ({ pool, id, iso }) => {
  const q = async (s, p) => (await pool.query(s, p)).rows, dates = r => r && Object.fromEntries(Object.entries(r).map(([k, v]) => [k, v instanceof Date ? iso(v) : v]));
  const one = async (s, p) => dates((await q(s, p))[0]) || null, all = async (s, p) => (await q(s, p)).map(dates);
  return {
    async createJourney({ lead_id, state, data }) { return one('INSERT INTO journeys (id, lead_id, token, state, data) VALUES ($1,$2,$3,$4,$5) ON CONFLICT (lead_id) DO NOTHING RETURNING *', [id(), lead_id, newToken(), state, JSON.stringify(data)]); },
    async getJourney(jid) { return one('SELECT * FROM journeys WHERE id = $1', [jid]); },
    async journeyByLead(lid) { return one('SELECT * FROM journeys WHERE lead_id = $1', [lid]); },
    async journeyByToken(t) { return one('SELECT * FROM journeys WHERE token = $1', [t]); },
    async listJourneys() { return all('SELECT * FROM journeys ORDER BY updated_at DESC LIMIT 1000'); },
    // Moves a booking on, only if it is still where the page thought it was: two people tapping at once count as one tap.
    async moveJourney(jid, from, to, patch = {}) { return one('UPDATE journeys SET state = $3, data = data || $4::jsonb, state_at = CASE WHEN state = $3 THEN state_at ELSE now() END, updated_at = now() WHERE id = $1 AND state = $2 RETURNING *', [jid, from, to, JSON.stringify(patch)]); },
    async patchJourney(jid, patch) { return one('UPDATE journeys SET data = data || $2::jsonb, updated_at = now() WHERE id = $1 RETURNING *', [jid, JSON.stringify(patch)]); },
    // Adds a fact only when it isn't there yet. Returns null when someone was first.
    async markJourney(jid, key, value) { return one("UPDATE journeys SET data = data || jsonb_build_object($2::text, $3::jsonb), updated_at = now() WHERE id = $1 AND NOT (data ? $2::text) RETURNING *", [jid, key, JSON.stringify(value)]); },
    async holdJourney(jid, hold) { return one('UPDATE journeys SET hold = $2, updated_at = now() WHERE id = $1 RETURNING *', [jid, hold]); },
    async queueJourneyMail(jid, step, by = '', at = null) { return one(`INSERT INTO journey_mails (id, journey_id, step, by_email, next_at) VALUES ($1,$2,$3,$4,COALESCE($5::timestamptz, now())) ON CONFLICT (journey_id, step) DO NOTHING RETURNING ${MAIL}`, [id(), jid, step, by, at]); },
    async listJourneyMails(jid) { return all(`SELECT ${MAIL} FROM journey_mails WHERE journey_id = $1 ORDER BY created_at, id`, [jid]); },
    async journeyMail(mid) { return one('SELECT * FROM journey_mails WHERE id = $1', [mid]); },
    async dueJourneyMails(limit = 20, at = new Date().toISOString()) { return all(`SELECT ${MAIL} FROM journey_mails WHERE status = 'queued' AND next_at <= $2 ORDER BY next_at, created_at LIMIT $1`, [limit, at]); },
    // One server takes an email; any other one that tries gets nothing.
    async claimJourneyMail(mid) { return one(`UPDATE journey_mails SET status = 'sending', claimed_at = now(), tries = tries + 1 WHERE id = $1 AND status = 'queued' RETURNING ${MAIL}`, [mid]); },
    async setJourneyMail(mid, f) { const k = Object.keys(f); return one(`UPDATE journey_mails SET ${k.map((x, i) => `${x} = $${i + 2}`).join(', ')} WHERE id = $1 RETURNING ${MAIL}`, [mid, ...k.map(x => f[x])]); },
    async stuckJourneyMails(before) { return all(`SELECT ${MAIL} FROM journey_mails WHERE status = 'sending' AND claimed_at < $1`, [before]); },
    async journeyMailsSince(at) { return (await q("SELECT count(*)::int n FROM journey_mails WHERE status IN ('sent','sending') AND COALESCE(sent_at, claimed_at) > $1", [at]))[0].n; },
    async addJourneyDoc(jid, kind, name, body, mime = 'application/pdf') { return one(`INSERT INTO journey_docs (id, journey_id, kind, name, mime, body, sha256) VALUES ($1,$2,$3,$4,$5,$6,$7) ON CONFLICT (journey_id, kind) DO NOTHING RETURNING ${DOC}`, [id(), jid, kind, name, mime, body, sha(body)]); },
    async listJourneyDocs(jid) { return all(`SELECT ${DOC} FROM journey_docs WHERE journey_id = $1 ORDER BY created_at, id`, [jid]); },
    async journeyDoc(jid, kind) { return one('SELECT * FROM journey_docs WHERE journey_id = $1 AND kind = $2', [jid, kind]); },
    async addJourneyLog(jid, what, { who = '', detail = '', ip_hash = '', ua = '' } = {}) { await q('INSERT INTO journey_log (id, journey_id, what, who, detail, ip_hash, ua) VALUES ($1,$2,$3,$4,$5,$6,$7)', [id(), jid, what, who, String(detail).slice(0, 2000), ip_hash, String(ua).slice(0, 200)]); },
    async listJourneyLog(jid) { return all('SELECT * FROM journey_log WHERE journey_id = $1 ORDER BY at, id', [jid]); },
    async setPapers(key, body, by) { await q('INSERT INTO papers (key, body, sha256, by_email, at) VALUES ($1,$2,$3,$4,now()) ON CONFLICT (key) DO UPDATE SET body = EXCLUDED.body, sha256 = EXCLUDED.sha256, by_email = EXCLUDED.by_email, at = now()', [key, body, sha(body), by]); return sha(body); },
    async getPapers(key) { return one('SELECT * FROM papers WHERE key = $1', [key]); }
  };
};

const file = ({ load, save, id }) => {
  const now = () => new Date().toISOString(), copy = x => x ? JSON.parse(JSON.stringify(x)) : null;
  const db = () => { const d = load(); for (const k of ['journeys', 'journey_mails', 'journey_docs', 'journey_log']) d[k] = d[k] || []; d.papers = d.papers || {}; return d; };
  const change = (list, find, fn) => { const d = db(), r = d[list].find(find); if (!r) return null; fn(r, d); save(d); return copy(r); };
  const slim = r => { if (!r) return null; const { body, html, ...rest } = copy(r); return rest; }, full = r => r && ({ ...copy(r), body: Buffer.from(r.body, 'base64') });
  return {
    async createJourney({ lead_id, state, data }) { const d = db(); if (d.journeys.some(j => j.lead_id === lead_id)) return null; const r = { id: id(), lead_id, token: newToken(), state, hold: '', data, state_at: now(), created_at: now(), updated_at: now() }; d.journeys.push(r); save(d); return copy(r); },
    async getJourney(jid) { return copy(db().journeys.find(j => j.id === jid)); },
    async journeyByLead(lid) { return copy(db().journeys.find(j => j.lead_id === lid)); },
    async journeyByToken(t) { return copy(db().journeys.find(j => j.token === t)); },
    async listJourneys() { return copy(db().journeys).sort((a, b) => a.updated_at < b.updated_at ? 1 : -1); },
    async moveJourney(jid, from, to, patch = {}) { return change('journeys', j => j.id === jid && j.state === from, j => { if (to !== from) j.state_at = now(); j.state = to; Object.assign(j.data, copy(patch)); j.updated_at = now(); }); },
    async patchJourney(jid, patch) { return change('journeys', j => j.id === jid, j => { Object.assign(j.data, copy(patch)); j.updated_at = now(); }); },
    async markJourney(jid, key, value) { return change('journeys', j => j.id === jid && !(key in j.data), j => { j.data[key] = value; j.updated_at = now(); }); },
    async holdJourney(jid, hold) { return change('journeys', j => j.id === jid, j => { j.hold = hold; j.updated_at = now(); }); },
    async queueJourneyMail(jid, step, by = '', at = null) { const d = db(); if (d.journey_mails.some(m => m.journey_id === jid && m.step === step)) return null; const r = { id: id(), journey_id: jid, step, status: 'queued', why: '', tries: 0, next_at: at || now(), claimed_at: null, sent_at: null, to_addr: '', subject: '', html: '', by_email: by, created_at: now() }; d.journey_mails.push(r); save(d); return slim(r); },
    async listJourneyMails(jid) { return db().journey_mails.filter(m => m.journey_id === jid).map(slim); },
    async journeyMail(mid) { return copy(db().journey_mails.find(m => m.id === mid)); },
    async dueJourneyMails(limit = 20, at = now()) { return db().journey_mails.filter(m => m.status === 'queued' && m.next_at <= at).sort((a, b) => a.next_at < b.next_at ? -1 : 1).slice(0, limit).map(slim); },
    async claimJourneyMail(mid) { return slim(change('journey_mails', m => m.id === mid && m.status === 'queued', m => { m.status = 'sending'; m.claimed_at = now(); m.tries++; })); },
    async setJourneyMail(mid, f) { return slim(change('journey_mails', m => m.id === mid, m => Object.assign(m, f))); },
    async stuckJourneyMails(before) { return db().journey_mails.filter(m => m.status === 'sending' && m.claimed_at < before).map(slim); },
    async journeyMailsSince(at) { return db().journey_mails.filter(m => ['sent', 'sending'].includes(m.status) && (m.sent_at || m.claimed_at) > at).length; },
    async addJourneyDoc(jid, kind, name, body, mime = 'application/pdf') { const d = db(); if (d.journey_docs.some(x => x.journey_id === jid && x.kind === kind)) return null; const r = { id: id(), journey_id: jid, kind, name, mime, body: body.toString('base64'), sha256: sha(body), created_at: now() }; d.journey_docs.push(r); save(d); return slim(r); },
    async listJourneyDocs(jid) { return db().journey_docs.filter(x => x.journey_id === jid).map(slim); },
    async journeyDoc(jid, kind) { return full(db().journey_docs.find(x => x.journey_id === jid && x.kind === kind)) || null; },
    async addJourneyLog(jid, what, { who = '', detail = '', ip_hash = '', ua = '' } = {}) { const d = db(); d.journey_log.push({ id: id(), journey_id: jid, at: now(), what, who, detail: String(detail).slice(0, 2000), ip_hash, ua: String(ua).slice(0, 200) }); save(d); },
    async listJourneyLog(jid) { return copy(db().journey_log.filter(x => x.journey_id === jid)); },
    async setPapers(key, body, by) { const d = db(); d.papers[key] = { key, body: body.toString('base64'), sha256: sha(body), by_email: by, at: now() }; save(d); return sha(body); },
    async getPapers(key) { return full(db().papers[key]) || null; }
  };
};
module.exports = { SQL, pg, file, sha };

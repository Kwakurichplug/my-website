'use strict';
// Storage for directors' signatures and the record of every change to them.
// The same functions exist for PostgreSQL (Railway) and for the local JSON file used in development.
const SQL = `
        CREATE TABLE IF NOT EXISTS signatures (user_id text PRIMARY KEY REFERENCES users(id) ON DELETE CASCADE, sealed text NOT NULL, saved_at timestamptz NOT NULL DEFAULT now());
        CREATE TABLE IF NOT EXISTS signature_log (id text PRIMARY KEY, user_id text NOT NULL, user_email text NOT NULL, what text NOT NULL, ip_hash text NOT NULL DEFAULT '', ua text NOT NULL DEFAULT '', at timestamptz NOT NULL DEFAULT now());
        CREATE INDEX IF NOT EXISTS signature_log_idx ON signature_log (user_id, at DESC);`;

const pg = ({ pool, id, iso }) => ({
  async getSignature(uid) { const r = (await pool.query('SELECT sealed, saved_at FROM signatures WHERE user_id = $1', [uid])).rows[0]; return r ? { sealed: r.sealed, saved_at: iso(r.saved_at) } : null; },
  // The change and its record are one statement: both happen or neither does.
  async setSignature(uid, sealed, l) { await pool.query('WITH s AS (INSERT INTO signatures (user_id, sealed) VALUES ($1,$2) ON CONFLICT (user_id) DO UPDATE SET sealed = EXCLUDED.sealed, saved_at = now() RETURNING user_id) INSERT INTO signature_log (id, user_id, user_email, what, ip_hash, ua) SELECT $3, user_id, $4, $5, $6, $7 FROM s', [uid, sealed, id(), l.user_email, l.what, l.ip_hash, l.ua]); },
  async dropSignature(uid, l) { return (await pool.query('WITH d AS (DELETE FROM signatures WHERE user_id = $1 RETURNING user_id) INSERT INTO signature_log (id, user_id, user_email, what, ip_hash, ua) SELECT $2, user_id, $3, $4, $5, $6 FROM d', [uid, id(), l.user_email, l.what, l.ip_hash, l.ua])).rowCount > 0; },
  async listSignatures() { return (await pool.query('SELECT user_id, sealed FROM signatures')).rows; },
  async addSignatureLog(l) { await pool.query('INSERT INTO signature_log (id, user_id, user_email, what, ip_hash, ua) VALUES ($1,$2,$3,$4,$5,$6)', [id(), l.user_id, l.user_email, l.what, l.ip_hash, l.ua]); },
  async listSignatureLog(uid, limit = 20) { return (await pool.query('SELECT what, at FROM signature_log WHERE user_id = $1 ORDER BY at DESC LIMIT $2', [uid, limit])).rows.map(r => ({ what: r.what, at: iso(r.at) })); }
});

const file = ({ load, save, id }) => {
  const db = () => { const d = load(); d.signatures = d.signatures || {}; d.signature_log = d.signature_log || []; return d; };
  return {
    async getSignature(uid) { return db().signatures[uid] || null; },
    async setSignature(uid, sealed, l) { const d = db(); d.signatures[uid] = { sealed, saved_at: new Date().toISOString() }; d.signature_log.push({ id: id(), at: new Date().toISOString(), ...l }); save(d); },
    async dropSignature(uid, l) { const d = db(); if (!d.signatures[uid]) return false; delete d.signatures[uid]; d.signature_log.push({ id: id(), at: new Date().toISOString(), ...l }); save(d); return true; },
    async listSignatures() { return Object.entries(db().signatures).map(([user_id, s]) => ({ user_id, sealed: s.sealed })); },
    async addSignatureLog(l) { const d = db(); d.signature_log.push({ id: id(), at: new Date().toISOString(), ...l }); save(d); },
    async listSignatureLog(uid, limit = 20) { return db().signature_log.filter(x => x.user_id === uid).reverse().slice(0, limit).map(x => ({ what: x.what, at: x.at })); }
  };
};
module.exports = { SQL, pg, file };

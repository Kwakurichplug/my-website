'use strict';
// Where alerts from our other apps are kept, and emails waiting for another try. One row per thing that needs a person; no customer details are ever stored.
// state: open (nobody on it yet) → taken (someone said "I've got this") → done.
const SQL = `
        CREATE TABLE IF NOT EXISTS app_alerts (id text PRIMARY KEY, app text NOT NULL, kind text NOT NULL, ref text NOT NULL, state text NOT NULL DEFAULT 'open',
          opened_at timestamptz NOT NULL DEFAULT now(), told_at timestamptz, mailed_at timestamptz, pinged_at timestamptz, pings integer NOT NULL DEFAULT 0,
          taken_at timestamptz, taken_by text NOT NULL DEFAULT '', done_at timestamptz, done_by text NOT NULL DEFAULT '', UNIQUE (app, kind, ref));
        CREATE INDEX IF NOT EXISTS app_alerts_live_idx ON app_alerts (opened_at) WHERE state <> 'done';
        CREATE INDEX IF NOT EXISTS app_alerts_done_idx ON app_alerts (done_at DESC) WHERE state = 'done';
        CREATE TABLE IF NOT EXISTS mail_retry (id text PRIMARY KEY, lead_id text NOT NULL REFERENCES leads(id) ON DELETE CASCADE, kind text NOT NULL, tries integer NOT NULL DEFAULT 0,
          next_at timestamptz NOT NULL, created_at timestamptz NOT NULL DEFAULT now());
        CREATE INDEX IF NOT EXISTS mail_retry_due_idx ON mail_retry (next_at);`;
const FRESH = { state: 'open', told_at: null, mailed_at: null, pinged_at: null, pings: 0, taken_at: null, taken_by: '', done_at: null, done_by: '' };
const STAMPS = ['told_at', 'mailed_at', 'pinged_at'];
const KEEP_DAYS = 90;

function pg({ pool, id, iso }) {
  const out = r => r && ({ ...r, ...Object.fromEntries(['opened_at', 'told_at', 'mailed_at', 'pinged_at', 'taken_at', 'done_at'].map(k => [k, iso(r[k])])) });
  const one = async (sql, p) => out((await pool.query(sql, p)).rows[0]) || null;
  return {
    // Opens it, or opens it again if it was done. Already open or taken: nothing changes and null comes back.
    openAppAlert: ({ app, kind, ref }) => one(`INSERT INTO app_alerts (id, app, kind, ref) VALUES ($1,$2,$3,$4) ON CONFLICT (app, kind, ref) DO UPDATE SET state = 'open', opened_at = now(), told_at = NULL,
      mailed_at = NULL, pinged_at = NULL, pings = 0, taken_at = NULL, taken_by = '', done_at = NULL, done_by = '' WHERE app_alerts.state = 'done' RETURNING *`, [id(), app, kind, ref]),
    closeAppAlert: ({ app, kind, ref }) => one(`UPDATE app_alerts SET state = 'done', done_at = now(), done_by = '' WHERE app = $1 AND kind = $2 AND ref = $3 AND state <> 'done' RETURNING *`, [app, kind, ref]),
    async liveAppAlerts() { return (await pool.query(`SELECT * FROM app_alerts WHERE state <> 'done' ORDER BY opened_at LIMIT 5000`)).rows.map(out); },
    async recentAppAlerts(n = 20) { return (await pool.query(`SELECT * FROM app_alerts WHERE state = 'done' ORDER BY done_at DESC LIMIT $1`, [n])).rows.map(out); },
    // Marks rows as told / mailed / reminded and gives back only the ones this call marked, so nothing is ever announced twice.
    async stampAppAlerts(ids, what) {
      if (!STAMPS.includes(what) || !ids.length) return [];
      return (await pool.query(`UPDATE app_alerts SET ${what} = now()${what === 'pinged_at' ? ', pings = pings + 1' : ''} WHERE id = ANY($1) AND state <> 'done'${what === 'pinged_at' ? '' : ` AND ${what} IS NULL`} RETURNING *`, [ids])).rows.map(out);
    },
    async unstampAppAlerts(ids, what) { if (STAMPS.includes(what) && ids.length) await pool.query(`UPDATE app_alerts SET ${what} = NULL WHERE id = ANY($1)`, [ids]); },
    takeAppAlert: (aid, email) => one(`UPDATE app_alerts SET state = 'taken', taken_at = now(), taken_by = $2 WHERE id = $1 AND state = 'open' RETURNING *`, [aid, email]),
    freeAppAlert: aid => one(`UPDATE app_alerts SET state = 'open', taken_at = NULL, taken_by = '', pinged_at = now(), pings = 0 WHERE id = $1 AND state = 'taken' RETURNING *`, [aid]),
    finishAppAlert: (aid, email) => one(`UPDATE app_alerts SET state = 'done', done_at = now(), done_by = $2 WHERE id = $1 AND state <> 'done' RETURNING *`, [aid, email]),
    // Emails about a request that didn't go out the first time (lib/lead-care.js).
    async addMailRetry(r) { await pool.query('INSERT INTO mail_retry (id, lead_id, kind, next_at) VALUES ($1,$2,$3,$4)', [id(), r.lead_id, r.kind, r.next_at]); },
    async dueMailRetries(at, n) { return (await pool.query('SELECT * FROM mail_retry WHERE next_at <= $1 ORDER BY next_at LIMIT $2', [at, n])).rows; },
    async bumpMailRetry(rid, next) { await pool.query('UPDATE mail_retry SET tries = tries + 1, next_at = $2 WHERE id = $1', [rid, next]); },
    async dropMailRetry(rid) { await pool.query('DELETE FROM mail_retry WHERE id = $1', [rid]); },
    async pruneAppAlerts() { await pool.query(`DELETE FROM app_alerts WHERE state = 'done' AND done_at < now() - make_interval(days => $1)`, [KEEP_DAYS]); }
  };
}

function file({ load, save, id }) {
  const now = () => new Date().toISOString();
  const all = db => (db.app_alerts = db.app_alerts || []);
  const change = (pick, set) => { const db = load(), r = all(db).find(pick); if (!r) return null; Object.assign(r, set(r)); save(db); return { ...r }; };
  return {
    async openAppAlert({ app, kind, ref }) {
      const db = load(), l = all(db), r = l.find(x => x.app === app && x.kind === kind && x.ref === ref);
      if (r && r.state !== 'done') return null;
      const row = Object.assign(r || { id: id(), app, kind, ref }, FRESH, { opened_at: now() }); if (!r) l.push(row);
      save(db); return { ...row };
    },
    closeAppAlert: async ({ app, kind, ref }) => change(x => x.app === app && x.kind === kind && x.ref === ref && x.state !== 'done', () => ({ state: 'done', done_at: now(), done_by: '' })),
    async liveAppAlerts() { return all(load()).filter(x => x.state !== 'done').sort((a, b) => a.opened_at < b.opened_at ? -1 : 1); },
    async recentAppAlerts(n = 20) { return all(load()).filter(x => x.state === 'done').sort((a, b) => a.done_at < b.done_at ? 1 : -1).slice(0, n); },
    async stampAppAlerts(ids, what) {
      if (!STAMPS.includes(what) || !ids.length) return [];
      const db = load(), hit = all(db).filter(x => ids.includes(x.id) && x.state !== 'done' && (what === 'pinged_at' || !x[what]));
      for (const r of hit) { r[what] = now(); if (what === 'pinged_at') r.pings++; }
      save(db); return hit.map(r => ({ ...r }));
    },
    async unstampAppAlerts(ids, what) { if (!STAMPS.includes(what)) return; const db = load(); for (const r of all(db)) if (ids.includes(r.id)) r[what] = null; save(db); },
    takeAppAlert: async (aid, email) => change(x => x.id === aid && x.state === 'open', () => ({ state: 'taken', taken_at: now(), taken_by: email })),
    freeAppAlert: async aid => change(x => x.id === aid && x.state === 'taken', () => ({ state: 'open', taken_at: null, taken_by: '', pinged_at: now(), pings: 0 })),
    finishAppAlert: async (aid, email) => change(x => x.id === aid && x.state !== 'done', () => ({ state: 'done', done_at: now(), done_by: email })),
    async addMailRetry(r) { const db = load(); (db.mail_retry = db.mail_retry || []).push({ id: id(), tries: 0, created_at: now(), ...r }); save(db); },
    async dueMailRetries(at, n) { return (load().mail_retry || []).filter(r => r.next_at <= at).slice(0, n); },
    async bumpMailRetry(rid, next) { const db = load(), r = (db.mail_retry || []).find(x => x.id === rid); if (r) { r.tries++; r.next_at = next; save(db); } },
    async dropMailRetry(rid) { const db = load(); db.mail_retry = (db.mail_retry || []).filter(x => x.id !== rid); save(db); },
    async pruneAppAlerts() { const db = load(), cut = new Date(Date.now() - KEEP_DAYS * 864e5).toISOString(); db.app_alerts = all(db).filter(x => x.state !== 'done' || x.done_at >= cut); save(db); }
  };
}
module.exports = { SQL, pg, file };

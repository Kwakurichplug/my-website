'use strict';
// Kept for the guide page (lib/guide.js): each person's working days, questions sent to the owner with the answers,
// and what live answers cost each day. "topic" is the owner's own neutral wording of a question: only that is ever used again, never what the person typed. A question typed into the box is not kept unless the person sends it on.
const SQL = `
        CREATE TABLE IF NOT EXISTS work_days (id text PRIMARY KEY, email text NOT NULL, day text NOT NULL, tz text NOT NULL DEFAULT 'UTC', state text NOT NULL DEFAULT 'on',
          started_at timestamptz, ended_at timestamptz, breaks jsonb NOT NULL DEFAULT '[]', parts jsonb NOT NULL DEFAULT '{}', later text NOT NULL DEFAULT '', UNIQUE (email, day));
        CREATE INDEX IF NOT EXISTS work_days_day_idx ON work_days (day DESC);
        CREATE TABLE IF NOT EXISTS guide_asks (id text PRIMARY KEY, email text NOT NULL, ask text NOT NULL, asked_at timestamptz NOT NULL DEFAULT now(), answer text NOT NULL DEFAULT '', topic text NOT NULL DEFAULT '',
          answered_at timestamptz, answered_by text NOT NULL DEFAULT '', keep boolean NOT NULL DEFAULT false, seen_at timestamptz);
        CREATE INDEX IF NOT EXISTS guide_asks_idx ON guide_asks (asked_at DESC);
        CREATE TABLE IF NOT EXISTS guide_use (day text PRIMARY KEY, usd double precision NOT NULL DEFAULT 0, n integer NOT NULL DEFAULT 0);`;
const FIELDS = ['tz', 'state', 'started_at', 'ended_at', 'breaks', 'parts', 'later'];
const BLANK = { tz: 'UTC', state: 'on', started_at: null, ended_at: null, breaks: [], parts: {}, later: '' };

function pg({ pool, id, iso }) {
  const day = r => r && ({ ...r, started_at: iso(r.started_at), ended_at: iso(r.ended_at) });
  const ask = r => r && ({ ...r, asked_at: iso(r.asked_at), answered_at: iso(r.answered_at), seen_at: iso(r.seen_at) });
  const one = async (f, sql, p) => f((await pool.query(sql, p)).rows[0]) || null;
  const val = (k, v) => k === 'breaks' || k === 'parts' ? JSON.stringify(v) : v;
  return {
    getWorkDay: (email, d) => one(day, 'SELECT * FROM work_days WHERE email = $1 AND day = $2', [email, d]),
    // The newest day that was started and never finished.
    openWorkDay: email => one(day, `SELECT * FROM work_days WHERE email = $1 AND started_at IS NOT NULL AND ended_at IS NULL ORDER BY day DESC LIMIT 1`, [email]),
    async saveWorkDay(email, d, f) {
      const keys = FIELDS.filter(k => k in f), vals = keys.map(k => val(k, f[k]));
      return one(day, `INSERT INTO work_days (id, email, day${keys.map(k => ', ' + k).join('')}) VALUES ($1,$2,$3${keys.map((_, i) => ',$' + (i + 4)).join('')})
        ON CONFLICT (email, day) DO UPDATE SET ${keys.length ? keys.map(k => `${k} = EXCLUDED.${k}`).join(', ') : 'day = EXCLUDED.day'} RETURNING *`, [id(), email, d, ...vals]);
    },
    async setWorkPart(email, d, part, v) {
      return one(day, v ? `UPDATE work_days SET parts = parts || jsonb_build_object($3::text, $4::text) WHERE email = $1 AND day = $2 RETURNING *` : `UPDATE work_days SET parts = parts - $3::text WHERE email = $1 AND day = $2 RETURNING *`, v ? [email, d, part, v] : [email, d, part]);
    },
    async listWorkDays({ from, to, email = '' }) { return (await pool.query(`SELECT * FROM work_days WHERE day >= $1 AND day <= $2 AND ($3 = '' OR email = $3) ORDER BY day`, [from, to, email])).rows.map(day); },
    async countWorkDays(email) { return (await pool.query(`SELECT count(*)::int AS n FROM work_days WHERE email = $1 AND started_at IS NOT NULL`, [email])).rows[0].n; },
    addAsk: (email, text) => one(ask, 'INSERT INTO guide_asks (id, email, ask) VALUES ($1,$2,$3) RETURNING *', [id(), email, text]),
    async listAsks({ email = '', open = false, kept = false } = {}) {
      return (await pool.query(`SELECT * FROM guide_asks WHERE ($1 = '' OR email = $1) AND (NOT $2 OR answered_at IS NULL) AND (NOT $3 OR (keep AND answered_at IS NOT NULL)) ORDER BY asked_at DESC LIMIT 300`, [email, open, kept])).rows.map(ask);
    },
    getAsk: aid => one(ask, 'SELECT * FROM guide_asks WHERE id = $1', [aid]),
    // An empty answer closes a question without one.
    answerAsk: (aid, { answer, topic = '', by }) => one(ask, 'UPDATE guide_asks SET answer = $2, topic = $3, keep = $4, answered_by = $5, answered_at = now(), seen_at = NULL WHERE id = $1 RETURNING *', [aid, answer, topic, !!(topic && answer), by]),
    // Rewording a kept answer later doesn't touch what the person has or hasn't read.
    rewordAsk: (aid, { answer, topic, keep }) => one(ask, 'UPDATE guide_asks SET answer = $2, topic = $3, keep = $4 WHERE id = $1 RETURNING *', [aid, answer, topic, !!keep]),
    async seeAsks(email, ids) { await pool.query('UPDATE guide_asks SET seen_at = now() WHERE email = $1 AND id = ANY($2) AND answered_at IS NOT NULL AND seen_at IS NULL', [email, ids]); },
    async addGuideUse(d, usd) { await pool.query('INSERT INTO guide_use (day, usd, n) VALUES ($1,$2,1) ON CONFLICT (day) DO UPDATE SET usd = guide_use.usd + EXCLUDED.usd, n = guide_use.n + 1', [d, usd]); },
    // Every customer the portal knows by name, so the guide can take them out of a question before it leaves.
    async guideNames() { return (await pool.query(`SELECT name, company, agency_name FROM leads UNION SELECT name, '', '' FROM voicemails UNION SELECT name, '', '' FROM calls UNION SELECT who_name, '', '' FROM mail_threads UNION SELECT accepted_name, '', '' FROM quotes`)).rows; },
    async guideUse(from) { return (await pool.query('SELECT * FROM guide_use WHERE day >= $1 ORDER BY day', [from])).rows; }
  };
}

function file({ load, save, id }) {
  const now = () => new Date().toISOString(), copy = r => r && JSON.parse(JSON.stringify(r)) || null;
  const days = db => (db.work_days = db.work_days || []), asks = db => (db.guide_asks = db.guide_asks || []), use = db => (db.guide_use = db.guide_use || []);
  const change = (aid, f) => { const db = load(), r = asks(db).find(x => x.id === aid); if (!r) return null; Object.assign(r, f); save(db); return copy(r); };
  return {
    async getWorkDay(email, d) { return copy(days(load()).find(r => r.email === email && r.day === d)); },
    async openWorkDay(email) { return copy(days(load()).filter(r => r.email === email && r.started_at && !r.ended_at).sort((a, b) => a.day < b.day ? 1 : -1)[0]); },
    async saveWorkDay(email, d, f) {
      const db = load(), l = days(db); let r = l.find(x => x.email === email && x.day === d);
      if (!r) l.push(r = { id: id(), email, day: d, ...copy(BLANK) });
      for (const k of FIELDS) if (k in f) r[k] = f[k];
      save(db); return copy(r);
    },
    async setWorkPart(email, d, part, v) { const db = load(), r = days(db).find(x => x.email === email && x.day === d); if (!r) return null; if (v) r.parts[part] = v; else delete r.parts[part]; save(db); return copy(r); },
    async listWorkDays({ from, to, email = '' }) { return days(load()).filter(r => r.day >= from && r.day <= to && (!email || r.email === email)).sort((a, b) => a.day < b.day ? -1 : 1).map(copy); },
    async countWorkDays(email) { return days(load()).filter(r => r.email === email && r.started_at).length; },
    async addAsk(email, text) { const db = load(), r = { id: id(), email, ask: text, asked_at: now(), answer: '', topic: '', answered_at: null, answered_by: '', keep: false, seen_at: null }; asks(db).push(r); save(db); return copy(r); },
    async listAsks({ email = '', open = false, kept = false } = {}) { return asks(load()).filter(r => (!email || r.email === email) && (!open || !r.answered_at) && (!kept || (r.keep && r.answered_at))).sort((a, b) => a.asked_at < b.asked_at ? 1 : -1).slice(0, 300).map(copy); },
    async getAsk(aid) { return copy(asks(load()).find(r => r.id === aid)); },
    answerAsk: async (aid, { answer, topic = '', by }) => change(aid, { answer, topic, keep: !!(topic && answer), answered_by: by, answered_at: now(), seen_at: null }),
    rewordAsk: async (aid, { answer, topic, keep }) => change(aid, { answer, topic, keep: !!keep }),
    async seeAsks(email, ids) { const db = load(); let n = 0; for (const r of asks(db)) if (r.email === email && ids.includes(r.id) && r.answered_at && !r.seen_at) { r.seen_at = now(); n++; } if (n) save(db); },
    async addGuideUse(d, usd) { const db = load(), l = use(db); let r = l.find(x => x.day === d); if (!r) l.push(r = { day: d, usd: 0, n: 0 }); r.usd += usd; r.n++; save(db); },
    async guideNames() { const db = load(), l = k => db[k] || []; return [...l('leads').map(x => ({ name: x.name, company: x.company, agency_name: x.agency_name })), ...[...l('voicemails'), ...l('calls')].map(x => ({ name: x.name })), ...l('mail_threads').map(x => ({ name: x.who_name })), ...l('quotes').map(x => ({ name: x.accepted_name }))]; },
    async guideUse(from) { return use(load()).filter(r => r.day >= from).sort((a, b) => a.day < b.day ? -1 : 1).map(copy); }
  };
}
module.exports = { SQL, pg, file };

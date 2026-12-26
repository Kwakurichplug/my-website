'use strict';
// Kept for the Jobs page (lib/jobs.js): each job, its steps, the money lines, the photos and what happened.
// Every tick is one small change of its own, so two people on the same job never undo each other.
// The same functions exist for PostgreSQL (Railway) and for the local JSON file used in development.
const SQL = `
        CREATE TABLE IF NOT EXISTS jobs (id text PRIMARY KEY, title text NOT NULL, who text NOT NULL DEFAULT '', doer text NOT NULL, follower text NOT NULL DEFAULT '', follower_money boolean NOT NULL DEFAULT false,
          currency text NOT NULL DEFAULT 'GHS', terms jsonb NOT NULL DEFAULT '{}', open_day text NOT NULL DEFAULT '', sign_day text NOT NULL DEFAULT '', state text NOT NULL DEFAULT 'on', reminded_on text NOT NULL DEFAULT '', nudged_at timestamptz,
          created_by text NOT NULL, created_at timestamptz NOT NULL DEFAULT now(), updated_at timestamptz NOT NULL DEFAULT now());
        CREATE TABLE IF NOT EXISTS job_steps (id text PRIMARY KEY, job_id text NOT NULL REFERENCES jobs(id) ON DELETE CASCADE, pos integer NOT NULL, key text NOT NULL, spec jsonb NOT NULL, due text NOT NULL DEFAULT '',
          state text NOT NULL DEFAULT 'open', note text NOT NULL DEFAULT '', done_at timestamptz, done_by text NOT NULL DEFAULT '', UNIQUE (job_id, key));
        CREATE TABLE IF NOT EXISTS job_lines (id text PRIMARY KEY, job_id text NOT NULL REFERENCES jobs(id) ON DELETE CASCADE, step text NOT NULL, kind text NOT NULL, no integer NOT NULL DEFAULT 0, day text NOT NULL DEFAULT '', amount numeric(14,2) NOT NULL DEFAULT 0,
          what jsonb NOT NULL DEFAULT '{}', by_email text NOT NULL, at timestamptz NOT NULL DEFAULT now());
        CREATE INDEX IF NOT EXISTS job_lines_idx ON job_lines (job_id, step);
        CREATE UNIQUE INDEX IF NOT EXISTS job_lines_week_idx ON job_lines (job_id, step, day) WHERE kind = 'week';
        CREATE TABLE IF NOT EXISTS job_photos (id text PRIMARY KEY, job_id text NOT NULL REFERENCES jobs(id) ON DELETE CASCADE, step text NOT NULL, line_id text NOT NULL DEFAULT '', mime text NOT NULL, size integer NOT NULL, data bytea NOT NULL, by_email text NOT NULL, at timestamptz NOT NULL DEFAULT now());
        CREATE INDEX IF NOT EXISTS job_photos_idx ON job_photos (job_id);
        CREATE TABLE IF NOT EXISTS job_log (id text PRIMARY KEY, job_id text NOT NULL REFERENCES jobs(id) ON DELETE CASCADE, step text NOT NULL DEFAULT '', what text NOT NULL, text text NOT NULL DEFAULT '', by_email text NOT NULL DEFAULT '', at timestamptz NOT NULL DEFAULT now());
        CREATE INDEX IF NOT EXISTS job_log_idx ON job_log (job_id, at DESC);`;
const JOB = ['title', 'who', 'doer', 'follower', 'follower_money', 'currency', 'terms', 'open_day', 'sign_day', 'state', 'nudged_at'];
const STEP = ['due', 'state', 'note', 'done_at', 'done_by'];

function pg({ pool, id, iso }) {
  const obj = v => typeof v === 'string' ? JSON.parse(v) : v || {};
  const job = r => r && ({ ...r, terms: obj(r.terms), created_at: iso(r.created_at), updated_at: iso(r.updated_at), nudged_at: iso(r.nudged_at) });
  const step = r => ({ ...r, spec: obj(r.spec), done_at: iso(r.done_at) });
  const line = r => r && ({ ...r, amount: +r.amount, what: obj(r.what), at: iso(r.at) });
  const at = r => ({ ...r, at: iso(r.at) });
  const PHOTO = 'id, job_id, step, line_id, mime, size, by_email, at';
  const set = (f, keys) => keys.filter(k => k in f), val = v => v && typeof v === 'object' && !(v instanceof Date) ? JSON.stringify(v) : v;
  return {
    async createJob(j, steps) {
      const c = await pool.connect();
      try {
        await c.query('BEGIN');
        const k = JOB.filter(x => x in j), r = (await c.query(`INSERT INTO jobs (id, created_by, ${k.join(', ')}) VALUES ($1,$2,${k.map((_, i) => '$' + (i + 3)).join(',')}) RETURNING *`, [id(), j.created_by, ...k.map(x => val(j[x]))])).rows[0];
        for (const [i, s] of steps.entries()) await c.query('INSERT INTO job_steps (id, job_id, pos, key, spec, due) VALUES ($1,$2,$3,$4,$5,$6)', [id(), r.id, i, s.key, JSON.stringify(s.spec), s.due || '']);
        await c.query('COMMIT'); return job(r);
      } catch (e) { await c.query('ROLLBACK').catch(() => {}); throw e; } finally { c.release(); }
    },
    async getJob(jid) {
      const j = job((await pool.query('SELECT * FROM jobs WHERE id = $1', [jid])).rows[0]); if (!j) return null;
      const q = (sql, f) => pool.query(sql, [jid]).then(r => r.rows.map(f));
      const [steps, lines, photos, log] = await Promise.all([q('SELECT * FROM job_steps WHERE job_id = $1 ORDER BY pos', step), q('SELECT * FROM job_lines WHERE job_id = $1 ORDER BY at, no', line), q(`SELECT ${PHOTO} FROM job_photos WHERE job_id = $1 ORDER BY at`, at), q('SELECT * FROM job_log WHERE job_id = $1 ORDER BY at DESC LIMIT 200', at)]);
      return { ...j, steps, lines, photos, log };
    },
    async listJobs() {
      const js = (await pool.query('SELECT * FROM jobs ORDER BY created_at DESC LIMIT 200')).rows.map(job); if (!js.length) return [];
      const ids = js.map(j => j.id), all = async (sql, f) => (await pool.query(sql, [ids])).rows.map(f);
      const [steps, lines, photos] = await Promise.all([all('SELECT * FROM job_steps WHERE job_id = ANY($1) ORDER BY pos', step), all('SELECT * FROM job_lines WHERE job_id = ANY($1) ORDER BY at, no', line), all(`SELECT ${PHOTO} FROM job_photos WHERE job_id = ANY($1)`, at)]);
      return js.map(j => ({ ...j, steps: steps.filter(s => s.job_id === j.id), lines: lines.filter(l => l.job_id === j.id), photos: photos.filter(p => p.job_id === j.id), log: [] }));
    },
    async setJob(jid, f) { const k = set(f, JOB); if (!k.length) return; await pool.query(`UPDATE jobs SET ${k.map((x, i) => `${x} = $${i + 2}`).join(', ')}, updated_at = now() WHERE id = $1`, [jid, ...k.map(x => val(f[x]))]); },
    // was: the change only happens while the step still stands as the person saw it.
    async setStep(jid, key, f, was = '') { const k = set(f, STEP); return (await pool.query(`UPDATE job_steps SET ${k.map((x, i) => `${x} = $${i + 4}`).join(', ')} WHERE job_id = $1 AND key = $2 AND ($3 = '' OR state = $3) RETURNING id`, [jid, key, was, ...k.map(x => f[x])])).rowCount > 0; },
    // A receipt's number is given here, one after the other. The same Friday can't be written down twice.
    async addLine(l) {
      return line((await pool.query(`INSERT INTO job_lines (id, job_id, step, kind, no, day, amount, what, by_email) SELECT $1, $2, $3, $4, CASE WHEN $4 = 'receipt' THEN COALESCE((SELECT max(no) FROM job_lines WHERE job_id = $2 AND kind = 'receipt'), 0) + 1 ELSE 0 END, $5, $6, $7, $8 ON CONFLICT DO NOTHING RETURNING *`,
        [id(), l.job_id, l.step, l.kind, l.day || '', l.amount || 0, JSON.stringify(l.what || {}), l.by_email])).rows[0]) || null;
    },
    async dropLine(jid, lid) { await pool.query('DELETE FROM job_photos WHERE job_id = $1 AND line_id = $2', [jid, lid]); return line((await pool.query('DELETE FROM job_lines WHERE job_id = $1 AND id = $2 RETURNING *', [jid, lid])).rows[0]) || null; },
    async addPhoto(p) { return at((await pool.query(`INSERT INTO job_photos (id, job_id, step, line_id, mime, size, data, by_email) VALUES ($1,$2,$3,$4,$5,$6,$7,$8) RETURNING ${PHOTO}`, [id(), p.job_id, p.step, p.line_id || '', p.mime, p.data.length, p.data, p.by_email])).rows[0]); },
    async getPhoto(pid) { const r = (await pool.query('SELECT * FROM job_photos WHERE id = $1', [pid])).rows[0]; return r ? at(r) : null; },
    async tiePhoto(jid, pid, lid) { return (await pool.query(`UPDATE job_photos SET line_id = $3 WHERE job_id = $1 AND id = $2 AND line_id = '?' RETURNING id`, [jid, pid, lid])).rowCount > 0; },
    async dropPhoto(jid, pid) { return (await pool.query('DELETE FROM job_photos WHERE job_id = $1 AND id = $2', [jid, pid])).rowCount > 0; },
    async addJobLog(l) { await pool.query('INSERT INTO job_log (id, job_id, step, what, text, by_email) VALUES ($1,$2,$3,$4,$5,$6)', [id(), l.job_id, l.step || '', l.what, l.text || '', l.by_email || '']); },
    async claimJobDay(jid, day) { return (await pool.query('UPDATE jobs SET reminded_on = $2 WHERE id = $1 AND reminded_on < $2 RETURNING id', [jid, day])).rowCount > 0; },
    async dropJob(jid) { return (await pool.query('DELETE FROM jobs WHERE id = $1', [jid])).rowCount > 0; },
    async pruneJobPhotos() { await pool.query(`DELETE FROM job_photos WHERE line_id = '?' AND at < now() - interval '1 day'`); }
  };
}

function file({ load, save, id }) {
  const now = () => new Date().toISOString(), copy = o => o && JSON.parse(JSON.stringify(o));
  const T = (db, k) => (db[k] = db[k] || []), some = (o, keys) => Object.fromEntries(keys.filter(k => k in o).map(k => [k, copy(o[k]) ?? null]));
  const bare = ({ data, ...p }) => copy(p);
  const whole = (db, j) => ({ ...copy(j), steps: T(db, 'job_steps').filter(s => s.job_id === j.id).sort((a, b) => a.pos - b.pos).map(copy), lines: T(db, 'job_lines').filter(l => l.job_id === j.id).map(copy), photos: T(db, 'job_photos').filter(p => p.job_id === j.id).map(bare), log: T(db, 'job_log').filter(l => l.job_id === j.id).map(copy).reverse() });
  const cut = (db, k, f) => { const n = T(db, k).length; db[k] = db[k].filter(x => !f(x)); return db[k].length < n; };
  return {
    async createJob(j, steps) {
      const db = load(), r = { id: id(), who: '', follower: '', follower_money: false, currency: 'GHS', terms: {}, open_day: '', sign_day: '', state: 'on', reminded_on: '', nudged_at: null, created_by: j.created_by, created_at: now(), updated_at: now(), ...some(j, JOB) };
      T(db, 'jobs').push(r); steps.forEach((s, i) => T(db, 'job_steps').push({ id: id(), job_id: r.id, pos: i, key: s.key, spec: copy(s.spec), due: s.due || '', state: 'open', note: '', done_at: null, done_by: '' }));
      save(db); return copy(r);
    },
    async getJob(jid) { const db = load(), j = T(db, 'jobs').find(x => x.id === jid); return j ? whole(db, j) : null; },
    async listJobs() { const db = load(); return T(db, 'jobs').slice().reverse().map(j => ({ ...whole(db, j), log: [] })); },
    async setJob(jid, f) { const db = load(), j = T(db, 'jobs').find(x => x.id === jid); if (j) { Object.assign(j, some(f, JOB), { updated_at: now() }); save(db); } },
    async setStep(jid, key, f, was = '') { const db = load(), s = T(db, 'job_steps').find(x => x.job_id === jid && x.key === key); if (!s || (was && s.state !== was)) return false; Object.assign(s, some(f, STEP)); save(db); return true; },
    async addLine(l) {
      const db = load(), all = T(db, 'job_lines').filter(x => x.job_id === l.job_id);
      if (l.kind === 'week' && all.some(x => x.kind === 'week' && x.step === l.step && x.day === l.day)) return null;
      const r = { id: id(), job_id: l.job_id, step: l.step, kind: l.kind, no: l.kind === 'receipt' ? Math.max(0, ...all.filter(x => x.kind === 'receipt').map(x => x.no)) + 1 : 0, day: l.day || '', amount: +(l.amount || 0), what: copy(l.what || {}), by_email: l.by_email, at: now() };
      T(db, 'job_lines').push(r); save(db); return copy(r);
    },
    async dropLine(jid, lid) { const db = load(), l = T(db, 'job_lines').find(x => x.job_id === jid && x.id === lid); if (!l) return null; cut(db, 'job_lines', x => x === l); cut(db, 'job_photos', x => x.job_id === jid && x.line_id === lid); save(db); return copy(l); },
    async addPhoto(p) { const db = load(), r = { id: id(), job_id: p.job_id, step: p.step, line_id: p.line_id || '', mime: p.mime, size: p.data.length, data: Buffer.from(p.data).toString('base64'), by_email: p.by_email, at: now() }; T(db, 'job_photos').push(r); save(db); return bare(r); },
    async getPhoto(pid) { const p = T(load(), 'job_photos').find(x => x.id === pid); return p ? { ...bare(p), data: Buffer.from(p.data, 'base64') } : null; },
    async tiePhoto(jid, pid, lid) { const db = load(), p = T(db, 'job_photos').find(x => x.job_id === jid && x.id === pid && x.line_id === '?'); if (!p) return false; p.line_id = lid; save(db); return true; },
    async dropPhoto(jid, pid) { const db = load(), ok = cut(db, 'job_photos', p => p.job_id === jid && p.id === pid); if (ok) save(db); return ok; },
    async addJobLog(l) { const db = load(); T(db, 'job_log').push({ id: id(), job_id: l.job_id, step: l.step || '', what: l.what, text: l.text || '', by_email: l.by_email || '', at: now() }); save(db); },
    async claimJobDay(jid, day) { const db = load(), j = T(db, 'jobs').find(x => x.id === jid); if (!j || j.reminded_on >= day) return false; j.reminded_on = day; save(db); return true; },
    async dropJob(jid) { const db = load(), ok = cut(db, 'jobs', j => j.id === jid); for (const k of ['job_steps', 'job_lines', 'job_photos', 'job_log']) cut(db, k, x => x.job_id === jid); if (ok) save(db); return ok; },
    async pruneJobPhotos() { const db = load(), old = new Date(Date.now() - 864e5).toISOString(); if (cut(db, 'job_photos', p => p.line_id === '?' && p.at < old)) save(db); }
  };
}
module.exports = { SQL, pg, file };

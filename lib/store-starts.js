'use strict';
// People from the 2027 promotion page (/100): those who want to hear when it opens (kind "list") and those who applied ("apply").
// They are kept apart from the website's customers, so a busy week here never hides a customer, and a row can be deleted for good.
//   stage  'read' = ready for us to read · 'yes' · 'no'
//   queue  an email waiting to go out ('hello', 'open', 'yes' or 'no') · sent = when each one went
const SQL = `
        CREATE SEQUENCE IF NOT EXISTS starts_seq START 1001;
        CREATE TABLE IF NOT EXISTS starts (id text PRIMARY KEY, ref_no bigint NOT NULL DEFAULT nextval('starts_seq'), kind text NOT NULL, stage text NOT NULL, name text NOT NULL, place text NOT NULL DEFAULT '',
          email text NOT NULL, phone text NOT NULL DEFAULT '', talents text[] NOT NULL DEFAULT '{}', idea text NOT NULL DEFAULT '',
          so_far text NOT NULL DEFAULT '', likes text NOT NULL DEFAULT '', links text[] NOT NULL DEFAULT '{}', src text NOT NULL DEFAULT '', created_at timestamptz NOT NULL DEFAULT now(), decided_at timestamptz,
          decided_by text NOT NULL DEFAULT '', queue text NOT NULL DEFAULT '', next_at timestamptz, tries integer NOT NULL DEFAULT 0, sent jsonb NOT NULL DEFAULT '{}');
        CREATE INDEX IF NOT EXISTS starts_list_idx ON starts (kind, stage, created_at);
        CREATE INDEX IF NOT EXISTS starts_queue_idx ON starts (next_at) WHERE queue <> '';
        CREATE TABLE IF NOT EXISTS starts_photos (id text PRIMARY KEY, start_id text NOT NULL REFERENCES starts(id) ON DELETE CASCADE, data bytea NOT NULL, at timestamptz NOT NULL DEFAULT now());
        CREATE INDEX IF NOT EXISTS starts_photos_idx ON starts_photos (start_id, at);`;
// Pictures of their work. They go when the row goes. No more than EACH for one person, and ALL bytes for everyone together.
const EACH = 4, ALL = 1024 ** 3;
const NEW = ['kind', 'stage', 'name', 'place', 'email', 'phone', 'talents', 'idea', 'so_far', 'likes', 'links', 'src', 'queue', 'next_at'];
const SET = ['stage', 'decided_at', 'decided_by', 'queue', 'next_at', 'tries', 'sent'];
const TIMES = ['created_at', 'decided_at', 'next_at'], DAY = 864e5;
const BLANK = { place: '', phone: '', talents: [], idea: '', so_far: '', likes: '', links: [], src: '', decided_at: null, decided_by: '', queue: '', next_at: null, tries: 0, sent: {} };
const same = v => String(v || '').trim().toLowerCase();

// How long a row may stay. A yes stays; everything else has an end, and it is deleted by itself.
const KEEP = { told: 30, no: 90, any: 540 };
const over = (r, at) => { const past = (t, d) => !!t && at - Date.parse(t) > d * DAY; if (r.queue || (r.kind === 'apply' && r.stage === 'yes')) return false;
  return (r.kind === 'list' && past(r.sent.open, KEEP.told)) || (r.stage === 'no' && past(r.sent.no, KEEP.no)) || past(r.created_at, KEEP.any); };

function pg({ pool, id, iso }) {
  const row = r => r && ({ ...r, ref: 'S-' + r.ref_no, ref_no: Number(r.ref_no), sent: r.sent || {}, ...Object.fromEntries(TIMES.map(k => [k, iso(r[k])])) });
  const val = (k, v) => k === 'sent' ? JSON.stringify(v) : v;
  const some = async (sql, p = []) => (await pool.query(sql, p)).rows.map(row);
  return {
    async addStart(f) { const k = NEW.filter(x => f[x] !== undefined); return (await some(`INSERT INTO starts (id, ${k.join(', ')}) VALUES ($1, ${k.map((_, i) => '$' + (i + 2)).join(', ')}) RETURNING *`, [id(), ...k.map(x => val(x, f[x]))]))[0]; },
    async getStart(sid) { return (await some('SELECT * FROM starts WHERE id = $1', [sid]))[0] || null; },
    // Did this person already send this? The list goes by the address, an application by the address and the name.
    async sameStart(f) { return (await some(`SELECT * FROM starts WHERE kind = $1 AND lower(email) = $2 AND ($1 = 'list' OR lower(name) = $3) LIMIT 1`, [f.kind, same(f.email), same(f.name)]))[0] || null; },
    async setStart(sid, f) { const k = SET.filter(x => x in f); return k.length ? (await some(`UPDATE starts SET ${k.map((x, i) => `${x} = $${i + 2}`).join(', ')} WHERE id = $1 RETURNING *`, [sid, ...k.map(x => val(x, f[x]))]))[0] || null : null; },
    async listStarts({ kind = 'apply', stage = 'read', limit = 200 } = {}) { return some(`SELECT * FROM starts WHERE kind = $1 AND stage = $2 ORDER BY ${stage === 'read' ? 'created_at' : 'COALESCE(decided_at, created_at) DESC'} LIMIT $3`, [kind, stage, limit]); },
    async nextStart(after) { return (await some(`SELECT * FROM starts WHERE kind = 'apply' AND stage = 'read' AND date_trunc('milliseconds', created_at) > $1 ORDER BY created_at LIMIT 1`, [after]))[0] || (await some(`SELECT * FROM starts WHERE kind = 'apply' AND stage = 'read' ORDER BY created_at LIMIT 1`))[0] || null; },
    async countStarts() {
      const r = (await pool.query(`SELECT count(*) FILTER (WHERE kind = 'list')::int AS list, count(*) FILTER (WHERE kind = 'list' AND NOT sent ? 'open' AND queue <> 'open')::int AS to_tell, count(*) FILTER (WHERE kind = 'apply' AND stage = 'read')::int AS read,
        count(*) FILTER (WHERE kind = 'apply' AND stage = 'yes')::int AS yes, count(*) FILTER (WHERE kind = 'apply' AND stage = 'no')::int AS no,
        count(*) FILTER (WHERE kind = 'apply' AND stage IN ('yes', 'no') AND NOT sent ? stage AND queue <> stage)::int AS to_answer, count(*) FILTER (WHERE queue <> '')::int AS going, count(*) FILTER (WHERE sent ? 'failed')::int AS failed,
        min(created_at) FILTER (WHERE kind = 'apply' AND stage = 'read') AS oldest FROM starts`)).rows[0];
      return { ...r, oldest: iso(r.oldest) };
    },
    async queueStarts(what, at) {
      return (what === 'open' ? await pool.query(`UPDATE starts SET queue = 'open', next_at = $1, tries = 0 WHERE kind = 'list' AND NOT sent ? 'open' AND queue <> 'open'`, [at])
        : await pool.query(`UPDATE starts SET queue = stage, next_at = $1, tries = 0 WHERE kind = 'apply' AND stage IN ('yes', 'no') AND NOT sent ? stage AND queue <> stage`, [at])).rowCount;
    },
    async dueStarts(at, limit = 10) { return some(`SELECT * FROM starts WHERE queue <> '' AND next_at <= $1 ORDER BY next_at, created_at LIMIT $2`, [at, limit]); },
    async removeStart(sid) { return (await pool.query('DELETE FROM starts WHERE id = $1', [sid])).rowCount; },
    // The row is held while it counts, so two pictures at the same moment can't both be the last one.
    async addStartPhoto(sid, data) {
      const c = await pool.connect();
      try {
        await c.query('BEGIN'); const has = (await c.query('SELECT id FROM starts WHERE id = $1 FOR UPDATE', [sid])).rowCount, n = has && (await c.query('SELECT count(*)::int AS n FROM starts_photos WHERE start_id = $1', [sid])).rows[0].n;
        const why = !has ? 'gone' : n >= EACH ? 'full' : Number((await c.query('SELECT COALESCE(sum(octet_length(data)), 0) AS b FROM starts_photos')).rows[0].b) + data.length > ALL ? 'nospace' : '', pid = id();
        if (!why) await c.query('INSERT INTO starts_photos (id, start_id, data) VALUES ($1, $2, $3)', [pid, sid, data]);
        await c.query('COMMIT'); return why ? { why } : { id: pid, n: n + 1 };
      } catch (e) { await c.query('ROLLBACK').catch(() => {}); throw e; } finally { c.release(); }
    },
    async startPhotos(sid) { return (await pool.query('SELECT id FROM starts_photos WHERE start_id = $1 ORDER BY at, id', [sid])).rows.map(r => r.id); },
    async startPhoto(sid, pid) { return ((await pool.query('SELECT data FROM starts_photos WHERE start_id = $1 AND id = $2', [sid, pid])).rows[0] || {}).data || null; },
    async dropStartPhoto(sid, pid) { return (await pool.query('DELETE FROM starts_photos WHERE start_id = $1 AND id = $2', [sid, pid])).rowCount; },
    async pruneStarts(at = Date.now()) {
      const d = n => new Date(at - n * DAY).toISOString();
      return (await pool.query(`DELETE FROM starts WHERE queue = '' AND NOT (kind = 'apply' AND stage = 'yes') AND ((kind = 'list' AND (sent->>'open')::timestamptz < $1) OR (stage = 'no' AND (sent->>'no')::timestamptz < $2) OR created_at < $3)`, [d(KEEP.told), d(KEEP.no), d(KEEP.any)])).rowCount;
    }
  };
}

function file({ load, save, id }) {
  const all = db => (db.starts = db.starts || []), copy = r => r ? { ...JSON.parse(JSON.stringify(r)), ref: 'S-' + r.ref_no } : null;
  const change = (sid, f) => { const db = load(), r = all(db).find(x => x.id === sid); if (!r) return null; f(r); save(db); return copy(r); };
  const pics = db => { const ids = new Set(all(db).map(r => r.id)); db.starts_photos = (db.starts_photos || []).filter(p => ids.has(p.start_id)); };
  const reading = l => l.filter(r => r.kind === 'apply' && r.stage === 'read').sort((a, b) => a.created_at < b.created_at ? -1 : 1);
  const toTell = r => r.kind === 'list' && !r.sent.open && r.queue !== 'open', toAnswer = r => r.kind === 'apply' && ['yes', 'no'].includes(r.stage) && !r.sent[r.stage] && r.queue !== r.stage;
  return {
    async addStart(f) { const db = load(), l = all(db), r = { id: id(), ref_no: 1001 + (db.starts_seq = (db.starts_seq || 0) + 1) - 1, ...copy({ ...BLANK }), ref: undefined, created_at: new Date().toISOString() }; for (const k of NEW) if (f[k] !== undefined) r[k] = f[k]; l.push(r); save(db); return copy(r); },
    async getStart(sid) { return copy(all(load()).find(r => r.id === sid)); },
    async sameStart(f) { return copy(all(load()).find(r => r.kind === f.kind && same(r.email) === same(f.email) && (f.kind === 'list' || same(r.name) === same(f.name)))); },
    async setStart(sid, f) { return change(sid, r => { for (const k of SET) if (k in f) r[k] = f[k]; }); },
    async listStarts({ kind = 'apply', stage = 'read', limit = 200 } = {}) { const l = all(load()).filter(r => r.kind === kind && r.stage === stage), at = r => r.decided_at || r.created_at; return (stage === 'read' ? l.sort((a, b) => a.created_at < b.created_at ? -1 : 1) : l.sort((a, b) => at(a) < at(b) ? 1 : -1)).slice(0, limit).map(copy); },
    async nextStart(after) { const l = reading(all(load())); return copy(l.find(r => r.created_at > after) || l[0]); },
    async countStarts() {
      const l = all(load()), n = f => l.filter(f).length, st = s => n(r => r.kind === 'apply' && r.stage === s);
      return { list: n(r => r.kind === 'list'), to_tell: n(toTell), read: st('read'), yes: st('yes'), no: st('no'), to_answer: n(toAnswer), going: n(r => !!r.queue), failed: n(r => !!r.sent.failed), oldest: (reading(l)[0] || {}).created_at || null };
    },
    async queueStarts(what, at) { const db = load(); let n = 0; for (const r of all(db)) if (what === 'open' ? toTell(r) : toAnswer(r)) { r.queue = what === 'open' ? 'open' : r.stage; r.next_at = at; r.tries = 0; n++; } if (n) save(db); return n; },
    async dueStarts(at, limit = 10) { return all(load()).filter(r => r.queue && r.next_at <= at).sort((a, b) => a.next_at < b.next_at ? -1 : 1).slice(0, limit).map(copy); },
    async removeStart(sid) { const db = load(), l = all(db), i = l.findIndex(r => r.id === sid); if (i < 0) return 0; l.splice(i, 1); pics(db); save(db); return 1; },
    async addStartPhoto(sid, data) { const db = load(), l = db.starts_photos = db.starts_photos || [], n = l.filter(p => p.start_id === sid).length, why = !all(db).some(r => r.id === sid) ? 'gone' : n >= EACH ? 'full' : l.reduce((b, p) => b + p.data.length * .75, 0) + data.length > ALL ? 'nospace' : ''; if (why) return { why }; const p = { id: id(), start_id: sid, data: Buffer.from(data).toString('base64') }; l.push(p); save(db); return { id: p.id, n: n + 1 }; },
    async startPhotos(sid) { return (load().starts_photos || []).filter(p => p.start_id === sid).map(p => p.id); },
    async startPhoto(sid, pid) { const p = (load().starts_photos || []).find(x => x.start_id === sid && x.id === pid); return p ? Buffer.from(p.data, 'base64') : null; },
    async dropStartPhoto(sid, pid) { const db = load(), l = db.starts_photos || [], i = l.findIndex(x => x.start_id === sid && x.id === pid); if (i < 0) return 0; l.splice(i, 1); save(db); return 1; },
    async pruneStarts(at = Date.now()) { const db = load(), l = all(db), keep = l.filter(r => !over(r, at)), n = l.length - keep.length; if (n) { db.starts = keep; pics(db); save(db); } return n; }
  };
}
module.exports = { SQL, KEEP, EACH, pg, file };

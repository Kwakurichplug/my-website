// Directors' signatures, end to end on a spare port with made-up people: only your own, only with your password, sealed, and logged.
// Uses a local file. With TEST_DATABASE_URL set to an EMPTY PostgreSQL database it runs the same checks there.
const { spawn } = require('child_process'); const os = require('os'), path = require('path'), fs = require('fs');
process.env.SESSION_SECRET = 'test-secret';
const { hashPassword, sign } = require('../lib/security'); const INK = require('../public/js/ink');
const PG = process.env.TEST_DATABASE_URL || ''; const pool = PG ? new (require('pg').Pool)({ connectionString: PG }) : null;
const PORT = PG ? 3997 : 3998, BASE = `http://127.0.0.1:${PORT}`, dataFile = path.join(os.tmpdir(), `mj-sig-${Date.now()}.json`);
const PW = { elvis: 'elvis long password', jeffery: 'jeffery long password', mishel: 'mishel long password', kofi: 'kofi long password' };
const env = { ...process.env, PORT: String(PORT), DATA_FILE: dataFile, NODE_ENV: 'development', DATABASE_URL: PG, SMTP_HOST: '', SMTP_USER: '', SESSION_SECRET: 'test-secret', ADMIN_OWNER: 'elvis@example.com',
  ADMIN_USERS: Object.entries({ elvis: 'Elvis Test', jeffery: 'Jeffery Test', mishel: 'Mishel Test', kofi: 'Kofi Staff' }).map(([k, n]) => `${n}|${k}@example.com|${hashPassword(PW[k])}`).join(';') };
let fails = 0, n = 0; const ok = (c, m) => { n++; if (!c) { fails++; console.log('FAIL ' + m); } };
const db = async () => {
  if (!PG) return JSON.parse(fs.readFileSync(dataFile, 'utf8'));
  const [u, s, l, x, c] = await Promise.all(['users', 'signatures', 'signature_log', 'notifications', 'settings'].map(t => pool.query('SELECT * FROM ' + t).then(r => r.rows)));
  return { users: u, signatures: Object.fromEntries(s.map(r => [r.user_id, r])), signature_log: l, notifications: x, settings: Object.fromEntries(c.map(r => [r.key, r.value])) };
};
const copySeal = async (from, to) => { if (PG) return pool.query('INSERT INTO signatures (user_id, sealed) SELECT $2, sealed FROM signatures WHERE user_id = $1', [from, to]); const d = await db(); d.signatures[to] = d.signatures[from]; fs.writeFileSync(dataFile, JSON.stringify(d)); };
const wave = (dx = 0) => [Array.from({ length: 60 }, (_, i) => [20 + dx + i * 4, 100 + Math.sin(i / 4) * 40, i * 12]), Array.from({ length: 20 }, (_, i) => [60 + i * 8, 150 - i, 900 + i * 10])];

(async () => {
  const srv = spawn(process.execPath, [path.join(__dirname, '..', 'server.js')], { env, stdio: ['ignore', 'pipe', 'inherit'] });
  let out = ''; await new Promise(r => srv.stdout.on('data', d => { out += d; if (/\[store\] ready/.test(out)) r(); }));
  const login = async (who, pw = PW[who]) => { const r = await fetch(BASE + '/admin/login', { method: 'POST', redirect: 'manual', headers: { 'Content-Type': 'application/x-www-form-urlencoded', Origin: BASE }, body: new URLSearchParams({ email: who + '@example.com', password: pw }) }); return (r.headers.get('set-cookie') || '').split(';')[0]; };
  const get = (p, c) => fetch(BASE + p, { headers: { Cookie: c }, redirect: 'manual' });
  const post = async (c, body, h = {}) => { const r = await fetch(BASE + '/admin/signature', { method: 'POST', redirect: 'manual', headers: { Cookie: c, Origin: BASE, 'Content-Type': 'application/json', ...h }, body: typeof body === 'string' ? body : JSON.stringify(body) }); let j = {}; try { j = await r.json(); } catch {} return { status: r.status, ...j }; };
  try {
    const E = await login('elvis'), J = await login('jeffery'), M = await login('mishel'), K = await login('kofi');
    ok(E && J && M && K, 'everyone can sign in');
    // Who gets in
    let r = await get('/admin/signature', E), t = await r.text();
    ok(r.status === 200 && t.includes('Save it once') && !/undefined|\[object/.test(t), 'director sees the empty page');
    ok((await get('/admin/signature', K)).status === 302 || (await get('/admin/signature', K)).status === 303, 'staff are sent away'); ok(!(await (await get('/admin/more', K)).text()).includes('/admin/signature'), 'staff see no link');
    ok((await (await get('/admin/more', J)).text()).includes('/admin/signature'), 'directors see the link'); ok((await get('/admin/signature', '')).status === 303, 'signed out: sign in first');
    ok((await post(K, { do: 'save', signature: { kind: 'drawn', strokes: wave() }, password: PW.kofi })).status === 403, 'staff can’t save');
    ok((await post('', { do: 'save', signature: { kind: 'drawn', strokes: wave() }, password: PW.elvis })).status !== 200, 'signed out can’t save');
    ok((await post(E, { do: 'save', signature: { kind: 'drawn', strokes: wave() }, password: PW.elvis }, { Origin: 'https://evil.example' })).status === 403, 'another website can’t save');
    // What's refused
    const save = (c, signature, password, extra = {}) => post(c, { do: 'save', signature, password, ...extra });
    ok((await save(E, { kind: 'drawn', strokes: wave() }, 'wrong password')).status === 401 && !Object.keys((await db()).signatures || {}).length, 'wrong password saves nothing');
    ok((await save(E, { kind: 'drawn', strokes: wave() }, PW.jeffery)).status === 401, 'another director’s password doesn’t work');
    for (const [bad, why] of [[[[[10, 10, 0]]], 'a dot'], [[], 'nothing'], ['x', 'text'], [[[['<script>', 1, 1]]], 'code'], [[[[1e9, 1, 1], [2, 2, 2]]], 'far away points'], [[[[NaN, 1, 1]]], 'not a number'], [Array.from({ length: 90 }, () => [[1, 1, 1]]), 'too many strokes'], [[Array.from({ length: 5000 }, (_, i) => [i % 300, 50, i])], 'too many points']]) ok((await save(E, { kind: 'drawn', strokes: bad }, PW.elvis)).status === 422, 'refused: ' + why);
    ok((await save(E, { kind: 'typed', text: 'Jeffery Test', hand: 'saint' }, PW.elvis)).status === 422, 'can’t type someone else’s name');
    ok((await save(E, { kind: 'typed', text: 'Elvis Test', hand: '__proto__' }, PW.elvis)).status === 422, 'unknown style refused'); ok((await post(E, 'not json')).status === 400, 'broken request refused'); ok((await post(E, 'null')).status === 400, 'empty request refused');
    // Saving
    r = await save(E, { kind: 'drawn', strokes: wave() }, PW.elvis, { user_id: 'x', email: 'jeffery@example.com' }); ok(r.ok, 'Elvis saves: ' + JSON.stringify(r));
    const users = (await db()).users, id = k => users.find(u => u.email.startsWith(k)).id;
    ok(Object.keys((await db()).signatures).join() === id('elvis'), 'only the signed-in person’s signature is saved, whatever the request says');
    const sealed = (await db()).signatures[id('elvis')].sealed; ok(sealed.startsWith('v1.') && !/strokes|\[\[/.test(sealed), 'stored sealed');
    t = await (await get('/admin/signature', E)).text(); ok(t.includes('id="sg-data"') && t.includes('Ready') && t.includes('You saved your signature'), 'you see your own');
    t = await (await get('/admin/signature', J)).text(); ok(!t.includes('id="sg-data"') && !/<path d="M[^"]{400,}"/.test(t) && t.includes('Ready'), 'Jeffery sees only that it’s ready, never the signature');
    ok((await (await get('/admin/notifications', J)).text()).includes('Elvis is ready to sign'), 'the others hear it’s ready'); ok((await (await get('/admin/notifications', E)).text()).includes('Your signature is saved'), 'and the signer hears about it');
    ok(/mail:not-sent\] to=elvis@example\.com subject="Your signature is saved"/.test(out), 'an email to the signer is made (not sent here)');
    ok((await save(J, { kind: 'typed', text: 'Jeffery Test', hand: 'dafoe' }, PW.jeffery)).ok, 'Jeffery types one');
    // Moving a sealed copy to another person doesn't open
    { await copySeal(id('elvis'), id('mishel')); t = await (await get('/admin/signature', M)).text(); ok(t.includes('can’t be opened any more') && !t.includes('id="sg-data"'), 'a copy moved to someone else doesn’t open'); await post(M, { do: 'remove' }); }
    // The owner sets Jeffery's password: the signature goes, and Jeffery is told
    r = await fetch(BASE + '/admin/team/' + id('jeffery'), { method: 'POST', redirect: 'manual', headers: { Cookie: E, Origin: BASE, 'Content-Type': 'application/x-www-form-urlencoded' }, body: new URLSearchParams({ name: 'Jeffery Test', role: 'member', active: 'yes', password: 'set by the owner' }) });
    ok(r.status === 303 && !(await db()).signatures[id('jeffery')], 'a password set by someone else removes the signature'); ok((await db()).notifications.some(x => x.user_email === 'jeffery@example.com' && /Elvis set your password/.test(x.body)), 'and Jeffery is told who did it');
    ok((await db()).signatures[id('elvis')], 'Elvis’s stays');
    // An ordinary edit keeps it; so does changing your own password
    await fetch(BASE + '/admin/settings/password', { method: 'POST', redirect: 'manual', headers: { Cookie: E, Origin: BASE, 'Content-Type': 'application/x-www-form-urlencoded' }, body: new URLSearchParams({ current: PW.elvis, password: 'a new long password', password2: 'a new long password' }) });
    ok((await db()).signatures[id('elvis')], 'changing your own password keeps it'); const E2 = await login('elvis', 'a new long password'); ok((await save(E2, { kind: 'typed', text: 'Elvis Test', hand: 'saint' }, 'a new long password')).ok, 'change it'); ok((await db()).signature_log.some(x => x.what === 'changed'), 'change is in the record');
    ok((await post(E2, { do: 'remove' })).ok && !(await db()).signatures[id('elvis')], 'remove it'); ok((await db()).signature_log.every(x => !/strokes|v1\./.test(JSON.stringify(x))), 'the record holds no signature');
    for (let i = 0; i < 9; i++) r = await save(M, { kind: 'drawn', strokes: wave() }, 'nope'); ok(r.status === 429, 'too many wrong passwords: wait');
    // Found in review, December 25
    const form = (c, p, o) => fetch(BASE + p, { method: 'POST', redirect: 'manual', headers: { Cookie: c, Origin: BASE, 'Content-Type': 'application/x-www-form-urlencoded' }, body: new URLSearchParams(o) });
    const cookie = x => (x.headers.get('set-cookie') || '').split(';')[0], told = async (who, re) => (await db()).notifications.some(x => x.user_email === who + '@example.com' && re.test(x.title + ' ' + x.body));
    await form(K, '/admin/settings/profile', { name: 'Mishel Kofi', title: '', sig_style: 'full' });
    ok((await save(K, { kind: 'drawn', strokes: wave() }, PW.kofi)).status === 403 && !(await (await get('/admin/signature', J)).text()).includes('Kofi'), 'renaming yourself doesn’t make you a director');
    ok((await form(E2, '/admin/team/' + id('elvis'), { name: 'Elvis Test', role: 'owner', active: 'yes', password: 'a stolen session' })).headers.get('location').includes('error='), 'the Team page doesn’t set your own password'); ok(!!(await login('elvis', 'a new long password')), 'and the old one still works');
    ok((await save(E2, { kind: 'drawn', strokes: wave() }, '  a new long password ')).ok, 'spaces around the password are fine, as when signing in');
    ok((await save(E2, { kind: 'typed', text: { a: 1 }, hand: 'saint' }, 'a new long password')).status === 422 && (await save(E2, { kind: 'drawn', strokes: wave() }, { a: 1 })).status === 401, 'odd values are refused, not a crash');
    // An emailed sign-in link opens the portal but not the signature page
    const link = async who => { const u = (await db()).users.find(x => x.email === who + '@example.com'); return cookie(await form('', '/admin/link', { t: sign({ ml: u.email, v: require('crypto').createHash('sha256').update(u.hash).digest('hex').slice(0, 10), n: Math.random().toString(16), exp: Date.now() + 60e3 }) })); };
    const EL = await link('elvis'); ok(EL && (await get('/admin', EL)).status === 200, 'an emailed link signs you in'); t = await (await get('/admin/signature', EL)).text();
    ok(t.includes('type your password to open this page') && !t.includes('sg-data') && !/<path d="M[^"]{400,}"/.test(t), 'but doesn’t show the signature'); ok((await save(EL, { kind: 'drawn', strokes: wave() }, 'a new long password')).status === 403 && (await post(EL, { do: 'remove' })).status === 403, 'or change it');
    ok(!cookie(await form(EL, '/admin/signature/open', { password: 'wrong one here' })), 'a wrong password keeps it shut'); const EO = cookie(await form(EL, '/admin/signature/open', { password: 'a new long password' })); ok(EO && (await (await get('/admin/signature', EO)).text()).includes('id="sg-data"'), 'your password opens it');
    // Moving a director's alerts, and a reset when nothing is saved yet
    const edit = (who, o) => form(E2, '/admin/team/' + id(who), { name: who[0].toUpperCase() + who.slice(1) + ' Test', role: 'member', active: 'yes', ...o });
    await edit('mishel', { mailbox: 'new-place@example.com' }); ok(await told('mishel', /go somewhere else.*Elvis changed the address/), 'a moved mailbox is announced'); ok(/mail:not-sent\] to=mishel@example\.com subject="Your portal emails now go somewhere else"/.test(out), 'and the old address hears it');
    await edit('mishel', { password: 'set for mishel now' }); ok(await told('mishel', /Someone set your portal password/) && (await db()).signature_log.some(x => x.user_id === id('mishel') && x.what === 'password'), 'a reset is announced even with nothing saved');
    // The owner decides who signs, and everyone hears
    ok((await db()).settings.signers.length === 3, 'three accounts are on the list'); await edit('jeffery', { signs_shown: '1' }); ok((await db()).settings.signers.length === 2 && await told('mishel', /Jeffery no longer signs/), 'taken off the list, and the others hear'); ok(!(await (await get('/admin/signature', E2)).text()).includes('<b>Jeffery</b>'), 'no longer shown as a signer'); await edit('jeffery', { signs_shown: '1', signs: 'yes' }); ok((await db()).settings.signers.length === 3, 'and put back');
    // Guessing in My settings is limited too
    let last; for (let i = 0; i < 9; i++) last = await form(K, '/admin/settings/password', { current: 'guess ' + i, password: 'x'.repeat(12), password2: 'x'.repeat(12) }); ok(/Too%20many/.test(last.headers.get('location')), 'password guessing in My settings is limited');
    // If the signature can't be removed, the password doesn't change
    if (PG) { const c = await pool.connect(); await c.query('BEGIN; LOCK TABLE signatures IN ACCESS EXCLUSIVE MODE'); const x = form(E2, '/admin/team/' + id('jeffery'), { name: 'Jeffery Test', role: 'member', active: 'yes', password: 'while it is locked' }); const y = await x; await c.query('ROLLBACK'); c.release(); ok(/error=Nothing/.test(y.headers.get('location')) && !(await login('jeffery', 'while it is locked')), 'can’t remove the signature: the password stays too'); }
    // The ink itself
    const a = INK.drawn(INK.clean(wave())); ok(/^[MQaZ0-9 .\-]+$/.test(a.d) && a.d.length < 40000, 'ink is numbers only'); ok(INK.drawn(INK.clean(wave())).d === a.d, 'same strokes, same ink');
  } finally { srv.kill(); try { fs.unlinkSync(dataFile); } catch {} if (pool) await pool.end().catch(() => {}); }
  console.log(fails ? `\n${fails} of ${n} FAILED` : `Signatures${PG ? ' (PostgreSQL)' : ''}: ALL ${n} PASSED`); process.exit(fails ? 1 : 0);
})();

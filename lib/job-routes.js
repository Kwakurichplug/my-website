'use strict';
// What happens when somebody opens or taps something under /admin/jobs. server.js hands it all over.
const J = require('./jobs');
const T = require('./team');
const sec = require('./security');
const V = require('../views/jobs');

const str = (v, max = 300) => String(Array.isArray(v) ? v[0] : v ?? '').trim().slice(0, max);
const ONE = /^\/admin\/jobs\/([a-f0-9]{24})(?:\/(edit|photo|delete))?$/;
const none = (o) => o.sendHtml(o.req, o.res, V.gone(o.user), 404, o.nc);

async function get(o) {
  const { req, res, p, q, user, nc, sendHtml, send, redirect } = o;
  if (!J.canOpen(user)) return redirect(res, '/admin');
  if (!J.ready()) return send(req, res, 503, 'The portal is starting. Please try again in a minute.', 'text/plain; charset=utf-8', nc);
  const flash = str(q.flash), error = str(q.error);
  const pic = p.match(/^\/admin\/jobs\/photo\/([a-f0-9]{24})$/);
  if (pic) {
    const x = await J.open(user, pic[1]); if (!x) return send(req, res, 404, 'Not found', 'text/plain; charset=utf-8', nc);
    return send(req, res, 200, x.data, 'image/jpeg', { ...nc, 'Cache-Control': 'private, no-store', 'Content-Disposition': 'inline; filename="photo.jpg"', 'Content-Security-Policy': "default-src 'none'; sandbox" });
  }
  if (p === '/admin/jobs') {
    const jobs = await J.mine(user);
    // Somebody with one job and nothing else goes straight to it.
    if (T.isHelper(user) && jobs.length === 1) return redirect(res, `/admin/jobs/${jobs[0].id}${user.hello ? '?hello=1' : ''}`);
    return sendHtml(req, res, V.list({ user, jobs, flash, error }), 200, nc);
  }
  if (p === '/admin/jobs/new') return J.isDirector(user) ? sendHtml(req, res, V.make({ user, kind: str(q.kind, 40), values: {}, error }), 200, nc) : redirect(res, '/admin/jobs');
  const m = p.match(ONE), raw = m && await J.get(m[1]); if (!raw || !J.sees(user, raw)) return none(o);
  if (m[2] === 'edit') return T.isMain(user) ? sendHtml(req, res, V.edit({ user, j: J.look(raw), flash, error }), 200, nc) : redirect(res, '/admin/jobs/' + raw.id);
  if (m[2]) return none(o);
  return sendHtml(req, res, V.show({ user, j: J.look(raw), flash, error }), 200, nc);
}

async function post(o) {
  const { req, res, p, q, user, nc, sendHtml, send, redirect, readBody, readRaw } = o, json = (code, x) => send(req, res, code, JSON.stringify(x), 'application/json; charset=utf-8', nc);
  if (!J.canOpen(user) || !J.ready()) return redirect(res, '/admin');
  if (!sec.rateLimit('jobs:' + user.email, 600, 36e5)) return send(req, res, 429, 'That’s a lot in one hour. Please try again a little later.', 'text/plain; charset=utf-8', nc);
  const to = (path, k, t) => redirect(res, `${path}${t ? `?${k}=${encodeURIComponent(t)}` : ''}`);
  if (p === '/admin/jobs/new') {
    const b = await readBody(req, 64 * 1024);
    try { const j = await J.create(user, b); return to('/admin/jobs/' + j.id, 'flash', 'The job is ready.'); }
    catch (e) { if (!(e instanceof J.Say)) throw e; return J.isDirector(user) ? sendHtml(req, res, V.make({ user, kind: str(b.kind, 40), values: b, error: e.message }), 422, nc) : redirect(res, '/admin/jobs'); }
  }
  const m = p.match(ONE);
  // A photo comes as the picture itself, already made small on the phone.
  if (m && m[2] === 'photo') {
    if (String(req.headers['content-type'] || '') !== 'image/jpeg') return json(415, { error: 'That picture can’t be read. Please take it again.' });
    let buf; try { buf = await readRaw(req, J.PHOTO_MAX); } catch { return json(413, { error: 'That picture is too big.' }); }
    const raw = await J.get(m[1]); if (!raw || !J.sees(user, raw)) return json(404, { error: 'That job isn’t here.' });
    try { return json(200, await J.photo(user, raw, str(q.step, 40), buf)); } catch (e) { if (e instanceof J.Say) return json(422, { error: e.message }); throw e; }
  }
  const b = await readBody(req, 64 * 1024), raw = m && await J.get(m[1]); if (!raw || !J.sees(user, raw)) return none(o);
  const here = '/admin/jobs/' + raw.id;
  try {
    if (m[2] === 'edit') return to(here, 'flash', await J.edit(user, raw, b));
    if (m[2] === 'delete') { if (b.sure !== '1') return to(here + '/edit', 'error', 'Please tick that the job and its photos can go.'); await J.remove(user, raw); return to('/admin/jobs', 'flash', 'The job and its photos are deleted.'); }
    const t = await J.act(user, raw, b); return t ? to(here, 'flash', t) : to(here, 'error', 'That didn’t work. Please try again.');
  } catch (e) { if (e instanceof J.Say) return to(m[2] === 'edit' || m[2] === 'delete' ? here + '/edit' : here, 'error', e.message); throw e; }
}
module.exports = { get, post };

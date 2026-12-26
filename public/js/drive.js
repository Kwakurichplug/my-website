/* The form on /drive: three short steps. Nothing leaves the phone before the last button. */
(function () {
  'use strict';
  var stop = document.getElementById('dr-pause'), pic = document.querySelector('.dr-pic');
  if (stop && pic) { stop.hidden = !!(window.matchMedia && matchMedia('(prefers-reduced-motion:reduce)').matches); stop.onclick = function () { stop.textContent = pic.classList.toggle('still') ? 'Play' : 'Pause'; }; }
  var form = document.getElementById('dr-form'); if (!form) return;
  var $ = function (s, r) { return (r || document).querySelector(s); }, $$ = function (s, r) { return Array.prototype.slice.call((r || document).querySelectorAll(s)); };
  var steps = $$('[data-step]', form), at = 1, busy = false, preview = form.hasAttribute('data-preview');
  var NAMES = ['about you', 'your experience', 'your times'];
  var nonce = window.crypto && crypto.randomUUID ? crypto.randomUUID() : String(Date.now()) + '-' + Math.random().toString(36).slice(2) + Math.random().toString(36).slice(2);
  var val = function (n) { var e = $('[name="' + n + '"]:checked', form); return e ? e.value : ''; }, many = function (n) { return $$('[name="' + n + '"]:checked', form).map(function (e) { return e.value; }); };
  var box = function (n) { return $('[data-f="' + n + '"]', form); };
  function clear(n) { var b = box(n); if (!b) return; b.classList.remove('err'); var m = $('.error-msg', b); if (m) m.remove(); $$('[data-was]', b).forEach(function (i) { var w = i.getAttribute('data-was'); if (w) i.setAttribute('aria-describedby', w); else i.removeAttribute('aria-describedby'); i.removeAttribute('data-was'); i.removeAttribute('aria-invalid'); }); }
  function bad(n, words) {
    clear(n); var b = box(n); if (!b) return null; b.classList.add('err');
    var p = document.createElement('p'); p.className = 'error-msg'; p.id = n + '-err'; p.textContent = words; b.appendChild(p);
    var i = $('input,textarea', b), w = i.getAttribute('aria-describedby') || ''; i.setAttribute('data-was', w); i.setAttribute('aria-describedby', p.id + (w ? ' ' + w : '')); if (i.type !== 'radio') i.setAttribute('aria-invalid', 'true');
    return b;
  }
  function look(b) { if (!b) return; b.scrollIntoView({ block: 'center' }); var i = $('input,textarea', b); if (i) i.focus({ preventScroll: true }); }
  function go(n) {
    at = n; steps.forEach(function (s) { s.hidden = +s.getAttribute('data-step') !== n; });
    $$('.progress span', form).forEach(function (b, i) { b.className = i < n ? 'on' : ''; });
    $('#dr-where').textContent = 'Step ' + n + ' of 3: ' + NAMES[n - 1]; $('#dr-back').hidden = n === 1; $('#dr-go').textContent = n === 3 ? 'Send my application' : 'Next'; note('');
  }
  function note(t, bad) { var n = $('#dr-note'); n.className = 'notice ' + (bad ? 'bad' : 'dr-shut'); n.textContent = t; n.hidden = !t; }
  function phoneOk(v) { var d = v.replace(/\D/g, ''); return v.trim().charAt(0) === '+' ? d.length >= 8 && d.length <= 15 : d.length === 10 || (d.length === 11 && d.charAt(0) === '1'); }
  function check(n) {
    var w = [], v = function (id) { return $('#dr-' + id).value.trim(); };
    if (n === 1) {
      if (v('name').length < 2) w.push(bad('name', 'Please add your name.'));
      if (!phoneOk(v('phone'))) w.push(bad('phone', 'Please add a phone number with 10 digits.'));
      if (!/^[^\s@]+@[^\s@]+\.[a-z]{2,}$/i.test(v('email'))) w.push(bad('email', 'Please add an email address, like name@example.com.'));
      if (!val('area')) w.push(bad('area', 'Pick the closest one.'));
    }
    if (n === 2) {
      ['exp', 'lic', 'car', 'adult', 'work', 'idok'].forEach(function (k) { if (!val(k)) w.push(bad(k, 'Pick one.')); });
      if (val('adult') === 'No') w.push(bad('adult', 'This job is for people 18 and over.'));
    }
    if (n === 3) {
      if (!many('times').length) w.push(bad('times', 'Tap at least one time.'));
      if (!$('#dr-consent').checked) w.push(bad('consent', 'Please tick this, so the hiring team can answer you.'));
    }
    w = w.filter(Boolean); look(w[0]); return !w.length;
  }
  function experience() { box('services').hidden = !val('exp') || val('exp') === 'none'; }
  form.addEventListener('change', function (e) { var b = e.target.closest('[data-f]'); if (b) clear(b.getAttribute('data-f')); if (e.target.name === 'exp') experience(); });
  form.addEventListener('input', function (e) { var b = e.target.closest('[data-f]'); if (b) clear(b.getAttribute('data-f')); });
  $('#dr-back').addEventListener('click', function () { if (!busy) { go(at - 1); form.scrollIntoView({ block: 'start' }); $('#dr-where').focus({ preventScroll: true }); } });
  function done() {
    var first = $('#dr-name').value.trim().split(/\s+/)[0]; $('#dr-thanks').textContent = first.length < 20 ? 'Your application is in, ' + first : 'Your application is in';
    $('#dr-steps').hidden = true; $('#dr-done').hidden = false; $('#dr-done').scrollIntoView({ block: 'center' }); $('#dr-thanks').focus({ preventScroll: true });
    try { if (window.gtag) window.gtag('event', 'driver_application'); } catch (e) { /* no counter */ }
  }
  function wait(on) { busy = on; var b = $('#dr-go'); b.disabled = on; b.setAttribute('aria-busy', on ? 'true' : 'false'); b.textContent = on ? 'Sending…' : 'Send my application'; $('#dr-back').disabled = on; }
  form.addEventListener('submit', function (e) {
    e.preventDefault(); if (busy || !check(at)) return;
    if (at < 3) { go(at + 1); form.scrollIntoView({ block: 'start' }); $('#dr-where').focus({ preventScroll: true }); return; }
    if (preview) return done();
    var d = { nonce: nonce, form_started: +form.getAttribute('data-started'), dr_leave: $('[name=dr_leave]', form).value, src: form.getAttribute('data-src') || '', name: $('#dr-name').value, phone: $('#dr-phone').value, email: $('#dr-email').value.trim(), note: $('#dr-more').value, area: val('area'), exp: val('exp'), services: many('services'), times: many('times'), consent: $('#dr-consent').checked };
    ['lic', 'car', 'adult', 'work', 'idok'].forEach(function (k) { d[k] = val(k); });
    wait(true); note('');
    var slow = setTimeout(function () { note('Still sending. Keep this page open.'); }, 6000), stop = window.AbortController ? new AbortController() : null, end = setTimeout(function () { if (stop) stop.abort(); }, 45000);
    fetch(form.getAttribute('action'), { method: 'POST', headers: { 'Content-Type': 'application/json', Accept: 'application/json' }, body: JSON.stringify(d), signal: stop ? stop.signal : undefined })
      .then(function (r) { return r.json().catch(function () { return {}; }).then(function (b) { return { code: r.status, b: b }; }); })
      .then(function (r) {
        if (r.code === 200 && r.b.ok) return done();
        wait(false); $('[name=dr_leave]', form).value = '';
        if (r.code === 422 && r.b.errors) { var k = Object.keys(r.b.errors), s = steps.find(function (x) { return $('[data-f="' + k[0] + '"]', x); }); if (s) go(+s.getAttribute('data-step')); look(k.map(function (n) { return bad(n, r.b.errors[n]); })[0]); return; }
        note(r.code === 423 ? 'Applications closed a moment ago, so this one wasn’t sent.' : r.code === 429 ? 'Too many applications came from this connection. Try again in an hour.' : 'That didn’t go through, and your answers are still here. Press Send once more.', true);
      })
      .catch(function () { wait(false); note('The connection dropped, so we can’t tell if that went through. Your answers are still here. Press Send again: it only counts once.', true); })
      .then(function () { clearTimeout(slow); clearTimeout(end); });
  });
  experience(); go(1);
})();

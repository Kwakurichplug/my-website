(function () {
  'use strict';
  document.documentElement.classList.add('js');
  var root = document.querySelector('.st'); if (!root) return;
  var $ = function (s, r) { return (r || root).querySelector(s); }, $$ = function (s, r) { return Array.prototype.slice.call((r || root).querySelectorAll(s)); };
  var PREVIEW = !!window.MJ_PREVIEW, still = matchMedia('(prefers-reduced-motion:reduce)').matches;

  // ---- the hundred boxes: one tick at a time, arrow keys move between them ----
  var grid = $('#st-grid'), said = $('#st-said'), boxes = grid ? $$('button', grid) : [];
  function tick(b) {
    var was = b.getAttribute('aria-pressed') === 'true';
    boxes.forEach(function (x) { x.setAttribute('aria-pressed', 'false'); x.tabIndex = -1; });
    b.tabIndex = 0; if (was) { said.textContent = 'Tap one. See how it feels.'; return; }
    b.setAttribute('aria-pressed', 'true'); said.textContent = 'Kiosk ' + (boxes.indexOf(b) + 1) + '. Now go and earn it.';
  }
  if (grid) {
    grid.addEventListener('click', function (e) { var b = e.target.closest('button'); if (b) tick(b); });
    grid.addEventListener('keydown', function (e) {
      var i = boxes.indexOf(document.activeElement), d = { ArrowRight: 1, ArrowLeft: -1, ArrowDown: 10, ArrowUp: -10 }[e.key];
      if (i < 0 || !d || !boxes[i + d]) return; e.preventDefault(); boxes[i].tabIndex = -1; boxes[i + d].tabIndex = 0; boxes[i + d].focus();
    });
  }

  // ---- arrows beside the pictures, on a computer ----
  var row = $('.st-tiles'), arrows = $('.st-arrows');
  if (row && arrows) {
    var upd = function () { arrows.hidden = row.scrollWidth - row.clientWidth < 40 || !matchMedia('(hover:hover) and (min-width:700px)').matches; $$('button', arrows).forEach(function (b) { b.disabled = b.getAttribute('data-go') < 0 ? row.scrollLeft < 8 : row.scrollLeft > row.scrollWidth - row.clientWidth - 8; }); };
    arrows.addEventListener('click', function (e) { var b = e.target.closest('button'); if (b) row.scrollBy({ left: b.getAttribute('data-go') * row.clientWidth * .7, behavior: still ? 'auto' : 'smooth' }); });
    row.addEventListener('scroll', upd, { passive: true }); addEventListener('resize', upd); upd();
  }

  // ---- real pictures: made small here, so they go through on slow data, and nothing about the place or the phone goes with them ----
  var SIDE = 1400, MAX = 600 * 1024, pick = $('.st-pick'), pics = [], left = pick ? +pick.getAttribute('data-left') : 0, adding = 0;
  function small(file) {
    return new Promise(function (ok, no) {
      var bad = function () { no(new Error('That picture can’t be read. Please try another one.')); };
      if (file.size > 40 * 1024 * 1024) return no(new Error('That picture is too big.'));
      var r = new FileReader(); r.onerror = bad;
      r.onload = function () {
        var im = new Image(); im.onerror = bad;
        im.onload = function () {
          var k = Math.min(1, SIDE / Math.max(im.naturalWidth, im.naturalHeight)), c = document.createElement('canvas'), g = c.getContext('2d'), q = .82;
          c.width = Math.max(1, Math.round(im.naturalWidth * k)); c.height = Math.max(1, Math.round(im.naturalHeight * k)); g.fillStyle = '#fff'; g.fillRect(0, 0, c.width, c.height); g.drawImage(im, 0, 0, c.width, c.height);
          (function go() { c.toBlob(function (b) { if (!b) return bad(); if (b.size > MAX && q > .4) { q -= .14; return go(); } ok({ blob: b, url: c.toDataURL('image/jpeg', .4) }); }, 'image/jpeg', q); })();
        };
        im.src = r.result;
      };
      r.readAsDataURL(file);
    });
  }
  function drawPics(words) {
    var ul = $('.st-thumbs', pick), add = $('.st-add', pick); ul.textContent = '';
    pics.forEach(function (p, i) {
      var li = document.createElement('li'), im = document.createElement('img'), b = document.createElement('button');
      im.src = p.url; im.alt = 'Picture ' + (i + 1); b.type = 'button'; b.textContent = '×'; b.setAttribute('aria-label', 'Take out picture ' + (i + 1));
      b.addEventListener('click', function () { pics.splice(pics.indexOf(p), 1); drawPics(); $('input', add).focus(); }); li.appendChild(im); li.appendChild(b); ul.appendChild(li);
    });
    add.hidden = pics.length >= left; $('span', add).textContent = pics.length ? 'Add another' : 'Add pictures'; $('.st-pickmsg', pick).textContent = words || (pics.length ? pics.length + ' of ' + left + '.' : '');
    var s = $('#st-send'); if (s) s.hidden = !pics.length;
  }
  if (pick) $('input', pick).addEventListener('change', function () {
    var input = this, files = Array.prototype.slice.call(input.files || []), over = files.length > left - pics.length, words = over ? left + ' is the most we can take.' : ''; files = files.slice(0, left - pics.length); if (!files.length) return;
    adding++; $('.st-pickmsg', pick).textContent = 'Getting it ready…';
    files.reduce(function (p, f) { return p.then(function () { return small(f).then(function (x) { if (pics.length < left) pics.push(x); }, function (e) { words = e.message; }); }); }, Promise.resolve()).then(function () { adding--; input.value = ''; drawPics(words); });
  });
  // One after the other, each with a second try. Gives back how many didn't go through, and why.
  function sendPics(pass, say) {
    var missed = 0, why = '', all = pics.length;
    var one = function (p, again) {
      return fetch('/100/me/photo', { method: 'POST', credentials: 'same-origin', headers: pass ? { 'Content-Type': 'image/jpeg', 'X-Pass': pass } : { 'Content-Type': 'image/jpeg' }, body: p.blob })
        .then(function (r) { return r.json().catch(function () { return {}; }).then(function (j) { if (r.ok) return; if (r.status >= 500 && r.status !== 507 && !again) return one(p, true); missed++; why = j.message || why; }); }, function () { if (!again) return new Promise(function (ok) { setTimeout(ok, 1500); }).then(function () { return one(p, true); }); missed++; });
    };
    return pics.reduce(function (q, p, i) { return q.then(function () { say('Sending picture ' + (i + 1) + ' of ' + all + '…'); return one(p); }); }, Promise.resolve()).then(function () { return { missed: missed, why: why }; });
  }
  var later = $('#st-send');
  if (later) later.addEventListener('click', function () {
    var msg = $('.st-pickmsg', pick); later.disabled = true;
    sendPics('', function (w) { msg.textContent = w; }).then(function (x) { if (!x.missed) return location.reload(); later.disabled = false; pics = []; drawPics(x.why || 'Not every picture went through. Please add them again.'); });
  });
  // The next empty link shows once the one before it is filled in.
  var links = $$('[name=link]'); links.forEach(function (i, n) { i.addEventListener('input', function () { if (i.value.trim() && links[n + 1]) links[n + 1].hidden = false; }); });

  // ---- the form ----
  var form = $('#st-form'); if (!form) return;
  var status = $('.form-status', form), steps = $$('.st-step', form), at = 1, back = $('#st-back'), go = $('#st-go'), busy = false;
  var val = function (n) { var r = $('[name="' + n + '"]:checked', form); if (r) return r.value; var i = $('[name="' + n + '"]', form); return !i || /radio|checkbox/.test(i.type) ? '' : i.value.trim(); };
  var EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;
  form.addEventListener('change', function (e) { clear(e.target); });
  form.addEventListener('input', function (e) { clear(e.target); });
  function clear(el) { var f = el.closest('.field'); if (f && f.classList.contains('err')) { f.classList.remove('err'); var m = $('.error-msg', f); if (m) m.remove(); $$('[aria-invalid]', f).forEach(function (i) { i.removeAttribute('aria-invalid'); }); } if (status.textContent) status.textContent = ''; }
  function wrong(k, words) {
    var f = $('[data-f="' + k + '"]', form); if (!f) { status.textContent = words; return null; }
    f.classList.add('err'); var m = $('.error-msg', f); if (!m) { m = document.createElement('p'); m.className = 'error-msg'; m.id = 'st-e-' + k; f.appendChild(m); } m.textContent = words;
    var i = $('input,textarea', f); if (i) { i.setAttribute('aria-invalid', 'true'); var d = (i.getAttribute('aria-describedby') || '').split(' ').filter(function (x) { return x && x !== m.id; }); i.setAttribute('aria-describedby', d.concat(m.id).join(' ')); } return i;
  }
  var CHECK = {
    name: function () { return val('name').length < 2 && 'Your name, please.'; },
    place: function () { return val('place').length < 3 && 'Your town, please.'; },
    fits: function () { return !val('fits') && 'This one is for people aged 18 to 25 who live in Ghana.'; },
    email: function () { return !EMAIL.test(val('email')) && 'That email doesn’t look right.'; },
    talent: function () { return !val('talent') && val('work').length < 2 && 'Tap one, or type your own.'; },
    idea: function () { return val('idea').length < 20 && 'Tell us a little more. Two lines is plenty.'; },
    sofar: function () { return !val('sofar') && 'Please pick one.'; },
    link: function () { return links.some(function (i) { var v = i.value.trim(); return v && !/^https?:\/\/[^\s.]+\.\S+$/.test(v); }) && 'Start each link with https://, or leave it empty.'; },
    photos: function () { return adding > 0 && 'One moment. Your pictures are still getting ready.'; },
    terms: function () { return !val('terms') && 'Please read the terms and tick this.'; }
  };
  function check(scope) {
    var first = null;
    $$('[data-f]', scope).forEach(function (f) { var k = f.getAttribute('data-f'), w = CHECK[k] && CHECK[k](); if (w) { var i = wrong(k, w); first = first || i; } });
    if (first) first.focus(); return !first;
  }
  function show(n, quiet) {
    at = n; steps.forEach(function (s) { s.hidden = +s.getAttribute('data-step') !== n; });
    $$('.st-bar i', form).forEach(function (b, i) { b.classList.toggle('on', i < n); });
    $('#st-where').textContent = 'Step ' + n + ' of ' + steps.length + ': ' + ['you', 'your talent', 'your answer'][n - 1];
    back.hidden = n === 1; go.textContent = n === steps.length ? 'Send it' : 'Next';
    if (!quiet) { $('#st-where').focus({ preventScroll: true }); var y = form.getBoundingClientRect().top + scrollY - 100; scrollTo({ top: y, behavior: still ? 'auto' : 'smooth' }); }
  }
  if (steps.length) { show(1, true); back.addEventListener('click', function () { show(at - 1); }); }
  function done(missed) {
    var d = $('#st-done'), m = $('#st-missed'); if (m && missed) { m.textContent = missed; m.hidden = false; } form.hidden = true; d.hidden = false;
    $('h3', d).focus({ preventScroll: true }); d.scrollIntoView({ block: 'center', behavior: still ? 'auto' : 'smooth' });
  }
  form.addEventListener('submit', function (e) {
    e.preventDefault(); if (busy) return;
    if (!check(steps.length ? steps[at - 1] : form)) return;
    if (steps.length && at < steps.length) return show(at + 1);
    if (PREVIEW) return done();
    var b = {}; new FormData(form).forEach(function (v, k) { b[k] = k in b ? [].concat(b[k], v) : v; });
    var btn = $('[type=submit]', form); busy = true; btn.disabled = true; status.textContent = '';
    fetch('/api/starts', { method: 'POST', headers: { 'Content-Type': 'application/json', Accept: 'application/json' }, body: JSON.stringify(b) })
      .then(function (r) { return r.json().catch(function () { return {}; }).then(function (j) { return { r: r, j: j }; }); })
      .then(function (x) {
        if (x.r.ok) {
          if (!pics.length) return done();
          if (!x.j.pass) return done('We already had this application, so the pictures weren’t added. Open the link in your email to add them.');
          return sendPics(x.j.pass, function (w) { status.textContent = w; }).then(function (s) { status.textContent = ''; done(s.missed ? (s.missed === 1 ? 'One picture' : s.missed + ' pictures') + ' didn’t go through. Open the link in your email to add ' + (s.missed === 1 ? 'it' : 'them') + ' again.' : ''); });
        }
        if (x.j.errors) { var f = null, bad = null; Object.keys(x.j.errors).forEach(function (k) { var i = wrong(k, x.j.errors[k]); if (i && !f) { f = i; bad = i.closest('.st-step'); } }); if (bad) show(+bad.getAttribute('data-step')); if (f) f.focus(); return; }
        if (x.r.status === 409) { var trap = $('[name=website_url]', form); if (trap) trap.value = ''; status.textContent = 'Nearly there. Please press the button once more.'; return; }
        status.textContent = x.j.message || 'That didn’t go through. Please try again in a minute.';
      })
      .catch(function () { status.textContent = 'No connection. Check your internet and try again. Nothing was lost.'; })
      .then(function () { busy = false; btn.disabled = false; });
  });
})();

/* My signature: draw or type, see it on a letter, save it with your own password. */
(function () {
  'use strict';
  var $ = function (i) { return document.getElementById(i); }, root = $('sg'); if (!root || !window.Ink) return;
  var pad = $('sg-p-draw'), live = $('sg-live'), form = $('sg-form'), saved = $('sg-saved'), letter = $('sg-on-letter'), show = $('sg-show');
  var strokes = [], cur = null, t0 = 0, mode = 'draw', hands = null, hand = 'saint', timer = 0, busy = false;
  var still = window.matchMedia && matchMedia('(prefers-reduced-motion:reduce)').matches;
  var before = letter.innerHTML; // what the sample letter showed before editing

  function ink(s) { return s ? '<svg class="sg-ink" viewBox="' + s.box.join(' ') + '" preserveAspectRatio="xMinYMax meet" aria-hidden="true"><path d="' + s.d + '"/></svg>' : ''; }
  function put(el, s) { el.innerHTML = ink(s); }
  // Units: the pad is always 200 high, whatever the screen.
  function unit() { return Ink.PAD_H / (pad.clientHeight || 184); }
  function size() { var k = unit(); $('sg-pad').setAttribute('viewBox', '0 0 ' + Math.round((pad.clientWidth || 320) * k) + ' ' + Ink.PAD_H); }
  function point(e) { var r = pad.getBoundingClientRect(), k = unit(); return [Math.max(-20, Math.min(1400, (e.clientX - r.left) * k)), Math.max(-20, Math.min(220, (e.clientY - r.top) * k)), Math.max(0, Math.round(e.timeStamp - t0))]; }
  function paint() {
    live.setAttribute('d', strokes.length ? Ink.drawn(strokes).d : '');
    pad.classList.toggle('inked', strokes.length > 0); $('sg-undo').disabled = $('sg-clear').disabled = !strokes.length;
  }
  function sample() { var s = shape(); if (s) put(letter, s); else letter.innerHTML = before; }
  function shape() { if (mode === 'type') return hands ? Ink.typed($('sg-text').value, hands[hand]) : null; return strokes.length ? Ink.drawn(strokes) : null; }

  pad.addEventListener('pointerdown', function (e) {
    if (e.target.closest('button') || (e.button && e.button !== 0) || cur) return;
    e.preventDefault(); if (!strokes.length) t0 = e.timeStamp; size(); err('');
    cur = [point(e)]; strokes.push(cur); cur.id = e.pointerId; pad.classList.add('on');
    try { pad.setPointerCapture(e.pointerId); } catch (x) {} paint();
  });
  pad.addEventListener('pointermove', function (e) {
    if (!cur || e.pointerId !== cur.id) return; e.preventDefault();
    var all = e.getCoalescedEvents ? e.getCoalescedEvents() : []; if (!all.length) all = [e];
    all.forEach(function (x) { var p = point(x), q = cur[cur.length - 1]; if (Math.hypot(p[0] - q[0], p[1] - q[1]) > 0.8) cur.push(p); });
    if (!timer) timer = requestAnimationFrame(function () { timer = 0; paint(); });
  });
  function lift(e) { if (!cur || (e && e.pointerId !== cur.id)) return; cur = null; pad.classList.remove('on'); paint(); sample(); }
  ['pointerup', 'pointercancel', 'lostpointercapture'].forEach(function (n) { pad.addEventListener(n, lift); });
  // iPhones scroll the page under the finger unless this is stopped too.
  pad.addEventListener('touchmove', function (e) { if (cur) e.preventDefault(); }, { passive: false });
  $('sg-undo').onclick = function () { strokes.pop(); paint(); sample(); };
  $('sg-clear').onclick = function () { strokes = []; paint(); sample(); say('Cleared'); };
  window.addEventListener('resize', size); size();

  // ---------- typed ----------
  function tab(to) {
    mode = to; var d = to === 'draw', a = $('sg-t-draw'), b = $('sg-t-type');
    a.setAttribute('aria-selected', d); b.setAttribute('aria-selected', !d); a.tabIndex = d ? 0 : -1; b.tabIndex = d ? -1 : 0;
    pad.hidden = !d; $('sg-p-type').hidden = d; $('sg-turn').hidden = !d; err('');
    if (!d && !hands) { $('sg-hands').innerHTML = '<p>Getting the styles…</p>'; fetch(root.dataset.hands).then(function (r) { if (!r.ok) throw 0; return r.json(); }).then(function (j) { hands = j; list(); sample(); }).catch(function () { $('sg-hands').innerHTML = '<p>The styles didn’t load. Please try again, or draw it.</p>'; }); }
    else if (!d) list(); size(); sample();
  }
  function list() {
    var v = $('sg-text').value.trim() || ' ';
    $('sg-hands').innerHTML = Object.keys(hands).map(function (k) { return '<button type="button" role="radio" aria-checked="' + (k === hand) + '" data-h="' + k + '" aria-label="' + hands[k].label + '">' + ink(Ink.typed(v, hands[k])) + '</button>'; }).join('');
  }
  $('sg-t-draw').onclick = function () { tab('draw'); }; $('sg-t-type').onclick = function () { tab('type'); };
  document.querySelector('.sg-tabs').addEventListener('keydown', function (e) { if (e.key === 'ArrowRight' || e.key === 'ArrowLeft') { tab(mode === 'draw' ? 'type' : 'draw'); $(mode === 'draw' ? 'sg-t-draw' : 'sg-t-type').focus(); } });
  $('sg-text').addEventListener('input', function () { if (hands) { list(); sample(); } });
  $('sg-hands').addEventListener('click', function (e) { var b = e.target.closest('[data-h]'); if (b) { hand = b.dataset.h; list(); sample(); $('sg-hands').querySelector('[aria-checked=true]').focus(); } });

  // ---------- save, change, remove ----------
  function say(t) { $('sg-say').textContent = t; }
  function err(t, el) { var e = $('sg-err'); e.textContent = t; e.hidden = !t; if (t && el) el.focus(); }
  $('sg-eye').onclick = function () { var i = $('sg-pw'), s = i.type === 'password'; i.type = s ? 'text' : 'password'; this.textContent = s ? 'Hide' : 'Show'; this.setAttribute('aria-pressed', s); };
  // The signature writes itself onto the paper, the way it was signed.
  function replay(el, s) {
    if (still || !s.length) return put(el, Ink.drawn(s));
    var all = [], full = Ink.drawn(s), a = null, n = 0; s.forEach(function (k, i) { k.forEach(function (p) { all.push([i, p]); }); });
    put(el, full); var path = el.querySelector('path'), step = Math.max(1, Math.ceil(all.length / 55));
    path.setAttribute('d', '');
    (function go() { n = Math.min(all.length, n + step); a = []; for (var j = 0; j < n; j++) { var q = all[j]; (a[q[0]] = a[q[0]] || []).push(q[1]); } path.setAttribute('d', n < all.length ? Ink.drawn(a).d : full.d); if (n < all.length) requestAnimationFrame(go); })();
  }
  function done(kind, s) {
    form.hidden = true; saved.hidden = false; $('sg-when').textContent = 'Saved just now'; $('sg-pw').value = ''; $('sg-cancel').hidden = false;
    if (kind === 'drawn') { replay(show, strokes); replay(letter, strokes); } else { put(show, s); put(letter, s); }
    setTimeout(function () { before = letter.innerHTML; }, 1500);
    var me = document.querySelector('#sg-ready [data-me]'); if (me) { me.classList.add('on'); me.querySelector('span').textContent = 'Ready'; }
    document.querySelector('.sg-head p').textContent = 'It’s saved. Each letter or agreement now needs one tap from you.';
    say('Your signature is saved.'); saved.scrollIntoView({ block: 'center', behavior: still ? 'auto' : 'smooth' });
  }
  form.addEventListener('submit', function (e) {
    e.preventDefault(); if (busy) return;
    var s = shape(), what = mode === 'draw' ? { kind: 'drawn', strokes: Ink.clean(strokes) } : { kind: 'typed', text: $('sg-text').value, hand: hand };
    if (!s) return err(mode === 'draw' ? 'Please sign first, above the line.' : 'Please type your name first.', mode === 'draw' ? pad : $('sg-text'));
    if (mode === 'draw' && (!what.strokes || !Ink.enough(what.strokes))) return err('That’s very short. Please sign the way you do on paper.', pad);
    if (!$('sg-pw').value) return err('Please type your portal password.', $('sg-pw'));
    busy = true; err(''); var b = $('sg-go'), was = b.textContent; b.textContent = 'Saving…';
    var send = window.sgSend || function (body) { return fetch('/admin/signature', { method: 'POST', credentials: 'same-origin', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) }).then(function (r) { return r.json(); }); };
    send({ do: 'save', signature: what, password: $('sg-pw').value }).then(function (r) { if (r && r.ok) done(what.kind, s); else err((r && r.error) || 'It didn’t save. Please try again.', r && r.field === 'password' ? $('sg-pw') : null); }, function () { err('No connection just now. Your signature is still here, so please try again.'); }).then(function () { busy = false; b.textContent = was; });
  });
  $('sg-change').onclick = function () { form.hidden = false; saved.hidden = true; strokes = []; paint(); size(); $('sg-cancel').hidden = false; form.scrollIntoView({ block: 'start', behavior: still ? 'auto' : 'smooth' }); };
  $('sg-cancel').onclick = function () { form.hidden = true; saved.hidden = false; strokes = []; paint(); err(''); letter.innerHTML = before; };
  $('sg-remove').onclick = function () {
    if (!window.sgSend && !confirm('Remove your signature? You can add it again any time. Documents you already signed don’t change.')) return;
    var send = window.sgSend || function (body) { return fetch('/admin/signature', { method: 'POST', credentials: 'same-origin', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) }).then(function (r) { return r.json(); }); };
    send({ do: 'remove' }).then(function (r) {
      if (!r || !r.ok) return say('It didn’t work. Please try again.');
      show.innerHTML = letter.innerHTML = before = ''; saved.hidden = true; form.hidden = false; strokes = []; paint(); size(); $('sg-cancel').hidden = true;
      var me = document.querySelector('#sg-ready [data-me]'); if (me) { me.classList.remove('on'); me.querySelector('span').textContent = 'Not yet'; }
      document.querySelector('.sg-head p').textContent = 'Save it once. After that, each letter or agreement needs one tap from you.'; say('Your signature is removed.');
    }, function () { say('No connection just now. Please try again.'); });
  };
  var data = $('sg-data'); if (data) { try { var d = JSON.parse(data.textContent); if (d.kind === 'drawn') replay(show, d.strokes); } catch (x) {} }
})();

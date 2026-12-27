/* A client signs an agreement: draw it with a finger, or type it and pick a style. */
(function () {
  'use strict';
  var form = document.getElementById('cj-sign'); if (!form || !window.Ink) return;
  var $ = function (i) { return document.getElementById(i); }, pad = $('cs-pad'), svg = pad.querySelector('svg'), path = svg.querySelector('path'), strokes = [], cur = null, t0 = 0, mode = 'draw', hands = null, hand = '';
  function unit() { return Ink.PAD_H / (pad.clientHeight || 170); }
  function size() { svg.setAttribute('viewBox', '0 0 ' + Math.round((pad.clientWidth || 300) * unit()) + ' ' + Ink.PAD_H); }
  function point(e) { var r = pad.getBoundingClientRect(), k = unit(); return [Math.max(-20, Math.min(1400, (e.clientX - r.left) * k)), Math.max(-20, Math.min(220, (e.clientY - r.top) * k)), Math.max(0, Math.round(e.timeStamp - t0))]; }
  function paint() { path.setAttribute('d', strokes.length ? Ink.drawn(strokes).d : ''); pad.classList.toggle('inked', strokes.length > 0); $('cs-clear').disabled = !strokes.length; }
  function err(t) { var e = $('cs-err'); e.textContent = t; e.hidden = !t; if (t) e.scrollIntoView({ block: 'center' }); }
  pad.addEventListener('pointerdown', function (e) { if (e.target.closest('button') || e.button || cur) return; e.preventDefault(); if (!strokes.length) t0 = e.timeStamp; size(); err(''); cur = [point(e)]; cur.id = e.pointerId; strokes.push(cur); try { pad.setPointerCapture(e.pointerId); } catch (x) {} paint(); });
  pad.addEventListener('pointermove', function (e) { if (!cur || e.pointerId !== cur.id) return; e.preventDefault(); var a = e.getCoalescedEvents ? e.getCoalescedEvents() : []; (a.length ? a : [e]).forEach(function (x) { var p = point(x), q = cur[cur.length - 1]; if (Math.hypot(p[0] - q[0], p[1] - q[1]) > 0.8) cur.push(p); }); paint(); });
  ['pointerup', 'pointercancel', 'lostpointercapture'].forEach(function (n) { pad.addEventListener(n, function (e) { if (cur && e.pointerId === cur.id) { cur = null; paint(); } }); });
  pad.addEventListener('touchmove', function (e) { if (cur) e.preventDefault(); }, { passive: false });
  $('cs-clear').onclick = function () { strokes = []; paint(); };
  window.addEventListener('resize', size); size();
  function list() { $('cs-hands').innerHTML = Object.keys(hands).map(function (k) { var s = Ink.typed(form.dataset.name, hands[k]); return '<button type="button" role="radio" data-h="' + k + '" aria-checked="' + (k === hand) + '" aria-label="' + hands[k].label + '">' + (s ? '<svg viewBox="' + s.box.join(' ') + '" preserveAspectRatio="xMinYMid meet" aria-hidden="true"><path d="' + s.d + '"/></svg>' : '') + '</button>'; }).join(''); }
  function tab(to) {
    mode = to; var d = to === 'draw'; $('cs-t-draw').setAttribute('aria-selected', d); $('cs-t-type').setAttribute('aria-selected', !d); $('cs-t-draw').tabIndex = d ? 0 : -1; $('cs-t-type').tabIndex = d ? -1 : 0; pad.hidden = !d; $('cs-type').hidden = d; err('');
    if (!d && !hands) fetch(form.dataset.hands).then(function (r) { if (!r.ok) throw 0; return r.json(); }).then(function (j) { hands = j; hand = Object.keys(j)[0]; list(); }).catch(function () { err('The styles didn’t load. Please draw your signature instead.'); }); else if (!d) list(); size();
  }
  $('cs-t-draw').onclick = function () { tab('draw'); }; $('cs-t-type').onclick = function () { tab('type'); };
  document.querySelector('.cs-tabs').addEventListener('keydown', function (e) { if (e.key === 'ArrowRight' || e.key === 'ArrowLeft') { tab(mode === 'draw' ? 'type' : 'draw'); $(mode === 'draw' ? 'cs-t-draw' : 'cs-t-type').focus(); } });
  $('cs-hands').addEventListener('click', function (e) { var b = e.target.closest('[data-h]'); if (b) { hand = b.dataset.h; list(); $('cs-hands').querySelector('[aria-checked=true]').focus(); } });
  form.addEventListener('submit', function (e) {
    if (mode === 'draw' && (!strokes.length || !Ink.enough(strokes))) { e.preventDefault(); return err(strokes.length ? 'That’s very short. Please sign the way you do on paper.' : 'Please sign first, above the line.'); }
    if (mode === 'type' && !hands) { e.preventDefault(); return err('Please pick a style, or draw your signature.'); }
    $('cs-value').value = JSON.stringify(mode === 'draw' ? { kind: 'drawn', strokes: Ink.clean(strokes) } : { kind: 'typed', text: form.dataset.name, hand: hand }); $('cs-go').disabled = true; $('cs-go').textContent = 'Signing…';
  });
  window.addEventListener('pageshow', function () { $('cs-go').disabled = false; $('cs-go').textContent = 'Sign the agreement'; });
})();

/* Small movements and conveniences on the portal's pages. Every page works the same without this file. */
(function () {
  var calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
  function each(sel, fn, root) { [].forEach.call((root || document).querySelectorAll(sel), fn); }

  // Today: "I've answered them" sends the same form as on their page, lets the card go to the leaf, and shows the next person.
  var card = document.getElementById('p-focus');
  if (card) {
    var form = card.querySelector('form[data-done]'), rang = card.querySelector('.p-rang');
    var done = function () {
      var btn = form.querySelector('button'), body = new URLSearchParams(); body.set(btn.name, btn.value); btn.disabled = true;
      fetch(form.action, { method: 'POST', credentials: 'same-origin', headers: { 'Content-Type': 'application/x-www-form-urlencoded' }, body: body }).then(function (r) {
        if (!r.ok) throw 0;
        card.classList.add('off');
        setTimeout(function () { location.href = '/admin?flash=' + encodeURIComponent(form.getAttribute('data-done')); }, calm ? 0 : 420);
      }).catch(function () { btn.disabled = false; form.submit(); });
    };
    form.addEventListener('submit', function (e) { if (!window.fetch || !window.URLSearchParams) return; e.preventDefault(); done(); });
    // After WhatsApp or a call: ask whether they were reached, so nobody stays on the list by accident.
    each('[data-reach]', function (a) { a.addEventListener('click', function () { setTimeout(function () { rang.hidden = false; }, 700); }); }, card);
    rang.querySelector('[data-yes]').onclick = done;
    rang.querySelector('[data-no]').onclick = function () { rang.hidden = true; };
  }

  // Voice messages: one round button and the shape of a voice, in place of the browser's own player.
  var PLAY = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M8 5.5v13l10.5-6.5z"/></svg>', STOP = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M7.5 6h3.4v12H7.5zM13.1 6h3.4v12h-3.4z"/></svg>';
  function mmss(s) { s = Math.max(0, Math.round(s || 0)); return Math.floor(s / 60) + ':' + ('0' + s % 60).slice(-2); }
  each('.p-play', function (box, k) {
    var a = box.querySelector('audio'), len = +box.getAttribute('data-s') || 0; if (!a || !a.play) return;
    var b = document.createElement('button'), w = document.createElement('div'), t = document.createElement('span'), n = 44, bars = [];
    b.type = 'button'; b.innerHTML = PLAY; b.setAttribute('aria-label', 'Play the message' + (len ? ', ' + len + ' seconds' : '')); w.className = 'p-wave'; w.setAttribute('aria-hidden', 'true'); t.textContent = mmss(len);
    for (var i = 0; i < n; i++) { var x = document.createElement('i'); x.style.height = Math.round(18 + 78 * Math.abs(Math.sin(i * 1.7 + k + 1) * Math.cos(i * .37 + k + 1))) + '%'; w.appendChild(x); bars.push(x); }
    box.appendChild(b); box.appendChild(w); box.appendChild(t); box.classList.add('own'); a.controls = false;
    var total = function () { return isFinite(a.duration) && a.duration > 0 ? a.duration : len; };
    var paint = function () { var d = total(), p = d ? a.currentTime / d : 0; bars.forEach(function (x, i) { x.className = i / n < p ? 'on' : ''; }); t.textContent = mmss(a.paused && !a.currentTime ? d : d - a.currentTime); };
    b.onclick = function () { if (a.paused) { each('.p-play audio', function (o) { if (o !== a) o.pause(); }); a.play(); } else a.pause(); };
    a.addEventListener('play', function () { b.innerHTML = STOP; b.setAttribute('aria-label', 'Pause'); });
    a.addEventListener('pause', function () { b.innerHTML = PLAY; b.setAttribute('aria-label', 'Play the message'); });
    a.addEventListener('ended', function () { a.currentTime = 0; paint(); });
    a.addEventListener('timeupdate', paint);
    w.onclick = function (e) { var r = w.getBoundingClientRect(), d = total(); if (d) { a.currentTime = d * Math.min(1, Math.max(0, (e.clientX - r.left) / r.width)); paint(); } };
  });

  // Signing in: the leaf turns slowly. The still picture stays when movement is switched off.
  var c = document.getElementById('p-turn');
  var net = navigator.connection || {};
  if (c && !calm && c.getContext && !net.saveData && !/2g|3g/.test(net.effectiveType || '')) {
    var g = c.getContext('2d'), im = [], first = true;
    for (var j = 0; j < 40; j++) { var m = new Image(); m.src = '/img/portal/turn-' + ('0' + j).slice(-2) + '.webp'; im.push(m); }
    var ok = function (q) { return q.complete && q.naturalWidth; }, start = 0;
    var go = function (now) {
      if (!start && im.every(ok)) start = now - 950;
      if (start) {
        var f = (now - start) / 190 % 40, q = Math.floor(f), A = im[q], B = im[(q + 1) % 40];
        g.clearRect(0, 0, 720, 720); g.globalAlpha = 1; g.drawImage(A, 0, 0, 720, 720); g.globalAlpha = f - q; g.drawImage(B, 0, 0, 720, 720); g.globalAlpha = 1;
        if (first) { first = false; c.parentNode.classList.add('on'); }
      }
      requestAnimationFrame(go);
    };
    requestAnimationFrame(go);
  }
})();

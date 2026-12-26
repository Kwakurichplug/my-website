/* The Jobs pages: photos made small on the phone before they are sent, the Friday sum, and the picture in full. */
(function () {
  function each(sel, fn, root) { [].forEach.call((root || document).querySelectorAll(sel), fn); }
  var SIDE = 1600, MAX = 2.4 * 1024 * 1024;

  // Draws the picture again, smaller. What the phone wrote into the file (place, time, model) doesn't come along.
  function small(file) {
    return new Promise(function (ok, no) {
      if (file.size > 60 * 1024 * 1024) return no(new Error('That picture is too big.'));
      var r = new FileReader(); r.onerror = function () { no(new Error('That picture can’t be read. Please try another one.')); };
      r.onload = function () {
        var im = new Image(); im.onerror = r.onerror;
        im.onload = function () {
          var k = Math.min(1, SIDE / Math.max(im.naturalWidth, im.naturalHeight)), c = document.createElement('canvas'), g = c.getContext('2d'), q = .82;
          c.width = Math.max(1, Math.round(im.naturalWidth * k)); c.height = Math.max(1, Math.round(im.naturalHeight * k)); g.fillStyle = '#fff'; g.fillRect(0, 0, c.width, c.height); g.drawImage(im, 0, 0, c.width, c.height);
          (function go() { c.toBlob(function (b) { if (!b) return r.onerror(); if (b.size > MAX && q > .4) { q -= .15; return go(); } ok({ blob: b, url: c.toDataURL('image/jpeg', .5) }); }, 'image/jpeg', q); })();
        };
        im.src = r.result;
      };
      r.readAsDataURL(file);
    });
  }
  each('[data-pick]', function (box) {
    var input = box.querySelector('input[type=file]'), msg = box.querySelector('.j-pickmsg'), label = box.querySelector('label'), words = label.querySelector('span'), keep = box.querySelector('input[name=photo]'), now = box.hasAttribute('data-now');
    var say = function (t, bad) { msg.textContent = t; msg.hidden = !t; msg.classList.toggle('bad', !!bad); };
    input.addEventListener('change', function () {
      var f = input.files && input.files[0]; if (!f || box.classList.contains('busy')) return;
      box.classList.add('busy'); say('Adding the photo…');
      small(f).then(function (p) {
        return fetch(box.getAttribute('data-pick'), { method: 'POST', credentials: 'same-origin', headers: { 'Content-Type': 'image/jpeg' }, body: p.blob }).then(function (r) { return r.json().then(function (o) { if (!r.ok) throw new Error(o.error || 'The photo didn’t go through. Please try again.'); return o; }); }).then(function (o) {
          if (now) { location.reload(); return; }
          keep.value = o.id; box.classList.remove('busy'); box.classList.add('has'); words.textContent = 'Take another one instead'; say('');
          var im = box.querySelector('img') || box.insertBefore(document.createElement('img'), msg); im.src = p.url; im.alt = 'Your photo';
        });
      }).catch(function (e) { box.classList.remove('busy'); input.value = ''; say(/fetch|network|load failed/i.test(e.message) ? 'No connection just now. Please try again.' : e.message, true); });
    });
  });
  // A receipt needs its photo first, and nothing is sent twice.
  document.addEventListener('submit', function (e) {
    var f = e.target, ask = f.getAttribute('data-sure'); if (ask && !confirm(ask)) { e.preventDefault(); return; }
    var must = f.querySelector('[data-must]'), box = must && must.closest('[data-pick]');
    if (box && !box.querySelector('input[name=photo]').value) { e.preventDefault(); var m = box.querySelector('.j-pickmsg'); m.textContent = box.classList.contains('busy') ? 'One moment, the photo is still on its way.' : 'Please add the photo first.'; m.classList.add('bad'); m.hidden = false; box.scrollIntoView({ block: 'center' }); return; }
    if (f.querySelector('.busy')) { e.preventDefault(); return; }
    if (f.getAttribute('data-gone')) { e.preventDefault(); return; } f.setAttribute('data-gone', '1');
  });
  addEventListener('pageshow', function () { each('form[data-gone]', function (f) { f.removeAttribute('data-gone'); }); });

  // The Friday sum, worked out while the prices are typed. The server works it out again.
  function val(x) { var t = String(x.value || '').replace(/[\s,]/g, ''); return /^\d+(\.\d{1,2})?$/.test(t) ? +t : 0; }
  function cash(n, c) { n = Math.round(n * 100) / 100; var p = n.toFixed(n % 1 ? 2 : 0).split('.'); return c + p[0].replace(/\B(?=(\d{3})+$)/g, ',') + (p[1] ? '.' + p[1] : ''); }
  each('[data-calc]', function (d) {
    var form = d.closest('form'), t = JSON.parse(d.getAttribute('data-calc'));
    var run = function () {
      var own = 0, full = 0; each('input[name=own]', function (x) { own += val(x); }, form); each('input[name=partner]', function (x) { full += val(x); }, form);
      var part = function (n, p) { return Math.round(n * (+p || 0)) / 100; }, ours = part(own, t.own) + part(full, t.ours), theirs = part(full, t.partner);
      d.querySelector('[data-ours]').textContent = cash(ours, t.c); d.querySelector('[data-theirs]').textContent = cash(theirs, t.c); d.querySelector('[data-due]').textContent = cash(ours + theirs, t.c); d.querySelector('[data-row]').hidden = !theirs;
    };
    form.addEventListener('input', run); run();
  });
  each('[data-boxes]', function (b) {
    var add = b.querySelector('[data-add]'); add.hidden = false;
    add.addEventListener('click', function () { var l = b.querySelectorAll('input'), n = l[l.length - 1].cloneNode(); n.value = ''; n.setAttribute('aria-label', n.getAttribute('aria-label').replace(/\d+/, l.length + 1)); b.insertBefore(n, add); n.focus(); });
  });

  // A photo opens over the page, so the way back is always there.
  var see = document.getElementById('j-see');
  if (see && see.showModal) {
    document.addEventListener('click', function (e) {
      var a = e.target.closest && e.target.closest('[data-see]'); if (!a) return; e.preventDefault();
      see.querySelector('img').src = a.getAttribute('href'); see.querySelector('img').alt = a.querySelector('img').alt; var f = see.querySelector('form'); if (f) { f.hidden = !a.hasAttribute('data-can'); f.querySelector('[name=photo]').value = a.getAttribute('data-see'); } see.showModal();
    });
    see.querySelector('[data-close]').addEventListener('click', function () { see.close(); }); see.addEventListener('click', function (e) { if (e.target === see) see.close(); }); see.addEventListener('close', function () { see.querySelector('img').removeAttribute('src'); });
  }
})();

// The before and after on /snapstudio: slide to compare, tap a style to change the picture.
(function () {
  var c = document.querySelector('[data-cmp]'); if (!c) return;
  var r = c.querySelector('input'), img = c.querySelector('.sn-after img'), bs = [].slice.call(document.querySelectorAll('[data-style]')), moved = false;
  function set(v) { c.style.setProperty('--x', v + '%'); r.setAttribute('aria-valuetext', (100 - v) + '% after'); }
  r.addEventListener('input', function () { moved = true; set(r.value); }); set(r.value);
  function glide(to) { // a slow slide, unless the visitor turned movement off or is already sliding
    if (matchMedia('(prefers-reduced-motion:reduce)').matches) { r.value = to; return set(to); }
    var from = +r.value, t0 = null; moved = false;
    requestAnimationFrame(function step(t) { if (moved) return; t0 = t0 || t; var k = Math.min(1, (t - t0) / 700), e = 1 - Math.pow(1 - k, 3); r.value = from + (to - from) * e; set(+(from + (to - from) * e).toFixed(1)); if (k < 1) requestAnimationFrame(step); });
  }
  bs.forEach(function (b) {
    b.addEventListener('click', function () {
      bs.forEach(function (x) { x.setAttribute('aria-pressed', x === b); });
      var n = '/img/snapstudio/sandals-' + b.dataset.style, p = new Image(); p.sizes = img.sizes; p.srcset = n + '-480.webp 480w, ' + n + '-800.webp 800w';
      function show() { if (b.getAttribute('aria-pressed') !== 'true') return; img.srcset = p.srcset; img.src = n + '-800.webp'; img.alt = b.dataset.alt; if (+r.value > 30) glide(18); }
      p.onload = show; p.onerror = show;
    });
  });
})();

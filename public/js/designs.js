// The ready-made designs, on the wall of designs and on their own pages.
// Scenes move only while they are on screen, and stay still for people who turned motion off.
(() => {
  const $ = (s, r = document) => r.querySelector(s), $$ = (s, r = document) => [...r.querySelectorAll(s)];
  const still = matchMedia('(prefers-reduced-motion:reduce)').matches;
  const live = new Set();
  const setV = (z, v) => {
    z.dataset.v = v;
    $$('.x-dots button', z).forEach(b => b.setAttribute('aria-pressed', String(b.dataset.v === String(v))));
  };
  if (!still && 'IntersectionObserver' in window) {
    const io = new IntersectionObserver(es => es.forEach(e => {
      e.target.classList.toggle('play', e.isIntersecting);
      if (e.isIntersecting) live.add(e.target); else live.delete(e.target);
    }), { rootMargin: '80px 0px' });
    $$('.dz').forEach(z => io.observe(z));
    let n = 0;
    setInterval(() => {
      if (document.hidden) return;
      n++; let k = 0;
      live.forEach(z => { if (z.hasAttribute('data-swap') && !z.dataset.held && (n + k++) % 2 === 0) setV(z, (Number(z.dataset.v) + 1) % 3); });
    }, 1500);
  }
  // Colour, flavour and pot buttons
  document.addEventListener('click', e => {
    const b = e.target.closest('.x-dots button'); if (!b) return;
    const z = b.closest('.dz'); z.dataset.held = '1'; setV(z, b.dataset.v);
  });
  // The chair: 24 pictures around it, six in a row
  $$('.x-turn').forEach(t => {
    let f = 0, x0 = null, f0 = 0, held = false, way = 1;
    const show = () => { f = Math.max(-7, Math.min(2, f)); const k = ((Math.round(f) % 24) + 24) % 24; t.style.setProperty('--c', k % 6); t.style.setProperty('--r', Math.floor(k / 6)); };
    show();
    const z = t.closest('.dz');
    if (!still) setInterval(() => { if (!held && x0 === null && live.has(z) && !document.hidden) { if (f >= 2) way = -1; if (f <= -5) way = 1; f += way; show(); } }, 170);
    if (!t.hasAttribute('data-turn')) return;
    t.addEventListener('pointerdown', e => { x0 = e.clientX; f0 = f; held = true; t.setPointerCapture(e.pointerId); });
    t.addEventListener('pointermove', e => { if (x0 === null) return; f = f0 + (e.clientX - x0) / 12; show(); });
    const up = () => { x0 = null; };
    t.addEventListener('pointerup', up); t.addEventListener('pointercancel', up);
  });

  // The visitor's own name on every sample
  const KEY = 'ny-shop';
  const get = k => { try { return sessionStorage.getItem(k) || ''; } catch (e) { return ''; } };
  const put = (k, v) => { try { sessionStorage.setItem(k, v); } catch (e) { /* private mode: the name just isn't remembered */ } };
  const name = v => { $$('[data-shop]').forEach(b => { if (b.dataset.shop) b.textContent = v || b.dataset.shop; }); };
  if (get(KEY)) name(get(KEY));
  const input = $('#d-name');
  if (input) {
    input.value = get(KEY);
    input.addEventListener('input', () => { const v = input.value.trim(); put(KEY, v); name(v); });
  }
  if (get('ny-cur') === 'cad') document.documentElement.classList.add('cad');

  $$('.mj-like,.mj-go').forEach(a => a.addEventListener('click', () => put('ny-design', $('.d-site').dataset.design)));

  // The sample shop: an order or a booking shows the message the owner would get
  const site = $('.d-site'); if (!site) return;
  const sheet = $('.d-sheet', site), msg = $('.d-msg', sheet), shop = () => $('.x-top b', site).textContent;
  let last = null;
  const say = (t, from) => { msg.textContent = t; sheet.hidden = false; last = from; };
  $('[data-close]', sheet).addEventListener('click', () => { sheet.hidden = true; if (last) last.focus({ preventScroll: true }); });
  const press = (all, one) => all.forEach(x => x.setAttribute('aria-pressed', String(x === one)));
  site.addEventListener('click', e => {
    const o = e.target.closest('[data-order]'), s = e.target.closest('[data-size]'), p = e.target.closest('[data-pick]'), k = e.target.closest('[data-booknow]');
    if (s) press($$('[data-size]', site), s);
    if (p) press($$('[data-pick="' + p.dataset.pick + '"]', site), p);
    if (o) {
      const size = $('[data-size][aria-pressed=true]', site), cake = $('#cake-say', site), w = o.dataset.order;
      if (o.textContent.includes('size') && !size) return say('Pick a size first.', o);
      if (w === 'a cake') return say('Hello ' + shop() + ', I’d like a cake for Saturday. Please write: ' + (cake.value.trim() || 'nothing on it') + '.', o);
      if (w === 'a quote') return say('Hello ' + shop() + ', I’d like a quote for a job.', o);
      say('Hello ' + shop() + ', I’d like to order: ' + w + (size ? ', size ' + size.dataset.size : '') + '.', o);
    }
    if (k) {
      const v = q => $('[data-pick="' + q + '"][aria-pressed=true]', site).dataset.val;
      say('Hello ' + shop() + ', please book me: ' + v('what') + ', ' + v('day').toLowerCase() + ' at ' + v('time') + '.', k);
    }
  });
  const cake = $('#cake-say'); if (cake) cake.addEventListener('input', () => { $('#cake-out').textContent = cake.value || ' '; });
  // The build: three stages under one slider
  const b = $('.d-build input'); if (b) b.addEventListener('input', () => b.closest('.d-build').style.setProperty('--b', b.value / 50));
})();

// Photo backgrounds: they drift only while they are on screen. Where a background has a moving version (data-clip),
// it is fetched only on a good connection, never for people who turned motion off, and the photo stays until it can play.
(() => {
  const all = [...document.querySelectorAll('.bg')];
  if (!all.length || !('IntersectionObserver' in window) || matchMedia('(prefers-reduced-motion:reduce)').matches) return;
  const net = navigator.connection || {}, slow = net.saveData || /2g|3g/.test(net.effectiveType || '');
  const clip = b => {
    const v = document.createElement('video');
    v.muted = v.loop = v.playsInline = true; v.setAttribute('muted', ''); v.setAttribute('playsinline', ''); v.setAttribute('aria-hidden', 'true'); v.preload = 'auto';
    v.addEventListener('playing', () => v.classList.add('ready'), { once: true });
    v.src = b.dataset.clip; b.append(v); return v;
  };
  const io = new IntersectionObserver(es => es.forEach(e => {
    const b = e.target; b.classList.toggle('on', e.isIntersecting);
    if (!b.dataset.clip || slow) return;
    let v = b.querySelector('video');
    if (e.isIntersecting) { v = v || clip(b); const p = v.play(); if (p) p.catch(() => {}); } else if (v) v.pause();
  }), { rootMargin: '60px 0px' });
  all.forEach(b => io.observe(b));
})();

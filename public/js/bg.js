// Photo backgrounds: they drift only while they are on screen. Where a background has a moving version (data-clip),
// it is fetched only on a good connection, never for people who turned motion off, and the photo stays until it can play.
(() => {
  const all = [...document.querySelectorAll('.bg')];
  if (!all.length || !('IntersectionObserver' in window) || matchMedia('(prefers-reduced-motion:reduce)').matches) return;
  const net = navigator.connection || {}, slow = net.saveData || /2g|3g/.test(net.effectiveType || ''), phone = matchMedia('(max-width:719px)');
  const make = b => {
    const v = document.createElement('video'), photo = b.querySelector('img');
    v.muted = v.loop = v.playsInline = true; v.setAttribute('muted', ''); v.setAttribute('playsinline', ''); v.setAttribute('aria-hidden', 'true'); v.disablePictureInPicture = true; v.preload = 'auto';
    v.addEventListener('playing', () => {
      // the clip drifts exactly with the photo under it, so nothing jumps when it fades in
      const [p] = photo.getAnimations ? photo.getAnimations() : [], [c] = v.getAnimations ? v.getAnimations() : [];
      if (p && c) c.currentTime = p.currentTime;
      v.classList.add('ready'); b.classList.add('moving');
    }, { once: true });
    v.src = (phone.matches && b.dataset.clipTall) || b.dataset.clip; b.append(v); return v;
  };
  // A clip runs only while people can see it: on screen, not faded out behind another colour, and not in a hidden tab.
  const run = b => {
    if (!b.dataset.clip || slow) return;
    let v = b.querySelector('video');
    if (b.classList.contains('on') && !document.hidden && getComputedStyle(b).opacity !== '0') { v = v || make(b); const p = v.play(); if (p) p.catch(() => {}); } else if (v) v.pause();
  };
  const io = new IntersectionObserver(es => es.forEach(e => { e.target.classList.toggle('on', e.isIntersecting); run(e.target); }), { rootMargin: '60px 0px' });
  const start = () => all.forEach(b => {
    io.observe(b);
    if (b.dataset.clip) ['transitionrun', 'transitionend'].forEach(t => b.addEventListener(t, e => { if (e.target === b) t === 'transitionrun' ? setTimeout(run, 60, b) : run(b); }));
  });
  // The page itself comes first, the clips after it.
  if (document.readyState === 'complete') start(); else addEventListener('load', start, { once: true });
  // Turned phone or resized window: take the clip that fits the new shape.
  phone.addEventListener?.('change', () => all.forEach(b => { const v = b.dataset.clipTall && b.querySelector('video'); if (v) { v.remove(); b.classList.remove('moving'); run(b); } }));
  document.addEventListener('visibilitychange', () => all.forEach(run));
})();

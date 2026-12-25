(function () {
  'use strict';
  document.documentElement.classList.add('js');

  // ---- Mobile menu ----
  var hdr = document.querySelector('.site-header');
  var toggle = document.querySelector('.menu-toggle');
  if (hdr && toggle) {
    var setMenu = function (open) {
      // Start the menu exactly where the header ends, so no page content shows through a gap
      if (open) document.documentElement.style.setProperty('--hdr-h', Math.round(hdr.getBoundingClientRect().bottom) + 'px');
      hdr.classList.toggle('open', open);
      toggle.setAttribute('aria-expanded', open ? 'true' : 'false');
      toggle.setAttribute('aria-label', open ? 'Close menu' : 'Open menu');
      document.body.style.overflow = open ? 'hidden' : '';
    };
    toggle.addEventListener('click', function () { setMenu(!hdr.classList.contains('open')); });
    // Close the menu after tapping a link, on Escape, or when the screen gets wide
    hdr.querySelectorAll('.nav a').forEach(function (a) { a.addEventListener('click', function () { setMenu(false); }); });
    document.addEventListener('keydown', function (e) { if (e.key === 'Escape' && hdr.classList.contains('open')) { setMenu(false); toggle.focus(); } });
    window.addEventListener('resize', function () { if (window.innerWidth > 1000 && hdr.classList.contains('open')) setMenu(false); });
  }
  // Close the Services menu on Escape or outside click
  var dd = document.querySelector('.nav details');
  if (dd) {
    document.addEventListener('keydown', function (e) { if (e.key === 'Escape' && dd.open) { dd.open = false; dd.querySelector('summary').focus(); } });
    document.addEventListener('click', function (e) { if (dd.open && !dd.contains(e.target) && window.innerWidth > 1000) dd.open = false; });
  }

  // ---- Attribution: remember first landing page, referrer and UTM ----
  var store = {};
  try { store = JSON.parse(sessionStorage.getItem('mj_attr') || '{}'); } catch (e) { }
  if (!store.landing_page) {
    var sp = new URLSearchParams(location.search);
    store = { landing_page: location.pathname + location.search, referrer: document.referrer || '', utm_source: sp.get('utm_source') || '', utm_medium: sp.get('utm_medium') || '', utm_campaign: sp.get('utm_campaign') || '' };
    try { sessionStorage.setItem('mj_attr', JSON.stringify(store)); } catch (e) { }
  }
  // The promo that brought them: a promo's own page, or ?promo=… on any link. The newest one counts.
  try {
    var tag = document.querySelector('script[data-promos]'), paths = JSON.parse(tag && tag.getAttribute('data-promos') || '{}'), asked = new URLSearchParams(location.search).get('promo') || '';
    for (var pp in paths) if (location.pathname === pp || location.pathname.indexOf(pp + '/') === 0) asked = paths[pp];
    if (/^[a-z0-9-]{2,60}$/i.test(asked) && asked !== store.promo) { store.promo = asked; sessionStorage.setItem('mj_attr', JSON.stringify(store)); }
  } catch (e) { }
  // ---- Anonymous visit counter (no cookies). The team's own browsers are skipped. ----
  (function () {
    try {
      if (/^\/(admin|q\/)/.test(location.pathname) || localStorage.getItem('mj-team') || navigator.webdriver && !window.__mjCount) return;
      var first = !sessionStorage.getItem('mj_v'); sessionStorage.setItem('mj_v', '1');
      var beat = function (o) { var j = JSON.stringify(o); if (navigator.sendBeacon) navigator.sendBeacon('/api/v', new Blob([j], { type: 'application/json' })); else fetch('/api/v', { method: 'POST', body: j, headers: { 'Content-Type': 'application/json' }, keepalive: true, credentials: 'same-origin' }); };
      beat({ p: location.pathname, r: first ? document.referrer : '', f: first ? 1 : 0, us: store.utm_source, um: store.utm_medium, uc: store.utm_campaign });
      // "Live now": a light heartbeat while the page is open and visible (stops after 30 minutes).
      var n = 0, hb = setInterval(function () { if (++n > 15) return clearInterval(hb); if (document.visibilityState === 'visible') beat({ hb: 1, p: location.pathname }); }, 120000);
    } catch (e) { }
  })();
  document.querySelectorAll('form[action="/api/leads"]').forEach(function (f) {
    ['landing_page', 'referrer', 'utm_source', 'utm_medium', 'utm_campaign', 'promo'].forEach(function (k) {
      var el = f.querySelector('[name="' + k + '"]'); if (el && !el.value && store[k]) el.value = store[k];
    });
  });

  // ---- Analytics (only after consent) ----
  function track(name, params) { if (window.gtag) window.gtag('event', name, params || {}); }
  function loadGA() {
    if (!window.MJ_GA || window.gtag) return;
    var s = document.createElement('script'); s.async = true; s.src = 'https://www.googletagmanager.com/gtag/js?id=' + encodeURIComponent(window.MJ_GA);
    document.head.appendChild(s);
    window.dataLayer = window.dataLayer || [];
    window.gtag = function () { window.dataLayer.push(arguments); };
    window.gtag('js', new Date()); window.gtag('config', window.MJ_GA, { anonymize_ip: true });
  }
  if (window.MJ_GA) {
    var choice = null; try { choice = localStorage.getItem('mj_consent'); } catch (e) { }
    if (choice === 'yes') loadGA();
    else if (!choice) {
      var bar = document.createElement('div');
      bar.setAttribute('role', 'region'); bar.setAttribute('aria-label', 'Cookie notice');
      bar.style.cssText = 'position:fixed;left:16px;right:16px;bottom:16px;z-index:70;max-width:640px;margin:0 auto;background:#14161A;color:#fff;border-radius:12px;padding:16px 18px;display:flex;gap:12px;align-items:center;flex-wrap:wrap;font-size:15px;box-shadow:0 8px 24px rgba(0,0,0,.25)';
      bar.innerHTML = '<span style="flex:1 1 260px">We use analytics cookies to learn which pages help. <a href="/cookies" style="color:#fff;text-decoration:underline">Cookie policy</a></span><button type="button" class="btn btn-white" data-c="yes" style="min-height:40px">Accept</button><button type="button" class="btn btn-ghost-white" data-c="no" style="min-height:40px">Reject</button>';
      bar.addEventListener('click', function (e) {
        var v = e.target.getAttribute && e.target.getAttribute('data-c'); if (!v) return;
        try { localStorage.setItem('mj_consent', v); } catch (err) { }
        if (v === 'yes') loadGA(); bar.remove();
      });
      document.body.appendChild(bar);
    }
  }
  document.addEventListener('click', function (e) {
    var a = e.target.closest && e.target.closest('[data-ev]'); if (a) track(a.getAttribute('data-ev'), { link_url: a.href || '' });
  });

  // ---- Multi-step project form ----
  var form = document.getElementById('lead-form');
  if (!form) return;
  var steps = Array.prototype.slice.call(form.querySelectorAll('.step'));
  var bars = form.querySelectorAll('.progress span');
  var prev = form.querySelector('[data-prev]'), next = form.querySelector('[data-next]'), submit = form.querySelector('[data-submit]');
  var status = document.getElementById('form-status');
  var cur = 0;
  // If the server sent errors back, open the first step with an error.
  var firstErr = form.querySelector('.err');
  if (firstErr) { var s = firstErr.closest('.step'); if (s) cur = steps.indexOf(s); }

  try { var saved = JSON.parse(sessionStorage.getItem('mj_brief') || 'null'); if (saved && !firstErr) restore(saved); } catch (e) { }

  function show(i) {
    cur = i;
    steps.forEach(function (s, j) { s.hidden = j !== i; });
    bars.forEach(function (b, j) { b.classList.toggle('on', j <= i); });
    prev.hidden = i === 0; next.hidden = i === steps.length - 1; submit.hidden = i !== steps.length - 1;
    track('form_step', { step: i + 1 });
  }
  function clearErr(step) { step.querySelectorAll('.err').forEach(function (f) { f.classList.remove('err'); var m = f.querySelector('.error-msg'); if (m) m.remove(); }); }
  function setErr(el, msg) {
    var f = el.closest('.field') || el.closest('fieldset'); if (!f) return;
    f.classList.add('err');
    var m = document.createElement('p'); m.className = 'error-msg'; m.textContent = msg; m.id = (el.name || 'f') + '-err-js';
    f.appendChild(m); if (el.setAttribute) el.setAttribute('aria-describedby', m.id);
  }
  function check(i) {
    var step = steps[i]; clearErr(step); var first = null;
    if (step.querySelector('[name="needs"]') && !step.querySelector('[name="needs"]:checked')) { var n = step.querySelector('[name="needs"]'); setErr(n, 'Pick at least one option.'); first = first || n; }
    step.querySelectorAll('input, select, textarea').forEach(function (el) {
      if (el.type === 'checkbox' && el.name === 'needs') return;
      var bad = '';
      if (el.required && el.type === 'checkbox' && !el.checked) bad = 'Please tick this box so we can reply to you.';
      else if (el.required && !el.value.trim()) bad = 'Please fill this in.';
      else if (el.type === 'email' && el.value && !/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(el.value)) bad = 'Please enter a valid email address.';
      else if (el.minLength > 0 && el.value.trim() && el.value.trim().length < el.minLength) bad = 'Please tell us a bit more (at least ' + el.minLength + ' characters).';
      else if (el.type === 'url' && el.value && !/^https?:\/\/\S+\.\S+/.test(el.value)) bad = 'Please enter a full link starting with https://';
      if (bad) { setErr(el, bad); first = first || el; }
    });
    if (first) { first.focus(); return false; }
    return true;
  }
  function data() { var o = {}; new FormData(form).forEach(function (v, k) { if (k === 'needs') (o.needs = o.needs || []).push(v); else o[k] = v; }); return o; }
  function restore(o) {
    Object.keys(o).forEach(function (k) {
      if (k === 'needs') form.querySelectorAll('[name="needs"]').forEach(function (c) { c.checked = o.needs.indexOf(c.value) > -1; });
      else if (!/^(type|form_started|website_url)$/.test(k)) { var el = form.querySelector('[name="' + k + '"]'); if (el && el.type !== 'hidden' && el.type !== 'checkbox') el.value = o[k]; }
    });
  }
  form.addEventListener('input', function () { try { var d = data(); delete d.consent; sessionStorage.setItem('mj_brief', JSON.stringify(d)); } catch (e) { } });
  next.addEventListener('click', function () { if (check(cur)) { show(cur + 1); steps[cur].querySelector('input, textarea, select').focus(); } });
  prev.addEventListener('click', function () { show(cur - 1); });
  form.addEventListener('submit', function (e) {
    e.preventDefault();
    for (var i = 0; i < steps.length; i++) { if (!check(i)) { show(i); check(i); return; } }
    submit.disabled = true; submit.textContent = 'Sending…'; status.textContent = '';
    fetch(form.action, { method: 'POST', headers: { 'Content-Type': 'application/x-www-form-urlencoded', 'Accept': 'application/json' }, body: new URLSearchParams(new FormData(form)) })
      .then(function (r) { return r.json().then(function (j) { return { r: r, j: j }; }); })
      .then(function (x) {
        if (x.j.ok) { try { sessionStorage.removeItem('mj_brief'); } catch (e) { } track('lead_submit', { lead_type: form.type.value }); location.href = x.j.redirect || '/thank-you'; return; }
        submit.disabled = false; submit.textContent = 'Send my brief';
        if (x.j.errors) {
          var target = -1;
          Object.keys(x.j.errors).forEach(function (k) { var el = form.querySelector('[name="' + k + '"]'); if (el) { var st = steps.indexOf(el.closest('.step')); if (target < 0 || st < target) target = st; } });
          if (target > -1) { show(target); clearErr(steps[target]); Object.keys(x.j.errors).forEach(function (k) { var el = steps[target].querySelector('[name="' + k + '"]'); if (el) setErr(el, x.j.errors[k]); }); }
          status.textContent = 'Please check the highlighted fields.';
        } else status.textContent = x.j.message || 'Something went wrong sending your brief. Please try again, or WhatsApp us.';
      })
      .catch(function () { submit.disabled = false; submit.textContent = 'Send my brief'; status.textContent = 'Something went wrong sending your brief. Please try again, or WhatsApp us.'; });
  });
  show(cur);
})();

// ---- Hero: calm "live coding" background (decorative, aria-hidden) ----
(function () {
  var host = document.querySelector('.code-stream');
  if (!host) return;
  var SNIPPETS = [
    "// Your new website, built and launched",
    "export default function Home() {",
    "  return (",
    "    <Hero title='Grow your business online' />",
    "  );",
    "}",
    "",
    "const site = await build({ pages: 12, mobileFirst: true });",
    "await site.optimise({ images: 'webp', speed: 'fast' });",
    "",
    "def answer(question: str) -> str:",
    "    return assistant.reply(question, tone='friendly')",
    "",
    "form.on('submit', async (lead) => {",
    "  await notifyTeam(lead);  // reply within one business day",
    "  showThanks();",
    "});",
    "",
    "seo.check(['titles', 'speed', 'mobile'])  ✓ passed",
    "deploy --env production  ✓ live"
  ];
  function paint(line) {
    var frag = document.createDocumentFragment();
    var m = line.match(/^(\s*)(\/\/.*|#.*)$/);
    if (m) { frag.appendChild(document.createTextNode(m[1])); var c = document.createElement('span'); c.className = 'c-com'; c.textContent = m[2]; frag.appendChild(c); return frag; }
    var re = /('[^']*'|"[^"]*"|\b\d+\b|\b(?:export|async|function|const|await|return|def|import|from|true|false|let|new)\b|✓ live|\/\/.*$)/g, last = 0, t;
    while ((t = re.exec(line))) {
      if (t.index > last) frag.appendChild(document.createTextNode(line.slice(last, t.index)));
      var s = document.createElement('span'); var v = t[0];
      s.className = v[0] === "'" || v[0] === '"' ? 'c-str' : /^\d/.test(v) ? 'c-num' : v.indexOf('//') === 0 ? 'c-com' : v === '✓ live' ? 'c-ok' : 'c-kw';
      s.textContent = v; frag.appendChild(s); last = t.index + v.length;
    }
    if (last < line.length) frag.appendChild(document.createTextNode(line.slice(last)));
    return frag;
  }
  var reduce = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  var MAX = Math.max(8, Math.ceil((host.clientHeight || 520) / 24) + 1);
  function addLine(text) {
    var row = document.createElement('div'); row.className = 'c-line';
    host.appendChild(row);
    while (host.children.length > MAX) host.removeChild(host.firstChild);
    return row;
  }
  if (reduce) { SNIPPETS.slice(0, MAX).forEach(function (l) { addLine().appendChild(paint(l)); }); return; }
  var i = 0, running = false, timer = null;
  var caret = document.createElement('span'); caret.className = 'c-caret';
  function typeLine() {
    if (!running) return;
    var text = SNIPPETS[i % SNIPPETS.length]; i++;
    var row = addLine(), n = 0;
    (function step() {
      if (!running) return;
      n = Math.min(text.length, n + 1 + (Math.random() < 0.3 ? 1 : 0));
      row.textContent = ''; row.appendChild(paint(text.slice(0, n))); row.appendChild(caret);
      if (n < text.length) timer = setTimeout(step, 28 + Math.random() * 40);
      else timer = setTimeout(typeLine, text ? 380 + Math.random() * 300 : 160);
    })();
  }
  function start() { if (running) return; running = true; typeLine(); }
  function stop() { running = false; clearTimeout(timer); }
  // Pre-fill a few lines so the scene is never empty, then type live.
  var pre = Math.min(SNIPPETS.length, MAX - 3);
  SNIPPETS.slice(0, pre).forEach(function (l) { addLine().appendChild(paint(l)); }); i = pre;
  if ('IntersectionObserver' in window) new IntersectionObserver(function (es) { es[0].isIntersecting ? start() : stop(); }).observe(host);
  else start();
  document.addEventListener('visibilitychange', function () { document.hidden ? stop() : start(); });
})();

// ---- Motion system: scroll reveals, header state, progress, parallax, arrows ----
(function () {
  var root = document.documentElement;
  var reduce = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  // Header shadow + scroll progress (cheap: one rAF per scroll burst)
  var hdr = document.querySelector('.site-header');
  var bar = document.createElement('div'); bar.className = 'scroll-progress'; bar.setAttribute('aria-hidden', 'true');
  document.body.appendChild(bar);
  var ticking = false;
  function onScroll() {
    if (ticking) return; ticking = true;
    requestAnimationFrame(function () {
      var y = window.scrollY || root.scrollTop;
      if (hdr) hdr.classList.toggle('scrolled', y > 8);
      var max = root.scrollHeight - window.innerHeight;
      bar.style.transform = 'scaleX(' + (max > 0 ? Math.min(1, y / max) : 0) + ')';
      ticking = false;
    });
  }
  window.addEventListener('scroll', onScroll, { passive: true }); onScroll();

  // Wrap trailing arrows in links so they can slide on hover
  document.querySelectorAll('a').forEach(function (a) {
    var last = a.lastChild;
    if (!last || last.nodeType !== 3) return;
    var m = last.nodeValue.match(/^([\s\S]*?)\s*(→|↗)\s*$/);
    if (!m) return;
    last.nodeValue = m[1] + ' ';
    var s = document.createElement('span'); s.className = 'arr'; s.setAttribute('aria-hidden', 'true'); s.textContent = m[2];
    a.appendChild(s); a.classList.add('has-arr');
  });

  if (reduce || !('IntersectionObserver' in window)) return;
  root.classList.add('motion');

  // Scroll reveal: tag common blocks, stagger siblings, reveal once
  var SEL = ['.band h2', '.band-sm h2', '.band .lead', '.sec-head', '.card', '.tile', '.svc-card', '.case', '.stack-group', '.group-card',
    '.route .stop', '.route-v .step', '.faq details', '.case-hero-shot .dmock', '.checklist li', '.marquee', 'section.red .wrap', '.form', '.side',
    '.post-card', 'dl.grid > div', '.page-hero h1', '.page-hero .lead'].join(',');
  var els = Array.prototype.filter.call(document.querySelectorAll(SEL), function (el) { return !el.closest('.hero') && !el.closest('.rv'); });
  var groups = new Map();
  els.forEach(function (el) {
    el.classList.add('rv');
    var p = el.parentElement, n = groups.get(p) || 0; groups.set(p, n + 1);
    el.style.setProperty('--rv-d', Math.min(n, 8) * 70 + 'ms');
  });
  var io = new IntersectionObserver(function (entries) {
    entries.forEach(function (e) { if (e.isIntersecting) { e.target.classList.add('in'); io.unobserve(e.target); } });
  }, { rootMargin: '0px 0px -8% 0px', threshold: 0.08 });
  els.forEach(function (el) { io.observe(el); });
  // Route lines draw when their list enters view
  var lio = new IntersectionObserver(function (entries) {
    entries.forEach(function (e) { if (e.isIntersecting) { e.target.classList.add('drawn'); lio.unobserve(e.target); } });
  }, { threshold: 0.25 });
  document.querySelectorAll('.route, .route-v').forEach(function (r) { lio.observe(r); });
  // Safety net: never leave content hidden (print, odd browsers)
  window.addEventListener('beforeprint', function () { els.forEach(function (el) { el.classList.add('in'); }); });

  // Hero art: gentle pointer parallax on desktop
  var art = document.querySelector('.hero-art');
  var hero = document.querySelector('.hero');
  if (art && hero && window.matchMedia('(pointer: fine)').matches) {
    var raf = 0, tx = 0, ty = 0;
    hero.addEventListener('pointermove', function (ev) {
      var r = hero.getBoundingClientRect();
      tx = ((ev.clientX - r.left) / r.width - 0.5) * 2; ty = ((ev.clientY - r.top) / r.height - 0.5) * 2;
      if (!raf) raf = requestAnimationFrame(function () { art.style.setProperty('--px', (tx * 10).toFixed(1) + 'px'); art.style.setProperty('--py', (ty * 8).toFixed(1) + 'px'); art.style.setProperty('--rx', (-ty * 2.5).toFixed(2) + 'deg'); art.style.setProperty('--ry', (tx * 3.5).toFixed(2) + 'deg'); raf = 0; });
    });
    hero.addEventListener('pointerleave', function () { ['--px', '--py', '--rx', '--ry'].forEach(function (k) { art.style.setProperty(k, k[2] === 'r' ? '0deg' : '0px'); }); });
  }
})();
// Start the hero float after its entrance finishes
(function () { var a = document.querySelector('.hero-art'); if (a) a.addEventListener('animationend', function f() { a.classList.add('floating'); a.removeEventListener('animationend', f); }); })();

// ---- Live product previews: drive --e (entry) and --p (scroll-through) on each device mock ----
(function () {
  'use strict';
  var els = [].slice.call(document.querySelectorAll('.dmock.live'));
  if (!els.length) return;
  var reduce = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  if (reduce) return;
  var clamp = function (v) { return v < 0 ? 0 : v > 1 ? 1 : v; };
  var ticking = false;
  function update() {
    ticking = false;
    var vh = window.innerHeight;
    els.forEach(function (el) {
      var r = el.getBoundingClientRect();
      if (r.bottom < -100 || r.top > vh + 100) return;
      el.style.setProperty('--e', clamp((vh - r.top) / (vh * 0.6)).toFixed(3));
      el.style.setProperty('--p', clamp((vh - r.top) / (vh + r.height)).toFixed(3));
    });
  }
  function onScroll() { if (!ticking) { ticking = true; requestAnimationFrame(update); } }
  window.addEventListener('scroll', onScroll, { passive: true });
  window.addEventListener('resize', onScroll);
  update();
  if ('IntersectionObserver' in window) {
    var io = new IntersectionObserver(function (es) {
      es.forEach(function (x) { x.target.classList.toggle('on', x.isIntersecting); });
    }, { threshold: 0.45 });
    els.forEach(function (el) { io.observe(el); });
  } else els.forEach(function (el) { el.classList.add('on'); });

  // ---- Project showcase: swipe on phones, with Previous/Next buttons and arrow keys ----
  document.querySelectorAll('.show-nav').forEach(function (nav) {
    var row = document.getElementById(nav.getAttribute('data-for'));
    if (!row) return;
    var cards = row.children, count = nav.querySelector('.show-count');
    var current = function () {
      var mid = row.scrollLeft + row.clientWidth / 2, best = 0, d = Infinity;
      for (var k = 0; k < cards.length; k++) { var c = cards[k], m = c.offsetLeft + c.offsetWidth / 2, x = Math.abs(m - mid); if (x < d) { d = x; best = k; } }
      return best;
    };
    var go = function (k) { k = Math.max(0, Math.min(cards.length - 1, k)); cards[k].scrollIntoView({ behavior: 'smooth', block: 'nearest', inline: 'center' }); };
    nav.querySelectorAll('[data-dir]').forEach(function (b) { b.addEventListener('click', function () { go(current() + Number(b.getAttribute('data-dir'))); }); });
    row.addEventListener('keydown', function (e) { if (e.key === 'ArrowRight') { e.preventDefault(); go(current() + 1); } else if (e.key === 'ArrowLeft') { e.preventDefault(); go(current() - 1); } });
    var t; row.addEventListener('scroll', function () { clearTimeout(t); t = setTimeout(function () { if (count) count.textContent = (current() + 1) + ' / ' + cards.length; }, 80); }, { passive: true });
  });
})();

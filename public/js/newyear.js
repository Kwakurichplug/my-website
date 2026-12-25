(function () {
  'use strict';
  document.documentElement.classList.add('js');
  var root = document.querySelector('.ny'); if (!root) return;
  var $ = function (s, r) { return (r || root).querySelector(s); }, $$ = function (s, r) { return Array.prototype.slice.call((r || root).querySelectorAll(s)); };
  var PREVIEW = !!window.MJ_PREVIEW;
  var CUR = { ghs: 'GH₵', cad: 'CA$' }, STEP = { ghs: 5, cad: 1 };

  // ---- Ghana or Canada prices ----
  function setCur(c) {
    root.classList.toggle('cad', c === 'cad');
    try { sessionStorage.setItem('ny-cur', c); } catch (e) { /* private mode */ }
    $$('[data-cur]').forEach(function (b) { b.setAttribute('aria-pressed', b.getAttribute('data-cur') === c ? 'true' : 'false'); });
  }
  var zone = ''; try { zone = Intl.DateTimeFormat().resolvedOptions().timeZone || ''; } catch (e) { }
  setCur(/^(America|Canada|US)\//.test(zone) ? 'cad' : 'ghs');
  $$('[data-cur]').forEach(function (b) { b.addEventListener('click', function () { setCur(b.getAttribute('data-cur')); }); });
  var country = $('#f-country');
  if (country) country.addEventListener('change', function () { if (country.value === 'Ghana') setCur('ghs'); else if (country.value) setCur('cad'); });

  // ---- the visitor's own name: on the street, on every design and on the sample phone ----
  var nameBox = $('#shop-name'), shopField = $('#f-shop'), touchedShop = false;
  function recall(k) { try { return sessionStorage.getItem(k) || ''; } catch (e) { return ''; } }
  function keep(k, v) { try { sessionStorage.setItem(k, v); } catch (e) { /* private mode: it just isn't remembered */ } }
  function shop() { return (nameBox.value || '').trim() || 'Your Business'; }
  function paintName() {
    var v = nameBox.value.trim();
    $$('[data-shop]').forEach(function (b) { b.textContent = v || b.getAttribute('data-shop') || 'Your Business'; });
    $$('[data-sign]').forEach(function (b) {
      var t = v || b.getAttribute('data-sign'); b.textContent = t;
      b.style.fontSize = t.length > 17 ? 'calc(' + (17.5 / t.length).toFixed(2) + ' * var(--sf))' : '';
    });
    if (shopField && !touchedShop && v) shopField.value = v;
  }
  nameBox.addEventListener('input', function () { keep('ny-shop', nameBox.value.trim()); paintName(); });
  if (shopField) shopField.addEventListener('input', function () { touchedShop = true; });
  if (recall('ny-shop')) nameBox.value = recall('ny-shop');
  paintName();

  // ---- the design they liked on its own page ----
  var designField = $('#f-design');
  if (designField && !designField.value && recall('ny-design')) designField.value = recall('ny-design');
  if (designField && designField.selectedIndex < 0) designField.selectedIndex = 0;

  // ---- things that move only while they are on screen ----
  var still = matchMedia('(prefers-reduced-motion:reduce)').matches;
  function seen(el, fn) {
    if (!('IntersectionObserver' in window)) return fn(true);
    new IntersectionObserver(function (es) { fn(es[es.length - 1].isIntersecting); }).observe(el);
  }

  // The street drifts slowly, can be dragged, and its lights come on one by one.
  function light(li, wait) {
    setTimeout(function () {
      var im = $('.on', li), go = function () { li.classList.add('lit'); };
      if (im.decode) im.decode().then(go, go); else go();
    }, wait);
  }
  function startStreet(street, row, hold) {
    var W = row.scrollWidth / 2, dur = W / 22 * 1000, held = false, on = true, drag = null, slide = 0;
    var anim = row.animate([{ transform: 'translate3d(0,0,0)' }, { transform: 'translate3d(-50%,0,0)' }], { duration: dur, iterations: Infinity });
    function run() { if (!held && on && !drag && !slide) anim.play(); else anim.pause(); }
    function move(t) { anim.currentTime = ((t % dur) + dur) % dur; }
    function glide(v) {
      v *= 0.95;
      if (Math.abs(v) < 0.03) { slide = 0; run(); return; }
      move(Number(anim.currentTime) - v * 16 / W * dur);
      slide = requestAnimationFrame(function () { glide(v); });
    }
    addEventListener('resize', function () { W = row.scrollWidth / 2; });
    seen(street, function (v) { on = v; run(); });
    hold.addEventListener('click', function () {
      held = !held; hold.setAttribute('aria-pressed', held ? 'true' : 'false');
      hold.textContent = held ? 'Let it move' : 'Pause the street'; run();
    });
    street.addEventListener('pointerdown', function (e) {
      if (e.pointerType === 'mouse' && e.button) return;
      cancelAnimationFrame(slide); slide = 0;
      drag = { x: e.clientX, t: Number(anim.currentTime) || 0, lx: e.clientX, lt: e.timeStamp, v: 0 }; run();
    });
    street.addEventListener('pointermove', function (e) {
      if (!drag) return;
      var dx = e.clientX - drag.x;
      if (Math.abs(dx) > 6 && street.setPointerCapture) { try { street.setPointerCapture(e.pointerId); } catch (x) { /* the finger already left */ } }
      drag.v = 0.7 * drag.v + 0.3 * (e.clientX - drag.lx) / Math.max(1, e.timeStamp - drag.lt);
      drag.lx = e.clientX; drag.lt = e.timeStamp;
      move(drag.t - dx / W * dur);
    });
    function release() { if (!drag) return; var v = drag.v; drag = null; glide(v); }
    street.addEventListener('pointerup', release); street.addEventListener('pointercancel', release);
  }
  var street = $('[data-street]'), row = street && $('ul', street);
  if (row) {
    var shopsUp = $$('li', row), half = shopsUp.length / 2;
    shopsUp.forEach(function (li, i) { light(li, still ? 0 : 450 + (i % half) * 420); });
    if (!(navigator.connection && navigator.connection.saveData)) {
      var fetchAll = function () { setTimeout(function () { $$('img[loading=lazy]', row).forEach(function (im) { im.loading = 'eager'; }); }, 300); };
      if (document.readyState === 'complete') fetchAll(); else addEventListener('load', fetchAll);
    }
    if (still || !row.animate) root.classList.add('no-anim'); else startStreet(street, row, $('[data-hold]'));
  }

  // Warm lights drifting down, the way snow falls.
  function lights(c) {
    var x = c.getContext('2d'), dpr = Math.min(2, devicePixelRatio || 1), w = 0, h = 0, bits = [], on = false, last = 0, frame = 0;
    var glow = document.createElement('canvas'); glow.width = 64; glow.height = 64;
    var g = glow.getContext('2d'), gr = g.createRadialGradient(32, 32, 0, 32, 32, 32);
    gr.addColorStop(0, 'rgba(255,246,214,1)'); gr.addColorStop(0.16, 'rgba(255,214,130,.95)');
    gr.addColorStop(0.42, 'rgba(255,170,70,.28)'); gr.addColorStop(1, 'rgba(255,150,50,0)');
    g.fillStyle = gr; g.fillRect(0, 0, 64, 64);
    function bit(any) {
      var z = Math.random();
      return { x: Math.random() * w, y: any ? Math.random() * h : -20, z: z, r: 5 + z * z * 15, v: 12 + z * 26, a: Math.random() * 6.3, s: 0.4 + Math.random() * 0.8, k: 6 + Math.random() * 16 };
    }
    function size() {
      var b = c.getBoundingClientRect(); w = b.width; h = b.height; c.width = w * dpr; c.height = h * dpr;
      var n = Math.round(Math.min(70, Math.max(26, w * h / 11000)));
      while (bits.length < n) bits.push(bit(true));
      bits.length = n;
    }
    function draw(t) {
      frame = 0; if (!on) return;
      var dt = Math.min(0.05, (t - last) / 1000 || 0); last = t;
      x.setTransform(dpr, 0, 0, dpr, 0, 0); x.clearRect(0, 0, w, h); x.globalCompositeOperation = 'lighter';
      for (var i = 0; i < bits.length; i++) {
        var p = bits[i]; p.y += p.v * dt; p.a += p.s * dt;
        if (p.y > h + 20) { bits[i] = bit(false); continue; }
        x.globalAlpha = (0.35 + 0.5 * p.z) * (0.72 + 0.28 * Math.sin(p.a * 3.1));
        x.drawImage(glow, p.x + Math.sin(p.a) * p.k - p.r, p.y - p.r, p.r * 2, p.r * 2);
      }
      frame = requestAnimationFrame(draw);
    }
    size();
    var was = innerWidth;
    addEventListener('resize', function () { if (innerWidth !== was) { was = innerWidth; size(); } });
    seen(c, function (v) { on = v; if (on && !frame) frame = requestAnimationFrame(draw); });
  }
  if (!still) $$('canvas.lights').forEach(lights);

  // ---- the wall of designs ----
  $$('[data-g]').forEach(function (b) {
    b.addEventListener('click', function () {
      var g = b.getAttribute('data-g');
      $$('[data-g]').forEach(function (y) { y.setAttribute('aria-pressed', y === b ? 'true' : 'false'); });
      $$('.wall > li').forEach(function (li) { li.hidden = !!g && li.getAttribute('data-groups').split(' ').indexOf(g) < 0; });
    });
  });

  // ---- tabs ----
  var tabs = $$('[role=tab]');
  function open(i, focus) {
    tabs.forEach(function (t, j) {
      var on = i === j; t.setAttribute('aria-selected', on ? 'true' : 'false'); t.tabIndex = on ? 0 : -1;
      document.getElementById(t.getAttribute('aria-controls')).hidden = !on;
      $('[data-say="' + t.getAttribute('data-tab') + '"]').hidden = !on;
    });
    if (focus) tabs[i].focus();
  }
  tabs.forEach(function (t, i) {
    t.addEventListener('click', function () { open(i); });
    t.addEventListener('keydown', function (e) {
      var k = { ArrowRight: i + 1, ArrowDown: i + 1, ArrowLeft: i - 1, ArrowUp: i - 1, Home: 0, End: tabs.length - 1 }[e.key];
      if (k === undefined) return; e.preventDefault(); open((k + tabs.length) % tabs.length, true);
    });
  });

  // ---- Open Door: tap a product to order ----
  var order = $('.ps-order'), lastTap = null;
  $$('[data-order]').forEach(function (b) {
    b.addEventListener('click', function () {
      lastTap = b; $('.ps-msg').textContent = 'Hello ' + shop() + ', I’d like 1 ' + b.getAttribute('data-name') + '. Can you deliver it today?';
      order.hidden = false; $('[data-close]').focus({ preventScroll: true });
    });
  });
  $('[data-close]').addEventListener('click', function () { order.hidden = true; if (lastTap) lastTap.focus({ preventScroll: true }); });

  // ---- Warm Welcome: change a price, see it in the shop ----
  $$('[data-step]').forEach(function (b) {
    if (b.tagName !== 'BUTTON') return;
    b.addEventListener('click', function () {
      var id = b.getAttribute('data-for'), up = Number(b.getAttribute('data-step')), cad = root.classList.contains('cad'), k = cad ? 'cad' : 'ghs', now = 0;
      $$('[data-price="' + id + '"]').forEach(function (p) {
        now = Math.max(STEP[k], Number(p.getAttribute('data-' + k)) + up * STEP[k]); p.setAttribute('data-' + k, now);
        p.querySelector('.c-' + k).textContent = CUR[k] + now;
      });
      $('.ps-saved').textContent = 'Saved. Your shop now shows ' + CUR[k] + now + '.';
    });
  });

  // ---- Full House: move an order along ----
  var steps = $('.ps-steps'), next = $('[data-next]'), at = 1;
  var SAY = ['', 'Paid. We’re packing it now.', 'Packed. It leaves the shop soon.', 'On the way to Osu.', 'Delivered. Thank you, Ama.'];
  var DO = ['', 'Mark as packed', 'Send it out', 'Mark as delivered', 'Start again'];
  function paint() {
    $$('li', steps).forEach(function (li, i) { li.className = i < at ? 'on' + (i < at - 1 ? ' past' : '') : ''; if (i === at - 1) li.setAttribute('aria-current', 'step'); else li.removeAttribute('aria-current'); });
    $('.ps-now').textContent = SAY[at]; next.textContent = DO[at];
  }
  paint(); next.addEventListener('click', function () { at = at === 4 ? 1 : at + 1; paint(); });

  // ---- before and after ----
  $$('.cmp').forEach(function (c) { var r = $('input', c); r.addEventListener('input', function () { c.style.setProperty('--at', r.value + '%'); }); });
  $$('[data-cmp]').forEach(function (b) {
    b.addEventListener('click', function () {
      $$('[data-cmp]').forEach(function (y) { var me = y === b; y.setAttribute('aria-pressed', me ? 'true' : 'false'); $('#cmp-' + y.getAttribute('data-cmp')).hidden = !me; });
    });
  });

  // ---- choose a package, then the form ----
  $$('[data-pick]').forEach(function (a) { a.addEventListener('click', function () { var r = $('input[name=package][value="' + a.getAttribute('data-pick') + '"]'); if (r) r.checked = true; }); });

  // ---- forms ----
  function clear(f) { $$('.err', f).forEach(function (x) { x.classList.remove('err'); }); $$('.error-msg', f).forEach(function (x) { x.remove(); }); $$('[aria-invalid]', f).forEach(function (x) { x.removeAttribute('aria-invalid'); x.removeAttribute('aria-describedby'); }); }
  function bad(el, msg) {
    var box = el.closest('.fl'); if (!box) return; box.classList.add('err');
    var m = document.createElement('p'); m.className = 'error-msg'; m.textContent = msg; m.id = (el.id || el.form.id + '-' + el.name) + '-e'; box.appendChild(m);
    el.setAttribute('aria-invalid', 'true'); el.setAttribute('aria-describedby', m.id);
  }
  function check(f) {
    clear(f); var first = null;
    $$('input,select,textarea', f).forEach(function (el) {
      if (el.type === 'hidden' || el.type === 'radio' || el.name === 'website_url') return;
      var v = (el.value || '').trim(), m = '';
      if (el.type === 'checkbox') { if (el.required && !el.checked) m = 'Please tick this so we can answer you.'; }
      else if (el.required && !v) m = el.tagName === 'SELECT' ? 'Please choose one.' : 'Please fill this in.';
      else if (el.name === 'name' && v.length < 2) m = 'Please write your name.';
      else if (el.type === 'email' && v && !/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(v)) m = 'That email doesn’t look complete.';
      else if (el.type === 'tel' && v && v.replace(/\D/g, '').length < 7) m = 'That number looks too short.';
      if (m) { bad(el, m); first = first || el; }
    });
    if (first) first.focus();
    return !first;
  }
  function done(f, partner) {
    var name = f.elements.name.value.trim().split(/\s+/)[0], box = document.createElement('div');
    box.className = 'ny-form form-done'; box.tabIndex = -1;
    var h = document.createElement('h3'), p = document.createElement('p');
    h.textContent = 'Thank you, ' + name + '.';
    p.textContent = partner ? 'We have your idea. We’ll read it properly and answer you.' : 'We have your request. We’ll answer on WhatsApp or by email, usually within one business day.';
    box.appendChild(h); box.appendChild(p);
    if (PREVIEW) { var q = document.createElement('p'); q.textContent = 'This is a preview, so nothing was sent.'; box.appendChild(q); }
    f.replaceWith(box); box.focus();
  }
  $$('form.ny-form').forEach(function (f) {
    var partner = f.id === 'partner-form', btn = $('button[type=submit]', f), st = $('.form-status', f), label = btn.textContent;
    f.addEventListener('submit', function (e) {
      e.preventDefault(); st.textContent = '';
      if (!check(f)) return;
      if (PREVIEW) return done(f, partner);
      btn.disabled = true; btn.textContent = 'Sending';
      fetch(f.getAttribute('action'), { method: 'POST', headers: { 'Content-Type': 'application/x-www-form-urlencoded', Accept: 'application/json' }, body: new URLSearchParams(new FormData(f)) })
        .then(function (r) { return r.json(); })
        .then(function (j) {
          if (j.ok) return done(f, partner);
          btn.disabled = false; btn.textContent = label;
          if (j.errors) { var first = null; Object.keys(j.errors).forEach(function (k) { var el = f.elements[k === 'description' ? 'idea' : k]; if (el && el.closest) { bad(el, j.errors[k]); first = first || el; } }); if (first) first.focus(); }
          st.textContent = j.message || 'Please check the marked fields.';
        })
        .catch(function () { btn.disabled = false; btn.textContent = label; st.textContent = 'That didn’t go through. Check your connection and press the button again.'; });
    });
  });

})();

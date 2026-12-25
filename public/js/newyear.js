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
    $$('[data-cur]').forEach(function (b) { b.setAttribute('aria-pressed', b.getAttribute('data-cur') === c ? 'true' : 'false'); });
  }
  var zone = ''; try { zone = Intl.DateTimeFormat().resolvedOptions().timeZone || ''; } catch (e) { }
  setCur(/^(America|Canada|US)\//.test(zone) ? 'cad' : 'ghs');
  $$('[data-cur]').forEach(function (b) { b.addEventListener('click', function () { setCur(b.getAttribute('data-cur')); }); });
  var country = $('#f-country');
  if (country) country.addEventListener('change', function () { if (country.value === 'Ghana') setCur('ghs'); else if (country.value) setCur('cad'); });

  // ---- the shop's own name on the sample ----
  var nameBox = $('#shop-name'), shopField = $('#f-shop'), touchedShop = false;
  function shop() { return (nameBox.value || '').trim() || 'Your Shop'; }
  nameBox.addEventListener('input', function () {
    $$('[data-shop]').forEach(function (b) { b.textContent = shop(); });
    if (shopField && !touchedShop) shopField.value = nameBox.value.trim();
  });
  if (shopField) shopField.addEventListener('input', function () { touchedShop = true; });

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
  var cmp = $('.cmp'), range = cmp && $('input', cmp);
  if (range) range.addEventListener('input', function () { cmp.style.setProperty('--at', range.value + '%'); });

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

  // ---- the small bar on phones: shown between the first screen and the packages, and after them until the form ----
  var bar = $('.ny-bar');
  if (bar && 'IntersectionObserver' in window) {
    var seen = {}, obs = new IntersectionObserver(function (es) {
      es.forEach(function (x) { seen[x.target.className] = x.isIntersecting; });
      bar.hidden = Object.keys(seen).some(function (k) { return seen[k]; });
    });
    ['.ny-hero', '.ny-demo', '.ny-pk', '.ny-book', '.ny-partner'].forEach(function (s) { var el = $(s); if (el) obs.observe(el); });
    var foot = document.querySelector('.site-footer'); if (foot) obs.observe(foot);
  }
})();

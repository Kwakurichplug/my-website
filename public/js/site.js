(function () {
  'use strict';
  document.documentElement.classList.add('js');

  // ---- Mobile menu ----
  var hdr = document.querySelector('.site-header');
  var toggle = document.querySelector('.menu-toggle');
  if (hdr && toggle) {
    toggle.addEventListener('click', function () {
      var open = hdr.classList.toggle('open');
      toggle.setAttribute('aria-expanded', open ? 'true' : 'false');
      toggle.setAttribute('aria-label', open ? 'Close menu' : 'Open menu');
      document.body.style.overflow = open ? 'hidden' : '';
    });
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
  document.querySelectorAll('form[action="/api/leads"]').forEach(function (f) {
    ['landing_page', 'referrer', 'utm_source', 'utm_medium', 'utm_campaign'].forEach(function (k) {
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
    "// Hold the buyer's payment until delivery is confirmed",
    "export async function createEscrow(order) {",
    "  const payment = await momo.collect({",
    "    amount: order.total, currency: 'GHS',",
    "    phone: order.buyer.phone,",
    "  });",
    "  await db.escrow.insert({ orderId: order.id, status: 'HELD' });",
    "  return { ok: true, ref: payment.reference };",
    "}",
    "",
    "bot.on('message', async (ctx) => {",
    "  const items = await catalogue.search(ctx.text);",
    "  await ctx.reply(formatMenu(items), { buttons: ['Add to cart'] });",
    "});",
    "",
    "def suggest_reply(question: str) -> str:",
    "    docs = vector_store.search(question, k=4)",
    "    return llm.answer(question, context=docs)",
    "",
    "app.post('/api/leads', rateLimit(5), async (req, res) => {",
    "  const lead = validate(req.body);",
    "  await notifyTeam(lead);  // reply within one business day",
    "  res.json({ ok: true });",
    "});",
    "",
    "deploy --service web --env production  ✓ live"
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

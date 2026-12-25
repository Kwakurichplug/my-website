// The guide page: the running clock, questions, and the owner's editing. Everything still works as plain forms without it, except asking.
(function () {
  var $ = function (s, r) { return (r || document).querySelector(s); }, $$ = function (s, r) { return [].slice.call((r || document).querySelectorAll(s)); };
  // Which day it is depends on where the person is, so the server gets the phone's own time zone.
  try {
    var z = Intl.DateTimeFormat().resolvedOptions().timeZone, had = (document.cookie.match(/(?:^|; )mj_tz=([^;]*)/) || [])[1];
    if (z && decodeURIComponent(had || '') !== z) {
      document.cookie = 'mj_tz=' + encodeURIComponent(z) + '; path=/admin; max-age=31536000; samesite=lax' + (location.protocol === 'https:' ? '; secure' : '');
      if (document.cookie.indexOf('mj_tz=') > -1 && !sessionStorage.getItem('mj-tz')) { sessionStorage.setItem('mj-tz', '1'); location.reload(); return; }
    }
  } catch (e) { /* the server falls back to Accra */ }
  var hi = $('[data-greet]'); if (hi) { var h = new Date().getHours(); hi.textContent = hi.textContent.replace('Hello', h < 5 ? 'Good evening' : h < 12 ? 'Good morning' : h < 17 ? 'Good afternoon' : 'Good evening'); }
  var hm = function (m) { m = Math.max(0, Math.round(m)); var a = Math.floor(m / 60), r = m % 60; return a ? a + ' h' + (r ? ' ' + r + ' min' : '') : r + ' min'; };

  // The clock moves by itself while the page is open. A reload never takes away something being typed or read.
  var idle = function () { return !$('.g-an') && !$$('textarea').some(function (x) { return x.value !== x.defaultValue; }) && !$('.g-day details[open], .g-more[open], .g-a input:focus'); };
  var w = $('[data-worked]');
  if (w) {
    var start = Date.now(), base = +w.dataset.worked, left = $('[data-left]'), lit = function (m) { return Math.min(24, Math.floor(m / total * 24)); }, total = left ? +left.dataset.left : 0, was = total ? lit(base) : 0;
    var tick = function () { var m = base + (Date.now() - start) / 6e4; w.textContent = hm(m); if (left) { left.textContent = total > m ? hm(total - m) + ' to go' : 'your day is full'; if (lit(m) > was && idle()) location.reload(); } };
    setInterval(tick, 15000); document.addEventListener('visibilitychange', function () { if (!document.hidden) { if (Date.now() - start > 30 * 6e4 && idle()) location.reload(); else tick(); } });
  }

  // Asking.
  var f = $('[data-ask]');
  if (f && !('off' in f.dataset)) {
    var box = $('.g-talk'), t = $('textarea', f), go = $('.btn', f), boss = f.dataset.boss, turns = [], busy = false;
    var el = function (tag, cls, text) { var e = document.createElement(tag); if (cls) e.className = cls; if (text) e.textContent = text; return e; };
    var post = function (url, o) { return fetch(url, { method: 'POST', credentials: 'same-origin', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(o) }).then(function (r) { return r.json().then(function (d) { if (!r.ok) throw new Error(d.error || 'That did not go through.'); return d; }); }); };
    var link = function (href, text) { var a = el('a', '', text); if (/^\/admin(?:[/?]|$)/.test(href)) a.href = href; return a; };
    var pass = function (q, acts) { var b = el('button', '', 'Ask ' + boss); b.type = 'button'; b.onclick = function () { b.disabled = true; post('/admin/guide/send', { q: q }).then(function () { b.replaceWith(el('span', '', 'Sent to ' + boss)); }).catch(function (e) { b.disabled = false; b.textContent = e.message; }); }; acts.appendChild(b); };
    var show = function (q, d) {
      var a = el('div', 'g-an'), acts = el('div', 'acts'), src = d.from === 'owner' ? (boss || 'You') + ' answered this before' : d.from === 'live' ? (d.hidden ? 'I took out ' + d.hidden + (d.hidden === 1 ? ' name or number' : ' names or numbers') + ' before asking' : '') : d.from === 'none' ? '' : d.sure ? (d.title ? 'From the Library: ' + d.title : '') : 'The closest I have is about: ' + (d.q || d.title);
      if (d.why) a.appendChild(el('p', 'g-src', d.why + ' This comes from what is written.'));
      if (src) a.appendChild(el('p', 'g-src', src)); a.appendChild(el('p', 'tx', d.text));
      if (d.go) acts.appendChild(link(d.go.href, d.go.text)); if (d.href) acts.appendChild(link(d.href, 'Read the guide'));
      (d.more || []).slice(0, d.from === 'none' ? 3 : 1).forEach(function (m) { if (m.a) { var b = el('button', '', m.t); b.type = 'button'; b.onclick = function () { ask(m.t); }; acts.appendChild(b); } else if (m.href) acts.appendChild(link(m.href, m.t)); });
      if (boss && d.from !== 'owner') pass(q, acts); if (acts.childNodes.length) a.appendChild(acts); return a;
    };
    var ask = function (q) {
      q = String(q || '').trim(); if (!q || busy) return; busy = true; go.disabled = true; box.appendChild(el('p', 'g-me', q)); var wait = el('div', 'g-an wait', 'One moment'); box.appendChild(wait); wait.scrollIntoView({ block: 'nearest' }); t.value = '';
      post('/admin/guide/ask', { q: q, turns: turns }).then(function (d) { var a = show(q, d); wait.replaceWith(a); turns.push({ me: true, text: q }, { me: false, text: d.text }); turns = turns.slice(-6); a.scrollIntoView({ block: 'nearest' }); })
        .catch(function (e) { wait.className = 'g-an'; wait.textContent = /Failed to fetch|NetworkError|Load failed/.test(e.message) ? 'You seem to be offline. Try again when you have a connection.' : e.message; t.value = q; })
        .then(function () { busy = false; go.disabled = false; });
    };
    f.addEventListener('submit', function (e) { e.preventDefault(); ask(t.value); });
    t.addEventListener('keydown', function (e) { if (e.key === 'Enter' && !e.shiftKey && !e.isComposing && matchMedia('(min-width:1000px)').matches) { e.preventDefault(); ask(t.value); } });
    $$('[data-about]').forEach(function (a) { a.addEventListener('click', function () { if (!t.value) t.value = 'About “' + a.dataset.about + '”: '; setTimeout(function () { t.focus(); t.setSelectionRange(t.value.length, t.value.length); }, 60); }); });
    $$('[data-q]').forEach(function (b) { b.addEventListener('click', function () { ask(b.dataset.q); }); });
  }

  // Boxes that hold one line grow with it, and Enter doesn't break the line.
  var fit = function (x) { x.style.height = 'auto'; x.style.height = x.scrollHeight + 2 + 'px'; };
  $$('.g-line').forEach(fit);
  document.addEventListener('input', function (e) { if (e.target.classList && e.target.classList.contains('g-line')) { if (/\n/.test(e.target.value)) e.target.value = e.target.value.replace(/\s*\n\s*/g, ' '); fit(e.target); } });

  // The owner's editing: order, minutes, adding and removing.
  var ed = $('[data-edit]');
  if (ed) {
    var list = $('[data-parts]', ed), sum = $('[data-total]', ed), want = +ed.dataset.want, dirty = false, wantH = want / 60;
    var count = function () { var a = 0, b = 0; $$('.g-part', list).forEach(function (p) { var m = +$('[name=p_mins]', p).value || 0; if (p.classList.contains('brk')) b += m; else a += m; }); sum.innerHTML = '<b></b><span></span>'; $('b', sum).textContent = hm(a) + ' of work'; $('span', sum).textContent = (a === want ? '' : a < want ? ', ' + hm(want - a) + ' short of ' + wantH + ' hours' : ', ' + hm(a - want) + ' over ' + wantH + ' hours') + ', and ' + hm(b) + ' of breaks'; };
    ed.addEventListener('input', function () { dirty = true; count(); });
    list.addEventListener('click', function (e) {
      var b = e.target.closest('button'), p = b && b.closest('.g-part'); if (!p) return;
      if ('up' in b.dataset && p.previousElementSibling) list.insertBefore(p, p.previousElementSibling); else if ('down' in b.dataset && p.nextElementSibling) list.insertBefore(p.nextElementSibling, p);
      else if ('cut' in b.dataset) { var next = p.nextSibling; p.remove(); var u = document.createElement('li'); u.className = 'g-part'; var r = document.createElement('button'); r.type = 'button'; r.className = 'linkish'; r.textContent = 'Removed. Put it back'; u.appendChild(r); list.insertBefore(u, next); r.onclick = function (x) { x.stopPropagation(); u.replaceWith(p); count(); }; }
      else return; dirty = true; count(); if (!('cut' in b.dataset)) b.focus();
    });
    $$('[data-add]', ed).forEach(function (b) { b.addEventListener('click', function () { var n = $('template[data-new]', ed).content.firstElementChild.cloneNode(true); if (b.dataset.add === 'break') { n.classList.add('brk'); $('[name=p_kind]', n).value = 'break'; $('[name=p_name]', n).value = 'Short break'; $('[name=p_mins]', n).value = 15; $('details', n).hidden = true; } list.appendChild(n); dirty = true; count(); $('[name=p_name]', n).focus(); }); });
    ed.addEventListener('submit', function () { dirty = false; }); addEventListener('beforeunload', function (e) { if (dirty) { e.preventDefault(); e.returnValue = ''; } });
  }
})();

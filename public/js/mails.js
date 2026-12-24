/* Maple Journey Mails: times in the reader's own time zone, new mail without reloading, who is writing, and answers that
   are never lost or sent twice. The page works without this file too. */
(function () {
  var box = document.querySelector('.mm'); if (!box) return;
  var day = 864e5, two = function (n) { return (n < 10 ? '0' : '') + n; };
  function times(root) {
    var now = new Date(), start = new Date(now.getFullYear(), now.getMonth(), now.getDate()).getTime(), full = !box.dataset.list;
    root.querySelectorAll('time[data-t]').forEach(function (t) {
      var d = new Date(t.dataset.t); if (isNaN(d)) return;
      var clock = d.toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' }), at = d.getTime();
      var date = d.toLocaleDateString([], d.getFullYear() === now.getFullYear() ? { day: 'numeric', month: 'short' } : { day: 'numeric', month: 'short', year: 'numeric' });
      t.textContent = at >= start ? clock : at >= start - day ? (full ? 'Yesterday, ' + clock : 'Yesterday') : full ? date + ', ' + clock : at > start - 6 * day ? d.toLocaleDateString([], { weekday: 'short' }) : date;
      t.title = d.toLocaleString();
    });
  }
  times(box);
  function get(u) { return fetch(u, { credentials: 'same-origin', cache: 'no-store' }).then(function (r) { if (!r.ok || r.redirected) throw 0; return r; }); }

  document.addEventListener('submit', function (e) { var q = e.target.getAttribute('data-sure'); if (q && !confirm(q)) e.preventDefault(); });

  // The list: new mail slides in by itself.
  if (box.dataset.list) {
    var rows = document.getElementById('mm-rows'), last = null, find = document.getElementById('mm-q');
    var look = function () {
      if (document.hidden || (find && find.value)) return;
      get('/admin/mails.json').then(function (r) { return r.json(); }).then(function (d) {
        if (last !== null && d.stamp !== last) get(location.pathname + (location.search ? location.search + '&' : '?') + 'part=1').then(function (r) { return r.text(); }).then(function (t) { rows.innerHTML = t; times(rows); });
        last = d.stamp;
        var n = document.querySelector('.mm .chip-f span'); if (n) n.textContent = d.answer;
      }).catch(function () {});
    };
    look(); setInterval(look, 20000); document.addEventListener('visibilitychange', look);
    return;
  }

  // One conversation.
  var id = box.dataset.thread, form = document.getElementById('reply'), body = document.getElementById('mm-body'), live = document.getElementById('mm-live'), key = 'mj-mail-' + id, pinged = 0, told = false;
  if (!id) return;
  var many = document.querySelectorAll('.mm-m'); if (many.length > 2 && !location.hash) { var l = document.getElementById('latest'); if (l) setTimeout(function () { l.scrollIntoView({ block: 'start' }); }, 60); }
  function poll() {
    if (document.hidden) return;
    get('/admin/mails/' + id + '.json').then(function (r) { return r.json(); }).then(function (d) {
      var w = d.writing || [];
      if (d.last !== box.dataset.last && !told) { told = true; live.innerHTML = ''; var b = document.createElement('button'); b.type = 'button'; b.className = 'mm-new'; b.textContent = 'There is a newer email here. Tap to see it.'; b.onclick = function () { keep(); location.hash = ''; location.reload(); }; live.appendChild(b); }
      if (!told) live.textContent = w.length ? w.join(' and ') + (w.length > 1 ? ' are' : ' is') + ' writing an answer…' : '';
    }).catch(function () {});
  }
  setInterval(poll, 8000); document.addEventListener('visibilitychange', poll);

  document.querySelectorAll('.mm-orig').forEach(function (d) {
    var frame = d.querySelector('.mm-frame'), pics = d.querySelector('[data-pics]');
    function load(q) { var f = document.createElement('iframe'); f.setAttribute('sandbox', ''); f.setAttribute('referrerpolicy', 'no-referrer'); f.title = 'The email as it was sent'; f.src = d.dataset.src + q; frame.innerHTML = ''; frame.appendChild(f); }
    d.addEventListener('toggle', function () { if (d.open && !frame.firstChild) load(''); });
    pics.addEventListener('click', function () { load('?pics=1'); pics.parentNode.textContent = 'Pictures from the internet are on for this email.'; });
  });

  if (!form) return;
  function keep() { try { body.value.trim() ? sessionStorage.setItem(key, body.value) : sessionStorage.removeItem(key); } catch (e) {} }
  if (/[?&]sent=1/.test(location.search)) { try { sessionStorage.removeItem(key); } catch (e) {} history.replaceState(null, '', location.pathname); }
  else if (!body.value) { try { body.value = sessionStorage.getItem(key) || ''; } catch (e) {} }
  function grow() { body.style.height = 'auto'; body.style.height = Math.min(520, Math.max(130, body.scrollHeight + 2)) + 'px'; }
  grow();
  body.addEventListener('input', function () {
    grow(); keep();
    if (body.value.trim() && Date.now() - pinged > 8000) { pinged = Date.now(); fetch('/admin/mails/' + id + '/writing', { method: 'POST', credentials: 'same-origin' }).catch(function () {}); }
  });
  form.addEventListener('submit', function (e) {
    var send = form.querySelector('.mm-send');
    if (send.disabled) { e.preventDefault(); return; }
    var m = body.value.match(/\[[^\]\n]{1,60}\]/);
    if (m && !confirm('There is still ' + m[0] + ' in your answer. Send anyway?')) { e.preventDefault(); return; }
    setTimeout(function () { send.disabled = true; send.textContent = 'Sending…'; }, 0);
  });
  addEventListener('pageshow', function (e) { if (e.persisted) { var s = form.querySelector('.mm-send'); s.disabled = false; s.textContent = 'Send'; } });
})();

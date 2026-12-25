/* Guided tours: plain-language help that points at each part of the page.
   Runs once per page the first time someone visits; the ? button replays it. */
(function () {
  var page = document.body.getAttribute('data-page') || '';
  if (page === 'mine' || page === 'all') page = 'queue';
  var TOURS = {
    queue: [
      ['greet', 'This is your home page', 'It shows how many people are waiting for your answer. Each dark part of the leaf is one person, and it lights up when they have one.'],
      ['next', 'Who to answer first', 'The person who has waited longest is on top. Answer by email, WhatsApp or a call. If you already spoke to them, tap “I’ve answered them” and the next person comes up.'],
      ['list', 'Everyone else', 'Each line is one person. Tap a name to open it and reply. A red time means they have waited too long.'],
      ['chips', 'Show only some', 'Tap “New” to see only people nobody has answered yet. Tap “All” to see everyone again.'],
      ['alerts', 'Alerts', 'New messages and reminders for you appear here. You can also turn on phone notifications there.'],
      ['library', 'Help and ready-made messages', 'Guides, checklists and email templates. Open it any time you are not sure what to do.'],
      ['help', 'Need help again?', 'Tap this ? button on any page and I will show you around again.']
    ],
    lead: [
      ['msg', 'Read their message', 'This is what the person wrote to us.'],
      ['tiles', 'Step 1: choose what to say', 'Tap one button. Your email is written for you in a second.'],
      ['message', 'Step 2: check it', 'Read the email. If you see [square brackets], replace them with the right words.'],
      ['docs', 'Add a document (optional)', 'Tap a PDF, like our Company profile, to attach it to your email. Tap again to remove it.'],
      ['send', 'Step 3: send', 'Tap this button. That’s it! Your name and signature are added for you.'],
      ['steps', 'Where this person is', 'After you reply it moves to “Contacted” by itself. When things move forward (a call, a proposal, they say yes), tap the next step.'],
      ['help', 'Need help again?', 'Tap ? any time to see these tips again.']
    ],
    notes: [['push', 'Get alerts on your phone', 'Tap “Turn on notifications” and then “Allow”. You will get a ping the moment someone new contacts us.'], ['help', 'Need help again?', 'Tap ? any time.']],
    library: [['libgrid', 'Your help corner', 'Start with “Your quick-start guide”. Templates have a Copy button, and every page can be printed.'], ['help', 'Need help again?', 'Tap ? any time.']],
    assistant: [['asinput', 'Ask for any text', 'Type what you need in normal words, like “write a thank-you message to a new client”, then tap Send.'], ['help', 'Need help again?', 'Tap ? any time.']],
    phone: [['phstatus', 'You are on the phone line', 'While this says “online”, website calls ring on this device. Keep the portal open, or turn on phone notifications.'], ['phlog', 'Your call log', 'Every call is listed here: green = answered, red = missed or a voice message. Open “Voice messages” to listen, read what they said, call back, then tap “Mark as heard” so nobody calls twice.'], ['help', 'Need help again?', 'Tap ? any time.']],
    settings: [['push', 'Phone notifications', 'Turn them on so you never miss a new message.'], ['sig', 'Your signature', 'This is added under every email you send. You can copy it into your phone’s mail app too.'], ['help', 'Need help again?', 'Tap ? any time.']]
  };
  var steps = TOURS[page]; if (!steps) return;
  var KEY = 'mj-tour-2-' + page;
  function seen() { try { return !!localStorage.getItem(KEY); } catch (e) { return true; } }
  function done() { try { localStorage.setItem(KEY, '1'); } catch (e) {} }
  function find(name) { var els = document.querySelectorAll('[data-tour="' + name + '"]'); for (var i = 0; i < els.length; i++) { var r = els[i].getBoundingClientRect(); if (r.width && r.height) return els[i]; } return null; }

  var shade, ring, pop, idx = 0, list = [];
  function close() { [shade, ring, pop].forEach(function (e) { if (e) e.remove(); }); shade = ring = pop = null; done(); removeEventListener('resize', place); removeEventListener('scroll', place, true); document.removeEventListener('keydown', keys); }
  function keys(e) { if (e.key === 'Escape') close(); if (e.key === 'ArrowRight') go(1); if (e.key === 'ArrowLeft') go(-1); }
  function place() {
    var s = list[idx]; if (!s) return; var el = s.el, r = el.getBoundingClientRect(), pad = 6;
    ring.style.cssText = 'top:' + (r.top - pad) + 'px;left:' + (r.left - pad) + 'px;width:' + (r.width + pad * 2) + 'px;height:' + (r.height + pad * 2) + 'px';
    var pw = Math.min(320, innerWidth - 24), below = r.bottom + 14 + 170 < innerHeight;
    var top = below ? r.bottom + 14 : Math.max(12, r.top - 14 - pop.offsetHeight);
    var left = Math.min(Math.max(12, r.left + r.width / 2 - pw / 2), innerWidth - pw - 12);
    pop.style.cssText = 'top:' + top + 'px;left:' + left + 'px;width:' + pw + 'px';
  }
  function show() {
    var s = list[idx];
    s.el.scrollIntoView({ block: 'center', behavior: 'smooth' });
    pop.innerHTML = '<p class="tour-n">Tip ' + (idx + 1) + ' of ' + list.length + '</p><h3>' + s.t + '</h3><p>' + s.x + '</p><div class="tour-b">' + (idx ? '<button type="button" data-go="-1" class="tour-back">Back</button>' : '<button type="button" data-skip class="tour-back">Skip</button>') + '<button type="button" data-go="1" class="tour-next">' + (idx === list.length - 1 ? 'Got it' : 'Next') + '</button></div>';
    pop.querySelectorAll('[data-go]').forEach(function (b) { b.onclick = function () { go(+b.getAttribute('data-go')); }; });
    var sk = pop.querySelector('[data-skip]'); if (sk) sk.onclick = close;
    setTimeout(place, 320); place();
    var nx = pop.querySelector('.tour-next'); if (nx) nx.focus({ preventScroll: true });
  }
  function go(d) { idx += d; if (idx >= list.length) return close(); if (idx < 0) idx = 0; show(); }
  function start() {
    list = steps.map(function (s) { return { el: find(s[0]), t: s[1], x: s[2] }; }).filter(function (s) { return s.el; });
    if (!list.length || shade) return;
    idx = 0;
    shade = document.createElement('div'); shade.className = 'tour-shade'; shade.onclick = close;
    ring = document.createElement('div'); ring.className = 'tour-ring';
    pop = document.createElement('div'); pop.className = 'tour-pop'; pop.setAttribute('role', 'dialog'); pop.setAttribute('aria-label', 'Tips');
    document.body.appendChild(shade); document.body.appendChild(ring); document.body.appendChild(pop);
    addEventListener('resize', place); addEventListener('scroll', place, true); document.addEventListener('keydown', keys);
    show();
  }
  var btn = document.createElement('button'); btn.type = 'button'; btn.className = 'tour-help'; btn.setAttribute('data-tour', 'help'); btn.setAttribute('aria-label', 'Show me how this page works'); btn.textContent = '?';
  btn.onclick = function () { if (shade) close(); start(); };
  document.body.appendChild(btn);
  if (!seen()) setTimeout(start, document.getElementById('mj-splash') ? 1400 : 600);
})();

/* Ink: turns finger strokes, or a typed name, into one clean outline.
   The same file runs in the browser (what the director sees) and on the server (what goes on a document),
   so the two can never differ. Units: the signing pad is always 200 units high. */
(function (root, make) { if (typeof module === 'object' && module.exports) module.exports = make(); else root.Ink = make(); })(this, function () {
  'use strict';
  var MAX_STROKES = 60, MAX_POINTS = 4000, PAD_H = 200, PAD_W = 1400;
  var n1 = function (v) { return Math.round(v * 10) / 10; };

  // Accepts only plain numbers inside the pad. Returns null for anything else.
  function clean(strokes) {
    if (!Array.isArray(strokes) || !strokes.length || strokes.length > MAX_STROKES) return null;
    var total = 0, out = [];
    for (var i = 0; i < strokes.length; i++) {
      var s = strokes[i]; if (!Array.isArray(s) || !s.length) return null;
      total += s.length; if (total > MAX_POINTS) return null;
      var last = 0, one = [];
      for (var j = 0; j < s.length; j++) {
        var p = s[j]; if (!Array.isArray(p) || p.length !== 3) return null;
        var x = p[0], y = p[1], t = p[2];
        if (typeof x !== 'number' || typeof y !== 'number' || typeof t !== 'number' || !isFinite(x) || !isFinite(y) || !isFinite(t)) return null;
        if (x < -20 || x > PAD_W || y < -20 || y > PAD_H + 20 || t < 0 || t > 36e5) return null;
        t = Math.max(last, t); last = t; one.push([n1(x), n1(y), Math.round(t)]);
      }
      out.push(one);
    }
    return out;
  }

  // A dot, a tap or a tiny scribble isn't a signature.
  function enough(strokes) {
    var len = 0, x0 = 1e9, x1 = -1e9;
    strokes.forEach(function (s) { for (var i = 0; i < s.length; i++) { x0 = Math.min(x0, s[i][0]); x1 = Math.max(x1, s[i][0]); if (i) len += Math.hypot(s[i][0] - s[i - 1][0], s[i][1] - s[i - 1][1]); } });
    return len > 140 && x1 - x0 > 45;
  }

  // One stroke as a filled shape: thinner when the finger moves fast, like a real pen.
  function outline(s) {
    var pts = [s[0].slice()], i;
    for (i = 1; i < s.length; i++) {
      var q = pts[pts.length - 1], k = 0.55, x = q[0] + (s[i][0] - q[0]) * k, y = q[1] + (s[i][1] - q[1]) * k;
      if (Math.hypot(x - q[0], y - q[1]) > 0.9) pts.push([x, y, s[i][2]]);
    }
    var end = s[s.length - 1], lp = pts[pts.length - 1];
    if (Math.hypot(end[0] - lp[0], end[1] - lp[1]) > 0.5) pts.push(end.slice());
    if (pts.length < 2 || (pts.length < 4 && Math.hypot(end[0] - s[0][0], end[1] - s[0][1]) < 3)) {
      var r = 2.6, cx = s[0][0], cy = s[0][1];
      return 'M' + n1(cx - r) + ' ' + n1(cy) + 'a' + r + ' ' + r + ' 0 1 0 ' + 2 * r + ' 0a' + r + ' ' + r + ' 0 1 0 ' + -2 * r + ' 0Z';
    }
    var w = 2.3, L = [], R = [], n = pts.length;
    for (i = 0; i < n; i++) {
      var a = pts[Math.max(0, i - 1)], b = pts[Math.min(n - 1, i + 1)], dx = b[0] - a[0], dy = b[1] - a[1], d = Math.hypot(dx, dy) || 1;
      var speed = d / Math.max(4, b[2] - a[2]), want = Math.max(0.95, 2.9 - speed * 1.55);
      w += (want - w) * 0.28;
      var taper = Math.min(1, 0.45 + i * 0.16, 0.3 + (n - 1 - i) * 0.16), h = w * taper;
      L.push([pts[i][0] - dy / d * h, pts[i][1] + dx / d * h]); R.push([pts[i][0] + dy / d * h, pts[i][1] - dx / d * h]);
    }
    var ring = L.concat(R.reverse()), m = ring.length, path = 'M' + n1((ring[m - 1][0] + ring[0][0]) / 2) + ' ' + n1((ring[m - 1][1] + ring[0][1]) / 2);
    for (i = 0; i < m; i++) { var c = ring[i], e = ring[(i + 1) % m]; path += 'Q' + n1(c[0]) + ' ' + n1(c[1]) + ' ' + n1((c[0] + e[0]) / 2) + ' ' + n1((c[1] + e[1]) / 2); }
    return path + 'Z';
  }
  function box(strokes, pad) {
    var x0 = 1e9, y0 = 1e9, x1 = -1e9, y1 = -1e9;
    strokes.forEach(function (s) { s.forEach(function (p) { x0 = Math.min(x0, p[0]); x1 = Math.max(x1, p[0]); y0 = Math.min(y0, p[1]); y1 = Math.max(y1, p[1]); }); });
    pad = pad === undefined ? 5 : pad;
    return [n1(x0 - pad), n1(y0 - pad), n1(x1 - x0 + 2 * pad), n1(y1 - y0 + 2 * pad)];
  }
  // {d, box}: the shape and the rectangle around it.
  function drawn(strokes) { return { d: strokes.map(outline).join(''), box: box(strokes) }; }

  // A typed name, letter by letter, from public/js/hands.json. Letters the hand doesn't have are left out.
  function typed(text, hand) {
    if (!hand || !hand.g) return null;
    var x = 0, d = '', prev = '', lo = 1e9, hi = -1e9, x0 = 1e9, x1 = -1e9;
    String(text).normalize('NFC').split('').forEach(function (c) {
      var g = hand.g[c]; if (!g) return;
      if (prev && hand.k[prev + c]) x += hand.k[prev + c];
      if (g[1]) d += move(g[1], x, function (px, py) { x0 = Math.min(x0, px); x1 = Math.max(x1, px); lo = Math.min(lo, py); hi = Math.max(hi, py); });
      x += g[0]; prev = c;
    });
    if (!d) return null;
    var k = 0.16; // same height as a drawn one
    return { d: scale(d, k), box: [n1(x0 * k - 5), n1(lo * k - 5), n1((x1 - x0) * k + 10), n1((hi - lo) * k + 10)] };
  }
  var TOK = /([MLHVCQZ])([^MLHVCQZ]*)/g, NUM = /-?\d+(?:\.\d+)?/g;
  // Letter outlines use absolute M L H V C Q Z only.
  function move(d, dx, seen) {
    var cx = 0, cy = 0;
    return d.replace(TOK, function (_, c, a) {
      var v = (a.match(NUM) || []).map(Number), o = [];
      if (c === 'Z') return 'Z';
      if (c === 'H') { v.forEach(function (q) { cx = q + dx; seen(cx, cy); o.push(cx, cy); }); return 'L' + o.join(' '); }
      if (c === 'V') { v.forEach(function (q) { cy = q; seen(cx, cy); o.push(cx, cy); }); return 'L' + o.join(' '); }
      for (var i = 0; i < v.length; i += 2) { cx = v[i] + dx; cy = v[i + 1]; seen(cx, cy); o.push(cx, cy); }
      return c + o.join(' ');
    });
  }
  function scale(d, k) { return d.replace(NUM, function (q) { return n1(q * k); }); }

  return { clean: clean, enough: enough, drawn: drawn, typed: typed, box: box, PAD_H: PAD_H };
});

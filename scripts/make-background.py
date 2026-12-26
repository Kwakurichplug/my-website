#!/usr/bin/env python3
"""Turns one photo into a background: light sizes for phones and computers, and the line that goes in content/backgrounds.json.

  python3 scripts/make-background.py photo.png ama-table --what "A set table by a window" --suits "Restaurants" --out public/img/shops/ama

A tall photo (3 by 4) becomes name-400 and name-800. A wide one (16 by 9) becomes name-800, name-1344 and name-tall-576 for phones.
--stand 0.6  where the product stands in a wide photo, from the left (0 to 1); the phone cut is taken around it.
It works out by itself if words on the photo should be light or dark, and which colour goes behind them. Needs Pillow."""
import argparse, json, os
from PIL import Image, ImageOps

a = argparse.ArgumentParser(); a.add_argument('photo'); a.add_argument('name'); a.add_argument('--what', default=''); a.add_argument('--suits', default='')
a.add_argument('--stand', type=float, default=.6); a.add_argument('--out', default='public/img/bg'); a = a.parse_args()
im = ImageOps.exif_transpose(Image.open(a.photo)).convert('RGB'); tall = im.height > im.width; os.makedirs(a.out, exist_ok=True)

def cut(im, ratio, cx=.5, cy=.5):
    w, h = im.size
    if w / h > ratio: n = round(h * ratio); x = round(min(max(w * cx - n / 2, 0), w - n)); return im.crop((x, 0, x + n, h))
    n = round(w / ratio); y = round(min(max(h * cy - n / 2, 0), h - n)); return im.crop((0, y, w, y + n))
def save(im, w, tag):
    w2 = min(w, im.width); p = f'{a.out}/{a.name}-{tag}.webp'; im.resize((w2, round(w2 * im.height / im.width)), Image.LANCZOS).save(p, quality=81, method=6); print(f'{p}  {os.path.getsize(p) // 1024} KB')

if tall:
    t = cut(im, .73, cy=1); save(t, 400, '400'); save(t, 800, '800'); words = t.crop((0, 0, t.width, t.height // 2))
else:
    w = cut(im, 1.75); save(w, 800, '800'); save(w, 1344, '1344'); save(cut(w, .75, cx=a.stand), 576, 'tall-576'); words = w.crop((0, 0, w.width // 2, w.height))
# the colour behind the words: the middle colour of the part where they sit, pushed lighter or darker until they read well
lin = lambda c: c / 12.92 if c <= .03928 else ((c + .055) / 1.055) ** 2.4
lum = lambda c: sum(k * lin(v / 255) for k, v in zip((.2126, .7152, .0722), c))
s = sorted(words.resize((40, 40)).getdata(), key=lum); mid = tuple(sum(p[i] for p in s[600:1000]) // 400 for i in range(3)); light = lum(mid) < .2
goal = .035 if light else .6; c = mid
for _ in range(60):
    if (lum(c) <= goal) if light else (lum(c) >= goal): break
    c = tuple(round(v * .94) if light else round(v + (255 - v) * .06) for v in c)
e = {'id': a.name, 'shape': 'tall' if tall else 'wide', 'what': a.what, 'suits': a.suits, 'words': 'light' if light else 'dark', 'wash': '#%02x%02x%02x' % c, 'focus': '50% 80%' if tall else f'{round(a.stand * 100)}% 62%'}
if a.out.rstrip('/') != 'public/img/bg': e = {**e, 'base': '/' + a.out.split('public/')[-1].strip('/') + '/' + a.name}
print('\nThe line for the list (or pass it straight to bg()):\n  ' + json.dumps(e, ensure_ascii=False))

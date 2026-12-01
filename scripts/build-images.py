# Makes responsive WebP copies (640w, 800w and 1200w, plus 390w for phone shots) of the
# work screenshots and blog covers. Run after changing any of those JPEGs:
#   python3 scripts/build-images.py
import glob, os
from PIL import Image
root = os.path.join(os.path.dirname(__file__), '..', 'public', 'img')
jobs = [(f, [640, 800, 1200]) for f in glob.glob(os.path.join(root, 'blog', '*.jpg'))]
jobs += [(f, [640, 800, 1200]) for f in glob.glob(os.path.join(root, 'work', '*-desktop.jpg'))]
jobs += [(f, [390]) for f in glob.glob(os.path.join(root, 'work', '*-mobile.jpg'))]
for src, widths in jobs:
    im = Image.open(src).convert('RGB')
    for w in widths:
        out = src[:-4] + f'-{w}.webp'
        h = round(im.height * w / im.width)
        im.resize((w, h), Image.LANCZOS).save(out, 'WEBP', quality=80, method=6)
        print(os.path.relpath(out, root), os.path.getsize(out) // 1024, 'KB')

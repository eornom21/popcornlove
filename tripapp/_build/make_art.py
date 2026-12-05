#!/usr/bin/env python3
"""Turns the Higgsfield downloads (the scratch branch tripapp-assets-tmp, folder tripapp/_assets_tmp) into the
small files the trip app uses. Run:  python3 tripapp/_build/make_art.py /path/to/_assets_tmp

  th-<key>.png   -> img/themes/<key>.jpg (1280 wide) and img/themes/s/<key>.jpg (640 wide, for pickers)
  t-<name>.png   -> img/tiles/<name>.webp (trimmed, 320 px)
  pk-<name>.png  -> img/pk/<name>.webp (trimmed to the character, 440 px wide)
  mascot-case    -> img/mascot.webp
  cal-title/icon -> img/calloway/title.webp and the sample's icons
Art is made in Higgsfield with gpt_image_2_6; the links are in assets.tsv."""
import os, sys, glob
from PIL import Image

src = sys.argv[1] if len(sys.argv) > 1 else '/tmp/ta/tripapp/_assets_tmp'
root = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..')
out = lambda *p: os.path.join(root, *p)

def trim(im, pad=0.03, thresh=24):
    """Crop a see-through picture to what is painted (ignoring a faint haze), with a little room around it."""
    a = im.split()[3].point(lambda v: 255 if v > thresh else 0)
    box = a.getbbox()
    if not box: return im
    px = int(max(im.size) * pad)
    box = (max(0, box[0] - px), max(0, box[1] - px), min(im.width, box[2] + px), min(im.height, box[3] + px))
    return im.crop(box)

def fit(im, w=None, h=None):
    if w and im.width > w: im = im.resize((w, round(im.height * w / im.width)), Image.LANCZOS)
    if h and im.height > h: im = im.resize((round(im.width * h / im.height), h), Image.LANCZOS)
    return im

n = 0
for p in sorted(glob.glob(os.path.join(src, '*.png'))):
    name = os.path.basename(p)[:-4]
    im = Image.open(p)
    if name.startswith('th-'):
        k = name[3:]; im = im.convert('RGB')
        fit(im, 1280).save(out('img', 'themes', k + '.jpg'), quality=80, optimize=True, progressive=True)
        fit(im, 640).save(out('img', 'themes', 's', k + '.jpg'), quality=74, optimize=True, progressive=True)
    elif name.startswith('t-'):
        im = trim(im.convert('RGBA'), 0.02)
        side = max(im.size); sq = Image.new('RGBA', (side, side), (0, 0, 0, 0)); sq.paste(im, ((side - im.width) // 2, (side - im.height) // 2))
        fit(sq, 320).save(out('img', 'tiles', name[2:] + '.webp'), quality=86, method=6)
    elif name.startswith('pk-'):
        im = im.convert('RGBA'); a = im.split()[3].point(lambda v: 255 if v > 24 else 0); box = a.getbbox()
        im = im.crop((box[0], box[1], box[2], im.height))            # keep the flat bottom edge: it sits on the screen's edge
        fit(im, 440).save(out('img', 'pk', name[3:] + '.webp'), quality=86, method=6)
    elif name == 'mascot-case':
        fit(trim(im.convert('RGBA'), 0.02), 520).save(out('img', 'mascot.webp'), quality=88, method=6)
    elif name == 'cal-title':
        fit(trim(im.convert('RGBA'), 0.01), 990).save(out('img', 'calloway', 'title.webp'), quality=86, method=6)
    elif name == 'cal-icon':
        im = im.convert('RGB')
        for s in (180, 192, 512): im.resize((s, s), Image.LANCZOS).quantize(255, method=Image.Quantize.MEDIANCUT, dither=Image.Dither.FLOYDSTEINBERG).save(out('img', 'calloway', 'icon-%d.png' % s), optimize=True)
        # Android's mask crops to a circle: the same painting, a little smaller, on its own sky colour
        m = Image.new('RGB', (512, 512), im.resize((1, 1)).getpixel((0, 0))); inner = im.resize((420, 420), Image.LANCZOS); m.paste(inner, (46, 46))
        m.quantize(255, method=Image.Quantize.MEDIANCUT, dither=Image.Dither.FLOYDSTEINBERG).save(out('img', 'calloway', 'icon-512m.png'), optimize=True)
    else:
        continue
    n += 1

# The app's own icon (any trip without a painted one): the suitcase on a sunset sky.
def app_icon():
    m = Image.open(out('img', 'mascot.webp')).convert('RGBA')
    def sky(size):
        im = Image.new('RGB', (size, size)); px = im.load()
        top, mid, bot = (88, 168, 214), (255, 196, 150), (252, 232, 190)
        for y in range(size):
            t = y / (size - 1)
            a, b, u = (top, mid, t / .62) if t < .62 else (mid, bot, (t - .62) / .38)
            c = tuple(round(a[i] + (b[i] - a[i]) * u) for i in range(3))
            for x in range(size): px[x, y] = c
        return im
    os.makedirs(out('img', 'icon'), exist_ok=True)
    for size, share, name in ((512, .80, 'icon-512.png'), (512, .60, 'icon-512m.png'), (192, .80, 'icon-192.png'), (180, .80, 'icon-180.png')):
        big = sky(1024); mm = m.copy(); side = round(1024 * share); mm.thumbnail((side, side), Image.LANCZOS)
        big.paste(mm, ((1024 - mm.width) // 2, (1024 - mm.height) // 2 + 14), mm)
        big.resize((size, size), Image.LANCZOS).save(out('img', 'icon', name), optimize=True)
app_icon()
print('made', n, 'pictures')
tot = 0
for base, d, files in os.walk(out('img')):
    for f in files: tot += os.path.getsize(os.path.join(base, f))
print('img/ is %.1f MB' % (tot / 1e6))

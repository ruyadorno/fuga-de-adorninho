"""Backgrounds for Scenario 3, the jungle: the Atlantic forest between the highway and the sea.

Unlike the city and the road, this place changes as he runs. Phase 1 starts beside the
highway, in morning light and open country, and the forest closes in until the sky is gone.
Phase 2 starts in the deepest shade and thins out until the sea shows between the trunks.
The boss fight keeps that last light.

So the forest is not painted as strips. It is planted. A small kit of plants is painted once
(`Kit`), and each layer plants them in slots along its own length, choosing what grows in a
slot from how far into the phase that slot is seen (`Forest`). How dense, how dark and how
much sea are three numbers that depend on the distance run and nothing else.
"""
import math
import os
import random

import numpy as np
from PIL import Image, ImageDraw

import road
from paint import C, Painter, mix, outline, pixels, text, text_width

V = 240
GROUND = 204          # where feet touch
FLOOR_Y = 190         # where the trail's far edge is
LENGTH = 7200.0       # a phase, in game pixels: 75 seconds at a run
HERE = os.path.dirname(os.path.abspath(__file__))

# Morning on the highway: the road act's own painters, in a third light.
road.PAL['day'] = dict(
    sky=[(0, '#2f8fe0'), (0.4, '#62b8f0'), (0.75, '#a8dcf8'), (1, '#e4f6f4')],
    cloud=('#ffffff', '#ffffff', '#b4d4f0'), light=-1,
    far=('#8cc0d8', '#a4d0e0', '#d8f0f0'), mid=('#5fa8a0', '#7cc0a8', '#c8f0c0'), near=('#3f9a64', '#58b46c', '#c0f088'),
    pasture=('#7cc864', '#a0dc74'), wood=('#1f6a4c', '#2f8a54', '#9ce070'), mist=('#e8fbff', 90),
    tree=('#165a44', '#26864c', '#6cc850', '#d0f880'), trunk=('#c8b098', '#6a5448'), ipe=('#f0b020', '#ffe45a', '#b87410'),
    wall=('#fff4e0', '#d8c0a8'), roof=('#d0684c', '#94403c'), lit='#fff0a0', church=('#ffffff', '#c8d4e0'),
    grass=('#58b858', '#2f8a4c'), rail=('#f4f8ff', '#a8b4c4', '#586478'), post='#4a5468',
    road=('#6a6c80', '#50526a'), line='#ffffff', yellow='#ffd040', streak=('#9a9cae', '#3c3e54'), pole=('#b8b0a8', '#685c58'),
    sign=('#289466', '#176848', '#ffffff'),
    earth=('#c87848', '#9c5434'), cow=('#ffffff', '#c8c4c0', '#98908c', '#3c3030'), cane=('#b8dc70', '#84b858'), coffee=('#1c6044', '#4ca058'),
    bloom=('#a058c8', '#d894e8'), wire='#788090', mound=('#c08858', '#8a5840'), wood_post=('#c09870', '#6a4838'),
)

LEAF = {   # dark, mid, lit, rim
    'green': ('#12583c', '#22883f', '#5cc44a', '#bff06e'),
    'deep': ('#0b3f36', '#15703c', '#3fa544', '#93dc5c'),
    'lime': ('#2f7428', '#58a434', '#98d444', '#e6f884'),
    'ipe': ('#a8640c', '#eaa81c', '#ffdf52', '#fff8b4'),
    'manaca': ('#12583c', '#22883f', '#5cc44a', '#bff06e'),
    'palm': ('#0f5238', '#1f8a44', '#62c84e', '#c8f47a'),
    'silver': ('#2c6a4c', '#5ca468', '#a8dc9c', '#e8fbd8'),
}
BARK = {'brown': ('#c09a74', '#7c5a40', '#402a22'), 'grey': ('#c8c4b4', '#84847a', '#44463e'), 'pale': ('#e8e4cc', '#a8a890', '#5c6050'),
        'red': ('#c8805c', '#8a4c38', '#48241e')}


def smooth(a, b, x):
    t = min(1.0, max(0.0, (x - a) / (b - a)))
    return t * t * (3 - 2 * t)


# ------------------------------------------------------------------ the kit

def _leafball(P, r, cx, cy, rad, cols, light=-1):
    dark, midc, lit, rim = cols
    P.ell((cx - rad, cy - rad * 0.9, cx + rad, cy + rad * 0.9), C(dark))
    P.ell((cx - rad * 0.74 + light * rad * 0.2, cy - rad * 0.86, cx + rad * 0.74 + light * rad * 0.2, cy + rad * 0.2), C(midc))
    P.ell((cx - rad * 0.42 + light * rad * 0.36, cy - rad * 0.8, cx + rad * 0.42 + light * rad * 0.36, cy - rad * 0.2), C(lit))
    if r.random() < 0.55:
        P.ell((cx - rad * 0.2 + light * rad * 0.5, cy - rad * 0.74, cx + rad * 0.2 + light * rad * 0.5, cy - rad * 0.42), C(rim, 220))


def canopy(seed, w, h, cols, dots=None, line=True):
    """A mass of leaves, lit from above on the left. Anchor: bottom centre."""
    r = random.Random(seed)
    P = Painter(w + 10, h + 10)
    balls = []
    n = max(5, int(w * h / 46))
    for _ in range(n * 3):
        a, d = r.uniform(0, math.tau), math.sqrt(r.random())
        x, y = math.cos(a) * d, math.sin(a) * d
        if y > 0.55 and abs(x) > 0.6:      # the underside is not a perfect ellipse
            continue
        balls.append((w / 2 + 5 + x * (w / 2 - 4), h / 2 + 5 + y * (h / 2 - 4), r.uniform(3.6, 6.4) * (0.8 + 0.4 * min(w, h) / 50)))
        if len(balls) >= n:
            break
    for cx, cy, rad in sorted(balls, key=lambda b: -b[1]):
        _leafball(P, r, cx, cy, rad, cols)
    if dots:
        for _ in range(int(w * h / 70)):
            cx, cy, rad = r.choice(balls)
            x, y = cx + r.uniform(-rad, rad) * 0.7, cy - rad * r.uniform(0.1, 0.8)
            P.ell((x - 1, y - 1, x + 1, y + 1), C(r.choice(dots)))
    im = pixels(P, colors=14)
    return outline(im, 0.45) if line else im


def trunk(seed, w, h, bark='brown', flare=0, moss=0.5, liana=False):
    """A trunk as tall as asked, lit on the left, with a spreading foot. Anchor: bottom centre."""
    r = random.Random(seed)
    lit, midc, dark = BARK[bark]
    pad = flare + 3
    P = Painter(w + pad * 2, h)
    x0, x1 = pad, pad + w
    P.grad(x0, 0, x1, h, [(0, C(lit)), (0.28, C(midc)), (0.7, C(midc)), (1, C(dark))], horizontal=True)
    for _ in range(int(w * h / 90)):      # bark
        x, y, ln = r.uniform(x0 + 1, x1 - 1), r.uniform(0, h), r.uniform(6, 18)
        P.rect(x, y, x + 0.6, y + ln, C(dark, 150) if r.random() < 0.7 else C(lit, 120))
    if flare:                              # buttress roots
        for sg in (-1, 1):
            edge = x0 if sg < 0 else x1
            P.gpoly([(edge, h - flare * 2.6), (edge + sg * flare, h), (edge - sg * 3, h)], [(0, C(lit if sg < 0 else midc)), (1, C(midc if sg < 0 else dark))])
        P.gpoly([(x0 + w * 0.35, h - flare * 1.6), (x0 + w * 0.2, h), (x0 + w * 0.6, h)], [(0, C(midc)), (1, C(dark))])
    for _ in range(int(moss * h / 26)):    # moss and lichen
        x, y = r.uniform(x0, x1 - 3), r.uniform(0, h)
        P.ell((x - 2, y - 3, x + r.uniform(3, w * 0.6), y + r.uniform(2, 5)), C('#4aa040', 150), blur=0.6)
        P.ell((x - 1, y - 2, x + 2, y), C('#a8e060', 150), blur=0.4)
    if liana:
        k = r.uniform(18, 30)
        pts = [(x0 + w / 2 + math.sin(y / k * math.pi) * (w / 2 + 1.5), y) for y in range(0, h + 1, 3)]
        P.line(pts, C('#2a5a30'), 1.6)
        P.line([(x - 0.4, y) for x, y in pts], C('#6ab048'), 0.6)
        for x, y in pts[::5]:
            P.ell((x - 2.2, y - 1.6, x + 2.2, y + 1.6), C('#3c9440'))
    return outline(pixels(P, colors=12), 0.5)


def embauba(seed, h):
    """Embaúba: a pale ringed stem and a few hands of big silver-backed leaves. The first tree back on cleared land."""
    r = random.Random(seed)
    w = 58
    P = Painter(w, h + 4)
    cx = w / 2
    lean = r.uniform(-3, 3)
    top = (cx + lean, 26)
    P.line([(cx, h + 4), (cx + lean * 0.4, h * 0.5), top], C('#8c9484'), 3.2)
    P.line([(cx - 0.8, h + 4), (cx + lean * 0.4 - 0.8, h * 0.5), (top[0] - 0.8, top[1])], C('#e4ead4'), 1.3)
    for y in range(34, h, 7):
        P.rect(cx - 1.6 + lean * (1 - y / h) * 0.6, y, cx + 1.6 + lean * (1 - y / h) * 0.6, y + 0.7, C('#5c6458'))
    hands = [(-17, 4), (15, 2), (-4, -10), (4, 12)] if r.random() < 0.6 else [(-15, 0), (16, 6), (2, -9)]
    for dx, dy in hands:
        hx_, hy_ = top[0] + dx, top[1] + dy - 6
        P.line([top, (top[0] + dx * 0.5, top[1] + dy * 0.5 - 1), (hx_, hy_)], C('#8c9484'), 1.5)
        silver = r.random() < 0.35
        for k in range(9):
            a = math.radians(k * 40 + r.uniform(-8, 8))
            ln = r.uniform(7, 10)
            tx, ty = hx_ + math.cos(a) * ln, hy_ + math.sin(a) * ln * 0.62
            nx, ny = -math.sin(a) * 2.6, math.cos(a) * 1.8
            mx, my = hx_ + math.cos(a) * ln * 0.55, hy_ + math.sin(a) * ln * 0.34
            col = ('#cfe8c4' if silver else '#2f8f46') if math.sin(a) > 0.1 else ('#eefbe0' if silver else '#6cc850')
            P.poly([(hx_, hy_), (mx + nx, my + ny), (tx, ty), (mx - nx, my - ny)], C(col))
        P.ell((hx_ - 1.5, hy_ - 1.5, hx_ + 1.5, hy_ + 1.5), C('#1c6a3c'))
    return outline(pixels(P, colors=12), 0.5)


def palm(seed, h, kind='jucara'):
    """Juçara: a thin straight palm of the forest. Coco: the leaning palm of the beach."""
    r = random.Random(seed)
    w = 76
    P = Painter(w, h + 2)
    cx = w / 2
    dark, midc, lit, rim = LEAF['palm']
    if kind == 'coco':
        lean = r.choice((-1, 1)) * r.uniform(8, 15)
        pts = [(cx - lean * 0.6, h + 2), (cx - lean * 0.2, h * 0.6), (cx + lean * 0.25, h * 0.3), (cx + lean * 0.5, 24)]
        P.line(pts, C('#6a4a34'), 4.2)
        P.line([(x - 1, y) for x, y in pts], C('#c8a070'), 1.4)
        for t in range(1, 14):
            k = t / 14 * (len(pts) - 1)
            i = min(int(k), len(pts) - 2)
            x, y = pts[i][0] + (pts[i + 1][0] - pts[i][0]) * (k - i), pts[i][1] + (pts[i + 1][1] - pts[i][1]) * (k - i)
            P.rect(x - 2, y, x + 2, y + 0.6, C('#4a3024'))
        top = pts[-1]
        fronds = [(-152, 26), (-118, 24), (-88, 20), (-58, 24), (-28, 26), (-176, 20), (0, 22), (-135, 15)]
    else:
        top = (cx, 22)
        P.line([(cx, h + 2), top], C('#6c7c6a'), 2.6)
        P.line([(cx - 0.7, h + 2), (cx - 0.7, 22)], C('#c4d4b4'), 0.9)
        P.line([(cx, 36), top], C('#3f9a48'), 3.4)     # the green crownshaft, where the palmito is
        P.line([(cx - 0.8, 36), (cx - 0.8, 22)], C('#9ce070'), 1.0)
        fronds = [(-150, 22), (-115, 20), (-65, 20), (-30, 22), (-172, 17), (-8, 17), (-90, 14)]
    for ang, ln in fronds:
        a = math.radians(ang + r.uniform(-6, 6))
        pts = []
        for k in range(7):
            t = k / 6
            pts.append((top[0] + math.cos(a) * ln * t, top[1] + math.sin(a) * ln * t * 0.7 + (t ** 2) * ln * 0.55))
        for k in range(1, 7):                       # leaflets hang from the rib
            x, y = pts[k]
            d = 5.5 * math.sin(k / 6 * math.pi) + 2.2
            P.poly([(x - 1.6, y), (x + 1.6, y), (x + (0.8 if math.cos(a) > 0 else -0.8), y + d)], C(dark))
            P.poly([(x - 2.6, y - 0.4), (x + 0.4, y - 0.4), (x - 1.0, y + d * 0.6)], C(midc))
        P.line(pts, C(midc), 1.6)
        P.line([(x, y - 0.6) for x, y in pts], C(lit), 0.8)
    if kind == 'coco':
        for dx, dy in ((-2, 3), (2, 4), (0, 6)):
            P.ell((top[0] + dx - 2, top[1] + dy - 2, top[0] + dx + 2, top[1] + dy + 2), C('#5a8a2c'))
            P.ell((top[0] + dx - 1.4, top[1] + dy - 1.6, top[0] + dx + 0.4, top[1] + dy), C('#a8d048'))
    return outline(pixels(P, colors=12), 0.5)


def fern(seed, size=1.0, cols=None, tree=0):
    """A fern: fronds arching out of one crown. With a stem it is a samambaiaçu, the tree fern."""
    r = random.Random(seed)
    dark, midc, lit, rim = cols or LEAF['green']
    w, h = int(46 * size), int(26 * size) + tree
    P = Painter(w, h + 2)
    cx, base = w / 2, h + 2 - tree
    if tree:
        P.line([(cx, h + 2), (cx, base - 2)], C('#4a3428'), 3.6)
        P.line([(cx - 1, h + 2), (cx - 1, base - 2)], C('#8a6444'), 1.2)
        for y in range(int(base), h + 2, 3):
            P.rect(cx - 1.8, y, cx + 1.8, y + 0.6, C('#2c1c18'))
    for ang in (-164, -140, -112, -90, -68, -40, -16):
        a = math.radians(ang + r.uniform(-7, 7))
        ln = r.uniform(15, 21) * size
        pts = [(cx + math.cos(a) * ln * t, base + math.sin(a) * ln * t * 0.85 + t * t * ln * 0.42) for t in [k / 6 for k in range(7)]]
        for k in range(1, 7):
            x, y = pts[k]
            d = (3.6 * math.sin(k / 6 * math.pi) + 1.0) * size
            tx, ty = pts[k][0] - pts[k - 1][0], pts[k][1] - pts[k - 1][1]
            n = math.hypot(tx, ty) or 1
            nx, ny = -ty / n, tx / n
            P.poly([(x - tx * 0.4, y - ty * 0.4), (x + tx * 0.4, y + ty * 0.4), (x + nx * d, y + ny * d)], C(dark))
            P.poly([(x - tx * 0.4, y - ty * 0.4), (x + tx * 0.4, y + ty * 0.4), (x - nx * d, y - ny * d)], C(midc if ny * 1 > -0.2 else lit))
        P.line(pts, C(lit), 0.8)
    return outline(pixels(P, colors=10), 0.5)


def bush(seed, w, cols=None, dots=None):
    r = random.Random(seed)
    cols = cols or LEAF['green']
    P = Painter(w + 8, 24)
    for _ in range(int(w / 2.4)):
        rad = r.uniform(3.2, 5.6)
        cx, cy = 4 + r.uniform(rad - 2, w - rad + 2), 24 - rad * r.uniform(0.5, 1.5)
        _leafball(P, r, cx, cy, rad, cols)
    if dots:
        for _ in range(int(w / 5)):
            x, y = r.uniform(6, w), r.uniform(5, 18)
            P.ell((x - 1, y - 1, x + 1, y + 1), C(r.choice(dots)))
    return outline(pixels(P, colors=12), 0.45)


def bromeliad(seed, size=1.0):
    r = random.Random(seed)
    w = int(26 * size)
    P = Painter(w, int(15 * size))
    cx, base = w / 2, 15 * size
    for ang in (-168, -148, -124, -100, -80, -56, -32, -12):
        a = math.radians(ang + r.uniform(-5, 5))
        ln = r.uniform(9, 12) * size
        tx, ty = cx + math.cos(a) * ln, base + math.sin(a) * ln * 0.9 + 2
        mx, my = cx + math.cos(a) * ln * 0.5, base + math.sin(a) * ln * 0.66
        nx, ny = -math.sin(a) * 1.7, math.cos(a) * 1.7
        P.poly([(cx, base), (mx + nx, my + ny), (tx, ty), (mx - nx, my - ny)], C('#1f8044' if math.cos(a) > 0 else '#3cae50'))
        P.line([(cx, base - 1), (mx, my)], C('#e8485c' if abs(ang + 90) < 45 else '#9ce070'), 0.9)
    P.ell((cx - 2.4, base - 5, cx + 2.4, base - 1), C('#ff5a6e'))
    P.ell((cx - 1, base - 4.6, cx + 1, base - 2.6), C('#ffd84a'))
    return outline(pixels(P, colors=10), 0.5)


def heliconia(seed):
    r = random.Random(seed)
    P = Painter(34, 44)
    for x, lean, hgt in ((10, -7, 38), (17, 0, 42), (24, 7, 36)):
        P.line([(17, 44), (x + lean * 0.4, 44 - hgt * 0.6), (x + lean, 44 - hgt)], C('#2f8f46'), 1.2)
        tx, ty = x + lean, 44 - hgt
        P.poly([(x + lean * 0.3 - 4, 44 - hgt * 0.45), (tx, ty), (x + lean * 0.3 + 4, 44 - hgt * 0.5), (x + lean * 0.2, 44 - hgt * 0.3)], C('#23883f'))
        P.poly([(x + lean * 0.3 - 4, 44 - hgt * 0.45), (tx, ty), (x + lean * 0.3, 44 - hgt * 0.5)], C('#62c84e'))
    x0, y0 = 20, 16
    P.line([(17, 30), (x0, y0 - 4)], C('#2f8f46'), 1.0)
    for k in range(5):                     # the hanging flower: red boats with yellow lips, zigzag
        sg = 1 if k % 2 else -1
        y = y0 + k * 4.2
        P.poly([(x0, y), (x0 + sg * 6.5, y + 0.5), (x0 + sg * 5, y + 3.6), (x0, y + 3.2)], C('#e8303c'))
        P.poly([(x0 + sg * 3, y + 2.6), (x0 + sg * 6.5, y + 0.5), (x0 + sg * 5, y + 3.6)], C('#ffd84a'))
    return outline(pixels(P, colors=10), 0.5)


def vine(seed, length, loop=False):
    """A cipó hanging from above. Anchor: top centre."""
    r = random.Random(seed)
    P = Painter(22, length + 6)
    sway = r.uniform(2.5, 5)
    k = r.uniform(26, 40)
    ph = r.uniform(0, 6)
    pts = [(11 + math.sin(y / k * math.tau + ph) * sway * (0.4 + 0.6 * y / length), y) for y in range(0, length + 1, 3)]
    if loop:
        ex, ey = pts[-1]
        pts += [(ex + 4, ey + 4), (ex + 2, ey + 6), (ex - 3, ey + 3)]
    P.line(pts, C('#2c5a2c'), 1.7)
    P.line([(x - 0.5, y) for x, y in pts], C('#7ab84c'), 0.6)
    for x, y in pts[2::3]:
        sg = r.choice((-1, 1))
        P.poly([(x, y), (x + sg * 4.5, y + 1), (x + sg * 2.2, y + 4)], C('#22883f'))
        P.poly([(x, y), (x + sg * 4.5, y + 1), (x + sg * 2.6, y + 1.8)], C('#62c84e'))
    return outline(pixels(P, colors=8), 0.5)


def bigleaf(seed, flip=False):
    """What grows right in front of the camera: big dark leaves, out of focus. Anchor: bottom centre."""
    r = random.Random(seed)
    P = Painter(70, 46)
    for ang, ln in ((-150, 34), (-118, 42), (-86, 38), (-56, 40), (-28, 32)):
        a = math.radians(ang + r.uniform(-8, 8))
        tx, ty = 35 + math.cos(a) * ln, 50 + math.sin(a) * ln
        mx, my = 35 + math.cos(a) * ln * 0.5, 50 + math.sin(a) * ln * 0.5
        nx, ny = -math.sin(a) * ln * 0.2, math.cos(a) * ln * 0.2
        P.poly([(35, 50), (mx + nx, my + ny), (tx, ty), (mx - nx, my - ny)], C('#0a2c2a'))
        P.poly([(35, 50), (mx + nx, my + ny), (tx, ty)], C('#0f3d33'))
        P.line([(35, 50), (tx, ty)], C('#1b5a40'), 0.8)
    im = pixels(P, colors=6)
    return im.transpose(Image.FLIP_LEFT_RIGHT) if flip else im


def fringe(seed, w=120):
    """The lowest leaves of the roof of the forest, hanging into the top of the view. Anchor: top left."""
    r = random.Random(seed)
    P = Painter(w, 40)
    for _ in range(int(w / 4.5)):
        rad = r.uniform(5, 9)
        cx, cy = r.uniform(0, w), r.uniform(-4, 16) * (1 - abs(r.uniform(-1, 1)) * 0.3)
        for dx in (-w, 0, w):
            P.ell((cx + dx - rad, cy - rad * 0.8, cx + dx + rad, cy + rad * 0.8), C('#0a2c2a'))
            P.ell((cx + dx - rad * 0.7 - 1, cy - rad * 0.3, cx + dx + rad * 0.5 - 1, cy + rad * 0.72), C('#0f4034'))
            P.ell((cx + dx - rad * 0.4 - 1.5, cy + rad * 0.1, cx + dx + rad * 0.2 - 1.5, cy + rad * 0.6), C('#1b6444', 230))
    return pixels(P, colors=6)


def air(im, haze, amount, shade=1.0, sat=1.0):
    """Distance: a sprite pushed toward the colour of the air, darker or paler."""
    a = np.array(im).astype(np.float32)
    rgb = a[..., :3] * shade
    if sat != 1.0:
        g = rgb.mean(axis=2, keepdims=True)
        rgb = g + (rgb - g) * sat
    h = np.array(C(haze)[:3], dtype=np.float32)
    a[..., :3] = rgb * (1 - amount) + h * amount
    return Image.fromarray(a.clip(0, 255).astype(np.uint8), 'RGBA')


class Kit:
    """Every plant, painted once. kit.get(kind, k) is variant k of a kind."""

    def __init__(self):
        g, dp, lm = LEAF['green'], LEAF['deep'], LEAF['lime']
        self.s = {
            'canopy-s': [canopy(1, 44, 30, g), canopy(2, 50, 34, lm), canopy(3, 40, 32, g)],
            'canopy-m': [canopy(4, 70, 46, g), canopy(5, 78, 50, dp), canopy(6, 66, 44, lm)],
            'canopy-l': [canopy(7, 112, 64, dp), canopy(8, 104, 70, g), canopy(9, 120, 60, dp)],
            'canopy-ipe': [canopy(10, 48, 34, LEAF['ipe'])],
            'canopy-manaca': [canopy(11, 54, 36, g, dots=('#f4f0ff', '#d894e8', '#a058c8', '#e8b8f4'))],
            'trunk-thin': [trunk(1, 5, 120, 'grey', moss=0.3), trunk(2, 6, 120, 'brown', moss=0.4), trunk(3, 4, 120, 'pale', moss=0.2)],
            'trunk-mid': [trunk(4, 11, 250, 'brown', flare=4), trunk(5, 13, 250, 'grey', flare=5, liana=True), trunk(6, 10, 250, 'red', flare=3)],
            'trunk-big': [trunk(7, 22, 250, 'brown', flare=11, liana=True), trunk(8, 26, 250, 'grey', flare=13, moss=0.9), trunk(9, 19, 250, 'red', flare=9, liana=True)],
            'embauba': [embauba(1, 92), embauba(2, 110), embauba(3, 78)],
            'jucara': [palm(1, 120), palm(2, 150), palm(3, 100)],
            'coco': [palm(4, 110, 'coco'), palm(5, 130, 'coco'), palm(6, 96, 'coco')],
            'fern': [fern(1), fern(2, 0.8), fern(3, 1.2, LEAF['lime'])],
            'treefern': [fern(4, 1.1, tree=34), fern(5, 1.0, tree=50)],
            'bush': [bush(1, 30), bush(2, 44, LEAF['deep']), bush(3, 24, LEAF['lime']), bush(4, 36, dots=('#ff5a6e', '#ffd84a')), bush(5, 40, dots=('#f4f0ff', '#d894e8'))],
            'bromeliad': [bromeliad(1), bromeliad(2, 0.8)],
            'heliconia': [heliconia(1)],
            'vine': [vine(1, 60), vine(2, 96), vine(3, 130), vine(4, 80, loop=True)],
            'bigleaf': [bigleaf(1), bigleaf(2, True), bigleaf(3)],
            'fringe': [fringe(1), fringe(2), fringe(3)],
        }
        self.tinted = {}

    def get(self, kind, k=0, tint=None):
        im = self.s[kind][k % len(self.s[kind])]
        if tint is None:
            return im
        key = (kind, k % len(self.s[kind]), tint)
        if key not in self.tinted:
            self.tinted[key] = air(im, *tint)
        return self.tinted[key]


# ------------------------------------------------------------------ what does not grow

def sky_day():
    im, _ = road.sky('day')
    out = Image.new('RGBA', (V, V), C('#e4f6f4'))
    out.alpha_composite(im, (0, 0))
    return out


def sea():
    """What waits behind the last trees: the sky of early afternoon, an island, the sea and a strip of sand."""
    P = Painter(V, V, (0, 0, 0, 255))
    hz = 132
    P.grad(0, 0, V, hz, [(0, C('#2a8ee4')), (0.5, C('#6cc4f4')), (0.85, C('#bfeaf8')), (1, C('#f0fbf0'))])
    for cx, cy, w in ((60, 40, 70), (170, 66, 60), (120, 22, 46), (226, 30, 40), (14, 84, 44)):
        h = 3 + w / 22
        P.ell((cx - w / 2, cy - h, cx + w / 2, cy + h), C('#ffffff', 240), blur=0.7)
        P.ell((cx - w / 3, cy - h * 2.2, cx + w / 5, cy + h * 0.2), C('#ffffff', 240), blur=0.7)
        P.ell((cx - w / 2 + 4, cy + h * 0.3, cx + w / 2 - 4, cy + h * 1.1), C('#a8d4f0', 150), blur=0.9)
    P.gpoly([(96, hz), (118, hz - 15), (140, hz - 22), (160, hz - 14), (176, hz - 17), (204, hz - 6), (222, hz)], [(0, C('#6fb0b8')), (1, C('#4c98a8'))])   # the island
    P.grad(0, hz, V, 176, [(0, C('#1e8fd0')), (0.25, C('#19a8d0')), (0.7, C('#3cd0d0')), (1, C('#9cf0dc'))])
    r = random.Random(4)
    for _ in range(46):                    # the light on the water
        y = hz + 2 + r.random() ** 1.5 * 40
        x, ln = r.uniform(0, V), r.uniform(4, 16) * (0.5 + (y - hz) / 40)
        P.rect(x, y, x + ln, y + 0.7, C('#ffffff', r.randint(90, 200)))
    P.grad(0, 176, V, 181, [(0, C('#ffffff')), (1, C('#e8fbf4'))])                         # the line of the surf
    P.poly([(0, 177), (30, 175.5), (70, 177.5), (120, 175.5), (170, 177.5), (210, 175.5), (240, 177), (240, 181), (0, 181)], C('#ffffff'))
    P.grad(0, 180, V, V, [(0, C('#fff4c4')), (0.3, C('#f8e2a0')), (1, C('#e4c480'))])       # sand
    return pixels(P, colors=40)


def deep():
    """Behind the deepest forest there is only more forest, and mist."""
    P = Painter(V, V, (0, 0, 0, 255))
    P.grad(0, 0, V, V, [(0, C('#0a3034')), (0.45, C('#14504a')), (0.8, C('#2a7a5c')), (1, C('#1a5a48'))])
    r = random.Random(9)
    for _ in range(26):                    # trunks so far away they are only a darker green
        x, w = r.uniform(0, V), r.uniform(3, 9)
        P.grad(x, 0, x + w, 200, [(0, C('#0c3c3c', 200)), (1, C('#1c5c4c', 120))])
    for y, a in ((150, 60), (176, 90)):
        P.ell((-40, y - 16, 280, y + 22), C('#9ce8c8', a), blur=10)
    return pixels(P, colors=24)


def trail(seed, wet=0.0, sand=0.0):
    """The path he runs on, 240 wide and repeating: beaten red earth, roots and fallen leaves. Row 0 is FLOOR_Y."""
    r = random.Random(seed)
    H = V - FLOOR_Y
    P = Painter(V, H, (0, 0, 0, 255))
    e0, e1, e2 = mix(mix('#d49a5c', '#8a5c40', wet), '#f4dc9c', sand), mix(mix('#b07040', '#5c3a2c', wet), '#e8c888', sand), mix(mix('#7a4428', '#3a2420', wet), '#c8a068', sand)
    P.grad(0, 0, V, H, [(0, e1), (0.2, e0), (0.5, e1), (1, e2)])
    for _ in range(90):
        x, y, ln = r.uniform(0, V), r.uniform(6, H), r.uniform(4, 16)
        for dx in (-V, 0, V):
            P.rect(x + dx, y, x + dx + ln, y + 0.8, C('#fff0c0', r.randint(20, 60)) if r.random() < 0.5 else (e2[:3] + (r.randint(70, 140),)))
    for _ in range(int(26 * (1 - sand))):  # fallen leaves
        x, y = r.uniform(0, V), r.uniform(9, H - 2)
        col = r.choice(('#e8a030', '#c85a28', '#8a9a30', '#f0d048', '#a83c28'))
        for dx in (-V, 0, V):
            P.ell((x + dx - 2, y - 1, x + dx + 2, y + 1), C(col, 230))
    for _ in range(10):                    # stones
        x, y, s = r.uniform(0, V), r.uniform(12, H - 3), r.uniform(1.5, 3)
        for dx in (-V, 0, V):
            P.ell((x + dx - s, y - s * 0.6, x + dx + s, y + s * 0.6), C('#6c5c58'))
            P.ell((x + dx - s * 0.7, y - s * 0.6, x + dx + s * 0.3, y), C('#b8a8a0'))
    g0, g1 = (mix('#4cb450', '#1c6a44', wet), mix('#8ce060', '#3c9c50', wet))
    for k in range(80):                    # the grass along its far edge
        x = k * 3 + r.uniform(-1, 1)
        hgt = r.uniform(3, 7.5) * (1 - sand * 0.6)
        for dx in (-V, 0, V):
            P.poly([(x + dx - 2, 6), (x + dx + r.uniform(-1.5, 1.5), 6 - hgt), (x + dx + 2, 6)], g0 if k % 2 else g1)
    P.rect(0, 5, V, 6.4, mix(e2, '#000000', 0.2))
    return pixels(P, colors=28)


# The strip of the highway: where its top row is in the view and how tall it is. Tall enough for the poles and the sign.
HIGHWAY_Y, HIGHWAY_H = 76, 124


def highway(kit, length=2400):
    """The road he has just left, on its bank beside the trail, with its rail, poles and a sign. Row 0 is world y HIGHWAY_Y."""
    p = road.PAL['day']
    P = road.Painter(length, HIGHWAY_H)
    r = random.Random(31)
    top = 144 - HIGHWAY_Y                              # the asphalt's near edge, in this strip
    P.grad(0, top - 4, length, top + 1, [(0, C(p['road'][0])), (1, C(p['road'][1]))])
    P.rect(0, top - 0.6, length, top + 0.6, C(p['yellow']))
    P.grad(0, top + 1, length, HIGHWAY_H, [(0, C('#3f9a50')), (0.35, C('#58b858')), (1, C('#7cc864'))])      # the bank
    for _ in range(length // 3):
        x, y = r.uniform(0, length), r.uniform(top + 3, HIGHWAY_H - 2)
        P.rect(x, y, x + r.uniform(2, 7), y + 0.7, C('#2f8a4c', 150) if r.random() < 0.6 else C('#b8f080', 150))
    hi, midc, lo = p['rail']
    for x in range(0, length, 16):
        P.rect(x + 7, top - 8, x + 9, top + 2, C(p['post']))
    P.rect(0, top - 9, length, top - 6.4, C(midc))
    P.rect(0, top - 9, length, top - 8.2, C(hi))
    P.rect(0, top - 6.8, length, top - 6.2, C(lo))
    for x in range(120, length, 210):      # poles and their wire
        P.grad(x, top - 58, x + 2, top - 6, [(0, C(p['pole'][0])), (1, C(p['pole'][1]))], horizontal=True)
        P.rect(x - 5, top - 55, x + 7, top - 53.6, C(p['pole'][1]))
        nx = x + 210
        P.line([(x + 1 + (nx - x) * t, top - 54 + math.sin(t * math.pi) * 7) for t in [k / 10 for k in range(11)]], C(p['wire'], 200), 0.5)
    im = pixels(P, colors=24)
    s = road.sign('day', ('LITORAL', 'PRAIA 30 km'))
    im.alpha_composite(s, (214, top - 6 - s.height))      # between two poles
    return im


def _vehicles():
    import vehicles as V_
    L = V_
    made = [L.lorry('dawn'), L.hatch('dawn', 'red'), L.coach('dawn'), L.suv('dawn', 'white', 'box'), L.kombi('dawn'), L.fusca('dawn'), L.pickup('dawn', 'silver'),
            L.lorry('dawn', 'red', 'cream', 'navy', 'SAUDADE DE CASA'), L.suv_box('dawn', 'green', 'white'), L.coach('dawn', ('green', 'yellow'), 'SERRA MAR')]
    return [m[0] for m in made]


# ------------------------------------------------------------------ the forest

class Forest:
    """One phase of the jungle. view(x) is the 240 by 240 picture behind the lane when the camera's left edge is at world x."""

    def __init__(self, phase, kit=None):
        self.phase = phase
        self.kit = kit or Kit()
        self.sky = sky_day() if phase == '3-1' else sea()
        self.deep = deep()
        self.trails = {}
        self.rays = self._rays()
        self.loop = {}       # layer -> after how many slots its planting repeats (for a strip that tiles)
        self.front_vines = True   # vines hanging in front of the lane: fine in a picture, in the way in play
        self.curtain_loop = 0     # after how many of its slots the curtain of phase 2 repeats (0: never)
        if phase == '3-1':
            self.hills = {n: road.LAYERS[n]('day') for n in ('hills-far', 'hills-mid', 'hills-near')}
            self.highway = highway(self.kit)
            try:
                self.cars = _vehicles()
            except Exception as e:       # the vehicles need the fonts of the game: without them the road is empty
                print('no traffic:', e)
                self.cars = []

    # how far into the forest, how dark and how much sea, at a world x
    def at(self, x):
        p = x / LENGTH
        if self.phase == '3-1':
            d = smooth(0.06, 0.82, p)
            return dict(p=p, d=d, dark=smooth(0.3, 0.95, p) * 0.85, sea=0.0, road=1 - smooth(0.22, 0.4, p))
        if self.phase == '3-3':
            p = 0.93
        s = smooth(0.56, 0.97, p)
        return dict(p=p, d=1 - 0.4 * s, dark=1.0 - 0.72 * s, sea=s, road=0.0)

    def _rays(self):
        P = Painter(V, V)
        for x, w, a in ((30, 16, 54), (96, 9, 40), (150, 22, 60), (214, 12, 44)):
            P.poly([(x, -4), (x + w, -4), (x + w - 70, 214), (x - 70 - w * 0.4, 214)], C('#f4ffc0', a), blur=1.6)
        return pixels(P, colors=6, hard=False, alpha_steps=5)

    def mist(self, dark, cache={}):
        k = round(dark * 4)
        if k not in cache:
            P = Painter(V, V)
            P.ell((-60, 136, 300, 204), C('#b8f4d8', int(22 * k)), blur=9)
            P.ell((-60, 60, 300, 130), C('#7cd8b8', int(9 * k)), blur=14)
            cache[k] = pixels(P, colors=6, hard=False, alpha_steps=6)
        return cache[k]

    def _trail(self, st):
        key = (round(st['dark'] * 3), round(st['sea'] * 3))
        if key not in self.trails:
            self.trails[key] = trail(5, wet=key[0] / 3 * 0.75, sand=key[1] / 3 * 0.8)
        return self.trails[key]

    def _plant(self, view, layer, f, slot, cam, fn, reach=160):
        """Calls fn(rng, screen x, state where it grows) for every slot of a layer that can show in the view."""
        X = cam * f
        for i in range(int((X - reach) // slot), int((X + view.width + reach) // slot) + 1):
            r = random.Random(layer * 100003 + (i % self.loop[layer] if layer in self.loop else i) * 7919)
            lx = i * slot + r.uniform(0, slot * 0.8)
            st = self.at((lx - 110) / f if f else 0)
            fn(r, int(round(lx - X)), st)

    def view(self, cam, t=0.0, front=False, only=None, canvas=None):
        """front=False: everything behind the lane, ground included. front=True: only what hangs in front of it.
        only: draw just these parts ('back', 'far', 'mist', 'mid', 'shade', 'rays', 'near', 'under', 'trail',
        'top', 'bottom') on to `canvas`, which may be wider than the view: how the game's strips are made."""
        kit = self.kit
        here = self.at(cam + 120)
        want = (lambda part: True) if only is None else (lambda part: part in only)
        if front:
            out = canvas or Image.new('RGBA', (V, V), (0, 0, 0, 0))
            self._front(out, cam, want)
            return out
        out = canvas or Image.new('RGBA', (V, V), (0, 0, 0, 255))
        if not want('back'):
            pass
        elif self.phase == '3-1':
            out.alpha_composite(self.sky)
            for n, fct, dy in (('hills-far', 0.02, -30), ('hills-mid', 0.06, -36), ('hills-near', 0.12, -44)):
                im, top = self.hills[n]
                off = int(round(cam * fct)) % im.width
                for x in (-off, im.width - off):
                    if x < V:
                        out.alpha_composite(im, (x, top + dy))
            ImageDraw.Draw(out).rectangle([0, 150, V, V], fill=C('#58b858'))
            if here['road'] > 0 or self.at(cam - 200)['road'] > 0:
                self._highway(out, cam, t)
        else:
            out.alpha_composite(self.sky)
            self._curtain(out, cam)

        # the far wall of trees
        def far(r, x, st):
            if r.random() > 0.12 + 0.88 * st['d'] - 0.5 * st['sea']:
                return
            tint = ('#a8dce0', 0.5 - 0.1 * st['d'], 1.0, 0.8) if self.phase == '3-1' else (('#2a8468', 0.55, 0.7 + 0.3 * st['sea'], 0.8))
            rows = 1 + int(st['d'] * 2.6)
            for k in range(rows):
                c = kit.get('canopy-l' if st['d'] > 0.4 else 'canopy-m', r.randrange(9), tint)
                y = 182 - k * 42 - r.randrange(10)
                out.alpha_composite(c, (x - c.width // 2 + r.randrange(-12, 12), y - c.height))
            if st['d'] < 0.5:
                tr = kit.get('trunk-thin', r.randrange(3), tint)
                out.alpha_composite(tr.crop((0, 0, tr.width, 30)), (x - tr.width // 2, 160))
            elif self.phase != '3-1' or st['d'] > 0.8:
                tr = kit.get('trunk-mid', r.randrange(3), tint)
                out.alpha_composite(tr, (x - tr.width // 2 + 14, 186 - tr.height))
        if want('far'):
            self._plant(out, 1, 0.3, 30, cam, far)
        if here['dark'] > 0.3 and want('mist'):
            out.alpha_composite(self.mist(here['dark']))

        # trees at middle distance
        def midd(r, x, st):
            if r.random() > 0.14 + 0.8 * st['d']:
                return
            tint = ('#bfe8d8', 0.24, 1.0, 0.92) if self.phase == '3-1' else ('#1f6a5c', 0.3, 0.7 + 0.3 * st['sea'], 0.9)
            base = 188
            roll = r.random()
            if st['sea'] > 0.25 and roll < st['sea'] * 0.75:
                im = kit.get('coco', r.randrange(3), tint)
            elif st['d'] < 0.45 and roll < 0.5:
                im = kit.get('embauba', r.randrange(3), tint)
            elif roll < 0.25:
                im = kit.get('jucara', r.randrange(3), tint)
            else:
                tall = st['d'] > 0.55
                tr = kit.get('trunk-mid' if tall else 'trunk-thin', r.randrange(3), tint)
                hgt = r.randrange(120, 200) if tall else r.randrange(50, 80)
                tr = tr.crop((0, tr.height - min(hgt, tr.height), tr.width, tr.height))
                out.alpha_composite(tr, (x - tr.width // 2, base - tr.height))
                kind = 'canopy-ipe' if (st['d'] < 0.5 and r.random() < 0.22) else 'canopy-manaca' if r.random() < 0.16 else ('canopy-l' if tall else 'canopy-m' if r.random() < 0.6 else 'canopy-s')
                im = kit.get(kind, r.randrange(9), tint)
                out.alpha_composite(im, (x - im.width // 2, base - tr.height - im.height * 2 // 3))
                return
            out.alpha_composite(im, (x - im.width // 2, base - im.height))
        if want('mid'):
            self._plant(out, 2, 0.55, 46, cam, midd)

        # shade, and the light that still gets through
        dark = here['dark']
        if dark > 0.02 and want('shade'):
            sh = Image.new('RGBA', (V, V), C('#062a2c', int(150 * dark)))
            out.alpha_composite(sh)
        if here['d'] > 0.45 and want('rays'):
            off = int(cam * 0.2) % V
            rays = self.rays if dark < 0.9 else self.rays
            for x in (-off, V - off):
                out.alpha_composite(rays, (x, 0))

        # the trees he runs between
        def near(r, x, st):
            base = 196
            if r.random() < 0.1 + 0.72 * st['d']:
                big = st['d'] > 0.5 and r.random() < 0.6
                tr = kit.get('trunk-big' if big else 'trunk-mid', r.randrange(3), None if st['dark'] < 0.4 else ('#062a2c', 0.22 * st['dark'], 1.0, 1.0))
                out.alpha_composite(tr, (x - tr.width // 2, base - tr.height))
                if st['d'] < 0.6:        # where the forest is thin its crown still fits in the view
                    c = kit.get('canopy-l', r.randrange(3))
                    out.alpha_composite(c, (x - c.width // 2, r.randrange(-24, 6)))
                if big and r.random() < 0.6:
                    b = kit.get('bromeliad', r.randrange(2))
                    out.alpha_composite(b, (x - tr.width // 2 + r.randrange(0, 8), r.randrange(40, 120)))
        if want('near'):
            self._plant(out, 3, 0.8, 74, cam, near)

        def under(r, x, st):
            if r.random() > 0.42 + 0.5 * st['d']:
                return
            roll = r.random()
            tint = None if st['dark'] < 0.4 else ('#062a2c', 0.2 * st['dark'], 1.0, 1.0)
            if roll < 0.3:
                im = kit.get('fern', r.randrange(3), tint)
            elif roll < 0.42 and st['d'] > 0.4:
                im = kit.get('treefern', r.randrange(2), tint)
            elif roll < 0.5 and st['d'] > 0.3:
                im = kit.get('heliconia', 0, tint)
            elif roll < 0.58:
                im = kit.get('bromeliad', r.randrange(2), tint)
            else:
                im = kit.get('bush', r.randrange(5), tint)
            out.alpha_composite(im, (x - im.width // 2, 197 - im.height))
        if want('under'):
            self._plant(out, 4, 0.9, 30, cam, under)

        # the trail
        if want('trail'):
            tr = self._trail(here)
            off = int(round(cam)) % V
            for x in (-off, V - off):
                out.alpha_composite(tr, (x, FLOOR_Y))
        return out

    def _highway(self, out, cam, t):
        f = 0.5
        X = int(round(cam * f))
        end = int(0.36 * LENGTH * f)     # where the road swings away behind the trees
        if X < end + 40:
            strip = self.highway
            sx = X % 2400
            part = strip.crop((sx, 0, min(sx + V, strip.width), HIGHWAY_H))
            vis = min(V, end - X)
            if vis > 0:
                out.alpha_composite(part.crop((0, 0, min(vis, part.width), HIGHWAY_H)), (0, HIGHWAY_Y))
            # the traffic: faster than he is, in the same direction
            for k, car in enumerate(self.cars):
                speed = 150 + (k * 37) % 60
                wx = (k * 331 + speed * t) % 2900 - 260 + X * 0  # in strip pixels, wrapping
                x = int(wx - X) if False else int((k * 331 + speed * t - X * 1.0) % 2900 - 260)
                if x + car.width < 0 or x > min(V, end - X - 10):
                    continue
                c = car.crop((0, 0, car.width, max(1, car.height - 9)))   # its wheels are behind the rail
                out.alpha_composite(c, (x, 100 + 36 - c.height))
            if vis > 0:                  # the rail again, in front of the wheels
                rail = part.crop((0, 33, min(vis, part.width), 100))
                out.alpha_composite(rail, (0, 133))

    def _curtain(self, out, cam):
        """Phase 2: the dark of the forest hides the sea, and opens in gaps toward the end."""
        f = 0.2
        X = cam * f
        slot = 12
        mask = Image.new('L', (V, V), 0)
        d = ImageDraw.Draw(mask)
        for i in range(int(X // slot) - 3, int((X + V) // slot) + 4):
            r = random.Random(77 * 100003 + (i % self.curtain_loop if self.curtain_loop else i) * 7919)
            st = self.at((i * slot - 110) / f)
            gap = st['sea'] > 0 and r.random() < st['sea'] * 0.95
            x = int(i * slot - X)
            low = V if not gap else int(64 - 64 * st['sea'] + r.randrange(0, 26))   # in a gap the crowns still meet overhead
            if not gap:
                d.rectangle([x, 0, x + slot, V], fill=255)
            for _ in range(7 if not gap else 3):   # leaves, not walls: the edge of the dark is lumpy
                cx, cy, rad = x + r.uniform(-7, slot + 7), r.uniform(0, min(low, 200)), r.uniform(6, 12)
                if gap:
                    cy = r.uniform(-4, low)
                d.ellipse([cx - rad, cy - rad * 0.8, cx + rad, cy + rad * 0.8], fill=255)
        out.paste(self.deep, (0, 0), mask)

    def _front(self, out, cam, want=lambda part: True):
        kit = self.kit

        def top(r, x, st):
            amount = st['d'] if self.phase == '3-1' else 1.0
            if amount > 0.55 and r.random() < amount:
                fr = kit.get('fringe', r.randrange(3))
                out.alpha_composite(fr, (x - 60, -8 - int(10 * (1 - amount))))
                if self.front_vines and r.random() < 0.5:
                    v = kit.get('vine', r.randrange(4), ('#062a2c', 0.55, 0.8, 1.0))
                    out.alpha_composite(v, (x + r.randrange(-30, 30), 6))
        if want('top'):
            self._plant(out, 5, 1.25, 100, cam, top)

        def bottom(r, x, st):
            amount = st['d'] if self.phase == '3-1' else 1.0 - 0.4 * st['sea']
            if amount > 0.5 and r.random() < amount * 0.75:
                lf = kit.get('bigleaf', r.randrange(3))
                out.alpha_composite(lf, (x - 35, V - lf.height + 12))
            elif amount <= 0.5 and r.random() < 0.8:
                g = kit.get('fern', r.randrange(3), ('#0f4a34', 0.45, 0.8, 1.0))
                out.alpha_composite(g, (x - g.width // 2, V - g.height + 9))
        if want('bottom'):
            self._plant(out, 6, 1.35, 120, cam, bottom)


def panorama(forest, marks=(0.02, 0.2, 0.4, 0.6, 0.8, 0.97), gap=3):
    """Six views along a phase, side by side: how the place changes."""
    out = Image.new('RGBA', (len(marks) * (V + gap) - gap, V), (10, 10, 14, 255))
    for k, m in enumerate(marks):
        cam = m * LENGTH - 120
        v = forest.view(cam, t=k * 1.7)
        v.alpha_composite(forest.view(cam, front=True))
        out.alpha_composite(v, (k * (V + gap), 0))
    return out


if __name__ == '__main__':
    import sys
    kit = Kit()
    for ph in sys.argv[2:] or ('3-1', '3-2'):
        panorama(Forest(ph, kit)).save(os.path.join(sys.argv[1], 'pan-%s.png' % ph))

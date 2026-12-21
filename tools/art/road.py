"""Backgrounds for Scenario 2, the road: a highway through the green hills of the southeast.

The same scenery is painted in two lights. 'night' is Phase 1: a full moon, bright enough to
see everything by. 'dawn' is Phase 2 and the boss: the sun about to come up behind the hills.

Every layer function takes the time of day and returns (image, top): one strip of pixel art
and the world y of its first row. Strips repeat sideways. The layers nearest the camera are
smeared sideways, because on this road the world goes by fast.
"""
import math
import random

import numpy as np
from PIL import Image, ImageChops, ImageDraw

from PIL import ImageFilter

from paint import C, SS, mix, outline, pixels, text, text_width
from paint import Painter as _Painter


class Painter(_Painter):
    """The same painter, but a shape only touches the part of the strip it covers: these strips are long."""

    def fill(self, mask, color, blur=0):
        if blur:
            mask = mask.filter(ImageFilter.GaussianBlur(blur * SS))
        bb = mask.getbbox()
        if not bb:
            return
        m = mask.crop(bb)
        layer = Image.new('RGBA', m.size, color[:3] + (0,))
        layer.putalpha(m.point(lambda v: v * color[3] // 255))
        self.im.alpha_composite(layer, (bb[0], bb[1]))


V = 240
W = 480
WIDE = 960       # the near hills and the trees take longer to come round again
ROAD_TOP = 180   # where the asphalt starts
WHEELS = 226     # where tyres touch the road in the near lane
FAR_LANE = 16    # the far lane is drawn this much higher
LOW, MID, TOP = 190, 146, 102   # the three floors: car roofs, lorry tops, and above

PAL = {
    'night': dict(
        sky=[(0, '#0a1246'), (0.3, '#122a78'), (0.62, '#2456a8'), (0.86, '#4f8fd2'), (1, '#8cc4ec')],
        cloud=('#3c68b0', '#b4dcf8', '#1c3478'), light=-1,
        far=('#4a7cc0', '#6aa0d4', '#a8d4f0'), mid=('#22668c', '#3684a0', '#8cd0e0'), near=('#1a5460', '#226c66', '#7fd0c8'),
        pasture=('#2f8478', '#3fa088'), wood=('#0f3c48', '#17585a', '#48a894'), mist=('#a8d8f8', 70),
        tree=('#0c3440', '#14564e', '#3c9c82', '#a4e8d0'), trunk=('#7a98b8', '#3a5070'), ipe=('#d8d088', '#f8f4b8', '#8c8a58'),
        wall=('#a8c0ec', '#7088c0'), roof=('#6a5488', '#4a3868'), lit='#ffd870', church=('#d8e8ff', '#90a8d8'),
        grass=('#237058', '#184c48'), rail=('#e4f0ff', '#8ca4c8', '#3c4c70'), post='#2c3a58',
        road=('#33426a', '#252e4e'), line='#dce8f8', yellow='#d8c070', streak=('#5a6c98', '#18203a'), pole=('#8098b8', '#44587c'),
        sign=('#1f8a5c', '#126044', '#e8f4ff'),
        earth=('#6a5a8c', '#4c4070'), cow=('#e4eeff', '#8ca0d0', '#5c70a8', '#222a4c'), cane=('#5cb08c', '#3c8c78'), coffee=('#124a48', '#2f8a6c'),
        bloom=('#8a78d0', '#b8a8f0'), wire='#7088b0', mound=('#8a7a9c', '#5a4c78'), wood_post=('#8a7a9c', '#3c3458'),
    ),
    'dawn': dict(
        sky=[(0, '#2a2a7a'), (0.22, '#6444a0'), (0.44, '#d0609c'), (0.64, '#ff8c64'), (0.82, '#ffc26a'), (1, '#fff0b4')],
        cloud=('#e878a0', '#ffe0a0', '#8a50a0'), light=1,
        far=('#a880bc', '#e4a4b4', '#ffe4b8'), mid=('#5c84a0', '#a098ac', '#ffdca0'), near=('#3c7a6c', '#5a9c74', '#ffe090'),
        pasture=('#78b070', '#a4c878'), wood=('#285e58', '#3c8460', '#c8d870'), mist=('#ffe4cc', 120),
        tree=('#1c4a50', '#2c7a56', '#8cc860', '#ffe898'), trunk=('#d8b8a0', '#6a5068'), ipe=('#f0b020', '#ffe45a', '#b87410'),
        wall=('#ffe0cc', '#d89c98'), roof=('#c8604c', '#8a3848'), lit='#fff0a0', church=('#fff4e8', '#e0a8a0'),
        grass=('#4c9458', '#2c6850'), rail=('#fff4dc', '#c0a8b0', '#5c4c70'), post='#4a3c60',
        road=('#5c5478', '#423c60'), line='#fff0e0', yellow='#ffd060', streak=('#8a7c98', '#322c4c'), pole=('#c8b0b8', '#6c5878'),
        sign=('#289466', '#176848', '#fffbe8'),
        earth=('#d07850', '#a4503c'), cow=('#fff8ee', '#d0b0b0', '#a08494', '#3c2838'), cane=('#c8dc78', '#8cb85c'), coffee=('#1c5c48', '#4c9c5c'),
        bloom=('#b060c8', '#e098e0'), wire='#8a7088', mound=('#c88a5c', '#8a5440'), wood_post=('#c89870', '#6a4438'),
    ),
}


def wrap(fn, width=W):
    for dx in (-width, 0, width):
        fn(dx)


def smear(im, px):
    """Sideways motion blur on a finished 4x painting, wrapping round so the strip still repeats."""
    k = int(px * SS)
    if k < 2:
        return im
    a = np.asarray(im.convert('RGBa'), dtype=np.float32)
    pad = np.concatenate([a[:, -k:], a, a[:, :k]], axis=1)
    c = np.cumsum(pad, axis=1)
    out = (c[:, k:] - c[:, :-k])[:, k // 2:k // 2 + a.shape[1]] / k
    return Image.fromarray(out.clip(0, 255).astype(np.uint8), 'RGBa').convert('RGBA')


# ------------------------------------------------------------------ sky

def sky(tod):
    """The sky does not scroll. Night: a full moon. Dawn: the first rays from behind the hills."""
    p = PAL[tod]
    Wd, H = V, 184
    P = Painter(Wd, H, (0, 0, 0, 255))
    P.grad(0, 0, Wd, H, [(t, C(c)) for t, c in p['sky']])
    body, lit, shade = p['cloud']
    if tod == 'night':
        mx, my, mr = 66, 50, 23
        P.ell((mx - 58, my - 58, mx + 58, my + 58), C('#9cc8ff', 60), blur=12)
        P.ell((mx - 34, my - 34, mx + 34, my + 34), C('#d4ecff', 110), blur=6)
        P.gell((mx - mr, my - mr, mx + mr, my + mr), [(0, C('#fffff4')), (1, C('#f0eccc'))])
        for dx, dy, rx, ry in ((-8, -7, 7, 5), (6, -11, 4, 3), (9, 3, 6, 7), (-5, 8, 5, 4), (-13, 3, 3, 4), (1, -2, 3, 2)):
            P.ell((mx + dx - rx, my + dy - ry, mx + dx + rx, my + dy + ry), C('#c4c8b4', 175), blur=0.6)
        clouds = [(52, 70, 60), (150, 34, 46), (196, 88, 52), (20, 112, 44), (118, 118, 64), (226, 58, 34), (92, 22, 30)]
    else:
        sx, sy = 176, 158
        R = Painter(Wd, H)
        for k, a in enumerate(range(-168, -8, 17)):
            a0, a1 = math.radians(a), math.radians(a + (4 if k % 2 else 6.5))
            R.poly([(sx, sy), (sx + math.cos(a0) * 300, sy + math.sin(a0) * 300), (sx + math.cos(a1) * 300, sy + math.sin(a1) * 300)],
                   C('#fff0b0', 120 if k % 2 else 90), blur=1.0)
        ra = np.array(R.im)
        yy, xx = np.mgrid[0:ra.shape[0], 0:ra.shape[1]]
        fade = np.clip(1 - np.hypot(xx / SS - sx, yy / SS - sy) / 190, 0, 1) ** 1.3
        ra[..., 3] = (ra[..., 3] * fade).astype(np.uint8)
        P.im.alpha_composite(Image.fromarray(ra, 'RGBA'))
        P.ell((sx - 74, sy - 60, sx + 74, sy + 60), C('#fff2b0', 120), blur=14)
        P.ell((sx - 30, sy - 26, sx + 30, sy + 26), C('#ffffff', 190), blur=7)
        clouds = [(40, 64, 56), (128, 30, 50), (214, 50, 44), (84, 96, 40), (10, 122, 40), (150, 78, 30), (228, 104, 36)]
    for cx, cy, w in clouds:
        h = 2.6 + w / 26
        P.ell((cx - w / 2, cy - h, cx + w / 2, cy + h), C(body, 235), blur=0.7)
        P.ell((cx - w / 3, cy - h * 2.1, cx + w / 5, cy + h * 0.2), C(body, 235), blur=0.7)
        P.ell((cx - w / 2 + 4, cy + h * 0.2, cx + w / 2 - 4, cy + h * 1.2), C(shade, 110), blur=0.9)
        if tod == 'night':   # silver along the top, where the moon catches it
            P.ell((cx - w / 3 + 2, cy - h * 2.1, cx + w / 5 - 4, cy - h * 1.3), C(lit, 200), blur=0.6)
            P.ell((cx - w / 2 + 6, cy - h, cx - w / 3 + 2, cy - h * 0.4), C(lit, 160), blur=0.6)
        else:                # gold underneath, where the sun reaches up
            P.ell((cx - w / 2 + 5, cy + h * 0.1, cx + w / 2 - 3, cy + h * 0.9), C(lit, 220), blur=0.6)
    im = pixels(P, colors=56)
    if tod == 'night':
        px = im.load()
        r = random.Random(7)
        for _ in range(120):
            x, y = r.randrange(Wd), int(r.random() ** 1.6 * 130)
            if (x - 66) ** 2 + (y - 50) ** 2 < 40 ** 2:
                continue
            px[x, y] = r.choice([(255, 255, 255, 255), (190, 220, 255, 255), (140, 180, 240, 255), (255, 240, 200, 255)])
            if r.random() < 0.08:
                for ox, oy in ((1, 0), (-1, 0), (0, 1), (0, -1)):
                    if 0 <= x + ox < Wd and 0 <= y + oy < H:
                        px[x + ox, y + oy] = (150, 190, 245, 255)
    return im, 0


# ------------------------------------------------------------------ hills

def _dome(P, cx, base, rx, ry, cols, light, bottom, soft=0.0):
    """One round hill: a lit rim on the side the light comes from, darker towards its foot."""
    top, bot, rim = cols
    P.ell((cx - rx, base - ry, cx + rx, base + ry), mix(rim, top, soft))
    P.gell((cx - rx - light * 1.6, base - ry + 1.0, cx + rx - light * 1.6, base + ry + 1.0), [(0, C(top)), (0.5, C(bot)), (1, C(bot))])
    P.rect(cx - rx - 2, base, cx + rx + 2, bottom, C(bot))


def hills_far(tod):
    """The farthest ridge, blue with distance. Row 0 is world y 96."""
    p = PAL[tod]
    T, H = 96, 88
    P = Painter(W, H)
    for cx, base, rx, ry in ((40, 150, 70, 36), (150, 152, 60, 28), (236, 150, 80, 44), (330, 154, 64, 30), (420, 150, 76, 40), (96, 156, 50, 20), (288, 158, 44, 18)):
        wrap(lambda dx: _dome(P, dx + cx, base - T, rx, ry, p['far'], p['light'], H, 0.55))
    wrap(lambda dx: P.grad(dx, 40, dx + W, H, [(0, C(p['mist'][0], 0)), (1, C(p['mist'][0], p['mist'][1] + 60))]))
    return pixels(P, colors=12), T


def hills_mid(tod):
    """The middle ridge. It repeats every 240 pixels. Row 0 is world y 104."""
    p = PAL[tod]
    T, H = 104, 80
    P = Painter(W, H)
    for cx, base, rx, ry in ((30, 160, 56, 30), (120, 164, 60, 36), (200, 162, 48, 24), (76, 168, 40, 18), (168, 170, 36, 16)):
        for rep in (0, 240):
            wrap(lambda dx: _dome(P, dx + cx + rep, base - T, rx, ry, p['mid'], p['light'], H, 0.35))
    wrap(lambda dx: P.grad(dx, 44, dx + W, H, [(0, C(p['mist'][0], 0)), (1, C(p['mist'][0], p['mist'][1] + 30))]))
    return pixels(P, colors=12), T


def _clump(P, r, x, y, n, cols, light, size=3.0):
    dark, midc, lit = cols
    for _ in range(n):
        cx, cy, rad = x + r.uniform(-size * 2.4, size * 2.4), y + r.uniform(-size * 0.8, size * 0.8), r.uniform(size * 0.7, size * 1.2)
        P.ell((cx - rad, cy - rad * 0.85, cx + rad, cy + rad * 0.85), C(dark))
        P.ell((cx - rad * 0.7 + light * rad * 0.25, cy - rad * 0.8, cx + rad * 0.7 + light * rad * 0.25, cy + rad * 0.2), C(midc))
        P.ell((cx - rad * 0.3 + light * rad * 0.4, cy - rad * 0.75, cx + rad * 0.3 + light * rad * 0.4, cy - rad * 0.25), C(lit, 200))


TOWN_X = 318   # where the little town sits on the near hills

# The near hills, back to front: centre, foot, half width, height, and what grows on them.
NEAR = [
    (60, 170, 74, 34, 'forest'), (190, 172, 70, 28, 'pasture'), (TOWN_X + 30, 170, 92, 36, 'town'), (452, 172, 60, 30, 'coffee'),
    (566, 170, 84, 38, 'forest'), (690, 172, 66, 30, 'cane'), (800, 170, 86, 34, 'pasture'), (908, 172, 62, 30, 'eucalyptus'),
    (126, 176, 44, 16, 'wood'), (268, 178, 40, 14, 'pasture'), (628, 178, 42, 15, 'pasture'), (858, 178, 44, 15, 'coffee'),
]


def _on_dome(r, cx, base, rx, ry, lo=0.15, hi=0.85):
    """A random spot on the face of a hill."""
    while True:
        x, y = r.uniform(-rx, rx), r.uniform(-ry * hi, -ry * lo)
        if (x / rx) ** 2 + (y / ry) ** 2 < 0.8:
            return cx + x, base + y


def _cover(P, kind, cx, base, rx, ry, p, light, T, cows):
    """What grows on one hill, painted on a layer of its own and cut to the hill's outline."""
    Q = Painter(P.w, P.h)
    r = random.Random(int(cx) * 3 + int(rx))
    if kind == 'forest':        # a block of Atlantic forest: crown against crown, a few in flower
        for _ in range(int(rx * ry / 7)):
            x, y = _on_dome(r, cx, base, rx, ry, -0.05, 1.0)
            rad = r.uniform(2.6, 4.4)
            col = p['wood']
            roll = r.random()
            if roll < 0.035:
                col = (p['ipe'][2], p['ipe'][0], p['ipe'][1])
            elif roll < 0.07:
                col = (p['wood'][0], p['bloom'][0], p['bloom'][1])
            Q.ell((x - rad, y - rad * 0.8, x + rad, y + rad * 0.8), C(col[0]))
            Q.ell((x - rad * 0.7 + light * rad * 0.25, y - rad * 0.78, x + rad * 0.7 + light * rad * 0.25, y + rad * 0.15), C(col[1]))
            Q.ell((x - rad * 0.3 + light * rad * 0.45, y - rad * 0.72, x + rad * 0.3 + light * rad * 0.45, y - rad * 0.2), C(col[2], 210))
    elif kind in ('pasture', 'town'):   # cattle paths along the slope, the odd tree, termite mounds
        for k in range(1, 4):
            Q.line([(cx + math.cos(a) * (rx - 4), base + 5 * k - math.sin(a) * (ry - 2)) for a in [math.radians(d) for d in range(20, 161, 10)]], C(p['near'][0], 70), 0.6)
        if kind == 'pasture':
            for _ in range(3):
                x, y = _on_dome(r, cx, base, rx, ry)
                Q.rect(x - 0.4, y - 1, x + 0.4, y + 3, C(p['wood'][0]))
                _clump(Q, r, x, y - 2.5, 3, p['wood'], light, 2.2)
            for _ in range(4):
                x, y = _on_dome(r, cx, base, rx, ry)
                Q.poly([(x - 1.2, y), (x, y - 2.4), (x + 1.2, y)], C(p['mound'][0]))
            for _ in range(7):
                cows.append(_on_dome(r, cx, base, rx, ry, 0.12, 0.8) + (r.random() < 0.5,))
            a0 = [math.radians(d) for d in range(35, 146, 5)]     # a fence over the brow
            pts = [(cx + math.cos(a) * (rx - 9), base - 3 - math.sin(a) * (ry - 9)) for a in a0]
            Q.line(pts, C(p['wire'], 150), 0.4)
            for x, y in pts[::2]:
                Q.rect(x - 0.3, y - 1.6, x + 0.3, y + 0.6, C(p['wood_post'][1]))
    elif kind == 'coffee':      # rows of coffee following the slope, red earth between them
        Q.ell((cx - rx, base - ry, cx + rx, base + ry), C(p['earth'][0], 150))
        for k in range(11):
            off = 2 + k * 3.6
            arc = [(cx + math.cos(a) * (rx + 2), base + off - math.sin(a) * ry) for a in [math.radians(d) for d in range(4, 177, 4)]]
            Q.line(arc, C(p['coffee'][0]), 2.0)
            Q.line([(x + light * 0.3, y - 0.7) for x, y in arc], C(p['coffee'][1]), 0.8)
    elif kind == 'cane':        # sugar cane, and a strip already cut down to the red earth
        Q.ell((cx - rx, base - ry, cx + rx, base + ry), C(p['cane'][0]))
        for k in range(int(rx)):
            x = cx - rx + k * 2
            Q.rect(x, base - ry, x + 0.7, base + 8, C(p['cane'][1], 170))
        cut = [(cx + 4, base - ry - 2), (cx + 26, base - ry - 2), (cx + 44, base + 10), (cx + 14, base + 10)]
        Q.poly(cut, C(p['earth'][0]))
        for k in range(7):
            Q.line([(cx + 6 + k * 3, base - ry), (cx + 17 + k * 4.2, base + 10)], C(p['earth'][1]), 0.6)
    elif kind == 'eucalyptus':  # a planted block: one height, straight edges, pale trunks along its foot
        block = [(cx - rx * 0.62, base - ry * 0.5), (cx - rx * 0.3, base - ry * 1.02), (cx + rx * 0.5, base - ry * 0.98), (cx + rx * 0.7, base - ry * 0.42), (cx + rx * 0.7, base - ry * 0.2), (cx - rx * 0.62, base - ry * 0.26)]
        Q.poly(block, C(p['wood'][0]))
        for k in range(int(rx * 1.3 / 2.2)):
            x = cx - rx * 0.62 + k * 2.2
            t = (x - (cx - rx * 0.62)) / (rx * 1.32)
            y0 = base - ry * (0.5 + 0.52 * math.sin(min(1, t * 1.25) * math.pi * 0.62))
            Q.ell((x - 1.3, y0 - 1.2, x + 1.3, y0 + 3), C(p['wood'][1]))
            Q.ell((x - 0.7 + light * 0.5, y0 - 1.2, x + 0.7 + light * 0.5, y0 + 0.8), C(p['wood'][2]))
            Q.rect(x - 0.25, base - ry * (0.26 - 0.06 * t) - 3.2, x + 0.25, base - ry * (0.26 - 0.06 * t) + 0.5, C(p['trunk'][0], 220))
    else:                       # 'wood': scattered woodland
        for _ in range(int(rx * ry / 40)):
            x, y = _on_dome(r, cx, base, rx, ry, -0.05, 0.95)
            _clump(Q, r, x, y, 3, p['wood'], light)
    body = Q.pmask(ellipse=(cx - rx - light * 1.6, base - ry + 1.0, cx + rx - light * 1.6, base + ry + 1.0))
    Q.erase(ImageChops.invert(body))
    P.im.alpha_composite(Q.im)


def hills_near(tod):
    """Hills of pasture, forest, coffee and cane, and a small town with its church. Row 0 is world y 112."""
    p = PAL[tod]
    T, H = 112, 72
    Wd = WIDE
    P = Painter(Wd, H)
    light = p['light']
    cows = []
    for cx, base, rx, ry, kind in NEAR:
        cols = {'forest': (p['wood'][1], p['wood'][0], p['near'][2]), 'coffee': (p['coffee'][1], p['coffee'][1], p['near'][2]),
                'cane': (p['cane'][0], p['cane'][1], p['near'][2]), 'wood': p['near'], 'eucalyptus': p['near']}.get(kind, (p['pasture'][1], p['pasture'][0], p['near'][2]))
        for dx in (-Wd, 0, Wd):
            if dx + cx + rx < 0 or dx + cx - rx > Wd:
                continue
            _dome(P, dx + cx, base - T, rx, ry, cols, light, H)
            _cover(P, kind, dx + cx, base - T, rx, ry, p, light, T, cows)
    # forest in the folds between the hills
    for x, y, n in ((8, 160, 9), (126, 158, 8), (250, 162, 8), (262, 168, 9), (410, 162, 8), (400, 168, 9), (500, 164, 8), (640, 166, 8), (746, 166, 8), (858, 164, 7), (950, 166, 8)):
        wrap(lambda dx: _clump(P, random.Random(x * 7 + y), dx + x, y - T, n, p['wood'], light), Wd)
    # the town: houses on two terraces, the church on top
    wall, wall_sh = p['wall']
    roof, roof_sh = p['roof']
    houses = []
    hr = random.Random(5)
    for row, (y, x0, x1) in enumerate(((148, TOWN_X - 26, TOWN_X + 86), (141, TOWN_X - 8, TOWN_X + 70))):
        x = x0
        while x < x1:
            w, h = hr.randint(7, 11), hr.randint(5, 7)
            if not (row == 1 and TOWN_X + 20 < x + w / 2 < TOWN_X + 44):   # leave the square in front of the church
                houses.append((x, y - T, w, h))
            x += w + hr.randint(1, 4)
    houses.append((818, 146 - T, 12, 6))                                   # a farmhouse among the cattle
    houses.append((832, 147 - T, 7, 5))
    for x, y, w, h in houses:
        P.grad(x, y - h, x + w, y, [(0, C(wall)), (1, C(wall_sh))])
        P.poly([(x - 1, y - h), (x + w / 2, y - h - 3.4), (x + w + 1, y - h)], C(roof))
        P.poly([(x + w / 2, y - h - 3.4), (x + w + 1, y - h), (x + w / 2 + light * 1.5, y - h)], C(roof_sh if light < 0 else p['near'][2], 150))
    cx, cy = TOWN_X + 32, 139 - T
    cw, csh = p['church']
    P.grad(cx - 7, cy - 12, cx + 7, cy, [(0, C(cw)), (1, C(csh))])                      # nave
    P.poly([(cx - 8, cy - 12), (cx, cy - 17), (cx + 8, cy - 12)], C(roof))
    for sx in (-9.5, 6.5):                                                               # two towers
        P.grad(cx + sx, cy - 20, cx + sx + 3.6, cy, [(0, C(cw)), (1, C(csh))])
        P.poly([(cx + sx - 0.6, cy - 20), (cx + sx + 1.8, cy - 25), (cx + sx + 4.2, cy - 20)], C(roof))
    P.rect(cx - 0.4, cy - 21.5, cx + 0.4, cy - 17, C(cw))
    P.rect(cx - 1.4, cy - 20.4, cx + 1.4, cy - 19.6, C(cw))
    wrap(lambda dx: P.grad(dx, 40, dx + Wd, H, [(0, C(p['mist'][0], 0)), (1, C(p['mist'][0], p['mist'][1]))]), Wd)
    im = pixels(P, colors=56)
    d = ImageDraw.Draw(im)
    lit = C(p['lit'])
    dark = C(p['roof'][1])
    wr = random.Random(9)
    odds = 0.75 if tod == 'night' else 0.3
    for x, y, w, h in houses:
        for wx in range(int(x) + 2, int(x + w) - 1, 3):
            d.point([(wx, int(y) - 3)], fill=lit if wr.random() < odds else dark)
    d.rectangle([cx - 1, cy - 6, cx, cy - 1], fill=dark)                                  # the church door
    d.point([(cx - 8, cy - 15), (cx + 8, cy - 15), (cx - 1, cy - 10), (cx, cy - 10)], fill=lit)
    if tod == 'night':                                                                    # street lamps up the hill
        for lx, ly in ((TOWN_X - 30, 152), (TOWN_X + 6, 150), (TOWN_X + 44, 151), (TOWN_X + 90, 152), (TOWN_X + 30, 144)):
            d.point([(lx, ly - T)], fill=(255, 244, 190, 255))
    # the cattle: white humped Nelore, a few pixels each at this distance
    body, shade, _, ink = (C(c) for c in p['cow'])
    for x, y, left in cows:
        x, y = int(x) % Wd, int(y)
        if not (2 < x < Wd - 6 and 4 < y < H - 2):
            continue
        d.rectangle([x, y, x + 3, y + 1], fill=body)
        d.point([(x + 1, y - 1) if left else (x + 2, y - 1)], fill=body)          # the hump
        d.point([(x, y + 2), (x + 3, y + 2)], fill=ink)                           # legs
        d.point([(x - 1, y + 1) if left else (x + 4, y + 1)], fill=shade)         # head down, grazing
        d.point([(x + 3, y + 1) if left else (x, y + 1)], fill=shade)
    # a relay mast with a red lamp
    d.line([(64, 138 - T - 14), (64, 138 - T)], fill=C(p['wood'][0]))
    d.point([(64, 138 - T - 15)], fill=(255, 80, 80, 255))
    return im, T


# ------------------------------------------------------------------ the trees along the road

def _eucalyptus(P, r, x, base, h, p, light):
    dark, midc, lit, rim = p['tree']
    lean = r.uniform(-2, 2)
    P.line([(x, base), (x + lean * 0.4, base - h * 0.55), (x + lean, base - h * 0.92)], C(p['trunk'][1]), 1.5)
    P.line([(x - 0.4 * light, base), (x + lean * 0.4 - 0.4 * light, base - h * 0.55)], C(p['trunk'][0]), 0.6)
    spots = [(r.uniform(-6, 6), r.uniform(0.62, 1.0)) for _ in range(11)] + [(r.choice((-1, 1)) * r.uniform(4, 8), r.uniform(0.42, 0.58)) for _ in range(2)]
    for ox, t in sorted(spots, key=lambda s: s[1]):
        cx, cy = x + lean * t + ox * (1.1 - abs(t - 0.78) * 2.2), base - h * t
        if t < 0.6:
            P.line([(x + lean * t * 0.6, cy + 5), (cx, cy)], C(p['trunk'][1]), 0.8)
        rx, ry = r.uniform(2.8, 4.6), r.uniform(2.4, 3.6)
        P.ell((cx - rx, cy - ry, cx + rx, cy + ry), C(dark))
        P.ell((cx - rx * 0.75 + light * 0.8, cy - ry * 0.95, cx + rx * 0.75 + light * 0.8, cy + ry * 0.2), C(midc))
        P.ell((cx - rx * 0.42 + light * 1.5, cy - ry * 0.9, cx + rx * 0.42 + light * 1.5, cy - ry * 0.15), C(lit))
        if r.random() < 0.5:
            P.ell((cx - rx * 0.2 + light * 2.0, cy - ry * 0.85, cx + rx * 0.2 + light * 2.0, cy - ry * 0.5), C(rim, 190))


def _araucaria(P, x, base, h, p, light):
    """The Paraná pine: a bare trunk and a crown like a candelabra."""
    dark, midc, lit, rim = p['tree']
    P.rect(x - 1, base - h + 4, x + 1, base, C(p['trunk'][1]))
    P.rect(x - 1 if light < 0 else x + 0.3, base - h + 6, x - 0.3 if light < 0 else x + 1, base, C(p['trunk'][0]))
    for i, hw in enumerate((13, 10, 6.5)):
        y = base - h + 5 + i * 6.5
        for sg in (-1, 1):
            pts = [(x, y + 2.5), (x + sg * hw * 0.5, y + 2.2), (x + sg * hw * 0.85, y), (x + sg * hw, y - 3)]
            P.line(pts, C(dark), 3.2)
            P.line([(a, b - 1.1) for a, b in pts[1:]], C(midc), 1.5)
            P.ell((x + sg * hw - 3, y - 6, x + sg * hw + 3, y - 1), C(dark))
            P.ell((x + sg * hw - 2 + light, y - 6, x + sg * hw + 2 + light, y - 3), C(lit))
            P.ell((x + sg * hw - 1 + light * 1.4, y - 6, x + sg * hw + 1 + light * 1.4, y - 4.6), C(rim, 200))
    P.ell((x - 4, base - h, x + 4, base - h + 6), C(dark))
    P.ell((x - 3 + light, base - h, x + 3 + light, base - h + 3.5), C(lit))


def _banana(P, r, x, base, p, light):
    dark, midc, lit, rim = p['tree']
    for ang in (-62, -34, -10, 14, 38, 66):
        a = math.radians(ang - 90)
        ln = r.uniform(15, 21)
        tx, ty = x + math.cos(a) * ln, base + math.sin(a) * ln * 0.9 + abs(ang) * 0.1
        mx, my = x + math.cos(a) * ln * 0.55, base + math.sin(a) * ln * 0.75
        nx, ny = -math.sin(a) * 2.6, math.cos(a) * 2.6
        P.poly([(x, base - 2), (mx + nx, my + ny), (tx, ty), (mx - nx, my - ny)], C(midc if (ang * light) > 0 else dark))
        P.line([(x, base - 2), (mx, my), (tx, ty)], C(lit), 0.7)
    P.rect(x - 1.2, base - 8, x + 1.2, base, C(p['trunk'][1]))


def _bush(P, r, x, base, wd, p, light, cols=None, size=1.0, count=0):
    dark, midc, lit, rim = p['tree']
    if cols:
        midc, lit, dark = cols
    for _ in range(int(wd / (2.2 * size))):
        cx, rad = x + r.uniform(0, wd), r.uniform(3, 5.5) * size
        cy = base - rad * r.uniform(0.5, 1.2)
        P.ell((cx - rad, cy - rad, cx + rad, cy + rad), C(dark))
        P.ell((cx - rad * 0.72 + light, cy - rad * 0.95, cx + rad * 0.72 + light, cy + rad * 0.15), C(midc))
        P.ell((cx - rad * 0.35 + light * 1.6, cy - rad * 0.9, cx + rad * 0.35 + light * 1.6, cy - rad * 0.3), C(lit))


def cow(tod, grazing=True, flip=False):
    """A Nelore: white, grey over the neck and the hump on its shoulders. 32 by 22, hooves on the bottom row, middle at x 16."""
    p = PAL[tod]
    P = Painter(32, 22)
    x, base = 16, 21.5
    body, shade, deep, ink = p['cow']
    s = -1 if flip else 1

    def box(a, y0, b, y1, col):
        P.rect(min(x + s * a, x + s * b), y0, max(x + s * a, x + s * b), y1, C(col))

    def ell(a, y0, b, y1, col):
        P.ell((min(x + s * a, x + s * b), y0, max(x + s * a, x + s * b), y1), C(col))

    def poly(pts, col):
        P.poly([(x + s * a, b) for a, b in pts], C(col))
    for lx, col in ((-6.6, deep), (4.2, deep), (-8, shade), (5.6, shade)):       # far legs, then near legs
        box(lx, base - 7, lx + 1.5, base, col)
        box(lx, base - 1.1, lx + 1.5, base, ink)
    poly([(-8.6, base - 12.6), (7, base - 12.8), (8.4, base - 9), (6.6, base - 6.2), (-8, base - 6), (-9, base - 9)], body)
    poly([(-8.6, base - 8), (8, base - 8.4), (6.6, base - 6.2), (-8, base - 6)], shade)                  # belly in shadow
    ell(1.4, base - 15.4, 7.6, base - 10.6, deep)                                                        # the hump
    poly([(3.4, base - 12.6), (8, base - 12.4), (8.4, base - 9), (5.6, base - 8.6)], deep)                # grey shoulder
    box(-9.4, base - 12.4, -8.6, base - 6, shade)                                                        # tail
    box(-9.6, base - 6, -8.4, base - 4.4, ink)
    if grazing:
        poly([(6, base - 12), (8.6, base - 11.4), (12.6, base - 5), (10, base - 3.6)], deep)             # neck, reaching down
        poly([(9.6, base - 5.6), (12.8, base - 5.4), (14.6, base - 1.4), (11.6, base - 0.8)], body)      # head
        box(12.6, base - 2.2, 14.6, base - 0.8, ink)                                                     # muzzle
        box(9, base - 5.8, 10.4, base - 3.6, deep)                                                       # ear, hanging
        box(11.6, base - 4.4, 12.4, base - 3.6, ink)
    else:
        poly([(6, base - 12.4), (9.6, base - 15.8), (12, base - 13), (8.4, base - 8.6)], deep)           # neck, up
        poly([(9, base - 17), (12.6, base - 17.2), (15, base - 13.4), (13.6, base - 12), (9.6, base - 13)], body)
        box(13.4, base - 14, 15, base - 12.2, ink)
        box(8, base - 16, 9.4, base - 13.2, deep)
        box(11.4, base - 16, 12.2, base - 15.2, ink)
        box(9.6, base - 18.4, 10.4, base - 17, shade)                                                    # a short horn
    return outline(pixels(P, colors=16), strength=0.45)


# What stands along the far verge, left to right, over 960 pixels: woodland, then open pasture
# behind a wire fence, a wall of forest, a field of cane, and woodland again.
PLAN = [('euc', 6, 70), ('euc', 17, 78), ('euc', 26, 62), ('bush', 0, 40), ('arau', 62, 64), ('ban', 84, 0), ('bush', 74, 30),
        ('ipe', 128, 0), ('bush', 112, 34), ('euc', 176, 74), ('euc', 188, 82), ('euc', 199, 66), ('euc', 209, 76), ('bush', 168, 52),
        ('pasture', 232, 208),
        ('arau', 452, 72), ('arau', 474, 58), ('bush', 444, 40),
        ('forest', 500, 176),
        ('ban', 690, 0), ('bush', 680, 20), ('cane', 706, 130),
        ('euc', 852, 76), ('euc', 863, 64), ('bush', 840, 40), ('ban', 902, 0), ('ipe', 930, 0), ('bush', 892, 60)]


def trees(tod):
    """The far verge: trees, a pasture, forest, cane, and the poles and wires that follow the road. Row 0 is world y 84."""
    p = PAL[tod]
    T, H = 84, 96
    Wd = WIDE
    base = 174 - T
    P = Painter(Wd, H)
    light = p['light']
    dark, midc, lit, rim = p['tree']
    herd, fences = [], []
    for kind, x, h in PLAN:
        def one(dx, kind=kind, x=x, h=h):
            if dx + x + max(h, 40) < -20 or dx + x > Wd + 40:
                return
            r = random.Random(x * 13 + h)
            if kind == 'euc':
                _eucalyptus(P, r, dx + x, base, h, p, light)
            elif kind == 'arau':
                _araucaria(P, dx + x, base, h, p, light)
            elif kind == 'ban':
                _banana(P, r, dx + x, base, p, light)
            elif kind == 'ipe':   # the yellow ipê, in flower
                P.line([(dx + x, base), (dx + x - 1, base - 16), (dx + x - 5, base - 24)], C(p['trunk'][1]), 1.6)
                P.line([(dx + x - 1, base - 14), (dx + x + 5, base - 23)], C(p['trunk'][1]), 1.2)
                _bush(P, r, dx + x - 14, base - 20, 28, p, light, cols=p['ipe'])
                _bush(P, r, dx + x - 9, base - 27, 18, p, light, cols=p['ipe'])
            elif kind == 'pasture':   # open grass, a wire fence, cattle, termite mounds, one big tree for shade
                x0 = dx + x
                g = base - 7                                                 # the grass the cattle stand on, clear of the verge
                P.grad(x0 - 8, g - 4, x0 + h + 8, base + 3, [(0, C(p['pasture'][1])), (1, C(p['pasture'][0]))])
                P.ell((x0 + 50, g - 9, x0 + 170, g + 6), C(p['pasture'][1]))
                tx = x0 + 150                                                # the shade tree
                P.line([(tx, g), (tx - 1, g - 22)], C(p['trunk'][1]), 2.6)
                P.line([(tx - 1, g - 16), (tx - 10, g - 26)], C(p['trunk'][1]), 1.4)
                P.line([(tx - 1, g - 18), (tx + 9, g - 27)], C(p['trunk'][1]), 1.4)
                _bush(P, r, tx - 24, g - 22, 48, p, light, size=1.5)
                _bush(P, r, tx - 16, g - 32, 32, p, light, size=1.4)
                P.ell((tx - 20, g - 2.5, tx + 20, g + 1), C(p['near'][0], 120))
                for mx, mh in ((x0 + 22, 6), (x0 + 98, 8), (x0 + 190, 5)):    # termite mounds
                    P.gpoly([(mx - 3.4, g), (mx - 1, g - mh), (mx + 1.4, g - mh * 0.9), (mx + 3.6, g)], [(0, C(p['mound'][0])), (1, C(p['mound'][1]))])
                for cx_, graze, flip in ((x0 + 46, True, False), (x0 + 74, False, True), (x0 + 120, True, True), (x0 + 180, True, False)):
                    P.ell((cx_ - 9, g - 4, cx_ + 10, g - 1.6), C(p['near'][0], 120))
                    if 0 <= cx_ < Wd:
                        herd.append((cx_, g - 2, graze, flip))
                fences.append((x0, g, h))
            elif kind == 'forest':    # where the forest comes right down to the road
                x0 = dx + x
                for k in range(int(h / 9)):
                    tx = x0 + 4 + k * 9 + r.uniform(-2, 2)
                    P.line([(tx, base), (tx + r.uniform(-2, 2), base - r.uniform(30, 52))], C(p['trunk'][1]), r.uniform(1.0, 2.0))
                for layer, (y0, n, size) in enumerate(((base - 26, 44, 1.5), (base - 38, 40, 1.4), (base - 49, 34, 1.25), (base - 58, 22, 1.1), (base - 12, 40, 1.2))):
                    _bush(P, r, x0 - 4, y0 + r.uniform(-2, 2), h + 8, p, light, size=size, count=n)
                for _ in range(5):    # crowns in flower, and the silver of an embaúba
                    fx = x0 + r.uniform(8, h - 20)
                    cols = r.choice(((p['ipe'][0], p['ipe'][1], p['ipe'][2]), (p['bloom'][0], p['bloom'][1], dark)))
                    _bush(P, r, fx, base - r.uniform(40, 58), 12, p, light, cols=cols, size=1.2)
                _bush(P, r, x0 - 6, base + 2, h + 12, p, light)
            elif kind == 'cane':      # sugar cane, taller than a man, with its feathery tops
                x0 = dx + x
                P.grad(x0, base - 20, x0 + h, base + 2, [(0, C(p['cane'][0])), (1, C(p['cane'][1]))])
                for k in range(int(h / 1.6)):
                    bx = x0 + k * 1.6
                    top = base - 20 - r.uniform(0, 6)
                    P.line([(bx, base), (bx + r.uniform(-1.5, 1.5), top)], C(p['cane'][1] if k % 3 else p['tree'][1]), 0.7)
                    if k % 4 == 0:
                        P.line([(bx, top), (bx + light * 2.4, top - 4)], C(p['mist'][0], 200), 0.6)
                P.rect(x0, base - 1, x0 + h, base + 2, C(p['earth'][1]))
            else:
                _bush(P, r, dx + x, base + 2, h, p, light)
        wrap(one, Wd)
    # concrete poles and their wires
    pole, pole_sh = p['pole']
    for x in range(44, Wd, 160):
        def one(dx, x=x):
            if dx + x + 170 < 0 or dx + x - 10 > Wd:
                return
            for k, sag in ((0, 9), (3, 10)):
                pts = [(dx + x + t * 160, 100 - T + k + sag * (1 - (2 * t - 1) ** 2)) for t in [i / 16 for i in range(17)]]
                P.line(pts, C(pole_sh, 200), 0.5)
            P.grad(dx + x - 1.2, 96 - T, dx + x + 1.2, base + 2, [(0, C(pole)), (1, C(pole_sh))], horizontal=light < 0)
            P.rect(dx + x - 6, 99 - T, dx + x + 6, 100.4 - T, C(pole_sh))
            P.rect(dx + x - 4, 102 - T, dx + x + 4, 103.2 - T, C(pole_sh))
        wrap(one, Wd)
    im = pixels(P, colors=56)
    for cx_, g, graze, flip in herd:
        c = cow(tod, graze, flip)
        im.alpha_composite(c, (int(cx_) - 16, int(g) - 20))
    F = Painter(Wd, H)                                                     # the fences, in front of the cattle
    for x0, g, h in fences:
        for k in range(int(h / 13) + 1):
            px_ = x0 + k * 13
            F.grad(px_ - 0.8, g - 6, px_ + 0.8, g + 5, [(0, C(p['wood_post'][0])), (1, C(p['wood_post'][1]))], horizontal=True)
        for wy in (g - 3.6, g):
            F.rect(x0, wy, x0 + h, wy + 0.5, C(p['wire'], 235))
    im.alpha_composite(pixels(F, colors=6))
    return im, T


# ------------------------------------------------------------------ the roadside and the road

def roadside(tod):
    """The verge and the guard rail on the far side, smeared with speed. Row 0 is world y 160."""
    p = PAL[tod]
    T, H = 160, 24
    P = Painter(W, H)
    g0, g1 = p['grass']
    P.grad(0, 168 - T, W, ROAD_TOP - T + 2, [(0, C(g0)), (1, C(g1))])
    r = random.Random(3)
    for _ in range(90):
        x, y = r.uniform(0, W), r.uniform(167, 171) - T
        wrap(lambda dx: P.ell((dx + x - 3, y - 1.6, dx + x + 3, y + 2), C(g0)))
    for k in range(W // 16):
        P.rect(k * 16 + 6, 171 - T, k * 16 + 8, ROAD_TOP - T, C(p['post']))
    P.im = smear(P.im, 9)
    hi, midc, lo = p['rail']
    P.grad(0, 171.4 - T, W, 177 - T, [(0, C(midc)), (0.25, C(hi)), (0.5, C(midc)), (0.75, C(lo)), (1, C(midc))])
    for k in range(W // 48):
        P.rect(k * 48 + 20, 173.4 - T, k * 48 + 34, 175 - T, C('#ffb030' if k % 2 else '#fff0c0'))
    return pixels(P, colors=20, hard=False, alpha_steps=4), T


def road(tod):
    """The asphalt, with its lines stretched by speed. Row 0 is world y 180."""
    p = PAL[tod]
    T, H = ROAD_TOP, V - ROAD_TOP
    P = Painter(W, H, (0, 0, 0, 255))
    a0, a1 = p['road']
    P.grad(0, 0, W, H, [(0, C(a0)), (1, C(a1))])
    r = random.Random(21)
    lightc, darkc = p['streak']
    for _ in range(150):
        x, y, ln = r.uniform(0, W), r.uniform(4, H), r.uniform(14, 60)
        c = C(lightc, r.randint(30, 80)) if r.random() < 0.55 else C(darkc, r.randint(50, 110))
        wrap(lambda dx: P.rect(dx + x, y, dx + x + ln, y + r.choice((0.5, 0.75, 1.0)), c))
    P.rect(0, 2, W, 3.5, C(p['line']))                       # the far edge
    for k in range(W // 60):                                 # the lane line
        P.rect(k * 60 + 4, 31.5, k * 60 + 40, 33.5, C(p['line']))
    P.rect(0, H - 6, W, H - 4, C(p['yellow']))               # the near edge
    P.im = smear(P.im, 7)
    if tod == 'night':    # moonlight lying along the road
        P.grad(0, 8, W, 24, [(0, C('#9cc8ff', 0)), (0.5, C('#9cc8ff', 34)), (1, C('#9cc8ff', 0))])
    else:
        P.grad(0, 8, W, 24, [(0, C('#ffc890', 0)), (0.5, C('#ffc890', 50)), (1, C('#ffc890', 0))])
    return pixels(P, colors=40), T


def sign(tod, lines=('LITORAL', 'PRAIA 180 km')):
    """A green road sign on two legs, for the far verge."""
    p = PAL[tod]
    green, edge, white = p['sign']
    w = max(text_width(s) for s in lines) + 12
    h = 9 * len(lines) + 4
    P = Painter(w + 2, h + 22)
    for x in (4, w - 5):
        P.grad(x, h, x + 2, h + 22, [(0, C(p['pole'][0])), (1, C(p['pole'][1]))], horizontal=True)
    P.grr((0.5, 0.5, w + 1.5, h + 1.5), 1.5, [(0, C(green)), (1, C(edge))])
    im = pixels(P, colors=10)
    d = ImageDraw.Draw(im)
    d.rectangle([2, 2, w - 1, h - 1], outline=C(white))
    for i, s in enumerate(lines):
        text(im, (w + 2) / 2, 5 + i * 9, s, C(white), center=True)
    return im


LAYERS = {'sky': sky, 'hills-far': hills_far, 'hills-mid': hills_mid, 'hills-near': hills_near, 'trees': trees, 'roadside': roadside, 'road': road}
# how many pixels each layer moves for every pixel the traffic lane moves
SPEED = {'sky': 0, 'hills-far': 0.03, 'hills-mid': 0.125, 'hills-near': 0.25, 'trees': 0.5, 'roadside': 1.0, 'road': 1.0}


def backdrop(tod, scroll=0.0, cache={}):
    """The whole view behind the traffic, 240 by 240, at one moment of the scroll."""
    if tod not in cache:
        cache[tod] = {name: fn(tod) for name, fn in LAYERS.items()}
    view = Image.new('RGBA', (V, V), (0, 0, 0, 255))
    for name in LAYERS:
        im, top = cache[tod][name]
        off = int(round(scroll * SPEED[name])) % im.width
        for x in (-off, im.width - off):
            if x < V:
                view.alpha_composite(im, (x, top))
    return view


if __name__ == '__main__':
    import sys
    out = Image.new('RGBA', (V * 2 + 6, V), (20, 20, 20, 255))
    for i, tod in enumerate(('night', 'dawn')):
        out.alpha_composite(backdrop(tod, float(sys.argv[2]) if len(sys.argv) > 2 else 0), (i * (V + 6), 0))
    out.resize((out.width * 3, out.height * 3), Image.NEAREST).save(sys.argv[1])

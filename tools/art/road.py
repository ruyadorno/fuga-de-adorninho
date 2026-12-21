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

from paint import C, SS, Painter, mix, pixels, text, text_width

V = 240
W = 480
ROAD_TOP = 180   # where the asphalt starts
WHEELS = 226     # where tyres touch the road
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


def hills_near(tod):
    """Pasture hills with patches of forest, and a small town with its church. Row 0 is world y 112."""
    p = PAL[tod]
    T, H = 112, 72
    P = Painter(W, H)
    r = random.Random(12)
    light = p['light']
    domes = ((60, 170, 74, 34), (190, 172, 70, 28), (TOWN_X + 30, 170, 92, 36), (452, 172, 60, 30), (126, 176, 44, 16), (268, 178, 40, 14))
    for i, (cx, base, rx, ry) in enumerate(domes):
        cols = (p['pasture'][1], p['pasture'][0], p['near'][2]) if i in (1, 2, 5) else p['near']
        wrap(lambda dx: _dome(P, dx + cx, base - T, rx, ry, cols, light, H))
    # forest in the folds and scattered over the slopes
    for x, y, n in ((8, 160, 9), (126, 158, 8), (130, 166, 9), (250, 160, 8), (262, 168, 9), (410, 160, 8), (400, 168, 9), (170, 152, 4), (214, 158, 5),
                    (40, 148, 5), (78, 154, 6), (462, 150, 5), (436, 158, 5), (300, 158, 4), (384, 150, 3), (196, 150, 5), (222, 146, 4), (20, 154, 4), (104, 150, 4)):
        wrap(lambda dx: _clump(P, random.Random(x * 7 + y), dx + x, y - T, n, p['wood'], light))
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
    wrap(lambda dx: P.grad(dx, 40, dx + W, H, [(0, C(p['mist'][0], 0)), (1, C(p['mist'][0], p['mist'][1]))]))
    im = pixels(P, colors=40)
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
    # a relay mast with a red lamp on the next hill along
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


def _bush(P, r, x, base, wd, p, light, cols=None):
    dark, midc, lit, rim = p['tree']
    if cols:
        midc, lit, dark = cols
    for _ in range(int(wd / 2.2)):
        cx, rad = x + r.uniform(0, wd), r.uniform(3, 5.5)
        cy = base - rad * r.uniform(0.5, 1.2)
        P.ell((cx - rad, cy - rad, cx + rad, cy + rad), C(dark))
        P.ell((cx - rad * 0.72 + light, cy - rad * 0.95, cx + rad * 0.72 + light, cy + rad * 0.15), C(midc))
        P.ell((cx - rad * 0.35 + light * 1.6, cy - rad * 0.9, cx + rad * 0.35 + light * 1.6, cy - rad * 0.3), C(lit))


def trees(tod):
    """The line of trees behind the guard rail, with the poles and wires that follow the road. Row 0 is world y 84."""
    p = PAL[tod]
    T, H = 84, 96
    base = 174 - T
    P = Painter(W, H)
    light = p['light']
    plan = [('euc', 6, 70), ('euc', 17, 78), ('euc', 26, 62), ('bush', 0, 40), ('arau', 62, 64), ('ban', 84, 0), ('bush', 74, 30),
            ('ipe', 128, 0), ('bush', 112, 34), ('euc', 176, 74), ('euc', 188, 82), ('euc', 199, 66), ('euc', 209, 76), ('bush', 168, 52),
            ('ban', 244, 0), ('ban', 262, 0), ('bush', 236, 36), ('arau', 300, 72), ('arau', 322, 58), ('bush', 292, 40),
            ('euc', 386, 76), ('euc', 397, 64), ('bush', 372, 40), ('ban', 436, 0), ('ipe', 462, 0), ('bush', 424, 50)]
    for kind, x, h in plan:
        def one(dx, kind=kind, x=x, h=h):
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
            else:
                _bush(P, r, dx + x, base + 2, h, p, light)
        wrap(one)
    # concrete poles and their wires
    pole, pole_sh = p['pole']
    for x in (44, 204, 364):
        def one(dx, x=x):
            for k, sag in ((0, 9), (3, 10)):
                pts = [(dx + x + t * 160, 100 - T + k + sag * (1 - (2 * t - 1) ** 2)) for t in [i / 16 for i in range(17)]]
                P.line(pts, C(pole_sh, 200), 0.5)
            P.grad(dx + x - 1.2, 96 - T, dx + x + 1.2, base + 2, [(0, C(pole)), (1, C(pole_sh))], horizontal=light < 0)
            P.rect(dx + x - 6, 99 - T, dx + x + 6, 100.4 - T, C(pole_sh))
            P.rect(dx + x - 4, 102 - T, dx + x + 4, 103.2 - T, C(pole_sh))
        wrap(one)
    P.im = smear(P.im, 2.5)
    return pixels(P, colors=40), T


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
        P.rect(k * 60 + 4, 19.5, k * 60 + 40, 21.5, C(p['line']))
    P.rect(0, H - 6, W, H - 4, C(p['yellow']))               # the near edge
    P.im = smear(P.im, 7)
    if tod == 'night':    # moonlight lying along the road
        P.grad(0, 6, W, 16, [(0, C('#9cc8ff', 0)), (0.5, C('#9cc8ff', 34)), (1, C('#9cc8ff', 0))])
    else:
        P.grad(0, 4, W, 18, [(0, C('#ffc890', 0)), (0.5, C('#ffc890', 50)), (1, C('#ffc890', 0))])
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

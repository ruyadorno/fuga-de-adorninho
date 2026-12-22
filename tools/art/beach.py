"""Backgrounds for Scenario 4, the beach: he runs along the sand with the sea behind him.

The same beach is painted in three lights. 'noon' is Phase 1: a very blue sky, a few clouds
and a full beach. 'sunset' is Phase 2: the same place when the tide comes in and most people
have gone home. 'dusk' is the boss: the last light, the sun half under.

The sea is not a strip. It is drawn again for every moment (`Sea`): swells are born near the
horizon, grow as they come in, break in white along part of their length and run up the wet
sand. Everything that floats (`ACTORS`) rides on that. Behind the lane the beach is planted
with groups of people (`Crowd`) the way the forest of Scenario 3 is planted with trees.
"""
import math
import os
import random
import zlib

import numpy as np
from PIL import Image, ImageDraw

from paint import C, Painter, mix, outline, pixels, text, text_width

V = 240
GROUND = 204          # where feet touch
FLOOR_Y = 188         # the far edge of the lane of sand he runs on
HZ = 104              # the horizon
SHORE = {'noon': 158, 'sunset': 170, 'dusk': 170}   # where the sea ends: the tide is in by sunset
HERE = os.path.dirname(os.path.abspath(__file__))

PAL = {
    'noon': dict(
        sky=[(0, '#1258cc'), (0.3, '#1f7ae4'), (0.62, '#4aa8f4'), (0.88, '#9cdaf8'), (1, '#dcf6f8')],
        cloud=('#ffffff', '#ffffff', '#a4ccf0'),
        far=('#6fa8c8', '#8cc0d4'), hill=('#1f7a54', '#3c9c5c', '#8ad070', '#c8f08c'), rock=('#6a5c58', '#a89484', '#e0d0b8'),
        sea=[(0, '#0c50b4'), (0.16, '#1070c8'), (0.45, '#149cd4'), (0.78, '#28c4d0'), (1, '#7ce4d4')],
        glint=('#ffffff', 150), swell=('#0a5cb0', '#2cb8d8', '#b8f4f0'), foam=('#ffffff', '#b4e4f0'),
        wet=('#c8b080', '#e4d0a0'), wash=('#a8ecdc', '#ffffff'),
        back=[(0, '#f4e2b0'), (0.5, '#fff0c4'), (1, '#f8e4ac')], lane=('#fff6cc', '#fbe6a8', '#ecc884', '#d8a868'),
        shade=('#b08860', 110), tint=None,
    ),
    'sunset': dict(
        sky=[(0, '#22226a'), (0.22, '#4c3290'), (0.46, '#b0448c'), (0.66, '#f0645c'), (0.84, '#ff9a48'), (1, '#ffd880')],
        cloud=('#7a4488', '#ffc070', '#4a2f7a'),
        far=('#8a4a8c', '#a85c8c'), hill=('#2a2458', '#3c2c68', '#7a4478', '#ff9a58'), rock=('#2c2450', '#4a3468', '#ffa868'),
        sea=[(0, '#8c3c84'), (0.14, '#a8487c'), (0.4, '#c8587c'), (0.74, '#8a5ca4'), (1, '#6a68b8')],
        glint=('#ffe890', 190), swell=('#5a2c78', '#e87878', '#ffd8a0'), foam=('#fff0e0', '#f0a8b8'),
        wet=('#8a587c', '#d88c84'), wash=('#f0a0a8', '#fff0e0'),
        back=[(0, '#e8a080'), (0.5, '#f0b088'), (1, '#e09c7c')], lane=('#ffd0a0', '#f4b488', '#d88c70', '#a8607c'),
        shade=('#4a2868', 130), tint=((1.0, 0.80, 0.74), ('#5a2c78', 0.16)),
    ),
    'dusk': dict(
        sky=[(0, '#14144c'), (0.3, '#2c2470'), (0.56, '#7a3488'), (0.78, '#d84c68'), (0.92, '#ff8440'), (1, '#ffc060')],
        cloud=('#4a3078', '#ff8c60', '#2a2058'),
        far=('#5c3478', '#7a407c'), hill=('#1a1840', '#241c50', '#4a2c64', '#ff7c50'), rock=('#1c1840', '#2c2454', '#ff8c5c'),
        sea=[(0, '#6c2c78'), (0.14, '#8c3874'), (0.4, '#a04478'), (0.74, '#5c4490'), (1, '#44509c')],
        glint=('#ffc878', 190), swell=('#3c2068', '#c8607c', '#ffc890'), foam=('#ffe4dc', '#c890b8'),
        wet=('#5c3c70', '#a8687c'), wash=('#c888a8', '#ffe4dc'),
        back=[(0, '#b87880'), (0.5, '#c48484'), (1, '#b07480')], lane=('#e4a890', '#c88c84', '#a06878', '#70487c'),
        shade=('#2a1c58', 140), tint=((0.86, 0.66, 0.72), ('#3c2470', 0.24)),
    ),
}
SUN = {'sunset': (168, 84, 13), 'dusk': (168, 103, 14)}


def grade(im, mood):
    """A picture painted for noon, in the light of another hour."""
    t = PAL[mood]['tint']
    if t is None:
        return im
    mul, (haze, amount) = t
    a = np.array(im).astype(np.float32)
    rgb = a[..., :3] * np.array(mul, dtype=np.float32)
    h = np.array(C(haze)[:3], dtype=np.float32)
    lum = rgb.mean(axis=2, keepdims=True) / 255.0
    rgb = rgb * (1 - amount * (1.4 - lum)) + h * amount * (1.4 - lum)     # the shadows go violet first
    a[..., :3] = rgb
    return Image.fromarray(a.clip(0, 255).astype(np.uint8), 'RGBA')


def haze(im, col, amount, sat=0.9):
    a = np.array(im).astype(np.float32)
    rgb = a[..., :3]
    g = rgb.mean(axis=2, keepdims=True)
    rgb = g + (rgb - g) * sat
    a[..., :3] = rgb * (1 - amount) + np.array(C(col)[:3], dtype=np.float32) * amount
    return Image.fromarray(a.clip(0, 255).astype(np.uint8), 'RGBA')


def hash01(*k):
    n = 1469598103
    for v in k:
        n = ((n ^ (int(v) & 0xffffffff)) * 16777619) & 0xffffffff
    n ^= n >> 15
    n = (n * 2246822519) & 0xffffffff
    n ^= n >> 13
    return (n & 0xffff) / 65535.0


# ------------------------------------------------------------------ the sky and the coast
def sky(mood):
    p = PAL[mood]
    P = Painter(V, HZ + 2, (0, 0, 0, 255))
    P.grad(0, 0, V, HZ + 2, [(t, C(c)) for t, c in p['sky']])
    if mood == 'noon':
        P.ell((-70, -120, 150, 40), C('#ffffff', 46), blur=16)         # the glare of a sun that is overhead
    else:
        sx, sy, sr = SUN[mood]
        P.ell((sx - 80, sy - 50, sx + 80, sy + 50), C('#ffc060', 90), blur=16)
        P.ell((sx - 34, sy - 26, sx + 34, sy + 26), C('#ffe890', 150), blur=7)
        P.gell((sx - sr, sy - sr, sx + sr, sy + sr), [(0, C('#fffbe0')), (0.6, C('#ffe070')), (1, C('#ffac48'))])
    return pixels(P, colors=48)


def clouds(mood):
    """A strip that drifts, twice as wide as the view. At noon a few clean heaps; at sunset long bars lit from below."""
    p = PAL[mood]
    body, lit, shade = p['cloud']
    P = Painter(480, HZ)
    if mood == 'noon':
        for cx, cy, w in ((60, 30, 50), (196, 62, 38), (300, 20, 30), (396, 48, 56), (140, 84, 26), (452, 82, 30)):
            h = 3 + w / 20
            for dx in (-480, 0, 480):
                x = cx + dx
                P.ell((x - w / 2 + 3, cy + h * 0.1, x + w / 2 - 3, cy + h * 1.3), C(shade, 150), blur=0.8)
                P.ell((x - w / 2, cy - h, x + w / 2, cy + h), C(body, 245), blur=0.6)
                P.ell((x - w / 3, cy - h * 2.3, x + w / 6, cy + h * 0.2), C(body, 245), blur=0.6)
                P.ell((x - w / 10, cy - h * 1.6, x + w / 2.6, cy + h * 0.3), C(body, 245), blur=0.6)
    else:
        for cx, cy, w, h in ((70, 34, 120, 4), (250, 22, 90, 3), (380, 50, 140, 5), (150, 66, 100, 3.4), (330, 80, 80, 2.6), (30, 86, 70, 2.4), (440, 16, 60, 2.6)):
            for dx in (-480, 0, 480):
                x = cx + dx
                P.ell((x - w / 2, cy - h, x + w / 2, cy + h), C(body, 235), blur=0.9)
                P.ell((x - w / 3, cy - h * 1.9, x + w / 4, cy + h * 0.3), C(body, 235), blur=0.9)
                P.ell((x - w / 2 + 6, cy + h * 0.1, x + w / 2 - 6, cy + h * 1.0), C(lit, 235), blur=0.7)
                P.ell((x - w / 3, cy - h * 1.9, x + w / 6, cy - h * 1.2), C(shade, 200), blur=0.8)
    return pixels(P, colors=10, hard=False, alpha_steps=4)


def coast(mood):
    """The end of the bay: the green wall of the Serra do Mar coming down into the sea, a lighthouse on its last rock,
    two islands and a ship on the horizon. 960 wide, repeating. Its last row is the horizon."""
    p = PAL[mood]
    W, H = 960, 58
    P = Painter(W, H)
    f0, f1 = p['far']
    dark, midc, lit, rim = p['hill']
    def island(pts, stops):
        for dx in (-W, 0, W):
            P.gpoly([(x + dx, y) for x, y in pts], stops)
    # far islands, the colour of the air
    island([(300, H), (322, H - 9), (350, H - 15), (372, H - 10), (392, H - 13), (430, H - 5), (452, H)], [(0, C(f1)), (1, C(f0))])
    island([(700, H), (716, H - 6), (742, H - 9), (770, H - 4), (784, H)], [(0, C(f1)), (1, C(f0))])
    # the headland
    ridge = [(0, H), (0, H - 40), (22, H - 50), (50, H - 44), (74, H - 52), (104, H - 38), (128, H - 41), (150, H - 28), (176, H - 30), (196, H - 16), (214, H - 12), (226, H - 4), (236, H)]
    r = random.Random(12)
    for dx in (0,):
        P.gpoly([(x + dx, y) for x, y in ridge], [(0, C(midc)), (0.7, C(dark)), (1, C(dark))])
        for _ in range(120):                  # the crowns of its forest catching the light
            x = r.uniform(4, 220)
            top = np.interp(x, [q[0] for q in ridge[1:]], [q[1] for q in ridge[1:]])
            y = r.uniform(top + 1.5, H - 3)
            rad = r.uniform(1.6, 3.2)
            P.ell((x - rad, y - rad * 0.7, x + rad, y + rad * 0.5), C(lit, 200) if y < top + 12 else C(midc, 200))
            if y < top + 5:
                P.ell((x - rad * 0.7, y - rad * 0.7, x + rad * 0.3, y - rad * 0.1), C(rim, 220))
        P.gpoly([(-2, H), (-2, H - 40), (0, H - 40), (0, H)], [(0, C(midc)), (1, C(dark))])
    # its other side, for when the strip comes round
    P.gpoly([(W - 60, H), (W - 44, H - 14), (W - 20, H - 30), (W, H - 40), (W, H)], [(0, C(midc)), (0.7, C(dark)), (1, C(dark))])
    for _ in range(30):
        x = r.uniform(W - 50, W)
        top = np.interp(x, [W - 60, W - 44, W - 20, W], [H, H - 14, H - 30, H - 40])
        y = r.uniform(top + 2, H - 3)
        rad = r.uniform(1.6, 3)
        P.ell((x - rad, y - rad * 0.7, x + rad, y + rad * 0.5), C(lit, 200) if y < top + 10 else C(midc, 200))
    # the rocks at its foot and the lighthouse
    k0, k1, k2 = p['rock']
    for x, w, h in ((206, 18, 5), (232, 22, 7), (258, 12, 4), (W - 70, 16, 4)):
        P.gpoly([(x, H), (x + w * 0.2, H - h), (x + w * 0.6, H - h * 0.9), (x + w, H)], [(0, C(k2)), (0.4, C(k1)), (1, C(k0))])
    P.grad(240, H - 22, 244.4, H - 6, [(0, C('#ffffff')), (1, C('#d0d8e8'))], horizontal=True)
    P.rect(240, H - 16, 244.4, H - 13, C('#e8303c'))
    P.rect(239.2, H - 23.6, 245.2, H - 21.8, C('#3c3448'))
    P.rect(240.6, H - 26, 243.8, H - 23.6, C('#ffe890'))
    P.poly([(240, H - 26), (242.2, H - 28.6), (244.4, H - 26)], C('#e8303c'))
    # a ship far out
    sx = 560
    P.rect(sx, H - 3.4, sx + 30, H - 0.6, mix(f0, '#203050', 0.5))
    P.rect(sx + 22, H - 7, sx + 27, H - 3.4, mix(f1, '#ffffff', 0.5))
    for k in range(4):
        P.rect(sx + 2 + k * 4.6, H - 5.4, sx + 5.6 + k * 4.6, H - 3.4, C(('#c85040', '#d8a040', '#4080b0', '#c85040')[k], 200))
    P.grad(0, H - 5, W, H, [(0, C(p['sky'][-1][1], 0)), (1, C(p['sky'][-1][1], 110))])      # the haze on the water
    return pixels(P, colors=24)


# ------------------------------------------------------------------ what floats
SKINS = ('#f4c8a0', '#d89c70', '#a86c48', '#7a4830', '#e8b088', '#c08458')
SWIM = ('#e8303c', '#2c8ae8', '#ffd040', '#3cae50', '#ff7ab0', '#ff8a2c', '#ffffff', '#8a5ce0', '#18c0c0', '#20283c')
HAIRS = ('#20140c', '#3c2414', '#6a4420', '#c8a040', '#101018', '#8a2c14')


def _hull(P, x0, x1, y0, y1, stops, bow=3.0, stern=1.0):
    P.gpoly([(x0 - stern, y0), (x1 + bow, y0), (x1, y1), (x0 + 1, y1)], stops)


def sailboat(k=0):
    """Far out and in no hurry."""
    stripe = ('#e8303c', '#2c8ae8', '#ff8a2c')[k % 3]
    P = Painter(24, 28)
    P.rect(11.4, 2, 12.2, 23, C('#5a4030'))
    P.gpoly([(12.6, 3), (12.6, 21.5), (22, 21.5)], [(0, C('#ffffff')), (1, C('#d8e8f8'))])
    P.poly([(12.6, 13), (12.6, 16), (19.6, 16), (18.2, 13)], C(stripe))
    P.gpoly([(10.8, 6), (10.8, 21.5), (3, 21.5)], [(0, C('#ffffff')), (1, C('#c8d8f0'))])
    _hull(P, 3, 20, 22.6, 26.4, [(0, C('#ffffff')), (1, C('#b8c8e0'))])
    P.rect(2.4, 22.6, 22.6, 23.6, C(stripe))
    return outline(pixels(P, colors=10), 0.5)


def traineira(k=0):
    """A fishing boat of the coast: a painted hull, a small cabin, a net pole and a flag."""
    a, b, c = (('#18a890', '#ffd040', '#e8303c'), ('#2c6ae0', '#ffffff', '#ff8a2c'), ('#e8303c', '#ffffff', '#2c8ae8'))[k % 3]
    P = Painter(38, 24)
    P.rect(25.6, 2, 26.4, 13, C('#5a4030'))
    P.line([(26, 3), (36, 9)], C('#5a4030'), 0.6)
    P.poly([(26.4, 2.4), (31, 3.6), (26.4, 5)], C('#3cae50'))
    P.grr((9, 8.6, 21, 15.4), 1, [(0, C('#ffffff')), (1, C('#d0d8e4'))])
    P.rect(8, 7.6, 22, 9, C(c))
    for x in (11, 15.4):
        P.rect(x, 10.4, x + 2.8, 13, C('#2c5c8c'))
    _hull(P, 2, 32, 15, 21.6, [(0, C(a)), (1, mix(a, '#000000', 0.35))], bow=4.5)
    P.rect(1.4, 15, 36.4, 16.4, C(b))
    P.rect(2.6, 19.6, 33, 20.6, C(c))
    return outline(pixels(P, colors=12), 0.5)


def schooner():
    """An escuna taking people round the islands: two masts, an awning, heads along the rail."""
    P = Painter(52, 30)
    for x, top in ((17, 2), (34, 5)):
        P.rect(x, top, x + 1, 20, C('#6a4830'))
        P.rect(x - 6, top + 5, x + 7, top + 6.6, C('#f4ecd8'))
    P.line([(17.5, 2), (48, 19)], C('#6a4830'), 0.5)
    for k in range(7):
        P.poly([(22 + k * 3.4, 4.6 + k * 1.9), (24.6 + k * 3.4, 6 + k * 1.9), (23 + k * 3.4, 8 + k * 1.9)], C(('#e8303c', '#ffd040', '#2c8ae8', '#3cae50')[k % 4]))
    P.rect(8, 14, 40, 15.4, C('#ffffff'))
    for x in (9, 39):
        P.rect(x, 15, x + 0.8, 20, C('#d8d8d8'))
    r = random.Random(3)
    for k in range(8):
        x = 11 + k * 3.6
        P.ell((x - 1.3, 17, x + 1.3, 19.6), C(r.choice(SKINS)))
        P.rect(x - 1.5, 19.2, x + 1.5, 21, C(r.choice(SWIM)))
    _hull(P, 3, 44, 20.4, 27, [(0, C('#c8743c')), (1, C('#6a3420'))], bow=6, stern=0)
    P.rect(2.6, 20.4, 49.6, 21.6, C('#ffffff'))
    P.rect(4, 24.4, 45, 25.2, C('#1c6ac8'))
    return outline(pixels(P, colors=16), 0.5)


def jetski(k=0):
    """Fast, low and throwing water out behind."""
    P = Painter(34, 16)
    for i in range(7):                    # the rooster tail
        x = 2 + i * 1.9 + (k % 2)
        P.ell((x - 2, 5 + i * 0.9 - (k % 2), x + 2.4, 13.6), C('#ffffff', 235 - i * 14))
    P.gpoly([(13, 10), (31, 10.6), (28, 14.2), (14, 14.2)], [(0, C('#ffd040')), (1, C('#c88420'))])
    P.poly([(22, 7.4), (30, 10.6), (22, 10.6)], C('#20283c'))
    P.rect(13, 12.6, 29, 13.6, C('#20283c'))
    P.rr((17.6, 3.6, 22, 10), 1.2, C('#ff8a2c'))                     # the rider, in a vest
    P.ell((18.4, 0.4, 22.6, 4.6), C('#d89c70'))
    P.ell((18, 0.2, 22, 2.6), C('#20140c'))
    P.line([(21, 6), (25.6, 7.6)], C('#d89c70'), 1.1)
    return outline(pixels(P, colors=12), 0.5)


def banana():
    """A banana boat: five people in orange vests on a yellow tube, towed."""
    P = Painter(46, 16)
    P.grr((2, 8.6, 42, 13.6), 2.4, [(0, C('#fff07a')), (0.5, C('#ffd040')), (1, C('#d89420'))])
    P.poly([(40, 9), (45.6, 7.6), (42, 12.6)], C('#ffd040'))
    r = random.Random(8)
    for k in range(5):
        x = 6 + k * 7.2
        P.rr((x - 1.9, 4.6, x + 1.9, 9.6), 1, C('#ff7a2c'))
        P.ell((x - 1.9, 1, x + 1.9, 4.8), C(r.choice(SKINS)))
        P.ell((x - 2, 0.8, x + 1.6, 2.8), C(r.choice(HAIRS)))
        if k % 2:
            P.line([(x, 5.4), (x - 2.6, 2)], C(SKINS[k]), 0.9)      # arms in the air
    for i in range(4):
        P.ell((0 + i * 1.2, 11 + i * 0.3, 4 + i * 1.2, 14.6), C('#ffffff', 220))
    return outline(pixels(P, colors=14), 0.5)


def launch():
    """The small motor boat that tows the banana."""
    P = Painter(26, 14)
    for i in range(4):
        P.ell((0 + i * 1.4, 8 + i * 0.4, 5 + i * 1.4, 12.8), C('#ffffff', 225))
    _hull(P, 5, 20, 7.6, 12.4, [(0, C('#ffffff')), (1, C('#b8c8e0'))], bow=4.4, stern=0)
    P.rect(5, 7.6, 24, 8.6, C('#e8303c'))
    P.poly([(13, 4.4), (18, 4.4), (20, 7.6), (12, 7.6)], C('#8cd0f0', 200))
    P.rr((8.4, 3.4, 11.6, 8), 1, C('#2c8ae8'))
    P.ell((8.2, 0.6, 11.8, 4.2), C('#a86c48'))
    return outline(pixels(P, colors=10), 0.5)


def sup(k=0):
    """Standing on a board with one paddle."""
    P = Painter(22, 24)
    P.grr((1, 19.6, 21, 22.4), 1.4, [(0, C('#ffffff')), (1, C('#b8d8e8'))])
    P.rect(4, 20.4, 18, 21.2, C('#18c0c0'))
    sk = SKINS[(k * 2 + 1) % 6]
    P.line([(9.6, 19.6), (10, 14)], C(sk), 1.3)
    P.line([(12.4, 19.6), (11.6, 14)], C(sk), 1.3)
    P.rr((8.6, 12.6, 13, 15.6), 0.8, C(SWIM[(k * 3 + 1) % 10]))
    P.rr((8.8, 7.6, 12.8, 13), 1.2, C(sk))
    P.ell((8.4, 3, 13.2, 7.8), C(sk))
    P.ell((8, 2.6, 13, 5.6), C(HAIRS[k % 6]))
    px = 16.4 if k % 2 == 0 else 5.6
    P.line([(11, 9), (px, 12)], C(sk), 1.1)
    P.line([(px - 1.2, 4), (px + 1.2, 20)], C('#6a4830'), 0.7)
    P.ell((px + 0.2, 18.6, px + 2.6, 23), C('#e8303c'))
    return outline(pixels(P, colors=12), 0.5)


def surfer(pose, k=0):
    """Waiting beyond the break ('sit'), or up and riding ('ride')."""
    sk, sw, bd = SKINS[(k * 5 + 2) % 6], SWIM[(k * 3) % 10], ('#fff8e0', '#ffd040', '#ff7ab0', '#a8f0e0')[k % 4]
    if pose == 'sit':
        P = Painter(16, 12)
        P.grr((1, 8.6, 15, 10.8), 1, [(0, C(bd)), (1, mix(bd, '#000000', 0.25))])
        P.rr((6, 4.4, 9.6, 9.2), 1, C(sk))
        P.ell((5.6, 0.6, 10, 5), C(sk))
        P.ell((5.4, 0.4, 9.8, 3), C(HAIRS[(k + 2) % 6]))
        P.rect(6, 8, 9.6, 9.4, C(sw))
        return outline(pixels(P, colors=8), 0.5)
    P = Painter(20, 17)
    P.gpoly([(1, 13.6), (17, 12.4), (19.6, 13.2), (17, 15.4), (2, 15.8)], [(0, C(bd)), (1, mix(bd, '#000000', 0.3))])
    P.line([(6.6, 13.4), (8.6, 10)], C(sk), 1.3)                       # crouched, arms out for balance
    P.line([(12.6, 13), (10.6, 10)], C(sk), 1.3)
    P.rr((7.6, 8.6, 11.6, 11), 0.8, C(sw))
    P.rr((8, 5, 11.4, 9.4), 1, C(sk))
    P.line([(9, 6.4), (4, 5.4)], C(sk), 1.0)
    P.line([(10.4, 6.4), (15.6, 7.6)], C(sk), 1.0)
    P.ell((8, 1, 12.4, 5.4), C(sk))
    P.ell((7.6, 0.8, 12, 3.4), C(HAIRS[(k + 3) % 6]))
    return outline(pixels(P, colors=8), 0.5)


def swimmer(k=0, f=0):
    """A head, and an arm now and then. Some have a float round them."""
    sk = SKINS[k % 6]
    P = Painter(16, 11)
    kind = k % 4
    if kind == 0:                         # a child in a yellow ring
        P.grr((1.6, 6.4, 14.4, 10.4), 2, [(0, C('#fff07a')), (1, C('#f0a020'))])
        P.rect(4, 6.4, 5.4, 10, C('#ff7a2c'))
        P.rect(10.6, 6.4, 12, 10, C('#ff7a2c'))
    P.ell((4.6, 1.4, 11.4, 8.4), C(sk))
    P.ell((4.4, 1, 11.6, 4.6), C(HAIRS[(k * 2 + 1) % 6]))
    for ex in (6.4, 9):
        P.rect(ex, 5, ex + 0.9, 6.3, C('#20141c'))
    if kind == 1 and f:                   # waving
        P.line([(11, 7), (13.6, 1.6)], C(sk), 1.2)
    elif kind == 2:                       # swimming along
        P.line([(10.6, 7.4), (14.6, 4 if f else 8)], C(sk), 1.2)
    elif kind == 3:                       # a snorkel
        P.rect(11.6, 0.4, 12.5, 6, C('#ff7a2c'))
    if kind:
        P.rect(1, 8.6 + (f % 2) * 0.6, 4.4, 9.4 + (f % 2) * 0.6, C('#ffffff', 220))
        P.rect(11.6, 8.8, 15, 9.6, C('#ffffff', 220))
    return outline(pixels(P, colors=8), 0.5)


def buoy():
    P = Painter(6, 8)
    P.gell((0.6, 1.6, 5.4, 6.8), [(0, C('#ff7a5c')), (1, C('#b82430'))])
    P.rect(2.6, 0, 3.4, 2, C('#20283c'))
    return outline(pixels(P, colors=6), 0.5)


def kite(k=0):
    """A kitesurfer's kite: an arc of cloth with a fat leading edge, seen from the side."""
    a, b = (('#ff5a8c', '#ffd040'), ('#18c0c0', '#ffffff'), ('#ff8a2c', '#8a5ce0'))[k % 3]
    P = Painter(30, 18)
    n = 9
    outer = [(15 + 13.4 * math.cos(math.radians(200 + 140 * i / n)), 16 + 14.6 * math.sin(math.radians(200 + 140 * i / n))) for i in range(n + 1)]
    inner = [(15 + 12.4 * math.cos(math.radians(200 + 140 * i / n)), 17.6 + 9.4 * math.sin(math.radians(200 + 140 * i / n))) for i in range(n + 1)]
    for i in range(n):
        P.poly([outer[i], outer[i + 1], inner[i + 1], inner[i]], C(a if i % 3 else b))
    P.line(outer, mix(a, '#000000', 0.25), 1.2)
    P.line([(x, y + 0.9) for x, y in outer], mix(a, '#ffffff', 0.5), 0.6)
    return outline(pixels(P, colors=8), 0.5)


def kiter(k=0):
    """The rider under it: leaning back against the pull, a fan of water off the board."""
    sk = SKINS[(k + 3) % 6]
    P = Painter(22, 18)
    for i in range(4):
        P.ell((0 + i * 1.6, 11.6 + i * 0.6, 5.6 + i * 1.6, 16.6), C('#ffffff', 230))
    P.gpoly([(6, 14.6), (19, 13.4), (21, 14.4), (19, 16), (7, 16.6)], [(0, C('#ffffff')), (1, C('#b8c8e0'))])
    P.line([(11, 14), (11.6, 10)], C(sk), 1.4)
    P.line([(14.6, 13.6), (13, 10)], C(sk), 1.4)
    P.rr((9.6, 5.6, 13.6, 11), 1, C(SWIM[(k * 3 + 4) % 10]))
    P.ell((8.6, 1.4, 13.2, 6), C(sk))
    P.ell((8.2, 1, 12.8, 3.6), C(HAIRS[(k + 1) % 6]))
    P.line([(12.6, 7), (17, 5)], C(sk), 1.1)
    P.rect(16.4, 3.6, 17.4, 6.6, C('#20283c'))
    return outline(pixels(P, colors=10), 0.5), (17, 5)


def plane():
    """The little aeroplane that tows advertisements along every Brazilian beach in summer."""
    P = Painter(28, 14)
    P.grr((4, 5, 24, 10), 2.4, [(0, C('#fff07a')), (0.5, C('#ffd040')), (1, C('#c88420'))])
    P.poly([(4, 5.6), (0.6, 2), (3, 2), (8, 6)], C('#e8303c'))
    P.poly([(11, 6), (19, 6), (17, 3.4), (12.6, 3.4)], C('#e8303c'))
    P.rect(9, 3, 21.6, 4.2, C('#ffffff'))
    P.poly([(17, 5.6), (21.6, 5.6), (22.6, 7.6), (17, 7.6)], C('#8cd0f0'))
    P.rect(24.2, 2.6, 25, 12.6, C('#20283c', 170))
    P.ell((12.6, 9.6, 15.4, 12.4), C('#20283c'))
    return outline(pixels(P, colors=10), 0.5)


def banner(msg):
    w = text_width(msg) + 14
    P = Painter(w + 16, 13)
    P.grad(14, 1, w + 14, 12, [(0, C('#ffffff')), (1, C('#e0e4f0'))])
    P.rect(14, 1, w + 14, 2, C('#e8303c'))
    P.rect(14, 11, w + 14, 12, C('#e8303c'))
    P.line([(0, 6.5), (14, 1.6)], C('#3c3448'), 0.4)
    P.line([(0, 6.5), (14, 11.4)], C('#3c3448'), 0.4)
    im = pixels(P, colors=8)
    text(im, 21, 3, msg, (200, 40, 50, 255))
    return im


def gull(f=0):
    P = Painter(9, 6)
    if f == 0:
        P.line([(0.6, 1), (3, 2.6), (4.5, 3.6), (6, 2.6), (8.4, 1)], C('#ffffff'), 1.0)
    else:
        P.line([(0.6, 4), (3, 3), (4.5, 3.6), (6, 3), (8.4, 4)], C('#ffffff'), 1.0)
    P.rect(4, 3.2, 5.2, 4.2, C('#c8d0e0'))
    return pixels(P, colors=4)


def pipa(k=0):
    """A paper kite on its line, with a tail of ribbons."""
    a, b = (('#e8303c', '#ffd040'), ('#3cae50', '#ffd040'), ('#2c8ae8', '#ffffff'), ('#ff7ab0', '#18c0c0'))[k % 4]
    P = Painter(14, 22)
    P.poly([(6, 0.6), (11, 6), (6, 12), (1, 6)], C(a))
    P.poly([(6, 0.6), (11, 6), (6, 6)], C(b))
    P.poly([(6, 6), (6, 12), (1, 6)], C(b))
    P.line([(6, 12), (7.6, 15), (5.4, 18), (7, 21)], C('#ffffff', 230), 0.6)
    return outline(pixels(P, colors=6), 0.5)


# Who is on the water: kind, depth (0 at the horizon, 1 at the shore), where it starts, how fast it goes (to the right),
# and after how many pixels it comes round again. A noon sea is busy; at sunset there are a boat and a swimmer or two.
ACTORS = {
    'noon': [
        ('sail-0', 0.02, 40, 2, 620), ('sail-1', 0.09, 420, -3, 760), ('traineira-0', 0.16, 250, 4, 700),
        ('jetski', 0.26, 300, -20, 760), ('sup-0', 0.44, 470, 3, 640),
        ('sit-0', 0.50, 96, 0, 520), ('sit-1', 0.52, 118, 0, 520), ('buoy', 0.56, 40, 0, 360),
        ('swim-1', 0.72, 30, 0, 420), ('swim-0', 0.78, 190, 0, 380), ('swim-3', 0.84, 300, 0, 460), ('swim-5', 0.88, 110, 0, 520),
    ],
    'sunset': [],      # an empty sea: the tide in his lane has to read as part of it
    'dusk': [('traineira-2', 0.16, 300, -4, 900), ('sail-0', 0.04, 120, 2, 800)],
}


def actor_sprite(name, f=0, cache={}):
    key = (name, f)
    if key not in cache:
        kind, _, k = name.partition('-')
        k = int(k or 0)
        cache[key] = {'sail': lambda: sailboat(k), 'traineira': lambda: traineira(k), 'schooner': schooner, 'jetski': lambda: jetski(f),
                      'banana': banana, 'launch': launch, 'sup': lambda: sup(k), 'sit': lambda: surfer('sit', k), 'ride': lambda: surfer('ride', k),
                      'swim': lambda: swimmer(k, f), 'buoy': buoy, 'kite': lambda: kiter(k)[0], 'wing': lambda: kite(k)}[kind]()
    return cache[key]


# ------------------------------------------------------------------ the sea
class Sea:
    """The water between the horizon and the wet sand, at a moment. Everything is in view pixels."""
    PERIOD, LIFE = 2.7, 10.8
    def __init__(self, mood):
        self.mood = mood
        self.p = p = PAL[mood]
        self.shore = SHORE[mood]
        P = Painter(V, self.shore - HZ + 12, (0, 0, 0, 255))
        P.grad(0, 0, V, self.shore - HZ, [(t, C(c)) for t, c in p['sea']])
        P.grad(0, self.shore - HZ, V, self.shore - HZ + 12, [(0, C(p['wet'][0])), (1, C(p['wet'][1]))])
        if mood != 'noon':                # the road of light under the sun
            sx = SUN[mood][0]
            r = random.Random(2)
            for k in range(90):
                d = r.random()
                y = 1 + d * (self.shore - HZ - 5)
                w = r.uniform(2, 5 + d * 14)
                x = sx + r.uniform(-1, 1) * (3 + d * 26)
                P.rect(x - w, y, x + w, y + 0.9, C('#fff0a0' if r.random() < 0.5 else '#ffb860', r.randint(150, 240)))
        self.base = pixels(P, colors=40)
        self.col = {k: np.array(C(v)[:3], dtype=np.float32) for k, v in
                    dict(dark=p['swell'][0], face=p['swell'][1], lip=p['swell'][2], foam=p['foam'][0], fshade=p['foam'][1], wash=p['wash'][0], glint=p['glint'][0]).items()}
    def wave_y(self, f):
        return HZ + 7 + (self.shore - HZ - 7) * f ** 1.35
    def crest(self, i, f, xw):
        """Row of a wave's crest at a world column, how tall it stands, and how far gone it is in breaking (0: not yet)."""
        y = self.wave_y(f) + 1.4 * math.sin(xw / 43.0 + i * 2.1) * (0.4 + f) + 0.8 * math.sin(xw / 17.0 + i)
        fb = 0.52 + 0.15 * math.sin(xw / 101.0 + i * 1.3) + 0.05 * math.sin(xw / 29.0 + i * 5.0)
        h = 1.0 + 6.0 * min(f, fb + 0.06)
        b = (f - fb) / max(0.05, 1 - fb)
        return y, h, b
    def run_up(self, t):
        """How far up the wet sand the last wave has run, in pixels past the shore line."""
        ph = (t % self.PERIOD) / self.PERIOD
        return 7.5 * (math.sin(min(ph / 0.3, 1) * math.pi / 2) if ph < 0.3 else (1 - (ph - 0.3) / 0.7) ** 1.4)
    def draw(self, out, cam, t):
        out.paste(self.base, (0, HZ))
        a = np.array(out)
        c = self.col
        glint_a = self.p['glint'][1] / 255.0
        # the light on the water
        tick = int(t * 3)
        rows = self.shore - HZ
        for n in range(150 if self.mood != 'noon' else 70):
            d = hash01(n, 7) ** 1.6
            y = HZ + 1 + int(d * (rows - 6))
            par = 0.04 + 0.3 * d
            x = int((hash01(n, 3) * 520 - cam * par) % 520) - 140
            ln = 2 + int(hash01(n, 5) * (3 + 9 * d))
            if hash01(n, tick) < 0.3 or x + ln < 0 or x >= V:
                continue
            if self.mood != 'noon':
                sx = SUN[self.mood][0]
                if abs(x - sx) > 14 + d * 70 and hash01(n, 11) < 0.7:
                    continue
            x0, x1 = max(0, x), min(V, x + ln)
            a[y, x0:x1, :3] = a[y, x0:x1, :3] * (1 - glint_a) + c['glint'] * glint_a
        # the waves, the oldest (nearest) last
        i0 = int(math.floor(t / self.PERIOD))
        self.waves = []
        for i in range(i0 - 4, i0 + 1):
            f = (t - i * self.PERIOD) / self.LIFE
            if not 0.02 < f < 1.0:
                continue
            par = 0.06 + 0.32 * f
            self.waves.append((i, f, par))
            for x in range(V):
                xw = x + cam * par
                y, h, b = self.crest(i, f, xw)
                yc = int(round(y))
                top = int(round(y - h))
                if yc >= self.shore + 2:
                    continue
                if b <= 0:
                    k = 0.25 + 0.6 * min(1.0, f / 0.5)
                    for yy in range(max(HZ + 1, top), min(self.shore, yc)):
                        e = (yy - top) / max(1.0, h)
                        col = c['lip'] if (yy == top and f > 0.2) else c['face'] * (1 - e * 0.5) + c['dark'] * (e * 0.5)
                        a[yy, x, :3] = a[yy, x, :3] * (1 - k) + col * k
                    if yc < self.shore:
                        a[yc, x, :3] = a[yc, x, :3] * 0.55 + c['dark'] * 0.45
                else:
                    thick = (2.2 + 4.2 * f) * (1 - 0.55 * b) + 1.6 * hash01(int(xw) // 3, i)
                    t0 = int(round(y - thick))
                    for yy in range(max(HZ + 1, t0), min(self.shore + 1, yc + 1)):
                        lace = b > 0.45 and hash01(int(xw) // 2, yy, i) < (b - 0.45) * 1.5
                        if lace:
                            continue
                        a[yy, x, :3] = c['foam'] if yy < yc - 1 or thick < 2.5 else c['fshade']
                    for yy in range(max(HZ + 1, t0 - int(7 * b) - 1), t0):      # what it leaves behind on the water
                        if hash01(int(xw) // 2, yy, i, 9) < 0.34 * (1 - b * 0.6):
                            a[yy, x, :3] = a[yy, x, :3] * 0.4 + c['foam'] * 0.6
                    if b < 0.25 and t0 - 1 > HZ and hash01(int(xw) // 2, i, tick) < 0.3:   # spray off the top as it goes over
                        a[t0 - 1 - int(hash01(int(xw), tick) * 2), x, :3] = c['foam']
        # the wash on the wet sand
        run = self.run_up(t)
        for x in range(V):
            xw = x + cam * 0.4
            edge = self.shore + run + 1.6 * math.sin(xw / 23.0 + t * 0.7) + 1.0 * math.sin(xw / 9.0)
            e = int(round(edge))
            for yy in range(self.shore - 1, min(V, e)):
                a[yy, x, :3] = a[yy, x, :3] * 0.35 + c['wash'] * 0.65
            if e < V:
                a[e, x, :3] = c['foam']
                if hash01(int(xw) // 2, 4) < 0.6 and e - 1 >= self.shore:
                    a[e - 1, x, :3] = c['foam']
            for yy in range(e + 1, min(V, self.shore + 9)):                       # foam left on the sand
                if hash01(int(xw) // 2, yy, 2) < 0.1:
                    a[yy, x, :3] = a[yy, x, :3] * 0.5 + c['foam'] * 0.5
        out.paste(Image.fromarray(a, 'RGBA'))
    def float_y(self, d, t, x):
        """Where something at depth d sits, with the swell lifting it as it passes."""
        y = HZ + 3 + d * (self.shore - HZ - 10)
        lift = 0.0
        for i, f, par in self.waves:
            dy = self.wave_y(f) - y
            if -3 < dy < 5:
                lift = max(lift, (1 + 5 * f) * (1 - abs(dy - 1) / 4))
        return y - lift + 0.8 * math.sin(t * 2.2 + x * 0.05)
    def actors(self, out, cam, t):
        mood = self.mood
        for name, d, x0, vx, span in sorted(ACTORS[mood], key=lambda q: q[1]):
            par = 0.05 + 0.32 * d
            x = (x0 + vx * t - cam * par) % span - 80
            if x > V + 10:
                continue
            kind = name.split('-')[0]
            im = actor_sprite(name, int(t * (8 if kind == 'jetski' else 2.2) + x0) % 2)
            scale_h = im.height
            if x + im.width < 0:
                continue
            if vx < 0 and kind not in ('swim', 'sit', 'buoy'):
                im = im.transpose(Image.FLIP_LEFT_RIGHT)
            if d < 0.12:
                im = haze(im, self.p['far'][1], 0.3)
            im = grade(im, mood)
            y = self.float_y(d, t, x)
            sink = 1 if kind in ('swim',) else 0
            out.alpha_composite(im, (int(round(x)), int(round(y)) - scale_h + 2 + sink))
            if kind == 'kite':            # its kite, up in the sky, and the two lines down to the bar
                k = int(name.split('-')[1])
                w = grade(actor_sprite('wing-%d' % k), mood)
                if vx < 0:
                    w = w.transpose(Image.FLIP_LEFT_RIGHT)
                sg = 1 if vx >= 0 else -1
                bx, by = int(round(x)) + (17 if sg > 0 else 5), int(round(y)) - scale_h + 7
                wx, wy = bx + sg * 26 - 15 + int(3 * math.sin(t * 0.9 + k)), HZ - 30 - 8 * k + int(3 * math.sin(t * 1.3 + k))
                d_ = ImageDraw.Draw(out, 'RGBA')
                for ex in (4, 26):
                    d_.line([(bx, by), (wx + ex, wy + 13)], fill=(255, 255, 255, 170))
                out.alpha_composite(w, (wx, wy))
            if kind == 'banana':          # and what pulls it
                L = grade(actor_sprite('launch'), mood)
                out.alpha_composite(L, (int(round(x)) + 62, int(round(self.float_y(d, t, x + 62))) - L.height + 2))
                ImageDraw.Draw(out).line([(int(x) + 45, int(y) - 4), (int(x) + 66, int(self.float_y(d, t, x + 62)) - 4)], fill=(255, 255, 255, 200))
        # and whoever is up and riding
        for i, f, par in self.waves:
            if i % 2 or not 0.4 < f < 0.9 or mood != 'noon':          # nobody rides at sunset: the sea is empty then
                continue
            x = (hash01(i, 21) * 300 + 34 * (t - i * self.PERIOD) - cam * par) % 340 - 50
            if -20 < x < V:
                y, h, b = self.crest(i, f, x + cam * par)
                im = grade(actor_sprite('ride-%d' % (i % 4)), mood)
                out.alpha_composite(im, (int(x) - 10, int(y - h * 0.5) - 14))


# ------------------------------------------------------------------ the beach behind the lane
def person(P, x, base, h=20.0, skin=0, wear='#e8303c', hair=0, pose='stand', top=None, face=1, hat=None):
    """A bather, small: a big head, as everybody has in this game. x is the middle, base where the feet are."""
    sk = C(SKINS[skin % 6])
    sk2 = mix(SKINS[skin % 6], '#5a2c2c', 0.3)
    s = h / 20.0
    hr = 3.7 * s
    if pose == 'lie':                     # on a towel, head to the left
        P.rr((x - 4 * s, base - 4.4 * s, x + 9 * s, base - 1 * s), 1.4 * s, sk)
        P.rr((x + 1 * s, base - 4.6 * s, x + 5 * s, base - 1 * s), 1 * s, C(wear))
        P.ell((x - 9 * s, base - 6.6 * s, x - 2.4 * s, base - 0.4 * s), sk)
        P.ell((x - 9.4 * s, base - 7 * s, x - 4 * s, base - 2.6 * s), C(HAIRS[hair % 6]))
        return
    sit = pose == 'sit'
    hip = base - (5.4 if sit else 7.4) * s
    if sit:                               # knees forward
        P.line([(x, hip), (x + face * 4.4 * s, hip + 0.4 * s), (x + face * 4.8 * s, base)], sk2, 1.9 * s)
    elif pose == 'walk':
        P.line([(x - 0.6 * s, hip), (x - 2.6 * s, base)], sk2, 1.9 * s)
        P.line([(x + 0.6 * s, hip), (x + 2.8 * s, base)], sk, 1.9 * s)
    else:
        P.line([(x - 1.3 * s, hip), (x - 1.5 * s, base)], sk2, 1.9 * s)
        P.line([(x + 1.3 * s, hip), (x + 1.5 * s, base)], sk, 1.9 * s)
    P.rr((x - 2.7 * s, hip - 6 * s, x + 2.7 * s, hip + 0.6 * s), 1.5 * s, sk if top is None else C(top))
    P.rr((x - 2.8 * s, hip - 1.8 * s, x + 2.8 * s, hip + 1.2 * s), 1.0 * s, C(wear))
    sh = hip - 5 * s
    if pose == 'up':
        P.line([(x - 2.4 * s, sh), (x - 4.6 * s, sh - 6 * s)], sk, 1.5 * s)
        P.line([(x + 2.4 * s, sh), (x + 4.6 * s, sh - 6 * s)], sk, 1.5 * s)
    elif pose == 'reach':
        P.line([(x + face * 2.4 * s, sh), (x + face * 7 * s, sh - 1 * s)], sk, 1.5 * s)
        P.line([(x - face * 2.4 * s, sh), (x - face * 3.4 * s, sh + 4.6 * s)], sk2, 1.5 * s)
    else:
        P.line([(x - 2.6 * s, sh), (x - 3.5 * s, sh + 4.8 * s)], sk2, 1.5 * s)
        P.line([(x + 2.6 * s, sh), (x + 3.5 * s, sh + 4.8 * s)], sk, 1.5 * s)
    cy = hip - 6 * s - hr * 0.8
    P.ell((x - hr, cy - hr, x + hr, cy + hr), sk)
    P.ell((x - hr - 0.2 * s, cy - hr - 0.4 * s, x + hr + 0.2 * s, cy - 0.1 * s), C(HAIRS[hair % 6]))
    P.ell((x - hr + (1.2 if face > 0 else -0.2) * s, cy - hr * 0.5, x + hr - (0.2 if face > 0 else -1.2) * s + (0 if face > 0 else -1.4 * s) + (1.4 * s if face < 0 else 0), cy + hr * 0.2), sk)
    P.ell((x + face * 1.5 * s - 0.5 * s, cy - 0.2 * s, x + face * 1.5 * s + 0.5 * s, cy + 1.2 * s), C('#20141c'))
    if hat:
        P.ell((x - hr - 1.6 * s, cy - hr * 0.7, x + hr + 1.6 * s, cy - hr * 0.1), C(hat))
        P.ell((x - hr * 0.8, cy - hr - 1 * s, x + hr * 0.8, cy - hr * 0.3), C(hat))


def small_parasol(P, x, base, a, b, tilt=0.0, w=15.0, pole=24.0):
    """A guarda-sol as the crowd has them: panels of two colours and a pale valance. x is the pole."""
    P.line([(x, base), (x + tilt, base - pole)], C('#e8e0d0'), 0.9)
    cx, top = x + tilt, base - pole - 2
    for k in range(6):
        x0, x1 = cx - w + k * w / 3, cx - w + (k + 1) * w / 3
        col = a if k % 2 == 0 else b
        P.gpoly([(cx, top), (x0, top + 7), (x1, top + 7)], [(0, mix(col, '#ffffff', 0.25)), (1, C(col))])
        P.ell((x0, top + 5.8, x1, top + 9), mix(col, '#000000', 0.16))
    P.rect(cx - 0.6, top - 1.4, cx + 0.6, top + 0.4, C('#e8e0d0'))


def beach_chair(P, x, base, col, face=1, s=1.0):
    """The low aluminium chair with a striped canvas that every Brazilian family owns."""
    P.line([(x - face * 3 * s, base - 9 * s), (x + face * 1 * s, base)], C('#d8dce8'), 0.8 * s)
    P.line([(x - face * 4 * s, base), (x + face * 4 * s, base - 4 * s)], C('#d8dce8'), 0.8 * s)
    P.line([(x - face * 3.4 * s, base - 9.6 * s), (x - face * 1.6 * s, base - 3.6 * s), (x + face * 4 * s, base - 4.2 * s)], C(col), 1.7 * s)
    P.line([(x - face * 3.0 * s, base - 8 * s), (x - face * 2.2 * s, base - 5.4 * s)], C('#ffffff'), 1.7 * s)


def group(kind, seed):
    """One knot of the crowd. Anchor: bottom centre."""
    r = random.Random(seed * 131 + zlib.crc32(kind.encode()) % 977)
    pick = lambda seq: seq[r.randrange(len(seq))]   # noqa: E731
    two = lambda: pick((('#e8303c', '#ffffff'), ('#ffd040', '#ffffff'), ('#2c8ae8', '#ffffff'), ('#3cae50', '#ffd040'), ('#ff8a2c', '#ffffff'), ('#18c0c0', '#fff07a'), ('#ff7ab0', '#ffffff')))   # noqa: E731
    if kind == 'parasol':                 # a family under one
        P = Painter(44, 36)
        a, b = two()
        P.ell((6, 31.6, 40, 35.6), C(PAL['noon']['shade'][0], 90), blur=0.8)
        beach_chair(P, 14, 34, pick(SWIM[:6]), 1)
        person(P, 14.6, 33, 15, r.randrange(6), pick(SWIM), r.randrange(6), 'sit', face=1, hat=pick((None, '#f4e0a0')))
        small_parasol(P, 22, 34, a, b, r.uniform(-2, 2))
        if r.random() < 0.7:
            beach_chair(P, 31, 34, pick(SWIM[:6]), -1)
            person(P, 30.4, 33, 15, r.randrange(6), pick(SWIM), r.randrange(6), 'sit', face=-1, top=pick((None, pick(SWIM))))
        P.grr((35, 29.4, 41, 34), 0.8, [(0, C('#ffffff')), (1, C('#c8d8e8'))])       # the cooler
        P.rect(35, 30.6, 41, 31.4, C('#2c8ae8'))
    elif kind == 'towel':                 # somebody frying
        P = Painter(30, 14)
        col = pick(SWIM[:6])
        P.poly([(1, 11), (27, 11), (29, 13.4), (3, 13.4)], C(col))
        P.poly([(5, 11), (9, 11), (11, 13.4), (7, 13.4)], C('#ffffff'))
        P.poly([(17, 11), (21, 11), (23, 13.4), (19, 13.4)], C('#ffffff'))
        person(P, 13, 12, 15, r.randrange(6), pick(SWIM), r.randrange(6), 'lie')
    elif kind == 'walkers':               # two going along the water's edge
        P = Painter(26, 26)
        person(P, 8, 25, 18, r.randrange(6), pick(SWIM), r.randrange(6), 'walk', top=pick((None, pick(SWIM))), hat=pick((None, None, '#f4e0a0')))
        person(P, 18, 25, 17, r.randrange(6), pick(SWIM), r.randrange(6), 'walk', top=pick((None, pick(SWIM))))
    elif kind == 'kids':                  # a castle going up
        P = Painter(34, 20)
        P.gpoly([(11, 19), (13, 11), (15, 11), (15, 13), (19, 13), (19, 11), (21, 11), (23, 19)], [(0, C('#ffe8a8')), (1, C('#d8a868'))])
        P.poly([(16.4, 11), (16.4, 6.6), (20, 8)], C('#e8303c'))
        person(P, 6, 19, 12, r.randrange(6), pick(SWIM), r.randrange(6), 'reach', face=1)
        person(P, 28.6, 19, 11, r.randrange(6), pick(SWIM), r.randrange(6), 'up')
        P.grr((23.6, 15.6, 26.6, 19), 0.6, [(0, C('#3cc0f0')), (1, C('#1c78c0'))])
    elif kind == 'volei':                 # futevôlei: the net edge on, two a side, the ball up
        P = Painter(72, 40)
        P.ell((8, 35, 64, 39.6), C(PAL['noon']['shade'][0], 70), blur=0.8)
        P.rect(35.4, 10, 36.6, 39, C('#e8e0d0'))
        P.rect(34.6, 10, 37.4, 20, C('#ffffff', 200))
        P.rect(34.6, 10, 37.4, 11.4, C('#ffd040'))
        person(P, 10, 38, 17, r.randrange(6), pick(SWIM), r.randrange(6), 'stand', face=1)
        person(P, 24, 39, 17, r.randrange(6), pick(SWIM), r.randrange(6), 'up', face=1, top=pick((None, pick(SWIM))))
        person(P, 49, 38, 17, r.randrange(6), pick(SWIM), r.randrange(6), 'reach', face=-1)
        person(P, 63, 39, 17, r.randrange(6), pick(SWIM), r.randrange(6), 'stand', face=-1, top=pick((None, pick(SWIM))))
        P.gell((27, 2, 32.6, 7.6), [(0, C('#ffffff')), (1, C('#c8d0e0'))])
        P.ell((29, 3.6, 30.8, 5.4), C('#20283c'))
    elif kind == 'vendor':                # a cart of picolés under its own little umbrella
        P = Painter(34, 36)
        small_parasol(P, 14, 26, '#ffd040', '#e8303c', 0, 11, 20)
        P.grr((5, 22, 23, 32), 1.2, [(0, C('#ffffff')), (1, C('#c8d8e8'))])
        P.rect(5, 25, 23, 28, C('#2c8ae8'))
        for x in (8, 19):
            P.ell((x - 2.2, 30.6, x + 2.2, 35), C('#3c3448'))
            P.ell((x - 0.9, 31.9, x + 0.9, 33.7), C('#c8d0e0'))
        person(P, 28, 35, 18, r.randrange(6), '#ffffff', r.randrange(6), 'reach', face=-1, top='#ffffff', hat='#ffffff')
    elif kind == 'floats':                # the man who is a walking shop of beach toys
        P = Painter(30, 36)
        person(P, 15, 35, 18, r.randrange(6), pick(SWIM), r.randrange(6), 'walk', top='#ffffff', hat='#f4e0a0')
        for k in range(9):
            a = k / 9 * math.tau
            x, y = 15 + math.cos(a) * r.uniform(5, 9), 10 + math.sin(a) * r.uniform(4, 7)
            col = pick(SWIM[:6])
            P.gell((x - 3.4, y - 3.4, x + 3.4, y + 3.4), [(0, mix(col, '#ffffff', 0.5)), (1, C(col))])
            if k % 3 == 0:
                P.ell((x - 1.3, y - 1.3, x + 1.3, y + 1.3), C('#ffffff', 200))
        P.rect(14.6, 12, 15.4, 22, C('#6a4830'))
    elif kind == 'surfer':                # on his way in, board under his arm
        P = Painter(24, 28)
        person(P, 12, 27, 19, r.randrange(6), pick(SWIM), r.randrange(6), 'walk')
        col = pick(('#fff8e0', '#ffd040', '#a8f0e0', '#ff7ab0'))
        P.gpoly([(2, 16), (10, 13.4), (21, 14), (23, 15.6), (20, 17.6), (9, 18)], [(0, C(col)), (1, mix(col, '#000000', 0.25))])
        P.rect(8, 15.4, 18, 16, C('#e8303c'))
    elif kind == 'frescobol':             # two bats and a ball, at the water's edge
        P = Painter(62, 24)
        person(P, 8, 23, 16, r.randrange(6), pick(SWIM), r.randrange(6), 'reach', face=1)
        person(P, 54, 23, 16, r.randrange(6), pick(SWIM), r.randrange(6), 'reach', face=-1, top=pick(SWIM))
        for x, sg in ((16.4, 1), (45.6, -1)):
            P.ell((x - 2, 8.4, x + 2, 13), C('#c8743c'))
        P.ell((29, 6, 32, 9), C('#ffd040'))
    elif kind == 'posto':                 # the lifeguards' high chair, and its flag
        P = Painter(26, 46)
        for x in (5, 19):
            P.line([(x, 45), (x + (2 if x < 12 else -2), 18)], C('#e8303c'), 1.2)
        for y in (38, 31, 24):
            P.rect(6, y, 20, y + 0.8, C('#ffd040'))
        P.grr((4, 14, 22, 19), 1, [(0, C('#ffffff')), (1, C('#d8d8e0'))])
        P.rect(4, 14, 22, 15.4, C('#e8303c'))
        small_parasol(P, 13, 14, '#e8303c', '#ffd040', 0, 10, 8)
        person(P, 12, 14, 12, r.randrange(6), '#e8303c', r.randrange(6), 'sit', top='#ffd040')
        P.rect(22.6, 2, 23.4, 16, C('#e8e0d0'))
        P.poly([(23.4, 2.4), (23.4, 8), (17, 5.2)], C('#3cae50'))
    elif kind == 'boards':                # boards for hire, stuck in the sand
        P = Painter(30, 30)
        for k, col in enumerate(('#ffd040', '#18c0c0', '#ff7ab0', '#fff8e0')):
            x = 5 + k * 6.6
            P.gell((x - 2.6, 3 + k % 2 * 2, x + 2.6, 32), [(0, mix(col, '#ffffff', 0.3)), (1, mix(col, '#000000', 0.2))], horizontal=True)
            P.rect(x - 0.4, 6, x + 0.4, 29, C('#ffffff', 170))
    elif kind == 'closed':                # sunset: the parasol shut and tied, a chair folded against it
        P = Painter(24, 38)
        a, b = two()
        P.rect(11.4, 3, 12.6, 37, C('#e8e0d0'))
        P.gpoly([(12, 5), (8.2, 21), (9.6, 24), (14.4, 24), (15.8, 21)], [(0, mix(a, '#ffffff', 0.2)), (1, mix(a, '#000000', 0.2))], horizontal=True)
        P.poly([(12, 5), (10.8, 24), (13.2, 24)], C(b))
        P.rect(9, 17.4, 15, 18.6, C('#ffffff'))
        col = pick(SWIM[:6])
        P.line([(15.6, 37), (19.6, 25)], C('#d8dce8'), 0.9)
        P.line([(17.4, 37), (21, 26)], C(col), 1.9)
        P.line([(18, 35), (20.4, 28)], C('#ffffff'), 1.9)
    elif kind == 'couple':                # sunset: two people sitting close, looking at it
        P = Painter(24, 18)
        P.poly([(1, 16), (22, 16), (23.6, 17.6), (2.6, 17.6)], C(pick(SWIM[:6])))
        person(P, 8.6, 17, 14, r.randrange(6), pick(SWIM), r.randrange(6), 'sit', face=1, top=pick(SWIM))
        person(P, 14.6, 17, 14.6, r.randrange(6), pick(SWIM), r.randrange(6), 'sit', face=1)
    elif kind == 'violao':                # sunset: a guitar and a small fire
        P = Painter(40, 22)
        person(P, 9, 21, 15, r.randrange(6), pick(SWIM), r.randrange(6), 'sit', face=1, top='#ffffff', hat='#f4e0a0')
        P.ell((10.6, 12.6, 16.6, 18), C('#c8743c'))
        P.line([(14, 14.6), (21, 10.6)], C('#6a4830'), 1.0)
        person(P, 32, 21, 15, r.randrange(6), pick(SWIM), r.randrange(6), 'sit', face=-1, top=pick(SWIM))
        P.gpoly([(20, 21), (22.6, 12), (24, 16), (25.6, 13.4), (27, 21)], [(0, C('#fff07a')), (0.5, C('#ff9a2c')), (1, C('#e8303c'))])
        P.ell((16, 8, 31, 24), C('#ffb040', 60), blur=2)
    else:
        raise KeyError(kind)
    return outline(pixels(P, colors=20), 0.5)


CROWD = {
    'noon': ('parasol', 'parasol', 'parasol', 'towel', 'walkers', 'kids', 'volei', 'vendor', 'floats', 'surfer', 'parasol', 'towel', 'posto', 'boards', 'walkers', 'kids'),
    'sunset': ('closed', 'couple', 'walkers', 'closed', 'violao', 'surfer', 'couple', 'posto'),
    'dusk': ('closed', 'couple', 'violao', 'closed'),
}
DENSITY = {'noon': 0.55, 'sunset': 0.0, 'dusk': 0.34}     # nobody behind the high tide: the water comes through there


def lane(mood):
    """The sand he runs on, 240 wide and repeating: ripples, footprints, a shell or two. Row 0 is FLOOR_Y."""
    p = PAL[mood]
    l0, l1, l2, l3 = p['lane']
    H = V - FLOOR_Y
    r = random.Random(5)
    P = Painter(V, H, (0, 0, 0, 255))
    P.grad(0, 0, V, H, [(0, C(l1)), (0.1, C(l0)), (0.4, C(l1)), (1, C(l2))])
    for _ in range(120):                  # the grain: short strokes of light and shade
        x, y, ln = r.uniform(0, V), r.uniform(3, H), r.uniform(3, 12)
        col = C(l0, r.randint(60, 150)) if r.random() < 0.5 else C(l3, r.randint(40, 90))
        for dx in (-V, 0, V):
            P.rect(x + dx, y, x + dx + ln, y + 0.8, col)
    for _ in range(9):                    # hollows left by feet
        x, y = r.uniform(0, V), r.uniform(18, H - 4)
        for k in range(3):
            for dx in (-V, 0, V):
                fx, fy = x + dx + k * 9, y + (k % 2) * 3
                P.ell((fx - 2.2, fy - 1, fx + 2.2, fy + 1), C(l3, 110))
                P.ell((fx - 2.2, fy, fx + 2.2, fy + 1.4), C(l0, 140))
    for _ in range(7):                    # shells
        x, y = r.uniform(0, V), r.uniform(14, H - 3)
        col = r.choice(('#ffffff', '#ffc8c0', '#f0d8f0', '#fff0d8'))
        for dx in (-V, 0, V):
            P.ell((x + dx - 1.5, y - 1, x + dx + 1.5, y + 1), C(col))
            P.rect(x + dx - 1.2, y + 0.6, x + dx + 1.2, y + 1.2, C(l3, 150))
    P.grad(0, 0, V, 2.2, [(0, C(l3, 120)), (1, C(l3, 0))])       # the far edge of the lane: a low step in the sand
    P.rect(0, 2.2, V, 3.2, C(l0, 200))
    im = pixels(P, colors=24)
    return im


def back_sand(mood):
    """The sand between the wet line and the lane. 240 wide, repeating. Row 0 is the shore line + 6."""
    p = PAL[mood]
    top = SHORE[mood] + 6
    H = FLOOR_Y - top + 2
    r = random.Random(8)
    P = Painter(V, H, (0, 0, 0, 0))
    P.grad(0, 0, V, H, [(t, C(c)) for t, c in p['back']])
    P.grad(0, 0, V, 4, [(0, C(p['wet'][1], 255)), (1, C(p['wet'][1], 0))])
    for _ in range(70):
        x, y, ln = r.uniform(0, V), r.uniform(2, H), r.uniform(3, 9)
        for dx in (-V, 0, V):
            P.rect(x + dx, y, x + dx + ln, y + 0.7, C(p['lane'][3], r.randint(30, 70)))
    return pixels(P, colors=14, hard=False, alpha_steps=4)


def frond(seed, flip=False):
    """A coconut frond hanging into the top of the view, close to the camera. Anchor: top left."""
    r = random.Random(seed)
    P = Painter(110, 56)
    for ang, ln in ((18, 96), (34, 84), (52, 60), (6, 70)):
        a = math.radians(ang + r.uniform(-4, 4))
        pts = [(-4 + math.cos(a) * ln * t, -6 + math.sin(a) * ln * t * 0.6 + t * t * 26) for t in [k / 10 for k in range(11)]]
        for k in range(1, 11):
            x, y = pts[k]
            d = 9 * math.sin(k / 10 * math.pi) + 3
            P.poly([(x - 2.4, y), (x + 2.4, y), (x - 1.5, y + d)], C('#0c5a3c'))
            P.poly([(x - 3.4, y - 0.6), (x + 0.6, y - 0.6), (x - 2.6, y + d * 0.6)], C('#1c8a48'))
        P.line(pts, C('#2ca04c'), 1.8)
        P.line([(x, y - 0.7) for x, y in pts], C('#8cdc5c'), 0.8)
    im = pixels(P, colors=8)
    return im.transpose(Image.FLIP_LEFT_RIGHT) if flip else im


def restinga(seed):
    """What grows on the dune in front of the camera: salsa-da-praia with its purple flowers, and beach grass. Anchor: bottom centre."""
    r = random.Random(seed)
    P = Painter(70, 30)
    for k in range(14):                   # grass
        x = r.uniform(4, 66)
        hgt = r.uniform(10, 24)
        lean = r.uniform(-7, 7)
        P.poly([(x - 1.6, 31), (x + lean, 31 - hgt), (x + 1.6, 31)], C('#1c7a44' if k % 2 else '#3ca04c'))
    for k in range(9):                    # round leaves of the creeper
        x, y = r.uniform(6, 64), r.uniform(18, 28)
        P.ell((x - 4, y - 2.6, x + 4, y + 2.6), C('#18683c'))
        P.ell((x - 3.4, y - 2.6, x + 2, y + 0.6), C('#3cae50'))
    for k in range(3):
        x, y = r.uniform(10, 60), r.uniform(15, 22)
        P.ell((x - 3, y - 2.6, x + 3, y + 2.6), C('#c860d8'))
        P.ell((x - 1.2, y - 1, x + 1.2, y + 1), C('#ffd8f8'))
    return pixels(P, colors=10)


class Beach:
    """One light of the beach. view(cam, t) is the 240 by 240 picture behind the lane when the camera's left edge is at world x."""
    def __init__(self, mood, palms=True, banner_text=None):
        import jungle
        self.mood = mood
        self.p = PAL[mood]
        self.sky = sky(mood)
        self.clouds = clouds(mood)
        self.coast = coast(mood)
        self.sea = Sea(mood)
        self.lane = lane(mood)
        self.back = back_sand(mood)
        self.groups = {}
        self.palms = [self._light(jungle.palm(s, h, 'coco')) for s, h in ((4, 118), (5, 140), (6, 100), (7, 128))] if palms and mood != 'sunset' else []
        self.fronds = [self._light(frond(1), 0.7), self._light(frond(2, True), 0.7)]
        self.bushes = [self._light(restinga(k), 0.7) for k in (1, 2, 3)]
        self.plane = (plane(), banner(banner_text)) if banner_text else None
        self.gulls = [gull(0), gull(1)]
        self.pipas = [pipa(k) for k in range(4)]
    def _light(self, im, k=1.0):
        if self.mood == 'noon':
            return im
        a = np.array(grade(im, self.mood)).astype(np.float32)
        a[..., :3] *= (0.62 if self.mood == 'sunset' else 0.48) * (2 - k) if k < 1 else (0.7 if self.mood == 'sunset' else 0.55)
        return Image.fromarray(a.clip(0, 255).astype(np.uint8), 'RGBA')
    def group(self, kind, seed):
        key = (kind, seed)
        if key not in self.groups:
            im = group(kind, seed)
            im = haze(im, self.p['back'][1][1], 0.24 if self.mood == 'noon' else 0.0, 0.9)   # pushed back: nothing behind the lane may pass for something in it
            self.groups[key] = self._light(im) if self.mood != 'noon' else im
        return self.groups[key]
    def view(self, cam, t=0.0, front=False):
        if front:
            out = Image.new('RGBA', (V, V), (0, 0, 0, 0))
            self._front(out, cam)
            return out
        mood = self.mood
        out = Image.new('RGBA', (V, V), (0, 0, 0, 255))
        out.paste(self.sky, (0, 0))
        off = int(cam * 0.02 + t * 1.2) % 480
        for x in (-off, 480 - off):
            if x < V:
                out.alpha_composite(self.clouds, (x, 0))
        self._air(out, cam, t)
        off = int(cam * 0.015 + 96) % 960
        for x in (-off, 960 - off):
            if x < V:
                out.alpha_composite(self.coast, (x, HZ - self.coast.height + 1))
        self.sea.draw(out, cam, t)
        self.sea.actors(out, cam, t)
        # the sand behind the lane, and who is on it
        top = SHORE[mood] + 6
        off = int(cam * 0.7) % V
        for x in (-off, V - off):
            out.alpha_composite(self.back, (x, top))
        self._crowd(out, cam, t)
        if mood == 'noon':
            self._recede(out)
        # coconut palms between the crowd and the lane
        if self.palms:
            f, slot = 0.86, 190
            X = cam * f
            for i in range(int((X - 80) // slot), int((X + V + 80) // slot) + 1):
                r = random.Random(900001 + i * 7919)
                if r.random() < 0.62:
                    im = self.palms[r.randrange(len(self.palms))]
                    x = int(i * slot + r.uniform(0, slot * 0.7) - X)
                    out.alpha_composite(im, (x - im.width // 2, FLOOR_Y + 2 - im.height))
        off = int(round(cam)) % V
        for x in (-off, V - off):
            out.alpha_composite(self.lane, (x, FLOOR_Y))
        return out
    def _recede(self, out):
        """At midday there is a lot behind him. Paler and bluer, as things are at a distance in that light, so that it stays behind."""
        a = np.array(out).astype(np.float32)
        edge = SHORE[self.mood] + 6
        air = np.array(C('#d4ecfc')[:3], dtype=np.float32)
        a[HZ - 34:HZ, :, :3] = a[HZ - 34:HZ, :, :3] * 0.8 + air * 0.2          # the coast
        a[HZ:edge, :, :3] = a[HZ:edge, :, :3] * 0.66 + air * 0.34              # the sea and who is on it
        a[edge:FLOOR_Y, :, :3] = a[edge:FLOOR_Y, :, :3] * 0.6 + np.array(C('#f2f0e6')[:3], dtype=np.float32) * 0.4   # the sand behind the lane
        out.paste(Image.fromarray(a.clip(0, 255).astype(np.uint8), 'RGBA'))

    def _air(self, out, cam, t):
        """What is in the sky: gulls, paper kites, and the aeroplane with its banner."""
        mood = self.mood
        for n in range(2 if mood == 'noon' else 3):
            x = (hash01(n, 1) * 400 + (14 + 9 * n) * t - cam * 0.05) % 420 - 60
            y = 28 + hash01(n, 2) * 56 + 3 * math.sin(t * 1.3 + n)
            if -10 < x < V:
                g = self.gulls[int(t * 4 + n) % 2]
                out.alpha_composite(g if mood == 'noon' else grade(g, mood), (int(x), int(y)))
        if mood == 'noon':
            for n in range(2):
                x = (hash01(n, 31) * 700 - cam * 0.1) % 700 - 60
                y = 20 + hash01(n, 32) * 30 + 2.5 * math.sin(t * 1.1 + n * 2)
                if -20 < x < V:
                    out.alpha_composite(self.pipas[n], (int(x + 2 * math.sin(t * 0.8 + n)), int(y)))
                    ImageDraw.Draw(out).line([(int(x) + 6, int(y) + 7), (int(x) - 50, HZ + 80)], fill=(255, 255, 255, 110))
        if self.plane:
            pl, bn = self.plane
            x = (300 - 26 * t - cam * 0.06) % 620 - 180
            y = 12 + 1.5 * math.sin(t * 1.7)
            if x < V and x + pl.width + bn.width > 0:
                out.alpha_composite(pl.transpose(Image.FLIP_LEFT_RIGHT), (int(x), int(y)))
                wav = Image.new('RGBA', (bn.width, bn.height + 4), (0, 0, 0, 0))
                for cx in range(0, bn.width, 16):          # the banner ripples behind it
                    wav.paste(bn.crop((cx, 0, min(bn.width, cx + 16), bn.height)), (cx, 2 + int(round(0.9 * math.sin(cx / 26.0 - t * 5)))))
                out.alpha_composite(wav, (int(x) + pl.width - 2, int(y) - 1))
    def _crowd(self, out, cam, t):
        mood = self.mood
        top = SHORE[mood] + 9
        items = []
        f, slot = 0.7, 38
        X = cam * f
        kinds = CROWD[mood]
        for i in range(int((X - 80) // slot), int((X + V + 80) // slot) + 1):
            r = random.Random(700001 + i * 7919)
            if r.random() > DENSITY[mood]:
                continue
            kind = kinds[r.randrange(len(kinds))]
            base = int(top + r.random() * (FLOOR_Y - 2 - top))
            if kind in ('walkers', 'frescobol', 'surfer'):
                base = top + r.randrange(0, 5)
            if kind in ('posto', 'volei'):
                base = FLOOR_Y - 4 - r.randrange(0, 4)
            x = i * slot + r.uniform(0, slot * 0.6)
            if kind == 'walkers':
                x += (t * (3 if i % 2 else -3))
            items.append((base, x - X, kind, i % 9))
        for base, x, kind, seed in sorted(items):
            im = self.group(kind, seed)
            out.alpha_composite(im, (int(round(x)) - im.width // 2, base - im.height))
    def _front(self, out, cam):
        X = cam * 1.25
        slot = 260
        for i in range(int((X - 120) // slot), int((X + V + 120) // slot) + 1):
            r = random.Random(500001 + i * 7919)
            if r.random() < 0.5 and self.mood != 'sunset':        # no palm over the high tide, in front or behind
                im = self.fronds[i % 2]
                x = int(i * slot + r.uniform(0, 100) - X)
                out.alpha_composite(im, (x if i % 2 == 0 else x - im.width, -4))
        X = cam * 1.35
        slot = 150
        for i in range(int((X - 80) // slot), int((X + V + 80) // slot) + 1):
            r = random.Random(600001 + i * 7919)
            if r.random() < 0.6:
                im = self.bushes[r.randrange(3)]
                out.alpha_composite(im, (int(i * slot + r.uniform(0, 80) - X) - 35, V - im.height + 8))


if __name__ == '__main__':
    import sys
    out = sys.argv[1]
    os.makedirs(out, exist_ok=True)
    for mood in sys.argv[2:] or ('noon', 'sunset', 'dusk'):
        b = Beach(mood, banner_text='VOLTE AO TRABALHO, ADORNINHO!' if mood == 'noon' else None)
        strip = Image.new('RGBA', (4 * V + 9, V), (10, 10, 14, 255))
        for k in range(4):
            v = b.view(300 + k * 520, t=1.3 + k * 2.1)
            v.alpha_composite(b.view(300 + k * 520, front=True))
            strip.alpha_composite(v, (k * (V + 3), 0))
        strip.resize((strip.width * 2, strip.height * 2), Image.NEAREST).save(os.path.join(out, 'beach-%s.png' % mood))
        print(mood)

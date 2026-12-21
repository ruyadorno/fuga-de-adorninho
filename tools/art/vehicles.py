"""The traffic of Scenario 2, and the lorry the boss drives.

Everything on this road is something to stand on, so every vehicle has a pale, flat top: a
surfboard on a roof rack, a white roof, a tarpaulin. That is the same promise the shelves
of the office make.

Each function takes the time of day ('night' or 'dawn') and returns (image, info). The
image's bottom row is the road. info['top'] is how far the standing surface is above the
road, and info['lamps'] lists the lamps as (x, y, kind) for the glow the game adds.
"""
import math

import numpy as np
from PIL import Image, ImageChops, ImageDraw

from paint import C, SS, Painter, mix, pixels, pop, ramp3, text, text_width

CHROME = [(0, C('#ffffff')), (0.35, C('#c8d4e4')), (0.6, C('#6a7890')), (1, C('#aab8cc'))]
STEEL = ramp3('#eef2f8', '#aab6c8', '#66728a')
DARK = [(0, C('#3a4258')), (1, C('#141824'))]

# Body colours, light to dark. The new cars wear what Brazilian roads really wear: white, silver, grey, black, red.
PAINT = {
    'white': ('#ffffff', '#eef2f8', '#b4bed0'), 'silver': ('#f4f8ff', '#b8c2d2', '#6a7488'), 'graphite': ('#7c8498', '#434a5c', '#1c2030'),
    'black': ('#5a6274', '#2a2e3c', '#12141c'), 'red': ('#ff8a70', '#d0282c', '#7c1020'), 'blue': ('#b8ecff', '#56aee8', '#2a64ac'),
    'navy': ('#7c9cd8', '#34509c', '#182858'), 'yellow': ('#fff2a8', '#f4c030', '#b07a10'), 'cream': ('#fffbe8', '#f0e4c0', '#b8a880'),
    'green': ('#8af0b8', '#2fa878', '#14684c'), 'orange': ('#ffc890', '#f08030', '#a84818'), 'teal': ('#9cf0e0', '#22a59a', '#106860'),
}


def body_stops(paint):
    hi, midc, lo = PAINT[paint] if isinstance(paint, str) else paint
    return [(0, C(hi)), (0.3, C(midc)), (0.75, C(midc)), (1, C(lo))]


def alloy(P, cx, cy, r):
    """A modern wheel: a low tyre on a dark alloy rim with bright spokes."""
    P.ell((cx - r, cy - r, cx + r, cy + r), C('#101018'))
    q = r * 0.74
    P.gell((cx - q, cy - q, cx + q, cy + q), [(0, C('#4a5264')), (1, C('#1c202c'))])
    for i in range(5):
        a = math.radians(i * 72 - 60)
        P.line([(cx, cy), (cx + math.cos(a) * q * 0.92, cy + math.sin(a) * q * 0.92)], C('#d8e0ee'), 1.1)
    P.ell((cx - q * 0.3, cy - q * 0.3, cx + q * 0.3, cy + q * 0.3), C('#8a94a8'))


def arch(P, cx, cy, r, square=False):
    """The black plastic round a wheel arch."""
    if square:
        P.rr((cx - r - 3, cy - r - 2.6, cx + r + 3, cy + 5), 3.4, C('#1c2030'))
    else:
        P.ell((cx - r - 2.4, cy - r - 2.4, cx + r + 2.4, cy + r), C('#1c2030'))
    P.ell((cx - r - 0.8, cy - r - 0.8, cx + r + 0.8, cy + r + 0.8), C('#0a0c14'))


LIGHT = {
    'night': dict(mul=(0.9, 0.86, 1.0), add=(0, 8, 24), rim=(214, 236, 255), k=0.6, glass=('#9cc4f0', '#2c4c8c', '#162650')),
    'dawn': dict(mul=(1.0, 0.9, 0.9), add=(16, 4, 12), rim=(255, 240, 190), k=0.5, glass=('#ffe4c8', '#8a7ab8', '#3a3470')),
}


class Lifted(Painter):
    """A painter with room above: y 0 is still the top of the vehicle's body, and `lift` rows wait over it for a load."""

    def __init__(self, w, h, lift):
        super().__init__(w, h + lift)
        self.lift = lift

    def _box(self, x0, y0, x1, y1):
        return super()._box(x0, y0 + self.lift, x1, y1 + self.lift)

    def grad(self, x0, y0, x1, y1, stops, horizontal=False, mask=None):
        super().grad(x0, y0 + self.lift, x1, y1 + self.lift, stops, horizontal, mask)

    def pmask(self, pts=None, ellipse=None, rrect=None, radius=0):
        if pts:
            pts = [(x, y + self.lift) for x, y in pts]
        return super().pmask(pts, ellipse, rrect, radius)

    def line(self, pts, color, width=1.0):
        super().line([(x, y + self.lift) for x, y in pts], color, width)


def smooth(pts, n=2):
    """Rounds the corners of a closed outline (Chaikin)."""
    for _ in range(n):
        out = []
        for i, (x0, y0) in enumerate(pts):
            x1, y1 = pts[(i + 1) % len(pts)]
            out += [(x0 * 0.75 + x1 * 0.25, y0 * 0.75 + y1 * 0.25), (x0 * 0.25 + x1 * 0.75, y0 * 0.25 + y1 * 0.75)]
        pts = out
    return pts


def both(a, b):
    return ImageChops.multiply(a, b)


def gfill(P, m, stops, horizontal=False):
    bb = m.getbbox()
    if bb:
        up = getattr(P, 'lift', 0)
        P.grad(bb[0] / SS, bb[1] / SS - up, bb[2] / SS, bb[3] / SS - up, stops, horizontal, mask=m)


def wheel(P, cx, cy, r, hub=0.56):
    P.ell((cx - r, cy - r, cx + r, cy + r), C('#101018'))
    P.gell((cx - r + 0.9, cy - r + 0.9, cx + r - 0.9, cy + r - 0.9), [(0, C('#3c3c4c')), (1, C('#15151d'))])
    q = r * hub
    P.gell((cx - q, cy - q, cx + q, cy + q), [(0, C('#f8faff')), (0.5, C('#a4b0c4')), (1, C('#566076'))])
    P.ell((cx - q * 0.42, cy - q * 0.42, cx + q * 0.42, cy + q * 0.42), C('#4a5468'))
    P.ell((cx - q * 0.8, cy - q * 0.85, cx - q * 0.05, cy - q * 0.2), C('#ffffff', 170))


def glass(P, tod, pts=None, rrect=None, radius=1, glint=True):
    hi, midc, lo = LIGHT[tod]['glass']
    m = P.pmask(pts=pts) if pts else P.pmask(rrect=rrect, radius=radius)
    gfill(P, m, [(0, C(hi)), (0.4, C(midc)), (1, C(lo))])
    if glint:
        bb = m.getbbox()
        x0, y0, x1, y1 = (v / SS for v in bb)
        y0, y1 = y0 - getattr(P, 'lift', 0), y1 - getattr(P, 'lift', 0)
        g = P.pmask(pts=[(x0 + (x1 - x0) * 0.55, y0), (x0 + (x1 - x0) * 0.75, y0), (x0 + (x1 - x0) * 0.4, y1), (x0 + (x1 - x0) * 0.2, y1)])
        P.fill(both(g, m), C('#ffffff', 70))
    return m


def finish(P, E, tod, colors=28, info=None):
    """Body in the light of the hour, a bright edge along the top, lamps and lit windows as painted, then the outline."""
    L = LIGHT[tod]
    im = pixels(P, colors=colors)
    a = np.array(im).astype(float)
    rgb = a[..., :3] * np.array(L['mul']) + np.array(L['add'])
    solid = a[..., 3] > 0
    above = np.roll(solid, 1, axis=0)
    above[0] = False
    top = solid & ~above
    second = solid & ~top & np.roll(top, 1, axis=0)
    rgb[top] = rgb[top] * (1 - L['k']) + np.array(L['rim']) * L['k']
    rgb[second] = rgb[second] * (1 - L['k'] * 0.4) + np.array(L['rim']) * L['k'] * 0.4
    a[..., :3] = rgb.clip(0, 255)
    im = Image.fromarray(a.astype(np.uint8), 'RGBA')
    if E is not None:
        em = pixels(E, colors=12)
        keep = Image.fromarray((np.array(em.getchannel('A')) * solid).astype(np.uint8))
        em.putalpha(keep)
        im.alpha_composite(em)
    return pop(im), info or {}


# ------------------------------------------------------------------ the blue Fusca

def fusca(tod, paint='blue', board=True):
    """A sky blue Fusca with a surfboard on the roof: somebody else is off to the beach."""
    Wd, H = 74, 38
    P, E = Painter(Wd, H), Painter(Wd, H)
    g = H - 0.5
    cy = g - 6.5
    hi, midc, lo = PAINT[paint]
    for x in (15, 57):
        P.ell((x - 8.2, cy - 8.2, x + 8.2, cy + 6), C('#0c1020'))
    body = P.pmask(pts=smooth([(3, 31), (3.2, 24.5), (7, 19), (13.5, 15.5), (19, 13), (24.5, 8.4), (31, 6.4), (39.5, 6.4), (45.5, 8.6), (52, 15.6), (60, 17.4), (66.5, 20.5), (70.4, 25), (71, 30), (70, 32.6), (4, 32.6)]))
    gfill(P, body, [(0, C(hi)), (0.3, C(midc)), (0.75, C(midc)), (1, C(lo))])
    P.fill(both(body, P.pmask(pts=[(0, 28), (Wd, 28), (Wd, H), (0, H)])), C(lo, 150))
    for x in (15, 57):                                                       # the round wings
        wing = both(P.pmask(ellipse=(x - 10.5, cy - 10.5, x + 10.5, cy + 9)), P.pmask(pts=[(0, 0), (Wd, 0), (Wd, cy + 1), (0, cy + 1)]))
        gfill(P, wing, [(0, C(hi)), (0.4, C(midc)), (1, C(lo))])
        P.ell((x - 7.6, cy - 7.6, x + 7.6, cy + 7.6), C('#0c1020'))
        P.line([(x - 7, cy - 8.2), (x - 2, cy - 9.9), (x + 3, cy - 9.6)], C('#ffffff', 150), 0.8)
    P.rect(22, 31.2, 50, 32.8, C('#1c2438'))                                 # running board
    glass(P, tod, pts=smooth([(21, 14.4), (25.4, 9.8), (31.6, 8.6), (31.6, 14.6)], 1))
    glass(P, tod, pts=smooth([(34, 8.6), (41, 8.6), (45, 10.2), (49.4, 15.2), (34, 14.8)], 1))
    P.ell((39, 10.6, 43.4, 15.6), C('#1a2238', 200))                         # the driver
    P.rect(32.6, 9, 33.2, 31, C(lo))
    P.rect(51, 16, 51.5, 31, C(lo, 200))
    P.grr((35, 18, 38.4, 19.2), 0.5, CHROME)
    P.ell((27, 7.2, 44, 9.2), C('#ffffff', 150), blur=0.3)
    P.grr((0.6, 27, 5.4, 29.6), 1, CHROME)
    P.grr((69, 27.6, 73.6, 30.2), 1, CHROME)
    for x in (15, 57):
        wheel(P, x, cy, 6.5, hub=0.62)
    if not board:
        E.gell((65.4, 19.6, 69.6, 24.2), [(0, C('#ffffff')), (1, C('#ffe890'))])
        E.grr((4.2, 21.6, 6.8, 26), 1, [(0, C('#ff7a6a')), (1, C('#d8202c'))])
        return finish(P, E, tod, 28, dict(top=31, deck=(24, 46), lamps=[(68, 22, 'head'), (4, 24, 'tail')]))
    # roof rack and board, fin up, the way boards travel
    for x in (27, 42):
        P.rect(x, 4.2, x + 1, 7, C('#3a4258'))
    P.poly([(18, 2.4), (21, -1.5), (23.5, 2.4)], C('#e8453a'))
    board = P.pmask(pts=smooth([(11, 3.4), (16, 1.9), (52, 1.6), (60, 2.9), (52, 4.6), (16, 4.6)], 2))
    gfill(P, board, [(0, C('#fffdf0')), (1, C('#e8d8a8'))])
    P.fill(both(board, P.pmask(pts=[(30, 0), (34, 0), (34, 6), (30, 6)])), C('#e8453a'))
    P.fill(both(board, P.pmask(pts=[(35, 0), (36.4, 0), (36.4, 6), (35, 6)])), C('#2a9a8a'))
    E.gell((65.4, 19.6, 69.6, 24.2), [(0, C('#ffffff')), (1, C('#ffe890'))])
    E.grr((4.2, 21.6, 6.8, 26), 1, [(0, C('#ff7a6a')), (1, C('#d8202c'))])
    return finish(P, E, tod, 28, dict(top=36, deck=(12, 60), lamps=[(68, 22, 'head'), (4, 24, 'tail')]))


# ------------------------------------------------------------------ the Kombi

def kombi(tod, paint='red', load='umbrella'):
    """A red and white Kombi, the beach umbrella strapped to the roof."""
    Wd, H = 82, 47
    P, E = Lifted(Wd, H, 6), Lifted(Wd, H, 6)
    g = H - 0.5
    cy = g - 6.5
    body = P.pmask(pts=smooth([(2, 41), (2, 10), (4, 6.5), (10, 5), (64, 5), (71, 7.2), (76.4, 17), (78, 27), (78, 38.5), (76.4, 41)], 2))
    gfill(P, body, [(0, C('#ffffff')), (0.45, C('#f4f0e4')), (1, C('#d0c8c0'))])
    low = both(body, P.pmask(pts=[(0, 24), (Wd, 24), (Wd, H), (0, H)]))
    gfill(P, low, ramp3(*PAINT[paint]))
    P.fill(both(body, P.pmask(pts=[(0, 23.2), (Wd, 23.2), (Wd, 24.4), (0, 24.4)])), C('#fff8e8'))
    P.fill(both(body, P.pmask(pts=[(0, 36.5), (Wd, 36.5), (Wd, H), (0, H)])), mix(PAINT[paint][2], '#000000', 0.3)[:3] + (150,))
    for x0 in (6, 20, 34):
        glass(P, tod, rrect=(x0, 9, x0 + 11.6, 20.4), radius=1.6)
    glass(P, tod, rrect=(49, 9, 60.4, 20.4), radius=1.6)
    glass(P, tod, pts=smooth([(63, 9), (69.6, 9.8), (74.6, 20), (63, 20.6)], 1))
    P.ell((52, 12.4, 56.6, 17.6), C('#1a2238', 200))
    P.rect(51, 17.4, 58, 20.4, C('#1a2238', 200))
    for x in (33, 47.4, 61.6):
        P.rect(x, 8, x + 0.5, 40, C('#a8a098', 190))
    for k in range(4):
        P.rect(5, 27 + k * 1.6, 11, 27.7 + k * 1.6, C(PAINT[paint][2]))
    P.grr((51, 26.4, 54.4, 27.6), 0.5, CHROME)
    P.grr((0.6, 34, 4, 37.4), 1, CHROME)
    P.grr((76, 34.4, 80.6, 38), 1, CHROME)
    for x in (16, 62):
        P.ell((x - 8, cy - 8, x + 8, cy + 6), C('#0c1020'))
        wheel(P, x, cy, 6.5, hub=0.62)
    P.rect(10, 3.6, 62, 4.6, C('#3a4258'))                                   # the rack
    for x in (12, 36, 60):
        P.rect(x, 3.6, x + 1, 5.6, C('#3a4258'))
    top = 46
    if load == 'umbrella':        # a striped beach umbrella lying on it
        P.grr((8, 0.6, 56, 3.8), 1.5, [(0, C('#fffdf0')), (1, C('#e0d4b0'))])
        for k in range(6):
            P.rect(11 + k * 8, 0.6, 15 + k * 8, 3.8, C('#f0b020'))
        P.rect(56, 1.7, 64, 2.6, C('#c8d0e0'))
    elif load == 'mattress':      # somebody is moving house: a mattress, good for a bounce
        P.grr((9, -5.4, 63, 3.6), 2.4, [(0, C('#ffffff')), (0.5, C('#e8f0ff')), (1, C('#b8c4e0'))])
        for k in range(9):
            P.rect(12 + k * 5.6, -5.4, 13.2 + k * 5.6, 3.6, C('#7aa0e0', 150))
        for x in (22, 50):
            P.rect(x, -5.6, x + 1, 5, C('#8a5a2a'))
        top = 52
    E.gell((74.6, 26.6, 78.4, 31), [(0, C('#ffffff')), (1, C('#ffe890'))])
    E.grr((1.6, 29, 3.4, 34), 0.8, [(0, C('#ff7a6a')), (1, C('#d8202c'))])
    return finish(P, E, tod, 28, dict(top=top, deck=(9, 63), bouncy=load == 'mattress', lamps=[(77, 35, 'head'), (2, 37, 'tail')]))


# ------------------------------------------------------------------ the lorry with the wooden body

def lorry(tod, cab='green', cover='orange', band='green', phrase='PÉ NA ESTRADA', stack=False):
    """An old long-nosed lorry: a painted wooden body with its filetes, the load under an orange tarpaulin."""
    Wd, H = 154, 84
    up = 33 if stack else 0
    P, E = Lifted(Wd, H, up), Lifted(Wd, H, up)
    g = H - 0.5
    cy = g - 9
    P.grad(6, 62, 142, 66.5, DARK)                                           # chassis
    P.grr((62, 63, 86, 74), 3, [(0, C('#f4f8ff')), (0.5, C('#9aa8bc')), (1, C('#4a5468'))])   # fuel tank
    for x in (64, 84):
        P.rect(x, 62, x + 1.2, 74.6, C('#2a3040'))
    P.rect(12, 62, 13.6, 78, C('#141824'))                                   # mud flap
    # the load, under its tarpaulin
    tarp = P.pmask(pts=smooth([(5, 40), (5.4, 9), (8, 4.6), (12, 3.5), (93, 3.5), (97, 4.6), (99.6, 9), (100, 40)], 2))
    t_hi, t_mid, t_lo = PAINT[cover]
    gfill(P, tarp, [(0, mix(t_hi, '#ffffff', 0.4)), (0.1, C(t_hi)), (0.5, C(t_mid)), (1, C(t_lo))])
    for x in (20, 36, 52, 68, 84):                                           # folds, and the ropes over them
        P.fill(both(tarp, P.pmask(pts=[(x, 6), (x + 2.4, 6), (x + 1.4, 40), (x - 1, 40)])), C(t_lo, 110))
        P.fill(both(tarp, P.pmask(pts=[(x + 2.4, 6), (x + 3.6, 6), (x + 2.4, 40), (x + 1.4, 40)])), C(t_hi, 120))
    for x in (12, 28, 44, 60, 76, 92):
        P.line([(x, 4), (x - 0.4, 40)], C('#fff0c8', 230), 0.7)
    P.fill(both(tarp, P.pmask(pts=[(0, 3), (Wd, 3), (Wd, 5.6), (0, 5.6)])), mix(t_hi, '#ffffff', 0.6))
    # the wooden body: four planks, iron straps, filetes
    P.grad(4, 38, 101, 59, ramp3('#e88a50', '#c05a30', '#7a2c20'))
    for k in range(4):
        y = 38 + k * 5.25
        P.rect(4, y, 101, y + 0.7, C('#ffc890', 150))
        P.rect(4, y + 4.5, 101, y + 5.25, C('#4a1810', 170))
    P.grad(4, 43.25, 101, 53.75, [(0, C(PAINT[band][1])), (1, C(PAINT[band][2]))])    # the painted band
    P.rect(4, 43.25, 101, 44, C('#ffe27a'))
    P.rect(4, 53, 101, 53.75, C('#ffe27a'))
    for x in ((11, 91) if len(phrase) < 14 else ()):                         # a diamond at each end
        P.poly([(x - 4, 48.5), (x, 45.2), (x + 4, 48.5), (x, 51.8)], C('#ffe27a'))
        P.poly([(x - 2, 48.5), (x, 46.8), (x + 2, 48.5), (x, 50.2)], C('#e8453a'))
    for x in (4, 20, 36.5, 52.5, 68.5, 84.5, 99):
        P.rect(x, 36.5, x + 1.8, 60, C('#1a1420'))
    P.grad(3, 58.5, 102, 62.5, [(0, C('#5a3020')), (1, C('#2a1410'))])
    # the cab and the long nose
    green = ramp3(*PAINT[cab])
    dk = PAINT[cab][2]
    cab = P.pmask(pts=smooth([(104, 63), (104, 30), (106, 26.4), (110, 24.6), (122, 24.6), (126, 26.6), (130.6, 41), (131, 63)], 2))
    gfill(P, cab, green)
    P.fill(both(cab, P.pmask(pts=[(104, 24), (131, 24), (131, 26.4), (104, 26.4)])), C('#e0fff0', 210))
    nose = P.pmask(pts=smooth([(129, 63), (129, 41.6), (134, 40.4), (146, 41.2), (151, 44), (152.6, 50), (152.6, 63)], 2))
    gfill(P, nose, green)
    P.fill(both(nose, P.pmask(pts=[(129, 40), (152, 40), (152, 42.2), (129, 42.2)])), C('#e0fff0', 210))
    for k in range(4):                                                       # louvres along the bonnet
        P.rect(135 + k * 3, 45, 136 + k * 3, 50, C(dk))
    glass(P, tod, pts=smooth([(108, 28.4), (122.6, 28.4), (125.4, 30.4), (128.6, 40.6), (108, 40.6)], 1))
    P.ell((115, 31.4, 120.6, 37.6), C('#1a2238', 200))
    P.rect(113.6, 37.4, 122.4, 40.6, C('#1a2238', 200))
    P.rect(104, 51, 153, 52.4, C('#fff4d0'))
    P.rect(117, 41.4, 117.6, 62, C(dk))
    P.grr((119.4, 44.6, 122.8, 45.8), 0.5, CHROME)
    P.rect(128, 33, 133.4, 33.8, C('#2a3040'))
    P.grr((132.6, 30.6, 134.8, 36.8), 0.8, CHROME)                           # mirror
    P.grr((149.6, 44.6, 153.6, 57), 1, CHROME)                               # the grille, edge on
    for k in range(5):
        P.rect(149.6, 46 + k * 2.2, 153.6, 46.7 + k * 2.2, C('#4a5468'))
    wing = both(P.pmask(ellipse=(119, cy - 14.5, 147, cy + 12)), P.pmask(pts=[(0, 0), (Wd, 0), (Wd, cy - 1), (0, cy - 1)]))
    gfill(P, wing, green)
    P.ell((121.4, cy - 11.6, 144.6, cy + 11.6), C('#0c1020'))
    P.line([(123, cy - 11.6), (128, cy - 14), (136, cy - 14.2)], C('#e0fff0', 190), 0.8)
    P.grr((145, 59.6, 153.6, 63.6), 1, CHROME)
    P.grr((102, 63, 113, 66), 1, DARK)                                       # the step
    for x in (30, 52, 133):
        wheel(P, x, cy, 9)
    E.gell((145.4, 50.6, 150, 55.4), [(0, C('#ffffff')), (1, C('#ffe890'))])
    E.grr((2.6, 55, 4.4, 59), 0.6, [(0, C('#ff7a6a')), (1, C('#d8202c'))])
    front = [(104, 128, 60), (136, 153, 43)]    # the cab roof and the long bonnet: steps down to the road ahead
    decks = [(5, 100, 80)] + front
    if stack:                     # an extra crate roped on top of the load: the highest roof on the road
        P.grad(50, -29, 98, 3.6, ramp3('#f4c890', '#d8a060', '#a87038'))
        for k in range(6):
            P.rect(50, -29 + k * 5.4, 98, -28.4 + k * 5.4, C('#fff0c8', 170))
            P.rect(50, -24.4 + k * 5.4, 98, -23.6 + k * 5.4, C('#6a4420', 170))
        for x in (50, 72.6, 95):
            P.grad(x, -29, x + 3, 3.6, [(0, C('#f0c080')), (1, C('#a8743a'))], horizontal=True)
            P.rect(x + 3, -29, x + 3.6, 3.6, C('#6a4420', 170))
        P.rect(50, -29, 98, -26.6, C('#fff6d8'))
        for x in (60, 86):                                                   # the straps that hold it down
            P.rect(x, -29.4, x + 1.4, 20, C('#22262e'))
        decks = [(5, 50, 80), (50, 98, 112)] + front
    im, info = finish(P, E, tod, 44, dict(top=112 if stack else 80, deck=(5, 100), decks=decks, lamps=[(149, 53 + up, 'head'), (3, 57 + up, 'tail')]))
    text(im, 53, 46 + up, phrase, (255, 238, 150, 255), center=True)
    if stack:
        text(im, 74, up - 17, 'FRÁGIL', (122, 44, 32, 255), center=True)
    return im, info


# ------------------------------------------------------------------ the coach

def coach(tod, stripes=('teal', 'yellow'), name='LITORAL'):
    """The overnight coach to the coast. At night its windows are lit and most of the curtains are drawn."""
    Wd, H = 180, 84
    P, E = Painter(Wd, H), Painter(Wd, H)
    g = H - 0.5
    cy = g - 9
    body = P.pmask(pts=smooth([(2, 71), (2, 8), (5, 4.2), (10, 3.5), (150, 3.5), (160, 5), (168, 26), (174.6, 44), (175.4, 66), (173, 71)], 2))
    gfill(P, body, [(0, C('#ffffff')), (0.08, C('#f0f4fa')), (0.6, C('#dce4f0')), (1, C('#a8b4c8'))])
    P.fill(both(body, P.pmask(pts=[(0, 40), (60, 40), (118, 58), (Wd, 58), (Wd, 64), (112, 64), (56, 46), (0, 46)])), C(PAINT[stripes[0]][1]))
    P.fill(both(body, P.pmask(pts=[(0, 47.5), (54, 47.5), (110, 65.5), (Wd, 65.5), (Wd, 69), (106, 69), (50, 51), (0, 51)])), C(PAINT[stripes[1]][1]))
    P.fill(both(body, P.pmask(pts=[(0, 66), (Wd, 66), (Wd, H), (0, H)])), C('#5a6880', 120))
    # the window band
    band = both(body, P.pmask(pts=[(6, 11), (150, 11), (158.6, 12.4), (165, 31), (6, 31)]))
    hi, midc, lo = LIGHT[tod]['glass']
    gfill(P, band, [(0, C(midc)), (1, C(lo))])
    for k in range(7):
        x = 6 + k * 20.4
        if tod == 'night' and k not in (2, 5):
            E.grr((x + 1, 12, x + 18.6, 30), 1.2, [(0, C('#fff2b0')), (1, C('#ffc85a'))])
            E.gpoly([(x + 1, 12), (x + 7, 12), (x + 4.5, 30), (x + 1, 30)], [(0, C('#f08a6a')), (1, C('#b8504a'))])   # a curtain
            if k % 2 == 0:
                E.ell((x + 10.6, 20, x + 15.6, 25.6), C('#8a5a48'))            # somebody asleep against the glass
                E.grr((x + 9, 25, x + 17.4, 31), 2, [(0, C('#8a5a48')), (1, C('#8a5a48'))])
        else:
            P.fill(both(band, P.pmask(pts=[(x + 9, 11), (x + 12.6, 11), (x + 7, 31), (x + 3.4, 31)])), C('#ffffff', 60))
        P.rect(x + 19.2, 11, x + 20.4, 31, C('#1a2238'))
    glass(P, tod, pts=smooth([(151, 12), (158, 12.6), (165, 30.6), (171, 45), (151, 45)], 1))
    P.ell((154, 26, 160, 33), C('#1a2238', 200))
    P.rect(152.4, 32.6, 162, 45, C('#1a2238', 200))
    P.rect(150, 11, 150.8, 66, C('#8090a8'))
    P.rect(134.4, 34, 135, 66, C('#8090a8', 200))
    for x in (62, 86, 110):                                                  # luggage doors
        P.grr((x, 52 if x < 100 else 50, x + 21, 65), 1, [(0, C('#ffffff', 0)), (1, C('#8090a8', 60))])
        P.rect(x, 50, x + 0.5, 65, C('#8090a8', 170))
    P.line([(163, 9), (170, 8), (176, 14), (176.4, 22)], C('#2a3040'), 1.3)  # the mirror on its long arm
    P.grr((174.6, 20, 178.6, 28), 1, DARK)
    P.fill(both(body, P.pmask(pts=[(0, 3), (Wd, 3), (Wd, 6), (0, 6)])), C('#ffffff'))
    P.grr((0.6, 61, 4, 66), 1, CHROME)
    P.grr((173, 61.4, 177.6, 66.6), 1, CHROME)
    for x in (30, 52, 146):
        P.ell((x - 10.8, cy - 10.8, x + 10.8, cy + 8), C('#0c1020'))
        wheel(P, x, cy, 9)
    E.grr((172.4, 56, 175.6, 62), 1, [(0, C('#ffffff')), (1, C('#ffe890'))])
    E.grr((1.6, 52, 3.4, 60), 0.8, [(0, C('#ff7a6a')), (1, C('#d8202c'))])
    for x in (20, 70, 120):
        E.rect(x, 7.2, x + 2.4, 8.4, C('#ffb030'))
    im, info = finish(P, E, tod, 44, dict(top=80, deck=(4, 158), lamps=[(175, 59, 'head'), (2, 56, 'tail')]))
    text(im, 12, 34, name, (20, 60, 120, 255), name='arcade')
    return im, info


# ------------------------------------------------------------------ the new cars

def hatch(tod, paint='white'):
    """A current small hatchback: short bonnet, rising waistline, dark glass, alloy wheels."""
    Wd, H = 73, 37
    P, E = Painter(Wd, H), Painter(Wd, H)
    g = H - 0.5
    cy = g - 6.5
    lo = PAINT[paint][2]
    body = P.pmask(pts=smooth([(2.4, 31), (2, 20), (3.6, 15), (7, 7.4), (12, 5.4), (40, 5.2), (46, 6.8), (54.6, 14.4), (63, 16.2), (68.6, 19), (70.8, 23.5), (70.8, 30.6), (69, 32.6), (4, 32.6)], 2))
    gfill(P, body, body_stops(paint))
    P.fill(both(body, P.pmask(pts=[(0, 28.6), (Wd, 28.6), (Wd, H), (0, H)])), C('#1c2030'))          # black sills
    for x in (14, 57):
        arch(P, x, cy, 6.5)
    glass(P, tod, pts=smooth([(10.4, 8.4), (39, 8), (44.4, 9.2), (51, 15), (9.4, 15.4), (8.6, 12)], 1))
    for x in (28.4, 44.6):
        P.rect(x, 7.6, x + 1.5, 15.6, C('#12141c'))
    P.ell((33, 9.6, 38, 15.4), C('#1a2238', 170))
    for x in (29.2, 50.6):
        P.rect(x, 15.6, x + 0.5, 28.6, C(lo, 200))
    for x in (24, 45):
        P.rect(x, 17.6, x + 3.4, 18.4, C(lo))
    P.line([(8, 21.6), (40, 20), (66, 20.6)], C('#ffffff', 120), 0.6)                                # a crease along the doors
    P.poly([(50.6, 13.4), (54, 14), (52.4, 16.6), (50.4, 16)], C('#12141c'))                         # mirror
    P.poly([(12.6, 5.4), (15.6, 3.2), (17.6, 5.4)], C('#12141c'))                                    # aerial fin
    P.poly([(5.4, 7.6), (9, 5.6), (10, 7)], C('#12141c'))                                            # spoiler
    for x in (14, 57):
        alloy(P, x, cy, 6.5)
    E.gpoly([(63.4, 17), (69, 19.6), (70.2, 22), (64.4, 19.6)], [(0, C('#ffffff')), (1, C('#d8ecff'))])
    E.gpoly([(2, 17), (5.6, 16), (6.4, 19.4), (2.2, 21)], [(0, C('#ff7a6a')), (1, C('#d8202c'))])
    return finish(P, E, tod, 30, dict(top=31, deck=(8, 46), lamps=[(69, 20, 'head'), (3, 19, 'tail')]))


def suv(tod, paint='silver', load=None):
    """A compact SUV, the kind that fills the new-car lots: tall, a split lamp in front, silver rails on the roof."""
    Wd, H = 82, 45
    up = {None: 0, 'box': 7, 'bikes': 15}[load]
    P, E = Lifted(Wd, H, up), Lifted(Wd, H, up)
    g = H - 0.5
    cy = g - 7.5
    lo = PAINT[paint][2]
    body = P.pmask(pts=smooth([(2.4, 38), (2, 22), (2.6, 13), (4.4, 6.8), (8.4, 5), (44, 4.6), (51, 6.4), (60.4, 15.4), (72, 16.2), (77.6, 18.4), (79.4, 23), (79.4, 37), (77.8, 39.6), (4, 39.6)], 2))
    gfill(P, body, body_stops(paint))
    P.fill(both(body, P.pmask(pts=[(0, 34.6), (Wd, 34.6), (Wd, H), (0, H)])), C('#1c2030'))
    P.fill(both(body, P.pmask(pts=[(70, 36.4), (Wd, 36.4), (Wd, H), (70, H)])), C('#aab6c8'))        # skid plate
    for x in (16, 63):
        arch(P, x, cy, 7.5)
    glass(P, tod, pts=smooth([(7.6, 8.4), (43, 7.8), (48.8, 9), (56.6, 16.2), (7, 16.8)], 1))
    for x in (27.4, 44.8):
        P.rect(x, 7.4, x + 1.6, 17, C('#12141c'))
    P.poly([(6.6, 8), (12, 8), (15.4, 17), (6.6, 17)], C(lo))                                        # the thick rear pillar
    P.ell((35, 10, 40.4, 16.4), C('#1a2238', 170))
    for x in (28.4, 51):
        P.rect(x, 17, x + 0.5, 34.6, C(lo, 200))
    for x in (23, 46):
        P.rect(x, 19.4, x + 3.6, 20.3, C(lo))
    P.line([(6, 24), (44, 22.4), (74, 23)], C('#ffffff', 110), 0.6)
    P.poly([(56.4, 14.6), (60, 15.2), (58.4, 18), (56.2, 17.4)], C('#12141c'))
    P.grr((11, 2.8, 47, 4.2), 0.6, CHROME)                                                           # roof rails
    for x in (13, 29, 44):
        P.rect(x, 3.6, x + 1.4, 5.4, C('#6a7488'))
    for x in (16, 63):
        alloy(P, x, cy, 7.5)
    top, deck = 41, (10, 48)
    if load == 'box':             # a roof box: a step up, and a flat top
        P.grr((14, -4.4, 46, 2.8), 3, [(0, C('#ffffff')), (0.5, C('#dce4f0')), (1, C('#8a98b0'))])
        P.rect(15, -1, 45, -0.4, C('#6a7488'))
        top, deck = 48, (15, 45)
    elif load == 'bikes':         # two bikes standing on the roof: something to jump
        for bx, col in ((16, '#e8453a'), (31, '#2a9a8a')):
            for wx in (bx, bx + 12):
                P.ell((wx - 4.6, -8, wx + 4.6, 1.2), C('#12141c'))
                P.ell((wx - 3.4, -6.8, wx + 3.4, 0), C('#000000', 0))
                P.erase(P.pmask(ellipse=(wx - 3.2, -6.6, wx + 3.2, -0.2)))
            P.line([(bx, -3.4), (bx + 5, -3.4), (bx + 9, -9.4), (bx + 3.4, -9.4), (bx, -3.4)], C(col), 1.1)
            P.line([(bx + 5, -3.4), (bx + 3.4, -9.4)], C(col), 1.1)
            P.line([(bx + 9, -9.4), (bx + 12, -3.4)], C(col), 1.1)
            P.line([(bx + 8, -11.6), (bx + 11, -11.2)], C('#12141c'), 1.0)
            P.rect(bx + 1.6, -11, bx + 5, -10, C('#12141c'))
    E.gpoly([(70.6, 18.2), (77, 20.6), (77.6, 22), (71, 20)], [(0, C('#ffffff')), (1, C('#d8ecff'))])   # the slim lamp on top
    E.grr((75.4, 24, 78.6, 28.4), 0.8, [(0, C('#ffffff')), (1, C('#ffe890'))])                           # and the main one below
    E.gpoly([(2, 17.6), (6.6, 17), (7, 19.6), (2.2, 20.4)], [(0, C('#ff7a6a')), (1, C('#d8202c'))])
    bonnet = (60, 79, 29)
    decks = [deck + (top,), bonnet]    # the roof is there under the bikes, but the game makes them hurt
    return finish(P, E, tod, 32, dict(top=top, deck=deck, decks=decks, spikes=load == 'bikes', lamps=[(77, 26 + up, 'head'), (3, 19 + up, 'tail')]))


def suv_box(tod, paint='graphite', roof='white'):
    """A squarer SUV: upright glass, square arches, a contrasting roof."""
    Wd, H = 86, 47
    P, E = Painter(Wd, H), Painter(Wd, H)
    g = H - 0.5
    cy = g - 8
    lo = PAINT[paint][2]
    body = P.pmask(pts=smooth([(2.4, 39), (2, 17), (3, 9), (5.6, 5.2), (10, 4.4), (50, 4.2), (55.4, 5.8), (62.6, 15.6), (74, 16.8), (80.6, 18.8), (83, 23), (83, 38), (81.4, 40.6), (4, 40.6)], 2))
    gfill(P, body, body_stops(paint))
    gfill(P, both(body, P.pmask(pts=[(0, 0), (58, 0), (58, 7.2), (0, 7.2)])), body_stops(roof))      # the roof in its own colour
    P.fill(both(body, P.pmask(pts=[(0, 35.6), (Wd, 35.6), (Wd, H), (0, H)])), C('#1c2030'))
    for x in (17, 67):
        arch(P, x, cy, 8, square=True)
    glass(P, tod, pts=smooth([(8, 9), (49, 8.6), (53.6, 9.8), (59.8, 16.6), (7.6, 17.2)], 1))
    for x in (27, 45.6):
        P.rect(x, 8.4, x + 2, 17.4, C('#12141c'))
    P.rect(7.4, 8.4, 10, 17.4, C('#12141c'))
    P.ell((36, 10.4, 41.6, 16.8), C('#1a2238', 170))
    for x in (28.6, 53.6):
        P.rect(x, 17.4, x + 0.5, 35.6, C(lo, 220))
    for x in (23, 48):
        P.rect(x, 20, x + 3.8, 21, C('#12141c'))
    P.line([(5, 25.4), (80, 24.6)], C('#ffffff', 80), 0.6)
    P.poly([(59.6, 14.8), (63.6, 15.4), (62, 18.6), (59.4, 18)], C('#12141c'))
    P.grr((9, 2.6, 52, 3.8), 0.5, DARK)                                                              # black roof bars
    for x in (11, 30, 49):
        P.rect(x, 3.4, x + 1.4, 5, C('#12141c'))
    for x in (17, 67):
        alloy(P, x, cy, 8)
    E.grr((78.4, 20, 82.6, 27), 1, [(0, C('#ffffff')), (1, C('#d8ecff'))])                           # a lamp like a bracket
    P_in = (79.6, 21.4, 82.8, 25.6)
    E.rect(*P_in, C('#2a3040'))
    E.grr((2, 17.4, 5, 27), 0.8, [(0, C('#ff7a6a')), (1, C('#d8202c'))])
    return finish(P, E, tod, 32, dict(top=43, deck=(8, 54), decks=[(8, 54, 43), (64, 83, 30)], lamps=[(81, 23, 'head'), (3, 22, 'tail')]))


def pickup(tod, paint='white', load=None):
    """A double-cab pickup: a low bed behind, the cab roof a step above it."""
    Wd, H = 102, 45
    up = 10 if load else 0
    P, E = Lifted(Wd, H, up), Lifted(Wd, H, up)
    g = H - 0.5
    cy = g - 8
    lo = PAINT[paint][2]
    body = P.pmask(pts=smooth([(2.4, 37.6), (2, 21.6), (2.8, 20), (37, 20), (38.6, 9), (41, 5.6), (67, 5.2), (72, 6.8), (79, 16.6), (91, 17.8), (97.6, 20), (100, 24.4), (100, 36.6), (98.4, 39.2), (4, 39.2)], 2))
    gfill(P, body, body_stops(paint))
    P.fill(both(body, P.pmask(pts=[(0, 35), (Wd, 35), (Wd, H), (0, H)])), C('#1c2030'))
    P.fill(both(body, P.pmask(pts=[(2, 20), (37.4, 20), (37.4, 22), (2, 22)])), C('#1c2030'))        # the bed's black rail
    for x in (19, 81):
        arch(P, x, cy, 8, square=True)
    glass(P, tod, pts=smooth([(43, 9), (66, 8.6), (70.8, 9.8), (76.8, 16.6), (42.4, 17.2)], 1))
    P.rect(57, 8.4, 58.8, 17.4, C('#12141c'))
    P.ell((62, 10.6, 67.6, 17), C('#1a2238', 170))
    for x in (40, 58.4, 77.4):
        P.rect(x, 17.4, x + 0.5, 35, C(lo, 220))
    for x in (52, 71):
        P.rect(x, 20, x + 3.8, 21, C('#12141c'))
    P.poly([(76.6, 14.8), (80.6, 15.4), (79, 18.6), (76.4, 18)], C('#12141c'))
    P.grr((38, 37, 76, 38.6), 0.6, CHROME)                                                           # the step bar
    P.line([(5, 27), (98, 26)], C('#ffffff', 80), 0.6)
    for x in (19, 81):
        alloy(P, x, cy, 8)
    bonnet = (80, 99, 28)
    decks = [(3, 37, 25), (40, 72, 40), bonnet]
    if load == 'gas':             # gas bottles for somebody's kitchen, standing in the bed
        for k in range(5):
            x = 6 + k * 6.2
            P.grr((x, 9, x + 5.4, 20.6), 2, [(0, C('#d8e4f4')), (0.5, C('#6a9ad8')), (1, C('#2a4a8c'))], horizontal=True)
            P.rect(x + 1.6, 6.6, x + 3.8, 9.4, C('#8a98b0'))
            P.rect(x, 12.4, x + 5.4, 13.2, C('#ffffff', 140))
        pass                      # the bed is still there under the bottles, but the game makes them hurt
    E.grr((95.4, 20.6, 99.6, 28), 1, [(0, C('#ffffff')), (1, C('#d8ecff'))])                         # the bracket lamp
    E.rect(96.8, 22, 99.8, 26.6, C('#2a3040'))
    E.grr((2, 22.4, 4.4, 30), 0.8, [(0, C('#ff7a6a')), (1, C('#d8202c'))])
    return finish(P, E, tod, 32, dict(top=40, deck=(40, 72), decks=decks, lamps=[(98, 24 + up, 'head'), (3, 26 + up, 'tail')]))


# ------------------------------------------------------------------ the motoboy

def motoboy(tod, paint='red'):
    """A delivery rider on a small motorbike. The box behind him is the smallest roof on the road."""
    Wd, H = 46, 40
    P, E = Painter(Wd, H), Painter(Wd, H)
    g = H - 0.5
    cy = g - 6
    hi, midc, lo = PAINT[paint]
    # the bike: mudguard, frame, engine, tank, forks
    P.line([(3, cy - 4), (9, cy - 9.4), (15, cy - 6)], C('#2a3040'), 1.6)
    P.line([(37, cy), (33.4, 20.4), (31.4, 17)], C('#c8d4e4'), 1.5)                       # the fork
    P.line([(9, cy), (20, cy - 2), (30, 24)], C('#2a3040'), 2.2)
    P.grr((16.6, 26.4, 26, 33.4), 2, [(0, C('#aab6c8')), (1, C('#4a5468'))])               # the engine
    P.line([(17, 33), (5, 33.6)], C('#8a94a8'), 1.6)                                       # the exhaust
    tank = P.pmask(pts=smooth([(22, 21.6), (26, 19.4), (31.4, 20), (32.6, 24), (23, 25)], 1))
    gfill(P, tank, [(0, C(hi)), (0.5, C(midc)), (1, C(lo))])
    P.rr((11, 21.4, 24, 24), 1.2, C('#1c2030'))                                            # the seat
    P.line([(30, 17.4), (33.4, 16)], C('#1c2030'), 1.4)                                    # the handlebar
    P.poly([(36, 30), (41.6, 28.4), (42.6, 30.6)], C(lo))                                  # front mudguard
    for x in (9, 37):
        wheel(P, x, cy, 6, hub=0.5)
    # the rider: jeans, jacket, an open-face helmet with a visor
    P.line([(19, 22), (25.4, 25), (23.4, 31.6)], C('#3a5a94'), 3.2)                        # the leg
    P.rr((21.4, 31, 26.6, 33.4), 1, C('#1c2030'))                                          # the boot
    body = P.pmask(pts=smooth([(15.4, 22.6), (16.6, 13), (20.4, 9.4), (25.6, 10.4), (26.4, 14), (23.4, 22.6)], 1))
    gfill(P, body, [(0, C('#5a6478')), (1, C('#262c3c'))])
    P.fill(both(body, P.pmask(pts=[(14, 15.6), (28, 14), (28, 16.4), (14, 18)])), C('#f4e860'))   # the reflective band
    P.line([(23.6, 12.4), (28.6, 17.2), (32, 16.6)], C('#4a5468'), 2.6)                    # the arm
    P.ell((30.6, 15, 33.6, 18), C('#e8b890'))
    P.gell((19.6, 1.4, 28.6, 10.4), [(0, C('#ffffff')), (0.5, C('#d8e0ee')), (1, C('#8a94a8'))])  # the helmet
    P.poly([(25, 4.6), (28.8, 5), (28.6, 8), (25.4, 8.6)], C('#1a2238'))
    P.line([(25.4, 4.4), (29.4, 4.8)], C('#1c2030'), 0.8)
    # the delivery box, with a pale lid to land on
    P.grr((1.4, 9, 17, 22.4), 1.2, [(0, C(hi)), (0.35, C(midc)), (1, C(lo))])
    P.rect(1.4, 9, 17, 11, C('#fffdf0'))
    P.ell((5.6, 12.6, 12.8, 19.8), C('#fffdf0'))                                           # somebody's pizzeria
    P.poly([(9.2, 13.6), (12, 18.4), (6.6, 18.4)], C(midc))
    P.rect(13.4, 22.4, 15.4, 25, C('#2a3040'))                                             # the rack it sits on
    E.gell((33.4, 17.4, 37, 21), [(0, C('#ffffff')), (1, C('#ffe890'))])
    E.rect(1, 23, 3, 25, C('#ff5a4a'))
    return finish(P, E, tod, 30, dict(top=31, deck=(1, 17), lamps=[(36, 19, 'head'), (2, 24, 'tail')]))


ALL = {'fusca': fusca, 'kombi': kombi, 'lorry': lorry, 'coach': coach, 'hatch': hatch, 'suv': suv, 'suv-box': suv_box, 'pickup': pickup, 'motoboy': motoboy}

if __name__ == '__main__':
    import sys
    rows = [[lambda t: hatch(t), lambda t: hatch(t, 'red'), lambda t: suv(t), lambda t: suv(t, 'white', 'box'), lambda t: suv(t, 'black', 'bikes')],
            [lambda t: suv_box(t), lambda t: suv_box(t, 'red', 'black'), lambda t: pickup(t), lambda t: pickup(t, 'silver', 'gas'), lambda t: fusca(t, 'yellow', False)],
            [lambda t: kombi(t, 'blue', 'mattress'), lambda t: lorry(t, 'navy', 'blue', 'red', 'DEVAGAR E SEMPRE', True), lambda t: coach(t, ('red', 'navy'), 'EXPRESSO')]]
    tod = sys.argv[2] if len(sys.argv) > 2 else 'dawn'
    sheet = Image.new('RGBA', (470, 300), (60, 110, 96, 255))
    y = 0
    for row in rows:
        x = 6
        hmax = 0
        made = [fn(tod)[0] for fn in row]
        hmax = max(m.height for m in made)
        for im in made:
            sheet.alpha_composite(im, (x, y + 6 + hmax - im.height))
            x += im.width + 6
        y += hmax + 8
    sheet.resize((sheet.width * 3, sheet.height * 3), Image.NEAREST).save(sys.argv[1])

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

LIGHT = {
    'night': dict(mul=(0.9, 0.86, 1.0), add=(0, 8, 24), rim=(214, 236, 255), k=0.6, glass=('#9cc4f0', '#2c4c8c', '#162650')),
    'dawn': dict(mul=(1.0, 0.9, 0.9), add=(16, 4, 12), rim=(255, 240, 190), k=0.5, glass=('#ffe4c8', '#8a7ab8', '#3a3470')),
}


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
        P.grad(bb[0] / SS, bb[1] / SS, bb[2] / SS, bb[3] / SS, stops, horizontal, mask=m)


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
    rgb[top] = rgb[top] * (1 - L['k']) + np.array(L['rim']) * L['k']
    a[..., :3] = rgb.clip(0, 255)
    im = Image.fromarray(a.astype(np.uint8), 'RGBA')
    if E is not None:
        em = pixels(E, colors=12)
        keep = Image.fromarray((np.array(em.getchannel('A')) * solid).astype(np.uint8))
        em.putalpha(keep)
        im.alpha_composite(em)
    return pop(im), info or {}


# ------------------------------------------------------------------ the blue Fusca

def fusca(tod, paint=('#b8ecff', '#56aee8', '#2a64ac')):
    """A sky blue Fusca with a surfboard on the roof: somebody else is off to the beach."""
    Wd, H = 74, 38
    P, E = Painter(Wd, H), Painter(Wd, H)
    g = H - 0.5
    cy = g - 6.5
    hi, midc, lo = paint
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
    return finish(P, E, tod, 28, dict(top=36, lamps=[(68, 22, 'head'), (4, 24, 'tail')]))


# ------------------------------------------------------------------ the Kombi

def kombi(tod):
    """A red and white Kombi, the beach umbrella strapped to the roof."""
    Wd, H = 82, 47
    P, E = Painter(Wd, H), Painter(Wd, H)
    g = H - 0.5
    cy = g - 6.5
    body = P.pmask(pts=smooth([(2, 41), (2, 10), (4, 6.5), (10, 5), (64, 5), (71, 7.2), (76.4, 17), (78, 27), (78, 38.5), (76.4, 41)], 2))
    gfill(P, body, [(0, C('#ffffff')), (0.45, C('#f4f0e4')), (1, C('#d0c8c0'))])
    low = both(body, P.pmask(pts=[(0, 24), (Wd, 24), (Wd, H), (0, H)]))
    gfill(P, low, ramp3('#ff8a70', '#e2453a', '#9a1c2c'))
    P.fill(both(body, P.pmask(pts=[(0, 23.2), (Wd, 23.2), (Wd, 24.4), (0, 24.4)])), C('#fff8e8'))
    P.fill(both(body, P.pmask(pts=[(0, 36.5), (Wd, 36.5), (Wd, H), (0, H)])), C('#6a1020', 150))
    for x0 in (6, 20, 34):
        glass(P, tod, rrect=(x0, 9, x0 + 11.6, 20.4), radius=1.6)
    glass(P, tod, rrect=(49, 9, 60.4, 20.4), radius=1.6)
    glass(P, tod, pts=smooth([(63, 9), (69.6, 9.8), (74.6, 20), (63, 20.6)], 1))
    P.ell((52, 12.4, 56.6, 17.6), C('#1a2238', 200))
    P.rect(51, 17.4, 58, 20.4, C('#1a2238', 200))
    for x in (33, 47.4, 61.6):
        P.rect(x, 8, x + 0.5, 40, C('#a8a098', 190))
    for k in range(4):
        P.rect(5, 27 + k * 1.6, 11, 27.7 + k * 1.6, C('#7a1424'))
    P.grr((51, 26.4, 54.4, 27.6), 0.5, CHROME)
    P.grr((0.6, 34, 4, 37.4), 1, CHROME)
    P.grr((76, 34.4, 80.6, 38), 1, CHROME)
    for x in (16, 62):
        P.ell((x - 8, cy - 8, x + 8, cy + 6), C('#0c1020'))
        wheel(P, x, cy, 6.5, hub=0.62)
    # the rack, and a striped beach umbrella lying on it
    P.rect(10, 3.6, 62, 4.6, C('#3a4258'))
    for x in (12, 36, 60):
        P.rect(x, 3.6, x + 1, 5.6, C('#3a4258'))
    P.grr((8, 0.6, 56, 3.8), 1.5, [(0, C('#fffdf0')), (1, C('#e0d4b0'))])
    for k in range(6):
        P.rect(11 + k * 8, 0.6, 15 + k * 8, 3.8, C('#f0b020'))
    P.rect(56, 1.7, 64, 2.6, C('#c8d0e0'))
    E.gell((74.6, 26.6, 78.4, 31), [(0, C('#ffffff')), (1, C('#ffe890'))])
    E.grr((1.6, 29, 3.4, 34), 0.8, [(0, C('#ff7a6a')), (1, C('#d8202c'))])
    return finish(P, E, tod, 28, dict(top=46, lamps=[(77, 29, 'head'), (2, 31, 'tail')]))


# ------------------------------------------------------------------ the lorry with the wooden body

def lorry(tod):
    """An old long-nosed lorry: a painted wooden body with its filetes, the load under an orange tarpaulin."""
    Wd, H = 154, 84
    P, E = Painter(Wd, H), Painter(Wd, H)
    g = H - 0.5
    cy = g - 9
    P.grad(6, 62, 142, 66.5, DARK)                                           # chassis
    P.grr((62, 63, 86, 74), 3, [(0, C('#f4f8ff')), (0.5, C('#9aa8bc')), (1, C('#4a5468'))])   # fuel tank
    for x in (64, 84):
        P.rect(x, 62, x + 1.2, 74.6, C('#2a3040'))
    P.rect(12, 62, 13.6, 78, C('#141824'))                                   # mud flap
    # the load, under its tarpaulin
    tarp = P.pmask(pts=smooth([(5, 40), (5.4, 9), (8, 4.6), (12, 3.5), (93, 3.5), (97, 4.6), (99.6, 9), (100, 40)], 2))
    gfill(P, tarp, [(0, C('#ffe2a8')), (0.1, C('#ffb45a')), (0.5, C('#f08a30')), (1, C('#b4541c'))])
    for x in (20, 36, 52, 68, 84):                                           # folds, and the ropes over them
        P.fill(both(tarp, P.pmask(pts=[(x, 6), (x + 2.4, 6), (x + 1.4, 40), (x - 1, 40)])), C('#a84a18', 110))
        P.fill(both(tarp, P.pmask(pts=[(x + 2.4, 6), (x + 3.6, 6), (x + 2.4, 40), (x + 1.4, 40)])), C('#ffd088', 120))
    for x in (12, 28, 44, 60, 76, 92):
        P.line([(x, 4), (x - 0.4, 40)], C('#fff0c8', 230), 0.7)
    P.fill(both(tarp, P.pmask(pts=[(0, 3), (Wd, 3), (Wd, 5.6), (0, 5.6)])), C('#fff6d8'))
    # the wooden body: four planks, iron straps, filetes
    P.grad(4, 38, 101, 59, ramp3('#e88a50', '#c05a30', '#7a2c20'))
    for k in range(4):
        y = 38 + k * 5.25
        P.rect(4, y, 101, y + 0.7, C('#ffc890', 150))
        P.rect(4, y + 4.5, 101, y + 5.25, C('#4a1810', 170))
    P.grad(4, 43.25, 101, 53.75, [(0, C('#2f9a6c')), (1, C('#1c6a50'))])    # the painted band
    P.rect(4, 43.25, 101, 44, C('#ffe27a'))
    P.rect(4, 53, 101, 53.75, C('#ffe27a'))
    for x in (11, 91):                                                       # a diamond at each end
        P.poly([(x - 4, 48.5), (x, 45.2), (x + 4, 48.5), (x, 51.8)], C('#ffe27a'))
        P.poly([(x - 2, 48.5), (x, 46.8), (x + 2, 48.5), (x, 50.2)], C('#e8453a'))
    for x in (4, 20, 36.5, 52.5, 68.5, 84.5, 99):
        P.rect(x, 36.5, x + 1.8, 60, C('#1a1420'))
    P.grad(3, 58.5, 102, 62.5, [(0, C('#5a3020')), (1, C('#2a1410'))])
    # the cab and the long nose
    green = ramp3('#8af0b8', '#2fa878', '#14684c')
    cab = P.pmask(pts=smooth([(104, 63), (104, 30), (106, 26.4), (110, 24.6), (122, 24.6), (126, 26.6), (130.6, 41), (131, 63)], 2))
    gfill(P, cab, green)
    P.fill(both(cab, P.pmask(pts=[(104, 24), (131, 24), (131, 26.4), (104, 26.4)])), C('#e0fff0', 210))
    nose = P.pmask(pts=smooth([(129, 63), (129, 41.6), (134, 40.4), (146, 41.2), (151, 44), (152.6, 50), (152.6, 63)], 2))
    gfill(P, nose, green)
    P.fill(both(nose, P.pmask(pts=[(129, 40), (152, 40), (152, 42.2), (129, 42.2)])), C('#e0fff0', 210))
    for k in range(4):                                                       # louvres along the bonnet
        P.rect(135 + k * 3, 45, 136 + k * 3, 50, C('#14684c'))
    glass(P, tod, pts=smooth([(108, 28.4), (122.6, 28.4), (125.4, 30.4), (128.6, 40.6), (108, 40.6)], 1))
    P.ell((115, 31.4, 120.6, 37.6), C('#1a2238', 200))
    P.rect(113.6, 37.4, 122.4, 40.6, C('#1a2238', 200))
    P.rect(104, 51, 153, 52.4, C('#fff4d0'))
    P.rect(117, 41.4, 117.6, 62, C('#14684c'))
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
    im, info = finish(P, E, tod, 40, dict(top=80, deck=(5, 100), lamps=[(149, 53, 'head'), (3, 57, 'tail')]))
    text(im, 53, 46, 'PÉ NA ESTRADA', (255, 238, 150, 255), center=True)
    return im, info


# ------------------------------------------------------------------ the coach

def coach(tod):
    """The overnight coach to the coast. At night its windows are lit and most of the curtains are drawn."""
    Wd, H = 180, 84
    P, E = Painter(Wd, H), Painter(Wd, H)
    g = H - 0.5
    cy = g - 9
    body = P.pmask(pts=smooth([(2, 71), (2, 8), (5, 4.2), (10, 3.5), (150, 3.5), (160, 5), (168, 26), (174.6, 44), (175.4, 66), (173, 71)], 2))
    gfill(P, body, [(0, C('#ffffff')), (0.08, C('#f0f4fa')), (0.6, C('#dce4f0')), (1, C('#a8b4c8'))])
    P.fill(both(body, P.pmask(pts=[(0, 40), (60, 40), (118, 58), (Wd, 58), (Wd, 64), (112, 64), (56, 46), (0, 46)])), C('#17a59a'))
    P.fill(both(body, P.pmask(pts=[(0, 47.5), (54, 47.5), (110, 65.5), (Wd, 65.5), (Wd, 69), (106, 69), (50, 51), (0, 51)])), C('#f4b81c'))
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
    text(im, 12, 34, 'LITORAL', (20, 60, 120, 255), name='arcade')
    return im, info


ALL = {'fusca': fusca, 'kombi': kombi, 'lorry': lorry, 'coach': coach}

if __name__ == '__main__':
    import sys
    sheet = Image.new('RGBA', (480, 200), (60, 110, 96, 255))
    for row, tod in enumerate(('night', 'dawn')):
        x = 6
        for fn in ALL.values():
            im, info = fn(tod)
            sheet.alpha_composite(im, (x, row * 100 + 94 - im.height))
            x += im.width + 4
    sheet.resize((sheet.width * 3, sheet.height * 3), Image.NEAREST).save(sys.argv[1])

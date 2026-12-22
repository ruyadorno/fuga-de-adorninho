"""The boss of Scenario 2: the same boss, now at the wheel of the company lorry.

It wears the colours of the company helicopter: white, a red line, navy below. He leans out
of the cab window to throw things back down the road. The way to beat him is the chrome
exhaust stack behind the cab. Its cap is pale and flat, like everything that can be stood on.

Like vehicles.py, each function takes the time of day and returns (image, info), and the
image's bottom row is the road.
"""
import math
import os

import numpy as np
from PIL import Image, ImageDraw

from paint import C, Painter, pixels, pop, ramp3, text
from vehicles import CHROME, DARK, LIGHT, Lifted, both, finish, gfill, glass, smooth, wheel

HERE = os.path.dirname(os.path.abspath(__file__))
RED = ramp3('#ff8a70', '#e2332c', '#98142c')
NAVY = ramp3('#4a5788', '#262e4a', '#10141f')
BOX_TOP = 80      # the roof of the box, above the road
CAP_TOP = 104     # the cap of the exhaust stack: higher than the roof of a coach in the far lane beside it
CAP_X = (92, 106)
UP = 14           # rows above the cab's roof line, for the stack
CAB_TOP = 75      # the cab roof, under the air horns
WINDOW = (109, 23, 133, 47)   # the cab window he leans out of, in picture pixels


def bust():
    """The boss, head and shoulders, looking back down the road. Kept in the cache: he takes a while to model."""
    path = os.path.join(HERE, '.cache', 'boss-figure.png')
    if os.path.exists(path):
        fig = Image.open(path).convert('RGBA')
    else:
        import boss
        fig = boss.boss_figure()
        os.makedirs(os.path.dirname(path), exist_ok=True)
        fig.save(path)
    im = fig.transpose(Image.FLIP_LEFT_RIGHT)
    a = np.array(im)
    ys, xs = np.nonzero(a[..., 3])
    top = ys.min()
    cols = np.nonzero(a[top:top + 30, :, 3].any(axis=0))[0]
    return im.crop((cols.min(), top, cols.max() + 1, top + 30))


def sooty(im):
    """After the exhaust goes off in his face: black all over, and two white eyes."""
    a = np.array(im).astype(float)
    rgb = a[..., :3]
    bright = (rgb.min(axis=2) > 225)[..., None]
    a[..., :3] = np.where(bright, rgb, rgb * 0.3 + np.array([30, 26, 34]) * 0.7)
    for x, y in ((2, 13), (2, 14), (8, 13), (8, 14), (9, 13)):   # the whites of his eyes
        a[y, x, :3] = 255
    return Image.fromarray(a.astype(np.uint8), 'RGBA')


SUIT = (C('#262e4a'), C('#353f66'), C('#4a5788'))   # his jacket, as on his shoulders: shade, cloth, light
SKIN = (C('#c0604a'), C('#f2a888'), C('#ffe4d0'))
# His near arm in each picture, in picture pixels: shoulder, elbow, wrist. The hand goes on past the wrist.
ARMS = {
    'drive': [(127, 58), (121, 63.5), (112.5, 62)],     # resting along the sill of the window
    'throw': [(127, 58), (132.5, 45.5), (126, 31.5)],   # up over his head: it has just left his hand
    'hit': [(122, 58), (112, 54.5), (104, 47)],         # flung wide
}


def _limb(P, a, b, wa, wb, col, shift=(0.0, 0.0)):
    """A tapered piece of arm from a to b, round at both ends."""
    (ax, ay), (bx, by) = a, b
    ax, ay, bx, by = ax + shift[0], ay + shift[1], bx + shift[0], by + shift[1]
    n = math.hypot(bx - ax, by - ay) or 1.0
    nx, ny = -(by - ay) / n, (bx - ax) / n
    P.poly([(ax + nx * wa / 2, ay + ny * wa / 2), (bx + nx * wb / 2, by + ny * wb / 2), (bx - nx * wb / 2, by - ny * wb / 2), (ax - nx * wa / 2, ay - ny * wa / 2)], col)
    P.ell((ax - wa / 2, ay - wa / 2, ax + wa / 2, ay + wa / 2), col)
    P.ell((bx - wb / 2, by - wb / 2, bx + wb / 2, by + wb / 2), col)


def arm(state, w, h):
    """His near arm out of the window, on a picture of its own the size of the lorry's: sleeve, cuff and hand, lit from above like the rest of him."""
    P = Painter(w, h)
    s, e, wr = ARMS[state]
    n = math.hypot(wr[0] - e[0], wr[1] - e[1]) or 1.0
    ux, uy = (wr[0] - e[0]) / n, (wr[1] - e[1]) / n
    # the sleeve: shade all over, then the cloth and a line of light, each a little further up and to the left
    for col, grow, shift in ((SUIT[0], 0.0, (0.0, 0.0)), (SUIT[1], -1.5, (-0.35, -0.45)), (SUIT[2], -4.2, (-0.9, -1.0))):
        _limb(P, s, e, 7.4 + grow, 6.4 + grow, col, shift)
        _limb(P, e, wr, 6.4 + grow, 5.2 + grow, col, shift)
    # a white cuff across the wrist
    cuff = (wr[0] + ux * 0.6, wr[1] + uy * 0.6)
    _limb(P, (cuff[0] - ux * 0.9, cuff[1] - uy * 0.9), (cuff[0] + ux * 0.9, cuff[1] + uy * 0.9), 5.6, 5.6, C('#c8d0e4'))
    _limb(P, (cuff[0] - ux * 0.9, cuff[1] - uy * 0.9), (cuff[0] + ux * 0.9, cuff[1] + uy * 0.9), 4.0, 4.0, C('#ffffff'), (-0.3, -0.4))
    # the hand: a palm and a thumb, open except on the sill
    hx, hy = wr[0] + ux * 4.2, wr[1] + uy * 4.2
    P.ell((hx - 3.5, hy - 3.5, hx + 3.5, hy + 3.5), SKIN[0])
    P.ell((hx - 3.3, hy - 3.5, hx + 2.7, hy + 2.5), SKIN[1])
    P.ell((hx - 2.8, hy - 3.1, hx + 0.8, hy + 0.3), SKIN[2])
    if state != 'drive':   # fingers spread, the way he let go
        for da in (-0.5, 0.0, 0.5):
            ca, sa = math.cos(da), math.sin(da)
            fx, fy = ux * ca - uy * sa, ux * sa + uy * ca
            P.line([(hx + fx * 2.4, hy + fy * 2.4), (hx + fx * 5.2, hy + fy * 5.2)], SKIN[1], 1.7)
            P.line([(hx + fx * 2.4 - 0.3, hy + fy * 2.4 - 0.3), (hx + fx * 4.8 - 0.3, hy + fy * 4.8 - 0.3)], SKIN[2], 0.8)
    return pop(pixels(P, colors=14), ink=(22, 16, 34))


def shoulders(b):
    """The bust is cut from a whole figure: what is left of its hands along the bottom goes back to jacket."""
    a = np.array(b)
    rows = a[-3:]
    skin = (rows[..., 3] > 0) & (rows[..., 0] > 180) & (rows[..., 2] < 225)
    rows[skin] = SUIT[1]
    a[-3:] = rows
    return Image.fromarray(a, 'RGBA')


def boss_truck(tod, state='throw'):
    Wd, H = 158, 94
    P, E = Lifted(Wd, H, UP), Lifted(Wd, H, UP)
    g = H - 0.5
    cy = g - 9
    top = g - BOX_TOP
    P.grad(4, 72, 146, 76.6, DARK)                                           # chassis
    P.grr((64, 73, 90, 85), 3, [(0, C('#f4f8ff')), (0.5, C('#9aa8bc')), (1, C('#4a5468'))])
    for x in (67, 86):
        P.rect(x, 72.6, x + 1.2, 85.4, C('#2a3040'))
    P.rect(10, 72, 11.6, 88, C('#141824'))
    P.grr((0.6, 76, 8, 79), 0.6, DARK)                                       # the bar under the tail
    # the box
    P.grad(2, top, 94, 72, [(0, C('#ffffff')), (0.45, C('#eef2f8')), (1, C('#aab6cc'))])
    for k in range(1, 12):
        P.rect(2 + k * 7.66, top + 3, 2.5 + k * 7.66, 69, C('#8a98b4', 120))
        P.rect(2.5 + k * 7.66, top + 3, 3 + k * 7.66, 69, C('#ffffff', 150))
    P.grad(2, 50, 94, 56, RED)
    P.rect(2, 57.4, 94, 58.8, C('#262e4a'))
    P.grad(2, 68.6, 94, 72.4, STEEL_RAIL)
    for x in (2, 91.4):
        P.grad(x, top, x + 2.6, 72, [(0, C('#f4f8ff')), (1, C('#7a88a4'))], horizontal=True)
    P.rect(2, top, 94, top + 2.6, C('#ffffff'))
    for y in (26, 46, 62):                                                   # the hinges of the back doors
        P.rect(0.8, y, 3.4, y + 2.4, C('#4a5468'))
    # the exhaust stack: the way to hurt him
    cap = g - CAP_TOP
    P.grad(96, cap + 2, 102, 76, CHROME, horizontal=True)
    P.rect(97, cap + 2, 98, 76, C('#ffffff'))
    for y in (22, 30):                                                       # the clamps that hold it to the box
        P.rect(94, y, 103, y + 1.6, C('#4a5468'))
    for y in (-2, 6):                                                        # heat rings up the bare pipe
        P.rect(95.4, y, 102.6, y + 1, C('#6a7890'))
    P.grr((94.6, 36, 103.4, 66), 1.4, [(0, C('#7a849c')), (0.35, C('#3a4258')), (1, C('#1c2234'))], horizontal=True)
    for k in range(7):
        for x in (96.4, 99, 101.4):
            P.rect(x, 38.4 + k * 3.8, x + 1, 39.8 + k * 3.8, C('#0c1020'))
    P.grr((CAP_X[0], cap, CAP_X[1], cap + 3), 0.8, [(0, C('#ffffff')), (1, C('#ffe9b0'))])
    P.rect(CAP_X[0], cap + 2.6, CAP_X[1], cap + 3.6, C('#8a5a2a', 190))
    # the cab
    cab = P.pmask(pts=smooth([(104, 75), (104, 24), (106, 20), (110, 18.4), (140, 18.4), (145, 20.6), (149.8, 40), (151.4, 56), (151.4, 72), (149.4, 75)], 2))
    gfill(P, cab, [(0, C('#ffffff')), (0.5, C('#eef2f8')), (1, C('#b4c0d4'))])
    P.fill(both(cab, P.pmask(pts=[(0, 50), (Wd, 50), (Wd, 56), (0, 56)])), C('#e2332c'))
    P.fill(both(cab, P.pmask(pts=[(0, 50), (Wd, 50), (Wd, 51.2), (0, 51.2)])), C('#ff8a70'))
    P.fill(both(cab, P.pmask(pts=[(0, 57.4), (Wd, 57.4), (Wd, 58.8), (0, 58.8)])), C('#262e4a'))
    gfill(P, both(cab, P.pmask(pts=[(0, 63), (Wd, 63), (Wd, H), (0, H)])), NAVY)
    P.rect(106.4, 21, 107, 63, C('#8a98b4'))
    P.rect(134.6, 21, 135.2, 63, C('#8a98b4'))
    P.grr((WINDOW[0], WINDOW[1], WINDOW[2], WINDOW[3]), 2, [(0, C('#2a3350')), (1, C('#141a2c'))])   # the window, wound down
    glass(P, tod, pts=smooth([(137, 23), (143, 24), (148, 44.6), (137, 47)], 1))
    P.poly([(139, 18.4), (146.6, 20.6), (150.6, 27), (148.6, 27.6), (144, 22.6), (139, 21.4)], C('#1c2234'))   # sun visor
    P.grr((110, 48, 114.4, 49.2), 0.5, CHROME)
    P.line([(147, 30), (153.6, 28.6)], C('#2a3040'), 1.1)
    P.grr((152.4, 25, 155.4, 37), 1, DARK)                                   # mirror
    horn = smooth([(112, 14.6), (127, 13.8), (133, 11.4), (133, 18.8), (127, 16.6), (112, 16.6)], 1)   # air horns on the roof
    gfill(P, P.pmask(pts=horn), CHROME)
    P.rect(116, 16.4, 117.4, 18.6, C('#4a5468'))
    P.rect(125, 16.4, 126.4, 18.6, C('#4a5468'))
    P.grr((106, 75, 128, 78), 1, DARK)                                       # the step
    P.grr((141, 70.4, 155.6, 77.4), 1.5, CHROME)                             # bumper
    P.ell((122, cy - 11.4, 146, cy + 11.4), C('#0c1020'))
    for x in (28, 50):
        P.line([(x - 11, cy - 3), (x - 9, cy - 9.6), (x, cy - 12), (x + 9, cy - 9.6), (x + 11, cy - 3)], C('#1c2234'), 1.6)
    for x in (28, 50, 134):
        wheel(P, x, cy, 9)
    E.grr((147.6, 62.4, 151.6, 67.6), 1, [(0, C('#ffffff')), (1, C('#ffe890'))])
    E.rect(0.8, 66, 2.6, 71, C('#e2332c'))
    for x in (112, 124, 136):
        E.rect(x, 18.6, x + 2.4, 19.8, C('#ffb030'))
    # What can be stood on: the box, the cap of the stack (a little wider than it looks, to be fair), the cab roof.
    decks = [(2, 94, BOX_TOP), (CAP_X[0] - 3, CAP_X[1] + 3, CAP_TOP), (100, 145, CAB_TOP)]
    im, info = finish(P, E, tod, 44, dict(top=BOX_TOP, deck=(2, 94), decks=decks, cap=(CAP_X[0], CAP_X[1], CAP_TOP), lamps=[(151, 65 + UP, 'head'), (1, 68 + UP, 'tail')]))
    text(im, 48, int(top) + 9 + UP, 'EXPRESSO', (38, 46, 74, 255), center=True)
    text(im, 48, int(top) + 18 + UP, 'HORA EXTRA', (226, 51, 44, 255), name='arcade', center=True)
    # the boss, leaning out
    b = shoulders(bust())
    if state == 'hit':
        b = sooty(b)
    im.alpha_composite(b, (WINDOW[0] + 1, WINDOW[3] - b.height + 1 + UP))
    im.alpha_composite(arm(state, im.width, im.height))
    return im, info


STEEL_RAIL = [(0, C('#f4f8ff')), (0.5, C('#9aa8bc')), (1, C('#4a5468'))]


# ------------------------------------------------------------------ what he throws, and what comes back

def tyre(k=0):
    """A spare tyre. It bounces along the roofs: jump it."""
    P = Painter(18, 18)
    P.ell((1, 1, 17, 17), C('#1a1a24'))
    P.gell((2, 2, 16, 16), [(0, C('#5a5a6c')), (1, C('#22222c'))])
    for i in range(8):
        a = math.radians(i * 45 + k * 22.5)
        P.line([(9 + math.cos(a) * 6, 9 + math.sin(a) * 6), (9 + math.cos(a) * 7.6, 9 + math.sin(a) * 7.6)], C('#0c0c14'), 1.2)
    P.gell((5, 5, 13, 13), [(0, C('#f8faff')), (0.5, C('#a4b0c4')), (1, C('#566076'))])
    P.ell((7.4, 7.4, 10.6, 10.6), C('#2a3040'))
    P.ell((3.4, 3, 8, 6.4), C('#ffffff', 90))
    return pop(pixels(P, colors=10))


def spanner():
    """A wheel spanner, thrown flat and fast at head height: duck it."""
    P = Painter(20, 12)
    P.line([(4, 8.6), (15, 3.6)], C('#8a98b0'), 2.6)
    P.line([(4, 8), (15, 3)], C('#eef2f8'), 1.0)
    P.gell((0.8, 5.6, 7.2, 11.6), STEEL_RAIL)
    P.ell((2.4, 7.4, 5.4, 10.2), C('#2a3040'))
    P.gell((13, 0.6, 19, 6.4), STEEL_RAIL)
    P.erase(P.pmask(pts=[(16.4, 1.4), (20, 0), (20, 4.4), (17.4, 4.6)]))
    return pop(pixels(P, colors=8))


def puff(size=10, soot=False):
    """Exhaust smoke. With soot: the black cloud that comes out of the cab when the stack is stamped on."""
    P = Painter(size * 2 + 4, size * 2 + 4)
    c = size + 2
    cols = ('#2a2630', '#4a4654', '#7a7488') if soot else ('#7a8498', '#aab4c8', '#e0e8f4')
    for i, (dx, dy, r) in enumerate(((-0.45, 0.2, 0.6), (0.4, 0.3, 0.55), (0, -0.35, 0.62), (-0.1, 0.1, 0.7), (0.5, -0.2, 0.42), (-0.55, -0.3, 0.4))):
        x, y, rad = c + dx * size, c + dy * size, r * size
        P.ell((x - rad, y - rad, x + rad, y + rad), C(cols[0]))
        P.ell((x - rad * 0.8 - 0.6, y - rad * 0.85 - 0.6, x + rad * 0.7 - 0.6, y + rad * 0.6 - 0.6), C(cols[1]))
        if i % 2 == 0:
            P.ell((x - rad * 0.55 - 1, y - rad * 0.7 - 1, x + rad * 0.2 - 1, y - 1), C(cols[2]))
    return pixels(P, colors=6)


def star(col='#ffe27a'):
    P = Painter(9, 9)
    pts = []
    for i in range(10):
        a = math.radians(i * 36 - 90)
        r = 4.2 if i % 2 == 0 else 1.8
        pts.append((4.5 + math.cos(a) * r, 4.5 + math.sin(a) * r))
    P.poly(pts, C(col))
    return pop(pixels(P, colors=3))


if __name__ == '__main__':
    import sys
    sheet = Image.new('RGBA', (360, 200), (60, 110, 96, 255))
    for row, (tod, st) in enumerate((('dawn', 'throw'), ('dawn', 'hit'))):
        im, info = boss_truck(tod, st)
        sheet.alpha_composite(im, (4 + row * 170, 108 - im.height))
    x = 4
    for im in (tyre(0), tyre(1), spanner(), puff(8), puff(12), puff(13, True), star()):
        sheet.alpha_composite(im, (x, 110))
        x += im.width + 4
    im, _ = boss_truck('night')
    sheet.alpha_composite(im, (190, 196 - im.height))
    sheet.resize((sheet.width * 3, sheet.height * 3), Image.NEAREST).save(sys.argv[1])

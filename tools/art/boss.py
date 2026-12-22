"""The boss of Scenario 1 and his helicopter.

The helicopter is modelled and lit like the characters (sdf.py), so it sits in the same
world as Adorninho. The boss is the same figure as everyone in the office, in a dark
suit, grey hair combed back, heavy brows and a moustache. He shows through the cockpit glass.

Every function returns (image, dx, dy) from the thing's anchor, like objects.py.
The helicopter's anchor is the winch under its belly.
"""
import math

import numpy as np
from PIL import Image

from paint import C, Painter, pixels, pop, ramp3
from sdf import Scene, finish

STEEL = ramp3('#eef2f8', '#aab6c8', '#66728a')

BOSS_LOOK = dict(
    mats={
        'skin': ['#8a3a30', '#c0604a', '#e08a68', '#f2a888', '#ffc8a8', '#ffe4d0'],   # red in the face
        'blush': ['#e0604a', '#ea7058'],
        'hair': ['#5a5a6c', '#7a7a8e', '#9a9aae', '#b8b8ca', '#d6d6e4', '#f4f4fc'],
        'shirt': ['#10141f', '#1a2033', '#262e4a', '#353f66', '#4a5788'],             # the jacket
    },
    hair='slick', brows='angry', moustache=True, face='grit',
    near_arm=(50, 95), far_arm=(40, 90),
)

# The helicopter, in model units (one unit is one pixel). Nose to the left.
HW, HH = 116, 66      # sprite size
HX0, HY0 = -40, -27   # the model window's left and bottom
WINCH = (-2, -19)     # where the cable leaves, in model units


def boss_figure():
    """The boss, whole, facing right as the model is built. 64 by 64."""
    import adorninho as A
    return A.sprite('office', dict(BOSS_LOOK))


def boss_bust():
    """Head and shoulders, turned to face the way the helicopter flies (left)."""
    im = boss_figure().transpose(Image.FLIP_LEFT_RIGHT)
    a = np.array(im)
    ys, xs = np.nonzero(a[..., 3])
    top = ys.min()
    cols = np.nonzero(a[top:top + 30, :, 3].any(axis=0))[0]
    return im.crop((cols.min(), top, cols.max() + 1, top + 30))


def _heli_scene():
    S = Scene()
    S.mat('body', ['#6a6880', '#9a98b0', '#c4c2d6', '#e6e4f0', '#ffffff'], spec=0.8, gamma=0.95, outline='#2a2840')
    S.mat('belly', ['#10141f', '#1a2033', '#262e4a', '#353f66'], gamma=1.1, outline='#080a12')
    S.mat('trim', ['#6b0d1d', '#a31823', '#d7332c', '#f25f45', '#ff9a78'], gamma=0.95, outline='#40060f')
    S.mat('glass', ['#16305a', '#22508a', '#3a7ab8', '#6ab0e0', '#b8e8ff'], spec=1.0, gamma=1.0, outline='#0c1830')
    S.mat('steel', ['#2e3448', '#5a6480', '#96a2ba', '#d8e0ee', '#ffffff'], spec=1.0, outline='#1a1e2c')
    # cabin, engine cowl and tail boom, blended into one hull
    S.ell((-10, 2, 0), (25, 17, 14), 0, 'body', 'hull', 4)
    S.ell((8, 14, 0), (17, 7, 9), 0, 'body', 'hull', 5)
    S.cone((10, 5, 0), (58, 11, 0), 8, 2.4, 'body', 'hull', 5)
    # tail: a fin up, a small one down, and the rotor's hub
    S.cone((55, 11, 0), (64, 28, 0), 3.2, 2.0, 'trim', 'fin', 1.5)
    S.cone((56, 10, 0), (60, 2, 0), 2.6, 1.4, 'trim', 'fin', 1.5)
    S.sphere((61, 16, 3.5), 2.4, 'steel')
    # rotor mast and hub
    S.cone((4, 19, 0), (4, 28, 0), 2.6, 1.8, 'steel', 'mast', 0.5)
    S.ell((4, 29, 0), (4.5, 2.2, 4.5), 0, 'steel', 'mast', 0.5)
    # skids: two struts each side and a tube that curls up at the front
    for z in (9, -9):
        for x in (-20, 6):
            S.cone((x, -12, z * 0.7), (x - 2, -22, z), 1.3, 1.2, 'steel')
        S.cone((-30, -22.5, z), (16, -22.5, z), 1.6, 1.6, 'steel', 'skid%d' % z, 0.6)
        S.cone((-30, -22.5, z), (-35, -18, z), 1.6, 1.3, 'steel', 'skid%d' % z, 0.6)
    # the winch under the belly
    S.cone((WINCH[0], -13, 0), (WINCH[0], -18, 0), 4.0, 3.0, 'steel', 'winch', 0.5)
    return S


def _heli_paint(p, mat, names):
    """Paint on the hull: glass over the nose, a red line along the side, a dark belly."""
    body, glass, trim, belly = (names.index(n) for n in ('body', 'glass', 'trim', 'belly'))
    x, y = p[..., 0], p[..., 1]
    m = mat.copy()
    hull = mat == body
    in_glass = hull & (x < -4) & (y > -4.5) & (((x + 17) / 20.5) ** 2 + ((y - 3.5) / 14) ** 2 < 1)
    m = np.where(in_glass, glass, m)
    m = np.where(hull & ~in_glass & (y < -1.5) & (y > -5) & (x < 40), trim, m)
    m = np.where(hull & (y <= -5) & (x < 30), belly, m)
    m = np.where(hull & ~in_glass & (x >= -4) & (x < -2) & (y > -4.5) & (y < 16.5), belly, m)   # the door post
    m = np.where(hull & ((x - 6) ** 2 + (y - 4.5) ** 2 < 17), glass, m)                         # a porthole for the passengers he never takes
    m = np.where(hull & (((x - 16) / 5.5) ** 2 + ((y - 15.5) / 2.2) ** 2 < 1), belly, m)         # the engine's air intake
    return m


def heli_body():
    """The company helicopter with the boss at the controls."""
    S = _heli_scene()
    out, matpx, dpx = S.render(HW, HH, HX0, HY0, ss=4, overrides=_heli_paint)
    im = finish(S, out, matpx, dpx)
    glass = (matpx == S.matnames.index('glass')) & (np.arange(HW)[None, :] < -4 - HX0)   # the cockpit, not the porthole

    # The boss, seen through the glass: he only shows where there is glass.
    bust = boss_bust()
    layer = Image.new('RGBA', im.size, (0, 0, 0, 0))
    gx = np.nonzero(glass.any(axis=0))[0]
    gy = np.nonzero(glass.any(axis=1))[0]
    bx = int(round(gx.min() + (gx.max() + 1 - gx.min() - bust.width) * 0.6))
    by = int(gy.min()) - 1
    layer.alpha_composite(bust, (bx, by))
    a, b = np.array(im), np.array(layer)
    inside = glass & (b[..., 3] > 0)
    a[inside, :3] = (b[inside, :3] * 0.88 + np.array([120, 180, 230]) * 0.12).astype(np.uint8)
    # glints across the glass, over him too
    ys, xs = np.nonzero(glass)
    for x, y in zip(xs, ys):
        d = (x - gx.min()) + (y - gy.min())
        if d in (7, 8) or d == 12:
            a[y, x, :3] = (a[y, x, :3] * 0.6 + np.array([255, 255, 255]) * 0.4).astype(np.uint8)
    im = pop(Image.fromarray(a, 'RGBA'))
    return im, HX0 - WINCH[0], -(HH + HY0 - WINCH[1])


def heli_rotor(k):
    """The main rotor as a blur, in two widths that alternate. Same anchor as the body."""
    P = Painter(HW, 12)
    hub = 4 - HX0
    w = (54, 34)[k]
    P.ell((hub - w, 3.2, hub + w, 8.8), C('#f4f6ff', 150 if k == 0 else 210))
    P.ell((hub - w * 0.62, 4.6, hub + w * 0.62, 7.4), C('#ffffff', 235))
    P.rect(hub - w, 5.5, hub + w, 6.5, C('#2a3040', 200))
    im = pixels(P, colors=8, hard=False, alpha_steps=4)
    # row 6 of this strip is the hub's height: model y = 29.5
    return im, HX0 - WINCH[0], -(30 + 6 - WINCH[1])


def tail_rotor(k):
    """The tail rotor's blur. Anchor: the winch, like everything else on the helicopter."""
    P = Painter(16, 22)
    if k == 0:
        P.ell((5.5, 1, 10.5, 21), C('#e8ecf8', 150))
        P.ell((7, 4, 9, 18), C('#ffffff', 200))
    else:
        P.ell((3, 5, 13, 17), C('#e8ecf8', 110))
        P.ell((6.4, 7, 9.6, 15), C('#ffffff', 190))
    im = pixels(P, colors=6, hard=False, alpha_steps=4)
    return im, 61 - 8 - WINCH[0], -(16 + 11 - WINCH[1])


def claw(stuck):
    """
    The grabbing claw on its cable. Open on the way down, dug in once it lands.
    Its housing has the pale flat top that everything he can stand on has: that is the target.
    """
    P = Painter(36, 36)
    P.grr((15, 0.6, 21, 5), 1, STEEL, horizontal=True)                       # the swivel the cable ends in
    spread = 0 if stuck else 4
    for sg in (-1, 1):                                                        # two prongs
        cx = 18 + sg * 8
        pts = [(cx - 3 * sg, 14), (cx + (5 + spread) * sg, 19), (cx + (6 + spread) * sg, 27), (cx + (1 + spread * 0.5) * sg, 35.4),
               (cx + (0.5 + spread * 0.5) * sg, 28), (cx + (1.5 + spread) * sg, 22), (cx - 3 * sg, 19)]
        P.gpoly(pts, STEEL, horizontal=True)
    P.grad(16.4, 14, 19.6, 32, STEEL, horizontal=True)                        # middle spike
    P.poly([(16.4, 32), (19.6, 32), (18, 35.6)], C('#66728a'))
    P.grr((2, 6.4, 34, 15), 2, ramp3('#ffe27a', '#f0b020', '#a86a08'))        # the housing
    for k in range(5):
        P.poly([(5 + k * 6, 15), (8 + k * 6, 15), (10.6 + k * 6, 9.6), (7.6 + k * 6, 9.6)], C('#1a1a24'))
    P.grad(2, 4.4, 34, 7, [(0, C('#ffffff')), (1, C('#ffe9b0'))])             # the pale top: stand here
    P.rect(2, 7, 34, 7.8, C('#8a5a2a', 170))
    return pop(pixels(P, colors=16)), -2, -35


def stapler():
    P = Painter(16, 11)
    P.grr((1, 6.4, 15, 9.6), 1, [(0, C('#6a7488')), (1, C('#2a3040'))])
    P.gpoly([(1.5, 5.6), (13, 1.6), (15, 3.2), (14.4, 6), (2, 7)], ramp3('#ff8a7a', '#e2332c', '#8a1420'))
    P.poly([(3, 5.4), (11, 2.6), (11.4, 3.4), (3.4, 6)], C('#ffffff', 110))
    P.rect(2, 6, 14, 6.7, C('#c8d0e0'))
    return pop(pixels(P, colors=10)), -1, -10


def folder():
    P = Painter(18, 15)
    P.gpoly([(2, 4), (8, 2), (9, 4), (16, 4), (16, 13), (2, 13)], ramp3('#ffe9a0', '#f0c050', '#b8862a'))
    P.gpoly([(1, 6), (17, 5), (16, 13), (2, 13)], [(0, C('#fff2b8')), (1, C('#e0a838'))])
    P.rect(4, 8, 11, 8.8, C('#ffffff'))
    P.rect(4, 10, 9, 10.8, C('#b8862a', 170))
    return pop(pixels(P, colors=10)), -1, -43


def hook():
    """The hook the helicopter drags along the pavement on a high pass. Its anchor is where it touches the street."""
    P = Painter(22, 27)
    P.grr((8.6, 0.6, 13.4, 7), 1.4, STEEL, horizontal=True)                    # the shackle the chain ends in
    path = [(11, 6), (11, 13.6), (16, 18.4), (16, 22), (11.6, 25.4), (6.8, 23.8), (4.6, 18.6)]
    P.line(path, C('#4a5670'), 5)
    P.line(path, C('#aab6c8'), 2.6)
    P.line([(10.4, 7), (10.4, 13.4), (15, 18)], C('#eef2f8'), 0.9)
    P.poly([(2.4, 20), (6.4, 15.6), (7.4, 19.6)], C('#eef2f8'))                # the point
    P.rect(7, 8.6, 15, 11, C('#f0b020'))                                       # a band of the claw's yellow
    P.rect(7, 8.6, 15, 9.4, C('#ffe27a'))
    return pop(pixels(P, colors=10)), -11, -27


def arrow():
    """The arrow that bobs over the claw: land here."""
    P = Painter(15, 14)
    P.poly([(4.5, 1), (10.5, 1), (10.5, 6.6), (14, 6.6), (7.5, 13), (1, 6.6), (4.5, 6.6)], C('#ffe27a'))
    P.poly([(5.6, 2), (7, 2), (7, 7.6), (5.6, 7.6)], C('#ffffff'))
    return pop(pixels(P, colors=4)), -7, -14


ALL = {
    'heli-body': heli_body, 'heli-rotor-0': lambda: heli_rotor(0), 'heli-rotor-1': lambda: heli_rotor(1),
    'heli-tail-0': lambda: tail_rotor(0), 'heli-tail-1': lambda: tail_rotor(1),
    'stapler': stapler, 'folder': folder, 'claw-open': lambda: claw(False), 'claw-stuck': lambda: claw(True),
    'land-arrow': arrow, 'hook': hook,
}

if __name__ == '__main__':
    import sys
    body, _, _ = heli_body()
    sheet = Image.new('RGBA', (body.width + 120, body.height + 20), (255, 150, 120, 255))
    sheet.alpha_composite(heli_rotor(0)[0], (4, 2))
    sheet.alpha_composite(body, (4, 10))
    x = body.width + 10
    for fn in (lambda: claw(False), lambda: claw(True), arrow, stapler, folder):
        im = fn()[0]
        sheet.alpha_composite(im, (x, 10))
        x += im.width + 4
    sheet.resize((sheet.width * 4, sheet.height * 4), Image.NEAREST).save(sys.argv[1])

"""The boss of Scenario 4: the same boss, now at the levers of the company's excavator, come to build on the beach.

It drives ahead of Adorninho along the back of the sand, on its tracks, with its house turned round
to face him, so he sees the boss all the way. The arm is the fight: it reaches into his lane.
The cab has lost its roof, which is how a dive gets in. He wears a white hard hat.

draw(...) paints one frame for any place of the arm; make(pose) paints a named one. Both return
(image, info). The image's bottom row is the sand of the lane; the tracks stand LIFT above it,
on the sand behind. info says where the middle of his head is ('seat'), where his hat is
('head': left, right, top row) and, when the bucket is stuck in the sand, the row and the ends of
the part of its flat back he can land on ('step').
"""
import math
import os
import random

import numpy as np
from PIL import Image

from beach_things import cap
from paint import C, Painter, pixels, pop, text

HERE = os.path.dirname(os.path.abspath(__file__))
W, H = 228, 164
HX = 134                  # the middle of his head
LIFT = 10                 # the tracks are this far above the lane: it drives on the sand behind it
PIVOT = (-2, -42)         # the foot of the boom, from (HX, the sand)
LB, LS = 63.0, 75.0       # the boom and the stick
YEL = [(0, C('#fff08a')), (0.4, C('#f7c21e')), (1, C('#c4840a'))]
DEEP = [(0, C('#f7c21e')), (1, C('#9c6406'))]
STEEL = [(0, C('#a4acc0')), (0.5, C('#5e6480')), (1, C('#2e3046'))]
DARK = [(0, C('#50526a')), (1, C('#1c1c2c'))]
INK = '#2e3046'


def lerp(a, b, k):
    return a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k


def ik(p, t, lb=LB, ls=LS):
    """Where the elbow is, for an arm of two fixed lengths from p to t. Of the two answers, the higher."""
    dx, dy = t[0] - p[0], t[1] - p[1]
    n = math.hypot(dx, dy) or 1.0
    d = max(abs(lb - ls) + 0.5, min(lb + ls - 0.5, n))
    ux, uy = dx / n, dy / n
    a = (lb * lb - ls * ls + d * d) / (2 * d)
    h = math.sqrt(max(0.0, lb * lb - a * a))
    e1 = (p[0] + ux * a - uy * h, p[1] + uy * a + ux * h)
    e2 = (p[0] + ux * a + uy * h, p[1] + uy * a - ux * h)
    return e1 if e1[1] < e2[1] else e2


def beam(P, a, b, w0, w1, stops=YEL):
    dx, dy = b[0] - a[0], b[1] - a[1]
    n = math.hypot(dx, dy) or 1
    nx, ny = -dy / n, dx / n
    P.gpoly([(a[0] + nx * w0, a[1] + ny * w0), (b[0] + nx * w1, b[1] + ny * w1), (b[0] - nx * w1, b[1] - ny * w1), (a[0] - nx * w0, a[1] - ny * w0)], stops)


def pin(P, p, r=2.4):
    P.ell((p[0] - r, p[1] - r, p[0] + r, p[1] + r), C(INK))
    P.ell((p[0] - r * 0.45, p[1] - r * 0.45, p[0] + r * 0.45, p[1] + r * 0.45), C('#d4d8e4'))


def ram(P, a, b, w=1.7):
    """A hydraulic ram: a dark barrel, and the bright rod that comes out of it."""
    m = lerp(a, b, 0.55)
    P.line([m, b], C('#eef2fa'), w)
    P.line([a, m], C(INK), w * 2.1)
    pin(P, a, 1.5)
    pin(P, b, 1.5)


def turn(pts, at, deg):
    a = math.radians(deg)
    c, s = math.cos(a), math.sin(a)
    return [(at[0] + x * c - y * s, at[1] + x * s + y * c) for x, y in pts]


def bucket(P, at, deg=0.0, stuck=False):
    """The bucket, hung by the far corner of its back. At 0 degrees its back is flat and up, and its teeth are down."""
    P.gpoly(turn([(2, 0), (-28, 0), (-30.5, 10), (-24, 20), (-6, 23), (2.5, 12)], at, deg), STEEL)
    P.poly(turn([(-27, 2.4), (-2, 2.4), (-1, 10), (-7, 19), (-23, 17), (-28, 10)], at, deg), C('#3c3e56', 200))
    P.line(turn([(-28, 3), (-29, 10), (-23.5, 18)], at, deg), C('#c8ccd8', 200), 1.0)
    for k in range(4):                                  # the teeth
        x = -22.5 + k * 5.2
        y = 20.2 + k * 0.85
        P.poly(turn([(x - 1.6, y), (x + 1.6, y + 0.5), (x - 0.4, y + 4.6)], at, deg), C('#eef2fa'))
    pin(P, at, 2.2)
    if stuck:                                           # its back is pale, like everything that can be stood on
        cap(P, at[0] - 28, at[0] - 4, at[1])
        r = random.Random(4)
        for _ in range(12):                             # the sand it has pushed up
            x = at[0] - 13 + r.uniform(-19, 19)
            P.gell((x - 4, at[1] + 20 + r.uniform(0, 3), x + 4, at[1] + 30), [(0, C('#f8d890')), (1, C('#c89850'))])


def breaker(P, at):
    """The other tool it carries: a hydraulic hammer, for the hard round."""
    P.grr((at[0] - 5, at[1] - 3, at[0] + 5, at[1] + 20), 1.6, DARK, horizontal=True)
    P.rect(at[0] - 5, at[1] + 5, at[0] + 5, at[1] + 7.4, C('#f7c21e'))
    P.rect(at[0] - 5, at[1] + 10, at[0] + 5, at[1] + 12.4, C('#f7c21e'))
    P.grad(at[0] - 1.5, at[1] + 20, at[0] + 1.5, at[1] + 33, [(0, C('#ffffff')), (1, C('#8c94a8'))], horizontal=True)
    P.poly([(at[0] - 1.5, at[1] + 33), (at[0] + 1.5, at[1] + 33), (at[0], at[1] + 36.5)], C('#c8ccd8'))
    pin(P, at, 2.2)


def bust():
    import truck
    return truck.bust()


def hat():
    """A white hard hat with the company's red stripe: the boss on a building site."""
    P = Painter(27, 11)
    P.gell((3, 1, 23.5, 19), [(0, C('#ffffff')), (0.5, C('#e4e8f4'))])
    P.erase(P.pmask(pts=[(0, 8.6), (27, 8.6), (27, 22), (0, 22)]))
    P.rr((0.6, 7.2, 24.5, 9.8), 1.2, C('#d4d8e8'))
    P.rect(11.6, 1, 14.4, 7.4, C('#e2332c'))
    return pop(pixels(P, colors=8))


POSES = {
    # tip: where the tool hangs, from (HX, the sand); deg: how the bucket is turned
    'drive0': dict(tip=(-68, -76), deg=-48, tread=0, bob=0),
    'drive1': dict(tip=(-68, -77), deg=-48, tread=1, bob=1),
    'reach': dict(tip=(-97, -58), deg=-14, tread=0, bob=0),
    'bite': dict(tip=(-98, -13), deg=0, tread=1, bob=2),
    'raise': dict(tip=(-70, -128), deg=-72, tread=0, bob=-1, lamp=True),
    'stuck': dict(tip=(-31, -26), deg=0, tread=0, bob=2, stuck=True),
    'hit': dict(tip=(-31, -26), deg=0, tread=0, bob=3, stuck=True, ouch=True, lamp=True),
    'breaker-up': dict(tip=(-80, -62), tool='breaker', tread=0, bob=-1),
    'breaker-down': dict(tip=(-80, -37), tool='breaker', tread=0, bob=2, lamp=True),
}


def draw(tip=(-68, -76), deg=-48.0, tool='bucket', tread=0.0, bob=0.0, stuck=False, ouch=False, lamp=False, rider=True, label=True):
    B = H - 1
    TB = B - LIFT
    hb = bob
    back, front = Painter(W, H), Painter(W, H)
    piv = (HX + PIVOT[0], B + PIVOT[1] + hb)
    t = (HX + tip[0], B + tip[1])
    e = ik(piv, t)
    # the arm, behind the house: the boom, the stick and their rams
    beam(back, piv, e, 8.4, 5.6)
    back.line([lerp(piv, e, 0.12), lerp(piv, e, 0.9)], C('#fff8c0', 170), 1.0)
    ram(back, (HX - 16, B - 37 + hb), lerp(piv, e, 0.5), 1.9)
    beam(back, e, t, 5.4, 3.8)
    ram(back, lerp(piv, e, 0.62), lerp(e, t, 0.14), 1.5)
    for k in (0.3, 0.42):                                # the stripes every site machine has
        a, b = lerp(e, t, k), lerp(e, t, k + 0.06)
        beam(back, a, b, 5.4 - 1.6 * k, 5.4 - 1.6 * (k + 0.06), [(0, C(INK)), (1, C(INK))])
    pin(back, e, 3.8)
    pin(back, piv, 3.4)
    # the tracks
    x0, x1 = HX - 32, HX + 82
    back.grr((x0, TB - 19, x1, TB), 9, DARK)
    for k in range(-1, 26):
        x = x0 + 4 + k * 5 + (tread % 1.0) * 5 + (2.5 if int(tread) % 2 else 0)
        if x0 + 6 < x < x1 - 7:
            back.rect(x, TB - 19, x + 1.8, TB - 17.2, C('#8486a0'))
            back.rect(x + 1, TB - 1.8, x + 2.8, TB, C('#8486a0'))
    back.rr((x0 + 9, TB - 13.4, x1 - 9, TB - 6.4), 2, C('#b87c08'))
    for cx in (x0 + 8.6, x1 - 8.6):
        back.gell((cx - 6.6, TB - 16.2, cx + 6.6, TB - 3), STEEL)
        back.ell((cx - 2.2, TB - 11.8, cx + 2.2, TB - 7.4), C('#1c1c2c'))
        a = tread * 1.3 + cx
        back.ell((cx + 4 * math.cos(a) - 0.9, TB - 9.6 + 4 * math.sin(a) - 0.9, cx + 4 * math.cos(a) + 0.9, TB - 9.6 + 4 * math.sin(a) + 0.9), C('#eef2fa'))
    for k in range(6):
        cx = x0 + 22 + k * 14
        back.ell((cx - 2.6, TB - 6.6, cx + 2.6, TB - 1.4), C('#6a6e88'))
    back.rect(HX + 8, TB - 21.5, HX + 44, TB - 19, C(INK))                                     # the ring the house turns on
    # the house: its deck, the engine under its cover, the counterweight behind
    back.grr((HX - 24, B - 36 + hb, HX + 86, B - 30.5 + hb), 1.6, DEEP)
    back.grr((HX + 19, B - 67 + hb, HX + 84, B - 35 + hb), 6, YEL)
    back.grr((HX + 71, B - 65 + hb, HX + 90, B - 32 + hb), 6, DARK)
    for k in range(4):                                   # hazard stripes on its tail
        y = B - 61 + hb + k * 7.2
        back.poly([(HX + 73, y + 4), (HX + 89, y), (HX + 89, y + 3), (HX + 73, y + 7)], C('#f7c21e'))
    for k in range(7):                                   # the louvres
        back.rect(HX + 25 + k * 4.4, B - 63 + hb, HX + 27.4 + k * 4.4, B - 56 + hb, C('#9c6406'))
    back.grad(HX + 59.4, B - 82 + hb, HX + 64.6, B - 66 + hb, STEEL, horizontal=True)          # the exhaust
    back.line([(HX + 58, B - 82.4 + hb), (HX + 67, B - 85 + hb)], C(INK), 1.6)
    # the cab, with its roof gone: a post behind him with the beacon on it, the screen's frame in front, his seat
    back.rect(HX + 14.5, B - 79 + hb, HX + 17.6, B - 34 + hb, C(INK))
    back.line([(HX - 20.5, B - 47 + hb), (HX - 15.5, B - 69 + hb)], C(INK), 2.2)
    back.line([(HX - 15.5, B - 69 + hb), (HX - 11.5, B - 70 + hb)], C(INK), 1.6)
    back.grr((HX + 6, B - 63 + hb, HX + 13.4, B - 38 + hb), 2, DARK)
    if lamp:
        back.ell((HX + 9, B - 91 + hb, HX + 23, B - 77 + hb), C('#ffb040', 150), blur=2.4)
    back.grr((HX + 12.4, B - 85.4 + hb, HX + 19.6, B - 78.6 + hb), 2.2, [(0, C('#fff0a0')), (1, C('#ff7a1c'))] if lamp else [(0, C('#ffc070')), (1, C('#c8500c'))])
    # in front of him: the door of the cab, a lever, and the tool
    front.grr((HX - 23, B - 49 + hb, HX + 17, B - 31 + hb), 2.4, YEL)
    front.rect(HX - 23, B - 37.6 + hb, HX + 17, B - 35.6 + hb, C(INK))
    front.line([(HX - 13, B - 49 + hb), (HX - 16, B - 56 + hb)], C(INK), 1.4)
    front.ell((HX - 17.6, B - 58.6 + hb, HX - 14.4, B - 55.4 + hb), C('#e2332c'))
    if tool == 'breaker':
        breaker(front, t)
    else:
        bucket(front, t, deg, stuck)
    im = pop(pixels(back, colors=40))
    if label:
        letter(im, HX + 46, B, hb)
    info = dict(seat=HX, feet=B, tip=(int(t[0]), int(t[1])), elbow=(int(e[0]), int(e[1])), stack=(HX + 62, int(B - 85 + hb)))
    if rider:
        b = pop(bust())
        top = int(round(B - 72 + hb))
        im.alpha_composite(b, (HX - b.width // 2, top))
        hx, hy = (HX - 13 + 4, top - 8) if ouch else (HX - 13, top - 1)
        im.alpha_composite(hat(), (hx, hy))
        info['head'] = (HX - 8, HX + 9, top)
    im.alpha_composite(pop(pixels(front, colors=24)))
    if stuck:
        info['step'] = (int(t[0]) - 27, int(t[0]) - 6, int(t[1]))
    return im, info


def letter(im, x, B, hb):
    """The company's name on the engine cover."""
    text(im, x, B - 52 + int(round(hb)), 'HORA', (38, 46, 74, 255), center=True)
    text(im, x, B - 44 + int(round(hb)), 'EXTRA', (226, 51, 44, 255), center=True)


def make(pose='drive0', rider=True, right=False):
    """A named pose. `right` is the same with its house turned round, to sweep from behind him:
    the picture mirrored, with the lettering the right way round."""
    if not right:
        return draw(rider=rider, **POSES[pose])
    im, info = draw(rider=rider, label=False, **POSES[pose])
    im = im.transpose(Image.FLIP_LEFT_RIGHT)
    last = im.width - 1
    letter(im, last - (HX + 46), info['feet'], POSES[pose]['bob'])
    return im, dict(info, seat=last - info['seat'], tip=(last - info['tip'][0], info['tip'][1]), stack=(last - info['stack'][0], info['stack'][1]))


PUFFS = 4


def puff(k):
    """
    Dark smoke from the exhaust, once something in the machine has broken: one puff at four
    ages. It leaves the pipe small and black and swells as it rises. The fight lets it fade.
    """
    from PIL import ImageDraw
    side = (7, 10, 13, 16)[k]
    rnd = random.Random(52 + k)
    shade = Image.new('L', (side, side), 0)
    d = ImageDraw.Draw(shade)
    mid = (side - 1) / 2
    # A puff is a few balls of smoke that have run together: one in the middle, the rest round it.
    balls = [(mid, mid, side * 0.3)]
    for n in range(3 + k):
        a = math.tau * (n + rnd.uniform(-0.2, 0.2)) / (3 + k)
        r = side * rnd.uniform(0.17, 0.24)
        reach = side / 2 - r - 0.5
        balls.append((mid + math.cos(a) * reach, mid + math.sin(a) * reach * 0.9, r))
    for x, y, r in balls:
        d.ellipse((x - r, y - r, x + r, y + r), fill=255)
    inside = np.array(shade) > 0
    out = np.zeros((side, side, 4), dtype=np.uint8)
    dark, body, lit = (26, 23, 34), (50, 46, 62), (86, 80, 102)

    def has(x, y):
        return 0 <= x < side and 0 <= y < side and inside[y, x]

    for y in range(side):
        for x in range(side):
            if not inside[y, x]:
                continue
            # Lit from above and from the left, like everything else on the beach, and darkest underneath.
            top = not has(x, y - 1) or not has(x - 1, y)
            under = not has(x, y + 1) or not has(x + 1, y) or not has(x + 1, y + 1)
            out[y, x] = (lit if top and not under and k > 0 else dark if under else body) + (255,)
    return Image.fromarray(out, 'RGBA')


def alarm(im, k=0.34):
    """The second phase: something in it has broken, and it shows. The whole machine flushes red, on and off."""
    a = np.array(im).astype(np.float32)
    a[..., :3] = a[..., :3] * (1 - k) + np.array((255, 48, 32), dtype=np.float32) * k
    return Image.fromarray(a.clip(0, 255).astype(np.uint8), 'RGBA')


MW, MH = 92, 70
MX = 54                   # the middle of his head, in the small one
MINI = {
    # tip: where its little bucket is, from (MX, the sand)
    'run0': dict(tip=(-24, -30), deg=-50, tread=0, bob=0),
    'run1': dict(tip=(-24, -31), deg=-50, tread=1, bob=1),
    'spin': dict(tip=(-40, -36), deg=-10, tread=1, bob=0),
    'sweep': dict(tip=(-41, -9), deg=-4, tread=0, bob=1),
    'stall': dict(tip=(-30, -13), deg=0, tread=0, bob=2, stuck=True),
    'hit': dict(tip=(-30, -13), deg=0, tread=0, bob=3, stuck=True, ouch=True),
}


def mini(pose='run0'):
    """The third phase: a small excavator that was inside the big one all along, with the boss crammed into it.
    It runs in his own lane, both ways. The image's bottom row is the sand. When it stalls, its little bucket
    rests on the sand with its back up ('step'), and that is the only time his hat can be reached."""
    p = MINI[pose]
    B = MH - 1
    hb = p['bob']
    back, front = Painter(MW, MH), Painter(MW, MH)
    piv = (MX - 12, B - 17 + hb)
    t = (MX + p['tip'][0], B + p['tip'][1])
    e = ik(piv, t, 23.0, 21.0)
    beam(back, piv, e, 4.0, 3.0)
    beam(back, e, t, 3.0, 2.2)
    ram(back, (MX - 15, B - 15 + hb), lerp(piv, e, 0.55), 1.2)
    pin(back, e, 2.2)
    pin(back, piv, 2.2)
    x0, x1 = MX - 20, MX + 26
    back.grr((x0, B - 11, x1, B), 5.4, DARK)                                                   # its tracks
    for k in range(-1, 11):
        x = x0 + 3 + k * 5 + (2.5 if p['tread'] else 0)
        if x0 + 4 < x < x1 - 5:
            back.rect(x, B - 11, x + 1.8, B - 9.6, C('#8486a0'))
            back.rect(x + 1, B - 1.6, x + 2.8, B, C('#8486a0'))
    for cx in (x0 + 5.6, x1 - 5.6):
        back.gell((cx - 3.8, B - 9.4, cx + 3.8, B - 1.8), STEEL)
    back.rr((x0 + 9, B - 7.6, x1 - 9, B - 4), 1.4, C('#b87c08'))
    back.grr((MX - 18, B - 16 + hb, MX + 28, B - 11.6 + hb), 1.4, DEEP)                          # its deck
    back.grr((MX + 11, B - 30 + hb, MX + 29, B - 14 + hb), 3.4, YEL)                             # what there is of an engine
    for k in range(3):
        y = B - 28 + hb + k * 4.6
        back.poly([(MX + 21, y + 2.4), (MX + 29, y), (MX + 29, y + 2), (MX + 21, y + 4.4)], C(INK))
    back.grad(MX + 14.4, B - 38 + hb, MX + 17.6, B - 29 + hb, STEEL, horizontal=True)
    back.rect(MX + 9.4, B - 50 + hb, MX + 11.6, B - 14 + hb, C(INK))                             # the post, and the beacon on it
    back.ell((MX + 5.5, B - 59 + hb, MX + 15.5, B - 49 + hb), C('#ff5030', 150), blur=1.8)
    back.grr((MX + 7.6, B - 56 + hb, MX + 13.4, B - 50.4 + hb), 2, [(0, C('#ffd0a0')), (1, C('#ff3a1c'))])
    front.grr((MX - 17, B - 24 + hb, MX + 12, B - 13 + hb), 2, YEL)                              # the side of the cab, up to his chin
    front.rect(MX - 17, B - 17.4 + hb, MX + 12, B - 16 + hb, C(INK))
    bucket_small(front, t, p['deg'], p.get('stuck'))
    im = pop(pixels(back, colors=32))
    b = pop(bust())
    top = int(round(B - 50 + hb))
    im.alpha_composite(b, (MX - b.width // 2, top))
    hx, hy = (MX - 13 + 4, top - 8) if p.get('ouch') else (MX - 13, top - 1)
    im.alpha_composite(hat(), (hx, hy))
    im.alpha_composite(pop(pixels(front, colors=20)))
    info = dict(seat=MX, feet=B, head=(MX - 8, MX + 9, top))
    if p.get('stuck'):
        info['step'] = (int(t[0]) - 15, int(t[0]) - 2, int(t[1]))
    return alarm(im, 0.16), info


def bucket_small(P, at, deg=0.0, stuck=False):
    P.gpoly(turn([(1, 0), (-16, 0), (-17.5, 6), (-13, 12), (-3, 13.4), (1.5, 7)], at, deg), STEEL)
    P.poly(turn([(-15, 1.6), (-1, 1.6), (-1, 6), (-4, 11), (-12.6, 10), (-16, 6)], at, deg), C('#3c3e56', 200))
    for k in range(3):
        x = -12.6 + k * 4.2
        P.poly(turn([(x - 1.2, 12), (x + 1.2, 12.4), (x - 0.3, 15)], at, deg), C('#eef2fa'))
    pin(P, at, 1.6)
    if stuck:
        cap(P, at[0] - 16, at[0] - 2, at[1])


def ripple(f=0):
    """What the hammer sends along the sand at him: a wave of it, to be jumped."""
    P = Painter(30, 16)
    lift = 2 if f else 0
    P.gpoly([(1, 16), (6, 9 - lift), (11, 3 - lift), (17, 1 - lift), (21, 5), (25, 10), (29, 16)], [(0, C('#fff0b8')), (1, C('#c89850'))])
    P.poly([(17, 1 - lift), (22, 2), (26, 7), (21, 5)], C('#ffffff', 220))
    for k, (x, y) in enumerate(((4, 5), (24, 2), (13, 0.5))):
        if (k + f) % 2 == 0:
            P.ell((x - 1.3, y - 1.3, x + 1.3, y + 1.3), C('#f8d890'))
    return pop(pixels(P, colors=8))


def ball():
    """The ball he swings on a chain: old steel, dented, with the ring the chain is shackled to."""
    P = Painter(24, 27)
    P.ell((8.5, 0.5, 15.5, 7.5), C(INK))
    P.ell((10.5, 2.5, 13.5, 5.5), (0, 0, 0, 0))
    P.ell((0.5, 3.5, 23.5, 26.5), C(INK))
    P.ell((1.5, 4.5, 22.5, 25.5), C('#3a3c54'))
    P.ell((2.5, 5, 19.5, 22), C('#5e6480'))
    P.ell((4.5, 6.5, 14.5, 16.5), C('#8a92aa'))
    P.ell((6, 8, 10.5, 12.5), C('#d4d8e4'))
    P.ell((14, 18, 19, 22.5), C('#2e3046'))
    return pop(pixels(P, colors=8))


def link():
    """One link of its chain."""
    P = Painter(6, 6)
    P.ell((0.3, 0.3, 5.7, 5.7), C(INK))
    P.ell((1.3, 1.3, 4.7, 4.7), C('#a4acc0'))
    P.ell((2.2, 2.2, 3.8, 3.8), C(INK))
    return pop(pixels(P, colors=4))


if __name__ == '__main__':
    import sys
    ims = [make(n)[0] for n in POSES] + [alarm(make('breaker-down')[0])] + [mini(n)[0] for n in MINI] + [ripple(0), ripple(1)]
    ims = [i.crop(i.getbbox()) for i in ims]
    rows = [ims[:5], ims[5:10], ims[10:]]
    wide = max(sum(i.width + 8 for i in row) for row in rows) + 8
    sheet = Image.new('RGBA', (wide, 3 * 170), (244, 222, 160, 255))
    for j, row in enumerate(rows):
        x = 8
        for im in row:
            sheet.alpha_composite(im, (x, (j + 1) * 170 - 4 - im.height))
            x += im.width + 8
    sheet.resize((sheet.width * 2, sheet.height * 2), Image.NEAREST).save(sys.argv[1])

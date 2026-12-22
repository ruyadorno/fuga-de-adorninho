"""The boss of Scenario 3: the same man, on the back of an onça-pintada.

The jaguar is modelled and lit like the characters (sdf.py) and the boss is the figure of
boss.py in a pith helmet, built into the same scene so that he sits in her fur and throws a
shadow on it. The rosettes are painted on afterwards, like a face, at places that ride on
her spine and legs, so they keep their place from one frame to the next.

Everything faces right, the way she runs. A frame is (image, info): info['feet'] is the row
of the ground and info['seat'] the column under the rider, info['hand'] where the rod is
held and info['helmet'] the flat top he can be landed on, as (left, right, row).
"""
import math

import numpy as np
from PIL import Image

import adorninho as A
from boss import BOSS_LOOK
from sdf import Scene, finish, hx

FUR = ['#6a2e08', '#a04e10', '#cc7418', '#ea9c30', '#f8c052', '#ffe08e']
CREAM = ['#a8845c', '#d8b888', '#f6e2b8', '#fff6e0']
INK = ['#100a0e', '#241618', '#3c2a28']
UPPER, LOWER = 11.5, 11.0   # her leg bones
LIFT = 5.0                  # every pose below was drawn for shorter legs: body, head and tail ride this much higher
TURN = 34.0                 # how far her head is turned toward us, in degrees
SEAT = 5.0                  # where he sits, ahead of the middle of her back


def _ik(root, paw, a, b, bend):
    """Middle joint of a two-bone leg. bend: +1 puts it ahead of the line from root to paw, -1 behind."""
    rx, ry = root
    px, py = paw
    dx, dy = px - rx, py - ry
    d = math.hypot(dx, dy)
    reach = a + b - 0.05
    if d > reach:
        px, py = rx + dx / d * reach, ry + dy / d * reach
        dx, dy, d = px - rx, py - ry, reach
    t = (a * a - b * b + d * d) / (2 * d)
    h = math.sqrt(max(a * a - t * t, 0.0))
    mx, my = rx + dx * t / d, ry + dy * t / d
    return (mx - dy / d * h * bend, my + dx / d * h * bend), (px, py)


# A pose of the jaguar: shoulder and hip centres, the head, four paws (x, y) and the tail.
STAND = dict(front=(13, 21), rear=(-13, 20.5), head=(27, 29), nose=-8, jaw=0.0,
             nf=(17, 2.2), ff=(10, 2.2), nh=(-12, 2.2), fh=(-19, 2.2),
             tail=[(-23, 23), (-31, 19), (-38, 20), (-42, 26)])


def gallop(i):
    """Six frames of a gallop: gather, push off behind, stretch, reach, land in front, fold."""
    f = [
        dict(front=(12, 22.5), rear=(-11, 21), head=(26, 31), nose=-4, nf=(8, 6), ff=(4, 8), nh=(-4, 2.6), fh=(-9, 2.4), tail=[(-21, 24), (-30, 26), (-37, 30), (-43, 31)]),
        dict(front=(14, 24.5), rear=(-12, 20), head=(28.5, 32.5), nose=2, nf=(22, 12), ff=(17, 10), nh=(-14, 2.2), fh=(-19, 2.6), tail=[(-22, 23), (-31, 23), (-39, 25), (-45, 24)]),
        dict(front=(15, 25), rear=(-14, 22.5), head=(30, 32), nose=0, nf=(30, 11), ff=(26, 14), nh=(-27, 7), fh=(-30, 10), tail=[(-24, 25), (-33, 22), (-41, 21), (-47, 18)]),
        dict(front=(15, 22.5), rear=(-14, 24), head=(30, 28.5), nose=-8, nf=(27, 3.0), ff=(31, 7), nh=(-26, 13), fh=(-22, 15), tail=[(-24, 27), (-33, 26), (-41, 23), (-47, 19)]),
        dict(front=(13, 20.5), rear=(-12, 24.5), head=(27.5, 27), nose=-10, nf=(16, 2.2), ff=(22, 2.4), nh=(-12, 12), fh=(-6, 13), tail=[(-22, 28), (-30, 31), (-37, 31), (-43, 28)]),
        dict(front=(12, 20.5), rear=(-10, 23), head=(26, 28), nose=-8, nf=(8, 2.4), ff=(13, 2.2), nh=(-2, 6), fh=(2, 8), tail=[(-20, 26), (-28, 30), (-35, 33), (-41, 33)]),
    ]
    return dict(STAND, **f[i % 6])


def dash(i, low=7.0):
    """The gallop of the bote: the same six frames with her belly close to the trail."""
    g = gallop(i)
    paw = lambda p: (p[0], 2.2 + (p[1] - 2.2) * 0.55)
    return dict(g, front=(g['front'][0], g['front'][1] - low), rear=(g['rear'][0], g['rear'][1] - low), head=(g['head'][0] + 1.5, g['head'][1] - low - 3.5), nose=g['nose'] - 6,
                nf=paw(g['nf']), ff=paw(g['ff']), nh=paw(g['nh']), fh=paw(g['fh']), tail=[(x, y - low + 2) for x, y in g['tail']])


CROUCH = dict(STAND, front=(12, 15.5), rear=(-13, 19), head=(25.5, 20), nose=-4, nf=(21, 2.2), ff=(17, 2.2), nh=(-11, 2.2), fh=(-15, 2.2),
              tail=[(-23, 21), (-31, 24), (-37, 30), (-39, 37)])
# Before the bote: flat to the trail, the hindquarters up, the tail out behind.
LURK = dict(STAND, front=(12, 12.5), rear=(-13, 16), head=(26, 15.5), nose=-2, jaw=0.6, nf=(22, 2.2), ff=(18, 2.2), nh=(-10, 2.2), fh=(-15, 2.2),
            tail=[(-23, 18), (-31, 17), (-38, 20), (-43, 25)])
LEAP = dict(STAND, front=(17, 27), rear=(-16, 22), head=(30.5, 37), nose=10, jaw=1.0, nf=(41, 21), ff=(38, 26), nh=(-32, 14), fh=(-34, 19),
            tail=[(-26, 23), (-35, 19), (-43, 17), (-50, 13)])
FALL = dict(STAND, front=(15, 22), rear=(-15, 27), head=(29, 26), nose=-14, jaw=0.6, nf=(30, 8), ff=(34, 12), nh=(-26, 20), fh=(-22, 22),
            tail=[(-25, 30), (-33, 34), (-39, 39), (-42, 45)])
CHEW = [dict(STAND, front=(13, 19.5), head=(27, 20), nose=-34, jaw=0.5, nf=(17, 2.2), ff=(12, 2.2), tail=[(-23, 23), (-31, 21), (-38, 24), (-41, 31)]),
        dict(STAND, front=(13, 19.5), head=(27.5, 21), nose=-28, jaw=0.0, nf=(17, 2.2), ff=(22, 5), tail=[(-23, 23), (-31, 19), (-39, 19), (-44, 23)])]
# With the steak under her paws, turned to face him: forequarters low over it, head up, a snarl and a lashing tail.
GUARD = [dict(STAND, front=(12, 17), rear=(-13, 20.5), head=(25.5, 25.5), nose=-6, jaw=0.9, nf=(22, 2.2), ff=(17, 2.2), tail=[(-23, 24), (-30, 29), (-34, 36), (-31, 42)]),
         dict(STAND, front=(12, 16.5), rear=(-13, 20.5), head=(26, 24.5), nose=-10, jaw=0.4, nf=(22, 2.2), ff=(17, 2.2), tail=[(-23, 24), (-31, 27), (-38, 32), (-40, 39)])]
BUCK = dict(STAND, front=(10, 31), rear=(-12, 19), head=(21, 41), nose=22, jaw=1.0, nf=(22, 24), ff=(19, 30), nh=(-9, 2.2), fh=(-16, 2.2),
            tail=[(-22, 20), (-30, 15), (-36, 9), (-43, 8)])

# Rosettes, on her near flank: (how far along the spine from hip to shoulder, pixels above or below it, which shape).
ROSES = [(-0.18, 3, 2), (-0.2, -3, 0), (-0.02, 6, 1), (0.02, 0, 0), (0.0, -6, 2), (0.2, 4, 0), (0.22, -3, 1), (0.4, 7, 2), (0.42, 0, 0), (0.42, -6, 1),
         (0.62, 4, 1), (0.64, -3, 0), (0.82, 7, 0), (0.84, 0, 2), (0.84, -6, 0), (1.02, 4, 1), (1.04, -3, 2), (1.2, 6, 0), (1.2, -1, 1)]
SHAPES = [((0, 0, 'k'), (1, 0, 'k'), (-1, 1, 'k'), (0, 1, 'o'), (1, 1, 'o'), (2, 1, 'k'), (0, 2, 'k'), (2, 2, 'k')),
          ((0, 0, 'k'), (1, 0, 'k'), (-1, 1, 'k'), (0, 1, 'o'), (1, 2, 'k'), (0, 2, 'k')),
          ((1, 0, 'k'), (0, 1, 'k'), (1, 1, 'o'), (2, 1, 'k'), (1, 2, 'k'), (2, 2, 'k'))]


def add(S, J, ox=0.0, oy=0.0):
    """Puts the jaguar into a scene. Returns what the painter of her coat needs to find her again."""
    S.mat('fur', FUR, gamma=0.95, outline='#3a1604')
    S.mat('cream', CREAM, gamma=0.9, outline='#5a3c1c')
    S.mat('ink', INK, outline='#06040a')
    S.mat('nose', ['#5a2028', '#8a3440', '#c05a64'], outline='#2a0c12')
    S.mat('mouth', ['#6a1420', '#a02434', '#d84a54'], outline='#30060e')
    S.mat('tooth', ['#d8d0c0', '#ffffff'], outline='#5a3c1c')

    def P(x, y, z=0.0):
        return (x + ox, y + oy, z)

    J = dict(J, front=(J['front'][0] - 2, J['front'][1] + LIFT), rear=(J['rear'][0] + 2, J['rear'][1] + LIFT), head=(J['head'][0] - 0.5, J['head'][1] + LIFT + 2.5),
             tail=[(x + 2, y + LIFT) for x, y in J['tail']])
    fx, fy = J['front']
    rx, ry = J['rear']
    # the barrel: narrow from side to side, so a rider's legs have somewhere to hang
    S.ell(P(fx, fy), (11.0, 10.2, 7.4), 0, 'fur', 'jbody', 3.0)
    S.ell(P(rx, ry), (10.6, 9.8, 7.2), 0, 'fur', 'jbody', 3.0)
    S.ell(P((fx + rx) / 2, (fy + ry) / 2 + 0.6), (12.0, 8.6, 6.8), 0, 'fur', 'jbody', 3.0)
    # neck and head
    hx_, hy_ = J['head']
    S.cone(P(fx + 3, fy + 2.5), P(hx_ - 3, hy_ - 2.5), 8.2, 7.6, 'fur', 'jbody', 2.5)
    a = math.radians(J['nose'])
    ca, sa = math.cos(a), math.sin(a)
    psi = math.radians(TURN)
    cp, sp = math.cos(psi), math.sin(psi)

    def Hd(x, y, z=0.0):   # head space: x along the nose, z toward her near ear. The head is turned a little toward us.
        x, y = x * ca - y * sa, x * sa + y * ca
        return P(hx_ + x * cp - z * sp, hy_ + y, x * sp + z * cp)
    S.ell(P(hx_, hy_), (10.6, 10.2, 9.8), psi, 'fur', 'jhead', 1.5)
    for sg in (1, -1):
        S.sphere(Hd(0.5, -5.0, 6.6 * sg), 4.6, 'fur', 'jhead', 1.5)                        # cheeks
        S.sphere(Hd(-4.6, 9.6, 6.8 * sg), 3.5, 'ink', 'jear%d' % sg)                       # ears, black behind
        S.sphere(Hd(-3.2, 9.4, 7.2 * sg), 2.5, 'cream', 'jearin%d' % sg)
    S.ell(Hd(9.4, -3.4), (5.0, 4.2, 6.0), psi, 'cream', 'jmuzzle', 0.8)
    S.sphere(Hd(13.6, -1.4), 2.0, 'nose')
    jaw = J.get('jaw', 0.0)
    S.ell(Hd(7.4 - jaw * 0.8, -7.0 - jaw * 3.0), (4.4, 2.1, 4.6), psi, 'cream', 'jjaw', 0.5)
    if jaw > 0.3:
        S.ell(Hd(8.0, -5.6 - jaw * 1.4), (3.6, 1.2 + jaw * 1.0, 3.6), psi, 'mouth')
        for sg in (1, -1):
            S.cone(Hd(11.2, -4.8, 2.6 * sg), Hd(11.4, -7.4, 2.6 * sg), 0.9, 0.3, 'tooth')
    # legs: far ones first, they are the same legs further from the light
    legs = {}
    for key, root, bend, z in (('ff', (fx + 2, fy - 3), -1, -4.6), ('fh', (rx - 1, ry - 2), 1, -4.6), ('nf', (fx + 2, fy - 3), -1, 4.6), ('nh', (rx - 1, ry - 2), 1, 4.6)):
        hind = key[1] == 'h'
        mid, paw = _ik(root, J[key], UPPER + (1.5 if hind else 0), LOWER, bend)
        g = 'jleg' + key
        S.cone(P(root[0], root[1], z * 0.8), P(mid[0], mid[1], z), 5.4 if hind else 4.6, 3.6, 'fur', g, 1.2)
        S.cone(P(mid[0], mid[1], z), P(paw[0], paw[1] + 1.2, z), 3.5, 2.9, 'fur', g, 1.2)
        # the paw points the way the lower leg swings
        dx, dy = paw[0] - mid[0], paw[1] - mid[1]
        n = math.hypot(dx, dy) or 1.0
        toe = (paw[0] + 2.6 * (0.8 if abs(dx) < n * 0.5 else dx / n), paw[1] + (0.2 if abs(dx) < n * 0.5 else 2.2 * dy / n))
        S.cone(P(paw[0], paw[1] + 1.0, z), P(toe[0], toe[1] + 1.0, z), 3.0, 2.7, 'cream', g + 'p', 0.6)
        legs[key] = (root, mid, paw)
    # tail
    pts = [(rx - 7, ry + 3)] + list(J['tail'])
    for k in range(len(pts) - 1):
        last = k == len(pts) - 2
        S.cone(P(*pts[k]), P(*pts[k + 1]), 2.9 - k * 0.25, 2.65 - k * 0.25, 'ink' if last else 'fur', 'jtailtip' if last else 'jtail', 0.8)
    return dict(J=J, ox=ox, oy=oy, Hd=Hd, legs=legs, tail=pts)


def belly(coat):
    """Her underside is cream: the fur that lies low on the barrel, and her throat."""
    J, ox, oy = coat['J'], coat['ox'], coat['oy']
    fx, fy = J['front']
    rx, ry = J['rear']

    def over(p, mat, names):
        fi, ci = names.index('fur'), names.index('cream')
        x, y = p[..., 0] - ox, p[..., 1] - oy
        t = np.clip((x - rx) / (fx - rx), -0.6, 1.9)
        spine = ry + (fy - ry) * t
        low = (y < spine - 5.2 - 1.2 * np.sin(np.clip(t, 0, 1) * math.pi)) & (x > rx - 9) & (x < fx + 13) & (y > spine - 13)
        throat = (x > fx + 3) & (y < spine - 2.0 + (x - fx - 3) * 0.5) & (x < J['head'][0] - 5) & (y > spine - 13)
        return np.where((mat == fi) & (low | throat) & (np.abs(p[..., 2]) < 9), ci, mat)
    return over


def coat(im, S, matpx, c, x0, y0, h):
    """Rosettes on her flank, spots down her legs and on her brow, rings on her tail, and her face."""
    px = im.load()
    fur = S.matnames.index('fur')
    cream = S.matnames.index('cream')
    J, ox, oy = c['J'], c['ox'], c['oy']
    K, O = (28, 16, 16, 255), (196, 104, 22, 255)

    def put(x, y, col, on=(fur,)):
        i, j = int(round(x + ox - x0)), int(round(y0 + h - (y + oy)))
        if 0 <= i < im.width and 0 <= j < im.height and matpx[j, i] in on:
            px[i, j] = col
    fx, fy = J['front']
    rx, ry = J['rear']
    for t, v, shape in ROSES:
        sx, sy = rx + (fx - rx) * t, ry + (fy - ry) * t + 1.5
        nx, ny = -(fy - ry), fx - rx
        n = math.hypot(nx, ny)
        cx, cy = sx + nx / n * v, sy + ny / n * v
        for dx, dy, kind in SHAPES[shape]:
            put(cx + dx - 0.5, cy - dy + 1, K if kind == 'k' else O)
    for key in ('nf', 'nh'):
        root, mid, paw = c['legs'][key]
        for a, b, ts in ((root, mid, (0.35, 0.7)), (mid, paw, (0.25, 0.6))):
            for k, t in enumerate(ts):
                x, y = a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t
                put(x - 1 + 2 * (k % 2), y, K)
                put(x - 1 + 2 * (k % 2), y - 1, K)
    pts = c['tail']
    for k in range(len(pts) - 2):
        for t in (0.3, 0.75):
            x, y = pts[k][0] + (pts[k + 1][0] - pts[k][0]) * t, pts[k][1] + (pts[k + 1][1] - pts[k][1]) * t
            for d in (-1, 0, 1):
                put(x, y + d, K)
    Hd = c['Hd']

    def hput(x, y, z, col, on=(fur, cream), dx=0, dy=0):
        p = Hd(x, y, z)
        put(p[0] - ox + dx, p[1] - oy + dy, col, on)
    for x, y, z in ((-2, 9.5, 2), (2, 9.6, -2), (-6, 5, 7.5), (-8, 0, 6), (-5.5, -5.5, 7.5), (-9.5, 4, 2), (5, 9.0, 1), (2.5, 7.0, 5.5)):
        hput(x, y, z, K, (fur,))
        hput(x, y, z, K, (fur,), dx=1)
    # her eyes: gold under heavy dark lids, and the black line from each down to her mouth
    D, G, Wt = (20, 12, 12, 255), (255, 206, 48, 255), (255, 252, 236, 255)
    eye = (7.2, 3.2, 4.8)
    for dx, dy, col in ((-2, 0, D), (-1, 1, D), (0, 1, D), (1, 1, D), (2, 1, D), (-1, 0, Wt), (0, 0, G), (1, 0, D), (2, 0, D), (-1, -1, Wt), (0, -1, G), (1, -1, D), (2, -1, D),
                        (-1, -2, D), (0, -2, D), (1, -2, D), (1, -3, D), (2, -4, D)):
        hput(*eye, col, dx=dx, dy=dy)
    for x, y, z in ((12.6, -4.6, 0), (11.2, -5.6, 2.0), (9.4, -5.8, 3.6), (11.2, -5.6, -2.0)):   # the line of her mouth
        hput(x, y, z, (96, 56, 44, 255), (cream,))
    for x, y, z in ((10.6, -2.6, 3.4), (9.4, -3.8, 4.6), (11.0, -3.8, 2.4)):                     # whisker spots
        hput(x, y, z, (160, 120, 88, 255), (cream,))


def frame(J, w=108, h=62, x0=-56, y0=-2, ss=4):
    """The jaguar alone."""
    S = Scene()
    c = add(S, J)
    out, matpx, dpx = S.render(w, h, x0, y0, ss=ss, overrides=belly(c))
    im = finish(S, out, matpx, dpx, inner=2.2)
    coat(im, S, matpx, c, x0, y0, h)
    return im, dict(feet=h + y0, x0=-x0)


# ------------------------------------------------------------------ the rider

HELMET = ['#7c6c40', '#ac9c62', '#d4c68c', '#f0e6b6', '#fffbe2']
RIDE = dict(pitch=14, head_pitch=4, body_yaw=18, head_yaw=52, stance=7.6, face='grit', tie='none',
            near_arm=[(0.2, 23, 5.9), (5.0, 19.0, 7.6), (10.5, 20.5, 6.0)], far_arm=[(0.2, 23, -5.9), (4.0, 18.0, -6.4), (8.0, 15.5, -5.0)],
            near_foot=[(0, 13.5, 4.6), (6.0, 10.4, 8.6), (3.6, 4.6, 9.2), (7.4, 3.6, 9.2)], far_foot=[(0, 13.5, -4.6), (6.0, 10.4, -8.6), (3.6, 4.6, -9.2), (7.4, 3.6, -9.2)])
CAST = dict(RIDE, pitch=2, head_pitch=-2, face='shout', near_arm=[(0.2, 23, 5.9), (-2.5, 27.5, 7.8), (-6.5, 31.5, 6.6)])
POINT = dict(RIDE, pitch=8, face='shout', near_arm=[(0.2, 23, 5.9), (6.0, 23.4, 7.2), (11.6, 24.6, 6.0)])
OUCH = dict(RIDE, pitch=-16, head_pitch=-10, face='ouch', near_arm=[(0.2, 23, 5.9), (-1.5, 28.0, 9.0), (2.0, 32.5, 9.6)], far_arm=[(0.2, 23, -5.9), (-1.5, 28.0, -9.0), (2.0, 32.5, -9.6)])
# Lying along her neck for the bote, so that the two of them fit under a low bough.
FLAT = dict(RIDE, pitch=92, head_pitch=58, head_yaw=24, face='grit',
            near_arm=[(0.2, 23, 5.9), (3.0, 27.0, 8.0), (-1.0, 31.0, 7.6)], far_arm=[(0.2, 23, -5.9), (3.0, 27.0, -8.0), (-1.0, 31.0, -7.6)])
# Staring him down while she stands over the steak: leaning in, one arm out at him.
GLARE = dict(POINT, pitch=18, head_pitch=6, head_yaw=38, face='grit')
RIDERS = {'ride': RIDE, 'cast': CAST, 'point': POINT, 'ouch': OUCH, 'flat': FLAT, 'glare': GLARE}


def mounted(J, rider='ride', w=112, h=90, x0=-60, y0=-2, ss=4, squash=None, alone=False):
    """Jaguar and boss in one scene. The world's origin is under his seat. `alone` leaves only him in the picture."""
    pose = dict(BOSS_LOOK)
    pose.update(RIDERS[rider])
    fx, fy = J['front']
    rx, ry = J['rear']
    t = (SEAT - rx) / (fx - rx)
    back = ry + (fy - ry) * t + 8.6 + LIFT
    lean = math.degrees(math.atan2(fy - ry, fx - rx))
    pose['root'] = (0.0, back + 2.6)
    pose['pitch'] = pose['pitch'] - lean * 0.6
    S, ov, info = A.build('office', pose)
    hy = math.radians(pose['head_yaw'])
    Hd = info['Hd']
    S.mat('helmet', HELMET, gamma=0.8, outline='#4a3c1c')
    S.mat('band', ['#6b0d1d', '#a31823', '#d7332c'], outline='#40060f')
    sq = (rider == 'ouch') if squash is None else squash
    if sq:   # rammed down over his eyes
        S.ell(Hd((-0.4, 3.6, 0)), (11.8, 9.8, 11.0), hy, 'helmet', 'helm', 0.6)
        S.ell(Hd((0.4, -1.4, 0)), (14.8, 1.6, 13.2), hy, 'helmet', 'helm', 0.6)
        S.ell(Hd((-0.2, 0.4, 0)), (12.0, 1.3, 11.2), hy, 'band')
    else:
        S.ell(Hd((-0.6, 6.4, 0)), (11.0, 7.6, 10.2), hy, 'helmet', 'helm', 0.6)
        S.ell(Hd((0.4, 3.6, 0)), (14.6, 1.5, 13.0), hy, 'helmet', 'helm', 0.6)
        S.ell(Hd((-0.3, 5.2, 0)), (11.4, 1.3, 10.6), hy, 'band')
    his = len(S.matnames)
    c = add(S, J, ox=-SEAT, oy=0.0)
    under = belly(c)

    def both(p, mat, names):
        return under(p, ov(p, mat, names), names)
    out, matpx, dpx = S.render(w, h, x0, y0, ss=ss, overrides=both)
    im = finish(S, out, matpx, dpx, inner=2.2, self_lines={'hair': 1.6})
    keep = (A.W, A.H, A.X0, A.Y0)
    A.W, A.H, A.X0, A.Y0 = w, h, x0, y0
    try:
        if not sq:
            A.face(im, S, matpx, info)
        else:   # the helmet is over his eyes: only the moustache and the shout show
            info2 = dict(info, face='shout')
            A.face(im, S, matpx, info2)
    finally:
        A.W, A.H, A.X0, A.Y0 = keep
    coat(im, S, matpx, c, x0, y0, h)
    if alone:   # thrown off: her pixels go, but for the line around him
        mine = (matpx >= 0) & (matpx < his)
        near = mine.copy()
        near[1:] |= mine[:-1]
        near[:-1] |= mine[1:]
        near[:, 1:] |= mine[:, :-1]
        near[:, :-1] |= mine[:, 1:]
        px = np.array(im)
        px[~near] = 0
        im = Image.fromarray(px)
        im = im.crop(im.getbbox())
    # where things are, in picture pixels
    hm = S.matnames.index('helmet')
    ys, xs = np.nonzero(matpx == hm)
    helmet = (int(xs.min()) + 3, int(xs.max()) - 3, int(ys.min())) if len(ys) else None
    arm = pose['near_arm'][2]
    tau = math.radians(pose['pitch'])
    wx = arm[0] * math.cos(tau) + (arm[1] - 13.5) * math.sin(tau)
    wy = pose['root'][1] - arm[0] * math.sin(tau) + (arm[1] - 13.5) * math.cos(tau)
    hp = A.yaw((wx, wy, arm[2]), math.radians(pose['body_yaw']))
    hand = (int(round(hp[0] - x0)), int(round(y0 + h - hp[1])))
    nose = c['Hd'](14, -2, 0)
    return im, dict(feet=h + y0, seat=-x0, helmet=helmet, hand=hand, nose=(int(round(nose[0] - x0)), int(round(y0 + h - nose[1]))))


POSES = {'stand': STAND, 'crouch': CROUCH, 'guard0': GUARD[0], 'guard1': GUARD[1], 'leap': LEAP, 'fall': FALL, 'chew0': CHEW[0], 'chew1': CHEW[1], 'buck': BUCK, 'lurk': LURK, **{'run%d' % i: gallop(i) for i in range(6)},
         **{'dash%d' % i: dash(i) for i in range(6)}}
SHEET = ['run0+ride', 'run1+ride', 'run2+ride', 'run3+ride', 'run4+ride', 'run5+ride', 'run2+point', 'crouch+cast', 'leap+ride', 'fall+ride',
         'chew0+ride', 'chew1+ride', 'buck+ouch', 'stand+ouch', 'stand', 'chew0', 'chew1', 'run2']


def make(what, ss=4):
    """One frame by name: a pose, or a pose and a rider joined by a plus."""
    name, _, rider = what.partition('+')
    if rider == 'thrown':
        return mounted(POSES[name], 'ouch', ss=ss, alone=True)
    if rider:
        wide = name in ('leap', 'fall')
        return mounted(POSES[name], rider, ss=ss, w=128 if wide else 112, x0=-66 if wide else -60, h=100 if name == 'buck' else 90)
    return frame(POSES[name], ss=ss)


if __name__ == '__main__':
    import json
    import os
    import sys
    out = sys.argv[1]
    os.makedirs(out, exist_ok=True)
    for what in (sys.argv[2:] or SHEET):
        im, info = make(what)
        im.save(os.path.join(out, what.replace('+', '-') + '.png'))
        with open(os.path.join(out, what.replace('+', '-') + '.json'), 'w') as f:
            json.dump(info, f)
        print(what, info)

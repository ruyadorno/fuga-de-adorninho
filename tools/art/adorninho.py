"""Adorninho as a posable figure, rendered to 64x64 pixel-art frames.

The look is the approved character sheet (v4): he is modelled from spheres, cones and
ellipsoids, raymarched with lighting, downsampled to pixel size and mapped onto hand-picked
colour ramps, with the face painted on top. This file adds a small skeleton so one model
gives every animation frame.

Pose space (before the body is turned toward the viewer): x is forward, y is up with the
ground at 0, z is toward the viewer's side of the body. The pelvis sits at `root`.
"""
import math
import numpy as np
from sdf import Scene, finish, hx


def yaw(p, a):
    x, y, z = p
    c, s = math.cos(a), math.sin(a)
    return np.array([x * c - z * s, y, x * s + z * c])


RX, RY, RZ = 9.5, 10.3, 8.8  # head: front-back, height, width
THIGH, SHIN, FOOT = 7.0, 6.4, 4.1
UPPER, FORE = 6.0, 5.0

# Each lock: points from root to tip in head space (x forward, y up, z toward the near ear), and root radius.
HAIR = [
    # bangs: curved, pointed, falling over the forehead (long, short, long)
    ([(7.6, 9.0, 0.4), (11.0, 5.4, 1.0), (10.5, 1.4, 1.8)], 3.3),
    ([(7.0, 9.4, 3.0), (10.2, 6.2, 4.2), (10.2, 4.2, 4.5)], 2.8),
    ([(5.8, 9.2, 5.6), (8.6, 5.0, 7.4), (7.8, 1.2, 8.3)], 3.3),
    ([(7.4, 9.2, -2.6), (10.5, 6.2, -3.6), (10.5, 4.4, -3.9)], 2.6),
    ([(6.4, 9.0, -5.0), (9.4, 5.0, -6.8), (8.9, 1.6, -7.4)], 3.0),
    # short locks in front of the ears, tips curving toward the cheek
    ([(1.6, 5.5, 8.4), (2.4, 1.0, 9.6), (3.2, -2.0, 9.6), (4.6, -4.2, 8.8)], 2.8),
    ([(1.0, 5.5, -8.5), (1.4, 1.0, -10.2), (2.2, -2.0, -10.8), (3.6, -4.0, -10.8)], 2.8),
    ([(-1.0, 8.5, -6.0), (0.0, 5.0, -10.0), (0.2, 2.4, -11.6), (1.0, 1.2, -12.6)], 3.0),
    # near side and back: hug the head, then peel away into short pointed flicks
    ([(-4.5, 8.5, 4.0), (-6.5, 5.4, 7.6), (-7.8, 3.2, 9.4), (-9.6, 2.2, 11.4)], 3.0),
    ([(-3.5, 6.0, 7.0), (-4.6, 2.0, 8.8), (-5.8, -0.6, 9.8), (-7.8, -2.0, 11.8)], 3.1),
    ([(-3.5, 1.0, 7.6), (-4.6, -2.4, 8.6), (-5.8, -4.6, 9.4), (-7.8, -5.8, 11.0)], 2.9),
    ([(-7.0, -1.0, 4.5), (-8.0, -4.6, 6.0), (-8.8, -6.6, 7.0), (-10.2, -8.0, 8.6)], 2.8),
]

DEFAULT = dict(
    root=(0.0, 13.5),   # pelvis in pose space
    pitch=0.0,          # torso lean in degrees, forward is positive
    body_yaw=30.0,      # how far the body turns toward the viewer
    head_yaw=60.0,
    head_pitch=None,    # degrees; None follows the torso
    head_tilt=0.0,      # radians; positive looks up
    near_arm=(0.0, 20.0),   # (upper arm, forearm) in degrees from straight down, forward positive; or 3 points
    far_arm=(0.0, 20.0),
    near_foot=(0.2, 2.4, 0.0),  # ankle x, ankle y, foot angle in degrees (0 flat, positive toe up); or 4 points
    far_foot=(0.2, 2.4, 0.0),
    tie='hang',         # 'hang' or 'fly'
    tie_flap=0.0,       # moves the flying tie's tip up and down
    face='smile',       # 'smile', 'ouch', 'blink', 'grit', 'sad'; with a moustache also 'shout', 'content', 'grin'
    stance=3.0,         # half the distance between the feet, across the body
)


def solve_leg(hip, ankle):
    """Knee position for a two-bone leg, bending forward."""
    hx, hy = hip
    ax, ay = ankle
    dx, dy = ax - hx, ay - hy
    d = math.hypot(dx, dy)
    reach = THIGH + SHIN - 0.05
    if d > reach:
        ax, ay = hx + dx / d * reach, hy + dy / d * reach
        dx, dy, d = ax - hx, ay - hy, reach
    a = (THIGH ** 2 - SHIN ** 2 + d ** 2) / (2 * d)
    h = math.sqrt(max(THIGH ** 2 - a ** 2, 0.0))
    mx, my = hx + dx * a / d, hy + dy * a / d
    return (mx - dy / d * h, my + dx / d * h), (ax, ay)


def build(outfit='office', pose=None):
    P = dict(DEFAULT)
    P.update(pose or {})
    S = Scene()
    S.mat('skin',  ['#9a4f3c', '#cf7f55', '#eaa474', '#f8c497', '#ffddb8', '#fff0d6'], gamma=0.9, outline='#5a2a22')
    S.mat('hair',  ['#06060a', '#0e0e16', '#191924', '#282838', '#3e3e56', '#6a6a8c'], spec=0.6, gamma=1.35, outline='#020204')
    S.mat('blush', ['#f09a84', '#f7a890'], outline='#5a2a22')
    S.mat('shirt', ['#6f80b0', '#a3b4dc', '#cfdaf2', '#eef3ff', '#ffffff'], gamma=0.9, outline='#3c4870')
    S.mat('tie',   ['#6b0d1d', '#a31823', '#d7332c', '#f25f45', '#ff9a78'], gamma=0.95, outline='#40060f')
    S.mat('trou',  ['#10131f', '#1a1f33', '#262d4a', '#353f66', '#4a5788'], gamma=1.3, outline='#080a12')
    S.mat('belt',  ['#1c0e06', '#3a200e', '#5c3818'], outline='#0e0703')
    S.mat('buckle', ['#b07a10', '#f0c030', '#fff0a0'], spec=1.0, outline='#5a3a04')
    S.mat('shoe',  ['#0c0b13', '#191726', '#2c2a44', '#55537e', '#9a98c8'], spec=1.0, gamma=1.2, outline='#06050a')
    S.mat('aloha', ['#7a1020', '#b01e22', '#dd3a28', '#f4623a', '#ff9360'], gamma=0.95, outline='#480a12')
    S.mat('flower', ['#d08a10', '#f4b81e', '#ffd84a', '#fff09a'], gamma=0.8, outline='#7a4a0a')
    S.mat('tee',   ['#8a98c0', '#c0cce8', '#e8eefa', '#ffffff'], gamma=0.85, outline='#4a5680')
    S.mat('shorts', ['#16326e', '#1f4a9a', '#2c66c8', '#4a8ae8', '#86b6ff'], gamma=1.0, outline='#0c1c44')
    S.mat('sole',  ['#0c0b13', '#1c1a2a', '#38364e'], outline='#06050a')
    S.mat('bead',  ['#1f6a3a', '#3fae5a', '#b8f0a0'], spec=1.0, outline='#0e3a1e')
    S.mat('tray',  ['#5a6478', '#8e9ab0', '#c4cede', '#f4f8ff'], spec=1.0, outline='#2a3040')
    S.mat('cup',   ['#b8c0d0', '#e8ecf4', '#ffffff'], outline='#5a6478')
    for name, ramp in (P.get('mats') or {}).items():   # other people in the office: same build, other colours
        S.mats[name]['ramp'] = [hx(c) for c in ramp]

    by = math.radians(P['body_yaw'])
    hy = math.radians(P['head_yaw'])
    tau = math.radians(P['pitch'])
    px, py = P['root']
    ct, st = math.cos(tau), math.sin(tau)

    def B2(x, y):
        """Body-local point (as on the standing figure, pelvis at y = 13.5) to pose space."""
        dy = y - 13.5
        return px + x * ct + dy * st, py - x * st + dy * ct

    def B(p):
        x, y, z = p
        wx, wy = B2(x, y)
        return yaw((wx, wy, z), by)

    def G(x, y, z):
        """Pose space to model space."""
        return yaw((x, y, z), by)

    # ---- head: sits on the neck, with its own pitch so it can stay level when the body leans
    hp = tau if P['head_pitch'] is None else math.radians(P['head_pitch'])
    nx, ny = B2(0.8, 24.5)
    ch, sh = math.cos(hp), math.sin(hp)
    hcx, hcy = nx + 0.8 * ch + 9.7 * sh, ny - 0.8 * sh + 9.7 * ch
    HC = G(hcx, hcy, 0)

    def Hd(p):
        x, y, z = p
        t = P['head_tilt']
        x, y = x * math.cos(t) - y * math.sin(t), x * math.sin(t) + y * math.cos(t)
        return HC + yaw((x, y, z), hy)

    office = outfit == 'office'
    rip = outfit == 'rip'
    aloha = outfit == 'aloha'
    S.ell(HC, (RX, RY, RZ), hy, 'skin', 'head')
    for sg in (1, -1):
        S.sphere(Hd((-0.8, -1.4, (RZ - 0.4) * sg)), 2.2, 'skin', 'head', 1.0)
        a2 = math.radians(50) * sg
        S.sphere(Hd((RX * 0.88 * math.cos(a2), -4.3, RZ * 0.88 * math.sin(a2))), P.get('cheek', 1.6), 'blush')
    S.sphere(Hd((RX * 0.99, -2.7, 0.0)), 1.55, 'skin', 'head', 0.9)   # nose
    S.ell(Hd((-1.7, 2.1, 0)), (10.3, 10.9, 9.6), hy, 'hair', 'hair')

    def lock(pts, r, tip=0.3, k=0.3):
        n = len(pts) - 1
        for i in range(n):
            S.cone(Hd(pts[i]), Hd(pts[i + 1]), r + (tip - r) * i / n, r + (tip - r) * (i + 1) / n, 'hair', 'hair', k)
    if P.get('hair', 'locks') == 'locks':
        for pts, r in HAIR:
            lock(pts, r)
    elif P.get('hair') == 'slick':   # combed flat back: the cap alone, and a quiff
        lock([(7.6, 9.4, 0.5), (4.0, 12.6, 0.8), (-2.0, 12.4, 0.6)], 3.0, tip=2.0)
    else:   # short and curly
        for a in range(0, 360, 40):
            for el, rad in ((35, 3.4), (65, 3.2)):
                ca, ce = math.radians(a), math.radians(el)
                S.sphere(Hd((-1.7 + 9.6 * math.cos(ce) * math.cos(ca), 2.6 + 10.2 * math.sin(ce), 9.0 * math.cos(ce) * math.sin(ca))), rad, 'hair', 'hair', 0.8)

    # ---- torso
    top = 'shirt' if office else 'aloha'
    S.cone(B((0, 14.2, 0)), B((0.6, 22.2, 0)), 5.4, 6.0, top, 'torso')
    if office or rip:
        S.cone(B((0, 13.3, 0)), B((0, 14.3, 0)), 5.65, 5.7, 'belt')
        S.sphere(B((5.6, 13.8, 0.2)), 1.15, 'buckle')
    if office:
        for sg in (1, -1):   # collar points
            S.cone(B((5.2, 24.2, 2.2 * sg)), B((6.4, 22.2, 1.0 * sg)), 1.5, 0.7, 'shirt', 'collar%d' % sg)
        if P['tie'] != 'none':
            S.sphere(B((6.5, 22.7, 0.1)), 1.45, 'tie')   # knot
        if P['tie'] == 'none':
            pass
        elif P['tie'] == 'fly':   # blown back over the shoulder
            f = P['tie_flap']
            S.cone(B((6.6, 22.3, 0.5)), B((3.0, 22.4, 6.4)), 1.2, 1.5, 'tie', 'tie', 0.6)
            S.cone(B((3.0, 22.4, 6.4)), B((-5.2, 24.6 + f * 0.6, 8.2)), 1.5, 1.3, 'tie', 'tie', 0.6)
            S.cone(B((-5.2, 24.6 + f * 0.6, 8.2)), B((-9.6, 27.2 + f * 1.8, 7.8)), 1.3, 0.4, 'tie', 'tie', 0.6)
        else:
            S.cone(B((6.7, 22.2, 0.1)), B((6.5, 17.0, 0.1)), 1.2, 1.75, 'tie', 'tie', 0.4)
            S.cone(B((6.5, 17.0, 0.1)), B((6.3, 15.2, 0.1)), 1.75, 0.4, 'tie', 'tie', 0.4)
    else:
        S.cone(B((4.7, 24.0, 0)), B((5.3, 15.0, 0)), 2.8, 2.6, 'tee')   # white tee in the open shirt
        for k in range(-3, 4):   # bead necklace
            a = math.radians(k * 22)
            S.sphere(B((2.3 + 4.0 * math.cos(a), 25.0 - 1.9 * math.cos(a), 4.7 * math.sin(a))), 0.9, 'bead')
    if aloha:
        S.cone(B((0, 12.6, 0)), B((0, 14.6, 0)), 5.7, 5.6, 'shorts', 'pelvis')
    if rip:
        op = P.get('open', 1.0)   # how far the shirt halves are thrown open
        for sg in (1, -1):
            S.cone(B((-0.5, 23.5, 6.2 * sg)), B((-1.0, 16.5, (6.5 + 6.0 * op) * sg)), 2.4, 3.2, 'shirt', 'flap%d' % sg, 1.0)
            S.cone(B((-1.0, 16.5, (6.5 + 6.0 * op) * sg)), B((-2.4, 11.5, (7.0 + 8.0 * op) * sg)), 3.2, 1.2, 'shirt', 'flap%d' % sg, 1.0)
        tx, ty, tz = P.get('tie_at', (2, 40, 17))   # the tie, torn off and flying away
        S.sphere(B((tx, ty, tz)), 1.7, 'tie')
        S.cone(B((tx, ty + 1, tz)), B((tx - 2, ty + 6, tz + 4)), 1.5, 1.9, 'tie', 'tie', 0.6)
        S.cone(B((tx - 2, ty + 6, tz + 4)), B((tx - 1, ty + 12, tz + 3)), 1.9, 0.5, 'tie', 'tie', 0.6)

    # ---- arms
    for arm, sg, ze, zh in (('near_arm', 1, 7.4, 8.0), ('far_arm', -1, 6.8, 6.2)):
        spec = P[arm]
        if len(spec) == 3:   # explicit body-local points
            s, e, hnd = [B(p) for p in spec]
        else:
            ua, fa = math.radians(spec[0]), math.radians(spec[1])
            sx, sy = B2(0.2, 23)
            ex, ey = sx + UPPER * math.sin(ua), sy - UPPER * math.cos(ua)
            hx_, hy_ = ex + FORE * math.sin(fa), ey - FORE * math.cos(fa)
            s, e, hnd = G(sx, sy, 5.9 * sg), G(ex, ey, ze * sg), G(hx_, hy_, zh * sg)
        if office or rip:   # sleeves rolled to the elbow
            S.cone(s, e, 2.8, 2.6, 'shirt', arm, 0.8)
            S.sphere(e, 2.75, 'shirt', arm, 0.8)
            S.cone(e + (hnd - e) * 0.25, hnd, 2.1, 2.0, 'skin', arm + 's', 0.8)
        else:
            S.cone(s, s + (e - s) * 0.75, 2.9, 2.9, 'aloha', arm, 0.8)
            S.cone(s + (e - s) * 0.6, e, 2.1, 2.0, 'skin', arm + 's', 0.8)
            S.cone(e, hnd, 2.0, 1.9, 'skin', arm + 's', 0.8)
        S.sphere(hnd, 2.4, 'skin', arm + 'h')

    # ---- legs
    for leg, foot, sg in (('near_leg', 'near_foot', 1), ('far_leg', 'far_foot', -1)):
        spec = P[foot]
        z = P['stance'] * sg
        if len(spec) == 4:   # explicit body-local points
            hip, knee, ank, toe = [B(p) for p in spec]
            fdir = np.array([1.0, 0.0])
        else:
            hip2 = B2(0, 13.5)
            knee2, ank2 = solve_leg(hip2, (spec[0], spec[1]))
            fa = math.radians(spec[2])
            fdir = np.array([math.cos(fa), math.sin(fa)])
            toe2 = (ank2[0] + FOOT * fdir[0], ank2[1] + FOOT * fdir[1])
            hip, knee, ank, toe = G(hip2[0], hip2[1], z * 0.93), G(knee2[0], knee2[1], z), G(ank2[0], ank2[1], z), G(toe2[0], toe2[1], z)
        if office or rip:
            S.cone(hip, knee, 3.0, 2.6, 'trou', leg, 0.8)
            S.cone(knee, ank, 2.6, 2.3, 'trou', leg, 0.8)
            S.cone(ank, toe, 2.3, 2.0, 'shoe', leg + 'f', 0.5)
            S.sphere(ank, 2.35, 'shoe', leg + 'f', 0.5)
        else:
            S.cone(hip, hip + (knee - hip) * 0.85, 3.3, 3.2, 'shorts', leg, 0.8)
            S.cone(hip + (knee - hip) * 0.7, knee, 2.4, 2.3, 'skin', leg + 's', 0.8)
            S.cone(knee, ank, 2.3, 2.0, 'skin', leg + 's', 0.8)
            S.cone(ank, toe, 2.0, 1.8, 'skin', leg + 's', 0.8)
            d = np.array([fdir[1] * 1.7 * math.cos(by), -fdir[0] * 1.7, fdir[1] * 1.7 * math.sin(by)])   # sandal sole under the foot
            S.cone(ank + d + (ank - toe) * 0.45, toe + d + (toe - ank) * 0.3, 1.35, 1.35, 'sole')
    if office or rip:
        S.cone(B((0, 12.2, 0)), B((0, 13.4, 0)), 5.5, 5.5, 'trou', 'pelvis')
    if P.get('tray'):   # a tray of cafezinho held out in front
        tx, ty, tz = P['tray']
        S.ell(B((tx, ty, tz)), (8.0, 0.8, 5.0), by, 'tray')
        for k in (-1, 0, 1):
            S.cone(B((tx + k * 4.4, ty + 0.8, tz + (0.8 if k else -0.6))), B((tx + k * 4.4, ty + 3.4, tz + (0.8 if k else -0.6))), 1.3, 1.7, 'cup', 'cup%d' % k)

    fl = [B(p) for p in ((3.5, 20.5, 4.6), (-2.5, 17.5, 5.2), (0.5, 15.2, 5.0), (-4.8, 21.5, 2.5), (2.5, 17.0, -5.0), (-1.0, 21.0, -5.4), (5.0, 18.5, 2.8),
                         (0.8, 24.5, 6.2), (-2.5, 23.5, 7.6), (0.8, 24.5, -6.2), (-5.0, 15.5, -1.0), (-5.5, 19.0, 0.5))]

    def overrides(p, mat, names):
        if office:
            return mat
        ai, fi = names.index('aloha'), names.index('flower')
        m = mat.copy()
        for f in fl:
            m = np.where((mat == ai) & (np.linalg.norm(p - f, axis=-1) < 1.7), fi, m)
        return m
    return S, overrides, dict(Hd=Hd, face=P['face'], brows=P.get('brows'), moustache=P.get('moustache'),
                              skin=S.mats['skin']['ramp'] if P.get('mats') and 'skin' in P['mats'] else None)


W, H, X0, Y0 = 64, 64, -32, -3
FEET_ROW = H + Y0   # image row of the ground line (61)
NOSE = [(0, 0, (255, 240, 214)), (1, 0, (207, 127, 85)), (1, 1, (176, 96, 66)), (0, 1, (234, 164, 116)), (-1, 0, (255, 221, 184))]


def face(im, S, matpx, info, shift=0.0):
    px = im.load()
    Hd = info['Hd']
    mode = info['face']
    skin = {S.matnames.index('skin'), S.matnames.index('blush')}

    def proj(az, el):
        a, e = math.radians(az), math.radians(el)
        p = Hd((RX * math.cos(e) * math.cos(a), RY * math.sin(e), RZ * math.cos(e) * math.sin(a)))
        return p[0] - X0 + shift, (Y0 + H) - p[1]

    def put(x, y, col):
        x, y = int(round(x)), int(round(y))
        if 0 <= x < W and 0 <= y < H and matpx[y, x] in skin:
            px[x, y] = col + (255,)
    DARK, HI, GLOSS = (22, 16, 34), (255, 255, 255), (70, 66, 130)
    eyes = []
    for az in (27, -27):
        cx, cy = proj(az, 1)
        ex, _ = proj(az + 9, 1)
        wide = 3 if abs(ex - cx) > 1.0 else 2
        x0 = int(round(cx - wide / 2 + 0.01))
        y0 = int(round(cy - 2.5))
        eyes.append((x0, y0, wide))
        if mode == 'ouch':      # eyes squeezed shut: > <
            pts = [(0, 1), (1, 2), (0, 3)] if az < 0 else [(wide - 1, 1), (wide - 2, 2), (wide - 1, 3)]
            if wide == 3:
                pts += [(2, 2)] if az < 0 else [(0, 2)]
            for i, j in pts:
                put(x0 + i, y0 + j, DARK)
            continue
        if mode == 'grin':      # laughing: eyes shut into two arches
            for i in range(wide):
                put(x0 + i, y0 + 1, DARK)
            put(x0 - 1, y0 + 2, DARK)
            put(x0 + wide, y0 + 2, DARK)
            continue
        if mode == 'blink':     # closed, happy eyes
            for i in range(wide):
                put(x0 + i, y0 + 3, DARK)
            continue
        if mode == 'sad':       # looking at the floor: heavy lids over half an eye
            for i in range(wide):
                put(x0 + i, y0 + 2, (150, 86, 62))
                put(x0 + i, y0 + 3, DARK)
                put(x0 + i, y0 + 4, DARK)
            continue
        for j in range(5):
            for i in range(wide):
                if wide == 3 and j in (0, 4) and i in (0, 2):
                    continue
                put(x0 + i, y0 + j, DARK)
        put(x0 if wide == 2 else x0 + 1, y0 + 1, HI)
        put(x0 + wide - 1, y0 + 3, GLOSS)
    if info.get('brows') == 'soft':    # brows lifted clear of the eyes: nothing left to be cross about
        for x0, y0, wide in eyes:
            for i in range(0, wide + 1):
                put(x0 + i, y0 - 2, info.get('brow_colour', (58, 54, 70)))
    if info.get('brows') == 'angry':   # heavy brows that dip toward the nose
        mid = sum(x0 + wide / 2 for x0, _, wide in eyes) / 2
        for x0, y0, wide in eyes:
            inner = 1 if x0 + wide / 2 < mid else -1
            for i in range(-1, wide + 1):
                near_nose = (i - (wide - 1) / 2) * inner > 0
                put(x0 + i, y0 - 2 + (1 if near_nose else 0), info.get('brow_colour', (58, 54, 70)))
                put(x0 + i, y0 - 1 + (1 if near_nose else 0), info.get('brow_colour', (58, 54, 70)))
    nx, ny = proj(5, -13)
    nx, ny = int(round(nx)), int(round(ny))
    nose = NOSE
    if info.get('skin') is not None:
        r_ = [tuple(int(v) for v in c) for c in info['skin']]
        nose = [(0, 0, r_[5]), (1, 0, r_[1]), (1, 1, r_[0]), (0, 1, r_[2]), (-1, 0, r_[4])]
    for dx, dy, col in nose:
        put(nx + dx, ny + dy, col)
    lx, ly = proj(21, -31.5)
    rx, ry = proj(-21, -31.5)
    x0, x1 = int(round(min(lx, rx))), int(round(max(lx, rx)))
    y0 = int(round((ly + ry) / 2)) - 1
    wd = x1 - x0 + 1
    if info.get('moustache'):   # a thick moustache and a hard mouth under it
        light, dark = (214, 214, 228), (150, 150, 170)
        red = (110, 20, 30)
        if mode == 'grin':      # a smile nobody can miss: the moustache lifted over two rows of teeth, and the mouth open under them
            for i in range(-1, wd + 1):
                put(x0 + i, y0 - 2, dark)
                put(x0 + i, y0 - 1, dark)
                put(x0 + i, y0, (255, 255, 255))
                put(x0 + i, y0 + 1, (255, 255, 255))
            for j in (-1, 0, 1):
                put(x0 - 2, y0 + j, light if j < 0 else red)
                put(x1 + 2, y0 + j, light if j < 0 else red)
            for j in (2, 3, 4):
                for i in range(-1 + (j - 2), wd + 1 - (j - 2)):
                    put(x0 + i, y0 + j, (236, 110, 100) if j == 3 and 0 < i < wd - 1 else red)
            return
        for i in range(-1, wd + 1):
            put(x0 + i, y0 - 1, light)
            put(x0 + i, y0, dark if 0 <= i < wd else light)
        put(x0 - 2, y0, light)
        put(x1 + 2, y0, light)
        if mode == 'content':   # pleased: a small smile under it, a row of teeth and its corners up
            for i in range(0, wd):
                put(x0 + i, y0 + 1, (255, 255, 255))
            put(x0 - 1, y0 + 1, red)
            put(x1 + 1, y0 + 1, red)
            for i in range(0, wd):
                put(x0 + i, y0 + 2, red)
            return
        if mode == 'shout':     # bellowing: the mouth wide open under it
            for j in (1, 2, 3):
                for i in range(1, wd - 1):
                    put(x0 + i, y0 + j, (236, 110, 100) if j == 3 and 1 < i < wd - 2 else (110, 20, 30))
            return
        for i in range(1, wd - 1):
            put(x0 + i, y0 + 2, (110, 20, 30))
        return
    if mode == 'sad':           # a small mouth, corners down
        cx = (x0 + x1) // 2
        for i in (-1, 0, 1):
            put(cx + i, y0 + 1, (110, 20, 30))
        put(cx - 2, y0 + 2, (150, 70, 50))
        put(cx + 2, y0 + 2, (150, 70, 50))
        return
    if mode == 'ouch':          # a small round shout
        cx = (x0 + x1) // 2
        for j in range(3):
            for i in range(3):
                put(cx - 1 + i, y0 + j, (110, 20, 30) if (i, j) != (1, 1) else (236, 110, 100))
        return
    if mode == 'grit':          # effort: a firm, closed mouth, set in a half smile
        for i in range(1, wd - 1):
            put(x0 + i, y0 + 1, (110, 20, 30))
        put(x0, y0, (110, 20, 30))
        put(x1, y0, (110, 20, 30))
        for i in range(2, wd - 2):
            put(x0 + i, y0 + 2, (207, 127, 85))   # the lip's shadow
        return
    for j, (off, n, kind) in enumerate([(0, wd, 'teeth'), (0, wd, 'dark'), (1, wd - 2, 'tongue'), (2, wd - 4, 'dark2')]):
        for i in range(max(n, 0)):
            col = {'teeth': (255, 255, 255), 'dark': (110, 20, 30), 'dark2': (80, 12, 24)}.get(kind)
            if kind == 'tongue':
                col = (236, 110, 100) if 0 < i < n - 1 else (110, 20, 30)
            put(x0 + off + i, y0 + j, col)
    put(x0 - 1, y0, (150, 70, 50))
    put(x1 + 1, y0, (150, 70, 50))


def sprite(outfit='office', pose=None, ss=4, shift=0.0):
    """One 64x64 frame. `shift` slides the figure sideways inside the frame, in pixels."""
    S, ov, info = build(outfit, pose)
    out, matpx, dpx = S.render(W, H, X0 - shift, Y0, ss=ss, overrides=ov)
    im = finish(S, out, matpx, dpx, self_lines={'hair': 1.6})
    face(im, S, matpx, info, shift)
    return im

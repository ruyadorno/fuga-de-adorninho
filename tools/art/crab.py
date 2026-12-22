"""The boss of Scenario 4: the same boss, now on the back of a giant guaiamum, the blue land crab of the Brazilian coast.

It is seen from the front, because a crab walks sideways: along the beach is the way it goes anyway.
He sits on its shell in a red plastic chair from the bar, lashed down, with a rein to each eye stalk.
One claw is far bigger than the other. That is the one that matters: when it comes down and sticks
in the sand its flat top is pale, like everything that can be stood on.

make(pose) returns (image, info). The image's bottom row is the sand. info says where the middle
of the shell is ('seat'), where his head is ('head': left, right, top row) and, when the claw is
stuck, the row and the ends of its top ('claw').
"""
import math
import os
import random

from PIL import Image

from beach_things import PLASTIC, cap
from paint import C, Painter, pixels, pop

HERE = os.path.dirname(os.path.abspath(__file__))
W, H = 210, 140
CX = 118
SHELL = [(0, C('#a8c8ff')), (0.35, C('#6480e8')), (0.75, C('#3c40a8')), (1, C('#24246c'))]
LIMB = [(0, C('#8ca4f4')), (0.5, C('#4c58c4')), (1, C('#2c2c7c'))]
CLAW = [(0, C('#ffffff')), (0.4, C('#d8d8ff')), (0.8, C('#9c98e0')), (1, C('#6c64b8'))]
TIP = '#ff9a3c'


def seg(P, a, b, w0, w1, stops=LIMB):
    """One joint of a limb: a tapering stick from a to b."""
    dx, dy = b[0] - a[0], b[1] - a[1]
    n = math.hypot(dx, dy) or 1
    nx, ny = -dy / n, dx / n
    P.gpoly([(a[0] + nx * w0, a[1] + ny * w0), (b[0] + nx * w1, b[1] + ny * w1), (b[0] - nx * w1, b[1] - ny * w1), (a[0] - nx * w0, a[1] - ny * w0)], stops)
    P.ell((a[0] - w0, a[1] - w0, a[0] + w0, a[1] + w0), stops[1][1])


def pincer(P, wrist, ang, size=1.0, gape=0.5, stuck=False):
    """A claw: a fat palm and two fingers. ang is where the fingers point, in degrees (0: right, 90: down). Returns the palm's box."""
    a = math.radians(ang)
    ux, uy = math.cos(a), math.sin(a)
    vx, vy = -uy, ux
    L, Wd = 17 * size, 9.5 * size
    px, py = wrist[0] + ux * L * 0.5, wrist[1] + uy * L * 0.5

    def at(u, v):
        return px + ux * u + vx * v, py + uy * u + vy * v
    for sg, g in ((1, gape), (-1, gape * 0.35)):           # the fingers: the upper one moves
        root = at(L * 0.35, sg * Wd * 0.45)
        tip = at(L * 1.75, sg * (Wd * 0.12 + g * Wd * 1.3))
        midp = at(L * 1.0, sg * (Wd * 0.95 + g * Wd * 0.8))
        inner = at(L * 0.7, sg * (Wd * 0.02 + g * Wd * 0.45))
        P.gpoly([root, midp, tip, inner], CLAW)
        P.poly([at(L * 1.38, sg * (Wd * 0.62 + g * Wd * 1.1)), tip, at(L * 1.3, sg * (Wd * 0.1 + g * Wd * 0.95))], C(TIP))
        for k in range(3):                                   # teeth
            tx, ty = at(L * (0.72 + k * 0.2), sg * (Wd * 0.08 + g * Wd * (0.5 + k * 0.22)))
            P.ell((tx - 0.9, ty - 0.9, tx + 0.9, ty + 0.9), C('#ffffff'))
    box = [min(q[0] for q in (at(-L * 0.5, -Wd), at(L * 0.5, -Wd), at(-L * 0.5, Wd), at(L * 0.5, Wd))), min(q[1] for q in (at(-L * 0.5, -Wd), at(L * 0.5, -Wd), at(-L * 0.5, Wd), at(L * 0.5, Wd))),
           max(q[0] for q in (at(-L * 0.5, -Wd), at(L * 0.5, -Wd), at(-L * 0.5, Wd), at(L * 0.5, Wd))), max(q[1] for q in (at(-L * 0.5, -Wd), at(L * 0.5, -Wd), at(-L * 0.5, Wd), at(L * 0.5, Wd)))]
    P.gell((px - L * 0.62, py - Wd, px + L * 0.62, py + Wd), CLAW)
    P.ell((px - L * 0.4, py - Wd * 0.8, px + L * 0.2, py - Wd * 0.2), C('#ffffff', 170))
    for k in range(4):                                       # the knobs along its back
        kx, ky = at(-L * 0.3 + k * L * 0.22, -Wd * 0.9)
        P.ell((kx - 1.2, ky - 1.2, kx + 1.2, ky + 1.2), C('#c0bcf0'))
    return box


def bust():
    import truck
    return truck.bust()


POSES = {
    # big: wrist of the big claw (from the shell's middle, up is negative), where it points, how far open; tilt of the shell; lift: which legs are up
    'walk0': dict(big=(-58, -18, 150, 0.45), small=(50, -14, 20, 0.4), legs=0, bob=0),
    'walk1': dict(big=(-58, -20, 150, 0.6), small=(50, -16, 20, 0.2), legs=1, bob=1),
    'raise': dict(big=(-50, -64, 200, 1.0), small=(52, -20, 10, 0.7), legs=0, bob=-2, glare=True),
    'slam': dict(big=(-48, 2, 90, 0.2), small=(50, -10, 30, 0.3), legs=0, bob=14, stuck=True),
    'hit': dict(big=(-48, 2, 90, 0.2), small=(54, -30, -40, 0.9), legs=1, bob=16, stuck=True, ouch=True),
    'dig': dict(big=(-40, 14, 150, 0.3), small=(40, 14, 20, 0.3), legs=0, bob=34, buried=True),
}


def make(pose='walk0', rider=True):
    p = POSES[pose]
    P = Painter(W, H)
    bob = p['bob']
    top = H - 62 + bob                    # the top of the shell
    cy = top + 18
    ground = H - 1
    buried = p.get('buried')
    # the legs, four a side, behind the shell
    if not buried:
        for sg in (-1, 1):
            for k in range(4):
                up = 5 if (k + p['legs'] + (0 if sg < 0 else 1)) % 2 == 0 else 0
                hip = (CX + sg * (24 + k * 3.4), cy + 6 + k * 1.6)
                knee = (CX + sg * (40 + k * 5.6 + bob * 0.5), cy - 6 + k * 4.4 - up * 0.6 - max(0, bob - 4) * 0.5)
                foot = (CX + sg * (46 + k * 6.6 + bob * 0.9), ground - up)
                seg(P, hip, knee, 3.4, 2.6)
                seg(P, knee, foot, 2.6, 1.0)
                P.poly([(foot[0] - 1.6, foot[1] - 5), (foot[0] + 1.6, foot[1] - 5), (foot[0] + sg * 0.6, foot[1] + 0.6)], C(TIP))
    # the small claw
    sx, sy, sa, sgp = p['small']
    shoulder = (CX + 30, cy + 4)
    elbow = ((shoulder[0] + CX + sx) / 2 + 3, (shoulder[1] + cy + sy) / 2 - 7)
    seg(P, shoulder, elbow, 3.6, 3.0)
    seg(P, elbow, (CX + sx, cy + sy), 3.0, 2.6)
    pincer(P, (CX + sx, cy + sy), sa, 0.6, sgp)
    # the chair on its back, and the ropes that hold it there
    if rider:
        hi, midc, lo = PLASTIC['red']
        bx = CX + 2
        P.grr((bx - 11, top - 25, bx + 11, top + 2), 2, [(0, C(hi)), (0.5, C(midc)), (1, C(lo))])
        for k in range(3):
            P.rr((bx - 6 + k * 4.6, top - 21, bx - 3.4 + k * 4.6, top - 8), 0.8, C(lo))
    # the shell
    P.gell((CX - 40, top, CX + 40, top + 40), SHELL)
    P.gpoly([(CX - 38, cy), (CX - 30, cy + 15), (CX - 12, cy + 22), (CX + 12, cy + 22), (CX + 30, cy + 15), (CX + 38, cy)], [(0, C('#4c58c4')), (1, C('#24246c'))])
    P.ell((CX - 30, top + 3, CX + 6, top + 14), C('#d8e8ff', 110), blur=1.2)                 # the light on it
    r = random.Random(5)
    for _ in range(26):
        x, y = CX + r.uniform(-32, 32), top + r.uniform(5, 24)
        P.ell((x - 0.8, y - 0.6, x + 0.8, y + 0.6), C('#c8d8ff', 150))
    P.line([(CX - 13, top + 13), (CX - 8, top + 19), (CX + 8, top + 19), (CX + 13, top + 13)], C('#2c2c7c', 190), 1.2)   # the mark on a crab's back
    P.gpoly([(CX - 22, cy + 9), (CX + 22, cy + 9), (CX + 14, cy + 21), (CX - 14, cy + 21)], [(0, C('#fff4dc')), (1, C('#d8c4a0'))])   # its face plate
    for x in (-6, 0, 6):
        P.rect(CX + x - 0.4, cy + 11, CX + x + 0.4, cy + 20, C('#a89070'))
    P.rr((CX - 7, cy + 13, CX + 7, cy + 18.6), 1, C('#6a4c3c'))
    if rider:
        P.line([(CX - 30, top + 8), (CX + 34, top + 8)], C('#f0d488'), 1.2)                  # the lashing
        P.line([(CX - 22, top + 4), (CX - 8, top + 14)], C('#f0d488'), 1.0)
        P.line([(CX + 26, top + 4), (CX + 12, top + 14)], C('#f0d488'), 1.0)
    # the eyes, on their stalks
    eyes = []
    for sg in (-1, 1):
        base, tip = (CX + sg * 13, top + 9), (CX + sg * 17, top - 5 + (3 if p.get('ouch') else 0))
        P.line([base, tip], C('#3c40a8'), 3.0)
        P.line([(base[0] - 0.7, base[1]), (tip[0] - 0.7, tip[1])], C('#8ca4f4'), 1.1)
        P.gell((tip[0] - 3.6, tip[1] - 5, tip[0] + 3.6, tip[1] + 3), [(0, C('#3c3448')), (1, C('#100c18'))])
        if p.get('ouch'):
            P.line([(tip[0] - 2, tip[1] - 3), (tip[0] + 2, tip[1] + 1)], C('#ffffff'), 0.9)
            P.line([(tip[0] + 2, tip[1] - 3), (tip[0] - 2, tip[1] + 1)], C('#ffffff'), 0.9)
        else:
            P.ell((tip[0] - 2.6, tip[1] - 4.2, tip[0] + 0.2, tip[1] - 1.2), C('#ffffff'))
        if p.get('glare'):                 # brows, when it means it
            P.line([(tip[0] - sg * 4.6, tip[1] - 7), (tip[0] + sg * 3.4, tip[1] - 3.4)], C('#24246c'), 1.6)
        eyes.append(tip)
    # the big claw, in front of everything
    bxw, byw, ba, bg = p['big']
    shoulder = (CX - 30, cy + 4)
    wrist = (CX + bxw, cy + byw)
    elbow = ((shoulder[0] + wrist[0]) / 2 - 6, (shoulder[1] + wrist[1]) / 2 - 12 + (0 if byw > -40 else 14))
    seg(P, shoulder, elbow, 7.0, 6.0, CLAW)
    seg(P, elbow, wrist, 6.0, 5.2, CLAW)
    box = pincer(P, wrist, ba, 1.25, bg, p.get('stuck'))
    info = dict(seat=CX, feet=H - 1, eyes=[(int(x), int(y)) for x, y in eyes])
    if p.get('stuck'):                    # its flat top, pale: a floor
        y = int(round(box[1])) + 1
        cap(P, box[0] + 2, box[2] - 2, y)
        info['claw'] = (int(box[0]) + 2, int(box[2]) - 2, y)
    if buried:                            # only what is above the sand
        P.erase(P.pmask(pts=[(0, ground - 5), (W, ground - 5), (W, H + 2), (0, H + 2)]))
        r = random.Random(9)
        for _ in range(40):               # the sand it has thrown up round itself
            x = CX + r.uniform(-52, 52)
            hgt = r.uniform(2, 9) * (1 - abs(x - CX) / 60)
            P.gell((x - 5, ground - 5 - hgt, x + 5, ground + 3), [(0, C('#f8d890')), (1, C('#c89850'))])
    im = pop(pixels(P, colors=40))
    if rider:
        b = bust()
        bx, by = CX + 2 - b.width // 2, top - b.height + 5
        im.alpha_composite(pop(b), (bx, by))
        info['head'] = (bx + 3, bx + b.width - 3, by)
        from PIL import ImageDraw
        d = ImageDraw.Draw(im)
        for (ex, ey), hx in zip(info['eyes'], (bx + 2, bx + b.width - 3)):     # a rein to each eye stalk
            d.line([(hx, by + 24), (ex, ey + 4)], fill=(240, 212, 136, 255))
    return im, info


def erupt(f=0):
    """A claw coming up out of the sand from underneath. Two frames: open, and shut."""
    P = Painter(34, 50)
    seg(P, (17, 52), (17, 30), 5.0, 4.4, CLAW)
    pincer(P, (17, 31), -90, 1.05, 0.9 if f == 0 else 0.1)
    r = random.Random(3)
    for _ in range(14):
        x = 17 + r.uniform(-13, 13)
        hgt = r.uniform(2, 7) * (1 - abs(x - 17) / 16)
        P.gell((x - 4, 47 - hgt, x + 4, 53), [(0, C('#f8d890')), (1, C('#c89850'))])
    return pop(pixels(P, colors=16))


def crack(f=0):
    """Where a claw is about to come up: the sand lifts, splits and bubbles. This is the warning, and it is a picture."""
    P = Painter(34, 12)
    P.gell((3, 5 - f, 31, 17), [(0, C('#fff0b8')), (1, C('#d8a868'))])
    for pts in ([(17, 4 - f), (13, 8), (15, 10), (10, 12)], [(17, 4 - f), (21, 7), (19, 9), (24, 12)], [(17, 4 - f), (17, 9), (16, 12)]):
        P.line(pts, C('#3c2414'), 1.2)
    for k, (x, y) in enumerate(((8, 3), (25, 2), (16, 0.6))):
        if (k + f) % 2 == 0:
            P.ell((x - 1.6, y - 1.6, x + 1.6, y + 1.6), C('#ffffff', 230))
            P.ell((x - 0.8, y - 0.8, x + 0.8, y + 0.8), C('#d8a868'))
    return pop(pixels(P, colors=8))


if __name__ == '__main__':
    import sys
    ims = [make(n)[0] for n in POSES] + [erupt(0), erupt(1), crack(0), crack(1)]
    ims = [i.crop(i.getbbox()) for i in ims]
    sheet = Image.new('RGBA', (sum(i.width + 6 for i in ims) + 6, 132), (244, 222, 160, 255))
    x = 6
    for im in ims:
        sheet.alpha_composite(im, (x, 126 - im.height))
        x += im.width + 6
    sheet.resize((sheet.width * 2, sheet.height * 2), Image.NEAREST).save(sys.argv[1])

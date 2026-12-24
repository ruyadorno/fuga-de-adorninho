"""What is in the forest of Scenario 3 besides the trees: what he stands on, what is in his way, and who lives there.

The rule of the game holds here too. Anything he can stand on has a pale strip along its top
and a soft outline. Anything that hurts has a near-black outline all round (`pop`).
Each function returns one picture; where it goes is the business of whoever places it.
"""
import math
import random

from PIL import Image

from paint import C, Painter, mix, outline, pixels, pop, text, text_width

CAP = [(0, C('#fbffe0')), (1, C('#d8f08c'))]     # the pale strip: lit moss
BARK = [(0, C('#c89a6c')), (0.4, C('#8a5c3c')), (1, C('#4a2c20'))]
GREY = [(0, C('#d0cab8')), (0.4, C('#8c8878')), (1, C('#4c4a40'))]


def done(P, colors=20):
    return outline(pixels(P, colors=colors), strength=0.55)


def bold(P, colors=20):
    return pop(pixels(P, colors=colors))


def cap(P, x0, x1, y=1.0):
    P.grad(x0, y, x1, y + 2.2, CAP)
    P.rect(x0, y + 2.2, x1, y + 3, C('#2c4a1c', 150))


def _leaf(P, x, y, a, ln=6.0, w=2.2, cols=('#22883f', '#62c84e')):
    a = math.radians(a)
    tx, ty = x + math.cos(a) * ln, y + math.sin(a) * ln
    mx, my = x + math.cos(a) * ln * 0.5, y + math.sin(a) * ln * 0.5
    nx, ny = -math.sin(a) * w, math.cos(a) * w
    P.poly([(x, y), (mx + nx, my + ny), (tx, ty), (mx - nx, my - ny)], C(cols[0]))
    P.poly([(x, y), (mx - nx, my - ny), (tx, ty)], C(cols[1]))


# ------------------------------------------------------------------ to stand on

def branch(w, rotten=False, seed=1):
    """A bough across the lane. He stands on row 1. A rotten one is grey, cracked and grown with fungus: a dive goes through it."""
    r = random.Random(seed + w)
    P = Painter(w, 22)
    P.grr((0, 1, w, 9), 3.2, GREY if rotten else BARK)
    for _ in range(w // 5):
        x = r.uniform(3, w - 6)
        y = r.uniform(4.5, 7.5)
        P.rect(x, y, x + r.uniform(3, 8), y + 0.6, C('#2c1c18', 130))
    if rotten:
        for x in (w * 0.3, w * 0.62):       # cracks, and shelves of orange fungus underneath
            P.line([(x, 1), (x + 1.5, 4), (x - 0.5, 6.5), (x + 1, 9)], C('#2a2620'), 0.8)
        for x in (w * 0.2, w * 0.5, w * 0.8):
            P.gell((x - 4, 7.5, x + 4, 12.5), [(0, C('#ffb050')), (1, C('#c8602c'))])
            P.rect(x - 4, 7.5, x + 4, 9, C('#ffe0a0'))
        for x in (w * 0.4, w * 0.72):       # bits already falling
            y = 12 + r.uniform(0, 5)
            P.rect(x, y, x + 1.6, y + 2, C('#8c8878'))
        P.grad(1.5, 1, w - 1.5, 3.2, [(0, C('#f4f0dc')), (1, C('#c8c4a4'))])
    else:
        for x in [r.uniform(4, w - 4) for _ in range(max(2, w // 22))]:   # twigs and leaves below
            P.line([(x, 8), (x + r.uniform(-3, 3), 14)], C('#5a3c28'), 1.0)
            for a in (40, 90, 140):
                _leaf(P, x, 13, a + r.uniform(-15, 15), r.uniform(5, 7))
        for x, a in ((1, 200), (1, 150), (w - 1, -20), (w - 1, 30)):
            _leaf(P, x, 6, a, 7, 2.6)
        cap(P, 1.5, w - 1.5)
    return done(P)


def log(w=64, hollow=False):
    """A fallen trunk. Whole: a wall to jump, and a floor once he is on it. Hollow: a tunnel to slide through, and a floor on top."""
    h = 34 if hollow else 22
    P = Painter(w + 8, h)
    P.grr((0, 1, w + 8, h), 5, BARK)
    for k in range(w // 7):
        P.rect(4 + k * 7, 5 + (k * 5) % 9, 9 + k * 7, 5.7 + (k * 5) % 9, C('#2c1c18', 120))
    for x in (0, w + 2):                    # cut ends: rings
        P.gell((x - 1, 2, x + 7, h - 1), [(0, C('#f0d0a0')), (1, C('#c89860'))])
        P.ell((x + 0.8, 5, x + 5.2, h - 4), C('#a87848'))
        if hollow:
            P.ell((x + 0.6, 9, x + 5.6, h - 1), C('#1c1210'))
    if hollow:
        P.rect(5, h - 21, w + 3, h, C('#1c1210'))            # the way through, as tall as a slide
        P.grad(5, h - 21, w + 3, h - 15, [(0, C('#000000', 140)), (1, C('#000000', 0))])
        P.grr((0, 1, w + 8, h - 20), 4, BARK)
    for x, wd in ((w * 0.2, 9), (w * 0.6, 14)):
        P.ell((x, 1, x + wd, 5), C('#4aa040'))
        P.ell((x + 1, 1, x + wd - 3, 3), C('#a8e060'))
    cap(P, 4, w + 4)
    return done(P)


def fungus():
    """Orelha-de-pau: a shelf of fungus on a trunk, wide enough for two feet. A staircase when there are several."""
    P = Painter(22, 9)
    P.gpoly([(0, 1), (22, 1), (19, 5), (10, 8.5), (2, 6)], [(0, C('#ffc060')), (0.5, C('#e8803c')), (1, C('#9c4424'))])
    P.poly([(3, 6), (10, 8.5), (18, 5.6), (10, 6.6)], C('#fff0c8'))
    cap(P, 0.5, 21.5, 1)
    return done(P, 12)


def hammock(w=58):
    """A rede strung between two stakes: it throws him up. A dive into it throws him higher. He lands on row 14, in the middle."""
    P = Painter(w, 30)
    for x in (1.5, w - 4.5):
        P.grad(x, 1, x + 3, 30, [(0, C('#c89a6c')), (1, C('#5a3420'))], horizontal=True)
    sag = [(4, 4), (w * 0.25, 11), (w * 0.5, 14), (w * 0.75, 11), (w - 4, 4)]
    cols = ('#e8303c', '#ffd84a', '#2c8ae8', '#ffffff', '#3cae50')
    for k in range(9):                      # stripes of cloth along the sag
        t = k / 9
        P.line([(x, y + 1 + t * 7 * math.sin((x - 4) / (w - 8) * math.pi)) for x, y in sag], C(cols[k % 5]), 1.6)
    P.line(sag, C('#fffbe8'), 1.6)          # the pale edge he lands on
    P.line([(x, y + 8.6 * math.sin((x - 4) / (w - 8) * math.pi) + 1) for x, y in sag], C('#8a1c2c'), 1.0)
    for x in range(10, w - 8, 5):           # the fringe
        y = 5 + 18 * math.sin((x - 4) / (w - 8) * math.pi) * 0.9
        P.line([(x, y + 3), (x, y + 6)], C('#fffbe8'), 0.7)
    return done(P, 16)


def swing_vine(length=92, angle=0.0):
    """The cipó he swings on: thicker than the others, with a knot to hold. Top centre is where it hangs from."""
    P = Painter(120, length + 12)
    a = math.radians(angle)
    pts = []
    for k in range(13):
        t = k / 12
        bow = math.sin(t * math.pi) * -angle * 0.08
        pts.append((60 + math.sin(a) * length * t + bow * math.cos(a), 2 + math.cos(a) * length * t + bow * math.sin(a)))
    P.line(pts, C('#3c2c18'), 3.4)
    P.line(pts, C('#8a6c34'), 2.2)
    P.line([(x - 0.6, y) for x, y in pts], C('#d8c070'), 0.8)
    for x, y in pts[1:-1:2]:
        P.rect(x - 1.4, y, x + 1.4, y + 0.7, C('#4a3418'))
    ex, ey = pts[-1]
    P.ell((ex - 3.2, ey - 3.5, ex + 3.2, ey + 3.5), C('#8a6c34'))
    P.ell((ex - 2.2, ey - 2.8, ex + 1.0, ey + 0.6), C('#f4e0a0'))
    for x, y in pts[2:9:3]:
        _leaf(P, x, y, 20 + angle, 6, 2.2)
    im = pixels(P, colors=10)
    return outline(im, 0.5), (int(round(ex)), int(round(ey)))


def capybara():
    """A capivara crossing the river: a calm, broad back to step on."""
    P = Painter(44, 20)
    fur = [(0, C('#c8945c')), (0.5, C('#9a6438')), (1, C('#5c3820'))]
    P.gell((1, 3, 34, 22), fur)
    P.gell((26, 1, 43, 14), fur)            # the blunt head
    P.ell((38, 7, 43.5, 12.5), C('#6a4428'))
    P.ell((40.6, 8.4, 42.6, 10), C('#2c1810'))
    P.ell((33.4, 3.6, 35.6, 5.8), C('#1c1010'))
    P.ell((33.6, 3.6, 34.6, 4.6), C('#ffffff'))
    P.ell((27.5, 0.6, 31.5, 4), C('#7a4c2c'))
    cap(P, 4, 30, 3)
    P.grad(0, 15, 44, 20, [(0, C('#bff4f0', 230)), (1, C('#4cc0d8', 230))])     # the water she sits in
    P.rect(0, 15, 44, 16, C('#ffffff'))
    return done(P, 14)


def caiman():
    """A jacaré-de-papo-amarelo lying in the river. His back holds for a moment and then goes under."""
    P = Painter(58, 14)
    P.gpoly([(0, 9), (8, 5), (40, 3.6), (50, 4.6), (58, 7.4), (58, 11), (0, 11)], [(0, C('#7a9a4c')), (0.6, C('#4a6a34')), (1, C('#2c4428'))])
    for x in range(8, 40, 5):
        P.poly([(x, 5), (x + 2.5, 2), (x + 5, 5)], C('#5c7c3c'))
    P.ell((43, 1.6, 48, 6), C('#5c7c3c'))
    P.ell((44.6, 2.6, 47, 5), C('#ffe060'))
    P.rect(45.6, 2.8, 46.2, 4.8, C('#1c1010'))
    P.rect(50, 8.6, 58, 9.4, C('#f4e0a0'))
    cap(P, 9, 40, 3.4)
    P.grad(0, 10, 58, 14, [(0, C('#bff4f0', 230)), (1, C('#4cc0d8', 230))])
    P.rect(0, 10, 58, 11, C('#ffffff'))
    return done(P, 14)


def river(w=96):
    """Water where the trail is cut: this act's pit."""
    P = Painter(w, 50, (0, 0, 0, 255))
    P.grad(0, 0, w, 50, [(0, C('#7ce0e0')), (0.2, C('#2cb0d0')), (1, C('#16608c'))])
    r = random.Random(3)
    for _ in range(w // 3):
        x, y = r.uniform(0, w), r.uniform(3, 46)
        P.rect(x, y, x + r.uniform(4, 14), y + 0.8, C('#ffffff', r.randint(60, 170)))
    P.rect(0, 0, w, 1.4, C('#ffffff'))
    for x in (0, w - 5):
        P.grad(x, 0, x + 5, 50, [(0, C('#8a5c40')), (1, C('#3a2420'))])
    return pixels(P, colors=16)


# ------------------------------------------------------------------ in the way

def root():
    """A root arching out of the path. Hop it."""
    P = Painter(26, 13)
    for pts, wd in (([(1.5, 13), (5, 6), (13, 3), (21, 6), (24.5, 13)], 3.6), ([(9, 13), (13, 8.4), (18, 13)], 2.4)):
        P.line(pts, C('#5a3420'), wd)
        P.line([(x, y - 0.7) for x, y in pts], C('#b8804c'), wd * 0.6)
        P.line([(x - 0.4, y - 1.2) for x, y in pts[1:-1]], C('#f0c890'), wd * 0.22)
    return bold(P, 10)


def jararaca(k=0):
    """Coiled on the path, head up. Hop over, and not too late."""
    P = Painter(26, 18)
    tan, brown = [(0, C('#e8cc8c')), (1, C('#a8844c'))], C('#4a3018')
    for (x0, y0, x1, y1) in ((1, 11, 21, 18), (3.5, 7.5, 18.5, 13.5), (6, 4.6, 16, 9.6)):   # three turns of her, stacked
        P.gell((x0, y0, x1, y1), tan)
        for i in range(int((x1 - x0) / 4)):                                            # the dark triangles of her pattern
            x = x0 + 2 + i * 4
            P.poly([(x, y1 - 0.6), (x + 1.6, y0 + (y1 - y0) * 0.45), (x + 3.2, y1 - 0.6)], brown)
        P.rect(x0 + 2, y1 - 0.9, x1 - 2, y1 - 0.3, C('#6a4c2c'))
    hx, hy = (20, 4) if k == 0 else (22, 5.4)
    P.line([(12, 6), (16, 3.6), (hx, hy)], C('#c8a868'), 3.2)
    P.gpoly([(hx - 2, hy - 2.6), (hx + 4.6, hy - 1.2), (hx + 5.4, hy + 1), (hx - 2, hy + 2.4)], tan)
    P.rect(hx + 1, hy - 1.4, hx + 2.2, hy - 0.2, C('#1c1010'))
    if k:
        P.line([(hx + 5, hy + 0.4), (hx + 8, hy - 0.6)], C('#e8303c'), 0.6)
    return bold(P, 12)


def hanging_snake(length=44, k=0):
    """A cobra-cipó hanging from a bough, pretending to be a vine. Slide under."""
    P = Painter(20, length + 4)
    sw = 1.5 if k else -1.5
    pts = [(10 + math.sin(y / 11.0 + k) * 3.2 + sw * y / length, y) for y in range(0, length - 4, 2)]
    hx, hy = pts[-1]
    pts += [(hx + 3, hy + 3), (hx + 6, hy + 2)]
    P.line(pts, C('#1c6a2c'), 3.4)
    P.line([(x - 0.7, y) for x, y in pts], C('#8ce048'), 1.3)
    hx, hy = pts[-1]
    P.gell((hx - 2.5, hy - 2.4, hx + 4, hy + 2.6), [(0, C('#8ce048')), (1, C('#2c8a34'))])
    P.rect(hx + 1.2, hy - 1.2, hx + 2.2, hy - 0.2, C('#fff060'))
    P.line([(hx + 4, hy + 0.8), (hx + 6.5, hy + 2)], C('#e8303c'), 0.6)
    return bold(P, 10)


def wasp_nest(k=0):
    """A marimbondo nest under a bough. Slide under, do not jump."""
    P = Painter(22, 26)
    P.rect(10, 0, 12, 4, C('#4a3020'))
    P.gell((3, 3, 19, 23), [(0, C('#e8d0a0')), (0.5, C('#b89868')), (1, C('#6a5038'))], horizontal=True)
    for y in (8, 12, 16, 19.6):
        P.line([(4.5, y), (11, y + 1.2), (17.5, y)], C('#7a6040'), 0.6)
    P.ell((8.5, 18.6, 13.5, 22.6), C('#2c1c14'))
    for x, y in (((1, 9), (20, 14), (5, 24)) if k == 0 else ((2, 14), (19, 8), (16, 24))):   # the wasps
        P.rect(x, y, x + 2, y + 1.2, C('#ffd020'))
        P.rect(x + 0.8, y, x + 1.3, y + 1.2, C('#1c1010'))
        P.rect(x + 0.3, y - 1, x + 1.7, y - 0.2, C('#ffffff', 200))
    return bold(P, 12)


def spider(k=0):
    """An aranha going up and down her thread on a count. Pass under while she is up."""
    P = Painter(22, 16)
    for sg in (-1, 1):
        for i, (kx, ky, fx, fy) in enumerate(((5, 3, 9.6, 1 + k), (6.4, 6, 10.4, 6 + k * 0.6), (6, 9.6, 10, 12 - k * 0.6), (4.4, 11.6, 7.6, 15.4))):
            P.line([(11, 8.6), (11 + sg * kx, ky), (11 + sg * fx, fy)], C('#3c2018'), 1.3)
    P.gell((6.6, 6.4, 15.4, 15), [(0, C('#b85c30')), (1, C('#48201a'))])
    P.gell((8, 3, 14, 8.6), [(0, C('#d07840')), (1, C('#6a3024'))])
    for x in (9.2, 11.8):
        P.rect(x, 4.6, x + 1, 5.6, C('#ffffff'))
    P.ell((9.4, 9.4, 12.6, 12.6), C('#e8303c'))
    return bold(P, 10)


def jaca(k=0):
    """A jackfruit on its way down from the jaqueira. They fall on a count: run through between two."""
    P = Painter(16, 20)
    P.gell((2, 2, 14, 19), [(0, C('#e0e060')), (0.5, C('#a0b83c')), (1, C('#5c7828'))], horizontal=True)
    for y in range(4, 18, 3):
        for x in range(4 + (y % 2), 13, 3):
            P.rect(x, y, x + 0.9, y + 0.9, C('#5c7828'))
    P.rect(7.2, 0, 8.8, 3, C('#5a3c28'))
    im = bold(P, 10)
    return im.rotate(-18 * k, expand=True, resample=Image.NEAREST) if k else im


def sloth():
    """A preguiça hanging under a bough, in no hurry at all. Slide under her."""
    P = Painter(30, 30)
    fur = [(0, C('#c8b494')), (0.5, C('#94806a')), (1, C('#5a4a40'))]
    for x in (6, 23):                        # arms up to the bough
        P.line([(x, 0), (x + (2 if x < 15 else -2), 9), (15 + (x - 15) * 0.5, 14)], C('#5a4a40'), 4.6)
        P.line([(x - 0.6, 0), (x + (1.4 if x < 15 else -2.6), 9)], C('#b8a484'), 1.6)
        for d in (-1.4, 0, 1.4):
            P.rect(x + d - 0.4, 0, x + d + 0.4, 2.6, C('#f0e8d0'))
    P.gell((6, 9, 24, 27), fur)
    P.gell((8.5, 15, 21.5, 29), [(0, C('#f0e4c8')), (1, C('#c8b494'))])       # the face, upside down to nobody
    for x0, x1 in ((9.6, 13.4), (16.6, 20.4)):                               # the dark stripe through each eye
        P.rect(x0, 20.6, x1, 22.2, C('#8a6c54'))
    for x in (11.4, 17.6):
        P.rect(x, 20.6, x + 1, 22, C('#140c0c'))
    P.rect(14.2, 23, 15.8, 24.2, C('#3c2820'))
    P.line([(12.4, 25.4), (15, 26.6), (17.6, 25.4)], C('#5a4030'), 0.6)   # she is smiling, as they all are
    return bold(P, 14)


# ------------------------------------------------------------------ who lives here

def toucan(k=0):
    """A tucano, perched or flying across. He hurts nobody."""
    P = Painter(30, 20)
    if k == 0:
        P.gell((6, 5, 19, 18), [(0, C('#3c3c50')), (1, C('#101018'))])
        P.ell((13, 5, 20, 13), C('#fffbe8'))
        P.gpoly([(17, 6), (28, 7.4), (29, 10.6), (25, 12), (17, 11)], [(0, C('#ffc020')), (1, C('#ff7020'))])
        P.rect(26.6, 8, 29, 11, C('#1c1010'))
        P.rect(15.4, 6.8, 17, 8.4, C('#38a0e8'))
        P.rect(15.9, 7.2, 16.6, 7.9, C('#101018'))
        P.poly([(6, 12), (1, 19), (8, 17)], C('#101018'))
        P.rect(9, 16, 12, 17.2, C('#e8303c'))
    else:
        P.gell((5, 8, 20, 15), [(0, C('#3c3c50')), (1, C('#101018'))])
        P.poly([(8, 9), (13, 0 if k == 1 else 12), (17, 9)], C('#262634'))
        P.ell((15, 7, 21, 13), C('#fffbe8'))
        P.gpoly([(19, 8), (29, 8.6), (30, 11.4), (26, 12.6), (19, 12)], [(0, C('#ffc020')), (1, C('#ff7020'))])
        P.rect(27.6, 9, 30, 12, C('#1c1010'))
        P.rect(17.4, 8, 18.6, 9.2, C('#101018'))
        P.poly([(5, 10), (0, 12), (5, 13.4)], C('#101018'))
    return done(P, 14)


def mico():
    """A mico-leão-dourado, who watches from the boughs. Where he sits there is something worth the climb."""
    P = Painter(20, 20)
    gold = [(0, C('#ffd060')), (0.5, C('#f08c20')), (1, C('#a04c10'))]
    P.line([(5, 16), (1.5, 12), (3, 6)], C('#c86c18'), 1.8)                 # tail
    P.gell((4, 9, 14, 19), gold)
    P.gell((7, 1, 18, 12), gold)                                           # the mane
    P.gell((9.6, 4, 16.4, 10.4), [(0, C('#6a4c40')), (1, C('#3c2824'))])    # the dark little face
    for x in (11, 14):
        P.rect(x, 6, x + 1, 7, C('#ffffff'))
    P.line([(12, 17), (15, 19)], C('#a04c10'), 1.6)
    return done(P, 12)


def morpho(k=0):
    """A borboleta-azul. A few of them in a row trace the jump that leads somewhere hidden."""
    P = Painter(9, 7)
    if k == 0:
        P.poly([(4.5, 3.5), (0, 0), (1, 6)], C('#28a8ff'))
        P.poly([(4.5, 3.5), (9, 0), (8, 6)], C('#28a8ff'))
        P.poly([(4.5, 3.5), (1.6, 1.6), (2, 4.6)], C('#a8ecff'))
        P.poly([(4.5, 3.5), (7.4, 1.6), (7, 4.6)], C('#a8ecff'))
    else:
        P.poly([(4.5, 3.5), (2.6, 0), (3.4, 6)], C('#28a8ff'))
        P.poly([(4.5, 3.5), (6.4, 0), (5.6, 6)], C('#a8ecff'))
    P.rect(4, 1.5, 5, 5.5, C('#101830'))
    return pixels(P, colors=6)


def board(lines, kind='wood', room=None):
    """
    Signs along the trail. They stay in Portuguese: they belong to the place. The one that tells
    the player what to do is painted with `room` for a line and no words, and the game writes on
    it in the player's language (STR.game.sprint, `BOARD` in src/views/jungle.ts).
    """
    w = (max(text_width(s) for s in lines) if room is None else room) + 10
    h = 9 * max(1, len(lines)) + 5
    P = Painter(w + 2, h + 20)
    P.grad(w / 2 - 1, h, w / 2 + 2, h + 20, [(0, C('#a8744c')), (1, C('#4a2c20'))], horizontal=True)
    if kind == 'warn':
        P.grr((0.5, 0.5, w + 1.5, h + 1.5), 2, [(0, C('#ffe040')), (1, C('#e8a818'))])
    else:
        P.grr((0.5, 0.5, w + 1.5, h + 1.5), 1.5, [(0, C('#e0b078')), (1, C('#a87040'))])
        P.rect(1, h * 0.5, w + 1, h * 0.5 + 0.6, C('#7a4c2c', 120))
    im = outline(pixels(P, colors=10), 0.5)
    ink = C('#1c1010') if kind == 'warn' else C('#3c2010')
    for i, s in enumerate(lines):
        text(im, (w + 2) / 2, 5 + i * 9, s, ink, center=True)
    return im


def steak():
    """What makes a jaguar go where a boss wants: a picanha on a hook."""
    P = Painter(14, 14)
    P.line([(7, 0), (7, 3), (9, 4.5), (7, 6)], C('#c8d0e0'), 0.8)
    P.gpoly([(2, 6), (12, 5), (13, 10), (8, 13.5), (2, 11)], [(0, C('#f06c5c')), (1, C('#a82430'))])
    P.poly([(2, 6), (12, 5), (12.4, 7), (2.2, 8)], C('#fff0d0'))            # the cap of fat
    P.ell((6, 9, 8.6, 11), C('#ffb0a0'))
    return bold(P, 10)


def arrow():
    """The arrow that shows where to land, as in the other two fights."""
    P = Painter(13, 13)
    P.poly([(6.5, 12), (1, 5.5), (4.4, 5.5), (4.4, 1), (8.6, 1), (8.6, 5.5), (12, 5.5)], C('#fff27a'))
    return pop(pixels(P, colors=4))


ALL = {'branch-48': lambda: branch(48), 'branch-80': lambda: branch(80), 'branch-112': lambda: branch(112), 'branch-rotten': lambda: branch(64, True),
       'log': log, 'log-hollow': lambda: log(72, True), 'fungus': fungus, 'hammock': hammock, 'capybara': capybara, 'caiman': caiman,
       'root': root, 'jararaca': jararaca, 'hanging-snake': hanging_snake, 'wasp-nest': wasp_nest, 'spider': spider, 'jaca': jaca, 'sloth': sloth,
       'toucan': toucan, 'mico': mico, 'steak': steak}

if __name__ == '__main__':
    import sys
    ims = [fn() for fn in ALL.values()] + [swing_vine(70, 25)[0], board(('TRILHA', 'DA ONÇA')), board(('CUIDADO', 'ONÇA'), 'warn'), morpho(0), morpho(1), toucan(1), jaca(1)]
    W = sum(i.width for i in ims) + 4 * len(ims) + 4
    sheet = Image.new('RGBA', (W // 2 + 80, 230), (40, 96, 72, 255))
    x, y, rowh = 4, 4, 0
    for im in ims:
        if x + im.width > sheet.width - 4:
            x, y, rowh = 4, y + rowh + 6, 0
        sheet.alpha_composite(im, (x, y))
        x += im.width + 4
        rowh = max(rowh, im.height)
    sheet.resize((sheet.width * 3, sheet.height * 3), Image.NEAREST).save(sys.argv[1])


WATER_BAND = [(0, C('#bff4f0', 230)), (1, C('#4cc0d8', 230))]


def regia(w=28):
    """A vitória-régia: the leaf of the giant water lily, a green dish with a turned-up rim. He stands on row 2."""
    W = w + 4
    P = Painter(W, 12)
    P.gell((0, 1, W, 10), [(0, C('#2c8448')), (1, C('#154a34'))])           # the rim, seen from the side
    P.gell((1.5, 2, W - 1.5, 7.5), [(0, C('#8ee068')), (1, C('#3aa64e'))])   # the dish
    for k in range(1, 5):                                                   # its veins
        x = W * k / 5
        P.line([(W / 2, 4.6), (x, 2.6)], C('#2c8448', 170), 0.6)
    P.rect(2.5, 2, W - 2.5, 3, C('#d8ffb0'))
    P.grad(0, 7, W, 12, WATER_BAND)
    P.rect(0, 7, W, 8, C('#ffffff'))
    return done(P, 14)


def float_log(w=44):
    """A length of trunk adrift on the river. He stands on row 1."""
    W = w + 4
    P = Painter(W, 16)
    P.grr((0, 1, W, 14), 5, BARK)
    P.gell((W - 7, 2, W - 0.5, 13), [(0, C('#f0d8a8')), (1, C('#b08858'))])  # the sawn end, with its rings
    P.ell((W - 5.2, 5, W - 2.2, 10), C('#8a6038'))
    for x in (6, W * 0.35, W * 0.6):
        P.rect(x, 5.5, x + 6, 6.1, C('#2c1c18', 130))
    cap(P, 3, W - 6)
    P.grad(0, 10, W, 16, WATER_BAND)
    P.rect(0, 10, W, 11, C('#ffffff'))
    return done(P, 14)


def stump(h=150):
    """A dead trunk standing in the water, sawn flat. He stands on row 1. The view shows as much of it as stands above the river."""
    P = Painter(18, h)
    P.grad(1, 2, 17, h, [(0, C('#c89a6c')), (0.45, C('#8a5c3c')), (1, C('#3c241c'))], horizontal=True)
    r = random.Random(5)
    for _ in range(h // 6):
        x = r.uniform(3, 14)
        y = r.uniform(8, h - 6)
        P.rect(x, y, x + 0.7, y + r.uniform(4, 9), C('#2c1c18', 120))
    P.gell((1, 0.5, 17, 5.5), [(0, C('#f4e0b0')), (1, C('#c09860'))])          # the sawn top
    P.ell((6, 2, 12, 4.2), C('#a07848'))
    P.rect(2, 1, 16, 2, C('#fff4d0'))
    return done(P, 14)

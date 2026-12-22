"""What is on the sand of Scenario 4 besides the sea: what he stands on, what is in his way, and who is about.

The rule of the game holds here too. Anything he can stand on has a pale strip along its top
and a soft outline. Anything that hurts has a near-black outline all round (`pop`).
Each function returns one picture, painted for noon; `beach.grade` gives it the light of
another hour. Where it goes is the business of whoever places it.

The names on the furniture are made up, and belong to this game: Onça beer in red (the
jaguar of Scenario 3) and Caramelo beer in yellow (the dog of Scenario 1).
"""
import math
import random

from PIL import Image

from paint import C, Painter, mix, outline, pixels, pop, text, text_width

CAP = [(0, C('#ffffff')), (1, C('#ffe9b0'))]          # the pale strip that says: a floor
THATCH = [(0, C('#f4d078')), (0.45, C('#cc9c44')), (1, C('#8a6428'))]
BAMBOO = [(0, C('#f0d488')), (0.4, C('#c89c4c')), (1, C('#7a5428'))]
PLANK = [(0, C('#e8b070')), (0.5, C('#c08448')), (1, C('#8a5830'))]
STEEL = [(0, C('#f4f8ff')), (0.5, C('#b8c4d8')), (1, C('#6a7890'))]
PLASTIC = {'red': ('#ff7060', '#e02c30', '#98142c'), 'yellow': ('#fff07a', '#ffc828', '#c88410'), 'white': ('#ffffff', '#e4e8f0', '#a8b0c4'),
           'blue': ('#6cb8ff', '#2c7ae0', '#1c4898'), 'green': ('#7ce078', '#2ca850', '#16703c')}
BRAND = {'red': 'ONÇA', 'yellow': 'CARAMELO'}
PARASOLS = {'red': ('#e8303c', '#ffffff'), 'yellow': ('#ffc828', '#ffffff'), 'blue': ('#2c8ae8', '#ffffff'), 'brasil': ('#2ca850', '#ffd040'),
            'orange': ('#ff8a2c', '#fff07a'), 'pink': ('#ff6aa8', '#ffffff'), 'aqua': ('#18b8c0', '#fff07a')}


def done(P, colors=24):
    return outline(pixels(P, colors=colors), strength=0.55)


def bold(P, colors=20):
    return pop(pixels(P, colors=colors))


def cap(P, x0, x1, y=1.0):
    P.grad(x0, y, x1, y + 2.2, CAP)
    P.rect(x0, y + 2.2, x1, y + 3, C('#5a3c1c', 150))


def ramp(cols):
    hi, midc, lo = cols
    return [(0, C(hi)), (0.45, C(midc)), (1, C(lo))]


# ------------------------------------------------------------------ to stand on

def parasol(kind='red', tilt=0.0):
    """A guarda-sol stuck in the sand. Its top is a trampoline: he comes down on row 1 and is thrown up again, higher after a dive."""
    a, b = PARASOLS[kind]
    W, H = 50, 44
    P = Painter(W, H)
    cx = W / 2
    P.grad(cx - 0.9, 8, cx + 0.9, H, STEEL, horizontal=True)
    n = 8
    top, edge = 1.0, 11.0

    def rim(t):                           # the edge of the cloth, from left to right: a shallow dome
        x = 1 + t * (W - 2)
        return x, top + (edge - top) * abs(2 * t - 1) ** 2.2
    for k in range(n):
        t0, t1 = k / n, (k + 1) / n
        col = a if k % 2 == 0 else b
        pts = [rim(t0 + (t1 - t0) * i / 4) for i in range(5)]
        x0, x1 = pts[0][0], pts[-1][0]
        P.gpoly(pts + [(x1, edge + 2.4), (x0, edge + 2.4)], [(0, mix(col, '#ffffff', 0.28)), (0.5, C(col)), (1, mix(col, '#000000', 0.22))])
        P.ell((x0, edge + 0.6, x1, edge + 5), mix(col, '#000000', 0.12))          # the valance, scalloped
        P.ell((x0 + 0.8, edge + 0.4, x1 - 0.8, edge + 3.4), C(col))
    P.line([rim(i / 24) for i in range(25)], C('#ffffff'), 1.7)                    # the pale line he lands on
    P.line([(x, y + 1.3) for x, y in [rim(i / 24) for i in range(3, 22)]], C('#ffe9b0'), 0.7)
    P.rect(cx - 0.8, -0.4, cx + 0.8, 1.6, C('#f4f8ff'))
    P.grad(cx - 5, 14.6, cx + 5, 20, [(0, C('#20182c', 110)), (1, C('#20182c', 0))])   # the shade under the cloth, on the pole
    return done(P, 16)


def thatch(P, x0, x1, y0, y1, seed=1, fringe=3.0):
    """A roof of piaçava, seen edge on."""
    r = random.Random(seed)
    P.gpoly([(x0 + 3, y0), (x1 - 3, y0), (x1, y1), (x0, y1)], THATCH)
    for _ in range(int((x1 - x0) * 0.9)):
        x, y = r.uniform(x0 + 2, x1 - 2), r.uniform(y0 + 3, y1)
        P.rect(x, y, x + 0.6, y + r.uniform(2, 5), C('#6a4a1c', 130) if r.random() < 0.6 else C('#fff0b0', 150))
    x = x0
    while x < x1:                          # the ragged edge
        w = r.uniform(2, 4)
        P.poly([(x, y1 - 0.4), (x + w, y1 - 0.4), (x + w * 0.5, y1 + fringe * r.uniform(0.5, 1.2))], C('#a87c34'))
        x += w
    cap(P, x0 + 4, x1 - 4, y0)


def post(P, x, y0, y1, w=2.6, stops=BAMBOO):
    P.grad(x, y0, x + w, y1, stops, horizontal=True)
    if stops is BAMBOO:
        y = y0 + 5
        while y < y1 - 2:
            P.rect(x, y, x + w, y + 0.6, C('#6a4a1c', 170))
            y += 9


def coconut(P, x, y, r=3.0, straw=False):
    P.gell((x - r, y - r, x + r, y + r), [(0, C('#b8e868')), (0.5, C('#58b040')), (1, C('#2c7830'))])
    P.ell((x - r * 0.5, y - r * 0.9, x + r * 0.3, y - r * 0.2), C('#e0f8a0', 200))
    if straw:
        P.line([(x + 0.6, y - r), (x + 2.6, y - r - 4)], C('#ff5a6e'), 0.7)
        P.ell((x - 1.4, y - r - 0.4, x + 1.4, y - r + 1.2), C('#fff8e0'))


def sign(P, x0, y0, x1, y1, bg, edge):
    P.rr((x0, y0, x1, y1), 1, C(edge))
    P.grr((x0 + 0.8, y0 + 0.8, x1 - 0.8, y1 - 0.8), 0.6, [(0, mix(bg, '#ffffff', 0.18)), (1, C(bg))])


def bulbs(P, x0, x1, y, sag=2.0, on=False):
    """A string of coloured lamps."""
    n = int((x1 - x0) / 7)
    pts = [(x0 + (x1 - x0) * i / n, y + sag * math.sin(i / n * math.pi)) for i in range(n + 1)]
    P.line(pts, C('#3c3448'), 0.5)
    for k, (x, yy) in enumerate(pts[1:-1]):
        col = ('#ffd040', '#e8303c', '#3cae50', '#2c8ae8')[k % 4]
        if on:
            P.ell((x - 3, yy - 1.6, x + 3, yy + 4.4), C('#fff0a0', 70), blur=0.8)
        P.ell((x - 1.2, yy + 0.2, x + 1.2, yy + 2.8), C(col) if not on else mix(col, '#ffffff', 0.45))


def kiosk_coco(on=False):
    """The coconut shack: a thatched roof to run on (row 1), green coconuts on the counter. 84 wide, the roof 44 above the sand."""
    W, H = 84, 46
    P = Painter(W, H)
    P.grad(10, 15, 74, 33, [(0, C('#126468')), (1, C('#1c8c88'))])                  # the back wall, in shadow
    for x in range(10, 74, 8):
        P.rect(x, 15, x + 0.7, 33, C('#0c4c54', 170))
    post(P, 6, 13, H)
    post(P, 75.4, 13, H)
    P.grad(4, 33, 80, H, [(0, C('#34c8bc')), (0.5, C('#20a8a4')), (1, C('#147c80'))])     # the counter front, painted planks
    for y in (37.4, 41.6):
        P.rect(4, y, 80, y + 0.6, C('#0c5c64', 170))
    P.grad(3, 31.4, 81, 34, [(0, C('#ffe0a8')), (1, C('#c89050'))])
    for x, y in ((13, 28.4), (19.4, 28.4), (25.8, 28.4), (16.2, 23.6), (22.6, 23.6)):   # coconuts for sale, in a heap
        coconut(P, x, y, 3.2)
    coconut(P, 68, 28.4, 3.4, straw=True)                                            # one open, a straw in it
    thatch(P, 0, W, 1, 13, 3)
    im = None
    w = text_width('COCO GELADO')
    sign(P, 55 - w / 2 - 4, 15.4, 55 + w / 2 + 3, 24.6, '#fff4d0', '#6a4a1c')
    if on:
        bulbs(P, 8, 76, 14.4, 1.6, True)
    im = done(P, 32)
    text(im, 55, 17, 'COCO GELADO', (30, 120, 60, 255), center=True)
    return im


def kiosk_bar(on=False):
    """A bar on the sand: a plank roof to run on (row 1), lamps on a string, a counter in the beer's colours. 116 wide, 44 high."""
    W, H = 116, 46
    P = Painter(W, H)
    P.grad(8, 14, 108, 33, [(0, C('#5a2c34')), (1, C('#8a4440'))])                   # inside, in shadow
    for y in (19.6, 26.4):                                                           # shelves of bottles
        P.rect(12, y, 52, y + 0.9, C('#e8b070'))
        for k in range(9):
            c = ('#c87028', '#3c9c50', '#e8d8a0', '#a83c28', '#f4f4f4')[(k + int(y)) % 5]
            P.rect(14 + k * 4, y - 4.4, 15.8 + k * 4, y, C(c))
            P.rect(14.4 + k * 4, y - 5.6, 15.4 + k * 4, y - 4.4, C(c))
    P.grr((56, 16, 106, 31), 1, [(0, C('#2c3848')), (1, C('#1c2434'))])              # the blackboard
    post(P, 5, 12, H, 3, [(0, C('#ffffff')), (1, C('#b8c0d0'))])
    post(P, 108, 12, H, 3, [(0, C('#ffffff')), (1, C('#b8c0d0'))])
    P.grad(3, 33, 113, H, ramp(PLASTIC['red']))                                      # the counter, in Onça red
    for x in range(3, 113, 22):
        P.rect(x, 33, x + 0.8, H, C('#70101c', 150))
    P.grad(2, 31.4, 114, 34, [(0, C('#ffe0a8')), (1, C('#c89050'))])
    P.grad(1, 3.6, 115, 13, [(0, C('#fff07a')), (1, C('#f0a81a'))])                  # the fascia, with the house's name on it
    for x in range(2, 114, 8):
        P.poly([(x, 13), (x + 4, 15.4), (x + 8, 13)], C('#e8303c'))
    P.grad(0, 1, W, 4.4, PLANK)
    cap(P, 1, W - 1, 1)
    bulbs(P, 6, 110, 15.6, 2.2, on)
    im = done(P, 40)
    text(im, 58, 5, 'BAR DO CARAMELO', (150, 40, 30, 255), center=True)
    text(im, 81, 18, 'CAIPIRINHA', (255, 255, 255, 255), center=True)
    text(im, 81, 24, 'PASTEL', (255, 226, 122, 255), center=True)
    text(im, 30, 37, 'ONÇA', (255, 255, 255, 255), center=True)
    text(im, 86, 37, 'ONÇA', (255, 255, 255, 255), center=True)
    return im


def mono(P, x, base, col='red', face=1, s=1.0):
    """The plastic chair of every bar in Brazil, in profile. x is the middle of the seat."""
    hi, midc, lo = PLASTIC[col]
    f = face
    P.line([(x - f * 3.6 * s, base - 8 * s), (x - f * 5.4 * s, base)], C(lo), 1.5 * s)          # back leg
    P.line([(x + f * 3.4 * s, base - 8 * s), (x + f * 4.8 * s, base)], C(midc), 1.5 * s)        # front leg
    P.gpoly([(x - f * 3.2 * s, base - 9 * s), (x - f * 6.4 * s, base - 19 * s), (x - f * 4.2 * s, base - 19.4 * s), (x - f * 1.2 * s, base - 9 * s)],
            [(0, C(hi)), (1, C(midc))])                                                          # the back
    for k in range(2):
        y = base - (12.6 + k * 3) * s
        P.line([(x - f * (3.6 + k * 0.8) * s, y), (x - f * (2.2 + k * 0.9) * s, y)], C(lo), 0.7 * s)   # its slots
    P.grr((x - 4.4 * s, base - 9.6 * s, x + 4.6 * s, base - 7.2 * s), 1 * s, [(0, C(hi)), (1, C(midc))])   # the seat
    P.line([(x - f * 5.2 * s, base - 14 * s), (x + f * 3.6 * s, base - 13.4 * s), (x + f * 4 * s, base - 9 * s)], C(midc), 1.3 * s)   # the arm
    P.line([(x - f * 5.2 * s, base - 14.5 * s), (x + f * 3.4 * s, base - 13.9 * s)], C(hi), 0.6 * s)


def table(P, x, base, col='red', w=11.0, h=15.0, s=1.0):
    """The square plastic table that goes with them."""
    hi, midc, lo = PLASTIC[col]
    for sg in (-1, 1):
        P.line([(x + sg * (w - 2.4) * s, base - h * s + 2), (x + sg * (w - 0.6) * s, base)], C(lo if sg < 0 else midc), 1.7 * s)
    P.grr((x - w * s + 1.6, base - h * s + 2, x + w * s - 1.6, base - h * s + 4.6), 0.6, [(0, C(midc)), (1, C(lo))])
    P.grr((x - w * s, base - h * s, x + w * s, base - h * s + 2.6), 1, [(0, C(hi)), (1, C(midc))])
    P.rect(x - w * s + 1, base - h * s, x + w * s - 1, base - h * s + 0.8, C('#ffffff', 170))


def table_set(col='red'):
    """A table for two with its chairs, a bottle and two glasses on it. Too long to hop: a full jump."""
    P = Painter(54, 30)
    base = 29
    mono(P, 9.4, base, col, 1)
    mono(P, 44.6, base, col, -1)
    table(P, 27, base, col)
    P.grr((25, 4.4, 28.2, 14.2), 1, [(0, C('#d8a040')), (0.5, C('#a86c1c')), (1, C('#6a4010'))], horizontal=True)    # the bottle
    P.rect(25.9, 2.4, 27.3, 5, C('#a86c1c'))
    P.rect(25, 8.4, 28.2, 11, C(PLASTIC[col][1]))
    for x in (20.6, 31.6):
        P.grad(x, 10.4, x + 2.6, 14.2, [(0, C('#fff0a0', 230)), (1, C('#f0b840', 230))])
        P.rect(x, 10.4, x + 2.6, 11.4, C('#ffffff'))
    im = bold(P, 20)
    return im


def chair_stack(col='red', n=6):
    """Chairs stacked for the night, taller than a hop. Jump it from close, or go over the top."""
    hi, midc, lo = PLASTIC[col]
    H = 22 + n * 3
    P = Painter(24, H)
    base = H - 1
    for k in range(n - 1, 0, -1):         # the shells of the ones on top: seat on seat, the backs nested
        x, y = 12, base - k * 3.0
        P.gpoly([(x - 3.2, y - 9), (x - 6.4, y - 19), (x - 4.2, y - 19.4), (x - 1.2, y - 9)], [(0, C(hi)), (1, C(midc))])
        P.grr((x - 4.4, y - 9.6, x + 4.6, y - 7.4), 1, [(0, C(hi)), (1, C(midc))])
        P.rect(x - 4, y - 7.4, x + 4.4, y - 6.8, C(lo))
        P.line([(x - 5.2, y - 14), (x + 3.6, y - 13.4), (x + 4, y - 9)], C(midc), 1.1)
    mono(P, 12, base, col, 1)
    return bold(P, 14)


def chair(col='#e8303c', flip=False):
    """The low folding beach chair: aluminium tube and striped canvas. A hop."""
    P = Painter(24, 21)
    b = 20
    P.line([(6, b), (17, b - 10)], C('#aab4c8'), 1.3)                    # the legs cross
    P.line([(7, b - 10), (19, b)], C('#f4f8ff'), 1.3)
    P.line([(3, b - 18.6), (7.6, b - 8)], C('#f4f8ff'), 1.3)             # the frame of the back
    P.line([(4.6, b - 17.4), (8.4, b - 9.4)], C(col), 3.2)               # canvas: the back
    P.line([(8.4, b - 9.6), (18.6, b - 10.4)], C(col), 3.0)              # and the seat
    P.line([(5.6, b - 15.2), (6.6, b - 13.2)], C('#ffffff'), 3.2)
    P.line([(11.4, b - 9.8), (13.4, b - 10)], C('#ffffff'), 3.0)
    P.line([(4.4, b - 13), (16.6, b - 14), (18, b - 10.4)], C('#d8e0ec'), 1.0)   # the arm
    im = bold(P, 12)
    return im.transpose(Image.FLIP_LEFT_RIGHT) if flip else im


def lounger(col='#2c8ae8'):
    """An espreguiçadeira with a towel on it. Longer than a hop."""
    P = Painter(42, 18)
    b = 17
    for x in (8, 30):
        P.line([(x, b), (x + 2, b - 6)], C('#aab4c8'), 1.2)
    P.line([(2, b - 15), (12, b - 6.6), (39, b - 6.6)], C('#f4f8ff'), 2.4)
    P.line([(3.4, b - 13.6), (12.4, b - 7.4), (26, b - 7.4)], C(col), 1.6)
    P.gpoly([(24, b - 8.6), (39.6, b - 8.6), (40.6, b - 3.4), (36, b - 3.4), (35, b - 6), (24, b - 6)], [(0, C('#fff07a')), (1, C('#f0a020'))])
    return bold(P, 12)


SAND = [(0, C('#f8d890')), (0.5, C('#e0b468')), (1, C('#b08040'))]     # built sand is wet: darker than the lane


def castle(big=False):
    """A sandcastle. The small one is a hop; the big one, with its two towers, a jump."""
    if not big:
        P = Painter(22, 17)
        P.gpoly([(1, 17), (4, 9), (18, 9), (21, 17)], SAND)
        P.gpoly([(7, 9.4), (7.6, 3), (9, 3), (9, 4.4), (10.4, 4.4), (10.4, 3), (11.6, 3), (11.6, 4.4), (13, 4.4), (13, 3), (14.4, 3), (15, 9.4)], SAND)
        P.ell((9.6, 6, 12.4, 10), C('#7a5428'))
        P.rect(10.8, 0, 11.4, 3.2, C('#6a4a1c'))
        P.poly([(11.4, 0), (15, 1.2), (11.4, 2.4)], C('#e8303c'))
        return bold(P, 12)
    P = Painter(40, 30)
    P.gpoly([(1, 30), (5, 19), (35, 19), (39, 30)], SAND)
    for x in (5, 26):                       # two towers with battlements
        P.gpoly([(x, 20), (x + 0.6, 8), (x + 2.4, 8), (x + 2.4, 9.6), (x + 3.8, 9.6), (x + 3.8, 8), (x + 5.4, 8), (x + 5.4, 9.6), (x + 6.8, 9.6), (x + 6.8, 8), (x + 8.4, 8), (x + 9, 20)], SAND)
        P.rect(x + 3.8, 12, x + 5.2, 15, C('#7a5428'))
    P.gpoly([(13, 20), (13.6, 12), (26.4, 12), (27, 20)], SAND)
    P.ell((17, 20, 23, 31), C('#7a5428'))
    P.rect(19.6, 3, 20.3, 12, C('#6a4a1c'))
    P.poly([(20.3, 3), (25.4, 4.8), (20.3, 6.6)], C('#ffd040'))
    for x in (9, 30):
        P.ell((x - 1, 25, x + 1, 27), C('#fff8e0'))      # shells pressed into the wall
    return bold(P, 12)


def bucket():
    """What dug the hole: a bucket and a spade. It hurts nobody."""
    P = Painter(16, 12)
    P.gpoly([(2, 4), (10, 4), (9, 11.6), (3, 11.6)], [(0, C('#6cd0ff')), (1, C('#1c78c8'))], horizontal=True)
    P.rect(1.6, 3.4, 10.4, 4.8, C('#ffd040'))
    P.line([(11, 11.6), (14.6, 2)], C('#e8303c'), 1.0)
    P.ell((13.4, 0.4, 15.8, 3.4), C('#e8303c'))
    return done(P, 8)


def hole(w=30):
    """The hole a child dug: this act's pit on dry sand. Row 0 is the top of the lane. Its mouth is wider than its
    shaft and its sides are rough, because it was dug in sand."""
    H = 52
    P = Painter(w + 16, H)

    def edge(y, side):
        flare = 4.5 * max(0.0, 1 - y / 13.0) ** 1.5
        wob = 0.8 * math.sin(y / 4.1 + side * 2) + 0.4 * math.sin(y / 1.9 + side)
        return 5 - flare + wob if side == 0 else w + 3 + flare + wob
    P.gpoly([(edge(y, 0), y) for y in range(0, H + 1, 2)] + [(edge(y, 1), y) for y in range(H, -1, -2)],
            [(0, C('#9c6838')), (0.16, C('#6c4428')), (0.5, C('#4a2e24')), (1, C('#33201e'))])
    for y in range(H):
        k = 1 - 0.75 * y / H
        P.rect(edge(y, 0), y, edge(y, 0) + 2.4, y + 1, C('#d8a060', int(190 * k)))        # the wall the light falls on
        P.rect(edge(y, 1) - 2.4, y, edge(y, 1), y + 1, C('#2c1a18', int(170 * k)))        # and the one in shade
        P.rect(edge(y, 0) - 1.4, y, edge(y, 0), y + 1, C('#fff0c0', int(170 * k)))        # the lip of sand round its mouth
        P.rect(edge(y, 1), y, edge(y, 1) + 1.4, y + 1, C('#b88448', int(190 * k)))
    r = random.Random(4)
    for _ in range(w // 3):                      # layers in the sand
        x, y = r.uniform(9, w - 2), r.uniform(5, 34)
        P.rect(x, y, x + r.uniform(2, 6), y + 0.8, C('#c89858', 90))
    return pixels(P, colors=16)


def heap():
    """Sand thrown out of the hole, beside it. Stands on the lane's surface; it hurts nobody, it only says: a hole."""
    P = Painter(26, 10)
    P.gpoly([(0, 10), (5, 4), (11, 1.6), (17, 3.6), (22, 2.4), (26, 10)], SAND)
    P.ell((7, 3, 13, 6), C('#fff0b8', 160))
    return done(P, 8)


def varal():
    """A line of cangas for sale between two bamboo poles. Standing does not fit under them: a slide does. 76 wide; the cloth ends 26 above the sand."""
    W, H = 76, 62
    P = Painter(W, H)
    for x in (2, 71.4):
        post(P, x, 3, H)
    rope = [(3, 6 + 3.4 * math.sin(i / 20 * math.pi)) if False else (3 + 70 * i / 20, 5 + 3.4 * math.sin(i / 20 * math.pi)) for i in range(21)]
    P.line(rope, C('#8a6428'), 0.8)
    bottom = H - 26
    looks = ('tie', 'brasil', 'stripe', 'hibisco')
    for k, look in enumerate(looks):
        x0 = 7 + k * 16.4
        x1 = x0 + 14
        y0 = 6 + 3.4 * math.sin((x0 + 7 - 3) / 70 * math.pi)
        if look == 'tie':                 # tie-dye rings
            P.grad(x0, y0, x1, bottom, [(0, C('#ff6aa8')), (1, C('#c83c8c'))])
            for rr, col in ((6, '#ffd040'), (4.4, '#ff8a2c'), (2.6, '#fff07a'), (1, '#ff6aa8')):
                P.ell((x0 + 7 - rr, y0 + 14 - rr, x0 + 7 + rr, y0 + 14 + rr), C(col))
        elif look == 'brasil':            # the flag, which half the beach is lying on
            P.grad(x0, y0, x1, bottom, [(0, C('#3cb85c')), (1, C('#1c8a44'))])
            cy = (y0 + bottom) / 2
            P.poly([(x0 + 1.6, cy), (x0 + 7, cy - 7), (x1 - 1.6, cy), (x0 + 7, cy + 7)], C('#ffd840'))
            P.ell((x0 + 4.2, cy - 2.8, x0 + 9.8, cy + 2.8), C('#2c5cc0'))
        elif look == 'stripe':
            for i, y in enumerate(range(int(y0), bottom, 4)):
                P.rect(x0, y, x1, min(bottom, y + 4), C(('#18b8c0', '#ffffff', '#ffd040', '#ffffff')[i % 4]))
        else:                             # hibiscus on blue
            P.grad(x0, y0, x1, bottom, [(0, C('#3c8cf0')), (1, C('#2458c0'))])
            for fx, fy in ((4, 6), (10, 13), (4.6, 20), (10, 26)):
                for a in range(5):
                    ax, ay = math.cos(a * 1.257) * 1.8, math.sin(a * 1.257) * 1.8
                    P.ell((x0 + fx + ax - 1.5, y0 + fy + ay - 1.5, x0 + fx + ax + 1.5, y0 + fy + ay + 1.5), C('#ff5a6e'))
                P.ell((x0 + fx - 0.8, y0 + fy - 0.8, x0 + fx + 0.8, y0 + fy + 0.8), C('#ffe060'))
        P.grad(x0, y0, x0 + 2, bottom, [(0, C('#ffffff', 70)), (1, C('#ffffff', 0))], horizontal=True)
        P.grad(x1 - 3, y0, x1, bottom, [(0, C('#000000', 0)), (1, C('#000000', 60))], horizontal=True)
        for fx in range(int(x0), int(x1), 2):   # the fringe
            P.rect(fx, bottom, fx + 0.8, bottom + 1.6, C('#ffffff', 220))
        for cx_ in (x0 + 1.4, x1 - 2.2):  # pegs
            P.rect(cx_, y0 - 1.6, cx_ + 1, y0 + 1.6, C('#f0d488'))
    return bold(P, 28)


def cart(k=0):
    """The picolé cart under its little parasol, pushed along the sand toward him. A jump."""
    P = Painter(44, 44)
    P.rect(18.4, 10, 19.6, 26, C('#e8ecf4'))
    for i in range(6):
        col = '#ffc828' if i % 2 == 0 else '#e8303c'
        x0, x1 = 5 + i * 4.6, 9.6 + i * 4.6
        P.gpoly([(19, 3), (x0, 10), (x1, 10)], [(0, mix(col, '#ffffff', 0.25)), (1, C(col))])
        P.ell((x0, 8.6, x1, 12.4), mix(col, '#000000', 0.15))
    P.grr((2, 24, 37, 38), 1.6, [(0, C('#ffffff')), (0.6, C('#e0e8f4')), (1, C('#a8b8d0'))])
    P.rect(2, 27.6, 37, 34.6, C('#2c7ae0'))
    P.rect(2, 24, 37, 25.4, C('#ffffff'))
    P.line([(37, 26), (42.6, 21.6)], C('#6a7890'), 1.2)                 # the handle
    for x in (9, 30):
        a = k * 0.8
        P.ell((x - 3.6, 36, x + 3.6, 43.2), C('#2a2438'))
        P.ell((x - 1.6, 38, x + 1.6, 41.2), C('#c8d0e0'))
        P.line([(x, 39.6), (x + math.cos(a) * 3, 39.6 + math.sin(a) * 3)], C('#c8d0e0'), 0.6)
    im = bold(P, 16)
    text(im, 20, 28, 'PICOLÉ', (255, 255, 255, 255), center=True)
    return im


def crab(f=0):
    """A maria-farinha, the pale ghost crab of the dry sand. It runs sideways out of its hole and back. A hop."""
    P = Painter(18, 12)
    up = 0.8 if f else 0
    for sg in (-1, 1):
        for k in range(3):
            x = 9 + sg * (3 + k * 1.6)
            P.line([(x, 7.6 - up), (x + sg * (2.6 + (f * (k % 2)) * 1), 9 - up), (x + sg * 3.4, 11.6)], C('#c89c58'), 0.9)
        P.line([(9 + sg * 4, 6 - up), (9 + sg * 7, 4.4 - up + f)], C('#e8c888'), 1.3)                     # claws
        P.ell((9 + sg * 7 - 1.6, 2.4 - up + f, 9 + sg * 7 + 1.6, 5.6 - up + f), C('#fff0c8'))
        P.rect(9 + sg * 2 - 0.4, 0.6 - up, 9 + sg * 2 + 0.4, 4, C('#c89c58'))                             # eyes on stalks
        P.ell((9 + sg * 2 - 1, 0 - up, 9 + sg * 2 + 1, 2 - up), C('#20141c'))
    P.gell((4, 3.4 - up, 14, 9.6 - up), [(0, C('#fff4d0')), (0.5, C('#f0d498')), (1, C('#c09450'))])
    return bold(P, 10)


def burrow():
    """Its hole: a dark eye in the sand with a fan of little balls round it."""
    P = Painter(14, 6)
    P.ell((3, 1, 11, 5), C('#5a3c20'))
    P.ell((4, 2, 10, 5), C('#2c1c14'))
    for x, y in ((1, 4), (12, 3.6), (1.6, 1.6), (12.4, 1.2)):
        P.ell((x - 0.8, y - 0.8, x + 0.8, y + 0.8), C('#d8a868'))
    return pixels(P, colors=6)


def gaivota(f=0):
    """A gull coming in low for somebody's pastel, at the height of his head. A slide."""
    P = Painter(26, 14)
    P.gell((7, 6, 20, 11), [(0, C('#ffffff')), (1, C('#c8d0e0'))])
    P.ell((3, 5, 9.6, 10.6), C('#ffffff'))
    P.poly([(3.4, 7.6), (0, 8.6), (3.4, 9.4)], C('#ffb020'))
    P.rect(5, 6.8, 6, 7.8, C('#20141c'))
    P.poly([(19, 7.6), (25.4, 6.6), (25, 9.6), (19.6, 9.8)], C('#8a94a8'))
    if f == 0:
        P.gpoly([(9, 7), (14, 0.6), (19.6, 1.4), (17, 7.4)], [(0, C('#c8d0e0')), (1, C('#8a94a8'))])
        P.poly([(14, 0.6), (19.6, 1.4), (18, 3)], C('#3c3448'))
    else:
        P.gpoly([(9, 8.6), (13.6, 13.4), (19, 12.6), (17, 8.6)], [(0, C('#c8d0e0')), (1, C('#8a94a8'))])
        P.poly([(13.6, 13.4), (19, 12.6), (17.6, 11)], C('#3c3448'))
    return bold(P, 10)


def boards():
    """Surfboards for hire, stuck upright in the sand: a wall. Over the top, from something higher."""
    P = Painter(36, 54)
    for k, col in enumerate(('#ffc828', '#18b8c0', '#ff6aa8')):
        x = 7 + k * 10.6
        top = 3 + (k % 2) * 4
        P.gell((x - 4.4, top, x + 4.4, 60), [(0, mix(col, '#ffffff', 0.35)), (0.5, C(col)), (1, mix(col, '#000000', 0.25))], horizontal=True)
        P.rect(x - 0.5, top + 5, x + 0.5, 53, C('#ffffff', 190))
        P.rect(x - 3.4, 30 + k * 4, x + 3.4, 33 + k * 4, C('#ffffff', 200))
    return bold(P, 14)


def fogueira(f=0):
    """Sunset: a fire for the evening's luau. A jump."""
    P = Painter(26, 28)
    P.ell((-2, 6, 28, 34), C('#ffb040', 70), blur=2.2)
    for a, b in (((3, 26), (20, 21)), ((23, 26), (6, 21)), ((2, 23), (24, 24.6))):
        P.line([a, b], C('#5a3420'), 3.0)
        P.line([(a[0], a[1] - 0.8), (b[0], b[1] - 0.8)], C('#a8703c'), 1.0)
    sway = 1.6 if f else -1.6
    P.gpoly([(5, 23), (7, 12), (10 + sway, 16), (12.6 + sway * 1.4, 2), (16, 13), (19 - sway, 9), (21, 23)], [(0, C('#ffe060')), (0.5, C('#ff8a2c')), (1, C('#e8303c'))])
    P.gpoly([(9, 23), (11, 15), (13 + sway * 0.6, 9), (15.6, 16), (17, 23)], [(0, C('#fffbe0')), (1, C('#ffd040'))])
    return bold(P, 12)


def coco_solto():
    """A green coconut on its way down from a palm. Its shadow on the sand comes first."""
    P = Painter(10, 10)
    coconut(P, 5, 5, 4)
    return bold(P, 6)


def bola(k=0):
    """The ball from a kickabout on the sand. Two frames, to roll."""
    P = Painter(12, 12)
    P.gell((1, 1, 11, 11), [(0, C('#ffffff')), (0.6, C('#e8ecf4')), (1, C('#a8b0c4'))])
    spots = ((6, 6), (2.6, 3.4), (9.4, 3.4), (2.6, 8.8), (9.4, 8.8)) if k == 0 else ((6, 2.8), (6, 9.4), (2.4, 6), (9.6, 6))
    for x, y in spots:
        P.ell((x - 1.5, y - 1.5, x + 1.5, y + 1.5), C('#1a1a24'))
    return bold(P, 6)


# ------------------------------------------------------------------ more to stand on

def restaurante(on=False):
    """A restaurant on two floors. Its terrace is a floor (row 45); at the end of the terrace the upstairs room is a wall, and
    the thatch over that room the top floor (row 1). Downstairs the tables are laid, behind the lane. 156 wide, 88 high."""
    W, H = 156, 90
    R0 = 96                               # where the upstairs room starts
    P = Painter(W, H)
    # downstairs: the dining room, open to the sand
    P.grad(8, 56, 148, 80, [(0, C('#6a3c34')), (1, C('#a86850'))])
    P.grad(8, 78, 148, H, [(0, C('#c89868')), (1, C('#a87848'))])
    P.grr((16, 59, 50, 73), 1, [(0, C('#7cd8f0')), (0.6, C('#28a8d0')), (1, C('#fff0c0'))])      # a window on the sea
    P.rect(32.4, 59, 33.4, 73, C('#fff8e8'))
    P.rect(16, 65.6, 50, 66.4, C('#fff8e8'))
    for x, col in ((30, 'yellow'), (78, 'red'), (124, 'yellow')):
        mono(P, x - 13, 89, col, 1, 0.8)
        mono(P, x + 13, 89, col, -1, 0.8)
        table(P, x, 89, col, 9, 12, 1.0)
    P.grad(8, 56, 148, H, [(0, C('#3c2038', 100)), (1, C('#3c2038', 50))])                       # all of it in shade, so the lane reads
    # the terrace: a balustrade, a table under its own parasol
    for x in range(8, R0 - 2, 6):
        P.rect(x, 34, x + 1.2, 45, C('#fff8e8'))
    P.rect(4, 33, R0, 34.6, C('#ffffff'))
    P.rect(47.4, 18, 48.4, 45, C('#e8ecf4'))
    for k in range(6):
        col = '#ffc828' if k % 2 == 0 else '#ffffff'
        P.gpoly([(48, 13), (30 + k * 6, 20), (36 + k * 6, 20)], [(0, mix(col, '#ffffff', 0.25)), (1, C(col))])
        P.ell((30 + k * 6, 18.6, 36 + k * 6, 22.4), mix(col, '#000000', 0.14))
    table(P, 48, 45, 'yellow', 8, 11)
    mono(P, 36, 45, 'yellow', 1, 0.75)
    mono(P, 60, 45, 'yellow', -1, 0.75)
    # the room upstairs: a wall to the terrace, shutters, the thatch
    P.grad(R0, 13, 152, 46, [(0, C('#fff07a')), (1, C('#ffc828'))])
    P.grad(R0, 13, R0 + 3, 46, [(0, C('#fffbe0')), (1, C('#ffe060'))], horizontal=True)
    for x in (108, 131):
        P.grr((x, 20, x + 14, 38), 1, [(0, C('#34c8bc')), (1, C('#147c80'))])
        for y in range(22, 37, 3):
            P.rect(x + 1.4, y, x + 12.6, y + 0.8, C('#0c5c64', 190))
        P.rect(x + 6.6, 20, x + 7.4, 38, C('#0c5c64'))
    for x in (5, 73, 147):
        post(P, x, 58, H, 3, [(0, C('#ffffff')), (1, C('#b8c0d0'))])
    P.grad(2, 49, 154, 58, [(0, C('#3c8cf0')), (1, C('#2458c0'))])                                # the fascia, with the name
    P.rect(2, 57, 154, 58.4, C('#fff8e8'))
    P.grad(0, 45, W, 49.4, PLANK)
    cap(P, 1, R0, 45)
    thatch(P, R0 - 6, W, 1, 13, 7)
    bulbs(P, 6, R0 - 4, 24.6, 3.0, on)
    im = done(P, 48)
    text(im, 78, 50, 'RESTAURANTE MARÉ ALTA', (255, 255, 255, 255), center=True)
    return im


def barraca(what='AÇAÍ', cols=('#8a3cc0', '#ffffff'), on=False):
    """A stall under a striped canvas: the canvas is a floor (row 1). 60 wide, 44 high."""
    W, H = 60, 46
    P = Painter(W, H)
    for x in (4, 53.4):
        P.grad(x, 8, x + 2.6, H, STEEL, horizontal=True)
    n = 8
    for k in range(n):
        a0, a1 = 1 + k * 58 / n, 1 + (k + 1) * 58 / n
        c = cols[k % 2]
        P.grad(a0, 3, a1, 9, [(0, mix(c, '#ffffff', 0.3)), (1, C(c))])
        P.gpoly([(a0, 9), (a1, 9), (a1, 12.6), (a0, 12.6)], [(0, mix(c, '#000000', 0.12)), (1, mix(c, '#000000', 0.28))])
        P.ell((a0, 10.8, a1, 14.8), mix(c, '#000000', 0.2))
    sign(P, 12, 17, 48, 27, '#fff4d0', cols[0])
    P.grad(5, 31, 55, H, [(0, C('#ffffff')), (0.2, C('#e8ecf4')), (1, C('#a8b4c8'))])
    P.rect(5, 31, 55, 32.4, C('#ffffff'))
    P.rect(5, 36, 55, 40, C(cols[0]))
    cap(P, 0.6, W - 0.6, 1)
    im = done(P, 24)
    text(im, 30, 19, what, C(cols[0]), center=True)
    return im


def canoa(name='LIBERDADE'):
    """A fisherman's canoe pulled up on two logs: a step up, a floor along its gunwale (row 1). 78 wide, 21 high."""
    W, H = 78, 23
    P = Painter(W, H)
    for x in (16, 56):                    # the rollers it sits on
        P.gell((x, 17.6, x + 7, 23.4), [(0, C('#c89a6c')), (1, C('#5a3420'))])
    P.gpoly([(0, 1), (78, 1), (71, 16), (60, 19.4), (16, 19.4), (6, 16)], [(0, C('#ffffff')), (0.5, C('#e8ecf4')), (1, C('#98a8c0'))])
    P.poly([(1.6, 4.6), (76.4, 4.6), (73, 12.4), (4.4, 12.4)], C('#2c7ae0'))
    P.poly([(6.4, 15), (71.4, 15), (70, 17), (7.8, 17)], C('#e8303c'))
    cap(P, 1, 77, 1)
    im = done(P, 16)
    text(im, 39, 6, name, (255, 255, 255, 255), center=True)
    return im


def crates(n=2, col='yellow'):
    """Crates of empties stacked behind a bar: steps up to its roof. Each is 11 high; he stands on row 1."""
    hi, midc, lo = PLASTIC[col]
    W, H = 20, n * 11 + 2
    P = Painter(W, H)
    for k in range(n):
        y = 1 + k * 11
        P.grr((0.6, y, W - 0.6, y + 11), 1, ramp(PLASTIC[col]))
        for x in (3, 8.4, 13.8):
            P.rr((x, y + 3, x + 3.6, y + 6), 0.6, C(lo))
        P.rect(2, y + 7.6, W - 2, y + 8.4, C(hi, 150))
    cap(P, 1, W - 1, 1)
    return done(P, 12)


def isopor():
    """The styrofoam cooler no family goes without: a low step (row 1)."""
    P = Painter(18, 14)
    P.grr((0.6, 1, 17.4, 14), 1.4, [(0, C('#ffffff')), (0.5, C('#e8f0f8')), (1, C('#a8b8d0'))])
    P.rect(0.6, 5, 17.4, 6.4, C('#2c8ae8'))
    P.line([(3, 3), (9, -1), (15, 3)], C('#2c8ae8'), 0.9)
    cap(P, 1, 17, 1)
    return done(P, 8)


def posto():
    """The lifeguards' tower: a platform (row 45) and a roof over it (row 1), both to run on. 48 wide, 88 high."""
    W, H = 48, 90
    P = Painter(W, H)
    for x0, x1 in ((7, 3), (41, 45)):     # splayed legs and their braces
        P.line([(x0, 49), (x1, H)], C('#f4f4f4'), 2.4)
    P.line([(6, 60), (43, 84)], C('#d8d8e0'), 1.2)
    P.line([(42, 60), (5, 84)], C('#d8d8e0'), 1.2)
    P.grad(6, 13, 42, 45, [(0, C('#fff07a')), (1, C('#ffc828'))])                 # the cabin
    P.grr((11, 19, 37, 32), 1, [(0, C('#3c2c3c')), (1, C('#5a4458'))])
    P.rect(6, 36, 42, 38.6, C('#e8303c'))
    P.gell((27, 36.6, 37, 46.6), [(0, C('#ff7060')), (1, C('#c82030'))])          # a lifebuoy on the wall
    P.ell((30, 39.6, 34, 43.6), C('#ffc828'))
    P.rect(31.4, 36.6, 32.6, 39.6, C('#ffffff'))
    P.rect(31.4, 43.6, 32.6, 46.6, C('#ffffff'))
    P.grad(2, 45, 46, 49.6, [(0, C('#ff7060')), (1, C('#c82030'))])
    cap(P, 2, 46, 45)
    P.gpoly([(0, 13.4), (4, 1), (44, 1), (48, 13.4)], [(0, C('#ff7060')), (0.5, C('#e02c30')), (1, C('#98142c'))])
    cap(P, 4.4, 43.6, 1)
    im = done(P, 24)
    text(im, 24, 5, 'POSTO 4', (255, 255, 255, 255), center=True)
    return im


# ------------------------------------------------------------------ when the tide is in (Phase 2)

def tide(w=96, mood='sunset'):
    """The sea in the lane at high tide: this act's river. Row 0 is the top of the lane."""
    P = Painter(w, 52, (0, 0, 0, 255))
    if mood == 'noon':
        P.grad(0, 0, w, 52, [(0, C('#9cf0e0')), (0.2, C('#38c0d4')), (1, C('#1668a8'))])
        glint = '#ffffff'
    else:
        P.grad(0, 0, w, 52, [(0, C('#ffb890')), (0.16, C('#c86c90')), (0.5, C('#6c4c98')), (1, C('#2c2c6c'))])
        glint = '#ffd890'
    r = random.Random(3)
    for _ in range(w // 3):
        x, y = r.uniform(0, w), r.uniform(3, 48)
        P.rect(x, y, x + r.uniform(4, 14), y + 0.8, C(glint, r.randint(60, 170)))
    P.rect(0, 0, w, 1.6, C('#ffffff' if mood == 'noon' else '#fff0e0'))
    return pixels(P, colors=16)


def bodyboard(col='#ff6aa8'):
    """A bodyboard adrift: the smallest thing to land on (row 1). 22 wide."""
    P = Painter(22, 8)
    P.grr((0.6, 1, 21.4, 6), 2, [(0, mix(col, '#ffffff', 0.3)), (1, mix(col, '#000000', 0.2))])
    P.grad(0, 5, 22, 8, [(0, C('#ffffff', 230)), (1, C('#ffffff', 0))])
    cap(P, 1.6, 20.4, 1)
    return done(P, 8)


def colchao():
    """An air mattress: it holds a moment and then folds under him. 40 wide."""
    P = Painter(40, 10)
    for k in range(5):
        x = 1 + k * 7.6
        P.grr((x, 1, x + 7.6, 7.6), 2.4, [(0, C('#ffe060')), (0.5, C('#ff9a2c')), (1, C('#c85c1c'))])
    P.grad(0, 6.6, 40, 10, [(0, C('#ffffff', 230)), (1, C('#ffffff', 0))])
    cap(P, 2, 38, 1)
    return done(P, 10)


def boia():
    """A lorry's inner tube, the float of every Brazilian childhood: it throws him up like a parasol does. 26 wide."""
    P = Painter(26, 12)
    P.gell((0.6, 1, 25.4, 11), [(0, C('#5a5468')), (0.5, C('#2c2838')), (1, C('#14101c'))])
    P.ell((7, 3, 19, 7.6), C('#14101c'))
    P.ell((4, 2.4, 12, 4.6), C('#a8a4b8', 180))
    P.grad(0, 9, 26, 12, [(0, C('#ffffff', 230)), (1, C('#ffffff', 0))])
    P.line([(3, 3.6), (8, 1.8), (18, 1.8), (23, 3.6)], C('#fffbe8'), 1.3)
    return done(P, 8)


def deck(w=64):
    """A boardwalk on stilts, out over the water: a floor (row 1)."""
    P = Painter(w, 30)
    for x in range(4, w - 3, 19):
        post(P, x, 5, 30, 3, PLANK)
    P.grad(0, 1, w, 6.6, PLANK)
    for x in range(0, w, 8):
        P.rect(x, 3.4, x + 0.6, 6.6, C('#5a3820', 170))
    cap(P, 0.6, w - 0.6, 1)
    return done(P, 12)


def board(lines, kind='wood'):
    """A sign on a post, lettered in Portuguese."""
    w = max(text_width(s) for s in lines) + 10
    h = len(lines) * 8 + 6
    P = Painter(w, h + 12)
    P.grad(w / 2 - 1.5, h, w / 2 + 1.5, h + 12, [(0, C('#8a5c3c')), (1, C('#4a2c20'))], horizontal=True)
    cols = {'wood': ('#f0c888', '#c8905c'), 'warn': ('#ffe060', '#f0b020'), 'sea': ('#8ce0f0', '#38a8d0'), 'white': ('#ffffff', '#d8e0ec')}[kind]
    P.grr((0.5, 0.5, w - 0.5, h), 2, [(0, C(cols[0])), (1, C(cols[1]))])
    im = outline(pixels(P, colors=10), 0.5)
    ink = {'wood': (92, 52, 32, 255), 'warn': (60, 40, 20, 255), 'sea': (20, 60, 110, 255), 'white': (200, 40, 50, 255)}[kind]
    for k, s in enumerate(lines):
        text(im, w // 2 + 1, 5 + k * 8, s, ink, center=True)
    return im


def arrow():
    P = Painter(12, 12)
    P.poly([(3.6, 0.6), (8.4, 0.6), (8.4, 6), (11.4, 6), (6, 11.4), (0.6, 6), (3.6, 6)], C('#ffe060'))
    return pop(pixels(P, colors=4))


ALL = {
    'parasol-red': lambda: parasol('red'), 'parasol-yellow': lambda: parasol('yellow'), 'parasol-blue': lambda: parasol('blue'), 'parasol-brasil': lambda: parasol('brasil'),
    'parasol-orange': lambda: parasol('orange'), 'parasol-pink': lambda: parasol('pink'), 'parasol-aqua': lambda: parasol('aqua'),
    'kiosk-coco': kiosk_coco, 'kiosk-bar': kiosk_bar, 'restaurante': restaurante, 'barraca-acai': lambda: barraca('AÇAÍ', ('#8a3cc0', '#ffffff')),
    'barraca-milho': lambda: barraca('MILHO', ('#ffc828', '#3cae50')), 'barraca-tapioca': lambda: barraca('TAPIOCA', ('#ff8a2c', '#ffffff')),
    'kiosk-coco-on': lambda: kiosk_coco(True), 'kiosk-bar-on': lambda: kiosk_bar(True), 'restaurante-on': lambda: restaurante(True),
    'canoa': canoa, 'crates-1': lambda: crates(1), 'crates-2': lambda: crates(2, 'red'), 'crates-3': lambda: crates(3), 'isopor': isopor, 'posto': posto,
    'table-red': lambda: table_set('red'), 'table-yellow': lambda: table_set('yellow'), 'stack-red': lambda: chair_stack('red'), 'stack-yellow': lambda: chair_stack('yellow', 5),
    'stack-white': lambda: chair_stack('white', 7),
    'chair': chair, 'chair-blue': lambda: chair('#2c8ae8', True), 'chair-green': lambda: chair('#2ca850'), 'lounger': lounger,
    'castle': castle, 'castle-big': lambda: castle(True), 'bucket': bucket, 'heap': heap, 'varal': varal,
    'cart-0': lambda: cart(0), 'cart-1': lambda: cart(1), 'crab-0': lambda: crab(0), 'crab-1': lambda: crab(1), 'burrow': burrow,
    'gaivota-0': lambda: gaivota(0), 'gaivota-1': lambda: gaivota(1), 'boards': boards, 'fogueira-0': lambda: fogueira(0), 'fogueira-1': lambda: fogueira(1),
    'coco': coco_solto, 'bola-0': lambda: bola(0), 'bola-1': lambda: bola(1),
    'bodyboard': bodyboard, 'bodyboard-aqua': lambda: bodyboard('#18b8c0'), 'colchao': colchao, 'boia': boia, 'deck-64': lambda: deck(64), 'deck-96': lambda: deck(96),
}

if __name__ == '__main__':
    import sys
    names = sys.argv[2:] or list(ALL)
    ims = [ALL[n]() for n in names]
    W = 640
    x = y = 6
    rowh = 0
    places = []
    for im in ims:
        if x + im.width + 6 > W:
            x, y, rowh = 6, y + rowh + 6, 0
        places.append((im, x, y))
        x += im.width + 6
        rowh = max(rowh, im.height)
    sheet = Image.new('RGBA', (W, y + rowh + 6), (244, 222, 160, 255))
    for im, x, y in places:
        sheet.alpha_composite(im, (x, y))
    sheet.resize((sheet.width * 3, sheet.height * 3), Image.NEAREST).save(sys.argv[1])

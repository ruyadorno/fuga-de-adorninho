"""Things to stand on: office furniture and street kit that make the upper routes.

Every function returns (image, dx, dy), measured from the top left corner of the surface
he stands on. They are drawn behind the lane and he runs in front of them, so they must
never look like an obstacle: each has a pale cap along the top, and none has the dark
ground shadow the obstacles have. Sizes are in src/game/platformSizes.json.
"""
from paint import C, Painter, mix, outline, pixels, ramp3, text

WOOD = ramp3('#f0b070', '#cf8644', '#9a5a2a')
STEEL = ramp3('#eef2f8', '#aab6c8', '#66728a')
CAP = [(0, C('#ffffff')), (1, C('#ffe9b0'))]
BINDERS = ('#ff5a6e', '#ffc23a', '#3fb8e8', '#6fdc6a', '#b08af0', '#ff8a3a', '#4a7ae0')


def done(P, colors=24):
    return outline(pixels(P, colors=colors), strength=0.55)


def cap(P, x0, x1, y=1):
    """The pale strip that says: you can stand here."""
    P.grad(x0, y, x1, y + 2.2, CAP)
    P.rect(x0, y + 2.2, x1, y + 3, C('#8a5a2a', 150))


def binders(P, x0, x1, base, seed, tall=10):
    """A row of binders standing on a shelf whose top is at `base`."""
    x, k = x0, seed
    while x < x1 - 3:
        w = 3 + (k * 7) % 3
        h = tall - (k * 5) % 4
        col = BINDERS[(k * 3 + seed) % len(BINDERS)]
        if (k + seed) % 6 == 5:
            x += w  # a gap where one was taken
        else:
            P.grad(x, base - h, x + w, base, [(0, C(col)), (1, mix(col, '#000000', 0.4))], horizontal=True)
            P.rect(x + 0.6, base - h + 2, x + w - 0.6, base - h + 3.2, C('#ffffff', 170))
            x += w + 0.5
        k += 1


def cabinet_low():
    """A two drawer filing cabinet."""
    P = Painter(34, 26)
    P.grad(1, 1, 33, 25, STEEL, horizontal=True)
    for k in range(2):
        y = 5 + k * 10
        P.rr((3, y, 31, y + 9), 1, C('#4a5670', 190))
        P.grr((3.6, y + 0.6, 30.4, y + 8.4), 1, STEEL, horizontal=True)
        P.rr((13, y + 5, 21, y + 6.8), 0.8, C('#3a465e'))
        P.rect(14, y + 1.6, 20, y + 3.6, C('#fff8e8'))
    cap(P, 1, 33)
    return done(P, 16), -1, -1


def bookcase(shelves=2):
    """Archive shelves full of binders. Two shelves is the middle floor, four is the top one."""
    H = shelves * 22
    P = Painter(50, H + 2)
    P.grad(1, 1, 49, H + 1, [(0, C('#6a3e1e')), (1, C('#3e2210'))])          # the dark inside
    for k in range(shelves):
        base = 1 + (k + 1) * 22 - 2
        binders(P, 4.5, 46, base, k * 3 + shelves, tall=13)
        P.grad(3, base, 47, base + 2, [(0, C('#f0b070')), (1, C('#9a5a2a'))])  # the shelf board
        P.rect(3, base - 16, 47, base - 15, C('#000000', 50))
    for x in (1, 46):
        P.grad(x, 1, x + 3, H + 1, WOOD, horizontal=True)
    cap(P, 1, 49)
    return done(P, 32), -1, -1


def shelf():
    """A plank on two brackets, fixed to the wall."""
    P = Painter(50, 14)
    for x in (8, 39):
        P.poly([(x, 5), (x + 3, 5), (x + 3, 7), (x + 1.4, 12.5), (x, 12.5)], C('#66728a'))
        P.rect(x, 5, x + 1, 12.5, C('#eef2f8'))
    P.grad(1, 3.4, 49, 6.2, [(0, C('#cf8644')), (1, C('#8a4e24'))])
    cap(P, 1, 49)
    return done(P, 12), -1, -1


# ---------------------------------------------------------------- street

def banca():
    """A newsstand: a green kiosk with the day's magazines out front. He runs past it or along its roof."""
    P = Painter(66, 46)
    P.grad(2, 4, 64, 45, [(0, C('#2f9a6a')), (0.5, C('#1f7a54')), (1, C('#12523a'))])
    P.grad(6, 9, 60, 36, [(0, C('#16382c')), (1, C('#0c2018'))])                    # the dark inside
    covers = ('#ff5a6e', '#ffc23a', '#3fb8e8', '#f4f4f4', '#b08af0', '#ff8a3a', '#6fdc6a')
    for row in range(3):                                                             # magazines in racks
        for k in range(7):
            x, y = 8 + k * 7.4, 11 + row * 8.4
            col = covers[(k * 2 + row * 3) % len(covers)]
            P.grad(x, y, x + 5.6, y + 6.6, [(0, C(col)), (1, mix(col, '#000000', 0.3))])
            P.rect(x + 1, y + 1, x + 4.6, y + 2.2, C('#ffffff', 190))
    P.grad(4, 36, 62, 39, [(0, C('#eef2f8')), (1, C('#8a98a8'))])                   # counter
    for x in range(8, 60, 9):
        P.rect(x, 40, x + 0.8, 45, C('#0c3a28', 170))
    cap(P, 0.6, 65.4)
    P.grad(0.6, 4, 65.4, 6.6, [(0, C('#1f7a54')), (1, C('#0c3a28'))])                # roof edge
    return done(P, 32), -1, -1


def bus_stop():
    """A bus shelter: a flat roof on two posts, a bench, a poster of the coast."""
    P = Painter(82, 46)
    for x in (5, 74):
        P.grad(x, 5, x + 2.6, 45, STEEL, horizontal=True)
    P.grad(12, 9, 70, 36, [(0, C('#d8f4ff', 110)), (1, C('#8ac8e8', 110))])         # glass back
    P.grr((16, 11, 40, 34), 1, [(0, C('#3a465e')), (1, C('#1e2638'))])              # poster frame
    P.grad(17.4, 12.4, 38.6, 24, [(0, C('#7ad8ff')), (1, C('#fff2b0'))])
    P.grad(17.4, 24, 38.6, 28, [(0, C('#3ab8e8')), (1, C('#2a7ad8'))])
    P.grad(17.4, 28, 38.6, 32.6, [(0, C('#ffe9a0')), (1, C('#f0c878'))])
    P.ell((30, 14, 36, 20), C('#fffbe0'))
    P.grad(44, 30, 68, 33, [(0, C('#ffc23a')), (1, C('#d88a00'))])                  # bench
    for x in (46, 64):
        P.rect(x, 33, x + 1.6, 45, C('#66728a'))
    cap(P, 0.6, 81.4)
    P.grad(0.6, 4, 81.4, 6.4, [(0, C('#aab6c8')), (1, C('#4a5670'))])
    return done(P, 32), -1, -1


def scaffold(levels=1):
    """Builders' scaffolding: steel tubes with a plank deck on top. Two levels make the top floor."""
    H = levels * 44
    P = Painter(66, H + 2)
    tube = [(0, C('#eef2f8')), (0.5, C('#9aa6b8')), (1, C('#4a5670'))]
    for k in range(levels):
        y0, y1 = 4 + k * 44, min(H + 1, 4 + (k + 1) * 44)
        P.line([(6, y0 + 2), (60, y1 - 2)], C('#7a8698'), 1.2)                       # braces
        P.line([(60, y0 + 2), (6, y1 - 2)], C('#5a6678'), 1.2)
        if k > 0:
            P.grad(3, y0 - 1.4, 63, y0 + 1, tube)                                   # a rail, not a deck
    for x in (3, 60.4):
        P.grad(x, 3, x + 2.6, H + 1, tube, horizontal=True)
        P.grr((x - 1.4, H - 1.4, x + 4, H + 1), 0.6, [(0, C('#f0a81a')), (1, C('#a86a08'))])   # yellow feet
    P.grad(1, 3.4, 65, 6.4, [(0, C('#cf8644')), (1, C('#8a4e24'))])                 # planks
    for x in range(1, 65, 16):
        P.rect(x, 3.4, x + 0.6, 6.4, C('#5a3014', 170))
    cap(P, 1, 65)
    return done(P, 16), -1, -1


def balcony():
    """A stone ledge on two brackets, with a window box hanging under it."""
    P = Painter(50, 18)
    for x in (7, 39):
        P.gpoly([(x, 5), (x + 4.4, 5), (x + 4.4, 8), (x + 1.4, 14), (x, 14)], [(0, C('#f4ecd8')), (1, C('#a8987a'))])
    P.grad(16, 8, 34, 12.6, [(0, C('#c8703a')), (1, C('#8a4420'))])                 # window box
    for k in range(6):
        cx = 17.6 + k * 3
        P.ell((cx - 1.8, 5.4, cx + 1.8, 9), C(('#ff5a7a', '#3ab85a', '#ffc23a', '#3ab85a', '#ff7ab0', '#3ab85a')[k]))
    P.grad(1, 3.4, 49, 6.4, [(0, C('#e8dcc0')), (1, C('#a8987a'))])
    cap(P, 1, 49)
    return done(P, 16), -1, -1


def plank():
    """A builders' swing stage: a plank hanging from two ropes that run up out of sight."""
    P = Painter(50, 150)
    for x in (5, 44):
        P.rect(x, 0, x + 1, 142, C('#d8c8a0'))
        P.rect(x + 1, 0, x + 1.6, 142, C('#8a7a58'))
        P.gell((x - 1.2, 139, x + 2.8, 144), [(0, C('#eef2f8')), (1, C('#66728a'))])
    P.grad(1, 144.4, 49, 147.4, [(0, C('#cf8644')), (1, C('#8a4e24'))])
    for x in (17, 33):
        P.rect(x, 144.4, x + 0.6, 147.4, C('#5a3014', 170))
    cap(P, 1, 49, 142)
    return done(P, 12), -1, -142


def barraca_alta():
    """
    A tall market stall, the pastel stand of a feira livre: a striped canvas high on four
    poles, the day's sign hanging under it, and the counter with its glass case below.
    The canvas is the top floor. He runs in front of the rest.
    """
    P = Painter(66, 90)
    for x in (4, 59.4):                                                              # poles
        P.grad(x, 8, x + 2.6, 89, STEEL, horizontal=True)
    n = 8
    for k in range(n):                                                               # the canvas, edge on
        a0, a1 = 1 + k * 64 / n, 1 + (k + 1) * 64 / n
        c = ('#2a9ad8', '#fff4e0')[k % 2]
        P.grad(a0, 3, a1, 9, [(0, mix(c, '#ffffff', 0.3)), (1, C(c))])
        P.gpoly([(a0, 9), (a1, 9), (a1, 13), (a0, 13)], [(0, mix(c, '#000000', 0.12)), (1, mix(c, '#000000', 0.28))])
        P.ell((a0, 11.2, a1, 15.2), mix(c, '#000000', 0.2))
    P.rect(1, 8.8, 65, 9.6, C('#1a4a7a', 130))
    for x in (16, 49):                                                               # the sign hangs on two cords
        P.rect(x, 14, x + 0.8, 22, C('#5a4a3a'))
    P.grr((9, 21, 57, 33), 1.5, [(0, C('#ffe27a')), (1, C('#f0a81a'))])
    P.rr((10, 22, 56, 32), 1, C('#fff4d0', 90))
    for k in range(6):                                                               # paper flags on a string
        x = 10 + k * 8.4
        P.poly([(x, 37), (x + 6, 37), (x + 3, 43)], C(('#ff5a6e', '#ffc23a', '#3ab85a', '#3fb8e8', '#ff8a3a', '#b08af0')[k]))
    P.rect(8, 36.4, 58, 37.2, C('#5a4a3a'))
    P.grad(8, 58, 58, 70, [(0, C('#d8f4ff', 150)), (1, C('#8ac8e8', 150))])          # the glass case
    for k in range(5):                                                               # pastéis in it
        x = 12 + k * 9
        P.grr((x, 62, x + 7, 67), 1.2, [(0, C('#ffd898')), (1, C('#d89a48'))])
    P.rect(8, 57.2, 58, 58.4, C('#eef2f8'))
    P.grad(6, 70, 60, 89, [(0, C('#f4f4f4')), (0.2, C('#e0e4ea')), (1, C('#9aa6b8'))])  # the counter
    P.rect(6, 70, 60, 71.2, C('#ffffff'))
    for x in range(12, 58, 9):
        P.rect(x, 73, x + 0.8, 88, C('#66728a', 120))
    cap(P, 0.6, 65.4)
    im = done(P, 32)
    text(im, 33, 24, 'PASTEL', (150, 40, 30, 255), 'tiny', center=True)
    return im, -1, -1


def partition():
    """The wall between the open-plan office and the corridor, seen edge on. Row 0 is world y 0."""
    P = Painter(16, 142)
    P.grad(2, 0, 14, 140, ramp3('#8ff0dc', '#2c8f94', '#154a5a'), horizontal=True)
    P.grad(1, 134, 15, 141, STEEL)
    P.rect(2, 22, 14, 23, C('#0d3a48', 190))
    P.rect(2, 94, 14, 95, C('#0d3a48', 140))
    return pixels(P, colors=12), -8, -204


def life():
    """An extra life: a glossy heart."""
    k = 19 / 15   # a little larger than first drawn, so it is spotted from the floor below
    P = Painter(19, 18)
    red = ramp3('#ff9a8a', '#ee3340', '#9a1030')
    P.gell((1.5 * k, 1.5 * k, 8.2 * k, 8.2 * k), red)
    P.gell((6.8 * k, 1.5 * k, 13.5 * k, 8.2 * k), red)
    P.gpoly([(1.9 * k, 6.2 * k), (13.1 * k, 6.2 * k), (7.5 * k, 12.6 * k)], [(0, C('#ee3340')), (1, C('#9a1030'))])
    P.rect(4 * k, 4.4 * k, 11 * k, 7 * k, C('#ee3340'))
    P.ell((3.2 * k, 2.8 * k, 5.8 * k, 5 * k), C('#ffffff', 230))
    return outline(pixels(P, colors=10), strength=0.3), 0, 0


SOLIDS = {
    'cabinet-low': cabinet_low, 'bookcase': lambda: bookcase(2), 'bookcase-tall': lambda: bookcase(4), 'shelf': shelf,
    'banca': banca, 'bus-stop': bus_stop, 'scaffold': lambda: scaffold(1), 'scaffold-tall': lambda: scaffold(2), 'balcony': balcony, 'plank': plank, 'barraca-alta': barraca_alta,
}
SCENERY = {'partition': partition}
ALL = {**SOLIDS, **SCENERY}

if __name__ == '__main__':
    import sys
    from PIL import Image
    ims = [fn()[0] for fn in ALL.values()] + [life()[0]]
    sheet = Image.new('RGBA', (sum(i.width + 6 for i in ims) + 6, max(i.height for i in ims) + 12), (196, 220, 220, 255))
    x = 6
    for im in ims:
        sheet.alpha_composite(im, (x, sheet.height - 6 - im.height))
        x += im.width + 6
    sheet.resize((sheet.width * 4, sheet.height * 4), Image.NEAREST).save(sys.argv[1])

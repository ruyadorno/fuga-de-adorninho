"""Things to stand on: office furniture and street kit that make the upper routes.

Every function returns (image, dx, dy), measured from the top left corner of the surface
he stands on. They are drawn behind the lane and he runs in front of them, so they must
never look like an obstacle: each has a pale cap along the top, and none has the dark
ground shadow the obstacles have. Sizes are in src/game/platformSizes.json.
"""
from paint import C, Painter, mix, outline, pixels, ramp3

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
    P = Painter(15, 14)
    red = ramp3('#ff9a8a', '#ee3340', '#9a1030')
    P.gell((1.5, 1.5, 8.2, 8.2), red)
    P.gell((6.8, 1.5, 13.5, 8.2), red)
    P.gpoly([(1.9, 6.2), (13.1, 6.2), (7.5, 12.6)], [(0, C('#ee3340')), (1, C('#9a1030'))])
    P.rect(4, 4.4, 11, 7, C('#ee3340'))
    P.ell((3.2, 2.8, 5.8, 5), C('#ffffff', 230))
    return outline(pixels(P, colors=10), strength=0.3), 0, 0


SOLIDS = {
    'cabinet-low': cabinet_low, 'bookcase': lambda: bookcase(2), 'bookcase-tall': lambda: bookcase(4), 'shelf': shelf,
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

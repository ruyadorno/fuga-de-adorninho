"""What flies over the road in Scenario 2: the birds of the night and of the morning, and bats.

Each function returns one picture. Flying things come in two frames, wings up and wings down.
They are drawn flying left, toward Adorninho.
"""
import math

from PIL import Image

from paint import C, Painter, pixels, pop

INK = '#1a1024'


def suindara(k=0):
    """The barn owl, white as a ghost from below. It glides in low over the roofs: duck."""
    P = Painter(34, 22)
    wing = [(15, 10), (23, 3), (31, 1.4), (28, 6.6), (22, 10.6)] if k == 0 else [(14, 9.6), (23, 8.4), (33, 11.6), (27, 14.4), (18, 13)]
    far = [(13, 10), (10, 3.6), (5, 1.4), (7.4, 6.4), (10, 10.6)]
    if k == 0:
        P.gpoly(far, [(0, C('#e8d8a8')), (1, C('#b89a5c'))])
    P.gell((7, 7, 24, 16), [(0, C('#ffffff')), (0.6, C('#f4ecd8')), (1, C('#c8b890'))])                 # body
    P.gpoly(wing, [(0, C('#f4e4b0')), (1, C('#c8a060'))])
    for i in range(4):                                                                              # barred flight feathers
        t = 0.3 + i * 0.18
        ax, ay = wing[0][0] + (wing[2][0] - wing[0][0]) * t, wing[0][1] + (wing[2][1] - wing[0][1]) * t
        P.rect(ax, ay - 0.4, ax + 1, ay + 2.6, C('#8a6a3a', 170))
    P.gell((3, 6, 13, 15.6), [(0, C('#ffffff')), (1, C('#f0e8d8'))])                                 # the heart-shaped face
    P.line([(4.4, 7.6), (8, 6), (11.6, 7.6)], C('#d8b070'), 0.9)
    P.ell((5, 9, 7, 11.4), C(INK))
    P.ell((8.6, 9, 10.6, 11.4), C(INK))
    P.poly([(7.2, 11.6), (8.4, 11.6), (7.8, 13.6)], C('#e8b860'))
    P.line([(22, 14), (27, 16)], C('#c8b890'), 1.6)                                                 # legs trailing
    return pop(pixels(P, colors=12), ink=(26, 16, 36))


def bat(k=0):
    """Bats come out of the trees in a string, at head height or at knee height."""
    P = Painter(20, 14)
    y = 2.4 if k == 0 else 8
    for sg in (-1, 1):
        tip = (10 + sg * 9.6, y)
        P.poly([(10, 7), (10 + sg * 4, 5 if k == 0 else 7.4), tip, (10 + sg * 6.4, y + 3.4), (10 + sg * 4, y + 2.2 if k == 0 else 9.6), (10 + sg * 2, 9.4)], C('#4a3a78'))
        P.line([(10, 6.6), (10 + sg * 4, 5 if k == 0 else 7.4), tip], C('#8a78c8'), 0.7)
    P.gell((7.6, 4.6, 12.4, 10.6), [(0, C('#6a58a8')), (1, C('#2c2250'))])
    P.poly([(7.8, 5.6), (8.2, 2.8), (9.6, 5)], C('#4a3a78'))
    P.poly([(12.2, 5.6), (11.8, 2.8), (10.4, 5)], C('#4a3a78'))
    P.rect(8.6, 6.6, 9.4, 7.4, C('#ffe27a'))
    P.rect(10.6, 6.6, 11.4, 7.4, C('#ffe27a'))
    return pop(pixels(P, colors=8), ink=(26, 16, 36))


def quero_quero(k=0):
    """The southern lapwing, which owns every pasture and dives at whoever comes near: jump or duck, by its height."""
    P = Painter(30, 20)
    wing = [(13, 9), (17, 1.6), (25, 0.8), (22, 6), (19, 10)] if k == 0 else [(13, 10), (19, 13), (26, 18.4), (20, 16.6), (15, 13.4)]
    P.gpoly(wing, [(0, C('#f4f4f8')), (0.5, C('#b8b0a8')), (1, C('#22202c'))])
    P.gell((7, 7, 22, 14.4), [(0, C('#c8b8a8')), (0.6, C('#9a8a80')), (1, C('#f4f4f8'))])              # grey-brown back, white belly
    P.poly([(7.6, 9), (12, 9.4), (11, 13.6), (8, 12.4)], C('#22202c'))                              # black breast
    P.gell((3.4, 5.4, 10, 11.4), [(0, C('#d0c8c8')), (1, C('#a8a0a4'))])                             # head
    P.poly([(5, 7.4), (8.4, 7), (8.6, 10.6), (6, 10.6)], C('#22202c'))
    P.line([(8.6, 5.8), (12.6, 3.4)], C('#22202c'), 0.7)                                            # the thin crest
    P.ell((5.6, 7, 7.4, 8.8), C('#e8453a'))                                                         # red eye
    P.poly([(3.8, 8.4), (0.6, 9.2), (3.8, 9.8)], C('#e8453a'))                                      # red bill, dark tip
    P.rect(0.6, 8.8, 1.8, 9.6, C('#22202c'))
    P.poly([(21, 9.4), (28.6, 8.6), (28.6, 11.4), (21.6, 12.6)], C('#f4f4f8'))                      # white tail, black band
    P.rect(26.6, 8.6, 29, 11.6, C('#22202c'))
    P.line([(20, 13.6), (26, 15)], C('#e8453a'), 0.9)                                               # red legs
    return pop(pixels(P, colors=12), ink=(26, 16, 36))


def urubu():
    """A black vulture hunched on whatever is highest. It does not move: it is in the way."""
    P = Painter(18, 22)
    P.gpoly([(4, 21), (3, 11), (6, 6.6), (11, 6), (14.4, 10), (15, 21)], [(0, C('#4a4658')), (1, C('#16141e'))])
    P.poly([(3, 11), (1.4, 16), (2.6, 21), (5, 21)], C('#22202c'))
    P.poly([(15, 12), (16.8, 17), (15.6, 21), (13, 21)], C('#22202c'))
    P.gell((5.6, 1.6, 12, 8.4), [(0, C('#8a8494')), (1, C('#4a4658'))])                              # the bare grey head
    P.poly([(5.8, 5), (2.6, 6.8), (6, 7)], C('#d8d0c0'))
    P.rect(7.4, 4, 8.4, 5, C(INK))
    P.line([(6, 10), (13, 9.4)], C('#6a6678'), 0.7)
    return pop(pixels(P, colors=8), ink=(26, 16, 36))


def litter(kind):
    """What comes out of car windows ahead. Small, low and fast: hop it."""
    P = Painter(12, 12)
    if kind == 'can':
        P.grr((2.6, 3, 9.4, 10.4), 1.2, [(0, C('#f4f8ff')), (0.4, C('#e8453a')), (1, C('#8a1420'))], horizontal=True)
        P.rect(2.6, 3, 9.4, 4.2, C('#c8d0e0'))
    elif kind == 'coco':          # a green coconut, the straw still in it
        P.gell((1.6, 2.6, 10.4, 11), [(0, C('#c8f08a')), (0.5, C('#5cb85c')), (1, C('#1c6a3c'))])
        P.ell((4.4, 2.4, 7.6, 4.6), C('#fff6d8'))
        P.line([(6, 3.4), (8.6, 0.4)], C('#e8453a'), 0.8)
    else:                         # a plastic bag, which floats instead of falling
        P.gpoly([(2, 3), (5, 1.6), (9.6, 3), (10.4, 8), (7, 11), (3, 9.6)], [(0, C('#ffffff', 235)), (1, C('#b8c8e8', 235))])
        P.line([(4, 3.6), (5, 8.4)], C('#8a98c0'), 0.6)
        P.line([(7.6, 3.4), (7.4, 9)], C('#8a98c0'), 0.6)
    return pop(pixels(P, colors=8), ink=(26, 16, 36))


def pizza():
    """A pizza box off a motoboy's rack. It sails back flat: stay under it, or hop over it when it skims low."""
    P = Painter(20, 9)
    P.gpoly([(1.6, 3), (17, 1.6), (18.4, 5.6), (3, 7.4)], [(0, C('#fff6e0')), (1, C('#e8c890'))])
    P.poly([(3, 7.4), (18.4, 5.6), (18.4, 7), (3, 8.6)], C('#b8874a'))
    P.ell((7.4, 2.8, 12.6, 6.2), C('#e8453a'))
    P.ell((8.8, 3.6, 11.2, 5.4), C('#fff6e0'))
    return pop(pixels(P, colors=8), ink=(26, 16, 36))


def caramelo():
    """The caramel street dog of every Brazilian town, riding in a pickup bed and guarding it."""
    P = Painter(34, 24)
    CAR = [(0, C('#f8cc84')), (0.5, C('#d89548')), (1, C('#94582a'))]
    P.gell((3, 11, 23, 23.6), CAR)                                      # the body, sitting
    P.gpoly([(2, 16), (0.6, 9), (2.4, 8.4), (5, 15)], CAR)               # tail up
    P.gpoly([(17, 14), (20, 6), (27, 5.4), (29, 13), (24, 17)], CAR)     # neck and head
    P.gell((19, 3, 29.4, 12.4), CAR)
    P.poly([(20, 4.6), (19, 0.6), (23, 3.2)], C('#94582a'))             # ears
    P.poly([(26, 3.6), (28.6, 0.4), (29, 4.8)], C('#94582a'))
    P.gpoly([(27, 7), (33.4, 8), (33.4, 10.4), (27, 12)], [(0, C('#f8dcb0')), (1, C('#d8a868'))])   # muzzle
    P.rect(32.2, 7.6, 33.6, 9, C(INK))                                  # nose
    P.poly([(28, 11), (33, 10.6), (31, 13.4)], C('#e8453a'))            # barking
    P.rect(25, 6, 26.4, 7.6, C(INK))                                    # eye
    P.gell((14, 17, 20, 23.6), [(0, C('#f8dcb0')), (1, C('#d8a868'))])   # front paw
    P.rect(19.6, 12.4, 26, 13.6, C('#2a7ac8'))                          # a blue collar
    return pop(pixels(P, colors=10), ink=(26, 16, 36))


def bridge():
    """A footbridge seen end on, as it comes over the road: the slab, its underside and the two railings."""
    P = Painter(26, 40)
    P.grad(2, 14, 24, 20, [(0, C('#e8e4dc')), (1, C('#a8a4a0'))])                    # the edge of the slab
    P.grad(2, 20, 24, 38, [(0, C('#5a5866')), (1, C('#2a2834'))])                    # its underside, going away over the lanes
    for x in (2, 22):
        P.grad(x, 1, x + 2, 14, [(0, C('#ffe27a')), (1, C('#c89a2a'))])               # yellow railings
    P.rect(2, 1, 24, 2.6, C('#ffe27a'))
    P.rect(2, 7, 24, 8, C('#c89a2a'))
    for k in range(4):                                                               # black and yellow, so it reads as "mind your head"
        P.poly([(3 + k * 6, 20), (6 + k * 6, 20), (4 + k * 6, 23.4), (1 + k * 6 + 1, 23.4)], C('#ffd23a'))
    return pop(pixels(P, colors=12), ink=(26, 16, 36))


def toll():
    """The canopy of a toll plaza seen end on, as it comes over the road: a deep white fascia with the green band of the
    concession, a lane lamp under it, and the dark underside going away over the lanes."""
    P = Painter(30, 40)
    P.grad(1, 8, 29, 20, [(0, C('#f4f0e8')), (1, C('#b8b4b0'))])                     # the fascia
    P.rect(1, 12, 29, 16, C('#2a9a5a'))                                              # the green band
    P.rect(1, 8, 29, 9.2, C('#ffffff'))
    P.grad(1, 20, 29, 38, [(0, C('#4a4856')), (1, C('#22202c'))])                    # the underside
    for k in range(5):                                                               # black and yellow along its lip: mind your head
        P.poly([(2 + k * 6, 20), (5 + k * 6, 20), (3 + k * 6, 23.4), (k * 6 + 1, 23.4)], C('#ffd23a'))
    P.rect(12.5, 24.5, 17.5, 29.5, C('#16141e'))                                     # the lane lamp: a green arrow's box
    P.rect(13.6, 25.6, 16.4, 28.4, C('#5aff8a'))
    return pop(pixels(P, colors=12), ink=(26, 16, 36))


def toll_booth():
    """The booth the canopy stands on, on the far verge: a cabin with a window, on a striped island."""
    P = Painter(18, 60)
    P.grad(5, 0, 13, 22, [(0, C('#8a8894')), (1, C('#5a5866'))])                      # the column up to the canopy
    P.grad(2, 22, 16, 52, [(0, C('#f4f0e8')), (1, C('#c8c4bc'))])                     # the cabin
    P.rect(2, 22, 16, 25, C('#2a9a5a'))
    P.grad(4, 28, 14, 38, [(0, C('#9ad8f0')), (1, C('#3a7aa8'))])                     # its window
    P.rect(1, 52, 17, 60, C('#3a3846'))                                              # the island
    for k in range(3):
        P.poly([(2 + k * 6, 52), (5 + k * 6, 52), (3 + k * 6, 60), (k * 6, 60)], C('#ffd23a'))
    return pop(pixels(P, colors=12), ink=(26, 16, 36))


def bunting():
    """A string of festa junina flags across the street, from the far side to the near one."""
    P = Painter(12, 40)
    P.line([(2, 2), (9, 37)], C('#f4f0e8'), 0.8)
    cols = ('#e8453a', '#ffd23a', '#2a9a8a', '#2a7ac8', '#f08a2a', '#9a5ac8')
    for k in range(6):
        y = 4 + k * 5.6
        x = 2.4 + k * 1.16
        P.poly([(x - 1.6, y), (x + 3.6, y + 0.6), (x + 1.4, y + 5.2)], C(cols[k]))
    return pop(pixels(P, colors=10), ink=(26, 16, 36))


def warn():
    """The sign that something low is coming across the road: mind your head."""
    P = Painter(15, 14)
    P.poly([(7.5, 0.8), (14.2, 12.8), (0.8, 12.8)], C('#ffd23a'))
    P.rect(6.7, 4.6, 8.3, 9, C(INK))
    P.rect(6.7, 10, 8.3, 11.6, C(INK))
    return pop(pixels(P, colors=4), ink=(26, 16, 36))


ALL = {'suindara-0': lambda: suindara(0), 'suindara-1': lambda: suindara(1), 'bat-0': lambda: bat(0), 'bat-1': lambda: bat(1),
       'quero-quero-0': lambda: quero_quero(0), 'quero-quero-1': lambda: quero_quero(1), 'urubu': urubu,
       'can': lambda: litter('can'), 'coco': lambda: litter('coco'), 'bag': lambda: litter('bag'),
       'pizza': pizza, 'caramelo': caramelo, 'bridge': bridge, 'bunting': bunting, 'warn': warn, 'toll': toll, 'toll-booth': toll_booth}

if __name__ == '__main__':
    import sys
    sheet = Image.new('RGBA', (380, 44), (50, 70, 120, 255))
    x = 2
    for fn in ALL.values():
        im = fn()
        sheet.alpha_composite(im, (x, 42 - im.height))
        x += im.width + 3
    sheet.resize((sheet.width * 4, sheet.height * 4), Image.NEAREST).save(sys.argv[1])

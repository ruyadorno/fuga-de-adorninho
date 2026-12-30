"""Caramelo, the caramel street dog of every Brazilian town.

He is modelled like the people of the game, from round shapes that are lit and brought down to
pixels, and he is outlined like them too: one line in a dark tone of his own fur, never the
near-black line that things in the lane get. A dog is told by his outline, so the model keeps
what makes it one: a long pale muzzle with a dark nose, an ear folded down by the cheek, a deep
chest and a tucked waist, four legs with pale socks and a tail curled up over his back.

    python3 tools/art/caramelo.py sheet.png   # every pose, enlarged, for review
"""
import math

from sdf import Scene, finish

# How big he is: the model below is written at 1 and brought to the size of the game here.
SIZE = 0.92
EYE = (26, 16, 16, 255)


def _scene():
    S = Scene()
    line = '#3a1c06'
    S.mat('fur', ['#8a4a14', '#b06a1e', '#d08a34', '#e8aa50', '#f8cc84'], gamma=0.95, outline=line)
    S.mat('far', ['#6a3610', '#8a4a14', '#a8641e', '#c07c2c'], outline=line)
    S.mat('ear', ['#4a240a', '#6a3610', '#864a16', '#96541a'], outline='#3a1c06')
    S.mat('light', ['#c89048', '#ecc080', '#fbe2b4', '#fff4dc'], outline='#6a3a14')
    S.mat('dark', ['#1a1010', '#3a2420'], outline='#0a0606')
    S.mat('tongue', ['#d84a5e', '#ff8a9a'], outline='#6a1a28')
    return S


class _Model:
    """Shapes written at size 1 with the ground at 0. `bob` lifts everything that is not a foot."""

    def __init__(self, bob=0.0, size=SIZE):
        self.S, self.s, self.bob = _scene(), size, bob

    def at(self, x, y, z=0.0):
        return (x * self.s, (y + (self.bob if y > 4 else 0)) * self.s, z * self.s)

    def cone(self, a, b, r1, r2, mat, group=None, k=0.0):
        self.S.cone(self.at(*a), self.at(*b), r1 * self.s, r2 * self.s, mat, group, k * self.s)

    def ball(self, c, r, mat, group=None, k=0.0):
        self.S.sphere(self.at(*c), r * self.s, mat, group, k * self.s)

    def picture(self, w, h, x0, eye):
        out, m, d = self.S.render(w, h, x0, 0, ss=4)
        im = finish(self.S, out, m, d)
        ex, ey = eye
        im.putpixel((int(math.floor(ex * self.s - x0)), h - 1 - int(math.floor((ey + self.bob) * self.s))), EYE)
        return im


def _head(M, x, y, nod=0.0, tongue=False, bark=False):
    """His head, looking left, with the middle of the skull at (x, y)."""
    M.ball((x, y, 0), 3.5, 'fur', 'b', 1.0)
    M.cone((x - 2.2, y - 1.0, 0), (x - 5.6, y - 1.9, 0), 2.2, 1.6, 'light', 'm', 0.5)
    M.ball((x - 6.8, y - 1.2, 0), 1.2, 'dark')
    M.cone((x + 1.8, y + 1.3, 2.5), (x + 3.5, y - 3.2 + nod, 3.4), 1.9, 1.0, 'ear', 'ear', 0.3)   # folded down by the cheek
    if tongue:
        M.cone((x - 4.0, y - 2.8, 0.8), (x - 4.4, y - 5.0, 1.0), 0.9, 0.7, 'tongue')
    if bark:
        M.cone((x - 1.8, y - 2.8, 0), (x - 4.4, y - 5.0, 0), 1.3, 0.9, 'light', 'jaw', 0.3)
        M.cone((x - 2.6, y - 2.6, 0.4), (x - 4.6, y - 3.6, 0.4), 1.0, 0.8, 'tongue')


def trot(i):
    """Trotting to the left, tongue out. Four frames: (picture, dx, dy) from the left end of his footprint."""
    ph = i * math.pi / 2 + math.pi / 4
    M = _Model(bob=[0.6, 0.0, 0.0, 0.6][i])
    # The far legs, in shadow.
    for hip, off in ((-5.2, math.pi), (6.8, 0)):
        foot = hip - math.sin(ph + off) * 3.6
        lift = max(0.0, math.cos(ph + off)) * 1.8
        M.cone((hip, 8.0, -1.8), (foot, 1.0 + lift, -1.8), 1.5, 1.0, 'far', 'far%s' % hip, 0.3)
    # A deep chest, a tucked waist and the haunch.
    M.ball((-5.4, 10.0, 0), 4.3, 'fur', 'b', 1.6)
    M.cone((-4, 11.0, 0), (6, 11.2, 0), 3.0, 2.6, 'fur', 'b', 1.6)
    M.ball((6.2, 10.6, 0), 3.4, 'fur', 'b', 1.6)
    M.ball((-7.4, 8.4, 1.2), 2.5, 'light', 'chest', 0.6)
    M.cone((-7.4, 12, 0), (-10.4, 15.0, 0), 3.0, 2.6, 'fur', 'b', 1.6)
    _head(M, -11.2, 15.8, nod=math.sin(ph) * 0.5, tongue=i in (1, 2))
    # The tail, curled up over his back, with a pale tip.
    wag = math.sin(ph) * 0.8
    M.cone((8.6, 11.8, 0), (11.4, 14.6 + wag, 0), 1.3, 1.1, 'fur', 'tail', 0.6)
    M.cone((11.4, 14.6 + wag, 0), (10.4, 17.8 + wag, 0), 1.1, 0.8, 'fur', 'tail', 0.6)
    M.cone((10.4, 17.8 + wag, 0), (8.6, 18.2 + wag, 0), 0.8, 0.6, 'light', 'tailtip', 0.3)
    # The near legs, with pale socks.
    for hip, off in ((-6.2, 0), (6.0, math.pi)):
        foot = hip - math.sin(ph + off) * 3.6
        lift = max(0.0, math.cos(ph + off)) * 1.8
        kx, ky = (hip + foot) / 2 + (0.9 if hip > 0 else -0.3), 4.4 + lift * 0.6
        M.cone((hip, 8.2, 1.8), (kx, ky, 1.8), 1.9, 1.2, 'fur', 'near%s' % hip, 0.4)
        M.cone((kx, ky, 1.8), (foot, 1.0 + lift, 1.8), 1.2, 1.0, 'fur', 'near%s' % hip, 0.4)
        M.ball((foot - 0.5, 0.9 + lift, 1.8), 1.0, 'light', 'sock%s' % hip, 0.2)
    return M.picture(TROT_W, TROT_H, TROT_X0, (-12.9, 16.3)), TROT_DX, -(TROT_H - 1)


# The window of the trot: its left edge in the model, and where the picture goes from the footprint's left end.
TROT_W, TROT_H, TROT_X0, TROT_DX = 33, 20, -19, -5


def sitting():
    """Sitting up and barking, as he rides in a pickup bed. Drawn looking left: the road turns him round."""
    M = _Model()
    M.cone((2.4, 8.0, -1.8), (1.6, 1.0, -1.8), 1.5, 1.0, 'far', 'farleg', 0.3)
    # The haunch on the floor, the back rising to the shoulders.
    M.ball((9.0, 4.6, 0), 4.6, 'fur', 'b', 2.0)
    M.cone((8.0, 5.6, 0), (2.0, 11.6, 0), 4.0, 3.6, 'fur', 'b', 2.0)
    M.ball((1.4, 10.0, 1.2), 2.6, 'light', 'chest', 0.6)
    M.cone((1.6, 13.4, 0), (-0.6, 16.4, 0), 3.0, 2.6, 'fur', 'b', 1.6)
    _head(M, -1.4, 17.4, bark=True)
    # The hind paw, flat on the floor, and the tail lying behind him with its tip up.
    M.cone((9.0, 1.6, 2.2), (4.6, 1.1, 2.6), 1.7, 1.1, 'fur', 'hind', 0.5)
    M.ball((4.0, 1.0, 2.6), 1.0, 'light', 'hindsock', 0.2)
    M.cone((13.0, 2.4, 0), (16.0, 3.2, 0), 1.3, 1.0, 'fur', 'tail', 0.6)
    M.cone((16.0, 3.2, 0), (17.2, 6.0, 0), 1.0, 0.7, 'fur', 'tail', 0.6)
    M.cone((17.2, 6.0, 0), (16.6, 7.4, 0), 0.7, 0.6, 'light', 'tailtip', 0.3)
    # The near front leg, straight down.
    M.cone((1.2, 9.6, 1.8), (0.6, 1.0, 1.8), 1.8, 1.0, 'fur', 'front', 0.4)
    M.ball((0.1, 0.9, 1.8), 1.0, 'light', 'frontsock', 0.2)
    return M.picture(SIT_W, SIT_H, SIT_X0, (-3.1, 17.9))


SIT_W, SIT_H, SIT_X0 = 30, 22, -10


if __name__ == '__main__':
    import sys

    from PIL import Image
    ims = [trot(i)[0] for i in range(4)] + [sitting()]
    sheet = Image.new('RGBA', (sum(im.width + 4 for im in ims) + 4, max(im.height for im in ims) + 8), (150, 140, 170, 255))
    x = 4
    for im in ims:
        sheet.alpha_composite(im, (x, sheet.height - 4 - im.height))
        x += im.width + 4
    sheet.resize((sheet.width * 8, sheet.height * 8), Image.NEAREST).save(sys.argv[1])

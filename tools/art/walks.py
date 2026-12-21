"""The pavements of the city: three kinds, as they sit side by side on a real São Paulo street.

- `walk-sp`: the São Paulo tile, after Mirthes Bernardes' 1966 design. Two square tiles
  make one figure, a stylised map of the state: a small trapezoid over a wide one that
  is pushed half a tile to the side. Black figures and white figures lock together.
- `walk-wave`: Portuguese stone in black and white waves that run along the street.
- `walk-concrete`: plain poured slabs with their joints, stains and cracks.

Each is the whole floor picture (pavement, kerb, road) and repeats sideways. Row 0 is
world y 196. The pavement is seen from above and squeezed, with rows growing toward the
front, so the patterns are worked out per pixel at four times the size and averaged down.
"""
import math
import random

import numpy as np
from PIL import Image

from paint import C, Painter, pixels

FLOOR_Y, V = 196, 240
W, H = 480, V - FLOOR_Y
KERB = 226 - FLOOR_Y   # rows of pavement
SS = 4

WHITE = np.array([238, 234, 224], float)
BLACK = np.array([70, 68, 82], float)   # softer than true black, so the things standing on it still stand out


def _depth(rows):
    """How far across the pavement each row is, 0 at the wall and 1 at the kerb. Near rows cover less."""
    return (rows / KERB) ** 0.82


def _grid():
    ys, xs = np.mgrid[0:KERB * SS, 0:W * SS]
    return (xs + 0.5) / SS, (ys + 0.5) / SS


def sp_black(x, z, tile=16.0, rows=4):
    """True where the São Paulo tile is black. One figure fills two tiles side by side."""
    u = (x / tile) % 2.0
    v = (z * rows) % 1.0
    top = (v < 0.5) & (u >= 0.5 - v) & (u <= 1.0 + v)          # the small trapezoid, widening downward
    bottom = (v >= 0.5) & (u >= v) & (u <= 2.5 - v)            # the wide one, half a tile to the right
    return top | bottom


def wave_black(x, z, length=48.0, bands=4.0, swing=0.62):
    """True in the black bands of the wave pavement. The swing is deep, so each band rolls in round lobes."""
    return np.floor(z * bands + swing * np.sin(2 * math.pi * x / length) + 0.3).astype(int) % 2 == 0


def _stones(black, seed, rough=7.0):
    """Black and white stones, averaged down to game pixels. `rough` is how uneven the stones are:
    high for hand-laid Portuguese stone, low for cast tiles."""
    a = np.where(black[..., None], BLACK, WHITE)
    a = a.reshape(KERB, SS, W, SS, 3).mean(axis=(1, 3))
    r = np.random.RandomState(seed)
    # crisp it up again: pixels that are mostly one colour go all the way, edges keep one step between
    lum = a.mean(axis=2, keepdims=True)
    t = np.clip((lum - BLACK.mean()) / (WHITE.mean() - BLACK.mean()), 0, 1)
    t = np.where(t < 0.3, t * 0.25, np.where(t > 0.7, 1 - (1 - t) * 0.25, t))
    a = BLACK + (WHITE - BLACK) * t
    # each stone its own shade: stones are about two pixels wide
    stones = np.repeat(r.uniform(-rough, rough, (KERB, W // 2, 1)), 2, axis=1)
    stones[1::2] = np.roll(stones[1::2], 1, axis=1)
    return a + stones + r.uniform(-2, 2, (KERB, W, 1))


def _finish(top, colors=20):
    """Puts a pavement over the shared kerb and road, in the shade of the wall at the back."""
    P = Painter(W, H, (0, 0, 0, 255))
    P.grad(0, KERB, W, KERB + 4, [(0, C('#ffffff')), (0.3, C('#c8c8c8')), (1, C('#7a7a80'))])
    P.grad(0, KERB + 4, W, H, [(0, C('#3a3a48')), (1, C('#22222c'))])
    for x in range(0, W, 30):
        P.rect(x, KERB, x + 0.6, KERB + 4, C('#5a5a60'))
    for x in range(10, W, 60):
        P.rect(x, H - 5, x + 30, H - 3.4, C('#ffd23a'))
    im = pixels(P, colors=12)
    shade = np.ones((KERB, 1, 1))
    shade[:5, 0, 0] = [0.72, 0.8, 0.87, 0.93, 0.97]   # the wall's shadow
    shade[-1, 0, 0] = 0.9                               # the lip of the kerb
    a = np.clip(top * shade, 0, 255).astype(np.uint8)
    walk = Image.fromarray(a, 'RGB').quantize(colors, dither=Image.Dither.NONE).convert('RGBA')
    im.paste(walk, (0, 0))
    return im


def walk_sp(tile=16.0, rows=4):
    x, y = _grid()
    a = _stones(sp_black(x, _depth(y), tile, rows), 5, rough=3.0)
    # the joints between the square tiles, faint
    ys = np.arange(KERB) + 0.5
    row = np.floor(_depth(ys) * rows * 2)
    joint_y = np.concatenate([[False], row[1:] != row[:-1]])
    a[joint_y] *= 0.95
    a[:, ::int(tile)] *= 0.95
    return _finish(a)


def walk_wave():
    x, y = _grid()
    return _finish(_stones(wave_black(x, _depth(y)), 6))


def walk_concrete():
    P = Painter(W, KERB, (0, 0, 0, 255))
    P.grad(0, 0, W, KERB, [(0, C('#b4b0ac')), (0.5, C('#c8c4be')), (1, C('#b8b2aa'))])
    r = random.Random(11)
    x = 0
    while x < W:   # slabs, each a slightly different grey
        w = r.choice((48, 48, 60, 72))
        w = min(w, W - x)
        P.rect(x, 0, x + w, KERB, C('#ffffff' if r.random() < 0.5 else '#000000', r.randint(6, 22)))
        P.rect(x, 0, x + 0.6, KERB, C('#6a6660', 200))
        P.rect(x + 0.6, 0, x + 1.2, KERB, C('#ffffff', 60))
        x += w
    P.rect(0, 13, W, 13.6, C('#6a6660', 150))     # the joint along the middle
    P.rect(0, 13.6, W, 14.2, C('#ffffff', 50))
    for _ in range(26):   # stains and patches
        cx, cy = r.uniform(0, W), r.uniform(4, KERB - 3)
        rx, ry = r.uniform(4, 14), r.uniform(1.5, 4)
        P.ell((cx - rx, cy - ry, cx + rx, cy + ry), C('#5a5650' if r.random() < 0.7 else '#e8e4dc', r.randint(18, 40)), blur=1.2)
    for cx in (96, 310):   # cracks
        pts, px, py = [], cx, 2.0
        while py < KERB - 2:
            pts.append((px, py))
            px += r.uniform(-5, 7)
            py += r.uniform(3, 6)
        P.line(pts, C('#5a5650', 210), 0.7)
    P.rr((200, 17, 222, 26), 1.5, C('#4a4a52'))    # a utility cover
    P.rr((201, 18, 221, 25), 1, C('#7a7a84'))
    for k in range(4):
        P.rect(204 + k * 4, 19.5, 206 + k * 4, 23.5, C('#5a5a64'))
    a = np.array(pixels(P, colors=20).convert('RGB')).astype(float)
    a += np.random.RandomState(3).uniform(-5, 5, (KERB, W, 1))    # grit
    return _finish(a)


LAYERS = {'walk-sp': walk_sp, 'walk-wave': walk_wave, 'walk-concrete': walk_concrete}

if __name__ == '__main__':
    import sys
    ims = [fn() for fn in LAYERS.values()]
    out = Image.new('RGBA', (W, (H + 4) * len(ims)), (255, 0, 255, 255))
    for i, im in enumerate(ims):
        out.alpha_composite(im, (0, i * (H + 4)))
    out.resize((out.width * 3, out.height * 3), Image.NEAREST).save(sys.argv[1])

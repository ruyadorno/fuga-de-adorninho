"""The faces of the talk before a boss fight: Adorninho, and the boss as each fight has him.

    python3 tools/art/portraits.py             # a quarter of a minute on 4 cores
    python3 tools/art/portraits.py board.png   # also writes them enlarged, for a look

A portrait is the head of the game's own figure (adorninho.py) and nothing of his body, twice
the size it has in play: the model is made bigger and drawn again, so the hair and the hats have
twice the detail, and the face is painted on it as it is in play. Each has two
frames, mouth open and mouth shut, which the box alternates while the words are typed. The boss
wears what he wears in the fight: his suit in the helicopter and in the lorry, the pith helmet on
the jaguar (and by then a grin that will not go away), the hard hat on the excavator.

Writes public/assets/sprites/portraits.png, a row of frames SIDE pixels square in the order
of PORTRAITS, which is the order `FACES` in src/views/talkBox.ts counts in.
"""
import math
import os
import sys
from multiprocessing import Pool

import numpy as np
from PIL import Image

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, HERE)
import adorninho as A  # noqa: E402
from boss import BOSS_LOOK  # noqa: E402
from jaguar import HELMET  # noqa: E402
from sdf import finish  # noqa: E402

ROOT = os.path.dirname(os.path.dirname(HERE))
OUT = os.path.join(ROOT, 'public', 'assets', 'sprites', 'portraits.png')
SIDE = 40
# How many pixels of a portrait one pixel of the figure in play takes.
ZOOM = 2

# Standing still and turned to whoever he is talking to: more of the face than a run shows.
STILL = dict(body_yaw=36, head_yaw=66, near_arm=(-6, 6), far_arm=(6, 14))
HERO = dict(STILL)
BOSS = dict(BOSS_LOOK, **STILL)
# Up on the jaguar he has lost it: the head thrown back and to one side.
MAD = dict(BOSS, head_tilt=0.16, head_pitch=-6)

# name: (who, what he wears on his head, the two faces, what is behind him: top and bottom)
PORTRAITS = {
    'hero': ('hero', None, ('smile', 'grit'), ('#6ec8f0', '#fff0b0')),
    'boss': ('boss', None, ('shout', 'grit'), ('#3a2a5c', '#8a4a6a')),
    'lorry': ('boss', None, ('shout', 'grit'), ('#101a3c', '#c8643a')),
    'jaguar': ('mad', 'pith', ('grin', 'shout'), ('#123a2a', '#4a8a3a')),
    'digger': ('boss', 'hard', ('shout', 'grit'), ('#e8743a', '#ffd27a')),
}


# Where the middle of each picture is from the middle of the head, in his own pixels (right, up):
# toward the face, so that all of it is in, and up under a hat, so that the hat is.
LOOK = {'hero': (1.0, -1.0), 'boss': (3.0, -0.5), 'lorry': (3.0, -0.5), 'jaguar': (3.0, 1.0), 'digger': (3.0, 0.5)}


def scale(S, k):
    """Makes everything in a scene k times as big, about the origin."""
    prims = []
    for kind, prm, mat, group, soft in S.prims:
        if kind == 'e':
            prm = (prm[0] * k, prm[1] * k, prm[2])
        else:
            prm = tuple(v * k for v in prm)
        prims.append((kind, prm, mat, group, soft * k))
    S.prims = prims


def head(who, hat, face, look):
    """His head, ZOOM times the size it has in play, in a picture SIDE square. `look` moves the middle of the picture, in his own pixels: right and up."""
    pose = dict({'hero': HERO, 'boss': BOSS, 'mad': MAD}[who], face=face)
    S, ov, info = A.build('aloha' if who == 'hero' else 'office', pose)
    Hd = info['Hd']
    hy = math.radians(pose['head_yaw'])
    # Just the head: everything from the shoulders down is left out of the picture.
    S.prims = S.prims[:next(i for i, p in enumerate(S.prims) if p[3] == 'torso')]
    if hat:               # nothing of his quiff comes through a hat: only the cap of hair under it is left
        S.prims = [p for p in S.prims if not (p[3] == 'hair' and p[0] == 'c')]
    if hat == 'pith':     # the jaguar rider's helmet, as tools/art/jaguar.py puts it on him
        S.mat('helmet', HELMET, gamma=0.8, outline='#4a3c1c')
        S.mat('band', ['#6b0d1d', '#a31823', '#d7332c'], outline='#40060f')
        S.ell(Hd((-0.6, 7.4, 0)), (11.0, 7.6, 10.2), hy, 'helmet', 'helm', 0.6)
        S.ell(Hd((0.4, 4.6, 0)), (14.6, 1.5, 13.0), hy, 'helmet', 'helm', 0.6)
        S.ell(Hd((-0.3, 6.2, 0)), (11.4, 1.3, 10.6), hy, 'band')
    elif hat == 'hard':   # the white hard hat of the building site, with the company's red stripe from front to back
        S.mat('hard', ['#9aa0b8', '#c8cede', '#e4e8f4', '#f6f8ff', '#ffffff'], spec=0.6, gamma=0.8, outline='#5a6078')
        S.mat('stripe', ['#a31823', '#d7332c', '#f25f45'], outline='#40060f')
        S.ell(Hd((-0.6, 6.6, 0)), (10.8, 7.4, 10.0), hy, 'hard', 'helm', 0.6)
        S.ell(Hd((3.4, 4.8, 0)), (10.6, 1.3, 9.4), hy, 'hard', 'helm', 0.6)
        S.ell(Hd((-0.6, 7.0, 0)), (11.2, 7.8, 1.7), hy, 'stripe')
    # The model is made bigger, and so drawn with ZOOM times the detail: not a small picture blown up.
    scale(S, ZOOM)
    mid = Hd((0, 0, 0))
    n = SIDE // ZOOM                                  # the picture's side in his own pixels
    x0, y0 = round(mid[0] + look[0] - n / 2), round(mid[1] + look[1] - n / 2)
    out, matpx, dpx = S.render(SIDE, SIDE, x0 * ZOOM, y0 * ZOOM, ss=4, overrides=lambda p, mat, names: ov(p / ZOOM, mat, names))
    im = finish(S, out, matpx, dpx, inner=3.0 * ZOOM, self_lines={'hair': 1.6 * ZOOM})
    # The face is painted as it is in play, a pixel of his for ZOOM of the picture's, and only on to skin.
    skin = np.isin(matpx, [S.matnames.index('skin'), S.matnames.index('blush')])
    small = skin.reshape(n, ZOOM, n, ZOOM).any(axis=(1, 3))
    layer = Image.new('RGBA', (n, n), (0, 0, 0, 0))
    keep = (A.W, A.H, A.X0, A.Y0)
    A.W, A.H, A.X0, A.Y0 = n, n, x0, y0
    try:
        A.face(layer, S, np.where(small, S.matnames.index('skin'), -1), info)
    finally:
        A.W, A.H, A.X0, A.Y0 = keep
    paint = np.array(layer.resize((SIDE, SIDE), Image.NEAREST))
    a = np.array(im)
    on = skin & (paint[..., 3] > 0)
    a[on] = paint[on]
    return Image.fromarray(a, 'RGBA')


def backdrop(top, bottom):
    """What is behind a face: two colours of the place, banded like an old arcade sky."""
    a, b = (np.array([int(c[i:i + 2], 16) for i in (1, 3, 5)], float) for c in (top, bottom))
    im = Image.new('RGBA', (SIDE, SIDE))
    px = im.load()
    bands = 6
    for y in range(SIDE):
        t = min(bands - 1, y * bands // SIDE) / (bands - 1)
        # the edge between two bands is dithered, a pixel on and a pixel off
        col = a + (b - a) * t
        nxt = a + (b - a) * min(1.0, t + 1 / (bands - 1))
        edge = (y + 1) * bands // SIDE != y * bands // SIDE
        for x in range(SIDE):
            c = nxt if edge and (x + y) % 2 == 0 else col
            px[x, y] = (int(c[0]), int(c[1]), int(c[2]), 255)
    return im


def portrait(job):
    name, k = job
    who, hat, faces, sky = PORTRAITS[name]
    # The head and nothing under it: the face a little forward of the middle, and a hat with room over it.
    cut = head(who, hat, faces[k], LOOK[name])
    if who != 'hero':   # the boss looks left, at Adorninho, from the other end of the box
        cut = cut.transpose(Image.FLIP_LEFT_RIGHT)
    im = backdrop(*sky)
    im.alpha_composite(cut)
    return im


if __name__ == '__main__':
    jobs = [(name, k) for name in PORTRAITS for k in (0, 1)]
    with Pool(os.cpu_count()) as pool:
        frames = pool.map(portrait, jobs, chunksize=1)
    sheet = Image.new('RGBA', (SIDE * len(frames), SIDE))
    for i, im in enumerate(frames):
        sheet.alpha_composite(im, (i * SIDE, 0))
    sheet.save(OUT)
    print('portraits:', ', '.join(PORTRAITS), '|', len(frames), 'frames of', SIDE)
    if len(sys.argv) > 1:
        sheet.resize((sheet.width * 5, sheet.height * 5), Image.NEAREST).save(sys.argv[1])

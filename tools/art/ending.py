"""The pictures of the ending: what happens after the final boss.

    python3 tools/art/ending.py [board.png]

Writes public/assets/scenery/ending-1.png to ending-5.png, and ending-flowers.png for whoever
found every hibiscus in the game. Like the opening story's, they are put together from what
the game already has: the beach in its three lights, the excavators, Adorninho's own frames,
the boss, Caramelo and the things of the beach. The luau is the last light of the fight gone
to night, with a fire in the middle and lamps on a line.
"""
import json
import math
import os
import random
import sys

import numpy as np
from PIL import Image

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, HERE)
import beach  # noqa: E402
import beach_things  # noqa: E402
import excavator  # noqa: E402
import jungle  # noqa: E402
import jungle_things  # noqa: E402
from paint import C, Painter, pixels, pop, text  # noqa: E402

ROOT = os.path.dirname(os.path.dirname(HERE))
OUT = os.path.join(ROOT, 'public', 'assets', 'scenery')
SPRITES = os.path.join(ROOT, 'public', 'assets', 'sprites')
W, H = 240, 176
TOP = 40                  # the pictures are the rows of the play view from here down
GROUND = 204              # where feet are in the play view
_cache = {}


def atlas(sheet, name):
    """A picture the game already has, out of one of its atlases."""
    if sheet not in _cache:
        with open(os.path.join(SPRITES, sheet + '.json')) as f:
            _cache[sheet] = (json.load(f), Image.open(os.path.join(SPRITES, sheet + '.png')).convert('RGBA'))
    meta, im = _cache[sheet]
    fr = meta['frames'][name]['frame']
    return im.crop((fr['x'], fr['y'], fr['x'] + fr['w'], fr['y'] + fr['h']))


def hero(tag, index=0):
    """One frame of Adorninho from the finished sheet: 64 wide, his feet 61 rows down in the middle."""
    meta, sheet = (_cache.get('adorninho') or (None, None))
    if meta is None:
        with open(os.path.join(SPRITES, 'adorninho.json')) as f:
            meta = json.load(f)
        sheet = Image.open(os.path.join(SPRITES, 'adorninho.png')).convert('RGBA')
        _cache['adorninho'] = (meta, sheet)
    t = next(t for t in meta['meta']['frameTags'] if t['name'] == tag)
    f = meta['frames'][t['from'] + index]['frame']
    return sheet.crop((f['x'], f['y'], f['x'] + f['w'], f['y'] + f['h']))


def boss_man(hat=True, mood=None):
    """The boss on his feet, facing left, in his hard hat. `mood` is how he takes it: nothing (as he was
    in the fights), 'content' (a small smile, his cheeks red, his fists down) or 'grin' (a smile nobody can miss)."""
    import adorninho as A
    import boss
    look = dict(boss.BOSS_LOOK)
    if mood:
        look.update(face=mood, brows='soft', cheek=2.0, near_arm=(25, 60), far_arm=(10, 40))
        look['mats'] = dict(look['mats'], blush=['#e83a3a', '#f24a48'])
    im = A.sprite('office', look).transpose(Image.FLIP_LEFT_RIGHT)
    if hat:
        a = np.array(im)
        ys, xs = np.nonzero(a[..., 3])
        top = ys.min()
        cols = np.nonzero(a[top:top + 8, :, 3].any(axis=0))[0]
        h = excavator.hat()
        im.alpha_composite(h, (max(0, int((cols.min() + cols.max()) / 2 - h.width / 2)), max(0, top - 3)))
    return im


def view(mood, cam, t=0.0, banner=None):
    key = (mood, banner)
    if key not in _cache:
        _cache[key] = beach.Beach(mood, banner_text=banner)
    return _cache[key].view(cam, t)


# Arms as he holds his own when he jumps for joy: fists up, or out at the shoulder.
ARM_UP = ((0, 23, 6.0), (1.0, 27.5, 10.5), (2.4, 32.5, 11.0))
ARM_OUT = ((0, 23, 6.0), (1.0, 21.0, 11.2), (3.6, 25.0, 12.6))
FAR = lambda arm: tuple((x, y, -z) for x, y, z in arm)

# Three of the people the beach has, as big as he is: the same figure in other colours, as the office's people were.
GUESTS = (
    dict(   # the colleague who used to bring the cafezinho round, in a shirt of his own at last
        mats={
            'skin': ['#5a2c1e', '#8a4a30', '#b06a44', '#cc8a5e', '#e0a67a', '#f0c49a'],
            'blush': ['#c87860', '#d88a70'],
            'hair': ['#120a08', '#1e1210', '#2e1c18', '#422a22', '#5a3a2e', '#7a5444'],
            'aloha': ['#0a4a5a', '#12788a', '#1ea8b4', '#48d0d0', '#a0f0e8'],
            'flower': ['#c8c8d8', '#e8e8f4', '#ffffff', '#ffffff'],
            'shorts': ['#7a5a2a', '#a88040', '#d0a860', '#e8c888', '#fff0c0'],
        },
        hair='short', body_yaw=60, head_yaw=68, near_arm=ARM_UP, far_arm=FAR(ARM_UP), face='smile',
    ),
    dict(   # fair, her hair the colour of straw, clapping
        mats={
            'skin': ['#a85a48', '#d88a68', '#f0b090', '#fccdb0', '#ffe4d0', '#fff4e8'],
            'hair': ['#6a3c10', '#96601c', '#c08a2c', '#e0b048', '#f4d070', '#fff0a8'],
            'aloha': ['#7a1a5a', '#b02c84', '#e04aa8', '#f47cc4', '#ffb4e0'],
            'flower': ['#fff0a0', '#ffffff', '#ffffff', '#ffffff'],
            'shorts': ['#0e4a2a', '#16703c', '#22a050', '#4cc878', '#90f0b0'],
        },
        near_arm=(55, 100), far_arm=(40, 92), face='blink',
    ),
    dict(   # sunburnt, red curls, one arm up with the song
        mats={
            'skin': ['#7a3424', '#b0583c', '#d88458', '#f0a878', '#ffc8a0', '#ffe4c8'],
            'hair': ['#4a1408', '#74200c', '#a03410', '#c85018', '#e87830', '#ffa860'],
            'aloha': ['#6a5a08', '#a08c10', '#d8c020', '#f4e048', '#fff490'],
            'flower': ['#b01e22', '#dd3a28', '#f4623a', '#ff9360'],
            'shorts': ['#5a1020', '#8a1c30', '#c02c44', '#e85068', '#ff8ca0'],
        },
        hair='short', body_yaw=60, head_yaw=68, near_arm=ARM_OUT, far_arm=FAR(ARM_UP), face='smile',
    ),
)


def guest(k):
    """One of the three, facing right."""
    import adorninho as A
    return A.sprite('aloha', dict(GUESTS[k]))


def quiet_view(mood, cam, t=0.0):
    """The beach before anybody else is on it: nobody on the sand or on the sea, and nothing in the sky."""
    key = (mood, 'quiet')
    if key not in _cache:
        b = beach.Beach(mood)
        b.sea.actors = lambda *a, **k: None
        b._crowd = lambda *a, **k: None
        b._air = lambda *a, **k: None
        _cache[key] = b
    return _cache[key].view(cam, t)


def stand():
    """The coconut stand as it is from the sand beside it, and not from over its roof at a run: taller than he is. 116 by 100."""
    T = beach_things
    w, h = 116, 100
    P = Painter(w, h)
    P.grad(12, 22, 104, 64, [(0, C('#126468')), (1, C('#1c8c88'))])                  # the back wall, in shadow
    for x in range(12, 104, 9):
        P.rect(x, 22, x + 0.8, 64, C('#0c4c54', 170))
    P.grad(14, 40, 102, 42.4, [(0, C('#ffe0a8')), (1, C('#c89050'))])                 # a shelf at the back, and what is on it
    for x in (22, 32, 42, 78, 88):
        T.coconut(P, x, 36, 4.0)
    T.post(P, 6, 18, h, 3.6)
    T.post(P, 106.4, 18, h, 3.6)
    P.grad(3, 64, 113, h, [(0, C('#34c8bc')), (0.5, C('#20a8a4')), (1, C('#147c80'))])   # the counter front, painted planks
    for y in (72, 81, 90):
        P.rect(3, y, 113, y + 0.7, C('#0c5c64', 170))
    P.grad(1, 60.6, 115, 65, [(0, C('#ffe0a8')), (1, C('#c89050'))])
    for x, y in ((16, 56), (25.4, 56), (34.8, 56), (44.2, 56), (20.7, 48.6), (30.1, 48.6), (39.5, 48.6), (25.4, 41.4), (34.8, 41.4)):   # coconuts for sale, in a heap
        T.coconut(P, x, y, 4.7)
    T.coconut(P, 98, 55.4, 5.0, straw=True)                                           # one open, a straw in it
    T.thatch(P, 0, w, 1, 20, 3, fringe=4.5)
    T.sign(P, 49, 44, 93, 59.6, '#fff4d0', '#6a4a1c')
    im = T.done(P, 32)
    text(im, 71, 46, 'COCO', (30, 120, 60, 255), center=True)
    text(im, 71, 52, 'GELADO', (30, 120, 60, 255), center=True)
    return im


def surfboard(h=88, lean=6.0):
    """A surfboard stood on its tail, leaning a little: taller than he is, cream with a red band and a hibiscus on it."""
    half = [(0.0, 0.6), (0.06, 3.6), (0.16, 6.2), (0.3, 8.2), (0.46, 9.0), (0.62, 8.6), (0.78, 7.2), (0.9, 5.4), (0.97, 3.4), (1.0, 1.6)]
    a = math.radians(lean)
    w = 20 + int(h * math.sin(a)) + 4
    P = Painter(w, h + 3)

    def at(u, k):
        """A point of the board: u from nose to tail, k across it from -1 to 1."""
        i = max(j for j in range(len(half)) if half[j][0] <= u)
        j = min(i + 1, len(half) - 1)
        f = 0 if j == i else (u - half[i][0]) / (half[j][0] - half[i][0])
        hw = half[i][1] + (half[j][1] - half[i][1]) * f
        y = 1.5 + u * h
        x = 11 + k * hw
        d = (h + 1.5 - y)
        return (x + d * math.sin(a), y + (1 - math.cos(a)) * d * 0.2)

    us = [n / 40 for n in range(41)]
    edge = lambda k0, k1: [at(u, k0) for u in us] + [at(u, k1) for u in reversed(us)]
    P.poly(edge(-1, 1), C('#fff4d8'))
    P.poly(edge(0.45, 1), C('#e8c890'))                                        # the rail in shade
    P.poly(edge(-1, -0.6), C('#ffffff'))
    band = lambda u0, u1, col: P.poly([at(u0, -1), at(u0, 1), at(u1, 1), at(u1, -1)], C(col))
    band(0.3, 0.38, '#e8303c')
    band(0.4, 0.425, '#ffb020')
    P.line([at(0.03, 0), at(0.98, 0)], C('#c89858'), 0.8)                       # the stringer
    im = beach_things.done(P, 14)
    hib = Image.open(os.path.join(SPRITES, 'hibiscus.png')).convert('RGBA')
    hib = hib.crop((0, 0, hib.height, hib.height)).resize((9, 9), Image.NEAREST)
    x, y = at(0.17, 0)
    im.alpha_composite(hib, (int(x - 4), int(y - 4)))
    return im


def feet(full, im, x, ground=GROUND, flip=False):
    """Puts a picture with the middle of its bottom row at x on the ground."""
    if flip:
        im = im.transpose(Image.FLIP_LEFT_RIGHT)
    full.alpha_composite(im, (int(x - im.width / 2), int(ground - im.height + 1)))


def put_hero(full, im, x, ground=GROUND, flip=False):
    if flip:
        im = im.transpose(Image.FLIP_LEFT_RIGHT)
    full.alpha_composite(im, (int(x - 32), int(ground - 61)))


def shadow(full, x, w, ground=GROUND, a=80):
    P = Painter(W, 240)
    P.ell((x - w / 2, ground - 1, x + w / 2, ground + 3), C('#1a0c24', a))
    full.alpha_composite(pixels(P, colors=4, hard=False, alpha_steps=6))


def tide(full, top, alpha=0.86, seed=3):
    """The sea come up over the lane from `top` down, in the picture's own colours, with a line of foam along its edge."""
    from beach import HZ
    sea = np.array(full.crop((0, HZ + 30, W, HZ + 52))).astype(np.float32)[..., :3]
    far, near = sea[:6].mean(axis=(0, 1)), sea[-6:].mean(axis=(0, 1))
    r = random.Random(seed)
    out = np.array(full).astype(np.float32)
    for x in range(W):
        y0 = top + round(1.6 * math.sin(x * 0.11 + seed) + 1.2 * math.sin(x * 0.043))
        rows = np.arange(y0, 240)
        k = np.clip((rows - y0) / 40.0, 0, 1)[:, None]
        water = near * (1 - k) + (near * 0.8 + far * 0.2) * k
        out[y0:, x, :3] = out[y0:, x, :3] * (1 - alpha) + water * alpha
        out[y0:y0 + 2, x, :3] = (250, 244, 236)
    # light on it, in short lines
    for n in range(26):
        x, y, w = r.randrange(W), top + 6 + r.randrange(40), 3 + r.randrange(6)
        if y < 240:
            out[y, x:x + w, :3] = out[y, x:x + w, :3] * 0.55 + 110
    return Image.fromarray(out.clip(0, 255).astype(np.uint8), 'RGBA')


def night(im):
    """The last light gone: everything blue and dark, the sky darkest."""
    a = np.array(im).astype(np.float32)
    rows = np.linspace(0.34, 0.5, a.shape[0])[:, None]
    a[..., 0] *= rows * 0.8
    a[..., 1] *= rows * 0.95
    a[..., 2] *= rows * 1.55
    a[..., 2] += 14
    return Image.fromarray(a.clip(0, 255).astype(np.uint8), 'RGBA')


def glow(im, x, y, r, col, k=0.9):
    """Warm light from a point: what is near it gets its own colours back, and more."""
    a = np.array(im).astype(np.float32)
    yy, xx = np.mgrid[0:a.shape[0], 0:a.shape[1]]
    d = np.sqrt((xx - x) ** 2 + ((yy - y) * 1.5) ** 2) / r
    f = np.clip(1 - d, 0, 1)[..., None] ** 1.6 * k
    a[..., :3] = a[..., :3] * (1 + f * 1.4) + np.array(col, dtype=np.float32) * f * 0.55
    return Image.fromarray(a.clip(0, 255).astype(np.uint8), 'RGBA')


def crop(full):
    return full.crop((0, TOP, W, TOP + H))


def shot_tide():
    """1. The tide comes in for the machines."""
    full = view('dusk', 300, 2.0)
    big, info = excavator.make('stuck', rider=False)
    full.alpha_composite(big, (128 - info['seat'], GROUND + 4 - info['feet']))
    full = tide(full, 191)
    # He has got down, and stands in it up to his knees with nothing to say.
    man = boss_man()
    wet = Image.new('RGBA', full.size, (0, 0, 0, 0))
    feet(wet, man, 208, GROUND + 6)
    keep = np.array(wet)
    keep[GROUND - 6:, :, 3] = (keep[GROUND - 6:, :, 3] * 0.25).astype(np.uint8)
    full.alpha_composite(Image.fromarray(keep, 'RGBA'))
    return crop(full)


def shot_coconut():
    """2. Adorninho brings him a coconut."""
    import adorninho as A
    full = view('dusk', 720, 5.0)
    # The stand he got it from, behind him: its roof is over his head here.
    kiosk = beach.grade(stand(), 'dusk')
    full.alpha_composite(kiosk, (-22, GROUND - 4 - kiosk.height))
    # He holds it out in both hands, and the boss has not been given anything in a long time.
    shadow(full, 128, 26)
    put_hero(full, A.sprite('aloha', dict(near_arm=(50, 95), far_arm=(35, 85))), 128)
    P = Painter(W, 240)
    beach_things.coconut(P, 128 - 32 + 42, GROUND - 61 + 36.5, 5.0, straw=True)
    full.alpha_composite(pop(pixels(P, colors=12)))
    shadow(full, 178, 28)
    feet(full, boss_man(hat=False, mood='content'), 178)
    # The hat is on the sand.
    feet(full, excavator.hat(), 214, GROUND + 3)
    return crop(full)


def shot_luau():
    """3. That night the whole beach is at the luau."""
    full = view('dusk', 1500, 8.0)
    # Palms to hang the lamps from, and everybody the beach has, round the fire.
    for x, seed, h in ((18, 4, 128), (222, 5, 140)):
        p = jungle.palm(seed, h, 'coco')
        full.alpha_composite(p, (x - p.width // 2, GROUND - 14 - p.height))
    b = _cache[('dusk', None)]
    r = random.Random(11)
    kinds = ('violao', 'couple', 'parasol', 'couple', 'violao', 'couple', 'couple')
    for k, x in enumerate((30, 62, 92, 150, 182, 212, 236)):
        g = b.group(kinds[k], 40 + k)
        full.alpha_composite(g, (x - g.width // 2, GROUND - 8 - g.height + r.randrange(-3, 4)))
    for x in (46, 196):
        t = atlas('beach-dusk', 'table-red')
        full.alpha_composite(t, (x - t.width // 2, GROUND + 6 - t.height))
    full = night(full)
    # Stars, and a moon over the water.
    P = Painter(W, 240)
    for k in range(46):
        x, y = r.uniform(2, W - 2), r.uniform(TOP + 2, beach.HZ - 16)
        P.rect(x, y, x + 1, y + 1, C('#fff8e0', r.choice((120, 180, 255))))
    P.ell((176, TOP + 10, 194, TOP + 28), C('#fff4d0'))
    P.ell((181, TOP + 8, 197, TOP + 24), C('#141838'))
    full.alpha_composite(pixels(P, colors=6, hard=False, alpha_steps=4))
    # The fire, and its light on whoever is near.
    fire = atlas('beach-noon', 'fogueira-0')
    fire = fire.resize((fire.width * 2, fire.height * 2), Image.NEAREST)
    full = glow(full, 120, GROUND - 14, 118, (255, 150, 60), 0.95)
    feet(full, fire, 120, GROUND + 6)
    # The two of them on either side of it, three of the beach's people as big as they are, and
    # Caramelo, who came all the way from the city. Everybody else is behind the fire, in the dark.
    lit = Image.new('RGBA', full.size, (0, 0, 0, 0))
    put_hero(lit, guest(0), 18, GROUND + 1)
    put_hero(lit, guest(1), 46, GROUND + 6)
    put_hero(lit, guest(2), 218, GROUND + 2, flip=True)
    put_hero(lit, hero('aloha-celebrate', 1), 80, GROUND + 4)
    man = boss_man(hat=False, mood='grin')
    feet(lit, man, 164, GROUND + 4)
    dog = atlas('objects', 'caramelo-1')
    feet(lit, dog, 192, GROUND + 9)
    a = np.array(lit).astype(np.float32)
    a[..., :3] = a[..., :3] * np.array((0.98, 0.8, 0.66), dtype=np.float32)
    full.alpha_composite(Image.fromarray(a.clip(0, 255).astype(np.uint8), 'RGBA'))
    # A flower behind the boss's ear: he has been given one too.
    hib = Image.open(os.path.join(SPRITES, 'hibiscus.png')).convert('RGBA')
    hib = hib.crop((0, 0, hib.height, hib.height)).resize((9, 9), Image.NEAREST)
    full.alpha_composite(hib, (171, GROUND + 4 - man.height + 13))
    # Lamps on a line from palm to palm, and the word for it.
    P = Painter(W, 240)
    pts = [(x, TOP + 46 + 13 * math.sin(math.pi * (x - 18) / 204)) for x in range(18, 223, 4)]
    P.line(pts, C('#0c0a1c'), 1.0)
    full.alpha_composite(pixels(P, colors=4))
    P = Painter(W, 240)
    cols = ('#ffd040', '#ff5a4a', '#3ce0c0', '#ff8ad0', '#7ab0ff')
    for k, (x, y) in enumerate(pts[2:-2:4]):
        P.ell((x - 5, y - 2, x + 5, y + 8), C(cols[k % 5], 70), blur=2.0)
        P.ell((x - 1.8, y + 0.6, x + 1.8, y + 4.6), C(cols[k % 5]))
    full.alpha_composite(pixels(P, colors=16, hard=False, alpha_steps=6))
    sign = Painter(46, 15)
    sign.rr((0.5, 0.5, 45.5, 14.5), 2, C('#3a1c06'))
    sign.rr((1.6, 1.6, 44.4, 13.4), 1.4, C('#f8e0a0'))
    s = pixels(sign, colors=6)
    text(s, 23, 4, 'LUAU', (200, 44, 60, 255), 'arcade', center=True)
    full.alpha_composite(s, (97, TOP + 62))
    return crop(full)


def shot_morning():
    """4. Next morning: him, a surfboard and the waves, and nobody else up yet."""
    import adorninho as A
    full = quiet_view('noon', 2300, 11.0)
    # A gull, for company.
    full.alpha_composite(beach.gull(0), (176, TOP + 34))
    board = surfboard()
    shadow(full, 123, 20, GROUND - 2, 60)
    full.alpha_composite(board, (109, GROUND - board.height - 1))
    shadow(full, 104, 26)
    put_hero(full, A.sprite('aloha', dict(near_arm=(100, 100), far_arm=(-8, 14), head_yaw=50.0)), 104)
    return crop(full)


def shot_welcome():
    """5. The aeroplane has a new banner."""
    full = view('noon', 3100, 5.4)
    # The aeroplane has been told the news.
    pl, bn = beach.plane().transpose(Image.FLIP_LEFT_RIGHT), beach.banner('BEM-VINDO À PRAIA, ADORNINHO!')
    full.alpha_composite(pl, (12, TOP + 12))
    full.alpha_composite(bn, (12 + pl.width - 2, TOP + 11))
    par = atlas('beach-noon', 'parasol-red')
    full.alpha_composite(par, (150, GROUND + 2 - par.height))
    lounger = atlas('beach-noon', 'lounger')
    full.alpha_composite(lounger, (182, GROUND + 4 - lounger.height))
    shadow(full, 110, 26)
    put_hero(full, hero('aloha-celebrate', 2), 110)
    dog = atlas('objects', 'caramelo-2').transpose(Image.FLIP_LEFT_RIGHT)
    shadow(full, 64, 22)
    feet(full, dog, 64, GROUND + 1)
    P = Painter(W, 240)
    beach_things.coconut(P, 136, GROUND - 2, 4.0, straw=True)
    full.alpha_composite(pop(pixels(P, colors=12)))
    return crop(full)


def shot_flowers():
    """For whoever found every hibiscus: the hammock, at last."""
    full = view('noon', 4000, 14.0)
    for x, seed, h in ((62, 6, 104), (182, 7, 122)):
        p = jungle.palm(seed, h, 'coco')
        full.alpha_composite(p, (x - p.width // 2, GROUND - 8 - p.height))
    # A hammock from palm to palm, and him in it.
    P = Painter(W, 240)
    y0 = GROUND - 44
    sag = [(x, y0 + 20 * math.sin(math.pi * (x - 66) / 112)) for x in range(66, 179, 2)]
    P.poly(sag + [(x, y - 3) for x, y in reversed(sag)], C('#e8303c'))
    P.line(sag, C('#fff07a'), 1.4)
    P.line([(x, y - 3) for x, y in sag], C('#8a1420'), 1.0)
    cloth = pop(pixels(P, colors=8))
    him = hero('aloha-slide', 0)
    full.alpha_composite(him, (92, GROUND - 24 - 58))
    full.alpha_composite(cloth)
    dog = atlas('objects', 'caramelo-0')
    shadow(full, 120, 24)
    feet(full, dog, 120, GROUND + 2)
    hib = Image.open(os.path.join(SPRITES, 'hibiscus.png')).convert('RGBA')
    hib = hib.crop((0, 0, hib.height, hib.height))
    r = random.Random(5)
    for k in range(9):
        x = 14 + k * 26 + r.randrange(-5, 6)
        full.alpha_composite(hib, (x, GROUND + 6 + r.randrange(0, 12) - hib.height))
    P = Painter(W, 240)
    beach_things.coconut(P, 150, GROUND - 1, 4.0, straw=True)
    full.alpha_composite(pop(pixels(P, colors=12)))
    return crop(full)


if __name__ == '__main__':
    shots = [shot_tide(), shot_coconut(), shot_luau(), shot_morning(), shot_welcome()]
    for i, im in enumerate(shots):
        im.convert('RGB').save(os.path.join(OUT, 'ending-%d.png' % (i + 1)))
    extra = shot_flowers()
    extra.convert('RGB').save(os.path.join(OUT, 'ending-flowers.png'))
    shots.append(extra)
    if len(sys.argv) > 1:
        sheet = Image.new('RGB', (3 * (W + 6) + 6, 2 * (H + 6) + 6), (20, 14, 30))
        for i, im in enumerate(shots):
            sheet.paste(im.convert('RGB'), (6 + (i % 3) * (W + 6), 6 + (i // 3) * (H + 6)))
        sheet.resize((sheet.width * 2, sheet.height * 2), Image.NEAREST).save(sys.argv[1])

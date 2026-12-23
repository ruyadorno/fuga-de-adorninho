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


def boss_man(hat=True):
    """The boss on his feet, facing left, in his hard hat."""
    import boss
    im = boss.boss_figure().transpose(Image.FLIP_LEFT_RIGHT)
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
    full = view('dusk', 720, 5.0)
    kiosk = atlas('beach-dusk', 'kiosk-coco')
    full.alpha_composite(kiosk, (-30, GROUND - kiosk.height + 2))
    shadow(full, 112, 26)
    put_hero(full, hero('aloha-idle'), 112)
    shadow(full, 170, 28)
    feet(full, boss_man(hat=False), 170)
    # The hat is on the sand, and the coconut is between them.
    feet(full, excavator.hat(), 205, GROUND + 3)
    P = Painter(W, 240)
    beach_things.coconut(P, 141, GROUND - 31, 5.0, straw=True)
    full.alpha_composite(pop(pixels(P, colors=12)))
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
    # The two of them on either side of it, and Caramelo, who came all the way from the city.
    # Round them, in the light of the fire, whoever was on the beach that day.
    lit = Image.new('RGBA', full.size, (0, 0, 0, 0))
    for k, (x, kind) in enumerate(((16, 'couple'), (44, 'violao'), (104, 'couple'), (140, 'couple'), (192, 'violao'), (226, 'couple'))):
        g = beach.group(kind, 70 + k)
        lit.alpha_composite(g, (x - g.width // 2, GROUND - 2 - g.height))
    put_hero(lit, hero('aloha-celebrate', 1), 78, GROUND + 4)
    man = boss_man(hat=False)
    feet(lit, man, 166, GROUND + 4)
    dog = atlas('objects', 'caramelo-1')
    feet(lit, dog, 204, GROUND + 8)
    a = np.array(lit).astype(np.float32)
    a[..., :3] = a[..., :3] * np.array((0.98, 0.8, 0.66), dtype=np.float32)
    full.alpha_composite(Image.fromarray(a.clip(0, 255).astype(np.uint8), 'RGBA'))
    # A flower behind the boss's ear: he has been given one too.
    hib = Image.open(os.path.join(SPRITES, 'hibiscus.png')).convert('RGBA')
    hib = hib.crop((0, 0, hib.height, hib.height)).resize((9, 9), Image.NEAREST)
    full.alpha_composite(hib, (173, GROUND + 4 - man.height + 13))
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


def shot_jump():
    """4. Next morning, off the arm of the machine and into the waves."""
    full = view('noon', 2300, 11.0)
    big, info = excavator.make('raise', rider=False)
    sunk = 46
    full.alpha_composite(big, (150 - info['seat'], GROUND + sunk - info['feet']))
    full = tide(full, 186, 0.9, seed=7)
    tip = (150 - info['seat'] + info['tip'][0], GROUND + sunk - info['feet'] + info['tip'][1])
    put_hero(full, hero('aloha-jump', 1), tip[0] - 26, tip[1] - 4, flip=True)
    # Where he left it, and where he is going.
    P = Painter(W, 240)
    for k in range(3):
        P.line([(tip[0] - 6 + k * 5, tip[1] - 2 - k * 4), (tip[0] + 2 + k * 5, tip[1] + 4 - k * 4)], C('#ffffff', 200), 1.0)
    for k, (dx, w) in enumerate(((0, 30), (2, 18))):
        P.ell((30 - w / 2 + dx, GROUND + 14 + k * 2 - 2.5, 30 + w / 2 + dx, GROUND + 14 + k * 2 + 2.5), C('#ffffff', 150 - k * 40))
    full.alpha_composite(pixels(P, colors=6, hard=False, alpha_steps=6))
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
    shots = [shot_tide(), shot_coconut(), shot_luau(), shot_jump(), shot_welcome()]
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

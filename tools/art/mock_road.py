"""Mockups of Scenario 2 for review: what the road will look like in play.

    python3 tools/art/mock_road.py OUT_DIR

Writes one 240 by 240 picture per moment (a night phase, a dawn phase, two of the boss), the
two backdrops with nothing in front, and a sheet of the vehicles. Nothing here is used by the
game: it puts the pieces of road.py, vehicles.py and truck.py together the way the game will.
"""
import json
import math
import os
import random
import sys

import numpy as np
from PIL import Image, ImageDraw

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, HERE)
import boss as heli  # noqa: E402
import road  # noqa: E402
import truck  # noqa: E402
import vehicles  # noqa: E402
from paint import C, Painter, pixels, text  # noqa: E402

ROOT = os.path.dirname(os.path.dirname(HERE))
SPR = os.path.join(ROOT, 'public', 'assets', 'sprites')
V = road.V
WHEELS = road.WHEELS


def adorninho(tag, k=0, tod='dawn'):
    with open(os.path.join(SPR, 'adorninho.json')) as f:
        meta = json.load(f)
    t = next(t for t in meta['meta']['frameTags'] if t['name'] == tag)
    fr = meta['frames'][t['from'] + k]['frame']
    im = Image.open(os.path.join(SPR, 'adorninho.png')).convert('RGBA').crop((fr['x'], fr['y'], fr['x'] + fr['w'], fr['y'] + fr['h']))
    if tod == 'night':   # a touch of moonlight, no more: he must stay the brightest thing on the road
        a = np.array(im).astype(float)
        a[..., :3] = (a[..., :3] * np.array([0.9, 0.93, 1.0]) + np.array([0, 4, 14])).clip(0, 255)
        im = Image.fromarray(a.astype(np.uint8), 'RGBA')
    return im


def pickup(name):
    return Image.open(os.path.join(SPR, name + '.png')).convert('RGBA')


def glow(kind, tod):
    """The light a lamp throws, in a few flat steps so it stays pixel art."""
    strength = 1.0 if tod == 'night' else 0.5
    if kind == 'head':   # a pool on the road ahead
        P = Painter(60, 12)
        P.ell((2, 1, 58, 11), C('#fff2b0', int(60 * strength)), blur=1.2)
        P.ell((2, 3, 40, 9), C('#fff6c8', int(70 * strength)), blur=1.0)
        return pixels(P, colors=4, hard=False, alpha_steps=4)
    if kind == 'flare':
        P = Painter(11, 11)
        P.ell((1, 1, 10, 10), C('#fff6c8', int(110 * strength)), blur=1.2)
        P.rect(0, 5, 11, 6, C('#ffffff', int(200 * strength)))
        P.rect(5, 1, 6, 10, C('#ffffff', int(200 * strength)))
        return pixels(P, colors=4, hard=False, alpha_steps=4)
    raise ValueError(kind)


class Scene:
    def __init__(self, tod, scroll):
        self.tod = tod
        self.im = road.backdrop(tod, scroll)
        self.queue = []

    def paste(self, im, x, y):
        self.im.alpha_composite(im, (int(round(x)), int(round(y))))

    def sign(self, x, lines=('PRAIA 180 km',)):
        s = road.sign(self.tod, lines)
        self.paste(s, x, 179 - s.height)

    def vehicle(self, made, x):
        self.queue.append((made, x))
        return made[1]

    def traffic(self, seed=1):
        """Everything queued, back to front: pools of light on the road, shadows, the vehicles, then their lamps."""
        r = random.Random(seed)
        lamps = []
        for (im, info), x in self.queue:
            for lx, ly, kind in info.get('lamps', []):
                lamps.append((x + lx, WHEELS + 1 - im.height + ly, kind))
        for x, y, kind in lamps:
            if kind == 'head':
                self.paste(glow('head', self.tod), x + 3, WHEELS - 6)
        d = ImageDraw.Draw(self.im, 'RGBA')
        for (im, info), x in self.queue:
            shade = Image.new('RGBA', (im.width - 6, 6), (0, 0, 0, 0))
            ImageDraw.Draw(shade).rounded_rectangle([0, 0, shade.width - 1, 5], radius=3, fill=(10, 12, 34, 120))
            self.paste(shade, x + 3, WHEELS - 2)
            for _ in range(max(3, im.height // 14)):   # the air it leaves behind
                y = WHEELS - r.randrange(6, im.height - 2)
                ln = r.randrange(7, 18)
                d.line([(x - 3 - ln, y), (x - 3, y)], fill=(255, 255, 255, 80))
        for (im, info), x in self.queue:
            self.paste(im, x, WHEELS + 1 - im.height)
        for x, y, kind in lamps:
            if kind == 'head':
                g = glow('flare', self.tod)
                self.paste(g, x - g.width // 2, y - g.height // 2)
        self.queue = []

    def hero(self, tag, k, cx, feet):
        self.paste(adorninho(tag, k, self.tod), cx - 32, feet - 61)

    def pao(self, pts):
        p = pickup('pao')
        for x, y in pts:
            self.paste(p, x - 6, y - 6)

    def boss_pips(self, left):
        d = ImageDraw.Draw(self.im)
        text(self.im, 170, 8, 'BOSS', (255, 255, 255, 255), shadow=(26, 16, 36, 255))
        for i in range(3):
            x = 200 + i * 11
            d.rectangle([x, 8, x + 8, 15], fill=(255, 90, 74, 255) if i < left else (40, 30, 60, 255), outline=(255, 255, 255, 255))


def deck(y_above):
    return WHEELS - y_above


def arc(x0, y0, x1, y1, lift, n):
    """Points along a jump, for a trail of pão de queijo."""
    return [(x0 + (x1 - x0) * t, y0 + (y1 - y0) * t - lift * 4 * t * (1 - t)) for t in [i / (n - 1) for i in range(n)]]


def night_phase():
    """2-1: the middle of the night, a full moon. From the roof of a Fusca up on to a lorry."""
    S = Scene('night', 520)
    S.sign(2)
    S.vehicle(vehicles.fusca('night'), -4)
    S.vehicle(vehicles.lorry('night'), 96)
    S.traffic()
    S.pao(arc(52, 168, 112, 126, 14, 4) + [(134 + i * 15, 128) for i in range(4)])
    S.paste(pickup('hibiscus'), 208, 104)
    S.hero('aloha-jump', 1, 82, 170)
    r = random.Random(3)
    px = S.im.load()
    for _ in range(9):   # fireflies in the verge
        x, y = r.randrange(4, 236), r.randrange(150, 176)
        px[x, y] = (230, 255, 140, 255)
    return S.im


def dawn_phase():
    """2-2: dawn, the first rays behind the hills. Along the roof of the coach, with a Kombi and a Fusca ahead."""
    S = Scene('dawn', 1004)
    S.sign(178, ('LITORAL', 'PRAIA 90 km'))
    S.vehicle(vehicles.fusca('dawn', paint=('#fff2a8', '#f4c030', '#b07a10')), 212)
    S.vehicle(vehicles.kombi('dawn'), 122)
    S.vehicle(vehicles.coach('dawn'), -72)
    S.traffic()
    S.pao([(54 + i * 15, 128) for i in range(3)] + arc(104, 132, 150, 162, 12, 4))
    S.paste(pickup('life'), 176, 112)
    S.hero('aloha-sprint', 2, 28, deck(80))
    return S.im


def boss_chase():
    """2-3: the boss in the company lorry. He throws, Adorninho closes in over the traffic."""
    S = Scene('dawn', 1490)
    S.vehicle(vehicles.fusca('dawn'), 0)
    t = S.vehicle(truck.boss_truck('dawn', 'throw'), 86)
    S.traffic()
    S.paste(truck.puff(6), 86 + 82, deck(t['cap'][2]) - 16)
    S.paste(truck.puff(9), 86 + 62, deck(t['cap'][2]) - 34)
    sp = truck.spanner().rotate(-28, expand=True, resample=Image.NEAREST)
    S.paste(sp, 86 + 126, WHEELS - 94 - 12)
    S.paste(truck.tyre(1), 62, 150)
    a = heli.arrow()[0]
    S.paste(a, 86 + (t['cap'][0] + t['cap'][1]) // 2 - 7, deck(t['cap'][2]) - 18)
    S.hero('aloha-run', 3, 34, deck(36))
    S.boss_pips(3)
    return S.im


def boss_stomp():
    """2-3: up on the box, on to the cap of the exhaust stack, and the soot goes off in the cab."""
    S = Scene('dawn', 1700)
    S.vehicle(vehicles.kombi('dawn'), -44)
    t = S.vehicle(truck.boss_truck('dawn', 'hit'), 62)
    S.traffic()
    cap_x = 62 + (t['cap'][0] + t['cap'][1]) // 2
    S.hero('aloha-land', 0, cap_x, deck(t['cap'][2]))
    S.paste(truck.puff(10, True), 62 + truck.WINDOW[0] + 16, WHEELS - 94 + truck.WINDOW[1] - 30)
    S.paste(truck.puff(7, True), 62 + truck.WINDOW[0] + 34, WHEELS - 94 + truck.WINDOW[1] - 12)
    S.paste(truck.puff(6, True), 62 + truck.WINDOW[0] - 2, WHEELS - 94 + truck.WINDOW[1] - 22)
    for dx, dy, col in ((-2, -8, '#ffe27a'), (28, -30, '#ffffff'), (44, 6, '#ffe27a')):
        S.paste(truck.star(col), 62 + truck.WINDOW[0] + dx, WHEELS - 94 + truck.WINDOW[1] + dy)
    S.boss_pips(2)
    return S.im


def clip(tod, path, seconds=4, fps=25, scale=2):
    """A loop of the road going by, to judge the speed of the scenery. The traffic lane moves 480 pixels a second."""
    made = {'fusca': vehicles.fusca(tod), 'lorry': vehicles.lorry(tod), 'kombi': vehicles.kombi(tod)}
    frames = []
    n = seconds * fps
    speed = dict(road.SPEED)
    road.SPEED['hills-far'] = 0          # so the loop closes
    for f in range(n):
        t = f / fps
        S = Scene(tod, 520 + 480 * t)
        drift = math.sin(t / seconds * math.tau)
        S.vehicle(made['fusca'], -6 + round(4 * drift))
        S.vehicle(made['lorry'], 92 - round(3 * drift))
        S.traffic(seed=f // 2)
        S.hero('aloha-run', int(t * 12) % 8, 150 - round(3 * drift), deck(80))
        frames.append(S.im.convert('RGB').resize((V * scale, V * scale), Image.NEAREST))
    road.SPEED.update(speed)
    pal = frames[0].quantize(colors=128, method=Image.MEDIANCUT, dither=Image.NONE)
    frames = [fr.quantize(palette=pal, dither=Image.NONE) for fr in frames]
    frames[0].save(path, save_all=True, append_images=frames[1:], duration=1000 // fps, loop=0, optimize=False)


def fleet():
    """Every vehicle in both lights, with its name, for review."""
    names = [('FUSCA', vehicles.fusca), ('KOMBI', vehicles.kombi), ('LORRY', vehicles.lorry), ('COACH', vehicles.coach), ('THE BOSS', truck.boss_truck)]
    rows = []
    for tod in ('night', 'dawn'):
        p = road.PAL[tod]
        row = Image.new('RGBA', (74 + 82 + 154 + 180 + 158 + 6 * 8, 112), C(p['road'][0]))
        ImageDraw.Draw(row).rectangle([0, 100, row.width, 112], fill=C(p['road'][1]))
        x = 8
        for label, fn in names:
            im, info = fn(tod)
            row.alpha_composite(im, (x, 101 - im.height))
            if tod == 'night':
                text(row, x + im.width // 2, 103, label, (255, 255, 255, 255), center=True)
            x += im.width + 8
        rows.append(row)
    props = Image.new('RGBA', (rows[0].width, 34), (40, 44, 70, 255))
    x = 8
    for label, im in (('TYRE: JUMP', truck.tyre()), ('SPANNER: DUCK', truck.spanner()), ('EXHAUST', truck.puff(9)), ('SOOT', truck.puff(10, True)), ('STOMP HERE', heli.arrow()[0])):
        props.alpha_composite(im, (x, 17 - im.height // 2))
        text(props, x + im.width + 4, 13, label, (255, 255, 255, 255))
        x += im.width + 12 + len(label) * 5
    sheet = Image.new('RGBA', (rows[0].width, 112 * 2 + 34), (0, 0, 0, 255))
    sheet.alpha_composite(rows[0], (0, 0))
    sheet.alpha_composite(rows[1], (0, 112))
    sheet.alpha_composite(props, (0, 224))
    return sheet


SCENES = {'road-2-1-night': night_phase, 'road-2-2-dawn': dawn_phase, 'road-2-3-boss-chase': boss_chase, 'road-2-3-boss-stomp': boss_stomp}

if __name__ == '__main__':
    out = sys.argv[1]
    only = sys.argv[2:]
    os.makedirs(out, exist_ok=True)
    for name, fn in SCENES.items():
        if only and name not in only:
            continue
        fn().save(os.path.join(out, name + '.png'))
        print(name)
    if not only or 'backdrops' in only:
        for tod in ('night', 'dawn'):
            road.backdrop(tod, 560).save(os.path.join(out, 'road-backdrop-%s.png' % tod))
    if not only or 'fleet' in only:
        fleet().save(os.path.join(out, 'road-vehicles.png'))
    for tod in ('night', 'dawn'):
        if 'clip-' + tod in only:
            clip(tod, os.path.join(out, 'road-speed-%s.gif' % tod))

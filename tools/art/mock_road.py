"""Mockups of Scenario 2 for review: what the road will look like in play.

    python3 tools/art/mock_road.py OUT_DIR [what ...]

Writes 240 by 240 pictures of moments on the road and with the boss, sheets of the vehicles,
the scenery and the things that fly, and short clips of the traffic in motion. Nothing here
is used by the game: it puts the pieces of road.py, vehicles.py, truck.py and road_things.py
together the way the game will.

The clip is played by a small model of the real rules: every vehicle is a platform moving at
the speed of its lane, Adorninho runs at the game's run speed across whatever he stands on,
keeps its speed when he jumps, and lands on any roof he comes down on.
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
import road_things as things  # noqa: E402
import truck  # noqa: E402
import vehicles as V_  # noqa: E402
from paint import C, Painter, pixels, text  # noqa: E402

ROOT = os.path.dirname(os.path.dirname(HERE))
SPR = os.path.join(ROOT, 'public', 'assets', 'sprites')
V = road.V
WHEELS = road.WHEELS
LANE = road.FAR_LANE

# The game's own numbers (src/tuning.ts), so the clip moves the way the game does.
RUN, JUMP_H, HOP_H, RISE, FALL_SCALE = 96.0, 56.0, 24.0, 0.42, 1.55
GRAV = 2 * JUMP_H / RISE ** 2
ROAD_SPEED = 480.0        # how fast the scenery at the road's edge goes by
LANE_SPEED = (-14.0, 24.0)  # the near lane and the far lane, against the average of the traffic

_sheet = {}


def adorninho(tag, k=0, tod='dawn'):
    if not _sheet:
        with open(os.path.join(SPR, 'adorninho.json')) as f:
            _sheet['meta'] = json.load(f)
        _sheet['im'] = Image.open(os.path.join(SPR, 'adorninho.png')).convert('RGBA')
    meta = _sheet['meta']
    t = next(t for t in meta['meta']['frameTags'] if t['name'] == tag)
    fr = meta['frames'][t['from'] + k % (t['to'] - t['from'] + 1)]['frame']
    im = _sheet['im'].crop((fr['x'], fr['y'], fr['x'] + fr['w'], fr['y'] + fr['h']))
    if tod == 'night':   # a touch of moonlight, no more: he must stay the brightest thing on the road
        a = np.array(im).astype(float)
        a[..., :3] = (a[..., :3] * np.array([0.9, 0.93, 1.0]) + np.array([0, 4, 14])).clip(0, 255)
        im = Image.fromarray(a.astype(np.uint8), 'RGBA')
    return im


def pickup(name):
    return Image.open(os.path.join(SPR, name + '.png')).convert('RGBA')


_glow = {}


def glow(kind, tod):
    """The light a lamp throws, in a few flat steps so it stays pixel art."""
    if (kind, tod) in _glow:
        return _glow[kind, tod]
    strength = 1.0 if tod == 'night' else 0.5
    if kind == 'head':   # a pool on the road ahead
        P = Painter(60, 12)
        P.ell((2, 1, 58, 11), C('#fff2b0', int(60 * strength)), blur=1.2)
        P.ell((2, 3, 40, 9), C('#fff6c8', int(70 * strength)), blur=1.0)
    else:
        P = Painter(11, 11)
        P.ell((1, 1, 10, 10), C('#fff6c8', int(110 * strength)), blur=1.2)
        P.rect(0, 5, 11, 6, C('#ffffff', int(200 * strength)))
        P.rect(5, 1, 6, 10, C('#ffffff', int(200 * strength)))
    _glow[kind, tod] = pixels(P, colors=4, hard=False, alpha_steps=4)
    return _glow[kind, tod]


class Scene:
    """One picture of the road. Lane 0 is the near lane, lane 1 the far one, drawn higher and behind."""

    def __init__(self, tod, scroll):
        self.tod = tod
        self.im = road.backdrop(tod, scroll)
        self.queue = []
        self.heroes = []
        self.extras = []

    def paste(self, im, x, y):
        self.im.alpha_composite(im, (int(round(x)), int(round(y))))

    def sign(self, x, lines=('PRAIA 180 km',)):
        s = road.sign(self.tod, lines)
        self.paste(s, x, 179 - s.height)

    def vehicle(self, made, x, lane=0):
        self.queue.append((made, int(round(x)), lane))
        return made[1]

    def hero(self, tag, k, cx, feet, lane=0):
        """lane says what hides him: in lane 1 he is behind everything in the near lane."""
        self.heroes.append((adorninho(tag, k, self.tod), cx - 32, feet - 61, lane))

    def thing(self, im, x, y, lane=0):
        self.extras.append((im, x, y, lane))

    def traffic(self, seed=1):
        """Back to front: the far lane, whoever is in it, then the near lane and whoever is in front."""
        r = random.Random(seed)
        d = ImageDraw.Draw(self.im, 'RGBA')
        for lane in (1, 0):
            base = WHEELS - lane * LANE
            mine = [(m, x) for m, x, ln in self.queue if ln == lane]
            for (im, info), x in mine:
                for lx, ly, kind in info.get('lamps', []):
                    if kind == 'head':
                        self.paste(glow('head', self.tod), x + lx + 3, base - 6)
            for (im, info), x in mine:
                shade = Image.new('RGBA', (im.width - 6, 6), (0, 0, 0, 0))
                ImageDraw.Draw(shade).rounded_rectangle([0, 0, shade.width - 1, 5], radius=3, fill=(10, 12, 34, 120))
                self.paste(shade, x + 3, base - 2)
                for _ in range(max(3, im.height // 14)):   # the air it leaves behind
                    y = base - r.randrange(6, im.height - 2)
                    ln = r.randrange(7, 18)
                    d.line([(x - 3 - ln, y), (x - 3, y)], fill=(255, 255, 255, 80))
            for (im, info), x in mine:
                self.paste(im, x, base + 1 - im.height)
                for lx, ly, kind in info.get('lamps', []):
                    if kind == 'head':
                        g = glow('flare', self.tod)
                        self.paste(g, x + lx - g.width // 2, base + 1 - im.height + ly - g.height // 2)
            for im, x, y, ln in self.extras:
                if ln == lane:
                    self.paste(im, x, y)
            for im, x, y, ln in self.heroes:
                if ln == lane:
                    self.paste(im, x, y)
        self.queue, self.heroes, self.extras = [], [], []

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


def deck(above, lane=0):
    return WHEELS - lane * LANE - above


def arc(x0, y0, x1, y1, lift, n):
    """Points along a jump, for a trail of pão de queijo."""
    return [(x0 + (x1 - x0) * t, y0 + (y1 - y0) * t - lift * 4 * t * (1 - t)) for t in [i / (n - 1) for i in range(n)]]


# ------------------------------------------------------------------ stills

def night_lanes():
    """2-1, night: two lanes of old and new. From a hatchback, up on to the SUV passing in the far lane."""
    S = Scene('night', 1180)
    S.vehicle(V_.suv_box('night', 'red', 'black'), 70, lane=1)
    S.vehicle(V_.fusca('night'), 184, lane=1)
    S.vehicle(V_.hatch('night'), -8)
    S.vehicle(V_.lorry('night'), 112)
    S.hero('aloha-jump', 1, 78, 176, lane=0)
    S.traffic()
    S.pao(arc(52, 176, 100, 160, 12, 3) + [(128 + i * 15, 128) for i in range(4)])
    S.paste(things.suindara(0), 186, 96)
    for i, (x, y) in enumerate(((150, 60), (172, 70), (164, 84))):
        S.paste(things.bat(i % 2), x, y)
    r = random.Random(3)
    px = S.im.load()
    for _ in range(9):
        x, y = r.randrange(4, 236), r.randrange(150, 176)
        px[x, y] = (230, 255, 140, 255)
    return S.im


def dawn_stack():
    """2-2, dawn: cattle in the pasture, and the highest roof on the road: the crate on top of a loaded lorry."""
    S = Scene('dawn', 2060)
    S.vehicle(V_.coach('dawn', ('red', 'navy'), 'EXPRESSO'), 150, lane=1)
    S.vehicle(V_.pickup('dawn', 'silver', 'gas'), -40, lane=1)
    S.vehicle(V_.suv('dawn', 'white', 'box'), -52)
    made = V_.lorry('dawn', 'navy', 'blue', 'red', 'DEVAGAR E SEMPRE', True)
    S.vehicle(made, 40)
    S.vehicle(V_.hatch('dawn', 'red'), 204)
    S.hero('aloha-run', 5, 118, deck(112))
    S.traffic()
    S.paste(pickup('life'), 150, 80)
    S.pao([(58 + i * 14, 132) for i in range(2)] + arc(150, 104, 196, 118, 10, 4))
    S.paste(things.quero_quero(0), 196, 70)
    return S.im


def hidden_lane():
    """Hidden: in the far lane, behind a coach going by in the near one. Only his hair shows over its roof."""
    S = Scene('night', 1630)
    S.vehicle(V_.pickup('night', 'white'), 22, lane=1)
    S.vehicle(V_.suv('night', 'silver'), 150, lane=1)
    S.vehicle(V_.coach('night'), 48)
    S.vehicle(V_.fusca('night', 'yellow', False), -44)
    S.hero('aloha-run', 2, 86, deck(40, 1), lane=1)
    S.paste(pickup('hibiscus'), 0, 0) if False else None
    S.thing(pickup('hibiscus'), 122, deck(40, 1) - 26, lane=1)
    S.traffic()
    S.pao([(24, 168), (38, 160)])
    return S.im


def roof_loads():
    """What cars carry and throw away: bikes to jump, a mattress to bounce on, a coconut out of a window, a loose tyre."""
    S = Scene('dawn', 2750)
    S.vehicle(V_.lorry('dawn', 'red', 'cream', 'navy', 'SAUDADE DE CASA'), 150, lane=1)
    S.vehicle(V_.hatch('dawn'), 8, lane=1)
    S.vehicle(V_.kombi('dawn', 'blue', 'mattress'), -10)
    S.vehicle(V_.suv('dawn', 'black', 'bikes'), 96)
    S.vehicle(V_.fusca('dawn', 'red'), 196)
    S.hero('aloha-jump', 2, 60, deck(52) - 44)
    S.traffic()
    S.pao(arc(44, 150, 76, 118, 16, 3) + arc(92, 110, 150, 128, 14, 4))
    S.paste(things.litter('coco'), 176, 150)
    S.paste(things.litter('bag'), 214, 122)
    S.paste(truck.tyre(1), 150, 188)
    S.paste(things.urubu(), 216, deck(80, 1) - 21)
    return S.im


def boss_chase():
    """2-3: the boss in the company lorry. He throws, Adorninho closes in over the traffic."""
    S = Scene('dawn', 1490)
    S.vehicle(V_.fusca('dawn'), 0)
    t = S.vehicle(truck.boss_truck('dawn', 'throw'), 86)
    S.hero('aloha-run', 3, 34, deck(36))
    S.traffic()
    S.paste(truck.puff(6), 86 + 82, deck(t['cap'][2]) - 16)
    S.paste(truck.puff(9), 86 + 62, deck(t['cap'][2]) - 34)
    sp = truck.spanner().rotate(-28, expand=True, resample=Image.NEAREST)
    S.paste(sp, 86 + 126, WHEELS - 94 - 12)
    S.paste(truck.tyre(1), 62, 150)
    a = heli.arrow()[0]
    S.paste(a, 86 + (t['cap'][0] + t['cap'][1]) // 2 - 7, deck(t['cap'][2]) - 18)
    S.boss_pips(3)
    return S.im


def boss_stomp():
    """2-3: up on the box, on to the cap of the exhaust stack, and the soot goes off in the cab."""
    S = Scene('dawn', 1700)
    S.vehicle(V_.kombi('dawn'), -44)
    t = S.vehicle(truck.boss_truck('dawn', 'hit'), 62)
    cap_x = 62 + (t['cap'][0] + t['cap'][1]) // 2
    S.hero('aloha-land', 0, cap_x, deck(t['cap'][2]))
    S.traffic()
    S.paste(truck.puff(10, True), 62 + truck.WINDOW[0] + 16, WHEELS - 94 + truck.WINDOW[1] - 30)
    S.paste(truck.puff(7, True), 62 + truck.WINDOW[0] + 34, WHEELS - 94 + truck.WINDOW[1] - 12)
    S.paste(truck.puff(6, True), 62 + truck.WINDOW[0] - 2, WHEELS - 94 + truck.WINDOW[1] - 22)
    for dx, dy, col in ((-2, -8, '#ffe27a'), (28, -30, '#ffffff'), (44, 6, '#ffe27a')):
        S.paste(truck.star(col), 62 + truck.WINDOW[0] + dx, WHEELS - 94 + truck.WINDOW[1] + dy)
    S.boss_pips(2)
    return S.im


SCENES = {'road-night-two-lanes': night_lanes, 'road-dawn-stacked-lorry': dawn_stack, 'road-hidden-in-far-lane': hidden_lane,
          'road-roof-loads': roof_loads, 'road-2-3-boss-chase': boss_chase, 'road-2-3-boss-stomp': boss_stomp}


# ------------------------------------------------------------------ the traffic in motion

class Car:
    def __init__(self, made, lane, x):
        self.im, self.info = made
        self.lane, self.x, self.v = lane, float(x), LANE_SPEED[lane]
        self.decks = self.info.get('decks') or [self.info['deck'] + (self.info['top'],)]

    def tops(self):
        """(left, right, y) of every roof, in world pixels."""
        return [(self.x + a, self.x + b, deck(h, self.lane)) for a, b, h in self.decks]


class Runner:
    """Adorninho by the game's rules, on roofs that move."""

    def __init__(self, cars, on, x):
        self.cars = cars
        self.car, self.deck_i = on, 0
        self.x = x
        self.y = on.tops()[0][2]
        self.vx = self.vy = 0.0
        self.lane = on.lane
        self.target_lane = on.lane
        self.air = 0.0

    def clone(self):
        c = Runner.__new__(Runner)
        c.__dict__.update(self.__dict__)
        c.cars = [Car.__new__(Car) for _ in self.cars]
        for a, b in zip(c.cars, self.cars):
            a.__dict__.update(b.__dict__)
        if self.car:
            c.car = c.cars[self.cars.index(self.car)]
        return c

    def jump(self, height):
        self.vx = self.car.v + RUN          # he keeps the speed of what he was standing on
        self.vy = -math.sqrt(2 * GRAV * height)
        self.lane = self.car.lane
        self.car = None
        self.air = 0.0

    def step(self, dt):
        for c in self.cars:
            c.x += c.v * dt
        if self.car:
            left, right, y = self.car.tops()[self.deck_i]
            self.x += (self.car.v + RUN) * dt
            self.y = y
            if self.x > right + 2:          # ran off the front
                self.vx, self.vy, self.lane, self.car = self.car.v + RUN, 0.0, self.car.lane, None
            return
        self.air += dt
        y0 = self.y
        self.vy += GRAV * (FALL_SCALE if self.vy > 0 else 1) * dt
        self.x += self.vx * dt
        self.y += self.vy * dt
        if self.vy > 0:
            for c in self.cars:
                for i, (left, right, y) in enumerate(c.tops()):
                    if left - 2 <= self.x <= right + 2 and y0 <= y <= self.y:
                        self.car, self.deck_i, self.y, self.lane = c, i, y, c.lane
                        return

    def lands(self, height, limit=1.6):
        """Where a jump taken now would come down: (car, deck, x past the deck's start) or None."""
        c = self.clone()
        c.jump(height)
        t = 0.0
        while t < limit:
            c.step(1 / 120)
            t += 1 / 120
            if c.car:
                left, right, _ = c.car.tops()[c.deck_i]
                return self.cars[c.cars.index(c.car)], c.deck_i, c.x - left, right - c.x
            if c.y > WHEELS:
                return None
        return None


def play(tod, layout, route, start, seconds):
    """Runs the model and returns, per frame, where everything is."""
    cars = [Car(fn(tod), lane, x) for fn, lane, x in layout]
    hero = Runner(cars, cars[start], cars[start].x + cars[start].decks[0][0] + 6)
    route = list(route)
    frames, log = [], []
    cam = hero.x - 84
    fps, sub = 20, 6
    for f in range(int(seconds * fps)):
        for _ in range(sub):
            dt = 1 / (fps * sub)
            if hero.car and route:
                want_car, want_deck = route[0][:2]
                kinds = {'hop': (HOP_H,), 'full': (JUMP_H,)}.get(route[0][2] if len(route[0]) > 2 else '', (JUMP_H, HOP_H))
                best = None
                for h in kinds:
                    hit = hero.lands(h)
                    if hit and cars.index(hit[0]) == want_car and hit[1] == want_deck and hit[2] >= 5 and hit[3] >= 3:
                        best = (h, hit)
                        break
                left, right, _ = hero.car.tops()[hero.deck_i]
                if best:
                    hero.target_lane = best[1][0].lane
                    hero.jump(best[0])
                    route.pop(0)
                    log.append('%.2fs jump %s -> car %d deck %d, %d px in' % (f / fps, 'full' if best[0] == JUMP_H else 'hop', want_car, want_deck, best[1][2]))
                elif right - hero.x < 1.5:
                    log.append('%.2fs NO JUMP from car %d reaches car %d: he is at %.0f, it is at %.0f; a jump lands on %s' % (
                        f / fps, cars.index(hero.car), want_car, hero.x, cars[want_car].x,
                        [(cars.index(h[0]), h[1], round(h[2])) if h else None for h in (hero.lands(JUMP_H), hero.lands(HOP_H))]))
                    route = []
            hero.step(dt)
            if hero.y > WHEELS + 8 and (not log or 'FELL' not in log[-1]):
                log.append('%.2fs FELL' % (f / fps))
            cam += (hero.x - 84 - cam) * min(1, 3.5 * dt)
        frames.append(dict(t=f / fps, cam=cam, cars=[(c.x, c.lane) for c in cars], x=hero.x, y=hero.y, on=hero.car is not None, vy=hero.vy,
                           lane=hero.lane if (hero.car or hero.vy < 0) else hero.target_lane, air=hero.air))
    return cars, frames, log


# One stretch of road for the clip: (vehicle, lane, where its tail is at the start).
def clip_layout():
    L = V_
    return [
        (lambda t: L.hatch(t, 'white'), 0, 0),                                            # 0  he starts here
        (lambda t: L.suv(t, 'silver', 'box'), 0, 88),                                     # 1
        (lambda t: L.pickup(t, 'white'), 1, 66),                                          # 2  far lane, pulling ahead
        (lambda t: L.coach(t), 0, 300),                                                   # 3  hides the far lane as it falls back
        (lambda t: L.fusca(t, 'yellow'), 1, 171),                                         # 4
        (lambda t: L.suv(t, 'red'), 1, 252),                                              # 5
        (lambda t: L.lorry(t, 'navy', 'blue', 'red', 'DEVAGAR E SEMPRE', True), 0, 458),  # 6  the lorry with the crate
        (lambda t: L.coach(t, ('red', 'navy'), 'EXPRESSO'), 1, 371),                      # 7
        (lambda t: L.pickup(t, 'red'), 0, 632),                                             # 8
        (lambda t: L.suv_box(t, 'graphite', 'white'), 0, 740),                            # 9
        (lambda t: L.lorry(t), 0, 861),                                                   # 10
        (lambda t: L.hatch(t, 'red'), 0, 1021),                                           # 11
        (lambda t: L.suv(t, 'white'), 0, 1112),                                           # 12
        (lambda t: L.suv(t, 'black', 'bikes'), 1, 590),                                   # 13
        (lambda t: L.fusca(t, 'blue'), 1, 700),                                           # 14
        (lambda t: L.suv_box(t, 'red', 'black'), 1, 810),                                 # 15
        (lambda t: L.hatch(t, 'graphite'), 0, -120),                                       # 16 behind him
        (lambda t: L.kombi(t, 'blue', 'mattress'), 1, -70),                               # 17
        (lambda t: L.pickup(t, 'silver', 'gas'), 1, 930),                                 # 18
        (lambda t: L.coach(t, ('green', 'yellow'), 'SERRA MAR'), 0, 1230),                # 19
    ]


CLIP_ROUTE = [(1, 0), (2, 1), (4, 0), (5, 0, 'hop'), (3, 0), (6, 0), (6, 1), (7, 0), (10, 0), (11, 0), (14, 0), (15, 0), (19, 0)]


def clip(tod, path, seconds=11, scale=2, check=False):
    cars, frames, log = play(tod, clip_layout(), CLIP_ROUTE, 0, seconds)
    print('\n'.join(log))
    if check:
        return
    out = []
    for i, fr in enumerate(frames):
        S = Scene(tod, 520 + ROAD_SPEED * fr['t'] + fr['cam'])
        for c, (x, lane) in zip(cars, fr['cars']):
            sx = x - fr['cam']
            if -200 < sx < V + 20:
                S.vehicle((c.im, c.info), sx, lane)
        if fr['on']:
            tag, k = 'aloha-run', int(fr['t'] * 12)
        else:
            tag, k = 'aloha-jump', (0 if fr['air'] < 0.08 else 1 if fr['vy'] < -40 else 2 if fr['vy'] < 120 else 3)
        S.hero(tag, k, fr['x'] - fr['cam'], fr['y'], fr['lane'])
        S.traffic(seed=i // 2)
        out.append(S.im.convert('RGB').resize((V * scale, V * scale), Image.NEAREST))
    pal = out[len(out) // 2].quantize(colors=128, method=Image.MEDIANCUT, dither=Image.NONE)
    out = [fr.quantize(palette=pal, dither=Image.NONE) for fr in out]
    out[0].save(path, save_all=True, append_images=out[1:], duration=50, loop=0, optimize=False)


# ------------------------------------------------------------------ sheets

def labelled(rows, tod, gap=10):
    """Rows of vehicles on a strip of road, each with its name. A row that is a string is a heading."""
    p = road.PAL[tod]
    made = [row if isinstance(row, str) else [(label, fn(tod)[0]) for label, fn in row] for row in rows]
    width = max(sum(im.width + gap for _, im in row) + gap for row in made if not isinstance(row, str))
    strips = []
    for row in made:
        if isinstance(row, str):
            strip = Image.new('RGBA', (width, 13), (0, 0, 0, 255))
            text(strip, 5, 4, row, C(p['line']) if 'line' in p else (255, 220, 120, 255))
            strips.append(strip)
            continue
        h = max(im.height for _, im in row) + 18
        strip = Image.new('RGBA', (width, h), C(p['road'][0]))
        ImageDraw.Draw(strip).rectangle([0, h - 12, width, h], fill=C(p['road'][1]))
        x = gap
        for label, im in row:
            strip.alpha_composite(im, (x, h - 11 - im.height))
            text(strip, x + im.width // 2, h - 9, label, (255, 255, 255, 255), center=True)
            x += im.width + gap
        strips.append(strip)
    sheet = Image.new('RGBA', (width, sum(s.height for s in strips)), (0, 0, 0, 255))
    y = 0
    for s in strips:
        sheet.alpha_composite(s, (0, y))
        y += s.height
    return sheet


def fleet(tod='dawn'):
    """The traffic: the new cars, the old ones, and how the same vehicle is dressed differently."""
    L = V_
    rows = [
        'NEW ON THE ROAD: SIX IN EVERY TEN',
        [('HATCH', lambda t: L.hatch(t)), ('RED', lambda t: L.hatch(t, 'red')), ('GRAPHITE', lambda t: L.hatch(t, 'graphite')), ('BLUE', lambda t: L.hatch(t, 'blue')),
         ('PICKUP', lambda t: L.pickup(t))],
        [('COMPACT SUV', lambda t: L.suv(t)), ('ROOF BOX', lambda t: L.suv(t, 'white', 'box')), ('BIKES', lambda t: L.suv(t, 'black', 'bikes')), ('NAVY', lambda t: L.suv(t, 'navy')),
         ('RED', lambda t: L.suv(t, 'red'))],
        [('SQUARE SUV', lambda t: L.suv_box(t)), ('RED, BLACK ROOF', lambda t: L.suv_box(t, 'red', 'black')), ('GREEN', lambda t: L.suv_box(t, 'green', 'white')),
         ('GAS BOTTLES', lambda t: L.pickup(t, 'silver', 'gas')), ('RED', lambda t: L.pickup(t, 'red'))],
        'OLD ON THE ROAD: FOUR IN EVERY TEN',
        [('FUSCA', lambda t: L.fusca(t)), ('NO BOARD', lambda t: L.fusca(t, 'yellow', False)), ('CREAM', lambda t: L.fusca(t, 'cream')),
         ('KOMBI', lambda t: L.kombi(t)), ('MATTRESS', lambda t: L.kombi(t, 'blue', 'mattress')), ('GREEN', lambda t: L.kombi(t, 'green'))],
        [('LORRY', lambda t: L.lorry(t)), ('ANOTHER LORRY', lambda t: L.lorry(t, 'red', 'cream', 'navy', 'SAUDADE DE CASA')),
         ('LORRY WITH A CRATE ON TOP', lambda t: L.lorry(t, 'navy', 'blue', 'red', 'DEVAGAR E SEMPRE', True))],
        [('COACH', lambda t: L.coach(t)), ('ANOTHER LINE', lambda t: L.coach(t, ('red', 'navy'), 'EXPRESSO')), ('AND ANOTHER', lambda t: L.coach(t, ('green', 'yellow'), 'SERRA MAR'))],
    ]
    return labelled(rows, tod)


def flyers():
    """What flies and what is thrown, with what to do about each."""
    rows = [('SUINDARA (BARN OWL): DUCK', [things.suindara(0), things.suindara(1)]), ('BATS: DUCK OR JUMP', [things.bat(0), things.bat(1), things.bat(0)]),
            ('QUERO-QUERO: IT DIVES', [things.quero_quero(0), things.quero_quero(1)]), ('URUBU ON A ROOF: JUMP', [things.urubu()]),
            ('LOOSE TYRE: JUMP', [truck.tyre(0), truck.tyre(1)]), ('LITTER: HOP', [things.litter('can'), things.litter('coco'), things.litter('bag')])]
    sheet = Image.new('RGBA', (236, len(rows) // 2 * 34 + 4), (36, 44, 84, 255))
    for i, (label, ims) in enumerate(rows):
        x, y = 6 + (i % 2) * 118, 4 + (i // 2) * 34
        for im in ims:
            sheet.alpha_composite(im, (x, y + 22 - im.height))
            x += im.width + 3
        text(sheet, 6 + (i % 2) * 118, y + 24, label, (255, 255, 255, 255))
    return sheet


def panorama(tod):
    """960 pixels of the far side of the road, to show how the country changes."""
    top = 84
    layers = {n: f(tod) for n, f in road.LAYERS.items()}
    sky = layers['sky'][0].crop((236, 0, 237, V)).resize((road.WIDE, V), Image.NEAREST)
    out = Image.new('RGBA', (road.WIDE, V), (0, 0, 0, 255))
    out.alpha_composite(sky.crop((0, 0, road.WIDE, layers['sky'][0].height)))
    for n, (im, y) in layers.items():
        if n == 'sky':
            continue
        for x in range(0, road.WIDE, im.width):
            out.alpha_composite(im, (x, y))
    return out.crop((0, top, road.WIDE, 200))


if __name__ == '__main__':
    out = sys.argv[1]
    only = sys.argv[2:]
    os.makedirs(out, exist_ok=True)
    for name, fn in SCENES.items():
        if (only and name not in only) and 'stills' not in only:
            continue
        fn().save(os.path.join(out, name + '.png'))
        print(name)
    if not only or 'sheets' in only:
        fleet('dawn').save(os.path.join(out, 'road-vehicles-dawn.png'))
        fleet('night').save(os.path.join(out, 'road-vehicles-night.png'))
        flyers().save(os.path.join(out, 'road-flyers.png'))
        for tod in ('night', 'dawn'):
            panorama(tod).save(os.path.join(out, 'road-panorama-%s.png' % tod))
    for tod in ('night', 'dawn'):
        if 'clip-' + tod in only:
            clip(tod, os.path.join(out, 'road-traffic-%s.gif' % tod))
    if 'check' in only:
        clip('dawn', None, check=True)

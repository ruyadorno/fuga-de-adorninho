"""Mockups of Scenario 4 for review: what the beach will look like in play.

    python3 tools/art/mock_beach.py OUT_DIR [stills] [sheets] [clip-noon] [clip-tide] [clip-boss] [check]

Writes 240 by 240 pictures of moments in the two phases and with the boss, sheets of the
scenery, of what is on the sand and of the excavator, and three short clips. Nothing here is
used by the game: it puts the pieces of beach.py, beach_things.py and excavator.py together the
way the game will.

The clips are played by the small model of the real rules that the forest's mockups use
(`Runner` in mock_jungle.py): the same run, the same jump, the same dive. A parasol is
the forest's hammock in other colours: it throws him as high as a jump, and half as high
again after a dive.
"""
import json
import math
import os
import sys

import numpy as np
from PIL import Image, ImageDraw

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, HERE)
import beach  # noqa: E402
import beach_things as T  # noqa: E402
import excavator  # noqa: E402
import mock_jungle as MJ  # noqa: E402
from beach import FLOOR_Y, GROUND as G, V, grade  # noqa: E402
from paint import C, text, text_width  # noqa: E402

ROOT = os.path.dirname(os.path.dirname(HERE))
SPR = os.path.join(ROOT, 'public', 'assets', 'sprites')
LOW, HIGH = 44, 88
PARASOL = 43          # the row of a parasol's top, above the sand
BANNER = 'VOLTE AO TRABALHO, ADORNINHO!'

_beaches, _things, _diggers, _atlas = {}, {}, {}, {}


def the_beach(mood):
    if mood not in _beaches:
        _beaches[mood] = beach.Beach(mood, banner_text=BANNER if mood == 'noon' else None)
    return _beaches[mood]


def thing(name, mood='noon'):
    key = (name, mood)
    if key not in _things:
        im = T.ALL[name]() if name in T.ALL else getattr(T, name)()
        lit = name.endswith('-on') or name.startswith('fogueira')
        _things[key] = im if lit and mood != 'noon' else grade(im, mood)
    return _things[key]


def from_atlas(name):
    """A sprite the game already has (the dog of Scenario 1)."""
    if not _atlas:
        with open(os.path.join(SPR, 'objects.json')) as f:
            _atlas['meta'] = json.load(f)['frames']
        _atlas['im'] = Image.open(os.path.join(SPR, 'objects.png')).convert('RGBA')
    fr = _atlas['meta'][name]['frame']
    return _atlas['im'].crop((fr['x'], fr['y'], fr['x'] + fr['w'], fr['y'] + fr['h']))


def the_digger(pose, mood='dusk'):
    key = (pose, mood)
    if key not in _diggers:
        im, info = excavator.make(pose)
        _diggers[key] = (grade(im, 'sunset' if mood == 'dusk' else mood), info)   # a shade lighter than the dusk: it has to stand out
    return _diggers[key]


def mark(S, x0, x1, t=0.0):
    """Where the bucket is about to come down, by its ends on the screen: yellow dashes on the sand. It blinks slowly enough to be seen."""
    if int(t * 5 * 20) % 20 >= 13:
        return
    x = int(x0)
    while x < x1:
        S.d.rectangle([x, G + 3, min(int(x1), x + 5), G + 4], fill=(255, 242, 122, 255))
        S.d.rectangle([x, G + 5, min(int(x1), x + 5), G + 5], fill=(60, 36, 20, 150))
        x += 9


class Scene:
    """One picture. Things are placed by world x and by height above the sand."""

    def __init__(self, mood, cam, t=0.0):
        self.b = the_beach(mood)
        self.mood, self.cam, self.t = mood, cam, t
        self.im = self.b.view(cam, t)
        self.d = ImageDraw.Draw(self.im, 'RGBA')
        self.over = []

    def put(self, im, x, h, anchor='bl'):
        sx = int(round(x - self.cam))
        sy = int(round(G - h - (im.height if anchor == 'bl' else 0)))
        self.im.alpha_composite(im, (sx, sy))
        return sx, sy

    def on(self, name, x, h=0):
        """Something standing on the sand (or on a floor at height h), by its left edge."""
        return self.put(thing(name, self.mood), x, h)

    def top(self, name, x, h):
        """Something to stand on, by the height of the row he stands on."""
        return self.put(thing(name, self.mood), x, h + 1, 'tl')

    def shadow(self, x, w, h=0):
        sx = int(x - self.cam)
        self.d.ellipse([sx, G - h - 2, sx + w, G - h + 3], fill=C(self.b.p['shade'][0], self.b.p['shade'][1]))

    def hero(self, tag, k, x, h):
        self.im.alpha_composite(MJ.adorninho(tag, k), (int(round(x - self.cam)) - 32, int(round(G - h)) - 61))

    def pao(self, pts):
        p = MJ.pickup('pao')
        for x, h in pts:
            self.im.alpha_composite(p, (int(round(x - self.cam)) - 6, int(round(G - h)) - 6))

    def item(self, name, x, h):
        p = MJ.pickup(name)
        self.im.alpha_composite(p, (int(round(x - self.cam)) - p.width // 2, int(round(G - h)) - p.height // 2))

    def pit(self, x, w, kind='hole'):
        """A gap in the lane: a hole in dry sand, or the tide."""
        if kind == 'hole':
            im = T.hole(w)
            self.im.alpha_composite(im.crop((0, 0, im.width, V - FLOOR_Y - 5)), (int(round(x - self.cam)) - 4, FLOOR_Y + 5))
        else:
            self._tide(x, w)

    def _tide(self, x, w):
        """The sea across the lane. One piece of water from the shore to the bottom of the view, and a real edge on both
        sides of it: the sand is wet where the water has just been, the water is shallow and pale against it, and a line
        of foam runs between the two and breathes in and out."""
        sx = int(round(x - self.cam))
        if sx - 34 >= V or sx + w + 34 <= 0:
            return
        p, t = self.b.p, self.t
        sh = beach.SHORE[self.mood]
        col = lambda h: np.array(C(h)[:3], dtype=np.float32)   # noqa: E731
        near, foam, wash, wet = col(p['sea'][-1][1]), col(p['foam'][0]), col(p['wash'][0]), col(p['wet'][1])
        mid, deep = (col('#38c0d4'), col('#1668a8')) if self.mood == 'noon' else (col('#7858a4'), col('#34306e'))
        glint = col('#ffffff' if self.mood == 'noon' else '#ffd890')
        a = np.array(self.im).astype(np.float32)
        run = 1.6 * math.sin(t * 2.3)
        ends = {}
        for yy in range(sh + 1, V):
            if yy <= G:
                u = (yy - sh) / float(G - sh)
                bay = 26 * (1 - u) ** 1.6                        # wider toward the sea it comes from
                lo, hi, water = sx - bay, sx + w + bay, near * (1 - u) + mid * u
            else:
                v = (yy - G) / float(V - G)
                cusp = 7 * math.sin(v * math.pi * 0.9)            # the sand bellies out into it below his feet
                lo, hi, water = sx + cusp, sx + w - cusp, mid * (1 - v) + deep * v
            li = int(round(lo + 1.2 * math.sin(yy / 5.0 + x * 0.01) - run))
            ri = int(round(hi + 1.2 * math.sin(yy / 4.3 + 2 + x * 0.013) + run))
            if ri - li < 4:
                continue
            ends[yy] = (li, ri)
            for q in range(1, 8):                                 # wet sand beside it
                k = 0.6 * (1 - q / 8.0)
                for xx in (li - q, ri + q):
                    if 0 <= xx < V:
                        a[yy, xx, :3] = a[yy, xx, :3] * (1 - k) + wet * k
            x0, x1 = max(0, li), min(V, ri + 1)
            if x1 <= x0:
                continue
            a[yy, x0:x1, :3] = water
            for q in range(1, 7):                                 # shallow and pale against the sand
                k = 0.62 * (1 - q / 7.0)
                for xx in (li + q, ri - q):
                    if x0 <= xx < x1:
                        a[yy, xx, :3] = a[yy, xx, :3] * (1 - k) + wash * k
            for e, sg in ((li, 1), (ri, -1)):                     # the foam along the edge
                if 0 <= e < V:
                    a[yy, e, :3] = foam
                if 0 <= e + sg < V and beach.hash01(yy, e - sx + 400, 3) < 0.55:
                    a[yy, e + sg, :3] = foam
                if 0 <= e + 3 * sg < V and beach.hash01(yy, e - sx + 400, int(t * 2)) < 0.16:
                    a[yy, e + 3 * sg, :3] = a[yy, e + 3 * sg, :3] * 0.4 + foam * 0.6
        for n in range(max(8, w // 2)):                           # light on it
            gy = sh + 3 + int(beach.hash01(n, 6) * (V - sh - 6))
            if gy not in ends or beach.hash01(n, int(t * 3)) < 0.35:
                continue
            li, ri = ends[gy]
            gx = sx + int(beach.hash01(n, 5) * w)
            x0, x1 = max(0, li + 5, gx), min(V, ri - 4, gx + 3 + n % 6)
            if x1 > x0:
                a[gy, x0:x1, :3] = a[gy, x0:x1, :3] * 0.55 + glint * 0.45
        self.im.paste(Image.fromarray(a.clip(0, 255).astype(np.uint8), 'RGBA'))

    def boss_pips(self, left):
        self.over.append(lambda: self._pips(left))

    def band(self, s):
        self.over.append(lambda: self._band(s))

    def _pips(self, left):
        """The last fight has nine lives, three to a phase."""
        text(self.im, 122, 8, 'FINAL BOSS', (255, 255, 255, 255), shadow=(26, 16, 36, 255))
        for i in range(9):
            x = 176 + i * 6 + (i // 3) * 3
            self.d.rectangle([x, 8, x + 4, 15], fill=(255, 90, 74, 255) if i < left else (40, 30, 60, 255), outline=(255, 255, 255, 255))

    def _band(self, s):
        w = text_width(s) + 12
        self.d.rectangle([V // 2 - w // 2, 222, V // 2 + w // 2, 236], fill=(16, 22, 30, 215))
        text(self.im, V // 2, 226, s, (255, 255, 255, 255), center=True)

    def done(self):
        self.im.alpha_composite(self.b.view(self.cam, front=True))
        self.d = ImageDraw.Draw(self.im, 'RGBA')
        for fn in self.over:
            fn()
        return self.im


def arc(x0, y0, x1, y1, lift, n):
    return [(x0 + (x1 - x0) * t, y0 + (y1 - y0) * t - 0 + lift * 4 * t * (1 - t)) for t in [i / (n - 1) for i in range(n)]]


# ------------------------------------------------------------------ stills

def crowded():
    """4-1, the first steps on the sand: a chair to hop, a castle, the hole somebody's children dug, and the dog again."""
    c = 1000
    S = Scene('noon', c, t=4.4)
    S.put(grade(T.board(('PRAIA DO', 'SOSSEGO')), 'noon'), c + 4, -2)
    S.shadow(c + 86, 24)
    S.on('chair', c + 86)
    S.shadow(c + 128, 22)
    S.on('castle', c + 128)
    S.on('bucket', c + 150, 5)
    S.pit(c + 172, 30)
    S.on('heap', c + 204, -1)
    S.shadow(c + 226, 26)
    S.put(from_atlas('caramelo-1'), c + 224, -1)
    S.pao(arc(c + 80, 16, c + 116, 16, 8, 3) + arc(c + 124, 14, c + 152, 14, 7, 3) + arc(c + 166, 20, c + 208, 20, 12, 4))
    S.hero('aloha-run', 2, c + 50, 0)
    return S.done()


def parasols():
    """4-1: a family at every table and no sand between them. The way is over the parasols, and a dive makes the next one reachable."""
    c = 2400
    S = Scene('noon', c, t=1.2)
    for k, (x, col, tab) in enumerate(((14, 'red', 'table-red'), (88, 'yellow', 'lounger'), (162, 'blue', 'table-yellow'))):
        S.shadow(c + x + 2, 46)
        S.on('parasol-' + col, c + x)
        S.on(tab, c + x - 2 + (4 if tab == 'lounger' else 0), -1)
    S.on('chair-green', c + 66, -1)
    S.on('chair-blue', c + 140, -1)
    S.on('isopor', c + 216, -1)
    S.pao(arc(c + 40, 60, c + 110, 60, 22, 5) + arc(c + 122, 70, c + 184, 70, 30, 5))
    S.item('hibiscus', c + 150, 126)
    S.hero('dive', 0, c + 108, 70)
    S.band('DIVE INTO A PARASOL: A HIGHER BOUNCE')
    return S.done()


def kiosks():
    """4-1: the second floor. Up the crates of empties, along the thatch of the coconut shack and on to the restaurant's veranda and roof."""
    c = 4200
    S = Scene('noon', c, t=7.7)
    S.top('restaurante', c + 112, HIGH)
    S.top('kiosk-coco', c + 16, LOW)
    S.top('crates-2', c - 8, 22)
    S.on('table-yellow', c + 30, -1)
    S.on('stack-red', c + 96, -1)
    S.on('table-red', c + 150, -1)
    S.put(thing('gaivota-0'), c + 150, LOW + 30)
    S.pao([(c + 2, 38), (c + 28, LOW + 14), (c + 46, LOW + 14)] + arc(c + 96, LOW + 18, c + 124, LOW + 18, 8, 3) + [(c + 140 + 16 * k, LOW + 14) for k in range(3)]
          + arc(c + 186, LOW + 30, c + 216, HIGH + 14, 10, 3))
    S.item('life', c + 232, HIGH + 20)
    S.hero('aloha-run', 4, c + 70, LOW)
    return S.done()


def evening():
    """4-2, sunset: the same things, put away for the night. Chairs stacked, the bar's lamps lit, a fire to jump, cangas to slide under."""
    c = 1500
    S = Scene('sunset', c, t=3.1)
    S.top('kiosk-bar-on', c + 44, LOW)
    S.on('fogueira-0', c + 4, -1)
    S.on('stack-white', c + 34, -1)
    S.on('crab-0', c + 138, -1)
    S.put(grade(T.burrow(), 'sunset'), c + 128, -5)
    S.on('varal', c + 164, -1)
    S.pao([(c + 16, 44), (c + 44, 58)] + [(c + 178 + 14 * k, 8) for k in range(4)] + [(c + 70 + 16 * k, LOW + 14) for k in range(3)])
    S.hero('aloha-slide', 2, c + 196, 0)
    return S.done()


def high_tide():
    """4-2: the tide is in, and the lane is under it. The same parasols stand in the water now, and what floats is a way across."""
    c = 5200
    S = Scene('sunset', c, t=6.3)
    S.pit(c + 30, 240, 'tide')
    S.put(grade(T.board(('MARÉ', 'ALTA'), 'sea'), 'sunset'), c + 2, -2)
    S.on('parasol-orange', c + 36, -8)
    S.top('boia', c + 100, 3)
    S.on('parasol-pink', c + 134, -8)
    S.top('bodyboard', c + 196, 1)
    S.top('canoa', c + 226, 12)
    S.pao(arc(c + 62, 50, c + 112, 30, 18, 4) + arc(c + 116, 30, c + 156, 50, 20, 4) + arc(c + 164, 52, c + 206, 14, 18, 4))
    S.item('hibiscus', c + 160, 120)
    S.hero('aloha-jump', 2, c + 88, 46)
    return S.done()


def boss_bite():
    """4-3, the attack: the bucket bites the lane ahead of him and leaves a hole. A mark on the sand shows where, before it does."""
    c = 3000
    S = Scene('dusk', c, t=2.0)
    S.pit(c + 4, 46, 'hole')
    im, info = the_digger('reach')
    S.put(im, c + 204 - info['seat'], -1)
    mark(S, 92, 144)
    S.hero('aloha-jump', 2, c + 40, 44)
    S.boss_pips(9)
    S.band('THE MARK SHOWS WHERE THE BUCKET WILL DIG')
    return S.done()


def boss_raise():
    """4-3, the opening begins: the bucket goes up, and a mark on the sand shows where it will come down."""
    c = 3000
    S = Scene('dusk', c, t=4.0)
    im, info = the_digger('raise')
    S.put(im, c + 186 - info['seat'], -1)
    mark(S, 186 - 60, 186 - 28)
    S.hero('aloha-run', 1, c + 44, 0)
    S.boss_pips(9)
    S.band('THE MARK SHOWS WHERE THE BUCKET LANDS')
    return S.done()


def boss_dive():
    """4-3, the opening: the bucket sticks in the sand. On to it, a jump off it, and a dive on his hard hat: the three fights before, in one."""
    c = 3000
    S = Scene('dusk', c, t=6.0)
    im, info = the_digger('stuck')
    sx, sy = S.put(im, c + 150 - info['seat'], -1)
    hl, hr, hy = info['head']
    a = grade(T.arrow(), 'noon')
    S.im.alpha_composite(a, (sx + (hl + hr) // 2 - 6, sy + hy - 16))
    S.im.alpha_composite(MJ.adorninho('dive'), (sx + (hl + hr) // 2 - 32 - 6, sy + hy - 24 - 61))
    S.boss_pips(9)
    S.band('ON TO THE BUCKET, A JUMP, AND DIVE ON HIM')
    return S.done()


def boss_breaker():
    """4-3, the hard round: it changes the bucket for the hammer, and every blow sends a wave of sand along the lane."""
    c = 3000
    S = Scene('dusk', c, t=3.0)
    im, info = excavator.make('breaker-down')
    S.put(grade(excavator.alarm(im), 'sunset'), c + 196 - info['seat'], -1)
    for k, x in enumerate((36, 96)):
        S.put(grade(excavator.ripple(k), 'sunset'), c + x, -1)
    S.hero('aloha-jump', 2, c + 52, 38)
    S.boss_pips(5)
    S.band('THE HAMMER SENDS WAVES OF SAND: JUMP THEM')
    return S.done()


SCENES = {'beach-4-1-crowded': crowded, 'beach-4-1-parasols': parasols, 'beach-4-1-kiosks': kiosks, 'beach-4-2-evening': evening,
          'beach-4-2-high-tide': high_tide, 'beach-4-3-boss-bite': boss_bite, 'beach-4-3-boss-raise': boss_raise, 'beach-4-3-boss-dive': boss_dive}
EXTRA = {'beach-4-3-boss-breaker': boss_breaker}


# ------------------------------------------------------------------ the clips

def noon_course():
    """A stretch of Phase 1, as a list of things, and the buttons that get through it."""
    S = []

    def ground(x0, x1):
        S.append(dict(x0=x0, x1=x1, h=0, name='sand'))

    def top(name, x, h, w, kind=None, x1=None):
        S.append(dict(x0=x, x1=x1 if x1 is not None else x + w, h=h, name=name, kind=kind, draw=(name, x, h)))
    ground(-200, 330)
    ground(360, 2400)
    top('crates-1', 546, 11, 20)
    top('crates-2', 584, 22, 20)
    top('kiosk-coco', 620, LOW, 84)
    S.append(dict(x0=740, x1=836, h=LOW, name='terrace'))
    top('restaurante', 740, HIGH, 156)
    S[-1].update(x0=832, x1=896)
    top('parasol-red', 916, PARASOL, 50, kind='bounce')
    top('parasol-yellow', 974, PARASOL, 50, kind='bounce')
    top('kiosk-bar', 1056, LOW, 116)
    on = [('chair', 262), ('heap', 362), ('table-yellow', 652), ('stack-red', 716), ('table-red', 770), ('lounger', 924), ('table-yellow', 972),
          ('stack-yellow', 1036), ('varal', 1250), ('table-red', 1384), ('isopor', 1500)]
    script = [(250, 'hop'), (312, 'jump'), (446, 'hop'), (520, 'hop'), (558, 'hop'), (598, 'jump'), (698, 'jump'), (800, 'jump'), (968, 'duck'),
              (1244, 'duck'), (1330, 'up'), (1342, 'sprint'), (1364, 'jump'), (1440, 'run')]
    pao = (arc(252, 16, 286, 16, 8, 3) + arc(318, 20, 372, 20, 14, 4) + [(556, 26), (594, 38)] + [(640 + 16 * k, LOW + 14) for k in range(4)]
           + arc(706, LOW + 20, 752, LOW + 20, 14, 4) + [(770 + 14 * k, LOW + 14) for k in range(2)] + arc(808, LOW + 30, 850, HIGH + 14, 12, 4)
           + [(866 + 14 * k, HIGH + 14) for k in range(2)] + arc(942, PARASOL + 30, 992, PARASOL + 30, 20, 4) + [(1010, 100), (1024, 118), (1044, 122), (1062, 100)]
           + [(1090 + 16 * k, LOW + 14) for k in range(4)] + [(1262 + 14 * k, 8) for k in range(5)] + arc(1372, 30, 1462, 30, 24, 6))
    items = [('hibiscus', 1034, 146)]
    return dict(solids=S, on=on, script=script, pao=pao, items=items, pits=[(330, 30, 'hole')], start=196, dog=(446, 34.0), gull=(880, HIGH + 34))


def tide_course():
    """A stretch of Phase 2: the tide is in, and the way is over what stands in it and floats on it."""
    S = []

    def top(name, x, h, w, kind=None):
        S.append(dict(x0=x, x1=x + w, h=h, name=name, kind=kind, draw=(name, x, h)))
    S.append(dict(x0=-200, x1=300, h=0, name='sand'))
    S.append(dict(x0=884, x1=2400, h=0, name='sand'))
    top('parasol-orange', 328, PARASOL - 8, 50, kind='bounce')
    top('boia', 408, 3, 26, kind='bounce')
    top('parasol-pink', 478, PARASOL - 8, 50, kind='bounce')
    top('bodyboard', 570, 1, 22)
    top('canoa', 648, 12, 78)
    top('deck-96', 772, 16, 96)
    script = [(292, 'jump'), (398, 'duck'), (586, 'jump'), (720, 'jump')]
    pao = (arc(300, 30, 350, 50, 16, 4) + arc(362, 60, 416, 30, 24, 4) + arc(428, 40, 500, 50, 38, 5) + arc(512, 60, 578, 16, 28, 5)
           + arc(596, 30, 656, 28, 26, 4) + [(676 + 16 * k, 26) for k in range(3)] + arc(730, 34, 790, 32, 30, 4) + [(812 + 16 * k, 30) for k in range(3)])
    items = [('hibiscus', 470, 118)]
    return dict(solids=S, on=[], script=script, pao=pao, items=items, pits=[(300, 584, 'tide')], start=150, signs=[(('MARÉ', 'ALTA'), 'sea', 236)])


def play(course, seconds, at=64, fps=20, sub=6):
    r = MJ.Runner(course['start'], course['solids'], course['script'])
    frames, got = [], set()
    cam = r.x - at
    for i in range(int(seconds * fps)):
        for _ in range(sub):
            r.step(1.0 / (fps * sub))
            for k, (x, h) in enumerate(course['pao']):
                if k not in got and abs(x - r.x) < 11 and abs(h - (r.h + 20)) < 24:
                    got.add(k)
            for k, (name, x, h) in enumerate(course['items']):
                if ('i', k) not in got and abs(x - r.x) < 13 and abs(h - (r.h + 20)) < 26:
                    got.add(('i', k))
                    r.log.append('%.2f takes the %s' % (r.t, name))
        cam += (r.x - at - cam) * min(1.0, 6.0 / fps)
        frames.append(dict(t=r.t, x=r.x, h=r.h, pose=r.pose(), cam=cam, got=set(got), hits={id_: s.get('hit') for id_, s in enumerate(r.solids)}))
    return r, frames


def draw_course(S, course, fr):
    cam, t = S.cam, fr['t']
    for x, w, kind in course['pits']:
        S.pit(x, w, kind)
    for lines, kind, x in course.get('signs', ()):
        S.put(grade(T.board(lines, kind), S.mood), x, -2)
    order = {'restaurante': 0, 'kiosk-coco': 1, 'kiosk-bar': 1}
    for k, s in sorted(enumerate(course['solids']), key=lambda q: order.get(q[1].get('name'), 2)):
        if 'draw' not in s:
            continue
        name, x, h = s['draw']
        if not (-170 < x - cam < V + 20):
            continue
        dip = 0
        hit = fr['hits'].get(k)
        if hit is not None and 0 <= t - hit < 0.16:
            dip = 3
        if s.get('name') in ('boia', 'bodyboard', 'canoa'):
            dip -= round(1.2 * math.sin(t * 2.4 + x))        # afloat
        if name.startswith('parasol') and h == PARASOL:
            S.shadow(x + 2, 46)
        S.put(thing(name, S.mood), x, h + 1 - dip, 'tl')
    for name, x in course['on']:
        if -80 < x - cam < V + 10:
            S.on(name, x, -1)
    if course.get('dog'):
        at_x, speed = course['dog']
        x = at_x + 16 + speed * (course['dog_t'] - t)
        if -40 < x - cam < V + 10:
            S.shadow(x + 2, 26)
            S.put(from_atlas('caramelo-%d' % (int(t * 9) % 4)), x, -1)
    if course.get('gull'):
        gx, gh = course['gull']
        x = gx + 120 - 60 * (t - course['gull_t'])
        if -40 < x - cam < V + 10:
            S.put(thing('gaivota-%d' % (int(t * 7) % 2), S.mood), x, gh)
    S.pao([p for k, p in enumerate(course['pao']) if k not in fr['got']])
    for k, (name, x, h) in enumerate(course['items']):
        if ('i', k) not in fr['got']:
            S.item(name, x, h + math.sin(t * 5) * 1.5)


def _frame(args):
    which, fr = args
    course = COURSES[which][0]()
    course.update(fr.get('extra', {}))
    S = Scene(COURSES[which][1], fr['cam'], t=fr['t'])
    draw_course(S, course, fr)
    tag, k = fr['pose']
    S.hero(tag, k, fr['x'], fr['h'])
    return S.done().convert('RGB')


COURSES = {'noon': (noon_course, 'noon', 13.6), 'tide': (tide_course, 'sunset', 8.6)}


def save_gif(frames, path, scale=2, colors=96):
    out = [f.convert('RGB').resize((V * scale, V * scale), Image.NEAREST) for f in frames]
    pal = out[len(out) // 2].quantize(colors=colors, method=Image.MEDIANCUT, dither=Image.NONE)
    out = [fr.quantize(palette=pal, dither=Image.NONE) for fr in out]
    out[0].save(path, save_all=True, append_images=out[1:], duration=50, loop=0, optimize=False)


def clip(which, path, check=False):
    from multiprocessing import Pool
    make, mood, seconds = COURSES[which]
    course = make()
    r, frames = play(course, seconds)
    print('\n'.join(r.log))
    extra = {}
    if course.get('dog'):                 # the dog is where the hop over it is, when he gets there
        extra['dog_t'] = next(f['t'] for f in frames if f['x'] >= course['dog'][0])
    if course.get('gull'):
        extra['gull_t'] = next(f['t'] for f in frames if f['x'] >= course['gull'][0])
    if check:
        return r.log
    for f in frames:
        f['extra'] = extra
    MJ.adorninho('dive')                  # made once, before the workers start
    with Pool(4) as pool:
        out = pool.map(_frame, [(which, f) for f in frames], chunksize=8)
    save_gif(out, path)


# ------------------------------------------------------------------ the boss fight, as a storyboard that moves

def ease(t):
    t = min(1.0, max(0.0, t))
    return t * t * (3 - 2 * t)


T_RAISE, T_SLAM = 4.1, 5.15
SEAT = 620.0                              # where the excavator stops for the opening
BITES = [1.5, 2.75]                       # when the bucket bites the lane
LEAD = 150.0                              # how far ahead of him it drives
CARRY, REACH, BITE, RAISE, STUCK = (-68, -76, -48), (-97, -58, -14), (-98, -13, 0), (-70, -128, -72), (-31, -26, 0)


def digger_x(t):
    return min(SEAT, LEAD + MJ.RUN * t)


def hole_at(tb):
    return digger_x(tb) - 128, 50


def blend(a, b, k):
    k = min(1.0, max(0.0, k))
    return tuple(a[i] + (b[i] - a[i]) * k for i in range(3))


def arm(t):
    """Where the bucket is at time t: (x, y, turn), from the middle of his head and the sand."""
    for tb in BITES:
        if tb - 0.9 <= t < tb - 0.14:
            return blend(CARRY, REACH, ease((t - tb + 0.9) / 0.5))
        if tb - 0.14 <= t < tb:
            return blend(REACH, BITE, (t - tb + 0.14) / 0.14)
        if tb <= t < tb + 0.18:
            return BITE
        if tb + 0.18 <= t < tb + 0.62:
            return blend(BITE, CARRY, ease((t - tb - 0.18) / 0.44))
    if T_RAISE <= t < T_SLAM - 0.12:
        return blend(CARRY, RAISE, ease((t - T_RAISE) / 0.45))
    if T_SLAM - 0.12 <= t < T_SLAM:
        return blend(RAISE, STUCK, (t - T_SLAM + 0.12) / 0.12)
    if t >= T_SLAM:
        return STUCK
    return CARRY


def boss_play(fps=20, sub=6):
    holes = [hole_at(tb) for tb in BITES]
    solids, x = [], -400
    for hx, hw in holes:
        solids.append(dict(x0=x, x1=hx, h=0, name='sand'))
        x = hx + hw
    solids.append(dict(x0=x, x1=4000, h=0, name='sand'))
    info = excavator.make('stuck')[1]
    c0, c1, row = info['step']
    step = dict(x0=SEAT - info['seat'] + c0, x1=SEAT - info['seat'] + c1, h=info['feet'] - row, name='the bucket')
    mid = (step['x0'] + step['x1']) / 2
    hl, hr, hy = info['head']
    head_x, head_h = SEAT - info['seat'] + (hl + hr) / 2, info['feet'] - hy
    r = MJ.Runner(0, solids, [(holes[0][0] - 9, 'jump'), (holes[1][0] - 9, 'jump'), (mid - 63, 'jump'), (mid + 2, 'jump')])
    frames, hit = [], {}
    for i in range(int(7.8 * fps)):
        for _ in range(sub):
            r.step(1.0 / (fps * sub))
            if r.t >= T_SLAM and step not in solids:
                solids.append(step)
            if hit or r.on or r.t < T_SLAM:
                continue
            if not r.dive and r.x > mid + 8 and abs(r.x - head_x) < 9 and r.h > head_h:
                r.act('duck')
                r.log.append('%.2f dives from h %.0f' % (r.t, r.h))
            if r.dive and abs(r.x - head_x) < 14 and r.h <= head_h:
                hit.update(t=r.t)
                r.h, r.vy, r.dive, r.low, r.hop, r.air = head_h, MJ.JUMP_V * 0.8, False, False, False, 0.2
                r.log.append('%.2f HIT on his hard hat, %.0f above the sand' % (r.t, head_h))
        t = r.t
        at = 54 + 56 * ease((t - 4.9) / 0.9)
        frames.append(dict(t=t, x=r.x, h=r.h, pose=r.pose(), cam=r.x - at, hit=hit.get('t')))
    return r, frames, hit


def _boss_frame(fr):
    t, cam = fr['t'], fr['cam']
    S = Scene('dusk', cam + 2600, t=t)     # somewhere along the beach
    S.cam = cam
    hp = 9 if fr['hit'] is None else 8
    for tb in BITES:                       # what the bucket has dug
        hx, hw = hole_at(tb)
        if t >= tb + 0.04:
            S.pit(hx, hw, 'hole')
        elif t >= tb - 0.9:
            mark(S, hx - cam, hx + hw - cam, t)
    m = digger_x(t)
    moving = m < SEAT
    ax, ay, deg = arm(t)
    stuck = t >= T_SLAM
    ouch = fr['hit'] is not None and t - fr['hit'] < 1.3
    bob = (1 if int(t * 9) % 2 else 0) if moving else (2 if stuck else 0)
    im, info = excavator.draw(tip=(ax, ay), deg=deg, tread=(m / 5.0) % 1.0, bob=bob + (1 if ouch else 0), stuck=stuck, ouch=ouch,
                              lamp=int(t * 5) % 2 == 0 and (T_RAISE <= t or any(tb - 0.9 <= t < tb + 0.2 for tb in BITES)))
    im = grade(im, 'sunset')
    for k in range(40):                    # its smoke, left behind as it goes
        te = k * 0.21
        a = t - te
        if 0 <= a < 1.4:
            px = digger_x(te) + info['stack'][0] - info['seat'] - 12 * a - cam
            py = G - (info['feet'] - info['stack'][1]) - 4 - 17 * a
            rad = 1.5 + 2.2 * a
            S.d.ellipse([px - rad, py - rad, px + rad, py + rad], fill=(150, 120, 160, int(120 * (1 - a / 1.4) ** 1.5)))
    shake = int(round(2 * math.sin(t * 60))) if T_SLAM <= t < T_SLAM + 0.15 else 0
    sx, sy = S.put(im, m - info['seat'], -1 + shake)
    for tb in BITES:                       # the sand it throws out
        a = t - tb
        if 0 <= a < 0.45:
            for n in range(9):
                vx, vy = (n - 4) * 16 + 30, 70 + (n * 37 % 40)
                px = hole_at(tb)[0] + 25 + vx * a - cam
                py = G - (vy * a - 260 * a * a)
                S.d.rectangle([px, py - 1, px + 1 + n % 2, py], fill=(248, 216, 144, 255))
    if T_SLAM - 0.9 <= t < T_SLAM:        # where the bucket will come down
        mark(S, SEAT - 60 - cam, SEAT - 28 - cam, t)
    elif stuck and fr['hit'] is None:
        hl, hr, hy = info['head']
        S.im.alpha_composite(T.arrow(), (sx + (hl + hr) // 2 - 6, sy + hy - 17 - int(abs(math.sin(t * 7)) * 3)))
    elif stuck:
        d = t - fr['hit']
        hl, hr, hy = info['head']
        if d < 0.5:
            for dx, dy, col in ((-16, -6, '#ffe27a'), (18, -14, '#ffffff'), (26, 8, '#ffe27a'), (-22, 10, '#ffffff')):
                MJ.star(S, sx + (hl + hr) // 2 + int(dx * (0.6 + d * 2)), sy + hy + 8 + int(dy * (0.6 + d * 2)), col)
    tag, k = fr['pose']
    S.hero(tag, k, fr['x'], fr['h'])
    S.boss_pips(hp)
    if BITES[0] - 0.9 <= t < BITES[-1] + 0.6:
        S.band('THE MARK SHOWS WHERE THE BUCKET WILL DIG')
    elif T_SLAM - 0.9 <= t < T_SLAM:
        S.band('THE MARK SHOWS WHERE THE BUCKET LANDS')
    elif t >= T_SLAM and fr['hit'] is None:
        S.band('ON TO THE BUCKET, A JUMP, AND DIVE ON HIM')
    return S.done().convert('RGB')


def clip_boss(path, check=False):
    from multiprocessing import Pool
    r, frames, hit = boss_play()
    print('\n'.join(r.log))
    if not hit:
        print('NO HIT')
    if check:
        return r.log
    MJ.adorninho('dive')
    excavator.bust()
    with Pool(4) as pool:
        out = pool.map(_boss_frame, frames, chunksize=8)
    save_gif(out, path)


# ------------------------------------------------------------------ sheets

def sheet_things():
    tr = lambda n: thing(n)   # noqa: E731
    dog = from_atlas('caramelo-1')
    pit = Image.new('RGBA', (62, 30), (0, 0, 0, 0))
    h = T.hole(30)
    pit.alpha_composite(h.crop((0, 0, h.width, 20)), (0, 10))
    pit.alpha_composite(tr('heap'), (36, 1))
    return MJ.labelled([
        ('TO STAND ON: A PALE TOP MEANS A FLOOR', [
            (tr('parasol-red'), 'GUARDA-SOL', 'A BOUNCE, HIGHER FROM A DIVE'), (tr('kiosk-coco'), 'BARRACA DE COCO', 'ITS THATCH IS THE MIDDLE FLOOR'),
            (tr('kiosk-bar'), 'BAR', 'A LONG ROOF'), (tr('barraca-acai'), 'BARRACA', 'AÇAÍ, MILHO, TAPIOCA'),
            (tr('restaurante'), 'RESTAURANTE', 'TERRACE, A WALL, THEN THE TOP FLOOR'), (tr('posto'), 'POSTO', 'TWO FLOORS'), (tr('crates-3'), 'ENGRADADOS', 'STAIRS'),
            (tr('isopor'), 'ISOPOR', 'A LOW STEP'), (tr('canoa'), 'CANOA', 'A STEP UP')]),
        ('IN THE WAY: A DARK OUTLINE MEANS IT HURTS', [
            (tr('chair'), 'CADEIRA', 'HOP'), (tr('castle'), 'CASTELO', 'HOP'), (tr('castle-big'), 'CASTELÃO', 'JUMP'), (tr('lounger'), 'ESPREGUIÇADEIRA', 'JUMP'),
            (pit, 'BURACO', 'A PIT: JUMP'), (tr('table-red'), 'MESA DE BAR', 'TOO LONG: SPRINT AND JUMP'), (tr('table-yellow'), '', ''),
            (tr('stack-red'), 'CADEIRAS', 'STACKED: JUMP LATE'), (tr('varal'), 'VARAL DE CANGAS', 'SLIDE'), (tr('boards'), 'PRANCHAS', 'A WALL: OVER THE TOP'),
            (tr('cart-0'), 'PICOLÉ', 'COMES AT HIM: JUMP'), (dog, 'CARAMELO', 'THE CITY\'S DOG: HOP'), (tr('bola-0'), 'BOLA', 'ROLLS: HOP'),
            (tr('crab-0'), 'MARIA-FARINHA', 'IN AND OUT OF ITS HOLE'), (tr('gaivota-0'), 'GAIVOTA', 'SLIDE'), (tr('coco'), 'COCO', 'FALLS ON ITS SHADOW'),
            (tr('fogueira-0'), 'FOGUEIRA', 'SUNSET ONLY: JUMP')]),
        ('PHASE 2, WHEN THE TIDE IS IN: WHAT STANDS IN THE WATER AND WHAT FLOATS ON IT', [
            (tr('bodyboard'), 'BODYBOARD', 'THE SMALLEST LANDING'), (tr('colchao'), 'COLCHÃO', 'HOLDS A MOMENT, THEN FOLDS'), (tr('boia'), 'CÂMARA DE PNEU', 'A BOUNCE'),
            (tr('deck-64'), 'TRAPICHE', 'A FLOOR ON STILTS'), (tr('parasol-pink'), 'GUARDA-SOL', 'STILL A BOUNCE')]),
        ('SIGNS, IN PORTUGUESE. THE BRANDS ARE THE GAME\'S OWN', [
            (T.board(('PRAIA DO', 'SOSSEGO')), '', ''), (T.board(('MARÉ', 'ALTA'), 'sea'), '', ''), (T.board(('OBRAS', 'HORA EXTRA'), 'warn'), '', ''),
            (T.board(('ALUGA-SE', 'CADEIRA')), '', ''), (tr('bucket'), 'BALDINHO', 'HURTS NOBODY')]),
    ], width=660, bg=(214, 170, 110, 255))


def sheet_boss():
    def c(pose):
        im = excavator.make(pose)[0]
        return im.crop(im.getbbox())

    def m(pose):
        im = excavator.mini(pose)[0]
        return im.crop(im.getbbox())
    dashes = Image.new('RGBA', (50, 8), (0, 0, 0, 0))
    d = ImageDraw.Draw(dashes)
    for x in range(0, 50, 9):
        d.rectangle([x, 3, x + 5, 4], fill=(255, 242, 122, 255))
        d.rectangle([x, 5, x + 5, 5], fill=(60, 36, 20, 150))
    pit = T.hole(46)
    pit = pit.crop((0, 0, pit.width, 20))
    return MJ.labelled([
        ('THE FINAL BOSS, NINE LIVES. PHASE 1: THE COMPANY\'S EXCAVATOR DRIVES AHEAD OF HIM WITH ITS HOUSE TURNED ROUND', [
            (c('drive0'), 'DRIVING', 'TWO FRAMES, THE TRACKS TURN'), (c('drive1'), '', '')]),
        ('THE ATTACK: THE BUCKET BITES THE LANE AND LEAVES A HOLE', [
            (dashes, 'THE MARK', '0.9 S OF WARNING'), (c('reach'), 'THE BUCKET COMES OVER', ''), (c('bite'), 'IT BITES', ''), (pit, 'A HOLE STAYS', 'JUMP')]),
        ('THE OPENING, IN PHASES 1 AND 2: THE ONLY MOMENT HE CAN BE HIT', [
            (c('raise'), 'THE BUCKET GOES UP', 'A MARK SHOWS WHERE IT LANDS'), (c('stuck'), 'IT STICKS', 'ITS PALE BACK IS A STEP'), (c('hit'), 'HIT', 'A DIVE ON HIS HARD HAT')]),
        ('PHASE 2, WHEN THREE LIVES ARE GONE: IT BREAKS DOWN. IT BLINKS RED, WORKS TWICE AS FAST AND CHANGES TOOL', [
            (c('breaker-up'), 'O ROMPEDOR', 'A HAMMER ON THE ARM'), (excavator.alarm(c('breaker-down')), 'EVERY BLOW', 'SENDS A WAVE OF SAND'),
            (excavator.ripple(0), 'THE WAVE', 'HOP'), (excavator.ripple(1), '', '')]),
        ('PHASE 3, WHEN SIX ARE GONE: A SMALL ONE DRIVES OUT OF THE BIG ONE, IN HIS OWN LANE, BOTH WAYS', [
            (m('run0'), 'IT CHARGES', 'JUMP IT'), (m('spin'), 'ARM OUT, IT SPINS', 'SLIDE'), (m('sweep'), 'ARM DOWN', 'JUMP'),
            (m('stall'), 'IT STALLS', 'ITS BUCKET IS THE STEP'), (m('hit'), 'HIT', '')]),
    ], width=700, bg=(196, 150, 110, 255))


def sheet_life():
    A = beach.actor_sprite
    kt = Image.new('RGBA', (50, 44), (0, 0, 0, 0))
    kt.alpha_composite(A('wing-0'), (20, 0))
    kt.alpha_composite(A('kite-0'), (0, 26))
    d = ImageDraw.Draw(kt)
    d.line([(17, 33), (24, 13)], fill=(255, 255, 255, 200))
    d.line([(17, 33), (46, 13)], fill=(255, 255, 255, 200))
    pl = Image.new('RGBA', (200, 16), (0, 0, 0, 0))
    b = beach.banner(BANNER)
    pl.alpha_composite(beach.plane().transpose(Image.FLIP_LEFT_RIGHT), (0, 1))
    pl.alpha_composite(b, (26, 1))
    G_ = lambda k, n: beach.group(k, n)   # noqa: E731
    return MJ.labelled([
        ('ON THE WATER', [
            (A('sail-0'), 'VELEIRO', ''), (A('traineira-0'), 'TRAINEIRA', 'FISHING BOAT'), (A('schooner'), 'ESCUNA', 'ROUND THE ISLANDS'), (A('jetski'), 'JET SKI', ''),
            (A('banana'), 'BANANA BOAT', 'TOWED'), (A('launch'), '', ''), (A('sup-0'), 'STAND UP', ''), (A('sit-0'), 'SURFERS', 'WAITING'), (A('ride-1'), '', 'AND RIDING A WAVE'),
            (A('swim-0'), 'BATHERS', ''), (A('swim-1', 1), '', ''), (A('swim-2'), '', ''), (A('swim-3'), '', ''), (kt, 'KITESURF', '')]),
        ('IN THE AIR', [(pl, 'THE BOSS HAS NOT GIVEN UP', 'A BANNER AEROPLANE, AS ON EVERY BEACH IN SUMMER'), (beach.pipa(0), 'PIPAS', ''), (beach.pipa(2), '', ''), (beach.gull(0), 'GAIVOTAS', '')]),
        ('ON THE SAND BEHIND HIM, PALER THAN ANYTHING IN HIS WAY', [
            (G_('parasol', 1), 'FAMILIES', ''), (G_('parasol', 4), '', ''), (G_('towel', 2), '', ''), (G_('kids', 1), 'A CASTLE GOING UP', ''), (G_('volei', 1), 'FUTEVÔLEI', ''),
            (G_('vendor', 1), 'PICOLÉ', ''), (G_('floats', 2), 'BOIAS', 'THE WALKING SHOP'), (G_('surfer', 1), '', ''), (G_('walkers', 3), '', ''), (G_('posto', 1), 'SALVA-VIDAS', ''),
            (G_('boards', 1), 'PRANCHAS', '')]),
        ('AT THE LAST LIGHT, BEHIND THE BOSS. AT SUNSET THE SAND BEHIND THE HIGH TIDE IS EMPTY', [(G_('closed', 1), 'PACKED UP', ''), (G_('couple', 2), 'WATCHING IT GO DOWN', ''), (G_('violao', 1), 'LUAU', '')]),
    ], width=640, bg=(60, 150, 190, 255))


def sheet_scenery():
    """The three lights, four views along each."""
    rows = []
    for mood, title in (('noon', 'PHASE 4-1, MIDDAY: A VERY BLUE SKY, A FEW CLOUDS, A FULL BEACH AND A BUSY SEA'),
                        ('sunset', 'PHASE 4-2, SUNSET: THE SAME BEACH. THE TIDE IS IN AND THE SEA IS EMPTY, SO THE WATER IN HIS LANE IS PART OF IT'),
                        ('dusk', 'PHASE 4-3, THE BOSS: THE LAST LIGHT')):
        b = the_beach(mood)
        strip = Image.new('RGBA', (4 * (V + 3) - 3, V + 26), (10, 10, 14, 255))
        text(strip, 4, 4, title, (255, 226, 122, 255))
        for k in range(4):
            cam = 300 + k * 1700
            v = b.view(cam, t=1.3 + k * 2.3)
            v.alpha_composite(b.view(cam, front=True))
            strip.alpha_composite(v, (k * (V + 3), 13))
        rows.append(strip)
    out = Image.new('RGBA', (rows[0].width, sum(r.height for r in rows)), (10, 10, 14, 255))
    y = 0
    for r in rows:
        out.alpha_composite(r, (0, y))
        y += r.height
    return out


def big(im, k):
    return im.resize((im.width * k, im.height * k), Image.NEAREST)


if __name__ == '__main__':
    out = sys.argv[1]
    only = sys.argv[2:]
    os.makedirs(out, exist_ok=True)
    if not only or 'stills' in only:
        made = {}
        for name, fn in SCENES.items():
            made[name] = fn()
            made[name].save(os.path.join(out, name + '.png'))
            print(name)
        for name, fn in EXTRA.items():
            fn().save(os.path.join(out, name + '.png'))
            print(name)
        gap = 6
        board = Image.new('RGBA', (4 * (V + gap) + gap, 2 * (V + gap) + gap), (12, 12, 16, 255))
        for i, im in enumerate(made.values()):
            board.alpha_composite(im, (gap + (i % 4) * (V + gap), gap + (i // 4) * (V + gap)))
        big(board, 3).save(os.path.join(out, 'beach-closeup.png'))
    if not only or 'sheets' in only:
        big(sheet_things(), 3).save(os.path.join(out, 'beach-things.png'))
        big(sheet_boss(), 3).save(os.path.join(out, 'beach-boss.png'))
        big(sheet_life(), 3).save(os.path.join(out, 'beach-life.png'))
        big(sheet_scenery(), 2).save(os.path.join(out, 'beach-scenery.png'))
    if 'clip-noon' in only:
        clip('noon', os.path.join(out, 'beach-midday.gif'))
    if 'clip-tide' in only:
        clip('tide', os.path.join(out, 'beach-high-tide.gif'))
    if 'clip-boss' in only:
        clip_boss(os.path.join(out, 'beach-boss-round.gif'))
    if 'check' in only:
        clip('noon', None, check=True)
        clip('tide', None, check=True)
        clip_boss(None, check=True)

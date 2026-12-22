"""Mockups of Scenario 4 for review: what the beach will look like in play.

    python3 tools/art/mock_beach.py OUT_DIR [stills] [sheets] [clip-noon] [clip-tide] [clip-boss] [check]

Writes 240 by 240 pictures of moments in the two phases and with the boss, sheets of the
scenery, of what is on the sand and of the crab, and three short clips. Nothing here is
used by the game: it puts the pieces of beach.py, beach_things.py and crab.py together the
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

from PIL import Image, ImageDraw

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, HERE)
import beach  # noqa: E402
import beach_things as T  # noqa: E402
import crab  # noqa: E402
import mock_jungle as MJ  # noqa: E402
from beach import FLOOR_Y, GROUND as G, V, grade  # noqa: E402
from paint import C, text, text_width  # noqa: E402

ROOT = os.path.dirname(os.path.dirname(HERE))
SPR = os.path.join(ROOT, 'public', 'assets', 'sprites')
LOW, HIGH = 44, 88
PARASOL = 43          # the row of a parasol's top, above the sand
BANNER = 'VOLTE AO TRABALHO, ADORNINHO!'

_beaches, _things, _crabs, _atlas = {}, {}, {}, {}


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


def the_crab(pose, mood='dusk'):
    key = (pose, mood)
    if key not in _crabs:
        im, info = crab.make(pose)
        _crabs[key] = (grade(im, 'sunset' if mood == 'dusk' else mood), info)   # a shade lighter than the dusk: it has to stand out
    return _crabs[key]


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
            sx = int(round(x - self.cam))
            if sx - 26 >= V or sx + w + 26 <= 0:
                return
            sh = beach.SHORE[self.mood]
            near = C(self.b.p['sea'][-1][1])          # the sea has taken the sand behind the lane as well
            for yy in range(sh, FLOOR_Y + 4):
                k = (yy - sh) / (FLOOR_Y + 4 - sh)
                col = tuple(int(near[i] * (1 - 0.25 * k) + C(self.b.p['wash'][0])[i] * 0.25 * k) for i in range(3)) + (255,)
                bay = int(round(26 * (1 - k) ** 1.6))    # the tongue of the tide is wider toward the sea
                a, b = max(0, sx - bay), min(V, sx + w + bay)
                if b > a:
                    self.d.rectangle([a, yy, b, yy], fill=col)
                    for e in (sx - bay, sx + w + bay):
                        if 0 <= e < V and yy < FLOOR_Y:
                            self.d.point((e, yy), fill=C(self.b.p['foam'][0]))
            for n in range(40):
                gx, gy = sx + int(beach.hash01(n, 5) * w), sh + 2 + int(beach.hash01(n, 6) * (FLOOR_Y - sh))
                if beach.hash01(n, int(self.t * 3)) > 0.3:
                    self.d.rectangle([gx, gy, gx + 3 + n % 5, gy], fill=C(self.b.p['foam'][0], 190))
            im = T.tide(w, self.mood)
            self.im.alpha_composite(im.crop((0, 0, w, V - FLOOR_Y - 4)), (int(round(x - self.cam)), FLOOR_Y + 4))
            foam = C(self.b.p['foam'][0])
            for k in range(0, w, 2):           # the water moves against whatever stands in it
                y = FLOOR_Y + 4 + int(round(0.8 + 0.8 * math.sin(k / 7.0 + self.t * 3)))
                self.d.rectangle([sx + k, y, sx + k + 1, y], fill=foam)

    def boss_pips(self, left):
        self.over.append(lambda: self._pips(left))

    def band(self, s):
        self.over.append(lambda: self._band(s))

    def _pips(self, left):
        text(self.im, 170, 8, 'BOSS', (255, 255, 255, 255), shadow=(26, 16, 36, 255))
        for i in range(3):
            x = 200 + i * 11
            self.d.rectangle([x, 8, x + 8, 15], fill=(255, 90, 74, 255) if i < left else (40, 30, 60, 255), outline=(255, 255, 255, 255))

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


def boss_toca():
    """4-3, the attack: it goes under the sand, and its claws come up where the sand cracks. Be somewhere else, or up."""
    c = 3000
    S = Scene('dusk', c, t=2.0)
    S.on('parasol-red', c + 112, 0)
    im, info = the_crab('dig')
    S.put(im, c + 208 - info['seat'], -1)
    for k, x in enumerate((30, 74, 150)):
        if k == 0:
            S.put(grade(crab.erupt(0), 'dusk'), c + x - 17, -3)
        else:
            S.put(grade(crab.crack(k % 2), 'dusk'), c + x - 17, -4)
    S.hero('aloha-jump', 2, c + 110, 62)
    S.boss_pips(3)
    S.band('THE SAND CRACKS WHERE A CLAW COMES UP')
    return S.done()


def boss_raise():
    """4-3, the opening begins: the big claw goes up, and a mark on the sand shows where it will come down."""
    c = 3000
    S = Scene('dusk', c, t=4.0)
    im, info = the_crab('raise')
    S.put(im, c + 176 - info['seat'], -1)
    for k in range(5):
        S.d.line([(88 + k * 9, G + 3), (93 + k * 9, G + 3)], fill=(255, 242, 122, 255))
    S.hero('aloha-run', 1, c + 44, 0)
    S.boss_pips(3)
    S.band('THE MARK SHOWS WHERE THE CLAW LANDS')
    return S.done()


def boss_dive():
    """4-3, the opening: the claw sticks in the sand. On to it, a jump off it, and a dive on him: the three fights before, in one."""
    c = 3000
    S = Scene('dusk', c, t=6.0)
    im, info = the_crab('slam')
    sx, sy = S.put(im, c + 176 - info['seat'], -1)
    hl, hr, hy = info['head']
    a = grade(T.arrow(), 'noon')
    S.im.alpha_composite(a, (sx + (hl + hr) // 2 - 6, sy + hy - 16))
    S.im.alpha_composite(MJ.adorninho('dive'), (sx + (hl + hr) // 2 - 32 - 6, sy + hy - 24 - 61))
    S.boss_pips(3)
    S.band('ON TO THE CLAW, A JUMP, AND DIVE ON HIM')
    return S.done()


SCENES = {'beach-4-1-crowded': crowded, 'beach-4-1-parasols': parasols, 'beach-4-1-kiosks': kiosks, 'beach-4-2-evening': evening,
          'beach-4-2-high-tide': high_tide, 'beach-4-3-boss-toca': boss_toca, 'beach-4-3-boss-raise': boss_raise, 'beach-4-3-boss-dive': boss_dive}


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


T_DIG, T_UP, T_RAISE, T_SLAM = 0.5, 3.7, 4.3, 5.15
SEAT = 601.0                              # where the crab comes up for the opening, and stays
CRACKS = [(200, 1.1, 2.0), (330, 2.2, 3.1), (362, 2.3, 3.2)]      # where, when the sand cracks, when the claw comes up


def boss_play(fps=20, sub=6):
    solids = [dict(x0=-400, x1=4000, h=0, name='sand'), dict(x0=300, x1=350, h=PARASOL, name='parasol', kind='bounce', draw=('parasol-red', 300, PARASOL))]
    info = crab.make('slam')[1]
    c0, c1, row = info['claw']
    claw = dict(x0=SEAT - info['seat'] + c0, x1=SEAT - info['seat'] + c1, h=info['feet'] - row, name='the claw')
    mid = (claw['x0'] + claw['x1']) / 2
    hl, hr, hy = info['head']
    head_x, head_h = SEAT - info['seat'] + (hl + hr) / 2, info['feet'] - hy
    r = MJ.Runner(0, solids, [(178, 'jump'), (262, 'jump'), (mid - 63, 'jump'), (mid + 2, 'jump')])
    frames, hit = [], {}
    for i in range(int(7.6 * fps)):
        for _ in range(sub):
            r.step(1.0 / (fps * sub))
            if r.t >= T_SLAM and claw not in solids:
                solids.append(claw)
            if hit or r.on or r.t < T_SLAM:
                continue
            if not r.dive and r.x > mid + 8 and abs(r.x - head_x) < 9 and r.h > head_h:
                r.act('duck')
                r.log.append('%.2f dives from h %.0f' % (r.t, r.h))
            if r.dive and abs(r.x - head_x) < 14 and r.h <= head_h:
                hit.update(t=r.t)
                r.h, r.vy, r.dive, r.low, r.hop, r.air = head_h, MJ.JUMP_V * 0.8, False, False, False, 0.2
                r.log.append('%.2f HIT on his head, %.0f above the sand' % (r.t, head_h))
        t = r.t
        at = 70 - 40 * ease((t - 3.4) / 0.9) + 80 * ease((t - 5.0) / 1.0)
        frames.append(dict(t=t, x=r.x, h=r.h, pose=r.pose(), cam=r.x - at, hit=hit.get('t'), bounce=solids[1].get('hit')))
    return r, frames, hit


def _boss_frame(fr):
    t, cam = fr['t'], fr['cam']
    S = Scene('dusk', cam + 2600, t=t)     # somewhere along the beach
    S.cam = cam
    dip = 3 if fr['bounce'] is not None and 0 <= t - fr['bounce'] < 0.16 else 0
    S.shadow(302, 46)
    S.put(thing('parasol-red', 'dusk'), 300, PARASOL + 1 - dip, 'tl')
    hp = 3 if fr['hit'] is None else 2
    # the crab
    if t < T_DIG:
        im, info = the_crab('walk%d' % (int(t * 8) % 2))
        S.put(im, cam + 196 - info['seat'], -1)
    elif t < T_DIG + 0.7:                  # it goes under
        im, info = the_crab('dig')
        k = (t - T_DIG) / 0.7
        S.put(im, cam + 196 - info['seat'], -1 - int(40 * ease(k)))
    elif t >= T_UP:
        if t < T_RAISE:
            im, info = the_crab('dig')
            S.put(im, SEAT - info['seat'], -1 - int(40 * (1 - ease((t - T_UP) / (T_RAISE - T_UP)))))
        else:
            pose = 'raise' if t < T_SLAM else ('hit' if fr['hit'] is not None and t - fr['hit'] < 1.2 else 'slam')
            im, info = the_crab(pose)
            shake = int(round(2 * math.sin(t * 60))) if T_SLAM <= t < T_SLAM + 0.15 else 0
            sx, sy = S.put(im, SEAT - info['seat'], -1 + shake)
            if t < T_SLAM:                 # where the claw will come down
                c0, c1, row = crab.make('slam')[1]['claw']
                x0 = int(SEAT - info['seat'] + c0 - cam)
                if int(t * 10) % 5 < 4:
                    for q in range(4):
                        S.d.line([(x0 - 6 + q * 9, G + 3), (x0 - 1 + q * 9, G + 3)], fill=(255, 242, 122, 255))
            elif fr['hit'] is None:
                hl, hr, hy = info['head']
                S.im.alpha_composite(T.arrow(), (sx + (hl + hr) // 2 - 6, sy + hy - 17 - int(abs(math.sin(t * 7)) * 3)))
            else:
                d = t - fr['hit']
                hl, hr, hy = info['head']
                if d < 0.5:
                    for dx, dy, col in ((-16, -6, '#ffe27a'), (18, -14, '#ffffff'), (26, 8, '#ffe27a'), (-22, 10, '#ffffff')):
                        MJ.star(S, sx + (hl + hr) // 2 + int(dx * (0.6 + d * 2)), sy + hy + 8 + int(dy * (0.6 + d * 2)), col)
    # the claws from below
    for x, t0, t1 in CRACKS:
        if t0 <= t < t1:
            S.put(grade(crab.crack(int(t * 5) % 2), 'sunset'), x - 17, -4)
        elif t1 <= t < t1 + 0.75:
            k = min(1.0, (t - t1) / 0.12) if t < t1 + 0.55 else 1 - (t - t1 - 0.55) / 0.2
            S.put(grade(crab.erupt(0 if t < t1 + 0.25 else 1), 'sunset'), x - 17, -3 - int(30 * (1 - k)) - 14)
    tag, k = fr['pose']
    S.hero(tag, k, fr['x'], fr['h'])
    S.boss_pips(hp)
    if T_DIG <= t < 3.7:
        S.band('THE SAND CRACKS WHERE A CLAW COMES UP')
    elif T_RAISE <= t < T_SLAM:
        S.band('THE MARK SHOWS WHERE THE CLAW LANDS')
    elif t >= T_SLAM and fr['hit'] is None:
        S.band('ON TO THE CLAW, A JUMP, AND DIVE ON HIM')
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
    for pose in crab.POSES:
        crab.bust()
        break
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
            (T.board(('PRAIA DO', 'SOSSEGO')), '', ''), (T.board(('MARÉ', 'ALTA'), 'sea'), '', ''), (T.board(('CUIDADO', 'CARANGUEJO'), 'warn'), '', ''),
            (T.board(('ALUGA-SE', 'CADEIRA')), '', ''), (tr('bucket'), 'BALDINHO', 'HURTS NOBODY')]),
    ], width=660, bg=(214, 170, 110, 255))


def sheet_boss():
    def c(pose):
        im = crab.make(pose)[0]
        return im.crop(im.getbbox())
    return MJ.labelled([
        ('THE BOSS ON THE GUAIAMUM, THE BLUE LAND CRAB. IT WALKS SIDEWAYS, SO IT IS SEEN FROM THE FRONT', [
            (c('walk0'), 'WALKING', 'TWO FRAMES'), (c('walk1'), '', ''), (c('dig'), 'A TOCA', 'IT GOES UNDER THE SAND')]),
        ('THE ATTACK COMES FROM BELOW, AND SHOWS ITSELF FIRST', [
            (crab.crack(0), 'THE SAND CRACKS', '0.9 S OF WARNING'), (crab.crack(1), '', ''), (crab.erupt(0), 'A CLAW COMES UP', 'OPEN'), (crab.erupt(1), '', 'AND SHUT')]),
        ('THE OPENING: THE ONLY MOMENT HE CAN BE HIT', [
            (c('raise'), 'THE BIG CLAW GOES UP', 'A MARK SHOWS WHERE IT LANDS'), (c('slam'), 'IT STICKS', 'ITS PALE TOP IS A STEP'), (c('hit'), 'HIT', 'A DIVE ON HIM')]),
    ], width=640, bg=(196, 150, 110, 255))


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
        ('AT SUNSET', [(G_('closed', 1), 'PACKED UP', ''), (G_('couple', 2), 'WATCHING IT GO DOWN', ''), (G_('violao', 1), 'LUAU', '')]),
    ], width=640, bg=(60, 150, 190, 255))


def sheet_scenery():
    """The three lights, four views along each."""
    rows = []
    for mood, title in (('noon', 'PHASE 4-1, MIDDAY: A VERY BLUE SKY, A FEW CLOUDS, A FULL BEACH AND A BUSY SEA'),
                        ('sunset', 'PHASE 4-2, SUNSET: THE SAME BEACH. THE TIDE IS IN, THE SEA IS NEARLY EMPTY, THE LAMPS COME ON'),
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

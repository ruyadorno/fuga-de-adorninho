"""Mockups of Scenario 3 for review: what the jungle will look like in play.

    python3 tools/art/mock_jungle.py OUT_DIR [stills] [sheets] [clip-combos] [clip-boss] [check]

Writes 240 by 240 pictures of moments in the two phases and with the boss, sheets of the
scenery, of what is in the forest and of the jaguar's animation, and two short clips.
Nothing here is used by the game: it puts the pieces of jungle.py, jungle_things.py and
jaguar.py together the way the game will.

The clips are played by a small model of the real rules (src/game/player.ts and
src/tuning.ts): the same run speed, the same jump, the same fast fall when Duck is pressed
in the air. Three things in it are new and are proposals of the plan: a hammock that throws
him higher when he dives into it, a vine he grabs in the air and lets go of with Jump, and
a rotten bough that a dive goes through.
"""
import json
import math
import os
import sys

import numpy as np
from PIL import Image, ImageDraw

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, HERE)
import jungle  # noqa: E402
import jungle_things as T  # noqa: E402
from paint import C, Painter, pixels, pop, text, text_width  # noqa: E402

ROOT = os.path.dirname(os.path.dirname(HERE))
SPR = os.path.join(ROOT, 'public', 'assets', 'sprites')
CACHE = os.path.join(HERE, '.cache', 'jaguar')
V = 240
G = jungle.GROUND          # the row his feet touch
LOW, HIGH = 44, 88         # the two floors of boughs above the trail

# The game's own numbers (src/tuning.ts).
RUN, SPRINT, ACCEL, DECEL = 96.0, 152.0, 420.0, 260.0
JUMP_H, HOP_H, RISE, FALL_SCALE, FAST_FALL, MAX_FALL, MIN_TIME = 56.0, 24.0, 0.42, 1.55, 380.0, 420.0, 0.07
GRAV = 2 * JUMP_H / RISE ** 2
JUMP_V = GRAV * RISE
_early = JUMP_V * MIN_TIME - 0.5 * GRAV * MIN_TIME ** 2
CUT_V = math.sqrt(2 * GRAV * max(0.0, HOP_H - _early))
# Proposed for this act.
BOUNCE, DIVE_BOUNCE = 1.0, 1.5     # a hammock throws him as high as a jump, and half as high again after a dive
HANDS = 30                         # his hands on a vine are this far above his feet

# Three poses he does not have yet, proposed for this act. Arms are given as shoulder, elbow, hand.
NEW_POSES = {
    'dive': dict(pitch=-5, root=(0, 14.6), head_tilt=-0.12, near_foot=(1.2, 3.0, -72), far_foot=(-1.6, 4.2, -78), face='grit',
                 near_arm=[(0.2, 23, 5.9), (-3.0, 27.0, 10.5), (-5.5, 32.0, 11.5)], far_arm=[(0.2, 23, -5.9), (-3.0, 27.0, -10.5), (-5.5, 32.0, -11.5)]),
    'swing-back': dict(pitch=-22, root=(0, 13.8), head_tilt=0.10, near_foot=(-7.0, 4.6, -58), far_foot=(-3.5, 3.4, -44),
                       near_arm=[(0.2, 23, 5.9), (5.0, 27.0, 9.8), (9.0, 32.0, 8.6)], far_arm=[(0.2, 23, -5.9), (5.0, 27.0, -9.8), (9.0, 32.0, -8.6)]),
    'swing-fwd': dict(pitch=14, root=(0, 13.8), head_tilt=0.0, near_foot=(9.0, 6.2, 24), far_foot=(6.0, 4.4, 8),
                      near_arm=[(0.2, 23, 5.9), (4.0, 27.5, 9.8), (5.5, 33.0, 8.6)], far_arm=[(0.2, 23, -5.9), (4.0, 27.5, -9.8), (5.5, 33.0, -8.6)]),
}

_sheet = {}
_made = {}


def adorninho(tag, k=0):
    if tag in ('dive', 'swing-back', 'swing-fwd'):
        if tag not in _made:
            path = os.path.join(CACHE, 'adorninho-%s.png' % tag)
            if not os.path.exists(path):
                import adorninho as A
                os.makedirs(CACHE, exist_ok=True)
                A.sprite('aloha', NEW_POSES[tag]).save(path)
            _made[tag] = Image.open(path).convert('RGBA')
        return _made[tag]
    if not _sheet:
        with open(os.path.join(SPR, 'adorninho.json')) as f:
            _sheet['meta'] = json.load(f)
        _sheet['im'] = Image.open(os.path.join(SPR, 'adorninho.png')).convert('RGBA')
    meta = _sheet['meta']
    t = next(t for t in meta['meta']['frameTags'] if t['name'] == tag)
    fr = meta['frames'][t['from'] + k % (t['to'] - t['from'] + 1)]['frame']
    return _sheet['im'].crop((fr['x'], fr['y'], fr['x'] + fr['w'], fr['y'] + fr['h']))


def pickup(name):
    if name not in _made:
        _made[name] = Image.open(os.path.join(SPR, name + '.png')).convert('RGBA')
    return _made[name]


def jag(what):
    """A frame of the boss on the jaguar, rendered by jaguar.py into the cache: (image, info)."""
    if what not in _made:
        base = os.path.join(CACHE, what.replace('+', '-'))
        if not os.path.exists(base + '.png'):
            import jaguar
            im, info = jaguar.make(what)
            os.makedirs(CACHE, exist_ok=True)
            im.save(base + '.png')
            with open(base + '.json', 'w') as f:
                json.dump(info, f)
        with open(base + '.json') as f:
            info = json.load(f)
        _made[what] = (pop(Image.open(base + '.png').convert('RGBA')), info)
    return _made[what]


_things = {}


def thing(name, *a):
    key = (name,) + a
    if key not in _things:
        fn = T.ALL.get(name) or getattr(T, name)
        _things[key] = fn(*a)
    return _things[key]


def arc(x0, y0, x1, y1, lift, n):
    return [(x0 + (x1 - x0) * t, y0 + (y1 - y0) * t - lift * 4 * t * (1 - t)) for t in [i / (n - 1) for i in range(n)]]


_kit = []


def forest(phase, cache={}):
    if phase not in cache:
        if not _kit:
            _kit.append(jungle.Kit())
        cache[phase] = jungle.Forest(phase, _kit[0])
    return cache[phase]


class Scene:
    """One picture. Things are placed by world x and by height above the trail."""

    def __init__(self, phase, cam, t=0.0):
        self.f = forest(phase)
        self.cam = cam
        self.im = self.f.view(cam, t)
        self.d = ImageDraw.Draw(self.im, 'RGBA')
        self.over = []

    def put(self, im, x, h, anchor='bl'):
        """x is world x of the picture's left edge, h the height of its bottom ('bl') or its top ('tl') above the trail."""
        sx = int(round(x - self.cam))
        sy = int(round(G - h - (im.height if anchor == 'bl' else 0)))
        self.im.alpha_composite(im, (sx, sy))
        return sx, sy

    def top(self, name, x, h, *a):
        """Something to stand on, by the height of the row he stands on."""
        im = thing(name, *a)
        return self.put(im, x, h + 1, 'tl')

    def hang(self, im, x, h):
        """Something hanging from a height."""
        return self.put(im, x, h, 'tl')

    def shadow(self, x, w, h=0):
        sx = int(x - self.cam)
        self.d.ellipse([sx, G - h - 2, sx + w, G - h + 3], fill=(10, 20, 20, 90))

    def hero(self, tag, k, x, h):
        self.im.alpha_composite(adorninho(tag, k), (int(round(x - self.cam)) - 32, int(round(G - h)) - 61))

    def pao(self, pts):
        p = pickup('pao')
        for x, h in pts:
            self.im.alpha_composite(p, (int(round(x - self.cam)) - 6, int(round(G - h)) - 6))

    def item(self, name, x, h):
        p = pickup(name)
        self.im.alpha_composite(p, (int(round(x - self.cam)) - p.width // 2, int(round(G - h)) - p.height // 2))

    def river(self, x, w):
        r = T.river(w)
        self.im.alpha_composite(r.crop((0, 0, w, V - jungle.FLOOR_Y - 4)), (int(round(x - self.cam)), jungle.FLOOR_Y + 4))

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
        self.d.rectangle([V // 2 - w // 2, 22, V // 2 + w // 2, 36], fill=(16, 22, 30, 200))
        text(self.im, V // 2, 26, s, (255, 255, 255, 255), center=True)

    def done(self):
        self.im.alpha_composite(self.f.view(self.cam, front=True))
        self.d = ImageDraw.Draw(self.im, 'RGBA')
        for fn in self.over:
            fn()
        return self.im


def rod(S, jx, jy, info, to=None, slack=0.0):
    """The boss's fishing rod and the steak on its line. (jx, jy): where the jaguar's picture is on the screen. to: where the steak is, on the screen."""
    hx, hy = jx + info['hand'][0], jy + info['hand'][1]
    tip = (hx + 26, hy - 20)
    S.d.line([(hx - 3, hy + 3), tip], fill=(60, 36, 20, 255), width=2)
    S.d.line([(hx - 3, hy + 2), (tip[0], tip[1] - 1)], fill=(216, 168, 96, 255), width=1)
    st = T.steak()
    if to is None:
        to = (jx + info['nose'][0] + 12, jy + info['nose'][1] - 4)
    mid = ((tip[0] + to[0]) / 2, (tip[1] + to[1]) / 2 + slack)
    pts = []
    for k in range(13):
        t = k / 12
        x = (1 - t) ** 2 * tip[0] + 2 * t * (1 - t) * mid[0] + t * t * to[0]
        y = (1 - t) ** 2 * tip[1] + 2 * t * (1 - t) * mid[1] + t * t * to[1]
        pts.append((x, y))
    S.d.line(pts, fill=(240, 244, 255, 230), width=1)
    S.im.alpha_composite(st, (int(to[0]) - 7, int(to[1])))


def place_jag(S, what, x, h):
    """The boss and jaguar with the seat at world x and her feet at height h. Returns where the picture went, and its info."""
    im, info = jag(what)
    sx, sy = int(round(x - S.cam)) - info['seat'], int(round(G - h)) - info['feet']
    S.im.alpha_composite(im, (sx, sy))
    return sx, sy, info


# ------------------------------------------------------------------ stills

def trail_start():
    """3-1, the first steps: the highway still beside him, open country, the first roots and the first bough."""
    S = Scene('3-1', 250, t=5.5)
    b = T.board(('TRILHA', 'DA ONÇA'))
    S.put(b, 262, -2)
    for x in (392, 452):
        S.shadow(x + 2, 22)
        S.put(thing('root'), x, -1)
    S.top('branch-80', 400, LOW)
    S.pao(arc(366, 22, 398, 22, 9, 3) + [(412 + k * 16, LOW + 12) for k in range(4)])
    S.put(thing('toucan'), 446, LOW + 1)
    S.hero('aloha-run', 2, 322, 0)
    return S.done()


def forest_closes():
    """3-1, further in: the forest closing over him. Up the fungus to the high bough, and a dive into the hammock."""
    cam = 0.66 * jungle.LENGTH
    S = Scene('3-1', cam, t=3)
    for k, (x, h) in enumerate(((84, 14), (110, 29))):
        S.top('fungus', cam + x, h)
    S.top('branch-80', cam + 78, LOW)
    S.top('branch-48', cam + 8, HIGH)
    S.put(thing('mico'), cam + 14, HIGH + 1)
    S.item('hibiscus', cam + 44, HIGH + 14)
    S.top('hammock', cam + 158, 26)
    S.hang(thing('hanging-snake'), cam + 214, HIGH - 20)
    S.top('branch-48', cam + 196, HIGH)
    S.item('life', cam + 222, HIGH + 40)
    S.pao([(cam + 150, 84), (cam + 164, 66), (cam + 176, 46), (cam + 186, 26)])
    for k, (dx, dh) in enumerate(((204, 60), (211, 86), (217, 108))):
        S.im.alpha_composite(T.morpho(k % 2), (int(dx) - 4, int(G - dh)))
    S.hero('dive', 0, cam + 160, 58)
    S.band('DUCK IN THE AIR: DIVE')
    return S.done()


def deep_vine():
    """3-2, the deep forest: a river too wide to jump, a vine to swing on, a capybara and a caiman to step on below."""
    cam = 0.2 * jungle.LENGTH
    S = Scene('3-2', cam, t=2)
    S.river(cam + 62, 150)
    S.put(thing('capybara'), cam + 82, -5)
    S.put(thing('caiman'), cam + 142, -4)
    S.top('branch-48', cam + 2, LOW)
    v, knot = T.swing_vine(96, -24)
    S.im.alpha_composite(v, (118 - 60, -6))
    kx, ky = 118 - 60 + knot[0], -6 + knot[1]
    S.im.alpha_composite(adorninho('swing-back'), (kx - 4 - 32 - 6, ky + HANDS - 61 + 2))
    S.hang(thing('wasp-nest'), cam + 206, LOW + 26)
    S.top('branch-48', cam + 196, HIGH - 16)
    S.pao([(cam + 150, 86), (cam + 170, 82), (cam + 188, 66)])
    S.item('hibiscus', cam + 120, 20)
    for k, (dx, dh) in enumerate(((134, 44), (146, 58), (156, 76))):
        S.im.alpha_composite(T.morpho(k % 2), (int(dx) - 4, int(G - dh)))
    S.band('JUMP: LET GO')
    return S.done()


def sea_ahead():
    """3-2, the end: the sea between the trunks, sand in the trail. Over the log, a dive under the sloth, and a slide out."""
    cam = 0.93 * jungle.LENGTH
    S = Scene('3-2', cam, t=1)
    b = T.board(('PRAIA', '500 m'))
    S.put(b, cam + 4, -2)
    S.shadow(cam + 60, 76)
    S.put(thing('log'), cam + 58, -1)
    S.top('branch-80', cam + 112, LOW + 26)
    S.hang(thing('sloth'), cam + 146, LOW + 26 - 8)
    S.pao(arc(cam + 58, 20, cam + 100, 40, 14, 4) + [(cam + 142, 34), (cam + 152, 16)] + [(cam + 172 + 14 * k, 8) for k in range(3)])
    S.put(thing('jararaca'), cam + 222, -1)
    S.hero('dive', 0, cam + 128, 30)
    w = T.board(('CUIDADO', 'ONÇA'), 'warn')
    S.put(w, cam + 180, -2)
    return S.done()


def boss_cast():
    """3-3: he casts the steak where he wants her to go, and she leaps along that floor. Be on another one."""
    cam = 3000
    S = Scene('3-3', cam, t=4)
    S.top('branch-112', cam + 96, LOW)
    S.top('branch-80', cam + 30, HIGH)
    S.hero('aloha-jump', 1, cam + 104, 30)
    sx, sy, info = place_jag(S, 'crouch+cast', cam + 34, 0)
    rod(S, sx, sy, info, to=(196, G - 20), slack=-46)
    for k in range(4):                      # where she will land
        S.d.line([(180 + k * 9, G + 3), (185 + k * 9, G + 3)], fill=(255, 242, 122, 255))
    S.boss_pips(3)
    S.band('THE STEAK SHOWS WHERE SHE LANDS')
    return S.done()


def boss_dive():
    """3-3: she is at the steak, he comes over the top of her, and a dive rams the helmet down over the boss's eyes."""
    cam = 3000
    S = Scene('3-3', cam, t=6)
    S.top('branch-112', cam + 6, LOW)
    S.top('branch-80', cam + 150, HIGH)
    sx, sy, info = place_jag(S, 'chew0+ride', cam + 150, 0)
    st = T.steak()
    S.im.alpha_composite(st, (sx + info['nose'][0] + 2, sy + info['nose'][1] - 2))
    hl, hr, hy = info['helmet']
    a = T.arrow()
    S.im.alpha_composite(a, (sx + (hl + hr) // 2 - 6, sy + hy - 15))
    S.im.alpha_composite(adorninho('dive'), (sx + (hl + hr) // 2 - 32 - 5, sy + hy - 22 - 61))
    S.band('GET ABOVE HER AND DIVE')
    S.boss_pips(3)
    return S.done()


def star(S, x, y, col='#ffe27a'):
    c = C(col)
    S.d.line([(x - 4, y), (x + 4, y)], fill=c)
    S.d.line([(x, y - 4), (x, y + 4)], fill=c)
    S.d.rectangle([x - 1, y - 1, x + 1, y + 1], fill=c)


SCENES = {'jungle-3-1-trail-start': trail_start, 'jungle-3-1-forest-closes': forest_closes, 'jungle-3-2-deep-vine': deep_vine,
          'jungle-3-2-sea-ahead': sea_ahead, 'jungle-3-3-boss-cast': boss_cast, 'jungle-3-3-boss-dive': boss_dive}


# ------------------------------------------------------------------ the rules, small

class Runner:
    """Adorninho by the game's rules. h is the height of his feet above the trail."""

    def __init__(self, x, solids, script, vines=()):
        self.x, self.h, self.vx, self.vy = float(x), 0.0, RUN, 0.0
        self.on = True
        self.dive = self.low = self.hop = self.sprint = False
        self.air = 0.0
        self.landed = 9.0
        self.t = 0.0
        self.solids, self.script, self.vines = solids, list(script), list(vines)
        self.vine = None
        self.cool = 0.0
        self.fell = False
        self.log = []

    def act(self, a):
        if a in ('jump', 'hop') and self.on:
            self.vy, self.on, self.hop, self.air, self.dive, self.low = JUMP_V, False, a == 'hop', 0.0, False, False
        elif a == 'jump' and self.vine is not None:      # let go
            v = self.vine
            w = v['omega'](self.t)
            th = v['theta'](self.t)
            self.vx, self.vy = v['L'] * w * math.cos(th), v['L'] * w * math.sin(th)
            self.vine, self.cool, self.on, self.hop, self.air = None, 0.5, False, False, 0.2
            self.log.append('%.2f let go at x %.0f h %.0f, moving %.0f, %.0f' % (self.t, self.x, self.h, self.vx, self.vy))
        elif a == 'duck':
            if self.on:
                self.low = True
            elif self.vine is None:
                self.dive, self.low = True, True
        elif a == 'up':
            self.low = False
        elif a == 'sprint':
            self.sprint = True
        elif a == 'run':
            self.sprint = False

    def step(self, dt):
        self.t += dt
        self.landed += dt
        self.cool = max(0.0, self.cool - dt)
        while self.script and (self.x >= self.script[0][0] if not isinstance(self.script[0][0], str) else self._when(self.script[0][0])):
            self.act(self.script.pop(0)[1])
        if self.vine is not None:
            v = self.vine
            th = v['theta'](self.t)
            self.x, self.h = v['x'] + math.sin(th) * v['L'] - 4, v['h'] - math.cos(th) * v['L'] - HANDS
            return
        target = SPRINT if self.sprint else RUN
        if not self.on:
            target = max(target, min(self.vx, 170.0))
        self.vx = min(target, self.vx + ACCEL * dt) if self.vx < target else max(target, self.vx - DECEL * dt)
        self.x += self.vx * dt
        if self.on:
            if not any(s['x0'] - 6 <= self.x <= s['x1'] + 6 and abs(s['h'] - self.h) < 0.5 and not s.get('gone') for s in self.solids):
                self.on, self.vy, self.air, self.hop = False, 0.0, 0.3, False
            return
        self.air += dt
        self.vy -= (GRAV if self.vy > 0 else GRAV * FALL_SCALE) * dt
        if self.hop and self.air >= MIN_TIME and self.vy > CUT_V:
            self.vy = CUT_V
        if self.dive:
            self.vy = min(self.vy, -FAST_FALL)
        self.vy = max(self.vy, -MAX_FALL)
        nh = self.h + self.vy * dt
        if self.vy <= 0:
            under = [s for s in self.solids if s['x0'] - 6 <= self.x <= s['x1'] + 6 and self.h >= s['h'] - 2 and nh <= s['h'] and not s.get('gone')]
            if under:
                s = max(under, key=lambda s: s['h'])
                if s.get('kind') == 'rotten' and self.dive:
                    s['gone'] = self.t
                    self.log.append('%.2f through the rotten bough at x %.0f' % (self.t, self.x))
                elif s.get('kind') == 'bounce':
                    self.h, self.vy = s['h'], JUMP_V * math.sqrt(DIVE_BOUNCE if self.dive else BOUNCE)
                    s['hit'] = self.t
                    self.log.append('%.2f bounce at x %.0f%s' % (self.t, self.x, ', dived' if self.dive else ''))
                    self.dive, self.hop, self.air, self.low = False, False, 0.2, False
                    return
                else:
                    self.h, self.vy, self.on, self.landed = s['h'], 0.0, True, 0.0
                    self.log.append('%.2f lands at x %.0f on %s (h %d)%s' % (self.t, self.x, s.get('name', '?'), s['h'], ', dived' if self.dive else ''))
                    self.dive = False
                    return
        self.h = nh
        if self.h < -30:
            if not self.fell:
                self.log.append('%.2f FELL at x %.0f' % (self.t, self.x))
            self.fell = True
            self.h = -30
        if self.cool == 0 and not self.dive:
            for v in self.vines:
                th = v['theta'](self.t)
                kx, kh = v['x'] + math.sin(th) * v['L'], v['h'] - math.cos(th) * v['L']
                if math.hypot(kx - (self.x + 4), kh - (self.h + HANDS)) < 13:
                    self.vine = v
                    self.log.append('%.2f takes the vine at x %.0f h %.0f' % (self.t, self.x, self.h))

    def _when(self, cond):
        kind, val = cond.split(':')
        if kind == 'theta':
            return self.vine is not None and math.degrees(self.vine['theta'](self.t)) >= float(val)
        if kind == 't':
            return self.t >= float(val)
        return False

    def pose(self):
        if self.vine is not None:
            return ('swing-back' if self.vine['omega'](self.t) < 0 or self.vine['theta'](self.t) < -0.1 else 'swing-fwd'), 0
        if not self.on:
            if self.dive:
                return 'dive', 0
            return 'aloha-jump', (0 if self.air < 0.08 else 1 if self.vy > 40 else 2 if self.vy > -120 else 3)
        if self.low:
            return 'aloha-slide', 1 + int(self.t / 0.08) % 4
        if self.landed < 0.09:
            return 'aloha-land', 0
        if self.vx > 125:
            return 'aloha-sprint', int(self.t / 0.055)
        return 'aloha-run', int(self.t / 0.07)


def pendulum(x, h, L, amp, period, t0):
    """A vine that swings on the clock. At t0 it is at its furthest back."""
    a, w = math.radians(amp), math.tau / period
    return dict(x=x, h=h, L=L, theta=lambda t: -a * math.cos(w * (t - t0)), omega=lambda t: a * w * math.sin(w * (t - t0)))


def combo_course(vine_t=10.12):
    """A stretch of the deep forest, as a list of things, and the buttons that get through it."""
    S = []

    def ground(x0, x1):
        S.append(dict(x0=x0, x1=x1, h=0, name='trail'))

    def top(name, x, h, w, kind=None, dx=0, up=0):
        S.append(dict(x0=x, x1=x + w, h=h, name=name, kind=kind, draw=(name, x - dx, h + up)))
    ground(-200, 1012)
    ground(1164, 2400)
    things = [('root', 140), ('root', 212), ('root', 284)]
    top('log', 372, 21, 80, dx=0)
    hurts = [('wasp-nest', 470, 46, 'hang')]
    for x, h in ((562, 16), (598, 32)):
        top('fungus', x, h, 22)
    top('branch-80', 634, LOW, 80)
    for x, h in ((724, 60), (760, 76)):
        top('fungus', x, h, 22)
    top('branch-112', 796, HIGH, 112)
    top('hammock', 946, 12, 58, kind='bounce', up=14)
    vine = pendulum(1076, 196, 100, 38, 2.1, vine_t)
    top('branch-80', 1206, LOW, 80)
    top('branch-rotten', 1310, LOW, 64, kind='rotten')
    script = [(130, 'hop'), (202, 'hop'), (274, 'hop'), (344, 'jump'), (462, 'duck'), (500, 'up'),
              (540, 'hop'), (580, 'hop'), (616, 'hop'), (706, 'hop'), (744, 'hop'), (780, 'hop'),
              (902, 'hop'), (944, 'duck'), ('theta:22', 'jump'), (1284, 'jump'), (1338, 'duck'), (1372, 'up'), (1420, 'hop')]
    pao = ([(140 + 72 * k + 13, 26) for k in range(3)] + [(372 + 20 * k + 18, 34) for k in range(3)] + [(478, 8), (492, 8)]
           + [(572, 30), (608, 46), (660 + 0, LOW + 14), (680, LOW + 14), (734, 74), (770, 90)] + [(820 + 18 * k, HIGH + 14) for k in range(4)]
           + [(930, 92), (944, 70), (956, 46)] + [(1228 + 18 * k, LOW + 14) for k in range(3)] + [(1338, 52), (1340, 30), (1344, 10)])
    items = [('life', 1010, 118), ('hibiscus', 1352, 14)]
    return dict(solids=S, things=things, hurts=hurts, script=script, vines=[vine], pao=pao, items=items, river=(1012, 152), start=40,
                swimmers=[('capybara', 1030, -5), ('caiman', 1092, -4)], extras=[('mico', 804, HIGH + 1), ('toucan', 1250, LOW + 1)], trunks=(590, 752))


def play(course, seconds, fps=20):
    r = Runner(course['start'], course['solids'], course['script'], course['vines'])
    frames = []
    cam = r.x - 60
    n = int(seconds * fps)
    sub = 6
    got = set()
    for i in range(n):
        for _ in range(sub):
            r.step(1.0 / (fps * sub))
            for k, (x, h) in enumerate(course['pao']):
                if k not in got and abs(x - r.x) < 11 and abs(h - (r.h + 20)) < 24:
                    got.add(k)
            for k, (name, x, h) in enumerate(course['items']):
                if ('i', k) not in got and abs(x - r.x) < 13 and abs(h - (r.h + 20)) < 26:
                    got.add(('i', k))
                    r.log.append('%.2f takes the %s' % (r.t, name))
        cam += (r.x - 60 - cam) * min(1.0, 6.0 / fps)
        frames.append(dict(t=r.t, x=r.x, h=r.h, pose=r.pose(), cam=cam, got=set(got), vine=r.vine is not None))
    return r, frames


def draw_course(S, course, fr, t):
    """Everything of a course that shows in a scene, at a moment."""
    cam = S.cam
    for x in course.get('trunks', ()):
        tr = S.f.kit.get('trunk-mid', int(x) % 3)
        S.im.alpha_composite(tr, (int(round(x - cam)) - tr.width // 2, 196 - tr.height))
    if course.get('river'):
        S.river(*course['river'])
        for name, x, h in course['swimmers']:
            S.put(thing(name), x + math.sin(t * 0.8 + x) * 4, h)
    for s in course['solids']:
        if 'draw' not in s:
            continue
        name, x, h = s['draw']
        if not (-140 < x - cam < V + 20):
            continue
        if s.get('gone') is not None and t >= s['gone']:
            age = t - s['gone']                # the two halves fall away
            im = thing(name)
            half = im.width // 2
            for part, dx in ((im.crop((0, 0, half, im.height)), -age * 30), (im.crop((half, 0, im.width, im.height)), half + age * 30)):
                S.put(part.rotate(-age * 80 if dx < 0 else age * 80, expand=True, resample=Image.NEAREST), x + dx, h + 1 - age * age * 300, 'tl')
            continue
        dip = 0
        if s.get('hit') is not None and 0 <= t - s['hit'] < 0.16:
            dip = 3
        S.put(thing(name), x, h + 1 - dip, 'tl')
    for name, x in course['things']:
        S.shadow(x + 2, 22)
        S.put(thing(name), x, -1)
    for name, x, h, how in course['hurts']:
        S.hang(thing(name, int(t * 4) % 2) if name == 'wasp-nest' else thing(name), x, h)
    for name, x, h in course.get('extras', ()):
        S.put(thing(name), x, h)
    for v in course['vines']:
        th = v['theta'](t)
        im, knot = T.swing_vine(v['L'], round(math.degrees(th)))
        S.im.alpha_composite(im, (int(round(v['x'] - cam)) - 60, int(round(G - v['h'])) - 2))
    got = fr['got'] if fr else set()
    S.pao([p for k, p in enumerate(course['pao']) if k not in got])
    for k, (name, x, h) in enumerate(course['items']):
        if ('i', k) not in got:
            S.item(name, x, h + math.sin(t * 5) * 1.5)


def save_gif(frames, path, scale=2, colors=72):
    out = [f.convert('RGB').resize((V * scale, V * scale), Image.NEAREST) for f in frames]
    pal = out[len(out) // 2].quantize(colors=colors, method=Image.MEDIANCUT, dither=Image.NONE)
    out = [fr.quantize(palette=pal, dither=Image.NONE) for fr in out]
    out[0].save(path, save_all=True, append_images=out[1:], duration=50, loop=0, optimize=False)


def clip_combos(path, seconds=14.6, check=False):
    course = combo_course()
    r, frames = play(course, seconds)
    print('\n'.join(r.log))
    if check:
        return r.log
    course = combo_course()     # a fresh one: the first was broken by the run
    base = 0.2 * jungle.LENGTH
    out = []
    solid = {s['draw'][0:2]: s for s in course['solids'] if 'draw' in s}
    played = {s['draw'][0:2]: s for s in r.solids if 'draw' in s}
    for k, s in solid.items():
        s['gone'], s['hit'] = played[k].get('gone'), played[k].get('hit')
    for fr in frames:
        S = Scene('3-2', fr['cam'], t=fr['t'])
        S.f.at = (lambda f: (lambda x: f(x + base)))(forest('3-2').__class__.at.__get__(S.f))
        S.im = S.f.view(fr['cam'], fr['t'])
        S.d = ImageDraw.Draw(S.im, 'RGBA')
        draw_course(S, course, fr, fr['t'])
        tag, k = fr['pose']
        S.hero(tag, k, fr['x'], fr['h'])
        out.append(S.done())
        del S.f.at
    save_gif(out, path)


# ------------------------------------------------------------------ the boss fight, as a storyboard that moves

def ease(t):
    t = min(1.0, max(0.0, t))
    return t * t * (3 - 2 * t)


def clip_boss(path, check=False):
    """One round, in the frame of the chase: he stalks, casts the steak to the trail ahead, she leaps over to it and
    falls back along the trail while she chews. Adorninho goes up two boughs, drops off the end and dives on the helmet."""
    fps, sub = 20, 6
    AT = 92                                   # where Adorninho is on the screen
    T_POINT, T_CAST, T_LEAP, T_LAND = 1.5, 1.8, 2.4, 3.2
    EDGE, AHEAD, BACK = 22.0, 178.0, 50.8     # her seat on the screen: stalking, at the steak; and how fast she falls back
    solids = [dict(x0=-400, x1=4000, h=0, name='trail'),
              dict(x0=280, x1=392, h=LOW, name='low bough', draw=('branch-112', 280, LOW)),
              dict(x0=425, x1=505, h=HIGH, name='high bough', draw=('branch-80', 425, HIGH)),
              dict(x0=760, x1=872, h=LOW, name='low bough', draw=('branch-112', 760, LOW)),
              dict(x0=-60, x1=20, h=HIGH, name='high bough', draw=('branch-80', -60, HIGH))]
    r = Runner(60, solids, [(252, 'jump'), (385, 'jump'), (500, 'hop')])
    hit = {}

    def her(t):
        """Her seat on the screen, the height of her feet, and her frame."""
        gallop = 'run%d+ride' % (int(t * 12) % 6)
        if hit:
            d = t - hit['t']
            x = hit['x'] + (EDGE - hit['x']) * ease(d / 1.5)
            return x, 0.0, 'buck+ouch' if d < 0.6 else 'stand+ouch' if d < 1.5 else gallop
        if t < T_LEAP:
            sway = EDGE + 5 * math.sin(t * 2.2)
            return sway, 0.0, gallop if t < T_POINT else 'run2+point' if t < T_CAST else 'crouch+cast'
        if t < T_LAND:
            k = (t - T_LEAP) / (T_LAND - T_LEAP)
            x0 = EDGE + 5 * math.sin(T_LEAP * 2.2)
            return x0 + (AHEAD - x0) * k, 118 * 4 * k * (1 - k), 'leap+ride' if k < 0.62 else 'fall+ride'
        return AHEAD - BACK * (t - T_LAND), 0.0, 'chew%d+ride' % (int(t * 3) % 2)

    def helmet(t):
        x, h, what = her(t)
        info = jag(what)[1]
        hl, hr, hy = info['helmet']
        return x - info['seat'] + (hl + hr) / 2, h + info['feet'] - hy

    out, hp = [], 3
    for i in range(int(7.4 * fps)):
        for _ in range(sub):
            r.step(1.0 / (fps * sub))
            if hit or r.t < T_LAND or r.on:
                continue
            hx, hh = helmet(r.t)
            if not r.dive and abs(hx - AT) < 8 and r.h > hh:
                r.act('duck')
                r.log.append('%.2f dives from h %.0f' % (r.t, r.h))
            if r.dive and abs(hx - AT) < 14 and r.h <= hh:
                hit.update(t=r.t, x=her(r.t)[0])
                hp = 2
                r.h, r.vy, r.dive, r.low, r.hop, r.air = hh, JUMP_V * 0.8, False, False, False, 0.2
                r.log.append('%.2f HIT on the helmet, %.0f above the trail' % (r.t, hh))
        t = r.t
        cam = r.x - AT
        S = Scene('3-3', cam, t=t)
        for s in solids:
            if 'draw' in s:
                S.put(thing(s['draw'][0]), s['draw'][1], s['draw'][2] + 1, 'tl')
        jx, jh, what = her(t)
        S.shadow(cam + jx - 26, 62)
        sx, sy, info = place_jag(S, what, cam + jx, jh)
        hl, hr, hy = info['helmet']
        mid = sx + (hl + hr) // 2
        spot = (AHEAD + 30, G - 20)             # where the steak hangs once it is cast
        if hit:
            d = t - hit['t']
            if d < 0.5:
                for dx, dy, col in ((-16, -6, '#ffe27a'), (18, -14, '#ffffff'), (26, 8, '#ffe27a'), (-22, 10, '#ffffff')):
                    star(S, mid + int(dx * (0.6 + d * 2)), sy + hy + int(dy * (0.6 + d * 2)), col)
            elif d >= 1.5:
                rod(S, sx, sy, info)
        elif t < T_CAST:
            rod(S, sx, sy, info)
        elif t < T_LAND:
            k = ease((t - T_CAST) / 0.5)
            nose = (sx + info['nose'][0] + 12, sy + info['nose'][1] - 4)
            bob = math.sin(t * 9) * 1.5 * k
            rod(S, sx, sy, info, to=(nose[0] + (spot[0] - nose[0]) * k, nose[1] + (spot[1] - nose[1]) * k - 60 * k * (1 - k) + bob), slack=-34 * (1 - k) + 5)
            if k > 0.9:                         # where she will land
                for q in range(4):
                    S.d.line([(spot[0] - 40 + q * 9, G + 3), (spot[0] - 35 + q * 9, G + 3)], fill=(255, 242, 122, 255))
        else:
            rod(S, sx, sy, info, to=(sx + info['nose'][0] + 9, sy + info['nose'][1] - 2), slack=4)
            if t > T_LAND + 0.25:
                a = T.arrow()
                S.im.alpha_composite(a, (mid - 6, sy + hy - 16 - int(abs(math.sin(t * 7)) * 3)))
        tag, k = r.pose()
        S.hero(tag, k, r.x, r.h)
        S.boss_pips(hp)
        if T_POINT <= t < T_LAND:
            S.band('THE STEAK SHOWS WHERE SHE LANDS')
        elif t >= T_LAND and not hit:
            S.band('GET ABOVE HER AND DIVE')
        out.append(S.done())
    print('\n'.join(r.log))
    if not hit:
        print('NO HIT')
    if not check:
        save_gif(out, path)
    return r.log


# ------------------------------------------------------------------ sheets

def labelled(groups, width=560, bg=(30, 78, 62, 255)):
    """Rows of things, each with its name and what to do about it."""
    rows = []
    for title, items in groups:
        strip = Image.new('RGBA', (width, 14), (12, 30, 28, 255))
        text(strip, 6, 4, title, (255, 226, 122, 255))
        rows.append(strip)
        x, line, hmax = 8, [], 0
        lines = []
        for im, name, what in items:
            cell = max(im.width, text_width(name), text_width(what)) + 12
            if x + cell > width:
                lines.append((line, hmax))
                x, line, hmax = 8, [], 0
            line.append((im, name, what, x, cell))
            x += cell
            hmax = max(hmax, im.height)
        lines.append((line, hmax))
        for line, hmax in lines:
            strip = Image.new('RGBA', (width, hmax + 30), bg)
            for im, name, what, x, cell in line:
                strip.alpha_composite(im, (x + (cell - im.width) // 2 - 6, 6 + hmax - im.height))
                text(strip, x + cell // 2 - 6, hmax + 10, name, (255, 255, 255, 255), center=True)
                text(strip, x + cell // 2 - 6, hmax + 19, what, (170, 232, 190, 255), center=True)
            rows.append(strip)
    sheet = Image.new('RGBA', (width, sum(s.height for s in rows)), bg)
    y = 0
    for s in rows:
        sheet.alpha_composite(s, (0, y))
        y += s.height
    return sheet


def sheet_things():
    v = T.swing_vine(70, 22)[0]
    v = v.crop(v.getbbox())
    return labelled([
        ('TO STAND ON: A PALE TOP MEANS A FLOOR', [
            (thing('branch-80'), 'BOUGH', 'THE TWO FLOORS ABOVE'), (thing('branch-rotten'), 'ROTTEN BOUGH', 'HOLDS A STEP, A DIVE BREAKS IT'),
            (thing('fungus'), 'ORELHA-DE-PAU', 'STAIRS UP A TRUNK'), (thing('log'), 'FALLEN TRUNK', 'A WALL, THEN A FLOOR'),
            (thing('log-hollow'), 'HOLLOW TRUNK', 'SLIDE THROUGH OR RUN OVER'), (thing('hammock'), 'REDE', 'BOUNCE, HIGHER FROM A DIVE'),
            (v, 'CIPÓ', 'GRAB IN THE AIR, JUMP LETS GO'), (thing('capybara'), 'CAPIVARA', 'A CALM STEP IN THE RIVER'), (thing('caiman'), 'JACARÉ', 'HOLDS A MOMENT, THEN SINKS')]),
        ('IN THE WAY: A DARK OUTLINE MEANS IT HURTS', [
            (thing('root'), 'ROOT', 'HOP'), (thing('jararaca'), 'JARARACA', 'HOP'), (thing('hanging-snake'), 'COBRA-CIPÓ', 'SLIDE'),
            (thing('wasp-nest'), 'MARIMBONDOS', 'SLIDE'), (thing('sloth'), 'PREGUIÇA', 'SLIDE'), (thing('spider'), 'ARANHA', 'UP AND DOWN: TIME IT'),
            (thing('jaca'), 'JACA', 'FALLS ON A COUNT: SPRINT')]),
        ('WHO LIVES HERE: THEY HURT NOBODY', [
            (thing('toucan'), 'TUCANO', 'DECORATION'), (T.toucan(1), '', ''), (thing('mico'), 'MICO-LEÃO', 'SITS WHERE SOMETHING HIDES'),
            (T.morpho(0), 'BORBOLETA-AZUL', 'TRACES A HIDDEN JUMP'), (T.board(('TRILHA', 'DA ONÇA')), 'SIGNS', 'IN PORTUGUESE'),
            (T.board(('CUIDADO', 'ONÇA'), 'warn'), '', ''), (T.board(('PRAIA', '500 m')), '', '')]),
    ])


def sheet_boss():
    def j(what):
        im, _ = jag(what)
        return im.crop(im.getbbox())

    def a(tag, k=0):
        im = adorninho(tag, k)
        return im.crop(im.getbbox())
    return labelled([
        ('THE BOSS ON THE JAGUAR: GALLOP, SIX FRAMES', [(j('run%d+ride' % i), str(i + 1), '') for i in range(6)]),
        ('ONE ROUND OF THE FIGHT', [
            (j('run2+point'), 'THERE!', 'HE PICKS A FLOOR'), (j('crouch+cast'), 'THE CAST', 'SHE CROUCHES'), (j('leap+ride'), 'THE LEAP', 'HIGH, OVER HIS HEAD'),
            (j('fall+ride'), 'LANDING', 'ON THE FLOOR OF THE STEAK'), (j('chew0+ride'), 'CHEWING', 'SHE FALLS BACK: THE OPENING'), (j('chew1+ride'), '', ''),
            (j('buck+ouch'), 'HIT', 'HELMET OVER HIS EYES'), (j('stand+ouch'), 'BLIND', 'UNTIL HE PULLS IT UP')]),
        ('AFTER THE THIRD HIT SHE IS NOBODY\'S MOUNT', [(j('stand'), 'FREE', ''), (j('chew0'), 'AND FED', ''), (T.steak(), 'PICANHA', 'ON A HOOK')]),
        ('NEW FRAMES FOR ADORNINHO', [(a('dive'), 'DIVE', 'DUCK IN THE AIR'), (a('swing-back'), 'ON A VINE', 'SWINGING BACK'), (a('swing-fwd'), '', 'AND FORWARD'),
                                      (a('aloha-slide', 2), 'SLIDE', 'AS NOW'), (a('aloha-jump', 1), 'JUMP', 'AS NOW')]),
    ], width=640, bg=(34, 84, 66, 255))


def sheet_scenery():
    """The two phases end to end: six views along each, with how far in they are."""
    marks = (0.03, 0.2, 0.4, 0.6, 0.8, 0.97)
    rows = []
    for ph, title in (('3-1', 'PHASE 3-1, MORNING: FROM THE ROADSIDE INTO THE FOREST'), ('3-2', 'PHASE 3-2: THE DEEPEST SHADE, THINNING UNTIL THE SEA SHOWS. THE BOSS FIGHT KEEPS THE LAST LIGHT')):
        pan = jungle.panorama(forest(ph), marks)
        strip = Image.new('RGBA', (pan.width, pan.height + 26), (10, 10, 14, 255))
        text(strip, 4, 4, title, (255, 226, 122, 255))
        strip.alpha_composite(pan, (0, 13))
        for k, m in enumerate(marks):
            text(strip, k * (V + 3) + V // 2, pan.height + 16, '%d%% OF THE WAY' % round(m * 100), (255, 255, 255, 255), center=True)
        rows.append(strip)
    out = Image.new('RGBA', (rows[0].width, sum(r.height for r in rows) + 6), (10, 10, 14, 255))
    y = 0
    for r in rows:
        out.alpha_composite(r, (0, y))
        y += r.height + 6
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
        board = Image.new('RGBA', (3 * (V + gap) + gap, 2 * (V + gap) + gap), (12, 12, 16, 255))
        for i, im in enumerate(made.values()):
            board.alpha_composite(im, (gap + (i % 3) * (V + gap), gap + (i // 3) * (V + gap)))
        big(board, 3).save(os.path.join(out, 'jungle-closeup.png'))
    if not only or 'sheets' in only:
        big(sheet_things(), 3).save(os.path.join(out, 'jungle-things.png'))
        big(sheet_boss(), 3).save(os.path.join(out, 'jungle-boss-animation.png'))
        big(sheet_scenery(), 2).save(os.path.join(out, 'jungle-scenery.png'))
    if 'clip-combos' in only:
        clip_combos(os.path.join(out, 'jungle-combos.gif'))
    if 'clip-boss' in only:
        clip_boss(os.path.join(out, 'jungle-boss-round.gif'))
    if 'check' in only:
        clip_combos(None, check=True)

"""Paints the beach of Scenario 4 for the game, in its three lights: midday, sunset and the last light.

    python3 tools/art/build_beach.py           # about a minute
    python3 tools/art/build_beach.py --sheet   # also writes an enlarged contact sheet of the midday atlas

Writes, for each light, the atlas public/assets/sprites/beach-<light>.png with its .json and the
scenery strips public/assets/scenery/beach-<light>-*.png. Writes src/views/beach.json (where each
picture sits against the thing it shows, each strip's place and speed, and what the sea needs to
be painted as it moves) and src/game/beachSizes.json (the size of everything he can stand on and
of every obstacle, for the rules and the level builders).

The painters are in beach.py (the scenery and who is on it) and beach_things.py (everything else).
The sea itself is not a picture: the game paints its waves every frame (src/views/sea.ts), from
the colours and the still water written here.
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
import beach_things as T  # noqa: E402
from beach import FLOOR_Y, GROUND as G, HZ, SHORE, V, grade, hash01  # noqa: E402
from build_road import pack  # noqa: E402
from paint import C  # noqa: E402

ROOT = os.path.dirname(os.path.dirname(HERE))
MOODS = ('noon', 'sunset', 'dusk')
BANNER = 'VOLTE AO TRABALHO, ADORNINHO!'
AIR = '#d4ecfc'        # at midday everything behind the lane is washed toward this, so that it stays behind
SAND_AIR = '#f2f0e6'

PARASOLS = ('red', 'yellow', 'blue', 'brasil', 'orange', 'pink', 'aqua')

# What he can stand on. name -> (picture, the row of the picture he stands on, how far in from its
# left edge the floor starts, how wide the floor is, its height above the sand, what it does).
# A `block` is solid all the way down, so its side is a wall. A `slab` is solid for that many pixels
# below its top and open under that. `with` puts other things down with it, each so far from its
# left edge: the restaurant is a terrace, and a room upstairs whose thatch is the top floor.
PERCHES = {
    **{f'parasol-{c}': (f'parasol-{c}', 1, 3, 44, 43, {'hammock': True}) for c in PARASOLS},
    'crates-1': ('crates-1', 1, 0, 20, 11, {'block': True}),
    'crates-2': ('crates-2', 1, 0, 20, 22, {'block': True}),
    'crates-3': ('crates-3', 1, 0, 20, 33, {'block': True}),
    'isopor': ('isopor', 1, 0, 18, 12, {'block': True}),
    'kiosk-coco': ('kiosk-coco', 1, 0, 84, 44, {}),
    'kiosk-bar': ('kiosk-bar', 1, 0, 116, 44, {}),
    'barraca-acai': ('barraca-acai', 1, 0, 60, 44, {}),
    'barraca-milho': ('barraca-milho', 1, 0, 60, 44, {}),
    'barraca-tapioca': ('barraca-tapioca', 1, 0, 60, 44, {}),
    'restaurante': ('restaurante', 45, 0, 96, 44, {'with': [['restaurante-sala', 92]]}),
    'restaurante-sala': (None, 0, 0, 64, 88, {'slab': 44}),
    'posto': ('posto', 1, 3, 42, 88, {}),
    'canoa': ('canoa', 1, 3, 72, 12, {}),
    'deck-64': ('deck-64', 1, 0, 64, 16, {}),
    'deck-96': ('deck-96', 1, 0, 96, 16, {}),
    'bodyboard': ('bodyboard', 1, 0, 22, 2, {}),
    'bodyboard-aqua': ('bodyboard-aqua', 1, 0, 22, 2, {}),
    'colchao': ('colchao', 1, 1, 38, 3, {'sinks': True}),
    'boia': ('boia', 1, 2, 22, 4, {'hammock': True}),
}
# After dark the kiosks have their lamps on.
LIT = {'kiosk-coco': 'kiosk-coco-on', 'kiosk-bar': 'kiosk-bar-on', 'restaurante': 'restaurante-on'}

# What hurts. name -> (pictures, footprint width and height, where the picture's left bottom corner
# sits against the footprint's: pixels right and pixels up).
CLEAR = 26   # room under something to slide under, as in the city
HAZARDS = {
    'chair': (['chair'], (16, 19), (-3, 0)),
    'chair-blue': (['chair-blue'], (16, 19), (-5, 0)),
    'chair-green': (['chair-green'], (16, 19), (-3, 0)),
    'castle': (['castle'], (18, 15), (-2, 0)),
    'castle-big': (['castle-big'], (34, 27), (-3, 0)),
    'lounger': (['lounger'], (38, 15), (-2, 0)),
    'table-red': (['table-red'], (46, 28), (-4, 0)),
    'table-yellow': (['table-yellow'], (46, 28), (-4, 0)),
    'stack-red': (['stack-red'], (14, 36), (-5, 0)),
    'stack-yellow': (['stack-yellow'], (14, 33), (-5, 0)),
    'stack-white': (['stack-white'], (14, 39), (-5, 0)),
    'varal': (['varal'], (72, CLEAR + 34), (-2, 0)),
    'boards': (['boards'], (30, 52), (-3, 0)),
    'cart': (['cart-0', 'cart-1'], (36, 26), (-3, 0)),
    'crab': (['crab-0', 'crab-1'], (16, 10), (-1, 0)),
    'gaivota': (['gaivota-0', 'gaivota-1'], (22, CLEAR + 12), (-2, CLEAR)),
    'coco': (['coco'], (10, 10), (0, 0)),
    'fogueira': (['fogueira-0', 'fogueira-1'], (20, 24), (-3, 0)),
}
GLOW = ('fogueira',)   # what gives its own light keeps its colours after dark

# Signs and what lies about. Placed by the middle of the bottom edge.
SCENERY = {
    'placa-praia': lambda: T.board(('PRAIA DO', 'SOSSEGO')),
    'placa-mare': lambda: T.board(('MARÉ', 'ALTA'), 'sea'),
    'placa-obras': lambda: T.board(('OBRAS', 'HORA EXTRA'), 'warn'),
    'placa-aluga': lambda: T.board(('ALUGA-SE', 'CADEIRA')),
    'bucket': T.bucket,
    'heap': T.heap,
    'burrow': T.burrow,
}

HOLE = 30            # a hole a child dug is this wide: a gap in the sand this narrow is drawn as one
EDGE_W, EDGE_X = 56, 38      # a tide's edge: the picture's width, and the column of it that sits on the end of the sand
RUNS = (-1.6, -0.8, 0.0, 0.8, 1.6)   # how far the water's edge has run, frame by frame: it breathes

CROWD_SLOTS, CROWD_SLOT = 26, 38
PALM_SLOTS, PALM_SLOT = 5, 190
FROND_SLOTS, FROND_SLOT = 3, 260
BUSH_SLOTS, BUSH_SLOT = 6, 150


def wash(im, col, k, rows=None):
    """Toward a colour by k, where the picture is not clear. `rows` limits it to some rows."""
    a = np.array(im).astype(np.float32)
    c = np.array(C(col)[:3], dtype=np.float32)
    y0, y1 = rows or (0, im.height)
    a[y0:y1, :, :3] = a[y0:y1, :, :3] * (1 - k) + c * k
    return Image.fromarray(a.clip(0, 255).astype(np.uint8), 'RGBA')


def lit(name, mood):
    """A thing of the kit in the light of the hour."""
    if mood != 'noon' and name in LIT:
        return T.ALL[LIT[name]]()
    im = T.ALL[name]()
    return im if name.split('-')[0] in GLOW and mood != 'noon' else grade(im, mood)


def wrap(canvas, im, x, y):
    """Pastes on to a strip that repeats: what runs off one end comes back at the other."""
    for dx in (-canvas.width, 0, canvas.width):
        if x + dx < canvas.width and x + dx + im.width > 0:
            canvas.alpha_composite(im, (x + dx, y)) if x + dx >= 0 and y >= 0 else canvas.alpha_composite(
                im.crop((max(0, -(x + dx)), max(0, -y), im.width, im.height)), (max(0, x + dx), max(0, y)))


def save_strip(im, out_dir, mood, name, factor, clears=False, **more):
    """Saves a strip cropped to the rows it uses and returns its place for the view.

    A strip that `clears` is one the view empties behind a high tide: it is told where the
    strip has nothing in it, so that it ends there and nobody is cut in two.
    """
    box = im.getbbox()
    y0, y1 = box[1], box[3]
    im.crop((0, y0, im.width, y1)).save(os.path.join(out_dir, f'beach-{mood}-{name}.png'))
    if clears:
        more['gaps'] = gaps(im)
    return {'name': name, 'y': y0, 'h': y1 - y0, 'w': im.width, 'factor': factor, **more}


def gaps(im, least=4):
    """The middle of every run of empty columns in a strip that repeats, at least `least` wide."""
    full = np.array(im)[:, :, 3].any(axis=0)
    w = len(full)
    if not full.any():
        return [0]
    start = int(np.argmax(full))            # a column with something in it: no run of empty ones crosses it
    out, run = [], 0
    for k in range(1, w + 1):
        x = (start + k) % w
        if not full[x]:
            run += 1
            continue
        if run >= least:
            out.append(int((start + k - run + run // 2) % w))
        run = 0
    return sorted(out)


def crowd_strip(b, mood, people=True):
    """The sand between the wet line and the lane, and who is on it: a strip that repeats."""
    w = CROWD_SLOTS * CROWD_SLOT
    top = SHORE[mood] + 6
    out = Image.new('RGBA', (w, V), (0, 0, 0, 0))
    for x in range(0, w, V):
        out.alpha_composite(b.back.crop((0, 0, min(V, w - x), b.back.height)), (x, top))
    items = []
    kinds = beach.CROWD[mood]
    for i in range(CROWD_SLOTS):
        r = random.Random(700001 + i * 7919)
        if r.random() > beach.DENSITY[mood] or not people:
            continue
        kind = kinds[r.randrange(len(kinds))]
        base = int(top + 3 + r.random() * (FLOOR_Y - 5 - top))
        if kind in ('walkers', 'frescobol', 'surfer'):
            base = top + 3 + r.randrange(0, 5)
        if kind in ('posto', 'volei'):
            base = FLOOR_Y - 4 - r.randrange(0, 4)
        items.append((base, i * CROWD_SLOT + r.uniform(0, CROWD_SLOT * 0.6), kind, i % 9))
    for base, x, kind, seed in sorted(items):
        im = b.group(kind, seed)
        wrap(out, im, int(round(x)) - im.width // 2, base - im.height)
    if mood == 'noon':
        out = wash(wash(out, AIR, 0.34, (0, top)), SAND_AIR, 0.4, (top, V))
    return out


def palm_strip(b):
    out = Image.new('RGBA', (PALM_SLOTS * PALM_SLOT, V), (0, 0, 0, 0))
    for i in range(PALM_SLOTS):
        r = random.Random(900001 + i * 7919)
        if r.random() < 0.62:
            im = b.palms[r.randrange(len(b.palms))]
            wrap(out, im, int(i * PALM_SLOT + r.uniform(0, PALM_SLOT * 0.7)) - im.width // 2, FLOOR_Y + 2 - im.height)
    return out


def crowd_only(b, mood):
    """Who is on the sand, without the sand: the view takes them away behind a high tide."""
    whole = np.array(crowd_strip(b, mood))
    sand = np.array(crowd_strip(b, mood, people=False))
    whole[(whole == sand).all(axis=2)] = 0
    return Image.fromarray(whole, 'RGBA')


def frond_strip(b):
    out = Image.new('RGBA', (FROND_SLOTS * FROND_SLOT, V), (0, 0, 0, 0))
    for i in (0, 2):
        r = random.Random(500001 + i * 7919)
        im = b.fronds[i % 2]
        wrap(out, im, int(i * FROND_SLOT + r.uniform(0, 100)), 0)
    return out


def bush_strip(b):
    out = Image.new('RGBA', (BUSH_SLOTS * BUSH_SLOT, V), (0, 0, 0, 0))
    for i in range(BUSH_SLOTS):
        r = random.Random(600001 + i * 7919)
        if r.random() < 0.6:
            im = b.bushes[r.randrange(3)]
            y = V - im.height + 8
            wrap(out, im.crop((0, 0, im.width, V - y)), int(i * BUSH_SLOT + r.uniform(0, 80)) - 35, y)
    return out


def tide_colours(p, mood):
    col = lambda h: np.array(C(h)[:3], dtype=np.float32)   # noqa: E731
    near, foam, washc, wet = col(p['sea'][-1][1]), col(p['foam'][0]), col(p['wash'][0]), col(p['wet'][1])
    mid, deep = (col('#38c0d4'), col('#1668a8')) if mood == 'noon' else (col('#7858a4'), col('#34306e'))
    return near, mid, deep, foam, washc, wet


def tide_water(p, mood, yy):
    near, mid, deep = tide_colours(p, mood)[:3]
    sh = SHORE[mood]
    if yy <= G:
        u = (yy - sh) / float(G - sh)
        return near * (1 - u) + mid * u
    v = (yy - G) / float(V - G)
    return mid * (1 - v) + deep * v


def tide_fill(p, mood):
    """The sea where it crosses the lane, between its two edges: the same in every column."""
    sh = SHORE[mood]
    a = np.zeros((V - sh - 1, 8, 4), dtype=np.uint8)
    for yy in range(sh + 1, V):
        a[yy - sh - 1, :, :3] = tide_water(p, mood, yy).clip(0, 255)
        a[yy - sh - 1, :, 3] = 255
    return Image.fromarray(a, 'RGBA')


def tide_edge(p, mood, run, frame):
    """The left edge of a tide. The sand is wet where the water has just been, the water is shallow and pale against it,
    and a line of foam runs between the two. Toward the sea it comes from, the water opens out into a bay, and below his
    feet the sand bellies out into it."""
    sh = SHORE[mood]
    _, _, _, foam, washc, wet = tide_colours(p, mood)
    a = np.zeros((V - sh - 1, EDGE_W, 4), dtype=np.float32)
    for yy in range(sh + 1, V):
        row = a[yy - sh - 1]
        if yy <= G:
            u = (yy - sh) / float(G - sh)
            lo = -26 * (1 - u) ** 1.6
        else:
            v = (yy - G) / float(V - G)
            lo = 7 * math.sin(v * math.pi * 0.9)
        li = EDGE_X + int(round(lo + 1.2 * math.sin(yy / 5.0) - run))
        for q in range(1, 8):                        # wet sand beside it
            if 0 <= li - q < EDGE_W:
                row[li - q, :3] = wet
                row[li - q, 3] = 255 * 0.6 * (1 - q / 8.0)
        row[li:, :3] = tide_water(p, mood, yy)
        row[li:, 3] = 255
        for q in range(1, 7):                        # shallow and pale against the sand
            k = 0.62 * (1 - q / 7.0)
            if li + q < EDGE_W:
                row[li + q, :3] = row[li + q, :3] * (1 - k) + washc * k
        row[li, :3] = foam                           # the foam along the edge
        if hash01(yy, 400, 3) < 0.55:
            row[li + 1, :3] = foam
        if hash01(yy, 400, frame) < 0.16:
            row[li + 3, :3] = row[li + 3, :3] * 0.4 + foam * 0.6
    return Image.fromarray(a.clip(0, 255).astype(np.uint8), 'RGBA')


def hexcol(c):
    return '#%02x%02x%02x' % tuple(int(round(float(v))) for v in c[:3])


def build_mood(mood, out_layers, out_sprites, pictures, first):
    b = beach.Beach(mood, banner_text=BANNER if mood == 'noon' else None)
    p = b.p
    shore = SHORE[mood]
    noon = mood == 'noon'
    layers = []

    b.sky.save(os.path.join(out_layers, f'beach-{mood}-sky.png'))
    layers.append({'name': 'sky', 'y': 0, 'h': b.sky.height, 'w': V, 'factor': 0})
    layers.append(save_strip(b.clouds, out_layers, mood, 'clouds', 0.02, drift=1.2))
    layers.append({'name': 'air'})
    coast = wash(b.coast, AIR, 0.2) if noon else b.coast
    canvas = Image.new('RGBA', (coast.width, V), (0, 0, 0, 0))
    canvas.alpha_composite(coast, (0, HZ - coast.height + 1))
    layers.append(save_strip(canvas, out_layers, mood, 'coast', 0.015, offset=96))
    # The sea: the still water under the waves, and the colours the waves are painted in.
    base = wash(b.sea.base, AIR, 0.34) if noon else b.sea.base
    base.save(os.path.join(out_layers, f'beach-{mood}-sea.png'))
    colours = {k: (v * 0.66 + np.array(C(AIR)[:3], dtype=np.float32) * 0.34 if noon else v) for k, v in b.sea.col.items()}
    layers.append({'name': 'sea', 'y': HZ, 'h': base.height, 'w': V})
    layers.append({'name': 'cast'})
    # The sand behind the lane, and whoever is on it in a strip of their own: behind a high tide
    # the beach is empty (nobody, no palm, no leaves in front), so that the water cuts nothing.
    layers.append(save_strip(crowd_strip(b, mood, people=False), out_layers, mood, 'back', 0.7))
    if beach.DENSITY[mood] > 0:
        layers.append(save_strip(crowd_only(b, mood), out_layers, mood, 'crowd', 0.7, clears=True))
    if b.palms:
        layers.append(save_strip(palm_strip(b), out_layers, mood, 'palms', 0.86, clears=True))
    b.lane.save(os.path.join(out_layers, f'beach-{mood}-lane.png'))
    layers.append({'name': 'lane', 'y': FLOOR_Y, 'h': b.lane.height, 'w': V, 'factor': 1})
    if mood != 'sunset':      # nothing tall in front of a tide either
        layers.append(save_strip(frond_strip(b), out_layers, mood, 'fronds', 1.25, front=True, clears=True))
    layers.append(save_strip(bush_strip(b), out_layers, mood, 'bushes', 1.35, front=True))
    tide_fill(p, mood).save(os.path.join(out_layers, f'beach-{mood}-tide.png'))

    items = []

    def add(name, im, anchor):
        items.append((name, im))
        if first:
            pictures[name] = [anchor[0], anchor[1], im.width, im.height]

    for name, (pic, row, inset, w, top, does) in PERCHES.items():
        if pic:
            add(name, lit(pic, mood), (-inset, -row))
    for name, (pics, (w, h), (right, up)) in HAZARDS.items():
        for k, pic in enumerate(pics):
            im = lit(pic, mood)
            add(name if len(pics) == 1 else f'{name}-{k}', im, (right, -up - im.height))
    for name, paint in SCENERY.items():
        im = grade(paint(), mood)
        add(name, im, (-(im.width // 2), -im.height))
    import jungle
    add('coqueiro', b.palms[0] if b.palms else b._light(jungle.palm(4, 118, 'coco')), (-32, -119))     # the palm a coconut falls from: its crown is over the anchor
    add('hole', grade(T.hole(HOLE), mood).crop((0, 0, HOLE + 16, V - FLOOR_Y - 5)), (-4, FLOOR_Y + 5 - G))
    for k, run in enumerate(RUNS):
        add(f'tide-{k}', tide_edge(p, mood, run, k), (-EDGE_X, shore + 1 - G))

    # Who is out on the water, and in the air.
    cast = []
    for name, d, x0, vx, span in sorted(beach.ACTORS[mood], key=lambda q: q[1]):
        for f in range(2):
            im = beach.actor_sprite(name, f)
            if d < 0.12:
                im = beach.haze(im, p['far'][1], 0.3)
            im = grade(im, mood)
            add(f'cast-{name}-{f}', wash(im, AIR, 0.34) if noon else im, (0, 0))
        cast.append({'name': name, 'd': d, 'x': x0, 'v': vx, 'span': span, 'h': im.height, 'kind': name.split('-')[0]})
    riders = 0
    if noon:
        for k in range(4):
            add(f'cast-ride-{k}', wash(beach.actor_sprite(f'ride-{k}'), AIR, 0.34), (0, 0))
        riders = 4
    for k in range(2):
        add(f'gull-{k}', b.gulls[k] if noon else grade(b.gulls[k], mood), (0, 0))
    if noon:
        for k in range(2):
            add(f'pipa-{k}', b.pipas[k], (0, 0))
        plane, banner = b.plane
        add('plane', plane.transpose(Image.FLIP_LEFT_RIGHT), (0, 0))
        add('banner', banner, (0, 0))

    sheet, frames = pack(items)
    sheet.save(os.path.join(out_sprites, f'beach-{mood}.png'))
    with open(os.path.join(out_sprites, f'beach-{mood}.json'), 'w') as f:
        json.dump({'frames': frames, 'meta': {'app': 'tools/art/build_beach.py', 'image': f'beach-{mood}.png', 'format': 'RGBA8888', 'size': {'w': sheet.width, 'h': sheet.height}, 'scale': '1'}}, f, indent=1)

    _, mid, _, _, _, _ = tide_colours(p, mood)
    return sheet, {
        'shore': shore,
        'layers': layers,
        'sea': {
            'colours': {k: hexcol(v) for k, v in colours.items()},
            'glint': round(p['glint'][1] / 255.0, 3),
            'glints': 70 if noon else 150,
            **({} if noon else {'sun': beach.SUN[mood][0]}),
        },
        'cast': cast,
        'riders': riders,
        'gulls': 2 if noon else 3,
        'pipas': 2 if noon else 0,
        'plane': noon,
        'tideGlint': '#ffffff' if noon else '#ffd890',
        'shade': [p['shade'][0], round(p['shade'][1] / 255.0, 2)],
    }


if __name__ == '__main__':
    out_layers = os.path.join(ROOT, 'public', 'assets', 'scenery')
    out_sprites = os.path.join(ROOT, 'public', 'assets', 'sprites')
    pictures, moods = {}, {}
    for k, mood in enumerate(MOODS):
        sheet, moods[mood] = build_mood(mood, out_layers, out_sprites, pictures, k == 0)
        print(f'{mood}: atlas {sheet.width}x{sheet.height}, {len(moods[mood]["layers"])} layers')
        if k == 0 and '--sheet' in sys.argv:
            sheet.resize((sheet.width * 3, sheet.height * 3), Image.NEAREST).save(os.path.join(ROOT, 'tools', 'art', '.cache', 'beach-sheet.png'))

    sizes = {'perches': {}, 'hazards': {}}
    for name, (pic, row, inset, w, top, does) in PERCHES.items():
        sizes['perches'][name] = {'w': w, 'top': top, **does}
    for name, (pics, (w, h), _) in HAZARDS.items():
        sizes['hazards'][name] = [w, h]

    with open(os.path.join(ROOT, 'src', 'views', 'beach.json'), 'w') as f:
        json.dump({'horizon': HZ, 'lane': FLOOR_Y, 'hole': HOLE, 'edge': [EDGE_W, EDGE_X, len(RUNS)], 'pictures': pictures, 'moods': moods}, f, indent=1)
        f.write('\n')
    with open(os.path.join(ROOT, 'src', 'game', 'beachSizes.json'), 'w') as f:
        json.dump(sizes, f, indent=1)
        f.write('\n')
    print(f'{len(pictures)} pictures, {len(sizes["perches"])} things to stand on, {len(sizes["hazards"])} that hurt')

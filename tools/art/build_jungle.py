"""Paints the forest of Scenario 3 for the game: what he stands on, what is in the way, and the scenery.

    python3 tools/art/build_jungle.py           # about a minute
    python3 tools/art/build_jungle.py --sheet   # also writes an enlarged contact sheet for review

Writes the atlas public/assets/sprites/jungle.png with its .json, the scenery strips
public/assets/scenery/jungle-*.png, src/views/jungle.json (where each picture sits against
the thing it shows, and each strip's place and speed) and src/game/jungleSizes.json (the
size of everything he can stand on and of every obstacle, for the rules and the level builders).

The painters are in jungle.py (scenery) and jungle_things.py (everything else).
"""
import json
import os
import sys

import numpy as np
from PIL import Image

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, HERE)
import jungle  # noqa: E402
import jungle_things as T  # noqa: E402
from build_road import pack  # noqa: E402

ROOT = os.path.dirname(os.path.dirname(HERE))
V = 240

# What he can stand on. name -> (picture, the row of the picture he stands on, how far in from its
# left edge the floor starts, how wide the floor is, its height above the trail, what it does).
# A height of None is chosen by the level (a bough on either floor). A `post` stands in the water
# up to that height: its picture is cut off where the river hides it. A `block` is solid all the
# way down, so its side is a wall. A `slab` is solid for that many pixels below its top and open
# under that: he slides through.
PERCHES = {
    'bough-48': (lambda: T.branch(48), 1, 0, 48, None, {}),
    'bough-80': (lambda: T.branch(80), 1, 0, 80, None, {}),
    'bough-112': (lambda: T.branch(112), 1, 0, 112, None, {}),
    'bough-rotten': (lambda: T.branch(64, True), 1, 0, 64, None, {'rotten': True}),
    'fungus': (T.fungus, 1, 0, 22, None, {}),
    'trunk': (lambda: T.log(64), 1, 2, 68, 21, {'block': True}),
    'trunk-hollow': (lambda: T.log(72, True), 1, 0, 80, 33, {'slab': 13}),
    'hammock': (T.hammock, 14, 8, 42, 12, {'hammock': True}),
    'capybara': (T.capybara, 3, 3, 38, 12, {}),
    'caiman': (T.caiman, 3, 8, 42, 7, {'sinks': True}),
    'bough-24': (lambda: T.branch(24), 1, 0, 24, None, {}),
    'regia': (lambda: T.regia(28), 2, 2, 28, 5, {}),
    'regia-p': (lambda: T.regia(20), 2, 2, 20, 5, {}),
    'tora': (lambda: T.float_log(44), 1, 2, 44, 9, {}),
    'toco': (T.stump, 1, 1, 16, None, {'post': True}),
    # The same stump as a wall: nobody gets past its side. It stands under a rotten bough, to keep what is hidden there.
    'cepo': (T.stump, 1, 1, 16, None, {'post': True, 'block': True}),
}

# What hurts. name -> (pictures, footprint width and height, where the picture's left bottom
# corner sits against the footprint's: pixels right and pixels up).
CLEAR = 26   # room under something to slide under, as in the city
HAZARDS = {
    'root': ([T.root], (26, 13), (0, -1)),
    'jararaca': ([lambda: T.jararaca(0), lambda: T.jararaca(1)], (26, 18), (0, -1)),
    'marimbondos': ([lambda: T.wasp_nest(0), lambda: T.wasp_nest(1)], (22, CLEAR + 26), (0, CLEAR)),
    'cobra-cipo': ([lambda: T.hanging_snake(44, 0), lambda: T.hanging_snake(44, 1)], (20, CLEAR + 48), (0, CLEAR)),
}

# Who lives there, and the signs. Placed by the middle of the bottom edge.
SCENERY = {
    'mico': T.mico,
    'tucano': lambda: T.toucan(0),
    'placa-trilha': lambda: T.board(('TRILHA', 'DA ONÇA')),
    'placa-praia': lambda: T.board(('PRAIA', '500 m')),
    'placa-litoral': lambda: T.board(('PRAIA', '30 km')),
    'placa-onca': lambda: T.board(('CUIDADO', 'ONÇA'), 'warn'),
    # Empty, and as wide as the longest of the words the game writes on it ("COURS !", 29 pixels: tests/strings.test.ts).
    'placa-corra': lambda: T.board((), 'warn', room=29),
}

VINES = (100, 120, 140)

# The frames of the jaguar and the boss on her that the fight shows (tools/art/jaguar.py paints them, slowly, into the cache).
ONCA = ['run0+ride', 'run1+ride', 'run2+ride', 'run3+ride', 'run4+ride', 'run5+ride', 'run2+point', 'crouch+cast', 'leap+ride', 'fall+ride',
        'chew0+ride', 'chew1+ride', 'guard0+glare', 'guard1+glare', 'buck+ouch', 'stand+ouch', 'chew0', 'chew1', 'stand+thrown',
        'lurk+flat', 'dash0+flat', 'dash1+flat', 'dash2+flat', 'dash3+flat', 'dash4+flat', 'dash5+flat']

# The scenery of the deep forest as strips that repeat: part of the forest painter, how fast it
# goes by, how many planting slots wide it is and how wide a slot is, and whether it hangs in
# front of him. A strip with no slots is one view wide.
STRIPS = [
    ('back', 0.0, 0, 0, False),
    ('far', 0.3, 16, 30, False),
    ('mist', 0.0, 0, 0, False),
    ('mid', 0.55, 12, 46, False),
    ('shade', 0.0, 0, 0, False),
    ('rays', 0.2, 0, 0, False),
    ('near', 0.8, 8, 74, False),
    ('under', 0.9, 16, 30, False),
    ('trail', 1.0, 0, 0, False),
    ('top', 1.25, 5, 100, True),
    ('bottom', 1.35, 4, 120, True),
]
LAYER_OF = {'far': 1, 'mid': 2, 'near': 3, 'under': 4, 'top': 5, 'bottom': 6}


class Deep(jungle.Forest):
    """The forest at its deepest all the way along: what the test trail runs through."""

    def __init__(self, phase):
        super().__init__(phase)
        self.front_vines = False

    def at(self, x):
        return dict(p=0.2, d=1.0, dark=1.0, sea=0.0, road=0.0)


def strips(out_dir, forest=None, prefix='deep'):
    forest = forest or Deep('3-2')
    layers = []
    for part, factor, slots, slot, front in STRIPS:
        w = slots * slot or V
        if part in LAYER_OF:
            forest.loop = {LAYER_OF[part]: slots}
        canvas = Image.new('RGBA', (w, V), (0, 0, 0, 0))
        im = forest.view(0, front=front, only={part}, canvas=canvas)
        box = im.getbbox()
        if box is None:
            if prefix == 'deep':
                raise SystemExit(f'the strip "{part}" came out empty')
            continue        # where the forest is thin there is no mist and little shade
        y0, y1 = box[1], box[3]
        im.crop((0, y0, w, y1)).save(os.path.join(out_dir, f'jungle-{prefix}-{part}.png'))
        layers.append({'name': f'{prefix}-{part}', 'y': y0, 'factor': factor, 'w': w, 'h': y1 - y0, 'front': front})
    return layers, forest.kit


PIECE = 1024    # a long strip is cut into pictures this wide: no phone is asked for a texture wider than that


class Planted(jungle.Forest):
    """A phase of the game: the forest changes along it as the painter says, over the phase's own length."""

    def __init__(self, phase, length):
        jungle.LENGTH = float(length)
        super().__init__(phase)
        self.front_vines = False


class Shore(Planted):
    """The last of the forest, where the boss waits: as the end of phase 2, all the way along."""

    def at(self, x):
        return super().at(0.93 * jungle.LENGTH)


def _save_long(im, out_dir, name):
    """Cuts a long strip into pieces, cropped to the rows it uses. Returns its place for the view."""
    box = im.getbbox()
    if box is None:
        raise SystemExit(f'the strip "{name}" came out empty')
    y0, y1 = box[1], box[3]
    pieces = []
    for k, x in enumerate(range(0, im.width, PIECE)):
        part = im.crop((x, y0, min(x + PIECE, im.width), y1))
        part.save(os.path.join(out_dir, f'jungle-{name}-{k}.png'))
        pieces.append(part.width)
    return {'name': name, 'y': y0, 'h': y1 - y0, 'pieces': pieces}


def phase_strips(out_dir, phase, length):
    """The scenery of one phase, planted along its whole length: what changes on the way is in long strips,
    the rest is the deep forest's strips, shown as strongly as the forest is dense or dark there."""
    forest = Planted(phase, length)
    layers = []
    if phase == '3-1':
        # The country he has just left: sky, hills and fields, and the road on its bank until it swings away.
        back = forest.view(length * 0.6, only={'back'})
        back.crop((0, 0, V, 200)).save(os.path.join(out_dir, f'jungle-{phase}-back.png'))
        layers.append({'name': f'{phase}-back', 'y': 0, 'factor': 0, 'w': V, 'h': 200})
        end = int(0.36 * length * 0.5)
        road = Image.new('RGBA', (end, V), (0, 0, 0, 0))
        road.alpha_composite(forest.highway.crop((0, 0, min(end, forest.highway.width), jungle.HIGHWAY_H)), (0, jungle.HIGHWAY_Y))
        layers.append({**_save_long(road, out_dir, f'{phase}-road'), 'factor': 0.5})
    else:
        # The sea, and the dark of the forest that hides it and opens in gaps toward the end.
        forest.sky.crop((0, 0, V, 200)).save(os.path.join(out_dir, f'jungle-{phase}-back.png'))
        layers.append({'name': f'{phase}-back', 'y': 0, 'factor': 0, 'w': V, 'h': 200})
        wide = V + int(length * 0.2)
        curtain = Image.new('RGBA', (wide + V, V), (0, 0, 0, 0))
        for x in range(0, wide, V):
            tile = Image.new('RGBA', (V, V), (0, 0, 0, 0))
            forest._curtain(tile, x / 0.2)
            curtain.paste(tile, (x, 0))
        layers.append({**_save_long(curtain.crop((0, 0, wide, 200)), out_dir, f'{phase}-curtain'), 'factor': 0.2})
    by_part = {part: (factor, front) for part, factor, _, _, front in STRIPS}
    for part in ('far', 'mist', 'mid', 'shade', 'rays', 'near', 'under', 'trail', 'top', 'bottom'):
        factor, front = by_part[part]
        if part in ('far', 'mid', 'near'):
            canvas = Image.new('RGBA', (V + int(length * factor), V), (0, 0, 0, 0))
            layers.append({**_save_long(forest.view(0, only={part}, canvas=canvas), out_dir, f'{phase}-{part}'), 'factor': factor})
        else:
            # mist and shade follow the dark; the rays and the leaves in front come with the trees
            follow = {'mist': 'dark', 'shade': 'dark', 'rays': 'dense', 'top': 'dense', 'bottom': 'dense'}.get(part)
            layers.append({'use': f'deep-{part}', **({'follow': follow} if follow else {})})
    # how dark and how dense it is along the way, one number every 240 pixels
    xs = range(0, int(length) + 2 * V, V)
    dense = [1.0 if phase != '3-1' else max(0.0, min(1.0, (forest.at(x)['d'] - 0.4) / 0.25)) for x in xs]
    return {'layers': layers, 'dark': [round(forest.at(x)['dark'], 3) for x in xs], 'dense': [round(v, 3) for v in dense]}


def halves(im):
    """A bough in two pieces, for when it breaks."""
    mid = im.width // 2
    return im.crop((0, 0, mid, im.height)), im.crop((mid, 0, im.width, im.height))


if __name__ == '__main__':
    out_layers = os.path.join(ROOT, 'public', 'assets', 'scenery')
    out_sprites = os.path.join(ROOT, 'public', 'assets', 'sprites')
    items = []
    pictures = {}       # name -> [dx, dy, w, h] against the anchor of the thing
    sizes = {'perches': {}, 'hazards': {}, 'vines': list(VINES)}

    for name, (paint, row, inset, w, top, does) in PERCHES.items():
        im = paint()
        items.append((name, im))
        pictures[name] = [-inset, -row, im.width, im.height]
        sizes['perches'][name] = {'w': w, **({'top': top} if top is not None else {}), **does}
        if does.get('rotten'):
            for side, part in zip(('l', 'r'), halves(im)):
                items.append((f'{name}-{side}', part))
                pictures[f'{name}-{side}'] = [-inset + (0 if side == 'l' else im.width // 2), -row, part.width, part.height]

    for name, (paints, (w, h), (right, up)) in HAZARDS.items():
        for k, paint in enumerate(paints):
            im = paint()
            key = name if len(paints) == 1 else f'{name}-{k}'
            items.append((key, im))
            pictures[key] = [right, -up - im.height, im.width, im.height]
        sizes['hazards'][name] = [w, h]

    for name, paint in SCENERY.items():
        im = paint()
        items.append((name, im))
        pictures[name] = [-(im.width // 2), -im.height, im.width, im.height]
    for k in range(2):
        im = T.morpho(k)
        items.append((f'morpho-{k}', im))
        pictures[f'morpho-{k}'] = [-(im.width // 2), -(im.height // 2), im.width, im.height]

    for length in VINES:
        im, knot = T.swing_vine(length, 0)
        box = im.getbbox()
        im = im.crop((box[0], 0, box[2], im.height))
        items.append((f'vine-{length}', im))
        # It turns about the point it hangs from: 60 across the painter's picture, 2 down.
        pictures[f'vine-{length}'] = [-(60 - box[0]), -2, im.width, im.height]

    # The river: water that repeats, and a bank for each side of it.
    water = T.river(96)
    water.crop((8, 0, 88, 50)).save(os.path.join(out_layers, 'jungle-water.png'))
    for side, box in (('l', (0, 0, 5, 50)), ('r', (91, 0, 96, 50))):
        items.append((f'bank-{side}', water.crop(box)))
        pictures[f'bank-{side}'] = [0, 0, 5, 50]

    layers, kit = strips(out_layers)
    # Each phase's own scenery, as long as the phase's map says it is.
    phases = {}
    for phase in ('3-1', '3-2'):
        path = os.path.join(ROOT, 'public', 'assets', 'levels', f'{phase}.json')
        if not os.path.exists(path):
            continue
        marks = next(l for l in json.load(open(path))['layers'] if l['name'] == 'marks')['objects']
        length = next(m['x'] for m in marks if m['name'] == 'finish') + 260
        phases[phase] = phase_strips(out_layers, phase, length)
    # The boss waits where phase 2 ends: the same thin forest with the sea behind it, as strips that repeat.
    shore = Shore('3-2', 8000)
    shore.loop = {}
    phases['3-3'] = {'layers': strips(out_layers, shore, 'shore')[0], 'dark': [0, 0], 'dense': [1, 1]}

    # The jaguar and her rider, frame by frame, with where his seat, helmet and hand are in each.
    cache = os.path.join(HERE, '.cache', 'jaguar')
    os.makedirs(cache, exist_ok=True)
    onca_items, onca = [], {}
    for what in ONCA:
        base = os.path.join(cache, what.replace('+', '-'))
        if not os.path.exists(base + '.png'):
            import jaguar
            im, info = jaguar.make(what)
            im.save(base + '.png')
            json.dump(info, open(base + '.json', 'w'))
        info = json.load(open(base + '.json'))
        key = what.replace('+', '-')
        onca_items.append((key, Image.open(base + '.png').convert('RGBA')))
        onca[key] = {'seat': info.get('seat', info.get('x0')), 'feet': info['feet'], **({k: info[k] for k in ('hand', 'nose') if k in info})}
    onca_items.append(('steak', T.steak()))
    sheet, frames = pack(onca_items)
    sheet.save(os.path.join(out_sprites, 'onca.png'))
    with open(os.path.join(out_sprites, 'onca.json'), 'w') as f:
        json.dump({'frames': frames, 'meta': {'app': 'tools/art/build_jungle.py', 'image': 'onca.png', 'format': 'RGBA8888', 'size': {'w': sheet.width, 'h': sheet.height}, 'scale': '1'}}, f, indent=1)
    with open(os.path.join(ROOT, 'src', 'views', 'onca.json'), 'w') as f:
        json.dump(onca, f, indent=1)
        f.write('\n')
    for k in range(2):      # a trunk for the brackets of fungus to grow on
        im = kit.get('trunk-mid', k)
        items.append((f'tronco-{k}', im))
        pictures[f'tronco-{k}'] = [-(im.width // 2), -im.height, im.width, im.height]

    sheet, frames = pack(items)
    sheet.save(os.path.join(out_sprites, 'jungle.png'))
    with open(os.path.join(out_sprites, 'jungle.json'), 'w') as f:
        json.dump({'frames': frames, 'meta': {'app': 'tools/art/build_jungle.py', 'image': 'jungle.png', 'format': 'RGBA8888', 'size': {'w': sheet.width, 'h': sheet.height}, 'scale': '1'}}, f, indent=1)

    with open(os.path.join(ROOT, 'src', 'views', 'jungle.json'), 'w') as f:
        json.dump({'pictures': pictures, 'layers': layers, 'phases': phases, 'water': {'y': jungle.FLOOR_Y + 4, 'w': 80, 'h': 46}}, f, indent=1)
        f.write('\n')
    with open(os.path.join(ROOT, 'src', 'game', 'jungleSizes.json'), 'w') as f:
        json.dump(sizes, f, indent=1)
        f.write('\n')
    print(len(items), 'pictures, sheet', sheet.size, '|', len(layers), 'strips')
    if '--sheet' in sys.argv:
        big = Image.new('RGBA', sheet.size, (30, 78, 62, 255))
        big.alpha_composite(sheet)
        big.resize((sheet.width * 3, sheet.height * 3), Image.NEAREST).save(os.path.join(HERE, '.cache', 'jungle-sheet.png'))

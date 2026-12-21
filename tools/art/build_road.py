"""Paints the road of Scenario 2 for the game: its scenery and its traffic, at night and at dawn.

    python3 tools/art/build_road.py           # about a minute
    python3 tools/art/build_road.py --sheet   # also writes enlarged contact sheets for review

Writes public/assets/scenery/road-<night|dawn>-<layer>.png, the atlases
public/assets/sprites/vehicles-<night|dawn>.png with their .json, src/views/road.json
(where each scenery layer sits and how fast it goes by) and src/game/vehicleSizes.json
(the size of every vehicle and the roofs it offers).

A vehicle's name in the game is "<kind>:<paint>". The kind decides what can be stood on,
so a load that changes the roof is part of the kind ("suv+box"); the paint never does.
"""
import json
import os
import sys

from PIL import Image

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, HERE)
import road  # noqa: E402
import road_things as T  # noqa: E402
import truck as K  # noqa: E402
import vehicles as V  # noqa: E402
from paint import C, Painter, pixels  # noqa: E402

ROOT = os.path.dirname(os.path.dirname(HERE))
PAD = 2
SHEET_W = 512
TODS = ('night', 'dawn')

# kind -> paint -> how it is painted
FLEET = {
    'hatch': {p: (lambda t, p=p: V.hatch(t, p)) for p in ('white', 'red', 'graphite', 'blue')},
    'suv': {p: (lambda t, p=p: V.suv(t, p)) for p in ('silver', 'navy', 'red', 'white', 'black')},
    'suv+box': {p: (lambda t, p=p: V.suv(t, p, 'box')) for p in ('white', 'silver')},
    'suv+bikes': {p: (lambda t, p=p: V.suv(t, p, 'bikes')) for p in ('black', 'navy')},
    'square': {'graphite': lambda t: V.suv_box(t, 'graphite', 'white'), 'red': lambda t: V.suv_box(t, 'red', 'black'), 'green': lambda t: V.suv_box(t, 'green', 'white')},
    'pickup': {p: (lambda t, p=p: V.pickup(t, p)) for p in ('white', 'red', 'silver')},
    'pickup+gas': {p: (lambda t, p=p: V.pickup(t, p, 'gas')) for p in ('silver', 'white')},
    'fusca': {p: (lambda t, p=p: V.fusca(t, p)) for p in ('blue', 'cream', 'yellow')},
    'fusca-bare': {p: (lambda t, p=p: V.fusca(t, p, False)) for p in ('yellow', 'cream')},
    'kombi': {p: (lambda t, p=p: V.kombi(t, p)) for p in ('red', 'green')},
    'kombi+mattress': {'blue': lambda t: V.kombi(t, 'blue', 'mattress')},
    'lorry': {'pe-na-estrada': lambda t: V.lorry(t), 'saudade': lambda t: V.lorry(t, 'red', 'cream', 'navy', 'SAUDADE DE CASA')},
    'lorry+crate': {'devagar': lambda t: V.lorry(t, 'navy', 'blue', 'red', 'DEVAGAR E SEMPRE', True), 'pe-na-estrada': lambda t: V.lorry(t, stack=True)},
    'coach': {'litoral': lambda t: V.coach(t), 'expresso': lambda t: V.coach(t, ('red', 'navy'), 'EXPRESSO'), 'serra-mar': lambda t: V.coach(t, ('green', 'yellow'), 'SERRA MAR')},
    'motoboy': {p: (lambda t, p=p: V.motoboy(t, p)) for p in ('red', 'yellow')},
}

# The signs on the far verge, by the name the levels call them.
SIGNS = {'praia-180': ('LITORAL', 'PRAIA 180 km'), 'saida': ('SAÍDA',), 'praia-90': ('LITORAL', 'PRAIA 90 km'), 'pedagio': ('PEDÁGIO',)}


def moonlit(im):
    """The same picture under the moon: a little darker and bluer, the outline untouched."""
    import numpy as np
    a = np.array(im).astype(float)
    a[..., 0] *= 0.74
    a[..., 1] *= 0.80
    a[..., 2] = np.minimum(255, a[..., 2] * 1.02 + 6)
    return Image.fromarray(a.astype('uint8'), 'RGBA')


# Seconds a rider puts up with a passenger on his box before he swerves away.
SHY = {'motoboy': 0.45}


def glow(kind, tod):
    """The light a lamp throws, in a few flat steps so it stays pixel art."""
    strength = 1.0 if tod == 'night' else 0.5
    if kind == 'head':     # a pool on the road ahead
        P = Painter(60, 12)
        P.ell((2, 1, 58, 11), C('#fff2b0', int(60 * strength)), blur=1.2)
        P.ell((2, 3, 40, 9), C('#fff6c8', int(70 * strength)), blur=1.0)
    elif kind == 'flare':  # the lamp itself
        P = Painter(11, 11)
        P.ell((1, 1, 10, 10), C('#fff6c8', int(110 * strength)), blur=1.2)
        P.rect(0, 5, 11, 6, C('#ffffff', int(200 * strength)))
        P.rect(5, 1, 6, 10, C('#ffffff', int(200 * strength)))
    else:                  # brake lights: red, and the same at any hour, because they are a warning
        P = Painter(15, 11)
        P.ell((0.5, 0.5, 14.5, 10.5), C('#ff2a1e', 110), blur=1.4)
        P.ell((4, 3, 11, 8), C('#ff6a4a', 230), blur=0.6)
        P.ell((6, 4.4, 9, 6.6), C('#fff0d8', 255))
    return pixels(P, colors=5, hard=False, alpha_steps=4)


def pack(items):
    """Shelf packing, tallest first. Returns the sheet and the atlas frames."""
    order = sorted(items, key=lambda o: -o[1].height)
    x = y = PAD
    row_h = 0
    places = {}
    for name, im in order:
        if x + im.width + PAD > SHEET_W:
            x, y, row_h = PAD, y + row_h + PAD, 0
        places[name] = (x, y)
        x += im.width + PAD
        row_h = max(row_h, im.height)
    sheet = Image.new('RGBA', (SHEET_W, y + row_h + PAD), (0, 0, 0, 0))
    frames = {}
    for name, im in sorted(items):
        px, py = places[name]
        sheet.alpha_composite(im, (px, py))
        frames[name] = {
            'frame': {'x': px, 'y': py, 'w': im.width, 'h': im.height}, 'rotated': False, 'trimmed': False,
            'spriteSourceSize': {'x': 0, 'y': 0, 'w': im.width, 'h': im.height}, 'sourceSize': {'w': im.width, 'h': im.height},
        }
    return sheet, frames


if __name__ == '__main__':
    out_layers = os.path.join(ROOT, 'public', 'assets', 'scenery')
    out_sprites = os.path.join(ROOT, 'public', 'assets', 'sprites')
    sizes = {}
    layers = []
    for tod in TODS:
        for name, fn in road.LAYERS.items():
            im, top = fn(tod)
            if im.mode == 'RGBA' and im.getpixel((0, 0))[3] == 0:
                # a tile sprite wraps: an open top edge would pick up the row at the bottom,
                # which the road covers anyway
                im.paste((0, 0, 0, 0), (0, im.height - 1, im.width, im.height))
            im.save(os.path.join(out_layers, 'road-%s-%s.png' % (tod, name)))
            if tod == TODS[0]:
                layers.append({'name': name, 'y': top, 'factor': road.SPEED[name], 'w': im.width, 'h': im.height})
        items = [('glow-' + k, glow(k, tod)) for k in ('head', 'flare', 'brake')]
        for kind, paints in FLEET.items():
            for paint, fn in paints.items():
                im, info = fn(tod)
                items.append(('%s:%s' % (kind, paint), im))
                decks = [list(d) for d in (info.get('decks') or [tuple(info['deck']) + (info['top'],)])]
                size = {'w': im.width, 'h': im.height, 'decks': decks}
                for x, y, lamp in info.get('lamps', []):
                    size[lamp] = [x, y]
                if info.get('bouncy'):
                    size['bouncy'] = True
                if kind in SHY:
                    size['shy'] = SHY[kind]
                if kind in sizes and sizes[kind] != size:
                    raise SystemExit('%s:%s is not the size of the other paints of its kind: %r against %r' % (kind, paint, size, sizes[kind]))
                sizes[kind] = size
        # What lives on the road goes in a sheet of its own. It is painted once; the night only dims it.
        things = [(name, fn()) for name, fn in sorted(T.ALL.items())]
        things += [('tyre-0', K.tyre(0)), ('tyre-1', K.tyre(1)), ('spanner', K.spanner()), ('puff', K.puff(9)), ('soot', K.puff(12, True)), ('star', K.star())]
        if tod == 'night':
            things = [(name, moonlit(im)) for name, im in things]
        for name, lines in SIGNS.items():
            things.append(('sign-' + name, road.sign(tod, lines)))
        for state in ('drive', 'throw', 'hit'):
            im, info = K.boss_truck(tod, state)
            things.append(('boss-truck:' + state, im))
            # The boss's lorry is a vehicle like the others for the rules: it has roofs. Its picture is with the things.
            sizes['boss-truck'] = {'w': im.width, 'h': im.height, 'decks': [list(d) for d in info['decks']], **{lamp: [x, y] for x, y, lamp in info['lamps']}}
        tsheet, tframes = pack(things)
        tsheet.save(os.path.join(out_sprites, 'road-things-%s.png' % tod))
        with open(os.path.join(out_sprites, 'road-things-%s.json' % tod), 'w') as f:
            json.dump({'frames': tframes, 'meta': {'app': 'tools/art/build_road.py', 'image': 'road-things-%s.png' % tod, 'format': 'RGBA8888', 'size': {'w': tsheet.width, 'h': tsheet.height}, 'scale': '1'}}, f, indent=1)
        sheet, frames = pack(items)
        sheet.save(os.path.join(out_sprites, 'vehicles-%s.png' % tod))
        with open(os.path.join(out_sprites, 'vehicles-%s.json' % tod), 'w') as f:
            json.dump({'frames': frames, 'meta': {'app': 'tools/art/build_road.py', 'image': 'vehicles-%s.png' % tod, 'format': 'RGBA8888', 'size': {'w': sheet.width, 'h': sheet.height}, 'scale': '1'}}, f, indent=1)
        print(tod, len(items), 'pictures, atlas', sheet.size)
        if '--sheet' in sys.argv:
            big = Image.new('RGBA', sheet.size, (70, 110, 120, 255))
            big.alpha_composite(sheet)
            os.makedirs(os.path.join(HERE, '.cache'), exist_ok=True)
            big.resize((sheet.width * 2, sheet.height * 2), Image.NEAREST).save(os.path.join(HERE, '.cache', 'vehicles-%s-sheet.png' % tod))
    with open(os.path.join(ROOT, 'src', 'game', 'vehicleSizes.json'), 'w') as f:
        f.write('{\n' + ',\n'.join('  %s: %s' % (json.dumps(k), json.dumps(v)) for k, v in sorted(sizes.items())) + '\n}\n')
    with open(os.path.join(ROOT, 'src', 'views', 'road.json'), 'w') as f:
        json.dump({'layers': layers, 'paints': {k: sorted(v) for k, v in sorted(FLEET.items())}}, f, indent=1)
        f.write('\n')

"""Paints the backgrounds, obstacles and props of Scenario 1.

    python3 tools/art/build_scenery.py           # about half a minute
    python3 tools/art/build_scenery.py --sheet   # also writes an enlarged contact sheet for review

Writes public/assets/scenery/*.png (one picture per background layer), the atlas
public/assets/sprites/objects.png with objects.json, and src/views/objects.json, which
tells the game where each picture sits relative to the thing it shows.
"""
import json
import os
import sys
from multiprocessing import Pool

from PIL import Image

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, HERE)
import avenue  # noqa: E402
import boss  # noqa: E402
import corridor  # noqa: E402
import flags  # noqa: E402
import objects  # noqa: E402
import perches  # noqa: E402
import scenery  # noqa: E402
import walks  # noqa: E402

LAYERS = {**scenery.LAYERS, **corridor.LAYERS, **avenue.LAYERS, **walks.LAYERS}
OBJECTS = {**objects.ALL, **perches.ALL, **boss.ALL, 'flag-pair': flags.pair}

ROOT = os.path.dirname(os.path.dirname(HERE))
PAD = 2
SHEET_W = 512


def render_object(name):
    im, dx, dy = OBJECTS[name]()
    return name, im, dx, dy


def render_layer(name):
    return name, LAYERS[name]()


if __name__ == '__main__':
    out_layers = os.path.join(ROOT, 'public', 'assets', 'scenery')
    out_sprites = os.path.join(ROOT, 'public', 'assets', 'sprites')
    os.makedirs(out_layers, exist_ok=True)
    with Pool(os.cpu_count()) as pool:
        layers = pool.map(render_layer, list(LAYERS), chunksize=1)
        objs = pool.map(render_object, list(OBJECTS), chunksize=1)
    for name, im in layers:
        im.save(os.path.join(out_layers, name + '.png'), optimize=True)

    # shelf packing, tallest first
    order = sorted(objs, key=lambda o: -o[1].height)
    x = y = PAD
    row_h = 0
    places = {}
    for name, im, dx, dy in order:
        if x + im.width + PAD > SHEET_W:
            x, y, row_h = PAD, y + row_h + PAD, 0
        places[name] = (x, y)
        x += im.width + PAD
        row_h = max(row_h, im.height)
    sheet = Image.new('RGBA', (SHEET_W, y + row_h + PAD), (0, 0, 0, 0))
    frames, anchors = {}, {}
    for name, im, dx, dy in sorted(objs):
        px, py = places[name]
        sheet.alpha_composite(im, (px, py))
        frames[name] = {
            'frame': {'x': px, 'y': py, 'w': im.width, 'h': im.height}, 'rotated': False, 'trimmed': False,
            'spriteSourceSize': {'x': 0, 'y': 0, 'w': im.width, 'h': im.height}, 'sourceSize': {'w': im.width, 'h': im.height},
        }
        anchors[name] = [dx, dy, im.width, im.height]
    sheet.save(os.path.join(out_sprites, 'objects.png'), optimize=True)
    perches.life()[0].save(os.path.join(out_sprites, 'life.png'))
    with open(os.path.join(out_sprites, 'objects.json'), 'w') as f:
        json.dump({'frames': frames, 'meta': {'app': 'tools/art/build_scenery.py', 'image': 'objects.png', 'format': 'RGBA8888', 'size': {'w': sheet.width, 'h': sheet.height}, 'scale': '1'}}, f, indent=1)
    with open(os.path.join(ROOT, 'src', 'views', 'objects.json'), 'w') as f:
        f.write('{\n' + ',\n'.join('  %s: %s' % (json.dumps(k), json.dumps(v)) for k, v in sorted(anchors.items())) + '\n}\n')
    print(len(layers), 'layers,', len(objs), 'objects, atlas', sheet.size)
    if '--sheet' in sys.argv:
        big = Image.new('RGBA', sheet.size, (70, 110, 120, 255))
        big.alpha_composite(sheet)
        os.makedirs(os.path.join(HERE, '.cache'), exist_ok=True)
        big.resize((sheet.width * 2, sheet.height * 2), Image.NEAREST).save(os.path.join(HERE, '.cache', 'objects-sheet.png'))

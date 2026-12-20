"""Renders Adorninho's sprite sheet and the pickups.

    python3 tools/art/build_sprites.py          # about 8 minutes on 4 cores the first time
    python3 tools/art/build_sprites.py --sheet  # also writes an enlarged contact sheet for review

Writes public/assets/sprites/adorninho.png and adorninho.json (Aseprite's JSON format, with
one tag per animation, such as "office-run" or "aloha-slide"), plus pao.png and hibiscus.png.
Anyone can repaint the PNG in Aseprite and the game picks it up with no code change.
Rendered frames are cached in tools/art/.cache, keyed by outfit and pose.
"""
import hashlib
import json
import os
import sys
from multiprocessing import Pool

from PIL import Image

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, HERE)
import adorninho as A  # noqa: E402
import anims  # noqa: E402
import props  # noqa: E402

ROOT = os.path.dirname(os.path.dirname(HERE))
OUT = os.path.join(ROOT, 'public', 'assets', 'sprites')
CACHE = os.path.join(HERE, '.cache')
CELL, PAD, COLS = 64, 1, 10


def frame_list():
    """(tag, outfit, pose, duration ms, x shift) for every frame, in sheet order."""
    frames = []
    for outfit in ('office', 'aloha'):
        for name, (count, fn, ms, shift) in anims.ANIMS.items():
            for i in range(count):
                frames.append((f'{outfit}-{name}', outfit, fn(i), ms, shift))
    for i in range(4):
        frames.append(('rip', 'office' if i == 0 else 'rip', anims.rip(i), [160, 110, 150, 150][i], 0))
    return frames


def render(job):
    tag, outfit, pose, ms, shift = job
    with open(os.path.join(HERE, 'adorninho.py'), 'rb') as f:
        model = hashlib.sha1(f.read()).hexdigest()
    key = hashlib.sha1(json.dumps([model, outfit, pose, shift], sort_keys=True, default=str).encode()).hexdigest()[:16]
    path = os.path.join(CACHE, key + '.png')
    if not os.path.exists(path):
        A.sprite(outfit, pose, shift=shift).save(path)
    return path


if __name__ == '__main__':
    os.makedirs(OUT, exist_ok=True)
    os.makedirs(CACHE, exist_ok=True)
    frames = frame_list()
    with Pool(os.cpu_count()) as pool:
        paths = pool.map(render, frames, chunksize=1)
    step = CELL + PAD * 2
    rows = (len(frames) + COLS - 1) // COLS
    sheet = Image.new('RGBA', (COLS * step, rows * step), (0, 0, 0, 0))
    meta_frames, tags = [], []
    for k, ((tag, outfit, pose, ms, shift), path) in enumerate(zip(frames, paths)):
        x, y = (k % COLS) * step + PAD, (k // COLS) * step + PAD
        sheet.alpha_composite(Image.open(path).convert('RGBA'), (x, y))
        meta_frames.append({
            'filename': str(k), 'frame': {'x': x, 'y': y, 'w': CELL, 'h': CELL}, 'rotated': False, 'trimmed': False,
            'spriteSourceSize': {'x': 0, 'y': 0, 'w': CELL, 'h': CELL}, 'sourceSize': {'w': CELL, 'h': CELL}, 'duration': ms,
        })
        if tags and tags[-1]['name'] == tag:
            tags[-1]['to'] = k
        else:
            tags.append({'name': tag, 'from': k, 'to': k, 'direction': 'forward'})
    sheet.save(os.path.join(OUT, 'adorninho.png'), optimize=True)
    with open(os.path.join(OUT, 'adorninho.json'), 'w') as f:
        json.dump({'frames': meta_frames, 'meta': {
            'app': 'tools/art/build_sprites.py', 'image': 'adorninho.png', 'format': 'RGBA8888',
            'size': {'w': sheet.width, 'h': sheet.height}, 'scale': '1', 'frameTags': tags,
            'feetRow': A.FEET_ROW,
        }}, f, indent=1)
    props.pao().save(os.path.join(OUT, 'pao.png'))
    props.hibiscus().save(os.path.join(OUT, 'hibiscus.png'))
    print(len(frames), 'frames,', len(tags), 'tags, sheet', sheet.size)
    if '--sheet' in sys.argv:
        big = Image.new('RGBA', sheet.size, (38, 110, 120, 255))
        big.alpha_composite(sheet)
        big.resize((sheet.width * 3, sheet.height * 3), Image.NEAREST).save(os.path.join(HERE, '.cache', 'contact-sheet.png'))

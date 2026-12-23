"""Builds the atlas of the final boss: the excavator in every pose, the same flushed red for when
it has broken down, what is left of it once the small one has driven out, the small one, and
the wave of sand its hammer sends.

    python3 tools/art/build_excavator.py

Writes public/assets/sprites/escavadeira.png and .json, and src/views/escavadeira.json, which
says where things are in each picture: the middle of the boss's head ('seat'), the row of the
sand ('feet'), where the tool at the end of the arm is ('tip'), and the top of the exhaust
('stack'), which is where its smoke comes from.
"""
import json
import os
import sys

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, HERE)
import excavator  # noqa: E402
from build_road import pack  # noqa: E402

ROOT = os.path.dirname(os.path.dirname(HERE))

if __name__ == '__main__':
    items, where = [], {}
    for pose in excavator.POSES:
        im, info = excavator.make(pose)
        items.append((f'big-{pose}', im))
        items.append((f'big-{pose}-red', excavator.alarm(im)))
        where[f'big-{pose}'] = where[f'big-{pose}-red'] = {'seat': info['seat'], 'feet': info['feet'], 'tip': list(info['tip']), 'stack': list(info['stack'])}
    # Turned round, for the sweeps that come from behind him.
    for pose in ('drive0', 'drive1', 'reach', 'bite'):
        im, info = excavator.make(pose, right=True)
        items.append((f'big-{pose}-r', im))
        items.append((f'big-{pose}-r-red', excavator.alarm(im)))
        where[f'big-{pose}-r'] = where[f'big-{pose}-r-red'] = {'seat': info['seat'], 'feet': info['feet'], 'tip': list(info['tip']), 'stack': list(info['stack'])}
    im, info = excavator.make('stuck', rider=False)
    items.append(('big-wreck', im))
    where['big-wreck'] = {'seat': info['seat'], 'feet': info['feet'], 'tip': list(info['tip']), 'stack': list(info['stack'])}
    for pose in excavator.MINI:
        im, info = excavator.mini(pose)
        items.append((f'mini-{pose}', im))
        where[f'mini-{pose}'] = {'seat': info['seat'], 'feet': info['feet']}
    for f in range(2):
        items.append((f'vaga-{f}', excavator.ripple(f)))
    # What the exhaust puffs out once the machine has broken down.
    for k in range(excavator.PUFFS):
        items.append((f'fumo-{k}', excavator.puff(k)))
    # What he swings in the first two phases.
    items.append(('bola', excavator.ball()))
    items.append(('elo', excavator.link()))
    sheet, frames = pack(items)
    out = os.path.join(ROOT, 'public', 'assets', 'sprites')
    sheet.save(os.path.join(out, 'escavadeira.png'))
    with open(os.path.join(out, 'escavadeira.json'), 'w') as f:
        json.dump({'frames': frames, 'meta': {'app': 'tools/art/build_excavator.py', 'image': 'escavadeira.png', 'format': 'RGBA8888', 'size': {'w': sheet.width, 'h': sheet.height}, 'scale': '1'}}, f, indent=1)
    with open(os.path.join(ROOT, 'src', 'views', 'escavadeira.json'), 'w') as f:
        json.dump(where, f, indent=1)
        f.write('\n')
    print(f'escavadeira: {len(items)} pictures, {sheet.width}x{sheet.height}')

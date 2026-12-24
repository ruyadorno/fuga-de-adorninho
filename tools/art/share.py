"""What a shared link shows: the key art of the link preview, the page's icons and the
photographs on the postcards.

    node tools/art/photos.cjs     # first, with the dev server running: the photographs
    python3 tools/art/share.py    # then this (under a second)

Everything here is put together from the game's own pictures. The photographs are the game
played by its test bot (tools/art/photos/), the lettering is the title's own, and the face on
the icon is a frame of Adorninho's sheet.
"""
import json
import os
import sys

from PIL import Image

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from paint import text  # noqa: E402

ROOT = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
PHOTOS = os.path.join(ROOT, 'tools', 'art', 'photos')
PUBLIC = os.path.join(ROOT, 'public')
ASSETS = os.path.join(PUBLIC, 'assets')
OUT = os.path.join(ASSETS, 'share')

# A postcard's picture is the size of a story picture, so the two can stand in for each other.
CARD_W, CARD_H = 240, 176
# The rows of each photograph that go on its postcard: his feet and what he stands on stay in.
CARD_TOP = {'city': 52, 'road': 54, 'forest': 56, 'beach': 44}

# The key art is drawn at a third of its size and enlarged, like everything else in the game.
KEY_W, KEY_H, KEY_SCALE = 400, 210, 3
# The journey from left to right, and the column and the row of each photograph its slice starts
# at. The road starts higher up, so that he is in the air under the title and not behind it.
JOURNEY = (('city', 22, 24), ('road', 44, 2), ('forest', 18, 24), ('beach', 28, 24))
SLICE = KEY_W // len(JOURNEY)
SLANT = 26
BAND = 20
INK = (20, 12, 44, 255)


def photo(name):
    return Image.open(os.path.join(PHOTOS, f'{name}.png')).convert('RGBA')


def postcards():
    for name, top in CARD_TOP.items():
        photo(name).crop((0, top, CARD_W, top + CARD_H)).save(os.path.join(OUT, f'photo-{name}.png'))


# The line under the key art, in each language the game speaks (src/strings/).
KEY_WORDS = {'en': 'PLAY FREE IN YOUR BROWSER', 'pt': 'JOGUE GRÁTIS NO NAVEGADOR', 'fr': 'JOUE GRATUITEMENT DANS TON NAVIGATEUR'}


def key_art(lang='en'):
    """Four slices of the way, the city on the left and the beach on the right, under the title."""
    tail = '' if lang == 'en' else '-' + lang
    art = Image.new('RGBA', (KEY_W, KEY_H), INK)
    shots = [(photo(name), x0, y0) for name, x0, y0 in JOURNEY]
    out = art.load()
    for y in range(KEY_H - BAND):
        lean = SLANT * (1 - y / (KEY_H - BAND)) - SLANT / 2
        for x in range(KEY_W):
            at = x - lean
            k = min(len(shots) - 1, max(0, int(at // SLICE)))
            edge = at - k * SLICE
            if k > 0 and edge < 2:
                out[x, y] = (255, 255, 255, 255)       # a white cut between two places
                continue
            im, x0, y0 = shots[k]
            out[x, y] = im.getpixel((min(239, max(0, int(x - k * SLICE + x0 - (SLANT / 2 if k else 0)))), y + y0))
    logo = Image.open(os.path.join(ASSETS, 'scenery', f'title-logo{tail}.png')).convert('RGBA')
    art.alpha_composite(logo, ((KEY_W - logo.width) // 2, 4))
    text(art, KEY_W // 2, KEY_H - BAND + 6, KEY_WORDS[lang], (255, 210, 58, 255), 'arcade', center=True, tall=True)
    art.resize((KEY_W * KEY_SCALE, KEY_H * KEY_SCALE), Image.NEAREST).convert('RGB').save(os.path.join(OUT, f'key-art{tail}.png'))


def face():
    """Adorninho's head and shoulders on the colours of the title, 32 pixels square."""
    meta = json.load(open(os.path.join(ASSETS, 'sprites', 'adorninho.json')))
    tag = next(t for t in meta['meta']['frameTags'] if t['name'] == 'aloha-idle')
    f = meta['frames'][tag['from']]['frame']
    sheet = Image.open(os.path.join(ASSETS, 'sprites', 'adorninho.png')).convert('RGBA')
    head = sheet.crop((f['x'] + 16, f['y'] + 11, f['x'] + 48, f['y'] + 43))
    stops = ((0.0, (255, 226, 110)), (0.55, (255, 150, 60)), (1.0, (226, 56, 106)))
    icon = Image.new('RGBA', (32, 32))
    px = icon.load()
    for y in range(32):
        t = y / 31
        (t0, a), (t1, b) = next((s, e) for s, e in zip(stops, stops[1:]) if s[0] <= t <= e[0])
        u = (t - t0) / (t1 - t0)
        row = tuple(int(round(a[i] + (b[i] - a[i]) * u)) for i in range(3)) + (255,)
        for x in range(32):
            px[x, y] = row
    icon.alpha_composite(head)
    return icon


APP = 64


def running():
    """
    Adorninho at full size, running on the beach at midday: the app's icon, 64 pixels square.
    The beach is the game's own, without its crowd and with the sea drawn up close behind him,
    so that sky, sea and sand all fit in a square that he nearly fills.
    """
    def layer(name):
        return Image.open(os.path.join(ASSETS, 'scenery', f'beach-noon-{name}.png')).convert('RGBA')

    # The beach as the game stacks it (src/views/beach.json), 240 high.
    scene = Image.new('RGBA', (APP, 240))
    left = 87
    scene.alpha_composite(layer('sky').crop((left, 0, left + APP, 106)), (0, 0))
    scene.alpha_composite(layer('coast').crop((96 + left, 0, 96 + left + APP, 52)), (0, 53))
    scene.alpha_composite(layer('sea').crop((left, 0, left + APP, 66)), (0, 104))
    scene.alpha_composite(layer('back').crop((left, 0, left + APP, 26)), (0, 164))
    scene.alpha_composite(layer('lane').crop((left, 0, left + APP, 52)), (0, 188))
    icon = Image.new('RGBA', (APP, APP))
    # The sky down to the horizon, with the lighthouse on it.
    icon.alpha_composite(scene.crop((0, 82, APP, 104)), (0, 0))
    # The sea, all of its colours in a third of its height.
    for y in range(16):
        icon.alpha_composite(scene.crop((0, 104 + int(y * 54 / 16), APP, 105 + int(y * 54 / 16))), (0, 22 + y))
    # Wet sand, dry sand, and the lane he runs on.
    icon.alpha_composite(scene.crop((0, 164, APP, 176)), (0, 38))
    icon.alpha_composite(scene.crop((0, 188, APP, 202)), (0, 50))
    # The line of foam where the sea meets the sand.
    px = icon.load()
    for x in range(APP):
        dip = (0, 0, 1, 1, 1, 0, 0, 0, 1, 1, 0, 0, 0, 1, 1, 1)[x % 16]
        px[x, 37 + dip] = (255, 255, 255, 255)
        px[x, 38 + dip] = (232, 250, 250, 255)
    meta = json.load(open(os.path.join(ASSETS, 'sprites', 'adorninho.json')))
    tag = next(t for t in meta['meta']['frameTags'] if t['name'] == 'aloha-run')
    f = meta['frames'][tag['from'] + 3]['frame']               # both feet wide and near the sand: the pose Ruy picked
    hero = Image.open(os.path.join(ASSETS, 'sprites', 'adorninho.png')).convert('RGBA').crop((f['x'], f['y'], f['x'] + f['w'], f['y'] + f['h']))
    box = hero.getbbox()
    hero = hero.crop(box)
    feet = 60
    x0 = (APP - hero.width) // 2
    # His shadow on the sand.
    shadow = Image.new('RGBA', (APP, APP))
    sp = shadow.load()
    for y in range(feet - 2, feet + 2):
        half = 13 if y in (feet - 1, feet) else 10
        for x in range(APP // 2 - half, APP // 2 + half):
            sp[x, y] = (150, 104, 60, 110)
    icon.alpha_composite(shadow)
    icon.alpha_composite(hero, (x0, feet - hero.height))
    return icon


def icons():
    """The browser tab shows his face; a phone's home screen shows him whole, running on the beach."""
    face().resize((64, 64), Image.NEAREST).convert('RGB').save(os.path.join(PUBLIC, 'favicon.png'))
    app = running()
    for name, size in (('apple-touch-icon.png', 180), ('icon-192.png', 192), ('icon-512.png', 512)):
        k = -(-size // APP)                                       # whole game pixels, then trimmed evenly
        im = app.resize((APP * k, APP * k), Image.NEAREST)
        cut = (APP * k - size) // 2
        im.crop((cut, cut, cut + size, cut + size)).convert('RGB').save(os.path.join(PUBLIC, name))


if __name__ == '__main__':
    os.makedirs(OUT, exist_ok=True)
    postcards()
    for lang in KEY_WORDS:
        key_art(lang)
    icons()
    print('share: postcards', ', '.join(CARD_TOP), '| key art', f'{KEY_W * KEY_SCALE}x{KEY_H * KEY_SCALE}', '| icons')

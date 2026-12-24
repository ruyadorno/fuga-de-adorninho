"""The stickers of the album, and the picture a shared sticker shows in a chat.

    python3 tools/art/stickers.py    # under a second

A sticker is 38 pixels square: a dark edge, a white border, and a field of 32 by 32 in the
colour of its kind (journey, skill, collection, secret). What is on the field is cut from the
game's own sheets at their own size, or drawn here when the game has no picture of it (a clock,
a ticket, a cup of coffee). The order is the album's, which is STICKERS in src/game/stickers.ts:
`tests/stickers.test.ts` checks that the two agree.

Writes public/assets/sprites/stickers.png (five to a row) and, for the page each sticker has on
the site, public/assets/share/sticker-<id>.png.
"""
import json
import math
import os
import sys

from PIL import Image, ImageDraw

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from paint import text  # noqa: E402

ROOT = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
ASSETS = os.path.join(ROOT, 'public', 'assets')
SPRITES = os.path.join(ASSETS, 'sprites')

SIDE = 38
FIELD = 32
COLUMNS = 5
INK = (26, 16, 36, 255)
WHITE = (255, 255, 255, 255)

# The album's order. Keep it the same as STICKERS in src/game/stickers.ts.
ORDER = ['today', 'rotor', 'road', 'kitty', 'beach', 'scratch', 'claw', 'early', 'dry', 'ticket', 'figures', 'cafe',
         'first', 'bouquet', 'garden', 'rotten', 'desk', 'caramelo', 'segunda', 'sextou']

# The field of each kind, top colour and bottom colour.
KIND = {
    'journey': ((112, 198, 244), (214, 240, 252)),
    'skill': ((255, 222, 110), (255, 160, 64)),
    'collection': ((255, 150, 190), (255, 214, 228)),
    'secret': ((138, 122, 216), (70, 54, 150)),
}
KINDS = {'today': 'journey', 'rotor': 'journey', 'road': 'journey', 'kitty': 'journey', 'beach': 'journey',
         'scratch': 'skill', 'claw': 'skill', 'early': 'skill', 'dry': 'skill', 'ticket': 'skill', 'figures': 'skill', 'cafe': 'skill',
         'first': 'collection', 'bouquet': 'collection', 'garden': 'collection', 'rotten': 'collection',
         'desk': 'secret', 'caramelo': 'secret', 'segunda': 'secret', 'sextou': 'secret'}

_SHEETS = {}


def frame(atlas, name):
    """One picture of an atlas, by its name."""
    if atlas not in _SHEETS:
        meta = json.load(open(os.path.join(SPRITES, f'{atlas}.json')))
        frames = meta['frames']
        if isinstance(frames, list):
            frames = {f['filename']: f for f in frames}
        _SHEETS[atlas] = (Image.open(os.path.join(SPRITES, f'{atlas}.png')).convert('RGBA'), frames, meta)
    sheet, frames, _ = _SHEETS[atlas]
    f = frames[name]['frame']
    return sheet.crop((f['x'], f['y'], f['x'] + f['w'], f['y'] + f['h']))


def hero(tag, index=0):
    frame('adorninho', '0')
    sheet, frames, meta = _SHEETS['adorninho']
    t = next(t for t in meta['meta']['frameTags'] if t['name'] == tag)
    f = frames[str(t['from'] + index)]['frame']
    return sheet.crop((f['x'], f['y'], f['x'] + f['w'], f['y'] + f['h']))


def single(name):
    return Image.open(os.path.join(SPRITES, f'{name}.png')).convert('RGBA')


def grad(top, bottom, w=FIELD, h=FIELD):
    im = Image.new('RGBA', (w, h))
    px = im.load()
    for y in range(h):
        t = y / (h - 1)
        row = tuple(int(round(top[i] + (bottom[i] - top[i]) * t)) for i in range(3)) + (255,)
        for x in range(w):
            px[x, y] = row
    return im


def put(field, im, x, y):
    """Pastes a picture on a field, whatever of it falls outside left off."""
    layer = Image.new('RGBA', field.size, (0, 0, 0, 0))
    layer.paste(im, (x, y))
    field.alpha_composite(layer)


def sparkle(d, x, y, col=WHITE):
    d.point([(x, y - 1), (x, y + 1), (x - 1, y), (x + 1, y), (x, y)], fill=col)


def band(d, y0, y1, col):
    d.rectangle((0, y0, FIELD - 1, y1), fill=col)


# --- the twenty pictures. Each gets the field of its kind and paints on it. ---

def today(f):
    put(f, hero('rip', 2), -9, -5)


def rotor(f):
    put(f, frame('objects', 'heli-body'), -4, -13)
    put(f, frame('objects', 'heli-rotor-0'), -36, 0)


def road(f):
    put(f, frame('road-things-dawn', 'boss-truck:drive'), -101, -25)


def kitty(f):
    put(f, frame('onca', 'guard0-glare'), -64, -40)


def beach(f):
    d = ImageDraw.Draw(f)
    band(d, 17, 23, (47, 159, 224, 255))
    band(d, 17, 17, (150, 214, 244, 255))
    band(d, 23, 23, WHITE)
    band(d, 24, 31, (246, 220, 154, 255))
    put(f, frame('beach-noon', 'coqueiro'), -14, -10)
    put(f, frame('beach-noon', 'coco'), 4, 20)
    d.ellipse((2, 2, 9, 9), fill=(255, 240, 150, 255))


def scratch(f):
    d = ImageDraw.Draw(f)
    heart = single('life')
    put(f, heart, (FIELD - heart.width) // 2, 7)
    for x, y in ((5, 6), (26, 5), (27, 24), (4, 23)):
        sparkle(d, x, y)


def claw(f):
    put(f, frame('objects', 'claw-open'), -2, -1)


def early(f):
    d = ImageDraw.Draw(f)
    # An alarm clock: two bells, two feet, and ten past ten on its face.
    d.ellipse((5, 3, 12, 10), fill=(226, 56, 80, 255), outline=INK)
    d.ellipse((19, 3, 26, 10), fill=(226, 56, 80, 255), outline=INK)
    d.line((8, 27, 5, 30), fill=INK, width=2)
    d.line((23, 27, 26, 30), fill=INK, width=2)
    d.ellipse((4, 6, 27, 29), fill=INK)
    d.ellipse((6, 8, 25, 27), fill=WHITE)
    for k in range(12):
        a = k * math.pi / 6
        d.point((15.5 + 8.4 * math.sin(a), 17.5 - 8.4 * math.cos(a)), fill=(150, 140, 170, 255))
    d.line((15, 17, 11, 13), fill=INK, width=2)
    d.line((16, 17, 21, 11), fill=(226, 56, 80, 255), width=1)
    d.rectangle((15, 17, 16, 18), fill=INK)


def dry(f):
    d = ImageDraw.Draw(f)
    put(f, hero('aloha-jump', 1), -17, -12)
    for y, col in ((25, (150, 214, 244, 255)), (26, (47, 159, 224, 255))):
        band(d, y, 31, col)
    for x in range(0, FIELD, 8):                      # the crests of the tide
        d.line((x, 25, x + 3, 24), fill=WHITE)
        d.line((x + 4, 24, x + 7, 25), fill=WHITE)
    band(d, 29, 31, (30, 120, 196, 255))


def ticket(f):
    d = ImageDraw.Draw(f)
    paper, edge = (255, 248, 226, 255), (196, 150, 70, 255)
    d.rectangle((-1, 7, 32, 24), fill=paper, outline=INK)
    d.rectangle((1, 9, 4, 22), fill=(226, 56, 80, 255))
    for y in range(9, 23, 2):                          # where the stub tears off
        d.point((6, y), fill=edge)
    text(f, 8, 10, 'PRAIA', (26, 16, 36, 255), 'tiny')
    d.line((9, 20, 27, 20), fill=INK)                  # an arrow that only points one way
    d.line((25, 18, 27, 20), fill=INK)
    d.line((25, 22, 27, 20), fill=INK)


def figures(f):
    d = ImageDraw.Draw(f)
    d.rectangle((1, 5, 30, 26), fill=(24, 18, 14, 255), outline=INK)
    amber = (255, 176, 40, 255)
    text(f, 16, 8, '100', amber, 'arcade', center=True)
    text(f, 16, 17, '000', amber, 'arcade', center=True)


def cafe(f):
    d = ImageDraw.Draw(f)
    pao = single('pao')
    put(f, pao, 2, 17)
    put(f, pao, 9, 13)
    put(f, pao, 5, 5)
    # A cup of coffee, with its handle and its steam.
    d.rectangle((17, 16, 27, 27), fill=WHITE, outline=INK)
    d.rectangle((18, 17, 26, 18), fill=(92, 52, 30, 255))
    d.arc((25, 18, 31, 25), -90, 90, fill=INK)
    d.line((15, 28, 29, 28), fill=INK)
    for x in (20, 24):
        d.line((x, 13, x + 1, 11), fill=WHITE)
        d.line((x + 1, 10, x, 8), fill=WHITE)


def first(f):
    d = ImageDraw.Draw(f)
    flower = single('hibiscus')
    put(f, flower, 7, 7)
    sparkle(d, 26, 6)
    sparkle(d, 5, 25)


def bouquet(f):
    d = ImageDraw.Draw(f)
    green = (40, 150, 80, 255)
    for x in (8, 16, 23):
        d.line((x, 16, 16, 29), fill=green, width=2)
    d.rectangle((13, 24, 18, 26), fill=(226, 56, 80, 255), outline=INK)
    flower = single('hibiscus')
    put(f, flower, 0, 4)
    put(f, flower, 14, 4)
    put(f, flower, 7, -1)


def garden(f):
    d = ImageDraw.Draw(f)
    band(d, 0, 31, (70, 170, 90, 255))
    for x, y in ((3, 4), (12, 9), (24, 3), (28, 14), (5, 17), (17, 22), (27, 27), (9, 28)):
        d.line((x, y, x + 2, y - 2), fill=(40, 130, 70, 255))
    flower = single('hibiscus')
    for x, y in ((-3, -4), (15, -5), (6, 7), (-5, 17), (16, 16)):
        put(f, flower, x, y)


def rotten(f):
    put(f, frame('jungle', 'bough-rotten-l'), -12, 1)
    put(f, frame('jungle', 'bough-rotten-r'), 18, 3)
    put(f, single('hibiscus'), 7, 13)
    d = ImageDraw.Draw(f)
    for x, y in ((15, 5), (13, 9), (18, 10)):          # what is left of the middle of it
        d.rectangle((x, y, x + 1, y + 1), fill=(120, 84, 56, 255))


def desk(f):
    put(f, frame('objects', 'own-desk'), -32, -6)


def caramelo(f):
    d = ImageDraw.Draw(f)
    for x in range(0, FIELD, 8):                       # the black and white pavement of São Paulo
        for y in (24, 28):
            dark = (x // 8 + y // 4) % 2 == 0
            d.rectangle((x, y, x + 7, y + 3), fill=(40, 36, 48, 255) if dark else (232, 228, 220, 255))
    dog = frame('objects', 'caramelo-1')
    put(f, dog, 2, 24 - dog.height)
    heart = single('life').resize((10, 9), Image.NEAREST)
    put(f, heart, 20, 2)


def segunda(f):
    d = ImageDraw.Draw(f)
    # A Monday: a cloud over the whole of it, rain, and one bolt of lightning.
    band(d, 0, 31, (112, 124, 150, 255))
    grey, shade = (232, 236, 244, 255), (176, 184, 204, 255)
    d.ellipse((3, 8, 16, 19), fill=grey, outline=INK)
    d.ellipse((11, 3, 27, 19), fill=grey, outline=INK)
    d.rectangle((5, 13, 27, 19), fill=grey)
    d.line((4, 19, 27, 19), fill=INK)
    d.line((6, 17, 25, 17), fill=shade)
    for x, y in ((7, 22), (12, 24), (24, 22), (27, 25), (9, 27)):
        d.line((x, y, x - 1, y + 2), fill=(160, 214, 250, 255))
    d.polygon(((18, 20), (14, 26), (17, 26), (15, 31), (21, 24), (18, 24), (20, 20)), fill=(255, 220, 70, 255), outline=INK)


def sextou(f):
    d = ImageDraw.Draw(f)
    band(d, 0, 31, (255, 196, 70, 255))
    for k in range(12):                                # the sun's rays, to every corner
        a = k * math.pi / 6
        d.line((16, 12, 16 + 30 * math.cos(a), 12 + 30 * math.sin(a)), fill=(255, 226, 130, 255), width=2)
    # A Friday: the sun in dark glasses, and a coconut with a straw in it.
    d.ellipse((5, 3, 22, 20), fill=(255, 248, 200, 255), outline=(240, 140, 40, 255))
    d.rectangle((7, 9, 12, 12), fill=INK)
    d.rectangle((15, 9, 20, 12), fill=INK)
    d.line((7, 9, 20, 9), fill=INK)
    d.arc((10, 11, 17, 17), 20, 160, fill=(200, 90, 40, 255))
    coco = frame('beach-noon', 'coco')
    put(f, coco, 20, 20)
    d.line((26, 20, 29, 14), fill=(226, 56, 80, 255))


PICTURES = {'today': today, 'rotor': rotor, 'road': road, 'kitty': kitty, 'beach': beach, 'scratch': scratch, 'claw': claw,
            'early': early, 'dry': dry, 'ticket': ticket, 'figures': figures, 'cafe': cafe, 'first': first, 'bouquet': bouquet,
            'garden': garden, 'rotten': rotten, 'desk': desk, 'caramelo': caramelo, 'segunda': segunda, 'sextou': sextou}


def sticker(name):
    field = grad(*KIND[KINDS[name]])
    PICTURES[name](field)
    out = Image.new('RGBA', (SIDE, SIDE), (0, 0, 0, 0))
    d = ImageDraw.Draw(out)
    d.rounded_rectangle((0, 0, SIDE - 1, SIDE - 1), radius=5, fill=INK)
    d.rounded_rectangle((1, 1, SIDE - 2, SIDE - 2), radius=4, fill=WHITE)
    out.paste(field, (3, 3))
    return out


def sheet():
    rows = math.ceil(len(ORDER) / COLUMNS)
    out = Image.new('RGBA', (COLUMNS * SIDE, rows * SIDE), (0, 0, 0, 0))
    for i, name in enumerate(ORDER):
        out.alpha_composite(sticker(name), ((i % COLUMNS) * SIDE, (i // COLUMNS) * SIDE))
    out.save(os.path.join(SPRITES, 'stickers.png'))
    return out


# The words on a sticker's page, in each language the game speaks (src/strings/).
PAGE_WORDS = {
    'en': ('PLAY FREE IN YOUR BROWSER', 'STICKER ALBUM'),
    'pt': ('JOGUE GRÁTIS NO NAVEGADOR', 'ÁLBUM DE FIGURINHAS'),
    'fr': ('JOUE GRATUITEMENT DANS TON NAVIGATEUR', 'ALBUM DE VIGNETTES'),
}


def page(name, lang='en'):
    """What a shared sticker shows in a chat: the sticker on a page of the album, beside the title."""
    w, h, scale = 400, 210, 3
    play, album = PAGE_WORDS[lang]
    tail = '' if lang == 'en' else '-' + lang
    paper = Image.new('RGBA', (w, h), (36, 26, 80, 255))          # the cover of the album
    d = ImageDraw.Draw(paper)
    for y in range(10, h, 12):
        for x in range(10, w, 12):
            d.point((x, y), fill=(58, 46, 112, 255))
    d.rectangle((0, h - 20, w, h), fill=(20, 12, 44, 255))
    text(paper, w // 2, h - 14, play, (255, 210, 58, 255), 'arcade', center=True, tall=True)
    big = sticker(name).resize((SIDE * 4, SIDE * 4), Image.NEAREST).rotate(4, Image.NEAREST, expand=True)
    shadow = Image.new('RGBA', big.size, (10, 6, 24, 120))
    paper.paste(shadow, (22, 22), big)
    paper.alpha_composite(big, (18, 16))
    logo = Image.open(os.path.join(ASSETS, 'scenery', f'title-logo{tail}.png')).convert('RGBA')
    # Every title is as tall as the English one and stands on the same middle line.
    middle = 188 + 203 // 2
    paper.alpha_composite(logo, (middle - logo.width // 2, 40))
    text(paper, middle, 134, album, (255, 122, 176, 255), 'arcade', center=True, tall=True)
    paper.resize((w * scale, h * scale), Image.NEAREST).convert('RGB').save(os.path.join(ASSETS, 'share', f'sticker-{name}{tail}.png'))


if __name__ == '__main__':
    assert set(ORDER) == set(PICTURES) == set(KINDS)
    os.makedirs(os.path.join(ASSETS, 'share'), exist_ok=True)
    made = sheet()
    for name in ORDER:
        for lang in PAGE_WORDS:
            page(name, lang)
    print(f'stickers: {len(ORDER)} on a sheet of {made.width}x{made.height}, and a page each in {len(PAGE_WORDS)} languages')

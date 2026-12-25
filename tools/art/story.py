"""The title logo and the five pictures of the opening story.

    python3 tools/art/story.py

Writes public/assets/scenery/title-logo.png (and title-logo-pt.png and title-logo-fr.png, the title in Portuguese and in French), story-1.png to story-5.png, and story-over.png
for the end of a game given up in the city.
The pictures are put together from the same layers and sprites as the game.
"""
import json
import math
import os
import sys

from PIL import Image, ImageDraw, ImageFont

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, HERE)
import objects  # noqa: E402
import scenery  # noqa: E402
import walks  # noqa: E402
from paint import C, Painter, outline, pixels, text  # noqa: E402

ROOT = os.path.dirname(os.path.dirname(HERE))
OUT = os.path.join(ROOT, 'public', 'assets', 'scenery')
SPRITES = os.path.join(ROOT, 'public', 'assets', 'sprites')
W, H = 240, 176
LOB = os.path.join(ROOT, 'node_modules', '@fontsource', 'lobster', 'files', 'lobster-latin-400-normal.woff')


def hero(tag, index=0):
    """One frame of Adorninho from the finished sheet."""
    meta = json.load(open(os.path.join(SPRITES, 'adorninho.json')))
    t = next(t for t in meta['meta']['frameTags'] if t['name'] == tag)
    f = meta['frames'][t['from'] + index]['frame']
    sheet = Image.open(os.path.join(SPRITES, 'adorninho.png')).convert('RGBA')
    return sheet.crop((f['x'], f['y'], f['x'] + f['w'], f['y'] + f['h']))


def tile(layer, cam, y, width=W, height=240):
    """A layer as the game shows it with its left edge at cam."""
    out = Image.new('RGBA', (width, height), (0, 0, 0, 0))
    x = -(int(cam) % layer.width)
    while x < width:
        out.alpha_composite(layer, (x, y)) if x >= 0 else out.alpha_composite(layer.crop((-x, 0, layer.width, layer.height)), (0, y))
        x += layer.width
    return out


def stack(parts, crop_top):
    full = Image.new('RGBA', (W, 240), (0, 0, 0, 255))
    for name, cam, y in parts:
        full.alpha_composite(tile(scenery.LAYERS[name](), cam, y))
    return full, crop_top


def put(full, im, ax, ay, dx, dy):
    full.alpha_composite(im, (int(ax + dx), int(ay + dy)))


def put_hero(full, im, x, ground=204):
    full.alpha_composite(im, (int(x - 32), ground - 61))


def shadow(full, x, w, ground=204):
    d = ImageDraw.Draw(full, 'RGBA')
    d.ellipse([x - w / 2, ground - 1, x + w / 2, ground + 3], fill=(30, 14, 30, 90))


def shot_city():
    full = Image.new('RGBA', (W, 240), (0, 0, 0, 255))
    full.alpha_composite(tile(scenery.sky(), 60, 0))
    full.alpha_composite(tile(scenery.skyline(), 40, 44))
    full.alpha_composite(tile(scenery.street_mid(), 150, 66))
    # nearer roofs in shadow, with the office tower standing over them
    P = Painter(W, 240)
    P.grad(150, 34, 204, 240, [(0, C('#3a2a6a')), (1, C('#1a1238'))])
    P.rect(150, 34, 204, 36, C('#7a5aa8'))
    P.rect(175, 16, 177, 34, C('#3a2a6a'))
    for x0, x1, top in ((0, 46, 150), (46, 98, 132), (98, 150, 158), (204, 240, 140)):
        P.grad(x0, top, x1, 240, [(0, C('#2a1c52')), (1, C('#140c2c'))])
        P.rect(x0, top, x1, top + 1.5, C('#5a4288'))
    layer = pixels(P, colors=12)
    d = ImageDraw.Draw(layer)
    import random
    r = random.Random(9)
    for wy in range(42, 176, 8):
        for wx in range(156, 200, 8):
            d.rectangle([wx, wy, wx + 4, wy + 4], fill=(255, 226, 130, 255) if r.random() < 0.3 else (58, 44, 110, 255))
    d.rectangle([180, 90, 184, 94], fill=(255, 255, 255, 255))   # his window
    full.alpha_composite(layer)
    return full.crop((0, 0, W, H))


def office(cam=40):
    full = Image.new('RGBA', (W, 240), (0, 0, 0, 255))
    full.alpha_composite(tile(scenery.sky(), cam * 0.05, 0))
    full.alpha_composite(tile(scenery.skyline(), cam * 0.15, 52))
    full.alpha_composite(tile(scenery.office_wall(), cam * 0.6, 0))
    full.alpha_composite(tile(scenery.office_cubicles(), cam * 0.8, 120))
    full.alpha_composite(tile(scenery.office_floor(), cam, 196))
    return full


def shot_desk(dream=False):
    full = office()
    desk, dx, dy = objects.own_desk()
    put(full, desk, 150, 204, dx, dy)
    box, bx, by = objects.file_box()
    for k, (x, up) in enumerate(((196, 0), (214, 0), (205, 14), (60, 0))):
        shadow(full, x + 8, 20)
        put(full, box, x, 204 - up, bx, by)
    shadow(full, 100, 26)
    put_hero(full, hero('office-idle', 2 if dream else 0), 100)
    if dream:
        P = Painter(W, 240)
        for cx, cy, rx, ry in ((70, 60, 44, 30), (38, 70, 22, 18), (104, 72, 24, 18), (58, 40, 24, 16), (90, 44, 22, 16)):
            P.ell((cx - rx - 1.5, cy - ry - 1.5, cx + rx + 1.5, cy + ry + 1.5), C('#3a2a6a'))
        for cx, cy, rx, ry in ((70, 60, 44, 30), (38, 70, 22, 18), (104, 72, 24, 18), (58, 40, 24, 16), (90, 44, 22, 16)):
            P.ell((cx - rx, cy - ry, cx + rx, cy + ry), C('#ffffff'))
        for cx, cy, rr in ((92, 104, 6), (98, 118, 4), (100, 128, 2.5)):
            P.ell((cx - rr - 1.2, cy - rr - 1.2, cx + rr + 1.2, cy + rr + 1.2), C('#3a2a6a'))
            P.ell((cx - rr, cy - rr, cx + rr, cy + rr), C('#ffffff'))
        P.rr((35, 37, 105, 83), 3, C('#3a2a6a'))
        scenery.beach_picture(P, 37, 39, 103, 81)
        full.alpha_composite(pixels(P, colors=24))
    return full.crop((0, 40, W, 40 + H))


def shot_today():
    P = Painter(W, 240, (0, 0, 0, 255))
    P.grad(0, 0, W, 240, [(0, C('#ffe27a')), (1, C('#ff8a3a'))])
    cx, cy = 120, 150
    for k in range(0, 24, 2):
        a0, a1 = math.radians(k * 15), math.radians((k + 1) * 15)
        P.poly([(cx, cy), (cx + math.cos(a0) * 400, cy + math.sin(a0) * 400), (cx + math.cos(a1) * 400, cy + math.sin(a1) * 400)], C('#fff6b0', 150))
    P.ell((cx - 70, cy - 70, cx + 70, cy + 70), C('#ffffff', 120), blur=14)
    full = pixels(P, colors=12)
    full.alpha_composite(tile(scenery.office_floor(), 0, 196))
    desk, dx, dy = objects.desk()
    paper = objects.paper(0)[0]
    for k, (x, y) in enumerate(((40, 96), (64, 130), (30, 150), (196, 100), (176, 134), (208, 156), (150, 84), (88, 84))):
        full.alpha_composite(objects.paper(k % 2)[0], (x, y))
    chair, cx2, cy2 = objects.rolling_chair()
    shadow(full, 52, 22)
    full.alpha_composite(chair.rotate(-24, resample=Image.NEAREST, expand=True), (36, 176))
    shadow(full, 120, 30)
    put_hero(full, hero('office-celebrate', 2), 120)
    return full.crop((0, 40, W, 40 + H))


def shot_road():
    cam = 6700
    full = Image.new('RGBA', (W, 240), (0, 0, 0, 255))
    full.alpha_composite(tile(scenery.sky(), 40, 0))
    full.alpha_composite(tile(scenery.skyline(), cam * 0.15, 22))
    full.alpha_composite(tile(scenery.street_mid(), cam * 0.35, 30))
    full.alpha_composite(tile(scenery.street_facade(), cam, 0))
    full.alpha_composite(tile(walks.walk_wave(), cam, 196))
    sign, dx, dy = objects.praia_sign()
    put(full, sign, 176, 204, dx, dy)
    d = ImageDraw.Draw(full, 'RGBA')
    for k, (x, y, ln) in enumerate(((40, 170, 22), (30, 182, 30), (46, 194, 18))):
        d.line([(x, y), (x + ln, y)], fill=(255, 255, 255, 200))
    shadow(full, 100, 28)
    put_hero(full, hero('aloha-sprint', 0), 100)
    return full.crop((0, 40, W, 40 + H))


# He walks back to his desk looking at the floor; the boss bellows and points the way.
SAD_WALK = dict(pitch=10, head_pitch=34, head_tilt=-0.1, root=(0, 13.2), near_foot=(4.5, 2.4, 0), far_foot=(-4.0, 2.8, -18),
                near_arm=(8, 14), far_arm=(-8, 2), tie='hang', face='sad')


def figure(tag, outfit, pose):
    """A one-off pose of the model, rendered once and kept in tools/art/.cache."""
    import build_sprites
    os.makedirs(build_sprites.CACHE, exist_ok=True)
    return Image.open(build_sprites.render((tag, outfit, pose, 0, 0))).convert('RGBA')


def shot_over():
    """Game over in the city: back to the desk, with the boss shouting after him."""
    import boss
    yell = dict(boss.BOSS_LOOK)
    yell.update(face='shout', pitch=12, near_arm=[(0, 23, 6.0), (9.0, 25.0, 7.0), (19.5, 29.0, 6.0)], far_arm=(-35, 30),
                near_foot=(3.5, 2.4, 0), far_foot=(-3.0, 2.4, 0))
    full = office(cam=130)
    desk, dx, dy = objects.own_desk()
    put(full, desk, 14, 204, dx, dy)
    box, bx, by = objects.file_box()
    for x, up in ((70, 0), (88, 0), (79, 14), (79, 28)):
        shadow(full, x + 8, 20)
        put(full, box, x, 204 - up, bx, by)
    # the day has gone grey: everything behind the two of them sinks into shadow
    P = Painter(W, 240)
    P.rect(0, 0, W, 240, C('#1a1440', 96))
    P.grad(0, 0, W, 240, [(0, C('#0a0618', 110)), (0.5, C('#0a0618', 0)), (1, C('#0a0618', 90))])
    full.alpha_composite(pixels(P, colors=8, hard=False, alpha_steps=8))
    shadow(full, 128, 26)
    put_hero(full, figure('over-hero', 'office', SAD_WALK).transpose(Image.FLIP_LEFT_RIGHT), 128)
    shadow(full, 196, 28)
    put_hero(full, figure('over-boss', 'office', yell).transpose(Image.FLIP_LEFT_RIGHT), 196)
    # the shout: a jagged burst over the boss, pointing at Adorninho
    P = Painter(W, 240)
    cx, cy = 176, 118
    pts = []
    for k in range(18):
        a = math.radians(k * 20)
        r = (15, 9)[k % 2]
        pts.append((cx + math.cos(a) * r * 1.5, cy + math.sin(a) * r))
    P.poly([(x + 1.5, y + 1.5) for x, y in pts], C('#140c2c', 200))
    P.poly(pts, C('#ffffff'))
    P.poly([(cx - 4, cy + 9), (cx + 8, cy + 9), (cx + 12, cy + 22)], C('#ffffff'))
    burst = pixels(P, colors=4)
    text(burst, cx, cy - 4, '!!!', (216, 40, 50, 255), 'arcade', center=True)
    full.alpha_composite(burst)
    return full.crop((0, 40, W, 40 + H))


# The title in each language the game speaks: the name in script, and the rest of it in small
# capitals under the name or over it, wherever that language says it.
TITLES = {
    'en': ("Adorninho's", 'ESCAPE', 'under'),
    'pt': ('Adorninho', 'A FUGA DE', 'over'),
    'fr': ('Adorninho', "L'ÉVASION D'", 'over'),
}


def logo(lang='en'):
    """The game's title, in fat script letters with a sunrise in them."""
    txt, word, where = TITLES[lang]
    S = 4
    size = 40
    f = ImageFont.truetype(LOB, size * S)
    box = f.getbbox(txt)
    w, h = (box[2] - box[0]) // S + 12, 76
    # With the small word on top the name moves down to make room for it.
    drop = 22 if where == 'over' else 0
    mask = Image.new('L', (w * S, h * S), 0)
    ImageDraw.Draw(mask).text((6 * S - box[0], (4 + drop) * S - box[1]), txt, font=f, fill=255)
    P = Painter(w, h)
    P.grad(0, 2 + drop, w, 46 + drop, [(0, C('#fffbd0')), (0.45, C('#ffd23a')), (0.8, C('#ff7a2a')), (1, C('#e2386a'))], mask=mask)
    letters = pixels(P, colors=16)
    fat = outline(outline(letters, 0.0), 0.0).copy()             # two pixels of dark edge
    a = fat.load()
    for y in range(fat.height):
        for x in range(fat.width):
            if a[x, y][3] and not letters.getpixel((x, y))[3]:
                a[x, y] = (58, 16, 56, 255)
    out = Image.new('RGBA', (w, h), (0, 0, 0, 0))
    sh = Image.new('RGBA', (w, h), (0, 0, 0, 0))
    sh.paste((30, 8, 40, 150), (0, 0), fat.getchannel('A'))
    out.alpha_composite(sh, (2, 3))
    out.alpha_composite(fat)
    # The small word is spaced out, less so when it is a long one: it and its two dashes fit over the name.
    step = min(14, (w - 40) // len(word))
    x = w // 2 - (len(word) * step) // 2 + (step - 8) // 2
    top = 8 if where == 'over' else 54
    for i, ch in enumerate(word):
        text(out, x + i * step, top, ch, (255, 255, 255, 255), 'arcade', shadow=(58, 16, 56, 255), scale=1, tall=True)
    d = ImageDraw.Draw(out)
    for sx in (x - 14, x + len(word) * step - (step - 8) + 10):
        d.rectangle([sx - (10 if sx < x else 0), top + 3, sx + (0 if sx < x else 10), top + 4], fill=(255, 210, 58, 255))
    return out


if __name__ == '__main__':
    os.makedirs(OUT, exist_ok=True)
    shots = [shot_city(), shot_desk(), shot_desk(dream=True), shot_today(), shot_road()]
    for i, im in enumerate(shots):
        im.convert('RGB').save(os.path.join(OUT, 'story-%d.png' % (i + 1)), optimize=True)
    over = shot_over()
    over.convert('RGB').save(os.path.join(OUT, 'story-over.png'), optimize=True)
    shots.append(over)
    lg = logo()
    lg.save(os.path.join(OUT, 'title-logo.png'), optimize=True)
    for lang in TITLES:
        if lang != 'en':
            logo(lang).save(os.path.join(OUT, 'title-logo-%s.png' % lang), optimize=True)
    if len(sys.argv) > 1:
        sheet = Image.new('RGBA', (W * 3 + 8, H * 2 + 4), (20, 20, 20, 255))
        for i, im in enumerate(shots):
            sheet.alpha_composite(im, ((i % 3) * (W + 4), (i // 3) * (H + 4)))
        bg = Image.new('RGBA', lg.size, (60, 100, 160, 255))
        bg.alpha_composite(lg)
        sheet.alpha_composite(bg, (2 * (W + 4) + 10, H + 40))
        sheet.resize((sheet.width * 2, sheet.height * 2), Image.NEAREST).save(sys.argv[1])
    print('story: 5 shots, logo', lg.size)

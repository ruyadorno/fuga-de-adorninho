"""Turns a pixel TTF/WOFF into a 1-bit bitmap font for Phaser (PNG sheet plus BMFont XML).

    python3 tools/art/bitmap_font.py            # rebuilds every font the game uses

Rendering without antialiasing at the font's native pixel size keeps every glyph on the
pixel grid, which canvas text cannot promise.
"""
import os
from xml.sax.saxutils import quoteattr
from PIL import Image, ImageDraw, ImageFont

ROOT = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
OUT = os.path.join(ROOT, 'public', 'assets', 'fonts')
CHARS = ''.join(chr(c) for c in range(32, 127)) + 'ÁÀÂÃÉÊÍÓÔÕÚÇáàâãéêíóôõúç×' + 'ÈËÎÏÙÛŒèëîïùûœ'
# The narrow space French puts between thousands (148 200): no font has it, so it is made here, half a space wide and never under two pixels.
THIN = '\u202f'


# Press Start 2P squeezes an accented capital into the height of a plain one, so that Í reads as a
# small i in the middle of a word in capitals. The game's Portuguese and French are mostly capitals,
# so those glyphs are put together here instead: the plain capital at its full height, a blank row, and the
# accent drawn over it, which rises three pixels above the line.
MARKS = {
    'acute': ['..##', '.##.'],
    'grave': ['##..', '.##.'],
    'circumflex': ['.##.', '#..#'],
    'tilde': ['.##..#', '#..##.'],
    'diaeresis': ['##.##', '##.##'],
}
TALL = {'Á': ('A', 'acute'), 'À': ('A', 'grave'), 'Â': ('A', 'circumflex'), 'Ã': ('A', 'tilde'),
        'É': ('E', 'acute'), 'Ê': ('E', 'circumflex'), 'Í': ('I', 'acute'),
        'Ó': ('O', 'acute'), 'Ô': ('O', 'circumflex'), 'Õ': ('O', 'tilde'), 'Ú': ('U', 'acute'),
        'È': ('E', 'grave'), 'Ë': ('E', 'diaeresis'), 'Î': ('I', 'circumflex'), 'Ï': ('I', 'diaeresis'),
        'Ù': ('U', 'grave'), 'Û': ('U', 'circumflex')}


def tall(glyphs):
    """Swaps the font's own accented capitals for a plain capital with its accent on top."""
    plain = {g[0]: g for g in glyphs}
    out = []
    for g in glyphs:
        if g[0] not in TALL or TALL[g[0]][0] not in plain:
            out.append(g)
            continue
        base, mark = TALL[g[0]]
        _, img, w, h, x0, y0, adv = plain[base]
        rows = MARKS[mark]
        ink = img.getbbox()
        left = ink[0] + (ink[2] - ink[0] - len(rows[0]) + 1) // 2
        rise = len(rows) + 1
        made = Image.new('L', (w, h + rise), 0)
        made.paste(img, (0, rise))
        for y, row in enumerate(rows):
            for x, c in enumerate(row):
                if c == '#':
                    made.putpixel((left + x, y), 255)
        out.append((g[0], made, w, h + rise, x0, y0 - rise, adv))
    return out


def build(name, path, size, threshold=128, pad=1, tall_accents=False):
    font = ImageFont.truetype(path, size)
    ascent, descent = font.getmetrics()
    line = ascent + descent
    glyphs = []
    for ch in CHARS + THIN:
        if not font.getmask(ch).getbbox() and ch not in (' ', THIN):
            continue
        adv = int(round(font.getlength(ch))) if ch != THIN else max(2, int(round(font.getlength(' ') / 2)))
        x0, y0, x1, y1 = font.getbbox(ch) if ch not in (' ', THIN) else (0, 0, 0, 0)
        w, h = max(x1 - x0, 0), max(y1 - y0, 0)
        img = Image.new('L', (max(w, 1), max(h, 1)), 0)
        if w and h and ch != THIN:
            d = ImageDraw.Draw(img)
            d.fontmode = '1'
            d.text((-x0, -y0), ch, font=font, fill=255)
            img = img.point(lambda v: 255 if v >= threshold else 0)
        glyphs.append((ch, img, w, h, x0, y0, adv))
    if tall_accents:
        glyphs = tall(glyphs)
    # simple shelf packing
    sheet_w = 256
    x = y = pad
    row_h = 0
    places = []
    for ch, img, w, h, ox, oy, adv in glyphs:
        if x + w + pad > sheet_w:
            x = pad
            y += row_h + pad
            row_h = 0
        places.append((x, y))
        x += w + pad
        row_h = max(row_h, h)
    sheet_h = 1
    while sheet_h < y + row_h + pad:
        sheet_h *= 2
    sheet = Image.new('RGBA', (sheet_w, sheet_h), (255, 255, 255, 0))
    rows = []
    for (ch, img, w, h, ox, oy, adv), (px, py) in zip(glyphs, places):
        if w and h:
            white = Image.new('RGBA', img.size, (255, 255, 255, 255))
            white.putalpha(img)
            sheet.alpha_composite(white, (px, py))
        rows.append(f'    <char id="{ord(ch)}" x="{px}" y="{py}" width="{w}" height="{h}" xoffset="{ox}" yoffset="{oy}" xadvance="{adv}" page="0" chnl="15"/>')
    os.makedirs(OUT, exist_ok=True)
    sheet.save(os.path.join(OUT, f'{name}.png'), optimize=True)
    xml = f'''<?xml version="1.0"?>
<font>
  <info face={quoteattr(name)} size="{size}" bold="0" italic="0" charset="" unicode="1" stretchH="100" smooth="0" aa="0" padding="0,0,0,0" spacing="{pad},{pad}"/>
  <common lineHeight="{line}" base="{ascent}" scaleW="{sheet_w}" scaleH="{sheet_h}" pages="1" packed="0"/>
  <pages>
    <page id="0" file="{name}.png"/>
  </pages>
  <chars count="{len(rows)}">
''' + '\n'.join(rows) + '''
  </chars>
</font>
'''
    with open(os.path.join(OUT, f'{name}.xml'), 'w', encoding='utf-8') as f:
        f.write(xml)
    print(name, 'size', size, 'line', line, 'glyphs', len(rows), 'sheet', sheet.size)


def fs(pkg, file):
    return os.path.join(ROOT, 'node_modules', '@fontsource', pkg, 'files', file)


FONTS = [
    # name, file, pixel size, accented capitals at full height
    ('arcade', fs('press-start-2p', 'press-start-2p-latin-400-normal.woff'), 8, True),
    ('tiny', fs('tiny5', 'tiny5-latin-400-normal.woff'), 8, False),
]

if __name__ == '__main__':
    for name, path, size, tall_accents in FONTS:
        build(name, path, size, tall_accents=tall_accents)

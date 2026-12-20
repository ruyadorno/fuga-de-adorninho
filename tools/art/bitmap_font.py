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
CHARS = ''.join(chr(c) for c in range(32, 127)) + 'ÁÀÂÃÉÊÍÓÔÕÚÇáàâãéêíóôõúç×'


def build(name, path, size, threshold=128, pad=1):
    font = ImageFont.truetype(path, size)
    ascent, descent = font.getmetrics()
    line = ascent + descent
    glyphs = []
    for ch in CHARS:
        if not font.getmask(ch).getbbox() and ch != ' ':
            continue
        adv = int(round(font.getlength(ch)))
        x0, y0, x1, y1 = font.getbbox(ch) if ch != ' ' else (0, 0, 0, 0)
        w, h = max(x1 - x0, 0), max(y1 - y0, 0)
        img = Image.new('L', (max(w, 1), max(h, 1)), 0)
        if w and h:
            d = ImageDraw.Draw(img)
            d.fontmode = '1'
            d.text((-x0, -y0), ch, font=font, fill=255)
            img = img.point(lambda v: 255 if v >= threshold else 0)
        glyphs.append((ch, img, w, h, x0, y0, adv))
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
    # name, file, pixel size
    ('arcade', fs('press-start-2p', 'press-start-2p-latin-400-normal.woff'), 8),
    ('tiny', fs('tiny5', 'tiny5-latin-400-normal.woff'), 8),
]

if __name__ == '__main__':
    for name, path, size in FONTS:
        build(name, path, size)

"""The three flags of the office, small enough to pin to a partition: Brazil, the state of
São Paulo and the state of Minas Gerais. Each is 17 by 12 pixels with a one pixel edge.
They are used sparingly: one pinned flag at a time along the partitions, and a single
pair on poles in the lobby (`pair`, placed once by the level as the scenery "flag-pair").

    python3 tools/art/flags.py out.png   # an enlarged look at the three
"""
from PIL import Image, ImageDraw

FW, FH = 17, 12


def _blank(edge):
    im = Image.new('RGBA', (FW, FH), edge + (255,))
    return im, ImageDraw.Draw(im)


def brasil():
    im, d = _blank((20, 60, 30))
    d.rectangle([1, 1, FW - 2, FH - 2], fill=(40, 176, 80, 255))
    d.polygon([(8, 2), (14, 5.5), (8, 9), (2, 5.5)], fill=(255, 220, 60, 255))
    d.ellipse([6, 3, 10, 8], fill=(40, 90, 210, 255))
    d.point([(7, 5), (8, 5), (9, 6)], fill=(240, 244, 255, 255))   # the white band across the globe
    return im


def sao_paulo():
    """Thirteen stripes, black and white, with a red corner: a white disc, the state in blue, four gold stars."""
    im, d = _blank((30, 30, 36))
    for y in range(1, FH - 1):
        d.line([(1, y), (FW - 2, y)], fill=(34, 34, 40, 255) if y % 2 else (248, 248, 244, 255))
    d.rectangle([1, 1, 7, 5], fill=(216, 40, 44, 255))
    d.rectangle([3, 2, 5, 4], fill=(255, 255, 255, 255))
    d.point([(4, 3)], fill=(40, 80, 200, 255))
    d.point([(1, 1), (7, 1), (1, 5), (7, 5)], fill=(255, 214, 60, 255))
    return im


def minas_gerais():
    """White, a red triangle in the middle, and the motto around it."""
    im, d = _blank((120, 120, 132))
    d.rectangle([1, 1, FW - 2, FH - 2], fill=(252, 252, 248, 255))
    for row, half in ((4, 0), (5, 1), (6, 2), (7, 3)):
        d.line([(8 - half, row), (8 + half, row)], fill=(216, 40, 44, 255))
    letters = (128, 128, 142, 255)
    d.point([(3, 7), (4, 5), (5, 3), (7, 2), (9, 2), (11, 3), (12, 5), (13, 7)], fill=letters)   # LIBERTAS QUÆ SERA
    d.point([(6, 9), (8, 9), (10, 9)], fill=letters)                                              # TAMEN
    return im


FLAGS = {'br': brasil, 'sp': sao_paulo, 'mg': minas_gerais}


def pin(im, name, x, y):
    """Pins a flag to a finished picture with its top left corner at (x, y)."""
    im.alpha_composite(FLAGS[name](), (int(x), int(y)))


def on_pole(im, name, x, top, foot, lean=0):
    """A flag on an indoor pole: gold tip, dark wood, a round foot on the floor. The flag flies to the right."""
    d = ImageDraw.Draw(im)
    d.line([(x, top), (x, foot)], fill=(96, 62, 30, 255))
    d.line([(x + 1, top + 2), (x + 1, foot)], fill=(150, 104, 52, 255))
    d.rectangle([x - 1, top - 2, x + 1, top - 1], fill=(250, 208, 70, 255))
    d.point([(x, top - 3)], fill=(255, 240, 160, 255))
    d.rectangle([x - 3, foot - 1, x + 4, foot], fill=(70, 46, 24, 255))
    d.line([(x - 2, foot - 2), (x + 3, foot - 2)], fill=(150, 104, 52, 255))
    flag = FLAGS[name]()
    # a fold near the fly end, so it reads as cloth
    px = flag.load()
    for fx in (FW - 5, FW - 4):
        for fy in range(1, FH - 1):
            r, g, b, a = px[fx, fy]
            px[fx, fy] = (int(r * 0.82), int(g * 0.82), int(b * 0.82), a)
    im.alpha_composite(flag, (x + 2, top + lean))


def pair():
    """The one place in the office where two flags stand together: Brazil and São Paulo on poles
    in the lobby. Returns (image, dx, dy) from the middle of its foot, like objects.py."""
    w, h = 46, 94
    im = Image.new('RGBA', (w, h), (0, 0, 0, 0))
    on_pole(im, 'br', 6, 4, h - 1)
    on_pole(im, 'sp', 26, 10, h - 1)
    return im, -w // 2, -h


if __name__ == '__main__':
    import sys
    out = Image.new('RGBA', (FW * 3 + 16, FH + 8), (70, 110, 120, 255))
    for i, name in enumerate(FLAGS):
        pin(out, name, 4 + i * (FW + 4), 4)
    out.resize((out.width * 10, out.height * 10), Image.NEAREST).save(sys.argv[1])

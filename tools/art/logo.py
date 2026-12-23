"""The Adorninho logo: fat red script letters with a yellow hibiscus, after the old Adorninho.com one.

    python3 tools/art/logo.py [preview.png]

The letters are drawn here, stroke by stroke, and not set in a font: a swash A with a ball
at its foot and a flag at its head, and round, heavy lower case with tall ascenders. A letter
is a few strokes of changing width in a box where the base line is 0 and an ascender ends at 1.
The title's "Adorninho's" (tools/art/story.py) is set in the same letters.
The flower is a hibiscus seen from the front: five ruffled petals that overlap like a pinwheel
and the long column of the stamens leaning out of it.

`wordmark` and `hibiscus` return masks and layers at any size, so the frame (smooth, in
tools/art/frame.py) and anything in pixels can share the same drawing.
Needs numpy and Pillow.
"""
import math
import sys

import numpy as np
from PIL import Image, ImageChops, ImageDraw, ImageFilter

SLANT = 0.2          # how far the letters lean, as x per unit of height
XH = 0.66            # the height of the lower case, where an ascender is 1
STEM = 0.29          # the width of an upright stroke
SS = 3               # letters are drawn this many times too big, then softened and reduced


# ---------------------------------------------------------------- strokes

def spline(pts, n=24):
    """Points along a Catmull-Rom curve through pts. A point is any tuple of numbers."""
    p = [np.asarray(q, float) for q in pts]
    p = [2 * p[0] - p[1]] + p + [2 * p[-1] - p[-2]]
    out = []
    for i in range(1, len(p) - 2):
        a, b, c, d = p[i - 1], p[i], p[i + 1], p[i + 2]
        for t in np.linspace(0, 1, n, endpoint=False):
            out.append(0.5 * ((2 * b) + (-a + c) * t + (2 * a - 5 * b + 4 * c - d) * t * t + (-a + 3 * b - 3 * c + d) * t ** 3))
    out.append(p[-2])
    return out


class Glyph:
    """A letter as strokes and ovals, painted in order: ink 1 adds, ink 0 cuts out again."""

    def __init__(self, width):
        self.width = width
        self.ops = []

    def stroke(self, pts, ink=1):
        """A stroke through (x, y, width) points, with round ends."""
        self.ops.append(('stroke', spline(pts), ink))
        return self

    def oval(self, cx, cy, rx, ry, turn=0.0, ink=1):
        self.ops.append(('oval', (cx, cy, rx, ry, turn), ink))
        return self

    def paint(self, draw, to):
        """Draws the letter with `to`, which turns a point of the letter into a pixel."""
        scale = abs(to(0, 1)[1] - to(0, 0)[1])
        for kind, data, ink in self.ops:
            fill = 255 * ink
            if kind == 'stroke':
                for x, y, w in data:
                    px, py = to(x, y)
                    r = w * scale / 2
                    draw.ellipse([px - r, py - r, px + r, py + r], fill=fill)
            else:
                cx, cy, rx, ry, turn = data
                pts = []
                for k in range(72):
                    a = k * math.tau / 72
                    x, y = math.cos(a) * rx, math.sin(a) * ry
                    pts.append(to(cx + x * math.cos(turn) - y * math.sin(turn), cy + x * math.sin(turn) + y * math.cos(turn)))
                draw.polygon(pts, fill=fill)


# ---------------------------------------------------------------- the letters

W = STEM
FOOT = 0.012         # how far a stem's round end dips under the base line


def flick(g, x):
    """The small turn to the right at the foot of a stem."""
    g.stroke([(x + 0.03, W * 0.42, W * 0.72), (x + 0.13, 0.1, 0.2), (x + 0.185, 0.12, 0.14), (x + 0.215, 0.155, 0.1)])


def stem(g, x, top, foot=True):
    """An upright stroke with a small serif on the left of its head and a turn right at its foot."""
    g.stroke([(x - 0.008, top - W * 0.5, W * 1.03), (x, top * 0.55, W * 0.98), (x, W * 0.5 - FOOT, W)])
    g.stroke([(x - 0.17, top - 0.185, 0.09), (x - 0.11, top - 0.135, 0.15), (x - 0.03, top - 0.125, 0.22)])
    if foot:
        flick(g, x)
    return g


def arch(g, x0, x1):
    """The shoulder of an n or an h: out of the first stem, over, and down as the second."""
    g.stroke([(x0 + 0.03, XH - 0.27, 0.1), (x0 + 0.16, XH - 0.12, 0.18), ((x0 + x1) / 2 + 0.06, XH - W * 0.47, W * 0.92),
              (x1 - 0.012, XH - 0.2, W), (x1, XH * 0.45, W), (x1, W * 0.5 - FOOT, W)])
    flick(g, x1)
    return g


def bowl(g, cx, rx):
    g.oval(cx, XH / 2 - 0.004, rx, XH / 2 + 0.018)


def letter_o():
    g = Glyph(0.53)
    bowl(g, 0.265, 0.265)
    g.oval(0.265, XH / 2, 0.048, 0.125, turn=-0.25, ink=0)
    return g


def letter_d():
    g = Glyph(0.7)
    bowl(g, 0.265, 0.265)
    stem(g, 0.5, 1.0)
    g.oval(0.262, XH / 2, 0.046, 0.125, turn=-0.25, ink=0)
    return g


def letter_i():
    g = Glyph(0.37)
    stem(g, 0.15, XH)
    g.oval(0.15, XH + 0.21, 0.15, 0.14)
    return g


def letter_n():
    g = Glyph(0.72)
    stem(g, 0.15, XH, foot=False)
    arch(g, 0.15, 0.52)
    return g


def letter_h():
    g = Glyph(0.72)
    stem(g, 0.15, 1.0, foot=False)
    arch(g, 0.15, 0.52)
    return g


def letter_r():
    g = Glyph(0.55)
    stem(g, 0.15, XH, foot=False)
    g.stroke([(0.18, XH - 0.27, 0.1), (0.27, XH - 0.15, 0.17), (0.37, XH - 0.135, 0.23), (0.405, XH - 0.15, 0.28)])
    return g


def letter_A():
    """The swash A: a ball at the foot of its left stroke, a flag flying left from its head."""
    g = Glyph(1.42)
    # The right stem, the heaviest stroke of the word, and more upright than the rest.
    g.stroke([(1.11, 0.84, 0.32), (1.16, 0.5, 0.31), (1.215, W * 0.5 - FOOT, 0.31)])
    flick(g, 1.215)
    # The flag: from the head of the stem to the left, ending in a drop that hangs a little.
    g.stroke([(1.1, 0.855, 0.29), (0.85, 0.87, 0.25), (0.62, 0.845, 0.3), (0.5, 0.79, 0.38), (0.47, 0.75, 0.36)])
    # The left stroke: down from the head, swelling into the ball that sits under the base line.
    g.stroke([(1.0, 0.8, 0.17), (0.88, 0.62, 0.15), (0.74, 0.44, 0.2), (0.6, 0.3, 0.36)])
    g.oval(0.37, 0.2, 0.36, 0.33, turn=0.35)
    # The bar, a hairline between the left stroke and the stem.
    g.stroke([(0.66, 0.46, 0.07), (0.9, 0.44, 0.075), (1.12, 0.45, 0.075)])
    return g


def letter_s():
    g = Glyph(0.56)
    g.stroke([(0.47, 0.49, 0.19), (0.44, 0.56, 0.13), (0.33, 0.6, 0.12), (0.2, 0.555, 0.2), (0.17, 0.46, 0.25), (0.28, 0.345, 0.27),
              (0.4, 0.23, 0.25), (0.36, 0.11, 0.19), (0.24, 0.06, 0.12), (0.12, 0.1, 0.13), (0.085, 0.18, 0.2)])
    return g


def apostrophe():
    g = Glyph(0.3)
    g.stroke([(0.16, 0.9, 0.28), (0.15, 0.8, 0.2), (0.08, 0.66, 0.07)])
    return g


LETTERS = {'A': letter_A, 'd': letter_d, 'o': letter_o, 'r': letter_r, 'n': letter_n, 'i': letter_i, 'h': letter_h,
           's': letter_s, "'": apostrophe}
GAP = 0.11           # the space between two letters
KERN = {('A', 'd'): -0.06, ('r', 'n'): -0.02, ('o', "'"): -0.03, ("'", 's'): -0.1}


def wordmark(height, text='Adorninho'):
    """The word as a mask whose ascenders are `height` pixels tall. Returns (mask, base line y)."""
    s = height * SS
    glyphs = [LETTERS[ch]() for ch in text]
    total = sum(g.width for g in glyphs) + GAP * (len(glyphs) - 1) + sum(KERN.get(p, 0) for p in zip(text, text[1:]))
    pad = 0.3
    w, h = int((total + pad * 2 + SLANT) * s), int((1.0 + pad * 2) * s)
    base = int((1.0 + pad) * s)
    mask = Image.new('L', (w, h), 0)
    d = ImageDraw.Draw(mask)
    x = pad
    for i, g in enumerate(glyphs):
        g.paint(d, lambda px, py, x=x: ((x + px + py * SLANT) * s, base - py * s))
        x += g.width + GAP + KERN.get((text[i], text[i + 1]) if i + 1 < len(text) else None, 0)
    # A little blur and a hard edge again rounds every corner the same way, like ink.
    soft = mask.filter(ImageFilter.GaussianBlur(s * 0.012)).point(lambda v: 255 if v > 127 else 0)
    out = soft.resize((w // SS, h // SS), Image.LANCZOS)
    box = out.getbbox()
    return out.crop(box), base // SS - box[1]


# ---------------------------------------------------------------- the hibiscus

PETALS = 5
FIRST = math.radians(40)         # where the first petal points; the others follow every 72 degrees


def petal_outline(k, radius, n=90):
    """One petal as points round the flower's middle: broad, with a ruffled edge."""
    axis = FIRST + k * math.tau / PETALS
    half = math.radians(50)
    pts = [(0.0, 0.0)]
    for i in range(n + 1):
        t = -1 + 2 * i / n
        ruffle = 0.045 * math.cos(3 * math.pi * t + k) + 0.025 * math.sin(7 * math.pi * t + 2 * k)
        r = radius * (1 - abs(t) ** 2.4) ** 0.42 * (1 + ruffle) * (0.93, 1.0, 0.96, 1.0, 0.9)[k]
        a = axis + t * half
        pts.append((math.cos(a) * r, -math.sin(a) * r))
    return pts


def column(radius):
    """The stamens' column as (x, y, width) points, leaning up and to the left, and its knobs."""
    line = spline([(0, 0, 0.13), (-0.03, -0.45, 0.1), (-0.11, -0.86, 0.085), (-0.23, -1.14, 0.075)], 16)
    line = [(x * radius, y * radius, w * radius) for x, y, w in line]
    tx, ty = line[-1][0], line[-1][1]
    knobs = [(tx - 0.015 * radius, ty - 0.035 * radius, 0.075)]
    for dx, dy in [(-0.14, 0.02), (-0.09, -0.11), (0.03, -0.14), (0.12, -0.05), (0.1, 0.09), (-0.13, 0.16), (0.02, 0.2)]:
        knobs.append((tx + dx * radius, ty + dy * radius, 0.06))
    return line, knobs


def hibiscus(size):
    """The flower, `size` pixels across its petals. Returns (picture, silhouette, middle)."""
    s = SS
    r = size / 2 * s
    pad = int(r * 0.5)
    w = h = int(r * 2 + pad * 2)
    cx, cy = w / 2, h / 2 + pad * 0.55
    at = lambda p: (cx + p[0], cy + p[1])  # noqa: E731

    # Colour runs from a warm throat to a bright edge.
    yy, xx = np.mgrid[0:h, 0:w]
    d = np.clip(np.hypot(xx - cx, yy - cy) / r, 0, 1)
    ramp = [(0.0, (226, 120, 20)), (0.2, (244, 170, 28)), (0.5, (252, 206, 48)), (1.0, (255, 226, 84))]
    rgb = np.zeros((h, w, 3), float)
    for (d0, c0), (d1, c1) in zip(ramp, ramp[1:]):
        t = np.clip((d - d0) / (d1 - d0), 0, 1)[..., None]
        rgb = np.where((d >= d0)[..., None], np.asarray(c0) + (np.asarray(c1) - np.asarray(c0)) * t, rgb)
    light = np.clip(1.06 - 0.16 * ((yy - cy) / r + 0.4), 0.88, 1.1)[..., None]   # lit from above
    colour = Image.fromarray(np.clip(rgb * light, 0, 255).astype(np.uint8), 'RGB').convert('RGBA')

    line_w = max(2, int(r * 0.05))
    ink = (104, 58, 6, 255)
    out = Image.new('RGBA', (w, h), (0, 0, 0, 0))
    body = Image.new('L', (w, h), 0)

    def petal(k, clip=None):
        pts = [at(p) for p in petal_outline(k, r)]
        m = Image.new('L', (w, h), 0)
        ImageDraw.Draw(m).polygon(pts, fill=255)
        if clip is not None:
            m = ImageChops.multiply(m, clip)
        layer = colour.copy()
        dl = ImageDraw.Draw(layer)
        axis = FIRST + k * math.tau / PETALS
        for off, reach in ((-0.4, 0.55), (0.0, 0.72), (0.4, 0.55)):                # the veins
            vein = []
            for i in range(13):
                t = 0.2 + (reach - 0.2) * i / 12
                a = axis + off * (0.25 + 0.75 * t)
                vein.append(at((math.cos(a) * r * t, -math.sin(a) * r * t)))
            dl.line(vein, fill=(226, 150, 22, 255), width=max(1, int(r * 0.03)), joint='curve')
        dl.line(pts[1:], fill=ink, width=line_w * 2, joint='curve')
        dl.line([pts[-1], pts[0], pts[1]], fill=ink, width=line_w, joint='curve')
        out.paste(layer, (0, 0), m)
        body.paste(255, (0, 0), m)

    for k in range(PETALS):
        petal(k)
    # The first petal lies over the last one, as each lies over the one before: draw that half again.
    half = Image.new('L', (w, h), 0)
    a0 = FIRST - math.radians(60)
    ImageDraw.Draw(half).polygon([at((0, 0)), at((math.cos(a0) * r * 2, -math.sin(a0) * r * 2)),
                                  at((math.cos(FIRST - 0.2) * r * 2, -math.sin(FIRST - 0.2) * r * 2))], fill=255)
    petal(0, clip=half)

    line, knobs = column(r)
    dd, db = ImageDraw.Draw(out), ImageDraw.Draw(body)
    for grow, fill in ((line_w, ink), (0, (255, 196, 44, 255))):
        for x, y, wd in line[3:]:
            px, py = at((x, y))
            q = wd / 2 + grow
            dd.ellipse([px - q, py - q, px + q, py + q], fill=fill)
            db.ellipse([px - q, py - q, px + q, py + q], fill=255)
    for grow, fill in ((line_w, ink), (0, (255, 222, 96, 255))):
        for x, y, kr in knobs:
            px, py = at((x, y))
            q = kr * r + grow
            dd.ellipse([px - q, py - q, px + q, py + q], fill=fill)
            db.ellipse([px - q, py - q, px + q, py + q], fill=255)
    small = (w // s, h // s)
    return out.resize(small, Image.LANCZOS), body.resize(small, Image.LANCZOS), (cx / s, cy / s)


# ---------------------------------------------------------------- the logo, smooth

def grow(mask, by):
    """The mask made `by` pixels fatter all round, with a smooth edge."""
    if by <= 0:
        return mask
    blurred = mask.filter(ImageFilter.GaussianBlur(by / 1.5))
    return blurred.point(lambda v: max(0, min(255, int((v - 17) * 40 + 128))))


def tint(mask, colour, alpha=1.0):
    layer = Image.new('RGBA', mask.size, colour + (0,))
    layer.putalpha(mask.point(lambda v: int(v * alpha)))
    return layer


def logo(height=150, text='Adorninho'):
    """The logo for the frame: the letters `height` pixels tall, on anything dark."""
    word, base = wordmark(height, text)
    flower, body, (fx, fy) = hibiscus(int(height * 1.72))
    pad = int(height * 0.28)
    w = word.width + flower.width + pad * 2
    h = max(word.height, flower.height) + pad * 2 + int(height * 0.5)
    wx, wy = pad, pad + int(height * 0.62)
    # The flower sits on the end of the word, over the last letter's shoulder.
    ox, oy = wx + word.width + int(height * 0.7) - int(fx), wy + int(height * 0.36) - int(fy)

    letters = Image.new('L', (w, h), 0)
    letters.paste(word, (wx, wy))
    petals = Image.new('L', (w, h), 0)
    petals.paste(body, (ox, oy))
    both = ImageChops.lighter(letters, petals)

    img = Image.new('RGBA', (w, h), (0, 0, 0, 0))
    black = grow(both, height * 0.075)
    # Close the pinholes the outline leaves between two letters, so no keyline shows through.
    black = ImageChops.invert(grow(ImageChops.invert(grow(black, height * 0.03)), height * 0.03))
    white = grow(both, height * 0.11)
    shadow = ImageChops.offset(white, int(height * 0.03), int(height * 0.06)).filter(ImageFilter.GaussianBlur(height * 0.05))
    img.alpha_composite(tint(shadow, (0, 0, 0), 0.6))
    img.alpha_composite(tint(white, (246, 240, 226)))
    img.alpha_composite(tint(black, (22, 12, 12)))

    # The letters: red enamel, lighter at the top, with a darker rim and a soft shine.
    yy = np.clip((np.arange(h) - wy) / max(1, word.height), 0, 1)[:, None]
    top, bot = np.asarray((238, 62, 48)), np.asarray((196, 26, 32))
    arr = np.zeros((h, w, 4), np.uint8)
    arr[..., :3] = (top + (bot - top) * yy[..., None]).astype(np.uint8)
    arr[..., 3] = np.asarray(letters)
    img.alpha_composite(Image.fromarray(arr, 'RGBA'))
    inner = letters.filter(ImageFilter.GaussianBlur(height * 0.022)).point(lambda v: 255 if v > 200 else 0)
    rim = ImageChops.subtract(letters, inner.filter(ImageFilter.GaussianBlur(height * 0.008)))
    img.alpha_composite(tint(rim, (120, 8, 16), 0.75))
    shine = ImageChops.multiply(inner, ImageChops.invert(ImageChops.offset(inner, 0, int(height * 0.07))))
    shine = ImageChops.multiply(shine, ImageChops.offset(inner, 0, -int(height * 0.012)))
    img.alpha_composite(tint(shine.filter(ImageFilter.GaussianBlur(height * 0.012)), (255, 176, 150), 0.45))

    # The flower goes over the letters, with the black between them.
    gap = ImageChops.multiply(grow(petals, height * 0.05), letters)
    img.alpha_composite(tint(gap, (22, 12, 12)))
    layer = Image.new('RGBA', (w, h), (0, 0, 0, 0))
    layer.paste(flower, (ox, oy))
    img.alpha_composite(layer)
    return img.crop(img.getbbox())


if __name__ == '__main__':
    lg = logo(300)
    print('logo', lg.size)
    if len(sys.argv) > 1:
        bg = Image.new('RGBA', (lg.width + 80, lg.height + 80), (28, 28, 28, 255))
        bg.alpha_composite(lg, (40, 40))
        bg.save(sys.argv[1])

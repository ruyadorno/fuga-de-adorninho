"""A small painter for scenery and props.

Everything is painted at four times the final size with gradients, soft shadows and glows,
then box-downsampled to game pixels and reduced to a small palette. That is what gives the
backgrounds their late-90s look: smooth shading that still sits on the pixel grid.
"""
import os

import numpy as np
from PIL import Image, ImageDraw, ImageFilter, ImageFont

SS = 4
ROOT = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))


def C(h, a=255):
    h = h.lstrip('#')
    return (int(h[0:2], 16), int(h[2:4], 16), int(h[4:6], 16), a)


def mix(a, b, t):
    a, b = (C(a) if isinstance(a, str) else a), (C(b) if isinstance(b, str) else b)
    return tuple(int(round(a[i] + (b[i] - a[i]) * t)) for i in range(4))


def ramp3(hi, mid, lo):
    return [(0, C(hi)), (0.45, C(mid)), (1, C(lo))]


class Painter:
    def __init__(self, w, h, bg=(0, 0, 0, 0)):
        self.w, self.h = w, h
        self.im = Image.new('RGBA', (w * SS, h * SS), bg)

    def _box(self, x0, y0, x1, y1):
        return [int(round(x0 * SS)), int(round(y0 * SS)), int(round(x1 * SS)) - 1, int(round(y1 * SS)) - 1]

    def grad(self, x0, y0, x1, y1, stops, horizontal=False, mask=None):
        """stops: [(t, colour)] with t in 0..1. Vertical unless horizontal is set."""
        X0, Y0, X1, Y1 = int(round(x0 * SS)), int(round(y0 * SS)), int(round(x1 * SS)), int(round(y1 * SS))
        w, h = max(X1 - X0, 1), max(Y1 - Y0, 1)
        n = w if horizontal else h
        ts = np.linspace(0, 1, n)
        cols = np.zeros((n, 4))
        st = sorted(stops, key=lambda s: s[0])
        for ch in range(4):
            cols[:, ch] = np.interp(ts, [s[0] for s in st], [s[1][ch] for s in st])
        arr = np.tile(cols[None, :, :], (h, 1, 1)) if horizontal else np.tile(cols[:, None, :], (1, w, 1))
        layer = Image.fromarray(arr.astype(np.uint8), 'RGBA')
        if mask is not None:
            full = Image.new('L', (w, h), 0)
            full.paste(mask.crop((X0, Y0, X0 + w, Y0 + h)))
            a = np.array(layer)
            a[..., 3] = (a[..., 3].astype(float) * np.array(full) / 255).astype(np.uint8)
            layer = Image.fromarray(a, 'RGBA')
        tmp = Image.new('RGBA', self.im.size, (0, 0, 0, 0))
        tmp.paste(layer, (X0, Y0))
        self.im.alpha_composite(tmp)

    def mask(self):
        return Image.new('L', self.im.size, 0)

    def pmask(self, pts=None, ellipse=None, rrect=None, radius=0):
        m = self.mask()
        d = ImageDraw.Draw(m)
        if pts:
            d.polygon([(x * SS, y * SS) for x, y in pts], fill=255)
        if ellipse:
            d.ellipse(self._box(*ellipse), fill=255)
        if rrect:
            d.rounded_rectangle(self._box(*rrect), radius=radius * SS, fill=255)
        return m

    def fill(self, mask, color, blur=0):
        if blur:
            mask = mask.filter(ImageFilter.GaussianBlur(blur * SS))
        layer = Image.new('RGBA', self.im.size, color[:3] + (0,))
        a = (np.array(mask).astype(float) * color[3] / 255).astype(np.uint8)
        layer.putalpha(Image.fromarray(a))
        self.im.alpha_composite(layer)

    def rect(self, x0, y0, x1, y1, color):
        ImageDraw.Draw(self.im, 'RGBA')  # keeps PIL happy about mode
        if color[3] == 255:
            ImageDraw.Draw(self.im).rectangle(self._box(x0, y0, x1, y1), fill=color)
        else:
            self.fill(self.pmask(pts=[(x0, y0), (x1, y0), (x1, y1), (x0, y1)]), color)

    def poly(self, pts, color, blur=0):
        self.fill(self.pmask(pts=pts), color, blur)

    def ell(self, box, color, blur=0):
        self.fill(self.pmask(ellipse=box), color, blur)

    def rr(self, box, radius, color, blur=0):
        self.fill(self.pmask(rrect=box, radius=radius), color, blur)

    def line(self, pts, color, width=1.0):
        m = self.mask()
        ImageDraw.Draw(m).line([(x * SS, y * SS) for x, y in pts], fill=255, width=max(1, int(round(width * SS))), joint='curve')
        self.fill(m, color)

    def gpoly(self, pts, stops, horizontal=False):
        xs = [p[0] for p in pts]
        ys = [p[1] for p in pts]
        self.grad(min(xs), min(ys), max(xs), max(ys), stops, horizontal, mask=self.pmask(pts=pts))

    def grr(self, box, radius, stops, horizontal=False):
        self.grad(box[0], box[1], box[2], box[3], stops, horizontal, mask=self.pmask(rrect=box, radius=radius))

    def gell(self, box, stops, horizontal=False):
        self.grad(box[0], box[1], box[2], box[3], stops, horizontal, mask=self.pmask(ellipse=box))

    def erase(self, mask):
        a = np.array(self.im)
        a[..., 3] = (a[..., 3].astype(float) * (1 - np.array(mask) / 255.0)).astype(np.uint8)
        self.im = Image.fromarray(a, 'RGBA')


def downsample(im):
    """Box filter to game pixels, with colour weighted by alpha so edges do not darken."""
    w, h = im.size[0] // SS, im.size[1] // SS
    return im.convert('RGBa').resize((w, h), Image.BOX).convert('RGBA')


def quantize(im, colors):
    rgb = im.convert('RGB').quantize(colors=colors, method=Image.MEDIANCUT, dither=Image.NONE).convert('RGB')
    out = rgb.convert('RGBA')
    out.putalpha(im.getchannel('A'))
    return out


def pixels(P, colors=64, hard=True, alpha_steps=None):
    """Painter to pixel art. hard: every pixel is fully there or fully gone."""
    im = downsample(P.im if isinstance(P, Painter) else P)
    a = np.array(im.getchannel('A')).astype(float)
    if hard:
        a = np.where(a >= 128, 255, 0)
    elif alpha_steps:
        a = np.round(a / 255 * alpha_steps) / alpha_steps * 255
    im.putalpha(Image.fromarray(a.astype(np.uint8)))
    return quantize(im, colors)


def outline(im, strength=0.4, sides=((0, 1), (1, 0), (0, -1), (-1, 0))):
    """A one pixel outline in a dark tone of whatever colour it borders."""
    a = np.array(im)
    h, w = a.shape[:2]
    out = a.copy()
    for y in range(h):
        for x in range(w):
            if a[y, x, 3]:
                continue
            for dy, dx in sides:
                yy, xx = y + dy, x + dx
                if 0 <= yy < h and 0 <= xx < w and a[yy, xx, 3]:
                    out[y, x, :3] = (a[yy, xx, :3] * strength * np.array([0.8, 0.75, 1.0])).astype(np.uint8)
                    out[y, x, 3] = 255
                    break
    return Image.fromarray(out, 'RGBA').copy()


def pop(im, ink=(26, 16, 36)):
    """A near-black outline all the way round, corners included: for things in the lane that must stand out."""
    a = np.array(im)
    solid = a[..., 3] > 0
    grown = np.zeros_like(solid)
    h, w = solid.shape
    for dy in (-1, 0, 1):
        for dx in (-1, 0, 1):
            grown[max(0, dy):h + min(0, dy), max(0, dx):w + min(0, dx)] |= solid[max(0, -dy):h + min(0, -dy), max(0, -dx):w + min(0, -dx)]
    edge = grown & ~solid
    a[edge, :3] = ink
    a[edge, 3] = 255
    return Image.fromarray(a, 'RGBA').copy()


def recede(im, tint='#4a3a7a', amount=0.12, saturation=0.92):
    """Pushes a backdrop back: a little haze of the evening colour, a little less saturation."""
    a = np.array(im).astype(float)
    rgb = a[..., :3]
    grey = rgb.mean(axis=2, keepdims=True)
    rgb = grey + (rgb - grey) * saturation
    t = np.array([int(tint[i:i + 2], 16) for i in (1, 3, 5)], dtype=float)
    a[..., :3] = rgb * (1 - amount) + t * amount
    return Image.fromarray(a.clip(0, 255).astype(np.uint8), 'RGBA')


from bitmap_font import MARKS, TALL  # noqa: E402

_FONTS = {}


def font(name):
    if name not in _FONTS:
        pkg, file = {'tiny': ('tiny5', 'tiny5-latin-400-normal.woff'), 'arcade': ('press-start-2p', 'press-start-2p-latin-400-normal.woff')}[name]
        _FONTS[name] = ImageFont.truetype(os.path.join(ROOT, 'node_modules', '@fontsource', pkg, 'files', file), 8)
    return _FONTS[name]


def text_width(s, name='tiny'):
    return int(round(font(name).getlength(s)))


def text(im, x, y, s, col, name='tiny', shadow=None, center=False, scale=1, tall=False):
    """
    Crisp pixel lettering straight onto a finished image. y is the top of the capitals.
    `tall` draws an accented capital the way the game's own font does (bitmap_font.py): the
    capital at its full height with the accent above the line. It is for the words of the
    interface that go on a picture; print from the game's world keeps the font as it comes.
    """
    f = font(name)
    w = text_width(s, name)
    if center:
        x = int(round(x - w * scale / 2))
    # Room above the capitals, for the accents Portuguese and French put on them.
    head = 4
    m = Image.new('L', (w + 2, 12 + head), 0)
    d = ImageDraw.Draw(m)
    d.fontmode = '1'
    plain = ''.join(TALL[ch][0] if tall and ch in TALL else ch for ch in s)
    d.text((0, head), plain, font=f, fill=255)
    m = m.point(lambda v: 255 if v >= 128 else 0)
    for i, ch in enumerate(s):
        if not tall or ch not in TALL:
            continue
        base, mark = TALL[ch]
        rows = MARKS[mark]
        x0, y0, x1, _ = f.getbbox(base)
        left = int(round(f.getlength(plain[:i]))) + x0 + (x1 - x0 - len(rows[0]) + 1) // 2
        for r, row in enumerate(rows):
            for c, on in enumerate(row):
                if on == '#':
                    m.putpixel((left + c, head + y0 - len(rows) - 1 + r), 255)
    top = (f.getbbox('A')[1] + head) * scale
    if scale != 1:
        m = m.resize((m.width * scale, m.height * scale), Image.NEAREST)
    for c, off in ((shadow, 1), (col, 0)):
        if c is None:
            continue
        layer = Image.new('RGBA', m.size, tuple(c[:3]) + (255,))
        im.paste(layer, (int(x) + off, int(y) - top + off), m)
    return w


def tile_x(P_fn, width):
    """Helper for tileable strips: calls P_fn(dx) for the tile and its two neighbours."""
    for dx in (-width, 0, width):
        P_fn(dx)

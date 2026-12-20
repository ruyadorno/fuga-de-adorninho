"""Renders the smooth (non pixel art) pieces of the leather frame around the play view.

    python3 tools/art/frame.py

Writes into public/assets/frame/:
  leather.webp                 seamless black leather tile
  logo.png                     the Adorninho logo with the hibiscus
  btn-ring-<colour>.webp       ring and dark throat of an action button (9-slice)
  btn-plunger-<colour>.webp    glossy plunger of an action button (9-slice)

The look matches the approved gameplay sketch (v5). Sizes are in "design pixels": the
sketch canvas was 1080 wide, the same shape as an iPhone 16 screen. Buttons and logo
are rendered at SCALE times that size so they stay sharp on desktop screens.
Needs numpy and Pillow, and `npm install` for the Lobster font.
"""
import os
import numpy as np
from PIL import Image, ImageDraw, ImageFilter, ImageFont, ImageChops

ROOT = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
OUT = os.path.join(ROOT, 'public', 'assets', 'frame')
LOB = os.path.join(ROOT, 'node_modules', '@fontsource', 'lobster', 'files', 'lobster-latin-400-normal.woff')
SCALE = 2

COLOURS = {'blue': (30, 74, 168), 'yellow': (214, 158, 22), 'green': (24, 132, 62)}


def rmask(size, box, radius):
    m = Image.new('L', size, 0)
    ImageDraw.Draw(m).rounded_rectangle(box, radius=radius, fill=255)
    return m


def shift(m, dx, dy):
    return ImageChops.offset(m, int(dx), int(dy))


def comp(img, mask, color, alpha=1.0):
    layer = Image.new('RGBA', img.size, color + (0,))
    layer.putalpha(Image.fromarray((np.asarray(mask).astype(float) * alpha).astype(np.uint8)))
    img.alpha_composite(layer)


def wrap_blur(a, sigma):
    """Gaussian blur that wraps around the edges, so the result tiles."""
    r = int(sigma * 3) + 1
    k = np.exp(-(np.arange(-r, r + 1) ** 2) / (2 * sigma ** 2))
    k /= k.sum()
    p = np.pad(a, ((0, 0), (r, r)), mode='wrap')
    p = np.stack([np.convolve(row, k, mode='valid') for row in p])
    p = np.pad(p, ((r, r), (0, 0)), mode='wrap')
    return np.stack([np.convolve(col, k, mode='valid') for col in p.T]).T


def leather(size=768, seed=3):
    rng = np.random.default_rng(seed)

    def nz(r):
        a = wrap_blur(rng.random((size, size)), r)
        return (a - a.mean()) / (a.std() + 1e-6)

    cells, fine, broad = nz(2.6), nz(0.9), nz(14)
    crease = np.exp(-(cells / 0.33) ** 2)  # thin valleys between pebbles
    gx = np.roll(cells, -1, 1) - np.roll(cells, 1, 1)
    gy = np.roll(cells, -1, 0) - np.roll(cells, 1, 0)
    emboss = -(gx * 0.35 + gy * 0.35)
    v = np.clip(25 + 46 * emboss - 9 * crease + 1.6 * fine + 2.0 * broad, 4, 80)
    rgb = np.stack([v, v, v * 1.07], -1)
    return Image.fromarray(rgb.astype(np.uint8), 'RGB')


def soften(a, sigma):
    r = int(sigma * 3)
    k = np.exp(-(np.arange(-r, r + 1) ** 2) / (2 * sigma ** 2))
    k /= k.sum()
    p = np.pad(a, r, mode='edge')
    p = np.stack([np.convolve(row, k, mode='valid') for row in p])
    return np.stack([np.convolve(col, k, mode='valid') for col in p.T]).T


def button_layers(base, w=296, h=456, radius=58, s=SCALE):
    """The arcade button look stretched over a rounded rectangle. Returns (ring, plunger) images."""
    W, H = w * s, h * s
    radius *= s
    ringw, gapw, roll = 26.0 * s, 5.0 * s, 46.0 * s
    cx, cy, hw, hh = W / 2, H / 2, W / 2, H / 2
    yy, xx = np.mgrid[0:H, 0:W].astype(float)
    yy += 0.5
    xx += 0.5
    qx, qy = np.abs(xx - cx) - (hw - radius), np.abs(yy - cy) - (hh - radius)
    d = np.hypot(np.maximum(qx, 0), np.maximum(qy, 0)) + np.minimum(np.maximum(qx, qy), 0) - radius  # < 0 inside
    gy, gx = np.gradient(d)
    gl = np.maximum(np.hypot(gx, gy), 1e-6)
    ux, uy = gx / gl, gy / gl
    L = np.array([-0.42, -0.62, 0.66])
    L /= np.linalg.norm(L)
    Hh = L + np.array([0, 0, 1.0])
    Hh /= np.linalg.norm(Hh)
    b = np.array(base, float)

    def lit(nx, ny, amb, sp_pow, sp_amt):
        nz = np.sqrt(np.clip(1 - nx ** 2 - ny ** 2, 0, 1))
        diff = np.clip(nx * L[0] + ny * L[1] + nz * L[2], 0, 1)
        spec = np.clip(nx * Hh[0] + ny * Hh[1] + nz * Hh[2], 0, 1) ** sp_pow
        return (amb + 1.0 * diff)[..., None] * b + 255 * sp_amt * spec[..., None]

    def layer(col, alpha):
        arr = np.zeros(col.shape[:2] + (4,), np.uint8)
        arr[..., :3] = np.clip(col, 0, 255)
        arr[..., 3] = (np.clip(alpha, 0, 1) * 255).astype(np.uint8)
        return Image.fromarray(arr, 'RGBA')

    ring = Image.new('RGBA', (W, H), (0, 0, 0, 0))
    t = np.clip((d + ringw / 2) / (ringw / 2), -1, 1) * 0.92
    ring.alpha_composite(layer(lit(t * ux, t * uy, 0.26, 36, 0.75), np.clip(0.5 - d, 0, 1) * np.clip(d + ringw + 0.5, 0, 1)))
    ring.alpha_composite(layer(np.zeros(d.shape + (3,)) + 4, np.clip(-(d + ringw) + 0.5, 0, 1)))  # dark throat

    # plunger: flat-topped pillow with rolled edges and a slight overall dome
    di = -(d + ringw + gapw)
    sl = np.clip(1 - di / roll, 0, 1) ** 1.6 * 0.86
    nx = sl * ux + 0.16 * (xx - cx) / hw
    ny = sl * uy + 0.16 * (yy - cy) / hh
    nx, ny = soften(nx, 7 * s), soften(ny, 7 * s)
    col = lit(nx, ny, 0.30, 30, 0.55)
    col *= (1 - 0.40 * np.clip(1 - di / (10.0 * s), 0, 1) ** 2)[..., None]
    bounce = np.clip(((xx - cx) / hw * 0.55 + (yy - cy) / hh * 0.83), 0, 1) ** 3 * np.clip(1 - di / (roll * 1.4), 0, 1)
    col += (bounce * 60)[..., None] * (b / max(b.max(), 1))
    plunger = layer(col, np.clip(di + 0.5, 0, 1))
    # soft window reflection across the upper part of the plunger
    x0, y0, x1, y1 = 0, 0, W, H
    rg = ringw + gapw
    pm = rmask((W, H), (x0 + rg, y0 + rg, x1 - rg, y1 - rg), radius - rg)
    refl = Image.new('L', (W, H), 0)
    ImageDraw.Draw(refl).ellipse([x0 - hw * 0.25, y0 - hh * 0.55, x1 - hw * 0.15, y0 + hh * 0.62], fill=255)
    inner = rmask((W, H), (x0 + rg + 16 * s, y0 + rg + 14 * s, x1 - rg - 16 * s, y1 - rg - 16 * s), radius - rg - 14 * s)
    refl = ImageChops.multiply(refl, inner).filter(ImageFilter.GaussianBlur(7 * s))
    comp(plunger, ImageChops.multiply(refl, pm), (255, 255, 255), 0.13)
    return ring, plunger


def hibiscus_vec(size):
    s = size
    im = Image.new('RGBA', (s, s), (0, 0, 0, 0))

    def petals(scale, col):
        layer = Image.new('RGBA', (s, s), (0, 0, 0, 0))
        for k in range(5):
            p = Image.new('RGBA', (s, s), (0, 0, 0, 0))
            d = ImageDraw.Draw(p)
            w, h = s * 0.30 * scale, s * 0.34 * scale
            cy = s / 2 - s * 0.24
            d.ellipse([s / 2 - w / 2, cy - h / 2, s / 2 + w / 2, cy + h / 2], fill=col)
            layer.alpha_composite(p.rotate(k * 72 + 8, resample=Image.BICUBIC, center=(s / 2, s / 2)))
        return layer

    im.alpha_composite(petals(1.42, (244, 238, 222, 255)))
    im.alpha_composite(petals(1.24, (60, 30, 6, 255)))
    im.alpha_composite(petals(1.0, (255, 205, 40, 255)))
    hl = petals(0.62, (255, 236, 130, 255))
    im.alpha_composite(ImageChops.offset(hl, -int(s * 0.012), -int(s * 0.02)))
    d = ImageDraw.Draw(im)
    c = s / 2
    d.ellipse([c - s * 0.075, c - s * 0.075, c + s * 0.075, c + s * 0.075], fill=(214, 40, 30, 255))
    d.line([(c, c), (c + s * 0.2, c - s * 0.24)], fill=(240, 120, 30, 255), width=max(2, int(s * 0.04)))
    d.ellipse([c + s * 0.16, c - s * 0.3, c + s * 0.25, c - s * 0.21], fill=(214, 40, 30, 255))
    return im


def logo(size=96 * SCALE):
    k = size / 96.0
    img = Image.new('RGBA', (int(560 * k), int(190 * k)), (0, 0, 0, 0))
    x, y = int(16 * k), int(28 * k)
    f = ImageFont.truetype(LOB, size)
    txt = 'Adorninho'
    tmp = Image.new('RGBA', img.size, (0, 0, 0, 0))
    d = ImageDraw.Draw(tmp)
    d.text((x + 4 * k, y + 7 * k), txt, font=f, fill=(0, 0, 0, 170), stroke_width=int(9 * k), stroke_fill=(0, 0, 0, 170))
    img.alpha_composite(tmp.filter(ImageFilter.GaussianBlur(5 * k)))
    d = ImageDraw.Draw(img)
    d.text((x, y), txt, font=f, fill=(244, 238, 222, 255), stroke_width=int(9 * k), stroke_fill=(244, 238, 222, 255))
    d.text((x, y), txt, font=f, fill=(42, 8, 10, 255), stroke_width=int(5 * k), stroke_fill=(42, 8, 10, 255))
    m = Image.new('L', img.size, 0)
    ImageDraw.Draw(m).text((x, y), txt, font=f, fill=255)
    bb = m.getbbox()
    yy = np.clip((np.arange(img.size[1]) - bb[1]) / (bb[3] - bb[1]), 0, 1)[:, None]
    arr = np.zeros((img.size[1], img.size[0], 4), np.uint8)
    top, bot = (255, 98, 72), (206, 28, 36)
    for i in range(3):
        arr[..., i] = top[i] + (bot[i] - top[i]) * yy
    arr[..., 3] = np.asarray(m)
    img.alpha_composite(Image.fromarray(arr, 'RGBA'))
    hi = ImageChops.multiply(m, ImageChops.invert(shift(m, 0, 5 * k)))
    comp(img, hi.filter(ImageFilter.GaussianBlur(0.8 * k)), (255, 200, 170), 0.55)
    fs = int(size * 0.98)
    img.alpha_composite(hibiscus_vec(fs), (bb[2] - int(fs * 0.16), max(0, bb[1] - int(fs * 0.28))))
    return img.crop(img.getbbox())


if __name__ == '__main__':
    os.makedirs(OUT, exist_ok=True)
    leather().save(os.path.join(OUT, 'leather.webp'), quality=90, method=6)
    lg = logo()
    lg.save(os.path.join(OUT, 'logo.png'), optimize=True)
    print('logo', lg.size)
    for name, base in COLOURS.items():
        ring, plunger = button_layers(base)
        ring.save(os.path.join(OUT, f'btn-ring-{name}.webp'), quality=92, method=6)
        plunger.save(os.path.join(OUT, f'btn-plunger-{name}.webp'), quality=92, method=6)
        print(name, ring.size)

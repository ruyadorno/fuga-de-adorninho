"""Backgrounds for Scenario 1: the office floor, the lobby and the street outside.

Each function returns one layer as pixel art. Layers repeat sideways, so everything is
drawn three times (the tile and a copy on each side) to make the seams line up.
The game scrolls the layers at different speeds (see src/views/backdrop.ts).
"""
import math
import random

from PIL import Image, ImageDraw

from paint import C, Painter, mix, pixels, ramp3, recede, text, text_width

FLOOR_Y = 196  # where the wall meets the floor
GROUND = 204   # where feet touch
FRONT = 228    # the front edge of the floor
V = 240


def wrap(width, fn):
    for dx in (-width, 0, width):
        fn(dx)


# ------------------------------------------------------------------ sky and skyline

def sky():
    W, H = 480, 152
    P = Painter(W, H, (0, 0, 0, 255))
    P.grad(0, 0, W, H, [(0, C('#27308c')), (0.22, C('#7440a6')), (0.42, C('#e2588c')), (0.6, C('#ff8a58')), (0.78, C('#ffc869')), (1, C('#ffeeb0'))])
    wrap(W, lambda dx: P.ell((dx + 70, 62, dx + 150, 142), C('#ffe08a', 130), blur=10))
    wrap(W, lambda dx: P.ell((dx + 98, 90, dx + 122, 114), C('#fffbe0')))
    clouds = [(36, 60, 34, '#f58fb4'), (150, 44, 46, '#c46cc0'), (226, 72, 40, '#ff9aa6'), (190, 100, 30, '#ffb47a'), (296, 30, 52, '#a85cb8'),
              (330, 86, 36, '#ffa890'), (400, 58, 44, '#e87aa8'), (452, 108, 38, '#ffc98a'), (20, 112, 30, '#ffc08a'), (270, 118, 44, '#ffd49a')]
    for cx, cy, w, col in clouds:
        def cloud(dx, cx=cx, cy=cy, w=w, col=col):
            P.ell((dx + cx - w / 2, cy - 2.5, dx + cx + w / 2, cy + 2.5), C(col, 235), blur=0.6)
            P.ell((dx + cx - w / 3, cy - 4.5, dx + cx + w / 5, cy + 0.5), C(col, 235), blur=0.6)
            P.ell((dx + cx - w / 2 + 3, cy + 0.5, dx + cx + w / 2 - 3, cy + 3), C('#6a3f98', 90), blur=0.8)
        wrap(W, cloud)
    return pixels(P, colors=40)


def skyline():
    """Three rows of far buildings. Row 0 of the image is world y 52."""
    W, H, TOP = 480, 100, 52
    P = Painter(W, H)
    base = 152 - TOP

    def row(col_top, col_bot, lo, hi, wmin, wmax, seed):
        r = random.Random(seed)
        x, out = 0, []
        while x < W:
            w = r.randint(wmin, wmax)
            top = r.randint(lo, hi) - TOP
            mast = r.randint(6, 12) if r.random() < 0.35 else 0
            cap = r.random() < 0.3
            out.append((x, top, w))

            def one(dx, x=x, w=w, top=top, mast=mast, cap=cap):
                P.grad(dx + x, top, dx + x + w, base, [(0, C(col_top)), (1, C(col_bot))])
                if mast:
                    P.rect(dx + x + w / 2 - 0.5, top - mast, dx + x + w / 2 + 0.5, top, C(col_top))
                if cap:
                    P.rect(dx + x + 2, top - 3, dx + x + w - 3, top, C(col_top))
            wrap(W, one)
            x += w + r.randint(0, 3)
        return out

    row('#c070a8', '#f89a8a', 112, 132, 10, 20, 3)
    wrap(W, lambda dx: P.rect(dx, 100 - TOP, dx + W, base, C('#ff9a6a', 40)))
    row('#7444a0', '#b8588e', 102, 130, 12, 22, 11)

    def landmark(dx):
        # a stepped tower with a flag mast, as on the old downtown skyline
        x = dx + 300
        for w, top in ((26, 96), (18, 82), (10, 70)):
            P.grad(x - w / 2, top - TOP, x + w / 2, base, [(0, C('#7444a0')), (1, C('#b8588e'))])
        P.rect(x - 0.5, 58 - TOP, x + 0.5, 70 - TOP, C('#7444a0'))
    wrap(W, landmark)
    near = row('#2c2266', '#4a2c78', 92, 128, 14, 26, 5)

    def antenna(dx):
        x = dx + 96
        P.poly([(x - 4, 104 - TOP), (x, 60 - TOP), (x + 4, 104 - TOP)], C('#2c2266'))
        P.poly([(x - 2.4, 104 - TOP), (x, 70 - TOP), (x + 2.4, 104 - TOP)], C('#7440a6'))
        P.rect(x - 0.5, 54 - TOP, x + 0.5, 62 - TOP, C('#2c2266'))
    wrap(W, antenna)
    im = pixels(P, colors=24)
    px = im.load()
    r = random.Random(4)
    lights = [(255, 226, 120, 255), (255, 190, 90, 255), (255, 240, 180, 255)]
    for x, top, w in near:
        for wy in range(top + 3, base - 2, 4):
            for wx in range(x + 2, x + w - 2, 3):
                if r.random() < 0.22:
                    px[wx % W, wy] = r.choice(lights)
    px[96, 54 - TOP] = (255, 80, 80, 255)
    return im


# ------------------------------------------------------------------ office

def office_wall():
    """The window wall and ceiling. The glass is see-through so the city shows behind it."""
    W, H, PITCH = 352, FLOOR_Y, 88
    P = Painter(W, H)
    P.grad(0, 0, W, 22, [(0, C('#0f2236')), (1, C('#1c3d55'))])
    P.rect(0, 21, W, 22.5, C('#0a1826'))
    for x0 in (16, 192):   # glowing ceiling panels
        P.rr((x0 - 6, 6, x0 + 62, 30), 6, C('#ffe9a8', 60), blur=5)
        P.grr((x0, 9, x0 + 56, 16), 2, [(0, C('#fffdf0')), (1, C('#ffe8a0'))])
        P.rect(x0, 16, x0 + 56, 17, C('#c89a4a'))
    for k in range(W // PITCH):
        x0 = k * PITCH
        g0, g1 = x0 + 8, x0 + PITCH
        P.rect(g0, 26, g1, 150, C('#bfe8ff', 26))   # a hint of glass
        for j in (0, 1):
            gx = g0 + 12 + j * 42
            P.poly([(gx, 30), (gx + 5, 30), (gx - 9, 54), (gx - 14, 54)], C('#ffffff', 40))
            P.poly([(gx + 8, 64), (gx + 11, 64), (gx - 17, 140), (gx - 20, 140)], C('#ffffff', 26))
        P.grad(x0, 22, x0 + 8, 152, [(0, C('#1d6470')), (0.5, C('#2c8f94')), (1, C('#1f6a78'))], horizontal=True)
        P.rect(x0, 22, x0 + 0.75, 152, C('#0d3a48'))
        P.rect(x0 + 7.25, 22, x0 + 8, 152, C('#0d3a48'))
        P.rect(x0 + 1, 22, x0 + 2, 152, C('#6fe0d0', 170))
        P.rect(g0, 56, g1, 58.5, C('#12465a'))
        P.rect(g0, 56, g1, 56.75, C('#5fd0c8'))
        mx = (g0 + g1) / 2
        P.rect(mx - 1, 22, mx + 1, 152, C('#12465a'))
        P.rect(mx - 1, 22, mx - 0.4, 152, C('#5fd0c8', 200))
    P.grad(0, 22, W, 26, [(0, C('#0d3a48')), (1, C('#1d6470'))])
    P.grad(0, 150, W, 155, [(0, C('#8ff0dc')), (0.4, C('#3fb0a8')), (1, C('#1a5c6a'))])
    P.grad(0, 155, W, FLOOR_Y, [(0, C('#237a82')), (1, C('#154a5a'))])
    for k in range(W // PITCH):   # warm light pouring in
        g0, g1 = k * PITCH + 8, (k + 1) * PITCH
        wrap(W, lambda dx: P.poly([(dx + g0 + 2, 155), (dx + g1 - 2, 155), (dx + g1 + 24, FLOOR_Y), (dx + g0 + 28, FLOOR_Y)], C('#ffd890', 30), blur=2))
    return pixels(P, colors=48, hard=False, alpha_steps=8)


def office_cubicles():
    """Partition panels in front of the wall. Row 0 of the image is world y 120."""
    W, H, TOP = 384, 80, 120
    P = Painter(W, H)
    panels = [(2, 84, '#ff8a6a', '#e25a52', '#b83a48'), (92, 188, '#5cc8ec', '#2f98c8', '#1f6ea0'), (194, 268, '#b79aff', '#8a62ea', '#6040c0'), (276, 378, '#ffc85a', '#f0a030', '#c87818')]
    bot = FLOOR_Y + 1 - TOP
    for x0, x1, hi, mid, lo in panels:
        P.rr((x0, 140 - TOP, x1, bot + 4), 1, C('#000000', 80), blur=2.5)
        P.grad(x0, 138 - TOP, x1, bot, [(0, C(hi)), (0.35, C(mid)), (1, C(lo))])
        P.grad(x0, 138 - TOP, x0 + 10, bot, [(0, C('#ffffff', 46)), (1, C('#ffffff', 0))], horizontal=True)
        P.grad(x1 - 8, 138 - TOP, x1, bot, [(0, C('#000000', 0)), (1, C('#000000', 70))], horizontal=True)
        for sx in range(int(x0) + 22, int(x1) - 6, 22):
            P.rect(sx, 142 - TOP, sx + 0.6, bot, C('#000000', 46))
            P.rect(sx + 0.6, 142 - TOP, sx + 1.1, bot, C('#ffffff', 30))
        P.grad(x0 - 1, 135 - TOP, x1 + 1, 139 - TOP, [(0, C('#ffffff')), (0.5, C('#c4d2e0')), (1, C('#7d8ea6'))])
        P.rect(x0 - 1, 139 - TOP, x1 + 1, 139.75 - TOP, C('#3a465e', 200))
    y = 135 - TOP   # things that show over the partitions
    # a CRT monitor seen from behind the first panel
    P.grr((30, y - 15, 52, y), 2.5, [(0, C('#fff8e4')), (0.6, C('#e8d8b4')), (1, C('#b8a47e'))])
    P.grr((32, y - 13, 50, y - 3), 1.5, [(0, C('#7af0ff')), (0.5, C('#38b8f0')), (1, C('#2a6ad8'))])
    P.poly([(33, y - 12), (38, y - 12), (34, y - 7), (33, y - 7)], C('#ffffff', 110))
    # binders
    bx = 120
    for col, bh, bw in (('#ff5a6e', 12, 4), ('#ffc23a', 10, 3), ('#3fb8e8', 13, 4), ('#6fdc6a', 9, 3), ('#b08af0', 11, 4)):
        P.grad(bx, y - bh, bx + bw, y, [(0, C(col)), (1, mix(col, '#000000', 0.35))], horizontal=True)
        P.rect(bx, y - bh + 2, bx + bw, y - bh + 3, C('#ffffff', 150))
        bx += bw + 0.5
    # a small cactus in a pot
    P.grr((160, y - 6, 168, y), 1, [(0, C('#ffa06a')), (1, C('#b8482a'))])
    P.grr((161.5, y - 15, 166.5, y - 5), 2.4, [(0, C('#7ae87a')), (1, C('#1f8a4a'))], horizontal=True)
    P.ell((163, y - 17, 165.5, y - 14.5), C('#ff6a9a'))
    # desk lamp
    P.line([(226, y), (226, y - 8), (234, y - 13)], C('#3a465e'), 1)
    P.gpoly([(231, y - 16), (239, y - 13), (236, y - 9), (230, y - 12)], [(0, C('#ffe27a')), (1, C('#f0a030'))])
    # a leafy plant
    for ang, ln in ((-50, 15), (-20, 19), (10, 20), (38, 16), (62, 11)):
        a = math.radians(ang - 90)
        bx0, by0 = 330, y - 4
        tx, ty = bx0 + math.cos(a) * ln * 0.7, by0 + math.sin(a) * ln
        nx, ny = -math.sin(a) * 3, math.cos(a) * 2
        mx, my = (bx0 + tx) / 2, (by0 + ty) / 2
        P.gpoly([(bx0, by0), (mx + nx, my + ny), (tx, ty), (mx - nx, my - ny)], [(0, C('#8df07a')), (0.45, C('#35b85c')), (1, C('#157a46'))])
    P.grr((325, y - 6, 335, y), 1, [(0, C('#ffffff')), (1, C('#b8c4d8'))])
    im = pixels(P, colors=64)
    d = ImageDraw.Draw(im)
    # pin-ups: the flag, a beach postcard, sticky notes, a calendar
    fy = 147 - TOP
    d.rectangle([10, fy, 26, fy + 11], fill=(20, 60, 30, 255))
    d.rectangle([11, fy + 1, 25, fy + 10], fill=(40, 176, 80, 255))
    d.polygon([(18, fy + 2), (24, fy + 5.5), (18, fy + 9), (12, fy + 5.5)], fill=(255, 220, 60, 255))
    d.ellipse([16, fy + 3, 20, fy + 8], fill=(40, 90, 210, 255))
    x, y0 = 102, 146 - TOP
    d.rectangle([x, y0, x + 15, y0 + 12], fill=(255, 255, 255, 255))
    d.rectangle([x + 1, y0 + 1, x + 14, y0 + 6], fill=(96, 208, 255, 255))
    d.rectangle([x + 1, y0 + 7, x + 14, y0 + 11], fill=(255, 226, 150, 255))
    d.line([(x + 1, y0 + 6), (x + 14, y0 + 6)], fill=(40, 150, 220, 255))
    d.ellipse([x + 9, y0 + 2, x + 12, y0 + 5], fill=(255, 240, 120, 255))
    d.line([(x + 4, y0 + 9), (x + 4, y0 + 4)], fill=(120, 70, 30, 255))
    d.point([(x + 3, y0 + 4), (x + 5, y0 + 4), (x + 2, y0 + 5), (x + 6, y0 + 5), (x + 4, y0 + 3)], fill=(40, 160, 70, 255))
    for (sx, sy, c) in ((40, 148, (255, 232, 110)), (48, 153, (255, 150, 190)), (150, 146, (190, 255, 150)), (210, 150, (255, 232, 110)), (300, 147, (150, 220, 255)), (308, 152, (255, 170, 120))):
        d.rectangle([sx, sy - TOP, sx + 5, sy - TOP + 5], fill=c + (255,))
        d.line([(sx, sy - TOP + 5), (sx + 5, sy - TOP + 5)], fill=tuple(int(v * 0.75) for v in c) + (255,))
    cx, cy = 236, 146 - TOP   # calendar
    d.rectangle([cx, cy, cx + 13, cy + 14], fill=(255, 255, 255, 255))
    d.rectangle([cx, cy, cx + 13, cy + 3], fill=(226, 60, 70, 255))
    for j in range(3):
        for i in range(4):
            d.point([(cx + 2 + i * 3, cy + 6 + j * 3)], fill=(90, 100, 130, 255))
    return im


def office_floor():
    W, H = 240, V - FLOOR_Y
    P = Painter(W, H, (0, 0, 0, 255))
    f = FRONT - FLOOR_Y
    P.grad(0, 0, W, f, [(0, C('#f2b572')), (0.35, C('#d9944f')), (1, C('#b06c36'))])
    for y in (7, 15, 24):
        P.rect(0, y, W, y + 0.5, C('#8a4e24', 120))
    r2 = random.Random(21)
    for y0, y1 in ((0, 7), (7, 15), (15, 24), (24, f)):
        x = r2.randint(0, 30)
        while x < W - 10:
            P.rect(x, y0, x + 0.5, y1, C('#8a4e24', 110))
            x += r2.randint(34, 60)
    for x0 in (20, 140):   # window light on the boards
        wrap(W, lambda dx: P.poly([(dx + x0, 0), (dx + x0 + 70, 0), (dx + x0 + 88, f), (dx + x0 + 18, f)], C('#fff0b8', 60), blur=2))
        wrap(W, lambda dx: P.poly([(dx + x0 + 8, 0), (dx + x0 + 30, 0), (dx + x0 + 48, f), (dx + x0 + 26, f)], C('#fffbe0', 50), blur=1.5))
    P.rect(0, 0, W, 0.75, C('#5a3018', 170))
    P.grad(0, f, W, H, [(0, C('#7a4526')), (0.25, C('#5a3018')), (1, C('#3a1c0e'))])
    P.rect(0, f - 0.5, W, f + 0.5, C('#ffd896'))
    return pixels(P, colors=24)


def beach_picture(P, ix0, iy0, ix1, iy1):
    """The beach he daydreams about: sky, sea, sand and one palm."""
    h = iy1 - iy0
    P.grad(ix0, iy0, ix1, iy0 + h * 0.52, [(0, C('#3aa8f0')), (1, C('#bff0ff'))])
    P.ell((ix1 - 20, iy0 + 4, ix1 - 10, iy0 + 14), C('#fff6a0'))
    P.grad(ix0, iy0 + h * 0.52, ix1, iy0 + h * 0.74, [(0, C('#1a8ad8')), (1, C('#5fe0e0'))])
    P.rect(ix0, iy0 + h * 0.72, ix1, iy0 + h * 0.75, C('#ffffff'))
    P.grad(ix0, iy0 + h * 0.75, ix1, iy1, [(0, C('#ffe8a8')), (1, C('#f0c070'))])
    P.line([(ix0 + 14, iy1), (ix0 + 16, iy0 + h * 0.48), (ix0 + 20, iy0 + h * 0.26)], C('#8a5a2a'), 1.6)
    for ang in (-150, -110, -60, -20, 30):
        a = math.radians(ang)
        tx, ty = ix0 + 20 + math.cos(a) * 11, iy0 + h * 0.26 + math.sin(a) * 7 + 3
        P.poly([(ix0 + 20, iy0 + h * 0.24), ((ix0 + 20 + tx) / 2, (iy0 + h * 0.19 + ty) / 2 - 3), (tx, ty)], C('#1f9a4a'))


# ------------------------------------------------------------------ lobby

def lobby_wall():
    W, H = 480, FLOOR_Y
    P = Painter(W, H, (0, 0, 0, 255))
    r = random.Random(12)
    P.grad(0, 0, W, 22, [(0, C('#1c120e')), (1, C('#3a2a1e'))])
    P.grad(0, 22, W, 168, [(0, C('#f8e8c6')), (0.6, C('#ecd4a4')), (1, C('#d8b47c'))])
    for _ in range(60):   # veins in the stone
        x, y = r.uniform(0, W), r.uniform(26, 164)
        ln = r.uniform(8, 26)
        wrap(W, lambda dx: P.line([(dx + x, y), (dx + x + ln * 0.5, y + r.uniform(-2, 2)), (dx + x + ln, y + r.uniform(-3, 3))], C('#c89a62', 70), 0.5))
    for x in range(0, W, 48):
        P.rect(x, 22, x + 0.6, 168, C('#b8905a', 150))
        P.rect(x + 0.6, 22, x + 1.2, 168, C('#fff8e0', 150))
    P.rect(0, 94, W, 94.6, C('#b8905a', 130))
    P.rect(0, 94.6, W, 95.2, C('#fff8e0', 120))
    P.rect(0, 21, W, 22.6, C('#120a08'))
    for x in range(24, W, 60):   # downlights
        P.ell((x - 5, 18.5, x + 5, 22.5), C('#fff6d0'))
        P.poly([(x - 4, 22), (x + 4, 22), (x + 26, 150), (x - 26, 150)], C('#fff2c0', 34), blur=4)
    P.grad(0, 168, W, 171, [(0, C('#fff0a0')), (0.5, C('#d8a030')), (1, C('#8a5a10'))])
    P.grad(0, 171, W, H, [(0, C('#2a7a62')), (0.5, C('#1c5a48')), (1, C('#0f382e'))])
    for _ in range(40):
        x, y = r.uniform(0, W), r.uniform(173, 194)
        ln = r.uniform(6, 18)
        wrap(W, lambda dx: P.line([(dx + x, y), (dx + x + ln, y + r.uniform(-4, 4))], C('#8fe0c0', 70), 0.5))

    # the painting: the beach he daydreams about, in a gold frame
    fx, fy, fw, fh = 34, 60, 78, 50
    P.rr((fx - 2, fy + 3, fx + fw + 4, fy + fh + 6), 1, C('#5a3a1a', 90), blur=2)
    P.grr((fx, fy, fx + fw, fy + fh), 1, [(0, C('#fff0a0')), (0.5, C('#e0a830')), (1, C('#8a5a10'))])
    P.rect(fx + 3, fy + 3, fx + fw - 3, fy + fh - 3, C('#5a3a08'))
    beach_picture(P, fx + 4, fy + 4, fx + fw - 4, fy + fh - 4)
    ix0, iy0, ix1 = fx + 4, fy + 4, fx + fw - 4
    P.rect(ix0, iy0, ix1, iy0 + 1, C('#000000', 60))

    # reception: a long desk with a stone top, brass letters on the wall above
    dx0, dx1 = 170, 290
    P.rr((dx0 - 3, 160, dx1 + 5, H + 4), 2, C('#3a2a10', 80), blur=3)
    P.grad(dx0, 158, dx1, H, [(0, C('#7a4a26')), (0.5, C('#5c3418')), (1, C('#3a1e0c'))])
    for x in range(dx0 + 12, dx1, 18):
        P.rect(x, 160, x + 0.7, H, C('#2a1408', 150))
        P.rect(x + 0.7, 160, x + 1.3, H, C('#a8703c', 110))
    P.grad(dx0 - 3, 152, dx1 + 3, 158, [(0, C('#ffffff')), (0.5, C('#dce6e0')), (1, C('#8aa098'))])
    P.rect(dx0 - 3, 158, dx1 + 3, 159, C('#2a1408', 160))
    # flowers in a vase on the desk
    P.grr((dx1 - 22, 140, dx1 - 14, 152), 2, [(0, C('#7ad0f0')), (1, C('#2a78b8'))], horizontal=True)
    for ang, col in ((-70, '#ff5a7a'), (-100, '#ffc23a'), (-125, '#ff8a3a'), (-45, '#ff7ab0'), (-88, '#ff3a5a')):
        a = math.radians(ang)
        tx, ty = dx1 - 18 + math.cos(a) * 14, 141 + math.sin(a) * 15
        P.line([(dx1 - 18, 141), (tx, ty)], C('#2a8a4a'), 0.8)
        P.ell((tx - 3.5, ty - 3.5, tx + 3.5, ty + 3.5), C(col))
        P.ell((tx - 0.8, ty - 0.8, tx + 0.8, ty + 0.8), C('#fff0a0'))
    # desk bell and a monitor
    P.grr((dx0 + 16, 136, dx0 + 40, 152), 2, [(0, C('#f4f0e4')), (1, C('#b8ae98'))])
    P.grr((dx0 + 18, 138, dx0 + 38, 148), 1, [(0, C('#3a4a6a')), (1, C('#1a2238'))])

    # two lifts in the wall, further along
    for k, ex in enumerate((350, 396)):
        P.grr((ex - 3, 110, ex + 37, H), 1, [(0, C('#f4e8c8')), (0.5, C('#c8b088')), (1, C('#8a7250'))], horizontal=True)
        P.grad(ex, 114, ex + 34, H, [(0, C('#e8eef4')), (0.5, C('#a8b4c4')), (1, C('#6a7688'))])
        P.rect(ex + 16.6, 114, ex + 17.4, H, C('#3a4454'))
        P.grad(ex, 114, ex + 6, H, [(0, C('#ffffff', 90)), (1, C('#ffffff', 0))], horizontal=True)
        P.grad(ex + 17.4, 114, ex + 23, H, [(0, C('#ffffff', 70)), (1, C('#ffffff', 0))], horizontal=True)
        P.rr((ex + 10, 100, ex + 24, 108), 1, C('#1a1410'))
    # a tall palm in a pot at the end of the tile
    bx, by = 452, 150
    P.rr((bx - 14, H - 6, bx + 16, H + 4), 3, C('#3a2a10', 90), blur=2)
    for ang, ln, wd in ((-64, 62, 8), (-38, 76, 9), (-14, 84, 9), (10, 80, 9), (34, 70, 8), (58, 54, 7), (-84, 44, 6), (78, 40, 6)):
        a = math.radians(ang - 90)
        tx, ty = bx + math.cos(a) * ln * 0.62, by + math.sin(a) * ln
        nx, ny = -math.sin(a), math.cos(a)
        mx, my = bx + (tx - bx) * 0.55, by + (ty - by) * 0.55
        P.gpoly([(bx, by), (mx + nx * wd, my + ny * wd * 0.6), (tx, ty), (mx - nx * wd, my - ny * wd * 0.6)], [(0, C('#7ae06a')), (0.45, C('#2aa850')), (1, C('#126a3c'))])
        P.poly([(bx, by), (mx + nx * wd, my + ny * wd * 0.6), (tx, ty)], C('#0a4a34', 70))
        P.line([(bx, by), (tx, ty)], C('#c8f0a0', 150), 0.5)
    P.gpoly([(bx - 11, 150), (bx + 11, 150), (bx + 8, H), (bx - 8, H)], [(0, C('#ffffff')), (0.5, C('#d8dce8')), (1, C('#8a92a8'))], horizontal=True)
    P.grr((bx - 12.5, 147, bx + 12.5, 152), 1.5, [(0, C('#ffffff')), (1, C('#a8b0c4'))])
    im = pixels(P, colors=72)
    text(im, 230, 112, 'RECEPÇÃO', (138, 90, 16, 255), 'tiny', shadow=(255, 244, 190, 255), center=True, scale=2)
    for k, ex in enumerate((350, 396)):
        text(im, ex + 17, 101, ('12', '07')[k], (255, 170, 40, 255), 'tiny', center=True)
    return im


def lobby_floor():
    W, H = 240, V - FLOOR_Y
    P = Painter(W, H, (0, 0, 0, 255))
    f = FRONT - FLOOR_Y
    a, b = '#f6ecd4', '#1f6a56'
    rows = [(0, 7, 20, 0), (7, 17, 24, 6), (17, f, 30, 14)]
    for y0, y1, tw, shear in rows:
        for i in range(-2, W // tw + 2):
            col = a if i % 2 == 0 else b
            x0 = i * tw
            pts = [(x0 + shear, y0), (x0 + tw + shear, y0), (x0 + tw + shear + (y1 - y0) * 0.8, y1), (x0 + shear + (y1 - y0) * 0.8, y1)]
            P.gpoly(pts, [(0, mix(col, '#ffffff', 0.12)), (1, mix(col, '#000000', 0.12))])
    P.grad(0, 0, W, f, [(0, C('#3a2a10', 70)), (0.3, C('#3a2a10', 0)), (1, C('#fff8e0', 26))])
    for x0 in (30, 150):   # soft reflections of the downlights
        wrap(W, lambda dx: P.ell((dx + x0, 4, dx + x0 + 60, 18), C('#ffffff', 50), blur=3))
    P.rect(0, 0, W, 0.75, C('#0f382e', 200))
    P.grad(0, f, W, H, [(0, C('#8a7a5a')), (0.25, C('#5a4c34')), (1, C('#2a2216'))])
    P.rect(0, f - 0.5, W, f + 0.5, C('#fffbe8'))
    return pixels(P, colors=24)


# ------------------------------------------------------------------ street

def street_mid():
    """Buildings across the avenue, hazy in the morning light. Row 0 is world y 30."""
    W, H, TOP = 480, FLOOR_Y - 30, 30
    P = Painter(W, H)
    r = random.Random(31)
    cols = ['#f4b890', '#e88a8a', '#9fd0d8', '#f8d890', '#d8a0c8', '#b8d8a0', '#f0a070']
    x, blds = 0, []
    while x < W - 20:
        w = r.randint(38, 66)
        if x + w > W - 8:
            w = W - x
        top = r.randint(44, 104) - TOP
        col = r.choice(cols)
        blds.append((x, w, top, col))
        x += w
    for x, w, top, col in blds:
        def one(dx, x=x, w=w, top=top, col=col):
            P.grad(dx + x, top, dx + x + w, H, [(0, mix(col, '#ffffff', 0.15)), (1, mix(col, '#7a4a8a', 0.45))])
            P.grad(dx + x + w - 7, top, dx + x + w, H, [(0, C('#3a2060', 0)), (1, C('#3a2060', 70))], horizontal=True)
            P.rect(dx + x, top, dx + x + w, top + 1.5, mix(col, '#ffffff', 0.5))
            P.rect(dx + x - 1, top + 1.5, dx + x + w + 1, top + 3, mix(col, '#5a3070', 0.4))
        wrap(W, one)
    for i, (x, w, top, col) in enumerate(blds):   # roof furniture
        def roof(dx, x=x, w=w, top=top, i=i):
            if i % 3 == 0:   # the blue water tank on every other roof
                tx = dx + x + w * 0.3
                P.rect(tx + 1, top - 4, tx + 2, top, C('#6a5a7a'))
                P.rect(tx + 8, top - 4, tx + 9, top, C('#6a5a7a'))
                P.grr((tx, top - 12, tx + 10, top - 3), 2, [(0, C('#8ad0ff')), (0.5, C('#3a90e0')), (1, C('#2a5ab0'))], horizontal=True)
                P.rect(tx - 0.5, top - 12.5, tx + 10.5, top - 11, C('#2a5ab0'))
            if i % 3 == 1:   # antenna
                tx = dx + x + w * 0.7
                P.rect(tx, top - 16, tx + 0.7, top, C('#5a4a6a'))
                for k in (0, 4, 8):
                    P.rect(tx - 4 + k * 0.3, top - 15 + k, tx + 4.7 - k * 0.3, top - 14.4 + k, C('#5a4a6a'))
            if i % 3 == 2:   # washing on a line
                P.rect(dx + x + 6, top - 9, dx + x + 6.7, top, C('#5a4a6a'))
                P.rect(dx + x + w - 8, top - 9, dx + x + w - 7.3, top, C('#5a4a6a'))
                P.line([(dx + x + 6, top - 8.5), (dx + x + w / 2, top - 6.5), (dx + x + w - 8, top - 8.5)], C('#5a4a6a'), 0.5)
                for k, c2 in enumerate(('#ffffff', '#ff7a8a', '#ffe27a', '#7ad0ff')):
                    cx = dx + x + 11 + k * (w - 24) / 4
                    P.rect(cx, top - 7.5, cx + 4, top - 2.5, C(c2))
        wrap(W, roof)
    wrap(W, lambda dx: P.grad(dx, 0, dx + W, H, [(0, C('#ffb080', 30)), (1, C('#7a50a0', 60))]))
    im = pixels(P, colors=48)
    # windows, crisp
    d = ImageDraw.Draw(im)
    for x, w, top, col in blds:
        dark = mix(col, '#2a1a5a', 0.6)[:3] + (255,)
        lit = (255, 232, 150, 255)
        for wy in range(top + 7, H - 4, 9):
            for wx in range(x + 5, x + w - 6, 8):
                c = lit if r.random() < 0.18 else dark
                d.rectangle([wx, wy, wx + 3, wy + 4], fill=c)
                d.point([(wx, wy)], fill=mix(col, '#ffffff', 0.6)[:3] + (255,))
    return im


def _sign(im, x0, y0, x1, y1, label, fg, bg, edge, font='arcade'):
    d = ImageDraw.Draw(im)
    d.rectangle([x0, y0, x1, y1], fill=edge)
    d.rectangle([x0 + 1, y0 + 1, x1 - 1, y1 - 1], fill=bg)
    text(im, (x0 + x1 + 1) / 2, (y0 + y1) // 2 - 3, label, fg, font, center=True)


def street_facade():
    """A row of shop fronts along the pavement. It moves with the ground."""
    W, H = 720, FLOOR_Y
    P = Painter(W, H)
    r = random.Random(8)

    def wall(x0, x1, top, hi, lo):
        P.grad(x0, top, x1, H, [(0, C(hi)), (1, C(lo))])
        P.grad(x1 - 6, top, x1, H, [(0, C('#000000', 0)), (1, C('#000000', 50))], horizontal=True)
        P.rect(x0, top, x1, top + 2, mix(hi, '#ffffff', 0.5))
        P.rect(x0 - 1, top + 2, x1 + 1, top + 4, mix(lo, '#000000', 0.35))
        P.rect(x0, top, x0 + 0.7, H, mix(lo, '#000000', 0.4))

    def window(x, y, w, h, shutter='#2a8a5a', lit=False, box=True):
        P.rect(x - 1, y - 1, x + w + 1, y + h + 1, C('#fff4d8'))
        P.grad(x, y, x + w, y + h, [(0, C('#ffe9a0') if lit else C('#3a5a8a')), (1, C('#ffb050') if lit else C('#1a2a50'))])
        P.rect(x + w / 2 - 0.4, y, x + w / 2 + 0.4, y + h, C('#fff4d8'))
        P.poly([(x + 1, y + 1), (x + 4, y + 1), (x + 1, y + 5)], C('#ffffff', 80))
        for sx in (x - 5, x + w + 1):
            P.grad(sx, y - 1, sx + 4, y + h + 1, [(0, mix(shutter, '#ffffff', 0.2)), (1, mix(shutter, '#000000', 0.25))])
            for k in range(int(h // 3)):
                P.rect(sx, y + 1 + k * 3, sx + 4, y + 1.6 + k * 3, mix(shutter, '#000000', 0.4))
        if box:
            P.grad(x - 2, y + h + 1, x + w + 2, y + h + 4, [(0, C('#c8703a')), (1, C('#8a4420'))])
            for k in range(int(w // 3) + 1):
                cx = x - 1 + k * 3
                P.ell((cx - 1.6, y + h - 2.4, cx + 1.6, y + h + 1.4), C(r.choice(['#ff5a7a', '#ffc23a', '#ff7ab0', '#3ab85a', '#3ab85a'])))

    def awning(x0, x1, y, cols, depth=9):
        n = int((x1 - x0) // 6)
        for k in range(n):
            a0, a1 = x0 + k * (x1 - x0) / n, x0 + (k + 1) * (x1 - x0) / n
            c = cols[k % 2]
            P.gpoly([(a0 + 2, y), (a1 + 2, y), (a1, y + depth), (a0, y + depth)], [(0, mix(c, '#ffffff', 0.25)), (1, mix(c, '#000000', 0.2))])
            P.ell((a0, y + depth - 2, a1, y + depth + 2), mix(c, '#000000', 0.1))
        P.rr((x0, y + depth + 2, x1, y + depth + 8), 1, C('#000000', 60), blur=1.5)

    # 1 ---- padaria, 0..120: yellow, two floors
    wall(0, 120, 66, '#ffe9a0', '#f0b860')
    for wx in (20, 78):
        window(wx, 80, 20, 22)
    P.rect(4, 114, 116, 116.6, C('#c88a3a'))
    P.grad(8, 136, 78, 186, [(0, C('#8ad8f0')), (1, C('#3a8ac0'))])           # shop window
    P.poly([(12, 138), (24, 138), (8, 160), (8, 148)], C('#ffffff', 70))
    P.rect(8, 170, 78, 186, C('#fff4d8'))
    for k in range(6):                                                        # bread on the shelf
        bx = 13 + k * 11
        P.gell((bx, 163, bx + 9, 171), [(0, C('#ffd88a')), (1, C('#b8702a'))])
    for k in range(5):
        bx = 17 + k * 12
        P.gell((bx, 151, bx + 8, 157), [(0, C('#ffe6a0')), (1, C('#d89a3a'))])
        P.rect(bx - 1, 157, bx + 9, 158, C('#fff4d8'))
    P.rect(8, 186, 78, H, C('#b8602a'))
    P.rect(7, 135, 79, 136.5, C('#7a3a14'))
    P.grad(88, 138, 110, H, [(0, C('#6a3a1a')), (1, C('#3a1c0a'))])            # door
    P.grad(91, 142, 107, 170, [(0, C('#8ad8f0', 200)), (1, C('#3a8ac0', 200))])
    P.ell((104, 172, 107, 175), C('#ffe27a'))
    awning(4, 116, 124, ('#e8423a', '#fff4e0'))

    # 2 ---- sucos, 120..240: teal, one floor with a roof terrace
    wall(120, 240, 100, '#5fd8c8', '#2a9a94')
    for k in range(120, 240, 6):                                              # terrace rail
        P.rect(k + 2, 90, k + 3, 100, C('#fff4d8'))
    P.rect(120, 89, 240, 90.6, C('#fff4d8'))
    P.grad(132, 134, 228, 176, [(0, C('#1a3a4a')), (1, C('#0e2430'))])          # the counter opening
    for k in range(7):                                                        # fruit hanging in nets
        fx = 138 + k * 13
        P.rect(fx + 3.6, 134, fx + 4.2, 140, C('#c8b890'))
        for j in range(3):
            P.ell((fx + (j % 2) * 3, 139 + j * 4, fx + 6 + (j % 2) * 3, 145 + j * 4), C(['#ffa030', '#ffd23a', '#ff6a3a', '#b8e03a'][(k + j) % 4]))
    P.grad(128, 176, 232, 181, [(0, C('#ffffff')), (1, C('#b8c8c8'))])          # counter
    P.grad(130, 181, 230, H, [(0, C('#ffd23a')), (1, C('#e08a1a'))])
    for k in range(134, 228, 12):
        P.rect(k, 181, k + 6, H, C('#3ab85a'))
    for k, c2 in enumerate(('#ff6a3a', '#ffd23a', '#b8e03a', '#ff5a9a')):     # glasses of juice
        gx = 150 + k * 20
        P.gpoly([(gx, 166), (gx + 6, 166), (gx + 5, 176), (gx + 1, 176)], [(0, mix(c2, '#ffffff', 0.4)), (1, C(c2))])
        P.rect(gx + 4, 161, gx + 4.7, 168, C('#ffffff'))
    awning(126, 234, 121, ('#3ab85a', '#ffe27a'))

    # 3 ---- a tall modernist block, 240..360: breeze blocks and a rolled-down shutter
    wall(240, 360, 20, '#e8c8c0', '#b88a98')
    for wy in range(30, 118, 22):
        for wx in (250, 288, 326):
            P.grad(wx, wy, wx + 24, wy + 12, [(0, C('#3a5a8a')), (1, C('#1a2a50'))])
            P.rect(wx, wy, wx + 24, wy + 1, C('#fff4d8', 160))
            P.rect(wx + 11.6, wy, wx + 12.4, wy + 12, C('#e8c8c0'))
            if (wx + wy) % 3 == 0:
                P.grr((wx + 14, wy + 7, wx + 23, wy + 13), 1, [(0, C('#f4f4f4')), (1, C('#a8a8b8'))])   # air conditioner
                P.rect(wx + 15, wy + 9, wx + 22, wy + 9.6, C('#6a6a7a'))
    P.rect(240, 118, 360, 122, C('#8a5a6a'))
    P.grad(246, 126, 318, H, [(0, C('#c8ccd4')), (0.5, C('#a0a6b2')), (1, C('#6a7080'))])   # shutter
    for y in range(128, H, 3):
        P.rect(246, y, 318, y + 0.8, C('#4a5060', 140))
        P.rect(246, y + 0.8, 318, y + 1.4, C('#ffffff', 70))
    P.grad(328, 132, 352, H, [(0, C('#3a2a3a')), (1, C('#1a1018'))])           # doorway
    P.rect(326, 130, 354, 132, C('#fff4d8'))

    # 4 ---- bar, 360..480: blue tiles
    wall(360, 480, 78, '#4a8ae8', '#2a4aa8')
    window(378, 92, 18, 20, shutter='#fff4d8')
    window(432, 92, 18, 20, shutter='#fff4d8', lit=True)
    P.grad(370, 138, 420, H, [(0, C('#2a1a2a')), (1, C('#120a14'))])            # open door, dark inside
    P.ell((380, 146, 410, 176), C('#ffb050', 60), blur=5)
    P.rect(368, 136, 422, 138, C('#fff4d8'))
    P.grad(430, 140, 472, 176, [(0, C('#ffe9a0', 230)), (1, C('#ffb050', 230))])  # lit window with bottles
    for k, c2 in enumerate(('#2a8a4a', '#8a4a1a', '#2a8a4a', '#c83a3a', '#8a4a1a', '#2a8a4a')):
        bx = 434 + k * 6.4
        P.rect(bx, 162, bx + 3.4, 176, C(c2))
        P.rect(bx + 1, 157, bx + 2.4, 162, C(c2))
    P.rect(428, 176, 474, 179, C('#fff4d8'))
    awning(364, 476, 122, ('#ffd23a', '#2a4aa8'))

    # 5 ---- pastel, 480..600: orange, low
    wall(480, 600, 96, '#ff9a5a', '#d85a2a')
    P.grad(492, 132, 588, 174, [(0, C('#3a2018')), (1, C('#1a0e0a'))])
    P.ell((520, 140, 570, 180), C('#ffc060', 50), blur=6)
    for k in range(5):                                                        # pastéis under a glass counter
        px0 = 500 + k * 17
        P.gpoly([(px0, 170), (px0 + 13, 170), (px0 + 13, 163), (px0 + 2, 163)], [(0, C('#ffe08a')), (1, C('#d8902a'))])
    P.rect(494, 160, 586, 161, C('#ffffff', 150))
    P.grad(488, 174, 592, 179, [(0, C('#ffffff')), (1, C('#b8c0c8'))])
    P.grad(490, 179, 590, H, [(0, C('#f4f4f4')), (1, C('#b8b8c8'))])
    for k in range(494, 588, 8):
        P.rect(k, 179, k + 0.7, H, C('#8a8a9a', 150))
    P.grr((560, 140, 580, 160), 2, [(0, C('#d8f0d0')), (1, C('#8ac88a'))])      # the cane juice machine
    P.rect(566, 132, 568, 142, C('#8ac85a'))
    P.rect(571, 130, 573, 142, C('#a8d86a'))
    awning(484, 596, 119, ('#ff5a3a', '#ffe27a'))

    # 6 ---- an empty lot, 600..720: a low painted wall with a tree behind it
    P.rect(700, 150, 704, 152, C('#000000', 0))
    tx, ty = 664, 96                                                          # tree
    P.gpoly([(tx - 3, 152), (tx + 4, 152), (tx + 2, ty), (tx - 1, ty)], [(0, C('#a8703a')), (1, C('#5a3414'))], horizontal=True)
    for (ox, oy, rr_) in ((-20, 4, 17), (16, 2, 18), (-4, -14, 20), (-26, -12, 13), (24, -16, 13), (2, 8, 16)):
        P.gell((tx + ox - rr_, ty + oy - rr_, tx + ox + rr_, ty + oy + rr_), [(0, C('#8ae06a')), (0.5, C('#2aa850')), (1, C('#126a3c'))])
    for _ in range(26):
        fx, fy = tx + r.uniform(-34, 34), ty + r.uniform(-30, 16)
        P.ell((fx - 1.5, fy - 1.5, fx + 1.5, fy + 1.5), C(r.choice(['#ffe27a', '#ffd23a', '#fff4a0'])))   # an ipê in bloom
    wall(600, 720, 140, '#f4ecd8', '#c8b898')
    # mural: sun, waves and a toucan-coloured swoosh
    P.gell((616, 150, 652, 186), [(0, C('#ffe27a')), (1, C('#ff8a3a'))])
    for k in range(4):
        y = 170 + k * 6
        P.line([(604 + i * 8, y + (2 if i % 2 else -2)) for i in range(15)], C(['#3ab8e8', '#2a7ad8', '#3ad8c8', '#2a5ab8'][k]), 2.4)
    P.gpoly([(668, 150), (712, 144), (716, 160), (672, 168)], [(0, C('#ff5a9a')), (1, C('#b83ad8'))], horizontal=True)
    P.gpoly([(676, 172), (716, 164), (716, 178), (680, 186)], [(0, C('#3ab85a')), (1, C('#ffd23a'))], horizontal=True)

    # an orange telephone hood on the pavement and a street lamp
    ox = 612
    P.rect(ox + 6.4, 150, ox + 8.6, H, C('#5a6a7a'))
    P.gell((ox - 2, 132, ox + 17, 158), [(0, C('#ffb050')), (0.5, C('#ff7a1a')), (1, C('#b8440a'))])
    P.ell((ox + 1, 142, ox + 14, 160), C('#3a1c0a'))
    P.rect(ox + 5, 147, ox + 10, 155, C('#4a8ae8'))
    lx = 706
    P.grad(lx, 60, lx + 2.4, H, [(0, C('#4a5a6a')), (1, C('#1a2430'))], horizontal=True)
    P.line([(lx + 1, 62), (lx + 1, 56), (lx - 14, 54)], C('#2a3440'), 1.6)
    P.grr((lx - 20, 52, lx - 10, 56.5), 1.5, [(0, C('#4a5a6a')), (1, C('#1a2430'))])
    P.ell((lx - 19, 55, lx - 11, 59), C('#fff6c0'))

    # festa bunting from roof to roof
    flags = ['#ff5a5a', '#ffd23a', '#3ab85a', '#3a9ae8', '#ff7ab0', '#ff9a3a']
    for (x0, y0, x1, y1) in ((2, 70, 122, 102), (122, 104, 238, 60), (362, 82, 482, 100), (482, 100, 598, 108)):
        n = int((x1 - x0) // 9)
        pts = []
        for k in range(n + 1):
            u = k / n
            pts.append((x0 + (x1 - x0) * u, y0 + (y1 - y0) * u + math.sin(u * math.pi) * 10))
        P.line(pts, C('#fff4d8'), 0.5)
        for k in range(n):
            (ax, ay), (bx, by) = pts[k], pts[k + 1]
            P.poly([(ax + 1, ay + 0.5), (bx - 1, by + 0.5), ((ax + bx) / 2, (ay + by) / 2 + 7)], C(flags[k % len(flags)]))
    P.grad(0, FLOOR_Y - 10, W, FLOOR_Y, [(0, C('#3a1c3a', 0)), (1, C('#3a1c3a', 70))])
    im = pixels(P, colors=96)
    d = ImageDraw.Draw(im)
    _sign(im, 22, 117, 98, 129, 'PADARIA', (190, 40, 40, 255), (255, 246, 220, 255), (122, 58, 20, 255))
    _sign(im, 150, 104, 210, 116, 'SUCOS', (255, 226, 122, 255), (30, 120, 70, 255), (16, 70, 40, 255))
    _sign(im, 384, 124, 456, 136, 'BAR DO ZÉ', (255, 255, 255, 255), (30, 50, 130, 255), (255, 210, 58, 255), 'tiny')
    _sign(im, 508, 100, 572, 112, 'PASTEL', (255, 255, 255, 255), (200, 50, 30, 255), (255, 226, 122, 255))
    # breeze blocks on the tall block
    for y in range(22, 28, 3):
        for x in range(244, 358, 3):
            d.point([(x, y)], fill=(120, 80, 100, 255))
    # blue and white tiles on the bar
    for y in range(84, 120, 4):
        for x in range(362, 478, 4):
            if im.getpixel((x, y))[2] > 150 and im.getpixel((x, y))[0] < 110:
                d.point([(x, y)], fill=(170, 210, 255, 255))
                d.point([(x + 2, y + 2)], fill=(255, 255, 255, 255))
    # tags on the shutter, in the tall thin lettering of the city
    for i, (gx, gy, col) in enumerate(((252, 150, (30, 30, 40, 255)), (270, 168, (200, 40, 60, 255)), (290, 146, (30, 30, 40, 255)))):
        rr2 = random.Random(i)
        x = gx
        for _ in range(5):
            h = rr2.randint(6, 11)
            d.line([(x, gy + 12), (x + rr2.randint(0, 2), gy + 12 - h)], fill=col)
            if rr2.random() < 0.6:
                d.line([(x, gy + 12 - h // 2), (x + 3, gy + 12 - h // 2 - rr2.randint(-2, 2))], fill=col)
            x += rr2.randint(4, 6)
    # A little evening haze pushes the fronts back, so what stands in the lane reads first.
    return recede(im)


def street_floor():
    W, H = 240, V - FLOOR_Y
    P = Painter(W, H, (0, 0, 0, 255))
    kerb = 226 - FLOOR_Y
    P.grad(0, 0, W, kerb, [(0, C('#c8c0b8')), (0.4, C('#e4dcd0')), (1, C('#d0c4b4'))])
    P.grad(0, 0, W, 5, [(0, C('#3a1c3a', 80)), (1, C('#3a1c3a', 0))])
    P.grad(0, kerb, W, kerb + 4, [(0, C('#ffffff')), (0.3, C('#c8c8c8')), (1, C('#7a7a80'))])
    P.grad(0, kerb + 4, W, H, [(0, C('#3a3a48')), (1, C('#22222c'))])
    for x in range(0, W, 30):
        P.rect(x, kerb, x + 0.6, kerb + 4, C('#5a5a60'))
    for x in range(10, W, 60):
        P.rect(x, H - 5, x + 30, H - 3.4, C('#ffd23a'))
    im = pixels(P, colors=24)
    # the black and white pavement mosaic, stamped pixel by pixel
    d = ImageDraw.Draw(im)
    dark, white = (58, 56, 70, 255), (250, 248, 240, 255)
    motif = ['.##..', '.#...', '##.#.', '...#.', '..##.']   # a stepped S, after the São Paulo pavement tile
    for row, (y0, scale) in enumerate(((3, 1), (10, 1), (18, 2))):
        for k in range(W // 12):
            ox = k * 12 + (row * 5) % 12
            for j, line in enumerate(motif):
                for i, ch in enumerate(line):
                    if ch == '#':
                        x = (ox + i * 2 * (1 if scale == 1 else 1)) % W
                        d.rectangle([x, y0 + j * scale, min(x + 1, W - 1), y0 + j * scale + scale - 1], fill=dark if (k + row) % 2 == 0 else white)
    return im


def pit(width, kind):
    """What shows in a gap in the ground: 'manhole' or 'trench'. Row 0 is world y 196."""
    H = V - FLOOR_Y
    P = Painter(width, H, (0, 0, 0, 255))
    if kind == 'manhole':
        P.grad(0, 0, width, H, [(0, C('#2a2430')), (0.3, C('#120e16')), (1, C('#050406'))])
        P.grad(0, 0, 3, H, [(0, C('#8a8088')), (1, C('#3a343c'))], horizontal=True)
        P.grad(width - 3, 0, width, H, [(0, C('#5a5058')), (1, C('#2a2428'))], horizontal=True)
        P.rect(0, 0, width, 2, C('#4a444c'))
        for y in range(10, H, 8):   # rungs
            P.rect(5, y, width - 5, y + 1.2, C('#6a6470'))
    else:
        P.grad(0, 0, width, H, [(0, C('#6a3a1e')), (0.25, C('#3a2012')), (1, C('#0a0604'))])
        for x0, x1, flip in ((0, 6, False), (width - 6, width, True)):
            P.grad(x0, 0, x1, H, [(0, C('#d8843a')), (0.2, C('#a85a24')), (1, C('#3a2012'))])
            P.rect(x0, 0, x1, 3, C('#4a4a58'))
        P.rect(0, 3, width, 4, C('#2a1408', 160))
        P.grad(0, 22, width, 27, [(0, C('#ffe27a')), (0.5, C('#e0a020')), (1, C('#8a5a10'))])   # a gas pipe across
        for x in range(18, width, 34):
            P.rect(x, 21, x + 3, 28, C('#8a5a10'))
        r = random.Random(3)
        for _ in range(width // 4):
            x, y = r.uniform(6, width - 6), r.uniform(4, 20)
            P.ell((x, y, x + r.uniform(1, 3), y + 1.4), C('#c87838', 150))
    return pixels(P, colors=16)


LAYERS = {
    'sky': sky, 'skyline': skyline,
    'office-wall': office_wall, 'office-cubicles': office_cubicles, 'office-floor': office_floor,
    'lobby-wall': lobby_wall, 'lobby-floor': lobby_floor,
    'street-mid': street_mid, 'street-facade': street_facade, 'street-floor': street_floor,
    'pit-manhole': lambda: pit(24, 'manhole'), 'pit-trench': lambda: pit(100, 'trench'),
}

if __name__ == '__main__':
    import sys
    name = sys.argv[1]
    im = LAYERS[name]()
    bg = Image.new('RGBA', im.size, (40, 44, 60, 255))
    bg.alpha_composite(im)
    bg.resize((im.width * 2, im.height * 2), Image.NEAREST).save(sys.argv[2])

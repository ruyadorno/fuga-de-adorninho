"""The back corridor of the office floor: meeting room, notice board, coffee corner, lockers.

Second half of Scenario 1, Phase 1, between the open-plan office and the lift. The wall
is calm and pale on purpose, so the things standing in the lane read against it.
"""
import math
import random

from PIL import ImageDraw

import flags
from paint import C, Painter, mix, pixels, ramp3, text

FLOOR_Y = 196
FRONT = 228
V = 240
STEEL = ramp3('#eef2f8', '#aab6c8', '#66728a')


def wrap(width, fn):
    for dx in (-width, 0, width):
        fn(dx)


def corridor_wall():
    W, H = 480, FLOOR_Y
    P = Painter(W, H, (0, 0, 0, 255))
    # ceiling, as in the open-plan office
    P.grad(0, 0, W, 22, [(0, C('#0f2236')), (1, C('#1c3d55'))])
    for x0 in (40, 200, 360):
        P.rr((x0 - 6, 6, x0 + 62, 30), 6, C('#ffe9a8', 50), blur=5)
        P.grr((x0, 9, x0 + 56, 16), 2, [(0, C('#fffdf0')), (1, C('#ffe8a0'))])
        P.rect(x0, 16, x0 + 56, 17, C('#c89a4a'))
    P.rect(0, 21, W, 22.5, C('#0a1826'))
    # painted wall: pale above, a darker dado below the rail
    P.grad(0, 22.5, W, 150, [(0, C('#c4dcdc')), (0.5, C('#d6e8e2')), (1, C('#c2d8d2'))])
    for x0 in (40, 200, 360):
        P.poly([(x0 + 4, 22.5), (x0 + 52, 22.5), (x0 + 84, 150), (x0 - 28, 150)], C('#fff6d8', 46), blur=5)
    P.grad(0, 150, W, 155, [(0, C('#ffffff')), (0.4, C('#9fd0c8')), (1, C('#3a7c84'))])
    P.grad(0, 155, W, FLOOR_Y, [(0, C('#4a98a0')), (1, C('#2c6474'))])
    for x in range(0, W, 40):
        P.rect(x, 157, x + 0.6, FLOOR_Y, C('#1c4a5a', 120))
        P.rect(x + 0.6, 157, x + 1.2, FLOOR_Y, C('#8fd8d0', 70))
    P.rect(0, 192, W, FLOOR_Y, C('#1c4a5a'))

    # --- meeting room: a glass wall, a table, a whiteboard with a chart going down
    mx0, mx1 = 12, 128
    P.grad(mx0, 44, mx1, FLOOR_Y - 4, [(0, C('#eaf8fa')), (1, C('#b8dce0'))])
    P.grr((mx0 + 44, 58, mx1 - 10, 108), 1, [(0, C('#ffffff')), (1, C('#e4ecf0'))])          # whiteboard
    P.rect(mx0 + 44, 107, mx1 - 10, 109.5, C('#8a98a8'))
    P.line([(mx0 + 50, 68), (mx0 + 62, 74), (mx0 + 74, 72), (mx0 + 86, 86), (mx0 + 100, 98)], C('#e0443c'), 1.4)
    P.poly([(mx0 + 100, 98), (mx0 + 94, 96), (mx0 + 99, 91)], C('#e0443c'))
    for k, hgt in enumerate((16, 12, 9, 5)):
        P.rect(mx0 + 50 + k * 5, 102 - hgt, mx0 + 53 + k * 5, 102, C('#5a8ad8'))
    P.grad(mx0 + 14, 150, mx1 - 14, 156, [(0, C('#f0b070')), (1, C('#9a5a2a'))])           # table
    P.rect(mx0 + 30, 156, mx0 + 34, 190, C('#6a4424'))
    P.rect(mx1 - 34, 156, mx1 - 30, 190, C('#6a4424'))
    for cx in (mx0 + 22, mx0 + 58, mx1 - 22):                                               # chair backs
        P.grr((cx - 7, 132, cx + 7, 152), 3, [(0, C('#5a6a8a')), (1, C('#2e3a58'))])
    P.rect(mx0, 44, mx1, FLOOR_Y - 4, C('#bfe8ff', 70))                                     # the glass itself
    for gx in (mx0 + 16, mx0 + 70):
        P.poly([(gx, 48), (gx + 8, 48), (gx - 26, 150), (gx - 34, 150)], C('#ffffff', 60))
    for x in (mx0, mx0 + 38, mx0 + 78, mx1):                                                # frame
        P.grad(x - 2, 42, x + 2, FLOOR_Y - 4, [(0, C('#3fb0a8')), (0.5, C('#2c8f94')), (1, C('#1a5c6a'))], horizontal=True)
    P.grad(mx0 - 2, 40, mx1 + 2, 45, [(0, C('#6fe0d0')), (1, C('#1d6470'))])
    P.rect(mx0 - 2, FLOOR_Y - 6, mx1 + 2, FLOOR_Y - 3, C('#1a5c6a'))
    P.rect(mx0, 118, mx1, 122, C('#ffffff', 120))                                           # frosted band

    # --- notice board
    nx0, nx1 = 150, 206
    P.rr((nx0 - 1, 62, nx1 + 3, 116), 1, C('#2a4a52', 70), blur=2)
    P.grr((nx0, 60, nx1, 112), 1, WOOD_FRAME)
    P.grad(nx0 + 3, 63, nx1 - 3, 109, [(0, C('#d8a870')), (1, C('#b8824a'))])
    # --- water cooler
    wx = 228
    P.rr((wx - 9, 186, wx + 11, 200), 3, C('#1c4a5a', 110), blur=2)
    P.grr((wx - 7, 150, wx + 7, FLOOR_Y - 1), 1.5, [(0, C('#ffffff')), (0.5, C('#dfe8ee')), (1, C('#93a4b4'))], horizontal=True)
    P.gell((wx - 6, 122, wx + 6, 136), [(0, C('#e8fbff')), (0.5, C('#8ad8f0')), (1, C('#3a8ac0'))])
    P.grr((wx - 6, 128, wx + 6, 151), 2, [(0, C('#d8f6ff')), (0.5, C('#7accec')), (1, C('#3a8ac0'))], horizontal=True)
    P.rect(wx - 4.4, 130, wx - 3, 148, C('#ffffff', 170))
    P.rect(wx - 5, 160, wx + 5, 168, C('#3a4a5e'))
    P.rect(wx - 3.4, 161.5, wx - 1.4, 164, C('#e0443c'))
    P.rect(wx + 1.4, 161.5, wx + 3.4, 164, C('#3f8fe0'))

    # --- a door with a plaque
    dx0, dx1 = 254, 292
    P.grr((dx0 - 3, 96, dx1 + 3, FLOOR_Y - 3), 1, [(0, C('#ffffff')), (1, C('#9fb8bc'))])
    P.grad(dx0, 99, dx1, FLOOR_Y - 3, [(0, C('#e89a58')), (0.5, C('#cf8040')), (1, C('#9a5626'))])
    for y0, y1 in ((104, 140), (146, 188)):
        P.rr((dx0 + 5, y0, dx1 - 5, y1), 1, C('#8a4a1e', 150))
        P.rr((dx0 + 6, y0 + 1, dx1 - 5.4, y1 - 0.4), 1, C('#dc8c4a'))
    P.gell((dx1 - 9, 146, dx1 - 4, 151), [(0, C('#fff6c0')), (1, C('#b8862a'))])
    P.grr((dx0 + 9, 84, dx1 - 9, 93), 1, [(0, C('#3a465e')), (1, C('#1e2638'))])

    # --- the clock: nearly six
    cx, cy = 318, 62
    P.ell((cx - 10, cy - 9, cx + 12, cy + 13), C('#2a4a52', 70), blur=2)
    P.gell((cx - 11, cy - 11, cx + 11, cy + 11), [(0, C('#5a6a8a')), (1, C('#232c44'))])
    P.ell((cx - 9, cy - 9, cx + 9, cy + 9), C('#fffdf4'))
    for k in range(12):
        a = k * math.pi / 6
        P.ell((cx + math.sin(a) * 7.4 - 0.6, cy - math.cos(a) * 7.4 - 0.6, cx + math.sin(a) * 7.4 + 0.6, cy - math.cos(a) * 7.4 + 0.6), C('#3a465e'))
    P.line([(cx, cy), (cx - 0.8, cy + 5)], C('#232c44'), 1.5)        # hour hand, at six
    P.line([(cx, cy), (cx - 2.2, cy - 7)], C('#232c44'), 1)          # minute hand, a little before twelve
    P.ell((cx - 1, cy - 1, cx + 1, cy + 1), C('#e0443c'))

    # --- coffee machine
    kx0, kx1 = 338, 372
    P.rr((kx0 - 2, 186, kx1 + 4, 200), 3, C('#1c4a5a', 110), blur=2)
    P.grr((kx0, 96, kx1, FLOOR_Y - 1), 2, [(0, C('#c87a6a')), (0.5, C('#a8544c')), (1, C('#6e3438'))], horizontal=True)
    P.grr((kx0 + 3, 100, kx1 - 3, 116), 1, [(0, C('#fff4d8')), (1, C('#f0c878'))])
    P.grr((kx0 + 5, 122, kx1 - 5, 152), 1, [(0, C('#3a2a2a')), (1, C('#1a1214'))])
    P.grr((kx0 + 11, 138, kx0 + 19, 150), 1, [(0, C('#ffffff')), (1, C('#c8c8d0'))], horizontal=True)   # a cup, filling
    P.rect(kx0 + 14.4, 124, kx0 + 15.6, 138, C('#8a5a30'))
    for k in range(3):
        P.ell((kx1 - 9, 158 + k * 8, kx1 - 4, 163 + k * 8), C(('#ffd060', '#fff4d8', '#8fe0a0')[k]))
    P.rect(kx0 + 4, 158, kx0 + 20, 180, C('#5e2a30'))

    # --- a framed poster and a fire extinguisher
    px0 = 392
    P.rr((px0 - 1, 60, px0 + 39, 114), 1, C('#2a4a52', 70), blur=2)
    P.grr((px0, 58, px0 + 36, 110), 1, [(0, C('#3a465e')), (1, C('#1e2638'))])
    P.grad(px0 + 3, 61, px0 + 33, 96, [(0, C('#ffb36a')), (0.6, C('#ff7a6a')), (1, C('#b84a8a'))])
    P.ell((px0 + 12, 74, px0 + 24, 86), C('#fff2b0'))
    P.poly([(px0 + 3, 96), (px0 + 14, 82), (px0 + 22, 90), (px0 + 28, 84), (px0 + 33, 92), (px0 + 33, 96)], C('#2a2a5a'))
    P.rect(px0 + 3, 96, px0 + 33, 107, C('#fffdf4'))
    ex = 452
    P.grr((ex - 5, 128, ex + 5, 160), 3, [(0, C('#ff7a6a')), (0.5, C('#e0332c')), (1, C('#8a1420'))], horizontal=True)
    P.rect(ex - 2, 122, ex + 2, 129, C('#3a3a46'))
    P.line([(ex + 2, 124), (ex + 8, 128), (ex + 8, 142)], C('#1a1a24'), 1.2)
    P.rect(ex - 4, 138, ex + 4, 146, C('#fff4d8'))
    P.rr((ex - 9, 112, ex + 9, 120), 1, C('#e0332c'))

    im = pixels(P, colors=72)
    d = ImageDraw.Draw(im)
    # papers on the notice board
    r = random.Random(7)
    notes = [(nx0 + 6, 66, 12, 15, (255, 253, 244)), (nx0 + 21, 65, 10, 10, (255, 232, 110)), (nx0 + 34, 67, 14, 18, (255, 253, 244)),
             (nx0 + 7, 85, 14, 10, (190, 255, 170)), (nx0 + 24, 79, 8, 8, (255, 160, 190)), (nx0 + 23, 91, 12, 14, (255, 253, 244)), (nx0 + 38, 89, 11, 12, (150, 220, 255))]
    for x, y, w, h, col in notes:
        d.rectangle([x, y, x + w, y + h], fill=col + (255,))
        d.line([(x, y + h), (x + w, y + h)], fill=tuple(int(v * 0.7) for v in col) + (255,))
        for ly in range(y + 3, y + h - 1, 3):
            d.line([(x + 2, ly), (x + w - 2 - r.randint(0, 3), ly)], fill=(130, 140, 160, 255))
        d.point([(x + w // 2, y + 1)], fill=(224, 68, 60, 255))
    text(im, (nx0 + nx1) / 2, 51, 'AVISOS', (42, 74, 82, 255), 'tiny', center=True)
    text(im, (mx0 + mx1) / 2, 31, 'REUNIÃO', (42, 74, 82, 255), 'tiny', center=True)
    text(im, (dx0 + dx1) / 2, 86, 'RH', (255, 244, 190, 255), 'tiny', center=True)
    text(im, (kx0 + kx1) / 2, 105, 'CAFÉ', (138, 30, 36, 255), 'tiny', center=True)
    text(im, px0 + 18, 98, 'FOCO', (42, 42, 90, 255), 'tiny', center=True)
    # two flags pinned over the water cooler: Brazil and Minas Gerais
    flags.pin(im, 'br', 211, 94)
    flags.pin(im, 'mg', 231, 94)
    return im


WOOD_FRAME = ramp3('#f0b070', '#cf8644', '#9a5a2a')


def corridor_floor():
    """Carpet tiles in a cool blue grey, to tell the corridor from the wooden office floor."""
    W, H = 240, V - FLOOR_Y
    P = Painter(W, H, (0, 0, 0, 255))
    f = FRONT - FLOOR_Y
    P.grad(0, 0, W, f, [(0, C('#8fa6c4')), (0.4, C('#7088ac')), (1, C('#4e6288'))])
    r = random.Random(5)
    for row, (y0, y1) in enumerate(((0, 7), (7, 15), (15, 24), (24, f))):
        step = 30 + row * 6
        x = -(row * 11) % step - step
        k = 0
        while x < W:
            if (k + row) % 2 == 0:
                P.poly([(x, y0), (x + step, y0), (x + step + 3, y1), (x + 3, y1)], C('#ffffff', 22))
            x += step
            k += 1
    for y in (7, 15, 24):
        P.rect(0, y, W, y + 0.5, C('#2e3c5e', 110))
    for _ in range(140):
        x, y = r.uniform(0, W), r.uniform(1, f - 1)
        P.rect(x, y, x + 1, y + 0.5, C(r.choice(('#b8cce4', '#3a4a70')), 90))
    for x0 in (30, 150):
        wrap(W, lambda dx: P.poly([(dx + x0, 0), (dx + x0 + 60, 0), (dx + x0 + 76, f), (dx + x0 + 16, f)], C('#fff6d8', 40), blur=2.5))
    P.rect(0, 0, W, 0.75, C('#1c2c4a', 190))
    P.grad(0, f, W, H, [(0, C('#3a4a70')), (0.25, C('#2a3656')), (1, C('#161e36'))])
    P.rect(0, f - 0.5, W, f + 0.5, C('#c8dcf4'))
    return pixels(P, colors=24)


LAYERS = {'corridor-wall': corridor_wall, 'corridor-floor': corridor_floor}

if __name__ == '__main__':
    import sys
    from PIL import Image
    wall, floor = corridor_wall(), corridor_floor()
    out = Image.new('RGBA', (480, 240), (0, 0, 0, 255))
    out.alpha_composite(wall, (0, 0))
    for x in (0, 240):
        out.alpha_composite(floor, (x, FLOOR_Y))
    out.resize((960, 480), Image.NEAREST).save(sys.argv[1])

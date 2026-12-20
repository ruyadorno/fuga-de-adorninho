"""The avenue: the second row of fronts along the street of Scenario 1.

A lottery shop, an old two-storey house, the municipal market, a pharmacy, an açaí bar
and a building site behind its hoarding. Same size as the first row (street_facade in
scenery.py), so the game can change from one to the other at any multiple of 720 pixels.
"""
import math
import random

from PIL import ImageDraw

from paint import C, Painter, mix, pixels, recede, text

FLOOR_Y = 196


def avenue_facade():
    W, H = 720, FLOOR_Y
    P = Painter(W, H)
    r = random.Random(31)

    def wall(x0, x1, top, hi, lo):
        P.grad(x0, top, x1, H, [(0, C(hi)), (1, C(lo))])
        P.grad(x1 - 6, top, x1, H, [(0, C('#000000', 0)), (1, C('#000000', 50))], horizontal=True)
        P.rect(x0, top, x1, top + 2, mix(hi, '#ffffff', 0.5))
        P.rect(x0 - 1, top + 2, x1 + 1, top + 4, mix(lo, '#000000', 0.35))
        P.rect(x0, top, x0 + 0.7, H, mix(lo, '#000000', 0.4))

    def pane(x, y, w, h, lit=False, frame='#fff4d8'):
        P.rect(x - 1, y - 1, x + w + 1, y + h + 1, C(frame))
        P.grad(x, y, x + w, y + h, [(0, C('#ffe9a0') if lit else C('#3a5a8a')), (1, C('#ffb050') if lit else C('#1a2a50'))])
        P.rect(x + w / 2 - 0.4, y, x + w / 2 + 0.4, y + h, C(frame))
        P.poly([(x + 1, y + 1), (x + 4, y + 1), (x + 1, y + 5)], C('#ffffff', 80))

    def awning(x0, x1, y, cols, depth=9):
        n = int((x1 - x0) // 6)
        for k in range(n):
            a0, a1 = x0 + k * (x1 - x0) / n, x0 + (k + 1) * (x1 - x0) / n
            c = cols[k % 2]
            P.gpoly([(a0 + 2, y), (a1 + 2, y), (a1, y + depth), (a0, y + depth)], [(0, mix(c, '#ffffff', 0.25)), (1, mix(c, '#000000', 0.2))])
            P.ell((a0, y + depth - 2, a1, y + depth + 2), mix(c, '#000000', 0.1))
        P.rr((x0, y + depth + 2, x1, y + depth + 8), 1, C('#000000', 60), blur=1.5)

    # 1 ---- lottery shop, 0..120: white and blue, two floors
    wall(0, 120, 60, '#f4f8ff', '#b8c8e4')
    P.rect(0, 108, 120, 118, C('#2a5ad8'))
    for wx in (16, 50, 84):
        pane(wx, 74, 18, 24, lit=wx == 50, frame='#2a5ad8')
    P.grad(8, 134, 74, 186, [(0, C('#a8dcf8')), (1, C('#4a8ad0'))])
    for k, col in enumerate(('#ffd23a', '#3ab85a', '#ff5a5a', '#ffffff')):       # posters in the window
        P.rect(12 + k * 15, 140, 24 + k * 15, 158, C(col))
        P.rect(14 + k * 15, 143, 22 + k * 15, 146, C('#1a2a50', 170))
        P.ell((15 + k * 15, 149, 21 + k * 15, 155), mix(col, '#000000', 0.3))
    P.rect(8, 164, 74, 166, C('#fff4d8'))
    P.rect(8, 186, 74, H, C('#2a5ad8'))
    P.grad(86, 136, 110, H, [(0, C('#3a5a8a')), (1, C('#1a2a50'))])               # door
    P.rect(84, 134, 112, 136, C('#fff4d8'))
    awning(4, 116, 122, ('#2a5ad8', '#fff4e0'))

    # 2 ---- an old house, 120..250: pink, white trim, tall doors, iron balconies, clay tiles
    wall(120, 250, 52, '#ffb0c0', '#e07a98')
    for k in range(120, 250, 5):                                                  # roof tiles
        P.gell((k, 44, k + 6, 56), [(0, C('#f08a5a')), (1, C('#a8442a'))])
    P.rect(120, 54, 250, 58, C('#fff4f0'))
    for wx in (140, 196):
        P.rr((wx - 3, 66, wx + 25, 104), 12, C('#fff4f0'))                        # arched french windows
        P.rr((wx, 69, wx + 22, 104), 10, C('#2a4a7a'))
        P.rect(wx + 10.4, 69, wx + 11.6, 104, C('#fff4f0'))
        P.rect(wx - 6, 104, wx + 28, 106.4, C('#3a2a3a'))                         # balcony floor
        for bx in range(int(wx) - 5, int(wx) + 28, 4):
            P.rect(bx, 94, bx + 0.8, 104, C('#3a2a3a'))
        P.rect(wx - 6, 93, wx + 28, 94.4, C('#3a2a3a'))
    P.rect(120, 116, 250, 119, C('#fff4f0'))
    for dx in (134, 174, 214):
        P.rr((dx - 3, 128, dx + 25, H + 12), 12, C('#fff4f0'))
        P.rr((dx, 131, dx + 22, H + 12), 10, C('#1f7a54') if dx != 174 else C('#16382c'))
        P.rect(dx + 10.4, 131, dx + 11.6, H, C('#0c3a28'))
    P.ell((176, 150, 194, 180), C('#ffb050', 70), blur=5)                         # the middle door stands open

    # 3 ---- the municipal market, 250..410: cream, three arches under a stepped front
    wall(250, 410, 78, '#fff0c8', '#e4c488')
    P.poly([(300, 78), (300, 62), (316, 62), (316, 50), (344, 50), (344, 62), (360, 62), (360, 78)], C('#fff0c8'))
    P.rect(316, 50, 344, 52, C('#fffbe8'))
    P.gell((321, 54, 339, 72), [(0, C('#8ad8f0')), (1, C('#3a8ac0'))])           # round window
    P.rect(329.4, 54, 330.6, 72, C('#fff0c8'))
    P.rect(321, 62.4, 339, 63.6, C('#fff0c8'))
    P.rect(250, 112, 410, 116, C('#c89a4a'))
    for ax in (262, 310, 358):
        P.rr((ax - 2, 122, ax + 42, H + 20), 20, C('#c89a4a'))
        P.rr((ax, 124, ax + 40, H + 20), 19, C('#2a1e1a'))
        P.ell((ax + 6, 140, ax + 34, 180), C('#ffc060', 50), blur=6)
        for k in range(4):                                                        # things hanging inside
            hx = ax + 7 + k * 8.4
            P.rect(hx + 1.6, 128, hx + 2.2, 138 + (k % 2) * 4, C('#c8b890'))
            P.ell((hx, 137 + (k % 2) * 4, hx + 4.4, 147 + (k % 2) * 4), C(('#c83a3a', '#ffd23a', '#8a4a1a', '#3ab85a')[k]))
        P.grad(ax + 2, 176, ax + 38, H, [(0, C('#a8703a')), (1, C('#5a3414'))])   # crates at the door
        for k in range(5):
            P.ell((ax + 4 + k * 7, 171, ax + 11 + k * 7, 178), C(('#ffa030', '#ff5a3a', '#b8e03a', '#ffd23a', '#ff6a9a')[(k + ax) % 5]))

    # 4 ---- pharmacy, 410..510: white, green cross
    wall(410, 510, 92, '#f8fff8', '#c0dcc8')
    P.rect(410, 118, 510, 130, C('#1f9a5a'))
    P.grad(418, 138, 470, 186, [(0, C('#c8f4e0')), (1, C('#6ac8a0'))])
    for k in range(3):                                                            # shelves of boxes
        P.rect(418, 150 + k * 12, 470, 151 + k * 12, C('#fff4d8'))
        for j in range(6):
            P.rect(421 + j * 8, 143 + k * 12, 426 + j * 8, 150 + k * 12, C(('#ffffff', '#ff8a8a', '#8ac8ff', '#ffe27a')[(j + k) % 4]))
    P.rect(418, 186, 470, H, C('#1f9a5a'))
    P.grad(480, 138, 502, H, [(0, C('#c8f4e0', 220)), (1, C('#6ac8a0', 220))])
    P.rect(478, 136, 504, 138, C('#fff4d8'))
    cx, cy = 492, 104                                                             # the cross
    P.rr((cx - 9, cy - 9, cx + 9, cy + 9), 2, C('#ffffff'))
    P.rect(cx - 2.4, cy - 7, cx + 2.4, cy + 7, C('#1f9a5a'))
    P.rect(cx - 7, cy - 2.4, cx + 7, cy + 2.4, C('#1f9a5a'))

    # 5 ---- açaí bar, 510..610: purple
    wall(510, 610, 84, '#a06ae0', '#6a3aa8')
    P.grad(520, 136, 600, 174, [(0, C('#2a1a3a')), (1, C('#140a20'))])
    P.ell((540, 142, 584, 182), C('#ff9ae0', 40), blur=6)
    for k in range(3):                                                            # bowls on the counter
        bx = 530 + k * 24
        P.gpoly([(bx, 166), (bx + 14, 166), (bx + 11, 174), (bx + 3, 174)], [(0, C('#fff4d8')), (1, C('#c8b890'))])
        P.gell((bx + 1, 161, bx + 13, 168), [(0, C('#8a3ad8')), (1, C('#4a1a7a'))])
        P.ell((bx + 4, 161.6, bx + 7, 164), C('#ffd23a'))
        P.ell((bx + 8, 162, bx + 11, 164.6), C('#ff5a7a'))
    P.grad(516, 174, 604, 179, [(0, C('#ffffff')), (1, C('#c8b8d8'))])
    P.grad(518, 179, 602, H, [(0, C('#8a4ad0')), (1, C('#4a1a8a'))])
    awning(514, 606, 122, ('#8a3ad8', '#ffe27a'))

    # 6 ---- a building site, 610..720: a concrete frame going up behind a blue hoarding
    for fy in (40, 76, 112):
        P.rect(618, fy, 716, fy + 4, C('#a8a0a8'))
    for fx in (620, 652, 684, 712):
        P.grad(fx, 28, fx + 4, 150, [(0, C('#c8c0c8')), (1, C('#7a707a'))], horizontal=True)
    for fx in (620, 652, 684, 712):
        P.rect(fx + 1.4, 18, fx + 2.2, 28, C('#8a5a3a'))                          # rebar
    P.line([(640, 44), (640, 20), (706, 14)], C('#f0a81a'), 1.6)                  # a crane arm
    P.line([(640, 20), (624, 24)], C('#f0a81a'), 1.6)
    P.rect(690, 15, 690.8, 34, C('#3a3040'))
    wall(610, 720, 140, '#5a9ae8', '#3a6ab8')
    for hx in range(610, 720, 22):
        P.rect(hx, 142, hx + 0.8, H, C('#2a4a8a', 170))
    for k, (px, col) in enumerate(((618, '#ffe27a'), (640, '#ff7ab0'), (662, '#fff4d8'), (692, '#8ae06a'))):   # pasted posters
        P.rect(px, 152 + (k % 2) * 6, px + 16, 176 + (k % 2) * 6, C(col))
        P.ell((px + 4, 157 + (k % 2) * 6, px + 12, 165 + (k % 2) * 6), mix(col, '#000000', 0.45))
        P.rect(px + 2, 168 + (k % 2) * 6, px + 14, 170 + (k % 2) * 6, mix(col, '#000000', 0.5))

    # festa bunting, as on the first row
    flags = ['#ff5a5a', '#ffd23a', '#3ab85a', '#3a9ae8', '#ff7ab0', '#ff9a3a']
    for (x0, y0, x1, y1) in ((2, 64, 122, 58), (252, 84, 408, 84), (412, 96, 512, 88), (512, 88, 608, 120)):
        n = int((x1 - x0) // 9)
        pts = [(x0 + (x1 - x0) * k / n, y0 + (y1 - y0) * k / n + math.sin(k / n * math.pi) * 10) for k in range(n + 1)]
        P.line(pts, C('#fff4d8'), 0.5)
        for k in range(n):
            (ax, ay), (bx, by) = pts[k], pts[k + 1]
            P.poly([(ax + 1, ay + 0.5), (bx - 1, by + 0.5), ((ax + bx) / 2, (ay + by) / 2 + 7)], C(flags[k % len(flags)]))
    P.grad(0, FLOOR_Y - 10, W, FLOOR_Y, [(0, C('#3a1c3a', 0)), (1, C('#3a1c3a', 70))])

    im = pixels(P, colors=96)
    d = ImageDraw.Draw(im)

    def sign(x0, y0, x1, y1, label, fg, bg, edge, font='arcade'):
        d.rectangle([x0, y0, x1, y1], fill=edge)
        d.rectangle([x0 + 1, y0 + 1, x1 - 1, y1 - 1], fill=bg)
        text(im, (x0 + x1 + 1) / 2, (y0 + y1) // 2 - 3, label, fg, font, center=True)

    sign(24, 107, 96, 119, 'LOTERIA', (255, 255, 255, 255), (42, 90, 216, 255), (255, 210, 58, 255))
    sign(288, 98, 372, 110, 'MERCADO', (122, 58, 20, 255), (255, 246, 220, 255), (200, 154, 74, 255))
    text(im, 446, 121, 'FARMÁCIA', (255, 255, 255, 255), 'tiny', center=True)
    text(im, 560, 99, 'AÇAÍ', (255, 226, 122, 255), 'tiny', shadow=(60, 20, 110, 255), center=True, scale=2)
    text(im, 665, 144, 'OBRAS', (255, 255, 255, 255), 'tiny', center=True)
    return recede(im)


LAYERS = {'avenue-facade': avenue_facade}

if __name__ == '__main__':
    import sys
    from PIL import Image
    im = avenue_facade()
    out = Image.new('RGBA', im.size, (255, 150, 110, 255))
    out.alpha_composite(im)
    out.resize((im.width * 2, im.height * 2), Image.NEAREST).save(sys.argv[1])

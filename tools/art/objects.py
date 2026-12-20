"""Obstacles and props for Scenario 1, Phase 1.

Every function returns (image, dx, dy): where the top left corner of the picture goes,
measured from the thing's anchor. For an obstacle the anchor is the left end of its
footprint on the ground. For scenery it is the centre of its base. For a block or a
platform it is the top left corner of the solid.
"""
import math

import numpy as np
from PIL import Image, ImageChops, ImageDraw

from paint import C, Painter, mix, outline, pixels, pop, ramp3, text
from sdf import Scene, finish

WOOD = ramp3('#f0b070', '#cf8644', '#9a5a2a')
STEEL = ramp3('#eef2f8', '#aab6c8', '#66728a')
CARD = ramp3('#f4c890', '#d8a060', '#a87038')


def done(P, colors=24, line=True):
    im = pixels(P, colors=colors)
    return outline(im) if line else im


def bold(P, colors=24):
    """For things in the street lane: a dark outline all round, so they never melt into the shop fronts."""
    return pop(pixels(P, colors=colors))


def leaves(P, bx, by, specs, cols=('#8df07a', '#35b85c', '#157a46')):
    for ang, ln, wd in specs:
        a = math.radians(ang - 90)
        tx, ty = bx + math.cos(a) * ln * 0.6, by + math.sin(a) * ln
        nx, ny = -math.sin(a), math.cos(a)
        mx, my = bx + (tx - bx) * 0.55, by + (ty - by) * 0.55
        P.gpoly([(bx, by), (mx + nx * wd, my + ny * wd * 0.6), (tx, ty), (mx - nx * wd, my - ny * wd * 0.6)], [(0, C(cols[0])), (0.45, C(cols[1])), (1, C(cols[2]))])
        P.poly([(bx, by), (mx + nx * wd, my + ny * wd * 0.6), (tx, ty)], C('#0a4a34', 70))
        P.line([(bx, by), (tx, ty)], C('#d8ffb0', 140), 0.4)


# ---------------------------------------------------------------- office

def file_box():
    P = Painter(18, 17)
    P.grad(1.5, 6, 16.5, 16, CARD, horizontal=True)
    P.grad(1, 2, 17, 6.5, [(0, C('#ffe4b0')), (1, C('#e0a868'))])
    P.rect(1, 6.3, 17, 7, C('#7a4a20', 170))
    P.rr((6.5, 8.6, 11.5, 10.6), 1, C('#5a3414'))
    P.rect(3, 11.6, 9, 14.6, C('#fff8e8'))
    P.rect(4, 12.6, 8, 13.1, C('#5a6a9a'))
    P.rect(4, 13.6, 7, 14.1, C('#e25a52'))
    return done(P), -1, -16


def plant():
    P = Painter(24, 31)
    leaves(P, 12, 20, [(-66, 17, 3.2), (-40, 21, 3.6), (-14, 23, 3.6), (12, 22, 3.6), (38, 19, 3.4), (62, 15, 3)])
    P.gpoly([(6.5, 20), (17.5, 20), (16, 30), (8, 30)], ramp3('#ffa878', '#e2663a', '#a83e22'), horizontal=True)
    P.grr((5.5, 18.5, 18.5, 21.5), 1, [(0, C('#ffc098')), (1, C('#c8522c'))])
    return done(P), -4, -30


def desk():
    P = Painter(52, 27)
    P.grad(20, 6.5, 46, 20, [(0, C('#7a4420')), (1, C('#5a2e14'))])
    P.grad(4, 6.5, 20, 26, WOOD, horizontal=True)
    for dy in (8, 17):
        P.rr((5.5, dy, 18.5, dy + 7.6), 1, C('#8a4e24', 170))
        P.rr((6.1, dy + 0.6, 17.9, dy + 7), 1, C('#e09a56'))
        P.rr((9.5, dy + 2.8, 14.5, dy + 4.4), 0.8, C('#fff0c0'))
    P.grad(45, 6.5, 49, 26, [(0, C('#d08a48')), (1, C('#8a4e24'))], horizontal=True)
    P.grad(1, 2, 51, 4.2, [(0, C('#fff4d0')), (1, C('#f8c888'))])
    P.grad(1, 4.2, 51, 6.8, [(0, C('#d89858')), (1, C('#a8662e'))])
    return done(P), -2, -26


def lamp():
    """A pendant lamp, hung far too low. Row 0 is world y 20."""
    P = Painter(30, 162)
    P.rect(14.5, 0, 15.5, 139, C('#1a2430'))
    P.grr((12.5, 136, 17.5, 141), 1, [(0, C('#6a7a8a')), (1, C('#2a3440'))])
    P.gpoly([(12, 140), (18, 140), (23, 154), (7, 154)], ramp3('#8ff0dc', '#2c8f94', '#12465a'), horizontal=True)
    P.poly([(12.5, 141), (14, 141), (10.5, 153), (8.5, 153)], C('#ffffff', 110))
    P.grr((6, 153, 24, 156), 1, [(0, C('#5fd0c8')), (1, C('#0d3a48'))])
    P.gell((11.5, 154, 18.5, 159.5), [(0, C('#fffbe0')), (1, C('#ffd060'))])
    return done(P), -8, -184


def lamp_glow():
    P = Painter(48, 44)
    P.ell((12, 0, 36, 18), C('#ffe9a0', 110), blur=4)
    P.poly([(18, 8), (30, 8), (44, 44), (4, 44)], C('#ffe9a0', 60), blur=3)
    return pixels(P, colors=8, hard=False, alpha_steps=5), -17, -184 + 148


def cabinet():
    """A filing cabinet being moved out, dangling from a hoist. Row 0 is world y 20."""
    P = Painter(34, 162)
    P.rect(16.5, 0, 17.5, 104, C('#1a2430'))
    P.line([(17, 104), (6, 118)], C('#e07a1a'), 1.2)
    P.line([(17, 104), (28, 118)], C('#e07a1a'), 1.2)
    P.gell((15, 101, 19, 106), [(0, C('#eef2f8')), (1, C('#66728a'))])
    P.grad(4, 118, 30, 158, STEEL, horizontal=True)
    P.rect(4, 118, 30, 119.4, C('#ffffff'))
    for k in range(3):
        y = 120.5 + k * 12.4
        P.rr((6, y, 28, y + 11), 1, C('#4a5670', 200))
        P.grr((6.6, y + 0.6, 27.4, y + 10.4), 1, STEEL, horizontal=True)
        P.rr((13, y + 6, 21, y + 8), 1, C('#3a465e'))
        P.rect(14, y + 2, 20, y + 4.4, C('#fff8e8'))
    for x in (8.5, 23.5):
        P.grad(x, 118, x + 2, 158, [(0, C('#ffb050')), (1, C('#c85a0a'))])
    return done(P), -2, -184


def rolling_chair():
    P = Painter(20, 25)
    P.grr((13, 2, 17.6, 14.5), 2, ramp3('#7ac0ff', '#2a6ad0', '#1a3a90'), horizontal=True)
    P.rect(14.6, 13, 16, 17.5, C('#2a3440'))
    P.rect(5, 9.4, 12.5, 10.8, C('#2a3440'))
    P.rect(6, 10.8, 7.2, 14, C('#2a3440'))
    P.grr((3, 13.5, 16.5, 17.2), 1.6, [(0, C('#7ac0ff')), (0.5, C('#2a6ad0')), (1, C('#1a3a90'))])
    P.grad(8.6, 17.2, 10.6, 21, STEEL, horizontal=True)
    P.rect(3.5, 20.6, 15.5, 22, C('#4a5670'))
    for x in (2.6, 8, 13.4):
        P.ell((x, 21.2, x + 3.2, 24.2), C('#1a1a24'))
        P.ell((x + 0.9, 22.1, x + 2.1, 23.3), C('#8a92a8'))
    return done(P), -2, -24


def printer():
    """The big copier. It stands back from the lane; the paper it spits out is the danger."""
    P = Painter(24, 50)
    P.grr((3, 4, 22, 49), 1.5, ramp3('#fffaf0', '#e8d8b4', '#a8946e'), horizontal=True)
    P.grad(2, 2, 23, 6, [(0, C('#8a92a8')), (1, C('#4a5670'))])
    P.rect(2, 6, 23, 6.8, C('#2a3440'))
    P.rr((5, 9, 20, 15), 1, C('#2a3440'))
    P.grr((6, 10, 13, 14), 0.6, [(0, C('#7af0ff')), (1, C('#2a6ad8'))])
    P.ell((15, 10.5, 17, 12.5), C('#6aff8a'))
    P.ell((17.6, 10.5, 19.6, 12.5), C('#ff5a5a'))
    P.rect(1, 17, 9, 20.4, C('#1a1a24'))              # the slot the paper comes out of
    P.grad(0, 20.4, 9, 22, [(0, C('#fffaf0')), (1, C('#a8946e'))])
    for y in (27, 38):
        P.rr((5, y, 20, y + 9), 1, C('#8a7a58', 190))
        P.rr((5.6, y + 0.6, 19.4, y + 8.4), 1, C('#f0e2c0'))
        P.rr((9.5, y + 3.4, 15.5, y + 5), 0.8, C('#8a7a58'))
    return done(P), 43, -53


def paper(k):
    P = Painter(11, 9)
    pts = [[(1, 3), (9, 1.5), (10, 6), (2, 7.5)], [(1.5, 2), (9.5, 3), (9, 7.5), (1, 6.5)]][k]
    P.gpoly(pts, [(0, C('#ffffff')), (1, C('#c8d8f0'))])
    im = outline(pixels(P, colors=6), 0.55)
    d = ImageDraw.Draw(im)
    d.line([(4, 4), (7, 4)], fill=(120, 140, 190, 255))
    return im, 0, 0


def trolley():
    """The coffee trolley, rolling down the aisle on its own."""
    P = Painter(22, 39)
    P.line([(17, 13), (20.4, 8.5)], C('#66728a'), 1.2)
    for x in (3, 15.6):
        P.grad(x, 13, x + 1.6, 34.5, STEEL, horizontal=True)
    for y in (17, 30):
        P.grad(2, y, 18.5, y + 2.2, [(0, C('#ffffff')), (1, C('#7a869c'))])
    P.grr((5, 21.5, 14.5, 30), 0.8, CARD, horizontal=True)                       # a box of sugar and stirrers
    P.rect(6.5, 24, 13, 26.4, C('#fff8e8'))
    P.grr((4.6, 6, 10.4, 17), 1.4, ramp3('#ff8a7a', '#d8332c', '#8a1420'), horizontal=True)   # the flask
    P.grr((5.2, 3.4, 9.8, 6.6), 1, STEEL, horizontal=True)
    P.rect(6.6, 2, 8.4, 3.6, C('#2a3440'))
    P.rect(9.6, 8, 12, 9.2, C('#2a3440'))
    for k in range(3):                                                           # little cups
        P.gpoly([(12, 14.4 - k * 2.2), (16.4, 14.4 - k * 2.2), (15.8, 17 - k * 2.2), (12.6, 17 - k * 2.2)], [(0, C('#ffffff')), (1, C('#b8c4d8'))], horizontal=True)
    for x in (2.4, 13.6):
        P.ell((x, 33.6, x + 4.6, 38.2), C('#1a1a24'))
        P.ell((x + 1.4, 35, x + 3.2, 36.8), C('#aab6c8'))
    return done(P), -2, -38


def exit_sign():
    """The green SAÍDA sign on its rods. Row 0 is world y 20."""
    P = Painter(52, 116)
    for rx in (10, 40):
        P.rect(rx, 0, rx + 1.2, 90, C('#0a2030'))
    P.grr((3, 88, 49, 110), 2.5, [(0, C('#0a5c36')), (1, C('#06402a'))])
    P.grr((4, 89, 48, 109), 2, ramp3('#3fe890', '#18b868', '#0e8a50'))
    P.rr((5, 90, 47, 92), 1, C('#ffffff', 90))
    im = done(P)
    text(im, 6, 96, 'SAIDA', (255, 255, 255, 255), 'arcade', shadow=(8, 96, 56, 255))
    px = im.load()
    px[25, 94] = px[26, 93] = (255, 255, 255, 255)   # the accent on the I
    return im, -26, -184


def exit_glow():
    P = Painter(64, 40)
    P.rr((6, 6, 58, 34), 8, C('#4affa0', 100), blur=5)
    return pixels(P, colors=6, hard=False, alpha_steps=5), -32, -184 + 80


def own_desk():
    """His desk: the beige computer, the mug, the stack of paper."""
    P = Painter(80, 72)
    ox, oy = -90, -136
    def R(x0, y0, x1, y1): return (x0 + ox, y0 + oy, x1 + ox, y1 + oy)
    P.grad(*R(104, 176, 158, 198), [(0, C('#7a4420')), (1, C('#5a2e14'))])
    P.grad(*R(100, 176, 124, 205), WOOD, horizontal=True)
    for dy in (178, 191):
        P.rr(R(102, dy, 122, dy + 11), 1, C('#8a4e24', 150))
        P.rr(R(102.6, dy + 0.6, 121.4, dy + 10.4), 1, C('#e09a56'))
        P.rr(R(109, dy + 4, 115, dy + 6), 1, C('#fff0c0'))
    P.grad(*R(154, 176, 159, 205), [(0, C('#d08a48')), (1, C('#8a4e24'))], horizontal=True)
    P.grad(*R(96, 170, 162, 172), [(0, C('#fff0c8')), (1, C('#f8c888'))])
    P.grad(*R(96, 172, 162, 176), [(0, C('#d89858')), (1, C('#a8662e'))])
    P.grr(R(128, 146, 154, 167), 3, ramp3('#fff8e4', '#e8d8b4', '#b8a47e'))
    P.grr(R(130.5, 148.5, 151.5, 163), 2, [(0, C('#0e2a5a')), (1, C('#0a1c40'))])
    P.grr(R(131.5, 149.5, 150.5, 162), 1.5, ramp3('#7af0ff', '#38b8f0', '#2a6ad8'))
    for i, bh in enumerate((3, 5, 4, 7, 9)):
        P.rect(*R(134 + i * 3, 160 - bh, 136 + i * 3, 160), C('#ffffff', 230))
    P.poly([(132 + ox, 150 + oy), (138 + ox, 150 + oy), (133 + ox, 156 + oy), (132 + ox, 156 + oy)], C('#ffffff', 110))
    P.grad(*R(137, 167, 145, 170), [(0, C('#c8b890')), (1, C('#8a7a58'))])
    P.rect(*R(152, 164.5, 153, 165.5), C('#6aff8a'))
    P.grr(R(106, 166.5, 126, 170), 1, [(0, C('#fff8e4')), (1, C('#c8b890'))])
    for kx in range(108, 125, 3):
        P.rect(*R(kx, 167.3, kx + 2, 168.3), C('#a89870'))
    P.grr(R(98.5, 162, 104, 170), 1.2, [(0, C('#ff7a6a')), (1, C('#c8322e'))], horizontal=True)
    P.ell(R(99, 161.4, 103.5, 163.2), C('#5a2a1a'))
    for i in range(4):
        P.rect(*R(155.5, 169 - i * 1.2, 161.5, 170 - i * 1.2), C('#ffffff') if i % 2 == 0 else C('#d8e4f4'))
    return done(P, 40), -40, -69


def sprint_sign():
    P = Painter(48, 15)
    P.grr((1, 1, 47, 14), 2, [(0, C('#2a2430')), (1, C('#120e16'))])
    P.rr((2, 2, 46, 13), 1.5, C('#3a2a10'))
    im = done(P, 8)
    text(im, 5, 4, 'CORRA!', (255, 190, 60, 255), 'tiny')
    d = ImageDraw.Draw(im)
    for k in range(2):
        x = 35 + k * 5
        d.line([(x, 4), (x + 3, 7), (x, 10)], fill=(255, 226, 122, 255))
    return im, -24, -15


def elevator_wall():
    """The wall the lift sits in, with a hole where the doors go. Row 0 is world y 20."""
    P = Painter(76, 176)
    P.grad(0, 0, 76, 176, ramp3('#e8e0d4', '#c8bcae', '#9a8c7e'))
    P.grad(0, 0, 76, 3, [(0, C('#0a1826')), (1, C('#3a3430'))])
    for x in (0, 72):
        P.grad(x, 0, x + 4, 176, [(0, C('#fff8ec')), (1, C('#7a6e62'))], horizontal=True)
    P.rect(0, 150, 76, 151, C('#7a6e62', 160))
    P.grr((13, 99, 63, 176), 1.5, STEEL, horizontal=True)            # door frame
    P.rect(14, 100, 62, 101, C('#ffffff'))
    P.grr((22, 60, 54, 74), 2, ramp3('#fff0a0', '#d8a030', '#8a5a10'))  # brass plate
    P.grr((28, 80, 48, 92), 1.5, [(0, C('#1a1410')), (1, C('#0a0806'))])
    P.rr((66, 128, 71, 142), 1, C('#4a5670'))
    P.ell((67.2, 130, 69.8, 132.6), C('#ffd060'))
    P.ell((67.2, 136, 69.8, 138.6), C('#8a92a8'))
    P.erase(P.pmask(pts=[(18, 104), (58, 104), (58, 176), (18, 176)]))
    im = pixels(P, colors=32)
    text(im, 38, 64, 'ELEVADOR', (90, 50, 8, 255), 'tiny', center=True)
    return im, -18, -184


def elevator_cab():
    P = Painter(40, 72)
    P.grad(0, 0, 40, 72, ramp3('#f8d8a0', '#d8a060', '#8a5a2a'))
    P.grad(0, 0, 40, 6, [(0, C('#fffbe0')), (1, C('#ffe090'))])
    P.grr((8, 12, 32, 44), 1, [(0, C('#d8f0ff')), (1, C('#8ab8d8'))])
    P.poly([(10, 14), (18, 14), (10, 30)], C('#ffffff', 110))
    P.grad(2, 48, 38, 50.4, STEEL)
    P.grad(0, 62, 40, 72, [(0, C('#6a3a1a')), (1, C('#3a1c0a'))])
    P.grad(0, 0, 5, 72, [(0, C('#3a1c0a', 120)), (1, C('#3a1c0a', 0))], horizontal=True)
    P.grad(35, 0, 40, 72, [(0, C('#3a1c0a', 0)), (1, C('#3a1c0a', 120))], horizontal=True)
    return pixels(P, colors=24), 0, -80


def elevator_door():
    P = Painter(20, 72)
    P.grad(0, 0, 20, 72, [(0, C('#eef2f8')), (0.3, C('#b8c4d4')), (0.7, C('#98a4b8')), (1, C('#6a7688'))], horizontal=True)
    P.grad(0, 0, 20, 72, [(0, C('#ffffff', 60)), (0.5, C('#ffffff', 0)), (1, C('#1a2430', 70))])
    P.rect(19, 0, 20, 72, C('#3a4454'))
    P.rect(0, 0, 0.8, 72, C('#ffffff', 150))
    return pixels(P, colors=12), 0, -80


# ---------------------------------------------------------------- lobby

def gate_post():
    """The housing a security shutter drops out of. Row 0 is world y 20."""
    P = Painter(18, 126)
    P.grad(4, 0, 14, 104, ramp3('#f4e8c8', '#c8b088', '#8a7250'), horizontal=True)
    P.grr((1, 102, 17, 125), 1.5, STEEL, horizontal=True)
    P.rect(1.5, 103, 16.5, 104.2, C('#ffffff'))
    for k in range(4):
        P.poly([(1 + k * 5, 125), (4 + k * 5, 125), (7 + k * 5, 120), (4 + k * 5, 120)], C('#ffc81a'))
    P.rr((5.5, 107, 12.5, 114), 1, C('#1a1a24'))
    return pixels(P, colors=24), -1, -184


def gate_shutter():
    P = Painter(10, 62)
    P.grad(1, 0, 9, 61, STEEL, horizontal=True)
    for y in range(2, 52, 4):
        P.rect(1, y, 9, y + 0.8, C('#3a465e', 170))
        P.rect(1, y + 0.8, 9, y + 1.4, C('#ffffff', 110))
    P.rect(0.5, 53, 9.5, 61, C('#ffc81a'))
    for k in range(-1, 4):
        P.poly([(k * 4, 61), (k * 4 + 2, 61), (k * 4 + 6, 53), (k * 4 + 4, 53)], C('#1a1a24'))
    P.erase(P.pmask(pts=[(0, 0), (0.5, 0), (0.5, 62), (0, 62)]))
    P.erase(P.pmask(pts=[(9.5, 0), (10, 0), (10, 62), (9.5, 62)]))
    return outline(pixels(P, colors=12), sides=((0, 1), (0, -1))), 3, -61


def gate_sill():
    P = Painter(18, 32)
    P.gpoly([(1, 0), (9, 0), (17, 32), (9, 32)], [(0, C('#8a92a8')), (1, C('#c8d0e0'))])
    for k in range(8):
        y = k * 4
        P.poly([(1 + y * 0.25, y), (9 + y * 0.25, y), (9.5 + y * 0.25, y + 2), (1.5 + y * 0.25, y + 2)], C('#ffc81a'))
    return pixels(P, colors=8), -1, -8


def wet_sign():
    P = Painter(14, 19)
    P.gpoly([(4.5, 2), (9.5, 2), (13, 18), (1, 18)], ramp3('#fff68a', '#ffd21a', '#d89a00'), horizontal=True)
    P.rect(5.6, 3, 8.4, 4.2, C('#8a6200'))
    P.rect(6.3, 7, 7.7, 12.4, C('#2a2430'))
    P.rect(6.3, 13.6, 7.7, 15, C('#2a2430'))
    return done(P, 12), -1, -18


def sofa():
    P = Painter(60, 23)
    col = ramp3('#ff9a7a', '#e25a52', '#a8303e')
    P.grr((8, 2, 52, 15), 2, col)
    P.grad(6, 17, 54, 21, [(0, C('#b83a48')), (1, C('#7a1e2e'))])
    for x0, x1 in ((10, 30), (30, 50)):
        P.grr((x0, 10, x1, 18.4), 2, [(0, C('#ffb090')), (0.4, C('#f06a5a')), (1, C('#b83a48'))])
    for x0 in (2, 50):
        P.grr((x0, 2, x0 + 8, 21), 3, col, horizontal=True)
        P.rr((x0 + 1.4, 3, x0 + 4, 9), 1.2, C('#ffffff', 80))
    for x0 in (4.5, 52.5):
        P.rect(x0, 21, x0 + 3, 22, C('#3a1c0a'))
    P.rect(9, 2, 51, 3, C('#ffc8a8', 200))
    return done(P), -2, -22


# ---------------------------------------------------------------- street

def cone():
    P = Painter(12, 15)
    P.gpoly([(5, 2), (7, 2), (10, 12), (2, 12)], ramp3('#ffb060', '#ff6a1a', '#c8400a'), horizontal=True)
    P.poly([(3.9, 6), (8.1, 6), (8.8, 8.4), (3.2, 8.4)], C('#ffffff'))
    P.grr((1, 11.5, 11, 14), 1, [(0, C('#ff8a3a')), (1, C('#a8340a'))])
    return bold(P, 10), -1, -14


def vendor_table():
    """A street vendor's table, too long to clear at a run. Red cloth, fruit piled on top."""
    P = Painter(68, 24)
    for x in (6, 60):                                                   # legs on the pavement
        P.rect(x, 17, x + 2, 23, C('#2a1a2a'))
    P.grad(2, 10, 66, 21, [(0, C('#ff5a4a')), (0.5, C('#e02a34')), (1, C('#98142c'))])        # the cloth
    for x in range(6, 66, 8):                                           # folds
        P.grad(x, 11, x + 2, 21, [(0, C('#ffffff', 40)), (1, C('#ffffff', 0))], horizontal=True)
    P.grad(2, 18.6, 66, 21, [(0, C('#ffe27a')), (1, C('#f0a81a'))])     # yellow hem
    P.grad(1, 8, 67, 11, [(0, C('#ffffff')), (1, C('#ffd8c8'))])        # table edge
    for k in range(4):                                                  # watermelons and oranges
        mx = 6 + k * 16
        P.gell((mx, 1.4, mx + 10, 9.6), [(0, C('#8df07a')), (0.5, C('#2aa850')), (1, C('#126a3c'))])
        P.rect(mx + 3, 2.4, mx + 4, 8.6, C('#0a5a30', 150))
        P.rect(mx + 6, 2.4, mx + 7, 8.6, C('#0a5a30', 150))
        P.gell((mx + 10, 4.4, mx + 15.4, 9.6), [(0, C('#ffe27a')), (1, C('#ff8a1a'))])
    return bold(P, 20), -2, -23


def sign_board():
    """A bar's sign hanging low over the pavement from an iron post. Bold red, so it reads as in the way."""
    P = Painter(30, 67)
    P.grad(24, 3, 27.4, 65, [(0, C('#5a6478')), (1, C('#1a1e2c'))], horizontal=True)   # the post
    P.grr((21.4, 63, 30, 66), 1, [(0, C('#5a6478')), (1, C('#1a1e2c'))])              # its foot
    P.rect(2, 4, 27, 6.4, C('#2a3040'))                                                # the arm
    P.ell((23.4, 0.6, 28.2, 5.4), C('#5a6478'))
    for x in (5.5, 17.5):                                                              # chains
        P.rect(x, 6, x + 1.2, 11, C('#c8d0e0'))
    P.grr((1, 10, 23, 40), 2, [(0, C('#ffe27a')), (1, C('#f0a81a'))])                  # yellow rim
    P.grr((2.6, 11.6, 21.4, 38.4), 1.4, [(0, C('#ff5a4a')), (0.6, C('#e02a34')), (1, C('#a81630'))])
    # a cold one
    P.grr((8, 25, 15, 35.4), 1, ramp3('#fff6a0', '#ffc21a', '#d88a00'), horizontal=True)
    P.grr((7.4, 22.6, 15.6, 26.4), 1.4, [(0, C('#ffffff')), (1, C('#e0e8f4'))])
    P.rr((14.6, 27.4, 18, 33), 1.2, C('#ffc21a'))
    P.rr((15.2, 28.8, 16.6, 31.6), 0.6, C('#e02a34'))
    im = bold(P, 24)
    text(im, 12.5, 14, 'BAR', (255, 255, 255, 255), 'tiny', center=True)
    return im, -1, -66


def hydrant():
    P = Painter(16, 21)
    P.grr((4, 6, 12, 19), 1.5, ramp3('#ff8a6a', '#e8332c', '#98142c'), horizontal=True)
    P.gell((3.4, 1.6, 12.6, 9), ramp3('#ffb09a', '#e8332c', '#98142c'))
    P.grr((6, 0.6, 10, 3), 1, [(0, C('#ffe27a')), (1, C('#f0a81a'))])
    P.grr((1, 9, 4.6, 13.6), 1, [(0, C('#ffe27a')), (1, C('#d88a00'))])
    P.grr((11.4, 9, 15, 13.6), 1, [(0, C('#ffe27a')), (1, C('#d88a00'))])
    P.grr((2.6, 17.6, 13.4, 20.4), 1, [(0, C('#e8332c')), (1, C('#6a0e20'))])
    P.rect(5.4, 7, 6.6, 17, C('#ffffff', 120))
    return bold(P, 12), -2, -20


def barrier():
    """A roadworks barricade: orange and white boards on an A frame, a lamp on top."""
    P = Painter(32, 26)
    for x0, x1 in ((6, 3), (26, 29)):
        P.line([(x0, 6), (x1, 25)], C('#3a3040'), 2)
    for y in (6, 14):
        P.rect(2, y, 30, y + 6, C('#ffffff'))
        for k in range(-1, 7):
            P.poly([(2 + k * 6, y + 6), (5 + k * 6, y + 6), (9 + k * 6, y), (6 + k * 6, y)], C('#ff6a1a'))
        P.erase(P.pmask(pts=[(0, y), (2, y), (2, y + 6), (0, y + 6)]))
        P.erase(P.pmask(pts=[(30, y), (32, y), (32, y + 6), (30, y + 6)]))
    P.gell((13, 0.6, 19, 6.6), [(0, C('#fff6a0')), (1, C('#ff9a1a'))])
    return bold(P, 12), -2, -25


def boom():
    """A barrier arm across the pavement at head height. Its post stands at the far end."""
    P = Painter(60, 48)
    P.grr((49, 14, 57, 47), 1.5, [(0, C('#6a7488')), (1, C('#1e2434'))], horizontal=True)       # the post
    P.grr((47, 44, 59, 47.4), 1, [(0, C('#6a7488')), (1, C('#1e2434'))])
    P.gell((49.4, 8.4, 56.6, 15.6), [(0, C('#fff6a0')), (1, C('#ff9a1a'))])                     # lamp
    P.grr((2, 8, 54, 18), 2, [(0, C('#ffffff')), (1, C('#d8dce8'))])                            # the arm
    for k in range(6):
        P.poly([(4 + k * 9, 18), (8.5 + k * 9, 18), (12.5 + k * 9, 8), (8 + k * 9, 8)], C('#e8332c'))
    P.erase(P.pmask(pts=[(54, 6), (60, 6), (60, 20), (54, 20)]))
    P.grr((49, 14, 57, 20), 1, [(0, C('#6a7488')), (1, C('#3a4458'))], horizontal=True)
    return bold(P, 12), -2, -47


def bola(k):
    """A football that got away from a game down the street. Two frames, to roll."""
    P = Painter(12, 12)
    P.gell((1, 1, 11, 11), [(0, C('#ffffff')), (0.6, C('#e8ecf4')), (1, C('#a8b0c4'))])
    spots = ((6, 6), (2.4, 3.4), (9.6, 3.4), (2.4, 8.8), (9.6, 8.8)) if k == 0 else ((6, 2.6), (6, 9.6), (2.2, 6), (9.8, 6))
    for x, y in spots:
        P.ell((x - 1.6, y - 1.6, x + 1.6, y + 1.6), C('#1a1a24'))
    P.erase(ImageChops.invert(P.pmask(ellipse=(1, 1, 11, 11))))   # keep the spots inside the ball
    return bold(P, 6), -1, -11


def crate():
    P = Painter(26, 24)
    P.grad(1, 1, 25, 23, ramp3('#ffd898', '#e0a858', '#a8743a'))
    for y in (1, 8.4, 15.8):
        P.rect(1, y + 6.4, 25, y + 7.4, C('#6a4420', 200))
        P.rect(1, y, 25, y + 0.8, C('#fff0c8', 180))
    for x in (1, 22):
        P.grad(x, 1, x + 3, 23, [(0, C('#f0c080')), (1, C('#b8803a'))], horizontal=True)
        P.rect(x + 3, 1, x + 3.6, 23, C('#6a4420', 170))
    for x, y in ((2.5, 3), (23.5, 3), (2.5, 20), (23.5, 20)):
        P.ell((x - 0.6, y - 0.6, x + 0.6, y + 0.6), C('#5a3414'))
    return done(P, 16), -1, -1


def awning():
    """A market stall: the striped canopy is the platform, the poles stand behind the lane."""
    P = Painter(110, 52)
    for x in (7, 101.6):
        P.grad(x, 9, x + 1.6, 49, STEEL, horizontal=True)
    n = 13
    for k in range(n):
        a0, a1 = 3 + k * 104 / n, 3 + (k + 1) * 104 / n
        c = ('#e8423a', '#fff4e0')[k % 2]
        P.grad(a0, 3, a1, 10, [(0, mix(c, '#ffffff', 0.3)), (1, C(c))])
        P.gpoly([(a0, 10), (a1, 10), (a1, 14.5), (a0, 14.5)], [(0, mix(c, '#000000', 0.12)), (1, mix(c, '#000000', 0.28))])
        P.ell((a0, 12.6, a1, 16.6), mix(c, '#000000', 0.2))
    P.rect(3, 3, 107, 4, C('#ffffff', 150))
    P.rect(3, 9.6, 107, 10.4, C('#7a1e2e', 130))
    return done(P, 16), -3, -3


def manhole_cover():
    P = Painter(22, 9)
    P.gell((1, 1, 21, 8), ramp3('#8a8a98', '#5a5a68', '#2a2a34'))
    P.ell((4, 2.4, 18, 6.6), C('#3a3a46'))
    im = done(P, 8)
    d = ImageDraw.Draw(im)
    for x in range(6, 17, 2):
        d.point([(x, 4)], fill=(140, 140, 156, 255))
    return im, 14, -9


def obras_sign():
    P = Painter(36, 31)
    for x0, x1 in ((6, 3), (30, 33)):
        P.line([(x0, 9), (x1, 30)], C('#5a4a3a'), 1.4)
    for y in (11, 19):
        P.rect(2, y, 34, y + 5, C('#ffffff'))
        for k in range(-1, 8):
            P.poly([(2 + k * 5, y + 5), (4.5 + k * 5, y + 5), (7.5 + k * 5, y), (5 + k * 5, y)], C('#ff7a1a'))
        P.erase(P.pmask(pts=[(0, y), (2, y), (2, y + 5), (0, y + 5)]))
        P.erase(P.pmask(pts=[(34, y), (36, y), (36, y + 5), (34, y + 5)]))
    P.grr((3, 1, 33, 10), 1, [(0, C('#ffe27a')), (1, C('#f0a81a'))])
    im = done(P, 12)
    text(im, 18.5, 2, 'OBRAS', (30, 26, 36, 255), 'tiny', center=True)
    return im, -18, -35


def praia_sign():
    """The road sign at the corner. The beach is that way."""
    P = Painter(70, 70)
    P.grad(34, 14, 36.6, 69, STEEL, horizontal=True)
    P.grr((2, 2, 68, 19), 2, [(0, C('#ffffff')), (1, C('#d8e0e8'))])
    P.grr((3.2, 3.2, 66.8, 17.8), 1.4, [(0, C('#2aa860')), (1, C('#127a40'))])
    P.poly([(50, 9.5), (57, 9.5), (57, 6.5), (63, 10.5), (57, 14.5), (57, 11.5), (50, 11.5)], C('#ffffff'))
    im = done(P, 12)
    text(im, 7, 7, 'PRAIA', (255, 255, 255, 255), 'arcade', center=False)
    return im, -35, -74


def exit_wall():
    """The end wall of the lobby, seen edge on, with the way out under it. Row 0 is world y 0."""
    P = Painter(16, 142)
    P.grad(2, 0, 14, 140, ramp3('#fff0d0', '#d8bc8c', '#8a7250'), horizontal=True)
    P.grad(1, 134, 15, 141, STEEL)
    P.rect(2, 22, 14, 23, C('#8a7250', 160))
    P.rect(2, 94, 14, 95, C('#8a7250', 160))
    return pixels(P, colors=12), -8, -204


def glass_door():
    """One of the glass doors, standing open."""
    P = Painter(8, 66)
    P.gpoly([(1, 3), (7, 0), (7, 62), (1, 65)], [(0, C('#d8f4ff', 150)), (1, C('#8ac8e8', 150))])
    P.line([(1, 3), (7, 0)], C('#eef2f8'), 1)
    P.line([(1, 3), (1, 65)], C('#aab6c8'), 1)
    P.line([(7, 0), (7, 62)], C('#66728a'), 1)
    P.rect(4.4, 30, 5.6, 38, C('#ffd060'))
    return pixels(P, colors=8, hard=False, alpha_steps=4), 0, 0


def end_wall():
    """A tile of the plain wall that closes the corridor off past the lift."""
    P = Painter(48, 240, (0, 0, 0, 255))
    P.grad(0, 0, 48, 240, ramp3('#c8bcae', '#a89c8c', '#6a5e54'))
    P.rect(0, 0, 0.6, 240, C('#fff8ec', 120))
    P.rect(0, 150, 48, 151, C('#5a4e44', 160))
    P.grad(0, 228, 48, 240, [(0, C('#4a4038')), (1, C('#2a2420'))])
    return pixels(P, colors=12), 0, -204


# ---------------------------------------------------------------- the caramel street dog

def caramelo(i):
    """Trotting to the left. Four frames."""
    S = Scene()
    S.mat('fur', ['#7a3e10', '#a85e18', '#cf8630', '#e8aa50', '#fbd088'], gamma=0.95, outline='#3a1c06')
    S.mat('light', ['#c89048', '#f0c888', '#fff0d0'], outline='#3a1c06')
    S.mat('dark', ['#1a1010', '#3a2420'], outline='#0a0606')
    S.mat('tongue', ['#e05a6a', '#ff8a9a'], outline='#5a1a24')
    ph = i * math.pi / 2
    bob = [0.0, 0.5, 0.0, 0.5][i]
    S.cone((-5, 7.2 + bob, 0), (5, 7.6 + bob, 0), 3.4, 3.0, 'fur', 'b', 1.2)
    S.sphere((-5.6, 6.4 + bob, 0.4), 2.6, 'light', 'chest', 0.5)
    S.sphere((-9.2, 10.6 + bob, 0), 3.3, 'fur', 'b', 1.6)
    S.cone((-10.6, 9.8 + bob, 0), (-13.4, 9.2 + bob, 0), 2.0, 1.3, 'light', 'm', 0.4)
    S.sphere((-14.2, 9.6 + bob, 0), 0.9, 'dark')
    S.cone((-8.2, 12.6 + bob, 2.2), (-6.4, 10.2 + bob + math.sin(ph) * 0.8, 3.2), 1.5, 0.8, 'fur', 'ear', 0.3)
    S.cone((5.4, 9 + bob, 0), (8.4, 12.6 + bob + math.sin(ph) * 1.2, 0), 1.2, 0.6, 'fur', 'tail', 0.5)
    if i % 2 == 0:
        S.cone((-12, 8.4 + bob, 0.6), (-12.4, 6.6 + bob, 0.8), 0.9, 0.7, 'tongue')
    for hip, z, off in ((-5.4, 1.6, 0), (4.4, 1.6, math.pi), (-5.0, -1.6, math.pi), (4.8, -1.6, 0)):
        sw = math.sin(ph + off)
        lift = max(0.0, math.cos(ph + off)) * 1.6
        S.cone((hip, 5.6 + bob, z), (hip - sw * 2.6, 1.0 + lift, z), 1.5, 1.0, 'fur', 'leg%s%s' % (hip, z), 0.4)
    out, m, d = S.render(28, 18, -17, 0, ss=4)
    im = finish(S, out, m, d)
    px = im.load()
    ey = 18 - int(round(11.4 + bob)) - 1
    px[17 - 10, ey] = (26, 16, 16, 255)
    return pop(im), -3, -17


# ---------------------------------------------------------------- the boss and his helicopter

def heli_body():
    """The company helicopter, nose to the left, the boss at the controls. Anchor: the winch under the belly."""
    P = Painter(88, 48)
    P.gpoly([(48, 20), (84, 14), (84, 18), (50, 30)], ramp3('#9ab0d0', '#5c7098', '#2e3a58'))          # tail boom
    P.gpoly([(78, 4), (86, 2), (85, 16), (80, 16)], ramp3('#ff8a7a', '#d8332c', '#8a1420'))              # fin
    P.ell((79, 9, 87, 17), C('#1a2030', 120))
    P.rect(30.5, 5, 33.5, 12, C('#3a465e'))                                                               # mast
    P.gell((6, 10, 58, 42), ramp3('#a8bcd8', '#5c7098', '#26304a'))                                       # body
    P.gpoly([(30, 27), (57, 25), (57, 30), (30, 32)], [(0, C('#ff6a5a')), (1, C('#b8242a'))])            # stripe
    P.gell((8, 13, 36, 37), [(0, C('#e8fbff')), (0.5, C('#8ad8f0')), (1, C('#3a8ac0'))])                 # glass
    # the boss: red in the face, moustache, tie
    P.gell((16, 18, 29, 31), ramp3('#ffb8a0', '#f08a70', '#b8503e'))
    P.rect(15.5, 16.5, 29.5, 19.5, C('#5a5a68'))
    P.gpoly([(19, 31), (26, 31), (28, 37), (17, 37)], [(0, C('#3a4468')), (1, C('#1a2038'))])
    P.poly([(22, 31), (23.6, 31), (24, 36), (22.8, 37), (21.6, 36)], C('#d8332c'))
    P.poly([(12, 16), (22, 14), (12, 28)], C('#ffffff', 120))                                             # glint
    P.rect(7, 24.5, 36, 25.3, C('#26304a', 150))
    for x in (16, 44):                                                                                    # skids
        P.rect(x, 40, x + 1.4, 45, C('#3a465e'))
    P.grr((8, 44.4, 54, 46.6), 1, [(0, C('#c8d0e0')), (1, C('#5a6478'))])
    P.grr((31, 40, 37, 44), 1, STEEL)                                                                     # winch
    im = done(P, 40)
    px = im.load()
    for x, y in ((19, 23), (25, 23)):                      # eyes
        px[x, y] = (30, 16, 24, 255)
    for x, y in ((18, 21), (19, 22), (26, 21), (25, 22)):  # angry brows
        px[x, y] = (70, 60, 70, 255)
    for x in range(19, 26):                                # moustache
        px[x, 27] = (90, 84, 96, 255)
    px[18, 28] = px[26, 28] = (90, 84, 96, 255)
    text(im, 40, 33, 'CHEFE', (255, 255, 255, 255), 'tiny')
    return im, -34, -42


def heli_rotor(k):
    P = Painter(88, 7)
    w = (42, 26)[k]
    P.ell((32 - w, 1.5, 32 + w, 5.5), C('#d8e0f0', 150 if k == 0 else 210))
    P.ell((32 - w * 0.6, 2.6, 32 + w * 0.6, 4.4), C('#ffffff', 200))
    P.ell((29.5, 0.5, 34.5, 6.5), C('#3a465e'))
    return pixels(P, colors=8, hard=False, alpha_steps=4), -34, -42


def stapler():
    P = Painter(16, 11)
    P.grr((1, 6.4, 15, 9.6), 1, [(0, C('#6a7488')), (1, C('#2a3040'))])
    P.gpoly([(1.5, 5.6), (13, 1.6), (15, 3.2), (14.4, 6), (2, 7)], ramp3('#ff8a7a', '#e2332c', '#8a1420'))
    P.poly([(3, 5.4), (11, 2.6), (11.4, 3.4), (3.4, 6)], C('#ffffff', 110))
    P.rect(2, 6, 14, 6.7, C('#c8d0e0'))
    return done(P, 10), -1, -10


def folder():
    P = Painter(18, 15)
    P.gpoly([(2, 4), (8, 2), (9, 4), (16, 4), (16, 13), (2, 13)], ramp3('#ffe9a0', '#f0c050', '#b8862a'))
    P.gpoly([(1, 6), (17, 5), (16, 13), (2, 13)], [(0, C('#fff2b8')), (1, C('#e0a838'))])
    P.rect(4, 8, 11, 8.8, C('#ffffff'))
    P.rect(4, 10, 9, 10.8, C('#b8862a', 170))
    return done(P, 10), -1, -43


def claw(stuck):
    """The grabbing claw on its cable. Open on the way down, dug in once it lands."""
    P = Painter(24, 40)
    P.grr((9, 1, 15, 9), 1, STEEL, horizontal=True)                    # swivel
    P.grr((5, 7, 19, 15), 2, ramp3('#ffe27a', '#f0b020', '#a86a08'))   # yoke
    for k in range(3):
        P.poly([(6 + k * 5, 15), (8.4 + k * 5, 15), (10.4 + k * 5, 7), (8 + k * 5, 7)], C('#1a1a24'))
    spread = 0 if stuck else 3.5
    for sg in (-1, 1):                                                  # two prongs
        cx = 12 + sg * 6
        pts = [(cx - 2 * sg, 14), (cx + (4 + spread) * sg, 20), (cx + (5 + spread) * sg, 30), (cx + (1 + spread * 0.5) * sg, 39),
               (cx + (0.5 + spread * 0.5) * sg, 31), (cx + (1.5 + spread) * sg, 23), (cx - 2 * sg, 19)]
        P.gpoly(pts, STEEL, horizontal=True)
    P.grad(10.6, 14, 13.4, 36, STEEL, horizontal=True)                  # middle spike
    P.poly([(10.6, 36), (13.4, 36), (12, 39.5)], C('#66728a'))
    return done(P, 16), -2, -39


COWORKER_LOOK = dict(
    mats={
        'skin': ['#5a2c1e', '#8a4a30', '#b06a44', '#cc8a5e', '#e0a67a', '#f0c49a'],
        'blush': ['#c87860', '#d88a70'],
        'hair': ['#120a08', '#1e1210', '#2e1c18', '#422a22', '#5a3a2e', '#7a5444'],
        'shirt': ['#2a7a6a', '#4fb098', '#8fe0c8', '#c8fff0', '#f0fff8'],
        'trou': ['#3a2a1e', '#5a4030', '#7a5a44', '#9a7860', '#b89880'],
    },
    hair='short', tie='none',
)


def coworker(i):
    """A colleague bringing the cafezinho round, tray held out. Drawn facing right; the game flips it."""
    import adorninho as A
    import anims
    pose = dict(COWORKER_LOOK, pitch=2, root=(0, 13.5 + [0, -0.4][i % 2]),
                near_foot=anims.stride(i * 2, 0.5, 0.45), far_foot=anims.stride(i * 2 + 4, 0.5, 0.45),
                near_arm=((0.2, 23, 5.9), (6.5, 19.4, 6.4), (12.5, 21.8, 4.6)), far_arm=(-12 + 10 * math.cos(i * math.pi / 2), 30),
                tray=(17.5, 23.6, 3.4))
    return A.sprite('office', pose), -11, -66


OBSTACLES = {
    'file-box': file_box, 'plant': plant, 'desk': desk, 'lamp': lamp, 'cabinet': cabinet, 'rolling-chair': rolling_chair,
    'printer': printer, 'coworker': trolley, 'wet-sign': wet_sign, 'sofa': sofa, 'cone': cone, 'vendor-table': vendor_table,
    'sign-board': sign_board, 'hydrant': hydrant, 'barrier': barrier, 'boom': boom,
}
PARTS = {
    'lamp-glow': lamp_glow, 'paper-0': lambda: paper(0), 'paper-1': lambda: paper(1),
    'elevator-wall': elevator_wall, 'elevator-cab': elevator_cab, 'elevator-door': elevator_door,
    'gate-post': gate_post, 'gate-shutter': gate_shutter, 'gate-sill': gate_sill,
    'caramelo-0': lambda: caramelo(0), 'caramelo-1': lambda: caramelo(1), 'caramelo-2': lambda: caramelo(2), 'caramelo-3': lambda: caramelo(3),
    'bola-0': lambda: bola(0), 'bola-1': lambda: bola(1),
    'exit-glow': exit_glow, 'glass-door': glass_door, 'end-wall': end_wall,
    'heli-body': heli_body, 'heli-rotor-0': lambda: heli_rotor(0), 'heli-rotor-1': lambda: heli_rotor(1),
    'stapler': stapler, 'folder': folder, 'claw-open': lambda: claw(False), 'claw-stuck': lambda: claw(True),
    'coworker-high-0': lambda: coworker(0), 'coworker-high-1': lambda: coworker(1), 'coworker-high-2': lambda: coworker(2), 'coworker-high-3': lambda: coworker(3),
}
SCENERY = {
    'own-desk': own_desk, 'sprint-sign': sprint_sign, 'exit-sign': exit_sign, 'glass-doors': exit_wall,
    'manhole': manhole_cover, 'obras-sign': obras_sign, 'praia-sign': praia_sign,
}
SOLIDS = {'crate': crate, 'awning': awning}
ALL = {**OBSTACLES, **PARTS, **SCENERY, **SOLIDS}

if __name__ == '__main__':
    import sys
    names = sys.argv[2:] or list(ALL)
    ims = [(n, ALL[n]()[0]) for n in names]
    W = 620
    x = y = 4
    rowh = 0
    places = []
    for n, im in ims:
        if x + im.width + 4 > W:
            x, y, rowh = 4, y + rowh + 4, 0
        places.append((im, x, y))
        x += im.width + 4
        rowh = max(rowh, im.height)
    sheet = Image.new('RGBA', (W, y + rowh + 4), (70, 110, 120, 255))
    for im, x, y in places:
        sheet.alpha_composite(im, (x, y))
    sheet.resize((sheet.width * 3, sheet.height * 3), Image.NEAREST).save(sys.argv[1])

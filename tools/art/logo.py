"""The Adorninho logo of the frame, made from the original one.

    python3 tools/art/logo.py                      the frame's logo, public/assets/frame/logo.png
    python3 tools/art/logo.py <version> out.png    one of the versions below, written to out.png

tools/art/originals/adorninho-logo.png is the logo as the old game "Adorninho contra o Tsunami"
stored it: 235 by 77 pixels, reading "Adorninho.com GAMES", with the hibiscus behind the "m".
This script writes it four times that size, in one of three versions:

    com      "Adorninho.com" and the flower, as they stand in the original: the frame's logo
    games    the whole original, "Adorninho.com GAMES"
    word     the word "Adorninho" and the flower, which is moved left to sit behind the "ho"

Nothing is drawn afresh. The red of the letters and the yellow of the flower are read from the
original as two maps, enlarged smoothly, cut to a clean edge and laid down again in one flat
red and one flat yellow, as the original was before it was compressed. Inside the flower the
lines are finer than a pixel of the original, so nothing is cut there: the original's own
pixels are kept, sharpened. The black edge and the pale line round everything are laid again
at the widths the original has. In `word`, the one place with nothing to read is the corner of
the flower that the "m" covered: there the lower petal is carried on to the middle of the flower
(`PATCH`) and the gap beside it is filled with the flower's yellow (`NOTCH`). The flower is
moved left until the last "o" ends where the "m" ended, so the letters, with their black edge
round them, lie over nearly all of that corner as the "m" did.
Needs numpy and Pillow.
"""
import os
import sys

import numpy as np
from PIL import Image, ImageChops, ImageDraw, ImageFilter

HERE = os.path.dirname(os.path.abspath(__file__))
SOURCE = os.path.join(HERE, 'originals', 'adorninho-logo.png')
OUT = os.path.join(os.path.dirname(os.path.dirname(HERE)), 'public', 'assets', 'frame', 'logo.png')

K = 4                # the logo is written this many times the original's size
SS = 2               # and worked on this many times larger still
WORD_END = 146       # the first column after "Adorninho", in the original's pixels
FLOWER_START = 176   # the first column of the flower
SHIFT = 58           # how far left the flower moves: the "o" ends where the "m" ended, and hides what it hid
BLACK_EDGE = 3.4     # the black round letters and flower, in the original's pixels
PALE_EDGE = 1.2      # the pale line round the black
BLACK = (22, 16, 16)
PALE = (246, 246, 246)
SMOOTH = 0.5         # how far an edge is smoothed before it is cut, in the original's pixels
FIRM = 5             # how steep the cut is
WORD_AT = 0.6        # the letters are cut a little inside half red, so the gaps between them stay open,
FLOWER_AT = 0.5      # the outer edge of the flower at half yellow
INSIDE = 1.2         # how far in from that edge the original's own pixels take over
GAMES = (200, 44)    # "GAMES" lies left of this column and below this row
GAMES_BOX = (105, 50, 186, 71)   # and its white letters, clear of the pale line, inside this box
WHITE = (255, 255, 255)
VERSIONS = ('com', 'games', 'word')
FRAME = 'com'        # the version the frame shows
# The top edge of the lower left petal, which the "m" hid, from the flower's middle outwards.
# The gap between that petal and the one above it, where the "o" now lies: filled with yellow.
NOTCH = [(205.25, 33.1), (195.25, 31.1), (185.25, 30.1), (179.25, 28.1), (181.5, 40.6), (188.25, 49.6), (195.25, 45.6), (205.25, 40.6)]
PATCH = [(205.2, 37.6), (200.5, 39.6), (195.5, 43.2), (191.2, 47.0), (188.2, 50.2), (190, 52.5), (206.5, 52.5), (206.5, 38.5)]


def enlarge(a):
    """A 0..1 map of the original, enlarged smoothly to the working size."""
    im = Image.fromarray((np.clip(a, 0, 1) * 255).astype(np.uint8))
    return im.resize((im.width * K * SS, im.height * K * SS), Image.BICUBIC)


def firm(im, at):
    """An enlarged map with a clean edge where it passes `at`: the lumps the old compression left
    are smoothed out first, by less than the finest line of the flower is wide."""
    im = im.filter(ImageFilter.GaussianBlur(K * SS * SMOOTH))
    return im.point(lambda v: max(0, min(255, int((v - at * 255) * FIRM + 128))))


def grow(mask, by):
    """The mask made `by` working pixels fatter all round."""
    blurred = mask.filter(ImageFilter.GaussianBlur(by / 1.5))
    return blurred.point(lambda v: max(0, min(255, int((v - 17) * 40 + 128))))


def filled(mask):
    """The mask with every hole in it closed."""
    seed = mask.point(lambda v: 255 if v > 127 else 0)
    ImageDraw.floodfill(seed, (0, 0), 128)
    return seed.point(lambda v: 0 if v == 128 else 255)


def tint(mask, colour):
    layer = Image.new('RGBA', mask.size, colour + (0,))
    layer.putalpha(mask)
    return layer


def logo(version=FRAME):
    src = np.asarray(Image.open(SOURCE).convert('RGBA')).astype(np.float32)
    r, g, b, alpha = src[..., 0], src[..., 1], src[..., 2], src[..., 3] / 255
    redness = np.clip(r - np.maximum(g, b) - np.maximum(g - b, 0), 0, None) * alpha
    yellowness = np.clip(np.minimum(r, g) - b, 0, None) * alpha
    whiteness = np.clip(src[..., :3].min(axis=2) - 150, 0, None) * alpha
    red = tuple(int(v) for v in np.median(src[redness > 170][:, :3], axis=0))
    yellow = tuple(int(v) for v in np.median(src[yellowness > 170][:, :3], axis=0))
    yellowness[:, :FLOWER_START] = 0
    x0, y0, x1, y1 = GAMES_BOX
    letters = np.zeros_like(whiteness)
    letters[y0:y1, x0:x1] = whiteness[y0:y1, x0:x1]
    # What lay over the flower in the original and is left out of this version.
    over = np.zeros_like(redness)
    if version == 'word':
        over[:, WORD_END:] = redness[:, WORD_END:]
        redness[:, WORD_END:] = 0
    if version != 'games':
        white = whiteness.copy()
        white[:, GAMES[0]:] = 0
        white[:GAMES[1], :] = 0
        over = np.maximum(over, white)
    over = enlarge(over / 60)

    u = K * SS
    word = firm(enlarge(redness / np.percentile(redness[redness > 60], 70)), WORD_AT)
    games = firm(enlarge(letters / 105), WORD_AT)
    petals = enlarge(yellowness / np.percentile(yellowness[yellowness > 60], 70))
    notch = Image.new('L', petals.size, 0)
    if version == 'word':
        patch = Image.new('L', petals.size, 0)
        ImageDraw.Draw(patch).polygon([(x * u, y * u) for x, y in PATCH], fill=255)
        ImageDraw.Draw(notch).polygon([(x * u, y * u) for x, y in NOTCH], fill=255)
        patch = ImageChops.lighter(patch, notch)
        petals = ImageChops.lighter(petals, patch.filter(ImageFilter.GaussianBlur(u * 0.45)))
    outline = firm(petals, FLOWER_AT)
    # The flower's whole shape, with the dark lines inside it: what the black edge goes round.
    shape = filled(grow(outline, u * 0.9))
    shape = ImageChops.invert(grow(ImageChops.invert(shape), u * 0.9))
    # Inside the flower the lines are finer than a cut can keep, so there the original's own
    # pixels are kept, only sharpened: all but those that had something lying over them.
    inside = ImageChops.invert(grow(ImageChops.invert(shape), u * INSIDE))
    inside = ImageChops.subtract(inside, ImageChops.lighter(grow(over, u * (BLACK_EDGE + 1)), grow(notch, u))).filter(ImageFilter.GaussianBlur(u * 0.4))
    own = src[..., :3] * alpha[..., None]
    own = Image.fromarray(own.clip(0, 255).astype(np.uint8), 'RGB').resize(petals.size, Image.BICUBIC)
    own = own.filter(ImageFilter.UnsharpMask(radius=u * 0.9, percent=160, threshold=0)).convert('RGBA')
    own.putalpha(inside)
    petals = outline

    w, h = word.size
    if version == 'word':
        move = SHIFT * u
        petals = ImageChops.offset(petals, -move, 0)
        shape = ImageChops.offset(shape, -move, 0)
        own = ImageChops.offset(own, -move, 0)
    both = ImageChops.lighter(word, shape)
    if version == 'games':
        both = ImageChops.lighter(both, games)
    img = Image.new('RGBA', (w, h), (0, 0, 0, 0))
    black = grow(both, BLACK_EDGE * u)
    # Close the pinholes the black leaves between two petals or two letters, so no pale shows there.
    black = ImageChops.invert(grow(ImageChops.invert(grow(black, 2.5 * u)), 2.5 * u))
    img.alpha_composite(tint(grow(black, PALE_EDGE * u), PALE))
    img.alpha_composite(tint(black, BLACK))
    img.alpha_composite(tint(petals, yellow))
    img.alpha_composite(own)
    # The letters keep their black edge where they lie on the flower.
    img.alpha_composite(tint(grow(word, BLACK_EDGE * u * 0.9), BLACK))
    img.alpha_composite(tint(word, red))
    if version == 'games':
        img.alpha_composite(tint(grow(games, BLACK_EDGE * u * 0.9), BLACK))
        img.alpha_composite(tint(games, WHITE))
    img = img.crop(img.getbbox())
    return img.resize((img.width // SS, img.height // SS), Image.LANCZOS)


if __name__ == '__main__':
    version, out = (sys.argv[1], sys.argv[2]) if len(sys.argv) > 2 else (FRAME, OUT)
    if version not in VERSIONS:
        sys.exit('version is one of: ' + ', '.join(VERSIONS))
    lg = logo(version)
    lg.save(out)
    print(version, lg.size, out)

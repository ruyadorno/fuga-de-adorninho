"""The promo video: 1080 by 1920 for Reels and Stories, and 1920 by 1080 for YouTube, cut to the bars of the title tune.

    node tools/promo/film.cjs                                   # the game, filmed (needs `npm run dev`)
    node tools/promo/kit.cjs <out dir>                          # the still layers, in <out dir>/reel
    python3 tools/promo/reel.py <out dir> <music file> [version ...]   # writes the .mp4 files in <out dir>

A version is an entry of `reels` in words.json (all of them when none is named): the file it
makes, its words, and its cut, which is a list of shots of shots.json, each with the caption
over it and how many bars of the tune it lasts. A version that names a `wide` file is made for
a wide screen as well, the play view in the middle and as tall as the screen, the words beside
it and no buttons: name it `<version>:wide` to make only that one. Under the play view stand the game's three buttons, and each one goes
down while the test bot holds it, so the film shows what is pressed. The last entry is the
closing card. The music is a render of the title tune ("Hoje Não, Chefe", 144 beats a minute,
so a bar is one and two thirds of a second and fifty frames).

Every frame is put together here and handed straight to ffmpeg, which must be installed.
"""
import json
import math
import os
import subprocess
import sys

from PIL import Image, ImageDraw

HERE = os.path.dirname(os.path.abspath(__file__))
FILM = os.path.join(HERE, '.cache', 'film')
FPS = 30
BAR = 50          # frames in a bar of the tune
POP = 9           # frames a caption takes to arrive
TAP = 5           # frames a button stays down for the shortest press, so that a tap is seen
LOUD = -14        # LUFS, what Instagram and YouTube play at


def rounded(w, h, r):
    """A mask with round corners, smooth at its edge."""
    big = Image.new('L', (w * 4, h * 4), 0)
    ImageDraw.Draw(big).rounded_rectangle((0, 0, w * 4 - 1, h * 4 - 1), r * 4, fill=255)
    return big.resize((w, h), Image.LANCZOS)


def pop(t):
    """How big a thing that pops in is at `t` of its way, from 0 to 1: past its size, then back."""
    if t >= 1:
        return 1.0
    return 0.55 + 0.45 * (1 - (1 - t) ** 3) + 0.1 * (4 * t * (1 - t)) * (t > 0.4)


def shown(presses):
    """The presses as the buttons show them: none shorter than TAP frames."""
    out = []
    left = {'duck': 0, 'sprint': 0, 'jump': 0}
    for held in presses:
        for k in left:
            left[k] = TAP if held[k] else max(0, left[k] - 1)
        out.append({k: left[k] > 0 for k in left})
    return out


def scaled(layer, k):
    if k == 1:
        return layer
    w, h = layer.size
    return layer.resize((max(1, round(w * k)), max(1, round(h * k))), Image.BILINEAR)


def enlarged(film, side):
    """The film's frame at `side` pixels a side. Each of its pixels is spread over its true share
    of the new ones, first across and then down, so the game's pixels keep their hard edges at a
    size that is not a whole number of them."""
    if film.width == side:
        return film
    g = math.gcd(film.width, side)
    up, down = side // g, film.width // g
    across = film.resize((film.width * up, film.height), Image.NEAREST).reduce((down, 1))
    return across.resize((side, film.height * up), Image.NEAREST).reduce((1, down))


def centred(canvas, layer, box):
    x, y, w, h = box
    canvas.paste(layer, (x + (w - layer.width) // 2, y + (h - layer.height) // 2), layer)


def make(out, music, lay, version, wide=False):
    reel = os.path.join(out, 'reel')
    cuts = lay['reels'][version]['cut']
    name = lay['reels'][version]['wide' if wide else 'file']
    if wide:
        lay = lay['wide']
        reel = os.path.join(reel, 'wide')
    own = lambda f: Image.open(os.path.join(reel, version, f)).convert('RGBA')  # noqa: E731
    W, H = lay['size']
    vx, vy, vw, vh = lay['view']
    ex, ey, ew, eh = lay['end']['view']
    layer = lambda f: Image.open(os.path.join(reel, f)).convert('RGBA')  # noqa: E731
    grounds = {}
    captions = {}
    b = lay.get('buttons')
    buttons = {k: {d: layer(f'button-{k}-{d}.png') for d in ('up', 'down')} for k in ('duck', 'sprint', 'jump')} if b else {}
    mask = rounded(vw, vh, lay['radius']) if lay['radius'] else None
    end_mask = rounded(ew, eh, lay['end'].get('radius', lay['radius']))
    pill = own('pill.png')

    total = round(sum(c['bars'] for c in cuts) * BAR)
    video = os.path.join(out, f'{name}.mp4')
    fade = 0.8
    ff = subprocess.Popen(
        ['ffmpeg', '-y', '-loglevel', 'error', '-f', 'rawvideo', '-pix_fmt', 'rgb24', '-s', f'{W}x{H}', '-r', str(FPS), '-i', '-',
         '-i', music, '-map', '0:v', '-map', '1:a',
         '-af', f'loudnorm=I={LOUD}:TP=-1.5:LRA=11,afade=t=out:st={total / FPS - fade}:d={fade}',
         '-c:v', 'libx264', '-preset', 'slow', '-crf', '16', '-profile:v', 'high', '-pix_fmt', 'yuv420p',
         '-color_primaries', 'bt709', '-color_trc', 'bt709', '-colorspace', 'bt709',
         '-c:a', 'aac', '-b:a', '192k', '-ar', '48000', '-ac', '2', '-t', f'{total / FPS:.3f}', '-movflags', '+faststart', video],
        stdin=subprocess.PIPE)

    said = None
    for cut in cuts:
        shot = cut['shot']
        frames = sorted(f for f in os.listdir(os.path.join(FILM, shot)) if f.startswith('frame-'))
        presses = shown(json.load(open(os.path.join(FILM, shot, 'presses.json'))))
        count = round(cut['bars'] * BAR)
        skip = cut.get('skip', 0)
        if skip + count > len(frames):
            sys.exit(f'{shot}: {len(frames)} frames filmed, the cut wants {skip + count}')
        if cut.get('end'):
            plate = own('end.png').convert('RGB')
        else:
            g = cut['ground']
            if g not in grounds:
                grounds[g] = layer(f'ground-{g}.png').convert('RGB')
            plate = grounds[g]
            key = cut['caption']
            if key not in captions:
                captions[key] = own(f'caption-{key}.png')
            fresh = key != said
            said = key
            box = lay.get('captionLow' if cut.get('low') else 'caption') or lay['caption']
        for i in range(count):
            im = plate.copy()
            film = Image.open(os.path.join(FILM, shot, frames[skip + i])).convert('RGB')
            if cut.get('end'):
                top = cut.get('top', 330)
                left = (film.width - ew) // 2
                im.paste(film.crop((left, top, left + ew, top + eh)), (ex, ey), end_mask)
                at = i - 12
                if at >= 0:
                    px, py, pw = lay['end']['pill']
                    centred(im, scaled(pill, pop(at / POP)), (px, py, pw, pill.height))
            else:
                im.paste(enlarged(film, vw), (vx, vy), mask)
                held = presses[skip + i]
                for k, x in zip(buttons, b['x'] if b else ()):
                    art = buttons[k]['down' if held[k] else 'up']
                    im.paste(art, (round(x), b['y']), art)
                # The words go on last: on the wide screen they lie over the play view.
                centred(im, scaled(captions[key], pop(i / POP) if fresh else 1), box)
            ff.stdin.write(im.tobytes())
    ff.stdin.close()
    if ff.wait() != 0:
        sys.exit('ffmpeg failed')
    print(f'{video}: {total} frames, {total / FPS:.1f} s')


def main():
    out = os.path.abspath(sys.argv[1])
    lay = json.load(open(os.path.join(out, 'reel', 'layout.json')))
    every = list(lay['reels']) + [f'{v}:wide' for v in lay['reels'] if lay['reels'][v].get('wide')]
    for asked in sys.argv[3:] or every:
        version, _, shape = asked.partition(':')
        if version not in lay['reels'] or shape not in ('', 'wide') or (shape and not lay['reels'][version].get('wide')):
            sys.exit(f'No version called {asked} in words.json')
        make(out, sys.argv[2], lay, version, shape == 'wide')


main()

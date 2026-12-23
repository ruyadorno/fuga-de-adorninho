"""The splash he makes when he falls into water.

    python3 tools/art/splash.py    # under a second

One sheet, public/assets/sprites/splash.png: a row of frames for each water of the game, in that
water's own colours (the forest's rivers, and the tide at midday, at sunset and in the last
light). A frame is 48 by 40 and its bottom middle is where he went in. The rows and the frame
count are SPLASH in src/views/splash.ts, and `tests/splash.test.ts` holds the two together.

The splash is thrown, not drawn by hand: a column of water that stands up and comes apart, a
crown of drops to either side on their way up and down again, and foam that spreads on the
surface. Every drop has a dark rim on its lower side so that it reads against sand and sky.
"""
import math
import os
import random

from PIL import Image

ROOT = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
SCENERY = os.path.join(ROOT, 'public', 'assets', 'scenery')
OUT = os.path.join(ROOT, 'public', 'assets', 'sprites', 'splash.png')

W, H = 48, 40
FRAMES = 8
SECONDS = 0.56
# The order of the rows, which is the order of WATERS in src/views/splash.ts.
WATERS = ['jungle-water', 'beach-noon-tide', 'beach-sunset-tide', 'beach-dusk-tide']
GRAVITY = 640.0


def mix(a, b, t):
    return tuple(round(a[i] + (b[i] - a[i]) * t) for i in range(3))


def colours(name):
    """Foam, light, body and rim for one water, from the picture of that water itself."""
    im = Image.open(os.path.join(SCENERY, name + '.png')).convert('RGB')
    body = max(im.getcolors(1 << 20))[1]
    return dict(foam=mix(body, (255, 255, 255), 0.94), light=mix(body, (255, 255, 255), 0.72), body=mix(body, (255, 255, 255), 0.4), rim=mix(body, (10, 20, 60), 0.4))


def drops(seed):
    """
    The crown: four jets, a tall one and a low one to either side. A jet is a string of drops
    thrown one after another along nearly the same path, so that it starts as one sheet of water
    and comes apart into drops as it goes.
    """
    rnd = random.Random(seed)
    out = []
    for side in (-1, 1):
        for lean, speed, count, big in ((15, 172, 11, 2.7), (38, 128, 9, 2.2)):
            for k in range(count):
                angle = math.radians(lean + rnd.uniform(-3, 3))
                v = speed * (1 - 0.035 * k) * rnd.uniform(0.96, 1.04)
                out.append(dict(x=side * 2.0, vx=side * v * math.sin(angle), vy=v * math.cos(angle), r=max(0.7, big - 0.19 * k), t0=0.011 * k))
    # What the column comes apart into.
    for k in range(3):
        out.append(dict(x=rnd.uniform(-1, 1), vx=rnd.uniform(-16, 16), vy=rnd.uniform(112, 132), r=2.0 - 0.4 * k, t0=0.1 + 0.025 * k))
    return out


def frame(t, pal, crown, seed):
    """One frame, t seconds after he went in. Height is counted up from the surface."""
    rnd = random.Random(seed)
    wet = [[False] * W for _ in range(H)]
    foam = [[False] * W for _ in range(H)]
    cx, base = W // 2, H - 3

    def put(grid, x, y):
        x, y = int(round(x)), int(round(y))
        if 0 <= x < W and 0 <= y < H:
            grid[y][x] = True

    def blob(x, up, r):
        if up < 0:
            return
        reach = int(r + 1)
        for dy in range(-reach, reach + 1):
            for dx in range(-reach, reach + 1):
                if dx * dx + dy * dy <= r * r + 0.25 and base - up + dy <= base:
                    put(wet, cx + x + dx, base - up + dy)

    # The column: up fast, thinner as it goes, then gone into drops.
    life = t / 0.26
    if life < 1:
        tall = 22 * math.sin(math.pi * min(1.0, 0.18 + 0.6 * life))
        for up in range(int(tall) + 1):
            half = (3.6 - 2.8 * up / max(1.0, tall)) * (1 - 0.5 * life)
            for dx in range(-4, 5):
                if abs(dx) <= half:
                    put(wet, cx + dx, base - up)
        blob(0, tall, 2.0 * (1 - 0.5 * life))
    for d in crown:
        age = t - d['t0']
        if age < 0:
            continue
        up = d['vy'] * age - 0.5 * GRAVITY * age * age
        blob(d['x'] + d['vx'] * age, up, d['r'] * (1 - 0.4 * min(1.0, age / 0.5)))
    # Foam on the surface: it spreads from where he went in, and breaks up.
    reach = 6 + 17 * min(1.0, t / 0.4) ** 0.6
    thin = max(0.0, (t - 0.22) / (SECONDS - 0.22))
    for dx in range(-int(reach), int(reach) + 1):
        edge = abs(dx) / reach
        if rnd.random() < thin * (0.45 + 0.55 * (1 - edge)):
            continue
        put(foam, cx + dx, base + 1)
        if 0.25 < edge < 0.9 and rnd.random() > thin:
            put(foam, cx + dx, base)
        if edge < 0.5 and t < 0.2:
            put(foam, cx + dx, base + 2)

    img = Image.new('RGBA', (W, H), (0, 0, 0, 0))
    px = img.load()
    for y in range(H):
        for x in range(W):
            up_wet = y > 0 and wet[y - 1][x]
            if foam[y][x]:
                px[x, y] = pal['foam'] + (255,)
            elif wet[y][x]:
                # Light on top of every piece of water, and brightest where the piece is thick.
                # White water, shaded where it is thick: on its lower side and away from the light.
                below = y + 1 < H and wet[y + 1][x]
                deep = up_wet and y > 1 and wet[y - 2][x]
                px[x, y] = (pal['body'] if deep and not below else pal['light'] if deep or not below else pal['foam']) + (255,)
            elif up_wet and y <= base:
                # A dark line under it, so that it reads against the sand and the sky.
                px[x, y] = pal['rim'] + (255,)
    return img


def main():
    sheet = Image.new('RGBA', (W * FRAMES, H * len(WATERS)), (0, 0, 0, 0))
    crown = drops(7)
    for row, name in enumerate(WATERS):
        pal = colours(name)
        for i in range(FRAMES):
            sheet.alpha_composite(frame((i + 0.35) * SECONDS / FRAMES, pal, crown, 100 + i), (i * W, row * H))
    sheet.save(OUT)
    print(f'splash: {FRAMES} frames of {W}x{H} for {len(WATERS)} waters')
    return sheet


if __name__ == '__main__':
    made = main()
    import sys
    if len(sys.argv) > 1:
        back = Image.new('RGBA', made.size, (240, 214, 150, 255))
        for row, name in enumerate(WATERS):
            water = Image.open(os.path.join(SCENERY, name + '.png')).convert('RGBA')
            for x in range(0, made.width, water.width):
                back.alpha_composite(water.crop((0, 0, water.width, 4)), (x, row * H + H - 3))
        back.alpha_composite(made)
        back.resize((made.width * 4, made.height * 4), Image.NEAREST).save(sys.argv[1])

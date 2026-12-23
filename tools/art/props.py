import math
import numpy as np
from PIL import Image
from sdf import Scene, finish

def pao():
    S = Scene()
    S.mat('pao', ['#8a4a10', '#b8741c', '#dea238', '#f4c858', '#ffe690', '#fff8d0'], spec=0.9, gamma=1.0, outline='#4a2606')
    # A ball, and as round as twelve pixels can make one: the lumps of its crust sit on the face
    # that is turned to us, inside the outline, so that they shade it and never dent it.
    S.sphere((0, 0, 0), 5.05, 'pao', 'p', 1.2)
    for a, r in ((0.4, 1.28), (2.2, 1.12), (3.9, 1.36), (5.2, 1.04)):
        S.sphere((2.0 * math.cos(a), 2.0 * math.sin(a), 4.0), r, 'pao', 'p', 1.2)
    out, m, d = S.render(12, 12, -6, -6, ss=4)
    return finish(S, out, m, d)

def hibiscus():
    S = Scene()
    S.mat('petal', ['#b86a08', '#e09410', '#f8bc1c', '#ffd83c', '#ffee80', '#fffbd0'], gamma=0.9, outline='#6a3a04')
    S.mat('core', ['#8a1414', '#d02a1c', '#f0562a'], outline='#5a0a0a')
    S.mat('stamen', ['#d04a1a', '#f48a2a', '#ffc04a'], outline='#6a3a04')
    for k in range(5):
        a = math.radians(90 + k * 72)
        c, s = math.cos(a), math.sin(a)
        S.cone((1.2 * c, 1.2 * s, 0), (4.6 * c, 4.6 * s, 0.8), 1.6, 3.1, 'petal', 'f', 0.8)
    S.sphere((0, 0, 1.6), 1.7, 'core')
    S.cone((0, 0, 2), (3.4, 3.8, 4.5), 0.7, 0.6, 'stamen'); S.sphere((3.6, 4.0, 4.6), 1.0, 'core')
    out, m, d = S.render(18, 18, -9, -9, ss=4)
    return finish(S, out, m, d)

if __name__ == '__main__':
    import sys
    sh = Image.new('RGBA', (40, 20), (60, 100, 110, 255))
    sh.alpha_composite(pao(), (2, 4)); sh.alpha_composite(hibiscus(), (18, 1))
    sh.resize((400, 200), Image.NEAREST).save(sys.argv[1])

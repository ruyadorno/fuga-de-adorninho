"""Adorninho's animations as lists of poses. See adorninho.py for what a pose holds."""
import math

# One stride, for the near leg: ankle x, ankle y, foot angle. The far leg is half a cycle behind.
STRIDE = [
    (9.4, 3.0, -14),     # 0 reach and contact (the pose on the approved sheet)
    (3.5, 2.4, 0),       # 1 taking the weight
    (-3.0, 2.6, -8),     # 2 pushing
    (-8.5, 4.6, -55),    # 3 toe-off
    (-10.4, 8.8, 124),   # 4 kicked up behind
    (-5.0, 10.2, 200),   # 5 heel to the seat, swinging through
    (2.5, 7.6, -30),     # 6 knee drives forward
    (8.6, 5.6, 8),       # 7 reaching
]
BOB = [0.0, -1.0, -0.3, 0.8]


def stride(i, reach=1.0, lift=1.0):
    x, y, a = STRIDE[i % 8]
    return (x * reach, 2.4 + (y - 2.4) * lift, a)


def arms(i, swing=49.5, bend=88, n=8):
    c = math.cos(2 * math.pi * i / n)
    near = -3.5 - swing * c
    far = -3.5 + swing * c
    return (near, near + bend - (12 if near < 0 else 0)), (far, far + bend - (12 if far < 0 else 0))


def run(i):
    na, fa = arms(i)
    return dict(pitch=8.5, head_tilt=-0.05, root=(0, 13.5 + BOB[i % 4]), near_foot=stride(i), far_foot=stride(i + 4),
                near_arm=na, far_arm=fa, tie='fly', tie_flap=[0, 1, 0, -1][i % 4])


def sprint(i):
    na, fa = arms(i, swing=62, bend=80)
    return dict(pitch=24, head_pitch=6, head_tilt=-0.02, root=(-2.5, 12.9 + BOB[i % 4] * 1.2), near_foot=stride(i, 1.12, 1.1), far_foot=stride(i + 4, 1.12, 1.1),
                near_arm=na, far_arm=fa, tie='fly', tie_flap=[1, -1, 1.5, -0.5][i % 4], face='grit')


JUMP = [
    # take-off: pushing off the back leg, arms driving up
    dict(pitch=6, root=(0, 14.0), near_foot=(-3.5, 2.8, -42), far_foot=(5.0, 7.2, -30), near_arm=(120, 150), far_arm=(-40, 30), tie='fly'),
    # rise: stretched out, both arms high
    dict(pitch=4, root=(0, 13.8), head_tilt=0.08, near_foot=(-4.5, 4.4, -55), far_foot=(5.0, 8.6, -30), near_arm=(150, 165), far_arm=(130, 160), tie='fly', tie_flap=-1),
    # peak: knees tucked, arms wide
    dict(pitch=0, root=(0, 13.5), near_foot=(1.5, 7.0, -20), far_foot=(6.0, 8.2, -15), near_arm=(100, 125), far_arm=(80, 115), tie='fly', tie_flap=1),
    # fall: legs reaching for the ground, arms and tie trailing up
    dict(pitch=-5, root=(0, 13.5), head_tilt=-0.08, near_foot=(2.5, 3.6, -28), far_foot=(-3.0, 5.2, -60), near_arm=(160, 178), far_arm=(125, 152), tie='fly', tie_flap=3),
]

LAND = [
    dict(pitch=26, head_pitch=8, root=(-1.0, 9.6), near_foot=(3.8, 2.4, 0), far_foot=(-2.5, 2.4, 0), near_arm=(-35, 5), far_arm=(-20, 30), tie='hang'),
    dict(pitch=16, head_pitch=6, root=(-0.5, 11.8), near_foot=(3.4, 2.4, 0), far_foot=(-2.8, 2.4, 0), near_arm=(-20, 25), far_arm=(-5, 45), tie='hang'),
]


def slide(i):
    """Feet first, lying back, one hand trailing on the floor. Frames 1+ loop for a long slide."""
    if i == 0:   # dropping into it
        return dict(pitch=-30, head_pitch=-12, root=(-3.0, 9.0), near_foot=(8.5, 2.6, 18), far_foot=(4.0, 3.4, 0),
                    near_arm=(-60, -30), far_arm=(40, 100), tie='fly', tie_flap=2, face='grit')
    swap = i % 2 == 0
    long_leg = (13.2, 2.9, 38)
    bent_leg = (6.5, 2.6, 12)
    return dict(pitch=-76, head_pitch=-46, head_tilt=0.12, root=(3.0, 5.3 + (0.3 if i in (2, 3) else 0)),
                near_foot=bent_leg if swap else long_leg, far_foot=long_leg if swap else bent_leg,
                near_arm=(-118, -84), far_arm=(-40, 60) if swap else (-20, 80), tie='fly', tie_flap=[0, 2, 1, 3, 0][i], face='grit')


HIT = [
    dict(pitch=-20, head_pitch=-24, head_tilt=0.15, root=(-1.0, 15.0), near_foot=(5.5, 5.4, 25), far_foot=(-2.0, 3.8, -20),
         near_arm=(115, 95), far_arm=(135, 150), tie='fly', tie_flap=3, face='ouch'),
    dict(pitch=-9, head_pitch=-10, head_tilt=0.05, root=(-0.5, 13.2), near_foot=(3.0, 2.4, 0), far_foot=(-3.0, 2.6, -8),
         near_arm=(70, 110), far_arm=(60, 120), tie='hang', face='ouch'),
]


def idle(i):
    breathe = [0.0, -0.2, -0.45, -0.2][i]
    return dict(body_yaw=55, head_yaw=66, root=(0, 13.5 + breathe),
                near_arm=[(0, 23, 6.0), (0.2, 18.2 + breathe * 0.4, 7.6), (1.8, 14.0 + breathe * 0.4, 7.4)],
                far_arm=[(0, 23, -6.0), (0.2, 18.2 + breathe * 0.4, -7.6), (1.8, 14.0 + breathe * 0.4, -7.4)],
                near_foot=(0.2, 2.4, -8), far_foot=(0.2, 2.4, -8), stance=3.1, face='blink' if i == 2 else 'smile')


def celebrate(i):
    """A jump for joy with both fists up, facing the viewer."""
    base = dict(body_yaw=60, head_yaw=68)
    up = [(0, 23, 6.0), (1.0, 27.5, 10.5), (2.4, 32.5, 11.0)]
    up_far = [(0, 23, -6.0), (1.0, 27.5, -10.5), (2.4, 32.5, -11.0)]
    out = [(0, 23, 6.0), (1.0, 21.0, 11.2), (3.6, 25.0, 12.6)]
    out_far = [(0, 23, -6.0), (1.0, 21.0, -11.2), (3.6, 25.0, -12.6)]
    frames = [
        dict(root=(0, 11.0), pitch=10, near_foot=(1.0, 2.4, 0), far_foot=(1.0, 2.4, 0), near_arm=(-25, 20), far_arm=(-25, 20), stance=3.6),
        dict(root=(0, 15.5), pitch=-3, head_tilt=0.10, near_foot=(-0.5, 3.6, -50), far_foot=(-0.5, 3.6, -50), near_arm=out, far_arm=out_far, stance=3.4),
        dict(root=(0, 18.5), pitch=-4, head_tilt=0.14, near_foot=(1.5, 9.5, -25), far_foot=(-2.0, 8.0, -60), near_arm=up, far_arm=up_far, stance=4.2),
        dict(root=(0, 19.0), pitch=-4, head_tilt=0.14, near_foot=(2.0, 10.0, -20), far_foot=(-2.5, 8.6, -65), near_arm=up, far_arm=out_far, stance=4.4),
        dict(root=(0, 16.0), pitch=-2, head_tilt=0.08, near_foot=(0.5, 5.0, -40), far_foot=(-0.5, 4.6, -45), near_arm=up, far_arm=up_far, stance=3.8),
        dict(root=(0, 12.0), pitch=6, near_foot=(1.0, 2.4, 0), far_foot=(1.0, 2.4, 0), near_arm=out, far_arm=out_far, stance=3.8),
    ]
    d = dict(base)
    d.update(frames[i])
    return d


def rip(i):
    """Office shirt and tie torn off, the usual outfit underneath."""
    flat = dict(body_yaw=66, head_yaw=70, near_foot=(0.4, 2.4, -6), far_foot=(0.4, 2.4, -6))
    frames = [
        # hands to the collar (still the office outfit)
        dict(pitch=6, root=(0, 13.0), head_tilt=-0.06, stance=3.4,
             near_arm=[(0, 23, 6.0), (2.5, 18.5, 8.6), (6.0, 21.5, 3.6)], far_arm=[(0, 23, -6.0), (2.5, 18.5, -8.6), (6.0, 21.5, -3.6)], face='grit'),
        # pulling it open
        dict(pitch=-1, root=(0, 13.4), head_tilt=0.04, stance=4.2, open=0.45, tie_at=(5, 31, 10),
             near_arm=[(0, 23, 6.0), (1.5, 19.0, 10.4), (5.0, 21.5, 8.2)], far_arm=[(0, 23, -6.0), (1.5, 19.0, -10.4), (5.0, 21.5, -8.2)], face='grit'),
        # thrown wide, tie flying off (the pose on the approved sheet)
        dict(pitch=-2.3, root=(0, 13.5), head_tilt=0.10, stance=5.4, open=1.0, tie_at=(2, 40, 17),
             near_arm=[(0, 23, 6.0), (1.0, 19.6, 11.5), (5.2, 22.4, 10.5)], far_arm=[(0, 23, -6.0), (1.0, 19.6, -11.5), (5.2, 22.4, -10.5)]),
        dict(pitch=-3, root=(0, 13.6), head_tilt=0.12, stance=5.4, open=1.15, tie_at=(0, 47, 22),
             near_arm=[(0, 23, 6.0), (0.4, 20.2, 11.8), (4.0, 23.6, 11.6)], far_arm=[(0, 23, -6.0), (0.4, 20.2, -11.8), (4.0, 23.6, -11.6)]),
    ]
    d = dict(flat)
    d.update(frames[i])
    return d


# The dive: Duck in the air. Arms thrown up, legs together, coming straight down.
DIVE = dict(pitch=-5, root=(0, 14.6), head_tilt=-0.12, near_foot=(1.2, 3.0, -72), far_foot=(-1.6, 4.2, -78), face='grit',
            near_arm=[(0.2, 23, 5.9), (-3.0, 27.0, 10.5), (-5.5, 32.0, 11.5)], far_arm=[(0.2, 23, -5.9), (-3.0, 27.0, -10.5), (-5.5, 32.0, -11.5)])

# On a vine: both hands on the knot above and ahead of him, legs trailing on the way down and thrown forward on the way up.
SWING = [
    dict(pitch=-22, root=(0, 13.8), head_tilt=0.10, near_foot=(-7.0, 4.6, -58), far_foot=(-3.5, 3.4, -44),
         near_arm=[(0.2, 23, 5.9), (5.0, 27.0, 9.8), (9.0, 32.0, 8.6)], far_arm=[(0.2, 23, -5.9), (5.0, 27.0, -9.8), (9.0, 32.0, -8.6)]),
    dict(pitch=14, root=(0, 13.8), head_tilt=0.0, near_foot=(9.0, 6.2, 24), far_foot=(6.0, 4.4, 8),
         near_arm=[(0.2, 23, 5.9), (4.0, 27.5, 9.8), (5.5, 33.0, 8.6)], far_arm=[(0.2, 23, -5.9), (4.0, 27.5, -9.8), (5.5, 33.0, -8.6)]),
]


# name -> (frame count, pose function, frame duration in ms, x shift of the figure inside the frame)
ANIMS = {
    'idle': (4, idle, 220, 0),
    'run': (8, run, 70, 0),
    'sprint': (8, sprint, 55, -3),
    'jump': (4, lambda i: JUMP[i], 90, 0),
    'land': (2, lambda i: LAND[i], 70, 0),
    'slide': (5, slide, 80, 6),
    'hit': (2, lambda i: HIT[i], 110, 0),
    'celebrate': (6, celebrate, 95, 0),
    'dive': (1, lambda i: DIVE, 90, 0),
    'swing': (2, lambda i: SWING[i], 90, 0),
}

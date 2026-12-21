import { describe, expect, it } from 'vitest';
import { roadLevel } from '../src/game/roadPlan';
import { Sim } from '../src/game/sim';
import { Traffic, type TrafficDef, speedAt, travelled } from '../src/game/traffic';
import { NO_INPUT, type PlayerInput } from '../src/game/types';
import { ROAD, TUNING as T } from '../src/tuning';

const JUMP: PlayerInput = { ...NO_INPUT, jumpPressed: true, jumpHeld: true };

function run(seconds: number, fn: (first: boolean) => void): void {
  const steps = Math.round(seconds / T.step);
  for (let i = 0; i < steps; i++) fn(i === 0);
}

describe('speed keys', () => {
  const keys = [
    { at: 2, v: 0 },
    { at: 4, v: -60 },
  ];

  it('hold before the first key and after the last, and change evenly between', () => {
    expect(speedAt(keys, 0)).toBe(0);
    expect(speedAt(keys, 3)).toBe(-30);
    expect(speedAt(keys, 9)).toBe(-60);
    expect(speedAt([], 5)).toBe(0);
  });

  it('add up to the distance covered', () => {
    expect(travelled(keys, 2)).toBe(0);
    expect(travelled(keys, 4)).toBeCloseTo(-60, 6);
    expect(travelled(keys, 6)).toBeCloseTo(-180, 6);
    // The same as stepping through it.
    let x = 0;
    for (let t = 0; t < 5; t += 0.001) x += speedAt(keys, t + 0.0005) * 0.001;
    expect(travelled(keys, 5)).toBeCloseTo(x, 2);
  });
});

/** Two coaches nose to tail in the near lane, a car beside them in the far lane, and a rider. */
function smallRoad(over: Partial<TrafficDef> = {}): TrafficDef {
  return {
    road: 226,
    lanes: [[{ at: 0, v: -10 }], [{ at: 0, v: 30 }]],
    vehicles: [
      { kind: 'coach', paint: 'litoral', lane: 0, x: 0 },
      { kind: 'coach', paint: 'expresso', lane: 0, x: 200 },
      { kind: 'hatch', paint: 'white', lane: 1, x: 500 },
      { kind: 'motoboy', paint: 'red', lane: 0.5, x: 900, keys: [{ at: 0, v: 40 }] },
    ],
    pace: 50,
    roadSpeed: 480,
    start: 0,
    finish: 2,
    checkpoints: [{ vehicle: 1, at: 2 }],
    route: [{ vehicle: 1 }, { vehicle: 2 }],
    ...over,
  };
}

describe('traffic', () => {
  it('is where the clock says, whatever happened before', () => {
    const a = new Traffic(smallRoad());
    const b = new Traffic(smallRoad());
    for (let t = 0; t <= 7; t += T.step) a.set(t);
    a.set(3);
    b.set(3);
    expect(a.vehicles.map((v) => v.x)).toEqual(b.vehicles.map((v) => v.x));
    expect(a.vehicles[0]!.x).toBeCloseTo(-30, 6);
    expect(a.vehicles[2]!.x).toBeCloseTo(590, 6);
    expect(a.vehicles[3]!.x).toBeCloseTo(1020, 6);
  });

  it('puts the far lane higher, and its roofs with it', () => {
    const t = new Traffic(smallRoad());
    const [near, far] = [t.vehicles[0]!, t.vehicles[2]!];
    expect(near.solids[0]!.y).toBe(226 - near.kind.decks[0]!.top);
    expect(far.solids[0]!.y).toBe(226 - ROAD.farLane - far.kind.decks[0]!.top);
    expect(far.solids[0]!.lane).toBe(1);
  });

  it('lights the brakes before a vehicle slows, and while it does', () => {
    const def = smallRoad();
    def.vehicles[1]!.keys = [
      { at: 3, v: 0 },
      { at: 4, v: -60 },
    ];
    const t = new Traffic(def);
    const braking = (at: number): boolean => {
      t.set(at);
      return t.vehicles[1]!.braking;
    };
    expect(braking(2)).toBe(false);
    expect(braking(3 - ROAD.brakeWarning + 0.1)).toBe(true);
    expect(braking(3.5)).toBe(true);
    expect(braking(5)).toBe(false);
  });
});

describe('a phase on the road', () => {
  const sim = (over: Partial<TrafficDef> = {}): Sim => new Sim(roadLevel('test', smallRoad(over)));
  const steps = (s: Sim, seconds: number, input: PlayerInput = NO_INPUT): void => run(seconds, () => void s.step(input, T.step));

  it('starts him on the first vehicle, running along its roof', () => {
    const s = sim();
    expect(s.standingOn()?.index).toBe(0);
    const before = s.player.x - s.traffic!.vehicles[0]!.x;
    steps(s, 0.5);
    expect(s.player.x - s.traffic!.vehicles[0]!.x - before).toBeCloseTo(T.runSpeed * 0.5, 0);
    expect(s.player.x - s.viewX).toBeCloseTo(ROAD.cameraLead, 3);
  });

  it('costs a life to fall on the road, and puts him back with the traffic rewound', () => {
    const s = sim({ vehicles: smallRoad().vehicles.slice(0, 1), finish: -1, checkpoints: [], route: [] });
    const events: string[] = [];
    run(4, () => void events.push(...s.step(NO_INPUT, T.step).map((e) => e.type)));
    expect(events).toContain('fall');
    expect(events).toContain('respawn');
    expect(s.lives).toBe(T.startLives - 1);
    expect(s.standingOn()?.index).toBe(0);
    expect(s.clock).toBeLessThan(1.5); // back to the start, not four seconds on
  });

  it('saves his place on a checkpoint vehicle, at the moment it keeps', () => {
    const s = sim();
    // Run the first coach to its end and jump to the second.
    const events: string[] = [];
    run(6, () => {
      const edge = s.standingOn()?.index === 0 && s.traffic!.solids[0]!.x + s.traffic!.solids[0]!.w - s.player.x < 12;
      events.push(...s.step(edge ? JUMP : { ...NO_INPUT, jumpHeld: true }, T.step).map((e) => e.type));
    });
    expect(events).toContain('checkpoint');
    expect(s.checkpoint).toBe(0);
    // Off the end of the second coach, on to the road: he comes back on the second coach at second 2.
    expect(events).toContain('respawn');
    expect(s.standingOn()?.index ?? 1).toBe(1);
  });

  it('leaves him behind on a vehicle that falls back faster than he runs', () => {
    const def = smallRoad({ pace: 60 });
    def.vehicles[0]!.keys = [{ at: 0, v: -150 }];
    const s = new Sim(roadLevel('test', def));
    const events: string[] = [];
    let lostAt: number | undefined;
    run(3, () => {
      const got = s.step(NO_INPUT, T.step).map((e) => e.type);
      if (got.includes('fall') && lostAt === undefined) lostAt = s.player.x - s.viewX;
      events.push(...got);
    });
    // He was still on the roof: it is the view that left him.
    expect(events).toContain('fall');
    expect(lostAt).toBeLessThan(0);
  });

  it('lets a rider put up with him only for a moment', () => {
    const s = sim();
    const rider = s.traffic!.vehicles[3]!;
    s.traffic!.touch(rider);
    steps(s, 0.2);
    expect(rider.gone).toBe(false);
    const before = rider.v;
    steps(s, 0.4);
    // He is not something to stand on any more, and he does not vanish: he speeds off ahead.
    expect(rider.gone).toBe(true);
    expect(rider.solids[0]!.y).toBeGreaterThan(1000);
    expect(rider.v).toBeGreaterThan(before + 50);
    steps(s, 1);
    expect(rider.x - s.viewX).toBeGreaterThan(240);
  });

  it('can be played ahead on a copy without the original noticing', () => {
    const s = sim();
    steps(s, 0.5);
    const x = s.player.x;
    const copy = s.fork();
    steps(copy, 1, JUMP);
    expect(s.player.x).toBe(x);
    expect(s.clock).toBeCloseTo(0.5, 2);
    expect(copy.clock).toBeCloseTo(1.5, 2);
    expect(s.traffic!.vehicles[2]!.x).not.toBe(copy.traffic!.vehicles[2]!.x);
  });
});

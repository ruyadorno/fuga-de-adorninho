import { describe, expect, it } from 'vitest';
import type { Level } from '../src/game/level';
import { type PlayerState, createPlayer, poseOf, stepPlayer } from '../src/game/player';
import { Sim, type SimEvent } from '../src/game/sim';
import { NO_INPUT, type PlayerInput, type Solid } from '../src/game/types';
import { createVine, vineAngle, vineKnot } from '../src/game/vine';
import { parseWay } from '../src/game/wayBot';
import { GROUND_Y, floor } from '../src/levels/testTrack';
import { JUNGLE, TUNING as T } from '../src/tuning';

const DT = T.step;
const GROUND: Solid = { x: -1000, y: 200, w: 100000, h: 100 };

/** Steps him over the solids, pressing what `input` says at each moment. Returns the events and how high he got. */
function run(p: PlayerState, seconds: number, solids: Solid[], input: (time: number, p: PlayerState) => Partial<PlayerInput>): { events: string[]; top: number } {
  const events: string[] = [];
  let top = p.y;
  for (let time = 0; time < seconds; time += DT) {
    events.push(...stepPlayer(p, { ...NO_INPUT, ...input(time, p) }, DT, solids));
    top = Math.min(top, p.y);
  }
  return { events, top };
}

/** A jump from the ground that turns into a dive once he is `after` seconds into it. */
const jumpThenDive = (after: number) => (time: number) => ({ jumpPressed: time === 0, jumpHeld: time < after, duckPressed: Math.abs(time - after) < DT / 2, duckHeld: time >= after });

describe('the dive', () => {
  it('has a pose of its own, and lands sooner than the jump would have', () => {
    const plain = createPlayer(0, 200);
    const dived = createPlayer(0, 200);
    let seen = false;
    let plainLands = 0;
    let divedLands = 0;
    for (let time = 0; time < 1.2; time += DT) {
      const a = stepPlayer(plain, { ...NO_INPUT, jumpPressed: time === 0, jumpHeld: true }, DT, [GROUND]);
      const b = stepPlayer(dived, { ...NO_INPUT, ...jumpThenDive(0.3)(time) }, DT, [GROUND]);
      if (poseOf(dived) === 'dive') seen = true;
      if (a.includes('land')) plainLands ||= time;
      if (b.includes('land')) divedLands ||= time;
    }
    expect(seen).toBe(true);
    expect(divedLands).toBeGreaterThan(0);
    expect(divedLands).toBeLessThan(plainLands - 0.15);
  });
});

describe('a hammock', () => {
  const hammock: Solid = { x: 60, y: 188, w: 42, h: 12, oneWay: true, hammock: true };

  /** How high above the hammock it throws him when he falls on it from a jump. `said` gets what the fall said. */
  function thrown(dive: boolean, said: string[] = []): number {
    const p = createPlayer(30, 200);
    let after = Infinity;
    let top = Infinity;
    for (let time = 0; time < 2.4; time += DT) {
      const diving = dive && time >= 0.3 && after === Infinity;
      const events = stepPlayer(p, { ...NO_INPUT, jumpPressed: time === 0, jumpHeld: time < 0.3, duckPressed: dive && Math.abs(time - 0.3) < DT / 2, duckHeld: diving }, DT, [GROUND, hammock]);
      if (events.includes('bounce')) after = time;
      said.push(...events);
      if (time > after) top = Math.min(top, p.y);
    }
    return hammock.y - top;
  }

  it('throws him as high as a jump', () => {
    expect(thrown(false)).toBeCloseTo(T.jumpHeight * JUNGLE.hammockBounce, -1);
  });

  it('throws him half as high again when he dives into it', () => {
    expect(thrown(true)).toBeCloseTo(T.jumpHeight * JUNGLE.hammockDive, -1);
    expect(thrown(true)).toBeGreaterThan(thrown(false) + 20);
  });

  it('says so, for the album, only when he dived into it', () => {
    const plain: string[] = [];
    const dived: string[] = [];
    thrown(false, plain);
    thrown(true, dived);
    expect(plain).toContain('bounce');
    expect(plain).not.toContain('spring');
    expect(dived.filter((e) => e === 'spring')).toHaveLength(1);
  });
});

describe('a rotten bough', () => {
  const bough = (): Solid => ({ x: 40, y: 156, w: 64, h: 8, oneWay: true, rotten: true });

  it('holds him when he lands on it from a jump', () => {
    const s = bough();
    const p = createPlayer(20, 200);
    const { events } = run(p, 0.9, [GROUND, s], (time) => ({ jumpPressed: time === 0, jumpHeld: true }));
    expect(events).not.toContain('break');
    expect(s.gone).toBeFalsy();
    expect(p.grounded).toBe(true);
    expect(p.y).toBeCloseTo(s.y);
  });

  it('breaks under a dive, and he goes on down to the ground', () => {
    const s = bough();
    const p = createPlayer(20, 200);
    const { events } = run(p, 1, [GROUND, s], jumpThenDive(0.4));
    expect(events).toContain('break');
    expect(s.gone).toBe(true);
    expect(p.y).toBeCloseTo(200);
  });
});

function trail(overrides: Partial<Level> = {}): Level {
  return {
    id: 't',
    width: 2000,
    height: 240,
    spawn: { x: 20, y: GROUND_Y },
    solids: floor([[-64, 2000]]),
    hazards: [],
    pickups: [],
    checkpoints: [],
    finishX: 1500,
    parTime: 30,
    marks: {},
    scenery: [],
    ...overrides,
  };
}

describe('a caiman', () => {
  it('goes under a moment after he lands on it, and comes back up', () => {
    // A long one lying on the ground, so he is still on it when it goes and has somewhere to drop to.
    const level = trail({ solids: [...floor([[-64, 2000]]), { x: 60, y: GROUND_Y - 8, w: 400, h: 8, oneWay: true, sinks: true }] });
    const sim = new Sim(level);
    const caiman = sim.solids.find((s) => s.sinks)!;
    expect(caiman).not.toBe(level.solids[1]); // the phase keeps its own copy: the level stays as written
    let landed = -1;
    let sank = -1;
    let back = -1;
    for (let time = 0; time < 5; time += DT) {
      const before = caiman.gone;
      sim.step({ ...NO_INPUT, jumpPressed: sim.player.x >= 40 && sim.player.x < 41 && sim.player.grounded, jumpHeld: false }, DT);
      if (landed < 0 && caiman.since !== undefined) landed = sim.clock;
      if (sank < 0 && caiman.gone) sank = sim.clock;
      if (back < 0 && before && !caiman.gone) back = sim.clock;
    }
    expect(landed).toBeGreaterThan(0);
    expect(sank - landed).toBeCloseTo(JUNGLE.caimanHold, 1);
    expect(back - sank).toBeCloseTo(JUNGLE.caimanUnder, 1);
  });
});

describe('a vine', () => {
  // Hung low enough for a jump from the ground to reach its knot.
  const vine = { x: 200, y: GROUND_Y - 145, length: 100 };
  const level = (): Level => trail({ vines: [vine] });

  it('waits hooked back toward him, then swings the same way whenever he takes it', () => {
    const v = createVine(vine);
    expect((vineAngle(v, 3) * 180) / Math.PI).toBeCloseTo(-JUNGLE.vineSwing);
    v.takenAt = 3;
    expect((vineAngle(v, 3 + JUNGLE.vinePeriod / 2) * 180) / Math.PI).toBeCloseTo(JUNGLE.vineSwing);
    expect(vineKnot(v, 3 + JUNGLE.vinePeriod / 4).x).toBeCloseTo(vine.x);
  });

  /** Runs him at the vine with a jump that reaches its knot, then presses `act` once it swings forward. */
  function swing(act: 'jump' | 'duck' | 'none'): { sim: Sim; events: SimEvent[]; poses: Set<string>; thrown: { vx: number; vy: number } } {
    const sim = new Sim(level());
    const knot = vineKnot(sim.vines[0]!, 0);
    const jumpAt = knot.x - 22;
    const thrown = { vx: 0, vy: 0 };
    const events: SimEvent[] = [];
    const poses = new Set<string>();
    let pressed = false;
    let done = false;
    for (let time = 0; time < 6 && sim.status === 'running'; time += DT) {
      const p = sim.player;
      const jump = !pressed && p.x >= jumpAt;
      if (jump) pressed = true;
      const forward = p.vine >= 0 && vineAngle(sim.vines[0]!, sim.clock) > 0.35;
      const go = forward && !done && act !== 'none';
      if (go) done = true;
      const now = sim.step({ ...NO_INPUT, jumpPressed: jump || (go && act === 'jump'), jumpHeld: pressed && p.vine < 0 && !done, duckPressed: go && act === 'duck' }, DT);
      if (now.some((e) => e.type === 'release')) Object.assign(thrown, { vx: sim.player.vx, vy: sim.player.vy });
      events.push(...now);
      poses.add(poseOf(sim.player));
    }
    return { sim, events, poses, thrown };
  }

  it('takes him when he touches the knot in the air, and carries him', () => {
    const { sim, events, poses } = swing('none');
    expect(events.filter((e) => e.type === 'grab')).toHaveLength(1);
    expect(poses.has('swing')).toBe(true);
    expect(sim.player.vine).toBe(0);
    expect(events.some((e) => e.type === 'release')).toBe(false);
  });

  it('lets go on Jump and throws him forward and up', () => {
    const { sim, events, thrown } = swing('jump');
    expect(events.filter((e) => e.type === 'release')).toHaveLength(1);
    expect(sim.player.vine).toBe(-1);
    // Let go in the forward half of the swing, he leaves faster than he runs, and rising.
    expect(thrown.vx).toBeGreaterThan(T.runSpeed);
    expect(thrown.vy).toBeLessThan(0);
    // And the vine is not taken twice.
    expect(events.filter((e) => e.type === 'grab')).toHaveLength(1);
  });

  it('drops him straight down on Duck', () => {
    const { events, thrown } = swing('duck');
    const types = events.map((e) => e.type);
    expect(types).toContain('release');
    expect(types).toContain('drop');
    expect(thrown.vx).toBe(0);
    expect(thrown.vy).toBe(T.fastFallSpeed);
  });

  it('is waiting again after he loses a life', () => {
    const sim = new Sim(trail({ solids: [...floor([[-64, 225]]), ...floor([[420, 2000]])], vines: [vine], checkpoints: [30] }));
    const knot = vineKnot(sim.vines[0]!, 0);
    let pressed = false;
    let fell = false;
    for (let time = 0; time < 8 && !fell; time += DT) {
      const jump = !pressed && sim.player.x >= knot.x - 22;
      if (jump) pressed = true;
      // He takes the vine and drops off it into the river.
      const drop = sim.player.vine >= 0 && vineAngle(sim.vines[0]!, sim.clock) > 0.5;
      for (const e of sim.step({ ...NO_INPUT, jumpPressed: jump, jumpHeld: pressed && sim.player.vine < 0, duckPressed: drop }, DT)) if (e.type === 'fall') fell = true;
    }
    expect(fell).toBe(true);
    for (let time = 0; time < 3 && sim.status !== 'running'; time += DT) sim.step(NO_INPUT, DT);
    expect(sim.status).toBe('running');
    expect(sim.vines[0]!.takenAt).toBe(-1);
    expect(sim.player.vine).toBe(-1);
  });
});

describe('the way through a forest phase', () => {
  it('reads presses by place, and by the angle of the vine', () => {
    expect(parseWay('130:hop 462:duck 500:up v22:go')).toEqual([
      { x: 130, act: 'hop' },
      { x: 462, act: 'duck' },
      { x: 500, act: 'up' },
      { angle: 22, act: 'go' },
    ]);
    expect(() => parseWay('130:fly')).toThrow();
  });
});

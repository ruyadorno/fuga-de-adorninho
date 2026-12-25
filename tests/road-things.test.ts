import { describe, expect, it } from 'vitest';
import { Dodger, nextOnRoute } from '../src/game/bot';
import type { HazardDef } from '../src/game/level';
import { roadLevel } from '../src/game/roadPlan';
import '../src/game/roadThings';
import { Sim } from '../src/game/sim';
import { Traffic, type TrafficDef, type VehicleDef } from '../src/game/traffic';
import { NO_INPUT, type PlayerInput } from '../src/game/types';
import { ROAD, TUNING as T } from '../src/tuning';

const DUCK: PlayerInput = { ...NO_INPUT, duckHeld: true };

/** A road with nothing moving against anything else, so only the things on it matter. */
function road(vehicles: VehicleDef[], over: Partial<TrafficDef> = {}): TrafficDef {
  return { road: 226, lanes: [[], []], vehicles, pace: 50, roadSpeed: 480, start: 0, finish: -1, checkpoints: [], route: [], ...over };
}

const COACH: VehicleDef = { kind: 'coach', paint: 'litoral', lane: 0, x: 0 };

function thing(kind: string, props: Record<string, number | string>, x = 0): HazardDef {
  return { kind, x, y: 0, props };
}

/** Plays for a while and says what happened. `input` may be one input or a player. */
function play(sim: Sim, seconds: number, input: PlayerInput | ((sim: Sim) => PlayerInput) = NO_INPUT): string[] {
  const events: string[] = [];
  for (let t = 0; t < seconds && sim.status === 'running'; t += T.step) {
    events.push(...sim.step(typeof input === 'function' ? input(sim) : input, T.step).map((e) => e.type));
  }
  return events;
}

describe('what flies along a roof', () => {
  const owl = [thing('owl', { on: 0, dx: 120, top: 80, at: 0 })];

  it('is where the clock says, like the traffic', () => {
    const a = new Sim(roadLevel('t', road([COACH]), [], 60, owl));
    const b = new Sim(roadLevel('t', road([COACH]), [], 60, owl));
    play(a, 0.5, DUCK);
    play(b, 0.5);
    expect(a.hazards[0]!.x).toBeCloseTo(b.hazards[0]!.x, 6);
    expect(a.hazards[0]!.x - a.traffic!.vehicles[0]!.x).toBeLessThan(120);
  });

  it('an owl knocks him if he stands, and goes over him if he slides', () => {
    expect(play(new Sim(roadLevel('t', road([COACH]), [], 60, owl)), 1.2)).toContain('hit');
    expect(play(new Sim(roadLevel('t', road([COACH]), [], 60, owl)), 1.2, DUCK)).not.toContain('hit');
  });

  it('bats never come lower than a slide', () => {
    const bats = [0, 1.3, 2.6, 3.9, 5.2].map((phase, i) => thing('bat', { on: 0, dx: 110 + i * 24, top: 80, at: 0, phase }));
    expect(play(new Sim(roadLevel('t', road([COACH]), [], 60, bats)), 1.3, DUCK)).not.toContain('hit');
    expect(play(new Sim(roadLevel('t', road([COACH]), [], 60, bats)), 1.3)).toContain('hit');
  });

  it('is not there before its moment, or after its time', () => {
    const late = new Sim(roadLevel('t', road([COACH]), [], 60, [thing('tyre', { on: 0, dx: 60, top: 80, at: 5 })]));
    expect(play(late, 1)).not.toContain('hit');
    expect(late.hazards[0]!.data.live).toBe(0);
  });
});

describe('the one who plays the road for the tests', () => {
  const dodging = (hazards: HazardDef[], seconds: number): string[] => {
    const dodger = new Dodger();
    return play(new Sim(roadLevel('t', road([COACH]), [], 60, hazards)), seconds, (sim) => dodger.decide(sim, T.step));
  };

  it('slides under an owl and jumps a tyre, and stays on the roof', () => {
    expect(dodging([thing('owl', { on: 0, dx: 120, top: 80, at: 0 })], 1.2)).not.toContain('hit');
    const tyre = dodging([thing('tyre', { on: 0, dx: 100, top: 80, at: 0 })], 1.2);
    expect(tyre).toContain('jump');
    expect(tyre).not.toContain('hit');
    expect(tyre).not.toContain('fall');
  });

  it('answers a can and then an owl on one roof', () => {
    const both = dodging([thing('can', { on: 0, dx: 90, top: 80, at: 0 }), thing('owl', { on: 0, dx: 190, top: 80, at: 0 })], 1.4);
    expect(both).not.toContain('hit');
  });

  it('knows which landing on a roof it has made, by the clock', () => {
    const route = [{ vehicle: 1, at: 2 }, { vehicle: 1, deck: 0, at: 3 }, { vehicle: 2, at: 4 }];
    expect(nextOnRoute(route, 1, 0, 2.05)).toBe(route[1]);
    expect(nextOnRoute(route, 1, 0, 3.02)).toBe(route[2]);
  });
});

describe('a mattress on a roof', () => {
  it('throws him higher than he can jump', () => {
    const def = road([COACH, { kind: 'kombi+mattress', paint: 'blue', lane: 0, x: 190 }]);
    const sim = new Sim(roadLevel('t', def));
    const mattress = sim.traffic!.vehicles[1]!.solids[0]!;
    let pressed = false;
    let highest = Infinity;
    const events = play(sim, 4, (s) => {
      const edge = !pressed && s.standingOn()?.index === 0 && s.player.x > 152;
      if (edge) pressed = true;
      if (pressed) highest = Math.min(highest, s.player.y);
      return { ...NO_INPUT, jumpPressed: edge, jumpHeld: edge };
    });
    expect(events).toContain('bounce');
    expect(mattress.y - highest).toBeGreaterThan(T.jumpHeight + 6);
  });

  it('throws him higher still when he dives into it, and never out of the view', () => {
    const peak = (dive: boolean): number => {
      const sim = new Sim(roadLevel('t', road([COACH, { kind: 'kombi+mattress', paint: 'blue', lane: 1, x: 172 }])));
      const mattress = sim.traffic!.vehicles[1]!.solids[0]!;
      let pressed = false;
      let dived = false;
      let thrown = false;
      let highest = Infinity;
      for (let t = 0; t < 4 && sim.status === 'running'; t += T.step) {
        const edge = !pressed && sim.standingOn()?.index === 0 && sim.player.x > 152;
        if (edge) pressed = true;
        const duck = dive && pressed && !dived && !thrown && sim.player.x > mattress.x + 4;
        if (duck) dived = true;
        if (sim.step({ ...NO_INPUT, jumpPressed: edge, jumpHeld: edge, duckPressed: duck }, T.step).some((e) => e.type === 'bounce')) thrown = true;
        if (thrown) highest = Math.min(highest, sim.player.y);
      }
      expect(thrown).toBe(true);
      expect(highest - T.standHeight).toBeGreaterThan(0);
      return mattress.y - highest;
    };
    expect(peak(true)).toBeGreaterThan(peak(false) + 20);
  });
});

describe('a vehicle that leaves at an exit', () => {
  const def = road([{ ...COACH, exit: 3 }]);

  it('indicates first, then slides off toward the verge and is gone', () => {
    const t = new Traffic(def);
    t.set(3 - ROAD.exitWarning - 0.1);
    expect(t.vehicles[0]!.indicator).toBe(false);
    t.set(3 - ROAD.exitWarning + 0.1);
    expect(t.vehicles[0]!.indicator).toBe(true);
    expect(t.vehicles[0]!.drop).toBe(0);
    t.set(3 + ROAD.exitTime / 2);
    expect(t.vehicles[0]!.drop).toBeGreaterThan(0);
    expect(t.vehicles[0]!.away).toBe(false);
    t.set(3 + ROAD.exitTime + 0.1);
    expect(t.vehicles[0]!.away).toBe(true);
  });

  it('takes whoever stays on it off the road', () => {
    const sim = new Sim(roadLevel('t', road([{ ...COACH, exit: 0.3 }])));
    expect(play(sim, 3)).toContain('fall');
  });
});

describe('what crosses the whole road', () => {
  const bridge = (x: number): HazardDef[] => [thing('bridge', { at: 1 }, x)];
  const HATCH: VehicleDef = { kind: 'hatch', paint: 'red', lane: 0, x: 0 };

  it('is announced before it arrives', () => {
    const sim = new Sim(roadLevel('t', road([COACH]), [], 60, bridge(60)));
    play(sim, 1 - ROAD.landWarning / 2);
    expect(sim.hazards[0]!.data.warn).toBeGreaterThan(0);
    expect(sim.hazards[0]!.data.warn).toBeLessThan(1);
  });

  it('a footbridge is at lorry height: he slides under it on a coach, and stands under it on a car', () => {
    const on = (v: VehicleDef, input: PlayerInput): string[] => {
      const sim = new Sim(roadLevel('t', road([v]), [], 60, []));
      // It crosses where he will be at that moment.
      const there = sim.fork();
      play(there, 1, input);
      const real = new Sim(roadLevel('t', road([v]), [], 60, bridge(there.player.x)));
      return play(real, 1.2, input);
    };
    expect(on(COACH, NO_INPUT)).toContain('hit');
    expect(on(COACH, DUCK)).not.toContain('hit');
    expect(on({ ...HATCH, kind: 'coach', paint: 'serra-mar', lane: 1 }, DUCK)).not.toContain('hit');
  });

  it('a sign is only there to be read', () => {
    const sim = new Sim(roadLevel('t', road([COACH]), [], 60, [thing('sign', { at: 0.5, text: 'saida' }, 40)]));
    expect(play(sim, 1.2)).not.toContain('hit');
  });
});

describe('the lapwing', () => {
  it('hangs over its spot, comes down on it, sits and leaves', () => {
    const sim = new Sim(roadLevel('t', road([COACH]), [], 60, [thing('quero', { on: 0, dx: 400, top: 80, at: 0.2 })]));
    const stage = (): number => sim.hazards[0]!.data.stage ?? 0;
    const seen: number[] = [];
    play(sim, 1.5, () => {
      if (seen.at(-1) !== stage()) seen.push(stage());
      return NO_INPUT;
    });
    expect(seen.slice(0, 3)).toEqual([0, 1, 2]);
    // Hovering it hurts nobody: only the dive and the spot it sits on do.
    const kind = sim.hazards[0]!.kind;
    const hover = new Sim(roadLevel('t', road([COACH]), [], 60, [thing('quero', { on: 0, dx: 400, top: 80, at: 0 })]));
    play(hover, ROAD.queroHover / 2);
    expect(kind.hurt(hover.hazards[0]!)).toEqual([]);
    play(hover, ROAD.queroHover / 2 + ROAD.queroDive + 0.1);
    expect(kind.hurt(hover.hazards[0]!).length).toBe(1);
  });
});

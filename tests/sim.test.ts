import { describe, expect, it } from 'vitest';
import { botRun } from '../src/game/bot';
import type { Level } from '../src/game/level';
import { Sim, type SimEvent, lifeBonus } from '../src/game/sim';
import { NO_INPUT } from '../src/game/types';
import { GROUND_Y, buildTestTrack, floor } from '../src/levels/testTrack';
import { TUNING as T } from '../src/tuning';

function tiny(overrides: Partial<Level> = {}): Level {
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

function runIdle(sim: Sim, seconds: number): SimEvent[] {
  const events: SimEvent[] = [];
  for (let time = 0; time < seconds; time += T.step) events.push(...sim.step(NO_INPUT, T.step));
  return events;
}

describe('a phase', () => {
  it('costs a life to run into an obstacle, then gives blinking safety', () => {
    const sim = new Sim(tiny({ hazards: [{ kind: 'box', x: 100, y: GROUND_Y }, { kind: 'box', x: 130, y: GROUND_Y }] }));
    const events = runIdle(sim, 2);
    expect(events.filter((e) => e.type === 'hit')).toHaveLength(1); // the second box is inside the safety window
    expect(sim.lives).toBe(T.startLives - 1);
  });

  it('ends the game when the lives run out', () => {
    const hazards = Array.from({ length: T.startLives }, (_, i) => ({ kind: 'box', x: 100 + i * 200, y: GROUND_Y }));
    const sim = new Sim(tiny({ hazards }));
    const events = runIdle(sim, 12);
    expect(sim.status).toBe('over');
    expect(events.at(-1)?.type).toBe('over');
  });

  it('restarts from the last checkpoint after a fall', () => {
    const level = tiny({ solids: floor([[-64, 400], [440, 2000]]), checkpoints: [200] });
    const sim = new Sim(level);
    const events = runIdle(sim, 6);
    expect(events.some((e) => e.type === 'checkpoint')).toBe(true);
    expect(events.some((e) => e.type === 'fall')).toBe(true);
    const respawn = events.find((e) => e.type === 'respawn');
    expect(respawn && 'x' in respawn && respawn.x).toBe(200);
    expect(sim.lives).toBeLessThan(T.startLives);
  });

  it('counts pão de queijo as coins and score', () => {
    const sim = new Sim(tiny({ pickups: [{ kind: 'pao', x: 60, y: GROUND_Y - 14 }, { kind: 'pao', x: 76, y: GROUND_Y - 14 }] }));
    runIdle(sim, 1);
    expect(sim.coins).toBe(2);
    expect(sim.score).toBeGreaterThanOrEqual(2 * T.scorePao);
  });

  it('gives one extra life for every hibiscus in the phase', () => {
    const pickups = [60, 90, 120].map((x) => ({ kind: 'hibiscus' as const, x, y: GROUND_Y - 14 }));
    const sim = new Sim(tiny({ pickups }));
    const events = runIdle(sim, 2);
    expect(events.filter((e) => e.type === 'extraLife')).toHaveLength(1);
    expect(sim.lives).toBe(T.startLives + 1);
    expect(sim.result().allHibiscus).toBe(true);
  });

  it('gives back flowers picked after the checkpoint when he falls, and keeps earlier ones', () => {
    const level = tiny({
      solids: floor([[-64, 400], [440, 2000]]),
      checkpoints: [200],
      pickups: [
        { kind: 'hibiscus', x: 100, y: GROUND_Y - 14 }, // before the checkpoint
        { kind: 'hibiscus', x: 300, y: GROUND_Y - 14 }, // after it
        { kind: 'hibiscus', x: 900, y: GROUND_Y - 14 },
      ],
    });
    const sim = new Sim(level);
    const events: SimEvent[] = [];
    while (!events.some((e) => e.type === 'respawn')) events.push(...sim.step(NO_INPUT, T.step));
    expect(sim.hibiscus).toBe(1);
    expect(sim.pickups[0]!.taken).toBe(true);
    expect(sim.pickups[1]!.taken).toBe(false);
  });

  it('clears at the finish with time and life bonuses', () => {
    const sim = new Sim(tiny({ finishX: 300, parTime: 10 }));
    runIdle(sim, 5);
    expect(sim.status).toBe('clear');
    const r = sim.result();
    expect(r.timeBonus).toBeGreaterThan(0);
    expect(r.lifeBonus).toBe(lifeBonus(T.startLives));
    expect(r.total).toBe(r.score + r.timeBonus + r.lifeBonus);
  });

  it('pays far more for a phase ended with every life than with one', () => {
    expect(lifeBonus(0)).toBe(0);
    expect(lifeBonus(1)).toBe(T.scoreLifeBonus);
    expect(lifeBonus(5)).toBeGreaterThanOrEqual(10 * lifeBonus(1));
    for (let n = 1; n < T.lifeBonusMost; n++) expect(lifeBonus(n + 1) - lifeBonus(n)).toBeGreaterThan(lifeBonus(n) - lifeBonus(n - 1));
  });

  it('pays nothing more for the lives piled up beyond ten', () => {
    expect(T.lifeBonusMost).toBe(10);
    expect(lifeBonus(5)).toBe(15 * T.scoreLifeBonus);
    expect(lifeBonus(10)).toBe(55 * T.scoreLifeBonus);
    for (const n of [11, 14, 28]) expect(lifeBonus(n)).toBe(lifeBonus(10));
  });

  it('pays a hibiscus once, however often a fall gives it back', () => {
    const level = tiny({
      solids: floor([[-64, 400], [440, 2000]]),
      checkpoints: [200],
      pickups: [{ kind: 'hibiscus', x: 300, y: GROUND_Y - 14 }],
    });
    const sim = new Sim(level);
    const taken: number[] = [];
    let before = 0;
    while (sim.status !== 'over') {
      for (const e of sim.step(NO_INPUT, T.step)) if (e.type === 'pickup') taken.push(sim.score - before);
      before = sim.score;
    }
    expect(taken.length).toBeGreaterThan(2);
    expect(taken[0]).toBeGreaterThanOrEqual(T.scoreHibiscus);
    for (const again of taken.slice(1)) expect(again).toBeLessThan(T.scorePerTile * 2);
  });

  it('pays for new ground in a phase, and not in a fight', () => {
    const phase = new Sim(tiny());
    const fight = new Sim(tiny({ fight: true }));
    runIdle(phase, 3);
    runIdle(fight, 3);
    expect(phase.score).toBeGreaterThan(0);
    expect(fight.score).toBe(0);
  });

  it('starts obstacles over after a fall, but not what a fight moves by hand or has thrown', () => {
    const sim = new Sim(tiny({ solids: floor([[-64, 400], [440, 2000]]), hazards: [{ kind: 'box', x: 900, y: GROUND_Y }] }));
    const plain = sim.hazards[0]!;
    const kept = sim.addHazard({ kind: 'box', x: 1000, y: GROUND_Y }, 'keep');
    const thrown = sim.addHazard({ kind: 'box', x: 1100, y: GROUND_Y }, 'drop');
    while (!sim.step(NO_INPUT, T.step).some((e) => e.type === 'respawn'));
    expect(sim.hazards).toHaveLength(2);
    expect(sim.hazards).not.toContain(plain);
    expect(sim.hazards).toContain(kept);
    expect(sim.hazards).not.toContain(thrown);
  });
});

describe('a game continued after a game over', () => {
  const level = tiny({
    checkpoints: [200, 700],
    pickups: [
      { kind: 'hibiscus', x: 100, y: GROUND_Y - 14 },
      { kind: 'hibiscus', x: 500, y: GROUND_Y - 14 },
      { kind: 'hibiscus', x: 900, y: GROUND_Y - 14 },
    ],
    hazards: [{ kind: 'box', x: 760, y: GROUND_Y }],
  });

  it('starts at the last checkpoint with the score at zero and the flowers found before it', () => {
    const first = new Sim(level, { lives: 1 });
    const events = runIdle(first, 9);
    expect(events.some((e) => e.type === 'over')).toBe(true);
    expect(first.checkpoint).toBe(1);
    expect(first.flowersKept()).toEqual([0, 1]);

    const again = new Sim(level, { checkpoint: first.checkpoint, flowers: first.flowersKept() });
    expect(again.player.x).toBe(700);
    expect(again.score).toBe(0);
    expect(again.lives).toBe(T.startLives);
    expect(again.hibiscus).toBe(2);
    expect(again.player.invulnerable).toBeGreaterThan(0);
    // Par for the road already covered is on the clock, so no time bonus is handed out for it.
    expect(again.time).toBeCloseTo((level.parTime * (700 - level.spawn.x)) / (level.finishX - level.spawn.x));
  });

  it('still gives the extra life when the last flower is found after continuing', () => {
    const again = new Sim(level, { checkpoint: 1, flowers: [0, 1], lives: 9 });
    const events = runIdle(again, 4);
    expect(events.filter((e) => e.type === 'extraLife')).toHaveLength(1);
    expect(again.hibiscus).toBe(3);
  });

  it('starts from the beginning when no checkpoint was reached', () => {
    const again = new Sim(level, { checkpoint: -1 });
    expect(again.player.x).toBe(level.spawn.x);
    expect(again.time).toBe(0);
  });
});

describe('the grey-box test track', () => {
  it('can be finished without losing a life', () => {
    const sim = botRun(new Sim(buildTestTrack()));
    expect(sim.status).toBe('clear');
    expect(sim.lives).toBeGreaterThanOrEqual(T.startLives);
  });

  it('takes about half a minute', () => {
    const sim = botRun(new Sim(buildTestTrack()));
    expect(sim.time).toBeGreaterThan(20);
    expect(sim.time).toBeLessThan(40);
  });

  it('has a gap that a jump at base speed cannot clear', () => {
    const level = buildTestTrack();
    const sim = new Sim(level);
    // Run and jump at the very edge of the wide gap without sprinting.
    sim.player.x = 2300;
    let fell = false;
    for (let time = 0; time < 4 && !fell; time += T.step) {
      const atEdge = sim.player.x >= 2352 && sim.player.grounded;
      fell = sim.step({ ...NO_INPUT, jumpPressed: atEdge, jumpHeld: true }, T.step).some((e) => e.type === 'fall');
    }
    expect(fell).toBe(true);
  });
});

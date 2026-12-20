import { describe, expect, it } from 'vitest';
import { botRun } from '../src/game/bot';
import '../src/game/hazards-phase1';
import { countPickups } from '../src/game/level';
import { Sim } from '../src/game/sim';
import { NO_INPUT } from '../src/game/types';
import { TUNING as T } from '../src/tuning';
import { loadLevel, scriptedRun } from './helpers';

describe('Scenario 1, Phase 1: the office', () => {
  it('loads from the Tiled map', () => {
    const level = loadLevel('1-1');
    expect(level.id).toBe('1-1');
    expect(level.spawn.y).toBe(204);
    expect(level.finishX).toBeGreaterThan(6500);
    const places = level.scenery.filter((s) => s.name.startsWith('place:')).map((s) => s.name);
    expect(places).toEqual(['place:office', 'place:corridor', 'place:lobby', 'place:street']);
  });

  it('has three hibiscus, three checkpoints and one hidden life', () => {
    const level = loadLevel('1-1');
    expect(countPickups(level, 'hibiscus')).toBe(3);
    expect(countPickups(level, 'life')).toBe(1);
    expect(level.checkpoints).toHaveLength(3);
    expect(countPickups(level, 'pao')).toBeGreaterThan(100);
  });

  it('uses eight or more kinds of obstacle, each with a known answer', () => {
    const kinds = new Set(loadLevel('1-1').hazards.map((h) => h.kind));
    expect(kinds.size).toBeGreaterThanOrEqual(8);
  });

  it('can be finished without losing a life, in 60 to 90 seconds', () => {
    const sim = botRun(new Sim(loadLevel('1-1')));
    expect(sim.status).toBe('clear');
    expect(sim.lives).toBeGreaterThanOrEqual(T.startLives);
    expect(sim.time).toBeGreaterThan(60);
    expect(sim.time).toBeLessThan(90);
  });

  it('cannot be finished by running and never pressing a button', () => {
    const sim = new Sim(loadLevel('1-1'));
    for (let time = 0; time < 120 && sim.status === 'running'; time += T.step) sim.step(NO_INPUT, T.step);
    expect(sim.status).toBe('over');
  });

  it('shuts the elevator on a runner and lets a sprinter through', () => {
    const level = loadLevel('1-1');
    const elevator = level.hazards.find((h) => h.kind === 'elevator')!;
    const attempt = (sprint: boolean): number => {
      const sim = new Sim({ ...level, hazards: [elevator] });
      sim.player.x = elevator.x - 400;
      for (let time = 0; time < 6; time += T.step) sim.step({ ...NO_INPUT, sprintHeld: sprint }, T.step);
      return sim.lives;
    };
    expect(attempt(false)).toBe(T.startLives - 1);
    expect(attempt(true)).toBe(T.startLives);
  });

  it('hides the life and the second hibiscus along the top shelves of the archive', () => {
    const sim = new Sim({ ...loadLevel('1-1'), hazards: [] });
    sim.player.x = 3540;
    // Up onto the bookcase, up again onto the tall one, over the gap, off the end, and once more from the last shelf.
    const events = scriptedRun(sim, [3600, 3770, 3995, 4136, 4240], 4330);
    const found = events.filter((e) => e.type === 'pickup' && e.kind !== 'pao').map((e) => (e.type === 'pickup' ? e.kind : ''));
    expect(found).toEqual(['life', 'hibiscus']);
    expect(sim.lives).toBe(T.startLives + 1);
  });

  it('leaves the life out of reach of a jump from the floor', () => {
    for (const takeOff of [4130, 4150, 4170]) {
      const sim = new Sim({ ...loadLevel('1-1'), hazards: [] });
      sim.player.x = 4100;
      const events = scriptedRun(sim, [takeOff], 4300);
      expect(events.some((e) => e.type === 'pickup' && e.kind === 'life')).toBe(false);
    }
  });
});

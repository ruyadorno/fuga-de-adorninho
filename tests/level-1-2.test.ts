import { describe, expect, it } from 'vitest';
import { botRun } from '../src/game/bot';
import '../src/game/hazards-phase1';
import { countPickups } from '../src/game/level';
import { Sim } from '../src/game/sim';
import { NO_INPUT } from '../src/game/types';
import { TUNING as T } from '../src/tuning';
import { loadLevel, scriptedRun } from './helpers';

/** The level with nothing in the way, to try a route on its own. */
const empty = (): Sim => new Sim({ ...loadLevel('1-2'), hazards: [] });
const found = (events: ReturnType<typeof scriptedRun>): string[] => events.flatMap((e) => (e.type === 'pickup' && e.kind !== 'pao' ? [e.kind] : []));

describe('Scenario 1, Phase 2: the city', () => {
  it('loads from the Tiled map', () => {
    const level = loadLevel('1-2');
    expect(level.id).toBe('1-2');
    expect(level.finishX).toBeGreaterThan(7000);
    const places = level.scenery.filter((s) => s.name.startsWith('place:')).map((s) => s.name);
    expect(places).toEqual(['place:street', 'place:avenue', 'place:street']);
  });

  it('has three hibiscus and one hidden life', () => {
    const level = loadLevel('1-2');
    expect(countPickups(level, 'hibiscus')).toBe(3);
    expect(countPickups(level, 'life')).toBe(1);
    expect(new Set(level.hazards.map((h) => h.kind)).size).toBeGreaterThanOrEqual(8);
  });

  it('can be finished without losing a life, in 60 to 95 seconds', () => {
    const sim = botRun(new Sim(loadLevel('1-2')));
    expect(sim.status).toBe('clear');
    expect(sim.lives).toBeGreaterThanOrEqual(T.startLives);
    expect(sim.time).toBeGreaterThan(60);
    expect(sim.time).toBeLessThan(95);
  });

  it('cannot be finished by running and never pressing a button', () => {
    const sim = new Sim(loadLevel('1-2'));
    // He runs out of lives, or ends up standing against the first crate: either way he gets nowhere.
    for (let time = 0; time < 120 && sim.status !== 'over'; time += T.step) sim.step(NO_INPUT, T.step);
    expect(sim.status).not.toBe('clear');
    expect(sim.player.x).toBeLessThan(sim.level.finishX / 2);
  });

  it('gives the first hibiscus to a jump from one awning to the next', () => {
    const sim = empty();
    sim.player.x = 1000;
    expect(found(scriptedRun(sim, [1040, 1105, 1236], 1500))).toEqual(['hibiscus']);
  });

  it('crosses the first trench on the planks, to the second hibiscus', () => {
    const sim = empty();
    sim.player.x = 3000;
    expect(found(scriptedRun(sim, [3040, 3225, 3425, 3516], 3700))).toEqual(['hibiscus']);
    expect(sim.lives).toBe(T.startLives);
  });

  it('hides the life at the end of the planks over the second building site', () => {
    const sim = empty();
    sim.player.x = 5250;
    expect(found(scriptedRun(sim, [5285, 5470, 5625, 5764], 5950))).toEqual(['life']);
    expect(sim.lives).toBe(T.startLives + 1);
  });

  it('lets a runner who walks off the last plank land past the trench', () => {
    const sim = empty();
    sim.player.x = 5250;
    scriptedRun(sim, [5285, 5470, 5625], 5950);
    expect(sim.lives).toBe(T.startLives);
  });
});

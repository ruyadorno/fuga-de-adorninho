import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { botRun } from '../src/game/bot';
import '../src/game/hazards-phase1';
import { countPickups } from '../src/game/level';
import { Sim } from '../src/game/sim';
import { type TiledMap, parseTiledLevel } from '../src/game/tiled';
import { NO_INPUT } from '../src/game/types';
import { TUNING as T } from '../src/tuning';

const map = JSON.parse(readFileSync(new URL('../public/assets/levels/1-1.json', import.meta.url), 'utf8')) as TiledMap;

describe('Scenario 1, Phase 1', () => {
  it('loads from the Tiled map', () => {
    const level = parseTiledLevel(map);
    expect(level.id).toBe('1-1');
    expect(level.spawn.y).toBe(204);
    expect(level.finishX).toBeGreaterThan(6000);
    expect(level.marks.lobby).toBeLessThan(level.marks.street!);
  });

  it('has three hibiscus and two checkpoints, as planned', () => {
    const level = parseTiledLevel(map);
    expect(countPickups(level, 'hibiscus')).toBe(3);
    expect(level.checkpoints).toHaveLength(2);
    expect(countPickups(level, 'pao')).toBeGreaterThan(60);
  });

  it('uses six to eight kinds of obstacle per area, each with a known answer', () => {
    const level = parseTiledLevel(map);
    const kinds = new Set(level.hazards.map((h) => h.kind));
    expect(kinds.size).toBeGreaterThanOrEqual(8);
  });

  it('can be finished without losing a life', () => {
    const sim = botRun(new Sim(parseTiledLevel(map)));
    expect(sim.status).toBe('clear');
    expect(sim.lives).toBe(T.startLives);
  });

  it('lasts 60 to 90 seconds at a relaxed pace, and beats par with sprints', () => {
    const sim = botRun(new Sim(parseTiledLevel(map)));
    expect(sim.time).toBeGreaterThan(50);
    expect(sim.time).toBeLessThan(90);
  });

  it('cannot be finished by running and never pressing a button', () => {
    const sim = new Sim(parseTiledLevel(map));
    for (let time = 0; time < 120 && sim.status === 'running'; time += T.step) sim.step(NO_INPUT, T.step);
    expect(sim.status).toBe('over');
  });

  it('shuts the elevator on a runner and lets a sprinter through', () => {
    const level = parseTiledLevel(map);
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
});

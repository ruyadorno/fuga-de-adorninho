import { describe, expect, it } from 'vitest';
import { BOSS_PHASE, JUNGLE_BOSS_PHASE, MAP_PHASES, PHASES, ROAD_BOSS_PHASE, isForest, isRoad, livesAfter, nextPhase } from '../src/levels/phases';
import { TUNING as T } from '../src/tuning';

describe('the order of the phases', () => {
  it('ends each scenario on its boss, and the game on the last one', () => {
    expect(PHASES.filter((p) => !isRoad(p) && !isForest(p)).at(-1)).toBe(BOSS_PHASE);
    expect(PHASES.filter(isRoad).at(-1)).toBe(ROAD_BOSS_PHASE);
    expect(PHASES.at(-1)).toBe(JUNGLE_BOSS_PHASE);
    expect(nextPhase(JUNGLE_BOSS_PHASE)).toBeUndefined();
  });

  it('goes from the helicopter on to the road', () => {
    expect(nextPhase(BOSS_PHASE)).toBe('2-1');
    expect(nextPhase('2-1')).toBe('2-2');
    expect(nextPhase('2-2')).toBe(ROAD_BOSS_PHASE);
    // The three fights are built in code. Everything else is a map.
    expect(MAP_PHASES).toEqual(['1-1', '1-2', '2-1', '2-2', '3-1', '3-2']);
  });

  it('goes from the lorry on to the forest', () => {
    expect(nextPhase(ROAD_BOSS_PHASE)).toBe('3-1');
    expect(nextPhase('3-1')).toBe('3-2');
    expect(nextPhase('3-2')).toBe(JUNGLE_BOSS_PHASE);
  });

  it('hands over an extra life at the end of every phase that has another after it', () => {
    for (const id of PHASES.slice(0, -1)) expect(livesAfter(id, 2)).toBe(2 + T.clearLives);
    expect(T.clearLives).toBeGreaterThan(0);
    // After the last phase the game is won: there is nothing to carry a life into.
    expect(livesAfter(JUNGLE_BOSS_PHASE, 2)).toBe(2);
  });
});

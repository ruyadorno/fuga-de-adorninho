import { describe, expect, it } from 'vitest';
import { BEACH_BOSS_PHASE, BOSS_PHASE, JUNGLE_BOSS_PHASE, MAP_PHASES, PHASES, ROAD_BOSS_PHASE, isBeach, isForest, isRoad, livesAfter, nextPhase } from '../src/levels/phases';
import { TUNING as T } from '../src/tuning';

describe('the order of the phases', () => {
  it('ends each scenario on its boss, and the game on the last one', () => {
    expect(PHASES.filter((p) => !isRoad(p) && !isForest(p) && !isBeach(p)).at(-1)).toBe(BOSS_PHASE);
    expect(PHASES.filter(isRoad).at(-1)).toBe(ROAD_BOSS_PHASE);
    expect(PHASES.filter(isForest).at(-1)).toBe(JUNGLE_BOSS_PHASE);
    expect(PHASES.at(-1)).toBe(BEACH_BOSS_PHASE);
    expect(nextPhase(BEACH_BOSS_PHASE)).toBeUndefined();
  });

  it('goes from the helicopter on to the road', () => {
    expect(nextPhase(BOSS_PHASE)).toBe('2-1');
    expect(nextPhase('2-1')).toBe('2-2');
    expect(nextPhase('2-2')).toBe(ROAD_BOSS_PHASE);
    // The four fights are built in code. Everything else is a map.
    expect(MAP_PHASES).toEqual(['1-1', '1-2', '2-1', '2-2', '3-1', '3-2', '4-1', '4-2']);
  });

  it('goes from the lorry on to the forest', () => {
    expect(nextPhase(ROAD_BOSS_PHASE)).toBe('3-1');
    expect(nextPhase('3-1')).toBe('3-2');
    expect(nextPhase('3-2')).toBe(JUNGLE_BOSS_PHASE);
  });

  it('goes on to the beach after the jaguar', () => {
    expect(nextPhase(JUNGLE_BOSS_PHASE)).toBe('4-1');
    expect(nextPhase('4-1')).toBe('4-2');
    expect(nextPhase('4-2')).toBe(BEACH_BOSS_PHASE);
  });

  it('hands over an extra life at the end of every phase that has another after it', () => {
    for (const id of PHASES.slice(0, -1)) expect(livesAfter(id, 2)).toBe(2 + T.clearLives);
    expect(T.clearLives).toBeGreaterThan(0);
    // After the last phase the game is won: there is nothing to carry a life into.
    expect(livesAfter(BEACH_BOSS_PHASE, 2)).toBe(2);
  });
});

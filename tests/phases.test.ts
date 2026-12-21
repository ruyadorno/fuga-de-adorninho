import { describe, expect, it } from 'vitest';
import { BOSS_PHASE, PHASES, livesAfter, nextPhase } from '../src/levels/phases';
import { TUNING as T } from '../src/tuning';

describe('the order of the phases', () => {
  it('ends on the boss', () => {
    expect(PHASES.at(-1)).toBe(BOSS_PHASE);
    expect(nextPhase(BOSS_PHASE)).toBeUndefined();
  });

  it('hands over an extra life at the end of every phase that has another after it', () => {
    for (const id of PHASES.slice(0, -1)) expect(livesAfter(id, 2)).toBe(2 + T.clearLives);
    expect(T.clearLives).toBeGreaterThan(0);
    // After the last phase the game is won: there is nothing to carry a life into.
    expect(livesAfter(BOSS_PHASE, 2)).toBe(2);
  });
});

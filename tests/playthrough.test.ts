import { describe, expect, it } from 'vitest';
import { type GameNow, afterClear, afterGameOver, afterRestart } from '../src/game/handover';
import '../src/game/hazards-phase1';
import { MOST_MADE, cleanPast, topOf, withScore } from '../src/game/playthrough';
import { Sim } from '../src/game/sim';
import { GROUND_Y, floor } from '../src/levels/testTrack';

const made = (score: number, signed = false) => ({ score, signed });

describe('the scores of a playthrough', () => {
  it('are every score the game had when it went back to zero, in order', () => {
    let past = withScore([], 52000);
    past = withScore(past, 9000.7, true);
    expect(past).toEqual([made(52000), made(9000, true)]);
    // A game that had made nothing has nothing to remember.
    expect(withScore(past, 0)).toEqual(past);
    expect(withScore(past, -5)).toEqual(past);
  });

  it('let the lowest go when there are too many, never the best', () => {
    let past = Array.from({ length: MOST_MADE }, (_, i) => made(1000 + i));
    past = withScore(past, 500);
    expect(past).toHaveLength(MOST_MADE);
    expect(past.some((m) => m.score === 500)).toBe(false);
    past = withScore(past, 900000);
    expect(past).toHaveLength(MOST_MADE);
    expect(past.some((m) => m.score === 1000)).toBe(false);
    expect(topOf(past, 0).score).toBe(900000);
  });

  it('have a top one, which is the last only when the last is the best', () => {
    // One go: the score is the only one, and nothing calls it the top.
    expect(topOf([], 640000)).toEqual({ score: 640000, several: false, signed: false });
    const past = [made(52000), made(310000), made(9000, true)];
    expect(topOf(past, 48000)).toEqual({ score: 310000, several: true, signed: false });
    expect(topOf(past, 400000)).toEqual({ score: 400000, several: true, signed: false });
  });

  it('know when the top one is on the board already, by SHARE SCORE', () => {
    expect(topOf([made(52000), made(310000, true)], 48000)).toEqual({ score: 310000, several: true, signed: true });
    // The same score twice: the row there is points at it, and no second one is asked for.
    expect(topOf([made(310000), made(310000, true)], 310000).signed).toBe(true);
    expect(topOf([made(310000)], 310000).signed).toBe(false);
  });

  it('come out of storage clean or not at all', () => {
    const past = [made(52000), made(9000, true)];
    expect(cleanPast(JSON.parse(JSON.stringify(past)))).toEqual(past);
    expect(cleanPast([])).toEqual([]);
    for (const bad of [null, 'x', {}, [5000], [{ score: 0, signed: false }], [{ score: 1.5, signed: false }], [{ score: 99_999_999, signed: false }], [{ score: 5000, signed: 'yes' }], Array.from({ length: MOST_MADE + 1 }, () => made(10))]) {
      expect(cleanPast(bad)).toBeUndefined();
    }
  });
});

describe('a game on its way to the beach', () => {
  const level = { id: 't', width: 2000, height: 240, spawn: { x: 20, y: GROUND_Y }, solids: floor([[-64, 2000]]), hazards: [], pickups: [], checkpoints: [], finishX: 1500, parTime: 30, marks: {}, scenery: [] };
  const now: GameNow = { levelId: '2-1', counts: true, oneGo: true, found: 0, past: [] };

  it('remembers each score a game over or a restart took, and carries them over every phase cleared', () => {
    const first = afterGameOver(now, new Sim(level, { score: 52000 }));
    expect(first.score).toBeUndefined();
    expect(first.past).toEqual([made(52000)]);
    // SHARE SCORE is the same, with the score on the board as well.
    const second = afterGameOver({ ...now, past: first.past! }, new Sim(level, { score: 9000 }), true);
    expect(second.past).toEqual([made(52000), made(9000, true)]);
    const third = afterRestart({ ...now, past: second.past! }, 700);
    expect(third.past).toEqual([made(52000), made(9000, true), made(700)]);
    const next = afterClear({ ...now, past: third.past! }, new Sim(level, { score: 4000 }))!;
    expect(next.past).toEqual(third.past);
    // At the beach with 30,000 in hand, the game signs the 52,000 it made on the way.
    expect(topOf(next.past!, 30000)).toEqual({ score: 52000, several: true, signed: false });
  });
});

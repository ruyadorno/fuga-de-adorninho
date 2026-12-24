import { describe, expect, it } from 'vitest';
import { GAME_URL } from '../src/config';
import { dareUrl, parseDare, phasesCleared, placeOf, points, progressRow, runText } from '../src/game/share';
import { FLOWERS_IN_GAME, PHASES, flowersOfGame } from '../src/levels/phases';

const run = (phase: string, finished = false) => ({ name: 'RUY', score: 48200, phase, finished });

describe('a shared run', () => {
  it('counts the phases cleared before the one it ended in', () => {
    expect(phasesCleared(run('1-1'))).toBe(0);
    expect(phasesCleared(run('2-2'))).toBe(4);
    expect(phasesCleared(run('4-3', true))).toBe(PHASES.length);
  });

  it('names the place of the postcard by the scenario it ended in', () => {
    expect(placeOf(run('1-3'))).toBe('city');
    expect(placeOf(run('2-1'))).toBe('road');
    expect(placeOf(run('3-2'))).toBe('forest');
    expect(placeOf(run('4-3'))).toBe('beach');
    expect(placeOf(run('4-3', true))).toBe('ending');
  });

  it('is in the street, not back at the desk, when the game goes on in the city', () => {
    expect(placeOf({ ...run('1-2'), going: true })).toBe('street');
    expect(placeOf({ ...run('2-1'), going: true })).toBe('road');
    expect(runText({ ...run('1-2'), going: true }, { found: 1, total: 24 }, GAME_URL)).not.toContain('desk');
  });

  it('says of a game won that was continued on the way that its score is the top one', () => {
    const won = run('4-3', true);
    expect(runText(won, { found: 20, total: 24 }, GAME_URL)).not.toMatch(/top score/i);
    const text = runText({ ...won, top: true }, { found: 20, total: 24 }, GAME_URL);
    expect(text).toContain('Escaped to the beach!: top score 48,200 points, 20 of 24 hibiscus');
    expect(text).toContain(`${GAME_URL}?beat=48200&by=RUY`);
  });

  it('draws twelve squares, green for each phase cleared', () => {
    const row = progressRow(run('2-2'));
    expect(row).toBe('🏢🟩🟩🟩 🛣️🟩⬛⬛ 🌴⬛⬛⬛ 🏖️⬛⬛⬛');
    expect(progressRow(run('4-3', true))).not.toContain('⬛');
  });

  it('writes points the same on every device', () => {
    expect(points(999)).toBe('999');
    expect(points(48200)).toBe('48,200');
    expect(points(1234567)).toBe('1,234,567');
    // Portuguese writes its thousands with a point.
    expect(points(48200, '.')).toBe('48.200');
  });

  it('ends with a dare that leads back to the game', () => {
    const text = runText(run('2-2'), { found: 5, total: 24 }, GAME_URL);
    const lines = text.split('\n');
    expect(lines).toHaveLength(4);
    expect(lines[2]).toContain('48,200');
    expect(lines[2]).toContain('5 of 24');
    expect(lines[3]?.endsWith(`${GAME_URL}?beat=48200&by=RUY`)).toBe(true);
    expect(runText(run('2-2'), { found: 5, total: 24 }, GAME_URL, { name: 'ANA', score: 100 })).toContain('ANA');
  });
});

describe('the hibiscus on a postcard', () => {
  it('are the ones that game found, of all there are', () => {
    expect(flowersOfGame(0)).toEqual({ found: 0, total: FLOWERS_IN_GAME });
    expect(flowersOfGame(5)).toEqual({ found: 5, total: 24 });
    expect(flowersOfGame(99).found).toBe(24);
  });
});

describe('a dare in the address', () => {
  it('comes back out of the link it was put in', () => {
    const url = dareUrl(GAME_URL, { name: 'RUY', score: 48200 });
    expect(parseDare(new URL(url).search)).toEqual({ name: 'RUY', score: 48200 });
  });

  it('is ignored unless it is three capitals and a score the board can show', () => {
    expect(parseDare('')).toBeUndefined();
    expect(parseDare('?beat=100')).toBeUndefined();
    expect(parseDare('?beat=100&by=ru')).toBeUndefined();
    expect(parseDare('?beat=100&by=<b>')).toBeUndefined();
    expect(parseDare('?beat=0&by=RUY')).toBeUndefined();
    expect(parseDare('?beat=-5&by=RUY')).toBeUndefined();
    expect(parseDare('?beat=1e9&by=RUY')).toBeUndefined();
    expect(parseDare('?beat=12345678&by=RUY')).toBeUndefined();
    expect(parseDare('?level=1-2&beat=100&by=RUY')).toEqual({ name: 'RUY', score: 100 });
  });
});

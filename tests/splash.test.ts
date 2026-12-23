import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { under, wentIn } from '../src/game/splash';
import { DIGGER, SPLASH } from '../src/tuning';
import ART from '../src/views/escavadeira.json';
import { SPLASH_SHEET } from '../src/views/splash';

const river = { x0: 100, x1: 200, y: 207 };

describe('the splash', () => {
  it('is made when his feet go under the water between its banks', () => {
    expect(wentIn([river], 150, 204, 210)).toBe(river);
    expect(wentIn([river], 150, 207, 207.5)).toBe(river);
  });

  it('is not made on the bank, in the air, or already under', () => {
    expect(wentIn([river], 90, 204, 210)).toBeUndefined();
    expect(wentIn([river], 210, 204, 210)).toBeUndefined();
    expect(wentIn([river], 150, 150, 180)).toBeUndefined();
    expect(wentIn([river], 150, 215, 230)).toBeUndefined();
    expect(wentIn([], 150, 204, 210)).toBeUndefined();
  });

  it('is not made by a new life coming back up', () => {
    expect(wentIn([river], 150, 260, 180)).toBeUndefined();
  });

  it('is the sound of a fall into water, and of no other fall', () => {
    expect(under([river], 150, 264)).toBe(true);
    expect(under([river], 90, 264)).toBe(false);
    expect(under([river], 150, 200)).toBe(false);
    expect(under([], 150, 264)).toBe(false);
  });

  it('has the sheet its painter makes', () => {
    const tool = readFileSync('tools/art/splash.py', 'utf8');
    const number = (name: string) => Number(new RegExp(`^${name} = ([\\d.]+)`, 'm').exec(tool)?.[1]);
    expect(number('FRAMES')).toBe(SPLASH_SHEET.frames);
    expect(/^W, H = (\d+), (\d+)/m.exec(tool)?.slice(1).map(Number)).toEqual([SPLASH_SHEET.w, SPLASH_SHEET.h]);
    expect(number('SECONDS')).toBe(SPLASH.seconds);
    expect(/^WATERS = \[([^\]]+)\]/m.exec(tool)?.[1]?.match(/'([a-z-]+)'/g)?.map((s) => s.slice(1, -1))).toEqual([...SPLASH_SHEET.waters]);
    // A PNG says how big it is in its first chunk.
    const png = readFileSync('public/assets/sprites/splash.png');
    expect([png.readUInt32BE(16), png.readUInt32BE(20)]).toEqual([SPLASH_SHEET.w * SPLASH_SHEET.frames, SPLASH_SHEET.h * SPLASH_SHEET.waters.length]);
  });
});

describe('the smoke of the final boss', () => {
  it('has an exhaust to come out of in every picture of the big machine', () => {
    const art = ART as Record<string, { stack?: number[] }>;
    const big = Object.keys(art).filter((name) => name.startsWith('big-'));
    expect(big.length).toBeGreaterThan(20);
    expect(big.filter((name) => art[name]!.stack?.length !== 2)).toEqual([]);
  });

  it('is gone before the next cough but one, so a handful of puffs is all there ever is', () => {
    const S = DIGGER.smoke;
    expect(S.life / ((S.every + S.gap) / 2)).toBeLessThan(8);
    expect(S.fade).toBeLessThan(1);
    expect(S.grown).toBeLessThanOrEqual(1);
  });
});

import { describe, expect, it } from 'vitest';
import { formatHud } from '../src/ui/hud';
import { computeLayout, isSidewaysPhone } from '../src/ui/layout';
import { litSegments } from '../src/ui/sevenseg';

describe('HUD formatting', () => {
  it('pads the displays like the sketch', () => {
    expect(formatHud({ score: 4500, lives: 3, stage: '1-1', coins: 12 })).toEqual({ score: '004500', lives: '03', stage: '1-1', coins: '012' });
  });

  it('clamps values that do not fit', () => {
    const t = formatHud({ score: 12345678, lives: -1, stage: '1-3', coins: 1000 });
    expect(t.score).toBe('999999');
    expect(t.lives).toBe('00');
    expect(t.coins).toBe('999');
  });

  it('knows the seven-segment shapes', () => {
    expect(litSegments('8')).toHaveLength(7);
    expect(litSegments('1')).toBe('bc');
    expect(litSegments('-')).toBe('g');
    expect(litSegments('?')).toBe('');
  });
});

describe('frame layout', () => {
  it('spans the width of an upright phone', () => {
    const l = computeLayout(393, 852, 3);
    expect(l.mode).toBe('stack');
    expect(l.u).toBeCloseTo(393 / 1080);
    expect(l.view).toBeCloseTo((960 * 393) / 1080);
    expect(l.compact).toBe(false);
  });

  it('drops the mark when the browser bars leave little height', () => {
    expect(computeLayout(393, 659, 3).compact).toBe(true);
  });

  it('shrinks the view on a short narrow window so the buttons still fit', () => {
    const l = computeLayout(500, 600, 1);
    expect(l.mode).toBe('stack');
    expect(l.view).toBeLessThan(500 * 0.9);
  });

  it('gives a desktop a bordered view of about three quarters of the height', () => {
    const l = computeLayout(1920, 1080, 1);
    expect(l.mode).toBe('wide');
    expect(l.view / 1080).toBeGreaterThan(0.6);
    expect(l.view / 1080).toBeLessThan(0.8);
    expect(l.view).toBeLessThan(1920 * 0.6);
  });

  it('snaps to a whole-number scale on a desktop when that costs little', () => {
    const l = computeLayout(1920, 1040, 1); // ideal 739.6, snaps to 720
    expect(l.view).toBe(720);
    const odd = computeLayout(1440, 900, 1); // ideal 640, 480 would be too small
    expect(odd.view).toBeCloseTo((960 * 900) / 1350);
  });

  it('spots a phone lying on its side', () => {
    expect(isSidewaysPhone(852, 393, true)).toBe(true);
    expect(isSidewaysPhone(393, 852, true)).toBe(false);
    expect(isSidewaysPhone(1440, 400, false)).toBe(false);
  });
});

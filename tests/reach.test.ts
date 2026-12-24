import { describe, expect, it } from 'vitest';
import { type Box, buttonAt } from '../src/input/reach';
import { TOUCH } from '../src/tuning';

// The row as it is laid out on a 393 by 852 phone, where a design pixel is 0.364 of a screen pixel.
const U = 393 / 1080;
const ROW: ReadonlyArray<readonly [string, Box]> = [
  ['duck', { left: 22, top: 583, right: 130, bottom: 749 }],
  ['sprint', { left: 143, top: 583, right: 250, bottom: 749 }],
  ['jump', { left: 263, top: 583, right: 371, bottom: 749 }],
];
const REACH = { up: TOUCH.reach.up * U, side: TOUCH.reach.side * U, down: TOUCH.reach.down * U };
const at = (x: number, y: number): string | undefined => buttonAt(x, y, ROW, REACH);

describe('how far a button hears', () => {
  it('still answers on the button itself', () => {
    expect([at(76, 660), at(196, 660), at(317, 660)]).toEqual(['duck', 'sprint', 'jump']);
  });

  it('shares the gap between two buttons, the nearer one winning', () => {
    expect([at(133, 660), at(140, 660)]).toEqual(['duck', 'sprint']);
    expect([at(253, 660), at(260, 660)]).toEqual(['sprint', 'jump']);
  });

  it('hears a thumb on the leather beside the row, out to the edge of the screen', () => {
    expect([at(2, 660), at(391, 660)]).toEqual(['duck', 'jump']);
  });

  it('hears a thumb that lands just under the row, and not one far under it', () => {
    expect([at(196, 749 + 15), at(317, 749 + 15)]).toEqual(['sprint', 'jump']);
    expect(at(196, 749 + 40)).toBeUndefined();
  });

  it('leaves the sound, pause and options buttons alone', () => {
    // They end 15 screen pixels above the row here.
    expect(at(196, 583 - 5)).toBe('sprint');
    expect(at(196, 568)).toBeUndefined();
    expect(at(196, 555)).toBeUndefined();
  });

  it('reaches further to the sides and down than up, and covers the whole gap', () => {
    expect(TOUCH.reach.side).toBeGreaterThanOrEqual(36); // the gap in the row, in design pixels
    expect(TOUCH.reach.up).toBeLessThan(42 / 2 + 1); // half the way to the small buttons
  });
});

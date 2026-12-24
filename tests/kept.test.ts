import { describe, expect, it } from 'vitest';
import { Kept } from '../src/game/kept';

describe('a sound asked for before the sound is on', () => {
  it('is handed over once, if it is still fresh', () => {
    const k = new Kept<string>(500);
    k.keep('jump', 1000);
    expect(k.take(1300)).toBe('jump');
    expect(k.take(1310)).toBeUndefined();
  });

  it('is dropped when it is old, and only the latest is kept', () => {
    const k = new Kept<string>(500);
    k.keep('blip', 1000);
    expect(k.take(1501)).toBeUndefined();
    k.keep('blip', 2000);
    k.keep('confirm', 2100);
    expect(k.take(2400)).toBe('confirm');
  });
});

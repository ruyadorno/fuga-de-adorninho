import { describe, expect, it } from 'vitest';
import { type SoundAtPress, soundAtPress } from '../src/game/soundCare';

const at = (s: Partial<SoundAtPress>): string => soundAtPress({ state: 'running', counts: true, back: false, askedAt: undefined, now: 5000, patience: 1500, ...s });

describe('looking after the sound at a press', () => {
  it('leaves a running sound alone and asks for one that is not', () => {
    expect(at({})).toBe('leave');
    expect(at({ state: undefined, counts: false })).toBe('ask');
    expect(at({ state: 'suspended' })).toBe('ask');
    // An iPhone back from another app.
    expect(at({ state: 'interrupted' })).toBe('ask');
  });

  it('stops and starts it once after the page was away, at a press that counts', () => {
    expect(at({ back: true })).toBe('kick');
    expect(at({ back: true, counts: false })).toBe('leave');
  });

  it('makes it again when it was asked for and still does not run after a patient wait', () => {
    expect(at({ state: 'interrupted', askedAt: 4000 })).toBe('ask');
    expect(at({ state: 'interrupted', askedAt: 3000 })).toBe('renew');
    expect(at({ state: 'interrupted', askedAt: 3000, counts: false })).toBe('ask');
  });
});

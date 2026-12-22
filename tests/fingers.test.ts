import { describe, expect, it } from 'vitest';
import { Fingers } from '../src/input/fingers';
import { Intents } from '../src/input/intents';

const pad = (): { i: Intents; f: Fingers } => {
  const i = new Intents();
  return { i, f: new Fingers(i, 'touch') };
};

describe('fingers on the buttons', () => {
  it('presses, slides to the next button and lifts', () => {
    const { i, f } = pad();
    f.at(1, 'duck');
    expect(i.takePress('duck')).toBe(true);
    f.at(1, 'sprint');
    expect([i.isDown('duck'), i.isDown('sprint')]).toEqual([false, true]);
    f.at(1, undefined);
    expect(i.isDown('sprint')).toBe(false);
    f.at(1, 'sprint');
    f.lift(1);
    expect(i.isDown('sprint')).toBe(false);
  });

  it('holds three buttons with three fingers', () => {
    const { i, f } = pad();
    f.sync([[1, 'duck'], [2, 'sprint'], [3, 'jump']]);
    expect([i.isDown('duck'), i.isDown('sprint'), i.isDown('jump')]).toEqual([true, true, true]);
    f.sync([[2, 'sprint']]);
    expect([i.isDown('duck'), i.isDown('sprint'), i.isDown('jump')]).toEqual([false, true, false]);
  });

  it('does not press again for a finger that stays put', () => {
    const { i, f } = pad();
    f.sync([[1, 'jump']]);
    expect(i.takePress('jump')).toBe(true);
    f.sync([[1, 'jump']]);
    f.sync([[1, 'jump'], [2, 'duck']]);
    expect(i.takePress('jump')).toBe(false);
  });

  // The bug: a phone drops the "finger lifted" event, and the button never answers again.
  it('lets go of a finger whose lift was never reported, at the next touch', () => {
    const { i, f } = pad();
    f.sync([[1, 'jump'], [2, 'sprint']]);
    i.takePress('jump');
    // Finger 1 lifted and nobody said so. Finger 3 now taps jump.
    f.sync([[2, 'sprint'], [3, 'jump']]);
    expect(i.takePress('jump')).toBe(true);
    f.sync([[2, 'sprint']]);
    expect(i.isDown('jump')).toBe(false);
  });

  it('gives the button to the finger that lands on it, even with a stale one still listed', () => {
    const { i, f } = pad();
    f.at(1, 'jump');
    i.takePress('jump');
    // Finger 1 is gone but was never lifted here. A new finger taps jump twice.
    f.at(2, 'jump');
    expect(i.takePress('jump')).toBe(true);
    f.lift(2);
    expect(i.isDown('jump')).toBe(false);
    f.at(3, 'jump');
    expect(i.takePress('jump')).toBe(true);
    f.lift(3);
    expect(i.isDown('jump')).toBe(false);
  });

  it('keeps quiet about a finger that lost its button to a newer one', () => {
    const { i, f } = pad();
    f.at(1, 'jump');
    f.at(2, 'jump');
    i.takePress('jump');
    f.at(1, 'jump');
    expect(i.takePress('jump')).toBe(false);
    f.lift(1);
    expect(i.isDown('jump')).toBe(true);
    f.lift(2);
    expect(i.isDown('jump')).toBe(false);
  });

  it('stays quiet for a finger that was down while everything was released', () => {
    const { i, f } = pad();
    f.sync([[1, 'sprint']]);
    i.releaseAll();
    i.flush();
    f.sync([[1, 'sprint']]);
    expect(i.isDown('sprint')).toBe(false);
    f.sync([]);
    f.sync([[2, 'sprint']]);
    expect(i.takePress('sprint')).toBe(true);
  });
});

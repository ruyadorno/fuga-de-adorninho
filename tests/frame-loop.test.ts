import { describe, expect, it } from 'vitest';
import { runSteps } from '../src/game/frameLoop';
import { Intents } from '../src/input/intents';
import { TUNING } from '../src/tuning';

/** Plays two seconds at a refresh rate, with a tap on Jump every tenth of a second. */
function tapsHeard(hz: number, unevenness = 0): { taps: number; heard: number; steps: number } {
  const intents = new Intents();
  let taps = 0;
  let heard = 0;
  let steps = 0;
  let left = 0;
  let next = 0.05;
  let clock = 0;
  for (let frame = 0; clock < 2; frame++) {
    const dt = (1 / hz) * (1 + (frame % 2 ? unevenness : -unevenness));
    clock += dt;
    if (clock >= next && clock < 1.9) {
      next += 0.1;
      taps++;
      intents.press('jump', 'thumb');
      intents.release('jump', 'thumb');
    }
    left = runSteps(left + dt, TUNING.step, intents, (input) => {
      steps++;
      if (input.jumpPressed) heard++;
      return true;
    });
  }
  return { taps, heard, steps };
}

describe('the frames of a screen as steps of the rules', () => {
  it.each([30, 60, 90, 120, 144, 165, 240, 360])('hears every press once at %i Hz', (hz) => {
    const { taps, heard, steps } = tapsHeard(hz);
    expect(taps).toBeGreaterThan(15);
    expect(heard).toBe(taps);
    expect(Math.abs(steps - 2 / TUNING.step)).toBeLessThanOrEqual(5);
  });

  it('hears every press when the frames of a 120 Hz screen are uneven', () => {
    const { taps, heard } = tapsHeard(120, 0.15);
    expect(heard).toBe(taps);
  });

  it('gives a press to the first step of a frame only, and a hold to all of them', () => {
    const intents = new Intents();
    intents.press('duck', 'thumb');
    const seen: Array<[boolean, boolean]> = [];
    runSteps(TUNING.step * 3.5, TUNING.step, intents, (input) => {
      seen.push([input.duckPressed, input.duckHeld]);
      return true;
    });
    expect(seen).toEqual([[true, true], [false, true], [false, true]]);
  });

  it('drops the rest of a frame that is stopped short', () => {
    let steps = 0;
    const left = runSteps(TUNING.step * 3.5, TUNING.step, new Intents(), () => ++steps < 2);
    expect(steps).toBe(2);
    expect(left).toBe(0);
  });
});

import type { Intent } from '../input/intents';
import type { PlayerInput } from './types';

/** Where presses wait until the game takes them (src/input/intents.ts). */
export interface PressSource {
  takePress(intent: Intent): boolean;
  isDown(intent: Intent): boolean;
}

/** Takes what has been pressed since the last time, and what is held now. */
export function takeInput(from: PressSource): PlayerInput {
  return {
    jumpPressed: from.takePress('jump'),
    jumpHeld: from.isDown('jump'),
    duckPressed: from.takePress('duck'),
    duckHeld: from.isDown('duck'),
    sprintPressed: from.takePress('sprint'),
    sprintHeld: from.isDown('sprint'),
  };
}

/**
 * Turns the time a frame has into whole steps of the rules. Returns the time left over, for
 * the next frame.
 *
 * A press goes to the first step only. On a screen faster than the rules (more than 120 frames
 * a second) some frames are too short for a step: they take no press, so that it waits for the
 * next frame that has one. `play` can stop the frame short by returning false, and then the
 * time that was left is dropped.
 */
export function runSteps(time: number, step: number, from: PressSource, play: (input: PlayerInput) => boolean): number {
  if (time < step) return time;
  let input = takeInput(from);
  while (time >= step) {
    time -= step;
    if (!play(input)) return 0;
    input = { ...input, jumpPressed: false, duckPressed: false, sprintPressed: false };
  }
  return time;
}

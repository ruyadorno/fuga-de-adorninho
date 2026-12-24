/**
 * What to do about the sound when a press comes. Browsers keep the sound off until a press, and a
 * phone can stop it again when the player goes to another app: an iPhone then sometimes will not
 * start it again, or says that it runs while nothing is heard. So every press looks at it.
 */
export interface SoundAtPress {
  /** What the browser says of the sound. Anything but 'running' is silence; none yet is undefined. */
  state: string | undefined;
  /** Whether the browser takes this as a press that may start sound: a finger lifting, a key, a mouse button. */
  counts: boolean;
  /** The page has been out of sight and no press that counts has come since. */
  back: boolean;
  /** When a press that counts first asked for the sound and did not get it, in milliseconds. */
  askedAt: number | undefined;
  now: number;
  /** How long a start may take before the sound is given up for stuck, in milliseconds. */
  patience: number;
}

/**
 * - `leave`: it runs, nothing to do.
 * - `ask`: it does not run, so ask for it.
 * - `kick`: it says it runs, but the page was away: stop and start it once, to be sure.
 * - `renew`: it was asked for by a press that counts and is still not running after a patient
 *   wait, so it is thrown away and made again.
 */
export type SoundCare = 'leave' | 'ask' | 'kick' | 'renew';

export function soundAtPress(s: SoundAtPress): SoundCare {
  if (s.state === 'running') return s.counts && s.back ? 'kick' : 'leave';
  if (s.state !== undefined && s.counts && s.askedAt !== undefined && s.now - s.askedAt > s.patience) return 'renew';
  return 'ask';
}

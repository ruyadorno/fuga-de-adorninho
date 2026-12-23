/** A stretch of water across his lane: from where to where, and how high its surface is on screen. */
export interface Water {
  x0: number;
  x1: number;
  y: number;
}

/**
 * The water he has just gone into, if he has: between its banks, with his feet at or above its
 * surface a moment ago and under it now. Coming back up out of it (a new life) is not going in.
 */
export function wentIn(waters: readonly Water[], x: number, before: number, now: number): Water | undefined {
  if (now <= before) return undefined;
  return waters.find((w) => x > w.x0 && x < w.x1 && before <= w.y && now > w.y);
}

/** Whether he is under water: between the banks of one, with his feet below its surface. */
export function under(waters: readonly Water[], x: number, y: number): boolean {
  return waters.some((w) => x > w.x0 && x < w.x1 && y > w.y);
}

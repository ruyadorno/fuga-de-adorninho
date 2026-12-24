/**
 * Which button a finger is on, when a button hears a little further than it looks.
 *
 * A thumb that is not being watched lands a few millimetres off: in the gap between two
 * buttons, on the leather beside the row, or just under it. So each button answers for a
 * margin around itself, and where two margins meet the nearer button wins. No DOM in here,
 * so it runs in tests.
 */
export interface Box {
  left: number;
  top: number;
  right: number;
  bottom: number;
}

/** How far past its edge a button still hears a finger, in the same unit as the boxes. */
export interface Reach {
  up: number;
  side: number;
  down: number;
}

export function buttonAt<T>(x: number, y: number, buttons: ReadonlyArray<readonly [T, Box]>, reach: Reach): T | undefined {
  let best: T | undefined;
  let nearest = Infinity;
  for (const [button, box] of buttons) {
    const beside = Math.max(box.left - x, x - box.right, 0);
    const above = Math.max(box.top - y, 0);
    const below = Math.max(y - box.bottom, 0);
    if (beside > reach.side || above > reach.up || below > reach.down) continue;
    const away = Math.hypot(beside, above + below);
    if (away < nearest) {
      nearest = away;
      best = button;
    }
  }
  return best;
}

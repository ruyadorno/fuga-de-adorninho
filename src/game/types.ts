/** Plain data shared by the pure game logic. No Phaser in this folder. */

export interface Rect {
  x: number; // left
  y: number; // top
  w: number;
  h: number;
}

/** Something to stand on. A one-way solid only stops a fall onto its top. */
export interface Solid extends Rect {
  oneWay?: boolean;
  /** What it is, for the scene that draws it: "floor", "crate", "awning". */
  name?: string;
  /** Pixels a second it moves sideways: the roof of a vehicle. Whoever stands on it is carried along. */
  vx?: number;
  /** Which lane of the road it is in: 0 is the near one, 1 the far one, drawn behind it. */
  lane?: number;
  /** Landing on it throws him up again, higher than he can jump, and higher still when he dives into it: the mattress on a Kombi. */
  bounce?: boolean;
  /** A hammock: it throws him as high as a jump, and higher when he dives into it. */
  hammock?: boolean;
  /** A rotten bough: it holds a step, and a dive goes straight through it. */
  rotten?: boolean;
  /** A caiman: it goes under a moment after he lands on it, and comes back up. */
  sinks?: boolean;
  /** Broken, or under water: nobody can stand on it for now. The phase that owns it sets this. */
  gone?: boolean;
  /** The moment of the phase clock he first stood on it, while that matters (a caiman). */
  since?: number;
}

export interface PlayerInput {
  jumpPressed: boolean;
  jumpHeld: boolean;
  duckPressed: boolean;
  duckHeld: boolean;
  sprintPressed: boolean;
  sprintHeld: boolean;
}

export const NO_INPUT: PlayerInput = {
  jumpPressed: false,
  jumpHeld: false,
  duckPressed: false,
  duckHeld: false,
  sprintPressed: false,
  sprintHeld: false,
};

export function overlaps(a: Rect, b: Rect): boolean {
  return a.x < b.x + b.w && a.x + a.w > b.x && a.y < b.y + b.h && a.y + a.h > b.y;
}

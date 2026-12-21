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
  /** Landing on it throws him up again, higher than he can jump: the mattress on a Kombi. */
  bounce?: boolean;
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

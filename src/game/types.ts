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

import type { HazardDef } from './level';
import type { Traffic } from './traffic';
import type { Rect } from './types';

/** A live obstacle in a running phase. x is its left edge and y its bottom, like its def. */
export interface Hazard {
  def: HazardDef;
  kind: HazardKind;
  x: number;
  y: number;
  /** Seconds since it woke up (came near the view). */
  age: number;
  awake: boolean;
  /** Set once it has hurt Adorninho or he got past it, so it stops being a threat. */
  spent: boolean;
  /** Free numbers for the kind's own behaviour and for its view (door progress and so on). */
  data: Record<string, number>;
  /**
   * What a fall does to it. Left out, it starts over if it is ahead of him. `keep` is for what a
   * fight holds on to and moves by hand (the jaguar, the excavator's box): a new one in its place
   * would be one nobody moves. `drop` is for what a fight has thrown: it does not come back.
   */
  onFall?: 'keep' | 'drop';
}

export interface HazardContext {
  playerX: number;
  playerSpeed: number;
  /** On the road: the traffic and its clock, which is all that the things of the road depend on, and his lane. */
  traffic?: Traffic;
  clock?: number;
  lane?: number;
}

/** What the player is expected to do about an obstacle. Used by docs, tests and the bot. */
export type Answer = 'jump' | 'duck' | 'sprint' | 'sprint-jump' | 'stomp' | 'avoid' | 'none';

/**
 * Obstacles by name. A level places "rolling-chair" and the code looks the behaviour
 * up here, so adding an obstacle type never touches the level loader.
 */
export interface HazardKind {
  name: string;
  answer: Answer;
  /** Footprint, for the view and for waking it up. */
  w: number;
  h: number;
  /** A flat top Adorninho can land on and run across, as a height above the bottom. */
  top?: number;
  init?(h: Hazard): void;
  update?(h: Hazard, dt: number, ctx: HazardContext): void;
  /** The boxes that hurt right now. */
  hurt(h: Hazard): Rect[];
}

const registry = new Map<string, HazardKind>();

export function registerHazard(kind: HazardKind): void {
  registry.set(kind.name, kind);
}

export function hazardKind(name: string): HazardKind {
  const k = registry.get(name);
  if (!k) throw new Error(`Unknown obstacle "${name}". Known: ${[...registry.keys()].join(', ')}`);
  return k;
}

export function hazardKinds(): HazardKind[] {
  return [...registry.values()];
}

export function createHazard(def: HazardDef): Hazard {
  const kind = hazardKind(def.kind);
  const h: Hazard = { def, kind, x: def.x, y: def.y, age: 0, awake: false, spent: false, data: {} };
  kind.init?.(h);
  return h;
}

/** A box standing on the ground: w wide, h tall, inset a little so near misses are forgiven. */
export function groundBox(h: Hazard, inset = 2, lower = 0): Rect[] {
  return [{ x: h.x + inset, y: h.y - h.kind.h + inset + lower, w: h.kind.w - inset * 2, h: h.kind.h - inset - lower }];
}

// --- grey-box obstacles, used by the test track ---

registerHazard({
  name: 'box',
  answer: 'jump',
  w: 16,
  h: 16,
  hurt: (h) => groundBox(h),
});

registerHazard({
  name: 'tall-box',
  answer: 'jump',
  w: 16,
  h: 30,
  hurt: (h) => groundBox(h),
});

/** A bar across the lane at head height. Its bottom edge leaves room to slide under. */
registerHazard({
  name: 'bar',
  answer: 'duck',
  w: 20,
  h: 120,
  hurt: (h) => [{ x: h.x + 2, y: h.y - 24 - 120, w: 16, h: 120 }],
});

registerHazard({
  name: 'long-bar',
  answer: 'duck',
  w: 72,
  h: 120,
  hurt: (h) => [{ x: h.x + 2, y: h.y - 24 - 120, w: 68, h: 120 }],
});

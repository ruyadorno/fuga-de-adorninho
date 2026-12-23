import beach from './beachSizes.json';
import city from './hazardSizes.json';
import jungle from './jungleSizes.json';

/** Something to stand on, as the art builders write it (jungleSizes.json, beachSizes.json). */
export interface PerchSize {
  w: number;
  /** Its height above the ground, when it has one of its own. */
  top?: number;
  /** Solid all the way down: its side is a wall. */
  block?: boolean;
  /** Solid for this many pixels below its top, and open under that. */
  slab?: number;
  hammock?: boolean;
  rotten?: boolean;
  sinks?: boolean;
  /** What is put down with it: each a name and how far from its left edge. */
  with?: Array<[string, number]>;
}

/** Everything the forest and the beach have to stand on, by name. */
export const PERCHES = { ...jungle.perches, ...beach.perches } as unknown as Record<string, PerchSize>;

/** The footprint of every obstacle a trail can place: the forest's, the beach's and the city's. */
export const HAZARD_SIZES = { ...city, ...jungle.hazards, ...beach.hazards } as unknown as Record<string, [number, number]>;

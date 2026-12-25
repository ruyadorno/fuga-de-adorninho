import type { TrafficDef } from './traffic';
import type { Solid } from './types';
import type { VineDef } from './vine';
import type { WayStep } from './wayBot';

/** An obstacle placed in a level. x is its left edge, y the ground it stands on (its bottom). */
export interface HazardDef {
  kind: string;
  x: number;
  y: number;
  props?: Readonly<Record<string, number | string | boolean>>;
}

/** `life` is an extra life, hidden somewhere hard to reach. */
export type PickupKind = 'pao' | 'hibiscus' | 'life';

/** A collectible. x and y are its centre. */
export interface PickupDef {
  kind: PickupKind;
  x: number;
  y: number;
  /** On the road: the vehicle it rides with. Then x is measured from that vehicle's tail. */
  on?: number;
}

/** A decoration placed by the level. x is its centre, y its bottom. */
export interface SceneryDef {
  name: string;
  x: number;
  y: number;
}

export interface Level {
  id: string; // "1-1"
  width: number;
  height: number;
  /** Where Adorninho starts: centre of his feet. */
  spawn: { x: number; y: number };
  solids: Solid[];
  hazards: HazardDef[];
  pickups: PickupDef[];
  /** x positions. Passing one saves it; a fall restarts from the last one passed. */
  checkpoints: number[];
  /** Reaching this x clears the phase. */
  finishX: number;
  /** Seconds. Finishing faster earns a time bonus. */
  parTime: number;
  /**
   * Seconds the phase takes when nothing is lost in it: the time of its written way, or of a
   * sprint from end to end where the way is his to choose. The sticker "Early for once" is
   * measured against it. A level with none cannot give that sticker.
   */
  fastTime?: number;
  /** Named x positions the scenery or the scene can use, such as where the lobby begins. */
  marks: Record<string, number>;
  scenery: SceneryDef[];
  /**
   * The road of Scenario 2. With it the phase has no ground: he starts on a vehicle, the
   * vehicles' roofs are the only solids, and it ends on the last vehicle, not at an x.
   */
  traffic?: TrafficDef;
  /** The hour the road is painted in: "night" or "dawn". */
  light?: string;
  /** The vines of the forest of Scenario 3. */
  vines?: VineDef[];
  /** The way through a forest phase, press by press: what the test bot plays. */
  way?: WayStep[];
  /** A boss fight: an endless run, where new ground pays no points. */
  fight?: boolean;
}

export function countPickups(level: Level, kind: PickupKind): number {
  return level.pickups.filter((p) => p.kind === kind).length;
}

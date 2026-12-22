import { GROUND_Y } from '../levels/testTrack';
import './hazards-phase1';
import type { HazardDef, Level, SceneryDef } from './level';
import PERCHES from './platformSizes.json';
import type { Solid } from './types';
import { type WayStep, parseWay } from './wayBot';

/**
 * A stretch of a boss fight: a short piece of level with nothing of the boss in it. The
 * fight lays it ahead of him, out of the view, when its turn comes. It is written from its
 * own start (x 0), with the way through it press by press, so that it can be measured the
 * way a forest phase is: how early and how late each press still works.
 */
export interface Piece {
  name: string;
  /** From its start to where the fight goes on. Flat ground follows its last thing. */
  length: number;
  /** Things to stand on, from platformSizes.json: its name, its left edge, and how much higher than its own height. */
  perches: ReadonlyArray<readonly [name: string, x: number, up?: number]>;
  /** Obstacles standing on the street: the kind and its left edge. */
  hazards: ReadonlyArray<readonly [kind: string, x: number]>;
  /** Decorations: the name, its centre, and how far above the street. */
  scenery: ReadonlyArray<readonly [name: string, x: number, up?: number]>;
  /** The presses that get him through, as `parseWay` reads them, from the piece's start. */
  way: string;
}

/** A piece put down with its start at x0. */
export interface Laid {
  name: string;
  x0: number;
  end: number;
  solids: Solid[];
  hazards: HazardDef[];
  scenery: SceneryDef[];
  way: WayStep[];
  /** In the forest: where the trail is cut and there is water, from where to where. */
  waters?: Array<[number, number]>;
}

const SIZES = PERCHES as unknown as Record<string, [number, number]>;

export function layPiece(piece: Piece, x0: number): Laid {
  const solids = piece.perches.map(([name, x, up = 0]): Solid => {
    const size = SIZES[name];
    if (!size) throw new Error(`No size for "${name}" in platformSizes.json`);
    return { name, x: x0 + x, y: GROUND_Y - size[1] - up, w: size[0], h: 6, oneWay: true };
  });
  return {
    name: piece.name,
    x0,
    end: x0 + piece.length,
    solids,
    hazards: piece.hazards.map(([kind, x]) => ({ kind, x: x0 + x, y: GROUND_Y })),
    scenery: piece.scenery.map(([name, x, up = 0]) => ({ name, x: x0 + x, y: GROUND_Y - up })),
    way: parseWay(piece.way).map((s) => ({ ...s, x: x0 + (s.x ?? 0) })),
  };
}

/** A piece as a level of its own, entered at a run the way the fight enters it: what the tests measure. */
export function pieceLevel(piece: Piece, lead: number): Level {
  const spawn = 48;
  const laid = layPiece(piece, spawn + lead);
  return {
    id: piece.name,
    width: laid.end + 400,
    height: 240,
    spawn: { x: spawn, y: GROUND_Y },
    solids: [{ x: -64, y: GROUND_Y, w: laid.end + 464, h: 100, name: 'floor' }, ...laid.solids],
    hazards: laid.hazards,
    pickups: [],
    checkpoints: [],
    finishX: laid.end,
    parTime: 0,
    marks: {},
    scenery: laid.scenery,
    way: laid.way,
  };
}

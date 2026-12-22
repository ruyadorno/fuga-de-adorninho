import { GROUND_Y } from '../levels/testTrack';
import type { HazardDef, Level, SceneryDef } from './level';
import type { Laid } from './stretch';
import { Trail, type TrailOp, perchSolid } from './trailPlan';
import type { Solid } from './types';
import { parseWay } from './wayBot';

/**
 * A stretch of the jaguar fight: a short piece of forest written the way a forest phase is,
 * with a Trail (src/game/trailPlan.ts). The writer says what he does and what he comes down
 * on, and each thing is put where that move lands. The fight lays the piece ahead of him,
 * out of the view, when its turn comes: the trail is cut where the piece has water.
 */
export interface TrailPiece {
  name: string;
  /** What the trail put down, in the trail's own places: it starts at x 48. */
  ops: TrailOp[];
  /** The presses that get him through, as `parseWay` reads them. */
  way: string;
  /** Where the fight goes on. */
  end: number;
}

/** Where a trail starts, which is where a piece is measured from. */
const START = 48;

/** Writes a piece. `lead` is how much dry ground it starts with. */
export function writePiece(name: string, plan: (T: Trail) => void, lead = 150): TrailPiece {
  const T = new Trail(name, lead);
  plan(T);
  const done = T.finish();
  return { name, ops: done.ops, way: done.way, end: done.width - 200 };
}

/** A piece put down with its start at x0. Its first and last ground are the trail of the fight itself. */
export function layTrail(piece: TrailPiece, x0: number): Laid {
  const by = x0 - START;
  const floors: Array<[number, number]> = [];
  const solids: Solid[] = [];
  const hazards: HazardDef[] = [];
  const scenery: SceneryDef[] = [];
  for (const [op, ...a] of piece.ops) {
    if (op === 'floor') floors.push([Number(a[0]) + by, Number(a[1]) + by]);
    else if (op === 'stand') solids.push(perchSolid(String(a[0]), Number(a[1]) + by, Number(a[2])));
    else if (op === 'hazard') hazards.push({ kind: String(a[0]), x: Number(a[1]) + by, y: GROUND_Y - Number(a[2]) });
    else if (op === 'scenery') scenery.push({ name: String(a[0]), x: Number(a[1]) + by, y: GROUND_Y - Number(a[2]) });
    else if (op !== 'mark') throw new Error(`A piece of a fight cannot have a "${op}"`);
  }
  const waters: Array<[number, number]> = [];
  for (let i = 0; i + 1 < floors.length; i++) waters.push([floors[i]![1], floors[i + 1]![0]]);
  // Islands in the river are ground of their own. The banks belong to the trail the piece is laid in.
  const islands = floors.slice(1, -1).map(([a, b]): Solid => ({ name: 'floor', x: a, y: GROUND_Y, w: b - a, h: 100 }));
  return { name: piece.name, x0, end: piece.end + by, solids: [...islands, ...solids], hazards, scenery, way: parseWay(piece.way).map((s) => (s.x === undefined ? s : { ...s, x: s.x + by })), waters };
}

/** A piece as a level of its own, entered at a run from its start: what the tests and the builder measure. */
export function trailPieceLevel(piece: TrailPiece): Level {
  const laid = layTrail(piece, START);
  const waters = laid.waters ?? [];
  const first = waters[0]?.[0] ?? laid.end + 400;
  const solids: Solid[] = [{ name: 'floor', x: -64, y: GROUND_Y, w: first + 64, h: 100 }];
  const last = waters[waters.length - 1];
  if (last) solids.push({ name: 'floor', x: last[1], y: GROUND_Y, w: laid.end + 400 - last[1], h: 100 });
  return {
    id: piece.name,
    width: laid.end + 400,
    height: 240,
    spawn: { x: START, y: GROUND_Y },
    solids: [...solids, ...laid.solids],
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

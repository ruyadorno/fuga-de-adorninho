import { hazardKind } from './hazards';
import type { HazardDef, Level, PickupDef, SceneryDef } from './level';
import type { Solid } from './types';

/** The parts of a Tiled JSON map this game reads. Levels open and edit in the Tiled editor. */
interface TiledProperty {
  name: string;
  type?: string;
  value: string | number | boolean;
}
interface TiledObject {
  name: string;
  x: number;
  y: number;
  width?: number;
  height?: number;
  point?: boolean;
  properties?: TiledProperty[];
}
interface TiledLayer {
  name: string;
  type: string;
  objects?: TiledObject[];
}
export interface TiledMap {
  width: number;
  height: number;
  tilewidth: number;
  tileheight: number;
  properties?: TiledProperty[];
  layers: TiledLayer[];
}

function props(list: TiledProperty[] | undefined): Record<string, string | number | boolean> {
  const out: Record<string, string | number | boolean> = {};
  for (const p of list ?? []) out[p.name] = p.value;
  return out;
}

/**
 * Reads a level from a Tiled map. Object layers, by name:
 * - solids: rectangles to stand on. Property `oneWay` makes a platform he can jump up through.
 * - hazards: rectangles named after an obstacle kind ("desk", "rolling-chair"). The rectangle is
 *   the obstacle's footprint; its bottom edge is the ground it stands on.
 * - pickups: points named "pao", "hibiscus" or "life".
 * - marks: points named "spawn", "checkpoint", "finish", or anything else the scenery wants.
 * - scenery: points named after a decoration, drawn but never touched. A point named
 *   "place:street" changes the backdrop from there on (see src/views/backdrop.ts).
 *   "floor:wave" changes the pavement from there on: "sp", "wave" or "concrete".
 */
export function parseTiledLevel(map: TiledMap): Level {
  const layer = (name: string): TiledObject[] => map.layers.find((l) => l.name === name && l.type === 'objectgroup')?.objects ?? [];
  const mapProps = props(map.properties);

  const solids: Solid[] = layer('solids').map((o) => {
    const s: Solid = { x: o.x, y: o.y, w: o.width ?? 0, h: o.height ?? 0 };
    if (props(o.properties).oneWay === true) s.oneWay = true;
    if (o.name) s.name = o.name;
    return s;
  });

  const hazards: HazardDef[] = layer('hazards').map((o) => {
    hazardKind(o.name); // throws on a name the game does not know
    const def: HazardDef = { kind: o.name, x: o.x, y: o.y + (o.height ?? 0) };
    if (o.properties?.length) def.props = props(o.properties);
    return def;
  });
  hazards.sort((a, b) => a.x - b.x);

  const pickups: PickupDef[] = layer('pickups').map((o) => {
    if (o.name !== 'pao' && o.name !== 'hibiscus' && o.name !== 'life') throw new Error(`Unknown pickup "${o.name}"`);
    return { kind: o.name, x: o.x, y: o.y };
  });

  const marks: Record<string, number> = {};
  const checkpoints: number[] = [];
  let spawn: { x: number; y: number } | undefined;
  let finishX: number | undefined;
  for (const o of layer('marks')) {
    if (o.name === 'spawn') spawn = { x: o.x, y: o.y };
    else if (o.name === 'checkpoint') checkpoints.push(o.x);
    else if (o.name === 'finish') finishX = o.x;
    else marks[o.name] = o.x;
  }
  if (!spawn) throw new Error('The level has no "spawn" mark');
  if (finishX === undefined) throw new Error('The level has no "finish" mark');
  checkpoints.sort((a, b) => a - b);

  const scenery: SceneryDef[] = layer('scenery').map((o) => ({ name: o.name, x: o.x, y: o.y }));

  return {
    id: String(mapProps.id ?? '?'),
    width: map.width * map.tilewidth,
    height: map.height * map.tileheight,
    spawn,
    solids,
    hazards,
    pickups,
    checkpoints,
    finishX,
    parTime: Number(mapProps.parTime ?? 60),
    marks,
    scenery,
  };
}

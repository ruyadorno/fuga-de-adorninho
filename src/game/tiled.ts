import './beachThings';
import './jungleThings';
import './roadThings';
import { hazardKind } from './hazards';
import type { HazardDef, Level, PickupDef, SceneryDef } from './level';
import { type RouteStep, type SpeedKey, type TrafficDef, type VehicleDef, laneRoad, vehicleKind } from './traffic';
import { TUNING } from '../tuning';
import type { Solid } from './types';
import { parseWay } from './wayBot';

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
 *   In the forest `hammock` makes it throw him, `rotten` lets a dive through it and `sinks`
 *   takes it under water a moment after he lands.
 * - hazards: rectangles named after an obstacle kind ("desk", "rolling-chair"). The rectangle is
 *   the obstacle's footprint; its bottom edge is the ground it stands on.
 * - pickups: points named "pao", "hibiscus" or "life".
 * - marks: points named "spawn", "checkpoint", "finish", or anything else the scenery wants.
 * - vines: points where a vine of the forest hangs from, with its `length`.
 * - scenery: points named after a decoration, drawn but never touched. A point named
 *   "place:street" changes the backdrop from there on (see src/views/backdrop.ts).
 *   "floor:wave" changes the pavement from there on: "sp", "wave" or "concrete".
 *
 * A forest map of Scenario 3 has a `way` property: the presses that get through it, for the
 * test bot (see wayBot.ts).
 *
 * A map with a `traffic` layer is a road of Scenario 2 (see parseTraffic below). It has
 * no solids and no marks: he starts on a vehicle and the phase ends on one.
 */
export function parseTiledLevel(map: TiledMap): Level {
  const layer = (name: string): TiledObject[] => map.layers.find((l) => l.name === name && l.type === 'objectgroup')?.objects ?? [];
  const mapProps = props(map.properties);

  const solids: Solid[] = layer('solids').map((o) => {
    const s: Solid = { x: o.x, y: o.y, w: o.width ?? 0, h: o.height ?? 0 };
    const p = props(o.properties);
    if (p.oneWay === true) s.oneWay = true;
    if (p.hammock === true) s.hammock = true;
    if (p.rotten === true) s.rotten = true;
    if (p.sinks === true) s.sinks = true;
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

  const road = parseTraffic(layer('traffic'), mapProps);
  if (road) {
    // What lives on the road: each thing names the vehicle it goes with by its tag.
    for (const o of layer('things')) {
      hazardKind(o.name);
      const p = { ...props(o.properties) };
      if (p.on !== undefined) p.on = road.index(String(p.on));
      if (p.cue !== undefined) p.cue = road.index(String(p.cue));
      hazards.push({ kind: o.name, x: o.x, y: o.y, props: p });
    }
  }

  const pickups: PickupDef[] = layer('pickups').map((o) => {
    if (o.name !== 'pao' && o.name !== 'hibiscus' && o.name !== 'life') throw new Error(`Unknown pickup "${o.name}"`);
    const def: PickupDef = { kind: o.name, x: o.x, y: o.y };
    const on = props(o.properties).on;
    if (road && on !== undefined) {
      // It rides on a vehicle: the map shows where it is when the clock starts.
      def.on = road.index(String(on));
      def.x = o.x - road.def.vehicles[def.on]!.x;
    }
    return def;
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
  if (road) {
    const first = road.def.vehicles[road.def.start]!;
    const roof = vehicleKind(first.kind).decks[0]!;
    spawn = { x: first.x + roof.x0, y: laneRoad(road.def.road, first.lane) - roof.top };
    finishX = Infinity;
  }
  if (!spawn) throw new Error('The level has no "spawn" mark');
  if (finishX === undefined) throw new Error('The level has no "finish" mark');
  checkpoints.sort((a, b) => a - b);

  const scenery: SceneryDef[] = layer('scenery').map((o) => ({ name: o.name, x: o.x, y: o.y }));

  const level: Level = {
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
  if (road) level.traffic = road.def;
  // A phase written as its way says how long that way takes. One with floors says nothing: the way
  // is his to choose there, and no way is faster than a sprint from end to end.
  if (mapProps.fastTime !== undefined) level.fastTime = Number(mapProps.fastTime);
  else if (Number.isFinite(finishX)) level.fastTime = (finishX - spawn.x) / TUNING.sprintSpeed;
  const vines = layer('vines').map((o) => ({ x: o.x, y: o.y, length: Number(props(o.properties).length ?? 100) }));
  if (vines.length) level.vines = vines;
  if (mapProps.way !== undefined) level.way = parseWay(String(mapProps.way));
  if (mapProps.light !== undefined) level.light = String(mapProps.light);
  return level;
}

/** "0:-14 12:-30" is a speed of -14 from the start, changing evenly to -30 by second 12. */
function parseKeys(text: unknown): SpeedKey[] {
  return String(text ?? '')
    .split(/\s+/)
    .filter(Boolean)
    .map((pair) => {
      const [at, v] = pair.split(':').map(Number);
      if (at === undefined || v === undefined || Number.isNaN(at) || Number.isNaN(v)) throw new Error(`Bad speed key "${pair}"`);
      return { at, v };
    });
}

/**
 * Reads the `traffic` layer: one rectangle per vehicle, named "<kind>:<paint>" and placed
 * where it is when the clock starts. Properties of a vehicle:
 * - lane: 0 near, 1 far, 0.5 the corridor between them
 * - tag: the name other things call it by
 * - keys: its own speed over time, on top of its lane's ("4:0 5:-60 8:0")
 * - role: "start" or "finish"
 * - checkpoint: landing on it saves his place; the value is the clock a fall goes back to
 * - exit: the moment of the clock it leaves the road
 *
 * The `things` layer holds what lives on the road (see roadThings.ts), each named by its
 * kind, with `on` set to the tag of the vehicle it goes with (and `cue` to the tag of the one
 * whose roof he has to touch to set it off, if it waits for that).
 *
 * Properties of the map: road (the near lane's road line), pace, roadSpeed, laneNear and
 * laneFar (speed keys), and route, the intended way as tags in order. A step of the route
 * can name a deck ("lorry.1"), the jump ("car:hop"), a sprint ("car!") and how far along
 * the roof the way comes down ("coach@118") and when by the clock ("coach~12.5").
 */
function parseTraffic(objects: TiledObject[], mapProps: Record<string, string | number | boolean>): { def: TrafficDef; index(tag: string): number } | undefined {
  if (objects.length === 0) return undefined;
  const tags = new Map<string, number>();
  const index = (tag: string): number => {
    const i = tags.get(tag);
    if (i === undefined) throw new Error(`No vehicle is tagged "${tag}"`);
    return i;
  };
  const vehicles: VehicleDef[] = [];
  const checkpoints: TrafficDef['checkpoints'] = [];
  let start: number | undefined;
  let finish: number | undefined;
  objects.forEach((o, i) => {
    const [kind, paint] = o.name.split(':') as [string, string | undefined];
    vehicleKind(kind); // throws on a vehicle the game does not know
    const p = props(o.properties);
    const v: VehicleDef = { kind, paint: paint ?? '', lane: Number(p.lane ?? 0), x: o.x };
    const keys = parseKeys(p.keys);
    if (keys.length) v.keys = keys;
    if (p.exit !== undefined) v.exit = Number(p.exit);
    vehicles.push(v);
    if (p.tag !== undefined) tags.set(String(p.tag), i);
    if (p.role === 'start') start = i;
    if (p.role === 'finish') finish = i;
    if (p.checkpoint !== undefined) checkpoints.push({ vehicle: i, at: Number(p.checkpoint) });
  });
  if (start === undefined) throw new Error('No vehicle has the role "start"');
  if (finish === undefined) throw new Error('No vehicle has the role "finish"');
  checkpoints.sort((a, b) => a.at - b.at);
  const route: RouteStep[] = String(mapProps.route ?? '')
    .split(/\s+/)
    .filter(Boolean)
    .map((token) => {
      const m = /^([^.:!@~]+)(?:\.(\d+))?(?::(full|hop|walk))?(!)?(?:@([\d.]+))?(?:~([\d.]+))?$/.exec(token);
      if (!m) throw new Error(`Bad route step "${token}"`);
      const step: RouteStep = { vehicle: index(m[1]!) };
      if (m[2] !== undefined) step.deck = Number(m[2]);
      if (m[3] === 'full' || m[3] === 'hop' || m[3] === 'walk') step.jump = m[3];
      if (m[4]) step.sprint = true;
      if (m[5] !== undefined) step.land = Number(m[5]);
      if (m[6] !== undefined) step.at = Number(m[6]);
      return step;
    });
  const def: TrafficDef = {
    road: Number(mapProps.road ?? 226),
    lanes: [parseKeys(mapProps.laneNear), parseKeys(mapProps.laneFar)],
    vehicles,
    pace: Number(mapProps.pace ?? 0),
    roadSpeed: Number(mapProps.roadSpeed ?? 480),
    start,
    finish,
    checkpoints,
    route,
  };
  return { def, index };
}

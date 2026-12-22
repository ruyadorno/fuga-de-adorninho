import { ROAD } from '../tuning';
import type { Solid } from './types';
import SIZES from './vehicleSizes.json';

/** A speed at a moment of the phase clock. Between two keys the speed changes evenly; outside them it holds. */
export interface SpeedKey {
  at: number;
  v: number;
}

/** The speed a list of keys gives at time t. No keys means standing still. */
export function speedAt(keys: readonly SpeedKey[], t: number): number {
  if (keys.length === 0) return 0;
  const first = keys[0]!;
  if (t <= first.at) return first.v;
  for (let i = 1; i < keys.length; i++) {
    const a = keys[i - 1]!;
    const b = keys[i]!;
    if (t <= b.at) return b.at === a.at ? b.v : a.v + ((b.v - a.v) * (t - a.at)) / (b.at - a.at);
  }
  return keys[keys.length - 1]!.v;
}

/** How far something moving by those keys has gone between the start of the clock and time t. */
export function travelled(keys: readonly SpeedKey[], t: number): number {
  if (keys.length === 0 || t <= 0) return 0;
  let sum = 0;
  let from = 0;
  let v = speedAt(keys, 0);
  for (const k of keys) {
    if (k.at <= from) continue;
    const to = Math.min(k.at, t);
    const end = speedAt(keys, to);
    sum += ((v + end) / 2) * (to - from);
    from = to;
    v = end;
    if (to >= t) return sum;
  }
  return sum + v * (t - from);
}

/** A flat top to stand on: from x0 to x1 behind the vehicle's tail, `top` pixels above the road. */
export interface Deck {
  x0: number;
  x1: number;
  top: number;
}

/** What tools/art/build_road.py knows about a vehicle's picture. */
export interface VehicleKind {
  w: number;
  h: number;
  decks: Deck[];
  /** Where the tail lamp is in the picture, from its top left corner. */
  tail?: readonly [number, number];
  head?: readonly [number, number];
  /** Seconds it puts up with being stood on before it speeds away: the motoboy. */
  shy?: number;
  /** Its roof throws him up again: the Kombi with a mattress. */
  bouncy?: boolean;
}

type RawKind = { w: number; h: number; decks: number[][]; tail?: number[]; head?: number[]; shy?: number; bouncy?: boolean };

/** Every vehicle the road knows, by kind: "hatch", "suv+box", "lorry+crate". */
export const VEHICLES: Readonly<Record<string, VehicleKind>> = Object.fromEntries(
  Object.entries(SIZES as Record<string, RawKind>).map(([name, k]) => {
    const kind: VehicleKind = { w: k.w, h: k.h, decks: k.decks.map(([x0, x1, top]) => ({ x0: x0!, x1: x1!, top: top! })) };
    if (k.tail) kind.tail = [k.tail[0]!, k.tail[1]!];
    if (k.head) kind.head = [k.head[0]!, k.head[1]!];
    if (k.shy !== undefined) kind.shy = k.shy;
    if (k.bouncy) kind.bouncy = true;
    return [name, kind];
  }),
);

export function vehicleKind(name: string): VehicleKind {
  const kind = VEHICLES[name];
  if (!kind) throw new Error(`Unknown vehicle "${name}". Known: ${Object.keys(VEHICLES).join(', ')}`);
  return kind;
}

/** One vehicle of a phase. */
export interface VehicleDef {
  kind: string;
  /** Which paint job of that kind: "red", "litoral". The picture is `${kind}:${paint}`. */
  paint: string;
  /** 0 is the near lane, 1 the far one. 0.5 is the corridor between them, where the motoboys ride. */
  lane: number;
  /** Where its tail is when the clock starts. */
  x: number;
  /** Its own speed on top of its lane's: braking, catching up, overtaking. */
  keys?: SpeedKey[];
  /** The moment it leaves the road at an exit, indicator blinking beforehand. Near lane only. */
  exit?: number;
}

/** The moving road of a phase. Where everything is depends only on the phase clock. */
export interface TrafficDef {
  /** The line the near lane's tyres run on. */
  road: number;
  /** The speed of each lane over time, against the average of the traffic. */
  lanes: [SpeedKey[], SpeedKey[]];
  vehicles: VehicleDef[];
  /** The view never moves slower than this. Slower than it, he drifts toward the left edge. */
  pace: number;
  /** How fast the land goes by, for the scenery. It changes nothing in the rules. */
  roadSpeed: number;
  /** The vehicle he starts on, and the one that ends the phase. */
  start: number;
  finish: number;
  /** Vehicles that save his place, each with the moment of the clock a fall rewinds to. */
  checkpoints: Array<{ vehicle: number; at: number }>;
  /** The intended way through, vehicle by vehicle, for the bot and the fairness tests. */
  route: RouteStep[];
  /** How far from the left edge he sits, when the phase wants another place than the road's own: a boss needs the room. */
  lead?: number;
}

/** One jump of the intended way: the vehicle to land on, which of its decks, and how. */
export interface RouteStep {
  vehicle: number;
  deck?: number;
  jump?: 'full' | 'hop' | 'walk';
  sprint?: boolean;
  /** How far past the start of the deck the way comes down. Sooner than that is too soon to jump. */
  land?: number;
  /** When the way comes down there, by the phase clock. A roof that brakes can offer the same landing twice. */
  at?: number;
}

export interface Vehicle {
  def: VehicleDef;
  kind: VehicleKind;
  index: number;
  x: number;
  v: number;
  /** The line its tyres run on. */
  road: number;
  /** Brake lights on: it is slowing down, or is about to. */
  braking: boolean;
  /** When he first stood on it, for the ones that do not put up with that. */
  steppedAt?: number;
  /** It is speeding away and is no longer something to stand on. */
  gone: boolean;
  /** Its indicator is blinking: it is about to leave the road, or is leaving. */
  indicator: boolean;
  /** How far it has slid toward the verge on its way out, in pixels down the view. */
  drop: number;
  /** It has left the road for good. */
  away: boolean;
  /** Something is leaning on it: it rocks. */
  rock?: boolean;
  /**
   * Somebody else is at the wheel: a boss fight says where it is and how fast it goes, as
   * of a moment of the clock. From then on it keeps that speed until it is told otherwise.
   */
  driven?: Driven;
  solids: Solid[];
}

/** Where a vehicle with somebody else at its wheel is, as of a moment of the clock, and what it shows. */
export interface Driven {
  x: number;
  v: number;
  at: number;
  braking: boolean;
  drop: number;
  /** Its indicator is blinking. */
  indicator?: boolean;
  /** It rocks: something is leaning on it. */
  rock?: boolean;
  /** It is still to be seen, but nobody can stand on it any more: it is leaving the road. */
  hollow?: boolean;
  /** It is off the road and out of the picture. */
  away?: boolean;
}

const AWAY = 100_000;

/** Is whatever follows these speed keys slowing now, or about to? Brake lights come on a moment before. */
function isSlowing(keys: readonly SpeedKey[], clock: number): boolean {
  return keys.length > 0 && (speedAt(keys, clock + 0.05) < speedAt(keys, clock) - 0.01 || speedAt(keys, clock + ROAD.brakeWarning) < speedAt(keys, clock) - 1);
}

/** The road line of a lane: the far lane is drawn higher, and its roofs are higher with it. */
export function laneRoad(road: number, lane: number): number {
  return road - lane * ROAD.farLane;
}

/** All the vehicles of a phase at one moment, and the roofs they offer. */
export class Traffic {
  readonly vehicles: Vehicle[];
  readonly solids: Solid[] = [];
  clock = 0;
  private owner = new Map<Solid, Vehicle>();

  constructor(readonly def: TrafficDef) {
    this.vehicles = def.vehicles.map((d, index) => {
      const kind = vehicleKind(d.kind);
      const road = laneRoad(def.road, d.lane);
      const v: Vehicle = { def: d, kind, index, x: d.x, v: 0, road, braking: false, gone: false, indicator: false, drop: 0, away: false, solids: [] };
      for (const deck of kind.decks) {
        const s: Solid = { x: d.x + deck.x0, y: road - deck.top, w: deck.x1 - deck.x0, h: 6, oneWay: true, name: d.kind, vx: 0, lane: d.lane };
        if (kind.bouncy) s.bounce = true;
        v.solids.push(s);
        this.solids.push(s);
        this.owner.set(s, v);
      }
      return v;
    });
    this.set(0);
  }

  private laneKeys(lane: number): readonly SpeedKey[] {
    return lane === 0 ? this.def.lanes[0] : lane === 1 ? this.def.lanes[1] : [];
  }

  /** The speed of a vehicle at a moment: its lane's plus its own. */
  speedOf(v: Vehicle, t: number): number {
    return speedAt(this.laneKeys(v.def.lane), t) + speedAt(v.def.keys ?? [], t);
  }

  /** Puts every vehicle where it is at this moment of the clock. */
  set(clock: number): void {
    this.clock = clock;
    const lanes = [travelled(this.def.lanes[0], clock), travelled(this.def.lanes[1], clock)];
    const speeds = [speedAt(this.def.lanes[0], clock), speedAt(this.def.lanes[1], clock)];
    const slowing = this.def.lanes.map((keys) => isSlowing(keys, clock));
    for (const v of this.vehicles) {
      if (v.driven) {
        const d = v.driven;
        v.x = d.x + d.v * (clock - d.at);
        v.v = d.v;
        v.braking = d.braking;
        v.drop = d.drop;
        v.indicator = d.indicator ?? false;
        v.away = d.away ?? false;
        v.rock = d.rock ?? false;
        v.gone = d.hollow ?? false;
        v.solids.forEach((s, i) => {
          const deck = v.kind.decks[i]!;
          s.x = v.x + deck.x0;
          // Leaning toward the other lane, up the view, does not lift its roofs.
          s.y = d.hollow || d.away ? AWAY : v.road + Math.max(0, v.drop) - deck.top;
          s.vx = v.v;
        });
        continue;
      }
      const own = v.def.keys ?? [];
      const lane = v.def.lane === 0 ? 0 : v.def.lane === 1 ? 1 : -1;
      v.x = v.def.x + (lane < 0 ? 0 : lanes[lane]!) + (own.length ? travelled(own, clock) : 0);
      v.v = (lane < 0 ? 0 : speeds[lane]!) + (own.length ? speedAt(own, clock) : 0);
      const exit = v.def.exit;
      v.indicator = exit !== undefined && clock >= exit - ROAD.exitWarning;
      v.drop = 0;
      v.away = false;
      v.rock = false;
      if (exit !== undefined && clock > exit) {
        // Off at the exit: toward the verge, which is toward us, and slower all the time.
        const since = clock - exit;
        const u = Math.min(1, since / ROAD.exitTime);
        v.drop = ROAD.exitDrop * u * u;
        v.x -= ROAD.exitBack * since * since;
        v.v -= 2 * ROAD.exitBack * since;
        v.away = u >= 1;
      }
      v.gone = v.steppedAt !== undefined && v.kind.shy !== undefined && clock - v.steppedAt >= v.kind.shy;
      if (v.gone) {
        // He has had enough: he opens the throttle and is off the right of the view in a moment.
        const since = clock - v.steppedAt! - v.kind.shy!;
        v.x += 0.5 * ROAD.riderAway * since * since;
        v.v += ROAD.riderAway * since;
      }
      // Its own brakes, or its whole lane's: when a lane slows, every tail light in it comes on.
      v.braking = (own.length > 0 && isSlowing(own, clock)) || (lane >= 0 && slowing[lane]!);
      v.solids.forEach((s, i) => {
        const deck = v.kind.decks[i]!;
        s.x = v.x + deck.x0;
        s.y = v.gone || v.away ? AWAY : v.road + v.drop - deck.top;
        s.vx = v.v;
      });
    }
  }

  /** Back to an earlier moment, as after a fall: whatever was disturbed is as it was. */
  rewind(clock: number): void {
    for (const v of this.vehicles) v.steppedAt = undefined;
    this.set(clock);
  }

  /** The vehicle a roof belongs to. */
  ownerOf(s: Solid): Vehicle | undefined {
    return this.owner.get(s);
  }

  /**
   * Takes the wheel of a vehicle: from this moment of the clock it is at x and moves at v,
   * whatever its lane does. How a boss fight moves its lorry.
   */
  drive(index: number, x: number, v: number, at: number, braking = false, drop = 0, more: Pick<Driven, 'indicator' | 'rock' | 'hollow' | 'away'> = {}): void {
    this.vehicles[index]!.driven = { x, v, at, braking, drop, ...more };
  }

  /** Gives a vehicle back to its lane: it is where the clock says again. */
  release(index: number): void {
    this.vehicles[index]!.driven = undefined;
  }

  /** Notes that he is standing on a vehicle. Some do not like it. */
  touch(v: Vehicle): void {
    if (v.steppedAt === undefined) v.steppedAt = this.clock;
  }

  /** A copy to look ahead with, which the original never notices. */
  fork(): Traffic {
    const copy = new Traffic(this.def);
    this.vehicles.forEach((v, i) => {
      copy.vehicles[i]!.steppedAt = v.steppedAt;
      if (v.driven) copy.vehicles[i]!.driven = { ...v.driven };
    });
    copy.set(this.clock);
    return copy;
  }
}

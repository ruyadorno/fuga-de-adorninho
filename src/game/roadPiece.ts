import { ROAD, TRUCK, TUNING } from '../tuning';
import { registerHazard } from './hazards';
import type { Level } from './level';
import { Sim } from './sim';
import { laneRoad, vehicleKind } from './traffic';
import type { Solid } from './types';
import { WayBot, type WayStep } from './wayBot';

/**
 * A stretch of the lorry fight: a piece of traffic that takes the place of a few coaches of
 * the line he runs on. Everything in it keeps the speed of its lane, so seen from the
 * coaches it stands still, and it can be written and measured like a piece of level: places
 * are pixels from the tail of the first coach it replaces.
 *
 * Its vehicles are all in the far lane, like the coaches. The near lane is the lorry's.
 */
export interface RoadPiece {
  name: string;
  /** Kind, paint, and where its tail is. */
  vehicles: ReadonlyArray<{ kind: string; paint: string; x: number }>;
  /** Where the tail of the first coach after it is: the line goes on from there. */
  length: number;
  /** The presses that get him through, the first of them on the last coach before the piece. */
  way: WayStep[];
  /**
   * The canopy of a toll plaza crosses the road when he first touches this vehicle of the
   * piece, after the usual warning. Played as written, it goes over him at `x`.
   */
  toll?: { cue: number; x: number };
}

/** The line the near lane's tyres run on, as on every road, and the far lane's. */
export const ROAD_LINE = 226;
const FAR_ROAD = laneRoad(ROAD_LINE, 1);
const COACH = vehicleKind('coach');
const DECK = COACH.decks[0]!;
/** From one coach's tail to the next one's. */
export const PERIOD = COACH.w + TRUCK.coachGap;
/** The coach roofs, as a height in the view. */
export const ROOF_Y = FAR_ROAD - DECK.top;
/** A piece as a level of its own has this much of the coach line before its start. */
const LEAD = 2 * PERIOD;
/** How wide the place is where the canopy goes over him: it is gone in a blink. */
const TOLL_W = 8;

// The canopy as the measuring sees it: standing where it goes over him, at its height.
registerHazard({
  name: 'toll-mark',
  answer: 'duck',
  w: TOLL_W,
  h: 120,
  hurt: (h) => [{ x: h.x, y: h.y - 120, w: TOLL_W, h: 120 }],
});

function roofs(kind: string, x: number): Solid[] {
  return vehicleKind(kind).decks.map((d) => ({ name: kind, x: x + d.x0, y: FAR_ROAD - d.top, w: d.x1 - d.x0, h: 6, oneWay: true }));
}

/** A piece as a level of its own, with the coach line before and after it: what the tests measure. */
export function roadPieceLevel(piece: RoadPiece): Level {
  const solids: Solid[] = [];
  for (const i of [-2, -1]) solids.push(...roofs('coach', LEAD + i * PERIOD));
  for (const i of [0, 1, 2]) solids.push(...roofs('coach', LEAD + piece.length + i * PERIOD));
  for (const v of piece.vehicles) solids.push(...roofs(v.kind, LEAD + v.x));
  return {
    id: piece.name,
    width: LEAD + piece.length + 3 * PERIOD,
    height: 240,
    spawn: { x: LEAD - PERIOD + DECK.x0 + 12, y: ROOF_Y },
    solids,
    hazards: piece.toll ? [{ kind: 'toll-mark', x: LEAD + piece.toll.x - TOLL_W / 2, y: FAR_ROAD - ROAD.bridgeClearance }] : [],
    pickups: [],
    checkpoints: [],
    finishX: LEAD + piece.length + DECK.x1 - 20,
    parTime: 0,
    marks: {},
    scenery: [],
    way: piece.way.map((s) => ({ ...s, x: LEAD + (s.x ?? 0) })),
  };
}

/** One coming down of the way, for whoever writes a piece: on what, and how far past the start of that roof. */
export interface Landing {
  kind: string;
  into: number;
  left: number;
  x: number;
}

/**
 * Writes a piece as the way through it, the way a forest phase is written: each vehicle is
 * put where the jump before it comes down, by playing the real rules. It starts with him
 * running on the last coach before the piece.
 */
export class RoadWriter {
  readonly landings: Landing[] = [];
  private sim: Sim;
  private bot = new WayBot();
  private level: Level;
  private vehicles: Array<{ kind: string; paint: string; x: number }> = [];
  private toll?: { cue: number; at: number; x?: number };

  constructor(readonly name: string) {
    this.level = roadPieceLevel({ name, vehicles: [], length: 1_000_000, way: [] });
    this.sim = new Sim(this.level, { lives: 99 });
  }

  /** Where he is, from the start of the piece. */
  get x(): number {
    return this.sim.player.x - LEAD;
  }

  private tick(): void {
    const events = this.sim.step(this.bot.decide(this.sim, TUNING.step), TUNING.step);
    if (this.sim.status !== 'running' || events.some((e) => e.type === 'fall' || e.type === 'hit')) throw new Error(`${this.name}: the way is lost at ${Math.round(this.x)}`);
    if (this.toll && this.toll.x === undefined && this.sim.clock >= this.toll.at) this.toll.x = Math.round(this.x);
  }

  private roof(): Solid {
    const p = this.sim.player;
    const roof = this.sim.surfaceBelow(p.x, p.y);
    if (!roof || !p.grounded) throw new Error(`${this.name}: he is on nothing at ${Math.round(this.x)}`);
    return roof;
  }

  /** Runs on to a place. */
  to(x: number): this {
    while (this.x < x) this.tick();
    return this;
  }

  run(px: number): this {
    return this.to(this.x + px);
  }

  /** Runs to this many pixels before the end of the roof he is on. */
  edge(back = 6): this {
    const roof = this.roof();
    return this.to(roof.x + roof.w - LEAD - back);
  }

  private press(act: WayStep['act']): this {
    this.level.way!.push({ x: this.sim.player.x, act });
    return this;
  }

  hop(): this {
    return this.press('hop');
  }

  jump(): this {
    return this.press('jump');
  }

  sprint(): this {
    return this.press('sprint');
  }

  ease(): this {
    return this.press('run');
  }

  duck(): this {
    return this.press('duck');
  }

  up(): this {
    return this.press('up');
  }

  /** Where the flight he is on, or about to be on, comes down to a height. */
  private flight(y: number): number {
    const sim = this.sim.fork();
    const bot = this.bot.clone();
    for (let i = 0; i < 480; i++) {
      sim.step(bot.decide(sim, TUNING.step), TUNING.step);
      const p = sim.player;
      if (!p.grounded && p.vy > 0 && p.y >= y) return p.x - LEAD;
    }
    throw new Error(`${this.name}: nothing comes down to ${y} after ${Math.round(this.x)}`);
  }

  private park(kind: string, paint: string, x: number): void {
    const last = this.vehicles[this.vehicles.length - 1];
    const least = last ? last.x + vehicleKind(last.kind).w + 2 : -TRUCK.coachGap + 2;
    if (x < least) throw new Error(`${this.name}: the ${kind} at ${x} would be inside what is before it (room from ${least})`);
    this.vehicles.push({ kind, paint, x });
    for (const s of roofs(kind, LEAD + x)) {
      this.level.solids.push(s);
      this.sim.addSolid(s);
    }
  }

  /** Plays on until he has come down, and notes on what. */
  private land(): void {
    for (let i = 0; i < 480 && (i < 2 || !this.sim.player.grounded); i++) this.tick();
    const roof = this.roof();
    this.landings.push({ kind: roof.name ?? '', into: Math.round(this.sim.player.x - roof.x), left: Math.round(roof.x + roof.w - this.sim.player.x), x: Math.round(this.x) });
  }

  /** After a press, or at an edge he walks off: a vehicle put so that he comes down `into` pixels along one of its roofs. */
  onto(kind: string, paint: string, into = 12, deck = 0): this {
    const d = vehicleKind(kind).decks[deck]!;
    this.park(kind, paint, Math.round(this.flight(FAR_ROAD - d.top) - into - d.x0));
    this.land();
    return this;
  }

  /** A vehicle this close behind the last one, wherever that leaves him. Follow it with `down`. */
  close(kind: string, paint: string, gap = 3): this {
    const last = this.vehicles[this.vehicles.length - 1];
    this.park(kind, paint, (last ? last.x + vehicleKind(last.kind).w : -TRUCK.coachGap) + gap);
    return this;
  }

  /** After a press toward something already there: plays on until he is down on it. */
  down(): this {
    this.land();
    return this;
  }

  /** Runs off the end of the roof he is on, down on to whatever is under it: the next roof of a lorry. */
  off(): this {
    const roof = this.roof();
    this.to(roof.x + roof.w - LEAD + TUNING.bodyHalfWidth + 0.5);
    this.land();
    return this;
  }

  /** The canopy is cued by the vehicle he has just come down on. */
  canopy(): this {
    this.toll = { cue: this.vehicles.length - 1, at: this.sim.clock + ROAD.landWarning };
    return this;
  }

  /** After the last press: the coach line goes on from a coach put so that he comes down `into` pixels along its roof. */
  end(into = 30): RoadPiece {
    const length = Math.round(this.flight(ROOF_Y) - into - DECK.x0);
    const last = this.vehicles[this.vehicles.length - 1]!;
    const least = last.x + vehicleKind(last.kind).w + 2;
    if (length < least) throw new Error(`${this.name}: the coach at ${length} would be inside what is before it (room from ${least})`);
    for (let i = 0; i < 3; i++) {
      for (const s of roofs('coach', LEAD + length + i * PERIOD)) {
        this.level.solids.push(s);
        this.sim.addSolid(s);
      }
    }
    this.land();
    this.run(20);
    if (this.toll && this.toll.x === undefined) throw new Error(`${this.name}: the piece ends before its canopy comes`);
    const piece: RoadPiece = { name: this.name, vehicles: this.vehicles, length, way: this.level.way!.map((s) => ({ ...s, x: (s.x ?? 0) - LEAD })) };
    if (this.toll) piece.toll = { cue: this.toll.cue, x: this.toll.x! };
    return piece;
  }
}

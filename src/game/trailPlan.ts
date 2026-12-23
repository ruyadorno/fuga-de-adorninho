import { GROUND_Y } from '../levels/testTrack';
import { JUNGLE, TUNING } from '../tuning';
import './beachThings';
import './hazards-phase1';
import './jungleThings';
import { HAZARD_SIZES, PERCHES } from './kit';
import type { Level } from './level';
import { Sim, type SimEvent } from './sim';
import type { Solid } from './types';
import { WayBot, type WayStep } from './wayBot';

const DT = TUNING.step;
const SWING = (JUNGLE.vineSwing * Math.PI) / 180;

/** Something of the forest or of the beach to stand on, by its name in their sizes: its left edge, and its top above the trail. */
export function perchSolid(name: string, x: number, top: number): Solid {
  const size = PERCHES[name];
  if (!size) throw new Error(`No size for "${name}" in jungleSizes.json or beachSizes.json`);
  const s: Solid = { name, x, y: GROUND_Y - top, w: size.w, h: size.block ? top : (size.slab ?? 6) };
  if (!size.block && !size.slab) s.oneWay = true;
  if (size.hammock) s.hammock = true;
  if (size.rotten) s.rotten = true;
  if (size.sinks) s.sinks = true;
  return s;
}

/** One call for the level builder to make: its method, then what to pass. */
export type TrailOp = [string, ...Array<string | number>];

/**
 * A forest phase written as it is played. The writer says what he does (run this far, hop,
 * hold a jump, dive, let go of the vine) and what he should come down on, and the trail puts
 * each thing where that move lands, with the game's own rules. So a phase is hard by choice:
 * how small a thing is, and where on it he lands, are what the writer sets.
 *
 * What comes out is a list of calls for the level builder (tools/levels/jungle.mjs) and the
 * way, the presses in order, for WayBot and the tests.
 */
export class Trail {
  readonly ops: TrailOp[] = [];
  readonly sim: Sim;
  private bot = new WayBot();
  private way: WayStep[] = [];
  private path: Array<{ x: number; y: number }> = [];

  constructor(id: string, lead = 150) {
    const level: Level = { id, width: 1e6, height: 240, spawn: { x: 48, y: GROUND_Y }, solids: [], hazards: [], pickups: [], checkpoints: [], finishX: 1e9, parTime: 0, marks: {}, scenery: [], vines: [], way: this.way };
    this.sim = new Sim(level, { lives: 1 });
    this.floor(-64, 48 + lead);
    this.ops.push(['mark', 'spawn', 48]);
  }

  /** Where his feet are. */
  get x(): number {
    return this.sim.player.x;
  }

  get up(): number {
    return GROUND_Y - this.sim.player.y;
  }

  private tick(): SimEvent[] {
    const events = this.sim.step(this.bot.decide(this.sim, DT), DT);
    const p = this.sim.player;
    for (const e of events) if (e.type === 'hit' || e.type === 'fall') throw new Error(`The trail loses him (${e.type}) at ${p.x.toFixed(0)}, ${(GROUND_Y - p.y).toFixed(0)} up, after "${this.wayText().split(' ').slice(-4).join(' ')}"`);
    const last = this.path[this.path.length - 1];
    if (!last || Math.hypot(p.x - last.x, p.y - last.y) >= 4) this.path.push({ x: p.x, y: p.y });
    return events;
  }

  private tickUntil(wanted: ReadonlyArray<SimEvent['type']>, what: string, seconds = 6): void {
    for (let time = 0; time < seconds; time += DT) if (this.tick().some((e) => wanted.includes(e.type))) return;
    throw new Error(`${what}: it never happens (he is at ${this.x.toFixed(0)}, ${this.up.toFixed(0)} up)`);
  }

  private floor(x0: number, x1: number): void {
    this.sim.addSolid({ name: 'floor', x: x0, y: GROUND_Y, w: x1 - x0, h: 100 });
    this.ops.push(['floor', x0, x1]);
  }

  private solid(name: string, x: number, top: number): Solid {
    const s = perchSolid(name, x, top);
    this.sim.addSolid(s);
    this.ops.push(['stand', name, x, top]);
    // What comes with it (the room over a restaurant's terrace): the level builder puts those down by itself.
    for (const [other, dx] of PERCHES[name]!.with ?? []) this.sim.addSolid(perchSolid(other, x + dx, PERCHES[other]!.top!));
    return s;
  }

  // --- what he does ---

  /** Goes on for this many pixels with whatever is held. */
  run(px: number): this {
    return this.until(this.x + px);
  }

  until(x: number): this {
    for (let n = 0; this.x < x; n++) {
      if (n > 6000) throw new Error(`He never gets to ${x}`);
      this.tick();
    }
    return this;
  }

  private press(act: WayStep['act'], after: number): this {
    const x = Math.floor(this.x + after) + 1;
    this.way.push({ x, act });
    this.until(x);
    this.tick();
    return this;
  }

  /** Goes on until he next comes down on something: the ground, or whatever is under him. */
  touch(): this {
    this.tickUntil(['land', 'bounce', 'break'], 'Coming down');
    return this;
  }

  /** A tap on Jump, `after` more pixels. */
  hop(after = 0): this {
    return this.press('hop', after);
  }

  /** Jump held. */
  jump(after = 0): this {
    return this.press('jump', after);
  }

  /** Duck: a dive in the air, a slide on the ground. Held until `rise`. */
  duck(after = 0): this {
    return this.press('duck', after);
  }

  rise(after = 0): this {
    return this.press('up', after);
  }

  /** Sprint held, until `ease`. */
  sprint(after = 0): this {
    return this.press('sprint', after);
  }

  ease(after = 0): this {
    return this.press('run', after);
  }

  // --- what he comes down on ---

  /** Where he next comes down through `top` above the trail, played ahead on a copy of the phase. */
  private comesDown(top: number): number {
    const sim = this.sim.fork();
    const bot = this.bot.clone();
    const y = GROUND_Y - top;
    let before = sim.player.y;
    for (let time = 0; time < 8 && sim.status === 'running'; time += DT) {
      sim.step(bot.decide(sim, DT), DT);
      const p = sim.player;
      if (p.vine < 0 && p.vy > 0 && before <= y && p.y >= y) return p.x;
      before = p.y;
    }
    throw new Error(`From ${this.x.toFixed(0)}, ${this.up.toFixed(0)} up he never comes down through ${top} up`);
  }

  /**
   * Puts something to stand on where he comes down, and brings him down on it. `at` is how far
   * in from its left edge his feet land (its middle if not said). `top` is its height above the
   * trail, for the things that have none of their own.
   */
  land(name: string, at?: number, top?: number): this {
    const size = PERCHES[name];
    if (!size) throw new Error(`No size for "${name}" in jungleSizes.json or beachSizes.json`);
    const height = size.top ?? top;
    if (height === undefined) throw new Error(`"${name}" needs a height`);
    const x = Math.round(this.comesDown(height) - (at ?? size.w / 2));
    this.solid(name, x, height);
    this.tickUntil(['land', 'bounce', 'break'], `Coming down on the ${name} at ${x}`);
    return this;
  }

  /** Something to stand on, put by hand: `dx` ahead of him. Nothing checks that he reaches it. */
  put(name: string, dx: number, top?: number): this {
    const size = PERCHES[name];
    const height = size?.top ?? top;
    if (height === undefined) throw new Error(`"${name}" needs a height`);
    this.solid(name, Math.round(this.x + dx), height);
    return this;
  }

  /** Ground where he comes down: an island `w` long, his feet landing `at` pixels on to it. */
  shore(w: number, at = 14): this {
    const x = Math.round(this.comesDown(0) - at);
    this.floor(x, x + w);
    this.tickUntil(['land'], `Coming down on the shore at ${x}`);
    return this;
  }

  private lastFloor(): Solid {
    const floors = this.sim.solids.filter((s) => s.name === 'floor');
    return floors[floors.length - 1]!;
  }

  private floorEnds(end: number): void {
    const last = this.lastFloor();
    last.w = end - last.x;
    for (let i = this.ops.length - 1; i >= 0; i--) {
      if (this.ops[i]![0] !== 'floor') continue;
      this.ops[i]![2] = end;
      break;
    }
  }

  /** More ground: the ground he is on goes on `w` further. */
  more(w: number): this {
    const last = this.lastFloor();
    this.floorEnds(last.x + last.w + w);
    return this;
  }

  /** The ground he is on ends `dx` ahead of him: from there on it is water. */
  bank(dx = 10): this {
    const last = this.lastFloor();
    const end = Math.round(this.x + dx);
    if (end <= last.x) throw new Error(`The ground from ${last.x} to ${last.x + last.w} cannot end at ${end}`);
    this.floorEnds(end);
    return this;
  }

  /** A hole in the ground, `w` wide, that starts `dx` ahead of him. The ground goes on after it. */
  pit(dx: number, w: number): this {
    this.bank(dx);
    const from = Math.round(this.x + dx) + w;
    this.floor(from, from + 16);
    return this;
  }

  /**
   * A vine whose knot is where his hands will be `ahead` pixels further along his flight.
   * He takes it a little before that, as soon as he can reach it.
   */
  vine(length = 100, ahead = 24): this {
    const sim = this.sim.fork();
    const bot = this.bot.clone();
    const to = this.x + ahead;
    for (let time = 0; time < 4 && sim.player.x < to && sim.status === 'running'; time += DT) sim.step(bot.decide(sim, DT), DT);
    const p = sim.player;
    const up = GROUND_Y - p.y;
    if (p.grounded || p.fastFall || p.vine >= 0 || sim.status !== 'running') throw new Error(`No vine can be taken ${ahead} ahead of ${this.x.toFixed(0)}: he is not in the air there, or he is diving`);
    const x = Math.round(p.x + JUNGLE.vineReach + Math.sin(SWING) * length);
    const y = Math.round(p.y - JUNGLE.vineHands - Math.cos(SWING) * length);
    if (y < -60 || y > 80) throw new Error(`A vine of ${length} taken ${up.toFixed(0)} up would hang from ${y}: try another length`);
    this.sim.addVine({ x, y, length });
    this.ops.push(['vine', x, length, y]);
    this.tickUntil(['grab'], `Taking the vine at ${x}`, 1.5);
    return this;
  }

  /** Lets go of the vine with Jump when it has swung this many degrees forward. */
  letGo(degrees: number): this {
    this.way.push({ angle: degrees, act: 'go' });
    this.tickUntil(['release'], 'Letting go of the vine');
    return this;
  }

  /** Drops off the vine with Duck when it has swung this many degrees forward. Duck stays held until `rise`. */
  dropOff(degrees: number): this {
    this.way.push({ angle: degrees, act: 'duck' });
    this.tickUntil(['release'], 'Dropping off the vine');
    return this;
  }

  // --- what is in the way, and what there is to find ---

  /** An obstacle, its left edge `dx` ahead of him, standing `base` above the trail. */
  hazard(kind: string, dx: number, base = 0): this {
    const size = HAZARD_SIZES[kind];
    if (!size) throw new Error(`No size for obstacle "${kind}"`);
    const x = Math.round(this.x + dx);
    this.sim.addHazard({ kind, x, y: GROUND_Y - base });
    this.ops.push(['hazard', kind, x, base]);
    return this;
  }

  /** Forgets the path so far: the next bread starts from here. */
  mark(): this {
    this.path = [];
    return this;
  }

  /** Pão de queijo along the path he took since the last `mark` or `bread`: it shows the next player the move. */
  bread(every = 26): this {
    let gone = every / 2;
    for (let i = 1; i < this.path.length; i++) {
      const a = this.path[i - 1]!;
      const b = this.path[i]!;
      gone += Math.hypot(b.x - a.x, b.y - a.y);
      if (gone < every) continue;
      gone = 0;
      this.ops.push(['pao', Math.round(b.x), Math.round(b.y - 14)]);
    }
    return this.mark();
  }

  /** A hibiscus or a heart right where he is, or `drop` pixels lower: under the bough he has just gone through. */
  prize(kind: 'hibiscus' | 'life', drop = 0): this {
    this.ops.push([kind, Math.round(this.x), Math.round(this.up + 16 - drop)]);
    return this;
  }

  checkpoint(): this {
    if (!this.sim.player.grounded) throw new Error(`A checkpoint in the air at ${this.x.toFixed(0)}`);
    this.ops.push(['mark', 'checkpoint', Math.round(this.x)]);
    return this;
  }

  /** A sign, an animal or a line of advice, `dx` ahead of him. */
  scenery(name: string, dx = 0, up = 0): this {
    this.ops.push(['scenery', name, Math.round(this.x + dx), up]);
    return this;
  }

  hint(key: string, dx = 0): this {
    this.ops.push(['mark', `hint:${key}`, Math.round(this.x + dx)]);
    return this;
  }

  /** The end of the phase, here. */
  finish(): { ops: TrailOp[]; way: string; width: number; seconds: number } {
    const x = Math.round(this.x);
    this.ops.push(['mark', 'finish', x]);
    return { ops: this.ops, way: this.wayText(), width: x + 200, seconds: this.sim.time };
  }

  private wayText(): string {
    return this.way.map((s) => (s.x !== undefined ? `${s.x}:${s.act}` : `v${s.angle}:${s.act}`)).join(' ');
  }
}

import { TUNING } from '../tuning';
import './roadThings';
import { Bot, Dodger } from './bot';
import type { HazardDef, Level, PickupDef } from './level';
import { Sim } from './sim';
import { type RouteStep, type SpeedKey, Traffic, type TrafficDef, type VehicleDef, laneRoad, travelled, vehicleKind } from './traffic';
import { NO_INPUT, type PlayerInput } from './types';

/**
 * A road is written as a way through it: "from this roof, wait a moment, jump to that
 * one". This works out where every vehicle has to start so that each jump of the way
 * lands, by playing the way with the game's own rules. The level builders in
 * tools/levels use it; the game itself only reads the finished map.
 */

/** Something a vehicle does a while after he lands on it. */
export interface Change {
  /** Seconds after his landing. */
  after: number;
  /** Seconds the change of speed takes. */
  over: number;
  /** Its new speed on top of its lane's. Below zero it falls back. */
  to: number;
  /** Seconds it keeps that speed before it picks up again. Left out, it keeps it for good. */
  hold?: number;
  /** Seconds it takes to pick up again. */
  back?: number;
}

/**
 * Something that lives on the road, placed with the vehicle a step lands on: an owl along
 * its roof, a vulture sitting on it, a footbridge that crosses the road while he is there.
 * What each kind does is in roadThings.ts.
 */
export interface PlanThing {
  kind: string;
  /**
   * Seconds after he lands on the vehicle that it appears (or, for what crosses the road,
   * arrives). Below zero it is already on its way when he lands. In play it keeps its time
   * from the roof he was on when it appeared, so it meets him the same way however early or
   * late he is.
   */
  after?: number;

  /** Pixels ahead of the vehicle's tail: where it sits, where it starts from, or where it crosses. */
  dx?: number;
  /** Which deck of the vehicle it goes by, if not the one he lands on. */
  deck?: number;
  /** Its speed along the roof, if not the usual one for its kind. */
  v?: number;
  /** How high above the roof, if not the usual. */
  up?: number;
  phase?: number;
  life?: number;
  /** For a sign: which one. */
  text?: string;
}

/** Things that stand on the land and cross the road, instead of riding with a vehicle. */
const CROSSINGS = ['bridge', 'bunting', 'sign'];

export interface PlanVehicle {
  /** "<kind>:<paint>", as in the atlas. */
  name: string;
  lane: number;
  tag: string;
  /** Its own steady speed on top of its lane's. */
  speed?: number;
  /** It leaves the road at an exit, this many seconds after he lands on it (for a filler: on the vehicle it is beside). */
  exit?: number;
  /**
   * It overtakes: it comes up from behind this much faster than its lane, from `lead` seconds
   * before he lands on it until `ride` seconds after, and then settles into its lane again.
   * Its lane has to be empty where it passes.
   */
  overtake?: { speed: number; lead: number; ride: number };
  things?: PlanThing[];
}

/** One jump of the way. */
export interface PlanStep extends Partial<PlanVehicle> {
  /** Lands on another deck of the vehicle he is on (the crate on the lorry, the cab of the pickup). */
  same?: boolean;
  /** Which deck of the vehicle to land on. */
  deck?: number;
  /**
   * How he gets there. "walk" presses nothing: he runs off the edge of the roof he is on and
   * comes down on the next one, as down the cab and the bonnet of a lorry. Off a mattress
   * there is nothing to choose: he is thrown.
   */
  jump?: 'full' | 'hop' | 'walk';
  sprint?: boolean;
  /** Seconds he runs on the roof he is on before this jump. */
  run?: number;
  /** How far past the start of the deck he comes down. */
  land?: number;
  /**
   * Instead of `land`: the new vehicle drives this many pixels ahead of the nose of the one he
   * is on, as lorries do in a convoy. The jump still has to come down on it.
   */
  close?: number;
  change?: Change;
  /** Landing on it saves his place. */
  checkpoint?: boolean;
  /** Pão de queijo along the arc of this jump. */
  arc?: number;
  /** Pão de queijo in a row along the roof he lands on. */
  row?: number;
  /**
   * A hibiscus or a heart over the roof he lands on: pixels past the deck's start, and above it.
   * With `apex` it hangs at the top of this step's jump instead, over the roof he left, too
   * high for a hop.
   */
  prize?: { kind: 'hibiscus' | 'life'; dx?: number; up?: number; apex?: boolean };
}

/** A vehicle that is not part of the way: traffic to fill the road, or to hide him. */
export interface PlanFiller extends PlanVehicle {
  /** At the moment he lands on the vehicle with this tag... */
  beside: string;
  /** ...its tail is this far ahead of that vehicle's tail. */
  dx: number;
  change?: Change;
}

export interface RoadPlan {
  id: string;
  road: number;
  lanes: [SpeedKey[], SpeedKey[]];
  pace: number;
  roadSpeed: number;
  start: PlanVehicle;
  steps: PlanStep[];
  fillers: PlanFiller[];
  /**
   * Fills the rest of both lanes with traffic, so the road is as busy as a Brazilian one.
   * The cars come from these two lists ("kind:paint"), new ones and old ones, in the
   * proportion asked for, with gaps between them from `gap[0]` to `gap[1]` pixels. One that
   * would be in the way of the way through is left out.
   */
  fill?: {
    fresh: string[];
    old: string[];
    share: number;
    gap: [number, number];
    seed: number;
    /** Stretches of a lane to leave empty: from `from` to `to` pixels ahead of the tagged vehicle's tail, as he lands on it. */
    clear?: Array<{ beside: string; lane: number; from: number; to: number }>;
  };
}

export interface LaidRoad {
  level: Level;
  /** When he lands on each step of the way, by the phase clock. */
  landings: number[];
  /** The tag of every vehicle, in the order of the level's traffic. */
  tags: string[];
  /** How long the way takes, played as planned. */
  seconds: number;
}

const STEP = TUNING.step;

/** The kinds that have been on Brazilian roads for decades. Everything else counts as a new car. */
export const OLD = ['fusca', 'fusca-bare', 'kombi', 'kombi+mattress', 'lorry', 'lorry+crate', 'coach'];

/** A road as a level: no ground, only traffic. */
export function roadLevel(id: string, traffic: TrafficDef, pickups: PickupDef[] = [], parTime = 60, hazards: HazardDef[] = []): Level {
  const first = traffic.vehicles[traffic.start]!;
  const roof = vehicleKind(first.kind).decks[0]!;
  return {
    id,
    width: 0,
    height: 240,
    spawn: { x: first.x + roof.x0, y: laneRoad(traffic.road, first.lane) - roof.top },
    solids: [],
    hazards,
    pickups,
    checkpoints: [],
    finishX: Infinity,
    parTime,
    marks: {},
    scenery: [],
    traffic,
  };
}

function toDef(v: PlanVehicle, x: number): VehicleDef {
  const [kind, paint] = v.name.split(':') as [string, string | undefined];
  const def: VehicleDef = { kind, paint: paint ?? '', lane: v.lane, x };
  if (v.speed) def.keys = [{ at: 0, v: v.speed }];
  return def;
}

function withChange(def: VehicleDef, change: Change | undefined, landed: number, steady = 0): void {
  if (!change) return;
  def.keys = [
    { at: landed + change.after, v: steady },
    { at: landed + change.after + change.over, v: change.to },
  ];
  if (change.hold === undefined) return;
  const until = landed + change.after + change.over + change.hold;
  def.keys.push({ at: until, v: change.to }, { at: until + (change.back ?? 1), v: steady });
}

/** A prize at the top of a jump hangs this far above his feet there: within reach of his head, out of reach of a hop. */
const APEX_REACH = 30;

/** The least room between two vehicles in a lane, tail to nose. */
const ROOM = 3;

/** Every pair of vehicles that share a lane and, at some moment, the same piece of road. */
function crowding(def: TrafficDef, tags: string[], until: number): string[] {
  const traffic = new Sim(roadLevel('', { ...def, finish: -1 })).traffic!;
  const worst = new Map<string, { gap: number; at: number }>();
  for (let t = 0; t <= until; t += 0.25) {
    traffic.set(t);
    for (const lane of [0, 1]) {
      // One that is leaving at an exit is off to the side: nothing drives through it.
      const row = traffic.vehicles.filter((v) => v.def.lane === lane && v.drop === 0 && !v.away);
      row.sort((a, b) => a.x - b.x);
      for (let i = 1; i < row.length; i++) {
        const behind = row[i - 1]!;
        const gap = row[i]!.x - behind.x - behind.kind.w;
        const pair = `${tags[Math.min(behind.index, row[i]!.index)]} and ${tags[Math.max(behind.index, row[i]!.index)]}`;
        if (gap < ROOM && gap < (worst.get(pair)?.gap ?? ROOM)) worst.set(pair, { gap, at: t });
      }
    }
  }
  return [...worst].map(([pair, w]) => `${pair} (${Math.round(ROOM - w.gap)} px too close at ${w.at.toFixed(1)}s)`);
}

/** Where a vehicle has to start for its tail to be at x at time t. */
function startFor(def: VehicleDef, lanes: TrafficDef['lanes'], x: number, t: number): number {
  const lane = def.lane === 0 ? lanes[0] : def.lane === 1 ? lanes[1] : [];
  return x - travelled(lane, t) - travelled(def.keys ?? [], t);
}

/** Works out the road from its plan. Throws, saying where, if a jump of the way cannot land. */
export function layRoad(plan: RoadPlan): LaidRoad {
  const def: TrafficDef = { road: plan.road, lanes: plan.lanes, vehicles: [toDef(plan.start, 0)], pace: plan.pace, roadSpeed: plan.roadSpeed, start: 0, finish: -1, checkpoints: [], route: [] };
  const tags = [plan.start.tag];
  const inputs: PlayerInput[] = [];
  const pickups: PickupDef[] = [];
  const hazards: HazardDef[] = [];
  const landings: number[] = [];
  /** When he first comes down on each vehicle of the way. */
  const landedAt = new Map<number, number>([[0, 0]]);
  /** The same, in the order of the way. */
  const touches: Array<{ index: number; clock: number }> = [{ index: 0, clock: 0 }];
  let where = `The start of ${plan.id}`;
  let doing = 'on the roof';

  // Plays everything decided so far again, on the road as it now stands.
  const replay = (): Sim => {
    const sim = new Sim(roadLevel(plan.id, def, [], 60, hazards), { lives: 99 });
    for (const input of inputs) sim.step(input, STEP);
    return sim;
  };
  const advance = (sim: Sim, input: PlayerInput): ReturnType<Sim['step']> => {
    inputs.push(input);
    const events = sim.step(input, STEP);
    if (events.some((e) => e.type === 'hit')) throw new Error(`${where}: something hits him ${doing} at ${sim.clock.toFixed(2)}s, at ${Math.round(sim.player.x - sim.viewX)} px into the view. Move it, or change how long he runs before the jump.`);
    return events;
  };

  /** Puts a vehicle's things on the road. `landed` is when he comes down on the vehicle they go with. */
  const place = (things: PlanThing[] | undefined, on: number, landed: number, deck: number): void => {
    const kind = vehicleKind(def.vehicles[on]!.kind);
    for (const t of things ?? []) {
      const at = landed + (t.after ?? 0);
      const props: Record<string, number | string> = { on, dx: t.dx ?? 0, top: kind.decks[t.deck ?? deck]?.top ?? 0, at };
      // The roof he is on at that moment sets it off, and its time counts from his first touch of it.
      const cue = CROSSINGS.includes(t.kind) ? undefined : touches.filter((c) => c.clock <= at).pop();
      if (cue) {
        props.cue = cue.index;
        props.at = at - cue.clock;
      }
      if (t.v !== undefined) props.v = t.v;
      if (t.up !== undefined) props.up = t.up;
      if (t.phase !== undefined) props.phase = t.phase;
      if (t.life !== undefined) props.life = t.life;
      if (t.text !== undefined) props.text = t.text;
      let x = 0;
      if (CROSSINGS.includes(t.kind)) {
        // It stands on the land: what the level keeps is where the land has brought it at its moment.
        const then = new Traffic(def);
        then.set(at);
        x = then.vehicles[on]!.x + (t.dx ?? 0);
      }
      hazards.push({ kind: t.kind, x, y: 0, props });
    }
  };
  /** What is strapped to some vehicles hurts whoever lands on it. */
  const load = (on: number): void => {
    const kind = def.vehicles[on]!.kind;
    if (kind === 'suv+bikes') hazards.push({ kind: 'bikes', x: 0, y: 0, props: { on, dx: 10, top: 41 } });
    if (kind === 'pickup+gas') hazards.push({ kind: 'gas', x: 0, y: 0, props: { on, dx: 3, top: 25 } });
  };

  let sim = replay();
  let current = 0;
  let thrownBy: 'full' | 'hop' | 'walk' | undefined;
  const dodger = new Dodger();
  plan.steps.forEach((step, n) => {
    where = `Step ${n + 1} of ${plan.id} (${step.same ? 'same vehicle' : step.name})`;
    const bounced = vehicleKind(def.vehicles[current]!.kind).bouncy === true;
    const kind = step.jump ?? 'full';
    const running = (): PlayerInput => ({ ...dodger.decide(sim, STEP), sprintHeld: step.sprint === true });
    doing = 'on the roof before the jump';
    const deckOf = (): string => {
      const on = sim.standingOn();
      const roof = sim.roofUnder();
      return on && roof ? `${on.index}.${on.solids.indexOf(roof)}` : '';
    };
    const from = deckOf();
    if (!bounced) {
      // Along the roof he is on, keeping out of the way of whatever is on it.
      for (let t = 0; t < (step.run ?? (kind === 'walk' ? 0 : 0.3)); t += STEP) advance(sim, running());
      for (let t = 0; t < 3 && sim.status === 'running' && sim.player.grounded === (kind === 'walk'); t += STEP) advance(sim, kind === 'walk' ? running() : { ...NO_INPUT, sprintHeld: step.sprint === true });
      if (sim.status !== 'running' || sim.player.grounded === (kind === 'walk')) throw new Error(`${where}: he is ${kind === 'walk' ? 'still on the roof after three seconds' : 'off the roof before the jump. Shorten its run'}.`);
      if (kind !== 'walk' && deckOf() !== from) throw new Error(`${where}: he runs off the end of the roof before the jump. Shorten its run.`);
      dodger.reset();
    }
    const pressing = !bounced && kind !== 'walk';
    const press = (k: number): PlayerInput => (pressing ? { ...NO_INPUT, jumpPressed: k === 0, jumpHeld: k === 0 || (kind === 'full' && k * STEP < 0.5), sprintHeld: step.sprint === true } : { ...NO_INPUT, sprintHeld: step.sprint === true });

    let target = current;
    if (!step.same) {
      // Fly the jump on a copy, to see where and when it comes down to the height of the new roof.
      const made = toDef(step as PlanVehicle, 0);
      const deck = vehicleKind(made.kind).decks[step.deck ?? 0];
      if (!deck) throw new Error(`${where}: that vehicle has no deck ${step.deck ?? 0}.`);
      const roofY = laneRoad(plan.road, made.lane) - deck.top;
      const trial = sim.fork();
      let found: { x: number; clock: number } | undefined;
      for (let k = 0; k < 600 && !found; k++) {
        const before = trial.player.y;
        trial.step(press(k), STEP);
        if (trial.status !== 'running' || (k > 0 && trial.player.grounded)) break;
        if (trial.player.vy > 0 && before < roofY && trial.player.y >= roofY) found = { x: trial.player.x, clock: trial.clock };
      }
      if (!found) {
        const hit = trial.standingOn();
        throw new Error(`${where}: the jump never comes down to that roof. ${hit ? `It lands on ${tags[hit.index]} first.` : 'It is too high, or he falls short.'}`);
      }
      withChange(made, step.change, found.clock, step.speed ?? 0);
      if (step.exit !== undefined) made.exit = found.clock + step.exit;
      if (step.overtake) {
        const o = step.overtake;
        made.keys = [
          { at: found.clock - o.lead - 0.5, v: 0 },
          { at: found.clock - o.lead, v: o.speed },
          { at: found.clock + o.ride, v: o.speed },
          { at: found.clock + o.ride + 0.5, v: 0 },
        ];
      }
      let tail = found.x - (step.land ?? 6) - deck.x0;
      if (step.close !== undefined) {
        const then = new Traffic(def);
        then.set(found.clock);
        const lead = then.vehicles[current]!;
        tail = lead.x + lead.kind.w + step.close;
      }
      made.x = startFor(made, plan.lanes, tail, found.clock);
      def.vehicles.push(made);
      tags.push(step.tag ?? `v${def.vehicles.length - 1}`);
      target = def.vehicles.length - 1;
      load(target);
      // The new vehicle was on the road all along. It must not have been in the way of an earlier jump.
      const before = { x: sim.player.x, y: sim.player.y };
      sim = replay();
      if (Math.abs(sim.player.x - before.x) > 0.01 || Math.abs(sim.player.y - before.y) > 0.01) {
        const on = sim.standingOn();
        throw new Error(`${where}: placed where it lands, the new vehicle gets in the way of an earlier jump (he was at ${before.x.toFixed(1)}, ${before.y.toFixed(1)} and is at ${sim.player.x.toFixed(1)}, ${sim.player.y.toFixed(1)}). He is now ${on ? `on ${tags[on.index]}` : 'in the air'} when this step starts. Change the step before it, or this one's lane.`);
      }
    }
    const springy = vehicleKind(def.vehicles[target]!.kind).bouncy === true;

    // Now the jump itself, on the road with the new vehicle in it.
    doing = 'in the jump';
    const arc: Array<{ x: number; y: number }> = [];
    let thrown = false;
    for (let k = 0; k < 600; k++) {
      const events = advance(sim, press(k));
      arc.push({ x: sim.player.x - sim.traffic!.vehicles[current]!.x, y: sim.player.y });
      if (sim.status !== 'running') {
        const p = sim.player;
        throw new Error(`${where}: he is lost ${k} steps into the jump, at ${sim.clock.toFixed(2)}s: ${p.x + TUNING.bodyHalfWidth < sim.viewX ? 'left behind by the view' : `down on the road at y ${p.y.toFixed(0)}`}.`);
      }
      thrown = events.some((e) => e.type === 'bounce');
      if (thrown || (k > 0 && sim.player.grounded)) break;
    }
    const deckWanted = step.deck ?? 0;
    const kindOfTarget = vehicleKind(def.vehicles[target]!.kind);
    const deckNow = kindOfTarget.decks[deckWanted]!;
    const top = laneRoad(plan.road, def.vehicles[target]!.lane) - deckNow.top;
    let land = 0;
    if (springy) {
      const mattress = sim.traffic!.vehicles[target]!.solids[deckWanted]!;
      if (!thrown || sim.player.x < mattress.x - TUNING.bodyHalfWidth || sim.player.x > mattress.x + mattress.w + TUNING.bodyHalfWidth) throw new Error(`${where}: he does not come down on the mattress.`);
      thrownBy = bounced ? thrownBy : kind;
    } else {
      const on = sim.standingOn();
      const roof = sim.roofUnder();
      const landedDeck = on && roof ? on.solids.indexOf(roof) : -1;
      if (!on || on.index !== target || landedDeck !== deckWanted) {
        throw new Error(`${where}: he lands on ${on ? `${tags[on.index]} deck ${landedDeck}` : 'nothing'}, not on ${tags[target]} deck ${deckWanted}.`);
      }
      land = Math.round((sim.player.x - roof!.x) * 10) / 10;
      landings.push(sim.clock);
      // Off a mattress, what the bot has to get right is the jump that took him on to it.
      const routeStep: RouteStep = { vehicle: target, jump: bounced ? (thrownBy ?? 'full') : kind, land, at: Math.round(sim.clock * 100) / 100 };
      if (step.deck !== undefined || step.same) routeStep.deck = deckWanted;
      if (step.sprint) routeStep.sprint = true;
      def.route.push(routeStep);
      if (step.checkpoint) def.checkpoints.push({ vehicle: target, at: sim.clock });
    }
    if (!landedAt.has(target)) {
      landedAt.set(target, sim.clock);
      touches.push({ index: target, clock: sim.clock });
    }

    // Pão de queijo along the jump ride with the roof he left. The arc was measured from that
    // roof as it moved, so seen from it the arc holds still.
    for (let i = 0; i < (step.arc ?? 0); i++) {
      const at = arc[Math.round(((i + 1) / ((step.arc ?? 0) + 1)) * (arc.length - 1))]!;
      pickups.push({ kind: 'pao', on: current, x: at.x, y: at.y - 16 });
    }
    for (let i = 0; i < (step.row ?? 0); i++) {
      pickups.push({ kind: 'pao', on: target, x: deckNow.x0 + 26 + i * 14, y: top - 14 });
    }
    if (step.prize?.apex) {
      const high = arc.reduce((a, b) => (b.y < a.y ? b : a));
      pickups.push({ kind: step.prize.kind, on: current, x: high.x, y: high.y - APEX_REACH });
    } else if (step.prize) pickups.push({ kind: step.prize.kind, on: target, x: deckNow.x0 + (step.prize.dx ?? 0), y: top - (step.prize.up ?? 0) });
    if (step.things?.length) {
      // What he has to answer must be on the road before the answers are played. It may not have hurt him on the way here.
      const before = { x: sim.player.x, y: sim.player.y, clock: sim.clock };
      place(step.things, target, sim.clock, deckWanted);
      sim = replay();
      if (sim.lives < 99 || Math.abs(sim.player.x - before.x) > 0.01 || Math.abs(sim.player.y - before.y) > 0.01) {
        throw new Error(`${where}: one of its things is in his way before he lands there. Give it a later "after", or a larger "dx".`);
      }
    }
    current = target;
  });
  def.finish = current;

  // The rest of the traffic, each placed beside a vehicle of the way at the moment he reaches it.
  for (const f of plan.fillers) {
    const beside = tags.indexOf(f.beside);
    const at = landedAt.get(beside);
    if (beside < 0 || at === undefined) throw new Error(`Filler ${f.tag}: no vehicle of the way is tagged "${f.beside}".`);
    const there = new Traffic(def);
    there.set(at);
    const made = toDef(f, 0);
    withChange(made, f.change, at, f.speed ?? 0);
    if (f.exit !== undefined) made.exit = at + f.exit;
    made.x = startFor(made, plan.lanes, there.vehicles[beside]!.x + f.dx, at);
    def.vehicles.push(made);
    tags.push(f.tag);
    load(def.vehicles.length - 1);
    place(f.things, def.vehicles.length - 1, at, 0);
  }

  // The rest of the traffic fills the gaps that are left in both lanes.
  const optional = new Set<number>();
  if (plan.fill) {
    const fill = plan.fill;
    const sign = (s: Sim): string => `${s.player.x.toFixed(2)} ${s.player.y.toFixed(2)} ${s.lives} ${s.status}`;
    const want = sign(replay());
    const until = sim.clock + 4;
    let seed = fill.seed;
    const random = (): number => {
      // mulberry32: the same road every time it is built
      seed = (seed + 0x6d2b79f5) | 0;
      let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
    const isOld = (kind: string): boolean => OLD.includes(kind);
    const from = def.vehicles[0]!.x - 260;
    const to = Math.max(...def.vehicles.map((v) => v.x)) + 620;
    for (const lane of [0, 1]) {
      // The piece of its lane each vehicle uses over the whole phase: braking and leaving take room behind.
      const taken: Array<[number, number]> = [];
      for (const v of def.vehicles) {
        if (v.lane !== lane) continue;
        let lo = 0;
        let hi = 0;
        for (let t = 0; t <= until; t += 0.25) {
          const d = travelled(v.keys ?? [], t);
          lo = Math.min(lo, d);
          hi = Math.max(hi, d);
        }
        if (v.exit !== undefined) lo -= 260;
        taken.push([v.x + lo, v.x + vehicleKind(v.kind).w + hi]);
      }
      for (const c of fill.clear ?? []) {
        if (c.lane !== lane) continue;
        const beside = tags.indexOf(c.beside);
        const at = landedAt.get(beside);
        if (beside < 0 || at === undefined) throw new Error(`${plan.id}: no vehicle of the way is tagged "${c.beside}".`);
        const there = new Traffic(def);
        there.set(at);
        // Where that stretch is in the lane's own frame, in which its vehicles are placed.
        const base = there.vehicles[beside]!.x - travelled(plan.lanes[lane as 0 | 1], at);
        taken.push([base + c.from, base + c.to]);
      }
      taken.sort((a, b) => a[0] - b[0]);
      let x = from;
      for (const [a, b] of [...taken, [to, to] as [number, number]]) {
        let at = x + fill.gap[0] + random() * (fill.gap[1] - fill.gap[0]);
        for (;;) {
          const cars = def.vehicles.filter((v) => v.kind !== 'motoboy');
          const share = cars.filter((v) => !isOld(v.kind)).length / cars.length;
          const list = share < fill.share ? fill.fresh : fill.old;
          const name = list[Math.floor(random() * list.length)]!;
          const made = toDef({ name, lane, tag: '' }, at);
          const w = vehicleKind(made.kind).w;
          if (at + w + fill.gap[0] > a) break;
          def.vehicles.push(made);
          const index = def.vehicles.length - 1;
          const loaded = hazards.length;
          load(index);
          // Left where it is, and a little to either side: it must not change the way through.
          const fits = [0, -9, 9].every((shift) => {
            made.x = at + shift;
            return sign(replay()) === want;
          });
          made.x = at;
          if (fits) {
            tags.push(`fill-${index}`);
            optional.add(index);
          } else {
            def.vehicles.pop();
            hazards.length = loaded;
          }
          at += w + fill.gap[0] + random() * (fill.gap[1] - fill.gap[0]);
        }
        x = Math.max(x, b);
      }
    }
  }

  // With everything on the road, the same presses must still take him to the end.
  where = `${plan.id}, with the fillers in`;
  const final = replay();
  if (final.standingOn()?.index !== def.finish) {
    const on = final.standingOn();
    throw new Error(`${plan.id}: with the fillers in, the way breaks. He ends ${final.status === 'running' && on ? `on ${tags[on.index]}` : 'on the road'} at ${final.clock.toFixed(1)}s.`);
  }
  if (final.lives < 99) throw new Error(`${plan.id}: with the fillers in, something hits him on the way.`);
  const crowded = crowding(def, tags, final.clock + 3);
  if (crowded.length) throw new Error(`${plan.id}: vehicles drive through each other: ${crowded.join('; ')}.`);
  const level = roadLevel(plan.id, def, pickups, Math.ceil(final.clock + 4), hazards);
  const removed: number[] = [];

  // A player is never as exact as the plan. The bot is not either: it must get through from the
  // start and from every checkpoint, where the timing is a little different, without a fall or a knock.
  for (let from = -1, tries = 0; from < def.checkpoints.length; from++) {
    const run = new Sim(level, from < 0 ? { lives: 99 } : { lives: 99, checkpoint: from });
    const bot = new Bot();
    let on = '';
    let lives = run.lives;
    while (run.status === 'running' && run.lives >= lives && run.clock < final.clock + 30) {
      lives = run.lives; // a hibiscus or a heart on the way may add one
      on = tags[run.standingOn()?.index ?? -1] ?? on;
      run.step(bot.decide(run, STEP), STEP);
    }
    if (run.status !== 'clear' && tries < 12) {
      // One of the cars that only fill the road may be what is in its way: the nearest one goes, and it tries again.
      let nearest = -1;
      for (const i of optional) {
        const d = Math.abs(run.traffic!.vehicles[i]!.x + 40 - run.player.x);
        if (d < 260 && (nearest < 0 || d < Math.abs(run.traffic!.vehicles[nearest]!.x + 40 - run.player.x))) nearest = i;
      }
      if (nearest >= 0) {
        // Parked far off the road instead of taken out, so nothing else changes its number.
        def.vehicles[nearest]!.x = -100_000 - nearest * 400;
        def.vehicles[nearest]!.lane = 0;
        optional.delete(nearest);
        removed.push(nearest);
        tries++;
        from = -2;
        continue;
      }
    }
    if (run.status !== 'clear') {
      throw new Error(`${plan.id}: the bot cannot follow the way from ${from < 0 ? 'the start' : `checkpoint ${from + 1}`}. It was last on ${on}, at ${run.clock.toFixed(1)}s, and ${run.lives < lives ? 'was hurt or fell' : 'got no further'}. Something is too close to that jump.`);
    }
  }
  if (removed.length) {
    // Now they can go for good, last first, and everything that names a vehicle by its number follows.
    removed.sort((a, b) => b - a);
    for (const gone of removed) {
      def.vehicles.splice(gone, 1);
      tags.splice(gone, 1);
      const shift = (i: number): number => (i > gone ? i - 1 : i);
      for (let k = hazards.length - 1; k >= 0; k--) {
        const h = hazards[k]!;
        const on = Number(h.props?.on ?? -1);
        const cue = Number(h.props?.cue ?? -1);
        if (on === gone) hazards.splice(k, 1);
        else if (on > gone || cue > gone) hazards[k] = { ...h, props: { ...h.props, ...(on > gone ? { on: on - 1 } : {}), ...(cue > gone ? { cue: cue - 1 } : {}) } };
      }
      for (const pk of pickups) if (pk.on !== undefined) pk.on = shift(pk.on);
      for (const r of def.route) r.vehicle = shift(r.vehicle);
      for (const c of def.checkpoints) c.vehicle = shift(c.vehicle);
      def.start = shift(def.start);
      def.finish = shift(def.finish);
    }
  }
  return { level, landings, tags, seconds: final.clock };
}

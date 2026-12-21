import { TUNING } from '../tuning';
import { Bot } from './bot';
import type { Level, PickupDef } from './level';
import { Sim } from './sim';
import { type RouteStep, type SpeedKey, type TrafficDef, type VehicleDef, laneRoad, travelled, vehicleKind } from './traffic';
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

export interface PlanVehicle {
  /** "<kind>:<paint>", as in the atlas. */
  name: string;
  lane: number;
  tag: string;
  /** Its own steady speed on top of its lane's. */
  speed?: number;
}

/** One jump of the way. */
export interface PlanStep extends Partial<PlanVehicle> {
  /** Lands on another deck of the vehicle he is on (the crate on the lorry, the cab of the pickup). */
  same?: boolean;
  /** Which deck of the vehicle to land on. */
  deck?: number;
  jump?: 'full' | 'hop';
  sprint?: boolean;
  /** Seconds he runs on the roof he is on before this jump. */
  run?: number;
  /** How far past the start of the deck he comes down. */
  land?: number;
  change?: Change;
  /** Landing on it saves his place. */
  checkpoint?: boolean;
  /** Pão de queijo along the arc of this jump. */
  arc?: number;
  /** Pão de queijo in a row along the roof he lands on. */
  row?: number;
  /** A hibiscus or a heart over the roof he lands on: pixels past the deck's start, and above it. */
  prize?: { kind: 'hibiscus' | 'life'; dx: number; up: number };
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

/** A road as a level: no ground, only traffic. */
export function roadLevel(id: string, traffic: TrafficDef, pickups: PickupDef[] = [], parTime = 60): Level {
  const first = traffic.vehicles[traffic.start]!;
  const roof = vehicleKind(first.kind).decks[0]!;
  return {
    id,
    width: 0,
    height: 240,
    spawn: { x: first.x + roof.x0, y: laneRoad(traffic.road, first.lane) - roof.top },
    solids: [],
    hazards: [],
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

/** The least room between two vehicles in a lane, tail to nose. */
const ROOM = 3;

/** Every pair of vehicles that share a lane and, at some moment, the same piece of road. */
function crowding(def: TrafficDef, tags: string[], until: number): string[] {
  const traffic = new Sim(roadLevel('', { ...def, finish: -1 })).traffic!;
  const worst = new Map<string, { gap: number; at: number }>();
  for (let t = 0; t <= until; t += 0.25) {
    traffic.set(t);
    for (const lane of [0, 1]) {
      const row = traffic.vehicles.filter((v) => v.def.lane === lane);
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
  const landings: number[] = [];

  // Plays everything decided so far again, on the road as it now stands.
  const replay = (): Sim => {
    const sim = new Sim(roadLevel(plan.id, def), { lives: 99 });
    for (const input of inputs) sim.step(input, STEP);
    return sim;
  };
  const advance = (sim: Sim, input: PlayerInput): void => {
    inputs.push(input);
    sim.step(input, STEP);
  };

  let sim = replay();
  let current = 0;
  plan.steps.forEach((step, n) => {
    const where = `Step ${n + 1} of ${plan.id} (${step.same ? 'same vehicle' : step.name})`;
    for (let t = 0; t < (step.run ?? 0.3); t += STEP) advance(sim, { ...NO_INPUT, sprintHeld: step.sprint === true });
    if (sim.status !== 'running' || !sim.player.grounded) throw new Error(`${where}: he is off the roof before the jump. Shorten its run.`);
    const kind = step.jump ?? 'full';
    const press = (k: number): PlayerInput => ({ ...NO_INPUT, jumpPressed: k === 0, jumpHeld: k === 0 || (kind === 'full' && k * STEP < 0.5), sprintHeld: step.sprint === true });

    let target = current;
    if (!step.same) {
      // Fly the jump on a copy, to see where and when it comes down to the height of the new roof.
      const made = toDef(step as PlanVehicle, 0);
      const deck = vehicleKind(made.kind).decks[step.deck ?? 0];
      if (!deck) throw new Error(`${where}: that vehicle has no deck ${step.deck ?? 0}.`);
      const roofY = laneRoad(plan.road, made.lane) - deck.top;
      const trial = sim.fork();
      let k = 0;
      let found: { x: number; clock: number } | undefined;
      for (; k < 400 && !found; k++) {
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
      made.x = startFor(made, plan.lanes, found.x - (step.land ?? 6) - deck.x0, found.clock);
      def.vehicles.push(made);
      tags.push(step.tag ?? `v${def.vehicles.length - 1}`);
      target = def.vehicles.length - 1;
      // The new vehicle was on the road all along. It must not have been in the way of an earlier jump.
      const before = { x: sim.player.x, y: sim.player.y };
      sim = replay();
      if (Math.abs(sim.player.x - before.x) > 0.01 || Math.abs(sim.player.y - before.y) > 0.01) {
        const on = sim.standingOn();
        throw new Error(`${where}: placed for this jump, it gets in the way of an earlier one. With it on the road he is ${on ? `on ${tags[on.index]}` : sim.status === 'running' ? 'in the air' : 'lost'} at ${sim.clock.toFixed(2)}s instead of on ${tags[current]}.`);
      }
    }

    // Now the jump itself, on the road with the new vehicle in it.
    const arc: Array<{ x: number; y: number }> = [];
    for (let k = 0; k < 400; k++) {
      advance(sim, press(k));
      arc.push({ x: sim.player.x - sim.traffic!.vehicles[current]!.x, y: sim.player.y });
      if (sim.status !== 'running') {
        const p = sim.player;
        throw new Error(`${where}: he is lost ${k} steps into the jump, at ${sim.clock.toFixed(2)}s: ${p.x + TUNING.bodyHalfWidth < sim.viewX ? 'left behind by the view' : `down on the road at y ${p.y.toFixed(0)}`}.`);
      }
      if (k > 0 && sim.player.grounded) break;
    }
    const on = sim.standingOn();
    const roof = sim.roofUnder();
    const landedDeck = on && roof ? on.solids.indexOf(roof) : -1;
    if (!on || on.index !== target || landedDeck !== (step.deck ?? 0)) {
      throw new Error(`${where}: he lands on ${on ? `${tags[on.index]} deck ${landedDeck}` : 'nothing'}, not on ${tags[target]} deck ${step.deck ?? 0}.`);
    }
    landings.push(sim.clock);
    const routeStep: RouteStep = { vehicle: target, jump: kind, land: Math.round((sim.player.x - roof!.x) * 10) / 10 };
    if (step.deck !== undefined || step.same) routeStep.deck = step.deck ?? 0;
    if (step.sprint) routeStep.sprint = true;
    def.route.push(routeStep);
    if (step.checkpoint) def.checkpoints.push({ vehicle: target, at: sim.clock });

    // Pão de queijo along the jump ride with the roof he left. The arc was measured from that
    // roof as it moved, so seen from it the arc holds still.
    for (let i = 0; i < (step.arc ?? 0); i++) {
      const at = arc[Math.round(((i + 1) / ((step.arc ?? 0) + 1)) * (arc.length - 1))]!;
      pickups.push({ kind: 'pao', on: current, x: at.x, y: at.y - 16 });
    }
    const deckNow = on.kind.decks[landedDeck]!;
    for (let i = 0; i < (step.row ?? 0); i++) {
      pickups.push({ kind: 'pao', on: target, x: deckNow.x0 + 26 + i * 14, y: laneRoad(plan.road, on.def.lane) - deckNow.top - 14 });
    }
    if (step.prize) pickups.push({ kind: step.prize.kind, on: target, x: deckNow.x0 + step.prize.dx, y: laneRoad(plan.road, on.def.lane) - deckNow.top - step.prize.up });
    current = target;
  });
  def.finish = current;

  // The rest of the traffic, each placed beside a vehicle of the way at the moment he reaches it.
  for (const f of plan.fillers) {
    const beside = tags.indexOf(f.beside);
    if (beside < 0) throw new Error(`Filler ${f.tag}: no vehicle is tagged "${f.beside}".`);
    const at = beside === 0 ? 0 : landings[def.route.findIndex((s) => s.vehicle === beside)]!;
    const there = new Sim(roadLevel(plan.id, def)).traffic!;
    there.set(at);
    const made = toDef(f, 0);
    withChange(made, f.change, at, f.speed ?? 0);
    made.x = startFor(made, plan.lanes, there.vehicles[beside]!.x + f.dx, at);
    def.vehicles.push(made);
    tags.push(f.tag);
  }

  // With everything on the road, the same presses must still take him to the end.
  const final = replay();
  if (final.standingOn()?.index !== def.finish) {
    const on = final.standingOn();
    throw new Error(`${plan.id}: with the fillers in, the way breaks. He ends ${final.status === 'running' && on ? `on ${tags[on.index]}` : 'on the road'} at ${final.clock.toFixed(1)}s.`);
  }
  const crowded = crowding(def, tags, final.clock + 3);
  if (crowded.length) throw new Error(`${plan.id}: vehicles drive through each other: ${crowded.join('; ')}.`);
  const level = roadLevel(plan.id, def, pickups, Math.ceil(final.clock + 4));

  // A player is never as exact as the plan. The bot is not either: it must get through from the
  // start and from every checkpoint, where the timing is a little different, without a fall.
  for (let from = -1; from < def.checkpoints.length; from++) {
    const run = new Sim(level, from < 0 ? { lives: 99 } : { lives: 99, checkpoint: from });
    const bot = new Bot();
    let on = '';
    let lives = run.lives;
    while (run.status === 'running' && run.lives >= lives && run.clock < final.clock + 30) {
      lives = run.lives; // a hibiscus on the way may add one
      on = tags[run.standingOn()?.index ?? -1] ?? on;
      run.step(bot.decide(run, STEP), STEP);
    }
    if (run.status !== 'clear') {
      throw new Error(`${plan.id}: the bot cannot follow the way from ${from < 0 ? 'the start' : `checkpoint ${from + 1}`}. It was last on ${on}, at ${run.clock.toFixed(1)}s. Something is too close to that jump.`);
    }
  }
  return { level, landings, tags, seconds: final.clock };
}

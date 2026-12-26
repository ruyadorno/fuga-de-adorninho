import { FIGHT, ROAD, TRUCK, TUNING, type Tuning, derived } from '../tuning';
import { roadStretches } from '../levels/roadStretches';
import type { BossEvent } from './boss';
import { Dodger, FULL_HOLD, tryJump } from './bot';
import { FightScript, type Pattern, listening } from './fightScript';
import { type Hazard, createHazard, registerHazard } from './hazards';
import type { Level } from './level';
import { PERIOD, ROAD_LINE, ROOF_Y, type RoadPiece } from './roadPiece';
import { roadLevel } from './roadPlan';
import './roadThings';
import { Sim, type SimStart } from './sim';
import { type TrafficDef, type Vehicle, type VehicleDef, vehicleKind } from './traffic';
import { NO_INPUT, type PlayerInput } from './types';
import type { WayStep } from './wayBot';

/**
 * The lorry boss of Scenario 2. The boss drives the company lorry in the near lane, just
 * ahead. The floor is a line of coaches in the far lane, and Adorninho runs up it.
 *
 * The fight is rounds of patterns (`FIGHT.rounds`), and only the last pattern of a round,
 * the opening, can hurt the lorry:
 *
 * - The opening: he throws things back, tyres that bounce along the roofs (jump) and
 *   spanners at head height (duck). Then the lorry brakes and falls back past him. The cap
 *   of its exhaust stack stands a little higher than the coach roofs: landing on it as it
 *   goes by sends the soot into the cab. Three of those and the lorry pulls over.
 * - The fechada, an attack: the lorry pulls up beside the next coach and leans on it, and
 *   holds it back while the line ahead of it goes on. A hole opens at the end of that coach,
 *   too wide for a jump at a run: it takes a sprint and a held jump. The hard form opens
 *   two holes, one coach apart.
 * - A stretch: the lorry pulls away out of sight, and a piece of ordinary traffic stands
 *   where a few coaches were (src/levels/roadStretches.ts). Nothing of the boss is in it.
 *
 * Unlike the traffic of a phase, the lorry answers him, so it is not a function of the
 * clock: the fight takes its wheel, and that of whatever it moves (`Traffic.drive`). A fall
 * puts everything back and starts the round again.
 */
export { TRUCK };

const COACH = vehicleKind('coach');
const LORRY = vehicleKind('boss-truck');
const DECK = COACH.decks[0]!;
/** Which of the lorry's roofs is the cap of the stack, and where its middle is from the tail. */
const CAP = 1;
const CAP_MID = (LORRY.decks[CAP]!.x0 + LORRY.decks[CAP]!.x1) / 2;
const PAINTS = ['litoral', 'expresso', 'serra-mar'] as const;
/** Where the vehicles of the stretches wait their turn: far behind everything. */
const PARKED = -60_000;
const S = TRUCK.shove;

type Thrown = 'tyre' | 'spanner';

function num(h: Hazard, key: string): number {
  const v = h.def.props?.[key];
  return typeof v === 'number' ? v : 0;
}

/**
 * Something he throws: it leaves his hand, climbs to the height it flies at, and comes back
 * along the coach roofs. `up` is how far over the roofs its underside is, by its age.
 */
function thrown(name: string, answer: 'jump' | 'duck', w: number, h: number, up: (age: number) => number): void {
  registerHazard({
    name,
    answer,
    w,
    h,
    update: (hz, _dt, ctx) => {
      const age = (ctx.clock ?? 0) - num(hz, 'at');
      const lane = ctx.traffic?.vehicles[num(hz, 'on')]?.v ?? 0;
      const rise = Math.min(1, Math.max(0, age / TRUCK.throwRise));
      const flying = ROOF_Y - up(age);
      const from = num(hz, 'from');
      hz.x = hz.def.x + (lane + num(hz, 'v')) * age;
      hz.y = from + (flying - from) * (1 - (1 - rise) * (1 - rise));
      hz.data.lift = 1 - rise;
      hz.data.live = age >= 0 && age < 6 ? 1 : 0;
      hz.data.age = age;
    },
    // On its way up from his hand it is not yet in anybody's way.
    hurt: (hz) => (hz.data.live && (hz.data.lift ?? 1) < 0.2 ? [{ x: hz.x + 2, y: hz.y - h + 2, w: w - 4, h: h - 4 }] : []),
  });
}
thrown('thrown-tyre', 'jump', 16, 16, (age) => TRUCK.tyreBounce * Math.abs(Math.sin(age * 6)));
thrown('thrown-spanner', 'duck', 18, 9, () => TRUCK.spannerUp);

/** Where in the traffic of the fight the vehicles of each stretch are. */
function pools(): number[] {
  let at = TRUCK.coaches + 1;
  return roadStretches().map(({ piece }) => {
    const first = at;
    at += piece.vehicles.length;
    return first;
  });
}

/** The road of the fight: coaches nose to tail in the far lane, the lorry alone in the near one, and the traffic of the stretches parked out of the way. */
export function buildTruckLevel(): Level {
  const vehicles: VehicleDef[] = [];
  for (let i = 0; i < TRUCK.coaches; i++) vehicles.push({ kind: 'coach', paint: PAINTS[i % PAINTS.length]!, lane: 1, x: i * PERIOD });
  vehicles.push({ kind: 'boss-truck', paint: 'drive', lane: 0, x: TRUCK.startCoach * PERIOD + 200 });
  for (const { piece } of roadStretches()) {
    for (const v of piece.vehicles) vehicles.push({ kind: v.kind, paint: v.paint, lane: 1, x: PARKED - vehicles.length * 400 });
  }
  const lane = [{ at: 0, v: TRUCK.laneSpeed }];
  const traffic: TrafficDef = {
    road: ROAD_LINE,
    lanes: [lane, lane],
    vehicles,
    pace: TRUCK.pace,
    roadSpeed: TRUCK.roadSpeed,
    start: TRUCK.startCoach,
    finish: -1,
    checkpoints: [],
    route: [],
    lead: TRUCK.cameraLead,
  };
  return { ...roadLevel('2-3', traffic, [], 110), light: 'dawn', fight: true };
}

type Stage = 'intro' | 'shove' | 'stretch' | 'ahead' | 'near' | 'away' | 'reel' | 'down';

/** A hole the lorry opens in the line: the first coach after it, when it began to open, and when he was over it. */
export interface Gap {
  index: number;
  told: number;
  left?: number;
}

/** A stretch in place: its piece, the coaches it stands in for, and where its start was when the clock began. */
interface Placed {
  piece: RoadPiece;
  first: number;
  count: number;
  pool: number;
  origin: number;
  signed: boolean;
  tolled: boolean;
}

export class TruckFight {
  readonly sim: Sim;
  hp: number = TRUCK.hp;
  stage: Stage = 'intro';
  /** True while he and the boss talk before the fight (src/game/talk.ts): the first pattern waits for the last word. */
  talking = false;
  /**
   * True while the fight itself takes him from coach to coach: all through the talk, when nobody
   * is at the buttons, and after it until his next landing, so that he is handed back at the start
   * of a roof, with all of it ahead of him.
   */
  led = false;
  private double?: TruckBot;
  /** The lorry among the traffic. */
  readonly lorry: Vehicle;
  /** Seconds since he last threw something, for the view. */
  sinceThrow = 99;
  /** How many things he has thrown in this opening. */
  thrown = 0;
  /** The holes of the fechada being played, in the order he reaches them. */
  gaps: Gap[] = [];
  /** The stretch that stands in the line now. */
  stretch?: Placed;
  private script = new FightScript(FIGHT.rounds);
  private x = 0;
  private v = 0;
  private drop = 0;
  private timer: number = TRUCK.intro;
  /** Where each coach from the one the lorry holds on was, against its lane, before the hole opened. */
  private rammed: number[] = [];
  /** He is over the last hole: the lorry is on its way back to its place ahead. */
  private through = false;
  /** Where a coach's tail of the line he is on was when the clock began: a stretch moves the line after it. */
  private grid = 0;
  private pools = pools();
  private t: Tuning;

  constructor(start: SimStart = {}, t: Tuning = TUNING) {
    this.t = t;
    this.sim = new Sim(buildTruckLevel(), start, t);
    this.lorry = this.sim.traffic!.vehicles[TRUCK.coaches]!;
    this.place(90);
  }

  /** The round being played: 0, 1 or 2. */
  get round(): number {
    return Math.min(TRUCK.rounds.length - 1, this.script.round);
  }

  /** The pattern of the round being played. */
  get pattern(): Pattern {
    return this.script.pattern;
  }

  /** Where the middle of the cap is. */
  get capX(): number {
    return this.lorry.x + CAP_MID;
  }

  /** Where a place of the road is from the start of the stretch in the line. Nothing without one. */
  stretchX(x: number): number | undefined {
    return this.stretch && x - this.stretch.origin - TRUCK.laneSpeed * this.sim.clock;
  }

  /** The coach the lorry is holding back: the one before the first hole he is not over yet. */
  get held(): Vehicle | undefined {
    const gap = this.stage === 'shove' ? this.gaps.find((g) => g.left === undefined) : undefined;
    return gap && this.sim.traffic!.vehicles[gap.index - 1];
  }

  /** The lorry is leaning on a coach. */
  get leaning(): boolean {
    return this.held !== undefined;
  }

  /** The speed he makes along the road while he runs on the coaches, which the lorry matches to stay ahead. */
  private get cruise(): number {
    return TRUCK.laneSpeed + this.t.runSpeed;
  }

  /** Puts the lorry ahead of him, a little further than where it keeps, so that it settles into place. */
  private place(extra: number): void {
    this.x = this.sim.player.x + TRUCK.ahead + extra;
    this.v = this.cruise;
    this.drop = 0;
    this.sim.traffic!.drive(this.lorry.index, this.x, this.v, this.sim.clock);
    this.sim.traffic!.set(this.sim.clock);
  }

  /** After a fall: every coach is back in the line, and the traffic of the stretches is parked again. */
  private putBack(): void {
    const traffic = this.sim.traffic!;
    for (const v of traffic.vehicles) if (v !== this.lorry) traffic.release(v.index);
    this.gaps = [];
    this.rammed = [];
    this.through = false;
    this.stretch = undefined;
    this.grid = 0;
  }

  step(input: PlayerInput, dt: number): BossEvent[] {
    const sim = this.sim;
    if (sim.status === 'running') this.steer(dt);
    if (this.talking) this.led = true;
    if (this.led) input = (this.double ??= new TruckBot(this, this.t)).decide(sim, dt);
    const events: BossEvent[] = sim.step(input, dt);
    if (this.led && !this.talking && (sim.status !== 'running' || events.some((e) => e.type === 'land'))) this.led = false;
    if (events.some((e) => e.type === 'respawn')) {
      // Back on the first coach, with the clock back at the start: the round begins again. What he has lost stays lost.
      this.script.fall();
      this.stage = this.hp > 0 ? 'intro' : 'down';
      this.timer = TRUCK.again;
      this.thrown = 0;
      this.putBack();
      this.place(60);
      return events;
    }
    if (sim.status !== 'running') return events;
    const p = sim.player;
    const on = sim.standingOn();
    const aboard = on === this.lorry;
    const round = TRUCK.rounds[this.round]!;
    const opening = this.stage === 'ahead' || this.stage === 'near' || this.stage === 'away';
    this.timer -= dt;
    if (this.led && this.stage === 'intro') this.timer = listening(sim, this.timer, dt);
    this.sinceThrow += dt;

    if (opening && aboard && sim.roofUnder() === this.lorry.solids[CAP]) {
      this.hit(events);
    } else if (this.stage === 'intro') {
      if (this.timer <= 0) this.begin(this.script.pattern, events);
    } else if (this.stage === 'shove') {
      this.shove(on, events);
    } else if (this.stage === 'stretch') {
      this.cross(on, events);
    } else if (this.stage === 'ahead') {
      const next = round.throws[this.thrown];
      if (this.sinceThrow < round.gap || !this.inPlace()) {
        // not yet
      } else if (next) {
        if (this.meets(this.x + TRUCK.hand[0], this.t.runSpeed + round.speed, TRUCK.meets[next])) {
          this.thrown++;
          this.sinceThrow = 0;
          sim.hazards.push(
            createHazard({
              kind: `thrown-${next}`,
              x: this.x + TRUCK.hand[0],
              y: ROOF_Y,
              props: { on: 0, v: -round.speed, at: sim.clock, from: ROAD_LINE - TRUCK.hand[1] },
            }),
          );
          events.push({ type: 'bossThrow', kind: next satisfies Thrown });
        }
      } else if (this.meets(this.capX, TRUCK.drift, TRUCK.capMeets)) {
        // Out of things to throw: he brakes, and the lorry falls back past the coaches.
        this.stage = 'near';
        events.push({ type: 'bossBrake' });
      }
    } else if (this.stage === 'near') {
      // The cap went by and nobody landed on it: off ahead again, and the opening once more.
      if (!aboard && this.capX < p.x - TRUCK.giveUp) {
        this.stage = 'away';
        this.script.miss();
        events.push({ type: 'bossMiss' });
      }
    } else if (this.stage === 'away') {
      if (!aboard && this.x >= p.x + TRUCK.ahead - 6) this.throwAgain(0);
    } else if (this.stage === 'reel') {
      if (this.timer <= 0) this.begin(this.script.pattern, events);
    } else if (p.grounded && on && !aboard) {
      // Beaten. The phase ends once he is back on his feet, on a coach.
      sim.status = 'clear';
      events.push({ type: 'clear' });
    }

    // Forget what is far behind.
    if (sim.hazards.length > 8) sim.hazards = sim.hazards.filter((h) => h.x > p.x - 200);
    return events;
  }

  /** After the end of the phase: the traffic rolls on, and a beaten lorry goes on falling back. */
  coast(dt: number): void {
    this.steer(dt);
    this.sim.coast(dt);
  }

  /** Starts a pattern of the round. */
  private begin(pattern: Pattern, events: BossEvent[]): void {
    events.push({ type: 'bossPattern', pattern });
    if (pattern.kind === 'attack') {
      this.stage = 'shove';
      this.gaps = [];
      this.through = false;
    } else if (pattern.kind === 'stretch') {
      this.stage = 'stretch';
      this.lay(pattern.form, events);
    } else {
      this.throwAgain(TRUCK.rounds[this.round]!.gap * 0.6);
    }
  }

  private throwAgain(wait: number): void {
    this.stage = 'ahead';
    this.thrown = 0;
    this.sinceThrow = wait;
  }

  /**
   * The fechada. The lorry holds the coach after the one he is on, and the hole opens at the
   * end of it: a roof and more away, so he has well over 0.8 seconds of it, even at a sprint.
   */
  private shove(on: Vehicle | undefined, events: BossEvent[]): void {
    const sim = this.sim;
    if (this.through) {
      // Over the last of them. The lorry comes by, and with it ahead again the attack is over.
      if (on !== this.lorry && this.x >= sim.player.x + TRUCK.ahead - 6) this.begin(this.script.next(), events);
      return;
    }
    if (!on || on.index >= TRUCK.coaches) return;
    if (this.gaps.length === 0) {
      if (!this.inPlace()) return;
      const hold = on.index + 1;
      const count = S.gaps[this.pattern.form] ?? 1;
      this.rammed = [];
      for (let i = hold; i < TRUCK.coaches; i++) this.rammed.push(sim.traffic!.vehicles[i]!.x - TRUCK.laneSpeed * sim.clock);
      for (let k = 0; k < count; k++) this.gaps.push({ index: hold + 1 + k, told: sim.clock });
      this.grid += S.widen * count;
      events.push({ type: 'bossShove', vehicle: hold });
      return;
    }
    for (const g of this.gaps) if (g.left === undefined && on.index >= g.index) g.left = sim.clock;
    this.through = this.gaps.every((g) => g.left !== undefined);
  }

  /**
   * Moves the line for the step about to be played, while a hole opens: every coach beyond
   * a hole goes forward by its width. Told from the road, the coach the lorry holds stays
   * where it was and the rest go on.
   */
  private push(dt: number): void {
    const sim = this.sim;
    const first = this.gaps[0];
    if (!first || this.rammed.length === 0) return;
    const at = sim.clock + dt;
    const since = at - first.told;
    const u = Math.min(1, since / S.surge);
    const open = S.widen * u * u * (3 - 2 * u);
    const speed = u < 1 ? (S.widen * 6 * u * (1 - u)) / S.surge : 0;
    this.rammed.forEach((base, n) => {
      // One width for each hole between the held coach and this one.
      const holes = Math.min(this.gaps.length, n);
      sim.traffic!.drive(first.index - 1 + n, base + TRUCK.laneSpeed * at + open * holes, TRUCK.laneSpeed + speed * holes, at, false, 0, { rock: u < 1 && n < this.gaps.length });
    });
    if (u >= 1) this.rammed = [];
  }

  /**
   * Puts a stretch in the line: its traffic stands where the first coaches out of his sight
   * were, and the line goes on behind it from where the piece ends.
   */
  private lay(form: number, events: BossEvent[]): void {
    const sim = this.sim;
    const traffic = sim.traffic!;
    const piece = roadStretches()[form]!.piece;
    const pool = this.pools[form]!;
    const lane = TRUCK.laneSpeed;
    let first = 0;
    while (first < TRUCK.coaches - 8 && traffic.vehicles[first]!.x <= sim.player.x + TRUCK.layAhead) first++;
    const origin = traffic.vehicles[first]!.x;
    const count = Math.ceil(piece.length / PERIOD);
    for (let i = first; i < TRUCK.coaches; i++) {
      const v = traffic.vehicles[i]!;
      if (i < first + count) traffic.drive(i, v.x, lane, sim.clock, false, 0, { away: true });
      else traffic.drive(i, origin + piece.length + (i - first - count) * PERIOD, lane, sim.clock);
    }
    piece.vehicles.forEach((v, i) => traffic.drive(pool + i, origin + v.x, lane, sim.clock));
    traffic.set(sim.clock);
    this.stretch = { piece, first, count, pool, origin: origin - lane * sim.clock, signed: false, tolled: false };
    this.grid = origin + piece.length - lane * sim.clock;
    events.push({ type: 'bossTraffic', name: piece.name });
  }

  /** In a stretch: the plaza's sign and its canopy come when he touches what cues them, and it ends on the first coach after it. */
  private cross(on: Vehicle | undefined, events: BossEvent[]): void {
    const sim = this.sim;
    const st = this.stretch;
    if (!st || !on) return;
    const p = sim.player;
    const toll = st.piece.toll;
    if (toll && !st.signed && on.index === st.pool) {
      st.signed = true;
      sim.hazards.push(createHazard({ kind: 'sign', x: p.x + TRUCK.tollSign * (TRUCK.roadSpeed + this.cruise) + 60, y: 0, props: { at: sim.clock + TRUCK.tollSign, text: 'pedagio' } }));
      events.push({ type: 'bossToll', warned: false });
    }
    if (toll && !st.tolled && on.index === st.pool + toll.cue) {
      st.tolled = true;
      // It goes over him after the warning, wherever he is by then.
      sim.hazards.push(createHazard({ kind: 'toll', x: p.x + this.cruise * ROAD.landWarning - 11, y: 0, props: { at: sim.clock + ROAD.landWarning } }));
      events.push({ type: 'bossToll', warned: true });
    }
    if (on.index >= st.first + st.count && on.index < TRUCK.coaches) this.begin(this.script.next(), events);
  }

  /** The lorry is where it keeps while he throws. */
  private inPlace(): boolean {
    return Math.abs(this.x - this.sim.player.x - TRUCK.ahead) < 14;
  }

  /**
   * Something at x that closes on him at a speed reaches him somewhere along the coaches.
   * Is that spot on a roof, within these bounds from the start of the roof? Things are only
   * thrown when it is, so nothing ever reaches him at a gap, where he has to jump.
   */
  private meets(x: number, closing: number, bounds: readonly [number, number] | readonly number[]): boolean {
    const p = this.sim.player;
    const after = (x - p.x) / closing;
    if (after <= 0) return false;
    const along = this.alongRoof(p.x + this.t.runSpeed * after);
    return along >= bounds[0]! && along <= bounds[1]!;
  }

  /** How far a point is past the start of the coach roof it is over. Past the end of the roof it is over the gap. */
  private alongRoof(x: number): number {
    const first = this.grid + TRUCK.laneSpeed * this.sim.clock + DECK.x0;
    return (((x - first) % PERIOD) + PERIOD) % PERIOD;
  }

  /** Moves the lorry, and the coaches it pushes, for the step about to be played. */
  private steer(dt: number): void {
    const sim = this.sim;
    const p = sim.player;
    const aboard = sim.standingOn() === this.lorry;
    this.push(dt);
    let want = this.v;
    if (this.stage === 'down') {
      // The engine is done: it loses speed, slides toward the verge and is left behind.
      want = Math.max(TRUCK.laneSpeed - TRUCK.stallMost, this.v - TRUCK.stall * dt);
      this.drop = Math.min(TRUCK.pullOver, this.drop + TRUCK.pullOverSpeed * dt);
      this.v = want;
    } else {
      // In a stretch it keeps out of sight ahead.
      const ahead = this.stage === 'stretch' ? TRUCK.hide : TRUCK.ahead;
      const held = this.held;
      if (this.stage === 'near') want = this.cruise - TRUCK.drift;
      // Beside the coach it holds, its nose short of the hole: it goes at the coach's speed, and he comes up to it.
      else if (held) {
        // No faster than it can still stop from, so that its nose never goes past the end of the roof.
        const off = held.x + S.pin - this.x;
        want = held.v + Math.sign(off) * Math.min(Math.abs(off) * TRUCK.follow, 0.9 * Math.sqrt(2 * TRUCK.pull * Math.abs(off)));
      }
      else if (aboard) want = this.v; // with him on its back it just drives
      else if (this.stage === 'away' || (this.stage === 'reel' && this.x < p.x + TRUCK.ahead)) want = this.cruise + TRUCK.recover;
      else want = this.cruise + (p.x + ahead - this.x) * TRUCK.follow;
      want = Math.min(this.cruise + TRUCK.faster, Math.max(this.cruise - TRUCK.slower, want));
      this.v += Math.min(TRUCK.pull * dt, Math.max(-TRUCK.pull * dt, want - this.v));
      // Leaning on the coaches is toward the far lane, which is up the view.
      const lean = this.leaning ? -S.lean : 0;
      this.drop += Math.min(S.leanSpeed * dt, Math.max(-S.leanSpeed * dt, lean - this.drop));
    }
    this.x += this.v * dt;
    sim.traffic!.drive(this.lorry.index, this.x, this.v, sim.clock + dt, this.stage === 'near' || this.stage === 'down', this.drop, { indicator: this.leaning });
  }

  /** He has come down on the cap: soot in the cab, and he is thrown clear, back on to the coaches. */
  private hit(events: BossEvent[]): void {
    const sim = this.sim;
    const p = sim.player;
    const d = derived(this.t);
    this.hp--;
    sim.score += TRUCK.scoreOpening;
    events.push({ type: 'bossHit', hp: this.hp });
    const speed = d.jumpSpeed * TRUCK.bounce;
    p.vy = -speed;
    p.grounded = false;
    p.jumping = false;
    p.fastFall = false;
    p.coyote = 0;
    p.lane = 1;
    // Where he would come down, measured along the coaches: nudged, if need be, to a spot with roof around it.
    const up = (speed * speed) / (2 * d.gravity);
    const air = speed / d.gravity + Math.sqrt((2 * (up + ROOF_Y - p.y)) / (d.gravity * this.t.fallGravityScale));
    const natural = p.x + p.vx * air;
    p.carry = TRUCK.laneSpeed + (this.safeSpot(natural) - natural) / air;
    p.invulnerable = Math.max(p.invulnerable, air + 0.5);
    sim.hazards = [];
    this.script.hit();
    if (this.hp > 0) {
      this.stage = 'reel';
      this.timer = TRUCK.reel;
    } else {
      this.stage = 'down';
      events.push({ type: 'bossDown' });
    }
  }

  /** The spot nearest to x that has roof before it and after it. */
  private safeSpot(x: number): number {
    const along = this.alongRoof(x);
    const start = x - along;
    const lo: number = TRUCK.landRoom[0];
    const hi = DECK.x1 - DECK.x0 - TRUCK.landRoom[1];
    if (along < lo) return start + lo;
    if (along <= hi) return x;
    return along - hi <= PERIOD + lo - along ? start + hi : start + PERIOD + lo;
  }
}

/** A gap between two coaches wider than this, in pixels, is one the lorry made: it takes a sprint. */
const WIDE = 50;

/** With less roof than this ahead of his toes, in pixels, the bot jumps the gap to the next coach. */
const GAP_NEAR = 14;

/**
 * A player for the lorry fight, for the tests and for `?bot`. On the coaches it has no
 * route to follow: it jumps the gap at the end of each coach, lets the dodger answer what
 * is thrown, and when a jump tried on a copy of the fight would come down on the cap, it
 * makes that jump. Before a hole the lorry has opened it sprints the length of the roof.
 * Through a stretch it plays the way the stretch was written with.
 */
export class TruckBot {
  private dodger = new Dodger();
  private hold = 0;
  private sprint = false;
  /** The way of the stretch it is crossing, the step of it that comes next, and what it holds. */
  private way?: readonly WayStep[];
  private next = 0;
  private duck = false;

  constructor(
    private readonly fight: TruckFight,
    private readonly t: Tuning = TUNING,
  ) {}

  decide(sim: Sim, dt: number): PlayerInput {
    const p = sim.player;
    this.hold = Math.max(0, this.hold - dt);
    if (sim.status !== 'running' || !sim.traffic) {
      this.way = undefined;
      this.sprint = false;
      return NO_INPUT;
    }
    const written = this.cross();
    if (written) return written;
    // In the air there is only the button to keep down: his own jump's, or the dodger's.
    if (!p.grounded) return { ...NO_INPUT, jumpHeld: this.hold > 0 || this.dodger.decide(sim, dt).jumpHeld, sprintHeld: this.sprint };
    const lorry = this.fight.lorry;
    const roof = sim.roofUnder();
    const on = sim.standingOn();
    if (!roof || !on) return NO_INPUT;
    let jump: 'hop' | 'full' | undefined;
    // A hole in the line after this coach: a sprint all the way along it, and a held jump from its end.
    const next = on.index + 1 < TRUCK.coaches ? sim.traffic.vehicles[on.index + 1] : undefined;
    this.sprint = this.fight.stage === 'shove' && on.index < TRUCK.coaches && next !== undefined && next.solids[0]!.x - roof.x - roof.w > WIDE;
    if (this.sprint) {
      const land = roof.x + roof.w + this.t.bodyHalfWidth - p.x < GAP_NEAR ? tryJump(sim, 'full', true, dt) : undefined;
      if (land === undefined || land.vehicle <= on.index || land.behind < 6) return { ...NO_INPUT, sprintHeld: true };
      jump = 'full';
    }
    // The cap within a jump's reach: is there a jump that comes down on it?
    if (!jump && Math.abs(lorry.x + CAP_MID - p.x) < 90 && this.fight.pattern.kind === 'opening' && this.fight.stage !== 'shove') {
      jump = (['hop', 'full'] as const).find((kind) => {
        const land = tryJump(sim, kind, false, dt);
        return land !== undefined && land.vehicle === lorry.index && land.deck === CAP;
      });
    }
    // The end of the roof: over the gap to the next one, with room to land.
    const left = roof.x + roof.w + this.t.bodyHalfWidth - p.x;
    if (!jump && left < GAP_NEAR) {
      const lands = (kind: 'hop' | 'full', room: number): boolean => {
        const land = tryJump(sim, kind, false, dt);
        return land !== undefined && land.vehicle !== on.index && land.behind >= room && land.ahead >= room;
      };
      jump = (['hop', 'full'] as const).find((kind) => lands(kind, 6));
      // Nothing clean, and no roof left: any jump beats the road.
      if (!jump && left < 3) jump = 'hop';
    }
    if (jump) {
      this.dodger.reset();
      this.hold = jump === 'full' ? FULL_HOLD : 0;
      return { ...NO_INPUT, jumpPressed: true, jumpHeld: true, sprintHeld: this.sprint };
    }
    return this.dodger.decide(sim, dt);
  }

  /** In a stretch, from the last coach before it: the presses it was written with, each at its place. */
  private cross(): PlayerInput | undefined {
    const fight = this.fight;
    const p = fight.sim.player;
    const x = fight.stage === 'stretch' ? fight.stretchX(p.x) : undefined;
    if (x === undefined || !fight.stretch) {
      this.way = undefined;
      return undefined;
    }
    if (!this.way) {
      if (!p.grounded || x < -PERIOD) return undefined;
      this.way = fight.stretch.piece.way;
      this.next = 0;
      this.duck = false;
      this.sprint = false;
    }
    let jumpPressed = false;
    let duckPressed = false;
    let sprintPressed = false;
    for (; this.next < this.way.length; this.next++) {
      const step = this.way[this.next]!;
      if (x < (step.x ?? 0)) break;
      if (step.act === 'hop' || step.act === 'jump') {
        jumpPressed = true;
        this.hold = step.act === 'jump' ? WAY_HOLD : 0;
      } else if (step.act === 'duck') {
        duckPressed = true;
        this.duck = true;
      } else if (step.act === 'up') {
        this.duck = false;
      } else if (step.act === 'sprint') {
        sprintPressed = true;
        this.sprint = true;
      } else if (step.act === 'run') {
        this.sprint = false;
      }
    }
    return { jumpPressed, jumpHeld: jumpPressed || this.hold > 0, duckPressed, duckHeld: this.duck, sprintPressed, sprintHeld: this.sprint };
  }
}

/** How long the way's held jump keeps the button down, as the bot of the forest does. */
const WAY_HOLD = 0.6;

/** Plays the fight to the end with the bot. */
export function truckBotRun(fight: TruckFight, maxSeconds = 240, t: Tuning = TUNING): TruckFight {
  const bot = new TruckBot(fight, t);
  for (let time = 0; time < maxSeconds && fight.sim.status !== 'clear' && fight.sim.status !== 'over'; time += t.step) {
    fight.step(bot.decide(fight.sim, t.step), t.step);
  }
  return fight;
}

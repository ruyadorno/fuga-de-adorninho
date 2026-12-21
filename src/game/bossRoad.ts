import { TRUCK, TUNING, type Tuning, derived } from '../tuning';
import type { BossEvent } from './boss';
import { Dodger, FULL_HOLD, tryJump } from './bot';
import { type Hazard, createHazard, registerHazard } from './hazards';
import type { Level } from './level';
import { roadLevel } from './roadPlan';
import { Sim, type SimStart } from './sim';
import { type TrafficDef, type Vehicle, type VehicleDef, laneRoad, vehicleKind } from './traffic';
import { NO_INPUT, type PlayerInput } from './types';

/**
 * The lorry boss of Scenario 2. The boss drives the company lorry in the near lane, just
 * ahead, and throws things back: tyres bounce along the roofs (jump), spanners fly at head
 * height (duck). The floor is a line of coaches in the far lane, and Adorninho runs up it.
 *
 * Then the lorry brakes and falls back past him. The cap of its exhaust stack stands a
 * little higher than the coach roofs: landing on it as it goes by sends the soot into the
 * cab. Three of those and the lorry pulls over.
 *
 * Unlike the traffic of a phase, the lorry answers him, so it is not a function of the
 * clock: the fight takes its wheel (`Traffic.drive`). A fall starts the round again.
 */
export { TRUCK };

/** The line the near lane's tyres run on, as on every road. */
const ROAD_LINE = 226;
const COACH = vehicleKind('coach');
const LORRY = vehicleKind('boss-truck');
const DECK = COACH.decks[0]!;
/** From one coach's tail to the next one's. */
const PERIOD = COACH.w + TRUCK.coachGap;
/** The roofs he runs on, as a height in the view. */
const ROOF_Y = laneRoad(ROAD_LINE, 1) - DECK.top;
/** Which of the lorry's roofs is the cap of the stack, and where its middle is from the tail. */
const CAP = 1;
const CAP_MID = (LORRY.decks[CAP]!.x0 + LORRY.decks[CAP]!.x1) / 2;
const PAINTS = ['litoral', 'expresso', 'serra-mar'] as const;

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

/** The road of the fight: coaches nose to tail in the far lane, and the lorry alone in the near one. */
export function buildTruckLevel(): Level {
  const vehicles: VehicleDef[] = [];
  for (let i = 0; i < TRUCK.coaches; i++) vehicles.push({ kind: 'coach', paint: PAINTS[i % PAINTS.length]!, lane: 1, x: i * PERIOD });
  vehicles.push({ kind: 'boss-truck', paint: 'drive', lane: 0, x: TRUCK.startCoach * PERIOD + 200 });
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
  return { ...roadLevel('2-3', traffic, [], 80), light: 'dawn' };
}

type Stage = 'intro' | 'ahead' | 'near' | 'away' | 'reel' | 'down';

/** How hard the lorry can change its speed, in pixels a second each second. */
const PULL = 420;

export class TruckFight {
  readonly sim: Sim;
  hp: number = TRUCK.hp;
  stage: Stage = 'intro';
  /** The lorry among the traffic. */
  readonly lorry: Vehicle;
  /** Seconds since he last threw something, for the view. */
  sinceThrow = 99;
  private x = 0;
  private v = 0;
  private drop = 0;
  private timer: number = TRUCK.intro;
  private thrownCount = 0;
  private t: Tuning;

  constructor(start: SimStart = {}, t: Tuning = TUNING) {
    this.t = t;
    this.sim = new Sim(buildTruckLevel(), start, t);
    this.lorry = this.sim.traffic!.vehicles[TRUCK.coaches]!;
    this.place(90);
  }

  /** The round being played: 0, 1 or 2. */
  get round(): number {
    return Math.min(TRUCK.rounds.length - 1, TRUCK.hp - this.hp);
  }

  /** Where the middle of the cap is. */
  get capX(): number {
    return this.lorry.x + CAP_MID;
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

  step(input: PlayerInput, dt: number): BossEvent[] {
    const sim = this.sim;
    if (sim.status === 'running') this.steer(dt);
    const events: BossEvent[] = sim.step(input, dt);
    if (events.some((e) => e.type === 'respawn')) {
      // Back on the first coach, with the clock back at the start: the round begins again. What he has lost stays lost.
      this.stage = this.hp > 0 ? 'intro' : 'down';
      this.timer = TRUCK.again;
      this.thrownCount = 0;
      this.place(60);
      return events;
    }
    if (sim.status !== 'running') return events;
    const p = sim.player;
    const on = sim.standingOn();
    const aboard = on === this.lorry;
    const round = TRUCK.rounds[this.round]!;
    this.timer -= dt;
    this.sinceThrow += dt;

    if (aboard && sim.roofUnder() === this.lorry.solids[CAP] && this.stage !== 'reel' && this.stage !== 'down') {
      this.hit(events);
    } else if (this.stage === 'intro') {
      if (this.timer <= 0) this.throwAgain(round.gap * 0.6);
    } else if (this.stage === 'ahead') {
      const next = round.throws[this.thrownCount];
      if (this.sinceThrow < round.gap || !this.inPlace()) {
        // not yet
      } else if (next) {
        if (this.meets(this.x + TRUCK.hand[0], this.t.runSpeed + round.speed, TRUCK.meets[next])) {
          this.thrownCount++;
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
      // The cap went by and nobody landed on it: off ahead again, and the same round once more.
      if (!aboard && this.capX < p.x - TRUCK.giveUp) {
        this.stage = 'away';
        events.push({ type: 'bossMiss' });
      }
    } else if (this.stage === 'away') {
      if (!aboard && this.x >= p.x + TRUCK.ahead - 6) this.throwAgain(0);
    } else if (this.stage === 'reel') {
      if (this.timer <= 0) this.throwAgain(0);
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

  private throwAgain(wait: number): void {
    this.stage = 'ahead';
    this.thrownCount = 0;
    this.sinceThrow = wait;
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
    const first = this.sim.traffic!.vehicles[0]!.x + DECK.x0;
    return (((x - first) % PERIOD) + PERIOD) % PERIOD;
  }

  /** Moves the lorry for the step about to be played. */
  private steer(dt: number): void {
    const sim = this.sim;
    const p = sim.player;
    const aboard = sim.standingOn() === this.lorry;
    let want = this.v;
    if (this.stage === 'down') {
      // The engine is done: it loses speed, slides toward the verge and is left behind.
      want = Math.max(TRUCK.laneSpeed - 220, this.v - TRUCK.stall * dt);
      this.drop = Math.min(TRUCK.pullOver, this.drop + 16 * dt);
      this.v = want;
    } else {
      if (this.stage === 'near') want = this.cruise - TRUCK.drift;
      else if (aboard) want = this.v; // with him on its back it just drives
      else if (this.stage === 'away' || (this.stage === 'reel' && this.x < p.x + TRUCK.ahead)) want = this.cruise + TRUCK.recover;
      else want = this.cruise + (p.x + TRUCK.ahead - this.x) * TRUCK.follow;
      want = Math.min(this.cruise + 180, Math.max(this.cruise - 160, want));
      this.v += Math.min(PULL * dt, Math.max(-PULL * dt, want - this.v));
    }
    this.x += this.v * dt;
    sim.traffic!.drive(this.lorry.index, this.x, this.v, sim.clock + dt, this.stage === 'near' || this.stage === 'down', this.drop);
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

/** With less roof than this ahead of his toes, in pixels, the bot jumps the gap to the next coach. */
const GAP_NEAR = 14;

/**
 * A player for the lorry fight, for the tests and for `?bot`. It has no route to follow:
 * it jumps the gap at the end of each coach, lets the dodger answer what is thrown, and
 * when a jump tried on a copy of the fight would come down on the cap, it makes that jump.
 */
export class TruckBot {
  private dodger = new Dodger();
  private hold = 0;

  constructor(private readonly t: Tuning = TUNING) {}

  decide(sim: Sim, dt: number): PlayerInput {
    const p = sim.player;
    this.hold = Math.max(0, this.hold - dt);
    if (sim.status !== 'running' || !sim.traffic) return NO_INPUT;
    // In the air there is only the button to keep down: his own jump's, or the dodger's.
    if (!p.grounded) return { ...NO_INPUT, jumpHeld: this.hold > 0 || this.dodger.decide(sim, dt).jumpHeld };
    const lorry = sim.traffic.vehicles.find((v) => v.def.kind === 'boss-truck');
    const roof = sim.roofUnder();
    const on = sim.standingOn();
    if (!roof || !on) return NO_INPUT;
    let jump: 'hop' | 'full' | undefined;
    // The cap within a jump's reach: is there a jump that comes down on it?
    if (lorry && Math.abs(lorry.x + CAP_MID - p.x) < 90) {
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
      return { ...NO_INPUT, jumpPressed: true, jumpHeld: true };
    }
    return this.dodger.decide(sim, dt);
  }
}

/** Plays the fight to the end with the bot. */
export function truckBotRun(fight: TruckFight, maxSeconds = 240, t: Tuning = TUNING): TruckFight {
  const bot = new TruckBot(t);
  for (let time = 0; time < maxSeconds && fight.sim.status !== 'clear' && fight.sim.status !== 'over'; time += t.step) {
    fight.step(bot.decide(fight.sim, t.step), t.step);
  }
  return fight;
}

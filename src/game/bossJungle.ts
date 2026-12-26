import { forestStretches } from '../levels/forestStretches';
import { GROUND_Y } from '../levels/testTrack';
import { FIGHT, JAGUAR, TUNING, type Tuning, derived } from '../tuning';
import type { BossEvent } from './boss';
import { FightScript, type Pattern, listening } from './fightScript';
import { type Hazard, registerHazard } from './hazards';
import type { Level } from './level';
import { Sim, type SimStart } from './sim';
import type { Laid } from './stretch';
import { type TrailPiece, layTrail } from './trailPiece';
import { perchSolid } from './trailPlan';
import { NO_INPUT, type PlayerInput, type Solid } from './types';
import { WayBot } from './wayBot';

/**
 * The jaguar boss of Scenario 3. The boss rides her and leads her with a steak on a fishing
 * rod. Three rounds, and each ends with the opening: she stalks behind Adorninho, he points
 * the rod at a floor ahead (the trail or the low boughs), the steak swings out to it, and she
 * leaps high over Adorninho to land on it. There she stays, turned to face him over the steak
 * with the boss glaring at him, at a set place under the boughs, and touching her costs a life. The boss's pith helmet is the opening: Adorninho has
 * to be above it and dive on it. From the floor above hers that takes a jump, then the dive.
 * Three dives end it. Nobody hurts the jaguar, and nothing is thrown. The opening goes by
 * where he is and not by the clock, so it is the same at a run and at a sprint.
 *
 * Before the opening a round has an attack, a stretch of forest, or both (`FIGHT.rounds`).
 * The attack is the bote: no steak, the boss flat on her neck, and she charges along one
 * floor. Whoever is on that floor is run down, so he has to be on another: up on a bough
 * when she takes the trail, down through a rotten bough when she takes the boughs. Its last
 * charge comes back from ahead, so she ends behind him again. The
 * stretches are a river to cross while she is up in the trees, and a chase along the trail
 * with her at his heels, which only a sprint keeps ahead of.
 */
export { JAGUAR };

/** The two floors of boughs, above the trail. */
export const LOW = JAGUAR.low;
export const HIGH = JAGUAR.high;
const FLOORS = [0, LOW];
const O = JAGUAR.open;
const HAMMOCK_TOP = JAGUAR.hammock;

const BODY = JAGUAR.body;
const RIDER = { ...JAGUAR.rider, top: JAGUAR.helmet - JAGUAR.rider.under };

registerHazard({
  name: 'onca',
  answer: 'stomp',
  w: BODY.back + BODY.front,
  h: JAGUAR.helmet,
  init: (h) => {
    h.data.live = 0;
    h.data.flat = 0;
    h.data.face = 1;
  },
  hurt: (h) => {
    if (!h.data.live) return [];
    // On a bote the two of them are one low shape, whichever way she runs.
    if (h.data.flat) return [{ x: h.x - (h.data.face! < 0 ? BODY.front : BODY.back), y: h.y - JAGUAR.bote.flat, w: BODY.back + BODY.front, h: JAGUAR.bote.flat }];
    const turned = h.data.face! < 0;
    return [
      { x: h.x - (turned ? BODY.front : BODY.back), y: h.y - BODY.h, w: BODY.back + BODY.front, h: BODY.h },
      { x: h.x - (turned ? RIDER.front : RIDER.back), y: h.y - RIDER.top, w: RIDER.back + RIDER.front, h: RIDER.top - BODY.h },
    ];
  },
});

/** The trail with boughs over it every period, for as long as the fight lasts. */
export function buildJaguarLevel(): Level {
  const length = JAGUAR.trailLength;
  const solids: Solid[] = [{ x: -64, y: GROUND_Y, w: length + 64, h: 100, name: 'floor' }];
  for (let k = 0; k * JAGUAR.period < 60_000; k++) {
    const x = k * JAGUAR.period;
    solids.push({ x: x + JAGUAR.lowAt, y: GROUND_Y - LOW, w: 112, h: 6, oneWay: true, name: 'bough-112' });
    solids.push({ x: x + JAGUAR.lowAt + 112, y: GROUND_Y - LOW, w: 48, h: 6, oneWay: true, name: 'bough-48' });
    // The high bough is short: it has to end before where he dives from a jump off the low one.
    solids.push({ x: x + JAGUAR.highAt, y: GROUND_Y - HIGH, w: 48, h: 6, oneWay: true, name: 'bough-48' });
  }
  return { id: '3-3', width: length, height: 240, spawn: { x: 48, y: GROUND_Y }, solids, hazards: [], pickups: [], checkpoints: [], finishX: Infinity, parTime: 110, marks: {}, scenery: [], way: [], fight: true };
}

export type JaguarStage = 'intro' | 'stalk' | 'point' | 'cast' | 'leap' | 'back' | 'reel' | 'down' | 'bote' | 'away' | 'chase' | 'drop';

/** One charge of a bote: the floor she runs (0 the trail, 1 the low boughs) and the side she comes from. */
export interface Charge {
  floor: number;
  from: 'behind' | 'ahead';
  /** She waits in the trees until she will reach him at this place, from the period the bote began in. */
  meets?: number;
}

const smooth = (u: number): number => u * u * (3 - 2 * u);
const mix = (a: number, b: number, u: number): number => a + (b - a) * u;

export class JaguarFight {
  readonly sim: Sim;
  hp: number = JAGUAR.hp;
  stage: JaguarStage = 'intro';
  /** True while he and the boss talk before the fight (src/game/talk.ts): the first pattern waits for the last word. */
  talking = false;
  /** Her seat along the trail, and her feet above it. */
  x: number;
  up = 0;
  /** Which way she faces: -1 when she charges back from ahead, and when she has turned to face him over the steak. */
  face: -1 | 1 = 1;
  /** True while the boss lies flat on her neck: a bote, from its tell to its last charge. */
  flat = false;
  /** The floor the rod points at (0 the trail, 1 the low boughs), and the one the steak really goes to. */
  shown = 0;
  floor = 0;
  /** Where the steak hangs once it is cast: along the trail, and above it. */
  steakX = 0;
  /** Seconds left of the stage, for the view. */
  timer: number = JAGUAR.intro;
  /** On a bote: the charge that has not gone by him yet, which is the floor to be off, and whether she is already running it. */
  threat?: Charge & { running: boolean };
  /** On a bote: waiting for the place, showing, charging, and waiting in the trees for the place of the next charge. */
  phase: 'wait' | 'tell' | 'sweep' | 'hold' = 'wait';
  /** The stretch of forest he is crossing, or the last one he crossed. */
  stretch?: Laid;
  /** In the chase: true while she is closing on him, false while she gives him room. */
  hunting = false;
  private script = new FightScript(FIGHT.rounds);
  private fromX = 0;
  private fromUp = 0;
  private beast: Hazard;
  private t: Tuning;
  private form = 0;
  private charges: ReadonlyArray<Charge> = [];
  private chargeIndex = 0;
  /** Her seat against him on a bote, and where a tell started from. */
  private rel = 0;
  private fromRel = 0;
  private tellTime = 1;
  /** Seconds the threat has been showing. */
  private warned = 0;
  /** Where he is when the first tell of a bote starts. */
  private cueX = 0;
  /** The start of the period the bote began in. */
  private base = 0;
  private rest = 0;
  /** In the opening: where he is when the boss points, and where she comes down. */
  private spot?: { cue: number; x: number };
  private leapFrom = 0;

  constructor(start: SimStart = {}, t: Tuning = TUNING) {
    this.t = t;
    this.sim = new Sim(buildJaguarLevel(), start, t);
    this.x = this.sim.player.x - JAGUAR.behind - 90;
    this.beast = this.sim.addHazard({ kind: 'onca', x: this.x, y: GROUND_Y }, 'keep');
    this.beast.awake = true;
  }

  /** The round being played: 0, 1 or 2. */
  get round(): number {
    return Math.min(JAGUAR.rounds.length - 1, this.script.round);
  }

  /** The pattern of the round being played. */
  get pattern(): Pattern {
    return this.script.pattern;
  }

  /** How far from the left of the view he is kept: further left while she leaps and eats, to show what is ahead, and further right while the boss talks, to show all of her. */
  get lead(): number {
    if (this.talking) return JAGUAR.talkLead;
    return this.stage === 'leap' || this.stage === 'back' ? O.lead : JAGUAR.cameraLead;
  }

  /** The top of the helmet: along the trail, and above it. */
  get helmet(): { x: number; up: number } {
    return { x: this.x + this.face * JAGUAR.helmetAhead, up: this.up + JAGUAR.helmet };
  }

  /** The height of her leap over the trail, at this moment of it. */
  private leapUp(u: number): number {
    const to = FLOORS[this.floor]!;
    const top = Math.max(this.fromUp, to) + JAGUAR.leapHeight;
    // Two halves of a parabola: up to the top, then down on the floor.
    return u < 0.5 ? this.fromUp + (top - this.fromUp) * (1 - (1 - 2 * u) ** 2) : to + (top - to) * (1 - (2 * u - 1) ** 2);
  }

  step(input: PlayerInput, dt: number): BossEvent[] {
    const sim = this.sim;
    const p = sim.player;
    const before = p.y;
    const lives = sim.lives;
    const events: BossEvent[] = sim.step(input, dt);
    // A fall is only possible in the river, and the river is the first thing of its round.
    if (events.some((e) => e.type === 'fall')) this.script.fall();
    if (sim.status !== 'running') {
      this.place();
      return events;
    }
    const round = JAGUAR.rounds[this.round]!;
    const behind = p.x - JAGUAR.behind;
    const spot = this.spot;
    this.timer -= dt;
    if (this.talking && this.stage === 'intro') this.timer = listening(sim, this.timer, dt);

    if (this.stage === 'intro') {
      this.x = behind - 90 * Math.max(0, this.timer / JAGUAR.intro);
      if (this.timer <= 0) this.begin(this.script.pattern, events);
    } else if (this.stage === 'bote') {
      this.charge(dt, events);
    } else if (this.stage === 'away') {
      // Up into the trees while he crosses, and down behind him on the far bank.
      this.x = behind;
      this.up = Math.min(320, this.up + (320 / JAGUAR.away) * dt);
      if (this.stretch && p.x >= this.stretch.end && p.grounded) {
        this.script.next();
        this.dropIn();
      }
    } else if (this.stage === 'chase') {
      this.run(dt, sim.lives < lives, events);
    } else if (this.stage === 'drop') {
      const u = 1 - Math.max(0, this.timer) / JAGUAR.bote.drop;
      this.x = behind;
      this.up = 220 * (1 - u) ** 2;
      if (this.timer <= 0) {
        this.up = 0;
        this.begin(this.script.pattern, events);
      }
    } else if (this.stage === 'stalk') {
      this.x += (behind - this.x) * Math.min(1, dt * JAGUAR.settle.stalk[0]);
      this.up += (0 - this.up) * Math.min(1, dt * JAGUAR.settle.stalk[1]);
      // Every round is played at a set place, so the boughs are where the round needs them.
      if (this.timer <= 0 && !spot) this.spot = this.setUp(events);
      else if (spot && p.x >= spot.cue) {
        this.stage = 'point';
        this.floor = round.floor;
        this.shown = round.feint ? 1 - round.floor : round.floor;
      }
    } else if (this.stage === 'point' && spot) {
      this.x = behind;
      if (p.x >= spot.cue + O.point) {
        this.stage = 'cast';
        this.shown = this.floor;
        this.steakX = spot.x;
        events.push({ type: 'bossCast', floor: this.floor });
      }
    } else if (this.stage === 'cast' && spot) {
      this.x = behind;
      if (p.x >= spot.cue + O.point + O.cast) {
        this.stage = 'leap';
        this.timer = JAGUAR.leap;
        this.fromX = this.x;
        this.fromUp = this.up;
        this.leapFrom = p.x;
        events.push({ type: 'bossLeap' });
      }
    } else if (this.stage === 'leap') {
      // Her leap is as long as this much of his way: she is down when he is the set distance from her.
      const u = Math.min(1, (p.x - this.leapFrom) / O.leap);
      this.timer = (1 - u) * JAGUAR.leap;
      this.x = this.fromX + (this.steakX - this.fromX) * u;
      this.up = this.leapUp(u);
      if (u >= 1) {
        // Down on it, and round to face him: the two of them stare him down over the steak.
        this.stage = 'back';
        this.up = FLOORS[this.floor]!;
        this.x = this.steakX;
        this.face = -1;
        events.push({ type: 'bossLand' });
      }
    } else if (this.stage === 'back') {
      // She stays where she came down, with the steak.
      if (this.stomped(before)) {
        p.vy = -derived(this.t).jumpSpeed * JAGUAR.bounce;
        p.fastFall = false;
        p.grounded = false;
        this.hp--;
        this.script.hit();
        sim.score += JAGUAR.scoreHit;
        events.push({ type: 'bossHit', hp: this.hp });
        if (this.hp <= 0) {
          this.stage = 'down';
          sim.status = 'clear';
          events.push({ type: 'bossDown' }, { type: 'clear' });
        } else {
          this.stage = 'reel';
          this.timer = JAGUAR.reel;
          this.face = 1;
        }
      } else if (sim.lives < lives || p.x > this.x + O.past) {
        // She hurt him, or he has gone by her: the opening again, and only the opening.
        this.script.miss();
        events.push({ type: 'bossMiss' });
        this.face = 1;
        this.stalk(JAGUAR.again);
      }
    } else if (this.stage === 'reel') {
      this.x += (behind - this.x) * Math.min(1, dt * JAGUAR.settle.reel[0]);
      this.up += (0 - this.up) * Math.min(1, dt * JAGUAR.settle.reel[1]);
      if (this.timer <= 0) this.begin(this.script.pattern, events);
    }
    this.place();
    return events;
  }

  /** Starts a pattern of the round. */
  private begin(pattern: Pattern, events: BossEvent[]): void {
    events.push({ type: 'bossPattern', pattern });
    this.flat = false;
    this.face = 1;
    this.threat = undefined;
    this.hunting = false;
    if (pattern.kind === 'opening') {
      this.stalk(0.3);
    } else if (pattern.kind === 'attack') {
      this.bote(pattern.form, events);
    } else {
      const pieces = forestStretches();
      const piece = pieces[pattern.form % pieces.length]!;
      this.stretch = this.lay(piece, events);
      // A piece with water is crossed with her out of the way. A dry one she runs him down along.
      if (this.stretch.waters?.length) {
        this.stage = 'away';
        this.timer = JAGUAR.away;
      } else {
        this.stage = 'chase';
        this.rest = 0;
      }
    }
  }

  private stalk(wait: number): void {
    this.stage = 'stalk';
    this.timer = wait;
    this.spot = undefined;
  }

  /**
   * Chooses where the opening is played: where he is when the boss points, and where she
   * comes down. On the trail that is under the long low bough of a period to come. The round
   * on the boughs gets boughs of its own, laid ahead out of the view.
   */
  private setUp(events: BossEvent[]): { cue: number; x: number } {
    const sim = this.sim;
    const p = sim.player;
    const way = O.point + O.cast + O.leap + O.ahead;
    const arena = (s: Solid): boolean => !!s.oneWay && !s.gone && !!s.name?.startsWith('bough');
    if (JAGUAR.rounds[this.round]!.floor === 0) {
      let k = Math.ceil((p.x + 8 - (O.seat - way)) / JAGUAR.period);
      // Not where a stretch has cleared the boughs away.
      const there = (n: number): boolean => sim.solids.some((s) => arena(s) && Math.abs(s.x - (n * JAGUAR.period + JAGUAR.lowAt)) < 1);
      while (!there(k) && k * JAGUAR.period < JAGUAR.trailLength) k++;
      return { cue: k * JAGUAR.period + O.seat - way, x: k * JAGUAR.period + O.seat };
    }
    const R = O.rig;
    const from = p.x + JAGUAR.viewAhead;
    // After whatever of the arena is already in the view, and in place of what is not.
    let at = Math.ceil(p.x) + JAGUAR.stretchLead;
    for (const s of sim.solids) if (arena(s) && s.x <= from) at = Math.max(at, Math.ceil(s.x + s.w) + 24);
    for (const s of sim.solids) if (arena(s) && s.x > from && s.x < at + R.length) s.gone = true;
    const solids: Solid[] = [
      ...R.low.map(([name, x]) => perchSolid(name, at + x, LOW)),
      ...R.high.map(([name, x]) => perchSolid(name, at + x, HIGH)),
      perchSolid('hammock', at, HAMMOCK_TOP),
    ];
    for (const s of solids) {
      sim.addSolid(s);
      sim.level.solids.push(s);
    }
    events.push({ type: 'bossStretch', laid: { name: 'rede', x0: at, end: at + R.length, solids, hazards: [], scenery: [], way: [] } });
    return { cue: at + R.seat - way, x: at + R.seat };
  }

  /** She comes down out of the trees behind him, and then the pattern begins. */
  private dropIn(): void {
    this.stage = 'drop';
    this.timer = JAGUAR.bote.drop;
    this.flat = false;
    this.face = 1;
  }

  /** Puts a piece of forest ahead of him, out of the view: its water, what stands in it, what is in the way. */
  private lay(piece: TrailPiece, events: BossEvent[]): Laid {
    const sim = this.sim;
    const p = sim.player;
    const laid = layTrail(piece, Math.ceil(p.x) + JAGUAR.stretchLead);
    // The boughs of the arena give way to the piece, from just out of the view to its end.
    for (const s of sim.solids) if (s.oneWay && s.name?.startsWith('bough') && s.x > p.x + JAGUAR.viewAhead && s.x < laid.end) s.gone = true;
    const waters = laid.waters ?? [];
    const first = waters[0];
    const last = waters[waters.length - 1];
    if (first && last) {
      // The trail is cut at the first bank and goes on from the last.
      const floors = sim.solids.filter((s) => s.name === 'floor');
      const trail = floors[floors.length - 1]!;
      const end = trail.x + trail.w;
      trail.w = first[0] - trail.x;
      laid.solids.push({ name: 'floor', x: last[1], y: GROUND_Y, w: end - last[1], h: 100 });
      // A fall in the river puts him back on the near bank.
      sim.level.spawn = { x: first[0] - JAGUAR.bankBack, y: GROUND_Y };
    }
    for (const s of laid.solids) {
      sim.addSolid(s);
      sim.level.solids.push(s); // so that his shadow falls on it, and a fall finds the ground
    }
    for (const h of laid.hazards) sim.addHazard(h);
    sim.level.way?.push(...laid.way);
    events.push({ type: 'bossStretch', laid });
    return laid;
  }

  /** Sets a bote up: which floors, and where in the arena it starts so that the boughs are where he needs them. */
  private bote(form: number, events: BossEvent[]): void {
    const B = JAGUAR.bote;
    const sim = this.sim;
    const p = sim.player;
    this.stage = 'bote';
    this.phase = 'wait';
    this.form = Math.min(form, B.charges.length - 1);
    this.charges = B.charges[this.form]!;
    this.chargeIndex = 0;
    this.rel = this.x - p.x;
    // From the first tell to her reaching him, if he only runs.
    const reach = (JAGUAR.behind - BODY.front - this.t.bodyHalfWidth) / B.speed[this.form]!;
    const from = B.meets - this.t.runSpeed * (B.tell[this.form]! + reach);
    let k = Math.ceil((p.x - from) / JAGUAR.period);
    // Not where a stretch has cleared the boughs away.
    const there = (n: number): boolean => sim.solids.some((s) => s.oneWay && !s.gone && s.name === 'bough-112' && Math.abs(s.x - (n * JAGUAR.period + JAGUAR.lowAt)) < 1);
    while (!there(k) && k * JAGUAR.period < JAGUAR.trailLength) k++;
    if (this.form > 0) {
      // The hard form needs rotten boughs to dive through where the low floor has a gap: put there out of the view.
      while (k * JAGUAR.period + B.rotten[0] < p.x + JAGUAR.viewAhead) k++;
      const at = k * JAGUAR.period;
      const short = sim.solids.find((s) => s.name === 'bough-48' && Math.abs(s.x - (at + B.rotten[0])) < 1 && Math.abs(GROUND_Y - LOW - s.y) < 1);
      if (short) short.gone = true;
      const solids: Solid[] = [...B.rotten.map((x) => perchSolid('bough-rotten', at + x, LOW)), perchSolid('bough-24', at + B.bridge, LOW)];
      for (const s of solids) {
        sim.addSolid(s);
        sim.level.solids.push(s);
      }
      events.push({ type: 'bossStretch', laid: { name: 'bote', x0: at, end: at + JAGUAR.period, solids, hazards: [], scenery: [], way: [] } });
    }
    this.base = k * JAGUAR.period;
    this.cueX = this.base + from;
  }

  /** Where he is when a charge that waits for its place starts to show: early enough that she reaches him there, if he only runs. */
  private holdUntil(c: Charge): number {
    const B = JAGUAR.bote;
    const reach = (B.out - BODY.front - this.t.bodyHalfWidth) / B.speed[this.form]!;
    return this.base + (c.meets ?? 0) - this.t.runSpeed * (B.turn + reach);
  }

  /** She starts showing charge `index`. */
  private tell(index: number, events: BossEvent[]): void {
    const B = JAGUAR.bote;
    const c = this.charges[index]!;
    this.chargeIndex = index;
    this.flat = true;
    if (!this.threat) this.warn(c, events);
    if (c.meets !== undefined && this.sim.player.x < this.holdUntil(c)) {
      // Out of sight ahead, until the place.
      this.phase = 'hold';
      this.face = -1;
      this.rel = B.out;
      this.up = FLOORS[c.floor]!;
      return;
    }
    this.phase = 'tell';
    // The floor has been showing since the charge before went by him: she only waits out what is left of the tell.
    this.tellTime = Math.max(c.from === 'ahead' ? B.turn : 0.3, B.tell[this.form]! - this.warned);
    this.timer = this.tellTime;
    this.face = c.from === 'ahead' ? -1 : 1;
    this.fromRel = c.from === 'ahead' ? B.out : index > 0 ? -B.out : this.rel;
    this.fromUp = index > 0 ? FLOORS[c.floor]! : this.up;
    this.rel = this.fromRel;
  }

  private warn(c: Charge, events: BossEvent[]): void {
    this.threat = { ...c, running: false };
    this.warned = 0;
    events.push({ type: 'bossCharge', floor: c.floor, from: c.from });
  }

  /** One step of the bote. */
  private charge(dt: number, events: BossEvent[]): void {
    const B = JAGUAR.bote;
    const p = this.sim.player;
    const c = this.charges[this.chargeIndex]!;
    const next = this.charges[this.chargeIndex + 1];
    if (this.threat && !this.threat.running) this.warned += dt;
    if (this.phase === 'wait') {
      this.rel += (-JAGUAR.behind - this.rel) * Math.min(1, dt * 6);
      this.up += (0 - this.up) * Math.min(1, dt * 8);
      if (p.x >= this.cueX) this.tell(0, events);
    } else if (this.phase === 'hold') {
      this.rel = B.out;
      if (p.x >= this.holdUntil(c)) this.tell(this.chargeIndex, events);
    } else if (this.phase === 'tell') {
      const u = smooth(Math.min(1, 1 - this.timer / this.tellTime));
      // From behind she gathers herself at his heels. From ahead she is still in the trees.
      this.rel = c.from === 'behind' ? mix(this.fromRel, -JAGUAR.behind, u) : B.out;
      this.up = mix(this.fromUp, FLOORS[c.floor]!, u);
      if (this.timer <= 0) {
        this.phase = 'sweep';
        this.up = FLOORS[c.floor]!;
        if (this.threat) this.threat.running = true;
        events.push({ type: 'bossSweep' });
      }
    } else {
      this.rel += this.face * B.speed[this.form]! * dt;
      const clear = BODY.back + this.t.bodyHalfWidth + 4;
      if (this.threat?.running && this.face * this.rel > clear) {
        // She has gone by him: the floor of the next charge shows from now.
        this.threat = undefined;
        if (next) this.warn(next, events);
      }
      if (this.face * this.rel >= B.out) {
        if (next) this.tell(this.chargeIndex + 1, events);
        else {
          // The last charge has taken her out behind him: from there she comes up for what is next.
          this.x = p.x + this.rel;
          this.begin(this.script.next(), events);
          return;
        }
      }
    }
    this.x = p.x + this.rel;
  }

  /** One step of the chase. `hurt` is true when he has just lost a life, to her or to a root. */
  private run(dt: number, hurt: boolean, events: BossEvent[]): void {
    const C = JAGUAR.chase;
    const p = this.sim.player;
    const laid = this.stretch!;
    const far = p.x - C.far;
    this.up += (0 - this.up) * Math.min(1, dt * 8);
    if (hurt) this.rest = C.rest;
    this.rest = Math.max(0, this.rest - dt);
    const was = this.hunting;
    this.hunting = p.x >= laid.x0 && this.rest <= 0;
    if (this.hunting && !was) events.push({ type: 'bossLeap' });
    // Closing on him, unless he sprints. Giving him room, she falls back to the edge of the view.
    if (this.hunting) this.x = Math.max(this.x + C.speed * dt, far);
    else this.x += (far - this.x) * Math.min(1, dt * 4);
    if (p.x >= laid.end) this.begin(this.script.next(), events);
  }

  /** Puts the hazard the Sim knows where she is. She hurts with the steak in her mouth, on a charge, and in the chase. */
  private place(): void {
    const charging = this.stage === 'bote' && this.phase === 'sweep';
    this.beast.x = this.x;
    this.beast.y = GROUND_Y - this.up;
    this.beast.spent = false;
    this.beast.data.live = this.stage === 'back' || charging || (this.stage === 'chase' && this.hunting) ? 1 : 0;
    this.beast.data.flat = charging ? 1 : 0;
    this.beast.data.face = this.face;
  }

  /** A dive on to the helmet: his feet come down through its top while he is over it. */
  private stomped(before: number): boolean {
    const p = this.sim.player;
    if (!p.fastFall || p.grounded) return false;
    const h = this.helmet;
    const top = GROUND_Y - h.up;
    const reach = JAGUAR.helmetHalf + this.t.bodyHalfWidth;
    return before <= top + 2 && p.y >= top - 4 && Math.abs(p.x - h.x) <= reach;
  }
}

/**
 * Plays the fight for the tests, and for `?debug&bot`. In the opening it goes up to the floor
 * above hers, waits for her to come under, jumps and dives on the helmet. On a bote it gets
 * off the floor she shows. A stretch it plays by its written way.
 */
export class JaguarBot {
  private hold = 0;
  private way = new WayBot();

  constructor(private fight: JaguarFight) {}

  decide(sim: Sim, dt: number): PlayerInput {
    const f = this.fight;
    const p = f.sim.player;
    const t = TUNING;
    this.hold = Math.max(0, this.hold - dt);
    const out = { ...NO_INPUT, jumpHeld: this.hold > 0 };
    if (f.sim.status !== 'running') return out;
    if (f.stage === 'away' || f.stage === 'chase') return this.way.decide(sim, dt);
    const upNow = GROUND_Y - p.y;
    if (f.stage === 'bote') return this.dodge(out, upNow);
    const chasing = f.stage === 'cast' || f.stage === 'leap' || f.stage === 'back';
    if (!chasing) return out;
    const perch = f.floor === 0 ? LOW : HIGH; // where he has to jump from
    const helmet = f.helmet;
    if (!p.grounded) {
      // In the air over the helmet: dive.
      if (f.stage === 'back' && !p.fastFall && upNow > helmet.up + 6 && Math.abs(p.x + p.vx * ((upNow - helmet.up) / t.fastFallSpeed) - helmet.x) < 6) return { ...out, duckPressed: true, duckHeld: true };
      return out;
    }
    if (upNow >= perch - 1) {
      // On the floor above hers: jump when she is close enough to be under him at the top of it.
      const gap = helmet.x - p.x;
      if (f.stage === 'back' && gap > 0 && gap < p.vx * 0.5 + 1) return this.jump(out);
      return out;
    }
    // Lower than that: jump when a held jump from here comes down on a bough of the next floor up.
    const next = upNow < LOW - 1 ? LOW : HIGH;
    const lands = this.landsAt(next, upNow);
    const bough = f.sim.solids.find((s) => s.oneWay && !s.gone && Math.abs(GROUND_Y - next - s.y) < 1 && lands > s.x + 8 && lands < s.x + 24);
    if (bough) return this.jump(out);
    return out;
  }

  /** Where a held jump from here comes down through a floor `next` above the trail. */
  private landsAt(next: number, upNow: number): number {
    const t = TUNING;
    const p = this.fight.sim.player;
    const fall = Math.sqrt((2 * (t.jumpHeight - (next - upNow))) / (derived(t).gravity * t.fallGravityScale));
    return p.x + p.vx * (t.jumpRiseTime + fall);
  }

  /** On a bote: off the floor she shows, as soon as there is somewhere to go. */
  private dodge(out: PlayerInput, upNow: number): PlayerInput {
    const f = this.fight;
    const p = f.sim.player;
    const threat = f.threat;
    if (!threat) return out;
    const low = (s: Solid): boolean => !!s.oneWay && !s.gone && Math.abs(GROUND_Y - LOW - s.y) < 1;
    if (threat.floor === 0) {
      // Off the trail: up on a low bough, wherever a jump comes down on one.
      if (!p.grounded || upNow > LOW - 1) return out;
      const lands = this.landsAt(LOW, upNow);
      return f.sim.solids.some((s) => low(s) && lands > s.x + 8 && lands < s.x + s.w - 8) ? this.jump(out) : out;
    }
    // Off the low boughs: a hop, and a dive through the rotten bough under him.
    const rotten = f.sim.solids.find((s) => low(s) && s.rotten && p.x > s.x + 8 && p.x < s.x + s.w - 8);
    if (p.grounded) return Math.abs(upNow - LOW) < 1 && rotten && p.x < rotten.x + rotten.w - 30 ? { ...out, jumpPressed: true, jumpHeld: true } : out;
    if (rotten && !p.fastFall && upNow > LOW + 12) return { ...out, duckPressed: true, duckHeld: true };
    return out;
  }

  private jump(out: PlayerInput): PlayerInput {
    this.hold = 0.6;
    return { ...out, jumpPressed: true, jumpHeld: true };
  }
}

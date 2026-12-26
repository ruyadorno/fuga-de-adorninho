import { STREET_STRETCHES } from '../levels/streetStretches';
import { GROUND_Y } from '../levels/testTrack';
import { BOSS, FIGHT, TUNING, type Tuning, derived } from '../tuning';
import { Bot, timeAbove } from './bot';
import { FightScript, type Pattern, listening } from './fightScript';
import { type Hazard, registerHazard } from './hazards';
import type { Level } from './level';
import { bodyRect } from './player';
import { Sim, type SimEvent, type SimStart } from './sim';
import { type Laid, layPiece } from './stretch';
import { NO_INPUT, type PlayerInput, type Rect } from './types';
import { WayBot } from './wayBot';

/**
 * The helicopter boss of Scenario 1. Three rounds, and each ends with the opening: the boss
 * drops what the other bosses throw (a tyre bounces along the street: jump; a spanner flies at
 * head height: slide), then the helicopter lowers a grabbing claw, which sticks in the ground
 * for a moment. Landing on the stuck claw's flat top is the only way to hurt it. Three of
 * those bring the helicopter down.
 *
 * Before the opening a round has an attack, a stretch of street, or both (`FIGHT.rounds`).
 * The attack is the rasante: the helicopter itself sweeps the street, low with its skids at
 * head height (slide) or high with a hook dragging along the pavement (jump). A stretch is
 * a piece of street laid ahead of him, which he crosses while the helicopter keeps away.
 */
export { BOSS };

const SIZE = BOSS.size;
const CLAW = BOSS.clawHurt;

type Thrown = 'tyre' | 'spanner';
/** What the helicopter drops has names of its own: the road has a tyre and a spanner too, with other rules. */
const DROPPED = 'dropped-';

/**
 * Something dropped from the helicopter: it comes down to the street ahead and then comes at
 * him along it. `up` is how far over the street its underside is, by the time since it landed.
 */
function thrown(name: Thrown, answer: 'jump' | 'duck', up: (landed: number) => number): void {
  const [w, tall] = SIZE[name];
  const inset = BOSS.inset[name];
  registerHazard({
    name: DROPPED + name,
    answer,
    w,
    h: tall,
    init: (h) => {
      h.data.speed = BOSS.throwSpeed;
      h.data.lift = 1; // 1 at the helicopter, 0 once it is down in its lane
    },
    update: (h, dt) => {
      h.x -= h.data.speed! * dt;
      h.data.lift = Math.max(0, h.data.lift! - dt / BOSS.throwDrop);
      h.y = GROUND_Y - up(Math.max(0, h.age - BOSS.throwDrop));
    },
    hurt: (h) => (h.data.lift! > 0.25 ? [] : [{ x: h.x + inset, y: h.y - tall + inset, w: w - inset * 2, h: tall - inset * 2 }]),
  });
}
thrown('tyre', 'jump', (landed) => BOSS.tyreBounce * Math.abs(Math.sin(landed * 6)));
thrown('spanner', 'duck', () => BOSS.spannerUp);

/** The claw: comes down, sticks, and after a while pulls free. Its sides hurt; its top is the opening. */
registerHazard({
  name: 'claw',
  answer: 'stomp',
  w: SIZE.claw[0],
  h: SIZE.claw[1],
  init: (h) => {
    h.data.t = 0;
    h.data.lift = 1;
    h.data.stuck = 0;
  },
  update: (h, dt) => {
    h.data.t! += dt;
    const t = h.data.t!;
    if (h.spent) {
      h.data.stuck = 0;
      h.data.lift = Math.min(1, h.data.lift! + dt * 1.6);
    } else if (t < BOSS.clawDrop) {
      const u = t / BOSS.clawDrop;
      h.data.lift = 1 - u * u; // falls faster and faster
    } else if (t < BOSS.clawDrop + BOSS.clawStuck) {
      h.data.lift = 0;
      h.data.stuck = 1;
    } else {
      h.spent = true; // nobody landed on it: it pulls free
    }
  },
  hurt: (h) => (h.data.stuck ? [{ x: h.x + CLAW.inset, y: h.y - h.kind.h + CLAW.below, w: h.kind.w - CLAW.inset * 2, h: h.kind.h - CLAW.below }] : []),
});

/** What hurts of the helicopter on a rasante: its body on a low pass, the hook on a high one. The fight puts it in place. */
registerHazard({
  name: 'rasante',
  answer: 'avoid',
  w: BOSS.rasante.body[0] + BOSS.rasante.body[1],
  h: BOSS.rasante.body[2],
  init: (h) => {
    h.data.live = 0;
    h.data.w = 0;
    h.data.h = 0;
  },
  hurt: (h) => (h.data.live ? [{ x: h.x, y: h.y - h.data.h!, w: h.data.w!, h: h.data.h! }] : []),
});

export type BossEvent =
  | SimEvent
  | { type: 'bossThrow'; kind: 'tyre' | 'spanner' }
  | { type: 'bossClaw' }
  | { type: 'bossBrake' }
  | { type: 'bossCast'; floor: number }
  | { type: 'bossLeap' }
  | { type: 'bossLand' }
  | { type: 'bossStuck' }
  | { type: 'bossMiss' }
  | { type: 'bossHit'; hp: number }
  | { type: 'bossDown' }
  /** A new pattern of the round begins. */
  | { type: 'bossPattern'; pattern: Pattern }
  /** The helicopter shows where its next pass will come, and then comes. */
  | { type: 'bossPass'; from: 'ahead' | 'behind'; low: boolean }
  | { type: 'bossSweep' }
  /** The jaguar shows the floor she will charge along, and the side she will come from. */
  | { type: 'bossCharge'; floor: number; from: 'ahead' | 'behind' }
  /** The lorry leans on the coaches: this one will be pushed off the road. */
  | { type: 'bossShove'; vehicle: number }
  /** A stretch of traffic stands in the line of coaches ahead of him. */
  | { type: 'bossTraffic'; name: string }
  /** Something of a toll plaza is about to cross the road: its sign, or (warned) its low canopy. */
  | { type: 'bossToll'; warned: boolean }
  /** A stretch of level has been laid ahead of him. */
  | { type: 'bossStretch'; laid: Laid }
  /** The excavator's bucket has bitten a hole out of the lane. */
  | { type: 'bossDig'; x0: number; x1: number }
  /** The final boss goes into its next phase: 1 the machine gone wrong, 2 the small one. */
  | { type: 'bossChange'; phase: number }
  /** A fall in the final fight: back to its last checkpoint, and the boss has the lives of that phase again. */
  | { type: 'bossBack'; hp: number };

type Stage = 'intro' | 'pass' | 'stretch' | 'throwing' | 'claw' | 'reel' | 'down';

/** Where the helicopter is during a rasante, for the rules and for the view. */
export interface Flight {
  /** The winch: along the street, and above it. */
  x: number;
  up: number;
  /** Which way its nose points: -1 toward the left of the view. */
  face: -1 | 1;
  from: 'ahead' | 'behind';
  low: boolean;
  /** Climbing back to the front, showing where it will pass, or passing. */
  phase: 'back' | 'tell' | 'sweep';
  /** How far through the phase it is, from 0 to 1. A sweep has no end to count to: it stays 0. */
  u: number;
  /** How fast it closes on him in a sweep. */
  speed: number;
}

/** A long flat street to fight on. */
export function buildBossLevel(): Level {
  const length = 1_000_000;
  return {
    id: '1-3',
    width: length,
    height: 240,
    spawn: { x: 48, y: GROUND_Y },
    solids: [{ x: -64, y: GROUND_Y, w: length + 64, h: 100, name: 'floor' }],
    hazards: [],
    pickups: [],
    checkpoints: [],
    finishX: Infinity,
    parTime: 100,
    marks: {},
    scenery: [],
    way: [],
    fight: true,
  };
}

const smooth = (u: number): number => u * u * (3 - 2 * u);
const mix = (a: number, b: number, u: number): number => a + (b - a) * u;

export class BossFight {
  readonly sim: Sim;
  hp: number = BOSS.hp;
  stage: Stage = 'intro';
  /** True while he and the boss talk before the fight (src/game/talk.ts): the first pattern waits for the last word. */
  talking = false;
  /** The claw in play, if any. */
  claw?: Hazard;
  /** The helicopter on a rasante, while one lasts. */
  flight?: Flight;
  /** The stretch of street he is crossing, or the last one he crossed. */
  stretch?: Laid;
  private script = new FightScript(FIGHT.rounds);
  private timer: number = BOSS.intro;
  private thrownCount = 0;
  private t: Tuning;
  /** The body or the hook of the helicopter on a rasante, as the rules see it. */
  private swoop: Hazard;
  private passes: ReadonlyArray<{ from: 'ahead' | 'behind'; low: boolean }> = [];
  private passIndex = 0;
  private form = 0;
  /** The winch against him: how far ahead of him it is, and where the phase started from. */
  private rel: number = BOSS.hover;
  private fromRel: number = BOSS.hover;
  private fromUp: number = BOSS.hoverUp;

  constructor(start: SimStart = {}, t: Tuning = TUNING) {
    this.t = t;
    this.sim = new Sim(buildBossLevel(), start, t);
    this.swoop = this.sim.addHazard({ kind: 'rasante', x: -1000, y: GROUND_Y }, 'keep');
    this.swoop.awake = true;
  }

  /** The round being played: 0, 1 or 2. */
  get round(): number {
    return Math.min(BOSS.rounds.length - 1, this.script.round);
  }

  /** The pattern of the round being played. */
  get pattern(): Pattern {
    return this.script.pattern;
  }

  /** What hurts of the helicopter right now, on a rasante. */
  swoopBox(): Rect | undefined {
    return this.swoop.kind.hurt(this.swoop)[0];
  }

  step(input: PlayerInput, dt: number): BossEvent[] {
    const sim = this.sim;
    const events: BossEvent[] = sim.step(input, dt);
    if (sim.status !== 'running') return events;
    const p = sim.player;
    const round = BOSS.rounds[this.round]!;
    this.timer -= dt;
    if (this.talking && this.stage === 'intro') this.timer = listening(sim, this.timer, dt);

    if (this.stage === 'intro' && this.timer <= 0) {
      this.begin(this.script.pattern, events);
    } else if (this.stage === 'pass') {
      this.fly(dt, events);
    } else if (this.stage === 'stretch') {
      if (this.stretch && p.x >= this.stretch.end) this.begin(this.script.next(), events);
    } else if (this.stage === 'throwing' && this.timer <= 0) {
      if (this.thrownCount < round.throws.length) {
        const kind = round.throws[this.thrownCount++]!;
        sim.addHazard({ kind: DROPPED + kind, x: p.x + BOSS.ahead, y: GROUND_Y }, 'drop');
        events.push({ type: 'bossThrow', kind });
        this.timer = round.gap;
      } else {
        this.claw = sim.addHazard({ kind: 'claw', x: p.x + BOSS.ahead - 10, y: GROUND_Y }, 'keep');
        this.stage = 'claw';
        events.push({ type: 'bossClaw' });
      }
    } else if (this.stage === 'claw' && this.claw) {
      const c = this.claw;
      if (c.data.stuck && c.data.announced !== 1) {
        c.data.announced = 1;
        events.push({ type: 'bossStuck' });
      }
      if (c.data.stuck && !c.spent && this.landedOn(c)) {
        c.spent = true;
        p.vy = -derived(this.t).jumpSpeed * BOSS.bounce; // bounce off it
        p.grounded = false;
        this.hp--;
        this.script.hit();
        sim.score += BOSS.scoreOpening;
        events.push({ type: 'bossHit', hp: this.hp });
        if (this.hp <= 0) {
          this.stage = 'down';
          sim.status = 'clear';
          events.push({ type: 'bossDown' }, { type: 'clear' });
        } else {
          this.stage = 'reel';
          this.timer = BOSS.reel;
        }
      } else if (c.spent) {
        // It hurt him, or it pulled free: the opening again, and only the opening.
        this.script.miss();
        events.push({ type: 'bossMiss' });
        this.stage = 'reel';
        this.timer = BOSS.reelMiss;
      }
    } else if (this.stage === 'reel' && this.timer <= 0) {
      this.claw = undefined;
      this.begin(this.script.pattern, events);
    }

    // Forget what is far behind.
    if (sim.hazards.length > 12) sim.hazards = sim.hazards.filter((h) => h.x + h.kind.w > p.x - 200 || h === this.claw || h === this.swoop);
    return events;
  }

  /** Starts a pattern of the round. */
  private begin(pattern: Pattern, events: BossEvent[]): void {
    events.push({ type: 'bossPattern', pattern });
    if (pattern.kind === 'attack') {
      this.stage = 'pass';
      this.form = Math.min(pattern.form, BOSS.rasante.passes.length - 1);
      this.passes = BOSS.rasante.passes[this.form]!;
      this.rel = BOSS.hover;
      this.flight = undefined;
      this.tell(0, events);
    } else if (pattern.kind === 'stretch') {
      const piece = STREET_STRETCHES[pattern.form % STREET_STRETCHES.length]!;
      const laid = layPiece(piece, Math.ceil(this.sim.player.x) + BOSS.stretchLead);
      for (const s of laid.solids) {
        this.sim.addSolid(s);
        this.sim.level.solids.push(s); // so that his shadow falls on it
      }
      for (const h of laid.hazards) this.sim.addHazard(h);
      this.sim.level.way?.push(...laid.way);
      this.stretch = laid;
      this.stage = 'stretch';
      events.push({ type: 'bossStretch', laid });
    } else {
      this.stage = 'throwing';
      this.thrownCount = 0;
      this.timer = BOSS.firstThrow;
    }
  }

  /** The helicopter shows where pass `index` will come. */
  private tell(index: number, events: BossEvent[]): void {
    const pass = this.passes[index]!;
    this.passIndex = index;
    this.fromRel = this.rel;
    this.fromUp = this.flight?.up ?? BOSS.hoverUp;
    this.timer = BOSS.rasante.tell[this.form]!;
    this.swoop.spent = false;
    this.flight = { x: 0, up: this.fromUp, face: pass.from === 'ahead' ? -1 : 1, from: pass.from, low: pass.low, phase: 'tell', u: 0, speed: BOSS.rasante.speed[this.form]! };
    events.push({ type: 'bossPass', from: pass.from, low: pass.low });
  }

  /** Climbs back over him to the front: before a pass from ahead, and at the end. */
  private climb(): void {
    const f = this.flight!;
    f.phase = 'back';
    f.u = 0;
    this.fromRel = this.rel;
    this.fromUp = f.up;
    this.timer = BOSS.rasante.back;
  }

  /** One step of the rasante. */
  private fly(dt: number, events: BossEvent[]): void {
    const R = BOSS.rasante;
    const f = this.flight!;
    const p = this.sim.player;
    const passUp = f.low ? R.lowUp : R.highUp;
    const next = this.passes[this.passIndex + 1];
    if (f.phase === 'tell') {
      f.u = Math.min(1, 1 - this.timer / R.tell[this.form]!);
      this.rel = mix(this.fromRel, f.from === 'ahead' ? R.from : -R.past, smooth(f.u));
      f.up = mix(this.fromUp, passUp, smooth(f.u));
      if (this.timer <= 0) {
        f.phase = 'sweep';
        f.u = 0;
        events.push({ type: 'bossSweep' });
      }
    } else if (f.phase === 'sweep') {
      this.rel += f.face * f.speed * dt;
      if (f.from === 'ahead' ? this.rel <= -R.past : this.rel >= R.past) {
        // Through. From behind him it comes back with the next pass, or over the top.
        if (next?.from === 'behind') this.tell(this.passIndex + 1, events);
        else if (f.from === 'ahead') this.climb();
        else if (next) this.tell(this.passIndex + 1, events);
        else this.endAttack(events);
      }
    } else {
      f.u = Math.min(1, 1 - this.timer / R.back);
      f.face = 1;
      this.rel = mix(this.fromRel, BOSS.hover, smooth(f.u));
      f.up = mix(this.fromUp, BOSS.hoverUp, f.u) + Math.sin(Math.PI * f.u) * (R.backUp - BOSS.hoverUp);
      if (this.timer <= 0) {
        if (next) this.tell(this.passIndex + 1, events);
        else this.endAttack(events);
      }
    }
    const now = this.flight;
    if (now) now.x = p.x + this.rel;
    this.place();
  }

  private endAttack(events: BossEvent[]): void {
    this.flight = undefined;
    this.place();
    this.begin(this.script.next(), events);
  }

  /** Puts what hurts of the helicopter where the Sim will find it. Only a sweep hurts. */
  private place(): void {
    const R = BOSS.rasante;
    const f = this.flight;
    const h = this.swoop;
    h.data.live = f?.phase === 'sweep' ? 1 : 0;
    if (!f) return;
    if (f.low) {
      // The body, from the skids up. Its nose is the longer side.
      h.data.w = R.body[0] + R.body[1];
      h.data.h = R.body[2];
      h.x = f.x - (f.face < 0 ? R.body[1] : R.body[0]);
      h.y = GROUND_Y - (f.up - 8);
    } else {
      // The hook drags along the pavement a little behind the winch.
      h.data.w = R.hook[0];
      h.data.h = R.hook[1];
      h.x = f.x - f.face * R.hookTrail - R.hook[0] / 2;
      h.y = GROUND_Y;
    }
  }

  /** Coming down onto the top of the claw. */
  private landedOn(c: Hazard): boolean {
    const p = this.sim.player;
    if (p.vy <= 0) return false;
    const body = bodyRect(p, this.t);
    const top = c.y - c.kind.h;
    const feet = body.y + body.h;
    // Generous on purpose: this is the one moment of the fight that must never feel unfair.
    const { above, below, side } = BOSS.clawLanding;
    return feet >= top - above && feet <= top + below && body.x + body.w > c.x - side && body.x < c.x + c.kind.w + side;
  }
}

/**
 * A player for the helicopter fight, for the tests and for `?bot`. The opening is the plain
 * bot's business, a stretch is played by its written way, and on a rasante it slides under
 * the body and jumps the hook as late as a player would.
 */
export class HeliBot {
  private bot: Bot;
  private way = new WayBot();
  private hold = 0;
  private duck = false;

  constructor(
    private readonly fight: BossFight,
    private readonly t: Tuning = TUNING,
  ) {
    this.bot = new Bot(t);
  }

  decide(sim: Sim, dt: number): PlayerInput {
    if (sim.status !== 'running') return NO_INPUT;
    if (this.fight.stage === 'stretch') return this.way.decide(sim, dt);
    if (this.fight.stage === 'pass') return this.dodge(sim, dt);
    return this.bot.decide(sim, dt);
  }

  private dodge(sim: Sim, dt: number): PlayerInput {
    const f = this.fight.flight;
    const box = this.fight.swoopBox();
    const p = sim.player;
    const half = this.t.bodyHalfWidth;
    this.hold = Math.max(0, this.hold - dt);
    let pressed = false;
    const was = this.duck;
    this.duck = false;
    if (f && box) {
      // How far it still has to come, and whether it has gone by.
      const gap = f.face < 0 ? box.x - (p.x + half) : p.x - half - (box.x + box.w);
      const gone = gap < -(box.w + 2 * half + 4);
      const eta = gap / f.speed;
      if (f.low) this.duck = !gone && eta < 0.2;
      else if (p.grounded && !gone && this.hold <= 0 && eta <= timeAbove(box.h + 3, this.t).rise + 0.05) {
        pressed = true;
        this.hold = 0.3;
      }
    }
    return { ...NO_INPUT, jumpPressed: pressed, jumpHeld: pressed || this.hold > 0, duckPressed: this.duck && !was, duckHeld: this.duck };
  }
}

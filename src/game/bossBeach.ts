import { PHASE_STRETCHES, beachStretches } from '../levels/beachStretches';
import { BEACH_BOSS_PHASE } from '../levels/phases';
import { GROUND_Y } from '../levels/testTrack';
import { DIGGER, TUNING, type Tuning, derived } from '../tuning';
import './beachThings';
import type { BossEvent } from './boss';
import { FightScript, type Pattern } from './fightScript';
import { type Hazard, createHazard, groundBox, registerHazard } from './hazards';
import { DUCK_CLEARANCE } from './hazards-phase1';
import type { Level } from './level';
import { Sim, type SimStart } from './sim';
import type { Laid } from './stretch';
import { type TrailPiece, layTrail } from './trailPiece';
import { NO_INPUT, type PlayerInput, type Solid } from './types';
import { WayBot } from './wayBot';

/**
 * The final boss, at the end of Scenario 4: the boss has come to build offices on the beach,
 * on an excavator. Nine lives in three phases of three rounds.
 *
 * Phase 1, the machine: it drives ahead of him, on the sand behind his lane. Its attack is a
 * caçamba: a mark on the sand, and the bucket bites a hole out of the lane there (one at a
 * time, then in pairs). Phase 2, em pane: it blinks red and everything comes sooner. O
 * rompedor is a hammer on the arm that sends waves of sand along the lane (hop), a varredura
 * the arm swept through the lane, low (jump) or high (slide). Phase 3, a mini: a small
 * excavator drives out of the big one and runs in his own lane, both ways: a investida is
 * the machine itself (jump it), o pião its arm as it spins, low or high.
 *
 * Every round ends with the opening, the only time the boss can be hit. In the first two
 * phases the bucket comes down and sticks in the sand: its back is a step, and from it a
 * jump and a dive land on the boss's hard hat. The small machine stalls instead, and its
 * hat is low enough for a jump and a dive from the sand. The bucket in the sand is steel:
 * whoever runs into it instead of jumping on to its back is hurt. The middle round of each
 * phase is a stretch of beach to cross first, with nothing of the boss in it.
 *
 * A phase has a third attack, its variation. In the first two it is a bola: a ball on a chain,
 * thrown out through his lane and hauled back in from behind him, low (jump) or high (slide).
 * In the third it is o arremesso: the small machine keeps ahead of him and its driver throws
 * what the lorry's driver threw, a tyre along the sand (jump) and a spanner at his head (slide).
 *
 * A missed opening does not come again by itself, and what comes before the next one is not
 * the same thing every time: `DIGGER.after` has, for each phase, an attack, a short stretch or
 * both for each miss in turn. The stretch over the water is laid once in a fight; when
 * obstacles come again they are a short dry stretch. The fight has two checkpoints and no
 * more, one after each three hits. A fall (into a hole) puts the fight back to the last of
 * them: the phase from its first round, with the boss's three lives of it back, and his own
 * back up to the five he started with. A game continued after a game over starts there too.
 */
export { DIGGER };

export { BEACH_BOSS_PHASE };

const D = DIGGER;
const SPAWN = 48;

/** What the machine hurts with at this moment: one box, put in place by the fight. */
registerHazard({
  name: 'escavadeira',
  answer: 'jump',
  w: 1,
  h: 1,
  init: (h) => {
    h.data.live = 0;
  },
  hurt: (h) => (h.data.live ? [{ x: h.data.bx!, y: h.data.by!, w: h.data.bw!, h: h.data.bh! }] : []),
});

/** A wave of sand from the hammer: it runs along the lane at him, and a hop clears it. */
registerHazard({
  name: 'vaga',
  answer: 'jump',
  w: D.hammer.wave[0],
  h: D.hammer.wave[1],
  update: (h, dt) => {
    h.x -= D.hammer.speed * dt;
  },
  hurt: (h) => groundBox(h, 8, 3),
});

/**
 * What the small machine's driver throws: it leaves the cab, comes down to the height it flies
 * at, and travels along the lane at him. `up` is how far over the sand its underside is, by its age.
 */
function lancado(name: string, answer: 'jump' | 'duck', size: readonly [number, number], up: (age: number) => number): void {
  const [w, h] = size;
  registerHazard({
    name,
    answer,
    w,
    h,
    init: (hz) => {
      hz.data.lift = 1;
    },
    update: (hz, dt) => {
      const rise = Math.min(1, hz.age / D.throw.rise);
      const from = GROUND_Y - D.throw.hand[1];
      const flying = GROUND_Y - up(hz.age);
      hz.x -= D.throw.speed * dt;
      hz.y = from + (flying - from) * (1 - (1 - rise) * (1 - rise));
      hz.data.lift = 1 - rise;
    },
    // On its way down from his hand it is not yet in anybody's way.
    hurt: (hz) => ((hz.data.lift ?? 1) < 0.2 ? [{ x: hz.x + 2, y: hz.y - h + 2, w: w - 4, h: h - 4 }] : []),
  });
}
lancado('lancado-tyre', 'jump', D.throw.tyre, (age) => D.throw.tyreBounce * Math.abs(Math.sin(age * 6)));
lancado('lancado-spanner', 'duck', D.throw.spanner, () => DUCK_CLEARANCE + 2);

/** True for what the small machine's driver has thrown. */
export const isThrown = (h: Hazard): boolean => h.kind.name.startsWith('lancado-');

/** Sand for as long as the fight lasts. A continued game has the phases already won as checkpoints behind it. */
export function buildDiggerLevel(phase = 0): Level {
  const solids: Solid[] = [{ x: -64, y: GROUND_Y, w: D.length + 64, h: 100, name: 'floor' }];
  return {
    id: BEACH_BOSS_PHASE,
    width: D.length,
    height: 240,
    spawn: { x: SPAWN, y: GROUND_Y },
    solids,
    hazards: [],
    pickups: [],
    checkpoints: Array.from({ length: phase }, () => SPAWN),
    finishX: Infinity,
    parTime: 220,
    marks: {},
    scenery: [],
    way: [],
    light: 'dusk',
  };
}

export type DiggerStage = 'intro' | 'strike' | 'hammer' | 'pass' | 'throw' | 'away' | 'aim' | 'stuck' | 'reel' | 'again' | 'change' | 'down';

/** How the big machine holds its arm, for the view. */
export type DiggerPose = 'carry' | 'reach' | 'bite' | 'raise' | 'stuck' | 'hit' | 'hammer-up' | 'hammer-down';

/** Something that passes through his lane: what, from which side, at which height, and where it is. */
export interface Pass {
  what: 'arm' | 'mini' | 'spin' | 'ball';
  from: 'ahead' | 'behind';
  low: boolean;
  /** Showing at the edge, or on its way through. */
  phase: 'tell' | 'run';
  /** Its left edge along the sand, and its width. */
  x: number;
  w: number;
  /** Seconds it has been showing. */
  warned: number;
}

interface Bite {
  at: number;
  x0: number;
  marked: boolean;
  done: boolean;
}

export class DiggerFight {
  readonly sim: Sim;
  hp: number = D.hp;
  stage: DiggerStage = 'intro';
  /** The seat of the machine that is fighting (the big one, or the small one in phase 3), along the sand. */
  x: number;
  /** Which way the machine faces: -1 toward the left, at him. The big one turns its house round only to sweep from behind. */
  face: -1 | 1 = -1;
  /** Seconds left of the stage, and seconds since it began. */
  timer: number = D.intro;
  clock = 0;
  /** Where the bucket will come down, as marks on the sand: from where to where. */
  marks: Array<[number, number]> = [];
  /** What the bucket has dug, from where to where. */
  holes: Array<[number, number]> = [];
  /** What is passing through his lane, while something is. */
  pass?: Pass;
  /** The stretch of beach he is crossing, or the last one he crossed. */
  stretch?: Laid;
  /** The back of the stuck bucket, while it can be stood on. */
  bucket?: Solid;
  /** Where the big machine was left when the small one drove out of it. */
  wreck?: number;
  /** In the opening, when the bucket stops halfway to fool him: true while it is stopped. */
  feinting = false;
  /** Seconds the hammer has left in the sand after a blow, for the view. */
  blow = 0;
  /** The shortest warning any attack has given so far, in seconds: the tests hold it to 0.8. */
  shortest = Infinity;
  private script = new FightScript(D.rounds);
  private t: Tuning;
  private box: Hazard;
  private bites: Bite[] = [];
  private passes: Array<readonly [string, string, string]> = [];
  private passIndex = 0;
  private rest = 0;
  private blows = 0;
  private nextBlow = 0;
  private redo = false;
  /** What is still to be played before the opening is offered again, after a miss. */
  private extra: Pattern[] = [];
  /** How many openings have been missed, and the last thing played that was not an opening. */
  private misses = 0;
  private last?: Pattern;
  /** The stretches laid so far that are laid only once, and how many short ones have taken a place. */
  private laidOnce = new Set<number>();
  private shorts = 0;
  /** What is still to be thrown, and when the next thing is. */
  /** The ball: its middle along the sand, how far over the sand, and whether it lies out behind him. */
  private ballX = 0;
  private ballUp = 60;
  private ballOut = false;
  private throws: string[] = [];
  private nextThrow = 0;
  private seat = 0;
  private from = 0;
  private biting = 0;
  private changed: number;

  constructor(start: SimStart = {}, t: Tuning = TUNING) {
    this.t = t;
    const phase = Math.max(0, Math.min(2, (start.checkpoint ?? -1) + 1));
    this.sim = new Sim(buildDiggerLevel(phase), start, t);
    this.sim.fallSpares = true;
    this.script.round = phase * 3;
    this.hp = D.hp - phase * 3;
    this.changed = phase;
    this.x = this.sim.player.x + D.ahead + 140;
    if (phase === 2) this.wreck = this.sim.player.x - 400;
    this.box = createHazard({ kind: 'escavadeira', x: 0, y: GROUND_Y });
    this.box.awake = true;
    this.sim.hazards.push(this.box);
  }

  /** The round being played, from 0 to 8, and the phase it belongs to. */
  get round(): number {
    return Math.min(D.rounds.length - 1, this.script.round);
  }

  get phase(): number {
    return Math.floor(this.round / 3);
  }

  /** True in phase 3: the small machine is the one that fights. */
  get mini(): boolean {
    return this.changed >= 2;
  }

  get pattern(): Pattern {
    return this.script.pattern;
  }

  private get opening(): (typeof D.open)[number] {
    return D.open[this.mini ? 2 : this.changed]!;
  }

  /** The top of the hard hat: along the sand, and above it. */
  get hat(): { x: number; up: number; half: number } {
    const o = this.opening;
    return { x: this.x, up: o.hat, half: o.half };
  }

  /** True while the ball on its chain is the attack. */
  get balling(): boolean {
    return this.stage === 'pass' && this.passes[0]?.[0] === 'ball';
  }

  /** How wide and how high something through the lane hurts. */
  passSize(pass: Pass): readonly [number, number] {
    return (pass.what === 'ball' ? D.ball : D.pass[pass.what])[pass.low ? 'low' : 'high'];
  }

  /** How fast it travels along the sand. */
  passSpeed(pass: Pass): number {
    const side = pass.from === 'ahead' ? 0 : 1;
    return pass.what === 'ball' ? D.ball.speed[Math.min(1, this.changed)]![side]! : D.pass[pass.what].speed[side]!;
  }

  /** Where the middle of the ball is, while the ball is the attack: under the arm, in flight, or out behind him. */
  get ball(): { x: number; y: number } | undefined {
    return this.balling ? { x: this.ballX, y: GROUND_Y - this.ballUp } : undefined;
  }

  /** Where the ball hangs from the arm, along the sand: its left edge. */
  private get ballHome(): number {
    return this.x - D.ball.reach - D.ball.low[0] / 2;
  }

  /** How the big machine holds its arm. */
  get pose(): DiggerPose {
    if (this.stage === 'stuck') return 'stuck';
    if (this.stage === 'reel') return 'hit';
    if (this.stage === 'aim') return this.feinting ? 'reach' : 'raise';
    if (this.stage === 'hammer') return this.blow > 0 ? 'hammer-down' : 'hammer-up';
    if (this.stage === 'strike') {
      if (this.biting > 0) return 'bite';
      if (this.marks.length) return 'reach';
    }
    // A varredura shows its height from the start: the bucket down by the sand, or held out at his head.
    if (this.stage === 'pass' && this.pass?.what === 'arm') return this.pass.low ? 'bite' : 'reach';
    // The ball hangs from the arm held up while it is shown, and the arm is flung out with it.
    if (this.stage === 'pass' && this.balling) return this.pass?.phase === 'run' && this.pass.from === 'ahead' ? 'reach' : 'raise';
    return 'carry';
  }

  step(input: PlayerInput, dt: number): BossEvent[] {
    const sim = this.sim;
    const p = sim.player;
    const before = p.y;
    const lives = sim.lives;
    const events: BossEvent[] = sim.step(input, dt);
    if (events.some((e) => e.type === 'fall')) {
      // Back to the last checkpoint: the phase from its first round, and what the boss lost in it given back.
      const won = Math.min(2, Math.floor((D.hp - this.hp) / 3));
      this.hp = D.hp - won * 3;
      this.script.round = won * 3;
      this.script.fall();
      this.redo = true;
      this.extra = [];
      this.quiet();
      // And his own lives are back up to what he started with.
      if (sim.lives < this.t.startLives) sim.lives = this.t.startLives;
      for (const e of events) if (e.type === 'fall') e.lives = sim.lives;
      events.push({ type: 'bossBack', hp: this.hp });
    }
    if (sim.status !== 'running') {
      this.place();
      return events;
    }
    if (this.redo) {
      // (A fall after the third hit of a phase has not lost the phase: it changes first.)
      this.redo = false;
      this.turn(events);
    }
    this.timer -= dt;
    this.clock += dt;
    this.blow = Math.max(0, this.blow - dt);
    this.biting = Math.max(0, this.biting - dt);
    const ahead = p.x + (this.mini ? D.hidden : D.ahead);
    const follow = (rate: number): void => {
      this.x += (ahead - this.x) * Math.min(1, dt * rate);
    };

    if (this.stage === 'intro') {
      this.x = p.x + D.ahead + 140 * Math.max(0, this.timer / D.intro);
      if (this.timer <= 0) this.begin(this.script.pattern, events);
    } else if (this.stage === 'strike') {
      this.strike(events);
    } else if (this.stage === 'hammer') {
      follow(5);
      this.hammer(events);
    } else if (this.stage === 'pass') {
      this.sweep(dt, events);
    } else if (this.stage === 'throw') {
      this.keep(D.throw.ahead, dt);
      this.face = -1;
      this.throwing(events);
    } else if (this.stage === 'away') {
      // Off ahead while he crosses, and back when he is over.
      this.x += (p.x + D.hidden + D.pass.arm.reach + 40 - this.x) * Math.min(1, dt * 2);
      if (this.stretch && p.x >= this.stretch.end && p.grounded) this.done(events);
    } else if (this.stage === 'aim') {
      const o = this.opening;
      const u = 1 - Math.max(0, this.timer) / (o.tell + o.feint);
      this.x = this.from + (this.seat - this.from) * Math.min(1, u * 1.6) ** 2;
      // Halfway down and stopped, in the phase that fools him: the last third of the wait is the real one.
      this.feinting = o.feint > 0 && this.timer > 0.35 && this.timer < 0.35 + o.feint;
      if (this.timer <= 0) this.slam(events);
    } else if (this.stage === 'stuck') {
      if (this.stomped(before)) this.hit(events);
      else if (sim.lives < lives || this.timer <= 0 || p.x > this.x + D.past) {
        // The bucket pulls free, it has hurt him, or he has gone by. The opening does not come
        // again by itself: something else has to be got through first, and not the same thing every time.
        this.extra = this.interlude();
        events.push({ type: 'bossMiss' });
        this.free();
        this.stage = 'again';
        this.timer = D.again;
      }
    } else if (this.stage === 'again' || this.stage === 'reel') {
      if (this.timer < (this.stage === 'reel' ? D.reel * 0.5 : D.again)) follow(3);
      if (this.timer <= 0) this.turn(events);
    } else if (this.stage === 'change') {
      follow(2.5);
      if (this.timer <= 0) this.begin(this.script.pattern, events);
    }
    this.place();
    return events;
  }

  /** After a hit or a miss: the next phase if this one is won, and then the next pattern. */
  private turn(events: BossEvent[]): void {
    const won = Math.floor((D.hp - this.hp) / 3);
    if (won > this.changed && this.hp > 0) {
      this.changed = won;
      this.stage = 'change';
      this.timer = D.change;
      if (won === 2) {
        // The small one drives out of the big one, which stays where it stopped.
        this.wreck = this.x;
        this.x += 40;
      }
      // A phase won is kept: a game continued starts from here.
      this.sim.level.checkpoints.push(this.sim.player.x + 1);
      events.push({ type: 'bossChange', phase: won });
      return;
    }
    this.begin(this.extra.shift() ?? this.script.pattern, events);
  }

  /** What comes before the opening is offered again after a miss: the next of the phase's list, and never what he has just been through. */
  private interlude(): Pattern[] {
    const deck = D.after[Math.min(2, this.changed)]!;
    const same = (entry: (typeof deck)[number]): boolean => entry[0]![0] === this.last?.kind && entry[0]![1] === this.last.form;
    let pick = deck[this.misses++ % deck.length]!;
    if (same(pick)) pick = deck[this.misses++ % deck.length]!;
    return pick.map(([kind, form]) => ({ kind, form }));
  }

  /** Starts a pattern of the round. */
  private begin(pattern: Pattern, events: BossEvent[]): void {
    events.push({ type: 'bossPattern', pattern });
    this.quiet();
    this.clock = 0;
    if (!this.mini) this.face = -1;
    const p = this.sim.player;
    if (pattern.kind === 'opening') {
      const o = this.opening;
      this.stage = 'aim';
      this.timer = o.tell + o.feint;
      const speed = Math.max(p.vx, this.t.runSpeed);
      const left = Math.round(p.x + speed * this.timer + o.ahead);
      this.seat = left - o.step[0];
      this.from = this.x;
      this.marks = [[left - 3, left + o.step[1] + 3]];
      this.face = -1;
      events.push({ type: 'bossClaw' });
    } else if (pattern.kind === 'stretch') {
      const pieces = beachStretches();
      let form = pattern.form % pieces.length;
      // The one over the water is laid once in a fight: after that a short dry one takes its place.
      if (D.once.includes(form)) {
        if (this.laidOnce.has(form)) form = PHASE_STRETCHES + (this.shorts++ % (pieces.length - PHASE_STRETCHES));
        else this.laidOnce.add(form);
      }
      this.last = pattern;
      this.stretch = this.lay(pieces[form]!, events);
      this.stage = 'away';
    } else if (this.mini && pattern.form === 2) {
      this.last = pattern;
      this.stage = 'throw';
      this.throws = [...D.throw.forms[0]!];
      this.nextThrow = D.throw.first;
    } else if (this.changed === 0 && pattern.form < 2) {
      this.last = pattern;
      this.stage = 'strike';
      this.bites = D.strike.forms[Math.min(1, pattern.form)]!.map((at) => ({ at, x0: 0, marked: false, done: false }));
    } else if (this.changed === 1 && pattern.form === 0) {
      this.last = pattern;
      this.stage = 'hammer';
      this.blows = 0;
      this.nextBlow = D.hammer.first;
    } else {
      this.last = pattern;
      this.stage = 'pass';
      this.ballOut = false;
      this.ballUp = 60;
      this.ballX = this.x - D.ball.reach;
      const forms = D.pass.forms[this.changed]!;
      this.passes = [...forms[Math.min(forms.length - 1, pattern.form)]!];
      this.passIndex = 0;
      this.rest = 0.6;
    }
  }

  /** Nothing of an attack is left: its marks, whatever was passing, the box that hurts. */
  private quiet(): void {
    this.marks = [];
    this.pass = undefined;
    this.bites = [];
    this.feinting = false;
    this.biting = 0;
    this.box.data.live = 0;
    this.throws = [];
    for (const h of this.sim.hazards) if (h.kind.name === 'vaga' || isThrown(h)) h.spent = true;
    this.free();
  }

  // --- a caçamba ---

  private strike(events: BossEvent[]): void {
    const S = D.strike;
    const p = this.sim.player;
    const speed = Math.max(p.vx, this.t.runSpeed);
    let aim: number | undefined;
    for (const b of this.bites) {
      if (!b.marked && this.clock >= b.at - S.tell) {
        // Where he will be by then, and a little further. Never on a hole or a mark that is already there.
        let x0 = Math.round(p.x + speed * S.tell + S.ahead);
        for (const [, x1] of [...this.holes, ...this.marks]) if (x0 < x1 + S.pair && x0 > x1 - 200) x0 = x1 + S.pair;
        b.x0 = x0;
        b.marked = true;
        this.marks.push([x0, x0 + S.hole]);
      }
      if (b.marked && !b.done) {
        aim ??= b.x0 + S.hole / 2 + S.reach;
        if (this.clock >= b.at) {
          b.done = true;
          this.shortest = Math.min(this.shortest, S.tell);
          this.marks = this.marks.filter(([x0]) => x0 !== b.x0);
          this.dig(b.x0, b.x0 + S.hole);
          this.biting = S.bite;
          this.box.data.bx = b.x0 + 3;
          this.box.data.bw = S.hole - 6;
          this.box.data.by = GROUND_Y - S.box;
          this.box.data.bh = S.box;
          events.push({ type: 'bossDig', x0: b.x0, x1: b.x0 + S.hole });
        }
      }
    }
    this.box.data.live = this.biting > 0 ? 1 : 0;
    // The cab keeps ahead of him, and leans to wherever the bucket has to reach.
    const want = aim ?? p.x + D.ahead;
    this.x += (want - this.x) * Math.min(1, this.t.step * 7);
    const last = this.bites[this.bites.length - 1];
    if (last?.done && this.clock >= last.at + S.after) this.done(events);
  }

  /** Takes a piece out of the lane. */
  private dig(x0: number, x1: number): void {
    const sim = this.sim;
    const floor = sim.solids.find((s) => s.name === 'floor' && !s.gone && s.x <= x0 && s.x + s.w >= x1);
    if (!floor) return;
    const end = floor.x + floor.w;
    floor.w = x0 - floor.x;
    const rest: Solid = { name: 'floor', x: x1, y: GROUND_Y, w: end - x1, h: 100 };
    sim.addSolid(rest);
    sim.level.solids.push(rest);
    this.holes.push([x0, x1]);
    this.respawnAt(x1 + D.holeOn);
  }

  /** Where a fall puts him back. */
  private respawnAt(x: number): void {
    const sim = this.sim;
    if (sim.checkpoint >= 0) sim.level.checkpoints[sim.checkpoint] = x;
    else sim.level.spawn = { x, y: GROUND_Y };
  }

  // --- o rompedor ---

  private hammer(events: BossEvent[]): void {
    const H = D.hammer;
    if (this.blows < H.blows && this.clock >= this.nextBlow) {
      this.blows++;
      this.nextBlow += H.every;
      this.blow = 0.25;
      this.shortest = Math.min(this.shortest, H.tell + (this.x - H.reach - this.sim.player.x - 20) / (H.speed + this.t.sprintSpeed));
      this.sim.addHazard({ kind: 'vaga', x: this.x - H.reach - H.wave[0] / 2, y: GROUND_Y });
      const wave = this.sim.hazards[this.sim.hazards.length - 1]!;
      wave.awake = true;
      events.push({ type: 'bossSweep' });
    }
    if (this.blows >= H.blows && this.clock >= this.nextBlow - H.every + H.after) this.done(events);
  }

  // --- what passes through the lane ---

  private sweep(dt: number, events: BossEvent[]): void {
    const P = D.pass;
    const p = this.sim.player;
    const pass = this.pass;
    const balling = this.balling;
    // With the ball the machine keeps ahead of him, in sight: only the ball goes through the lane.
    if (balling) {
      this.keep(D.ball.ahead, dt);
      this.face = -1;
      // It hangs at the height it will fly at next, or lies where the last throw left it.
      const next = pass ?? (this.passes[this.passIndex] ? { low: this.passes[this.passIndex]![2] === 'low' } : undefined);
      const up = !next ? 60 : next.low ? D.ball.low[1] / 2 : DUCK_CLEARANCE + D.ball.high[1] / 2;
      this.ballUp += (up - this.ballUp) * Math.min(1, dt * 6);
      if (!pass) this.ballX = this.ballOut ? p.x - D.cameraLead - 12 - D.ball.low[0] / 2 : this.ballHome + D.ball.low[0] / 2;
    }
    if (!pass) {
      this.rest -= dt;
      if (this.rest > 0) return;
      const next = this.passes[this.passIndex];
      if (!next) {
        this.done(events);
        return;
      }
      const what = next[0] as Pass['what'];
      const low = next[2] === 'low';
      this.pass = { what, from: next[1] as Pass['from'], low, phase: 'tell', x: 0, w: 0, warned: 0 };
      this.pass.w = this.passSize(this.pass)[0];
      events.push({ type: 'bossPass', from: this.pass.from, low });
      return;
    }
    const size = this.passSize(pass);
    const ahead = pass.from === 'ahead';
    pass.warned += dt;
    if (pass.phase === 'tell') {
      // It waits just out of the view, on the side it will come from. The ball hangs from the arm, or lies where it flew to.
      pass.x = ahead ? (balling ? this.ballHome : p.x + D.viewAhead + 8) : p.x - D.cameraLead - 12 - size[0];
      if (pass.warned >= P.tell) {
        pass.phase = 'run';
        this.shortest = Math.min(this.shortest, pass.warned);
        events.push({ type: 'bossSweep' });
      }
    } else {
      const speed = this.passSpeed(pass);
      pass.x += (ahead ? -speed : speed) * dt;
      // The big machine goes out of the view with its arm, all of it, before it turns round. The ball is back when it is at the arm.
      const body = this.mini || balling ? 0 : P.arm.reach + P.arm.body;
      const gone = ahead ? pass.x + size[0] + body < p.x - D.cameraLead - 12 : pass.x > (balling ? this.ballHome : p.x + D.viewAhead + 8);
      if (gone) {
        this.ballOut = ahead;
        this.pass = undefined;
        this.passIndex++;
        this.rest = P.gap;
        if (this.passIndex >= this.passes.length) this.rest = P.after;
      }
    }
    // The machine is where its pass is, and ends on the other side of him. The small one is the
    // pass itself; the big one holds its bucket out before it, and turns its house to the side it comes from.
    if (this.pass && balling) this.ballX = this.pass.x + size[0] / 2;
    if (this.pass && !balling) {
      this.face = ahead ? -1 : 1;
      const at = this.pass.x + size[0] / 2 - this.face * (this.mini ? 0 : P.arm.reach);
      this.x = this.mini || this.pass.phase === 'run' ? at : this.x + (at - this.x) * Math.min(1, dt * 7);
    }
  }

  /** The machine drives to where it is `ahead` of him, and stays there. */
  private keep(ahead: number, dt: number): void {
    const to = this.sim.player.x + ahead - this.x;
    const step = (D.keep + Math.abs(this.sim.player.vx)) * dt;
    this.x += Math.max(-step, Math.min(step, to));
  }

  // --- o arremesso ---

  private throwing(events: BossEvent[]): void {
    const W = D.throw;
    const sim = this.sim;
    const p = sim.player;
    const next = this.throws[0];
    if (next && this.clock >= this.nextThrow && Math.abs(this.x - (p.x + W.ahead)) < 4) {
      this.throws.shift();
      this.nextThrow = this.clock + W.gap;
      const x = this.x - W.hand[0] - W[next as 'tyre' | 'spanner'][0];
      this.shortest = Math.min(this.shortest, (x - p.x - this.t.bodyHalfWidth) / (W.speed + this.t.sprintSpeed));
      sim.addHazard({ kind: `lancado-${next}`, x, y: GROUND_Y - W.hand[1] });
      sim.hazards[sim.hazards.length - 1]!.awake = true;
      events.push({ type: 'bossThrow', kind: next as 'tyre' | 'spanner' });
    }
    if (!next && this.clock >= this.nextThrow - W.gap + W.after) this.done(events);
  }

  /** An attack or a stretch has been got through: whatever else a miss has brought, and then on with the round. */
  private done(events: BossEvent[]): void {
    const more = this.extra.shift();
    if (more) {
      this.begin(more, events);
      return;
    }
    this.script.next();
    this.begin(this.script.pattern, events);
  }

  // --- the stretch ---

  private lay(piece: TrailPiece, events: BossEvent[]): Laid {
    const sim = this.sim;
    const p = sim.player;
    const laid = layTrail(piece, Math.ceil(p.x) + D.stretchLead);
    const waters = laid.waters ?? [];
    const first = waters[0];
    const last = waters[waters.length - 1];
    if (first && last) {
      // The sand is cut at the first bank and goes on from the last.
      const lane = sim.solids.find((s) => s.name === 'floor' && !s.gone && s.x <= first[0] && s.x + s.w >= last[1]);
      if (lane) {
        const end = lane.x + lane.w;
        lane.w = first[0] - lane.x;
        laid.solids.push({ name: 'floor', x: last[1], y: GROUND_Y, w: end - last[1], h: 100 });
      }
    }
    // A fall in it is a fall back to the phase's start, so he comes back beyond it.
    this.respawnAt(Math.round(laid.end) + D.bankBack);
    for (const s of laid.solids) {
      sim.addSolid(s);
      sim.level.solids.push(s);
    }
    for (const h of laid.hazards) sim.addHazard(h);
    sim.level.way?.push(...laid.way);
    events.push({ type: 'bossStretch', laid });
    return laid;
  }

  // --- the opening ---

  private slam(events: BossEvent[]): void {
    const o = this.opening;
    this.shortest = Math.min(this.shortest, o.tell + o.feint);
    this.x = this.seat;
    this.marks = [];
    this.feinting = false;
    this.stage = 'stuck';
    this.timer = o.stuck;
    const step: Solid = { name: 'cacamba', x: this.x + o.step[0], y: GROUND_Y - o.step[2], w: o.step[1], h: 6, oneWay: true };
    this.bucket = step;
    this.sim.addSolid(step);
    this.sim.level.solids.push(step);
    events.push({ type: 'bossStuck' });
  }

  /** The bucket pulls out of the sand. */
  private free(): void {
    if (!this.bucket) return;
    this.bucket.gone = true;
    const at = this.sim.level.solids.indexOf(this.bucket);
    if (at >= 0) this.sim.level.solids.splice(at, 1);
    // Whoever is standing on it comes down with it.
    this.bucket = undefined;
  }

  /** A dive on to the hard hat: his feet come down through its top while he is over it. */
  private stomped(before: number): boolean {
    const p = this.sim.player;
    if (!p.fastFall || p.grounded) return false;
    const h = this.hat;
    const top = GROUND_Y - h.up;
    return before <= top + 2 && p.y >= top - 4 && Math.abs(p.x - h.x) <= h.half + this.t.bodyHalfWidth;
  }

  private hit(events: BossEvent[]): void {
    const sim = this.sim;
    const p = sim.player;
    p.vy = -derived(this.t).jumpSpeed * D.bounce;
    p.fastFall = false;
    p.grounded = false;
    this.hp--;
    this.script.hit();
    sim.score += D.scoreHit;
    events.push({ type: 'bossHit', hp: this.hp });
    this.free();
    if (this.hp <= 0) {
      this.stage = 'down';
      sim.status = 'clear';
      events.push({ type: 'bossDown' }, { type: 'clear' });
    } else {
      this.stage = 'reel';
      this.timer = D.reel;
    }
  }

  /** Puts the one box that hurts where the attack is. */
  private place(): void {
    const pass = this.pass;
    const d = this.box.data;
    this.box.spent = false;
    if (this.stage === 'strike') return;
    if (this.stage === 'stuck' && this.bucket) {
      // The bucket in the sand, below its back: running into it hurts, standing on it does not.
      const b = this.bucket;
      d.live = 1;
      d.bx = b.x + D.bucket.inset;
      d.bw = b.w - D.bucket.inset * 2;
      d.bh = GROUND_Y - b.y - D.bucket.below;
      d.by = GROUND_Y - d.bh;
    } else if (pass && pass.phase === 'run') {
      const size = this.passSize(pass);
      d.live = 1;
      d.bx = pass.x;
      d.bw = size[0];
      d.bh = size[1];
      d.by = pass.low ? GROUND_Y - size[1] : GROUND_Y - DUCK_CLEARANCE - size[1];
    } else d.live = 0;
  }
}

/**
 * Plays the fight for the tests, and for `?debug&bot`. It jumps what the bucket has dug or is
 * about to dig, hops the waves, jumps a low pass and slides under a high one, plays a stretch
 * by its written way, and in the opening goes by the bucket's back to a dive on the hard hat.
 */
export class DiggerBot {
  private hold = 0;
  private way = new WayBot();
  private lastX = 0;

  private wasStuck = false;

  /** `misses`: how many openings it lets go by first, to see what the fight does about it. */
  constructor(
    private fight: DiggerFight,
    private misses = 0,
  ) {}

  decide(sim: Sim, dt: number): PlayerInput {
    const f = this.fight;
    const p = f.sim.player;
    const t = TUNING;
    this.hold = Math.max(0, this.hold - dt);
    const out = { ...NO_INPUT, jumpHeld: this.hold > 0 };
    if (f.sim.status !== 'running') return out;
    // A fall has put him somewhere else: the written way of a stretch he never crossed is left behind.
    if (Math.abs(p.x - this.lastX) > 40) this.way.pickUp(sim.level.way ?? [], p.x);
    this.lastX = p.x;
    if (f.stage === 'away') return this.way.decide(sim, dt);
    // An opening it was told to let go by: it runs on, into the bucket.
    if (this.wasStuck && f.stage !== 'stuck' && this.misses > 0) this.misses--;
    this.wasStuck = f.stage === 'stuck';
    if (f.stage === 'stuck' && this.misses > 0) return out;
    const up = GROUND_Y - p.y;

    // In the air over the hard hat: dive.
    if (f.stage === 'stuck' && !p.grounded) {
      const hat = f.hat;
      if (!p.fastFall && p.vy > -60 && up > hat.up + 5 && Math.abs(p.x + p.vx * ((up - hat.up) / t.fastFallSpeed) - hat.x) < 5) return { ...out, duckPressed: true, duckHeld: true };
      return out;
    }
    if (!p.grounded) return out;

    // A hole, dug or marked: a held jump from just before its edge.
    for (const [x0, x1] of [...f.holes, ...f.marks]) {
      if (f.stage !== 'strike' && f.marks.some((m) => m[0] === x0)) continue;
      if (x1 > p.x && x0 - p.x < 14 && x0 - p.x > -2) return this.jump(out);
    }
    // A wave of sand: a hop when it is nearly on him.
    for (const h of f.sim.hazards) {
      if (h.kind.name !== 'vaga' || h.spent) continue;
      const gap = h.x + 8 - (p.x + t.bodyHalfWidth);
      if (gap > -4 && gap < 14) return { ...out, jumpPressed: true };
    }
    // What the driver has thrown: over the tyre, under the spanner.
    for (const h of f.sim.hazards) {
      if (!isThrown(h) || h.spent) continue;
      const closing = D.throw.speed + p.vx;
      const gap = h.x - (p.x + t.bodyHalfWidth);
      if (h.kind.answer === 'jump') {
        if (gap > 0 && gap < closing * t.jumpRiseTime - h.kind.w / 2) return this.jump(out);
      } else if (gap < closing * 0.22 && gap > -h.kind.w - 30) return { ...out, duckHeld: true, duckPressed: gap > closing * 0.2 };
    }
    // Something through the lane: over a low one, under a high one.
    const pass = f.pass;
    if (pass && pass.phase === 'run') {
      const ahead = pass.from === 'ahead';
      const speed = f.passSpeed(pass);
      const closing = ahead ? speed + p.vx : speed - p.vx;
      const gap = ahead ? pass.x - (p.x + t.bodyHalfWidth) : p.x - t.bodyHalfWidth - (pass.x + pass.w);
      if (pass.low) {
        // At the top of the jump when its middle is under him.
        if (gap > 0 && gap < closing * t.jumpRiseTime - pass.w / 2) return this.jump(out);
      } else if (gap < closing * 0.22 && gap > -pass.w - 30) return { ...out, duckHeld: true, duckPressed: gap > closing * 0.2 };
    }
    // The opening: on to the bucket's back, and off it toward the hat.
    if (f.stage === 'stuck') {
      const hat = f.hat;
      const step = f.bucket;
      const from = step ? GROUND_Y - step.y : 0;
      if (up >= from - 1) {
        // From here a held jump is over the hat when it is high enough to dive.
        const gap = hat.x - p.x;
        if (gap > 0 && gap < p.vx * t.jumpRiseTime * 0.92 + 2) return this.jump(out);
      } else if (step) {
        const lands = p.x + p.vx * this.airTime(from);
        if (lands > step.x + 5 && lands < step.x + step.w - 3) return this.jump(out);
      }
    }
    return out;
  }

  /** Seconds a held jump from the sand takes to come down on something `top` above it. */
  private airTime(top: number): number {
    const t = TUNING;
    return t.jumpRiseTime + Math.sqrt((2 * (t.jumpHeight - top)) / (derived(t).gravity * t.fallGravityScale));
  }

  private jump(out: PlayerInput): PlayerInput {
    this.hold = 0.6;
    return { ...out, jumpPressed: true, jumpHeld: true };
  }
}

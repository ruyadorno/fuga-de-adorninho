import { GROUND_Y } from '../levels/testTrack';
import { JAGUAR, TUNING, type Tuning, derived } from '../tuning';
import type { BossEvent } from './boss';
import { type Hazard, createHazard, registerHazard } from './hazards';
import type { Level } from './level';
import { Sim, type SimStart } from './sim';
import { NO_INPUT, type PlayerInput, type Solid } from './types';

/**
 * The jaguar boss of Scenario 3. The boss rides her and leads her with a steak on a fishing
 * rod. She stalks behind Adorninho. He points the rod at a floor ahead (the trail or the low
 * boughs), the steak swings out to it, and she leaps high over Adorninho to land on it. While
 * she chews she falls back along that floor toward him, and touching her costs a life.
 * The boss's pith helmet is the opening: Adorninho has to be above it and dive on it. From
 * the floor above hers that takes a jump, then the dive. Three dives end it. Nobody hurts the
 * jaguar, and nothing is thrown.
 */
export { JAGUAR };

/** The two floors of boughs, above the trail. */
export const LOW = 44;
export const HIGH = 88;
const FLOORS = [0, LOW];

/** Her and the rider as the rules see them, around the seat (x) and above her feet (y). */
const BODY = { back: 40, front: 38, h: 30 };
const RIDER = { back: 7, front: 11, top: JAGUAR.helmet - 7 };

registerHazard({
  name: 'onca',
  answer: 'stomp',
  w: BODY.back + BODY.front,
  h: JAGUAR.helmet,
  init: (h) => {
    h.data.live = 0;
  },
  hurt: (h) =>
    h.data.live
      ? [
          { x: h.x - BODY.back, y: h.y - BODY.h, w: BODY.back + BODY.front, h: BODY.h },
          { x: h.x - RIDER.back, y: h.y - RIDER.top, w: RIDER.back + RIDER.front, h: RIDER.top - BODY.h },
        ]
      : [],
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
  return { id: '3-3', width: length, height: 240, spawn: { x: 48, y: GROUND_Y }, solids, hazards: [], pickups: [], checkpoints: [], finishX: Infinity, parTime: 70, marks: {}, scenery: [] };
}

export type JaguarStage = 'intro' | 'stalk' | 'point' | 'cast' | 'leap' | 'back' | 'reel' | 'down';

export class JaguarFight {
  readonly sim: Sim;
  hp: number = JAGUAR.hp;
  stage: JaguarStage = 'intro';
  /** Her seat along the trail, and her feet above it. */
  x: number;
  up = 0;
  /** The floor the rod points at (0 the trail, 1 the low boughs), and the one the steak really goes to. */
  shown = 0;
  floor = 0;
  /** Where the steak hangs once it is cast: along the trail, and above it. */
  steakX = 0;
  /** Seconds left of the stage, for the view. */
  timer: number = JAGUAR.intro;
  private fromX = 0;
  private fromUp = 0;
  private beast: Hazard;
  private t: Tuning;

  constructor(start: SimStart = {}, t: Tuning = TUNING) {
    this.t = t;
    this.sim = new Sim(buildJaguarLevel(), start, t);
    this.x = this.sim.player.x - JAGUAR.behind - 90;
    this.beast = createHazard({ kind: 'onca', x: this.x, y: GROUND_Y });
    this.beast.awake = true;
    this.sim.hazards.push(this.beast);
  }

  /** The round being played: 0, 1 or 2. */
  get round(): number {
    return Math.min(JAGUAR.rounds.length - 1, JAGUAR.hp - this.hp);
  }

  /** The top of the helmet: along the trail, and above it. */
  get helmet(): { x: number; up: number } {
    return { x: this.x + JAGUAR.helmetAhead, up: this.up + JAGUAR.helmet };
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
    if (sim.status !== 'running') {
      // A life lost: she goes back behind him and the round starts again.
      if (this.stage !== 'down') this.stalk(JAGUAR.again);
      this.place();
      return events;
    }
    const round = JAGUAR.rounds[this.round]!;
    const behind = p.x - JAGUAR.behind;
    this.timer -= dt;

    if (this.stage === 'intro') {
      this.x = behind - 90 * Math.max(0, this.timer / JAGUAR.intro);
      if (this.timer <= 0) this.stalk(0.2);
    } else if (this.stage === 'stalk') {
      this.x += (behind - this.x) * Math.min(1, dt * 6);
      this.up += (0 - this.up) * Math.min(1, dt * 8);
      const along = (((p.x - JAGUAR.cue) % JAGUAR.period) + JAGUAR.period) % JAGUAR.period;
      // Every round starts at the same place of the arena, so the boughs are where the round needs them.
      if (this.timer <= 0 && along < 2) {
        this.stage = 'point';
        this.timer = JAGUAR.point;
        this.floor = round.floor;
        this.shown = round.feint ? 1 - round.floor : round.floor;
      }
    } else if (this.stage === 'point') {
      this.x = behind;
      if (this.timer <= 0) {
        this.stage = 'cast';
        this.timer = JAGUAR.cast;
        this.shown = this.floor;
        // Where she will come down: ahead of where he will be if he keeps running.
        this.steakX = p.x + JAGUAR.ahead + this.t.runSpeed * (JAGUAR.cast + JAGUAR.leap);
        events.push({ type: 'bossCast', floor: this.floor });
      }
    } else if (this.stage === 'cast') {
      this.x = behind;
      if (this.timer <= 0) {
        this.stage = 'leap';
        this.timer = JAGUAR.leap;
        this.fromX = this.x;
        this.fromUp = this.up;
        events.push({ type: 'bossLeap' });
      }
    } else if (this.stage === 'leap') {
      const u = 1 - Math.max(0, this.timer) / JAGUAR.leap;
      this.x = this.fromX + (this.steakX - this.fromX) * u;
      this.up = this.leapUp(u);
      if (this.timer <= 0) {
        this.stage = 'back';
        this.up = FLOORS[this.floor]!;
        this.x = this.steakX;
        events.push({ type: 'bossLand' });
      }
    } else if (this.stage === 'back') {
      this.x += (this.t.runSpeed - round.back) * dt;
      if (this.stomped(before)) {
        p.vy = -derived(this.t).jumpSpeed * JAGUAR.bounce;
        p.fastFall = false;
        p.grounded = false;
        this.hp--;
        sim.score += JAGUAR.scoreHit;
        events.push({ type: 'bossHit', hp: this.hp });
        if (this.hp <= 0) {
          this.stage = 'down';
          sim.status = 'clear';
          events.push({ type: 'bossDown' }, { type: 'clear' });
        } else {
          this.stage = 'reel';
          this.timer = JAGUAR.reel;
        }
      } else if (sim.lives < lives || this.x < behind - 36) {
        // She hurt him, or she fell back past him: the same round again.
        events.push({ type: 'bossMiss' });
        this.stalk(JAGUAR.again);
      }
    } else if (this.stage === 'reel') {
      this.x += (behind - this.x) * Math.min(1, dt * 2.5);
      this.up += (0 - this.up) * Math.min(1, dt * 5);
      if (this.timer <= 0) this.stalk(0.3);
    }
    this.place();
    return events;
  }

  private stalk(wait: number): void {
    this.stage = 'stalk';
    this.timer = wait;
  }

  /** Puts the hazard the Sim knows where she is. She only hurts while she has the steak. */
  private place(): void {
    this.beast.x = this.x;
    this.beast.y = GROUND_Y - this.up;
    this.beast.spent = false;
    this.beast.data.live = this.stage === 'back' ? 1 : 0;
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
 * Plays the fight for the tests, and for `?debug&bot`. It goes up to the floor above hers,
 * waits for her to come under, jumps and dives on the helmet.
 */
export class JaguarBot {
  private hold = 0;

  constructor(private fight: JaguarFight) {}

  decide(_sim: Sim, dt: number): PlayerInput {
    const f = this.fight;
    const p = f.sim.player;
    const t = TUNING;
    this.hold = Math.max(0, this.hold - dt);
    const out = { ...NO_INPUT, jumpHeld: this.hold > 0 };
    if (f.sim.status !== 'running') return out;
    const upNow = GROUND_Y - p.y;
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
      const closing = JAGUAR.rounds[f.round]!.back;
      if (f.stage === 'back' && gap > 0 && gap < closing * 0.5 + 1) return this.jump(out);
      return out;
    }
    // Lower than that: jump when a held jump from here comes down on a bough of the next floor up.
    const next = upNow < LOW - 1 ? LOW : HIGH;
    const d = derived(t);
    const rise = next - upNow;
    // Time to come down to `rise` after the top of a held jump, and where that is.
    const fall = Math.sqrt((2 * (t.jumpHeight - rise)) / (d.gravity * t.fallGravityScale));
    const lands = p.x + p.vx * (t.jumpRiseTime + fall);
    const bough = f.sim.solids.find((s) => s.oneWay && Math.abs(GROUND_Y - next - s.y) < 1 && lands > s.x + 8 && lands < s.x + 24);
    if (bough) return this.jump(out);
    return out;
  }

  private jump(out: PlayerInput): PlayerInput {
    this.hold = 0.6;
    return { ...out, jumpPressed: true, jumpHeld: true };
  }
}

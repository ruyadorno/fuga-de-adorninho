import { JUNGLE, TUNING, type Tuning } from '../tuning';
import type { Level } from './level';
import { Sim } from './sim';
import { NO_INPUT, type PlayerInput } from './types';
import { vineAngle } from './vine';

/**
 * One press of the way through a forest phase. A step waits for him to reach `x`, or, with
 * `angle`, for the vine he hangs from to swing forward past that many degrees.
 * - hop: a tap on Jump. jump: Jump held.
 * - duck: Duck pressed and held (in the air that is the dive) until `up`.
 * - sprint: Sprint held until `run`.
 * - go: Jump on a vine, which lets go.
 */
export interface WayStep {
  x?: number;
  angle?: number;
  act: 'hop' | 'jump' | 'duck' | 'up' | 'sprint' | 'run' | 'go';
}

/** "130:hop 344:jump 462:duck 500:up v22:go" */
export function parseWay(text: string): WayStep[] {
  return text
    .split(/\s+/)
    .filter(Boolean)
    .map((token) => {
      const m = /^(v?)([\d.]+):(hop|jump|duck|up|sprint|run|go)$/.exec(token);
      if (!m) throw new Error(`Bad step of the way "${token}"`);
      const at = Number(m[2]);
      return m[1] ? { angle: at, act: m[3] as WayStep['act'] } : { x: at, act: m[3] as WayStep['act'] };
    });
}

/**
 * Plays the way a forest phase was written with: the combos are a matter of pressing the
 * right thing at the right place, which is what a level's `way` says. The tests use it to
 * prove a phase can be finished and every prize reached. `?debug&bot` shows it playing.
 */
export class WayBot {
  private next = 0;
  private hold = 0;
  private duck = false;
  private sprint = false;
  private lastX = -Infinity;
  /** Plays one step of the way early or late, by this many pixels (or degrees): how the tests measure how tight a press is. */
  shift?: { index: number; by: number };

  /** The step of the way it is waiting to play. */
  get index(): number {
    return this.next;
  }

  /** A copy in the same state, to play a copy of the phase. */
  clone(): WayBot {
    return Object.assign(new WayBot(), this);
  }

  decide(sim: Sim, dt: number): PlayerInput {
    const way = sim.level.way ?? [];
    const p = sim.player;
    if (sim.status !== 'running') return NO_INPUT;
    if (p.x < this.lastX - 40) this.backTo(way, p.x);
    this.lastX = p.x;
    let jumpPressed = false;
    let duckPressed = false;
    let sprintPressed = false;
    this.hold = Math.max(0, this.hold - dt);
    for (; this.next < way.length; this.next++) {
      const step = way[this.next]!;
      const by = this.shift?.index === this.next ? this.shift.by : 0;
      if (step.x !== undefined && p.x < step.x + by) break;
      if (step.angle !== undefined) {
        const vine = sim.vines[p.vine];
        if (!vine || (vineAngle(vine, sim.clock) * 180) / Math.PI < step.angle + by) break;
      }
      if (step.act === 'hop' || step.act === 'jump' || step.act === 'go') {
        jumpPressed = true;
        this.hold = step.act === 'jump' ? 0.6 : 0;
      } else if (step.act === 'duck') {
        duckPressed = true;
        this.duck = true;
      } else if (step.act === 'up') {
        this.duck = false;
      } else if (step.act === 'sprint') {
        sprintPressed = true;
        this.sprint = true;
      } else {
        this.sprint = false;
      }
      // A press on a vine ends this moment: the next step may be for the next vine.
      if (step.angle !== undefined) {
        this.next++;
        break;
      }
    }
    return { jumpPressed, jumpHeld: jumpPressed || this.hold > 0, duckPressed, duckHeld: this.duck, sprintPressed, sprintHeld: this.sprint };
  }

  /** After a fall: pick the way up again from where he stands. */
  private backTo(way: readonly WayStep[], x: number): void {
    this.next = way.findIndex((s) => s.x !== undefined && s.x > x);
    if (this.next < 0) this.next = way.length;
    this.hold = 0;
    this.duck = false;
    this.sprint = false;
  }
}

/** Plays a phase with its own way until it ends or `seconds` pass. */
export function wayRun(sim: Sim, seconds = 240, t: Tuning = TUNING): void {
  const bot = new WayBot();
  for (let time = 0; time < seconds && (sim.status === 'running' || sim.status === 'falling'); time += t.step) {
    sim.step(bot.decide(sim, t.step), t.step);
  }
}

/** How early and how late one press of the way can come and the phase still be played through. */
export interface Window {
  step: WayStep;
  early: number;
  late: number;
  /** The whole window as time, in milliseconds: early and late together, at the speed he (or the vine) has there. */
  ms: number;
}

/**
 * Measures every press of a phase's way: how many pixels (degrees, on a vine) before and after
 * its place it still works. "Works" is reaching the next checkpoint, or the end, with no life
 * lost and the rest of the way played as written. This is the measure of how hard a phase is.
 */
export function wayWindows(level: Level, reach = 36, t: Tuning = TUNING): Window[] {
  const way = level.way ?? [];
  const sim = new Sim(level, { lives: 99 }, t);
  const bot = new WayBot();
  const starts: Array<{ sim: Sim; bot: WayBot } | undefined> = way.map(() => undefined);
  starts[0] = { sim: sim.fork(), bot: bot.clone() };
  // How fast each press goes by: pixels a second for a place, degrees a second for an angle of the vine.
  const speeds: number[] = way.map(() => t.runSpeed);
  const swing = (2 * Math.PI) / JUNGLE.vinePeriod;
  for (let time = 0; time < 400 && sim.status === 'running'; time += t.step) {
    const before = bot.index;
    sim.step(bot.decide(sim, t.step), t.step);
    for (let i = before; i < bot.index; i++) {
      const angle = way[i]!.angle;
      speeds[i] = angle === undefined ? sim.player.vx : swing * Math.sqrt(Math.max(1, JUNGLE.vineSwing ** 2 - angle ** 2));
    }
    for (let i = before + 1; i <= bot.index && i < way.length; i++) starts[i] = { sim: sim.fork(), bot: bot.clone() };
  }
  const goals = [...level.checkpoints, level.finishX];
  goals.sort((a, b) => a - b);
  const works = (index: number, by: number): boolean => {
    const from = starts[index];
    if (!from) return false;
    const s = from.sim.fork();
    const b = from.bot.clone();
    b.shift = { index, by };
    const goal = goals.find((g) => g > Math.max(s.player.x, way[index]!.x ?? 0) + 8) ?? level.finishX;
    for (let time = 0; time < 30; time += t.step) {
      for (const e of s.step(b.decide(s, t.step), t.step)) if (e.type === 'hit' || e.type === 'fall') return false;
      if (s.status === 'clear' || (s.player.x >= goal && s.player.grounded)) return b.index > index;
      if (s.status !== 'running') return false;
    }
    return false;
  };
  return way.map((step, index) => {
    if (!works(index, 0)) return { step, early: -1, late: -1, ms: 0 };
    // The furthest shift that works, taking the ones between to work too: found by halving.
    const furthest = (side: -1 | 1): number => {
      if (works(index, side * reach)) return reach;
      let good = 0;
      let bad = reach;
      while (bad - good > 1) {
        const mid = (good + bad) >> 1;
        if (works(index, side * mid)) good = mid;
        else bad = mid;
      }
      return good;
    };
    const early = furthest(-1);
    const late = furthest(1);
    return { step, early, late, ms: Math.round(((early + late + 1) / Math.max(1, speeds[index]!)) * 1000) };
  });
}

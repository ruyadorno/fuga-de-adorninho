import { TUNING, type Tuning } from '../tuning';
import type { Sim } from './sim';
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
      if (step.x !== undefined && p.x < step.x) break;
      if (step.angle !== undefined) {
        const vine = sim.vines[p.vine];
        if (!vine || (vineAngle(vine, sim.clock) * 180) / Math.PI < step.angle) break;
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

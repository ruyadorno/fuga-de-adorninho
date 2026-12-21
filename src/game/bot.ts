import { TUNING, type Tuning, derived } from '../tuning';
import type { Sim } from './sim';
import type { RouteStep } from './traffic';
import { NO_INPUT, type PlayerInput, type Rect, type Solid } from './types';

/**
 * A simple player that reads the obstacles ahead and answers each one the way the
 * level intends. Tests use it to prove a phase can be finished. In play it only runs
 * with `?debug&bot`, for watching a phase.
 */
export class Bot {
  private jumpHold = 0;
  private wasJump = false;
  private wasDuck = false;
  private wasSprint = false;
  private dodger = new Dodger();
  /** The step of the way he has jumped for, and how late he is against the way's own times (early, below zero). */
  private target?: RouteStep;
  private late = 0;
  private lastClock = 0;
  /** How far off the mark the last jump he tried would have come down, and for which step of the way. */
  private aim?: { step: RouteStep; off: number };

  constructor(private readonly t: Tuning = TUNING) {}

  decide(sim: Sim, dt: number): PlayerInput {
    const t = this.t;
    const p = sim.player;
    if (sim.status !== 'running') {
      this.jumpHold = 0;
      return NO_INPUT;
    }
    if (sim.traffic) return this.onTheRoad(sim, dt);
    const front = p.x + t.bodyHalfWidth;
    const back = p.x - t.bodyHalfWidth;
    let jump = false;
    let duck = false;
    let sprint = false;
    let hold = 0;
    // The floor he is on, or is about to land on. Things on other floors are not his problem.
    const lane = p.grounded ? p.y : surfaceBelow(sim, p.x, p.y);
    const inLane = (box: Rect): boolean => box.y + box.h > lane - t.standHeight - 4 && box.y < lane + 1;

    for (const h of sim.hazards) {
      if (h.spent && h.kind.answer !== 'sprint') continue;
      const box = union(h.kind.hurt(h));
      if (box && !inLane(box)) continue;
      const speed = p.vx + (h.data.speed ?? 0); // closing speed for things that come the other way
      if (h.kind.answer === 'duck') {
        if (!box) continue;
        const reach = speed * 0.16 + 6;
        if (box.x - front < reach && box.x + box.w > back - 4) duck = true;
        continue;
      }
      if (h.kind.answer === 'stomp') {
        // Land on top of it: take off so the fall passes through its top over its middle.
        if (h.spent || !h.data.stuck) continue;
        const d = (h.x + h.kind.w / 2 - p.x) / Math.max(1, speed);
        const land = timeToLandAt(h.kind.h, t);
        if (p.grounded && d <= land + 0.02 && d > land - 0.1) {
          jump = true;
          hold = 0.7;
        }
        continue;
      }
      if (h.kind.answer === 'sprint') {
        // Gates: sprint from the moment it starts closing until it is behind.
        const gateX = h.x + h.kind.w;
        if (h.x - front < (h.data.trigger ?? 160) + 24 && gateX > back) sprint = true;
        continue;
      }
      if (!box) continue;
      const ahead = box.x - front;
      if (ahead < -box.w - 2 * t.bodyHalfWidth) continue; // behind
      const height = p.y - box.y + 3;
      const over = timeAbove(height, t);
      // Something with a flat top only needs its front edge cleared: he can land on it.
      const needSprint = h.kind.answer === 'sprint-jump' || (h.kind.top === undefined && speed * over.total < box.w + 2 * t.bodyHalfWidth + 6);
      if (needSprint && ahead < 150 && ahead > -box.w) sprint = true;
      if (ahead < 0) continue;
      // Take off as late as still clears the front edge, so the arc covers the most width.
      const takeOff = speed * (over.rise + 0.03) + 3;
      if (p.grounded && ahead <= takeOff) {
        jump = true;
        hold = 0.5; // a held jump is the safe answer; a hop only clears the smallest boxes
      }
    }

    // Walls: a step up that has to be jumped onto.
    for (const s of sim.solids) {
      if (s.oneWay || s.y >= p.y - 2 || s.x < front) continue;
      const rise = timeAbove(p.y - s.y + 3, t).rise;
      if (p.grounded && s.x - front <= p.vx * (rise + 0.03) + 3) {
        jump = true;
        hold = Math.max(hold, 0.5);
      }
    }

    // Pits: jump at the edge, and sprint first when the far side is a long way off.
    if (p.grounded) {
      const gap = gapAhead(sim, p.x, p.y);
      if (gap) {
        const reach = t.runSpeed * airTime(t);
        const wide = gap.width > reach - 2 * t.bodyHalfWidth - 10;
        if (wide && gap.start - p.x < 130) sprint = true;
        if (gap.start - p.x <= p.vx * 0.035 + 3) {
          jump = true;
          hold = Math.max(hold, wide || gap.width > 30 ? 0.5 : 0.1);
        }
      }
      // Up on the furniture: hop to the next piece when it is close enough to reach.
      const hop = hopAhead(sim, p.x, p.y, t.runSpeed * airTime(t) * 0.6);
      if (hop !== undefined && hop - p.x <= p.vx * 0.035 + 3) {
        jump = true;
        hold = Math.max(hold, 0.12);
      }
    } else if (this.wasSprint) {
      sprint = true; // keep the speed in the air
    }

    let jumpHeld: boolean;
    if (jump && !duck && p.grounded && this.wasJump) {
      // Still holding the last jump: let go for one step so the next press counts.
      this.jumpHold = 0;
      jumpHeld = false;
    } else {
      if (jump && !duck) this.jumpHold = Math.max(this.jumpHold, hold);
      else this.jumpHold = Math.max(0, this.jumpHold - dt);
      jumpHeld = (jump && !duck) || this.jumpHold > 0;
    }

    const input: PlayerInput = {
      jumpPressed: jumpHeld && !this.wasJump,
      jumpHeld,
      duckPressed: duck && !this.wasDuck,
      duckHeld: duck,
      sprintPressed: sprint && !this.wasSprint,
      sprintHeld: sprint,
    };
    this.wasJump = jumpHeld;
    this.wasDuck = duck;
    this.wasSprint = sprint;
    return input;
  }

  /**
   * On the road the bot follows the phase's intended route. Standing on a roof, it tries
   * the next jump on a copy of the phase and takes it at the moment it lands on the next
   * vehicle of the route where the route means to. Between jumps it keeps out of the way
   * of whatever flies, rolls or sits on the roof.
   */
  private onTheRoad(sim: Sim, dt: number): PlayerInput {
    const p = sim.player;
    const on = sim.standingOn();
    this.jumpHold = Math.max(0, this.jumpHold - dt);
    // A fall takes the clock back to a checkpoint, where he is on the way's time again.
    if (sim.clock < this.lastClock) this.late = 0;
    this.lastClock = sim.clock;
    // Down on the roof he jumped for: how far he now is ahead of the way's time, or behind it.
    if (on && this.target && on.index === this.target.vehicle) {
      if (this.target.at !== undefined) this.late = sim.clock - this.target.at;
      this.target = undefined;
    }
    let pressed = false;
    let sprint = this.wasSprint && !p.grounded;
    if (on && this.jumpHold <= 0) {
      const roof = sim.roofUnder();
      const next = nextOnRoute(sim.traffic!.def.route, on.index, roof ? on.solids.indexOf(roof) : 0, sim.clock - this.late);
      if (next) {
        sprint = next.sprint === true;
        // A step that is walked needs no button: he runs off the edge and comes down on it.
        const kinds: ReadonlyArray<'full' | 'hop'> = next.jump === 'walk' ? [] : next.jump ? [next.jump] : ['full', 'hop'];
        for (const kind of kinds) {
          const land = tryJump(sim, kind, sprint, dt);
          if (!land || land.vehicle !== next.vehicle || (next.deck !== undefined && land.deck !== next.deck)) continue;
          // Where the way says to come down, when it says: the next roof may be pulling away, so sooner is not safer.
          // The spot a jump would reach creeps along the roof as he waits. He goes when it is on the mark, or as near as it gets.
          if (next.land !== undefined) {
            const off = land.behind - next.land - 0.5;
            const before = this.aim?.step === next ? this.aim.off : undefined;
            this.aim = { step: next, off };
            // At the very end of his roof there is nothing left to wait for: any landing on the right roof will do.
            const lastChance = roof !== undefined && roof.x + roof.w + this.t.bodyHalfWidth - p.x < LAST_CHANCE;
            if (!lastChance) {
              if (Math.abs(off) > 2) continue;
              const onTheMark = Math.abs(off) <= 0.5 || (before !== undefined && (Math.sign(before) !== Math.sign(off) || Math.abs(off) >= Math.abs(before)));
              if (!onTheMark) continue;
            }
          }
          // A roof that brakes can come by the same spot twice. The way means one of the two.
          if (next.at !== undefined && Math.abs(land.clock - this.late - next.at) > ROUTE_SLACK) continue;
          if (land.behind < 4 || land.ahead < 3) continue;
          pressed = true;
          this.target = next;
          this.jumpHold = kind === 'full' ? FULL_HOLD : 0;
          break;
        }
      }
    }
    this.wasSprint = sprint;
    if (pressed) {
      this.dodger.reset();
      return { ...NO_INPUT, jumpPressed: true, jumpHeld: true, sprintHeld: sprint };
    }
    if (this.jumpHold > 0) return { ...NO_INPUT, jumpHeld: true, sprintHeld: sprint };
    const dodge = this.dodger.decide(sim, dt);
    return { ...dodge, sprintHeld: sprint || dodge.sprintHeld };
  }
}

type Dodge = 'none' | 'duck' | 'hop' | 'full' | 'sprint';

/** How far ahead a way out of trouble is played to see whether it works. */
const FORESIGHT = 0.8;

/**
 * What he can do about something coming, and how long before it would hit him he does it.
 * A slide is under it at once. A jump has to be at its height when the thing goes by, so it
 * starts sooner, but not so soon that he is back down before it arrives.
 */
const WAYS_OUT: ReadonlyArray<{ doing: Exclude<Dodge, 'none'>; lead: number }> = [
  { doing: 'duck', lead: 0.22 },
  { doing: 'hop', lead: 0.3 },
  { doing: 'full', lead: 0.36 },
  { doing: 'sprint', lead: 0.5 },
];

/**
 * Keeps him out of the way of what lives on the road: under the owl, over the tyre. It
 * does not know what anything is. Whenever something is near, it plays the next moment on
 * a copy of the phase doing nothing, and if that gets him hurt, each thing he could do
 * instead, as late as a player would. The bot uses it between the jumps of the route, and
 * so does the planner that lays a road out, so both answer the same way.
 */
export class Dodger {
  private doing: Dodge = 'none';
  private hold = 0;
  private skip = 0;

  reset(): void {
    this.doing = 'none';
    this.hold = 0;
    this.skip = 0;
  }

  decide(sim: Sim, dt: number): PlayerInput {
    const p = sim.player;
    this.hold = Math.max(0, this.hold - dt);
    if (sim.status !== 'running' || !sim.traffic) return NO_INPUT;
    if (!p.grounded) return { ...NO_INPUT, jumpHeld: this.hold > 0 };
    if (!somethingNear(sim)) {
      this.doing = 'none';
      return NO_INPUT;
    }
    let pressed = false;
    if (--this.skip <= 0) {
      this.skip = 2;
      const on = sim.standingOn()?.index;
      const hit = hitIn(sim, dt);
      // Whatever he is doing, stopping it is the first thing to try.
      if (hit === undefined) this.doing = 'none';
      else if (this.doing === 'none' || !works(sim, this.doing, on, dt, hit)) {
        // The first that works is the one a player would pick: staying low before jumping. Until its moment he waits.
        const way = WAYS_OUT.find((w) => works(sim, w.doing, on, dt, hit));
        this.doing = way && hit <= way.lead ? way.doing : 'none';
        if (this.doing === 'hop' || this.doing === 'full') {
          pressed = true;
          this.hold = this.doing === 'full' ? FULL_HOLD : 0;
          this.doing = 'none';
        }
      }
    }
    return { ...NO_INPUT, jumpPressed: pressed, jumpHeld: pressed || this.hold > 0, duckHeld: this.doing === 'duck', sprintHeld: this.doing === 'sprint' };
  }
}

/** Seconds until something hits him if he does nothing, looking as far as the foresight goes. Nothing if nothing does. */
function hitIn(sim: Sim, step: number): number | undefined {
  const copy = sim.fork();
  for (let time = 0; time < FORESIGHT; time += step) {
    if (copy.step(NO_INPUT, step).some((e) => e.type === 'hit')) return time;
    if (copy.status !== 'running') return undefined;
  }
  return undefined;
}

/** Is there anything that hurts close enough to matter in the next moment? */
function somethingNear(sim: Sim): boolean {
  const x = sim.player.x;
  for (const h of sim.hazards) {
    if (h.spent || !h.data.live || h.kind.answer === 'none') continue;
    // What crosses the road comes at the speed of the land: it is near by the clock, not by the distance.
    if (h.data.until !== undefined ? h.data.until < FORESIGHT : Math.abs(h.x + h.kind.w / 2 - x) < 150) return true;
  }
  return false;
}

/**
 * Plays the next moment on a copy with one way of behaving, and says whether he comes through
 * unhurt and still on his roof. `hit` is when the thing would have reached him: a jump that is
 * back down before then has not answered it.
 */
function works(sim: Sim, doing: Dodge, on: number | undefined, step: number, hit: number): boolean {
  const copy = sim.fork();
  const jump = doing === 'hop' || doing === 'full';
  const roof = sim.roofUnder();
  let hold = doing === 'full' ? FULL_HOLD : 0;
  let first = true;
  let landed: number | undefined;
  for (let time = 0; time < (jump ? 1.6 : FORESIGHT); time += step) {
    const down = landed !== undefined;
    const events = copy.step(down ? NO_INPUT : { ...NO_INPUT, jumpPressed: jump && first, jumpHeld: jump && (first || hold > 0), duckHeld: doing === 'duck', sprintHeld: doing === 'sprint' }, step);
    hold -= step;
    if (events.some((e) => e.type === 'hit')) return false;
    // Running off the end of the roof is the route's business, not this one's. A jump on the spot has to come down where it left.
    if (copy.status !== 'running') return down || (!jump && doing !== 'sprint');
    if (down) {
      if (time > Math.max(landed! + 0.25, hit + 0.2)) return true;
    } else if (jump && !first && copy.player.grounded) {
      if (copy.standingOn()?.index !== on || !sameRoof(sim, roof, copy)) return false;
      landed = time;
    }
    first = false;
  }
  return !jump || landed !== undefined;
}

/** A jump out of the way comes down on the roof it left, not a deck further on: that would be a step of the way. */
function sameRoof(sim: Sim, roof: Solid | undefined, copy: Sim): boolean {
  const on = sim.standingOn();
  const now = copy.standingOn();
  const under = copy.roofUnder();
  return on !== undefined && now !== undefined && roof !== undefined && under !== undefined && on.solids.indexOf(roof) === now.solids.indexOf(under);
}

/** Where a jump tried on a copy of the phase came down. */
export interface Landing {
  vehicle: number;
  deck: number;
  /** Pixels of roof behind his heels and ahead of his toes: how much room the landing had. */
  behind: number;
  ahead: number;
  /** When, by the phase clock. */
  clock: number;
}

/** With less roof than this left under him, in pixels, the bot stops waiting for the right moment. */
const LAST_CHANCE = 3;

/** How far from the moment the way comes down on a roof the bot may come down on it, in seconds, once its own lateness is taken off. */
const ROUTE_SLACK = 0.3;

export const FULL_HOLD = 0.5;

/** Plays a jump on a copy of the phase, pressed now. Nothing if it ends on the road, or hurts. */
export function tryJump(sim: Sim, kind: 'full' | 'hop', sprint: boolean, step: number): Landing | undefined {
  const copy = sim.fork();
  let hold = kind === 'full' ? FULL_HOLD : 0;
  let first = true;
  for (let time = 0; time < 3.2; time += step) {
    const events = copy.step({ ...NO_INPUT, jumpPressed: first, jumpHeld: first || hold > 0, sprintHeld: sprint }, step);
    hold -= step;
    if (copy.status !== 'running' && copy.status !== 'clear') return undefined;
    if (events.some((e) => e.type === 'hit')) return undefined;
    if (!first && copy.player.grounded) {
      const on = copy.standingOn();
      const roof = copy.roofUnder();
      if (!on || !roof) return undefined;
      return { vehicle: on.index, deck: on.solids.indexOf(roof), behind: copy.player.x - roof.x, ahead: roof.x + roof.w - copy.player.x, clock: copy.clock };
    }
    first = false;
  }
  return undefined;
}

/** The step of the route that comes after the roof he is on. */
export function nextOnRoute(route: readonly RouteStep[], vehicle: number, deck: number, clock = Infinity): RouteStep | undefined {
  let at = -1;
  route.forEach((s, i) => {
    if (s.vehicle !== vehicle || (s.deck !== undefined && s.deck !== deck)) return;
    // The way can come down on one roof twice, with a jump along it in between: the clock says which time this is.
    if (at < 0 || s.at === undefined || s.at <= clock + ROUTE_SLACK) at = i;
  });
  return route[at + 1];
}

function union(boxes: Rect[]): Rect | undefined {
  if (boxes.length === 0) return undefined;
  let x0 = Infinity;
  let y0 = Infinity;
  let x1 = -Infinity;
  let y1 = -Infinity;
  for (const b of boxes) {
    x0 = Math.min(x0, b.x);
    y0 = Math.min(y0, b.y);
    x1 = Math.max(x1, b.x + b.w);
    y1 = Math.max(y1, b.y + b.h);
  }
  return { x: x0, y: y0, w: x1 - x0, h: y1 - y0 };
}

/** For a full jump: how long it takes to rise to a height, and how long the feet stay above it. */
export function timeAbove(height: number, t: Tuning = TUNING): { rise: number; total: number } {
  const d = derived(t);
  const h = Math.max(0, Math.min(height, t.jumpHeight - 0.01));
  const rise = (d.jumpSpeed - Math.sqrt(d.jumpSpeed * d.jumpSpeed - 2 * d.gravity * h)) / d.gravity;
  const fall = Math.sqrt((2 * (t.jumpHeight - h)) / (d.gravity * t.fallGravityScale));
  return { rise, total: t.jumpRiseTime - rise + fall };
}

/** Seconds from take-off until a full jump comes back down to a height. */
export function timeToLandAt(height: number, t: Tuning = TUNING): number {
  const d = derived(t);
  return t.jumpRiseTime + Math.sqrt((2 * Math.max(0, t.jumpHeight - height)) / (d.gravity * t.fallGravityScale));
}

/** Seconds in the air for a full jump that lands at the height it left. */
export function airTime(t: Tuning = TUNING): number {
  return timeAbove(0, t).total;
}

/** The top of the highest thing under his feet at x. */
function surfaceBelow(sim: Sim, x: number, y: number): number {
  let top = Infinity;
  for (const s of sim.solids) {
    if (x >= s.x && x <= s.x + s.w && s.y >= y - 0.5 && s.y < top) top = s.y;
  }
  return Number.isFinite(top) ? top : y;
}

/**
 * Standing on something raised that ends soon, with another surface at the same height
 * within reach: where the first one ends. Nothing otherwise.
 */
function hopAhead(sim: Sim, x: number, y: number, reach: number): number | undefined {
  let end = -Infinity;
  for (const s of sim.solids) {
    if (s.oneWay && Math.abs(s.y - y) < 1 && x >= s.x - 1 && x <= s.x + s.w + 1) end = Math.max(end, s.x + s.w);
  }
  if (!Number.isFinite(end)) return undefined;
  return sim.solids.some((s) => Math.abs(s.y - y) < 3 && s.x > end + 0.5 && s.x - end < reach) ? end : undefined;
}

function gapAhead(sim: Sim, x: number, y: number): { start: number; width: number } | undefined {
  // The surface he stands on, then the next surface at about the same height or lower.
  let end = -Infinity;
  for (const s of sim.solids) {
    if (Math.abs(s.y - y) < 1 && x >= s.x - 1 && x <= s.x + s.w + 1) end = Math.max(end, s.x + s.w);
  }
  if (!Number.isFinite(end)) return undefined;
  let next = Infinity;
  for (const s of sim.solids) {
    if (s.x + s.w > end + 0.5 && s.x < next && s.y >= y - 2) next = Math.min(next, Math.max(s.x, end));
  }
  if (next <= end + 0.5) return undefined; // the floor carries on
  return { start: end, width: (Number.isFinite(next) ? next : end + 400) - end };
}

/** Plays a phase to the end with the bot. Returns the final sim. */
export function botRun(sim: Sim, maxSeconds = 240, t: Tuning = TUNING): Sim {
  const bot = new Bot(t);
  for (let time = 0; time < maxSeconds && sim.status !== 'clear' && sim.status !== 'over'; time += t.step) {
    sim.step(bot.decide(sim, t.step), t.step);
  }
  return sim;
}

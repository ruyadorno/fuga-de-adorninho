import { JUNGLE, TUNING, type Tuning } from '../tuning';
import type { PlayerEvent, PlayerState } from './player';
import type { PlayerInput } from './types';

/** A vine to swing on. x and y are where it hangs from. */
export interface VineDef {
  x: number;
  y: number;
  length: number;
}

/**
 * A vine in a running phase. It waits hooked back toward him. Taking it sets it swinging,
 * so the swing is the same on every try, however early or late he arrives.
 */
export interface Vine {
  def: VineDef;
  /** The moment of the phase clock he took it, and the moment he let go. -1 until then. */
  takenAt: number;
  leftAt: number;
}

export function createVine(def: VineDef): Vine {
  return { def, takenAt: -1, leftAt: -1 };
}

const SWING = (JUNGLE.vineSwing * Math.PI) / 180;
const RATE = (2 * Math.PI) / JUNGLE.vinePeriod;

/** How much of its swing a vine still has, once he has let go of it. */
function left(v: Vine, clock: number): number {
  return v.leftAt < 0 ? 1 : Math.pow(0.5, (clock - v.leftAt) / JUNGLE.vineSettle);
}

/** The vine's angle from straight down, in radians: negative is back toward where he comes from. */
export function vineAngle(v: Vine, clock: number): number {
  if (v.takenAt < 0) return -SWING;
  return -SWING * Math.cos(RATE * (clock - v.takenAt)) * left(v, clock);
}

/** How fast that angle is changing, while he holds it. */
function vineTurn(v: Vine, clock: number): number {
  return v.takenAt < 0 ? 0 : SWING * RATE * Math.sin(RATE * (clock - v.takenAt));
}

/** Where the knot at the end of the vine is. */
export function vineKnot(v: Vine, clock: number): { x: number; y: number } {
  const a = vineAngle(v, clock);
  return { x: v.def.x + Math.sin(a) * v.def.length, y: v.def.y + Math.cos(a) * v.def.length };
}

/** Where his feet are while he hangs from the knot. */
function hanging(v: Vine, clock: number): { x: number; y: number } {
  const k = vineKnot(v, clock);
  return { x: k.x - JUNGLE.vineReach, y: k.y + JUNGLE.vineHands };
}

/**
 * Lets him take a vine. He takes one by touching its knot in the air, unless he is diving.
 * A vine is taken once: after it he has to find the next. Returns true when he took one.
 */
export function takeVine(p: PlayerState, vines: readonly Vine[], clock: number): boolean {
  if (p.grounded || p.fastFall || p.vine >= 0 || p.stun > 0) return false;
  const hx = p.x + JUNGLE.vineReach;
  const hy = p.y - JUNGLE.vineHands;
  for (let i = 0; i < vines.length; i++) {
    const v = vines[i]!;
    if (v.takenAt >= 0) continue;
    const k = vineKnot(v, clock);
    if (Math.hypot(k.x - hx, k.y - hy) > JUNGLE.vineGrab) continue;
    v.takenAt = clock;
    p.vine = i;
    p.vy = 0;
    p.jumping = false;
    p.carry = 0;
    return true;
  }
  return false;
}

/**
 * A step of the phase while he hangs from a vine: it carries him. Jump lets go with the
 * speed of the swing, and Duck drops him straight down. `clock` is the moment after the step.
 */
export function stepSwing(p: PlayerState, input: PlayerInput, dt: number, v: Vine, clock: number, t: Tuning = TUNING): PlayerEvent[] {
  p.invulnerable = Math.max(0, p.invulnerable - dt);
  p.stun = Math.max(0, p.stun - dt);
  p.jumpBuffer = 0;
  const at = hanging(v, clock);
  p.x = at.x;
  p.y = at.y;
  if (!input.jumpPressed && !input.duckPressed) return [];
  const a = vineAngle(v, clock);
  const speed = v.def.length * vineTurn(v, clock);
  v.leftAt = clock;
  p.vine = -1;
  p.grounded = false;
  p.jumping = false;
  p.coyote = 0;
  p.low = false;
  if (input.duckPressed) {
    p.vx = 0;
    p.vy = t.fastFallSpeed;
    p.fastFall = true;
    return ['release', 'drop'];
  }
  p.vx = Math.max(JUNGLE.vineMinSpeed, speed * Math.cos(a));
  p.vy = -speed * Math.sin(a) - JUNGLE.vineKick;
  p.fastFall = false;
  return ['release'];
}

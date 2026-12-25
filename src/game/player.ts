import { JUNGLE, ROAD, TUNING, type Tuning, derived } from '../tuning';
import type { PlayerInput, Rect, Solid } from './types';

export type Pose = 'run' | 'sprint' | 'jump' | 'fall' | 'dive' | 'swing' | 'slide' | 'low' | 'hit';
/** `spring` comes with a `bounce` that he dived into, the one that throws him higher. */
export type PlayerEvent = 'jump' | 'land' | 'slide' | 'drop' | 'bump' | 'bounce' | 'spring' | 'break' | 'grab' | 'release';

/** Adorninho's body. x is the centre of his feet, y is the ground under them. */
export interface PlayerState {
  x: number;
  y: number;
  /** His own running speed, measured against whatever he stands on. */
  vx: number;
  vy: number;
  /** The speed of what he stands on, or last stood on: in the air he keeps it. */
  carry: number;
  /** The lane of the road he is in, which only decides what is drawn in front of him. */
  lane: number;
  grounded: boolean;
  /** Sliding or staying low: the short hitbox. */
  low: boolean;
  /** Rising from a jump that can still be cut short. */
  jumping: boolean;
  jumpTime: number;
  /** Diving: Duck was pressed in the air, and he is coming straight down. */
  fastFall: boolean;
  /** The vine he hangs from, as its place in the phase's list, or -1. */
  vine: number;
  slideTime: number;
  slideCarry: number;
  sprintTime: number;
  coyote: number;
  jumpBuffer: number;
  invulnerable: number;
  stun: number;
}

export function createPlayer(x: number, y: number, t: Tuning = TUNING): PlayerState {
  return {
    x,
    y,
    vx: t.runSpeed,
    vy: 0,
    carry: 0,
    lane: 0,
    grounded: true,
    low: false,
    jumping: false,
    jumpTime: 0,
    fastFall: false,
    vine: -1,
    slideTime: 0,
    slideCarry: 0,
    sprintTime: 0,
    coyote: 0,
    jumpBuffer: 0,
    invulnerable: 0,
    stun: 0,
  };
}

export function bodyHeight(p: PlayerState, t: Tuning = TUNING): number {
  return p.low ? t.lowHeight : t.standHeight;
}

export function bodyRect(p: PlayerState, t: Tuning = TUNING): Rect {
  const h = bodyHeight(p, t);
  return { x: p.x - t.bodyHalfWidth, y: p.y - h, w: t.bodyHalfWidth * 2, h };
}

export function isSprinting(p: PlayerState, t: Tuning = TUNING): boolean {
  return p.vx > t.runSpeed + (t.sprintSpeed - t.runSpeed) * 0.35;
}

export function poseOf(p: PlayerState, t: Tuning = TUNING): Pose {
  if (p.stun > 0) return 'hit';
  if (p.vine >= 0) return 'swing';
  if (!p.grounded) return p.fastFall ? 'dive' : p.vy < 0 ? 'jump' : 'fall';
  if (p.low) return p.slideTime > 0 ? 'slide' : 'low';
  return isSprinting(p, t) ? 'sprint' : 'run';
}

/** Takes the hit: back to base speed, a short stagger, then blinking safety. */
export function hurt(p: PlayerState, t: Tuning = TUNING): void {
  p.vx = Math.min(p.vx, t.runSpeed) * 0.4;
  p.sprintTime = 0;
  p.slideCarry = 0;
  p.stun = t.hitStun;
  p.invulnerable = t.hitInvulnerable;
  p.jumping = false;
}

function spanOverlap(aLeft: number, aRight: number, s: Rect): boolean {
  return aRight > s.x && aLeft < s.x + s.w;
}

function canStandUp(p: PlayerState, solids: readonly Solid[], t: Tuning): boolean {
  const left = p.x - t.bodyHalfWidth;
  const right = p.x + t.bodyHalfWidth;
  const top = p.y - t.standHeight;
  for (const s of solids) {
    if (s.oneWay || s.gone) continue;
    if (spanOverlap(left, right, s) && s.y + s.h > top && s.y < p.y - t.lowHeight) return false;
  }
  return true;
}

/**
 * Advances Adorninho by dt seconds. He always runs right; the input only decides
 * when to jump, when to duck and when to speed up. Returns what happened, for
 * sound and animation.
 */
export function stepPlayer(p: PlayerState, input: PlayerInput, dt: number, solids: readonly Solid[], t: Tuning = TUNING): PlayerEvent[] {
  const events: PlayerEvent[] = [];
  const d = derived(t);

  // --- timers ---
  p.slideTime = Math.max(0, p.slideTime - dt);
  p.slideCarry = Math.max(0, p.slideCarry - dt);
  p.sprintTime = Math.max(0, p.sprintTime - dt);
  p.coyote = Math.max(0, p.coyote - dt);
  p.jumpBuffer = Math.max(0, p.jumpBuffer - dt);
  p.invulnerable = Math.max(0, p.invulnerable - dt);
  const stunned = p.stun > 0;
  p.stun = Math.max(0, p.stun - dt);

  // --- intents ---
  if (input.jumpPressed) p.jumpBuffer = t.jumpBuffer;
  if (input.sprintPressed) p.sprintTime = t.sprintBurst;
  if (input.duckPressed && !stunned) {
    if (p.grounded) {
      if (!p.low) events.push('slide');
      p.slideTime = t.slideMin;
      if (isSprinting(p, t)) p.slideCarry = t.slideCarry;
    } else if (!p.fastFall) {
      p.fastFall = true;
      p.jumping = false;
      events.push('drop');
    }
  }

  // --- stance ---
  if (p.grounded) {
    const wantsLow = !stunned && (input.duckHeld || p.slideTime > 0);
    p.low = wantsLow || (p.low && !canStandUp(p, solids, t));
  } else {
    p.low = false;
  }

  // --- speed ---
  const sprinting = input.sprintHeld || p.sprintTime > 0 || (p.low && p.slideCarry > 0);
  let target = sprinting ? t.sprintSpeed : t.runSpeed;
  if (stunned) target = t.runSpeed * 0.4;
  if (!p.grounded) target = Math.max(target, p.vx); // the air keeps the extra speed
  if (p.vx < target) p.vx = Math.min(target, p.vx + t.accel * dt);
  else if (p.vx > target) p.vx = Math.max(target, p.vx - t.decel * dt);

  // --- jump ---
  if (p.jumpBuffer > 0 && (p.grounded || p.coyote > 0) && !stunned && canStandUp(p, solids, t)) {
    p.vy = -d.jumpSpeed;
    p.grounded = false;
    p.jumping = true;
    p.jumpTime = 0;
    p.jumpBuffer = 0;
    p.coyote = 0;
    p.low = false;
    p.slideTime = 0;
    p.fastFall = false;
    events.push('jump');
  }
  if (p.jumping) {
    p.jumpTime += dt;
    if (p.vy >= 0) {
      p.jumping = false;
    } else if (!input.jumpHeld && p.jumpTime >= t.jumpMinTime) {
      p.vy = Math.max(p.vy, -d.jumpCutSpeed);
      p.jumping = false;
    }
  }

  // --- gravity ---
  if (!p.grounded) {
    const g = p.vy < 0 ? d.gravity : d.gravity * t.fallGravityScale;
    p.vy += g * dt;
    if (p.fastFall) p.vy = Math.max(p.vy, t.fastFallSpeed);
    p.vy = Math.min(p.vy, Math.max(t.maxFallSpeed, p.fastFall ? t.fastFallSpeed : 0));
  }

  // --- move along x, stopping at walls ---
  const h = bodyHeight(p, t);
  const prevRight = p.x + t.bodyHalfWidth;
  p.x += (p.vx + p.carry) * dt;
  for (const s of solids) {
    if (s.oneWay || s.gone) continue;
    const top = p.y - h;
    // A wall counts when the body overlaps it by more than a toe (2 px of step-up grace).
    if (prevRight <= s.x + 0.001 && p.x + t.bodyHalfWidth > s.x && p.y > s.y + 2 && top < s.y + s.h) {
      p.x = s.x - t.bodyHalfWidth;
      if (p.vx > 0) events.push('bump');
      p.vx = 0;
    }
  }

  // --- move along y, landing on tops and bumping heads ---
  const prevY = p.y;
  const wasGrounded = p.grounded;
  if (!p.grounded) p.y += p.vy * dt;
  const left = p.x - t.bodyHalfWidth;
  const right = p.x + t.bodyHalfWidth;
  let ground: Solid | undefined;
  for (const s of solids) {
    if (s.gone || !spanOverlap(left, right, s)) continue;
    if (p.vy >= 0 && prevY <= s.y + 2.001 && p.y >= s.y - (wasGrounded ? 0.5 : 0)) {
      if (s.rotten && p.fastFall && !wasGrounded) {
        // A dive goes through a rotten bough. Whoever owns the bough mends it after a fall.
        s.gone = true;
        events.push('break');
        continue;
      }
      if (ground === undefined || s.y < ground.y) ground = s;
    } else if (p.vy < 0 && !s.oneWay) {
      const prevHead = prevY - h;
      const head = p.y - h;
      if (prevHead >= s.y + s.h - 0.001 && head < s.y + s.h) {
        p.y = s.y + s.h + h;
        p.vy = 0;
        p.jumping = false;
      }
    }
  }
  if ((ground?.bounce || ground?.hammock) && !wasGrounded && p.vy >= 0) {
    // A mattress or a hammock: he does not land, he is thrown up again. A hammock throws
    // him as high as a jump, and higher than he can jump when he dives into it. A mattress
    // throws him that high as it is, and a dive into it higher still.
    const [plain, dived] = ground.hammock ? [JUNGLE.hammockBounce, JUNGLE.hammockDive] : [ROAD.mattressBounce, ROAD.mattressDive];
    const height = p.fastFall ? dived : plain;
    p.y = ground.y;
    p.vy = -d.jumpSpeed * Math.sqrt(height);
    p.carry = ground.vx ?? 0;
    p.lane = ground.lane ?? 0;
    p.jumping = false;
    events.push('bounce');
    if (p.fastFall) events.push('spring');
    p.fastFall = false;
  } else if (ground !== undefined && p.vy >= 0) {
    p.y = ground.y;
    p.vy = 0;
    if (!wasGrounded) {
      events.push('land');
      p.fastFall = false;
    }
    // On a roof he runs at his own speed against it at once, whatever he jumped from: every
    // jump from a roof is the same length, which is what lets a player learn the road.
    p.carry = ground.vx ?? 0;
    p.lane = ground.lane ?? 0;
    p.grounded = true;
  } else if (wasGrounded) {
    // Ran off a ledge: a moment of grace for a late jump.
    p.grounded = false;
    p.coyote = t.coyoteTime;
  }

  return events;
}

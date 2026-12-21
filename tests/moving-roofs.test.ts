import { describe, expect, it } from 'vitest';
import { createPlayer, stepPlayer } from '../src/game/player';
import { NO_INPUT, type PlayerInput, type Solid } from '../src/game/types';
import { TUNING as T } from '../src/tuning';

// Scenario 2 is run on the roofs of traffic. A roof is a solid with a speed of its own.

const JUMP: PlayerInput = { ...NO_INPUT, jumpPressed: true, jumpHeld: true };

function run(seconds: number, fn: (first: boolean) => void): void {
  const steps = Math.round(seconds / T.step);
  for (let i = 0; i < steps; i++) fn(i === 0);
}

describe('a roof that moves', () => {
  const roof = (vx: number): Solid => ({ x: 0, y: 100, w: 2000, h: 6, oneWay: true, vx });

  it('carries him: his run is measured against the roof', () => {
    const s = roof(30);
    const p = createPlayer(50, 100);
    p.carry = 30;
    run(1, () => {
      s.x += s.vx! * T.step;
      stepPlayer(p, NO_INPUT, T.step, [s]);
    });
    // One second on: the roof went 30, he ran 96 along it.
    expect(p.x - s.x).toBeCloseTo(50 + T.runSpeed, 0);
    expect(p.carry).toBe(30);
  });

  it('gives its speed to a jump', () => {
    const still = roof(0);
    const moving = roof(-40);
    const a = createPlayer(50, 100);
    const b = createPlayer(50, 100);
    b.carry = -40;
    run(0.3, (first) => {
      moving.x += moving.vx! * T.step;
      stepPlayer(a, first ? JUMP : { ...NO_INPUT, jumpHeld: true }, T.step, [still]);
      stepPlayer(b, first ? JUMP : { ...NO_INPUT, jumpHeld: true }, T.step, [moving]);
    });
    expect(a.grounded).toBe(false);
    expect(b.x - a.x).toBeCloseTo(-40 * 0.3, 0);
    expect(b.y).toBeCloseTo(a.y, 5);
  });

  it('has him running at his own speed on the next roof at once, in its lane', () => {
    const slow: Solid = { x: 0, y: 100, w: 60, h: 6, oneWay: true, vx: 0 };
    const fast: Solid = { x: 70, y: 100, w: 400, h: 6, oneWay: true, vx: 40, lane: 1 };
    const p = createPlayer(50, 100);
    let landedAt: number | undefined;
    run(1.2, (first) => {
      fast.x += fast.vx! * T.step;
      const events = stepPlayer(p, first ? JUMP : { ...NO_INPUT, jumpHeld: true }, T.step, [slow, fast]);
      if (events.includes('land')) landedAt = p.vx;
    });
    expect(landedAt).toBe(T.runSpeed);
    expect(p.carry).toBe(40);
    expect(p.lane).toBe(1);
  });
});

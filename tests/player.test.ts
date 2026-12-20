import { describe, expect, it } from 'vitest';
import { airTime } from '../src/game/bot';
import { type PlayerState, bodyHeight, createPlayer, hurt, poseOf, stepPlayer } from '../src/game/player';
import { NO_INPUT, type PlayerInput, type Solid } from '../src/game/types';
import { TUNING as T, derived } from '../src/tuning';

const FLOOR: Solid[] = [{ x: -1000, y: 200, w: 100000, h: 100 }];
const DT = T.step;

function run(p: PlayerState, seconds: number, input: (time: number) => Partial<PlayerInput>, solids = FLOOR): { minY: number; events: string[] } {
  let minY = p.y;
  const events: string[] = [];
  for (let time = 0; time < seconds; time += DT) {
    events.push(...stepPlayer(p, { ...NO_INPUT, ...input(time) }, DT, solids));
    minY = Math.min(minY, p.y);
  }
  return { minY, events };
}

describe('running', () => {
  it('runs right at base speed with nothing pressed', () => {
    const p = createPlayer(0, 200);
    run(p, 1, () => ({}));
    expect(p.x).toBeCloseTo(T.runSpeed, -1);
    expect(poseOf(p)).toBe('run');
  });

  it('sprints while Sprint is held and settles back after', () => {
    const p = createPlayer(0, 200);
    run(p, 1, () => ({ sprintHeld: true }));
    expect(p.vx).toBeCloseTo(T.sprintSpeed);
    expect(poseOf(p)).toBe('sprint');
    run(p, 1, () => ({}));
    expect(p.vx).toBeCloseTo(T.runSpeed);
  });

  it('gives a short burst for a tap on Sprint', () => {
    const p = createPlayer(0, 200);
    run(p, 0.3, (time) => ({ sprintPressed: time === 0 }));
    expect(p.vx).toBeGreaterThan(T.runSpeed + 30);
    run(p, 1.2, () => ({}));
    expect(p.vx).toBeCloseTo(T.runSpeed);
  });
});

describe('jumping', () => {
  it('reaches the full height when Jump is held', () => {
    const p = createPlayer(0, 200);
    const { minY, events } = run(p, 1.2, (time) => ({ jumpPressed: time === 0, jumpHeld: true }));
    expect(200 - minY).toBeGreaterThan(T.jumpHeight - 1.5);
    expect(200 - minY).toBeLessThan(T.jumpHeight + 0.5);
    expect(events).toContain('jump');
    expect(events).toContain('land');
    expect(p.grounded).toBe(true);
  });

  it('makes a short hop for a tap', () => {
    const p = createPlayer(0, 200);
    const { minY } = run(p, 1, (time) => ({ jumpPressed: time === 0, jumpHeld: time < 0.03 }));
    expect(200 - minY).toBeGreaterThan(T.hopHeight - 3);
    expect(200 - minY).toBeLessThan(T.hopHeight + 3);
  });

  it('has no double jump', () => {
    const p = createPlayer(0, 200);
    const { events } = run(p, 0.5, (time) => ({ jumpPressed: time === 0 || Math.abs(time - 0.3) < DT / 2, jumpHeld: true }));
    expect(events.filter((e) => e === 'jump')).toHaveLength(1);
  });

  it('fires a jump pressed slightly before landing', () => {
    const p = createPlayer(0, 200);
    const land = airTime();
    const { events } = run(p, land + 0.3, (time) => ({
      jumpPressed: time === 0 || Math.abs(time - (land - 0.08)) < DT / 2,
      jumpHeld: time < 0.5,
    }));
    expect(events.filter((e) => e === 'jump')).toHaveLength(2);
  });

  it('still jumps just after running off a ledge', () => {
    const ledge: Solid[] = [{ x: -100, y: 200, w: 148, h: 100 }]; // ends at x = 48
    const p = createPlayer(0, 200);
    let jumped = false;
    for (let time = 0; time < 2; time += DT) {
      const pressNow = !jumped && !p.grounded; // the first step in the air
      const ev = stepPlayer(p, { ...NO_INPUT, jumpPressed: pressNow, jumpHeld: true }, DT, ledge);
      if (ev.includes('jump')) jumped = true;
    }
    expect(jumped).toBe(true);
  });

  it('carries further at sprint speed', () => {
    const a = createPlayer(0, 200);
    run(a, airTime(), (time) => ({ jumpPressed: time === 0, jumpHeld: true }));
    const b = createPlayer(0, 200);
    b.vx = T.sprintSpeed;
    run(b, airTime(), (time) => ({ jumpPressed: time === 0, jumpHeld: true, sprintHeld: true }));
    expect(b.x).toBeGreaterThan(a.x * 1.4);
  });

  it('keeps sprint speed in the air after Sprint is released', () => {
    const p = createPlayer(0, 200);
    p.vx = T.sprintSpeed;
    run(p, 0.3, (time) => ({ jumpPressed: time === 0, jumpHeld: true, sprintHeld: time < 0.05 }));
    expect(p.grounded).toBe(false);
    expect(p.vx).toBeCloseTo(T.sprintSpeed);
  });
});

describe('ducking', () => {
  it('slides for a moment on a tap, then stands up', () => {
    const p = createPlayer(0, 200);
    run(p, 0.1, (time) => ({ duckPressed: time === 0 }));
    expect(poseOf(p)).toBe('slide');
    expect(bodyHeight(p)).toBe(T.lowHeight);
    run(p, T.slideMin + 0.05, () => ({}));
    expect(poseOf(p)).toBe('run');
    expect(bodyHeight(p)).toBe(T.standHeight);
  });

  it('stays low while Duck is held', () => {
    const p = createPlayer(0, 200);
    run(p, 1.5, (time) => ({ duckPressed: time === 0, duckHeld: true }));
    expect(poseOf(p)).toBe('low');
    expect(p.low).toBe(true);
  });

  it('keeps sprint speed through a slide for about half a second', () => {
    const p = createPlayer(0, 200);
    p.vx = T.sprintSpeed;
    run(p, T.slideMin, (time) => ({ duckPressed: time === 0 }));
    expect(p.vx).toBeCloseTo(T.sprintSpeed);
  });

  it('drops straight down when Duck is pressed in the air', () => {
    const p = createPlayer(0, 200);
    run(p, 0.25, (time) => ({ jumpPressed: time === 0, jumpHeld: true }));
    const { events } = run(p, 0.05, (time) => ({ duckPressed: time === 0 }));
    expect(events).toContain('drop');
    expect(p.vy).toBeGreaterThanOrEqual(T.fastFallSpeed);
  });

  it('stays low under a ceiling until there is room to stand', () => {
    const solids: Solid[] = [...FLOOR, { x: 40, y: 100, w: 80, h: 200 - 100 - 24 }]; // 24 px of headroom
    const p = createPlayer(0, 200);
    run(p, 0.75, (time) => ({ duckPressed: Math.abs(time - 0.2) < DT / 2, duckHeld: time >= 0.2 && time < 0.5 }), solids);
    expect(p.x).toBeGreaterThan(46);
    expect(p.x).toBeLessThan(120);
    expect(p.low).toBe(true);
    run(p, 1, () => ({}), solids);
    expect(p.low).toBe(false);
  });
});

describe('getting hit', () => {
  it('drops to below base speed, staggers, then blinks', () => {
    const p = createPlayer(0, 200);
    p.vx = T.sprintSpeed;
    hurt(p);
    expect(p.vx).toBeLessThan(T.runSpeed);
    expect(poseOf(p)).toBe('hit');
    run(p, T.hitStun + 0.6, () => ({}));
    expect(p.vx).toBeCloseTo(T.runSpeed);
    expect(p.invulnerable).toBeGreaterThan(0);
    run(p, T.hitInvulnerable, () => ({}));
    expect(p.invulnerable).toBe(0);
  });
});

describe('walls and platforms', () => {
  it('stops at a wall and lands on top with a jump', () => {
    const solids: Solid[] = [...FLOOR, { x: 60, y: 176, w: 60, h: 24 }];
    const p = createPlayer(0, 200);
    const { events } = run(p, 1, () => ({}), solids);
    expect(events).toContain('bump');
    expect(p.x).toBeCloseTo(60 - T.bodyHalfWidth);
    const q = createPlayer(0, 200);
    run(q, 1.1, (time) => ({ jumpPressed: Math.abs(time - 0.25) < DT / 2, jumpHeld: true }), solids);
    expect(q.y).toBe(176);
  });

  it('jumps up through a one-way platform and lands on it', () => {
    const solids: Solid[] = [...FLOOR, { x: -100, y: 160, w: 1000, h: 8, oneWay: true }];
    const p = createPlayer(0, 200);
    run(p, 1.2, (time) => ({ jumpPressed: time === 0, jumpHeld: true }), solids);
    expect(p.y).toBe(160);
    expect(p.grounded).toBe(true);
  });
});

describe('derived values', () => {
  it('match the plan: 3.5 tiles full jump, 1.5 tiles hop', () => {
    const d = derived();
    expect((d.jumpSpeed * d.jumpSpeed) / (2 * d.gravity)).toBeCloseTo(56);
    expect(T.hopHeight).toBe(24);
  });
});

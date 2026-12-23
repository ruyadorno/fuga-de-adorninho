import { describe, expect, it } from 'vitest';
import { createHazard } from '../src/game/hazards';
import '../src/game/hazards-phase1';
import { MAP_PHASES, isBeach, isForest, isRoad } from '../src/levels/phases';
import { TUNING as T } from '../src/tuning';
import { loadLevel } from './helpers';

const FLOOR = 204;

/**
 * Rules every level keeps, so that losing a life is never the level's fault:
 * the upper floors are safe from what stands below them, and from the drop at their end.
 */
// The road has no floors and no perches: tests/road-phases.test.ts keeps it fair. The forest is held to the way through it, in tests/jungle-phases.test.ts.
describe.each(MAP_PHASES.filter((p) => !isRoad(p) && !isForest(p) && !isBeach(p)))('fair play in phase %s', (id) => {
  const level = loadLevel(id);
  const perches = level.solids.filter((s) => s.oneWay && s.y < FLOOR);
  const fixed = level.hazards.map(createHazard).filter((h) => !h.kind.update);

  it('never lets something on a lower floor reach a runner on a perch', () => {
    const clashes: string[] = [];
    for (const s of perches) {
      for (const h of fixed) {
        if (h.y <= s.y) continue; // it stands on this perch or above it: that is an obstacle, not a trap
        for (const b of h.kind.hurt(h)) {
          const sideways = b.x < s.x + s.w + T.bodyHalfWidth && b.x + b.w > s.x - T.bodyHalfWidth;
          const upright = b.y < s.y && b.y + b.h > s.y - T.standHeight;
          if (sideways && upright) clashes.push(`${h.kind.name} at ${h.x} reaches the ${s.name} at ${s.x}`);
        }
      }
    }
    expect(clashes).toEqual([]);
  });

  it('keeps the landing clear where a perch ends', () => {
    const clashes: string[] = [];
    for (const s of perches) {
      const end = s.x + s.w;
      // Another perch at the same height carries straight on: no drop here.
      if (perches.some((o) => o !== s && Math.abs(o.y - s.y) < 1 && o.x <= end + 1 && o.x + o.w > end + 1)) continue;
      const fall = Math.sqrt((2 * (FLOOR - s.y)) / (derivedGravity() * T.fallGravityScale));
      const from = end - T.bodyHalfWidth;
      const to = end + T.sprintSpeed * fall + T.bodyHalfWidth + 8;
      for (const h of fixed) {
        if (h.y < FLOOR) continue;
        for (const b of h.kind.hurt(h)) {
          if (b.x < to && b.x + b.w > from && b.y + b.h > s.y) clashes.push(`${h.kind.name} at ${h.x} stands where the drop from the ${s.name} at ${s.x} lands`);
        }
      }
    }
    expect(clashes).toEqual([]);
  });

  it('puts no checkpoint under a perch', () => {
    for (const x of level.checkpoints) {
      expect(perches.filter((s) => x >= s.x - 8 && x <= s.x + s.w + 8)).toEqual([]);
    }
  });
});

function derivedGravity(): number {
  return (2 * T.jumpHeight) / (T.jumpRiseTime * T.jumpRiseTime);
}

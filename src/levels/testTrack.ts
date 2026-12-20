import { TILE } from '../config';
import type { HazardDef, Level, PickupDef } from '../game/level';
import type { Solid } from '../game/types';

export const GROUND_Y = 13 * TILE; // 208: the floor line in every phase

/** Builds floor solids from a list of [from, to] stretches. Gaps between them are pits. */
export function floor(stretches: ReadonlyArray<readonly [number, number]>, y = GROUND_Y): Solid[] {
  return stretches.map(([from, to]) => ({ x: from, y, w: to - from, h: 240 - y + 64 }));
}

/** A row of pão de queijo. */
export function paoRow(x: number, y: number, count: number, gap = 16): PickupDef[] {
  return Array.from({ length: count }, (_, i) => ({ kind: 'pao' as const, x: x + i * gap, y }));
}

/** An arc of pão de queijo that follows a jump. */
export function paoArc(x: number, width: number, height: number, count: number, baseY = GROUND_Y - 22): PickupDef[] {
  return Array.from({ length: count }, (_, i) => {
    const u = count === 1 ? 0.5 : i / (count - 1);
    return { kind: 'pao' as const, x: x + u * width, y: baseY - height * 4 * u * (1 - u) };
  });
}

/**
 * Milestone 2: a flat 30 second track of grey boxes that teaches one move at a time:
 * jumps, then ducks, then both mixed, a pit, a high route and a gap only a sprint jump clears.
 */
export function buildTestTrack(): Level {
  const G = GROUND_Y;
  const hazards: HazardDef[] = [
    // jumps only
    { kind: 'box', x: 330, y: G },
    { kind: 'box', x: 480, y: G },
    { kind: 'tall-box', x: 640, y: G },
    // ducks only
    { kind: 'bar', x: 860, y: G },
    { kind: 'bar', x: 990, y: G },
    { kind: 'long-bar', x: 1120, y: G },
    // both mixed
    { kind: 'box', x: 1340, y: G },
    { kind: 'bar', x: 1440, y: G },
    { kind: 'box', x: 1540, y: G },
    { kind: 'long-bar', x: 1610, y: G },
    // after the high route
    { kind: 'tall-box', x: 2200, y: G },
    { kind: 'bar', x: 2700, y: G },
    { kind: 'box', x: 2790, y: G },
  ];
  const solids: Solid[] = [
    ...floor([
      [-64, 1800],
      [1840, 2360], // a pit a hop clears
      [2456, 3200], // a gap only a sprint jump clears
    ]),
    // steps up to a high route
    { x: 1930, y: G - 24, w: 40, h: 24 },
    { x: 1990, y: G - 56, w: 140, h: 8, oneWay: true },
  ];
  const pickups: PickupDef[] = [
    ...paoRow(180, G - 14, 6),
    ...paoArc(318, 40, 30, 4),
    ...paoArc(468, 40, 30, 4),
    ...paoArc(622, 52, 44, 5),
    ...paoRow(850, G - 10, 3),
    ...paoRow(1114, G - 10, 5),
    ...paoArc(1796, 48, 26, 4),
    ...paoRow(2000, G - 70, 8),
    ...paoArc(2346, 124, 40, 7),
    ...paoRow(2520, G - 14, 6),
    { kind: 'hibiscus', x: 730, y: G - 78 }, // a full jump right after the tall box
    { kind: 'hibiscus', x: 2060, y: G - 96 }, // a jump from the high route
    { kind: 'hibiscus', x: 2408, y: G - 62 }, // the top of the sprint jump
  ];
  return {
    id: '0-0',
    width: 3200,
    height: 240,
    spawn: { x: 40, y: G },
    solids,
    hazards,
    pickups,
    checkpoints: [800, 1750, 2500],
    finishX: 3000,
    parTime: 34,
    marks: {},
  };
}

import { type Hazard, groundBox, registerHazard } from './hazards';
import { DUCK_CLEARANCE } from './hazards-phase1';
import sizes from './jungleSizes.json';
import type { Rect } from './types';

/**
 * What is in the way in the forest of Scenario 3. Few things hurt there, each stands still
 * and has one answer: the combos are the challenge. Sizes are in jungleSizes.json, written
 * by tools/art/build_jungle.py, so the level builders read the same ones.
 */
const SIZE = sizes.hazards as unknown as Record<string, [number, number]>;

/** Something hanging over the lane with room to slide under: `drop` pixels of it, `inset` in from each side. */
function hangs(h: Hazard, inset: number, drop: number): Rect[] {
  return [{ x: h.x + inset, y: h.y - DUCK_CLEARANCE - drop, w: h.kind.w - inset * 2, h: drop }];
}

function size(name: string): { w: number; h: number } {
  const [w, h] = SIZE[name]!;
  return { w, h };
}

/**
 * A root across the trail. They come in rows, a hop apart. Only the middle of the arch
 * trips him: a tap on Jump clears it from anywhere in about fifteen pixels of trail.
 */
registerHazard({ name: 'root', answer: 'jump', ...size('root'), hurt: (h) => groundBox(h, 8, -1) });

/** A coiled snake. It does not move or strike, and a hop clears it too. */
registerHazard({ name: 'jararaca', answer: 'jump', ...size('jararaca'), hurt: (h) => groundBox(h, 7, 4) });

/** A wasp nest under a bough. The wasps stay on it. */
registerHazard({ name: 'marimbondos', answer: 'duck', ...size('marimbondos'), hurt: (h) => hangs(h, 3, 24) });

/** A green snake hanging down to head height. */
registerHazard({ name: 'cobra-cipo', answer: 'duck', ...size('cobra-cipo'), hurt: (h) => hangs(h, 5, 44) });

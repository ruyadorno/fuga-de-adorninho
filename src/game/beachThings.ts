import { BEACH } from '../tuning';
import sizes from './beachSizes.json';
import { type Hazard, type HazardKind, groundBox, registerHazard } from './hazards';
import { DUCK_CLEARANCE } from './hazards-phase1';
import type { Rect } from './types';

/**
 * What is in the way on the beach of Scenario 4. Sizes are in beachSizes.json, written by
 * tools/art/build_beach.py, so the level builders read the same ones. The dog and the ball
 * of the city are here too, as they are (hazards-phase1.ts).
 */
const SIZE = sizes.hazards as unknown as Record<string, [number, number]>;

function add(kind: Omit<HazardKind, 'w' | 'h'>): void {
  const [w, h] = SIZE[kind.name]!;
  registerHazard({ ...kind, w, h });
}

/** Something over the lane with room to slide under: `drop` pixels of it, `inset` in from each side. */
function hangs(h: Hazard, inset: number, drop: number): Rect[] {
  return [{ x: h.x + inset, y: h.y - DUCK_CLEARANCE - drop, w: h.kind.w - inset * 2, h: drop }];
}

// ---------- a hop ----------
/** A folding chair and a child's castle are low: only the middle of each trips him, as a root does. */
for (const name of ['chair', 'chair-blue', 'chair-green']) add({ name, answer: 'jump', hurt: (h) => groundBox(h, 5, 4) });
add({ name: 'castle', answer: 'jump', hurt: (h) => groundBox(h, 5, 3) });
/** A fire for the evening. */
add({ name: 'fogueira', answer: 'jump', hurt: (h) => groundBox(h, 3, 3) });

// ---------- a jump ----------
add({ name: 'castle-big', answer: 'jump', hurt: (h) => groundBox(h, 4, 3) });
add({ name: 'lounger', answer: 'jump', hurt: (h) => groundBox(h, 3, 3) });
/** Plastic chairs in a stack: narrow and tall, so the jump has to come late. */
for (const name of ['stack-red', 'stack-yellow', 'stack-white']) add({ name, answer: 'jump', hurt: (h) => groundBox(h, 2, 2) });

// ---------- a sprint and a jump ----------
/** A bar's table with its chairs: too long for a jump at a run. */
for (const name of ['table-red', 'table-yellow']) add({ name, answer: 'sprint-jump', hurt: (h) => groundBox(h, 2, 2) });
/** The ice lolly cart, pushed toward him: a held jump, and not too early. */
add({
  name: 'cart',
  answer: 'jump',
  update: (h, dt) => {
    h.x -= BEACH.cartSpeed * dt;
  },
  hurt: (h) => groundBox(h, 3, 2),
});

// ---------- a slide ----------
/** A line of cangas for sale between two poles. Long enough that Duck has to be held. */
add({ name: 'varal', answer: 'duck', hurt: (h) => hangs(h, 3, 34) });
/** A gull hanging in the wind at head height, over a roof. */
add({ name: 'gaivota', answer: 'duck', hurt: (h) => hangs(h, 3, 10) });

// ---------- another way ----------
/** Surfboards for hire, upright in the sand: a wall. The way is over the top, from something higher. */
add({ name: 'boards', answer: 'avoid', hurt: (h) => groundBox(h, 3) });

/**
 * A ghost crab (maria-farinha). It lives in a burrow and comes out on a clock: out, a scuttle
 * toward him and back, and in again. `data.out` is how far out of the burrow it is, 0 to 1.
 */
add({
  name: 'crab',
  answer: 'jump',
  init: (h) => {
    h.data.out = 0;
  },
  update: (h) => {
    const t = h.age % (BEACH.crabOut + BEACH.crabIn);
    const u = t < BEACH.crabOut ? Math.sin((t / BEACH.crabOut) * Math.PI) : 0;
    h.data.out = u;
    h.x = h.def.x - u * BEACH.crabReach;
  },
  hurt: (h) => (h.data.out! > 0.08 ? groundBox(h, 2, 2) : []),
});

/**
 * A coconut in a palm. It lets go as he comes, and its shadow on the sand shows where: at a
 * run he is under it when it lands, at a sprint he is past. `data.up` is its height above the sand.
 */
add({
  name: 'coco',
  answer: 'sprint',
  init: (h) => {
    h.data.up = BEACH.cocoHeight;
    h.data.t = -1;
  },
  update: (h, dt, ctx) => {
    if (h.data.t! < 0 && ctx.playerX >= h.x - BEACH.cocoTrigger) h.data.t = 0;
    if (h.data.t! < 0) return;
    h.data.t! += dt;
    const u = Math.min(1, h.data.t! / BEACH.cocoFall);
    h.data.up = BEACH.cocoHeight * (1 - u * u);
  },
  // On the sand it is only a coconut.
  hurt: (h) => (h.data.t! >= 0 && h.data.up! > 0 ? [{ x: h.x + 1, y: h.y - h.data.up! - h.kind.h + 1, w: h.kind.w - 2, h: h.kind.h - 2 }] : []),
});

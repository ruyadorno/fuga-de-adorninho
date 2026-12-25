import { type Hazard, type HazardContext, type HazardKind, groundBox, registerHazard } from './hazards';
import sizes from './hazardSizes.json';
import { CITY, TUNING } from '../tuning';
import type { Rect } from './types';

/**
 * The obstacles of Scenario 1. Every one has a single clear answer.
 * Sizes live in hazardSizes.json so the level builder can read them too.
 */

/** Room left under anything he has to duck: a slide fits, a run does not. */
export const DUCK_CLEARANCE = TUNING.duckClearance;

const SIZE = sizes as unknown as Record<string, [number, number]>;

function add(kind: Omit<HazardKind, 'w' | 'h'>): void {
  const [w, h] = SIZE[kind.name]!;
  registerHazard({ ...kind, w, h });
}

/** A box hanging over the lane, from `up` pixels above the clearance down to it. */
function overhead(h: Hazard, inset: number, up: number): Rect[] {
  return [{ x: h.x + inset, y: h.y - DUCK_CLEARANCE - up, w: h.kind.w - inset * 2, h: up }];
}

/** Things that roll or walk toward him once he is near. */
function comesCloser(speed: number): Pick<HazardKind, 'init' | 'update'> {
  return {
    init: (h) => {
      h.data.speed = speed;
    },
    update: (h, dt) => {
      h.x -= h.data.speed! * dt;
    },
  };
}

// ---------- office: jump ----------
add({ name: 'file-box', answer: 'jump', hurt: (h) => groundBox(h) });
add({ name: 'plant', answer: 'jump', hurt: (h) => groundBox(h, 3) });
/** He can land on a desk and run across it. Only its front and sides hurt. */
add({ name: 'desk', answer: 'jump', top: 24, hurt: (h) => groundBox(h, 2, 6) });
add({ name: 'rolling-chair', answer: 'jump', ...comesCloser(CITY.chairSpeed), hurt: (h) => groundBox(h) });
add({ name: 'coworker', answer: 'jump', ...comesCloser(CITY.coworkerSpeed), hurt: (h) => groundBox(h, 3) });

// ---------- office: duck ----------
add({ name: 'lamp', answer: 'duck', hurt: (h) => overhead(h, 1, 124) });
add({ name: 'cabinet', answer: 'duck', hurt: (h) => overhead(h, 2, 40) });
/** Paper shoots out of the printer at head height, across the 48 pixels in front of it. */
add({ name: 'printer', answer: 'duck', hurt: (h) => [{ x: h.x + 2, y: h.y - 46, w: 46, h: 46 - DUCK_CLEARANCE }] });
/** The coworker stands back from the lane and holds the tray of cafezinho out over it. */
add({ name: 'coworker-high', answer: 'duck', ...comesCloser(CITY.coworkerSpeed), hurt: (h) => [{ x: h.x + 1, y: h.y - 46, w: 18, h: 46 - DUCK_CLEARANCE }] });

// ---------- lobby ----------
add({ name: 'wet-sign', answer: 'jump', hurt: (h) => groundBox(h) });
add({ name: 'sofa', answer: 'jump', top: 20, hurt: (h) => groundBox(h, 2, 6) });

/**
 * Doors that start closing when he comes near. Arriving at a sprint gets him through;
 * arriving at a run finds them shut. They open again after a hit or once he is past.
 */
function gate(name: string, doorInset: number): void {
  add({
    name,
    answer: 'sprint',
    init: (h) => {
      h.data.trigger = CITY.gate.trigger; // how far ahead he sets it off
      h.data.closeTime = CITY.gate.closeTime; // seconds from open to shut
      h.data.t = -1;
      h.data.progress = 0;
    },
    update: (h: Hazard, dt: number, ctx: HazardContext) => {
      const passed = ctx.playerX > h.x + h.kind.w + CITY.gate.past;
      if (h.spent || passed) {
        h.spent = true;
        h.data.progress = Math.max(0, h.data.progress! - dt * CITY.gate.reopen);
        return;
      }
      if (h.data.t! < 0 && ctx.playerX >= h.x - h.data.trigger!) h.data.t = 0;
      if (h.data.t! >= 0) {
        h.data.t! += dt;
        h.data.progress = Math.min(1, h.data.t! / h.data.closeTime!);
      }
    },
    hurt: (h) => (h.data.progress! >= 1 && !h.spent ? [{ x: h.x + doorInset, y: h.y - h.kind.h, w: h.kind.w - doorInset * 2, h: h.kind.h }] : []),
  });
}
gate('elevator', 14);
gate('turnstile', 4);

// ---------- street ----------
add({ name: 'cone', answer: 'jump', hurt: (h) => groundBox(h) });
/** A row of street vendor tables: too long for a jump at a run. */
add({ name: 'vendor-table', answer: 'sprint-jump', hurt: (h) => groundBox(h) });
add({ name: 'sign-board', answer: 'duck', hurt: (h) => overhead(h, 2, 30) });
/** The caramel-coloured street dog, trotting the other way. */
add({ name: 'caramelo', answer: 'jump', ...comesCloser(CITY.dogSpeed), hurt: (h) => groundBox(h, 3) });
add({ name: 'hydrant', answer: 'jump', hurt: (h) => groundBox(h) });
add({ name: 'barrier', answer: 'jump', hurt: (h) => groundBox(h) });
/** A vendor's line of football shirts at head height, long enough that a tap on Duck is not enough: hold it. */
add({ name: 'shirt-line', answer: 'duck', hurt: (h) => overhead(h, 2, 14) });
/** A football rolling down the pavement, faster than the dog. */
add({ name: 'bola', answer: 'jump', ...comesCloser(CITY.ballSpeed), hurt: (h) => groundBox(h, 1) });

import { VIEW } from '../config';

export interface FrameLayout {
  mode: 'stack' | 'wide';
  /** CSS pixels per design pixel. The design canvas is 1080 wide. */
  u: number;
  /** Side of the square play view, in CSS pixels. */
  view: number;
  /** Not enough height for the debossed mark under the buttons. */
  compact: boolean;
}

/** Design heights, in design pixels. See src/styles/frame.css. */
const STACK_MIN_HEIGHT = 1660; // HUD, view, sys buttons and the shortest action buttons
const STACK_FULL_HEIGHT = 1900; // the same, with room for the mark
const WIDE_HEIGHT = 1350; // HUD row, view, slim button row
const SNAP_TOLERANCE = 0.88;

/**
 * Works out the frame for a window. Pure, so tests cover it.
 *
 * - Upright phones and narrow windows stack HUD, view and buttons, and the view spans the width.
 * - Wide windows (desktop) get a larger view inside wider leather borders, the HUD in one
 *   row above and a slim button row below.
 * - On a wide window the view snaps to a whole number of screen pixels per game pixel when
 *   that costs little size. Otherwise smooth pixel art scaling takes care of it.
 */
export function computeLayout(width: number, height: number, dpr: number, safeTop = 0, safeBottom = 0): FrameLayout {
  const h = Math.max(1, height - safeTop - safeBottom);
  const wide = width >= h * 1.25;
  if (!wide) {
    const u = Math.min(width / 1080, h / STACK_MIN_HEIGHT);
    return { mode: 'stack', u, view: 960 * u, compact: h / u < STACK_FULL_HEIGHT };
  }
  let u = h / WIDE_HEIGHT;
  const ideal = 960 * u;
  const snapped = (Math.floor((ideal * dpr) / VIEW) * VIEW) / dpr;
  let view = ideal;
  if (snapped >= ideal * SNAP_TOLERANCE) {
    view = snapped;
    u = view / 960;
  }
  return { mode: 'wide', u, view, compact: false };
}

/** A phone lying on its side: wide, short and touch-first. */
export function isSidewaysPhone(width: number, height: number, coarsePointer: boolean): boolean {
  return coarsePointer && width > height && height < 520;
}

import type { Piece } from '../game/stretch';

/**
 * The two stretches of the helicopter fight. The helicopter keeps ahead and does nothing
 * while he crosses one. Round 2 plays the first, round 3 the second.
 *
 * Rua em obras: a street under repair, all on the ground. Every answer of act 1 in a row:
 * a hop, a held jump, a held slide, a sprint and a jump, a slide straight after landing.
 */
const OBRAS: Piece = {
  name: 'obras',
  length: 900,
  perches: [],
  hazards: [
    ['cone', 70],
    ['barrier', 170],
    ['shirt-line', 290],
    ['vendor-table', 480],
    ['sign-board', 610],
    ['caramelo', 800],
  ],
  scenery: [
    ['obras-sign', 28],
    ['sprint-sign', 420, 44],
  ],
  way: '56:jump 152:jump 265:duck 355:up 380:sprint 459:jump 574:run 577:duck 642:up 690:jump',
};

/**
 * Feira livre: the street market. The counters under the stalls cannot be jumped, so the
 * way is over the canvas roofs: up on the first, across to the second, up again to the two
 * tall stalls, and down over the last roof and the newsstand. Under the tall stalls the
 * street is clear: whoever falls there has a moment to get back up before the last counters.
 */
const FEIRA: Piece = {
  name: 'feira',
  length: 1010,
  perches: [
    ['awning', 110],
    ['awning', 278],
    ['barraca-alta', 434],
    ['barraca-alta', 562],
    ['awning', 690],
    ['banca', 852],
  ],
  hazards: [
    ['vendor-table', 114],
    ['vendor-table', 178],
    ['vendor-table', 242],
    ['vendor-table', 306],
    ['vendor-table', 370],
    ['vendor-table', 664],
    ['vendor-table', 728],
  ],
  scenery: [['feira-sign', 40]],
  way: '62:jump 212:jump 378:jump 494:jump 615:jump 786:jump',
};

/** In the order the fight plays them. */
export const STREET_STRETCHES: readonly Piece[] = [OBRAS, FEIRA];

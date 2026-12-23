import { type TrailPiece, writePiece } from '../game/trailPiece';
import type { Trail } from '../game/trailPlan';

/** How wide the small things of the water are (src/game/beachSizes.json). */
const W = { bodyboard: 22, 'bodyboard-aqua': 22, isopor: 18, colchao: 38 } as const;

/** He comes down on the far end of something small, as in 4-2: the next press has to be there with him. */
const far = (T: Trail, name: keyof typeof W): Trail => T.land(name, W[name] + 2);

/** Things side by side on the sand, as in 4-1: one obstacle nearly as long as the jump that clears it. */
function row(T: Trail, dx: number, press: 'hop' | 'jump', before: number, ...things: Array<[string, number]>): Trail {
  for (const [name, off] of things) T.hazard(name, dx + off);
  return T[press](dx - before).touch();
}

/** A hole as long as a hop at a sprint. */
const hole = (T: Trail, dx: number): Trail => T.pit(dx, 56).more(4000).hop(dx - 4).touch();

/**
 * The stretches of the final fight, written as the way through them: one to a phase, and three
 * short ones for whenever obstacles come again.
 * Nothing of the boss is in a stretch: the machine drives off and waits beyond it. They are
 * written like the two phases before the fight: rows on the sand, far ends on the water.
 * `node tools/levels/build-4-3.mjs` prints how early and how late each press works.
 *
 * Canteiro de obras: the building site he has staked out, on dry sand. A lounger with a chair
 * against it, a stack with a chair, and at a sprint two holes, the bar's table with a chair
 * and two castles side by side.
 */
const canteiro = (): TrailPiece =>
  writePiece(
    'canteiro',
    (T) => {
      T.more(2000).scenery('placa-obras', 90).run(210).mark();
      row(T, 26, 'jump', 13, ['lounger', 0], ['chair', 34]).run(78);
      row(T, 40, 'jump', 28, ['stack-red', 0], ['chair', 14]).run(70);
      T.sprint().run(60);
      hole(T, 16).run(50);
      hole(T, 16).run(70);
      row(T, 50, 'jump', 33, ['table-yellow', 0], ['chair', 46]).run(110);
      row(T, 40, 'hop', 16, ['castle', 0], ['castle', 14]).run(70);
      hole(T, 16).run(90).ease().run(90);
    },
    0,
  );

/**
 * A vala: the trench his machine has dug, and the tide in it, at a sprint. A cooler, a board,
 * a cooler and a board, the canoe, a mattress that will not wait, a parasol, a board and the jetty.
 */
const vala = (): TrailPiece =>
  writePiece(
    'vala',
    (T) => {
      T.more(400).run(190).mark();
      T.sprint().run(40).bank(4).jump().land('isopor').hop(1);
      far(T, 'bodyboard').hop(1);
      far(T, 'isopor').hop(1);
      far(T, 'bodyboard-aqua').jump(1);
      T.land('canoa', 12).run(30).jump();
      far(T, 'colchao').jump(1);
      T.land('parasol-orange');
      far(T, 'bodyboard').hop(1);
      T.land('deck-64', 10).run(30).jump();
      T.shore(600, 14).ease().run(90);
    },
    0,
  );

/**
 * Vila dos quiosques: the kiosks, over their roofs at a sprint, on dry sand: a fall from a roof
 * is a scratch among the bar's tables and not a fall back to the checkpoint. Crates up to the
 * first stall, a parasol in each gap, the bar with a gull over it, and down by a cooler.
 */
const vila = (): TrailPiece =>
  writePiece(
    'vila',
    (T) => {
      T.more(4000).run(190).mark();
      T.hop().land('crates-1', 10).hop(2).land('crates-2', 10).jump(2).land('barraca-acai', 12);
      T.hazard('table-red', 24);
      T.sprint().run(20).hop().land('parasol-orange').land('kiosk-bar', 16);
      T.hazard('gaivota', 40, 44).duck(10).rise(70).run(4);
      T.jump().land('parasol-aqua').run(36).land('barraca-milho', 20);
      T.hazard('table-yellow', -30);
      T.run(10).hop().land('isopor', 8).hop(2).touch().run(24);
      row(T, 44, 'jump', 33, ['table-red', 0], ['chair', 46]).run(90).ease().run(90);
    },
    0,
  );

/**
 * The short ones, all on dry sand, for the obstacles a missed opening brings: like the
 * building site, and shorter. The stretches of the rounds are never laid for a miss.
 *
 * Cadeiras, at a run: a lounger with a chair against it, a chair, a stack with a chair.
 */
const cadeiras = (): TrailPiece =>
  writePiece(
    'cadeiras',
    (T) => {
      T.more(2000).run(190).mark();
      row(T, 26, 'jump', 13, ['lounger', 0], ['chair', 34]).run(78);
      row(T, 30, 'hop', 8, ['chair-blue', 0]).run(50);
      row(T, 40, 'jump', 28, ['stack-red', 0], ['chair', 14]).run(90);
    },
    0,
  );

/** Castelos, at a sprint: two castles side by side, a hole, the bar's table with a chair, two loungers. */
const castelos = (): TrailPiece =>
  writePiece(
    'castelos',
    (T) => {
      T.more(2000).run(190).mark();
      T.sprint().run(60);
      row(T, 30, 'hop', 16, ['castle', 0], ['castle', 14]).run(64);
      hole(T, 24).run(60);
      row(T, 44, 'jump', 33, ['table-yellow', 0], ['chair', 46]).run(110);
      row(T, 34, 'jump', 22, ['lounger', 0], ['lounger', 34]).run(100).ease().run(90);
    },
    0,
  );

/** Varal, at a run: a line of cangas with a chair after it, a big castle with a small one, another line. */
const varal = (): TrailPiece =>
  writePiece(
    'varal',
    (T) => {
      T.more(2000).run(190).mark();
      T.hazard('varal', 30).duck(14).rise(104).hazard('chair-blue', 26).hop(12).touch().run(50);
      row(T, 26, 'jump', 17, ['castle-big', 0], ['castle', 28]).run(78);
      T.hazard('varal', 30).duck(14).rise(104).run(90);
    },
    0,
  );

let built: readonly TrailPiece[] | undefined;

/**
 * The first three in the order the fight plays them, one to a phase; then the short ones.
 * Written the first time they are asked for.
 */
export function beachStretches(): readonly TrailPiece[] {
  built ??= [canteiro(), vala(), vila(), cadeiras(), castelos(), varal()];
  return built;
}

/** How many of them belong to a phase: the rest are the short ones. */
export const PHASE_STRETCHES = 3;

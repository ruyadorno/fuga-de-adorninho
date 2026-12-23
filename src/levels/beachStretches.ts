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
 * The three stretches of the final fight, one to a phase, written as the way through them.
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
 * Vila dos quiosques: the kiosks with their feet in the water, over the roofs at a sprint. A
 * tube up to the first stall, a cooler and a board in each gap, the bar with a gull over it,
 * and a dive on to the last parasol that throws him back to the sand.
 */
const vila = (): TrailPiece =>
  writePiece(
    'vila',
    (T) => {
      T.more(400).run(190).mark();
      T.sprint().run(40).bank().jump().land('boia', 18).land('barraca-acai', 12).run(20).hop();
      T.land('isopor').hop(1);
      far(T, 'bodyboard').jump(1);
      T.land('kiosk-bar', 16);
      T.hazard('gaivota', 40, 44).duck(10).rise(70).run(4).hop();
      far(T, 'bodyboard-aqua').hop(1);
      far(T, 'isopor').jump(1);
      T.land('barraca-milho', 20).run(14).jump().run(40).duck().land('parasol-yellow').rise(10);
      T.shore(600, 14).ease().run(90);
    },
    0,
  );

let built: readonly TrailPiece[] | undefined;

/** In the order the fight plays them. Written the first time they are asked for. */
export function beachStretches(): readonly TrailPiece[] {
  built ??= [canteiro(), vala(), vila()];
  return built;
}

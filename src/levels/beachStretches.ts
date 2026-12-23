import { type TrailPiece, writePiece } from '../game/trailPiece';

/**
 * The three stretches of the final fight, one to a phase, written as the way through them.
 * Nothing of the boss is in a stretch: the machine drives off and waits beyond it.
 * `node tools/levels/build-4-3.mjs` prints how early and how late each press works.
 *
 * Canteiro de obras: the building site he has staked out. Holes, piled chairs, crates up to
 * the coconut kiosk's roof, a gull over it, and the bar's table at a sprint.
 */
const canteiro = (): TrailPiece =>
  writePiece(
    'canteiro',
    (T) => {
      T.more(400).scenery('placa-obras', 90).run(210).mark();
      T.scenery('heap', 16).pit(36, 30).more(1600).hop(28).run(70);
      T.hazard('stack-red', 44).jump(14).run(70);
      T.scenery('heap', 16).pit(36, 30).more(1600).hop(28).run(60);
      T.hop().land('crates-1', 10).hop(2).land('crates-2', 10).jump(2).land('kiosk-bar', 12);
      T.hazard('gaivota', 36, 44).duck(16).rise(56).run(8).jump().run(120);
      T.sprint().run(40).hazard('table-yellow', 60).jump(22).run(130).ease().run(90);
    },
    0,
  );

/**
 * A vala: the trench his machine has dug, and the tide in it. A board, the canoe, a mattress
 * that will not wait, a parasol and the jetty.
 */
const vala = (): TrailPiece =>
  writePiece(
    'vala',
    (T) => {
      T.more(400).run(230).mark();
      T.bank().jump().land('bodyboard', 8).hop(3).land('canoa', 12).jump(30).land('colchao', 10).jump(6);
      T.land('parasol-orange').land('bodyboard-aqua', 8).jump(2).land('deck-96', 10).run(56).jump();
      T.shore(600, 14).run(90);
    },
    0,
  );

/**
 * Vila dos quiosques: over the roofs at a sprint. Crates, a stall, a parasol in each gap, the
 * bar with a gull over it, and a dive on to the last parasol that throws him back to the sand.
 */
const vila = (): TrailPiece =>
  writePiece(
    'vila',
    (T) => {
      T.more(2600).run(230).mark();
      T.hop().land('crates-1', 10).hop(2).land('crates-2', 10).jump(2).land('barraca-acai', 12);
      T.sprint().run(20).hop().land('parasol-pink').land('kiosk-bar', 16);
      T.hazard('gaivota', 40, 44).duck(10).rise(70).run(4).jump().land('parasol-red').land('barraca-milho', 20);
      T.run(14).jump().run(40).duck().land('parasol-yellow').rise(10).run(200).ease().run(90);
    },
    0,
  );

let built: readonly TrailPiece[] | undefined;

/** In the order the fight plays them. Written the first time they are asked for. */
export function beachStretches(): readonly TrailPiece[] {
  built ??= [canteiro(), vala(), vila()];
  return built;
}

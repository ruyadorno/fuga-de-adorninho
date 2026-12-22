import { type TrailPiece, writePiece } from '../game/trailPiece';

/**
 * The two stretches of the jaguar fight, written as the way through them. She keeps out of
 * the first and runs at his heels through the second. Round 2 plays the first, round 3 the
 * second. `node tools/levels/build-3-3.mjs` prints how early and how late each press works.
 *
 * Travessia: the trail runs into the river. Taps on small lily pads, a held jump to a log,
 * up three stumps, a dive back down to a log, and a caiman that will not wait.
 */
const travessia = (): TrailPiece =>
  writePiece(
    'travessia',
    (T) => {
      T.more(400).run(230).mark();
      T.bank().hop().land('regia-p').hop(4).land('regia-p').jump(4).land('tora', 12).jump(22).land('regia', 10).hop(8);
      T.land('toco', 8, 20).hop(2).land('toco', 8, 36).hop(2).land('toco', 8, 52).jump(2).run(40).duck().land('tora', 10).rise(4);
      T.jump(18).land('caiman', 12).jump(16).land('regia-p').hop(4);
      T.shore(600, 12).run(90);
    },
    0,
  );

/**
 * Perseguição: she runs him down along the trail, and only a sprint keeps him ahead of her.
 * Roots and a coiled snake to hop at a sprint, and a hanging snake to slide under.
 */
const perseguicao = (): TrailPiece =>
  writePiece(
    'perseguicao',
    (T) => {
      T.more(1400).scenery('placa-corra', 70).run(110).sprint().run(120);
      for (let i = 0; i < 3; i++) T.hazard('root', 30).hop(14).run(84);
      T.hazard('jararaca', 34).hop(16).run(110);
      T.hazard('cobra-cipo', 40).duck(14).rise(50).run(70);
      for (let i = 0; i < 2; i++) T.hazard('root', 30).hop(14).run(84);
      T.hazard('root', 30).hop(14).run(60).hazard('root', 30).hop(14).run(120).ease().run(60);
    },
    0,
  );

let built: readonly TrailPiece[] | undefined;

/** In the order the fight plays them. Written the first time they are asked for. */
export function forestStretches(): readonly TrailPiece[] {
  built ??= [travessia(), perseguicao()];
  return built;
}

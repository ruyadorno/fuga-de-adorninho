import { type Landing, type RoadPiece, RoadWriter } from '../game/roadPiece';

/**
 * The two stretches of the lorry fight. The lorry pulls away out of sight and does nothing
 * while he crosses one. Round 2 plays the first, round 3 the second.
 *
 * Each is written as the way through it: a vehicle stands where the jump before it comes
 * down. `node tools/levels/build-2-3.mjs` prints every landing and how tight every press is.
 */
export interface Written {
  piece: RoadPiece;
  landings: Landing[];
}

/**
 * Trânsito: ordinary traffic where the coaches were. Roofs at every height, and nothing on
 * them: down on to a car and a Kombi, up on to a lorry and down its cab and bonnet, three
 * more cars, and up on to the coaches again.
 */
function transito(): Written {
  const w = new RoadWriter('transito');
  w.close('suv', 'silver', 6).edge(4).hop().down();
  w.edge(6).jump().onto('kombi', 'green', 8);
  w.edge(6).jump().onto('lorry', 'saudade', 14);
  w.off().off();
  w.edge(3).jump().onto('hatch', 'blue', 8);
  w.edge(6).jump().onto('square', 'green', 8);
  w.edge(6).jump().onto('fusca', 'cream', 8);
  return { piece: w.edge(6).jump().end(20), landings: w.landings };
}

/**
 * Pedágio: the queue at a toll plaza, bumper to bumper. Along a lorry and down it, a hatch,
 * a Kombi, and up on to a coach. The canopy of the plaza is as low as a footbridge: touching
 * the Kombi brings its warning, and it goes over him on the coach, where only a slide fits.
 * Two more cars, and the coaches again.
 */
function pedagio(): Written {
  const w = new RoadWriter('pedagio');
  w.close('lorry', 'pe-na-estrada', 6).edge(6).jump().down();
  w.off().off();
  w.close('hatch', 'red').edge(3).hop().down();
  w.close('kombi', 'red').edge(5).jump().down().canopy();
  w.close('coach', 'expresso').edge(5).jump().down();
  w.run(20).duck().run(50).up();
  w.close('suv+box', 'white').edge(6).hop().down();
  w.edge(4).jump().onto('fusca', 'blue', 8);
  return { piece: w.edge(6).jump().end(20), landings: w.landings };
}

let written: Written[] | undefined;

/** In the order the fight plays them. Written once: every fight lays the same two. */
export function roadStretches(): readonly Written[] {
  written ??= [transito(), pedagio()];
  return written;
}

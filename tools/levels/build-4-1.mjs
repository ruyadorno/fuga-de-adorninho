// Scenario 4, Phase 1: Praia lotada. Midday on a crowded beach, all of it on dry sand. He has
// arrived, so it starts easier than the forest ended, and it ends at a sprint. The challenge is
// rhythm through a crowd, as on the street of act 1, with a second floor over the kiosks.
//
//   node tools/levels/build-4-1.mjs
//
// Writes public/assets/levels/4-1.json, a Tiled map. It is written as it is played
// (src/game/trailPlan.ts): each thing is put where the move before it lands, and the lines
// printed say how early or late each press still works. No press may have less than 150 ms.
// A checkpoint stands after every second stretch.
import { LOW, writeTrail } from './jungle.mjs';

await writeTrail('4-1', (T) => {
  const at = (what) => process.env.TRAIL_AT && console.log(what, Math.round(T.x), Math.round(T.up));

  // 1. Chegada: the sign, open sand, chairs and small castles, the first hole.
  T.scenery('placa-praia', 30).more(1200).run(90).mark();
  T.hazard('chair', 34).hop(22).run(90);
  T.hazard('castle', 34).scenery('bucket', 66).hop(22).run(80);
  T.hazard('chair-blue', 34).hop(22).run(60);
  T.hazard('chair-green', 34).hop(22).run(100).bread(26);
  T.hazard('castle-big', 40).jump(20).run(110);
  T.scenery('heap', 16).pit(36, 30).more(9000).hop(28).run(120).bread(26);
  at('1 done');

  // 2. Guarda-sóis: one parasol alone, then three in a row over more tables than a jump clears.
  // The middle one, dived on, throws him to the first flower.
  T.run(40).mark();
  T.scenery('placa-aluga', 10).run(70).jump().land('parasol-red').run(130).bread(22);
  at('2 alone');
  T.run(60);
  const tables = T.x + 46;
  T.jump().land('parasol-yellow').run(30).duck().land('parasol-aqua').rise(12).run(44);
  at('2 flower');
  T.prize('hibiscus', -22).land('parasol-orange').run(130).bread(22);
  for (let x = tables, n = 0; x < T.x - 110; x += 52, n++) T.hazard(n % 2 ? 'table-yellow' : 'table-red', x - T.x);
  at('2 done');
  T.run(40).checkpoint();

  // 3. Criançada: holes with their heaps, big castles, the ball, and Caramelo out for a walk.
  T.run(40).mark();
  T.scenery('heap', 16).pit(36, 30).more(9000).hop(28).run(100);
  T.hazard('castle-big', 40).jump(20).run(110);
  T.hazard('bola', 250).run(130).hop().run(70).bread(26);
  T.scenery('heap', 16).pit(36, 30).more(9000).hop(28).run(60);
  T.hazard('caramelo', 250).run(133).jump().run(110);
  T.hazard('chair', 34).hop(22).run(56).hazard('chair-blue', 34).hop(22).run(70);
  T.hazard('castle', 34).scenery('bucket', 66).hop(22).run(70);
  T.hazard('castle-big', 40).jump(20).run(110).bread(26);
  at('3 done');

  // 4. Vila dos quiosques: crates for stairs, the coconut kiosk's thatch, over the surfboards to
  // the restaurant's terrace, up to its thatch for the second flower, a parasol, the bar's roof.
  // The sand below can be run too: the bars' tables stand on it.
  T.run(50).mark();
  T.hop().land('crates-1', 10).hop(2).land('crates-2', 10).jump(2).land('kiosk-coco', 12).bread(22);
  T.hazard('table-red', -10);
  T.run(34).hazard('boards', 26).jump().land('restaurante', 14).bread(22);
  T.run(40).jump().run(74).prize('hibiscus').bread(22);
  at('4 thatch');
  T.jump(4).land('parasol-pink').land('kiosk-bar', 16).hazard('table-yellow', 10).run(70).jump().run(150).bread(26);
  at('4 done');
  T.run(40).checkpoint();

  // 5. Varal e picolé: slide, jump, slide. Then a crab's burrow, and a palm with a loose coconut.
  T.run(60).mark();
  T.hazard('varal', 30).duck(14).rise(112).run(20);
  T.hazard('cart', 250).run(185).jump().run(100);
  T.hazard('varal', 30).duck(14).rise(112).run(40).bread(26);
  T.hazard('crab', 250).run(215).hop().run(70);
  T.hazard('coco', 250).run(120).sprint().run(150).ease().run(60).bread(26);
  T.hazard('chair-green', 34).hop(22).run(56).hazard('castle', 34).hop(22).run(70);
  at('5 done');

  // 6. Posto 4: loungers under parasols, and the lifeguard's tower with the third flower. A dive
  // on to the second parasol throws him as far as the tower; a plain bounce at a run falls short.
  T.run(40).mark();
  T.hazard('lounger', 40).jump(22).run(110);
  const loungers = T.x + 40;
  T.jump().land('parasol-red').run(30).duck().land('parasol-yellow').rise(12).land('posto', 7).run(10).prize('hibiscus').bread(22);
  for (let x = loungers; x < T.x - 60; x += 56) T.hazard('lounger', x - T.x);
  T.run(8).jump().run(150).bread(26);
  at('6 done');
  T.run(40).checkpoint();

  // 7. Vila, segunda parte: a long run on the first floor. A parasol stands in every gap between
  // the stalls, and a gull hangs over two of the roofs.
  T.run(60).mark();
  T.hop().land('crates-1', 10).hop(2).land('crates-2', 10).jump(2).land('barraca-acai', 12).bread(22);
  T.run(20).hop().land('parasol-orange').land('kiosk-bar', 16);
  T.hazard('gaivota', 36, LOW).duck(16).rise(56).run(8).bread(22);
  T.jump().land('parasol-aqua').run(36).prize('life').land('barraca-milho', 14).bread(22);
  T.run(16).hop().land('parasol-pink').land('kiosk-coco', 8);
  T.hazard('gaivota', 28, LOW).duck(12).rise(52).run(4).bread(22);
  T.jump().land('parasol-red').land('barraca-tapioca', 14).run(20).jump().run(150).bread(26);
  at('7 done');

  // 8. Corrida final: the bar's tables one after another at a sprint, the last hole, and a sign.
  T.run(70).mark();
  T.sprint().run(40);
  T.hazard('table-yellow', 60).jump(22).run(130);
  T.hazard('table-red', 60).jump(22).run(130);
  T.hazard('table-yellow', 60).jump(22).run(130).bread(26);
  T.scenery('heap', 20).pit(40, 36).more(2000).hop(20).run(110);
  T.hazard('table-red', 60).jump(22).run(130);
  T.hazard('table-yellow', 60).jump(22).run(130).ease().bread(26);
  T.scenery('placa-mare', 70).run(220);
  at('8 done');
}, new URL('../../public/assets/levels/4-1.json', import.meta.url), { tight: 150 });

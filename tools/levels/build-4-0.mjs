// Scenario 4, the test beach: one of everything the beach has. It is two maps, because the
// beach has two hours: 4-0 is midday, on dry sand and then over the kiosks, and 4-9 is the
// sunset, when the tide is in and the way is over the water. Neither is part of the game:
// `?level=4-0` opens the first, and clearing one starts the other.
//
//   node tools/levels/build-4-0.mjs
//
// Writes public/assets/levels/4-0.json and 4-9.json, Tiled maps. They are written as they are played
// (src/game/trailPlan.ts), like the forest: each thing is put where the move before it lands,
// and the lines printed say how early or late each press still works.
import { LOW, writeTrail } from './jungle.mjs';

await writeTrail('4-0', (T) => {
  // 1. Dry sand: what a hop clears, then what takes a held jump.
  T.scenery('placa-praia', 30).more(1500).run(60).mark();
  T.hazard('chair', 34).hop(22).run(70);
  T.hazard('castle', 34).scenery('bucket', 66).hop(22).run(70);
  T.hazard('castle-big', 40).jump(20).run(100);
  T.hazard('lounger', 40).jump(22).run(100).bread(26);
  T.run(30).checkpoint();

  // 2. A hole a child dug, the dog and the ball of the city, and chairs in a stack.
  T.run(40).mark();
  T.scenery('heap', 16).pit(36, 30).more(5000).hop(28).run(110);
  T.hazard('caramelo', 250).run(143).hop().run(70);
  T.hazard('bola', 250).run(130).hop().run(70);
  T.hazard('stack-red', 44).jump(14).run(100).bread(26);
  T.run(30).checkpoint();

  // 3. The bar's table: a sprint and a jump. The line of cangas: a slide, held. A crab, and a coconut.
  T.run(30).mark();
  T.sprint().run(40).hazard('table-yellow', 60).jump(22).run(130).ease().bread(26);
  T.run(50).hazard('varal', 30).duck(14).rise(112).run(30);
  T.hazard('crab', 250).run(215).hop().run(70);
  T.hazard('coco', 250).run(120).sprint().run(150).ease();
  T.run(60).checkpoint();

  // 4. The second floor: crates for stairs, the coconut kiosk's thatch, over the surfboards to the
  // restaurant's terrace, up to its thatch, a dive on to a parasol for the flower, and the bar's roof.
  T.run(40).mark();
  const at = (what) => process.env.TRAIL_AT && console.log(what, Math.round(T.x), Math.round(T.up));
  T.hop().land('crates-1', 10).hop(2).land('crates-2', 10).jump(2).land('kiosk-coco', 12).bread(22);
  at('on the kiosk');
  T.hazard('table-red', -20).hazard('cart', 330);
  T.run(34).hazard('boards', 26).jump().land('restaurante', 14).bread(22);
  at('on the terrace');
  T.run(40).jump().run(74).bread(22);
  at('on the thatch');
  T.jump(4).run(34).duck().land('parasol-red').rise(12).run(44).prize('hibiscus').land('parasol-yellow').land('kiosk-bar', 16).bread(22);
  at('on the bar');
  T.hazard('gaivota', 36, LOW).duck(16).rise(56).run(8);
  at('past the gull');
  T.jump().land('posto', 10).prize('life').run(26).jump().run(150).bread(26);
  at('down from the tower');
  T.run(20).checkpoint();
  T.run(140);
}, new URL('../../public/assets/levels/4-0.json', import.meta.url), { tight: 140 });

await writeTrail('4-9', (T) => {
  // 1. The evening on dry sand: the bars have piled their chairs, and somebody has lit a fire.
  T.scenery('placa-mare', 200).more(260).run(60).mark();
  T.hazard('stack-white', 44).jump(14).run(110);
  T.hazard('fogueira', 40).jump(15).run(100).bread(26);

  // 2. The tide: the sea has taken the lane, and the way is over what stands in it and floats on it.
  T.run(40).mark();
  T.bank().jump().land('parasol-orange').land('boia').land('parasol-pink').land('bodyboard').hop(3).land('canoa', 12).jump(30).land('colchao', 10).jump(8).land('deck-96', 10).run(60).jump();
  T.shore(300, 14).bread(30).run(60).checkpoint();

  // 3. And again, with the dive: off the jetty on to a parasol for the flower, and a long way home.
  T.run(60).mark();
  T.bank().jump().land('deck-64', 10).run(26).jump().run(40).duck().land('parasol-aqua').rise(12).run(40).prize('hibiscus').land('canoa', 14).jump(34).land('bodyboard-aqua').hop(3).land('boia').land('deck-96', 12).run(64).jump();
  T.shore(420, 14).bread(30);
  T.run(140);
}, new URL('../../public/assets/levels/4-9.json', import.meta.url), { tight: 140, light: 'sunset' });

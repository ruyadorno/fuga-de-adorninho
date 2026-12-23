// Scenario 4, Phase 2: Maré alta. The same beach at sunset with the tide in, and the hardest
// regular phase of the game. The sea has taken most of the lane: the way is over what stands
// in the water and what floats on it, as it was over the rivers of the forest. Little hurts
// (twelve things at most); the water is the challenge.
//
//   node tools/levels/build-4-2.mjs
//
// Writes public/assets/levels/4-2.json, a Tiled map. It is written as it is played
// (src/game/trailPlan.ts): each thing is put where the move before it lands, and the lines
// printed say how early or late each press still works. No press may have less than 120 ms.
// A checkpoint stands after every second stretch.
import { LOW, writeTrail } from './jungle.mjs';

await writeTrail('4-2', (T) => {
  const at = (what) => process.env.TRAIL_AT && console.log(what, Math.round(T.x), Math.round(T.up));

  // 1. Fim de tarde: dry sand. The bars have piled their chairs, and somebody has lit a fire.
  T.more(900).run(90).mark();
  T.hazard('stack-white', 44).jump(14).run(96);
  T.scenery('heap', 16).pit(36, 30).more(900).hop(28).run(70);
  T.hazard('fogueira', 40).jump(15).run(96);
  T.hazard('stack-red', 44).jump(14).run(60).hazard('stack-yellow', 44).jump(14).run(84).bread(26);
  T.scenery('heap', 16).pit(36, 30).more(900).hop(28).run(70);
  at('1 done');

  // 2. A primeira língua: the sign, a narrow tongue of water, a wider one with a bodyboard in it,
  // and a third at a sprint with two boards and an inner tube.
  T.scenery('placa-mare', 20).run(70).mark();
  T.bank(4).jump().shore(130, 8).run(56);
  T.bank().jump().land('bodyboard').hop(3).shore(150, 14).run(60).bread(26);
  T.sprint().run(30).bank().jump().land('bodyboard-aqua', 8).hop(2).land('bodyboard', 8).hop(2).land('boia').shore(420, 14).ease().bread(26);
  at('2 done');
  T.run(50).checkpoint();

  // 3. Guarda-sóis na água: parasols and no sand to miss on. The second, dived on, throws him to
  // the first flower. A board, another parasol, and a mattress that will not wait.
  T.run(70).mark();
  T.bank().jump().land('parasol-orange').run(30).duck().land('parasol-pink').rise(12).run(44).prize('hibiscus', -22).land('parasol-yellow');
  T.land('bodyboard-aqua').jump(3).land('parasol-aqua').land('colchao', 10).jump(6).bread(26);
  at('3 done');

  // 4. Canoas e trapiche, all of it at a sprint: the canoe, a board, a cooler, a mattress, the
  // jetty with a heart beyond its end, a board, the other canoe, a parasol, a board, a tube and
  // the short jetty.
  T.land('canoa', 12).sprint().run(30).jump().land('bodyboard', 8).hop(2).land('isopor', 6).hop(2).land('colchao', 12).jump(4).land('deck-96', 10).bread(26);
  T.run(56).jump().run(56).prize('life').land('bodyboard-aqua', 8).hop(2).land('canoa', 14).run(30).jump().land('parasol-brasil').land('bodyboard', 8).hop(2).land('boia').land('deck-64', 12).ease().run(30).jump();
  T.shore(360, 14).bread(26);
  at('4 done');
  T.run(50).checkpoint();

  // 5. Bar com os pés na água: the kiosks stand in the sea with their lamps on. Their roofs are the
  // only way, up from a tube, a board or a cooler in each gap. A dive on to the tube after the bar
  // finds the second flower.
  T.run(70).mark();
  T.bank().jump().land('boia').land('kiosk-coco', 12).run(40).hop().land('bodyboard', 8).jump(2).land('kiosk-bar', 12);
  T.hazard('gaivota', 36, LOW).duck(16).rise(56).run(8).bread(22);
  T.jump().run(30).duck().land('boia').rise(8).run(40).prize('hibiscus', -10).land('barraca-milho', 40).bread(22);
  at('5 roofs');
  T.run(4).hop().land('isopor', 6).jump(2).land('barraca-tapioca', 12).sprint().run(24).hop().land('bodyboard-aqua', 8).jump(2).land('barraca-acai', 12).bread(22);
  T.run(24).hop().land('bodyboard', 8).jump(2).shore(1500, 16).ease().bread(26);
  at('5 done');

  // 6. Luau: dry sand. Fires, a line of cangas, a stack, Caramelo, and the last two at a sprint.
  T.run(60).mark();
  T.hazard('fogueira', 40).jump(15).run(84);
  T.scenery('heap', 16).pit(36, 30).more(1500).hop(28).run(60);
  T.hazard('varal', 30).duck(14).rise(112).run(30);
  T.hazard('stack-white', 44).jump(14).run(70);
  T.hazard('caramelo', 250).run(133).jump().run(90).bread(26);
  T.scenery('heap', 16).pit(36, 30).more(1500).hop(28).run(60);
  T.sprint().run(40).hazard('fogueira', 60).jump(26).run(130).hazard('stack-red', 60).jump(30).run(130);
  T.scenery('heap', 20).pit(40, 36).more(1200).hop(20).run(100).ease().bread(26);
  at('6 done');
  T.run(40).checkpoint();

  // 7. A travessia: the whole act in one combo. Crates up to the restaurant, its thatch, a dive on
  // to a parasol that throws him to the lifeguard's tower, a sprint off it on to a mattress, a
  // board, a cooler, a board, the canoe, and the sand, where the surveyor's stakes are.
  T.run(60).mark();
  T.hop().land('crates-1', 10).hop(2).land('crates-2', 10).jump(2).land('restaurante', 14).bread(22);
  T.run(40).jump().run(74).bread(22);
  T.bank(44).jump(4).run(34).duck().land('parasol-red').rise(12).land('posto', 7).run(10).prize('hibiscus').bread(22);
  T.sprint().run(8).jump().land('colchao', 12).jump(4).land('bodyboard', 8).hop(2).land('isopor', 6).hop(2).land('bodyboard-aqua', 8).jump(2).land('canoa', 12).run(34).jump().shore(700, 16).ease().bread(26);
  T.scenery('placa-obras', 90).run(240);
  at('7 done');
}, new URL('../../public/assets/levels/4-2.json', import.meta.url), { tight: 120, light: 'sunset' });

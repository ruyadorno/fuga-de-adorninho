// Scenario 4, Phase 2: Maré alta. The same beach at sunset with the tide in, and the hardest
// regular phase of the game. The sea has taken most of the lane: the way is over what stands
// in the water and what floats on it, as it was over the rivers of the forest. Little hurts
// (twelve things at most); the water is the challenge.
//
//   node tools/levels/build-4-2.mjs
//
// Writes public/assets/levels/4-2.json, a Tiled map. It is written as it is played
// (src/game/trailPlan.ts): each thing is put where the move before it lands, and the lines
// printed say how early or late each press still works. No press may have less than 110 ms.
// A checkpoint stands after every second stretch.
import { LOW, writeTrail } from './jungle.mjs';

/** How wide the small things are (src/game/beachSizes.json). */
const W = { bodyboard: 22, 'bodyboard-aqua': 22, isopor: 18, colchao: 38 };

await writeTrail('4-2', (T) => {
  const at = (what) => process.env.TRAIL_AT && console.log(what, Math.round(T.x), Math.round(T.up));
  // The precision of the water: he comes down on the far end of something small, his feet 2 px
  // past its edge, so the next press has to be there with him (about 160 ms at a sprint, 240 at a
  // run; landed on in the middle, the same press has 230). A jump from a run-up on to the middle
  // of a cooler has about 140 at a sprint.
  const far = (name) => T.land(name, W[name] + 2);
  // Things side by side on the sand, as in 4-1 (tools/levels/row-window.mjs).
  const row = (dx, press, before, ...things) => {
    for (const [name, off] of things) T.hazard(name, dx + off);
    return T[press](dx - before);
  };
  /** A hole as long as a hop at a sprint. */
  const hole = (dx) => T.pit(dx, 56).more(9000).hop(dx - 4).touch();

  // 1. Fim de tarde: dry sand. Two rows that take the whole of a jump, two holes at a sprint,
  // and somebody has lit a fire.
  T.more(900).run(90).mark();
  row(26, 'jump', 13, ['lounger', 0], ['chair', 34]).touch().run(78);
  row(24, 'jump', 17, ['castle-big', 0], ['castle', 28]).touch().run(70);
  T.sprint().run(60);
  hole(16).run(50);
  hole(16).run(70);
  T.hazard('fogueira', 60).jump(26).touch().run(90).ease().bread(26);
  at('1 done');

  // 2. A primeira língua: the sign and the first water. A board and a cooler at a run, then
  // four small things at a sprint, each landed on at its far end, and an inner tube to the sand.
  T.scenery('placa-mare', 20).run(70).mark();
  T.bank(4).jump();
  far('bodyboard').hop(1);
  far('isopor').hop(1);
  T.shore(110, 8).run(40);
  T.sprint().run(40).bank(4).jump();
  T.land('isopor').hop(1);
  far('bodyboard').hop(1);
  far('isopor').hop(1);
  far('bodyboard-aqua').jump(1);
  T.land('boia', 18).shore(300, 14).ease().bread(26);
  at('2 done');
  T.run(50).checkpoint();

  // 3. Guarda-sóis na água: parasols and no sand to miss on. The second, dived on, throws him to
  // the first flower. A board, a cooler, another parasol, and a mattress that will not wait.
  T.run(70).mark();
  T.bank().jump().land('parasol-orange').run(30).duck().land('parasol-pink').rise(12).run(44).prize('hibiscus', -22).land('parasol-yellow');
  far('bodyboard-aqua').hop(1);
  far('isopor').jump(1);
  T.land('parasol-aqua');
  far('colchao').jump(1).bread(26);
  at('3 done');

  // 4. Canoas e trapiche, all of it at a sprint: the canoe, a cooler, a board, a mattress, the
  // jetty with a heart beyond its end, a board, a cooler, the other canoe, a parasol, a board, a
  // tube and the short jetty.
  T.land('canoa', 12).sprint().run(30).jump();
  T.land('isopor').hop(1);
  far('bodyboard').hop(1);
  far('colchao').jump(1);
  T.land('deck-64', 10).bread(26);
  T.run(30).jump().run(56).prize('life');
  far('bodyboard-aqua').hop(1);
  far('isopor').hop(1);
  T.land('canoa', 14).run(30).jump().land('parasol-brasil');
  far('bodyboard').hop(1);
  T.land('boia', 18).land('deck-64', 12).ease().run(30).jump();
  T.shore(360, 14).bread(26);
  at('4 done');
  T.run(50).checkpoint();

  // 5. Bar com os pés na água: the kiosks stand in the sea with their lamps on. Their roofs are the
  // only way, and what floats in each gap is crossed at a sprint. A dive on to the tube after the
  // bar finds the second flower.
  T.run(70).mark();
  T.bank().jump().land('boia').land('kiosk-coco', 12).sprint().run(40).hop();
  T.land('isopor').hop(1);
  far('bodyboard').hop(1);
  far('isopor').jump(1);
  T.land('kiosk-bar', 12).ease();
  T.hazard('gaivota', 36, LOW).duck(16).rise(56).run(8).bread(22);
  T.jump().run(30).duck().land('boia').rise(8).run(40).prize('hibiscus', -10).land('barraca-milho', 40).bread(22);
  at('5 roofs');
  T.sprint().run(8).hop();
  far('bodyboard-aqua').hop(1);
  far('isopor').jump(1);
  T.land('barraca-acai', 12).bread(22);
  T.run(24).hop();
  far('bodyboard').hop(1);
  far('bodyboard-aqua').jump(1);
  T.shore(900, 16).ease().bread(26);
  at('5 done');

  // 6. Luau: dry sand. A stack with a chair against it, a line of cangas, Caramelo, and at a sprint
  // a hole, two chairs side by side and another hole.
  T.run(60).mark();
  row(40, 'jump', 28, ['stack-red', 0], ['chair', 14]).touch().run(60);
  T.hazard('varal', 30).duck(14).rise(112).run(30);
  T.hazard('caramelo', 250).run(133).jump().touch().run(60);
  T.sprint().run(60);
  hole(16).run(50);
  row(40, 'hop', 16, ['chair', 0], ['chair-blue', 16]).touch().run(60);
  hole(16).run(80).ease().bread(26);
  at('6 done');
  T.run(40).checkpoint();

  // 7. A travessia: the whole act in one combo. Crates up to the restaurant, its thatch, a dive on
  // to a parasol that throws him to the lifeguard's tower, a sprint off it on to a mattress, a
  // board, a cooler, a board, a cooler, the canoe, and the sand, where the surveyor's stakes are.
  T.run(60).mark();
  T.hop().land('crates-1', 10).hop(2).land('crates-2', 10).jump(2).land('restaurante', 14).bread(22);
  T.run(40).jump().run(74).bread(22);
  T.bank(44).jump(4).run(34).duck().land('parasol-red').rise(12).land('posto', 7).run(10).prize('hibiscus').bread(22);
  T.sprint().run(8).jump();
  far('colchao').jump(1);
  far('bodyboard').hop(1);
  far('isopor').hop(1);
  far('bodyboard-aqua').hop(1);
  far('isopor').jump(1);
  T.land('canoa', 12).run(34).jump().shore(700, 16).ease().bread(26);
  T.scenery('placa-obras', 90).run(240);
  at('7 done');
}, new URL('../../public/assets/levels/4-2.json', import.meta.url), { tight: 110, light: 'sunset' });

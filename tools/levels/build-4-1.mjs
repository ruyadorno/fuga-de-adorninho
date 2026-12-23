// Scenario 4, Phase 1: Praia lotada. Midday on a crowded beach. He has arrived, and the beach is
// full: there is hardly a free patch of sand to come down on. It is a step up from the forest:
// presses close together, half of it at a sprint, and places to land that are a few pixels long.
// On dry sand a miss is a scratch and he runs on, so in the middle the tide is in for two
// stretches (5 and 6): there a miss is a fall, as it will be for most of the next phase. Behind
// that water the view shows a deserted beach (src/game/quiet.ts).
//
//   node tools/levels/build-4-1.mjs
//
// Writes public/assets/levels/4-1.json, a Tiled map. It is written as it is played
// (src/game/trailPlan.ts): each thing is put where the move before it lands, and the lines
// printed say how early or late each press still works. No press may have less than 110 ms.
// A checkpoint stands after every second stretch.
import { LOW, writeTrail } from './jungle.mjs';

/** How wide the small things are (src/game/beachSizes.json). */
const W = { bodyboard: 22, 'bodyboard-aqua': 22, isopor: 18, colchao: 38 };

await writeTrail('4-1', (T) => {
  const at = (what) => process.env.TRAIL_AT && console.log(what, Math.round(T.x), Math.round(T.up));
  // Things standing side by side are one obstacle as long as the jump that clears it, less a
  // few pixels: that is where the precision comes from. `things` are names with how far each
  // stands from the left edge of the row, which is `dx` ahead of him; the press comes `before`
  // pixels before that edge. Measured with nothing else about (ms a press has):
  //   at a run     jump  lounger + chair@34 135, castle-big + castle@28 135, castle-big + chair@30 135,
  //                      chair + castle-big@12 146, lounger + chair@30 177, stack + chair@14 219
  //                hop   chair 156, castle 167
  //   at a sprint  hop   chair + chair@16 112, chair + castle@16 112, castle + castle@14 145
  //                jump  lounger + lounger@38 158, table + chair@46 184, lounger + lounger@34 184
  const row = (dx, press, before, ...things) => {
    for (const [name, off] of things) T.hazard(name, dx + off);
    return T[press](dx - before);
  };
  // The precision of the water, as in 4-2: he comes down on the far end of something small, his
  // feet 2 px past its edge, so the next press has to be there with him (about 240 ms at a run,
  // 160 at a sprint).
  const far = (name, past = 2) => T.land(name, W[name] + past);
  const R = {
    loungerChair: (dx) => row(dx, 'jump', 13, ['lounger', 0], ['chair', 34]).run(78),
    bigCastle: (dx) => row(dx, 'jump', 17, ['castle-big', 0], ['castle', 28]).run(78),
    bigChair: (dx) => row(dx, 'jump', 17, ['castle-big', 0], ['chair-blue', 30]).run(78),
    chairBig: (dx) => row(dx, 'jump', 11, ['chair-green', 0], ['castle-big', 12]).run(78),
    loungerChairEasy: (dx) => row(dx, 'jump', 15, ['lounger', 0], ['chair', 30]).run(78),
    stackChair: (dx) => row(dx, 'jump', 28, ['stack-red', 0], ['chair', 14]).run(78),
    chair: (dx, name = 'chair') => row(dx, 'hop', 8, [name, 0]).run(42),
  };
  const S = {
    chairs: (dx) => row(dx, 'hop', 16, ['chair', 0], ['chair-blue', 16]).run(64),
    chairCastle: (dx) => row(dx, 'hop', 16, ['chair-green', 0], ['castle', 16]).run(64),
    castles: (dx) => row(dx, 'hop', 16, ['castle', 0], ['castle', 14]).run(64),
    loungers: (dx) => row(dx, 'jump', 20, ['lounger', 0], ['lounger', 38]).run(120),
    loungersEasy: (dx) => row(dx, 'jump', 22, ['lounger', 0], ['lounger', 34]).run(120),
    tableChair: (dx, name = 'table-red') => row(dx, 'jump', 33, [name, 0], ['chair', 46]).run(120),
    // A hole as long as a hop at a sprint.
    hole: (dx) => T.pit(dx, 56).more(9000).hop(dx - 4).run(64),
  };

  // 1. Chegada: the sign, and a beach with no room on it. A chair, a castle and a chair a hop
  // apart, then things side by side that take the whole of a jump.
  T.scenery('placa-praia', 30).more(1200).run(90).mark();
  R.chair(30);
  R.chair(28, 'castle');
  R.chair(28, 'chair-blue').run(20).bread(26);
  T.hazard('castle-big', 40).jump(20).run(78);
  R.loungerChairEasy(26).bread(26);
  T.scenery('heap', 16).pit(30, 30).more(9000).hop(22).run(42);
  R.chairBig(24);
  R.loungerChair(24).run(10).bread(26);
  at('1 done');

  // 2. Guarda-sóis: a parasol throws him over a castle into the one free patch of sand before a
  // chair. Then three in a row over more tables than a jump clears: the middle one, dived on,
  // throws him to the first flower, and the last sets him down in front of a castle and a chair.
  T.run(20).mark();
  T.scenery('placa-aluga', 10).run(40).jump().land('parasol-red').hazard('castle-big', 34).touch();
  R.chair(20).bread(22);
  at('2 alone');
  T.run(8);
  const tables = T.x + 46;
  T.jump().land('parasol-yellow').run(30).duck().land('parasol-aqua').rise(12).run(44);
  T.prize('hibiscus', -22).land('parasol-orange').touch();
  for (let x = tables, n = 0; x < T.x - 70; x += 52, n++) T.hazard(n % 2 ? 'table-yellow' : 'table-red', x - T.x);
  R.bigChair(26).bread(22);
  at('2 done');
  T.run(30).checkpoint();

  // 3. Criançada, at a sprint: castles, chairs, holes and loungers, each the length of a hop or
  // of a jump, and the ball and Caramelo coming the other way.
  T.run(30).mark();
  T.sprint().run(50);
  S.castles(30);
  S.hole(24);
  S.chairCastle(28);
  S.loungersEasy(34).bread(26);
  T.hazard('bola', 250).run(142).hop().run(64);
  S.chairs(28);
  S.hole(24);
  S.loungers(34).bread(26);
  T.hazard('caramelo', 250).run(96).jump().run(120);
  S.castles(28);
  S.tableChair(44);
  S.hole(24);
  S.chairs(28).ease().run(20).bread(26);
  at('3 done');

  // 4. Vila dos quiosques: crates for stairs, the coconut kiosk's thatch, over the surfboards to
  // the restaurant's terrace, up to its thatch for the second flower, a parasol, the bar's roof
  // with a gull over it, and down between two of the bar's tables.
  T.run(30).mark();
  T.hop().land('crates-1', 10).hop(2).land('crates-2', 10).jump(2).land('kiosk-coco', 12).bread(22);
  T.hazard('table-red', -10);
  T.run(34).hazard('boards', 26).jump().land('restaurante', 14).bread(22);
  T.run(40).jump().run(74).prize('hibiscus').bread(22);
  at('4 thatch');
  T.jump(4).land('parasol-pink').land('kiosk-bar', 12);
  T.hazard('gaivota', 36, LOW).duck(16).rise(56).run(6).jump().touch();
  T.hazard('table-yellow', -68).hazard('table-red', 36).bread(26);
  T.sprint().jump(6).run(124).ease().bread(26);
  at('4 done');
  T.run(30).checkpoint();

  // 5. A maré, primeira parte: the sea has come up the beach and taken the lane, and from here a
  // miss is a fall and not a scratch. At a run: a board and a cooler landed on at their far ends,
  // a parasol, and from its bounce a dive on to a tube, which is the only way up to the roof of
  // the kiosk that stands in the water. Off the roof on to a parasol, a mattress that will not
  // wait, the canoe, and an island.
  T.run(70).mark();
  T.bank(4).jump();
  far('bodyboard', 4).hop(1);
  far('isopor', 4).jump(1);
  T.land('parasol-red').run(30).duck().land('boia').rise(8).run(40).land('kiosk-coco', 30).bread(22);
  T.run(20).jump();
  far('bodyboard-aqua', 4).jump(1);
  T.land('parasol-yellow');
  far('colchao', 4).jump(1);
  T.land('canoa', 12).run(30).jump();
  far('isopor', 4).hop(1);
  T.shore(190, 10).bread(26);
  at('5 done');

  // 6. A maré, segunda parte, at a sprint, as the whole of the next phase is: a cooler, a board
  // and a cooler, a parasol, a mattress, the jetty, a tube off its end, a board, a cooler and
  // the sand.
  T.run(50).mark();
  T.sprint().run(50).bank(4).jump();
  T.land('isopor').hop(1);
  far('bodyboard-aqua').hop(1);
  far('isopor').jump(1);
  T.land('parasol-orange');
  far('colchao').jump(1);
  T.land('deck-64', 10).run(30).jump();
  T.land('boia', 18);
  far('bodyboard').hop(1);
  far('isopor').jump(1);
  T.shore(300, 14).more(9000).ease().bread(26);
  at('6 done');
  T.run(50).checkpoint();

  // 7. Varal e picolé: slide, jump, slide, with a chair to hop on the way out of each line of
  // cangas. A castle and a chair, a crab's burrow, a palm with a loose coconut and loungers
  // under it, and a stack of chairs before the last line.
  T.run(40).mark();
  T.hazard('varal', 30).duck(14).rise(104).hazard('chair-blue', 26).hop(12).run(50);
  T.hazard('cart', 250).run(180).jump().run(84);
  T.hazard('varal', 30).duck(14).rise(104).hazard('castle', 26).hop(12).run(50).bread(26);
  R.bigCastle(26);
  T.hazard('crab', 250).run(215).hop().run(50);
  T.hazard('coco', 250).run(100).sprint().run(160);
  S.loungers(34).ease().run(10).bread(26);
  R.stackChair(40);
  T.hazard('varal', 30).duck(14).rise(104).run(30).bread(26);
  at('7 done');

  // 8. Posto 4: loungers under parasols, and the lifeguard's tower with the third flower. A dive
  // on to the second parasol throws him as far as the tower; a plain bounce at a run falls short.
  // Off the tower on to a parasol, a cooler and the sand between a chair and a castle.
  T.run(30).mark();
  R.loungerChair(30);
  const loungers = T.x + 40;
  T.jump(4).land('parasol-red').run(30).duck().land('parasol-yellow').rise(12).land('posto', 7).run(10).prize('hibiscus').bread(22);
  for (let x = loungers; x < T.x - 60; x += 56) T.hazard('lounger', x - T.x);
  T.run(8).jump().land('parasol-brasil').land('isopor', 8).hop(2).touch().bread(22);
  T.hazard('chair', -26).hazard('castle-big', 30).jump(10).run(78);
  R.chairBig(24).run(10).bread(26);
  at('8 done');
  T.run(30).checkpoint();

  // 9. Vila, segunda parte, at a sprint: up the crates and along the first floor, a parasol in
  // every gap between the stalls, a gull over the bar, and down by a cooler.
  T.run(40).mark();
  T.hop().land('crates-1', 10).hop(2).land('crates-2', 10).jump(2).land('barraca-acai', 12).bread(22);
  T.sprint().run(20).hop().land('parasol-orange').land('kiosk-bar', 16);
  T.hazard('gaivota', 40, LOW).duck(10).rise(70).run(4).bread(22);
  T.jump().land('parasol-aqua').run(36).prize('life').land('barraca-milho', 20).bread(22);
  T.run(10).hop().land('isopor', 8).hop(2).touch().run(24).bread(26);
  at('9 done');

  // 10. Corrida final, still at a sprint: the bar's tables with a chair pushed up to each, holes,
  // chairs in pairs, loungers in pairs, a line of cangas, and the sign that says what is coming.
  T.mark();
  S.tableChair(44, 'table-yellow');
  S.hole(24);
  S.chairs(28);
  S.loungers(34).bread(26);
  T.hazard('varal', 40).duck(14).rise(110).run(10);
  S.chairCastle(28);
  S.tableChair(44);
  S.hole(24).bread(26);
  S.castles(28);
  S.loungersEasy(34);
  S.tableChair(44, 'table-yellow').ease().bread(26);
  T.scenery('placa-mare', 70).run(220);
  at('10 done');
}, new URL('../../public/assets/levels/4-1.json', import.meta.url), { tight: 110 });

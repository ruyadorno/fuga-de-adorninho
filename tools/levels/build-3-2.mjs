// Scenario 3, Phase 2: the deep forest, and the sea at the end of it.
//
//   node tools/levels/build-3-2.mjs
//
// Writes public/assets/levels/3-2.json, a Tiled map, from the way the phase is played
// (src/game/trailPlan.ts). The same things as 3-1, asked for faster and for longer: most of
// it is run at a sprint, where the same lily pad leaves a third less time, snakes hang over
// the taps so that a held jump is ruled out, and the last stretch has no island in it.
import { HIGH, LOW, writeTrail } from './jungle.mjs';

await writeTrail('3-2', (T) => {
  /** Ground to come down on. `rest` is an island with a checkpoint: every other one, so two stretches lie between them. */
  const island = (at = 6) => T.shore(400, at).bread(40).run(46);
  const rest = (at = 6) => island(at).checkpoint();
  /** A snake hanging where a held jump from a thing `top` high would pass: taps only under it. */
  const ceiling = (dx, top) => T.hazard('cobra-cipo', dx, top + 50);

  // 1. No warm-up: lily pads at a sprint.
  T.more(200).run(40).mark();
  T.sprint().run(50).bank().hop().land('regia-p').hop(4).land('regia-p').hop(4).land('toco', 8, 14).jump(2).land('tora', 30).ease().hop(8).land('regia-p').hop(4).land('toco', 8, 12).jump(2);
  island();

  // 2. Under the snakes: stumps that take taps, and only taps.
  T.run(30).mark();
  T.sprint().run(40).bank().hop().land('toco', 8, 12);
  ceiling(10, 12).hop(2).land('toco', 8, 24).hop(2).land('toco', 8, 36);
  ceiling(10, 36).hop(2).land('toco', 8, 44).jump(2).land('bough-24', 10, HIGH).jump(4).run(44).duck().land('regia-p').rise(2).hop(3).land('toco', 8, 16).ease().jump(2);
  rest();

  // 3. Two hammocks: a dive into the first, another in the air into the second, and up to the vines.
  T.run(60).mark();
  T.bank().jump().run(44).duck().land('hammock').rise(14).run(60).duck().land('hammock').rise(14).run(40).vine(100, 26).letGo(24).vine(120, 34).dropOff(18).land('tora', 10).rise(2).jump(26).land('toco', 8, 26).jump(2);
  island();

  // 4. Caimans at a sprint.
  T.run(40).mark();
  T.sprint().run(50).bank().jump().land('caiman', 26).jump(8).land('caiman', 26).jump(8).land('regia-p').hop(4).land('caiman', 26).ease().hop(8).land('toco', 8, 18).jump(2);
  rest();

  // 5. Up the stumps and straight down through two rotten boughs: the heart on the way, and under the
  // second a hibiscus that only going through it reaches. That bough starts under the stump he
  // leaves, so whoever does not dive comes down on top of it, and a stump as tall as the bough
  // walls off the way in from underneath (tools/levels/only-by-dive.mjs).
  T.run(30).mark();
  T.sprint().run(40).bank().jump().land('toco', 8, 30).hop(2).land('toco', 8, 48).jump(2).run(44).duck().land('bough-rotten', 30, LOW + 30).prize('life').land('bough-rotten', 50, LOW - 6).put('cepo', -38, LOW - 6).prize('hibiscus', 30).land('regia-p').rise(2).hop(3).land('toco', 8, 14).hop(2).land('toco', 8, 26).ease().jump(2);
  island();

  // 6. Two needles: a dive on to a log and a slide under its nest, then a log with a root on it.
  T.run(60).mark();
  T.bank().jump().land('toco', 8, 36).jump(2).run(32).duck().land('tora', 4).hazard('marimbondos', 10, 9).rise(39).hop(1).land('tora', 6).hazard('root', 8, 9).hop(1).land('regia-p').hop(4).land('toco', 8, 22).jump(2);
  rest();

  // 7. Four vines.
  T.run(60).mark();
  T.bank().jump().run(44).duck().land('hammock').rise(14).run(34).vine(100, 26).letGo(24).vine(100, 34).letGo(26).vine(120, 34).letGo(22).vine(100, 30).letGo(24).prize('hibiscus');
  island(20);

  // 8. Brackets up a trunk at a tap each, a bough at the top, and a sprint off its end.
  T.run(60).mark();
  T.bank().hop().land('fungus', 11, 18).scenery('tronco-1', 0, -8).hop(2).land('fungus', 11, 36).scenery('tronco-0', 0, -8).hop(2).land('fungus', 11, 54).scenery('tronco-1', 0, -8).jump(2).land('bough-48', 8, HIGH).scenery('tucano', 20, HIGH);
  T.sprint().jump(30).run(70).duck().land('toco', 8, 20).rise(1).hop(1).land('regia-p').ease().hop(4).land('toco', 8, 12).jump(2);
  rest();

  // 9. A snake, a hollow trunk with the water at its mouth, and stumps under the snakes again.
  T.run(40).mark();
  T.hazard('jararaca', 30).jump(6).run(100).put('trunk-hollow', 26).duck(8).rise(104).bank(12).jump(2).land('toco', 8, 28);
  ceiling(10, 28).hop(2).land('toco', 8, 16).hop(2).land('regia-p').jump(4).land('capybara', 12).jump(14);
  island();

  // 10. The last of the forest, with no island in it: the sea is behind the trees.
  T.scenery('placa-praia', 20).run(50).mark();
  T.sprint().run(40).bank().jump().land('tora', 28).hop(8).land('regia-p').ease().hop(4).land('toco', 8, 20).hop(2).land('toco', 8, 38).jump(2).run(40).duck().land('hammock').rise(14);
  T.run(34).vine(100, 26).letGo(24).vine(120, 34).letGo(22).land('bough-48', 22, 40).jump(8).run(40).duck().land('bough-rotten', 30, LOW - 8).land('tora', 10).rise(2).jump(22).land('caiman', 26).jump(8).land('toco', 8, 24).hop(2).land('regia-p');
  T.sprint(2).jump(2).land('tora', 28).hop(8).land('toco', 8, 18).ease().jump(2).prize('hibiscus');
  T.shore(520, 6).bread(40).scenery('placa-onca', 170).run(240);
}, new URL('../../public/assets/levels/3-2.json', import.meta.url), { tight: 110 });

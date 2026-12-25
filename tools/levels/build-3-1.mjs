// Scenario 3, Phase 1: out of the road and into the forest.
//
//   node tools/levels/build-3-1.mjs
//
// Writes public/assets/levels/3-1.json, a Tiled map. The phase is written as it is played
// (src/game/trailPlan.ts): each thing is put where the move before it lands, and the last
// lines printed say how many pixels early or late each press still works.
//
// The forest floods as it goes: after the first roots almost nothing is ground. Between two
// islands every press has to be the right one: a tap, a held jump, a sprint, a dive. What
// hurts is only there to rule the other press out. Only every other island has a checkpoint,
// so there are always two stretches to get through before the next one.
import { HIGH, LOW, writeTrail } from './jungle.mjs';

await writeTrail('3-1', (T) => {
  /** Ground to come down on. `rest` is an island with a checkpoint; the others are only somewhere to breathe. */
  const island = (at = 14) => T.shore(400, at).bread(40).run(46);
  const rest = (at = 14) => island(at).checkpoint();

  // 1. Dry ground: three seconds of trail with nothing on it, so that the first root is not in view
  // when the phase opens, then three roots a beat apart, then the one thing that is told in words:
  // a hammock on dry land, where a dive costs nothing and the pão up high shows what it is for.
  T.scenery('placa-trilha', 30).more(1100).run(250).mark();
  for (let i = 0; i < 3; i++) T.hazard('root', 34).hop(20).run(46);
  T.hint('hammock', 10).run(70).mark().jump().run(44).duck().land('hammock').rise(16).run(120).bread(22);
  T.run(40).checkpoint();

  // 2. The first water. Small lily pads take a tap each, the log a held jump.
  T.run(64).mark();
  T.bank().hop().land('regia-p').hop(4).land('regia-p').hop(4).land('regia-p').jump(4).land('tora', 12).jump(22).land('regia', 10).hop(8);
  island(10);

  // 3. Stumps: up three of them, across a short bough, and a dive back down to a lily pad.
  T.run(60).mark();
  T.bank().jump().land('toco', 8, 24).hop(2).land('toco', 8, 40).hop(2).land('toco', 8, 56).jump(2).land('bough-24', 10, HIGH).scenery('tucano', 12, HIGH);
  T.prize('hibiscus').jump(4).run(40).duck().land('regia-p').rise(2).hop(3).land('toco', 8, 16).hop(2);
  rest(10);

  // 4. The long jump: Sprint held, and a log a long way out. Then taps at a sprint.
  T.run(40).mark();
  T.sprint().run(50).bank().jump().land('tora', 14).hop(16).land('regia', 10).hop(8).land('regia-p').ease().jump(2).land('toco', 8, 30).hop(2);
  island(10);

  // 4b. Brackets of fungus up three trunks, a short bough at the top, and off its end in a dive.
  T.run(60).mark();
  T.bank().hop().land('fungus', 11, 18).scenery('tronco-0', 0, -8).hop(2).land('fungus', 11, 36).scenery('tronco-1', 0, -8).hop(2).land('fungus', 11, 54).scenery('tronco-0', 0, -8);
  T.jump(2).land('bough-24', 8, HIGH).scenery('mico', 14, HIGH).jump(6).run(46).duck().land('tora', 10).rise(4).jump(18).land('toco', 8, 22).hop(2);
  rest(10);

  // 5. The hammock strung over the water, a dive into it, and the first vine.
  T.run(60).mark();
  T.bank().jump().run(44).duck().land('hammock').rise(16).run(30).land('bough-24', 10, HIGH).jump(4).vine(100, 30).letGo(22);
  island(20);

  // 6. Capybaras hold. Caimans do not: no time to stand on one.
  T.run(60).mark();
  T.bank().jump().land('capybara', 12).jump(16).land('caiman', 12).jump(16).land('caiman', 12).jump(16).land('regia-p').hop(4).land('regia-p').jump(4).land('caiman', 12).jump(16);
  rest(10);

  // 6b. A snake, then a hollow trunk to slide through, with the water right at its mouth.
  T.run(40).mark();
  T.hazard('jararaca', 30).jump(6).run(100).put('trunk-hollow', 26).duck(8).rise(104).bank(12).jump(2).land('toco', 8, 28).hop(2).land('regia-p').hop(4);
  island(10);

  // 7. The needle over water: off a stump, a dive on to a log, a slide under the nest on it.
  T.run(60).mark();
  T.bank().jump().land('toco', 8, 36).jump(2).run(32).duck().land('tora', 4).hazard('marimbondos', 10, 9).rise(39).hop(1).land('regia-p').hop(4).land('toco', 8, 20).jump(2).prize('life');
  rest(10);

  // 8. Vine to vine.
  T.run(60).mark();
  T.bank().jump().run(44).duck().land('hammock').rise(16).run(34).vine(100, 26).letGo(24).vine(100, 34).letGo(24).vine(120, 34).letGo(26);
  island(20);

  // 9. A rotten bough holds a landing and breaks under a dive: both, one after the other. Under the
  // second a hibiscus that only going through it reaches: the bough starts under the end of the
  // first, so whoever does not dive comes down on top of it, and a stump as tall as the bough walls
  // off the way in from underneath (tools/levels/only-by-dive.mjs tries thousands of other ways).
  T.run(60).mark();
  T.bank().jump().land('toco', 8, 30).jump(2).land('bough-rotten', 12, LOW + 20).jump(30).run(36).duck().land('bough-rotten', 44, LOW).put('cepo', -38, LOW).prize('hibiscus', 30).land('regia-p').rise(2).hop(3).land('regia-p').hop(4);
  rest(10);

  // 10. All of it in one breath.
  T.run(50).mark();
  T.sprint().run(40).bank().jump().land('tora', 14).ease().jump(18).land('toco', 8, 24).hop(2).land('toco', 8, 44).jump(2).run(40).duck().land('hammock').rise(16);
  T.run(34).vine(100, 26).letGo(24).vine(100, 34).letGo(22).run(30).duck().land('bough-rotten', 30, LOW).land('caiman', 12).rise(2).jump(14).land('caiman', 12).jump(16).land('regia-p').hop(4).prize('hibiscus');
  T.shore(500, 10).bread(40).scenery('placa-litoral', 150).run(230);
}, new URL('../../public/assets/levels/3-1.json', import.meta.url), { tight: 150 });

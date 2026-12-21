// Scenario 2, Phase 1: the road at night.
//
//   node tools/levels/build-2-1.mjs
//
// Writes public/assets/levels/2-1.json, a Tiled map. The road is written as the way
// through it; src/game/roadPlan.ts works out where each vehicle starts and fills the
// rest of both lanes with traffic.
//
// The phase, in order: leaving town on long roofs with the lanes moving together, the
// first change of lane, two vehicles that brake, a convoy of lorries with the owl, a can
// and the bats, the checkpoint, a stretch hidden behind a coach, the pickup bed between
// two lorries, the crate and the first exit, the motoboy, and a fast finish with tyres
// coming back along the roofs.
import { writeRoad } from './road.mjs';

const NEAR = 0;
const FAR = 1;
const CORRIDOR = 0.5;

const plan = {
  id: '2-1',
  // Together out of town, then the far lane gains. For the finish they swap.
  lanes: [
    [{ at: 0, v: -10 }, { at: 9, v: -10 }, { at: 12, v: -16 }, { at: 42, v: -16 }, { at: 45, v: 20 }],
    [{ at: 0, v: -10 }, { at: 9, v: -10 }, { at: 12, v: 22 }, { at: 42, v: 22 }, { at: 45, v: -14 }],
  ],
  pace: 54,
  roadSpeed: 480,
  start: { name: 'coach:litoral', lane: NEAR, tag: 'first-coach' },
  steps: [
    // --- leaving town: long roofs, short gaps, both lanes at one speed
    { name: 'lorry:pe-na-estrada', lane: NEAR, tag: 'town-lorry', run: 1.25, arc: 3, things: [{ kind: 'sign', text: 'praia-180', after: 0.2, dx: 150 }] },
    { name: 'coach:serra-mar', lane: NEAR, tag: 'town-coach', run: 0.88, arc: 3, row: 5 },
    // --- the first change of lane: the near lane runs out of roofs
    { name: 'suv:silver', lane: FAR, tag: 'swap-suv', run: 1.3, arc: 3 },
    { name: 'kombi:green', lane: FAR, tag: 'swap-kombi', run: 0.2, arc: 3 },
    { name: 'hatch:red', lane: FAR, tag: 'swap-hatch', run: 0.3, arc: 3 },
    { name: 'coach:expresso', lane: FAR, tag: 'far-coach', run: 0.26, arc: 2, row: 5 },
    // --- brake lights: first with a long roof beside it to go back to, then without
    { name: 'lorry:saudade', lane: NEAR, tag: 'brake-lorry', run: 0.9, arc: 3, change: { after: 0.3, over: 0.5, to: -70, hold: 1.0, back: 0.8 } },
    { name: 'coach:litoral', lane: FAR, tag: 'safe-coach', run: 0.6, arc: 3, row: 4 },
    { name: 'square:red', lane: NEAR, tag: 'brake-suv', run: 1.0, arc: 3, change: { after: 0.1, over: 0.4, to: -84, hold: 0.8, back: 0.8 } },
    { name: 'fusca:blue', lane: FAR, tag: 'quick-fusca', run: 0.2, arc: 3 },
    { name: 'hatch:white', lane: FAR, tag: 'quick-hatch', run: 0.2, arc: 3 },
    // --- a convoy of lorries, calm enough to meet what flies at night
    { name: 'lorry:pe-na-estrada', lane: NEAR, tag: 'convoy-1', run: 0.15, arc: 3, things: [{ kind: 'owl', after: -1.15, dx: 180 }] },
    { name: 'lorry:saudade', lane: NEAR, tag: 'convoy-2', run: 0.88, arc: 3, things: [{ kind: 'can', after: -0.9, dx: 158 }] },
    // --- the heart and the bats: jump for it as soon as he is on the coach, then stay down
    {
      name: 'coach:litoral', lane: NEAR, tag: 'bats-coach', run: 0.88, arc: 3,
      things: [{ kind: 'bat', after: -0.9, dx: 206 }, { kind: 'bat', after: -0.9, dx: 230, phase: 1.3 }, { kind: 'bat', after: -0.9, dx: 254, phase: 2.6 }],
    },
    { same: true, run: 0.06, prize: { kind: 'life', apex: true } },
    { name: 'coach:serra-mar', lane: NEAR, tag: 'checkpoint-coach', run: 0.6, arc: 3, checkpoint: true, row: 5 },
    // --- behind the coach: hops keep him hidden in the far lane, where the fireflies are
    { name: 'fusca:cream', lane: FAR, tag: 'hidden-fusca', run: 1.3, arc: 3 },
    { name: 'hatch:graphite', lane: FAR, tag: 'hidden-hatch', jump: 'hop', run: 0.32, prize: { kind: 'hibiscus', dx: 18, up: 28 }, things: [{ kind: 'fireflies', dx: 10 }] },
    { name: 'pickup:red', lane: FAR, tag: 'hidden-pickup', jump: 'hop', run: 0.3 },
    { name: 'coach:expresso', lane: NEAR, tag: 'hiding-coach', run: 0.12, land: 118, row: 2 },
    // --- down the cab and the bonnet of a lorry into the lowest place on the road
    { name: 'lorry:saudade', lane: NEAR, tag: 'bed-lorry', run: 0.3, arc: 3 },
    { same: true, deck: 1, jump: 'walk' },
    { same: true, deck: 2, jump: 'walk' },
    { name: 'pickup:white', lane: NEAR, tag: 'bed-pickup', jump: 'walk', prize: { kind: 'hibiscus', dx: 17, up: 16 } },
    { same: true, deck: 1, jump: 'hop', run: 0.1 },
    // --- the climb to the crate, and the first car that leaves the road
    { name: 'lorry+crate:pe-na-estrada', lane: NEAR, tag: 'crate-lorry', run: 0.1, arc: 3 },
    { same: true, deck: 1, run: 0.1, things: [{ kind: 'sign', text: 'saida', after: 0.6, dx: 260 }] },
    { name: 'square:green', lane: NEAR, tag: 'leaving-suv', run: 0.12, arc: 4, exit: 1.5, prize: { kind: 'hibiscus', dx: 34, up: 20 } },
    { name: 'kombi:red', lane: FAR, tag: 'after-exit', run: 0.3, arc: 3 },
    { name: 'lorry:pe-na-estrada', lane: FAR, tag: 'long-a', run: 0.25, arc: 3, row: 3 },
    // --- the motoboy: a box to step on, between two long roofs
    { name: 'motoboy:red', lane: CORRIDOR, tag: 'motoboy', speed: 46, run: 0.8 },
    { name: 'coach:serra-mar', lane: NEAR, tag: 'long-b', run: 0.05, arc: 3, row: 4, checkpoint: true, things: [{ kind: 'tyre', after: 0.1, dx: 260 }] },
    // --- both at once: over the can, then under the owl, on one long roof
    { name: 'coach:expresso', lane: NEAR, tag: 'combo-coach', run: 1.35, arc: 3, things: [{ kind: 'can', after: -0.9, dx: 158 }, { kind: 'owl', after: -0.94, dx: 222 }] },
    // --- the fast finish: the lanes swap speeds, and tyres come back along the roofs
    { name: 'lorry:saudade', lane: NEAR, tag: 'tyre-lorry', run: 1.25, arc: 3, things: [{ kind: 'tyre', after: -1.1, dx: 150 }] },
    { name: 'fusca:yellow', lane: FAR, tag: 'last-fusca', run: 0.86, arc: 3 },
    { name: 'hatch:blue', lane: FAR, tag: 'last-hatch', run: 0.15, arc: 3 },
    { name: 'lorry+crate:devagar', lane: NEAR, tag: 'swap-lorry', run: 0.15, arc: 3 },
    { same: true, deck: 1, run: 0.1 },
    { name: 'kombi:red', lane: FAR, tag: 'swap-kombi-2', run: 0.1, arc: 4 },
    { name: 'square:graphite', lane: FAR, tag: 'swap-square', run: 0.2, arc: 3 },
    { name: 'pickup:silver', lane: NEAR, tag: 'swap-pickup', deck: 1, run: 0.2, arc: 3 },
    { name: 'coach:serra-mar', lane: NEAR, tag: 'tyres-coach', run: 0.16, arc: 3, things: [{ kind: 'tyre', after: -1.1, dx: 150 }, { kind: 'tyre', after: -0.5, dx: 205, phase: 1.5 }] },
    { name: 'suv:navy', lane: FAR, tag: 'last-suv', run: 1.4, arc: 3 },
    { name: 'coach:litoral', lane: NEAR, tag: 'last-coach', run: 0.15, arc: 3, row: 5 },
  ],
  fillers: [],
  fill: {
    fresh: ['hatch:white', 'hatch:red', 'hatch:graphite', 'hatch:blue', 'suv:silver', 'suv:navy', 'suv:red', 'suv:black', 'suv+box:white', 'suv+box:silver', 'square:graphite', 'square:red', 'square:green', 'pickup:white', 'pickup:red', 'pickup:silver', 'suv+bikes:black', 'pickup+gas:silver'],
    old: ['fusca:blue', 'fusca:cream', 'fusca-bare:yellow', 'kombi:red', 'kombi:green'],
    share: 0.6,
    gap: [16, 70],
    seed: 21,
  },
};

await writeRoad(plan, 'night', new URL('../../public/assets/levels/2-1.json', import.meta.url));

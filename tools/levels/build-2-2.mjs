// Scenario 2, Phase 2: the road at dawn.
//
//   node tools/levels/build-2-2.mjs
//
// Writes public/assets/levels/2-2.json, a Tiled map. The road is written as the way
// through it; src/game/roadPlan.ts works out where each vehicle starts and fills the
// rest of both lanes with traffic.
//
// The phase, in order: morning traffic, a coach that overtakes across a long gap, what
// people strap to their roofs, the mattress and the high crate, a small town with its
// footbridge, bunting and a lapwing, the near lane falling back as one, the dog in the
// pickup, three motoboys in a row with pizza boxes in the air, and a staircase of roofs
// up to the highest one on the road.
import { writeRoad } from './road.mjs';

const NEAR = 0;
const FAR = 1;
const CORRIDOR = 0.5;

const plan = {
  id: '2-2',
  // Morning traffic: the far lane a little quicker. Past the town the whole near lane brakes for a while.
  lanes: [
    [{ at: 0, v: -12 }, { at: 31, v: -12 }, { at: 32, v: -64 }, { at: 35.2, v: -64 }, { at: 36.6, v: -12 }],
    [{ at: 0, v: 18 }],
  ],
  pace: 54,
  roadSpeed: 480,
  start: { name: 'coach:expresso', lane: NEAR, tag: 'first-coach' },
  steps: [
    // --- morning traffic, all in the slow lane: the fast lane is empty, and there is a reason
    { name: 'lorry:saudade', lane: NEAR, tag: 'morning-lorry', run: 1.3, arc: 3 },
    { name: 'hatch:blue', lane: NEAR, tag: 'morning-hatch', run: 0.93, arc: 3 },
    { name: 'coach:serra-mar', lane: NEAR, tag: 'morning-coach', run: 0.24, arc: 3, row: 5 },
    // --- a coach comes up from behind with its lights on, and carries him over a stretch with no roofs
    { name: 'coach:litoral', lane: FAR, tag: 'overtaker', run: 1.25, land: 40, arc: 2, overtake: { speed: 150, lead: 5.4, ride: 1.3 }, prize: { kind: 'hibiscus', dx: 132, up: 22 } },
    { name: 'lorry:pe-na-estrada', lane: NEAR, tag: 'after-gap', run: 1.0, arc: 3 },
    // --- what people strap to their roofs: the bikes and the gas bottles are not places to land
    { name: 'suv+bikes:black', lane: FAR, tag: 'bikes-suv', deck: 1, run: 0.92, arc: 3 },
    { name: 'pickup+gas:silver', lane: NEAR, tag: 'gas-pickup', deck: 1, run: 0.05, arc: 3 },
    { name: 'lorry:saudade', lane: NEAR, tag: 'urubu-lorry', run: 0.15, arc: 3, things: [{ kind: 'urubu', dx: 52 }] },
    // --- the mattress throws him to the highest crate on the road
    { name: 'kombi+mattress:blue', lane: FAR, tag: 'mattress', run: 0.9, arc: 3 },
    { name: 'lorry+crate:devagar', lane: NEAR, tag: 'high-crate', deck: 1, prize: { kind: 'hibiscus', dx: 30, up: 20 } },
    { name: 'coach:serra-mar', lane: NEAR, tag: 'checkpoint-1', run: 0.4, arc: 3, row: 5, checkpoint: true },
    // --- the morning rush: short roofs, both lanes, one car that brakes
    { name: 'fusca:cream', lane: FAR, tag: 'rush-fusca', run: 1.4, arc: 3 },
    { name: 'suv+box:white', lane: FAR, tag: 'rush-suv', run: 0.3, arc: 3 },
    { name: 'pickup:white', lane: NEAR, tag: 'rush-pickup', run: 0.15, arc: 3 },
    { same: true, deck: 1, jump: 'hop', run: 0.1 },
    { name: 'square:graphite', lane: FAR, tag: 'rush-square', run: 0.15, arc: 3, change: { after: 0.1, over: 0.4, to: -70, hold: 0.6, back: 0.8 } },
    { name: 'kombi:green', lane: NEAR, tag: 'rush-kombi', run: 0.2, arc: 3 },
    { name: 'hatch:white', lane: FAR, tag: 'rush-hatch', run: 0.3, arc: 3 },
    // --- a small town: a footbridge and June bunting at lorry height, and a lapwing that owns a spot on a roof
    { name: 'lorry:saudade', lane: NEAR, tag: 'town-lorry', run: 0.2, arc: 3, things: [{ kind: 'bridge', after: 0.7, dx: 78 }] },
    { name: 'hatch:red', lane: FAR, tag: 'town-hatch', run: 0.92, arc: 3, things: [{ kind: 'bunting', after: 0.15, dx: 28 }] },
    { name: 'coach:litoral', lane: NEAR, tag: 'town-coach', run: 0.25, arc: 3, things: [{ kind: 'quero', after: -1.1, dx: 70 }, { kind: 'bunting', after: 1.2, dx: 125 }] },
    { name: 'square:red', lane: FAR, tag: 'town-square', run: 1.4, arc: 3 },
    // --- past the town the whole near lane brakes: the hibiscus is for whoever rides it back a while
    { name: 'lorry:pe-na-estrada', lane: NEAR, tag: 'falling-lorry', run: 0.2, arc: 3, prize: { kind: 'hibiscus', dx: 84, up: 20 } },
    { name: 'coach:expresso', lane: FAR, tag: 'safe-coach', run: 0.9, arc: 3, row: 4 },
    { name: 'suv:silver', lane: FAR, tag: 'safe-suv', run: 1.4, arc: 3 },
    { name: 'hatch:graphite', lane: FAR, tag: 'safe-hatch', run: 0.2, arc: 3 },
    // --- the dog from the city has found a ride: the cab is his, the bed is not
    { name: 'pickup:red', lane: NEAR, tag: 'dog-pickup', deck: 1, run: 0.2, arc: 3, things: [{ kind: 'caramelo-bed', dx: 4, deck: 0 }] },
    { name: 'coach:serra-mar', lane: NEAR, tag: 'checkpoint-2', run: 0.21, arc: 3, row: 5, checkpoint: true },
    // --- the motoboy run: three riders nose to tail, and the first one's pizza boxes coming back.
    //     The high boxes pass over a hop and meet a full jump. The low one has to be hopped.
    { name: 'motoboy:red', lane: CORRIDOR, tag: 'rider-1', speed: 46, run: 1.3 },
    { name: 'motoboy:yellow', lane: CORRIDOR, tag: 'rider-2', speed: 46, jump: 'hop', run: 0.03 },
    {
      name: 'motoboy:red', lane: CORRIDOR, tag: 'rider-3', speed: 46, jump: 'hop', run: 0.03,
      // they leave the rack as he lands on the first rider and on the second
      things: [
        { kind: 'pizza', after: -0.9, dx: 6, up: 68, life: 1.1 },
        { kind: 'pizza', after: -0.66, dx: 6, up: 68, life: 1.1 },
        { kind: 'pizza', after: -0.42, dx: 6, up: 2, life: 1.1 },
      ],
    },
    { name: 'lorry:saudade', lane: NEAR, tag: 'after-riders', run: 0.03, arc: 3 },
    // --- the heart rides a car with its indicator on
    { name: 'square:green', lane: NEAR, tag: 'leaving-square', run: 0.9, arc: 3, exit: 1.4, prize: { kind: 'life', dx: 36, up: 20 } },
    // --- two lapwings, each with its own lorry
    { name: 'lorry:pe-na-estrada', lane: FAR, tag: 'lapwing-1', run: 0.3, arc: 3, things: [{ kind: 'quero', after: -1.1, dx: 62 }] },
    { name: 'lorry:saudade', lane: NEAR, tag: 'lapwing-2', run: 0.88, arc: 3, things: [{ kind: 'quero', after: -1.25, dx: 46 }] },
    { name: 'kombi:red', lane: FAR, tag: 'before-stairs', run: 0.88, arc: 3 },
    // --- a staircase of roofs to the highest one on the road, with the first sign for the beach
    { name: 'hatch:blue', lane: FAR, tag: 'stair-1', run: 0.2, arc: 3 },
    { name: 'coach:litoral', lane: NEAR, tag: 'stair-2', run: 0.15, arc: 3, row: 4 },
    { name: 'lorry:saudade', lane: FAR, tag: 'stair-3', run: 1.3, arc: 3, things: [{ kind: 'bag', after: -2.5, dx: 150 }] },
    { name: 'lorry+crate:pe-na-estrada', lane: NEAR, tag: 'top-crate', deck: 1, run: 0.88, arc: 3, things: [{ kind: 'sign', text: 'praia-90', after: 0.3, dx: 190 }] },
  ],
  fillers: [],
  fill: {
    fresh: ['hatch:white', 'hatch:red', 'hatch:graphite', 'hatch:blue', 'suv:silver', 'suv:navy', 'suv:red', 'suv:black', 'suv:white', 'suv+box:white', 'suv+box:silver', 'square:graphite', 'square:red', 'square:green', 'pickup:white', 'pickup:red', 'pickup:silver'],
    old: ['fusca:blue', 'fusca:cream', 'fusca:yellow', 'fusca-bare:yellow', 'fusca-bare:cream', 'kombi:red', 'kombi:green'],
    share: 0.6,
    gap: [16, 70],
    seed: 22,
    clear: [{ beside: 'after-gap', lane: NEAR, from: -420, to: -4 }],
  },
};

await writeRoad(plan, 'dawn', new URL('../../public/assets/levels/2-2.json', import.meta.url));

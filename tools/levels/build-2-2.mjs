// Scenario 2, Phase 2: the road at dawn.
//
//   node tools/levels/build-2-2.mjs
//
// Writes public/assets/levels/2-2.json, a Tiled map. The road is written as the way
// through it; src/game/roadPlan.ts works out where each vehicle starts and fills the
// rest of both lanes with traffic.
//
// The phase, in order: morning traffic, a coach that overtakes across a long gap, what
// people strap to their roofs, a late owl, the mattress and the high crate, the morning
// rush, a convoy of lorries to get his breath back, a lapwing, the near lane falling back
// as one, three motoboys in a row, two more lapwings, and a staircase of roofs up to the
// highest one on the road, with a tyre on the way.
//
// Only three things on a roof hurt: the barn owl (slide under it), a tyre (jump it) and
// the lapwing (keep off its spot). There are five in the whole phase, never two on one
// roof. Nobody throws anything, and nothing crosses the road but its signs.
import { writeRoad } from './road.mjs';

const NEAR = 0;
const FAR = 1;
const CORRIDOR = 0.5;
// When the whole near lane brakes: a little after he reaches the lorry past the town.
const BRAKE = 36;
// Road between one lorry of the convoy and the next.
const CONVOY = 4;

const plan = {
  id: '2-2',
  // Morning traffic: the far lane a little quicker. Past the town the whole near lane brakes for a while.
  lanes: [
    [{ at: 0, v: -12 }, { at: BRAKE, v: -12 }, { at: BRAKE + 1, v: -64 }, { at: BRAKE + 4.2, v: -64 }, { at: BRAKE + 5.6, v: -12 }],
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
    // --- what people strap to their roofs: the bikes and the gas bottles are not places to land.
    //     Then an owl on its way home, over the lorry
    { name: 'suv+bikes:black', lane: FAR, tag: 'bikes-suv', deck: 1, run: 0.92, arc: 3 },
    { name: 'pickup+gas:silver', lane: NEAR, tag: 'gas-pickup', deck: 1, run: 0.05, arc: 3 },
    { name: 'lorry:saudade', lane: NEAR, tag: 'owl-lorry', run: 0.15, arc: 3, things: [{ kind: 'owl', after: -1.15, dx: 180 }] },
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
    // --- the convoy: one company's lorries nose to tail, nothing on them but pão de queijo. A held
    //     jump off one comes down on the next, or on its own cab or bonnet, and from there the next is a jump away.
    { name: 'lorry:saudade', lane: NEAR, tag: 'convoy-1', run: 0.2, arc: 3, row: 3 },
    { name: 'lorry:saudade', lane: NEAR, tag: 'convoy-2', close: CONVOY, run: 0.9, arc: 3, row: 3 },
    { name: 'lorry:saudade', lane: NEAR, tag: 'convoy-3', close: CONVOY, run: 0.88, arc: 3, row: 3 },
    { name: 'lorry:saudade', lane: NEAR, tag: 'convoy-4', close: CONVOY, run: 0.88, arc: 3, row: 3 },
    // --- a lapwing that owns a spot on a roof
    { name: 'hatch:red', lane: FAR, tag: 'town-hatch', run: 0.92, arc: 3 },
    { name: 'coach:litoral', lane: NEAR, tag: 'town-coach', run: 0.25, arc: 3, things: [{ kind: 'quero', after: -1.1, dx: 70 }] },
    { name: 'square:red', lane: FAR, tag: 'town-square', run: 1.4, arc: 3 },
    // --- past the town the whole near lane brakes: the hibiscus is for whoever rides it back a while
    { name: 'lorry:pe-na-estrada', lane: NEAR, tag: 'falling-lorry', run: 0.2, arc: 3, prize: { kind: 'hibiscus', dx: 84, up: 20 } },
    { name: 'coach:expresso', lane: FAR, tag: 'safe-coach', run: 0.9, arc: 3, row: 4 },
    { name: 'suv:silver', lane: FAR, tag: 'safe-suv', run: 1.4, arc: 3 },
    { name: 'hatch:graphite', lane: FAR, tag: 'safe-hatch', run: 0.2, arc: 3 },
    // --- back to the slow lane by the cab of a pickup
    { name: 'pickup:red', lane: NEAR, tag: 'cab-pickup', deck: 1, run: 0.2, arc: 3 },
    { name: 'coach:serra-mar', lane: NEAR, tag: 'checkpoint-2', run: 0.21, arc: 3, row: 5, checkpoint: true },
    // --- the motoboy run: three riders nose to tail, a hop from each to the next
    { name: 'motoboy:red', lane: CORRIDOR, tag: 'rider-1', speed: 46, run: 1.3 },
    { name: 'motoboy:yellow', lane: CORRIDOR, tag: 'rider-2', speed: 46, jump: 'hop', run: 0.03 },
    { name: 'motoboy:red', lane: CORRIDOR, tag: 'rider-3', speed: 46, jump: 'hop', run: 0.03 },
    // the lorry is well under the jump off the last rider: a little early or late still lands on it
    { name: 'lorry:saudade', lane: NEAR, tag: 'after-riders', run: 0.03, land: 30, arc: 3 },
    // --- the heart rides a car with its indicator on
    { name: 'square:green', lane: NEAR, tag: 'leaving-square', run: 0.62, arc: 3, exit: 1.4, prize: { kind: 'life', dx: 36, up: 20 } },
    // --- two lapwings, each with its own lorry
    { name: 'lorry:pe-na-estrada', lane: FAR, tag: 'lapwing-1', run: 0.3, arc: 3, things: [{ kind: 'quero', after: -1.1, dx: 62 }] },
    { name: 'lorry:saudade', lane: NEAR, tag: 'lapwing-2', run: 0.88, arc: 3, things: [{ kind: 'quero', after: -1.25, dx: 46 }] },
    { name: 'kombi:red', lane: FAR, tag: 'before-stairs', run: 0.88, arc: 3 },
    // --- a staircase of roofs to the highest one on the road, a tyre on its coach, and the first sign for the beach
    { name: 'hatch:blue', lane: FAR, tag: 'stair-1', run: 0.2, arc: 3 },
    { name: 'coach:litoral', lane: NEAR, tag: 'stair-2', run: 0.15, arc: 3, things: [{ kind: 'tyre', after: -1.1, dx: 160 }] },
    { name: 'lorry:saudade', lane: FAR, tag: 'stair-3', run: 1.3, arc: 3 },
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

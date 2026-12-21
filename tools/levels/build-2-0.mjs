// Scenario 2, the test road: half a minute of traffic to try the rules of the road on.
// Not a phase of the game: it is reached with ?level=2-0 only.
//
//   node tools/levels/build-2-0.mjs
//
// Writes public/assets/levels/2-0.json, a Tiled map. The road is written as the way
// through it; src/game/roadPlan.ts works out where each vehicle starts.
//
// What it shows, in order: running on roofs that move, a first change of lane, the two
// levels of a pickup, a stretch hidden behind a coach, the climb to the crate, a lorry
// that brakes, a motoboy as a stepping stone, and the lanes swapping which one is faster.
import { writeRoad } from './road.mjs';

const NEAR = 0;
const FAR = 1;
const CORRIDOR = 0.5;

const plan = {
  id: '2-0',
  // The far lane gains on the near one, until they swap for the last stretch.
  lanes: [
    [{ at: 0, v: -14 }, { at: 21, v: -14 }, { at: 25, v: 22 }],
    [{ at: 0, v: 24 }, { at: 21, v: 24 }, { at: 25, v: -12 }],
  ],
  pace: 56,
  roadSpeed: 480,
  start: { name: 'coach:litoral', lane: NEAR, tag: 'first-coach' },
  steps: [
    // --- roofs that move: three easy jumps along the near lane
    { name: 'hatch:white', lane: NEAR, tag: 'hatch', run: 1.1, arc: 3 },
    { name: 'suv:silver', lane: NEAR, tag: 'suv', run: 0.12, arc: 3 },
    { name: 'square:red', lane: NEAR, tag: 'square', run: 0.15, arc: 3 },
    // --- the first change of lane, on to a pickup: its bed, then its cab
    { name: 'pickup:red', lane: FAR, tag: 'pickup', run: 0.15, arc: 3 },
    { same: true, deck: 1, jump: 'hop', run: 0.1 },
    { name: 'fusca:blue', lane: FAR, tag: 'fusca', run: 0.1, arc: 3 },
    // --- behind the coach: a hop keeps him hidden, a full jump brings him up on to it
    { name: 'suv:navy', lane: FAR, tag: 'hidden-suv', jump: 'hop', run: 0.38, prize: { kind: 'hibiscus', dx: 20, up: 30 } },
    { name: 'coach:expresso', lane: NEAR, tag: 'hiding-coach', run: 0.12, land: 118 },
    // --- the climb: tarpaulin, then the crate, the highest roof on the road
    { name: 'lorry+crate:devagar', lane: NEAR, tag: 'crate-lorry', jump: 'hop', run: 0.34, row: 1 },
    { same: true, deck: 1, run: 0.12 },
    { name: 'coach:serra-mar', lane: FAR, tag: 'checkpoint-coach', run: 0.08, arc: 4, checkpoint: true, row: 5 },
    // --- a lorry that brakes: its lights come on, and it carries him toward the left edge
    { name: 'lorry:saudade', lane: NEAR, tag: 'braking-lorry', run: 1.4, arc: 3, change: { after: 0.15, over: 0.5, to: -78, hold: 0.9, back: 0.8 } },
    { name: 'fusca:cream', lane: FAR, tag: 'fusca-2', run: 0.72, arc: 3 },
    // --- the motoboy: a box to step on, for less than half a second
    { name: 'motoboy:red', lane: CORRIDOR, tag: 'motoboy', speed: 46, jump: 'hop', run: 0.25 },
    { name: 'square:graphite', lane: NEAR, tag: 'square-2', run: 0.05, arc: 3 },
    { name: 'suv+box:white', lane: NEAR, tag: 'box-suv', run: 0.27, arc: 3 },
    // --- along the fast lane, then back for a breather on a lorry
    { name: 'kombi:green', lane: FAR, tag: 'kombi', run: 0.1, arc: 3 },
    { name: 'hatch:blue', lane: FAR, tag: 'hatch-2', run: 0.3, arc: 3 },
    { name: 'lorry:pe-na-estrada', lane: NEAR, tag: 'lorry', run: 0.1, arc: 3, row: 4 },
    // --- the lanes swap: now the near lane pulls ahead
    { name: 'suv:red', lane: NEAR, tag: 'suv-2', run: 0.85, arc: 3 },
    { name: 'kombi+mattress:blue', lane: FAR, tag: 'mattress', run: 0.12, arc: 3 },
    { name: 'lorry+crate:pe-na-estrada', lane: NEAR, tag: 'crate-lorry-2', run: 0.2, arc: 3 },
    { same: true, deck: 1, run: 0.12 },
    { name: 'coach:expresso', lane: FAR, tag: 'coach-3', run: 0.08, arc: 4, row: 5 },
    { name: 'fusca-bare:yellow', lane: NEAR, tag: 'fusca-3', run: 1.0, arc: 4 },
    { name: 'hatch:graphite', lane: NEAR, tag: 'hatch-3', run: 0.05, arc: 3 },
    { name: 'suv:white', lane: FAR, tag: 'suv-3', run: 0.1, arc: 3 },
    { name: 'coach:litoral', lane: NEAR, tag: 'last-coach', run: 0.12, arc: 3 },
  ],
  // The rest of the traffic. Each one keeps its place in its lane: so many pixels from a
  // vehicle of the way. None of them is needed, and none of them is in the way.
  fillers: [
    { name: 'suv:white', lane: FAR, tag: 'far-1', beside: 'pickup', dx: -305 },
    { name: 'kombi:red', lane: FAR, tag: 'far-2', beside: 'pickup', dx: -415 },
    { name: 'hatch:red', lane: NEAR, tag: 'near-1', beside: 'square', dx: 136 },
    { name: 'suv:black', lane: NEAR, tag: 'near-2', beside: 'hiding-coach', dx: -109 },
    { name: 'hatch:graphite', lane: FAR, tag: 'far-3', beside: 'hidden-suv', dx: 112 },
    { name: 'fusca:yellow', lane: NEAR, tag: 'near-3', beside: 'crate-lorry', dx: 179 },
    { name: 'hatch:graphite', lane: NEAR, tag: 'near-4', beside: 'square-2', dx: -95 },
    { name: 'hatch:blue', lane: FAR, tag: 'far-4', beside: 'kombi', dx: -83 },
    { name: 'pickup+gas:silver', lane: NEAR, tag: 'near-5', beside: 'box-suv', dx: 102 },
    { name: 'square:green', lane: NEAR, tag: 'near-6', beside: 'lorry', dx: -111 },
    { name: 'square:graphite', lane: FAR, tag: 'far-5', beside: 'mattress', dx: -118 },
    { name: 'pickup:white', lane: FAR, tag: 'far-6', beside: 'mattress', dx: 112 },
    { name: 'hatch:white', lane: NEAR, tag: 'near-7', beside: 'suv-2', dx: 99 },
    { name: 'hatch:red', lane: NEAR, tag: 'near-8', beside: 'crate-lorry-2', dx: 171 },
    { name: 'fusca-bare:cream', lane: FAR, tag: 'far-7', beside: 'suv-3', dx: -166 },
    { name: 'hatch:white', lane: FAR, tag: 'far-8', beside: 'suv-3', dx: 142 },
    { name: 'suv:silver', lane: NEAR, tag: 'near-9', beside: 'last-coach', dx: 210 },
  ],
};

await writeRoad(plan, 'night', new URL('../../public/assets/levels/2-0.json', import.meta.url));

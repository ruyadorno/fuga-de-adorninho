import { GROUND_Y } from '../levels/testTrack';
import type { HazardDef, Level, PickupDef, SceneryDef } from './level';
import { Trail, perchSolid } from './trailPlan';
import type { Solid } from './types';
import type { VineDef } from './vine';
import { parseWay } from './wayBot';

/** Where a tip is shown: each is a place of the game, drawn by that place's own view. */
export type TipPlace = 'office' | 'street' | 'jungle' | 'beach';

/**
 * A tip of the title's TIPS: one move of the game, shown by Adorninho himself. Its `plan` is a
 * few seconds of level written the way a jungle phase is (src/game/trailPlan.ts): what he does
 * and what he comes down on. The screen plays it with the phase's own bot, over and over, and
 * lights the button of every press. Its words are `STR.tips.pages[id]`.
 */
export interface Tip {
  id: TipId;
  place: TipPlace;
  plan: (T: Trail) => void;
}

export const TIP_IDS = ['run', 'jump', 'slide', 'long', 'fast', 'dive', 'bounce', 'vine', 'collect'] as const;
export type TipId = (typeof TIP_IDS)[number];

/** The floor of boughs a dive into a hammock throws him up to. */
const HIGH = 88;

/** In the order the screen shows them: what one button does, then what two do together, then what there is to find. */
export const TIPS: readonly Tip[] = [
  // He runs by himself, and Sprint held makes him faster.
  { id: 'run', place: 'office', plan: (T) => T.more(700).run(70).sprint().run(230).ease().run(110) },
  // A tap is a hop, enough for a box. A plant takes Jump held.
  { id: 'jump', place: 'office', plan: (T) => T.more(700).run(60).hazard('file-box', 34).hop(24).touch().run(70).hazard('plant', 44).jump(16).touch().run(90) },
  // A tap slides under a lamp. Under the paper of the copier Duck is held.
  { id: 'slide', place: 'office', plan: (T) => T.more(800).run(60).hazard('lamp', 30).duck(20).rise(2).run(110).hazard('printer', 30).duck(20).rise(70).run(80) },
  // A row of tables is too long for a jump at a run: a sprint first.
  { id: 'long', place: 'street', plan: (T) => T.more(800).run(50).sprint().run(110).hazard('vendor-table', 34).jump(12).touch().ease().run(120) },
  // A slide begun at a sprint keeps the sprint: under a whole line of shirts.
  { id: 'fast', place: 'street', plan: (T) => T.more(800).run(50).sprint().run(110).hazard('shirt-line', 30).duck(18).rise(78).ease().run(120) },
  // Duck in the air: he comes down at once, on to a log he would have flown over.
  { id: 'dive', place: 'jungle', plan: (T) => T.more(40).run(90).bank().jump().run(46).duck().land('tora', 16).rise(4).run(8).hop().shore(500, 14).run(110) },
  // A dive into a hammock throws him higher than he can jump: up to the high boughs, where a heart is hidden.
  { id: 'bounce', place: 'jungle', plan: (T) => T.more(900).run(90).jump().run(44).duck().land('hammock').rise(16).land('bough-80', 14, HIGH).prize('life').run(80).touch().run(70) },
  // A jump into a vine takes it, and Jump lets go of it.
  { id: 'vine', place: 'jungle', plan: (T) => T.more(40).run(90).bank().jump().vine(100, 30).letGo(22).shore(500, 16).run(110) },
  // Pão de queijo along the way, the three hibiscus of a phase over a jump, and a heart off a parasol.
  {
    id: 'collect',
    place: 'beach',
    plan: (T) => {
      T.more(1100).run(40).mark().run(84).bread(20);
      T.jump().run(22).prize('hibiscus').run(22).prize('hibiscus').run(22).prize('hibiscus').touch();
      T.run(60).jump().land('parasol-red').run(34).prize('life').touch().run(100);
    },
  },
];

const built = new Map<TipId, Level>();

/** A tip's few seconds of level, with the way through it. Written the first time it is asked for. */
export function tipLevel(tip: Tip): Level {
  const kept = built.get(tip.id);
  if (kept) return kept;
  const T = new Trail(`tip-${tip.id}`);
  tip.plan(T);
  const done = T.finish();
  const solids: Solid[] = [];
  const hazards: HazardDef[] = [];
  const pickups: PickupDef[] = [];
  const scenery: SceneryDef[] = [];
  const vines: VineDef[] = [];
  let spawn = 48;
  let finishX = done.width - 200;
  for (const [op, ...a] of done.ops) {
    const n = (i: number): number => Number(a[i]);
    if (op === 'floor') solids.push({ name: 'floor', x: n(0), y: GROUND_Y, w: n(1) - n(0), h: 100 });
    else if (op === 'stand') solids.push(perchSolid(String(a[0]), n(1), n(2)));
    else if (op === 'hazard') hazards.push({ kind: String(a[0]), x: n(1), y: GROUND_Y - n(2) });
    else if (op === 'scenery') scenery.push({ name: String(a[0]), x: n(1), y: GROUND_Y - n(2) });
    else if (op === 'pao') pickups.push({ kind: 'pao', x: n(0), y: n(1) });
    else if (op === 'hibiscus' || op === 'life') pickups.push({ kind: op, x: n(0), y: GROUND_Y - n(1) });
    else if (op === 'vine') vines.push({ x: n(0), length: n(1), y: n(2) });
    else if (op === 'mark' && a[0] === 'spawn') spawn = n(1);
    else if (op === 'mark' && a[0] === 'finish') finishX = n(1);
    else throw new Error(`A tip cannot have a "${op}"`);
  }
  // The city's two places are told to its backdrop by a point of scenery, as a map tells them.
  if (tip.place === 'street') scenery.push({ name: 'place:street', x: 0, y: GROUND_Y });
  const level: Level = {
    id: `tip-${tip.id}`,
    width: done.width,
    height: 240,
    spawn: { x: spawn, y: GROUND_Y },
    solids,
    hazards,
    pickups,
    checkpoints: [],
    finishX,
    parTime: 0,
    marks: {},
    scenery,
    vines,
    way: parseWay(done.way),
  };
  built.set(tip.id, level);
  return level;
}

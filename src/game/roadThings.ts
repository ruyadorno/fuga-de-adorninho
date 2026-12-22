import { ROAD } from '../tuning';
import { type Answer, type Hazard, type HazardContext, registerHazard } from './hazards';
import { type Vehicle, laneRoad } from './traffic';
import type { Rect } from './types';

/**
 * What lives on the road of Scenario 2, besides the traffic: birds, bats, what falls off
 * the vehicles ahead, what is strapped to a roof, and what crosses the whole road.
 *
 * Like the traffic, none of it has a memory. Where a thing is depends on the phase clock
 * and on the vehicle it belongs to, so a fall that rewinds the clock rewinds all of it.
 *
 * A level places them with these properties:
 * - on: the vehicle it belongs to (its place in the traffic)
 * - dx: pixels from that vehicle's tail
 * - top: the height above the road of the roof it is on, or flies along
 * - at: the moment of the clock it appears (things that fly, dive or cross)
 * - v: its speed along the roof, for things that fly: below zero is toward him
 * - cue: a vehicle whose roof he has to touch first. `at` then counts from that touch, not
 *   from the start of the clock, so the thing answers him however early or late he is.
 */

function num(h: Hazard, key: string, fallback = 0): number {
  const v = h.def.props?.[key];
  return typeof v === 'number' ? v : fallback;
}

function vehicleOf(h: Hazard, ctx: HazardContext): Vehicle | undefined {
  return ctx.traffic?.vehicles[num(h, 'on', -1)];
}

/** How long a thing that appears at a moment has been there. Below zero it is not there yet. */
function ageOf(h: Hazard, ctx: HazardContext): number {
  const cue = num(h, 'cue', -1);
  if (cue < 0) return (ctx.clock ?? 0) - num(h, 'at');
  const touched = ctx.traffic?.vehicles[cue]?.steppedAt;
  return touched === undefined ? -1 : (ctx.clock ?? 0) - touched - num(h, 'at');
}

/** h.data.live is 1 while the thing is in play. The view shows it then, and the bot looks out for it. */
function setLive(h: Hazard, live: boolean): void {
  h.data.live = live ? 1 : 0;
}

/** The box of a thing that is where h.x and h.y say, a little smaller than its picture. */
function box(h: Hazard, inset = 2): Rect[] {
  if (!h.data.live) return [];
  return [{ x: h.x + inset, y: h.y - h.kind.h + inset, w: h.kind.w - inset * 2, h: h.kind.h - inset * 2 }];
}

interface Flight {
  /** How high its underside is above the roof it flies along. */
  up: number;
  /** It swings this far up from there and back, this many times in 2 pi seconds. */
  swing?: number;
  /** It bounces this high off the roof, this many times in pi seconds. */
  bounce?: number;
  freq?: number;
  /** Pixels a second along the roof, unless the level says otherwise. Below zero is toward him. */
  v: number;
  /** Seconds it is in play. */
  life: number;
}

/**
 * Something that travels back along a roof: it appears at a moment of the clock, a way
 * ahead of the vehicle's tail, and keeps a steady speed against that vehicle.
 */
function flyer(name: string, answer: Answer, w: number, h: number, f: Flight): void {
  registerHazard({
    name,
    answer,
    w,
    h,
    update: (hz, _dt, ctx) => {
      const v = vehicleOf(hz, ctx);
      const age = ageOf(hz, ctx);
      const life = num(hz, 'life', f.life);
      setLive(hz, v !== undefined && age >= 0 && age <= life);
      if (!v) return;
      const phase = num(hz, 'phase');
      const freq = f.freq ?? 0;
      let up = num(hz, 'up', f.up);
      if (f.swing) up += f.swing * (1 + Math.sin(age * freq + phase));
      if (f.bounce) up += f.bounce * Math.abs(Math.sin(age * freq + phase));
      hz.x = v.x + num(hz, 'dx') + num(hz, 'v', f.v) * age;
      hz.y = v.road - num(hz, 'top') - up;
      hz.data.age = age;
    },
    hurt: (hz) => box(hz),
  });
}

// The barn owl glides in at head height: a slide goes under it, a jump meets it.
flyer('owl', 'duck', 30, 13, { up: 27, swing: 1.5, freq: 3, v: -64, life: 8 });
// Bats weave up and down in a string, never lower than a slide: he stays down until the last one is past.
flyer('bat', 'duck', 14, 9, { up: 21, swing: 8, freq: 4.2, v: -58, life: 8 });
// A spare tyre from a lorry ahead, bouncing back along the roofs.
flyer('tyre', 'jump', 16, 16, { up: 0, bounce: 4, freq: 6, v: -72, life: 8 });
// A can out of a window, skipping along low.
flyer('can', 'jump', 9, 8, { up: 0, bounce: 4, freq: 9, v: -90, life: 6 });
// A plastic bag that floats at head height and takes its time.
flyer('bag', 'duck', 12, 12, { up: 27, swing: 2.5, freq: 2.2, v: -34, life: 12 });
// A pizza box off a motoboy's rack, sailing back flat. Where it flies is the level's choice.
flyer('pizza', 'duck', 16, 6, { up: 0, v: -120, life: 4 });
// A wheel spanner, thrown flat at head height.
flyer('spanner', 'duck', 18, 9, { up: 28, v: -150, life: 4 });

/** Something that rides on a vehicle and stays where it is on it. */
function rider(name: string, answer: Answer, w: number, h: number, hurts = true): void {
  registerHazard({
    name,
    answer,
    w,
    h,
    update: (hz, _dt, ctx) => {
      const v = vehicleOf(hz, ctx);
      setLive(hz, v !== undefined && !v.away && !v.gone);
      if (!v) return;
      hz.x = v.x + num(hz, 'dx');
      hz.y = v.road + v.drop - num(hz, 'top');
      hz.data.lane = v.def.lane;
    },
    hurt: (hz) => (hurts ? box(hz, 3) : []),
  });
}

// A black vulture hunched on a lorry's load. It does not move: it is in the way.
rider('urubu', 'jump', 16, 20);
// The caramel street dog of the city, now riding in a pickup bed. It snaps at whoever lands next to it.
rider('caramelo-bed', 'avoid', 30, 18);
// Bikes on a roof rack and gas bottles in a pickup bed: not places to land.
rider('bikes', 'avoid', 38, 19);
rider('gas', 'avoid', 34, 16);
// Fireflies hurt nobody. They hang where something is hidden.
rider('fireflies', 'none', 28, 24, false);

/**
 * Something that stands on the land and crosses the whole road. The land goes by fast, so
 * it is announced first: h.data.warn runs from 0 to 1 over the warning. It crosses each lane
 * at the same height above that lane's road, so its box is worked out for the lane he is in.
 */
function crossing(name: string, w: number, hurts: boolean): void {
  registerHazard({
    name,
    answer: hurts ? 'duck' : 'none',
    w,
    h: 120,
    update: (hz, _dt, ctx) => {
      const traffic = ctx.traffic;
      if (!traffic) return;
      const since = (ctx.clock ?? 0) - num(hz, 'at');
      hz.x = hz.def.x - traffic.def.roadSpeed * since;
      hz.y = laneRoad(traffic.def.road, ctx.lane ?? 0) - ROAD.bridgeClearance;
      hz.data.warn = since < -ROAD.landWarning || since > 0 ? 0 : 1 + since / ROAD.landWarning;
      hz.data.until = -since;
      setLive(hz, since > -ROAD.landWarning - 0.4 && since < 1.5);
    },
    hurt: (hz) => (hurts && hz.data.live ? [{ x: hz.x, y: hz.y - 120, w, h: 120 }] : []),
  });
}

// A footbridge, and the strings of flags of a town in June: both at lorry height.
crossing('bridge', 22, true);
crossing('bunting', 6, true);
// The canopy of a toll plaza, as low as the footbridge: in the lorry fight.
crossing('toll', 22, true);
// A road sign on the far verge. It is only there to be read.
crossing('sign', 40, false);

/**
 * The lapwing defends a spot on a roof. It hangs over the spot and calls, comes down on
 * it, sits there a moment and leaves. h.data.stage: 0 not yet, 1 hovering, 2 diving,
 * 3 sitting, 4 gone.
 */
registerHazard({
  name: 'quero',
  answer: 'avoid',
  w: 22,
  h: 16,
  update: (hz, _dt, ctx) => {
    const v = vehicleOf(hz, ctx);
    const age = ageOf(hz, ctx);
    const end = ROAD.queroHover + ROAD.queroDive + ROAD.queroSit;
    setLive(hz, v !== undefined && age >= 0 && age <= end + 1);
    if (!v) return;
    let above = 62;
    let stage = 0;
    if (age >= 0) stage = 1;
    if (age > ROAD.queroHover) {
      const u = Math.min(1, (age - ROAD.queroHover) / ROAD.queroDive);
      above = 62 * (1 - u * u);
      stage = u < 1 ? 2 : 3;
    }
    if (age > end) {
      above = (age - end) * 130;
      stage = 4;
    }
    hz.x = v.x + num(hz, 'dx') - hz.kind.w / 2 + (stage === 4 ? (age - end) * 90 : 0);
    hz.y = v.road - num(hz, 'top') - above;
    hz.data.stage = stage;
    hz.data.age = age;
  },
  hurt: (hz) => (hz.data.stage === 2 || hz.data.stage === 3 ? box(hz, 2) : []),
});

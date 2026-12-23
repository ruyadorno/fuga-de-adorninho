import type { Song } from '../notes';
import { buildBeach } from './beach';
import { buildChase } from './chase';
import { buildChoro } from './choro';
import { buildDawn } from './dawn';
import { buildForest } from './forest';
import { buildLorry } from './lorry';
import { buildMarchinha } from './marchinha';
import { buildRoad } from './road';
import { buildSamba } from './samba';
import { buildSurf } from './surf';

/** The running theme, built once: the office, the title and the scores. */
export const SURF = buildSurf();
/** The same tune out in the street, as a samba. */
export const SAMBA = buildSamba();
/** And under the helicopter. */
export const CHASE = buildChase();

/** The theme of the road by night, */
export const ROAD_SONG = buildRoad();
/** as a baião once the sun is up, */
export const DAWN = buildDawn();
/** and with the lorry on it. */
export const LORRY = buildLorry();

/** The theme of the forest on the trail, */
export const TRAIL = buildForest('trail');
/** where the trees close in, */
export const DEEP = buildForest('deep');
/** and with the jaguar after him. */
export const HUNT = buildForest('hunt');

/** The theme of the beach at midday, */
export const SAND = buildBeach('sand');
/** at sunset with the tide in, */
export const TIDE = buildBeach('tide');
/** with the excavator on it, */
export const OVERTIME = buildBeach('boss');
/** and by the fire when it is all over. */
export const LUAU = buildBeach('luau');

/**
 * Tunes being tried out for the office in place of the running theme. None is part of
 * the game yet: `?music=choro` or `?music=marchinha` in the address plays one where
 * the running theme would play in a phase.
 */
export const TAKES: Readonly<Record<string, Song>> = {
  choro: buildChoro(),
  marchinha: buildMarchinha(),
};

/** Each phase that has a variation of its own. The others play the theme of their scenario. */
const BY_PHASE: Readonly<Record<string, Song>> = {
  '1-2': SAMBA,
  '1-3': CHASE,
  '2-2': DAWN,
  '2-3': LORRY,
  '3-2': DEEP,
  '3-3': HUNT,
  '4-2': TIDE,
  '4-9': TIDE,
  '4-3': OVERTIME,
};

/** The music of a phase, by its id: "2-1" is the first phase of Scenario 2. */
export function songFor(phase: string): Song {
  return BY_PHASE[phase] ?? (phase.startsWith('4-') ? SAND : phase.startsWith('3-') ? TRAIL : phase.startsWith('2-') ? ROAD_SONG : SURF);
}

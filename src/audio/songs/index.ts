import type { Song } from '../notes';
import { buildChase } from './chase';
import { buildDawn } from './dawn';
import { buildLorry } from './lorry';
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

/** Each phase that has a variation of its own. The others play the theme of their scenario. */
const BY_PHASE: Readonly<Record<string, Song>> = {
  '1-2': SAMBA,
  '1-3': CHASE,
  '2-2': DAWN,
  '2-3': LORRY,
};

/** The music of a phase, by its id: "2-1" is the first phase of Scenario 2. */
export function songFor(phase: string): Song {
  return BY_PHASE[phase] ?? (phase.startsWith('2-') ? ROAD_SONG : SURF);
}

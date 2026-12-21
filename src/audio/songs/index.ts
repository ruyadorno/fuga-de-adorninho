import type { Song } from '../notes';
import { buildRoad } from './road';
import { buildSurf } from './surf';

/** The running theme, built once. */
export const SURF = buildSurf();

/** The theme of the road, and the same tune pushed harder for the lorry at the end of it. */
export const ROAD_SONG = buildRoad();
export const ROAD_BOSS_SONG: Song = { ...ROAD_SONG, name: `${ROAD_SONG.name} (boss)`, bpm: 204 };

/** The music of a phase, by its id: "2-1" is the first phase of Scenario 2. */
export function songFor(phase: string): Song {
  if (!phase.startsWith('2-')) return SURF;
  return phase === '2-3' ? ROAD_BOSS_SONG : ROAD_SONG;
}

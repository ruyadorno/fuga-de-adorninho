import type { Song } from '../notes';
import { buildAxe, buildIjexa, buildLuau } from './beach';
import { buildBoss } from './boss';
import { buildChoro } from './choro';
import { buildCarimbo, buildToada } from './forest';
import { buildMarchinha } from './marchinha';
import { buildBaiao, buildForro } from './road';
import { buildSamba } from './samba';

/**
 * The songs of the game, each built once. Every place has the rhythm of a part of
 * Brazil, and the boss has one tune that follows him through all four fights.
 */

/** The tune of the game: the title, the story it opens with and the scores. A carnival marchinha. */
export const THEME = buildMarchinha();

/** The office: a choro. */
export const CHORO = buildChoro();
/** The streets: a samba. */
export const SAMBA = buildSamba();

/** The road by night: a baião, */
export const BAIAO = buildBaiao();
/** and at dawn: a forró. */
export const FORRO = buildForro();

/** The trail: a carimbó, */
export const CARIMBO = buildCarimbo();
/** and the deep forest: a toada. */
export const TOADA = buildToada();

/** The beach at midday: an axé, */
export const AXE = buildAxe();
/** at sunset with the tide in: an ijexá, */
export const IJEXA = buildIjexa();
/** and by the fire when it is all over: the tune of the game as a bossa nova. */
export const LUAU = buildLuau();

/** The boss's tune, a little higher and faster at each fight. */
export const BOSS_AIR = buildBoss('air');
export const BOSS_ROAD = buildBoss('road');
export const BOSS_FOREST = buildBoss('forest');
export const BOSS_SAND = buildBoss('sand');

/** Each phase that does not play the first song of its scenario. */
const BY_PHASE: Readonly<Record<string, Song>> = {
  '1-2': SAMBA,
  '1-3': BOSS_AIR,
  '2-2': FORRO,
  '2-3': BOSS_ROAD,
  '3-2': TOADA,
  '3-3': BOSS_FOREST,
  '4-2': IJEXA,
  '4-9': IJEXA,
  '4-3': BOSS_SAND,
};

/** The first song of each scenario, which its test maps play too. */
const BY_SCENARIO: Readonly<Record<string, Song>> = { '2': BAIAO, '3': CARIMBO, '4': AXE };

/** The music of a phase, by its id: "2-1" is the first phase of Scenario 2. */
export function songFor(phase: string): Song {
  return BY_PHASE[phase] ?? BY_SCENARIO[phase.split('-')[0]!] ?? CHORO;
}

import { TUNING } from '../tuning';

/**
 * The phases of the game in the order they are played: the city, the road, the forest,
 * then the beach. The last one of a scenario is its boss.
 */
export const PHASES = ['1-1', '1-2', '1-3', '2-1', '2-2', '2-3', '3-1', '3-2', '3-3', '4-1', '4-2', '4-3'] as const;

export type PhaseId = (typeof PHASES)[number];

/** The helicopter fight has no map: its street is built in code. */
export const BOSS_PHASE: PhaseId = '1-3';

/** The lorry fight that ends Scenario 2. Like the helicopter's, its road is built in code. */
export const ROAD_BOSS_PHASE: PhaseId = '2-3';

/** The jaguar fight that ends Scenario 3, on a trail built in code. */
export const JUNGLE_BOSS_PHASE: PhaseId = '3-3';

/** The final fight that ends Scenario 4 and the game, on sand built in code. */
export const BEACH_BOSS_PHASE: PhaseId = '4-3';

const FIGHTS: readonly PhaseId[] = [BOSS_PHASE, ROAD_BOSS_PHASE, JUNGLE_BOSS_PHASE, BEACH_BOSS_PHASE];

/** Phases that load from a Tiled map in public/assets/levels. */
export const MAP_PHASES: readonly PhaseId[] = PHASES.filter((p) => !FIGHTS.includes(p));

/** Scenario 2 has no ground: its phases are moving traffic, and have rules and tests of their own. */
export function isRoad(id: string): boolean {
  return id.startsWith('2-');
}

/** Scenario 3 is the forest: trails written as the way through them, with tests of their own. */
export function isForest(id: string): boolean {
  return id.startsWith('3-');
}

/** Scenario 4 is the beach: written like the forest, with a kit of its own. */
export function isBeach(id: string): boolean {
  return id.startsWith('4-');
}

/**
 * Maps that are not part of the game and open by address only (`?level=2-0`): the test
 * road of Scenario 2, the test trail of Scenario 3 and the test beach of Scenario 4 (midday,
 * and 4-9 at sunset with the tide in). Cleared, they start again.
 */
export const SIDE_MAPS: readonly string[] = ['2-0', '3-0', '4-0', '4-9'];

/** The test beach is two maps, one for each hour: clearing one starts the other. */
const SIDE_AFTER: Readonly<Record<string, string>> = { '4-0': '4-9', '4-9': '4-0' };

/** What a map that is not part of the game leads to: itself, unless it is half of a pair. */
export function sideMapAfter(id: string): string {
  return SIDE_AFTER[id] ?? id;
}

/** The phase that follows, or nothing after the last one. */
export function nextPhase(id: string): PhaseId | undefined {
  const i = (PHASES as readonly string[]).indexOf(id);
  return i < 0 ? undefined : PHASES[i + 1];
}

/**
 * The lives taken into the phase after `id`: the ones left, plus the reward for clearing
 * it. The last phase has nothing after it, so it rewards nothing.
 */
export function livesAfter(id: string, lives: number): number {
  return nextPhase(id) ? lives + TUNING.clearLives : lives;
}

/** Every phase with a map hides this many hibiscus. */
export const FLOWERS_PER_PHASE = 3;

/** True when every hibiscus of the game has been found: `found` says how many a phase has given up at best. */
export function foundEveryFlower(found: (phase: string) => number): boolean {
  return MAP_PHASES.every((id) => found(id) >= FLOWERS_PER_PHASE);
}

/**
 * Every phase with a map has one heart, an extra life. True when the heart of every one of them
 * has been found: `found` says whether a phase's has, in any game played on the device.
 */
export function foundEveryHeart(found: (phase: string) => boolean): boolean {
  return MAP_PHASES.every((id) => found(id));
}

/** Every hibiscus there is in the game. */
export const FLOWERS_IN_GAME = MAP_PHASES.length * FLOWERS_PER_PHASE;

/**
 * The hibiscus of one game, of all there are, for its postcard: what that game found, and not
 * the best of every game played on the device, which is what the ending and the album go by.
 */
export function flowersOfGame(found: number): { found: number; total: number } {
  return { found: Math.max(0, Math.min(FLOWERS_IN_GAME, Math.floor(found))), total: FLOWERS_IN_GAME };
}

/** He leaves the office in shirt and tie, and tears them off on the way out of the door. */
export function outfitFor(id: string): 'office' | 'aloha' {
  return id === '1-1' ? 'office' : 'aloha';
}

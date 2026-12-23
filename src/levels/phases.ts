import { TUNING } from '../tuning';

/**
 * The phases of the game in the order they are played: the city, the road, then the
 * forest. The last one of a scenario is its boss.
 */
export const PHASES = ['1-1', '1-2', '1-3', '2-1', '2-2', '2-3', '3-1', '3-2', '3-3'] as const;

export type PhaseId = (typeof PHASES)[number];

/** The helicopter fight has no map: its street is built in code. */
export const BOSS_PHASE: PhaseId = '1-3';

/** The lorry fight that ends Scenario 2. Like the helicopter's, its road is built in code. */
export const ROAD_BOSS_PHASE: PhaseId = '2-3';

/** The jaguar fight that ends Scenario 3, on a trail built in code. */
export const JUNGLE_BOSS_PHASE: PhaseId = '3-3';

const FIGHTS: readonly PhaseId[] = [BOSS_PHASE, ROAD_BOSS_PHASE, JUNGLE_BOSS_PHASE];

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
 * and 4-9 at sunset with the tide in). The beach's own phases wait here too until the act is
 * whole. Cleared, they start again.
 */
export const SIDE_MAPS: readonly string[] = ['2-0', '3-0', '4-0', '4-9', '4-1', '4-2'];

/** The final fight, on sand built in code. It opens by address only (`?level=4-3`) until the act is whole. */
export const BEACH_BOSS_PHASE = '4-3';

/** Fights that are not part of the game yet. Cleared, they start again. */
export const SIDE_FIGHTS: readonly string[] = [BEACH_BOSS_PHASE];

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

/** He leaves the office in shirt and tie, and tears them off on the way out of the door. */
export function outfitFor(id: string): 'office' | 'aloha' {
  return id === '1-1' ? 'office' : 'aloha';
}

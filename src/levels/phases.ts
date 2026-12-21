import { TUNING } from '../tuning';

/** The phases of the game in the order they are played. The last one of a scenario is its boss. */
export const PHASES = ['1-1', '1-2', '1-3'] as const;

export type PhaseId = (typeof PHASES)[number];

/** The helicopter fight has no map: its street is built in code. */
export const BOSS_PHASE: PhaseId = '1-3';

/** Phases that load from a Tiled map in public/assets/levels. */
export const MAP_PHASES: readonly PhaseId[] = PHASES.filter((p) => p !== BOSS_PHASE);

/**
 * Maps that are not part of the game yet and open by address only (`?level=2-0`):
 * the test road of Scenario 2.
 */
export const SIDE_MAPS: readonly string[] = ['2-0', '2-1', '2-2'];

/** The lorry fight that ends Scenario 2. Like the helicopter's, its road is built in code. */
export const ROAD_BOSS_PHASE = '2-3';

/** Everything that opens by address only (`?level=2-3`) and starts again when it is cleared. */
export const SIDE_PHASES: readonly string[] = [...SIDE_MAPS, ROAD_BOSS_PHASE];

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

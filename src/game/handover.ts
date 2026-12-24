import { PHASES, livesAfter, nextPhase } from '../levels/phases';
import { type Made, withScore } from './playthrough';
import type { Sim, SimStart } from './sim';
import type { Spring } from './stickers';

/** What a phase has cost so far, for the album: only a phase picked up again from what the browser kept begins with any. */
export interface Cost {
  /** Played from its start, and not from a checkpoint after a game over. */
  whole: boolean;
  /** Lives lost in it, to a hit or to a fall. */
  lost: number;
  falls: number;
}

/** What a phase begins with: where it picks up from, and what is known of the game it belongs to. */
export interface PhaseStart extends SimStart {
  /** A phase id such as "1-1" (see src/levels/phases.ts), or "track" for the grey-box test track. */
  levelId?: string;
  /** True while the game is the one begun at the first phase, never continued. Left out, the phase decides. */
  oneGo?: boolean;
  /** The hibiscus this game found in the phases it has cleared so far, for its postcard. */
  found?: number;
  /**
   * True for a game begun from the title, and for everything that goes on from one. Only such a
   * game earns stickers, keeps its hibiscus and has a score for the board and for a postcard.
   * One begun in the middle by a shortcut in the address (`?level=4-3`) is for having a look.
   */
  counts?: boolean;
  /** What the phase has cost already, when it is one picked up again (src/game/saved.ts). Left out, nothing yet. */
  sofar?: Cost;
  /** The scores this game made before going back to zero, for the day it reaches the beach (src/game/playthrough.ts). Left out, none. */
  past?: readonly Made[];
  /** What this game has dived on to and been thrown off, for the album (`Spring` in src/game/stickers.ts). Left out, nothing yet. */
  sprung?: readonly Spring[];
}

/** What the scene knows of the game being played, for handing it on. */
export interface GameNow {
  levelId: string;
  counts: boolean;
  oneGo: boolean;
  /** The hibiscus of the phases cleared before this one. */
  found: number;
  /** The scores it made before the one it has now (src/game/playthrough.ts). */
  past: readonly Made[];
  /** What it has dived on to and been thrown off so far. Left out, nothing. */
  sprung?: readonly Spring[];
}

/** What a game has dived on to goes on with it wherever it goes: a phase that has none is handed none. */
function dives(game: GameNow): { sprung?: readonly Spring[] } {
  return game.sprung?.length ? { sprung: game.sprung } : {};
}

/** A game begun from the title. */
export function newGame(): PhaseStart {
  return { levelId: PHASES[0], counts: true };
}

/** The phase after the one just cleared, or nothing when the game is won. Everything is carried on. */
export function afterClear(game: GameNow, sim: Sim): PhaseStart | undefined {
  const next = nextPhase(game.levelId);
  if (!next) return undefined;
  const { total, hibiscus } = sim.result();
  return { levelId: next, lives: livesAfter(game.levelId, sim.lives), score: total, coins: sim.coins, oneGo: game.oneGo, found: game.found + hibiscus, counts: game.counts, past: game.past, ...dives(game) };
}

/**
 * After a game over: fresh lives, the same phase from its last checkpoint, and the score starts
 * over. The score it had is one the playthrough made: `signed` when SHARE SCORE put it on the board.
 */
export function afterGameOver(game: GameNow, sim: Sim, signed = false): PhaseStart {
  return { levelId: game.levelId, checkpoint: sim.checkpoint, flowers: sim.flowersKept(), oneGo: false, found: game.found, counts: game.counts, past: withScore(game.past, sim.score, signed), ...dives(game) };
}

/** RESTART in the pause menu: the same phase from its beginning, with fresh lives and no score. `lost` is the score it had. */
export function afterRestart(game: GameNow, lost = 0): PhaseStart {
  return { levelId: game.levelId, found: game.found, counts: game.counts, past: withScore(game.past, lost), ...dives(game) };
}

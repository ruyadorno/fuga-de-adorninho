import { FLOWERS_IN_GAME, PHASES, type PhaseId } from '../levels/phases';
import type { Cost, GameNow, PhaseStart } from './handover';
import { type Made, cleanPast } from './playthrough';
import type { Sim } from './sim';
import { type Spring, cleanSprung } from './stickers';

/**
 * A game that is not over yet, as the browser keeps it between visits (`storage.run`): the phase
 * and the last checkpoint passed in it, and what he had there. The title offers to go on with it,
 * so that a page opened again, for whatever reason, loses a stretch at most.
 *
 * It is kept in the browser and never in the address: an address can be typed, and nobody is to
 * start where they like by typing one.
 *
 * What is kept is always a place the game itself would put him back at, with what the game would
 * give him there, so opening the page again is never a better move than playing on:
 *  - the score, the pão de queijo and the clock are those of the moment he passed the checkpoint,
 *    and what lies after it pays again only because it is played again;
 *  - a life lost since then is lost in what is kept too, at once;
 *  - a life found since then is not kept, because the thing that gave it is back in its place.
 */
export interface SavedRun {
  /** The shape of this record. Another number is a record from another version, and is dropped. */
  v: 1;
  levelId: PhaseId;
  /** The game is won: only the ending is left to see, and the score to sign. */
  won: boolean;
  /** The last checkpoint passed in the phase, or -1 for its beginning. */
  checkpoint: number;
  /** The hibiscus found before that checkpoint, by their place in the level's list. */
  flowers: number[];
  /** None left is a game over that has not chosen yet between going on and ending. */
  lives: number;
  score: number;
  coins: number;
  /** The seconds of the phase played by then, for its time bonus. Left out, the checkpoint decides, as it does after a game over. */
  time?: number;
  oneGo: boolean;
  /** The hibiscus of the phases cleared before this one. */
  found: number;
  /** What the phase has cost so far, for the album (`Cost` in src/game/handover.ts). */
  whole: boolean;
  lost: number;
  falls: number;
  /** The scores the game made before going back to zero (src/game/playthrough.ts). A record from before they were kept has none. */
  past: Made[];
  /** What the game had dived on to and been thrown off by then, for the album. A record from before it was kept has none. */
  sprung?: Spring[];
}

const VERSION = 1;
/** More than a game can hold of each, so that a record written by hand cannot ask for the absurd. */
const MOST = { lives: 99, score: 9_999_999, coins: 9_999, checkpoint: 99, time: 36_000, lost: 9_999 };

/**
 * The game as it stands at the place a fall would put him back at. Right when a phase begins and
 * right when a checkpoint is passed, that is the game exactly as it is.
 */
export function runAt(game: GameNow, sim: Sim, cost: Cost): SavedRun {
  return {
    v: VERSION,
    levelId: game.levelId as PhaseId,
    won: false,
    checkpoint: sim.checkpoint,
    flowers: sim.flowersKept(),
    lives: Math.max(0, sim.lives),
    score: Math.floor(sim.score),
    coins: sim.coins,
    time: sim.time,
    oneGo: game.oneGo,
    found: game.found,
    whole: cost.whole,
    lost: cost.lost,
    falls: cost.falls,
    past: [...game.past],
    ...dived(game.sprung),
  };
}

/**
 * A phase about to begin, as the game hands it on: the next one, kept from the count-up of the one
 * before it, or the same one again after a game over. `fresh` is the lives of a start that names none.
 */
export function runFrom(start: PhaseStart, fresh: number): SavedRun | undefined {
  if (!isPhase(start.levelId) || start.counts !== true) return undefined;
  const checkpoint = start.checkpoint ?? -1;
  return {
    v: VERSION,
    levelId: start.levelId,
    won: false,
    checkpoint,
    flowers: [...(start.flowers ?? [])],
    lives: start.lives ?? fresh,
    score: start.score ?? 0,
    coins: start.coins ?? 0,
    time: start.time,
    oneGo: start.oneGo === true,
    found: start.found ?? 0,
    whole: start.sofar?.whole ?? checkpoint < 0,
    lost: start.sofar?.lost ?? 0,
    falls: start.sofar?.falls ?? 0,
    past: [...(start.past ?? [])],
    ...dived(start.sprung),
  };
}

/** The game won, with its last score, the ones before it and every hibiscus it found. */
export function runWon(game: GameNow, total: number, found: number): SavedRun {
  return { v: VERSION, levelId: game.levelId as PhaseId, won: true, checkpoint: -1, flowers: [], lives: 1, score: Math.floor(total), coins: 0, oneGo: game.oneGo, found, whole: false, lost: 0, falls: 0, past: [...game.past], ...dived(game.sprung) };
}

/**
 * A life lost since the checkpoint that is kept. `left` is what he has now: while he has any, what
 * is kept has one at least (he may have found a life since, which is not kept), and when he has
 * none it is a game over.
 */
export function runAfterLoss(run: SavedRun, left: number, fell: boolean): SavedRun {
  return { ...run, lives: left > 0 ? Math.max(1, run.lives - 1) : 0, lost: run.lost + 1, falls: run.falls + (fell ? 1 : 0) };
}

/** What a phase picked up from what is kept begins with. */
export function startOf(run: SavedRun): PhaseStart {
  return {
    levelId: run.levelId,
    counts: true,
    checkpoint: run.checkpoint,
    flowers: run.flowers,
    lives: run.lives,
    score: run.score,
    coins: run.coins,
    time: run.time,
    oneGo: run.oneGo,
    found: run.found,
    sofar: { whole: run.whole, lost: run.lost, falls: run.falls },
    past: run.past,
    ...dived(run.sprung),
  };
}

/** What a game has dived on to, as a record keeps it: left out while there is nothing. */
function dived(sprung: readonly Spring[] | undefined): { sprung?: Spring[] } {
  return sprung?.length ? { sprung: [...sprung] } : {};
}

function isPhase(id: unknown): id is PhaseId {
  return typeof id === 'string' && (PHASES as readonly string[]).includes(id);
}

const whole = (v: unknown, min: number, max: number): v is number => typeof v === 'number' && Number.isInteger(v) && v >= min && v <= max;

/** Whatever came out of storage, as a game to go on with, or nothing when it is not one. */
export function cleanRun(raw: unknown): SavedRun | undefined {
  if (typeof raw !== 'object' || raw === null) return undefined;
  const r = raw as Record<string, unknown>;
  if (r.v !== VERSION || !isPhase(r.levelId)) return undefined;
  if (typeof r.won !== 'boolean' || typeof r.oneGo !== 'boolean' || typeof r.whole !== 'boolean') return undefined;
  if (!whole(r.checkpoint, -1, MOST.checkpoint) || !whole(r.lives, 0, MOST.lives) || !whole(r.score, 0, MOST.score) || !whole(r.coins, 0, MOST.coins)) return undefined;
  if (!whole(r.found, 0, FLOWERS_IN_GAME) || !whole(r.lost, 0, MOST.lost) || !whole(r.falls, 0, MOST.lost)) return undefined;
  if (r.time !== undefined && (typeof r.time !== 'number' || !(r.time >= 0 && r.time <= MOST.time))) return undefined;
  if (!Array.isArray(r.flowers) || r.flowers.length > 99 || !r.flowers.every((i) => whole(i, 0, 9_999))) return undefined;
  // Only the last phase can be won.
  if (r.won && r.levelId !== PHASES[PHASES.length - 1]) return undefined;
  const past = r.past === undefined ? [] : cleanPast(r.past);
  if (!past) return undefined;
  return {
    v: VERSION,
    levelId: r.levelId,
    won: r.won,
    checkpoint: r.checkpoint,
    flowers: r.flowers as number[],
    lives: r.lives,
    score: r.score,
    coins: r.coins,
    time: r.time,
    oneGo: r.oneGo,
    found: r.found,
    whole: r.whole,
    lost: r.lost,
    falls: r.falls,
    past,
    ...dived(cleanSprung(r.sprung)),
  };
}

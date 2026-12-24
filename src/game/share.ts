import { PHASES } from '../levels/phases';
import { STR } from '../strings';

/**
 * What a run turns into when it is shared: a heading, a row of marks for each scenario, a
 * sentence, and a link that dares whoever opens it. Pure text in, pure text out; the picture is painted elsewhere.
 */

/**
 * Where a run ended, as far as a postcard cares: one of the four scenarios, or the ending. The
 * city has two cards: back at the desk for a game that ended there, and the street for a score
 * shared from a game that goes on.
 */
export const PLACES = ['city', 'road', 'forest', 'beach', 'ending', 'street'] as const;
export type Place = (typeof PLACES)[number];

/** The end of a run: who, how many points, and how far. */
export interface RunEnd {
  name: string;
  score: number;
  /** The phase the run ended in. */
  phase: string;
  /** True when it ended by winning the game. */
  finished: boolean;
  /** True when the score was kept and shared at a game over, and the game went on from there. */
  going?: boolean;
  /** True when the score is the best of several the playthrough made (src/game/playthrough.ts): a game won that was continued on the way. */
  top?: boolean;
}

/** A friend's score, carried by the link they shared. */
export interface Dare {
  name: string;
  score: number;
}

const SCENARIOS = 4;
const PER_SCENARIO = PHASES.length / SCENARIOS;
const MARKS = ['🏢', '🛣️', '🌴', '🏖️'] as const;
/** A link is typed by hand sooner or later, so a score in one is kept within what the board can show. */
const MOST = 9999999;

/** How many phases the run cleared, from none to all twelve. */
export function phasesCleared(run: Pick<RunEnd, 'phase' | 'finished'>): number {
  if (run.finished) return PHASES.length;
  return Math.max(0, (PHASES as readonly string[]).indexOf(run.phase));
}

export function placeOf(run: Pick<RunEnd, 'phase' | 'finished' | 'going'>): Place {
  if (run.finished) return 'ending';
  const scenario = Math.min(SCENARIOS - 1, Math.floor(phasesCleared(run) / PER_SCENARIO));
  // Nobody is back at his desk while the game goes on.
  if (scenario === 0 && run.going) return 'street';
  return PLACES[scenario]!;
}

/** A phase cleared, and the number of one that is still to clear. */
const CLEARED = '✅';
const keycap = (n: number): string => `${n}\uFE0F\u20E3`;

/**
 * The twelve phases, a scenario to a row: its mark, then a tick for each phase cleared and its
 * number for each one that is not. How far the run went, and nothing else about it.
 */
export function progressRows(run: Pick<RunEnd, 'phase' | 'finished'>): string[] {
  const cleared = phasesCleared(run);
  return MARKS.map((mark, s) => mark + Array.from({ length: PER_SCENARIO }, (_, i) => (s * PER_SCENARIO + i < cleared ? CLEARED : keycap(i + 1))).join(''));
}

/** 48200 as "48,200", or "48.200" where the language writes it so: the same on every device. */
export function points(score: number, thousands: string = STR.thousands): string {
  return String(Math.max(0, Math.floor(score))).replace(/\B(?=(\d{3})+(?!\d))/g, thousands);
}

/** The game's address with a dare in it. */
export function dareUrl(base: string, dare: Dare): string {
  return `${base}?beat=${Math.max(0, Math.floor(dare.score))}&by=${dare.name}`;
}

/** The dare in an address, if it has a good one: `?beat=48200&by=RUY`. */
export function parseDare(search: string): Dare | undefined {
  const params = new URLSearchParams(search);
  const name = params.get('by') ?? '';
  const raw = params.get('beat') ?? '';
  if (!/^[A-Z]{3}$/.test(name) || !/^\d{1,7}$/.test(raw)) return undefined;
  const score = Number(raw);
  return score > 0 && score <= MOST ? { name, score } : undefined;
}

function fill(template: string, values: Record<string, string | number>): string {
  return template.replace(/\{(\w+)\}/g, (whole, key: string) => (key in values ? String(values[key]) : whole));
}

/**
 * The text that goes out with a run's postcard. `beaten` is the friend whose dare this run
 * answered, when it did.
 */
export function runText(run: RunEnd, flowers: { found: number; total: number }, base: string, beaten?: Dare): string {
  const line = fill(run.top ? STR.share.runTop : STR.share.run, { reached: STR.share.reached[placeOf(run)], score: points(run.score), found: flowers.found, total: flowers.total });
  const call = beaten ? fill(STR.share.beatYou, { name: beaten.name }) : STR.share.beat;
  return [STR.share.heading, ...progressRows(run), '', line, `${call} ${dareUrl(base, run)}`].join('\n');
}

/** The text that shares the game itself, with no run. */
export function gameText(base: string): string {
  return `${STR.share.game} ${base}`;
}

/** The text that goes out with one sticker. Its own page shows its picture in the chat. */
export function stickerText(name: string, count: number, total: number, pageUrl: string): string {
  return `${fill(STR.share.sticker, { name, count, total })} ${STR.share.play} ${pageUrl}`;
}

export { fill };

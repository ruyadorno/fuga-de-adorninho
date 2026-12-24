/** The local high score board. Pure data in, pure data out; saving it is someone else's job. */
export interface ScoreEntry {
  /** Three capital letters. */
  name: string;
  score: number;
  /** The day the game was played, as YYYY-MM-DD. */
  date: string;
}

/** Rows on the board screen. */
export const BOARD_SHOWN = 10;
/** Rows kept, so a game outside the top ten can still be told its rank. */
export const BOARD_KEPT = 50;

function isEntry(v: unknown): v is ScoreEntry {
  if (typeof v !== 'object' || v === null) return false;
  const e = v as Record<string, unknown>;
  return typeof e.name === 'string' && /^[A-Z]{3}$/.test(e.name) && typeof e.score === 'number' && Number.isFinite(e.score) && typeof e.date === 'string';
}

/** Whatever came out of storage, as a clean board: bad rows dropped, best score first. */
export function cleanBoard(raw: unknown): ScoreEntry[] {
  if (!Array.isArray(raw)) return [];
  const rows = raw.filter(isEntry).map((e) => ({ name: e.name, score: Math.max(0, Math.floor(e.score)), date: e.date }));
  rows.sort((a, b) => b.score - a.score);
  return rows.slice(0, BOARD_KEPT);
}

/**
 * Adds a game to the board. Returns the new board and the game's rank, counted from 1.
 * A tie goes below the older score. A rank past the kept rows means it was not kept.
 */
export function addScore(board: readonly ScoreEntry[], entry: ScoreEntry): { board: ScoreEntry[]; rank: number } {
  const at = board.findIndex((e) => e.score < entry.score);
  const index = at === -1 ? board.length : at;
  const next = [...board.slice(0, index), entry, ...board.slice(index)].slice(0, BOARD_KEPT);
  return { board: next, rank: index + 1 };
}

/** Where a score stands on the board, counted from 1, or 0 when no row has it. */
export function rankOf(board: readonly ScoreEntry[], score: number): number {
  return board.findIndex((e) => e.score === score) + 1;
}

const MONTHS = ['JAN', 'FEB', 'MAR', 'APR', 'MAY', 'JUN', 'JUL', 'AUG', 'SEP', 'OCT', 'NOV', 'DEC'];

/** "2026-12-20" as "20 DEC", short enough for a board row. `months` are the twelve of another language. */
export function shortDate(iso: string, months: readonly string[] = MONTHS): string {
  const m = /^(\d{4})-(\d{2})-(\d{2})/.exec(iso);
  const month = m ? months[Number(m[2]) - 1] : undefined;
  return m && month ? `${m[3]} ${month}` : '';
}

/** Today as YYYY-MM-DD in local time. */
export function isoDay(now: Date = new Date()): string {
  const p = (n: number): string => String(n).padStart(2, '0');
  return `${now.getFullYear()}-${p(now.getMonth() + 1)}-${p(now.getDate())}`;
}

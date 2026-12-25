/**
 * The scores of one playthrough: a game from its first phase to its end, whether that is the
 * beach or END GAME on a game over. A game over that goes on puts the score back at zero, and
 * so does RESTART in the pause menu, so a playthrough can make several scores. Each is kept
 * here as the game goes on, because the game that reaches the beach signs the best of them
 * and not just the last. A game ended on the way signs the score it had, as ever.
 *
 * Pure data in, pure data out: the game hands the list on from phase to phase (`PhaseStart`)
 * and the browser keeps it with the game (src/game/saved.ts).
 */
export interface Made {
  score: number;
  /** True when it went on the board at the time, by SHARE SCORE. */
  signed: boolean;
}

/** More scores than this and the lowest is let go: it could not be the best one anyway. */
export const MOST_MADE = 99;
/** More than a game can make, so that a record written by hand cannot ask for the absurd. */
const MOST_SCORE = 9_999_999;

/** The list with one score more: the one the game had when it went back to zero. A game that had made nothing adds nothing. */
export function withScore(past: readonly Made[], score: number, signed = false): Made[] {
  const made = Math.max(0, Math.floor(score));
  if (made <= 0) return [...past];
  const next = [...past, { score: made, signed }];
  while (next.length > MOST_MADE) next.splice(next.indexOf(next.reduce((low, m) => (m.score < low.score ? m : low))), 1);
  return next;
}

export interface Top {
  score: number;
  /** True when the playthrough made more than this one score, so that "top" says something. */
  several: boolean;
  /** True when this score is on the board already. */
  signed: boolean;
}

/** The best score of a playthrough that ends with `last` in hand. */
export function topOf(past: readonly Made[], last: number): Top {
  const now = Math.max(0, Math.floor(last));
  const several = past.length > 0;
  let best: Made | undefined;
  // Of two scores the same, the one on the board is the one to point at.
  for (const m of past) if (!best || m.score > best.score || (m.score === best.score && m.signed && !best.signed)) best = m;
  if (!best || now > best.score || (now === best.score && !best.signed)) return { score: now, several, signed: false };
  return { score: best.score, several, signed: best.signed };
}

/** Whatever came out of storage, as the scores of a playthrough, or nothing when it is not that. */
export function cleanPast(raw: unknown): Made[] | undefined {
  if (!Array.isArray(raw) || raw.length > MOST_MADE) return undefined;
  const past: Made[] = [];
  for (const v of raw) {
    if (typeof v !== 'object' || v === null) return undefined;
    const m = v as Record<string, unknown>;
    if (typeof m.score !== 'number' || !Number.isInteger(m.score) || m.score <= 0 || m.score > MOST_SCORE || typeof m.signed !== 'boolean') return undefined;
    past.push({ score: m.score, signed: m.signed });
  }
  return past;
}

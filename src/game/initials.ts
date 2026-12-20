/** Entering three initials with three buttons: one moves back a letter, one forward, one confirms. */
export const LETTERS = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ';

export interface Initials {
  /** Index into LETTERS for each of the three places. */
  letters: [number, number, number];
  /** The place being edited: 0, 1 or 2. */
  pos: number;
  done: boolean;
}

export type InitialsAction = 'prev' | 'next' | 'confirm';

/** Starts on the last name used, so a returning player can confirm three times. */
export function startInitials(last = 'AAA'): Initials {
  const idx = (i: number): number => Math.max(0, LETTERS.indexOf(last[i] ?? 'A'));
  return { letters: [idx(0), idx(1), idx(2)], pos: 0, done: false };
}

export function stepInitials(s: Initials, action: InitialsAction): Initials {
  if (s.done) return s;
  if (action === 'confirm') {
    return s.pos >= 2 ? { ...s, done: true } : { ...s, pos: s.pos + 1 };
  }
  const n = LETTERS.length;
  const letters: [number, number, number] = [...s.letters];
  letters[s.pos] = (letters[s.pos]! + (action === 'next' ? 1 : n - 1)) % n;
  return { ...s, letters };
}

export function initialsText(s: Initials): string {
  return s.letters.map((i) => LETTERS[i]).join('');
}

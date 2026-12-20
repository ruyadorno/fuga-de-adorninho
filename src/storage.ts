import { type ScoreEntry, cleanBoard } from './game/leaderboard';

/**
 * What the game remembers between visits, in the browser's localStorage.
 * Every read and write is guarded: private browsing or a full disk must never stop a game.
 */
const PREFIX = 'adorninhos-escape.';

function read(key: string): unknown {
  try {
    const raw = localStorage.getItem(PREFIX + key);
    return raw === null ? undefined : JSON.parse(raw);
  } catch {
    return undefined;
  }
}

function write(key: string, value: unknown): void {
  try {
    localStorage.setItem(PREFIX + key, JSON.stringify(value));
  } catch {
    // nothing to do: the game goes on without saving
  }
}

export const storage = {
  board: (): ScoreEntry[] => cleanBoard(read('board')),
  saveBoard: (board: ScoreEntry[]): void => write('board', board),

  lastName: (): string => {
    const v = read('name');
    return typeof v === 'string' && /^[A-Z]{3}$/.test(v) ? v : 'AAA';
  },
  saveLastName: (name: string): void => write('name', name),

  seenStory: (): boolean => read('story') === true,
  saveSeenStory: (): void => write('story', true),

  sound: (): boolean => read('sound') !== false,
  saveSound: (on: boolean): void => write('sound', on),
  music: (): boolean => read('music') !== false,
  saveMusic: (on: boolean): void => write('music', on),

  /** The most hibiscus found in one run of a phase, by phase id. */
  flowers: (phase: string): number => {
    const v = read('flowers');
    const n = typeof v === 'object' && v !== null ? (v as Record<string, unknown>)[phase] : undefined;
    return typeof n === 'number' ? n : 0;
  },
  saveFlowers: (phase: string, found: number): void => {
    const v = read('flowers');
    const all = typeof v === 'object' && v !== null ? (v as Record<string, number>) : {};
    if (found > (all[phase] ?? 0)) write('flowers', { ...all, [phase]: found });
  },
};

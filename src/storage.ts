import { type ScoreEntry, cleanBoard } from './game/leaderboard';
import { type SavedRun, cleanRun } from './game/saved';
import type { Dare } from './game/share';
import { type Album, type StickerId, cleanAlbum, paste } from './game/stickers';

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

  /** The language chosen in the menu, if one was: until then the browser's own decides (src/strings.ts). */
  lang: (): string | undefined => {
    const v = read('lang');
    return typeof v === 'string' ? v : undefined;
  },
  /** True when the choice was kept, which private browsing may refuse. */
  saveLang: (lang: string): boolean => {
    write('lang', lang);
    return read('lang') === lang;
  },

  sound: (): boolean => read('sound') !== false,
  saveSound: (on: boolean): void => write('sound', on),
  music: (): boolean => read('music') !== false,
  saveMusic: (on: boolean): void => write('music', on),

  /** The friend whose dare came with a shared link, until it is beaten. */
  dare: (): Dare | undefined => {
    const v = read('dare');
    if (typeof v !== 'object' || v === null) return undefined;
    const d = v as Record<string, unknown>;
    return typeof d.name === 'string' && /^[A-Z]{3}$/.test(d.name) && typeof d.score === 'number' && d.score > 0 ? { name: d.name, score: d.score } : undefined;
  },
  saveDare: (dare: Dare | undefined): void => write('dare', dare ?? null),

  /** The game that is not over yet, if there is one, for the title to offer (src/game/saved.ts). */
  run: (): SavedRun | undefined => cleanRun(read('run')),
  /** Keeps a game to go on with, or forgets the one kept. */
  saveRun: (run: SavedRun | undefined): void => write('run', run ?? null),

  album: (): Album => cleanAlbum(read('album')),
  /** Pastes stickers into the album. Returns the ones that are new, which is what there is to celebrate. */
  pasteStickers: (ids: readonly StickerId[], day: string): StickerId[] => {
    if (ids.length === 0) return [];
    const { album, fresh } = paste(cleanAlbum(read('album')), ids, day);
    if (fresh.length > 0) write('album', album);
    return fresh;
  },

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

  /** Whether the heart of a phase, its extra life, has ever been found, by phase id. */
  heart: (phase: string): boolean => {
    const v = read('hearts');
    return Array.isArray(v) && v.includes(phase);
  },
  saveHeart: (phase: string): void => {
    const v = read('hearts');
    const all = Array.isArray(v) ? v.filter((p): p is string => typeof p === 'string') : [];
    if (!all.includes(phase)) write('hearts', [...all, phase]);
  },
};

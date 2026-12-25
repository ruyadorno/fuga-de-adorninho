import { BEACH_BOSS_PHASE, BOSS_PHASE, JUNGLE_BOSS_PHASE, PHASES, ROAD_BOSS_PHASE } from '../levels/phases';
import { STICKER } from '../tuning';

/**
 * The sticker album: the game's achievements. This file says which stickers there are and what
 * earns each one. It knows nothing of the screen; the scenes tell it what happened.
 */
export type StickerKind = 'journey' | 'skill' | 'collection' | 'secret';

/** Every sticker, in the order of the album's pages. Names and words are in src/strings.ts. */
export const STICKERS = [
  { id: 'today', kind: 'journey' },
  { id: 'rotor', kind: 'journey' },
  { id: 'road', kind: 'journey' },
  { id: 'kitty', kind: 'journey' },
  { id: 'beach', kind: 'journey' },
  { id: 'scratch', kind: 'skill' },
  { id: 'claw', kind: 'skill' },
  { id: 'early', kind: 'skill' },
  { id: 'dry', kind: 'skill' },
  { id: 'ticket', kind: 'skill' },
  { id: 'figures', kind: 'skill' },
  { id: 'cafe', kind: 'skill' },
  { id: 'first', kind: 'collection' },
  { id: 'bouquet', kind: 'collection' },
  { id: 'garden', kind: 'collection' },
  { id: 'rotten', kind: 'collection' },
  { id: 'desk', kind: 'secret' },
  { id: 'caramelo', kind: 'secret' },
  { id: 'hearts', kind: 'secret' },
  { id: 'pula', kind: 'secret' },
] as const satisfies ReadonlyArray<{ id: string; kind: StickerKind }>;

export type StickerId = (typeof STICKERS)[number]['id'];

/** The side of one sticker on the sheet (tools/art/stickers.py), in game pixels, and how many stand in a row. */
export const STICKER_SIDE = 38;
export const STICKER_COLUMNS = 5;

/** Where a sticker is on the sheet, counted from 0. */
export function stickerIndex(id: StickerId): number {
  return STICKERS.findIndex((s) => s.id === id);
}

export function isSticker(id: string): id is StickerId {
  return STICKERS.some((s) => s.id === id);
}

/** A secret sticker shows as a question mark until it is earned. */
export function isSecret(id: StickerId): boolean {
  return STICKERS.find((s) => s.id === id)?.kind === 'secret';
}

/** The phase whose end gives each sticker of the journey. */
const JOURNEY: Readonly<Record<string, StickerId>> = {
  [PHASES[0]]: 'today',
  [BOSS_PHASE]: 'rotor',
  [ROAD_BOSS_PHASE]: 'road',
  [JUNGLE_BOSS_PHASE]: 'kitty',
  [BEACH_BOSS_PHASE]: 'beach',
};

const HIGH_TIDE = '4-2';

/** A phase cleared, as the album needs to hear it. */
export interface PhaseEnd {
  phase: string;
  boss: boolean;
  /** Played from its start, and not from a checkpoint after a game over. */
  whole: boolean;
  /** Lives lost in it, to a hit or to a fall. */
  livesLost: number;
  falls: number;
  /** Seconds it took beyond the phase's fast time (`Level.fastTime`). Infinity for a phase that has none. */
  secondsOverFast: number;
  flowers: number;
  flowersTotal: number;
  pao: number;
  paoTotal: number;
  /** The run's score, with this phase's bonuses in it. */
  total: number;
  /** The run began at the first phase and was never continued. */
  oneGo: boolean;
  /** Every hibiscus of the game has been found, this phase's counted. */
  everyFlower: boolean;
}

export function forPhaseClear(e: PhaseEnd): StickerId[] {
  const got: StickerId[] = [];
  const journey = JOURNEY[e.phase];
  if (journey) got.push(journey);
  const clean = e.whole && e.livesLost === 0;
  if (clean) got.push(e.boss ? 'claw' : 'scratch');
  if (!e.boss && e.whole && e.secondsOverFast <= STICKER.early) got.push('early');
  if (e.phase === HIGH_TIDE && e.whole && e.falls === 0) got.push('dry');
  if (e.total >= STICKER.figures) got.push('figures');
  if (e.paoTotal > 0 && e.pao >= e.paoTotal) got.push('cafe');
  if (e.flowersTotal > 0 && e.flowers >= e.flowersTotal) got.push('bouquet');
  if (e.everyFlower) got.push('garden');
  if (e.phase === BEACH_BOSS_PHASE && e.oneGo) got.push('ticket');
  return got;
}

export function forGameOver(phase: string, score: number): StickerId[] {
  const got: StickerId[] = [];
  if (phase === PHASES[0]) got.push('desk');
  if (score >= STICKER.figures) got.push('figures');
  return got;
}

/** A life lost to something, by the name of its kind. The dog rides in a pick-up on the road, too. */
export function forHit(by: string): StickerId[] {
  return by.startsWith('caramelo') ? ['caramelo'] : [];
}

/** A hibiscus taken. `sinceBreak` is how long ago he broke a rotten bough, when he has. */
export function forFlower(sinceBreak?: number): StickerId[] {
  return sinceBreak !== undefined && sinceBreak <= STICKER.rottenWindow ? ['first', 'rotten'] : ['first'];
}

/**
 * What throws him higher when he dives on to it: there is one kind on the road, one in the forest
 * and one on the beach. The office and the city have nothing of the kind.
 */
export const SPRINGS = ['mattress', 'hammock', 'parasol'] as const;
export type Spring = (typeof SPRINGS)[number];

const SPRING_OF: Readonly<Record<string, Spring>> = { 2: 'mattress', 3: 'hammock', 4: 'parasol' };

/** What a dive bounced him off in a phase, by the scenario the phase is in. */
export function springOf(phase: string): Spring | undefined {
  return SPRING_OF[phase.charAt(0)];
}

/** `sprung` with one more in it. The same list when it was there already. */
export function withSpring(sprung: readonly Spring[], on: Spring): readonly Spring[] {
  return sprung.includes(on) ? sprung : SPRINGS.filter((s) => s === on || sprung.includes(s));
}

/** A dive that bounced. `sprung` is everything this game has dived on to, the last one counted. */
export function forSpring(sprung: readonly Spring[]): StickerId[] {
  return SPRINGS.every((s) => sprung.includes(s)) ? ['pula'] : [];
}

/** Whatever came out of storage, as a list of what a game dived on to. */
export function cleanSprung(raw: unknown): Spring[] {
  return Array.isArray(raw) ? SPRINGS.filter((s) => raw.includes(s)) : [];
}

/** A heart taken. `every` says whether the heart of every phase has now been found, in this game or in one before it. */
export function forHeart(every: boolean): StickerId[] {
  return every ? ['hearts'] : [];
}

/** The stickers earned so far, each with the day it was earned (YYYY-MM-DD). */
export type Album = Readonly<Partial<Record<StickerId, string>>>;

/** Whatever came out of storage, as a clean album. */
export function cleanAlbum(raw: unknown): Album {
  const album: Partial<Record<StickerId, string>> = {};
  if (typeof raw !== 'object' || raw === null) return album;
  for (const [id, day] of Object.entries(raw as Record<string, unknown>)) {
    if (isSticker(id) && typeof day === 'string') album[id] = day;
  }
  return album;
}

/** Pastes stickers in. Returns the new album and the ones that were not there before, in the album's order. */
export function paste(album: Album, ids: readonly StickerId[], day: string): { album: Album; fresh: StickerId[] } {
  const fresh = STICKERS.map((s) => s.id).filter((id) => ids.includes(id) && album[id] === undefined);
  if (fresh.length === 0) return { album, fresh };
  const next: Partial<Record<StickerId, string>> = { ...album };
  for (const id of fresh) next[id] = day;
  return { album: next, fresh };
}

export function countStickers(album: Album): number {
  return STICKERS.filter((s) => album[s.id] !== undefined).length;
}

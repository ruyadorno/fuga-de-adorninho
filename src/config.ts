import { version } from '../package.json';

/** Sizes of the play view. The whole game is laid out in these game pixels. */
export const TILE = 16;
export const VIEW_TILES = 15;
export const VIEW = TILE * VIEW_TILES; // 240 game pixels, a square

export const GAME_TITLE = "Adorninho's Escape";
/**
 * The game's version, as the title shows it in its corner. It is the `version` of package.json and
 * follows semver: the number is changed there and nowhere else (README, Versions).
 */
export const VERSION = `v${version}`;
export const HOME_URL = 'https://ruyadorno.com';
/** Where the game lives. Every shared link points here, wherever the game was played. */
export const GAME_URL = 'https://ruyadorno.com/fuga-de-adorninho/';
/**
 * The address people read and type: on the title, on a postcard. It is Adorninho's own site,
 * which leads to the game, and `adorninho.com/fuga-de-adorninho` forwards to it. It is only ever
 * written, never a link: a link is `GAME_URL`, where the scores and stickers of whoever plays are.
 */
export const SHOWN_ADDRESS = 'adorninho.com';
/**
 * The visit counter's address, `https://<code>.goatcounter.com/count`, where <code> is the one
 * chosen when the GoatCounter account was opened. Empty counts nothing and asks nothing of
 * anybody. It is the one address in the project that is not on ruyadorno.com (src/counter.ts).
 * The account also counts the landing page of adorninho.com: the game is told apart there by
 * the domain in front of its pages' names (`visitPath` in src/game/counter.ts), and its events
 * by their name (`eventPath`).
 */
export const COUNTER: string = 'https://adorninho.goatcounter.com/count';

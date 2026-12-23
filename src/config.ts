/** Sizes of the play view. The whole game is laid out in these game pixels. */
export const TILE = 16;
export const VIEW_TILES = 15;
export const VIEW = TILE * VIEW_TILES; // 240 game pixels, a square

export const GAME_TITLE = "Adorninho's Escape";
export const HOME_URL = 'https://ruyadorno.com';
/** Where the game lives. Every shared link points here, wherever the game was played. */
export const GAME_URL = 'https://ruyadorno.com/fuga-de-adorninho/';
/**
 * The visit counter's address, `https://<code>.goatcounter.com/count`, where <code> is the one
 * chosen when the GoatCounter account was opened. Empty counts nothing and asks nothing of
 * anybody. It is the one address in the project that is not on ruyadorno.com (src/counter.ts).
 * The account also counts the landing page of adorninho.com: the game is told apart there by
 * its path, and its events by their name (`eventPath` in src/game/counter.ts).
 */
export const COUNTER: string = 'https://adorninho.goatcounter.com/count';

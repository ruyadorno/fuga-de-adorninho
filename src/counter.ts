import { DEBUG } from './app';
import { COUNTER, GAME_TITLE } from './config';
import { campaignOf, counterEndpoint, countUrl, countsHere, eventPath, type Hit, visitPath } from './game/counter';

/**
 * Counts visits and a few things done in the game, so that it can be told which link brought
 * players and how far they get. It is off while `COUNTER` in src/config.ts is empty, in debug
 * runs (the test bot only plays in those) and away from a real address. See src/game/counter.ts for
 * what a hit holds.
 */
const endpoint = counterEndpoint(COUNTER);
const on = endpoint !== undefined && !DEBUG && typeof location !== 'undefined' && countsHere(location.hostname, navigator.webdriver === true);

function send(hit: Hit): void {
  if (!on || !endpoint) return;
  try {
    // An image is the way the counter documents for a page with no script of its own.
    new Image().src = countUrl(endpoint, hit, Math.random().toString(36).slice(2, 8));
  } catch {
    // Counting never gets in the way of the game.
  }
}

export const counter = {
  /** The page opened. It is counted under one name, whatever language the tab's title is in. */
  visit(): void {
    send({ path: visitPath(location.host, location.pathname), title: GAME_TITLE, referrer: document.referrer, screen: [screen.width, screen.height, window.devicePixelRatio || 1], query: campaignOf(location.search) });
  },
  /** Something done in the game, by name: `play`, `clear-2-1`, `share-run-copy`. It is counted as `game-<name>`. */
  event(name: string): void {
    send({ path: eventPath(name), event: true });
  },
};

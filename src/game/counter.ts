/**
 * The visit counter: what the game tells it, and how. The counter is GoatCounter, which keeps
 * no cookie and nothing about who is playing: a hit is a path, a title, where the visitor came
 * from and the size of the screen. No script of theirs is loaded. A hit is one request to the
 * counter's own address, with the parameters its `/count` documents as stable
 * (p, t, r, e, s, q, rnd).
 */

/** The address of a counter, if it is one: `https://<code>.goatcounter.com/count`. Anything else counts nothing. */
export function counterEndpoint(raw: string): string | undefined {
  return /^https:\/\/[a-z0-9][a-z0-9-]*\.goatcounter\.com\/count$/.test(raw) ? raw : undefined;
}

/** What a hit says. An event's `path` is its name and does not start with a slash. */
export interface Hit {
  path: string;
  event?: boolean;
  title?: string;
  referrer?: string;
  /** Width, height and pixel ratio of the screen. */
  screen?: readonly [number, number, number];
  /** The campaign a link was tagged with, as a query string. */
  query?: string;
}

/**
 * The name a page is counted under: its address with the domain in front, as the counter's own
 * help has it for an account that counts more than one site. The counter keeps no domain of its
 * own, so without it the game here and the landing page's forward to it would be one page.
 */
export function visitPath(host: string, pathname: string): string {
  return host + pathname;
}

/**
 * The name an event of the game is counted under. The account counts other pages too, so
 * everything done in the game says that it was done in the game.
 */
export function eventPath(name: string): string {
  return `game-${name}`;
}

/** The request that counts one hit. `rnd` only keeps it from being answered out of a cache. */
export function countUrl(endpoint: string, hit: Hit, rnd: string): string {
  const q = new URLSearchParams({ p: hit.path });
  if (hit.title) q.set('t', hit.title);
  if (hit.event) q.set('e', 'true');
  if (hit.referrer) q.set('r', hit.referrer);
  if (hit.screen) q.set('s', hit.screen.join(','));
  if (hit.query) q.set('q', hit.query);
  q.set('rnd', rnd);
  return `${endpoint}?${q.toString()}`;
}

const CAMPAIGN = ['utm_source', 'utm_medium', 'utm_campaign', 'ref'] as const;

/**
 * What of an address is passed on: only the tags of a campaign. A dare's score and initials,
 * and whatever else an address carries, stay out of the count.
 */
export function campaignOf(search: string): string {
  const from = new URLSearchParams(search);
  const kept = new URLSearchParams();
  for (const key of CAMPAIGN) {
    const value = from.get(key);
    if (value) kept.set(key, value.slice(0, 64));
  }
  return kept.toString();
}

/** A machine, or the game on a developer's own computer, is not a visit. */
export function countsHere(hostname: string, webdriver: boolean): boolean {
  return !webdriver && hostname !== '' && hostname !== 'localhost' && !/^(\d+\.){3}\d+$/.test(hostname) && !hostname.endsWith('.local');
}

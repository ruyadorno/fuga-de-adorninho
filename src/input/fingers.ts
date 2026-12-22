import type { Intent, Intents } from './intents';

/**
 * Which finger is over which button. No DOM in here, so it runs in tests.
 *
 * A phone can lose the event that says a finger lifted, mostly when several
 * fingers come and go in the same instant. A button that waits for that event
 * stays held for good and hears no new press. So nothing here counts on it:
 * a finger that is no longer on the glass is let go the next time anything
 * is touched (`sync`), and a finger that lands on a button takes it over from
 * whichever finger was there before.
 */
export class Fingers {
  /** The button under each finger that is down. Undefined: down, but on no button. */
  private readonly over = new Map<number, Intent | undefined>();

  constructor(
    private readonly intents: Intents,
    private readonly kind: string,
  ) {}

  /** A finger is down at this button, or at none. Covers landing, sliding and staying put. */
  at(id: number, button: Intent | undefined): void {
    const landed = !this.over.has(id);
    const before = this.over.get(id);
    if (!landed && before === button) return;
    this.over.set(id, button);
    if (before) this.intents.release(before, this.source(id));
    if (!button) return;
    if (landed) {
      // The button goes to the newest finger. An older one keeps its place but holds nothing.
      for (const [other, theirs] of this.over) {
        if (other !== id && theirs === button) this.intents.release(button, this.source(other));
      }
    }
    this.intents.press(button, this.source(id));
  }

  /** A finger lifted, or its touch was cancelled. */
  lift(id: number): void {
    const before = this.over.get(id);
    this.over.delete(id);
    if (before) this.intents.release(before, this.source(id));
  }

  /** These are all the fingers that are down right now. Any other is let go, whether it said so or not. */
  sync(down: ReadonlyArray<readonly [id: number, button: Intent | undefined]>): void {
    const ids = new Set(down.map(([id]) => id));
    for (const id of this.over.keys()) if (!ids.has(id)) this.lift(id);
    for (const [id, button] of down) this.at(id, button);
  }

  /** Forgets every finger without telling the intents, for when they were all released at once. */
  clear(): void {
    this.over.clear();
  }

  private source(id: number): string {
    return `${this.kind}:${id}`;
  }
}

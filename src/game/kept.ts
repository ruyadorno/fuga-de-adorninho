/**
 * The last thing asked for while it could not be done yet, kept for a moment: the sound of a
 * press that came before the browser let the sound start. Only the latest is kept, and only for
 * `life` milliseconds, so that what plays late is one sound that still belongs to a press and
 * never a pile of old ones.
 */
export class Kept<T> {
  private what?: T;
  private since = 0;

  constructor(private readonly life: number) {}

  keep(what: T, now: number): void {
    this.what = what;
    this.since = now;
  }

  /** Hands over what was kept, once, if it is still fresh. */
  take(now: number): T | undefined {
    const what = this.what;
    this.what = undefined;
    return what !== undefined && now - this.since <= this.life ? what : undefined;
  }
}

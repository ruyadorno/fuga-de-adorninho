/**
 * Intents, not buttons. The game hears duck, sprint and jump and never knows
 * whether a thumb or a key sent them. No DOM in here, so it runs in tests.
 */
export const INTENTS = ['duck', 'sprint', 'jump'] as const;
export type Intent = (typeof INTENTS)[number];

type Listener = (intent: Intent, down: boolean) => void;

export class Intents {
  private readonly holders: Record<Intent, Set<string>> = { duck: new Set(), sprint: new Set(), jump: new Set() };
  private readonly pressed: Record<Intent, boolean> = { duck: false, sprint: false, jump: false };
  private readonly released: Record<Intent, boolean> = { duck: false, sprint: false, jump: false };
  private readonly listeners = new Set<Listener>();
  private tapped = false;

  /** A tap on the play view itself. Menus and the story take it as "go on". */
  tap(): void {
    this.tapped = true;
  }

  /** True once per tap. */
  takeTap(): boolean {
    const was = this.tapped;
    this.tapped = false;
    return was;
  }

  /**
   * A source (a finger, a key) starts holding an intent.
   *
   * A source that presses again without having let go lost its release on the
   * way (a key-up the browser swallowed), so that counts as a new press too.
   */
  press(intent: Intent, source: string): void {
    const set = this.holders[intent];
    const wasDown = set.size > 0;
    const again = set.has(source);
    set.add(source);
    if (!wasDown || again) this.pressed[intent] = true;
    if (!wasDown) this.emit(intent, true);
  }

  /** A source lets go. The intent stays held while any other source holds it. */
  release(intent: Intent, source: string): void {
    const set = this.holders[intent];
    if (!set.delete(source)) return;
    if (set.size === 0) {
      this.released[intent] = true;
      this.emit(intent, false);
    }
  }

  /** Drops everything one source holds, for a lifted finger or a cancelled touch. */
  releaseSource(source: string): void {
    for (const intent of INTENTS) this.release(intent, source);
  }

  /** Drops everything, for a blurred window or a paused game. */
  releaseAll(): void {
    for (const intent of INTENTS) {
      const set = this.holders[intent];
      if (set.size === 0) continue;
      set.clear();
      this.released[intent] = true;
      this.emit(intent, false);
    }
  }

  isDown(intent: Intent): boolean {
    return this.holders[intent].size > 0;
  }

  /** True once per press. The game calls this once a frame; the press is then used up. */
  takePress(intent: Intent): boolean {
    const was = this.pressed[intent];
    this.pressed[intent] = false;
    return was;
  }

  /** True once per release. */
  takeRelease(intent: Intent): boolean {
    const was = this.released[intent];
    this.released[intent] = false;
    return was;
  }

  /** Forgets presses and releases that nobody took, for a scene change. */
  flush(): void {
    for (const intent of INTENTS) {
      this.pressed[intent] = false;
      this.released[intent] = false;
    }
    this.tapped = false;
  }

  onChange(listener: Listener): () => void {
    this.listeners.add(listener);
    return () => this.listeners.delete(listener);
  }

  private emit(intent: Intent, down: boolean): void {
    for (const l of this.listeners) l(intent, down);
  }
}

/** Keys by physical position, so A S D sit left, middle, right on any keyboard layout. */
export const KEY_MAP: Readonly<Record<string, Intent>> = {
  KeyA: 'duck',
  KeyS: 'sprint',
  KeyD: 'jump',
  ArrowDown: 'duck',
  ArrowRight: 'sprint',
  ArrowUp: 'jump',
  Space: 'jump',
};

export function intentForKey(code: string): Intent | undefined {
  return KEY_MAP[code];
}

/** The one set of intents the whole game listens to. */
export const intents = new Intents();

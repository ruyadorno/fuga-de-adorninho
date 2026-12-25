/** App-wide switches the frame buttons flip and the scenes read. */
type Listener = () => void;

export type Command = 'restart' | 'quit';

class AppState {
  paused = false;
  soundOn = true;
  musicOn = true;
  /** The points that RESTART and QUIT would lose right now. Set where the scenes are known (src/main.ts). */
  atStake: () => number = () => 0;
  /** True when the browser holds a game to go on with: QUIT and a change of language then lose a stretch at most, and do not ask. */
  kept: () => boolean = () => false;
  /** True while a phase is up, and so can be restarted. */
  inPhase: () => boolean = () => false;
  private readonly listeners = new Set<Listener>();
  private readonly commandListeners = new Set<(c: Command) => void>();

  setMusic(v: boolean): void {
    if (this.musicOn === v) return;
    this.musicOn = v;
    this.emit();
  }

  /** Something the pause menu asks the game to do. */
  command(c: Command): void {
    for (const l of this.commandListeners) l(c);
  }

  onCommand(l: (c: Command) => void): void {
    this.commandListeners.add(l);
  }

  setPaused(v: boolean): void {
    if (this.paused === v) return;
    this.paused = v;
    this.emit();
  }

  setSound(v: boolean): void {
    if (this.soundOn === v) return;
    this.soundOn = v;
    this.emit();
  }

  onChange(l: Listener): () => void {
    this.listeners.add(l);
    return () => this.listeners.delete(l);
  }

  private emit(): void {
    for (const l of this.listeners) l();
  }
}

export const app = new AppState();

/** `?debug` in the address shows hitboxes and numbers for tuning. */
const params = typeof location !== 'undefined' ? new URLSearchParams(location.search) : new URLSearchParams();
export const DEBUG = params.has('debug');
/** `?debug=quiet` keeps the debug shortcuts but draws nothing extra. */
export const DEBUG_DRAW = DEBUG && params.get('debug') !== 'quiet';

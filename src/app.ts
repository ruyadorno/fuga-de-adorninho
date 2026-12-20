/** App-wide switches the frame buttons flip and the scenes read. */
type Listener = () => void;

class AppState {
  paused = false;
  soundOn = true;
  private readonly listeners = new Set<Listener>();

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
export const DEBUG = typeof location !== 'undefined' && new URLSearchParams(location.search).has('debug');

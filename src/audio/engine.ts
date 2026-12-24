/**
 * The one AudioContext. Browsers only let sound start from a tap or a key press,
 * so nothing here makes a context until unlock() is called from one.
 *
 * With a finger, the press itself does not count: the browser lets sound start when the finger
 * lifts (`touchend`, `pointerup`, `click`) and not when it lands, on an iPhone and on Android
 * alike. So unlock() is called from both ends of a press (`src/main.ts`), and it asks again every
 * time for as long as the sound is not running: a phone call or a visit to another app can stop
 * it too, and the next touch brings it back.
 */
class AudioEngine {
  ctx?: AudioContext;
  private master?: GainNode;
  /** Sound effects plug in here. */
  sfxBus?: GainNode;
  /** Music plugs in here. */
  musicBus?: GainNode;
  private noise?: AudioBuffer;
  private soundOn = true;
  private musicOn = true;
  private ducked = false;
  private readonly started: Array<() => void> = [];

  unlock(): void {
    if (!this.ctx) {
      const Ctor = window.AudioContext ?? (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
      if (!Ctor) return;
      const ctx = new Ctor();
      this.ctx = ctx;
      this.master = ctx.createGain();
      this.master.connect(ctx.destination);
      this.sfxBus = ctx.createGain();
      this.sfxBus.gain.value = 0.5;
      this.sfxBus.connect(this.master);
      this.musicBus = ctx.createGain();
      this.musicBus.connect(this.master);
      this.apply();
      ctx.addEventListener('statechange', () => {
        if (ctx.state === 'running') for (const tell of this.started) tell();
      });
    }
    const ctx = this.ctx;
    // Not only 'suspended': an iPhone that took a call leaves it 'interrupted'.
    if (ctx.state === 'running' || ctx.state === 'closed') return;
    // A refusal is the browser saying that this was not the moment. The next one will be.
    ctx.resume().catch(() => undefined);
    // Older iPhones want to be handed a sound within the touch as well, so here is one sample of
    // silence.
    const hush = ctx.createBufferSource();
    hush.buffer = ctx.createBuffer(1, 1, ctx.sampleRate);
    hush.connect(ctx.destination);
    hush.start();
  }

  /** Calls back every time the sound comes on: after the first touch, and after an interruption. */
  onStart(tell: () => void): void {
    this.started.push(tell);
  }

  get ready(): boolean {
    return this.ctx !== undefined && this.ctx.state === 'running';
  }

  setSound(on: boolean): void {
    this.soundOn = on;
    this.apply();
  }

  setMusic(on: boolean): void {
    this.musicOn = on;
    this.apply();
  }

  /** Turns the music down, for a pause or a quiet scene. */
  setDucked(ducked: boolean): void {
    this.ducked = ducked;
    this.apply();
  }

  private apply(): void {
    if (!this.ctx || !this.master || !this.musicBus) return;
    const t = this.ctx.currentTime;
    this.master.gain.setTargetAtTime(this.soundOn ? 0.9 : 0, t, 0.02);
    this.musicBus.gain.setTargetAtTime(this.musicOn ? (this.ducked ? 0.1 : 0.32) : 0, t, 0.05);
  }

  /** One second of white noise, shared by every drum and whoosh. */
  noiseBuffer(): AudioBuffer {
    this.noise ??= whiteNoise(this.ctx!);
    return this.noise;
  }
}

/** One second of white noise, the same every time. */
export function whiteNoise(ctx: BaseAudioContext): AudioBuffer {
  const noise = ctx.createBuffer(1, ctx.sampleRate, ctx.sampleRate);
  const data = noise.getChannelData(0);
  let seed = 1;
  for (let i = 0; i < data.length; i++) {
    seed = (seed * 16807) % 2147483647;
    data[i] = (seed / 2147483647) * 2 - 1;
  }
  return noise;
}

export const audio = new AudioEngine();

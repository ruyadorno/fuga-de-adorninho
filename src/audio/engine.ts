import { soundAtPress } from '../game/soundCare';
import { SOUND } from '../tuning';

/**
 * The one AudioContext. Browsers only let sound start from a tap or a key press,
 * so nothing here makes a context until unlock() is called from one.
 *
 * With a finger, the press itself does not count: the browser lets sound start when the finger
 * lifts (`touchend`, `pointerup`, `click`) and not when it lands, on an iPhone and on Android
 * alike. So unlock() is called from both ends of a press (`src/main.ts`), and it asks again every
 * time for as long as the sound is not running.
 *
 * A phone also stops the sound when the player goes to another app, and an iPhone is not sure to
 * start it again: the context can stay 'interrupted' and refuse, or say 'running' and be silent.
 * So the sound is stopped here when the page goes out of sight and started when it is back, the
 * first press after that stops and starts it once more, and a context that still will not run a
 * while after a press asked for it is thrown away for a new one (`src/game/soundCare.ts`).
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
  private back = false;
  private askedAt?: number;
  private kicking = false;

  /**
   * Called at every press. `counts` says whether the browser takes it as one that may start
   * sound: a finger lifting, a key or a mouse button, and not a finger landing.
   */
  unlock(counts = true): void {
    if (this.kicking) return;
    const now = performance.now();
    const care = soundAtPress({ state: this.ctx?.state, counts, back: this.back, askedAt: this.askedAt, now, patience: SOUND.patience });
    if (counts) this.back = false;
    if (care === 'leave') {
      this.askedAt = undefined;
      return;
    }
    if (care === 'kick') {
      // The lift of a finger is three events to the browser, and the other two would ask for the
      // sound in the middle of this, so they wait until it is over.
      const ctx = this.ctx!;
      const over = (): void => {
        this.kicking = false;
      };
      this.kicking = true;
      ctx.suspend().then(() => ctx.resume()).then(over, over);
      return;
    }
    if (care === 'renew') {
      this.ctx?.close().catch(() => undefined);
      this.ctx = undefined;
      this.askedAt = undefined;
    }
    if (!this.ctx && !this.make()) return;
    const ctx = this.ctx!;
    if (ctx.state === 'running') return;
    if (counts) this.askedAt ??= now;
    // A refusal is the browser saying that this was not the moment. The next one will be.
    ctx.resume().catch(() => undefined);
    // Older iPhones want to be handed a sound within the touch as well, so here is one sample of
    // silence.
    const hush = ctx.createBufferSource();
    hush.buffer = ctx.createBuffer(1, 1, ctx.sampleRate);
    hush.connect(ctx.destination);
    hush.start();
  }

  private make(): boolean {
    const Ctor = window.AudioContext ?? (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!Ctor) return false;
    const ctx = new Ctor();
    this.ctx = ctx;
    this.noise = undefined;
    this.master = ctx.createGain();
    this.master.connect(ctx.destination);
    this.sfxBus = ctx.createGain();
    this.sfxBus.gain.value = 0.5;
    this.sfxBus.connect(this.master);
    this.musicBus = ctx.createGain();
    this.musicBus.connect(this.master);
    this.apply();
    ctx.addEventListener('statechange', () => {
      if (ctx !== this.ctx || ctx.state !== 'running') return;
      this.askedAt = undefined;
      for (const tell of this.started) tell();
    });
    return true;
  }

  /** The page went out of sight: the sound stops here, before the phone stops it its own way. */
  away(): void {
    if (this.ctx?.state === 'running') this.ctx.suspend().catch(() => undefined);
  }

  /** The page is in sight again. The browser may refuse a start without a press: the next press asks again. */
  returned(): void {
    if (!this.ctx) return;
    this.back = true;
    if (this.ctx.state !== 'running' && this.ctx.state !== 'closed') this.ctx.resume().catch(() => undefined);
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

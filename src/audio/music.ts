import { audio } from './engine';
import type { NoteEvent, Song } from './notes';

/**
 * Plays a Song on four chip voices. Notes are scheduled a little ahead of time
 * on the audio clock, so the beat stays steady whatever the frame rate does.
 */
const LOOKAHEAD = 0.2; // seconds scheduled ahead
const TICK = 50; // ms between scheduling passes

class MusicPlayer {
  private song?: Song;
  private byStep: NoteEvent[][] = [];
  private step = 0;
  private nextTime = 0;
  private timer?: number;
  private lead?: AudioNode;
  private pulse?: PeriodicWave;

  get playing(): string | undefined {
    return this.timer === undefined ? undefined : this.song?.name;
  }

  /** Starts a song from the top, or carries on if it is already playing. */
  play(song: Song): void {
    if (!audio.ready || this.playing === song.name) return;
    this.stop();
    this.song = song;
    this.byStep = Array.from({ length: song.steps }, () => []);
    for (const e of song.events) this.byStep[e.step % song.steps]!.push(e);
    this.step = 0;
    this.nextTime = audio.ctx!.currentTime + 0.08;
    this.timer = window.setInterval(() => this.schedule(), TICK);
  }

  stop(): void {
    if (this.timer !== undefined) window.clearInterval(this.timer);
    this.timer = undefined;
  }

  private schedule(): void {
    const ctx = audio.ctx;
    const song = this.song;
    if (!ctx || !song || ctx.state !== 'running') return;
    const stepDur = 60 / song.bpm / 4;
    // After a long stall (a hidden tab), pick the beat up from now instead of catching up.
    if (this.nextTime < ctx.currentTime - 0.3) this.nextTime = ctx.currentTime + 0.05;
    while (this.nextTime < ctx.currentTime + LOOKAHEAD) {
      for (const e of this.byStep[this.step]!) this.note(e, this.nextTime, stepDur);
      this.step = (this.step + 1) % song.steps;
      this.nextTime += stepDur;
    }
  }

  /** The lead runs through a short echo: the wet, dripping sound of a surf guitar. */
  private leadBus(): AudioNode {
    if (!this.lead) {
      const ctx = audio.ctx!;
      const input = ctx.createGain();
      const delay = ctx.createDelay(0.5);
      delay.delayTime.value = 0.13;
      const feedback = ctx.createGain();
      feedback.gain.value = 0.28;
      const wet = ctx.createGain();
      wet.gain.value = 0.35;
      input.connect(audio.musicBus!);
      input.connect(delay).connect(wet).connect(audio.musicBus!);
      delay.connect(feedback).connect(delay);
      this.lead = input;
    }
    return this.lead;
  }

  /** A narrow pulse wave, brighter and more nasal than a plain square. */
  private pulseWave(): PeriodicWave {
    if (!this.pulse) {
      const n = 24;
      const real = new Float32Array(n);
      const imag = new Float32Array(n);
      for (let k = 1; k < n; k++) imag[k] = (2 / (k * Math.PI)) * Math.sin(k * Math.PI * 0.25);
      this.pulse = audio.ctx!.createPeriodicWave(real, imag);
    }
    return this.pulse;
  }

  private note(e: NoteEvent, t: number, stepDur: number): void {
    const ctx = audio.ctx!;
    const dur = e.len * stepDur;
    if (e.voice === 'kick') {
      const osc = ctx.createOscillator();
      const g = ctx.createGain();
      osc.frequency.setValueAtTime(160, t);
      osc.frequency.exponentialRampToValueAtTime(45, t + 0.1);
      g.gain.setValueAtTime(0.9, t);
      g.gain.exponentialRampToValueAtTime(0.001, t + 0.13);
      osc.connect(g).connect(audio.musicBus!);
      osc.start(t);
      osc.stop(t + 0.15);
      return;
    }
    if (e.voice === 'snare' || e.voice === 'hat') {
      const snare = e.voice === 'snare';
      const src = ctx.createBufferSource();
      src.buffer = audio.noiseBuffer();
      const f = ctx.createBiquadFilter();
      f.type = snare ? 'bandpass' : 'highpass';
      f.frequency.value = snare ? 1800 : 7000;
      const g = ctx.createGain();
      const len = snare ? 0.11 : 0.035;
      g.gain.setValueAtTime(snare ? 0.55 : 0.2, t);
      g.gain.exponentialRampToValueAtTime(0.001, t + len);
      src.connect(f).connect(g).connect(audio.musicBus!);
      src.start(t, (this.step * 0.013) % 0.5, len + 0.02);
      return;
    }
    const osc = ctx.createOscillator();
    const g = ctx.createGain();
    osc.frequency.setValueAtTime(e.freq!, t);
    let peak = 0.3;
    let out: AudioNode = audio.musicBus!;
    let hold = dur * 0.92;
    if (e.voice === 'lead') {
      osc.setPeriodicWave(this.pulseWave());
      peak = 0.34;
      out = this.leadBus();
      if (e.len >= 4) {
        // a slow shake on long notes, like a whammy bar
        const lfo = ctx.createOscillator();
        const depth = ctx.createGain();
        lfo.frequency.value = 6.5;
        depth.gain.setValueAtTime(0, t);
        depth.gain.linearRampToValueAtTime(e.freq! * 0.012, t + dur * 0.5);
        lfo.connect(depth).connect(osc.frequency);
        lfo.start(t);
        lfo.stop(t + dur + 0.05);
      }
    } else if (e.voice === 'bass') {
      osc.type = 'triangle';
      peak = 0.62;
    } else {
      osc.type = 'square';
      peak = 0.07;
      hold = Math.min(dur, 0.06);
    }
    g.gain.setValueAtTime(0.0001, t);
    g.gain.linearRampToValueAtTime(peak, t + 0.004);
    g.gain.exponentialRampToValueAtTime(peak * 0.55, t + hold * 0.7);
    g.gain.exponentialRampToValueAtTime(0.0001, t + hold);
    osc.connect(g).connect(out);
    osc.start(t);
    osc.stop(t + hold + 0.02);
  }
}

export const music = new MusicPlayer();

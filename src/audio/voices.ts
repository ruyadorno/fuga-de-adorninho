import type { NoteEvent } from './notes';

/**
 * The instruments. Each note is a few oscillators or a slice of noise, made when it is
 * due and thrown away after: four chip voices, a drum kit, and the percussion of a samba
 * and a baião. It only needs a context to play into, so a song can also be rendered to
 * a file without a speaker.
 */
export class Voices {
  private lead?: AudioNode;
  private pulse?: PeriodicWave;

  constructor(
    private readonly ctx: BaseAudioContext,
    private readonly out: AudioNode,
    private readonly noise: AudioBuffer,
  ) {}

  /** Plays one note at time `t` on the audio clock. */
  play(e: NoteEvent, t: number, stepDur: number): void {
    const vel = e.vel ?? 1;
    const dur = e.len * stepDur;
    switch (e.voice) {
      case 'kick':
        this.thump(t, 160, 45, 0.1, 0.13, 0.9 * vel, 'sine');
        return;
      case 'tom': {
        // A short one is a muffled stroke, a long one rings: the two hands of a surdo.
        const ring = Math.min(0.32, Math.max(0.09, dur * 0.9));
        this.thump(t, e.freq! * 2.2, e.freq!, 0.05, ring, 0.8 * vel, 'triangle');
        return;
      }
      case 'snare':
        this.hiss(t, e.step, 'bandpass', 1800, 1, 0.11, 0.55 * vel);
        return;
      case 'hat':
        this.hiss(t, e.step, 'highpass', 7000, 1, 0.035, 0.2 * vel);
        return;
      case 'tamborim':
        this.hiss(t, e.step, 'bandpass', 2600, 5, 0.045, 0.75 * vel);
        return;
      case 'ganza':
        this.hiss(t, e.step, 'bandpass', 6500, 1.2, 0.05, 0.16 * vel, 0.008);
        return;
      case 'crash':
        this.hiss(t, e.step, 'highpass', 4500, 1, 0.55, 0.26 * vel);
        return;
      case 'triangle':
        this.ping(t, 5300, e.len > 1 ? 0.17 : 0.03, 0.07 * vel);
        this.ping(t, 7900, e.len > 1 ? 0.12 : 0.025, 0.04 * vel);
        return;
      case 'agogo':
        this.ping(t, e.freq!, 0.13, 0.22 * vel, 'triangle');
        this.ping(t, e.freq! * 2.71, 0.06, 0.06 * vel);
        return;
      case 'cuica':
        this.squeak(t, e.freq!, dur, 0.4 * vel);
        return;
      default:
        this.chip(e, t, dur, vel);
    }
  }

  /** The lead runs through a short echo: the wet, dripping sound of a surf guitar. */
  private leadBus(): AudioNode {
    if (!this.lead) {
      const ctx = this.ctx;
      const input = ctx.createGain();
      const delay = ctx.createDelay(0.5);
      delay.delayTime.value = 0.13;
      const feedback = ctx.createGain();
      feedback.gain.value = 0.28;
      const wet = ctx.createGain();
      wet.gain.value = 0.35;
      input.connect(this.out);
      input.connect(delay).connect(wet).connect(this.out);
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
      this.pulse = this.ctx.createPeriodicWave(real, imag);
    }
    return this.pulse;
  }

  /** Lead, bass and the rhythm stabs. */
  private chip(e: NoteEvent, t: number, dur: number, vel: number): void {
    const ctx = this.ctx;
    const osc = ctx.createOscillator();
    const g = ctx.createGain();
    osc.frequency.setValueAtTime(e.freq!, t);
    let peak = 0.3;
    let out: AudioNode = this.out;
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
      // A stab is a blip; held for two steps or more it is a squeeze of the accordion.
      osc.type = 'square';
      peak = 0.07;
      hold = e.len > 1 ? dur * 0.85 : Math.min(dur, 0.06);
    }
    peak *= vel;
    g.gain.setValueAtTime(0.0001, t);
    g.gain.linearRampToValueAtTime(peak, t + 0.004);
    g.gain.exponentialRampToValueAtTime(peak * 0.55, t + hold * 0.7);
    g.gain.exponentialRampToValueAtTime(0.0001, t + hold);
    osc.connect(g).connect(out);
    osc.start(t);
    osc.stop(t + hold + 0.02);
  }

  /** A drum with a skin: a tone that drops fast and dies away. */
  private thump(t: number, from: number, to: number, drop: number, ring: number, peak: number, type: OscillatorType): void {
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(from, t);
    osc.frequency.exponentialRampToValueAtTime(to, t + drop);
    g.gain.setValueAtTime(peak, t);
    g.gain.exponentialRampToValueAtTime(0.001, t + ring);
    osc.connect(g).connect(this.out);
    osc.start(t);
    osc.stop(t + ring + 0.02);
  }

  /** Anything made of noise: a filtered slice of it, with a different slice for each step. */
  private hiss(t: number, step: number, kind: BiquadFilterType, freq: number, q: number, len: number, peak: number, attack = 0): void {
    const src = this.ctx.createBufferSource();
    src.buffer = this.noise;
    const f = this.ctx.createBiquadFilter();
    f.type = kind;
    f.frequency.value = freq;
    f.Q.value = q;
    const g = this.ctx.createGain();
    if (attack > 0) {
      g.gain.setValueAtTime(0.0001, t);
      g.gain.linearRampToValueAtTime(peak, t + attack);
    } else {
      g.gain.setValueAtTime(peak, t);
    }
    g.gain.exponentialRampToValueAtTime(0.001, t + len);
    src.connect(f).connect(g).connect(this.out);
    src.start(t, (step * 0.013) % 0.5, len + 0.02);
  }

  /** Struck metal: a tone that starts at full and rings out. */
  private ping(t: number, freq: number, ring: number, peak: number, type: OscillatorType = 'sine'): void {
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = type;
    osc.frequency.value = freq;
    g.gain.setValueAtTime(0.0001, t);
    g.gain.linearRampToValueAtTime(peak, t + 0.002);
    g.gain.exponentialRampToValueAtTime(0.0001, t + ring);
    osc.connect(g).connect(this.out);
    osc.start(t);
    osc.stop(t + ring + 0.02);
  }

  /** The cuíca: a voice that slides up into each note, somewhere between a laugh and a squeak. */
  private squeak(t: number, freq: number, dur: number, peak: number): void {
    const osc = this.ctx.createOscillator();
    const f = this.ctx.createBiquadFilter();
    const g = this.ctx.createGain();
    const hold = Math.max(0.05, dur * 0.9);
    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(freq * 0.72, t);
    osc.frequency.exponentialRampToValueAtTime(freq, t + hold * 0.45);
    f.type = 'bandpass';
    f.frequency.value = freq * 2;
    f.Q.value = 2.5;
    g.gain.setValueAtTime(0.0001, t);
    g.gain.linearRampToValueAtTime(peak, t + 0.012);
    g.gain.setValueAtTime(peak, t + hold * 0.6);
    g.gain.exponentialRampToValueAtTime(0.0001, t + hold);
    osc.connect(f).connect(g).connect(this.out);
    osc.start(t);
    osc.stop(t + hold + 0.02);
  }
}

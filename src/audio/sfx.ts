import { Kept } from '../game/kept';
import { SOUND } from '../tuning';
import { audio } from './engine';
import { noteToFreq } from './notes';

/** Sound effects, all synthesized on the spot: square and triangle waves and a little noise. */
interface Tone {
  type?: OscillatorType;
  /** Hz at the start and, if it slides, at the end. */
  from: number;
  to?: number;
  /** Seconds after the effect starts. */
  at?: number;
  dur: number;
  gain?: number;
}

interface Hiss {
  at?: number;
  dur: number;
  gain?: number;
  /** Filter frequency at the start and end. */
  from: number;
  to?: number;
  kind?: BiquadFilterType;
}

function tone(t: Tone): void {
  const ctx = audio.ctx!;
  const start = ctx.currentTime + (t.at ?? 0);
  const osc = ctx.createOscillator();
  const g = ctx.createGain();
  osc.type = t.type ?? 'square';
  osc.frequency.setValueAtTime(t.from, start);
  if (t.to !== undefined) osc.frequency.exponentialRampToValueAtTime(Math.max(1, t.to), start + t.dur);
  const peak = t.gain ?? 0.3;
  g.gain.setValueAtTime(0.0001, start);
  g.gain.linearRampToValueAtTime(peak, start + 0.005);
  g.gain.setValueAtTime(peak, start + t.dur * 0.6);
  g.gain.exponentialRampToValueAtTime(0.0001, start + t.dur);
  osc.connect(g).connect(audio.sfxBus!);
  osc.start(start);
  osc.stop(start + t.dur + 0.02);
}

function hiss(h: Hiss): void {
  const ctx = audio.ctx!;
  const start = ctx.currentTime + (h.at ?? 0);
  const src = ctx.createBufferSource();
  src.buffer = audio.noiseBuffer();
  const f = ctx.createBiquadFilter();
  f.type = h.kind ?? 'bandpass';
  f.frequency.setValueAtTime(h.from, start);
  if (h.to !== undefined) f.frequency.exponentialRampToValueAtTime(h.to, start + h.dur);
  const g = ctx.createGain();
  g.gain.setValueAtTime(h.gain ?? 0.3, start);
  g.gain.exponentialRampToValueAtTime(0.0001, start + h.dur);
  src.connect(f).connect(g).connect(audio.sfxBus!);
  src.start(start, Math.random() * 0.5, h.dur + 0.02);
}

/** A run of notes, one after another. */
function tune(notes: string[], each: number, opts: Partial<Tone> = {}): void {
  notes.forEach((n, i) => tone({ from: noteToFreq(n), at: i * each, dur: each * 1.6, gain: 0.22, ...opts }));
}

const EFFECTS = {
  jump: () => tone({ from: 300, to: 720, dur: 0.14, gain: 0.2 }),
  hop: () => tone({ from: 340, to: 560, dur: 0.09, gain: 0.16 }),
  land: () => hiss({ from: 500, to: 120, dur: 0.08, gain: 0.25, kind: 'lowpass' }),
  slide: () => hiss({ from: 2400, to: 500, dur: 0.22, gain: 0.2 }),
  sprint: () => hiss({ from: 500, to: 3200, dur: 0.18, gain: 0.16 }),
  pao: () => tune(['B5', 'E6'], 0.055, { gain: 0.14 }),
  hibiscus: () => tune(['E5', 'G#5', 'B5', 'E6', 'G#6'], 0.07, { type: 'triangle', gain: 0.3 }),
  hit: () => {
    tone({ type: 'sawtooth', from: 320, to: 70, dur: 0.28, gain: 0.26 });
    hiss({ from: 1200, to: 200, dur: 0.2, gain: 0.3, kind: 'lowpass' });
  },
  fall: () => tone({ type: 'triangle', from: 700, to: 90, dur: 0.7, gain: 0.3 }),
  // Into the water: the slap of the surface and the hollow plunge under it, the spray coming
  // down in three waves, and bubbles coming up. It is the sound of that fall, so `fall` is not
  // played over it.
  splash: () => {
    hiss({ from: 3200, to: 500, dur: 0.22, gain: 0.7, kind: 'lowpass' });
    tone({ type: 'sine', from: 260, to: 90, dur: 0.18, gain: 0.12 });
    hiss({ at: 0.04, from: 1500, to: 3800, dur: 0.5, gain: 0.8 });
    hiss({ at: 0.16, from: 2400, to: 5200, dur: 0.5, gain: 0.5 });
    hiss({ at: 0.3, from: 3200, to: 6000, dur: 0.45, gain: 0.32 });
    tone({ type: 'sine', at: 0.17, from: 410, to: 860, dur: 0.07, gain: 0.14 });
    tone({ type: 'sine', at: 0.26, from: 560, to: 1180, dur: 0.06, gain: 0.12 });
    tone({ type: 'sine', at: 0.36, from: 470, to: 990, dur: 0.07, gain: 0.1 });
  },
  checkpoint: () => tune(['E5', 'B5'], 0.09, { type: 'triangle', gain: 0.26 }),
  sticker: () => tune(['A5', 'C#6', 'E6', 'A6'], 0.06, { type: 'triangle', gain: 0.28 }),
  extraLife: () => tune(['E5', 'G5', 'B5', 'E6', 'B5', 'E6'], 0.08),
  clear: () => tune(['E5', 'E5', 'E5', 'G5', 'B5', 'A5', 'B5', 'E6'], 0.11),
  over: () => tune(['B4', 'G4', 'E4', 'B3'], 0.22, { type: 'triangle', gain: 0.3 }),
  blip: () => tone({ from: 660, dur: 0.05, gain: 0.14 }),
  confirm: () => tune(['B5', 'E6'], 0.06, { gain: 0.18 }),
  tick: () => tone({ from: 1320, dur: 0.03, gain: 0.1 }),
  // The talk before a fight: letters in Adorninho's voice, and in the boss's, which is lower.
  say: () => tone({ from: 940, dur: 0.035, gain: 0.1 }),
  bark: () => tone({ from: 250, dur: 0.045, gain: 0.14 }),
  ding: () => tune(['E6'], 0.5, { type: 'sine', gain: 0.3, dur: 0.6 }),
  door: () => hiss({ from: 300, to: 90, dur: 0.3, gain: 0.3, kind: 'lowpass' }),
  rip: () => hiss({ from: 900, to: 5000, dur: 0.28, gain: 0.34 }),
  // The forest. A dive whistles down, a hammock twangs, a rotten bough cracks, a vine creaks and lets go.
  dive: () => tone({ type: 'triangle', from: 980, to: 300, dur: 0.16, gain: 0.2 }),
  bounce: () => {
    tone({ type: 'triangle', from: 180, to: 620, dur: 0.2, gain: 0.26 });
    tone({ from: 240, to: 900, dur: 0.12, gain: 0.08 });
  },
  snap: () => {
    hiss({ from: 3200, to: 500, dur: 0.12, gain: 0.34 });
    tone({ type: 'sawtooth', from: 170, to: 60, dur: 0.2, gain: 0.22 });
  },
  grab: () => {
    hiss({ from: 700, to: 1500, dur: 0.07, gain: 0.2 });
    tone({ type: 'triangle', from: 260, to: 200, dur: 0.1, gain: 0.16 });
  },
  swing: () => {
    hiss({ from: 600, to: 2600, dur: 0.16, gain: 0.16 });
    tone({ from: 380, to: 820, dur: 0.14, gain: 0.16 });
  },
  // The fight: the reel of the rod, and her.
  cast: () => tune(['A5', 'E6', 'A6'], 0.035, { gain: 0.12 }),
  roar: () => {
    tone({ type: 'sawtooth', from: 150, to: 62, dur: 0.5, gain: 0.26 });
    tone({ type: 'sawtooth', from: 228, to: 96, dur: 0.42, gain: 0.12 });
    hiss({ from: 900, to: 220, dur: 0.45, gain: 0.22, kind: 'lowpass' });
  },
  // Her growl as she gathers herself for a bote: low, and rising.
  growl: () => {
    tone({ type: 'sawtooth', from: 58, to: 104, dur: 0.7, gain: 0.26 });
    tone({ type: 'square', from: 87, to: 150, dur: 0.7, gain: 0.07 });
    hiss({ from: 180, to: 520, dur: 0.7, gain: 0.2, kind: 'lowpass' });
  },
  // The helicopter's rasante: its siren while it shows the pass, the rush as it goes by. And the street ahead changing.
  alarm: () => tune(['A5', 'E5', 'A5', 'E5'], 0.1, { type: 'square', gain: 0.1 }),
  swoop: () => {
    hiss({ from: 500, to: 3000, dur: 0.5, gain: 0.3 });
    tone({ type: 'sawtooth', from: 90, to: 160, dur: 0.5, gain: 0.16 });
  },
  ahead: () => tune(['E5', 'G5', 'B5'], 0.07, { type: 'triangle', gain: 0.2 }),
  // The lorry's air horn as it leans on the coaches: two notes at once, twice.
  horn: () => {
    for (const at of [0, 0.26]) {
      tone({ type: 'sawtooth', from: 311, dur: 0.2, gain: 0.14, at });
      tone({ type: 'sawtooth', from: 392, dur: 0.2, gain: 0.12, at });
    }
  },
  gate: () => {
    tone({ type: 'sawtooth', from: 110, to: 70, dur: 0.16, gain: 0.2 });
    hiss({ from: 2000, to: 300, dur: 0.14, gain: 0.2 });
  },
} as const;

export type SfxName = keyof typeof EFFECTS;

// The sound of the very first press is asked for before the browser has let the sound start, so
// it waits a moment for it.
const waiting = new Kept<SfxName>(SOUND.keep);
audio.onStart(() => {
  const name = waiting.take(performance.now());
  if (name) EFFECTS[name]();
});

/** Plays an effect. Silent until the first tap has unlocked audio, but for the tap's own. */
export function sfx(name: SfxName): void {
  if (!audio.ready) {
    waiting.keep(name, performance.now());
    return;
  }
  EFFECTS[name]();
}

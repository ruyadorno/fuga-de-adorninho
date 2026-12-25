import type { NoteEvent, Song, Voice } from '../notes';
import { BAR, HALF, type Hit, chart, drum, line, part, tone as named } from './kit';

/**
 * A small band that plays a tune from a lead sheet: the melody written out, a chord for
 * each half bar, and a groove that says what the bass, the strummer and the drummers do
 * with half a bar. The band finds the notes of each chord itself, so a tune is mostly
 * its melody, its chords and its rhythm.
 */

/** What the band plays in one half bar. Each character is a sixteenth, "." a rest, spaces only show the beat. */
export interface Groove {
  /**
   * The bass. R is the root held for three steps, S for two, r for one; F, G and f the
   * same for the note it leans on (the fifth, or the chord's own root under a slash
   * chord); O and o the root an octave up; n a half step below the next chord's root.
   */
  bass?: string;
  /** The strummer, one row or several. x is a short stab of the chord, X one held for two steps; a, b and c its three notes an octave up, one at a time. */
  strum?: string | readonly string[];
  /** The drummers, a row each, in the letters of the tune's kit. */
  drums?: readonly string[];
}

export interface Tune {
  name: string;
  bpm: number;
  /** The melody, sixteen tokens to the bar. */
  lead: string;
  /** One chord for each half bar; "A7+D7" is two sharing one. */
  chart: string;
  kit: Readonly<Record<string, Hit | readonly Hit[]>>;
  groove: (half: number, bar: number) => Groove;
  /** Where the bass leaves the groove and walks: eight tokens, by half bar. */
  walks?: Readonly<Record<number, string>>;
  /** A held second voice: one note for each half bar (or two joined by "+"), by the bar it starts at. */
  seconds?: Readonly<Record<number, string>>;
  /** The band answering where the melody breathes: sixteen tokens, by bar. */
  answers?: Readonly<Record<number, string>>;
  /** Half steps up from where it is written. */
  transpose?: number;
}

const PITCH: Readonly<Record<string, number>> = { C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11 };

/** The notes of each kind of chord, in half steps above its root. */
const KINDS: Readonly<Record<string, readonly number[]>> = {
  '': [0, 4, 7],
  m: [0, 3, 7],
  '7': [0, 4, 7, 10],
  m7: [0, 3, 7, 10],
  maj7: [0, 4, 7, 11],
  '6': [0, 4, 7, 9],
  m6: [0, 3, 7, 9],
  dim: [0, 3, 6, 9],
  m7b5: [0, 3, 6, 10],
};

function pitchClass(name: string): number {
  const m = /^([A-G])([#b]?)$/.exec(name);
  if (!m) throw new Error(`Not a note name: "${name}"`);
  return (PITCH[m[1]!]! + (m[2] === '#' ? 1 : m[2] === 'b' ? 11 : 0)) % 12;
}

const freq = (midi: number): number => 440 * 2 ** ((midi - 69) / 12);
/** The lowest note of that name at or above a floor. */
const above = (pc: number, floor: number): number => floor + ((((pc - floor) % 12) + 12) % 12);

/** The bass never goes below the E under the stave, and the strummer keeps to one octave under the lead. */
const BASS_FLOOR = 40;
const STRUM_FLOOR = 57;

export interface Voicing {
  /** Hz. */
  root: number;
  lean: number;
  octave: number;
  strum: readonly [number, number, number];
}

/** Reads a chord name, "F#m7b5" or "C/G", and says where the band puts it. */
export function voice(name: string, transpose = 0): Voicing {
  const m = /^([A-G][#b]?)(maj7|m7b5|m7|m6|dim|m|7|6)?(?:\/([A-G][#b]?))?$/.exec(name);
  if (!m) throw new Error(`Not a chord the band knows: "${name}"`);
  const rootPc = (pitchClass(m[1]!) + transpose + 120) % 12;
  const kind = KINDS[m[2] ?? '']!;
  const tones = kind.map((t) => (rootPc + t) % 12);
  const bassPc = m[3] ? (pitchClass(m[3]) + transpose + 120) % 12 : rootPc;
  const root = above(bassPc, BASS_FLOOR);
  // Under a slash chord the bass leans back on the chord's own root; otherwise on its fifth.
  const lean = above(m[3] ? rootPc : tones[2]!, BASS_FLOOR);
  // Three notes for the strum: the third and what colours the chord, the root only when there is room for it.
  const picks = tones.length > 3 ? [tones[1]!, tones[2]!, tones[3]!] : [tones[1]!, tones[2]!, tones[0]!];
  const strum = picks.map((pc) => freq(above(pc, STRUM_FLOOR))) as [number, number, number];
  strum.sort((a, b) => a - b);
  return { root: freq(root), lean: freq(lean), octave: freq(root + 12), strum };
}

const tone = (v: Voice, hz: number, len: number, vel: number): Hit => ({ voice: v, freq: hz, len, vel });

/** The percussion every tune picks its rows from. A capital is an accent. */
export const KIT: Readonly<Record<string, Hit | readonly Hit[]>> = {
  K: drum('kick', 0.8),
  k: drum('kick', 0.45),
  S: drum('snare', 0.55),
  s: drum('snare', 0.26),
  R: drum('snare', 0.85),
  h: drum('hat', 0.8),
  // the ganzá, and quieter for the fire
  X: drum('ganza', 0.9),
  x: drum('ganza', 0.4),
  Y: drum('ganza', 0.5),
  y: drum('ganza', 0.22),
  T: drum('tamborim', 0.65),
  t: drum('tamborim', 0.45),
  u: drum('tamborim', 0.28),
  // the surdo: a muffled stroke and the open skin
  M: named('tom', 'D3', 1, 0.55),
  O: named('tom', 'G2', 3, 0.95),
  o: named('tom', 'G2', 2, 0.6),
  // three drums, high to low
  1: named('tom', 'A3', 1, 0.8),
  2: named('tom', 'E3', 1, 0.85),
  3: named('tom', 'B2', 1, 0.9),
  // the agogô's two bells, and the one bell of a maracatu
  H: named('agogo', 'B5', 1, 0.8),
  L: named('agogo', 'G5', 1, 0.8),
  g: named('agogo', 'D5', 1, 0.7),
  // the triangle, damped and let ring
  i: drum('triangle', 0.55),
  I: drum('triangle', 1, 2),
  C: drum('crash', 0.8),
  q: named('cuica', 'B4', 1),
  Q: named('cuica', 'E5', 2),
  // everyone on the same hit, for a break
  B: [drum('tamborim'), drum('snare', 0.8), drum('kick', 0.9)],
};

/** Plays a tune. */
export function arrange(tune: Tune): Song {
  const halves = chart(tune.chart);
  const bars = halves.length / 2;
  const up = 2 ** ((tune.transpose ?? 0) / 12);
  const written: NoteEvent[] = line(tune.lead, bars);

  for (const [bar, src] of Object.entries(tune.answers ?? {})) written.push(...part(src, 'chord', Number(bar) * BAR, 1.7));
  for (const [half, src] of Object.entries(tune.walks ?? {})) written.push(...part(src, 'bass', Number(half) * HALF));
  for (const [bar, src] of Object.entries(tune.seconds ?? {})) {
    chart(src).forEach((notes, i) => {
      const len = HALF / notes.length;
      notes.forEach((n, j) => written.push(...part(n, 'chord', Number(bar) * BAR + i * HALF + j * len, 1.3).map((e) => ({ ...e, len }))));
    });
  }
  for (const e of written) e.freq = e.freq! * up;

  const events: NoteEvent[] = written;
  const voicings = halves.map((names) => names.map((n) => voice(n, tune.transpose)));
  voicings.forEach((chords, half) => {
    const at = half * HALF;
    const groove = tune.groove(half, Math.floor(half / 2));
    const next = voicings[(half + 1) % voicings.length]![0]!;
    const cells = (row: string): string[] => {
      const out = [...row.replaceAll(' ', '')];
      if (out.length !== HALF) throw new Error(`"${row}" in "${tune.name}" is ${out.length} steps long, not ${HALF}`);
      return out;
    };
    // Two chords sharing a half bar take a beat each.
    const chordAt = (i: number): Voicing => chords[chords.length > 1 && i >= HALF / 2 ? 1 : 0]!;

    if (groove.bass && !tune.walks?.[half]) {
      cells(groove.bass).forEach((c, i) => {
        if (c === '.') return;
        const ch = chordAt(i);
        const hit: Hit | undefined = {
          R: tone('bass', ch.root, 3, 1),
          S: tone('bass', ch.root, 2, 1),
          r: tone('bass', ch.root, 1, 0.75),
          F: tone('bass', ch.lean, 3, 0.9),
          G: tone('bass', ch.lean, 2, 0.9),
          f: tone('bass', ch.lean, 1, 0.7),
          O: tone('bass', ch.octave, 2, 0.9),
          o: tone('bass', ch.octave, 1, 0.8),
          n: tone('bass', next.root === ch.root ? ch.lean : next.root / 2 ** (1 / 12), 1, 0.7),
        }[c];
        if (!hit) throw new Error(`The bass of "${tune.name}" does not know "${c}"`);
        events.push({ step: at + i, ...hit });
      });
    }

    for (const row of typeof groove.strum === 'string' ? [groove.strum] : (groove.strum ?? [])) {
      cells(row).forEach((c, i) => {
        if (c === '.') return;
        const ch = chordAt(i);
        const arp = 'abc'.indexOf(c);
        if (arp >= 0) events.push({ step: at + i, ...tone('chord', ch.strum[arp]! * 2, 2, 1.2) });
        else if (c === 'x') for (const hz of ch.strum) events.push({ step: at + i, ...tone('chord', hz, 1, 0.85) });
        else if (c === 'X') for (const hz of ch.strum) events.push({ step: at + i, ...tone('chord', hz, 2, 1) });
        else throw new Error(`The strum of "${tune.name}" does not know "${c}"`);
      });
    }

    for (const row of groove.drums ?? []) {
      cells(row).forEach((c, i) => {
        if (c === '.') return;
        const hit = tune.kit[c];
        if (!hit) throw new Error(`"${row}" in "${tune.name}" plays "${c}", which is not in its kit`);
        for (const h of 'voice' in hit ? [hit] : hit) events.push({ step: at + i, ...h });
      });
    }
  });
  return { name: tune.name, bpm: tune.bpm, steps: bars * BAR, events };
}

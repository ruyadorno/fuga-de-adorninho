import type { NoteEvent, Song } from '../notes';
import { BAR, type Hit, drum, lay, line, tone } from './kit';

/**
 * "Sol na Estrada": the theme of the road once the sun is up. "Pé na Estrada" was in
 * A minor; this is the same riff in A major with the seventh left flat, the scale of a
 * baião, and it is played like one. The high notes of the riff no longer fall evenly:
 * they land three, three and two sixteenths apart, with the low note filling in, and
 * the bass and the zabumba land with them. A triangle rings on every off-beat and the
 * stabs are held like an accordion. The second half climbs instead of opening out,
 * and the tune ends the way the night one does.
 */
const LEAD = `
  A5 A4 A4 G5    A4 A4 E5 A4    D5 A4 A4 C#5   A4 A4 E5 -       |
  A5 A4 A4 G5    A4 A4 E5 A4    C#5 - B4 -     A4 - . .         |
  D6 D5 D5 C6    D5 D5 A5 D5    G5 D5 D5 F#5   D5 D5 A5 -       |
  A5 A4 A4 G5    A4 A4 E5 A4    C#5 - E5 -     A5 - - .         |
  D5 - - G5      - - B5 -       A5 - - G5      - - D5 -         |
  A4 - - D5      - - F#5 -      E5 - - D5      - - A4 -         |
  A5 A4 A4 G5    A4 A4 E5 A4    D5 A4 A4 C#5   A4 A4 A5 -       |
  G#5 - - E5     - - B4 -       E4 G#4 B4 D5   E5 G#5 B5 -      |
  F#5 - - A5     - - D6 -       - - - A5       - - F#5 -        |
  E5 - - G#5     - - B5 -       - - - G#5      - - E5 -         |
  E5 - - A5      - - C#6 -      B5 - - A5      - - E5 -         |
  C#6 - - A5     - - F#5 -      A5 - - -       - - . .          |
  D5 - - F#5     - - B5 -       A5 - - F#5     - - D5 -         |
  F#5 - - A5     - - D6 -       C#6 - - A5     - - F#5 -        |
  E5 E5 G#5 G#5  B5 B5 G#5 G#5  E5 E5 D5 D5    B4 B4 G#4 G#4    |
  E5 - - -       - - - -        E4 E4 E4 E4    E4 . E5 .        |
`;

/** Where the riff's accents fall in a bar: three, three and two, twice. */
const ACCENTS: ReadonlySet<number> = new Set([0, 3, 6, 8, 11, 14]);
/** The bars where the lead plays the riff, bouncing off its low note. */
const RIFF_BARS: ReadonlySet<number> = new Set([0, 1, 2, 3, 6]);

/** Root, fifth and octave for the bass; three notes for the accordion. */
const CHORDS: Readonly<Record<string, { bass: [string, string, string]; squeeze: [string, string, string] }>> = {
  A: { bass: ['A2', 'E3', 'A3'], squeeze: ['A3', 'C#4', 'E4'] },
  D: { bass: ['D3', 'A2', 'D3'], squeeze: ['A3', 'D4', 'F#4'] },
  G: { bass: ['G2', 'D3', 'G3'], squeeze: ['G3', 'B3', 'D4'] },
  E: { bass: ['E2', 'B2', 'E3'], squeeze: ['G#3', 'B3', 'E4'] },
  E7: { bass: ['E2', 'B2', 'E3'], squeeze: ['G#3', 'B3', 'D4'] },
  'F#m': { bass: ['F#2', 'C#3', 'F#3'], squeeze: ['A3', 'C#4', 'F#4'] },
  Bm: { bass: ['B2', 'F#2', 'B2'], squeeze: ['B3', 'D4', 'F#4'] },
};

const PROGRESSION = ['A', 'A', 'D', 'A', 'G', 'D', 'A', 'E7', 'D', 'E', 'A', 'F#m', 'Bm', 'D', 'E7', 'E7'];
const LAST = PROGRESSION.length - 1;

const KIT: Readonly<Record<string, Hit | readonly Hit[]>> = {
  // The zabumba: the low skin, and the thin stick on the other side.
  k: drum('kick', 0.8),
  j: drum('kick', 0.5),
  b: drum('tamborim', 0.8),
  s: drum('snare', 0.6),
  S: drum('snare'),
  // The triangle, damped and let ring.
  t: drum('triangle', 0.55),
  T: drum('triangle', 1, 2),
  c: drum('crash', 0.8),
  // Everyone together, for the last five notes.
  U: [drum('snare'), drum('kick', 0.8)],
};

export function buildDawn(): Song {
  const events: NoteEvent[] = line(LEAD, PROGRESSION.length);
  // The low note of the riff is played softer, so the high ones stand out as the rhythm.
  for (const e of events) {
    if (RIFF_BARS.has(Math.floor(e.step / BAR)) && !ACCENTS.has(e.step % BAR) && e.len === 1) e.vel = 0.6;
  }
  PROGRESSION.forEach((name, bar) => {
    const chord = CHORDS[name]!;
    const chorus = bar >= 8;
    const bass = {
      R: tone('bass', chord.bass[0], 2),
      F: tone('bass', chord.bass[1], 2, 0.9),
      O: tone('bass', chord.bass[2], 2, 0.9),
      r: tone('bass', chord.bass[0], 1, 0.85),
    };
    const squeeze = {
      X: chord.squeeze.map((n) => tone('chord', n, 2)),
      x: chord.squeeze.map((n) => tone('chord', n, 1, 0.85)),
    };

    if (bar === LAST) {
      lay(events, bar, 'k..k ..b. UUUU U.U.', KIT);
      lay(events, bar, 'ttTt ttTt .... ....', KIT);
      lay(events, bar, 'R..R ..F. rrrr r.r.', bass);
      lay(events, bar, '..X. .x.x xxxx x.x.', squeeze);
      return;
    }

    lay(events, bar, 'R..R ..F. R..R ..O.', bass);
    lay(events, bar, '..X. .x.x ..X. .x.x', squeeze);
    lay(events, bar, 'ttTt ttTt ttTt ttTt', KIT);
    lay(events, bar, chorus ? 'k..k ..j. k..k ..j.' : 'k..k .... k..k ....', KIT);
    lay(events, bar, '.... ..b. .... ..b.', KIT);
    lay(events, bar, bar === 7 ? '.... s... ..SS .SSS' : '.... s... .... s...', KIT);
    if (bar === 8 || bar === 12) lay(events, bar, 'c... .... .... ....', KIT);
  });
  return { name: 'Sol na Estrada', bpm: 188, steps: PROGRESSION.length * BAR, events };
}

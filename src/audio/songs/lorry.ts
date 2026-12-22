import type { NoteEvent, Song } from '../notes';
import { BAR, type Hit, drum, lay, line, tone } from './kit';

/**
 * "Carga Pesada": the theme of the road with the boss's lorry on it. The riff of
 * "Pé na Estrada" still bounces off its low A, but the notes above it now come down
 * the whole scale with a B flat at the bottom, and where the tune used to go to D minor
 * it is pushed up a half step instead. The second half never opens out in the major:
 * it stays down in D minor and B flat. Under it all a bass and a kick drum that gallop,
 * and at the end of each round the lorry sounds its horn.
 */
const LEAD = `
  A4 A5 A4 G5    A4 F5 A4 E5      A4 D5 A4 C5    Bb4 - A4 -       |
  A4 A5 A4 G5    A4 F5 A4 E5      D#5 - E5 -     A4 - . .         |
  Bb4 Bb5 Bb4 A5 Bb4 F5 Bb4 D5    Bb4 F5 Bb4 D5  F5 - D5 -        |
  A4 A5 A4 G5    A4 E5 A4 D5      C5 - E5 -      A5 - - .         |
  C5 C5 F5 F5    A5 A5 A5 A5      G5 G5 F5 F5    C5 C5 A4 A4      |
  B4 B4 E5 E5    G#5 G#5 G#5 G#5  F5 F5 E5 E5    D5 D5 B4 B4      |
  A4 A5 A4 G5    A4 F5 A4 E5      A4 D5 A4 C5    E5 - A5 -        |
  G#5 - E5 -     B4 - G#4 -       E4 G#4 B4 D5   E5 G#5 B5 -      |
  A5 - - -       - - G5 -         F5 - - -       D5 - F5 -        |
  A5 - - -       - - D6 -         C6 - A5 -      F5 - - -         |
  E5 - - -       - - A5 -         C6 - - -       A5 - E5 -        |
  C5 - E5 -      A5 - G5 -        E5 - D#5 -     E5 - - -         |
  D5 - F5 -      Bb5 - - -        A5 - F5 -      D5 - - -         |
  F5 - Bb5 -     D6 - - -         Bb5 - F5 -     D5 - - -         |
  E5 E5 G#5 G#5  B5 B5 G#5 G#5    E5 E5 D5 D5    B4 B4 G#4 G#4    |
  E5 - - -       - - - -          E4 E4 E4 E4    E4 . E5 .        |
`;

/** The horn: two more notes under the long E of the last bar, all three at once. */
const HORN = ['B4', 'G#4'];

/** Root, fifth and octave for the bass; two notes of the chord for the rhythm stabs. */
const CHORDS: Readonly<Record<string, { bass: [string, string, string]; stab: [string, string] }>> = {
  Am: { bass: ['A2', 'E3', 'A3'], stab: ['C4', 'E4'] },
  Bb: { bass: ['Bb2', 'F3', 'Bb3'], stab: ['D4', 'F4'] },
  Dm: { bass: ['D3', 'A2', 'D3'], stab: ['F4', 'A3'] },
  F: { bass: ['F2', 'C3', 'F3'], stab: ['A3', 'C4'] },
  E7: { bass: ['E2', 'B2', 'E3'], stab: ['G#3', 'D4'] },
};

const PROGRESSION = ['Am', 'Am', 'Bb', 'Am', 'F', 'E7', 'Am', 'E7', 'Dm', 'Dm', 'Am', 'Am', 'Bb', 'Bb', 'E7', 'E7'];
const LAST = PROGRESSION.length - 1;

const KIT: Readonly<Record<string, Hit | readonly Hit[]>> = {
  k: drum('kick'),
  j: drum('kick', 0.5),
  s: drum('snare'),
  g: drum('snare', 0.45),
  h: drum('hat'),
  H: drum('hat', 1.6),
  c: drum('crash'),
  1: tone('tom', 'A3', 1, 0.8),
  2: tone('tom', 'E3', 1, 0.85),
  3: tone('tom', 'B2', 1, 0.9),
  // Everyone together, for the last five notes.
  U: [drum('snare'), drum('kick', 0.8)],
};

export function buildLorry(): Song {
  const events: NoteEvent[] = line(LEAD, PROGRESSION.length);
  for (const n of HORN) events.push({ step: LAST * BAR, ...tone('lead', n, 7, 0.75) });
  PROGRESSION.forEach((name, bar) => {
    const chord = CHORDS[name]!;
    const chorus = bar >= 8;
    const bass = {
      R: tone('bass', chord.bass[0], 2),
      r: tone('bass', chord.bass[0], 1, 0.85),
      f: tone('bass', chord.bass[1], 1, 0.85),
      O: tone('bass', chord.bass[2], 2, 0.9),
      o: tone('bass', chord.bass[2], 1, 0.85),
      L: tone('bass', chord.bass[0], 7),
    };
    const stab = { x: chord.stab.map((n) => tone('chord', n)) };

    if (bar === LAST) {
      // The horn over one held note, then five hits from everyone.
      lay(events, bar, 'c... .... UUUU U.U.', KIT);
      lay(events, bar, 'L... .... rrrr r.r.', bass);
      lay(events, bar, '.... .... xxxx x.x.', stab);
      return;
    }

    // The riff gallops; the second half pounds, root and octave.
    lay(events, bar, chorus ? 'R.O. R.O. R.O. R.O.' : 'R.rr R.rr R.rr R.of', bass);
    lay(events, bar, '..x. ..x. ..x. ..x.', stab);
    if (bar % 8 === 0 || bar === 12) lay(events, bar, 'c... .... .... ....', KIT);

    if (bar === 7) {
      lay(events, bar, 'k.jj ..jj k... ....', KIT);
      lay(events, bar, '.... s... s.ss 1122', KIT);
      lay(events, bar, '.h.. .h.. .... ....', KIT);
    } else if (bar === 14) {
      lay(events, bar, 'k.j. k.j. k.j. ....', KIT);
      lay(events, bar, '.... s... .... 1233', KIT);
      lay(events, bar, '.h.h .h.h .h.h ....', KIT);
    } else if (chorus) {
      lay(events, bar, 'k.j. k.j. k.j. k.j.', KIT);
      lay(events, bar, '.... s... .... s..g', KIT);
      lay(events, bar, '.H.h .h.h .H.h .h..', KIT);
    } else {
      lay(events, bar, 'k.jj ..jj k.jj ..jj', KIT);
      lay(events, bar, '.... s... .... s...', KIT);
      lay(events, bar, '.h.. .H.. .h.. .H..', KIT);
    }
  });
  return { name: 'Carga Pesada', bpm: 204, steps: PROGRESSION.length * BAR, events };
}

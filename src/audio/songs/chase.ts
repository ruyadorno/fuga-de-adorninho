import type { NoteEvent, Song } from '../notes';
import { BAR, type Hit, drum, lay, line, tone } from './kit';

/**
 * "Rasante": the running theme with the boss's helicopter over it. The riff is the one
 * of "Rumo à Praia", faster, with its F sharp flattened so the tune leans on the note
 * right above home, and a bass that gallops on one note under it. The chorus is no
 * longer a way out: it walks down Am, G, F, E, the oldest cadence in surf music, with
 * the lead picking every note four times over, and falls back into the riff.
 */
const LEAD = `
  E4 E4 G4 G4   B4 B4 G4 G4    A4 A4 G4 G4      F4 - E4 -        |
  E4 E4 G4 G4   B4 B4 E5 E5    F5 - E5 -        B4 - . .         |
  F4 F4 A4 A4   C5 C5 A4 A4    B4 B4 A4 A4      G4 - F4 -        |
  G4 G4 B4 B4   E5 - - -       . . B4 -         E5 - - .         |
  G5 - E5 -     C5 - E5 -      G5 G5 E5 E5      C5 - - -         |
  F#5 - D#5 -   B4 - D#5 -     F#5 F#5 D#5 D#5  B4 - - -         |
  E5 E5 D5 D5   B4 B4 G4 G4    E4 E4 G4 G4      B4 - - -         |
  B4 - A4 -     F#4 - D#4 -    B3 B3 D#4 D#4    F#4 A4 B4 D#5    |
  E5 E5 E5 E5   E5 E5 D5 D5    C5 C5 C5 C5      A4 A4 C5 C5      |
  D5 D5 D5 D5   D5 D5 G5 G5    F5 F5 D5 D5      B4 B4 B4 B4      |
  C5 C5 C5 C5   C5 C5 F5 F5    A5 A5 A5 A5      F5 F5 C5 C5      |
  B4 B4 B4 B4   E5 E5 G#5 G#5  B5 - A5 -        G#5 - - -        |
  E5 - A5 -     C6 - - -       B5 - A5 -        E5 - - -         |
  G5 - B5 -     D6 - - -       C6 - B5 -        G5 - - -         |
  A5 A5 F5 F5   C5 C5 F5 F5    A5 A5 C6 C6      A5 A5 F5 F5      |
  G#5 G#5 F5 F5 E5 E5 D5 D5    B4 B4 G#4 G#4    F4 F4 E4 .       |
`;

/** The note the bass gallops on, the one it jumps to, and two notes for the stabs. */
const CHORDS: Readonly<Record<string, { root: string; top: string; stab: [string, string] }>> = {
  E5: { root: 'E2', top: 'E3', stab: ['B3', 'E4'] },
  F: { root: 'F2', top: 'F3', stab: ['C4', 'F4'] },
  C: { root: 'C3', top: 'G3', stab: ['E4', 'G3'] },
  B7: { root: 'B2', top: 'B3', stab: ['D#4', 'A3'] },
  Am: { root: 'A2', top: 'A3', stab: ['C4', 'E4'] },
  G: { root: 'G2', top: 'G3', stab: ['B3', 'D4'] },
  E: { root: 'E2', top: 'E3', stab: ['G#3', 'B3'] },
  E7: { root: 'E2', top: 'E3', stab: ['G#3', 'D4'] },
};

const PROGRESSION = ['E5', 'E5', 'F', 'E5', 'C', 'B7', 'E5', 'B7', 'Am', 'G', 'F', 'E', 'Am', 'G', 'F', 'E7'];

const KIT: Readonly<Record<string, Hit>> = {
  k: drum('kick'),
  j: drum('kick', 0.55),
  s: drum('snare'),
  g: drum('snare', 0.45),
  h: drum('hat'),
  H: drum('hat', 1.6),
  c: drum('crash'),
  // three toms, for the roll down into the riff
  1: tone('tom', 'A3', 1, 0.8),
  2: tone('tom', 'E3', 1, 0.85),
  3: tone('tom', 'B2', 1, 0.9),
};

export function buildChase(): Song {
  const events: NoteEvent[] = line(LEAD, PROGRESSION.length);
  PROGRESSION.forEach((name, bar) => {
    const chord = CHORDS[name]!;
    const chorus = bar >= 8;
    const bass = {
      R: tone('bass', chord.root, 2),
      r: tone('bass', chord.root, 1, 0.85),
      O: tone('bass', chord.top, 2, 0.9),
      o: tone('bass', chord.top, 1, 0.85),
    };
    const stab = { x: chord.stab.map((n) => tone('chord', n)) };

    // The riff gallops; the chorus pounds, root and octave.
    lay(events, bar, chorus ? 'R.O. R.O. R.O. R.O.' : 'R.rr R.rr R.rr R.oo', bass);
    lay(events, bar, chorus ? '..x. x.x. ..x. x.x.' : '..x. ..x. ..x. ..x.', stab);
    if (bar % 8 === 0 || bar === 12) lay(events, bar, 'c... .... .... ....', KIT);

    if (bar === 7) {
      lay(events, bar, 'k.jj .... k... ....', KIT);
      lay(events, bar, '.... s... s.s. ssss', KIT);
      lay(events, bar, '.h.. .hHh .... ....', KIT);
    } else if (bar === 15) {
      lay(events, bar, 'k..j k..j .... ....', KIT);
      lay(events, bar, '.... s... 1122 33ss', KIT);
      lay(events, bar, 'Hhh. .hh. .... ....', KIT);
    } else if (chorus) {
      lay(events, bar, 'k..j k... k.j. k..j', KIT);
      lay(events, bar, '.... s..g .... s...', KIT);
      lay(events, bar, 'Hhh. .hh. Hh.h .hh.', KIT);
    } else {
      lay(events, bar, 'k.jj .... k.jj ....', KIT);
      lay(events, bar, '.... s... .... s..g', KIT);
      lay(events, bar, '.h.. .hHh .h.. .hH.', KIT);
    }
  });
  return { name: 'Rasante', bpm: 178, steps: PROGRESSION.length * BAR, events };
}

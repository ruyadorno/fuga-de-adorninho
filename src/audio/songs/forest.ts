import { type NoteEvent, type Song, noteToFreq } from '../notes';
import { BAR, type Hit, drum, lay, line, tone } from './kit';

/**
 * The theme of the forest, three ways. Its tune is four notes that climb, D F G A, with
 * room between them: he runs slower here than the traffic did, and the room is where
 * the drums of the forest go.
 *
 * "Trilha da Onça" is the trail by day: D minor with a bright C, a shaker, an agogô
 * and three drums that answer the tune. "Mata Fechada" is the same tune an octave down
 * where the trees close in: the C becomes an E flat, the bells go, the drums get heavy
 * and a cuíca growls from somewhere at the end of each line. A cuíca is what a jaguar
 * sounds like in a samba. "Bote da Onça" is the fight: faster, the gaps of the tune
 * filled with a low D that never stops, a bass that gallops, and the growl much nearer.
 */
export type Mood = 'trail' | 'deep' | 'hunt';

const RIFF: Readonly<Record<Mood, string>> = {
  trail: `
    D5 . F5 . G5 . A5 -      . . C6 . A5 . G5 .       |
    D5 . F5 . G5 . A5 -      . . G5 . F5 - D5 -       |
    C5 . E5 . G5 . C6 -      . . B5 . G5 . E5 .       |
    D5 . F5 . G5 . A5 -      D6 - C6 - A5 - - .       |
    Bb4 - D5 - F5 - Bb5 -    A5 - F5 - D5 - F5 -      |
    C5 - E5 - G5 - C6 -      Bb5 - G5 - E5 - G5 -     |
    D5 . F5 . G5 . A5 -      . . C6 . A5 . D6 -       |
    C#6 - - A5 - - E5 -      A4 C#5 E5 G5 A5 C#6 E6 - |
  `,
  deep: `
    D4 . F4 . G4 . A4 -      . . C5 . A4 . G4 .       |
    D4 . F4 . G4 . A4 -      . . G4 . F4 - D4 -       |
    Eb4 . G4 . Bb4 . Eb5 -   . . D5 . Bb4 . G4 .      |
    D4 . F4 . G4 . A4 -      D5 - C5 - A4 - - .       |
    Bb4 - D5 - F5 - Bb5 -    A5 - F5 - D5 - F5 -      |
    Eb5 - G5 - Bb5 - Eb6 -   D6 - Bb5 - G5 - Bb5 -    |
    D5 . F5 . G5 . A5 -      . . C6 . A5 . D6 -       |
    C#6 - - A5 - - E5 -      A4 C#5 E5 G5 A5 C#6 E6 - |
  `,
  hunt: `
    D5 D4 F5 D4 G5 D4 A5 -        D4 D4 C6 D4 A5 D4 G5 D4      |
    D5 D4 F5 D4 G5 D4 A5 -        D4 D4 G5 D4 F5 - D5 -        |
    Eb5 Eb4 G5 Eb4 Bb5 Eb4 Eb6 -  Eb4 Eb4 D6 Eb4 Bb5 Eb4 G5 Eb4 |
    D5 D4 F5 D4 G5 D4 A5 -        D6 - C6 - A5 - - .           |
    Bb4 Bb4 D5 D5 F5 F5 Bb5 Bb5   A5 A5 F5 F5 D5 D5 F5 F5      |
    Eb5 Eb5 G5 G5 Bb5 Bb5 Eb6 Eb6 D6 D6 Bb5 Bb5 G5 G5 Bb5 Bb5  |
    D5 D4 F5 D4 G5 D4 A5 -        D4 D4 C6 D4 A5 D4 D6 -       |
    C#6 - - A5 - - E5 -           A4 C#5 E5 G5 A5 C#6 E6 -     |
  `,
};

/** The second half, where the trees open for a moment: the same for all three. */
const CHORUS = `
    A5 - - - - - C6 -        A5 - - - F5 - - -        |
    G5 - - - - - C6 -        Bb5 - - - G5 - E5 -      |
    F5 - - A5 - - D6 -       - - - A5 - - F5 -        |
    E5 - - F5 - - D5 -       - - - - - - . .          |
    D5 - - F5 - - Bb5 -      A5 - - F5 - - D5 -       |
    G5 - - Bb5 - - D6 -      C6 - - Bb5 - - G5 -      |
    A5 A5 C#6 C#6 E6 E6 C#6 C#6   A5 A5 G5 G5 E5 E5 C#5 C#5 |
    A5 - - - - - - -         A4 A4 A4 A4 A4 . A5 .    |
`;

/** Root, fifth and octave for the bass; three notes for the stabs. */
const CHORDS: Readonly<Record<string, { bass: [string, string, string]; stab: [string, string, string] }>> = {
  Dm: { bass: ['D3', 'A2', 'D3'], stab: ['F3', 'A3', 'D4'] },
  C: { bass: ['C3', 'G2', 'C3'], stab: ['E3', 'G3', 'C4'] },
  Eb: { bass: ['Eb3', 'Bb2', 'Eb3'], stab: ['G3', 'Bb3', 'Eb4'] },
  Bb: { bass: ['Bb2', 'F2', 'Bb2'], stab: ['F3', 'Bb3', 'D4'] },
  F: { bass: ['F2', 'C3', 'F3'], stab: ['F3', 'A3', 'C4'] },
  Gm: { bass: ['G2', 'D3', 'G3'], stab: ['G3', 'Bb3', 'D4'] },
  A7: { bass: ['A2', 'E3', 'A3'], stab: ['G3', 'C#4', 'E4'] },
};

const SECOND_HALF = ['F', 'C', 'Dm', 'Dm', 'Bb', 'Gm', 'A7', 'A7'];
const PROGRESSION: Readonly<Record<Mood, string[]>> = {
  trail: ['Dm', 'Dm', 'C', 'Dm', 'Bb', 'C', 'Dm', 'A7', ...SECOND_HALF],
  deep: ['Dm', 'Dm', 'Eb', 'Dm', 'Bb', 'Eb', 'Dm', 'A7', ...SECOND_HALF],
  hunt: ['Dm', 'Dm', 'Eb', 'Dm', 'Bb', 'Eb', 'Dm', 'A7', ...SECOND_HALF],
};
const LAST = 15;

const KIT: Readonly<Record<string, Hit | readonly Hit[]>> = {
  k: drum('kick'),
  j: drum('kick', 0.5),
  s: drum('snare'),
  g: drum('snare', 0.45),
  h: drum('hat'),
  H: drum('hat', 1.6),
  c: drum('crash', 0.8),
  // The shaker, and its accent.
  z: drum('ganza', 0.5),
  Z: drum('ganza', 0.9),
  t: drum('tamborim', 0.7),
  // The two bells of the agogô.
  a: tone('agogo', 'E5', 1, 0.7),
  A: tone('agogo', 'A5', 1, 0.8),
  // Three drums, high to low.
  1: tone('tom', 'A3', 1, 0.8),
  2: tone('tom', 'F3', 1, 0.85),
  3: tone('tom', 'D3', 1, 0.9),
  // The growl: a cuíca pulled low, then lower.
  w: tone('cuica', 'A3', 3, 0.7),
  W: tone('cuica', 'D3', 4, 0.9),
  // Everyone together, for the last five notes.
  U: [drum('snare'), drum('kick', 0.8)],
};

const NAMES: Readonly<Record<Mood, string>> = { trail: 'Trilha da Onça', deep: 'Mata Fechada', hunt: 'Bote da Onça' };
const TEMPO: Readonly<Record<Mood, number>> = { trail: 160, deep: 166, hunt: 184 };

export function buildForest(mood: Mood): Song {
  const progression = PROGRESSION[mood];
  const events: NoteEvent[] = line(RIFF[mood] + CHORUS, progression.length);
  // In the fight the low note that fills the gaps is played softer, so the tune still stands out.
  const pedal = noteToFreq('G4');
  if (mood === 'hunt') {
    for (const e of events) if (e.step < 8 * BAR && e.len === 1 && e.freq !== undefined && e.freq < pedal) e.vel = 0.55;
  }
  progression.forEach((name, bar) => {
    const chord = CHORDS[name]!;
    const chorus = bar >= 8;
    const bass = {
      R: tone('bass', chord.bass[0], 2),
      r: tone('bass', chord.bass[0], 1, 0.85),
      F: tone('bass', chord.bass[1], 2, 0.9),
      f: tone('bass', chord.bass[1], 1, 0.85),
      O: tone('bass', chord.bass[2], 2, 0.9),
      L: tone('bass', chord.bass[0], 6),
    };
    const stab = {
      X: chord.stab.map((n) => tone('chord', n, 2)),
      x: chord.stab.map((n) => tone('chord', n, 1, 0.85)),
    };

    if (bar === LAST) {
      // One held note with the drums rolling down under it, then five hits from everyone.
      lay(events, bar, mood === 'trail' ? 'c... 1.2. UUUU U.U.' : 'c... 1233 UUUU U.U.', KIT);
      lay(events, bar, 'L... .... rrrr r.r.', bass);
      lay(events, bar, 'X... .... xxxx x.x.', stab);
      if (mood !== 'trail') lay(events, bar, 'W... .... .... ....', KIT);
      return;
    }
    if (bar % 8 === 0) lay(events, bar, 'c... .... .... ....', KIT);

    if (mood === 'trail') {
      lay(events, bar, 'R... ..F. R... ..O.', bass);
      lay(events, bar, '..x. .x.. ..x. .x.x', stab);
      lay(events, bar, 'zzZz zzZz zzZz zzZz', KIT);
      lay(events, bar, chorus ? 'k... ..j. k... ..j.' : 'k... .... k... ..j.', KIT);
      lay(events, bar, 'a..A ..a. .A.. a...', KIT);
      lay(events, bar, bar === 7 ? '.... 1.1. 2.2. 3333' : '.... ..1. .... 2.3.', KIT);
      if (chorus) lay(events, bar, '.... t... .... t..t', KIT);
    } else if (mood === 'deep') {
      // A bass that hardly moves, heavy drums, and the growl where each line of the tune ends.
      lay(events, bar, chorus ? 'R..R ..F. R..R ..O.' : 'R..r ..r. R..r ..r.', bass);
      lay(events, bar, chorus ? '..X. ...x ..X. ...x' : '.... ..X. .... ..X.', stab);
      lay(events, bar, 'z.Z. z.Z. z.Z. z.Z.', KIT);
      lay(events, bar, 'k... ..j. k..j ....', KIT);
      lay(events, bar, bar === 7 ? '..3. 3.2. 2.1. 1233' : '..3. .... ..3. 2.33', KIT);
      lay(events, bar, '.... s... .... s...', KIT);
      if (bar % 4 === 3) lay(events, bar, '.... .... .... w...', KIT);
    } else {
      // The gallop: root, root and fifth, over and over, with the snare driving.
      lay(events, bar, chorus ? 'R.O. R.O. R.O. R.O.' : 'R.rr R.rr R.rr R.rf', bass);
      lay(events, bar, '..x. ..x. ..x. ..x.', stab);
      lay(events, bar, chorus ? 'k.j. k.j. k.j. k.j.' : 'k.jj ..jj k.jj ..jj', KIT);
      lay(events, bar, bar === 7 ? '.... s... s.ss 1233' : '.... s... .... s..g', KIT);
      lay(events, bar, '.h.h .H.h .h.h .H.h', KIT);
      if (!chorus) lay(events, bar, '.... ..3. .... ..3.', KIT);
      if (bar % 4 === 3) lay(events, bar, '.... .... ..w. ....', KIT);
      if (bar === 4 || bar === 12) lay(events, bar, 'W... .... .... ....', KIT);
    }
  });
  return { name: NAMES[mood], bpm: TEMPO[mood], steps: progression.length * BAR, events };
}

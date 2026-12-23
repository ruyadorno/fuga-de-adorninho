import { type NoteEvent, type Song, noteToFreq } from '../notes';
import { BAR, type Hit, drum, lay, line, tone } from './kit';

/**
 * The theme of the beach, four ways. Its tune is the forest's climb turned to the sun: a
 * chord of D major going up, A D F# A, where the forest went up D minor.
 *
 * "Pé na Areia" is midday on the crowded sand: bright, the chords on the off beats as a
 * samba-reggae has them, a shaker, the two bells and a tamborim. "Maré Alta" is the same
 * tune at sunset with the tide in: it turns to B minor, its long notes are left to ring,
 * and the bells play an ijexá over three slow drums. "Hora Extra" is the final fight:
 * the tune in D minor with a low D under it that never stops, and the heavy drums of a
 * maracatu with its snare rolling. "Luau" is the tune again when it is all over: slow,
 * major, a shaker and the drums by the fire.
 */
export type Hour = 'sand' | 'tide' | 'boss' | 'luau';

const SAND = `
    A4 . D5 . F#5 - A5 -      . . F#5 . D5 . F#5 .       |
    A4 . D5 . F#5 - A5 -      . . B5 . A5 - F#5 -       |
    B4 . D5 . G5 - B5 -      . . A5 . G5 . D5 .       |
    A4 . C#5 . E5 - A5 -     G5 - F#5 - E5 - - .       |
    B4 - D5 - F#5 - B5 -      A5 - F#5 - D5 - F#5 -      |
    B4 - D5 - G5 - B5 -      A5 - G5 - D5 - G5 -      |
    A4 . C#5 . E5 . A5 -     . . G5 . E5 . C#5 .      |
    C#6 - - A5 - - E5 -      A4 C#5 E5 G5 A5 C#6 E6 - |
`;

const RIFF: Readonly<Record<Hour, string>> = {
  sand: SAND,
  luau: SAND,
  tide: `
    B4 . D5 . F#5 - - -       . . A5 . F#5 . D5 .       |
    B4 . D5 . F#5 - - -       . . E5 . D5 - B4 -       |
    B4 . D5 . G5 - - -       . . F#5 . D5 . B4 .       |
    A4 . C#5 . E5 - - -      A5 - G5 - E5 - - .       |
    B4 - D5 - F#5 - B5 -      A5 - F#5 - D5 - F#5 -      |
    B4 - D5 - G5 - B5 -      A5 - G5 - D5 - G5 -      |
    F#4 . A#4 . C#5 . F#5 -    . . E5 . C#5 . A#4 .     |
    A#5 - - F#5 - - C#5 -     F#4 A#4 C#5 E5 F#5 A#5 C#6 - |
  `,
  boss: `
    A4 D4 D5 D4 F5 D4 A5 -        D4 D4 F5 D4 D5 D4 F5 D4     |
    A4 D4 D5 D4 F5 D4 A5 -        D4 D4 Bb5 D4 A5 - F5 -       |
    Bb4 Bb3 D5 Bb3 F5 Bb3 Bb5 -   Bb3 Bb3 A5 Bb3 F5 Bb3 D5 Bb3 |
    G4 C4 C5 C4 E5 C4 G5 -         F5 - E5 - C5 - - .           |
    A4 A4 D5 D5 F5 F5 A5 A5      G5 G5 F5 F5 D5 D5 F5 F5   |
    Bb4 Bb4 D5 D5 F5 F5 Bb5 Bb5  A5 A5 F5 F5 D5 D5 F5 F5   |
    A4 A3 C#5 A3 E5 A3 A5 -        A3 A3 G5 A3 E5 A3 C#5 A3      |
    C#6 - - A5 - - E5 -            A4 C#5 E5 G5 A5 C#6 E6 -      |
  `,
};

/** The second half, where the sea opens: long notes over G, A and D. */
const OPEN = `
    B5 - - - - - D6 -        B5 - - - G5 - - -        |
    A5 - - - - - C#6 -       E6 - - - C#6 - A5 -      |
    F#5 - - A5 - - D6 -       - - - A5 - - F#5 -        |
    D5 - - F#5 - - B5 -       - - - - - - . .          |
    G5 - - B5 - - D6 -       B5 - - G5 - - D5 -       |
    A5 - - C#6 - - E6 -      D6 - - C#6 - - A5 -      |
`;

const CHORUS: Readonly<Record<Hour, string>> = {
  sand: `${OPEN}
    D6 D6 A5 A5 F#5 F#5 A5 A5       D6 D6 E6 E6 D6 D6 A5 A5 |
    D6 - - - - - - -              D5 D5 D5 D5 D5 . D6 .   |
  `,
  luau: `${OPEN}
    D6 - A5 - F#5 - A5 -           D6 - E6 - D6 - A5 -     |
    D6 - - - - - - -              - - - - - - . .         |
  `,
  tide: `${OPEN}
    F#5 F#5 A#5 A#5 C#6 C#6 A#5 A#5 F#5 F#5 E5 E5 C#5 C#5 A#4 A#4 |
    B4 - - - - - - -              B4 B4 B4 B4 B4 . B5 .   |
  `,
  boss: `
    Bb5 - - - - - D6 -       Bb5 - - - F5 - - -      |
    G5 - - - - - C6 -        E6 - - - C6 - G5 -       |
    F5 - - A5 - - D6 -      - - - A5 - - F5 -       |
    D5 - - F5 - - A5 -      - - - - - - . .          |
    F5 - - Bb5 - - D6 -     Bb5 - - F5 - - D5 -     |
    G5 - - C6 - - E6 -       D6 - - C6 - - G5 -       |
    A5 A5 C#6 C#6 E6 E6 C#6 C#6   A5 A5 G5 G5 E5 E5 C#5 C#5 |
    D5 - - - - - - -              D4 D4 D4 D4 D4 . D5 .   |
  `,
};

/** Root, fifth and octave for the bass; three notes for the stabs. */
const CHORDS: Readonly<Record<string, { bass: [string, string, string]; stab: [string, string, string] }>> = {
  D: { bass: ['D3', 'A2', 'D3'], stab: ['F#3', 'A3', 'D4'] },
  G: { bass: ['G2', 'D3', 'G3'], stab: ['G3', 'B3', 'D4'] },
  A: { bass: ['A2', 'E3', 'A3'], stab: ['E3', 'A3', 'C#4'] },
  A7: { bass: ['A2', 'E3', 'A3'], stab: ['G3', 'C#4', 'E4'] },
  Bm: { bass: ['B2', 'F#2', 'B2'], stab: ['F#3', 'B3', 'D4'] },
  'F#7': { bass: ['F#2', 'C#3', 'F#3'], stab: ['E3', 'A#3', 'C#4'] },
  Dm: { bass: ['D3', 'A2', 'D3'], stab: ['F3', 'A3', 'D4'] },
  Bb: { bass: ['Bb2', 'F2', 'Bb2'], stab: ['F3', 'Bb3', 'D4'] },
  C: { bass: ['C3', 'G2', 'C3'], stab: ['E3', 'G3', 'C4'] },
};

const MAJOR = ['D', 'D', 'G', 'A', 'Bm', 'G', 'A', 'A7', 'G', 'A', 'D', 'Bm', 'G', 'A', 'D', 'D'];
const PROGRESSION: Readonly<Record<Hour, string[]>> = {
  sand: MAJOR,
  luau: MAJOR,
  tide: ['Bm', 'Bm', 'G', 'A', 'Bm', 'G', 'F#7', 'F#7', 'G', 'A', 'D', 'Bm', 'G', 'A', 'F#7', 'Bm'],
  boss: ['Dm', 'Dm', 'Bb', 'C', 'Dm', 'Bb', 'A7', 'A7', 'Bb', 'C', 'Dm', 'Dm', 'Bb', 'C', 'A7', 'Dm'],
};
const LAST = 15;

const KIT: Readonly<Record<string, Hit | readonly Hit[]>> = {
  k: drum('kick'),
  j: drum('kick', 0.5),
  s: drum('snare'),
  g: drum('snare', 0.4),
  h: drum('hat'),
  c: drum('crash', 0.8),
  // The shaker, and its accent.
  z: drum('ganza', 0.5),
  Z: drum('ganza', 0.9),
  t: drum('tamborim', 0.7),
  // The two bells of the agogô, and the one low bell of a maracatu.
  a: tone('agogo', 'F#5', 1, 0.7),
  A: tone('agogo', 'A5', 1, 0.8),
  o: tone('agogo', 'A4', 1, 0.8),
  // Three drums, high to low: by the fire, under the ijexá, and as the alfaias of the fight.
  1: tone('tom', 'A3', 1, 0.8),
  2: tone('tom', 'F#3', 1, 0.85),
  3: tone('tom', 'D3', 1, 0.9),
  4: tone('tom', 'A2', 1, 0.85),
  // Everyone together, for the last five notes.
  U: [drum('snare'), drum('kick', 0.8)],
};

const NAMES: Readonly<Record<Hour, string>> = { sand: 'Pé na Areia', tide: 'Maré Alta', boss: 'Hora Extra', luau: 'Luau' };
const TEMPO: Readonly<Record<Hour, number>> = { sand: 170, tide: 158, boss: 192, luau: 118 };

export function buildBeach(hour: Hour): Song {
  const progression = PROGRESSION[hour];
  const events: NoteEvent[] = line(RIFF[hour] + CHORUS[hour], progression.length);
  // In the fight the low note that fills the gaps is played softer, so the tune still stands out.
  const pedal = noteToFreq('E4');
  if (hour === 'boss') {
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
      // Left to ring, by the fire.
      w: chord.stab.map((n) => tone('chord', n, 6, 0.8)),
    };

    if (hour === 'luau') {
      // No kit at all: a shaker, three drums, and chords that ring.
      lay(events, bar, bar === LAST ? 'L... .... .... ....' : 'L... .... F... ..O.', bass);
      lay(events, bar, bar === LAST ? 'w... .... .... ....' : 'w... .... w... ....', stab);
      lay(events, bar, 'z.Z. z.Z. z.Z. z.Z.', KIT);
      lay(events, bar, bar === LAST ? '3... .... .... ....' : chorus ? '3..2 ..1. 3... 2.1.' : '3... ..2. 3... 1...', KIT);
      return;
    }
    if (bar === LAST) {
      // One held note with the drums rolling down under it, then five hits from everyone.
      lay(events, bar, 'c... 1.2. UUUU U.U.', KIT);
      lay(events, bar, 'L... .... rrrr r.r.', bass);
      lay(events, bar, 'X... .... xxxx x.x.', stab);
      return;
    }
    if (bar % 8 === 0) lay(events, bar, 'c... .... .... ....', KIT);

    if (hour === 'sand') {
      lay(events, bar, 'R..R ..F. R..R ..O.', bass);
      lay(events, bar, '..x. ..x. ..x. ..x.', stab);
      lay(events, bar, 'zzZz zzZz zzZz zzZz', KIT);
      lay(events, bar, chorus ? 'k... ..j. k.k. ..j.' : 'k... ...j k... ..j.', KIT);
      lay(events, bar, bar === 7 ? '.... s... s.ss 1223' : '.... s... .... s..g', KIT);
      lay(events, bar, 'A..a ..A. .a.. A.a.', KIT);
      if (chorus) lay(events, bar, 't..t ..t. .t.t ..t.', KIT);
    } else if (hour === 'tide') {
      // An ijexá: the bells carry it, the drums are slow, and the bass waits for them.
      lay(events, bar, chorus ? 'R... ..r. F... ..O.' : 'R... ..r. .... ..F.', bass);
      lay(events, bar, chorus ? 'X... ..x. ..X. ....' : 'X... .... ..X. ....', stab);
      lay(events, bar, 'z.Z. z.Z. z.Z. z.Z.', KIT);
      lay(events, bar, 'A.a. aa.A .A.a a.A.', KIT);
      lay(events, bar, bar === 7 ? '3..2 ..3. 2.2. 1123' : '3..2 ..3. 3.2. ..1.', KIT);
      lay(events, bar, 'k... .... j... ....', KIT);
    } else {
      // A maracatu: the low drums on a figure that limps, the snare never still, one bell.
      lay(events, bar, chorus ? 'R.O. R.O. R.O. R.O.' : 'R.rr R.rr R.rr R.rf', bass);
      lay(events, bar, '..x. ..x. ..x. ..x.', stab);
      lay(events, bar, '4..4 ..4. ..4. 4.3.', KIT);
      lay(events, bar, 'j..j ..j. ..j. j...', KIT);
      lay(events, bar, bar === 7 ? 'g.gg s.gg ssss 1234' : 'g.gg s.gg g.gg s.sg', KIT);
      lay(events, bar, 'o... o.o. ..o. o...', KIT);
      lay(events, bar, 'Z.zz Z.zz Z.zz Z.zz', KIT);
    }
  });
  return { name: NAMES[hour], bpm: TEMPO[hour], steps: progression.length * BAR, events };
}

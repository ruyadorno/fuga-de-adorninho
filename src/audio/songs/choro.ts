import { type NoteEvent, type Song, noteToFreq } from '../notes';
import { BAR, HALF, type Hit, chart, drum, lay, line, part, tone } from './kit';

/**
 * "Chorinho do Expediente": a choro for the office. The lead runs in sixteenths the way
 * a flute or a bandolim does: a rest, three notes up the chord, a held one and a turn
 * under it. Three themes in the order A B A C, as a choro is built. A is in G major and
 * goes round its dominants; B drops to E minor and sings in longer, pushed notes; C is
 * the trio in C major, all scales coming down. The bass walks between the chords like
 * the low strings of a seven-string guitar, a cavaquinho strums, and a pandeiro keeps
 * the time. The second A has a held second voice under it. Thirty-two bars.
 */
const THEME_A = (pickup: string) => `
  . D5 G5 B5     D6 - C#6 D6    B5 - G5 -      D5 - G5 B5     |
  . E5 G#5 B5    D6 - C#6 D6    C6 - A5 -      E5 - A5 C6     |
  . D5 F#5 A5    C6 - B5 C6     A5 - F#5 -     D5 - F#5 A5    |
  G5 - B5 D6     - B5 G5 -      F#5 - A5 -     D5 - . .       |
  . D5 G5 B5     D6 - C#6 D6    B5 - G5 -      F5 - D5 F5     |
  E5 - G5 C6     - B5 C6 G5     E5 - G5 Bb5    - A5 Bb5 G5    |
  D5 G5 B5 D6    - B5 G5 D5     E5 G#5 B5 D6   - B5 G#5 E5    |
  C#5 E5 G5 A5   C6 A5 F#5 D5   G5 - - -       ${pickup}      |
`;

const THEME_B = `
  B5 - - G5      - - E5 -       F#5 - G5 B5    - - - -        |
  A5 - - F#5     - - D#5 -      D#5 - F#5 A5   - - - -        |
  B5 - - G5      - - E5 -       G#5 - B5 D6    - - - -        |
  C6 - - A5      - - E5 -       A5 - - -       . E5 A5 B5     |
  C6 - - B5      - A5 - -       C6 - - A5      - F#5 - -      |
  B5 - - A5      - G5 - -       B5 - - G5      - E5 - -       |
  A5 - - F#5     - E5 - C5      B4 D#5 F#5 A5  B5 - - -       |
  G5 - E5 -      B4 - E5 -      . D5 F#5 A5    C6 - A5 F#5    |
`;

const THEME_C = `
  C6 B5 A5 G5    E5 - G5 -      C6 B5 A5 G5    E5 - C5 -      |
  D6 C6 B5 G5    F5 - G5 -      D6 C6 B5 G5    F5 - D5 -      |
  B4 D5 F5 G5    B5 - - G5      F5 - D5 -      B4 - D5 F5     |
  E5 - G5 C6     - G5 E5 -      C5 - - -       . G5 A5 B5     |
  C6 B5 A5 G5    E5 - G5 -      C6 Bb5 A5 G5   E5 - G5 Bb5    |
  A5 - F5 A5     C6 - A5 -      A5 - F#5 A5    C6 - A5 -      |
  G5 - E5 G5     C6 - G5 -      G5 - E5 G5     C#6 - A5 -     |
  D6 - A5 F5     D5 F5 G5 B5    C6 - - .       . . . .        |
`;

const LEAD = THEME_A('. D#5 E5 G5') + THEME_B + THEME_A('. G5 A5 B5') + THEME_C;

const CHART_A = 'G G | E7 Am | D7 D7 | G D7 | G G7 | C C#dim | G/D E7 | A7+D7 G';
const CHART_B = 'Em Em | B7 B7 | Em E7 | Am Am | Am D7 | G C | F#m7b5 B7 | Em D7';
const CHART_C = 'C C | G7 G7 | G7 G7 | C C | C C7 | F F#dim | C/G A7 | Dm+G7 C';
const CHART = chart([CHART_A, CHART_B, CHART_A, CHART_C].join(' | '));

/** The note the bass sits on, the one it leans on, and three strings of the cavaquinho. */
const CHORDS: Readonly<Record<string, { root: string; fifth: string; strum: [string, string, string] }>> = {
  G: { root: 'G2', fifth: 'D3', strum: ['B3', 'D4', 'G4'] },
  'G/D': { root: 'D3', fifth: 'G2', strum: ['B3', 'D4', 'G4'] },
  G7: { root: 'G2', fifth: 'D3', strum: ['B3', 'D4', 'F4'] },
  E7: { root: 'E2', fifth: 'B2', strum: ['B3', 'D4', 'G#4'] },
  Am: { root: 'A2', fifth: 'E2', strum: ['C4', 'E4', 'A4'] },
  A7: { root: 'A2', fifth: 'E2', strum: ['A3', 'C#4', 'G4'] },
  D7: { root: 'D3', fifth: 'A2', strum: ['A3', 'C4', 'F#4'] },
  Dm: { root: 'D3', fifth: 'A2', strum: ['A3', 'D4', 'F4'] },
  C: { root: 'C3', fifth: 'G2', strum: ['C4', 'E4', 'G4'] },
  'C/G': { root: 'G2', fifth: 'C3', strum: ['C4', 'E4', 'G4'] },
  C7: { root: 'C3', fifth: 'G2', strum: ['Bb3', 'C4', 'E4'] },
  'C#dim': { root: 'C#3', fifth: 'G2', strum: ['Bb3', 'C#4', 'E4'] },
  Em: { root: 'E2', fifth: 'B2', strum: ['B3', 'E4', 'G4'] },
  B7: { root: 'B2', fifth: 'F#2', strum: ['A3', 'D#4', 'F#4'] },
  'F#m7b5': { root: 'F#2', fifth: 'C3', strum: ['A3', 'C4', 'E4'] },
  F: { root: 'F2', fifth: 'C3', strum: ['A3', 'C4', 'F4'] },
  'F#dim': { root: 'F#2', fifth: 'C3', strum: ['A3', 'C4', 'Eb4'] },
};

/** The baixaria: where the bass leaves its pattern and walks to the next chord. By half bar. */
const WALKS: Readonly<Record<number, string>> = {
  7: 'D3 - C3 -  B2 - A2 -',
  15: 'G2 - B2 -  D3 - D#3 -',
  23: 'A2 - C3 -  E3 - A3 -',
  31: 'D3 - F#3 -  A3 - F#3 -',
  39: 'D3 - C3 -  B2 - A2 -',
  47: 'G2 - A2 -  B2 - - -',
  55: 'C3 - E3 -  G3 - E3 -',
  63: 'C3 - - -  B2 - A2 -',
};

/** A second voice under the lead, one held note for each half bar: thirds and sevenths. */
const SECOND_A = 'B4 D5 | D5 C5 | C5 C5 | B4 A4 | D5 F5 | E5 E5 | D5 D5 | C#5+C5 B4';
const SECOND_C = 'G4 G4 | F4 F4 | F4 D4 | E4 E4 | G4 Bb4 | A4 A4 | G4 G4 | F4 E4';

/** The pandeiro: the thumb on the skin, the jingles, and a slap before each second beat. */
const PANDEIRO: Readonly<Record<string, Hit>> = {
  K: drum('kick', 0.55),
  k: drum('kick', 0.35),
  X: drum('ganza', 0.9),
  x: drum('ganza', 0.4),
  t: drum('tamborim', 0.5),
  T: drum('tamborim', 0.65),
};

export function buildChoro(): Song {
  const bars = CHART.length / 2;
  const events: NoteEvent[] = line(LEAD, bars);

  const second = (src: string, fromBar: number) =>
    chart(src).forEach((notes, i) => {
      const len = HALF / notes.length;
      notes.forEach((n, j) => events.push({ step: fromBar * BAR + i * HALF + j * len, ...tone('chord', n, len, 1.3) }));
    });
  second(SECOND_A, 16);
  second(SECOND_C, 24);

  CHART.forEach((names, half) => {
    const at = half * HALF;
    const bar = Math.floor(half / 2);
    const side = half % 2 === 0 ? (p: string) => `${p} .... ....` : (p: string) => `.... .... ${p}`;
    const chords = names.map((n) => CHORDS[n]!);
    const next = CHORDS[CHART[(half + 1) % CHART.length]![0]!]!;
    const last = half === CHART.length - 1;

    // The bass: the root, a touch of the fifth, the fifth, and a step up into the next root.
    const walk = WALKS[half];
    if (walk) {
      events.push(...part(walk, 'bass', at));
    } else {
      const first = chords[0]!;
      const then = chords[1] ?? first;
      const lean = chords.length > 1 ? then.root : first.fifth;
      const into: Hit =
        next.root === then.root ? tone('bass', then.root, 1, 0.7) : { voice: 'bass', freq: noteToFreq(next.root) / 2 ** (1 / 12), len: 1, vel: 0.7 };
      lay(events, bar, side('R..f F..n'), {
        R: tone('bass', first.root, 3),
        f: tone('bass', lean, 1, 0.7),
        F: tone('bass', lean, 3, 0.9),
        n: into,
      });
    }

    // The break at the very end: one chord from everyone, and the bass walks home alone.
    if (last) {
      lay(events, bar, side('x... ....'), { x: chords[0]!.strum.map((n) => tone('chord', n, 1, 0.85)) });
      lay(events, bar, side('K... ....'), PANDEIRO);
      return;
    }

    // The cavaquinho, and the pandeiro. The second A brings a tamborim along.
    chords.forEach((chord, i) => {
      const strum = { x: chord.strum.map((n) => tone('chord', n, 1, 0.85)) };
      if (chords.length === 1) lay(events, bar, side('x.xx .xx.'), strum);
      else lay(events, bar, side(i === 0 ? 'x.xx ....' : '.... x.x.'), strum);
    });
    lay(events, bar, side('XxxX XxxX'), PANDEIRO);
    lay(events, bar, side('K... k.t.'), PANDEIRO);
    if (bar >= 16 && bar < 24) lay(events, bar, side(half % 2 === 0 ? 'T..T .T..' : '.T.T ..T.'), PANDEIRO);
  });
  return { name: 'Chorinho do Expediente', bpm: 138, steps: bars * BAR, events };
}

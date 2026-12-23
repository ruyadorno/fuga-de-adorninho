import type { Song } from '../notes';
import { KIT, arrange } from './band';

/**
 * "Samba do Viaduto": the streets. A is in C major: the tune waits half a beat, says
 * two notes and lands early on the third, a step higher over each chord. B is the same
 * street in A minor, in longer phrases. C is the trio in F major, running in
 * sixteenths with the agogô over it. Under it all a small bateria: the surdo answering
 * on two, the tamborim's teleco-teco, the ganzá, and a cuíca that laughs when the tune
 * leaves it room. Thirty-two bars, A B A C.
 */
const THEME_A = `
  . . E5 G5      - C6 - B5      - - A5 -       G5 - - -       |
  . . E5 G5      - C#6 - B5     - - A5 -       G5 - E5 -      |
  . . F5 A5      - D6 - C6      - - A5 -       F5 - - -       |
  . . F5 G5      - B5 - A5      - - G5 -       D5 - - -       |
  . . E5 G5      - C6 - B5      - - Bb5 -      G5 - E5 -      |
  A5 - - F5      - - C6 -       A5 - - F#5     - - C6 -       |
  G5 - - E5      - - C6 -       G5 - - E5      - - C#6 -      |
  D6 - A5 F5     G5 - B5 D6     C6 - - -       . . . .        |
`;

const THEME_B = `
  E5 - A5 C6     - - B5 -       A5 - - E5      - - - -        |
  E5 - G#5 B5    - - A5 -       G#5 - - E5     - - - -        |
  E5 - A5 C6     - - B5 -       A5 - - C6      - - - -        |
  C#6 - - -      - - Bb5 -      A5 - G5 -      E5 - - -       |
  F5 - A5 D6     - - C6 -       A5 - - F5      - - - -        |
  F5 - G5 B5     - - A5 -       G5 - - D5      - - - -        |
  E5 - - G5      - - C6 -       C#6 - - A5     - - G5 -       |
  F5 - - A5      - - D6 -       B5 - - G5      - - . .        |
`;

const THEME_C = `
  C6 A5 F5 A5    C6 - A5 -      C6 A5 F5 A5    C6 - - -       |
  D6 C6 A5 C6    D6 - C6 -      A5 - F5 -      A5 - - -       |
  Bb5 G5 E5 G5   Bb5 - G5 -     Bb5 G5 E5 G5   Bb5 - - -      |
  C6 Bb5 G5 Bb5  C6 - Bb5 -     G5 - E5 -      G5 - - -       |
  C6 A5 F5 A5    C6 - A5 -      Eb6 C6 A5 C6   Eb6 - - -      |
  D6 Bb5 F5 Bb5  D6 - Bb5 -     Db6 Bb5 F5 Bb5 Db6 - - -      |
  C6 - A5 F5     - A5 C6 -      C6 - A5 F#5    - A5 D6 -      |
  B5 - G5 -      D5 - G5 B5     D6 - - -       . . . .        |
`;

const CHART_A = 'C C | A7 A7 | Dm Dm | G7 G7 | C C7 | F F#dim | C/G A7 | Dm+G7 C';
const CHART_B = 'Am Am | E7 E7 | Am Am | A7 A7 | Dm Dm | G7 G7 | C A7 | Dm G7';
const CHART_C = 'F F | F F | C7 C7 | C7 C7 | F F7 | Bb Bbm | F D7 | G7 G7';

export function buildSamba(): Song {
  return arrange({
    name: 'Samba do Viaduto',
    bpm: 152,
    lead: THEME_A + THEME_B + THEME_A + THEME_C,
    chart: [CHART_A, CHART_B, CHART_A, CHART_C].join(' | '),
    kit: KIT,
    walks: {
      7: 'G2 - - -  A2 - B2 -',
      15: 'C3 - - -  B2 - - -',
      31: 'G2 - - -  A2 - B2 -',
      39: 'G2 - - -  A2 - B2 -',
      47: 'C3 - - -  D3 - E3 -',
    },
    groove: (half, bar) => {
      const even = half % 2 === 0;
      // The break at the very end: four hits from everyone, and a breath.
      if (half === 63) return { bass: 'r.rr .r..', strum: 'x.xx .x..', drums: ['B.BB .B..'] };
      const drums = ['XxxX XxxX', 'M... O...', 'K..k ...k'];
      const verse = bar >= 8 && bar < 16;
      if (!verse) drums.push(even ? 'T.tT .T.t' : '.T.t .Tt.');
      if (bar >= 24) drums.push(even ? 'L.HH .L.H' : '.L.H H.L.');
      // The cuíca, where the tune has stopped at the end of each A.
      if (half === 15 || half === 47) drums.push('.... qqQ.');
      return { bass: 'R..f F..n', strum: 'x.xx .xx.', drums };
    },
  });
}

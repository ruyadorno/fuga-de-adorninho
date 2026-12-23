import type { Song } from '../notes';
import { KIT, arrange } from './band';
import { MARCHINHA_CHART, MARCHINHA_LEAD } from './marchinha';

/**
 * The beach has the music of Bahia, and at the very end a bossa nova.
 *
 * "Pé na Areia" is the beach at midday: an axé in A major. The tune comes down three
 * steps, early each time, over surdos that answer on two, a repique playing the clave
 * of the samba-reggae and a guitar off the beat. The middle part is in F sharp minor,
 * short calls the drums answer, and the trio in D major runs. Thirty-two bars, A B A C.
 */
const AXE_A = `
  C#6 - - B5     - - A5 -       - - E5 -       F#5 - A5 -     |
  C#6 - - B5     - - A5 -       - - F#5 -      A5 - - -       |
  D6 - - C#6     - - B5 -       - - A5 -       B5 - D6 -      |
  B5 - - -       - - G#5 -      E5 - - -       . . E5 A5      |
  C#6 - - B5     - - A5 -       - - E5 -       F#5 - A5 -     |
  C#6 - - B5     - - A5 -       - - F#5 -      A5 - C#6 -     |
  D6 - - B5      - - A5 -       B5 - - G#5     - - E5 -       |
  A5 - - -       - - - -        . . . .        . . . .        |
`;

const AXE_B = `
  F#5 A5 C#6 -   A5 - F#5 -     A5 - - -       . . . .        |
  F5 G#5 B5 -    G#5 - F5 -     G#5 - - -      . . . .        |
  F#5 A5 C#6 -   A5 - F#5 -     C#6 - - -      . . . .        |
  D#6 - - B5     - - A5 -       F#5 - - D#5    - - F#5 -      |
  F#5 - - A5     - - D6 -       - - A5 -       F#5 - - -      |
  E5 - - A5      - - C#6 -      - - A5 -       E5 - - -       |
  D5 - - F#5     - - B5 -       - - F#5 -      D6 - - -       |
  B5 - - G#5     - - E5 -       . . . .        . . . .        |
`;

const AXE_C = `
  F#5 A5 D6 A5   F#5 - A5 -     D6 - A5 F#5    - A5 D6 -      |
  D6 C#6 B5 A5   F#5 - A5 -     D6 - - -       . . . .        |
  E5 A5 C#6 A5   E5 - A5 -      C#6 - A5 E5    - A5 C#6 -     |
  C#6 B5 A5 F#5  E5 - F#5 -     A5 - - -       . . . .        |
  F#5 A5 D6 A5   F#5 - A5 -     D6 - A5 F#5    - A5 D6 -      |
  F#5 A5 C6 A5   F#5 - A5 -     C6 - A5 F#5    - A5 C6 -      |
  C#6 - A5 E5    - A5 C#6 -     C#6 - A#5 F#5  - A#5 C#6 -    |
  D6 - B5 F#5    - B5 D6 -      B5 - G#5 E5    - - . .        |
`;

const AXE_CHART_A = 'A A | F#m F#m | D D | E7 E7 | A A | F#m F#m | D E7 | A A';
const AXE_CHART_B = 'F#m F#m | C#7 C#7 | F#m F#m | B7 B7 | D D | A A | Bm Bm | E7 E7';
const AXE_CHART_C = 'D D | D D | A A | A A | D D | D#dim D#dim | A/E F#7 | Bm E7';

export function buildAxe(): Song {
  return arrange({
    name: 'Pé na Areia',
    bpm: 140,
    lead: AXE_A + AXE_B + AXE_A + AXE_C,
    chart: [AXE_CHART_A, AXE_CHART_B, AXE_CHART_A, AXE_CHART_C].join(' | '),
    kit: KIT,
    walks: {
      7: 'E2 - - -  F#2 - G#2 -',
      15: 'A2 - - -  G#2 - - -',
      31: 'E2 - - -  F#2 - G#2 -',
      39: 'E2 - - -  F#2 - G#2 -',
      47: 'A2 - - -  B2 - C#3 -',
    },
    groove: (half, bar) => {
      const even = half % 2 === 0;
      if (half === 63) return { bass: 'S... ....', strum: 'X... ....', drums: ['K... 1122'] };
      // The surdos, and the repique with the clave of the samba-reggae.
      const drums = ['M... O...', even ? 'T..T ..T.' : '..T. T...', 'XxxX XxxX', 'K... ....'];
      // In the middle part the drums answer each call.
      if (bar >= 8 && bar < 11 && !even) drums.push('.... 1.12');
      if (bar >= 24) drums.push(even ? 'L.HH .L.H' : '.L.H H.L.');
      return { bass: 'S.rS ..G.', strum: '..X. ..X.', drums };
    },
  });
}

/**
 * "Maré Alta" is the beach at sunset with the tide in: an ijexá in E minor, the rhythm
 * of the afoxés, unhurried. Long notes that arrive early over an agogô that never
 * changes, hand drums and a shaker. The middle part is in G major. Thirty-two bars,
 * A A B A, the second A with a second voice held under it.
 */
const IJEXA_A = `
  B5 - - -       - - G5 -       - - E5 -       G5 - - -       |
  A5 - - -       - - C6 -       - - B5 -       A5 - - -       |
  F#5 - - -      - - A5 -       - - C6 -       B5 - A5 -      |
  G5 - - B5      - - D6 -       B5 - - A5      - - F#5 -      |
  G5 - - -       - - B5 -       - - D6 -       B5 - - -       |
  C6 - - -       - - A5 -       - - E5 -       A5 - - -       |
  B5 - - A5      - - F#5 -      D#5 - - F#5    - - A5 -       |
  G5 - - -       E5 - - -       . . . .        . . . .        |
`;

const IJEXA_B = `
  D6 - - B5      - - G5 -       B5 - - -       - - . .        |
  D6 - - A5      - - F#5 -      A5 - - -       - - . .        |
  C6 - - A5      - - E5 -       A5 - - C6      - - B5 -       |
  B5 - - G5      - - E5 -       G5 - - -       - - . .        |
  E5 - G5 -      C6 - - B5      - - G5 -       E5 - - -       |
  D5 - G5 -      B5 - - A5      - - G5 -       D5 - - -       |
  E5 - A5 -      C6 - - B5      - - A5 -       C6 - - -       |
  B5 - - -       A5 - F#5 -     D#5 - - -      . . . .        |
`;

const IJEXA_CHART_A = 'Em Em | Am Am | D7 D7 | G B7 | Em Em | Am Am | B7 B7 | Em Em';
const IJEXA_CHART_B = 'G G | D D | Am Am | Em Em | C C | G G | Am Am | B7 B7';

export function buildIjexa(): Song {
  return arrange({
    name: 'Maré Alta',
    bpm: 126,
    lead: IJEXA_A + IJEXA_A + IJEXA_B + IJEXA_A,
    chart: [IJEXA_CHART_A, IJEXA_CHART_A, IJEXA_CHART_B, IJEXA_CHART_A].join(' | '),
    kit: KIT,
    seconds: { 8: 'G4 G4 | E4 E4 | F#4 F#4 | G4 F#4 | E4 E4 | E4 E4 | D#4 D#4 | E4 E4' },
    answers: {
      7: '. . . .  . . . .  B4 E5 G5 B5  - - . .',
      15: '. . . .  . . . .  B4 E5 G5 B5  - - . .',
      31: '. . . .  . . . .  B4 E5 G5 B5  - - . .',
    },
    groove: (half) => ({
      bass: 'R... .rG.',
      strum: '.x.x ..X.',
      // The agogô of the ijexá, two hand drums and the shaker.
      drums: [half % 2 === 0 ? 'L.L. HH.L' : '.L.H H.L.', '3..2 ..2.', 'xXxx xXxx'],
    }),
  });
}

/**
 * "Luau" is the ending, by the fire: the tune the game opened with, "Hoje Não, Chefe",
 * played slowly as a bossa nova. Nobody has brought a drum kit: a guitar, a bass, a
 * shaker and a stick on the rim, and in the trio a second voice walking up and down
 * the chords.
 */
export function buildLuau(): Song {
  return arrange({
    name: 'Luau',
    bpm: 104,
    lead: MARCHINHA_LEAD,
    chart: MARCHINHA_CHART,
    kit: KIT,
    groove: (half, bar) => {
      const even = half % 2 === 0;
      const guitar = even ? 'X..X ..X.' : '..X. .X..';
      return {
        bass: 'R... ..rG',
        strum: bar >= 24 ? [guitar, 'a.b. c.b.'] : guitar,
        drums: ['yyYy yyYy', even ? 'u..u ..u.' : '..u. .u..'],
      };
    },
  });
}

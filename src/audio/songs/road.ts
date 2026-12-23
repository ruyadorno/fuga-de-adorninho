import type { Song } from '../notes';
import { KIT, arrange } from './band';

/**
 * The road has the music of the Northeast, which is what a lorry's radio plays.
 *
 * "Baião da Rodovia" is the road by night: a baião in A, in the mode the baião is
 * sung in, minor with its sixth raised. The tune says a note twice and moves on, three
 * steps, three steps and two, and now and then the accordion runs. The zabumba plays
 * the same three, three and two, a triangle rings on every off-beat and the stabs are
 * squeezed. The middle part opens out in C major. Thirty-two bars, A A B A.
 */
const BAIAO_A = (last: string) => `
  E5 - - E5      - - G5 -       A5 - - G5      - - E5 -       |
  F#5 - - F#5    - - A5 -       B5 A5 F#5 A5   D5 - - -       |
  E5 - - E5      - - G5 -       A5 - - C6      - - B5 -       |
  A5 G5 E5 D5    G5 - - -       . . D5 E5      G5 A5 B5 -     |
  C6 - - C6      - - B5 -       A5 - - G5      - - E5 -       |
  D6 - - D6      - - C6 -       B5 A5 F#5 A5   D5 - - -       |
  G5 - - A5      - - B5 -       G5 - - E5      - - D5 -       |
  ${last}        |
`;

const BAIAO_B = `
  C6 - - -       - - B5 -       C6 - - G5      - - E5 -       |
  D6 - - -       - - C6 -       B5 - - G5      - - D5 -       |
  C6 - - -       - - B5 -       A5 - - E5      - - C5 -       |
  B4 - - E5      - - G#5 -      B5 - - -       - - - -        |
  A5 - - -       - - G5 -       A5 - - C6      - - A5 -       |
  G5 - - -       - - E5 -       G5 - - C6      - - G5 -       |
  F#5 - - A5     - - D6 -       C6 - - A5      - - F#5 -      |
  G#5 - - B5     - - G#5 -      E5 G#5 B5 D6   - - . .        |
`;

const BAIAO_CHART_A = 'Am Am | D D | Am Am | G G | Am Am | D D | G Em | Am Am';
const BAIAO_CHART_B = 'C C | G G | Am Am | E7 E7 | F F | C C | D D | E7 E7';

export function buildBaiao(): Song {
  return arrange({
    name: 'Baião da Rodovia',
    bpm: 132,
    lead:
      BAIAO_A('E5 - - -       - - - -        . . . .        . . . .') +
      BAIAO_A('A5 - - -       - - - -        . . E5 G5      A5 B5 C6 -') +
      BAIAO_B +
      BAIAO_A('A5 - - -       - - - -        . . . .        . . . .'),
    chart: [BAIAO_CHART_A, BAIAO_CHART_A, BAIAO_CHART_B, BAIAO_CHART_A].join(' | '),
    kit: KIT,
    answers: {
      7: '. . . .  . . . .  A4 C5 E5 A5  G5 - E5 -',
      31: '. . . .  . . . .  E5 A5 C6 A5  E5 - . .',
    },
    walks: {
      31: 'A2 - - -  B2 - - -',
      47: 'E2 - - -  F#2 - G#2 -',
    },
    groove: (_half, bar) => {
      const middle = bar >= 16 && bar < 24;
      return {
        bass: 'S..S ..G.',
        strum: '..X. .x.x',
        // The zabumba, low skin and thin stick, and the triangle.
        drums: [middle ? 'K..k ..k.' : 'K..k ....', '.... ..t.', 'iiIi iiIi'],
      };
    },
  });
}

/**
 * "Forró do Amanhecer" is the same road with the sun up: a forró in D major, faster,
 * the accordion rolling up each chord in sixteenths. The middle part goes to B minor
 * and sings in threes and twos like the night did, and the trio in G major is all
 * repeated notes, the way a sanfona is pumped. Thirty-two bars, A B A C.
 */
const FORRO_A = `
  D5 F#5 A5 D6   - A5 F#5 A5    B5 - A5 -      F#5 - - -      |
  C#5 E5 G5 A5   - G5 E5 G5     A5 - G5 -      E5 - - -       |
  D5 F#5 A5 D6   - A5 F#5 A5    B5 - D6 -      A5 - - -       |
  G#5 - B5 E5    - G#5 B5 -     A5 - G5 E5     - C#5 E5 -     |
  D5 F#5 A5 D6   - A5 F#5 A5    C6 - A5 -      F#5 - - -      |
  B5 - G5 B5     D6 - B5 -      G5 - B5 D6     - B5 G5 -      |
  A5 - F#5 A5    D6 - A5 -      G5 - E5 G5     A5 - C#6 -     |
  D6 - - -       . . . .        . . . .        . . . .        |
`;

const FORRO_B = `
  F#5 - - B5     - - D6 -       C#6 - - B5     - - F#5 -      |
  E5 - - A#5     - - C#6 -      C#6 - - A#5    - - F#5 -      |
  F#5 - - B5     - - D6 -       C#6 - - B5     - - D6 -       |
  D#6 - - -      - - C#6 -      B5 - A5 -      F#5 - - -      |
  G5 - - B5      - - D6 -       B5 - - G5      - - E5 -       |
  G5 - - A5      - - C#6 -      A5 - - G5      - - E5 -       |
  F#5 - - A5     - - D6 -       D6 - - B5      - - F#5 -      |
  G#5 - - B5     - - E5 -       A5 - - -       . . . .        |
`;

const FORRO_C = `
  B5 - B5 B5     - D6 - B5      G5 - - D5      - - G5 -       |
  B5 - B5 B5     - D6 - B5      G5 - - -       . . . .        |
  A5 - A5 A5     - C6 - A5      F#5 - - D5     - - F#5 -      |
  A5 - A5 A5     - C6 - A5      F#5 - - -      . . . .        |
  B5 - B5 B5     - D6 - B5      D6 - - B5      - - F5 -       |
  E5 - G5 C6     - G5 E5 -      E5 - G5 Bb5    - G5 E5 -      |
  D5 G5 B5 D6    - B5 G5 -      E5 G#5 B5 D6   - B5 G#5 -     |
  C#6 - A5 -     G5 - E5 -      A5 - - -       . . . .        |
`;

const FORRO_CHART_A = 'D D | A7 A7 | D D | E7 A7 | D D7 | G G | D A7 | D D';
const FORRO_CHART_B = 'Bm Bm | F#7 F#7 | Bm Bm | B7 B7 | Em Em | A7 A7 | D Bm | E7 A7';
const FORRO_CHART_C = 'G G | G G | D7 D7 | D7 D7 | G G7 | C C#dim | G/D E7 | A7 A7';

export function buildForro(): Song {
  return arrange({
    name: 'Forró do Amanhecer',
    bpm: 146,
    lead: FORRO_A + FORRO_B + FORRO_A + FORRO_C,
    chart: [FORRO_CHART_A, FORRO_CHART_B, FORRO_CHART_A, FORRO_CHART_C].join(' | '),
    kit: KIT,
    answers: {
      7: '. . . .  F#5 A5 D6 A5  F#5 - D5 -  . . . .',
      23: '. . . .  F#5 A5 D6 A5  F#5 - D5 -  . . . .',
    },
    walks: {
      7: 'A2 - - -  B2 - C#3 -',
      15: 'D3 - - -  C#3 - - -',
      31: 'A2 - - -  B2 - C#3 -',
      39: 'A2 - - -  B2 - C#3 -',
      47: 'D3 - - -  E3 - F#3 -',
    },
    groove: (half, bar) => {
      // The break before it comes round: one chord, and the zabumba alone.
      if (half === 63) return { bass: 'S... ....', strum: 'x... ....', drums: ['K..k K.kk'] };
      const drums = ['K..k ..k.', '..t. ..t.', 'iiIi iiIi'];
      if (bar >= 24) drums.push('XxxX XxxX');
      return { bass: 'S..r ..G.', strum: '..xx ..X.', drums };
    },
  });
}

import type { Song } from '../notes';
import { KIT, arrange } from './band';

/**
 * The forest has the music of the North, of Pará and the Amazon.
 *
 * "Carimbó da Trilha" is the trail: a carimbó in A minor, a flute tune that skips in
 * thirds over two drums, a low one and one that answers it, with maracas and a banjo.
 * The middle part comes out in C major where the trees open. Thirty-two bars, A A B A,
 * the second A with a second voice held under it.
 */
const CARIMBO_A = `
  A5 - E5 A5     C6 - A5 -      E5 - A5 C6     - B5 A5 -      |
  G#5 - E5 G#5   B5 - G#5 -     E5 - - -       . . E5 F5      |
  G#5 - E5 G#5   B5 - D6 -      D6 - B5 G#5    - E5 - -       |
  A5 - - -       . . C5 E5      A5 - - -       . . . .        |
  A5 - E5 A5     C6 - A5 -      C#6 - A5 G5    - E5 - -       |
  F5 - D5 F5     A5 - D6 -      C6 - A5 F5     - D5 - -       |
  E5 - A5 C6     - A5 E5 -      D5 - E5 G#5    - B5 - -       |
  A5 - - -       - - - -        . . . .        . . . .        |
`;

const CARIMBO_B = `
  E5 - G5 -      C6 - - G5      - - E5 -       G5 - - -       |
  D5 - G5 -      B5 - - G5      - - F5 -       D5 - - -       |
  F5 - G5 -      B5 - - D6      - - B5 -       G5 - - -       |
  E5 - G5 -      C6 - - -       - - G5 -       E5 - - -       |
  A5 - - C6      - - A5 -       F5 - - A5      - - C6 -       |
  G5 - - C6      - - G5 -       E5 - - G5      - - C6 -       |
  D6 - - A5      - - F5 -       E5 - - G#5     - - B5 -       |
  A5 - - -       . . . .        . E5 G#5 B5    D6 - C6 B5     |
`;

const CARIMBO_CHART_A = 'Am Am | E7 E7 | E7 E7 | Am Am | Am A7 | Dm Dm | Am E7 | Am Am';
const CARIMBO_CHART_B = 'C C | G7 G7 | G7 G7 | C C | F F | C C | Dm E7 | Am E7';

export function buildCarimbo(): Song {
  return arrange({
    name: 'Carimbó da Trilha',
    bpm: 128,
    lead: CARIMBO_A + CARIMBO_A + CARIMBO_B + CARIMBO_A,
    chart: [CARIMBO_CHART_A, CARIMBO_CHART_A, CARIMBO_CHART_B, CARIMBO_CHART_A].join(' | '),
    kit: KIT,
    seconds: { 8: 'C5 C5 | B4 B4 | D5 D5 | C5 C5 | C5 C#5 | D5 D5 | C5 B4 | A4 A4' },
    answers: {
      7: '. . . .  . . . .  E5 A5 C6 A5  E5 - . .',
      15: '. . . .  . . . .  E5 A5 C6 A5  E5 - . .',
      31: '. . . .  . . . .  E5 A5 C6 A5  E5 - . .',
    },
    walks: {
      31: 'A2 - - -  B2 - - -',
      47: 'E2 - - -  F#2 - G#2 -',
    },
    groove: (_half, bar) => {
      // The curimbó, the low drum and the one that answers it, and the maracas.
      const drums = ['3..1 3.31', 'XxXx XxXx'];
      if (bar >= 16 && bar < 24) drums.push('K... k...', '..L. ..H.');
      return { bass: 'S.r. G.r.', strum: 'x.xx x.xx', drums };
    },
  });
}

/**
 * "Mata Fechada" is the deep forest: a toada, the song of the boi-bumbá, in D minor.
 * A slow tune of long notes over a drum that goes one, one-two, with hands clapping
 * off the beat, walking down from D minor to its dominant the long way. The middle
 * part, in F major, is the light that gets through, and it moves in sixteenths.
 * Thirty-two bars, A A B A.
 */
const TOADA_A = `
  D5 - - -       F5 - - A5      - - - -        G5 - F5 -      |
  E5 - - -       G5 - - E5      - - - -        D5 - C5 -      |
  D5 - - -       F5 - - Bb5     - - - -        A5 - G5 -      |
  A5 - - -       - - G5 -       E5 - - -       C#5 - E5 -     |
  D5 - - -       F5 - - A5      - - - -        D6 - C6 -      |
  C6 - - -       - - G5 -       E5 - G5 -      C6 - - -       |
  Bb5 - - A5     - - F5 -       A5 - - G5      - - E5 -       |
  D5 - - -       - - - -        . . . .        . . . .        |
`;

const TOADA_B = `
  A5 - F5 A5     C6 - A5 -      F5 - A5 C6     - A5 F5 -      |
  G5 - E5 G5     C6 - G5 -      E5 - G5 C6     - G5 E5 -      |
  Bb5 - G5 Bb5   D6 - Bb5 -     G5 - Bb5 D6    - Bb5 G5 -     |
  A5 - - -       G5 - E5 -      C#5 - E5 -     A5 - - -       |
  D6 - - Bb5     - - F5 -       D5 - - F5      - - Bb5 -      |
  C6 - - A5      - - F5 -       C5 - - F5      - - A5 -       |
  Bb5 - - G5     - - D5 -       C#5 - - E5     - - A5 -       |
  D5 - - -       . . . .        . A4 C#5 E5    G5 - F5 E5     |
`;

const TOADA_CHART_A = 'Dm Dm | C C | Bb Bb | A7 A7 | Dm Dm | C C | Bb A7 | Dm Dm';
const TOADA_CHART_B = 'F F | C C | Gm Gm | A7 A7 | Bb Bb | F F | Gm A7 | Dm A7';

export function buildToada(): Song {
  return arrange({
    name: 'Mata Fechada',
    bpm: 136,
    lead: TOADA_A + TOADA_A + TOADA_B + TOADA_A,
    chart: [TOADA_CHART_A, TOADA_CHART_A, TOADA_CHART_B, TOADA_CHART_A].join(' | '),
    kit: KIT,
    seconds: { 8: 'F4 A4 | G4 G4 | F4 F4 | E4 E4 | F4 A4 | G4 E4 | D4 C#4 | D4 D4' },
    answers: {
      7: '. . . .  . . . .  A4 D5 F5 A5  - - . .',
      15: '. . . .  . . . .  A4 D5 F5 A5  - - . .',
      31: '. . . .  . . . .  A4 D5 F5 A5  - - . .',
    },
    groove: (half, bar) => {
      const middle = bar >= 16 && bar < 24;
      // The drum of the boi: one, one-two. Hands clap off the beat.
      const drums = ['3... 3.3.', '..s. ..s.', 'xxXx xxXx'];
      if (middle) drums.push(half % 2 === 0 ? 'T..T ..T.' : '..T. T...');
      return { bass: 'R... S.G.', strum: middle ? 'x.xx x.xx' : '..x. x.x.', drums };
    },
  });
}

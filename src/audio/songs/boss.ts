import type { Song } from '../notes';
import { KIT, arrange } from './band';

/**
 * The boss has one tune, and it follows him from the helicopter to the excavator: a
 * maracatu in D minor, faster than anything else in the game. The tune worries at one
 * note and comes down the scale a half step at a time, the chord leans on the one
 * right above home, and the low drums never land where a march would put them. The
 * middle part climbs and then waits on the dominant for eight bars.
 * Thirty-two bars, A A B A.
 *
 * Each fight plays it a half step higher and a little faster than the one before, and
 * brings one thing from where it is fought: the caixa of the street, the triangle of
 * the road, the maracas and the growl of the forest, the agogô of the beach.
 */
const THEME_A = `
  D5 - D5 F5     - D5 A5 -      Ab5 - G5 F5    - D5 - -       |
  D5 - D5 F5     - D5 A5 -      Bb5 - - G5     - - Eb5 -      |
  D5 - D5 F5     - D5 A5 -      Ab5 - G5 F5    - D5 F5 -      |
  E5 - - C#5     - - A4 -       C#5 E5 G5 Bb5  - - A5 -       |
  D5 - D5 F5     - D5 A5 -      C6 - Bb5 A5    - F5 - -       |
  G5 - G5 Bb5    - G5 Bb5 -     A5 - G5 D5     - G5 - -       |
  F5 - - D5      - - Bb4 -      E5 - - C#5     - - A4 -       |
  D5 - - -       . . . .        . . . .        . . . .        |
`;

const THEME_B = `
  A5 - - -       - - - -        C6 - - A5      - - F5 -       |
  G5 - - -       - - - -        C6 - - G5      - - E5 -       |
  Bb5 - - -      - - - -        Bb5 - - G5     - - D5 -       |
  A5 - - -       - - G5 -       E5 - - C#5     - - E5 -       |
  D5 - F5 -      Bb5 - - -      D5 - F5 -      Bb5 - - -      |
  D5 - F5 -      B5 - - -       D5 - F5 -      B5 - - -       |
  C#6 - - -      - - A5 -       C#6 - - -      - - A5 -       |
  C#6 - A5 -     G5 - E5 -      C#5 E5 G5 Bb5  A5 - . .       |
`;

const CHART_A = 'Dm Dm | Dm Eb | Dm Dm | A7 A7 | Dm Dm | Gm Gm | Bb A7 | Dm Dm';
const CHART_B = 'F F | C C | Gm Gm | A7 A7 | Bb Bb | Bdim Bdim | A7 A7 | A7 A7';

/** The four fights: what each is called, how far up and how fast, and what it brings. */
const FIGHTS = {
  air: { name: 'Chefe no Ar', transpose: 0, bpm: 164, brings: ['sSss sSss'] },
  road: { name: 'Chefe na Pista', transpose: 1, bpm: 168, brings: ['iiIi iiIi'] },
  forest: { name: 'Chefe na Mata', transpose: 2, bpm: 172, brings: ['XxXx XxXx'] },
  sand: { name: 'Chefe na Areia', transpose: 3, bpm: 176, brings: ['XxxX XxxX', 'H.HH .H.H'] },
} as const;

export function buildBoss(fight: keyof typeof FIGHTS): Song {
  const { name, transpose, bpm, brings } = FIGHTS[fight];
  return arrange({
    name,
    bpm,
    transpose,
    lead: THEME_A + THEME_A + THEME_B + THEME_A,
    chart: [CHART_A, CHART_A, CHART_B, CHART_A].join(' | '),
    kit: KIT,
    groove: (half, bar) => {
      const even = half % 2 === 0;
      const end = half % 16 === 15;
      const middle = bar >= 16 && bar < 24;
      // The last half bar of the middle part: everything stops for a roll into the tune.
      if (half === 47) return { bass: 'S... ....', drums: ['K... ssRR', '.... 1233'] };
      // The alfaias, the low drums of the maracatu, and its one bell.
      const drums = [even ? '3..3 ..3.' : '3.3. 3...', 'g.gg .g.g', ...brings];
      if (half % 16 === 0) drums.push('C... ....');
      if (end && !middle) drums.push(fight === 'forest' ? '.... qqQ.' : '.... 1123');
      if (middle) drums.push('K... K...');
      return { bass: middle ? 'S.rS .rSo' : 'S..S .r.o', strum: middle ? 'x.x. x.x.' : '..x. x..x', drums };
    },
  });
}

import type { NoteEvent, Song } from '../notes';
import { BAR, HALF, type Hit, chart, drum, lay, line, part, tone } from './kit';

/**
 * "Hoje Não, Chefe": a carnival marchinha for the office, a tune to be sung. Three
 * themes in the order A B A C. A is the chorus in F major: three notes up the chord
 * and a held one, pushed ahead of the beat, said again a little higher each time over
 * a chord that lifts it. B is the verse in D minor, a call on one note and a run that
 * answers it. C is the trio in B flat, long notes over a second voice that never
 * stops moving. A tuba plays root and fifth, a banjo answers off the beat, and the
 * caixa and the surdo march. The second A has a held second voice. Thirty-two bars.
 */
const THEME_A = `
  C5 - F5 -      A5 - - A5      - - G5 -       F5 - - -       |
  C5 - F#5 -     A5 - - A5      - - G5 -       F#5 - - -      |
  D5 - G5 -      Bb5 - - Bb5    - - A5 -       G5 - - -       |
  C6 - - Bb5     - - G5 -       E5 - - -       . . . .        |
  C5 - F5 -      A5 - - A5      - - G5 -       F5 - - -       |
  A5 - C6 -      Eb6 - - Eb6    - - D6 -       C6 - - -       |
  D6 - - Bb5     - - F5 -       Db6 - - Bb5    - - F5 -       |
  A5 - - G5      - - E5 -       F5 - - -       . . . .        |
`;

const THEME_B = `
  A5 - A5 -      A5 - - F5      - - D5 -       F5 - - -       |
  . . D5 E5      F5 G5 A5 -     . . A5 G5      F5 E5 D5 -     |
  G5 - G5 -      G5 - - E5      - - C#5 -      E5 - - -       |
  . . A4 B4      C#5 E5 G5 -    . . G5 F5      E5 C#5 A4 -    |
  A5 - A5 -      A5 - - D6      - - A5 -       F5 - - -       |
  B5 - B5 -      B5 - - D6      - - B5 -       G5 - - -       |
  C6 - - Bb5     - - G5 -       E5 - G5 -      Bb5 - - -      |
  C6 - - -       - - - -        . . . .        . . . .        |
`;

const THEME_C = `
  D6 - - -       - - - -        Bb5 - - -      F5 - - -       |
  G5 - - -       - - F5 -       D5 - - -       F5 - - -       |
  C6 - - -       - - - -        A5 - - -       F5 - - -       |
  Eb5 - - -      - - F5 -       A5 - - -       C6 - - -       |
  D6 - - -       - - - -        Bb5 - - -      D6 - - -       |
  D6 - - -       - - B5 -       Ab5 - - -      F5 - - -       |
  A5 - - -       C6 - - -       D6 - C6 -      A5 - F#5 -     |
  G5 - - Bb5     - - D6 -       C6 - - -       . . . .        |
`;

/** The tune and its chords, for the ending to play in its own way. */
export const MARCHINHA_LEAD = THEME_A + THEME_B + THEME_A + THEME_C;

const CHART_A = 'F F | D7 D7 | Gm Gm | C7 C7 | F F | F7 F7 | Bb Bbm | F/C+C7 F';
const CHART_B = 'Dm Dm | Dm Dm | A7 A7 | A7 A7 | Dm Dm | G7 G7 | C7 C7 | C7 C7';
const CHART_C = 'Bb Bb | Bb Bb | F7 F7 | F7 F7 | Bb Bb | Bdim Bdim | F/C D7 | Gm C7';
export const MARCHINHA_CHART = [CHART_A, CHART_B, CHART_A, CHART_C].join(' | ');
const CHART = chart(MARCHINHA_CHART);

/** The two notes of the tuba, and three for the banjo. The second voice of the trio runs up and down the same three an octave higher. */
const CHORDS: Readonly<Record<string, { root: string; fifth: string; strum: [string, string, string] }>> = {
  F: { root: 'F2', fifth: 'C3', strum: ['A3', 'C4', 'F4'] },
  'F/C': { root: 'C3', fifth: 'F2', strum: ['A3', 'C4', 'F4'] },
  F7: { root: 'F2', fifth: 'C3', strum: ['A3', 'C4', 'Eb4'] },
  D7: { root: 'D3', fifth: 'A2', strum: ['A3', 'C4', 'F#4'] },
  Dm: { root: 'D3', fifth: 'A2', strum: ['A3', 'D4', 'F4'] },
  Gm: { root: 'G2', fifth: 'D3', strum: ['Bb3', 'D4', 'G4'] },
  G7: { root: 'G2', fifth: 'D3', strum: ['B3', 'D4', 'F4'] },
  C7: { root: 'C3', fifth: 'G2', strum: ['Bb3', 'C4', 'E4'] },
  Bb: { root: 'Bb2', fifth: 'F2', strum: ['Bb3', 'D4', 'F4'] },
  Bbm: { root: 'Bb2', fifth: 'F2', strum: ['Bb3', 'Db4', 'F4'] },
  Bdim: { root: 'B2', fifth: 'D3', strum: ['B3', 'D4', 'Ab4'] },
  A7: { root: 'A2', fifth: 'E2', strum: ['A3', 'C#4', 'G4'] },
};

/** Where the tuba walks up into the next chord instead. By half bar. */
const WALKS: Readonly<Record<number, string>> = {
  7: 'C3 - - -  D3 - E3 -',
  15: 'F2 - - -  A2 - C#3 -',
  31: 'C3 - - -  D3 - E3 -',
  39: 'C3 - - -  D3 - E3 -',
  47: 'F2 - - -  G2 - A2 -',
  63: 'C3 - - -  D3 - E3 -',
};

/** The band answering where the tune breathes: a lick at the end of each half of the chorus. By bar. */
const ANSWERS: Readonly<Record<number, string>> = {
  3: '. . . .  . . . .  . . . .  E5 G5 Bb5 .',
  7: '. . . .  . . . .  . . . .  F5 A5 C6 .',
  19: '. . . .  . . . .  . . . .  E5 G5 Bb5 .',
  23: '. . . .  . . . .  . . . .  F5 A5 C6 .',
};

/** The second voice under the second chorus, one held note for each half bar. */
const SECOND_A = 'A4 A4 | C5 C5 | Bb4 Bb4 | Bb4 Bb4 | C5 C5 | Eb5 Eb5 | D5 Db5 | C5+Bb4 A4';

const KIT: Readonly<Record<string, Hit | readonly Hit[]>> = {
  k: drum('kick', 0.8),
  // The caixa, with its accent on the beat, and the surdo on two.
  S: drum('snare', 0.55),
  s: drum('snare', 0.28),
  R: drum('snare', 0.8),
  O: tone('tom', 'G2', 3, 0.9),
  c: drum('crash', 0.8),
};

export function buildMarchinha(): Song {
  const bars = CHART.length / 2;
  const events: NoteEvent[] = line(MARCHINHA_LEAD, bars);
  for (const [bar, lick] of Object.entries(ANSWERS)) events.push(...part(lick, 'chord', Number(bar) * BAR, 1.7));
  chart(SECOND_A).forEach((notes, i) => {
    const len = HALF / notes.length;
    notes.forEach((n, j) => events.push({ step: 16 * BAR + i * HALF + j * len, ...tone('chord', n, len, 1.3) }));
  });

  CHART.forEach((names, half) => {
    const at = half * HALF;
    const bar = Math.floor(half / 2);
    const side = half % 2 === 0 ? (p: string) => `${p} .... ....` : (p: string) => `.... .... ${p}`;
    const chords = names.map((n) => CHORDS[n]!);
    const first = chords[0]!;
    const then = chords[1] ?? first;
    const trio = bar >= 24;
    const stab = { x: first.strum.map((n) => tone('chord', n, 1, 0.9)), y: then.strum.map((n) => tone('chord', n, 1, 0.9)) };

    // The tuba: root on one, fifth on two.
    const walk = WALKS[half];
    if (walk) events.push(...part(walk, 'bass', at));
    else {
      lay(events, bar, side('R... F...'), {
        R: tone('bass', first.root, 3),
        F: tone('bass', chords.length > 1 ? then.root : first.fifth, 3, 0.9),
      });
    }

    // The two breaks: the end of the verse, and the end of the trio.
    if (half === 31) {
      lay(events, bar, side('B.BB B.rr'), { B: [...stab.x, drum('kick', 0.8), drum('snare', 0.7)], r: drum('snare', 0.6) });
      return;
    }
    if (half === 63) {
      lay(events, bar, side('y... ..y.'), stab);
      lay(events, bar, side('k... ssRR'), KIT);
      return;
    }

    lay(events, bar, side('..xx ..y.'), stab);
    lay(events, bar, side('k... O...'), KIT);
    lay(events, bar, side(half % 8 === 7 ? 'S.ss SsSs' : 'S.ss S.ss'), KIT);
    if (half % 16 === 0) lay(events, bar, side('c... ....'), KIT);

    // In the trio the second voice walks up and down the chord in eighths.
    if (trio) {
      chords.forEach((chord, i) => {
        const [a, b, c] = chord.strum.map((n) => n.replace(/\d/, (d) => String(Number(d) + 1)));
        const arp = { a: tone('chord', a!, 2, 1.2), b: tone('chord', b!, 2, 1.2), c: tone('chord', c!, 2, 1.2) };
        if (chords.length === 1) lay(events, bar, side('a.b. c.b.'), arp);
        else lay(events, bar, side(i === 0 ? 'a.c. ....' : '.... a.c.'), arp);
      });
    }
  });
  return { name: 'Hoje Não, Chefe', bpm: 144, steps: bars * BAR, events };
}

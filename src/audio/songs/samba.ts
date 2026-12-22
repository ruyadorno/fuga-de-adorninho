import type { NoteEvent, Song } from '../notes';
import { BAR, type Hit, drum, lay, line, tone } from './kit';

/**
 * "Samba da Fuga": the running theme again, for the street. The same tune and the same
 * chords as "Rumo à Praia", but the lead comes in ahead of the beat the way a samba
 * melody does, and a small bateria plays under it: the surdo answering on two, the
 * tamborim with its teleco-teco, the ganzá that never stops, the cavaquinho strumming,
 * an agogô in the chorus and a cuíca that laughs when the lead leaves it room.
 * Sixteen bars: eight of riff, eight of chorus, and a break before it comes round.
 */
const LEAD = `
  E4 - G4 B4    - G4 - A4     - - G4 -      F#4 - E4 -       |
  E4 - G4 B4    - E5 - D5     - - B4 -      G4 - - .         |
  A4 - C5 E5    - C5 - D5     - - C5 -      B4 - A4 -        |
  G4 - B4 E5    - - - .       . . . .       . . B4 E5        |
  G5 - E5 C5    - E5 - G5     - - E5 -      C5 - - -         |
  F#5 - D#5 B4  - D#5 - F#5   - - D#5 -     B4 - - -         |
  E5 - D5 B4    - G4 - E4     - - G4 -      B4 - - -         |
  B4 - A4 F#4   - D#4 - B3    - . B3 D#4    F#4 A4 B4 D#5    |
  E5 - - -      - - D5 C5     - - - A4      - C5 - -         |
  E5 - - -      - - A5 G5     - - E5 -      C5 - - -         |
  B4 - - -      - - E5 G5     - - - E5      - B4 - -         |
  G4 - - B4     - E5 - G5     - - - .       . . . .          |
  E5 - G5 C6    - - - B5      - - G5 -      E5 - - -         |
  F#5 - A5 D6   - - - C6      - - A5 -      F#5 - - -        |
  B5 - A5 F#5   - D#5 - B4    - D#5 - F#5   - A5 - -         |
  B5 - - -      - - - .       B4 . B4 B4    . B4 . .         |
`;

/** Root and fifth for the bass, three strings of the cavaquinho for the strum. */
const CHORDS: Readonly<Record<string, { root: string; fifth: string; strum: [string, string, string] }>> = {
  Em: { root: 'E2', fifth: 'B2', strum: ['E4', 'G4', 'B4'] },
  Am: { root: 'A2', fifth: 'E2', strum: ['E4', 'A4', 'C5'] },
  C: { root: 'C3', fifth: 'G2', strum: ['E4', 'G4', 'C5'] },
  D: { root: 'D3', fifth: 'A2', strum: ['F#4', 'A4', 'D5'] },
  B7: { root: 'B2', fifth: 'F#2', strum: ['D#4', 'A4', 'B4'] },
};

const PROGRESSION = ['Em', 'Em', 'Am', 'Em', 'C', 'B7', 'Em', 'B7', 'Am', 'Am', 'Em', 'Em', 'C', 'D', 'B7', 'B7'];
const LAST = PROGRESSION.length - 1;

/** The bateria. A capital is an accent. */
const KIT: Readonly<Record<string, Hit | readonly Hit[]>> = {
  X: drum('ganza'),
  x: drum('ganza', 0.45),
  T: drum('tamborim'),
  t: drum('tamborim', 0.7),
  // The surdo: a muffled stroke on one, the open skin on two.
  m: tone('tom', 'D3', 1, 0.55),
  O: tone('tom', 'G2', 3),
  o: tone('tom', 'G2', 2, 0.6),
  K: drum('kick', 0.6),
  k: drum('kick', 0.35),
  s: drum('snare', 0.6),
  H: tone('agogo', 'B5', 1, 0.8),
  L: tone('agogo', 'G5', 1, 0.8),
  // Everyone on the same hit, for the break.
  B: [drum('tamborim'), drum('snare', 0.8), drum('kick', 0.9)],
  // The cuíca: two low grunts and a squeal.
  c: tone('cuica', 'B4', 1),
  C: tone('cuica', 'E5', 2),
  Q: tone('cuica', 'G5', 2),
};

const GANZA = 'XxxX XxxX XxxX XxxX';
const TELECO_TECO = 'T.tT .T.t .T.t .Tt.';
const SURDO = 'm... O... m... O...';
const SURDO_PUSH = 'm... O... m... O.o.';
const SURDO_CHORUS = 'm... O..o m... O.oo';
const KICK = 'K..k ...k K..k ...k';
const AGOGO = 'L.HH .L.H .L.H H.L.';
const CAVACO = 'x.xx .xx. x.xx .xx.';
const LAUGH = '.... .... ccC. ccQ.';

export function buildSamba(): Song {
  const events: NoteEvent[] = line(LEAD, PROGRESSION.length);
  PROGRESSION.forEach((name, bar) => {
    const chord = CHORDS[name]!;
    const next = CHORDS[PROGRESSION[(bar + 1) % PROGRESSION.length]!]!;
    const chorus = bar >= 8;
    const strum = { x: chord.strum.map((n) => tone('chord', n, 1, 0.85)) };
    // The bass of a samba: each note arrives a sixteenth early and is played again on the beat.
    const bass = {
      R: tone('bass', chord.root, 3),
      r: tone('bass', chord.root, 1, 0.7),
      F: tone('bass', chord.fifth, 3),
      f: tone('bass', chord.fifth, 1, 0.7),
      n: tone('bass', next.root, 1, 0.7),
    };

    if (bar === LAST) {
      // The break: half a bar of groove, four hits from everyone, and a breath.
      lay(events, bar, 'XxxX XxxX .... ....', KIT);
      lay(events, bar, 'T.tT .T.t B.BB .B..', KIT);
      lay(events, bar, 'm... O... O... .O..', KIT);
      lay(events, bar, 'R..f F..r r.rr .r..', bass);
      lay(events, bar, 'x.xx .xx. x.xx .x..', strum);
      return;
    }

    lay(events, bar, GANZA, KIT);
    lay(events, bar, bar === 7 ? 'T.tT .T.t T.TT tttt' : TELECO_TECO, KIT);
    lay(events, bar, chorus ? SURDO_CHORUS : bar % 2 === 1 ? SURDO_PUSH : SURDO, KIT);
    lay(events, bar, KICK, KIT);
    lay(events, bar, 'R..f F..r R..f F..n', bass);
    lay(events, bar, CAVACO, strum);
    if (chorus) lay(events, bar, AGOGO, KIT);
    if (bar === 7) lay(events, bar, '.... .... .... s.ss', KIT);
    if (bar === 3 || bar === 11) lay(events, bar, LAUGH, KIT);
  });
  return { name: 'Samba da Fuga', bpm: 168, steps: PROGRESSION.length * BAR, events };
}

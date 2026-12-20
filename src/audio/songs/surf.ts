import { type NoteEvent, type Song, noteToFreq, parseMelody } from '../notes';

/**
 * "Rumo à Praia": the running theme. A chiptune take on surf rock, written for this game:
 * a tremolo-picked lead in E minor over a walking bass and the classic surf drum beat.
 * Sixteen bars: eight of riff, eight of chorus.
 */
const BAR = 16;

const LEAD = `
  E4 E4 G4 G4  B4 B4 G4 G4  A4 A4 G4 G4  F#4 - E4 -   |
  E4 E4 G4 G4  B4 B4 E5 E5  D5 - B4 -    G4 - . .     |
  A4 A4 C5 C5  E5 E5 C5 C5  D5 D5 C5 C5  B4 - A4 -    |
  G4 G4 B4 B4  E5 - - -     . . B4 -     E5 - - .     |
  G5 - E5 -    C5 - E5 -    G5 G5 E5 E5  C5 - - -     |
  F#5 - D#5 -  B4 - D#5 -   F#5 F#5 D#5 D#5  B4 - - - |
  E5 E5 D5 D5  B4 B4 G4 G4  E4 E4 G4 G4  B4 - - -     |
  B4 - A4 -    F#4 - D#4 -  B3 B3 D#4 D#4  F#4 A4 B4 D#5 |
  E5 - - -     - - D5 -     C5 - - -     A4 - C5 -    |
  E5 - - -     - - A5 -     G5 - E5 -    C5 - - -     |
  B4 - - -     - - E5 -     G5 - - -     E5 - B4 -    |
  G4 - - -     B4 - E5 -    G5 - F#5 -   E5 - - -     |
  E5 - G5 -    C6 - - -     B5 - G5 -    E5 - - -     |
  F#5 - A5 -   D6 - - -     C6 - A5 -    F#5 - - -    |
  B5 B5 A5 A5  F#5 F#5 D#5 D#5  B4 B4 D#5 D#5  F#5 F#5 A5 A5 |
  B5 - - -     - - - -      B4 B4 B4 B4  B4 . B4 .    |
`;

/** root, fifth and octave for the bass; third and fifth for the rhythm stabs. */
const CHORDS: Readonly<Record<string, { bass: [string, string, string]; stab: [string, string] }>> = {
  Em: { bass: ['E2', 'B2', 'E3'], stab: ['G3', 'B3'] },
  Am: { bass: ['A2', 'E3', 'A3'], stab: ['C4', 'E4'] },
  C: { bass: ['C3', 'G2', 'C3'], stab: ['E4', 'G3'] },
  D: { bass: ['D3', 'A2', 'D3'], stab: ['F#4', 'A3'] },
  B7: { bass: ['B2', 'F#2', 'B2'], stab: ['D#4', 'A3'] },
};

const PROGRESSION = ['Em', 'Em', 'Am', 'Em', 'C', 'B7', 'Em', 'B7', 'Am', 'Am', 'Em', 'Em', 'C', 'D', 'B7', 'B7'];

/** The surf beat: kick on one, two snares on two, two kicks on three, snare on four. */
const BEAT = 'k.h.s.shk.k.s.h.';
const FILL = 'k.h.s.shk.k.ssss';

export function buildSurf(): Song {
  const events: NoteEvent[] = [];
  const lead = parseMelody(LEAD, 'lead');
  if (lead.steps !== PROGRESSION.length * BAR) throw new Error(`The lead is ${lead.steps} steps long, not ${PROGRESSION.length * BAR}`);
  events.push(...lead.events);
  PROGRESSION.forEach((name, bar) => {
    const chord = CHORDS[name]!;
    const at = bar * BAR;
    // bass in eighths: root root fifth root, octave root fifth fifth
    const walk = [0, 0, 1, 0, 2, 0, 1, 1];
    walk.forEach((n, i) => events.push({ step: at + i * 2, voice: 'bass', freq: noteToFreq(chord.bass[n]!), len: 2 }));
    // rhythm stabs on the off-beats
    for (const s of [2, 6, 10, 14]) {
      for (const n of chord.stab) events.push({ step: at + s, voice: 'chord', freq: noteToFreq(n), len: 1 });
    }
    const drums = bar % 8 === 7 ? FILL : BEAT;
    [...drums].forEach((c, i) => {
      if (c === 'k') events.push({ step: at + i, voice: 'kick', len: 1 });
      if (c === 's') events.push({ step: at + i, voice: 'snare', len: 1 });
      if (c === 'h') events.push({ step: at + i, voice: 'hat', len: 1 });
    });
  });
  return { name: 'Rumo à Praia', bpm: 164, steps: PROGRESSION.length * BAR, events };
}

import { type NoteEvent, type Song, noteToFreq, parseMelody } from '../notes';

/**
 * "Pé na Estrada": the theme of the road. Chiptune surf like the running theme, but
 * faster and in A minor: a lead that keeps bouncing off one low note, like the lines of
 * the road going by, over a bass that never lets up and a beat with the hats running.
 * Sixteen bars: eight of riff, then eight where the road opens out in the major.
 */
const BAR = 16;

const LEAD = `
  A4 A5 A4 G5  A4 E5 A4 D5  A4 C5 A4 D5  E5 - C5 -    |
  A4 A5 A4 G5  A4 E5 A4 D5  C5 - B4 -    A4 - . .     |
  D5 D6 D5 C6  D5 A5 D5 G5  D5 F5 D5 G5  A5 - F5 -    |
  A4 A5 A4 G5  A4 E5 A4 D5  C5 - E5 -    A5 - - .     |
  C5 - F5 -    A5 - - -     G5 - F5 -    C5 - A4 -    |
  B4 - E5 -    G#5 - - -    F5 - E5 -    D5 - B4 -    |
  A4 A5 A4 G5  A4 E5 A4 D5  A4 C5 A4 D5  E5 - A5 -    |
  G#5 - E5 -   B4 - G#4 -   E4 G#4 B4 D5  E5 G#5 B5 - |
  A5 - - -     - - G5 -     F5 - - -     C5 - F5 -    |
  B5 - - -     - - A5 -     G5 - - -     D5 - G5 -    |
  C6 - - -     - - B5 -     G5 - E5 -    G5 - - -     |
  E5 - G5 -    C6 - B5 -    G5 - E5 -    C5 - - -     |
  D5 - F5 -    A5 - - -     G5 - F5 -    D5 - - -     |
  F5 - A5 -    C6 - - -     A5 - F5 -    C5 - - -     |
  E5 E5 G#5 G#5  B5 B5 G#5 G#5  E5 E5 D5 D5  B4 B4 G#4 G#4 |
  E5 - - -     - - - -      E4 E4 E4 E4  E4 . E5 .    |
`;

/** root, fifth and octave for the bass; two notes of the chord for the rhythm stabs. */
const CHORDS: Readonly<Record<string, { bass: [string, string, string]; stab: [string, string] }>> = {
  Am: { bass: ['A2', 'E3', 'A3'], stab: ['C4', 'E4'] },
  Dm: { bass: ['D3', 'A2', 'D3'], stab: ['F4', 'A3'] },
  F: { bass: ['F2', 'C3', 'F3'], stab: ['A3', 'C4'] },
  G: { bass: ['G2', 'D3', 'G3'], stab: ['B3', 'D4'] },
  C: { bass: ['C3', 'G2', 'C3'], stab: ['E4', 'G3'] },
  E7: { bass: ['E2', 'B2', 'E3'], stab: ['G#3', 'D4'] },
};

const PROGRESSION = ['Am', 'Am', 'Dm', 'Am', 'F', 'E7', 'Am', 'E7', 'F', 'G', 'C', 'C', 'Dm', 'F', 'E7', 'E7'];

/** The engine: the root over and over, with the fifth and the octave thrown in at the end of each half bar. */
const MOTOR = [0, 0, 0, 1, 0, 0, 2, 1];

/** Kick on one and three, snare on two and four, and the hats never stop. */
const BEAT = 'k.hhs.hhk.hhs.hh';
const FILL = 'k.hhs.hhk.kss.ss';

export function buildRoad(): Song {
  const events: NoteEvent[] = [];
  const lead = parseMelody(LEAD, 'lead');
  if (lead.steps !== PROGRESSION.length * BAR) throw new Error(`The lead is ${lead.steps} steps long, not ${PROGRESSION.length * BAR}`);
  events.push(...lead.events);
  PROGRESSION.forEach((name, bar) => {
    const chord = CHORDS[name]!;
    const at = bar * BAR;
    MOTOR.forEach((n, i) => events.push({ step: at + i * 2, voice: 'bass', freq: noteToFreq(chord.bass[n]!), len: 2 }));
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
  return { name: 'Pé na Estrada', bpm: 182, steps: PROGRESSION.length * BAR, events };
}

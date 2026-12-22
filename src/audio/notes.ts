/** Note names to numbers. Pure, so the songs can be checked by tests. */
const SEMITONE: Readonly<Record<string, number>> = { C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11 };

/** "A4" is 440 Hz. Sharps and flats: "F#3", "Bb2". */
export function noteToFreq(name: string): number {
  const m = /^([A-G])([#b]?)(-?\d)$/.exec(name);
  if (!m) throw new Error(`Not a note: "${name}"`);
  const semis = SEMITONE[m[1]!]! + (m[2] === '#' ? 1 : m[2] === 'b' ? -1 : 0) + (Number(m[3]) + 1) * 12;
  return 440 * 2 ** ((semis - 69) / 12);
}

/**
 * The four chip voices and the drum kit, then the percussion of the variations: a tom
 * (the surdo of a samba, when it is low), the tamborim, the ganzá, the agogô, the cuíca,
 * the triangle of a baião, and a crash.
 */
export type Voice =
  | 'lead'
  | 'chord'
  | 'bass'
  | 'kick'
  | 'snare'
  | 'hat'
  | 'tom'
  | 'tamborim'
  | 'ganza'
  | 'agogo'
  | 'cuica'
  | 'triangle'
  | 'crash';

/** The voices that play a pitch, and so need a frequency. */
export const PITCHED: ReadonlySet<Voice> = new Set<Voice>(['lead', 'chord', 'bass', 'tom', 'agogo', 'cuica']);

/** One sound in a song. Steps are sixteenth notes from the start of the loop. */
export interface NoteEvent {
  step: number;
  voice: Voice;
  /** Hz. Drums have none. */
  freq?: number;
  /** Length in steps. */
  len: number;
  /** How hard it is played, 1 when left out. An accent is what makes a rhythm swing. */
  vel?: number;
}

export interface Song {
  name: string;
  bpm: number;
  /** Loop length in steps. */
  steps: number;
  events: NoteEvent[];
}

/**
 * Reads a melody written as sixteenth-note tokens: a note name starts a note,
 * "-" holds it for another step, "." is silence. Bar lines "|" are ignored.
 */
export function parseMelody(src: string, voice: Voice, startStep = 0): { events: NoteEvent[]; steps: number } {
  const events: NoteEvent[] = [];
  let step = startStep;
  let open: NoteEvent | undefined;
  for (const tok of src.split(/\s+/)) {
    if (!tok || tok === '|') continue;
    if (tok === '-') {
      if (open) open.len++;
    } else if (tok === '.') {
      open = undefined;
    } else {
      open = { step, voice, freq: noteToFreq(tok), len: 1 };
      events.push(open);
    }
    step++;
  }
  return { events, steps: step - startStep };
}

import { type NoteEvent, type Voice, noteToFreq, parseMelody } from '../notes';

/** A bar is sixteen steps: four beats of four sixteenths. */
export const BAR = 16;

/** A note or a drum hit that has not been given its place in the song yet. */
export type Hit = Omit<NoteEvent, 'step'>;

export function tone(voice: Voice, note: string, len = 1, vel?: number): Hit {
  return vel === undefined ? { voice, freq: noteToFreq(note), len } : { voice, freq: noteToFreq(note), len, vel };
}

export function drum(voice: Voice, vel?: number, len = 1): Hit {
  return vel === undefined ? { voice, len } : { voice, len, vel };
}

/**
 * Writes one bar of a rhythm. Each character of the pattern is a sixteenth: "." is a
 * rest, any other names what is played there, one hit or several at once. Spaces are
 * only there to show the beats.
 */
export function lay(events: NoteEvent[], bar: number, pattern: string, hits: Readonly<Record<string, Hit | readonly Hit[]>>): void {
  const cells = [...pattern.replaceAll(' ', '')];
  if (cells.length !== BAR) throw new Error(`"${pattern}" is ${cells.length} steps long, not ${BAR}`);
  cells.forEach((c, i) => {
    if (c === '.') return;
    const hit = hits[c];
    if (!hit) throw new Error(`"${pattern}" plays "${c}", which is not in its kit`);
    for (const h of 'voice' in hit ? [hit] : hit) events.push({ step: bar * BAR + i, ...h });
  });
}

/** A lead line that has to fill the given number of bars exactly. */
export function line(src: string, bars: number, vel?: number): NoteEvent[] {
  const { events, steps } = parseMelody(src, 'lead');
  if (steps !== bars * BAR) throw new Error(`The line is ${steps} steps long, not ${bars * BAR}`);
  if (vel !== undefined) for (const e of events) e.vel = vel;
  return events;
}

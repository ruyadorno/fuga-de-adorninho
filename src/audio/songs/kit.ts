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

/** Any other written part: a counter line, a run for the bass. It starts at the given step. */
export function part(src: string, voice: Voice, at = 0, vel?: number): NoteEvent[] {
  const { events } = parseMelody(src, voice, at);
  if (vel !== undefined) for (const e of events) e.vel = vel;
  return events;
}

/** Half a bar: the two beats of a bar of choro, samba or march. */
export const HALF = BAR / 2;

/**
 * Reads a chord chart: one name for each half bar, or two joined by "+" when they
 * share it, a beat each. Bar lines "|" are ignored.
 */
export function chart(src: string): string[][] {
  return src
    .split(/\s+/)
    .filter((tok) => tok && tok !== '|')
    .map((tok) => tok.split('+'));
}

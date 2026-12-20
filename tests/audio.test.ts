import { describe, expect, it } from 'vitest';
import { noteToFreq, parseMelody } from '../src/audio/notes';
import { buildSurf } from '../src/audio/songs/surf';

describe('notes', () => {
  it('turns note names into frequencies', () => {
    expect(noteToFreq('A4')).toBeCloseTo(440);
    expect(noteToFreq('A3')).toBeCloseTo(220);
    expect(noteToFreq('C4')).toBeCloseTo(261.63, 1);
    expect(noteToFreq('F#4')).toBeCloseTo(noteToFreq('Gb4'));
    expect(() => noteToFreq('H2')).toThrow();
  });

  it('reads holds and rests in a melody', () => {
    const { events, steps } = parseMelody('E4 - - . | G4 G4 . -', 'lead');
    expect(steps).toBe(8);
    expect(events.map((e) => [e.step, e.len])).toEqual([[0, 3], [4, 1], [5, 1]]);
  });
});

describe('the surf theme', () => {
  const song = buildSurf();

  it('is sixteen full bars', () => {
    expect(song.steps).toBe(256);
    const lead = song.events.filter((e) => e.voice === 'lead');
    const last = lead[lead.length - 1]!;
    expect(last.step).toBeLessThan(song.steps);
    expect(Math.max(...lead.map((e) => e.step + e.len))).toBeLessThanOrEqual(song.steps);
  });

  it('keeps every note inside the loop and in a sane range', () => {
    for (const e of song.events) {
      expect(e.step).toBeGreaterThanOrEqual(0);
      expect(e.step).toBeLessThan(song.steps);
      if (e.freq !== undefined) {
        expect(e.freq).toBeGreaterThan(60);
        expect(e.freq).toBeLessThan(1400);
      }
    }
  });
});

import { describe, expect, it } from 'vitest';
import { noteToFreq, parseMelody } from '../src/audio/notes';
import { ROAD_BOSS_SONG, ROAD_SONG, SURF, songFor } from '../src/audio/songs';
import { buildRoad } from '../src/audio/songs/road';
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

describe.each([
  ['surf', buildSurf],
  ['road', buildRoad],
])('the %s theme', (_name, build) => {
  const song = build();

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

describe('the music of each phase', () => {
  it('is the running theme in the city and the road theme on the road', () => {
    for (const id of ['1-1', '1-2', '1-3', 'track']) expect(songFor(id)).toBe(SURF);
    for (const id of ['2-0', '2-1', '2-2']) expect(songFor(id)).toBe(ROAD_SONG);
  });

  it('is faster on the road than in the city, and faster again for the lorry', () => {
    expect(songFor('2-3')).toBe(ROAD_BOSS_SONG);
    expect(ROAD_SONG.bpm).toBeGreaterThan(SURF.bpm);
    expect(ROAD_BOSS_SONG.bpm).toBeGreaterThan(ROAD_SONG.bpm);
    expect(ROAD_BOSS_SONG.events).toBe(ROAD_SONG.events);
    // The player tells songs apart by name: the boss's has to have its own, or the tempo would not change.
    expect(new Set([SURF.name, ROAD_SONG.name, ROAD_BOSS_SONG.name]).size).toBe(3);
  });
});

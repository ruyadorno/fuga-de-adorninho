import { describe, expect, it } from 'vitest';
import { type NoteEvent, PITCHED, type Song, noteToFreq, parseMelody } from '../src/audio/notes';
import { CHASE, DAWN, DEEP, HUNT, LORRY, LUAU, OVERTIME, ROAD_SONG, SAMBA, SAND, SURF, TAKES, TIDE, TRAIL, songFor } from '../src/audio/songs';
import { buildBeach } from '../src/audio/songs/beach';
import { buildChase } from '../src/audio/songs/chase';
import { buildDawn } from '../src/audio/songs/dawn';
import { drum, lay } from '../src/audio/songs/kit';
import { buildLorry } from '../src/audio/songs/lorry';
import { buildRoad } from '../src/audio/songs/road';
import { buildSamba } from '../src/audio/songs/samba';
import { buildSurf } from '../src/audio/songs/surf';
import { PHASES } from '../src/levels/phases';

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

describe('a bar of rhythm', () => {
  it('puts each character of a pattern on its sixteenth', () => {
    const events: NoteEvent[] = [];
    lay(events, 2, 'k... s.ss k.k. B...', { k: drum('kick'), s: drum('snare', 0.5), B: [drum('kick'), drum('crash')] });
    expect(events.filter((e) => e.voice === 'kick').map((e) => e.step)).toEqual([32, 40, 42, 44]);
    expect(events.filter((e) => e.voice === 'snare').map((e) => [e.step, e.vel])).toEqual([[36, 0.5], [38, 0.5], [39, 0.5]]);
    expect(events.filter((e) => e.step === 44).map((e) => e.voice)).toEqual(['kick', 'crash']);
  });

  it('refuses a bar of the wrong length or a hit it does not know', () => {
    expect(() => lay([], 0, 'k...', { k: drum('kick') })).toThrow();
    expect(() => lay([], 0, 'k... s... k... s...', { k: drum('kick') })).toThrow();
  });
});

describe.each([
  ['surf', buildSurf],
  ['samba', buildSamba],
  ['chase', buildChase],
  ['road', buildRoad],
  ['dawn', buildDawn],
  ['lorry', buildLorry],
  ['beach', () => buildBeach('sand')],
  ['high tide', () => buildBeach('tide')],
  ['final fight', () => buildBeach('boss')],
  ['luau', () => buildBeach('luau')],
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
      expect(e.freq !== undefined).toBe(PITCHED.has(e.voice));
      if (e.freq !== undefined) {
        expect(e.freq).toBeGreaterThan(60);
        expect(e.freq).toBeLessThan(1400);
      }
      if (e.vel !== undefined) {
        expect(e.vel).toBeGreaterThan(0);
        expect(e.vel).toBeLessThanOrEqual(2);
      }
    }
  });

  it('has something on the first beat of every bar', () => {
    for (let bar = 0; bar < 16; bar++) expect(song.events.some((e) => e.step === bar * 16)).toBe(true);
  });
});

describe.each(Object.entries(TAKES))('the take "%s"', (_name, song) => {
  it('is thirty-two full bars, with every note inside the loop and in a sane range', () => {
    expect(song.steps).toBe(512);
    expect(Math.max(...song.events.map((e) => e.step + (PITCHED.has(e.voice) ? e.len : 0)))).toBeLessThanOrEqual(song.steps);
    for (const e of song.events) {
      expect(e.step).toBeGreaterThanOrEqual(0);
      expect(e.freq !== undefined).toBe(PITCHED.has(e.voice));
      if (e.freq !== undefined) {
        expect(e.freq).toBeGreaterThan(60);
        expect(e.freq).toBeLessThan(1400);
      }
    }
  });

  it('has the bass on the first beat of every bar, and a name no song of the game has', () => {
    for (let bar = 0; bar < 32; bar++) expect(song.events.some((e) => e.step === bar * 16 && e.voice === 'bass')).toBe(true);
    expect(PHASES.map((id) => songFor(id).name)).not.toContain(song.name);
  });
});

describe('the music of each phase', () => {
  it('is the running theme in the first scenario and the road theme in the second, each with its variations', () => {
    for (const id of ['1-1', 'track']) expect(songFor(id)).toBe(SURF);
    expect(songFor('1-2')).toBe(SAMBA);
    expect(songFor('1-3')).toBe(CHASE);
    for (const id of ['2-0', '2-1']) expect(songFor(id)).toBe(ROAD_SONG);
    expect(songFor('2-2')).toBe(DAWN);
    expect(songFor('2-3')).toBe(LORRY);
  });

  it('is the forest theme in the third, darker where the trees close in and faster for the jaguar', () => {
    for (const id of ['3-0', '3-1']) expect(songFor(id)).toBe(TRAIL);
    expect(songFor('3-2')).toBe(DEEP);
    expect(songFor('3-3')).toBe(HUNT);
    expect(DEEP.bpm).toBeGreaterThan(TRAIL.bpm);
    expect(HUNT.bpm).toBeGreaterThan(DEEP.bpm);
    const voices = (song: Song) => new Set(song.events.map((e) => e.voice));
    expect(voices(TRAIL).has('agogo')).toBe(true);
    for (const song of [DEEP, HUNT]) expect(voices(song).has('cuica')).toBe(true);
    for (const song of [TRAIL, DEEP, HUNT]) for (let bar = 0; bar < 16; bar++) expect(song.events.some((e) => e.step === bar * 16)).toBe(true);
  });

  it('is the beach theme in the fourth: an ijexá with the tide in, a maracatu for the last fight, and slow by the fire', () => {
    for (const id of ['4-0', '4-1']) expect(songFor(id)).toBe(SAND);
    for (const id of ['4-2', '4-9']) expect(songFor(id)).toBe(TIDE);
    expect(songFor('4-3')).toBe(OVERTIME);
    expect(TIDE.bpm).toBeLessThan(SAND.bpm);
    expect(OVERTIME.bpm).toBeGreaterThan(SAND.bpm);
    expect(LUAU.bpm).toBeLessThan(TIDE.bpm);
    const voices = (song: Song) => new Set(song.events.map((e) => e.voice));
    for (const song of [SAND, TIDE, OVERTIME]) expect(voices(song).has('agogo')).toBe(true);
    // By the fire nobody has brought a drum kit.
    for (const drum of ['kick', 'snare', 'hat'] as const) expect(voices(LUAU).has(drum)).toBe(false);
    expect(new Set([SAND, TIDE, OVERTIME, LUAU].map((s) => s.name)).size).toBe(4);
  });

  it('gives every phase of the game a song, each under a name of its own', () => {
    // The player tells songs apart by name: two with the same one would never change over.
    const songs = PHASES.map((id) => songFor(id));
    expect(new Set(songs.map((s) => s.name)).size).toBe(PHASES.length);
  });

  it('picks up speed through each scenario, and from the city to the road', () => {
    expect(SAMBA.bpm).toBeGreaterThan(SURF.bpm);
    expect(CHASE.bpm).toBeGreaterThan(SAMBA.bpm);
    expect(ROAD_SONG.bpm).toBeGreaterThan(CHASE.bpm);
    expect(DAWN.bpm).toBeGreaterThan(ROAD_SONG.bpm);
    expect(LORRY.bpm).toBeGreaterThan(DAWN.bpm);
  });

  it('plays a variation on the chips of its theme, with a kit of its own', () => {
    const voices = (song: Song) => new Set(song.events.map((e) => e.voice));
    for (const song of [SAMBA, CHASE, DAWN, LORRY]) for (const v of ['lead', 'bass', 'chord'] as const) expect(voices(song).has(v)).toBe(true);
    for (const v of ['tom', 'tamborim', 'ganza', 'agogo', 'cuica'] as const) expect(voices(SAMBA).has(v)).toBe(true);
    expect(voices(DAWN).has('triangle')).toBe(true);
  });
});

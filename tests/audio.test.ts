import { describe, expect, it } from 'vitest';
import { type NoteEvent, PITCHED, type Song, noteToFreq, parseMelody } from '../src/audio/notes';
import * as SONGS from '../src/audio/songs';
import { BAIAO, BOSS_AIR, BOSS_FOREST, BOSS_ROAD, BOSS_SAND, CARIMBO, CHORO, FORRO, IJEXA, LUAU, SAMBA, THEME, TOADA, AXE, songFor } from '../src/audio/songs';
import { arrange, voice } from '../src/audio/songs/band';
import { drum, lay } from '../src/audio/songs/kit';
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

describe('the band', () => {
  it('finds the notes of a chord: the bass low, three notes for the strum above it', () => {
    const c = voice('C');
    expect(c.root).toBeCloseTo(noteToFreq('C3'));
    expect(c.lean).toBeCloseTo(noteToFreq('G2'));
    expect(c.strum.map((f) => Math.round(f))).toEqual(['C4', 'E4', 'G4'].map((n) => Math.round(noteToFreq(n))));
    // Under a slash chord the bass takes the note it is given and leans back on the root.
    expect(voice('C/G').root).toBeCloseTo(noteToFreq('G2'));
    expect(voice('C/G').lean).toBeCloseTo(noteToFreq('C3'));
    // A seventh chord strums its third, fifth and seventh, and leaves the root to the bass.
    expect(voice('A7').strum.map((f) => Math.round(f))).toEqual(['A3', 'C#4', 'E4', 'G4'].slice(1).map((n) => Math.round(noteToFreq(n))));
    expect(voice('D', 2).root).toBeCloseTo(voice('E').root);
    expect(() => voice('Hm')).toThrow();
  });

  it('plays a tune from its melody, its chords and its groove', () => {
    const song = arrange({
      name: 'test',
      bpm: 120,
      lead: 'C5 - - -  E5 - - -  G5 - - -  . . . .',
      chart: 'C G7+C',
      kit: { k: drum('kick') },
      groove: () => ({ bass: 'S... G..n', strum: 'x... ....', drums: ['k... k...'] }),
    });
    expect(song.steps).toBe(16);
    const bass = song.events.filter((e) => e.voice === 'bass').map((e) => [e.step, Math.round(e.freq!)]);
    // Root and fifth of C, then a half step under G; G, then C for the second beat it shares, and back.
    expect(bass).toEqual([
      [0, Math.round(noteToFreq('C3'))],
      [4, Math.round(noteToFreq('G2'))],
      [7, Math.round(noteToFreq('F#2'))],
      [8, Math.round(noteToFreq('G2'))],
      [12, Math.round(noteToFreq('G2'))],
      [15, Math.round(noteToFreq('G2'))],
    ]);
    expect(song.events.filter((e) => e.voice === 'kick').map((e) => e.step)).toEqual([0, 4, 8, 12]);
    expect(song.events.filter((e) => e.voice === 'chord')).toHaveLength(6);
  });
});

const ALL = Object.entries(SONGS).filter((entry): entry is [string, Song] => typeof entry[1] === 'object');

describe.each(ALL)('the song %s', (_name, song) => {
  it('is thirty-two full bars, about a minute before it comes round', () => {
    expect(song.steps).toBe(512);
    const seconds = (song.steps / 4 / song.bpm) * 60;
    expect(seconds).toBeGreaterThan(40);
    expect(seconds).toBeLessThan(80);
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
    const lead = song.events.filter((e) => e.voice === 'lead');
    expect(Math.max(...lead.map((e) => e.step + e.len))).toBeLessThanOrEqual(song.steps);
  });

  it('has the bass on the first beat of every bar', () => {
    for (let bar = 0; bar < 32; bar++) expect(song.events.some((e) => e.step === bar * 16 && e.voice === 'bass')).toBe(true);
  });
});

describe('the music of each phase', () => {
  it('has the rhythm of its place: choro and samba in the city, baião and forró on the road, carimbó and toada in the forest, axé and ijexá on the beach', () => {
    for (const id of ['1-1', 'track']) expect(songFor(id)).toBe(CHORO);
    expect(songFor('1-2')).toBe(SAMBA);
    for (const id of ['2-0', '2-1']) expect(songFor(id)).toBe(BAIAO);
    expect(songFor('2-2')).toBe(FORRO);
    for (const id of ['3-0', '3-1']) expect(songFor(id)).toBe(CARIMBO);
    expect(songFor('3-2')).toBe(TOADA);
    for (const id of ['4-0', '4-1']) expect(songFor(id)).toBe(AXE);
    for (const id of ['4-2', '4-9']) expect(songFor(id)).toBe(IJEXA);
  });

  it('gives every phase of the game a song, each under a name of its own', () => {
    // The player tells songs apart by name: two with the same one would never change over.
    expect(new Set(ALL.map(([, song]) => song.name)).size).toBe(ALL.length);
    expect(new Set(PHASES.map((id) => songFor(id))).size).toBe(PHASES.length);
  });

  it('gives the boss one tune for all four fights, each a half step higher and faster, and faster than anything else', () => {
    const fights = [BOSS_AIR, BOSS_ROAD, BOSS_FOREST, BOSS_SAND];
    expect(['1-3', '2-3', '3-3', '4-3'].map((id) => songFor(id))).toEqual(fights);
    const tune = (song: Song) => song.events.filter((e) => e.voice === 'lead');
    for (let i = 1; i < fights.length; i++) {
      expect(fights[i]!.bpm).toBeGreaterThan(fights[i - 1]!.bpm);
      expect(tune(fights[i]!).map((e) => [e.step, e.len])).toEqual(tune(BOSS_AIR).map((e) => [e.step, e.len]));
      tune(fights[i]!).forEach((e, n) => expect(e.freq! / tune(BOSS_AIR)[n]!.freq!).toBeCloseTo(2 ** (i / 12)));
    }
    for (const [, song] of ALL) if (!fights.includes(song)) expect(song.bpm).toBeLessThan(BOSS_AIR.bpm);
  });

  it('ends by the fire with the tune it opened with, slower, and nobody has brought a drum kit', () => {
    const tune = (song: Song) => song.events.filter((e) => e.voice === 'lead').map((e) => [e.step, e.freq, e.len]);
    expect(tune(LUAU)).toEqual(tune(THEME));
    expect(LUAU.bpm).toBeLessThan(THEME.bpm);
    const voices = new Set(LUAU.events.map((e) => e.voice));
    for (const v of ['kick', 'snare', 'hat', 'tom', 'crash'] as const) expect(voices.has(v)).toBe(false);
  });

  it('brings the instruments of each rhythm', () => {
    const voices = (song: Song) => new Set(song.events.map((e) => e.voice));
    for (const v of ['tamborim', 'ganza', 'tom', 'agogo', 'cuica'] as const) expect(voices(SAMBA).has(v)).toBe(true);
    for (const song of [BAIAO, FORRO, BOSS_ROAD]) expect(voices(song).has('triangle')).toBe(true);
    for (const song of [CARIMBO, TOADA, BOSS_FOREST]) expect(voices(song).has('ganza')).toBe(true);
    for (const song of [AXE, IJEXA, BOSS_SAND]) expect(voices(song).has('agogo')).toBe(true);
  });
});

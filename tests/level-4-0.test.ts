import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { Sim, type SimEvent } from '../src/game/sim';
import { WayBot, wayWindows } from '../src/game/wayBot';
import { sideMapAfter } from '../src/levels/phases';
import { TUNING as T } from '../src/tuning';
import { BEACH_LIGHTS, beachAtlas, beachLight, hasBeachPicture } from '../src/views/beach';
import { Sea, type SeaArt, hash01 } from '../src/views/sea';
import { loadLevel } from './helpers';

/** The two maps of the test beach: the hour each is painted in, and what stands in each that the other has not. */
const MAPS: Array<[string, string, string[]]> = [
  ['4-0', 'noon', ['kiosk-coco', 'restaurante', 'posto', 'crates-2']],
  ['4-9', 'sunset', ['canoa', 'colchao', 'boia', 'bodyboard', 'deck-96']],
];

describe.each(MAPS)('the test beach (%s)', (id, light, kit) => {
  const level = loadLevel(id);
  const sim = new Sim(level);
  const bot = new WayBot();
  const events: SimEvent[] = [];
  for (let time = 0; time < 120 && (sim.status === 'running' || sim.status === 'falling'); time += T.step) events.push(...sim.step(bot.decide(sim, T.step), T.step));

  it('can be finished by its own way without a scratch, with its hibiscus', () => {
    expect(events.filter((e) => e.type === 'hit' || e.type === 'fall')).toEqual([]);
    expect(sim.status).toBe('clear');
    expect(sim.hibiscusTotal).toBe(1);
    expect(sim.hibiscus).toBe(1);
  });

  it('is thrown by a parasol, and has what its hour of the beach has', () => {
    expect(events.filter((e) => e.type === 'bounce').length).toBeGreaterThanOrEqual(1);
    const names = new Set(level.solids.map((s) => s.name));
    expect(kit.filter((n) => !names.has(n))).toEqual([]);
    expect(beachLight(level, null)).toBe(light);
    // The hour can be asked for by address, for looking at a map in another light.
    expect(beachLight(level, 'dusk')).toBe('dusk');
    expect(beachLight(level, 'midnight')).toBe(light);
  });

  it('asks for presses that can be made', () => {
    const presses = wayWindows(level).filter((w) => w.step.act !== 'up' && w.step.act !== 'run');
    expect(Math.min(...presses.map((w) => w.ms))).toBeGreaterThanOrEqual(140);
    expect(presses.length).toBeGreaterThan(10);
  }, 30_000);

  it('has a picture in every light for everything in it', () => {
    const names = [
      ...level.hazards.map((h) => h.kind).filter((k) => k !== 'caramelo' && k !== 'bola'), // those two come from the city
      // The restaurant's upper room is part of the restaurant's picture.
      ...level.solids.map((s) => s.name ?? 'floor').filter((n) => n !== 'floor' && n !== 'restaurante-sala'),
      ...level.scenery.map((s) => s.name),
    ];
    expect([...new Set(names)].filter((n) => !hasBeachPicture(n))).toEqual([]);
    for (const hour of BEACH_LIGHTS) {
      const atlas = JSON.parse(readFileSync(new URL(`../public/assets/sprites/${beachAtlas(hour)}.json`, import.meta.url), 'utf8')) as { frames: Record<string, unknown> };
      expect([...new Set(names)].filter((n) => !(n in atlas.frames) && !(`${n}-0` in atlas.frames))).toEqual([]);
    }
  });
});

describe('the test beach as a pair', () => {
  it('goes from midday to the tide and back', () => {
    expect(sideMapAfter('4-0')).toBe('4-9');
    expect(sideMapAfter('4-9')).toBe('4-0');
    expect(sideMapAfter('3-0')).toBe('3-0');
  });
});

describe('the sea', () => {
  const art: SeaArt = {
    colours: { dark: '#4f8dca', face: '#65cae4', lip: '#c2f1f4', foam: '#f0f9fe', fshade: '#bfe7f4', wash: '#b7ece7', glint: '#f0f9fe' },
    glint: 0.6,
    glints: 70,
  };

  it('draws the same wave for the same moment, wherever it is asked', () => {
    expect(hash01(3, 7, 11)).toBe(hash01(3, 7, 11));
    expect(hash01(3, 7, 11)).not.toBe(hash01(3, 7, 12));
    for (let n = 0; n < 200; n++) {
      const v = hash01(n, n * 31, 5);
      expect(v).toBeGreaterThanOrEqual(0);
      expect(v).toBeLessThan(1);
    }
  });

  it('paints only its own rows, and differently as the waves come in', () => {
    const [w, horizon, shore] = [64, 104, 158];
    const h = 240 - horizon;
    const base = new Uint8ClampedArray(w * h * 4).fill(90);
    const sea = new Sea(base, w, horizon, shore, art);
    const a = new Uint8ClampedArray(base);
    const b = new Uint8ClampedArray(base);
    sea.paint(a, 0, 1);
    sea.paint(b, 0, 2.3);
    expect(a.length).toBe(base.length);
    expect(a.some((v, i) => v !== base[i])).toBe(true);
    expect(a.some((v, i) => v !== b[i])).toBe(true);
  });
});

import { describe, expect, it } from 'vitest';
import '../src/game/hazards-phase1';
import { MAP_PHASES, isBeach, isForest, isRoad } from '../src/levels/phases';
import { remixStretches, stretchesOf } from '../src/views/backdrop';
import { hasPicture } from '../src/views/objects';
import { loadLevel } from './helpers';

/** Obstacles drawn from several pictures: the name of one of them. */
const PARTS: Record<string, string> = { elevator: 'elevator-wall', turnstile: 'gate-post', caramelo: 'caramelo-0', 'coworker-high': 'coworker-high-0', bola: 'bola-0' };

// The road's pictures are checked with its phases, in tests/road-phases.test.ts, and the forest's in tests/jungle-phases.test.ts.
describe.each(MAP_PHASES.filter((p) => !isRoad(p) && !isForest(p) && !isBeach(p)))('art for phase %s', (id) => {
  const level = loadLevel(id);

  it('has a picture for every obstacle in the level', () => {
    const missing = [...new Set(level.hazards.map((h) => h.kind))].filter((kind) => !hasPicture(PARTS[kind] ?? kind));
    expect(missing).toEqual([]);
  });

  it('has a picture for every decoration, block and platform', () => {
    const scenery = level.scenery.map((s) => s.name).filter((n) => !n.startsWith('place:') && !n.startsWith('floor:'));
    const names = [...scenery, ...level.solids.map((s) => s.name ?? 'floor').filter((n) => n !== 'floor')];
    expect([...new Set(names)].filter((n) => !hasPicture(n))).toEqual([]);
  });

  it('names backdrops the game knows', () => {
    expect(() => stretchesOf(level)).not.toThrow();
    expect(stretchesOf(level).length).toBeGreaterThan(0);
  });
});

describe('backdrops of phase 1-1', () => {
  it('splits the level into office, corridor, lobby and street', () => {
    const [office, corridor, lobby, street] = stretchesOf(loadLevel('1-1'));
    expect([office?.place, corridor?.place, lobby?.place, street?.place]).toEqual(['office', 'corridor', 'lobby', 'street']);
    // The office floor is upstairs and the lobby is not: they share the lift, never the screen.
    expect(office?.storey).toBe(0);
    expect(corridor?.storey).toBe(0);
    expect(lobby?.storey).toBe(1);
    expect(corridor!.x0).toBe(office!.x1);
    expect(lobby!.x0).toBeLessThan(corridor!.x1);
    expect(street!.x0).toBe(lobby!.x1);
    expect(street?.storey).toBeUndefined();
  });
});

describe('pavements of phase 1-2', () => {
  const stretches = stretchesOf(loadLevel('1-2'));

  it('uses all three kinds, in chunks, without a gap', () => {
    expect(new Set(stretches.map((s) => s.floor))).toEqual(new Set(['sp', 'wave', 'concrete']));
    for (let i = 1; i < stretches.length; i++) expect(stretches[i]!.x0).toBe(stretches[i - 1]!.x1);
    // A chunk is a stretch of pavement, not a flicker: none shorter than a view and a half.
    const runs: number[] = [];
    stretches.forEach((s, i) => {
      if (i > 0 && stretches[i - 1]!.floor === s.floor) runs[runs.length - 1]! += s.x1 - s.x0;
      else runs.push(s.x1 - Math.max(s.x0, 0));
    });
    expect(Math.min(...runs.slice(0, -1))).toBeGreaterThanOrEqual(360);
  });

  it('keeps the place when only the pavement changes', () => {
    expect(stretches.filter((s, i) => i === 0 || s.place !== stretches[i - 1]!.place).map((s) => s.place)).toEqual(['street', 'avenue', 'street']);
  });
});

describe('the street behind the boss fight', () => {
  const stretches = remixStretches(['street', 'avenue'], 30_000);

  it('covers the whole length building by building, then goes on for ever', () => {
    expect(stretches[0]!.x0).toBe(0);
    for (let i = 1; i < stretches.length; i++) expect(stretches[i]!.x0).toBe(stretches[i - 1]!.x1);
    expect(stretches.at(-1)!.x1).toBe(Infinity);
  });

  it('never shows the same building twice within six buildings', () => {
    const shown = stretches.slice(0, -1).map((s) => `${s.place}:${s.from}`);
    expect(new Set(shown).size).toBe(12);
    for (let i = 0; i < shown.length; i++) expect(shown.slice(i + 1, i + 7)).not.toContain(shown[i]);
  });

  it('does not follow the order of either street for long', () => {
    // In the pictures the buildings come in one fixed order. Count how often that order survives.
    let inOrder = 0;
    for (let i = 1; i < stretches.length - 1; i++) {
      const a = stretches[i - 1]!;
      const b = stretches[i]!;
      if (a.place === b.place && b.from === a.from! + (a.x1 - a.x0)) inOrder++;
    }
    expect(inOrder).toBeLessThan(stretches.length / 5);
  });

  it('changes the pavement every few buildings', () => {
    expect(new Set(stretches.slice(0, -1).map((s) => s.floor))).toEqual(new Set(['sp', 'wave', 'concrete']));
  });

  it('is the same street on every visit', () => {
    expect(remixStretches(['street', 'avenue'], 30_000)).toEqual(stretches);
  });
});

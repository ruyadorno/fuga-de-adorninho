import { describe, expect, it } from 'vitest';
import '../src/game/hazards-phase1';
import { MAP_PHASES } from '../src/levels/phases';
import { stretchesOf } from '../src/views/backdrop';
import { hasPicture } from '../src/views/objects';
import { loadLevel } from './helpers';

/** Obstacles drawn from several pictures: the name of one of them. */
const PARTS: Record<string, string> = { elevator: 'elevator-wall', turnstile: 'gate-post', caramelo: 'caramelo-0', 'coworker-high': 'coworker-high-0', bola: 'bola-0' };

describe.each(MAP_PHASES)('art for phase %s', (id) => {
  const level = loadLevel(id);

  it('has a picture for every obstacle in the level', () => {
    const missing = [...new Set(level.hazards.map((h) => h.kind))].filter((kind) => !hasPicture(PARTS[kind] ?? kind));
    expect(missing).toEqual([]);
  });

  it('has a picture for every decoration, block and platform', () => {
    const scenery = level.scenery.map((s) => s.name).filter((n) => !n.startsWith('place:'));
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

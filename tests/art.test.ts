import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import '../src/game/hazards-phase1';
import { type TiledMap, parseTiledLevel } from '../src/game/tiled';
import { stretchesOf } from '../src/views/backdrop';
import { hasPicture } from '../src/views/objects';

const level = parseTiledLevel(JSON.parse(readFileSync('public/assets/levels/1-1.json', 'utf8')) as TiledMap);

/** Obstacles drawn from several pictures: the name of one of them. */
const PARTS: Record<string, string> = { elevator: 'elevator-wall', turnstile: 'gate-post', caramelo: 'caramelo-0', 'coworker-high': 'coworker-high-0' };

describe('art for phase 1-1', () => {
  it('has a picture for every obstacle in the level', () => {
    const missing = [...new Set(level.hazards.map((h) => h.kind))].filter((kind) => !hasPicture(PARTS[kind] ?? kind));
    expect(missing).toEqual([]);
  });

  it('has a picture for every decoration, block and platform', () => {
    const names = [...level.scenery.map((s) => s.name), ...level.solids.map((s) => s.name ?? 'floor').filter((n) => n !== 'floor')];
    expect([...new Set(names)].filter((n) => !hasPicture(n))).toEqual([]);
  });

  it('splits the level into office, lobby and street', () => {
    const [office, lobby, street] = stretchesOf(level);
    expect([office?.place, lobby?.place, street?.place]).toEqual(['office', 'lobby', 'street']);
    // The office is upstairs and the lobby is not: they share the lift, never the screen.
    expect(office?.storey).toBe(0);
    expect(lobby?.storey).toBe(1);
    expect(lobby!.x0).toBeLessThan(office!.x1);
    expect(street!.x0).toBe(lobby!.x1);
    expect(street!.x0).toBeGreaterThan(level.marks.lobby!);
  });
});

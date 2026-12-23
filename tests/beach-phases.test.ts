import { existsSync, readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { quietSpans } from '../src/game/quiet';
import { Sim, type SimEvent } from '../src/game/sim';
import { WayBot, wayWindows } from '../src/game/wayBot';
import { FLOWERS_PER_PHASE, PHASES as GAME, SIDE_MAPS, foundEveryFlower, nextPhase } from '../src/levels/phases';
import { BEACH, TUNING as T } from '../src/tuning';
import { beachAtlas, beachLight, hasBeachPicture } from '../src/views/beach';
import { loadLevel } from './helpers';

/**
 * The two beach phases: the hour of each, the shortest a press may be in
 * milliseconds, the most things that may hurt, and how much of it is sand, at least and at most
 * (4-1 is dry but for the tide in its middle; most of 4-2 is water).
 */
const PHASES: Array<[string, string, number, number, [number, number]]> = (
  [
    ['4-1', 'noon', 110, 90, [0.75, 0.9]],
    ['4-2', 'sunset', 110, 12, [0, 0.6]],
  ] as Array<[string, string, number, number, [number, number]]>
).filter(([id]) => existsSync(new URL(`../public/assets/levels/${id}.json`, import.meta.url)));

/** What may hurt on the beach. Nothing is thrown at him before the boss. */
const HURTS = ['chair', 'chair-blue', 'chair-green', 'castle', 'castle-big', 'lounger', 'table-red', 'table-yellow', 'stack-red', 'stack-yellow', 'stack-white', 'varal', 'boards', 'cart', 'crab', 'gaivota', 'coco', 'fogueira', 'caramelo', 'bola'];

describe.each(PHASES)('beach phase %s', (id, light, tight, most, sand) => {
  const level = loadLevel(id);
  const sim = new Sim(level);
  const bot = new WayBot();
  const events: SimEvent[] = [];
  for (let time = 0; time < 240 && (sim.status === 'running' || sim.status === 'falling'); time += T.step) events.push(...sim.step(bot.decide(sim, T.step), T.step));

  it('can be finished by its own way without a scratch, with every prize', () => {
    expect(events.filter((e) => e.type === 'hit' || e.type === 'fall')).toEqual([]);
    expect(sim.status).toBe('clear');
    expect(sim.hibiscusTotal).toBe(3);
    expect(sim.hibiscus).toBe(3);
    expect(sim.lives).toBe(T.startLives + 2); // the heart, and the life for all three hibiscus
  });

  it('is played in its own hour, with two stretches between one checkpoint and the next', () => {
    expect(beachLight(level, null)).toBe(light);
    expect(level.checkpoints.length).toBeGreaterThanOrEqual(3);
    expect(level.checkpoints.length).toBeLessThanOrEqual(5);
    const stops = level.checkpoints;
    for (let i = 1; i < stops.length; i++) expect(stops[i]! - stops[i - 1]!).toBeGreaterThan(900);
    const ground = level.solids.filter((s) => s.name === 'floor').reduce((sum, s) => sum + Math.max(0, Math.min(s.x + s.w, level.finishX) - Math.max(s.x, 0)), 0);
    expect(ground / level.finishX).toBeGreaterThanOrEqual(sand[0]);
    expect(ground / level.finishX).toBeLessThanOrEqual(sand[1]);
  });

  it('keeps one flower for whoever dives on to a parasol', () => {
    // The way again with Duck left alone: some flower is out of reach.
    const again = new Sim(level);
    const player = new WayBot();
    for (let time = 0; time < 240 && again.status === 'running'; time += T.step) {
      const input = player.decide(again, T.step);
      again.step({ ...input, duckHeld: false, duckPressed: false }, T.step);
      // Without Duck he cannot slide either: what happens after the first hit does not count.
      if (again.lives < T.startLives) break;
    }
    const high = level.pickups.map((pk, i) => ({ pk, i })).filter(({ pk }) => pk.kind === 'hibiscus' && 204 - pk.y > 150);
    expect(high.length).toBeGreaterThanOrEqual(1);
    for (const { i } of high) {
      expect(sim.pickups[i]!.taken).toBe(true);
      expect(again.pickups[i]!.taken).toBe(false);
    }
  });

  it('says nothing in words', () => {
    expect(Object.keys(level.marks).filter((m) => m.startsWith('hint:'))).toEqual([]);
  });

  it('asks for presses that are tight but can be made', () => {
    const presses = wayWindows(level).filter((w) => w.step.act !== 'up' && w.step.act !== 'run');
    expect(Math.min(...presses.map((w) => w.ms))).toBeGreaterThanOrEqual(tight);
    expect(presses.length).toBeGreaterThan(45);
    // A step up from the forest: a good part of them have less than a fifth of a second.
    expect(presses.filter((w) => w.ms < 200).length).toBeGreaterThanOrEqual(20);
  }, 30_000);

  it('hurts only with what belongs to the beach', () => {
    expect(level.hazards.filter((h) => !HURTS.includes(h.kind)).map((h) => h.kind)).toEqual([]);
    expect(level.hazards.length).toBeLessThanOrEqual(most);
  });

  it('has a picture in its atlas for everything in it', () => {
    const names = [
      ...level.hazards.map((h) => h.kind).filter((k) => k !== 'caramelo' && k !== 'bola'), // those two come from the city
      ...level.solids.map((s) => s.name ?? 'floor').filter((n) => n !== 'floor' && n !== 'restaurante-sala'),
      ...level.scenery.map((s) => s.name),
    ];
    expect([...new Set(names)].filter((n) => !hasBeachPicture(n))).toEqual([]);
    const atlas = JSON.parse(readFileSync(new URL(`../public/assets/sprites/${beachAtlas(beachLight(level, null))}.json`, import.meta.url), 'utf8')) as { frames: Record<string, unknown> };
    expect([...new Set(names)].filter((n) => !(n in atlas.frames) && !(`${n}-0` in atlas.frames))).toEqual([]);
  });
});

describe('the tide in the middle of 4-1', () => {
  const level = loadLevel('4-1');
  const water = quietSpans(level.solids.filter((s) => s.name === 'floor'), BEACH.holeMax, BEACH.quietJoin);

  it('is one long stretch of water, where a miss is a fall, with a checkpoint at each end', () => {
    expect(water.length).toBe(1);
    const [x0, x1] = water[0]!;
    expect(x1 - x0).toBeGreaterThan(1500);
    expect(x0 / level.finishX).toBeGreaterThan(0.3);
    expect(x1 / level.finishX).toBeLessThan(0.6);
    expect(level.checkpoints.some((c) => c < x0 && x0 - c < 120)).toBe(true);
    expect(level.checkpoints.some((c) => c > x1 && c - x1 < 120)).toBe(true);
    // Nothing in it hurts: the water is the challenge there.
    expect(level.hazards.filter((h) => h.x > x0 && h.x < x1)).toEqual([]);
  });

  it('asks for a dive on to a tube and for presses as tight as the next phase', () => {
    const [x0, x1] = water[0]!;
    const presses = wayWindows(level).filter((w) => (w.step.x ?? 0) > x0 - 20 && (w.step.x ?? 0) < x1 && w.step.act !== 'up' && w.step.act !== 'run');
    expect(presses.some((w) => w.step.act === 'duck')).toBe(true);
    expect(presses.length).toBeGreaterThanOrEqual(14);
    expect(presses.filter((w) => w.ms < 170).length).toBeGreaterThanOrEqual(4);
  }, 30_000);
});

describe('the end of the game', () => {
  it('comes after the final fight on the beach', () => {
    expect(GAME.slice(-3)).toEqual(['4-1', '4-2', '4-3']);
    expect(nextPhase('3-3')).toBe('4-1');
    expect(nextPhase('4-3')).toBeUndefined();
    for (const id of ['4-1', '4-2', '4-3']) expect(SIDE_MAPS.includes(id)).toBe(false);
  });

  it('has one picture more for whoever found every hibiscus', () => {
    expect(foundEveryFlower(() => FLOWERS_PER_PHASE)).toBe(true);
    expect(foundEveryFlower((id) => (id === '3-2' ? FLOWERS_PER_PHASE - 1 : FLOWERS_PER_PHASE))).toBe(false);
    // A fight hides none, so it is never asked for.
    expect(foundEveryFlower((id) => (id.endsWith('-3') ? 0 : FLOWERS_PER_PHASE))).toBe(true);
  });
});

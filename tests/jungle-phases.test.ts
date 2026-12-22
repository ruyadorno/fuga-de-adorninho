import { existsSync, readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { Sim, type SimEvent } from '../src/game/sim';
import { WayBot, wayWindows } from '../src/game/wayBot';
import { TUNING as T } from '../src/tuning';
import { hasJunglePicture } from '../src/views/jungle';
import { loadLevel } from './helpers';

/** The forest phases that are written so far, with the narrowest a press may be in each, in pixels of trail. */
const PHASES: Array<[string, number]> = (
  [
    ['3-1', 14],
    ['3-2', 10],
  ] as Array<[string, number]>
).filter(([id]) => existsSync(new URL(`../public/assets/levels/${id}.json`, import.meta.url)));

/** What may hurt in the forest. Nothing is thrown at him. */
const HURTS = ['root', 'jararaca', 'marimbondos', 'cobra-cipo'];

describe.each(PHASES)('forest phase %s', (id, tight) => {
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

  it('is mostly water, with a checkpoint on every island', () => {
    const ground = level.solids.filter((s) => s.name === 'floor').reduce((sum, s) => sum + Math.max(0, Math.min(s.x + s.w, level.finishX) - Math.max(s.x, 0)), 0);
    expect(ground / level.finishX).toBeLessThan(0.5);
    expect(level.checkpoints.length).toBeGreaterThanOrEqual(8);
  });

  it('asks for presses that are tight but can be made', () => {
    const presses = wayWindows(level).filter((w) => w.step.act !== 'up' && w.step.act !== 'run');
    const widths = presses.map((w) => w.early + w.late + 1);
    widths.sort((a, b) => a - b);
    expect(widths[0]).toBeGreaterThanOrEqual(tight);
    // Half the presses or more leave under four tenths of a second.
    expect(widths[Math.floor(widths.length / 2)]).toBeLessThanOrEqual(38);
    expect(presses.length).toBeGreaterThan(60);
  });

  it('hurts only with what belongs to the forest, and not often', () => {
    expect(level.hazards.filter((h) => !HURTS.includes(h.kind))).toEqual([]);
    expect(level.hazards.length).toBeLessThanOrEqual(12);
  });

  it('has a picture in the forest atlas for everything in it', () => {
    const names = [
      ...level.hazards.map((h) => h.kind),
      ...level.solids.map((s) => s.name ?? 'floor').filter((n) => n !== 'floor'),
      ...level.scenery.map((s) => s.name).filter((n) => n !== 'morpho'),
      ...(level.vines ?? []).map((v) => `vine-${v.length}`),
    ];
    expect([...new Set(names)].filter((n) => !hasJunglePicture(n))).toEqual([]);
    const atlas = JSON.parse(readFileSync(new URL('../public/assets/sprites/jungle.json', import.meta.url), 'utf8')) as { frames: Record<string, unknown> };
    expect([...new Set(names)].filter((n) => !(n in atlas.frames) && !(`${n}-0` in atlas.frames))).toEqual([]);
  });
});

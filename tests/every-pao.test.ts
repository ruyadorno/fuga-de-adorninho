import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { Bot } from '../src/game/bot';
import '../src/game/hazards-phase1';
import type { Level } from '../src/game/level';
import { Sim } from '../src/game/sim';
import { WayBot, parseWay } from '../src/game/wayBot';
import { MAP_PHASES } from '../src/levels/phases';
import { STICKER, TUNING as T } from '../src/tuning';
import { loadLevel } from './helpers';

/**
 * The sticker "Café da manhã" asks for every pão de queijo of a phase, so every phase that has
 * any must have a run that takes them all without losing a life. The road, the forest and the
 * beach are written as the way through them, and the pão lie on it: their own bots are the
 * proof. The office and the city have floors and forks, where pão on both branches of a fork
 * would be more than one run can take: `node tools/levels/every-pao.mjs 1-1` looks for the run
 * and keeps it in tools/levels/pao-ways.json. After changing one of the two, run it again.
 */
const KEPT = JSON.parse(readFileSync(new URL('../tools/levels/pao-ways.json', import.meta.url), 'utf8')) as Record<string, { pao: number; shortest: number; way: string }>;

/** The phases written as the way through them. */
const WRITTEN = ['2-1', '2-2', '3-1', '3-2', '4-1', '4-2'];

interface Run {
  status: string;
  lost: number;
  pao: number;
  left: string[];
  hearts: number;
  /** Seconds it took beyond the phase's fast time. */
  over: number;
}

/** Plays a phase to its end and says what the run cost and what it left behind. With `sprint`, Sprint is held all the way. */
function play(level: Level, sprint = false): Run {
  const sim = new Sim(level);
  const bot = level.way?.length ? new WayBot() : new Bot();
  let lost = 0;
  for (let time = 0; time < 300 && (sim.status === 'running' || sim.status === 'falling'); time += T.step) {
    const input = bot.decide(sim, T.step);
    for (const e of sim.step(sprint ? { ...input, sprintHeld: true } : input, T.step)) if (e.type === 'hit' || e.type === 'fall') lost++;
  }
  const pao = sim.pickups.filter((k) => k.def.kind === 'pao');
  return {
    status: sim.status,
    lost,
    pao: pao.length,
    left: pao.filter((k) => !k.taken).map((k) => `${Math.round(k.def.x)},${Math.round(k.def.y)}`),
    hearts: sim.pickups.filter((k) => k.def.kind === 'life' && k.taken).length,
    over: sim.time - (level.fastTime ?? Number.NaN),
  };
}

/** The written way of a phase, played once for every test that asks about it. */
const played = new Map<string, Run>();
function written(id: string): Run {
  if (!played.has(id)) played.set(id, play(loadLevel(id)));
  return played.get(id)!;
}

describe('every pão de queijo of a phase', () => {
  it('is asked of the eight phases that are not fights', () => {
    expect(new Set([...Object.keys(KEPT), ...WRITTEN])).toEqual(new Set(MAP_PHASES));
  });

  it.each(Object.keys(KEPT))('can be taken in one run of %s, the one kept for it', (id) => {
    const level = loadLevel(id);
    const kept = KEPT[id]!;
    const run = play({ ...level, way: parseWay(kept.way) });
    // A phase that has changed since the run was looked for needs it looked for again.
    expect(run.pao).toBe(kept.pao);
    expect(run).toMatchObject({ status: 'clear', lost: 0, left: [] });
    // No press of that run is shorter than the shortest the forest asks for.
    expect(kept.shortest).toBeGreaterThanOrEqual(110);
  }, 20000);

  it.each(WRITTEN)('lies on the written way of %s', (id) => {
    const run = written(id);
    expect(run.pao).toBeGreaterThan(0);
    expect(run).toMatchObject({ status: 'clear', lost: 0, left: [] });
  }, 20000);
});

/** The sticker "Coração valente" asks for the heart of every phase, its extra life. */
describe('the heart of a phase', () => {
  it.each([...MAP_PHASES])('is one, in %s', (id) => {
    expect(loadLevel(id).pickups.filter((p) => p.kind === 'life')).toHaveLength(1);
  });

  it.each(WRITTEN)('lies on the written way of %s', (id) => {
    expect(written(id).hearts).toBe(1);
  }, 20000);
});

/**
 * The sticker "Early for once" asks for a phase cleared within a few seconds of its own fast
 * time, so that every phase can give it and none gives it away.
 */
describe('the fast time of a phase', () => {
  it.each(WRITTEN)('is the time of the written way of %s', (id) => {
    expect(Math.abs(written(id).over)).toBeLessThan(1);
  }, 20000);

  it.each(Object.keys(KEPT))('is a sprint from end to end in %s, which a run without one is far behind', (id) => {
    const level = loadLevel(id);
    const sprint = play(level, true);
    expect(sprint.status).toBe('clear');
    expect(sprint.over).toBeLessThan(STICKER.early / 2);
    expect(play(level).over).toBeGreaterThan(3 * STICKER.early);
  }, 20000);
});

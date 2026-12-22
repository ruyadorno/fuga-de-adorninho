import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { Sim, type SimEvent } from '../src/game/sim';
import { WayBot } from '../src/game/wayBot';
import { TUNING as T } from '../src/tuning';
import { hasJunglePicture } from '../src/views/jungle';
import { loadLevel } from './helpers';

/** Plays the trail with its own way and keeps what happened, with where it happened. */
function play(): { sim: Sim; log: string[]; events: SimEvent[] } {
  const sim = new Sim(loadLevel('3-0'));
  const bot = new WayBot();
  const log: string[] = [];
  const events: SimEvent[] = [];
  for (let time = 0; time < 120 && (sim.status === 'running' || sim.status === 'falling'); time += T.step) {
    for (const e of sim.step(bot.decide(sim, T.step), T.step)) {
      events.push(e);
      if (e.type === 'pickup' && e.kind === 'pao') continue;
      if (e.type === 'jump' || e.type === 'slide' || e.type === 'drop' || e.type === 'checkpoint') continue;
      log.push(`${sim.time.toFixed(2)} ${e.type}${e.type === 'pickup' ? ` ${e.kind}` : ''} at ${sim.player.x.toFixed(0)}, ${(204 - sim.player.y).toFixed(0)} up`);
    }
  }
  return { sim, log, events };
}

describe('the test trail of the forest (3-0)', () => {
  const { sim, log, events } = play();
  const count = (type: SimEvent['type']): number => events.filter((e) => e.type === type).length;

  it('can be finished by its own way without a scratch', () => {
    if (process.env.TRAIL_LOG) console.log(log.join('\n'));
    expect(log.filter((l) => / (hit|fall) /.test(l))).toEqual([]);
    expect(sim.status).toBe('clear');
    expect(sim.lives).toBe(T.startLives + 2); // the heart over the hammock, and the life for all three hibiscus
  });

  it('takes both vines, breaks both rotten boughs and is thrown by all three hammocks', () => {
    expect(count('grab')).toBe(2);
    expect(count('release')).toBe(2);
    expect(count('break')).toBe(2);
    expect(count('bounce')).toBe(3);
  });

  it('finds every hibiscus and leaves little bread behind', () => {
    expect(sim.hibiscus).toBe(sim.hibiscusTotal);
    expect(sim.hibiscusTotal).toBe(3);
    const bread = sim.pickups.filter((p) => p.def.kind === 'pao');
    expect(bread.filter((p) => !p.taken).length).toBeLessThanOrEqual(bread.length * 0.1);
  });

  it('has a picture in the forest atlas for everything in it', () => {
    const level = sim.level;
    const names = [
      ...level.hazards.map((h) => h.kind),
      ...level.solids.map((s) => s.name ?? 'floor').filter((n) => n !== 'floor'),
      ...level.scenery.map((s) => s.name).filter((n) => n !== 'morpho'),
      ...(level.vines ?? []).map((v) => `vine-${v.length}`),
    ];
    expect(names.length).toBeGreaterThan(30);
    expect([...new Set(names)].filter((n) => !hasJunglePicture(n))).toEqual([]);
    const atlas = JSON.parse(readFileSync(new URL('../public/assets/sprites/jungle.json', import.meta.url), 'utf8')) as { frames: Record<string, unknown> };
    expect([...new Set(names)].filter((n) => !(n in atlas.frames) && !(`${n}-0` in atlas.frames))).toEqual([]);
  });
});

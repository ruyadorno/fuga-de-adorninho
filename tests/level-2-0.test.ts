import { describe, expect, it } from 'vitest';
import { botRun } from '../src/game/bot';
import { Sim } from '../src/game/sim';
import { hasVehicle } from '../src/views/road';
import { TUNING as T } from '../src/tuning';
import { loadLevel } from './helpers';

/** The kinds that have been on Brazilian roads for decades. Everything else is a new car. */
const OLD = ['fusca', 'fusca-bare', 'kombi', 'kombi+mattress', 'lorry', 'lorry+crate', 'coach'];

describe('the test road (2-0)', () => {
  const level = loadLevel('2-0');
  const traffic = level.traffic!;

  it('is a road: traffic in two lanes, a way through it, and somewhere to end', () => {
    expect(traffic.vehicles.some((v) => v.lane === 0)).toBe(true);
    expect(traffic.vehicles.some((v) => v.lane === 1)).toBe(true);
    expect(traffic.route.at(-1)?.vehicle).toBe(traffic.finish);
    expect(traffic.checkpoints.length).toBeGreaterThan(0);
  });

  it('has a picture for every vehicle', () => {
    expect(traffic.vehicles.filter((v) => !hasVehicle(v.kind, v.paint)).map((v) => `${v.kind}:${v.paint}`)).toEqual([]);
  });

  it('mixes about six new cars with four old ones', () => {
    const cars = traffic.vehicles.filter((v) => v.kind !== 'motoboy');
    const fresh = cars.filter((v) => !OLD.includes(v.kind)).length / cars.length;
    expect(fresh).toBeGreaterThanOrEqual(0.55);
    expect(fresh).toBeLessThanOrEqual(0.65);
  });

  it('can be finished by the bot without losing a life', () => {
    const sim = botRun(new Sim(level), 90);
    expect(sim.status).toBe('clear');
    expect(sim.lives).toBeGreaterThanOrEqual(T.startLives); // the hibiscus on the way is worth one more
    expect(sim.time).toBeLessThan(level.parTime);
  });

  it('can be finished from its checkpoint', () => {
    traffic.checkpoints.forEach((_, i) => {
      const sim = botRun(new Sim(level, { checkpoint: i }), 90);
      expect(sim.status).toBe('clear');
    });
  });

  it('hides nothing behind the lane change that the bot does not collect', () => {
    const sim = botRun(new Sim(level), 90);
    expect(sim.hibiscus).toBe(sim.hibiscusTotal);
  });
});

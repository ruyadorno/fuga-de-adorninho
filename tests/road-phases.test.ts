import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { Bot } from '../src/game/bot';
import { OLD } from '../src/game/roadPlan';
import { Sim } from '../src/game/sim';
import { laneRoad } from '../src/game/traffic';
import { bodyHeight } from '../src/game/player';
import { hasVehicle } from '../src/views/road';
import { TUNING as T } from '../src/tuning';
import { loadLevel } from './helpers';

/** The phases of the road, and the light each is seen in. */
const ROADS: Array<[string, 'night' | 'dawn']> = [
  ['2-1', 'night'],
  ['2-2', 'dawn'],
];

const CROSSES = ['bridge', 'bunting', 'sign'];
/** Kinds of things that are drawn as part of something else, or as dots of light. */
const NO_PICTURE = ['bikes', 'gas', 'fireflies'];
const PICTURE: Record<string, string[]> = {
  owl: ['suindara-0', 'suindara-1'],
  bat: ['bat-0', 'bat-1'],
  tyre: ['tyre-0', 'tyre-1'],
  quero: ['quero-quero-0', 'quero-quero-1'],
  'caramelo-bed': ['caramelo'],
};

interface Played {
  sim: Sim;
  /** The longest he was out of sight behind a near-lane vehicle, in seconds. */
  hidden: number;
  hits: number;
}

/** The bot plays the phase. On the way it notes how long he could not be seen at all. */
function play(sim: Sim, seconds = 120): Played {
  const bot = new Bot();
  let hidden = 0;
  let run = 0;
  let hits = 0;
  for (let time = 0; time < seconds && sim.status !== 'clear' && sim.status !== 'over'; time += T.step) {
    hits += sim.step(bot.decide(sim, T.step), T.step).filter((e) => e.type === 'hit' || e.type === 'fall').length;
    const p = sim.player;
    const head = p.y - bodyHeight(p, T);
    const covered =
      p.lane === 1 &&
      sim.traffic!.vehicles.some((v) => {
        if (v.def.lane !== 0 || v.away || v.gone) return false;
        const top = laneRoad(sim.traffic!.def.road, 0) + v.drop - Math.max(...v.kind.decks.map((d) => d.top));
        return v.x <= p.x - T.bodyHalfWidth && v.x + v.kind.w >= p.x + T.bodyHalfWidth && top <= head;
      });
    run = covered ? run + T.step : 0;
    hidden = Math.max(hidden, run);
  }
  return { sim, hidden, hits };
}

describe.each(ROADS)('the road, phase %s', (id, light) => {
  const level = loadLevel(id);
  const traffic = level.traffic!;
  const frames = Object.keys((JSON.parse(readFileSync(new URL(`../public/assets/sprites/road-things-${light}.json`, import.meta.url), 'utf8')) as { frames: Record<string, unknown> }).frames);
  const whole = play(new Sim(level));

  it('is a road with a way through it, saved along the way', () => {
    expect(traffic.route.at(-1)?.vehicle).toBe(traffic.finish);
    expect(traffic.checkpoints.length).toBeGreaterThanOrEqual(2);
    expect(level.parTime).toBeGreaterThan(45);
  });

  it('has a picture for every vehicle and for everything that lives on it', () => {
    expect(traffic.vehicles.filter((v) => !hasVehicle(v.kind, v.paint)).map((v) => `${v.kind}:${v.paint}`)).toEqual([]);
    const wanted = level.hazards
      .filter((h) => !NO_PICTURE.includes(h.kind))
      .flatMap((h) => (h.kind === 'sign' ? [`sign-${String(h.props?.text)}`] : (PICTURE[h.kind] ?? [h.kind])));
    expect(wanted.filter((f) => !frames.includes(f))).toEqual([]);
  });

  it('mixes about six new cars with four old ones', () => {
    const cars = traffic.vehicles.filter((v) => v.kind !== 'motoboy');
    const fresh = cars.filter((v) => !OLD.includes(v.kind)).length / cars.length;
    expect(fresh).toBeGreaterThanOrEqual(0.55);
    expect(fresh).toBeLessThanOrEqual(0.65);
  });

  it('has three hibiscus and one heart to find', () => {
    expect(level.pickups.filter((p) => p.kind === 'hibiscus').length).toBe(3);
    expect(level.pickups.filter((p) => p.kind === 'life').length).toBe(1);
  });

  it('can be finished by the bot without a knock or a fall, with everything hidden on it found', () => {
    expect(whole.sim.status).toBe('clear');
    expect(whole.hits).toBe(0);
    expect(whole.sim.hibiscus).toBe(whole.sim.hibiscusTotal);
    // One life for the heart and one for all the hibiscus.
    expect(whole.sim.lives).toBe(T.startLives + 2);
    expect(whole.sim.time).toBeLessThan(level.parTime);
  });

  it('can be finished from each checkpoint', () => {
    traffic.checkpoints.forEach((_, i) => {
      const from = play(new Sim(level, { checkpoint: i }));
      expect(from.sim.status).toBe('clear');
      expect(from.hits).toBe(0);
    });
    // The phase is played once from every checkpoint: about 3 s here, and over the default 5 s on a slow machine.
  }, 30_000);

  it('keeps only the owl, the lapwing and the tyre to answer, five of them, one to a roof', () => {
    const harmless = [...NO_PICTURE, 'sign'];
    const hurts = level.hazards.filter((h) => !harmless.includes(h.kind));
    expect(hurts.map((h) => h.kind).filter((k) => !['owl', 'quero', 'tyre'].includes(k))).toEqual([]);
    expect(hurts.length).toBe(5);
    expect(new Set(hurts.map((h) => h.props?.on)).size).toBe(hurts.length);
  });

  it('has a convoy of lorries nose to tail in the middle of the phase, with nothing on it', () => {
    const lorries = traffic.vehicles.map((v, index) => ({ ...v, index })).filter((v) => v.lane === 0 && v.kind.startsWith('lorry') && !v.keys?.length);
    lorries.sort((a, b) => a.x - b.x);
    let convoy: typeof lorries = [];
    let line: typeof lorries = [];
    for (const v of lorries) {
      const last = line.at(-1);
      line = last && v.x - last.x - 154 < 8 ? [...line, v] : [v];
      if (line.length > convoy.length) convoy = line;
    }
    expect(convoy.length).toBeGreaterThanOrEqual(4);
    const reached = traffic.route.find((s) => s.vehicle === convoy[0]!.index)!.at! / traffic.route.at(-1)!.at!;
    expect(reached).toBeGreaterThan(0.35);
    expect(reached).toBeLessThan(0.6);
    expect(level.hazards.filter((h) => h.kind !== 'sign' && convoy.some((v) => v.index === h.props?.on)).map((h) => h.kind)).toEqual([]);
  });

  it('never hides him whole behind the near lane for longer than a second', () => {
    expect(whole.hidden).toBeLessThan(1);
  });

  it('puts nothing that hurts where a lorry or a coach hides it', () => {
    // What rides or flies with a far-lane vehicle lower than the tall ones can be behind one of them.
    const low = level.hazards.filter((h) => {
      // What crosses the road stands on the land: the vehicle it names only says when it comes.
      if (NO_PICTURE.includes(h.kind) || CROSSES.includes(h.kind) || typeof h.props?.on !== 'number') return false;
      const v = traffic.vehicles[h.props.on]!;
      return v.lane === 1 && Number(h.props.top ?? 0) < 60;
    });
    expect(low.map((h) => h.kind)).toEqual([]);
  });
});

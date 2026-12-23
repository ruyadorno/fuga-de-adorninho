import { describe, expect, it } from 'vitest';
import type { BossEvent } from '../src/game/boss';
import { BEACH_BOSS_PHASE, DIGGER, DiggerBot, DiggerFight } from '../src/game/bossBeach';
import { trailPieceLevel } from '../src/game/trailPiece';
import { wayWindows } from '../src/game/wayBot';
import { beachStretches } from '../src/levels/beachStretches';
import { NO_INPUT } from '../src/game/types';
import { TUNING as T } from '../src/tuning';

interface Played {
  fight: DiggerFight;
  log: string[];
  events: BossEvent[];
  seconds: number;
}

/**
 * Plays the fight with its bot, from the start or from a phase already won, and keeps what
 * happened. While `idle` says so the bot's hands are off: he just runs on.
 */
function play(checkpoint = -1, limit = 400, idle?: (fight: DiggerFight, events: BossEvent[]) => boolean): Played {
  const fight = new DiggerFight(checkpoint >= 0 ? { checkpoint } : {});
  const bot = new DiggerBot(fight);
  const log: string[] = [];
  const events: BossEvent[] = [];
  let time = 0;
  for (; time < limit && (fight.sim.status === 'running' || fight.sim.status === 'falling'); time += T.step) {
    const input = bot.decide(fight.sim, T.step);
    for (const e of fight.step(idle?.(fight, events) ? NO_INPUT : input, T.step)) {
      events.push(e);
      if (['bossPattern', 'bossHit', 'bossMiss', 'bossChange', 'bossBack', 'hit', 'fall', 'bossStretch', 'bossDig', 'checkpoint'].includes(e.type)) {
        const what = e.type === 'bossPattern' ? `${e.pattern.kind} ${e.pattern.form}` : e.type === 'bossHit' ? `hp ${e.hp}` : e.type === 'bossStretch' ? e.laid.name : '';
        log.push(`${time.toFixed(2)} ${e.type} ${what} (round ${fight.round}, he is at ${fight.sim.player.x.toFixed(0)})`);
      }
    }
  }
  if (process.env.BOSS_LOG) console.log(log.join('\n'));
  return { fight, log, events, seconds: time };
}

describe('the final boss (4-3)', () => {
  // One fight played to its end, shared by the tests: it is the longest in the game.
  const whole = play();

  it('is nine rounds in three phases, and only an opening ends a round', () => {
    expect(BEACH_BOSS_PHASE).toBe('4-3');
    expect(DIGGER.rounds.length).toBe(9);
    for (const round of DIGGER.rounds) {
      expect(round[round.length - 1]!.kind).toBe('opening');
      expect(round.slice(0, -1).some((p) => p.kind === 'opening')).toBe(false);
    }
    // Each phase: its attack, a stretch, its hard attack.
    expect(DIGGER.rounds.map((r) => r[0]!.kind)).toEqual(['attack', 'stretch', 'attack', 'attack', 'stretch', 'attack', 'attack', 'stretch', 'attack']);
    expect(DIGGER.hp).toBe(9);
  });

  it('can be won by its bot without a scratch', { timeout: 30_000 }, () => {
    const { fight, events, seconds } = whole;
    expect(events.filter((e) => e.type === 'hit' || e.type === 'fall' || e.type === 'bossMiss')).toEqual([]);
    expect(fight.hp).toBe(0);
    expect(fight.sim.status).toBe('clear');
    expect(fight.sim.lives).toBe(T.startLives);
    expect(events.filter((e) => e.type === 'bossHit').length).toBe(9);
    // A fight of two to four minutes.
    expect(seconds).toBeGreaterThan(120);
    expect(seconds).toBeLessThan(240);
  });

  it('changes twice, and keeps each phase won for a game continued', () => {
    const { events, fight } = whole;
    expect(events.filter((e) => e.type === 'bossChange').map((e) => (e.type === 'bossChange' ? e.phase : -1))).toEqual([1, 2]);
    expect(fight.sim.checkpoint).toBe(1);
    expect(fight.mini).toBe(true);
    const again = new DiggerFight({ checkpoint: 0 });
    expect(again.hp).toBe(6);
    expect(again.phase).toBe(1);
    expect(again.mini).toBe(false);
    const last = new DiggerFight({ checkpoint: 1 });
    expect(last.hp).toBe(3);
    expect(last.mini).toBe(true);
  });

  it('shows every attack for at least 0.8 seconds before it comes', () => {
    expect(whole.fight.shortest).toBeGreaterThanOrEqual(0.8);
    expect(DIGGER.pass.tell).toBeGreaterThanOrEqual(0.8);
    expect(DIGGER.strike.tell).toBeGreaterThanOrEqual(0.8);
    for (const o of DIGGER.open) expect(o.tell).toBeGreaterThanOrEqual(0.8);
  });

  it('plays its three stretches in order, with nothing of the boss in them', () => {
    const laid = whole.events.filter((e) => e.type === 'bossStretch').map((e) => (e.type === 'bossStretch' ? e.laid.name : ''));
    expect(laid).toEqual(beachStretches().map((p) => p.name));
  });

  it('can be won from the last phase by a game continued', { timeout: 30_000 }, () => {
    const { fight, events } = play(1);
    expect(fight.sim.status).toBe('clear');
    expect(events.filter((e) => e.type === 'hit' || e.type === 'fall')).toEqual([]);
    expect(events.filter((e) => e.type === 'bossHit').length).toBe(3);
  });
});

describe('a mistake in the final fight', () => {
  const has = (events: BossEvent[], type: BossEvent['type']): boolean => events.some((e) => e.type === type);
  const patterns = (events: BossEvent[]): string[] => events.flatMap((e) => (e.type === 'bossPattern' ? [`${e.pattern.kind} ${e.pattern.form}`] : []));

  it('is to run into the bucket stuck in the sand: it hurts, and the round is played again from its attack', { timeout: 30_000 }, () => {
    const { fight, events } = play(-1, 500, (f, seen) => f.stage === 'stuck' && !has(seen, 'bossMiss'));
    const hurt = events.findIndex((e) => e.type === 'hit');
    const miss = events.findIndex((e) => e.type === 'bossMiss');
    expect(hurt).toBeGreaterThan(events.findIndex((e) => e.type === 'bossStuck'));
    expect(miss).toBeGreaterThanOrEqual(hurt);
    // Not the opening again by itself: the bucket digs first.
    expect(patterns(events).slice(0, 4)).toEqual(['attack 0', 'opening 0', 'attack 0', 'opening 0']);
    expect(events.filter((e) => e.type === 'hit').length).toBe(1);
    expect(events.filter((e) => e.type === 'bossHit').length).toBe(9);
    expect(fight.sim.status).toBe('clear');
    expect(fight.sim.lives).toBe(T.startLives - 1);
  });

  it('is to miss the opening after a stretch: another stretch has to be crossed', { timeout: 30_000 }, () => {
    const { fight, events } = play(-1, 500, (f, seen) => f.round === 1 && f.stage === 'stuck' && !has(seen, 'bossMiss'));
    expect(patterns(events).slice(2, 6)).toEqual(['stretch 0', 'opening 1', 'stretch 0', 'opening 1']);
    const names = beachStretches().map((p) => p.name);
    expect(events.flatMap((e) => (e.type === 'bossStretch' ? [e.laid.name] : []))).toEqual([names[0], names[0], names[1], names[2]]);
    expect(fight.sim.status).toBe('clear');
  });

  it('is to fall: the fight goes back to its last checkpoint, and there are only two', { timeout: 60_000 }, () => {
    // Two hits in, he falls into a hole the bucket dug: the first phase again, all of it.
    const first = play(-1, 600, (f, seen) => f.round === 2 && f.stage === 'strike' && !has(seen, 'fall'));
    const back = first.events.find((e) => e.type === 'bossBack');
    expect(back).toEqual({ type: 'bossBack', hp: DIGGER.hp });
    expect(first.events.filter((e) => e.type === 'bossHit').length).toBe(11);
    expect(first.events.filter((e) => e.type === 'checkpoint').length).toBe(2);
    expect(first.fight.sim.status).toBe('clear');
    expect(first.fight.sim.lives).toBe(T.startLives - 1);
    // Four hits in, he falls in the water of the second stretch: back to six lives, not to nine, and the phase's own attack first.
    const second = play(-1, 600, (f, seen) => f.round === 4 && f.stage === 'away' && !has(seen, 'fall'));
    expect(second.events.find((e) => e.type === 'bossBack')).toEqual({ type: 'bossBack', hp: 6 });
    const fell = second.events.findIndex((e) => e.type === 'fall');
    expect(patterns(second.events.slice(fell))[0]).toBe('attack 0');
    expect(second.events.filter((e) => e.type === 'bossChange').length).toBe(2);
    expect(second.events.filter((e) => e.type === 'bossHit').length).toBe(10);
    expect(second.fight.sim.status).toBe('clear');
  });
});

describe.each(beachStretches().map((p, i) => [p.name, i] as const))('the stretch %s of the final fight', (_name, i) => {
  it('asks for presses that can be made', { timeout: 30_000 }, () => {
    const level = trailPieceLevel(beachStretches()[i]!);
    const presses = wayWindows(level).filter((w) => w.step.act !== 'up' && w.step.act !== 'run');
    expect(Math.min(...presses.map((w) => w.ms))).toBeGreaterThanOrEqual(DIGGER.stretchWindow[i]!);
    expect(level.hazards.every((h) => h.kind !== 'escavadeira' && h.kind !== 'vaga')).toBe(true);
  });
});

import { describe, expect, it } from 'vitest';
import type { BossEvent } from '../src/game/boss';
import { HIGH, JAGUAR, JaguarBot, JaguarFight, LOW } from '../src/game/bossJungle';
import { NO_INPUT, type PlayerInput } from '../src/game/types';
import { GROUND_Y } from '../src/levels/testTrack';
import { TUNING as T } from '../src/tuning';

/** Plays the fight with what `decide` presses, for at most `seconds`. Returns what happened, with when and where. */
function play(fight: JaguarFight, decide: (f: JaguarFight) => PlayerInput, seconds: number): { events: BossEvent[]; log: string[] } {
  const events: BossEvent[] = [];
  const log: string[] = [];
  for (let time = 0; time < seconds && fight.sim.status !== 'clear' && fight.sim.status !== 'over'; time += T.step) {
    for (const e of fight.step(decide(fight), T.step)) {
      events.push(e);
      const p = fight.sim.player;
      if (e.type.startsWith('boss') || e.type === 'hit' || (process.env.BOSS_LOG === '2' && (e.type === 'jump' || e.type === 'land' || e.type === 'drop'))) log.push(`${time.toFixed(2)} ${e.type} him ${p.x.toFixed(0)},${(GROUND_Y - p.y).toFixed(0)} her ${fight.x.toFixed(0)},${fight.up.toFixed(0)}`);
    }
  }
  return { events, log };
}

const count = (events: BossEvent[], type: BossEvent['type']): number => events.filter((e) => e.type === type).length;

describe('the jaguar boss', () => {
  it('is beaten by three dives on the helmet, without a scratch', () => {
    const fight = new JaguarFight();
    const bot = new JaguarBot(fight);
    const { events, log } = play(fight, (f) => bot.decide(f.sim, T.step), 120);
    if (process.env.BOSS_LOG) console.log(log.join('\n'));
    expect(count(events, 'hit')).toBe(0);
    expect(count(events, 'bossMiss')).toBe(0);
    expect(count(events, 'bossHit')).toBe(3);
    expect(fight.sim.status).toBe('clear');
    expect(fight.sim.lives).toBe(T.startLives);
  });

  it('plays the same round again when he does nothing about her on the trail, and costs him a life', () => {
    const fight = new JaguarFight();
    const { events } = play(fight, () => NO_INPUT, 14);
    expect(fight.hp).toBe(JAGUAR.hp);
    expect(count(events, 'hit')).toBeGreaterThanOrEqual(1);
    expect(count(events, 'bossMiss')).toBeGreaterThanOrEqual(1);
    expect(count(events, 'bossCast')).toBeGreaterThanOrEqual(2);
  });

  it('goes to the low boughs in the second round, and feints in the third', () => {
    expect(JAGUAR.rounds.map((r) => r.floor)).toEqual([0, 1, 0]);
    expect(JAGUAR.rounds[2].feint).toBe(true);
    // Her helmet is out of reach of a jump from her own floor: he needs the floor above.
    expect(JAGUAR.helmet).toBeGreaterThan(T.jumpHeight);
    expect(LOW + T.jumpHeight).toBeGreaterThan(JAGUAR.helmet + 8);
    expect(HIGH + T.jumpHeight).toBeGreaterThan(LOW + JAGUAR.helmet + 8);
  });
});

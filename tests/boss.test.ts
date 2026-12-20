import { describe, expect, it } from 'vitest';
import { BOSS, BossFight } from '../src/game/boss';
import { Bot } from '../src/game/bot';
import { NO_INPUT } from '../src/game/types';
import { TUNING as T } from '../src/tuning';

function play(fight: BossFight, seconds: number, bot?: Bot): string[] {
  const seen: string[] = [];
  for (let t = 0; t < seconds && fight.sim.status === 'running'; t += T.step) {
    const input = bot ? bot.decide(fight.sim, T.step) : NO_INPUT;
    for (const e of fight.step(input, T.step)) seen.push(e.type);
  }
  return seen;
}

describe('the helicopter boss', () => {
  it('throws the round, then lowers the claw', () => {
    const fight = new BossFight({ lives: 99 });
    const seen = play(fight, 9);
    expect(seen.filter((e) => e === 'bossThrow')).toHaveLength(BOSS.rounds[0].throws.length);
    expect(seen).toContain('bossClaw');
    expect(seen).toContain('bossStuck');
  });

  it('hurts a player who just keeps running', () => {
    const fight = new BossFight();
    play(fight, 60);
    expect(fight.sim.status).toBe('over');
    expect(fight.hp).toBe(BOSS.hp);
  });

  it('goes down after three landings on the claw, without a life lost', () => {
    const fight = new BossFight();
    const seen = play(fight, 120, new Bot());
    expect(seen.filter((e) => e === 'bossHit')).toHaveLength(3);
    expect(fight.sim.status).toBe('clear');
    expect(fight.sim.lives).toBe(T.startLives);
    expect(fight.sim.time).toBeLessThan(60);
  });

  it('plays the same round again when the claw is missed', () => {
    const fight = new BossFight({ lives: 99 });
    const seen = play(fight, 22);
    expect(seen.filter((e) => e === 'bossClaw').length).toBeGreaterThan(1);
    expect(fight.round).toBe(0);
  });
});

import { describe, expect, it } from 'vitest';
import { TRUCK, TruckBot, TruckFight } from '../src/game/bossRoad';
import type { PlayerInput } from '../src/game/types';
import { NO_INPUT } from '../src/game/types';
import { TUNING as T } from '../src/tuning';

interface Player {
  decide(fight: TruckFight): PlayerInput;
}

/** Jumps the gaps between the coaches and does nothing else: the dodger and the cap are left out. */
class GapJumper implements Player {
  decide(fight: TruckFight): PlayerInput {
    const sim = fight.sim;
    const roof = sim.roofUnder();
    if (!roof || sim.standingOn() === fight.lorry) return NO_INPUT;
    const left = roof.x + roof.w + T.bodyHalfWidth - sim.player.x;
    return left < 12 ? { ...NO_INPUT, jumpPressed: true, jumpHeld: false } : NO_INPUT;
  }
}

function play(fight: TruckFight, seconds: number, player?: Player | TruckBot): string[] {
  const seen: string[] = [];
  for (let t = 0; t < seconds && fight.sim.status !== 'clear' && fight.sim.status !== 'over'; t += T.step) {
    const input = !player ? NO_INPUT : player instanceof TruckBot ? player.decide(fight.sim, T.step) : player.decide(fight);
    for (const e of fight.step(input, T.step)) seen.push(e.type);
  }
  return seen;
}

describe('the lorry boss', () => {
  it('throws the round, then brakes and falls back past him', () => {
    const fight = new TruckFight({ lives: 99 });
    const seen = play(fight, 14, new GapJumper());
    expect(seen.filter((e) => e === 'bossThrow').length).toBeGreaterThanOrEqual(TRUCK.rounds[0].throws.length);
    expect(seen).toContain('bossBrake');
  });

  it('is too much for a player who only jumps the gaps, and is not hurt by him', () => {
    const fight = new TruckFight();
    const seen = play(fight, 120, new GapJumper());
    expect(fight.sim.status).toBe('over');
    expect(fight.hp).toBe(TRUCK.hp);
    expect(seen).toContain('bossMiss');
  });

  it('plays the same round again when nobody lands on the cap', () => {
    const fight = new TruckFight({ lives: 99 });
    const seen = play(fight, 30, new GapJumper());
    expect(seen.filter((e) => e === 'bossBrake').length).toBeGreaterThan(1);
    expect(fight.round).toBe(0);
  });

  it('only ever throws what reaches him on a roof, never at a gap', () => {
    const fight = new TruckFight({ lives: 99 });
    const bot = new TruckBot();
    let worst = Infinity;
    for (let t = 0; t < 40 && fight.sim.status === 'running'; t += T.step) {
      fight.step(bot.decide(fight.sim, T.step), T.step);
      const p = fight.sim.player;
      for (const h of fight.sim.hazards) {
        if (!h.data.live || Math.abs(h.x + h.kind.w / 2 - p.x) > 1.5) continue;
        // Level with him: how much roof is there before and after this spot?
        const roof = fight.sim.surfaceBelow(p.x, p.y);
        expect(roof).toBeDefined();
        worst = Math.min(worst, p.x - roof!.x, roof!.x + roof!.w - p.x);
      }
    }
    expect(worst).toBeGreaterThan(20);
  });

  it('pulls over after three landings on the cap, without a life lost', () => {
    const fight = new TruckFight();
    const seen = play(fight, 150, new TruckBot());
    expect(seen.filter((e) => e === 'bossHit')).toHaveLength(3);
    expect(fight.sim.status).toBe('clear');
    expect(fight.sim.lives).toBe(T.startLives);
    expect(fight.sim.time).toBeLessThan(70);
    // He ends on a coach, not in the air and not on the lorry.
    expect(fight.sim.standingOn()?.def.kind).toBe('coach');
  });

  it('starts the round again after a fall, and keeps what it has lost', () => {
    const fight = new TruckFight({ lives: 9 });
    const bot = new TruckBot();
    const seen: string[] = [];
    // The bot plays until the first hit, then nobody plays until he has fallen and is back.
    for (let t = 0; t < 60 && fight.hp === TRUCK.hp; t += T.step) fight.step(bot.decide(fight.sim, T.step), T.step);
    expect(fight.hp).toBe(TRUCK.hp - 1);
    for (let t = 0; t < 20 && !seen.includes('respawn'); t += T.step) for (const e of fight.step(NO_INPUT, T.step)) seen.push(e.type);
    expect(seen).toContain('respawn');
    expect(fight.hp).toBe(TRUCK.hp - 1);
    expect(fight.round).toBe(1);
    expect(fight.stage).toBe('intro');
    // The lorry is ahead of him again, in the view.
    const ahead = fight.lorry.x - fight.sim.player.x;
    expect(ahead).toBeGreaterThan(40);
    expect(ahead).toBeLessThan(160);
  });
});

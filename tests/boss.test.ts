import { describe, expect, it } from 'vitest';
import { BOSS, BossFight, HeliBot } from '../src/game/boss';
import { DIGGER } from '../src/game/bossBeach';
import { pieceLevel } from '../src/game/stretch';
import { NO_INPUT, type PlayerInput } from '../src/game/types';
import { wayWindows } from '../src/game/wayBot';
import { STREET_STRETCHES } from '../src/levels/streetStretches';
import { FIGHT, TUNING as T } from '../src/tuning';

const LOG = process.env.BOSS_LOG === '1';

/** Plays the fight for a while, with the bot or with nobody at the buttons, and says what happened in order. */
function play(fight: BossFight, seconds: number, bot?: HeliBot, meddle?: (input: PlayerInput) => PlayerInput): string[] {
  const seen: string[] = [];
  for (let t = 0; t < seconds && fight.sim.status === 'running'; t += T.step) {
    const input = bot ? bot.decide(fight.sim, T.step) : NO_INPUT;
    for (const e of fight.step(meddle ? meddle(input) : input, T.step)) {
      seen.push(e.type === 'bossPattern' ? `${e.pattern.kind}${e.pattern.form}` : e.type);
      if (LOG && e.type.startsWith('boss')) console.log(t.toFixed(1), e.type, e.type === 'bossPattern' ? `${e.pattern.kind} ${e.pattern.form}` : '');
    }
  }
  return seen;
}

const patterns = (seen: string[]): string[] => seen.filter((e) => /^(attack|stretch|opening)\d$/.test(e));

describe('the helicopter boss', () => {
  it('opens with the rasante, then throws the round and lowers the claw', () => {
    const fight = new BossFight({ lives: 99 });
    const seen = play(fight, 18);
    expect(patterns(seen).slice(0, 2)).toEqual(['attack0', 'opening0']);
    expect(seen.filter((e) => e === 'bossPass')).toHaveLength(BOSS.rasante.passes[0].length);
    expect(seen.filter((e) => e === 'bossThrow').length).toBeGreaterThanOrEqual(BOSS.rounds[0].throws.length);
    expect(seen).toContain('bossClaw');
    expect(seen).toContain('bossStuck');
  });

  it('drops the tyre and the spanner of the other fights, at their sizes, with room for a slide', () => {
    expect(new Set(BOSS.rounds.flatMap((r) => r.throws))).toEqual(new Set(['tyre', 'spanner']));
    expect(BOSS.size.tyre).toEqual(DIGGER.throw.tyre);
    expect(BOSS.size.spanner).toEqual(DIGGER.throw.spanner);
    expect(BOSS.spannerUp + BOSS.inset.spanner).toBeGreaterThanOrEqual(T.duckClearance);
    expect(BOSS.tyreBounce).toBeLessThanOrEqual(DIGGER.throw.tyreBounce);
  });

  it('hurts a player who just keeps running', () => {
    const fight = new BossFight();
    play(fight, 90);
    expect(fight.sim.status).toBe('over');
    expect(fight.hp).toBe(BOSS.hp);
  });

  it('goes down after three landings on the claw, without a life lost, in about a minute', () => {
    const fight = new BossFight();
    const seen = play(fight, 160, new HeliBot(fight));
    expect(patterns(seen)).toEqual(FIGHT.rounds.flat().map((p) => `${p.kind}${p.form}`));
    expect(seen.filter((e) => e === 'bossHit')).toHaveLength(3);
    expect(seen).not.toContain('bossMiss');
    expect(fight.sim.status).toBe('clear');
    expect(fight.sim.lives).toBe(T.startLives);
    expect(fight.sim.time).toBeGreaterThan(50);
    expect(fight.sim.time).toBeLessThan(80);
    if (LOG) console.log('clear in', fight.sim.time.toFixed(1));
  });

  it('plays only the opening again when the claw is missed', () => {
    const fight = new BossFight({ lives: 99 });
    const seen = play(fight, 40);
    expect(seen.filter((e) => e === 'bossClaw').length).toBeGreaterThan(1);
    expect(seen).toContain('bossMiss');
    expect(patterns(seen).filter((p) => p === 'attack0')).toHaveLength(1);
    expect(fight.round).toBe(0);
  });

  it('cannot be hurt outside the opening: a rasante only passes, and hurts whoever stands in its way', () => {
    const fight = new BossFight({ lives: 99 });
    const seen: string[] = [];
    // Jumping all the way through the attack: over the hook, and into the body.
    let t = 0;
    for (; t < 12 && fight.stage !== 'throwing'; t += T.step) {
      const jump = Math.floor(t * 2) % 2 === 0;
      for (const e of fight.step({ ...NO_INPUT, jumpPressed: jump && fight.sim.player.grounded, jumpHeld: jump }, T.step)) seen.push(e.type);
    }
    expect(fight.stage).toBe('throwing');
    expect(seen).not.toContain('bossHit');
    expect(fight.hp).toBe(BOSS.hp);
    expect(fight.sim.lives).toBeLessThan(99);
  });
});

describe('the stretches of the helicopter fight', () => {
  for (const piece of STREET_STRETCHES) {
    it(`${piece.name}: every press has room, at least ${BOSS.stretchWindow} ms`, () => {
      const windows = wayWindows(pieceLevel(piece, BOSS.stretchLead));
      if (LOG) console.log(piece.name, windows.map((w) => `${w.step.act} ${w.ms}`).join(', '));
      expect(windows.length).toBeGreaterThan(4);
      for (const w of windows) expect(w.ms, `${w.step.x}:${w.step.act}`).toBeGreaterThanOrEqual(BOSS.stretchWindow);
    });
  }
});

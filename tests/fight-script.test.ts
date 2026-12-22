import { describe, expect, it } from 'vitest';
import { FightScript } from '../src/game/fightScript';
import { FIGHT } from '../src/tuning';

describe('the script of a boss fight', () => {
  it('ends every round with the opening, and nowhere else', () => {
    for (const round of FIGHT.rounds) {
      expect(round[round.length - 1]!.kind).toBe('opening');
      expect(round.filter((p) => p.kind === 'opening')).toHaveLength(1);
    }
    expect(() => new FightScript([[{ kind: 'attack', form: 0 }]])).toThrow();
  });

  it('plays the rounds in order: the attack, the first stretch, then both with the second stretch', () => {
    const script = new FightScript(FIGHT.rounds);
    const seen: string[] = [];
    while (!script.over) {
      const p = script.pattern;
      seen.push(`${p.kind}${p.form}`);
      if (p.kind === 'opening') script.hit();
      else script.next();
    }
    expect(seen).toEqual(['attack0', 'opening0', 'stretch0', 'opening1', 'attack1', 'stretch1', 'opening2']);
  });

  it('repeats only the opening after a miss, and the whole round after a fall', () => {
    const script = new FightScript(FIGHT.rounds);
    script.hit(); // not in an opening yet: nothing happens
    expect(script.round).toBe(0);
    script.next();
    expect(script.miss().kind).toBe('opening');
    expect(script.step).toBe(1);
    expect(script.fall().kind).toBe('attack');
    expect(script.round).toBe(0);
    script.next();
    script.next(); // an opening is only left by a hit
    expect(script.pattern.kind).toBe('opening');
    script.hit();
    expect(script.round).toBe(1);
    expect(script.pattern).toEqual({ kind: 'stretch', form: 0 });
  });
});

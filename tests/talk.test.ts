import { describe, expect, it } from 'vitest';
import { BossFight, HeliBot } from '../src/game/boss';
import { DiggerBot, DiggerFight } from '../src/game/bossBeach';
import { JaguarBot, JaguarFight } from '../src/game/bossJungle';
import { TruckBot, TruckFight } from '../src/game/bossRoad';
import type { Sim } from '../src/game/sim';
import { TALKS, Talk, restOf, speakerOf, talkOf } from '../src/game/talk';
import { NO_INPUT, type PlayerInput } from '../src/game/types';
import { PHASES } from '../src/levels/phases';
import { TALK, TUNING as T } from '../src/tuning';

describe('the talk before a fight', () => {
  it('is typed out, waits to be read, and goes on by itself', () => {
    const talk = new Talk(['HELLO THERE', 'HI']);
    expect(talk.speaker).toBe('boss');
    expect(talk.step(1 / TALK.letters + 0.001)).toEqual(['letter']);
    expect(talk.shown).toBe('H');
    for (let t = 0; talk.typing; t += 0.02) talk.step(0.02);
    expect(talk.shown).toBe('HELLO THERE');
    // All there: it stays for as long as it takes to read, and no longer.
    expect(talk.step(restOf('HELLO THERE') - 0.01)).toEqual([]);
    expect(talk.step(0.02)).toEqual(['message']);
    expect(talk.speaker).toBe('hero');
    expect(talk.shown).toBe('');
    for (let t = 0; t < 10 && !talk.done; t += 0.02) talk.step(0.02);
    expect(talk.done).toBe(true);
    expect(talk.step(1)).toEqual([]);
  });

  it('shows the rest of a message at a press, goes on at the next, and ends at once when skipped', () => {
    const talk = new Talk(['ONE', 'TWO', 'THREE']);
    talk.step(0.01);
    expect(talk.step(0.01, true)).toEqual(['letter']);
    expect(talk.shown).toBe('ONE');
    expect(talk.step(0.01, true)).toEqual(['message']);
    expect(talk.index).toBe(1);
    expect(talk.step(0.01, false, true)).toEqual(['end']);
    expect(talk.done).toBe(true);
  });

  it('gives the first word to the boss, and then they take turns', () => {
    expect([0, 1, 2, 3, 4].map(speakerOf)).toEqual(['boss', 'hero', 'boss', 'hero', 'boss']);
  });

  it('belongs to the fight of each scenario, and to no other phase', () => {
    expect(PHASES.map((id) => talkOf(id)).filter(Boolean)).toEqual([...TALKS]);
    expect(PHASES.filter((id) => talkOf(id))).toEqual(['1-3', '2-3', '3-3', '4-3']);
    expect(talkOf('track')).toBeUndefined();
  });
});

interface Fight {
  sim: Sim;
  stage: string;
  talking: boolean;
  step(input: PlayerInput, dt: number): Array<{ type: string }>;
}

const FIGHTS: Array<[string, () => Fight]> = [
  ['the helicopter', () => new BossFight()],
  ['the lorry', () => new TruckFight()],
  ['the jaguar', () => new JaguarFight()],
  ['the excavator', () => new DiggerFight()],
];

describe.each(FIGHTS)('%s, while they talk', (_name, make) => {
  it('waits for the last word, with nobody at the buttons, at no cost in lives or in time', () => {
    const fight = make();
    fight.talking = true;
    const lives = fight.sim.lives;
    const seen: string[] = [];
    // A minute of it: far longer than any talk left to itself.
    for (let t = 0; t < 60; t += T.step) for (const e of fight.step(NO_INPUT, T.step)) seen.push(e.type);
    expect(fight.stage).toBe('intro');
    expect(fight.sim.status).toBe('running');
    expect(fight.sim.lives).toBe(lives);
    expect(seen.filter((e) => e.startsWith('boss') || e === 'hit' || e === 'fall')).toEqual([]);
    expect(fight.sim.time).toBeCloseTo(0, 5);
    expect(fight.sim.score).toBe(0);

    // The last word: the fight begins within a moment, and he has lost nothing by then.
    fight.talking = false;
    let began = Infinity;
    for (let t = 0; t < 4 && began === Infinity; t += T.step) {
      // (On the road nobody can be asked to take over in the middle of a jump: a player would press on.)
      fight.step(NO_INPUT, T.step);
      if (fight.stage !== 'intro') began = t;
    }
    expect(began).toBeLessThan(2.5);
    expect(fight.sim.lives).toBe(lives);
  });
});

describe('on the road', () => {
  it('the fight takes him from coach to coach while they talk, and hands him back as he lands', () => {
    const fight = new TruckFight();
    fight.talking = true;
    let jumps = 0;
    for (let t = 0; t < 20; t += T.step) jumps += fight.step(NO_INPUT, T.step).filter((e) => e.type === 'jump').length;
    expect(jumps).toBeGreaterThan(3);
    expect(fight.led).toBe(true);
    fight.talking = false;
    let handed: string[] | undefined;
    for (let t = 0; t < 4 && !handed; t += T.step) {
      const events = fight.step(NO_INPUT, T.step).map((e) => e.type);
      if (!fight.led) handed = events;
    }
    expect(handed).toContain('land');
    expect(fight.sim.player.grounded).toBe(true);
    expect(fight.stage).toBe('intro');
  });

  it('leaves the buttons alone in a fight that began without a talk', () => {
    const fight = new TruckFight();
    for (let t = 0; t < 1; t += T.step) fight.step(NO_INPUT, T.step);
    expect(fight.led).toBe(false);
  });
});

describe('after a talk', () => {
  it('every fight is still won by its bot, as if nothing had been said', () => {
    const heli = new BossFight();
    const truck = new TruckFight();
    const jaguar = new JaguarFight();
    const digger = new DiggerFight();
    const bots: Array<[Fight, { decide(sim: Sim, dt: number): PlayerInput }]> = [
      [heli, new HeliBot(heli)],
      [truck, new TruckBot(truck)],
      [jaguar, new JaguarBot(jaguar)],
      [digger, new DiggerBot(digger)],
    ];
    for (const [fight, bot] of bots) {
      fight.talking = true;
      for (let t = 0; t < 12; t += T.step) fight.step(NO_INPUT, T.step);
      fight.talking = false;
      for (let t = 0; t < 400 && fight.sim.status === 'running'; t += T.step) fight.step(bot.decide(fight.sim, T.step), T.step);
      expect(fight.sim.status).toBe('clear');
      expect(fight.sim.lives).toBe(T.startLives);
    }
  });
});

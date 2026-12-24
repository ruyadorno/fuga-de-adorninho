import { describe, expect, it } from 'vitest';
import { BossFight, HeliBot } from '../src/game/boss';
import { DiggerBot, DiggerFight } from '../src/game/bossBeach';
import { JaguarBot, JaguarFight } from '../src/game/bossJungle';
import { TruckBot, TruckFight } from '../src/game/bossRoad';
import { Bot } from '../src/game/bot';
import { type GameNow, type PhaseStart, afterClear, afterGameOver, afterRestart, newGame } from '../src/game/handover';
import '../src/game/hazards-phase1';
import { Sim } from '../src/game/sim';
import type { PlayerInput } from '../src/game/types';
import { WayBot } from '../src/game/wayBot';
import { BEACH_BOSS_PHASE, BOSS_PHASE, JUNGLE_BOSS_PHASE, PHASES, ROAD_BOSS_PHASE } from '../src/levels/phases';
import { TUNING as T } from '../src/tuning';
import { formatHud } from '../src/ui/hud';
import { loadLevel } from './helpers';

interface Player {
  decide(sim: Sim, dt: number): PlayerInput;
}

/** A phase and the bot that plays it, the way GameScene puts them together. */
function setUp(start: PhaseStart): { sim: Sim; bot: Player; step: (input: PlayerInput) => unknown } {
  const fight = (f: { sim: Sim; step(input: PlayerInput, dt: number): unknown }, bot: Player) => ({ sim: f.sim, bot, step: (input: PlayerInput) => f.step(input, T.step) });
  if (start.levelId === BOSS_PHASE) {
    const f = new BossFight(start);
    return fight(f, new HeliBot(f));
  }
  if (start.levelId === ROAD_BOSS_PHASE) {
    const f = new TruckFight(start);
    return fight(f, new TruckBot(f));
  }
  if (start.levelId === JUNGLE_BOSS_PHASE) {
    const f = new JaguarFight(start);
    return fight(f, new JaguarBot(f));
  }
  if (start.levelId === BEACH_BOSS_PHASE) {
    const f = new DiggerFight(start);
    return fight(f, new DiggerBot(f));
  }
  const level = loadLevel(start.levelId!);
  const sim = new Sim(level, start);
  return { sim, bot: level.way?.length ? new WayBot() : new Bot(), step: (input) => sim.step(input, T.step) };
}

interface Played {
  id: string;
  sim: Sim;
  total: number;
}

/** The twelve phases one after the other, with what each hands on to the next. */
function playGame(): Played[] {
  const played: Played[] = [];
  for (let start: PhaseStart | undefined = newGame(); start; ) {
    const { sim, bot, step } = setUp(start);
    for (let time = 0; time < 300 && (sim.status === 'running' || sim.status === 'falling'); time += T.step) step(bot.decide(sim, T.step));
    played.push({ id: start.levelId!, sim, total: sim.result().total });
    if (sim.status !== 'clear') break;
    start = afterClear({ levelId: start.levelId!, counts: start.counts === true, oneGo: true, found: start.found ?? 0, past: [] }, sim);
  }
  return played;
}

describe('a whole game, played by the bots', () => {
  const game = playGame();
  const score = game.at(-1)!.total;

  it('goes through the twelve phases and is won', () => {
    expect(game.map((p) => p.id)).toEqual([...PHASES]);
    for (const p of game) expect(p.sim.status, p.id).toBe('clear');
  });

  // A change to the scoring shows here as a number. The bot leaves out the hibiscus and the
  // hearts of the city; with them, and at a sprint wherever there is ground to sprint on, a game
  // comes to about a million, which is as much as six digits hold.
  it('ends with a score that the frame can show', () => {
    expect(score).toBeGreaterThan(850_000);
    expect(score).toBeLessThan(920_000);
    expect(formatHud({ score, lives: 5, stage: '4-3', coins: 0 }).score).toBe(String(score));
    for (const p of game) expect(p.sim.result().lifeBonus, p.id).toBeLessThanOrEqual(55 * T.scoreLifeBonus);
  });
});

describe('what is handed on', () => {
  const now: GameNow = { levelId: '2-1', counts: true, oneGo: true, found: 4, past: [] };

  it('counts only for a game begun from the title, and for what goes on from one', () => {
    expect(newGame()).toEqual({ levelId: '1-1', counts: true });
    const { sim } = setUp({ levelId: '1-1' });
    for (const counts of [true, false]) {
      expect(afterClear({ ...now, counts }, sim)?.counts).toBe(counts);
      expect(afterGameOver({ ...now, counts }, sim).counts).toBe(counts);
      expect(afterRestart({ ...now, counts }).counts).toBe(counts);
    }
  });

  it('is everything after a phase cleared: score, coins, one life more, the hibiscus found', () => {
    const { sim } = setUp({ levelId: '1-1', score: 1000, coins: 7, lives: 3 });
    sim.hibiscus = 2;
    expect(afterClear(now, sim)).toEqual({ levelId: '2-2', lives: 3 + T.clearLives, score: sim.result().total, coins: 7, oneGo: true, found: 6, counts: true, past: [] });
    expect(afterClear({ ...now, levelId: '4-3' }, sim)).toBeUndefined();
  });

  it('is neither score nor lives after a game over or a restart, and the game is no longer in one go', () => {
    const { sim } = setUp({ levelId: '1-1', score: 1000, lives: 1 });
    const again = afterGameOver(now, sim);
    // The score he had is not carried on, but the game remembers having made it (tests/playthrough.test.ts).
    expect(again).toEqual({ levelId: '2-1', checkpoint: -1, flowers: [], oneGo: false, found: 4, counts: true, past: [{ score: 1000, signed: false }] });
    const restart = afterRestart(now, 700);
    expect(restart).toEqual({ levelId: '2-1', found: 4, counts: true, past: [{ score: 700, signed: false }] });
    expect(new Sim(loadLevel('1-1'), restart).lives).toBe(T.startLives);
  });

  it('is what the game has dived on to, wherever it goes next', () => {
    const { sim } = setUp({ levelId: '1-1' });
    const dived: GameNow = { ...now, sprung: ['mattress'] };
    expect(afterClear(dived, sim)?.sprung).toEqual(['mattress']);
    expect(afterGameOver(dived, sim).sprung).toEqual(['mattress']);
    expect(afterRestart(dived).sprung).toEqual(['mattress']);
    expect(afterClear({ ...now, sprung: [] }, sim)).not.toHaveProperty('sprung');
  });
});

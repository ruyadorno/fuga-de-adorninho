import { describe, expect, it } from 'vitest';
import { BossFight } from '../src/game/boss';
import { DiggerFight } from '../src/game/bossBeach';
import { JaguarFight } from '../src/game/bossJungle';
import { TruckFight } from '../src/game/bossRoad';
import { type GameNow, afterGameOver } from '../src/game/handover';
import '../src/game/hazards-phase1';
import type { Level } from '../src/game/level';
import { type SavedRun, cleanRun, runAfterLoss, runAt, runFrom, runWon, startOf } from '../src/game/saved';
import { Sim, type SimEvent } from '../src/game/sim';
import { NO_INPUT } from '../src/game/types';
import { GROUND_Y, floor } from '../src/levels/testTrack';
import { TUNING as T } from '../src/tuning';

const level: Level = {
  id: 't',
  width: 2000,
  height: 240,
  spawn: { x: 20, y: GROUND_Y },
  solids: floor([[-64, 2000]]),
  hazards: [760, 960, 1160].map((x) => ({ kind: 'box', x, y: GROUND_Y })),
  pickups: [
    { kind: 'hibiscus', x: 100, y: GROUND_Y - 14 },
    { kind: 'pao', x: 150, y: GROUND_Y - 14 },
    { kind: 'life', x: 300, y: GROUND_Y - 14 },
    { kind: 'pao', x: 400, y: GROUND_Y - 14 },
    { kind: 'hibiscus', x: 1400, y: GROUND_Y - 14 },
  ],
  checkpoints: [200, 700],
  finishX: 1500,
  parTime: 30,
  marks: {},
  scenery: [],
};

const game: GameNow = { levelId: '2-1', counts: true, oneGo: true, found: 4, past: [] };
const cost = { whole: true, lost: 0, falls: 0 };

/** Plays with no button pressed until something of that kind happens, and returns it with the rest of its step. */
function until(sim: Sim, type: SimEvent['type']): SimEvent[] {
  for (let time = 0; time < 20; time += T.step) {
    const events = sim.step(NO_INPUT, T.step);
    if (events.some((e) => e.type === type)) return events;
  }
  throw new Error(`no ${type} in twenty seconds`);
}

/** What the browser hands back: the same record by way of its text. */
const stored = (run: SavedRun): SavedRun | undefined => cleanRun(JSON.parse(JSON.stringify(run)));

describe('a game kept for later', () => {
  it('goes on from the checkpoint with what he had there', () => {
    const sim = new Sim(level, { lives: 3, score: 5000, coins: 7 });
    until(sim, 'checkpoint');
    const run = stored(runAt(game, sim, cost))!;
    expect(run).toMatchObject({ levelId: '2-1', checkpoint: 0, flowers: [0], lives: 3, coins: 8, oneGo: true, found: 4 });

    const again = new Sim(level, startOf(run));
    expect(again.player.x).toBe(200);
    expect(again.checkpoint).toBe(0);
    expect(again.score).toBe(Math.floor(sim.score));
    expect(again.lives).toBe(3);
    expect(again.coins).toBe(8);
    expect(again.hibiscus).toBe(1);
    // The clock is the one he had: no time bonus comes of opening the page again.
    expect(again.time).toBeCloseTo(sim.time);
    expect(startOf(run)).toMatchObject({ counts: true, sofar: cost });
  });

  it('pays again for what lies after the checkpoint only because it is played again', () => {
    const sim = new Sim(level);
    until(sim, 'checkpoint');
    const run = runAt(game, sim, cost);
    until(sim, 'checkpoint'); // past the life and the second pão de queijo
    const played = sim.score;

    const again = new Sim(level, startOf(stored(run)!));
    until(again, 'checkpoint');
    expect(again.score).toBe(played);
    expect(again.lives).toBe(sim.lives);
  });

  it('does not give back a life lost since, nor keep one found since', () => {
    const sim = new Sim(level, { lives: 3 });
    until(sim, 'checkpoint');
    let run = runAt(game, sim, cost);
    until(sim, 'extraLife'); // the heart: four lives in hand, three kept
    until(sim, 'hit');
    run = runAfterLoss(run, sim.lives, false);
    expect(sim.lives).toBe(3);
    expect(run).toMatchObject({ lives: 2, lost: 1, falls: 0 });
    // While he has a life, what is kept has one; with none it is a game over.
    expect(runAfterLoss(runAfterLoss(run, 2, true), 1, true)).toMatchObject({ lives: 1, lost: 3, falls: 2 });
    expect(runAfterLoss(run, 0, false).lives).toBe(0);
  });

  it('is the same game over again when he had no lives left', () => {
    const sim = new Sim(level, { lives: 1, score: 1200 });
    until(sim, 'over');
    const run = stored(runAt(game, sim, { whole: true, lost: 1, falls: 0 }))!;
    expect(run.lives).toBe(0);
    const again = new Sim(level, startOf(run));
    expect(again.step(NO_INPUT, T.step)).toEqual([{ type: 'over' }]);
    expect(again.score).toBe(Math.floor(sim.score));
    // And going on from it is what going on from the first would have been.
    expect(afterGameOver(game, again)).toEqual(afterGameOver(game, sim));
  });

  it('is a game over again in a fight too', () => {
    for (const fight of [new BossFight({ lives: 0 }), new TruckFight({ lives: 0 }), new JaguarFight({ lives: 0 }), new DiggerFight({ lives: 0, checkpoint: 1 })]) {
      expect(fight.step(NO_INPUT, T.step).map((e) => e.type)).toContain('over');
      expect(fight.sim.status).toBe('over');
    }
  });

  it('hands on the next phase, and the same one after a game over', () => {
    expect(runFrom({ levelId: '2-2', lives: 6, score: 31000, coins: 12, oneGo: true, found: 9, counts: true }, T.startLives)).toMatchObject({ levelId: '2-2', checkpoint: -1, lives: 6, score: 31000, whole: true, lost: 0 });
    const over = runFrom({ levelId: '3-1', checkpoint: 2, flowers: [0, 1], oneGo: false, found: 9, counts: true }, T.startLives)!;
    expect(over).toMatchObject({ checkpoint: 2, flowers: [0, 1], lives: T.startLives, score: 0, whole: false });
    // No clock is kept for it: the checkpoint sets one, as it does without the page being opened again.
    expect(stored(over)!.time).toBeUndefined();
    // A game begun by a shortcut in the address is never kept, and neither is a map outside the game.
    expect(runFrom({ levelId: '4-3' }, T.startLives)).toBeUndefined();
    expect(runFrom({ levelId: '2-0', counts: true }, T.startLives)).toBeUndefined();
  });

  it('keeps the scores the game made before, through a game over, the phases after it and the game won', () => {
    const past = [{ score: 52000, signed: false }, { score: 9000, signed: true }];
    const sim = new Sim(level, { lives: 1, score: 1200 });
    until(sim, 'over');
    // The game over itself is kept with the scores before it: the one in hand is not yet one of them.
    const over = stored(runAt({ ...game, past }, sim, cost))!;
    expect(over.past).toEqual(past);
    expect(startOf(over).past).toEqual(past);
    // Going on adds it, and what is kept from then on has all three, whatever phase comes next.
    const again = afterGameOver({ ...game, past: over.past }, sim);
    expect(again.past).toEqual([...past, { score: Math.floor(sim.score), signed: false }]);
    expect(stored(runFrom(again, T.startLives)!)!.past).toEqual(again.past);
    expect(stored(runWon({ ...game, levelId: '4-3', past: again.past! }, 640000, 24))!.past).toEqual(again.past);
    // A game kept before the scores were has none, and is still a game.
    const { past: _, ...old } = over;
    expect(cleanRun(JSON.parse(JSON.stringify(old)))).toEqual({ ...over, past: [] });
  });

  it('keeps what the game has dived on to, for the album', () => {
    const dived: GameNow = { ...game, sprung: ['mattress', 'hammock'] };
    const run = stored(runAt(dived, new Sim(level), cost))!;
    expect(run.sprung).toEqual(['mattress', 'hammock']);
    expect(startOf(run).sprung).toEqual(['mattress', 'hammock']);
    expect(stored(runFrom({ ...afterGameOver(dived, new Sim(level)), levelId: '2-1' }, T.startLives)!)!.sprung).toEqual(['mattress', 'hammock']);
    // A game that has dived on to nothing says nothing of it, and neither does what is not one of the three.
    expect(runAt(game, new Sim(level), cost)).not.toHaveProperty('sprung');
    expect(cleanRun({ ...run, sprung: ['trampoline', 'parasol'] })!.sprung).toEqual(['parasol']);
    expect(cleanRun({ ...run, sprung: 'all' })).not.toHaveProperty('sprung');
  });

  it('takes nothing from storage that is not a game', () => {
    const good = runAt(game, new Sim(level), cost);
    expect(stored(good)).toEqual(good);
    expect(stored(runWon({ ...game, levelId: '4-3' }, 640000, 24))).toMatchObject({ won: true, score: 640000, found: 24 });
    for (const bad of [null, 'x', [], {}, { ...good, v: 2 }, { ...good, levelId: '9-9' }, { ...good, levelId: '2-0' }, { ...good, lives: -1 }, { ...good, lives: 1000 }, { ...good, score: 1.5 }, { ...good, checkpoint: -2 }, { ...good, flowers: 'all' }, { ...good, flowers: [-1] }, { ...good, time: -3 }, { ...good, found: 99 }, { ...good, oneGo: 'yes' }, { ...good, won: true }, { ...good, past: 'all' }, { ...good, past: [5000] }, { ...good, past: [{ score: -1, signed: false }] }, { ...good, past: [{ score: 5000 }] }]) {
      expect(cleanRun(bad)).toBeUndefined();
    }
  });
});

import { describe, expect, it } from 'vitest';
import type { BossEvent } from '../src/game/boss';
import { HIGH, JAGUAR, JaguarBot, JaguarFight, LOW } from '../src/game/bossJungle';
import { trailPieceLevel } from '../src/game/trailPiece';
import { NO_INPUT, type PlayerInput } from '../src/game/types';
import { wayWindows } from '../src/game/wayBot';
import { forestStretches } from '../src/levels/forestStretches';
import { GROUND_Y } from '../src/levels/testTrack';
import { FIGHT, TUNING as T } from '../src/tuning';

const LOG = process.env.BOSS_LOG;

/** Plays the fight with what `decide` presses, for at most `seconds`. Returns what happened, with when and where. */
function play(fight: JaguarFight, decide: (f: JaguarFight) => PlayerInput, seconds: number): { events: BossEvent[]; seen: string[]; log: string[] } {
  const events: BossEvent[] = [];
  const seen: string[] = [];
  const log: string[] = [];
  for (let time = 0; time < seconds && fight.sim.status !== 'clear' && fight.sim.status !== 'over'; time += T.step) {
    for (const e of fight.step(decide(fight), T.step)) {
      events.push(e);
      seen.push(e.type === 'bossPattern' ? `${e.pattern.kind}${e.pattern.form}` : e.type);
      const p = fight.sim.player;
      if (e.type.startsWith('boss') || e.type === 'hit' || e.type === 'fall' || e.type === 'break' || (LOG === '2' && (e.type === 'jump' || e.type === 'land' || e.type === 'drop')))
        log.push(`${time.toFixed(2)} ${seen[seen.length - 1]} him ${p.x.toFixed(0)},${(GROUND_Y - p.y).toFixed(0)} her ${fight.x.toFixed(0)},${fight.up.toFixed(0)}`);
    }
  }
  return { events, seen, log };
}

const count = (events: BossEvent[], type: BossEvent['type']): number => events.filter((e) => e.type === type).length;
const patterns = (seen: string[]): string[] => seen.filter((e) => /^(attack|stretch|opening)\d$/.test(e));

describe('the jaguar boss', () => {
  it('is beaten by three dives on the helmet, without a scratch, in about a minute', () => {
    const fight = new JaguarFight();
    const bot = new JaguarBot(fight);
    const { events, seen, log } = play(fight, (f) => bot.decide(f.sim, T.step), 160);
    if (LOG) console.log(`${log.join('\n')}\nclear in ${fight.sim.time.toFixed(1)}`);
    expect(patterns(seen)).toEqual(FIGHT.rounds.flat().map((p) => `${p.kind}${p.form}`));
    expect(count(events, 'hit')).toBe(0);
    expect(count(events, 'fall')).toBe(0);
    expect(count(events, 'bossMiss')).toBe(0);
    expect(count(events, 'bossHit')).toBe(3);
    // The hard bote is up, down through a rotten bough, and up again.
    expect(count(events, 'bossCharge')).toBe(JAGUAR.bote.charges[0].length + JAGUAR.bote.charges[1].length);
    expect(count(events, 'break')).toBe(1);
    expect(fight.sim.status).toBe('clear');
    expect(fight.sim.lives).toBe(T.startLives);
    expect(fight.sim.time).toBeGreaterThan(50);
    expect(fight.sim.time).toBeLessThan(80);
  });

  it('opens with the bote along the trail, and runs down whoever stays on it', () => {
    const fight = new JaguarFight({ lives: 99 });
    const { events, seen } = play(fight, () => NO_INPUT, 12);
    expect(patterns(seen).slice(0, 2)).toEqual(['attack0', 'opening0']);
    // Out along the trail from behind, and back along it from ahead.
    expect(count(events, 'bossCharge')).toBe(2);
    expect(count(events, 'hit')).toBe(2);
    expect(fight.hp).toBe(JAGUAR.hp);
  });

  it('ends every bote behind him, and only comes down out of the trees after the river', () => {
    for (const charges of JAGUAR.bote.charges) expect(charges[charges.length - 1]!.from).toBe('ahead');
    const fight = new JaguarFight();
    const bot = new JaguarBot(fight);
    let was = fight.stage;
    const drops: string[] = [];
    const after: number[] = [];
    for (let time = 0; time < 160 && fight.sim.status === 'running'; time += T.step) {
      const events = fight.step(bot.decide(fight.sim, T.step), T.step);
      if (fight.stage === 'drop' && was !== 'drop') drops.push(was);
      // The pattern after a bote finds her behind him, on the trail.
      if (was === 'bote' && fight.stage !== 'bote') after.push(fight.x - fight.sim.player.x, fight.up);
      if (events.length < 0) break;
      was = fight.stage;
    }
    expect(drops).toEqual(['away']);
    expect(after).toHaveLength(4);
    for (const i of [0, 2]) expect(after[i]).toBeLessThan(-JAGUAR.behind);
    for (const i of [1, 3]) expect(after[i]).toBe(0);
  });

  it('plays the opening by where he is: she comes down as far ahead of a sprint as of a run, and stays there', () => {
    const landed = (sprint: boolean): { ahead: number; moved: number } => {
      const fight = new JaguarFight({ lives: 99 });
      const bot = new JaguarBot(fight);
      let ahead = 0;
      let at = 0;
      for (let time = 0; time < 40 && fight.pattern.kind !== 'stretch'; time += T.step) {
        const opening = fight.pattern.kind === 'opening' && fight.stage !== 'back';
        const input = opening ? { ...NO_INPUT, sprintHeld: sprint } : fight.stage === 'back' ? NO_INPUT : bot.decide(fight.sim, T.step);
        for (const e of fight.step(input, T.step)) {
          if (e.type !== 'bossLand' || ahead) continue;
          ahead = fight.x - fight.sim.player.x;
          at = fight.x;
        }
        // There she stays, turned to face him.
        if (ahead && fight.stage === 'back') expect([fight.x, fight.face]).toEqual([at, -1]);
        if (ahead && fight.stage !== 'back') break;
      }
      return { ahead, moved: at };
    };
    const run = landed(false);
    const sprint = landed(true);
    expect(Math.abs(run.ahead - JAGUAR.open.ahead)).toBeLessThan(3);
    expect(Math.abs(sprint.ahead - JAGUAR.open.ahead)).toBeLessThan(3);
    // Under the far end of the long low bough of a period.
    expect((run.moved - JAGUAR.open.seat) % JAGUAR.period).toBe(0);
  });

  it('gives the round on the boughs a hammock whose dived bounce goes up to the high bough', () => {
    const fight = new JaguarFight();
    const bot = new JaguarBot(fight);
    let hammock: { x: number; w: number } | undefined;
    let dived = false;
    let bounced = false;
    let top = -1;
    const { events } = play(
      fight,
      (f) => {
        const p = f.sim.player;
        hammock ??= f.round === 1 ? f.sim.solids.find((s) => s.hammock && !s.gone) : undefined;
        if (!hammock || bounced) {
          // Where the bounce puts him down.
          if (bounced && p.grounded && top < 0) top = GROUND_Y - p.y;
          return bot.decide(f.sim, T.step);
        }
        // His own way up: a jump before the hammock, and a dive into it.
        if (p.grounded) return p.x >= hammock.x - 30 ? { ...NO_INPUT, jumpPressed: true, jumpHeld: true } : NO_INPUT;
        if (p.fastFall) dived = true;
        else if (dived && p.vy < 0) bounced = true;
        return { ...NO_INPUT, jumpHeld: p.vy < 0, duckPressed: p.x >= hammock.x + 14 && !p.fastFall, duckHeld: p.x >= hammock.x + 14 };
      },
      160,
    );
    expect(hammock).toBeDefined();
    expect(top).toBe(HIGH);
    expect(count(events, 'bossHit')).toBe(3);
    expect(count(events, 'hit')).toBe(0);
  });

  it('shows the floor of every charge for at least 0.8 seconds before she can reach him', () => {
    expect(Math.min(...JAGUAR.bote.tell)).toBeGreaterThanOrEqual(0.8);
    const fight = new JaguarFight({ lives: 99 });
    const bot = new JaguarBot(fight);
    let shown = -1;
    let time = 0;
    const waits: number[] = [];
    for (; time < 160 && fight.sim.status === 'running'; time += T.step) {
      for (const e of fight.step(bot.decide(fight.sim, T.step), T.step)) {
        if (e.type === 'bossCharge') shown = time;
        if (e.type === 'bossSweep') waits.push(time - shown);
      }
    }
    expect(waits).toHaveLength(JAGUAR.bote.charges[0].length + JAGUAR.bote.charges[1].length);
    for (const w of waits) expect(w).toBeGreaterThanOrEqual(0.8 - T.step);
  });

  it('plays only the opening again when he does nothing about her on the trail', () => {
    const fight = new JaguarFight({ lives: 99 });
    const { events, seen } = play(fight, () => NO_INPUT, 30);
    expect(fight.hp).toBe(JAGUAR.hp);
    expect(count(events, 'bossMiss')).toBeGreaterThanOrEqual(2);
    expect(count(events, 'bossCast')).toBeGreaterThanOrEqual(3);
    expect(patterns(seen)).toEqual(['attack0', 'opening0']);
  });

  it('cannot be hurt outside the opening', () => {
    // Dives all the time, on everything: only the three openings count, one each.
    const fight = new JaguarFight({ lives: 999 });
    const bot = new JaguarBot(fight);
    let tick = 0;
    const { events } = play(
      fight,
      (f) => {
        const input = bot.decide(f.sim, T.step);
        const opening = f.stage === 'cast' || f.stage === 'leap' || f.stage === 'back' || f.stage === 'point' || f.stage === 'stalk';
        return opening || f.stage === 'away' ? input : { ...input, duckPressed: tick++ % 40 === 0 && !f.sim.player.grounded };
      },
      200,
    );
    expect(count(events, 'bossHit')).toBe(3);
  });

  it('goes to the low boughs in the second round, and feints in the third', () => {
    expect(JAGUAR.rounds.map((r) => r.floor)).toEqual([0, 1, 0]);
    expect(JAGUAR.rounds[2].feint).toBe(true);
    // Her helmet is out of reach of a jump from her own floor: he needs the floor above.
    expect(JAGUAR.helmet).toBeGreaterThan(T.jumpHeight);
    expect(LOW + T.jumpHeight).toBeGreaterThan(JAGUAR.helmet + 8);
    expect(HIGH + T.jumpHeight).toBeGreaterThan(LOW + JAGUAR.helmet + 8);
    // Lying flat on a bote she passes under the low boughs, and over his head on them.
    expect(JAGUAR.bote.flat).toBeLessThan(LOW);
    expect(LOW).toBeGreaterThanOrEqual(T.standHeight);
  });
});

describe('the stretches of the jaguar fight', () => {
  forestStretches().forEach((piece, i) => {
    it(`${piece.name}: every press works for at least ${JAGUAR.stretchWindow[i]} ms`, () => {
      const windows = wayWindows(trailPieceLevel(piece)).filter((w) => w.step.act !== 'up' && w.step.act !== 'run');
      if (LOG) console.log(piece.name, windows.map((w) => `${w.step.x}:${w.step.act}=${w.ms}`).join(' '));
      expect(windows.length).toBeGreaterThan(8);
      expect(Math.min(...windows.map((w) => w.ms))).toBeGreaterThanOrEqual(JAGUAR.stretchWindow[i]!);
    });
  });

  it('puts its sign on the trail', () => {
    const level = trailPieceLevel(forestStretches()[1]!);
    expect(level.scenery.map((s) => [s.name, s.y])).toEqual([['placa-corra', GROUND_Y]]);
  });

  it('the chase is lost at a run and won at a sprint', () => {
    expect(JAGUAR.chase.speed).toBeGreaterThan(T.runSpeed);
    expect(JAGUAR.chase.speed).toBeLessThan(T.sprintSpeed);
  });
});

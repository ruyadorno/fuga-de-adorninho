import { describe, expect, it } from 'vitest';
import type { BossEvent } from '../src/game/boss';
import { TRUCK, TruckBot, TruckFight } from '../src/game/bossRoad';
import { roadPieceLevel } from '../src/game/roadPiece';
import type { PlayerInput } from '../src/game/types';
import { NO_INPUT } from '../src/game/types';
import { wayWindows } from '../src/game/wayBot';
import { roadStretches } from '../src/levels/roadStretches';
import { FIGHT, ROAD, TUNING as T } from '../src/tuning';

const LOG = process.env.BOSS_LOG;

/** Jumps the gaps between the coaches at the last moment and does nothing else: no sprint, no dodging, no cap. */
function gapJumper(fight: TruckFight): PlayerInput {
  const sim = fight.sim;
  const roof = sim.roofUnder();
  if (!roof || sim.standingOn() === fight.lorry) return NO_INPUT;
  const left = roof.x + roof.w + T.bodyHalfWidth - sim.player.x;
  return left < 12 ? { ...NO_INPUT, jumpPressed: true, jumpHeld: false } : NO_INPUT;
}

/** Plays the fight with what `decide` presses, for at most `seconds`. Returns what happened, with when. */
function play(fight: TruckFight, decide: (f: TruckFight) => PlayerInput, seconds: number, until: (e: BossEvent) => boolean = () => false): { events: BossEvent[]; seen: string[]; log: string[] } {
  const events: BossEvent[] = [];
  const seen: string[] = [];
  const log: string[] = [];
  let done = false;
  for (let time = 0; time < seconds && !done && fight.sim.status !== 'clear' && fight.sim.status !== 'over'; time += T.step) {
    for (const e of fight.step(decide(fight), T.step)) {
      events.push(e);
      seen.push(e.type === 'bossPattern' ? `${e.pattern.kind}${e.pattern.form}` : e.type);
      const p = fight.sim.player;
      const on = fight.sim.standingOn();
      if (e.type.startsWith('boss') || e.type === 'hit' || e.type === 'fall' || (LOG === '2' && (e.type === 'jump' || e.type === 'land' || e.type === 'slide')))
        log.push(`${time.toFixed(2)} ${seen[seen.length - 1]} him ${p.x.toFixed(0)} on ${on ? `${on.def.kind} ${on.index}` : 'nothing'} lorry +${(fight.lorry.x - p.x).toFixed(0)}`);
      if (until(e)) done = true;
    }
  }
  return { events, seen, log };
}

const count = (events: BossEvent[], type: BossEvent['type']): number => events.filter((e) => e.type === type).length;
const patterns = (seen: string[]): string[] => seen.filter((e) => /^(attack|stretch|opening)\d$/.test(e));
const withBot = (fight: TruckFight): ((f: TruckFight) => PlayerInput) => {
  const bot = new TruckBot(fight);
  return (f) => bot.decide(f.sim, T.step);
};

/** The road is 300 coaches and the bot tries its jumps on copies of it: a whole fight takes a few seconds to play. */
const LONG = 30_000;

interface Clean {
  fight: TruckFight;
  events: BossEvent[];
  seen: string[];
  /** For each hole of a fechada: how long after it began to open he left the roof before it. */
  waits: number[];
  /** How far off the edge of each hole was when it began to open, and how wide it was when he left the roof before it. */
  rooms: number[];
  widths: number[];
  /** How far ahead of him each stretch began when it was put in the line. */
  laidAhead: number[];
  /** The nearest the lorry came while he was on a stretch. */
  nearest: number;
  /** The canopy: when its warning came, when it went over him, where in the stretch he was, and whether he was low. */
  canopy?: { warned: number; over: number; at: number; low: boolean };
}

let clean: Clean | undefined;

/** One fight played by the bot from start to end, with everything the tests below ask about noted as it goes. */
function cleanFight(): Clean {
  if (clean) return clean;
  const fight = new TruckFight();
  const decide = withBot(fight);
  const run: Clean = { fight, events: [], seen: [], waits: [], rooms: [], widths: [], laidAhead: [], nearest: Infinity };
  const holes = new Map<object, number>();
  const log: string[] = [];
  let warned = -1;
  for (let time = 0; time < 200 && fight.sim.status !== 'clear' && fight.sim.status !== 'over'; time += T.step) {
    for (const e of fight.step(decide(fight), T.step)) {
      run.events.push(e);
      run.seen.push(e.type === 'bossPattern' ? `${e.pattern.kind}${e.pattern.form}` : e.type);
      const p = fight.sim.player;
      const on = fight.sim.standingOn();
      if (e.type.startsWith('boss') || e.type === 'hit' || e.type === 'fall' || (LOG === '2' && (e.type === 'jump' || e.type === 'land' || e.type === 'slide')))
        log.push(`${time.toFixed(2)} ${run.seen[run.seen.length - 1]} him ${p.x.toFixed(0)} on ${on ? `${on.def.kind} ${on.index}` : 'nothing'} lorry +${(fight.lorry.x - p.x).toFixed(0)}`);
      if (e.type === 'bossTraffic') run.laidAhead.push(fight.sim.traffic!.vehicles[fight.stretch!.first]!.x - p.x);
      if (e.type === 'bossToll' && e.warned) warned = time;
    }
    const p = fight.sim.player;
    // Each hole of a fechada: how far off its edge was when it began to open, and how long after that he left the roof before it.
    const stood = fight.sim.standingOn();
    for (const g of fight.gaps) {
      const roof = fight.sim.traffic!.vehicles[g.index - 1]!.solids[0]!;
      if (!holes.has(g)) {
        holes.set(g, run.waits.length);
        run.waits.push(0);
        run.rooms.push(roof.x + roof.w - p.x);
        run.widths.push(0);
      }
      const n = holes.get(g)!;
      if (stood?.index === g.index - 1) {
        run.waits[n] = fight.sim.clock - g.told;
        run.widths[n] = fight.sim.traffic!.vehicles[g.index]!.solids[0]!.x - roof.x - roof.w;
      }
    }
    const x = fight.stage === 'stretch' ? fight.stretchX(p.x) : undefined;
    if (x !== undefined && x > 0) run.nearest = Math.min(run.nearest, fight.lorry.x - p.x);
    const canopy = fight.sim.hazards.find((h) => h.kind.name === 'toll');
    if (!run.canopy && canopy && x !== undefined && canopy.x + canopy.kind.w / 2 <= p.x) run.canopy = { warned, over: time, at: x, low: p.low };
  }
  if (LOG) console.log(`${log.join('\n')}\nclear in ${fight.sim.time.toFixed(1)}\nholes ${run.widths.map((w) => w.toFixed(0)).join(', ')} px wide, ${run.rooms.map((w) => w.toFixed(0)).join(', ')} px off when they open, left behind after ${run.waits.map((w) => w.toFixed(2)).join(', ')} s`);
  clean = run;
  return run;
}

describe('the lorry boss', () => {
  it('pulls over after three landings on the cap, without a life lost, in about a minute', { timeout: LONG }, () => {
    const { fight, events, seen } = cleanFight();
    expect(patterns(seen)).toEqual(FIGHT.rounds.flat().map((p) => `${p.kind}${p.form}`));
    expect(count(events, 'hit')).toBe(0);
    expect(count(events, 'fall')).toBe(0);
    expect(count(events, 'bossMiss')).toBe(0);
    expect(count(events, 'bossHit')).toBe(3);
    // Both fechadas and both stretches.
    expect(count(events, 'bossShove')).toBe(2);
    expect(count(events, 'bossTraffic')).toBe(2);
    expect(fight.sim.status).toBe('clear');
    expect(fight.sim.lives).toBe(T.startLives);
    expect(fight.sim.time).toBeGreaterThan(50);
    expect(fight.sim.time).toBeLessThan(85);
    // He ends on a coach, not in the air and not on the lorry.
    expect(fight.sim.standingOn()?.def.kind).toBe('coach');
  });

  it('opens with the fechada, which is too much for a run along the roof, and is not hurt by it', { timeout: LONG }, () => {
    const fight = new TruckFight();
    const { events, seen } = play(fight, gapJumper, 120);
    expect(fight.sim.status).toBe('over');
    expect(fight.hp).toBe(TRUCK.hp);
    expect(patterns(seen).every((p) => p === 'attack0')).toBe(true);
    expect(count(events, 'bossThrow')).toBe(0);
    expect(count(events, 'fall')).toBe(T.startLives);
  });

  it('opens each hole a roof away, wider than a run can jump, 0.8 seconds or more before he is at it even at a sprint', { timeout: LONG }, () => {
    const { waits, rooms, widths } = cleanFight();
    // One hole in the first fechada, two in the second.
    expect(waits).toHaveLength(TRUCK.shove.gaps[0] + TRUCK.shove.gaps[1]);
    expect(Math.min(...waits)).toBeGreaterThanOrEqual(0.8);
    // The holes that open as the lorry leans are a roof and more off: 0.8 seconds at a sprint. The second of a pair he has seen open from before the first.
    expect(Math.min(rooms[0]!, rooms[1]!)).toBeGreaterThanOrEqual(0.8 * T.sprintSpeed);
    for (const w of widths) expect(w).toBeCloseTo(32 + TRUCK.shove.widen, 0);
  });

  it('keeps the lorry short of the hole, so that its roofs are no way over', () => {
    const fight = new TruckFight();
    const decide = withBot(fight);
    let nearest = Infinity;
    for (let time = 0; time < 40 && fight.pattern.kind === 'attack'; time += T.step) {
      fight.step(decide(fight), T.step);
      const held = fight.held;
      if (!held) continue;
      const edge = held.solids[0]!.x + held.solids[0]!.w;
      for (const s of fight.lorry.solids) nearest = Math.min(nearest, edge - s.x - s.w);
    }
    expect(nearest).toBeGreaterThanOrEqual(0);
    expect(nearest).toBeLessThan(40);
  });

  it('plays the opening again when nobody lands on the cap, and not what came before it', { timeout: LONG }, () => {
    const fight = new TruckFight({ lives: 99 });
    const bot = new TruckBot(fight);
    // The bot plays the fechada. After it, a player who only jumps the gaps and slides under what is thrown at his head.
    let opened = false;
    const { events, seen } = play(
      fight,
      (f) => {
        opened ||= f.pattern.kind === 'opening';
        if (!opened) return bot.decide(f.sim, T.step);
        const spanner = f.sim.hazards.some((h) => h.kind.name === 'thrown-spanner' && h.data.live && h.x > f.sim.player.x - 20 && h.x < f.sim.player.x + 70);
        const tyre = f.sim.hazards.some((h) => h.kind.name === 'thrown-tyre' && h.data.live && h.x > f.sim.player.x && h.x < f.sim.player.x + 26);
        const gap = gapJumper(f);
        return { ...gap, jumpPressed: gap.jumpPressed || (tyre && f.sim.player.grounded), duckHeld: spanner && !tyre };
      },
      70,
    );
    expect(count(events, 'bossBrake')).toBeGreaterThan(1);
    expect(count(events, 'bossMiss')).toBeGreaterThan(1);
    expect(patterns(seen)).toEqual(['attack0', 'opening0']);
    expect(fight.round).toBe(0);
  });

  it('only ever throws what reaches him on a roof, never at a gap', { timeout: LONG }, () => {
    const fight = new TruckFight({ lives: 99 });
    const decide = withBot(fight);
    let worst = Infinity;
    for (let t = 0; t < 40 && fight.sim.status === 'running'; t += T.step) {
      fight.step(decide(fight), T.step);
      const p = fight.sim.player;
      for (const h of fight.sim.hazards) {
        if (!h.data.live || !h.kind.name.startsWith('thrown-') || Math.abs(h.x + h.kind.w / 2 - p.x) > 1.5) continue;
        // Level with him: how much roof is there before and after this spot?
        const roof = fight.sim.surfaceBelow(p.x, p.y);
        expect(roof).toBeDefined();
        worst = Math.min(worst, p.x - roof!.x, roof!.x + roof!.w - p.x);
      }
    }
    expect(worst).toBeGreaterThan(20);
  });

  it('starts the round again after a fall, and keeps what it has lost', { timeout: LONG }, () => {
    const fight = new TruckFight({ lives: 9 });
    const decide = withBot(fight);
    // The bot plays until the first hit and into the stretch of the second round, then nobody plays until he has fallen and is back.
    play(fight, decide, 80, (e) => e.type === 'bossTraffic');
    expect(fight.hp).toBe(TRUCK.hp - 1);
    expect(fight.stretch).toBeDefined();
    const { seen } = play(fight, () => NO_INPUT, 20, (e) => e.type === 'respawn');
    expect(seen).toContain('respawn');
    expect(fight.hp).toBe(TRUCK.hp - 1);
    expect(fight.round).toBe(1);
    expect(fight.stage).toBe('intro');
    // Every coach is back in the line, and the lorry is ahead of him again, in the view.
    expect(fight.stretch).toBeUndefined();
    expect(fight.sim.traffic!.vehicles.filter((v) => v.driven)).toEqual([fight.lorry]);
    const ahead = fight.lorry.x - fight.sim.player.x;
    expect(ahead).toBeGreaterThan(40);
    expect(ahead).toBeLessThan(160);
    // And the round is the stretch again, which the bot now crosses.
    const again = play(fight, decide, 40, (e) => e.type === 'bossHit');
    expect(patterns(again.seen)).toEqual(['stretch0', 'opening1']);
    expect(count(again.events, 'fall')).toBe(0);
    expect(fight.hp).toBe(TRUCK.hp - 2);
  });

  it('keeps out of sight while he crosses a stretch, and puts the stretch where he cannot see it yet', { timeout: LONG }, () => {
    const { laidAhead, nearest } = cleanFight();
    const view = 240 - TRUCK.cameraLead;
    expect(laidAhead).toHaveLength(2);
    expect(Math.min(...laidAhead)).toBeGreaterThan(view);
    // From the first vehicle of the stretch to its last, the lorry is not in the picture.
    expect(nearest).toBeGreaterThan(view);
  });

  it('has two stretches written with the way through them, every press at or above the limit', () => {
    const pieces = roadStretches().map((s) => s.piece);
    expect(pieces.map((p) => p.name)).toEqual(['transito', 'pedagio']);
    for (const piece of pieces) {
      const presses = wayWindows(roadPieceLevel(piece)).filter((w) => w.step.act !== 'up' && w.step.act !== 'run');
      const shortest = Math.min(...presses.map((w) => w.ms));
      if (LOG) console.log(`${piece.name}: ${piece.length} px, ${presses.length} presses, shortest ${shortest} ms`);
      expect(presses.length).toBeGreaterThanOrEqual(6);
      expect(shortest).toBeGreaterThanOrEqual(TRUCK.stretchWindow);
      // Ordinary traffic, all in the coaches' lane, and nothing on it.
      expect(piece.vehicles.every((v) => v.kind !== 'boss-truck' && v.kind !== 'motoboy')).toBe(true);
    }
    // Only the plaza has a canopy, and it comes with the footbridge's warning.
    expect(pieces[0]!.toll).toBeUndefined();
    expect(pieces[1]!.toll).toBeDefined();
    expect(ROAD.landWarning).toBeGreaterThanOrEqual(0.8);
  });

  it('brings the canopy over him where the stretch was written for it, and a slide fits under it', { timeout: LONG }, () => {
    const { canopy, events } = cleanFight();
    expect(canopy).toBeDefined();
    expect(canopy!.over - canopy!.warned).toBeGreaterThan(ROAD.landWarning - 0.1);
    expect(Math.abs(canopy!.at - roadStretches()[1]!.piece.toll!.x)).toBeLessThan(12);
    expect(canopy!.low).toBe(true);
    expect(count(events, 'hit')).toBe(0);
  });
});

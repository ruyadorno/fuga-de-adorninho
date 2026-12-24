import { TILE } from '../config';
import { JUNGLE, ROAD, TUNING, type Tuning } from '../tuning';
import { type Hazard, type HazardContext, createHazard } from './hazards';
import { type HazardDef, type Level, type PickupDef, countPickups } from './level';
import { type PlayerEvent, type PlayerState, bodyRect, createPlayer, hurt, stepPlayer } from './player';
import { Traffic, type Vehicle, laneRoad } from './traffic';
import { type PlayerInput, type Solid, overlaps } from './types';
import { type Vine, type VineDef, createVine, stepSwing, takeVine } from './vine';

export type SimStatus = 'running' | 'falling' | 'clear' | 'over';

export type SimEvent =
  | { type: PlayerEvent }
  | { type: 'hit'; lives: number; /** The kind of thing that hurt him, by its name. */ by: string }
  | { type: 'fall'; lives: number }
  | { type: 'respawn'; x: number }
  | { type: 'pickup'; kind: PickupDef['kind']; x: number; y: number; found: number; total: number }
  | { type: 'extraLife'; lives: number }
  | { type: 'checkpoint'; index: number }
  | { type: 'clear' }
  | { type: 'over' };

export interface Pickup {
  def: PickupDef;
  /** Where its centre is now. Only the ones riding on a vehicle ever move. */
  x: number;
  y: number;
  /** The lane of the vehicle it rides on, for what is drawn in front of it. */
  lane: number;
  taken: boolean;
  /** The checkpoint that was current when it was taken, to give hibiscus back after a fall. */
  takenAt: number;
  /** True once it has paid its points: a hibiscus given back by a fall is worth finding again, and pays once. */
  paid?: boolean;
}

export interface PhaseResult {
  score: number;
  time: number;
  timeBonus: number;
  /** Lives left when the phase ended. */
  lives: number;
  lifeBonus: number;
  total: number;
  hibiscus: number;
  hibiscusTotal: number;
  allHibiscus: boolean;
}

/** Where a phase picks up from. Everything left out means a fresh start. */
export interface SimStart {
  lives?: number;
  score?: number;
  coins?: number;
  /** Start at this checkpoint of the level instead of its beginning: a game continued after a game over. */
  checkpoint?: number;
  /** Which pickups (by their place in the level's list) were hibiscus already found before that checkpoint. */
  flowers?: readonly number[];
  /** The seconds of the phase already played, when it is picked up again where the browser kept it. Left out, the checkpoint decides. */
  time?: number;
}

/**
 * The bonus for lives left at the end of a phase. Each life is worth more than the one
 * before it: five lives pay fifteen times what one does. The ones beyond `lifeBonusMost` pay
 * nothing more, so that lives piling up from phase to phase do not drown every other score.
 */
export function lifeBonus(lives: number, t: Tuning = TUNING): number {
  const n = Math.max(0, Math.min(lives, t.lifeBonusMost));
  return (t.scoreLifeBonus * n * (n + 1)) / 2;
}

/**
 * One phase being played: Adorninho, the obstacles, the pickups, lives and score.
 * Pure logic with no Phaser, so tests (and a bot) can run a whole phase.
 */
export class Sim {
  readonly level: Level;
  readonly t: Tuning;
  player: PlayerState;
  hazards: Hazard[];
  pickups: Pickup[];
  solids: Solid[];
  status: SimStatus = 'running';
  lives: number;
  score: number;
  coins: number;
  time = 0;
  checkpoint = -1;
  hibiscus = 0;
  readonly hibiscusTotal: number;
  /** The road of Scenario 2, when the phase is one. */
  traffic?: Traffic;
  /**
   * The phase's own clock. On the road it is the moment of the traffic, and goes back with
   * him after a fall. Elsewhere it only runs on: vines and caimans count from it.
   */
  clock = 0;
  /** The vines of the forest, when the phase has any. */
  vines: Vine[] = [];
  /** True when some solids of the phase change as it is played: a bough that breaks, a caiman that sinks. */
  private alive = false;
  /** The left edge of the view on the road, which the rules need: out of it on the left is a life lost. */
  viewX = 0;
  private fallTimer = 0;
  private farthest: number;
  private extraLifeGiven = false;

  constructor(level: Level, start: SimStart = {}, t: Tuning = TUNING) {
    this.level = level;
    this.t = t;
    this.lives = start.lives ?? t.startLives;
    this.score = start.score ?? 0;
    this.coins = start.coins ?? 0;
    this.player = createPlayer(level.spawn.x, level.spawn.y, t);
    this.farthest = level.spawn.x;
    this.hazards = level.hazards.map(createHazard);
    this.pickups = level.pickups.map((def) => ({ def, x: def.x, y: def.y, lane: 0, taken: false, takenAt: -1 }));
    this.hibiscusTotal = countPickups(level, 'hibiscus');
    // Obstacles with a flat top are also something to stand on. A solid that changes as the
    // phase is played is this phase's own copy, so that another game of the level finds it whole.
    this.solids = level.solids.map((s) => (s.rotten || s.sinks ? { ...s } : s));
    this.alive = this.solids.some((s) => s.rotten || s.sinks);
    this.vines = (level.vines ?? []).map(createVine);
    for (const h of this.hazards) {
      if (h.kind.top !== undefined && !h.kind.update) {
        this.solids.push({ x: h.x, y: h.y - h.kind.top, w: h.kind.w, h: h.kind.top, oneWay: true });
      }
    }
    if (level.traffic) {
      this.traffic = new Traffic(level.traffic);
      this.solids = this.traffic.solids;
      this.putOnRoad(-1);
      this.farthest = this.player.x;
    }
    if (start.checkpoint !== undefined && start.checkpoint >= 0) this.startAt(start.checkpoint, start.flowers ?? []);
    if (start.time !== undefined) this.time = start.time;
  }

  /** Picks the phase up at a checkpoint: the road behind it is done with, the road ahead is untouched. */
  private startAt(checkpoint: number, flowers: readonly number[]): void {
    const level = this.level;
    if (this.traffic) {
      this.checkpoint = Math.min(checkpoint, this.traffic.def.checkpoints.length - 1);
      if (this.checkpoint < 0) return;
      this.putOnRoad(this.checkpoint);
      this.player.invulnerable = this.t.respawnInvulnerable;
      this.farthest = this.player.x;
      this.time = this.clock;
      for (const i of flowers) {
        const pk = this.pickups[i];
        if (!pk || pk.taken || pk.def.kind !== 'hibiscus') continue;
        pk.taken = true;
        this.hibiscus++;
      }
      this.extraLifeGiven = this.hibiscusTotal > 0 && this.hibiscus === this.hibiscusTotal;
      return;
    }
    this.checkpoint = Math.min(checkpoint, level.checkpoints.length - 1);
    if (this.checkpoint < 0) return;
    const at = this.respawnPoint();
    this.player = createPlayer(at.x, at.y, this.t);
    this.player.invulnerable = this.t.respawnInvulnerable;
    this.farthest = at.x;
    // The clock starts where a run on par would be by now, so the time bonus is only for the road ahead.
    this.time = (level.parTime * (at.x - level.spawn.x)) / Math.max(1, level.finishX - level.spawn.x);
    for (const i of flowers) {
      const pk = this.pickups[i];
      if (!pk || pk.taken || pk.def.kind !== 'hibiscus' || pk.def.x > at.x) continue;
      pk.taken = true;
      this.hibiscus++;
    }
    this.extraLifeGiven = this.hibiscusTotal > 0 && this.hibiscus === this.hibiscusTotal;
  }

  /** The hibiscus that stay found if the phase is picked up again from the last checkpoint. */
  flowersKept(): number[] {
    const kept: number[] = [];
    if (this.traffic) {
      this.pickups.forEach((pk, i) => {
        if (pk.taken && pk.def.kind === 'hibiscus' && pk.takenAt < this.checkpoint) kept.push(i);
      });
      return kept;
    }
    const at = this.respawnPoint();
    this.pickups.forEach((pk, i) => {
      if (pk.taken && pk.def.kind === 'hibiscus' && this.checkpoint >= 0 && pk.def.x <= at.x) kept.push(i);
    });
    return kept;
  }

  /**
   * Stands him on the vehicle of a checkpoint (or on the first one, for -1) at the moment
   * that checkpoint keeps, with the traffic put back to that moment.
   */
  private putOnRoad(checkpoint: number): void {
    const traffic = this.traffic!;
    const cp = checkpoint >= 0 ? traffic.def.checkpoints[checkpoint] : undefined;
    this.clock = cp?.at ?? 0;
    traffic.rewind(this.clock);
    const v = traffic.vehicles[cp?.vehicle ?? traffic.def.start]!;
    const roof = v.solids[0]!;
    this.player = createPlayer(roof.x + Math.min(10, roof.w / 2), roof.y, this.t);
    this.player.carry = v.v;
    this.player.lane = v.def.lane;
    this.viewX = this.player.x - this.roadLead();
    this.ridePickups();
  }

  /** How far from the left edge of the view he sits on this road. */
  roadLead(): number {
    return this.traffic?.def.lead ?? ROAD.cameraLead;
  }

  /** Moves the pickups that ride on vehicles along with them. */
  private ridePickups(): void {
    const traffic = this.traffic;
    if (!traffic) return;
    for (const pk of this.pickups) {
      if (pk.def.on === undefined) continue;
      const v = traffic.vehicles[pk.def.on]!;
      pk.x = v.x + pk.def.x;
      pk.lane = v.def.lane;
    }
  }

  /**
   * After the phase has ended on the road: the traffic rolls on, and if he has won he
   * rides the last roof standing still on it.
   */
  coast(dt: number): void {
    const traffic = this.traffic;
    if (!traffic) return;
    this.clock += dt;
    traffic.set(this.clock);
    this.ridePickups();
    // A road with no last roof (a boss) ends wherever he is standing.
    const ride = this.status === 'clear' ? (traffic.vehicles[traffic.def.finish]?.v ?? this.player.carry) : traffic.def.pace;
    if (this.status === 'clear') this.player.x += ride * dt;
    this.viewX += ride * dt;
  }

  /** The roof he stands on, if he stands on one. */
  roofUnder(): Solid | undefined {
    const p = this.player;
    if (!this.traffic || !p.grounded) return undefined;
    for (const s of this.solids) {
      if (Math.abs(s.y - p.y) < 0.01 && p.x + this.t.bodyHalfWidth > s.x && p.x - this.t.bodyHalfWidth < s.x + s.w) return s;
    }
    return undefined;
  }

  /** The vehicle whose roof he stands on, if he stands on one. */
  standingOn(): Vehicle | undefined {
    const roof = this.roofUnder();
    return roof && this.traffic!.ownerOf(roof);
  }

  /** The top of the highest thing at or under a point: where a fall from there would end. */
  surfaceBelow(x: number, y: number): Solid | undefined {
    let best: Solid | undefined;
    for (const s of this.solids) {
      if (x >= s.x && x <= s.x + s.w && s.y >= y - 0.5 && (!best || s.y < best.y)) best = s;
    }
    return best;
  }

  /** A copy that can be played ahead without the original noticing: how the bot tries a jump before making it. */
  fork(): Sim {
    const copy = Object.create(Sim.prototype) as Sim;
    Object.assign(copy, this);
    copy.player = { ...this.player };
    copy.pickups = this.pickups.map((pk) => ({ ...pk }));
    copy.hazards = this.hazards.map((h) => ({ ...h, data: { ...h.data } }));
    if (this.alive) copy.solids = this.solids.map((s) => (s.rotten || s.sinks ? { ...s } : s));
    if (this.vines.length) copy.vines = this.vines.map((v) => ({ ...v }));
    if (this.traffic) {
      copy.traffic = this.traffic.fork();
      copy.solids = copy.traffic.solids;
    }
    return copy;
  }

  /** For a planner laying a phase out as it is played: one more thing to stand on. */
  addSolid(s: Solid): void {
    this.solids.push(s);
    if (s.rotten || s.sinks) this.alive = true;
  }

  /** For a planner: one more vine, and one more obstacle. */
  addVine(def: VineDef): void {
    this.vines.push(createVine(def));
  }

  /**
   * In the final fight a fall is paid for in another way (the fight goes back to its last
   * checkpoint and gives him his lives back), so it never ends the game.
   */
  fallSpares = false;

  /** Puts one more obstacle in the phase. `onFall` is for the ones a fight handles by itself (see `Hazard`). */
  addHazard(def: HazardDef, onFall?: Hazard['onFall']): Hazard {
    const h = createHazard(def);
    h.onFall = onFall;
    this.hazards.push(h);
    return h;
  }

  /** Advances the phase by dt seconds. */
  step(input: PlayerInput, dt: number): SimEvent[] {
    const events: SimEvent[] = [];
    if (this.status === 'clear' || this.status === 'over') return events;

    if (this.status === 'falling') {
      this.fallTimer -= dt;
      if (this.traffic) {
        // The traffic goes on without him while the road sweeps him back.
        this.clock += dt;
        this.traffic.set(this.clock);
        this.ridePickups();
        this.player.x -= ROAD.sweptBack * dt;
        this.viewX += this.traffic.def.pace * dt;
      } else {
        this.player.y += this.player.vy * dt;
      }
      if (this.fallTimer <= 0) this.respawn(events);
      return events;
    }

    this.time += dt;
    const p = this.player;
    this.clock += dt;
    if (this.traffic) {
      this.traffic.set(this.clock);
      this.ridePickups();
    }
    if (this.alive) this.stepSolids();
    const vine = this.vines[p.vine];
    if (vine) {
      for (const e of stepSwing(p, input, dt, vine, this.clock, this.t)) events.push({ type: e });
    } else {
      for (const e of stepPlayer(p, input, dt, this.solids, this.t)) events.push({ type: e });
      if (this.vines.length && takeVine(p, this.vines, this.clock)) events.push({ type: 'grab' });
    }
    const lost = this.traffic ? this.roadStep(dt, events) : p.y > this.level.height + 24;

    // distance score
    if (p.x > this.farthest) {
      // A fight has no end to run to, so its ground pays nothing: it would pay more the longer it lasts.
      const before = Math.floor(this.farthest / TILE);
      const after = Math.floor(p.x / TILE);
      if (!this.level.fight) this.score += (after - before) * this.t.scorePerTile;
      this.farthest = p.x;
    }

    // checkpoints
    const cps = this.traffic ? [] : this.level.checkpoints;
    while (this.checkpoint + 1 < cps.length && p.x >= cps[this.checkpoint + 1]!) {
      this.checkpoint++;
      events.push({ type: 'checkpoint', index: this.checkpoint });
    }

    // obstacles
    const body = bodyRect(p, this.t);
    const ctx: HazardContext = this.traffic ? { playerX: p.x, playerSpeed: p.vx, traffic: this.traffic, clock: this.clock, lane: p.lane } : { playerX: p.x, playerSpeed: p.vx };
    for (const h of this.hazards) {
      if (!h.awake) {
        // On the road everything is awake: where a thing is depends on the clock alone.
        if (!this.traffic && h.x - p.x > this.t.wakeDistance) continue;
        h.awake = true;
      }
      h.age += dt;
      h.kind.update?.(h, dt, ctx);
      if (h.spent || p.invulnerable > 0) continue;
      for (const box of h.kind.hurt(h)) {
        if (overlaps(body, box)) {
          h.spent = true;
          this.lives--;
          hurt(p, this.t);
          events.push({ type: 'hit', lives: this.lives, by: h.kind.name });
          break;
        }
      }
    }

    // pickups
    const r = this.t.pickupRadius;
    for (const pk of this.pickups) {
      if (pk.taken) continue;
      const d = pk.def;
      if (pk.x + r < body.x || pk.x - r > body.x + body.w) continue;
      if (pk.y + r < body.y || pk.y - r > body.y + body.h) continue;
      pk.taken = true;
      pk.takenAt = this.checkpoint;
      if (d.kind === 'pao') {
        this.coins++;
        this.score += this.t.scorePao;
        events.push({ type: 'pickup', kind: 'pao', x: pk.x, y: pk.y, found: this.coins, total: 0 });
      } else if (d.kind === 'life') {
        this.lives++;
        this.score += this.t.scoreLife;
        events.push({ type: 'pickup', kind: 'life', x: pk.x, y: pk.y, found: this.lives, total: 0 });
        events.push({ type: 'extraLife', lives: this.lives });
      } else {
        this.hibiscus++;
        if (!pk.paid) this.score += this.t.scoreHibiscus;
        pk.paid = true;
        events.push({ type: 'pickup', kind: 'hibiscus', x: pk.x, y: pk.y, found: this.hibiscus, total: this.hibiscusTotal });
        if (this.hibiscus === this.hibiscusTotal && !this.extraLifeGiven) {
          this.extraLifeGiven = true;
          this.lives++;
          events.push({ type: 'extraLife', lives: this.lives });
        }
      }
    }

    // out of lives, out of the world, or out the door
    if (this.lives <= 0) {
      this.status = 'over';
      events.push({ type: 'over' });
    } else if (lost) {
      this.lives--;
      events.push({ type: 'fall', lives: this.lives });
      if (this.lives <= 0 && !this.fallSpares) {
        this.status = 'over';
        events.push({ type: 'over' });
      } else {
        this.status = 'falling';
        this.fallTimer = this.t.fallDelay;
      }
    } else if (this.traffic ? this.standingOn()?.index === this.traffic.def.finish : p.x >= this.level.finishX && p.grounded) {
      this.status = 'clear';
      events.push({ type: 'clear' });
    }
    return events;
  }

  /**
   * The rules of the road, after he has moved: what he stands on, the checkpoints, the
   * view keeping its pace. Says whether he is lost: down on the road, or left behind.
   */
  private roadStep(dt: number, events: SimEvent[]): boolean {
    const traffic = this.traffic!;
    const p = this.player;
    const def = traffic.def;
    const on = this.standingOn();
    if (on) {
      traffic.touch(on);
      for (let i = def.checkpoints.length - 1; i > this.checkpoint; i--) {
        if (def.checkpoints[i]!.vehicle !== on.index) continue;
        this.checkpoint = i;
        events.push({ type: 'checkpoint', index: i });
        break;
      }
    } else if (!p.grounded && p.vy > 0) {
      // Coming down, he is already in the lane of the roof under him: that is what hides him, or does not.
      const under = this.surfaceBelow(p.x, p.y);
      if (under) p.lane = under.lane ?? 0;
    }
    this.viewX = Math.max(this.viewX + def.pace * dt, p.x - this.roadLead());
    if (p.y >= laneRoad(def.road, p.lane) - 0.5) {
      p.y = laneRoad(def.road, p.lane);
      p.vy = 0;
      p.stun = this.t.fallDelay;
      return true;
    }
    return p.x + this.t.bodyHalfWidth < this.viewX;
  }

  /** A caiman goes under a moment after he lands on it, and comes back up a little later. */
  private stepSolids(): void {
    const p = this.player;
    for (const s of this.solids) {
      if (!s.sinks) continue;
      if (s.since === undefined) {
        const on = p.grounded && Math.abs(p.y - s.y) < 0.01 && p.x + this.t.bodyHalfWidth > s.x && p.x - this.t.bodyHalfWidth < s.x + s.w;
        if (on) s.since = this.clock;
        continue;
      }
      const age = this.clock - s.since;
      s.gone = age >= JUNGLE.caimanHold && age < JUNGLE.caimanHold + JUNGLE.caimanUnder;
      if (age >= JUNGLE.caimanHold + JUNGLE.caimanUnder) s.since = undefined;
    }
  }

  /** Holds a gate open from now on. The scene calls this when he steps into the lift. */
  openGate(h: Hazard): void {
    h.spent = true;
  }

  /** Where a fall puts Adorninho back: the last checkpoint passed, or the start. */
  respawnPoint(): { x: number; y: number } {
    if (this.traffic) {
      const then = this.fork();
      then.putOnRoad(this.checkpoint);
      return { x: then.player.x, y: then.player.y };
    }
    if (this.checkpoint < 0) return { ...this.level.spawn };
    const x = this.level.checkpoints[this.checkpoint]!;
    return { x, y: this.groundAt(x) ?? this.level.spawn.y };
  }

  /** The highest standing surface under x, if any. */
  groundAt(x: number): number | undefined {
    let y: number | undefined;
    for (const s of this.level.solids) {
      if (x >= s.x && x <= s.x + s.w && (y === undefined || s.y < y)) y = s.y;
    }
    return y;
  }

  result(): PhaseResult {
    const timeBonus = Math.max(0, Math.ceil(this.level.parTime - this.time)) * this.t.scoreTimeBonusPerSecond;
    const lives = lifeBonus(this.lives, this.t);
    return {
      score: this.score,
      time: this.time,
      timeBonus,
      lives: this.lives,
      lifeBonus: lives,
      total: this.score + timeBonus + lives,
      hibiscus: this.hibiscus,
      hibiscusTotal: this.hibiscusTotal,
      allHibiscus: this.hibiscusTotal > 0 && this.hibiscus === this.hibiscusTotal,
    };
  }

  private respawn(events: SimEvent[]): void {
    if (this.traffic) {
      this.putOnRoad(this.checkpoint);
      this.player.invulnerable = this.t.respawnInvulnerable;
      // The clock went back, and what lives on the road goes by the clock: all of it starts over.
      this.hazards = this.level.hazards.map(createHazard);
      // Flowers picked since the checkpoint go back. Flowers picked before it stay picked.
      for (const pk of this.pickups) {
        if (pk.taken && pk.def.kind === 'hibiscus' && pk.takenAt >= this.checkpoint) {
          pk.taken = false;
          this.hibiscus--;
        }
      }
      this.status = 'running';
      events.push({ type: 'respawn', x: this.player.x });
      return;
    }
    const at = this.respawnPoint();
    this.player = createPlayer(at.x, at.y, this.t);
    this.player.invulnerable = this.t.respawnInvulnerable;
    // Flowers picked since the checkpoint go back. Flowers picked before it stay picked.
    for (const pk of this.pickups) {
      if (pk.taken && pk.def.kind === 'hibiscus' && pk.takenAt >= this.checkpoint && pk.def.x > at.x) {
        pk.taken = false;
        this.hibiscus--;
      }
    }
    // Obstacles ahead of the checkpoint start over, and so do the boughs, the caimans and the vines.
    // What a fight moves by hand stays the same object, and what it has thrown is gone.
    this.hazards = this.hazards.filter((h) => h.onFall !== 'drop').map((h) => (h.onFall !== 'keep' && h.def.x + h.kind.w >= at.x ? createHazard(h.def) : h));
    for (const s of this.solids) {
      if ((s.rotten || s.sinks) && s.x + s.w >= at.x) {
        s.gone = false;
        s.since = undefined;
      }
    }
    this.vines = this.vines.map((v) => (v.def.x >= at.x ? createVine(v.def) : v));
    this.status = 'running';
    events.push({ type: 'respawn', x: at.x });
  }
}

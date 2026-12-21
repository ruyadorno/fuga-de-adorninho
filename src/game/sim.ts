import { TILE } from '../config';
import { TUNING, type Tuning } from '../tuning';
import { type Hazard, createHazard } from './hazards';
import { type Level, type PickupDef, countPickups } from './level';
import { type PlayerEvent, type PlayerState, bodyRect, createPlayer, hurt, stepPlayer } from './player';
import { type PlayerInput, type Solid, overlaps } from './types';

export type SimStatus = 'running' | 'falling' | 'clear' | 'over';

export type SimEvent =
  | { type: PlayerEvent }
  | { type: 'hit'; lives: number }
  | { type: 'fall'; lives: number }
  | { type: 'respawn'; x: number }
  | { type: 'pickup'; kind: PickupDef['kind']; x: number; y: number; found: number; total: number }
  | { type: 'extraLife'; lives: number }
  | { type: 'checkpoint'; index: number }
  | { type: 'clear' }
  | { type: 'over' };

export interface Pickup {
  def: PickupDef;
  taken: boolean;
  /** The checkpoint that was current when it was taken, to give hibiscus back after a fall. */
  takenAt: number;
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
}

/**
 * The bonus for lives left at the end of a phase. Each life is worth more than the one
 * before it: five lives pay fifteen times what one does.
 */
export function lifeBonus(lives: number, t: Tuning = TUNING): number {
  const n = Math.max(0, lives);
  return (t.scoreLifeBonus * n * (n + 1)) / 2;
}

const WAKE_DISTANCE = 15 * TILE; // obstacles start moving one view width ahead
const PICKUP_RADIUS = 9;
const FALL_DELAY = 0.9; // seconds between falling out of the world and standing at the checkpoint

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
    this.pickups = level.pickups.map((def) => ({ def, taken: false, takenAt: -1 }));
    this.hibiscusTotal = countPickups(level, 'hibiscus');
    // Obstacles with a flat top are also something to stand on.
    this.solids = [...level.solids];
    for (const h of this.hazards) {
      if (h.kind.top !== undefined && !h.kind.update) {
        this.solids.push({ x: h.x, y: h.y - h.kind.top, w: h.kind.w, h: h.kind.top, oneWay: true });
      }
    }
    if (start.checkpoint !== undefined && start.checkpoint >= 0) this.startAt(start.checkpoint, start.flowers ?? []);
  }

  /** Picks the phase up at a checkpoint: the road behind it is done with, the road ahead is untouched. */
  private startAt(checkpoint: number, flowers: readonly number[]): void {
    const level = this.level;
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
    const at = this.respawnPoint();
    const kept: number[] = [];
    this.pickups.forEach((pk, i) => {
      if (pk.taken && pk.def.kind === 'hibiscus' && this.checkpoint >= 0 && pk.def.x <= at.x) kept.push(i);
    });
    return kept;
  }

  /** Advances the phase by dt seconds. */
  step(input: PlayerInput, dt: number): SimEvent[] {
    const events: SimEvent[] = [];
    if (this.status === 'clear' || this.status === 'over') return events;

    if (this.status === 'falling') {
      this.fallTimer -= dt;
      this.player.y += this.player.vy * dt;
      if (this.fallTimer <= 0) this.respawn(events);
      return events;
    }

    this.time += dt;
    const p = this.player;
    for (const e of stepPlayer(p, input, dt, this.solids, this.t)) events.push({ type: e });

    // distance score
    if (p.x > this.farthest) {
      const before = Math.floor(this.farthest / TILE);
      const after = Math.floor(p.x / TILE);
      this.score += (after - before) * this.t.scorePerTile;
      this.farthest = p.x;
    }

    // checkpoints
    const cps = this.level.checkpoints;
    while (this.checkpoint + 1 < cps.length && p.x >= cps[this.checkpoint + 1]!) {
      this.checkpoint++;
      events.push({ type: 'checkpoint', index: this.checkpoint });
    }

    // obstacles
    const body = bodyRect(p, this.t);
    const ctx = { playerX: p.x, playerSpeed: p.vx };
    for (const h of this.hazards) {
      if (!h.awake) {
        if (h.x - p.x > WAKE_DISTANCE) continue;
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
          events.push({ type: 'hit', lives: this.lives });
          break;
        }
      }
    }

    // pickups
    for (const pk of this.pickups) {
      if (pk.taken) continue;
      const d = pk.def;
      if (d.x + PICKUP_RADIUS < body.x || d.x - PICKUP_RADIUS > body.x + body.w) continue;
      if (d.y + PICKUP_RADIUS < body.y || d.y - PICKUP_RADIUS > body.y + body.h) continue;
      pk.taken = true;
      pk.takenAt = this.checkpoint;
      if (d.kind === 'pao') {
        this.coins++;
        this.score += this.t.scorePao;
        events.push({ type: 'pickup', kind: 'pao', x: d.x, y: d.y, found: this.coins, total: 0 });
      } else if (d.kind === 'life') {
        this.lives++;
        this.score += this.t.scoreLife;
        events.push({ type: 'pickup', kind: 'life', x: d.x, y: d.y, found: this.lives, total: 0 });
        events.push({ type: 'extraLife', lives: this.lives });
      } else {
        this.hibiscus++;
        this.score += this.t.scoreHibiscus;
        events.push({ type: 'pickup', kind: 'hibiscus', x: d.x, y: d.y, found: this.hibiscus, total: this.hibiscusTotal });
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
    } else if (p.y > this.level.height + 24) {
      this.lives--;
      events.push({ type: 'fall', lives: this.lives });
      if (this.lives <= 0) {
        this.status = 'over';
        events.push({ type: 'over' });
      } else {
        this.status = 'falling';
        this.fallTimer = FALL_DELAY;
      }
    } else if (p.x >= this.level.finishX && p.grounded) {
      this.status = 'clear';
      events.push({ type: 'clear' });
    }
    return events;
  }

  /** Holds a gate open from now on. The scene calls this when he steps into the lift. */
  openGate(h: Hazard): void {
    h.spent = true;
  }

  /** Where a fall puts Adorninho back: the last checkpoint passed, or the start. */
  respawnPoint(): { x: number; y: number } {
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
    // Obstacles ahead of the checkpoint start over.
    this.hazards = this.hazards.map((h) => (h.def.x + h.kind.w >= at.x ? createHazard(h.def) : h));
    this.status = 'running';
    events.push({ type: 'respawn', x: at.x });
  }
}

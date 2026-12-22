import { BOSS, TUNING, type Tuning, derived } from '../tuning';
import { type Hazard, type HazardKind, createHazard, groundBox, registerHazard } from './hazards';
import type { Level } from './level';
import { bodyRect } from './player';
import { Sim, type SimEvent, type SimStart } from './sim';
import type { PlayerInput } from './types';

/**
 * The helicopter boss of Scenario 1. The boss flies ahead and throws office supplies:
 * staplers skid along the ground (jump), folders fly at head height (duck). Then the
 * helicopter lowers a grabbing claw, which sticks in the ground for a moment. Landing
 * on the stuck claw's flat top is the opening. Three openings bring the helicopter down.
 */
export { BOSS };

const SIZE = { stapler: [14, 9], folder: [16, 46], claw: [32, 30] } as const;

function thrown(name: 'stapler' | 'folder', hurt: HazardKind['hurt']): void {
  registerHazard({
    name,
    answer: name === 'stapler' ? 'jump' : 'duck',
    w: SIZE[name][0],
    h: SIZE[name][1],
    init: (h) => {
      h.data.speed = BOSS.throwSpeed;
      h.data.lift = 1; // 1 at the helicopter, 0 once it is down in its lane
    },
    update: (h, dt) => {
      h.x -= h.data.speed! * dt;
      h.data.lift = Math.max(0, h.data.lift! - dt / BOSS.throwDrop);
    },
    hurt: (h) => (h.data.lift! > 0.25 ? [] : hurt(h)),
  });
}
thrown('stapler', (h) => groundBox(h, 1));
thrown('folder', (h) => [{ x: h.x + 1, y: h.y - 46, w: 14, h: 46 - BOSS.duckClearance }]);

/** The claw: comes down, sticks, and after a while pulls free. Its sides hurt; its top is the opening. */
registerHazard({
  name: 'claw',
  answer: 'stomp',
  w: SIZE.claw[0],
  h: SIZE.claw[1],
  init: (h) => {
    h.data.t = 0;
    h.data.lift = 1;
    h.data.stuck = 0;
  },
  update: (h, dt) => {
    h.data.t! += dt;
    const t = h.data.t!;
    if (h.spent) {
      h.data.stuck = 0;
      h.data.lift = Math.min(1, h.data.lift! + dt * 1.6);
    } else if (t < BOSS.clawDrop) {
      const u = t / BOSS.clawDrop;
      h.data.lift = 1 - u * u; // falls faster and faster
    } else if (t < BOSS.clawDrop + BOSS.clawStuck) {
      h.data.lift = 0;
      h.data.stuck = 1;
    } else {
      h.spent = true; // nobody landed on it: it pulls free
    }
  },
  hurt: (h) => (h.data.stuck ? [{ x: h.x + 6, y: h.y - h.kind.h + 14, w: h.kind.w - 12, h: h.kind.h - 14 }] : []),
});

export type BossEvent =
  | SimEvent
  | { type: 'bossThrow'; kind: 'stapler' | 'folder' | 'tyre' | 'spanner' }
  | { type: 'bossClaw' }
  | { type: 'bossBrake' }
  | { type: 'bossCast'; floor: number }
  | { type: 'bossLeap' }
  | { type: 'bossLand' }
  | { type: 'bossStuck' }
  | { type: 'bossMiss' }
  | { type: 'bossHit'; hp: number }
  | { type: 'bossDown' };

type Stage = 'intro' | 'throwing' | 'claw' | 'reel' | 'down';

/** A long flat street to fight on. */
export function buildBossLevel(): Level {
  const length = 1_000_000;
  return {
    id: '1-3',
    width: length,
    height: 240,
    spawn: { x: 48, y: 204 },
    solids: [{ x: -64, y: 204, w: length + 64, h: 100, name: 'floor' }],
    hazards: [],
    pickups: [],
    checkpoints: [],
    finishX: Infinity,
    parTime: 80,
    marks: {},
    scenery: [],
  };
}

export class BossFight {
  readonly sim: Sim;
  hp: number = BOSS.hp;
  stage: Stage = 'intro';
  /** The claw in play, if any. */
  claw?: Hazard;
  private timer: number = BOSS.intro;
  private thrownCount = 0;
  private t: Tuning;

  constructor(start: SimStart = {}, t: Tuning = TUNING) {
    this.t = t;
    this.sim = new Sim(buildBossLevel(), start, t);
  }

  /** The round being played: 0, 1 or 2. */
  get round(): number {
    return Math.min(BOSS.rounds.length - 1, BOSS.hp - this.hp);
  }

  step(input: PlayerInput, dt: number): BossEvent[] {
    const sim = this.sim;
    const events: BossEvent[] = sim.step(input, dt);
    if (sim.status !== 'running') return events;
    const p = sim.player;
    const round = BOSS.rounds[this.round]!;
    this.timer -= dt;

    if (this.stage === 'intro' && this.timer <= 0) {
      this.stage = 'throwing';
      this.thrownCount = 0;
      this.timer = 0.4;
    } else if (this.stage === 'throwing' && this.timer <= 0) {
      if (this.thrownCount < round.throws.length) {
        const kind = round.throws[this.thrownCount++]!;
        sim.hazards.push(createHazard({ kind, x: p.x + BOSS.ahead, y: 204 }));
        events.push({ type: 'bossThrow', kind });
        this.timer = round.gap;
      } else {
        this.claw = createHazard({ kind: 'claw', x: p.x + BOSS.ahead - 10, y: 204 });
        sim.hazards.push(this.claw);
        this.stage = 'claw';
        events.push({ type: 'bossClaw' });
      }
    } else if (this.stage === 'claw' && this.claw) {
      const c = this.claw;
      if (c.data.stuck && c.data.announced !== 1) {
        c.data.announced = 1;
        events.push({ type: 'bossStuck' });
      }
      if (c.data.stuck && !c.spent && this.landedOn(c)) {
        c.spent = true;
        p.vy = -derived(this.t).jumpSpeed * 0.8; // bounce off it
        p.grounded = false;
        this.hp--;
        sim.score += BOSS.scoreOpening;
        events.push({ type: 'bossHit', hp: this.hp });
        if (this.hp <= 0) {
          this.stage = 'down';
          sim.status = 'clear';
          events.push({ type: 'bossDown' }, { type: 'clear' });
        } else {
          this.stage = 'reel';
          this.timer = BOSS.reel;
        }
      } else if (c.spent) {
        // It hurt him, or it pulled free: the same round again.
        events.push({ type: 'bossMiss' });
        this.stage = 'reel';
        this.timer = BOSS.reel * 0.6;
      }
    } else if (this.stage === 'reel' && this.timer <= 0) {
      this.stage = 'throwing';
      this.thrownCount = 0;
      this.timer = 0.5;
      this.claw = undefined;
    }

    // Forget what is far behind.
    if (sim.hazards.length > 12) sim.hazards = sim.hazards.filter((h) => h.x > p.x - 200 || h === this.claw);
    return events;
  }

  /** Coming down onto the top of the claw. */
  private landedOn(c: Hazard): boolean {
    const p = this.sim.player;
    if (p.vy <= 0) return false;
    const body = bodyRect(p, this.t);
    const top = c.y - c.kind.h;
    const feet = body.y + body.h;
    // Generous on purpose: this is the one moment of the fight that must never feel unfair.
    return feet >= top - 3 && feet <= top + 13 && body.x + body.w > c.x - 4 && body.x < c.x + c.kind.w + 4;
  }
}

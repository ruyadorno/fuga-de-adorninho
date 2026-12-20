import Phaser from 'phaser';
import { DEBUG, app } from '../app';
import { VIEW } from '../config';
import type { Hazard } from '../game/hazards';
import '../game/hazards-phase1';
import type { Level } from '../game/level';
import { type TiledMap, parseTiledLevel } from '../game/tiled';
import { bodyRect, isSprinting, poseOf } from '../game/player';
import { type Pickup, Sim, type SimEvent } from '../game/sim';
import type { PlayerInput } from '../game/types';
import { intents } from '../input/intents';
import { buildTestTrack } from '../levels/testTrack';
import { TUNING } from '../tuning';
import { hud } from '../ui/hud';
import { type ViewCamera, fitCamera } from '../view';
import { Backdrop } from '../views/backdrop';
import type { View } from '../views/greybox';
import { DEPTH, LiftView, hazardView, sceneryView, solidView } from '../views/objects';
import { pickupView } from '../views/pickups';
import { type Outfit, PlayerView } from '../views/player';

export interface GameSceneData {
  /** A level id such as "1-1", or "track" for the grey-box test track. */
  levelId?: string;
  lives?: number;
  score?: number;
  coins?: number;
  outfit?: Outfit;
}

/**
 * Plays one phase. All the rules live in the pure Sim; this scene feeds it the
 * intents at a fixed step, then draws what it says.
 */
export class GameScene extends Phaser.Scene {
  private sim!: Sim;
  private level!: Level;
  private levelId = '1-1';
  private view!: ViewCamera;
  private acc = 0;
  private prevX = 0;
  private prevY = 0;
  private lead: number = TUNING.cameraLead;
  private camX = 0;
  private hero!: PlayerView;
  private hitbox?: Phaser.GameObjects.Rectangle;
  private backdrop!: Backdrop;
  private shade!: Phaser.GameObjects.Rectangle;
  /** Seconds into the lift ride, while it lasts. */
  private ride?: number;
  private rodeLift = false;
  private hazardViews = new Map<Hazard, View>();
  private pickupViews: View[] = [];
  private debugText?: Phaser.GameObjects.BitmapText;
  private toast!: Phaser.GameObjects.BitmapText;
  private toastTimer = 0;
  private restartTimer = 0;

  constructor() {
    super('Game');
  }

  create(data: GameSceneData): void {
    const wantTrack = new URLSearchParams(location.search).has('track');
    this.levelId = data.levelId ?? (wantTrack ? 'track' : '1-1');
    this.level = this.levelId === 'track' ? buildTestTrack() : parseTiledLevel(this.cache.json.get(`level-${this.levelId}`) as TiledMap);
    this.sim = new Sim(this.level, data);
    this.acc = 0;
    this.restartTimer = 0;
    this.lead = TUNING.cameraLead;
    this.view = fitCamera(this).setBackgroundColor('#120e16');
    this.ride = undefined;
    this.rodeLift = false;

    this.backdrop = new Backdrop(this, this.level);
    for (const s of this.level.solids) {
      if (s.name === 'floor' || solidView(this, s)) continue;
      if (s.y + s.h >= VIEW) continue; // a floor without a name
      this.add.rectangle(s.x, s.y, s.w, s.h, s.oneWay ? 0x6c7a89 : 0x4a5562).setOrigin(0, 0).setDepth(DEPTH.behind);
      this.add.rectangle(s.x, s.y, s.w, 2, 0x9aa7b4).setOrigin(0, 0).setDepth(DEPTH.behind);
    }
    for (const s of this.level.scenery) sceneryView(this, s);
    if (DEBUG) {
      for (const x of this.level.checkpoints) this.add.rectangle(x, 0, 1, 240, 0x3fa7ff, 0.35).setOrigin(0, 0).setDepth(40);
      this.add.rectangle(this.level.finishX, 0, 4, 240, 0xffffff, 0.6).setOrigin(0, 0).setDepth(40);
    }
    this.shade = this.add.rectangle(0, 0, VIEW, VIEW, 0x000000).setOrigin(0, 0).setDepth(45).setAlpha(0);

    this.pickupViews = this.sim.pickups.map((p: Pickup, i: number) => pickupView(this, p, i));
    this.syncHazardViews();

    // `?debug&x=3000` starts further along, for looking at one part of a level.
    const startX = DEBUG ? Number(new URLSearchParams(location.search).get('x')) : 0;
    if (startX > 0) {
      this.sim.player.x = startX;
      const lift = this.lift();
      if (lift && startX > lift.x) {
        this.sim.openGate(lift);
        this.rodeLift = true;
        this.backdrop.setStorey(1);
      }
    }

    const p = this.sim.player;
    this.hero = new PlayerView(this, data.outfit ?? 'office');
    if (DEBUG) this.hitbox = this.add.rectangle(p.x, p.y, 12, 40).setOrigin(0.5, 1).setDepth(11).setStrokeStyle(1, 0x00ff88).setFillStyle(0x00ff88, 0.15);
    this.prevX = p.x;
    this.prevY = p.y;

    this.toast = this.add.bitmapText(0, 60, 'arcade', '').setOrigin(0.5).setDepth(50).setVisible(false);
    if (DEBUG) this.debugText = this.add.bitmapText(0, 4, 'tiny', '').setDepth(60);

    intents.flush();
    this.pushHud();
    this.events.once(Phaser.Scenes.Events.SHUTDOWN, () => {
      this.hazardViews.clear();
      this.pickupViews = [];
    });
  }

  override update(_time: number, deltaMs: number): void {
    if (app.paused) return;
    const dt = Math.min(deltaMs / 1000, 0.1);

    if (this.restartTimer > 0) {
      this.restartTimer -= dt;
      if (this.restartTimer <= 0) this.scene.restart({ levelId: this.levelId });
    }
    if (this.ride !== undefined) {
      this.rideLift(dt);
      return;
    }

    // One set of presses per frame, used by the first step only.
    const input: PlayerInput = {
      jumpPressed: intents.takePress('jump'),
      jumpHeld: intents.isDown('jump'),
      duckPressed: intents.takePress('duck'),
      duckHeld: intents.isDown('duck'),
      sprintPressed: intents.takePress('sprint'),
      sprintHeld: intents.isDown('sprint'),
    };
    this.acc += dt;
    let first = true;
    while (this.acc >= TUNING.step) {
      this.acc -= TUNING.step;
      this.prevX = this.sim.player.x;
      this.prevY = this.sim.player.y;
      const stepInput = first ? input : { ...input, jumpPressed: false, duckPressed: false, sprintPressed: false };
      first = false;
      for (const e of this.sim.step(stepInput, TUNING.step)) this.onEvent(e);
      if (this.shouldBoardLift()) {
        this.ride = 0;
        this.acc = 0;
        break;
      }
    }

    this.draw(dt, this.acc / TUNING.step);
  }

  private onEvent(e: SimEvent): void {
    switch (e.type) {
      case 'land':
        this.hero.landed();
        break;
      case 'hit':
        this.cameras.main.shake(120, 0.004);
        this.pushHud();
        break;
      case 'fall':
        this.pushHud();
        break;
      case 'respawn':
        this.syncHazardViews();
        this.prevX = this.sim.player.x;
        this.prevY = this.sim.player.y;
        break;
      case 'pickup':
        this.pushHud();
        if (e.kind === 'hibiscus') this.showToast(`HIBISCUS ${e.found}/${e.total}`);
        break;
      case 'extraLife':
        this.pushHud();
        this.showToast('EXTRA LIFE!');
        break;
      case 'checkpoint':
        this.showToast('CHECKPOINT');
        break;
      case 'clear':
        this.showToast('CLEAR!');
        this.restartTimer = 2;
        break;
      case 'over':
        this.showToast('GAME OVER');
        this.restartTimer = 2.5;
        this.pushHud();
        break;
      default:
        break;
    }
  }

  private draw(dt: number, alpha: number): void {
    const p = this.sim.player;
    const x = this.prevX + (p.x - this.prevX) * alpha;
    const y = this.prevY + (p.y - this.prevY) * alpha;

    // Adorninho sits in the left quarter. In a sprint the camera shows more of the road ahead.
    const wantLead = isSprinting(p) ? TUNING.cameraSprintLead : TUNING.cameraLead;
    this.lead += (wantLead - this.lead) * Math.min(1, TUNING.cameraEase * dt);
    if (this.sim.status !== 'falling') {
      this.camX = Phaser.Math.Clamp(x - this.lead, 0, this.level.width - VIEW);
    }
    this.view.lookAt(this.camX, 0);
    this.backdrop.update(this.camX);
    this.shade.setPosition(this.camX, 0);

    this.hero.sync(p, x, y, this.sim.status === 'falling' ? undefined : this.sim.groundAt(x), dt);
    if (this.hitbox) {
      const r = bodyRect(p);
      this.hitbox.setPosition(x, y).setSize(r.w, r.h).setOrigin(0.5, 1);
    }

    for (const v of this.hazardViews.values()) v.sync();
    for (const v of this.pickupViews) v.sync();
    hud.set({ score: this.sim.score });

    if (this.toastTimer > 0) {
      this.toastTimer -= dt;
      this.toast.setPosition(this.camX + VIEW / 2, 60).setVisible(this.toastTimer > 0);
    }
    this.debugText
      ?.setPosition(this.camX + 4, 4)
      .setText(`${poseOf(p)} vx ${p.vx.toFixed(0)} vy ${p.vy.toFixed(0)}\nx ${p.x.toFixed(0)} t ${this.sim.time.toFixed(1)}`);
  }

  private syncHazardViews(): void {
    const live = new Set(this.sim.hazards);
    for (const [h, v] of this.hazardViews) {
      if (!live.has(h)) {
        v.destroy();
        this.hazardViews.delete(h);
      }
    }
    for (const h of this.sim.hazards) {
      if (!this.hazardViews.has(h)) this.hazardViews.set(h, hazardView(this, h));
    }
  }

  private pushHud(): void {
    hud.set({ score: this.sim.score, lives: Math.max(0, this.sim.lives), stage: this.level.id, coins: this.sim.coins });
  }

  private showToast(text: string): void {
    this.toast.setText(text).setVisible(true);
    this.toastTimer = 1.2;
  }

  private lift(): Hazard | undefined {
    return this.sim.hazards.find((h) => h.kind.name === 'elevator');
  }

  /** He boards once he is level with the middle of the doors, however he got there. */
  private shouldBoardLift(): boolean {
    if (this.rodeLift || this.sim.status !== 'running') return false;
    const lift = this.lift();
    return lift !== undefined && this.sim.player.x >= lift.x + lift.kind.w / 2;
  }

  /**
   * The ride down. The game holds still while the doors shut, the floors count down
   * and the doors open again on the lobby.
   */
  private rideLift(dt: number): void {
    const lift = this.lift();
    const view = lift && this.hazardViews.get(lift);
    if (!lift || !(view instanceof LiftView)) {
      this.ride = undefined;
      return;
    }
    const before = this.ride!;
    const t = before + dt;
    this.ride = t;
    intents.flush();
    const ramp = (from: number, to: number): number => Phaser.Math.Clamp((t - from) / (to - from), 0, 1);

    if (before === 0) {
      this.sim.openGate(lift);
      view.doors = lift.data.progress ?? 0;
    }
    this.hero.setAlpha(1 - ramp(0, 0.2) + ramp(2.05, 2.25));
    if (t < 0.45) view.doors = Math.max(view.doors ?? 0, ramp(0.1, 0.45));
    const floors = ['12', '9', '6', '3', 'T'];
    view.setFloor(floors[Math.min(floors.length - 1, Math.floor(ramp(0.45, 1.35) * floors.length))]!);
    this.shade.setAlpha(ramp(1.2, 1.4) - ramp(1.5, 1.7));
    if (before < 1.45 && t >= 1.45) {
      this.rodeLift = true;
      this.backdrop.setStorey(1);
      this.backdrop.update(this.camX);
    }
    if (t >= 1.75) view.doors = 1 - ramp(1.75, 2.1);
    if (t >= 2.3) {
      view.doors = undefined;
      this.hero.setAlpha(1);
      this.shade.setAlpha(0);
      this.ride = undefined;
    }
    view.sync();
  }
}

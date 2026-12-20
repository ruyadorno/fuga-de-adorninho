import Phaser from 'phaser';
import type { BossFight } from '../game/boss';
import type { Hazard } from '../game/hazards';
import { BOSS } from '../tuning';
import type { View } from './greybox';
import { DEPTH, place } from './objects';
import { INK, Layer } from './ui';

/** How high the helicopter's winch hangs, in game pixels from the top of the view. */
const HOVER_Y = 74;

/** A stapler or a folder: tumbles down from the helicopter, then keeps to its lane. */
export function thrownView(scene: Phaser.Scene, h: Hazard): View {
  const name = h.kind.name;
  const img = scene.add.image(0, 0, 'objects', name).setDepth(DEPTH.thing);
  const laneY = name === 'folder' ? h.y - 36 : h.y - 5;
  return {
    sync() {
      const lift = h.data.lift ?? 0;
      // It leaves the helicopter's door, which hangs a little behind where it comes down.
      img.setPosition(h.x + h.kind.w / 2 - lift * (BOSS.ahead - BOSS.hover), laneY - lift * (laneY - HOVER_Y));
      const t = scene.time.now / 1000;
      img.rotation = lift > 0 ? t * 14 : name === 'folder' ? Math.sin(t * 16) * 0.25 : 0;
    },
    destroy: () => img.destroy(),
  };
}

/** The claw on the end of its cable. The helicopter view draws the cable. */
export function clawView(scene: Phaser.Scene, h: Hazard): View {
  const img = place(scene, 'claw-open', h.x, h.y, DEPTH.thing);
  const baseY = img.y;
  let wasStuck = false;
  return {
    sync() {
      const stuck = h.data.stuck === 1;
      if (stuck !== wasStuck) {
        wasStuck = stuck;
        img.setFrame(stuck ? 'claw-stuck' : 'claw-open');
        if (stuck) scene.cameras.main.shake(90, 0.003);
      }
      img.y = baseY - (h.data.lift ?? 0) * (h.y - HOVER_Y - 36);
      img.x = h.x - 2 + (stuck ? Math.sin(scene.time.now / 40) * 0.6 : 0); // it strains against the ground
    },
    destroy: () => img.destroy(),
  };
}

/** The helicopter itself: hovers ahead, hangs over its claw while it is stuck, smokes when hurt. */
export class HelicopterView {
  private body: Phaser.GameObjects.Image;
  private rotor: Phaser.GameObjects.Image;
  private cable: Phaser.GameObjects.Graphics;
  private pips: Phaser.GameObjects.Rectangle[] = [];
  private ui: Layer;
  private x: number;
  private y = HOVER_Y;
  private flash = 0;
  private puff = 0;
  private fall = 0;

  constructor(
    private scene: Phaser.Scene,
    private fight: BossFight,
  ) {
    this.x = fight.sim.player.x + BOSS.hover + 160;
    this.cable = scene.add.graphics().setDepth(DEPTH.thing - 0.1);
    this.body = place(scene, 'heli-body', this.x, this.y, DEPTH.front);
    this.rotor = place(scene, 'heli-rotor-0', this.x, this.y, DEPTH.front + 0.1);
    this.ui = new Layer(scene, 44);
    this.ui.text(196, 8, 'BOSS', INK.white, 'tiny', 1);
    for (let i = 0; i < BOSS.hp; i++) {
      this.pips.push(this.ui.add(scene.add.rectangle(200 + i * 11, 8, 8, 7, 0xff5a4a).setOrigin(0, 0).setStrokeStyle(1, 0xffffff, 0.8)));
    }
  }

  /** Call when the claw has been landed on. */
  hurt(): void {
    this.flash = 0.9;
  }

  update(dt: number, camX: number): void {
    const f = this.fight;
    const t = this.scene.time.now / 1000;
    const claw = f.claw;
    const tethered = f.stage === 'claw' && claw !== undefined && !claw.spent;
    const wantX = tethered ? claw.x + 10 : f.sim.player.x + BOSS.hover + Math.sin(t * 0.9) * 6;
    let wantY = HOVER_Y + Math.sin(t * 2.3) * 3;
    if (f.stage === 'down') {
      // Out of control: it drifts off ahead, sinking, trailing smoke.
      this.fall += dt;
      this.x += (60 + this.fall * 80) * dt;
      wantY = HOVER_Y + this.fall * this.fall * 22;
      this.y = wantY;
    } else {
      this.x += (wantX - this.x) * Math.min(1, dt * (tethered ? 9 : 2.6));
      this.y += (wantY - this.y) * Math.min(1, dt * 6);
    }
    this.flash = Math.max(0, this.flash - dt);
    const shake = this.flash > 0 ? Math.sin(t * 70) * 2.5 : 0;
    const tilt = f.stage === 'down' ? 0.35 : this.flash > 0 ? Math.sin(t * 30) * 0.12 : tethered ? -0.06 : 0.04;

    // Both pictures share the winch as their anchor, so they turn about it together.
    for (const part of [this.body, this.rotor]) {
      part.setOrigin(34 / part.width, 42 / part.height).setPosition(this.x + shake, this.y).setRotation(tilt);
    }
    this.rotor.setFrame(Math.floor(t * 24) % 2 === 0 ? 'heli-rotor-0' : 'heli-rotor-1');
    this.body.setTint(this.flash > 0 && Math.floor(t * 16) % 2 === 0 ? 0xff8a8a : 0xffffff);

    this.cable.clear();
    // The cable snaps when the helicopter goes down, and the claw stays in the street.
    if (claw && f.stage !== 'down' && (claw.data.lift ?? 1) < 1) {
      const top = claw.y - claw.kind.h - 4 - (claw.data.lift ?? 0) * (claw.y - HOVER_Y - 36);
      this.cable.lineStyle(1.5, 0x2a3040, 1).lineBetween(this.x + shake, this.y, claw.x + claw.kind.w / 2, top);
    }

    // Smoke once it has been hit, more of it each time.
    const damage = BOSS.hp - f.hp;
    this.puff -= dt * (damage + (f.stage === 'down' ? 4 : 0));
    if (damage > 0 && this.puff <= 0) {
      this.puff = 0.5;
      const s = this.scene.add.circle(this.x + 26 + Math.random() * 8, this.y - 24, 3 + Math.random() * 3, damage > 1 ? 0x4a4458 : 0xb8b8c8, 0.85).setDepth(DEPTH.front - 0.1);
      this.scene.tweens.add({ targets: s, y: s.y - 26, x: s.x - 18, scale: 2.2, alpha: 0, duration: 800, onComplete: () => s.destroy() });
    }

    this.pips.forEach((p, i) => p.setFillStyle(i < f.hp ? 0xff5a4a : 0x2a2048));
    this.ui.follow(camX);
  }
}

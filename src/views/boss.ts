import Phaser from 'phaser';
import { VIEW } from '../config';
import type { BossFight } from '../game/boss';
import type { Hazard } from '../game/hazards';
import { STR } from '../strings';
import { BOSS } from '../tuning';
import type { View } from './greybox';
import anchors from './objects.json';
import { DEPTH, place } from './objects';
import { INK, Layer } from './ui';

const ANCHORS = anchors as unknown as Record<string, [number, number, number, number]>;

/** How high the helicopter's winch hangs, in game pixels from the top of the view. */
const HOVER_Y = 84;
/** The claw's picture is this tall: the cable ends at its top. */
const CLAW_TALL = 35;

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

/** How far the claw is from the ground, in game pixels, for a lift between 0 and 1. */
function clawRise(h: Hazard): number {
  return (h.data.lift ?? 0) * (h.y - HOVER_Y - CLAW_TALL);
}

/** The claw on the end of its cable. The helicopter view draws the cable and the arrow over it. */
export function clawView(scene: Phaser.Scene, h: Hazard): View {
  const img = place(scene, 'claw-open', h.x, h.y, DEPTH.thing);
  const baseX = img.x;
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
      img.y = baseY - clawRise(h);
      img.x = baseX + (stuck ? Math.sin(scene.time.now / 40) * 0.6 : 0); // it strains against the ground
    },
    destroy: () => img.destroy(),
  };
}

/** A picture that turns about its anchor, so the parts of the helicopter tilt as one. */
function pivoted(scene: Phaser.Scene, name: string, depth: number): Phaser.GameObjects.Image {
  const [dx, dy, w, h] = ANCHORS[name]!;
  return scene.add.image(0, 0, 'objects', name).setOrigin(-dx / w, -dy / h).setDepth(depth);
}

/**
 * The helicopter itself: hovers ahead, hangs over its claw while it is stuck, smokes
 * when hurt. It also explains the fight: what to do, and an arrow over the claw's top.
 */
export class HelicopterView {
  private body: Phaser.GameObjects.Image;
  private rotor: Phaser.GameObjects.Image;
  private tail: Phaser.GameObjects.Image;
  private cable: Phaser.GameObjects.Graphics;
  private arrow: Phaser.GameObjects.Image;
  private hint: Phaser.GameObjects.BitmapText;
  private hintBand: Phaser.GameObjects.Rectangle;
  private pips: Phaser.GameObjects.Rectangle[] = [];
  private ui: Layer;
  private x: number;
  private y = HOVER_Y;
  private flash = 0;
  private puff = 0;
  private fall = 0;
  private missed = 0;

  constructor(
    private scene: Phaser.Scene,
    private fight: BossFight,
  ) {
    this.x = fight.sim.player.x + BOSS.hover + 170;
    this.cable = scene.add.graphics().setDepth(DEPTH.thing - 0.1);
    this.body = pivoted(scene, 'heli-body', DEPTH.front);
    this.tail = pivoted(scene, 'heli-tail-0', DEPTH.front + 0.1);
    this.rotor = pivoted(scene, 'heli-rotor-0', DEPTH.front + 0.2);
    this.arrow = scene.add.image(0, 0, 'objects', 'land-arrow').setOrigin(0.5, 1).setDepth(DEPTH.front + 1).setVisible(false);
    this.ui = new Layer(scene, 44);
    this.ui.text(196, 8, STR.boss.name, INK.white, 'tiny', 1);
    for (let i = 0; i < BOSS.hp; i++) {
      this.pips.push(this.ui.add(scene.add.rectangle(200 + i * 11, 8, 8, 7, 0xff5a4a).setOrigin(0, 0).setStrokeStyle(1, 0xffffff, 0.8)));
    }
    // The hint sits on a dark band between the helicopter and the street, where nothing else is.
    this.hintBand = this.ui.add(scene.add.rectangle(0, 98, VIEW, 17, INK.dark, 0.78).setOrigin(0, 0), 43.5);
    this.hint = this.ui.text(VIEW / 2, 103, '', INK.yellow);
  }

  /** Call when the claw has been landed on. */
  hurt(): void {
    this.flash = 0.9;
  }

  /** Call when the claw got away, so the hint comes back for the next try. */
  miss(): void {
    this.missed = 1.6;
  }

  update(dt: number, camX: number): void {
    const f = this.fight;
    const t = this.scene.time.now / 1000;
    const claw = f.claw;
    const tethered = f.stage === 'claw' && claw !== undefined && !claw.spent;
    const stuck = tethered && claw.data.stuck === 1;
    const wantX = tethered ? claw.x + claw.kind.w / 2 : f.sim.player.x + BOSS.hover + Math.sin(t * 0.9) * 6;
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
    this.missed = Math.max(0, this.missed - dt);
    const shake = this.flash > 0 ? Math.sin(t * 70) * 2.5 : 0;
    const tilt = f.stage === 'down' ? 0.35 : this.flash > 0 ? Math.sin(t * 30) * 0.12 : tethered ? -0.05 : 0.04;

    // Every part shares the winch as its anchor, so they turn about it together.
    for (const part of [this.body, this.rotor, this.tail]) part.setPosition(this.x + shake, this.y).setRotation(tilt);
    const spin = Math.floor(t * 24) % 2;
    this.rotor.setFrame(`heli-rotor-${spin}`);
    this.tail.setFrame(`heli-tail-${spin}`);
    this.body.setTint(this.flash > 0 && Math.floor(t * 16) % 2 === 0 ? 0xff8a8a : 0xffffff);

    // The cable snaps when the helicopter goes down, and the claw stays in the street.
    this.cable.clear();
    if (claw && f.stage !== 'down' && (claw.data.lift ?? 1) < 1) {
      const top = claw.y - CLAW_TALL - clawRise(claw);
      this.cable.lineStyle(1.5, 0x2a3040, 1).lineBetween(this.x + shake, this.y, claw.x + claw.kind.w / 2, top);
    }

    // The arrow bobs over the claw's flat top for as long as it can be landed on.
    this.arrow.setVisible(stuck);
    if (stuck) this.arrow.setPosition(claw.x + claw.kind.w / 2, claw.y - claw.kind.h - 7 + Math.sin(t * 9) * 3);

    // What to do, in words, until he has shown he knows: the first opening scored.
    const learning = f.hp === BOSS.hp;
    let hint = '';
    if (f.stage === 'intro') hint = STR.boss.dodge;
    else if (stuck && learning) hint = STR.boss.stomp;
    else if (this.missed > 0) hint = STR.boss.again;
    this.hint.setText(hint).setVisible(hint !== '' && Math.floor(t * 4) % 4 !== 0);
    this.hintBand.setVisible(hint !== '');

    // Smoke once it has been hit, more of it each time.
    const damage = BOSS.hp - f.hp;
    this.puff -= dt * (damage + (f.stage === 'down' ? 4 : 0));
    if (damage > 0 && this.puff <= 0) {
      this.puff = 0.5;
      const s = this.scene.add.circle(this.x + 20 + Math.random() * 8, this.y - 40, 3 + Math.random() * 3, damage > 1 ? 0x4a4458 : 0xb8b8c8, 0.85).setDepth(DEPTH.front - 0.1);
      this.scene.tweens.add({ targets: s, y: s.y - 26, x: s.x - 18, scale: 2.2, alpha: 0, duration: 800, onComplete: () => s.destroy() });
    }

    this.pips.forEach((p, i) => p.setFillStyle(i < f.hp ? 0xff5a4a : 0x2a2048));
    this.ui.follow(camX);
  }
}

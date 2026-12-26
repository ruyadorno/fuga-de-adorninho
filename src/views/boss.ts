import Phaser from 'phaser';
import { VIEW } from '../config';
import type { BossFight } from '../game/boss';
import type { Pattern } from '../game/fightScript';
import type { Hazard } from '../game/hazards';
import { GROUND_Y } from '../levels/testTrack';
import { STR } from '../strings';
import { BOSS } from '../tuning';
import type { View } from './greybox';
import anchors from './objects.json';
import { DEPTH, place } from './objects';
import { thingAtlas } from './road';
import { INK, Layer } from './ui';

const ANCHORS = anchors as unknown as Record<string, [number, number, number, number]>;

/** How high the helicopter's winch hangs, in game pixels from the top of the view. */
const HOVER_Y = GROUND_Y - BOSS.hoverUp;
/** The hook's picture is this tall: the chain ends at its top. */
const HOOK_TALL = 26;
/** The claw's picture is this tall: the cable ends at its top. */
const CLAW_TALL = 35;

/** The tyre and the spanner are the lorry driver's own, in the light they were painted in for his fight. */
const THROWN = thingAtlas('dawn');

/** A tyre or a spanner: tumbles down from the helicopter, then keeps to its lane, as it does on the road. */
export function thrownView(scene: Phaser.Scene, h: Hazard): View {
  const tyre = h.kind.name.endsWith('tyre');
  const img = scene.add.image(0, 0, THROWN, tyre ? 'tyre-0' : 'spanner').setOrigin(0.5, 0.5).setDepth(DEPTH.thing);
  return {
    sync() {
      const lift = h.data.lift ?? 0;
      const laneY = h.y - h.kind.h / 2;
      // It leaves the helicopter's door, which hangs a little behind where it comes down.
      img.setPosition(Math.round(h.x + h.kind.w / 2 - lift * (BOSS.ahead - BOSS.hover)), Math.round(laneY - lift * (laneY - HOVER_Y)));
      // The tyre rolls and the spanner spins, all the way down and all the way along.
      if (tyre) img.setFrame(`tyre-${Math.floor(h.age * 12) % 2}`);
      else img.setRotation(-h.age * 9);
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
  /** On a rasante: its shadow on the pavement, the hook it drags, and the mark at the edge it will come from. */
  private shade: Phaser.GameObjects.Ellipse;
  private hook: Phaser.GameObjects.Image;
  private warn: Phaser.GameObjects.Image;
  private line: Phaser.GameObjects.Rectangle;
  private spark = 0;
  /** Seconds left of the line that says what the opening is about, the first time it comes. */
  private dodge = 0;
  private hint: Phaser.GameObjects.BitmapText;
  private hintBand: Phaser.GameObjects.Rectangle;
  private pips: Phaser.GameObjects.Rectangle[] = [];
  /** His name and his lives, at the top of the view. */
  readonly ui: Layer;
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
    this.shade = scene.add.ellipse(0, GROUND_Y + 2, 70, 6, 0x1a0e1e, 0.34).setDepth(DEPTH.shadow).setVisible(false);
    this.hook = pivoted(scene, 'hook', DEPTH.thing).setVisible(false);
    this.warn = scene.add.image(0, 0, 'objects', 'land-arrow').setOrigin(0.5, 0.5).setDepth(DEPTH.front + 1).setVisible(false);
    this.line = scene.add.rectangle(0, 0, VIEW, 1, 0xffe27a, 0.7).setOrigin(0, 0.5).setDepth(DEPTH.front + 0.9).setVisible(false);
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

  /** Call when a pattern of the round begins. The first opening says in words what it is about. */
  pattern(p: Pattern): void {
    if (p.kind === 'opening' && this.fight.hp === BOSS.hp && this.missed <= 0) this.dodge = 2.2;
  }

  update(dt: number, camX: number): void {
    const f = this.fight;
    const t = this.scene.time.now / 1000;
    const claw = f.claw;
    const tethered = f.stage === 'claw' && claw !== undefined && !claw.spent;
    const stuck = tethered && claw.data.stuck === 1;
    const flight = f.flight;
    // While he crosses a stretch it keeps further off, and higher.
    const away = f.stage === 'stretch' ? 22 : 0;
    const wantX = tethered ? claw.x + claw.kind.w / 2 : f.sim.player.x + BOSS.hover + away + Math.sin(t * 0.9) * 6;
    let wantY = HOVER_Y - away + Math.sin(t * 2.3) * 3;
    if (flight) {
      // On a rasante the rules fly it: it is exactly where they say.
      this.x = flight.x;
      this.y = GROUND_Y - flight.up;
    } else if (f.stage === 'down') {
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
    // Nose down into a pass, and more so on a low one. Nose up on the climb back.
    const dive = flight ? (flight.phase === 'back' ? 0.1 : -(flight.low ? 0.2 : 0.09) * (flight.phase === 'tell' ? flight.u : 1)) : 0;
    const tilt = flight ? dive : f.stage === 'down' ? 0.35 : this.flash > 0 ? Math.sin(t * 30) * 0.12 : tethered ? -0.05 : 0.04;
    // Its pictures have the nose on the left. Flying the other way they are mirrored about the winch.
    const face = flight?.face ?? -1;

    // Every part shares the winch as its anchor, so they turn about it together.
    for (const part of [this.body, this.rotor, this.tail]) part.setPosition(this.x + shake, this.y).setScale(-face, 1).setRotation(-face * tilt);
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

    this.rasante(dt, camX, t);

    // The arrow bobs over the claw's flat top for as long as it can be landed on.
    this.arrow.setVisible(stuck);
    if (stuck) this.arrow.setPosition(claw.x + claw.kind.w / 2, claw.y - claw.kind.h - 7 + Math.sin(t * 9) * 3);

    // What to do, in words, until he has shown he knows: the first opening scored.
    const learning = f.hp === BOSS.hp;
    this.dodge = Math.max(0, this.dodge - dt);
    let hint = '';
    if (this.dodge > 0 && f.stage === 'throwing') hint = STR.boss.dodge;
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

  /**
   * What a rasante adds to the helicopter: its shadow on the pavement, the hook on its
   * chain on a high pass, and, before it comes, a mark at the edge and at the height it
   * will come from. High at the edge means slide, down on the pavement means jump.
   */
  private rasante(dt: number, camX: number, t: number): void {
    const flight = this.fight.flight;
    this.shade.setVisible(flight !== undefined);
    this.hook.setVisible(false);
    this.warn.setVisible(false);
    this.line.setVisible(false);
    if (!flight) return;
    const R = BOSS.rasante;
    // The lower it flies, the wider and darker its shadow.
    const near = Math.min(1, Math.max(0, 1 - (flight.up - R.lowUp) / (R.backUp - R.lowUp)));
    this.shade.setPosition(this.x, GROUND_Y + 2).setScale(0.55 + near * 0.45, 1).setAlpha(0.14 + near * 0.26);

    if (!flight.low && flight.phase !== 'back') {
      // The hook comes down on its chain while it shows the pass, then drags a little behind the winch.
      const out = flight.phase === 'tell' ? flight.u : 1;
      const hx = this.x - flight.face * R.hookTrail * out;
      const hy = GROUND_Y - (1 - out) * (flight.up - HOOK_TALL - 8);
      this.hook.setVisible(true).setPosition(hx, hy).setRotation(flight.phase === 'sweep' ? -flight.face * 0.3 : 0);
      this.cable.lineStyle(1.5, 0x2a3040, 1).lineBetween(this.x, this.y, hx, hy - HOOK_TALL);
      this.spark -= dt;
      if (flight.phase === 'sweep' && this.spark <= 0) {
        this.spark = 0.03;
        const s = this.scene.add.rectangle(hx, GROUND_Y - 1, 2, 2, Math.random() < 0.5 ? 0xffe27a : 0xffffff).setDepth(DEPTH.thing + 0.1);
        this.scene.tweens.add({ targets: s, x: hx - flight.face * (8 + Math.random() * 14), y: GROUND_Y - 4 - Math.random() * 12, alpha: 0, duration: 260, onComplete: () => s.destroy() });
      }
    }

    // The mark stays up until the helicopter itself is in the view.
    const inView = this.x > camX + 20 && this.x < camX + VIEW - 20;
    const coming = flight.phase === 'tell' || (flight.phase === 'sweep' && flight.from === 'behind' && !inView);
    if (!coming) return;
    const y = GROUND_Y - (flight.low ? 34 : 7);
    const blink = (t * 5) % 1 < 0.65;
    this.warn
      .setVisible(blink)
      .setPosition(flight.from === 'ahead' ? camX + VIEW - 11 : camX + 11, y)
      .setRotation(flight.from === 'ahead' ? Math.PI / 2 : -Math.PI / 2);
    this.line.setVisible(blink).setPosition(camX, y);
  }
}

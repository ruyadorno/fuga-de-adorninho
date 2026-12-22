import type Phaser from 'phaser';
import { VIEW } from '../config';
import { JAGUAR, type JaguarFight, LOW } from '../game/bossJungle';
import { GROUND_Y } from '../levels/testTrack';
import { STR } from '../strings';
import { DEPTH } from './objects';
import ONCA from './onca.json';
import { INK, Layer } from './ui';

/** Where things are in each picture of the jaguar: the boss's seat, her feet, his hand and her nose. */
const INFO = ONCA as Record<string, { seat: number; feet: number; hand?: number[]; nose?: number[] }>;
const ATLAS = 'onca';
const FLOORS = [0, LOW];

/**
 * The jaguar fight on screen: her and the boss on her back, the rod with the steak on its
 * line, the arrow over the helmet, the hint, and how many hits he has left. It only draws
 * what the fight says.
 */
export class JaguarView {
  private beast: Phaser.GameObjects.Image;
  private steak: Phaser.GameObjects.Image;
  private line: Phaser.GameObjects.Graphics;
  private arrow: Phaser.GameObjects.Image;
  private hint: Phaser.GameObjects.BitmapText;
  private hintBand: Phaser.GameObjects.Rectangle;
  private pips: Phaser.GameObjects.Rectangle[] = [];
  private ui: Layer;
  private flash = 0;
  private missed = 0;
  /** Where the steak was last drawn, so that it swings from place to place and does not jump. */
  private sx = 0;
  private sy = 0;
  /** The boss on his own, once she has thrown him: where he is and how fast he goes. */
  private thrown?: { img: Phaser.GameObjects.Image; vx: number; vy: number };

  constructor(
    private scene: Phaser.Scene,
    private fight: JaguarFight,
  ) {
    this.line = scene.add.graphics().setDepth(DEPTH.hero - 0.3);
    this.beast = scene.add.image(0, 0, ATLAS, 'run0-ride').setOrigin(0, 0).setDepth(DEPTH.hero - 0.4);
    this.steak = scene.add.image(0, 0, ATLAS, 'steak').setOrigin(0.5, 0).setDepth(DEPTH.hero - 0.2);
    this.arrow = scene.add.image(0, 0, 'objects', 'land-arrow').setOrigin(0.5, 1).setDepth(DEPTH.front).setVisible(false);
    this.ui = new Layer(scene, 44);
    this.ui.text(196, 8, STR.boss.name, INK.white, 'tiny', 1);
    for (let i = 0; i < JAGUAR.hp; i++) {
      this.pips.push(this.ui.add(scene.add.rectangle(200 + i * 11, 8, 8, 7, 0xff5a4a).setOrigin(0, 0).setStrokeStyle(1, 0xffffff, 0.8)));
    }
    this.hintBand = this.ui.add(scene.add.rectangle(0, 20, VIEW, 28, INK.dark, 0.78).setOrigin(0, 0), 43.5);
    this.hint = this.ui.text(VIEW / 2, 24, '', INK.yellow).setCenterAlign().setLineSpacing(3);
  }

  /** Call when he has dived on the helmet. */
  hurt(): void {
    this.flash = 1.2;
  }

  /** Call when she went by and nobody landed on the helmet, so the hint comes back for the next try. */
  miss(): void {
    this.missed = 1.6;
  }

  update(dt: number, camX: number): void {
    const f = this.fight;
    const p = f.sim.player;
    const t = this.scene.time.now / 1000;
    this.flash = Math.max(0, this.flash - dt);
    this.missed = Math.max(0, this.missed - dt);

    // Her picture.
    let frame = `run${Math.floor(t * 12) % 6}-ride`;
    if (f.stage === 'point') frame = 'run2-point';
    else if (f.stage === 'cast') frame = 'crouch-cast';
    else if (f.stage === 'leap') frame = f.timer > JAGUAR.leap / 2 ? 'leap-ride' : 'fall-ride';
    else if (f.stage === 'back') frame = `chew${Math.floor(t * 6) % 2}-ride`;
    else if (f.stage === 'reel') frame = f.timer > JAGUAR.reel * 0.45 ? 'buck-ouch' : 'stand-ouch';
    else if (f.stage === 'down') frame = `chew${Math.floor(t * 6) % 2}`;
    const info = INFO[frame]!;
    const x = Math.round(f.x - info.seat);
    const y = Math.round(GROUND_Y - f.up - info.feet);
    this.beast.setFrame(frame).setPosition(x, y);
    this.beast.setAlpha(this.flash > 0 && Math.floor(t * 16) % 2 === 0 ? 0.55 : 1);

    // The rod, its line and the steak. In her mouth it does not show.
    this.line.clear();
    const fishing = info.hand !== undefined && info.nose !== undefined && f.stage !== 'reel' && f.stage !== 'back';
    this.steak.setVisible(fishing);
    if (fishing) {
      const hx = x + info.hand![0]!;
      const hy = y + info.hand![1]!;
      const tipX = hx + 26;
      const tipY = hy - 20;
      // Before her nose while she stalks; out toward the floor he points at; then where she is to land.
      let wantX = x + info.nose![0]! + 12;
      let wantY = y + info.nose![1]! - 4;
      const ahead = p.x + JAGUAR.ahead;
      if (f.stage === 'point') {
        wantX += (ahead - wantX) * 0.45;
        wantY = GROUND_Y - FLOORS[f.shown]! - 44;
      } else if (f.stage === 'cast' || f.stage === 'leap') {
        wantX = f.stage === 'leap' ? ahead + (f.steakX - ahead) * (1 - Math.max(0, f.timer) / JAGUAR.leap) : ahead;
        wantY = GROUND_Y - FLOORS[f.floor]! - 20;
      }
      const ease = Math.min(1, dt * 9);
      this.sx = Math.abs(wantX - this.sx) > 300 ? wantX : this.sx + (wantX - this.sx) * ease;
      this.sy = Math.abs(wantY - this.sy) > 300 ? wantY : this.sy + (wantY - this.sy) * ease;
      this.line.lineStyle(2, 0x5a3418, 1).lineBetween(hx - 3, hy + 3, tipX, tipY);
      this.line.lineStyle(1, 0xf0f4ff, 0.9).lineBetween(tipX, tipY, this.sx, this.sy);
      this.steak.setPosition(Math.round(this.sx), Math.round(this.sy));
    }

    // The arrow bobs over the helmet while it can be dived on.
    const helmet = f.helmet;
    const open = f.stage === 'back' && helmet.x > camX + 8 && helmet.x < camX + VIEW - 8;
    this.arrow.setVisible(open);
    if (open) this.arrow.setPosition(Math.round(helmet.x), GROUND_Y - helmet.up - 5 + Math.sin(t * 9) * 3);

    // What to do, in words, until he has shown he knows: the first hit scored.
    const learning = f.hp === JAGUAR.hp;
    let hint = '';
    if (f.stage === 'intro') hint = STR.jaguar.watch;
    else if (learning && (f.stage === 'cast' || f.stage === 'leap' || f.stage === 'back')) hint = STR.jaguar.stomp;
    else if (this.missed > 0) hint = STR.boss.again;
    this.hint.setText(hint).setVisible(hint !== '' && Math.floor(t * 4) % 4 !== 0);
    this.hintBand.setVisible(hint !== '');
    this.hintBand.height = hint.includes('\n') ? 28 : 17;

    // Beaten: she bucks him off, he goes over her tail and out of the picture, and she has her steak.
    if (f.stage === 'down' && !this.thrown) {
      const img = this.scene.add.image(helmet.x, GROUND_Y - helmet.up + 24, ATLAS, 'stand-thrown').setDepth(DEPTH.hero - 0.3);
      this.thrown = { img, vx: -70, vy: -250 };
    }
    if (this.thrown) {
      const b = this.thrown;
      b.vy += 520 * dt;
      b.img.x += b.vx * dt;
      b.img.y += b.vy * dt;
      b.img.rotation -= 7 * dt;
    }

    this.pips.forEach((pip, i) => pip.setFillStyle(i < f.hp ? 0xff5a4a : 0x2a2048));
    this.ui.follow(camX);
  }
}

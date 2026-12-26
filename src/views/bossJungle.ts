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
/** Where the steak lies while she stands over it, ahead of her seat. */
const STEAK_AHEAD = 31;
/** How far she tips in her leap, in radians: up at the start, down at the end. */
const LEAP_PITCH = 0.2;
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
  /** On a bote: a mark at the edge she will come from, and a line along the floor she will run. */
  private warn: Phaser.GameObjects.Image;
  private lane: Phaser.GameObjects.Rectangle;
  private hint: Phaser.GameObjects.BitmapText;
  private hintBand: Phaser.GameObjects.Rectangle;
  private pips: Phaser.GameObjects.Rectangle[] = [];
  /** His name and his lives, at the top of the view. */
  readonly ui: Layer;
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
    this.beast = scene.add.image(0, 0, ATLAS, 'run0-ride').setOrigin(0.5, 0.5).setDepth(DEPTH.hero - 0.4);
    this.steak = scene.add.image(0, 0, ATLAS, 'steak').setOrigin(0.5, 0).setDepth(DEPTH.hero - 0.2);
    this.arrow = scene.add.image(0, 0, 'objects', 'land-arrow').setOrigin(0.5, 1).setDepth(DEPTH.front).setVisible(false);
    this.warn = scene.add.image(0, 0, 'objects', 'land-arrow').setOrigin(0.5, 0.5).setDepth(DEPTH.front + 1).setVisible(false);
    this.lane = scene.add.rectangle(0, 0, VIEW, 3, 0xff5a4a, 0.8).setOrigin(0, 0.5).setDepth(DEPTH.front + 1).setVisible(false);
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
    else if (f.stage === 'back') frame = `guard${Math.floor(t * 3) % 2}-glare`;
    else if (f.stage === 'reel') frame = f.timer > JAGUAR.reel * 0.45 ? 'buck-ouch' : 'stand-ouch';
    else if (f.stage === 'down') frame = `chew${Math.floor(t * 6) % 2}`;
    else if (f.stage === 'bote' && f.phase === 'tell') frame = 'lurk-flat';
    else if (f.stage === 'bote' && f.phase === 'sweep') frame = `dash${Math.floor(t * 18) % 6}-flat`;
    else if (f.stage === 'away') frame = 'leap-ride';
    else if (f.stage === 'drop') frame = 'fall-ride';
    else if (f.stage === 'chase' && f.hunting) frame = `run${Math.floor(t * 16) % 6}-ride`;
    const info = INFO[frame]!;
    this.beast.setFrame(frame).setFlipX(f.face < 0);
    // Mirrored, her seat is as far from the right edge of the picture as it was from the left.
    const x = Math.round(f.x - (f.face < 0 ? this.beast.width - info.seat : info.seat));
    const y = Math.round(GROUND_Y - f.up - info.feet);
    // In her leap she goes nose up, and comes down nose first.
    const pitch = f.stage === 'leap' ? LEAP_PITCH * (1 - (2 * f.timer) / JAGUAR.leap) : 0;
    this.beast.setPosition(x + this.beast.width / 2, y + this.beast.height / 2).setRotation(f.face < 0 ? -pitch : pitch);
    this.beast.setAlpha(this.flash > 0 && Math.floor(t * 16) % 2 === 0 ? 0.55 : 1);

    // A bote shows itself: a mark at the edge she comes from and a line along the floor she will run, until she is in the view.
    const threat = f.stage === 'bote' ? f.threat : undefined;
    const inView = f.x > camX + 24 && f.x < camX + VIEW - 24;
    const show = threat !== undefined && !(threat.running && inView) && (t * 5) % 1 < 0.65;
    this.warn.setVisible(show);
    this.lane.setVisible(show);
    if (threat) {
      const row = GROUND_Y - FLOORS[threat.floor]! - 18;
      this.warn.setPosition(threat.from === 'ahead' ? camX + VIEW - 11 : camX + 11, row).setRotation(threat.from === 'ahead' ? Math.PI / 2 : -Math.PI / 2);
      this.lane.setPosition(camX, row);
    }

    // The rod, its line and the steak. In her mouth it does not show.
    this.line.clear();
    const fishing = info.hand !== undefined && info.nose !== undefined && f.stage !== 'reel' && f.stage !== 'back' && !f.flat && f.stage !== 'drop' && f.stage !== 'away';
    // Once she has it, it lies under her nose while she stares him down.
    const guarded = f.stage === 'back';
    this.steak.setVisible(fishing || guarded);
    if (guarded) this.steak.setPosition(Math.round(f.x + f.face * STEAK_AHEAD), GROUND_Y - f.up - this.steak.height + 1);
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
    if (learning && (f.stage === 'stalk' || f.stage === 'point') && f.pattern.kind === 'opening') hint = STR.jaguar.watch;
    else if (learning && (f.stage === 'cast' || f.stage === 'leap' || f.stage === 'back')) hint = STR.jaguar.stomp;
    else if (this.missed > 0) hint = STR.boss.again;
    this.hint.setText(hint).setVisible(hint !== '' && Math.floor(t * 4) % 4 !== 0);
    this.hintBand.setVisible(hint !== '');
    this.hintBand.height = hint.includes('\n') ? 28 : 17;

    // Beaten: she bucks him off, he goes over her tail and out of the picture, and she has her steak.
    if (f.stage === 'down' && !this.thrown) {
      const img = this.scene.add.image(helmet.x, GROUND_Y - helmet.up + 24, ATLAS, 'stand-thrown').setDepth(DEPTH.hero - 0.3);
      // Over her tail, whichever way she faces.
      this.thrown = { img, vx: -70 * f.face, vy: -250 };
    }
    if (this.thrown) {
      const b = this.thrown;
      b.vy += 520 * dt;
      b.img.x += b.vx * dt;
      b.img.y += b.vy * dt;
      b.img.rotation -= 7 * dt * Math.sign(-b.vx);
    }

    this.pips.forEach((pip, i) => pip.setFillStyle(i < f.hp ? 0xff5a4a : 0x2a2048));
    this.ui.follow(camX);
  }
}

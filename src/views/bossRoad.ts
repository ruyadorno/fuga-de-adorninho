import type Phaser from 'phaser';
import { VIEW } from '../config';
import type { TruckFight } from '../game/bossRoad';
import { STR } from '../strings';
import { TRUCK } from '../tuning';
import { ROAD_DEPTH, type RoadView, thingAtlas } from './road';
import { INK, Layer } from './ui';

/** Where on the lorry's picture things are, from its tail and from the road. */
const STACK_X = 99;
const CAB_X = 122;
const CAB_UP = 70;

/**
 * The lorry fight on screen. The road's own view draws the lorry and what he throws, as
 * it draws all traffic. This adds what makes it a boss: which picture the lorry wears,
 * smoke and soot, the arrow over the cap, the hint, and how many hits he has left. What
 * the fechada and the stretches show (the lorry leaning with its indicator on, the coach
 * that rocks and blinks, the plaza's sign and canopy) is traffic, and the road's view draws
 * it. The fechada's own mark is here: arrows that run along the roof before the hole.
 */

/** How many arrows run along the roof before a hole, how far apart, and how far the last is from its end. */
const ARROWS = 4;
const ARROW_GAP = 26;
const ARROW_END = 16;
const ARROW_KEY = 'fechada-arrow';

/** Two chevrons pointing along the road, amber on dark: sprint. Drawn once. */
function arrowTexture(scene: Phaser.Scene): string {
  if (scene.textures.exists(ARROW_KEY)) return ARROW_KEY;
  const g = scene.make.graphics();
  const chevron = (x: number, y: number, w: number): void => {
    for (let row = 0; row < 9; row++) g.fillRect(x + 4 - Math.abs(4 - row), y + row, w, 1);
  };
  for (const at of [0, 7]) {
    g.fillStyle(0x140c2c);
    chevron(at, 0, 5);
    chevron(at, 2, 5);
    g.fillStyle(0xffc21a);
    chevron(at + 1, 1, 3);
  }
  g.generateTexture(ARROW_KEY, 17, 11);
  g.destroy();
  return ARROW_KEY;
}

export class TruckView {
  private arrow: Phaser.GameObjects.Image;
  private hint: Phaser.GameObjects.BitmapText;
  private hintBand: Phaser.GameObjects.Rectangle;
  private pips: Phaser.GameObjects.Rectangle[] = [];
  /** The arrows along the roof before each hole of the fechada. */
  private marks: Phaser.GameObjects.Image[] = [];
  /** His name and his lives, at the top of the view. */
  readonly ui: Layer;
  private atlas: string;
  private flash = 0;
  private missed = 0;
  private puff = 0;
  private frame = '';

  constructor(
    private scene: Phaser.Scene,
    private fight: TruckFight,
    private road: RoadView,
  ) {
    this.atlas = thingAtlas(road.light);
    this.arrow = scene.add.image(0, 0, 'objects', 'land-arrow').setOrigin(0.5, 1).setDepth(ROAD_DEPTH.marker).setVisible(false);
    const arrow = arrowTexture(scene);
    for (let i = 0; i < Math.max(...TRUCK.shove.gaps) * ARROWS; i++) this.marks.push(scene.add.image(0, 0, arrow).setOrigin(1, 1).setDepth(ROAD_DEPTH.marker).setVisible(false));
    this.ui = new Layer(scene, 44);
    this.ui.text(196, 8, STR.boss.name, INK.white, 'tiny', 1);
    for (let i = 0; i < TRUCK.hp; i++) {
      this.pips.push(this.ui.add(scene.add.rectangle(200 + i * 11, 8, 8, 7, 0xff5a4a).setOrigin(0, 0).setStrokeStyle(1, 0xffffff, 0.8)));
    }
    // The hint sits on a dark band up in the sky, clear of the roofs and of the lorry.
    this.hintBand = this.ui.add(scene.add.rectangle(0, 24, VIEW, 17, INK.dark, 0.78).setOrigin(0, 0), 43.5);
    this.hint = this.ui.text(VIEW / 2, 29, '', INK.yellow);
  }

  /** Call when he has landed on the cap. */
  hurt(): void {
    this.flash = 1.2;
    const l = this.fight.lorry;
    for (let i = 0; i < 5; i++) this.cloud(l.x + CAB_X - 14 + i * 6, l.road - CAB_UP - 6 + (i % 2) * 8, 'soot', l.v - 40 - i * 12, 1100);
  }

  /** Call when the cap went by and nobody landed on it, so the hint comes back for the next try. */
  miss(): void {
    this.missed = 1.6;
  }

  update(dt: number, camX: number, back: number): void {
    const f = this.fight;
    const l = f.lorry;
    const t = this.scene.time.now / 1000;
    const x = l.x - l.v * back;
    this.flash = Math.max(0, this.flash - dt);
    this.missed = Math.max(0, this.missed - dt);

    // The picture: sooty after a hit and for good once beaten, arm up for a moment at each throw.
    const frame = f.stage === 'down' || f.stage === 'reel' ? 'hit' : f.sinceThrow < 0.4 ? 'throw' : 'drive';
    if (frame !== this.frame) {
      this.frame = frame;
      this.road.paint(l.index, frame);
    }

    // The arrow bobs over the cap while the lorry is within reach.
    const capX = x + STACK_X;
    const open = (f.stage === 'near' || f.stage === 'away') && capX > camX + 8 && capX < camX + VIEW - 8;
    this.arrow.setVisible(open);
    if (open) this.arrow.setPosition(Math.round(capX), l.solids[1]!.y - 6 + Math.sin(t * 9) * 3);

    // The fechada: arrows run along the roof of the coach before each hole he is not over yet, toward the hole.
    this.marks.forEach((m, i) => {
      const gap = f.stage === 'shove' ? f.gaps[Math.floor(i / ARROWS)] : undefined;
      const v = gap && gap.left === undefined ? f.sim.traffic!.vehicles[gap.index - 1] : undefined;
      const roof = v?.solids[0];
      const n = i % ARROWS;
      const on = roof !== undefined && (t * 7 + (ARROWS - n)) % ARROWS < 2.4;
      m.setVisible(on);
      if (on) m.setPosition(Math.round(roof.x - v!.v * back + roof.w - ARROW_END - (ARROWS - 1 - n) * ARROW_GAP), roof.y - 3);
    });

    // What to do, in words, until he has shown he knows: the first hit scored.
    const learning = f.hp === TRUCK.hp;
    let hint = '';
    // The first thing he throws is still to come: the opening of the first round.
    if (learning && f.stage === 'ahead' && f.thrown === 0) hint = STR.truck.dodge;
    else if (f.stage === 'near' && learning) hint = STR.truck.stomp;
    else if (this.missed > 0) hint = STR.boss.again;
    this.hint.setText(hint).setVisible(hint !== '' && Math.floor(t * 4) % 4 !== 0);
    this.hintBand.setVisible(hint !== '');

    // The stack smokes all the time, darker with each hit. Once beaten, the whole cab does.
    const damage = TRUCK.hp - f.hp;
    this.puff -= dt * (1 + damage * 0.8 + (f.stage === 'down' ? 5 : 0));
    if (this.puff <= 0 && x > camX - 180 && x < camX + VIEW + 20) {
      this.puff = 0.22;
      const down = f.stage === 'down';
      const fromCab = down && Math.random() < 0.6;
      this.cloud(x + (fromCab ? CAB_X - 10 + Math.random() * 20 : STACK_X), fromCab ? l.road - CAB_UP : l.solids[1]!.y - 2, damage > 0 ? 'soot' : 'puff', l.v - 70, down ? 1200 : 700, down ? 1 : 0.45 + damage * 0.12);
    }

    this.pips.forEach((p, i) => p.setFillStyle(i < f.hp ? 0xff5a4a : 0x2a2048));
    this.ui.follow(camX);
  }

  /** A cloud that is left behind by the lorry, rising and fading. `v` is how fast it goes along the road. */
  private cloud(x: number, y: number, picture: 'puff' | 'soot', v: number, life: number, size = 1): void {
    const s = this.scene.add
      .image(x, y, this.atlas, picture)
      .setDepth(ROAD_DEPTH.near + 0.3)
      .setScale(size * 0.5)
      .setAlpha(0.9);
    this.scene.tweens.add({ targets: s, y: y - 14 - Math.random() * 12, x: x + (v * life) / 1000, scale: size * 1.2, alpha: 0, duration: life, onComplete: () => s.destroy() });
  }
}

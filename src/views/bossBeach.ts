import type Phaser from 'phaser';
import { VIEW } from '../config';
import { DIGGER, type DiggerFight, type DiggerPose, isThrown } from '../game/bossBeach';
import { DUCK_CLEARANCE } from '../game/hazards-phase1';
import { GROUND_Y } from '../levels/testTrack';
import { STR } from '../strings';
import type { BeachView } from './beach';
import ART from './escavadeira.json';
import { DEPTH } from './objects';
import { thingAtlas } from './road';
import { INK, Layer } from './ui';

/** Where things are in each picture: the middle of the boss's head, and the row of the sand. */
const INFO = ART as Record<string, { seat: number; feet: number; stack?: number[] }>;
/** The ages of a puff of smoke, as pictures (tools/art/excavator.py). */
const PUFFS = 4;
/** The tyre and the spanner are the lorry driver's own, in the light they were painted for his fight. */
const THROWN = thingAtlas('dawn');
/** How far apart the links of the chain are drawn. */
const LINK = 6;
const ATLAS = 'escavadeira';
const BIG: Record<DiggerPose, string> = { carry: 'drive0', reach: 'reach', bite: 'bite', raise: 'raise', stuck: 'stuck', hit: 'hit', 'hammer-up': 'breaker-up', 'hammer-down': 'breaker-down' };
const RED = 0xff5a4a;
const PIP_OFF = 0x2a2048;

/**
 * The final fight on screen: the excavator on the sand behind his lane, flushed red once it
 * has broken down, the small one that drives out of it, the marks where the bucket will come
 * down, the waves of sand, the ball on its chain, what the driver throws, the mark at the edge
 * something will pass from, the arrow over the hard hat, the hint, and nine lives in three
 * groups. It only draws what the fight says.
 */
export class DiggerView {
  private big: Phaser.GameObjects.Image;
  private small: Phaser.GameObjects.Image;
  private marks: Array<{ band: Phaser.GameObjects.Rectangle; arrow: Phaser.GameObjects.Image }> = [];
  private waves: Phaser.GameObjects.Image[] = [];
  private ball: Phaser.GameObjects.Image;
  private links: Phaser.GameObjects.Image[] = [];
  private thrown: Phaser.GameObjects.Image[] = [];
  /** Smoke from the exhaust: each puff with its age, how far it has risen and trailed, and how fast it trails. */
  private puffs: Array<{ img: Phaser.GameObjects.Image; age: number; up: number; back: number; speed: number }> = [];
  private sinceBurst = 0;
  private coughs = 0;
  private arrow: Phaser.GameObjects.Image;
  private warn: Phaser.GameObjects.Image;
  private lane: Phaser.GameObjects.Rectangle;
  private hint: Phaser.GameObjects.BitmapText;
  private hintBand: Phaser.GameObjects.Rectangle;
  private pips: Phaser.GameObjects.Rectangle[] = [];
  /** His name and his lives, at the top of the view. */
  readonly ui: Layer;
  private flash = 0;
  private missed = 0;
  private refilled = 0;

  constructor(
    private scene: Phaser.Scene,
    private fight: DiggerFight,
    private beach: BeachView,
  ) {
    this.big = scene.add.image(0, 0, ATLAS, 'big-drive0').setOrigin(0, 0).setDepth(DEPTH.hero - 0.4);
    this.small = scene.add.image(0, 0, ATLAS, 'mini-run0').setOrigin(0, 0).setDepth(DEPTH.hero - 0.3).setVisible(false);
    this.ball = scene.add.image(0, 0, ATLAS, 'bola').setOrigin(0.5, 0.5).setDepth(DEPTH.hero - 0.1).setVisible(false);
    this.arrow = scene.add.image(0, 0, 'objects', 'land-arrow').setOrigin(0.5, 1).setDepth(DEPTH.front).setVisible(false);
    this.warn = scene.add.image(0, 0, 'objects', 'land-arrow').setOrigin(0.5, 0.5).setDepth(DEPTH.front + 1).setVisible(false);
    this.lane = scene.add.rectangle(0, 0, VIEW, 3, RED, 0.8).setOrigin(0, 0.5).setDepth(DEPTH.front + 1).setVisible(false);
    this.ui = new Layer(scene, 44);
    // Nine lives, three to a machine.
    this.ui.text(158, 8, STR.digger.name, INK.white, 'tiny', 1);
    for (let i = 0; i < DIGGER.hp; i++) {
      const x = 162 + i * 8 + Math.floor(i / 3) * 3;
      this.pips.push(this.ui.add(scene.add.rectangle(x, 8, 6, 7, RED).setOrigin(0, 0).setStrokeStyle(1, 0xffffff, 0.8)));
    }
    this.hintBand = this.ui.add(scene.add.rectangle(0, 20, VIEW, 28, INK.dark, 0.78).setOrigin(0, 0), 43.5);
    this.hint = this.ui.text(VIEW / 2, 24, '', INK.yellow).setCenterAlign().setLineSpacing(3);
  }

  /**
   * Dark smoke out of the exhaust of the big machine, where it is drawn now. `pace` is how hard
   * it smokes: nothing while it is whole, in coughs of two once it has broken down. The plume
   * stays with the machine and leans back the way they have come.
   */
  private smoke(dt: number, pace: number): void {
    const S = DIGGER.smoke;
    const info = INFO[this.big.frame.name];
    const stack = info?.stack;
    if (!info || !stack) return;
    // The fight runs to the right, so what it leaves behind trails to the left, over the machine.
    const behind = -1;
    for (const p of this.puffs) {
      if (!p.img.visible) continue;
      p.age += dt;
      if (p.age >= S.life) {
        p.img.setVisible(false);
        continue;
      }
      const k = p.age / S.life;
      p.up += S.rise * dt * (1 - 0.5 * k);
      p.back += p.speed * dt;
      p.img
        .setFrame(`fumo-${Math.min(PUFFS - 1, Math.floor((k / S.grown) * PUFFS))}`)
        .setAlpha(Math.min(1, (1 - k) / S.fade))
        .setPosition(Math.round(this.big.x + stack[0]! + behind * p.back), Math.round(this.big.y + stack[1]! - 2 - p.up));
    }
    if (pace <= 0) return;
    this.sinceBurst += dt * pace;
    // A cough is two puffs: the second leaves `gap` after the first.
    const due = this.coughs % 2 === 0 ? S.every : S.gap;
    if (this.sinceBurst < due) return;
    this.sinceBurst = 0;
    this.coughs++;
    let puff = this.puffs.find((p) => !p.img.visible);
    if (!puff) {
      puff = { img: this.scene.add.image(0, 0, ATLAS, 'fumo-0').setDepth(DEPTH.hero - 0.35), age: 0, up: 0, back: 0, speed: 0 };
      this.puffs.push(puff);
    }
    puff.age = puff.up = puff.back = 0;
    puff.speed = S.back + (this.coughs % 2 === 0 ? S.sway : -S.sway);
    puff.img.setFrame('fumo-0').setAlpha(1).setVisible(true).setPosition(this.big.x + stack[0]!, this.big.y + stack[1]! - 2);
  }

  /** Call when he has dived on the hard hat. */
  hurt(): void {
    this.flash = 1.2;
  }

  /** Call when the bucket pulled free and nobody landed on the hat, so the hint comes back for the next try. */
  miss(): void {
    this.missed = 1.6;
  }

  /** Call when a fall has put the fight back to its last checkpoint: the lives the boss has again blink. */
  back(): void {
    this.refilled = 1.6;
  }

  /** Call when the bucket has bitten a hole out of the lane. */
  dug(x0: number, x1: number): void {
    this.beach.dig(x0, x1);
  }

  update(dt: number, camX: number): void {
    const f = this.fight;
    const t = this.scene.time.now / 1000;
    this.flash = Math.max(0, this.flash - dt);
    this.missed = Math.max(0, this.missed - dt);
    this.refilled = Math.max(0, this.refilled - dt);
    const blink = this.flash > 0 && Math.floor(t * 16) % 2 === 0 ? 0.55 : 1;
    const place = (img: Phaser.GameObjects.Image, frame: string, x: number, face: number): void => {
      const info = INFO[frame]!;
      img.setFrame(frame).setFlipX(face > 0);
      // Mirrored, the seat is as far from the right edge of the picture as it was from the left.
      img.setPosition(Math.round(x - (face > 0 ? img.width - info.seat : info.seat)), GROUND_Y - info.feet);
    };

    // The big machine: fighting, or left where it stopped once the small one is out of it.
    if (f.mini) {
      place(this.big, 'big-wreck', f.wreck ?? f.x, -1);
      this.big.setAlpha(1);
    } else {
      let frame = BIG[f.pose];
      if (frame === 'drive0') frame = `drive${Math.floor(t * 8) % 2}`;
      // Em pane: it flushes red, on and off.
      const red = f.phase === 1 && (t * 4) % 1 < 0.5;
      // Turned round to sweep from behind, it has pictures of its own: its lettering is not mirrored.
      place(this.big, `big-${frame}${f.face > 0 ? '-r' : ''}${red ? '-red' : ''}`, f.x, -1);
      this.big.setAlpha(blink);
    }

    this.smoke(dt, f.mini ? DIGGER.smoke.wreck : f.phase === 1 ? 1 : 0);

    // The small one.
    this.small.setVisible(f.mini);
    if (f.mini) {
      let frame = `run${Math.floor(t * 10) % 2}`;
      if (f.stage === 'stuck') frame = 'stall';
      else if (f.stage === 'reel' || f.stage === 'down') frame = 'hit';
      else if (f.pass?.what === 'spin') frame = f.pass.low ? 'sweep' : 'spin';
      place(this.small, `mini-${frame}`, f.x, f.face);
      this.small.setAlpha(blink);
    }

    // Where the bucket will come down: a band on the sand and an arrow over it.
    const on = (t * 5) % 1 < 0.65;
    f.marks.forEach(([x0, x1], i) => {
      const m = (this.marks[i] ??= {
        band: this.scene.add.rectangle(0, 0, 1, 4, RED, 0.85).setOrigin(0, 0).setDepth(DEPTH.front + 1),
        arrow: this.scene.add.image(0, 0, 'objects', 'land-arrow').setOrigin(0.5, 1).setDepth(DEPTH.front + 1),
      });
      m.band.setPosition(x0, GROUND_Y).setSize(x1 - x0, 4).setVisible(on);
      m.arrow.setPosition(Math.round((x0 + x1) / 2), GROUND_Y - 30 + Math.sin(t * 9) * 3).setVisible(on);
    });
    for (let i = f.marks.length; i < this.marks.length; i++) {
      this.marks[i]!.band.setVisible(false);
      this.marks[i]!.arrow.setVisible(false);
    }

    // The waves of sand from the hammer.
    const waves = f.sim.hazards.filter((h) => h.kind.name === 'vaga' && !h.spent);
    waves.forEach((h, i) => {
      const img = (this.waves[i] ??= this.scene.add.image(0, 0, ATLAS, 'vaga-0').setOrigin(0, 1).setDepth(DEPTH.thing));
      img.setFrame(`vaga-${Math.floor(t * 8) % 2}`).setPosition(Math.round(h.x), GROUND_Y + 1).setVisible(true);
    });
    for (let i = waves.length; i < this.waves.length; i++) this.waves[i]!.setVisible(false);

    // The ball, and its chain from the top of the body at the back: taut while it hangs, slack on the sand once it is thrown.
    const ball = f.ball;
    this.ball.setVisible(ball !== undefined);
    let links = 0;
    if (ball) {
      const top = ball.y - 11;
      this.ball.setPosition(Math.round(ball.x), Math.round(ball.y));
      const x0 = f.x + DIGGER.ball.anchor[0];
      const y0 = GROUND_Y - DIGGER.ball.anchor[1];
      const far = Math.hypot(ball.x - x0, top - y0);
      // The further out, the more of it lies on the sand.
      const sag = Math.max(0, Math.min(1, (far - 110) / 90));
      const at = (k: number): [number, number] => {
        const straight = y0 + (top - y0) * k;
        return [x0 + (ball.x - x0) * k, Math.min(GROUND_Y - 3, straight + (GROUND_Y - 3 - straight) * sag * Math.min(1, Math.sin(k * Math.PI) * 2.4))];
      };
      // A link every few pixels along the chain, however it hangs.
      let [px, py] = at(0);
      let owed = LINK / 2;
      for (let n = 1; n <= 120 && links < 70; n++) {
        const [x, y] = at(n / 120);
        let d = Math.hypot(x - px, y - py);
        while (d >= owed && links < 70) {
          px += ((x - px) * owed) / d;
          py += ((y - py) * owed) / d;
          d -= owed;
          owed = LINK;
          const img = (this.links[links] ??= this.scene.add.image(0, 0, ATLAS, 'elo').setOrigin(0.5, 0.5).setDepth(DEPTH.hero - 0.2));
          img.setPosition(Math.round(px), Math.round(py)).setVisible(true);
          links++;
        }
        owed -= d;
        px = x;
        py = y;
      }
    }
    for (let i = links; i < this.links.length; i++) this.links[i]!.setVisible(false);

    // What the small machine's driver throws: the lorry driver's tyre and spanner.
    const thrown = f.sim.hazards.filter((h) => isThrown(h) && !h.spent);
    thrown.forEach((h, i) => {
      const img = (this.thrown[i] ??= this.scene.add.image(0, 0, THROWN, 'spanner').setOrigin(0.5, 0.5).setDepth(DEPTH.thing + 0.2));
      const tyre = h.kind.name === 'lancado-tyre';
      img.setFrame(tyre ? `tyre-${Math.floor(t * 12) % 2}` : 'spanner').setRotation(tyre ? 0 : -t * 9);
      img.setPosition(Math.round(h.x + h.kind.w / 2), Math.round(h.y - h.kind.h / 2)).setVisible(true);
    });
    for (let i = thrown.length; i < this.thrown.length; i++) this.thrown[i]!.setVisible(false);

    // Something through the lane shows itself: a mark at the edge it comes from, and a line at its height.
    const pass = f.pass;
    const show = pass !== undefined && pass.phase === 'tell' && on;
    this.warn.setVisible(show);
    this.lane.setVisible(show);
    if (pass) {
      const row = pass.low ? GROUND_Y - 10 : GROUND_Y - DUCK_CLEARANCE - 14;
      this.warn.setPosition(pass.from === 'ahead' ? camX + VIEW - 11 : camX + 11, row).setRotation(pass.from === 'ahead' ? Math.PI / 2 : -Math.PI / 2);
      this.lane.setPosition(camX, row);
    }

    // The arrow bobs over the hard hat while it can be dived on.
    const hat = f.hat;
    const open = f.stage === 'stuck' && hat.x > camX + 8 && hat.x < camX + VIEW - 8;
    this.arrow.setVisible(open);
    if (open) this.arrow.setPosition(Math.round(hat.x), GROUND_Y - hat.up - 5 + Math.sin(t * 9) * 3);

    // What to do, in words, until he has shown he knows: the first hit scored.
    let hint = '';
    if (f.hp === DIGGER.hp && (f.stage === 'aim' || f.stage === 'stuck')) hint = STR.digger.step;
    else if (this.missed > 0) hint = STR.boss.again;
    this.hint.setText(hint).setVisible(hint !== '' && Math.floor(t * 4) % 4 !== 0);
    this.hintBand.setVisible(hint !== '');
    this.hintBand.height = hint.includes('\n') ? 28 : 17;

    const again = this.refilled > 0 && Math.floor(t * 8) % 2 === 0;
    this.pips.forEach((pip, i) => pip.setFillStyle(i >= f.hp ? PIP_OFF : again && i >= f.hp - 3 ? 0xffffff : RED));
    this.ui.follow(camX);
  }
}

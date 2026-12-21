import type Phaser from 'phaser';
import { sfx } from '../audio/sfx';
import type { PhaseResult } from '../game/sim';
import { STR } from '../strings';
import { INK, Layer } from './ui';

const LINE_EVERY = 0.42; // seconds between lines appearing

function clock(seconds: number): string {
  const s = Math.floor(seconds);
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
}

/** The end of phase count-up: time, bonuses, flowers, total. One line appears at a time. */
export class Tally {
  readonly ui: Layer;
  private lines: Array<Array<Phaser.GameObjects.GameObject & { setVisible(v: boolean): unknown }>> = [];
  private shown = 0;
  private rewardLine = -1;
  /** Called when the line for the extra life appears, so the scene can count it on the frame. */
  onReward?: () => void;
  private timer = 0.2;

  /** `reward` is the number of lives handed over for clearing the phase: it gets a line of its own. */
  constructor(scene: Phaser.Scene, r: PhaseResult, title: string = STR.tally.title, reward = 0) {
    const ui = new Layer(scene, 48);
    this.ui = ui;
    const x0 = 34;
    const x1 = 206;
    ui.panel(24, 34, 192, reward > 0 ? 156 : 142);
    ui.text(120, 44, title, INK.yellow);
    const line = (y: number, label: string, value: string, tint: number = INK.white): void => {
      this.lines.push([ui.text(x0, y, label, tint, 'arcade', 0), ui.text(x1, y, value, tint, 'arcade', 1)]);
    };
    line(66, STR.tally.time, clock(r.time));
    line(82, STR.tally.timeBonus, String(r.timeBonus));
    line(98, `${STR.tally.lifeBonus} x${r.lives}`, String(r.lifeBonus));
    const flowers = [ui.text(x0, 116, STR.tally.flowers, INK.pink, 'arcade', 0)];
    for (let i = 0; i < r.hibiscusTotal; i++) {
      const found = i < r.hibiscus;
      const img = scene.add.image(x1 - 8 - (r.hibiscusTotal - 1 - i) * 20, 120, 'hibiscus');
      if (!found) img.setTint(0x4a4070).setAlpha(0.9);
      flowers.push(ui.add(img) as never);
    }
    // A boss fight has no flowers to count.
    if (r.hibiscusTotal > 0) this.lines.push(flowers);
    else flowers[0]!.setVisible(false);
    const totalY = r.hibiscusTotal > 0 ? 142 : 124;
    line(totalY, STR.tally.total, String(r.total), INK.yellow);
    if (reward > 0) {
      this.rewardLine = this.lines.length;
      this.lines.push([ui.text(x0, totalY + 18, STR.tally.lifeReward, INK.pink, 'arcade', 0), ui.text(x1, totalY + 18, `+${reward}`, INK.pink, 'arcade', 1)]);
    }
    ui.legend([{ intents: ['sprint'], text: STR.tally.next }]);
    for (const l of this.lines) for (const o of l) o.setVisible(false);
  }

  /** True once every line is on screen. */
  get complete(): boolean {
    return this.shown >= this.lines.length;
  }

  update(dt: number): void {
    if (this.complete) return;
    this.timer -= dt;
    if (this.timer > 0) return;
    this.timer = LINE_EVERY;
    this.reveal();
  }

  /** Shows everything at once, for a player in a hurry. */
  finish(): void {
    while (!this.complete) this.reveal();
  }

  private reveal(): void {
    for (const o of this.lines[this.shown]!) o.setVisible(true);
    const rewarded = this.shown === this.rewardLine;
    this.shown++;
    if (rewarded) this.onReward?.();
    sfx(rewarded ? 'extraLife' : this.complete ? 'confirm' : 'tick');
  }
}

/** A small counter that drops in when a hibiscus is picked: one flower lit for each found. */
export class FlowerCounter {
  private ui: Layer;
  private slots: Phaser.GameObjects.Image[] = [];
  private timer = 0;
  private parts: Array<{ setVisible(v: boolean): unknown }> = [];

  constructor(scene: Phaser.Scene, total: number) {
    this.ui = new Layer(scene, 44);
    const w = total * 20 + 10;
    const x = 120 - w / 2;
    const bg = this.ui.add(scene.add.rectangle(x, 22, w, 24, INK.dark, 0.85).setOrigin(0, 0).setStrokeStyle(1, 0xff7ab0, 1));
    this.parts.push(bg);
    for (let i = 0; i < total; i++) {
      const img = this.ui.add(scene.add.image(x + 15 + i * 20, 34, 'hibiscus'));
      this.slots.push(img);
      this.parts.push(img);
    }
    this.hide();
  }

  show(found: number): void {
    this.slots.forEach((s, i) => {
      if (i < found) s.clearTint().setAlpha(1);
      else s.setTint(0x2a2048).setAlpha(0.7);
    });
    for (const p of this.parts) p.setVisible(true);
    this.timer = 2;
  }

  private hide(): void {
    for (const p of this.parts) p.setVisible(false);
  }

  update(dt: number, camX: number): void {
    this.ui.follow(camX);
    if (this.timer <= 0) return;
    this.timer -= dt;
    if (this.timer <= 0) this.hide();
  }
}

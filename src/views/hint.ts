import type Phaser from 'phaser';
import { VIEW } from '../config';
import { INK, Layer } from './ui';

/** A line of advice on a dark band, with a small picture of what it is about if there is one. It goes away by itself. */
export class Hint {
  private ui: Layer;
  private parts: Array<{ setVisible(v: boolean): unknown }> = [];
  private left: number;

  constructor(scene: Phaser.Scene, text: string, picture: string | undefined, seconds: number, y = 92) {
    this.left = seconds;
    this.ui = new Layer(scene, 44);
    // The text may run over two lines: the band grows with it and the picture stays level with its middle.
    const label = scene.add.bitmapText(0, y + 5, 'arcade', text).setTint(INK.yellow).setCenterAlign();
    const lines = text.split('\n').length;
    const height = 18 + (lines - 1) * 11;
    label.setLineSpacing(3);
    const icon = picture === undefined ? undefined : scene.add.image(0, y + Math.round(height / 2), picture);
    const lead = icon ? icon.width + 5 : 0;
    const x = Math.round((VIEW - lead - label.width) / 2);
    if (icon) icon.x = x + icon.width / 2;
    label.x = x + lead;
    this.parts = [this.ui.add(scene.add.rectangle(0, y, VIEW, height, INK.dark, 0.78).setOrigin(0, 0), 43.5), this.ui.add(label)];
    if (icon) this.parts.push(this.ui.add(icon));
  }

  /** Takes it away now, to make room for the next one. */
  hide(): void {
    this.left = 0;
    for (const p of this.parts) p.setVisible(false);
  }

  update(dt: number, camX: number): void {
    if (this.left <= 0) return;
    this.left -= dt;
    this.ui.follow(camX);
    if (this.left <= 0) for (const p of this.parts) p.setVisible(false);
  }
}

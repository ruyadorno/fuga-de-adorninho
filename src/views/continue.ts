import type Phaser from 'phaser';
import { STR } from '../strings';
import { INK, Layer } from './ui';

export type OverChoice = 'continue' | 'end';

const CHOICES: readonly OverChoice[] = ['continue', 'end'];

/**
 * What a game over offers: go on from the last checkpoint with the score back at
 * zero, or end the game here and keep the score for the board.
 */
export class ContinueMenu {
  readonly ui: Layer;
  private labels: Phaser.GameObjects.BitmapText[];
  private cursor: Phaser.GameObjects.BitmapText;
  private selected = 0;

  constructor(scene: Phaser.Scene, fromCheckpoint: boolean) {
    const ui = new Layer(scene, 48);
    this.ui = ui;
    ui.shade(0.5);
    ui.panel(24, 50, 192, 126);
    ui.text(120, 60, STR.over.title, INK.yellow);
    this.labels = [ui.text(62, 84, STR.over.continue, INK.white, 'arcade', 0), ui.text(62, 130, STR.over.end, INK.white, 'arcade', 0)];
    ui.text(62, 97, fromCheckpoint ? STR.over.fromCheckpoint : STR.over.fromStart, INK.dim, 'tiny', 0);
    ui.text(62, 107, STR.over.scoreReset, INK.dim, 'tiny', 0);
    ui.text(62, 143, STR.over.keepScore, INK.dim, 'tiny', 0);
    this.cursor = ui.text(48, 84, '>', INK.yellow, 'arcade', 0);
    ui.legend([
      { intents: ['duck', 'jump'], text: STR.over.choose },
      { intents: ['sprint'], text: STR.over.ok },
    ]);
    this.paint();
  }

  get choice(): OverChoice {
    return CHOICES[this.selected]!;
  }

  /** There are two lines, so either button moves to the other one. */
  move(): void {
    this.selected = 1 - this.selected;
    this.paint();
  }

  update(time: number): void {
    this.cursor.alpha = Math.floor(time / 240) % 2 === 0 ? 1 : 0.5;
  }

  private paint(): void {
    this.labels.forEach((l, i) => l.setTint(i === this.selected ? INK.yellow : INK.white));
    this.cursor.y = this.labels[this.selected]!.y;
  }
}

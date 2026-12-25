import type Phaser from 'phaser';
import { STR } from '../strings';
import { INK, Layer } from './ui';

export type OverChoice = 'continue' | 'share' | 'end';

const LEFT = 56;
/** Where each choice's name is; what it does is in small letters under it. */
const TOP: Readonly<Record<OverChoice, number>> = { continue: 54, share: 96, end: 148 };
const SMALL = 13;
const LINE = 10;

/**
 * What a game over offers: go on from the last checkpoint with the score back at zero, do the
 * same but keep the score for the board and share it first, or keep it, share it and end the
 * game here. A game that does not count (begun by a shortcut in the address) has no score to
 * keep, and says so.
 */
export class ContinueMenu {
  readonly ui: Layer;
  private labels: Phaser.GameObjects.BitmapText[];
  private cursor: Phaser.GameObjects.BitmapText;
  private selected = 0;
  private readonly choices: readonly OverChoice[];

  constructor(scene: Phaser.Scene, fromCheckpoint: boolean, counts: boolean) {
    this.choices = counts ? ['continue', 'share', 'end'] : ['continue', 'end'];
    const ui = new Layer(scene, 48);
    this.ui = ui;
    ui.shade(0.5);
    ui.panel(20, 20, 200, 168);
    ui.text(120, 32, STR.over.title, INK.yellow);
    const about: Readonly<Record<OverChoice, readonly string[]>> = {
      continue: [fromCheckpoint ? STR.over.fromCheckpoint : STR.over.fromStart, STR.over.scoreReset],
      share: [STR.over.shareScore, STR.over.shareGoOn, STR.over.scoreReset],
      end: counts ? [STR.over.shareScore, STR.over.shareEnd] : [STR.over.notFromTitle, STR.over.notKept],
    };
    this.labels = this.choices.map((choice) => {
      about[choice].forEach((line, i) => ui.text(LEFT, TOP[choice] + SMALL + i * LINE, line, INK.dim, 'tiny', 0));
      return ui.text(LEFT, TOP[choice], STR.over[choice], INK.white, 'arcade', 0);
    });
    this.cursor = ui.text(LEFT - 14, TOP.continue, '>', INK.yellow, 'arcade', 0);
    ui.legend([
      { intents: ['duck', 'jump'], text: STR.over.choose },
      { intents: ['sprint'], text: STR.over.ok },
    ]);
    this.paint();
  }

  get choice(): OverChoice {
    return this.choices[this.selected]!;
  }

  /** The buttons move the way their arrows point: 1 goes down the list, -1 goes up. */
  move(step: number): void {
    this.selected = (this.selected + step + this.choices.length) % this.choices.length;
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

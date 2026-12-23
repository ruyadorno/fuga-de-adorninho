import Phaser from 'phaser';
import { music } from '../audio/music';
import { sfx } from '../audio/sfx';
import { THEME } from '../audio/songs';
import { VIEW } from '../config';
import { BOARD_SHOWN, type ScoreEntry, shortDate } from '../game/leaderboard';
import { intents } from '../input/intents';
import { storage } from '../storage';
import { STR } from '../strings';
import { fitCamera } from '../view';
import { Backdrop } from '../views/backdrop';
import { INK, Layer } from '../views/ui';

/** The board: the ten best runs on this device. A run outside the ten is shown below with its rank. */
export class ScoresScene extends Phaser.Scene {
  private mine: Phaser.GameObjects.BitmapText[] = [];
  private age = 0;

  constructor() {
    super('Scores');
  }

  create(data: { rank?: number; entry?: ScoreEntry }): void {
    fitCamera(this).setBackgroundColor('#120e16');
    Backdrop.endless(this, 'street').update(0);
    const ui = new Layer(this);
    ui.shade(0.78);
    ui.text(VIEW / 2, 16, STR.scores.title, INK.yellow);
    this.mine = [];
    this.age = 0;

    const row = (y: number, rank: number, e: ScoreEntry, highlight: boolean): void => {
      const tint = highlight ? INK.yellow : rank <= 3 ? INK.white : INK.dim;
      const cells = [
        ui.text(42, y, String(rank), tint, 'arcade', 1),
        ui.text(52, y, e.name, tint, 'arcade', 0),
        ui.text(88, y, String(e.score).padStart(6, '0'), tint, 'arcade', 0),
        ui.text(150, y, shortDate(e.date), tint, 'arcade', 0),
      ];
      if (highlight) this.mine.push(...cells);
    };

    const board = storage.board();
    if (board.length === 0) ui.text(VIEW / 2, 100, STR.scores.empty, INK.dim);
    board.slice(0, BOARD_SHOWN).forEach((e, i) => row(38 + i * 15, i + 1, e, data.rank === i + 1));
    if (data.entry && data.rank !== undefined && data.rank > BOARD_SHOWN) {
      ui.text(VIEW / 2, 38 + BOARD_SHOWN * 15 - 2, '. . .', INK.dim, 'tiny');
      row(38 + BOARD_SHOWN * 15 + 8, data.rank, data.entry, true);
    }
    ui.legend([{ intents: ['sprint'], text: STR.scores.back }]);
    intents.flush();
  }

  override update(time: number, deltaMs: number): void {
    music.play(THEME);
    this.age += deltaMs / 1000;
    for (const t of this.mine) t.alpha = Math.floor(time / 200) % 2 === 0 ? 1 : 0.55;
    const tapped = intents.takeTap();
    const pressed = [intents.takePress('sprint'), intents.takePress('jump'), intents.takePress('duck')].some(Boolean);
    if (this.age > 0.4 && (tapped || pressed)) {
      sfx('confirm');
      this.scene.start('Title');
    }
  }
}

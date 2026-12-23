import Phaser from 'phaser';
import { music } from '../audio/music';
import { sfx } from '../audio/sfx';
import { THEME } from '../audio/songs';
import { VIEW } from '../config';
import { type Initials, LETTERS, initialsText, startInitials, stepInitials } from '../game/initials';
import { addScore, isoDay } from '../game/leaderboard';
import { intents } from '../input/intents';
import { storage } from '../storage';
import { STR } from '../strings';
import { fitCamera } from '../view';
import { Backdrop } from '../views/backdrop';
import { INK, Layer } from '../views/ui';

/** After every game: three initials for the board. Duck and Jump change the letter, Sprint confirms. */
export class InitialsScene extends Phaser.Scene {
  private score = 0;
  private phase = '';
  private finished = false;
  private state: Initials = startInitials();
  private letters: Phaser.GameObjects.BitmapText[] = [];
  private arrows: Phaser.GameObjects.BitmapText[] = [];

  constructor() {
    super('Initials');
  }

  create(data: { score?: number; phase?: string; finished?: boolean }): void {
    this.score = Math.max(0, Math.floor(data.score ?? 0));
    this.phase = data.phase ?? '';
    this.finished = data.finished === true;
    this.state = startInitials(storage.lastName());
    fitCamera(this).setBackgroundColor('#120e16');
    Backdrop.endless(this, 'street').update(0);
    const ui = new Layer(this);
    ui.shade(0.72);
    ui.text(VIEW / 2, 36, STR.initials.title, INK.yellow);
    ui.text(VIEW / 2, 60, `${STR.initials.score} ${String(this.score).padStart(6, '0')}`);
    this.letters = [0, 1, 2].map((i) => ui.text(VIEW / 2 + (i - 1) * 40, 104, 'A').setScale(3));
    this.arrows = [ui.text(0, 90, '^', INK.yellow), ui.text(0, 136, 'v', INK.yellow)];
    ui.legend([
      { intents: ['duck', 'jump'], text: STR.initials.letter },
      { intents: ['sprint'], text: STR.initials.ok },
    ]);
    this.paint();
    intents.flush();
  }

  override update(time: number): void {
    music.play(THEME);
    for (const a of this.arrows) a.alpha = Math.floor(time / 240) % 2 === 0 ? 1 : 0.4;
    const tapped = intents.takeTap();
    if (intents.takePress('duck')) this.act('prev');
    if (intents.takePress('jump')) this.act('next');
    if (intents.takePress('sprint') || tapped) this.act('confirm');
  }

  private act(action: 'prev' | 'next' | 'confirm'): void {
    this.state = stepInitials(this.state, action);
    sfx(action === 'confirm' ? 'confirm' : 'blip');
    this.paint();
    if (!this.state.done) return;
    const entry = { name: initialsText(this.state), score: this.score, date: isoDay() };
    const { board, rank } = addScore(storage.board(), entry);
    storage.saveBoard(board);
    storage.saveLastName(entry.name);
    this.scene.start('Scores', { rank, entry, phase: this.phase, finished: this.finished });
  }

  private paint(): void {
    this.letters.forEach((l, i) => {
      l.setText(LETTERS[this.state.letters[i]!]!);
      l.setTint(i === this.state.pos ? INK.yellow : i < this.state.pos ? INK.white : INK.dim);
    });
    const x = VIEW / 2 + (this.state.pos - 1) * 40;
    for (const a of this.arrows) a.x = x;
  }
}

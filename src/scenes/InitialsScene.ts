import Phaser from 'phaser';
import { music } from '../audio/music';
import { sfx } from '../audio/sfx';
import { THEME } from '../audio/songs';
import { GAME_URL, VIEW } from '../config';
import { type Initials, LETTERS, initialsText, startInitials, stepInitials } from '../game/initials';
import { addScore, isoDay, rankOf } from '../game/leaderboard';
import { type Made, type Top, topOf } from '../game/playthrough';
import { runFrom } from '../game/saved';
import { type RunEnd, phasesCleared, placeOf, runText } from '../game/share';
import { intents } from '../input/intents';
import { flowersOfGame } from '../levels/phases';
import { storage } from '../storage';
import { STR } from '../strings';
import { TUNING } from '../tuning';
import { paintPostcard } from '../ui/postcard';
import { shareSheet, toFile } from '../ui/share';
import { fitCamera } from '../view';
import { Backdrop } from '../views/backdrop';
import { INK, Layer } from '../views/ui';
import type { GameSceneData } from './GameScene';

/** How long the letters have to stand still before the postcard with them is painted, in seconds. */
const SETTLED = 0.15;

export interface InitialsSceneData {
  score?: number;
  phase?: string;
  finished?: boolean;
  /** The hibiscus the game found. */
  flowers?: number;
  /**
   * A game to go on with once the score is on the board: the choice to share the score at a
   * game over. The postcard is shared from here, and then the game starts again as this says.
   */
  resume?: GameSceneData;
  /** The scores a game won made before its last (src/game/playthrough.ts). */
  past?: readonly Made[];
}

/**
 * After every game: three initials for the board. Duck and Jump change the letter, Sprint
 * confirms. A game won signs the best score its playthrough made, which a game over on the way
 * may have put back to zero; any other signs the score it has. Then the score goes out as a postcard, and behind the share sheet is the board, or
 * the game again for whoever chose to go on.
 */
export class InitialsScene extends Phaser.Scene {
  private score = 0;
  /** What is known of that score among the others of its playthrough. */
  private top: Top = { score: 0, several: false, signed: false };
  private phase = '';
  private finished = false;
  private flowers = 0;
  private resume?: GameSceneData;
  private state: Initials = startInitials();
  private letters: Phaser.GameObjects.BitmapText[] = [];
  private arrows: Phaser.GameObjects.BitmapText[] = [];
  /** The postcard with the letters as they stand, painted ahead so that it is ready at the last press. */
  private card?: { name: string; file: Promise<File | undefined> };
  private still = 0;
  /** Where to go when the share sheet closes, once it is up. */
  private after?: () => void;

  constructor() {
    super('Initials');
  }

  create(data: InitialsSceneData): void {
    this.phase = data.phase ?? '';
    this.finished = data.finished === true;
    this.top = topOf(this.finished ? (data.past ?? []) : [], data.score ?? 0);
    this.score = this.top.score;
    this.flowers = data.flowers ?? 0;
    this.resume = data.resume;
    this.card = undefined;
    this.still = SETTLED;
    this.after = undefined;
    this.state = startInitials(storage.lastName());
    fitCamera(this).setBackgroundColor('#120e16');
    Backdrop.endless(this, 'street').update(0);
    const ui = new Layer(this);
    ui.shade(0.72);
    ui.text(VIEW / 2, 36, STR.initials.title, INK.yellow);
    ui.text(VIEW / 2, 60, `${this.top.several ? STR.initials.top : STR.initials.score} ${String(this.score).padStart(6, '0')}`);
    this.letters = [0, 1, 2].map((i) => ui.text(VIEW / 2 + (i - 1) * 40, 104, 'A').setScale(3));
    this.arrows = [ui.text(0, 90, '^', INK.yellow), ui.text(0, 136, 'v', INK.yellow)];
    ui.legend([
      { intents: ['duck', 'jump'], text: STR.initials.letter },
      { intents: ['sprint'], text: STR.initials.ok },
    ]);
    this.paint();
    intents.flush();
    this.events.once(Phaser.Scenes.Events.SHUTDOWN, () => shareSheet.close());
  }

  override update(time: number, deltaMs: number): void {
    music.play(THEME);
    for (const a of this.arrows) a.alpha = Math.floor(time / 240) % 2 === 0 ? 1 : 0.4;
    if (this.after) {
      if (!shareSheet.isOpen) this.after();
      return;
    }
    this.paintAhead(deltaMs / 1000);
    const tapped = intents.takeTap();
    if (intents.takePress('duck')) this.act('prev');
    if (intents.takePress('jump')) this.act('next');
    if (intents.takePress('sprint') || tapped) this.act('confirm');
  }

  /** The points that leaving now would lose: none once the score is on the board. */
  get atStake(): number {
    return this.state.done ? 0 : this.score;
  }

  private act(action: 'prev' | 'next' | 'confirm'): void {
    this.state = stepInitials(this.state, action);
    if (action !== 'confirm') this.still = 0;
    sfx(action === 'confirm' ? 'confirm' : 'blip');
    this.paint();
    if (!this.state.done) return;
    const entry = { name: initialsText(this.state), score: this.score, date: isoDay() };
    // A best score that SHARE SCORE signed on the way has its row already: that row is this game's.
    const held = this.top.signed ? rankOf(storage.board(), this.score) : 0;
    const { board, rank } = held > 0 ? { board: storage.board(), rank: held } : addScore(storage.board(), entry);
    storage.saveBoard(board);
    storage.saveLastName(entry.name);
    const resume = this.resume;
    // The score is on the board, so the game kept for later is no longer the one that made it:
    // it is the one that goes on from here with no score, or none at all.
    storage.saveRun(resume ? runFrom(resume, TUNING.startLives) : undefined);
    this.share(entry.name, resume ? () => this.scene.start('Game', resume) : () => this.scene.start('Scores', { rank, entry, phase: this.phase, finished: this.finished, flowers: this.flowers, top: this.top.several }));
  }

  private run(name: string): RunEnd {
    return { name, score: this.score, phase: this.phase, finished: this.finished, going: this.resume !== undefined, top: this.top.several };
  }

  private postcard(name: string): Promise<HTMLCanvasElement> {
    const run = this.run(name);
    return paintPostcard({ place: placeOf(run), name, score: run.score, cleared: phasesCleared(run), flowers: flowersOfGame(this.flowers), top: run.top });
  }

  private fileName(name: string): string {
    return `adorninho-${name.toLowerCase()}-${this.score}`;
  }

  /**
   * A phone opens its share sheet only inside a press, and the picture takes longer to make
   * than a press lasts. So it is made whenever the letters have stood still for a moment.
   */
  private paintAhead(dt: number): void {
    this.still += dt;
    const name = initialsText(this.state);
    if (this.still < SETTLED || this.card?.name === name) return;
    const file = this.postcard(name)
      .then((canvas) => toFile(canvas, this.fileName(name)))
      .catch(() => undefined);
    this.card = { name, file };
  }

  /** The score is on the board: out it goes as a postcard, and what comes next waits behind the sheet. */
  private share(name: string, after: () => void): void {
    const run = this.run(name);
    // A friend's dare is answered by a score kept here as much as by one kept at the end. The
    // board says so and takes the dare down; a game that goes on never gets there, so it does.
    const dare = storage.dare();
    const beaten = dare && run.score > dare.score ? dare : undefined;
    if (beaten && this.resume) storage.saveDare(undefined);
    this.after = after;
    shareSheet.open({
      what: 'run',
      picture: () => this.postcard(name),
      file: this.card?.name === name ? this.card.file : undefined,
      text: runText(run, flowersOfGame(this.flowers), GAME_URL, beaten),
      fileName: this.fileName(name),
      auto: true,
      done: this.resume ? STR.share.goOn : undefined,
    });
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

import Phaser from 'phaser';
import { music } from '../audio/music';
import { sfx } from '../audio/sfx';
import { THEME } from '../audio/songs';
import { GAME_URL, SHOWN_ADDRESS, VERSION, VIEW } from '../config';
import { newGame } from '../game/handover';
import { type SavedRun, startOf } from '../game/saved';
import { fill, gameText, points } from '../game/share';
import { STICKERS, countStickers } from '../game/stickers';
import { intents } from '../input/intents';
import { foundEveryFlower } from '../levels/phases';
import { storage } from '../storage';
import { STR } from '../strings';
import { TUNING } from '../tuning';
import { hud } from '../ui/hud';
import { paintKeyArt } from '../ui/postcard';
import { shareSheet } from '../ui/share';
import { type ViewCamera, fitCamera } from '../view';
import { Backdrop } from '../views/backdrop';
import { createAdorninhoAnims } from '../views/player';
import { INK, Layer } from '../views/ui';

const ITEMS = ['play', 'story', 'tips', 'scores', 'album', 'share'] as const;
type Item = (typeof ITEMS)[number] | 'resume';
/**
 * Where the menu's first line is, and its panel. With a game to go on with there is one line more
 * in the same room: the lines then stand a little closer (`CLOSE`).
 */
const TOP = 92;
const LINE = 13;
const CLOSE = 11;
const PANEL = { x: 54, y: 84, w: 132, h: 105 };

/** The title: the logo over the street, Adorninho already running in what he wears on the beach, and the menu. */
export class TitleScene extends Phaser.Scene {
  private view!: ViewCamera;
  private backdrop!: Backdrop;
  private ui!: Layer;
  private camX = 0;
  private hero!: Phaser.GameObjects.Sprite;
  private shadow!: Phaser.GameObjects.Ellipse;
  private logo!: Phaser.GameObjects.Image;
  private labels: Phaser.GameObjects.BitmapText[] = [];
  private cursor!: Phaser.GameObjects.BitmapText;
  private selected = 0;
  private items: readonly Item[] = ITEMS;
  /** From one line of the menu to the next. */
  private line = LINE;
  /** The game kept from before, if there is one: RESUME goes on with it (src/game/saved.ts). */
  private run?: SavedRun;

  constructor() {
    super('Title');
  }

  create(): void {
    this.view = fitCamera(this).setBackgroundColor('#120e16');
    this.backdrop = Backdrop.endless(this, 'street');
    this.camX = 4400;
    this.selected = 0;
    // A game that is not over comes first, and is what a press chooses: beginning another takes a move down.
    this.run = storage.run();
    this.items = this.run ? ['resume', ...ITEMS] : ITEMS;
    this.line = this.run ? CLOSE : LINE;

    createAdorninhoAnims(this);
    this.shadow = this.add.ellipse(0, 205, 26, 6, 0x000000, 0.28).setDepth(9);
    this.hero = this.add.sprite(0, 204, 'adorninho', '0').setOrigin(0.5, 61 / 64).setDepth(10).play('aloha-run');

    this.ui = new Layer(this);
    this.ui.shade(0.42);
    this.logo = this.ui.add(this.add.image(VIEW / 2, 50, 'title-logo'));
    this.ui.panel(PANEL.x, PANEL.y, PANEL.w, PANEL.h);
    const album = `${STR.title.album} ${countStickers(storage.album())}/${STICKERS.length}`;
    const word = (key: Item): string => (key === 'album' ? album : key === 'play' && this.run ? STR.title.newGame : STR.title[key]);
    this.labels = this.items.map((key, i) => this.ui.text(76, TOP + i * this.line, word(key), INK.white, 'arcade', 0));
    this.cursor = this.ui.text(64, TOP, '>', INK.yellow, 'arcade', 0);
    // A friend's dare, when a shared link brought one, stands where the address otherwise does.
    const dare = storage.dare();
    if (dare) this.ui.text(VIEW / 2, 176, fill(STR.dare.open, { name: dare.name, score: points(dare.score) }), INK.pink, 'tiny');
    else this.ui.text(VIEW / 2, 176, SHOWN_ADDRESS, INK.dim, 'tiny');
    this.ui.legend([
      { intents: ['duck', 'jump'], text: STR.title.choose },
      { intents: ['sprint'], text: STR.title.ok },
    ]);
    // The version, small in the corner, beside the hints and out of their way.
    this.ui.text(VIEW - 3, VIEW - 13, VERSION, INK.dim, 'tiny', 1);
    this.paint();
    intents.flush();
    this.events.once(Phaser.Scenes.Events.SHUTDOWN, () => shareSheet.close());
  }

  override update(time: number, deltaMs: number): void {
    music.play(THEME);
    this.camX += (deltaMs / 1000) * 34;
    this.view.lookAt(this.camX, 0);
    this.backdrop.update(this.camX);
    this.ui.follow(this.camX);
    this.hero.x = this.camX + 34;
    this.shadow.x = this.hero.x - 1;
    this.logo.y = 50 + Math.sin(time / 500) * 2;
    this.cursor.alpha = Math.floor(time / 240) % 2 === 0 ? 1 : 0.5;

    if (shareSheet.isOpen) return;
    // The buttons move the way their arrows point: Duck goes down the list, Jump goes up.
    const step = (intents.takePress('duck') ? 1 : 0) - (intents.takePress('jump') ? 1 : 0);
    if (step !== 0) {
      this.selected = (this.selected + step + this.items.length) % this.items.length;
      sfx('blip');
      this.paint();
    }
    const tapped = intents.takeTap();
    if (intents.takePress('sprint') || tapped) this.choose();
  }

  private paint(): void {
    this.labels.forEach((l, i) => l.setTint(i === this.selected ? INK.yellow : INK.white));
    this.cursor.y = TOP + this.selected * this.line;
    // The frame shows what RESUME would go on with: where he is, and what he has.
    const run = this.items[this.selected] === 'resume' ? this.run : undefined;
    hud.set(run ? { score: run.score, lives: run.lives, stage: run.levelId, coins: run.coins } : { score: 0, lives: TUNING.startLives, stage: '1-1', coins: 0 });
  }

  private choose(): void {
    sfx('confirm');
    const item = this.items[this.selected];
    const run = this.run;
    if (item === 'resume' && run) {
      // A game won has only its ending left, and its score to sign. Any other goes on where it was.
      if (run.won) this.scene.start('Story', { tale: foundEveryFlower(storage.flowers) ? 'endingAll' : 'ending', score: run.score, phase: run.levelId, flowers: run.found, counts: true, past: run.past });
      else this.scene.start('Game', startOf(run));
    } else if (item === 'share') shareSheet.open({ what: 'game', picture: paintKeyArt, text: gameText(GAME_URL), fileName: 'adorninhos-escape' });
    else if (item === 'album') this.scene.start('Album');
    else if (item === 'tips') this.scene.start('Tips', {});
    else if (item === 'scores') this.scene.start('Scores', {});
    else if (item === 'story') this.scene.start('Story', { next: 'Title' });
    else if (!storage.seenStory()) this.scene.start('Story', { next: 'Game' });
    else this.scene.start('Game', newGame());
  }
}

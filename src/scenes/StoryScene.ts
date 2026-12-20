import Phaser from 'phaser';
import { audio } from '../audio/engine';
import { music } from '../audio/music';
import { sfx } from '../audio/sfx';
import { SURF } from '../audio/songs';
import { VIEW } from '../config';
import { intents } from '../input/intents';
import { storage } from '../storage';
import { STR } from '../strings';
import { fitCamera } from '../view';
import { INK, Layer } from '../views/ui';

const LETTERS_PER_SECOND = 34;

/**
 * The opening story: five still pictures with a line each. Any press moves on,
 * Duck skips to the end. Shown before the first game, and from the title after that.
 */
export class StoryScene extends Phaser.Scene {
  private next: 'Game' | 'Title' = 'Game';
  private index = 0;
  private picture!: Phaser.GameObjects.Image;
  private caption!: Phaser.GameObjects.BitmapText;
  private shade!: Phaser.GameObjects.Rectangle;
  private typed = 0;
  private fade = 0;

  constructor() {
    super('Story');
  }

  create(data: { next?: 'Game' | 'Title' }): void {
    this.next = data.next ?? 'Game';
    this.index = 0;
    fitCamera(this).setBackgroundColor('#0a0618');
    this.picture = this.add.image(0, 6, 'story-1').setOrigin(0, 0);
    this.add.rectangle(0, 6, VIEW, 176).setOrigin(0, 0).setStrokeStyle(1, 0x8a7ad8);
    this.caption = this.add.bitmapText(VIEW / 2, 190, 'arcade', '').setOrigin(0.5, 0).setCenterAlign().setLineSpacing(5).setTint(INK.white);
    this.shade = this.add.rectangle(0, 0, VIEW, VIEW, 0x0a0618).setOrigin(0, 0).setDepth(40);
    const ui = new Layer(this);
    ui.legend([
      { intents: ['duck'], text: STR.story.skip },
      { intents: ['sprint', 'jump'], text: STR.story.next },
    ]);
    this.show(0);
    audio.setDucked(true);
    this.events.once(Phaser.Scenes.Events.SHUTDOWN, () => audio.setDucked(false));
    intents.flush();
  }

  private show(index: number): void {
    this.index = index;
    this.picture.setTexture(`story-${index + 1}`);
    this.caption.setText('');
    this.typed = 0;
    this.fade = 1;
  }

  override update(_time: number, deltaMs: number): void {
    music.play(SURF);
    const dt = deltaMs / 1000;
    this.fade = Math.max(0, this.fade - dt * 3.5);
    this.shade.setAlpha(this.fade);

    const line = STR.story.captions[this.index]!;
    const before = Math.floor(this.typed);
    this.typed = Math.min(line.length, this.typed + dt * LETTERS_PER_SECOND);
    if (Math.floor(this.typed) !== before) {
      this.caption.setText(line.slice(0, Math.floor(this.typed)));
      if (Math.floor(this.typed) % 3 === 0) sfx('tick');
    }

    if (intents.takePress('duck')) return this.finish();
    const tapped = intents.takeTap();
    const sprint = intents.takePress('sprint');
    const jump = intents.takePress('jump');
    if (!tapped && !sprint && !jump) return;
    if (this.typed < line.length) {
      this.typed = line.length;
      this.caption.setText(line);
    } else if (this.index + 1 < STR.story.captions.length) {
      sfx('blip');
      this.show(this.index + 1);
    } else {
      this.finish();
    }
  }

  private finish(): void {
    storage.saveSeenStory();
    sfx('confirm');
    if (this.next === 'Game') this.scene.start('Game', { levelId: '1-1' });
    else this.scene.start('Title');
  }
}

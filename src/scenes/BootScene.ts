import Phaser from 'phaser';
import { GAME_TITLE, VIEW } from '../config';
import { fitCamera, scrollFor } from '../view';

/** Milestone 0: proves the pipeline. A blank screen with the game's name. */
export class BootScene extends Phaser.Scene {
  constructor() {
    super('Boot');
  }

  create(): void {
    const cam = fitCamera(this);
    cam.setBackgroundColor('#1b2a4a');
    const place = (): void => {
      const s = scrollFor(this, 0, 0);
      cam.setScroll(s.x, s.y);
    };
    place();
    this.scale.on(Phaser.Scale.Events.RESIZE, place);
    this.events.once(Phaser.Scenes.Events.SHUTDOWN, () => this.scale.off(Phaser.Scale.Events.RESIZE, place));

    this.add
      .text(VIEW / 2, VIEW / 2, GAME_TITLE, { fontFamily: 'monospace', fontSize: '14px', color: '#ffd23f' })
      .setOrigin(0.5);
  }
}

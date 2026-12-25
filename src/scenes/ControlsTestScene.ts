import Phaser from 'phaser';
import { VIEW } from '../config';
import { INTENTS, type Intent, intents } from '../input/intents';
import { STR } from '../strings';
import { hud } from '../ui/hud';
import { fitCamera } from '../view';

/** Milestone 1: three lamps that light up with the three intents, to test touch and keys. */
export class ControlsTestScene extends Phaser.Scene {
  private lamps = new Map<Intent, Phaser.GameObjects.Rectangle>();
  private presses = 0;

  constructor() {
    super('ControlsTest');
  }

  create(): void {
    fitCamera(this).setBackgroundColor('#1b2a4a');
    this.add.bitmapText(VIEW / 2, 40, 'arcade', STR.controlsTest.title).setOrigin(0.5).setTint(0xffd23f);
    const colours: Record<Intent, number> = { sprint: 0x2a5bd0, duck: 0xe0a81c, jump: 0x1f9a4c };
    INTENTS.forEach((intent, i) => {
      const x = 48 + i * 72;
      const lamp = this.add.rectangle(x, 120, 56, 56, colours[intent]).setAlpha(0.25);
      this.lamps.set(intent, lamp);
      this.add.bitmapText(x, 162, 'tiny', STR.controlsTest[intent]).setOrigin(0.5);
    });
    this.add.bitmapText(VIEW / 2, 200, 'tiny', STR.controlsTest.hint).setOrigin(0.5).setTint(0x8fa3c8);
    hud.set({ score: 0, lives: 3, stage: '1-1', coins: 0 });
    intents.flush();
  }

  override update(): void {
    for (const intent of INTENTS) {
      this.lamps.get(intent)!.setAlpha(intents.isDown(intent) ? 1 : 0.25);
      if (intents.takePress(intent)) {
        this.presses++;
        hud.set({ score: this.presses * 100, coins: this.presses });
      }
    }
  }
}

import type Phaser from 'phaser';
import { sfx } from '../audio/sfx';
import type { Sim } from '../game/sim';
import { type Water, under, wentIn } from '../game/splash';
import { SPLASH } from '../tuning';
import { DEPTH } from './objects';

/**
 * The sheet of splashes (tools/art/splash.py): a row of frames for each water of the game, in
 * that water's colours. The surface is three pixels up from the bottom of a frame.
 */
export const SPLASH_SHEET = {
  key: 'splash',
  w: 48,
  h: 40,
  frames: 8,
  surface: 3,
  waters: ['jungle-water', 'beach-noon-tide', 'beach-sunset-tide', 'beach-dusk-tide'],
} as const;

export type SplashWater = (typeof SPLASH_SHEET.waters)[number];

/**
 * The splash he makes when he falls into water. A view tells it where its water is, and it
 * watches his feet: nothing in the rules of the game knows about it.
 */
export class Splash {
  private waters: Water[] = [];
  private sprite: Phaser.GameObjects.Sprite;
  private anim: string;
  private feet?: number;

  constructor(
    scene: Phaser.Scene,
    private sim: Sim,
    water: SplashWater,
  ) {
    const row = SPLASH_SHEET.waters.indexOf(water);
    const { key, frames, h, surface } = SPLASH_SHEET;
    this.anim = `splash-${water}`;
    if (!scene.anims.exists(this.anim)) {
      scene.anims.create({ key: this.anim, frames: scene.anims.generateFrameNumbers(key, { start: row * frames, end: row * frames + frames - 1 }), frameRate: frames / SPLASH.seconds, hideOnComplete: true });
    }
    // In front of the water that is in front of him, which he sinks behind.
    this.sprite = scene.add.sprite(0, 0, key, row * frames).setOrigin(0.5, (h - surface) / h).setDepth(DEPTH.hero + 0.8).setVisible(false);
  }

  /** Water across his lane from x0 to x1, with its surface at y. */
  add(x0: number, x1: number, y: number): void {
    this.waters.push({ x0, x1, y });
  }

  /** Whether it is water he has fallen into: then the splash is the sound of the fall. */
  get wet(): boolean {
    return under(this.waters, this.sim.player.x, this.sim.player.y);
  }

  update(): void {
    const p = this.sim.player;
    const water = this.feet === undefined ? undefined : wentIn(this.waters, p.x, this.feet, p.y);
    this.feet = p.y;
    if (!water) return;
    this.sprite.setPosition(Math.round(p.x), water.y).setVisible(true).play(this.anim);
    sfx('splash');
  }
}

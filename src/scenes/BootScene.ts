import Phaser from 'phaser';

/** Loads what every other scene needs, then hands over. */
export class BootScene extends Phaser.Scene {
  constructor() {
    super('Boot');
  }

  preload(): void {
    this.load.setPath('assets');
    this.load.bitmapFont('arcade', 'fonts/arcade.png', 'fonts/arcade.xml');
    this.load.bitmapFont('tiny', 'fonts/tiny.png', 'fonts/tiny.xml');
  }

  create(): void {
    // `?controls` opens the controls test from milestone 1.
    const controls = new URLSearchParams(location.search).has('controls');
    this.scene.start(controls ? 'ControlsTest' : 'Game');
  }
}

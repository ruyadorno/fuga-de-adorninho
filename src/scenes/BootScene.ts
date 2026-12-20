import Phaser from 'phaser';
import { LAYER_KEYS } from '../views/backdrop';

/** Loads what every other scene needs, then hands over. */
export class BootScene extends Phaser.Scene {
  constructor() {
    super('Boot');
  }

  preload(): void {
    this.load.setPath('assets');
    this.load.bitmapFont('arcade', 'fonts/arcade.png', 'fonts/arcade.xml');
    this.load.bitmapFont('tiny', 'fonts/tiny.png', 'fonts/tiny.xml');
    this.load.aseprite('adorninho', 'sprites/adorninho.png', 'sprites/adorninho.json');
    this.load.image('pao', 'sprites/pao.png');
    this.load.image('hibiscus', 'sprites/hibiscus.png');
    this.load.atlas('objects', 'sprites/objects.png', 'sprites/objects.json');
    for (const key of LAYER_KEYS) this.load.image(key, `scenery/${key}.png`);
    this.load.json('level-1-1', 'levels/1-1.json');
  }

  create(): void {
    // `?controls` opens the controls test from milestone 1.
    const controls = new URLSearchParams(location.search).has('controls');
    this.scene.start(controls ? 'ControlsTest' : 'Game');
  }
}

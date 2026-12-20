import Phaser from 'phaser';
import { DEBUG } from '../app';
import { MAP_PHASES } from '../levels/phases';
import { STR } from '../strings';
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
    this.load.image('life', 'sprites/life.png');
    this.load.atlas('objects', 'sprites/objects.png', 'sprites/objects.json');
    for (const key of LAYER_KEYS) this.load.image(key, `scenery/${key}.png`);
    this.load.image('title-logo', 'scenery/title-logo.png');
    for (let i = 1; i <= STR.story.captions.length; i++) this.load.image(`story-${i}`, `scenery/story-${i}.png`);
    for (const id of MAP_PHASES) this.load.json(`level-${id}`, `levels/${id}.json`);
  }

  create(): void {
    // `?controls` opens the controls test. `?track`, `?boss` and `?debug` go straight into a level.
    const params = new URLSearchParams(location.search);
    if (params.has('controls')) this.scene.start('ControlsTest');
    else if (params.has('track') || params.has('boss') || params.has('level') || (DEBUG && !params.has('title'))) this.scene.start('Game');
    else this.scene.start('Title');
  }
}

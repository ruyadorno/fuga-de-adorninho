import Phaser from 'phaser';
import { DEBUG } from '../app';
import { STICKER_SIDE } from '../game/stickers';
import { MAP_PHASES, SIDE_MAPS } from '../levels/phases';
import { LAYER_KEYS } from '../views/backdrop';
import { BEACH_LIGHTS, beachAtlas, beachLayerKeys } from '../views/beach';
import { JUNGLE_LAYER_KEYS } from '../views/jungle';
import { LIGHTS, roadLayerKeys, thingAtlas, vehicleAtlas } from '../views/road';
import { LANG } from '../strings';
import { SPLASH_SHEET } from '../views/splash';
import { PORTRAITS } from '../views/talkBox';
import { STORY_PICTURES } from './StoryScene';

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
    this.load.spritesheet(SPLASH_SHEET.key, 'sprites/splash.png', { frameWidth: SPLASH_SHEET.w, frameHeight: SPLASH_SHEET.h });
    this.load.spritesheet(PORTRAITS.key, PORTRAITS.file, { frameWidth: PORTRAITS.side, frameHeight: PORTRAITS.side });
    this.load.spritesheet('stickers', 'sprites/stickers.png', { frameWidth: STICKER_SIDE, frameHeight: STICKER_SIDE });
    this.load.atlas('objects', 'sprites/objects.png', 'sprites/objects.json');
    for (const key of LAYER_KEYS) this.load.image(key, `scenery/${key}.png`);
    for (const key of JUNGLE_LAYER_KEYS) this.load.image(key, `scenery/${key}.png`);
    this.load.atlas('jungle', 'sprites/jungle.png', 'sprites/jungle.json');
    this.load.atlas('onca', 'sprites/onca.png', 'sprites/onca.json');
    this.load.atlas('escavadeira', 'sprites/escavadeira.png', 'sprites/escavadeira.json');
    for (const light of BEACH_LIGHTS) {
      for (const key of beachLayerKeys(light)) this.load.image(key, `scenery/${key}.png`);
      this.load.atlas(beachAtlas(light), `sprites/${beachAtlas(light)}.png`, `sprites/${beachAtlas(light)}.json`);
    }
    // The title is lettered once for each language; English has the plain name.
    this.load.image('title-logo', LANG === 'en' ? 'scenery/title-logo.png' : `scenery/title-logo-${LANG}.png`);
    for (const key of STORY_PICTURES) this.load.image(key, `scenery/${key}.png`);
    for (const id of [...MAP_PHASES, ...SIDE_MAPS]) this.load.json(`level-${id}`, `levels/${id}.json`);
    for (const light of LIGHTS) {
      for (const key of roadLayerKeys(light)) this.load.image(key, `scenery/${key}.png`);
      this.load.atlas(vehicleAtlas(light), `sprites/${vehicleAtlas(light)}.png`, `sprites/${vehicleAtlas(light)}.json`);
      this.load.atlas(thingAtlas(light), `sprites/${thingAtlas(light)}.png`, `sprites/${thingAtlas(light)}.json`);
    }
  }

  create(): void {
    // `?controls` opens the controls test. `?track`, `?boss` and `?debug` go straight into a level.
    const params = new URLSearchParams(location.search);
    if (params.has('controls')) this.scene.start('ControlsTest');
    else if (params.has('track') || params.has('boss') || params.has('level') || (DEBUG && !params.has('title'))) this.scene.start('Game');
    else this.scene.start('Title');
  }
}

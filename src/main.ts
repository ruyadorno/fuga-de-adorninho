import Phaser from 'phaser';
import { GAME_TITLE, HOME_URL } from './config';
import { BootScene } from './scenes/BootScene';
import { viewSizeInDevicePixels, watchViewSize } from './view';

const parent = document.getElementById('view') as HTMLElement;
const size = viewSizeInDevicePixels(parent);

const game = new Phaser.Game({
  type: Phaser.AUTO,
  title: GAME_TITLE,
  url: HOME_URL,
  backgroundColor: '#000000',
  render: { smoothPixelArt: true },
  scale: {
    parent,
    mode: Phaser.Scale.NONE,
    width: size,
    height: size,
    zoom: 1 / (window.devicePixelRatio || 1),
  },
  scene: [BootScene],
});

watchViewSize(game, parent);

if (import.meta.hot) {
  import.meta.hot.dispose(() => game.destroy(true));
}

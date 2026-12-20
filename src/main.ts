import Phaser from 'phaser';
import { GAME_TITLE, HOME_URL } from './config';
import { bindInputs } from './input/bind';
import { intents } from './input/intents';
import { BootScene } from './scenes/BootScene';
import { ControlsTestScene } from './scenes/ControlsTestScene';
import { GameScene } from './scenes/GameScene';
import { app } from './app';
import { setupFrame } from './ui/frame';
import { viewSizeInDevicePixels, watchViewSize } from './view';

const frame = setupFrame();
bindInputs(intents, frame.actions);

const size = viewSizeInDevicePixels(frame.view);

const game = new Phaser.Game({
  type: Phaser.AUTO,
  title: GAME_TITLE,
  url: HOME_URL,
  backgroundColor: '#000000',
  render: { smoothPixelArt: true },
  input: { activePointers: 3 },
  scale: {
    parent: frame.view,
    mode: Phaser.Scale.NONE,
    width: size,
    height: size,
    zoom: 1 / (window.devicePixelRatio || 1),
  },
  scene: [BootScene, GameScene, ControlsTestScene],
});

watchViewSize(game, frame.view);

frame.pause.addEventListener('click', () => app.setPaused(!app.paused));
frame.sound.addEventListener('click', () => app.setSound(!app.soundOn));
app.onChange(() => {
  frame.setPauseIcon(app.paused);
  frame.setSoundIcon(app.soundOn);
  if (app.paused) intents.releaseAll();
});
window.addEventListener('keydown', (e) => {
  if (e.code === 'KeyP' || e.code === 'Escape') app.setPaused(!app.paused);
});

if (import.meta.hot) {
  import.meta.hot.dispose(() => game.destroy(true));
}

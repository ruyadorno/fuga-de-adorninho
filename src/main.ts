import Phaser from 'phaser';
import { audio } from './audio/engine';
import { GAME_TITLE, HOME_URL } from './config';
import { counter } from './counter';
import { parseDare } from './game/share';
import { bindInputs } from './input/bind';
import { intents } from './input/intents';
import { AlbumScene } from './scenes/AlbumScene';
import { BootScene } from './scenes/BootScene';
import { ControlsTestScene } from './scenes/ControlsTestScene';
import { GameScene } from './scenes/GameScene';
import { InitialsScene } from './scenes/InitialsScene';
import { ScoresScene } from './scenes/ScoresScene';
import { StoryScene } from './scenes/StoryScene';
import { TitleScene } from './scenes/TitleScene';
import { DEBUG, app } from './app';
import { storage } from './storage';
import { setupFrame } from './ui/frame';
import { setupOverlay } from './ui/overlay';
import { setupShareSheet } from './ui/share';
import { viewSizeInDevicePixels, watchViewSize } from './view';

const frame = setupFrame();
bindInputs(intents, frame.actions, frame.view);
setupOverlay(frame.view);
setupShareSheet(frame.view, intents);
// A link a friend shared carries their score: it waits on the title and on the board until it is beaten.
const dare = parseDare(location.search);
if (dare) storage.saveDare(dare);
counter.visit();
if (dare) counter.event('dare-in');
app.soundOn = storage.sound();
app.musicOn = storage.music();

const size = viewSizeInDevicePixels(frame.view);

const game = new Phaser.Game({
  type: Phaser.AUTO,
  title: GAME_TITLE,
  url: HOME_URL,
  backgroundColor: '#000000',
  render: { smoothPixelArt: true },
  input: { activePointers: 3 },
  audio: { noAudio: true }, // sound is synthesized in src/audio, not played by Phaser
  scale: {
    parent: frame.view,
    mode: Phaser.Scale.NONE,
    width: size,
    height: size,
    zoom: 1 / (window.devicePixelRatio || 1),
  },
  scene: [BootScene, TitleScene, StoryScene, GameScene, InitialsScene, ScoresScene, AlbumScene, ControlsTestScene],
});

watchViewSize(game, frame.view);
// `?debug` hands the game to the console, and to scripts that drive it for a picture or a check.
if (DEBUG) (window as unknown as { game?: Phaser.Game }).game = game;

frame.pause.addEventListener('click', () => app.setPaused(!app.paused));
frame.options.addEventListener('click', () => app.setPaused(!app.paused));
frame.sound.addEventListener('click', () => app.setSound(!app.soundOn));

const sync = (): void => {
  frame.setPauseIcon(app.paused);
  frame.setSoundIcon(app.soundOn);
  audio.setSound(app.soundOn);
  audio.setMusic(app.musicOn);
  audio.setDucked(app.paused);
  storage.saveSound(app.soundOn);
  storage.saveMusic(app.musicOn);
  if (app.paused) {
    intents.releaseAll();
    game.pause();
  } else {
    game.resume();
  }
};
app.onChange(sync);
frame.setSoundIcon(app.soundOn);

// Browsers only allow sound after a tap or a key press, so the first one switches it on.
const unlock = (): void => {
  audio.unlock();
  audio.setSound(app.soundOn);
  audio.setMusic(app.musicOn);
};
window.addEventListener('pointerdown', unlock);
window.addEventListener('keydown', unlock);

// The pause menu can restart the phase or go back to the title, whatever scene is up.
app.onCommand((c) => {
  for (const s of game.scene.getScenes(true)) s.scene.stop();
  intents.flush();
  const playing = (game.scene.getScene('Game') as GameScene).levelId;
  if (c === 'restart') game.scene.start('Game', { levelId: playing });
  else game.scene.start('Title');
});
window.addEventListener('keydown', (e) => {
  if (e.code === 'KeyP' || e.code === 'Escape') app.setPaused(!app.paused);
});

if (import.meta.hot) {
  import.meta.hot.dispose(() => game.destroy(true));
}

import Phaser from 'phaser';
import { audio } from './audio/engine';
import { GAME_TITLE, HOME_URL } from './config';
import { counter } from './counter';
import { afterRestart } from './game/handover';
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
import { TipsScene } from './scenes/TipsScene';
import { TitleScene } from './scenes/TitleScene';
import { DEBUG, app } from './app';
import { storage } from './storage';
import { setupFrame } from './ui/frame';
import { setupOverlay } from './ui/overlay';
import { setupShareSheet } from './ui/share';
import { viewSizeInDevicePixels, watchViewSize } from './view';

const frame = setupFrame();
bindInputs(intents, frame);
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
  scene: [BootScene, TitleScene, StoryScene, GameScene, InitialsScene, ScoresScene, AlbumScene, TipsScene, ControlsTestScene],
});

watchViewSize(game, frame.view);
// `?debug` hands the game to the console, and to scripts that drive it for a picture or a check.
if (DEBUG) (window as unknown as { game?: Phaser.Game }).game = game;

frame.pause.addEventListener('click', () => app.setPaused(!app.paused));
frame.options.addEventListener('click', () => app.setPaused(!app.paused));
frame.sound.addEventListener('click', () => app.setSound(!app.soundOn));

// Which of the scenes that can hold an unsaved score is up, if any.
const upNow = <T extends Phaser.Scene>(key: string): T | undefined => (game.scene.isActive(key) ? (game.scene.getScene(key) as T) : undefined);
app.atStake = () => (upNow<GameScene>('Game') ?? upNow<StoryScene>('Story') ?? upNow<InitialsScene>('Initials'))?.atStake ?? 0;
app.inPhase = () => upNow('Game') !== undefined;
app.kept = () => storage.run() !== undefined;

let wasPaused = false;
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
    // What was pressed while the menu was up was not meant for him.
    if (wasPaused) intents.flush();
    game.resume();
  }
  wasPaused = app.paused;
};
app.onChange(sync);
frame.setSoundIcon(app.soundOn);

// Browsers only allow sound after a tap or a key press, so the first one switches it on. A finger
// landing is not yet a tap to them, only a finger lifting is, so both ends of a press ask: on a
// phone the sound comes on as the first press ends, and with a mouse or a key as it begins. Every
// press asks, because a phone can take the sound away again (`src/audio/engine.ts`).
const unlock = (e: Event): void => {
  const landing = e.type === 'pointerdown' && (e as PointerEvent).pointerType !== 'mouse';
  const made = audio.ctx;
  audio.unlock(!landing);
  if (audio.ctx !== made) {
    audio.setSound(app.soundOn);
    audio.setMusic(app.musicOn);
  }
};
for (const type of ['pointerdown', 'pointerup', 'touchend', 'click', 'keydown'] as const) {
  window.addEventListener(type, unlock, { capture: true, passive: true });
}
// Out of sight, the sound stops; back in sight, it starts again, or at the next press.
const seen = (): void => {
  if (document.hidden) audio.away();
  else audio.returned();
};
document.addEventListener('visibilitychange', seen);
window.addEventListener('pageshow', seen);

// Nobody plays a game they cannot see: a hidden page or another window pauses a phase, and the
// menu is there when the player comes back.
const lookAway = (): void => {
  if (upNow<GameScene>('Game')?.playing) app.setPaused(true);
};
document.addEventListener('visibilitychange', () => {
  if (document.hidden) lookAway();
});
window.addEventListener('blur', lookAway);

// The pause menu can restart the phase or go back to the title, whatever scene is up.
app.onCommand((c) => {
  const playing = upNow<GameScene>('Game');
  const phase = playing?.now;
  // The score a restart loses is still one the playthrough made.
  const lost = playing?.atStake ?? 0;
  // Stopped through the manager, at once: a scene's own `stop` waits for the next frame, and would
  // stop the phase that RESTART has only just started.
  for (const s of game.scene.getScenes(true)) game.scene.stop(s.scene.key);
  intents.flush();
  if (c === 'restart' && phase) game.scene.start('Game', afterRestart(phase, lost));
  else game.scene.start('Title');
});
window.addEventListener('keydown', (e) => {
  if (e.code === 'KeyP' || e.code === 'Escape') app.setPaused(!app.paused);
});

if (import.meta.hot) {
  import.meta.hot.dispose(() => game.destroy(true));
}

import '@fontsource/press-start-2p/latin-400.css';
import { app } from '../app';
import { STR } from '../strings';

/**
 * The pause menu, laid over the play view. The pause and options buttons on the
 * frame both open it; it is plain HTML so it works while the game itself is frozen.
 */
export function setupOverlay(view: HTMLElement): void {
  const root = document.createElement('div');
  root.id = 'overlay';
  root.hidden = true;
  const panel = document.createElement('div');
  panel.className = 'menu';
  const title = document.createElement('h2');
  title.textContent = STR.pause.title;
  panel.append(title);

  const button = (onClick: () => void): HTMLButtonElement => {
    const b = document.createElement('button');
    b.type = 'button';
    b.addEventListener('click', onClick);
    panel.append(b);
    return b;
  };
  const resume = button(() => app.setPaused(false));
  resume.textContent = STR.pause.resume;
  const sound = button(() => app.setSound(!app.soundOn));
  const tunes = button(() => app.setMusic(!app.musicOn));
  const restart = button(() => {
    app.setPaused(false);
    app.command('restart');
  });
  restart.textContent = STR.pause.restart;
  const quit = button(() => {
    app.setPaused(false);
    app.command('quit');
  });
  quit.textContent = STR.pause.quit;

  root.append(panel);
  view.append(root);

  const render = (): void => {
    root.hidden = !app.paused;
    sound.textContent = `${STR.pause.sound}: ${app.soundOn ? STR.pause.on : STR.pause.off}`;
    tunes.textContent = `${STR.pause.music}: ${app.musicOn ? STR.pause.on : STR.pause.off}`;
  };
  app.onChange(render);
  render();
}

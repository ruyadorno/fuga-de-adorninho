import '@fontsource/press-start-2p/latin-400.css';
import { type Command, app } from '../app';
import { fill, points } from '../game/share';
import { STR } from '../strings';

/**
 * The pause menu, laid over the play view. The pause and options buttons on the
 * frame both open it; it is plain HTML so it works while the game itself is frozen.
 *
 * RESTART and QUIT lose the score of the game being played, so with points at stake they ask first.
 */
export function setupOverlay(view: HTMLElement): void {
  const root = document.createElement('div');
  root.id = 'overlay';
  root.hidden = true;

  const page = (heading: string): HTMLElement => {
    const panel = document.createElement('div');
    panel.className = 'menu';
    const title = document.createElement('h2');
    title.textContent = heading;
    panel.append(title);
    root.append(panel);
    return panel;
  };
  const button = (panel: HTMLElement, text: string, onClick: () => void): HTMLButtonElement => {
    const b = document.createElement('button');
    b.type = 'button';
    b.textContent = text;
    b.addEventListener('click', onClick);
    panel.append(b);
    return b;
  };

  /** What is being asked about, while the question is up. */
  let asking: Command | undefined;
  const go = (c: Command): void => {
    app.setPaused(false);
    app.command(c);
  };
  const ask = (c: Command): void => {
    if (app.atStake() <= 0) return go(c);
    asking = c;
    render();
  };

  const menu = page(STR.pause.title);
  button(menu, STR.pause.resume, () => app.setPaused(false));
  const sound = button(menu, '', () => app.setSound(!app.soundOn));
  const tunes = button(menu, '', () => app.setMusic(!app.musicOn));
  const restart = button(menu, STR.pause.restart, () => ask('restart'));
  button(menu, STR.pause.quit, () => ask('quit'));

  const question = page(STR.pause.title);
  const warning = document.createElement('p');
  question.append(warning);
  button(question, STR.pause.keep, () => app.setPaused(false));
  const leave = button(question, '', () => asking && go(asking));

  view.append(root);

  const render = (): void => {
    root.hidden = !app.paused;
    if (!app.paused) asking = undefined;
    menu.hidden = asking !== undefined;
    question.hidden = asking === undefined;
    restart.hidden = !app.inPhase();
    sound.textContent = `${STR.pause.sound}: ${app.soundOn ? STR.pause.on : STR.pause.off}`;
    tunes.textContent = `${STR.pause.music}: ${app.musicOn ? STR.pause.on : STR.pause.off}`;
    if (asking) {
      warning.textContent = fill(STR.pause.lose, { score: points(app.atStake()) });
      leave.textContent = STR.pause[asking];
    }
  };
  app.onChange(render);
  render();
}

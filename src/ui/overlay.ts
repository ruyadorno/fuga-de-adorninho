import '@fontsource/press-start-2p/latin-400.css';
import { type Command, app } from '../app';
import { fill, points } from '../game/share';
import { LANGS } from '../game/lang';
import { LANG, STR, WORDS, switchLang } from '../strings';

/**
 * The pause menu, laid over the play view. The pause and options buttons on the
 * frame both open it; it is plain HTML so it works while the game itself is frozen.
 *
 * RESTART loses the score of the game being played, so with points at stake it asks first.
 * LANGUAGE opens the list of languages, each under its own name. Choosing another one opens the
 * page again in it (`switchLang`). That and QUIT lead to the title, where RESUME goes on with the
 * game the browser has kept (src/game/saved.ts): they ask, and the list warns, only when the
 * browser would not keep one (private browsing), which is when the score would be lost.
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
  let asking: Command | 'language' | undefined;
  const go = (c: Command): void => {
    app.setPaused(false);
    app.command(c);
  };
  const ask = (c: Command): void => {
    if (app.atStake() <= 0 || (c === 'quit' && app.kept())) return go(c);
    asking = c;
    render();
  };
  const show = (what: typeof asking): void => {
    asking = what;
    render();
  };

  const menu = page(STR.pause.title);
  button(menu, STR.pause.resume, () => app.setPaused(false));
  const sound = button(menu, '', () => app.setSound(!app.soundOn));
  const tunes = button(menu, '', () => app.setMusic(!app.musicOn));
  const restart = button(menu, STR.pause.restart, () => ask('restart'));
  button(menu, STR.pause.quit, () => ask('quit'));
  button(menu, fill(STR.pause.setting, { name: STR.pause.language, value: STR.language }), () => show('language'));

  const question = page(STR.pause.title);
  const warning = document.createElement('p');
  question.append(warning);
  button(question, STR.pause.keep, () => app.setPaused(false));
  const leave = button(question, '', () => asking && asking !== 'language' && go(asking));

  const languages = page(STR.pause.language);
  const loss = document.createElement('p');
  languages.append(loss);
  for (const lang of LANGS) {
    const b = button(languages, WORDS[lang].language, () => (lang === LANG ? show(undefined) : switchLang(lang)));
    b.lang = WORDS[lang].html;
    if (lang === LANG) b.setAttribute('aria-current', 'true');
  }
  button(languages, STR.pause.back, () => show(undefined));

  view.append(root);

  const render = (): void => {
    root.hidden = !app.paused;
    if (!app.paused) asking = undefined;
    menu.hidden = asking !== undefined;
    question.hidden = asking === undefined || asking === 'language';
    languages.hidden = asking !== 'language';
    restart.hidden = !app.inPhase();
    sound.textContent = fill(STR.pause.setting, { name: STR.pause.sound, value: app.soundOn ? STR.pause.on : STR.pause.off });
    tunes.textContent = fill(STR.pause.setting, { name: STR.pause.music, value: app.musicOn ? STR.pause.on : STR.pause.off });
    const lost = fill(STR.pause.lose, { score: points(app.atStake()) });
    if (asking === 'language') {
      loss.textContent = lost;
      loss.hidden = app.atStake() <= 0 || app.kept();
    } else if (asking) {
      warning.textContent = lost;
      leave.textContent = STR.pause[asking];
    }
  };
  app.onChange(render);
  render();
}

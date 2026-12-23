/**
 * Films the game as its test bot plays it, frame by frame, for the promo video and pictures.
 *
 *     npm run dev                                   # in another terminal
 *     node tools/promo/film.cjs                     # every shot of shots.json, into .cache/film/<name>
 *     node tools/promo/film.cjs road jaguar         # only these
 *     node tools/promo/film.cjs out=/tmp/try level=1-2 from=8 to=14   # any stretch of any phase
 *
 * Other things it takes: base=<the dev server's address>, scale=4 (screen pixels to a game
 * pixel), fps=30, type=png (in place of JPEG) and jobs=3 (shots filmed at once).
 *
 * The page's clock is stepped by hand, a sixtieth of a second at a time, so the film is smooth
 * however slow the computer is: every frame is the game's own picture at that moment, and a
 * shot filmed again shows the same moment, give or take a sixtieth of a second. Until a shot
 * starts the game is played and not drawn. Writes frame-00000.jpg and so on (the play view, 240 game pixels square) and
 * presses.json, which says for each frame which of Duck, Sprint and Jump the bot pressed.
 *
 * `from` and `to` are seconds of the bot's game from the start of the phase. To find a moment,
 * film a whole phase small and slow (scale=1 fps=2) and look through the frames.
 *
 * Needs Playwright, which is not one of the project's dependencies (`npm i -g playwright`).
 */
const fs = require('node:fs');
const path = require('node:path');
const { chromium } = require('playwright');

const names = process.argv.slice(2).filter((a) => !a.includes('='));
const opt = Object.fromEntries(process.argv.slice(2).filter((a) => a.includes('=')).map((a) => a.split(/=(.*)/s).slice(0, 2)));
const BASE = opt.base ?? 'http://localhost:5173/';
const SCALE = Number(opt.scale ?? 4);
const FPS = Number(opt.fps ?? 30);
const TYPE = opt.type === 'png' ? 'png' : 'jpeg';
const TICK = 60;
const FILM = path.join(__dirname, '.cache', 'film');

/** Runs in the page before anything else: time only passes when `filmTick` is called. */
function stepClock() {
  let now = 1000;
  let queue = [];
  let id = 0;
  performance.now = () => now;
  Date.now = () => 1700000000000 + now;
  window.requestAnimationFrame = (fn) => {
    queue.push([++id, fn]);
    return id;
  };
  window.cancelAnimationFrame = (n) => {
    queue = queue.filter(([i]) => i !== n);
  };
  window.filmTick = (ms) => {
    now += ms;
    const run = queue;
    queue = [];
    for (const [, fn] of run) fn(now);
  };
}

async function film(browser, shot, out) {
  fs.rmSync(out, { recursive: true, force: true });
  fs.mkdirSync(out, { recursive: true });
  const page = await browser.newPage({ viewport: { width: 270, height: 480 }, deviceScaleFactor: SCALE });
  await page.addInitScript(stepClock);
  page.on('pageerror', (e) => console.error(`${shot.name}: page error: ${e.message}`));
  await page.goto(`${BASE}?debug=quiet&bot&level=${shot.level}`);
  await page.waitForSelector('#view canvas');
  // Real time passes while the pictures load; the game's clock starts when its scene is running.
  let ready = false;
  for (let i = 0; i < 400 && !ready; i++) {
    ready = await page.evaluate(() => {
      window.filmTick(1000 / 60);
      const scene = window.game?.scene.getScene('Game');
      return !!scene?.sim && window.game.scene.isActive('Game');
    });
    if (!ready) await page.waitForTimeout(25);
  }
  if (!ready) throw new Error(`${shot.name}: the game did not start. Is the dev server running at ${BASE}?`);
  // The bot's hands: what it presses between one frame of the film and the next is kept for the buttons under it.
  await page.evaluate(() => {
    const bot = window.game.scene.getScene('Game').bot;
    const decide = bot.decide.bind(bot);
    window.filmHeld = { duck: false, sprint: false, jump: false };
    bot.decide = (...args) => {
      const input = decide(...args);
      const held = window.filmHeld;
      held.duck ||= !!(input.duckHeld || input.duckPressed);
      held.sprint ||= !!(input.sprintHeld || input.sprintPressed);
      held.jump ||= !!(input.jumpHeld || input.jumpPressed);
      return input;
    };
  });
  const every = TICK / FPS;
  const first = Math.round(shot.from * TICK);
  const presses = [];
  let n = 0;
  for (let tick = 0; tick < Math.round(shot.to * TICK); tick++) {
    const take = tick >= first && (tick - first) % every === 0;
    const got = await page.evaluate(([taking, type, draw]) => {
      const scenes = window.game.scene;
      if (!draw && !scenes.keptRender) {
        scenes.keptRender = scenes.render;
        scenes.render = () => {};
      } else if (draw && scenes.keptRender) {
        scenes.render = scenes.keptRender;
        delete scenes.keptRender;
      }
      window.filmTick(1000 / 60);
      if (!taking) return null;
      const held = window.filmHeld;
      window.filmHeld = { duck: false, sprint: false, jump: false };
      return { held, picture: document.querySelector('#view canvas').toDataURL(`image/${type}`, 0.95) };
    }, [take, TYPE, tick >= first - 30]);
    if (!got) continue;
    fs.writeFileSync(path.join(out, `frame-${String(n++).padStart(5, '0')}.${TYPE === 'png' ? 'png' : 'jpg'}`), Buffer.from(got.picture.split(',')[1], 'base64'));
    presses.push(got.held);
  }
  fs.writeFileSync(path.join(out, 'presses.json'), JSON.stringify(presses));
  await page.close();
  console.log(`${shot.name}: ${shot.level} from ${shot.from} s to ${shot.to} s, ${n} frames`);
}

(async () => {
  let shots;
  if (opt.level) {
    shots = [{ name: path.basename(opt.out ?? 'shot'), level: opt.level, from: Number(opt.from ?? 0), to: Number(opt.to ?? 5), out: opt.out ?? path.join(FILM, 'shot') }];
  } else {
    const all = require('./shots.json');
    const missing = names.filter((n) => !all.some((s) => s.name === n));
    if (missing.length) throw new Error(`No shot called ${missing.join(', ')} in shots.json`);
    shots = all.filter((s) => !names.length || names.includes(s.name)).map((s) => ({ ...s, out: path.join(FILM, s.name) }));
  }
  const browser = await chromium.launch();
  const queue = [...shots];
  const worker = async () => {
    for (let shot = queue.shift(); shot; shot = queue.shift()) await film(browser, shot, shot.out);
  };
  await Promise.all(Array.from({ length: Math.min(Number(opt.jobs ?? 3), shots.length) }, worker));
  await browser.close();
})().catch((e) => {
  console.error(e.message);
  process.exit(1);
});

/**
 * Takes the photographs the postcards and the key art are made from. They are the game itself,
 * played by its test bot, so they always show the game as it is.
 *
 *     npm run dev                      # in another terminal
 *     node tools/art/photos.cjs        # writes tools/art/photos/*.png, 240 by 240 each
 *     python3 tools/art/share.py       # crops them for the postcards and builds the key art
 *
 * Needs Playwright, which is not one of the project's dependencies (`npm i -g playwright`).
 * The window is sized so that the play view is 240 CSS pixels: one screen pixel per game pixel.
 */
const fs = require('node:fs');
const path = require('node:path');
const { chromium } = require('playwright');

const BASE = process.argv[2] ?? 'http://localhost:5173/';
const OUT = path.join(__dirname, 'photos');

/** Which phase, and how many seconds into the bot's game the picture is taken. */
const SHOTS = [
  { name: 'city', level: '1-2', after: 9 },
  { name: 'road', level: '2-2', after: 3 },
  { name: 'forest', level: '3-1', after: 10 },
  { name: 'beach', level: '4-1', after: 4 },
];

(async () => {
  const browser = await chromium.launch();
  const context = await browser.newContext({ viewport: { width: 270, height: 480 }, deviceScaleFactor: 1 });
  fs.mkdirSync(OUT, { recursive: true });
  for (const shot of SHOTS) {
    const page = await context.newPage();
    await page.goto(`${BASE}?debug=quiet&bot&level=${shot.level}`);
    await page.waitForSelector('#view canvas');
    await page.waitForTimeout(shot.after * 1000);
    const box = await page.locator('#view canvas').boundingBox();
    await page.screenshot({ path: path.join(OUT, `${shot.name}.png`), clip: { x: Math.round(box.x), y: Math.round(box.y), width: 240, height: 240 } });
    await page.close();
    console.log(`${shot.name}: ${shot.level} after ${shot.after} s`);
  }
  await browser.close();
})();

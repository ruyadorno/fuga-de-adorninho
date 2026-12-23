/**
 * The Adorninho logo of the frame: its small version, his face in a ring beside the name.
 *
 *     node tools/art/logo.cjs          # writes public/assets/frame/logo.png
 *
 * tools/art/originals/adorninho-logo-small.svg is the logo as it was drawn: the letters are
 * outlines, so no font is needed, and Adorninho is the game's own sprite, nine units of the
 * drawing to each of his pixels. It is rendered here at one screen pixel to a unit, so his
 * pixels stay whole, and cut to what is drawn, so the frame can place it by its edges.
 *
 * Needs Playwright, which is not one of the project's dependencies (`npm i -g playwright`).
 */
const fs = require('node:fs');
const path = require('node:path');
const { chromium } = require('playwright');

const SOURCE = path.join(__dirname, 'originals', 'adorninho-logo-small.svg');
const OUT = path.join(__dirname, '..', '..', 'public', 'assets', 'frame', 'logo.png');
/** Paler than this, a pixel is not part of the logo, out of 255. */
const FAINT = 10;

(async () => {
  const drawing = fs.readFileSync(SOURCE).toString('base64');
  const browser = await chromium.launch();
  const page = await browser.newPage();
  const png = await page.evaluate(
    async ({ svg, faint }) => {
      const image = new Image();
      image.src = `data:image/svg+xml;base64,${svg}`;
      await image.decode();
      const whole = document.createElement('canvas');
      whole.width = image.naturalWidth;
      whole.height = image.naturalHeight;
      const pen = whole.getContext('2d');
      pen.drawImage(image, 0, 0);
      const { data, width, height } = pen.getImageData(0, 0, whole.width, whole.height);
      let left = width;
      let top = height;
      let right = -1;
      let bottom = -1;
      for (let y = 0; y < height; y++) {
        for (let x = 0; x < width; x++) {
          if (data[(y * width + x) * 4 + 3] <= faint) continue;
          left = Math.min(left, x);
          right = Math.max(right, x);
          top = Math.min(top, y);
          bottom = Math.max(bottom, y);
        }
      }
      const cut = document.createElement('canvas');
      cut.width = right - left + 1;
      cut.height = bottom - top + 1;
      cut.getContext('2d').drawImage(whole, -left, -top);
      return { url: cut.toDataURL('image/png'), width: cut.width, height: cut.height };
    },
    { svg: drawing, faint: FAINT },
  );
  await browser.close();
  fs.writeFileSync(OUT, Buffer.from(png.url.split(',')[1], 'base64'));
  console.log(`logo: ${png.width} by ${png.height}`);
})();

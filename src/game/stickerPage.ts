import { COUNTER, GAME_TITLE, GAME_URL } from '../config';
import { counterEndpoint } from './counter';
import { STR } from '../strings';
import { fill } from './share';
import { STICKERS, type StickerId, isSecret } from './stickers';

/** The address of the page a sticker has on the site: a link to it shows the sticker in a chat. */
export function stickerPageUrl(id: StickerId): string {
  return `${GAME_URL}s/${id}/`;
}

function escape(s: string): string {
  return s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
}

/**
 * The page of one sticker, as a whole HTML document. It is written at build time
 * (vite.config.ts) and stands two folders under the game, so its own links are relative while
 * the addresses a link preview reads are whole ones. A secret sticker does not say how it is earned.
 * With a visit counter, the page counts its own opening the way the game does (src/counter.ts).
 */
export function stickerPageHtml(id: StickerId, counter: string | undefined = counterEndpoint(COUNTER)): string {
  const words = STR.stickers[id];
  const page = STR.stickerPage;
  const title = escape(fill(page.title, { name: words.name }));
  const secret = isSecret(id);
  const how = escape(secret ? page.secret : `${words.how}.`);
  const said = escape(secret ? `${page.secret} ${page.free}` : `${words.how}. ${page.dare} ${page.free}`);
  const url = stickerPageUrl(id);
  const picture = `${GAME_URL}assets/share/sticker-${id}.png`;
  const count = counter
    ? `
    <script>
      if (!navigator.webdriver && location.hostname === ${JSON.stringify(new URL(GAME_URL).hostname)}) new Image().src = ${JSON.stringify(counter)} + '?p=' + encodeURIComponent(location.pathname) + '&t=' + encodeURIComponent(document.title) + '&r=' + encodeURIComponent(document.referrer) + '&rnd=' + Math.random().toString(36).slice(2, 8);
    </script>`
    : '';
  return `<!doctype html>
<html lang="en">
  <head>
    <meta charset="utf-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1" />
    <meta name="theme-color" content="#0b0b0c" />
    <title>${title}</title>
    <meta name="description" content="${said}" />
    <link rel="canonical" href="${url}" />
    <link rel="icon" type="image/png" href="../../favicon.png" />
    <meta property="og:type" content="website" />
    <meta property="og:site_name" content="${escape(GAME_TITLE)}" />
    <meta property="og:title" content="${title}" />
    <meta property="og:description" content="${said}" />
    <meta property="og:url" content="${url}" />
    <meta property="og:image" content="${picture}" />
    <meta property="og:image:width" content="1200" />
    <meta property="og:image:height" content="630" />
    <meta name="twitter:card" content="summary_large_image" />
    <style>
      html { background: #0b0b0c; color: #fff; font: 18px/1.5 system-ui, sans-serif; }
      body { margin: 0; min-height: 100vh; display: grid; place-items: center; }
      main { width: min(92vw, 640px); padding: 24px 0; text-align: center; }
      img { display: block; width: 100%; height: auto; image-rendering: pixelated; border: 4px solid #8a7ad8; box-sizing: border-box; }
      h1 { margin: 24px 0 4px; font-size: 1.6rem; color: #ffd23a; }
      p { margin: 4px 0; color: #c8cbe6; }
      a { display: inline-block; margin-top: 24px; padding: 16px 36px; background: #ffd23a; color: #140c2c; font-weight: 700; letter-spacing: 0.08em; text-decoration: none; }
      a:hover, a:focus-visible { background: #fff; outline: none; }
    </style>
  </head>
  <body>
    <main>
      <img src="../../assets/share/sticker-${id}.png" width="1200" height="630" alt="${escape(words.name)}" />
      <h1>${escape(words.name)}</h1>
      <p>${how}</p>
      <p>${escape(page.about)}</p>
      <a href="../../">${escape(page.play)}</a>
    </main>${count}
  </body>
</html>
`;
}

/** Every page, with where it goes in the build. */
export function stickerPages(): Array<{ file: string; html: string }> {
  return STICKERS.map((s) => ({ file: `s/${s.id}/index.html`, html: stickerPageHtml(s.id) }));
}

import { COUNTER, GAME_URL } from '../config';
import { counterEndpoint } from './counter';
import { LANG, WORDS } from '../strings';
import { LANGS, type Lang } from './lang';
import { fill } from './share';
import { STICKERS, type StickerId, isSecret } from './stickers';

/** Where a sticker's page stands under the game: English at `s/<id>/`, any other language a folder below it. */
function folder(id: StickerId, lang: Lang): string {
  return lang === 'en' ? `s/${id}/` : `s/${id}/${lang}/`;
}

/**
 * The address of the page a sticker has on the site: a link to it shows the sticker in a chat.
 * Whoever shares it shares the page in the language they play in, since a chat cannot ask the
 * reader which one they speak.
 */
export function stickerPageUrl(id: StickerId, lang: Lang = LANG): string {
  return GAME_URL + folder(id, lang);
}

/** The picture a sticker's page shows, which has words on it too (tools/art/stickers.py). */
function pictureOf(id: StickerId, lang: Lang): string {
  return lang === 'en' ? `assets/share/sticker-${id}.png` : `assets/share/sticker-${id}-${lang}.png`;
}

function escape(s: string): string {
  return s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
}

/**
 * The page of one sticker in one language, as a whole HTML document. It is written at build time
 * (vite.config.ts) and stands two or three folders under the game, so its own links are relative
 * while the addresses a link preview reads are whole ones. A secret sticker does not say how it
 * is earned. With a visit counter, the page counts its own opening the way the game does
 * (src/counter.ts).
 */
export function stickerPageHtml(id: StickerId, counter: string | undefined = counterEndpoint(COUNTER), lang: Lang = 'en'): string {
  const all = WORDS[lang];
  const words = all.stickers[id];
  const page = all.stickerPage;
  const up = '../'.repeat(folder(id, lang).split('/').length - 1);
  const title = escape(fill(page.title, { name: words.name }));
  const secret = isSecret(id);
  const how = escape(secret ? page.secret : `${words.how}.`);
  const said = escape(secret ? `${page.secret} ${page.free}` : `${words.how}. ${page.dare} ${page.free}`);
  const url = stickerPageUrl(id, lang);
  const picture = GAME_URL + pictureOf(id, lang);
  // A preview takes a language with its country ("pt_BR"); plain English is what it assumes anyway.
  const locale = all.html.includes('-') ? `\n    <meta property="og:locale" content="${all.html.replace('-', '_')}" />` : '';
  const others = LANGS.map((l) => `\n    <link rel="alternate" hreflang="${WORDS[l].html}" href="${stickerPageUrl(id, l)}" />`).join('');
  const count = counter
    ? `
    <script>
      if (!navigator.webdriver && location.hostname === ${JSON.stringify(new URL(GAME_URL).hostname)}) new Image().src = ${JSON.stringify(counter)} + '?p=' + encodeURIComponent(location.host + location.pathname) + '&t=' + encodeURIComponent(document.title) + '&r=' + encodeURIComponent(document.referrer) + '&rnd=' + Math.random().toString(36).slice(2, 8);
    </script>`
    : '';
  return `<!doctype html>
<html lang="${all.html}">
  <head>
    <meta charset="utf-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1" />
    <meta name="theme-color" content="#0b0b0c" />
    <title>${title}</title>
    <meta name="description" content="${said}" />
    <link rel="canonical" href="${url}" />${others}
    <link rel="icon" type="image/png" href="${up}favicon.png" />
    <meta property="og:type" content="website" />${locale}
    <meta property="og:site_name" content="${escape(all.name)}" />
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
      <img src="${up}${pictureOf(id, lang)}" width="1200" height="630" alt="${escape(words.name)}" />
      <h1>${escape(words.name)}</h1>
      <p>${how}</p>
      <p>${escape(page.about)}</p>
      <a href="${up}">${escape(page.play)}</a>
    </main>${count}
  </body>
</html>
`;
}

/** Every page in every language, with where it goes in the build. */
export function stickerPages(): Array<{ file: string; html: string }> {
  return LANGS.flatMap((lang) => STICKERS.map((s) => ({ file: `${folder(s.id, lang)}index.html`, html: stickerPageHtml(s.id, undefined, lang) })));
}

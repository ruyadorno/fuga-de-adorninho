/**
 * The Instagram kit: pictures of the game and of its stickers in Instagram's sizes, and the
 * still layers the promo video is put together from.
 *
 *     node tools/promo/film.cjs            # first, with `npm run dev` running: films the game
 *     node tools/promo/kit.cjs <out dir>   # then this: writes game/, stickers/ and reel/
 *     python3 tools/promo/reel.py <out dir> <music file>   # and the video
 *
 * Every picture is a small page drawn by Chromium (needs Playwright, `npm i -g playwright`),
 * with the game's own pictures enlarged a whole number of times so that their pixels stay
 * whole. The lettering is Shrikhand (the logo's face) and Fredoka, both open fonts: `fonts.sh`
 * fetches them into .cache/fonts.
 *
 * Sizes: a feed post is 1080 by 1350 (4:5), a story or a reel 1080 by 1920 (9:16). In a story
 * Instagram covers the top 250 and the bottom 340 pixels with its own buttons, so nothing that
 * must be read stands there.
 */
const fs = require('node:fs');
const path = require('node:path');
const { chromium } = require('playwright');

const ROOT = path.join(__dirname, '..', '..');
const CACHE = path.join(__dirname, '.cache');
const FILM = path.join(CACHE, 'film');
const ASSETS = path.join(ROOT, 'public', 'assets');
const OUT = path.resolve(process.argv[2] ?? path.join(CACHE, 'out'));
const ONLY = process.argv.slice(3);

/**
 * The address the pictures show. Nobody can tap an address in a picture, so it is the short one
 * to type: Adorninho's own page, which opens with the game and a button to play it. The game
 * itself stays at GAME_URL (src/config.ts), and adorninho.com/fuga-de-adorninho sends people there.
 */
const ADDRESS = 'adorninho.com';

const INK = '#181038';
const RED = '#e03028';
const CREAM = '#fff8e6';

/** The promo's own words and choices. The stickers' names and rules are read from the game. */
const STR = require('./words.json');
const SHOTS = require('./shots.json');
const read = (file) => fs.readFileSync(path.join(ROOT, 'src', file), 'utf8');
STR.order = [];
STR.kinds = {};
for (const [, id, kind] of read('game/stickers.ts').matchAll(/\{ id: '(\w+)', kind: '(\w+)' \}/g)) {
  STR.order.push(id);
  STR.kinds[id] = kind;
}
STR.stickers = {};
for (const [, id, name, how] of read('strings/en.ts').matchAll(/^\s+(\w+): \{ name: '([^']+)', how: '([^']+)' \},$/gm)) STR.stickers[id] = { name, how };

const url = (file) => 'file://' + file;
const frame = (clip, n) => url(path.join(FILM, clip, `frame-${String(n).padStart(5, '0')}.jpg`));
const still = (name) => frame(STR.stills[name][0], STR.stills[name][1]);

const FONTS = `
@font-face{font-family:Shrikhand;src:url(${url(path.join(CACHE, 'fonts', 'Shrikhand.ttf'))})}
${[400, 500, 600, 700].map((w) => `@font-face{font-family:Fredoka;font-weight:${w};src:url(${url(path.join(CACHE, 'fonts', `Fredoka-${w}.ttf`))})}`).join('\n')}
`;

/** The grounds: a sunburst in one of the colours of the game's world. */
const GROUNDS = {
  sky: ['#4aa9f2', '#3c9aea', '#7cc4fa'],
  sun: ['#ffcb2e', '#fbbb14', '#ffe27a'],
  pink: ['#ff9cc0', '#f888b0', '#ffc4da'],
  violet: ['#8a7ad8', '#7a68cc', '#a99cec'],
  dusk: ['#3a2a78', '#30226a', '#5a3f9c'],
};

const CSS = `
${FONTS}
*{box-sizing:border-box}
html,body{margin:0;background:transparent}
body{font-family:Fredoka,sans-serif;color:${INK};-webkit-font-smoothing:antialiased}
.page{position:relative;overflow:hidden;display:flex;flex-direction:column;align-items:center}
${Object.entries(GROUNDS).map(([k, [a, b, c]]) => `.g-${k}{background:radial-gradient(circle at var(--sunx,50%) var(--sun,38%),${c}cc 0,${c}00 46%),repeating-conic-gradient(from 0deg at var(--sunx,50%) var(--sun,38%),${a} 0 7.5deg,${b} 7.5deg 15deg)}`).join('\n')}
.px{image-rendering:pixelated;display:block}
.shot{border:8px solid ${INK};border-radius:30px;box-shadow:0 12px 0 ${INK};overflow:hidden;background:${INK};flex:none}
.shot img{display:block;image-rendering:pixelated}
.h{font-family:Shrikhand,serif;font-style:italic;font-weight:400;color:${CREAM};margin:0;text-align:center;line-height:1.08;paint-order:stroke fill;-webkit-text-stroke:14px ${INK};text-shadow:0 8px 0 ${INK};text-wrap:balance}
.h.red{color:${RED};-webkit-text-stroke:0;text-shadow:none}
.t{margin:0;font-weight:600;text-align:center;text-wrap:balance;line-height:1.25}
.pill{display:inline-grid;place-items:center;border-radius:999px;border:6px solid ${INK};background:linear-gradient(#ffd950,#ffbe0d);box-shadow:inset 0 6px 0 rgba(255,255,255,.55),0 10px 0 ${INK};font-weight:700;letter-spacing:3px;color:${INK};text-align:center;white-space:nowrap;flex:none}
.tag{display:inline-block;border-radius:999px;background:rgba(24,16,56,.86);color:${CREAM};font-weight:600;white-space:nowrap}
.row{display:flex;justify-content:center;align-items:center}
.card{background:#fffdf5;border:8px solid ${INK};border-radius:34px;box-shadow:0 12px 0 ${INK}}
.btn{position:relative;display:grid;place-items:center;border:7px solid ${INK};border-radius:30px;box-shadow:inset 0 7px 0 rgba(255,255,255,.35),inset 0 -9px 0 rgba(24,16,56,.22),0 12px 0 ${INK};flex:none}
.btn.down{transform:translateY(9px);box-shadow:inset 0 7px 0 rgba(24,16,56,.25),0 3px 0 ${INK};filter:brightness(1.22) saturate(1.1)}
.btn.sprint{background:#3f72e6}.btn.duck{background:#fbc21c}.btn.jump{background:#37a83a}
.btn svg{display:block}
`;

const ARROWS = {
  duck: '<path d="M14 26 L40 52 L66 26" />',
  sprint: '<path d="M12 18 L38 40 L12 62" /><path d="M42 18 L68 40 L42 62" />',
  jump: '<path d="M14 54 L40 28 L66 54" />',
};
/** One of the three buttons, flat, in the colours the game's own have. */
function button(kind, w, h, down = false) {
  const s = Math.round(h * 0.62);
  const stroke = kind === 'duck' ? INK : '#ffffff';
  return `<div class="btn ${kind}${down ? ' down' : ''}" style="width:${w}px;height:${h}px"><svg width="${s}" height="${s}" viewBox="0 0 80 80" fill="none" stroke="${stroke}" stroke-width="11" stroke-linecap="round" stroke-linejoin="round">${ARROWS[kind]}</svg></div>`;
}

/** The title as the game letters it, `k` times its size: the English one, or the one of `lang` (`pt`, `fr`). */
function wordmark(k, lang) {
  const file = path.join(ASSETS, 'scenery', lang ? `title-logo-${lang}.png` : 'title-logo.png');
  const head = fs.readFileSync(file);
  return `<img class="px" src="${url(file)}" width="${head.readUInt32BE(16) * k}" height="${head.readUInt32BE(20) * k}">`;
}
/** A photograph of the game in its frame: `w` by `h` on the page, cut from `top` of the film's frame, which is 960 square. */
function shot(src, w, h = w, top = 0, zoom = 1) {
  const side = 960 * zoom;
  return `<div class="shot" style="width:${w + 16}px;height:${h + 16}px"><img src="${src}" width="${side}" height="${side}" style="margin:${-top * zoom}px 0 0 ${Math.round((w - side) / 2)}px"></div>`;
}
function address(size) {
  return `<span class="tag" style="font-size:${size}px;padding:${Math.round(size * 0.3)}px ${Math.round(size * 0.75)}px">${ADDRESS}</span>`;
}
function pill(words, size) {
  return `<span class="pill" style="font-size:${size}px;padding:${Math.round(size * 0.55)}px ${Math.round(size * 1.1)}px">${words}</span>`;
}
function page(w, h, ground, body, style = '') {
  return `<div class="page g-${ground}" style="width:${w}px;height:${h}px;${style}">${body}</div>`;
}

const FEED = [1080, 1350];
const STORY = [1080, 1920];

// ---------------------------------------------------------------------------------------------
// The game
// ---------------------------------------------------------------------------------------------

/** The poster: the title over a photograph of the beach, and where to play. */
function cover([w, h]) {
  const tall = h > 1500;
  const side = 960;
  return page(w, h, 'sky', `
    <div style="height:${tall ? 262 : 30}px;flex:none"></div>
    <div style="position:relative;z-index:2">${wordmark(tall ? 5 : 4)}</div>
    <div style="margin-top:${tall ? -40 : -30}px">${shot(still('cover'), side, tall ? 790 : 730, tall ? 150 : 200)}</div>
    <div style="margin-top:-58px;position:relative;z-index:2">${pill(STR.cover.cta, tall ? 46 : 44)}</div>
    <p class="t" style="margin-top:${tall ? 50 : 30}px;font-size:${tall ? 44 : 40}px;color:${CREAM};text-shadow:0 3px 0 ${INK}">${STR.cover.line}</p>
    <div style="margin-top:${tall ? 30 : 20}px">${address(tall ? 50 : 44)}</div>
  `, `--sun:${tall ? 44 : 50}%`);
}

/** Four photographs with a name under each: the places, or the boss's four machines. */
function four(size, ground, words, names, tagAt = 'top') {
  const [w, h] = size;
  const tall = h > 1500;
  // In a post a photograph is half the film's size and loses a little of its sky; a story has room for all of it.
  const cells = names.map((n, i) => `
    <div style="position:relative">
      ${shot(still(n), 480, tall ? 480 : 444, tall ? 0 : 60, 0.5)}
      <span class="tag" style="position:absolute;left:24px;${tagAt}:${tagAt === 'top' ? 24 : 36}px;font-size:${tall ? 36 : 34}px;padding:6px 22px">${words.names[i]}</span>
    </div>`);
  return page(w, h, ground, `
    <div style="height:${tall ? 262 : 40}px;flex:none"></div>
    <h1 class="h" style="font-size:${words.title.length > 20 ? (tall ? 74 : 70) : tall ? 84 : 78}px;white-space:nowrap">${words.title}</h1>
    <p class="t" style="margin-top:${tall ? 26 : 16}px;font-size:${tall ? 42 : 38}px;color:${ground === 'dusk' ? CREAM : INK};max-width:960px">${words.line}</p>
    <div style="margin-top:${tall ? 44 : 26}px;display:grid;grid-template-columns:auto auto;gap:${tall ? 30 : 24}px 24px">${cells.join('')}</div>
    <div style="margin-top:${tall ? 60 : 34}px">${address(tall ? 50 : 44)}</div>
  `, `--sun:${tall ? 50 : 56}%`);
}

/** The three buttons under a photograph of a jump. */
function buttons([w, h]) {
  const words = STR.buttons;
  const keys = ['sprint', 'duck', 'jump'];
  return page(w, h, 'sun', `
    <div style="height:44px;flex:none"></div>
    <h1 class="h" style="font-size:92px">${words.title}</h1>
    <p class="t" style="margin-top:16px;font-size:38px;max-width:940px">${words.line}</p>
    <div style="margin-top:28px">${shot(still('buttons'), 960, 560, 220)}</div>
    <div class="row" style="margin-top:40px;gap:30px">${keys.map((k, i) => `
      <div style="display:grid;justify-items:center;gap:20px">${button(k, 300, 160, i === 2)}<span style="font-weight:700;font-size:42px">${words.names[i]}</span></div>`).join('')}</div>
    <div style="margin-top:26px">${address(44)}</div>
  `, '--sun:52%');
}

const ORDER = STR.order;
const SHEET = url(path.join(ASSETS, 'sprites', 'stickers.png'));
/** One sticker cut from the album's sheet, its pixels `k` screen pixels each. */
function sticker(id, k, style = '') {
  const i = ORDER.indexOf(id);
  const x = (i % 5) * 38;
  const y = Math.floor(i / 5) * 38;
  return `<div style="width:${38 * k}px;height:${38 * k}px;overflow:hidden;flex:none;${style}"><img class="px" src="${SHEET}" width="${190 * k}" height="${(Math.ceil(ORDER.length / 5)) * 38 * k}" style="margin:${-y * k}px 0 0 ${-x * k}px"></div>`;
}
function mystery(k) {
  const s = 38 * k;
  return `<div style="width:${s}px;height:${s}px;flex:none;display:grid;place-items:center;border:${k}px solid ${INK};outline:${2 * k}px solid #fff;outline-offset:${-3 * k}px;background:linear-gradient(#8a7ad8,#463696);font-family:Shrikhand;font-size:${s * 0.56}px;color:#fff;text-shadow:0 ${k}px 0 ${INK}">?</div>`;
}

/** The album: all twenty, the four secrets as question marks. */
function album([w, h]) {
  const tall = h > 1500;
  const words = STR.album;
  const k = 5;
  const tiles = ORDER.map((id, i) => `<div style="transform:rotate(${[-2, 1.5, -1, 2, -1.5][(i * 3) % 5]}deg);filter:drop-shadow(0 6px 0 rgba(24,16,56,.28))">${STR.kinds[id] === 'secret' ? mystery(k) : sticker(id, k)}</div>`);
  return page(w, h, 'sky', `
    <div style="height:${tall ? 262 : 36}px;flex:none"></div>
    <h1 class="h" style="font-size:${tall ? 84 : 78}px">${words.title}</h1>
    <div class="card" style="margin-top:${tall ? 44 : 26}px;width:984px;padding:${tall ? 44 : 26}px 0 ${tall ? 46 : 30}px;background:#fdf4dc;display:grid;justify-items:center;gap:${tall ? 34 : 18}px">
      <div class="h red" style="font-size:${tall ? 60 : 52}px">${words.cover}</div>
      <div style="display:grid;grid-template-columns:repeat(5,auto);gap:${tall ? '30px 0' : '14px 0'};justify-content:space-evenly;width:100%">${tiles.join('')}</div>
    </div>
    <p class="t" style="margin-top:${tall ? 54 : 34}px;font-size:${tall ? 44 : 40}px;color:${CREAM};text-shadow:0 3px 0 ${INK};max-width:1000px">${words.line}</p>
    <div style="margin-top:${tall ? 30 : 18}px">${address(tall ? 50 : 44)}</div>
  `, '--sun:50%');
}

// ---------------------------------------------------------------------------------------------
// One sticker
// ---------------------------------------------------------------------------------------------

const KIND_GROUND = { journey: 'sky', skill: 'sun', collection: 'pink', secret: 'violet' };

function stickerCard(id, [w, h]) {
  const tall = h > 1500;
  const kind = STR.kinds[id];
  const words = STR.stickers[id];
  const how = kind === 'secret' ? STR.sticker.secret : `${words.how}.`;
  const n = ORDER.indexOf(id) + 1;
  const k = tall ? 16 : 15;
  const light = kind === 'secret' || kind === 'journey';
  return page(w, h, KIND_GROUND[kind], `
    <div style="height:${tall ? 270 : 50}px;flex:none"></div>
    <span class="tag" style="font-size:${tall ? 38 : 34}px;padding:10px 30px">${STR.sticker.count.replace('{n}', n).replace('{of}', ORDER.length)} · ${STR.sticker.kinds[kind]}</span>
    <div style="flex:1"></div>
    <div style="transform:rotate(-4deg);filter:drop-shadow(0 16px 0 ${INK})">${sticker(id, k)}</div>
    <h1 class="h" style="margin-top:${tall ? 84 : 58}px;font-size:${words.name.length > 18 ? (tall ? 82 : 76) : tall ? 104 : 96}px;max-width:1000px">${words.name}</h1>
    <p class="t" style="margin-top:${tall ? 34 : 22}px;font-size:${tall ? 46 : 42}px;max-width:900px;color:${light ? CREAM : INK};${light ? `text-shadow:0 3px 0 ${INK}` : ''}">${how}</p>
    <div style="flex:1.2"></div>
    <div class="row" style="gap:30px;margin-bottom:${tall ? 356 : 44}px">${wordmark(2)}<div style="display:grid;gap:12px;justify-items:start"><span style="font-weight:700;font-size:${tall ? 36 : 34}px;color:${light ? CREAM : INK};${light ? `text-shadow:0 3px 0 ${INK}` : ''}">${STR.sticker.cta}</span>${address(tall ? 44 : 42)}</div></div>
  `, `--sun:${tall ? 40 : 36}%`);
}

// ---------------------------------------------------------------------------------------------
// The video's still layers
// ---------------------------------------------------------------------------------------------

/**
 * Where things stand in the video, in its 1080 by 1920 pixels. reel.py reads this. The play view is as wide as the
 * screen (four and a half screen pixels to each of the game's), the logo stands over it and the address under it, and
 * the words lie over its top. No buttons. Instagram covers the top 250 and the bottom 340 pixels with its own things,
 * so all of it stands between them.
 */
const REEL = {
  size: STORY,
  view: [0, 400, 1080, 1080],
  radius: 0,
  logo: [416, 232],
  caption: [0, 350, 1080, 290],
  // Where the words go in a scene that keeps him at the top of the view (`low` in its cut).
  captionLow: [0, 1105, 1080, 290],
  foot: 1536,
  end: { view: [60, 680, 960, 640], radius: 22, top: 250, pill: [0, 1280, 1080] },
};

/**
 * The same video on a wide screen, 1920 by 1080, for YouTube: the play view in the middle, as tall as the screen
 * (four and a half screen pixels to each of the game's), the words large on one line across its top, the logo at the
 * foot of the bar on its left and the address at the foot of the one on its right. No buttons here. The closing card
 * has a smaller view, beside the title and where to play. A version is made wide when it names the file (`wide` in
 * words.json).
 */
const WIDE = {
  size: [1920, 1080],
  view: [420, 0, 1080, 1080],
  radius: 0,
  bars: [[0, 412], [1508, 412]],
  caption: [0, 16, 1920, 250],
  // Where the words go in a scene that keeps him at the top of the view (`low` in its cut): lower down, clear of the foot.
  captionLow: [0, 700, 1920, 250],
  foot: 968,
  end: { column: [60, 900], view: [1020, 220, 840, 640], radius: 22, top: 172, pill: [60, 536, 900] },
};

function hole([x, y, w, h]) {
  return `<div class="shot" style="position:absolute;left:${x - 8}px;top:${y - 8}px;width:${w + 16}px;height:${h + 16}px;background:#000"></div>`;
}
function reelGround(ground) {
  const [x, y, w, h] = REEL.view;
  const [wide, top] = REEL.logo;
  return page(1080, 1920, ground, `
    <img src="${url(path.join(ASSETS, 'frame', 'logo.png'))}" width="${wide}" height="${Math.round((wide * 344) / 1278)}" style="position:absolute;left:${(1080 - wide) / 2}px;top:${top}px">
    <div style="position:absolute;left:${x}px;top:${y - 8}px;width:${w}px;height:${h + 16}px;background:#000;border:solid ${INK};border-width:8px 0"></div>
    <div style="position:absolute;left:0;width:1080px;top:${REEL.foot - 60}px;height:120px;display:grid;place-items:center">${address(46)}</div>
  `, `--sun:${((y + h / 2) / 1920) * 100}%`);
}
function reelCaption(words) {
  const [, , w, h] = REEL.caption;
  return `<div style="width:${w}px;height:${h}px;display:grid;place-items:center"><h1 class="h" style="font-size:98px;max-width:1000px;transform:rotate(-2deg)">${words}</h1></div>`;
}
function reelEnd(words) {
  const [x, y, w, h] = REEL.end.view;
  return page(1080, 1920, 'sky', `
    <div style="height:${REEL.end.top}px;flex:none"></div>
    ${wordmark(5, words.title)}
    ${hole([x, y, w, h])}
    <div style="position:absolute;left:0;right:0;top:${y + h + 120}px;display:grid;justify-items:center;gap:26px">
      <p class="t" style="font-size:44px;color:${CREAM};text-shadow:0 3px 0 ${INK}">${words.line}</p>
      ${address(58)}
    </div>
  `, `--sun:${((y + h / 2) / 1920) * 100}%`);
}

function wideColumn([left, width], top, body, gap = 0) {
  return `<div style="position:absolute;left:${left}px;width:${width}px;top:${top}px;display:grid;justify-items:center;gap:${gap}px">${body}</div>`;
}
/** The ground of a scene: the place of the play view, edge to edge between two lines of ink, and what stands at the foot of the bars. */
function wideGround(ground) {
  const [x, y, w, h] = WIDE.view;
  const foot = ([left, width], body) => `<div style="position:absolute;left:${left}px;width:${width}px;top:${WIDE.foot - 60}px;height:120px;display:grid;place-items:center">${body}</div>`;
  return page(1920, 1080, ground, `
    <div style="position:absolute;left:${x - 8}px;top:${y}px;width:${w + 16}px;height:${h}px;background:#000;border:solid ${INK};border-width:0 8px"></div>
    ${foot(WIDE.bars[0], `<img src="${url(path.join(ASSETS, 'frame', 'logo.png'))}" width="350" height="94">`)}
    ${foot(WIDE.bars[1], address(40))}
  `, '--sun:50%');
}
/** The words of a scene, on one line: they lie over the top of the play view and reach into the bars. */
function wideCaption(words) {
  const [, , w, h] = WIDE.caption;
  return `<div style="width:${w}px;height:${h}px;display:grid;place-items:center"><h1 class="h" style="font-size:100px;white-space:nowrap;-webkit-text-stroke-width:16px;text-shadow:0 9px 0 ${INK};transform:rotate(-1.5deg)">${words}</h1></div>`;
}
function wideEnd(reel) {
  const [x, y, w, h] = WIDE.end.view;
  return page(1920, 1080, 'sky', `
    ${wideColumn(WIDE.end.column, WIDE.end.top, wordmark(4, reel.title))}
    ${hole(WIDE.end.view)}
    ${wideColumn(WIDE.end.column, WIDE.end.pill[1] + 170, `<p class="t" style="font-size:40px;color:${CREAM};text-shadow:0 3px 0 ${INK}">${reel.line}</p>${address(54)}`, 26)}
  `, `--sunx:${((x + w / 2) / 1920) * 100}%;--sun:${((y + h / 2) / 1080) * 100}%`);
}

// ---------------------------------------------------------------------------------------------

const JOBS = [];
const add = (file, html, size, clear = false) => JOBS.push({ file, html, size, clear });

for (const [name, size] of [['feed', FEED], ['story', STORY]]) {
  add(`game/${name}-1-cover.png`, cover(size), size);
  add(`game/${name}-2-the-way.png`, four(size, 'sky', STR.way, ['city', 'road', 'forest', 'beach']), size);
  add(`game/${name}-3-the-boss.png`, four(size, 'dusk', STR.boss, ['heli', 'lorry', 'jaguar', 'digger'], 'bottom'), size);
  add(`game/${name}-${name === 'feed' ? 5 : 4}-sticker-album.png`, album(size), size);
  for (const id of ORDER) add(`stickers/${name}/${String(ORDER.indexOf(id) + 1).padStart(2, '0')}-${id}.png`, stickerCard(id, size), size);
}
add('game/feed-4-three-buttons.png', buttons(FEED), FEED);

// The video's layers: the grounds and the buttons are every version's, the words are each one's own.
for (const g of new Set(Object.values(STR.reels).flatMap((r) => r.cut.map((c) => c.ground).filter(Boolean)))) add(`reel/ground-${g}.png`, reelGround(g), STORY);
for (const [name, reel] of Object.entries(STR.reels)) {
  add(`reel/${name}/end.png`, reelEnd(reel), STORY);
  add(`reel/${name}/pill.png`, `<div style="padding:0 0 14px">${pill(reel.pill, 48)}</div>`, null, true);
  for (const [key, words] of Object.entries(reel.captions)) add(`reel/${name}/caption-${key}.png`, reelCaption(words), [REEL.caption[2], REEL.caption[3]], true);
}

// The wide video's layers, laid out as the tall one's are, in a folder of their own.
for (const g of new Set(Object.values(STR.reels).filter((r) => r.wide).flatMap((r) => r.cut.map((c) => c.ground).filter(Boolean)))) add(`reel/wide/ground-${g}.png`, wideGround(g), WIDE.size);
for (const [name, reel] of Object.entries(STR.reels)) {
  if (!reel.wide) continue;
  add(`reel/wide/${name}/end.png`, wideEnd(reel), WIDE.size);
  add(`reel/wide/${name}/pill.png`, `<div style="padding:0 0 14px">${pill(reel.pill, 42)}</div>`, null, true);
  for (const [key, words] of Object.entries(reel.captions)) add(`reel/wide/${name}/caption-${key}.png`, wideCaption(words), [WIDE.caption[2], WIDE.caption[3]], true);
}
(async () => {
  const browser = await chromium.launch();
  const tab = await browser.newPage({ viewport: { width: 1080, height: 1920 }, deviceScaleFactor: 1 });
  let made = 0;
  const sheet = path.join(CACHE, 'page.html');
  for (const job of JOBS) {
    if (ONLY.length && !ONLY.some((o) => job.file.includes(o))) continue;
    const file = path.join(OUT, job.file);
    fs.mkdirSync(path.dirname(file), { recursive: true });
    // A page from a file, and not set from here, so that it may read the pictures and fonts on the disk.
    fs.writeFileSync(sheet, `<!doctype html><meta charset="utf-8"><style>${CSS}</style><body><div id="it" style="display:inline-block;vertical-align:top">${job.html}</div></body>`);
    await tab.setViewportSize({ width: Math.max(1080, job.size ? job.size[0] : 0), height: 1920 });
    await tab.goto(url(sheet), { waitUntil: 'load' });
    await tab.evaluate(() => document.fonts.ready);
    await tab.locator('#it').screenshot({ path: file, omitBackground: job.clear });
    made++;
  }
  fs.mkdirSync(path.join(OUT, 'reel'), { recursive: true });
  fs.writeFileSync(path.join(OUT, 'reel', 'layout.json'), JSON.stringify({ ...REEL, wide: WIDE, shots: SHOTS, reels: Object.fromEntries(Object.entries(STR.reels).map(([name, r]) => [name, { file: r.file, wide: r.wide, cut: r.cut }])) }, null, 2));
  await browser.close();
  console.log(`${made} pictures in ${OUT}`);
})();

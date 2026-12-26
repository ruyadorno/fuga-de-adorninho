import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { LANGS } from '../src/game/lang';
import { STICKERS } from '../src/game/stickers';
import { TALKS } from '../src/game/talk';
import { TALK } from '../src/tuning';
import { LANG, STR, WORDS } from '../src/strings';
import type { Words } from '../src/strings';

type Font = 'arcade' | 'tiny';

/** How wide each letter of a pixel font is, from the font's own file. */
function advances(font: Font): Map<string, number> {
  const xml = readFileSync(new URL(`../public/assets/fonts/${font}.xml`, import.meta.url), 'utf8');
  return new Map([...xml.matchAll(/<char id="(\d+)"[^>]*xadvance="(\d+)"/g)].map((m) => [String.fromCodePoint(Number(m[1])), Number(m[2])]));
}
const WIDTHS: Record<Font, Map<string, number>> = { arcade: advances('arcade'), tiny: advances('tiny') };

/** The widest line of a text, in game pixels. A letter the font does not have is as wide as the view. */
function width(text: string, font: Font): number {
  return Math.max(...text.split('\n').map((line) => [...line].reduce((sum, ch) => sum + (WIDTHS[font].get(ch) ?? 240), 0)));
}

/** Every string of a language, with the path of keys that leads to it. */
function leaves(words: unknown, path = ''): Array<[string, string]> {
  if (typeof words === 'string') return [[path, words]];
  return Object.entries(words as Record<string, unknown>).flatMap(([key, value]) => leaves(value, path ? `${path}.${key}` : key));
}

/** The blanks of a text, whatever order its language puts them in. */
const blanks = (s: string): Set<string> => new Set(s.match(/\{\w+\}/g));

/** What goes on the pixel fonts and how much room it has, in game pixels: the view is 240 wide. */
function fits(w: Words): Array<[what: string, text: string, font: Font, room: number]> {
  const centred = 232;
  const album = `${w.title.album} ${STICKERS.length}/${STICKERS.length}`;
  const legend = (...parts: string[]): string => parts.join('');
  return [
    // The title's menu is a panel 132 wide with the words 22 in from its edge.
    ...[w.title.play, w.title.resume, w.title.newGame, w.title.story, w.title.tips, w.title.scores, album, w.title.share].map((t): [string, string, Font, number] => ['title menu', t, 'arcade', 106]),
    // A row of hints along the bottom: the chips and gaps take about 60 of the 240.
    ['legend', legend(w.title.choose, w.title.ok), 'tiny', 180],
    ['legend', legend(w.story.skip, w.story.next), 'tiny', 180],
    ['legend', legend(w.scores.share, w.scores.back), 'tiny', 180],
    ['legend', legend(w.album.choose, w.album.ok), 'tiny', 180],
    ['legend', legend(w.initials.letter, w.initials.ok), 'tiny', 180],
    // The tips have three hints in their row: the chips and gaps take about 55 of the 240.
    ['legend', legend(w.tips.next, w.tips.prev, w.tips.back), 'tiny', 175],
    // A tip's name stands in the middle of its panel, clear of the page number at the right of it.
    ...Object.values(w.tips.pages).map((t): [string, string, Font, number] => ['tip name', t.name, 'arcade', 176]),
    ...Object.values(w.tips.pages).map((t): [string, string, Font, number] => ['tip', t.how, 'arcade', 226]),
    // What a prize is worth is said right of him, about x 164: it has 76 pixels to each side of that.
    ['tip toast', w.game.extraLife, 'arcade', 152],
    ...[...w.story.captions, ...w.ending.captions, w.ending.flowers, ...w.over.captions].map((t): [string, string, Font, number] => ['caption', t, 'arcade', centred]),
    // A hint with a picture beside it has that much less room.
    ['hint', w.game.pao, 'arcade', 208],
    // The sprint sign: the room left of its arrows (SPRINT_SIGN in src/views/objects.ts). The jaguar's board is as wide.
    ['sign', w.game.sprint, 'tiny', 29],
    ...[w.game.checkpoint, w.game.extraLife, w.game.gameOver].map((t): [string, string, Font, number] => ['toast', t, 'arcade', centred]),
    ...[w.boss.dodge, w.boss.stomp, w.boss.again, w.truck.dodge, w.truck.stomp, w.digger.step, w.jaguar.watch, w.jaguar.stomp, ...Object.values(w.jungle)].map((t): [string, string, Font, number] => ['advice', t, 'arcade', centred]),
    // A message of the talk before a fight stands beside a face: so many letters of the big font to a line.
    ...TALKS.flatMap((id) => w.talk[id].map((t): [string, string, Font, number] => [`talk ${id}`, t, 'arcade', TALK.columns * 8])),
    // Over it, the name of whoever speaks.
    ...[w.talk.hero, w.boss.name].map((t): [string, string, Font, number] => ['talk name', t, 'tiny', TALK.columns * 8]),
    // The boss's name stands left of his lives: three boxes for most, nine for the last.
    ['boss', w.boss.name, 'tiny', 60],
    ['boss', w.digger.name, 'tiny', 80],
    // The game over menu: a panel 200 wide with the words 36 in.
    ...[w.over.continue, w.over.share, w.over.end].map((t): [string, string, Font, number] => ['game over', t, 'arcade', 160]),
    ...[w.over.fromCheckpoint, w.over.fromStart, w.over.scoreReset, w.over.shareScore, w.over.shareGoOn, w.over.shareEnd, w.over.notFromTitle, w.over.notKept].map((t): [string, string, Font, number] => ['game over', t, 'tiny', 160]),
    // The tally: a name on the left and up to six digits on the right of 172 pixels.
    ...[w.tally.time, w.tally.timeBonus, `${w.tally.lifeBonus} x10`, w.tally.total, w.tally.lifeReward].map((t): [string, string, Font, number] => ['tally', t, 'arcade', 116]),
    ['tally', w.tally.flowers, 'arcade', 100],
    ...[w.tally.title, w.tally.bossTitle, w.initials.title, `${w.initials.score} 000000`, `${w.initials.top} 000000`, w.scores.title, w.scores.empty].map((t): [string, string, Font, number] => ['heading', t, 'arcade', centred]),
    ['album', `${w.album.title} ${STICKERS.length}/${STICKERS.length}`, 'arcade', centred],
    // Under the album: SHARE on the left and BACK on the right of 216 pixels.
    ['album', w.title.share + w.album.back, 'arcade', 200],
    ['album', w.album.secretHow, 'tiny', 216],
    ['dare', w.dare.open.replace('{name}', 'WWW').replace('{score}', `9${w.thousands}999${w.thousands}999`), 'tiny', centred],
    ['dare', w.dare.beaten.replace('{name}', 'WWW'), 'tiny', centred],
    ...STICKERS.map((s): [string, string, Font, number] => [`sticker ${s.id}`, w.stickers[s.id].name.toUpperCase(), 'arcade', centred]),
    // How a sticker is earned is one line of the 216 there are: a second one would run into SHARE and BACK.
    ...STICKERS.map((s): [string, string, Font, number] => [`sticker ${s.id}`, w.stickers[s.id].how.toUpperCase(), 'tiny', 214]),
    // A new sticker's notice: the name beside its picture.
    ...STICKERS.map((s): [string, string, Font, number] => [`notice ${s.id}`, w.stickers[s.id].name.toUpperCase(), 'tiny', 190]),
    ['notice', w.album.got, 'tiny', 190],
    ...[w.controlsTest.duck, w.controlsTest.sprint, w.controlsTest.jump].map((t): [string, string, Font, number] => ['controls', t, 'tiny', 64]),
  ];
}

describe('the words of the game', () => {
  it('are English away from a browser', () => {
    expect(LANG).toBe('en');
    expect(STR).toBe(WORDS.en);
  });

  it.each(LANGS)('%s has every text of the English, with the same blanks to fill in', (lang) => {
    const english = leaves(WORDS.en);
    const other = new Map(leaves(WORDS[lang]));
    expect([...other.keys()]).toEqual(english.map(([path]) => path));
    for (const [path, text] of english) {
      expect(other.get(path)!.length, path).toBeGreaterThan(0);
      expect(blanks(other.get(path)!), path).toEqual(blanks(text));
    }
    expect(WORDS[lang].months).toHaveLength(12);
  });

  it.each(LANGS)('%s uses only letters the pixel fonts have', (lang) => {
    for (const [path, text] of leaves(WORDS[lang])) {
      for (const ch of text.replace(/\n/g, '') + text.toUpperCase().replace(/\n/g, '')) {
        expect(WIDTHS.arcade.has(ch) && WIDTHS.tiny.has(ch), `"${ch}" in ${path}`).toBe(true);
      }
    }
  });

  it.each(LANGS)('%s fits where it is written', (lang) => {
    for (const [what, text, font, room] of fits(WORDS[lang])) expect(width(text, font), `${what}: "${text}"`).toBeLessThanOrEqual(room);
  });

  it.each(LANGS)('%s says a tip in three lines at most', (lang) => {
    for (const [id, tip] of Object.entries(WORDS[lang].tips.pages)) expect(tip.how.split('\n').length, id).toBeLessThanOrEqual(3);
  });

  it.each(LANGS)('%s has a talk of three to five messages before each fight, each three lines at most', (lang) => {
    for (const id of TALKS) {
      const talk = WORDS[lang].talk[id];
      expect(talk.length, id).toBeGreaterThanOrEqual(TALK.messages[0]);
      expect(talk.length, id).toBeLessThanOrEqual(TALK.messages[1]);
      for (const message of talk) expect(message.split('\n').length, message).toBeLessThanOrEqual(TALK.rows);
    }
  });

  it('keeps the print of the game\'s world in Portuguese, whatever the language', () => {
    for (const lang of LANGS) {
      expect(WORDS[lang].postcard).toEqual(WORDS.en.postcard);
      expect(WORDS[lang].album.cover).toBe(WORDS.en.album.cover);
      for (const id of ['cafe', 'caramelo', 'hearts', 'pula'] as const) expect(WORDS[lang].stickers[id].name).toBe(WORDS.en.stickers[id].name);
    }
  });

  it('never says where he goes as "from the ... to the sea", in any language', () => {
    const shapes = [/\bfrom the\b.*\bto the sea\b/i, /\bd[oa]s?\b.*\b(ao|até o|pro|para o) mar\b/i, /(\bdu|\bde la|\bde l'|\bdes)\b.*\b(à|jusqu'à) la mer\b/i];
    for (const lang of LANGS) for (const [path, text] of leaves(WORDS[lang])) for (const shape of shapes) expect(text.replace(/\n/g, ' '), path).not.toMatch(shape);
  });

  it('calls the third act the jungle in English, never the forest', () => {
    for (const [path, text] of leaves(WORDS.en)) expect(text, path).not.toMatch(/\bforests?\b/i);
  });

  it('calls each language by its own name, and tells a page which one it is', () => {
    expect(LANGS.map((l) => WORDS[l].language)).toEqual(['ENGLISH', 'PORTUGUÊS', 'FRANÇAIS']);
    expect(LANGS.map((l) => WORDS[l].html)).toEqual(['en', 'pt-BR', 'fr']);
  });
});

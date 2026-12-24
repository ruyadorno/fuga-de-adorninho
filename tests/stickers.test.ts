import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { COUNTER, GAME_URL } from '../src/config';
import { LANGS } from '../src/game/lang';
import { stickerPageHtml, stickerPageUrl, stickerPages } from '../src/game/stickerPage';
import { type PhaseEnd, STICKERS, cleanAlbum, countStickers, forFlower, forGameOver, forHit, forPhaseClear, forRunStart, paste } from '../src/game/stickers';
import { STR, WORDS } from '../src/strings';
import { STICKER } from '../src/tuning';

/** A phase scraped through: nothing about it earns a sticker. */
const end = (over: Partial<PhaseEnd> = {}): PhaseEnd => ({
  phase: '1-2',
  boss: false,
  whole: true,
  livesLost: 2,
  falls: 1,
  secondsUnderPar: 0,
  flowers: 1,
  flowersTotal: 3,
  pao: 10,
  paoTotal: 40,
  total: 20000,
  oneGo: false,
  everyFlower: false,
  weekday: 3,
  ...over,
});

describe('the sticker album', () => {
  it('has twenty stickers, each with a name and a way to earn it', () => {
    expect(STICKERS).toHaveLength(20);
    expect(new Set(STICKERS.map((s) => s.id)).size).toBe(20);
    for (const s of STICKERS) {
      expect(STR.stickers[s.id].name.length).toBeGreaterThan(0);
      expect(STR.stickers[s.id].how.length).toBeGreaterThan(0);
    }
  });

  it('is in the same order as the sheet of pictures', () => {
    const tool = readFileSync('tools/art/stickers.py', 'utf8');
    const order = /ORDER = \[([^\]]+)\]/.exec(tool)?.[1]?.match(/'([a-z]+)'/g)?.map((s) => s.slice(1, -1));
    expect(order).toEqual(STICKERS.map((s) => s.id));
  });

  it('gives nothing for a phase scraped through', () => {
    expect(forPhaseClear(end())).toEqual([]);
  });

  it('gives a sticker of the journey at the end of the first phase and of each boss', () => {
    expect(forPhaseClear(end({ phase: '1-1' }))).toEqual(['today']);
    expect(forPhaseClear(end({ phase: '1-3', boss: true }))).toEqual(['rotor']);
    expect(forPhaseClear(end({ phase: '2-3', boss: true }))).toEqual(['road']);
    expect(forPhaseClear(end({ phase: '3-3', boss: true }))).toEqual(['kitty']);
    expect(forPhaseClear(end({ phase: '4-3', boss: true }))).toEqual(['beach']);
  });

  it('wants a whole phase for a clean one, and tells a boss from a phase', () => {
    expect(forPhaseClear(end({ livesLost: 0 }))).toEqual(['scratch']);
    expect(forPhaseClear(end({ livesLost: 0, whole: false }))).toEqual([]);
    expect(forPhaseClear(end({ phase: '2-3', boss: true, livesLost: 0 }))).toEqual(['road', 'claw']);
  });

  it('knows the skills: early, dry, six figures, every pão de queijo of a phase', () => {
    expect(forPhaseClear(end({ secondsUnderPar: STICKER.early }))).toEqual(['early']);
    expect(forPhaseClear(end({ secondsUnderPar: STICKER.early - 0.1 }))).toEqual([]);
    expect(forPhaseClear(end({ phase: '4-2', falls: 0 }))).toEqual(['dry']);
    expect(forPhaseClear(end({ phase: '4-1', falls: 0 }))).toEqual([]);
    expect(forPhaseClear(end({ total: STICKER.figures }))).toEqual(['figures']);
    expect(forPhaseClear(end({ pao: 40 }))).toEqual(['cafe']);
    // A boss phase has no pão de queijo to collect, so it cannot give that one.
    expect(forPhaseClear(end({ pao: 0, paoTotal: 0 }))).toEqual([]);
  });

  it('knows the flowers: a phase full of them, and the whole game', () => {
    expect(forPhaseClear(end({ flowers: 3 }))).toEqual(['bouquet']);
    expect(forPhaseClear(end({ flowers: 0, flowersTotal: 0 }))).toEqual([]);
    expect(forPhaseClear(end({ everyFlower: true }))).toEqual(['garden']);
    expect(forFlower()).toEqual(['first']);
    expect(forFlower(STICKER.rottenWindow)).toEqual(['first', 'rotten']);
    expect(forFlower(STICKER.rottenWindow + 1)).toEqual(['first']);
  });

  it('keeps the one-way ticket and Friday for the end of the game', () => {
    expect(forPhaseClear(end({ phase: '4-3', boss: true, oneGo: true, weekday: 5 }))).toEqual(['beach', 'ticket', 'sextou']);
    expect(forPhaseClear(end({ phase: '4-2', oneGo: true, weekday: 5 }))).toEqual([]);
  });

  it('knows the secrets', () => {
    expect(forGameOver('1-1', 0)).toEqual(['desk']);
    expect(forGameOver('1-2', 0)).toEqual([]);
    expect(forGameOver('3-1', STICKER.figures)).toEqual(['figures']);
    expect(forHit('caramelo')).toEqual(['caramelo']);
    expect(forHit('caramelo-pickup')).toEqual(['caramelo']);
    expect(forHit('cone')).toEqual([]);
    expect(forRunStart(1)).toEqual(['segunda']);
    expect(forRunStart(2)).toEqual([]);
  });

  it('pastes a sticker once and keeps the day of the first time', () => {
    const first = paste({}, ['claw', 'today'], '2026-12-23');
    expect(first.fresh).toEqual(['today', 'claw']);
    const again = paste(first.album, ['today', 'early'], '2026-12-24');
    expect(again.fresh).toEqual(['early']);
    expect(again.album.today).toBe('2026-12-23');
    expect(countStickers(again.album)).toBe(3);
    expect(paste(again.album, ['today'], '2026-12-25').album).toBe(again.album);
  });

  it('reads whatever storage holds without trusting it', () => {
    expect(cleanAlbum(null)).toEqual({});
    expect(cleanAlbum('today')).toEqual({});
    expect(cleanAlbum({ today: '2026-12-23', nothing: '2026-12-23', claw: 7 })).toEqual({ today: '2026-12-23' });
  });
});

describe('the page of a sticker', () => {
  it('shows its own picture to a link preview, from ruyadorno.com', () => {
    const html = stickerPageHtml('sextou');
    expect(stickerPageUrl('sextou')).toBe(`${GAME_URL}s/sextou/`);
    expect(html).toContain(`<meta property="og:image" content="${GAME_URL}assets/share/sticker-sextou.png" />`);
    expect(html).toContain(`<meta property="og:url" content="${GAME_URL}s/sextou/" />`);
    expect(html).toContain('href="../../"');
    const addresses = html.match(/https?:\/\/[^"'\s<]+/g) ?? [];
    // The one address that is not the game's own is the visit counter's.
    expect(addresses.filter((a) => !a.startsWith('https://ruyadorno.com/'))).toEqual(COUNTER ? [COUNTER] : []);
  });

  it('keeps a secret sticker secret, and tells how the others are earned', () => {
    expect(stickerPageHtml('sextou')).not.toContain(STR.stickers.sextou.how);
    expect(stickerPageHtml('scratch')).toContain(STR.stickers.scratch.how.replace(/&/g, '&amp;'));
  });

  it('counts its own opening only when there is a counter', () => {
    expect(stickerPageHtml('claw', '')).not.toContain('<script>');
    const counted = stickerPageHtml('claw', 'https://example.goatcounter.com/count');
    expect(counted).toContain('"https://example.goatcounter.com/count"');
    expect(counted).toContain('"ruyadorno.com"');
    expect(counted).toContain('encodeURIComponent(location.host + location.pathname)');
  });

  it('escapes what it writes into the page', () => {
    for (const s of STICKERS) expect(stickerPageHtml(s.id)).not.toMatch(/content="[^"]*<[^"]*"/);
  });

  it('has a page in Portuguese a folder further down, with its own picture', () => {
    const html = stickerPageHtml('scratch', '', 'pt');
    expect(stickerPageUrl('scratch', 'pt')).toBe(`${GAME_URL}s/scratch/pt/`);
    expect(html).toContain('<html lang="pt-BR">');
    expect(html).toContain(`<meta property="og:image" content="${GAME_URL}assets/share/sticker-scratch-pt.png" />`);
    expect(html).toContain(`<meta property="og:url" content="${GAME_URL}s/scratch/pt/" />`);
    expect(html).toContain('href="../../../"');
    expect(html).toContain(WORDS.pt.stickers.scratch.how);
    expect(html).not.toContain(WORDS.en.stickers.scratch.how);
    // A secret stays one in every language.
    expect(stickerPageHtml('sextou', '', 'pt')).not.toContain(WORDS.pt.stickers.sextou.how);
    // Each page names the other, for whoever reads the other language.
    expect(stickerPageHtml('scratch', '')).toContain(`hreflang="pt-BR" href="${GAME_URL}s/scratch/pt/"`);
    const files = stickerPages().map((p) => p.file);
    expect(files).toHaveLength(STICKERS.length * LANGS.length);
    expect(files).toContain('s/scratch/index.html');
    expect(files).toContain('s/scratch/pt/index.html');
  });

  it('has a page in French the same way', () => {
    const html = stickerPageHtml('scratch', '', 'fr');
    expect(stickerPageUrl('scratch', 'fr')).toBe(`${GAME_URL}s/scratch/fr/`);
    expect(html).toContain('<html lang="fr">');
    expect(html).toContain(`<meta property="og:image" content="${GAME_URL}assets/share/sticker-scratch-fr.png" />`);
    expect(html).toContain(WORDS.fr.stickers.scratch.how);
    expect(stickerPageHtml('sextou', '', 'fr')).not.toContain(WORDS.fr.stickers.sextou.how);
    expect(stickerPageHtml('scratch', '', 'pt')).toContain(`hreflang="fr" href="${GAME_URL}s/scratch/fr/"`);
    expect(stickerPages().map((p) => p.file)).toContain('s/scratch/fr/index.html');
  });
});

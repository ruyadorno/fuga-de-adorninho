import { describe, expect, it } from 'vitest';
import { LANGS, langOf, pickLang } from '../src/game/lang';

describe('which language the game speaks', () => {
  it('gives every Portuguese the one Portuguese it has', () => {
    for (const tag of ['pt', 'pt-BR', 'pt-PT', 'pt-AO', 'PT-br', 'pt_BR']) expect(langOf(tag)).toBe('pt');
    expect(pickLang(['pt-PT', 'en'])).toBe('pt');
  });

  it('takes the first language the browser prefers that it has', () => {
    expect(pickLang(['en-GB', 'pt-BR'])).toBe('en');
    expect(pickLang(['fr-FR', 'pt-BR', 'en'])).toBe('pt');
    expect(pickLang(['de', 'ja'])).toBe('en');
    expect(pickLang([])).toBe('en');
    // "ptx" is no Portuguese, and neither is a tag that only has one in it somewhere.
    expect(pickLang(['ptx', 'apt', 'en-pt'])).toBe('en');
  });

  it('lets the address and then the menu win over the browser', () => {
    expect(pickLang(['en-US'], 'pt')).toBe('pt');
    expect(pickLang(['pt-BR'], null, 'en')).toBe('en');
    expect(pickLang(['pt-BR'], 'en', 'pt')).toBe('en');
    // A choice that names no language of the game is passed over.
    expect(pickLang(['pt-BR'], 'klingon', undefined)).toBe('pt');
    expect(pickLang(['en'], '', 'xx')).toBe('en');
  });

  it('knows its languages by their first subtag', () => {
    for (const lang of LANGS) expect(langOf(lang)).toBe(lang);
  });
});

import { type Lang, pickLang } from './game/lang';
import { storage } from './storage';
import { EN, type Words } from './strings/en';
import { FR } from './strings/fr';
import { PT } from './strings/pt';

export type { Words };

/** Every language the game speaks. A new one is a file beside these, a line here and one in `LANGS`. */
export const WORDS: Readonly<Record<Lang, Words>> = { en: EN, pt: PT, fr: FR };

/**
 * The language of this visit: the one `?lang=` in the address names, or the one chosen in the
 * menu on an earlier visit, or the first one the browser prefers that the game has. Away from a
 * browser (tests, the build) it is English.
 */
function current(): Lang {
  if (typeof document === 'undefined' || typeof navigator === 'undefined') return 'en';
  const preferred = navigator.languages?.length ? navigator.languages : [navigator.language ?? ''];
  return pickLang(preferred, new URLSearchParams(location.search).get('lang'), storage.lang());
}

export const LANG: Lang = current();

/** Every piece of interface text, in the language of this visit. */
export const STR: Words = WORDS[LANG];

/**
 * Changes the language from the menu. Every scene and the frame wrote their words when they were
 * made, so the page is opened again in the new language, which starts the game from the title.
 * The choice is kept for the next visits; where the browser will not keep it, it rides in the address.
 */
export function switchLang(lang: Lang): void {
  const kept = storage.saveLang(lang);
  const url = new URL(location.href);
  // The address is left as it is unless it has to change: one that asks for a language would win over the choice.
  if (kept && !url.searchParams.has('lang')) return location.reload();
  if (kept) url.searchParams.delete('lang');
  else url.searchParams.set('lang', lang);
  location.replace(url);
}

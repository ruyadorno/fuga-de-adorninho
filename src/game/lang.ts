/**
 * Which language the game speaks. A language is its first subtag, so every Portuguese a browser
 * can ask for (pt, pt-BR, pt-PT, pt-AO) gets the one Portuguese the game has, which is Brazil's,
 * and every French (fr, fr-FR, fr-CA, fr-BE, fr-CH) the one French.
 */
export const LANGS = ['en', 'pt', 'fr'] as const;
export type Lang = (typeof LANGS)[number];

/** What is spoken when nothing the browser asks for is on the list. */
export const FALLBACK: Lang = 'en';

/** The language of one tag, if the game has it: "pt-BR", "PT_pt" and "pt" are all `pt`. */
export function langOf(tag: string): Lang | undefined {
  const first = tag.trim().toLowerCase().split(/[-_]/)[0];
  return (LANGS as readonly string[]).includes(first ?? '') ? (first as Lang) : undefined;
}

/**
 * The first language the game has among those the browser prefers, in the browser's own order.
 * `asked` are the choices that come before the browser's, first one first: a `?lang=` in the
 * address, then the language chosen in the menu. One that names no language the game has is passed over.
 */
export function pickLang(preferred: readonly string[], ...asked: Array<string | null | undefined>): Lang {
  for (const tag of [...asked, ...preferred]) {
    if (!tag) continue;
    const lang = langOf(tag);
    if (lang) return lang;
  }
  return FALLBACK;
}

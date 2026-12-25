/**
 * Capitals with an accent, for lettering drawn in Press Start 2P outside the game's own bitmap
 * font. The font squeezes an accented capital into the height of a plain one, so that É reads
 * as a small e in a word of capitals. Here it is taken apart instead: the plain capital, and the
 * accent as rows of font pixels to paint above it, the same shapes as `MARKS` in
 * tools/art/bitmap_font.py, which does this for the game's font.
 */
const MARKS = {
  acute: ['..##', '.##.'],
  grave: ['##..', '.##.'],
  circumflex: ['.##.', '#..#'],
  tilde: ['.##..#', '#..##.'],
  diaeresis: ['##.##', '##.##'],
} as const;

const TALL: Readonly<Record<string, readonly [capital: string, mark: keyof typeof MARKS]>> = {
  Á: ['A', 'acute'], À: ['A', 'grave'], Â: ['A', 'circumflex'], Ã: ['A', 'tilde'],
  É: ['E', 'acute'], È: ['E', 'grave'], Ê: ['E', 'circumflex'], Ë: ['E', 'diaeresis'],
  Í: ['I', 'acute'], Î: ['I', 'circumflex'], Ï: ['I', 'diaeresis'],
  Ó: ['O', 'acute'], Ô: ['O', 'circumflex'], Õ: ['O', 'tilde'],
  Ú: ['U', 'acute'], Ù: ['U', 'grave'], Û: ['U', 'circumflex'],
};

/** An accent to paint: over which letter of the text, and its rows from the top one down ('#' is ink). */
export interface Accent {
  at: number;
  capital: string;
  rows: readonly string[];
}

/** The text with every accented capital as its plain one, and the accents that came off, in order. */
export function splitAccents(text: string): { plain: string; accents: Accent[] } {
  const accents: Accent[] = [];
  const plain = [...text].map((ch, at) => {
    const tall = TALL[ch];
    if (!tall) return ch;
    accents.push({ at, capital: tall[0], rows: MARKS[tall[1]] });
    return tall[0];
  });
  return { plain: plain.join(''), accents };
}

/**
 * The narrow space French puts between thousands (148 200). The pixel fonts have none, so the
 * game's bitmap fonts are given one half as wide as a space, and lettering drawn elsewhere steps over it the same way.
 */
export const THIN_SPACE = '\u202f';

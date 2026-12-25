import { describe, expect, it } from 'vitest';
import { THIN_SPACE, splitAccents } from '../src/game/accents';
import { WORDS } from '../src/strings';

describe('accented capitals drawn outside the bitmap font', () => {
  it('come apart as a plain capital and the accent over it', () => {
    const { plain, accents } = splitAccents("L'ÉVASION RÉUSSIE À 0");
    expect(plain).toBe("L'EVASION REUSSIE A 0");
    expect(accents.map((a) => [a.at, a.capital])).toEqual([[2, 'E'], [11, 'E'], [18, 'A']]);
    expect(accents[0]!.rows).toEqual(['..##', '.##.']);
  });

  it('leave everything else as it is: small letters, the cedilla, plain words', () => {
    expect(splitAccents('Enfim, praia! AÇAÍ é')).toEqual({ plain: 'Enfim, praia! AÇAI é', accents: [{ at: 17, capital: 'I', rows: ['..##', '.##.'] }] });
    expect(splitAccents('TOP SCORE').accents).toEqual([]);
  });

  it('is the space French puts between thousands', () => {
    expect(WORDS.fr.thousands).toBe(THIN_SPACE);
  });
});

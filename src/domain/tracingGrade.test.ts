import { describe, expect, it } from 'vitest';
import { suggestRating, suggestRatingForAll } from './tracingGrade';

describe('suggestRating', () => {
  it('propose Correct sans erreur', () => {
    expect(suggestRating(0, false)).toBe('good');
  });
  it('propose Difficile pour 1 ou 2 erreurs', () => {
    expect(suggestRating(1, false)).toBe('hard');
    expect(suggestRating(2, false)).toBe('hard');
  });
  it('propose À revoir à partir de 3 erreurs', () => {
    expect(suggestRating(3, false)).toBe('again');
    expect(suggestRating(7, false)).toBe('again');
  });
  it("propose À revoir dès que l'indice a été utilisé", () => {
    expect(suggestRating(0, true)).toBe('again');
    expect(suggestRating(1, true)).toBe('again');
  });
});

describe('suggestRatingForAll', () => {
  it('cumule les erreurs de tous les kanji d’un mot', () => {
    expect(suggestRatingForAll([{ mistakes: 0, hintUsed: false }, { mistakes: 0, hintUsed: false }])).toBe('good');
    expect(suggestRatingForAll([{ mistakes: 1, hintUsed: false }, { mistakes: 1, hintUsed: false }])).toBe('hard');
    expect(suggestRatingForAll([{ mistakes: 2, hintUsed: false }, { mistakes: 1, hintUsed: false }])).toBe('again');
  });
  it('un indice sur un seul kanji suffit pour proposer À revoir', () => {
    expect(suggestRatingForAll([{ mistakes: 0, hintUsed: false }, { mistakes: 0, hintUsed: true }])).toBe('again');
  });
});

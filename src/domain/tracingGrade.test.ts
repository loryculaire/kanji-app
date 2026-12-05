import { describe, expect, it } from 'vitest';
import { suggestRating } from './tracingGrade';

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

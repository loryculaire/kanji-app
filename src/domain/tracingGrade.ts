import type { Rating } from './types';

/** Note proposée après une correction en direct : 0 erreur → Correct, 1–2 → Difficile, 3+ ou indice → À revoir. */
export function suggestRating(mistakes: number, hintUsed: boolean): Rating {
  if (hintUsed || mistakes >= 3) return 'again';
  if (mistakes >= 1) return 'hard';
  return 'good';
}

/** Note proposée pour un mot : erreurs cumulées sur tous ses kanji, indice utilisé sur l'un d'eux. */
export function suggestRatingForAll(results: { mistakes: number; hintUsed: boolean }[]): Rating {
  const mistakes = results.reduce((sum, r) => sum + r.mistakes, 0);
  return suggestRating(mistakes, results.some((r) => r.hintUsed));
}

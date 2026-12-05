import { elementOf } from './eligibility';
import { isIntroduced, type CardState } from './queue';
import { isLearning } from './scheduler';
import { KANJI_EXERCISES, type CardId, type ElementId } from './types';

export type KanjiStatus = 'jamais-vu' | 'en-apprentissage' | 'acquis';

/** Intervalle à partir duquel une carte est « mûre », comme dans Anki. */
const MATURE_DAYS = 21;

/** État d'un kanji d'après ses propres cartes (pas celles des mots). */
export function kanjiStatus(kanjiId: string, states: Map<CardId, CardState>): KanjiStatus {
  const cards = KANJI_EXERCISES.map((e) => states.get(`${kanjiId}#${e}`)).filter(
    (s): s is CardState => s != null,
  );
  if (cards.reduce((n, s) => n + s.exposures, 0) === 0) return 'jamais-vu';
  const introduced = cards.filter(isIntroduced);
  const acquired =
    introduced.length > 0 &&
    introduced.every((s) => s.fsrs.scheduled_days >= MATURE_DAYS && !isLearning(s.fsrs));
  return acquired ? 'acquis' : 'en-apprentissage';
}

/** Somme des expositions de toutes les cartes de l'élément. */
export function exposureOf(elementId: ElementId, states: Map<CardId, CardState>): number {
  let n = 0;
  for (const [card, s] of states) if (elementOf(card).elementId === elementId) n += s.exposures;
  return n;
}

import type { ContentIndex } from '../content/index';
import { inContent, isIntroduced, type CardState } from './queue';
import type { CardId } from './types';

/**
 * Un passage sur chaque carte du périmètre, les moins bien connues d'abord : jamais introduites
 * (dans l'ordre du périmètre), puis stabilité croissante. Avec `content`, ignore les cartes
 * dont l'élément n'existe pas.
 */
export function buildFreeQueue(
  scope: CardId[],
  states: Map<CardId, CardState>,
  content?: ContentIndex,
): CardId[] {
  const cards = [...new Set(scope)].filter((c) => !content || inContent(c, content));
  const fresh = cards.filter((c) => !isIntroduced(states.get(c)));
  const known = cards
    .filter((c) => isIntroduced(states.get(c)))
    .sort((a, b) => states.get(a)!.fsrs.stability - states.get(b)!.fsrs.stability);
  return [...fresh, ...known];
}

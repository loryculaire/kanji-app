import type { ContentIndex } from '../content/index';
import { elementOf } from './eligibility';
import { inContent, isIntroduced, type CardState } from './queue';
import type { CardId } from './types';

/**
 * Un passage sur chaque carte du périmètre, les moins bien connues d'abord : jamais introduites
 * (tirées au sort, les kanji avant les mots), puis stabilité croissante, brouillée par le hasard pour que deux passages ne se
 * suivent pas dans le même ordre (une carte peut passer devant une autre jusqu'à trois fois plus
 * stable, pas davantage). Ignore les cartes dont l'élément n'existe pas dans `content`.
 * Avec un `random` constant, l'ordre est celui du périmètre puis la stabilité exacte.
 */
export function buildFreeQueue(
  scope: CardId[],
  states: Map<CardId, CardState>,
  content: ContentIndex,
  random: () => number = Math.random,
): CardId[] {
  const cards = [...new Set(scope)].filter((c) => inContent(c, content));
  const drawn = (list: CardId[], weight: (c: CardId) => number) =>
    list
      .map((card) => ({ card, key: weight(card) * (0.5 + random()) }))
      .sort((a, b) => a.key - b.key)
      .map((x) => x.card);
  const isKanji = (c: CardId) => content.kanji.has(elementOf(c).elementId);
  const unseen = cards.filter((c) => !isIntroduced(states.get(c)));
  const fresh = [...drawn(unseen.filter(isKanji), () => 1), ...drawn(unseen.filter((c) => !isKanji(c)), () => 1)];
  const known = drawn(cards.filter((c) => isIntroduced(states.get(c))), (c) => states.get(c)!.fsrs.stability);
  return [...fresh, ...known];
}

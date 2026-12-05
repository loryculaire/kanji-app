import {
  KANJI_EXERCISES,
  WORD_EXERCISES,
  type CardId,
  type ElementId,
  type Exercise,
  type Selection,
  type WordEntry,
} from './types';
import type { ContentIndex } from '../content/index';

/** Mots dont tous les kanji sont dans l'ensemble, dans l'ordre du contenu. */
export function eligibleWords(kanjiIds: ReadonlySet<string>, content: ContentIndex): WordEntry[] {
  return [...content.words.values()].filter(
    (w) => w.kanji.length > 0 && w.kanji.every((k) => kanjiIds.has(k)),
  );
}

export function toutKanji(selections: Selection[]): Set<string> {
  return new Set(selections.flatMap((s) => s.kanji));
}

export function scopeCards(
  kanjiIds: ReadonlySet<string>,
  content: ContentIndex,
  exercise: Exercise | 'all',
): CardId[] {
  const cards: CardId[] = [];
  const kanjiExercises = KANJI_EXERCISES.filter((e) => exercise === 'all' || e === exercise);
  for (const id of content.kanji.keys()) {
    if (!kanjiIds.has(id)) continue;
    for (const e of kanjiExercises) cards.push(`${id}#${e}`);
  }
  const wordExercises = WORD_EXERCISES.filter((e) => exercise === 'all' || e === exercise);
  for (const w of eligibleWords(kanjiIds, content)) {
    for (const e of wordExercises) cards.push(`${w.id}#${e}`);
  }
  return cards;
}

export function elementOf(card: CardId): { elementId: ElementId; exercise: Exercise } {
  const i = card.lastIndexOf('#');
  return { elementId: card.slice(0, i), exercise: card.slice(i + 1) as Exercise };
}

/**
 * Vrai si la même forme écrite a une autre lecture parmi `words` (明日 : あした et あす) : au recto de
 * « Kanji → kana », la forme seule ne dit pas quelle lecture est attendue, le sens la désigne.
 */
export function hasOtherReading(word: WordEntry, words: Iterable<WordEntry>): boolean {
  for (const w of words) if (w.id !== word.id && w.written === word.written) return true;
  return false;
}

/** Vrai si un autre mot du pool a la même lecture (homophone : le sens désigne le mot attendu). */
export function needsMeaningHint(word: WordEntry, pool: WordEntry[]): boolean {
  return pool.some((w) => w.id !== word.id && w.kana === word.kana);
}

/** Au plus 3 mots du pool contenant ce kanji, dans l'ordre du pool. */
export function exampleWords(kanjiId: string, pool: WordEntry[]): WordEntry[] {
  return pool.filter((w) => w.kanji.includes(kanjiId)).slice(0, 3);
}

import { buildIndex, type ContentIndex } from '../content/index';
import type { CardId, KanjiEntry, Level, LevelContent, Rating, WordEntry } from './types';
import { applyAnswer, type CardState } from './queue';

/** Fixtures partagées par les tests des files et de la progression. */

export const DAY = 86_400_000;
export const MIN = 60_000;
/** 5 déc. 2026, 10 h locale. */
export const NOW = new Date(2026, 11, 5, 10, 0);

export function kanji(id: string, level: Level): KanjiEntry {
  return { id, level, fr: ['sens'], on: ['オン'], kun: [], solo: [] };
}

export function word(written: string, kana: string, level: Level, kanjiIds: string[]): WordEntry {
  return { id: `${written}|${kana}`, written, kana, level, fr: ['sens'], kanji: kanjiIds };
}

/** N3 : 映 画 映画 ; N5 : 日 本 日本. Fichiers passés dans le désordre exprès. */
export function smallContent(): ContentIndex {
  const n3: LevelContent = {
    level: 3,
    kanji: [kanji('映', 3), kanji('画', 3)],
    words: [word('映画', 'えいが', 3, ['映', '画'])],
  };
  const n5: LevelContent = {
    level: 5,
    kanji: [kanji('日', 5), kanji('本', 5)],
    words: [word('日本', 'にほん', 5, ['日', '本'])],
  };
  return buildIndex([n3, n5], []);
}

/** `n` kanji N5 distincts (U+4E00…), sans mots. */
export function manyKanji(n: number): { ids: string[]; content: ContentIndex } {
  const ids = Array.from({ length: n }, (_, i) => String.fromCodePoint(0x4e00 + i));
  const content = buildIndex([{ level: 5, kanji: ids.map((id) => kanji(id, 5)), words: [] }], []);
  return { ids, content };
}

/** État obtenu par de vraies réponses du calendrier ; chaque réponse est donnée à l'échéance de la précédente. */
export function answered(cardId: CardId, at: Date, ratings: Rating[]): CardState {
  let s: CardState | undefined;
  let t = at;
  for (const r of ratings) {
    s = applyAnswer(s, cardId, r, t);
    t = new Date(s.fsrs.due);
  }
  if (!s) throw new Error('au moins une réponse');
  return s;
}

/** Même état, échéance forcée. */
export function withDue(s: CardState, due: Date): CardState {
  return { ...s, fsrs: { ...s.fsrs, due } };
}

export function mapOf(states: CardState[]): Map<CardId, CardState> {
  return new Map(states.map((s) => [s.cardId, s]));
}

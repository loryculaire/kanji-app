export type Rating = 'again' | 'hard' | 'good' | 'easy';

/** Données de tracé d'un kanji, au format hanzi-writer. */
export interface StrokeData {
  strokes: string[];
  medians: number[][][];
}

export type Level = 1 | 2 | 3 | 4 | 5;
export type Exercise = 'lecture' | 'rappel' | 'ecriture' | 'kanji-kana' | 'kana-kanji';
export const KANJI_EXERCISES = ['lecture', 'ecriture', 'kanji-kana'] as const;
export const WORD_EXERCISES = ['lecture', 'rappel', 'kanji-kana', 'kana-kanji'] as const;
/** '映' ou '映画|えいが' : identifiant d'un kanji ou d'un mot. */
export type ElementId = string;
/** '映#ecriture' : élément et exercice. */
export type CardId = string;
/** Mot d'un seul kanji, rattaché à son kanji. */
export interface SoloWord {
  kana: string;
  fr: string[];
}
export interface KanjiEntry {
  id: string;
  level: Level;
  fr: string[];
  /** katakana */
  on: string[];
  /** 'うつ.る' */
  kun: string[];
  solo: SoloWord[];
}
export interface WordEntry {
  id: string;
  written: string;
  kana: string;
  level: Level;
  fr: string[];
  kanji: string[];
}
export interface LevelContent {
  level: Level;
  kanji: KanjiEntry[];
  words: WordEntry[];
}
/** Clés = identifiants ; les mots d'un seul kanji y figurent aussi. */
export interface FrFile {
  kanji: Record<string, string[]>;
  words: Record<string, string[]>;
}

/** Sélection de kanji enregistrée par l'utilisateur. */
export interface Selection {
  id: string;
  name: string;
  kanji: string[];
}

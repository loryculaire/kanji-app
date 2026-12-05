export type Rating = 'again' | 'hard' | 'good' | 'easy';

/** Données de tracé d'un kanji, au format hanzi-writer. */
export interface StrokeData {
  strokes: string[];
  medians: number[][][];
}

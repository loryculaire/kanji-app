import type { KanjiEntry, Level, LevelContent, StrokeData, WordEntry } from '../domain/types';

export interface ContentIndex {
  levels: Level[];
  kanji: Map<string, KanjiEntry>;
  words: Map<string, WordEntry>;
  strokes: Map<string, StrokeData>;
}

/** Fusionne les fichiers de contenu ; niveaux dans l'ordre 5, 4, 3, 2, 1, puis ordre des fichiers. */
export function buildIndex(
  levelFiles: LevelContent[],
  strokeFiles: Record<string, StrokeData>[],
): ContentIndex {
  const sorted = [...levelFiles].sort((a, b) => b.level - a.level);
  const kanji = new Map<string, KanjiEntry>();
  const words = new Map<string, WordEntry>();
  for (const file of sorted) {
    for (const k of file.kanji) kanji.set(k.id, k);
    for (const w of file.words) words.set(w.id, w);
  }
  const strokes = new Map<string, StrokeData>();
  for (const file of strokeFiles) {
    for (const [id, data] of Object.entries(file)) strokes.set(id, data);
  }
  return { levels: sorted.map((f) => f.level), kanji, words, strokes };
}

const levelModules = import.meta.glob<LevelContent>('./data/level-*.json', {
  eager: true,
  import: 'default',
});
const strokeModules = import.meta.glob<Record<string, StrokeData>>('./data/strokes-*.json', {
  eager: true,
  import: 'default',
});

export function loadContent(): ContentIndex {
  return buildIndex(Object.values(levelModules), Object.values(strokeModules));
}

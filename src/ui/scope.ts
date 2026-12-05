import { toutKanji } from '../domain/eligibility';
import { SESSION_EXERCISES, type SessionExercise } from './router';
import type { AppData } from './useAppData';

export const EXERCISE_LABELS: Record<SessionExercise, string> = {
  lecture: 'Lecture',
  rappel: 'Rappel',
  ecriture: 'Écriture',
  'kanji-kana': 'Kanji → kana',
  'kana-kanji': 'Kana → kanji',
  all: 'Tous mélangés',
};

/** Nom et kanji d'une sélection, « tout » compris ; null si elle n'existe pas. */
export function selectionScope(data: AppData, id: string): { name: string; kanji: Set<string> } | null {
  if (id === 'tout') return { name: 'Tout', kanji: toutKanji(data.selections) };
  const s = data.selections.find((x) => x.id === id);
  return s ? { name: s.name, kanji: new Set(s.kanji) } : null;
}

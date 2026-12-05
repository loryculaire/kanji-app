import { useEffect, useState } from 'react';
import type { Exercise } from '../domain/types';

export type SessionExercise = Exercise | 'all';
/** Exercices d'une séance, dans l'ordre du lanceur. */
export const SESSION_EXERCISES: readonly SessionExercise[] = ['lecture', 'rappel', 'ecriture', 'kanji-kana', 'kana-kanji', 'all'];

export type Route =
  | { name: 'home' }
  | { name: 'editor'; id: string | null }
  | { name: 'launch'; id: string }
  | { name: 'session'; id: string; exercise: SessionExercise; free: boolean }
  | { name: 'settings' }
  | { name: 'backup' }
  | { name: 'about' }
  | { name: 'help' };

export function parseRoute(hash: string): Route {
  const h = hash.replace(/^#/, '');
  if (h === '') return { name: 'home' };
  if (h === 'selection-nouvelle') return { name: 'editor', id: null };
  if (h.startsWith('selection-')) return { name: 'editor', id: h.slice('selection-'.length) };
  const m = /^(seance|libre)\/([^/]+)\/([^/]+)$/.exec(h);
  if (m && (SESSION_EXERCISES as readonly string[]).includes(m[3])) {
    return { name: 'session', id: m[2], exercise: m[3] as SessionExercise, free: m[1] === 'libre' };
  }
  if (h.startsWith('lancer-')) return { name: 'launch', id: h.slice('lancer-'.length) };
  if (h === 'reglages') return { name: 'settings' };
  if (h === 'sauvegarde') return { name: 'backup' };
  if (h === 'a-propos') return { name: 'about' };
  if (h === 'aide') return { name: 'help' };
  return { name: 'home' };
}

export function useRoute(): Route {
  const [hash, setHash] = useState(() => location.hash);
  useEffect(() => {
    const onChange = () => setHash(location.hash);
    window.addEventListener('hashchange', onChange);
    return () => window.removeEventListener('hashchange', onChange);
  }, []);
  return parseRoute(hash);
}

/** Hash d'une séance : `seance/<sélection>/<exercice>` (calendrier) ou `libre/...` (révision libre). */
export function sessionHash(id: string, exercise: SessionExercise, free: boolean): string {
  return `#${free ? 'libre' : 'seance'}/${id}/${exercise}`;
}

export function go(hash: string): void {
  location.hash = hash;
}

import { useCallback, useEffect, useState } from 'react';
import { loadContent, type ContentIndex } from '../content/index';
import { studyDay } from '../domain/day';
import type { CardState } from '../domain/queue';
import type { CardId, Selection } from '../domain/types';
import type { Settings } from '../storage/db';
import * as repo from '../storage/repo';
import { storageProblem, type StorageProblem } from '../storage/availability';

export interface AppData {
  content: ContentIndex;
  selections: Selection[];
  states: Map<CardId, CardState>;
  settings: Settings;
  /** Cartes introduites pendant la journée d'étude courante. */
  introducedToday: CardId[];
  saveSelection: (s: Selection) => Promise<void>;
  deleteSelection: (id: string) => Promise<void>;
  reload: () => Promise<void>;
}

type Loaded = Pick<AppData, 'selections' | 'states' | 'settings' | 'introducedToday'>;

let content: ContentIndex | null = null;

async function fetchAll(): Promise<Loaded> {
  const [selections, states, settings, introducedToday] = await Promise.all([
    repo.listSelections(),
    repo.allStates(),
    repo.getSettings(),
    repo.introducedOn(studyDay(new Date())),
  ]);
  selections.sort((a, b) => a.name.localeCompare(b.name, 'fr'));
  return { selections, states, settings, introducedToday };
}

/**
 * Charge une fois le contenu, puis sélections, états et réglages ; null pendant le chargement.
 * `error` : le stockage n'a pas pu être lu au démarrage (refusé, inaccessible ou plein).
 */
export function useAppData(): { data: AppData | null; error: StorageProblem | null } {
  const [loaded, setLoaded] = useState<Loaded | null>(null);
  const [error, setError] = useState<StorageProblem | null>(null);

  const reload = useCallback(async () => {
    try {
      setLoaded(await fetchAll());
      setError(null);
    } catch (e) {
      setError(storageProblem(e));
    }
  }, []);

  useEffect(() => {
    let alive = true;
    fetchAll().then(
      (l) => alive && setLoaded(l),
      (e: unknown) => alive && setError(storageProblem(e)),
    );
    return () => {
      alive = false;
    };
  }, []);

  const saveSelection = useCallback(
    async (s: Selection) => {
      const first = (await repo.listSelections()).length === 0;
      await repo.saveSelection(s);
      if (first) void repo.requestPersistence();
      await reload();
    },
    [reload],
  );

  const deleteSelection = useCallback(
    async (id: string) => {
      await repo.deleteSelection(id);
      await reload();
    },
    [reload],
  );

  if (!loaded) return { data: null, error };
  return { data: { content: (content ??= loadContent()), ...loaded, saveSelection, deleteSelection, reload }, error };
}

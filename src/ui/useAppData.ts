import { useCallback, useEffect, useState } from 'react';
import { loadContent, type ContentIndex } from '../content/index';
import { studyDay } from '../domain/day';
import type { CardState } from '../domain/queue';
import type { CardId, Selection } from '../domain/types';
import type { Settings } from '../storage/db';
import * as repo from '../storage/repo';
import { storageProblem, withTimeout, type StorageProblem } from '../storage/availability';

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

const RELECTURE_IMPOSSIBLE =
  'Les données de l’app n’ont pas pu être relues : ce qui est affiché n’est peut-être pas à jour. Recharge l’app.';

/** Demande le stockage persistant s'il y a des données ; sans effet visible, échec ignoré. */
export function protectStorage(): Promise<boolean> {
  return repo.persistIfData().catch(() => false);
}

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
 * `error` : le stockage n'a pas pu être lu au démarrage (refusé, plein, ou sans réponse).
 * `warning` : une relecture de la base a échoué après le démarrage ; les données affichées peuvent être anciennes.
 * Une erreur qui n'est pas une erreur de stockage (donnée abîmée, bogue) est relancée au rendu, pour le
 * périmètre d'erreur de la racine.
 */
export function useAppData(): { data: AppData | null; error: StorageProblem | null; warning: string | null } {
  const [loaded, setLoaded] = useState<Loaded | null>(null);
  const [error, setError] = useState<StorageProblem | null>(null);
  const [warning, setWarning] = useState<string | null>(null);
  const [fatal, setFatal] = useState<{ error: unknown } | null>(null);
  if (fatal) throw fatal.error;

  /** Relit la base ; en cas d'échec, l'erreur est signalée à l'écran puis relancée. */
  const refresh = useCallback(async () => {
    try {
      setLoaded(await withTimeout(fetchAll()));
      setWarning(null);
    } catch (e) {
      if (storageProblem(e)) setWarning(RELECTURE_IMPOSSIBLE);
      else setFatal({ error: e });
      throw e;
    }
  }, []);

  const reload = useCallback(() => refresh().catch(() => undefined), [refresh]);

  useEffect(() => {
    let alive = true;
    withTimeout(fetchAll()).then(
      (l) => {
        if (!alive) return;
        setLoaded(l);
        setError(null);
        // À chaque démarrage : une demande refusée avant l'installation peut être acceptée ensuite.
        void protectStorage();
      },
      (e: unknown) => {
        if (!alive) return;
        const problem = storageProblem(e);
        if (problem) setError(problem);
        else setFatal({ error: e });
      },
    );
    return () => {
      alive = false;
    };
  }, []);

  const saveSelection = useCallback(
    async (s: Selection) => {
      await repo.saveSelection(s);
      void protectStorage();
      await refresh();
    },
    [refresh],
  );

  const deleteSelection = useCallback(
    async (id: string) => {
      await repo.deleteSelection(id);
      await refresh();
    },
    [refresh],
  );

  if (!loaded) return { data: null, error, warning };
  return {
    data: { content: (content ??= loadContent()), ...loaded, saveSelection, deleteSelection, reload },
    error,
    warning,
  };
}

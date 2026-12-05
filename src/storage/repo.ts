import type { CardState } from '../domain/queue';
import type { CardId, Selection } from '../domain/types';
import { DEFAULT_SETTINGS, getDb, type ReviewLog, type Settings } from './db';

export const SETTINGS_KEY = 'settings';
export const LAST_BACKUP_KEY = 'lastBackupAt';
export const KEYBOARD_HELP_KEY = 'keyboardHelpSeen';

export function listSelections(): Promise<Selection[]> {
  return getDb().selections.toArray();
}

export async function saveSelection(s: Selection): Promise<void> {
  await getDb().selections.put(s);
}

/** Ne touche pas aux états de cartes : l'historique survit à la sélection. */
export async function deleteSelection(id: string): Promise<void> {
  await getDb().selections.delete(id);
}

export async function allStates(): Promise<Map<CardId, CardState>> {
  const rows = await getDb().states.toArray();
  return new Map(rows.map((s) => [s.cardId, s]));
}

/** État et ligne de journal : une seule transaction, tout ou rien. */
export async function saveState(s: CardState, log: ReviewLog): Promise<void> {
  const db = getDb();
  await db.transaction('rw', db.states, db.log, async () => {
    await db.states.put(s);
    await db.log.add({ ...log });
  });
}

export async function introducedOn(day: string): Promise<CardId[]> {
  const rows = await getDb().states.where('introducedOn').equals(day).toArray();
  return rows.map((s) => s.cardId);
}

/** Garde uniquement les réglages connus et bien typés ; le reste prend son défaut. */
export function normalizeSettings(raw: unknown): Settings {
  const r = (typeof raw === 'object' && raw !== null ? raw : {}) as Record<string, unknown>;
  const d = DEFAULT_SETTINGS;
  return {
    newPerDay:
      typeof r.newPerDay === 'number' && Number.isInteger(r.newPerDay) && r.newPerDay >= 0 && r.newPerDay <= 200
        ? r.newPerDay
        : d.newPerDay,
    tracingMode: r.tracingMode === 'live' || r.tracingMode === 'free' ? r.tracingMode : d.tracingMode,
    leniency: typeof r.leniency === 'number' && Number.isFinite(r.leniency) && r.leniency > 0 && r.leniency <= 3 ? r.leniency : d.leniency,
    showOutline: typeof r.showOutline === 'boolean' ? r.showOutline : d.showOutline,
    compareMode: r.compareMode === 'side' || r.compareMode === 'over' ? r.compareMode : d.compareMode,
  };
}

export async function getSettings(): Promise<Settings> {
  const row = await getDb().kv.get(SETTINGS_KEY);
  return normalizeSettings(row?.value);
}

export async function saveSettings(s: Settings): Promise<void> {
  await getDb().kv.put({ key: SETTINGS_KEY, value: s });
}

export async function lastBackupAt(): Promise<number | null> {
  const v = (await getDb().kv.get(LAST_BACKUP_KEY))?.value;
  return typeof v === 'number' ? v : null;
}

/** Vrai si l'aide « clavier japonais » a déjà été montrée d'elle-même. */
export async function keyboardHelpSeen(): Promise<boolean> {
  return (await getDb().kv.get(KEYBOARD_HELP_KEY))?.value === true;
}

export async function markKeyboardHelpSeen(): Promise<void> {
  await getDb().kv.put({ key: KEYBOARD_HELP_KEY, value: true });
}

export async function reviewBounds(): Promise<{ first: number | null; last: number | null }> {
  const log = getDb().log;
  const first = await log.orderBy('at').first();
  const last = await log.orderBy('at').last();
  return { first: first?.at ?? null, last: last?.at ?? null };
}

export async function requestPersistence(): Promise<boolean> {
  try {
    return (await navigator.storage?.persist?.()) ?? false;
  } catch {
    return false;
  }
}

/**
 * Demande le stockage persistant dès que la base contient des données (sélection ou état de carte).
 * Appelée à chaque démarrage et après une restauration : le navigateur refuse souvent tant que l'app
 * n'est pas installée, la demande est donc refaite. Silencieuse ; renvoie la réponse du navigateur.
 */
export async function persistIfData(): Promise<boolean> {
  const db = getDb();
  const [selections, states] = await Promise.all([db.selections.count(), db.states.count()]);
  if (selections + states === 0) return false;
  return requestPersistence();
}

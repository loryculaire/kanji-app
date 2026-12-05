import Dexie, { type Table } from 'dexie';
import type { CardState } from '../domain/queue';
import type { CardId, Rating, Selection } from '../domain/types';

export interface Settings {
  newPerDay: number;
  tracingMode: 'live' | 'free';
  leniency: number;
  showOutline: boolean;
  compareMode: 'side' | 'over';
}

export const DEFAULT_SETTINGS: Settings = {
  newPerDay: 20,
  tracingMode: 'live',
  leniency: 1.3,
  showOutline: false,
  compareMode: 'side',
};

export interface ReviewLog {
  cardId: CardId;
  at: number;
  rating: Rating | null;
  free: boolean;
  studyDay: string;
}

/** Ligne de journal telle que stockée (clé auto-incrémentée). */
export type StoredLog = ReviewLog & { id?: number };
export interface KvRow {
  key: string;
  value: unknown;
}

export const DB_NAME = 'app-kanji';

export class AppDb extends Dexie {
  selections!: Table<Selection, string>;
  states!: Table<CardState, CardId>;
  log!: Table<StoredLog, number>;
  kv!: Table<KvRow, string>;

  constructor() {
    super(DB_NAME);
    // Une évolution du schéma s'ajoute avec this.version(2).stores(...) + upgrade ; ne pas modifier la version 1.
    this.version(1).stores({
      selections: 'id',
      states: 'cardId, introducedOn',
      log: '++id, cardId, at, studyDay',
      kv: 'key',
    });
  }
}

let current: AppDb | null = null;

export function getDb(): AppDb {
  return (current ??= new AppDb());
}

/** Ferme et supprime la base, puis repart d'une base vide (tests, effacement complet). */
export async function resetDb(): Promise<void> {
  const db = getDb();
  await db.delete();
  current = new AppDb();
  await current.open();
}

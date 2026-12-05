import Dexie, { type Table, type Transaction } from 'dexie';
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

/**
 * Historique des schémas de la base, du premier publié au courant. Une base créée par n'importe quelle
 * version publiée de l'app doit s'ouvrir avec le code actuel sans perdre de données
 * (vérifié par migration.test.ts).
 *
 * Règle pour faire évoluer le schéma :
 * - ne jamais modifier ni retirer une entrée existante : les téléphones ont des bases à ces versions ;
 * - ajouter à la fin `{ version: n + 1, stores: { ...seulement les magasins qui changent }, upgrade }`,
 *   l'`upgrade` convertissant les lignes existantes au nouveau format (Dexie l'exécute une fois, à
 *   l'ouverture, pour les bases restées à une version antérieure) ;
 * - ne jamais supprimer de magasin (`null`) ni d'index dont un ancien code a besoin : une donnée
 *   déplacée est recopiée par l'upgrade, l'ancien magasin reste ;
 * - si le format des données exportées change aussi, augmenter BACKUP_FORMAT_VERSION (backup.ts) et
 *   continuer à relire les anciens fichiers ;
 * - ajouter à migration.test.ts une base à l'ancien schéma, remplie, qui doit se rouvrir intacte.
 */
export interface SchemaVersion {
  version: number;
  stores: Record<string, string>;
  upgrade?: (tx: Transaction) => Promise<void>;
}

export const SCHEMA_HISTORY: readonly SchemaVersion[] = [
  {
    version: 1,
    stores: {
      selections: 'id',
      states: 'cardId, introducedOn',
      log: '++id, cardId, at, studyDay',
      kv: 'key',
    },
  },
];

export class AppDb extends Dexie {
  selections!: Table<Selection, string>;
  states!: Table<CardState, CardId>;
  log!: Table<StoredLog, number>;
  kv!: Table<KvRow, string>;

  constructor() {
    super(DB_NAME);
    for (const s of SCHEMA_HISTORY) {
      const v = this.version(s.version).stores(s.stores);
      if (s.upgrade) v.upgrade(s.upgrade);
    }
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

import 'fake-indexeddb/auto';
import Dexie from 'dexie';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { AppDb, DB_NAME, SCHEMA_HISTORY } from './db';

// Schéma tel que publié dans la première version de l'app, recopié ici à la main (pas importé de db.ts) :
// ce test vérifie qu'une base créée par une version antérieure s'ouvre avec le code actuel.
const SCHEMA_V1 = {
  selections: 'id',
  states: 'cardId, introducedOn',
  log: '++id, cardId, at, studyDay',
  kv: 'key',
};

const selection = { id: 's1', name: 'Cours', kanji: ['映', '画'] };
const etat = {
  cardId: '映#ecriture',
  introducedOn: '2026-06-01',
  exposures: 2,
  fsrs: { due: new Date(Date.UTC(2026, 5, 3)), stability: 3, difficulty: 5, elapsed_days: 0, scheduled_days: 2, reps: 2, lapses: 0, learning_steps: 0, state: 2, last_review: new Date(Date.UTC(2026, 5, 1)) },
};
const ligne = { cardId: '映#ecriture', at: Date.UTC(2026, 5, 1, 10), rating: 'good', free: false, studyDay: '2026-06-01' };
const reglages = { key: 'settings', value: { newPerDay: 7, tracingMode: 'free', leniency: 2, showOutline: true, compareMode: 'over' } };

/** Crée la base comme l'aurait fait une version antérieure de l'app, puis la ferme. */
async function creerBaseAncienne(version: number, stores: Record<string, string>): Promise<void> {
  const old = new Dexie(DB_NAME);
  old.version(version).stores(stores);
  await old.open();
  await old.table('selections').put(selection);
  await old.table('states').put(etat);
  await old.table('log').add(ligne);
  await old.table('kv').put(reglages);
  old.close();
}

async function contenu(db: Dexie) {
  return {
    selections: await db.table('selections').toArray(),
    states: await db.table('states').toArray(),
    log: await db.table('log').toArray(),
    kv: await db.table('kv').toArray(),
  };
}

const opened: Dexie[] = [];
beforeEach(async () => {
  await Dexie.delete(DB_NAME);
});
afterEach(async () => {
  for (const db of opened.splice(0)) db.close();
  await Dexie.delete(DB_NAME);
});

describe('migration de la base', () => {
  it('le premier schéma publié est conservé tel quel dans l’historique des schémas', () => {
    expect(SCHEMA_HISTORY[0]).toEqual({ version: 1, stores: SCHEMA_V1 });
    // Versions strictement croissantes, sans trou : chaque évolution ajoute une version.
    SCHEMA_HISTORY.forEach((s, i) => expect(s.version).toBe(i + 1));
  });

  it('une base créée au schéma v1 s’ouvre avec le code actuel sans rien perdre', async () => {
    await creerBaseAncienne(1, SCHEMA_V1);
    const db = new AppDb();
    opened.push(db);
    await db.open();
    expect(db.verno).toBe(SCHEMA_HISTORY.at(-1)!.version);
    const c = await contenu(db);
    expect(c.selections).toEqual([selection]);
    expect(c.states).toEqual([etat]);
    expect(c.log).toEqual([{ ...ligne, id: 1 }]);
    expect(c.kv).toEqual([reglages]);
    // Les index du schéma v1 répondent toujours.
    expect(await db.states.where('introducedOn').equals('2026-06-01').count()).toBe(1);
    expect(await db.log.where('studyDay').equals('2026-06-01').count()).toBe(1);
  });

  it('mécanisme : une version suivante simulée (v1 → v2 avec upgrade) garde toutes les données', async () => {
    await creerBaseAncienne(1, SCHEMA_V1);
    // Ce que ferait une future version en suivant la règle de db.ts : nouvelle version, upgrade, aucun magasin supprimé.
    class FutureDb extends AppDb {
      constructor() {
        super();
        this.version(SCHEMA_HISTORY.length + 1)
          .stores({ log: '++id, cardId, at, studyDay, free' })
          .upgrade(async (tx) => {
            await tx.table('states').toCollection().modify((s) => {
              s.migrated = true;
            });
          });
      }
    }
    const db = new FutureDb();
    opened.push(db);
    await db.open();
    const c = await contenu(db);
    expect(c.selections).toEqual([selection]);
    expect(c.states).toEqual([{ ...etat, migrated: true }]);
    expect(c.log).toEqual([{ ...ligne, id: 1 }]);
    expect(c.kv).toEqual([reglages]);
  });

  it('une base vide (première installation) s’ouvre au schéma actuel', async () => {
    const db = new AppDb();
    opened.push(db);
    await db.open();
    expect(db.tables.map((t) => t.name).sort()).toEqual(['kv', 'log', 'selections', 'states']);
  });
});

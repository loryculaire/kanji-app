import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { expect, type Page } from '@playwright/test';

export async function ouvrirAccueil(page: Page): Promise<void> {
  await page.goto('./');
  await expect(page.getByRole('heading', { name: 'Mes sélections' })).toBeVisible();
  await expect(page.getByTestId('ligne-tout')).toBeVisible();
}

/** Crée une sélection par l'interface et revient à l'accueil. */
export async function creerSelection(page: Page, nom: string, kanji: string[]): Promise<void> {
  await page.getByRole('link', { name: 'Nouvelle sélection' }).click();
  await page.getByLabel('Nom', { exact: true }).fill(nom);
  for (const k of kanji) await page.getByRole('checkbox', { name: k, exact: true }).check();
  await page.getByRole('button', { name: 'Enregistrer' }).click();
  await expect(page.getByRole('heading', { name: 'Mes sélections' })).toBeVisible();
}

/** Insère des cartes déjà introduites (échéance lointaine) pour les kanji donnés, par IndexedDB. */
export async function semerCartesIntroduites(page: Page, kanji: string[]): Promise<void> {
  await semerCartes(page, kanji.flatMap((k) => ['lecture', 'ecriture', 'kanji-kana'].map((e) => `${k}#${e}`)));
}

/** Insère ces cartes comme déjà introduites, échéance lointaine : elles ne sont plus servies. */
export async function semerCartes(page: Page, cardIds: string[]): Promise<void> {
  await page.evaluate(async (ids) => {
    const db = await new Promise<IDBDatabase>((res, rej) => {
      const r = indexedDB.open('app-kanji');
      r.onsuccess = () => res(r.result);
      r.onerror = () => rej(r.error);
    });
    const tx = db.transaction('states', 'readwrite');
    for (const cardId of ids) {
      tx.objectStore('states').put({
        cardId,
        introducedOn: '2020-01-01',
        exposures: 1,
        fsrs: {
          due: new Date('2999-01-01'),
          stability: 100,
          difficulty: 5,
          elapsed_days: 0,
          scheduled_days: 100,
          reps: 1,
          lapses: 0,
          learning_steps: 0,
          state: 2,
          last_review: new Date('2020-01-01'),
        },
      });
    }
    await new Promise<void>((res, rej) => {
      tx.oncomplete = () => res();
      tx.onerror = () => rej(tx.error);
    });
    db.close();
  }, cardIds);
}

export interface ReglagesTrace {
  tracingMode?: 'live' | 'free';
  leniency?: number;
  showOutline?: boolean;
  compareMode?: 'side' | 'over';
}

/** Écrit les réglages de tracé en base (les autres réglages gardent leur défaut). */
export async function reglerTrace(page: Page, reglages: ReglagesTrace): Promise<void> {
  await page.evaluate(async (value) => {
    const db = await new Promise<IDBDatabase>((res, rej) => {
      const r = indexedDB.open('app-kanji');
      r.onsuccess = () => res(r.result);
      r.onerror = () => rej(r.error);
    });
    const tx = db.transaction('kv', 'readwrite');
    tx.objectStore('kv').put({ key: 'settings', value });
    await new Promise<void>((res, rej) => {
      tx.oncomplete = () => res();
      tx.onerror = () => rej(tx.error);
    });
    db.close();
  }, reglages);
}

type Mot = { id: string; kanji: string[] };
let mots: Mot[] | null = null;

/** Mots du contenu généré dont tous les kanji sont dans l'ensemble (comme l'app). */
export function motsEligibles(kanji: string[]): string[] {
  if (!mots) {
    const dir = join(process.cwd(), 'src', 'content', 'data');
    mots = readdirSync(dir)
      .filter((n) => /^level-\d\.json$/.test(n))
      .flatMap((f) => (JSON.parse(readFileSync(join(dir, f), 'utf8')) as { words: Mot[] }).words);
  }
  return mots.filter((w) => w.kanji.length > 0 && w.kanji.every((k) => kanji.includes(k))).map((w) => w.id);
}

/** Depuis l'accueil : ouvre le lanceur de la sélection, choisit l'exercice et lance la séance du calendrier. */
export async function lancerSeance(page: Page, nom: string, exercice: string): Promise<void> {
  await page.getByRole('listitem').filter({ hasText: nom }).getByRole('link').first().click();
  await expect(page.getByRole('heading', { name: nom })).toBeVisible();
  await page.getByRole('radio', { name: exercice, exact: true }).check();
  await page.getByRole('button', { name: 'Commencer' }).click();
}

/**
 * Prépare une séance de tracé où seule la carte voulue est servie : sélection `Cours` sur `kanji`,
 * kanji déjà introduits pour « kana → kanji », autres mots déjà vus, réglages de tracé donnés.
 */
export async function ouvrirTrace(
  page: Page,
  o: { kanji: string[]; exercice: 'Écriture' | 'Kana → kanji'; mot?: string; reglages?: ReglagesTrace },
): Promise<void> {
  await ouvrirAccueil(page);
  if (o.reglages) await reglerTrace(page, o.reglages);
  if (o.exercice === 'Kana → kanji') {
    await semerCartesIntroduites(page, o.kanji);
    const autres = motsEligibles(o.kanji).filter((id) => id !== o.mot);
    await semerCartes(page, autres.map((id) => `${id}#kana-kanji`));
  }
  await creerSelection(page, 'Cours', o.kanji);
  await lancerSeance(page, 'Cours', o.exercice);
}

/** Lignes du journal des réponses (carte et note), dans l'ordre. */
export async function journal(page: Page): Promise<{ cardId: string; rating: string | null }[]> {
  return page.evaluate(async () => {
    const db = await new Promise<IDBDatabase>((res, rej) => {
      const r = indexedDB.open('app-kanji');
      r.onsuccess = () => res(r.result);
      r.onerror = () => rej(r.error);
    });
    const rows = await new Promise<{ cardId: string; rating: string | null }[]>((res, rej) => {
      const r = db.transaction('log').objectStore('log').getAll();
      r.onsuccess = () => res(r.result);
      r.onerror = () => rej(r.error);
    });
    db.close();
    return rows.map((x) => ({ cardId: x.cardId, rating: x.rating }));
  });
}

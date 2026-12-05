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
  await page.evaluate(async (ids) => {
    const db = await new Promise<IDBDatabase>((res, rej) => {
      const r = indexedDB.open('app-kanji');
      r.onsuccess = () => res(r.result);
      r.onerror = () => rej(r.error);
    });
    const tx = db.transaction('states', 'readwrite');
    for (const k of ids) {
      for (const e of ['lecture', 'ecriture', 'kanji-kana']) {
        tx.objectStore('states').put({
          cardId: `${k}#${e}`,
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
    }
    await new Promise<void>((res, rej) => {
      tx.oncomplete = () => res();
      tx.onerror = () => rej(tx.error);
    });
    db.close();
  }, kanji);
}

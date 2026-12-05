import { test, expect, type Page } from '@playwright/test';
import { creerSelection, ouvrirAccueil } from './helpers/app';

let pageErrors: string[] = [];

test.beforeEach(async ({ page }) => {
  pageErrors = [];
  page.on('pageerror', (e) => pageErrors.push(e.message));
  page.on('console', (m) => {
    if (m.type() === 'error') pageErrors.push(m.text());
  });
  await page.clock.install({ time: new Date(2026, 2, 2, 10, 0, 0) });
});

test.afterEach(() => {
  expect(pageErrors).toEqual([]);
});

/** Marque ces cartes comme introduites, échéance lointaine : elles ne sont plus servies. */
async function semer(page: Page, cardIds: string[]): Promise<void> {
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

async function lireEtat(page: Page, cardId: string) {
  return page.evaluate(async (id) => {
    const db = await new Promise<IDBDatabase>((res, rej) => {
      const r = indexedDB.open('app-kanji');
      r.onsuccess = () => res(r.result);
      r.onerror = () => rej(r.error);
    });
    const row = await new Promise<{ exposures: number } | undefined>((res, rej) => {
      const r = db.transaction('states').objectStore('states').get(id);
      r.onsuccess = () => res(r.result);
      r.onerror = () => rej(r.error);
    });
    db.close();
    return row?.exposures ?? 0;
  }, cardId);
}

/** Seule la carte `cible` reste à servir ; la séance « Kanji → kana » est lancée. */
async function ouvrir(page: Page, kanji: string[], autres: string[], cible: string): Promise<void> {
  await ouvrirAccueil(page);
  await semer(page, autres.map((e) => `${e}#kanji-kana`));
  await creerSelection(page, 'Cours', kanji);
  await page.getByRole('listitem').filter({ hasText: 'Cours' }).getByRole('link').first().click();
  await page.getByRole('radio', { name: 'Kanji → kana', exact: true }).check();
  await page.getByRole('button', { name: 'Commencer' }).click();
  await expect(page.getByTestId('recto')).toHaveText(cible);
}

const champ = (page: Page) => page.getByRole('textbox', { name: 'Lecture en kana' });
const aide = (page: Page) => page.getByRole('heading', { name: 'Activer le clavier japonais' });
const fermerAide = async (page: Page) => {
  // Première carte de l'exercice : l'aide s'ouvre d'elle-même.
  await expect(aide(page)).toBeVisible();
  await page.getByRole('button', { name: 'Fermer l’aide' }).click();
  await expect(aide(page)).toHaveCount(0);
};

test('mot juste : « Juste », seulement Difficile / Correct / Facile', async ({ page }) => {
  await ouvrir(page, ['映', '画'], ['映', '画'], '映画');
  await fermerAide(page);
  await champ(page).fill('えいが');
  await page.getByRole('button', { name: 'Valider' }).click();
  await expect(page.getByTestId('resultat')).toHaveText('Juste');
  await expect(page.getByRole('button', { name: /^Difficile/ })).toBeEnabled();
  await expect(page.getByRole('button', { name: /^Correct/ })).toBeEnabled();
  await expect(page.getByRole('button', { name: /^Facile/ })).toBeEnabled();
  await expect(page.getByRole('button', { name: /^À revoir/ })).toBeDisabled();
  await page.getByRole('button', { name: /^Correct/ }).click();
  expect(await lireEtat(page, '映画|えいが#kanji-kana')).toBe(1);
});

test('mot faux : bonne réponse, un seul bouton « Continuer », la carte est notée À revoir et revient', async ({
  page,
}) => {
  await ouvrir(page, ['映', '画'], ['映', '画'], '映画');
  await fermerAide(page);
  await champ(page).fill('えいか');
  await page.getByRole('button', { name: 'Valider' }).click();
  await expect(page.getByTestId('verso')).toContainText('えいが');
  await expect(page.getByTestId('resultat')).toContainText('Faux');
  await expect(page.getByTestId('notes')).toHaveCount(0);
  await expect(page.getByRole('button', { name: 'Continuer' })).toBeVisible();
  await expect(page.getByRole('button', { name: 'Correct' })).toHaveCount(0);
  await page.getByRole('button', { name: 'Continuer' }).click();
  await expect(page.getByTestId('recto')).toHaveText('映画');
  await expect(champ(page)).toHaveValue('');
  expect(await lireEtat(page, '映画|えいが#kanji-kana')).toBe(1);
});

test('kanji seul : une lecture quelconque est juste, les autres sont listées ensuite', async ({ page }) => {
  await ouvrir(page, ['映', '画'], ['画', '映画|えいが'], '映');
  await fermerAide(page);
  await champ(page).fill('うつる');
  await page.getByRole('button', { name: 'Valider' }).click();
  await expect(page.getByTestId('resultat')).toHaveText('Juste');
  const autres = page.getByTestId('autres-lectures');
  await expect(autres).toContainText('エイ');
  await expect(autres).toContainText('うつ.す');
  await expect(autres).not.toContainText('うつ.る');
  await expect(page.getByRole('button', { name: /^Correct/ })).toBeEnabled();
});

test('autre lecture : message, nouvelle saisie, aucune faute comptée', async ({ page }) => {
  await ouvrir(page, ['明', '日'], ['明', '日', '明るい|あかるい', '明日|あす'], '明日');
  await fermerAide(page);
  await champ(page).fill('あす');
  await page.getByRole('button', { name: 'Valider' }).click();
  await expect(page.getByTestId('resultat')).toContainText('autre lecture, on attend celle qui veut dire');
  await expect(page.getByTestId('resultat')).toContainText('demain');
  await expect(page.getByTestId('notes')).toHaveCount(0);
  await expect(page.getByRole('button', { name: 'Continuer' })).toHaveCount(0);
  await expect(champ(page)).toHaveValue('');
  expect(await lireEtat(page, '明日|あした#kanji-kana')).toBe(0);
  await champ(page).fill('あした');
  await page.getByRole('button', { name: 'Valider' }).click();
  await expect(page.getByTestId('resultat')).toHaveText('Juste');
});

test('champ vide : « Valider » inactif ; attributs du champ', async ({ page }) => {
  await ouvrir(page, ['映', '画'], ['映', '画'], '映画');
  await fermerAide(page);
  await expect(page.getByRole('button', { name: 'Valider' })).toBeDisabled();
  await expect(champ(page)).toHaveAttribute('lang', 'ja');
  await expect(champ(page)).toHaveAttribute('autocapitalize', 'off');
  await expect(champ(page)).toHaveAttribute('autocorrect', 'off');
  await champ(page).fill('え');
  await expect(page.getByRole('button', { name: 'Valider' })).toBeEnabled();
  const box = await page.getByRole('button', { name: 'Valider' }).boundingBox();
  expect(box!.height).toBeGreaterThanOrEqual(44);
});

test('lettres latines : aucune faute, l’aide s’ouvre', async ({ page }) => {
  await ouvrir(page, ['映', '画'], ['映', '画'], '映画');
  await fermerAide(page);
  await expect(aide(page)).toHaveCount(0);
  await champ(page).fill('eiga');
  await page.getByRole('button', { name: 'Valider' }).click();
  await expect(aide(page)).toBeVisible();
  await expect(page.getByTestId('notes')).toHaveCount(0);
  await expect(page.getByRole('button', { name: 'Continuer' })).toHaveCount(0);
  expect(await lireEtat(page, '映画|えいが#kanji-kana')).toBe(0);
});

test('l’aide s’affiche d’elle-même une seule fois, même après rechargement', async ({ page }) => {
  await ouvrir(page, ['映', '画'], ['映', '画'], '映画');
  await expect(aide(page)).toBeVisible();
  await page.getByRole('button', { name: 'Fermer l’aide' }).click();
  await expect(aide(page)).toHaveCount(0);
  await champ(page).fill('えいか');
  await page.getByRole('button', { name: 'Valider' }).click();
  await page.getByRole('button', { name: 'Continuer' }).click();
  await expect(page.getByTestId('recto')).toHaveText('映画');
  await expect(aide(page)).toHaveCount(0);

  await page.reload();
  await expect(page.getByTestId('recto')).toHaveText('映画');
  await expect(aide(page)).toHaveCount(0);
  await page.getByRole('button', { name: 'Aide clavier' }).click();
  await expect(aide(page)).toBeVisible();
});

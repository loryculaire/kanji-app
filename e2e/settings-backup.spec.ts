import { readFileSync } from 'node:fs';
import { test, expect, type Page } from '@playwright/test';
import { creerSelection, ouvrirAccueil, semerCartesIntroduites } from './helpers/app';

let pageErrors: string[] = [];

test.beforeEach(async ({ page }) => {
  pageErrors = [];
  page.on('pageerror', (e) => pageErrors.push(e.message));
  page.on('console', (m) => {
    if (m.type() === 'error') pageErrors.push(m.text());
  });
  // Un lundi, 10 h, heure locale.
  await page.clock.install({ time: new Date(2026, 2, 2, 10, 0, 0) });
});

test.afterEach(() => {
  expect(pageErrors).toEqual([]);
});

const JOUR = 86_400_000;
const NOW = new Date(2026, 2, 2, 10, 0, 0).getTime();

async function ouvrirReglages(page: Page): Promise<void> {
  await page.getByRole('link', { name: 'Réglages' }).click();
  await expect(page.getByRole('heading', { name: 'Réglages' })).toBeVisible();
}

async function ouvrirSauvegarde(page: Page): Promise<void> {
  await page.getByRole('link', { name: 'Sauvegarde' }).click();
  await expect(page.getByRole('heading', { name: 'Sauvegarde' })).toBeVisible();
}

/** Insère des lignes de journal (cartes et dates) directement en base. */
async function semerJournal(page: Page, ats: number[]): Promise<void> {
  await page.evaluate(async (list) => {
    const db = await new Promise<IDBDatabase>((res, rej) => {
      const r = indexedDB.open('app-kanji');
      r.onsuccess = () => res(r.result);
      r.onerror = () => rej(r.error);
    });
    const tx = db.transaction('log', 'readwrite');
    for (const at of list) {
      tx.objectStore('log').add({ cardId: '日#lecture', at, rating: 'good', free: false, studyDay: '2026-02-01' });
    }
    await new Promise<void>((res, rej) => {
      tx.oncomplete = () => res();
      tx.onerror = () => rej(tx.error);
    });
    db.close();
  }, ats);
}

async function lireReglagesBase(page: Page): Promise<unknown> {
  return page.evaluate(async () => {
    const db = await new Promise<IDBDatabase>((res, rej) => {
      const r = indexedDB.open('app-kanji');
      r.onsuccess = () => res(r.result);
      r.onerror = () => rej(r.error);
    });
    const row = await new Promise<{ value: unknown } | undefined>((res, rej) => {
      const r = db.transaction('kv').objectStore('kv').get('settings');
      r.onsuccess = () => res(r.result);
      r.onerror = () => rej(r.error);
    });
    db.close();
    return row?.value;
  });
}

test('réglages : défauts affichés, modifications conservées après rechargement', async ({ page }) => {
  await ouvrirAccueil(page);
  await ouvrirReglages(page);
  await expect(page.getByLabel('Nouvelles cartes par jour')).toHaveValue('20');
  await expect(page.getByRole('radio', { name: 'Correction en direct' })).toBeChecked();
  await expect(page.getByLabel('Tolérance du tracé')).toHaveValue('1,3');
  await expect(page.getByRole('checkbox', { name: 'Contour gris visible' })).not.toBeChecked();
  await expect(page.getByRole('radio', { name: 'Côte à côte' })).toBeChecked();

  await page.getByLabel('Nouvelles cartes par jour').fill('35');
  await page.getByRole('radio', { name: 'Tracé libre puis modèle' }).check();
  await page.getByLabel('Tolérance du tracé').fill('2,1');
  await page.getByRole('checkbox', { name: 'Contour gris visible' }).check();
  await page.getByRole('radio', { name: 'Superposé' }).check();
  await expect(page.getByRole('status')).toContainText('enregistré');
  expect(await lireReglagesBase(page)).toEqual({
    newPerDay: 35, tracingMode: 'free', leniency: 2.1, showOutline: true, compareMode: 'over',
  });

  await page.reload();
  await expect(page.getByRole('heading', { name: 'Réglages' })).toBeVisible();
  await expect(page.getByLabel('Nouvelles cartes par jour')).toHaveValue('35');
  await expect(page.getByRole('radio', { name: 'Tracé libre puis modèle' })).toBeChecked();
  await expect(page.getByLabel('Tolérance du tracé')).toHaveValue('2,1');
  await expect(page.getByRole('checkbox', { name: 'Contour gris visible' })).toBeChecked();
  await expect(page.getByRole('radio', { name: 'Superposé' })).toBeChecked();
});

test('réglages : une valeur hors bornes est refusée et rien n’est enregistré', async ({ page }) => {
  await ouvrirAccueil(page);
  await ouvrirReglages(page);
  await page.getByLabel('Nouvelles cartes par jour').fill('201');
  await expect(page.getByRole('alert')).toContainText('entier entre 0 et 200');
  await page.getByLabel('Tolérance du tracé').fill('0');
  await expect(page.getByRole('alert')).toHaveCount(2);
  expect(await lireReglagesBase(page)).toBeUndefined();
});

test('le quota de nouvelles cartes par jour réglé ici s’applique à l’accueil', async ({ page }) => {
  await ouvrirAccueil(page);
  await creerSelection(page, 'Cours', ['日', '本', '映', '画']);
  await expect(page.getByRole('listitem').filter({ hasText: 'Cours' })).toContainText('0 dues · 4 nouv.');
  await ouvrirReglages(page);
  await page.getByLabel('Nouvelles cartes par jour').fill('2');
  await expect(page.getByRole('status')).toContainText('enregistré');
  await page.getByRole('link', { name: 'Retour' }).click();
  await expect(page.getByRole('listitem').filter({ hasText: 'Cours' })).toContainText('0 dues · 2 nouv.');
});

test('« Sauvegarder » (téléchargement) produit app-kanji-AAAA-MM-JJ.json relisible', async ({ page }) => {
  await ouvrirAccueil(page);
  await creerSelection(page, 'Cours', ['日', '本']);
  await semerCartesIntroduites(page, ['日']);
  await ouvrirSauvegarde(page);
  await expect(page.getByText('Dernière sauvegarde : jamais')).toBeVisible();
  const [download] = await Promise.all([
    page.waitForEvent('download'),
    page.getByRole('button', { name: 'Sauvegarder' }).click(),
  ]);
  expect(download.suggestedFilename()).toBe('app-kanji-2026-03-02.json');
  const file = JSON.parse(readFileSync((await download.path())!, 'utf8'));
  expect(file.app).toBe('app-kanji');
  expect(file.formatVersion).toBe(1);
  expect(file.selections).toHaveLength(1);
  expect(file.selections[0]).toMatchObject({ name: 'Cours', kanji: ['日', '本'] });
  expect(file.states).toHaveLength(3);
  expect(file.settings).toMatchObject({ newPerDay: 20 });
  await expect(page.getByText('Dernière sauvegarde : jamais')).toBeHidden();
  await expect(page.getByRole('status')).toContainText('Sauvegarde remise');
});

test('« Sauvegarder » par la feuille de partage quand elle accepte des fichiers', async ({ page }) => {
  await page.addInitScript(() => {
    const w = window as unknown as { __partage: { name: string; type: string; text: string }[] };
    w.__partage = [];
    Object.defineProperty(navigator, 'canShare', { configurable: true, value: (d: { files?: File[] }) => !!d?.files?.length });
    Object.defineProperty(navigator, 'share', {
      configurable: true,
      value: async (d: { files: File[] }) => {
        for (const f of d.files) w.__partage.push({ name: f.name, type: f.type, text: await f.text() });
      },
    });
  });
  await ouvrirAccueil(page);
  await creerSelection(page, 'Cours', ['日']);
  await ouvrirSauvegarde(page);
  await page.getByRole('button', { name: 'Sauvegarder' }).click();
  await expect(page.getByRole('status')).toContainText('Sauvegarde remise');
  const partage = await page.evaluate(() => (window as unknown as { __partage: unknown[] }).__partage);
  expect(partage).toHaveLength(1);
  const [f] = partage as { name: string; type: string; text: string }[];
  expect(f.name).toBe('app-kanji-2026-03-02.json');
  expect(f.type).toContain('application/json');
  expect(JSON.parse(f.text).selections).toHaveLength(1);
});

test('annuler la feuille de partage n’enregistre pas la sauvegarde : le rappel reste', async ({ page }) => {
  await page.addInitScript(() => {
    Object.defineProperty(navigator, 'canShare', { configurable: true, value: () => true });
    Object.defineProperty(navigator, 'share', {
      configurable: true,
      value: async () => {
        throw new DOMException('annulé', 'AbortError');
      },
    });
  });
  await ouvrirAccueil(page);
  await semerJournal(page, [NOW - 15 * JOUR, NOW - JOUR]);
  await page.reload();
  await expect(page.getByTestId('rappel-sauvegarde')).toBeVisible();
  await ouvrirSauvegarde(page);
  await page.getByRole('button', { name: 'Sauvegarder' }).click();
  await expect(page.getByRole('status')).toContainText('annulé');
  await expect(page.getByText('Dernière sauvegarde : jamais')).toBeVisible();
  await page.getByRole('link', { name: 'Retour' }).click();
  await expect(page.getByTestId('rappel-sauvegarde')).toBeVisible();
});

test('rappel de sauvegarde : visible après 15 jours de révisions, disparaît après « Sauvegarder »', async ({ page }) => {
  await ouvrirAccueil(page);
  await expect(page.getByTestId('rappel-sauvegarde')).toBeHidden();
  await semerJournal(page, [NOW - 15 * JOUR, NOW - JOUR]);
  await page.reload();
  await expect(page.getByTestId('rappel-sauvegarde')).toBeVisible();
  await ouvrirSauvegarde(page);
  await Promise.all([page.waitForEvent('download'), page.getByRole('button', { name: 'Sauvegarder' }).click()]);
  await expect(page.getByRole('status')).toContainText('Sauvegarde remise');
  await page.getByRole('link', { name: 'Retour' }).click();
  await expect(page.getByRole('heading', { name: 'Mes sélections' })).toBeVisible();
  await expect(page.getByTestId('rappel-sauvegarde')).toBeHidden();
});

async function fichierSauvegarde(page: Page, chemin: string): Promise<void> {
  const [download] = await Promise.all([
    page.waitForEvent('download'),
    page.getByRole('button', { name: 'Sauvegarder' }).click(),
  ]);
  await download.saveAs(chemin);
}

/** Choisit le fichier dans le sélecteur de l'app (contenu lu ici, pour ne pas dépendre du chemin). */
async function choisirFichier(page: Page, chemin: string): Promise<void> {
  await page.locator('input[type=file]').setInputFiles({
    name: 'sauvegarde.json', mimeType: 'application/json', buffer: readFileSync(chemin),
  });
}

const lignes = (page: Page, nom: string) => page.getByRole('listitem').filter({ hasText: nom });

test('« Restaurer » : confirmation, annulation sans effet, puis remplacement et bilan', async ({ page }, testInfo) => {
  await ouvrirAccueil(page);
  await creerSelection(page, 'Ancienne', ['日', '本']);
  await semerCartesIntroduites(page, ['日']);
  await ouvrirSauvegarde(page);
  const chemin = testInfo.outputPath('sauvegarde.json');
  await fichierSauvegarde(page, chemin);
  // État différent de la sauvegarde.
  await page.getByRole('link', { name: 'Retour' }).click();
  await creerSelection(page, 'Récente', ['映']);
  await expect(lignes(page, 'Ancienne')).toBeVisible();
  await expect(lignes(page, 'Récente')).toBeVisible();

  await ouvrirSauvegarde(page);
  await choisirFichier(page, chemin);
  await expect(page.getByTestId('confirmation-restauration')).toContainText('remplace toutes les données');
  await expect(page.getByTestId('confirmation-restauration')).toContainText('1 sélection');
  await expect(page.getByTestId('confirmation-restauration')).toContainText('3 cartes');
  await page.getByRole('button', { name: 'Annuler' }).click();
  await expect(page.getByTestId('confirmation-restauration')).toBeHidden();
  await page.getByRole('link', { name: 'Retour' }).click();
  await expect(lignes(page, 'Ancienne')).toBeVisible();
  await expect(lignes(page, 'Récente')).toBeVisible();

  await ouvrirSauvegarde(page);
  await choisirFichier(page, chemin);
  await page.getByRole('button', { name: 'Remplacer mes données' }).click();
  await expect(page.getByRole('status')).toContainText('1 sélection');
  await expect(page.getByRole('status')).toContainText('3 cartes');
  await page.getByRole('link', { name: 'Retour' }).click();
  await expect(lignes(page, 'Ancienne')).toBeVisible();
  await expect(lignes(page, 'Récente')).toHaveCount(0);
});

test('« Restaurer » un fichier quelconque : message clair, données intactes', async ({ page }) => {
  await ouvrirAccueil(page);
  await creerSelection(page, 'Cours', ['日']);
  await ouvrirSauvegarde(page);
  const envoyer = (contenu: string) =>
    page.locator('input[type=file]').setInputFiles({ name: 'x.json', mimeType: 'application/json', buffer: Buffer.from(contenu) });

  await envoyer('{"bonjour": 1}');
  await expect(page.getByRole('alert')).toContainText("Ce fichier n'est pas une sauvegarde de l'app");
  await expect(page.getByTestId('confirmation-restauration')).toBeHidden();
  await envoyer('{pas du json');
  await expect(page.getByRole('alert')).toContainText('abîmé');
  await envoyer(JSON.stringify({ app: 'app-kanji', formatVersion: 99, selections: [], states: [], log: [] }));
  await expect(page.getByRole('alert')).toContainText('version plus récente');

  await page.getByRole('link', { name: 'Retour' }).click();
  await expect(lignes(page, 'Cours')).toBeVisible();
});

test('à propos : sources et licences', async ({ page }) => {
  await ouvrirAccueil(page);
  await ouvrirReglages(page);
  await page.getByRole('link', { name: 'À propos' }).click();
  await expect(page.getByRole('heading', { name: 'À propos' })).toBeVisible();
  const main = page.getByRole('main');
  for (const texte of [
    'KANJIDIC', 'EDRDG', 'CC BY-SA 4.0', 'kanji-data', 'open-anki-jlpt-decks', 'Jonathan Waller', 'CC BY',
    'animCJK', 'hanzi-writer-data-jp', 'Arphic', 'LGPL',
  ]) {
    await expect(main).toContainText(texte);
  }
  // Versions exactes des sources (content/sources.lock.json).
  await expect(main).toContainText('00fd707');
  await expect(main).toContainText('1ad6673');
  await expect(main).toContainText('0.0.1');
  await page.getByRole('link', { name: 'Retour' }).click();
  await expect(page.getByRole('heading', { name: 'Réglages' })).toBeVisible();
});

test('aide à l’installation : étapes iPhone et Android, masquée si l’app est installée', async ({ page }) => {
  await ouvrirAccueil(page);
  await ouvrirReglages(page);
  const aide = page.getByTestId('aide-installation');
  await expect(aide).toContainText('Safari');
  await expect(aide).toContainText('Sur l’écran d’accueil');
  await expect(aide).toContainText('Chrome');
  await expect(aide).toContainText('Installer l’application');
});

test('aide à l’installation masquée en mode standalone (matchMedia)', async ({ page }) => {
  await page.addInitScript(() => {
    const orig = window.matchMedia.bind(window);
    window.matchMedia = (q: string) =>
      q.includes('display-mode: standalone') ? ({ ...orig(q), matches: true, media: q }) as MediaQueryList : orig(q);
  });
  await ouvrirAccueil(page);
  await ouvrirReglages(page);
  await expect(page.getByTestId('aide-installation')).toBeHidden();
  await expect(page.getByLabel('Nouvelles cartes par jour')).toBeVisible();
});

test('aide à l’installation masquée en mode standalone (navigator.standalone, iOS)', async ({ page }) => {
  await page.addInitScript(() => {
    Object.defineProperty(navigator, 'standalone', { configurable: true, value: true });
  });
  await ouvrirAccueil(page);
  await ouvrirReglages(page);
  await expect(page.getByTestId('aide-installation')).toBeHidden();
});

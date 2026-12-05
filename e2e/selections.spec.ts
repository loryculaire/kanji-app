import { test, expect } from '@playwright/test';
import { creerSelection, ouvrirAccueil, semerCartesIntroduites } from './helpers/app';

let pageErrors: string[] = [];

test.beforeEach(async ({ page }) => {
  pageErrors = [];
  page.on('pageerror', (e) => pageErrors.push(e.message));
  page.on('console', (m) => {
    if (m.type() === 'error') pageErrors.push(m.text());
  });
});

test.afterEach(() => {
  expect(pageErrors).toEqual([]);
});

const ligne = (page: import('@playwright/test').Page, nom: string) =>
  page.getByRole('listitem').filter({ hasText: nom });

test('première ouverture : titre, ligne « Tout », bouton « Nouvelle sélection »', async ({ page }) => {
  await ouvrirAccueil(page);
  await expect(page.getByRole('listitem')).toHaveCount(1);
  await expect(ligne(page, 'Tout')).toContainText('0 dues · 0 nouv.');
  await expect(page.getByRole('link', { name: 'Nouvelle sélection' })).toBeVisible();
  await expect(page.getByRole('link', { name: 'Réglages' })).toBeVisible();
  await expect(page.getByRole('link', { name: 'Sauvegarde' })).toBeVisible();
});

test('créer « Cours septembre » avec 日 本 映 画 : la ligne apparaît avec ses compteurs', async ({ page }) => {
  await ouvrirAccueil(page);
  await creerSelection(page, 'Cours septembre', ['日', '本', '映', '画']);
  await expect(ligne(page, 'Cours septembre')).toContainText('0 dues · 4 nouv.');
  await expect(ligne(page, 'Tout')).toContainText('0 dues · 4 nouv.');
});

test('« Tout cocher » sur N5 coche 80 kanji, « Tout décocher » les retire', async ({ page }) => {
  await ouvrirAccueil(page);
  await page.getByRole('link', { name: 'Nouvelle sélection' }).click();
  const n5 = page.getByRole('group', { name: 'N5' });
  await n5.getByRole('button', { name: 'Tout cocher' }).click();
  await expect(n5.getByRole('checkbox', { checked: true })).toHaveCount(80);
  await expect(page.getByRole('group', { name: 'N4' }).getByRole('checkbox', { checked: true })).toHaveCount(0);
  await n5.getByRole('button', { name: 'Tout décocher' }).click();
  await expect(n5.getByRole('checkbox', { checked: true })).toHaveCount(0);
});

test("l'éditeur montre l'état (« jamais vu ») et l'exposition (0) de chaque kanji", async ({ page }) => {
  await ouvrirAccueil(page);
  await page.getByRole('link', { name: 'Nouvelle sélection' }).click();
  const cellule = page.locator('label.kcell').filter({ has: page.getByRole('checkbox', { name: '日', exact: true }) });
  await expect(cellule.locator('.kstate')).toHaveText('jamais vu');
  await expect(cellule.locator('.kexp')).toHaveText('0');
  await expect(page.locator('label.kcell .kstate', { hasText: 'jamais vu' })).toHaveCount(246);
});

test('la grille reste lisible à 390 px : cases d’au moins 44 px, sans défilement horizontal', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await ouvrirAccueil(page);
  await page.getByRole('link', { name: 'Nouvelle sélection' }).click();
  const box = await page.locator('label.kcell').first().boundingBox();
  expect(box!.width).toBeGreaterThanOrEqual(44);
  expect(box!.height).toBeGreaterThanOrEqual(44);
  const overflow = await page.evaluate(() => document.documentElement.scrollWidth > window.innerWidth);
  expect(overflow).toBe(false);
});

test('un nom vide est refusé avec un message', async ({ page }) => {
  await ouvrirAccueil(page);
  await page.getByRole('link', { name: 'Nouvelle sélection' }).click();
  await page.getByRole('checkbox', { name: '日', exact: true }).check();
  await page.getByRole('button', { name: 'Enregistrer' }).click();
  await expect(page.getByRole('alert')).toHaveText('Donne un nom à la sélection.');
  await expect(page.getByRole('heading', { name: 'Nouvelle sélection' })).toBeVisible();
});

test('renommer, retirer un kanji, supprimer : l’accueil se met à jour ; « Tout » est intouchable', async ({ page }) => {
  await ouvrirAccueil(page);
  await creerSelection(page, 'Cours septembre', ['日', '本', '映', '画']);

  await expect(ligne(page, 'Tout').getByRole('link', { name: /Modifier/ })).toHaveCount(0);
  await expect(ligne(page, 'Tout').getByRole('button')).toHaveCount(0);

  await page.getByRole('link', { name: 'Modifier Cours septembre' }).click();
  await page.getByLabel('Nom', { exact: true }).fill('Chapitre 7');
  await page.getByRole('checkbox', { name: '映', exact: true }).uncheck();
  await page.getByRole('button', { name: 'Enregistrer' }).click();
  await expect(ligne(page, 'Chapitre 7')).toContainText('0 dues · 3 nouv.');
  await expect(ligne(page, 'Cours septembre')).toHaveCount(0);
  await expect(ligne(page, 'Tout')).toContainText('0 dues · 3 nouv.');

  await page.getByRole('link', { name: 'Modifier Chapitre 7' }).click();
  await page.getByRole('button', { name: 'Supprimer' }).click();
  // Confirmation intégrée : rien n'est supprimé avant de confirmer.
  await page.getByRole('button', { name: 'Garder' }).click();
  await page.getByRole('button', { name: 'Supprimer' }).click();
  await page.getByRole('button', { name: 'Confirmer la suppression' }).click();
  await expect(page.getByRole('heading', { name: 'Mes sélections' })).toBeVisible();
  await expect(ligne(page, 'Chapitre 7')).toHaveCount(0);
  await expect(ligne(page, 'Tout')).toContainText('0 dues · 0 nouv.');

  await page.goto('./#selection-tout');
  await expect(page.getByRole('heading', { name: 'Sélection introuvable' })).toBeVisible();
});

test('deux sélections {映} et {画} : seule « Tout » compte les cartes du mot 映画', async ({ page }) => {
  await ouvrirAccueil(page);
  await creerSelection(page, 'Un', ['映']);
  await creerSelection(page, 'Deux', ['画']);
  await semerCartesIntroduites(page, ['映', '画']);
  await page.reload();
  await expect(ligne(page, 'Tout')).toContainText('0 dues · 1 nouv.');
  await expect(ligne(page, 'Un')).toContainText('0 dues · 0 nouv.');
  await expect(ligne(page, 'Deux')).toContainText('0 dues · 0 nouv.');
});

test('après rechargement, les sélections sont toujours là', async ({ page }) => {
  await ouvrirAccueil(page);
  await creerSelection(page, 'Cours septembre', ['日', '本']);
  await page.reload();
  await expect(ligne(page, 'Cours septembre')).toContainText('0 dues · 2 nouv.');
  await page.getByRole('link', { name: 'Modifier Cours septembre' }).click();
  await expect(page.getByRole('checkbox', { checked: true })).toHaveCount(2);
});

test('toucher une ligne mène à l’écran « Lancer une séance »', async ({ page }) => {
  await ouvrirAccueil(page);
  await page.getByRole('link', { name: /^Tout/ }).click();
  await expect(page).toHaveURL(/#lancer-tout$/);
  await expect(page.getByRole('heading', { name: 'Tout' })).toBeVisible();
  await expect(page.getByRole('radio', { name: 'Tous mélangés' })).toBeChecked();
});

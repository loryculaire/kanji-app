import { test, expect, type Page } from './helpers/test';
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
  await expect(page.locator('.sel-list').getByRole('listitem')).toHaveCount(1);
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

test('« Tout cocher » sur N5 coche 86 kanji, « Tout décocher » les retire', async ({ page }) => {
  await ouvrirAccueil(page);
  await page.getByRole('link', { name: 'Nouvelle sélection' }).click();
  const n5 = page.getByRole('group', { name: 'N5' });
  await n5.getByRole('button', { name: 'Tout cocher' }).click();
  await expect(n5.getByRole('checkbox', { checked: true })).toHaveCount(86);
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
  // Chaque case de la grille affiche un état « jamais vu » (base vide), quel que soit le nombre de niveaux.
  const cases = await page.locator('label.kcell').count();
  expect(cases).toBeGreaterThan(0);
  await expect(page.getByRole('checkbox')).toHaveCount(cases);
  await expect(page.locator('label.kcell .kstate', { hasText: 'jamais vu' })).toHaveCount(cases);
  await expect(page.locator('label.kcell .kexp')).toHaveCount(cases);
});

async function hauteurs(page: Page, selecteur: string) {
  return page.locator(selecteur).evaluateAll((els) =>
    els
      .map((e) => e.getBoundingClientRect())
      .filter((r) => r.width > 0 && r.height > 0)
      .map((r) => ({ w: r.width, h: r.height })),
  );
}

test('à 390 px : textes d’au moins 11 px sur une ligne, cibles tactiles d’au moins 44 px, sans défilement horizontal', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await ouvrirAccueil(page);

  // Accueil : tous les liens.
  for (const r of await hauteurs(page, 'main a')) {
    expect(r.h).toBeGreaterThanOrEqual(44);
    expect(r.w).toBeGreaterThanOrEqual(44);
  }

  await page.getByRole('link', { name: 'Nouvelle sélection' }).click();
  await expect(page.locator('.kstate').first()).toBeVisible();
  // Éditeur : boutons, liens, champ de nom et cases.
  for (const r of await hauteurs(page, 'main a, main button, main input[type=text], label.kcell')) {
    expect(r.h).toBeGreaterThanOrEqual(44);
    expect(r.w).toBeGreaterThanOrEqual(44);
  }

  const tailles = await page.evaluate(() => {
    const px = (sel: string) => parseFloat(getComputedStyle(document.querySelector(sel)!).fontSize);
    return { etat: px('.kstate'), expo: px('.kexp') };
  });
  expect(tailles.etat).toBeGreaterThanOrEqual(11);
  expect(tailles.expo).toBeGreaterThanOrEqual(11);

  // Aucun libellé d'état ne passe à la ligne ni ne déborde de sa case.
  const debordements = await page.locator('.kstate').evaluateAll((els) =>
    els.filter((e) => e.getBoundingClientRect().height > parseFloat(getComputedStyle(e).lineHeight) + 1 || e.scrollWidth > e.clientWidth).length,
  );
  expect(debordements).toBe(0);
  expect(await page.evaluate(() => document.documentElement.scrollWidth > window.innerWidth)).toBe(false);
});

test('l’exposition a un libellé accessible et la légende est exposée', async ({ page }) => {
  await ouvrirAccueil(page);
  await page.getByRole('link', { name: 'Nouvelle sélection' }).click();
  await expect(page.locator('.kexp').first()).toHaveAttribute('aria-label', 'exposition 0');
  await expect(page.locator('.legend')).not.toHaveAttribute('aria-hidden', 'true');
});

test('double appui sur Enregistrer : une seule sélection', async ({ page }) => {
  await ouvrirAccueil(page);
  await page.getByRole('link', { name: 'Nouvelle sélection' }).click();
  await page.getByLabel('Nom', { exact: true }).fill('Une fois');
  await page.getByRole('checkbox', { name: '日', exact: true }).check();
  await page.getByRole('button', { name: 'Enregistrer' }).dblclick();
  await expect(page.getByRole('heading', { name: 'Mes sélections' })).toBeVisible();
  await expect(page.getByRole('listitem')).toHaveCount(2);
  await expect(ligne(page, 'Une fois')).toHaveCount(1);
});

test('sélection vide : Enregistrer inactif avec explication', async ({ page }) => {
  await ouvrirAccueil(page);
  await page.getByRole('link', { name: 'Nouvelle sélection' }).click();
  await page.getByLabel('Nom', { exact: true }).fill('Vide');
  await expect(page.getByRole('button', { name: 'Enregistrer' })).toBeDisabled();
  await expect(page.getByText('Coche au moins un kanji pour enregistrer.')).toBeVisible();
  await page.getByRole('checkbox', { name: '日', exact: true }).check();
  await expect(page.getByRole('button', { name: 'Enregistrer' })).toBeEnabled();
  await page.getByRole('checkbox', { name: '日', exact: true }).uncheck();
  await expect(page.getByRole('button', { name: 'Enregistrer' })).toBeDisabled();
});

test('les compteurs de l’accueil changent après une séance, sans rechargement', async ({ page }) => {
  await ouvrirAccueil(page);
  await creerSelection(page, 'Cours', ['北']);
  await expect(ligne(page, 'Cours')).toContainText('0 dues · 1 nouv.');
  await ligne(page, 'Cours').getByRole('link').first().click();
  await page.getByRole('radio', { name: 'Lecture', exact: true }).check();
  await page.getByRole('button', { name: 'Commencer' }).click();
  await page.getByRole('button', { name: 'Montrer' }).click();
  await page.getByRole('button', { name: 'Correct' }).click();
  await page.getByRole('link', { name: 'Arrêter' }).click();
  await expect(page.getByRole('heading', { name: 'Mes sélections' })).toBeVisible();
  await expect(ligne(page, 'Cours')).toContainText('1 dues · 0 nouv.');
  await expect(ligne(page, 'Tout')).toContainText('1 dues · 0 nouv.');
});

test('les compteurs se recalculent quand la page redevient visible', async ({ page }) => {
  await ouvrirAccueil(page);
  await creerSelection(page, 'Cours', ['北']);
  await expect(ligne(page, 'Cours')).toContainText('0 dues · 1 nouv.');
  await semerCartesIntroduites(page, ['北']);
  await expect(ligne(page, 'Cours')).toContainText('0 dues · 1 nouv.');
  await page.evaluate(() => document.dispatchEvent(new Event('visibilitychange')));
  await expect(ligne(page, 'Cours')).toContainText('0 dues · 0 nouv.');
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
  // « Un » porte les trois mots du seul kanji 映 (映す, 映る, 映える) ; « Tout » y ajoute 映画,
  // dont les deux kanji sont dans deux sélections différentes.
  await expect(ligne(page, 'Tout')).toContainText('0 dues · 4 nouv.');
  await expect(ligne(page, 'Un')).toContainText('0 dues · 3 nouv.');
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

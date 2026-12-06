import { creerSelection, ouvrirAccueil } from './helpers/app';
import { expect, test } from './helpers/test';

test('accueil vide : mot de bienvenue, qui disparaît à la première sélection', async ({ page }) => {
  await ouvrirAccueil(page);
  const bienvenue = page.getByTestId('bienvenue');
  await expect(bienvenue).toBeVisible();
  await bienvenue.getByRole('link', { name: 'Comment ça marche, en détail' }).click();
  await expect(page.getByRole('heading', { name: 'Comment ça marche', level: 1 })).toBeVisible();
  await page.getByRole('link', { name: 'Retour' }).click();
  await creerSelection(page, 'Cours', ['日', '本']);
  await expect(page.getByRole('heading', { name: 'Mes sélections' })).toBeVisible();
  await expect(bienvenue).toHaveCount(0);
});

test('écran d’aide : accessible depuis l’accueil, explique exercices, calendrier et notes', async ({ page }) => {
  await ouvrirAccueil(page);
  await page.getByRole('link', { name: 'Aide', exact: true }).click();
  for (const titre of ['Les sélections', 'Les exercices', 'Les notes', 'Tes données', 'Sauvegarder et restaurer']) {
    await expect(page.getByRole('heading', { name: titre })).toBeVisible();
  }
  await expect(page.getByText('au plus 20 par jour')).toBeVisible();
  await expect(page.getByText('Restaurer remplace tout')).toBeVisible();
});

test('bulle d’aide : s’ouvre au toucher, se ferme en touchant ailleurs ou avec Échap', async ({ page }) => {
  await ouvrirAccueil(page);
  const bouton = page.getByRole('button', { name: 'Aide : l’écran d’accueil' });
  await expect(bouton).toHaveAttribute('aria-expanded', 'false');
  await bouton.click();
  await expect(bouton).toHaveAttribute('aria-expanded', 'true');
  await expect(page.getByRole('note')).toContainText('cartes déjà vues');
  await page.getByRole('heading', { name: 'Mes sélections' }).click({ position: { x: 5, y: 5 } });
  await expect(page.getByRole('note')).toHaveCount(0);
  await bouton.click();
  await page.keyboard.press('Escape');
  await expect(page.getByRole('note')).toHaveCount(0);
  await expect(bouton).toBeFocused();
});

test('bulles du lanceur, de la séance, de l’éditeur et des réglages', async ({ page }) => {
  await ouvrirAccueil(page);
  await creerSelection(page, 'Cours', ['日', '本']);
  await page.getByRole('listitem').filter({ hasText: 'Cours' }).getByRole('link').first().click();
  await page.getByRole('button', { name: 'Aide : les exercices' }).click();
  await expect(page.getByRole('note')).toContainText('clavier japonais');
  await page.getByRole('button', { name: 'Aide : séance ou entraînement libre' }).click();
  await expect(page.getByRole('note')).toContainText('entraînement libre');
  // La bulle de la légende ne change pas l'exercice choisi.
  await expect(page.getByRole('radio', { name: 'Tous mélangés' })).toBeChecked();

  await page.getByRole('radio', { name: 'Lecture', exact: true }).check();
  await page.getByRole('button', { name: 'Commencer' }).click();
  await page.getByRole('button', { name: 'Montrer' }).click();
  await page.getByRole('button', { name: 'Aide : les notes' }).click();
  await expect(page.getByRole('note')).toContainText('Note-toi honnêtement');
  await expect(page.getByTestId('notes').getByRole('button')).toHaveCount(4);

  await page.goto('#selection-nouvelle');
  await page.getByRole('button', { name: 'Aide : les couleurs des cases' }).click();
  await expect(page.getByRole('note')).toContainText('trois semaines');

  await page.goto('#reglages');
  for (const [nom, texte] of [
    ['le quota quotidien', 'jamais vues'],
    ['les deux façons de tracer', 'compares toi-même'],
    ['la marge d’erreur des traits', 'approximatif'],
    ['le modèle en gris', 'de mémoire'],
  ]) {
    await page.getByRole('button', { name: `Aide : ${nom}` }).click();
    await expect(page.getByRole('note')).toContainText(texte);
  }
  // Les champs gardent leur nom : la bulle est à côté, pas dans l'étiquette.
  await expect(page.getByLabel('Nouvelles cartes par jour')).toHaveValue('20');
});

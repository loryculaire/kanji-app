// L'ordre des nouvelles cartes n'est pas figé : ce fichier garde le vrai hasard de l'app
// (il importe '@playwright/test' directement, pas './helpers/test' qui fige le tirage).
import { test, expect, type Page } from '@playwright/test';
import { creerSelection, ouvrirAccueil } from './helpers/app';

const KANJI = ['日', '本', '人', '月', '火', '水', '木', '金', '土', '山', '川', '田'];

async function premiereCarte(page: Page, bouton: string): Promise<string> {
  await page.getByRole('listitem').filter({ hasText: 'Cours' }).getByRole('link').first().click();
  await page.getByRole('radio', { name: 'Lecture', exact: true }).check();
  await page.getByRole('button', { name: bouton }).click();
  const recto = (await page.getByTestId('recto').textContent()) ?? '';
  await page.getByRole('link', { name: 'Arrêter' }).click();
  await expect(page.getByRole('heading', { name: 'Mes sélections' })).toBeVisible();
  return recto;
}

for (const bouton of ['Commencer', 'Réviser quand même']) {
  test(`« ${bouton} » sur une sélection neuve : la première carte n'est pas toujours la même`, async ({ page }) => {
    await ouvrirAccueil(page);
    await creerSelection(page, 'Cours', KANJI);
    const vues = new Set<string>();
    // Quatre lancements sans répondre : la chance de tomber quatre fois sur la même carte est de 1 sur 1 728.
    for (let n = 0; n < 4; n++) {
      const recto = await premiereCarte(page, bouton);
      expect(KANJI).toContain(recto);
      vues.add(recto);
    }
    expect(vues.size).toBeGreaterThan(1);
  });
}

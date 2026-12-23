// Le téléphone passe en sombre (ou en clair) pendant une carte de tracé : le dessin suit, sans rien perdre.
import type { Locator, Page } from '@playwright/test';
import { ouvrirTrace } from './helpers/app';
import { drawStroke, strokeData, touchPath, zonePoint } from './helpers/strokes';
import { expect, test } from './helpers/test';

const NICHI = strokeData('日').medians;
const CLAIRE = 'rgba(236,229,214,1)'; // --ink du thème sombre
const FONCEE = 'rgba(35,33,29,1)'; // --ink du thème clair

const traits = (l: Locator) =>
  l.locator('svg path').evaluateAll((els) => [...new Set(els.map((e) => e.getAttribute('stroke')).filter(Boolean))]);

/** Luminosité (0 à 255) du point le plus clair et du plus foncé de l'élément, tel qu'affiché. */
async function luminosites(page: Page, l: Locator): Promise<{ min: number; max: number }> {
  const png = (await l.screenshot()).toString('base64');
  return page.evaluate(async (b64) => {
    const img = new Image();
    img.src = `data:image/png;base64,${b64}`;
    await img.decode();
    const c = document.createElement('canvas');
    c.width = img.width;
    c.height = img.height;
    const ctx = c.getContext('2d')!;
    ctx.drawImage(img, 0, 0);
    const d = ctx.getImageData(0, 0, c.width, c.height).data;
    let min = 255;
    let max = 0;
    for (let i = 0; i < d.length; i += 4) {
      const v = (d[i] + d[i + 1] + d[i + 2]) / 3;
      min = Math.min(min, v);
      max = Math.max(max, v);
    }
    return { min, max };
  }, png);
}

test('correction en direct : l’encre et le contour suivent le thème, les traits déjà faits restent', async ({ page }) => {
  await page.emulateMedia({ colorScheme: 'light' });
  await ouvrirTrace(page, { kanji: ['日'], exercice: 'Écriture', reglages: { showOutline: true } });
  const zone = page.locator('[data-quiz="pret"]');
  await expect(zone).toBeVisible();
  await drawStroke(page, NICHI[0]);
  await expect(page.getByTestId('etat-trace')).toHaveText('Trait 2 / 4');
  expect(await traits(zone)).toContain(FONCEE);

  await page.emulateMedia({ colorScheme: 'dark' });
  await expect.poll(() => traits(zone)).toContain(CLAIRE);
  expect(await traits(zone)).not.toContain(FONCEE);
  await expect(page.getByTestId('etat-trace')).toHaveText('Trait 2 / 4');

  for (const m of NICHI.slice(1)) await drawStroke(page, m);
  await expect(page.getByTestId('resultat')).toHaveText('Terminé : 0 erreur · note proposée : Correct');
});

test('« Je ne sais pas » : le modèle affiché suit le thème', async ({ page }) => {
  await page.emulateMedia({ colorScheme: 'light' });
  await ouvrirTrace(page, { kanji: ['日'], exercice: 'Écriture' });
  await page.getByRole('button', { name: 'Je ne sais pas' }).click();
  const modele = page.locator('.compare-model');
  await expect.poll(() => traits(modele)).toContain(FONCEE);
  await page.emulateMedia({ colorScheme: 'dark' });
  await expect.poll(() => traits(modele)).toContain(CLAIRE);
  expect(await traits(modele)).not.toContain(FONCEE);
});

test('tracé libre : le dessin, puis la comparaison, suivent le thème dans les deux sens', async ({ page }) => {
  await page.emulateMedia({ colorScheme: 'light' });
  await ouvrirTrace(page, { kanji: ['日'], exercice: 'Écriture', reglages: { tracingMode: 'free' } });
  await touchPath(page, [await zonePoint(page, 0.2, 0.3), await zonePoint(page, 0.8, 0.7)]);
  await expect(page.getByTestId('etat-trace')).toHaveText('1 trait');
  const zone = page.getByTestId('zone-trace');
  expect((await luminosites(page, zone)).min).toBeLessThan(60);

  await page.emulateMedia({ colorScheme: 'dark' });
  await expect.poll(async () => (await luminosites(page, zone)).max).toBeGreaterThan(200);
  await expect(page.getByTestId('etat-trace')).toHaveText('1 trait');

  await page.getByRole('button', { name: 'Valider' }).click();
  const dessin = page.getByRole('img', { name: 'Ton tracé de 日' });
  await expect(dessin).toBeVisible();
  expect((await luminosites(page, dessin)).max).toBeGreaterThan(200);
  // Dessiné en encre claire, il redevient foncé en thème clair, sur fond clair.
  await page.emulateMedia({ colorScheme: 'light' });
  await expect.poll(async () => (await luminosites(page, dessin)).min).toBeLessThan(60);
});

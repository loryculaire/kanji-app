// La police choisie dans « Police des kanji » est aussi celle des kanji à tracer.
import type { Page } from '@playwright/test';
import { ouvrirAccueil, ouvrirTrace } from './helpers/app';
import { drawStroke, strokeData, zoneGeometry, touchPath, zonePoint } from './helpers/strokes';
import { expect, test } from './helpers/test';

const NICHI = strokeData('日').medians;
const POLICES = ['mincho', 'arrondi', 'kyokasho', 'manuscrit', 'pinceau'];

const choisir = (page: Page, police: string) => page.addInitScript((p) => localStorage.setItem('kanji-font', p), police);

const contours = async (page: Page, zone: string) =>
  page
    .locator(`${zone} svg path`)
    .evaluateAll((els) => [...new Set(els.map((e) => e.getAttribute('d') ?? ''))].filter((d) => d.endsWith('Z')));

for (const police of POLICES) {
  test(`correction en direct, police ${police} : modèle découpé dans la police, correction inchangée`, async ({ page }) => {
    await choisir(page, police);
    await ouvrirTrace(page, { kanji: ['日'], exercice: 'Écriture' });
    await expect(page.locator('[data-quiz="pret"]')).toBeVisible();
    const d = await contours(page, '[data-quiz="pret"]');
    expect(d).toHaveLength(4);
    // Plus les courbes du pinceau d'origine.
    expect(d.every((x) => /^[MLZ0-9,-]+$/.test(x))).toBe(true);
    for (const m of NICHI) await drawStroke(page, m);
    await expect(page.getByTestId('resultat')).toHaveText('Terminé : 0 erreur · note proposée : Correct');
  });
}

test('tracé libre : l’épaisseur du doigt et le modèle suivent la police', async ({ browser }) => {
  const largeurs: number[] = [];
  const modeles: string[] = [];
  for (const police of ['manuscrit', 'arrondi']) {
    const context = await browser.newContext();
    const page = await context.newPage();
    await choisir(page, police);
    await ouvrirTrace(page, { kanji: ['日'], exercice: 'Écriture', reglages: { tracingMode: 'free' } });
    await touchPath(page, [await zonePoint(page, 0.2, 0.5), await zonePoint(page, 0.8, 0.5)]);
    const { box } = await zoneGeometry(page);
    /** Hauteur d'encre au milieu du trait horizontal, en part de la zone. */
    const epaisseur = () =>
      page.locator('canvas.tracing-host').evaluate((c: HTMLCanvasElement) => {
        const px = c.getContext('2d')!.getImageData(Math.round(c.width / 2), 0, 1, c.height).data;
        return px.filter((v, i) => i % 4 === 3 && v > 127).length / c.height;
      });
    // La police peut arriver après le premier trait : l'encre se met alors à la bonne épaisseur.
    await expect.poll(async () => Math.abs((await epaisseur()) - 9 / 340)).toBeGreaterThan(1 / box.width);
    largeurs.push(await epaisseur());
    await page.getByRole('button', { name: 'Valider' }).click();
    await expect.poll(async () => (await contours(page, '.compare-model')).length).toBe(4);
    modeles.push((await contours(page, '.compare-model')).join('|'));
    await context.close();
  }
  expect(largeurs[1]).toBeGreaterThan(largeurs[0] * 1.3);
  expect(modeles[0]).not.toBe(modeles[1]);
});

test('police loin des lignes d’origine (心 en mincho) : traits entiers, juste sur les deux formes, faux ailleurs', async ({ page }) => {
  await choisir(page, 'mincho');
  await ouvrirTrace(page, { kanji: ['心'], exercice: 'Écriture' });
  const etat = page.getByTestId('etat-trace');
  const zone = page.locator('[data-quiz="pret"]');
  await expect(zone).toBeVisible();
  const kokoro = strokeData('心').medians;

  // Trait à l'envers : une seule erreur comptée malgré les deux corrections.
  await drawStroke(page, [...kokoro[0]].reverse());
  await expect(etat).toHaveText('Trait 1 / 4 · 1 erreur');
  await drawStroke(page, kokoro[0]);
  await expect(etat).toHaveText('Trait 2 / 4 · 1 erreur');

  // Le milieu de chaque trait affiché est aussi un tracé juste, et la bande peinte (200 unités) couvre tout le contour.
  const bandes = await zone.locator('svg > g').first().evaluate((g) =>
    [...g.querySelectorAll('path[clip-path]')].slice(0, 4).map((p) => {
      const id = /#([^")]+)/.exec(p.getAttribute('clip-path')!)![1];
      const nombres = (d: string) => [...d.matchAll(/(-?[\d.]+)[ ,]+(-?[\d.]+)/g)].map((m) => [Number(m[1]), Number(m[2])]);
      return { ligne: nombres(p.getAttribute('d')!), contour: nombres(document.getElementById(id)!.querySelector('path')!.getAttribute('d')!) };
    }),
  );
  expect(bandes).toHaveLength(4);
  for (const { ligne, contour } of bandes) {
    for (const [x, y] of contour) expect(Math.min(...ligne.map(([u, v]) => Math.hypot(u - x, v - y)))).toBeLessThan(100);
  }
  for (const { ligne } of bandes.slice(1)) await drawStroke(page, ligne.slice(1));
  await expect(page.getByTestId('resultat')).toHaveText(/^Terminé : 1 erreur/);
});

test('réglages : l’aperçu suit la police et le style, reste visible pendant le choix et se trace du doigt', async ({ page }) => {
  await ouvrirAccueil(page);
  await page.getByRole('link', { name: 'Réglages' }).click();
  const apercu = page.getByRole('group', { name: 'Aperçu de la police et du tracé' });
  const pret = apercu.locator('[data-quiz="pret"]');
  await expect(pret).toBeVisible();
  const hana = strokeData('花').medians;
  const dessin = async () => (await contours(page, '[data-quiz="pret"]')).join('|');

  // Chaque choix redessine le modèle, sans quitter l'écran.
  const vus = new Set([await dessin()]);
  for (const choix of [/^Arrondi/, /^Manuel scolaire/, /^Manuscrit/, /^Calligraphie/, /^Pinceau$/, /^Stylo/, /^Feutre/]) {
    await page.getByRole('radio', { name: choix }).check();
    await expect.poll(async () => { const d = await dessin(); return d !== '' && !vus.has(d); }, String(choix)).toBe(true);
    vus.add(await dessin());
    await expect(apercu).toBeInViewport({ ratio: 1 });
  }
  const carte = apercu.locator('.preview-card');
  expect(await carte.evaluate((e) => getComputedStyle(e).fontFamily)).toMatch(/^"?App Pinceau/);

  // On peut tracer dans l'aperçu ; le kanji fini, la zone se vide pour recommencer.
  await pret.evaluate((e) => e.setAttribute('data-essai', '1'));
  for (const m of hana) await drawStroke(page, m);
  await expect(apercu.locator('[data-essai="1"]')).toHaveCount(0);
  await expect(pret).toBeVisible();
});

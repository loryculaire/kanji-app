// Kanji sans données de tracé : on sert à l'app (serveur Vite de développement, où chaque fichier de
// contenu est un module distinct) des données de tracé privées de 日 et de 画.
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { test, expect, type Page } from '@playwright/test';
import { createServer, type ViteDevServer } from 'vite';
import { creerSelection, journal, lancerSeance, semerCartesIntroduites } from './helpers/app';

const RETIRES = ['日', '画'];
let server: ViteDevServer;
let url: string;
let pageErrors: string[] = [];

test.beforeAll(async ({ browser }) => {
  test.setTimeout(120_000);
  // Port choisi par le système : aucun conflit avec un autre serveur déjà lancé.
  server = await createServer({ server: { port: 0, strictPort: false }, logLevel: 'silent' });
  await server.listen();
  url = server.resolvedUrls!.local[0];
  // Premier chargement à froid (optimisation des dépendances, rechargement éventuel) fait ici, hors des tests.
  const page = await browser.newPage();
  await page.goto(url);
  await expect(page.getByRole('heading', { name: 'Mes sélections' })).toBeVisible({ timeout: 90_000 });
  await page.waitForLoadState('networkidle');
  await page.close();
});

test.afterAll(async () => {
  await server?.close();
});

test.beforeEach(async ({ page }) => {
  pageErrors = [];
  page.on('pageerror', (e) => pageErrors.push(e.message));
  page.on('console', (m) => {
    if (m.type() === 'error') pageErrors.push(m.text());
  });
  await page.route(/\/src\/content\/data\/strokes-(\d)\.json/, async (route) => {
    const level = /strokes-(\d)\.json/.exec(route.request().url())![1];
    const data = JSON.parse(readFileSync(join(process.cwd(), 'src', 'content', 'data', `strokes-${level}.json`), 'utf8'));
    for (const c of RETIRES) delete data[c];
    await route.fulfill({ contentType: 'text/javascript', body: `export default ${JSON.stringify(data)};` });
  });
});

test.afterEach(() => {
  expect(pageErrors).toEqual([]);
});

async function accueil(page: Page) {
  await page.goto(url);
  await expect(page.getByRole('heading', { name: 'Mes sélections' })).toBeVisible();
}

test('écriture d’un kanji sans données de tracé : message, puis verso et quatre notes', async ({ page }) => {
  await accueil(page);
  await creerSelection(page, 'Cours', ['日']);
  await lancerSeance(page, 'Cours', 'Écriture');
  await expect(page.getByRole('status')).toHaveText('Pas de données de tracé pour 日 : réponds de tête.');
  await expect(page.getByTestId('zone-trace')).toHaveCount(0);
  await page.getByRole('button', { name: 'Montrer', exact: true }).click();
  await expect(page.getByTestId('verso')).toContainText('日');
  const notes = page.getByTestId('notes').getByRole('button');
  await expect(notes).toHaveCount(4);
  for (const b of await notes.all()) await expect(b).not.toHaveClass(/rate-suggested/);
  await page.getByTestId('notes').getByRole('button', { name: /^Correct/ }).click();
  await expect.poll(() => journal(page)).toEqual([{ cardId: '日#ecriture', rating: 'good' }]);
});

test('kana → kanji dont un kanji n’a pas de données : message, la carte reste notable', async ({ page }) => {
  await accueil(page);
  await semerCartesIntroduites(page, ['映', '画']);
  await creerSelection(page, 'Cours', ['映', '画']);
  await lancerSeance(page, 'Cours', 'Kana → kanji');
  await expect(page.getByTestId('recto')).toContainText('えいが');
  await expect(page.getByRole('status')).toHaveText('Pas de données de tracé pour 画 : réponds de tête.');
  await page.getByRole('button', { name: 'Montrer', exact: true }).click();
  await expect(page.getByTestId('verso')).toContainText('映画');
  await page.getByTestId('notes').getByRole('button', { name: /^Difficile/ }).click();
  await expect.poll(() => journal(page)).toEqual([{ cardId: '映画|えいが#kana-kanji', rating: 'hard' }]);
});

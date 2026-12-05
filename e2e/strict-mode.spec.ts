// Le build de production n'active pas le double montage de StrictMode : ce fichier lance donc un serveur
// Vite de développement, où React monte, démonte puis remonte chaque effet dans la même tâche.
import { test, expect, type Page } from '@playwright/test';
import { createServer, type ViteDevServer } from 'vite';
import { creerSelection, lancerSeance, reglerTrace, semerCartesIntroduites } from './helpers/app';
import { drawStroke, strokeData } from './helpers/strokes';

const PORT = 5179;
let server: ViteDevServer;
let pageErrors: string[] = [];

test.beforeAll(async () => {
  server = await createServer({ server: { port: PORT, strictPort: true }, logLevel: 'silent' });
  await server.listen();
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
});

test.afterEach(() => {
  expect(pageErrors).toEqual([]);
});

async function accueilDev(page: Page) {
  await page.goto(`http://localhost:${PORT}/kanji-app/`);
  await expect(page.getByRole('heading', { name: 'Mes sélections' })).toBeVisible();
}

test('StrictMode (dev) : la zone garde son SVG après démontage et remontage dans la même tâche', async ({ page }) => {
  await accueilDev(page);
  await creerSelection(page, 'Cours', ['日']);
  await lancerSeance(page, 'Cours', 'Écriture');
  const zone = page.getByTestId('zone-trace');
  await expect(page.getByTestId('etat-trace')).toHaveText('Trait 1 / 4');
  // Le quiz de l'instance montée en dernier a démarré : celui de l'instance démontée est déjà résolu.
  await expect(zone.locator('[data-quiz="pret"]')).toHaveCount(1);
  await expect(zone.locator('svg')).toHaveCount(1);
  await drawStroke(page, strokeData('日').medians[0]);
  await expect(page.getByTestId('etat-trace')).toHaveText('Trait 2 / 4');
});

test('StrictMode (dev) : passage au kanji suivant d’un mot, une seule zone qui répond', async ({ page }) => {
  await accueilDev(page);
  await semerCartesIntroduites(page, ['映', '画']);
  await creerSelection(page, 'Cours', ['映', '画']);
  await lancerSeance(page, 'Cours', 'Kana → kanji');
  await expect(page.getByTestId('recto')).toContainText('えいが');
  for (const m of strokeData('映').medians) await drawStroke(page, m);
  await expect(page.getByTestId('progression-mot')).toHaveText('Kanji 2/2');
  await expect(page.getByTestId('etat-trace')).toHaveText('Trait 1 / 8');
  await expect(page.getByTestId('zone-trace').locator('[data-quiz="pret"]')).toHaveCount(1);
  await expect(page.getByTestId('zone-trace').locator('svg')).toHaveCount(1);
  await drawStroke(page, strokeData('画').medians[0]);
  await expect(page.getByTestId('etat-trace')).toHaveText('Trait 2 / 8');
});

test('StrictMode (dev) : tracé libre, un trait dessiné est compté une seule fois', async ({ page }) => {
  await accueilDev(page);
  await reglerTrace(page, { tracingMode: 'free' });
  await creerSelection(page, 'Cours', ['日']);
  await lancerSeance(page, 'Cours', 'Écriture');
  await expect(page.getByTestId('etat-trace')).toHaveText('Trace librement, puis valide');
  await drawStroke(page, strokeData('日').medians[0]);
  await expect(page.getByTestId('etat-trace')).toHaveText('1 trait');
});
